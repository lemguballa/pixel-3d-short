// Kamakura-period Japan (c. 1300) voxel kit, first used by "Masamune vs. Muramasa" (2026-11-13). Our own builders in
// the locked look (baked AO, our palette): a Japanese maple in autumn gold (scale 2), a cedar / sugi (scale 2), a
// swordsmith's thatched forge hut with a glowing hearth and a shimenawa rope (ruin = the same hut abandoned, roof fallen
// in, mossy), a tachi (fine: place as is, scale is built in), floating maple leaves and leaf halves (fine), a plain
// wooden torii, a bonsai pine on a stand (fine), a veranda (engawa) with shoji, a sword stand (katana-kake) and a
// paper floor lantern (andon), a castle room wall (pillars + fusuma). Every builder returns a VoxelGrid with its FRONT
// facing +z; grid unit = VOX (0.09 m) unless the builder sets `scale` (fine pieces) or says "scale 2".
// No deep reds anywhere near a blade: the maple is orange-gold (ramp momiji), never crimson.
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const MJ = RAMPS.momiji, SG = RAMPS.sugi, WD = RAMPS.wood, DW = RAMPS.dwood, TH = RAMPS.thatch, ST = RAMPS.stone, CR = RAMPS.cream;
const SV = RAMPS.silver, MO = RAMPS.moss, WH = RAMPS.white, K = RAMPS.ink, OC = RAMPS.ochre, STL = RAMPS.steel, BK = RAMPS.bark;
const GR = RAMPS.grey, PE = RAMPS.peat, MU = RAMPS.mustard, SL = RAMPS.slate;

// ---------------------------------------------------------------- trees (scale 2: 0.18 m voxels)
/** Japanese maple in autumn (~6-7 m at scale 2): a short leaning grey trunk that forks low, a wide layered umbrella crown
 *  of orange-gold leaves in flat tiers (the tell), airy so the branches show through. Base at (W/2, 0, W/2). */
export const maple = (seed: number) => {
  const W = 34, c = W / 2, H = 34, g = new VoxelGrid(W, H + 4, W);
  const lean = (hash(seed, 1) - 0.5) * 0.3;
  for (let y = 0; y < 12; y++) { const ox = Math.round(lean * y); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) g.set(c - 1 + a + ox, y, c - 1 + b, (y + a) % 4 === 0 ? SV[1] : a + b > 0 ? SV[2] : SV[3]); }
  const tiers: [number, number, number, number][] = [];                    // [x, y, z, r] crown pads
  const nb = 4 + Math.floor(hash(seed, 2) * 2), tx = c + Math.round(lean * 12);
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * Math.PI * 2 + hash(seed, 10 + i), d = 5 + hash(seed, 20 + i) * 6, ty = 14 + Math.floor(hash(seed, 30 + i) * 14);
    const ex = tx + Math.cos(a) * d, ez = c + Math.sin(a) * d;
    for (let k = 0; k <= 10; k++) { const q = k / 10; g.set(Math.floor(tx + (ex - tx) * q), Math.round(11 + (ty - 11) * q), Math.floor(c + (ez - c) * q), SV[2]); }
    tiers.push([ex, ty, ez, 5 + hash(seed, 40 + i) * 3]);
  }
  tiers.push([tx, 28 + hash(seed, 3) * 3, c, 7]);
  for (const [mx, my, mz, mr] of tiers) for (let x = Math.floor(mx - mr - 1); x <= mx + mr + 1; x++) for (let z = Math.floor(mz - mr - 1); z <= mz + mr + 1; z++) for (let y = Math.floor(my - 2); y <= my + 2; y++) {
    const d = Math.hypot((x + 0.5 - mx) / mr, (y + 0.5 - my) / 2.4, (z + 0.5 - mz) / mr);
    const n = hash(Math.floor(x / 2) * 0.7 + seed, Math.floor(z / 2) * 1.3 + y * 0.37);
    if (d > 1 + (n - 0.5) * 0.3 || n < 0.22) continue;                      // airy, ragged edge
    const top = y >= my + 1;
    g.set(x, y, z, top ? (n < 0.55 ? MJ[4] : MJ[3]) : n < 0.4 ? MJ[1] : n < 0.8 ? MJ[2] : MJ[3]);
  }
  return g;
};
/** cedar (sugi, Cryptomeria) ~13-15 m at scale 2: a tall straight red-brown trunk, a narrow cone of clumpy blue-green
 *  tufts (the tell: knobbly tiers, not a smooth cone), bare lower third. Base at (W/2, 0, W/2). */
