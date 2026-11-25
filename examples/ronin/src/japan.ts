// 1940s Japan voxel kit (first used by "The Man Who Survived Both Atomic Bombs", 2026-11-08). Our own builders in the
// locked look (baked AO, our palette): wooden town houses with dark kawara tile roofs, a shipyard slip with a hull and
// a gantry crane, a concrete office block, a railway (track segment, steam locomotive, carriage with open windows),
// office and home props (desk, chair, filing cabinet, tatami, shoji window, certificate, paper crane) and a voxel
// mushroom cloud. Every builder returns a VoxelGrid with its FRONT facing +z (rotate with VoxelGrid.rotated()).
// Grid unit = VOX (0.09 m) unless a builder says it is meant to be placed scaled up (object().scale).
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const DW = RAMPS.dwood, WD = RAMPS.wood, CR = RAMPS.cream, SL = RAMPS.slate, ST = RAMPS.stone, GR = RAMPS.grey, WH = RAMPS.white;

// ---------------------------------------------------------------- town house
export type JHouseOpts = {
  w: number; d: number; storeys?: 1 | 2; shop?: boolean; noren?: string; hip?: boolean;
  /** "plaster" (cream panels in a timber grid, default) or "board" (dark weathered boards: poorer houses, sheds) */
  walls?: "plaster" | "board";
  /** roof tile ramp (default slate = blue-grey kawara); "stone" = grey, "dwood" = dark brown-black */
  roof?: "slate" | "stone" | "dwood";
};
/** machiya-style town house: stone footing, wood board skirt, cream plaster panels in a dark timber grid, lattice
 *  windows, sliding door (or a shop front with a noren curtain), optional upper storey, dark tiled roof with eaves */
