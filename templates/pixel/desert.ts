// Desert-town voxel kit, our own procedural buildings in the warm adobe style (style study: references/STYLE_BIBLE.md,
// "Voxel desert town"): blocky adobe walls with patchy tones and protruding stones, dark wood door frames, beam ends
// (vigas) through the walls, wooden loggias with red/orange cloth fringes, thin red stripes beside doorways, small
// glowing lamps, parapets with crenels, a cupola on towers. Market stalls, lamp posts, pots and crates as props.
// Every builder returns a VoxelGrid whose FRONT faces +z; rotate the mesh to face the street.
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const A = RAMPS.adobe, W = RAMPS.dwood, C = RAMPS.cloth;
const M = 7; // margin around the footprint for protrusions (beams, balconies, awnings, steps)

/** patchy adobe tone: blocky 5 x 4 x 5 cells, a darker dirt band at the foot, lighter near the top */
const adobe = (seed: number, h: number) => (x: number, y: number, z: number) => {
  if (y < 3) return A[2];
  // mostly one smooth sand tone; rare darker blotches and a few lighter ones (reference walls read calm)
  const n = hash(seed + Math.floor(x / 6) * 0.37 + Math.floor(z / 6) * 0.53, Math.floor(y / 5) * 0.71);
  if (y > h - 3) return A[4];
  if (n < 0.06) return A[2];
  if (n > 0.9) return A[4];
  return A[3];
};

export type HouseOpts = {
  w: number; d: number; h: number;        // footprint and wall height in voxels
  door?: number[];                         // door centre x offsets from the left wall
  windows?: [number, number][];            // [x centre, sill height] on the front
  sideWindows?: number;                    // windows per side wall
  beams?: number;                          // height of the viga row below the parapet (0 = none)
  loggia?: { x: number; y: number; w: number }; // balcony + covered loggia on the front
  awning?: number;                         // door index that gets a fringed awning
  cupola?: boolean; lamps?: boolean; stones?: number; stripes?: boolean;
};

