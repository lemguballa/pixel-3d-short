// Pixel-art sprites for the 2D-in-3D look: a pixel pen that writes single pixels from the palette, an auto outline,
// cached NEAREST-filtered textures, our own procedural cast (front / side / back, 4-frame walk, blinks, expressions)
// and small effect / foliage sprites. This file plays the role toon.ts plays in the cartoon engine.
//
// Grid: a character frame is 32 x 48 sprite pixels, soles on row 47, centre between columns 15 and 16.
// Scale: PX_M metres per sprite pixel (an adult is ~38 px = ~1.7 m). Keep ONE pixel size for every sprite in a shot,
// mixed pixel sizes are the first thing that breaks the look.
// Animation runs on its own clock: sprite frames step at ANIM_FPS (8-12) while cameras glide at 30 fps.
import * as THREE from "three";
import { RAMPS, RampName, ramp, stepIn } from "./palette";

export const SPR_W = 32, SPR_H = 48;
export const PX_M = 0.045;          // metres per sprite pixel
export const ANIM_FPS = 10;         // walk / idle frame rate (classic pixel animation), independent of the 30 fps camera

type RGBA = [number, number, number, number];
const toRGBA = (hex: string): RGBA => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]; };
const toHex = (r: number, g: number, b: number) => "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);

/** deterministic random in [0, 1) */
export const hash = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** sprite frame index for a time in seconds: steps at fps, wraps at n */
export const stepFrame = (tSec: number, n = 4, fps = ANIM_FPS) => ((Math.floor(tSec * fps) % n) + n) % n;

// ---------------- pixel pen ----------------
export class PixelPen {
  readonly w: number; readonly h: number;
  readonly data: Uint8ClampedArray;
  constructor(w: number, h: number) { this.w = w; this.h = h; this.data = new Uint8ClampedArray(w * h * 4); }
  inside(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x: number, y: number, c: string | null) {
    x = Math.round(x); y = Math.round(y);
    if (!this.inside(x, y)) return;
    const i = (y * this.w + x) * 4;
    if (c === null) { this.data[i + 3] = 0; return; }
    const [r, g, b] = toRGBA(c);
    this.data[i] = r; this.data[i + 1] = g; this.data[i + 2] = b; this.data[i + 3] = 255;
  }
  get(x: number, y: number): string | null {
    if (!this.inside(x, y)) return null;
    const i = (y * this.w + x) * 4;
    return this.data[i + 3] < 128 ? null : toHex(this.data[i], this.data[i + 1], this.data[i + 2]);
  }
  filled(x: number, y: number) { return this.inside(x, y) && this.data[(y * this.w + x) * 4 + 3] >= 128; }
  rect(x: number, y: number, w: number, h: number, c: string | null) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  hline(x0: number, x1: number, y: number, c: string) { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, c); }
  /** symmetric pair about the sprite centre line between columns cx-1 and cx (o = 0 is the two centre pixels) */
  sym(o: number, y: number, c: string, cx = SPR_W / 2) { this.set(cx - 1 - o, y, c); this.set(cx + o, y, c); }
  /** Bresenham line, 1 px */
  line(x0: number, y0: number, x1: number, y1: number, c: string) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  /** thick limb from (x0, y0) down to (x1, y1): one run of w pixels per row */
  limb(x0: number, y0: number, x1: number, y1: number, w: number, c: string) {
    const n = Math.max(1, y1 - y0);
    for (let y = y0; y <= y1; y++) { const x = Math.round(x0 + ((x1 - x0) * (y - y0)) / n); this.rect(x, y, w, 1, c); }
  }
  /** filled ellipse, pixel-centred */
  ell(cx: number, cy: number, rx: number, ry: number, c: string) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x - cx) / Math.max(rx, 0.5), v = (y - cy) / Math.max(ry, 0.5);
        if (u * u + v * v <= 1.0) this.set(x, y, c);
      }
  }
  /** 4x4 Bayer dither between two colours, t = share of b (0..1): the only way pixel art does gradients */
  dither(x: number, y: number, a: string, b: string, t: number) {
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    this.set(x, y, (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < t ? b : a);
  }
  /** 1 px outline around everything drawn. "ink" = one dark colour; "selout" = each edge pixel takes a darker step of
   *  the colour it borders (softer, used for foliage and far props) */
  outline(mode: "ink" | "selout" = "ink", ink: string = RAMPS.ink[1]) {
    const add: [number, number, string][] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.filled(x, y)) continue;
      const n: [number, number][] = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
      const hit = n.find(([a, b]) => this.filled(a, b));
      if (!hit) continue;
      add.push([x, y, mode === "ink" ? ink : stepIn(this.get(hit[0], hit[1])!, -2)]);
    }
    for (const [x, y, c] of add) this.set(x, y, c);
  }
  /** move every drawn pixel of rows [y0, y1) by (dx, dy), painting over what is there (used for crouch / lean /
   *  breath / nod: whole-pixel squash and posture without ever scaling the sprite) */
  shift(y0: number, y1: number, dx: number, dy: number) {
    if (!dx && !dy) return;
    const w = this.w, px: [number, number, number, number, number, number][] = [];
    for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (this.data[i + 3] < 128) continue;
      px.push([x, y, this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]]);
      this.data[i + 3] = 0;
    }
    for (const [x, y, r, g, b, a] of px) {
      const X = x + dx, Y = y + dy;
      if (!this.inside(X, Y)) continue;
      const i = (Y * w + X) * 4; this.data[i] = r; this.data[i + 1] = g; this.data[i + 2] = b; this.data[i + 3] = a;
    }
  }
  /** copy the filled pixels of row src onto row dst */
  copyRow(src: number, dst: number) {
    if (src < 0 || dst < 0 || src >= this.h || dst >= this.h) return;
    for (let x = 0; x < this.w; x++) {
      const a = (src * this.w + x) * 4, b = (dst * this.w + x) * 4;
      if (this.data[a + 3] >= 128) for (let k = 0; k < 4; k++) this.data[b + k] = this.data[a + k];
    }
  }
  flipX() {
    const d = this.data, w = this.w;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < w >> 1; x++)
      for (let k = 0; k < 4; k++) { const a = (y * w + x) * 4 + k, b = (y * w + (w - 1 - x)) * 4 + k; const t = d[a]; d[a] = d[b]; d[b] = t; }
  }
  /** copy onto a canvas at (dx, dy) in sprite pixels */
  commit(g: CanvasRenderingContext2D, dx = 0, dy = 0) { g.putImageData(new ImageData(new Uint8ClampedArray(this.data), this.w, this.h), dx, dy); }
}

// ---------------- crisp textures ----------------
/** nearest filtering, no mipmaps: every sprite pixel stays a hard square at any distance */
export const crisp = <T extends THREE.Texture>(t: T, repeat = false): T => {
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
};
const cache = new Map<string, THREE.CanvasTexture>();
/** cached sprite texture: draw into a w x h pixel pen once per key */
export const spriteTex = (key: string, w: number, h: number, draw: (p: PixelPen) => void, repeat = false) => {
  let t = cache.get(key);
  if (!t) {
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const p = new PixelPen(w, h);
    draw(p);
    p.commit(cv.getContext("2d")!);
    t = crisp(new THREE.CanvasTexture(cv), repeat);
    cache.set(key, t);
  }
  return t;
};
/** a hand-drawn sheet (Aseprite export, PNG in public/): returns one texture per cell, row-major, nearest-filtered */
export const sheetFrames = (sheet: THREE.Texture, cols: number, rows: number) => {
  crisp(sheet);
  const out: THREE.Texture[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const t = sheet.clone();
    t.repeat.set(1 / cols, 1 / rows); t.offset.set(c / cols, 1 - (r + 1) / rows); t.needsUpdate = true;
    out.push(t);
  }
  return out;
};

// ---------------- our cast ----------------
/** "three" = three-quarter front: the in-between of front and side (turns, orbiting cameras); like "side" it faces
 *  screen right unless mirrored */
export type Facing = "front" | "three" | "side" | "back";
export type Expr = "neutral" | "happy" | "talk" | "shock" | "sad" | "angry" | "smug" | "yawn" | "puzzled";
/** crown: a gold circlet with three points (ramp ochre / mustard, band = the jewel); nasal: the 11th-12th c. conical
 *  helmet with a nose guard (ramp grey / stone); veil: a married woman's head cloth (11th-13th c.) over the hair,
 *  falling past the cheeks onto the shoulders (ramp cream / plaster / white; warm, low contrast: the old "hood" reads
 *  as a helmet frame); kettle: the iron "kettle hat" of foot soldiers and militia (c. 1250-1450): a round crown with
 *  a wide brim; greathelm: the flat-topped great helm of knights c. 1300 (covers the whole head, an eye slit, breaths;
 *  no face shows: use it for knights in action, a mail coif = hood "grey" when the face must act) */
