// "Operation Neptune Spear" (Abbottabad, 2 May 2011; from the user's brief) - pixel-3d-short (1080x1920). One world, sets
// far apart: COMPOUND (the walled compound in Abbottabad and the town round it), OFFICE (a CIA desk and corkboard),
// BRIEF (a dim briefing room: the compound's scale model on the table, a relief map, a wall screen), RIDGE (a moonless pine
// ridge), HOUSE (inside the main house: the stairwell to the third floor; a room with drives), SEA (open ocean at grey
// dawn, the carrier far away). Shots are anchored to words (timing.ts) and cut 2 frames before their word.
// Palette: near-black + slate blue, night-vision green for the raid (nvg.ts, per shot), ONE amber accent.
// Violence rule + the brief: nobody is shown hit; gunfire = muzzle light off walls seen from behind the team; the killing
// is a cut to black and the radio call; "with his body" = a helicopter lifting away. No real person drawn recognisably.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES } from "./grade";
import { NightVisionEffect } from "./nvg";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { spriteMaterial, spriteDepth } from "./spriteshade";
import { SPR_W, SPR_H, PX_M, charFrame, puffTex, spriteTex, hash, blinkAt, Look, Pose, Facing, PixelPen } from "./sprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { View, isoView, ISO_FOV, view, applyView, prog, EASE, push, truck, crane, pan, creep, handheld, shake } from "./cams";
import { facingFor, idlePose, travel, travelPose, V2 } from "./motion";
import { gumTree } from "./outback";
import { conifer } from "./siberia";
import * as A from "./abbottabad";
import { Weather, Particles, weatherLight, SkyPreset, SkyLight, ParticleKind } from "./weather";
import { PopUps, PopSpec, GLYPHS, textW } from "./popups";
import { W, LE, TOTAL } from "./timing";
import { RADIO, RADIO_A } from "./radio";

export const NEPTUNE_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "hook2" | "file" | "board" | "map" | "model" | "trash" | "window" | "brief" | "ridge" | "flyby" | "arrive"
  | "crash" | "safe" | "go" | "guest" | "main" | "stairs" | "third" | "black" | "drives" | "fire" | "lift" | "sea" | "end";
export const BLACK_AT = LE[11] + 12;                    // cut to black after "Third floor."
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["hook2", at(0, 5)], ["file", at(1)], ["board", at(2)], ["map", at(3)], ["model", at(4)], ["trash", at(4, 8)],
  ["window", at(5)], ["brief", at(6)], ["ridge", at(7)], ["flyby", at(8)], ["arrive", at(8, 3)], ["crash", at(9)],
  ["safe", at(10)], ["go", at(10, 6)], ["guest", at(11)], ["main", at(11, 4)], ["stairs", at(11, 8)], ["third", at(11, 11)],
  ["black", BLACK_AT], ["drives", at(13)], ["fire", at(13, 5)], ["lift", at(13, 9)], ["sea", at(14)], ["end", at(15)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// events shared with the sound script (frames)
export const VANISH = W[1][6] - 2;                     // the silhouette fades off the card ("vanished")
export const STRING = W[2][4] - 2;                     // the string to the courier card lights ("courier")
export const HL_WALLS = W[4][1] - 2, HL_WIRE = W[4][3] - 2, HL_PHONE = W[4][5] - 2;
export const NOD = W[6][2] - 1;                        // "ordered"
export const IMPACT = W[9][1];                         // "crashes": the helicopter hits
export const FLASHES = [0, 4, 7, 15, 19, 34].map((d) => at(11) + 8 + d);     // muzzle light at the guesthouse
export const STAIR_FLASH = [at(11, 8) + 14, at(11, 8) + 18];
export const DROP = [W[13][4] - 4, W[13][4] + 10];     // drives into the bag ("drives")
export const BOOM = W[13][5] + 2;                      // the fireball ("destroy")
export const LIFT = W[13][9] - 2;                      // the helicopter lifts ("and fly out")
export const NINE_AT = W[15][0] - 4, MORPH_AT = W[15][5] - 2;
const DIP_SEA = SHOTS.find((s) => s[0] === "sea")![1];

export const POPS: PopSpec[] = [
  { kind: "tag", lines: ["DRAMATIZATION"], a: 14, b: 118, x: 540, y: 330, px: 4, accent: RAMPS.amber[3] },
  { kind: "tag", lines: ["ABBOTTABAD, PAKISTAN"], a: W[3][6] - 2, b: W[3][6] + 96, x: 540, y: 420, px: 6, accent: RAMPS.amber[3] },
  { kind: "tag", lines: ["MAY 2, 2011 · 00:30 LOCAL"], a: W[7][0] - 2, b: W[7][0] + 100, x: 540, y: 420, px: 5, accent: RAMPS.amber[3] },
  { kind: "tag", lines: ["DRAMATIZATION"], a: at(9) + 4, b: at(9) + 92, x: 540, y: 330, px: 4, accent: RAMPS.amber[3] },
  { kind: "tag", lines: ["GERONIMO EKIA"], a: W[12][4] - 2, b: LE[12] + 26, x: 540, y: 640, px: 7, accent: RAMPS.amber[3], cps: 1.2 },
];

// ------------------------------------------------------------------ helpers
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const add = (c: THREE.Vector3, x: number, y: number, z: number) => v3(c.x + x, c.y + y, c.z + z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

const C = v3(0, 0, 0), OFF = v3(400, 0, 0), BRF = v3(800, 0, 0), RDG = v3(1300, 0, 0), HSE = v3(1700, 0, 0), SEA = v3(3200, 0, 0);
const S2 = 2 * VOX;                                    // 0.18 m: buildings at scale 2
// the compound (metres, COMPOUND local; x east, z south)
const WALL_H = 24 * S2;                                // 4.32 m (+ coping)
const MAIN = v3(12, 0, -8), GUEST = v3(-18, 0, -12), PIT = v3(20, 0, 14), POLE = v3(8, 0, 31);
const gx = (vx: number, W0: number) => (vx + 0.5 - W0 / 2) * S2;  // grid x (scale 2) -> metres from the grid centre
const DOOR = v3(MAIN.x + gx(A.HOUSE.DOOR.x + 3, A.HOUSE.W), 0, MAIN.z + A.HOUSE.D / 2 * S2);
const THIRD = v3(MAIN.x + gx(A.HOUSE.THIRD.x, A.HOUSE.W) + 0.1, A.HOUSE.THIRD.y * S2 + 0.6, MAIN.z + gx(A.HOUSE.THIRD.z + 3, A.HOUSE.D));
const GDOOR = v3(GUEST.x, 0, GUEST.z + 34 / 2 * S2);
/** the stairwell's walking height (m) at z (m from the grid's z 0): flight 1 (17 steps of 3 x 2 voxels from z 2), the
 *  landing at 34 voxels, flight 2 from z 67 to the third-floor landing at 68 (a linear ramp ran into flight 2) */
const stairY = (zm: number) => {
  const zv = zm / VOX, step = (z0: number) => Math.min(17, Math.max(0, Math.floor((zv - z0) / 3) + 1));
  return (zv < 2 ? 0 : zv < 67 ? step(2) * 2 : 34 + step(67) * 2) * VOX;
};
const CRASH = v3(-17, 0, 13.4);                        // the downed helicopter (nose north, tail on the south wall)
const H2PAD = v3(6, 0, -36);                           // the second helicopter's landing spot (the field north of the walls)
const NEIGH: [number, number, number, number][] = [    // town houses: x, z, ry, seed
  [-42, 40, Math.PI, 1], [-28, 39, Math.PI, 2], [-14, 40, Math.PI, 3], [0, 39, Math.PI, 4], [14, 40, Math.PI, 5], [28, 39, Math.PI, 6], [42, 40, Math.PI, 7],
  [50, -30, -Math.PI / 2, 8], [50, -12, -Math.PI / 2, 9], [50, 6, -Math.PI / 2, 10], [50, 22, -Math.PI / 2, 11],
  [-52, -20, Math.PI / 2, 12], [-52, 0, Math.PI / 2, 13], [-52, 20, Math.PI / 2, 14],
];
const WIRE_TO: [number, number][] = [[0, 39], [14, 40], [28, 39]];

// ------------------------------------------------------------------ cast
const seal = (seed: number): Look => ({
  skin: hash(seed, 1) < 0.3 ? "skin2" : "skin", hair: "hairBk", hairStyle: "short", top: "khaki", bottom: "khaki", shoes: "namako",
  hat: { kind: "nvg", ramp: hash(seed, 2) < 0.5 ? "khaki" : "namako" }, vest: "namako", held: "carbine",
});
const suit = (seed: number): Look => ({
  skin: hash(seed, 1) < 0.35 ? "skin2" : "skin", hair: hash(seed, 2) < 0.3 ? "grey" : "hairBk", hairStyle: hash(seed, 3) < 0.3 ? "bald" : "short",
  top: (["namako", "grey", "slate", "indigo"] as const)[Math.floor(hash(seed, 4) * 4)], bottom: "namako", shoes: "ink", tie: (["slate", "indigo", "grey"] as const)[Math.floor(hash(seed, 5) * 3)],
});
const LOOKS: Record<string, Look> = {
  chief: { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "namako", bottom: "namako", shoes: "ink", tie: "slate" },
};
for (let i = 0; i < 10; i++) { LOOKS["s" + i] = seal(i + 3); LOOKS["u" + i] = suit(i + 20); }

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; roll: number };
const makeActor = (root: THREE.Object3D): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), mat);
  mesh.geometry.translate(0, (SPR_H * PX_M) / 2, 0);
  mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false;
  root.add(mesh);
  return { mesh, mat, dmat, roll: 0 };
};

