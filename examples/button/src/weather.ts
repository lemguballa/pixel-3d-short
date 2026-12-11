// Sky, weather and ambient particles for the pixel shorts. The sky is part of the story: pick the weather from the
// record (what the day was really like) or from the beat's mood, and fill the sky "just right" (SKILL.md, "Sky and
// weather"): never an empty gradient, never a crowd of clouds fighting the subject.
//
//   const W = new Weather(root);            // once, in the World constructor
//   const P = new Particles(root);
//   // per shot, BEFORE setLight:  L = weatherLight(LIGHTS.day, "partly")
//   // per frame, AFTER the camera is placed:
//   const wx = W.update(f, cam, "partly", { sunDir, hor: skyHorizonLinear });   // clouds, cloud shadows, lightning
//   P.update(f, cam, "rain", { center: P.ahead(cam, 14) });                      // or null for none
//   wx.flash (0..1) -> add to the light gain / the white overlay for lightning.
//
// Clouds: our own pixel-art sprites (cumulus, stratus, cirrus, cumulonimbus) drawn from the `cloud` / `storm` ramps,
// lit from the sun's side, hazed toward the horizon colour with distance. They sit on a layer 400-3000 m up around the
// camera (no parallax needed at that distance) and drift with the wind. Iso shots never see the sky: there the
// weather shows as drifting CLOUD SHADOWS on the ground (shade.ts uCloud*), and as particles.
// Particles: world-space, wrapped in a box that follows the camera (or a subject), deterministic per frame; one
// particle pixel = PX_M like every sprite, so nothing comes closer than ~4 m to the lens (a nearer pixel turns into a
// huge square).
import * as THREE from "three";
import { RAMPS } from "./palette";
import { PixelPen, spriteTex, hash, PX_M } from "./sprite";
import { TONE, untone } from "./shade";

export type SkyPreset = "clear" | "fair" | "partly" | "broken" | "overcast" | "storm" | "night" | "nightCloudy";
export type CloudKind = "cumulus" | "stratus" | "cirrus" | "cumulonimbus";
type Layer = { kind: CloudKind; count: number; alt: [number, number]; size: [number, number]; dark?: boolean };
export type WeatherSpec = {
  layers: Layer[];
  wind: [number, number];                 // m/s at cloud height (also drifts the cloud shadows)
  tint: string;                           // light on the clouds (white by day, warm at dawn/dusk, blue-grey at night)
  shadow: { k: number; cover: number; size: number } | null;   // ground cloud shadows (strength, share, blob size m)
  lightning?: number;                     // mean seconds between strikes (storm)
  stars?: boolean;
};

/** "Just right" amounts for a VERTICAL frame (about a third of it is sky in an eye-level shot): fair = 2-4 clouds in
 *  view (~10-20 % of the visible sky), partly = 4-8 (~25-40 %), broken = most of the sky with gaps (~50-70 %),
 *  overcast = a continuous grey deck with darker streaks, storm = a dark deck + one towering cumulonimbus. */
export const SKIES: Record<SkyPreset, WeatherSpec> = {
  clear: { layers: [{ kind: "cirrus", count: 30, alt: [1800, 2600], size: [500, 900] }], wind: [3, 1], tint: "#ffffff", shadow: null },
  fair: {
    layers: [{ kind: "cumulus", count: 45, alt: [500, 750], size: [300, 600] }, { kind: "cirrus", count: 14, alt: [1800, 2600], size: [500, 900] }],
    wind: [4, 1.5], tint: "#ffffff", shadow: { k: 0.4, cover: 0.14, size: 70 },
  },
  partly: {
    layers: [{ kind: "cumulus", count: 95, alt: [450, 800], size: [320, 700] }, { kind: "cirrus", count: 10, alt: [1800, 2600], size: [500, 900] }],
    wind: [5, 2], tint: "#ffffff", shadow: { k: 0.45, cover: 0.3, size: 80 },
  },
  broken: {
    layers: [{ kind: "cumulus", count: 170, alt: [400, 750], size: [380, 800] }, { kind: "stratus", count: 40, alt: [900, 1300], size: [700, 1200] }],
    wind: [6, 2], tint: "#f2f4f8", shadow: { k: 0.5, cover: 0.55, size: 90 },
  },
  overcast: {
    layers: [{ kind: "stratus", count: 220, alt: [500, 900], size: [600, 1200] }, { kind: "stratus", count: 60, alt: [380, 500], size: [400, 800], dark: true }],
    wind: [4, 1], tint: "#dfe3ea", shadow: null,
  },
  storm: {
    layers: [{ kind: "cumulonimbus", count: 10, alt: [300, 400], size: [1300, 1900], dark: true }, { kind: "stratus", count: 220, alt: [350, 700], size: [600, 1200], dark: true }],
    wind: [9, 3], tint: "#c4cad6", shadow: { k: 0.35, cover: 0.65, size: 120 }, lightning: 3.5,
  },
  night: { layers: [{ kind: "cirrus", count: 14, alt: [1800, 2600], size: [500, 900] }], wind: [2, 1], tint: "#5a6684", shadow: null, stars: true },
  nightCloudy: { layers: [{ kind: "cumulus", count: 80, alt: [450, 800], size: [320, 700] }], wind: [3, 1], tint: "#7882a2", shadow: null, stars: true },
};