export type Hat = { kind: "cap" | "tophat" | "helmet" | "hood" | "bonnet" | "slouch" | "fieldcap" | "crown" | "nasal" | "veil" | "kettle" | "greathelm" | "eboshi" | "hachimaki" | "kasa" | "pilos" | "nvg"; ramp: RampName; band?: RampName };
export type Look = {
  skin: RampName; hair: RampName; hairStyle: "short" | "long" | "bun" | "spiky" | "bald" | "topknot" | "bob" | "ponytail";
  top: RampName; bottom: RampName; shoes: RampName;
  hat?: Hat; beard?: boolean; dress?: boolean; kid?: boolean; belt?: RampName;
  /** white bandages on the character's LEFT side (viewer's right in front view): head wrap, cheek pad, left arm */
  bandage?: boolean;
  /** thin dark round glasses */
  glasses?: boolean;
  /** a tie down the shirt front (front view) */
  tie?: RampName;
  /** a rifle slung on the right shoulder (front: barrel up beside the arm; side/back: across the back) */
  rifle?: boolean;
  /** a backpack (side/back: the pack; front: two straps) */
  pack?: RampName;
  /** what the hands hold with arm "hold" (both hands in front of the chest) */
  held?: "paper" | "camera" | "sword" | "horn" | "bowl" | "sake" | "incense" | "carbine";
  /** a plate carrier over the top (modern soldier): this ramp, a darker pouch row and shoulder straps */
  vest?: RampName;
  /** Edo samurai: the two sheathed swords (daisho) at the left hip, hilts forward (edge up) */
  daisho?: boolean;
  /** a short Greek chiton / exomis: the tunic hangs 5 px over the thighs (use bottom "skin" for bare legs) */
  tunic?: boolean;
  /** faded, patched clothes (darker patches on the top and trousers) */
  patched?: boolean;
  /** a mantle / cloak hanging from the shoulders (front: its edges at the sides; side: down the back; back: covers it) */
  cape?: RampName;
  /** mail: a ring texture over the tunic (use top "grey" or "stone") */
  mail?: boolean;
  /** an apron over the front (butchers, smiths) */
  apron?: RampName;
  /** a long weapon or tool in the near / right hand, upright beside the body (arm "down" or "hold"), raised with arm
   *  "up", levelled forward with side-view arm "mid" / "point". goedendag = a heavy club with an iron spike (Flemish
   *  militia 1302); pike = a long spear (the shaft runs off the top of the cell); spade = a digging spade (blade down) */
  weapon?: "goedendag" | "pike" | "spade" | "blade";
  /** kimono: the crossed collar (left over right) in this ramp, with the white under-collar showing at the neck */
  collar?: RampName;
  /** a Buddhist monk's kesa: a band from the left shoulder across to the right hip (front / back), a strap in side view */
  kesa?: RampName;
  /** Japanese school uniforms (The Second Button). gakuran: the black stand-collar jacket with five gold buttons (top:
   *  "namako"); "no2" = the second button is gone; "open" = all gone, the jacket flaps open over a white shirt.
   *  sailor: the sailor collar with white stripes, this ramp = the scarf. blazer: lapels, white shirt, this ramp = the tie */
  gakuran?: "full" | "no2" | "open";
  sailor?: RampName;
  blazer?: RampName;
  /** a knee-length pleated skirt in this ramp over bare legs (bottom: the skin ramp) and dark socks */
  skirt?: RampName;
  /** pink cheeks */
  blush?: boolean;
  /** a hair clip (front / three) */
  clip?: RampName;
  /** the graduation flower pinned on the left chest (viewer's right) */
  corsage?: boolean;
};
/** frame: -1 = idle stand, 0..steps-1 = walk/run cycle (0 = contact, steps/4 = passing); blink 0..1 (> .5 = closed).
 *  Motion fields (driven by motion.ts; SKILL.md "Character motion"). All are whole-pixel changes to the SAME drawing,
 *  so the simple design stays and the pixel size never changes:
 *  steps: 4 (classic) or 8 (smooth: an in-between for every stride position); run: longer stride, higher lift, bent
 *  pumping arms, 1 px forward lean; crouch: -1 = stretch (1 px taller: take-off, reaching up), 1..3 = upper body down
 *  n px (anticipation, landing, the weight of a stop, ducking); lean: upper body n px toward the facing direction (+)
 *  or back (-) (side / three views); breath: 1 = exhale (head + shoulders 1 px down); nod: 1 = head 1 px down;
 *  gaze: eyes 1 px toward screen left (-1) / right (+1) in front and three views (before mirroring); sit: seated
 *  (hips at seat height ~0.45 m: stand the billboard on the floor in front of the seat).
 *  arm "mid" = the in-between of down and up (side view: reaching / pointing ahead), "midBoth" = both arms half up. */
export type Pose = {
  facing: Facing; frame: number; expr?: Expr; blink?: number; mirror?: boolean;
  arm?: "down" | "mid" | "midBoth" | "up" | "point" | "both" | "left" | "hold" | "carry";
  steps?: 4 | 8; run?: boolean; crouch?: number; lean?: number; breath?: number; nod?: number; gaze?: number; sit?: boolean;
  /** seiza: kneeling, sitting on the heels (the body drops 8 px, a folded lap at the floor) */
  kneel?: boolean;
};

export const VILLAGER: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "blue", bottom: "wood", shoes: "ink" };
export const GUARD: Look = { skin: "skin", hair: "hairBk", hairStyle: "short", top: "red", bottom: "grey", shoes: "ink", hat: { kind: "helmet", ramp: "grey" }, belt: "ochre" };
export const MERCHANT: Look = { skin: "skin2", hair: "hairBk", hairStyle: "bald", top: "purple", bottom: "wood", shoes: "wood", beard: true, hat: { kind: "tophat", ramp: "ink", band: "red" } };
export const KIDLOOK: Look = { skin: "skin", hair: "hairBl", hairStyle: "spiky", top: "ochre", bottom: "blue", shoes: "red", kid: true, hat: { kind: "cap", ramp: "green" } };
export const LADY: Look = { skin: "skin", hair: "hairBr", hairStyle: "bun", top: "green", bottom: "green", shoes: "wood", dress: true };

/** crowd variety from a seed: same seed = same person */
export const villager = (seed: number): Look => {
  const tops: RampName[] = ["blue", "red", "green", "ochre", "purple", "grey"];
  const hairs: RampName[] = ["hairBr", "hairBk", "hairBl"];
  const styles: Look["hairStyle"][] = ["short", "long", "bun", "spiky", "bald"];
  const pick = <T,>(a: T[], k: number) => a[Math.floor(hash(seed, k) * a.length) % a.length];
  const dress = hash(seed, 5) < 0.3;
  return {
    skin: hash(seed, 1) < 0.35 ? "skin2" : "skin", hair: pick(hairs, 2), hairStyle: pick(styles, 3), top: pick(tops, 4),
    bottom: dress ? pick(tops, 4) : pick<RampName>(["wood", "grey", "blue"], 6), shoes: pick<RampName>(["ink", "wood"], 7), dress,
    hat: hash(seed, 8) < 0.3 ? { kind: pick<Hat["kind"]>(["cap", "tophat", "bonnet"], 9), ramp: pick<RampName>(["red", "ochre", "grey", "ink"], 10) } : undefined,
    beard: !dress && hash(seed, 11) < 0.25,
  };
};

const HEAD_HALF = [3, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5, 4]; // half-widths of the 14 head rows (front view)
const C = SPR_W / 2;

