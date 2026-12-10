// Abbottabad 2011 voxel kit (Operation Neptune Spear), first used by "Neptune Spear" (2026-12-04). Our own builders in the
// locked look (baked AO, our palette; research in projects/neptune-short/ASSETS.md):
//  the compound (scale 2: 0.18 m voxels): compoundWall (grey cement render, rain streaks, a darker plinth; 3.7-5.5 m),
//    wallGate (a steel double gate in a wall), mainHouse (three storeys, flat roofs, small opaque windows, the third floor
//    set back behind a 2.1 m privacy wall on its terrace), guestHouse (one storey), trashPit (0.09: a brick ring, ash,
//    embers), wire(lenM) (FINE 0.045 m: barbed wire on posts along a wall top);
//  the town (scale 2): townHouse (flat-roofed 1-2 storey house, parapet, a black water tank, some with a satellite dish,
//    lit windows), pole (a concrete utility pole, 0.09);
//  the raid: stealthHawk (scale 2: the modified MH-60: faceted nose and flat panels, a hub cover on the tail rotor,
//    dark grey; front +z) + hawkRotor (scale 2, spin about y at HAWK.MAST) + hawkTail (scale 2, spin about x at HAWK.TAIL);
//    stairFlight (0.09: concrete stairs), drive (fine: a hard drive), dufflebag (fine), deskModern, chairModern;
//  the hunt: confTable (a long conference table), screenWall (a dark wall with a glowing screen), mapRelief (a relief map
//    block on a table: mountains, valleys, fine 0.045 m), corkboard frame;
//  the sea: carrier (a Nimitz-class silhouette, place at scale 8), ridge (a pine ridge heightfield, scale 8).
// Every builder returns a VoxelGrid with its FRONT facing +z; grid unit = VOX (0.09 m) unless it says "scale 2" or sets
// `scale` (fine pieces).
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const CO = RAMPS.concrete, NM = RAMPS.namako, ST = RAMPS.steel, SL = RAMPS.slate, K = RAMPS.ink, GR = RAMPS.grey;
const PL = RAMPS.plaster, RO = RAMPS.rose, MU = RAMPS.mustard, BR = RAMPS.brick, PE = RAMPS.peat, KM = RAMPS.kmatsu;
const WD = RAMPS.wood, DW = RAMPS.dwood, CR = RAMPS.cream, WH = RAMPS.white, SV = RAMPS.silver, FI = RAMPS.fire;
const KH = RAMPS.khaki, OL = RAMPS.olive, MA = RAMPS.mahog;

/** clustered noise in 0..1 (3+ voxel clusters: no per-voxel shimmer at a distance) */
const cl = (x: number, y: number, seed: number, s = 3) => hash(Math.floor(x / s) * 0.37 + seed, Math.floor(y / s) * 0.53 + seed * 0.1);

// ---------------------------------------------------------------- the compound (scale 2)
/** render colour of a cement wall: base + clustered patches + rain streaks below the top + a darker plinth */
const render = (x: number, y: number, h: number, seed: number, R = CO) => {
  if (y < 2) return R[1];
  const streak = hash(Math.floor(x / 2) * 0.71 + seed, 7) < 0.12 && y > h - 6;
  if (streak) return R[2];
  const n = cl(x, y, seed, 2);
  return n < 0.05 ? R[2] : n > 0.8 ? R[4] : R[3];
};

/** a compound wall along x: len x 2 (thick) x h voxels at scale 2 (h 21 = 3.8 m, 30 = 5.4 m) */
export const compoundWall = (len: number, h = 24, seed = 1) => {
  const g = new VoxelGrid(len, h + 1, 2);
  g.box(0, 0, 0, len, h, 2, (x, y) => render(x, y, h, seed));
  g.box(0, h, 0, len, h + 1, 2, (x) => (cl(x, 0, seed + 3) < 0.15 ? CO[2] : CO[3]));   // coping
  return g;
};

