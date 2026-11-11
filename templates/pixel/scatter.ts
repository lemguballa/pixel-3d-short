// Ground dressing: small voxel props scattered over a set so the ground never reads as a bare texture (above all in
// iso shots, where the ground IS the picture). Our own builders, our palette, instanced (thousands are cheap).
//
//   const S = new Scatter(root, vmat);
//   S.fill({ center, radius }, "taiga", { density: 1, seed: 7, keepOut: [{ p: lensPoint, r: 2.5 }, { p: houseCentre, r: 5 }] });
//
// Rules (SKILL.md, "Ground dressing"): clustered, not uniform (flowers in patches, rocks in groups, grass thicker at
// edges and along paths); 1 VOX = 0.09 m like the world, so a tuft is 0.3-0.6 m and a flower head is one voxel;
// keep them out of paths, floors, water, prop footprints and the 2.5 m around every lens; fewer and smaller right in
// front of a character's feet (they hide the contact). Amounts per m2 are in BIOMES (density 1 = "just right" for an
// iso shot; eye-level shots can use 0.6-1).
import * as THREE from "three";
import { VoxelGrid, VOX } from "./voxel";
import { RAMPS, RampName } from "./palette";
import { hash } from "./sprite";

const R = RAMPS;
const rnd = (seed: number) => { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };

