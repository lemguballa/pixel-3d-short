// Homeric Aegean voxel kit (Odyssey 9, the island of the Cyclopes), first used by "Nobody" (2026-11-13). Our own
// builders in the locked look (baked AO, our palette). Every builder returns a VoxelGrid with its FRONT facing +z
// (the ship: bow toward +x); grid unit = VOX (0.09 m) unless noted "scale 2" (0.18 m) or fine.
// - olive(seed) scale 2: a gnarled, split grey trunk and a low airy crown of grey-green leaves (the tells: the
//   twisted trunk and the silver-grey colour).
// - ship(furled) scale 2: a black Homeric ship (a 20-oared penteconter type, ~16 m): low black hull, the painted eye
//   at the bow (ochre + white), a forward-curving stern post, benches, a mast with a yard and the sail furled on it
//   (or set); oars are separate (oar()) so they can row. Bow at +x.
// - oar() fine; doorStone() scale 2 (a rough round boulder ~3.6 m, built round its own centre for rolling);
//   cheeseRack(seed) (wicker shelves of round cheeses), pen(len) (a wattle hurdle), pail() (a wooden milk pail),
//   bowl() fine (the big ivy-wood bowl), club() (the giant's olive trunk ~5 m, scale 2), stake() fine (the
//   sharpened, fire-hardened olive stake ~2.4 m; the glowing tip is a separate lamp), firePit(), wineSkin() fine.
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const K = RAMPS.ink, DW = RAMPS.dwood, WD = RAMPS.wood, SV = RAMPS.silver, GM = RAMPS.gum, ST = RAMPS.stone, OC = RAMPS.ochre;
const CR = RAMPS.cream, WH = RAMPS.white, TH = RAMPS.thatch, PE = RAMPS.peat, KH = RAMPS.khaki, MU = RAMPS.mustard, AD = RAMPS.adobe, GR = RAMPS.grey;

/** olive tree (scale 2: ~4.5 m): a short split trunk that twists, 3-4 limbs, low clumpy crown. Base at (W/2, 0, W/2). */
export const olive = (seed: number) => {
  const W = 30, c = W / 2, g = new VoxelGrid(W, 28, W);
  const tw = hash(seed, 1) * 6;
  for (let y = 0; y < 9; y++) for (const s of [-1, 1]) {                       // two twisting trunk strands
    const a = tw + y * 0.35 + (s < 0 ? 0 : Math.PI), r = 1.1 + (y < 3 ? 0.6 : 0);
    const x = Math.round(c + Math.cos(a) * r), z = Math.round(c + Math.sin(a) * r);
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1]]) g.set(x + dx, y, z + dz, (y + dx) % 3 === 0 ? SV[1] : dz ? SV[2] : SV[3]);
  }
  const pads: [number, number, number, number][] = [];
  const nl = 3 + Math.floor(hash(seed, 2) * 2);
  for (let i = 0; i < nl; i++) {
    const a = (i / nl) * Math.PI * 2 + hash(seed, 10 + i) * 1.2, d = 4 + hash(seed, 20 + i) * 5, ty = 12 + Math.floor(hash(seed, 30 + i) * 7);
    const ex = c + Math.cos(a) * d, ez = c + Math.sin(a) * d;
    for (let k = 0; k <= 10; k++) { const q = k / 10; g.set(Math.round(c + (ex - c) * q), Math.round(8 + (ty - 8) * q), Math.round(c + (ez - c) * q), SV[2]); }
    pads.push([ex, ty + 1, ez, 4 + hash(seed, 40 + i) * 2.5]);
  }
  pads.push([c, 20, c, 5.5]);
  for (const [mx, my, mz, mr] of pads) for (let x = Math.floor(mx - mr - 1); x <= mx + mr + 1; x++) for (let z = Math.floor(mz - mr - 1); z <= mz + mr + 1; z++) for (let y = Math.floor(my - 3); y <= my + 3; y++) {
    const d = Math.hypot((x + 0.5 - mx) / mr, (y + 0.5 - my) / 3, (z + 0.5 - mz) / mr), n = hash(Math.floor(x / 2) * 0.7 + seed, Math.floor(z / 2) * 1.3 + Math.floor(y / 2) * 0.37);
    if (d > 1 + (n - 0.5) * 0.3 || n < 0.2) continue;
    g.set(x, y, z, y >= my + 1 ? (n < 0.6 ? GM[4] : GM[3]) : n < 0.45 ? GM[1] : n < 0.85 ? GM[2] : GM[3]);
  }
  return g;
};

