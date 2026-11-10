// Strasbourg 1518 voxel kit (first used by "The Dancing Plague of 1518", 2026-11-09). Our own builders in the locked
// look (baked AO, our palette): half-timbered gabled town houses with jettied upper storeys and steep tile roofs with
// rows of small dormer "eyes", a market stage, a stone well, market stall, wall lantern, the city gate and wall, a
// hill chapel, the cathedral west tower in rose sandstone (place far away, scaled up), a linden tree, voxel rye with
// ergot, and small props (drum, shawm, writing desk, open ledger, candle, altar, red shoes, crosses, basket, bench,
// handcart). Every builder returns a VoxelGrid with its FRONT facing +z. Grid unit = VOX (0.09 m) unless the comment
// says it is built finer and meant to be placed scaled down (g.scale is set for those).
import { VoxelGrid } from "./voxel";
import { RAMPS, RampName } from "./palette";
import { hash } from "./sprite";

const DW = RAMPS.dwood, WD = RAMPS.wood, ST = RAMPS.stone, SL = RAMPS.slate, RS = RAMPS.rose, CR = RAMPS.cream;

// ---------------------------------------------------------------- half-timbered town house
export type HouseOpts = {
  w: number; d: number; storeys: number;
  plaster?: RampName; pl?: number;          // plaster ramp + base step
  roof?: RampName;                          // tile ramp (default roof)
  shop?: boolean;                           // a wide shop opening with a counter instead of a plain door
  stone?: boolean;                          // ground floor in rose sandstone
  jetty?: number;                           // voxels each upper storey sticks out over the one below (front)
  lit?: number;                             // share of upper windows that get a lamp (night)
};
export type House = { g: VoxelGrid; lit: VoxelGrid; front: number; height: number };

/** Alsatian half-timbered house, gable to the street. front = ground-floor front plane in METRES from the grid centre
 *  (local +z), height = ridge height in voxels. lit = lamp cubes behind lit windows (show at dusk/night only). */