export const jhouse = (seed: number, o: JHouseOpts) => {
  const S1 = 26, S2 = o.storeys === 2 ? 20 : 0, E = 4;                     // storey heights, eave overhang
  const roofH = Math.ceil((o.d / 2 + E) / 2) + 3;
  const g = new VoxelGrid(o.w + 2 * E, S1 + S2 + roofH + 4, o.d + 2 * E);
  const x0 = E, z0 = E, x1 = E + o.w, z1 = E + o.d;
  const RF = RAMPS[o.roof ?? "slate"];
  const wall = (x: number, y: number, z: number, top: number) => {
    const u = x === x0 || x === x1 - 1 ? z : x;                               // along-wall coordinate
    if (y < 2) return ST[2];
    if (y < 9) return u % 3 === 0 ? WD[1] : WD[2];                           // board skirt
    if (u % 9 === 0 || y === 9 || y >= top - 2) return DW[2];               // posts + beams
    if (o.walls === "board") return u % 3 === 0 ? DW[2] : hash(seed + u * 0.31, Math.floor(y / 4)) < 0.3 ? DW[3] : WD[1]; // boards
    return hash(seed + u * 0.13, y * 0.37) < 0.05 ? CR[2] : CR[3];          // plaster
  };
  g.box(x0, 0, z0, x1, S1, z1, (x, y, z) => wall(x, y, z, S1));
  if (S2) g.box(x0 + 2, S1, z0 + 2, x1 - 2, S1 + S2, z1 - 2, (x, y, z) => wall(x, y - S1 + 9, z, S2 + 9));
  // front: door / shop opening + lattice windows
  const mid = Math.floor((x0 + x1) / 2);
  if (o.shop) {
    g.box(mid - 9, 2, z1 - 1, mid + 9, 22, z1, null);
    g.box(mid - 9, 2, z1 - 3, mid + 9, 22, z1 - 1, DW[1]);                  // dim interior
    for (let x = mid - 9; x < mid + 9; x++) for (let y = 15; y < 22; y++) g.set(x, y, z1, (x - mid + 9) % 6 === 0 ? RAMPS.blue[1] : RAMPS.blue[2]); // noren
  } else {
    g.box(mid - 5, 2, z1 - 1, mid + 5, 22, z1, (x, y) => ((x - mid) % 3 === 0 || y % 5 === 0 ? DW[2] : CR[4]));
  }
  for (const wx of [x0 + 5, x1 - 13]) if (Math.abs(wx - mid) > 12)
    g.box(wx, 11, z1, wx + 8, 19, z1 + 1, (x) => ((x - wx) % 2 === 0 ? DW[1] : null));
  if (S2) for (let wx = x0 + 6; wx < x1 - 12; wx += 14) g.box(wx, S1 + 6, z1 - 2, wx + 8, S1 + 13, z1 - 1, (x, y) => ((x - wx) % 2 === 0 || y === S1 + 9 ? DW[1] : CR[4]));
  // eave roof over the ground floor (front + back), then the main roof
  const eave = (y0: number, inset: number) => {
    for (let k = 0; k < E + 2; k++) for (let x = x0 - E + inset; x < x1 + E - inset; x++) {
      g.set(x, y0 + Math.floor(k / 2), z1 + E - 1 - k, k % 2 ? RF[1] : RF[2]);
      g.set(x, y0 + Math.floor(k / 2), z0 - E + k, k % 2 ? RF[1] : RF[2]);
    }
  };
  if (S2) eave(S1, 0);
  const top = S1 + S2, rx0 = S2 ? x0 + 2 - E : x0 - E, rx1 = S2 ? x1 - 2 + E : x1 + E, rz0 = S2 ? z0 + 2 - E : z0 - E, rz1 = S2 ? z1 - 2 + E : z1 + E;
  for (let k = 0; ; k++) {                                                   // gable (or hip) stepping 2 per layer
    const y = top + k, za = rz0 + 2 * k, zb = rz1 - 2 * k;
    const xa = o.hip ? rx0 + 2 * k : rx0, xb = o.hip ? rx1 - 2 * k : rx1;
    if (zb - za < 2 || xb - xa < 2) { for (let x = xa - 1; x <= xb; x++) for (let z = za - 1; z <= zb; z++) g.set(x, y, z, RF[0]); break; }
    for (let x = xa; x < xb; x++) for (let z = za; z < zb; z++) {
      const edge = z < za + 2 || z >= zb - 2 || x < xa + 2 || x >= xb - 2;
      if (edge) g.set(x, y, z, (x + k) % 3 === 0 ? RF[1] : RF[2]);
      else if (!o.hip && (x === xa || x === xb - 1)) g.set(x, y, z, DW[2]);  // gable ends
    }
  }
  return g;
};

/** long dockside warehouse: dark board walls, big sliding doors, low gable roof (period-correct, unlike officeBlock) */
export const warehouse = (seed: number, w = 140, d = 60) => {
  const g = jhouse(seed, { w, d, walls: "board", roof: "stone" });
  const m = Math.floor(g.w / 2), z1 = g.d - 4;
  for (const dx of [-30, 0, 30]) g.box(m + dx - 8, 2, z1 - 1, m + dx + 8, 22, z1, (x) => (x % 4 === 0 ? DW[1] : DW[2]));
  return g;
};
/** wooden plank fence along x (front +z), posts every 8 */
export const fence = (len = 60, h = 12) => {
  const g = new VoxelGrid(len, h, 2);
  g.box(0, 0, 0, len, h, 1, (x, y) => (x % 8 === 0 ? DW[1] : y === h - 1 ? DW[1] : x % 2 ? WD[1] : WD[2]));
  return g;
};
/** stone lantern (toro) */
export const stoneLantern = () => {
  const g = new VoxelGrid(7, 14, 7);
  g.box(1, 0, 1, 6, 2, 6, ST[2]); g.box(3, 2, 3, 4, 8, 4, ST[3]); g.box(1, 8, 1, 6, 11, 6, ST[3]);
  g.lamp(3, 9, 3, "#ffd890"); g.box(0, 11, 0, 7, 12, 7, ST[2]); g.box(2, 12, 2, 5, 14, 5, ST[2]);
  return g;
};

