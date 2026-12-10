// Central Siberia, 1908-1927: our own voxel kit for "The Tunguska Event" (locked look: baked AO, our palette).
// Conifers (spruce / larch / pine; place at scale 2), fallen trunks (bare, grey, with a root plate; scale 1), the
// stripped standing "telegraph pole" trees of the epicentre, the Vanavara trading post (log izba with carved window
// frames + porch, a storehouse on stilts, a woodpile, a pole fence), an Evenki chum (conical tent), a river jetty,
// a hilltop observatory (base + separate dome + separate telescope), the debate room (chalkboard wall, table, a stony
// rock, an icy comet lump). Every builder returns a VoxelGrid with its FRONT facing +z; grid unit = VOX (0.09 m).
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const TG = RAMPS.taiga, LA = RAMPS.larch, SV = RAMPS.silver, WD = RAMPS.wood, DW = RAMPS.dwood, PE = RAMPS.peat;
const ST = RAMPS.stone, CR = RAMPS.cream, SL = RAMPS.slate, WH = RAMPS.white, BK = RAMPS.bark, GR = RAMPS.grey;

// ---------------------------------------------------------------- conifers (scale 2: 0.18 m voxels)
export type Conifer = "spruce" | "larch" | "pine";
/** a conifer ~10-14 m tall at scale 2. spruce: dense dark layered cone to the ground; larch: open, lighter cone on a
 *  bare lower trunk; pine: tall bare trunk with a rounded crown cluster on top. Base at (W/2, 0, W/2). */
export const conifer = (seed: number, kind: Conifer = "spruce") => {
  const H = 58 + Math.floor(hash(seed, 1) * 18), W = 26, c = W / 2, g = new VoxelGrid(W, H + 2, W);
  const lean = (hash(seed, 2) - 0.5) * 0.04;
  const bark = kind === "pine" ? [BK[1], BK[2], BK[3]] : [DW[2], DW[3], WD[2]];
  for (let y = 0; y < H - 3; y++) {
    const ox = Math.round(lean * y);
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) g.set(c - 1 + a + ox, y, c - 1 + b, bark[(y + a * 2 + b) % 5 === 0 ? 0 : a + b > 0 ? 1 : 2]);
  }
  const y0 = kind === "spruce" ? 4 + Math.floor(hash(seed, 3) * 4) : kind === "larch" ? Math.floor(H * 0.3) : Math.floor(H * 0.62);
  const R = kind === "spruce" ? 9 + hash(seed, 4) * 2 : kind === "larch" ? 7 + hash(seed, 4) * 2 : 6 + hash(seed, 4) * 1.5;
  const col = kind === "larch" ? LA : TG;
  for (let y = y0; y < H + 2; y++) {
    const k = (y - y0) / (H + 2 - y0);
    let r = kind === "pine" ? R * Math.sqrt(Math.max(0, 1 - Math.pow((k - 0.45) / 0.55, 2))) : R * (1 - k) ** 0.9;
    if (kind !== "pine") r *= 0.72 + 0.28 * (((y - y0) % 6) / 6);                    // whorls: a sawtooth silhouette
    const ox = Math.round(lean * y);
    for (let x = Math.floor(c - r - 1); x <= c + r + 1; x++) for (let z = Math.floor(c - r - 1); z <= c + r + 1; z++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d > r) continue;
      const n = hash(Math.floor(x / 2) * 0.7 + seed, Math.floor(z / 2) * 1.3 + Math.floor(y / 2) * 0.31);
      if (kind === "larch" && n < 0.3) continue;                                        // airy
      if (kind === "pine" && n < 0.12) continue;
      if (d < r - 2.2 && y % 6 !== 0 && kind !== "pine") continue;                        // hollow inside (fewer cells)
      const top = (y - y0) % 6 === 5 || d < r * 0.4;
      g.set(x + ox, y, z, top ? (n < 0.4 ? col[3] : col[2]) : n < 0.35 ? col[0] : n < 0.8 ? col[1] : col[2]);
    }
  }
  return g;
};

