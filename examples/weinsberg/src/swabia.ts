// Swabia 1140 voxel kit (Weinsberg) (first used by "The Women of Weinsberg", 2026-11-12). Our own builders in the locked look
// (baked AO, our palette), researched in projects/weinsberg-short/ASSETS.md:
//  - castle(ruin): a Romanesque hilltop castle in warm Keuper sandstone: an oval ring wall with merlons, a gatehouse
//    with a round-arched passage (front +z), a square keep (Bergfried) with slit windows, a two-storey hall (palas)
//    with paired round-arched windows. ruin = the same castle today: walls broken down to jagged stubs, the keep a
//    shell, no roofs, ivy and grass on the tops. Built at 0.18 m voxels: place at scale 2.
//  - gateLeaf(): one oak door leaf with iron bands (hinge at x = 0), at VOX; rotate about y to open.
//  - pavilion(): the round medieval tent (cylinder wall, cone roof, scalloped valance, door flap, finial), plain or
//    striped royal. bannerPole(): a pole with a swallow-tailed hanging banner. brazier(): iron fire bowl on legs.
//  - vineRow(len, summer): a row of vine stakes with gnarled stocks: winter = bare canes, summer = a leaf hedge with
//    grapes. Rows run along x.
// Every builder returns a VoxelGrid with its FRONT facing +z (origin = base centre when placed with grid.object()).
import { VoxelGrid } from "./voxel";
import { RAMPS, RampName } from "./palette";
import { hash } from "./sprite";

const PL = RAMPS.plaster, ST = RAMPS.stone, DW = RAMPS.dwood, WD = RAMPS.wood, GR = RAMPS.grey;

/** Keuper sandstone ashlar: warm beige blocks (3 x 4 voxels at 0.18 m = 0.54 x 0.72 m) in staggered courses, soft
 *  joints one step darker, a few weathered blocks. Low contrast on purpose (a blotchy grey/beige mix read as camouflage) */
const ashlar = (x: number, y: number, z: number, wet = 0) => {
  const course = Math.floor(y / 3), off = course % 2 ? 2 : 0, bx = Math.floor((x + z + off) / 4);
  if (y % 3 === 0) return PL[2];                                                   // bed joint (soft)
  if ((x + z + off) % 4 === 0 && hash(bx, course) < 0.7) return PL[2];             // head joint
  const h = hash(bx * 1.7 + course * 0.31, course * 2.3);
  if (h < 0.06 + wet) return PL[1];                                                 // a weathered block
  return h < 0.72 ? PL[3] : PL[4];
};

// ---------------------------------------------------------------- the castle (0.18 m voxels: place at scale 2)
/** Hilltop castle. Grid ~112 x 120 x 96 at 0.18 m (20 x 21.6 x 17.3 m). The ring wall is an ellipse (rx 54, rz 44
 *  cells) round the grid centre; the gate passage is at the front (+z) centre, 14 cells wide (2.5 m) and 20 high
 *  (3.6 m); its doors are separate (gateLeaf). The courtyard floor is NOT included (the hill top is the floor).
 *  GATE_Z = front face of the gatehouse in metres from the grid centre (local +z), for placing the door leaves. */
