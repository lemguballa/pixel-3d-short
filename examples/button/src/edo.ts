// Edo-period Japan (1700s) voxel kit, first used by "The 47 Ronin" (2026-11-25). Our own builders in the locked look
// (baked AO, our palette; research in projects/ronin-short/ASSETS.md):
//  trees (scale 2): blackPine (cloud-pruned flat needle pads on a leaning trunk), sakura (pale pink blossom, never red);
//  castle: pineCorridor (Edo Castle's Pine Corridor: fusuma with pines on gold-leaf squares, shoji, coffered ceiling),
//    castleGate + castleWall (Ako: battered stone base, white plaster, dark kawara roofs; scale 2), plainBridge;
//  garden: maku (white cloth screens on poles), mat (one tatami), giftBox (fine);
//  town: teahouse (Kyoto: lattice front, noren, warm-lit interior, a lantern; returns { g, lit }), chochin (paper
//    lantern), bench (shogi);
//  the mansion: namakoWall (nagaya wall: namako tiles below, plaster above, barred windows, kawara coping),
//    mansionGate (a roofed gate; its two door leaves are separate: gateDoor, hinge at x = 0), charcoalShed (open front,
//    straw bales of charcoal), bale, ladder;
//  the temple: gorinto (five-ring stupa, Asano's grave), graveStone, sotoba (wooden grave tablets), incenseHolder;
//  river: woodBridge (a long, gently arched bridge on piers);
//  snowTop(g): adds a layer of snow on every exposed top (any grid).
// Every builder returns a VoxelGrid with its FRONT facing +z; grid unit = VOX (0.09 m) unless it says "scale 2" or
// sets `scale` (fine pieces). No red near any blade or fight: blossom is the sakura ramp, lanterns cream.
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const SK = RAMPS.sakura, KM = RAMPS.kmatsu, NM = RAMPS.namako, WD = RAMPS.wood, DW = RAMPS.dwood, ST = RAMPS.stone;
const SV = RAMPS.silver, WH = RAMPS.white, K = RAMPS.ink, MU = RAMPS.mustard, CR = RAMPS.cream, SL = RAMPS.slate;
const PL = RAMPS.plaster, TH = RAMPS.thatch, SN = RAMPS.snow, IN = RAMPS.indigo, GR = RAMPS.grey, MO = RAMPS.moss;
const BA = RAMPS.basalt, PE = RAMPS.peat;

const ell = (g: VoxelGrid, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, col: (x: number, y: number, z: number, d: number) => string | null) => {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry, (z + 0.5 - cz) / rz);
    if (d <= 1) { const c = col(x, y, z, d); if (c) g.set(x, y, z, c); }
  }
};
const line3 = (g: VoxelGrid, a: number[], b: number[], th: number, col: (k: number) => string) => {
  const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])) * 2) + 1;
  for (let i = 0; i <= n; i++) {
    const q = i / n, x = a[0] + (b[0] - a[0]) * q, y = a[1] + (b[1] - a[1]) * q, z = a[2] + (b[2] - a[2]) * q;
    for (let dx = 0; dx < th; dx++) for (let dz = 0; dz < th; dz++) g.set(Math.floor(x) + dx, Math.floor(y), Math.floor(z) + dz, col(i));
  }
};

// ---------------------------------------------------------------- trees (scale 2: 0.18 m voxels)
/** Japanese black pine (kuromatsu), ~6 m at scale 2: a leaning, twisting dark trunk, branches that reach out sideways
 *  and end in FLAT layered needle pads (cloud pruning: the tell), light tops, dark undersides. Base at (W/2, 0, W/2). */