/** a wall with a steel double gate (gw wide, 17 high) at its centre; open = an empty passage (the gate leaves swung away) */
export const wallGate = (len: number, h = 24, gw = 16, seed = 2, open = false) => {
  const g = compoundWall(len, h, seed), x0 = Math.floor((len - gw) / 2);
  g.box(x0, 0, 0, x0 + gw, 17, 2, null);
  if (!open) g.box(x0, 0, 1, x0 + gw, 17, 2, (x, y) => (y === 16 || x === x0 || x === x0 + gw - 1 || x === x0 + gw / 2 ? NM[1] : y % 4 === 0 ? NM[2] : NM[3]));
  g.box(x0 - 1, 17, 0, x0 + gw + 1, 18, 2, CO[2]);
  return g;
};

/** barbed wire for a wall top, lenM metres long. FINE (0.045 m voxels): posts every 2 m leaning out (+z), 3 strands with barbs */
export const wire = (lenM: number, seed = 3) => {
  const n = Math.round(lenM / 0.045), g = new VoxelGrid(n, 15, 6); g.scale = 0.5;
  const W1 = ST[1], W2 = ST[2];
  for (let x = 2; x < n; x += 44) for (let y = 0; y < 15; y++) g.set(x, y, Math.min(5, Math.floor(y / 3)), K[2]);
  for (const [y, z] of [[5, 1], [9, 3], [13, 4]]) for (let x = 0; x < n; x++) {
    g.set(x, y + ((x + seed) % 9 === 0 ? 1 : 0), z, (x >> 2) % 2 ? W1 : W2);
    if ((x + y) % 6 === 0) { g.set(x, y + 1, z, W2); g.set(x, y - 1, z, W1); }
  }
  return g;
};

/** a small opaque window (frosted / tinted glass in a steel frame) cut into the front (+z, at depth z) of a grid */
const windowAt = (g: VoxelGrid, x0: number, y0: number, w: number, h: number, z: number, lit = false, dz = 1) => {
  for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) {
    const edge = x === x0 - 1 || x === x0 + w || y === y0 - 1 || y === y0 + h;
    if (edge) { g.set(x, y, z, y === y0 - 1 ? CO[4] : NM[2]); continue; }
    g.set(x, y, z, null); g.set(x, y, z - dz, null);
    if (lit) g.lamp(x, y, z - dz, "#ffc884"); else g.set(x, y, z - dz, (x + y) % 5 === 0 ? SL[2] : SL[1]);
  }
};

/** the same window on an x face (east if x = w - 1: glass recessed toward -x) */
const windowX = (g: VoxelGrid, x: number, z0: number, y0: number, w: number, h: number, dx = -1) => {
  for (let y = y0 - 1; y <= y0 + h; y++) for (let z = z0 - 1; z <= z0 + w; z++) {
    const edge = z === z0 - 1 || z === z0 + w || y === y0 - 1 || y === y0 + h;
    if (edge) { g.set(x, y, z, y === y0 - 1 ? CO[4] : NM[2]); continue; }
    g.set(x, y, z, null); g.set(x + dx, y, z, (z + y) % 5 === 0 ? SL[2] : SL[1]);
  }
};

/** the main house: three storeys (17 voxels each = 3.06 m) of cement render on a flat plan, the third floor smaller and
 *  set back, a 2.1 m privacy wall round its terrace (+z side), small opaque windows, a steel door. W x D = 88 x 56
 *  (15.8 x 10.1 m) at scale 2. Returns the grid; THIRD = the third-floor front window (grid coords) */
