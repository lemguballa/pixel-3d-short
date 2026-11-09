// "Why is the ocean salty?" - 10 s pixel-3d-short test clip (1080x1920, 300 f). One continuous voxel world:
// sea (instanced voxel water, stepped waves, shore foam) -> beach -> grassy valley with a winding river -> rocky
// mountain with white salt veins under rain clouds. Salt = white pixel sparkles (bloom glint) that pop off the rock
// in the rain (S2), ride the river (S3) and stay glinting in the sea while mist lifts toward a low sun (S4).
// Cameras: three cuts of the same clip: SaltyShort (all eye-level), SaltyIso (all isometric, A/B test) and SaltyMix
// (eye-level + one iso shot, the skill's rule: Claude picks per beat). Shots cut 2 frames before their word (timing.ts).
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES } from "./grade";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { spriteMaterial, spriteDepth } from "./spriteshade";
import { SPR_W, SPR_H, PX_M, charFrame, spriteTex, puffTex, hash, KIDLOOK, Pose, Expr } from "./sprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX, loadVox } from "./voxel";
import { T } from "./timing";

export const SALTY_FRAMES = T.end;
const FPS = 30;
const CUT = { s2: T.rain - 2, s3: T.rivers - 2, s4: T.and - 2 };
const shotAt = (f: number) => (f < CUT.s2 ? 1 : f < CUT.s3 ? 2 : f < CUT.s4 ? 3 : 4);