export const blackPine = (seed: number) => {
  const W = 44, c = W / 2, H = 36, g = new VoxelGrid(W, H, W);
  const lx = (hash(seed, 1) - 0.5) * 0.7, lz = (hash(seed, 2) - 0.5) * 0.4;
  let px = c, pz = c;
  const trunk: [number, number, number][] = [];
  for (let y = 0; y < 26; y++) {
    px += lx * 0.5 + Math.sin(y * 0.35 + seed) * 0.25; pz += lz * 0.4;
    const th = y < 6 ? 3 : 2;
    for (let a = 0; a < th; a++) for (let b = 0; b < th; b++) g.set(Math.floor(px) + a, y, Math.floor(pz) + b, (y + a) % 3 === 0 ? BA[2] : a + b === 0 ? DW[3] : DW[2]);
    trunk.push([px, y, pz]);
  }
  const pads: [number, number, number, number][] = [[trunk[25][0], 27, trunk[25][2], 6]];
  const nb = 5 + Math.floor(hash(seed, 3) * 2);
  for (let i = 0; i < nb; i++) {
    const y = 9 + Math.floor((i / nb) * 15 + hash(seed, 10 + i) * 3), [tx, , tz] = trunk[y];
    const a = (i * 2.4 + hash(seed, 20 + i) * 1.2), d = 6 + hash(seed, 30 + i) * 9;
    const ex = tx + Math.cos(a) * d, ez = tz + Math.sin(a) * d * 0.8, ey = y + 2 + hash(seed, 40 + i) * 3;
    line3(g, [tx, y, tz], [ex, ey, ez], 1, (k) => (k % 3 ? DW[2] : BA[2]));
    pads.push([ex, ey + 1, ez, 4 + hash(seed, 50 + i) * 3]);
  }
  for (const [x, y, z, r] of pads) ell(g, x, y, z, r, 1.6, r * 0.85, (vx, vy, vz, d) => {
    if (hash(Math.floor(vx / 2) + seed * 3, Math.floor(vz / 2) * 1.7 + vy) < 0.12 && d > 0.6) return null;
    const top = vy >= y + 0.4, n = hash(Math.floor(vx / 2) * 0.7 + seed, Math.floor(vz / 2) * 1.3);
    return top ? (n < 0.4 ? KM[4] : KM[3]) : vy < y - 0.6 ? KM[1] : KM[2];
  });
  return g;
};
/** cherry tree in full bloom (~5.5 m at scale 2): a short dark trunk forking into spreading limbs, a wide airy crown of
 *  pale pink blossom clusters (lit tops, mauve undersides), dark limbs showing through gaps. Base at (W/2, 0, W/2). */
export const sakura = (seed: number) => {
  const W = 46, c = W / 2, H = 34, g = new VoxelGrid(W, H, W);
  for (let y = 0; y < 9; y++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) g.set(c - 1 + a, y, c - 1 + b, (y + b) % 4 === 0 ? BA[3] : a === 0 ? DW[3] : DW[2]);
  const blobs: [number, number, number, number][] = [];
  const nb = 5 + Math.floor(hash(seed, 1) * 2);
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * Math.PI * 2 + hash(seed, 10 + i) * 0.8, d = 7 + hash(seed, 20 + i) * 8, ey = 16 + hash(seed, 30 + i) * 9;
    const ex = c + Math.cos(a) * d, ez = c + Math.sin(a) * d * 0.85;
    line3(g, [c, 8, c], [ex, ey, ez], 2, (k) => (k % 4 ? DW[2] : BA[2]));
    blobs.push([ex, ey + 1, ez, 5 + hash(seed, 40 + i) * 2.5]);
    blobs.push([(ex + c) / 2, ey - 2, (ez + c) / 2, 4 + hash(seed, 50 + i) * 2]);
  }
  blobs.push([c, 25, c, 6.5]);
  for (const [x, y, z, r] of blobs) ell(g, x, y, z, r, r * 0.62, r * 0.9, (vx, vy, vz, d) => {
    if (d > 0.55 && hash(Math.floor(vx / 2) * 1.1 + seed, Math.floor(vz / 2) * 0.9 + Math.floor(vy / 2) * 0.37) < 0.3) return null;
    const n = hash(Math.floor(vx / 3) * 0.8 + seed * 2, Math.floor(vz / 3) * 1.4 + Math.floor(vy / 3));
    if (vy > y + r * 0.25) return n < 0.35 ? SK[4] : SK[3];
    if (vy < y - r * 0.25) return n < 0.5 ? SK[1] : SK[2];
    return n < 0.3 ? SK[3] : SK[2];
  });
  return g;
};

// ---------------------------------------------------------------- the castle
/** Edo Castle's Pine Corridor (Matsu no Oroka), len voxels along x, 3.2 m wide and high: polished plank floor, the
 *  back wall (z = 0) of fusuma painted with pines on gold-leaf squares (the tell), dark lacquer frames and pillars, a
 *  plaster band, a dark coffered ceiling, and the courtyard side (z = d-1) of lit shoji. Open ends (look along it).
 *  Place it with castShadow off (the camera is inside). */
