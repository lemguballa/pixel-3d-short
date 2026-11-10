"""Print one frame per shot (at fraction q of the shot) from src/videos/dancing/timing.ts and the SHOTS list in Dancing.tsx."""
import json, os, re, sys
ROOT = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))).replace("\\", "/")  # Remotion project root (this file: <project>/projects/<name>-short/)
q = float(sys.argv[1]) if len(sys.argv) > 1 else 0.5
ts = open(ROOT + "/src/videos/dancing/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", ts).group(1)); TOTAL = int(re.search(r"TOTAL = (\d+)", ts).group(1))
src = open(ROOT + "/src/videos/dancing/Dancing.tsx", encoding="utf8").read()
body = re.search(r"const SHOTS: \[ShotId, number\]\[\] = \[(.*?)\];", src, re.S).group(1)
shots = []
for m in re.finditer(r'\["(\w+)", (0|at\((\d+)(?:, (\d+))?\))\]', body):
    f = 0 if m.group(2) == "0" else W[int(m.group(3))][int(m.group(4) or 0)] - 2
    shots.append((m.group(1), f))
out = []
for i, (n, f) in enumerate(shots):
    e = shots[i + 1][1] if i + 1 < len(shots) else TOTAL
    out.append((n, int(f + (e - f) * q)))
if "--names" in sys.argv: print("\n".join(f"{n} {f}" for n, f in out))
else: print(",".join(str(f) for _, f in out))