// ---------------------------------------------------------------- fallen trunk (scale 1)
/** a fallen, bare, weathered trunk lying along +x, root end at x = 0 with an upturned root plate. len voxels long
 *  (~8-11 m). Grey-silver wood with a few bark patches and broken branch stubs. Ground contact at y = 0. */
export const fallenTrunk = (seed: number, len = 100) => {
  const g = new VoxelGrid(len + 2, 16, 16), cz = 8;
  for (let x = 2; x < len; x++) {
    const r = 2.3 - 1.3 * (x / len), cy = r;
    for (let y = 0; y < 6; y++) for (let z = cz - 3; z <= cz + 3; z++) {
      if (Math.hypot(y + 0.5 - cy, z + 0.5 - cz) > r + 0.2) continue;
      const n = hash(Math.floor(x / 3) + seed, y * 0.7 + z * 0.3);
      g.set(x, y, z, n < 0.08 ? DW[3] : y >= Math.round(cy) ? (n < 0.5 ? SV[2] : SV[3]) : n < 0.5 ? SV[0] : SV[1]);
    }
    if (x > len * 0.35 && x % 9 === Math.floor(hash(seed, 7) * 9) && x < len - 4) {             // branch stubs
      const up = hash(seed, x) < 0.5 ? 1 : -1;
      for (let k = 1; k <= 2 + Math.floor(hash(seed, x + 1) * 2); k++) g.set(x + k, Math.round(cy) + (up > 0 ? k : 0), cz + up * (2 + k), SV[2]);
    }
  }
  // root plate: a ragged vertical disc of roots and torn-up earth at the root end
  for (let y = 0; y < 15; y++) for (let z = 0; z < 16; z++) {
    const d = Math.hypot((y - 5.5) / 1.0, z + 0.5 - cz);
    if (d > 6.5 + (hash(seed + y, z) - 0.5) * 2) continue;
    for (const x of [0, 1]) g.set(x, y, z, d < 3 ? SV[2] : hash(y * 1.7 + seed, z) < 0.45 ? PE[2] : hash(y, z + x) < 0.5 ? PE[1] : DW[3]);
  }
  return g;
};

// ---------------------------------------------------------------- standing "telegraph pole" tree (scale 1)
/** the epicentre trees: still upright, branches and bark stripped, a broken top. ~h voxels tall (100 = 9 m). */
export const poleTree = (seed: number, h = 100) => {
  const g = new VoxelGrid(11, h + 2, 11), c = 5;
  for (let y = 0; y < h; y++) {
    const r = 2.0 - 1.0 * (y / h);
    for (let x = 1; x < 10; x++) for (let z = 1; z < 10; z++) {
      if (Math.hypot(x + 0.5 - c - 0.5, z + 0.5 - c - 0.5) > r) continue;
      const n = hash(seed + Math.floor(y / 3) * 0.37, x * 0.9 + z * 0.4);
      g.set(x, y, z, x + z > 2 * c + 1 ? SV[1] : n < 0.5 ? SV[2] : (y % 7 === 0 ? SV[1] : SV[2]));
    }
    if (y > h * 0.45 && y % 11 === Math.floor(hash(seed, 3) * 11)) {                              // short torn branch stubs
      const a = hash(seed, y) * Math.PI * 2;
      for (let k = 2; k <= 3; k++) g.set(Math.round(c + Math.cos(a) * k), y + (k > 2 ? 1 : 0), Math.round(c + Math.sin(a) * k), SV[2]);
    }
  }
  for (let k = 0; k < 4; k++) if (hash(seed, 20 + k) < 0.6) g.set(c - 1 + (k % 2), h + Math.floor(hash(seed, 30 + k) * 2), c - 1 + (k >> 1), SV[3]);   // jagged break
  return g;
};

