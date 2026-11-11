// Philippine tropics, 1944-1974: our own voxel kit for "The Soldier Who Didn't Know the War Ended" (Hiroo Onoda on
// Lubang). Researched in projects/onoda-short/ASSETS.md. Locked look: baked AO, our palette, true size against a 1.7 m
// sprite. Every builder returns a VoxelGrid with its FRONT facing +z; grid unit = VOX (0.09 m). Plants marked
// "scale 2" are built on the 0.18 m grid like siberia.ts conifers (place them with scale 2).
//   coconutPalm (scale 2, 9-11 m)   banana (scale 1, ~3 m)       bamboo clump (scale 2, 9-12 m)
//   jungleTree  (scale 2, 14-17 m, buttress roots, umbrella crown, lianas)
//   leafShelter (lean-to of bamboo + palm thatch)  nipaHut (bahay kubo on stilts)  campfire (stones, logs, embers)
//   boat (7 m wooden launch)  plane (scale 4: generic twin or single engine, no markings)
//   tent (1970s A-frame, a Japanese flag draped on the front slope)  loudspeaker (horn on a tripod, 1959 search)
//   flagStand (Philippine flag on a pole)  hallWall (ceremony hall: plaster, dark wainscot, capiz-shell windows)
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const PA = RAMPS.palm, JU = RAMPS.jungle, BA = RAMPS.bamboo, TH = RAMPS.thatch, CO = RAMPS.coco, WD = RAMPS.wood;
const DW = RAMPS.dwood, ST = RAMPS.stone, GR = RAMPS.grey, WH = RAMPS.white, RD = RAMPS.red, OC = RAMPS.ochre;
const CR = RAMPS.cream, MO = RAMPS.moss;

// ---------------------------------------------------------------- coconut palm (scale 2)
/** curved ringed grey trunk leaning toward +x, a starburst of arched, drooping fronds, a cluster of nuts, one or two
 *  dead fronds hanging. Base at (c, 0, c). */
export const coconutPalm = (seed: number, lean = 1) => {
  const H = 48 + Math.floor(hash(seed, 1) * 12), L = 19, bend = (8 + hash(seed, 2) * 6) * lean;
  const W = 2 * (L + 4) + Math.ceil(Math.abs(bend)) + 4, c = Math.floor(W / 2) - Math.round(bend / 2), g = new VoxelGrid(W, H + 12, 2 * (L + 4) + 4);
  const cz = Math.floor(g.d / 2);
  const ox = (y: number) => Math.round(bend * Math.pow(y / H, 2.2));
  for (let y = 0; y < H; y++) {
    const x0 = c + ox(y), wide = y < 3 ? 1 : 0;
    for (let a = -wide; a < 2 + wide; a++) for (let b = -wide; b < 2 + wide; b++) {
      const ring = y % 3 === 0, lit = a + b >= 1;
      g.set(x0 + a, y, cz + b, ring ? CO[1] : lit ? (hash(seed + y, a) < 0.3 ? CO[2] : CO[3]) : CO[2]);
    }
  }
  const tx = c + ox(H) + 0.5, ty = H, tz = cz + 0.5;
  const nF = 10;
  for (let f = 0; f < nF; f++) {
    const a = (f / nF) * Math.PI * 2 + hash(seed, 10 + f) * 0.35, len = L * (0.8 + hash(seed, 20 + f) * 0.25);
    const droop = 0.8 + hash(seed, 30 + f) * 0.6, ca = Math.cos(a), sa = Math.sin(a);
    for (let k = 0; k < len; k++) {
      const q = k / len, y = ty + 2 + 4 * Math.sin(q * Math.PI * 0.55) - droop * 11 * q * q;
      const x = tx + ca * k, z = tz + sa * k;
      g.set(Math.floor(x), Math.round(y), Math.floor(z), PA[2]);
      const wl = Math.round((q < 0.15 ? q / 0.15 : 1 - (q - 0.15) * 0.75) * 3.2);   // leaflets: wide in the middle
      for (let s = -wl; s <= wl; s++) {
        if (s === 0 || (k + s) % 3 === 0 && hash(f + k, s) < 0.25) continue;   // a few gaps between leaflets
        const lx = x - sa * s, lz = z + ca * s, ly = Math.round(y - Math.abs(s) * 0.45);
        g.set(Math.floor(lx), ly, Math.floor(lz), Math.abs(s) === wl ? PA[3] : hash(seed + k, s + f) < 0.35 ? PA[1] : PA[2]);
      }
    }
  }
  for (let y = ty - 1; y < ty + 5; y++) g.set(Math.floor(tx), y, Math.floor(tz), y > ty + 2 ? PA[4] : PA[3]);   // the spear leaf
  for (let n = 0; n < 6; n++) {                                                                          // nuts under the crown
    const a = (n / 6) * Math.PI * 2; g.set(Math.floor(tx + Math.cos(a) * 1.6), ty - 1 - (n % 2), Math.floor(tz + Math.sin(a) * 1.6), n % 3 === 0 ? PA[3] : OC[2]);
  }
  for (let d = 0; d < 1 + Math.floor(hash(seed, 40) * 2); d++) {                                          // dead fronds hanging down
    const a = hash(seed, 41 + d) * Math.PI * 2;
    for (let k = 1; k < 12; k++) { const y = ty - k, r = 1.2 + k * 0.18; for (const s of [-1, 0, 1]) g.set(Math.floor(tx + Math.cos(a) * r - Math.sin(a) * s * (k > 3 ? 1 : 0)), y, Math.floor(tz + Math.sin(a) * r + Math.cos(a) * s * (k > 3 ? 1 : 0)), k % 4 === 0 ? TH[1] : TH[2]); }
  }
  return g;
};