export const sugi = (seed: number) => {
  const H = 72 + Math.floor(hash(seed, 1) * 10), W = 18, c = W / 2, g = new VoxelGrid(W, H + 3, W);
  for (let y = 0; y < H; y++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) g.set(c - 1 + a, y, c - 1 + b, (y + a * 3) % 7 === 0 ? BK[0] : a + b > 0 ? BK[1] : BK[2]);
  const y0 = Math.floor(H * 0.3);
  for (let y = y0; y < H + 3; y++) {
    const k = (y - y0) / (H + 3 - y0), r = 1.2 + 6.2 * Math.pow(1 - k, 0.8) * (0.7 + 0.3 * Math.abs(Math.sin(y * 0.55 + seed)));
    for (let x = Math.floor(c - r - 1); x <= c + r + 1; x++) for (let z = Math.floor(c - r - 1); z <= c + r + 1; z++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c), n = hash(Math.floor(x / 2) + seed * 0.3, Math.floor(z / 2) * 1.7 + Math.floor(y / 3) * 0.41);
      if (d > r || n < 0.18) continue;
      if (d < r - 2.4 && y % 5 !== 0) continue;
      g.set(x, y, z, d > r - 1.2 && n > 0.7 ? SG[3] : n < 0.4 ? SG[0] : n < 0.8 ? SG[1] : SG[2]);
    }
  }
  return g;
};

// ---------------------------------------------------------------- the swordsmith's forge hut (scale 1)
/** a small smithy (kajiba), ~4.3 x 3.6 m: stone footing, dark post-and-beam frame, board walls on three sides, open
 *  front (+z), a steep thatched hip roof with a smoke gable, inside a clay hearth that glows (lamp cells), a box
 *  bellows, a stone anvil, and a shimenawa straw rope with white paper zigzags over the hearth (the tell of a Japanese
 *  forge). ruin = abandoned decades later: half the roof fallen in, no glow, moss on the stones and the thatch. */