// ---------------------------------------------------------------- builders (scale 1: 0.09 m voxels, base at y 0)
/** a rock: lumpy, flat-ish bottom, lit top lighter, a moss cap if mossy. r = radius in voxels (2-8) */
export const rock = (seed: number, r = 4, ramp: RampName = "stone", moss = false) => {
  const n = 2 * r + 3, g = new VoxelGrid(n, r + 3, n), c = n / 2, Q = R[ramp], rr = rnd(seed);
  const sq = 0.55 + rr() * 0.35;
  for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) for (let y = 0; y < r + 3; y++) {
    const d = Math.hypot(x + 0.5 - c, (y + 0.5) / sq, z + 0.5 - c) + (hash(seed + Math.floor(x / 2), Math.floor(z / 2) + y) - 0.5) * 1.6;
    if (d > r) continue;
    const top = !(d < r - 1.2) && y > r * sq * 0.6;
    g.set(x, y, z, moss && top && hash(x + seed, z) < 0.6 ? R.moss[2] : top ? Q[3] : hash(x * 3 + seed, y + z) < 0.3 ? Q[1] : Q[2]);
  }
  return g;
};
/** a few pebbles in a 10 x 10 voxel patch */
export const pebbles = (seed: number, ramp: RampName = "stone") => {
  const g = new VoxelGrid(10, 2, 10), Q = R[ramp], rr = rnd(seed);
  for (let k = 0; k < 6; k++) { const x = Math.floor(rr() * 9), z = Math.floor(rr() * 9); g.set(x, 0, z, Q[2 + (k % 2)]); if (rr() < 0.4) g.set(x + 1, 0, z, Q[2]); if (rr() < 0.25) g.set(x, 1, z, Q[3]); }
  return g;
};
/** a grass tuft: thin blades fanning out, h voxels tall (3-7), ramp = grass / moss / wheat (dry) / rye */
export const tuft = (seed: number, h = 5, ramp: RampName = "grass") => {
  const g = new VoxelGrid(7, h + 1, 7), Q = R[ramp], rr = rnd(seed);
  for (let b = 0; b < 7; b++) {
    const a = rr() * Math.PI * 2, lean = 0.25 + rr() * 0.35, hh = Math.round(h * (0.6 + rr() * 0.4));
    for (let y = 0; y < hh; y++) g.set(Math.round(3 + Math.cos(a) * lean * y), y, Math.round(3 + Math.sin(a) * lean * y), y === hh - 1 ? Q[3] : y < 2 ? Q[1] : Q[2]);
  }
  return g;
};
/** a flower clump: a few stems with one-voxel heads in 1-2 colours (ramp step 3-4), leaves at the base */
export const flowers = (seed: number, heads: RampName[] = ["white", "mustard"], leaf: RampName = "grass") => {
  const g = new VoxelGrid(9, 7, 9), rr = rnd(seed);
  for (let k = 0; k < 9; k++) { const x = 1 + Math.floor(rr() * 7), z = 1 + Math.floor(rr() * 7); g.set(x, 0, z, R[leaf][2]); }
  for (let s = 0; s < 5; s++) {
    const x = 1 + Math.floor(rr() * 7), z = 1 + Math.floor(rr() * 7), h = 2 + Math.floor(rr() * 4), H = R[heads[s % heads.length]];
    for (let y = 0; y < h; y++) g.set(x, y, z, R[leaf][1]);
    g.set(x, h, z, H[H.length - 1 - (s % 2)]); if (rr() < 0.5) g.set(x + 1, h, z, H[H.length - 2]);
  }
  return g;
};
/** a fern: arching fronds from a centre, ~0.5 m */
export const fern = (seed: number, ramp: RampName = "green") => {
  const g = new VoxelGrid(13, 6, 13), Q = R[ramp], rr = rnd(seed);
  for (let f = 0; f < 6; f++) {
    const a = (f / 6) * Math.PI * 2 + rr() * 0.4;
    for (let k = 0; k < 6; k++) { const y = Math.round(1 + 3.2 * Math.sin((k / 6) * Math.PI * 0.9)); g.set(Math.round(6 + Math.cos(a) * k), y, Math.round(6 + Math.sin(a) * k), k > 3 ? Q[3] : Q[2]); }
  }
  g.set(6, 0, 6, Q[1]);
  return g;
};
/** mushrooms: 2-3 small caps (red with white spots, or brown) */
export const mushrooms = (seed: number, red = false) => {
  const g = new VoxelGrid(7, 4, 7), rr = rnd(seed);
  for (let m = 0; m < 3; m++) {
    const x = 1 + Math.floor(rr() * 4), z = 1 + Math.floor(rr() * 4), h = 1 + Math.floor(rr() * 2);
    for (let y = 0; y < h; y++) g.set(x, y, z, R.cream[3]);
    const cap = red ? R.red[3] : R.wood[3];
    g.set(x, h, z, cap); g.set(x + 1, h, z, red && m === 0 ? R.white[3] : cap); g.set(x, h, z + 1, cap);
  }
  return g;
};
/** a fallen twig / branch: a crooked stick with a side shoot */
export const twig = (seed: number, len = 12, ramp: RampName = "wood") => {
  const g = new VoxelGrid(len + 2, 2, 7), Q = R[ramp], rr = rnd(seed); let z = 3;
  for (let x = 0; x < len; x++) { if (rr() < 0.25) z = Math.max(1, Math.min(5, z + (rr() < 0.5 ? -1 : 1))); g.set(x, 0, z, x % 4 === 0 ? Q[1] : Q[2]); }
  const sx = Math.floor(len * 0.6); for (let k = 1; k < 4; k++) g.set(sx + k, 0, Math.min(6, z + k), Q[2]);
  return g;
};
/** a stump: short cut trunk with a lighter top ring */
export const stump = (seed: number, ramp: RampName = "wood") => {
  const g = new VoxelGrid(7, 6, 7), Q = R[ramp], h = 3 + Math.floor(hash(seed, 1) * 3);
  for (let y = 0; y < h; y++) for (let x = 1; x < 6; x++) for (let z = 1; z < 6; z++) { const d = Math.hypot(x - 3, z - 3); if (d <= 2.3) g.set(x, y, z, y === h - 1 ? (d < 1.2 ? R.cream[2] : R.cream[1]) : (x + y) % 3 === 0 ? Q[1] : Q[2]); }
  for (const [x, z] of [[0, 3], [6, 3], [3, 0]] as const) g.set(x, 0, z, Q[1]);
  return g;
};
/** a low shrub (berries optional): a rounded clump ~0.5 m */
export const shrub = (seed: number, leaf: RampName = "green", berry?: RampName) => {
  const g = new VoxelGrid(9, 6, 9), Q = R[leaf];
  for (let x = 0; x < 9; x++) for (let y = 0; y < 6; y++) for (let z = 0; z < 9; z++) {
    const d = Math.hypot(x - 4, (y - 1.5) * 1.4, z - 4) + (hash(seed + x, y * 3 + z) - 0.5) * 1.5;
    if (d > 4) continue;
    g.set(x, y, z, berry && hash(x * 7 + seed, y + z * 5) < 0.08 ? R[berry][3] : y > 3 ? Q[3] : hash(x, z + y) < 0.4 ? Q[1] : Q[2]);
  }
  return g;
};
/** reeds / sedge for bog and water edges: tall thin blades with a few dark seed heads */
export const reeds = (seed: number) => {
  const g = new VoxelGrid(7, 11, 7), rr = rnd(seed);
  for (let b = 0; b < 8; b++) { const x = 1 + Math.floor(rr() * 5), z = 1 + Math.floor(rr() * 5), h = 6 + Math.floor(rr() * 5); for (let y = 0; y < h; y++) g.set(x, y, z, y > h - 3 ? R.rye[3] : R.rye[2]); if (rr() < 0.4) g.set(x, h, z, R.peat[1]); }
  return g;
};

