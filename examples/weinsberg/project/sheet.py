"""Contact sheet of stills: python sheet.py <prefix> <frames comma list> <out.jpg> [cols=9] (labels = shot names, reviewer only)"""
import json, os, sys
from PIL import Image, ImageDraw
pre, frames, out = sys.argv[1], [int(x) for x in sys.argv[2].split(",")], sys.argv[3]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 9
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
shots = json.load(open(os.path.join(ROOT, "projects/weinsberg-short/shots.json")))["shots"]
name = lambda f: next((s["name"] for s in shots if s["a"] <= f < s["b"]), "?")
ims = [Image.open(f"{pre}{f}.jpg") for f in frames]
w, h = 216, 384
rows = (len(ims) + cols - 1) // cols
S = Image.new("RGB", (cols * (w + 4), rows * (h + 22)), (20, 20, 20)); d = ImageDraw.Draw(S)
for i, (im, f) in enumerate(zip(ims, frames)):
    x, y = (i % cols) * (w + 4), (i // cols) * (h + 22)
    S.paste(im.resize((w, h)), (x, y + 20)); d.text((x + 4, y + 4), f"{i + 1} {name(f)} f{f}", fill=(240, 240, 240))
S.save(out, quality=90); print(out, S.size)