export const CASTLE = { W: 112, D: 96, H: 120, GATE_Z: 8.6, GATE_W: 2.5, GATE_H: 3.6 };
export const castle = (ruin = false, seed = 1) => {
  const { W, D, H } = CASTLE, g = new VoxelGrid(W, H, D);
  const cx = W / 2, cz = D / 2, rx = 54, rz = 44, th = 7, wallH = 40;
  // ruined height: jagged, lower toward the front and the east, gaps
  const ruinH = (x: number, z: number, h: number) => {
    if (!ruin) return h;
    const k = hash(Math.floor(x / 5) * 1.3 + seed, Math.floor(z / 5) * 0.7);
    const base = h * (0.35 + 0.45 * hash(Math.floor(x / 14) + seed * 3, Math.floor(z / 14)));
    return Math.max(4, Math.floor(base + (k - 0.5) * 8));
  };
  const IV = RAMPS.taiga, GN = RAMPS.moss;
  const col = (x: number, y: number, z: number, top: number) => {
    if (ruin && y >= top - 2 && hash(x * 0.9 + y, z * 1.3) < 0.55) return y === top - 1 ? GN[2] : GN[1];   // grass on the tops
    if (ruin && hash(Math.floor(x / 3) * 0.7 + seed, Math.floor(y / 3) * 1.1 + Math.floor(z / 3) * 0.3) < 0.12 && y < top - 3) return IV[(x + y) % 2 ? 2 : 3]; // ivy patches
    return ashlar(x, y, z, ruin ? 0.12 : 0);
  };
  // ring wall
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    const e = Math.hypot((x + 0.5 - cx) / rx, (z + 0.5 - cz) / rz);
    if (e > 1 || e < 1 - th / Math.min(rx, rz)) continue;
    const top = ruinH(x, z, wallH);
    if (ruin && hash(Math.floor(x / 9) + 7 * seed, Math.floor(z / 9)) < 0.12) continue;                      // a breach
    for (let y = 0; y < top; y++) g.set(x, y, z, col(x, y, z, top));
    if (!ruin && e > 1 - 2.5 / Math.min(rx, rz) && (Math.floor(Math.atan2(z - cz, x - cx) * 40 / Math.PI) % 2 === 0))
      for (let y = top; y < top + 4; y++) g.set(x, y, z, ashlar(x, y, z));                                     // merlons on the outer edge
  }
  // gatehouse: a square tower astride the wall at the front
  const gx0 = cx - 16, gx1 = cx + 16, gz1 = D, gz0 = D - 18, gateH = ruin ? 34 : 56;
  for (let x = gx0; x < gx1; x++) for (let z = gz0; z < gz1; z++) {
    const top = ruin ? ruinH(x, z, gateH) : gateH;
    for (let y = 0; y < top; y++) g.set(x, y, z, col(x, y, z, top));
    if (!ruin && (x === gx0 || x === gx1 - 1 || z === gz0 || z === gz1 - 1) && (x + z) % 4 < 2) for (let y = top; y < top + 4; y++) g.set(x, y, z, ashlar(x, y, z));
  }
  // the arched passage straight through (14 wide, 20 high + round arch)
  for (let x = cx - 7; x < cx + 7; x++) for (let y = 0; y < 27; y++) {
    const inArch = y < 20 || Math.hypot(x + 0.5 - cx, y - 20) < 7;
    if (inArch) for (let z = gz0 - 1; z < gz1; z++) g.set(x, y, z, null);
  }
  // voussoirs round the arch (front face), darker
  for (let x = cx - 9; x < cx + 9; x++) for (let y = 18; y < 30; y++) { const r = Math.hypot(x + 0.5 - cx, y - 20); if (r >= 7 && r < 9 && g.solid(x, y, gz1 - 1)) g.set(x, y, gz1 - 1, (Math.floor(Math.atan2(y - 20, x + 0.5 - cx) * 6) % 2) ? PL[1] : ST[3]); }
  // slit windows on the gatehouse front
  if (!ruin) for (const x of [cx - 10, cx + 9]) for (let y = 34; y < 42; y++) g.set(x, y, gz1 - 1, RAMPS.ink[1]);
  // keep (Bergfried): square, at the back (-z), slightly left
  const kx0 = cx - 26, kx1 = kx0 + 34, kz0 = 8, kz1 = kz0 + 34, keepH = ruin ? 62 : 108;
  for (let x = kx0; x < kx1; x++) for (let z = kz0; z < kz1; z++) {
    const edge = x < kx0 + 6 || x >= kx1 - 6 || z < kz0 + 6 || z >= kz1 - 6;
    const top = ruin ? Math.floor(keepH * (0.55 + 0.45 * hash(Math.floor(x / 6) + seed, Math.floor(z / 6) * 1.7)) - (z > kz1 - 10 ? 14 : 0)) : keepH;
    for (let y = 0; y < top; y++) if (edge || y < 3 || (!ruin && y >= top - 3)) g.set(x, y, z, col(x, y, z, top));
    if (!ruin && (x === kx0 || x === kx1 - 1 || z === kz0 || z === kz1 - 1) && (x + z) % 5 < 3) for (let y = top; y < top + 5; y++) g.set(x, y, z, ashlar(x, y, z));
  }
  // keep: slit windows (front +z face and the east face), a high door on the courtyard side
  for (const [x, y] of [[kx0 + 10, 50], [kx0 + 23, 72], [kx0 + 12, 90]] as [number, number][]) for (let k = 0; k < 7; k++) g.set(x, y + k, kz1 - 1, ruin ? null : RAMPS.ink[1]);
  for (let x = kx0 + 14; x < kx0 + 20; x++) for (let y = 34; y < 44; y++) g.set(x, y, kz1 - 1, ruin ? null : y > 41 && Math.abs(x - kx0 - 16.5) > 2 ? PL[1] : DW[1]);
  for (const [z, y] of [[kz0 + 12, 60], [kz0 + 20, 84]] as [number, number][]) for (let k = 0; k < 7; k++) g.set(kx1 - 1, y + k, z, ruin ? null : RAMPS.ink[1]);
  // palas: two-storey hall along the east side, gable roof (dark shingles); ruin: walls only, window holes
  const px0 = cx + 14, px1 = cx + 44, pz0 = 18, pz1 = 56, palH = ruin ? 26 : 34;
  for (let x = px0; x < px1; x++) for (let z = pz0; z < pz1; z++) {
    const e = Math.hypot((x + 0.5 - cx) / rx, (z + 0.5 - cz) / rz); if (e > 1) continue;
    const edge = x === px0 || x === px0 + 1 || z < pz0 + 2 || z >= pz1 - 2 || e > 0.9;
    const top = ruin ? ruinH(x, z, palH) : palH;
    if (edge) for (let y = 0; y < top; y++) g.set(x, y, z, col(x, y, z, top));
  }
  // paired round-arched windows on the courtyard (west) face of the palas
  for (const z0 of [pz0 + 7, pz0 + 18, pz0 + 29]) for (const dz of [0, 4]) for (let y = 18; y < 27; y++) for (let z = z0 + dz; z < z0 + dz + 3; z++) {
    if (y >= 25 && Math.hypot(z - z0 - dz - 1, y - 25) > 1.6) continue;
    g.set(px0, y, z, null); g.set(px0 + 1, y, z, ruin ? null : RAMPS.ink[2]);
  }
  if (!ruin) for (let k = 0; k < 18; k++) {                                                   // roof: gable along z
    const a = px0 - 1 + k, b = px1 + 1 - k; if (b - a < 2) break;
    for (let z = pz0 - 1; z < pz1 + 1; z++) for (let x = a; x < b; x++) {
      const e = Math.hypot((x + 0.5 - cx) / rx, (z + 0.5 - cz) / rz); if (e > 1.02) continue;
      if (x <= a + 1 || x >= b - 2) g.set(x, palH + k, z, (z + k) % 4 === 0 ? DW[1] : DW[2]);
      else if (z === pz0 || z === pz1 - 1) g.set(x, palH + k, z, ashlar(x, palH + k, z));
    }
  }
  return g;
};