export const HOUSE = { W: 88, D: 56, FL: 17, THIRD: { x: 65, y: 40, z: 16 }, DOOR: { x: 18, z: 56 } };
export const mainHouse = (seed = 5) => {
  const { W, D, FL } = HOUSE, g = new VoxelGrid(W, FL * 3 + 6, D);
  const wall = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s: number) =>
    g.box(x0, y0, z0, x1, y1, z1, (x, y, z) => render(x + z, y - y0, y1 - y0, s));
  wall(0, 0, 0, W, FL * 2, D, seed);                                                    // floors 1-2
  g.box(0, FL, 0, W, FL + 1, D, (x) => (x % 7 === 0 ? CO[2] : CO[2]));                 // floor band
  g.box(0, FL * 2, 0, W, FL * 2 + 1, D, CO[2]);                                         // 2nd-floor roof slab
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) if (x < 1 || x >= W - 1 || z < 1 || z >= D - 1) g.set(x, FL * 2 + 1, z, CO[3]); // parapet
  const t0 = 30, t1 = 66, tz0 = 6, tz1 = 34;                                            // the third floor (set back from +z)
  wall(t0, FL * 2 + 1, tz0, t1, FL * 3 + 1, tz1, seed + 1);
  g.box(t0 - 1, FL * 3 + 1, tz0 - 1, t1 + 1, FL * 3 + 2, tz1 + 1, CO[2]);              // roof slab
  for (let x = t0 - 1; x < t1 + 1; x++) { g.set(x, FL * 3 + 2, tz0 - 1, CO[3]); g.set(x, FL * 3 + 2, tz1, CO[3]); }
  // the privacy wall: 2.1 m (12 voxels) round the third-floor terrace in front
  for (let x = t0 - 8; x < t1 + 8; x++) for (let y = FL * 2 + 1; y < FL * 2 + 13; y++) g.set(x, y, 44, render(x, y - FL * 2, 12, seed + 2));
  for (const xx of [t0 - 8, t1 + 7]) for (let z = tz1; z < 45; z++) for (let y = FL * 2 + 1; y < FL * 2 + 13; y++) g.set(xx, y, z, render(z, y - FL * 2, 12, seed + 2));
  // a water tank on the top roof
  for (let y = FL * 3 + 2; y < FL * 3 + 7; y++) for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) if (Math.hypot(x - 2.5, z - 2.5) < 3.1) g.set(t1 - 10 + x, y, tz0 + 4 + z, y === FL * 3 + 6 ? NM[2] : NM[1]);
  // windows: small, opaque; few on the ground floor
  const front = D - 1;
  for (const x of [8, 34, 60, 76]) windowAt(g, x, FL + 6, 5, 7, front);
  for (const x of [40, 64]) windowAt(g, x, 6, 4, 5, front);
  windowAt(g, 40, FL * 2 + 6, 6, 7, tz1 - 1);
  windowX(g, t1 - 1, HOUSE.THIRD.z, HOUSE.THIRD.y, 6, 7);                                // THE third-floor window (east, dark)
  windowX(g, t0, 14, FL * 2 + 6, 5, 6, 1);
  windowAt(g, 52, FL * 2 + 6, 4, 6, tz1 - 1);
  for (const z of [12, 38]) for (const xx of [0, W - 1]) for (let y = FL + 6; y < FL + 13; y++) for (let dz = 0; dz < 4; dz++) g.set(xx, y, z + dz, xx ? SL[1] : SL[2]);
  // steel front door + a small porch slab
  const dx = HOUSE.DOOR.x;
  g.box(dx, 0, front - 1, dx + 7, 13, front + 1, null);
  g.box(dx, 0, front - 1, dx + 7, 13, front, (x, y) => (x === dx + 3 || y === 12 ? NM[1] : y % 3 === 0 ? NM[2] : NM[3]));
  g.box(dx - 1, 13, front, dx + 8, 14, front + 1, CO[4]);
  return g;
};

/** the guesthouse (the courier's house): one storey, flat roof with a parapet, a door and two windows. 56 x 34 at scale 2 */
export const guestHouse = (seed = 7) => {
  const W = 56, D = 34, H = 17, g = new VoxelGrid(W, H + 3, D);
  g.box(0, 0, 0, W, H, D, (x, y, z) => render(x + z, y, H, seed));
  g.box(0, H, 0, W, H + 1, D, CO[2]);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) if (x < 1 || x >= W - 1 || z < 1 || z >= D - 1) { g.set(x, H + 1, z, CO[3]); g.set(x, H + 2, z, CO[3]); }
  windowAt(g, 8, 6, 6, 6, D - 1); windowAt(g, 40, 6, 6, 6, D - 1);
  g.box(24, 0, D - 2, 31, 12, D, null);
  g.box(24, 0, D - 2, 31, 12, D - 1, (x, y) => (x === 27 || y === 11 ? NM[1] : NM[2]));
  return g;
};

