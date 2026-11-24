// "Daedalus and Icarus" (a myth + the physics + 1988) - pixel-3d-short (1080x1920). One world, sets far apart:
// CRETE (a limestone cliff over the sea, Daedalus's tower on the edge, King Minos's palace inland, olive and cypress
// groves, Minoan guard ships patrolling), SEA (open Aegean: fishing boats; the feather ring; the 1988 route), SKY (the
// high air above the sea: clouds below, the sun), PERISSA (Santorini, 23 Apr 1988: black sand, white houses).
// Shot A (the user's choice): from far below, Icarus crosses the sun, the bloom eats his outline, the flap FREEZES on
// "softens", wax glows and drips, feathers peel off and fall past the lens. It previews under the hook.
// Violence rule: Icarus is never shown reaching the water (a speck falls out of the glare; cut; feathers on the
// waves). Camera budget: calm 10, compound 6, accents 2 (shot A's dead stop, a small shake on the 1988 splash).
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES } from "./grade";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { spriteMaterial, spriteDepth, SPRITE_K } from "./spriteshade";
import { SPR_W, SPR_H, PX_M, charFrame, puffTex, spriteTex, hash, blinkAt, Look, Pose, Facing } from "./sprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { View, isoView, ISO_FOV, view, applyView, prog, EASE, push, truck, crane, orbit, creep, shake } from "./cams";
import { facingFor, idlePose, keyed, travel, travelPose, waveArm, V2 } from "./motion";
import { tower, palace, workbench, minoanShip, fishBoat, olive, cypress, pedalPlane, propeller, cycHouse } from "./aegean";
import { flyFrame, foldedFrame, gullFrame, featherFrame, dropTex, frostTex, FlyView, WING_W, WING_H, FOLD_W, FOLD_H } from "./wingsprite";
import { Scatter } from "./scatter";
import { Weather, weatherLight, hardShadows, SkyPreset, SkyLight } from "./weather";
import { setWater, WaterSurface } from "./water";
import { W, LE, TOTAL } from "./timing";

export const ICARUS_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "crete" | "roof" | "bench" | "warn" | "jump" | "fishers" | "climb" | "sunA" | "fall" | "ring"
  | "notcloser" | "frost" | "harder" | "skim" | "route" | "beach" | "end";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["crete", at(1)], ["roof", at(2)], ["bench", at(3)], ["warn", at(4)], ["jump", at(5)], ["fishers", at(6)],
  ["climb", at(7)], ["sunA", at(8)], ["fall", at(9)], ["ring", at(10)], ["notcloser", at(11)], ["frost", at(12)],
  ["harder", at(13)], ["skim", at(13, 8)], ["route", at(14)], ["beach", at(15)], ["end", at(16)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// events shared with the sound script (frames)
export const FROZEN = W[0][12] - 1;                  // the hook's frost burst ("frozen")
export const LOOKUP = W[2][10] - 2;                  // Daedalus looks up
export const POINT_LOW = W[4][2] - 2, POINT_HIGH = W[4][11] - 2;
export const LEAP = W[5][1] - 1, FLAP = W[5][4] - 3; // "jump" / "fly"
export const FREEZE = W[8][2] - 1;                   // "softens": the flap stops dead, the melt
export const SPLASH = W[15][5] - 1;                  // "dropped": the 1988 plane meets the sea
export const WAVE = W[15][10];                       // "pilot": he climbs out and waves

// ------------------------------------------------------------------ places
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const add = (c: THREE.Vector3, x: number, y: number, z: number) => v3(c.x + x, c.y + y, c.z + z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

const CRETE = v3(0, 0, 0), SEA = v3(420, 0, 0), SKY = v3(420, 0, -320), PER = v3(-430, 0, 260);
const CLIFF = 14;                                            // the cliff top over the sea (m)
const SHORE = (x: number) => 7.6 + 4 * Math.sin(x * 0.045) + 2 * Math.sin(x * 0.017);   // CRETE: sea for z > SHORE
const TW = v3(0, CLIFF, 5.0);                                // the tower (base centre)
const ROOF = CLIFF + 96 * VOX;                               // the roof floor (top of the plastered slab)
const PAL = v3(-16, 0, -40);                                 // the palace (x, z)
const BENCH = v3(-0.55, ROOF, 3.85);
/** CRETE ground height */
const H = (x: number, z: number) => {
  const s = SHORE(x), dz = z - s;
  const nse = (hash(Math.floor(x * 2) * 0.37 + 1, Math.floor(z * 2) * 0.71) - 0.5) * 0.12;
  if (dz > 0) {                                              // the rock shelf, then the sea floor
    if (dz < 1.3) return 0.35 + nse;
    return Math.max(-7, -0.4 - 0.42 * (dz - 1.3)) + nse;
  }
  let h = CLIFF + 0.06 * Math.min(40, -dz) + 0.9 * Math.sin(x * 0.07 + 1) * Math.sin(z * 0.05) * Math.min(1, -dz / 12);
  const dt = Math.hypot(x - TW.x, z - TW.z);
  if (dt < 7) h = lerp(CLIFF, h, smooth(4, 7, dt));
  const dp = Math.max(Math.abs(x - PAL.x) - 13, Math.abs(z - PAL.z) - 10, 0);
  const hp = CLIFF + 0.06 * Math.min(40, SHORE(PAL.x) - PAL.z) - 0.2;
  if (dp < 6) h = lerp(hp, h, smooth(0, 6, dp));
  return h + nse * 0.5;
};
/** PERISSA ground: black sand beach (z < 0 land), shallows to +z */
const HP = (x: number, z: number) => {
  const nse = (hash(Math.floor(x * 2) * 0.53 + 4, Math.floor(z * 2) * 0.29) - 0.5) * 0.05;
  if (z > 0) return Math.max(-4, -0.25 - 0.09 * z - 0.004 * z * z) + nse;
  return Math.min(3.5, 0.05 - 0.06 * z + Math.max(0, -z - 30) * 0.12) + nse;
};
const PATH = (x: number, z: number) => Math.abs(x - TW.x + (z - TW.z) * 0.35 * Math.sin(z * 0.05)) < 0.8 && z < TW.z - 2 && z > PAL.z + 9;

// ------------------------------------------------------------------ cast
const LOOKS: Record<string, Look> = {
  dae: { skin: "skin", hair: "grey", hairStyle: "short", beard: true, top: "cream", bottom: "cream", dress: true, shoes: "wood", belt: "ochre" },
  ica: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "white", bottom: "skin", shoes: "wood", kid: true, belt: "ochre" },
  fish1: { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "ochre", bottom: "skin", shoes: "wood", beard: true },
  fish2: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "plaster", bottom: "skin", shoes: "wood" },
  fish3: { skin: "skin2", hair: "grey", hairStyle: "bald", top: "brick", bottom: "skin", shoes: "wood", beard: true },
  pilot: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "blue", bottom: "ink", shoes: "white" },
};

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; roll: number; full: boolean };
const makeActor = (root: THREE.Object3D, w: number, h: number, centred = false): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * PX_M, h * PX_M), mat);
  if (!centred) mesh.geometry.translate(0, (h * PX_M) / 2, 0);
  mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false; mesh.frustumCulled = false;
  root.add(mesh);
  return { mesh, mat, dmat, roll: 0, full: centred };
};