export const forgeHut = (seed = 1, ruin = false) => {
  const w = 48, d = 40, E = 5, wallH = 24, roofH = 26, g = new VoxelGrid(w + 2 * E, wallH + roofH + 6, d + 2 * E);
  const x0 = E, x1 = E + w, z0 = E, z1 = E + d;
  const mossy = (c: string, x: number, y: number, z: number) => (ruin && hash(Math.floor(x / 3) + seed, Math.floor(z / 3) * 0.7 + Math.floor(y / 3)) < 0.35 ? (hash(x, z + y) < 0.5 ? MO[2] : MO[1]) : c);
  g.box(x0 - 1, 0, z0 - 1, x1 + 1, 2, z1 + 1, (x, y, z) => mossy(hash(Math.floor(x / 3), Math.floor(z / 3)) < 0.5 ? ST[2] : ST[3], x, y, z));   // footing
  g.box(x0, 2, z0, x1, 3, z1, (x, _y, z) => (hash(Math.floor(x / 4), z) < 0.5 ? PE[2] : PE[3]));                       // earth floor
  for (const [px, pz] of [[x0, z0], [x1 - 2, z0], [x0, z1 - 2], [x1 - 2, z1 - 2], [x0 + w / 2 - 1, z0], [x0 + w / 2 - 1, z1 - 2]]) g.box(px, 2, pz, px + 2, ruin && px > w / 2 ? 14 : wallH, pz + 2, DW[2]);
  // board walls: back and both sides (open front); ruin: gaps
  const board = (x: number, y: number, z: number) => (ruin && hash(Math.floor(x / 2) + 3, Math.floor(y / 3) + z) < 0.25 ? null : mossy((x + z) % 3 === 0 ? DW[2] : WD[1], x, y, z));
  g.box(x0, 3, z0, x1, wallH - 2, z0 + 1, board); g.box(x0, 3, z0, x0 + 1, wallH - 2, z1, board); g.box(x1 - 1, 3, z0, x1, wallH - 2, z1, board);
  g.box(x0, wallH - 2, z0, x1, wallH, z1, (x, y, z) => (x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1 ? DW[1] : null));    // wall plate
  // hearth: a clay box at the back with a glowing pit; bellows box beside it; anvil stone in front
  if (!ruin) {
    g.box(x0 + 8, 3, z0 + 3, x0 + 20, 9, z0 + 12, (x, y, z) => (y === 8 ? RAMPS.earth[2] : RAMPS.earth[1]));
    for (let x = x0 + 11; x < x0 + 17; x++) for (let z = z0 + 6; z < z0 + 10; z++) g.lamp(x, 8, z, (x + z) % 3 === 0 ? "#ffb060" : "#ff8a30");
    g.box(x0 + 20, 3, z0 + 4, x0 + 30, 9, z0 + 9, (x, y) => (y === 8 ? WD[3] : x % 3 === 0 ? DW[3] : WD[2]));          // bellows
    g.box(x0 + 13, 3, z0 + 17, x0 + 19, 7, z0 + 21, (_x, y) => (y === 6 ? ST[4] : ST[2]));                              // anvil stone
    g.box(x0 + 15, 7, z0 + 18, x0 + 18, 8, z0 + 20, GR[2]);                                                              // iron anvil block
    // shimenawa: a thick straw rope across the hut above the hearth, white paper shide hanging in zigzags
    for (let x = x0 + 4; x < x1 - 4; x++) { const sag = Math.round(2 * Math.sin(((x - x0 - 4) / (w - 8)) * Math.PI)); g.set(x, wallH - 4 - sag, z0 + 14, (x % 3 === 0 ? MU[1] : MU[2])); g.set(x, wallH - 5 - sag, z0 + 14, MU[2]); }
    for (const sx of [x0 + 12, x0 + 22, x0 + 32]) { const sag = Math.round(2 * Math.sin(((sx - x0 - 4) / (w - 8)) * Math.PI)); for (let k = 0; k < 5; k++) g.set(sx + (k % 2), wallH - 6 - sag - k, z0 + 14, WH[3]); }
  } else {
    g.box(x0 + 8, 3, z0 + 3, x0 + 20, 6, z0 + 12, (x, y, z) => mossy(RAMPS.earth[1], x, y, z));                          // the cold hearth, crumbled
    g.box(x0 + 13, 3, z0 + 17, x0 + 19, 6, z0 + 21, (x, y, z) => mossy(ST[2], x, y, z));
  }
  // thatched hip roof: thick layered thatch, a smoke gable at the ridge; ruin: the right half has fallen in
  for (let y = 0; y < roofH; y++) {
    const ix = Math.min(y, Math.floor((w / 2 + E) * 0.85)), iz = y;
    const ax = x0 - E + ix, bx = x1 + E - ix, az = z0 - E + iz, bz = z1 + E - iz;
    if (bz - az < 4) break;
    for (let x = ax; x < bx; x++) for (let z = az; z < bz; z++) {
      const edge = x < ax + 3 || x >= bx - 3 || z < az + 3 || z >= bz - 3;
      if (!edge && y > 0) continue;
      if (ruin && x > x0 + w * 0.45 && hash(Math.floor(x / 3) + 7, Math.floor(z / 3) + y * 0.3) < 0.7) continue;
      const n = hash(Math.floor(x / 2) * 0.7 + seed, Math.floor(z / 2) * 1.1 + y * 0.5);
      g.set(x, wallH + y, z, mossy(y === 0 && (z === az || z === bz - 1 || x === ax || x === bx - 1) ? TH[1] : n < 0.3 ? TH[1] : n < 0.8 ? TH[2] : TH[3], x, y + wallH, z));
    }
  }
  if (ruin) for (let i = 0; i < 40; i++) { const x = x0 + w / 2 + Math.floor(hash(seed, 200 + i) * (w / 2)), z = z0 + Math.floor(hash(seed, 300 + i) * d); g.box(x, 3, z, x + 3, 4 + Math.floor(hash(i, 2) * 2), z + 2, hash(i, 3) < 0.5 ? TH[1] : MO[1]); }  // fallen thatch inside
  return g;
};