/** a trash pit (0.09 m voxels): a ring of loose bricks round ash and a heap of half-burnt rubbish, embers glowing */
export const trashPit = (seed = 9) => {
  const g = new VoxelGrid(16, 5, 16);
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
    const d = Math.hypot(x - 7.5, z - 7.5);
    if (d > 7.6) continue;
    if (d > 5.8) { const hgt = 2 + (hash(x * 0.3 + seed, z) < 0.4 ? 1 : 0); for (let y = 0; y < hgt; y++) g.set(x, y, z, cl(x + y, z, seed, 2) < 0.3 ? BR[1] : BR[2]); continue; }
    g.set(x, 0, z, cl(x, z, seed, 2) < 0.5 ? GR[1] : GR[2]);
    const heap = Math.max(0, 3 - d * 0.55 + hash(x, z + seed) * 0.8);
    for (let y = 1; y <= heap; y++) g.set(x, y, z, cl(x, z + y, seed + 4, 2) < 0.35 ? K[1] : cl(x, z, seed + 1, 2) < 0.6 ? GR[1] : SV[2]);
    if (d < 3.2 && hash(x * 0.7, z * 0.9 + seed) < 0.3) g.lamp(x, Math.min(4, Math.floor(heap) + 1), z, hash(x, z) < 0.5 ? "#ff8a2a" : "#ffb648");
  }
  return g;
};

// ---------------------------------------------------------------- the town (scale 2)
/** a flat-roofed town house: 1-2 storeys, a parapet with a stepped crest, a black water tank, optionally a satellite dish,
 *  a steel gate door, barred windows, some lit. Colours vary by seed (cement, cream, pale rose, pale ochre). */
export const townHouse = (seed: number, o: { w?: number; d?: number; storeys?: number; dish?: boolean; lit?: boolean } = {}) => {
  const W = o.w ?? 40 + Math.floor(hash(seed, 1) * 24), D = o.d ?? 36 + Math.floor(hash(seed, 2) * 18), S = o.storeys ?? (hash(seed, 3) < 0.55 ? 2 : 1);
  const H = 17 * S, g = new VoxelGrid(W, H + 9, D);
  const ramps = [CO, PL, RO, MU, CO, PL], R = ramps[Math.floor(hash(seed, 4) * ramps.length)];
  const tone = (x: number, y: number) => { if (y < 2) return R[1]; const n = cl(x, y, seed); return n < 0.15 ? R[2] : R[3]; };
  g.box(0, 0, 0, W, H, D, (x, y, z) => tone(x + z, y));
  g.box(0, H, 0, W, H + 1, D, R[2]);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) if (x < 1 || x >= W - 1 || z < 1 || z >= D - 1) {
    g.set(x, H + 1, z, R[3]); g.set(x, H + 2, z, R[3]);
    if ((x + z) % 6 < 2) g.set(x, H + 3, z, R[4] ?? R[3]);
  }
  for (let s = 0; s < S; s++) for (let x = 5; x < W - 7; x += 12) {
    const lit = (o.lit ?? true) && hash(seed + s, x) < 0.35;
    windowAt(g, x, 17 * s + 6, 5, 6, D - 1, lit);
    for (let y = 17 * s + 6; y < 17 * s + 12; y += 2) for (let xx = x; xx < x + 5; xx++) if (!lit || xx % 2 === 0) g.set(xx, y, D - 1, NM[1]); // grille
  }
  const dx = Math.floor(W / 2) - 3;
  g.box(dx, 0, D - 1, dx + 7, 13, D, (x, y) => (x === dx + 3 || y === 12 ? NM[1] : NM[2]));
  // water tank (black plastic) on the roof
  const tx = 4 + Math.floor(hash(seed, 5) * (W - 14)), tz = 3 + Math.floor(hash(seed, 6) * (D - 12));
  for (let y = H + 1; y < H + 7; y++) for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) if (Math.hypot(x - 2.5, z - 2.5) < 3.1) g.set(tx + x, y, tz + z, y === H + 6 ? NM[2] : NM[1]);
  if (o.dish ?? hash(seed, 7) < 0.5) {                                          // satellite dish, tilted up toward the south (+z)
    const sx = Math.min(W - 6, tx + 8), sz = Math.max(2, D - 8);
    g.box(sx + 2, H + 1, sz + 2, sx + 3, H + 4, sz + 3, GR[2]);
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (Math.hypot(a - 2, b - 2) < 2.6) g.set(sx + a, H + 3 + b - Math.floor(a / 3), sz + 3 + Math.floor(b / 2), a === 2 && b === 2 ? GR[2] : WH[2]);
  }
  return g;
};