export const pineCorridor = (len = 300) => {
  const D = 36, H = 36, g = new VoxelGrid(len, H, D);
  g.box(0, 0, 0, len, 1, D, (x, y, z) => (z % 4 === 0 ? WD[2] : (x + Math.floor(z / 4) * 7) % 23 === 0 ? WD[2] : WD[3]));   // planks along x
  const trunkX = (x: number) => Math.floor(x / 34);
  for (let x = 0; x < len; x++) for (let y = 1; y < H; y++) {
    const pil = x % 40 < 2, panel = (x % 40) - 2, fr = panel % 19 === 0 || panel % 19 === 18;
    let c: string;
    if (pil) c = DW[2];
    else if (y >= 25) c = y === 25 || y === 26 ? DW[1] : CR[3];                                  // nageshi + plaster band
    else if (y === 1 || y === 24 || fr) c = K[1];                                                // lacquer frames
    else {                                                                                       // gold leaf + painted pines
      const gx = (x % 5 === 0 || y % 5 === 0) ? MU[1] : hash(Math.floor(x / 5) * 0.7, Math.floor(y / 5) * 1.3) < 0.3 ? MU[3] : MU[2];
      const k = trunkX(x), tx = k * 34 + 17 + Math.round(4 * Math.sin(y * 0.3 + k)), lean = (x - tx);
      const pad = (cy: number, cx: number, r: number) => Math.hypot((x - cx) / r, (y - cy) / 2.2) < 1;
      const isPad = pad(19, tx - 8, 8) || pad(14, tx + 8, 9) || pad(21, tx + 4, 7) || pad(9, tx - 10, 7);
      const isTrunk = y < 21 && Math.abs(lean) <= 1 && y > 2;
      const isBranch = (y === 15 && x > tx && x < tx + 7) || (y === 19 && x < tx && x > tx - 7) || (y === 10 && x < tx && x > tx - 9);
      c = isTrunk || isBranch ? (lean === 1 ? BA[1] : BA[2]) : isPad ? (hash(Math.floor(x / 2), y) < 0.25 ? KM[1] : (y % 3 === 0 ? KM[3] : KM[2])) : y < 5 ? (hash(x * 0.3, 1) < 0.5 ? SK[4] : CR[4]) : gx;
    }
    g.set(x, y, 0, c); g.set(x, y, 1, pil ? DW[2] : null);
    // courtyard side: shoji (paper lit from outside) in a dark grid, pillars
    const sh = x % 40 < 2 ? DW[2] : y >= 25 ? (y < 27 ? DW[1] : CR[3]) : (x % 4 === 0 || y % 6 === 1 || y === 24) ? DW[1] : WH[3];
    g.set(x, y, D - 1, sh);
  }
  for (let x = 0; x < len; x++) for (let z = 0; z < D; z++) g.set(x, H - 1, z, (x % 10 === 0 || z % 9 === 0) ? DW[1] : DW[2]);   // coffered ceiling
  for (let x = 0; x < len; x++) { g.set(x, 1, 2, K[1]); g.set(x, 1, D - 2, DW[1]); }                                           // skirting rails
  return g;
};
/** Ako castle gate (scale 2): two battered stone bases (ishigaki: big irregular blocks, dark joints), a white plaster
 *  gate tower over the passage with a black board skirt and lattice windows, a dark kawara hip roof; the two leaves
 *  stand open against the passage walls. 60 x 16 at scale 2 = 10.8 x 2.9 m, passage 3.6 m wide, ~6.5 m high. */
