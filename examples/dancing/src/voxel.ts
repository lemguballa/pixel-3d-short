// Voxel world builder: pixel art in 3D for the buildings and props that the pixel sprites stand among.
// A VoxelGrid holds one palette colour per cell; mesh() emits only the exposed faces, flat-shaded (4 vertices per face),
// with classic per-corner ambient occlusion and a little per-voxel tone jitter baked into vertex colours. That baked
// AO is what gives the soft "MagicaVoxel render" contact darkening in corners, under ledges and beside protrusions.
// Emissive cells (lamps) go to a second mesh with HDR colours, so only they feed the bloom.
// Scale: VOX metres per voxel = 2 sprite pixels (a 20-voxel door = 1.8 m, fits a 38 px sprite). Tunable in one place.
import * as THREE from "three";
import { PX_M, hash } from "./sprite";

export const VOX = 2 * PX_M;

// face directions: axis a, sign s; u, v = the other two axes in cyclic order (so cross(u, v) = +a)
const DIRS: { a: number; s: 1 | -1 }[] = [{ a: 0, s: 1 }, { a: 0, s: -1 }, { a: 1, s: 1 }, { a: 1, s: -1 }, { a: 2, s: 1 }, { a: 2, s: -1 }];
/** ambient-occlusion multipliers for 3 / 2 / 1 / 0 occluding neighbours. AO_K: outdoor desert look. AO_INTERIOR: the
 *  cozy-interior look (style study 2), deeper contact shadow in corners, under furniture and along skirting */
export const AO_K = [0.5, 0.68, 0.84, 1.0];
export const AO_INTERIOR = [0.34, 0.55, 0.78, 1.0];
const _c = new THREE.Color();

