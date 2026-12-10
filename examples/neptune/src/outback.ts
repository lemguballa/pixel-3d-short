// Western Australian wheat belt, 1932: our own voxel kit for "The Emu War" (locked look: baked AO, our palette).
// Weatherboard farmhouse with a corrugated-iron roof and verandah, corrugated water tank on a stand, windpump
// (tower + separate fan to spin), post-and-wire fence, salmon gum (place at scale 2), voxel wheat patch, 1930s army
// truck (separate wheels not needed: the body bounces as one), Lewis gun (place at scale 0.5), ammunition crate,
// ridge tent, camp table + stool, report papers, a medal (place at scale ~0.06), a parliament desk top.
// Every builder returns a VoxelGrid with its FRONT facing +z; grid unit = VOX (0.09 m) unless noted.
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const CR = RAMPS.cream, GR = RAMPS.grey, DW = RAMPS.dwood, WD = RAMPS.wood, BR = RAMPS.brick, KH = RAMPS.khaki, EA = RAMPS.earth;
const WH = RAMPS.wheat, GU = RAMPS.gum, BK = RAMPS.bark, ST = RAMPS.stone, K = RAMPS.ink;

/** corrugated iron colour: stripes along `u`, a few rust spots (<= 5 %) */
const tin = (u: number, a: number, b: number, seed = 1) => (hash(seed + Math.floor(u / 2) * 0.7, Math.floor(a / 2) + b * 0.3) < 0.02 ? BR[3] : u % 2 ? GR[3] : GR[4]);

// ---------------------------------------------------------------- farmhouse
/** weatherboard farmhouse: white-painted boards, sash windows, front door, verandah on three sides (posts, boards,
 *  skillion iron roof), hipped corrugated-iron main roof, brick chimney. ~8 x 6.5 m footprint without the verandah. */