// ---------------------------------------------------------------- concrete office block
/** 3-storey concrete office (the Mitsubishi office in Nagasaki): grey walls, window grid, entrance, flat roof.
 *  CAUTION: alone among wooden houses it reads as modern. Use it only where the story has such a building, and
 *  give it company (other masonry, a factory yard), or use warehouse() for a period dockside building. */
export const officeBlock = (w = 120, d = 70, floors = 3) => {
  const FH = 34, g = new VoxelGrid(w, floors * FH + 4, d + 2);
  g.box(0, 0, 0, w, floors * FH + 2, d, (x, y, z) => (y % FH < 2 ? ST[2] : hash(x * 0.1 + z * 0.13, y * 0.07) < 0.04 ? ST[2] : ST[3]));
  for (let f = 0; f < floors; f++) for (let wx = 8; wx < w - 14; wx += 16) {
    const y0 = f * FH + 12;
    if (f === 0 && Math.abs(wx + 7 - w / 2) < 14) continue;
    g.box(wx, y0, d - 1, wx + 10, y0 + 14, d, (x, y) => (x === wx + 5 || y === y0 + 7 ? GR[1] : SL[1]));
    g.box(wx - 1, y0 - 1, d, wx + 11, y0, d + 1, ST[4]);                       // sill
  }
  const m = Math.floor(w / 2);
  g.box(m - 9, 2, d - 2, m + 9, 26, d, null); g.box(m - 9, 2, d - 3, m + 9, 26, d - 2, DW[1]);
  g.box(m - 12, 26, d - 2, m + 12, 28, d + 2, ST[2]);                         // entrance canopy
  g.box(0, floors * FH + 2, 0, w, floors * FH + 4, d, (x, _y, z) => (x === 0 || z === 0 || x === w - 1 || z === d - 1 ? ST[2] : null));
  return g;
};

// ---------------------------------------------------------------- shipyard (build these and place them object().scale = 2)
/** ship hull on a slip, length L (x), beam B (z): grey topsides, red bottom, a deck house; meant for scale 2 */
export const shipHull = (L = 180, B = 30, H = 30) => {
  const g = new VoxelGrid(L, H + 14, B);
  for (let x = 0; x < L; x++) {
    const bow = Math.min(1, (L - 1 - x) / 40), stern = Math.min(1, x / 10);
    const half = (B / 2) * Math.sqrt(Math.min(bow, stern));
    for (let y = 0; y < H; y++) {
      const h2 = half * (0.55 + 0.45 * (y / H));
      for (let z = 0; z < B; z++) if (Math.abs(z - B / 2 + 0.5) <= h2) g.set(x, y, z, y < H * 0.45 ? RAMPS.red[1] : y === H - 1 ? GR[3] : GR[2]);
    }
  }
  g.box(16, H, 8, 40, H + 12, B - 8, (x, y) => (y === H + 8 && x % 3 === 0 ? SL[1] : CR[3]));
  return g;
};
/** gantry crane: two lattice legs and a long boom; meant for scale 2 */
export const gantryCrane = (span = 60, h = 70) => {
  const g = new VoxelGrid(span + 10, h + 4, 8);
  const O = RAMPS.ochre;
  for (const lx of [0, span]) for (let y = 0; y < h; y++) {
    g.set(lx, y, 1, O[2]); g.set(lx + 3, y, 1, O[2]); g.set(lx, y, 6, O[2]); g.set(lx + 3, y, 6, O[2]);
    if (y % 6 === 0) for (let k = 0; k < 4; k++) { g.set(lx + k, y, 1, O[3]); g.set(lx + k, y, 6, O[3]); }
  }
  g.box(0, h, 0, span + 10, h + 4, 8, (x, y) => ((x + y) % 5 === 0 ? O[3] : y === h || y === h + 3 ? O[2] : null));
  g.box(span / 2, h - 10, 3, span / 2 + 4, h, 5, GR[1]);                       // trolley + hook line
  return g;
};