// ---------------------------------------------------------------- banana plant (scale 1)
/** a thick green pseudo-stem ~1.8 m, 7 paddle leaves (2 m) arching out with torn edges, a hanging bud, a dead leaf */
export const banana = (seed: number) => {
  const H = 20 + Math.floor(hash(seed, 1) * 5), L = 22, g = new VoxelGrid(2 * L + 8, H + 14, 2 * L + 8), c = L + 4;
  for (let y = 0; y < H; y++) for (let a = -1; a < 3; a++) for (let b = -1; b < 3; b++) {
    if ((a === -1 || a === 2) && (b === -1 || b === 2)) continue;
    g.set(c + a, y, c + b, y % 5 === 0 ? MO[2] : a + b > 1 ? PA[3] : PA[2]);
  }
  const nL = 7;
  for (let l = 0; l < nL; l++) {
    const a = (l / nL) * Math.PI * 2 + hash(seed, 5 + l) * 0.5, ca = Math.cos(a), sa = Math.sin(a), len = L * (0.75 + hash(seed, 12 + l) * 0.3);
    const y0 = H - 2 + (l % 3);
    for (let k = 0; k < len; k++) {
      const q = k / len, y = y0 + 9 * Math.sin(q * Math.PI * 0.5) - 10 * q * q * q;
      const x = c + 0.5 + ca * k, z = c + 0.5 + sa * k;
      g.set(Math.floor(x), Math.round(y), Math.floor(z), PA[3]);
      if (k < 4) continue;
      const wl = Math.round(Math.sin(Math.min(1, (q - 0.15) / 0.85) * Math.PI) * 4.5);
      for (let s = -wl; s <= wl; s++) {
        if (s === 0) continue;
        if (Math.abs(s) >= 3 && hash(seed + k, s * 3 + l) < 0.2) continue;                                   // torn edges
        const lx = x - sa * s, lz = z + ca * s, ly = Math.round(y - Math.abs(s) * 0.3);
        g.set(Math.floor(lx), ly, Math.floor(lz), Math.abs(s) >= wl - 1 ? PA[4] : hash(k, s + l) < 0.3 ? PA[2] : PA[3]);
      }
    }
  }
  const ba = hash(seed, 30) * Math.PI * 2;                                                                    // hanging bud
  for (let k = 0; k < 6; k++) g.set(Math.floor(c + 0.5 + Math.cos(ba) * (2 + k * 0.4)), H + 2 - k, Math.floor(c + 0.5 + Math.sin(ba) * (2 + k * 0.4)), k < 4 ? PA[2] : RAMPS.purple[1]);
  const da = ba + 2.4;                                                                                        // a dead leaf hanging against the stem
  for (let k = 0; k < 12; k++) for (const s of [0, 1]) g.set(Math.floor(c + 0.5 + Math.cos(da) * (2 + s)), H - k, Math.floor(c + 0.5 + Math.sin(da) * (2 + s)), k % 3 === 0 ? TH[1] : TH[2]);
  return g;
};