// ---------------------------------------------------------------- the blade (fine: 2.25 cm voxels, scale built in)
/** a tachi standing upright, TIP DOWN at y = 0 (wedged into the stream bed), edge toward +x (face it into the
 *  current), ~1.0 m long: 34-voxel curved blade (back steel grey, a pale temper-line edge), a brass habaki, a round
 *  dark iron guard, an 11-voxel grip wrapped in a diamond pattern (wrap = its ramp: ink for Muramasa, indigo for
 *  Masamune), a dark cap. Origin = the tip (centre of the base). */
export const tachi = (wrap: keyof typeof RAMPS = "ink") => {
  const L = 34, g = new VoxelGrid(9, L + 18, 5), WR = RAMPS[wrap], cz = 2;
  const curve = (y: number) => Math.round(2.2 * Math.pow(y / (L + 16), 2) * 2);   // sori: the curve grows toward the grip
  for (let y = 0; y < L; y++) {
    const cx = 3 + curve(y), wdt = y < 3 ? 1 : 2;
    for (let k = 0; k < wdt; k++) g.set(cx + k, y, cz, k === wdt - 1 ? (y % 5 === 2 ? STL[4] : STL[3]) : STL[2]);   // edge to +x, back
    if (y > 4) g.set(cx, y, cz, STL[1]);                                                                             // the ridge line
  }
  const hy = L, hx = 3 + curve(L);
  g.box(hx - 1, hy, cz - 1, hx + 3, hy + 2, cz + 2, OC[3]);                                                         // habaki
  for (let x = hx - 3; x <= hx + 4; x++) for (let z = cz - 2; z <= cz + 2; z++) if (Math.hypot(x - hx - 0.5, z - cz) < 3.6) g.set(x, hy + 2, z, K[2]);   // tsuba
  for (let y = hy + 3; y < hy + 14; y++) { const cx = 3 + curve(y); for (let k = 0; k < 2; k++) for (let z = cz - 0; z <= cz; z++) g.set(cx + k, y, z, (y + k) % 3 === 0 ? WH[2] : WR[Math.min(2, WR.length - 1)]); g.set(cx, y, cz + 1, WR[1]); g.set(cx + 1, y, cz - 1, WR[1]); }
  g.box(3 + curve(hy + 14), hy + 14, cz - 1, 5 + curve(hy + 14), hy + 15, cz + 2, K[2]);                            // kashira
  g.scale = 0.25;
  return g;
};

// ---------------------------------------------------------------- leaves (fine: 1.6 cm voxels)
/** a floating maple leaf (~11 cm): five lobes, the edges curled up 1 voxel (so it reads from the side too), orange-
 *  gold. half: -1 = left half only, 1 = right half only (a leaf cut clean in two along its midrib). Centre at the base. */
