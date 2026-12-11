// A Japanese school on graduation day (The Second Button): the gate, the school building, a classroom, a clothes rail with
// stand-collar jackets and blazers; FINE close-up models (a jacket bust with five buttons, the gold button, hands); a 1940s
// country platform; a small cinema of 1960. Own builders, front +z, VOX 0.09 m (scale 2 where noted). No crest, no flag, no text.
// Fine models carry `scale` (metres per voxel = scale * VOX): the bust and hands 6 mm, the button 2.2 mm, hanging clothes 22 mm.
import { VoxelGrid, VOX } from "./voxel";
import { hash } from "./sprite";
import { RAMPS, RampName } from "./palette";

const NK = RAMPS.namako, CO = RAMPS.concrete, CR = RAMPS.cream, WH = RAMPS.white, GR = RAMPS.grey, ST = RAMPS.steel, WD = RAMPS.wood, DW = RAMPS.dwood;
const IN = RAMPS.indigo, SL = RAMPS.slate, MU = RAMPS.mustard, WX = RAMPS.wax, PB = RAMPS.plush, PL = RAMPS.plaster;
const cl = (x: number, y: number, z: number, s: number, n = 3) => hash(Math.floor(x / n) * 0.71 + s, Math.floor(y / n) * 1.13 + Math.floor(z / n) * 0.37);

// ---------------------------------------------------------------- close-up models
export const FINE = 0.006, FS = FINE / VOX;
/** the bust: waist at y 0, the five buttons on x = 0 (heights in metres from the base), collar 0.50-0.545 m, chin above */
export const BUST = { W: 112, H: 112, D: 52, BTN: [0.465, 0.38, 0.295, 0.21, 0.125] as number[] };
const torsoHalf = (m: number) => {                                         // half width / half depth (m) at height m
  const k = Math.min(1, Math.max(0, m / 0.3));
  let w = 0.165 + 0.045 * k, d = 0.098 + 0.022 * k;
  if (m > 0.4) { const s = (m - 0.4) / 0.115; w *= Math.sqrt(Math.max(0, 1 - s * s * 0.86)); d *= 1 - 0.42 * s * s; }
  return [w, d];
};
/** z of the jacket's front surface (m from the model's centre) at height m on the centre line */
export const bustFront = (m: number) => Math.ceil(torsoHalf(m)[1] / FINE) * FINE;
export const bust = (skin: RampName = "skin") => {
  const { W, H, D } = BUST, g = new VoxelGrid(W, H, D), cx = W / 2, cz = D / 2, S = RAMPS[skin];
  const cloth = (_x: number, _y: number, _z: number) => NK[2];             // plain: blotches read as glitches this close
  for (let y = 0; y < H; y++) {
    const m = (y + 0.5) * FINE, [hw, hd] = torsoHalf(m);
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const X = (x + 0.5 - cx) * FINE, Z = (z + 0.5 - cz) * FINE;
      if (m < 0.515 && Math.pow(Math.abs(X / hw), 2.6) + Math.pow(Math.abs(Z / hd), 2.2) <= 1) g.set(x, y, z, cloth(x, y, z));
      const ax = Math.abs(X) - (0.245 - 0.03 * Math.max(0, (m - 0.3) / 0.17));                   // sleeves
      const ar = 0.056 * (m > 0.42 ? Math.sqrt(Math.max(0, 1 - Math.pow((m - 0.42) / 0.06, 2))) : 1);
      if (m < 0.48 && Math.hypot(ax, Z * 0.9) < ar) g.set(x, y, z, Math.abs(ax + 0.045) < 0.007 ? NK[0] : cloth(x, y, z));
      const nr = Math.hypot(X / 0.074, (Z - 0.004) / 0.07);                                        // neck, then the stand collar round it
      if (m > 0.46 && m < 0.62 && nr < 0.82) g.set(x, y, z, Z > 0.02 ? S[2] : S[1]);
      if (m > 0.492 && m < 0.554 && nr < (m > 0.547 ? 1.0 : 1.08) && nr >= 0.84) g.set(x, y, z, m > 0.547 ? WH[3] : m > 0.535 ? NK[3] : NK[2]);
      const h = Math.hypot(X / 0.082, (m - 0.675) / 0.105, (Z - 0.02) / 0.098);                    // the chin and jaw
      if (m > 0.57 && h < 1) g.set(x, y, z, m < 0.6 ? S[2] : S[3]);
    }
  }
  const front = (x: number, y: number) => { for (let z = D - 1; z >= 0; z--) if (g.solid(x, y, z)) return z; return -1; };
  for (let y = 0; y < 91; y++) {                                           // the overlap: a raised placket edge right of the buttons
    for (let x = cx + 5; x < cx + 7; x++) { const z = front(x, y); if (z >= 0) g.set(x, y, z, NK[0]); }
    const z = front(cx + 4, y); if (z >= 0) g.set(cx + 4, y, z, NK[3]);
  }
  const ci = cx;                                                            // the collar's opening and hook
  for (let y = 83; y < 91; y++) { const z = front(ci, y); if (z >= 0) g.set(ci, y, z, NK[0]); }
  for (let x = cx + 13; x < cx + 27; x++) { const y = 55 + Math.floor((x - cx - 13) / 6), z = front(x, y); if (z >= 0) { g.set(x, y, z, NK[0]); g.set(x, y + 1, front(x, y + 1), NK[3]); } }   // breast pocket welt
  g.scale = FS;
  return g;
};
/** the gold button (2.2 mm voxels, ~3.3 cm): a raised rim, a dome, a plain five-dot flower. Built lying in x / y, face +z. */
export const BTN_VOX = 0.0022;
export const button = () => {
  const n = 15, g = new VoxelGrid(n, n, 5), c = (n - 1) / 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x - c, y - c); if (r > 7.4) continue;
    const rim = r > 5.9, h = rim ? 3 : r > 4.6 ? 2 : r > 2.6 ? 3 : 4;
    const lit = (y - x) / n;
    for (let z = 0; z < h; z++) g.set(x, y, z, rim ? (lit > 0.1 ? MU[3] : WX[3]) : r > 4.6 ? WX[2] : lit > 0.18 ? MU[4] : lit > -0.2 ? MU[3] : WX[3]);
  }
  for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + (k * 2 * Math.PI) / 5, x = Math.round(c + Math.cos(a) * 3), y = Math.round(c + Math.sin(a) * 3); g.set(x, y, 3, MU[4]); }
  g.set(c, c, 4, MU[4]);
  g.scale = BTN_VOX / VOX;
  return g;
};
/** a hand with its cuff, reaching along +x (fingertip at the +x end, y up, palm toward -z). kind: "point" = the index finger
 *  out; "pinch" = thumb and index forward, closed on something small; "palm" = open, palm up. 6 mm voxels.
 *  HAND.TIP = metres from the model centre to the fingertip. */