export const fachwerk = (seed: number, o: HouseOpts): House => {
  const J = o.jetty ?? 3, G = 30, U = 26, Es = 1, Ef = 3, n = o.storeys;
  const P = RAMPS[o.plaster ?? "plaster"], pl = o.pl ?? 3, RF = RAMPS[o.roof ?? "roof"];
  const ytop = G + U * (n - 1);
  const roofH = Math.ceil((o.w / 2 + Es) * 1.7) + 2;
  const W = o.w + 2 * Es, D = 1 + o.d + J * (n - 1) + Ef + 1;
  const g = new VoxelGrid(W, ytop + roofH + 2, D), lit = new VoxelGrid(W, ytop + roofH + 2, D);
  const x0 = Es, x1 = Es + o.w, zb = 1;
  const zf = (s: number) => zb + o.d + J * s;                 // exclusive front of storey s
  const bays = Math.max(2, Math.round(o.w / 14)), bw = o.w / bays;
  const bayOf = (u: number) => { const k = Math.min(bays - 1, Math.floor(u / bw)); const a = Math.round(k * bw), b = Math.round((k + 1) * bw); return { k, pu: u - a, bwk: b - a }; };
  const plaster = (x: number, y: number) => (hash(seed + x * 0.37, y * 0.29) < 0.05 ? P[Math.min(P.length - 1, pl + 1)] : hash(seed * 3 + x * 0.21, y * 0.53) < 0.04 ? P[pl - 1] : P[pl]);

  // ---- ground floor
  for (let x = x0; x < x1; x++) for (let z = zb; z < zf(0); z++) for (let y = 0; y < G; y++) {
    const u = x - x0;
    let c: string;
    if (y < 2) c = ST[1];
    else if (o.stone) c = (Math.floor(y / 4) % 2 ? (u + 3) % 8 === 0 : u % 8 === 0) || y % 4 === 0 ? RS[1] : hash(u * 0.7 + seed, Math.floor(y / 4)) < 0.3 ? RS[3] : RS[2];
    else c = y >= G - 2 || u < 2 || u >= o.w - 2 || y < 4 ? DW[2] : plaster(x, y);
    g.set(x, y, z, c);
  }
  // door / shop front on the ground floor front
  const zF0 = zf(0) - 1, mid = Math.floor((x0 + x1) / 2);
  const doorX = o.shop ? x1 - 13 : mid - 5;
  const arch = (x: number, y: number, a: number, b: number, top: number) => y < top - 3 || Math.hypot(x - (a + b - 1) / 2, y - (top - 3)) < (b - a) / 2;
  for (let x = doorX; x < doorX + 10; x++) for (let y = 2; y < 24; y++) if (arch(x, y, doorX, doorX + 10, 24)) {
    g.set(x, y, zF0, null); g.set(x, y, zF0 - 1, (x - doorX) % 3 === 0 ? DW[1] : y === 12 ? DW[1] : WD[1]);
  }
  for (let x = doorX - 1; x < doorX + 11; x++) for (let y = 2; y < 26; y++) if (!arch(x, y, doorX, doorX + 10, 24) && arch(x, y, doorX - 1, doorX + 11, 26)) g.set(x, y, zF0, RS[2]);
  if (o.shop) {
    const sx0 = x0 + 3, sx1 = doorX - 3;
    for (let x = sx0; x < sx1; x++) for (let y = 8; y < 22; y++) { for (let z = zF0 - 11; z <= zF0; z++) g.set(x, y, z, null); g.set(x, y, zF0 - 12, DW[1]); }
    for (let x = sx0; x < sx1; x++) for (let z = zF0 - 11; z <= zF0; z++) g.set(x, 7, z, (x + z) % 5 === 0 ? DW[2] : WD[1]);   // floor of the shop
    for (let y = 8; y < 22; y++) for (let z = zF0 - 11; z <= zF0; z++) { g.set(sx0 - 1, y, z, plaster(sx0 - 1, y)); g.set(sx1, y, z, plaster(sx1, y)); }
    for (let x = sx0 + 2; x < sx1 - 2; x += 7) for (let y = 12; y < 20; y += 4) g.box(x, y, zF0 - 11, x + 5, y + 1, zF0 - 9, WD[2]);   // empty shelves
    for (let x = sx0 - 1; x < sx1 + 1; x++) { for (let z = zF0 - 2; z < zF0 + 3; z++) g.set(x, 7, z, z === zF0 + 2 ? WD[1] : WD[2]); g.set(x, 22, zF0, DW[2]); }
    for (let y = 8; y < 22; y++) { g.set(sx0 - 1, y, zF0, DW[2]); g.set(sx1, y, zF0, DW[2]); }
    for (let x = sx0; x < sx1; x++) for (let z = zF0 - 1; z < zF0 + 3; z++) g.set(x, 6, z, DW[2]);      // counter under the board
  } else {
    // small barred window beside the door
    const wx = doorX < mid - 2 ? doorX - 10 : doorX + 14;
    if (wx > x0 + 2 && wx + 6 < x1 - 2) for (let x = wx; x < wx + 6; x++) for (let y = 10; y < 18; y++) { g.set(x, y, zF0, x === wx || x === wx + 5 || y === 10 || y === 17 ? RS[2] : null); if (!(x === wx || x === wx + 5 || y === 10 || y === 17)) g.set(x, y, zF0 - 1, (x - wx) % 2 ? SL[1] : DW[0]); }
  }

  // ---- upper storeys: timber frame (posts, sill/head beams, rail, braces, St Andrew's crosses) + leaded windows
  for (let s = 1; s < n; s++) {
    const y0 = G + U * (s - 1), h = U, rail = 9;
    for (let x = x0; x < x1; x++) for (let z = zb; z < zf(s); z++) for (let ly = 0; ly < h; ly++) {
      const fr = z === zf(s) - 1, side = x === x0 || x === x1 - 1;
      const u = fr ? x - x0 : side ? z - zb : x - x0;
      const { k, pu, bwk } = bayOf(fr ? u : u % o.w);
      const winBay = fr && (bays < 3 || (k > 0 && k < bays - 1) || bays === 3);
      let c = plaster(u + s * 7, ly);
      if (ly < 2 || ly >= h - 2 || pu < 1 || pu >= bwk - 1) c = ly < 2 ? DW[1] : DW[2];
      else if (ly === rail) c = DW[2];
      else if (ly < rail) {
        const a = (ly - 2) / (rail - 2);
        const x1d = 1 + a * (bwk - 3), x2d = bwk - 2 - a * (bwk - 3);
        if (Math.abs(pu - x1d) < 0.8 || Math.abs(pu - x2d) < 0.8) c = DW[2];
      } else if (!winBay) {
        const a = (ly - rail - 1) / (h - rail - 3), xd = k === 0 ? 1 + a * (bwk - 3) : bwk - 2 - a * (bwk - 3);
        if (Math.abs(pu - xd) < 0.9) c = DW[2];
      }
      // joist heads under a jetty
      if (ly === 0 && fr && x % 4 === 0) c = DW[0];
      g.set(x, y0 + ly, z, c);
    }
    // windows in the window bays: recessed leaded glass, timber frame
    for (let k = 0; k < bays; k++) {
      if (!(bays < 3 || (k > 0 && k < bays - 1) || bays === 3)) continue;
      const a = Math.round(k * bw), b = Math.round((k + 1) * bw), wx0 = x0 + a + 3, wx1 = x0 + b - 3;
      if (wx1 - wx0 < 4) continue;
      const wy0 = y0 + rail + 2, wy1 = y0 + h - 4, z = zf(s) - 1;
      const on = hash(seed * 7 + k, s) < (o.lit ?? 0);
      for (let x = wx0; x < wx1; x++) for (let y = wy0; y < wy1; y++) {
        g.set(x, y, z, null);
        const mull = x === Math.floor((wx0 + wx1) / 2) || y === Math.floor((wy0 + wy1) / 2);
        g.set(x, y, z - 1, mull ? DW[1] : (x + y) % 2 ? SL[1] : SL[2]);
        if (on && !mull) lit.lamp(x, y, z - 1, (x + y) % 2 ? "#ffb860" : "#ffd28a");
      }
      for (let x = wx0 - 1; x <= wx1; x++) g.set(x, wy0 - 1, z + 1, DW[2]);   // sill board
    }
  }

  // ---- roof: steep gable (ridge front-to-back), front overhang, tile courses, dormer "eyes" on the slopes
  const zr0 = zb - 1, zr1 = Math.min(D, zf(n - 1) + Ef);
  const zFt = zf(n - 1) - 1;
  for (let k = 0; ; k++) {
    const y = ytop + k, inset = Math.floor(k / 1.7);
    const xa = x0 - Es + inset, xb = x1 + Es - inset;
    if (xb - xa <= 3) { for (let x = xa - 1; x <= xb; x++) for (let z = zr0; z < zr1; z++) g.set(x, y, z, RF[1]); break; }
    for (let z = zr0; z < zr1; z++) {
      for (const x of [xa, xa + 1, xb - 2, xb - 1]) {
        const eye = k > 6 && k % 9 === 4 && (z - zb) % 10 < 3 && z > zb + 3 && z < zFt - 4 && (x === xa || x === xb - 1);
        const t = (z + (k % 2)) % 3 === 0 ? RF[1] : hash(x * 0.3 + seed, z * 0.7 + k) < 0.08 ? RF[3] : RF[2];
        g.set(x, y, z, eye ? DW[0] : t);
      }
      if (z >= zb && z <= zFt) for (let x = xa + 2; x < xb - 2; x++) {
        if (z === zFt) {                                                    // front gable face
          const u = x - mid;
          let c = plaster(x + 50, k);
          if (Math.abs(u + 0.5) < 1.1 || k % 13 < 2 || x === xa + 2 || x === xb - 3) c = DW[2];
          else if (k % 13 > 3 && k % 13 < 11 && Math.abs(Math.abs(u + 0.5) - 6) < 2.6 && k < roofH - 22) c = (x + k) % 2 ? SL[1] : SL[2];
          g.set(x, y, z, c);
        } else g.set(x, y, z, RF[0]);
      }
    }
  }
  // front roof edge boards (barge boards)
  return { g, lit, front: (zf(0) - D / 2) * 0.09, height: ytop + roofH };
};