// ------------------------------------------------------------------ terrain
const TV = 2 * VOX;                                    // terrain voxel 0.18 m (props stay on the 0.09 m grid)
const X0 = -12, X1 = 12, Z0 = -36, Z1 = 9.6, YB = -1.26, YT = 15.3;
const GW = Math.round((X1 - X0) / TV), GD = Math.round((Z1 - Z0) / TV), GH = Math.round((YT - YB) / TV);
const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const vn = (x: number, z: number, s = 0) => {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const h = (a: number, b: number) => hash(a * 1.13 + s * 17.7, b * 1.31 + s * 3.1);
  const a = h(ix, iz), b = h(ix + 1, iz), c = h(ix, iz + 1), d = h(ix + 1, iz + 1);
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const riverX = (z: number) => 1.4 * Math.sin(z * 0.14 + 0.6) + 0.45 * Math.sin(z * 0.37 + 1.1);
const R_SRC = -19.6, R_MOUTH = 4;
const riverHalf = (z: number) => 0.4 + 0.75 * smooth((z - R_SRC) / 18);
const base = (x: number, z: number) => {
  if (z < 2.4) return 0.22 + Math.max(0, -z - 3) * 0.05 + 0.32 * (vn(x * 0.22, z * 0.22) - 0.5) * (z < -1 ? 1 : 0.3);
  if (z < 6) return 0.22 + (-0.55 - 0.22) * ((z - 2.4) / 3.6);
  return -0.55 - Math.min(0.7, (z - 6) * 0.04);
};
const mount = (x: number, z: number) => {
  const d = Math.hypot(x, (z + 28) * 1.15);
  const m = 12.5 * Math.pow(Math.max(0, 1 - d / 10.5), 1.25) * (0.82 + 0.36 * vn(x * 0.6, z * 0.6, 3));
  const r1 = 6 * Math.pow(Math.max(0, 1 - Math.hypot(x + 8.5, (z + 25) * 1.2) / 7), 1.3);
  const r2 = 5 * Math.pow(Math.max(0, 1 - Math.hypot(x - 8.5, (z + 26) * 1.2) / 6.5), 1.3);
  return m + r1 + r2;
};
const carve = (x: number, z: number) => {
  if (z < R_SRC - 0.5 || z > R_MOUTH + 1.5) return 0;
  const dd = Math.abs(x - riverX(z)), hw = riverHalf(z);
  return 0.55 * smooth((hw + 0.5 - dd) / 0.5) * smooth((z - R_SRC + 0.5) / 1.5) * (1 - smooth((z - R_MOUTH) / 1.5));
};
const ground = (x: number, z: number) => base(x, z) + mount(x, z);
export const height = (x: number, z: number) => ground(x, z) - carve(x, z);
/** water surface height (sea 0, river just below its banks), or -Infinity where dry */
const waterLevel = (x: number, z: number) => {
  if (z > 1.5 && height(x, z) < -0.02) return 0;
  if (carve(x, z) > 0.12) { const zl = Math.max(R_SRC, z); return Math.max(z > 1 ? 0 : -9, ground(riverX(zl), zl) - 0.3); }
  return -Infinity;
};
const cellsUp = (y: number) => Math.round((y - YB) / TV);
/** top surface of the voxel ground under (x, z), world y */
export const topAt = (x: number, z: number) => YB + Math.max(1, cellsUp(height(x, z))) * TV;

type Water = { x: number; z: number; floor: number; top: number; sea: boolean; depth: number };

const buildTerrain = () => {
  const g = new VoxelGrid(GW, GH, GD);
  const N = new Int16Array(GW * GD), kind = new Uint8Array(GW * GD); // 0 grass, 1 beach, 2 rock, 3 bed (under water)
  const water: Water[] = [];
  const S = RAMPS.sand, G = RAMPS.grass, St = RAMPS.stone, Wt = RAMPS.white;
  for (let k = 0; k < GD; k++) for (let i = 0; i < GW; i++) {
    const x = X0 + (i + 0.5) * TV, z = Z0 + (k + 0.5) * TV;
    const h = height(x, z), n = Math.max(1, Math.min(GH - 1, cellsUp(h)));
    N[k * GW + i] = n;
    const wl = waterLevel(x, z), m = mount(x, z);
    kind[k * GW + i] = wl > h ? 3 : m > 1.6 ? 2 : z > 1.2 && h < 0.5 ? 1 : 0;
    if (wl > h) {
      const wt = YB + cellsUp(wl) * TV, fl = YB + n * TV;
      if (wt > fl) water.push({ x, z, floor: fl, top: wt, sea: z > 1.5 && wl === 0, depth: wt - fl });
    }
  }
  for (let k = 0; k < GD; k++) for (let i = 0; i < GW; i++) {
    const n = N[k * GW + i], kd = kind[k * GW + i];
    let lo = n;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, kk = k + dk;
      lo = Math.min(lo, ii < 0 || kk < 0 || ii >= GW || kk >= GD ? 0 : N[kk * GW + ii]);
    }
    for (let y = Math.max(0, lo - 1); y < n; y++) {
      const top = y === n - 1, r = hash(i * 0.37 + y * 0.11, k * 0.53);
      let c: string;
      if (kd === 2) { const b = vn(i * 0.35, k * 0.35 + y * 0.5, 7); c = r < 0.022 ? Wt[3] : r < 0.035 ? Wt[2] : top ? (b < 0.55 ? St[2] : St[3]) : b < 0.5 ? St[2] : St[1]; } // rock + sparse salt veins
      else if (kd === 3) c = r < 0.5 ? S[2] : S[1];
      else if (kd === 1) c = top ? (r < 0.15 ? S[4] : S[3]) : S[2];
      else c = top ? (r < 0.22 ? G[1] : G[2]) : y >= n - 2 ? RAMPS.wood[2] : RAMPS.wood[1];
      g.set(i, y, k, c);
    }
  }
  return { g, water };
};

// ------------------------------------------------------------------ sprites + effects
const saltTex = (frame: number) => spriteTex(`salt|${frame}`, 9, 9, (p) => {
  const W = "#ffffff", L = "#dff4ff";
  p.set(4, 4, W);
  if (frame >= 1) for (const [x, y] of [[4, 3], [4, 5], [3, 4], [5, 4]]) p.set(x, y, L);
  if (frame >= 2) for (const [x, y] of [[4, 1], [4, 2], [4, 6], [4, 7], [1, 4], [2, 4], [6, 4], [7, 4]]) p.set(x, y, L);
  if (frame >= 3) for (const [x, y] of [[2, 2], [6, 2], [2, 6], [6, 6]]) p.set(x, y, L);
});
const sunTex = () => spriteTex("sun", 16, 16, (p) => {
  const F = RAMPS.fire;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const r = Math.hypot(x - 7.5, y - 7.5);
    if (r < 5.5) p.set(x, y, F[4]); else if (r < 7) p.set(x, y, F[3]);
  }
});
const glow = (map: THREE.Texture, gain: number) =>
  new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, toneMapped: false, color: new THREE.Color(gain, gain, gain), depthWrite: false });