/** light preset shape used by the shorts' LIGHTS tables */
export type SkyLight = { lit: [number, number, number]; shade: [number, number, number]; lift: [number, number, number]; top: string; hor: string; fog: [string, number, number]; sun: number };
const mixHex = (a: string, b: string, k: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
/** a short's light preset adjusted for the weather (sky colours, light contrast, fog). Call per shot, before setLight.
 *  overcast / storm also want `castShadow = false` on the sun (no hard shadows under a cloud deck): see `hardShadows`. */
export const weatherLight = (L: SkyLight, w: SkyPreset): SkyLight => {
  const o: SkyLight = { ...L, lit: [...L.lit], shade: [...L.shade], fog: [...L.fog] };
  const flat = (k: number) => { for (let i = 0; i < 3; i++) o.lit[i] = o.lit[i] * (1 - k) + (L.shade[i] * 1.9) * k; };
  switch (w) {
    case "broken": flat(0.12); o.top = mixHex(L.top, "#8a98ae", 0.25); break;
    case "overcast":
      flat(0.55); for (let i = 0; i < 3; i++) o.shade[i] = L.shade[i] * 1.12;
      o.top = mixHex(L.top, "#9aa2b0", 0.75); o.hor = mixHex(L.hor, "#c9ccd2", 0.7); o.fog = [mixHex(L.fog[0], "#c4c8ce", 0.7), L.fog[1] * 0.8, L.fog[2] * 0.75]; o.sun = L.sun * 0.6; break;
    case "storm":
      flat(0.6); for (let i = 0; i < 3; i++) { o.lit[i] *= 0.62; o.shade[i] *= 0.8; }
      o.top = "#2e3446"; o.hor = mixHex(L.hor, "#5c6270", 0.75); o.fog = [mixHex(L.fog[0], "#5a606c", 0.75), L.fog[1] * 0.5, L.fog[2] * 0.5]; o.sun = L.sun * 0.5; break;
  }
  return o;
};
/** false under a cloud deck: switch the sun's castShadow off (or set the shadow softness) for these */
export const hardShadows = (w: SkyPreset) => w !== "overcast" && w !== "storm";

// ---------------------------------------------------------------- cloud sprites (our own pixel art)
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** pick ramp step from a continuous level t (0..n-1) with a 4x4 Bayer dither between neighbours */
const level = (R: readonly string[], t: number, x: number, y: number) => {
  const c = Math.max(0, Math.min(R.length - 1.001, t)), i = Math.floor(c), fr = c - i;
  return R[(B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < fr ? Math.min(R.length - 1, i + 1) : i];
};
type Blob = { x: number; y: number; r: number };
/** draw a union of round blobs with a flat (or soft) base, lit from screen-left (mirror the texture for a right sun) */
const blobs = (p: PixelPen, B: Blob[], R: readonly string[], base: number, opts: { baseBand?: number; topBoost?: number } = {}) => {
  let top = 1e9; for (const b of B) top = Math.min(top, b.y - b.r);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (y > base) continue;
    let best: Blob | null = null, depth = -1;
    for (const b of B) { const d = 1 - Math.hypot(x + 0.5 - b.x, (y + 0.5 - b.y) * 1.1) / b.r; if (d > depth) { depth = d; best = b; } }
    if (!best || depth < 0) continue;
    const nx = (x + 0.5 - best.x) / best.r, ny = (y + 0.5 - best.y) / best.r;
    const lam = -0.55 * nx - 0.8 * ny;                                   // light from the upper left
    const v = (y - top) / Math.max(1, base - top);                       // 0 top .. 1 base
    let t = 2.2 + 1.5 * lam - 1.6 * v + (opts.topBoost ?? 0);
    if (base - y < (opts.baseBand ?? 2)) t = Math.min(t, 1.1);
    p.set(x, y, level(R, t * (R.length - 1) / 4, x, y));
  }
};
export const cloudTex = (kind: CloudKind, seed: number, dark = false, mirror = false) => {
  const R = dark ? RAMPS.storm : RAMPS.cloud;
  const key = `cloud|${kind}|${seed}|${dark ? 1 : 0}|${mirror ? 1 : 0}`;
  const draw = (p: PixelPen) => {
    if (kind === "cumulus") {
      const base = p.h - 3, n = 4 + Math.floor(hash(seed, 1) * 4), B: Blob[] = [];
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, r = 7 + 9 * Math.sin(Math.PI * u) * (0.7 + 0.5 * hash(seed, i + 2));
        B.push({ x: 6 + u * (p.w - 12) + (hash(seed, i + 9) - 0.5) * 4, y: base - r * (0.45 + 0.35 * hash(seed, i + 20)), r });
      }
      blobs(p, B, R, base, { baseBand: 2 });
    } else if (kind === "cumulonimbus") {
      // a towering column with a flat, wide anvil top; lit top, dark heavy base; rain shaft below
      const s = 2.5, base = p.h - 14 * s, B: Blob[] = [];
      for (let k = 0; k < 14; k++) { const y = base - 6 * s - k * 4.6 * s, r = (14 - k * 0.45 + hash(seed, k) * 3) * s; B.push({ x: p.w / 2 + (hash(seed, k + 30) - 0.5) * 8 * s, y, r }); }
      for (let k = 0; k < 11; k++) { const u = (k + 0.5) / 11; B.push({ x: 6 * s + u * (p.w - 12 * s), y: 16 * s - Math.sin(Math.PI * u) * 3 * s, r: (6 + Math.sin(Math.PI * u) * 4) * s }); }
      for (const b of B) if (b.y > base - 12 * s) b.r *= 1.2;
      blobs(p, B, R, base, { baseBand: 6, topBoost: 0.4 });
      // no painted rain shafts: at this size they read as a barcode; the rain particles carry the rain
    } else if (kind === "stratus") {
      const mid = p.h / 2;
      for (let x = 0; x < p.w; x++) {
        const u = x / (p.w - 1), th = (p.h / 2 - 1) * Math.sin(Math.PI * u) ** 0.6 * (0.7 + 0.3 * Math.sin(x * 0.21 + seed));
        for (let y = 0; y < p.h; y++) {
          const d = (y + 0.5 - mid) / Math.max(0.6, th); if (Math.abs(d) > 1) continue;
          p.set(x, y, level(R, (dark ? 1.2 : 2.0) - 1.1 * d + 0.4 * hash(Math.floor(x / 5) + seed, y), x, y));
        }
      }
    } else {
      // cirrus: a few thin curved strokes
      for (let s = 0; s < 4; s++) {
        const y0 = 3 + hash(seed, s) * (p.h - 6), a = (hash(seed, s + 5) - 0.5) * 0.5, len = p.w * (0.4 + 0.5 * hash(seed, s + 9)), x0 = hash(seed, s + 13) * (p.w - len);
        for (let x = 0; x < len; x++) { const y = Math.round(y0 + a * x + 2 * Math.sin(x * 0.12 + s)); p.set(Math.round(x0 + x), y, R[4]); p.set(Math.round(x0 + x), y + 1, R[x % 5 === 0 ? 3 : 4]); if (x % 3 === 0) p.set(Math.round(x0 + x) + 1, y + 2, R[3]); }
      }
    }
    if (mirror) p.flipX();
  };
  const [w, h] = kind === "cumulus" ? [72, 34] : kind === "cumulonimbus" ? [240, 300] : kind === "stratus" ? [96, 12] : [72, 16];
  return { tex: spriteTex(key, w, h, draw), aspect: h / w };
};