/** taro / elephant-ear: 3-5 big heart-shaped leaves on long stalks (~0.8 m), the tell of a tropical forest floor */
export const taro = (seed: number, ramp: RampName = "palm") => {
  const g = new VoxelGrid(15, 10, 15), Q = R[ramp], rr = rnd(seed), n = 3 + Math.floor(rr() * 3);
  for (let l = 0; l < n; l++) {
    const a = (l / n) * Math.PI * 2 + rr() * 0.6, ca = Math.cos(a), sa = Math.sin(a), h = 5 + Math.floor(rr() * 3);
    for (let y = 0; y < h; y++) g.set(Math.round(7 + ca * y * 0.35), y, Math.round(7 + sa * y * 0.35), Q[2]);
    const lx = 7 + ca * (h * 0.35 + 2), lz = 7 + sa * (h * 0.35 + 2);
    for (let u = -3; u <= 3; u++) for (let v = -2; v <= 3; v++) {
      const k = Math.abs(u) / 3 + Math.max(0, v) / 3.5; if (k > 1.05 || (v < 0 && Math.abs(u) < 1)) continue;   // heart: notch at the stalk
      g.set(Math.round(lx + ca * v - sa * u), h - (Math.abs(u) > 2 ? 1 : 0) + (v > 2 ? -1 : 0), Math.round(lz + sa * v + ca * u), u === 0 ? Q[2] : Math.abs(u) > 2 || v > 2 ? Q[4] : Q[3]);
    }
  }
  return g;
};
/** fallen leaf litter: a scatter of flat brown / yellow leaves on a 12 x 12 patch */
export const litter = (seed: number) => {
  const g = new VoxelGrid(12, 1, 12), rr = rnd(seed), C = [R.thatch[1], R.thatch[2], R.peat[2], R.peat[3], R.palm[1]];
  for (let k = 0; k < 16; k++) { const x = Math.floor(rr() * 11), z = Math.floor(rr() * 11), c = C[Math.floor(rr() * C.length)]; g.set(x, 0, z, c); if (rr() < 0.5) g.set(x + 1, 0, z, c); }
  return g;
};

