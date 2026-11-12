// Flanders 1302 voxel kit (first used by "The Battle of the Golden Spurs", 2026-11-12). Our own builders in the locked
// look, researched in projects/spurs-short/ASSETS.md. Every builder returns a VoxelGrid, FRONT facing +z.
//  - spur(): one gilded prick spur (c. 1300: a U-shaped heel band and a single point), fine voxels (scale 0.25).
//  - spurWall(cols, rows, taken): a church wall bay (brick, a pointed arch frame, whitewashed panel) with a grid of
//    wooden pegs, each holding a pair of gilded spurs (lamp cells on the gilt for a glint); `taken` = share left empty.
//  - churchBay(): a pointed-arch nave bay (brick piers, whitewash, a lancet window of lamp cells) as a backdrop.
//  - skittleLane(len, mud): a medieval skittles lane of planks with a mud patch at the far end; skittlePin(), ball().
//  - helmDown(), shieldDown(seed, a, b), lanceDown(len), bannerDown(a, b): battle debris lying on the field (no blood).
//  - chest(): an iron-bound oak chest; spade(): a digging spade lying.
import { VoxelGrid } from "./voxel";
import { RAMPS, RampName } from "./palette";
import { hash } from "./sprite";

const BR = RAMPS.brick, PL = RAMPS.plaster, WD = RAMPS.wood, DW = RAMPS.dwood, GR = RAMPS.grey, OC = RAMPS.ochre, MU = RAMPS.mustard;

/** one gilded prick spur at 4x fine voxels (scale 0.25): ~0.16 m long */
export const spur = () => {
  const g = new VoxelGrid(16, 6, 10); g.scale = 0.25;
  for (let x = 0; x < 16; x++) for (let z = 0; z < 10; z++) {
    const r = Math.hypot((x - 6) / 6, (z - 4.5) / 4.5);
    if (r > 0.75 && r < 1.05 && x <= 7) g.set(x, 2, z, x % 3 ? OC[3] : MU[3]);                       // the heel band
  }
  g.box(7, 2, 4, 15, 3, 6, OC[3]); g.box(13, 2, 4, 16, 3, 6, MU[4]);                                  // the neck and point
  g.lamp(15, 3, 5, "#ffd890");
  return g;
};

/** a church wall bay with spurs hung on pegs (VOX); cols x rows pairs; taken = share of pegs left bare */
export const spurWall = (cols = 8, rows = 6, taken = 0, seed = 1) => {
  const W = 12 + cols * 10, H = 30 + rows * 9 + 20, g = new VoxelGrid(W, H, 4);
  g.box(0, 0, 0, W, H, 3, (x, y) => (x < 4 || x >= W - 4 ? ((Math.floor(y / 2) + (x % 4 > 1 ? 1 : 0)) % 2 ? BR[2] : BR[1]) : hash(x * 0.3, y * 0.7) < 0.08 ? PL[3] : PL[4]));
  for (let y = 0; y < 3; y++) g.box(0, y, 0, W, y + 1, 4, BR[1]);                                      // plinth
  for (let x = 4; x < W - 4; x++) { const k = Math.abs(x - W / 2) / (W / 2 - 4); const top = H - 4 - Math.round(k * k * 14); g.set(x, top, 3, BR[1]); g.set(x, top - 1, 3, BR[2]); }   // pointed arch line
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const x = 8 + c * 10, y = 26 + r * 9;
    g.box(x - 3, y, 3, x + 4, y + 1, 4, WD[2]);                                                         // the peg rail
    if (hash(c + seed, r * 1.7) < taken) continue;
    for (const dx of [-2, 2]) { g.box(x + dx - 1, y - 4, 3, x + dx + 1, y, 4, (_x, yy) => (yy === y - 4 ? MU[3] : OC[3])); g.lamp(x + dx, y - 5, 3, "#ffcf70"); }
  }
  return g;
};

/** a nave bay: brick piers, whitewash, a tall lancet window glowing (lamp cells), front +z */
export const churchBay = (w = 40, h = 90) => {
  const g = new VoxelGrid(w, h, 6);
  g.box(0, 0, 0, w, h, 4, (x, y) => (x < 5 || x >= w - 5 ? ((Math.floor(y / 2) + (x % 4 > 1 ? 1 : 0)) % 2 ? BR[2] : BR[1]) : PL[4]));
  const m = w / 2;
  for (let x = m - 5; x < m + 5; x++) for (let y = 30; y < 78; y++) { const top = 70 + Math.round(8 - Math.abs(x + 0.5 - m) * 1.6); if (y < top) { g.set(x, y, 3, null); g.lamp(x, y, 2, (x + y) % 5 === 0 ? "#c8a060" : "#f0e2c0"); } }
  return g;
};

