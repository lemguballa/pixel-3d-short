// Cozy voxel interior kit, our own builders in the style of study 2 ("Interior Voxel Pack", references/STYLE_BIBLE.md):
// cutaway rooms (two walls + floor, open to the camera), mahogany wood, brick-red plush, Christmas-green upholstery,
// mustard accents, cream wallpaper with a small diamond print, dark plank floors, PATTERNS DRAWN INTO THE VOXELS
// (diamond-motif rugs, striped quilts, book spines), 1-voxel insets and raised trim for detail (drawer fronts, frames,
// window mullions, skirting), glowing lamps. Light it with the INTERIOR preset (InteriorTest.tsx) + AO_INTERIOR.
// Every furniture builder returns a VoxelGrid whose FRONT faces +z; VoxelGrid.rotated() turns it to face other walls.
// Scale is the world grid (1 voxel = 0.09 m): a sofa seat is 5 voxels (45 cm), a door 23 voxels (2.1 m).
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { hash } from "./sprite";

const MH = RAMPS.mahog, PL = RAMPS.plush, PN = RAMPS.pine, MU = RAMPS.mustard, CR = RAMPS.cream, DW = RAMPS.dwood, SL = RAMPS.slate;

/** true on the outline of a diamond of radius r centred in every p x p cell (r = 0: the centre dot) */
export const diamond = (u: number, v: number, p: number, r: number) => {
  const a = (((u % p) + p) % p) - (p >> 1), b = (((v % p) + p) % p) - (p >> 1);
  return Math.abs(a) + Math.abs(b) === r;
};

// ---------------------------------------------------------------- textiles
/** flat rug, 1 voxel thick: dark border, motif stripe, field with rows of diamonds (reference: red + mustard) */
export const rug = (w: number, d: number, field: readonly string[] = PL, motif: readonly string[] = MU) => {
  const g = new VoxelGrid(w, 1, d);
  g.box(0, 0, 0, w, 1, d, (x, _y, z) => {
    const e = Math.min(x, z, w - 1 - x, d - 1 - z);
    if (e === 0) return field[1];
    if (e === 1) return (x + z) % 2 ? motif[2] : field[2];
    if (e === 2) return field[2];
    return diamond(x - 3, z - 3, 8, 2) || diamond(x - 3, z - 3, 8, 0) ? motif[2] : field[2];
  });
  return g;
};

// ---------------------------------------------------------------- the room shell
export type RoomOpts = { w: number; d: number; h: number; seed?: number; paper?: readonly string[]; dots?: readonly string[] };
export const WALL = 2; // wall / floor thickness

/** cutaway room: plank floor + left wall (x = 0) + back wall (z = 0), wallpaper with a diamond print, skirting, crown */
export const room = (o: RoomOpts) => {
  const g = new VoxelGrid(o.w, o.h, o.d), T = WALL, seed = o.seed ?? 1;
  const paper = o.paper ?? CR, dots = o.dots ?? PL;
  // planks run along x, 4 voxels wide, 14 long, staggered; seams one step darker on the top layer only
  g.box(0, 0, 0, o.w, T, o.d, (x, y, z) => {
    const row = Math.floor(z / 4), off = (row * 5) % 14, plank = Math.floor((x + off) / 14);
    const t = hash(seed + row * 0.37 + plank * 0.61, 3.1);
    if (y === T - 1 && ((x + off) % 14 === 0 || z % 4 === 3)) return DW[1];
    return t < 0.4 ? DW[2] : t < 0.8 ? DW[3] : MH[2];
  });
  const wallCol = (u: number, y: number) => {
    if (y < T + 2) return MH[2];          // skirting
    if (y === T + 2) return MH[3];        // skirting cap
    if (y >= o.h - 2) return MH[2];       // crown
    // plain cream with rare specks + SPARSE dotted cross-stitch diamonds (reference), one per 20 x 16 cell, rows offset
    const cu = Math.floor(u / 20), cy = Math.floor((y - 6) / 16);
    const mu = u - cu * 20 - 10 + (cy % 2 ? 6 : 0), my = y - 6 - cy * 16 - 8;
    const md = Math.abs(mu) + Math.abs(my);
    if (hash(seed + cu * 0.7, cy * 1.3) < 0.85 && (md === 3 || md === 0) && (mu + my) % 2 === 0) return dots[3];
    return hash(u * 0.37 + seed, y * 0.53) < 0.05 ? paper[2] : paper[3];
  };
  g.box(0, T, 0, T, o.h, o.d, (_x, y, z) => wallCol(z, y));
  g.box(0, T, 0, o.w, o.h, T, (x, y) => wallCol(x, y));
  // raised trim: skirting and crown stand 1 voxel proud of the paper
  for (let z = T; z < o.d; z++) for (const y of [T, T + 1, o.h - 2]) g.set(T, y, z, MH[2]);
  for (let x = T; x < o.w; x++) for (const y of [T, T + 1, o.h - 2]) g.set(x, y, T, MH[2]);
  return g;
};