export const farmhouse = (seed = 1) => {
  const w = 88, d = 70, H = 30, V = 18, g = new VoxelGrid(w + 2 * V, H + 30, d + V + 4);
  const x0 = V, x1 = V + w, z0 = 2, z1 = 2 + d;
  // stumps + floor
  g.box(x0, 0, z0, x1, 3, z1, (x, y, z) => ((x - x0) % 12 < 2 && (z - z0) % 12 < 2 ? WD[1] : null));
  g.box(x0, 3, z0, x1, 4, z1, WD[2]);
  // walls: horizontal weatherboards (a darker shadow line under every board), white corner boards
  g.box(x0, 4, z0, x1, H, z1, (x, y, z) => {
    if (x > x0 && x < x1 - 1 && z > z0 && z < z1 - 1) return null;
    const corner = (x <= x0 + 1 || x >= x1 - 2) && (z <= z0 + 1 || z >= z1 - 2);
    if (corner) return CR[4];
    if ((y - 4) % 3 === 0) return CR[2];
    return hash(seed + x * 0.11 + z * 0.13, y * 0.3) < 0.04 ? CR[2] : CR[3];
  });
  // windows (sash, dark glass, white frame) and the front door
  const win = (cx: number, face: "f" | "l" | "r") => {
    for (let a = -5; a <= 5; a++) for (let y = 10; y <= 24; y++) {
      const frame = Math.abs(a) === 5 || y === 10 || y === 24 || y === 17;
      const c = frame ? RAMPS.white[3] : y > 17 ? RAMPS.slate[1] : RAMPS.slate[2];
      if (face === "f") g.set(cx + a, y, z1 - 1, c);
      else g.set(face === "l" ? x0 : x1 - 1, y, cx + a, c);
    }
    if (face === "f") for (let a = -6; a <= 6; a++) g.set(cx + a, 9, z1, RAMPS.white[2]);
  };
  const mid = Math.floor((x0 + x1) / 2);
  win(x0 + 18, "f"); win(x1 - 18, "f"); win(z0 + 22, "l"); win(z0 + 50, "l"); win(z0 + 22, "r"); win(z0 + 50, "r");
  g.box(mid - 5, 4, z1 - 1, mid + 5, 26, z1, (x, y) => (Math.abs(x - mid) === 5 || y === 25 ? RAMPS.white[3] : y === 15 && x === mid + 3 ? RAMPS.ochre[3] : (x - mid + 5) % 3 === 0 ? WD[2] : WD[3]));
  // verandah: front + sides, boards, posts, skillion roof sloping outward
  const vz1 = z1 + V;
  for (let x = 0; x < w + 2 * V; x++) for (let z = z0; z < vz1; z++) {
    const inside = x >= x0 && x < x1 && z < z1;
    if (inside) continue;
    g.set(x, 2, z, (x + (z >> 1)) % 6 === 0 ? WD[1] : WD[2]);
  }
  const post = (x: number, z: number) => { g.box(x, 3, z, x + 2, H + 1, z + 2, RAMPS.white[2]); };
  for (let x = 0; x <= w + 2 * V - 2; x += 22) post(Math.min(x, w + 2 * V - 2), vz1 - 2);
  for (let z = z0; z < vz1 - 2; z += 22) { post(0, z); post(w + 2 * V - 2, z); }
  for (let x = 0; x < w + 2 * V; x++) for (let z = z0 - 1; z < vz1 + 1; z++) {
    const inside = x >= x0 - 1 && x <= x1 && z < z1;
    if (inside) continue;
    const out = Math.min(x, w + 2 * V - 1 - x, vz1 - z);                    // distance to the verandah's outer edge
    const y = H + 1 + Math.min(4, Math.floor(Math.max(0, out) / 4));
    const u = x < x0 || x >= x1 ? z : x;
    g.set(x, y, z, tin(u, y, 0, seed));
  }
  // hipped main roof, corrugations running down the slope
  for (let k = 0; ; k++) {
    const rx0 = x0 - 2 + k, rx1 = x1 + 2 - k, rz0 = z0 - 2 + k, rz1 = z1 + 2 - k;
    if (rz1 - rz0 < 2) break;
    const y = H + 1 + Math.floor(k * 0.75) + 4;
    for (let x = rx0; x < rx1; x++) for (let z = rz0; z < rz1; z++) {
      const edge = x === rx0 || x === rx1 - 1 || z === rz0 || z === rz1 - 1;
      if (!edge) continue;
      const alongX = z === rz0 || z === rz1 - 1;
      g.set(x, y, z, tin(alongX ? x : z, k, 1, seed + 3));
      g.set(x, y - 1, z, GR[2]);
    }
  }
  g.box(x0, H, z0, x1, H + 5, z1, (x, y, z) => (x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1 ? GR[2] : null));
  // chimney (brick) on the left
  g.box(x0 + 10, H, z0 + 20, x0 + 16, H + 26, z0 + 26, (x, y) => ((y + (x % 2)) % 3 === 0 ? BR[1] : BR[2]));
  g.box(x0 + 9, H + 26, z0 + 19, x0 + 17, H + 28, z0 + 27, BR[1]);
  // front steps
  g.box(mid - 7, 0, vz1, mid + 7, 1, vz1 + 3, WD[2]); g.box(mid - 7, 1, vz1, mid + 7, 2, vz1 + 1, WD[3]);
  return g;
};