/** a concrete utility pole (0.09 m voxels, 7.2 m) with a cross-arm; wires are separate (they reach the neighbours) */
export const pole = () => {
  const g = new VoxelGrid(12, 82, 3);
  g.box(5, 0, 0, 7, 80, 2, (x, y) => (y < 3 ? CO[1] : y % 9 === 0 ? CO[2] : CO[3]));
  g.box(0, 76, 0, 12, 77, 2, NM[2]);
  for (const x of [0, 5, 11]) g.set(x, 77, 0, WH[2]);
  return g;
};

// ---------------------------------------------------------------- the raid helicopter (scale 2: 0.18 m voxels)
/** HAWK: grid-unit anchors for the parts (from the grid's base centre, in voxels of 0.18 m): rotor mast top, tail-rotor hub */
export const HAWK = { W: 28, H: 30, D: 86, MAST: { x: 0, y: 21, z: 20 }, TAIL: { x: -3, y: 24, z: -39 }, CABIN_Z: 12 };
/** the modified MH-60 used on the raid ("stealth hawk"): faceted flat-panel nose and cabin, the engine hump, a long boom
 *  rising to a swept fin with a hub cover over the tail rotor, a stabilator, wheels. Matte dark grey. Nose +z. */
export const stealthHawk = () => {
  const { W, H, D } = HAWK, g = new VoxelGrid(W, H, D), c = W / 2;
  const body = (x: number, y: number, z: number) => (y === 4 || x <= 1 ? NM[1] : cl(x, z, 3, 4) < 0.15 ? NM[2] : NM[3]);
  // cabin + nose: an octagonal section (chamfers) from z 40 to 76, the nose tapering and sloping z 76..84
  for (let z = 40; z < 85; z++) {
    const nose = Math.max(0, z - 74), hw = 7 - Math.floor(nose * 0.55), top = 16 - Math.floor(nose * 0.9), bot = 4 + Math.floor(nose * 0.35);
    if (hw < 2 || top <= bot) continue;
    for (let y = bot; y < top; y++) {
      const ch = Math.max(0, Math.max(bot + 2 - y, y - (top - 3)));          // chamfer at the bottom and the top edges
      for (let x = c - hw + ch; x < c + hw - ch; x++) g.set(x, y, z, body(x, y, z));
    }
  }
  // cockpit glass: the windscreen facets and the side windows (dark tinted)
  for (let z = 70; z < 82; z++) for (let y = 10; y < 16; y++) for (let x = 0; x < W; x++) {
    if (!g.solid(x, y, z)) continue;
    const outside = !g.solid(x, y + 1, z) || !g.solid(x + 1, y, z) || !g.solid(x - 1, y, z) || !g.solid(x, y, z + 1);
    if (outside && y >= 10 && (z > 74 || y > 11)) g.set(x, y, z, (x + y + z) % 7 === 0 ? ST[2] : SL[0]);
  }
  for (const xx of [c - 7, c + 6]) { for (let z = 56; z < 62; z++) for (let y = 10; y < 13; y++) g.set(xx, y, z, SL[0]); for (let y = 5; y < 15; y++) { g.set(xx, y, 48, NM[1]); g.set(xx, y, 64, NM[1]); } } // cabin windows + door seams
  // engine hump + exhausts
  g.box(c - 4, 16, 46, c + 4, 20, 72, (x, y, z) => (y === 19 ? NM[2] : body(x, y, z)));
  for (const xx of [c - 5, c + 4]) g.box(xx, 16, 50, xx + 1, 19, 58, NM[1]);
  g.box(c - 1, 20, 61, c + 1, 22, 63, NM[1]);                                         // mast
  // tail boom: z 6..40, tapering, rising
  for (let z = 6; z < 41; z++) {
    const k = (z - 6) / 34, hw = Math.round(1.5 + 2 * k), yc = 13 - Math.round(3 * k), hh = Math.round(1.5 + 2.5 * k);
    for (let y = yc - hh; y < yc + hh; y++) for (let x = c - hw; x < c + hw; x++) g.set(x, y, z, body(x, y, z));
  }
  // swept fin (pylon) z 0..10, y 11..28, 2 thick
  for (let y = 10; y < 29; y++) { const z1 = 11 - Math.floor((y - 10) * 0.25), z0 = Math.max(0, 4 - Math.floor((y - 10) * 0.3)); for (let z = z0; z < z1; z++) for (let x = c - 1; x < c + 1; x++) g.set(x, y, z, body(x, y, z)); }
  // tail-rotor hub cover (the stealth "hubcap"), on the left (-x) side of the fin
  for (let y = 19; y < 30; y++) for (let z = 0; z < 10; z++) if (Math.hypot(y - 24, z - 4.5) < 4.2 && z >= 0) g.set(c - 2, y, z, Math.hypot(y - 24, z - 4.5) < 1.6 ? NM[1] : NM[2]);
  // stabilator
  g.box(c - 10, 11, 1, c + 10, 12, 6, (x) => (x === c - 10 || x === c + 9 ? NM[1] : NM[3]));
  // wheels: mains under the cabin sides, tail wheel under the boom
  for (const xx of [c - 9, c + 7]) { g.box(xx, 0, 58, xx + 2, 3, 61, K[1]); g.box(xx + (xx < c ? 2 : -1), 2, 59, xx + (xx < c ? 3 : 0) + 0, 5, 60, NM[1]); }
  g.box(c - 1, 0, 12, c + 1, 3, 14, K[1]); g.box(c - 1, 3, 12, c + 1, 9, 13, NM[1]);
  return g;
};
/** main rotor: 4 thin blades, 8.2 m radius (46 voxels at scale 2), hub at the centre (origin at the base centre: lift by 0) */
export const hawkRotor = () => {
  const R = 46, g = new VoxelGrid(2 * R + 1, 2, 2 * R + 1);
  for (let i = -R; i <= R; i++) for (let w = -1; w <= 1; w++) { g.set(R + i, 0, R + w, Math.abs(i) > R - 3 ? NM[3] : NM[1]); g.set(R + w, 0, R + i, Math.abs(i) > R - 3 ? NM[3] : NM[1]); }
  g.box(R - 2, 0, R - 2, R + 3, 2, R + 3, NM[2]);
  return g;
};
/** tail rotor: a 4-blade cross in the y-z plane, 1.7 m radius */
export const hawkTail = () => {
  const R = 9, g = new VoxelGrid(1, 2 * R + 1, 2 * R + 1);
  for (let i = -R; i <= R; i++) { g.set(0, R + i, R, NM[1]); g.set(0, R, R + i, NM[1]); }
  return g;
};