type Spark = { mesh: THREE.Mesh; mats: THREE.MeshBasicMaterial[]; seed: number };
const makeSparks = (n: number, size: number, gain: number) => {
  const mats = [0, 1, 2, 3].map((k) => glow(saltTex(k), gain));
  const geo = new THREE.PlaneGeometry(size, size);
  return Array.from({ length: n }, (_, i) => ({ mesh: new THREE.Mesh(geo, mats[0]), mats, seed: i + 1 }) as Spark);
};
const twinkle = (s: Spark, t: number, rate = 5) => {
  const k = Math.floor(t * rate + hash(s.seed, 9) * 7) % 7;
  s.mesh.material = s.mats[[0, 1, 2, 3, 2, 1, 0][k]];
};

// ------------------------------------------------------------------ cameras
const lerp3 = (a: number[], b: number[], t: number) => new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * u * (u * (u * 6 - 15) + 10); };
const lin = (f: number, a: number, b: number) => Math.min(1, Math.max(0, (f - a) / (b - a)));
const S3_Z0 = -10.5, S3_Z1 = -4.8;
const s3z = (f: number) => S3_Z0 + (S3_Z1 - S3_Z0) * lin(f, CUT.s3, CUT.s4);
const riverTop = (z: number) => YB + cellsUp(waterLevel(riverX(z), z)) * TV;


// ISOMETRIC comparison cameras (user request 2026-11-08, one-off A/B against the eye-level cut; the rule for real
// shorts stays eye-level): fixed diagonal view ~35 deg down through a long lens (fov 14), so the world reads near
// orthographic. Same targets, same cuts, same timing as CAM.
const ISO_FOV = 14;
const isoView = (target: THREE.Vector3, frameH: number, from: [number, number, number]) => {
  const d = new THREE.Vector3(...from).normalize();
  const dist = frameH / (2 * Math.tan((ISO_FOV * Math.PI) / 360));
  return { pos: target.clone().addScaledVector(d, dist), look: target, fov: ISO_FOV, focus: dist };
};
const LAND_SIDE: [number, number, number] = [-0.7, 0.98, -1];   // looking out toward the sea (+z)
const SEA_SIDE: [number, number, number] = [0.7, 0.98, 1];      // looking back at the mountain (-z)
const CAM_ISO = (f: number) => {
  const sh = shotAt(f);
  if (sh === 1) { const t = ease(lin(f, 0, CUT.s2)); return isoView(lerp3([-2.6, 0.3, 3.6], [-2.4, 0.3, 3.9], t), 8.5 - 0.6 * t, LAND_SIDE); }
  if (sh === 2) { const t = ease(lin(f, CUT.s2, CUT.s3)); return isoView(lerp3([0, 5.5, -24.5], [0.3, 3.5, -22.5], t), 21 - 3 * t, SEA_SIDE); }
  if (sh === 3) { const z = s3z(f) + 3; return isoView(new THREE.Vector3(riverX(z), riverTop(z), z), 7.5, LAND_SIDE); }
  const t = ease(lin(f, CUT.s4, T.end)); return isoView(lerp3([-2.4, 0.6, 4.6], [-2.6, 0.6, 4.3], t), 9.5 - 0.8 * t, LAND_SIDE);
};

type Mode = "eye" | "iso" | "mix";
/** SaltyMix: eye-level for the hook, the mountain (awe) and the ending (sun, mist, the kid); ISO for "rivers carry it
 *  to the sea" (the whole route reads at once). Cuts land on words, same screen direction (land side, looking +z). */