// ---------------------------------------------------------------- railway
/** one track segment along x: gravel bed, sleepers every 7 voxels, two steel rails (gauge ~1.07 m) */
export const trackSegment = (len = 140) => {
  const g = new VoxelGrid(len, 4, 30);
  g.box(0, 0, 0, len, 1, 30, (x, _y, z) => (hash(x * 0.3, z * 0.7) < 0.3 ? ST[1] : ST[2]));
  g.box(0, 1, 3, len, 2, 27, (x) => (x % 7 < 2 ? DW[2] : null));
  for (const rz of [8, 21]) g.box(0, 2, rz, len, 3, rz + 1, GR[4]);
  return g;
};
/** steam locomotive facing +x: black boiler, smokebox, chimney, cab, red wheels, cowcatcher */
export const locomotive = () => {
  const L = 150, g = new VoxelGrid(L, 46, 30), K = RAMPS.ink, R = RAMPS.red;
  for (let x = 4; x < L - 4; x++) for (const z of [5, 24]) for (let y = 4; y < 12; y++)       // frames + wheels
    if ((x % 22 > 2 && x % 22 < 18 && Math.hypot((x % 22) - 10, y - 8) < 7) || y > 9) g.set(x, y, z, Math.hypot((x % 22) - 10, y - 8) < 2 ? GR[3] : y > 9 ? K[1] : R[2]);
  g.box(2, 12, 4, L - 2, 15, 26, K[1]);                                       // running board
  for (let x = 40; x < L - 10; x++) for (let y = 15; y < 33; y++) for (let z = 4; z < 26; z++)
    if (Math.hypot(y - 24, z - 15) <= 9.5) g.set(x, y, z, x > L - 18 ? K[0] : (x % 12 === 0 ? GR[1] : K[1]));
  g.box(L - 26, 33, 12, L - 20, 42, 18, K[0]); g.box(L - 27, 42, 11, L - 19, 44, 19, K[1]);   // chimney
  g.box(78, 33, 13, 86, 37, 17, RAMPS.ochre[2]);                              // dome
  g.box(4, 15, 3, 40, 40, 27, (x, y, z) => (y > 22 && y < 32 && (z === 3 || z === 26) && x > 10 && x < 34 ? null : K[1])); // cab with side windows
  g.box(2, 40, 1, 42, 42, 29, K[0]);
  g.box(L - 4, 4, 6, L, 10, 24, (x, y) => ((x + y) % 2 ? R[2] : K[1]));       // cowcatcher
  g.lamp(L - 1, 26, 15, "#ffe8a0");
  return g;
};
/** passenger carriage along x with a row of open windows (sprites can sit behind them): brown body, grey roof */
export const carriage = (L = 170) => {
  const g = new VoxelGrid(L, 44, 30), B = RAMPS.brick;
  for (let x = 8; x < L - 8; x++) for (const z of [6, 23]) for (let y = 2; y < 9; y++) if (Math.hypot((x % 30) - 15, y - 5) < 4.5 && (x < 40 || x > L - 40)) g.set(x, y, z, GR[1]);
  g.box(0, 9, 2, L, 38, 28, (x, y, z) => {
    const win = y >= 22 && y < 33 && (x % 18) >= 4 && (x % 18) < 16 && x > 8 && x < L - 8;
    if (win && (z === 2 || z === 27)) return null;                            // open windows (both sides)
    if (z > 2 && z < 27 && x > 0 && x < L - 1 && y > 9 && y < 37) return y === 10 ? WD[1] : null; // hollow inside, floor
    return y === 21 || y === 33 ? B[3] : y < 21 ? B[1] : B[2];
  });
  for (let x = 0; x < L; x++) for (let z = 0; z < 30; z++) { const d = Math.abs(z - 14.5); if (d < 15) g.set(x, 38 + (d < 9 ? 2 : d < 13 ? 1 : 0), z, GR[2]); g.set(x, 38, z, GR[1]); }
  return g;
};