// ---------------------------------------------------------------- the trading post (scale 1)
/** log rows: 3 voxels per log, darker seam on the bottom row of each log, round-ish end grain at the corners */
const logCol = (y: number, a: number, seed: number) => {
  const r = y % 3; const n = hash(seed + Math.floor(a / 6) * 0.3, Math.floor(y / 3));
  return r === 0 ? DW[3] : r === 1 ? (n < 0.3 ? WD[2] : WD[3]) : n < 0.5 ? WD[3] : WD[4];
};
/** Siberian log izba: horizontal logs with saddle-notched corners that stick out, a plank gable roof (ridge along x),
 *  carved white window frames, a plank door, a porch with a little roof, a brick stove chimney. ~6 x 5 m. */
export const izba = (seed = 1) => {
  const w = 64, d = 50, H = 27, O = 3, P = 14, g = new VoxelGrid(w + 2 * O + 8, H + 30, d + 2 * O + P + 6);
  const x0 = O + 4, x1 = x0 + w, z0 = O + 2, z1 = z0 + d;
  for (let y = 0; y < H; y++) {
    const ext = Math.floor(y / 3) % 2 === 0;                                                       // interlocked corners
    for (let x = x0 - (ext ? O : 0); x < x1 + (ext ? O : 0); x++) for (const z of [z0, z0 + 1, z1 - 2, z1 - 1]) g.set(x, y, z, logCol(y, x, seed));
    for (let z = z0 - (ext ? 0 : O); z < z1 + (ext ? 0 : O); z++) for (const x of [x0, x0 + 1, x1 - 2, x1 - 1]) g.set(x, y, z, logCol(y, z + 9, seed));
  }
  // gable ends (log triangles on the x faces) + plank roof sloping to front and back, overhang 4
  const ridge = H + 16, half = d / 2 + 4;
  for (let z = z0 - 4; z < z1 + 4; z++) {
    const dz = Math.abs(z + 0.5 - (z0 + d / 2)), ry = Math.round(ridge - (dz / half) * 17);
    for (let x = x0 - 4; x < x1 + 4; x++) {
      for (let k = 0; k < 2; k++) g.set(x, ry - k, z, k === 0 ? ((x - x0) % 5 === 0 ? SV[1] : hash(seed + x * 0.3, z * 0.2) < 0.2 ? SV[2] : SV[3]) : DW[2]);
    }
    if (dz < d / 2) for (let y = H; y < ry - 1; y++) for (const x of [x0, x0 + 1, x1 - 2, x1 - 1]) g.set(x, y, z, logCol(y, z, seed));
  }
  for (let y = ridge - 1; y < ridge + 1; y++) for (let x = x0 - 4; x < x1 + 4; x++) g.set(x, y, z0 + d / 2, SV[1]);
  // chimney (brick, through the back slope)
  g.box(x1 - 16, ridge - 10, z0 + 16, x1 - 12, ridge + 4, z0 + 20, (x, y) => (y % 3 === 0 ? RAMPS.brick[1] : RAMPS.brick[2]));
  // windows with carved white frames (nalichniki) + a little peaked cap, and the door
  const win = (cx: number, face: "f" | "l" | "r") => {
    for (let a = -6; a <= 6; a++) for (let y = 8; y <= 21; y++) {
      const fr = Math.abs(a) >= 5 || y <= 9 || y >= 19, cap = y === 21 && Math.abs(a) <= 6 - 0;
      const c = cap ? WH[2] : fr ? (Math.abs(a) === 6 || y === 8 ? WH[2] : WH[3]) : a === 0 || y === 14 ? WH[2] : y > 14 ? SL[1] : SL[2];
      if (face === "f") g.set(cx + a, y, z1, c); else g.set(face === "l" ? x0 - 1 : x1, y, cx + a, c);
    }
    if (face === "f") { for (let a = -4; a <= 4; a++) g.set(cx + a, 22 + (4 - Math.abs(a) > 2 ? 1 : 0), z1, WH[3]); g.set(cx, 24, z1, WH[3]); }
  };
  win(x0 + 13, "f"); win(x1 - 13, "f"); win(z0 + 25, "l"); win(z0 + 25, "r");
  const mid = x0 + w / 2;
  g.box(mid - 5, 2, z1 - 1, mid + 5, 22, z1 + 1, (x, y) => (Math.abs(x - mid) === 5 || y === 21 ? DW[2] : (x - mid + 5) % 3 === 0 ? WD[1] : WD[2]));
  // porch: deck, two steps, posts, a small gable roof
  const pz0 = z1, pz1 = z1 + P;
  g.box(mid - 13, 0, pz0, mid + 13, 2, pz1, (x, y, z) => (y === 1 ? ((x + z) % 4 === 0 ? WD[1] : WD[3]) : WD[1]));
  g.box(mid - 8, 0, pz1, mid + 8, 1, pz1 + 3, WD[2]);
  for (const x of [mid - 13, mid + 11]) g.box(x, 2, pz1 - 2, x + 2, 25, pz1, WD[2]);
  for (let z = pz0; z < pz1 + 2; z++) for (let x = mid - 15; x < mid + 15; x++) { const y = 25 + Math.round(6 - Math.abs(x + 0.5 - mid) * 0.42); g.set(x, y, z, (x - mid) % 4 === 0 ? SV[1] : SV[3]); }
  return g;
};
/** a pole-and-rail fence (zherdi) along +x: posts every 2 m, two rails */
export const poleFence = (len: number, seed = 1) => {
  const g = new VoxelGrid(len, 14, 2);
  for (let x = 0; x < len; x += 22) g.box(x, 0, 0, x + 2, 13 + Math.floor(hash(seed, x) * 2), 2, (_x, y) => (y % 4 === 0 ? SV[1] : SV[2]));
  for (let x = 0; x < len; x++) { g.set(x, 5, 1, hash(seed, x >> 3) < 0.5 ? SV[2] : SV[3]); g.set(x, 10, 1, SV[3]); }
  return g;
};
/** storehouse on stilts (labaz): a small log box on four tall posts, plank roof, a notched-log ladder */
export const labaz = (seed = 3) => {
  const g = new VoxelGrid(30, 46, 30);
  for (const [x, z] of [[3, 3], [24, 3], [3, 24], [24, 24]]) g.box(x, 0, z, x + 3, 20, z + 3, (_x, y) => (y % 5 === 0 ? SV[1] : SV[2]));
  g.box(2, 20, 2, 28, 21, 28, WD[1]);
  for (let y = 21; y < 33; y++) for (let x = 3; x < 27; x++) for (let z = 3; z < 27; z++) if (x < 5 || x > 24 || z < 5 || z > 24) g.set(x, y, z, logCol(y, x + z, seed));
  for (let z = 0; z < 30; z++) { const y = 33 + Math.round(9 - Math.abs(z + 0.5 - 15) * 0.6); for (let x = 1; x < 29; x++) g.set(x, y, z, x % 5 === 0 ? SV[1] : SV[3]); }
  for (let y = 0; y < 21; y++) { g.set(14 + (y % 3 === 0 ? 1 : 0), y, 28 + Math.floor(y / 11), WD[2]); g.set(15, y, 28 + Math.floor(y / 11), WD[3]); }
  return g;
};
/** firewood stack: split logs, end grain facing +z */
export const woodpile = (len = 40, seed = 5) => {
  const g = new VoxelGrid(len, 12, 8);
  for (let x = 0; x < len; x++) for (let y = 0; y < 11 - Math.floor(Math.abs(x - len / 2) / (len / 6)); y++) for (let z = 0; z < 8; z++)
    g.set(x, y, z, z === 7 ? ((x + y * 2) % 3 === 0 ? WD[1] : hash(x + seed, y) < 0.5 ? WD[3] : WD[2]) : WD[2]);
  return g;
};

