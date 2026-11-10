// The emu: our own pixel sprite for "The Emu War" (same 32 x 48 cell and PX_M as the people, soles on row 47).
// An emu stands ~1.7 m (38 px): shaggy grey-brown body, long neck with blue-grey skin near the head, small dark head,
// short dark beak, long grey legs, three forward toes. Facing "side" looks toward +x (mirror for -x).
// head: "up" (alert), "graze" (head down to the ground), "look" (front view, staring at the lens).
// frame -1 = stand, 0..3 = walk/run cycle (run = longer stride, neck forward).
import { PixelPen, spriteTex, hash, SPR_W, SPR_H } from "./sprite";
import { RAMPS } from "./palette";

export type EmuPose = { facing: "side" | "front" | "back"; frame: number; run?: boolean; head?: "up" | "graze"; mirror?: boolean; seed?: number };

const E = RAMPS.emu, N = RAMPS.slate, L = RAMPS.stone, K = RAMPS.ink;

/** shaggy body: ellipse with streaks and a ragged hanging fringe */
const body = (p: PixelPen, cx: number, cy: number, rx: number, ry: number, seed: number, back = 0) => {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const u = (x - cx) / rx, v = (y - cy) / ry;
    if (u * u + v * v > 1) continue;
    const top = v < -0.45, low = v > 0.45;
    const streak = hash(seed + x * 0.37, Math.floor((y + (x % 3)) / 3)) < 0.22;
    p.set(x, y, top ? (streak ? E[2] : E[3]) : low ? (streak ? E[0] : E[1]) : streak ? E[1] : E[2]);
  }
  // fringe: feathers hanging below the belly and the rump (the classic emu "skirt")
  for (let x = Math.floor(cx - rx + 1); x <= Math.ceil(cx + rx - 1); x++) {
    const u = (x - cx) / rx, yb = Math.round(cy + ry * Math.sqrt(Math.max(0, 1 - u * u)));
    const n = 1 + Math.floor(hash(seed + x, 3) * 3) + (x < cx - rx * 0.4 ? back : 0);
    for (let k = 1; k <= n; k++) p.set(x, yb + k, k === n ? E[0] : E[1]);
  }
  for (let k = 0; k < 6; k++) { const x = Math.round(cx - rx * 0.6 + hash(seed, 40 + k) * rx * 1.2), y = Math.round(cy - ry * 0.7 + hash(seed, 50 + k) * 2); p.set(x, y, E[4]); }
};

/** one leg from hip (hx, hy) to foot (fx, 47 - lift): thin grey shank, three toes forward (dir +1 / -1 / 0 = front) */
const leg = (p: PixelPen, hx: number, hy: number, fx: number, lift: number, far: boolean, dir: number) => {
  const fy = 46 - lift, c = far ? L[1] : L[2];
  // knee (emu "knee" is the ankle joint, bends backward) halfway
  const kx = Math.round((hx + fx) / 2) - dir, ky = Math.round((hy + fy) / 2);
  p.line(hx, hy, kx, ky, c); p.line(hx + 1, hy, kx + 1, ky, c);
  p.line(kx, ky, fx, fy, c);
  if (!far) p.line(kx + 1, ky, fx + 1, fy, L[3]);
  if (dir === 0) { p.rect(fx - 1, fy + 1, 3, 1, c); p.set(fx, fy, c); }
  else { p.rect(dir > 0 ? fx : fx - 3, fy + 1, 4, 1, c); p.set(dir > 0 ? fx - 1 : fx + 1, fy + 1, c); }
};