// ---------------------------------------------------------------- bamboo clump (scale 2)
/** 12-16 culms with node bands, arching outward, feathery leaf sprays on the upper half */
export const bamboo = (seed: number) => {
  const N = 12 + Math.floor(hash(seed, 1) * 5), Hm = 56, W = 44, c = W / 2, g = new VoxelGrid(W, Hm + 6, W);
  for (let i = 0; i < N; i++) {
    const a0 = hash(seed, 10 + i) * Math.PI * 2, r0 = Math.sqrt(hash(seed, 20 + i)) * 3, H = Math.round(Hm * (0.65 + hash(seed, 30 + i) * 0.35));
    const bx = c + Math.cos(a0) * r0 * 1.5, bz = c + Math.sin(a0) * r0 * 1.5, arch = 12 + hash(seed, 40 + i) * 9;
    for (let y = 0; y < H; y++) {
      const q = y / H, off = arch * Math.pow(q, 2.2), x = Math.floor(bx + Math.cos(a0) * off), z = Math.floor(bz + Math.sin(a0) * off), yy = Math.round(y - 4 * Math.pow(q, 4));
      g.set(x, yy, z, y % 4 === 0 ? BA[1] : (i + Math.floor(y / 4)) % 3 === 0 ? BA[3] : BA[2]);
      if (q > 0.58 && y % 2 === 0) for (let s = 0; s < 7; s++) {                                               // leaf sprays: dense
        const la = (s / 9) * Math.PI * 2 + hash(i * 31 + y, s) * 0.7, lr = 1 + hash(y + i, s * 7) * (1 + 2 * q);
        const lx = Math.floor(x + Math.cos(la) * lr), lz = Math.floor(z + Math.sin(la) * lr), ly = yy - Math.round(lr * 0.4);
        const n = hash(Math.floor(lx / 2) + i, Math.floor(lz / 2) * 1.3 + Math.floor(ly / 2));       // colour in 2-voxel clusters
        g.set(lx, ly, lz, ly > yy - 1 ? PA[3] : n < 0.3 ? PA[1] : n < 0.8 ? PA[2] : PA[3]);
        if (lr > 2) g.set(Math.floor(x + Math.cos(la) * (lr - 1)), ly, Math.floor(z + Math.sin(la) * (lr - 1)), n < 0.5 ? PA[2] : PA[1]);
      }
    }
  }
  return g;
};