export const HAND = { W: 64, TIP: (64 / 2 - 2) * FINE };
export const hand = (kind: "point" | "pinch" | "palm", sleeve: RampName, stripes: boolean, skin: RampName = "skin") => {
  const W = HAND.W, g = new VoxelGrid(W, 22, 22), S = RAMPS[skin], C = RAMPS[sleeve], cy = 11, cz = 11;
  for (let x = 0; x < 34; x++) for (let y = 0; y < 22; y++) for (let z = 0; z < 22; z++) {      // sleeve, wrist
    const r = Math.hypot(y - cy + 0.5, z - cz + 0.5), R = x < 29 ? 7.5 - x * 0.03 : 4.4;
    if (r < R) g.set(x, y, z, x >= 29 ? S[2] : stripes && (x === 24 || x === 26) && r > R - 1.2 ? WH[3] : x === 28 ? C[1] : cl(x, y, z, 5, 4) < 0.2 ? C[1] : C[2]);
  }
  const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => g.box(x0, y0, z0, x1, y1, z1, (_x, y) => (y === y1 - 1 ? S[4] : y < y0 + 1 ? S[2] : S[3]));
  if (kind === "palm") {
    b(33, 9, 4, 47, 13, 18);
    for (let k = 0; k < 4; k++) { const len = [12, 15, 14, 10][k]; b(47, 9, 4 + k * 4 - (k ? 0 : 0), 47 + len, 12, 7 + k * 4); g.set(47 + len - 1, 12, 5 + k * 4, S[4]); }
    b(38, 10, 18, 46, 14, 21); b(44, 11, 19, 50, 14, 22);
  } else {
    for (let x = 32; x < 48; x++) for (let y = 4; y < 19; y++) for (let z = 4; z < 19; z++) {  // the closed fist
      const q = Math.pow(Math.abs((x - 40) / 8), 2.6) + Math.pow(Math.abs((y - 11) / 7), 2.6) + Math.pow(Math.abs((z - 11) / 6.4), 2.6);
      if (q <= 1) g.set(x, y, z, y > 15 ? S[4] : y < 7 ? S[2] : S[3]);
    }
    for (const y of [7, 10]) for (let x = 42; x < 48; x++) for (let z = 4; z < 19; z++) if (g.solid(x, y, z)) g.set(x, y, z, S[2]);   // finger creases
    if (kind === "point") { b(46, 11, 9, 52, 16, 13); b(52, 12, 9, 61, 15, 12); g.set(61, 13, 10, S[3]); g.set(61, 12, 10, S[2]); g.box(58, 14, 10, 61, 15, 11, "#ffe6d8"); b(40, 15, 5, 48, 18, 8); }
    else { b(46, 13, 8, 57, 17, 12); b(55, 11, 8, 61, 15, 12); b(44, 6, 8, 55, 9, 12); b(53, 7, 8, 60, 10, 12); }
  }
  g.scale = FS;
  return g;
};
/** a diploma tube (6 mm voxels, 30 cm along x): black with gold end bands */
export const diplomaTube = () => {
  const g = new VoxelGrid(50, 9, 9);
  g.box(0, 0, 0, 50, 9, 9, (x, y, z) => (Math.hypot(y - 4, z - 4) > 4.4 ? null : x === 14 || x === 15 ? WX[2] : y > 6 ? NK[3] : NK[1]));
  g.scale = FS; return g;
};
/** a jacket on a hanger (22 mm voxels, 0.5 x 0.75 m, hook at the top): the stand-collar jacket with five gold buttons, or a
 *  navy blazer with lapels, a white shirt and a tie */