// ---------------------------------------------------------------- market things
/** wooden dance stage: plank deck at h, posts, skirt boards, steps at the front centre */
export const stage = (w = 66, d = 44, h = 11) => {
  const g = new VoxelGrid(w, h + 1, d + 6);
  g.box(0, h - 2, 0, w, h, d, (x) => (x % 6 === 0 ? WD[1] : hash(x, 3) < 0.3 ? WD[3] : WD[2]));
  g.box(0, 0, d - 1, w, h - 2, d, (x, y) => (x % 3 === 0 ? DW[3] : y % 4 === 0 ? DW[2] : WD[1]));
  g.box(0, 0, 0, 1, h - 2, d, DW[2]); g.box(w - 1, 0, 0, w, h - 2, d, DW[2]); g.box(0, 0, 0, w, h - 2, 1, DW[2]);
  for (const x of [0, w / 2 - 1, w - 2]) for (const z of [0, d - 2]) g.box(x, 0, z, x + 2, h, z + 2, DW[1]);
  const m = Math.floor(w / 2);
  for (let s = 0; s < 3; s++) g.box(m - 6, 0, d + s * 2, m + 6, h - 3 - s * 3, d + s * 2 + 2, s % 2 ? WD[2] : WD[3]);
  return g;
};
/** stone well with a wooden roof and a bucket */
export const well = () => {
  const g = new VoxelGrid(20, 34, 20);
  for (let x = 0; x < 20; x++) for (let z = 0; z < 20; z++) {
    const r = Math.hypot(x - 9.5, z - 9.5);
    if (r < 9.5 && r > 6.5) for (let y = 0; y < 9; y++) g.set(x, y, z, y === 8 ? RS[3] : (Math.floor(y / 3) + Math.floor(Math.atan2(z - 9.5, x - 9.5) * 3)) % 2 ? RS[2] : RS[1]);
    else if (r <= 6.5) g.set(x, 6, z, SL[0]);
  }
  for (const x of [2, 17]) g.box(x, 9, 9, x + 1, 26, 11, DW[2]);
  g.box(2, 21, 9, 18, 22, 10, DW[1]);
  for (let k = 0; k < 6; k++) g.box(0, 25 + k, 3 + k, 20, 26 + k, 17 - k, RAMPS.roof[k % 2 ? 1 : 2]);
  g.box(8, 13, 9, 12, 17, 12, WD[2]);
  return g;
};
/** market stall: counter, four posts, striped cloth awning (front +z) */
export const marketStall = (seed = 1, cloth: RampName = "red") => {
  const C = RAMPS[cloth], g = new VoxelGrid(34, 30, 20);
  g.box(1, 0, 4, 33, 10, 16, (x, y) => (y === 9 ? WD[3] : x % 4 === 0 ? DW[2] : WD[1]));
  for (const x of [1, 32]) for (const z of [3, 16]) g.box(x, 0, z, x + 1, 26, z + 1, DW[2]);
  for (let x = 0; x < 34; x++) for (let z = 1; z < 20; z++) { const y = 26 - Math.floor((z - 1) / 4); g.set(x, y, z, Math.floor(x / 4) % 2 ? C[2] : CR[4]); }
  for (let i = 0; i < 6; i++) { const x = 4 + i * 5, c = [RAMPS.green[2], RAMPS.ochre[3], RAMPS.red[2], RAMPS.wheat[3]][Math.floor(hash(seed, i) * 4)]; g.box(x, 10, 8, x + 3, 12, 11, c); }
  return g;
};
/** wall lantern on an iron bracket (attach to a wall; front +z) */
export const wallLantern = () => {
  const g = new VoxelGrid(5, 12, 9);
  g.box(2, 9, 0, 3, 10, 6, DW[1]); g.box(1, 2, 4, 4, 3, 7, DW[1]); g.box(1, 7, 4, 4, 9, 7, DW[1]);
  for (const [x, z] of [[1, 4], [3, 4], [1, 6], [3, 6]]) g.box(x, 3, z, x + 1, 7, z + 1, DW[1]);
  g.lamp(2, 4, 5, "#ffb050"); g.lamp(2, 5, 5, "#ffc870");
  return g;
};
/** frame drum (tabor), built 2x fine: place as is (scale 0.5 set) */
export const drum = () => {
  const g = new VoxelGrid(14, 10, 14); g.scale = 0.5;
  for (let x = 0; x < 14; x++) for (let z = 0; z < 14; z++) { const r = Math.hypot(x - 6.5, z - 6.5); if (r > 6.6) continue; for (let y = 0; y < 10; y++) g.set(x, y, z, y === 9 ? CR[4] : y < 2 || y > 7 ? RAMPS.cloth[1] : (Math.floor(Math.atan2(z - 6.5, x - 6.5) * 4) + y) % 3 === 0 ? CR[3] : WD[3]); }
  return g;
};
/** shawm (reed pipe), along +z, built 4x fine (scale 0.25 set): 0.6 m long */
export const shawm = () => {
  const g = new VoxelGrid(7, 7, 27); g.scale = 0.25;
  for (let z = 0; z < 27; z++) { const r = 1.2 + (z > 18 ? (z - 18) * 0.28 : 0); for (let x = 0; x < 7; x++) for (let y = 0; y < 7; y++) if (Math.hypot(x - 3, y - 3) <= r) g.set(x, y, z, z < 2 ? DW[0] : z % 6 === 3 ? DW[1] : WD[3]); }
  return g;
};
/** fiddle (rebec) seen from the front, 4x fine (scale 0.25): pear body + neck along +y */
export const fiddle = () => {
  const g = new VoxelGrid(11, 26, 4); g.scale = 0.25;
  for (let y = 0; y < 26; y++) for (let x = 0; x < 11; x++) {
    const body = y < 14 && Math.hypot((x - 5) / 5.2, (y - 7) / 7.5) < 1;
    const neck = y >= 14 && Math.abs(x - 5) < 1.5;
    if (body) { g.box(x, y, 0, x + 1, y + 1, 3, WD[3]); if (Math.abs(x - 5) < 1) g.set(x, y, 3, DW[1]); }
    if (neck) g.box(x, y, 1, x + 1, y + 1, 3, y > 22 ? DW[1] : WD[2]);
  }
  return g;
};
/** wooden bench */
export const bench = (w = 24) => {
  const g = new VoxelGrid(w, 6, 5);
  g.box(0, 4, 0, w, 6, 5, WD[2]); for (const x of [1, w - 3]) g.box(x, 0, 1, x + 2, 4, 4, DW[2]);
  return g;
};
/** wicker basket, 2x fine (scale 0.5); empty unless loaves > 0 */
export const basket = (loaves = 0, seed = 1) => {
  const g = new VoxelGrid(12, 7, 12); g.scale = 0.5;
  for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) { const r = Math.hypot(x - 5.5, z - 5.5); if (r > 5.8) continue; for (let y = 0; y < 7; y++) if (y === 0 || r > 4.6) g.set(x, y, z, (x + z + y) % 2 ? RAMPS.ochre[2] : RAMPS.ochre[1]); }
  for (let i = 0; i < loaves; i++) { const cx = 3 + Math.floor(hash(seed, i) * 6), cz = 3 + Math.floor(hash(seed, i + 9) * 6); g.box(cx, 1, cz, cx + 3, 3, cz + 3, RAMPS.ochre[3]); g.set(cx + 1, 3, cz + 1, RAMPS.ochre[4]); }
  return g;
};
/** two-wheel handcart (front +z = the shafts) */
export const handcart = () => {
  const g = new VoxelGrid(18, 14, 32);
  g.box(1, 6, 4, 17, 7, 24, WD[2]); g.box(1, 7, 4, 2, 11, 24, WD[1]); g.box(16, 7, 4, 17, 11, 24, WD[1]); g.box(1, 7, 4, 17, 11, 5, WD[1]);
  for (const x of [3, 14]) g.box(x, 6, 24, x + 1, 7, 32, DW[2]);
  for (const x of [0, 17]) for (let y = 0; y < 12; y++) for (let z = 8; z < 20; z++) { const r = Math.hypot(y - 5.5, z - 13.5); if (r < 5.8 && (r > 4.6 || Math.abs(y - 5.5) < 0.6 || Math.abs(z - 13.5) < 0.6)) g.set(x, y, z, DW[1]); }
  return g;
};