// ---------------------------------------------------------------- biome kits: what grows where, and how much
type Item = { make: (seed: number) => VoxelGrid; per: number; clump: number; spread: number; scale?: [number, number]; big?: boolean };
/** per = items per 100 m2 at density 1; clump = items per cluster (1 = scattered); spread = cluster radius (m) */
export const BIOMES: Record<string, Item[]> = {
  taiga: [
    { make: (s) => tuft(s, 4, "moss"), per: 24, clump: 4, spread: 1.4 },
    { make: (s) => shrub(s, "taiga", s % 2 ? "red" : undefined), per: 5, clump: 3, spread: 1.6, big: true },          // lingonberry / blueberry
    { make: (s) => fern(s, "taiga"), per: 4, clump: 3, spread: 1.5, big: true },
    { make: (s) => rock(s, 3 + (s % 3), "stone", true), per: 2.2, clump: 2, spread: 1.2, scale: [0.7, 1.4], big: true },
    { make: (s) => twig(s, 10 + (s % 8), "silver"), per: 4, clump: 1, spread: 0 },
    { make: (s) => mushrooms(s, s % 3 === 0), per: 1.2, clump: 2, spread: 0.8 },
    { make: (s) => flowers(s, ["white", "purple"], "moss"), per: 2.5, clump: 4, spread: 1.2 },
  ],
  bog: [
    { make: (s) => reeds(s), per: 16, clump: 5, spread: 1.5 },
    { make: (s) => tuft(s, 3, "rye"), per: 14, clump: 4, spread: 1.2 },
    { make: (s) => flowers(s, ["white"], "moss"), per: 3, clump: 6, spread: 1.0 },               // cotton grass
    { make: (s) => twig(s, 12, "silver"), per: 3, clump: 1, spread: 0 },
  ],
  meadow: [
    { make: (s) => tuft(s, 5, "grass"), per: 30, clump: 5, spread: 1.5 },
    { make: (s) => flowers(s, s % 2 ? ["mustard", "white"] : ["purple", "white"], "grass"), per: 8, clump: 6, spread: 1.6 },
    { make: (s) => rock(s, 3 + (s % 3)), per: 1.5, clump: 2, spread: 1.0, scale: [0.7, 1.3], big: true },
    { make: (s) => shrub(s, "grass"), per: 1.5, clump: 2, spread: 1.0, big: true },
  ],
  dry: [
    { make: (s) => tuft(s, 4, "wheat"), per: 20, clump: 4, spread: 1.6 },
    { make: (s) => pebbles(s, "earth"), per: 6, clump: 2, spread: 1.0 },
    { make: (s) => rock(s, 3 + (s % 4), "earth"), per: 1.5, clump: 2, spread: 1.2, scale: [0.7, 1.5], big: true },
    { make: (s) => shrub(s, "gum"), per: 2, clump: 2, spread: 1.2, big: true },
    { make: (s) => twig(s, 9, "bark"), per: 2, clump: 1, spread: 0 },
  ],
  desert: [
    { make: (s) => pebbles(s, "adobe"), per: 8, clump: 3, spread: 1.4 },
    { make: (s) => rock(s, 3 + (s % 4), "adobe"), per: 2, clump: 2, spread: 1.2, scale: [0.7, 1.6], big: true },
    { make: (s) => tuft(s, 3, "wheat"), per: 6, clump: 3, spread: 1.0 },
    { make: (s) => shrub(s, "gum"), per: 1, clump: 1, spread: 0 },
  ],
  snow: [
    { make: (s) => rock(s, 3 + (s % 3), "stone"), per: 2, clump: 2, spread: 1.2, scale: [0.7, 1.4], big: true },
    { make: (s) => tuft(s, 4, "rye"), per: 6, clump: 4, spread: 1.0 },                           // dead grass poking through
    { make: (s) => twig(s, 12, "dwood"), per: 2.5, clump: 1, spread: 0 },
  ],
  jungle: [                                                                                    // Philippine lowland forest floor
    { make: (s) => taro(s, "palm"), per: 6, clump: 3, spread: 1.6, big: true },
    { make: (s) => fern(s, "palm"), per: 9, clump: 4, spread: 1.6, big: true },
    { make: (s) => tuft(s, 6, "palm"), per: 18, clump: 5, spread: 1.5 },
    { make: (s) => shrub(s, "jungle", s % 3 === 0 ? "red" : undefined), per: 4, clump: 3, spread: 1.4, big: true },
    { make: (s) => litter(s), per: 14, clump: 3, spread: 1.4 },
    { make: (s) => rock(s, 3 + (s % 3), "stone", true), per: 1.2, clump: 2, spread: 1.0, scale: [0.7, 1.3], big: true },
    { make: (s) => twig(s, 10 + (s % 6), "wood"), per: 3, clump: 1, spread: 0 },
    { make: (s) => mushrooms(s, false), per: 0.8, clump: 2, spread: 0.6 },
  ],
  beach: [
    { make: (s) => pebbles(s, "coco"), per: 5, clump: 3, spread: 1.4 },                           // husks, shells, stones
    { make: (s) => tuft(s, 4, "rye"), per: 6, clump: 4, spread: 1.4 },                            // beach grass at the edge
    { make: (s) => twig(s, 16, "silver"), per: 1.5, clump: 1, spread: 0 },                        // driftwood
    { make: (s) => rock(s, 3 + (s % 3), "stone"), per: 0.6, clump: 2, spread: 1.0, scale: [0.6, 1.2], big: true },
  ],
  village: [
    { make: (s) => tuft(s, 4, "grass"), per: 14, clump: 4, spread: 1.2 },
    { make: (s) => flowers(s, ["red", "mustard"], "palm"), per: 3, clump: 4, spread: 1.0 },       // hibiscus, santan
    { make: (s) => pebbles(s, "earth"), per: 5, clump: 2, spread: 1.0 },
    { make: (s) => taro(s, "palm"), per: 1.2, clump: 2, spread: 1.0, big: true },
    { make: (s) => litter(s), per: 4, clump: 2, spread: 1.0 },
  ],
  town: [
    { make: (s) => pebbles(s, "stone"), per: 5, clump: 2, spread: 1.0 },
    { make: (s) => tuft(s, 3, "grass"), per: 8, clump: 3, spread: 0.6 },                            // weeds at walls and kerbs
    { make: (s) => flowers(s, ["mustard"], "grass"), per: 1.5, clump: 3, spread: 0.6 },
  ],
};

