"""Shot list -> frames (same anchors as Blades.tsx SHOTS). Writes shots.json for short_qa.py.
usage: python shot_frames.py [--mid | --ends | --thirds]"""
import json, os, re, sys
ROOT = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
src = open(os.path.join(ROOT, "src/videos/nobody/timing.ts")).read()
W = json.loads(re.search(r"W: number\[\]\[\] = (\[.*?\]);", src).group(1)); LE = json.loads(re.search(r"LE: number\[\] = (\[.*?\]);", src).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", src).group(1))
at = lambda l, w=0: W[l][w] - 2
S = [("hook", 0), ("hookOut", at(0, 8)), ("cove", at(1)), ("enter", at(1, 11)), ("owner", at(2)), ("eat", at(2, 13)), ("wine", at(3)),
     ("name", at(4)), ("fall", at(5)), ("fire", at(5, 5)), ("charge", at(5, 15)), ("react", at(5, 20)), ("outside", at(6, 3)), ("roar", at(7)),
     ("leave", at(8)), ("dawn", at(9)), ("feel", at(9, 9)), ("under", at(10)), ("ram", at(10, 6)), ("sea", at(11)), ("pray", at(11, 10)),
     ("storm", at(11, 15)), ("end", at(12))]
rows = [(s, a, (S[i + 1][1] if i + 1 < len(S) else TOTAL)) for i, (s, a) in enumerate(S)]
json.dump({"shots": [{"id": i + 1, "name": s, "a": a, "b": b} for i, (s, a, b) in enumerate(rows)]}, open(os.path.join(ROOT, "projects/nobody-short/shots.json"), "w"), indent=1)
if "--mid" in sys.argv: print(",".join(str((a + b) // 2) for s, a, b in rows))
elif "--ends" in sys.argv: print(",".join(f"{a + 3},{b - 3}" for s, a, b in rows))
elif "--thirds" in sys.argv: print(",".join(f"{a + 3},{(a + b) // 2},{b - 3}" for s, a, b in rows))
else:
    for s, a, b in rows: print(f"{s:10} {a:5} {b:5} {(a + b) // 2:5}")