export const castleGate = () => {
  const W = 60, D = 18, g = new VoxelGrid(W, 38, D);
  const stone = (x: number, y: number, z: number) => {
    const row = Math.floor(y / 3), off = (row % 2) * 3, bx = Math.floor((x + z + off) / 5);
    if (y % 3 === 2 || (x + z + off) % 5 === 0) return ST[1];
    const n = hash(bx * 0.73 + row, row * 1.31); return n < 0.3 ? ST[2] : n < 0.8 ? ST[3] : SV[3];
  };
  for (let y = 0; y < 16; y++) {
    const ins = Math.floor((15 - y) / 4) - 3;                                                   // battered: wider at the foot
    const a = Math.max(0, 1 + ins), z0 = Math.max(0, 1 + ins), z1 = D - Math.max(0, 1 + ins);
    g.box(a, y, z0, 21, y + 1, z1, stone); g.box(39, y, z0, W - a, y + 1, z1, stone);
  }
  for (let x = 21; x < 39; x++) for (let z = 1; z < D - 1; z++) g.set(x, 0, z, (x + z) % 3 ? PE[3] : PE[2]);   // passage floor
  // the open leaves against the passage sides
  for (const s of [21, 38]) g.box(s, 1, 2, s + 1, 14, 9, (x, y, z) => (y % 4 === 0 || z === 2 ? K[1] : DW[2]));
  // tower
  g.box(2, 16, 2, W - 2, 27, D - 2, (x, y, z) => {
    if (y < 19) return (x + z) % 3 === 0 ? DW[1] : DW[2];                                       // board skirt
    if (y === 19 || y === 26) return DW[1];
    return hash(Math.floor(x / 3) * 0.4, y * 0.9) < 0.06 ? PL[3] : WH[3];
  });
  g.box(21, 15, 1, 39, 16, D - 1, DW[1]);                                                       // the beam over the passage
  for (const wx of [8, 26, 44]) g.box(wx, 21, D - 2, wx + 8, 25, D - 1, (x) => ((x - wx) % 2 === 0 ? K[1] : DW[3]));  // lattice windows
  for (let k = 0; k < 12; k++) {                                                                 // hip roof
    const y = 27 + k, x0 = -1 + 2 * k, x1 = W + 1 - 2 * k, z0 = -1 + k, z1 = D + 1 - k;
    if (z1 - z0 < 3) { g.box(Math.max(0, x0 - 2), y, Math.max(0, z0 - 1), Math.min(W, x1 + 2), y + 1, Math.min(D, z1 + 1), BA[2]); break; }
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
      const edge = x < x0 + 2 || x >= x1 - 2 || z < z0 + 1 || z >= z1 - 1;
      if (edge || k === 0) g.set(x, y, z, k === 0 && (z === z0 || z === z1 - 1) ? GR[1] : (x + z) % 2 ? SL[1] : SL[2]);
    }
  }
  return g;
};
/** castle wall (scale 2), len along x: a battered stone base 0..10, a white plaster dobei wall with a tile coping */
export const castleWall = (len = 60) => {
  const D = 12, g = new VoxelGrid(len, 20, D);
  for (let y = 0; y < 11; y++) {
    const ins = Math.floor((10 - y) / 4) - 2, z0 = Math.max(0, 1 + ins), z1 = D - Math.max(0, 1 + ins);
    g.box(0, y, z0, len, y + 1, z1, (x, yy, z) => ((yy % 3 === 2 || (x + (Math.floor(yy / 3) % 2) * 3) % 5 === 0) ? ST[1] : hash(Math.floor(x / 5) * 0.7 + yy, 3) < 0.5 ? ST[2] : ST[3]));
  }
  g.box(0, 11, 4, len, 16, 8, (x, y) => (y === 11 ? ST[2] : hash(Math.floor(x / 4) * 0.3, y) < 0.06 ? PL[3] : WH[3]));
  for (let x = 6; x < len; x += 10) g.box(x, 13, 7, x + 2, 15, 8, K[1]);                      // loopholes (sama)
  g.box(0, 16, 3, len, 17, 9, (x) => (x % 2 ? SL[1] : SL[2])); g.box(0, 17, 5, len, 18, 7, BA[2]);
  return g;
};
/** a plain plank bridge (VOX), len along z, w wide, deck at y = 6, low rails, posts down into the water */
export const plainBridge = (len = 140, w = 34) => {
  const g = new VoxelGrid(w, 20, len);
  g.box(0, 6, 0, w, 7, len, (x, y, z) => (z % 3 === 0 ? WD[1] : x % 11 === 0 ? WD[2] : WD[3]));
  for (let z = 4; z < len; z += 24) for (const x of [1, w - 3]) g.box(x, 0, z, x + 2, 6, z + 2, DW[2]);
  for (const x of [0, w - 1]) { g.box(x, 7, 0, x + 1, 8, len, (xx, y, z) => (z % 12 < 1 ? DW[2] : WD[2])); g.box(x, 11, 0, x + 1, 12, len, DW[2]); for (let z = 0; z < len; z += 12) g.box(x, 7, z, x + 1, 12, z + 1, DW[2]); }
  return g;
};

// ---------------------------------------------------------------- the garden (seppuku enclosure)
/** maku: white cloth screens (1.7 m) hung from a rope between dark poles every 2 m, panel seams, along x */
export const maku = (len = 66) => {
  const g = new VoxelGrid(len, 21, 2);
  for (let x = 0; x < len; x++) for (let y = 2; y < 19; y++) g.set(x, y, 1, x % 22 < 1 ? null : x % 6 === 0 ? WH[1] : (y === 17 || y === 4) ? WH[2] : WH[3]);
  for (let x = 0; x < len; x += 22) g.box(x, 0, 0, x + 1, 21, 1, DW[1]);
  g.box(0, 19, 0, len, 20, 1, DW[2]);
  return g;
};
/** one tatami mat (0.9 x 1.8 m) with a dark cloth border, lying flat, long side along x */
export const mat = () => {
  const g = new VoxelGrid(20, 1, 10);
  g.box(0, 0, 0, 20, 1, 10, (x, y, z) => (z === 0 || z === 9 ? K[2] : x % 2 ? TH[3] : TH[4]));
  return g;
};
/** a gift on a sanbo stand: lacquered stand, a white-wrapped box tied with a gold cord (fine: 2.25 cm voxels, ~0.36 m) */
export const giftBox = () => {
  const g = new VoxelGrid(16, 14, 16);
  g.box(2, 0, 2, 14, 5, 14, (x, y, z) => (y === 4 ? K[2] : (x > 4 && x < 11 && y < 4 && (z === 2 || z === 13)) ? null : K[1]));
  g.box(1, 5, 1, 15, 6, 15, K[2]);
  g.box(4, 6, 4, 12, 12, 12, (x, y, z) => (x === 8 || z === 8 || y === 11 && (x === 7 || x === 9) ? MU[3] : WH[3]));
  g.scale = 0.25;
  return g;
};