const MIX_ISO_SHOTS = new Set([3]);
/** mix iso river shot: wide enough (13 -> 12 m) that the route reads, drifting downstream until the mouth and sea show */
const CAM_MIX_RIVER = (f: number) => { const t = ease(lin(f, CUT.s3, CUT.s4)), z = -6.5 + 6.5 * t; return isoView(new THREE.Vector3(riverX(z) - 0.6, riverTop(z), z), 13 - t, LAND_SIDE); };
const camFor = (mode: Mode, f: number) => {
  if (mode === "iso") return CAM_ISO(f);
  if (mode === "mix" && MIX_ISO_SHOTS.has(shotAt(f))) return CAM_MIX_RIVER(f);
  return CAM(f);
};

const CAM = (f: number) => {
  const sh = shotAt(f);
  if (sh === 1) { const t = ease(lin(f, 0, CUT.s2)); const p = lerp3([-4.5, 0, -3.0], [-4.3, 0, -2.3], t); p.y = topAt(p.x, p.z) + 0.72; return { pos: p, look: lerp3([-2.4, 0.95, 14], [-2.2, 0.9, 14], t), fov: 44, focus: 5.0 }; }
  if (sh === 2) { const t = ease(lin(f, CUT.s2, CUT.s3)); const p = lerp3([3.3, 0, -12.2], [2.9, 0, -13.4], t); p.y = topAt(p.x, p.z) + 1.8; return { pos: p, look: lerp3([-0.3, 6.8, -27], [0.2, 2.6, -21.5], t), fov: 48, focus: 11 }; }
  if (sh === 3) { const z = s3z(f), wl = riverTop(z); return { pos: new THREE.Vector3(riverX(z) + 1.35, wl + 1.05, z), look: new THREE.Vector3(riverX(z + 6), wl + 0.1, z + 6), fov: 50, focus: 4.5 }; }
  const t = ease(lin(f, CUT.s4, T.end)); const p = lerp3([-4.4, 0, -2.6], [-4.1, 0, -1.8], t); p.y = topAt(p.x, p.z) + 0.68; return { pos: p, look: lerp3([-2.0, 2.4, 18], [-2.3, 1.95, 18], t), fov: 50, focus: 4.6 };
};

// ------------------------------------------------------------------ the world
const SUN_DIR = new THREE.Vector3(0.22, 0.26, 1).normalize();   // low sun over the sea (+z)
const SKY = { top: "#4f93d6", hor: "#f2dab0", rainTop: "#6f7c92", rainHor: "#b7c0c6" };
const MODELS = ["tiny-town/pine", "tiny-town/oak", "tiny-town/oak_autumn", "tiny-farm/pine_tall", "tiny-farm/bush", "desert-shooter-pack/boulder"];