/** the black ship (scale 2, ~16 m long, bow toward +x). furled: sail bundled on the yard (beached / rowing). */
export const ship = (furled = true) => {
  const L = 88, B = 16, g = new VoxelGrid(L + 8, 50, B), cz = B / 2;
  const half = (x: number) => { const u = x / L; return Math.max(0, 7.2 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (u * 0.92 + 0.04)))), 0.6)); };
  const keel = (x: number) => { const u = x / L; return Math.round(2.2 * Math.pow(Math.abs(u - 0.5) * 2, 3)); };   // sheer: ends rise
  for (let x = 0; x < L; x++) {
    const hw = half(x), k = keel(x), top = 8 + k;
    for (let y = 0; y <= top; y++) {
      const w = hw * Math.min(1, 0.45 + (y / 8) * 0.6);
      for (let z = Math.floor(cz - w); z < Math.ceil(cz + w); z++) {
        const edge = z <= Math.floor(cz - w) || z >= Math.ceil(cz + w) - 1 || y === 0;
        if (!edge && y > 1) continue;                                                   // hollow hull
        g.set(x, y, z, y === top ? DW[3] : y === top - 1 ? OC[1] : (x + y) % 9 === 0 ? K[2] : K[1]);
      }
    }
    if (x % 9 === 4 && x > 10 && x < L - 12) for (let z = Math.floor(cz - hw * 0.9); z < Math.ceil(cz + hw * 0.9); z++) g.set(x, 6, z, WD[2]);   // benches
    for (let z = Math.floor(cz - hw * 0.8); z < Math.ceil(cz + hw * 0.8); z++) g.set(x, 2, z, DW[2]);                                        // floor
    // floorboards ABOVE the waterline (a hull that floats with the base ~0.75 m under water): without them the sea
    // surface showed inside the open hull ("it looks like it has water inside"). Inside the walls at that height.
    { const w4 = hw * Math.min(1, 0.45 + (4 / 8) * 0.6); for (let y = 3; y <= 4; y++) for (let z = Math.floor(cz - w4) + 1; z < Math.ceil(cz + w4) - 1; z++) g.set(x, y, z, y === 4 ? ((x + z) % 5 === 0 ? DW[3] : DW[2]) : DW[1]); }
  }
  // the ram at the bow, the eye, the stern post curling forward
  for (let x = L - 2; x < L + 6; x++) for (let z = cz - 1; z <= cz; z++) { g.set(x, 1, z, K[2]); g.set(x, 2, z, OC[1]); }
  for (const s of [-1, 1]) {
    const z = s < 0 ? Math.floor(cz - half(L - 9)) - 0 : Math.ceil(cz + half(L - 9)) - 1;
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 4; dx++) g.set(L - 11 + dx, 6 + dy, z, dy === 1 && (dx === 1 || dx === 2) ? K[0] : WH[3]);
    g.set(L - 12, 7, z, OC[3]); g.set(L - 7, 7, z, OC[3]);
  }
  for (let y = 10; y < 22; y++) { const x = Math.round(1 + Math.pow((y - 10) / 12, 2) * 6); g.set(x, y, cz - 1, K[2]); g.set(x, y, cz, K[2]); }
  for (let y = 10; y < 15; y++) { g.set(L - 1, y, cz - 1, K[2]); g.set(L - 1, y, cz, K[2]); }
  // mast + yard + sail
  const mx = Math.round(L * 0.5);
  for (let y = 2; y < 46; y++) { g.set(mx, y, cz - 1, WD[2]); g.set(mx, y, cz, WD[3]); }
  for (let z = 0; z < B; z++) { g.set(mx, 44, z, WD[2]); g.set(mx + 1, 44, z, WD[3]); }
  if (furled) for (let z = 1; z < B - 1; z++) { g.set(mx + 1, 43, z, CR[3]); g.set(mx, 43, z, CR[2]); g.set(mx + 1, 42, z, CR[2]); }
  else for (let y = 22; y < 44; y++) for (let z = 1; z < B - 1; z++) g.set(mx + 1, y, z, (z % 4 === 0) ? CR[2] : (y + z) % 7 === 0 ? CR[2] : CR[3]);
  return g;
};
/** one oar (fine 0.045 m voxels: ~4.2 m long along +x, blade at the +x end). Pivot: the grid base centre. */
export const oar = () => {
  const g = new VoxelGrid(94, 2, 3);
  for (let x = 0; x < 94; x++) g.set(x, 0, 1, WD[3]);
  for (let x = 80; x < 94; x++) for (let z = 0; z < 3; z++) g.set(x, 0, z, WD[2]);
  g.scale = 0.5; return g;
};

/** the door-stone (scale 2, ~3.6 m): a rough, slightly flattened round boulder, CENTRED: the grid is built round its
 *  middle so the object can roll (place with a child offset; see Nobody.tsx). */