// ---------------------------------------------------------------- Evenki chum (scale 1)
/** conical tent of poles covered with larch bark and hides; the poles stick out at the top; a dark door flap +z */
export const chum = (seed = 2) => {
  const R = 22, H = 44, g = new VoxelGrid(2 * R + 4, H + 10, 2 * R + 4), c = R + 2;
  for (let y = 0; y < H; y++) {
    const r = R * (1 - y / H);
    for (let x = 0; x < 2 * R + 4; x++) for (let z = 0; z < 2 * R + 4; z++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d > r || d < r - 1.6) continue;
      const a = Math.atan2(z + 0.5 - c, x + 0.5 - c), door = Math.abs(a - Math.PI / 2) < 0.28 && y < 18;
      const band = Math.floor(y / 7) % 2 === 0;
      const n = hash(seed + Math.floor(a * 6), Math.floor(y / 4));
      g.set(x, y, z, door ? DW[2] : band ? (n < 0.5 ? BK[1] : BK[2]) : n < 0.4 ? WD[2] : n < 0.8 ? WD[3] : CR[1]);
    }
  }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; for (let y = H - 6; y < H + 9; y++) { const r = (H - y) / H * R; g.set(Math.round(c + Math.cos(a) * r), y, Math.round(c + Math.sin(a) * r), SV[2]); } }
  return g;
};

