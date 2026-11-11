"""Shot list -> frames (same anchors as Weinsberg.tsx SHOTS). Prints 'id a b mid' and writes shots.json for short_qa.py.
usage: python shot_frames.py [--mid | --ends | --thirds]   (prints a comma list of frames for pixel-stills.mjs)"""
import json, os, re, sys
ROOT = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
src = open(os.path.join(ROOT, "src/videos/weinsberg/timing.ts")).read()
W = json.loads(re.search(r"W: number\[\]\[\] = (\[.*?\]);", src).group(1)); TOTAL = int(re.search(r"TOTAL = (\d+)", src).group(1))
at = lambda l, w=0: W[l][w] - 2
S = [("hook", 0), ("setIso", at(2)), ("king", at(3)), ("yard", at(4)), ("envoy", at(5)), ("agree", at(6)), ("gate", at(7)),
     ("descendIso", at(8)), ("kingDZ", at(8, 11)), ("brother", at(9)), ("laugh", at(10)), ("luggage", at(11)), ("scribe", at(13)),
     ("ruinIso", at(14)), ("final", at(15))]
rows = [(s, a, (S[i + 1][1] if i + 1 < len(S) else TOTAL)) for i, (s, a) in enumerate(S)]
json.dump({"shots": [{"id": i + 1, "name": s, "a": a, "b": b} for i, (s, a, b) in enumerate(rows)]},
          open(os.path.join(ROOT, "projects/weinsberg-short/shots.json"), "w"), indent=1)
if "--mid" in sys.argv: print(",".join(str((a + b) // 2) for s, a, b in rows))
elif "--ends" in sys.argv: print(",".join(f"{a + 3},{b - 3}" for s, a, b in rows))
elif "--thirds" in sys.argv: print(",".join(f"{a + 3},{(a + b) // 2},{b - 3}" for s, a, b in rows))
else:
    for s, a, b in rows: print(f"{s:10} {a:5} {b:5} {(a + b) // 2:5}")