export const doorStone = () => {
  const R = 10, D = 7, g = new VoxelGrid(2 * R + 2, 2 * R + 2, 2 * D + 2);
  for (let x = 0; x < 2 * R + 2; x++) for (let y = 0; y < 2 * R + 2; y++) for (let z = 0; z < 2 * D + 2; z++) {
    const d = Math.hypot((x + 0.5 - R - 1) / R, (y + 0.5 - R - 1) / R, (z + 0.5 - D - 1) / D) + (hash(Math.floor(x / 3) + 7, Math.floor(y / 3) * 1.3 + Math.floor(z / 3) * 0.7) - 0.5) * 0.14;
    if (d > 1) continue;
    const n = hash(Math.floor(x / 2) * 0.9 + 3, Math.floor(y / 2) + z * 0.3);
    g.set(x, y, z, n < 0.25 ? ST[1] : n < 0.6 ? ST[2] : n < 0.85 ? ST[3] : SV[3]);
  }
  return g;
};

/** wicker cheese rack (~1.6 m wide, 1.5 m tall): three shelves of round cheeses (Odyssey 9.219: "racks loaded with cheeses") */
export const cheeseRack = (seed: number) => {
  const g = new VoxelGrid(18, 17, 6);
  for (const x of [0, 17]) for (let y = 0; y < 17; y++) for (const z of [0, 5]) g.set(x, y, z, WD[2]);
  for (const y of [3, 8, 13]) {
    for (let x = 0; x < 18; x++) for (let z = 0; z < 6; z++) g.set(x, y, z, (x + z) % 2 ? TH[2] : TH[3]);
    for (let i = 0; i < 4; i++) {
      if (hash(seed + y, i) < 0.15) continue;
      const cx = 2 + i * 4;
      for (let x = cx; x < cx + 3; x++) for (let z = 1; z < 5; z++) for (let yy = y + 1; yy < y + 3; yy++) g.set(x, yy, z, yy === y + 2 ? CR[4] : x === cx ? MU[2] : CR[3]);
    }
  }
  return g;
};
/** a wattle hurdle (pen fence) len voxels long, ~0.9 m high, along x */
export const pen = (len: number) => {
  const g = new VoxelGrid(len, 10, 2);
  for (let x = 0; x < len; x++) for (let y = 0; y < 10; y++) {
    const post = x % 8 === 0;
    if (post) { g.set(x, y, 0, WD[1]); g.set(x, y, 1, WD[1]); continue; }
    if (y === 0) continue;
    g.set(x, y, (x + y) % 2, (x * 3 + y) % 5 === 0 ? TH[1] : TH[2]);
  }
  return g;
};
export const pail = () => {
  const g = new VoxelGrid(5, 6, 5);
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) for (let y = 0; y < 5; y++) {
    const d = Math.hypot(x - 2, z - 2); if (d > 2.4) continue;
    if (y > 0 && d < 1.5) { if (y === 4) g.set(x, y, z, WH[3]); continue; }
    g.set(x, y, z, y === 2 ? DW[2] : WD[2]);
  }
  return g;
};
/** the big ivy-wood bowl (fine 0.045 m: ~0.6 m across) */
export const bowl = () => {
  const g = new VoxelGrid(14, 5, 14);
  for (let x = 0; x < 14; x++) for (let z = 0; z < 14; z++) for (let y = 0; y < 5; y++) {
    const d = Math.hypot(x - 6.5, z - 6.5), r = 3 + y * 0.9; if (d > r) continue;
    if (y > 1 && d < r - 1.2) { if (y === 3) g.set(x, y, z, RAMPS.purple[1]); continue; }
    g.set(x, y, z, y === 4 ? WD[4] : y > 2 ? WD[3] : WD[2]);
  }
  g.scale = 0.5; return g;
};
/** the giant's olive club (scale 2: ~5 m, lying along x) */
export const club = () => {
  const g = new VoxelGrid(28, 3, 3);
  for (let x = 0; x < 28; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 3; z++) {
    if (x < 20 && (y === 2 && z === 2)) continue;
    g.set(x, y, z, (x + y) % 5 === 0 ? SV[1] : y === 2 ? SV[3] : SV[2]);
  }
  return g;
};
/** the stake (fine 0.045 m: ~2.4 m along x, the sharpened point at +x); the glowing tip is a separate lamp mesh */
export const stake = () => {
  const g = new VoxelGrid(54, 3, 3);
  for (let x = 0; x < 54; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 3; z++) {
    const taper = x > 44 ? (x - 44) / 10 : 0;
    if (taper > 0.4 && (y !== 1 || z !== 1)) continue;
    g.set(x, y, z, x > 46 ? DW[1] : (x + z) % 7 === 0 ? WD[2] : y === 2 ? WD[4] : WD[3]);
  }
  g.scale = 0.5; return g;
};
/** fire pit: a ring of stones, logs, embers (lamps) */
export const firePit = () => {
  const g = new VoxelGrid(16, 4, 16);
  for (let a = 0; a < 22; a++) { const t = (a / 22) * Math.PI * 2, x = Math.round(7.5 + Math.cos(t) * 7), z = Math.round(7.5 + Math.sin(t) * 7); g.box(x, 0, z, x + 2, 2, z + 2, () => (hash(a, 1) < 0.5 ? ST[2] : ST[3])); }
  for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI + 0.3; for (let k = -5; k <= 5; k++) g.set(Math.round(7.5 + Math.cos(t) * k), 1, Math.round(7.5 + Math.sin(t) * k), Math.abs(k) < 2 ? K[1] : DW[2]); }
  for (let x = 5; x < 11; x++) for (let z = 5; z < 11; z++) { g.set(x, 0, z, K[1]); if (hash(x, z) < 0.4) g.lamp(x, 1, z, "#ff8a30"); }
  return g;
};
/** a goatskin of wine (fine) */
export const wineSkin = () => {
  const g = new VoxelGrid(12, 8, 8);
  for (let x = 0; x < 12; x++) for (let y = 0; y < 8; y++) for (let z = 0; z < 8; z++) { const d = Math.hypot((x - 5.5) / 6, (y - 3.5) / 4, (z - 3.5) / 4); if (d < 1) g.set(x, y, z, y > 5 ? WD[3] : WD[2]); }
  g.scale = 0.5; return g;
};
export { AD, GR, KH, PE };
// Bronze Age Crete + the Aegean + Santorini 1988 (Daedalus and Icarus): our own voxel builders in the house style.
// Conventions: each returns a VoxelGrid, origin = centre of the base, front +z, VOX 0.09 m at scale 1; colours only
// from palette.ts ramps; colour noise in clusters (3+ voxels). Research: projects/icarus-short/ASSETS.md.
//   tower()         Daedalus's square limestone tower (scale 1): ashlar courses, plinth, door, slit windows, a flat
//                   plastered roof with a low parapet and a gap on the sea side (+z: the launch edge).
//   palace()        a Minoan palace wing (scale 2): flat roofs at several heights, gypsum ashlar base, plaster upper
//                   walls, timber bands, red columns that TAPER DOWNWARD with black cushion capitals, a red frieze,
//                   horns of consecration on the roof edges, a light well, a broad stair.
//   workbench()     (scale 0.5) a plank table: feathers laid in rows smallest to largest (panpipes), a wax pot on a
//                   clay lamp (glowing), a thread spool, cut quills.
//   minoanShip()    (scale 2) long low hull, high curved stern, a straight prow with a post, a stern cabin frame,
//                   a mast + square sail (linen with a red border), oars; bow toward +x.
//   fishBoat()      (scale 1) a small rowing boat with upturned ends, a blue band; bow +x.
//   oliveCrete(), cypress()  (scale 2) the two trees that say "Greece" at a glance.
//   pedalPlane()    (scale 1) MIT Daedalus 88: 34 m wing (clear film over ribs: white with rib lines), the pod (a
//                   tube frame the pilot sprite sits in), a long boom, tail; flies toward +z. propeller() separate.
//   cycHouse()      (scale 2) a Cycladic cube house: whitewash, blue door and shutters, flat roof (some with a dome).
//   amphora()       (scale 1) a storage jar.