// ---------------------------------------------------------------- furniture (front +z)
/** sofa: base, two seat cushions, back, arms, a mustard pillow; w ~ 20-24 */
export const sofa = (w = 22, U: readonly string[] = PN) => {
  const g = new VoxelGrid(w, 10, 10);
  g.box(1, 0, 2, 2, 1, 3, MH[1]); g.box(w - 2, 0, 2, w - 1, 1, 3, MH[1]); g.box(1, 0, 8, 2, 1, 9, MH[1]); g.box(w - 2, 0, 8, w - 1, 1, 9, MH[1]);
  g.box(0, 1, 0, w, 4, 10, U[1]);                                   // base
  g.box(0, 4, 0, w, 10, 3, U[2]);                                   // back
  g.box(0, 4, 0, 3, 7, 10, U[2]); g.box(w - 3, 4, 0, w, 7, 10, U[2]); // arms
  g.box(3, 4, 3, w - 3, 5, 10, (x) => (x === (w >> 1) ? U[1] : U[3])); // seat cushions with a seam
  g.box(3, 5, 3, 7, 8, 5, MU[3]); g.box(4, 6, 5, 6, 7, 5, null);     // pillow
  for (let x = 0; x < w; x++) g.set(x, 9, 0, U[3]);                 // back top highlight
  return g;
};

/** round table (r 5), centre leg, a mug and a book on top */
export const roundTable = (top: readonly string[] = PL) => {
  const g = new VoxelGrid(11, 9, 11);
  g.box(3, 0, 3, 8, 1, 8, MH[2]); g.box(5, 1, 5, 6, 6, 6, MH[2]);
  for (let x = 0; x < 11; x++) for (let z = 0; z < 11; z++) {
    const r = Math.hypot(x - 5, z - 5);
    if (r <= 5.2) g.set(x, 6, z, r > 4.2 ? top[1] : top[2]);
  }
  g.box(6, 7, 3, 8, 9, 5, CR[4]); g.set(8, 8, 4, CR[3]);            // mug + handle
  g.box(2, 7, 5, 5, 8, 8, PN[2]); g.box(2, 7, 7, 5, 8, 8, CR[4]);    // book (pages edge)
  return g;
};

/** table / floor lamp: base, stem, cream shade, a glowing core (bloom) */
export const lamp = (stem = 4) => {
  const g = new VoxelGrid(7, stem + 6, 7);
  g.box(2, 0, 2, 5, 1, 5, MH[2]); g.box(3, 1, 3, 4, stem + 1, 4, MH[3]);
  g.box(1, stem + 1, 1, 6, stem + 5, 6, (x, y, z) => (Math.abs(x - 3) + Math.abs(z - 3) > 3 ? null : y === stem + 4 ? CR[4] : CR[3]));
  g.lamp(3, stem + 1, 3, "#ffc878"); g.lamp(3, stem + 2, 3, "#ffc878");
  g.box(2, stem + 2, 3, 5, stem + 4, 4, null); g.box(3, stem + 2, 2, 4, stem + 4, 5, null);
  g.lamp(3, stem + 3, 3, "#ffd890");
  return g;
};