/** draw one character frame into a 32 x 48 pen (call outline() after, spriteFrame() does both) */
export const drawChar = (p: PixelPen, L: Look, P: Pose) => {
  const S = RAMPS[L.skin], H = RAMPS[L.hair], T = RAMPS[L.top], B = RAMPS[L.bottom], F = RAMPS[L.shoes], K = RAMPS.ink;
  const n = P.steps ?? 4, walk = P.frame >= 0 && !P.sit && !P.kneel, f = walk ? ((P.frame % n) + n) % n : -1;
  const run = walk && !!P.run, ph = walk ? (2 * Math.PI * f) / n : 0, cs = Math.cos(ph), sn = Math.sin(ph);
  const SWING = run ? 6 : 4, LIFT = run ? 3 : 2;
  const swing = walk ? Math.round(SWING * cs) : 0;                        // near foot ahead (+) / behind (-)
  const liftFar = walk ? Math.max(0, Math.round(LIFT * sn)) : 0, liftNear = walk ? Math.max(0, Math.round(-LIFT * sn)) : 0;
  const bob = walk && Math.abs(cs) < 0.5 ? -1 : 0;                       // run: the lifted foot carries the stride (a 2 px bob read as tiptoe)
  const legLen = L.kid ? 5 : 10, torsoLen = L.kid ? 9 : 12;
  const shoeTop = 45, pantsTop = shoeTop - legLen, torsoTop = pantsTop - torsoLen + bob, headTop = torsoTop - 13;
  const eyeY = headTop + 7, mY = headTop + 11;
  const side = P.facing === "side", back = P.facing === "back", three = P.facing === "three";

  // ---- legs + shoes (side: two limbs that scissor; front/back: two columns, one lifts on passing frames)
  if (P.kneel) { /* legs folded under: the lap is drawn after the posture shift */ }
  else if (P.sit) {                                                             // seated: thighs forward, shins down to the floor
    if (side) {
      p.rect(C - 3, pantsTop, 10, 3, B[1]); p.rect(C - 3, pantsTop, 10, 1, B[2]);
      p.rect(C + 4, pantsTop + 3, 3, shoeTop - pantsTop - 3, B[1]); p.rect(C + 4, shoeTop, 5, 3, F[1]);
    } else {
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? C - 5 : C + 1;
        p.rect(x0, pantsTop, 4, 3, s < 0 ? B[3] : B[2]);                     // thighs toward the lens: short and lit
        p.rect(x0, pantsTop + 3, 4, shoeTop - pantsTop - 3, s < 0 ? B[2] : B[1]);
        p.rect(s < 0 ? x0 - 1 : x0, shoeTop, 5, 3, F[1]);
      }
    }
  } else if (side) {
    const legs: [number, string, string, number][] = [[-swing, B[1], F[0], liftFar], [swing, B[2], F[1], liftNear]]; // far, near
    for (const [dx0, col, shoe, lift] of legs) {
      const dx = dx0 + (run ? lift : 0);                                    // run: the lifted knee drives forward
      p.limb(15, pantsTop + bob, 15 + dx, shoeTop - 1 - lift, 3, col);
      p.rect(15 + dx, shoeTop - lift, 4, 3, shoe);
    }
  } else {
    for (const s of [-1, 1]) {
      const lift = s < 0 ? liftFar : liftNear;
      const x0 = s < 0 ? C - 5 : C + 1;
      p.rect(x0, pantsTop + bob, 4, shoeTop - pantsTop - lift - bob, s < 0 ? B[2] : B[1]);
      p.rect(s < 0 ? x0 - 1 : x0, shoeTop - lift, 5, 3, F[1]);
      p.rect(s < 0 ? x0 - 1 : x0, shoeTop - lift, 5, 1, F[Math.min(2, F.length - 1)]);
    }
    p.rect(C - 1, pantsTop + bob, 2, 2, B[1]); // crotch
  }

  // ---- school skirt: dark socks on the bare legs (the skirt itself is drawn with the torso)
  if (L.skirt && !P.kneel) for (let y = shoeTop - 5; y < shoeTop; y++) for (let x = 0; x < SPR_W; x++) { const c0 = p.get(x, y); if (c0 === B[1] || c0 === B[2]) p.set(x, y, RAMPS.namako[c0 === B[1] ? 0 : 1]); }
  // ---- arms behind the torso (side view far arm)
  const armSwing = side && walk ? Math.round((run ? -4 : -3) * cs) : 0, handUp = run ? 4 : 0; // run: bent, pumping arms
  if (L.cape && !back) {                                                    // mantle behind the body
    const Cp = RAMPS[L.cape];
    if (side) { for (let y = torsoTop; y < shoeTop - 2; y++) { const w = 3 + Math.min(2, Math.floor((y - torsoTop) / 6)); p.rect(C - 4 - w, y, w + 1, 1, y === torsoTop ? Cp[3] : Cp[1]); } }
    else for (const x of [C - 8, C + 6]) { p.rect(x, torsoTop, 2, shoeTop - 2 - torsoTop, Cp[1]); p.rect(x, torsoTop, 2, 1, Cp[3]); }
  }
  if (side && !P.sit && !P.kneel) {
    if (P.arm === "carry") { p.limb(16, torsoTop + 1, 13, torsoTop + torsoLen - 2, 2, T[1]); p.rect(12, torsoTop + torsoLen - 1, 2, 2, S[2]); }   // far hand back under the rider's knee
    else { p.limb(16, torsoTop + 1, 16 - armSwing, torsoTop + torsoLen - 2 - handUp, 2, T[1]); p.rect(16 - armSwing, torsoTop + torsoLen - 1 - handUp, 2, 2, S[2]); }
  }

  // ---- gear behind the body (side view): pack, rifle across the back
  if (side && L.pack) { const Pk = RAMPS[L.pack]; p.rect(C - 9, torsoTop, 5, 10, Pk[2]); p.rect(C - 9, torsoTop, 5, 1, Pk[3]); p.rect(C - 9, torsoTop + 9, 5, 1, Pk[1]); p.rect(C - 10, torsoTop + 2, 1, 6, Pk[1]); }
  if (side && L.rifle) { p.line(C - 7, torsoTop - 5, C + 1, torsoTop + torsoLen + 1, RAMPS.dwood[3]); p.line(C - 7, torsoTop - 6, C - 4, torsoTop, RAMPS.ink[2]); }
  // ---- torso (dress flares over the legs)
  const tHalf = side ? 4 : 5;
  for (let y = torsoTop; y < pantsTop + bob; y++) {
    const half = y === torsoTop ? tHalf - 1 : tHalf;
    for (let o = 0; o < half; o++) {
      const lit = side ? T[2] : o === half - 1 ? T[1] : T[2];
      p.sym(o, y, lit);
    }
    if (!side) p.set(C - tHalf, y, T[3]); // top-left light
  }
  if (L.dress && !P.kneel) for (let y = pantsTop + bob; y < shoeTop - 2; y++) {
    const half = tHalf + Math.min(2, Math.floor((y - pantsTop) / 3));
    for (let o = 0; o < half; o++) p.sym(o, y, o === half - 1 ? T[1] : T[2]);
  }
  if (L.skirt && !P.kneel) {
    const Sk = RAMPS[L.skirt], top = pantsTop + bob - 1;
    if (P.sit) p.rect(side ? C - 4 : C - 6, top, side ? 10 : 12, 4, Sk[2]);
    else for (let y = top; y < top + 7; y++) {
      const half = tHalf + Math.min(2, Math.floor((y - top) / 2)), sw = side ? Math.round(swing * 0.2 * ((y - top) / 6)) : 0;
      for (let o = 0; o < half; o++) for (const x of [C - 1 - o + sw, C + o + sw]) p.set(x, y, y === top + 6 ? Sk[1] : (((x % 3) + 3) % 3 === 0 ? Sk[1] : x < C - 2 ? Sk[3] : Sk[2]));
    }
  }
  if (L.tunic && !P.sit) for (let y = pantsTop + bob; y < pantsTop + bob + 5; y++) {
    const half = tHalf + (y > pantsTop + bob + 2 ? 1 : 0), sw = side ? Math.round(swing * 0.3) : 0;
    for (let o = 0; o < half; o++) p.sym(o, y, o === half - 1 || y === pantsTop + bob + 4 ? T[1] : T[2], C + sw);
  }
  if (L.tunic && P.sit) p.rect(side ? C - 3 : C - 5, pantsTop, side ? 10 : 10, 2, T[2]);
  if (L.belt) p.rect(C - tHalf, pantsTop + bob - 2, tHalf * 2, 1, RAMPS[L.belt][2]);
  if (L.patched) { const k = (x: number, y: number) => p.set(x, y, T[1]); k(C - 3, torsoTop + 4); k(C - 2, torsoTop + 4); k(C - 3, torsoTop + 5); k(C + 2, torsoTop + 8); k(C + 1, torsoTop + 9); p.set(C - 4, pantsTop + 5, B[0]); p.set(C - 3, pantsTop + 5, B[0]); p.set(C + 2, pantsTop + 2, B[0]); }
  if (L.mail) for (let y = torsoTop + 1; y < pantsTop + bob; y++) for (let x = C - tHalf; x < C + tHalf; x++) if ((x + y) % 2 === 0 && p.filled(x, y)) p.set(x, y, T[1]);
  if (back && L.cape) { const Cp = RAMPS[L.cape]; for (let y = torsoTop; y < shoeTop - 2; y++) { const h = tHalf + 1 + Math.min(2, Math.floor((y - torsoTop) / 5)); for (let o = 0; o < h; o++) p.sym(o, y, o === h - 1 ? Cp[1] : y === torsoTop ? Cp[3] : Cp[2]); } }
  if (back && L.pack) { const Pk = RAMPS[L.pack]; p.rect(C - 5, torsoTop + 1, 10, 10, Pk[2]); p.rect(C - 5, torsoTop + 1, 10, 1, Pk[3]); p.rect(C - 4, torsoTop + 5, 8, 1, Pk[1]); }
  else if (!side && L.pack) { const Pk = RAMPS[L.pack]; for (const x of [C - 4, C + 3]) p.rect(x, torsoTop, 1, torsoLen - 3, Pk[1]); }
  if (back && L.rifle) { p.line(C + 5, torsoTop - 6, C - 5, torsoTop + torsoLen, RAMPS.dwood[3]); p.line(C + 5, torsoTop - 7, C + 3, torsoTop - 3, RAMPS.ink[2]); }
  if (L.apron && !back) { const Ap = RAMPS[L.apron]; const x0 = side ? C : C - 4, w = side ? 3 : 8; p.rect(x0, torsoTop + 4, w, pantsTop + bob - torsoTop - 4 + 6, Ap[3]); p.rect(x0, torsoTop + 4, w, 1, Ap[2]); if (!side) p.rect(x0, pantsTop + bob + 5, w, 1, Ap[2]); }
  if (L.collar && !back) {                                                    // kimono collar: left panel over right, white under-collar
    const Co = RAMPS[L.collar], W0 = RAMPS.white;
    if (side) { p.line(C + 2, torsoTop, C - 1, torsoTop + 6, Co[3]); p.set(C + 3, torsoTop, W0[2]); }
    else for (let k = 0; k < 5; k++) { p.set(C - 4 + k, torsoTop + k, Co[3]); p.set(C + 3 - k, torsoTop + k, Co[3]); if (k < 3) for (let x = C - 3 + k; x <= C + 2 - k; x++) p.set(x, torsoTop + k, k === 0 ? S[2] : W0[2]); }   // a V: the collar crosses at the chest
  }
  if (L.kesa) {                                                              // the monk's kesa band
    const Ks = RAMPS[L.kesa];
    if (side) p.rect(C - 1, torsoTop, 2, pantsTop + bob - torsoTop + 2, Ks[2]);
    else for (let y = torsoTop; y < pantsTop + bob + 3; y++) { const x = Math.round(C + 4 - ((y - torsoTop) * 9) / (pantsTop + bob + 3 - torsoTop)) + (back ? 0 : 0); const xx = back ? 2 * C - 1 - x : x; p.set(xx, y, Ks[3]); p.set(xx - 1, y, Ks[2]); p.set(xx + 1, y, Ks[2]); }
  }
  if (L.daisho) {                                                           // two sheathed swords at the left hip, hilts forward
    const Kd = RAMPS.ink, y = pantsTop + bob - 2;
    if (side) { p.line(C - 9, y + 4, C + 5, y - 1, Kd[2]); p.line(C - 6, y + 4, C + 3, y + 1, Kd[1]); p.set(C + 1, y, RAMPS.ochre[2]); }
    else if (back) { p.rect(C - tHalf - 2, y + 1, 3, 1, Kd[2]); }
    else { p.line(C + 2, y + 1, C + 7, y - 2, Kd[2]); p.line(C + 3, y + 2, C + 7, y, Kd[1]); }
  }
  if (!back && !side) p.sym(0, torsoTop, S[2]); // neck

  // ---- school uniforms (under the arms)
  if (L.gakuran && !back) {
    const Gd = RAMPS.mustard, y1 = pantsTop + bob, cx = side ? C + 3 : three ? C + 1 : C - 1;
    if (L.gakuran === "open") {                                              // no buttons left: a white shirt, the fronts flapping
      const Wh = RAMPS.white, fl = walk ? (f % 4 < 2 ? 1 : 2) : 1;
      if (side) { p.rect(C + 1, torsoTop + 1, 3, y1 - torsoTop - 1, Wh[2]); p.rect(C + 3, torsoTop + 4, 1, y1 - torsoTop - 5, Wh[3]); p.rect(C - 4 - fl, y1 - 3, 3, 4, T[2]); }
      else {
        for (let y = torsoTop + 1; y < y1; y++) { const w = 2 + (y > torsoTop + 5 ? 1 : 0); p.rect(C - w, y, 2 * w, 1, Wh[3]); p.set(C + w - 1, y, Wh[2]); }
        p.rect(C - tHalf - fl, y1 - 3, 2 + fl, 4, T[2]); p.rect(C + tHalf - 2, y1 - 3, 2 + fl, 4, T[1]);
        p.set(C - tHalf - fl, y1, T[3]);
      }
    } else {
      if (!side) p.rect(cx + 1, torsoTop + 2, 1, y1 - torsoTop - 2, T[1]);      // the placket edge
      for (let k = 0; k < 5; k++) {
        if (k === 1 && L.gakuran === "no2") continue;
        p.set(cx, torsoTop + 2 + 2 * k, k === 1 ? Gd[4] : Gd[2]);
      }
    }
  }
  if (L.sailor) {
    const Wh = RAMPS.white, Sc = RAMPS[L.sailor];
    if (back) { p.rect(C - 5, torsoTop, 10, 6, T[1]); p.rect(C - 4, torsoTop + 4, 8, 1, Wh[3]); p.rect(C - 4, torsoTop + 1, 1, 3, Wh[2]); p.rect(C + 3, torsoTop + 1, 1, 3, Wh[2]); }
    else if (side) { p.rect(C - 4, torsoTop + 1, 4, 5, T[1]); p.rect(C - 4, torsoTop + 4, 3, 1, Wh[3]); p.line(C, torsoTop + 1, C + 2, torsoTop + 4, Wh[3]); p.rect(C + 2, torsoTop + 5, 2, 3, Sc[2]); p.set(C + 2, torsoTop + 5, Sc[3]); }
    else {
      const cx = three ? C + 1 : C;
      for (let k = 0; k < 4; k++) { p.set(cx - 5 + k, torsoTop + 1 + k, Wh[3]); p.set(cx + 4 - k, torsoTop + 1 + k, Wh[3]); }
      p.rect(cx - 1, torsoTop + 2, 2, 2, S[3]);
      p.rect(cx - 2, torsoTop + 5, 4, 2, Sc[3]); p.set(cx - 2, torsoTop + 7, Sc[2]); p.set(cx + 1, torsoTop + 7, Sc[2]); p.set(cx - 2, torsoTop + 8, Sc[2]); p.set(cx + 1, torsoTop + 8, Sc[2]);
    }
  }
  if (L.blazer && !back) {
    const Wh = RAMPS.white, Ti = RAMPS[L.blazer], cx = side ? C + 3 : three ? C + 1 : C;
    if (side) { p.rect(cx - 1, torsoTop + 1, 2, 4, Wh[3]); p.set(cx, torsoTop + 2, Ti[2]); }
    else { for (let k = 0; k < 5; k++) p.rect(cx - 3 + Math.floor(k / 2), torsoTop + 1 + k, 6 - 2 * Math.floor(k / 2), 1, Wh[3]); p.rect(cx - 1, torsoTop + 1, 2, 5, Ti[2]); p.set(cx - 1, torsoTop + 8, RAMPS.grey[3]); p.set(cx - 1, torsoTop + 10, RAMPS.grey[3]); }
  }
  if (L.corsage && !back && !side) { const Pk = RAMPS.sakura, fx = C + 2; p.rect(fx, torsoTop + 3, 2, 2, Pk[4]); p.set(fx + 1, torsoTop + 4, Pk[2]); p.set(fx, torsoTop + 5, RAMPS.grass[3]); }
  // ---- plate carrier (modern soldier): over the torso, under the arms
  if (L.vest) {
    const Vr = RAMPS[L.vest], y0 = torsoTop + 1, y1 = torsoTop + torsoLen - 2;
    if (side) { p.rect(C - 5, y0, 9, y1 - y0, Vr[2]); p.rect(C + 3, y0 + 1, 1, y1 - y0 - 1, Vr[1]); p.hline(C - 5, C + 3, y1 - 3, Vr[1]); p.rect(C - 6, y0 + 1, 1, y1 - y0 - 2, Vr[1]); }
    else { p.rect(C - tHalf, y0, 2 * tHalf, y1 - y0, Vr[2]); p.hline(C - tHalf, C + tHalf - 1, y0, Vr[3]); if (!back) for (let x = C - tHalf + 1; x < C + tHalf - 1; x += 3) p.rect(x, y1 - 4, 2, 3, Vr[1]); else p.rect(C - 3, y0 + 2, 6, 4, Vr[1]); }
  }
  // ---- near arms
  if (P.arm === "hold") {
    const hy = torsoTop + 5;
    if (side) { p.limb(15, torsoTop + 1, 16, hy, 2, T[2]); p.limb(16, hy, C + 6, hy, 2, T[2]); p.rect(C + 6, hy, 2, 2, S[3]); }
    else { for (const s of [-1, 1]) { const x = s < 0 ? C - tHalf - 2 : C + tHalf; p.rect(x, torsoTop + 1, 2, 4, s < 0 ? T[3] : T[1]); } p.rect(C - 5, hy, 3, 2, T[2]); p.rect(C + 2, hy, 3, 2, T[1]); p.rect(C - 3, hy, 2, 2, S[3]); p.rect(C + 1, hy, 2, 2, S[3]); }
    const hx = side ? C + 7 : C, W = RAMPS.white, K2 = RAMPS.ink, held = back ? undefined : L.held;
    if (held === "paper") { if (side) { p.rect(hx - 1, hy - 5, 2, 6, W[3]); p.set(hx, hy - 3, W[1]); } else { p.rect(hx - 4, hy - 5, 8, 6, W[3]); p.hline(hx - 3, hx + 2, hy - 3, W[1]); p.hline(hx - 3, hx + 1, hy - 1, W[1]); } }
    if (held === "camera") { if (side) { p.rect(hx - 1, hy - 3, 3, 4, K2[2]); p.set(hx + 2, hy - 2, RAMPS.grey[3]); } else { p.rect(hx - 3, hy - 3, 6, 4, K2[2]); p.rect(hx - 1, hy - 2, 2, 2, RAMPS.grey[3]); p.set(hx - 3, hy - 4, RAMPS.grey[4]); } }
    if (held === "bowl") { const Bw = RAMPS.dwood; if (side) { p.rect(hx - 2, hy - 3, 6, 3, Bw[3]); p.hline(hx - 3, hx + 4, hy - 4, Bw[4]); } else { p.rect(hx - 5, hy - 3, 10, 3, Bw[3]); p.hline(hx - 6, hx + 5, hy - 4, Bw[4]); p.hline(hx - 4, hx + 3, hy - 1, Bw[2]); } }
    if (held === "incense") { const Wd = RAMPS.wood; for (let k = 0; k < 3; k++) { p.rect(hx - 1 + k, hy - 7, 1, 7, Wd[3 - (k % 2)]); p.set(hx - 1 + k, hy - 8, RAMPS.fire[3]); } }
    if (held === "carbine") { const K3 = RAMPS.ink; if (side) { p.hline(hx - 6, hx + 8, hy - 1, K3[1]); p.hline(hx - 7, hx - 3, hy, K3[1]); p.rect(hx - 1, hy, 2, 3, K3[2]); p.set(hx + 8, hy - 2, K3[2]); } else { p.line(hx - 7, hy + 3, hx + 6, hy - 3, K3[1]); p.line(hx - 6, hy + 3, hx + 5, hy - 2, K3[2]); p.rect(hx - 1, hy + 1, 2, 2, K3[1]); } }
    if (held === "sword") { const a = side ? hx - 3 : hx - 9, b = side ? hx + 10 : hx + 8; p.hline(a, b, hy - 1, K2[2]); p.hline(a, b, hy, RAMPS.dwood[2]); p.set(side ? hx + 1 : hx - 3, hy - 2, RAMPS.ochre[3]); p.set(side ? hx + 1 : hx - 3, hy + 1, RAMPS.ochre[3]); }
  } else if (side && P.arm === "carry") {                                    // hands back at the hips, holding the rider's legs
    p.limb(15, torsoTop + 1, 12, torsoTop + torsoLen - 3, 2, T[2]); p.rect(11, torsoTop + torsoLen - 2, 2, 2, S[3]);
  } else if (side) {
    if (P.arm === "up" || P.arm === "both" || P.arm === "left") { p.limb(15, torsoTop + 1, 18, torsoTop - 5, 2, T[2]); p.rect(18, torsoTop - 7, 2, 2, S[3]); }
    else if (P.arm === "mid" || P.arm === "midBoth" || P.arm === "point") { p.rect(15, torsoTop + 1, 7, 2, T[2]); p.rect(22, torsoTop + 1, 2, 2, S[3]); } // reach / point ahead
    else if (P.sit) { p.limb(15, torsoTop + 1, 17, torsoTop + torsoLen - 3, 2, T[2]); p.rect(18, torsoTop + torsoLen - 2, 2, 2, S[3]); }     // hands on the lap
    else { p.limb(15, torsoTop + 1, 15 + armSwing, torsoTop + torsoLen - 2 - handUp, 2, T[2]); p.rect(15 + armSwing, torsoTop + torsoLen - 1 - handUp, 2, 2, S[3]); }
  } else {
    for (const s of [-1, 1]) {
      const x = s < 0 ? C - tHalf - 2 : C + tHalf;
      const up = ((P.arm === "up" || P.arm === "point" || P.arm === "both") && s > 0) || ((P.arm === "left" || P.arm === "both") && s < 0);
      const mid = (P.arm === "mid" && s > 0) || P.arm === "midBoth";
      const handDy = walk ? (cs > 0.5 ? (s < 0 ? 1 : 0) : (s > 0 ? 1 : 0)) : 0;
      if (up) { p.rect(x, torsoTop - 5, 2, 6, T[2]); p.rect(x, torsoTop - 7, 2, 2, S[3]); }
      else if (mid) { const ox = s < 0 ? x - 4 : x; p.rect(ox, torsoTop + 1, 6, 2, T[2]); p.rect(s < 0 ? ox - 2 : ox + 6, torsoTop, 2, 2, S[3]); } // out to the side, hand a little up
      else { p.rect(x, torsoTop + 1, 2, torsoLen - 3 + handDy, s < 0 ? T[3] : T[1]); p.rect(x, torsoTop + torsoLen - 2 + handDy, 2, 2, S[3]); }
    }
  }

  if (!side && !back && L.rifle) { p.line(C - 5, torsoTop, C + 4, torsoTop + torsoLen - 3, RAMPS.dwood[1]); p.rect(C + tHalf + 2, torsoTop - 6, 1, torsoLen + 3, RAMPS.dwood[3]); p.rect(C + tHalf + 2, torsoTop - 8, 1, 3, RAMPS.ink[2]); }
  // ---- long weapon / tool in the near (right) hand
  if (L.weapon) {
    const Wd = RAMPS.dwood, Gr = RAMPS.grey, up = P.arm === "up" || P.arm === "both";
    const level = side && (P.arm === "mid" || P.arm === "point" || P.arm === "midBoth");
    const hx = side ? (level ? 23 : 15 + armSwing) : back ? C - tHalf - 3 : C + tHalf + 2;   // front / back: just outside the head's width
    const hy = up ? torsoTop - 6 : level ? torsoTop + 1 : torsoTop + torsoLen - 1;
    if (L.weapon === "blade") {                                      // a drawn short sword (wakizashi / katana): steel, a dark grip
      const St = RAMPS.steel;
      if (up) {
        if (side) { p.line(hx - 1, hy - 1, hx - 6, Math.max(0, hy - 12), St[3]); p.set(hx - 6, Math.max(0, hy - 12), St[4]); p.rect(hx, hy - 1, 1, 2, K[1]); }
        else { p.rect(hx, Math.max(0, hy - 12), 1, 11, St[3]); p.set(hx, Math.max(0, hy - 12), St[4]); p.set(hx + 1, hy - 6, St[2]); p.rect(hx, hy - 1, 1, 2, K[1]); }
      } else if (level) { p.hline(hx + 1, SPR_W - 2, hy, St[3]); p.set(SPR_W - 2, hy, St[4]); p.hline(hx - 2, hx, hy, K[1]); p.set(hx + 1, hy - 1, RAMPS.ochre[2]); }
      else if (side) { p.line(hx + 1, hy + 1, hx + 6, hy + 10, St[3]); p.set(hx + 6, hy + 10, St[4]); }
      else { p.rect(hx, hy + 1, 1, 10, St[3]); p.set(hx, hy + 10, St[4]); }
    } else if (level) {                                                      // levelled forward (side view)
      p.hline(hx - 8, SPR_W - 2, hy, Wd[3]);
      if (L.weapon === "pike") { p.set(SPR_W - 2, hy, Gr[4]); p.set(SPR_W - 3, hy, Gr[3]); }
      if (L.weapon === "goedendag") { p.rect(SPR_W - 6, hy - 1, 4, 3, Wd[2]); p.hline(SPR_W - 2, SPR_W - 1, hy, Gr[4]); }
    } else if (L.weapon === "spade") {
      p.rect(hx, hy - 4, 1, shoeTop - hy + 1, Wd[3]); p.rect(hx - 1, hy - 5, 3, 1, Wd[2]); p.rect(hx - 1, shoeTop - 2, 3, 4, Gr[3]); p.set(hx - 1, shoeTop - 2, Gr[4]);
    } else {
      const top = L.weapon === "pike" ? 0 : Math.max(1, hy - 26), bottom = Math.min(shoeTop + 1, hy + (L.weapon === "pike" ? 10 : 4));
      p.rect(hx, top, 1, bottom - top, Wd[3]);
      if (L.weapon === "pike") { p.rect(hx, 0, 1, 3, Gr[4]); p.set(hx - 1, 2, Gr[3]); p.set(hx + 1, 2, Gr[3]); }
      else { p.rect(hx - 1, top + 1, 3, 6, Wd[2]); p.rect(hx - 1, top + 1, 1, 6, Wd[1]); p.rect(hx, top - 1, 1, 2, Gr[4]); p.set(hx - 1, top + 3, Gr[3]); p.set(hx + 1, top + 3, Gr[3]); }
    }
    if (!back) p.rect(hx - (side ? 0 : 1), hy, 2, 2, S[3]);           // the fist over the shaft
  }

  // ---- head
  for (let r = 0; r < 14; r++) {
    const y = headTop + r, half = HEAD_HALF[r];
    for (let o = 0; o < half; o++) {
      const right = o === half - 1 || r === 13;
      p.sym(o, y, right ? S[2] : S[3]);
    }
    p.set(C - half, y, r > 1 && r < 7 ? S[4] : S[3]);
  }
  if (side) { p.set(C + 6, eyeY + 2, S[3]); p.set(C + 6, eyeY + 3, S[2]); } // nose bump
  if (three) p.set(C + 6, eyeY + 2, S[2]);                                     // three-quarter: the nose just breaks the cheek line

  // ---- hair
  if (L.hairStyle !== "bald") {
    const hairRows = back ? 12 : L.hairStyle === "spiky" ? 4 : 4;
    for (let r = -1; r < hairRows; r++) {
      const y = headTop + r, half = r < 0 ? 4 : HEAD_HALF[Math.max(0, r)] + 1;
      for (let o = 0; o < half; o++) {
        if (side && !back && o >= 0 && r >= 2 && C + o > C + 2) continue; // face side stays open in profile
        p.sym(o, y, o === half - 1 ? H[1] : H[2]);
      }
    }
    if (!back) {
      // fringe and sides
      for (const o of [1, 2, 4]) if (!side) p.sym(o, headTop + 4, H[2]);
      const bob2 = L.hairStyle === "bob", sideRows = L.hairStyle === "long" ? 14 : bob2 ? 12 : 7;
      for (let r = 4; r < sideRows; r++) {
        if (side) { for (let x = C - 7; x < C - 1; x++) p.set(x, headTop + r, x === C - 7 ? H[1] : H[2]); }
        else {
          p.sym(6, headTop + r, bob2 ? H[2] : H[1]); if (L.hairStyle === "long" || bob2) p.sym(7, headTop + r, H[1]);
          if (three && r < 9) { p.set(C - 6, headTop + r, H[2]); p.set(C - 5, headTop + r, H[2]); }  // more hair on the far side
        }
      }
      if (L.hairStyle === "spiky") for (const o of [0, 2, 4]) { p.sym(o, headTop - 2, H[2]); }
      if (L.hairStyle === "bun") p.ell(side ? C - 6 : C - 0.5, headTop - 2, 2.5, 2, H[2]);
      if (bob2) for (const o of [0, 3, 5]) if (!side) p.sym(o, headTop + 4, H[2]);       // a full straight fringe
      if (L.hairStyle === "ponytail") { if (side) { p.rect(C - 9, headTop + 3, 3, 4, H[2]); p.rect(C - 10, headTop + 6, 3, 7, H[1]); } else p.rect(C + 5, headTop - 1, 3, 3, H[2]); }
      if (L.clip && !side) { const Cl = RAMPS[L.clip]; p.set(three ? C + 4 : C + 4, headTop + 3, Cl[3]); p.set(three ? C + 5 : C + 5, headTop + 3, Cl[3]); p.set(C + 5, headTop + 4, Cl[2]); }
      if (L.hairStyle === "topknot") {                                   // Edo chonmage: shaved pate, the folded knot on top
        for (let r = 0; r < 3; r++) for (let o = 0; o < HEAD_HALF[r] - 1; o++) p.sym(o, headTop + r, r === 0 ? S[3] : S[3]);
        if (side) { p.rect(C - 3, headTop - 1, 6, 2, H[2]); p.set(C + 2, headTop - 1, H[1]); }
        else p.rect(C - 1, headTop - 2, 2, 3, H[2]);
      }
      p.set(C - 3, headTop, H[3]); p.set(C - 2, headTop, H[3]);
    } else if (L.hairStyle === "ponytail") { p.rect(C - 2, headTop + 4, 4, 12, H[1]); p.rect(C - 1, headTop + 4, 1, 11, H[3]); }
    else if (L.hairStyle === "bob") for (let r = 4; r < 13; r++) { p.sym(6, headTop + r, H[2]); p.sym(7, headTop + r, H[1]); }
    else if (L.hairStyle === "long") for (let r = 12; r < 18; r++) for (let o = 0; o < 6; o++) p.sym(o, headTop + r, H[o === 5 ? 1 : 2]);
  }

  // ---- face
  if (!back) {
    const closed = (P.blink ?? 0) > 0.5;
    const gz = side || back ? 0 : Math.max(-1, Math.min(1, Math.round(P.gaze ?? 0)));
    const eyes = (side ? [C + 3] : three ? [C - 2, C + 4] : [C - 4, C + 3]).map((x) => x + gz);
    for (const x of eyes) {
      if (closed || P.expr === "yawn") p.set(x, eyeY + 1, S[1]);
      else if (P.expr === "happy") { p.set(x - 1, eyeY + 1, K[0]); p.set(x, eyeY, K[0]); p.set(x + 1, eyeY + 1, K[0]); }
      else if (P.expr === "shock") { p.rect(x, eyeY - 1, 1, 3, K[0]); }
      else { p.rect(x, eyeY, 1, 2, K[0]); }
    }
    if (P.expr === "angry") for (const x of eyes) { p.set(x - 1, eyeY - 2, K[1]); p.set(x, eyeY - 1, K[1]); }
    if (P.expr === "sad") for (const x of eyes) { p.set(x + (x < C ? 1 : -1), eyeY - 2, K[1]); }
    if (P.expr === "puzzled") { const e0 = eyes[0], e1 = eyes[eyes.length - 1]; if (!side) p.hline(e0 - 1, e0 + 1, eyeY - 1, K[1]); p.hline(e1 - 1, e1 + 1, eyeY - 3, K[1]); }
    if (L.blush) for (const x of eyes) { const s0 = side ? 0 : x < C + 1 ? -1 : 1; p.set(x + s0, eyeY + 3, "#f08a86"); p.set(x + s0 + (s0 || -1), eyeY + 3, "#f08a86"); }
    const mx = side ? C + 4 : three ? C + 1 : C - 1, mw = side ? 1 : 2;
    switch (P.expr ?? "neutral") {
      case "happy": p.rect(mx - (side ? 0 : 1), mY, mw + (side ? 0 : 2), 1, S[0]); p.rect(mx, mY + 1, mw, 1, S[0]); break;
      case "talk": p.rect(mx, mY, mw, 2, K[0]); break;
      case "shock": p.rect(mx, mY - 1, mw, 3, K[0]); break;
      case "yawn": p.rect(mx - (side ? 0 : 1), mY - 2, mw + (side ? 1 : 2), 4, K[0]); p.rect(mx, mY - 1, mw, 2, RAMPS.red[1]); break;
      case "sad": p.rect(mx, mY, mw, 1, S[0]); p.set(mx - 1, mY + 1, S[0]); if (!side) p.set(mx + mw, mY + 1, S[0]); break;
      case "puzzled": p.rect(mx + (side ? 0 : 1), mY, mw, 1, S[0]); if (!side) p.set(mx, mY + 1, S[0]); break;
      case "smug": p.rect(mx, mY, mw + 1, 1, S[0]); p.set(mx + mw + 1, mY - 1, S[0]); break;
      default: p.rect(mx, mY, mw, 1, S[1]);
    }
    // beard: follows the face. Front: centred on the chin. Three-quarter: centred on the mouth (C + 1), the far jaw
    // narrower. Side: along the jaw from the ear (C - 1) to the chin (C + 6), the chin tuft forward. Mirroring (flipX)
    // happens after drawing, so it always turns with the head.
    if (L.beard) for (let y = mY - 1; y < headTop + 15; y++) {
      const low = y > mY + 1, xs: number[] = [];
      if (side) for (let x = low ? C + 2 : C - 1; x <= (low ? C + 5 : C + 6); x++) xs.push(x);
      else if (three) for (let x = C + 1 - (low ? 2 : 4); x <= C + 1 + (low ? 2 : 3); x++) xs.push(x);
      else for (let o = 0; o < (low ? 3 : 5); o++) xs.push(C - 1 - o, C + o);
      const cx = side ? C + 4 : three ? C + 1 : C - 0.5;
      for (const x of xs) {
        if (y === mY && x >= mx - 1 && x <= mx + mw) continue;           // the mouth stays visible
        p.set(x, y, Math.abs(x + 0.5 - (cx + 0.5)) < 1.2 ? H[2] : H[1]);
      }
    }
  }

  // ---- tie, glasses, bandages (drawn over face/torso, under hats)
  if (L.tie && !back && !side) { const Tr = RAMPS[L.tie], tx = three ? C : C - 1; p.rect(tx, torsoTop + 1, 2, 1, Tr[3]); p.rect(tx, torsoTop + 2, 2, torsoLen - 5, Tr[2]); }
  if (L.glasses && !back) {
    const G = K[1];
    for (const x of side ? [C + 3] : three ? [C - 2, C + 4] : [C - 4, C + 3]) { p.rect(x - 1, eyeY - 1, 3, 1, G); p.set(x - 1, eyeY, G); p.set(x + 1, eyeY, G); p.rect(x - 1, eyeY + 2, 3, 1, G); }
    if (!side) p.rect(three ? C : C - 2, eyeY - 1, three ? 3 : 4, 1, G);
  }
  if (L.bandage) {
    const W = RAMPS.white;
    for (let o = 0; o < 7; o++) p.sym(o, headTop + 3, o === 6 ? W[1] : W[2]);          // head wrap
    for (let o = 0; o < 7; o++) p.sym(o, headTop + 4, o % 3 === 0 ? W[1] : W[3]);
    if (!back && !side) p.rect(C + 2, eyeY + 2, 4, 3, W[3]);                           // pad on his left cheek
    if (!side) {                                                                        // his left arm (viewer's right)
      const ax = back ? C - 7 : C + 5;
      p.rect(ax, torsoTop + 1, 2, torsoLen - 3, W[2]);
      for (let y = torsoTop + 2; y < torsoTop + torsoLen - 2; y += 2) p.set(ax + (y % 4 === 0 ? 0 : 1), y, W[1]);
    }
  }

  // ---- a hand megaphone at the mouth (arm "hold", held "horn"): drawn over the face, the bell toward the viewer
  if (P.arm === "hold" && L.held === "horn" && !back) {
    const W = RAMPS.white, G = RAMPS.grey, Tt = RAMPS[L.top];
    if (side) {
      p.limb(16, torsoTop + 2, C + 5, mY + 1, 2, Tt[2]); p.rect(C + 4, mY, 2, 2, RAMPS[L.skin][3]);
      for (let k = 0; k < 7; k++) { const h = 1 + Math.floor(k / 2); p.rect(C + 5 + k, mY - h, 1, 2 * h + 1, k === 6 ? G[3] : k < 2 ? G[2] : W[2]); }
    } else {
      for (const x of [C - 5, C + 3]) p.rect(x, mY + 1, 2, torsoTop + 5 - mY - 1, Tt[2]);
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.hypot(dx, dy); if (d > 4.2) continue;
        p.set(C - 1 + dx + (dx > 0 ? 1 : 0), mY + dy, d < 1.6 ? RAMPS.ink[1] : d < 2.6 ? G[2] : d > 3.4 ? W[1] : W[2]);
      }
      p.rect(C - 6, mY + 1, 2, 2, RAMPS[L.skin][3]); p.rect(C + 4, mY + 1, 2, 2, RAMPS[L.skin][3]);
    }
  }
  // ---- a sake bottle (tokkuri): at the mouth with arm "hold" (drinking), else hanging from the near hand
  if (L.held === "sake" && !back) {
    const Cr = RAMPS.cream, Tt = RAMPS[L.top];
    if (P.arm === "hold") {
      if (side) { p.limb(16, torsoTop + 2, C + 5, mY + 1, 2, Tt[2]); p.line(C + 5, mY, C + 9, mY - 4, Cr[3]); p.line(C + 6, mY, C + 10, mY - 4, Cr[2]); p.rect(C + 4, mY, 2, 2, RAMPS[L.skin][3]); }
      else { p.rect(C - 2, mY - 5, 3, 6, Cr[3]); p.set(C - 2, mY - 5, Cr[4]); p.rect(C + 1, mY - 4, 1, 5, Cr[2]); p.rect(C - 2, mY + 1, 3, 2, RAMPS[L.skin][3]); p.rect(C + 3, mY + 2, 2, torsoTop - mY + 2, Tt[2]); }
    } else if (P.arm !== "up" && !P.sit) {
      const hx = side ? 15 + armSwing : C + tHalf, hy = torsoTop + torsoLen;
      p.rect(hx, hy, 3, 5, Cr[3]); p.set(hx, hy, Cr[4]); p.set(hx + 2, hy + 4, Cr[2]); p.rect(hx, hy - 1, 2, 2, S[3]);
    } else if (P.sit) { p.rect(side ? 19 : C + tHalf - 1, torsoTop + torsoLen - 5, 3, 5, Cr[3]); }
  }
  // ---- hats
  if (L.hat) {
    const R = RAMPS[L.hat.ramp], band = L.hat.band ? RAMPS[L.hat.band][2] : null;
    switch (L.hat.kind) {
      case "cap":
        for (let r = -1; r < 3; r++) for (let o = 0; o < (r < 0 ? 4 : 7); o++) p.sym(o, headTop + r, o === 6 ? R[1] : R[2]);
        if (side) p.rect(C + 3, headTop + 2, 5, 1, R[1]); else p.hline(C - 6, C + 5, headTop + 3, R[1]);
        break;
      case "tophat":
        for (let r = -6; r < 1; r++) for (let o = 0; o < 5; o++) p.sym(o, headTop + r, o === 4 ? R[0] : R[1]);
        if (band) for (let o = 0; o < 5; o++) p.sym(o, headTop - 1, band);
        p.hline(C - 8, C + 7, headTop + 1, R[0]);
        break;
      case "helmet":
        for (let r = -2; r < 5; r++) for (let o = 0; o < Math.min(7, 4 + r + 2); o++) p.sym(o, headTop + r, o > 4 ? R[2] : R[3]);
        p.hline(C - 7, C + 6, headTop + 5, R[1]);
        p.set(C - 3, headTop - 1, R[4] ?? R[3]);
        break;
      case "nvg": {                                      // modern ballistic helmet + night-vision goggles flipped down over the eyes
        for (let r = -2; r < 5; r++) for (let o = 0; o < Math.min(7, 5 + r); o++) p.sym(o, headTop + r, o > 4 || r < -1 ? R[1] : R[2]);
        const Kn = RAMPS.ink, Gl = RAMPS.grey;
        if (side) { p.rect(C + 3, eyeY - 2, 5, 3, Kn[1]); p.set(C + 7, eyeY - 1, Gl[3]); p.rect(C + 1, headTop + 2, 2, 2, Kn[2]); }
        else if (back) { p.rect(C - 2, headTop + 4, 4, 3, Kn[2]); }
        else { const x0 = three ? C - 2 : C - 4; p.rect(x0, eyeY - 2, three ? 8 : 8, 3, Kn[1]); p.set(x0 + 1, eyeY - 1, Gl[3]); p.set(x0 + 6, eyeY - 1, Gl[3]); p.rect(x0 + 3, headTop + 3, 2, eyeY - headTop - 4, Kn[2]); }
        break;
      }
      case "slouch": {                                    // Australian slouch hat: round crown, wide brim, left side pinned up
        for (let r = -3; r < 2; r++) for (let o = 0; o < (r < -2 ? 4 : 6); o++) p.sym(o, headTop + r, o === 5 ? R[1] : R[2]);
        if (band) for (let o = 0; o < 6; o++) p.sym(o, headTop + 1, band);
        if (side) p.hline(C - 9, C + 8, headTop + 2, R[1]);
        else if (back) p.hline(C - 9, C + 8, headTop + 2, R[1]);
        else { p.hline(C - 6, C + 8, headTop + 2, R[1]); for (let r = -2; r < 3; r++) p.set(C + 7 - (r < 0 ? 0 : 0), headTop + r, R[1]); p.set(C + 6, headTop - 2, R[3] ?? R[2]); }
        break;
      }
      case "fieldcap": {                                  // Japanese army field cap (1940s): soft crown, short peak, star, cloth neck flaps
        for (let r = -1; r < 3; r++) for (let o = 0; o < (r < 0 ? 5 : 7); o++) p.sym(o, headTop + r, o === 6 ? R[1] : R[2]);
        if (side) { p.rect(C + 3, headTop + 2, 4, 1, R[1]); for (let r = 3; r < 10; r++) for (let x = C - 7; x < C - 2; x++) p.set(x, headTop + r, x === C - 7 ? R[1] : R[2]); }
        else if (back) { for (let r = 3; r < 11; r++) for (let o = 0; o < 7; o++) p.sym(o, headTop + r, o === 6 || r === 10 ? R[1] : R[2]); }
        else { p.hline(C - 4, C + 3, headTop + 3, R[1]); for (let r = 3; r < 10; r++) p.sym(6, headTop + r, R[1]); p.set(C - 1, headTop, RAMPS.mustard[3]); p.set(C, headTop, RAMPS.mustard[3]); }
        break;
      }
      case "crown": {                                    // gold circlet, three points, a jewel at the front
        for (let o = 0; o < 6; o++) { p.sym(o, headTop + 1, R[2]); p.sym(o, headTop, R[3]); }
        for (const o of [0, 3, 5]) { p.sym(o, headTop - 1, R[3]); if (o !== 3) p.sym(o, headTop - 2, R[4] ?? R[3]); }
        if (!back) p.set(side ? C + 3 : C - 1, headTop + 1, band ?? RAMPS.red[3]);
        break;
      }
      case "nasal": {                                    // conical helmet + nose guard (Norman / Romanesque)
        const half = [1, 2, 4, 5, 6, 7, 7];
        for (let r = -3; r < 4; r++) for (let o = 0; o < half[r + 3]; o++) p.sym(o, headTop + r, o === half[r + 3] - 1 ? R[1] : o < 2 && r < 1 ? R[4] ?? R[3] : R[3]);
        p.hline(C - 7, C + 6, headTop + 4, R[1]);
        if (side) p.rect(C + 5, headTop + 5, 1, 4, R[2]);
        else if (!back) p.rect(C - 1, headTop + 5, 2, 5, R[2]);
        break;
      }
      case "veil": {
        for (let r = -1; r < 4; r++) for (let o = 0; o < (r < 0 ? 5 : 7); o++) p.sym(o, headTop + r, o === 6 || r < 0 ? R[2] : R[3]);
        if (side) { for (let r = 2; r < 17; r++) for (let x = C - 7; x < C - 1 - (r > 12 ? 0 : 1); x++) p.set(x, headTop + r, x === C - 7 ? R[1] : R[2]); }
        else if (back) { for (let r = 0; r < 17; r++) { const h = r < 13 ? 7 : 7 + Math.min(2, r - 12); for (let o = 0; o < h; o++) p.sym(o, headTop + r, o === h - 1 ? R[1] : R[2]); } }
        else for (let r = 4; r < 16; r++) { p.sym(6, headTop + r, R[2]); if (r > 11) p.sym(7, headTop + r, R[1]); }
        break;
      }
      case "kettle": {                                   // iron kettle hat: rounded crown, wide brim
        for (let r = -2; r < 3; r++) for (let o = 0; o < (r < -1 ? 4 : 6); o++) p.sym(o, headTop + r, o === 5 || r === -2 ? R[2] : R[3]);
        p.hline(C - 9, C + 8, headTop + 3, R[1]); p.hline(C - 8, C + 7, headTop + 2, R[2]);
        p.set(C - 3, headTop - 1, R[4] ?? R[3]);
        break;
      }
      case "greathelm": {                                // flat-topped great helm c. 1300: a barrel over the whole head
        for (let r = -1; r < 14; r++) for (let o = 0; o < 7; o++) p.sym(o, headTop + r, o === 6 ? R[1] : r < 1 ? R[3] : o < 2 ? R[3] : R[2]);
        if (!back) {
          const ex = side ? [C + 1, C + 6] : [C - 6, C + 5];
          p.hline(ex[0], ex[1], headTop + 6, RAMPS.ink[0]);                               // eye slit
          if (!side) p.rect(C - 1, headTop + 4, 2, 9, R[3]);                               // the cross reinforcement
          for (let y = headTop + 9; y < headTop + 12; y += 2) p.hline(side ? C + 3 : C + 2, side ? C + 5 : C + 4, y, RAMPS.ink[1]);   // breaths
        }
        if (band) p.hline(C - 7, C + 6, headTop + 7, band);
        break;
      }
      case "eboshi": {                                   // Heian-Kamakura eboshi: a tall black lacquered cap, the top folded back
        const hw = [3, 3, 4, 4, 4, 5, 5, 6, 6, 6];                // rows headTop-8 .. headTop+1
        for (let r = -8; r < 2; r++) { const h = hw[r + 8], dx = side ? Math.round((r + 8) < 4 ? -(4 - (r + 8)) * 0.5 : 0) : 0;
          for (let o = 0; o < h; o++) { p.set(C - 1 - o + dx, headTop + r, o === h - 1 ? R[0] : R[1]); p.set(C + o + dx, headTop + r, o === h - 1 ? R[0] : r < -5 ? R[2] : R[1]); } }
        if (!side && !back) { p.hline(C - 2, C + 1, headTop - 6, R[0]); p.set(C - 3, headTop - 7, R[2]); }   // the crease / fold
        if (side) { p.set(C - 4, headTop - 8, R[2]); p.set(C - 3, headTop - 8, R[2]); }
        break;
      }
      case "hachimaki": {                                // a cloth headband tied at the back
        for (let o = 0; o < 7; o++) p.sym(o, headTop + 3, o === 6 ? R[1] : R[3]);
        if (side) { p.set(C - 8, headTop + 3, R[2]); p.set(C - 9, headTop + 4, R[2]); p.set(C - 8, headTop + 5, R[1]); }
        else if (back) { p.rect(C - 1, headTop + 3, 2, 2, R[2]); p.set(C - 2, headTop + 5, R[1]); p.set(C + 1, headTop + 6, R[1]); }
        break;
      }
      case "pilos": {                                    // the Greek pilos: a felt cone (Odysseus's tell in vase painting)
        const hw = [1, 2, 3, 4, 5, 6, 7];
        for (let r = -5; r < 2; r++) for (let o = 0; o < hw[r + 5]; o++) p.sym(o, headTop + r, o === hw[r + 5] - 1 ? R[1] : o < 2 && r < 0 ? R[3] : R[2]);
        p.hline(C - 7, C + 6, headTop + 2, R[1]);
        break;
      }
      case "kasa": {                                     // a woven sedge hat: a wide low cone
        const hw = [2, 4, 6, 8, 10, 11];
        for (let r = -3; r < 3; r++) for (let o = 0; o < hw[r + 3]; o++) p.sym(o, headTop + r, o === hw[r + 3] - 1 ? R[1] : (o + r) % 3 === 0 ? R[3] : R[2]);
        break;
      }
      case "hood": case "bonnet":
        for (let r = -1; r < (L.hat.kind === "hood" ? 12 : 6); r++) for (let o = 0; o < 8; o++) {
          if (!back && o < 5 && r >= 2) continue; // open face
          if (side && C + o > C + 1 && r >= 2) continue;
          p.sym(o, headTop + r, o === 7 ? R[1] : R[2]);
        }
        if (band) p.hline(C - 7, C + 6, headTop + 1, band);
        break;
    }
  }

  // ---- posture: whole-pixel shifts of the finished drawing (never scale the billboard: that mixes pixel sizes)
  const hip = pantsTop + bob;                                                   // first trouser row
  if (P.nod) p.shift(0, torsoTop, 0, 1);                                        // head dips onto the collar
  if (P.breath) p.shift(0, torsoTop + 2, 0, 1);                                 // exhale: head + shoulders settle 1 px
  const crouch = Math.round(P.crouch ?? 0), lean = Math.round(P.lean ?? 0) + (run && side ? 1 : 0);
  if (crouch > 0 || lean) p.shift(0, hip, side || three ? lean : 0, Math.max(0, crouch)); // the legs take the drop
  if (crouch < 0) { p.shift(0, hip, 0, -1); p.copyRow(hip, hip - 1); }        // stretch: legs 1 px longer
  if (P.kneel) {                                                                // seiza: the body sinks 8 px onto a folded lap
    p.shift(0, hip, 0, 8);
    const ly = hip + 8;
    if (side) { p.rect(C - 5, ly, 12, 3, B[2]); p.rect(C - 5, ly, 12, 1, B[3]); p.rect(C - 7, ly + 1, 3, 2, F[1]); }
    else if (back) { p.rect(C - 6, ly, 12, 3, B[2]); p.rect(C - 5, ly + 2, 4, 2, F[1]); p.rect(C + 1, ly + 2, 4, 2, F[1]); }
    else { p.rect(C - 7, ly, 14, 3, B[2]); p.hline(C - 7, C + 6, ly, B[3]); p.hline(C - 7, C + 6, ly + 2, B[1]); p.set(C - 1, ly + 1, B[1]); }
  }
};