const CLOUD_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const CLOUD_FS = `uniform sampler2D map; uniform vec3 tint; uniform vec3 haze; uniform float k; uniform float opacity; varying vec2 vUv;
void main(){ vec4 t = texture2D(map, vUv); if (t.a < 0.5) discard; gl_FragColor = vec4(mix(t.rgb * tint, haze, k), opacity); }`;

type Cloud = { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; layer: number; i: number };

/** lightning bolt sprite (jagged, branching), 16 x 96 px */
const boltTex = (seed: number) => spriteTex(`bolt|${seed}`, 16, 96, (p) => {
  let x = 8;
  for (let y = 0; y < 96; y++) {
    if (y % 6 === 0) x = Math.max(2, Math.min(13, x + Math.round((hash(seed, y) - 0.5) * 6)));
    p.set(x, y, RAMPS.white[3]); p.set(x + 1, y, RAMPS.cloud[3]);
    if (y === 40 || y === 66) { let bx = x; for (let k = 1; k < 16; k++) { bx += hash(seed, y + k) < 0.5 ? 1 : 0; p.set(bx, y + k, RAMPS.cloud[4]); } }
  }
});

export class Weather {
  readonly group = new THREE.Group();
  private clouds: Cloud[] = [];
  private stars: THREE.InstancedMesh;
  private bolt: THREE.Mesh; private boltMat: THREE.MeshBasicMaterial;
  constructor(root: THREE.Object3D, max = 520) {
    for (let i = 0; i < max; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false, fog: false,
        uniforms: { map: { value: null }, tint: { value: new THREE.Color(1, 1, 1) }, haze: { value: new THREE.Color() }, k: { value: 0 }, opacity: { value: 1 } },
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = -5;
      this.group.add(mesh); this.clouds.push({ mesh, mat, layer: 0, i });
    }
    const starTex = spriteTex("star", 2, 2, (p) => { p.set(0, 0, RAMPS.white[3]); p.set(1, 1, RAMPS.cloud[3]); });
    this.stars = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: starTex, transparent: true, alphaTest: 0.5, fog: false, depthWrite: false, color: new THREE.Color(1.6, 1.6, 1.7), toneMapped: false }), 260);
    this.stars.visible = false; this.stars.frustumCulled = false; this.stars.renderOrder = -6; this.group.add(this.stars);
    this.boltMat = new THREE.MeshBasicMaterial({ map: boltTex(1), transparent: true, alphaTest: 0.5, fog: false, depthWrite: false, color: new THREE.Color(4, 4, 4.6), toneMapped: false });
    this.bolt = new THREE.Mesh(new THREE.PlaneGeometry(1, 6), this.boltMat); this.bolt.visible = false; this.bolt.frustumCulled = false; this.group.add(this.bolt);
    root.add(this.group);
  }

  /** place clouds, stars, cloud shadows and lightning for this frame. hor = the sky's horizon colour as written to the
   *  scene (linear, i.e. untone(L.hor)); sunDir = direction TOWARD the sun. Returns { flash } (0..1) for lightning.
   *  seed varies the cloud layout per set; spec may be a preset name or your own WeatherSpec. */
  update(f: number, cam: THREE.Camera, sky: SkyPreset | WeatherSpec | null, o: { sunDir: THREE.Vector3; hor: THREE.Color; seed?: number; fps?: number }) {
    const spec = typeof sky === "string" ? SKIES[sky] : sky;
    const t = f / (o.fps ?? 30), seed = o.seed ?? 1;
    this.clouds.forEach((c) => (c.mesh.visible = false)); this.stars.visible = false; this.bolt.visible = false;
    TONE.uCloudK.value = 0;
    if (!spec) return { flash: 0 };
    const cx = cam.position.x, cz = cam.position.z, R = 3000;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const sunRight = o.sunDir.dot(right) > 0;                                  // textures are lit from the left: mirror
    const tint = untone(spec.tint);
    let n = 0;
    spec.layers.forEach((L, li) => {
      for (let i = 0; i < L.count && n < this.clouds.length; i++) {
        const c = this.clouds[n++], h = (k: number) => hash(seed * 31 + li * 7 + i, k);
        // a position in a 2R box around the camera, drifting with the wind and wrapping (deterministic)
        const wrap = (v: number) => ((v % (2 * R)) + 2 * R) % (2 * R) - R;
        const x = cx + wrap(h(1) * 2 * R + spec.wind[0] * t * (L.kind === "cirrus" ? 1.6 : 1) - cx);
        const z = cz + wrap(h(2) * 2 * R + spec.wind[1] * t - cz);
        const d = Math.hypot(x - cx, z - cz); if (d > R) continue;
        const alt = L.alt[0] + h(3) * (L.alt[1] - L.alt[0]), size = L.size[0] + h(4) * (L.size[1] - L.size[0]);
        const { tex, aspect } = cloudTex(L.kind, 1 + Math.floor(h(5) * 6), !!L.dark, sunRight);
        c.mat.uniforms.map.value = tex;
        c.mat.uniforms.tint.value.copy(tint);
        c.mat.uniforms.haze.value.copy(o.hor);
        const elev = Math.atan2(alt, Math.max(1, d));                            // low clouds near the horizon haze out
        c.mat.uniforms.k.value = Math.min(0.85, Math.max(0, 0.75 - elev * 2.2) + d / R * 0.25);
        c.mat.uniforms.opacity.value = 1;
        c.mesh.visible = true; c.mesh.position.set(x, (L.kind === "cumulonimbus" ? alt + size * aspect * 0.42 : alt), z);
        c.mesh.scale.set(size, size * aspect, 1); c.mesh.quaternion.copy(cam.quaternion);
        c.mesh.renderOrder = -5 - Math.round(d / 100);                             // far ones first
      }
    });
    if (spec.stars) {
      this.stars.visible = true; const M = new THREE.Matrix4(), q = cam.quaternion;
      for (let i = 0; i < 260; i++) {
        const az = hash(i, 1) * Math.PI * 2, el = 0.12 + Math.asin(hash(i, 2)) * 0.95;
        const p = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(1200).add(cam.position);
        const tw = 0.7 + 0.3 * Math.sin(t * (1 + hash(i, 3) * 3) + i);
        M.compose(p, q, new THREE.Vector3(1, 1, 1).multiplyScalar((hash(i, 4) < 0.15 ? 5 : 3) * tw)); this.stars.setMatrixAt(i, M);
      }
      this.stars.instanceMatrix.needsUpdate = true;
    }
    if (spec.shadow) {
      TONE.uCloudK.value = spec.shadow.k; TONE.uCloudCover.value = spec.shadow.cover; TONE.uCloudScale.value = 1 / spec.shadow.size;
      TONE.uCloudOff.value.set(-spec.wind[0] * t, -spec.wind[1] * t);
    }
    let flash = 0;
    if (spec.lightning) {
      // strikes at deterministic times: a double flicker over 5 frames
      const fps = o.fps ?? 30, per = spec.lightning * fps, k = Math.floor(f / per), s0 = Math.floor(k * per + hash(k, 9) * per * 0.7);
      const pat = [1, 0.35, 0.9, 0.25, 0], df = f - s0;
      if (df >= 0 && df < pat.length) {
        flash = pat[df];
        if (pat[df] > 0.5) {
          const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize();
          const side = (hash(k, 4) - 0.5) * 0.5, dir = fwd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), side);
          this.bolt.visible = true; this.bolt.position.copy(cam.position).addScaledVector(dir, 1100).setY(260); this.bolt.scale.setScalar(80);
          this.bolt.quaternion.copy(cam.quaternion); this.boltMat.map = boltTex(1 + (k % 4));
        }
      }
    }
    return { flash };
  }
}

