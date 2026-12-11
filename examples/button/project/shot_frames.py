"""Shot list -> frames, read from SHOTS in SecondButton.tsx (one source of truth). Writes shots.json for short_qa.py.
usage: python shot_frames.py [--mid | --ends | --thirds]"""
import json, os, re, sys
ROOT = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
src = open(os.path.join(ROOT, "src/videos/button/timing.ts")).read()
W = json.loads(re.search(r"W: number\[\]\[\] = (\[.*?\]);", src).group(1)); TOTAL = int(re.search(r"TOTAL = (\d+)", src).group(1))
tsx = open(os.path.join(ROOT, "src/videos/button/SecondButton.tsx"), encoding="utf-8").read()
block = re.search(r"const SHOTS.*?= \[(.*?)\n\];", tsx, re.S).group(1)
S = [(n, 0 if a == "0" else W[int(re.findall(r"\d+", a)[0])][int((re.findall(r"\d+", a) + ["0"])[1])] - 2) for n, a in re.findall(r'\["(\w+)", (0|at\([\d, ]+\))\]', block)]
rows = [(s, a, (S[i + 1][1] if i + 1 < len(S) else TOTAL)) for i, (s, a) in enumerate(S)]
A = {s: a for s, a, b in rows}
SNAP = W[2][6] - 2
json.dump({"shots": [{"id": i + 1, "name": s, "a": a, "b": b} for i, (s, a, b) in enumerate(rows)],
           "xfade": [[A[k] - o, A[k] + n] for k, o, n in (("war", 9, 16), ("cinema", 9, 12), ("desk", 8, 12))],
           "planned": [[SNAP - 6, SNAP + 8]]}, open(os.path.join(ROOT, "projects/button-short/shots.json"), "w"), indent=1)
if "--mid" in sys.argv: print(",".join(str((a + b) // 2) for s, a, b in rows))
elif "--ends" in sys.argv: print(",".join(f"{a + 3},{b - 3}" for s, a, b in rows))
elif "--thirds" in sys.argv: print(",".join(f"{a + 3},{(a + b) // 2},{b - 3}" for s, a, b in rows))
else:
    for s, a, b in rows: print(f"{s:10} {a:5} {b:5} {(b - a) / 30:5.2f}s")