// ---------------------------------------------------------------- water tank on a stand
export const waterTank = (seed = 2) => {
  const R = 13, Hs = 14, Ht = 22, g = new VoxelGrid(2 * R + 2, Hs + Ht + 6, 2 * R + 2), c = R + 0.5;
  for (const [x, z] of [[3, 3], [2 * R - 3, 3], [3, 2 * R - 3], [2 * R - 3, 2 * R - 3]]) g.box(x, 0, z, x + 2, Hs, z + 2, WD[2]);
  g.box(1, Hs - 1, 1, 2 * R + 1, Hs, 2 * R + 1, WD[1]);
  for (let y = Hs; y < Hs + Ht + 5; y++) for (let x = 0; x < 2 * R + 2; x++) for (let z = 0; z < 2 * R + 2; z++) {
    const r = Math.hypot(x - c, z - c);
    if (y < Hs + Ht) { if (r <= R && r > R - 1.6) g.set(x, y, z, (y - Hs) % 2 ? GR[3] : GR[4]); else if (r <= R && y === Hs) g.set(x, y, z, GR[2]); }
    else { const k = y - Hs - Ht; if (r <= R - k * 2.6 && r > R - k * 2.6 - 2) g.set(x, y, z, k % 2 ? GR[3] : GR[4]); }
  }
  for (let y = Hs + 2; y < Hs + Ht; y += 1) if (hash(seed, y) < 0.3) g.set(Math.round(c + R - 0.5), y, Math.round(c), BR[2]);
  return g;
};

// ---------------------------------------------------------------- windpump
/** lattice tower (2-voxel members) with a platform and tail vane; the fan is separate (`windFan`) so it can spin.
 *  Fan hub at (tower top) = grid x center, y = h - 4, z = center + 5 */
export const windTower = () => {
  const h = 92, b = 20, Z = 12, g = new VoxelGrid(b + 2, h + 8, b + Z + 8);
  const leg = (sx: number, sz: number) => {
    for (let y = 0; y < h; y++) { const k = (1 - y / h) * (b / 2 - 2); const x = Math.round(b / 2 + sx * k), z = Z + Math.round(b / 2 + sz * k); g.box(x, y, z, x + 2, y + 1, z + 2, GR[2]); }
  };
  leg(-1, -1); leg(1, -1); leg(-1, 1); leg(1, 1);
  for (let y = 10; y < h - 6; y += 16) { const k = Math.round((1 - y / h) * (b / 2 - 2)); for (let a = -k; a <= k + 1; a++) { g.set(b / 2 + a, y, Z + b / 2 - k, GR[1]); g.set(b / 2 + a, y, Z + b / 2 + k + 1, GR[1]); g.set(b / 2 - k, y, Z + b / 2 + a, GR[1]); g.set(b / 2 + k + 1, y, Z + b / 2 + a, GR[1]); } }
  g.box(b / 2 - 3, h, Z + b / 2 - 3, b / 2 + 4, h + 2, Z + b / 2 + 4, GR[2]);    // head
  g.box(b / 2, h + 1, Z + b / 2 - 12, b / 2 + 1, h + 3, Z + b / 2 + 2, GR[3]);   // tail boom (back, -z)
  g.box(b / 2, h - 2, Z + b / 2 - 18, b / 2 + 1, h + 7, Z + b / 2 - 12, GR[4]);  // tail vane
  g.box(b / 2, h + 1, Z + b / 2 + 3, b / 2 + 1, h + 3, Z + b / 2 + 7, GR[2]);    // shaft to the fan
  return g;
};
/** fan hub position relative to the tower object's origin (metres, before any extra scale) */
export const WIND_HUB = { x: (10.5 - 11) * 0.09, y: 94 * 0.09, z: (12 + 10 + 7.5 - 20) * 0.09 };
/** the fan: 18 sail blades on a ring, in the x/y plane, centre at the grid centre */
export const windFan = () => {
  const R = 16, g = new VoxelGrid(2 * R + 1, 2 * R + 1, 2);
  for (let x = 0; x <= 2 * R; x++) for (let y = 0; y <= 2 * R; y++) {
    const dx = x - R, dy = y - R, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (r > R + 0.3) continue;
    if (r < 2) { g.set(x, y, 1, GR[1]); continue; }
    const blade = ((a / (Math.PI * 2)) * 18 + 18) % 1 < 0.45;
    if (r > 6 && blade) g.set(x, y, 0, r > R - 2 ? GR[3] : GR[4]);
    if (Math.abs(r - 10) < 0.6 || Math.abs(r - R) < 0.6) g.set(x, y, 1, GR[2]);
  }
  return g;
};

