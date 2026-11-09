"""2D pixel art -> voxel models in our style (references only: Kenney 2D packs etc. become OUR voxel props).

Every opaque pixel becomes voxels; colours are snapped to our palette (templates/pixel/palette.ts) so converted
props sit in the same world as the desert town. Output: compact JSON read by VoxelGrid.fromJson() in voxel.ts,
plus an isometric preview PNG so models can be checked without Remotion.

Modes (pick per sprite):
  inflate  side-view sprite (tree, crate, sign, vehicle, character-like props): depth grows with distance from the
           silhouette edge, so the shape puffs out like a pillow; thin parts stay thin
  slab     constant-depth extrusion (fences, doors, signs, flat walls)
  lathe    turn the sprite around its vertical centre line (barrels, pots, bottles, lamps, round tree crowns)
  mesh     textured 3D model (.obj + colormap, Kenney 3D packs like mini-dungeon): solid voxelization, --res N
           voxels per model unit (default 24: a Kenney tile = 2.16 m, their 0.76-unit character = 1.6 m)
  floor    top-down tile laid flat (ground, rugs, roads); --relief raises bright pixels for texture

Commands:
  python img2vox.py index <pack_dir> <sheet.png>            numbered contact sheet of every PNG in a pack
  python img2vox.py one <img.png> <mode> <out.json> [opts]  convert one image (+ <out>.png preview)
  python img2vox.py batch <manifest.json> <out_dir>         convert a list; writes previews + _sheet.png

Options (one / manifest keys): --scale N (pixel -> N x N voxels, default 1), --depth N (slab depth / inflate max
half-depth), --inflate K (depth per edge distance, default 1), --relief N (floor), --crop x,y,w,h, --keep-colors,
--fit N (shrink to N px on the long side, majority colour per block: small items at true size), --emissive "#hex,#hex" (those colours become lamp cells, they bloom), --keep-outline (default strips dark
2D outlines: on voxels, 3D shading draws the edges; manifest key "outline": "keep"), --thick N (outline band
depth to strip, default 2), manifest "ink": "keep" (interior dark lines stay solid ink; default "soft": surface-only,
a darker step of the surrounding colour).
Manifest "map": {"#7bd8c4": "green"} (top level or per item) sends a source colour to a named palette ramp
(nearest lightness) when plain snapping picks the wrong hue.
Manifest "size": metres (long side) for small items (produce, potions, tools, weapons): the model JSON gets "s" (scale
to true size; finer voxels, option A) and a held sprite <name>.item.png at the characters' pixel size with
"sprite": {w, h, ok}; ok=false (too few pixels to recognise) -> characters hold the scaled voxel model instead.
Manifest "pitch": 17 with a multi-tile "crop" on a packed sheet removes the 1 px gaps between tiles.
Manifest "src" may be a list of tiles stitched side by side (["a.png", "b.png"]) or rows ([["a", "b"], ["c", "d"]]).
Manifest: [{"name": "barrel", "src": "Tiles/tile_0045.png", "mode": "lathe", "scale": 2}, ...] (src relative to
the manifest's "root" key or to the manifest file).
"""
import json, math, os, re, sys
from collections import deque
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
PALETTE_TS = os.path.join(HERE, "..", "pixel", "palette.ts")


# ---------------- palette ----------------
def load_palette():
    src = open(PALETTE_TS, encoding="utf8").read()
    raw = src[src.index("const RAW"):src.index("} as const")]
    return sorted(set(h.lower() for h in re.findall(r'"(#[0-9a-fA-F]{6})"', raw)))


def _lab(rgb):
    def lin(c):
        c /= 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(float(c)) for c in rgb)
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    fx, fy, fz = f(x), f(y), f(z)
    return (116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz))


def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def load_ramps():
    src = open(PALETTE_TS, encoding="utf8").read()
    raw = src[src.index("const RAW"):src.index("} as const")]
    return {k: [h.lower() for h in re.findall(r'"(#[0-9a-fA-F]{6})"', v)] for k, v in re.findall(r"(\w+):\s*\[([^\]]*)\]", raw)}