const R = RAMPS;
const cl = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** clustered noise in 0..1: one value per cell of size c */
const cn = (x: number, y: number, z: number, c: number, s = 1) => hash(Math.floor(x / c) * 0.37 + s * 3.1, Math.floor(y / c) * 0.71 + Math.floor(z / c) * 0.53);

/** ashlar limestone at (x, y, z) of a wall: courses `ch` high, blocks `bw` long, offset every other course */
const ashlar = (u: number, y: number, ch = 7, bw = 11, seed = 1) => {
  const course = Math.floor(y / ch), off = course % 2 ? Math.floor(bw / 2) : 0, blk = Math.floor((u + off) / bw);
  if (y % ch === 0 || (u + off) % bw === 0) return R.lime[2];
  const n = hash(blk * 1.7 + seed, course * 2.3);
  return n < 0.3 ? R.lime[3] : n < 0.85 ? R.lime[4] : R.lime[5];
};

export const tower = () => {
  const W = 44, H = 96, P = 4, g = new VoxelGrid(W + 4, H + P + 1, W + 4), o = 2;
  // plinth
  g.box(0, 0, 0, W + 4, 6, W + 4, (x, y, z) => (y === 5 ? R.lime[3] : ashlar(x + z, y, 6, 9, 7)));
  // shaft (solid; only the skin shows)
  g.box(o, 6, o, o + W, H, o + W, (x, y, z) => {
    const onX = x === o || x === o + W - 1, u = onX ? z : x;
    return ashlar(u, y, 7, 11, onX ? 3 : 5);
  });
  // a string course under the roof
  g.box(o - 1, H - 3, o - 1, o + W + 1, H - 1, o + W + 1, (x, y) => (y === H - 2 ? R.lime[4] : R.lime[3]));
  // roof: plastered floor, a low parapet with a gap on the +z side (the launch edge)
  g.box(o, H - 1, o, o + W, H, o + W, (x, _y, z) => (cn(x, 0, z, 4, 9) < 0.15 ? R.lime[3] : R.lime[4]));
  for (let x = o; x < o + W; x++) for (let z = o; z < o + W; z++) {
    const edge = x < o + 2 || x >= o + W - 2 || z < o + 2 || z >= o + W - 2;
    if (!edge) continue;
    if (z >= o + W - 2 && x > o + 10 && x < o + W - 10) continue;            // the gap toward the sea
    for (let y = H; y < H + P; y++) g.set(x, y, z, y === H + P - 1 ? R.lime[5] : R.lime[4]);
  }
  // door (land side, -z) and slit windows
  const recess = (face: "x0" | "x1" | "z0" | "z1", u0: number, y0: number, w: number, h: number, c: string) => {
    for (let y = y0; y < y0 + h; y++) for (let u = u0; u < u0 + w; u++) for (let d = 0; d < 2; d++) {
      if (face === "z1") g.set(u, y, o + W - 1 - d, c); else if (face === "z0") g.set(u, y, o + d, c);
      else if (face === "x1") g.set(o + W - 1 - d, y, u, c); else g.set(o + d, y, u, c);
    }
  };
  recess("z0", o + 16, 6, 12, 22, R.dwood[1]);
  for (let u = o + 16; u < o + 28; u++) g.set(u, 28, o, R.dwood[3]);              // lintel
  for (const f of ["z0", "z1", "x0", "x1"] as const) for (const y0 of [42, 70]) recess(f, o + 19, y0, 5, 9, R.ink[2]);
  return g;
};