// ---------------------------------------------------------------- Kyoto teahouses
/** paper lantern (chochin, ~0.5 m): cream ribbed paper glowing warm, dark wood top and bottom, hanging hook */
export const chochin = () => {
  const g = new VoxelGrid(5, 8, 5);
  g.box(1, 0, 1, 4, 1, 4, K[1]); g.box(1, 7, 1, 4, 8, 4, K[1]);
  for (let y = 1; y < 7; y++) for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) {
    const edge = x === 0 || x === 4 || z === 0 || z === 4, corner = (x === 0 || x === 4) && (z === 0 || z === 4);
    if (!edge || (corner && (y === 1 || y === 6))) continue;
    if (y % 2 === 0) g.set(x, y, z, CR[3]); else g.lamp(x, y, z, "#ffcf8a");
  }
  return g;
};
/** a two-storey Kyoto teahouse (front +z), w x d voxels: dark wood lattice front (koshi) glowing warm from inside at
 *  night, an indigo noren over the door, a low upper storey with mushiko slits, kawara eave and roof. Returns the grid. */
export const teahouse = (seed: number, w = 64, d = 48, night = true) => {
  const S1 = 26, S2 = 17, E = 4, g = new VoxelGrid(w + 2 * E, S1 + S2 + 18, d + 2 * E);
  const x0 = E, x1 = E + w, z0 = E, z1 = E + d, mid = Math.floor((x0 + x1) / 2) + (seed % 2 ? 9 : -9);
  g.box(x0, 0, z0, x1, S1, z1, (x, y) => (y < 2 ? ST[2] : y >= S1 - 2 || (x - x0) % 16 === 0 ? DW[1] : (x % 3 === 0 ? DW[2] : WD[1])));
  g.box(x0 + 2, S1, z0 + 2, x1 - 2, S1 + S2, z1 - 2, (x, y) => (y === S1 || y >= S1 + S2 - 2 || (x - x0) % 16 === 0 ? DW[1] : hash(x * 0.21 + seed, y * 0.3) < 0.05 ? PL[2] : PL[3]));
  // the ground-floor front: lattice slats over a lit interior (lamp cells behind), a doorway with the noren
  for (let x = x0 + 1; x < x1 - 1; x++) for (let y = 3; y < 22; y++) {
    const door = Math.abs(x - mid) <= 6;
    if (door) { g.set(x, y, z1 - 1, y > 15 ? (Math.abs(x - mid) % 4 === 0 ? IN[1] : IN[2]) : null); if (y <= 15) g.set(x, y, z1 - 3, DW[0]); continue; }
    if (x % 2 === 0) g.set(x, y, z1, DW[1]);
    if (night && y > 6 && y < 20) g.lamp(x, y, z1 - 2, "#f0b060"); else g.set(x, y, z1 - 2, CR[3]);
    g.set(x, y, z1 - 1, null);
  }
  for (let x = x0 + 2; x < x1 - 2; x++) for (let y = S1 + 5; y < S1 + 11; y++) g.set(x, y, z1 - 2, x % 2 === 0 ? DW[1] : night ? null : PL[2]);   // mushiko slits
  if (night) for (let x = x0 + 3; x < x1 - 3; x += 2) for (let y = S1 + 6; y < S1 + 10; y++) g.lamp(x, y, z1 - 4, "#e8a050");
  for (let k = 0; k < E + 2; k++) for (let x = x0 - E; x < x1 + E; x++) g.set(x, S1 + Math.floor(k / 2), z1 + E - 1 - k, k % 2 ? SL[1] : SL[2]);   // eave
  const top = S1 + S2;
  for (let k = 0; ; k++) {
    const y = top + k, za = z0 - E + 2 * k, zb = z1 + E - 2 * k;
    if (zb - za < 2) { g.box(x0 - E, y, za - 1, x1 + E, y + 1, zb + 1, BA[2]); break; }
    for (let x = x0 - E; x < x1 + E; x++) for (let z = za; z < zb; z++) if (z < za + 2 || z >= zb - 2 || x < x0 - E + 1 || x >= x1 + E - 1) g.set(x, y, z, (x + k) % 3 === 0 ? SL[1] : SL[2]);
  }
  return g;
};
/** a shogi bench (~1.6 x 0.6 m, 0.42 m high), cream cloth on top */
export const bench = () => {
  const g = new VoxelGrid(18, 5, 7);
  for (const [x, z] of [[1, 1], [16, 1], [1, 5], [16, 5]]) g.box(x, 0, z, x + 1, 4, z + 1, DW[2]);
  g.box(0, 4, 0, 18, 5, 7, (x) => (x % 4 === 0 ? CR[2] : CR[3]));
  return g;
};