export const CLOTH_VOX = 0.022;
export const hangJacket = (kind: "gakuran" | "blazer") => {
  const W = 25, H = 40, D = 8, g = new VoxelGrid(W, H, D), c = 12, bl = kind === "blazer", B = bl ? IN : NK;
  for (let y = 0; y < 32; y++) {
    const hw = y > 26 ? 8 - (y - 26) : 7;
    for (let x = c - hw; x <= c + hw; x++) { const d = Math.abs(x - c) > hw - 1 ? 1 : 2; for (let z = 4 - d; z < 4 + d; z++) g.set(x, y, z, cl(x, y, z, 7) < 0.05 ? B[1] : B[2]); }
  }
  for (const s of [-1, 1]) for (let y = 5; y < 30; y++) { const x0 = c + s * (9 + (y < 22 ? 1 : 0)); for (let x = x0 - 1; x <= x0 + 1; x++) for (let z = 2; z < 6; z++) g.set(x, y, z, x === x0 - s ? B[0] : B[y < 7 ? 1 : 2]); }   // sleeves
  if (bl) {
    for (let k = 0; k < 13; k++) { const w = Math.ceil((13 - (12 - k)) / 3.2); for (let x = c - w; x <= c + w; x++) g.set(x, 19 + k, 5, WH[3]); g.set(c - w - 1, 19 + k, 6, B[3]); g.set(c + w + 1, 19 + k, 6, B[3]); }
    g.box(c, 18, 6, c + 1, 31, 7, PB[2]); g.set(c, 30, 6, PB[3]); g.box(c - 1, 29, 6, c + 2, 31, 7, PB[2]);
    for (const y of [9, 14]) g.set(c, y, 6, GR[4]);
    g.box(c + 1, 0, 5, c + 2, 18, 6, B[0]);
  } else {
    g.box(c - 3, 31, 2, c + 4, 34, 6, B[3]); g.box(c - 2, 33, 3, c + 3, 34, 5, null); g.box(c - 2, 32, 3, c + 3, 33, 5, WH[3]);
    g.box(c + 1, 0, 5, c + 2, 32, 6, B[0]);
    for (let k = 0; k < 5; k++) { g.set(c, 28 - k * 5, 6, k === 1 ? MU[4] : MU[3]); g.set(c, 27 - k * 5, 6, WX[3]); }
  }
  g.box(c, 34, 4, c + 1, 38, 5, ST[2]); g.box(c, 38, 3, c + 1, 39, 6, ST[2]); g.set(c, 37, 2, ST[2]);
  g.scale = CLOTH_VOX / VOX;
  return g;
};