export const palace = () => {
  const WX = 140, DZ = 104, g = new VoxelGrid(WX, 64, DZ), FL = 18;           // 0.18 m voxels: 25 x 19 m, storeys 3.2 m
  // blocks: [x0, z0, x1, z1, storeys]
  const blocks: [number, number, number, number, number][] = [[0, 30, 46, 104, 2], [46, 60, 104, 104, 1], [104, 30, 140, 104, 3], [10, 0, 130, 30, 2], [56, 30, 100, 44, 1]];
  const court = [46, 30, 104, 60];                                              // the central court (open)
  for (const [x0, z0, x1, z1, st] of blocks) {
    const top = st * FL;
    g.box(x0, 0, z0, x1, top, z1, (x, y, z) => {
      const wall = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
      if (!wall) return R.lime[3];
      const u = x === x0 || x === x1 - 1 ? z : x;
      if (y < 6) return ashlar(u, y, 3, 7, 4);                                  // gypsum ashlar base
      if (y % FL === FL - 1 || y % FL === 0) return R.dwood[3];                  // timber bands at the floors
      if (y === top - 3) return R.red[2];                                       // the red frieze under the roof
      return cn(u, y, 0, 3, x0) < 0.12 ? R.plaster[3] : R.plaster[4];
    });
    // roof parapet + horns of consecration along the edges
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
      const edge = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
      if (!edge) continue;
      g.set(x, top, z, R.lime[4]);
      const along = x === x0 || x === x1 - 1 ? z - z0 : x - x0;
      if (along % 9 === 4) { g.set(x, top + 1, z, R.lime[5]); g.set(x, top + 2, z, R.lime[5]); }
      if (along % 9 === 6) { g.set(x, top + 1, z, R.lime[5]); g.set(x, top + 2, z, R.lime[5]); }
      if (along % 9 === 5) g.set(x, top + 1, z, R.lime[5]);
    }
    // windows: dark openings with a timber frame, one row per storey, on the outward faces
    for (let s = 0; s < st; s++) for (let x = x0 + 4; x < x1 - 4; x += 8) for (const z of [z0, z1 - 1]) {
      for (let y = s * FL + 8; y < s * FL + 13; y++) for (let dx = 0; dx < 3; dx++) g.set(x + dx, y, z, R.ink[2]);
    }
  }
  // the court floor (paved) and a colonnade on its south side (columns taper DOWN, black capitals)
  g.box(court[0], 0, court[1], court[2], 1, court[3], (x, y, z) => ((x + z) % 7 === 0 ? R.lime[3] : R.lime[4]));
  const colonnade = (z: number, x0: number, x1: number, hgt: number) => {
    for (let x = x0 + 3; x < x1 - 2; x += 8) {
      for (let y = 1; y < hgt - 3; y++) { const w = y > hgt * 0.55 ? 2 : 1; for (let dx = -1; dx < w; dx++) for (let dz = -1; dz < w; dz++) g.set(x + dx, y, z + dz, y < 2 ? R.ink[2] : R.red[y > hgt * 0.7 ? 3 : 2]); }
      for (let dx = -2; dx < 3; dx++) for (let dz = -2; dz < 3; dz++) { g.set(x + dx, hgt - 3, z + dz, R.ink[1]); g.set(x + dx, hgt - 2, z + dz, R.ink[2]); }
    }
    g.box(x0, hgt - 1, z - 3, x1, hgt, z + 3, R.dwood[3]);                     // the beam they carry
  };
  colonnade(57, court[0], court[2], FL);
  colonnade(DZ - 3, 0, 46, FL);                                                 // a portico on the front (+z) of the west wing
  // a light well (open shaft) in the east wing
  g.box(114, 6, 60, 126, 3 * FL, 72, null);
  return g;
};