// ---------------------------------------------------------------- props (office + home)
export const officeDesk = (w = 26, d = 14) => {
  const g = new VoxelGrid(w, 9, d), M = RAMPS.mahog;
  g.box(0, 8, 0, w, 9, d, M[3]);
  g.box(0, 0, 0, 2, 8, d, M[2]); g.box(w - 9, 0, 0, w, 8, d, (x, y) => (y === 3 || y === 6 ? M[1] : x === w - 5 && (y === 1 || y === 4 || y === 7) ? RAMPS.mustard[3] : M[2]));
  g.box(2, 6, 0, w - 9, 8, 1, M[2]);                                          // modesty panel top
  g.box(4, 9, 3, 12, 10, 9, CR[4]); g.box(15, 9, 4, 19, 11, 7, DW[1]);         // papers, ink stand
  return g;
};
export const chair = (h = 10) => {
  const g = new VoxelGrid(6, h + 6, 6), M = RAMPS.mahog;
  for (const [x, z] of [[0, 0], [5, 0], [0, 5], [5, 5]]) g.box(x, 0, z, x + 1, h, z + 1, M[2]);
  g.box(0, h, 0, 6, h + 1, 6, M[3]); g.box(0, h + 1, 0, 6, h + 6, 1, (x, y) => (y === h + 5 || x === 0 || x === 5 ? M[2] : null));
  return g;
};
export const fileCabinet = () => {
  const g = new VoxelGrid(8, 15, 7);
  g.box(0, 0, 0, 8, 15, 7, (x, y, z) => (z === 6 && (y === 4 || y === 9) ? GR[1] : z === 6 && x === 4 && (y === 2 || y === 7 || y === 12) ? GR[4] : GR[2]));
  return g;
};
/** tatami floor (w x d), mats 10 x 20 with dark borders */
export const tatami = (w: number, d: number) => {
  const g = new VoxelGrid(w, 1, d), M = RAMPS.mustard;
  g.box(0, 0, 0, w, 1, d, (x, _y, z) => (x % 20 === 0 || z % 10 === 0 ? DW[2] : (x + z) % 4 === 0 ? M[2] : M[3]));
  return g;
};
/** shoji window for a back wall (front +z): cream paper panes in a wood lattice, the panes glow (lamp cells) if lit */
export const shoji = (w = 24, h = 20, lit = false) => {
  const g = new VoxelGrid(w, h, 2);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const frame = x === 0 || y === 0 || x === w - 1 || y === h - 1 || x % 6 === 0 || y % 5 === 0;
    if (frame) g.set(x, y, 1, WD[1]); else if (lit && (x + y) % 2 === 0) g.lamp(x, y, 0, "#ffe2b0"); else g.set(x, y, 0, CR[4]);
  }
  return g;
};
/** a certificate on a desk: cream paper, a black text block (no legible text), a red seal */
export const certificate = () => {
  const g = new VoxelGrid(10, 1, 13);
  g.box(0, 0, 0, 10, 1, 13, (x, _y, z) => (z > 2 && z < 9 && x > 1 && x < 8 && (x + z) % 2 === 0 ? RAMPS.ink[2] : CR[4]));
  g.box(6, 0, 9, 9, 1, 12, RAMPS.red[2]);
  return g;
};
/** folded paper crane, about 10 x 7 x 9 voxels (head toward +x) */
export const paperCrane = (col: readonly string[] = WH) => {
  const g = new VoxelGrid(12, 8, 9);
  for (let x = 2; x < 9; x++) for (let z = 3; z < 6; z++) g.set(x, 1 + (x > 3 && x < 7 ? 1 : 0), z, col[3]);   // body
  for (let k = 0; k < 4; k++) { g.set(4 - k * 0.5 | 0, 2 + k, 4, col[2]); g.set(9 + (k > 1 ? 1 : 0), 2 + k, 4, col[3]); } // tail, neck
  g.set(10, 6, 4, col[3]); g.set(11, 5, 4, col[2]);                             // head
  for (let k = 0; k < 4; k++) for (let x = 4; x < 7; x++) { g.set(x, 2 + k, 2 - (k >> 1), col[3]); g.set(x, 2 + k, 6 + (k >> 1), col[2]); } // wings
  return g;
};