// ---------------------------------------------------------------- fence
/** post-and-wire fence along x: split timber posts every 30 voxels, two wires, len voxels long */
export const wireFence = (len: number, seed = 1) => {
  const g = new VoxelGrid(len, 14, 2);
  for (let x = 0; x < len; x += 30) g.box(x, 0, 0, x + 2, 12 + Math.floor(hash(seed, x) * 2), 2, (xx, y) => (y % 5 === 0 ? WD[1] : WD[2]));
  for (let x = 0; x < len; x++) { g.set(x, 5, 1, GR[2]); g.set(x, 10, 1, GR[2]); }
  return g;
};

// ---------------------------------------------------------------- salmon gum
/** smooth salmon-pink trunk forking into 3-4 limbs, open olive-grey crown in clumps. Place at scale 2 (~8 m). */
export const gumTree = (seed: number) => {
  const W = 44, Hh = 50, g = new VoxelGrid(W, Hh, W), c = W / 2;
  const limb = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 2);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t, rr = r * (1 - 0.4 * t);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b <= rr * rr) g.set(Math.round(x + a), Math.round(y), Math.round(z + b), (a + b + Math.round(y)) % 5 === 0 ? BK[1] : a < 0 ? BK[3] : BK[2]);
    }
  };
  const fork = 14 + Math.floor(hash(seed, 1) * 6);
  limb(c, 0, c, c + 1, fork, c, 1.9);
  const tips: [number, number, number][] = [];
  const n = 3 + Math.floor(hash(seed, 2) * 2);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + hash(seed, 3 + k), r = 7 + hash(seed, 9 + k) * 8, y = fork + 14 + hash(seed, 15 + k) * 14;
    const tx = c + Math.cos(a) * r, tz = c + Math.sin(a) * r;
    limb(c + 1, fork, c, tx, y, tz, 1.2); tips.push([tx, y, tz]);
  }
  for (const [tx, ty, tz] of tips) for (let q = 0; q < 5; q++) {
    const cx = tx + (hash(seed + q, tx) - 0.5) * 10, cy = ty + 1 + hash(seed + q, ty) * 5, cz = tz + (hash(seed + q, tz) - 0.5) * 10, r = 3.5 + hash(seed, q + tx) * 2.5;
    for (let x = Math.floor(cx - r); x <= cx + r; x++) for (let y = Math.floor(cy - r * 0.6); y <= cy + r * 0.6; y++) for (let z = Math.floor(cz - r); z <= cz + r; z++) {
      const d = Math.hypot((x - cx) / r, (y - cy) / (r * 0.6), (z - cz) / r);
      if (d > 1 || hash(x * 0.7 + seed, y * 1.3 + z * 0.3) < 0.28) continue;    // open, airy crown
      g.set(x, y, z, y > cy + 0.5 ? (hash(x, z + y) < 0.3 ? GU[4] : GU[3]) : hash(x + y, z) < 0.4 ? GU[1] : GU[2]);
    }
  }
  return g;
};

// ---------------------------------------------------------------- wheat
/** a patch of standing wheat, w x d voxels: stalk columns 8-11 voxels (0.7-1 m) tall, gold heads on top, ragged edges,
 *  a few gaps. `trampled` (0..1) flattens a share of columns (emus have been through). */
export const wheatPatch = (w: number, d: number, seed: number, trampled = 0) => {
  const g = new VoxelGrid(w, 12, d);
  for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
    const edge = Math.min(x, z, w - 1 - x, d - 1 - z);
    if (edge < 2 && hash(x * 0.9 + seed, z * 0.7) < 0.5) continue;
    const clump = hash(Math.floor(x / 3) + seed, Math.floor(z / 3));
    if (clump < 0.04) continue;
    let h = 8 + Math.floor(hash(x * 1.3 + seed, z * 0.9) * 3.2);
    if (trampled > 0 && hash(Math.floor(x / 4) + seed * 3, Math.floor(z / 4)) < trampled) h = 2 + Math.floor(hash(x, z + seed) * 2);
    for (let y = 0; y < h; y++) g.set(x, y, z, y >= h - 2 ? (hash(x + y, z * 1.7 + seed) < 0.35 ? WH[4] : WH[3]) : y < 3 ? WH[1] : WH[2]);
  }
  return g;
};