/** a skittles lane along +x: planks, then a mud patch at the far end (len voxels, mud voxels of it) */
export const skittleLane = (len = 120, mud = 34) => {
  const g = new VoxelGrid(len, 3, 14), PE = RAMPS.peat;
  for (let x = 0; x < len; x++) for (let z = 0; z < 14; z++) {
    if (x >= len - mud) { g.set(x, 0, z, hash(Math.floor(x / 3), Math.floor(z / 3)) < 0.5 ? PE[2] : PE[1]); if (hash(x * 0.7, z * 1.3) < 0.15) g.set(x, 1, z, PE[2]); continue; }
    g.set(x, 0, z, z === 0 || z === 13 ? DW[2] : z % 4 === 0 ? WD[1] : WD[3]);
    if (z === 0 || z === 13) g.set(x, 1, z, DW[2]);                                                        // lane edges
  }
  return g;
};
export const skittlePin = () => {
  const g = new VoxelGrid(4, 10, 4);
  for (let y = 0; y < 10; y++) { const r = y < 6 ? 1.8 : y < 8 ? 1.1 : 1.6; for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) if (Math.hypot(x - 1.5, z - 1.5) < r) g.set(x, y, z, y === 7 ? RAMPS.red[2] : RAMPS.cream[4]); }
  return g;
};
export const ball = () => {
  const g = new VoxelGrid(6, 6, 6);
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) for (let z = 0; z < 6; z++) if (Math.hypot(x - 2.5, y - 2.5, z - 2.5) < 2.9) g.set(x, y, z, (x + y) % 3 ? WD[2] : WD[1]);
  return g;
};

// ---------------------------------------------------------------- battle debris (lying; nothing red, nothing wounded)
export const helmDown = () => {                                                                           // a great helm on its side
  const g = new VoxelGrid(6, 6, 7);
  g.box(0, 0, 0, 6, 6, 7, (x, y, z) => (z === 6 && y === 3 ? RAMPS.ink[1] : y === 5 ? GR[4] : GR[3]));
  g.box(0, 0, 0, 6, 1, 7, GR[2]);
  return g;
};
/** a heater shield lying flat, two colours (a = field, b = a band) */
export const shieldDown = (seed = 1, a: RampName = "blue", b: RampName = "ochre") => {
  const g = new VoxelGrid(9, 2, 11), A = RAMPS[a], B = RAMPS[b];
  for (let x = 0; x < 9; x++) for (let z = 0; z < 11; z++) {
    const w = z < 6 ? 4.6 : 4.6 - (z - 5) * 0.85; if (Math.abs(x - 4) > w) continue;
    g.set(x, 0, z, DW[2]); g.set(x, 1, z, Math.abs(x - 4) < 1.2 + (seed % 2) * 0 ? B[3] : A[2]);
  }
  return g;
};
export const lanceDown = (len = 44) => {
  const g = new VoxelGrid(len, 1, 1);
  for (let x = 0; x < len; x++) g.set(x, 0, 0, x > len - 3 ? GR[4] : x < 5 ? DW[1] : WD[3]);
  return g;
};
export const bannerDown = (a: RampName = "blue", b: RampName = "ochre") => {
  const g = new VoxelGrid(14, 1, 20), A = RAMPS[a], B = RAMPS[b];
  g.box(6, 0, 0, 7, 1, 20, DW[2]);
  for (let x = 0; x < 14; x++) for (let z = 0; z < 9; z++) if (!(z > 6 && Math.abs(x - 6.5) < 2)) g.set(x, 0, z, Math.abs(x - 6.5) < 1.5 ? B[3] : A[2]);
  return g;
};

/** iron-bound oak chest, front +z (~0.8 x 0.5 x 0.5 m) */
export const chest = () => {
  const g = new VoxelGrid(9, 6, 6);
  g.box(0, 0, 0, 9, 5, 6, (x) => (x % 4 === 0 ? GR[2] : DW[2])); g.box(0, 5, 0, 9, 6, 6, (x) => (x % 4 === 0 ? GR[2] : DW[3]));
  g.box(4, 2, 5, 5, 4, 6, GR[3]);
  return g;
};