// ------------------------------------------------------------------ light presets (a Cretan summer)
const LIGHTS: Record<string, SkyLight> = {
  day: { lit: [1.7, 1.5, 1.15], shade: [0.42, 0.43, 0.58], lift: [0.05, 0.05, 0.06], top: "#4a86d0", hor: "#e6dcc6", fog: ["#d6d8d2", 140, 900], sun: 2.6 },
  high: { lit: [1.75, 1.62, 1.36], shade: [0.46, 0.49, 0.64], lift: [0.06, 0.06, 0.07], top: "#2c5cb0", hor: "#cad8ea", fog: ["#c4d2e4", 500, 2600], sun: 2.8 },
  glare: { lit: [1.95, 1.78, 1.4], shade: [0.5, 0.5, 0.6], lift: [0.08, 0.07, 0.06], top: "#2f62b4", hor: "#f2e6cc", fog: ["#e6dccb", 500, 2600], sun: 3.0 },
  late: { lit: [1.75, 1.3, 0.9], shade: [0.36, 0.33, 0.5], lift: [0.05, 0.04, 0.05], top: "#4c6aa8", hor: "#f0bd84", fog: ["#d8b48c", 160, 1000], sun: 2.4 },
  spring: { lit: [1.68, 1.52, 1.22], shade: [0.42, 0.44, 0.6], lift: [0.05, 0.05, 0.06], top: "#4d8ad4", hor: "#e0e2da", fog: ["#d2d8da", 140, 900], sun: 2.6 },
};
const SUN = v3(-0.55, 0.7, 0.45).normalize();               // afternoon, from the south-west
const SUN_HI = v3(0.18, 0.94, -0.28).normalize();          // shot A: high, nearly overhead
const SUN_MID = v3(0.22, 0.5, -0.84).normalize();          // the "not closer" climb: the sun in frame
const SUN_LATE = v3(0.42, 0.2, 0.88).normalize();          // low, over the sea (+z)
const SUN_END = v3(0.2, 0.06, 0.98).normalize();          // the last shot: the sun just above the sea, in frame

const LENS = [v3(-3.2, 0, 0.2), v3(-1.2, 0, 1.2), v3(0.2, 0, 9.0), v3(9, 0, 8)];

