import sys
from PIL import Image, ImageDraw
pre, fr, out = sys.argv[1], sys.argv[2].split(","), sys.argv[3]
names = sys.argv[4].split(",") if len(sys.argv) > 4 else [""] * len(fr)
C = 9 if len(fr) > 9 else len(fr)
ims = [Image.open(f"{pre}{f}.jpg").resize((270, 480)) for f in fr]
R = (len(ims) + C - 1) // C
S = Image.new("RGB", (270 * C, 520 * R), "black"); d = ImageDraw.Draw(S)
for i, im in enumerate(ims):
    x, y = (i % C) * 270, (i // C) * 520; S.paste(im, (x, y + 40)); d.text((x + 5, y + 10), f"{i} {names[i]} {fr[i]}", fill="white")
S.save(out, quality=88)
