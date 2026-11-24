// "Nobody" (Odysseus and the Cyclops, Odyssey 9) - pixel-3d-short (1080x1920). One world, two sets far apart:
// COVE (the island shore: pebble beach, the black ship, a dry slope with olives, the stone-walled terrace and the cliff
// with the cave mouth and its door-stone; the open sea for the ending) and CAVE (the cavern inside: firelit, cheese
// racks, pens, the fire pit, the door-stone). New here: the Cyclops sprite (cyclopssprite.ts, 3x a man), sheep with a
// man clinging underneath (sheepsprite.ts), the Aegean kit (aegean.ts) and pixel-font pop-ups (popups.tsx: fact tags
// and speech bubbles on the informational / dialogue beats, upper third only).
// Every action the narrator names is acted on its word (the stone rolls on "rolls", he drinks on "Strong", topples on
// "passes out", the stake glows through "heat ... fire", the charge cuts on "eye" to the reaction).
// Violence rule: the blinding is staged only: the glowing stake, the charge, CUT on "eye" to the giant bolting
// upright with his hands over his face. No wound, nothing red. "Plans to eat them" is said, never shown.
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
import { spriteMaterial, spriteDepth } from "./spriteshade";
import { SPR_W, SPR_H, PX_M, charFrame, spriteTex, hash, blinkAt, Look, Pose, Facing } from "./sprite";
import { cyclopsFrame, CY_W, CY_H, CyPose } from "./cyclopssprite";
import { sheepFrame, SHEEP_W, SHEEP_H } from "./sheepsprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { View, isoView, ISO_FOV, view, applyView, prog, EASE, push, truck, crane, orbit, creep, shake, path } from "./cams";
import { facingFor, idlePose, keyed, travel, travelPose, V2 } from "./motion";
import { olive, ship, oar, doorStone, cheeseRack, pen, pail, bowl, club, stake, firePit, wineSkin } from "./aegean";
import { Scatter } from "./scatter";
import { Weather, Particles, weatherLight, hardShadows, SkyPreset, SkyLight, SKIES } from "./weather";
import { setWater, WaterSurface } from "./water";
import { PopUps, PopSpec } from "./popups";
import { W, LE, TOTAL } from "./timing";

export const NOBODY_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "hookOut" | "cove" | "enter" | "owner" | "eat" | "wine" | "name" | "fall" | "fire" | "charge" | "react"
  | "outside" | "roar" | "leave" | "dawn" | "feel" | "under" | "ram" | "sea" | "pray" | "storm" | "end";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["hookOut", at(0, 8)], ["cove", at(1)], ["enter", at(1, 11)], ["owner", at(2)], ["eat", at(2, 13)], ["wine", at(3)],
  ["name", at(4)], ["fall", at(5)], ["fire", at(5, 5)], ["charge", at(5, 15)], ["react", at(5, 20)], ["outside", at(6, 3)], ["roar", at(7)],
  ["leave", at(8)], ["dawn", at(9)], ["feel", at(9, 9)], ["under", at(10)], ["ram", at(10, 6)], ["sea", at(11)], ["pray", at(11, 10)],
  ["storm", at(11, 15)], ["end", at(12)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// events shared with the sound script (frames)
export const ROLL = [W[2][6] - 2, W[2][9] + 8];          // the door-stone rolls ("rolls" .. "across"), thud at the end
export const GULP = [W[3][5] - 4, W[3][7] + 8];          // he drinks it off ("Strong" .. "wine")
export const TOPPLE = W[5][3] + 2, THUMP = W[5][4] + 8;  // "passes out": he tips back, lands
export const CUT_EYE = at(5, 20);                        // the cut to the reaction on "eye"
export const SHOUT1 = W[7][0] - 2, SHOUT2 = W[7][3] - 2; // "Nobody!" roars
export const BOLT = W[11][15] - 1;                       // lightning on "Poseidon"
export const BOLT2 = W[11][19] + 12;

// ------------------------------------------------------------------ helpers
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const add = (c: THREE.Vector3, x: number, y: number, z: number) => v3(c.x + x, c.y + y, c.z + z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const COVE = v3(0, 0, 0), CAVE = v3(600, 0, 0);
const TERR = 6.0;                                         // the terrace in front of the cave
const MOUTH_Z = -21.5;                                    // the cliff face
/** COVE ground height */
const H = (x: number, z: number) => {
  const n = (hash(Math.floor(x * 1.4) * 0.37 + 1, Math.floor(z * 1.4) * 0.71) - 0.5) * 0.12;
  let b: number;
  if (z > 3) b = Math.max(-12, -0.4 - (z - 3) * 0.26);
  else if (z > -3) b = 0.8 + (-0.4 - 0.8) * ((z + 3) / 6);
  else if (z > -13) b = 0.8 + (TERR - 0.8) * smooth(-3, -13, z);
  else if (z > MOUTH_Z) b = TERR;
  else b = 19 + 0.8 * Math.sin(x * 0.21) + 0.5 * Math.sin(z * 0.33 + x * 0.1);
  const ax = Math.abs(x), hz = 18 - Math.max(0, z - MOUTH_Z) * 0.42 + 1.4 * (hash(Math.floor(x / 1.2), Math.floor(z / 1.2)) - 0.5);
  const head = hz * smooth(13, 17, ax + (x > 0 ? 1.5 : 0));
  return Math.max(b, head) + n;
};
const inMouth = (x: number, y: number, z: number) => Math.abs(x) < 1.85 && z < MOUTH_Z + 0.4 && z > MOUTH_Z - 5 && y > TERR - 0.2 && y < TERR + 3.9 - Math.pow(x / 1.85, 2) * 1.1;
const pathX = (z: number) => 1.6 * Math.sin(z * 0.28) - 0.6;   // the trodden path from the beach to the terrace
const SHIP_BEACH = v3(-7.5, -0.4, 4.6);                 // v3: up 0.15 m, the raised floorboards clear the water
const SEA0 = 58;                                                  // the ship at sea: z at the start of "sea"
const CAVE_STONE_Y = 2.05;

// ------------------------------------------------------------------ cast
const LOOKS: Record<string, Look> = {
  ody: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "cream", bottom: "skin", shoes: "dwood", beard: true, tunic: true, hat: { kind: "pilos", ramp: "khaki" }, cape: "indigo", belt: "dwood" },
  odyBowl: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "cream", bottom: "skin", shoes: "dwood", beard: true, tunic: true, hat: { kind: "pilos", ramp: "khaki" }, cape: "indigo", belt: "dwood", held: "bowl" },
  c1: { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "khaki", bottom: "skin2", shoes: "dwood", beard: true, tunic: true, belt: "dwood" },
  c2: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "wood", bottom: "skin", shoes: "dwood", beard: true, tunic: true, belt: "peat" },
  c3: { skin: "skin2", hair: "hairBk", hairStyle: "long", top: "slate", bottom: "skin2", shoes: "dwood", tunic: true, belt: "dwood" },
  c4: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "cream", bottom: "skin", shoes: "dwood", beard: true, tunic: true, hat: { kind: "pilos", ramp: "wood" } },
  c5: { skin: "skin2", hair: "hairBr", hairStyle: "spiky", top: "khaki", bottom: "skin2", shoes: "dwood", tunic: true, belt: "peat" },
};
const CREW = ["c1", "c2", "c3", "c4", "c5"];

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; roll: number };
const makeActor = (root: THREE.Object3D, w: number, h: number): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * PX_M, h * PX_M), mat);
  mesh.geometry.translate(0, (h * PX_M) / 2, 0);
  mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false;
  root.add(mesh);
  return { mesh, mat, dmat, roll: 0 };
};
/** flame sprite frames (fire ramp, 12 x 20) */
const flameTex = (k: number) => spriteTex(`flame|${k}`, 12, 20, (p) => {
  const F = RAMPS.fire;
  for (let y = 0; y < 20; y++) {
    const u = y / 19, w = Math.max(0, 5 * Math.sin(Math.PI * Math.pow(u, 0.7)) * (0.75 + 0.25 * Math.sin(y * 0.9 + k * 1.7)));
    const sx = Math.round(Math.sin(y * 0.5 + k * 2.1) * (1 - u) * 1.6);
    for (let x = Math.floor(6 - w); x < Math.ceil(6 + w); x++) {
      const d = Math.abs(x + 0.5 - 6) / Math.max(0.6, w);
      p.set(x + sx, y, d > 0.75 ? F[2] : u < 0.45 ? F[3] : d < 0.35 && u > 0.6 ? F[4] : F[3]);
    }
  }
});

