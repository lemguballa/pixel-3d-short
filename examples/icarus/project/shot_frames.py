"""Frames for stills: mid (default), or --thirds (start/mid/end) of every shot, from src/videos/icarus/timing.ts."""
import json, os, re, sys
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
src = open(os.path.join(ROOT, "src/videos/icarus/timing.ts")).read()
W = json.loads(re.search(r"W: number\[\]\[\] = (\[.*?\]);", src, re.S).group(1)); TOTAL = int(re.search(r"TOTAL = (\d+)", src).group(1))
at = lambda l, w=0: W[l][w] - 2
S = [("hook", 0), ("crete", at(1)), ("roof", at(2)), ("bench", at(3)), ("warn", at(4)), ("jump", at(5)), ("fishers", at(6)), ("climb", at(7)), ("sunA", at(8)), ("fall", at(9)), ("ring", at(10)), ("notcloser", at(11)), ("frost", at(12)), ("harder", at(13)), ("skim", at(13, 8)), ("route", at(14)), ("beach", at(15)), ("end", at(16))]
out = []
for i, (n, a) in enumerate(S):
    b = S[i + 1][1] if i + 1 < len(S) else TOTAL
    out += [a + 3, (a + b) // 2, b - 3] if "--thirds" in sys.argv else [(a + b) // 2]
if "--json" in sys.argv: print(json.dumps({"shots": [{"id": n, "a": a, "b": (S[i + 1][1] if i + 1 < len(S) else TOTAL)} for i, (n, a) in enumerate(S)]}))
else: print(",".join(map(str, out)))
