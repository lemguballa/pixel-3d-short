"""Shot list -> frames (same anchors as Spurs.tsx SHOTS). Writes shots.json for short_qa.py.
usage: python shot_frames.py [--mid | --ends | --thirds]"""
import json, os, re, sys
ROOT = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
src = open(os.path.join(ROOT, "src/videos/spurs/timing.ts")).read()
W = json.loads(re.search(r"W: number\[\]\[\] = (\[.*?\]);", src).group(1)); TOTAL = int(re.search(r"TOTAL = (\d+)", src).group(1))
at = lambda l, w=0: W[l][w] - 2
S = [("hook", 0), ("fieldIso", at(1)), ("column", at(2)), ("line", at(3)), ("goodday", at(4)), ("laugh", at(5)), ("ditchIso", at(6)),
     ("charge", at(7)), ("crash", at(8)), ("advance", at(9)), ("skittles", at(10)), ("after", at(11)), ("church", at(12)), ("spur", at(13)),
     ("return", at(14))]
rows = [(s, a, (S[i + 1][1] if i + 1 < len(S) else TOTAL)) for i, (s, a) in enumerate(S)]
json.dump({"shots": [{"id": i + 1, "name": s, "a": a, "b": b} for i, (s, a, b) in enumerate(rows)]}, open(os.path.join(ROOT, "projects/spurs-short/shots.json"), "w"), indent=1)
if "--mid" in sys.argv: print(",".join(str((a + b) // 2) for s, a, b in rows))
elif "--ends" in sys.argv: print(",".join(f"{a + 3},{b - 3}" for s, a, b in rows))
elif "--thirds" in sys.argv: print(",".join(f"{a + 3},{(a + b) // 2},{b - 3}" for s, a, b in rows))
else:
    for s, a, b in rows: print(f"{s:10} {a:5} {b:5} {(a + b) // 2:5}")
