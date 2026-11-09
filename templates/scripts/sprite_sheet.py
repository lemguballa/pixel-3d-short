"""Raw RGBA from sprite_sheet.ts -> upscaled PNG on a checker. usage: python sprite_sheet.py <in.rgba> <out.png> [scale=6]"""
import json, sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
k = int(sys.argv[3]) if len(sys.argv) > 3 else 6
meta = json.load(open(src + ".json"))
im = Image.frombytes("RGBA", (meta["w"], meta["h"]), open(src, "rb").read())
bg = Image.new("RGBA", im.size, (186, 214, 238, 255))
bg.alpha_composite(im)
bg.resize((im.width * k, im.height * k), Image.NEAREST).convert("RGB").save(dst)
print(dst, bg.width * k, bg.height * k)