export const leaf = (seed = 1, half: -1 | 0 | 1 = 0) => {
  const N = 9, c = 4, g = new VoxelGrid(N, 2, N);
  const col = [MJ[2], MJ[3], MJ[3], MJ[4]];
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
    if (half < 0 && x > c) continue; if (half > 0 && x < c) continue;
    const dx = x - c, dz = z - c + 1, r = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
    const lobe = 3.1 + 1.6 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3);             // 5 pointed lobes
    if (r > lobe || (dz < -2 && Math.abs(dx) < 1)) continue;
    const edge = r > lobe - 1.1;
    g.set(x, edge ? 1 : 0, z, x === c ? MJ[1] : col[Math.floor(hash(seed + x, z) * col.length)]);
  }
  g.set(c, 0, 0, MJ[1]);                                                         // stem
  g.scale = 0.18;
  return g;
};

// ---------------------------------------------------------------- shrine gate, bonsai, veranda (scale 1 / fine)
/** a plain wooden torii (~3.2 m): two round posts, a straight tie beam (nuki), a top lintel (kasagi) with upturned ends */
export const torii = () => {
  const w = 40, h = 36, g = new VoxelGrid(w + 8, h + 2, 4);
  for (const px of [6, w]) g.box(px, 0, 1, px + 2, h - 3, 3, (x) => (x === px ? WD[2] : WD[1]));
  g.box(3, h - 10, 1, w + 5, h - 8, 3, WD[2]);
  for (let x = 0; x < w + 8; x++) { const lift = x < 3 || x > w + 4 ? 1 : 0; g.set(x, h - 3 + lift, 1, DW[2]); g.set(x, h - 3 + lift, 2, DW[2]); g.set(x, h - 2 + lift, 1, DW[3]); g.set(x, h - 2 + lift, 2, DW[3]); }
  g.box(w / 2 + 2, h - 8, 1, w / 2 + 4, h - 3, 3, WD[2]);
  return g;
};
/** a bonsai pine on a low stand (fine: 2.25 cm voxels, ~0.6 m tall): a dark glazed pot, a twisted trunk, flat dark green
 *  pads. prune(i) = which twig is trimmed: returns the grid plus `twig` = the one twig drawn separately (it falls). */
export const bonsai = () => {
  const g = new VoxelGrid(30, 30, 20), cx = 14, cz = 10;
  g.box(4, 0, 4, 26, 2, 16, WD[1]); g.box(6, 2, 6, 24, 6, 14, (x, y) => (y === 5 ? SL[2] : SL[1]));                 // stand, pot
  g.box(7, 5, 7, 23, 6, 13, PE[2]);
  const pts: [number, number][] = [];
  for (let y = 6; y < 22; y++) { const x = Math.round(cx + 3 * Math.sin(y * 0.35)); pts.push([x, y]); g.box(x - 1, y, cz - 1, x + 1, y + 1, cz + 1, y % 4 === 0 ? BK[1] : BK[2]); }
  const pads: [number, number, number][] = [[cx - 7, 15, 4], [cx + 7, 18, 4], [cx - 2, 23, 5], [cx + 4, 12, 3]];
  for (const [px, py, r] of pads) for (let x = px - r; x <= px + r; x++) for (let z = cz - r + 1; z <= cz + r - 1; z++) for (let y = py; y < py + 2; y++) {
    if (Math.hypot(x - px, (z - cz) * 1.2) > r) continue;
    g.set(x, y, z, y === py + 1 ? (hash(x, z) < 0.5 ? RAMPS.pine[2] : RAMPS.pine[1]) : RAMPS.pine[1]);
  }
  g.scale = 0.25;
  return g;
};
/** the trimmed twig: a short branch with a small needle tuft (fine, same scale as bonsai) */
export const twigCut = () => {
  const g = new VoxelGrid(6, 3, 3);
  g.box(0, 1, 1, 3, 2, 2, BK[2]); g.box(3, 0, 0, 6, 3, 3, (x, y) => (y === 2 ? RAMPS.pine[2] : RAMPS.pine[1]));
  g.scale = 0.25;
  return g;
};
/** a veranda (engawa) along a house front: raised plank deck on posts (deck at ~0.5 m), shoji panels behind, the roof
 *  eave above with dark tiles; front +z. w voxels wide. */