// ---------------------------------------------------------------- the army truck
/** 1930s army truck: long bonnet, open cab with a canvas roof, flat tray with low drop sides; khaki paint, black
 *  mudguards, spoked wheels. Front = +x (drives toward +x). 62 x 26 x 24 voxels (5.6 x 2.3 x 2.2 m). Tray floor at y 10,
 *  gun post at tray centre x 44, top at y 22. */
export const armyTruck = (gunPost = false) => {
  const L = 62, Wd = 24, g = new VoxelGrid(L, 28, Wd);
  const P = KH, zc = Wd / 2;
  const wheel = (cx: number, z0: number) => {
    for (let x = cx - 5; x <= cx + 5; x++) for (let y = 0; y <= 10; y++) {
      const r = Math.hypot(x - cx, y - 5);
      if (r > 5.2) continue;
      const tyre = r > 3.6, spoke = !tyre && (Math.abs(x - cx) < 0.6 || Math.abs(y - 5) < 0.6 || r < 1.2);
      for (let z = z0; z < z0 + 3; z++) g.set(x, y, z, tyre ? K[1] : spoke ? P[1] : z === z0 || z === z0 + 2 ? K[2] : P[0]);
    }
  };
  for (const cx of [10, 44, 52]) { wheel(cx, 0); wheel(cx, Wd - 3); }
  g.box(2, 5, 4, L - 2, 7, Wd - 4, K[1]);                                       // chassis
  // mudguards: front curved, rear flat over the duals
  for (let x = 4; x <= 16; x++) { const y = 10 + Math.round(Math.sqrt(Math.max(0, 36 - (x - 10) ** 2)) * 0.5); for (const z0 of [0, Wd - 3]) g.box(x, y, z0, x + 1, y + 1, z0 + 3, K[1]); }
  for (const z0 of [0, Wd - 3]) g.box(38, 11, z0, 59, 12, z0 + 3, K[1]);
  for (const z0 of [0, Wd - 4]) g.box(16, 8, z0, 22, 9, z0 + 4, K[1]);         // running boards
  // bonnet + radiator
  g.box(2, 7, 5, 16, 15, Wd - 5, (x, y, z) => (y === 14 ? P[3] : z === 5 || z === Wd - 6 ? P[1] : (x % 3 === 0 && y > 9 && y < 13) ? P[1] : P[2]));
  g.box(0, 7, 5, 2, 16, Wd - 5, (x, y, z) => (y === 15 || z === 5 || z === Wd - 6 ? GR[3] : (z % 2 ? K[1] : GR[1])));
  for (const z of [3, Wd - 5]) g.box(0, 13, z, 2, 15, z + 2, RAMPS.white[2]);  // headlamps
  // cab: scuttle, open sides, canvas roof on posts, windscreen frame
  g.box(16, 7, 3, 25, 13, Wd - 3, P[2]);
  g.box(16, 13, 4, 17, 20, Wd - 4, (x, y, z) => (z === 4 || z === Wd - 5 || y === 19 ? P[1] : null));   // windscreen frame (glass absent)
  g.box(22, 13, 4, 25, 16, Wd - 4, P[1]);                                       // seat back
  for (const [x, z] of [[16, 3], [16, Wd - 4], [25, 3], [25, Wd - 4]]) g.box(x, 13, z, x + 1, 23, z + 1, P[1]);
  g.box(15, 23, 2, 27, 24, Wd - 2, (x) => (x % 3 === 0 ? KH[2] : KH[3]));      // canvas roof
  // tray with low drop sides
  g.box(26, 8, 2, L, 10, Wd - 2, (x) => (x % 4 === 0 ? WD[1] : WD[2]));
  g.box(26, 10, 2, L, 13, 3, P[2]); g.box(26, 10, Wd - 3, L, 13, Wd - 2, P[2]); g.box(L - 1, 10, 2, L, 13, Wd - 2, P[2]);
  g.box(26, 12, 2, L, 13, 3, P[3]); g.box(26, 12, Wd - 3, L, 13, Wd - 2, P[3]);
  if (gunPost) { g.box(43, 10, zc - 1, 45, 21, zc + 1, GR[1]); g.box(42, 10, zc - 2, 46, 11, zc + 2, GR[1]); }
  return g;
};