// ---------------------------------------------------------------- lowland rainforest tree (scale 2)
/** plank buttress roots, a tall pale trunk with moss, an umbrella crown of 3-5 flat leafy masses, lianas hanging */
export const jungleTree = (seed: number) => {
  const T = 52 + Math.floor(hash(seed, 1) * 14), Rc = 15 + hash(seed, 2) * 3, W = Math.ceil(2 * Rc + 10), c = W / 2, g = new VoxelGrid(W, T + 16, W);
  for (let y = 0; y < T + 2; y++) {                                                                           // trunk
    const r = 2.2 - 0.5 * (y / T);
    for (let x = Math.floor(c - 3); x < c + 3; x++) for (let z = Math.floor(c - 3); z < c + 3; z++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c); if (d > r) continue;
      const n = hash(seed + Math.floor(y / 3), x * 0.7 + z * 0.3);
      g.set(x, y, z, n < 0.12 && y < T * 0.6 ? MO[2] : x + z > 2 * c ? ST[3] : n < 0.5 ? ST[2] : RAMPS.silver[3]);
    }
  }
  for (let b = 0; b < 5; b++) {                                                                               // buttresses
    const a = (b / 5) * Math.PI * 2 + hash(seed, 50 + b) * 0.6, ca = Math.cos(a), sa = Math.sin(a);
    for (let k = 1; k < 8; k++) { const h = Math.round(11 * (1 - k / 8) ** 1.5); for (let y = 0; y < h; y++) g.set(Math.floor(c + ca * (1.6 + k)), y, Math.floor(c + sa * (1.6 + k)), y === h - 1 ? ST[3] : ST[2]); }
  }
  const nB = 3 + Math.floor(hash(seed, 3) * 3);                                                               // crown masses
  const masses: [number, number, number, number][] = [[c, T + 4, c, Rc * 0.75]];
  for (let i = 0; i < nB; i++) { const a = hash(seed, 60 + i) * Math.PI * 2, d = Rc * (0.45 + hash(seed, 70 + i) * 0.25); masses.push([c + Math.cos(a) * d, T - 1 + hash(seed, 80 + i) * 6, c + Math.sin(a) * d, Rc * (0.42 + hash(seed, 90 + i) * 0.18)]); }
  for (const [mx, my, mz, mr] of masses) {
    for (let k = 0; k < 8; k++) { const q = k / 8; g.set(Math.floor(c + (mx - c) * q), Math.round(T - 6 + (my - T + 6) * q), Math.floor(c + (mz - c) * q), DW[3]); }   // branch
    for (let x = Math.floor(mx - mr - 1); x <= mx + mr + 1; x++) for (let z = Math.floor(mz - mr - 1); z <= mz + mr + 1; z++) for (let y = Math.floor(my - 4); y <= my + 5; y++) {
      const d = Math.hypot((x + 0.5 - mx) / mr, (y + 0.5 - my) / 4.2, (z + 0.5 - mz) / mr);
      const bump = (hash(seed + Math.floor(x / 3) * 0.7, Math.floor(z / 3) * 1.3 + Math.floor(y / 2) * 0.4) - 0.5) * 0.35;
      if (d > 1 + bump || d < 0.72) continue;
      const top = y > my + 1.5;
      const n = hash(Math.floor(x / 2) + seed, Math.floor(z / 2) * 1.7 + y);
      g.set(x, y, z, top ? (n < 0.45 ? JU[4] : JU[3]) : n < 0.4 ? JU[1] : n < 0.85 ? JU[2] : JU[3]);
    }
  }
  for (let v = 0; v < 4; v++) {                                                                               // lianas
    const a = hash(seed, 100 + v) * Math.PI * 2, r = Rc * (0.35 + hash(seed, 110 + v) * 0.3), x = Math.floor(c + Math.cos(a) * r), z = Math.floor(c + Math.sin(a) * r);
    const y1 = T - 2, y0 = Math.floor(T * (0.25 + hash(seed, 120 + v) * 0.35));
    for (let y = y0; y < y1; y++) g.set(x + (y % 9 === 0 ? 1 : 0), y, z, y % 5 === 0 ? JU[3] : JU[2]);
  }
  return g;
};