export const house = (seed: number, o: HouseOpts) => {
  const top = o.h + (o.cupola ? 18 : 3);
  const g = new VoxelGrid(o.w + 2 * M, top + 2, o.d + 2 * M);
  const x0 = M, z0 = M, x1 = M + o.w, z1 = M + o.d, zo = z1; // zo = first layer in front of the facade
  const tone = adobe(seed, o.h);
  g.box(x0, 0, z0, x1, o.h, z1, tone);

  // parapet with crenels, and a dark band under it
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const edge = x < x0 + 2 || x >= x1 - 2 || z < z0 + 2 || z >= z1 - 2;
    if (!edge) continue;
    g.set(x, o.h, z, tone(x, o.h, z));
    const along = x < x0 + 2 || x >= x1 - 2 ? z - z0 : x - x0;
    if (along % 7 < 3) g.set(x, o.h + 1, z, A[4]);
  }
  g.paint(x0, o.h - 2, z1 - 1, x1, o.h - 1, z1, A[2]);

  // cupola (towers): a smaller room on the roof with its own small window and crenels
  if (o.cupola) {
    const cx0 = x0 + 4, cx1 = x1 - 4, cz0 = z0 + 4, cz1 = z1 - 4, ch = o.h + 15;
    g.box(cx0, o.h, cz0, cx1, ch, cz1, tone);
    for (let x = cx0; x < cx1; x++) for (let z = cz0; z < cz1; z++)
      if ((x === cx0 || x === cx1 - 1 || z === cz0 || z === cz1 - 1) && (x + z) % 4 < 2) g.set(x, ch, z, A[4]);
    const mx = Math.floor((cx0 + cx1) / 2);
    g.box(mx - 2, o.h + 5, cz1 - 2, mx + 2, o.h + 11, cz1, null); g.box(mx - 2, o.h + 5, cz1 - 3, mx + 2, o.h + 11, cz1 - 2, W[0]);
    g.box(mx - 3, o.h + 11, cz1, mx + 3, o.h + 12, cz1 + 1, W[1]);
  }

  // protruding stones and chipped plaster on every visible wall (drawn before openings, which cut through them)
  const nStones = o.stones ?? Math.round((o.w + o.d) * o.h / 70);
  for (let k = 0; k < nStones; k++) {
    const face = Math.floor(hash(seed, 100 + k) * 3), sw = 2 + Math.floor(hash(seed, 200 + k) * 4), sh = 1 + Math.floor(hash(seed, 300 + k) * 3);
    const along = Math.floor(hash(seed, 400 + k) * ((face === 0 ? o.w : o.d) - sw)), y = 2 + Math.floor(hash(seed, 500 + k) * (o.h - sh - 4));
    const col = hash(seed, 600 + k) < 0.5 ? A[2] : A[1];
    const chip = hash(seed, 700 + k) < 0.25;
    for (let i = 0; i < sw; i++) for (let j = 0; j < sh; j++) {
      const [x, z, ox, oz] = face === 0 ? [x0 + along + i, z1 - 1, 0, 1] : face === 1 ? [x0, z0 + along + i, -1, 0] : [x1 - 1, z0 + along + i, 1, 0];
      if (chip) { if (i < sw - 1 && j === 0) g.set(x, y + j, z, null); }
      else if (g.solid(x, y + j, z)) g.set(x + ox, y + j, z + oz, col);
    }
  }

  // beam ends (vigas) through the front and side walls
  if (o.beams) {
    const y = o.beams;
    for (let x = x0 + 2; x < x1 - 1; x += 5) { g.set(x, y, zo, W[2]); g.set(x, y, zo + 1, W[3]); }
    for (let z = z0 + 2; z < z1 - 1; z += 5) { g.set(x0 - 1, y, z, W[2]); g.set(x0 - 2, y, z, W[3]); g.set(x1, y, z, W[2]); g.set(x1 + 1, y, z, W[3]); }
  }

  // windows: 2-deep recess, dark back, wooden grille, lintel and light sill
  const win = (cx: number, y0: number, zf: number, dz: number, ww = 6, wh = 10) => {
    for (let x = cx - ww / 2; x < cx + ww / 2; x++) for (let y = y0; y < y0 + wh; y++) {
      g.set(x, y, zf, null); g.set(x, y, zf - dz, (x - cx) % 2 === 0 ? W[2] : null); g.set(x, y, zf - 2 * dz, W[0]);
    }
    for (let x = cx - ww / 2 - 1; x < cx + ww / 2 + 1; x++) { g.set(x, y0 + wh, zf + dz, W[1]); g.set(x, y0 - 1, zf + dz, A[5]); }
  };
  for (const [cx, y] of o.windows ?? []) win(x0 + cx, y, z1 - 1, 1);
  // side windows (rotated: build them on the x faces)
  const sideN = o.sideWindows ?? 0;
  for (let i = 0; i < sideN; i++) {
    const cz = z0 + Math.round(((i + 0.5) * o.d) / sideN), y0 = 14 + (i % 2) * 2;
    for (const [xf, dx] of [[x0, -1], [x1 - 1, 1]] as const) {
      for (let z = cz - 2; z < cz + 2; z++) for (let y = y0; y < y0 + 8; y++) { g.set(xf, y, z, null); g.set(xf - dx, y, z, W[0]); }
      for (let z = cz - 3; z < cz + 3; z++) { g.set(xf + dx, y0 + 8, z, W[1]); g.set(xf + dx, y0 - 1, z, A[5]); }
    }
  }

  // loggia: wooden balcony floor, posts, railing, roof slab with a cloth fringe, dark opening behind
  if (o.loggia) {
    const { x, y, w } = o.loggia, lx0 = x0 + x - w / 2, lx1 = x0 + x + w / 2;
    g.box(lx0 + 1, y + 1, z1 - 2, lx1 - 1, y + 13, z1, null); g.box(lx0 + 1, y + 1, z1 - 3, lx1 - 1, y + 13, z1 - 2, W[0]);
    g.box(lx0, y, zo, lx1, y + 1, zo + 5, W[2]);
    for (const px of [lx0, lx1 - 1]) g.box(px, y + 1, zo + 4, px + 1, y + 14, zo + 5, W[1]);
    for (let px = lx0; px < lx1; px++) { g.set(px, y + 5, zo + 4, W[3]); if ((px - lx0) % 3 === 0) g.box(px, y + 1, zo + 4, px + 1, y + 5, zo + 5, W[2]); }
    g.box(lx0 - 1, y + 14, zo - 1, lx1 + 1, y + 15, zo + 6, W[1]);
    for (let px = lx0 - 1; px < lx1 + 1; px++) {
      const len = 1 + Math.floor(hash(seed, 900 + px) * 3);
      for (let k = 1; k <= len; k++) g.set(px, y + 14 - k, zo + 5, px % 2 ? C[2] : C[3]);
    }
  }

  // doors: frame posts + lintel in front of the wall, recessed plank door, red stripes, step, lamp, awning
  (o.door ?? []).forEach((dx, i) => {
    const cx = x0 + dx;
    for (let x = cx - 4; x < cx + 4; x++) for (let y = 1; y < 21; y++) {
      g.set(x, y, z1 - 1, null); g.set(x, y, z1 - 2, null);
      g.set(x, y, z1 - 3, (x - cx) % 2 === 0 ? W[1] : W[2]);
    }
    for (let x = cx - 2; x < cx + 2; x++) { g.set(x, 21, z1 - 1, null); g.set(x, 21, z1 - 2, null); g.set(x, 21, z1 - 3, W[1]); } // pointed top
    for (const px of [cx - 5, cx + 4]) g.box(px, 0, zo, px + 1, 23, zo + 1, W[1]);
    g.box(cx - 6, 22, zo, cx + 6, 24, zo + 1, W[1]);
    if (o.stripes ?? true) for (const px of [cx - 7, cx + 6]) g.paint(px, 0, z1 - 1, px + 1, 26, z1, C[1]);
    g.box(cx - 6, 0, zo, cx + 6, 1, zo + 3, A[2]);
    if (o.lamps ?? true) { g.set(cx + 8, 19, zo, W[1]); g.set(cx + 8, 19, zo + 1, W[1]); g.lamp(cx + 8, 18, zo + 1); }
    if (o.awning === i) {
      g.box(cx - 8, 26, zo, cx + 8, 27, zo + 6, W[2]);
      for (const px of [cx - 8, cx + 7]) g.box(px, 0, zo + 5, px + 1, 26, zo + 6, W[1]);
      for (let px = cx - 8; px < cx + 8; px++) { const len = 1 + Math.floor(hash(seed, 950 + px) * 3); for (let k = 1; k <= len; k++) g.set(px, 26 - k, zo + 6, px % 2 ? C[2] : C[3]); }
    }
  });
  return g;
};