// ---------------------------------------------------------------- river jetty (scale 1)
/** a plank jetty along +z (the far end at z = len), deck 1.1 m above the post bottoms */
export const jetty = (len = 80) => {
  const g = new VoxelGrid(18, 16, len);
  for (let z = 0; z < len; z += 16) for (const x of [1, 15]) g.box(x, 0, z, x + 2, 14, z + 2, (_x, y) => (y < 7 ? DW[2] : SV[1]));
  for (let z = 0; z < len; z++) for (let x = 0; x < 18; x++) g.set(x, 14, z, z % 4 === 0 ? SV[1] : hash(x >> 2, z) < 0.3 ? SV[2] : SV[3]);
  return g;
};

// ---------------------------------------------------------------- observatory (scale 2)
/** round white base with a door and a lit window; the dome and the telescope are separate (to turn) */
export const obsBase = () => {
  const R = 22, H = 20, g = new VoxelGrid(2 * R + 2, H + 1, 2 * R + 2), c = R + 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < 2 * R + 2; x++) for (let z = 0; z < 2 * R + 2; z++) {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    if (d > R || d < R - 1.5) continue;
    const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
    const door = Math.abs(a - Math.PI / 2) < 0.12 && y < 11, win = Math.abs(a - 1.0) < 0.08 && y > 8 && y < 14;
    g.set(x, y, z, door ? DW[2] : win ? null : y === H - 1 ? GR[2] : y % 6 === 0 ? CR[2] : CR[3]);
    if (win) g.lamp(x, y, z, "#ffc070");
  }
  return g;
};
/** hemispherical dome (scale 2), panels with seams, an open slit facing +z from the top down to the base */
export const obsDome = () => {
  const R = 23, g = new VoxelGrid(2 * R + 2, R + 2, 2 * R + 2), c = R + 1;
  for (let y = 0; y <= R; y++) for (let x = 0; x < 2 * R + 2; x++) for (let z = 0; z < 2 * R + 2; z++) {
    const d = Math.hypot(x + 0.5 - c, y, z + 0.5 - c);
    if (d > R || d < R - 1.6) continue;
    if (Math.abs(x + 0.5 - c) < 3.2 && z > c) continue;                                                // the slit
    const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
    g.set(x, y, z, Math.abs(Math.sin(a * 6)) < 0.08 || y % 7 === 0 ? GR[2] : y > R * 0.7 ? GR[4] : GR[3]);
  }
  return g;
};
/** the telescope tube (scale 1): dark tube along +z with a brass ring, on a short pier; pivot at the pier top */
export const telescope = () => {
  const g = new VoxelGrid(12, 12, 50), c = 6;
  for (let z = 0; z < 50; z++) for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) {
    const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
    if (d > 4.6 || (d < 3 && z > 46)) continue;
    g.set(x, y, z, z % 16 === 3 ? RAMPS.ochre[3] : d > 3.6 && y > c ? GR[2] : GR[1]);
  }
  return g;
};
/** a rounded hill (scale 2): grassy moss top, rocky sides, flat top of radius `flat` voxels */
export const hill = (R = 60, h = 22, flat = 26, seed = 4) => {
  const g = new VoxelGrid(2 * R, h, 2 * R);
  for (let x = 0; x < 2 * R; x++) for (let z = 0; z < 2 * R; z++) {
    const d = Math.hypot(x + 0.5 - R, z + 0.5 - R);
    const t = d < flat ? 1 : Math.max(0, 1 - (d - flat) / (R - flat));
    const top = Math.round(h * (t * t * (3 - 2 * t)) * (0.94 + 0.06 * hash(Math.floor(x / 3) + seed, Math.floor(z / 3))));
    for (let y = 0; y < top; y++) g.set(x, y, z, y === top - 1 ? (hash(x >> 1, z >> 1) < 0.3 ? RAMPS.moss[1] : RAMPS.moss[2]) : hash(x, y + z) < 0.5 ? ST[1] : ST[2]);
  }
  return g;
};