// ------------------------------------------------------------------ light presets
type L2 = SkyLight & { tint: [number, number, number]; shadows: boolean };
const LIGHTS: Record<string, L2> = {
  night: { lit: [0.42, 0.5, 0.76], shade: [0.13, 0.15, 0.26], lift: [0.025, 0.03, 0.05], top: "#04060e", hor: "#182038", fog: ["#121a2e", 40, 280], sun: 1.0, tint: [0.6, 0.66, 0.9], shadows: false },
  nv: { lit: [0.82, 0.82, 0.82], shade: [0.2, 0.2, 0.22], lift: [0.03, 0.03, 0.03], top: "#07080b", hor: "#14171c", fog: ["#121418", 70, 360], sun: 1.3, tint: [0.95, 0.95, 0.95], shadows: true },
  nvIn: { lit: [0.52, 0.52, 0.52], shade: [0.15, 0.15, 0.16], lift: [0.025, 0.025, 0.025], top: "#0a0b0d", hor: "#0a0b0d", fog: ["#0c0d10", 5, 22], sun: 1.1, tint: [0.95, 0.95, 0.95], shadows: false },
  lamp: { lit: [1.22, 1.06, 0.86], shade: [0.13, 0.11, 0.12], lift: [0.02, 0.016, 0.016], top: "#0b090b", hor: "#0b090b", fog: ["#0d0a0b", 2.5, 9], sun: 2.0, tint: [1.05, 0.92, 0.8], shadows: true },
  room: { lit: [0.88, 0.95, 1.18], shade: [0.13, 0.14, 0.2], lift: [0.02, 0.022, 0.03], top: "#06070b", hor: "#06070b", fog: ["#07080d", 5, 18], sun: 1.6, tint: [0.84, 0.88, 1.0], shadows: true },
  dawn: { lit: [0.98, 0.99, 1.04], shade: [0.55, 0.57, 0.63], lift: [0.05, 0.05, 0.06], top: "#56606f", hor: "#a6aab0", fog: ["#9da2a9", 120, 2600], sun: 0.7, tint: [0.92, 0.93, 0.96], shadows: false },
};
const MOON = v3(0.45, 0.75, 0.5).normalize();          // NV key: a high soft key so the shapes read (IR illuminators)
const LAMP = v3(-0.35, 0.85, 0.4).normalize();
const SCREEN = v3(0.1, 0.55, -0.83).normalize();
const SUN_DAWN = v3(0.6, 0.25, -0.75).normalize();

// ------------------------------------------------------------------ pixel textures (documents, board, screen)
const AM = RAMPS.amber, CR = RAMPS.cream, MU = RAMPS.mustard, GRY = RAMPS.grey, INK = RAMPS.ink, WOOD = RAMPS.wood;
/** blank head-and-shoulders silhouette (never a face) */
const silhouette = (p: PixelPen, x: number, y: number, w: number, h: number, c: string) => {
  const cx = x + w / 2;
  p.ell(cx - 0.5, y + h * 0.36, w * 0.2, h * 0.22, c);
  p.ell(cx - 0.5, y + h * 1.0, w * 0.46, h * 0.38, c);
};
const fileTex = (blank: boolean) => spriteTex(blank ? "nep|file0" : "nep|file1", 72, 50, (p) => {
  p.rect(0, 0, 72, 50, MU[1]); p.rect(1, 1, 70, 48, MU[2]);                       // the open folder
  p.rect(3, 4, 31, 42, CR[3]); p.rect(37, 3, 33, 44, CR[4]);                      // left: a card; right: a page
  p.rect(8, 8, 21, 25, GRY[3]); p.rect(8, 8, 21, 1, GRY[4]);                      // the photo
  if (!blank) { silhouette(p, 8, 8, 21, 25, GRY[1]); } else { p.rect(17, 17, 3, 1, GRY[2]); p.rect(19, 18, 1, 2, GRY[2]); p.set(18, 21, GRY[2]); }
  p.rect(8, 33, 21, 25 - 25, GRY[3]);
  for (let y = 37; y < 44; y += 3) p.rect(7, y, 14 + ((y * 7) % 8), 1, GRY[2]);
  p.rect(26, 2, 2, 9, GRY[2]);                                                     // paper clip
  for (let k = 0; k < 13; k++) {                                                    // text lines + redaction bars
    const y = 7 + k * 3, red = k === 2 || k === 3 || k === 6 || k === 9 || k === 10;
    if (red) p.rect(40, y - 1, 12 + ((k * 13) % 15), 2, INK[0]); else p.rect(40, y, 20 + ((k * 11) % 9), 1, GRY[3]);
  }
  p.rect(56, 41, 11, 4, AM[2]); p.rect(57, 42, 9, 2, CR[4]);                     // a stamp box (no words)
}, false);
// corkboard: 108 x 70 px at 0.015 m (1.62 x 1.05 m). Cards with silhouettes; the courier card has a "?"; pins; string.
const CARDS: [number, number, number][] = [[8, 8, 0], [32, 18, 1], [58, 6, 0], [82, 14, 2], [14, 40, 1], [44, 44, 3], [76, 42, 0]];  // x, y, kind (3 = the courier)
const PINS = CARDS.map(([x, y]) => [x + 6, y + 1] as [number, number]);
const boardTex = () => spriteTex("nep|board", 108, 70, (p) => {
  p.rect(0, 0, 108, 70, WOOD[1]); p.rect(2, 2, 104, 66, RAMPS.ochre[2]);
  for (let y = 2; y < 68; y++) for (let x = 2; x < 106; x++) if (hash(Math.floor(x / 2) * 0.7, Math.floor(y / 2) * 1.3) < 0.28) p.set(x, y, RAMPS.ochre[1]);
  CARDS.forEach(([x, y, k], i) => {
    p.rect(x, y, 13, 17, CR[4]); p.rect(x + 1, y + 16, 12, 1, CR[2]);
    if (k === 2) { for (let r = 0; r < 5; r++) p.rect(x + 2, y + 3 + r * 3, 7 + ((r * 5) % 4), 1, GRY[3]); }
    else { p.rect(x + 2, y + 2, 9, 10, GRY[3]); silhouette(p, x + 2, y + 2, 9, 10, GRY[1]); p.rect(x + 2, y + 13, 7, 1, GRY[2]); }
    if (k === 3) { p.rect(x + 2, y + 2, 9, 10, GRY[2]); p.rect(x + 4, y + 3, 4, 1, CR[4]); p.rect(x + 7, y + 4, 1, 2, CR[4]); p.rect(x + 5, y + 6, 2, 1, CR[4]); p.rect(x + 5, y + 7, 1, 1, CR[4]); p.rect(x + 5, y + 9, 1, 1, CR[4]); }
    void i;
  });
  const lines: [number, number][] = [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [3, 6]];
  for (const [a, b] of lines) if (!(b === 5)) p.line(PINS[a][0], PINS[a][1], PINS[b][0], PINS[b][1], RAMPS.cream[1]);
  PINS.forEach(([x, y]) => { p.rect(x - 1, y - 1, 2, 2, RAMPS.red[3]); });
}, false);
/** the strings that lead to the courier card (drawn on their own plane: they light amber on "courier") */
const stringTex = () => spriteTex("nep|string", 108, 70, (p) => {
  p.line(PINS[1][0], PINS[1][1], PINS[4][0], PINS[4][1], AM[4]); p.line(PINS[4][0], PINS[4][1], PINS[5][0], PINS[5][1], AM[4]);
  p.line(PINS[3][0], PINS[3][1], PINS[5][0], PINS[5][1], AM[4]);
}, false);
const screenTex = () => spriteTex("nep|screen", 56, 32, (p) => {
  p.rect(0, 0, 56, 32, RAMPS.slate[1]);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 56; x++) { const h = Math.sin(x * 0.21 + y * 0.13) + Math.sin(x * 0.07 - y * 0.29) + (32 - y) * 0.05; if (h > 1.4) p.set(x, y, RAMPS.slate[2]); if (h > 2.1) p.set(x, y, RAMPS.slate[3]); }
  for (let x = 0; x < 56; x += 7) p.rect(x, 0, 1, 32, RAMPS.slate[2]);
  for (let y = 0; y < 32; y += 7) p.rect(0, y, 56, 1, RAMPS.slate[2]);
  p.rect(37, 17, 2, 2, AM[3]);
}, false);