export const workbench = () => {
  const g = new VoxelGrid(40, 30, 20), top = 18;                                // 0.045 m voxels: 1.8 x 0.9 m, top at 0.81 m
  for (const [x, z] of [[2, 2], [36, 2], [2, 16], [36, 16]]) g.box(x, 0, z, x + 2, top, z + 2, R.wood[2]);
  g.box(0, top, 0, 40, top + 1, 20, (x) => (x % 8 === 0 ? R.wood[2] : R.wood[3]));
  // feathers in rows, smallest to largest (the panpipe slope), quills toward +z
  for (let r = 0; r < 7; r++) {
    const len = 3 + r * 2, x = 3 + r * 3;
    for (let z = 2; z < 2 + len && z < 19; z++) { g.set(x, top + 1, z, z === 2 ? R.feather[2] : r % 2 ? R.feather[3] : R.feather[4]); g.set(x + 1, top + 1, z, R.feather[3]); }
    g.set(x, top + 1, 1, R.wax[2]);                                              // a dab of wax at each base
  }
  // wax pot on a clay lamp (the flame glows), thread spool, a cut quill bundle
  g.box(29, top + 1, 10, 35, top + 3, 16, R.brick[2]);
  g.lamp(32, top + 3, 13, "#ffb050");
  g.box(29, top + 4, 10, 35, top + 8, 16, (x, y, z) => (y === top + 7 && x > 29 && x < 34 && z > 10 && z < 15 ? R.wax[4] : R.brick[3]));
  g.box(25, top + 1, 4, 27, top + 4, 6, R.cream[3]);
  g.box(24, top + 1, 14, 28, top + 2, 17, R.feather[1]);
  return g;
};

export const minoanShip = () => {
  const L = 90, Bm = 15, g = new VoxelGrid(L + 2, 50, Bm + 22), cz = Math.floor((Bm + 22) / 2);
  for (let x = 0; x < L; x++) {
    const u = x / (L - 1), half = Math.round((Bm / 2) * Math.sin(Math.PI * cl(u * 1.05, 0.06, 0.96))), deck = 7;
    const stern = u < 0.15 ? Math.round(14 * Math.pow((0.15 - u) / 0.15, 1.6)) : 0;   // the stern sweeps up (aft = -x)
    for (let z = -half; z <= half; z++) for (let y = Math.max(0, 2 - Math.abs(z) / 3); y <= deck + stern; y++) {
      const side = Math.abs(z) >= half - 1 || y >= deck + stern - 1;
      if (!side && y < deck) continue;
      if (y > deck && Math.abs(z) > 1) continue;                                // only the stern post rises
      const band = y === deck - 2 || y === deck - 3;
      g.set(x, y, cz + z, band ? (x % 6 < 3 ? R.blue[2] : R.cream[4]) : y === deck ? R.wood[3] : y < 3 ? R.dwood[2] : R.wood[2]);
    }
  }
  for (let y = 7; y < 15; y++) g.set(L - 2, y, cz, R.dwood[3]);                 // the prow post
  // stern cabin (ikrion): four posts and a striped awning
  for (const [x, z] of [[14, -3], [14, 3], [22, -3], [22, 3]]) for (let y = 8; y < 14; y++) g.set(x, y, cz + z, R.dwood[2]);
  g.box(13, 14, cz - 4, 24, 15, cz + 5, (x) => (x % 4 < 2 ? R.red[2] : R.cream[4]));
  // mast, yard, square sail with a red border
  for (let y = 8; y < 48; y++) g.set(48, y, cz, R.dwood[2]);
  g.box(48, 46, cz - 11, 49, 47, cz + 12, R.dwood[3]);
  for (let y = 22; y < 46; y++) for (let z = -10; z <= 10; z++) {
    const border = Math.abs(z) >= 9 || y >= 44 || y <= 23;
    g.set(49, y, cz + z, border ? R.red[2] : (y + Math.abs(z)) % 9 === 0 ? R.cream[3] : R.cream[4]);
  }
  // oars: 9 a side, slanting down to the water outside the hull
  for (let k = 0; k < 9; k++) for (const s of [-1, 1]) {
    const x = 28 + k * 5;
    for (let d = 0; d < 9; d++) g.set(x - Math.floor(d / 4), 6 - Math.floor(d * 0.6), cz + s * (Math.round(Bm / 2) + d), R.wood[3]);
  }
  return g;
};