// ---------------------------------------------------------------- Kira's mansion
/** a nagaya wall (VOX) along x, 4.3 m: stone footing, namako tiles (blue-black squares in a white diagonal plaster
 *  grid: the tell) to ~1.6 m, white plaster above with barred windows, a kawara coping. Thickness 1.4 m. */
export const namakoWall = (len = 220, windows = true) => {
  const D = 16, H = 48, g = new VoxelGrid(len, H, D);
  g.box(0, 0, 1, len, 3, D - 1, (x, y) => (x % 7 === 0 || y === 2 ? ST[1] : ST[2]));
  g.box(0, 3, 2, len, 38, D - 2, (x, y, z) => {
    const u = x + y, v = x - y + 400;
    if (y < 19) return u % 6 === 0 || v % 6 === 0 ? WH[3] : hash(Math.floor(u / 6) * 0.7, Math.floor(v / 6) * 1.1) < 0.3 ? NM[2] : NM[1];
    if (y === 19 || y === 37) return DW[1];
    return hash(Math.floor(x / 3) * 0.37, y * 0.71) < 0.05 ? PL[3] : WH[3];
  });
  if (windows) for (let wx = 18; wx < len - 18; wx += 44) for (const z of [D - 2, 1]) for (let x = wx; x < wx + 12; x++) for (let y = 25; y < 33; y++) g.set(x, y, z, x === wx || x === wx + 11 || y === 25 || y === 32 ? DW[1] : (x - wx) % 2 === 1 ? K[1] : K[0]);
  for (let k = 0; k < 6; k++) for (let x = 0; x < len; x++) { const y = 38 + Math.floor(k / 2); g.set(x, y, k, k % 2 ? SL[1] : SL[2]); g.set(x, y, D - 1 - k, k % 2 ? SL[1] : SL[2]); }
  for (let z = 6; z < D - 6; z++) for (let x = 0; x < len; x++) { g.set(x, 41, z, SL[2]); g.set(x, 42, z, BA[2]); }
  return g;
};
/** a roofed mansion gate (VOX), 5 m wide, passage 3 m: two dark posts, a heavy lintel, a gabled kawara roof (front +z).
 *  The doors are separate (gateDoor): hinge them at x = +-1.35 m. */
export const mansionGate = () => {
  const W = 56, D = 18, g = new VoxelGrid(W, 50, D);
  for (const x of [10, 44]) g.box(x, 0, 6, x + 3, 38, 12, DW[2]);
  g.box(6, 35, 5, W - 6, 39, 13, DW[1]);
  g.box(0, 0, 7, 10, 38, 11, (x, y) => (y < 3 ? ST[2] : y < 19 ? ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0 ? WH[3] : NM[1]) : WH[3]));
  g.box(W - 10, 0, 7, W, 38, 11, (x, y) => (y < 3 ? ST[2] : y < 19 ? ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0 ? WH[3] : NM[1]) : WH[3]));
  for (let k = 0; k < 11; k++) {
    const y = 39 + k, z0 = -1 + k, z1 = D + 1 - k;
    if (z1 - z0 < 2) break;
    for (let x = -1; x < W + 1; x++) for (let z = z0; z < z1; z++) if (z < z0 + 2 || z >= z1 - 2 || x === -1 || x === W) g.set(x, y, z, (x + k) % 2 ? SL[1] : SL[2]);
  }
  g.box(0, 49, 8, W, 50, 10, BA[2]);
  return g;
};
/** one gate door leaf (VOX): 1.5 m x 3.1 m of heavy planks with iron bands and studs; hinge edge at x = 0 */
export const gateDoor = () => {
  const g = new VoxelGrid(17, 34, 2);
  g.box(0, 0, 0, 17, 34, 2, (x, y, z) => (y % 11 === 3 ? (x % 3 === 0 && z === 1 ? GR[3] : K[1]) : x % 4 === 0 ? DW[1] : DW[2]));
  return g;
};
/** the charcoal shed (VOX), 2.3 x 1.8 m, 2.2 m to the eaves: board walls, a shingle lean-to roof, the front (+z) open
 *  (a sliding door is separate: shedDoor), straw bales of charcoal stacked inside, loose charcoal on the floor */