// ---------------------------------------------------------------- mushroom cloud (place object().scale ~25-40, material fog off)
/** voxel mushroom cloud: stem + rolling cap; dark (smoke) or lit (fire-lit underside). Rough, never gory. */
export const mushroomCloud = (seed = 1) => {
  const g = new VoxelGrid(44, 64, 44), F = RAMPS.fire, W = WH, S = RAMPS.stone;
  for (let y = 0; y < 64; y++) for (let z = 0; z < 44; z++) for (let x = 0; x < 44; x++) {
    // colour noise in 3-voxel clusters, not per voxel: per-voxel noise shimmers when the cloud is seen far away or grows
    const dx = x - 21.5, dz = z - 21.5, r = Math.hypot(dx, dz), n = hash(seed + Math.floor(x / 3) * 0.21 + Math.floor(z / 3) * 0.17, Math.floor(y / 3) * 0.29);
    const stemR = 4.5 + 1.5 * Math.sin(y * 0.4) + (y < 6 ? (6 - y) * 1.8 : 0);
    const capY = (y - 49) / 9, capR = 20 * Math.sqrt(Math.max(0, 1 - capY * capY));
    const ring = Math.hypot(r - 13, (y - 46) * 1.4) < 5.5;
    const inCap = y > 38 && r < capR + (n - 0.5) * 3;
    if ((y <= 44 && r < stemR + (n - 0.5) * 2) || inCap || ring) {
      const under = y < 46 && (inCap || ring);
      g.set(x, y, z, under ? (n < 0.4 ? F[2] : F[3]) : y < 40 ? (n < 0.5 ? S[2] : S[3]) : n < 0.3 ? W[1] : n < 0.7 ? W[2] : W[3]);
    }
  }
  return g;
};

// ---------------------------------------------------------------- small personal objects (place at scale ~0.05-0.06: true size)
/** hanko: a personal name stamp (ivory body, red-inked end); at scale 0.06 about 13 cm tall */
export const hanko = () => {
  const g = new VoxelGrid(9, 24, 9);
  for (let y = 0; y < 22; y++) for (let x = 0; x < 9; x++) for (let z = 0; z < 9; z++) {
    const r = Math.hypot(x - 4, z - 4);
    if (r <= (y > 18 ? 3.2 : 4.2)) g.set(x, y, z, y < 2 ? RAMPS.red[2] : r > 3.4 ? CR[3] : CR[4]);
  }
  g.box(3, 22, 3, 6, 24, 6, CR[3]);
  return g;
};
/** a red ink pad in a dark lacquer case (scale ~0.06) */
export const inkPad = () => {
  const g = new VoxelGrid(18, 4, 18);
  g.box(0, 0, 0, 18, 3, 18, RAMPS.ink[2]); g.box(2, 3, 2, 16, 4, 16, RAMPS.red[2]); g.box(4, 3, 4, 14, 4, 14, RAMPS.red[1]);
  return g;
};
/** round wire glasses lying folded (scale ~0.05) */
export const glassesProp = () => {
  const g = new VoxelGrid(30, 3, 14), K = RAMPS.ink[1];
  for (const cx of [7, 22]) for (let x = 0; x < 30; x++) for (let z = 0; z < 14; z++) { const r = Math.hypot(x - cx, z - 7); if (r > 5 && r < 6.6) g.set(x, 1, z, K); }
  g.box(13, 1, 6, 17, 2, 7, K); g.box(1, 1, 0, 2, 2, 7, K); g.box(28, 1, 0, 29, 2, 7, K);
  return g;
};