export const fishBoat = (seed = 1) => {
  const L = 48, g = new VoxelGrid(L, 12, 18), cz = 9;
  for (let x = 0; x < L; x++) {
    const u = x / (L - 1), half = Math.round(7 * Math.sin(Math.PI * cl(u, 0.04, 0.96))), rise = Math.round(4 * Math.pow(Math.abs(u - 0.5) * 2, 3));
    for (let z = -half; z <= half; z++) for (let y = Math.max(0, 1 - Math.abs(z) / 4); y <= 5 + rise; y++) {
      const rim = Math.abs(z) >= half - 1 || half <= 2 || x < 2 || x > L - 3;
      if (!rim && y > 1) continue;
      g.set(x, y, cz + z, y === 3 ? (seed % 2 ? R.blue[2] : R.red[2]) : y >= 5 + rise ? R.wood[3] : y < 2 && !rim ? R.dwood[3] : R.wood[2]);
    }
  }
  g.box(20, 2, cz - 6, 23, 3, cz + 7, R.wood[3]);                               // a thwart
  for (const s of [-1, 1]) for (let d = 0; d < 6; d++) g.set(26 + d, 6, cz + s * 5, R.wood[3]);   // oars shipped along the gunwales
  g.box(32, 1, cz - 2, 38, 2, cz + 2, R.grey[3]);                               // a coil of net
  return g;
};

/** Icarus's Cretan olive (scale 2): twisted trunk splitting in two, irregular silver-green clumps. Base at (13, 0, 13). */
export const oliveCrete = (seed: number) => {
  const g = new VoxelGrid(26, 24, 26), c = 13;
  // a short twisted trunk that splits in two
  for (let y = 0; y < 9; y++) {
    const ox = Math.round(Math.sin(y * 0.6 + seed) * 1.5), oz = Math.round(Math.cos(y * 0.5 + seed) * 1);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (Math.abs(dx) + Math.abs(dz) < 2 + (y < 2 ? 1 : 0)) g.set(c + ox + dx, y, c + oz + dz, (y + dx) % 3 === 0 ? R.silver[2] : R.bark[1]);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) g.set(c + s * (1 + k), 9 + Math.floor(k * 0.8), c + (k % 2), R.silver[2]);
  // a crown of irregular silver-green clumps with gaps
  for (let i = 0; i < 9; i++) {
    const cx = c + (hash(seed, i) - 0.5) * 14, cy = 13 + hash(seed, i + 20) * 6, cz = c + (hash(seed, i + 40) - 0.5) * 14, r = 3 + hash(seed, i + 60) * 2.5;
    for (let x = 0; x < 26; x++) for (let y = 9; y < 24; y++) for (let z = 0; z < 26; z++) {
      const d = Math.hypot(x - cx, (y - cy) * 1.3, z - cz) + (cn(x, y, z, 2, seed + i) - 0.5) * 1.6;
      if (d > r) continue;
      const lit = y - cy > r * 0.3, n = cn(x, y, z, 2, seed * 3 + i);
      g.set(x, y, z, lit ? (n < 0.5 ? R.olive[4] : R.olive[3]) : n < 0.6 ? R.olive[2] : R.olive[1]);
    }
  }
  return g;
};

export const cypress = (seed: number) => {
  const H = 44 + Math.floor(hash(seed, 1) * 8), g = new VoxelGrid(12, H, 12), c = 6;
  for (let y = 0; y < 3; y++) g.set(c, y, c, R.bark[1]);
  for (let y = 2; y < H; y++) {
    const u = (y - 2) / (H - 2), r = 4.6 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)), 0.7) * (1 - 0.35 * u);
    for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) + (cn(x, y, z, 2, seed) - 0.5) * 1.4;
      if (d > r) continue;
      const n = cn(x, y, z, 2, seed + 5), lit = x + z > 12;
      g.set(x, y, z, lit ? (n < 0.5 ? R.cypress[3] : R.cypress[2]) : n < 0.5 ? R.cypress[1] : R.cypress[2]);
    }
  }
  return g;
};