// ------------------------------------------------------------------ the world
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather; surf: WaterSurface;
  sunDisc: THREE.Mesh; sunGlow: THREE.Mesh; sunMat: THREE.MeshBasicMaterial; glowMat: THREE.MeshBasicMaterial;
  A: Actor[] = []; FO: Actor[] = []; FL: Actor[] = []; SM: Actor[] = [];
  flats: THREE.Mesh[] = []; decals: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  hdr: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  puffs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  ships: THREE.Object3D[] = []; boats: THREE.Object3D[] = []; plane: THREE.Object3D; prop: THREE.Object3D; wreck: THREE.Object3D; escort: THREE.Object3D;
  private na = 0; private nfo = 0; private nfl = 0; private nsm = 0; private nflat = 0; private nd = 0; private nh = 0; private np = 0;
  private skyP: SkyPreset | null = "fair"; private sunDir = SUN; private Lcur: SkyLight = LIGHTS.day;
  cInf = 7; bloomK = 0.85; sunK = 1;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    // the sun: a stepped pixel disc + a stepped glow, HDR (bloom does the rest)
    const disc = spriteTex("sun|disc", 32, 32, (p) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 15.5, y - 15.5); if (d < 15) p.set(x, y, d < 11 ? "#ffffff" : d < 13.5 ? "#fff4d8" : "#ffe6b0"); } });
    const glow = spriteTex("sun|glow", 32, 32, (p) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 15.5, y - 15.5); if (d < 16) p.set(x, y, d < 7 ? "#ffffff" : d < 10 ? "#d0d0d0" : d < 13 ? "#8a8a8a" : "#444444"); } });
    this.sunMat = new THREE.MeshBasicMaterial({ map: disc, transparent: true, alphaTest: 0.5, fog: false, depthWrite: false, color: new THREE.Color(5, 4.6, 3.8), toneMapped: false });
    this.glowMat = new THREE.MeshBasicMaterial({ map: glow, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0.5, 0.42, 0.3), toneMapped: false });
    this.sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.sunMat); this.sunDisc.renderOrder = -7; this.sunDisc.frustumCulled = false; R.add(this.sunDisc);
    this.sunGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.glowMat); this.sunGlow.renderOrder = -6; this.sunGlow.frustumCulled = false; R.add(this.sunGlow);

    const place = (g: VoxelGrid, p: THREE.Vector3, ry = 0, s = 1, seed = 3) => { const o = g.object(this.vmat, seed); o.position.copy(p); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o; };
    const LI = RAMPS.lime, SC = RAMPS.scrub, SA = RAMPS.sand, OL = RAMPS.olive, EA = RAMPS.earth, BA = RAMPS.basalt, ST = RAMPS.stone;
    /** a heightfield as voxel columns (filled down to the lowest neighbour, so cliffs get faces) */
    const terrain = (Hf: (x: number, z: number) => number, col: (x: number, z: number, h: number, y: number, top: boolean) => string, x0: number, x1: number, z0: number, z1: number, cell: number, y0: number, y1: number, skip?: (x: number, z: number) => boolean, seed = 3) => {
      const nx = Math.round((x1 - x0) / cell), nz = Math.round((z1 - z0) / cell), ny = Math.round((y1 - y0) / cell);
      const hy = new Int16Array(nx * nz);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) hy[i * nz + k] = Math.max(0, Math.min(ny - 1, Math.floor((Hf(x0 + (i + 0.5) * cell, z0 + (k + 0.5) * cell) - y0) / cell)));
      const g = new VoxelGrid(nx, ny, nz);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const x = x0 + (i + 0.5) * cell, z = z0 + (k + 0.5) * cell;
        if (skip && skip(x, z)) continue;
        const t = hy[i * nz + k];
        let lo = t;
        for (const [a, b] of [[i - 1, k], [i + 1, k], [i, k - 1], [i, k + 1]]) if (a >= 0 && b >= 0 && a < nx && b < nz) lo = Math.min(lo, hy[a * nz + b]);
        const h = y0 + (t + 1) * cell;
        for (let y = Math.max(0, Math.min(lo, t - 2)); y <= t; y++) g.set(i, y, k, col(x, z, h, y0 + (y + 1) * cell, y === t));
      }
      place(g, v3((x0 + x1) / 2, y0, (z0 + z1) / 2), 0, cell / VOX, seed);
    };
    const nz2 = (x: number, z: number, c: number, s = 1) => hash(Math.floor(x / c) * 0.61 + s, Math.floor(z / c) * 0.43);
    const creteCol = (x: number, z: number, h: number, y: number, top: boolean) => {
      const n = nz2(x, z, 0.36, 3), m = nz2(x, z, 1.4, 7);
      if (!top) { const band = Math.floor(y / 0.72 + 0.4 * Math.sin(x * 0.3)), m2 = nz2(x + y, z, 2.2, 5); return band % 4 === 0 ? LI[2] : m2 < 0.3 ? LI[4] : LI[3]; }   // limestone strata in the cliff
      if (h < -0.25) return n < 0.4 ? SA[3] : n < 0.7 ? LI[4] : n < 0.88 ? SA[2] : LI[3];   // sea bed: sand, pale stone, seagrass
      if (h < 1.2) return n < 0.4 ? LI[3] : n < 0.75 ? LI[2] : ST[3];                                     // the rock shelf
      if (PATH(x, z)) return n < 0.6 ? EA[3] : SC[3];
      if (m < 0.06) return n < 0.5 ? LI[4] : LI[3];                                                        // limestone outcrops
      return n < 0.35 ? SC[1] : n < 0.75 ? SC[2] : n < 0.9 ? EA[2] : OL[2];
    };
    // CRETE: fine near the tower, coarse beyond
    // the fine patch's edges sit exactly on coarse cell edges (-84 + 0.36 k): a mismatch left an 8 cm crack (a visible line)
    const FX0 = -84 + 0.36 * 172, FX1 = -84 + 0.36 * 294, FZ0 = -84 + 0.36 * 205, FZ1 = -84 + 0.36 * 278;
    terrain(H, creteCol, FX0, FX1, FZ0, FZ1, 0.18, -8, 20, undefined, 3);
    terrain(H, creteCol, -84, 84, -84, 48, 0.36, -8, 22, (x, z) => x > FX0 && x < FX1 && z > FZ0 && z < FZ1, 4);
    // PERISSA: black sand + shallows, coarse hills behind
    const perCol = (x: number, z: number, h: number, _y: number, top: boolean) => {
      const n = nz2(x, z, 0.36, 9);
      if (!top) return BA[2];
      if (h < -0.15) return n < 0.85 ? BA[3] : BA[2];
      if (z < -34) return n < 0.5 ? SC[1] : LI[2];
      return n < 0.4 ? BA[2] : n < 0.8 ? BA[3] : BA[1];
    };
    terrain((x, z) => HP(x - PER.x, z - PER.z), perCol, PER.x - 40, PER.x + 40, PER.z - 50, PER.z + 30, 0.18, -5, 5, undefined, 5);
    // the sea bed everywhere else (deep), and one water surface over the whole world
    {
      const t = spriteTex("t|bed", 16, 16, (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, hash(x * 0.9 + 2, y * 0.7) < 0.6 ? SA[2] : LI[3]); }, true);
      t.repeat.set(4000 / 1.44, 4000 / 1.44);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), twoTone(new THREE.MeshLambertMaterial({ map: t })));
      m.rotation.x = -Math.PI / 2; m.position.set(0, -12, 0); R.add(m);
    }
    this.surf = new WaterSurface(R, 4000, 4000, v3(0, 0, 0));
    // CRETE buildings, trees, ships
    place(tower(), TW, 0, 1, 10);
    place(palace(), v3(PAL.x, H(PAL.x, PAL.z) - 0.1, PAL.z), 0, 2, 11);
    place(workbench(), BENCH, 0, 0.5, 12);
    const olives = [1, 2, 3, 4, 5].map((s) => olive(s).geometry(0.035, s));
    const cyps = [6, 7, 8].map((s) => cypress(s).geometry(0.035, s));
    const tree = (geo: THREE.BufferGeometry, x: number, z: number, s = 2, ry = 0) => { const m = new THREE.Mesh(geo, this.vmat); m.castShadow = m.receiveShadow = true; m.position.set(x, H(x, z) - 0.1, z); m.scale.setScalar(s); m.rotation.y = ry; R.add(m); return m; };
    for (let i = 0; i < 150; i++) {
      const x = -70 + hash(i, 1) * 140, z = -75 + hash(i, 2) * 70;
      if (z > SHORE(x) - 5) continue;
      if (Math.abs(x - PAL.x) < 17 && Math.abs(z - PAL.z) < 14) continue;
      if (Math.hypot(x - TW.x, z - TW.z) < 9 || PATH(x, z) || Math.abs(x - TW.x) < 2.5 && z < TW.z && z > PAL.z) continue;
      const grove = hash(Math.floor(x / 14), Math.floor(z / 14) + 7) < 0.55;
      if (!grove && hash(i, 4) < 0.6) continue;
      tree(olives[i % 5], x, z, 2, hash(i, 5) * 6);
    }
    for (let i = 0; i < 26; i++) { const x = PAL.x - 22 + hash(i, 8) * 44, z = PAL.z + (hash(i, 9) < 0.5 ? -14 : 13) + hash(i, 10) * 4; tree(cyps[i % 3], x, z, 2); }
    [[-6, 0], [-7.5, -2], [5.5, -1], [6.5, 1.5]].forEach(([x, z], i) => tree(cyps[i % 3], x, z, 2));
    const scat = new Scatter(R, this.vmat);
    scat.fill({ center: v3(0, 0, -25), size: [150, 90] }, "dry", { seed: 5, density: 0.7, lenses: LENS, y: (x, z) => H(x, z),
      where: (x, z) => z < SHORE(x) - 1.5 && Math.hypot(x - TW.x, z - TW.z) > 4 && !PATH(x, z) && !(Math.abs(x - PAL.x) < 15 && Math.abs(z - PAL.z) < 12) });
    for (let i = 0; i < 3; i++) { const s = place(minoanShip(), v3(0, -0.55, 40), 0, 2, 20 + i); this.ships.push(s); }
    // SEA: fishing boats
    for (let i = 0; i < 3; i++) { const b = place(fishBoat(i + 1), add(SEA, 0, -0.32, 0), 0, 1, 30 + i); this.boats.push(b); }
    this.escort = place(fishBoat(2), add(SEA, 0, -0.32, 0), 0, 1.4, 34);
    // 1988: the plane (flying / ditching) and its propeller; the wreck afterwards in the shallows
    this.plane = place(pedalPlane(), v3(0, 0, 0), 0, 1, 40);
    // the propeller spins about its HUB: the voxel object's origin is the base centre, so drop the mesh by the hub height;
    // the hub sits on the pod's nose (grid z 72 of 100, centred: (72 - 50) * VOX), at the pod's mid height
    this.prop = propeller().object(this.vmat, 41); this.prop.children.forEach((c) => (c.position.y = -(19 + 0.5) * VOX));
    this.plane.add(this.prop); this.prop.position.set(0, 6.5 * VOX, (72 - 50) * VOX + 0.12);
    this.wreck = place(pedalPlane(), add(PER, 0, -2.28, 11), Math.PI + 0.7, 1, 42); this.wreck.rotation.z = 0.03;
    // PERISSA: white houses behind the beach, a church dome or two
    for (let i = 0; i < 14; i++) { const x = -30 + i * 4.6 + hash(i, 3) * 2, z = -16 - hash(i, 4) * 10; place(cycHouse(i + 2), add(PER, x, HP(x, z) - 0.05, z), (hash(i, 5) - 0.5) * 0.3, 2, 50 + i); }
    for (let i = 0; i < 6; i++) { const x = -34 + i * 13, z = -12; tree(cyps[i % 3], PER.x + x, PER.z + z, 1.6); }

    for (let i = 0; i < 14; i++) this.A.push(makeActor(R, SPR_W, SPR_H));
    for (let i = 0; i < 4; i++) this.FO.push(makeActor(R, FOLD_W, FOLD_H));
    for (let i = 0; i < 4; i++) this.FL.push(makeActor(R, WING_W, WING_H, true));
    for (let i = 0; i < 40; i++) this.SM.push(makeActor(R, 16, 10, true));
    for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(8 * PX_M, 8 * PX_M), spriteMaterial(null)); m.rotation.x = -Math.PI / 2; m.visible = false; m.receiveShadow = true; R.add(m); this.flats.push(m); }
    for (let i = 0; i < 4; i++) { const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, fog: false }); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WING_W * PX_M, WING_H * PX_M), mat); mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 6; mesh.visible = false; R.add(mesh); this.decals.push({ mesh, mat }); }
    for (let i = 0; i < 40; i++) { const mat = new THREE.MeshBasicMaterial({ map: dropTex(), transparent: true, alphaTest: 0.5, color: new THREE.Color(3.2, 2.3, 1.1), toneMapped: false, fog: false }); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3 * PX_M, 4 * PX_M), mat); mesh.visible = false; R.add(mesh); this.hdr.push({ mesh, mat }); }
    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(0.95, 0.97, 1.0) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.puffs.push({ mesh, mat });
    }
    this.weather = new Weather(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 400;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    R.add(this.sun, this.sun.target);
  }

  setLight(name: string, sky: SkyPreset | null, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN, shadowR = 16, mix?: [string, number]) {
    let L = LIGHTS[name];
    if (mix) {                                                  // blend toward a second preset (the climb into the glare)
      const B = LIGHTS[mix[0]], k = mix[1], m3 = (a: number[], b: number[]) => a.map((x, i) => lerp(x, b[i], k)) as [number, number, number];
      const mc = (a: string, b: string) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
      L = { lit: m3(L.lit, B.lit), shade: m3(L.shade, B.shade), lift: m3(L.lift, B.lift), top: mc(L.top, B.top), hor: mc(L.hor, B.hor), fog: [mc(L.fog[0], B.fog[0]), lerp(L.fog[1], B.fog[1], k), lerp(L.fog[2], B.fog[2], k)], sun: lerp(L.sun, B.sun, k) };
    }
    if (sky) L = weatherLight(L, sky);
    this.Lcur = L; this.skyP = sky; this.sunDir = sunDir;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = 1.0;
    CHAR.uCharTint.value.set(1.0, 0.95, 0.88); CHAR.uCharShade.value = 0.8; SPRITE_K.uSpriteGain.value = 1;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun; this.sun.castShadow = sky ? hardShadows(sky) : true;
    this.sun.target.position.copy(sunAt); this.sun.position.copy(sunAt).addScaledVector(sunDir, 150);
    const sc = this.sun.shadow.camera; if (sc.right !== shadowR) { sc.left = -shadowR; sc.right = shadowR; sc.top = shadowR; sc.bottom = -shadowR; sc.updateProjectionMatrix(); }
  }

  person(look: string, pos: THREE.Vector3, v: View, t: number, o: { heading?: V2; pose?: Partial<Pose>; seed?: number; facing?: Facing; mirror?: boolean; idle?: boolean; roll?: number; wings?: boolean } = {}) {
    const pool = o.wings ? this.FO : this.A, n = o.wings ? this.nfo++ : this.na++;
    if (n >= pool.length) return;
    const a = pool[n], seed = o.seed ?? 3;
    const fd = o.facing ? { facing: o.facing, mirror: !!o.mirror } : facingFor(o.heading ?? [0, 1], pos, v);
    const P: Pose = { facing: fd.facing, mirror: fd.mirror, frame: -1, steps: 8, ...(o.idle !== false ? idlePose(seed, t) : { blink: blinkAt(seed, t) }), ...o.pose };
    const tx = o.wings ? foldedFrame(look, LOOKS[look], P) : charFrame(look, LOOKS[look], P);
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = o.roll ?? 0;
  }
  /** a winged flyer centred at pos, moving along vel; the drawing follows the lens (below / level / side) */
  flyer(look: string, pos: THREE.Vector3, vel: THREE.Vector3, cam: View, t: number, o: { glide?: boolean; frame?: number; molt?: number; frost?: number; soft?: number; roll?: number; view?: FlyView; back?: boolean; rate?: number; mirror?: boolean } = {}) {
    if (this.nfl >= this.FL.length) return;
    const a = this.FL[this.nfl++];
    const toCam = cam.pos.clone().sub(pos).normalize(), f = cam.look.clone().sub(cam.pos).normalize();
    const right = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
    const vh = new THREE.Vector3(vel.x, 0, vel.z).normalize(), th = new THREE.Vector3(toCam.x, 0, toCam.z).normalize();
    let view: FlyView = o.view ?? "side", back = o.back ?? false;
    if (!o.view) {
      if (Math.abs(toCam.y) > 0.72) { view = "below"; back = toCam.y > 0; }
      else if (Math.abs(vh.dot(th)) > 0.62) { view = "level"; back = vh.dot(th) < 0; }
    }
    let mirror = o.mirror ?? vel.dot(right) < 0;
    let roll = o.roll ?? 0;
    if (view === "below" && o.roll === undefined) {
      const up = new THREE.Vector3().crossVectors(right, f).normalize();
      roll = Math.atan2(vel.dot(up), vel.dot(right)); mirror = false;
    }
    const frame = o.frame ?? Math.floor(t * (o.rate ?? 12));
    const tx = flyFrame(look, LOOKS[look], { view, frame, glide: o.glide, molt: o.molt, frost: o.frost, soft: o.soft, back, mirror: view === "level" ? false : mirror }, look === "ica" ? 3 : 7);
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = roll;
  }
  /** a small centred billboard (gull 16 x 10, feather 8 x 8, frost burst 16 x 16) */
  small(tex: THREE.Texture, pos: THREE.Vector3, w: number, h: number, roll = 0) {
    if (this.nsm >= this.SM.length) return;
    const a = this.SM[this.nsm++];
    a.mesh.geometry.dispose(); a.mesh.geometry = new THREE.PlaneGeometry(w * PX_M, h * PX_M);
    a.mat.map = tex; a.dmat.map = tex; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = roll;
  }
  /** a feather lying on the water */
  flat(pos: THREE.Vector3, frame: number, yaw: number) {
    if (this.nflat >= this.flats.length) return;
    const m = this.flats[this.nflat++], mat = m.material as THREE.MeshLambertMaterial;
    mat.map = featherFrame(frame); mat.needsUpdate = false; m.visible = true; m.position.copy(pos); m.rotation.set(-Math.PI / 2, 0, yaw);
  }
  /** a flyer's shadow on the water (iso shots) */
  decal(look: string, pos: THREE.Vector3, vel: THREE.Vector3, t: number, op = 0.28) {
    if (this.nd >= this.decals.length) return;
    const d = this.decals[this.nd++];
    d.mat.map = flyFrame(look, LOOKS[look], { view: "below", frame: Math.floor(t * 12) }, look === "ica" ? 3 : 7); d.mat.opacity = op;
    d.mesh.visible = true; d.mesh.position.set(pos.x, 0.03, pos.z); d.mesh.rotation.set(-Math.PI / 2, 0, -Math.atan2(vel.z, vel.x));
  }
  drop(pos: THREE.Vector3) { if (this.nh >= this.hdr.length) return; const d = this.hdr[this.nh++]; d.mesh.visible = true; d.mesh.position.copy(pos); }
  puff(pos: THREE.Vector3, size: number, op: number) {
    if (this.np >= this.puffs.length) return;
    const d = this.puffs[this.np++]; d.mesh.visible = true; d.mesh.position.copy(pos); d.mesh.scale.setScalar(size); d.mat.opacity = op;
  }
  gulls(c: THREE.Vector3, t: number, n = 5, r = 9) {
    for (let i = 0; i < n; i++) {
      const ph = t * (0.35 + 0.08 * i) * (i % 2 ? 1 : -1) + i * 1.7, rr = r * (0.6 + 0.4 * hash(i, 3));
      this.small(gullFrame(Math.floor(t * 8 + i), Math.cos(ph) * (i % 2 ? 1 : -1) < 0), add(c, Math.cos(ph) * rr, 2 * Math.sin(t * 0.7 + i) + i * 0.8, Math.sin(ph) * rr * 0.6), 16, 10);
    }
  }
  /** Minoan guard ships rowing slow circles off the cliff */
  patrol(t: number) {
    this.ships.forEach((s, i) => {
      const ph = t * 0.012 + i * 2.1, rx = 30 + i * 8, c = v3(-6 + i * 10, -0.55, 75 + i * 12);
      s.position.set(c.x + Math.cos(ph) * rx, c.y + 0.05 * Math.sin(t * 0.8 + i), c.z + Math.sin(ph) * rx * 0.45);
      s.rotation.y = -Math.atan2(Math.cos(ph) * rx * 0.45, -Math.sin(ph) * rx);
    });
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = prog(f, a, b), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of [...this.A, ...this.FO, ...this.FL, ...this.SM]) ac.mesh.visible = false;
    for (const d of [...this.puffs, ...this.hdr, ...this.decals]) d.mesh.visible = false;
    for (const m of this.flats) m.visible = false;
    this.na = this.nfo = this.nfl = this.nsm = this.nflat = this.nd = this.nh = this.np = 0;
    this.cInf = 7; this.bloomK = 0.85; this.sunK = 1;
    this.plane.visible = false; this.wreck.visible = false; this.escort.visible = false;
    this.patrol(t);
    this.boats.forEach((bt, i) => { bt.position.set(SEA.x - 4 + i * 5.5, -0.32 + 0.04 * Math.sin(t * 1.3 + i), SEA.z - 3 + i * 3.2 + (i === 1 ? -4 : 0)); bt.rotation.y = 0.4 + i * 0.9; bt.rotation.z = 0.03 * Math.sin(t * 1.1 + i); });
    let v: View;
    const roofP = (x: number, z: number) => v3(TW.x + x, ROOF, TW.z + z);
    /** shot A: Icarus crossing the sun, seen from far below. tc = when he is dead in front of the disc */
    const shotA = (tc: number, o: { freeze?: number; frost?: (tt: number) => number; push?: number; dist?: number }) => {
      const I0 = add(SKY, 0, 1000, 0), dist = o.dist ?? 15, f0 = o.freeze ?? 1e9;
      const fw = SUN_HI.clone(), rightC = new THREE.Vector3().crossVectors(fw, v3(0, 1, 0)).normalize(), upC = new THREE.Vector3().crossVectors(rightC, fw).normalize();
      const tt = Math.min(t, f0 / FPS + 0.0001);                            // after the freeze he hangs, then starts to drop
      const I = I0.clone().addScaledVector(upC, (tt - tc) * 2.4).addScaledVector(rightC, -0.5);
      if (t > f0 / FPS) I.addScaledVector(fw, -0.5 * 1.6 * Math.pow(t - f0 / FPS, 2));
      const camPos = I0.clone().addScaledVector(fw, -dist);
      const vv = push(view(camPos, I0.clone().addScaledVector(fw, 6), 44), u, o.push ?? 2.5, EASE.out);
      this.setLight("glare", null, scene, I, SUN_HI, 12);
      SPRITE_K.uSpriteGain.value = 0.45; this.bloomK = 1.5; this.cInf = 3; this.sunK = 1.6;
      const frozen = f >= f0, soft = frozen ? clamp01((f - f0) / 18) : 0;
      this.flyer("ica", I, upC.clone(), vv, t, { view: "below", roll: Math.PI / 2, mirror: false, frame: frozen ? 2 : undefined, frost: o.frost ? o.frost(t) : 0, soft, molt: frozen ? clamp01((f - f0 - 6) / 60) * 0.75 : 0 });
      if (frozen) {                                                          // wax drops + loose feathers fall toward the lens
        for (let i = 0; i < 18; i++) {
          const q = (t - f0 / FPS) - i * 0.1; if (q < 0) continue;
          const sx = (hash(i, 4) - 0.5) * 3.6, sy = (hash(i, 5) - 0.5) * 1.2;
          const p = I.clone().addScaledVector(rightC, sx * (1 + q * 0.3)).addScaledVector(upC, sy - q * 0.6).addScaledVector(fw, -q * (4 + 4 * hash(i, 6)) - 0.5 * q * q * 1.5);
          if (p.distanceTo(vv.pos) < 1.2) continue;
          if (i % 2) { this.drop(p); this.hdr[this.nh - 1].mesh.scale.setScalar(2); }
          else this.small(featherFrame(Math.floor(t * 8 + i)), p, 8, 8, q * 3 * (hash(i, 7) - 0.5));
        }
      }
      return vv;
    };

    switch (id) {
      case "hook": {                                                          // shot A preview: across the sun; frost on "frozen"
        v = shotA((W[0][7] - 2) / FPS, { frost: (tt) => clamp01((tt * FPS - FROZEN) / 14), push: 2.5, dist: 16 });
        if (f >= FROZEN) {                                                     // the frost burst along the wings
          const I = this.FL[0].mesh.position, right = new THREE.Vector3().crossVectors(SUN_HI, v3(0, 1, 0)).normalize();
          for (let i = 0; i < 8; i++) this.small(frostTex(Math.min(2, Math.floor((f - FROZEN) / 3) + (i % 2))), I.clone().addScaledVector(right, (i - 3.5) * 0.55).addScaledVector(SUN_HI, -0.3), 16, 16);
          v = shake(v, t, FROZEN / FPS, { amp: 0.06, dur: 0.3 });
        }
        break;
      }
      case "crete": {                                                         // iso: the island, the tower on the cliff, the palace, the guard ships
        const ang = (-18 + 26 * EASE.inOut(u)) * Math.PI / 180;
        v = isoView(v3(-6, CLIFF, -8), 64, [Math.sin(ang) - 0.25, 0.95, Math.cos(ang)]);
        this.setLight("day", "fair", scene, v3(-6, CLIFF, -8), SUN, 48);
        this.person("dae", roofP(0.4, 1.2), v, t, { heading: [0, 1], seed: 1, wings: false });
        this.person("ica", roofP(-0.6, 0.9), v, t, { heading: [0.3, 1], seed: 2 });
        this.gulls(add(TW, 3, ROOF - CLIFF + 6, 8), t, 3, 8);
        break;
      }
      case "roof": {                                                          // Daedalus at the parapet, the sea and a guard ship; he looks up
        const D = roofP(0.6, 1.4), lu = LOOKUP / FPS;
        const base = view(add(D, 5.2, 2.0, -7.6), add(D, 0, 1.25, 0.9), 42);
        const pv = push(base, prog(f, a, LOOKUP), 1.0, EASE.out);
        const tilt = smooth(lu, lu + 0.9, t);
        v = { ...pv, look: pv.look.clone().add(v3(0, 5.5 * tilt, 2.5 * tilt)) };
        this.setLight("day", "fair", scene, D, SUN, 12);
        const turnT = (W[2][8] - 4) / FPS;                                     // "So": he turns from the sea toward us
        const heading: V2 = t < turnT ? [0.1, 1] : t < turnT + 0.25 ? [0.9, 0.2] : [0.55, -0.8];
        this.person("dae", D, v, t, { heading, seed: 1, pose: t > lu ? { crouch: -1, expr: "neutral", gaze: 0 } : {} });
        this.gulls(add(D, 0.5, 5.2, 3.5), t, 5, 3.2);
        break;
      }
      case "bench": {                                                         // the feathers, smallest to largest; Icarus pokes the wax
        const base = view(add(BENCH, 0.5, 2.6, 6.2), add(BENCH, 0.3, 0.7, 0), 42);
        v = truck(base, u, -1.1, EASE.inOut, true);
        this.setLight("day", "fair", scene, BENCH, SUN, 8);
        const press = Math.floor(t * 1.6) % 2 === 0;
        this.person("dae", add(BENCH, -0.2, 0, -0.75), v, t, { heading: [0, 1], seed: 1, pose: { arm: press ? "hold" : "mid", crouch: press ? 1 : 0, expr: "neutral" } });
        const poke = Math.floor(t * 2.4) % 3 === 0;
        this.person("ica", add(BENCH, 1.2, 0, 0.35), v, t, { heading: [-1, 0], seed: 2, pose: { arm: poke ? "point" : "mid", expr: "happy" } });
        this.cInf = 10;
        break;
      }
      case "warn": {                                                          // kneeling to his height: not too low (points down), not too high (up)
        const c = roofP(1.0, 1.2);
        v = orbit({ center: c, r: 7.5, h: 1.7, a0: 150, a1: 128, u, lookY: 0.6, fov: 40 });
        this.setLight("day", "fair", scene, c, SUN, 10);
        const pl = POINT_LOW / FPS, ph = POINT_HIGH / FPS;
        const arm: Pose["arm"] = t < pl - 0.2 ? "down" : t < ph - 0.25 ? "point" : t < ph ? "mid" : "up";
        this.person("dae", add(c, -0.45, 0, 0), v, t, { heading: [1, 0.15], seed: 1, wings: true, pose: { crouch: 3, arm, expr: "sad", nod: t > pl - 0.2 && t < ph - 0.25 ? 1 : 0 } });
        this.person("ica", add(c, 0.45, 0, 0.05), v, t, { heading: [-1, 0.1], seed: 2, wings: true, pose: { nod: t > pl && t < pl + 0.4 ? 1 : 0, gaze: t > ph ? 0 : 0 } });
        this.cInf = 9;
        break;
      }
      case "jump": {                                                          // they run through the gap and leap; the air takes them
        const lp = LEAP / FPS, fl = FLAP / FPS;
        const run = (who: string, x0: number, delay: number, seed: number) => {
          const tJ = lp + delay, edge = v3(TW.x + x0, ROOF, TW.z + 1.85);
          if (t < tJ) { this.person(who, edge, v, t, { heading: [0, 1], seed, wings: true, pose: { crouch: t > tJ - 0.3 ? 2 : 1, expr: "neutral" } }); return; }
          const q = t - tJ, fq = fl - lp;
          const dip = -3.2 * smooth(0, 1.1, q) * (1 - smooth(fq, fq + 1.4, q)), climb = 3.2 * Math.max(0, q - fq);
          const pos = v3(edge.x + q * 1.6, ROOF + 0.95 + dip + climb, edge.z + 0.5 + q * 6.0);
          this.flyer(who, pos, v3(0.26, 0.15, 1), v, t, { glide: q < fq + 0.05, frame: Math.floor(t * 11) + seed, view: "side" });
        };
        const pairAt = (tt: number) => {                                    // where the pair is (for the camera)
          const q = Math.max(0, tt - lp), fq = fl - lp;
          const dip = -3.2 * smooth(0, 1.1, q) * (1 - smooth(fq, fq + 1.4, q)), climb = 3.2 * Math.max(0, q - fq);
          return v3(TW.x + q * 1.6, ROOF + 0.95 + dip + climb, TW.z + 1.85 + (q > 0 ? 0.5 : 0) + q * 6.0);
        };
        const P = pairAt(t - 0.3), lens = add(TW, 10.5 + 1.5 * u, ROOF - CLIFF + 1.2 + 3.5 * EASE.inOut(u), 3.0 + 7.5 * EASE.inOut(u));
        v = view(lens, add(P, 0, 0.4, 0), 44);
        this.setLight("day", "fair", scene, add(TW, 0, ROOF - CLIFF, 8), SUN, 18);
        run("ica", 0.5, 0.25, 2); run("dae", -0.5, 0, 1);
        this.gulls(add(TW, 4, ROOF - CLIFF + 8, 14), t, 3, 10);
        break;
      }
      case "fishers": {                                                       // iso over the boats: two winged shadows; a fisherman points up
        const c = add(SEA, 0.5, 0, 0.5);
        v = isoView(c, 22, [0.45, 0.95, 0.75]);
        v = { ...v, pos: v.pos.clone().add(v3(-1.2 * u, 0, 0)), look: v.look.clone().add(v3(-1.2 * u, 0, 0)) };
        this.setLight("day", "fair", scene, c, SUN, 14);
        const pts = this.boats.map((bt) => bt.position);
        this.person("fish1", v3(pts[0].x + 0.4, -0.2, pts[0].z), v, t, { heading: [0.5, 1], seed: 4, pose: { sit: true, arm: t > (W[6][2]) / FPS ? "up" : "down", expr: t > W[6][7] / FPS ? "shock" : "neutral" } });
        this.person("fish2", v3(pts[1].x - 0.5, -0.2, pts[1].z + 0.2), v, t, { heading: [-0.4, 1], seed: 5, pose: { sit: true } });
        this.person("fish3", v3(pts[2].x, -0.2, pts[2].z), v, t, { heading: [0.2, 1], seed: 6, pose: { sit: true, arm: t > W[6][5] / FPS ? "up" : "mid" } });
        const dir = v3(-0.51, 0, -0.86), fly = (who: string, d: number) => { const p = add(c, 3.2 - d * 1.6 + dir.x * tl * 4.2, 7 + d * 0.2, 5.5 - d * 0.6 + dir.z * tl * 4.2); this.flyer(who, p, dir, v, t + d, { view: "below", back: true, rate: 10 }); this.decal(who, add(p, -SUN.x * p.y / SUN.y, 0, -SUN.z * p.y / SUN.y), dir, t + d); };
        fly("dae", 0); fly("ica", 2.2);
        break;
      }
      case "climb": {                                                         // long lens from Daedalus: Icarus climbs into the glare
        const D = add(SKY, tl * 6, 180, 0), q = EASE.inOut(u);
        const I = add(D, 1.2 + 4 * q, 1.5 + 30 * q * q, -2 - 3 * q);
        const camP = add(D, 0.3, -1.6, 9.5);
        v = view(camP, D.clone().lerp(I, 0.28).add(v3(0, 1.2, 0)), 50); v.focus = camP.distanceTo(I);
        this.setLight("high", "fair", scene, D, SUN_MID, 20, ["glare", smooth(0.2, 1, u)]);
        this.bloomK = 0.85 + 0.5 * u;
        this.flyer("dae", D, v3(1, 0, 0), v, t, { frame: Math.floor(t * 10) + 2 });
        this.flyer("ica", I, v3(0.5, 0.8, -0.2), v, t, { rate: 13 });
        this.cInf = 9;
        break;
      }
      case "sunA": {                                                          // SHOT A: across the sun; the flap freezes on "softens"; the melt
        v = shotA((FREEZE - 4) / FPS, { freeze: FREEZE, push: 2.5, dist: 15 });
        break;
      }
      case "fall": {                                                          // Daedalus's long lens up into the glare: a speck falls out of it
        const D = add(SKY, 0, 700, 0), I0 = D.clone().addScaledVector(SUN_HI, 125).add(v3(16, -6, 10));
        const q = Math.max(0, tl - 0.4), I = I0.clone().add(v3(1.5 * q, -0.5 * 9.8 * q * q, 0.8 * q));
        const lag = Math.max(0, q - 0.45), Ilag = I0.clone().add(v3(1.5 * lag, -0.5 * 9.8 * lag * lag, 0.8 * lag));
        v = view(D, Ilag.clone().lerp(I, 0.6), 16); v.focus = D.distanceTo(I);
        this.setLight("glare", "clear", scene, I, SUN_HI, 12);
        SPRITE_K.uSpriteGain.value = 0.5; this.bloomK = 1.4; this.cInf = 2;
        this.flyer("ica", I, v3(0.2, -1, 0.1), v, t, { view: "level", frame: 1, molt: 0.85, roll: Math.sin(t * 5) * 0.6 + q * 2.2 });
        for (let i = 0; i < 8; i++) { const qq = q - i * 0.15; if (qq < 0) continue; this.small(featherFrame(Math.floor(t * 6 + i)), I0.clone().add(v3(hash(i, 2) * 6 - 3, -2 * qq - hash(i, 3) * 3, hash(i, 4) * 4 - 2)), 8, 8); }
        break;
      }
      case "ring": {                                                          // iso: a ring of feathers on the waves; Daedalus circles
        const c = add(SEA, 30, 0, 30);
        v = isoView(c, 15 + 2.5 * EASE.inOut(u), [-0.5, 0.95, 0.85]);
        this.setLight("late", null, scene, c, SUN_LATE, 12);
        for (let i = 0; i < 22; i++) {
          const an = (i / 22) * Math.PI * 2 + hash(i, 1) * 0.3, r = 1.6 + hash(i, 2) * 1.6 + 0.04 * t;
          this.flat(add(c, Math.cos(an) * r + 0.1 * Math.sin(t * 0.6 + i), 0.02 + 0.015 * Math.sin(t * 1.2 + i), Math.sin(an) * r), i % 4, an + hash(i, 3));
        }
        const ph = tl * 0.6, pD = add(c, -0.8 + Math.cos(ph) * 1.7, 2.6, 0.6 + Math.sin(ph) * 1.3), vel = v3(-Math.sin(ph), 0, Math.cos(ph));
        this.flyer("dae", pD, vel, v, t, { view: "below", back: true, rate: 7 });
        this.decal("dae", add(pD, -1.2, 0, -2.0), vel, t, 0.24);
        break;
      }
      case "notcloser": {                                                     // he rises through the clouds; the sun never grows
        const alt = lerp(430, 920, EASE.inOut(u)), I = add(SKY, -60 + tl * 3, alt, 80);
        const camP = I.clone().addScaledVector(v3(SUN_MID.x, 0, SUN_MID.z).normalize(), -17).add(v3(0, -2.5, 0));
        v = view(camP, add(I, 0, 6.5, 0).addScaledVector(v3(SUN_MID.x, 0, SUN_MID.z).normalize(), 4), 50); v.focus = camP.distanceTo(I);
        this.setLight("high", "fair", scene, I, SUN_MID, 16);
        this.flyer("ica", I, v3(0.3, 1, 0.2), v, t, { view: "level", back: true, rate: 13 });
        this.cInf = 6;
        break;
      }
      case "frost": {                                                         // higher still: rime creeps over the feathers; breath; a shiver
        const I = add(SKY, 40, 930, 140);
        const base = view(add(I, 1.0, 0.8, 13.5), add(I, 0, 0.3, 0), 40);
        v = push(base, u, 3.0, EASE.out);
        this.setLight("high", "clear", scene, I, SUN_MID, 10);
        const fr = smooth(0.05, 0.9, u), shiver = 0;
        this.flyer("ica", add(I, shiver, 0, 0), v3(0, 0, 1), v, t, { view: "level", glide: true, frost: fr });
        const br = (t * 1.1) % 1; this.puff(add(I, 0.05 + br * 0.3, 0.55 + br * 0.25, 0.4), 0.22 + br * 0.3, 0.45 * (1 - br) * smooth(0, 0.1, br));
        this.cInf = 8;
        break;
      }
      case "harder": {                                                        // the frosted wing, hard as stone
        const I = add(SKY, 40, 930, 140);
        v = creep(view(add(I, 3.0, 1.2, 12.5), add(I, 0.4, 0.2, 0), 38), u, 0.06);
        this.setLight("high", "clear", scene, I, SUN_MID, 10);
        this.flyer("ica", I, v3(0, 0, 1), v, t, { view: "level", glide: true, frost: 1 });
        this.cInf = 10;
        break;
      }
      case "skim": {                                                          // the real danger: low over the waves, spray at the wingtips
        const D = add(SEA, -20 + tl * 5.5, 1.25 + 0.12 * Math.sin(t * 2), 40);
        v = view(add(D, 0.6, -0.2, 13), add(D, 0.6, 0.2, 0), 40);
        this.setLight("day", "fair", scene, D, SUN, 12);
        this.flyer("dae", D, v3(1, 0, 0), v, t, { view: "side", rate: 9 });
        for (let i = 0; i < 10; i++) { const q = (t * 1.4 + i / 10) % 1; this.puff(v3(D.x - 0.4 - q * 2.6 + (hash(i, 2) - 0.5), 0.12 + q * 0.5, D.z + 0.6 + (hash(i, 3) - 0.5) * 1.2), 0.5 + q * 0.8, 0.85 * (1 - q)); }
        break;
      }
      case "route": {                                                         // 1988, iso: the pedal plane low over the sea, a boat following
        const P0 = add(SEA, 60, 0, 120 + tl * 7.2);
        this.plane.visible = true; this.plane.position.set(P0.x, 3.2 + 0.1 * Math.sin(t), P0.z); this.plane.rotation.set(0, 0, 0.02 * Math.sin(t * 0.7));
        this.prop.rotation.z = t * 9;
        this.escort.visible = true; this.escort.position.set(P0.x + 9, -0.4, P0.z - 22); this.escort.rotation.y = -Math.PI / 2;
        v = isoView(add(P0, 3 - 6 * EASE.inOut(u), 2, -4), 46 - 6 * EASE.inOut(u), [0.62, 0.95, 0.72]);
        this.setLight("spring", "fair", scene, P0, SUN, 30);
        this.person("pilot", add(this.plane.position, 0, 0.2, 0.5), v, t, { facing: "side", seed: 8, pose: { sit: true, frame: Math.floor(t * 8) } });
        break;
      }
      case "beach": {                                                         // Perissa: the plane settles into the shallows; the pilot climbs out and waves
        const tS = SPLASH / FPS, k = clamp01((t - (a / FPS)) / (tS - a / FPS));
        const Pz = lerp(70, 11, EASE.out(k)), Py = t < tS ? lerp(3.2, 0.9, EASE.inOut(k)) : lerp(0.9, -0.55, smooth(tS, tS + 0.8, t));
        this.plane.visible = true; this.plane.position.set(PER.x + 0.6, PER.y + Py, PER.z + Pz); this.plane.rotation.set(t > tS ? -0.05 : 0, Math.PI, t > tS ? 0.06 * smooth(tS, tS + 1, t) : 0);
        this.prop.rotation.z = t < tS ? t * 9 : 0;
        const base = view(add(PER, -3.0, 1.35, -1.5), add(PER, 0.8, 1.6, 14), 44);
        v = push(base, u, 2.0, EASE.out);
        if (f >= SPLASH) v = shake(v, t, tS, { amp: 0.05, dur: 0.4 });
        this.setLight("spring", "fair", scene, add(PER, 0, 0, 6), SUN, 20);
        if (t >= tS) for (let i = 0; i < 16; i++) { const q = (t - tS) - i * 0.03; if (q < 0 || q > 1.4) continue; this.puff(add(PER, 0.6 + (hash(i, 1) - 0.5) * 8, 0.2 + q * 1.8 - q * q * 1.2, 11 + (hash(i, 2) - 0.5) * 2), 0.6 + q * 0.8, 0.7 * (1 - q / 1.4)); }
        const pilotUp = WAVE / FPS;
        if (t < pilotUp) this.person("pilot", v3(PER.x + 0.6, PER.y + Py + 0.2, PER.z + Pz - 0.5), v, t, { facing: "side", mirror: true, seed: 8, pose: { sit: true } });
        else { const w = smooth(pilotUp, pilotUp + 1.6, t), px = lerp(0.6, 0.1, w), pz = lerp(Pz - 0.5, 8.2, w);
          this.person("pilot", add(PER, px, Math.max(HP(px, pz), -1.15), pz), v, t, { heading: [-0.3, -1], seed: 8, pose: { arm: t > pilotUp + 0.5 ? waveArm(t) : "mid", expr: "happy" } }); }
        this.cInf = 7;
        break;
      }
      default: {                                                              // the end: the wing in the shallows, one feather drifting; crane up toward the low sun
        this.wreck.visible = true;
        const k = EASE.inOut(clamp01((u - 0.25) / 0.75)), pos = add(PER, -7 - 1.5 * u, 11 - 2 * k, -2 - 3 * u);
        const look = add(PER, 0, 0, 11).lerp(pos.clone().addScaledVector(SUN_END, 200), k * 0.55);
        v = view(pos, look, 50); v.focus = pos.distanceTo(add(PER, 0, 0, 11));
        this.setLight("late", "fair", scene, add(PER, 0, 0, 8), SUN_END, 24);
        this.flat(add(PER, -2.8 + 0.08 * tl, 0.02 + 0.01 * Math.sin(t * 1.3), 4.2 + 0.05 * Math.sin(t * 0.5)), 1, 0.4 + 0.1 * Math.sin(t * 0.4));
      }
    }
    const isIso = v.fov === ISO_FOV;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : v.pos.y > 300 ? 0.3 : 0.08;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    // the sun disc on the sky (fixed angular size: it never grows, however high you climb)
    const sd = this.sunDir, sp = cam.position.clone().addScaledVector(sd, 1000);
    this.sunDisc.position.copy(sp); this.sunGlow.position.copy(sp);
    this.sunDisc.scale.setScalar(1000 * 0.085 * this.sunK); this.sunGlow.scale.setScalar(1000 * 0.3 * this.sunK);
    this.sunDisc.quaternion.copy(cam.quaternion); this.sunGlow.quaternion.copy(cam.quaternion);
    this.sunDisc.visible = this.sunGlow.visible = !isIso;
    // water everywhere at y = 0: clear Aegean blue
    setWater({ y: 0, min: [-2000, -2000], max: [2000, 2000], col: "#16466e", abs: [0.42, 0.13, 0.08], caust: 0.35, steps: 12 }, t);
    this.surf.update({ top: this.Lcur.top, hor: this.Lcur.hor, sunDir: this.sunDir, flow: [0.15, 0.08], t, deep: "#1a4a70", foam: 0.25 });
    this.surf.setObstacles([]);
    this.weather.update(f, cam, this.skyP, { sunDir: this.sunDir, hor: untone(this.Lcur.hor), seed: k + 1 });
    for (const ac of [...this.A, ...this.FO]) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.roll) ac.mesh.rotateZ(ac.roll);
    }
    for (const ac of [...this.FL, ...this.SM]) if (ac.mesh.visible) { ac.mesh.quaternion.copy(cam.quaternion); if (ac.roll) ac.mesh.rotateZ(ac.roll); }
    for (const d of [...this.puffs, ...this.hdr]) if (d.mesh.visible) d.mesh.quaternion.copy(cam.quaternion);
    return v;
  }
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(), []);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.85, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.5),
  }), []);
  useEffect(() => { scene.fog = new THREE.Fog(0xffffff, 60, 400); return () => { scene.fog = null; }; }, [scene]);
  const v = world.update(f, camera as THREE.PerspectiveCamera, scene);
  fx.lens.focus = v.focus; fx.lens.cInf = v.fov === ISO_FOV ? 4 : world.cInf;
  fx.bloom.intensity = world.bloomK;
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

export const IcarusShort: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.08, far: 3000 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