// ---------------------------------------------------------------- camps and the village (scale 1)
/** a lean-to: bamboo frame, a sloping roof of palm thatch (high at the front, +z), a low bamboo sleeping platform */
export const leafShelter = (seed = 1) => {
  const w = 30, d = 22, g = new VoxelGrid(w + 4, 22, d + 4);
  for (const x of [2, w / 2 + 1, w]) { g.box(x, 0, d, x + 1, 18, d + 1, BA[2]); g.box(x, 0, 2, x + 1, 6, 3, BA[2]); }
  for (let z = 1; z < d + 3; z++) {
    const y = Math.round(6 + (z - 2) * (12 / (d - 2)));
    for (let x = 0; x < w + 3; x++) {
      const n = hash(seed + x * 0.3, z * 0.7);
      g.set(x, y, z, (z + (x % 2)) % 3 === 0 ? TH[1] : n < 0.25 ? PA[1] : n < 0.6 ? TH[2] : TH[3]);
      if (z === d + 2 && x % 2 === 0 && hash(x, seed) < 0.6) g.set(x, y - 1, z, TH[2]);                          // ragged front edge
    }
  }
  g.box(4, 3, 5, w - 2, 4, d - 3, (x) => (x % 3 === 0 ? BA[1] : BA[3]));                                        // platform
  for (const [x, z] of [[4, 5], [w - 3, 5], [4, d - 4], [w - 3, d - 4]]) g.box(x, 0, z, x + 1, 3, z + 1, BA[2]);
  return g;
};
/** bahay kubo: a woven-bamboo house on stilts, steep thatched hip roof, a ladder and a door at the front (+z),
 *  a window with a propped-up shutter. ~4 x 4 m floor, ~5.5 m to the ridge. */
export const nipaHut = (seed = 1) => {
  const w = 44, d = 40, S = 13, Hw = 22, O = 4, g = new VoxelGrid(w + 2 * O + 2, S + Hw + 30, d + 2 * O + 12);
  const x0 = O + 1, z0 = O + 1, x1 = x0 + w, z1 = z0 + d;
  for (const x of [x0, x0 + w / 2, x1 - 2]) for (const z of [z0, z1 - 2]) g.box(x, 0, z, x + 2, S, z + 2, (_x, y) => (y % 4 === 0 ? WD[1] : WD[2]));
  g.box(x0 - 1, S, z0 - 1, x1 + 1, S + 1, z1 + 1, (x, _y, z) => ((x + z) % 3 === 0 ? BA[1] : BA[2]));                 // slatted floor edge
  const weave = (a: number, y: number) => ((Math.floor(a / 2) + Math.floor(y / 2)) % 2 === 0 ? TH[3] : TH[4]);
  for (let y = S + 1; y < S + Hw; y++) {
    for (let x = x0; x < x1; x++) { g.set(x, y, z0, weave(x, y)); g.set(x, y, z1 - 1, weave(x + 1, y)); }
    for (let z = z0; z < z1; z++) { g.set(x0, y, z, weave(z, y)); g.set(x1 - 1, y, z, weave(z + 1, y)); }
  }
  for (let y = S + 1; y < S + Hw; y++) for (const x of [x0, x1 - 1]) for (const z of [z0, z1 - 1]) g.set(x, y, z, BA[2]);   // corner posts
  const mid = x0 + w / 2;
  g.box(mid - 5, S + 1, z1 - 1, mid + 5, S + 18, z1, DW[2]);                                                        // door (dark opening)
  for (let x = x0 + 6; x < x0 + 16; x++) for (let y = S + 9; y < S + 17; y++) g.set(x, y, z1 - 1, DW[1]);          // window
  for (let x = x0 + 5; x < x0 + 17; x++) for (let k = 0; k < 6; k++) g.set(x, S + 17 + Math.floor(k * 0.6), z1 + k, (x + k) % 3 === 0 ? TH[1] : TH[2]);   // propped shutter
  for (let y = 0; y < S; y++) for (const x of [mid - 4, mid + 3]) g.set(x, y, z1 + 3 + Math.floor((S - y) * 0.45), BA[2]);   // ladder
  for (let y = 2; y < S; y += 3) for (let x = mid - 4; x <= mid + 3; x++) g.set(x, y, z1 + 3 + Math.floor((S - y) * 0.45), BA[3]);
  const top = S + Hw, ry = 26;                                                                                    // steep hip roof
  for (let x = x0 - O; x < x1 + O; x++) for (let z = z0 - O; z < z1 + O; z++) {
    const dx = Math.max(0, Math.abs(x + 0.5 - (x0 + w / 2)) - w * 0.08) / (w / 2 + O), dz = Math.abs(z + 0.5 - (z0 + d / 2)) / (d / 2 + O);
    const h = Math.round(ry * (1 - Math.max(dx, dz)));
    for (let k = 0; k < 2; k++) {
      const y = top - 2 + h - k; if (y < top - 2) continue;
      g.set(x, y, z, k === 1 ? TH[1] : (y % 3 === 0 ? TH[1] : hash(x * 0.4 + seed, z * 0.3) < 0.3 ? TH[3] : TH[2]));
    }
  }
  return g;
};
/** campfire: a ring of stones, crossed sticks, glowing embers (lamp voxels) */
export const campfire = (seed = 1) => {
  const g = new VoxelGrid(12, 4, 12), c = 6;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const x = Math.round(c + Math.cos(a) * 4.4 - 0.5), z = Math.round(c + Math.sin(a) * 4.4 - 0.5); g.set(x, 0, z, ST[2]); if (i % 2) g.set(x, 1, z, ST[3]); }
  for (let k = -3; k <= 3; k++) { g.set(c + k, 1, c + Math.round(k * 0.3), DW[3]); g.set(c + Math.round(k * 0.3), 1, c + k, WD[2]); }
  for (const [x, z] of [[c - 1, c], [c, c], [c, c - 1], [c + 1, c + 1], [c - 1, c - 1]]) g.lamp(x, 0, z, hash(x + seed, z) < 0.5 ? "#ff8a3a" : "#ffc060");
  return g;
};