export const pedalPlane = () => {
  const SPAN = 380, g = new VoxelGrid(SPAN + 4, 40, 100), cx = (SPAN + 4) / 2, wy = 26, wz = 66;   // wing at 2.3 m, chord 0.9 m
  // wing: clear film over ribs (white with rib lines), a dark spar, tips raised (dihedral)
  for (let x = 2; x < SPAN + 2; x++) {
    const u = Math.abs(x - cx) / (SPAN / 2), lift = Math.round(7 * u * u), chord = Math.round(11 - 4 * u);
    for (let z = 0; z < chord; z++) g.set(x, wy + lift, wz + z, z === 3 ? R.ink[2] : x % 6 === 0 ? R.silver[3] : z === 0 ? R.feather[3] : R.feather[4]);
  }
  // pod: a tube frame (the pilot sprite sits inside), nose toward +z
  const pz0 = 40, pz1 = 72;
  for (let z = pz0; z < pz1; z++) {
    const u = (z - pz0) / (pz1 - pz0), hw = Math.round(4 * Math.sin(Math.PI * cl(u * 1.1, 0.1, 0.95))), hh = Math.round(9 * Math.sin(Math.PI * cl(u * 1.05, 0.08, 0.95)));
    for (const sx of [-hw, hw]) for (const yy of [2, 2 + hh]) g.set(cx + sx, yy, z, R.silver[3]);
    if (z % 6 === 0) for (let y = 2; y <= 2 + hh; y++) for (const sx of [-hw, hw]) g.set(cx + sx, y, z, R.silver[2]);
  }
  for (let y = 11; y < wy; y++) g.set(cx, y, 58, R.silver[2]);                  // the pylon up to the wing
  g.box(cx - 3, 4, 50, cx + 3, 5, 58, R.ink[2]);                                // the pedal crank housing
  // boom back to the tail: a stabiliser and a tall rudder
  for (let z = 0; z < pz0; z++) g.set(cx, 8 + Math.floor(z / 10), z, R.ink[2]);
  g.box(cx - 30, 12, 2, cx + 31, 13, 8, (x) => (x % 6 === 0 ? R.silver[3] : R.feather[4]));
  g.box(cx, 13, 1, cx + 1, 32, 8, (x, y) => (y % 6 === 0 ? R.silver[3] : R.feather[4]));
  return g;
};
/** the two-blade propeller (spin about z), 3.4 m across, at the nose of the pod */
export const propeller = () => {
  const g = new VoxelGrid(38, 38, 2), c = 19;
  for (let k = -18; k < 18; k++) { const w = Math.abs(k) < 3 ? 2 : 1; for (let d = 0; d < w + 1; d++) g.set(c + k, c + (k > 0 ? -d : d) * 0, 0, Math.abs(k) < 2 ? R.ink[2] : R.feather[3]); }
  return g;
};

export const cycHouse = (seed: number) => {
  const w = 14 + Math.floor(hash(seed, 1) * 10), h = 12 + Math.floor(hash(seed, 2) * 8), d = 12 + Math.floor(hash(seed, 3) * 8);
  const dome = hash(seed, 4) < 0.2, g = new VoxelGrid(w + 2, h + (dome ? 9 : 2), d + 2);
  g.box(1, 0, 1, w + 1, h, d + 1, (x, y, z) => (cn(x, y, z, 3, seed) < 0.08 ? R.white[2] : R.white[3]));
  g.box(0, h, 0, w + 2, h + 1, d + 2, R.white[3]);
  const door = 3 + Math.floor(hash(seed, 5) * (w - 8));
  g.box(door, 0, d, door + 4, 8, d + 1, R.blue[2]);
  for (let x = 3; x < w - 1; x += 7) if (Math.abs(x - door) > 4) g.box(x, 6, d, x + 3, 9, d + 1, R.blue[3]);
  if (dome) for (let y = 0; y < 8; y++) { const r = Math.sqrt(Math.max(0, 25 - y * y * 0.4)); for (let x = 0; x < w + 2; x++) for (let z = 0; z < d + 2; z++) if (Math.hypot(x - (w + 2) / 2, z - (d + 2) / 2) < r) g.set(x, h + 1 + y, z, R.blue[2]); }
  return g;
};

export const amphora = (seed = 1) => {
  const g = new VoxelGrid(7, 12, 7);
  for (let y = 0; y < 12; y++) { const r = y < 1 ? 1 : y < 8 ? 1.5 + Math.sin((y / 8) * Math.PI) * 1.8 : y < 10 ? 1 : 1.6; for (let x = 0; x < 7; x++) for (let z = 0; z < 7; z++) if (Math.hypot(x - 3, z - 3) <= r) g.set(x, y, z, y === 6 && seed % 2 ? R.ink[2] : x + z > 6 ? R.brick[3] : R.brick[2]); }
  return g;
};