// ---------------------------------------------------------------- city edge, chapel, cathedral, trees
/** stretch of town wall along x with a wall walk and merlons */
export const townWall = (len = 120, h = 60) => {
  const g = new VoxelGrid(len, h + 6, 14);
  g.box(0, 0, 0, len, h, 14, (x, y) => ((Math.floor(y / 5) % 2 ? (x + 4) % 9 === 0 : x % 9 === 0) || y % 5 === 0 ? RS[1] : hash(x * 0.4, Math.floor(y / 5)) < 0.25 ? RS[3] : RS[2]));
  for (let x = 0; x < len; x += 8) g.box(x, h, 10, x + 5, h + 6, 14, RS[2]);
  return g;
};
/** gate tower: square stone tower with an arched passage and a steep red pyramid roof */
export const gateTower = (w = 56, h = 130) => {
  const g = new VoxelGrid(w + 6, h + 60, w + 6);
  const o = 3;
  g.box(o, 0, o, o + w, h, o + w, (x, y) => (y % 6 === 0 || (Math.floor(y / 6) % 2 ? (x + 5) % 10 === 0 : x % 10 === 0) ? RS[1] : hash(x * 0.3, Math.floor(y / 6)) < 0.25 ? RS[3] : RS[2]));
  const m = o + w / 2;
  for (let x = m - 11; x < m + 11; x++) for (let y = 0; y < 44; y++) if (y < 32 || Math.hypot(x - m + 0.5, y - 32) < 11) for (let z = 0; z < w + 6; z++) g.set(x, y, z, null);
  for (const y of [70, 100]) for (let x = m - 3; x < m + 3; x++) for (let yy = y; yy < y + 12; yy++) g.set(x, yy, o + w - 1, DW[0]);
  for (let k = 0; k < 60; k++) { const a = o - 2 + Math.floor(k / 2), b = o + w + 2 - Math.floor(k / 2); if (b - a < 2) break; g.box(a, h + k, a, b, h + k + 1, b, (x, y, z) => ((x + z + k) % 3 === 0 ? RAMPS.roof[1] : RAMPS.roof[2])); }
  return g;
};
/** small hill chapel: stone nave, steep roof, bell cote at the front, arched door, round window (front +z) */
export const chapel = (w = 50, d = 80, h = 44) => {
  const g = new VoxelGrid(w + 4, h + 70, d + 4);
  const o = 2;
  g.box(o, 0, o, o + w, h, o + d, (x, y) => (y % 5 === 0 || (Math.floor(y / 5) % 2 ? (x + 3) % 8 === 0 : x % 8 === 0) ? ST[2] : hash(x * 0.5, Math.floor(y / 5)) < 0.2 ? ST[4] : ST[3]));
  for (let k = 0; ; k++) { const a = o - 2 + Math.floor(k / 1.4), b = o + w + 2 - Math.floor(k / 1.4); if (b - a < 2) break; for (let z = o - 2; z < o + d + 2; z++) for (let x = a; x < b; x++) g.set(x, h + k, z, x < a + 2 || x >= b - 2 ? ((z + k) % 3 ? RAMPS.roof[2] : RAMPS.roof[1]) : z === o + d - 1 || z === o ? ST[3] : null); }
  const m = o + w / 2, zf = o + d - 1;
  for (let x = m - 6; x < m + 6; x++) for (let y = 0; y < 26; y++) if (y < 20 || Math.hypot(x - m + 0.5, y - 20) < 6) { g.set(x, y, zf, null); g.set(x, y, zf - 1, (x - m) % 3 === 0 ? DW[1] : WD[1]); }
  for (let x = m - 5; x < m + 5; x++) for (let y = h + 2; y < h + 12; y++) if (Math.hypot(x - m + 0.5, y - h - 7) < 4.6) g.set(x, y, zf, Math.hypot(x - m + 0.5, y - h - 7) < 1.2 || (x - m + y) % 3 === 0 ? DW[1] : SL[1]);
  const top = h + Math.floor((w / 2 + 2) * 1.4);
  g.box(m - 5, top - 6, zf - 4, m + 5, top + 14, zf, ST[3]);
  for (let x = m - 3; x < m + 3; x++) for (let y = top + 2; y < top + 10; y++) g.set(x, y, zf - 1, null);
  g.box(m - 2, top + 3, zf - 3, m + 2, top + 7, zf - 1, RAMPS.ochre[3]);
  g.box(m - 6, top + 14, zf - 5, m + 6, top + 16, zf + 1, RAMPS.roof[1]);
  g.box(m - 1, top + 16, zf - 3, m + 1, top + 24, zf - 1, DW[1]); g.box(m - 3, top + 20, zf - 3, m + 3, top + 22, zf - 1, DW[1]);
  return g;
};
/** the cathedral west front with its single north tower and open spire, rose sandstone. Coarse: place at scale ~6
 *  far away (fog). Front +z. */