/** bookshelf, front +z: mahogany frame, 4 shelves of books (random spines from the interior ramps) */
export const bookshelf = (w = 12, h = 18, d = 5, seed = 1) => {
  const g = new VoxelGrid(w, h, d);
  g.box(0, 0, 0, w, h, d, (x, y, z) => (x === 0 || x === w - 1 || y === 0 || y === h - 1 || z === 0 ? MH[2] : null));
  const spines = [PL[2], PN[2], MU[2], RAMPS.blue[2], CR[3], PL[3], PN[3], MH[3]];
  for (let s = 1; s < h - 1; s += 4) {
    for (let x = 0; x < w; x++) g.set(x, s - 1 + 0, d - 1, MH[3]);    // shelf lip
    g.box(1, s - 1, 0, w - 1, s, d, MH[2]);
    for (let x = 1; x < w - 1; x++) {
      const k = hash(seed + x * 0.31, s * 0.7);
      if (k < 0.12) continue;                                       // gap
      const bh = 2 + (k > 0.55 ? 1 : 0), c = spines[Math.floor(k * 997) % spines.length];
      g.box(x, s, 1, x + 1, Math.min(s + bh, s + 3), d - 1, c);
      g.set(x, s + bh - 1, d - 2, k > 0.8 ? MU[3] : c);             // spine label
    }
  }
  return g;
};

/** open cubby shelving, front +z: cream frame, 4 x 4 cells, each with a coloured box, a book stack or empty
 *  (reference: the white shelves under the loft) */
export const cubbies = (cols = 4, rows = 3, cell = 4, d = 5, seed = 1) => {
  const w = cols * (cell + 1) + 1, h = rows * (cell + 1) + 1;
  const g = new VoxelGrid(w, h, d);
  g.box(0, 0, 0, w, h, d, (x, y, z) => (x % (cell + 1) === 0 || y % (cell + 1) === 0 || z === 0 ? (z === d - 1 ? CR[4] : CR[3]) : null));
  const fills = [PN[2], PL[2], MU[2], RAMPS.blue[3], CR[2], PN[3]];
  for (let cx = 0; cx < cols; cx++) for (let cy = 0; cy < rows; cy++) {
    const k = hash(seed + cx * 0.41, cy * 0.77), x0 = cx * (cell + 1) + 1, y0 = cy * (cell + 1) + 1;
    if (k < 0.2) continue;
    const c = fills[Math.floor(k * 991) % fills.length];
    if (k < 0.6) g.box(x0, y0, 1, x0 + cell, y0 + cell - 1, d - 1, c);           // storage box
    else for (let i = 0; i < cell; i++) g.box(x0 + i, y0, 1, x0 + i + 1, y0 + 2 + ((i + cy) % 2), d - 2, fills[(i + cx) % fills.length]); // books
  }
  return g;
};

/** wall shelf with books and a box, front +z (stamp against a wall) */
export const wallShelf = (w = 10, seed = 1) => {
  const g = new VoxelGrid(w, 5, 3);
  g.box(0, 0, 0, w, 1, 3, MH[3]);
  const spines = [PL[2], PN[2], MU[2], RAMPS.blue[3], CR[4]];
  for (let x = 1; x < w - 3; x++) g.box(x, 1, 0, x + 1, 3 + (hash(seed, x) > 0.5 ? 1 : 0), 2, spines[x % spines.length]);
  g.box(w - 3, 1, 0, w, 3, 3, MU[2]);
  return g;
};

