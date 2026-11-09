# Frame-by-frame QA of a rendered 16:9 video of any length. Same checks and report as short_qa.py, but frames are
# streamed from ffmpeg one at a time, so memory stays flat (short_qa.py holds every frame and needs ~8 GB at 5 minutes).
# Usage: python scripts/horizontal_qa.py <video.mp4> <outdir> [shots.json]
#   shots.json: {"shots":[{"id":1,"a":0,"b":130}, ...], "flash":[130,134], "xfade":[[1131,1137], ...], "planned":[[a,b], ...]}
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

vid, out = sys.argv[1], sys.argv[2]
meta = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {}
shots = meta.get("shots", [])
planned = set()
for a, b in meta.get("xfade", []) + meta.get("planned", []) + ([meta["flash"]] if "flash" in meta else []):
    planned.update(range(a - 1, b + 1))
for s in shots:
    planned.update((s["a"] - 1, s["a"]))
os.makedirs(out, exist_ok=True)
run = lambda *a: subprocess.run(a, capture_output=True, text=True)
R = []

pr = json.loads(run("ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels:format=duration", "-of", "json", vid).stdout)
v = next(s for s in pr["streams"] if s["codec_type"] == "video")
au = [s for s in pr["streams"] if s["codec_type"] == "audio"]
R.append(f"SPECS {v['width']}x{v['height']} {v['r_frame_rate']} fps, {v.get('nb_frames')} frames, {float(pr['format']['duration']):.3f} s; audio: "
         + (", ".join(f"{s['codec_name']} {s['sample_rate']} Hz {s['channels']}ch" for s in au) if au else "NONE"))
if au:
    e = run("ffmpeg", "-i", vid, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    tail = e[e.rfind("Summary:"):]
    I = [l.strip() for l in tail.splitlines() if l.strip().startswith(("I:", "LRA:", "Peak:"))]
    R.append("LOUDNESS " + " | ".join(I))
    e = run("ffmpeg", "-i", vid, "-map", "0:a:0", "-af", "silencedetect=n=-45dB:d=0.3", "-f", "null", "-").stderr
    R.append("SILENCES " + ("; ".join(l.split("] ")[-1] for l in e.splitlines() if "silence_" in l) or "none"))

W, H = 320, 180          # analysis size
cw, ch, COLS, ROWS = 192, 108, 6, 10   # 2 s contact sheets: 60 frames of 192x108
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)
p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", vid, "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
keys = ("mean", "std", "p2", "p98", "sat")
stats = {k: [] for k in keys}
diff, prev, n, sheet, draw = [], None, 0, None, None
while True:
    buf = p.stdout.read(W * H * 3)
    if len(buf) < W * H * 3:
        break
    F = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    f = F.astype(np.float32) / 255
    L = f @ LUMA
    mx, mn = f.max(-1), f.min(-1)
    stats["mean"].append(L.mean()); stats["std"].append(L.std())
    a, b = np.percentile(L, (2, 98)); stats["p2"].append(a); stats["p98"].append(b)
    stats["sat"].append(np.where(mx > 0.06, (mx - mn) / np.maximum(mx, 1e-6), 0).mean())
    if prev is not None:
        diff.append(np.abs(F.astype(np.int16) - prev).mean())
    prev = F.astype(np.int16)
    j = n % 60
    if j == 0:
        if sheet: sheet.save(os.path.join(out, f"sheet_{n - 60:05d}.jpg"), quality=85)
        sheet = Image.new("RGB", (cw * COLS, ch * ROWS), "black"); draw = ImageDraw.Draw(sheet)
    x, y = (j % COLS) * cw, (j // COLS) * ch
    sheet.paste(Image.fromarray(F).resize((cw, ch)), (x, y))
    draw.rectangle([x, y, x + 40, y + 12], fill="black"); draw.text((x + 2, y + 1), str(n), fill="yellow")
    n += 1
p.wait()
if sheet: sheet.save(os.path.join(out, f"sheet_{(n - 1) // 60 * 60:05d}.jpg"), quality=85)
stats = {k: np.array(x, np.float32) for k, x in stats.items()}
diff = np.array(diff, np.float32)

med = np.array([np.median(diff[max(0, i - 8):i + 9]) for i in range(len(diff))])
pops = [i + 1 for i in range(len(diff)) if diff[i] > 3 * med[i] + 1.0 and (i + 1) not in planned]
black = [i for i in range(n) if stats["mean"][i] < 0.04]
white = [i for i in range(n) if stats["mean"][i] > 0.93 and i not in planned]
frozen, run_start = [], None
for i in range(len(diff)):
    if diff[i] < 0.02:
        run_start = i if run_start is None else run_start
    else:
        if run_start is not None and i - run_start >= 12: frozen.append((run_start, i))
        run_start = None
if run_start is not None and len(diff) - run_start >= 12: frozen.append((run_start, len(diff)))
# nothing is cut from these lists: a 5-minute film can have more hits than a short, and all of them need fixing
R.append(f"FRAMES {n}; black {len(black)} {black}; unplanned white {len(white)} {white}; frozen spans >=12f {len(frozen)} {frozen}")
R.append(f"POPS (unplanned frame-diff spikes > 3x local median): {len(pops)} {pops}")
R.append(f"MOTION mean diff {diff.mean():.2f}; frames with diff<0.3 (held): {int((diff < 0.3).sum())} ({(diff < 0.3).mean() * 100:.0f}%)")

R.append("\nPER SHOT  (luma mean / std / p2 / p98 / saturation mean, medians over the shot)")
for s in shots or [{"id": 0, "a": 0, "b": n}]:
    a, b = s["a"], min(s["b"], n)
    if a >= b: continue
    R.append(f"  shot {s['id']:>3} f{a}-{b - 1}: " + " / ".join(f"{np.median(stats[k][a:b]):.3f}" for k in keys))
np.savez(os.path.join(out, "perframe.npz"), diff=diff, **stats)
open(os.path.join(out, "report.md"), "w", encoding="utf-8").write("\n".join(R) + "\n")
print("\n".join(R))