export const cathedral = () => {
  const g = new VoxelGrid(64, 200, 30);
  const sand = (x: number, y: number) => (y % 4 === 0 ? RS[1] : hash(x * 0.4, Math.floor(y / 4)) < 0.25 ? RS[3] : RS[2]);
  g.box(0, 0, 0, 64, 90, 30, sand);
  for (const x0 of [6, 26, 46]) for (let x = x0; x < x0 + 12; x++) for (let y = 14; y < 70; y++) if (y < 60 || Math.hypot(x - x0 - 5.5, y - 60) < 6) if ((x - x0) % 3 !== 0 || y < 20) g.set(x, y, 29, RS[0]);
  for (let x = 26; x < 38; x++) for (let y = 40; y < 52; y++) if (Math.hypot(x - 31.5, y - 46) < 6) g.set(x, y, 29, (x + y) % 2 ? RS[0] : SL[1]);
  // north tower (left as seen from the front), octagon then the stepped spire
  g.box(4, 90, 2, 26, 128, 26, sand);
  for (let x = 8; x < 22; x += 4) for (let y = 96; y < 122; y++) g.set(x, y, 25, RS[0]);
  for (let k = 0; k < 72; k++) { const r = 11 - k * 0.15; if (r < 0.6) break; for (let x = 0; x < 30; x++) for (let z = 0; z < 30; z++) if (Math.abs(x - 14.5) + Math.abs(z - 13.5) < r * 1.25 && Math.max(Math.abs(x - 14.5), Math.abs(z - 13.5)) < r) g.set(x, 128 + k, z, k % 6 < 2 ? RS[1] : RS[2]); }
  g.box(14, 200 - 3, 13, 16, 200, 15, RS[3]);
  return g;
};
/** linden tree: trunk + lumpy canopy in dark greens (place at scale 2) */
export const linden = (seed = 1) => {
  const g = new VoxelGrid(34, 46, 34), GN = RAMPS.green;
  g.box(15, 0, 15, 19, 18, 19, RAMPS.wood[1]);
  for (let x = 0; x < 34; x++) for (let y = 12; y < 46; y++) for (let z = 0; z < 34; z++) {
    const r = Math.hypot((x - 16.5) / 16, (y - 29) / 16, (z - 16.5) / 16) + (hash(Math.floor(x / 3) + seed, Math.floor(y / 3) * 7 + Math.floor(z / 3)) - 0.5) * 0.25;
    if (r < 1) g.set(x, y, z, y > 34 && hash(x + seed, z * y) < 0.5 ? GN[3] : r > 0.8 ? GN[2] : GN[3]);
  }
  return g;
};
/** rye patch (w x d voxels), grey-gold, with ergot spurs (dark violet) on a share `ergot` of the heads */
export const ryePatch = (w: number, d: number, seed: number, ergot = 0, fine = 1, sparse = 0.45) => {
  const RY = RAMPS.rye, E = RAMPS.ergot, g = new VoxelGrid(w, 16 * fine, d); g.scale = 1 / fine;
  for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
    if (hash(Math.floor(x / 3) + seed, Math.floor(z / 3)) < 0.04) continue;
    if (hash(x * 1.7 + seed, z * 2.3) < sparse) continue;                                    // sparse stalks
    const h = (10 + Math.floor(hash(x * 1.3 + seed, z * 0.9) * 4)) * fine;
    for (let y = 0; y < h; y++) g.set(x, y, z, y >= h - 3 * fine ? (hash(x + y, z * 1.7 + seed) < 0.3 ? RY[2] : RY[1]) : y < 4 * fine ? RY[0] : RY[1]);
    if (hash(x * 0.77 + seed * 5, z * 1.31) < ergot) for (let k = 0; k < fine + 1 && h + k < 16 * fine; k++) g.set(x, h - 1 + k, z, k ? E[2] : E[1]);
  }
  return g;
};