// ------------------------------------------------------------------ the world
type Built = { geo: THREE.BufferGeometry; grid: VoxelGrid };
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#ffffff", 2.0);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather; parts: Particles;
  A: Actor[] = [];
  puffs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  glows: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  heli: { g: THREE.Group; rotor: THREE.Object3D; tail: THREE.Object3D; disc: THREE.Mesh }[] = [];
  hl: { walls: THREE.MeshBasicMaterial; wire: THREE.MeshBasicMaterial; lines: THREE.MeshBasicMaterial };
  fileA: THREE.MeshLambertMaterial; fileB: THREE.MeshLambertMaterial; strMat: THREE.MeshBasicMaterial;
  trail: THREE.InstancedMesh; trailN = 0; pin: THREE.Mesh;
  driveObjs: THREE.Object3D[] = [];
  private cache = new Map<string, Built>();
  private na = 0; private np = 0; private ng = 0;
  private skyP: SkyPreset | null = "night"; private sunDir = MOON; private Lcur: SkyLight = LIGHTS.night;
  cInf = 7; nv = 0; gain = 1; black = 0;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const tile = (key: string, cols: string[], noise: (x: number, y: number) => number) => spriteTex(key, 16, 16, (p) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
    }, true);
    const ground = (w: number, d: number, c: THREE.Vector3, tex: THREE.Texture, y = 0, rep = 16 * VOX, parent: THREE.Object3D = R) => {
      const t = tex.clone(); t.repeat.set(w / rep, d / rep); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t }))); m.rotation.x = -Math.PI / 2; m.position.set(c.x, y, c.z); m.receiveShadow = true; parent.add(m); return m;
    };
    const PE = RAMPS.peat, KH = RAMPS.khaki, WH = RAMPS.wheat, SV = RAMPS.silver, CO = RAMPS.concrete, SL = RAMPS.slate, OL = RAMPS.olive;
    const earthT = tile("n|earth", [PE[3], KH[1], PE[3], KH[2], PE[4]], (x, y) => hash(Math.floor(x / 2) * 0.61 + 5, Math.floor(y / 2) * 0.47));
    const roadT = tile("n|road", [SV[1], SV[2], CO[1], SV[2], SV[3]], (x, y) => hash(x * 0.9 + 2, y * 0.7));
    const wheatT = tile("n|wheat", [WH[1], WH[2], KH[2], WH[2], WH[3]], (x, y) => (x % 4 === 0 ? 0.05 : 0.2 + 0.7 * hash(x * 0.3, Math.floor(y / 3) * 0.9)));
    const plotT = tile("n|plot", [PE[1], OL[2], PE[2], OL[3], OL[2]], (x, y) => (y % 4 < 2 ? 0.25 + 0.7 * hash(Math.floor(x / 2), y) : 0.05));
    const ST2 = RAMPS.steel;
    const seaT = tile("n|sea", [ST2[0], ST2[1], ST2[1], ST2[2], ST2[3]], (x, y) => { const d = hash(Math.floor((x + (y % 2) * 3) / 5) * 0.7 + 3, y * 1.3); return d < 0.12 ? 0.85 : d < 0.3 ? 0.62 : d < 0.7 ? 0.35 : 0.1; });
    const vm = this.vmat;

    // ---------------- COMPOUND (full size) + the town
    ground(700, 700, add(C, 0, 0, 0), wheatT, -0.02, 24 * VOX);
    ground(60, 44, C, earthT, 0.0);
    ground(140, 8, add(C, 0, 0, 27), roadT, 0.0); ground(8, 140, add(C, 36, 0, 0), roadT, 0.01);
    ground(30, 12, add(C, -38, 0, 0), earthT, 0.0); ground(22, 6, add(C, 17, 0, 9), plotT, 0.02);
    this.buildCompound(R, C, true);
    for (const [x, z, ry, s] of NEIGH) this.put(`town${s}`, () => A.townHouse(s, { storeys: s === 9 ? 2 : undefined, dish: s === 5 || s === 6 || s === 4 ? true : undefined }), add(C, x, 0, z), ry, 2, R, s);
    this.put("pole", () => A.pole(), add(C, POLE.x, 0, POLE.z), 0, 1, R, 3);
    this.wires(R, C, 1, null);
    const gums = [0, 1, 2].map((s) => gumTree(40 + s));
    [[-38, 30], [36, -28], [-45, -32], [24, 31], [-24, 31], [44, 30], [-8, -30], [32, 46]].forEach(([x, z], i) => this.put(`gum${i % 3}`, () => gums[i % 3], add(C, x, 0, z), i * 1.3, 2, R, 40 + (i % 3)));
    [[25, -18], [26, 18]].forEach(([x, z], i) => this.put(`gum${i}`, () => gums[i], add(C, x, 0, z), i * 2.1, 1.4, R, 40 + i));
    this.put("ridgeN", () => A.ridge(280, 70, 5), add(C, 0, -4, -300), 0, 8, R, 5);
    // the two helicopters (the crashed one + the second), rotors as children
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const body = this.obj("hawk", () => A.stealthHawk(), 7); body.scale.setScalar(2); g.add(body);
      const rotor = this.obj("rotor", () => A.hawkRotor(), 8); rotor.scale.setScalar(2);
      const rp = new THREE.Group(); rp.position.set(0, A.HAWK.MAST.y * S2, A.HAWK.MAST.z * S2); rp.add(rotor); g.add(rp);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(46 * S2, 40), new THREE.MeshBasicMaterial({ color: "#20242c", transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.1; rp.add(disc);
      const tail = this.obj("tailr", () => A.hawkTail(), 9); tail.scale.setScalar(2);
      const tp = new THREE.Group(); tp.position.set(-1.5 * S2 * 2 - 0.2, A.HAWK.TAIL.y * S2, A.HAWK.TAIL.z * S2); tp.add(tail); g.add(tp);
      g.visible = false; R.add(g); this.heli.push({ g, rotor: rp, tail: tp, disc });
    }

    // ---------------- OFFICE: a desk under a lamp, a file, the corkboard on the wall
    {
      const O = OFF;
      const floor = new VoxelGrid(60, 1, 40); floor.box(0, 0, 0, 60, 1, 40, (x, y, z) => ((x + z) % 9 === 0 ? RAMPS.namako[1] : RAMPS.namako[2]));
      this.put("offFloor", () => floor, add(O, 0, -VOX, 0), 0, 1, R, 1);
      const wall = new VoxelGrid(60, 34, 1); wall.box(0, 0, 0, 60, 34, 1, (x, y) => (y < 2 ? RAMPS.wood[1] : (x % 12 === 0 ? RAMPS.namako[2] : RAMPS.namako[3])));
      this.put("offWall", () => wall, add(O, 0, 0, -1.6), 0, 1, R, 2);
      this.put("desk", () => A.deskModern(3), add(O, 0, 0, 0), 0, 1, R, 3);
      this.put("chairO", () => A.chairModern(), add(O, 0.2, 0, 0.9), Math.PI, 1, R, 4);
      const lamp = new VoxelGrid(6, 9, 6); lamp.box(2, 0, 2, 4, 1, 4, RAMPS.namako[1]); lamp.box(2, 1, 2, 3, 7, 3, RAMPS.namako[2]); lamp.box(1, 7, 1, 5, 9, 5, RAMPS.namako[1]); lamp.lamp(2, 7, 2, "#ffd9a0"); lamp.lamp(3, 7, 3, "#ffd9a0");
      lamp.scale = 0.6; this.put("lampD", () => lamp, add(O, -0.55, 0.81, -0.22), 0, 1, R, 5);
      const pl = (tex: THREE.Texture, w: number, h: number, p: THREE.Vector3, rx: number, ry = 0, basic = false) => {
        const mat = basic ? new THREE.MeshBasicMaterial({ map: tex, transparent: true }) : twoTone(new THREE.MeshLambertMaterial({ map: tex, transparent: true }));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.copy(p); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; R.add(m); return { m, mat };
      };
      const fA = pl(fileTex(false), 0.47, 0.326, add(O, 0.08, 0.815, 0.05), -Math.PI / 2, 0.08); this.fileA = fA.mat as THREE.MeshLambertMaterial;
      const fB = pl(fileTex(true), 0.47, 0.326, add(O, 0.08, 0.814, 0.05), -Math.PI / 2, 0.08); this.fileB = fB.mat as THREE.MeshLambertMaterial;
      pl(boardTex(), 1.62, 1.05, add(O, 0.1, 1.55, -1.54), 0);
      const st = pl(stringTex(), 1.62, 1.05, add(O, 0.1, 1.55, -1.535), 0, 0, true); this.strMat = st.mat as THREE.MeshBasicMaterial; this.strMat.toneMapped = false; this.strMat.depthWrite = false;
      const frame = new VoxelGrid(20, 13, 1); frame.box(0, 0, 0, 20, 13, 1, RAMPS.wood[2]); this.put("boardFrame", () => frame, add(O, 0.1, 1.55 - 0.59, -1.605), 0, 1, R, 6);
      [[0.62, 0.3], [-0.2, 0.42]].forEach(([x, z], i) => { const c = A.drive(i + 4); c.scale = 0.5; this.put("drvO" + i, () => c, add(O, x, 0.81, z), 0.3 + i, 1, R, 10 + i); });
    }

    // ---------------- BRIEF: the conference table with the scale model, chairs, the screen wall, the relief-map table
    {
      const B = BRF;
      const floor = new VoxelGrid(230, 1, 100); floor.box(0, 0, 0, 230, 1, 100, (x, y, z) => ((x >> 2) % 2 === (z >> 2) % 2 ? RAMPS.namako[1] : RAMPS.namako[2]));
      this.put("brFloor", () => floor, add(B, 2, -VOX, 0), 0, 1, R, 1);
      this.put("conf", () => A.confTable(), add(B, 0, 0, 0), 0, 1, R, 2);
      this.put("scrW", () => A.screenWall(150, 40), add(B, 2, 0, -3.6), 0, 1, R, 3);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(28 * VOX, 16 * VOX), new THREE.MeshBasicMaterial({ map: screenTex(), toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.6) }));
      scr.position.copy(add(B, 2, 1.85, -3.55)); R.add(scr);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) this.put("chairB", () => A.chairModern(), add(B, -1.6 + i * 1.05, 0, s * 1.05), s > 0 ? Math.PI : 0, 1, R, 4);
      // the model: the compound at 1/40 on a base board in the middle of the table
      const model = new THREE.Group(); model.position.copy(add(B, 0, 0.81, 0)); model.scale.setScalar(1 / 40); R.add(model);
      const base = new THREE.Mesh(new THREE.BoxGeometry(84, 1.2, 64), twoTone(new THREE.MeshLambertMaterial({ color: untone(RAMPS.olive[2]) })));
      base.position.y = 0.6; base.receiveShadow = true; model.add(base);
      const top = new THREE.Group(); top.position.y = 1.2; model.add(top);
      ground(60, 44, v3(0, 0, 0), earthT, 0.02, 16 * VOX, top); ground(84, 8, v3(0, 0, 27), roadT, 0.03, 16 * VOX, top);
      this.buildCompound(top, v3(0, 0, 0), false);
      for (const [x, z, ry, s] of NEIGH.slice(2, 6)) this.put(`town${s}`, () => A.townHouse(s), v3(x, 0, Math.min(z, 30.5)), ry, 2, top, s);
      this.put("pole", () => A.pole(), POLE, 0, 1, top, 3);
      // highlights (amber, additive): walls, wire, the phone lines to the neighbours
      const hm = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(AM[3]).multiplyScalar(2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      this.hl = { walls: hm(), wire: hm(), lines: hm() };
      const hb = (w: number, h: number, d: number, p: THREE.Vector3, m: THREE.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.copy(p); top.add(b); };
      for (const [x, z, w, d] of [[0, 22, 60.6, 0.7], [0, -22, 60.6, 0.7], [-30, 0, 0.7, 44], [30, 0, 0.7, 44]]) {
        hb(w, WALL_H + 0.3, d, v3(x, (WALL_H + 0.3) / 2, z), this.hl.walls);
        hb(w + 0.4, 0.6, d + 0.4, v3(x, WALL_H + 0.7, z), this.hl.wire);
      }
      for (const [x, z] of WIRE_TO) { const a = v3(POLE.x, 6.9, POLE.z), b = v3(x, 6.6, Math.min(z, 30.5) - 3), mid = a.clone().lerp(b, 0.5), len = a.distanceTo(b); const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, len), this.hl.lines); m.position.copy(mid); m.lookAt(b); top.add(m); }
      // the relief map table (+x side of the room)
      const mt = new VoxelGrid(36, 8, 26); mt.box(0, 7, 0, 36, 8, 26, RAMPS.wood[1]); for (const [x, z] of [[1, 1], [34, 1], [1, 24], [34, 24]]) mt.box(x, 0, z, x + 1, 7, z + 1, RAMPS.namako[1]);
      this.put("mapT", () => mt, add(B, 6.5, 0, 0.2), 0, 1, R, 6);
      this.put("relief", () => A.mapRelief(11), add(B, 6.5, 0.72, 0.2), 0, 1, R, 7);
      // the amber trail (instanced, grows) and the pin
      const tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(AM[3]).multiplyScalar(3), toneMapped: false });
      this.trail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.03, 0.045), tm, 220); this.trail.count = 0; this.trail.frustumCulled = false; R.add(this.trail);
      this.pin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.045), tm); this.pin.visible = false; R.add(this.pin);
      this.trailPts();
      const walls = new VoxelGrid(1, 34, 100); walls.box(0, 0, 0, 1, 34, 100, RAMPS.namako[2]);
      this.put("brWallW", () => walls, add(B, -9.8, 0, 0), 0, 1, R, 8);
    }

    // ---------------- RIDGE: a moonless pine ridge (scale 8), pines along the crest
    {
      this.put("ridge", () => A.ridge(280, 70, 9), add(RDG, 0, -2, 0), 0, 8, R, 9);
      const pines = [0, 1, 2].map((s) => conifer(60 + s, "pine").geometry(0.035, 60 + s));
      for (let i = 0; i < 70; i++) {
        const x = -96 + i * 2.8 + hash(i, 1) * 1.5, cx = (x / 5.76) + 140;
        const top = A.RIDGE_H(cx, 9) * 5.76 - 2 - 1.2;
        const m = new THREE.Mesh(pines[i % 3], vm); m.position.set(RDG.x + x, top + hash(i, 2) * 0.5 - 2.5, RDG.z + (hash(i, 3) - 0.5) * 6); m.scale.setScalar(2 + hash(i, 4)); m.castShadow = false; R.add(m);
      }
    }

    // ---------------- HOUSE: the stairwell (two flights to the third-floor landing), a room with drives
    {
      const Hs = HSE, n = 17;
      const g = new VoxelGrid(16, 112, 152);
      const CO2 = RAMPS.concrete;
      const wallC = (x: number, y: number, z: number) => (hash(Math.floor(z / 3) * 0.7 + x, Math.floor(y / 3) * 0.9) < 0.06 ? CO2[2] : CO2[3]);
      g.box(0, 0, 0, 1, 112, 152, wallC); g.box(15, 0, 0, 16, 112, 152, wallC);                         // side walls
      const fl = A.stairFlight(n, 14);
      g.stamp(fl, 1, 0, 2); g.box(1, 0, 0, 15, 1, 2, CO2[2]);
      g.box(1, 0, 2 + n * 3, 15, 34, 2 + n * 3 + 14, (x, y) => (y === 33 ? CO2[3] : CO2[2]));        // first landing (y 0..34 solid)
      g.stamp(fl, 1, 34, 2 + n * 3 + 14);
      const top = 2 + n * 3 * 2 + 14, end = top + 22;
      g.box(1, 34, top, 15, 68, end, (x, y) => (y === 67 ? (x % 5 === 0 ? CO2[2] : CO2[4]) : CO2[2]));   // third-floor landing
      g.box(0, 68, end, 16, 112, end + 1, wallC);                                                      // end wall with a dark doorway
      g.box(5, 68, end, 11, 90, end + 1, null);
      for (let y = 68; y < 91; y++) for (const x of [4, 11]) g.set(x, y, end, RAMPS.namako[2]);
      for (let x = 4; x < 12; x++) g.set(x, 90, end, RAMPS.namako[2]);
      g.box(1, 67, end + 1, 15, 68, end + 10, RAMPS.namako[1]);                                         // the dark room beyond
      g.box(1, 68, end + 9, 15, 104, end + 10, RAMPS.ink[0]);
      g.box(1, 96, end + 1, 15, 104, end + 9, RAMPS.ink[0]);
      g.box(1, 104, 0, 15, 106, 152, CO2[1]);                                                           // ceiling
      this.put("stairs", () => g, add(Hs, 0, 0, (152 * VOX) / 2), 0, 1, R, 21, false);
      // the room with the drives (+x 20 m): floor, walls, a desk, a shelf, drives, a bag
      const Rm = add(Hs, 20, 0, 0);
      const rg = new VoxelGrid(50, 34, 44);
      rg.box(0, 0, 0, 50, 1, 44, (x, y, z) => ((x + z) % 7 === 0 ? CO2[2] : CO2[3]));
      rg.box(0, 0, 0, 50, 34, 1, wallC); rg.box(0, 0, 0, 1, 34, 44, wallC); rg.box(49, 0, 0, 50, 34, 44, wallC);
      rg.box(30, 1, 1, 48, 22, 5, RAMPS.wood[2]); for (let y = 6; y < 22; y += 5) rg.box(30, y, 1, 48, y + 1, 6, RAMPS.wood[1]);
      for (let k = 0; k < 14; k++) rg.box(31 + k, 7 + 5 * (k % 3), 2, 32 + k, 10 + 5 * (k % 3), 5, k % 3 ? RAMPS.cream[2] : RAMPS.namako[3]);
      this.put("room", () => rg, Rm, 0, 1, R, 22, false);
      this.put("deskR", () => A.deskModern(5), add(Rm, -0.4, VOX, 0.2), 0, 1, R, 23);
      this.put("bag", () => A.dufflebag(), add(Rm, 0.15, VOX + 0.81, 0.25), 0, 1, R, 24);
      for (let i = 0; i < 4; i++) { const o = this.put("drvR", () => A.drive(1), add(Rm, -0.75 + i * 0.12, VOX + 0.81, 0.15 + (i % 2) * 0.12), 0.1 * i, 1, R, 25 + i); this.driveObjs.push(o); }
    }

    // ---------------- SEA: the ocean at grey dawn, the carrier far away
    {
      // the 6 km plane reaches x 200-6200: it crosses BRIEF, RIDGE and HOUSE at y 0 and z-fought their floors (v1): only on at sea
      this.sea = ground(6000, 6000, SEA, seaT, 0, 40 * VOX); this.sea.name = "sea";
      // the main house's front door standing open: a dark opening over the door leaf (7 x 13 voxels at scale 2)
      this.doorDark = new THREE.Mesh(new THREE.PlaneGeometry(7 * S2, 13 * S2), new THREE.MeshBasicMaterial({ color: "#050605" }));
      this.doorDark.position.copy(add(C, DOOR.x, 13 * S2 / 2, DOOR.z - S2 + 0.01)); this.doorDark.visible = false; R.add(this.doorDark);
      this.put("carrier", () => A.carrier(), add(SEA, 160, -3, -950), 1.3, 8, R, 30);
    }

    for (let i = 0; i < 40; i++) this.A.push(makeActor(R));
    for (let i = 0; i < 70; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(0.8, 0.8, 0.82) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.puffs.push({ mesh, mat });
    }
    const glowT = spriteTex("nep|glow", 32, 32, (p) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 15.5, y - 15.5); if (d < 15.5) p.set(x, y, d < 4 ? "#ffffff" : d < 8 ? "#ffe2a0" : d < 12 ? "#f2a83a" : "#8a4a0e"); } }, false);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, toneMapped: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.glows.push({ mesh, mat });
    }
    this.weather = new Weather(R); this.parts = new Particles(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 400;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    R.add(this.sun, this.sun.target);
  }

  /** a cached voxel object (geometry shared by key) */
  obj(key: string, build: () => VoxelGrid, seed = 3, shadow = true) {
    let b = this.cache.get(key);
    if (!b) { const grid = build(); b = { grid, geo: grid.geometry(0.035, seed) }; this.cache.set(key, b); }
    const grp = new THREE.Group(); const m = new THREE.Mesh(b.geo, this.vmat); m.castShadow = shadow; m.receiveShadow = true; grp.add(m);
    if (b.grid.lamps.length) grp.add(b.grid.lampMesh(5));
    grp.scale.setScalar(b.grid.scale);
    return grp;
  }
  put(key: string, build: () => VoxelGrid, p: THREE.Vector3, ry = 0, s = 1, parent: THREE.Object3D = this.root, seed = 3, shadow = true) {
    const o = this.obj(key, build, seed, shadow); o.position.copy(p); o.rotation.y = ry; o.scale.multiplyScalar(s); parent.add(o); return o;
  }
  /** the compound at its local origin c inside parent (full = the real one with wire, trash pit and the crashed helicopter's set) */
  buildCompound(P: THREE.Object3D, c: THREE.Vector3, full: boolean) {
    const L = 333, D = 244;
    this.put("wallS", () => A.wallGate(L, 24, 18, 2), add(c, 0, 0, 22), 0, 2, P, 2);
    this.put("wallN", () => A.compoundWall(L, 24, 1), add(c, 0, 0, -22), Math.PI, 2, P, 1);
    this.put("wallW", () => A.compoundWall(D, 24, 3), add(c, -30, 0, 0), Math.PI / 2, 2, P, 3);
    this.put("wallE", () => A.compoundWall(D, 24, 4), add(c, 30, 0, 0), -Math.PI / 2, 2, P, 4);
    this.put("wallI", () => A.wallGate(D, 20, 16, 5, true), add(c, -4, 0, 0), -Math.PI / 2, 2, P, 5);
    this.put("wallY", () => A.wallGate(189, 20, 16, 6), add(c, 13, 0, 2), 0, 2, P, 6);
    this.put("main", () => A.mainHouse(5), add(c, MAIN.x, 0, MAIN.z), 0, 2, P, 7);
    this.put("guest", () => A.guestHouse(7), add(c, GUEST.x, 0, GUEST.z), 0, 2, P, 8);
    if (!full) return;
    this.put("pit", () => A.trashPit(9), add(c, PIT.x, 0, PIT.z), 0, 1, P, 9);
    for (const [x, z, ry, len] of [[0, 22.0, 0, 60], [0, -22.0, Math.PI, 60], [-30, 0, Math.PI / 2, 44], [30, 0, -Math.PI / 2, 44]] as const) {
      this.put("wire" + len, () => A.wire(len, 3), add(c, x, WALL_H + S2, z), ry + Math.PI, 1, P, 10, false);
    }
  }
  /** phone / power lines from the pole to the neighbours (none to the compound) */
  wires(P: THREE.Object3D, c: THREE.Vector3, s: number, mat: THREE.Material | null) {
    const m = mat ?? new THREE.MeshBasicMaterial({ color: "#0c0e14" });
    for (const [x, z] of WIRE_TO) {
      const a = add(c, POLE.x, 6.9, POLE.z), b = add(c, x, 6.4, z - 4), mid = a.clone().lerp(b, 0.5).add(v3(0, -0.4, 0)), len = a.distanceTo(b);
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.03 * s, 0.03 * s, len), m); w.position.copy(mid); w.lookAt(b); P.add(w);
    }
  }
  /** the map trail: a path over the relief from the west edge (the Afghan border side) to the basin */
  private sea!: THREE.Mesh;
  private doorDark!: THREE.Mesh;
  private tp: THREE.Vector3[] = [];
  trailPts() {
    const B = BRF, o = add(B, 6.5, 0.72, 0.2), Wm = (A.MAPREL.W + 2) * 0.045, Dm = (A.MAPREL.D + 2) * 0.045;
    const pts: [number, number][] = [[2, 30], [10, 33], [17, 29], [24, 31], [30, 27], [36, 28], [A.MAPREL.BX + 1, A.MAPREL.BZ + 1]];
    const relief = A.mapRelief(11);
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 14; k++) {
      const q = k / 14, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q;
      const xi = Math.round(x), zi = Math.round(z); let h = 0; for (let y = 29; y >= 0; y--) if (relief.solid(xi, y, zi)) { h = y + 1; break; }
      this.tp.push(v3(o.x + (xi + 0.5) * 0.045 - Wm / 2, o.y + h * 0.045 + 0.012, o.z + (zi + 0.5) * 0.045 - Dm / 2));
    }
    const M = new THREE.Matrix4(); this.tp.forEach((p, i) => this.trail.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z))); this.trail.instanceMatrix.needsUpdate = true;
    const end = this.tp[this.tp.length - 1]; this.pin.position.copy(end).add(v3(0, 0.1, 0));
  }

  setLight(name: string, sky: SkyPreset | null, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir: THREE.Vector3, shadowR = 16, gain = 1) {
    const B = LIGHTS[name], L = sky ? weatherLight(B, sky) : B;
    this.Lcur = L; this.skyP = sky; this.sunDir = sunDir;
    TONE.uLitCol.value.set(L.lit[0] * gain, L.lit[1] * gain, L.lit[2] * gain); TONE.uShadeCol.value.set(L.shade[0] * gain, L.shade[1] * gain, L.shade[2] * gain); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = name === "dawn" ? 0.75 : name === "night" ? 0.8 : 1.0;
    CHAR.uCharTint.value.set(B.tint[0] * gain, B.tint[1] * gain, B.tint[2] * gain); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun; this.sun.castShadow = B.shadows;
    this.sun.target.position.copy(sunAt); this.sun.position.copy(sunAt).addScaledVector(sunDir, 150);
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
  puff(p: THREE.Vector3, size: number, op: number, col?: [number, number, number]) {
    if (this.np >= this.puffs.length) return;
    const d = this.puffs[this.np++]; d.mesh.visible = true; d.mesh.position.copy(p); d.mesh.scale.setScalar(size); d.mat.opacity = op;
    if (col) d.mat.color.setRGB(...col); else d.mat.color.setRGB(0.8, 0.8, 0.82);
  }
  /** rising smoke from c */
  smoke(c: THREE.Vector3, t: number, n = 6, seed = 1, o: { rise?: number; size?: number; op?: number; drift?: number; col?: [number, number, number] } = {}) {
    for (let j = 0; j < n; j++) {
      const q = ((t * 0.2 + j / n + hash(seed, j)) % 1);
      this.puff(v3(c.x + q * (o.drift ?? 0.5) + Math.sin(t * 0.9 + j) * 0.08, c.y + q * (o.rise ?? 2.2), c.z + (hash(seed + j, 2) - 0.5) * 0.3), (o.size ?? 0.4) * (0.6 + q * 2.2), (o.op ?? 0.35) * (1 - q) * smooth(0, 0.15, q), o.col);
    }
  }
  glow(p: THREE.Vector3, size: number, op: number) {
    if (this.ng >= this.glows.length) return;
    const d = this.glows[this.ng++]; d.mesh.visible = true; d.mesh.position.copy(p); d.mesh.scale.setScalar(size); d.mat.opacity = op;
  }
  /** pose a helicopter: position, yaw (nose direction, rad from +z), pitch / roll (rad), rotor angle */
  heliAt(i: number, p: THREE.Vector3, yaw: number, t: number, o: { pitch?: number; roll?: number; spin?: number } = {}) {
    const h = this.heli[i]; h.g.visible = true; h.g.position.copy(p); h.g.rotation.set(o.pitch ?? 0, yaw, o.roll ?? 0, "YXZ");
    const spin = o.spin ?? 1;
    h.rotor.rotation.y = t * 21 * spin; h.tail.rotation.x = t * 90 * spin;
    // at full spin the blades jumped ~0.7 rad a frame (strobing, and their shadows flickered over the belly and wheels):
    // show a blur disc instead; the blades come back only as the rotor winds down (spin < 0.6)
    const blur = spin >= 0.6; h.rotor.children[0].visible = !blur; h.tail.children[0].visible = !blur;
    (h.disc.material as THREE.MeshBasicMaterial).opacity = blur ? 0.3 : 0.18 * spin;
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = prog(f, a, b), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of this.A) ac.mesh.visible = false;
    for (const d of this.puffs) d.mesh.visible = false;
    for (const d of this.glows) d.mesh.visible = false;
    for (const h of this.heli) h.g.visible = false;
    this.na = 0; this.np = 0; this.ng = 0; this.cInf = 7; this.nv = 0; this.gain = 1; this.black = 0;
    this.hl.walls.opacity = 0; this.hl.wire.opacity = 0; this.hl.lines.opacity = 0;
    this.trail.count = 0; this.pin.visible = false; this.strMat.opacity = 0.0;
    this.sea.visible = id === "sea" || id === "end"; this.doorDark.visible = false;
    let particles: { kind: ParticleKind | null; center?: THREE.Vector3; density?: number } = { kind: null };
    let v: View;

    switch (id) {
      case "hook": {                                                          // black -> NV iso of the compound; 9:00 counts down
        v = isoView(add(C, 0, 0, -1), 62 - 6 * EASE.out(u), [0.62, 0.78, 1]);
        this.setLight("nv", "night", scene, C, MOON, 40); this.nv = 1;
        this.black = 1 - smooth(10, 44, f);
        break;
      }
      case "hook2": {                                                         // NV: the north wall, the wire, the house beyond
        const base = view(add(C, 17, 7.4, 35.2), add(C, 12, 4.6, -5), 40);
        v = creep(base, u, 0.06);
        this.setLight("nv", "night", scene, add(C, 10, 0, -20), MOON, 30); this.nv = 1; this.cInf = 6;
        break;
      }
      case "file": {                                                          // the file under the desk lamp; the silhouette vanishes
        const O = OFF;
        const base = view(add(O, 0.35, 1.62, 0.95), add(O, 0.02, 0.8, 0.02), 40);
        v = push(base, u, 0.3, EASE.out);
        this.setLight("lamp", null, scene, O, LAMP, 2.5); this.cInf = 9;
        const k2 = smooth(VANISH / FPS, VANISH / FPS + 0.7, t);
        this.fileA.opacity = 1 - k2; this.fileB.opacity = 1;
        break;
      }
      case "board": {                                                         // the corkboard; the string to the courier lights up
        const O = OFF, P0 = add(O, -0.42, 1.62, 0.75), L0 = add(O, -0.3, 1.52, -1.54);
        const base = view(P0, L0, 40);
        v = truck(base, u, 0.75, EASE.inOut, false);
        this.setLight("lamp", null, scene, add(O, 0, 1, -1), v3(-0.2, 0.6, 0.78).normalize(), 2.5); this.cInf = 7;
        this.strMat.opacity = smooth(STRING / FPS, STRING / FPS + 0.5, t);
        break;
      }
      case "map": {                                                           // the relief map; the amber trail grows to the pin
        const B = BRF, end = this.tp[this.tp.length - 1];
        const base = view(add(B, 5.6, 4.1, 3.4), add(B, 6.5, 0.75, 0.25), 38);
        const near = view(add(end, -0.9, 1.5, 1.6), end, 36);
        v = { ...base, pos: base.pos.clone().lerp(near.pos, EASE.inOut(u) * 0.75), look: base.look.clone().lerp(near.look, EASE.inOut(u)), fov: 38 - 2 * u };
        v.focus = v.pos.distanceTo(v.look);
        this.setLight("room", null, scene, add(B, 6, 0, 0), v3(-0.3, 0.8, 0.5).normalize(), 4); this.cInf = 7;
        this.trail.count = Math.min(this.tp.length, Math.floor(this.tp.length * smooth(a + 6, W[3][6], f)));
        this.pin.visible = f >= W[3][6] - 2;
        break;
      }
      case "model": {                                                         // the scale model: walls, wire, the lines light up
        const B = BRF;
        v = isoView(add(B, 0, 0.88, 0.05), 1.45 - 0.08 * EASE.inOut(u), [0.5, 0.95, 1]);
        this.setLight("room", null, scene, B, v3(0.2, 0.85, 0.45).normalize(), 3); this.cInf = 3;
        const pk = (e: number) => { const x = (f - e) / FPS; return x < 0 ? 0 : x < 0.25 ? x / 0.25 : 0.35 + 0.65 * Math.exp(-(x - 0.25) * 2.5); };
        this.hl.walls.opacity = 0.55 * pk(HL_WALLS) * (f < HL_WIRE ? 1 : 0.5);
        this.hl.wire.opacity = 0.9 * pk(HL_WIRE) * (f < HL_PHONE ? 1 : 0.5);
        this.hl.lines.opacity = 0.9 * pk(HL_PHONE);
        break;
      }
      case "trash": {                                                         // the real yard at night: the trash burning
        const P = add(C, PIT.x, 0, PIT.z);
        const base = view(add(P, -3.6, 1.05, 3.2), add(P, 0.6, 0.9, -0.8), 42);
        v = push(base, u, 0.8, EASE.out);
        const fl = 0.85 + 0.15 * Math.sin(t * 19) * Math.sin(t * 7.3);
        this.setLight("night", "night", scene, P, MOON, 10, 1.0); this.cInf = 8;
        this.glow(add(P, 0, 0.35, 0), 0.75 * fl, 0.38);
        this.smoke(add(P, 0, 0.4, 0), t, 8, 3, { rise: 3.2, size: 0.45, op: 0.32, drift: 0.8, col: [0.5, 0.48, 0.5] });
        particles = { kind: "embers", center: add(P, 0, 1.2, 0), density: 0.4 };
        break;
      }
      case "window": {                                                        // a long lens over the wall: the dark third-floor window
        const base = view(add(C, 47, 6.9, -8.6), add(THIRD, 0, 0.6, 0), 19);
        v = push(base, u, 2.5, EASE.linear);
        this.setLight("night", "night", scene, add(C, 20, 0, -8), MOON, 20); this.cInf = 5;
        break;
      }
      case "brief": {                                                         // the briefing room: the man at the head nods on "ordered"
        const B = BRF;
        const base = view(add(B, -7.0, 2.5, 4.2), add(B, -1.2, 0.95, -0.1), 32);
        v = push(base, u, 0.7, EASE.inOut);
        this.setLight("room", null, scene, B, SCREEN, 5); this.cInf = 8;
        this.person("chief", add(B, -2.75, 0, 0.0), v, t, { heading: [1, 0], seed: 1, pose: { nod: f >= NOD && f < NOD + 14 ? 1 : 0, arm: f >= NOD + 4 ? "mid" : "down" } });
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) if (!(i === 3 && s > 0)) this.person("u" + (i * 2 + (s > 0 ? 1 : 0)), add(B, -1.6 + i * 1.05, 0, s * 0.95), v, t, { heading: [0, -s], seed: 10 + i * 2 + s, pose: { sit: true, nod: hash(i, s) < 0.4 ? 1 : 0 } });
        break;
      }
      case "ridge": {                                                         // the moonless ridge; far away, two shapes
        const Rg = RDG;
        const base = view(add(Rg, -14, 4.0, 58), add(Rg, 6, 28, 0), 44);
        v = pan(base, u, -8, 0, EASE.inOut);
        this.setLight("night", "night", scene, Rg, MOON, 40); this.cInf = 3;
        const q = smooth(0.55, 1.0, u);
        if (q > 0) for (let i = 0; i < 2; i++) this.heliAt(i, add(Rg, 40 - 30 * q - i * 9, 44 - i * 3, -60 + 30 * q + i * 6), Math.atan2(-30, 30), t, { pitch: 0.1 });
        break;
      }
      case "flyby": {                                                         // they pass low over the crest; the lens tilts up after them
        const Rg = RDG;
        const base = view(add(Rg, -6, 3.0, 50), add(Rg, -3, 26, 8), 46);
        v = { ...base, look: base.look.clone().lerp(add(Rg, -14, 34, 36), EASE.inOut(u)) };
        this.setLight("night", "night", scene, Rg, MOON, 40); this.cInf = 3;
        for (let i = 0; i < 2; i++) { const q = tl * 1.0 + 0.2 - i * 0.25; this.heliAt(i, add(Rg, 14 - 30 * q - i * 6, 32 - i * 2, -6 + 46 * q), Math.atan2(-30, 46), t, { pitch: 0.12 }); }
        break;
      }
      case "arrive": {                                                        // NV iso: both helicopters come in over the compound
        v = isoView(add(C, -6 + 2 * u, 0, -2), 58, [0.62, 0.8, 1]);
        this.setLight("nv", "night", scene, add(C, -6, 0, 0), MOON, 40); this.nv = 1;
        const q = EASE.out(clamp01(tl / ((b - a) / FPS + 0.3)));
        this.heliAt(0, v3(-32 + (CRASH.x + 32) * q, 16 - 7 * q, -30 + (CRASH.z + 30) * q), Math.atan2(CRASH.x + 32, CRASH.z + 30), t, { pitch: 0.1 * (1 - q) });
        this.heliAt(1, v3(-26 + (H2PAD.x + 26) * q, 20 - 12 * q, -50 + (H2PAD.z + 50) * q), Math.atan2(H2PAD.x + 26, H2PAD.z + 50), t, { pitch: 0.1 * (1 - q) });
        break;
      }
      case "crash": {                                                         // the first helicopter drops hard into the pen; tail on the wall
        const base = view(add(C, -6.2, 2.4, -2.0), add(C, -16.5, 2.4, 13.5), 46);
        v = shake(creep(base, u, 0.03), t, IMPACT / FPS, { amp: 0.09, dur: 0.6, seed: 3 });
        this.setLight("nv", "night", scene, add(C, -16, 0, 10), MOON, 18); this.nv = 1; this.cInf = 5;
        const ti = IMPACT / FPS, before = t < ti, q = clamp01((t - (ti - 0.35)) / 0.35);
        const y = before ? 3.2 * (1 - q * q) + 0.35 * Math.sin(t * 6) * (1 - q) : 0.25;
        const pitch = before ? -0.04 * Math.sin(t * 5) : 0.16, roll = before ? 0.05 * Math.sin(t * 4) : -0.07;
        this.heliAt(0, add(C, CRASH.x, y, CRASH.z + (before ? -0.6 * (1 - q) : 0)), Math.PI, t, { pitch, roll, spin: before ? 1 : Math.max(0.25, 1 - (t - ti) * 0.5) });
        const since = t - ti;
        for (let j = 0; j < 22; j++) {
          const ang = (j / 22) * Math.PI * 2 + hash(j, 1), r = before ? 3 + 2 * hash(j, 2) : 3 + since * (3 + 2 * hash(j, 3)), op = before ? 0.25 * q : 0.6 * Math.exp(-since * 0.6);
          this.puff(add(C, CRASH.x + Math.cos(ang) * r, 0.5 + hash(j, 4) * 1.6 + (before ? 0 : since * 0.5), CRASH.z + Math.sin(ang) * r * 0.8), 2.2 + (before ? 0 : since * 1.6), op, [0.72, 0.7, 0.66]);
        }
        particles = { kind: "dust", center: add(C, CRASH.x, 2, CRASH.z - 4), density: 1.0 };
        break;
      }
      case "safe": {                                                          // the team climbs out of the tilted helicopter
        const base = view(add(C, -12.2, 1.55, 3.4), add(C, -15.6, 1.1, 10.4), 44);
        v = handheld(creep(base, u, 0.04), t, { amp: 0.014, seed: 5 });
        this.setLight("nv", "night", scene, add(C, -15, 0, 9), MOON, 14); this.nv = 1; this.cInf = 8;
        this.heliAt(0, add(C, CRASH.x, 0.25, CRASH.z), Math.PI, t, { pitch: 0.16, roll: -0.07, spin: 0 });
        for (let i = 0; i < 5; i++) {
          const w = travel([[-15.7, 10.6 + i * 0.25], [-14.8, 9.6], [-11.0 + i * 0.1, 8.6 - i * 0.6]], tl, { t0: 0.15 + i * 0.32, speed: 2.4 });
          if (tl < 0.15 + i * 0.32) continue;
          this.person("s" + i, add(C, w.pos.x, 0, w.pos.z), v, t, { heading: w.moving ? w.heading : [1, -0.3], seed: 30 + i, idle: !w.moving, pose: { ...travelPose(w, { runFrom: 2 }), arm: "hold", crouch: w.moving ? 1 : 0 } });
        }
        for (let j = 0; j < 8; j++) this.puff(add(C, CRASH.x + 3 * Math.cos(j), 0.9 + j * 0.2, CRASH.z - 2 + Math.sin(j * 1.7) * 3), 3.0, 0.22, [0.72, 0.7, 0.66]);
        particles = { kind: "dust", center: add(C, -14, 1.5, 8), density: 0.7 };
        break;
      }
      case "go": {                                                            // "the mission continues": through the inner gate toward the house
        const base = view(add(C, -14.5, 3.0, 9.5), add(C, -5.5, 0.9, 0.8), 42);
        v = handheld(creep(base, u, 0.05), t, { amp: 0.016, seed: 7 });
        this.setLight("nv", "night", scene, add(C, 0, 0, 3), MOON, 14); this.nv = 1; this.cInf = 7;
        for (let i = 0; i < 6; i++) {
          const w = travel([[-8.9 + (i % 2 ? 0.5 : -0.4), 4.0 + (i % 2 ? -0.4 : 0.2)], [-4.6, 0.3], [-1.0, -0.6]], tl, { t0: i * 0.16, speed: 2.4 });
          if (!w.started) continue;
          if (w.pos.x > -3.4) continue;
          this.person("s" + i, add(C, w.pos.x, 0, w.pos.z + (i % 2) * 0.3), v, t, { heading: w.moving ? w.heading : [1, 0], seed: 30 + i, idle: false, pose: { ...travelPose(w, { runFrom: 2 }), arm: "hold" } });
        }
        break;
      }
      case "guest": {                                                         // gunfire at the guesthouse: muzzle light off the walls
        const base = view(add(C, GDOOR.x + 4.6, 1.55, GDOOR.z + 6.2), add(C, GDOOR.x + 0.2, 1.2, GDOOR.z), 42);
        v = creep(base, u, 0.05);
        let fl = 0; for (const e of FLASHES) { const d = f - e; if (d >= 0 && d < 3) fl = Math.max(fl, d === 0 ? 1 : d === 1 ? 0.55 : 0.2); }
        this.setLight("nv", "night", scene, add(C, GUEST.x, 0, GUEST.z), MOON, 14, 1 + 0.9 * fl); this.nv = 1; this.cInf = 8; this.gain = 1 + 0.6 * fl;
        const pos: [number, number][] = [[1.6, 0.8], [2.4, 1.4], [3.2, 2.0], [-1.7, 0.9]];
        pos.forEach(([x, z], i) => this.person("s" + i, add(C, GDOOR.x + x, 0, GDOOR.z + z), v, t, { heading: [-x * 0.8, -z - 0.5], seed: 30 + i, idle: false, pose: { arm: "hold", crouch: i === 0 ? 1 : 0 } }));
        if (fl > 0) this.glow(add(C, GDOOR.x + 0.9, 1.25, GDOOR.z + 0.4), 0.7 * fl + 0.2, fl);
        break;
      }
      case "main": {                                                          // into the main house: the column at the dark doorway
        // the lens ~33 deg off square (an oblique lens cut the sprites through the door; the yard wall at z 2 limits the distance)
        const base = view(add(C, DOOR.x + 3.0, 1.6, DOOR.z + 4.7), add(C, DOOR.x - 0.9, 1.2, DOOR.z + 0.3), 48);   // z < 2: the yard wall
        this.doorDark.visible = true;
        v = creep(base, u, 0.05);
        this.setLight("nv", "night", scene, add(C, DOOR.x, 0, DOOR.z), MOON, 12); this.nv = 1; this.cInf = 8;
        for (let i = 0; i < 5; i++) {
          const w = travel([[DOOR.x - 1.8 - i * 0.85, DOOR.z + 2.0 + (i % 2) * 0.3], [DOOR.x - 0.6, DOOR.z + 1.3], [DOOR.x, DOOR.z + 0.2], [DOOR.x, DOOR.z - 1.6]], tl, { t0: 0, speed: 2.2 });
          if (w.pos.z < DOOR.z - 0.08) continue;                              // gone into the dark doorway
          this.person("s" + i, add(C, w.pos.x, 0, w.pos.z), v, t, { heading: w.moving ? w.heading : [0, -1], seed: 30 + i, idle: false, pose: { ...travelPose(w, { runFrom: 2 }), arm: "hold" } });
        }
        break;
      }
      case "stairs": {                                                        // first person up the stairs; flashes off the walls
        const Hs = HSE, q = EASE.inOut(u);
        const z = 0.4 + 5.6 * q, y = 1.55 + Math.max(0, Math.min(3.06, (z - 0.3) * (3.06 / 4.6)));
        const base = view(add(Hs, 0.05, y, z), add(Hs, 0.0, y + 1.0, z + 4), 62);
        v = handheld(base, t, { amp: 0.02, seed: 9, hz: 1.6 });
        let fl = 0; for (const e of STAIR_FLASH) { const d = f - e; if (d >= 0 && d < 3) fl = Math.max(fl, d === 0 ? 1 : d === 1 ? 0.5 : 0.2); }
        this.setLight("nvIn", null, scene, add(Hs, 0, 3, 4), v3(0.1, 0.8, -0.6).normalize(), 8, 1 + 1.2 * fl); this.nv = 1; this.cInf = 6; this.gain = 1 + 0.8 * fl;
        this.person("s1", add(Hs, 0.22, stairY(z + 3.4) + 0.01, z + 3.4), v, t, { heading: [0, 1], seed: 31, idle: false, facing: "back", pose: { arm: "hold" } });
        break;
      }
      case "third": {                                                         // the third-floor landing: the dark doorway; then black
        const Hs = HSE, top = (2 + 17 * 6 + 14) * VOX - 0.72;
        const base = view(add(Hs, 0.1, 6.12 + 1.55, top - 0.2), add(Hs, 0.0, 6.12 + 1.15, top + 2.2), 52);
        v = handheld(push(base, u, 0.6, EASE.inOut), t, { amp: 0.012, seed: 11 });
        this.setLight("nvIn", null, scene, add(Hs, 0, 7, top), v3(0.1, 0.8, -0.6).normalize(), 8, 0.85); this.nv = 1; this.cInf = 6;
        break;
      }
      case "black": {                                                         // the radio call on black
        v = view(add(SEA, 0, 2, 0), add(SEA, 0, 2, -10), 40);
        this.setLight("dawn", null, scene, SEA, SUN_DAWN, 10); this.black = 1;
        break;
      }
      case "drives": {                                                        // NV: drives go into the bag
        const Rm = add(HSE, 20, 0, 0);
        const base = view(add(Rm, 0.3, 1.55, 5.6), add(Rm, -0.3, 0.95, 0.0), 34);
        v = push(base, u, 0.5, EASE.out);
        this.setLight("nvIn", null, scene, add(Rm, 0, 1, 0), v3(-0.3, 0.8, 0.5).normalize(), 6); this.nv = 1; this.cInf = 9;
        const td = smooth(DROP[0], DROP[1], f);
        this.driveObjs.forEach((o, i) => { const base0 = add(Rm, -0.75 + i * 0.12, VOX + 0.81, 0.15 + (i % 2) * 0.12); const k2 = clamp01(td * 4 - i * 0.9); o.position.copy(base0.clone().lerp(add(Rm, 0.15, VOX + 0.81 + 0.12, 0.25), EASE.inOut(k2))); o.position.y += Math.sin(Math.PI * k2) * 0.18; o.visible = k2 < 0.98; });
        this.person("s2", add(Rm, -0.15, VOX, -0.62), v, t, { heading: [0, 1], seed: 32, idle: false, pose: { arm: td > 0 && td < 1 ? (Math.floor(f / 7) % 2 ? "mid" : "midBoth") : "down", nod: 1 } });
        break;
      }
      case "fire": {                                                          // from the road: the downed helicopter destroyed: a fireball rises
        const base = view(add(C, -33, 2.4, 33.4), add(C, -17, 6.6, 13), 40);
        v = creep(base, u, 0.04);
        const tb = BOOM / FPS, s = t - tb, k2 = s > 0 ? Math.exp(-s * 1.4) : 0;
        this.setLight("night", "night", scene, add(C, -17, 0, 13), MOON, 30, 1 + 1.4 * k2); this.cInf = 5;
        if (s > 0) {
          const hot = Math.exp(-s * 0.9);
          this.glow(add(C, CRASH.x, 4.5 + s * 2.0, CRASH.z), 5 * (0.6 + 0.4 * Math.min(1, s * 2)), 0.3 * hot + 0.08);
          for (let j = 0; j < 12; j++) {
            const q = (s * 0.55 + j / 12) % 1, r = 1.2 + q * 3.2;
            this.puff(add(C, CRASH.x + Math.cos(j * 2.4) * r * 0.8, 3.2 + q * (6 + 6 * Math.min(1, s)), CRASH.z + Math.sin(j * 2.4) * r * 0.5), 1.6 + q * 3.2, (0.85 - q * 0.7) * (0.5 + 0.5 * hot), [2.4 - q * 1.6, 1.3 - q * 0.9, 0.45 - q * 0.2]);
          }
          this.smoke(add(C, CRASH.x, 3 + s, CRASH.z), t, 14, 7, { rise: 14, size: 2.6, op: 0.5, drift: 4, col: [0.32, 0.3, 0.32] });
          particles = { kind: "embers", center: add(C, CRASH.x, 6, CRASH.z), density: 1.0 };
        }
        break;
      }
      case "lift": {                                                          // NV: the second helicopter lifts away into the dark
        const base = view(add(C, H2PAD.x + 20, 1.3, H2PAD.z - 8), add(C, H2PAD.x, 2.6, H2PAD.z), 44);
        const tL = LIFT / FPS, s = Math.max(0, t - tL);
        const p = add(C, H2PAD.x - s * s * 2.2, Math.min(30, 0.2 + s * 2.6 + s * s * 0.9), H2PAD.z - s * s * 0.6);
        v = { ...base, look: base.look.clone().lerp(p.clone().add(v3(0, 1.4, 0)), 0.85) }; v.focus = v.pos.distanceTo(p);
        this.setLight("nv", "night", scene, add(C, H2PAD.x, 0, H2PAD.z), MOON, 18); this.nv = 1; this.cInf = 5;
        this.heliAt(1, p, -Math.PI / 2 - 0.3 + s * 0.08, t, { pitch: Math.min(0.18, s * 0.1) });
        for (let j = 0; j < 10; j++) this.puff(add(C, H2PAD.x + 4 * Math.cos(j * 0.63 + t), 0.4 + (j % 3) * 0.3, H2PAD.z + 4 * Math.sin(j * 0.63 + t)), 2.0, 0.22 * Math.max(0, 1 - s * 0.4), [0.72, 0.7, 0.66]);
        break;
      }
      case "sea": {                                                           // grey dawn over open water, the carrier far away
        const base = view(add(SEA, 0, 6.5, 40), add(SEA, 120, 5, -950), 40);
        v = push(base, u, -10, EASE.inOut);
        this.setLight("dawn", "overcast", scene, SEA, SUN_DAWN, 20); this.cInf = 3;
        this.black = 1 - smooth(DIP_SEA, DIP_SEA + 20, f);
        break;
      }
      default: {                                                              // the end: wide over the sea; 9:00 -> 10 YEARS
        const base = view(add(SEA, -4, 7.5, 30), add(SEA, 110, 9, -950), 40);
        v = crane(base, u, 5, 0, EASE.inOut);
        this.setLight("dawn", "overcast", scene, SEA, SUN_DAWN, 20); this.cInf = 3;
        this.black = smooth(TOTAL - 16, TOTAL - 1, f) * 0;
      }
    }
    const isIso = v.fov === ISO_FOV;
    const isoFar = isIso && v.focus > 8;
    cam.near = isIso ? (isoFar ? Math.max(1, v.focus * 0.55) : Math.max(0.05, v.focus * 0.5)) : (id === "file" || id === "map" || id === "board" ? 0.02 : 0.06);
    cam.far = id === "sea" || id === "end" ? 6000 : 3000;
    if (isoFar && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    if (isIso && !isoFar && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += 20; fg.far += 30; }
    applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    this.weather.update(f, cam, this.skyP, { sunDir: this.sunDir, hor: untone(this.Lcur.hor), seed: k + 1 });
    this.parts.update(f, cam, particles.kind, { center: particles.center, density: particles.density ?? 1 });
    for (const ac of this.A) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.roll) ac.mesh.rotateZ(ac.roll);
    }
    for (const d of this.puffs) if (d.mesh.visible) d.mesh.quaternion.copy(cam.quaternion);
    for (const d of this.glows) if (d.mesh.visible) d.mesh.quaternion.copy(cam.quaternion);
    return v;
  }
}