// ---------------------------------------------------------------- vehicles
/** a 7 m wooden motor launch, bow at +z: grey hull, plank deck, a small wheelhouse aft. Waterline at y 4. */
export const boat = (seed = 1) => {
  const L = 78, B = 22, g = new VoxelGrid(B + 2, 26, L + 2), c = (B + 2) / 2;
  for (let z = 0; z < L; z++) {
    const q = z / L, half = (B / 2) * (q > 0.7 ? Math.sqrt(Math.max(0, 1 - ((q - 0.7) / 0.3) ** 2)) : q < 0.06 ? 0.85 + q * 2.5 : 1);
    const sheer = 9 + Math.round(3 * Math.max(0, (q - 0.75) / 0.25) ** 2);
    for (let y = 0; y < sheer; y++) {
      const hw = half * (0.55 + 0.45 * Math.min(1, y / 6));
      for (let x = Math.floor(c - hw); x < c + hw; x++) {
        const edge = x === Math.floor(c - hw) || x === Math.ceil(c + hw) - 1;
        if (y < sheer - 1 && !edge && y > 0) continue;                                                          // hollow hull
        g.set(x, y, z, y === sheer - 1 ? (edge ? WD[1] : WD[3]) : y < 4 ? GR[1] : y === 6 ? WH[1] : GR[2]);
      }
    }
    if (q < 0.7 && q > 0.04) for (let x = Math.floor(c - half) + 1; x < c + half - 1; x++) g.set(x, 7, z, (z % 4 === 0) ? WD[2] : WD[3]);   // deck
  }
  g.box(Math.floor(c - 6), 8, 6, Math.ceil(c + 6), 19, 22, (x, y, z) => (y === 18 ? GR[3] : y > 12 && y < 16 && (z === 21 || x === Math.floor(c - 6) || x === Math.ceil(c + 6) - 1) && (x + z) % 5 !== 0 ? RAMPS.slate[2] : GR[2]));
  g.box(Math.floor(c) - 1, 19, 12, Math.floor(c) + 1, 23, 14, DW[2]);                                            // exhaust stack
  void seed;
  return g;
};
/** a generic propeller plane, nose at +z (place at scale 4: span ~20 m twin / ~12 m single). No markings. */
export const plane = (twin = true, body: keyof typeof RAMPS = "grey") => {
  const P = RAMPS[body], span = twin ? 56 : 34, len = twin ? 44 : 28, g = new VoxelGrid(span + 2, 12, len + 4), c = (span + 2) / 2;
  for (let z = 0; z < len; z++) {                                                                                 // fuselage
    const q = z / len, r = q < 0.15 ? 1 + q * 10 : q > 0.85 ? 2.5 * (1 - (q - 0.85) / 0.15) + 0.6 : 2.5;
    for (let x = Math.floor(c - r); x < c + r; x++) for (let y = 0; y < 2 * r; y++) {
      if (Math.hypot(x + 0.5 - c, y + 0.5 - r) > r) continue;
      g.set(x, y + 3, z, y > r ? P[4] : P[3]);
    }
    if (q > 0.62 && q < 0.75) for (let x = Math.floor(c - 1.6); x < c + 1.6; x++) g.set(x, 3 + 5, z, RAMPS.slate[2]);   // cockpit glass
  }
  const wz = Math.floor(len * 0.5);
  for (let x = 0; x < span + 2; x++) { const t = Math.abs(x + 0.5 - c) / (span / 2); const ch = Math.round(6 - 2.5 * t); for (let z = wz; z < wz + ch; z++) g.set(x, 5, z, z === wz + ch - 1 ? P[4] : P[3]); }
  for (let x = Math.floor(c - 9); x < c + 9; x++) for (let z = 0; z < 4; z++) g.set(x, 6, z, P[3]);                 // tailplane
  for (let y = 6; y < 11; y++) for (let z = 0; z < 5 - Math.floor((y - 6) * 0.6); z++) g.set(Math.floor(c), y, z, P[3]);   // fin
  const engines = twin ? [c - 11, c + 11] : [c];
  for (const ex of engines) {
    const ez0 = twin ? wz - 3 : len - 3;
    for (let z = ez0; z < ez0 + (twin ? 10 : 4); z++) for (let x = Math.floor(ex - 1.5); x < ex + 1.5; x++) for (let y = 3; y < 6; y++) g.set(x, y, z, P[2]);
    const pz = ez0 + (twin ? 10 : 4);                                                                               // spinner + two blades
    g.set(Math.floor(ex), 4, pz, GR[1]); for (let k = 1; k < 4; k++) { g.set(Math.floor(ex) + k, 4 + k, pz, GR[2]); g.set(Math.floor(ex) - k, 4 - k, pz, GR[2]); }
  }
  return g;
};