class Salty {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  skyMat: THREE.ShaderMaterial;
  water: Water[]; wMesh: THREE.InstancedMesh;
  rain: THREE.InstancedMesh; clouds = new THREE.Group();
  kid: THREE.Mesh; kidMat: THREE.MeshLambertMaterial; kidDepth: THREE.MeshDepthMaterial;
  sp2: Spark[]; sp3: Spark[]; sp4: Spark[]; s2pos: { x: number; z: number; go: number }[];
  mist: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; seed: number }[] = [];
  sunDisc: THREE.Mesh;
  private M = new THREE.Matrix4(); private C = new THREE.Color();

  mode: Mode;
  constructor(models: Record<string, VoxelGrid>, mode: Mode = "eye") {
    this.mode = mode;
    const R = this.root;
    TONE.uLitCol.value.set(1.6, 1.44, 1.2); TONE.uShadeCol.value.set(0.46, 0.42, 0.56); TONE.uShadeLift.value.set(0.05, 0.04, 0.06);
    TONE.uLambert.value = 0.35; TONE.uSideK.value = 0.84; TONE.uTerm.value = 0.12; TONE.uSat.value = 1.0;
    CHAR.uCharTint.value.set(1.0, 0.94, 0.86); CHAR.uCharShade.value = 0.8;
    const vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));

    // sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: untone(SKY.top) }, hor: { value: untone(SKY.hor) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.skyMat); sky.renderOrder = -10; sky.frustumCulled = false; R.add(sky);
    this.sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), glow(sunTex(), 3.2)); this.sunDisc.frustumCulled = false; R.add(this.sunDisc);

    // terrain + far planes
    const { g, water } = buildTerrain();
    const terr = g.object(vmat, 2, 0.04); terr.scale.setScalar(2);
    terr.position.set(X0 + (GW / 2) * TV, YB, Z0 + (GD / 2) * TV); R.add(terr);
    const farSea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), twoTone(new THREE.MeshLambertMaterial({ color: RAMPS.water[2] })));
    farSea.rotation.x = -Math.PI / 2; farSea.position.set(0, -0.05, Z1 + 350); farSea.receiveShadow = true; R.add(farSea);
    const farLand = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), twoTone(new THREE.MeshLambertMaterial({ color: RAMPS.grass[2] })));
    farLand.rotation.x = -Math.PI / 2; farLand.position.set(0, 0.1, Z0 - 345); R.add(farLand);

    // water: one instanced voxel column per wet cell
    this.water = water;
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, -0.5, 0);
    this.wMesh = new THREE.InstancedMesh(box, twoTone(new THREE.MeshLambertMaterial({ color: "#ffffff" })), water.length);
    this.wMesh.receiveShadow = true; this.wMesh.frustumCulled = false; R.add(this.wMesh);

    // trees and boulders from the converted Kenney library (voxels in our palette), away from the river
    const pick = ["pine", "pine_tall", "pine", "pine_tall"];
    let placed = 0;
    for (let k = 0; k < 400 && placed < 26; k++) {
      const x = -10.5 + hash(k, 1) * 21, z = -17.5 + hash(k, 2) * 16.5;
      if (Math.abs(x - riverX(z)) < 3.6 || mount(x, z) > 0.6 || z > -3 || Math.hypot(x - 3.1, z + 12.8) < 5) continue;
      const m = models[pick[placed % pick.length]];
      if (!m) continue;
      const o = m.object(vmat, 10 + k); o.position.set(x, topAt(x, z), z); o.rotation.y = hash(k, 3) * 6.28; o.scale.multiplyScalar(0.8 + hash(k, 4) * 0.5); R.add(o);
      placed++;
    }
    for (const [x, z, s] of [[4.2, 0.4, 0.6], [5.6, -1.2, 0.8], [-7.5, -2.5, 0.8], [-1.6, -16.5, 0.9]] as const) {
      const m = models.boulder; if (!m) break;
      const o = m.object(vmat, 40); o.position.set(x, topAt(x, z) - 0.05, z); o.scale.setScalar(s); R.add(o);
    }
    for (const [x, z] of [[4.6, -2.6], [-7.0, -4.0], [6.2, -7.5], [-5.5, -9.5]] as const) {
      const m = models.bush; if (!m) break;
      const o = m.object(vmat, 50); o.position.set(x, topAt(x, z), z); R.add(o);
    }

    // rain clouds over the mountain (voxel blobs) + rain streaks
    const cloud = (w: number, seed: number) => {
      const c = new VoxelGrid(w, 9, Math.round(w * 0.6));
      for (let y = 0; y < 9; y++) for (let z = 0; z < c.d; z++) for (let x = 0; x < w; x++) {
        const u = (x - w / 2) / (w / 2), v = (y - 3) / 5, q = (z - c.d / 2) / (c.d / 2);
        if (u * u + v * v + q * q < 0.85 + 0.25 * (hash(seed + x * 0.3, z * 0.7 + y) - 0.5)) c.set(x, y, z, y < 3 ? RAMPS.white[0] : y < 5 ? RAMPS.white[1] : RAMPS.white[2]);
      }
      return c;
    };
    for (const [x, y, z, w, s] of [[-2, 15.5, -29, 40, 1], [4.5, 14.5, -25, 30, 2], [-6.5, 14, -24, 28, 3]] as const) {
      const o = cloud(w, s).object(vmat, s); o.scale.setScalar(4); o.position.set(x, y, z); this.clouds.add(o);
    }
    R.add(this.clouds);
    this.rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.42, 0.03), new THREE.MeshBasicMaterial({ color: "#d4e2f4" }), 900);
    this.rain.frustumCulled = false; R.add(this.rain);

    // the kid
    this.kidMat = spriteMaterial(null); this.kidDepth = spriteDepth(null);
    this.kid = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), this.kidMat);
    this.kid.geometry.translate(0, (SPR_H * PX_M) / 2, 0); this.kid.castShadow = true; this.kid.customDepthMaterial = this.kidDepth; R.add(this.kid);

    // salt sparkles per shot
    this.sp2 = makeSparks(46, 0.5, 3.4); this.sp3 = makeSparks(34, 0.26, 3.0); this.sp4 = makeSparks(60, 0.24, 3.0);
    for (const s of [...this.sp2, ...this.sp3, ...this.sp4]) R.add(s.mesh);
    this.s2pos = [];
    for (let k = 0; this.s2pos.length < this.sp2.length && k < 3000; k++) {
      const x = -4.5 + hash(k, 11) * 9, z = -25 + hash(k, 12) * 5.5;
      if (mount(x, z) < 1.8) continue;
      this.s2pos.push({ x, z, go: CUT.s2 + 6 + hash(k, 13) * 46 });
    }
    // mist puffs
    for (let i = 0; i < 46; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(1.05, 1.05, 1.08) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.frustumCulled = false; R.add(mesh);
      this.mist.push({ mesh, mat, seed: i + 1 });
    }

    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    R.add(this.sun, this.sun.target);
  }

  private face(m: THREE.Object3D, cam: THREE.Camera) { m.quaternion.copy(cam.quaternion); }

  update(f: number, cam: THREE.PerspectiveCamera) {
    const t = f / FPS, sh = shotAt(f), c = camFor(this.mode, f);
    cam.position.copy(c.pos); cam.fov = c.fov; cam.lookAt(c.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();

    // light + sky per shot (rain darkens S2)
    const rainy = sh === 2;
    this.skyMat.uniforms.top.value = untone(rainy ? SKY.rainTop : SKY.top); this.skyMat.uniforms.hor.value = untone(rainy ? SKY.rainHor : SKY.hor);
    TONE.uLitCol.value.set(...((rainy ? [1.15, 1.12, 1.1] : [1.6, 1.44, 1.2]) as [number, number, number]));
    this.sun.position.copy(c.look).addScaledVector(SUN_DIR, 60); this.sun.target.position.copy(c.look);
    if (sh === 2) this.sun.target.position.set(0, 3, -22), this.sun.position.copy(this.sun.target.position).addScaledVector(SUN_DIR, 60);
    if (sh === 1 || sh === 4) this.sun.target.position.set(-3, 0, 3), this.sun.position.set(-3, 0, 3).addScaledVector(SUN_DIR, 60);
    if (sh === 3) { const z = s3z(f); this.sun.target.position.set(riverX(z + 4), 0, z + 4); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN_DIR, 60); }
    this.sunDisc.position.copy(cam.position).addScaledVector(SUN_DIR, 600); this.face(this.sunDisc, cam);
    const sunGain = sh === 4 ? 3.2 + 1.6 * ease(lin(f, T.sun - 4, T.sun + 20)) : 3.2;
    (this.sunDisc.material as THREE.MeshBasicMaterial).color.setScalar(sunGain);
    this.sunDisc.visible = !rainy;
    this.clouds.visible = rainy;

    // water columns: rolling stepped waves on the sea, flowing stripes on the river, foam at crests and shore
    const Wr = RAMPS.water, Wh = RAMPS.white;
    for (let i = 0; i < this.water.length; i++) {
      const w = this.water[i];
      let top = w.top, col: string;
      if (w.sea) {
        const s = Math.sin(1.25 * w.z - 2.6 * t + 0.5 * Math.sin(0.45 * w.x + 0.3 * t));
        const amp = Math.min(2, 1 + (w.z - 3) * 0.12);
        top += VOX * Math.round(Math.max(0, s) * amp);
        const shore = w.depth < 0.2 && hash(w.x * 3.1 + Math.floor(t * 6), w.z * 2.7) < 0.55;
        col = s > 0.88 || shore ? Wh[3] : w.depth < 0.4 ? Wr[3] : Wr[2];
      } else {
        const ph = Math.sin((w.z - t * 1.9) * 2.1 + 0.8 * Math.sin(w.x * 2.7));
        col = ph > 0.72 ? Wr[4] : Wr[3];
      }
      this.M.makeScale(TV, top - w.floor + 0.02, TV).setPosition(w.x, top, w.z);
      this.wMesh.setMatrixAt(i, this.M); this.wMesh.setColorAt(i, this.C.set(col));
    }
    this.wMesh.instanceMatrix.needsUpdate = true; if (this.wMesh.instanceColor) this.wMesh.instanceColor.needsUpdate = true;

    // rain (S2 only)
    this.rain.visible = rainy;
    if (rainy) for (let i = 0; i < this.rain.count; i++) {
      const x = -7.5 + hash(i, 21) * 15, z = -31 + hash(i, 22) * 14.5;
      const y = 15 - ((t * 10 + hash(i, 23) * 15) % 15);
      this.rain.setMatrixAt(i, this.M.makeTranslation(x, y, z));
    }
    this.rain.instanceMatrix.needsUpdate = true;

    // the kid: S1 watching the waves from behind; S4 watching the mist, turns to us on "salt stays"
    this.kid.visible = sh === 1 || sh === 4;
    if (this.kid.visible) {
      const [kx, kz] = sh === 1 ? [-3.2, 2.5] : [-2.9, 2.7];
      const turn = sh === 4 && f >= T.salt2 - 4;
      const pose: Pose = { facing: turn ? "front" : "back", frame: -1, expr: (turn ? "happy" : "neutral") as Expr };
      const tex = charFrame("salty_kid", KIDLOOK, pose);
      this.kidMat.map = tex; this.kidDepth.map = tex;
      this.kid.position.set(kx, topAt(kx, kz), kz);
      this.kid.rotation.set(0, Math.atan2(cam.position.x - kx, cam.position.z - kz), 0);
    }

    // S2: salt sits glinting in the rock, the rain knocks it loose, it slides down to the stream
    for (let i = 0; i < this.sp2.length; i++) {
      const s = this.sp2[i], p = this.s2pos[i];
      s.mesh.visible = sh === 2 && !!p;
      if (!s.mesh.visible) continue;
      const u = ease(lin(f, p.go, p.go + 40));
      const tx = riverX(R_SRC + 0.6) + (hash(i, 14) - 0.5) * 0.8, tz = R_SRC + 0.6 + hash(i, 15) * 0.8;
      const x = p.x + (tx - p.x) * u, z = p.z + (tz - p.z) * u;
      s.mesh.position.set(x, Math.max(topAt(x, z), riverTop(Math.max(R_SRC, z))) + 0.12, z);
      twinkle(s, t, u > 0 && u < 1 ? 9 : 4); this.face(s.mesh, cam);
    }
    // S3: sparkles ride the river downstream a little slower than the camera
    for (const s of this.sp3) {
      s.mesh.visible = sh === 3;
      if (!s.mesh.visible) continue;
      const z = S3_Z0 + 0.5 + hash(s.seed, 31) * 10 + (f - CUT.s3) / FPS * 2.6;
      const off = (hash(s.seed, 32) - 0.5) * 1.3 * riverHalf(z);
      s.mesh.position.set(riverX(z) + off, riverTop(z) + 0.07 + 0.03 * Math.sin(t * 5 + s.seed), z);
      twinkle(s, t, 6); this.face(s.mesh, cam);
    }
    // S4: sparkles stay in the sea, glinting, while the mist lifts away
    for (const s of this.sp4) {
      s.mesh.visible = sh === 4;
      if (!s.mesh.visible) continue;
      const x = -5.2 + hash(s.seed, 41) * 6.5, z = 3.7 + hash(s.seed, 42) * 9;
      const wv = VOX * Math.round(Math.max(0, Math.sin(1.25 * z - 2.6 * t + 0.5 * Math.sin(0.45 * x + 0.3 * t))) * Math.min(2, 1 + (z - 3) * 0.12));
      s.mesh.position.set(x, wv + 0.08, z);
      twinkle(s, t, 4); this.face(s.mesh, cam);
    }
    for (const m of this.mist) {
      m.mesh.visible = sh === 4;
      if (!m.mesh.visible) continue;
      const life = 2.6 + hash(m.seed, 51) * 1.4, born = (T.sun - 8) / FPS + hash(m.seed, 52) * 2.4 - 0.8;
      const a = ((t - born) % life + life) % life / life;
      const started = t >= born;
      const x = -6.5 + hash(m.seed, 53) * 9 + a * 0.8, z = 4.5 + hash(m.seed, 54) * 16 + a * 2.0;
      m.mesh.position.set(x, 0.1 + a * (1.4 + hash(m.seed, 55) * 1.2), z);
      m.mesh.scale.set(0.45 + a * 0.7, 0.6 + a * 1.1, 1);
      m.mat.opacity = started ? Math.sin(Math.PI * a) * 0.42 : 0;
      this.face(m.mesh, cam);
    }
    return c;
  }
}

