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