// ------------------------------------------------------------------ overlays: the countdown and the radio waveform
const SCRAMBLE = "0123456789:EYARS";
/** big amber pixel text (the 5 x 7 font), centred at (x, y), font pixel size px; morph k 0..1 scrambles from `from` to `to` */
const BigText: React.FC<{ text: string; x: number; y: number; px: number; op?: number; from?: string; k?: number; f: number }> = ({ text, x, y, px, op = 1, from, k = 1, f }) => {
  const n = text.length, s = from && k < 1 ? [...text].map((ch, i) => {
    const ki = clamp01(k * 1.6 - (i / n) * 0.6);
    if (ki >= 1) return ch;
    if (ki <= 0) return from[i] ?? " ";
    return SCRAMBLE[Math.floor(hash(i + f * 0.37, f) * SCRAMBLE.length)];
  }).join("") : text;
  const w = textW(s) * px, x0 = Math.round(x - w / 2), y0 = Math.round(y - (7 * px) / 2);
  const els: React.ReactNode[] = [];
  [...s].forEach((ch, ci) => {
    const g = GLYPHS[ch.toUpperCase()] ?? GLYPHS[" "];
    g.forEach((row, r) => [...row].forEach((bit, c) => {
      if (bit !== "1") return;
      const X = x0 + (ci * 6 + c) * px, Y = y0 + r * px;
      els.push(<rect key={`s${ci}_${r}_${c}`} x={X + px * 0.25} y={Y + px * 0.25} width={px} height={px} fill={RAMPS.ink[0]} opacity={0.7} />);
      els.push(<rect key={`a${ci}_${r}_${c}`} x={X} y={Y} width={px} height={px} fill={r < 3 ? AM[4] : AM[3]} />);
    }));
  });
  return <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, opacity: op }} shapeRendering="crispEdges">{els}</svg>;
};
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const Overlays: React.FC<{ f: number }> = ({ f }) => {
  const els: React.ReactNode[] = [];
  const hookEnd = SHOTS[2][1];
  const big: React.ReactNode[] = [];
  if (f >= 6 && f < hookEnd) {                                     // the hook countdown: 9:00, then ticking down once a second
    const secs = 540 - Math.max(0, Math.floor((f - 24) / FPS) + (f >= 24 ? 1 : 0));
    const pop = Math.min(1, (f - 6 + 1) / 3), fade = clamp01((hookEnd - f) / 6);
    big.push(<BigText key="cd" text={mmss(secs)} x={540} y={760} px={Math.round(24 * pop) || 8} op={fade} f={f} />);
  }
  if (f >= NINE_AT) {                                               // the end: 9:00 returns, turns into 10 YEARS
    const k = clamp01((f - MORPH_AT) / 22), pop = Math.min(1, (f - NINE_AT + 1) / 3);
    const text = f < MORPH_AT ? "  9:00  " : "10 YEARS";                // padded to 8 so "9:00" stays centred into the morph
    const px = f < MORPH_AT ? Math.round(24 * pop) || 8 : Math.round(24 - 6 * EASE.inOut(k));
    big.push(<BigText key="end" text={text} from={f < MORPH_AT ? undefined : "  9:00  "} k={k} x={540} y={760} px={px} op={clamp01((TOTAL - f) / 10)} f={f} />);
  }
  const ri = f - RADIO_A;                                           // the radio waveform on black
  if (ri >= 0 && ri < RADIO.length) {
    const vals = RADIO[ri], n = vals.length, bw = 14, gap = 6, x0 = 540 - (n * (bw + gap) - gap) / 2, cy = 960;
    const fadeIn = clamp01(ri / 8), fadeOut = clamp01((RADIO.length - ri) / 10);
    vals.forEach((v, i) => {
      const h = Math.max(1, Math.round(v * 30)) * 7;
      els.push(<rect key={"r" + i} x={x0 + i * (bw + gap)} y={cy - h / 2} width={bw} height={h} fill={AM[3]} opacity={0.9 * fadeIn * fadeOut} />);
    });
    els.push(<rect key="rl" x={x0 - 30} y={cy - 2} width={n * (bw + gap) + 54} height={4} fill={AM[1]} opacity={0.6 * fadeIn * fadeOut} />);
  }
  return <>{big}<svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }} shapeRendering="crispEdges">{els}</svg></>;
};