class Snap:
    def __init__(self, keep=False, ramp_map=None):
        self.keep = keep
        self.pal = [(h, _lab(hexrgb(h))) for h in load_palette()]
        self.cache = {}
        # {"#src": "green"}: that source colour goes to the named ramp (closest lightness). For hues our palette
        # lacks (Kenney's teal plants would otherwise snap to water)
        ramps = load_ramps()
        for h, r in (ramp_map or {}).items():
            L = _lab(hexrgb(h))[0]
            self.cache[h.lower()] = min(ramps[r], key=lambda c: abs(_lab(hexrgb(c))[0] - L))

    def __call__(self, rgb):
        h = "#%02x%02x%02x" % rgb[:3]
        if self.keep:
            return h
        if h not in self.cache:
            L = _lab(rgb[:3])
            # lightness counts a bit less than hue/chroma: keeps an asset's shading steps distinct
            self.cache[h] = min(self.pal, key=lambda p: 0.6 * (p[1][0] - L[0]) ** 2 + (p[1][1] - L[1]) ** 2 + (p[1][2] - L[2]) ** 2)[0]
        return self.cache[h]


# ---------------- voxel model ----------------
class Vox:
    def __init__(self, w, h, d):
        self.w, self.h, self.d = w, h, d
        self.cells = {}  # (x, y, z) -> hex
        self.lamps = []

    def set(self, x, y, z, c):
        if 0 <= x < self.w and 0 <= y < self.h and 0 <= z < self.d:
            self.cells[(x, y, z)] = c

    def to_json(self):
        pal, ix = [], {}
        flat = []
        for y in range(self.h):
            for z in range(self.d):
                for x in range(self.w):
                    c = self.cells.get((x, y, z))
                    if c is None:
                        flat.append(0)
                    else:
                        if c not in ix:
                            pal.append(c); ix[c] = len(pal)
                        flat.append(ix[c])
        rle, i = [], 0
        while i < len(flat):
            j = i
            while j < len(flat) and flat[j] == flat[i] and j - i < 65535:
                j += 1
            rle += [j - i, flat[i]]; i = j
        return {"v": 1, "w": self.w, "h": self.h, "d": self.d, "pal": pal, "rle": rle, "lamps": self.lamps}


def stitch(paths):
    """["a.png", "b.png"] side by side, or [["a", "b"], ["c", "d"]] rows: objects Kenney splits across tiles"""
    rows = paths if isinstance(paths[0], list) else [paths]
    tiles = [[Image.open(q).convert("RGBA") for q in r] for r in rows]
    tw, th = tiles[0][0].size
    im = Image.new("RGBA", (tw * max(len(r) for r in tiles), th * len(tiles)), (0, 0, 0, 0))
    for j, r in enumerate(tiles):
        for i, t in enumerate(r):
            im.paste(t, (i * tw, j * th))
    return im


def degap(im, pitch):
    """drop the 1 px spacing lines of a packed sheet (pitch 17 = 16 px tiles + 1 px gap) from a multi-tile crop"""
    t = pitch - 1
    cols = [x for x in range(im.width) if x % pitch != t]
    rows = [y for y in range(im.height) if y % pitch != t]
    out = Image.new("RGBA", (len(cols), len(rows)))
    src, dst = im.load(), out.load()
    for j, y in enumerate(rows):
        for i, x in enumerate(cols):
            dst[i, j] = src[x, y]
    return out


def load_img(path, crop=None, scale=1, pitch=0):
    im = stitch(path) if isinstance(path, list) else Image.open(path).convert("RGBA")
    if crop:
        x, y, w, h = crop
        im = im.crop((x, y, x + w, y + h))
        if pitch:
            im = degap(im, pitch)
    bb = im.getchannel("A").point(lambda a: 255 if a > 127 else 0).getbbox()
    if bb:
        im = im.crop(bb)
    if scale > 1:
        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    return im


def opaque(im):
    px = im.load()
    return [[px[x, y][3] > 127 for x in range(im.width)] for y in range(im.height)]