// ---------------------------------------------------------------- particles
export type ParticleKind = "rain" | "drizzle" | "snow" | "dust" | "fireflies" | "embers" | "ash" | "leaves" | "momiji" | "needles" | "pollen" | "sakura";
type PDef = { n: number; px: [number, number]; vel: [number, number, number]; sway: number; box: [number, number, number]; col: [number, number, number]; tex: (p: PixelPen, s: number) => void; streak?: boolean; spin?: boolean; blink?: boolean; vars: number };
const C = RAMPS;
const P: Record<ParticleKind, PDef> = {
  rain: { n: 1400, px: [1, 9], vel: [0, -9, 0], sway: 0, box: [18, 12, 30], col: [0.8, 0.85, 0.95], streak: true, vars: 1, tex: (p) => { for (let y = 0; y < 9; y++) p.set(0, y, y < 3 ? C.cloud[2] : C.cloud[3]); } },
  drizzle: { n: 700, px: [1, 4], vel: [0, -4, 0], sway: 0.1, box: [18, 10, 30], col: [0.85, 0.88, 0.95], streak: true, vars: 1, tex: (p) => { for (let y = 0; y < 4; y++) p.set(0, y, C.cloud[3]); } },
  snow: { n: 800, px: [2, 2], vel: [0, -0.9, 0], sway: 0.5, box: [18, 10, 26], col: [1.2, 1.22, 1.28], vars: 2, tex: (p, s) => { p.set(0, 0, C.white[3]); p.set(1, 1, C.white[3]); if (s) { p.set(1, 0, C.snow[3]); p.set(0, 1, C.snow[3]); } } },
  dust: { n: 140, px: [1, 1], vel: [0.05, 0.02, 0], sway: 0.12, box: [7, 4, 10], col: [2.0, 1.75, 1.3], blink: true, vars: 1, tex: (p) => p.set(0, 0, C.mustard[4]) },
  fireflies: { n: 50, px: [2, 2], vel: [0, 0, 0], sway: 0.5, box: [16, 2.4, 20], col: [2.6, 3.2, 1.0], blink: true, vars: 1, tex: (p) => { p.set(0, 0, C.green[4]); p.set(1, 0, C.mustard[4]); p.set(0, 1, C.mustard[4]); p.set(1, 1, C.green[4]); } },
  embers: { n: 90, px: [1, 1], vel: [0.2, 0.9, 0], sway: 0.3, box: [6, 8, 8], col: [3.2, 1.6, 0.6], blink: true, vars: 1, tex: (p) => p.set(0, 0, C.fire[3]) },
  ash: { n: 220, px: [2, 2], vel: [0.3, -0.35, 0], sway: 0.4, box: [16, 10, 22], col: [0.9, 0.88, 0.86], spin: true, vars: 2, tex: (p, s) => { p.set(0, 0, C.grey[s ? 3 : 4]); p.set(1, s, C.grey[3]); } },
  leaves: { n: 160, px: [3, 3], vel: [0.6, -0.7, 0.2], sway: 0.6, box: [16, 10, 22], col: [1, 1, 1], spin: true, vars: 3, tex: (p, s) => { const R = [C.ochre, C.red, C.green][s]; p.set(1, 0, R[3]); p.set(0, 1, R[2]); p.set(1, 1, R[3]); p.set(2, 1, R[2]); p.set(1, 2, R[1]); } },
  momiji: { n: 160, px: [3, 3], vel: [0.6, -0.7, 0.2], sway: 0.6, box: [16, 10, 22], col: [1, 1, 1], spin: true, vars: 3, tex: (p, s) => { const R = [C.momiji, C.ochre, C.mustard][s]; p.set(1, 0, R[3]); p.set(0, 1, R[2]); p.set(1, 1, R[3]); p.set(2, 1, R[2]); p.set(1, 2, R[1]); } },   // autumn gold only (no red: Masamune vs. Muramasa)
  needles: { n: 90, px: [3, 1], vel: [0.4, -0.8, 0.1], sway: 0.4, box: [16, 10, 22], col: [1, 1, 1], spin: true, vars: 2, tex: (p, s) => { for (let x = 0; x < 3; x++) p.set(x, 0, s ? C.wood[3] : C.ochre[2]); } },
  sakura: { n: 170, px: [3, 2], vel: [0.45, -0.45, 0.15], sway: 0.7, box: [16, 10, 22], col: [1.05, 1.02, 1.04], spin: true, vars: 3, tex: (p, s) => { const R = C.sakura; if (s === 2) { p.set(0, 0, R[4]); p.set(1, 0, R[3]); p.set(1, 1, R[2]); } else { p.set(0, 0, R[3]); p.set(1, 0, R[4 - s]); p.set(2, 0, R[3]); p.set(1, 1, R[2]); } } },   // pale pink cherry petals (never red)
  pollen: { n: 160, px: [1, 1], vel: [0.15, 0.03, 0.05], sway: 0.25, box: [12, 5, 16], col: [1.6, 1.55, 1.2], vars: 1, tex: (p) => p.set(0, 0, C.cream[4]) },
};