// ---------------------------------------------------------------- 1970s camp, the 1959 search
/** an orange A-frame tent (ridge along x, door at +x), with a white flag with a red disc draped on the front slope */
export const tent = () => {
  const w = 24, d = 16, h = 13, g = new VoxelGrid(w + 4, h + 3, d + 4), cz = (d + 4) / 2;
  const OR = RAMPS.cloth;
  for (let x = 2; x < w + 2; x++) for (let z = 0; z < d + 4; z++) {
    const dz = Math.abs(z + 0.5 - cz), y = Math.round(h * (1 - dz / (d / 2 + 1)));
    if (y < 0) continue;
    for (let k = 0; k < 1; k++) g.set(x, y, z, x === w + 1 ? OR[2] : z > cz ? OR[3] : OR[2]);
    if (x === w + 1 || x === 2) for (let yy = 0; yy < y; yy++) g.set(x, yy, z, x === w + 1 && dz < 2.5 && yy < h - 4 ? DW[1] : OR[2]);   // ends, a dark door
  }
  for (let x = 6; x < 18; x++) for (let z = Math.ceil(cz); z < d + 4; z++) {                                        // the flag on the front slope
    const dz = z + 0.5 - cz, y = Math.round(h * (1 - dz / (d / 2 + 1))); if (dz > 7.5) continue;
    const u = x - 11.5, v = dz - 4; g.set(x, y + 1, z, Math.hypot(u, v * 1.2) < 2.4 ? RD[2] : WH[3]);
  }
  for (const [x, z] of [[0, 1], [w + 3, 1], [0, d + 2], [w + 3, d + 2]]) g.set(x, 0, z, GR[3]);                   // pegs
  return g;
};
/** a horn loudspeaker on a tripod (1959 search), horn facing +z, a cable on the ground */
export const loudspeaker = () => {
  const g = new VoxelGrid(14, 22, 30), c = 7;
  for (const [dx, dz] of [[-4, -3], [4, -3], [0, 4]]) for (let y = 0; y < 14; y++) { const q = y / 14; g.set(Math.round(c + dx * (1 - q)), y, Math.round(10 + dz * (1 - q)), GR[1]); }
  for (let y = 14; y < 16; y++) g.set(c, y, 10, GR[1]);
  for (let z = 6; z < 16; z++) {
    const r = 1 + (z - 6) * 0.42;
    for (let x = Math.floor(c - r); x <= c + r; x++) for (let y = Math.floor(17 - r); y <= 17 + r; y++) {
      const d = Math.hypot(x - c, y - 17); if (d > r || (d < r - 1.1 && z < 15)) continue;
      g.set(x, y, z, z === 15 && d < r - 1 ? GR[1] : y > 17 ? WH[2] : WH[1]);
    }
  }
  g.box(c - 1, 16, 3, c + 2, 19, 7, GR[2]);                                                                          // driver
  for (let z = 0; z < 30; z++) g.set(c + Math.round(Math.sin(z * 0.4) * 1.5), 0, z < 10 ? 10 - z : z, RAMPS.ink[2]); // cable
  return g;
};

