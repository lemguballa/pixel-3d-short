// The reindeer: our own pixel sprite for "The Tunguska Event". Same PX_M as the people, but a wider cell (48 x 40,
// hooves on row 39) because a reindeer is long: ~1.1 m at the shoulder (24 px), ~1.7 m to the antler tips.
// Dark brown-grey coat, a pale neck mane and belly, a pale rump patch, thin legs with dark hooves, branching antlers.
// facing "side" looks toward +x (mirror for -x). head: "up" | "graze" | "alert" (high, ears up).
// frame -1 = stand, 0..3 = walk (run = longer stride).
import { PixelPen, spriteTex, hash } from "./sprite";
import { RAMPS } from "./palette";

export const DEER_W = 48, DEER_H = 40;
export type DeerPose = { facing: "side" | "front" | "back"; frame: number; run?: boolean; head?: "up" | "graze" | "alert"; mirror?: boolean; seed?: number };

const D = RAMPS.deer, A = RAMPS.cream, K = RAMPS.ink;

const leg = (p: PixelPen, x: number, top: number, sw: number, lift: number, far: boolean) => {
  const bot = 38 - lift, c = far ? D[1] : D[2];
  const kx = x + Math.round(sw / 2), ky = Math.round((top + bot) / 2);
  p.line(x, top, kx, ky, c); p.line(x + 1, top, kx + 1, ky, c);
  p.line(kx, ky, x + sw, bot, c);
  p.set(x + sw, bot + 1, K[1]); p.set(x + sw + 1, bot + 1, K[1]);                                   // hoof
};
/** antlers from (x, y) going up: a main beam with 3 tines, mirrored by `dir` */
const antler = (p: PixelPen, x: number, y: number, dir: number, s: number, front = false) => {
  const c = A[1], hi = A[2];
  const beam: [number, number][] = front ? [[0, 0], [dir, -1], [dir * 2, -2], [dir * 3, -3], [dir * 4, -5], [dir * 4, -6], [dir * 5, -8], [dir * 5, -9]]
    : [[0, 0], [-1, -1], [-2, -2], [-2, -3], [-3, -4], [-3, -5], [-2, -6], [-1, -7], [0, -8], [1, -9]];
  for (const [a, b] of beam) p.set(x + a, y + b, b < -5 ? hi : c);
  const tines = front ? [[dir * 2, -2, dir, -2], [dir * 4, -6, -dir, -2]] : [[-2, -3, 2, -1], [-3, -5, -1, -2], [-1, -7, 2, -1]];
  for (const [a, b, da, db] of tines) for (let k = 1; k <= 2 + (hash(s, a) < 0.5 ? 0 : 1); k++) p.set(x + a + Math.sign(da) * k, y + b + Math.sign(db) * Math.round(k * Math.abs(db) / 2), hi);
};