export const engawa = (w = 70) => {
  const d = 34, g = new VoxelGrid(w, 40, d);
  for (let x = 0; x < w; x += 14) g.box(x, 0, d - 4, x + 2, 6, d - 2, DW[2]);
  g.box(0, 5, 10, w, 6, d, (x) => (x % 5 === 0 ? WD[2] : WD[3]));                                                    // deck boards
  for (let x = 0; x < w; x++) for (let y = 6; y < 30; y++) {                                                         // shoji wall
    const fr = x % 12 === 0 || y === 6 || y === 29 || y % 6 === 0 || x % 4 === 0;
    g.set(x, y, 10, fr ? WD[1] : CR[4]);
  }
  for (let x = 0; x < w; x += 24) g.box(x, 6, 9, x + 2, 34, 11, DW[2]);
  for (let z = 0; z < 20; z++) { const y = 36 - Math.floor(z / 4); g.box(0, y, z, w, y + 1, z + 1, (x) => ((x + z) % 4 === 0 ? SL[1] : SL[2])); }   // short eave: the deck stays open from above
  return g;
};
/** a sword stand (katana-kake): a black lacquer base and two curved uprights holding one sheathed sword level, ~0.6 m
 *  wide (fine: 2.25 cm voxels) */
export const swordStand = () => {
  const g = new VoxelGrid(30, 18, 8);
  g.box(0, 0, 1, 30, 2, 7, K[1]); g.box(0, 2, 2, 30, 3, 6, K[2]);
  for (const px of [5, 23]) { g.box(px, 3, 3, px + 2, 14, 5, K[1]); g.set(px + 2, 13, 4, K[1]); g.set(px - 1, 13, 4, K[1]); }
  for (let x = 1; x < 29; x++) { const y = 14 + Math.round(1.2 * Math.pow((x - 15) / 15, 2)); g.set(x, y, 4, x < 9 ? K[0] : x === 9 ? OC[3] : DW[1]); g.set(x, y + 1, 4, x < 9 ? K[2] : DW[2]); }   // grip left, scabbard right
  g.scale = 0.25;
  return g;
};
/** a paper floor lantern (andon, ~0.8 m): a wooden frame with cream paper sides that glow (lamp cells) */
export const andon = () => {
  const g = new VoxelGrid(6, 10, 6);
  for (const [x, z] of [[0, 0], [5, 0], [0, 5], [5, 5]]) g.box(x, 0, z, x + 1, 10, z + 1, DW[2]);
  for (let y = 3; y < 9; y++) for (let k = 1; k < 5; k++) { g.lamp(k, y, 0, "#ffd49a"); g.lamp(k, y, 5, "#ffd49a"); g.lamp(0, y, k, "#ffd49a"); g.lamp(5, y, k, "#ffd49a"); }
  g.box(0, 9, 0, 6, 10, 6, DW[2]);
  return g;
};
/** a castle room back wall (front +z): dark wood pillars every 2 m, plain cream fusuma (sliding panels) with dark
 *  frames and small round pulls, a lintel, a plaster band above. w voxels wide, 3 m high */
export const roomWall = (w = 90) => {
  const h = 34, g = new VoxelGrid(w, h, 3);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const pillar = x % 22 < 2, lintel = y >= 24 && y < 26, frame = (x % 11 === 2 || x % 11 === 1) || y === 0 || y === 23;
    g.set(x, y, 1, pillar ? DW[2] : lintel ? DW[1] : y > 25 ? CR[3] : frame ? DW[1] : (x + y) % 9 === 0 ? CR[2] : CR[3]);
    if (pillar) g.set(x, y, 2, DW[3]);
  }
  for (let x = 6; x < w; x += 11) g.set(x, 11, 2, K[2]);
  return g;
};