/** a finished character frame (outlined, mirrored if asked) as a cached texture */
export const charFrame = (key: string, L: Look, P: Pose) =>
  spriteTex(`char|${key}|${P.facing}|${P.frame}|${P.expr ?? "n"}|${(P.blink ?? 0) > 0.5 ? 1 : 0}|${P.mirror ? 1 : 0}|${P.arm ?? "d"}|` +
    `${P.steps ?? 4}|${P.run ? 1 : 0}|${Math.round(P.crouch ?? 0)}|${Math.round(P.lean ?? 0)}|${P.breath ? 1 : 0}|${P.nod ? 1 : 0}|` +
    `${Math.round(P.gaze ?? 0)}|${P.sit ? 1 : 0}|${P.kneel ? 1 : 0}`, SPR_W, SPR_H, (p) => {
    drawChar(p, L, P);
    p.outline("ink");
    if (P.mirror) p.flipX();
  });

/** blink value for a character: closed for 3 frames (at 30 fps) every 1.2-3 s, seeded per character */
export const blinkAt = (seed: number, tSec: number) => {
  const period = 1.2 + 1.8 * hash(seed, 21), ph = hash(seed, 22) * period;
  return ((tSec + ph) % period) < 0.1 ? 1 : 0;
};

// ---------------- props and effects (all billboards, same pixel size) ----------------
/** round-crowned tree, 64 x 96 (~2.9 x 4.3 m), selout edges: foliage reads soft against the sky */
export const TREE_W = 64, TREE_H = 96;
export const treeTex = (seed: number) => spriteTex(`tree|${seed}`, TREE_W, TREE_H, (p) => {
  const G = RAMPS.grass, W = RAMPS.wood;
  p.rect(29, 58, 6, 38, W[2]); p.rect(34, 58, 1, 38, W[1]); p.rect(29, 58, 1, 38, W[3]);
  p.rect(26, 93, 12, 3, W[2]); // root flare
  const blobs: [number, number, number][] = [[32, 36, 21], [18, 46, 13], [46, 46, 13], [32, 18, 15], [22, 26, 11], [43, 27, 11]];
  for (const [x, y, r] of blobs) p.ell(x + (hash(seed, x) - 0.5) * 4, y + (hash(seed, y) - 0.5) * 3, r, r * 0.85, G[2]);
  for (let y = 0; y < TREE_H; y++) for (let x = 0; x < TREE_W; x++) {
    if (p.get(x, y) !== G[2]) continue;
    const lightT = (x - 10) / 48 + (y - 4) / 56; // light from top-left
    if (lightT < 0.55) p.dither(x, y, G[2], G[3], 0.6 - lightT);
    else if (lightT > 0.95) p.dither(x, y, G[2], G[1], Math.min(1, (lightT - 0.85) * 1.5));
  }
  for (let k = 0; k < 18; k++) { const x = 12 + hash(seed, 30 + k) * 34, y = 8 + hash(seed, 50 + k) * 36; p.set(x, y, G[4]); p.set(x + 1, y, G[3]); }
  p.outline("selout");
});
export const bushTex = (seed: number) => spriteTex(`bush|${seed}`, 24, 14, (p) => {
  const G = RAMPS.grass;
  p.ell(7, 8, 6, 5, G[2]); p.ell(16, 8, 7, 5.5, G[2]); p.ell(12, 5, 5, 4, G[3]);
  for (let k = 0; k < 4; k++) p.set(4 + hash(seed, k) * 16, 3 + hash(seed, k + 9) * 6, G[4]);
  p.outline("selout");
});
/** soft contact shadow under feet (multiply blob); 16 x 6 */
export const shadowTex = () => spriteTex("shadow", 16, 6, (p) => {
  for (let y = 0; y < 6; y++) for (let x = 0; x < 16; x++) {
    const u = (x - 7.5) / 8, v = (y - 2.5) / 3;
    p.set(x, y, u * u + v * v <= 1 ? "#9a90a8" : "#ffffff");
  }
});
/** dust puff, 4 frames (0..3) */
export const puffTex = (frame: number) => spriteTex(`puff|${frame}`, 16, 16, (p) => {
  const W = RAMPS.white, r = 2 + frame * 1.6;
  if (frame < 3) { p.ell(8, 9, r, r * 0.8, W[2]); p.ell(7, 8, r * 0.6, r * 0.5, W[3]); }
  else for (const [x, y] of [[3, 6], [12, 5], [8, 12], [4, 12]]) p.rect(x, y, 2, 2, W[1]);
  if (frame < 3) p.outline("selout");
});
/** impact spark / star burst, 3 frames */
export const sparkTex = (frame: number) => spriteTex(`spark|${frame}`, 16, 16, (p) => {
  const Y = RAMPS.fire, r = [3, 6, 7][frame];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, r0 = frame === 2 ? 4 : 0;
    p.line(8 + Math.cos(a) * r0, 8 + Math.sin(a) * r0, 8 + Math.cos(a) * r, 8 + Math.sin(a) * r, k % 2 ? Y[3] : Y[4]);
  }
});
/** speed streaks behind a fast mover (dash, throw, swing): the pixel-art smear. 24 x 16, three white lines that end
 *  at the right edge: place the billboard just behind the mover (it trails toward where the mover came from), for 2-4
 *  frames, len 0..2 = short..long; mirror (flip the plane) for a mover going screen right */
export const streakTex = (len: number) => spriteTex(`streak|${len}`, 24, 16, (p) => {
  const W = RAMPS.white, L = [8, 14, 20][Math.max(0, Math.min(2, len))];
  for (const [y, k] of [[4, 0.7], [8, 1], [12, 0.55]] as [number, number][]) {
    const n = Math.round(L * k);
    p.hline(23 - n, 23, y, W[2]); p.hline(23 - Math.round(n * 0.4), 23, y, W[3]);
  }
});
/** music note, 10 x 12 */
export const noteTex = (col: RampName = "ink") => spriteTex(`note|${col}`, 10, 12, (p) => {
  const c = ramp(col, 1);
  p.rect(6, 1, 1, 8, c); p.rect(7, 1, 2, 1, c); p.rect(8, 2, 1, 2, c); p.ell(4.5, 9, 2, 1.5, c);
});
