"""Contact sheet: python sheet.py <out.jpg> <prefix> f1,f2,... [cols] -> labelled thumbnails."""
import sys
from PIL import Image, ImageDraw
out, pre, frames = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(",")]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 7
ims = [Image.open(f"{pre}{f}.jpg") for f in frames]
w, h = 270, 480
S = Image.new("RGB", (cols * w, ((len(ims) + cols - 1) // cols) * (h + 18)), (20, 20, 24))
d = ImageDraw.Draw(S)
for i, (f, im) in enumerate(zip(frames, ims)):
    x, y = (i % cols) * w, (i // cols) * (h + 18)
    S.paste(im.resize((w, h)), (x, y + 18)); d.text((x + 4, y + 3), f"{i} f{f}", fill=(240, 240, 240))
S.save(out, quality=88)