def edge_dist(mask):
    h, w = len(mask), len(mask[0])
    INF = 10 ** 9
    d = [[INF if mask[y][x] else 0 for x in range(w)] for y in range(h)]
    q = deque()
    for y in range(h):
        for x in range(w):
            if mask[y][x] and (x in (0, w - 1) or y in (0, h - 1) or not all(mask[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))):
                d[y][x] = 1; q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and d[ny][nx] > d[y][x] + 1:
                d[ny][nx] = d[y][x] + 1; q.append((nx, ny))
    return d


def strip_outline(im, thick=2):
    """2D outlines make no sense on voxels (3D shading and AO draw the edges). The dark band along the silhouette
    (up to `thick` px deep, connected to the edge through dark pixels; Kenney tiny packs use 2 px) takes the colour of
    the nearest light pixel inside it. Dark details deeper inside (hoops, eyes, windows) stay. Runs before upscaling."""
    px, mask = im.load(), opaque(im)
    W, H = im.width, im.height
    lum = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    lights = sorted(lum(px[x, y]) for y in range(H) for x in range(W) if mask[y][x] and lum(px[x, y]) >= 60)
    if not lights:
        return im
    cut = min(80, 0.6 * lights[len(lights) // 2])
    dark = lambda x, y: mask[y][x] and lum(px[x, y]) < cut
    dist = edge_dist(mask)
    N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
    band, q = set(), deque()
    for y in range(H):
        for x in range(W):
            if dist[y][x] == 1 and dark(x, y):
                band.add((x, y)); q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in N4:
            n = (x + dx, y + dy)
            if 0 <= n[0] < W and 0 <= n[1] < H and n not in band and dist[n[1]][n[0]] <= thick and dark(*n):
                band.add(n); q.append(n)
    # fill the band from the nearest non-band opaque pixel (multi-source BFS inward -> outward)
    src = {}
    q = deque()
    for y in range(H):
        for x in range(W):
            if mask[y][x] and (x, y) not in band:
                src[(x, y)] = px[x, y]; q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in N4:
            n = (x + dx, y + dy)
            if n in band and n not in src:
                src[n] = src[(x, y)]; q.append(n)
    for n in band:
        if n in src:
            px[n] = src[n]
    return im


def ink_map(im):
    """Interior dark contour lines left after strip_outline -> {(x, y): fill_rgb} (nearest light colour). Converted
    with soft ink: the body takes the fill colour, only the surface shows the line as a darker step of that ramp
    (selout, like our sprites), so inflated props don't get black slabs through them."""
    px, mask = im.load(), opaque(im)
    W, H = im.width, im.height
    lum = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    lights = sorted(lum(px[x, y]) for y in range(H) for x in range(W) if mask[y][x] and lum(px[x, y]) >= 60)
    if not lights:
        return {}
    cut = min(80, 0.6 * lights[len(lights) // 2])
    ink = {(x, y) for y in range(H) for x in range(W) if mask[y][x] and lum(px[x, y]) < cut}
    src, q = {}, deque()
    for y in range(H):
        for x in range(W):
            if mask[y][x] and (x, y) not in ink:
                src[(x, y)] = px[x, y][:3]; q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + dx, y + dy)
            if n in ink and n not in src:
                src[n] = src[(x, y)]; q.append(n)
    return {n: src[n] for n in ink if n in src}


def mesh_vox(path, res, snap):
    """Textured OBJ (Kenney 3D packs: one colormap texture) -> solid voxels. Triangles are sampled densely, each
    surface voxel takes the texture colour (snapped), then the inside is filled (flood fill from outside). Origin:
    model base centre, +y up, front +z (Kenney's and ours). res = voxels per model unit."""
    import numpy as np
    V, T, F, tex = [], [], [], None
    base = os.path.dirname(os.path.abspath(path))
    for line in open(path, encoding="utf8", errors="ignore"):
        t = line.split()
        if not t:
            continue
        if t[0] == "v": V.append([float(a) for a in t[1:4]])
        elif t[0] == "vt": T.append([float(a) for a in t[1:3]])
        elif t[0] == "f":
            idx = [[int(a) if a else 0 for a in (q.split("/") + ["", ""])[:2]] for q in t[1:]]
            for k in range(1, len(idx) - 1):
                F.append((idx[0], idx[k], idx[k + 1]))
        elif t[0] == "mtllib":
            for ml in open(os.path.join(base, t[1]), encoding="utf8"):
                if ml.startswith("map_Kd"):
                    tex = Image.open(os.path.join(base, ml.split(None, 1)[1].strip())).convert("RGB")
    V, T = np.array(V), np.array(T if T else [[0, 0]])
    lo, hi = V.min(0), V.max(0)
    W, H, D = (np.floor((hi - lo) * res).astype(int) + 1).tolist()
    tp, (tw, th) = tex.load(), tex.size
    surf = {}
    for f in F:
        P = V[[a[0] - 1 for a in f]]
        UV = T[[max(a[1], 1) - 1 for a in f]]
        n = int(np.ceil(max(np.linalg.norm(P[1] - P[0]), np.linalg.norm(P[2] - P[0]), np.linalg.norm(P[2] - P[1])) * res * 2)) + 1
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1))
        m = i + j <= n
        a, b = i[m] / n, j[m] / n
        w = np.stack([1 - a - b, a, b], 1)
        pts, uvs = w @ P, w @ UV
        cell = np.minimum(np.floor((pts - lo) * res).astype(int), [W - 1, H - 1, D - 1])
        for (x, y, z), (u, v) in zip(cell.tolist(), uvs.tolist()):
            surf[(x, y, z)] = tp[min(tw - 1, max(0, int(u % 1.0001 * tw))), min(th - 1, max(0, int((1 - v % 1.0001) * th)))]
    vx = Vox(W, H, D)
    for (x, y, z), c in surf.items():
        vx.set(x, y, z, snap(c))
    # fill the inside: flood the outside from a padded border, everything not reached is solid
    out, q = set(), deque([(-1, -1, -1)])
    out.add((-1, -1, -1))
    while q:
        x, y, z = q.popleft()
        for dx, dy, dz in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            nb = (x + dx, y + dy, z + dz)
            if -1 <= nb[0] <= W and -1 <= nb[1] <= H and -1 <= nb[2] <= D and nb not in out and nb not in vx.cells:
                out.add(nb); q.append(nb)
    for y in range(H):
        for z in range(D):
            last = None
            for x in range(W):
                c = vx.cells.get((x, y, z))
                if c: last = c
                elif (x, y, z) not in out and last: vx.cells[(x, y, z)] = last
    return vx


def fit_down(im, n):
    """shrink so the longer side is n px: each target pixel takes the most common opaque colour of its source block
    (no blending, so colours stay palette-snappable); transparent if under 40% of the block is opaque. For small
    items that must sit on the 0.09 m world grid at true size (a 16 px carrot -> 3-4 voxels)."""
    from collections import Counter
    W, H = im.size
    k = max(W, H) / float(n)
    if k <= 1:
        return im
    w2, h2 = max(1, round(W / k)), max(1, round(H / k))
    src = im.load()
    out = Image.new("RGBA", (w2, h2), (0, 0, 0, 0))
    dst = out.load()
    for j in range(h2):
        for i in range(w2):
            x0, x1 = int(i * W / w2), max(int(i * W / w2) + 1, int((i + 1) * W / w2))
            y0, y1 = int(j * H / h2), max(int(j * H / h2) + 1, int((j + 1) * H / h2))
            cs = [src[x, y] for y in range(y0, y1) for x in range(x0, x1)]
            op = [c for c in cs if c[3] > 127]
            if len(op) >= 0.4 * len(cs):
                dst[i, j] = Counter(op).most_common(1)[0][0]
    return out


PX_M = 0.045  # sprite pixel size (sprite.ts PX_M): held-item sprites are drawn at the characters' pixel size
VOX_M = 2 * PX_M
SPRITE_MIN_PX, SPRITE_MIN_COLS = 8, 3  # recognisability: long side of the art inside the outline, distinct colours


def item_sprite(path, size, out_png, crop=None, pitch=0, thick=2, ramp_map=None, keep=False):
    """Held-item sprite at the characters' pixel density: true size `size` m on the long side, palette-snapped, 1 px
    ink outline (like our characters). Returns {"w", "h", "ok"}; ok = recognisable (else hold the voxel model)."""
    im = strip_outline(load_img(path, crop, 1, pitch), thick)
    inner = max(3, round(size / PX_M) - 2)
    im = fit_down(im, inner)
    snap = Snap(keep, ramp_map)
    ink = hexrgb(load_ramps()["ink"][0])
    w, h = im.size
    out = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0))
    src, dst = im.load(), out.load()
    cols = set()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] > 127:
                c = snap(src[x, y]); cols.add(c)
                dst[x + 1, y + 1] = hexrgb(c) + (255,)
    o2 = out.copy(); d2 = o2.load()
    for y in range(h + 2):
        for x in range(w + 2):
            if dst[x, y][3] == 0 and any(0 <= x + a < w + 2 and 0 <= y + b < h + 2 and dst[x + a, y + b][3]
                                         for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                d2[x, y] = ink + (255,)
    o2.save(out_png)
    return {"w": w + 2, "h": h + 2, "ok": max(w, h) >= SPRITE_MIN_PX and len(cols) >= SPRITE_MIN_COLS}


def convert(path, mode, scale=1, depth=None, inflate=1.0, relief=0, crop=None, keep=False, emissive=(), outline="strip",
            thick=2, ramp_map=None, ink="soft", res=24, pitch=0, fit=0):
    if mode == "mesh":
        return mesh_vox(path, res, Snap(keep, ramp_map))
    im = load_img(path, crop, 1, pitch)
    if outline == "strip" and mode != "floor":
        im = strip_outline(im, thick)
    if fit:
        im = fit_down(im, fit)
    if scale > 1:
        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    snap = Snap(keep, ramp_map)
    px, mask, W, H = im.load(), opaque(im), im.width, im.height
    emis = {e.lower() for e in emissive}
    col = lambda x, y: snap(px[x, y])
    inks = ink_map(im) if ink == "soft" and mode != "floor" and not keep else {}
    ramps = list(load_ramps().values())

    def darker(h, k=2):
        for r in ramps:
            if h in r:
                return r[max(0, r.index(h) - k)]
        return h

    def put(v, x, y, z, rgb_xy, surface=True):
        raw = "#%02x%02x%02x" % px[rgb_xy][:3]
        if raw in emis:
            v.lamps.append([x, y, z, raw])
        elif rgb_xy in inks:
            f = snap(inks[rgb_xy])
            v.set(x, y, z, darker(f) if surface else f)
        else:
            v.set(x, y, z, col(*rgb_xy))

    if mode in ("inflate", "slab"):
        dist = edge_dist(mask)
        half = depth if depth is not None else max(1, round(min(W, H) / 4)) if mode == "inflate" else max(1, scale)
        D = 2 * half + 1 if mode == "inflate" else half
        v = Vox(W, H, D)
        for y in range(H):
            for x in range(W):
                if not mask[y][x]:
                    continue
                vy = H - 1 - y
                if mode == "slab":
                    zs = range(D)
                else:
                    hz = min(half, max(0, math.ceil(dist[y][x] * inflate) - 1))
                    zs = range(half - hz, half + hz + 1)
                for z in zs:
                    put(v, x, vy, z, (x, y), z in (zs[0], zs[-1]))
        return v
    if mode == "lathe":
        xs = [x for y in range(H) for x in range(W) if mask[y][x]]
        axis = (min(xs) + max(xs)) / 2.0
        R = int(math.ceil(max(abs(x - axis) for x in xs))) + 1
        D = 2 * R + 1
        v = Vox(D, H, D)
        c0 = R
        for y in range(H):
            row = [x for x in range(W) if mask[y][x]]
            if not row:
                continue
            r = max(abs(x - axis) for x in row) + 0.5
            for x in range(D):
                for z in range(D):
                    rr = math.hypot(x - c0, z - c0)
                    if rr <= r:
                        sx = int(round(axis + min(rr, r - 0.5)))  # sample the right half at the same radius
                        sx = max(min(row), min(max(row), sx))
                        if not mask[y][sx]:
                            sx = min(row, key=lambda q: abs(q - sx))
                        put(v, x, H - 1 - y, z, (sx, y))
        return v
    if mode == "floor":
        base = max(1, scale)
        hmax = base + relief
        v = Vox(W, hmax, H)
        for y in range(H):
            for x in range(W):
                if not mask[y][x]:
                    continue
                r, g, b, _ = px[x, y]
                lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
                hh = base + (round(relief * max(0.0, (lum - 0.45) / 0.55)) if relief else 0)
                for vy in range(hh):
                    put(v, x, vy, y, (x, y))
        return v
    raise SystemExit("unknown mode " + mode)


# ---------------- isometric preview ----------------
def preview(v, k=6, bg=(236, 216, 176)):
    vis = [(p, c) for p, c in v.cells.items()]
    sx = lambda x, z: (x - z) * k
    sy = lambda x, y, z: (x + z) * k / 2 - y * k
    xs = [sx(x, z) for (x, y, z), _ in vis] or [0]
    ys = [sy(x, y, z) for (x, y, z), _ in vis] or [0]
    ox, oy = -min(xs) + k + 4, -min(ys) + k + 4
    im = Image.new("RGB", (int(max(xs) - min(xs) + 2 * k + 8), int(max(ys) - min(ys) + 3 * k + 8)), bg)
    dr = ImageDraw.Draw(im)
    S = v.cells
    shade = lambda c, f: tuple(int(min(255, ch * f)) for ch in hexrgb(c))
    for (x, y, z), c in sorted(vis, key=lambda pc: (pc[0][0] + pc[0][2], pc[0][1])):
        X, Y = sx(x, z) + ox, sy(x, y, z) + oy
        top = [(X, Y - k), (X + k, Y - k / 2), (X, Y), (X - k, Y - k / 2)]
        left = [(X - k, Y - k / 2), (X, Y), (X, Y + k), (X - k, Y + k / 2)]
        right = [(X, Y), (X + k, Y - k / 2), (X + k, Y + k / 2), (X, Y + k)]
        if (x, y + 1, z) not in S: dr.polygon(top, fill=shade(c, 1.05))
        if (x, y, z + 1) not in S: dr.polygon(left, fill=shade(c, 0.82))
        if (x + 1, y, z) not in S: dr.polygon(right, fill=shade(c, 0.64))
    for x, y, z, c in v.lamps:
        X, Y = sx(x, z) + ox, sy(x, y, z) + oy
        dr.rectangle([X - k / 2, Y - k / 2, X + k / 2, Y + k / 2], fill=(255, 220, 140))
    return im


def sheet(items, out, cols=6, label_h=14):
    cell_w = max(i.width for _, i in items) + 8
    cell_h = max(i.height for _, i in items) + label_h + 8
    rows = (len(items) + cols - 1) // cols
    S = Image.new("RGB", (cols * cell_w, rows * cell_h), (236, 216, 176))
    d = ImageDraw.Draw(S)
    for n, (name, im) in enumerate(items):
        x, y = (n % cols) * cell_w, (n // cols) * cell_h
        S.paste(im, (x + (cell_w - im.width) // 2, y + label_h))
        d.text((x + 4, y + 1), name, fill=(40, 26, 20))
    S.save(out)
    return S.size


def parse_opts(args):
    o = {}
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--keep-colors":
            o["keep"] = True; i += 1; continue
        if a == "--keep-outline":
            o["outline"] = "keep"; i += 1; continue
        k, val = a[2:], args[i + 1]
        if k == "crop": o["crop"] = tuple(int(t) for t in val.split(","))
        elif k == "emissive": o["emissive"] = [t.strip() for t in val.split(",")]
        elif k in ("scale", "depth", "relief", "thick", "res", "fit"): o[k] = int(val)
        elif k == "inflate": o[k] = float(val)
        i += 2
    return o


def main():
    cmd = sys.argv[1]
    if cmd == "index":
        root, out = sys.argv[2], sys.argv[3]
        files = sorted(os.path.join(dp, f) for dp, _, fs in os.walk(root) for f in fs if f.lower().endswith(".png"))
        items = []
        for n, f in enumerate(files):
            im = Image.open(f).convert("RGBA")
            if im.width > 128 or im.height > 128:  # packed sheets: skip, index the single tiles
                continue
            k = max(1, 64 // max(im.width, im.height))
            bg = Image.new("RGBA", im.size, (186, 214, 238, 255)); bg.alpha_composite(im)
            items.append((f"{len(items)} {os.path.splitext(os.path.basename(f))[0]}"[:18], bg.resize((im.width * k, im.height * k), Image.NEAREST).convert("RGB")))
        print(out, sheet(items, out, cols=12), len(items), "tiles")
    elif cmd == "one":
        path, mode, out = sys.argv[2], sys.argv[3], sys.argv[4]
        v = convert(path, mode, **parse_opts(sys.argv[5:]))
        json.dump(v.to_json(), open(out, "w"))
        preview(v).save(os.path.splitext(out)[0] + ".png")
        print(out, (v.w, v.h, v.d), len(v.cells), "voxels")
    elif cmd == "batch":
        man, outdir = sys.argv[2], sys.argv[3]
        spec = json.load(open(man))
        root = os.path.join(os.path.dirname(os.path.abspath(man)), spec.get("root", "")) if isinstance(spec, dict) else os.path.dirname(os.path.abspath(man))
        items = spec["items"] if isinstance(spec, dict) else spec
        os.makedirs(outdir, exist_ok=True)
        prev = []
        for it in items:
            o = {k: it[k] for k in ("scale", "depth", "inflate", "relief", "keep", "emissive", "outline", "thick", "ink", "res", "pitch", "fit") if k in it}
            m = dict(spec.get("map", {}) if isinstance(spec, dict) else {}); m.update(it.get("map", {}))
            if m: o["ramp_map"] = m
            if "crop" in it: o["crop"] = tuple(it["crop"])
            src = it["src"]
            src = os.path.join(root, src) if isinstance(src, str) else \
                [[os.path.join(root, q) for q in r] if isinstance(r, list) else os.path.join(root, r) for r in src]
            v = convert(src, it["mode"], **o)
            j = v.to_json()
            if "size" in it:  # small item: true size (m, long side); the engine scales the model by "s"
                j["s"] = round(it["size"] / (max(v.w, v.h) * VOX_M), 4)
                if it["mode"] != "mesh":
                    j["sprite"] = item_sprite(src, it["size"], os.path.join(outdir, it["name"] + ".item.png"),
                                              o.get("crop"), o.get("pitch", 0), o.get("thick", 2), o.get("ramp_map"), o.get("keep", False))
            json.dump(j, open(os.path.join(outdir, it["name"] + ".json"), "w"))
            p = preview(v); p.save(os.path.join(outdir, it["name"] + ".png")); prev.append((it["name"], p))
            print(it["name"], it["mode"], (v.w, v.h, v.d), len(v.cells))
        print(sheet(prev, os.path.join(outdir, "_sheet.png"), cols=4))
        # <outdir>/../index.json: {pack: [model names]} for loaders / VoxGallery.tsx
        ip = os.path.join(os.path.dirname(os.path.abspath(outdir)), "index.json")
        idx = json.load(open(ip)) if os.path.exists(ip) else {}
        idx[os.path.basename(os.path.abspath(outdir))] = sorted(f[:-5] for f in os.listdir(outdir) if f.endswith(".json"))
        json.dump(idx, open(ip, "w"), indent=1, sort_keys=True)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
