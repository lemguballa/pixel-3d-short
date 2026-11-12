"""Shot list -> frames (same anchors as Blades.tsx SHOTS). Writes shots.json for short_qa.py.
usage: python shot_frames.py [--mid | --ends | --thirds]"""
import json, os, re, sys
ROOT = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
src = open(os.path.join(ROOT, "src/videos/blades/timing.ts")).read()
W = json.loads(re.search(r"W: number\[\]\[\] = (\[.*?\]);", src).group(1)); LE = json.loads(re.search(r"LE: number\[\] = (\[.*?\]);", src).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", src).group(1))
at = lambda l, w=0: W[l][w] - 2
S = [("hook", 0), ("valley", at(1)), ("pair", at(1, 8)), ("crane", at(2)), ("cut", at(3)), ("fishM", at(4)), ("monk1", LE[4] + 3),
     ("lower", at(5)), ("under", at(6)), ("laugh", at(7)), ("monk", at(8)), ("bladeM", at(9)), ("bladeS", at(10)), ("bonsai", at(11)),
     ("curse", at(12)), ("twist", at(13)), ("end", at(14))]
rows = [(s, a, (S[i + 1][1] if i + 1 < len(S) else TOTAL)) for i, (s, a) in enumerate(S)]
json.dump({"shots": [{"id": i + 1, "name": s, "a": a, "b": b} for i, (s, a, b) in enumerate(rows)]}, open(os.path.join(ROOT, "projects/blades-short/shots.json"), "w"), indent=1)
if "--mid" in sys.argv: print(",".join(str((a + b) // 2) for s, a, b in rows))
elif "--ends" in sys.argv: print(",".join(f"{a + 3},{b - 3}" for s, a, b in rows))
elif "--thirds" in sys.argv: print(",".join(f"{a + 3},{(a + b) // 2},{b - 3}" for s, a, b in rows))
else:
    for s, a, b in rows: print(f"{s:10} {a:5} {b:5} {(a + b) // 2:5}")