// ------------------------------------------------------------------ light presets
const LIGHTS: Record<string, SkyLight> = {
  day: { lit: [1.7, 1.52, 1.22], shade: [0.42, 0.44, 0.6], lift: [0.05, 0.05, 0.06], top: "#3f7fd0", hor: "#dbe4e6", fog: ["#c9d6dc", 70, 420], sun: 2.6 },
  night: { lit: [0.3, 0.37, 0.62], shade: [0.05, 0.06, 0.12], lift: [0.015, 0.02, 0.035], top: "#070a16", hor: "#141b30", fog: ["#0e1324", 35, 180], sun: 1.0 },
  dawn: { lit: [1.6, 1.14, 0.84], shade: [0.34, 0.3, 0.46], lift: [0.05, 0.04, 0.05], top: "#4c5f96", hor: "#f2b98c", fog: ["#caa48c", 45, 280], sun: 2.2 },
  fire: { lit: [1.6, 1.0, 0.58], shade: [0.15, 0.1, 0.11], lift: [0.035, 0.025, 0.025], top: "#120c0c", hor: "#120c0c", fog: ["#120c0a", 9, 34], sun: 1.9 },
  storm: { lit: [0.86, 0.92, 1.04], shade: [0.24, 0.27, 0.36], lift: [0.04, 0.045, 0.06], top: "#262c3c", hor: "#545e6e", fog: ["#4a5262", 40, 240], sun: 1.0 },
};
const SUN = v3(-0.5, 0.66, 0.56).normalize();
const MOON = v3(0.55, 0.6, 0.58).normalize();
const DAWN_SUN = v3(0.75, 0.32, 0.6).normalize();
const STORM_SKY = { ...SKIES.storm, lightning: 0 };

// ------------------------------------------------------------------ pop-ups (upper third, never over a face)
// v2 (user review): only what the story needs. One source tag at the start; bubbles only for the two lines the
// story turns on (the "Nobody" punchline, and the real name that brings the curse). Hold = type-on + ~0.5 s +
// ~3 words/s of reading; the opening source tag is a TITLE and holds longer (3.5 s: 2.8 s felt too short, 4.2 s long).
export const POPS: PopSpec[] = [
  { kind: "tag", lines: ["HOMER · THE ODYSSEY", "BOOK 9"], a: W[1][1] - 2, b: W[1][1] + 103, x: 540, y: 330, px: 5 },
  { kind: "bubble", lines: ["NOBODY IS", "HURTING ME!"], a: W[7][3] - 4, b: at(8) - 1, x: 690, y: 300, px: 7, tail: [380, 470] },
  { kind: "bubble", lines: ["I AM ODYSSEUS", "OF ITHACA!"], a: W[11][6] - 2, b: at(11, 10) - 1, x: 560, y: 360, px: 6, tail: [520, 640] },
];

// lens points (keep big scatter and trees away)
const LENS = [v3(-4, 0, -9), v3(4, 0, -16), v3(-3.2, 0, -17), v3(-2.6, 0, -16.5), v3(-6, 0, -15)];