export type KeepOut = { p: THREE.Vector3; r: number } | { a: THREE.Vector3; b: THREE.Vector3; r: number };
const outside = (x: number, z: number, K: KeepOut[]) => K.every((k) => {
  if ("p" in k) return Math.hypot(x - k.p.x, z - k.p.z) > k.r;
  const dx = k.b.x - k.a.x, dz = k.b.z - k.a.z, L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - k.a.x) * dx + (z - k.a.z) * dz) / L2));
  return Math.hypot(x - (k.a.x + dx * t), z - (k.a.z + dz * t)) > k.r;
});

export class Scatter {
  private root: THREE.Object3D; private mat: THREE.Material;
  private pools = new Map<string, THREE.InstancedMesh[]>();
  constructor(root: THREE.Object3D, mat: THREE.Material) { this.root = root; this.mat = mat; }
  private pool(biome: string, k: number, item: Item, cap: number) {
    const key = biome + "|" + k; let P = this.pools.get(key);
    if (!P) {
      P = [0, 1, 2].map((v) => {
        const im = new THREE.InstancedMesh(item.make(101 + k * 13 + v * 7).geometry(0.04, 3 + v), this.mat, cap);
        im.count = 0; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.root.add(im); return im;
      });
      this.pools.set(key, P);
    }
    return P;
  }
  /** fill a disc (or a rect: {center, size: [w, d]}) with a biome. y = ground height (number or function of x, z).
   *  where(x, z) can reject spots (water, roads, inside buildings). Returns the number of items placed. */
  fill(area: { center: THREE.Vector3; radius?: number; size?: [number, number] }, biome: keyof typeof BIOMES | string, o: {
    density?: number; seed?: number; keepOut?: KeepOut[]; lenses?: THREE.Vector3[]; y?: number | ((x: number, z: number) => number); where?: (x: number, z: number) => boolean;
  } = {}) {
    const items = BIOMES[biome]; if (!items) throw new Error("scatter: unknown biome " + biome);
    const c = area.center, rad = area.radius, sz = area.size ?? [2 * (rad ?? 10), 2 * (rad ?? 10)];
    const A = rad ? Math.PI * rad * rad : sz[0] * sz[1], dens = o.density ?? 1, rr = rnd(o.seed ?? 1), K = o.keepOut ?? [];
    const yAt = typeof o.y === "function" ? o.y : () => (o.y as number | undefined) ?? 0;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    let placed = 0;
    items.forEach((it, k) => {
      const n = Math.round((A / 100) * it.per * dens), clusters = Math.max(1, Math.round(n / it.clump));
      const P = this.pool(String(biome), k, it, Math.ceil(n / 3) + clusters + 8);
      for (let ci = 0; ci < clusters; ci++) {
        let cx: number, cz: number;
        if (rad) { const a = rr() * Math.PI * 2, d = Math.sqrt(rr()) * rad; cx = c.x + Math.cos(a) * d; cz = c.z + Math.sin(a) * d; }
        else { cx = c.x + (rr() - 0.5) * sz[0]; cz = c.z + (rr() - 0.5) * sz[1]; }
        const m = it.clump > 1 ? Math.max(1, Math.round(it.clump * (0.5 + rr()))) : 1;
        for (let j = 0; j < m; j++) {
          const a = rr() * Math.PI * 2, d = Math.sqrt(rr()) * it.spread, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
          if (!outside(x, z, K) || (o.where && !o.where(x, z))) continue;
          // lenses: big items (rocks, shrubs, ferns) stay 7 m from every camera, small ones 3 m (a near prop = a blurred blob)
          if (o.lenses && o.lenses.some((L) => Math.hypot(x - L.x, z - L.z) < (it.big ? 7 : 3))) continue;
          const im = P[Math.floor(rr() * 3)]; if (im.count >= im.instanceMatrix.count) continue;
          const sc = it.scale ? it.scale[0] + rr() * (it.scale[1] - it.scale[0]) : 0.85 + rr() * 0.3;
          Q.setFromAxisAngle(Y, rr() * Math.PI * 2); S.set(sc, sc, sc); M.compose(new THREE.Vector3(x, yAt(x, z) + 0.005, z), Q, S);
          im.setMatrixAt(im.count++, M); placed++;
        }
      }
      for (const im of P) im.instanceMatrix.needsUpdate = true;
    });
    return placed;
  }
}
export const SCATTER_VOX = VOX;