// ---------------------------------------------------------------- the debate room (scale 1)
/** back wall: plaster with a dark chalkboard (an orbit sketch: ellipse + sun dot + a little rock, no text) */
export const boardWall = () => {
  const w = 90, h = 50, g = new VoxelGrid(w, h, 2);
  g.box(0, 0, 0, w, h, 1, (x, y) => (y < 10 ? DW[2] : y === 10 ? DW[1] : (x * 7 + y * 3) % 23 === 0 ? CR[2] : CR[3]));
  const bx0 = 18, bx1 = 72, by0 = 18, by1 = 44;
  for (let x = bx0; x < bx1; x++) for (let y = by0; y < by1; y++) {
    const edge = x === bx0 || x === bx1 - 1 || y === by0 || y === by1 - 1;
    const u = (x - 45) / 20, v = (y - 31) / 9, ell = Math.abs(u * u + v * v - 1) < 0.09;
    const sun = Math.hypot(x - 41, y - 31) < 2.2, rock = Math.hypot(x - 63, y - 33) < 1.2;
    g.set(x, y, 1, edge ? WD[2] : sun ? RAMPS.ochre[3] : ell || rock ? WH[2] : (x + y) % 9 === 0 ? SL[1] : SL[0]);
  }
  return g;
};
/** a plain wooden table, top at y 9 (0.8 m) */
export const table = (w = 36, d = 18) => {
  const g = new VoxelGrid(w, 10, d);
  g.box(0, 8, 0, w, 10, d, (x, y) => (y === 9 ? (x % 6 === 0 ? WD[2] : WD[3]) : WD[1]));
  for (const [x, z] of [[1, 1], [w - 3, 1], [1, d - 3], [w - 3, d - 3]]) g.box(x, 0, z, x + 2, 8, z + 2, WD[1]);
  return g;
};
/** a lumpy space rock: stony (dark grey-brown, a few bright flecks) or icy (white-blue, a dusty crust) */
export const spaceRock = (seed = 1, icy = false, R = 6) => {
  const n = 2 * R + 2, g = new VoxelGrid(n, n, n), c = R + 1;
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) {
    const dx = x + 0.5 - c, dy = (y + 0.5 - c) * 1.15, dz = z + 0.5 - c, d = Math.hypot(dx, dy, dz);
    const bump = (hash(seed + Math.floor(x / 2) * 0.4, Math.floor(y / 2) * 0.6 + Math.floor(z / 2) * 0.3) - 0.5) * 2.2;
    if (d > R + bump * 0.6) continue;
    const k = hash(x * 0.9 + seed, y + z * 0.7);
    g.set(x, y, z, icy ? (k < 0.25 ? SL[3] : k < 0.85 ? WH[3] : ST[2]) : k < 0.05 ? WH[2] : k < 0.5 ? ST[1] : PE[2]);
  }
  return g;
};