class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.5);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather; parts: Particles; surf: WaterSurface;
  A: Actor[] = []; G: Actor[] = []; S: Actor[] = [];
  flames: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  stoneCove: THREE.Group; stoneCave: THREE.Group; mouthLight: THREE.Mesh; mouthMat: THREE.MeshBasicMaterial;
  shipBeach: THREE.Object3D; shipSea: THREE.Group; oars: THREE.Object3D[] = [];
  stakeObj: THREE.Group; tip: THREE.Mesh; tipMat: THREE.MeshBasicMaterial; bowlObj: THREE.Object3D; clubObj: THREE.Object3D;
  private na = 0; private ng = 0; private ns = 0; private nfl = 0;
  private skyP: SkyPreset | typeof STORM_SKY | null = "fair"; private sunDir = SUN; private Lcur: SkyLight = LIGHTS.day;
  cInf = 7; flash = 0;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const place = (g: VoxelGrid, p: THREE.Vector3, ry = 0, s = 1, seed = 3, cast = true) => { const o = g.object(this.vmat, seed); o.position.copy(p); o.rotation.y = ry; o.scale.multiplyScalar(s); o.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.castShadow = cast; }); R.add(o); return o; };
    const SA = RAMPS.sand, ST = RAMPS.stone, SV = RAMPS.silver, KH = RAMPS.khaki, MO = RAMPS.moss, GM = RAMPS.gum, PE = RAMPS.peat, AD = RAMPS.adobe, PL = RAMPS.plaster, WH = RAMPS.wheat;

    // ---------------- COVE terrain: fine (0.18 m) round the beach, slope, terrace and cliff; coarse (0.36 m) beyond
    const Y0 = -9;
    const terrain = (X0: number, X1: number, Z0: number, Z1: number, vs: number, skip?: (x: number, z: number) => boolean) => {
      const nx = Math.round((X1 - X0) / vs), nz = Math.round((Z1 - Z0) / vs), NY = Math.ceil((22 - Y0) / vs);
      const hs = new Float32Array(nx * nz), ty = new Int16Array(nx * nz);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const h = H(X0 + (i + 0.5) * vs, Z0 + (k + 0.5) * vs); hs[k * nx + i] = h; ty[k * nx + i] = Math.max(0, Math.min(NY - 1, Math.floor((h - Y0) / vs))); }
      const g = new VoxelGrid(nx, NY, nz);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const x = X0 + (i + 0.5) * vs, z = Z0 + (k + 0.5) * vs;
        if (skip && skip(x, z)) continue;
        const t = ty[k * nx + i], h = hs[k * nx + i];
        let lo = t;
        for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = k + dk; if (a >= 0 && b >= 0 && a < nx && b < nz) lo = Math.min(lo, ty[b * nx + a]); }
        const steep = t - lo > 2, n = hash(Math.floor(x / (vs * 2)) * 0.61 + 3, Math.floor(z / (vs * 2)) * 0.43), m = hash(Math.floor(x / 2.2) * 0.29 + 7, Math.floor(z / 2.2) * 0.83);
        const onPath = z > -13.5 && z < -2 && Math.abs(x - pathX(z)) < 0.7;
        for (let y = Math.max(0, lo - 2); y <= t; y++) {
          const wy = Y0 + (y + 0.5) * vs;
          if (inMouth(x, wy, z)) continue;
          let c: string;
          if (y < t || steep) { const r = hash(Math.floor(x / 0.54) + y * 0.13, Math.floor(z / 0.54) * 1.7 + y * 0.29); c = h < 1 && z > -4 ? (r < 0.5 ? SA[1] : ST[2]) : r < 0.3 ? AD[2] : r < 0.65 ? PL[2] : r < 0.85 ? ST[3] : AD[3]; }
          else if (h < -0.1) c = n < 0.35 ? SA[2] : n < 0.6 ? SA[3] : n < 0.8 ? ST[3] : SV[3];
          else if (h < 0.95 && z > -4.5) c = n < 0.3 ? SA[3] : n < 0.6 ? SV[3] : n < 0.85 ? ST[3] : SA[4];
          else if (onPath) c = n < 0.5 ? PE[3] : SV[3];
          else if (z > MOUTH_Z && z < -13.2 && Math.abs(x) < 12) c = n < 0.3 ? PE[3] : n < 0.55 ? AD[2] : n < 0.8 ? KH[2] : WH[2];   // trampled terrace
          else c = m < 0.14 ? (n < 0.5 ? GM[2] : MO[2]) : n < 0.55 ? KH[2] : n < 0.8 ? KH[3] : n < 0.93 ? MO[2] : ST[3];
          g.set(i, y, k, c);
        }
      }
      return place(g, add(COVE, (X0 + X1) / 2, Y0, (Z0 + Z1) / 2), 0, vs / VOX, 3);
    };
    const FX0 = -26, FX1 = 26, FZ0 = -32, FZ1 = 8;
    terrain(FX0, FX1, FZ0, FZ1, 0.18);
    terrain(-80, 80, -80, 44, 0.36, (x, z) => x > FX0 + 0.1 && x < FX1 - 0.1 && z > FZ0 + 0.1 && z < FZ1 - 0.1);
    { const deep = new THREE.Mesh(new THREE.PlaneGeometry(1200, 900), twoTone(new THREE.MeshLambertMaterial({ color: RAMPS.sand[1] }))); deep.rotation.x = -Math.PI / 2; deep.position.set(0, -12.4, 400); R.add(deep); }
    // the inside of the cave mouth (v2: was a flat black panel, "it goes into the void"): a real chamber behind the
    // mouth: a short passage, then a domed rock room (it casts shadows, so daylight only reaches in through the mouth),
    // a peat floor, cheese racks, pens, pails and the banked fire glowing at the back
    {
      const CX = -1.6, CZ = MOUTH_Z - 7.6, RX = 6.6, RY = 4.6, RZ = 6.2, vs = 0.18, B = TERR - 0.36;
      const X0 = CX - RX * 1.2, X1 = CX + RX * 1.2, Z0 = CZ - RZ * 1.2, Z1 = MOUTH_Z - 0.1, nx = Math.round((X1 - X0) / vs), nz = Math.round((Z1 - Z0) / vs), NY = Math.ceil((RY * 1.2 + 0.7) / vs);
      const g = new VoxelGrid(nx, NY, nz);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) for (let y = 0; y < NY; y++) {
        const x = X0 + (i + 0.5) * vs, z = Z0 + (k + 0.5) * vs, wy = B + (y + 0.5) * vs;
        const n = hash(Math.floor(x / 0.9) * 0.37 + 5, Math.floor(z / 0.9) * 0.71 + Math.floor(wy / 0.9) * 0.53);
        const d = Math.hypot((x - CX) / RX, Math.max(0, wy - TERR) / RY, (z - CZ) / RZ) + (n - 0.5) * 0.08;
        const passage = z > CZ + RZ * 0.55;                                          // between the room and the cliff face
        const tunnel = Math.abs(x) < 1.85 && wy < TERR + 3.9 - Math.pow(x / 1.85, 2) * 1.1;
        const floor = wy < TERR;
        let solid: boolean;
        if (floor) solid = d < 1.15 || (passage && Math.abs(x) < 3.4);
        else if (passage) solid = !tunnel && !(d < 1) && Math.abs(x) < 3.4 && wy < TERR + 5.2;
        else solid = d >= 1 && d < 1.14;
        if (!solid) continue;
        const r = hash(Math.floor(x / 0.36) * 0.9 + y * 0.13, Math.floor(z / 0.36) * 1.3 + 2);
        const dk = MOUTH_Z - z < 1.0 ? 0 : MOUTH_Z - z < 2.6 ? 1 : 2;                 // darker with depth: the room falls into shadow
        const sh = (ramp: readonly string[], idx: number) => ramp[Math.max(0, idx - dk)];
        const c = floor ? (r < 0.62 ? sh(PE, 2) : r < 0.88 ? sh(PE, 3) : r < 0.95 ? sh(WH, 1) : sh(AD, 1)) : r < 0.3 ? sh(ST, 1) : r < 0.6 ? sh(AD, 1) : r < 0.85 ? sh(ST, 2) : sh(AD, 2);
        g.set(i, y, k, c);
      }
      const o = place(g, add(COVE, (X0 + X1) / 2, B, (Z0 + Z1) / 2), 0, 2, 14, true); o.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.receiveShadow = true; });
      for (let i = 0; i < 3; i++) place(cheeseRack(24 + i), add(COVE, CX - 5.2, TERR, CZ - 2.2 + i * 2.1), Math.PI / 2, 1, 15 + i);
      for (let i = 0; i < 2; i++) place(pen(37), add(COVE, CX + 4.4, TERR, CZ - 2.6 + i * 2.6), 0, 1, 19);
      ([[CX - 3.6, CZ + 3.4], [CX - 4.2, CZ + 2.6], [CX + 2.8, CZ - 4.4]] as [number, number][]).forEach(([x, z], i) => place(pail(), add(COVE, x, TERR, z), 0, 1, 24 + i));
      place(firePit(), add(COVE, CX - 0.6, TERR, CZ - 2.4), 0, 1, 27);
      // the banked fire: a few HDR coals (bloom), no flames at dawn
      const coal = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.9, 0.25), fog: false });
      for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), coal); m.position.copy(add(COVE, CX - 0.6 + (hash(i, 31) - 0.5) * 0.7, TERR + 0.12, CZ - 2.4 + (hash(i, 32) - 0.5) * 0.7)); R.add(m); }
    }
    // door-stones (rolling: built round their centre), one for the cove mouth, one for the cave
    const stoneGroup = (p: THREE.Vector3) => { const grp = new THREE.Group(); const o = doorStone().object(this.vmat, 9); o.scale.multiplyScalar(2); o.position.y = -12 * 0.18; o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } }); grp.add(o); grp.position.copy(p); R.add(grp); return grp; };
    this.stoneCove = stoneGroup(add(COVE, 0, TERR + 2.0, MOUTH_Z + 1.1));
    this.stoneCave = stoneGroup(add(CAVE, 0, CAVE_STONE_Y, 9.4));
    // ship on the beach (bow up the sand) + the ship at sea with oars
    this.shipBeach = place(ship(true), SHIP_BEACH, Math.PI / 2 + 0.12, 2, 30);
    this.shipSea = new THREE.Group(); R.add(this.shipSea);
    { const o = ship(true).object(this.vmat, 31); o.scale.multiplyScalar(2); o.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.castShadow = c.receiveShadow = true; }); this.shipSea.add(o);
      const og = oar().geometry(0.03, 5);
      for (let i = 0; i < 16; i++) { const side = i < 8 ? -1 : 1, j = i % 8; const piv = new THREE.Group(); piv.position.set(-5.2 + j * 1.45, 1.55, side * 1.25); const m = new THREE.Mesh(og, this.vmat); m.scale.setScalar(0.5); m.position.set(1.0, 0, 0); m.castShadow = true; piv.add(m); piv.userData.side = side; this.shipSea.add(piv); this.oars.push(piv); } }
    // olives, rocks, the terrace wall, pens, scatter
    const olives = [0, 1, 2, 3].map((s) => olive(40 + s).geometry(0.035, 40 + s));
    const tree = (geo: THREE.BufferGeometry, x: number, z: number, s = 2, ry = 0) => { const m = new THREE.Mesh(geo, this.vmat); m.castShadow = m.receiveShadow = true; m.position.set(x, H(x, z) - 0.1, z); m.scale.setScalar(s); m.rotation.y = ry; R.add(m); return m; };
    ([[-7, -8], [6.5, -6.5], [-10.5, -11], [9.5, -10.5], [-4.5, -5], [11.5, -3], [-12.5, -4.5], [-8, -26], [7, -27], [14, -23]] as [number, number][]).forEach(([x, z], i) => tree(olives[i % 4], x, z, 2, hash(i, 9) * 6));
    const boulder = (seed: number, rx: number, ry: number, rz: number) => {
      const g = new VoxelGrid(2 * rx + 2, ry + 1, 2 * rz + 2);
      for (let x = 0; x < 2 * rx + 2; x++) for (let z = 0; z < 2 * rz + 2; z++) for (let y = 0; y <= ry; y++) {
        const d = Math.hypot((x + 0.5 - rx - 1) / rx, (z + 0.5 - rz - 1) / rz, y / ry) + (hash(Math.floor(x / 2) + seed, Math.floor(z / 2) * 1.3 + Math.floor(y / 2) * 0.7) - 0.5) * 0.18;
        if (d > 1) continue;
        const n = hash(Math.floor(x / 2) * 0.9 + seed, Math.floor(z / 2) + y * 0.3);
        g.set(x, y, z, n < 0.3 ? ST[2] : n < 0.7 ? PL[2] : n < 0.9 ? ST[3] : AD[3]);
      }
      return g;
    };
    // the courtyard wall of stones (Odyssey 9.184) along the terrace edge, a gap for the path
    for (let x = -12; x <= 12; x += 0.9) { if (Math.abs(x - pathX(-13.4)) < 1.4) continue; place(boulder(70 + Math.round(x * 3), 5, 6 + Math.floor(hash(x, 2) * 3), 4), add(COVE, x, TERR - 0.15, -13.3 + (hash(x, 3) - 0.5) * 0.3), hash(x, 4) * 3, 1, 70); }
    place(boulder(91, 6, 9, 5), add(COVE, -2.4, TERR - 0.1, -20.9), 0.3, 1, 71);                     // the giant's seat by the door
    ([[3, 1.6, 6], [-3, 0.8, 4], [12, 0.5, 7], [-13, 1.2, 6], [5, -0.2, 5], [-1.5, 2.4, 3]] as [number, number, number][]).forEach(([x, z, r], i) => place(boulder(80 + i, r, r, r - 1), add(COVE, x, H(x, z) - 0.15, z), hash(i, 2) * 3, 1, 72 + i));
    for (let i = 0; i < 3; i++) place(pen(30), add(COVE, 6.5, TERR, -18 + i * 1.4), Math.PI / 2, 1, 75);
    place(pen(40), add(COVE, 8.3, TERR, -16.4), 0, 1, 76);
    const scat = new Scatter(R, this.vmat);
    scat.fill({ center: add(COVE, 0, 0, -10), size: [40, 26] }, "dry", { seed: 5, density: 0.8, lenses: LENS, y: (x, z) => H(x, z),
      where: (x, z) => z < -4 && Math.abs(x - pathX(z)) > 1.2 && !(z < -12.8 && z > MOUTH_Z - 1 && Math.abs(x) < 11) && H(x, z) < 15 });

    // ---------------- CAVE: a domed cavern (0.18 m), floor y = 0, the mouth at +z
    {
      const X0 = -13, X1 = 13, Z0 = -19, Z1 = 13, vs = 0.18, nx = Math.round((X1 - X0) / vs), nz = Math.round((Z1 - Z0) / vs), NY = 60;
      const walls = new VoxelGrid(nx, NY, nz), roof = new VoxelGrid(nx, NY, nz);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) for (let y = 0; y < NY; y++) {
        const x = X0 + (i + 0.5) * vs, z = Z0 + (k + 0.5) * vs, wy = (y - 2 + 0.5) * vs;
        const n = hash(Math.floor(x / 0.9) * 0.37 + 1, Math.floor(z / 0.9) * 0.71 + Math.floor(wy / 0.9) * 0.53);
        const d = Math.hypot(x / 12, Math.max(0, wy) / 9, (z + 4) / 14) + (n - 0.5) * 0.08;
        const tunnel = Math.abs(x) < 1.85 && z > 6 && wy < 3.9 - Math.pow(x / 1.85, 2) * 1.1 && wy > -0.05;
        const floor = wy < 0;
        if (tunnel && !floor) continue;
        if (!floor && d < 1) continue;
        if (!floor && d > 1.12 && !(z > 6 && Math.abs(x) < 4 && wy < 6)) continue;
        if (floor && d > 1.15) continue;
        const r = hash(Math.floor(x / 0.36) * 0.9 + y * 0.13, Math.floor(z / 0.36) * 1.3);
        const c = floor ? (y === 1 ? (r < 0.62 ? RAMPS.peat[2] : r < 0.88 ? RAMPS.peat[3] : r < 0.95 ? RAMPS.wheat[1] : RAMPS.adobe[1]) : RAMPS.peat[1]) : r < 0.3 ? ST[1] : r < 0.6 ? AD[1] : r < 0.85 ? ST[2] : AD[2];
        (wy > 3.6 ? roof : walls).set(i, y, k, c);
      }
      place(walls, add(CAVE, 0, -2 * vs, (Z0 + Z1) / 2), 0, 2, 10, false);
      place(roof, add(CAVE, 0, -2 * vs, (Z0 + Z1) / 2), 0, 2, 11, false);
      // daylight beyond the mouth (HDR, for bloom); dims to nothing when the stone shuts
      this.mouthMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 1.9), fog: false });
      this.mouthLight = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), this.mouthMat); this.mouthLight.position.set(CAVE.x, 2.5, 12.8); this.mouthLight.rotation.y = Math.PI; R.add(this.mouthLight);
      place(firePit(), add(CAVE, -1.5, 0, -1.0), 0, 1, 12);
      for (let i = 0; i < 4; i++) place(cheeseRack(20 + i), add(CAVE, -9.2 + (i % 2) * 0.3, 0, -8 + i * 2.2), Math.PI / 2, 1, 13 + i);
      for (let i = 0; i < 3; i++) place(pen(34), add(CAVE, 7.5, 0, -7 + i * 3.2), 0, 1, 18);
      place(pen(36), add(CAVE, 6.0, 0, -5.5), Math.PI / 2, 1, 19);
      ([[-6.5, 2.5], [-7.2, 3.1], [-7.8, -11.8], [4.2, -9.8]] as [number, number][]).forEach(([x, z], i) => place(pail(), add(CAVE, x, 0, z), 0, 1, 20 + i));
      this.clubObj = place(club(), add(CAVE, 5.0, 0.0, -1.2), 0.25, 2, 24);
      place(wineSkin(), add(CAVE, 1.6, 0, 2.3), 0.5, 1, 25);
      this.bowlObj = place(bowl(), add(CAVE, 0, 0, 0), 0, 1, 26); this.bowlObj.visible = false;
      ([[-10.5, 4, 5], [10, 3, 6], [-3, -14, 7], [8, -12, 6]] as [number, number, number][]).forEach(([x, z, r], i) => place(boulder(95 + i, r, r + 2, r - 1), add(CAVE, x, -0.05, z), 0, 1, 27 + i));
      // the stake: shaft (fine) + a glowing tip
      this.stakeObj = new THREE.Group(); R.add(this.stakeObj);
      { const o = stake().object(this.vmat, 40); o.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.castShadow = true; }); this.stakeObj.add(o); }
      this.tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.6), fog: false });
      this.tip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.07), this.tipMat); this.tip.position.set(1.15, 0.07, 0); this.stakeObj.add(this.tip);
    }

    // the sea surface (Aegean: clear blue)
    this.surf = new WaterSurface(R, 700, 520, add(COVE, 0, 0, 230));
    for (let i = 0; i < 22; i++) this.A.push(makeActor(R, SPR_W, SPR_H));
    for (let i = 0; i < 4; i++) this.G.push(makeActor(R, CY_W, CY_H));
    for (let i = 0; i < 30; i++) this.S.push(makeActor(R, SHEEP_W, SHEEP_H));
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: flameTex(0), transparent: true, alphaTest: 0.5, depthWrite: true, fog: false, color: new THREE.Color(1.7, 1.3, 1.0) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(12 * PX_M, 20 * PX_M).translate(0, 10 * PX_M, 0), mat); mesh.visible = false; R.add(mesh); this.flames.push({ mesh, mat });
    }
    this.weather = new Weather(R); this.parts = new Particles(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 300;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    R.add(this.sun, this.sun.target);
  }

  setLight(name: string, sky: SkyPreset | typeof STORM_SKY | null, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN, shadowR = 16, gain = 1) {
    const L = typeof sky === "string" ? weatherLight(LIGHTS[name], sky) : LIGHTS[name];
    this.Lcur = L; this.skyP = sky; this.sunDir = sunDir;
    TONE.uLitCol.value.set(L.lit[0] * gain, L.lit[1] * gain, L.lit[2] * gain); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = 1.0;
    CHAR.uCharTint.value.set(Math.min(1.3, Math.max(0.3, L.lit[0] * 0.62 * gain)), Math.min(1.25, Math.max(0.35, L.lit[1] * 0.64 * gain)), Math.min(1.2, Math.max(0.52, L.lit[2] * 0.7 * gain))); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun * gain; this.sun.castShadow = typeof sky === "string" ? hardShadows(sky) : true;
    this.sun.target.position.copy(sunAt); this.sun.position.copy(sunAt).addScaledVector(sunDir, 120);
    const sc = this.sun.shadow.camera; if (sc.right !== shadowR) { sc.left = -shadowR; sc.right = shadowR; sc.top = shadowR; sc.bottom = -shadowR; sc.updateProjectionMatrix(); }
  }

  person(look: string, pos: THREE.Vector3, v: View, t: number, o: { heading?: V2; pose?: Partial<Pose>; seed?: number; facing?: Facing; mirror?: boolean; idle?: boolean; roll?: number } = {}) {
    if (this.na >= this.A.length) return;
    const a = this.A[this.na++], seed = o.seed ?? 3;
    const fd = o.facing ? { facing: o.facing, mirror: !!o.mirror } : facingFor(o.heading ?? [0, 1], pos, v);
    const P: Pose = { facing: fd.facing, mirror: fd.mirror, frame: -1, steps: 8, ...(o.idle !== false ? idlePose(seed, t) : { blink: blinkAt(seed, t) }), ...o.pose };
    const tx = charFrame(look, LOOKS[look], P);
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = o.roll ?? 0;
  }
  giant(pos: THREE.Vector3, v: View, t: number, o: { heading?: V2; pose?: Partial<CyPose>; roll?: number; facing?: CyPose["facing"]; mirror?: boolean } = {}) {
    if (this.ng >= this.G.length) return;
    const a = this.G[this.ng++], fd = o.facing ? { facing: o.facing, mirror: !!o.mirror } : facingFor(o.heading ?? [0, 1], pos, v);
    const breath = Math.floor(t * 0.5 + 0.3) % 2 === 0 && (o.pose?.frame ?? -1) < 0 ? 1 : 0;
    const P: CyPose = { facing: fd.facing as CyPose["facing"], mirror: fd.mirror, frame: -1, breath, ...o.pose };
    const tx = cyclopsFrame(P);
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = o.roll ?? 0;
  }
  sheep(pos: THREE.Vector3, v: View, heading: V2, dist: number, o: { ram?: boolean; dark?: boolean; under?: boolean; moving?: boolean; head?: number } = {}) {
    if (this.ns >= this.S.length) return;
    const a = this.S[this.ns++], fd = facingFor(heading, pos, v, { three: false });
    const tx = sheepFrame({ facing: fd.facing === "side" ? "side" : fd.facing === "front" ? "front" : "back", mirror: fd.mirror, frame: o.moving === false ? -1 : Math.floor(dist / 0.09), ram: o.ram, dark: o.dark, under: o.under, head: o.head });
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = 0;
  }
  flame(p: THREE.Vector3, t: number, s = 1, seed = 0) {
    if (this.nfl >= this.flames.length) return;
    const d = this.flames[this.nfl++]; d.mesh.visible = true; d.mesh.position.copy(p); d.mesh.scale.setScalar(s);
    d.mat.map = flameTex(Math.floor(t * 10 + seed * 1.7) % 4);
  }
  fire(c: THREE.Vector3, t: number, k = 1) {
    for (let i = 0; i < 4; i++) this.flame(add(c, Math.cos(i * 1.7) * 0.25, 0.05, Math.sin(i * 1.7) * 0.25), t, (1.2 + 0.3 * hash(i, 2)) * k, i);
  }
  /** a crewman's torch: flame above the hand (offset toward camera-right) */
  torch(pos: THREE.Vector3, cam: THREE.PerspectiveCamera, t: number, seed = 0, s = 0.6, side = 0.28) {
    const r = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion); r.y = 0; r.normalize();
    this.flame(pos.clone().addScaledVector(r, side).add(v3(0, 1.55, 0)), t, s, seed);
  }
  /** a flock moving along a path, n sheep in a loose column; returns nothing */
  flock(v: View, pts: V2[], tl: number, n: number, o: { y: (x: number, z: number) => number; speed?: number; t0?: number; spacing?: number; spread?: number; seed?: number; under?: (i: number) => boolean; ramLast?: boolean }) {
    for (let i = 0; i < n; i++) {
      const tr = travel(pts, tl - i * (o.spacing ?? 0.9), { t0: o.t0 ?? 0, speed: o.speed ?? 0.9 });
      if (tl - i * (o.spacing ?? 0.9) < (o.t0 ?? 0)) continue;
      const off = ((hash(i, 7 + (o.seed ?? 0)) - 0.5) * (o.spread ?? 1.0));
      const hx = tr.heading[0], hz = tr.heading[1], px = tr.pos.x - hz * off, pz = tr.pos.z + hx * off;
      const ram = !!o.ramLast && i === n - 1;
      this.sheep(v3(px, o.y(px, pz), pz), v, tr.heading, tr.dist + i * 0.37, { dark: hash(i, 3) < 0.2, ram, under: o.under?.(i), moving: tr.moving });
    }
  }
  setStone(g: THREE.Group, base: THREE.Vector3, dx: number) { g.position.set(base.x + dx, base.y, base.z); g.rotation.set(0, 0, -dx / 2.1); }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = prog(f, a, b), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of [...this.A, ...this.G, ...this.S]) ac.mesh.visible = false;
    for (const d of this.flames) d.mesh.visible = false;
    this.na = 0; this.ng = 0; this.ns = 0; this.nfl = 0; this.cInf = 7; this.flash = 0;
    this.stakeObj.visible = false; this.bowlObj.visible = false; this.shipSea.visible = false; this.mouthLight.visible = true;
    let particles: { kind: "rain" | "embers" | "dust" | null; center?: THREE.Vector3; density?: number; box?: [number, number, number] } = { kind: null };
    // rain that fills the whole view (v2: the default 18 x 12 x 30 m box showed its edges once the camera pulled back):
    // density k per the default box's volume, so the rain is as thick as before, everywhere in frame
    const rainIn = (center: THREE.Vector3, box: [number, number, number], k: number) => ({ kind: "rain" as const, center, box, density: k * (box[0] * box[1] * box[2]) / (18 * 12 * 30) });
    let v: View;
    // cave door state: open until the giant rolls it shut in "owner"; cove door: shut at night, open at dawn
    const rollU = smooth(ROLL[0], ROLL[1], f);
    const caveDx = f < ROLL[0] ? 3.7 : 3.7 * (1 - rollU);
    this.setStone(this.stoneCave, add(CAVE, 0, CAVE_STONE_Y, 9.4), caveDx);
    this.mouthMat.color.setRGB(2.2, 2.1, 1.9).multiplyScalar(f < ROLL[1] ? 1 : 0.55);
    const coveOpen = id === "cove" || id === "dawn" || id === "feel" || id === "under" || id === "ram";
    this.setStone(this.stoneCove, add(COVE, 0, TERR + 2.0, MOUTH_Z + 1.1), coveOpen ? 4.2 : 0);
    const G1 = add(CAVE, 0.4, 0, -3.6), O1 = add(CAVE, 0.2, 0, 0.9);       // the giant's place by the fire / Odysseus before him
    const FIRE = add(CAVE, -1.5, 0, -1.0);
    const cave = (gain = 1, key = v3(-0.55, 0.5, 0.65).normalize(), c = add(CAVE, 0, 0, 0), fk = 1) => { this.setLight("fire", null, scene, c, key, 14, gain); this.fire(FIRE, t, fk); particles = { kind: "embers", center: add(FIRE, 0, 1.2, 0), density: 0.25 }; };
    const crew = (vv: View, spots: [number, number, V2, Partial<Pose>?][]) => spots.forEach(([x, z, h, pose], i) => this.person(CREW[i % 5], add(CAVE, x, 0, z), vv, t, { heading: h, seed: 10 + i, pose }));
    const night = (c: THREE.Vector3) => this.setLight("night", "night", scene, c, MOON, 18);
    const yC = (x: number, z: number) => H(x, z);
    const SEAT = add(COVE, -2.1, TERR, -20.6);

    switch (id) {
      case "hook": {                                                          // low behind Odysseus: the giant's face leans down out of the dark
        const base = view(add(CAVE, 1.3, 0.75, 6.6), add(CAVE, 0.2, 3.1, -2.6), 46);
        v = crane(push(base, u, 0.8, EASE.out), u, 0.35, 0, EASE.inOut);
        cave(1, v3(0.2, 0.45, 0.9).normalize());
        const nT = W[0][7] / FPS;
        this.giant(G1, v, t, { heading: [0.05, 1], pose: { lean: t < 0.6 ? 1 : 2, eye: "drunk", mouth: t > nT + 0.2 ? "grin" : "talk" } });
        this.person("ody", O1, v, t, { heading: [-0.05, -1], seed: 1, pose: keyed([{ t: 0, arm: "down" }, { t: nT - 0.2, arm: "mid" }, { t: nT - 0.05, arm: "midBoth" }, { t: nT + 1.2, arm: "midBoth" }, { t: nT + 1.4, arm: "down" }], t) });
        crew(v, [[-2.6, 2.8, [0.4, -1], { crouch: 1, expr: "shock" }], [2.8, 3.2, [-0.3, -1], { crouch: 1 }]]);
        this.cInf = 9;
        break;
      }
      case "hookOut": {                                                       // night outside: the neighbours walk away from the shut cave
        const base = view(add(COVE, 7.6, TERR + 1.8, -14.6), add(COVE, -9, TERR + 2.2, -17.9), 44);
        v = push(base, u, -0.8, EASE.inOut);
        night(add(COVE, -3, TERR, -17));
        ([[-2.8, -17.4, 1], [-4.2, -18.6, 2]] as [number, number, number][]).forEach(([x, z, vv], i) => {
          const tr = travel([[x, z], [x - 10, z + 1.2]], tl + 0.6, { speed: 1.05 + i * 0.1 });
          this.giant(v3(tr.pos.x, TERR, tr.pos.z), v, t, { heading: tr.heading, pose: { v: vv, frame: Math.floor(tr.dist / 0.32) } });
        });
        break;
      }
      case "cove": {                                                          // iso: the beached ship, the men climb to the cave
        const ang = (20 + 14 * EASE.inOut(u)) * Math.PI / 180;
        v = isoView(add(COVE, -2.5, 1.5, -5.0), 46, [Math.sin(ang), 0.95, Math.cos(ang)]);
        this.setLight("day", "fair", scene, add(COVE, 0, 3, -8), SUN, 26);
        const pts: V2[] = [[-4.5, 2.2], [pathX(-3), -3], [pathX(-7), -7], [pathX(-11), -11], [pathX(-13.6), -13.6], [0, -19.5]];
        for (let i = 0; i < 6; i++) {
          const tr = travel(pts, tl + 5.0 - i * 0.75, { speed: 1.5 });
          this.person(i === 0 ? "ody" : CREW[(i - 1) % 5], v3(tr.pos.x, yC(tr.pos.x, tr.pos.z), tr.pos.z), v, t, { heading: tr.heading, seed: 10 + i, idle: !tr.moving, pose: travelPose(tr) });
        }
        ([[6, -7], [7.4, -8.2], [-9, -9.6], [-8.2, -8.4], [10.5, -5.5]] as V2[]).forEach(([x, z], i) => this.sheep(v3(x, yC(x, z), z), v, [Math.sin(i * 2 + t * 0.1), Math.cos(i * 2)], 0, { moving: false, head: 1, dark: i === 2 }));
        break;
      }
      case "enter": {                                                         // inside: the men come in with a torch, past the cheese racks
        const base = view(add(CAVE, -3.6, 1.5, -4.2), add(CAVE, -1.2, 1.5, 6.5), 44);
        v = push(base, u, 1.0, EASE.inOut);
        cave(0.9, v3(0.1, 0.55, 0.85).normalize());
        for (let i = 0; i < 5; i++) {
          const tr = travel([[0, 11.5], [-0.8, 6.5], [-3.2, 2.6], [-6.0, -1.5]], tl + 4.4 - i * 0.62, { speed: 1.05 });
          const p = v3(tr.pos.x + CAVE.x, 0, tr.pos.z);
          this.person(i === 1 ? "ody" : CREW[i % 5], p, v, t, { heading: tr.heading, seed: 20 + i, idle: !tr.moving, pose: { ...travelPose(tr), gaze: i === 0 ? -1 : 0 } });
          if (i === 0) this.torch(p, cam, t, 2);
        }
        break;
      }
      case "owner": {                                                         // from deep inside: the giant comes in and rolls the stone shut
        const base = view(add(CAVE, 1.4, 2.0, -9.6), add(CAVE, 2.3, 2.7, 8.0), 50);
        v = push(base, u, 1.0, EASE.inOut);
        if (f >= ROLL[1] && f < ROLL[1] + 12) v = shake(v, t, ROLL[1] / FPS, { amp: 0.05, dur: 0.4 });
        cave(1, v3(0.15, 0.5, -0.85).normalize());
        const tr = travel([[0.2, 13.0], [0.4, 8.6], [2.6, 6.6], [6.1, 6.9]], tl, { speed: 1.15 });
        const tRoll = (ROLL[0] - a) / FPS, rolling = tl >= tRoll;
        let gp: THREE.Vector3, pose: Partial<CyPose>;
        if (!rolling) { gp = v3(CAVE.x + tr.pos.x, 0, tr.pos.z); pose = { frame: tr.moving ? Math.floor(tr.dist / 0.32) : -1, lean: tr.pos.z > 7.6 ? 2 : 0, arms: tl > tRoll - 0.5 ? "push" : "down" }; }
        else { const dx = 3.7 * rollU; gp = v3(CAVE.x + 6.1 - dx, 0, 6.9); pose = { frame: rollU < 1 ? Math.floor(dx / 0.32) : -1, arms: rollU < 1 ? "push" : "down", lean: rollU < 1 ? 1 : 0 }; }
        this.giant(gp, v, t, { heading: rolling ? [-1, 0] : tr.heading, pose });
        this.flock(v, [[0.1, 13.0], [0.3, 8.5], [3.0, 2.0], [6.5, -1.0]], tl, 6, { y: () => 0, speed: 1.0, t0: -0.6, spacing: 0.75, spread: 0.8 });
        crew(v, [[0.2, -2.6, [0.1, 1], { crouch: 1, expr: "shock" }], [1.5, -3.2, [0.0, 1], { crouch: 2 }], [-0.9, -3.4, [0.2, 1], { expr: "shock" }]]);
        this.person("ody", add(CAVE, 2.6, 0, -2.6), v, t, { heading: [0, 1], seed: 1, pose: { crouch: 1 } });
        break;
      }
      case "eat": {                                                           // he turns on the men and leans down, grinning
        const base = view(add(CAVE, 0.4, 1.0, -9.6), add(CAVE, 2.4, 3.0, 5.0), 46);
        v = creep(base, u, 0.06);
        cave(1, v3(0.2, 0.5, -0.85).normalize());
        const tE = W[2][15] / FPS;
        this.giant(add(CAVE, 2.4, 0, 5.4), v, t, { heading: t < tE - 0.5 ? [-0.6, 0.3] : [-0.15, -1], pose: { lean: t < tE - 0.3 ? 0 : 2, mouth: t < tE - 0.2 ? "shut" : "grin" } });
        crew(v, [[0.2, -2.6, [0.1, 1], { crouch: 2, expr: "shock" }], [1.5, -3.2, [0.0, 1], { crouch: 2, expr: "shock" }], [-0.9, -3.4, [0.2, 1], { crouch: 1, expr: "shock" }]]);
        this.person("ody", add(CAVE, 2.6, 0, -2.6), v, t, { heading: [0, 1], seed: 1, pose: { crouch: 1 } });
        break;
      }
      case "wine": {                                                          // Odysseus offers the bowl; the giant drinks it off
        v = orbit({ center: add(CAVE, 0.3, 0, -1.3), r: 9.5, h: 2.0, a0: 62, a1: 80, u, look: add(CAVE, 0.3, 2.9, -1.3), fov: 54 });
        cave(1, v3(-0.4, 0.5, 0.75).normalize());
        const tOff = W[3][2] / FPS, tTake = W[3][4] / FPS + 0.2, tDrink = GULP[0] / FPS, tDone = GULP[1] / FPS;
        const step = travel([[0.2, 1.4], [0.2, 0.7]], t - tOff + 0.3, { speed: 0.8 });
        this.person(t < tTake ? "odyBowl" : "ody", add(CAVE, step.pos.x, 0, step.pos.z), v, t, { heading: [0, -1], seed: 1, idle: false, pose: t < tOff - 0.3 ? {} : t < tTake ? { ...travelPose(step), arm: "hold" } : { arm: t < tTake + 0.4 ? "mid" : "down" } });
        const gPose: Partial<CyPose> = t < tTake - 0.5 ? { lean: 1 } : t < tDrink ? { arms: "forward", lean: 2 } : t < tDone ? { arms: "drink", eye: "up" } : { arms: "down", eye: "drunk", mouth: "grin" };
        this.giant(G1, v, t, { heading: [0, 1], pose: gPose });
        crew(v, [[-2.8, 2.0, [0.3, -1]], [2.6, 2.4, [-0.3, -1], { expr: "shock" }]]);
        break;
      }
      case "name": {                                                          // the giant leans down, wobbly; Odysseus answers
        const base = view(add(CAVE, -1.6, 0.9, 7.6), add(CAVE, 0.3, 2.6, -1.8), 44);
        v = push(base, u, 1.0, EASE.out);
        cave(1, v3(0.3, 0.45, 0.85).normalize());
        const sway = Math.round(Math.sin(t * 2.2));
        this.giant(add(CAVE, 0.4 + 0.05 * Math.sin(t * 1.3), 0, -3.4), v, t, { heading: [0.12, 1], pose: { lean: 2 + (sway > 0 ? 1 : 0), eye: "drunk", mouth: f > W[4][1] && f < W[4][4] + 8 ? "talk" : "grin" } });
        const nT = W[4][5] / FPS;
        this.person("ody", O1, v, t, { heading: [0.1, -1], seed: 1, pose: keyed([{ t: 0, nod: 0 }, { t: nT - 0.15, arm: "mid", expr: "talk" }, { t: nT + 0.4, expr: "smug" }, { t: nT + 1.4, arm: "down" }], t) });
        crew(v, [[-2.2, 2.7, [0.3, -1], { crouch: 1 }]]);
        break;
      }
      case "fall": {                                                          // he passes out: topples back and lands
        const base = view(add(CAVE, 3.0, 1.6, 7.4), add(CAVE, -1.4, 1.8, -3.6), 54);
        v = creep(base, u, 0.05);
        const tF = TOPPLE / FPS, tL = THUMP / FPS, q = clamp01((t - tF) / (tL - tF)), roll = (Math.PI / 2) * q * q;
        if (f >= THUMP && f < THUMP + 12) v = shake(v, t, tL, { amp: 0.06, dur: 0.4 });
        cave(1, v3(-0.4, 0.5, 0.75).normalize());
        this.giant(add(CAVE, 0.4, 0.6 * q, -3.4), v, t, { facing: "side", mirror: false, roll: roll, pose: { eye: t < tF ? "drunk" : "closed", mouth: t < tL ? "grin" : "snore", lean: t < tF ? 2 : 0, arms: q > 0 && q < 1 ? "out" : "down" } });
        this.person("ody", O1, v, t, { heading: [0.1, -1], seed: 1, pose: { crouch: t > tL ? 1 : 0, expr: t > tF ? "shock" : "neutral" } });
        crew(v, [[-3.4, 1.2, [0.3, -1], { crouch: t > tL ? 2 : 0 }], [2.4, 2.2, [-0.2, -1]]]);
        break;
      }
      case "fire": {                                                          // the stake's point in the coals, glowing hotter
        const base = view(add(CAVE, 1.4, 1.0, 3.2), add(CAVE, -1.9, 0.35, -0.8), 36);
        v = push(base, u, 0.7, EASE.linear);
        cave(1.05, v3(0.6, 0.45, 0.65).normalize(), add(CAVE, 0, 0, 0), 0.62);
        this.cInf = 10;
        const heat = smooth(W[5][7], W[5][14] + 6, f);
        this.stakeObj.visible = true; this.stakeObj.position.set(CAVE.x - 2.9, 0.3, -0.25); this.stakeObj.rotation.set(0.04 * Math.sin(t * 3), 0.25, -0.08 + 0.02 * Math.sin(t * 2));
        this.tipMat.color.setRGB(0.4 + 3.2 * heat, 0.2 + 1.7 * heat, 0.08 + 0.55 * heat);
        this.person("ody", add(CAVE, -4.6, 0, -0.1), v, t, { heading: [1, -0.1], seed: 1, pose: { crouch: 2, arm: "hold" } });
        crew(v, [[-3.3, -3.4, [0.3, 1], { crouch: 1 }], [0.9, -4.8, [-0.2, 1]]]);
        this.giant(add(CAVE, 2.8, 0.6, -6.8), v, t, { facing: "side", roll: Math.PI / 2, pose: { eye: "closed", mouth: "snore" } });
        break;
      }
      case "charge": {                                                        // they lift it and run at the sleeping head (backlit by the fire)
        const q = 0.35 * u + 0.65 * EASE.in(u), x0 = -3.6 + 2.2 * q;          // the stake's tip x (cave local), at hip height
        v = truck(view(add(CAVE, -1.6, 1.2, -13.4), add(CAVE, -1.6, 0.9, -5.6), 52), u, 0.4, EASE.inOut, false);
        cave(1, v3(0.3, 0.5, -0.8).normalize());
        this.stakeObj.visible = true; this.stakeObj.position.set(CAVE.x + x0 - 1.0, 0.95 - 0.12 * q, -5.65); this.stakeObj.rotation.set(0, 0, -0.08);
        this.tipMat.color.setRGB(3.6, 1.9, 0.62);
        const runners: [string, number, number][] = [["c1", -0.15, -5.95], ["ody", -0.75, -5.3], ["c2", -1.4, -5.95], ["c3", -2.0, -5.3], ["c4", -2.7, -5.9]];
        runners.forEach(([lk, dx, z], i) => this.person(lk, add(CAVE, x0 - 0.6 + dx, 0, z), v, t, { heading: [1, 0], seed: 30 + i, idle: false, pose: { frame: Math.floor((x0 + 10) / (1.3 / 8)) + i * 2, steps: 8, run: true, arm: "mid", expr: "angry" } }));
        this.giant(add(CAVE, 4.3, 0.6, -5.7), v, t, { facing: "side", mirror: true, roll: -Math.PI / 2, pose: { eye: "closed", mouth: "snore" } });
        break;
      }
      case "react": {                                                         // CUT on "eye": he bolts upright, hands over his face, roars
        const base = view(add(CAVE, 0.4, 0.8, 7.4), add(CAVE, 0.3, 2.6, -3.0), 44);
        v = shake(creep(base, u, 0.04), t, a / FPS, { amp: 0.09, dur: 0.7 });
        cave(1.05, v3(-0.4, 0.5, 0.75).normalize());
        this.giant(add(CAVE, 0.3, 0, -3.4), v, t, { heading: [0, 1], pose: { sit: tl < 0.5, arms: "cover", mouth: "roar", lean: tl < 0.15 ? 1 : 0 } });
        const sc = (i: number, x: number, z: number) => this.person(CREW[i], add(CAVE, x - 0.8 * smooth(0, 0.6, tl), 0, z + 1.2 * smooth(0, 0.6, tl)), v, t, { heading: [-0.3, 1], seed: 40 + i, idle: false, pose: { frame: Math.floor(tl * 9), run: true, expr: "shock" } });
        sc(0, -2.4, 0.4); sc(1, 2.8, 0.2); sc(2, -1.2, 1.4);
        break;
      }
      case "outside": {                                                       // night: the neighbours come running to the stone
        const base = view(add(COVE, 3.5, TERR + 7.5, -5.0), add(COVE, -4.4, TERR + 2.5, -17.8), 50);
        v = crane(base, u, -5.2, 0.0, EASE.inOut);
        night(add(COVE, -3, TERR, -17));
        const routes: [V2[], number][] = [[[[-8.6, -15.4], [-2.6, -17.2]], 1], [[[-9.6, -16.9], [-1.6, -18.6]], 2]];
        routes.forEach(([pts, vv], i) => {
          const tr = travel(pts, tl - i * 0.3, { speed: 2.0 });
          const asking = !tr.moving && i === 0 && f > W[6][7] - 4;
          this.giant(v3(tr.pos.x, TERR, tr.pos.z), v, t, { heading: tr.moving ? tr.heading : [0.5, -1], pose: { v: vv, frame: tr.moving ? Math.floor(tr.dist / 0.4) : -1, mouth: asking ? "talk" : "shut", arms: asking ? "out" : "down" } });
          if (i === 0) this.torch(v3(tr.pos.x, TERR + 0.45, tr.pos.z), cam, t, 5, 1.2, 1.2);
        });
        break;
      }
      case "roar": {                                                          // inside: he roars through the stone; the men hide
        const base = view(add(CAVE, -4.4, 1.4, -1.6), add(CAVE, 0.6, 3.0, 8.4), 46);
        v = creep(base, u, 0.05);
        if (f < SHOUT1 + 14) v = shake(v, t, SHOUT1 / FPS, { amp: 0.05, dur: 0.45 });
        else if (f >= SHOUT2 && f < SHOUT2 + 14) v = shake(v, t, SHOUT2 / FPS, { amp: 0.05, dur: 0.45 });
        cave(0.95, v3(0.25, 0.5, -0.82).normalize());
        this.giant(add(CAVE, 1.2, 0, 7.0), v, t, { heading: [0.35, 1], pose: { arms: "push", eye: "closed", mouth: (f > SHOUT1 && f < SHOUT1 + 22) || (f > SHOUT2 && f < LE[7] + 2) ? "roar" : "shut" } });
        crew(v, [[-2.6, 4.6, [0.4, 1], { crouch: 2, expr: "shock" }], [-3.4, 4.0, [0.5, 1], { crouch: 2 }]]);
        this.person("ody", add(CAVE, -2.0, 0, 5.2), v, t, { heading: [0.3, -1], seed: 1, pose: { crouch: 1, expr: "smug" } });
        break;
      }
      case "leave": {                                                         // night: they shrug, "pray to your father", and leave
        const base = view(add(COVE, 6.4, TERR + 1.4, -9.6), add(COVE, -1.5, TERR + 2.6, -17.8), 46);
        v = push(base, u, -0.6, EASE.inOut);
        night(add(COVE, -3, TERR, -17));
        const tShrug = W[8][0] / FPS, tPray = W[8][7] / FPS, tGo = W[8][11] / FPS;
        const g1 = travel([[-2.6, -17.2], [-15, -14.0]], t - tGo, { speed: 1.4 }), g2 = travel([[-1.6, -18.6], [-15.5, -16.6]], t - tGo - 0.25, { speed: 1.3 });
        const going = t > tGo;
        this.giant(v3(g1.pos.x, TERR, g1.pos.z), v, t, { heading: going && g1.moving ? g1.heading : t > tShrug + 1.6 ? [0.8, -0.4] : [0.5, 0.6], pose: { v: 1, frame: going && g1.moving ? Math.floor(g1.dist / 0.4) : -1, arms: t > tShrug && t < tShrug + 1.6 ? "shrug" : "down", mouth: t > tShrug && t < tShrug + 1.5 ? "talk" : "shut" } });
        const pointing = !going && t > tPray - 0.4;
        this.giant(v3(g2.pos.x, TERR, g2.pos.z), v, t, { ...(pointing ? { facing: "front" as const, mirror: false } : {}), heading: going && g2.moving ? g2.heading : [-0.6, 0.5], pose: { v: 2, frame: going && g2.moving ? Math.floor(g2.dist / 0.4) : -1, arms: t > tPray - 0.15 && t < tGo ? "point" : "down", mouth: t > tPray && t < tPray + 1.0 ? "talk" : "shut" } });
        if (!going) this.torch(v3(g1.pos.x, TERR + 0.45, g1.pos.z), cam, t, 5, 1.2, 1.2);
        break;
      }
      case "dawn": {                                                          // dawn: the stone rolled aside, he sits at the door, the flock files out
        const base = view(add(COVE, 9.0, TERR + 3.0, -6.5), add(COVE, -0.6, TERR + 1.8, -19.4), 44);
        v = push(base, u, 1.0, EASE.out);
        this.setLight("dawn", "fair", scene, add(COVE, 0, TERR, -17), DAWN_SUN, 16);
        this.giant(SEAT, v, t, { heading: [1, 0.25], pose: { sit: true, arms: tl > 1.6 ? "feel" : "out", eye: "closed" } });
        this.flock(v, [[-0.3, -23.5], [-0.45, -18.5], [0.2, -14.2], [pathX(-12) + 0.4, -12]], tl + 4.0, 9, { y: () => TERR, speed: 0.8, spacing: 1.1, spread: 0.4 });
        break;
      }
      case "feel": {                                                          // his hand passes over the backs
        const base = view(add(COVE, 4.6, TERR + 1.5, -15.2), add(COVE, -0.9, TERR + 1.4, -20.4), 42);
        v = push(base, u, 0.6, EASE.out);
        this.setLight("dawn", "fair", scene, add(COVE, 0, TERR, -18), DAWN_SUN, 14);
        this.giant(SEAT, v, t, { heading: [1, 0.25], pose: { sit: true, arms: "feel", eye: "closed", mouth: "shut" } });
        this.flock(v, [[-0.35, -23.5], [-0.5, -18.0], [0.2, -13.0]], tl + 4.4, 8, { y: () => TERR, speed: 0.75, spacing: 1.25, spread: 0.15 });
        break;
      }
      case "under": {                                                         // low, side-on: three by three, a man under the middle one
        const base = view(add(COVE, 5.4, TERR + 0.32, -15.8), add(COVE, -0.4, TERR + 0.45, -16.6), 40);
        v = truck(base, u, -1.2, EASE.inOut, true);
        this.setLight("dawn", "fair", scene, add(COVE, 0, TERR, -17), DAWN_SUN, 12); this.cInf = 9;
        for (let g = 0; g < 3; g++) for (let j = 0; j < 3; j++) {
          const tr = travel([[-0.4, -24.5], [-0.45, -18.5], [0.4, -8]], tl + 9.4 - g * 2.6 - (j === 1 ? 0 : 0.1 * j), { speed: 0.75 });
          const x = tr.pos.x + (j - 1) * 0.66, z = tr.pos.z + (j - 1) * 1.15;
          this.sheep(v3(x, TERR, z), v, tr.heading, tr.dist, { under: j === 1, dark: (g + j) % 4 === 3 });
        }
        break;
      }
      case "ram": {                                                           // last: the big ram, Odysseus under it; the hand on its back
        const base = view(add(COVE, 5.3, TERR + 0.85, -16.8), add(COVE, -0.8, TERR + 1.5, -20.8), 42);
        v = creep(base, u, 0.06);
        this.setLight("dawn", "fair", scene, add(COVE, 0, TERR, -18), DAWN_SUN, 12); this.cInf = 9;
        const stop = 1.6, go = 2.5;
        this.giant(SEAT, v, t, { heading: [1, 0.25], pose: { sit: true, arms: "feel", eye: "closed", mouth: tl > stop && tl < go ? "talk" : "shut" } });
        const tr = travel([[-0.35, -22.4], [-0.5, -20.7]], tl, { speed: 0.9 }), tr2 = travel([[-0.5, -20.7], [0.4, -13]], tl - go, { speed: 0.8 });
        const rp = tl < go ? tr : tr2;
        this.sheep(v3(rp.pos.x, TERR, rp.pos.z), v, tl < go ? [0, 1] : rp.heading, rp.dist + (tl < go ? 0 : 3), { ram: true, under: true, moving: rp.moving });
        break;
      }
      case "sea": {                                                           // the ship rows off; Odysseus at the stern shouts his name
        const zs = SEA0 + 1.2 * tl;
        this.shipSea.visible = true;
        this.shipSea.position.set(6, -0.75, zs); this.shipSea.rotation.set(0.02 * Math.sin(t * 1.3), -Math.PI / 2, 0.035 * Math.sin(t * 0.9));
        const O = v3(6, 0.35, zs - 6.9);
        const base = view(v3(15.5, 2.3, zs - 2.6), add(O, 0, 1.0, 0.4), 40);
        v = creep(base, u, 0.05);
        this.setLight("day", "fair", scene, O, SUN, 14);
        const tS = W[11][6] / FPS;
        this.person("ody", O, v, t, { heading: [0.2, -1], seed: 1, pose: t < tS - 0.2 ? { arm: "down" } : { arm: "both", expr: "shock" } });
        for (let i = 0; i < 6; i++) this.person(CREW[i % 5], v3(6 + (i % 2 ? 0.75 : -0.75), 0.15, zs - 4.4 + Math.floor(i / 2) * 1.45), v, t, { heading: [0, -1], seed: 50 + i, pose: { sit: true, lean: Math.sin(t * 4.2 + i) > 0 ? 1 : 0 } });
        break;
      }
      case "pray": {                                                          // long lens back to the cliff: he raises his arms to his father
        const zs = SEA0 + 1.2 * ((a - SHOTS[19][1]) / FPS + tl);
        this.shipSea.visible = true; this.shipSea.position.set(6, -0.75, zs); this.shipSea.rotation.set(0, -Math.PI / 2, 0.035 * Math.sin(t * 0.9));
        const Gp = add(COVE, -5.5, H(-5.5, -23.2), -23.2);
        const base = view(v3(5.4, 2.4, zs - 7), add(Gp, 0, 2.6, 0), 9);
        v = creep(base, u, 0.04);
        const dk = smooth(0.2, 1, u);
        this.setLight("storm", null, scene, Gp, SUN, 14, 1 - 0.25 * dk); this.skyP = null;
        this.skyMat.uniforms.top.value.copy(untone(LIGHTS.day.top).lerp(untone("#262c3c"), dk)); this.skyMat.uniforms.hor.value.copy(untone(LIGHTS.day.hor).lerp(untone("#545e6e"), dk));
        this.giant(Gp, v, t, { heading: [0.1, 1], pose: { arms: tl > 0.3 ? "up" : "out", eye: "closed", mouth: tl > 0.5 ? "roar" : "shut" } });
        this.cInf = 5;
        break;
      }
      case "storm": {                                                         // crane up over the ship as the storm rolls in
        const zs = SEA0 + 1.2 * ((a - SHOTS[19][1]) / FPS + tl);
        this.shipSea.visible = true; this.shipSea.position.set(6, -0.75, zs); this.shipSea.rotation.set(0.05 * Math.sin(t * 1.6), -Math.PI / 2, 0.09 * Math.sin(t * 1.1));
        const S0 = v3(6, 0.5, zs);
        const base = view(add(S0, 7.5, 1.4, 6.5), add(S0, 0, 0.8, 0), 44);
        v = crane(base, u, 7.5, 0, EASE.inOut);
        const fl = Math.max(f >= BOLT && f < BOLT + 5 ? [1, 0.35, 0.9, 0.25, 0][f - BOLT] : 0, f >= BOLT2 && f < BOLT2 + 5 ? [0.8, 0.3, 0.7, 0.2, 0][f - BOLT2] : 0);
        this.flash = fl;
        this.setLight("storm", STORM_SKY, scene, S0, SUN, 16, 1 + 1.4 * fl);
        this.person("ody", v3(6, 0.35, zs - 6.9), v, t, { heading: [0, 1], seed: 1, pose: { expr: "shock" } });
        for (let i = 0; i < 6; i++) this.person(CREW[i % 5], v3(6 + (i % 2 ? 0.75 : -0.75), 0.15, zs - 4.4 + Math.floor(i / 2) * 1.45), v, t, { heading: [0, -1], seed: 50 + i, pose: { sit: true, lean: Math.sin(t * 5.0 + i) > 0 ? 1 : 0 } });
        particles = rainIn(add(S0, -15, 10, -15), [90, 24, 90], 0.8);
        break;
      }
      default: {                                                              // the ending: iso, the tiny ship on the dark sea, pulling far back
        const zs = SEA0 + 40 + 1.2 * tl;
        this.shipSea.visible = true; this.shipSea.position.set(6, -0.75, zs); this.shipSea.rotation.set(0.05 * Math.sin(t * 1.6), -Math.PI / 2, 0.08 * Math.sin(t * 1.1));
        v = isoView(v3(6, 0, zs), 12 + 26 * EASE.inOut(u), [0.55, 0.9, 1]);
        this.setLight("storm", STORM_SKY, scene, v3(6, 0, zs), SUN, 20, 1 + 0.25 * smooth(0.6, 1, u));
        particles = rainIn(v3(6 + 0.55 * 14, 12, zs + 14), [110, 26, 110], 0.45);
        this.person("ody", v3(6, 0.35, zs - 6.9), v, t, { heading: [0, 1], seed: 1 });
        for (let i = 0; i < 6; i++) this.person(CREW[i % 5], v3(6 + (i % 2 ? 0.75 : -0.75), 0.15, zs - 4.4 + Math.floor(i / 2) * 1.45), v, t, { heading: [0, -1], seed: 50 + i, pose: { sit: true, lean: Math.sin(t * 5.0 + i) > 0 ? 1 : 0 } });
      }
    }
    // oars row while the ship is at sea
    if (this.shipSea.visible) this.oars.forEach((o) => { const s = o.userData.side as number, ph = t * (2 * Math.PI / 1.6); o.rotation.set(0, -s * Math.PI / 2 + 0.35 * Math.sin(ph), 0); o.rotateZ(-0.25 - 0.12 * Math.cos(ph)); });
    const isIso = v.fov === ISO_FOV;
    const inCave = v.pos.x > 300;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : 0.08;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    if (id === "pray" && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near = 60; fg.far = 300; }
    applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    // water: the Aegean (clear blue), COVE only (the box keeps the cave dry)
    const nightW = this.Lcur === LIGHTS.night || this.Lcur.top === LIGHTS.night.top;
    setWater({ y: 0, min: [-300, -10], max: [300, 600], col: id === "storm" || id === "end" ? "#22414e" : nightW ? "#0e2236" : "#1d6680", abs: [0.42, 0.15, 0.1], caust: 0.4, steps: 12 }, t);
    this.surf.update({ top: this.Lcur.top, hor: this.Lcur.hor, sunDir: this.sunDir, flow: [0.05, 0.12], t, port: false, deep: "#1d4a5c", foam: id === "storm" || id === "end" ? 3 : 1 });
    this.surf.setObstacles([]);
    const wx = this.weather.update(f, cam, inCave ? null : this.skyP, { sunDir: this.sunDir, hor: untone(this.Lcur.hor), seed: k + 1 });
    if (this.flash > 0.5) { const w = this.weather as unknown as { bolt: THREE.Mesh }; const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(); w.bolt.visible = true; w.bolt.position.copy(cam.position).addScaledVector(fwd, 1100).setY(260); w.bolt.scale.setScalar(80); w.bolt.quaternion.copy(cam.quaternion); }
    this.flash = Math.max(this.flash, wx.flash);
    this.parts.update(f, cam, particles.kind, { center: particles.center, density: particles.density ?? 1, box: particles.box });
    for (const ac of [...this.A, ...this.G, ...this.S]) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.roll) ac.mesh.rotateZ(ac.roll);
    }
    for (const d of this.flames) if (d.mesh.visible) d.mesh.rotation.set(0, Math.atan2(cam.position.x - d.mesh.position.x, cam.position.z - d.mesh.position.z), 0);
    return v;
  }
}

const Inner: React.FC<{ onFlash?: (k: number) => void }> = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(), []);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.9, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.5),
  }), []);
  useEffect(() => { scene.fog = new THREE.Fog(0xffffff, 60, 400); return () => { scene.fog = null; }; }, [scene]);
  const v = world.update(f, camera as THREE.PerspectiveCamera, scene);
  fx.lens.focus = v.focus; fx.lens.cInf = v.fov === ISO_FOV ? 4 : world.cInf;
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

/** the planned lightning flashes as a white overlay (frames) */
const flashAt = (f: number) => Math.max(f >= BOLT && f < BOLT + 5 ? [1, 0.35, 0.9, 0.25, 0][f - BOLT] : 0, f >= BOLT2 && f < BOLT2 + 5 ? [0.8, 0.3, 0.7, 0.2, 0][f - BOLT2] : 0);

export const NobodyShort: React.FC<{ noPops?: boolean }> = ({ noPops }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.08, far: 3000 }}>
        <Inner />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "#e8eef8", opacity: 0.35 * flashAt(f), pointerEvents: "none" }} />
      {!noPops && <PopUps f={f} pops={POPS} />}
    </AbsoluteFill>
  );
};