export const drawDeer = (p: PixelPen, P: DeerPose) => {
  const s = P.seed ?? 1, walk = P.frame >= 0, f = walk ? P.frame & 3 : -1, bob = walk && (f === 1 || f === 3) ? -1 : 0;
  if (P.facing === "side") {
    const st = P.run ? 5 : 3, sw = f === 0 ? st : f === 2 ? -st : 0, lift = (k: number) => (walk && ((f === 1 && k === 0) || (f === 3 && k === 1)) ? (P.run ? 3 : 2) : 0);
    // far legs, body, near legs
    leg(p, 14, 25 + bob, -sw, lift(1), true); leg(p, 29, 25 + bob, sw, lift(0), true);
    for (let y = 16; y <= 28; y++) for (let x = 9; x <= 35; x++) {
      const u = (x - 22) / 13, v = (y - 22 - bob) / 6;
      if (u * u + v * v > 1) continue;
      const belly = v > 0.45, rump = x < 12 && v > -0.4;
      p.set(x, y, rump ? A[2] : belly ? A[1] : v < -0.5 ? D[3] : hash(s + x * 0.4, y) < 0.2 ? D[1] : D[2]);
    }
    p.set(9, 19 + bob, D[2]); p.set(8, 20 + bob, A[2]);                                                // tail
    leg(p, 15, 26 + bob, sw, lift(0), false); leg(p, 30, 26 + bob, -sw, lift(1), false);
    if (P.head === "graze") {
      for (let k = 0; k <= 12; k++) p.rect(33 + Math.round(k * 0.5), 18 + bob + k, 4, 1, k < 4 ? A[2] : D[2]);   // neck down
      p.rect(38, 30 + bob, 5, 4, D[2]); p.rect(42, 32 + bob, 2, 2, D[1]); p.set(40, 31 + bob, K[0]);
      antler(p, 39, 29 + bob, 1, s);
    } else {
      const hy = P.head === "alert" ? 6 : 8, lift2 = P.run ? 2 : 0;
      for (let y = hy + 4; y <= 21; y++) { const k = (21 - y) / (21 - hy - 4); const x = Math.round(33 + 4 * k + lift2 * k); p.rect(x, y + bob, 5, 1, k < 0.6 ? A[2] : D[2]); p.set(x, y + bob, A[3]); }   // neck + pale mane
      const hx = 37 + lift2;
      p.rect(hx, hy + bob, 6, 4, D[2]); p.rect(hx + 5, hy + 1 + bob, 3, 3, D[1]); p.set(hx + 7, hy + 2 + bob, K[0]);     // head + muzzle
      p.set(hx + 2, hy + 1 + bob, K[0]);                                                                                      // eye
      p.set(hx, hy - 1 + bob, D[2]); p.set(hx - 1, hy - 2 + bob, D[3]);                                                     // ear
      antler(p, hx + 2, hy - 1 + bob, 1, s);
    }
  } else {
    const back = P.facing === "back", cx = 23.5;
    const lift = (side: number) => (walk && ((f === 1 && side < 0) || (f === 3 && side > 0)) ? 2 : 0);
    for (const [x, sd] of [[19, -1], [27, 1]] as const) { p.rect(x, 26 + bob, 2, 12 - lift(sd), D[2]); p.rect(x, 38 - lift(sd), 2, 1, K[1]); }
    for (let y = 16; y <= 28; y++) for (let x = 15; x <= 32; x++) {
      const u = (x + 0.5 - cx) / 8.5, v = (y - 22 - bob) / 6;
      if (u * u + v * v > 1) continue;
      p.set(x, y, back && v > -0.3 && Math.abs(u) < 0.55 ? A[2] : v > 0.5 ? A[1] : v < -0.5 ? D[3] : D[2]);
    }
    if (!back) {
      p.rect(21, 12 + bob, 6, 8, A[2]);                                                                // pale chest mane
      p.rect(21, 7 + bob, 6, 6, D[2]); p.rect(22, 12 + bob, 4, 2, D[1]); p.set(22, 9 + bob, K[0]); p.set(25, 9 + bob, K[0]);   // head, muzzle, eyes
      p.set(20, 7 + bob, D[3]); p.set(27, 7 + bob, D[3]);                                               // ears
      antler(p, 21, 6 + bob, -1, s, true); antler(p, 26, 6 + bob, 1, s, true);
    } else {
      p.rect(21, 9 + bob, 6, 6, D[2]); antler(p, 21, 8 + bob, -1, s, true); antler(p, 26, 8 + bob, 1, s, true);
      p.set(23, 16 + bob, A[2]); p.set(24, 16 + bob, A[2]);
    }
  }
};

export const deerFrame = (key: string, P: DeerPose) =>
  spriteTex(`deer|${key}|${P.facing}|${P.frame}|${P.run ? 1 : 0}|${P.head ?? "u"}|${P.mirror ? 1 : 0}|${P.seed ?? 1}`, DEER_W, DEER_H, (p) => {
    drawDeer(p, P);
    p.outline("ink");
    if (P.mirror) p.flipX();
  });