// ---------------------------------------------------------------- the ceremony (scale 1)
/** the Philippine flag on a pole with a gold finial: blue over red, a white triangle at the hoist with a gold sun */
export const flagStand = () => {
  const g = new VoxelGrid(26, 30, 4), px = 2;
  g.box(px - 1, 0, 1, px + 2, 1, 3, DW[2]);
  for (let y = 0; y < 28; y++) g.set(px, y, 2, y > 26 ? OC[3] : DW[3]);
  g.set(px, 28, 2, OC[4]);
  const fw = 22, fh = 11, fy = 15;
  for (let x = 0; x < fw; x++) for (let y = 0; y < fh; y++) {
    const tri = x < (fh / 2 - Math.abs(y + 0.5 - fh / 2)) * 1.6;
    const sun = Math.hypot(x - 3, y + 0.5 - fh / 2) < 1.6;
    g.set(px + 1 + x, fy + y, 2, sun && tri ? OC[3] : tri ? WH[3] : y >= fh / 2 ? RAMPS.blue[2] : RD[2]);
  }
  return g;
};
/** ceremony hall back wall: cream plaster, dark wood wainscot, two tall windows with capiz-shell lattice (lit) */
export const hallWall = () => {
  const w = 110, h = 52, g = new VoxelGrid(w, h, 2);
  g.box(0, 0, 0, w, h, 1, (x, y) => (y < 12 ? (x % 8 === 0 ? DW[1] : DW[2]) : y === 12 ? DW[3] : y > h - 4 ? CR[2] : (x * 5 + y * 3) % 31 === 0 ? CR[2] : CR[3]));
  for (const wx of [14, 80]) for (let x = wx; x < wx + 16; x++) for (let y = 16; y < 44; y++) {
    const fr = x === wx || x === wx + 15 || y === 16 || y === 43;
    if (fr) { g.set(x, y, 1, DW[2]); continue; }
    if ((x - wx) % 3 === 0 || (y - 16) % 3 === 0) g.set(x, y, 1, DW[3]);
    else g.lamp(x, y, 1, "#f6e8cc");
  }
  return g;
};