/** chest of drawers, front +z: inset drawer fronts (1 voxel recess lines) + mustard knobs */
export const drawers = (w = 14, h = 8, d = 5) => {
  const g = new VoxelGrid(w, h, d + 1);
  g.box(0, 0, 0, w, h, d, MH[2]);
  g.box(0, h - 1, 0, w, h, d + 1, MH[3]);                           // top overhang
  for (let row = 0; row < 3; row++) {
    const y0 = 1 + row * 2;
    for (let x = 1; x < w - 1; x++) g.set(x, y0, d - 1, x === (w >> 1) ? MH[1] : MH[3]);
    g.set(w >> 1, y0, d, MU[3]);
  }
  return g;
};

/** window for a back wall, front +z: dark glass with a light streak, mahogany frame + cross mullion, sill, handles.
 *  Stamp it so its z = 0 layer replaces the wall's inner layer. */
export const windowFrame = (w = 12, h = 16) => {
  const g = new VoxelGrid(w + 2, h + 2, 3);
  g.box(1, 1, 0, w + 1, h + 1, 1, (x, y) => ((x + y) % 9 < 2 ? SL[3] : y > h / 2 ? SL[2] : SL[1])); // glass
  g.box(0, 0, 1, w + 2, h + 2, 2, (x, y) => (x === 0 || x === w + 1 || y === 0 || y === h + 1 || x === (w + 2) >> 1 || y === (h + 2) >> 1 ? MH[2] : null));
  g.box(0, 0, 2, w + 2, 1, 3, MH[3]);                                // sill
  g.set(((w + 2) >> 1) - 1, (h + 2) >> 1, 2, CR[4]); g.set(((w + 2) >> 1) + 1, (h + 2) >> 1, 2, CR[4]);
  return g;
};

/** picture frame for a wall, front +z: mahogany frame, a tiny pixel picture inside */
export const picture = (w = 6, h = 7, seed = 1) => {
  const g = new VoxelGrid(w, h, 1);
  const bg = [MU[3], CR[4], PN[3]][seed % 3], fg = [PL[2], PN[1], MU[2]][seed % 3];
  g.box(0, 0, 0, w, h, 1, (x, y) => {
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return MH[1];
    const cx = (w - 1) / 2, cy = (h - 1) / 2;
    return Math.abs(x - cx) + Math.abs(y - cy) <= Math.min(w, h) / 4 + 0.5 ? fg : bg;
  });
  return g;
};

/** potted plant: tapered tiers of foliage with red berries (reference: the tall green plant), plush pot */
export const plant = (h = 22, seed = 1) => {
  const g = new VoxelGrid(9, h, 9);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) for (let z = 0; z < 9; z++)
    if (Math.hypot(x - 4, z - 4) <= 2.6 - (y === 0 ? 0.6 : 0)) g.set(x, y, z, y === 3 ? PL[1] : PL[2]);
  for (let y = 4; y < h; y++) {
    const t = (y - 4) % 6, r = 3.6 - t * 0.45 - (y - 4) * 0.05;
    for (let x = 0; x < 9; x++) for (let z = 0; z < 9; z++) {
      const d = Math.hypot(x - 4, z - 4);
      if (d > r) continue;
      const k = hash(seed + x * 0.3 + z * 0.17, y * 0.29);
      g.set(x, y, z, d > r - 1 && k > 0.86 ? PL[3] : d > r - 1 ? PN[2] : PN[1]);
    }
  }
  g.set(4, h - 1, 4, MU[3]);
  return g;
};

/** loft bed over a corner: platform on posts, patterned fascia, mattress, striped quilt, pillow, rail.
 *  w x d footprint (x, z), deck at height ly. Front +z. */