/** integer hash -> [0, 1): stays random for tens of thousands of particles */
const ihash = (i: number, k: number) => {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
export class Particles {
  private meshes = new Map<string, THREE.InstancedMesh>();
  private root: THREE.Object3D;
  constructor(root: THREE.Object3D) { this.root = root; }
  /** a centre `d` m ahead of the camera at eye height (the default particle box for eye-level shots) */
  ahead(cam: THREE.Camera, d = 14) { return cam.position.clone().add(new THREE.Vector3(0, 0, -d).applyQuaternion(cam.quaternion)); }
  private mesh(kind: ParticleKind, v: number, cap = 0) {
    const key = kind + v; let m = this.meshes.get(key);
    if (m && m.instanceMatrix.count < cap) { this.root.remove(m); m.geometry.dispose(); m = undefined; }   // grow for a bigger box
    if (!m) {
      const D = P[kind];
      const tex = spriteTex(`ptc|${kind}|${v}`, D.px[0], D.px[1], (p) => D.tex(p, v));
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, depthWrite: false, color: new THREE.Color(...D.col), toneMapped: false, opacity: D.streak ? 0.55 : 1 });
      m = new THREE.InstancedMesh(new THREE.PlaneGeometry(D.px[0] * PX_M, D.px[1] * PX_M), mat, Math.max(cap, Math.ceil((2 * D.n) / D.vars) + 1));
      m.frustumCulled = false; m.visible = false; this.root.add(m); this.meshes.set(key, m);
    }
    return m;
  }
  /** kind = null hides everything. center = the middle of the particle box (eye-level: ahead(cam); iso: the look
   *  target, so particles fall around the subject at the subject's pixel size). density scales the count (0..2).
   *  wind (m/s) adds to the drift. minDist keeps particles off the lens (default 4 m). */
  update(f: number, cam: THREE.Camera, kind: ParticleKind | null, o: { center?: THREE.Vector3; density?: number; wind?: [number, number]; box?: [number, number, number]; minDist?: number; fps?: number } = {}) {
    for (const m of this.meshes.values()) m.visible = false;
    if (!kind) return;
    const D = P[kind], t = f / (o.fps ?? 30), c = o.center ?? this.ahead(cam), box = o.box ?? D.box, n = Math.round(D.n * (o.density ?? 1));
    const wind = o.wind ?? [0, 0], minD = o.minDist ?? (D.streak ? 7 : 4);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), S = new THREE.Vector3(), pos = new THREE.Vector3();
    const camYaw = Math.atan2(cam.position.x - c.x, cam.position.z - c.z);
    const counts = new Array(D.vars).fill(0);
    const vel = new THREE.Vector3(D.vel[0] + wind[0], D.vel[1], D.vel[2] + wind[1]);
    const cap = Math.ceil(n / D.vars) + 1;
    for (let i = 0; i < n; i++) {
      const v = i % D.vars, m = this.mesh(kind, v, cap);
      const h = (k: number) => ihash(i, k);          // integer hash: stays random at big counts (v2 rain)
      const sx = Math.sin(t * (0.6 + h(7)) + i) * D.sway, sz = Math.cos(t * (0.5 + h(8)) + i * 1.3) * D.sway;
      const raw = [h(1) * box[0] + vel.x * t + sx, h(2) * box[1] + vel.y * t, h(3) * box[2] + vel.z * t + sz];
      // wrap into the box around c (world-anchored: a moving camera passes through the particles, they don't slide)
      const w3 = [0, 1, 2].map((a) => { const o0 = [c.x, c.y, c.z][a] - box[a] / 2; return o0 + ((((raw[a] - o0) % box[a]) + box[a]) % box[a]); });
      pos.set(w3[0], Math.max(0.05, w3[1]), w3[2]);
      if (pos.distanceTo(cam.position) < minD) continue;
      if (D.streak) q.setFromEuler(new THREE.Euler(0, camYaw, Math.atan2(-vel.x * Math.cos(camYaw) + vel.z * Math.sin(camYaw), -vel.y) * 0.8, "YXZ"));
      else if (D.spin) { q.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.floor((t * 3 + h(9) * 4) % 4) * Math.PI / 2)); }
      else q.copy(cam.quaternion);
      const k = D.blink ? (Math.sin(t * (2 + h(10) * 3) + i) > (kind === "fireflies" ? 0.3 : -0.6) ? 1 : 0) : 1;
      S.setScalar(k);
      if (counts[v] >= m.instanceMatrix.count) continue;
      M.compose(pos, q, S); m.setMatrixAt(counts[v]++, M);
    }
    for (let v = 0; v < D.vars; v++) { const m = this.mesh(kind, v, cap); m.count = counts[v]; m.instanceMatrix.needsUpdate = true; m.visible = counts[v] > 0; }
  }
}