const Inner: React.FC<{ onState: (s: { black: number }) => void }> = ({ onState }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(), []);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.85, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.25),
    nv: new NightVisionEffect({ amount: 0, gain: 1.25, lift: 0.015, vig: 0.5 }),
  }), []);
  useEffect(() => { scene.fog = new THREE.Fog(0xffffff, 60, 400); return () => { scene.fog = null; }; }, [scene]);
  const v = world.update(f, camera as THREE.PerspectiveCamera, scene);
  fx.lens.focus = v.focus; fx.lens.cInf = v.fov === ISO_FOV ? 3 : world.cInf;
  fx.nv.amount = world.nv; fx.nv.gain = 1.25 * world.gain;
  onState({ black: world.black });
  return (<>
    <primitive object={world.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
      <primitive object={fx.nv} dispose={null} />
    </EffectComposer>
  </>);
};

/** black overlay opacity per frame (the hook's fade-up, the cut to black, the dip before the sea) - computed without the world */
const blackAt = (f: number) => {
  if (f < 44) return 1 - smooth(10, 44, f);
  const k = shotOf(f), id = SHOTS[k][0];
  if (id === "black") return 1;
  if (id === "sea") return 1 - smooth(DIP_SEA, DIP_SEA + 20, f);
  return 0;
};

export const NeptuneShort: React.FC<{ noPops?: boolean }> = ({ noPops }) => {
  const f = useCurrentFrame();
  const blk = blackAt(f);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.08, far: 3000 }}>
        <Inner onState={() => undefined} />
      </ThreeCanvas>
      {blk > 0 && <AbsoluteFill style={{ background: "#000", opacity: blk }} />}
      <Overlays f={f} />
      {!noPops && <PopUps f={f} pops={POPS} />}
    </AbsoluteFill>
  );
};