const useModels = () => {
  const [m, setM] = React.useState<Record<string, VoxelGrid> | null>(null);
  const [h] = React.useState(() => delayRender("salty models"));
  useEffect(() => { loadVox(MODELS.map((n) => staticFile(`pixel/vox/${n}.json`))).then((x) => { setM(x); continueRender(h); }); }, [h]);
  return m;
};

const Inner: React.FC<{ models: Record<string, VoxelGrid>; mode?: Mode }> = ({ models, mode = "eye" }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new Salty(models, mode), [models, mode]);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.85, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.5),
  }), []);
  useEffect(() => { scene.fog = new THREE.Fog(untone(SKY.hor), 28, 240); return () => { scene.fog = null; }; }, [scene]);
  const cam = camera as THREE.PerspectiveCamera;
  const c = world.update(f, cam);
  (scene.fog as THREE.Fog | null)?.color.copy(untone(shotAt(f) === 2 ? SKY.rainHor : SKY.hor));
  { const fog = scene.fog as THREE.Fog | null; if (fog) { const isoShot = c.fov === ISO_FOV; fog.near = isoShot ? c.focus + 110 : 28; fog.far = isoShot ? c.focus + 490 : 240; } }
  fx.lens.focus = c.focus; fx.lens.cInf = 6;
  return (<>
    <primitive object={world.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  </>);
};

export const SaltyShort: React.FC = () => {
  const models = useModels();
  if (!models) return null;
  return (
    <AbsoluteFill style={{ background: SKY.hor }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 1500 }}>
        <Inner models={models} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

/** isometric A/B version of the same clip (same world, voice, sound, cuts; only the cameras differ) */
export const SaltyIso: React.FC = () => {
  const models = useModels();
  if (!models) return null;
  return (
    <AbsoluteFill style={{ background: SKY.hor }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: ISO_FOV, near: 1, far: 2000 }}>
        <Inner models={models} mode="iso" />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

/** the mixed cut: eye-level + isometric per beat (the skill's camera rule) */
export const SaltyMix: React.FC = () => {
  const models = useModels();
  if (!models) return null;
  return (
    <AbsoluteFill style={{ background: SKY.hor }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 2000 }}>
        <Inner models={models} mode="mix" />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