// ---------------------------------------------------------------- Lewis gun (place at scale 0.5: 1 voxel = 4.5 cm)
/** air-cooled machine gun on a bipod: wooden butt, receiver, flat pan magazine on top, fat cooling shroud, muzzle.
 *  Points along +x. 30 voxels long (1.35 m at scale 0.5); the bipod reaches 9 voxels below the barrel. */
export const lewisGun = (bipod = true) => {
  const g = new VoxelGrid(31, 18, 12), z0 = 6, y0 = 9;
  // butt
  for (let x = 0; x < 8; x++) { const hh = 2 + Math.round((8 - x) * 0.25); g.box(x, y0 - hh, z0 - 1, x + 1, y0 + 1, z0 + 1, x < 1 ? WD[1] : WD[3]); }
  g.box(8, y0 - 3, z0 - 1, 13, y0 + 2, z0 + 1, GR[1]);                          // receiver
  g.box(10, y0 - 4, z0 - 1, 11, y0 - 3, z0, GR[1]);                             // grip
  g.box(9, y0 - 6, z0 - 1, 10, y0 - 3, z0 + 1, WD[2]);
  for (let x = 6; x <= 16; x++) for (let z = 0; z <= 11; z++) { const r = Math.hypot(x - 11, z - 5.5); if (r <= 5.4) g.set(x, y0 + 2, z, r < 1.5 ? GR[2] : (Math.atan2(z - 5.5, x - 11) * 6 / Math.PI + 12) % 2 < 1 ? K[2] : GR[1]); }  // pan magazine
  for (let x = 13; x < 27; x++) for (let y = y0 - 2; y <= y0 + 2; y++) for (let z = z0 - 2; z <= z0 + 2; z++) {
    const r = Math.hypot(y - y0, z - z0); if (r <= 2.3) g.set(x, y, z, x % 3 === 0 ? K[2] : r > 1.6 ? GR[1] : K[2]);   // cooling shroud
  }
  g.box(27, y0, z0, 31, y0 + 1, z0 + 1, K[1]);                                  // muzzle
  if (bipod) for (const s of [-1, 1]) for (let k = 0; k < 9; k++) g.set(24 + Math.round(k * 0.15), y0 - 2 - k, z0 + s * (1 + Math.round(k * 0.4)), GR[1]);
  return g;
};