export const loftBed = (w = 22, d = 18, ly = 16, quilt: readonly string[] = PN) => {
  const g = new VoxelGrid(w, ly + 11, d);
  for (const [x, z] of [[w - 2, d - 2], [0, d - 2]] as const) g.box(x, 0, z, x + 2, ly, z + 2, MH[2]); // front posts
  g.box(0, ly, 0, w, ly + 2, d, MH[2]);                                      // deck
  g.stamp(rug(w, d, PL, MU), 0, ly + 2, 0);                                  // patterned textile over the whole deck
  for (let x = 0; x < w; x++) for (let y = ly; y < ly + 2; y++)              // patterned fascia (front)
    g.set(x, y, d - 1, y === ly ? ((x % 4) < 2 ? MU[2] : PL[2]) : PL[2]);
  const bw = 12;
  g.box(0, ly + 3, 0, bw, ly + 5, d - 1, MH[1]);                             // bed frame
  g.box(0, ly + 5, 0, bw, ly + 6, d - 1, CR[3]);                             // mattress
  g.box(0, ly + 6, 5, bw, ly + 7, d - 1, (_x, _y, z) => ((z >> 1) % 3 === 0 ? quilt[3] : quilt[2])); // quilt
  g.box(2, ly + 6, 1, bw - 2, ly + 8, 4, PL[3]);                             // pillow
  g.box(0, ly + 3, 0, bw, ly + 11, 1, MH[2]);                                // headboard
  for (let x = bw; x < w; x += 3) g.box(x, ly + 2, d - 1, x + 1, ly + 7, d, MH[3]); // rail posts
  g.box(bw, ly + 6, d - 1, w, ly + 7, d, MH[3]);                             // rail
  return g;
};

/** ladder leaning on the loft: two rails + rungs, height ly, slope `lean` voxels back over its height. Front +z. */
export const ladder = (ly = 16, lean = 5) => {
  const g = new VoxelGrid(5, ly + 3, lean + 2);
  for (let y = 0; y < ly + 3; y++) {
    const z = lean - Math.round((y / (ly + 2)) * lean);
    g.set(0, y, z, MH[3]); g.set(4, y, z, MH[3]);
    if (y % 3 === 2) for (let x = 1; x < 4; x++) g.set(x, y, z, MH[2]);
  }
  return g;
};

/** the demo room of the test scene: a 4.3 x 4.0 m cutaway bedroom-den in the reference's arrangement */
export const cozyRoom = (seed = 1) => {
  const W = 48, D = 44, H = 34, T = WALL;
  const g = room({ w: W, d: D, h: H, seed });
  // rugs first (furniture stamps over them)
  g.stamp(rug(20, 16, PL, MU), T + 22, T, T + 20);                          // main rug
  // loft bed over the back-left corner (patterned deck), ladder, cubbies + bookshelf underneath
  const ly = 15;
  g.stamp(loftBed(26, 18, ly), T, T, T);
  g.stamp(ladder(ly, 5), T + 17, T, T + 18);
  g.stamp(cubbies(3, 2, 5, 5, seed), T + 6, T, T);                          // under the loft, against the back wall
  g.stamp(bookshelf(12, 13, 5, seed).rotated(1), T, T, T + 3);              // against the left wall, facing +x
  g.stamp(wallShelf(10, seed), T + 14, ly + 10, T);                         // above the bed foot
  // sofa under the window on the back wall, floor lamp at its right end, round table + table lamp on the rug
  g.stamp(sofa(18), T + 26, T, T);
  g.box(T + 28, 15, 0, T + 42, 31, T, null);                                // hole through the back wall
  g.stamp(windowFrame(12, 14), T + 28, 15, 0);
  g.stamp(roundTable(), T + 28, T + 1, T + 22);
  g.stamp(lamp(3), T + 27, T + 8, T + 21);
  // pictures on the left wall beyond the loft, plant in the front-left corner
  g.stamp(picture(6, 7, 1).rotated(1), T, 19, T + 23);
  g.stamp(picture(5, 5, 2).rotated(1), T, 21, T + 31);
  g.stamp(picture(7, 6, 3).rotated(1), T, 11, T + 27);
  g.stamp(plant(22, seed), T + 2, T, T + 33);
  return g;
};