export const drawEmu = (p: PixelPen, P: EmuPose) => {
  const s = P.seed ?? 1, walk = P.frame >= 0, f = walk ? P.frame & 3 : -1;
  const bob = walk && (f === 1 || f === 3) ? -1 : 0;
  if (P.facing === "side") {
    const stride = P.run ? 6 : 4;
    const sw = f === 0 ? stride : f === 2 ? -stride : 0;
    const lean = P.run ? 2 : 0;
    const hx = 13, hy = 30 + bob;
    // far leg, then body, then near leg
    leg(p, hx, hy, 14 - sw, f === 1 ? (P.run ? 4 : 2) : 0, true, 1);
    body(p, 12, 24 + bob, 9, 6, s, 2);
    leg(p, hx + 1, hy, 15 + sw, f === 3 ? (P.run ? 4 : 2) : 0, false, 1);
    if (P.head === "graze") {
      // neck runs forward and down to the ground
      for (let k = 0; k <= 14; k++) { const x = 19 + Math.round(k * 0.55), y = 22 + bob + k; p.rect(x, y, 3, 1, k < 6 ? E[2] : k < 10 ? N[2] : N[3]); }
      p.rect(26, 37 + bob, 4, 3, E[1]); p.set(30, 39 + bob, K[2]); p.set(29, 40 + bob, K[2]); p.set(27, 38 + bob, RAMPS.ochre[3]);
    } else {
      // neck: feathered at the base, blue-grey skin toward the head; leans forward when running
      const top = 9 + bob + lean, tx = 22 + lean * 2;
      for (let y = top + 3; y <= 22 + bob; y++) {
        const k = (22 + bob - y) / (22 + bob - top - 3);
        const x = Math.round(19 + (tx - 19) * k * k);
        const c = k < 0.35 ? E[2] : k < 0.6 ? N[2] : N[3];
        p.rect(x, y, k < 0.35 ? 4 : 3, 1, c); p.set(x, y, k < 0.35 ? E[1] : N[1]);
      }
      // head: dark, rounded; short dark beak; amber eye
      p.rect(tx - 1, top, 5, 3, E[1]); p.rect(tx, top - 1, 3, 1, E[1]); p.rect(tx - 1, top + 3, 4, 1, N[2]);
      p.set(tx + 1, top, E[2]);
      p.rect(tx + 4, top + 1, 2, 1, K[2]); p.set(tx + 4, top + 2, K[2]);
      p.set(tx + 2, top + 1, RAMPS.ochre[3]);
    }
  } else {
    const back = P.facing === "back", cx = 15.5;
    const lift = (side: number) => (f === 1 && side < 0) || (f === 3 && side > 0) ? (P.run ? 4 : 2) : 0;
    for (const sd of [-1, 1]) {
      const x = sd < 0 ? 13 : 18;
      leg(p, x, 30 + bob, x, lift(sd), false, 0);
    }
    body(p, cx, 24 + bob, 7, 6.5, s, back ? 2 : 0);
    if (back) for (let k = 0; k < 5; k++) p.set(12 + k * 2, 18 + bob + (k % 2), E[3]);
    // neck straight up, slightly wider at the base
    const top = 9 + bob;
    for (let y = top + 3; y <= 19 + bob; y++) { const base = y > 15 + bob; p.rect(base ? 14 : 15, y, base ? 4 : 2, 1, base ? E[2] : N[back ? 2 : 3]); if (!base) p.set(15, y, N[2]); }
    p.rect(14, top, 4, 3, E[1]); p.rect(15, top - 1, 2, 1, E[1]);
    if (!back) {
      p.set(14, top + 1, RAMPS.ochre[3]); p.set(17, top + 1, RAMPS.ochre[3]);   // both eyes: the stare
      p.rect(15, top + 2, 2, 2, K[2]);                                           // beak, toward the lens
    }
  }
};

export const emuFrame = (key: string, P: EmuPose) =>
  spriteTex(`emu|${key}|${P.facing}|${P.frame}|${P.run ? 1 : 0}|${P.head ?? "u"}|${P.mirror ? 1 : 0}|${P.seed ?? 1}`, SPR_W, SPR_H, (p) => {
    drawEmu(p, P);
    p.outline("ink");
    if (P.mirror) p.flipX();
  });