/** one oak gate leaf, 14 x 40 voxels at VOX (1.26 x 3.6 m), 2 thick, iron bands and studs; hinge edge at x = 0. To
 *  hinge it, wrap the object in a group offset by +w/2 (see the short) and rotate the group about y. */
export const gateLeaf = () => {
  const g = new VoxelGrid(14, 40, 2);
  g.box(0, 0, 0, 14, 40, 2, (x, y) => (x % 4 === 3 ? DW[1] : hash(x, Math.floor(y / 6)) < 0.3 ? WD[1] : DW[2]));
  for (const y of [5, 18, 31]) g.box(0, y, 1, 14, y + 2, 2, (x) => (x % 3 === 0 ? GR[3] : GR[2]));
  return g;
};

// ---------------------------------------------------------------- the royal camp
/** round pavilion (VOX). r = radius in voxels, wallH / roofH in voxels; stripes = second cloth ramp (royal), else plain.
 *  A scalloped valance at the eaves, a door flap at the front (+z), a gilt finial (royal) or a wooden knob. */
export const pavilion = (r = 18, cloth: RampName = "cream", stripes?: RampName, wallH = 20, roofH = 18) => {
  const n = 2 * r + 4, g = new VoxelGrid(n, wallH + roofH + 8, n), c = n / 2;
  const A = RAMPS[cloth], B = stripes ? RAMPS[stripes] : null;
  const seg = (x: number, z: number) => Math.floor(((Math.atan2(z - c + 0.5, x - c + 0.5) + Math.PI) / (2 * Math.PI)) * 16);
  for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    if (d <= r && d > r - 1.6) for (let y = 0; y < wallH; y++) {
      const door = z > c && Math.abs(x + 0.5 - c) < 3.2 && y < wallH - 3;
      g.set(x, y, z, door ? (y === 0 ? null : (x + 0.5 - c) * (x + 0.5 - c) < 1 ? DW[1] : A[1]) : B && seg(x, z) % 2 ? B[2] : A[y < 2 ? 1 : 3]);
    }
    for (let k = 0; k < roofH; k++) {                                                          // cone: radius shrinks to 0
      const rr = (r + 1) * (1 - k / roofH);
      if (d <= rr && d > rr - 1.8) g.set(x, wallH + k, z, B && seg(x, z) % 2 ? B[3] : k % 5 === 0 ? A[2] : A[3]);
    }
    if (d <= r + 1.2 && d > r - 0.6) {                                                           // valance with scallops
      const sc = seg(x, z) * 2 + (hash(x, z) < 0.5 ? 0 : 1);
      for (let y = wallH - 3; y < wallH + 1; y++) if (y >= wallH - 1 || (sc + Math.floor((x + z) / 2)) % 3 !== 0) g.set(x, y, z, B ? B[2] : RAMPS.red[2]);
    }
  }
  const top = wallH + roofH;
  g.box(c - 1, top - 1, c - 1, c + 1, top + 4, c + 1, B ? RAMPS.ochre[3] : WD[2]);
  if (B) g.box(c - 2, top + 4, c - 2, c + 2, top + 6, c + 2, RAMPS.mustard[3]);
  return g;
};
/** banner on a pole: pole h voxels, a hanging swallow-tailed banner (w x bh) in ramp a with a band of ramp b */
export const bannerPole = (a: RampName = "red", b: RampName = "ochre", h = 46, w = 10, bh = 20) => {
  const g = new VoxelGrid(w + 3, h + 3, 3), A = RAMPS[a], Bb = RAMPS[b];
  g.box(0, 0, 1, 2, h + 2, 3, DW[2]); g.box(0, h + 1, 1, w + 2, h + 2, 3, DW[2]); g.box(0, h + 2, 1, 2, h + 3, 3, RAMPS.ochre[3]);
  for (let x = 2; x < w + 2; x++) for (let y = h - bh; y < h + 1; y++) {
    const tail = y < h - bh + 5 && Math.abs(x - 2 - (w - 1) / 2) < (h - bh + 5 - y) * 0.9;
    if (tail) continue;
    g.set(x, y, 2, Math.abs(x - 2 - (w - 1) / 2) < 1.6 ? Bb[3] : x === 2 || x === w + 1 ? A[1] : A[2]);
  }
  return g;
};
/** iron fire bowl on three legs with a live fire (lamp cells for bloom) */
export const brazier = () => {
  const g = new VoxelGrid(10, 14, 10);
  for (const [x, z] of [[1, 1], [8, 1], [4, 8]] as [number, number][]) g.box(x, 0, z, x + 1, 8, z + 1, GR[1]);
  for (let x = 0; x < 10; x++) for (let z = 0; z < 10; z++) { const d = Math.hypot(x - 4.5, z - 4.5); if (d < 5) { g.set(x, 7, z, GR[1]); if (d > 3.6) g.set(x, 8, z, GR[2]); } }
  for (let x = 2; x < 8; x++) for (let z = 2; z < 8; z++) if (Math.hypot(x - 4.5, z - 4.5) < 3) { g.set(x, 8, z, RAMPS.fire[1]); if (hash(x, z) < 0.5) g.lamp(x, 9, z, "#ff8a30"); if (hash(z, x) < 0.25) g.lamp(x, 10, z, "#ffc050"); }
  return g;
};