/** tall tower with a mid-height loggia and a cupola */
export const tower = (seed: number, w = 30, h = 100) => house(seed, {
  w, d: w, h, door: [w / 2], windows: [[w / 2, 34], [w / 2, 76]], loggia: { x: w / 2, y: 50, w: 18 }, beams: h - 5, cupola: true, sideWindows: 2,
});

/** market stall: four posts, plank roof with fringe on all sides, a counter with goods */
export const stall = (seed: number) => {
  const g = new VoxelGrid(26, 30, 18), x0 = 2, x1 = 24, z0 = 2, z1 = 16;
  for (const [x, z] of [[x0, z0], [x1 - 1, z0], [x0, z1 - 1], [x1 - 1, z1 - 1]]) g.box(x, 0, z, x + 1, 25, z + 1, W[1]); // roof at 2.25 m: clears a 1.7 m sprite seen from above
  g.box(x0 - 1, 25, z0 - 1, x1 + 1, 26, z1 + 1, W[2]); g.box(x0, 26, z0, x1, 27, z1, W[3]);
  for (let x = x0 - 1; x < x1 + 1; x++) for (const z of [z0 - 1, z1]) {
    const len = 1 + Math.floor(hash(seed, x + z * 31) * 3);
    for (let k = 1; k <= len; k++) g.set(x, 25 - k, z, (x + seed) % 2 ? C[2] : C[3]);
  }
  g.box(x0 + 1, 0, z0 + 6, x1 - 1, 8, z1 - 2, W[2]); g.box(x0 + 1, 8, z0 + 6, x1 - 1, 9, z1 - 2, W[3]);
  const goods = [C[3], C[4], RAMPS.grass[3], RAMPS.fire[3], A[5], RAMPS.red[2]];
  for (let k = 0; k < 14; k++) {
    const x = x0 + 2 + Math.floor(hash(seed, 40 + k) * (x1 - x0 - 5)), z = z0 + 7 + Math.floor(hash(seed, 60 + k) * 5), c = goods[Math.floor(hash(seed, 80 + k) * goods.length)];
    g.box(x, 9, z, x + 2, 9 + 1 + Math.floor(hash(seed, 90 + k) * 2), z + 2, c);
  }
  return g;
};

export const lampPost = () => {
  const g = new VoxelGrid(5, 32, 5);
  g.box(1, 0, 1, 4, 2, 4, A[2]); g.box(2, 2, 2, 3, 27, 3, W[1]);
  g.box(1, 27, 1, 4, 28, 4, W[2]); g.lamp(2, 28, 2); g.box(1, 29, 1, 4, 30, 4, W[2]); g.set(2, 30, 2, W[1]);
  return g;
};

export const pot = (seed: number) => {
  const g = new VoxelGrid(9, 10, 9);
  const r = [2.2, 3.2, 3.6, 3.6, 3.2, 2.6, 1.8, 1.8, 2.4];
  r.forEach((rr, y) => { for (let x = 0; x < 9; x++) for (let z = 0; z < 9; z++) if ((x - 4) ** 2 + (z - 4) ** 2 <= rr * rr) g.set(x, y, z, y === 6 ? A[1] : hash(seed, y) < 0.5 ? RAMPS.brick[3] : RAMPS.brick[2]); });
  g.box(3, 8, 3, 6, 9, 6, null);
  return g;
};

export const crate = () => {
  const g = new VoxelGrid(10, 9, 10);
  g.box(0, 0, 0, 10, 9, 10, (x, y, z) => (x === 0 || x === 9 || y === 0 || y === 8 || z === 0 || z === 9) && ((x === 0 || x === 9) ? 1 : 0) + ((y === 0 || y === 8) ? 1 : 0) + ((z === 0 || z === 9) ? 1 : 0) >= 2 ? W[1] : W[3]);
  return g;
};