// ---------------------------------------------------------------- interiors and small props
/** sloped writing desk (scribe's desk) with a stool, front +z */
export const writingDesk = () => {
  const g = new VoxelGrid(22, 14, 14);
  for (const x of [1, 19]) for (const z of [2, 10]) g.box(x, 0, z, x + 2, 9 + (z < 5 ? 1 : 0), z + 2, DW[2]);
  for (let z = 1; z < 13; z++) { const y = 10 + Math.floor((12 - z) / 4); g.box(0, y - 1, z, 22, y, z + 1, WD[2]); }
  return g;
};
/** open ledger: two cream pages ruled with ink lines, 4x fine (scale 0.25): ~0.45 x 0.32 m */
export const ledger = (seed = 1) => {
  const g = new VoxelGrid(50, 3, 36); g.scale = 0.25;
  g.box(0, 0, 0, 50, 1, 36, RAMPS.mahog[2]);
  for (let x = 1; x < 49; x++) for (let z = 1; z < 35; z++) {
    const page = x < 24 ? x - 1 : x - 26, ruled = z % 3 === 0 && z > 3 && z < 33 && page > 2 && page < 21 && hash(seed + x * 0.3, z) < 0.85;
    if (x === 24 || x === 25) { g.set(x, 1, z, CR[2]); continue; }
    g.set(x, 1, z, CR[4]); if (ruled) g.set(x, 2, z, RAMPS.ink[1]);
  }
  return g;
};
/** candle on a dish (lamp flame), 4x fine (scale 0.25) */
export const candle = (h = 14) => {
  const g = new VoxelGrid(7, h + 5, 7); g.scale = 0.25;
  g.box(0, 0, 0, 7, 1, 7, RAMPS.ochre[2]); g.box(2, 1, 2, 5, h, 5, CR[4]);
  g.lamp(3, h, 3, "#ffb050"); g.lamp(3, h + 1, 3, "#ffd070"); g.lamp(3, h + 2, 3, "#fff0b0");
  return g;
};
/** stone altar with a white cloth and a gilt cross */
export const altar = () => {
  const g = new VoxelGrid(30, 30, 12);
  g.box(0, 0, 0, 30, 11, 12, (x, y) => (y % 4 === 0 ? ST[2] : ST[3]));
  g.box(-1 + 1, 11, 0, 30, 12, 12, RAMPS.white[3]); g.box(4, 3, 11, 26, 11, 12, (x) => (x % 3 === 0 ? RAMPS.white[2] : RAMPS.white[3]));
  g.box(14, 12, 4, 16, 28, 6, RAMPS.ochre[3]); g.box(10, 22, 4, 20, 24, 6, RAMPS.ochre[3]);
  return g;
};
/** pair of red shoes, each marked with a cross on the toe; 4x fine (scale 0.25): ~0.27 m long */
export const redShoes = () => {
  const g = new VoxelGrid(26, 8, 32); g.scale = 0.25;
  const R = RAMPS.red;
  for (const x0 of [1, 14]) for (let x = 0; x < 10; x++) for (let z = 0; z < 30; z++) {
    const toe = z > 22 ? Math.hypot(x - 4.5, (z - 22) * 0.8) < 5 : Math.abs(x - 4.5) < 4.6;
    if (!toe) continue;
    for (let y = 0; y < (z < 12 ? 7 : 4); y++) {
      if (y > 0 && z > 3 && z < 14 && Math.abs(x - 4.5) < 3) continue;                    // opening
      g.set(x0 + x, y, z + 1, y === 0 ? RAMPS.dwood[1] : y === 3 && z > 16 && ((Math.abs(x - 4.5) < 0.6 && z > 18 && z < 27) || (z === 22 && Math.abs(x - 4.5) < 3)) ? RAMPS.white[3] : R[(x === 0 || x === 9) ? 1 : 2]);
    }
  }
  return g;
};
/** small hand cross, 4x fine (scale 0.25) */
export const handCross = () => {
  const g = new VoxelGrid(10, 18, 2); g.scale = 0.25;
  g.box(4, 0, 0, 6, 18, 2, WD[3]); g.box(0, 11, 0, 10, 13, 2, WD[3]);
  return g;
};
/** stone plinth for a statue (sprite stands on top at y = 10 voxels) */
export const plinth = (h = 10) => {
  const g = new VoxelGrid(12, h, 12);
  g.box(0, 0, 0, 12, 2, 12, ST[2]); g.box(1, 2, 1, 11, h - 2, 11, ST[3]); g.box(0, h - 2, 0, 12, h, 12, ST[2]);
  return g;
};
/** glass flask on a stand (the physician's urine flask, a period sign of doctors), 4x fine (scale 0.25) */
export const flask = () => {
  const g = new VoxelGrid(12, 26, 12); g.scale = 0.25;
  for (let x = 0; x < 12; x++) for (let y = 0; y < 26; y++) for (let z = 0; z < 12; z++) {
    const r = Math.hypot(x - 5.5, z - 5.5);
    if ((y < 12 && Math.hypot(r, y - 6) < 6) || (y >= 12 && y < 22 && r < 1.6)) g.set(x, y, z, y < 7 ? RAMPS.mustard[2] : RAMPS.white[2]);
  }
  return g;
};