// ---------------------------------------------------------------- the school
/** a gate pillar (0.8 m square, 2.4 m): washed concrete, a cap, a blank bronze plate */
export const gatePillar = (plate = true) => {
  const g = new VoxelGrid(11, 28, 11);
  g.box(1, 0, 1, 10, 25, 10, (x, y, z) => (cl(x, y, z, 2) < 0.1 ? CO[2] : y % 8 === 7 ? CO[2] : CO[4]));
  g.box(0, 0, 0, 11, 2, 11, CO[2]); g.box(0, 25, 0, 11, 27, 11, CO[3]); g.box(2, 27, 2, 9, 28, 9, CO[4]);
  if (plate) { g.box(3, 10, 10, 8, 22, 11, RAMPS.ochre[1]); g.box(4, 11, 10, 7, 21, 11, RAMPS.ochre[2]); }
  return g;
};
/** a low school wall, len voxels along x: a concrete base and a cream top band with a steel rail */
export const schoolWall = (len = 80) => {
  const g = new VoxelGrid(len, 17, 4);
  g.box(0, 0, 0, len, 10, 4, (x, y, z) => (y < 2 ? CO[1] : cl(x, y, z, 4) < 0.08 ? CO[2] : CO[3])); g.box(0, 10, 0, len, 11, 4, CO[4]);
  for (let x = 2; x < len; x += 6) g.box(x, 11, 1, x + 1, 16, 2, SL[3]); g.box(0, 15, 1, len, 16, 2, SL[3]);
  return g;
};
/** the sliding gate leaf, pushed open: steel bars, 3.4 m */
export const gateSlide = (len = 38) => {
  const g = new VoxelGrid(len, 17, 2);
  for (const y of [1, 15]) g.box(0, y, 0, len, y + 1, 2, ST[2]); for (let x = 0; x < len; x += 3) g.box(x, 1, 0, x + 1, 16, 1, ST[3]);
  return g;
};
/** the school building (scale 2): three storeys of window bands in cream concrete, a centre bay with the porch and a round clock */
export const schoolBuilding = (bays = 18) => {
  const bay = 12, W = bays * bay, F = 19, H = F * 3 + 22, D = 26, g = new VoxelGrid(W, H, D), mid = Math.floor(W / 2), wall = PL;
  g.box(0, 0, 2, W, F * 3, D, (x, y, z) => (z > 4 && z < D - 2 && x > 1 && x < W - 2 && y < F * 3 - 2 ? null : y < 3 ? CO[2] : cl(x, y, z, 6, 4) < 0.07 ? wall[2] : wall[3]));
  for (let f = 0; f < 3; f++) for (let b = 0; b < bays; b++) {
    const x0 = b * bay + 1, y0 = f * F + 6;
    for (let x = x0; x < x0 + 10; x++) for (let y = y0; y < y0 + 10; y++) {
      const fr = (x - x0) % 5 === 4 || y === y0 + 7;
      g.set(x, y, D - 1, null); g.set(x, y, D - 2, fr ? WH[2] : hash(b * 3.1 + f, 4) < 0.35 && x - x0 < 4 ? CR[4] : (x + y) % 9 < 2 ? SL[4] : SL[3]);
    }
    g.box(x0 - 1, y0 - 1, D - 1, x0 + 11, y0, D, wall[4]);
  }
  for (let f = 1; f <= 3; f++) g.box(0, f * F - 1, D - 1, W, f * F, D, wall[4]);
  g.box(0, F * 3, 0, W, F * 3 + 3, D, (x, y, z) => (z > 2 && z < D - 2 && x > 2 && x < W - 2 && y > F * 3 ? null : CO[3]));
  g.box(mid - 13, 0, D - 4, mid + 13, F * 3 + 16, D, (x, y, z) => (cl(x, y, z, 8, 4) < 0.06 ? wall[3] : wall[4]));                // the centre bay
  for (let f = 1; f < 3; f++) g.box(mid - 8, f * F + 5, D - 1, mid + 8, f * F + 16, D, (x, y) => (x % 4 === 0 || y % 6 === 0 ? WH[2] : SL[3]));
  const cy = F * 3 + 7;                                                                                                   // the clock: ten o'clock
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const r = Math.hypot(x, y); if (r < 7.3) g.set(mid + x, cy + y, D - 1, r > 6 ? NK[2] : WH[3]); }
  for (let k = 0; k < 5; k++) g.set(mid, cy + k, D - 1, NK[1]); for (let k = 0; k < 4; k++) g.set(mid - k, cy + Math.round(k * 0.55), D - 1, NK[1]);
  g.box(mid - 7, 0, D - 2, mid + 7, 13, D, (x, y) => (x === mid - 7 || x === mid + 6 || y === 12 || x === mid ? ST[3] : SL[2]));      // the doors
  return g;
};
/** the entrance porch roof on two posts (scale 2), placed in front of the doors */
export const porch = () => { const g = new VoxelGrid(26, 17, 12); g.box(0, 14, 0, 26, 17, 12, (x, y) => (y === 16 ? CO[4] : CO[3])); for (const x of [2, 22]) g.box(x, 0, 9, x + 2, 14, 11, CO[4]); return g; };
/** a school desk: a ply top, a shelf, grey steel tube legs (60 x 45 cm) */
export const schoolDesk = () => {
  const g = new VoxelGrid(16, 18, 12);
  g.box(0, 17, 0, 16, 18, 12, (x, y, z) => (z % 5 === 0 ? WD[3] : cl(x, 0, z, 2) < 0.2 ? WD[3] : WD[4])); g.box(1, 14, 1, 15, 15, 11, ST[2]); g.box(1, 15, 1, 15, 17, 2, ST[2]);
  for (const x of [1, 14]) { g.box(x, 0, 1, x + 1, 17, 2, ST[2]); g.box(x, 0, 10, x + 1, 17, 11, ST[2]); g.box(x, 0, 1, x + 1, 1, 11, ST[2]); }
  g.scale = 0.45; return g;
};
export const schoolChair = () => {
  const g = new VoxelGrid(10, 20, 11);
  g.box(0, 10, 1, 10, 11, 11, WD[4]); g.box(0, 15, 0, 10, 20, 1, WD[4]); for (const x of [0, 9]) { g.box(x, 0, 1, x + 1, 20, 2, ST[2]); g.box(x, 0, 9, x + 1, 10, 10, ST[2]); }
  g.scale = 0.45; return g;
};
/** a classroom shell: plank floor, the window wall on the left (x = 0), the blackboard wall at the back (z = 0). Open front and right. */
export const CLASS = { W: 90, H: 34, D: 80 };
export const classroom = () => {
  const { W, H, D } = CLASS, g = new VoxelGrid(W, H, D);
  g.box(0, 0, 0, W, 1, D, (x, _y, z) => (x % 5 === 0 ? WD[2] : hash(Math.floor(x / 5), Math.floor((z + (Math.floor(x / 5) % 3) * 9) / 24)) < 0.35 ? WD[3] : WD[4]));
  g.box(0, 1, 0, W, H, 1, (_x, y) => (y < 11 ? WD[3] : y === 11 ? WD[1] : CR[4])); g.box(0, 1, 0, 1, H, D, (_y, y) => (y < 10 ? WD[3] : CR[4]));
  g.box(16, 11, 1, 74, 26, 2, (x, y) => (x < 17 || x > 72 || y < 12 || y > 24 ? WD[1] : cl(x, y, 0, 3, 5) < 0.25 ? RAMPS.pine[1] : RAMPS.pine[0])); g.box(16, 11, 2, 74, 12, 3, WD[2]);
  g.box(30, 12, 2, 33, 13, 3, WH[3]); g.box(36, 12, 2, 38, 13, 3, RAMPS.sakura[3]);
  for (let z = 6; z < D - 14; z += 18) { g.box(0, 10, z, 1, 28, z + 15, null); for (const q of [0, 7, 14]) g.box(0, 10, z + q, 1, 28, z + q + 1, WH[3]); for (const y of [10, 21, 27]) g.box(0, y, z, 1, y + 1, z + 15, WH[3]); }
  for (let z = 4; z < D - 12; z += 18) g.box(1, 9, z, 3, 29, z + 2, (_x, y) => (y % 7 < 5 ? CR[4] : CR[3]));                          // curtains tied at the side
  return g;
};
/** a clothes rail on wheels, len metres */
export const clothesRail = (len = 4.4) => { const n = Math.round(len / 0.045), g = new VoxelGrid(n, 38, 12); g.box(0, 36, 5, n, 37, 6, ST[4]); for (const x of [1, n - 2]) { g.box(x, 1, 5, x + 1, 37, 6, ST[3]); g.box(x, 1, 0, x + 1, 2, 12, ST[3]); g.set(x, 0, 0, NK[1]); g.set(x, 0, 11, NK[1]); } g.scale = 0.5; return g; };

