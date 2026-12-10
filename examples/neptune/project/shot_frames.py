"""Shot list -> frames (same anchors as Neptune.tsx SHOTS). Writes shots.json for short_qa.py.
usage: python shot_frames.py [--mid | --ends | --thirds]"""
import json, os, re, sys
ROOT = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
src = open(os.path.join(ROOT, "src/videos/neptune/timing.ts")).read()
W = json.loads(re.search(r"W: number\[\]\[\] = (\[.*?\]);", src).group(1)); LE = json.loads(re.search(r"LE: number\[\] = (\[.*?\]);", src).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", src).group(1))
at = lambda l, w=0: W[l][w] - 2
BLACK = LE[11] + 12
S = [("hook", 0), ("hook2", at(0, 5)), ("file", at(1)), ("board", at(2)), ("map", at(3)), ("model", at(4)), ("trash", at(4, 8)),
     ("window", at(5)), ("brief", at(6)), ("ridge", at(7)), ("flyby", at(8)), ("arrive", at(8, 3)), ("crash", at(9)),
     ("safe", at(10)), ("go", at(10, 6)), ("guest", at(11)), ("main", at(11, 4)), ("stairs", at(11, 8)), ("third", at(11, 11)),
     ("black", BLACK), ("drives", at(13)), ("fire", at(13, 5)), ("lift", at(13, 9)), ("sea", at(14)), ("end", at(15))]
rows = [(s, a, (S[i + 1][1] if i + 1 < len(S) else TOTAL)) for i, (s, a) in enumerate(S)]
json.dump({"shots": [{"id": i + 1, "name": s, "a": a, "b": b} for i, (s, a, b) in enumerate(rows)],
           "xfade": [[0, 44], [at(14), at(14) + 20]], "black": [[BLACK, at(13)]],
           # planned: the black, the muzzle flashes (guest, stairs), the crash shake, the fireball, the 9:00 pops
           "planned": [[BLACK - 2, at(13) + 2], [at(11) + 6, at(11) + 46], [at(11, 8) + 12, at(11, 8) + 22], [W[9][1] - 4, W[9][1] + 14],
                       [W[13][5], W[13][5] + 20], [4, 10], [W[15][0] - 6, W[15][0] + 2], [W[15][5] - 4, W[15][5] + 22]]},
          open(os.path.join(ROOT, "projects/neptune-short/shots.json"), "w"), indent=1)
if "--mid" in sys.argv: print(",".join(str((a + b) // 2) for s, a, b in rows))
elif "--ends" in sys.argv: print(",".join(f"{a + 3},{b - 3}" for s, a, b in rows))
elif "--thirds" in sys.argv: print(",".join(f"{a + 3},{(a + b) // 2},{b - 3}" for s, a, b in rows))
else:
    for s, a, b in rows: print(f"{s:10} {a:5} {b:5} {(a + b) // 2:5}")