// ---------------------------------------------------------------- camp + small props
export const ammoCrate = (seed = 1) => {
  const g = new VoxelGrid(12, 7, 8);
  g.box(0, 0, 0, 12, 7, 8, (x, y, z) => (x === 0 || x === 11 || y === 6 || (y === 0) ? WD[2] : (y % 3 === 0 ? WD[2] : hash(seed + x, z) < 0.08 ? WD[2] : WD[3])));
  for (const x of [0, 11]) g.box(x, 3, 3, x + 1, 4, 5, K[1]);                   // rope handles
  g.box(3, 2, 7, 9, 4, 8, KH[1]);                                               // stencil patch (no letters)
  return g;
};
/** ridge tent: canvas, a dark open flap at the front */
export const ridgeTent = () => {
  const w = 30, d = 40, h = 24, g = new VoxelGrid(w, h + 2, d);
  for (let y = 0; y < h; y++) {
    const half = Math.round((w / 2) * (1 - y / h));
    for (let z = 0; z < d; z++) for (const s of [-1, 1]) for (let k = half - 1; k <= half; k++) {
      const x = Math.round(w / 2 + s * k) - (s > 0 ? 1 : 0);
      g.set(x, y, z, z % 10 === 0 ? KH[2] : (y % 4 === 0 ? KH[3] : KH[4]));
    }
  }
  for (let y = 0; y < h; y++) { const half = Math.round((w / 2) * (1 - y / h)); for (let x = w / 2 - half; x < w / 2 + half; x++) { g.set(x, y, d - 1, y < h * 0.65 && Math.abs(x - w / 2) < half * 0.6 ? K[1] : KH[3]); g.set(x, y, 0, KH[3]); } }
  for (const z of [-1, d]) g.box(w / 2 - 1, 0, Math.max(0, Math.min(d - 1, z)), w / 2 + 1, h + 2, Math.max(1, Math.min(d, z + 1)), WD[2]);
  return g;
};
export const campTable = () => {
  const g = new VoxelGrid(16, 9, 10);
  g.box(0, 8, 0, 16, 9, 10, (x) => (x % 4 === 0 ? WD[2] : WD[3]));
  for (const [x, z] of [[1, 1], [14, 1], [1, 8], [14, 8]]) g.box(x, 0, z, x + 1, 8, z + 1, WD[1]);
  return g;
};
export const campStool = () => {
  const g = new VoxelGrid(6, 5, 6);
  g.box(0, 4, 0, 6, 5, 6, KH[2]);
  for (let y = 0; y < 4; y++) { g.set(y + 1, y, 1, WD[1]); g.set(4 - y, y, 1, WD[1]); g.set(y + 1, y, 4, WD[1]); g.set(4 - y, y, 4, WD[1]); }
  return g;
};
/** a sheet of report paper with ruled tally strokes (no letters), flat; 7 x 1 x 9 voxels */
export const report = () => {
  const g = new VoxelGrid(7, 1, 9);
  g.box(0, 0, 0, 7, 1, 9, (x, y, z) => (z % 2 === 1 && x > 0 && x < 6 && hash(x, z) < 0.7 ? K[2] : RAMPS.white[3]));
  return g;
};
/** a campaign medal: bronze disc on a striped ribbon, standing flat (lying on a desk: rotate). 9 x 18 x 2.
 *  Place at scale ~0.05 (disc ~3.6 cm). */
export const medal = () => {
  const g = new VoxelGrid(10, 19, 2), O = RAMPS.ochre;
  for (let x = 0; x < 10; x++) for (let y = 0; y < 8; y++) { const r = Math.hypot(x - 4.5, y - 4); if (r <= 4.3) g.set(x, y, 1, r > 3.4 ? O[2] : (x + y) % 5 === 0 ? O[4] : O[3]); if (r <= 2.2) g.set(x, y, 0, O[3]); }
  g.box(4, 8, 1, 6, 10, 2, O[2]);
  g.box(1, 10, 1, 9, 19, 2, (x) => (x < 3 ? RAMPS.red[2] : x < 5 ? RAMPS.white[3] : x < 7 ? RAMPS.blue[2] : RAMPS.red[2]));
  return g;
};
/** parliament desk top: dark timber with a green leather inlay, a pen tray, papers. 60 x 12 x 34 */
export const pDesk = () => {
  const g = new VoxelGrid(60, 12, 34), G = RAMPS.pine;
  g.box(0, 0, 0, 60, 11, 34, (x, y, z) => (y === 10 ? (x > 3 && x < 56 && z > 3 && z < 30 ? (hash(x * 0.3, z * 0.4) < 0.1 ? G[0] : G[1]) : RAMPS.mahog[3]) : (y % 5 === 0 ? RAMPS.mahog[1] : RAMPS.mahog[2])));
  g.box(40, 11, 6, 52, 12, 10, RAMPS.mahog[3]);                                 // pen tray
  g.box(8, 11, 8, 22, 12, 26, (x, y, z) => (z % 3 === 0 && x > 9 && x < 20 && hash(x, z) < 0.75 ? RAMPS.white[1] : RAMPS.white[3]));   // papers
  return g;
};