export const charcoalShed = () => {
  const W = 26, D = 20, g = new VoxelGrid(W, 30, D + 3);
  g.box(0, 0, 0, W, 1, D, (x, z) => ((x + z) % 3 ? PE[1] : PE[2]));
  g.box(0, 1, 0, W, 24, 1, (x) => (x % 3 === 0 ? DW[1] : WD[1])); g.box(0, 1, 0, 1, 24, D, (x, y, z) => (z % 3 === 0 ? DW[1] : WD[1])); g.box(W - 1, 1, 0, W, 24, D, (x, y, z) => (z % 3 === 0 ? DW[1] : WD[1]));
  g.box(0, 1, D - 1, 3, 24, D, DW[2]); g.box(W - 3, 1, D - 1, W, 24, D, DW[2]); g.box(0, 22, D - 1, W, 24, D, DW[2]);
  for (let z = -1; z < D + 3; z++) { const y = 26 - Math.floor((z + 1) / 4); for (let x = -1; x <= W; x++) g.set(x, y, Math.max(0, z), (x + z) % 3 === 0 ? DW[1] : DW[2]); }
  for (const [bx, by, bz] of [[3, 1, 2], [10, 1, 2], [17, 1, 2], [6, 6, 2], [13, 6, 2], [3, 1, 9], [17, 1, 10], [9, 11, 2]]) g.stamp(bale(), bx, by, bz);
  for (let i = 0; i < 26; i++) g.set(4 + Math.floor(hash(i, 1) * 18), 1, 12 + Math.floor(hash(i, 2) * 6), i % 2 ? BA[1] : K[1]);
  return g;
};
/** a straw bale of charcoal (tawara, VOX): 0.55 m long, round, thatch with binding rings, black at the ends */
export const bale = () => {
  const g = new VoxelGrid(6, 5, 6);
  for (let x = 0; x < 6; x++) for (let y = 0; y < 5; y++) for (let z = 0; z < 6; z++) {
    if (Math.hypot(y - 2, (x - 2.5) * 0.8) > 2.6) continue;
    g.set(x, y, z, z === 0 || z === 5 ? (Math.hypot(y - 2, x - 2.5) < 1.6 ? K[1] : TH[1]) : z === 2 || z === 4 ? TH[1] : (x + y) % 2 ? TH[2] : TH[3]);
  }
  return g;
};
/** the shed's sliding door (VOX): 1.2 x 2 m boards */
export const shedDoor = () => { const g = new VoxelGrid(13, 22, 1); g.box(0, 0, 0, 13, 22, 1, (x, y) => (y % 10 === 2 || x === 0 ? DW[1] : x % 3 ? WD[1] : DW[2])); return g; };
/** a bamboo / wooden ladder (VOX), h voxels, rungs every 3 */
export const ladder = (h = 44) => {
  const g = new VoxelGrid(6, h, 1);
  for (let y = 0; y < h; y++) { g.set(0, y, 0, TH[2]); g.set(5, y, 0, TH[2]); if (y % 4 === 2) for (let x = 1; x < 5; x++) g.set(x, y, 0, TH[1]); }
  return g;
};