// ---------------------------------------------------------------- a country platform, 1940s
/** the platform block, len voxels along x, d deep, 10 high: stone edge (z = 0 side = the track), packed earth top */
export const platform = (len = 330, d = 60) => {
  const g = new VoxelGrid(len, 10, d), E = RAMPS.earth, PE = RAMPS.peat;
  g.box(0, 0, 0, len, 10, d, (x, y, z) => (y < 9 && z > 1 && z < d - 1 && x > 0 && x < len - 1 ? null : z < 6 ? (y === 9 ? (x % 9 === 0 ? CO[2] : CO[3]) : (x + (y >> 2) * 5) % 10 === 0 || y % 4 === 0 ? CO[1] : CO[2]) : cl(x, 0, z, 9, 3) < 0.14 ? PE[3] : cl(x, 0, z, 5, 2) < 0.05 ? E[3] : PE[4]));
  return g;
};
/** the timber shelter over the platform (len voxels along x): posts with braces, a shallow tiled roof, a bench at the back */
export const shelter = (len = 110) => {
  const D = 40, g = new VoxelGrid(len, 44, D);
  for (let x = 6; x < len; x += 24) for (const z of [8, 32]) { g.box(x, 0, z, x + 2, 32, z + 2, DW[3]); for (let k = 0; k < 5; k++) { g.set(x + 2 + k, 27 + k, z, DW[3]); g.set(x - 1 - k, 27 + k, z, DW[3]); } }
  for (const z of [8, 32]) g.box(2, 31, z, len - 2, 33, z + 2, DW[2]);
  for (let z = 0; z < D; z++) { const y = 33 + Math.floor((20 - Math.abs(z - 19.5)) / 2.6); g.box(0, y, z, len, y + 1, z + 1, DW[2]); g.box(0, y + 1, z, len, y + 2, z + 1, (x) => (x % 4 === 0 ? SL[1] : SL[2])); }
  g.box(12, 4, 30, len - 20, 5, 34, DW[4]); for (let x = 14; x < len - 20; x += 14) g.box(x, 0, 31, x + 1, 4, 33, DW[2]);
  return g;
};
/** a station name board (blank) on two posts, and a platform lamp */
export const nameBoard = () => { const g = new VoxelGrid(22, 22, 2); for (const x of [2, 19]) g.box(x, 0, 0, x + 1, 20, 1, DW[2]); g.box(0, 10, 0, 22, 20, 2, (x, y) => (x < 1 || x > 20 || y < 11 || y > 18 ? DW[2] : CR[4])); g.box(4, 13, 1, 18, 14, 2, CR[2]); return g; };
export const platLamp = () => { const g = new VoxelGrid(9, 38, 5); g.box(1, 0, 2, 2, 36, 3, DW[2]); g.box(1, 35, 2, 7, 36, 3, DW[2]); g.box(5, 33, 1, 8, 35, 4, NK[2]); g.lamp(6, 32, 2, "#ffcf8a"); return g; };
/** a wooden 1940s carriage along x (L voxels): dark brown body, cream window frames, end doors, grey roof, open windows */
export const oldCarriage = (L = 170) => {
  const g = new VoxelGrid(L, 44, 30), M = RAMPS.mahog;
  for (const bx of [24, L - 24]) for (const z of [5, 24]) for (let x = bx - 13; x < bx + 13; x++) for (let y = 0; y < 9; y++) if (Math.hypot(Math.abs(x - bx) - 8, y - 4) < 4.4 || y === 6) g.set(x, y, z, GR[1]);
  g.box(0, 9, 2, L, 38, 28, (x, y, z) => {
    const door = x < 14 || x > L - 15, w = (x - 14) % 12, win = !door && y >= 21 && y < 32 && w >= 2 && w < 11;
    if (win && (z === 2 || z === 27)) return null;
    if (z > 2 && z < 27 && x > 0 && x < L - 1 && y > 9 && y < 37) return y === 10 ? WD[1] : null;
    if (!door && (y === 20 || y === 32)) return CR[2];
    if (door && (x === 3 || x === 12 || x === L - 13 || x === L - 4)) return M[1];
    if (door && y > 22 && y < 31 && ((x > 5 && x < 10) || (x < L - 6 && x > L - 11))) return SL[2];
    return y < 20 && x % 4 === 0 ? M[1] : M[2];
  });
  for (let x = 0; x < L; x++) for (let z = 0; z < 30; z++) { const d = Math.abs(z - 14.5); g.set(x, 38 + (d < 8 ? 3 : d < 11 ? 2 : d < 13 ? 1 : 0), z, GR[2]); g.set(x, 38, z, GR[1]); }
  for (let x = 20; x < L - 10; x += 26) g.box(x, 41, 13, x + 4, 43, 17, GR[1]);
  return g;
};

