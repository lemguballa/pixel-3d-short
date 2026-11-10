"""Emotional narration for the pixel-3d-short skill. Two stages, because the TTS and Whisper live in different Pythons.

plan.json: {"ref": "ref.wav" (relative to plan.json; null = Chatterbox's built-in voice),"lines": [{"text": "...", "exag": 0.5, "cfg": 0.4, "temp": 0.8, "gap": 0.5}, ...]}
  exag = emotional intensity (0.25 hushed .. 0.5 neutral .. 0.9 big). cfg = lower is slower and looser. gap = silence AFTER the line, s.
  tempo = pitch-preserving speed-up applied at pick time (plan-level default, per-line override). Chatterbox reads slowly: expect ~1.15.

Stage 1 (Chatterbox venv):  <venv python> voice_emotion.py takes plan.json <voiceDir> [--n 4] [--only 3,7]
Stage 2 (main python):      python voice_emotion.py pick plan.json <voiceDir>
Stage 2 scores each take with faster-whisper, keeps the take with the fewest word errors (ties: the one nearest the median length,
which avoids rushed or stretched reads), joins them with the planned gaps, writes voice.wav (48 kHz mono), words.json, picks.json.
"""
import argparse, difflib, json, os, re, sys, wave
import numpy as np


def line_id(i):
    return f"L{i + 1:02d}"


def norm(t):
    return re.sub(r"[^a-z0-9']", "", t.lower().replace("’", "'"))


def split_words(t):
    return [w for w in re.split(r"[\s-]+", t) if norm(w)]


def stretch(x, sr, tempo):
    """Pitch-preserving tempo change, via ffmpeg."""
    if abs(tempo - 1) < 1e-3:
        return x
    import soundfile as sf, subprocess, tempfile
    d = tempfile.mkdtemp()
    a, b = os.path.join(d, "a.wav"), os.path.join(d, "b.wav")
    sf.write(a, x, sr)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", a, "-af", f"atempo={tempo}", b], check=True)
    return read(b)[0]


def stage_takes(a, plan):
    import torch, torchaudio
    from chatterbox.tts import ChatterboxTTS
    model = ChatterboxTTS.from_pretrained(device="cuda" if torch.cuda.is_available() else "cpu")
    d = os.path.join(a.dir, "takes")
    os.makedirs(d, exist_ok=True)
    only = {int(x) for x in a.only.split(",")} if a.only else None
    # reference clip for the voice: a path relative to plan.json, or none (null / missing file) = Chatterbox's built-in voice
    ref = plan.get("ref")
    if ref and not os.path.isabs(ref):
        ref = os.path.join(os.path.dirname(os.path.abspath(a.plan)), ref)
    if ref and not os.path.exists(ref):
        print(f"ref {ref} not found: using Chatterbox's built-in voice", flush=True)
        ref = None
    for i, L in enumerate(plan["lines"]):
        if only and i + 1 not in only:
            continue
        for k in range(a.n):
            p = os.path.join(d, f"{line_id(i)}_t{k}.wav")
            if os.path.exists(p) and not only:
                continue
            torch.manual_seed(1000 * (i + 1) + k)
            w = model.generate(L["text"], audio_prompt_path=ref, exaggeration=L.get("exag", 0.5),
                               cfg_weight=L.get("cfg", 0.4), temperature=L.get("temp", 0.8))
            torchaudio.save(p, w.cpu(), model.sr)
            print(p, f"{w.shape[-1] / model.sr:.2f}s", flush=True)


def read(p):
    import soundfile as sf
    x, sr = sf.read(p, dtype="float32", always_2d=True)
    return x.mean(1), sr


def trim(x, sr, thr_db=-42, pad=0.03):
    e = np.abs(x)
    k = max(1, int(sr * 0.01))
    env = np.convolve(e, np.ones(k) / k, "same")
    idx = np.flatnonzero(env > 10 ** (thr_db / 20) * max(1e-9, e.max()))
    if not len(idx):
        return x
    a, b = max(0, idx[0] - int(pad * sr)), min(len(x), idx[-1] + int(pad * sr))
    y = x[a:b].copy()
    f = min(len(y) // 2, int(0.012 * sr))
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    return y


def stage_pick(a, plan):
    from faster_whisper import WhisperModel
    from scipy.signal import resample_poly
    m = WhisperModel("small.en", device="cpu", compute_type="int8")
    d = os.path.join(a.dir, "takes")
    SR = 48000
    full, words, picks, t = [], [], [], 0.0
    for i, L in enumerate(plan["lines"]):
        want = [norm(w) for w in split_words(L["text"])]
        cand = []
        for f in sorted(x for x in os.listdir(d) if x.startswith(line_id(i) + "_")):
            x, sr = read(os.path.join(d, f))
            x = stretch(trim(x, sr), sr, L.get("tempo", plan.get("tempo", 1.0)))
            a16 = resample_poly(x, 16000, sr).astype(np.float32)
            segs, _ = m.transcribe(a16, language="en", word_timestamps=True, initial_prompt=L["text"], vad_filter=False)
            ws = [w for s in segs for w in s.words]
            got = [norm(w.word) for w in ws if norm(w.word)]
            r = difflib.SequenceMatcher(a=got, b=want, autojunk=False).ratio()
            errs = round((1 - r) * (len(got) + len(want)) / 2, 2)
            cand.append(dict(file=f, errs=errs, dur=len(x) / sr, x=x, sr=sr, ws=ws, heard=" ".join(w.word.strip() for w in ws)))
        med = float(np.median([c["dur"] for c in cand]))
        best = min(cand, key=lambda c: (c["errs"], abs(c["dur"] - med)))
        y = resample_poly(best["x"], SR, best["sr"]).astype(np.float32)
        full += [y, np.zeros(int(SR * L.get("gap", 0.35)), np.float32)]
        script = split_words(L["text"])
        heard = [w for w in best["ws"] if norm(w.word)]
        if len(heard) == len(script):
            pairs = zip(script, heard)
        else:  # keep the script's spelling where the transcript lines up
            pairs = [(w.word.strip(), w) for w in heard]
        for s, w in pairs:
            words.append({"w": s, "s": round(t + w.start, 3), "e": round(t + w.end, 3)})
        picks.append(dict(line=i + 1, take=best["file"], errs=best["errs"], dur=round(best["dur"], 2),
                          all=[(c["file"][-6:-4], c["errs"], round(c["dur"], 2)) for c in cand]))
        print(picks[-1], flush=True)
        if best["errs"]:
            print("   HEARD:", best["heard"], flush=True)
        t += len(y) / SR + L.get("gap", 0.35)
    x = np.concatenate(full)
    x = x / max(1e-9, np.abs(x).max()) * 10 ** (-1 / 20)
    with wave.open(os.path.join(a.dir, "voice.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    json.dump(words, open(os.path.join(a.dir, "words.json"), "w"), indent=0)
    json.dump(picks, open(os.path.join(a.dir, "picks.json"), "w"), indent=1)
    n = sum(len(split_words(L["text"])) for L in plan["lines"])
    print(f"voice.wav {len(x) / SR:.2f}s, {n} script words, {len(words)} timed, {n / (len(x) / SR):.2f} words/s, "
          f"lines with errors: {[p['line'] for p in picks if p['errs'] > 0]}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("stage", choices=["takes", "pick"]); ap.add_argument("plan"); ap.add_argument("dir")
    ap.add_argument("--n", type=int, default=4); ap.add_argument("--only", default="")
    a = ap.parse_args()
    plan = json.load(open(a.plan, encoding="utf-8"))
    (stage_takes if a.stage == "takes" else stage_pick)(a, plan)