// ---------------------------------------------------------------- interiors (0.09 m)
/** a straight concrete flight: n steps (0.18 m rise, 0.27 m run), w wide, rising toward +z, with a side wall at x = 0 */
export const stairFlight = (n = 9, w = 12) => {
  const g = new VoxelGrid(w, n * 2 + 2, n * 3 + 1);
  for (let s = 0; s < n; s++) g.box(0, 0, s * 3, w, (s + 1) * 2, s * 3 + 3, (x, y, z) => (y === (s + 1) * 2 - 1 ? (x % 5 === 0 ? CO[2] : CO[3]) : CO[2]));
  return g;
};
/** a hard drive (fine 0.045 m: 0.15 x 0.03 x 0.1 m): dark case, a silver top label */
export const drive = (seed = 1) => {
  const g = new VoxelGrid(4, 1, 3); g.scale = 0.5;
  g.box(0, 0, 0, 4, 1, 3, (x, z) => (hash(seed, x) < 0.5 ? K[2] : NM[1]));
  g.set(1, 0, 1, ST[3]); g.set(2, 0, 1, ST[2]);
  return g;
};
/** an open duffle bag (fine): dark nylon, mouth up */
export const dufflebag = () => {
  const g = new VoxelGrid(14, 8, 8); g.scale = 0.5;
  for (let x = 0; x < 14; x++) for (let y = 0; y < 8; y++) for (let z = 0; z < 8; z++) {
    const d = Math.hypot((y - 3) / 4.2, (z - 3.5) / 4.2);
    if (d > 1 || (y > 5 && d < 0.75 && x > 1 && x < 12)) continue;
    g.set(x, y, z, x === 0 || x === 13 ? K[1] : cl(x, y + z, 2, 2) < 0.2 ? NM[1] : NM[2]);
  }
  return g;
};
/** a plain modern desk 1.6 x 0.8 x 0.75 m: a wood-look top, steel legs */
export const deskModern = (seed = 3) => {
  const g = new VoxelGrid(18, 9, 9);
  g.box(0, 8, 0, 18, 9, 9, (x, y, z) => (cl(x, z, seed, 3) < 0.3 ? WD[2] : WD[3]));
  for (const [x, z] of [[0, 0], [17, 0], [0, 8], [17, 8]]) g.box(x, 0, z, x + 1, 8, z + 1, GR[2]);
  g.box(12, 3, 1, 17, 8, 8, (x, y) => (y === 5 ? GR[1] : GR[2]));
  return g;
};
/** an office chair (0.09 m) */
export const chairModern = () => {
  const g = new VoxelGrid(6, 12, 6);
  g.box(2, 0, 2, 4, 5, 4, GR[1]); g.box(0, 5, 0, 6, 6, 6, NM[2]); g.box(0, 6, 0, 6, 12, 1, NM[2]);
  return g;
};
/** a long conference table (4.5 x 1.4 m), dark wood */
export const confTable = () => {
  const g = new VoxelGrid(50, 9, 16);
  g.box(0, 8, 0, 50, 9, 16, (x, y, z) => (x === 0 || x === 49 || z === 0 || z === 15 ? MA[1] : cl(x, z, 4, 4) < 0.3 ? MA[2] : MA[3]));
  for (const x of [6, 43]) g.box(x - 2, 0, 5, x + 2, 8, 11, MA[1]);
  return g;
};
/** a dark panelled wall with a big screen (lamp cells give it a soft glow: a blue map) */
export const screenWall = (w = 60, h = 34) => {
  const g = new VoxelGrid(w, h, 1);
  g.box(0, 0, 0, w, h, 1, (x, y) => (x % 10 === 0 ? WD[1] : WD[2]));
  const sx = Math.floor(w / 2) - 14, sy = 12;
  g.box(sx - 1, sy - 1, 0, sx + 29, sy + 17, 1, K[1]);
  return g;
};
/** a relief map on a table: w x d cells of 0.045 m (fine), peaks to the north (-z), a valley basin (Abbottabad) at (bx, bz) */
export const MAPREL = { W: 64, D: 44, BX: 40, BZ: 26 };
export const mapRelief = (seed = 11) => {
  const { W, D, BX, BZ } = MAPREL, g = new VoxelGrid(W + 2, 30, D + 2); g.scale = 0.5;
  const hAt = (x: number, z: number) => {
    const ridge = 9 * Math.max(0, 1 - z / (D * 0.75)) + 4 * Math.sin(x * 0.21 + z * 0.13 + seed) + 3 * Math.sin(x * 0.07 - z * 0.31) + 2 * hash(Math.floor(x / 3), Math.floor(z / 3) + seed);
    const basin = Math.exp(-((x - BX) ** 2 + (z - BZ) ** 2) / 40) * 9, plain = Math.max(0, (z - D * 0.6)) * 0.4;
    return Math.max(2, Math.round(8 + ridge - basin - plain));
  };
  for (let x = 0; x < W + 2; x++) for (let z = 0; z < D + 2; z++) {
    const frame = x === 0 || z === 0 || x === W + 1 || z === D + 1;
    if (frame) { g.box(x, 0, z, x + 1, 22, z + 1, DW[2]); continue; }
    const h = hAt(x, z) + 12;
    for (let y = 0; y < h; y++) {
      const top = y === h - 1, e = h - 12;
      g.set(x, y, z, !top ? (y < 12 ? DW[3] : PE[2]) : e > 15 ? WH[2] : e > 11 ? SV[3] : e > 7 ? KM[3] : e > 4 ? OL[3] : KH[3]);
    }
  }
  return g;
};