export class VoxelGrid {
  readonly w: number; readonly h: number; readonly d: number;
  readonly cells: Uint16Array;
  private pal: string[] = [];
  private palIx = new Map<string, number>();
  readonly lamps: [number, number, number, string][] = [];
  /** true-size scale from img2vox "size" (small items: finer voxels than the world grid); 1 for everything else */
  scale = 1;
  /** held-item sprite made by img2vox next to the model (<name>.item.png); ok=false: too small to read, hold the model */
  sprite: { w: number; h: number; ok: boolean } | null = null;
  constructor(w: number, h: number, d: number) { this.w = w; this.h = h; this.d = d; this.cells = new Uint16Array(w * h * d); }
  private ix(c: string) { let i = this.palIx.get(c); if (i === undefined) { this.pal.push(c); i = this.pal.length; this.palIx.set(c, i); } return i; }
  inside(x: number, y: number, z: number) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
  set(x: number, y: number, z: number, c: string | null) {
    if (!this.inside(x, y, z)) return;
    this.cells[(y * this.d + z) * this.w + x] = c === null ? 0 : this.ix(c);
  }
  get(x: number, y: number, z: number): string | null {
    if (!this.inside(x, y, z)) return null;
    const v = this.cells[(y * this.d + z) * this.w + x];
    return v ? this.pal[v - 1] : null;
  }
  solid(x: number, y: number, z: number) { return this.inside(x, y, z) && this.cells[(y * this.d + z) * this.w + x] !== 0; }
  /** fill [x0, x1) x [y0, y1) x [z0, z1); c may be a function of the cell (patchy tones) */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string | null | ((x: number, y: number, z: number) => string | null)) {
    for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++)
      this.set(x, y, z, typeof c === "function" ? c(x, y, z) : c);
  }
  /** recolour only cells that are already solid */
  paint(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string) {
    for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) if (this.solid(x, y, z)) this.set(x, y, z, c);
  }
  lamp(x: number, y: number, z: number, c = "#ffc070") { this.set(x, y, z, null); this.lamps.push([x, y, z, c]); }

  /** copy another grid into this one at (ox, oy, oz) (compose scenes / buildings from converted parts) */
  stamp(src: VoxelGrid, ox: number, oy: number, oz: number) {
    for (let y = 0; y < src.h; y++) for (let z = 0; z < src.d; z++) for (let x = 0; x < src.w; x++) {
      const c = src.get(x, y, z);
      if (c) this.set(ox + x, oy + y, oz + z, c);
    }
    for (const [x, y, z, c] of src.lamps) this.lamp(ox + x, oy + y, oz + z, c);
  }

  /** copy rotated a quarter turn about +y, `turns` times (front +z -> +x -> -z -> -x), to stamp furniture on any wall */
  rotated(turns = 1) {
    let g: VoxelGrid = this;
    for (let t = 0; t < ((turns % 4) + 4) % 4; t++) {
      const r = new VoxelGrid(g.d, g.h, g.w);
      for (let y = 0; y < g.h; y++) for (let z = 0; z < g.d; z++) for (let x = 0; x < g.w; x++) {
        const c = g.get(x, y, z);
        if (c) r.set(z, y, g.w - 1 - x, c);
      }
      for (const [x, y, z, c] of g.lamps) r.lamp(z, y, g.w - 1 - x, c);
      g = r;
    }
    return g;
  }

  /** a model written by templates/scripts/img2vox.py (run-length cells in y, z, x order + palette + lamps) */
  static fromJson(j: VoxJson) {
    const g = new VoxelGrid(j.w, j.h, j.d);
    let i = 0;
    for (let k = 0; k < j.rle.length; k += 2) {
      const n = j.rle[k], v = j.rle[k + 1];
      if (v) for (let t = 0; t < n; t++) { const c = i + t, x = c % j.w, z = Math.floor(c / j.w) % j.d, y = Math.floor(c / (j.w * j.d)); g.set(x, y, z, j.pal[v - 1]); }
      i += n;
    }
    for (const [x, y, z, c] of j.lamps ?? []) g.lamp(x, y, z, c);
    g.scale = j.s ?? 1;
    g.sprite = j.sprite ?? null;
    return g;
  }

  /** ready-to-place group: mesh (casts + receives shadows) + lamps, at true size (applies `scale`) */
  object(mat: THREE.Material, seed = 1, jitter = 0.035, ao: number[] = AO_K) {
    const grp = new THREE.Group();
    const m = new THREE.Mesh(this.geometry(jitter, seed, ao), mat);
    m.castShadow = m.receiveShadow = true;
    grp.add(m);
    if (this.lamps.length) grp.add(this.lampMesh(5));
    grp.scale.setScalar(this.scale);
    return grp;
  }

  /** exposed-face mesh, origin at the centre of the grid's base. jitter = per-voxel lightness noise (0..0.1) */
  geometry(jitter = 0.035, seed = 1, aoK: number[] = AO_K) {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
    const { w, h, d } = this, ox = -w / 2, oz = -d / 2;
    const p = [0, 0, 0], q = [0, 0, 0];
    for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const v = this.cells[(y * d + z) * w + x];
      if (!v) continue;
      _c.set(this.pal[v - 1]);
      const j = 1 + (hash(seed + x * 0.131 + z * 0.071, y * 0.173) * 2 - 1) * jitter;
      const r = _c.r * j, g = _c.g * j, b = _c.b * j;
      p[0] = x; p[1] = y; p[2] = z;
      for (const { a, s } of DIRS) {
        q[0] = x; q[1] = y; q[2] = z; q[a] += s;
        if (this.solid(q[0], q[1], q[2])) continue;
        const u = (a + 1) % 3, vv = (a + 2) % 3;
        const corners: [number, number][] = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
        const base = pos.length / 3, ao: number[] = [];
        for (const [cu, cv] of corners) {
          const du = cu ? 1 : -1, dv = cv ? 1 : -1;
          const t = [q[0], q[1], q[2]];
          t[u] += du; const s1 = this.solid(t[0], t[1], t[2]) ? 1 : 0;
          t[vv] += dv; const cc = this.solid(t[0], t[1], t[2]) ? 1 : 0;
          t[u] -= du; const s2 = this.solid(t[0], t[1], t[2]) ? 1 : 0;
          const o = s1 && s2 ? 0 : 3 - (s1 + s2 + cc);
          ao.push(o);
          const c3 = [p[0], p[1], p[2]];
          c3[a] += s > 0 ? 1 : 0; c3[u] += cu; c3[vv] += cv;
          pos.push((c3[0] + ox) * VOX, c3[1] * VOX, (c3[2] + oz) * VOX);
          nor.push(a === 0 ? s : 0, a === 1 ? s : 0, a === 2 ? s : 0);
          const k = aoK[o];
          col.push(r * k, g * k, b * k);
        }
        // flip the diagonal so AO interpolates without a visible crease
        if (ao[0] + ao[2] > ao[1] + ao[3]) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    return geo;
  }

  /** HDR lamp cubes (bloom sources), same origin as geometry() */
  lampMesh(gain = 4) {
    const box = new THREE.BoxGeometry(VOX, VOX, VOX);
    const byCol = new Map<string, [number, number, number][]>();
    for (const [x, y, z, c] of this.lamps) { const l = byCol.get(c); if (l) l.push([x, y, z]); else byCol.set(c, [[x, y, z]]); }
    const grp = new THREE.Group();
    for (const [c, cells] of byCol) {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(gain), toneMapped: false });
      const im = new THREE.InstancedMesh(box, m, cells.length);
      const M = new THREE.Matrix4();
      cells.forEach(([x, y, z], i) => im.setMatrixAt(i, M.makeTranslation((x + 0.5 - this.w / 2) * VOX, (y + 0.5) * VOX, (z + 0.5 - this.d / 2) * VOX)));
      grp.add(im);
    }
    return grp;
  }
}

export type VoxJson = {
  v: number; w: number; h: number; d: number; pal: string[]; rle: number[]; lamps?: [number, number, number, string][];
  s?: number; sprite?: { w: number; h: number; ok: boolean };
};
/** fetch converted models (urls from staticFile), keyed by file name without .json */
export const loadVox = async (urls: string[]) => {
  const out: Record<string, VoxelGrid> = {};
  await Promise.all(urls.map(async (u) => {
    try {
      const r = await fetch(u);
      if (!r.ok) return; // missing model: skipped, the caller checks the keys
      out[u.split("/").pop()!.replace(/\.json$/, "")] = VoxelGrid.fromJson((await r.json()) as VoxJson);
    } catch { /* skipped */ }
  }));
  return out;
};