// ---------------------------------------------------------------- vineyards
/** a vine row along x, len voxels: stakes every 11 voxels (1 m), a gnarled stock at each, a training wire; winter:
 *  bare grey canes; summer: a leaf hedge (palm ramp) with dark grape clusters */
export const vineRow = (len = 110, summer = false, seed = 1) => {
  const g = new VoxelGrid(len, 18, 5), BK = RAMPS.silver, LF = RAMPS.palm;
  for (let x = 2; x < len - 2; x += 11) {
    g.box(x, 0, 2, x + 1, 17, 3, DW[2]);                                                         // stake
    const sx = x + 3 + Math.floor(hash(x, seed) * 4);
    g.box(sx, 0, 2, sx + 1, 7, 3, BK[1]); g.set(sx + 1, 6, 2, BK[1]); g.set(sx - 1, 7, 2, BK[2]); // stock
  }
  for (let x = 0; x < len; x++) g.set(x, 11, 2, GR[2]);                                           // wire
  for (let x = 0; x < len; x++) for (let y = 7; y < 17; y++) for (let z = 0; z < 5; z++) {
    if (summer) {
      const k = hash(Math.floor(x / 2) * 0.7 + seed, Math.floor(y / 2) * 1.3 + z * 0.4);
      if (y < 9 || Math.abs(z - 2) > (y < 15 ? 2 : 1) || k < 0.18) continue;
      g.set(x, y, z, y > 14 && k > 0.7 ? LF[3] : k > 0.5 ? LF[2] : LF[1]);
      if (y > 8 && y < 11 && z !== 2 && hash(x * 1.9, y + seed) < 0.12) g.set(x, y, z, RAMPS.purple[1]);   // grapes
    } else if (z === 2 && y > 7 && hash(Math.floor(x / 3) + seed, y) < 0.22 && y < 15) g.set(x, y, z, BK[2]);   // bare canes
  }
  return g;
};