// ---------------------------------------------------------------- the sea and the hills
/** a Nimitz-class carrier silhouette, to be placed FAR away at scale 8 (0.72 m voxels: 460 x 36 x 54 = 333 x 26 x 39 m):
 *  the hull flaring out to the flight deck, the angled-deck overhang to port, the island to starboard. Bow +z. */
export const carrier = () => {
  const L = 460, g = new VoxelGrid(64, 60, L);
  for (let z = 0; z < L; z++) {
    const bowK = Math.max(0, (z - L + 60) / 60), sternK = Math.max(0, (20 - z) / 20);
    for (let y = 0; y < 26; y++) {
      const hw = Math.round((10 + y * 0.55) * (1 - bowK * (1 - y / 30) * 0.9) * (1 - sternK * 0.15));
      for (let x = 32 - hw; x < 32 + hw; x++) g.set(x, y, z, y > 23 ? GR[2] : cl(x, z, 5, 6) < 0.2 ? GR[1] : GR[2]);
    }
    const over = z > 80 && z < 300 ? Math.round(Math.min(14, (300 - z) * 0.1)) : 0;               // angled deck overhang (port)
    for (let x = 32 - 24 - over; x < 32 + 24; x++) g.set(Math.max(0, x), 26, z, GR[1]);
  }
  for (let y = 27; y < 50; y++) for (let z = 250; z < 290; z++) for (let x = 48; x < 56; x++) if (y < 44 || (z > 262 && z < 276)) g.set(x, y, z, y > 46 ? GR[1] : GR[2]);
  g.box(51, 50, 268, 53, 58, 270, GR[1]);
  return g;
};
/** a pine ridge heightfield (scale 8: 0.72 m cells): w x d cells, the crest along x near z = d/2 */
export const ridge = (w = 280, d = 70, seed = 5) => {
  const hAt = (x: number) => 26 + 10 * Math.sin(x * 0.045 + seed) + 6 * Math.sin(x * 0.11 + seed * 2) + 3 * Math.sin(x * 0.31);
  const g = new VoxelGrid(w, 48, d);
  for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
    const top = hAt(x) * Math.max(0, 1 - Math.abs(z - d / 2) / (d / 2)) ** 0.8;
    for (let y = 0; y < top; y++) g.set(x, y, z, y > top - 1.5 ? (cl(x, z, seed, 3) < 0.5 ? KM[1] : KM[2]) : PE[1]);
  }
  return g;
};
export const RIDGE_H = (x: number, seed = 5) => 26 + 10 * Math.sin(x * 0.045 + seed) + 6 * Math.sin(x * 0.11 + seed * 2) + 3 * Math.sin(x * 0.31);