// ---------------------------------------------------------------- a small cinema, 1960
/** the hall: dark carpet, side walls with lamps, the stage wall with a proscenium and red curtains round the screen opening.
 *  W 8.6 m, depth 13 m, the screen opening centred on x, 4.3 x 3.24 m, bottom 1.35 m up, at z = 3 voxels */
export const CINE = { W: 96, H: 64, D: 146, SX: 48, SY: 15, SH: 36 };
export const cinemaHall = () => {
  const { W, H, D, SX, SY, SH } = CINE, g = new VoxelGrid(W, H, D), M = RAMPS.mahog;
  g.box(0, 0, 0, W, 1, D, (x, _y, z) => (Math.abs(x - 48) < 7 ? ((x + z) % 8 === 0 ? PB[2] : PB[1]) : M[1]));
  for (const x of [0, W - 1]) g.box(x, 1, 0, x + 1, H, D, (_x, y, z) => (y < 14 ? (z % 8 === 0 ? M[0] : M[2]) : y === 14 ? MU[1] : z % 24 < 2 ? M[2] : M[1]));
  g.box(0, 1, 0, W, H, 2, M[0]); g.box(0, 1, 2, W, 9, 12, (_x, y, z) => (y === 8 ? WD[2] : z === 11 ? M[2] : M[1]));                 // the stage
  const x0 = 48 - SX / 2, x1 = 48 + SX / 2, y1 = SY + SH;
  g.box(x0 - 2, SY - 2, 2, x1 + 2, y1 + 2, 3, NK[0]);
  for (const s of [0, 1]) for (let x = s ? x1 + 2 : 3; x < (s ? W - 3 : x0 - 2); x++) for (let y = 9; y < 58; y++) { const f = ((x % 5) + 5) % 5; g.set(x, y, f < 2 ? 5 : 4, f === 0 ? PB[3] : f < 3 ? PB[2] : PB[1]); }
  for (let x = 3; x < W - 3; x++) { const b = 53 - Math.round(2.5 * Math.abs(Math.sin((x * Math.PI) / 15))); for (let y = b; y < 62; y++) g.set(x, y, 7, y === b ? MU[2] : x % 5 === 0 ? PB[3] : PB[2]); }
  for (let z = 30; z < D - 6; z += 36) for (const x of [1, W - 2]) { g.box(x, 24, z, x + 1, 28, z + 3, MU[1]); g.lamp(x, 28, z + 1, "#d88a4a"); }
  return g;
};
/** a run of n cinema seats along x, facing -z (the backs toward +z) */
export const seatRow = (n = 5) => {
  const g = new VoxelGrid(n * 7 + 1, 11, 8);
  for (let k = 0; k < n; k++) { const x = k * 7 + 1; g.box(x, 4, 1, x + 6, 6, 6, PB[2]); g.box(x, 4, 6, x + 6, 11, 8, (a, y) => (y === 10 || a === x || a === x + 5 ? PB[1] : PB[2])); }
  for (let k = 0; k <= n; k++) { g.box(k * 7, 0, 5, k * 7 + 1, 7, 7, DW[2]); g.box(k * 7, 6, 1, k * 7 + 1, 7, 7, DW[3]); }
  return g;
};