// ---------------------------------------------------------------- Sengaku-ji
/** a gorinto (five-ring stupa; Asano's grave), ~1.9 m on a 3-step base: cube, sphere, pyramid roof, half-moon, jewel */
export const gorinto = () => {
  const W = 17, g = new VoxelGrid(W, 24, W), c = 8.5;
  const lich = (x: number, y: number, z: number) => (hash(Math.floor(x / 2) + y * 0.3, Math.floor(z / 2) * 1.7) < 0.15 ? MO[2] : hash(x * 0.7 + y, z) < 0.5 ? ST[2] : ST[3]);
  g.box(0, 0, 0, W, 2, W, lich); g.box(2, 2, 2, W - 2, 4, W - 2, lich);
  g.box(4, 4, 4, W - 4, 10, W - 4, lich);                                                  // chi: cube
  ell(g, c, 12.5, c, 4, 2.8, 4, (x, y, z) => lich(x, y, z));                                // sui: sphere
  for (let k = 0; k < 4; k++) g.box(3 + k, 15 + k, 3 + k, W - 3 - k, 16 + k, W - 3 - k, k === 0 ? ST[2] : lich(k, 15 + k, 1));   // ka: roof
  ell(g, c, 20, c, 2.4, 1.2, 2.4, (x, y, z) => lich(x, y, z));                              // fu: half-moon
  ell(g, c, 22.2, c, 1.4, 1.6, 1.4, () => ST[3]);                                           // ku: jewel
  return g;
};
/** a ronin's grave (VOX): a low stone base and a square shaft (~1.1 m), a flower slot either side, lichen spots */
export const graveStone = (seed: number) => {
  const g = new VoxelGrid(9, 13, 9), h = 11 + Math.floor(hash(seed, 1) * 2);
  const c = (x: number, y: number, z: number) => (hash(Math.floor(x / 2) + seed + y * 0.2, z * 0.7) < 0.12 ? MO[2] : (x + y) % 5 === 0 ? ST[2] : ST[3]);
  g.box(0, 0, 0, 9, 2, 9, c); g.box(3, 2, 3, 6, h, 6, c); g.set(4, h, 4, ST[3]);
  g.box(1, 2, 7, 2, 4, 8, DW[2]); g.box(7, 2, 7, 8, 4, 8, DW[2]);
  return g;
};
/** sotoba: a row of tall thin wooden grave tablets with notched tops (VOX), weathered grey-brown, leaning a little */
export const sotoba = (n = 5, seed = 1) => {
  const g = new VoxelGrid(n * 3, 26, 2);
  for (let i = 0; i < n; i++) { const h = 15 + Math.floor(hash(seed, i) * 5), x = i * 3; g.box(x, 0, 0, x + 2, h, 1, (xx, y) => (y > h - 5 && (h - y) % 2 === 0 ? null : hash(i + seed, y * 0.3) < 0.5 ? SV[1] : SV[2])); }
  return g;
};
/** an incense holder (koro): a small stone basin on a pedestal, ash inside (VOX, ~0.5 m) */
export const incenseHolder = () => {
  const g = new VoxelGrid(5, 6, 5);
  g.box(1, 0, 1, 4, 3, 4, ST[2]); g.box(0, 3, 0, 5, 5, 5, ST[3]); g.box(1, 4, 1, 4, 5, 4, GR[4]);
  return g;
};

// ---------------------------------------------------------------- the river
/** a long wooden bridge (scale 2), len along z, gently arched (rise 8 voxels), deck w wide, pier bents every 8 m */
export const woodBridge = (len = 300, w = 22, rise = 8) => {
  const g = new VoxelGrid(w, 30, len), yAt = (z: number) => 14 + Math.round(rise * Math.sin((Math.PI * z) / (len - 1)));
  for (let z = 0; z < len; z++) {
    const y = yAt(z);
    for (let x = 0; x < w; x++) g.set(x, y, z, x === 0 || x === w - 1 ? DW[2] : z % 2 ? WD[2] : WD[3]);
    for (const x of [0, w - 1]) { g.set(x, y + 1, z, z % 12 === 0 ? DW[2] : null); g.set(x, y + 3, z, DW[3]); if (z % 6 === 0) g.set(x, y + 2, z, DW[2]); }
    if (z % 44 === 6) for (const x of [2, Math.floor(w / 2), w - 3]) for (let yy = 0; yy < y; yy++) g.set(x, yy, z, yy < 4 ? DW[1] : DW[2]);
  }
  return g;
};
export const bridgeDeckY = (len: number, z: number, rise = 8) => 14 + Math.round(rise * Math.sin((Math.PI * z) / (len - 1))) + 1;

// ---------------------------------------------------------------- snow
/** add `depth` layers of snow on every exposed top cell of a grid (roofs, walls, branches); thin and patchy at the edges */
export const snowTop = (g: VoxelGrid, depth = 1, seed = 1, cover = 0.92) => {
  for (let x = 0; x < g.w; x++) for (let z = 0; z < g.d; z++) {
    for (let y = g.h - 1; y >= 0; y--) {
      if (!g.solid(x, y, z)) continue;
      if (hash(Math.floor(x / 2) * 0.37 + seed, Math.floor(z / 2) * 0.91) > cover) break;
      for (let k = 1; k <= depth; k++) if (y + k < g.h && !g.solid(x, y + k, z)) g.set(x, y + k, z, k === depth ? (hash(x * 0.3, z * 0.7 + seed) < 0.3 ? SN[3] : SN[4]) : SN[3]);
      break;
    }
  }
  return g;
};
