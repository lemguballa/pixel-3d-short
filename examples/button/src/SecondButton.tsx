// "The Second Button" (why Japanese girls ask for the second button on graduation day; from the user's brief) -
// pixel-3d-short (1080x1920). One world, sets far apart: SCHOOL (gate, cherry avenue, building; the fine jacket BUST for the
// button close-ups stands in the avenue), PLATFORM (a country station in the 1940s, sunset), CINEMA (1960), CLASS (a desk by
// the window) and HALL (the clothes rail). Shots are anchored to words (timing.ts) and cut 2 frames before their word.
// The button is the brightest thing in every shot it appears in. No crest, no flag, no combat, no text.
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
import { SPR_W, SPR_H, PX_M, charFrame, drawChar, puffTex, spriteTex, hash, blinkAt, Look, Pose, Facing, PixelPen } from "./sprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { View, isoView, ISO_FOV, view, applyView, prog, EASE, push, truck, crane, creep, orbit, mixView, rack } from "./cams";
import { facingFor, idlePose, travel, travelPose, startle, talkExpr, V2 } from "./motion";
import { sakura } from "./edo";
import { jhouse, trackSegment, locomotive } from "./japan";
import { ridge, pole } from "./abbottabad";
import * as K from "./school";
import { Scatter } from "./scatter";
import { Weather, Particles, weatherLight, SkyPreset, SkyLight, ParticleKind } from "./weather";
import { GLYPHS, textW } from "./popups";
import { W, LE, TOTAL } from "./timing";

export const BUTTON_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "btn" | "confused" | "likes" | "gate" | "spot" | "slide" | "say" | "heart" | "mean" | "rush" | "bare" | "drain" | "war" | "gave"
  | "hands" | "never" | "cinema" | "watch" | "screen" | "desk" | "rail" | "breath" | "asks" | "knows" | "reach";
const SHOTS: [ShotId, number][] = [
  ["btn", 0], ["confused", at(0, 9)], ["likes", at(0, 14)], ["gate", at(1)], ["spot", at(1, 5)], ["slide", at(2)], ["say", at(3)], ["heart", at(3, 9)],
  ["mean", at(4)], ["rush", at(5)], ["bare", at(5, 6)], ["drain", at(6)], ["war", at(7)], ["gave", at(7, 7)], ["hands", at(7, 13)], ["never", at(7, 18)],
  ["cinema", at(8)], ["watch", at(8, 5)], ["screen", at(8, 8)], ["desk", at(9)], ["rail", at(9, 8)], ["breath", at(10)], ["asks", at(10, 10)], ["knows", at(11)], ["reach", at(11, 4)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// events (the sound script and shot_frames.py use the same anchors)
const POINT = W[0][5] - 2;                               // her finger arrives ("asks")
const SNAP = W[2][6] - 2, DULL1 = W[2][10] - 1, DULL3 = W[2][13] - 1;
const HEART = W[3][15] - 1;                              // "heart": thump-thump ...
const FACE1 = W[4][10] - 3, GLIDE2 = W[4][11] - 2, FACE2 = W[4][15] - 3;
const FREEZE = W[6][3];                                  // "story": the petals stop
const TEAR = W[7][10] - 3;                               // "gave": the thread snaps on the platform
const PASS = W[7][13] + 6;                               // the button goes into her palm
const F_TEAR = W[8][11] - 1, F_GIVE = W[8][15] - 1, F_LEAVE = W[8][19] - 2;
const SWITCH = W[9][11] - 2;                             // "switch": the first jacket turns
const INHALE = W[10][8] - 4, ASK = W[10][14] - 2, LOOK = W[11][2] - 2, GRIP = W[11][6] + 4;

// ------------------------------------------------------------------ helpers
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const add = (c: THREE.Vector3, x: number, y: number, z: number) => v3(c.x + x, c.y + y, c.z + z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const S0 = v3(0, 0, 0), PLF = v3(600, 0, 0), CIN = v3(900, 0, 0), CLS = v3(1200, 0, 0), HAL = v3(1300, 0, 0);
const BUST = v3(0, 0.84, -20);                          // the bust's base; its front faces +z (the gate)
const btnAt = (k: number) => v3(BUST.x, BUST.y + K.BUST.BTN[k], BUST.z + K.bustFront(K.BUST.BTN[k]));
const DESK = v3(-2.95, VOX, -0.6);                      // the desk by the window (CLASS local)
const DTOP = VOX + 18 * 0.45 * VOX;

// ------------------------------------------------------------------ cast
const boy = (s: number): Look => ({ skin: "skin", hair: hash(s, 2) < 0.25 ? "hairBr" : "hairBk", hairStyle: hash(s, 3) < 0.4 ? "spiky" : "short", top: "namako", bottom: "namako", shoes: "ink", gakuran: "full", corsage: true, glasses: hash(s, 5) < 0.25, held: hash(s, 6) < 0.5 ? "paper" : undefined });
const girl = (s: number): Look => ({ skin: "skin", hair: hash(s, 2) < 0.45 ? "hairBr" : "hairBk", hairStyle: (["bob", "ponytail", "long", "bun"] as const)[Math.floor(hash(s, 3) * 4)], top: "indigo", bottom: "skin", shoes: "wood", sailor: "red", skirt: "indigo", corsage: true, glasses: hash(s, 5) < 0.2, held: hash(s, 6) < 0.4 ? "paper" : undefined });
const HIM: Look = { skin: "skin", hair: "hairBk", hairStyle: "short", top: "namako", bottom: "namako", shoes: "ink", gakuran: "full" };
const HER: Look = { skin: "skin", hair: "hairBr", hairStyle: "bob", top: "indigo", bottom: "skin", shoes: "wood", sailor: "red", skirt: "indigo", blush: true, clip: "mustard" };
const STUD: Look = { skin: "skin", hair: "hairBk", hairStyle: "short", top: "namako", bottom: "namako", shoes: "ink", gakuran: "full", hat: { kind: "cap", ramp: "namako" }, pack: "khaki" };
const monpe = (top: Look["top"], hs: Look["hairStyle"]): Look => ({ skin: "skin", hair: "hairBk", hairStyle: hs, top, bottom: "slate", shoes: "wood" });
const LOOKS: Record<string, Look> = {
  him: HIM, himB: { ...HIM, blush: true }, her: HER,
  pop: { ...HIM, hairStyle: "spiky", hair: "hairBr" }, bare: { ...HIM, hairStyle: "spiky", hair: "hairBr", gakuran: "open" },
  stud: STUD, stud2: { ...STUD, gakuran: "no2" }, woman: monpe("grey", "bob"), w1: monpe("indigo", "bun"), w2: monpe("khaki", "bun"), w3: monpe("slate", "ponytail"),
  filmgirl: { ...HER, hair: "hairBk", hairStyle: "ponytail", blush: false, clip: undefined },
  a0: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "grey", bottom: "slate", shoes: "ink" }, a1: { skin: "skin", hair: "hairBk", hairStyle: "bun", top: "khaki", bottom: "slate", shoes: "ink" },
  a2: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "wood", bottom: "slate", shoes: "ink" }, a3: { skin: "skin", hair: "hairBk", hairStyle: "bob", top: "rose", bottom: "slate", shoes: "ink" },
};
for (let i = 0; i < 10; i++) { LOOKS["b" + i] = boy(i + 3); LOOKS["g" + i] = girl(i + 41); }
/** graduation crowd: look, x, z, heading, action (h = hands out to a friend, t = talk, w = wave, p = holds the diploma) */
const CROWD: [string, number, number, V2, "h" | "t" | "w" | "p"][] = [
  ["g0", -2.5, -5.2, [1, 0], "h"], ["g1", -1.95, -5.2, [-1, 0], "h"], ["b0", 2.2, -6.5, [-0.5, 1], "p"], ["b1", 2.9, -7.0, [-1, 0.3], "t"],
  ["g2", -2.7, -11.4, [1, 0.3], "t"], ["g3", -2.0, -12.0, [-0.6, 0.8], "p"], ["b2", 2.5, -12.2, [-0.8, 0.6], "w"], ["g4", 2.0, -10.6, [0.2, 1], "p"],
  ["b3", -2.4, -16.6, [1, 0], "h"], ["b4", -1.85, -16.6, [-1, 0], "h"], ["g5", 2.5, -16.0, [-1, 0.2], "t"], ["g6", 1.95, -15.2, [0.6, -0.6], "t"],
  ["b5", -2.2, -22.5, [0.4, 1], "p"], ["g7", 2.3, -23, [-1, 0], "h"], ["g8", 1.75, -23, [1, 0], "h"], ["b6", 2.6, -29, [-1, 0.5], "t"], ["b7", -2.5, -28, [1, 0.4], "w"], ["g9", -1.9, -33, [0, 1], "p"], ["b8", 1.6, -35, [0, 1], "p"],
];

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
type L2 = SkyLight & { tint: [number, number, number]; shadows: boolean; sat: number };
const LIGHTS: Record<string, L2> = {
  day: { lit: [1.66, 1.5, 1.27], shade: [0.5, 0.48, 0.62], lift: [0.05, 0.05, 0.06], top: "#4f8fd6", hor: "#dcebf2", fog: ["#dbe4ea", 60, 340], sun: 2.5, tint: [1.02, 0.97, 0.93], shadows: true, sat: 1.04 },
  drained: { lit: [0.62, 0.6, 0.7], shade: [0.27, 0.27, 0.36], lift: [0.03, 0.03, 0.04], top: "#3c4460", hor: "#8d8794", fog: ["#7d7a8a", 30, 220], sun: 1.0, tint: [0.66, 0.66, 0.78], shadows: true, sat: 0.22 },
  sunset: { lit: [1.6, 1.0, 0.62], shade: [0.36, 0.31, 0.46], lift: [0.05, 0.035, 0.05], top: "#50609a", hor: "#f6a866", fog: ["#e0a078", 50, 420], sun: 2.1, tint: [1.02, 0.82, 0.72], shadows: true, sat: 0.92 },
  cinema: { lit: [0.5, 0.52, 0.6], shade: [0.15, 0.13, 0.17], lift: [0.015, 0.012, 0.018], top: "#08070a", hor: "#08070a", fog: ["#0b090d", 12, 40], sun: 1.0, tint: [0.55, 0.57, 0.68], shadows: false, sat: 0.9 },
  inside: { lit: [1.72, 1.5, 1.18], shade: [0.46, 0.43, 0.46], lift: [0.05, 0.048, 0.05], top: "#5a96d8", hor: "#e2eef2", fog: ["#dde6ea", 60, 300], sun: 2.2, tint: [1.0, 0.95, 0.9], shadows: true, sat: 1.0 },
};
const mixL = (A: L2, B: L2, k: number): L2 => {
  const n = (a: number, b: number) => a + (b - a) * k, t3 = (a: number[], b: number[]) => [n(a[0], b[0]), n(a[1], b[1]), n(a[2], b[2])] as [number, number, number];
  const hx = (a: string, b: string) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  return { lit: t3(A.lit, B.lit), shade: t3(A.shade, B.shade), lift: t3(A.lift, B.lift), top: hx(A.top, B.top), hor: hx(A.hor, B.hor), fog: [hx(A.fog[0], B.fog[0]), n(A.fog[1], B.fog[1]), n(A.fog[2], B.fog[2])], sun: n(A.sun, B.sun), tint: t3(A.tint, B.tint), shadows: A.shadows, sat: n(A.sat, B.sat) };
};
const SUN = v3(-0.5, 0.62, 0.6).normalize(), SUNSET = v3(-0.8, 0.34, 0.36).normalize(), SUN_WIN = v3(-0.8, 0.52, 0.22).normalize(), SUN_HALL = v3(-0.35, 0.6, 0.72).normalize();

// ------------------------------------------------------------------ pixel textures
/** the film: a grey airfield evening and two original silhouettes. Integer pixel positions; 96 x 72 px = the sprites' pixel size */
type Film = { px: number; pf: number; parm: Pose["arm"]; pmir: boolean; garm: Pose["arm"]; btn: [number, number] | null; nod: number };
const filmTex = (s: Film) => spriteTex("film|" + JSON.stringify(s), 96, 72, (p) => {
  const G = RAMPS.grey;
  for (let y = 0; y < 72; y++) for (let x = 0; x < 96; x++) p.dither(x, y, y < 30 ? G[2] : G[3], y < 30 ? G[3] : G[4], clamp01(y < 30 ? y / 30 : (y - 30) / 26));
  for (const [x, y, w] of [[12, 13, 15], [26, 10, 10], [70, 18, 18], [84, 15, 10]]) { p.ell(x, y, w * 0.6, 2.2, G[4]); p.ell(x + 3, y - 1.5, w * 0.3, 1.8, G[4]); }
  for (let x = 0; x < 96; x++) { const h = 53 - Math.round(2.4 + 1.8 * Math.sin(x * 0.09) + 1.2 * Math.sin(x * 0.23 + 1)); for (let y = h; y < 58; y++) p.set(x, y, G[2]); }
  for (let y = 57; y < 72; y++) for (let x = 0; x < 96; x++) p.set(x, y, hash(Math.floor(x / 3), y) < 0.3 ? G[0] : G[1]);
  const lum = (c: string) => { const h = new THREE.Color(c); return 0.3 * h.r + 0.6 * h.g + 0.1 * h.b; };
  const fig = (L: Look, P: Pose, ox: number) => {
    const q = new PixelPen(SPR_W, SPR_H); drawChar(q, L, P); if (P.mirror) q.flipX();
    for (let y = 0; y < SPR_H; y++) for (let x = 0; x < SPR_W; x++) if (q.filled(x, y)) p.set(ox + x, y + 19, lum(q.get(x, y)!) > 0.32 ? G[1] : G[0]);
  };
  fig({ skin: "skin", hair: "hairBk", hairStyle: "bob", top: "grey", bottom: "grey", shoes: "ink", skirt: "grey" }, { facing: "three", frame: -1, arm: s.garm, nod: s.nod }, 20);
  fig({ skin: "skin", hair: "hairBk", hairStyle: "short", top: "grey", bottom: "grey", shoes: "ink", hat: { kind: "fieldcap", ramp: "grey" } }, { facing: s.pf < 0 ? "three" : "side", frame: s.pf, steps: 8, arm: s.parm, mirror: s.pmir }, s.px);
  if (s.btn) { const [x, y] = s.btn; p.rect(x, y, 2, 2, "#ffffff"); if (s.btn[0] !== 60) for (const [a, b] of [[-1, 0], [2, 1], [0, -1], [1, 2]]) p.set(x + a, y + b, G[5]); }
}, false);
/** a head portrait in a disc, for the button's face */
const faceTex = (who: "him" | "her") => spriteTex("face|" + who, 18, 18, (p) => {
  const q = new PixelPen(SPR_W, SPR_H); drawChar(q, LOOKS[who], { facing: "front", frame: -1, expr: "happy" }); q.outline("ink");
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
    if (Math.hypot(x - 8.5, y - 8.5) > 8.9) continue;
    const c = q.get(x + 7, y + 7); p.set(x, y, c ?? (who === "him" ? RAMPS.mustard[3] : RAMPS.sakura[2]));
  }
}, false);
const glowTex = () => spriteTex("sb|glow", 64, 64, (p) => { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 31.5), h = (n: number) => Math.round(n * k * k).toString(16).padStart(2, "0"); if (k > 0) p.set(x, y, "#" + h(255) + h(196) + h(96)); } }, false);
const starTex = () => spriteTex("sb|star", 13, 13, (p) => { for (let k = 0; k < 7; k++) { const c = k < 3 ? "#ffffff" : k < 5 ? "#fff0b8" : "#d9a441"; p.set(6 + k, 6, c); p.set(6 - k, 6, c); p.set(6, 6 + k, c); p.set(6, 6 - k, c); } for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { p.set(6 + a, 6 + b, "#ffffff"); p.set(6 + 2 * a, 6 + 2 * b, "#d9a441"); } }, false);
const sunTex = () => spriteTex("sb|sun", 40, 40, (p) => { for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const d = Math.hypot(x - 19.5, y - 19.5); if (d < 19.5) p.set(x, y, d < 10 ? "#ffe2a8" : d < 13 ? "#c8783c" : d < 16 ? "#6e3a20" : "#2c150c"); } }, false);

// ------------------------------------------------------------------ the world
type Built = { geo: THREE.BufferGeometry; grid: VoxelGrid };
type Glow = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial };
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#ffffff", 2.0);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather; parts: Particles;
  A: Actor[] = []; puffs: Glow[] = []; glows: Glow[] = []; stars: Glow[] = [];
  bust: THREE.Object3D; btns: { g: THREE.Group; mat: THREE.MeshLambertMaterial }[] = []; loose: { g: THREE.Group; mat: THREE.MeshLambertMaterial };
  faces: Record<"him" | "her", Glow>;
  hands: Record<string, THREE.Group> = {};
  train = new THREE.Group(); sunDisc!: THREE.Mesh; screen!: THREE.MeshBasicMaterial; beam!: THREE.Mesh;
  gobo: THREE.Mesh;
  trees: THREE.Object3D[] = [];
  coats: { g: THREE.Group; a: THREE.Object3D; b: THREE.Object3D }[] = [];
  private cache = new Map<string, Built>();
  private na = 0; private np = 0; private ng = 0; private ns = 0;
  private skyP: SkyPreset | null = "fair"; private sunDir = SUN; private Lcur: SkyLight = LIGHTS.day;
  cInf = 7; bloom = 0.8; cover = false;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const tile = (key: string, cols: string[], noise: (x: number, y: number) => number, n = 16) => spriteTex(key, n, n, (p) => {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
    }, true);
    const ground = (w: number, d: number, c: THREE.Vector3, tex: THREE.Texture, y = 0, rep = 16 * VOX) => {
      const t = tex.clone(); t.repeat.set(w / rep, d / rep); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t }))); m.rotation.x = -Math.PI / 2; m.position.set(c.x, y, c.z); m.receiveShadow = true; R.add(m); return m;
    };
    const PL = RAMPS.plaster, SA = RAMPS.sand, CO = RAMPS.concrete, GS = RAMPS.grass, SK = RAMPS.sakura, SV = RAMPS.silver, MO = RAMPS.moss, WT = RAMPS.wheat, PE = RAMPS.peat;
    const h2 = (x: number, y: number, s: number, n = 2) => hash(Math.floor(x / n) * 0.61 + s, Math.floor(y / n) * 0.47);
    const yardT = tile("sb|yard", [SA[2], PL[2], SA[2], PL[2], PL[3]], (x, y) => h2(x, y, 5));
    const pathT = tile("sb|path", [CO[3], CO[3], CO[4], CO[3], SK[3]], (x, y) => (y % 16 === 0 ? 0.05 : hash(x * 1.7 + 3, y * 0.9) > 0.94 ? 0.95 : 0.7 * h2(x, y, 9)), 32);
    const vergeT = tile("sb|verge", [GS[1], MO[2], GS[1], MO[3], SK[3], SK[4]], (x, y) => { const q = hash(x * 1.3 + 1, y * 2.1); return q > 0.86 ? 0.75 + (q - 0.86) : 0.6 * h2(x, y, 2); }, 32);
    const roadT = tile("sb|road", [SV[1], SV[2], CO[1], SV[2]], (x, y) => hash(x * 0.9 + 2, y * 0.7));
    const fieldT = tile("sb|field", [MO[1], MO[2], WT[1], MO[2], MO[3]], (x, y) => (x % 4 === 0 ? 0.05 : 0.2 + 0.75 * hash(x * 0.3, Math.floor(y / 3) * 0.9)));
    const earthT = tile("sb|earth", [PE[3], MO[1], PE[3], MO[2], PE[4]], (x, y) => h2(x, y, 4));

    // ---------------- SCHOOL: gate at z 0 (the avenue runs to -z), the street outside (+z)
    {
      ground(240, 130, add(S0, 0, 0, -61), yardT, -0.06); ground(240, 80, add(S0, 0, 0, 44), yardT, -0.06);
      ground(6, 64, add(S0, 0, 0, -28), pathT, 0.02, 32 * VOX); for (const s of [-1, 1]) ground(5.4, 50, add(S0, s * 5.7, 0, -27), vergeT, 0.0, 32 * VOX);
      ground(240, 7, add(S0, 0, 0, 6.6), roadT, 0.0); ground(8, 4, add(S0, 0, 0, 2.2), pathT, 0.05, 32 * VOX); ground(7, 30, add(S0, 0, 0, 25), roadT, 0.0);
      for (const s of [-1, 1]) {
        this.put("pillar" + s, () => K.gatePillar(s > 0), add(S0, s * 3.3, 0, 0), 0, 1, R, 4);
        for (let i = 0; i < 4; i++) this.put("swall", () => K.schoolWall(100), add(S0, s * (8.2 + i * 9), 0, 0), 0, 1, R, 5);
      }
      this.put("slide", () => K.gateSlide(), add(S0, 6.2, 0, -0.5), 0, 1, R, 6);
      this.put("school", () => K.schoolBuilding(), add(S0, 0, 0, -64), 0, 2, R, 7); this.put("porch", () => K.porch(), add(S0, 0, 0, -60.6), 0, 2, R, 8);
      const tree = (i: number, x: number, z: number, s = 2) => this.put("sak" + (i % 4), () => sakura(11 + (i % 4) * 7), add(S0, x, 0, z), i * 1.9, s, R, 20 + (i % 4));
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) this.trees[i * 2 + (s > 0 ? 1 : 0)] = tree(i * 2 + (s > 0 ? 1 : 0), s * (6.3 + 0.5 * hash(i, s + 3)), -5.5 - i * 7.2, 2 + 0.25 * hash(i, s));
      for (const [i, x, z] of [[1, -17, -10], [2, 18, -14], [3, -20, -34], [0, 21, -38], [1, -26, 16], [2, -14, 17], [0, 15, 16.5], [1, 28, 17]] as const) tree(i, x, z, 2.1);
      [[-19, 24, 1], [-9, 24, 2], [1, 42, 3], [11, 24, 4], [21, 24, 5]].forEach(([x, z, s]) => this.put("jh" + s, () => jhouse(s + 3, { w: 80 + (s % 3) * 10, d: 60, storeys: 2 }), add(S0, x, 0, z), Math.PI, 1, R, s));
      for (const i of [-3, -2, -1, 1, 2, 3]) this.put("swallO", () => K.schoolWall(100), add(S0, i * 9, 0, 11.5), Math.PI, 1, R, 5);
      const sc = new Scatter(R, this.vmat), lens = [v3(0, 0, -14), v3(0, 0, -26), v3(1.5, 0, 12)];
      for (const s of [-1, 1]) sc.fill({ center: add(S0, s * 5.8, 0, -27), size: [4.6, 48] }, "town", { seed: 5 + s, density: 1.6, lenses: lens });
      sc.fill({ center: add(S0, 0, 0, 10.6), size: [44, 1.2] }, "town", { seed: 9, density: 1.5 });
    }
    // the bust, its five buttons, the hands and a loose button
    this.bust = this.put("bust", () => K.bust(), BUST, 0, 1, R, 9);
    const mkBtn = () => {
      const mat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true })), g = new THREE.Group();
      const grid = K.button(), m = new THREE.Mesh(grid.geometry(0.02, 3), mat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(grid.scale); m.position.y = -(grid.h * K.BTN_VOX) / 2; m.position.z = (grid.d * K.BTN_VOX) / 2;
      g.add(m); R.add(g); return { g, mat };
    };
    for (let k = 0; k < 5; k++) { const b = mkBtn(); b.g.position.copy(btnAt(k)); this.btns.push(b); }
    this.loose = mkBtn();
    const face = (w: "him" | "her"): Glow => { const mat = new THREE.MeshBasicMaterial({ map: faceTex(w), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, color: new THREE.Color(1.1, 1.1, 1.1) }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.0285, 0.0285), mat); mesh.renderOrder = 7; R.add(mesh); return { mesh, mat }; };
    this.faces = { him: face("him"), her: face("her") };
    const mkHand = (key: string, kind: "point" | "pinch" | "palm", sl: "indigo" | "namako" | "grey", stripes: boolean) => {
      const g = new THREE.Group(), o = this.obj("hand" + key, () => K.hand(kind, sl, stripes), 3);
      o.position.set(-K.HAND.TIP, -(kind === "point" ? 14 : kind === "pinch" ? 11 : 12) * K.FINE, 0); g.add(o); g.visible = false; R.add(g); this.hands[key] = g;
    };
    mkHand("herPoint", "point", "indigo", true); mkHand("hisPinch", "pinch", "namako", false); mkHand("herPalm", "palm", "grey", false);

    // ---------------- PLATFORM (PLF): the track at z < 0, the platform z 0..5.4, the line runs to -x into the sunset
    {
      const P = PLF;
      ground(420, 420, add(P, 0, 0, 0), fieldT, -1.0, 24 * VOX); ground(260, 9, add(P, -80, 0, -2.2), earthT, -0.94);
      this.put("plat", () => K.platform(), add(P, -1, -0.9, 2.7), 0, 1, R, 11);
      for (let i = -1; i < 13; i++) this.put("trk", () => trackSegment(140), add(P, 12.6 - i * 12.6, -0.9, -1.75), 0, 1, R, 12);
      this.put("shel", () => K.shelter(), add(P, -7.2, 0, 3.3), 0, 1, R, 13);
      this.put("nboard", () => K.nameBoard(), add(P, 3.4, 0, 4.4), Math.PI / 2 - 0.5, 1, R, 14);
      this.put("plamp", () => K.platLamp(), add(P, -1.2, 0, 4.6), Math.PI / 2, 1, R, 15);
      this.put("oldc", () => K.oldCarriage(), v3(6.0, -0.62, 0), 0, 1, this.train, 16); this.put("oldc", () => K.oldCarriage(), v3(-9.7, -0.62, 0), 0, 1, this.train, 16);
      this.put("loco", () => locomotive(), v3(-24.6, -0.62, 0), Math.PI, 1, this.train, 17);
      this.train.position.set(P.x, 0, P.z - 1.75); R.add(this.train);
      for (let i = 0; i < 7; i++) this.put("tpole", () => pole(), add(P, 8 - i * 17, -0.9, 8.5), 0, 1, R, 18);
      this.put("rdg", () => ridge(280, 70, 5), add(P, -330, -12, 0), Math.PI / 2, 8, R, 19, false);
      const sc = new Scatter(R, this.vmat); sc.fill({ center: add(P, -20, 0, 12), size: [70, 12] }, "meadow", { seed: 3, density: 0.7, y: -1.0 });
      for (const [x, z, s] of [[-30, 16, 2], [-44, 22, 4], [-52, -18, 5]]) this.put("jhp" + s, () => jhouse(s + 8, { w: 84, d: 60, storeys: 1 }), add(P, x, -1.0, z), Math.PI / 2, 1, R, s);
      this.sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sunTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, color: new THREE.Color(1.5, 1.35, 1.2) }));
      this.sunDisc.scale.setScalar(110); this.sunDisc.renderOrder = -5; R.add(this.sunDisc);
    }
    // ---------------- CINEMA (CIN): the screen on -z, seats facing it
    {
      const C = CIN, z0 = -(K.CINE.D * VOX) / 2;
      this.put("hall", () => K.cinemaHall(), C, 0, 1, R, 21, false);
      this.screen = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, map: filmTex({ px: 45, pf: -1, parm: "down", pmir: true, garm: "down", btn: null, nod: 0 }) });
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(K.CINE.SX * VOX, K.CINE.SH * VOX), this.screen);
      sm.position.copy(add(C, 0, (K.CINE.SY + K.CINE.SH / 2) * VOX, z0 + 3.3 * VOX)); R.add(sm);
      for (let i = 0; i < 5; i++) { this.put("seats", () => K.seatRow(5), add(C, 0, VOX, -0.9 + i * 1.15), 0, 1, R, 22); for (const s of [-1, 1]) this.put("seats3", () => K.seatRow(3), add(C, s * 3.05, VOX, -0.9 + i * 1.15), 0, 1, R, 23); }
      const bg = new THREE.ConeGeometry(2.4, 12, 4, 1, true); bg.rotateY(Math.PI / 4); bg.translate(0, -6, 0); bg.rotateX(Math.PI / 2);   // apex at the origin, opening toward -z
      this.beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: "#5a6478", transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      this.beam.position.copy(add(C, 0, 4.7, 6.2)); this.beam.rotation.x = -0.13; R.add(this.beam);
    }
    // ---------------- CLASS (a desk by the window) and HALL (the clothes rail)
    {
      for (const [k, C] of [[0, CLS], [1, HAL]] as const) {
        this.put("class", () => K.classroom(), C, 0, 1, R, 31);
        ground(40, 60, add(C, -25, 0, 0), vergeT, -0.5, 32 * VOX);
        [[-9, -2.5, 0], [-11, 4, 1], [-12, -9, 2], [-17, 1, 3]].forEach(([x, z, i]) => this.put("sak" + i, () => sakura(11 + i * 7), add(C, x, -0.5, z), i * 2.2 + k, 2, R, 20 + i));
      }
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { const p = add(CLS, DESK.x + c * 1.35, VOX, DESK.z - 1.25 + r * 1.25); this.put("sdesk", () => K.schoolDesk(), p, 0, 1, R, 32); this.put("schair", () => K.schoolChair(), add(p, 0, 0, 0.42), Math.PI, 1, R, 33); }
      this.put("tube", () => K.diplomaTube(), add(CLS, DESK.x + 0.06 - 0.043, DTOP + 0.001, DESK.z + 0.01), Math.PI / 2, 1, R, 37);
      this.put("rail", () => K.clothesRail(), add(HAL, 0.2, VOX, -0.9), 0, 1, R, 34);
      for (let i = 0; i < 8; i++) {
        const g = new THREE.Group(); g.position.copy(add(HAL, -1.62 + i * 0.52, VOX + 1.66 - 0.845, -0.9));
        const a = this.obj("gk", () => K.hangJacket("gakuran"), 35), b = this.obj("bz", () => K.hangJacket("blazer"), 36); g.add(a, b); R.add(g); this.coats.push({ g, a, b });
      }
    }

    this.gobo = new THREE.Mesh(new THREE.BoxGeometry(9, 0.02, 7), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); this.gobo.castShadow = true; this.gobo.visible = false; R.add(this.gobo);   // shadow only
    for (let i = 0; i < 60; i++) this.A.push(makeActor(R));
    const pool = (n: number, map: () => THREE.Texture, hdr: number, additive: boolean) => Array.from({ length: n }, () => {
      const mat = new THREE.MeshBasicMaterial({ map: map(), transparent: true, depthWrite: false, opacity: 0, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive, color: new THREE.Color(hdr, hdr, hdr) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; mesh.renderOrder = 6; R.add(mesh); return { mesh, mat };
    });
    this.puffs = pool(40, () => puffTex(1), 0.85, false); this.glows = pool(4, glowTex, 1.2, true); for (const g of this.glows) g.mat.depthTest = false;   // the cloth cut the glow along a hard line
    this.stars = pool(8, starTex, 2.2, true);
    this.weather = new Weather(R); this.parts = new Particles(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 400;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    R.add(this.sun, this.sun.target);
  }

  obj(key: string, build: () => VoxelGrid, seed = 3, shadow = true) {
    let b = this.cache.get(key);
    if (!b) { const grid = build(); b = { grid, geo: grid.geometry(0.035, seed) }; this.cache.set(key, b); }
    const grp = new THREE.Group(); const m = new THREE.Mesh(b.geo, this.vmat); m.castShadow = shadow; m.receiveShadow = true; grp.add(m);
    if (b.grid.lamps.length) grp.add(b.grid.lampMesh(3));
    grp.scale.setScalar(b.grid.scale);
    return grp;
  }
  put(key: string, build: () => VoxelGrid, p: THREE.Vector3, ry = 0, s = 1, parent: THREE.Object3D = this.root, seed = 3, shadow = true) {
    const o = this.obj(key, build, seed, shadow); o.position.copy(p); o.rotation.y = ry; o.scale.multiplyScalar(s); parent.add(o); return o;
  }
  setLight(B: L2, sky: SkyPreset | null, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir: THREE.Vector3, shadowR = 16) {
    const L = sky ? weatherLight(B, sky) : B;
    this.Lcur = L; this.skyP = sky; this.sunDir = sunDir;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = B.sat;
    CHAR.uCharTint.value.set(...B.tint); CHAR.uCharShade.value = 0.82;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun; this.sun.castShadow = B.shadows;
    this.sun.target.position.copy(sunAt); this.sun.position.copy(sunAt).addScaledVector(sunDir, 150);
    this.sun.shadow.normalBias = shadowR < 2 ? 0.002 : 0.03;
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
  crowd(v: View, t: number, skip: (x: number, z: number) => boolean = () => false) {
    CROWD.forEach(([l, x, z, h, act], i) => {
      if (skip(x, z)) return;
      const arm: Pose["arm"] = act === "h" ? "mid" : act === "p" ? "hold" : act === "w" ? (Math.floor(t * 3 + i) % 4 < 2 ? "up" : "mid") : "down";
      this.person(l, add(S0, x, 0.02, z), v, t, { heading: h, seed: i + 5, pose: { arm, expr: act === "t" ? talkExpr(i + 5, t, Math.floor(t * 0.7 + i) % 2 === 0, "happy") : i % 3 === 0 ? "neutral" : "happy" } });
    });
  }
  private fx(P: Glow[], i: number, p: THREE.Vector3, size: number, op: number) { if (i >= P.length || op <= 0.003) return; const d = P[i]; d.mesh.visible = true; d.mesh.position.copy(p); d.mesh.scale.setScalar(size); d.mat.opacity = op; }
  puff(p: THREE.Vector3, size: number, op: number) { this.fx(this.puffs, this.np++, p, size, op); }
  glow(p: THREE.Vector3, size: number, op: number) { this.fx(this.glows, this.ng++, p, size, op); }
  star(p: THREE.Vector3, size: number, op: number) { this.fx(this.stars, this.ns++, p, size, op); }
  /** show the bust: gain per button (1 = gold in the sun), scale per button */
  bustOn(gain: number[] = [1, 1.25, 1, 1, 1], scale: number[] = [1, 1, 1, 1, 1]) {
    this.bust.visible = true;
    this.btns.forEach((b, k) => { b.g.visible = true; b.g.scale.setScalar(scale[k]); b.mat.color.setScalar(gain[k]); });
  }
  handAt(key: string, tip: THREE.Vector3, ry: number, rz: number, rx = 0) { const h = this.hands[key]; h.visible = true; h.position.copy(tip); h.rotation.set(rx, ry, rz, "YZX"); }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = prog(f, a, b), t = f / FPS, tl = (f - a) / FPS, T = (e: number) => e / FPS;
    for (const p of [this.A as { mesh: THREE.Mesh }[], this.puffs, this.glows, this.stars]) for (const d of p) d.mesh.visible = false;
    this.bust.visible = false; for (const q of this.btns) q.g.visible = false; this.loose.g.visible = false; for (const h of Object.values(this.hands)) h.visible = false;
    for (const w of ["him", "her"] as const) this.faces[w].mesh.visible = false;
    this.na = 0; this.np = 0; this.ng = 0; this.ns = 0; this.cInf = 7; this.bloom = 0.8;
    this.trees.forEach((o, i) => { o.visible = !(id === "rush" && i % 2 === 1 && i < 6); });   // the iso lens looks in over these
    this.gobo.visible = false; this.sunDisc.visible = false; this.train.position.x = PLF.x;
    let pt = f, petals: { kind: ParticleKind | null; center?: THREE.Vector3; density?: number; box?: [number, number, number]; minDist?: number } = { kind: "sakura", density: 0.8 };
    const close = (kb: number, d: number, ax = -0.16, ay = 0.06, fov = 30) => { const p = btnAt(kb); return view(add(p, ax * d, ay * d, d), p, fov); };
    const faceOn = (w: "him" | "her", kb: number, op: number, s: number) => { const q = this.faces[w]; q.mesh.visible = op > 0.01; q.mat.opacity = op; q.mesh.scale.setScalar(s); q.mesh.position.copy(btnAt(kb)); q.mesh.position.z += 0.0125 * s; };
    let v: View;

    switch (id) {
      case "btn": {                                                          // the gold button; her finger arrives on "asks"
        v = push(close(1, 0.6, -0.2, 0.05), u, 0.1, EASE.inOut);
        if (this.cover) { v.pos.y += 0.05; v.look.y += 0.05; this.glow(add(btnAt(1), 0, 0, 0.004), 0.22, 0.4); }                // the cover: room for the title above the first button
        this.setLight(LIGHTS.day, "fair", scene, btnAt(1), SUN, 0.8); this.cInf = 13; this.bloom = 0.95;
        this.bustOn([0.9, 1.45, 0.9, 0.9, 0.9]);
        const e = EASE.out(prog(f, POINT - 32, POINT)), tap = f > POINT ? 0.004 * Math.max(0, Math.sin((f - POINT) * 0.45)) * Math.exp(-(f - POINT) / 9) : 0;
        const tip = add(btnAt(1), -0.021 - 0.13 * (1 - e), -0.019 - 0.15 * (1 - e), 0.022 + 0.1 * (1 - e) + tap);
        if (f > POINT - 33) this.handAt("herPoint", tip, 0.62, 0.5);
        this.star(add(btnAt(1), 0.008, 0.009, 0.02), 0.03, 0.9 * Math.max(0, Math.sin(Math.PI * clamp01((f - 6) / 16))));
        break;
      }
      case "confused": {                                                     // over her shoulder: he looks at the button, then up, puzzled
        const H = add(S0, 0.3, 0.02, -20.2), G = add(S0, -0.5, 0.02, -18.9);
        v = creep(view(add(S0, -0.75, 1.45, -13.9), add(S0, 0.02, 1.0, -20), 34), u, 0.06);
        this.setLight(LIGHTS.day, "fair", scene, H, SUN, 12); this.cInf = 9;
        const down = tl < 0.55;
        this.person("him", H, v, t, { heading: [-0.25, 1], seed: 1, pose: down ? { nod: 1, gaze: 0 } : { expr: "puzzled", gaze: -1 } });
        this.person("her", G, v, t, { heading: [0.45, -1], seed: 2, pose: { arm: "down" } });
        break;
      }
      case "likes": {                                                        // her: blushing, hands together; looks up on "likes"
        const G = add(S0, 0, 0.02, -18.9), up = f >= W[0][18] - 2;
        v = push(view(add(S0, 0.7, 1.35, -25.2), add(G, 0, 1.06, 0), 32), u, 0.8, EASE.out);
        this.setLight(LIGHTS.day, "fair", scene, G, v3(0.5, 0.62, -0.6).normalize(), 12); this.cInf = 10;
        this.person("her", G, v, t, { heading: [0.12, -1], seed: 2, pose: { arm: "hold", nod: up ? 0 : 1, gaze: up ? 0 : -1, expr: f >= W[0][19] ? "happy" : "neutral" } });
        break;
      }
      case "gate": {                                                         // graduation day: the gate, the avenue, everybody
        v = crane(view(add(S0, 0.7, 6.8, 16.5), add(S0, -0.05, 3.3, -12), 44), u, -3.9, 0.2, EASE.inOut);
        this.setLight(LIGHTS.day, "fair", scene, add(S0, 0, 0, -10), SUN, 24); this.cInf = 5;
        this.person("him", add(S0, 0.6, 0.02, -19), v, t, { heading: [0, 1], seed: 1 });
        const w = travel([[-6.4, 3.4], [-0.6, 3.0], [-0.5, -3.5]], tl, { t0: -1.6, speed: 1.5 });
        this.person("her", add(w.pos, 0, 0.05, 0), v, t, { heading: w.heading, seed: 2, pose: travelPose(w) });
        this.crowd(v, t);
        petals = { kind: "sakura", density: 3.2, box: [34, 12, 46], center: add(S0, 0, 5, -8) };
        break;
      }
      case "spot": {                                                         // she stops; he is there, across the crowd (rack focus)
        const G = add(S0, -0.62, 0.02, -8), H = add(S0, 0.42, 0.02, -17.6);
        v = creep(view(add(S0, -0.35, 1.75, -2.1), add(S0, 0.0, 1.15, -13), 34), u, 0.05);
        this.setLight(LIGHTS.day, "fair", scene, add(S0, 0, 0, -13), SUN, 16);
        v.focus = rack(5.9, 15, prog(f, a + 12, a + 34)); this.cInf = 11;
        this.person("him", H, v, t, { heading: [0.15, 1], seed: 1, pose: { expr: "happy" } });
        this.person("her", G, v, t, { heading: [0.1, -1], seed: 2, pose: { breath: tl > 1.0 ? 0 : 1 } });
        this.crowd(v, t, (x, z) => z > -9 || (z < -19 && Math.abs(x) < 1.9));
        petals = { kind: "sakura", density: 1.1, box: [16, 9, 24], center: add(S0, 0, 3, -15) };
        break;
      }
      case "slide": {                                                        // down the five buttons, snap back to the second
        const dn = EASE.inOut(prog(f, a, SNAP - 5)), sn = EASE.back(prog(f, SNAP - 5, SNAP + 5));
        const top = close(0, 0.58, -0.3, 0.04), low = close(4, 0.58, -0.3, 0.04), two = close(1, 0.54, -0.12, 0.04);
        v = f < SNAP - 5 ? mixView(top, low, dn) : creep(mixView(low, two, sn), prog(f, SNAP + 5, b), 0.08);
        v.focus = v.pos.distanceTo(v.look);
        this.setLight(LIGHTS.day, "fair", scene, btnAt(2), SUN, 0.8); this.cInf = 12; this.bloom = 0.95;
        const d1 = smooth(DULL1 + 2, DULL1 + 8, f), d3 = smooth(DULL3 + 2, DULL3 + 8, f), on = smooth(SNAP - 2, SNAP + 4, f);
        const hop = (e: number) => 1 + 0.16 * Math.sin(Math.PI * clamp01((f - e + 2) / 8));
        this.bustOn([1.05 - 0.72 * d1, 1.05 + 0.5 * on, 1.05 - 0.72 * d3, 1.05 - 0.3 * on, 1.05 - 0.3 * on], [hop(DULL1), hop(SNAP + 3), hop(DULL3), 1, 1]);
        this.star(add(btnAt(1), 0.008, 0.009, 0.02), 0.045, Math.max(0, Math.sin(Math.PI * clamp01((f - SNAP - 1) / 16))));
        break;
      }
      case "say": {                                                          // classmates explain: a shrug, hands on the chest
        const C = add(S0, 0.2, 0.02, -31), same = f >= W[3][6] - 2, why = f > W[3][1] - 3;
        v = orbit({ center: C, r: 8.9, h: 1.7, a0: -14, a1: 12, u, fov: 34, lookY: 1.05, ease: EASE.linear });
        this.setLight(LIGHTS.day, "fair", scene, C, SUN, 14); this.cInf = 9;
        this.person("g4", add(C, 0, 0, -0.35), v, t, { heading: [0, 1], seed: 11, pose: { arm: f < W[3][3] - 2 ? "down" : same ? "hold" : "midBoth", expr: talkExpr(11, t, f > W[3][3] && f < LE[3], "happy") } });
        this.person("g1", add(C, -0.92, 0, 0.1), v, t, { heading: [0.7, 0.7], seed: 12, pose: { arm: same ? "hold" : "down", expr: "happy", nod: same && (f - W[3][6]) % 16 < 7 ? 1 : 0 } });
        this.person("b1", add(C, 0.92, 0, 0.1), v, t, { heading: [-0.7, 0.7], seed: 13, pose: { arm: same ? "hold" : why ? "midBoth" : "down", expr: why && !same ? "puzzled" : "happy" } });
        break;
      }
      case "heart": {                                                        // the button thumps like a heartbeat
        v = push(close(1, 0.62, 0.22, -0.02), u, 0.2, EASE.inOut);
        this.setLight(LIGHTS.day, "fair", scene, btnAt(1), SUN, 0.8); this.cInf = 13; this.bloom = 1.05;
        let th = 0; for (const [e, s] of [[0, 1], [8, 0.65], [28, 1], [36, 0.65]]) { const x = f - HEART - e; if (x >= 0) th = Math.max(th, s * Math.exp(-x / 4) * Math.min(1, (x + 1) / 2)); }
        this.bustOn([0.85, 1.4 + 0.5 * th, 0.85, 0.85, 0.85], [1, 1 + 0.24 * th, 1, 1, 1]);
        this.glow(add(btnAt(1), 0, 0, 0.004), 0.12 + 0.09 * th, 0.2 + 0.35 * th);
        break;
      }
      case "mean": {                                                         // all five glint; the first shows himself, the second shows her
        const wide = close(2, 1.0, -0.22, 0.1, 30), one = creep(close(0, 0.42, -0.1, 0.03), prog(f, W[4][6] + 4, GLIDE2 + 20), 0.12, EASE.linear), two = close(1, 0.36, -0.1, 0.03);
        const m1 = EASE.inOut(prog(f, W[4][6] + 4, W[4][8] + 10)), m2 = EASE.inOut(prog(f, GLIDE2, GLIDE2 + 20));
        v = m2 > 0 ? mixView(one, creep(two, prog(f, GLIDE2, b), 0.1), m2) : mixView(creep(wide, prog(f, a, W[4][8]), 0.06), one, m1);
        v.focus = v.pos.distanceTo(v.look);
        this.setLight(LIGHTS.day, "fair", scene, btnAt(2), SUN, 0.8); this.cInf = 12; this.bloom = 0.95;
        const f1 = smooth(FACE1, FACE1 + 7, f), f2 = smooth(FACE2, FACE2 + 7, f), gl = [0, 1, 2, 3, 4].map((i) => Math.max(0, Math.sin(Math.PI * clamp01((f - W[4][2] - i * 5) / 12))));
        const s1 = 1 + 0.5 * EASE.back(prog(f, FACE1, FACE1 + 9)), s2 = 1 + 0.5 * EASE.back(prog(f, FACE2, FACE2 + 9));
        this.bustOn(gl.map((g, i) => 1.05 + 0.5 * g + (i === 1 ? 0.2 : 0)), [s1, s2, 1, 1, 1]);
        gl.forEach((g, i) => this.star(add(btnAt(i), 0.008, 0.009, 0.02), 0.04, g));
        faceOn("him", 0, f1, s1); faceOn("her", 1, f2, s2);
        if (f2 > 0) this.glow(add(btnAt(1), 0, 0, 0.002), 0.12, 0.4 * f2);
        break;
      }
      case "rush": {                                                         // the popular boy: girls come running from every side
        const C = add(S0, 0, 0.02, -15);
        v = isoView(add(C, 0, 0.7, 0), 9.4 - 0.8 * EASE.inOut(u), [0.55, 0.8, 1]);
        this.setLight(LIGHTS.day, "fair", scene, C, SUN, 12);
        const st = startle(t, T(a + 14));
        this.person("pop", add(C, 0, st.dy, 0), v, t, { heading: [0.5, 1], seed: 4, pose: { arm: st.arm ?? (tl > 1.4 ? "both" : "down"), expr: st.expr ?? (tl > 0.4 ? "shock" : "happy"), crouch: st.crouch } });
        for (let i = 0; i < 10; i++) {
          const an = (i / 10) * Math.PI * 2 + 0.3, r0 = 5.4 + hash(i, 4) * 1.6, r1 = 0.95 + (i % 2) * 0.5, sx = Math.sin(an), cx = Math.cos(an);
          const w = travel([[sx * r0 * 0.62, cx * r0], [sx * r1, cx * r1]], tl, { t0: -0.1 + hash(i, 5) * 0.25, speed: 4.4 });
          const near = w.arrived, j = near ? 0.07 * Math.max(0, Math.sin(t * 9 + i * 1.7)) : 0;
          this.person("g" + i, add(C, w.pos.x, j, w.pos.z), v, t, { heading: [-sx, -cx], seed: i + 20, pose: { ...travelPose(w), expr: "happy", ...(near ? { arm: (i % 2 ? "up" : "point") as Pose["arm"] } : {}) } });
          if (w.moving && w.speed > 2) this.puff(add(C, w.pos.x + sx * 0.5, 0.15, w.pos.z + cx * 0.5), 0.35, 0.5);
        }
        petals = { kind: "sakura", density: 0.5, center: add(C, 0, 2, 0) };
        break;
      }
      case "bare": {                                                         // he walks out of the gate, jacket flapping, no buttons left
        const w = travel([[0.1, -6.5], [0.1, 9]], tl, { t0: -1.2, speed: 1.05 });
        const p = add(w.pos, 0, 0.05, 0);
        v = view(v3(-0.9, 1.35, p.z + 6.4 + 1.0 * EASE.inOut(u)), v3(0.05, 1.15, p.z), 34);
        this.setLight(LIGHTS.day, "fair", scene, p, SUN, 14); this.cInf = 8;
        this.person("bare", p, v, t, { heading: [0, 1], seed: 4, pose: { ...travelPose(w), expr: f < W[5][12] ? "puzzled" : "happy", nod: f >= W[5][11] && f < W[5][13] ? 1 : 0 } });
        for (let i = 0; i < 5; i++) this.person("g" + i, add(S0, -1.9 + i * 0.95 + (i > 1 ? 0.3 : 0), 0.02, -11.5 - (i % 2) * 0.9), v, t, { heading: [0, 1], seed: i + 20, pose: { arm: (Math.floor(t * 3 + i * 0.7) % 2 ? "up" : "mid") as Pose["arm"], expr: "happy" } });
        break;
      }
      case "drain": {                                                        // the petals stop; the colour drains to dusk
        const q = smooth(FREEZE - 14, FREEZE + 34, f);
        v = view(add(S0, 0.2, 1.7, -1.5 - 1.4 * EASE.out(prog(f, a, FREEZE + 8)) - 0.6 * u), add(S0, 0, 3.0, -30), 44);
        this.setLight(mixL(LIGHTS.day, LIGHTS.drained, q), "fair", scene, add(S0, 0, 0, -12), SUN, 20); this.cInf = 5;
        pt = f < FREEZE - 12 ? f : FREEZE - 12 + 6 * (1 - Math.exp(-(f - FREEZE + 12) / 6));
        petals = { kind: "sakura", density: 2.4, box: [16, 9, 26], center: add(S0, 0, 3.4, -15) };
        break;
      }
      case "war": case "never": case "gave": case "hands": {
        const P = PLF; petals = { kind: null };
        this.setLight(LIGHTS.sunset, "clear", scene, add(P, 0, 0, 1), SUNSET, 16); this.sunDisc.visible = true; this.bloom = 0.7;
        const hz = 0.78, sz = 2.02, X = 1.0;
        if (id === "hands") {                                                // the button from his hand into hers
          const C = add(P, X, 1.12, 1.4), q = EASE.inOut(prog(f, PASS - 6, PASS + 12)), rel = smooth(PASS + 16, PASS + 34, f);
          v = creep(view(add(C, 0.5, 0.4, 0.02), add(C, 0, 0.0, 0.01), 34), u, 0.06, EASE.linear); this.cInf = 10;
          this.setLight(LIGHTS.sunset, "clear", scene, C, v3(0.1, 0.75, 0.62).normalize(), 6);   // cheated sun: the palm is lit, the ground stays in shade
          this.gobo.visible = true; this.gobo.position.set(C.x - 2.5, 0.62, C.z);
          const bp = add(C, 0, 0.062 - 0.05 * q, 0.012 * q);                 // the palm waits; he lowers the button onto it
          this.handAt("herPalm", add(C, 0, -0.012, -0.066), Math.PI / 2, 0.04);
          this.handAt("hisPinch", add(bp, 0, 0.012 + 0.05 * rel, -0.012 - 0.1 * rel), -Math.PI / 2, -0.45);
          const l = this.loose; l.g.visible = true; l.mat.color.setScalar(1.75); l.g.position.copy(bp); l.g.rotation.set(-(Math.PI / 2) * q, (Math.PI / 2) * (1 - q), 0, "XYZ"); l.g.scale.setScalar(1.15);
          this.glow(add(bp, 0.0, -0.004, 0), 0.16, 0.22); this.star(add(bp, 0.012, 0.016, 0.006), 0.05, Math.max(0, Math.sin(Math.PI * clamp01((f - PASS - 12) / 20))));
          break;
        }
        const others = (vw: View) => {                       // other couples further down the platform
          ([["w1", -10.5, 2.3], ["w2", -6.2, 3.6]] as [string, number, number][]).forEach(([l, x, z], i) => {
            this.person(l, add(P, x, 0, z), vw, t, { heading: [0, -1], seed: i + 30, pose: { nod: i === 1 ? 1 : 0 } });
            this.person("stud", add(P, x, 0, z - 1.0), vw, t, { heading: [0, 1], seed: i + 40 });
          });
        };
        if (id === "war") {
          v = creep(view(add(P, 12.2, 1.75, 2.75), add(P, -8, 2.35, 0.95), 42), u, 0.02, EASE.linear); this.cInf = 4;
          this.person("stud", add(P, X, 0, hz), v, t, { heading: [0, 1], seed: 1 }); this.person("woman", add(P, X, 0, sz), v, t, { heading: [0, -1], seed: 2 });
          others(v);
          for (let j = 0; j < 8; j++) { const q = (t * 0.16 + j / 8) % 1; this.puff(add(P, -30 + q * 2.5, 3.4 + q * 5, -1.75 - q), 0.7 + q * 2.6, 0.5 * (1 - q)); }
        } else if (id === "gave") {
          v = creep(view(add(P, X + 7.6, 1.3, 1.75), add(P, X, 1.12, 1.4), 34), u, 0.02, EASE.linear); this.cInf = 7;
          const torn = f >= TEAR, hold = f >= TEAR + 14, take = f >= W[7][12] - 2;
          this.person(torn ? "stud2" : "stud", add(P, X, 0, hz), v, t, { heading: [0, 1], seed: 1, pose: { arm: hold ? "mid" : f >= TEAR - 16 ? "hold" : "down", nod: f >= TEAR - 18 && !hold ? 1 : 0 } });
          this.person("woman", add(P, X, 0, sz), v, t, { heading: [0, -1], seed: 2, pose: { arm: take ? "mid" : "down", nod: take ? 1 : 0 } });
          if (torn) { const q = smooth(TEAR, TEAR + 14, f), bp = add(P, X + 0.05, 1.02 + 0.06 * Math.sin(q * Math.PI), hz + 0.2 + 0.2 * q); this.star(bp, 0.26, 0.9); this.glow(bp, 0.5, 0.45); }
        } else {
          const dx = 8.5 + 3.2 * tl + 1.2 * tl * tl;                            // already rolling at the cut; the last carriage passes her and the line is empty
          this.train.position.x = P.x - dx;
          v = crane(push(view(add(P, 8.0, 1.9, 3.3), add(P, -6, 1.7, 0.7), 42), u, -2.4, EASE.linear), u, 1.5, 0.35, EASE.inOut); this.cInf = 4;
          this.person("woman", add(P, X, 0, sz), v, t, { heading: [-0.2, -1], seed: 2, pose: { arm: "hold", nod: tl < 0.6 ? 1 : 0 } });
          this.star(add(P, X + 0.2, 0.96, sz - 0.3), 0.16, 0.7);
          
          for (let j = 0; j < 12; j++) { const q = (t * 0.22 + j / 12) % 1; this.puff(add(P, -30 - dx + q * 7, 3.4 + q * 5, -1.75 - q), 0.8 + q * 3.2, 0.55 * (1 - q)); }
        }
        break;
      }
      case "cinema": case "watch": case "screen": {
        const C = CIN; petals = { kind: id === "cinema" ? "dust" : null, center: add(C, 0, 3.6, -1), density: 0.18, minDist: 5 };
        const fl = 1 + 0.025 * Math.sin(t * 23) * Math.sin(t * 7.1);
        this.setLight(LIGHTS.cinema, null, scene, C, v3(0, 0.35, -0.94).normalize(), 10); this.bloom = 0.6;
        // the film: they stand together; he tears the button off, gives it, walks away to the right
        const lv = Math.max(0, f - F_LEAVE), walkPx = Math.round(lv * 0.85), tear = f >= F_TEAR, give = f >= F_GIVE, left = f >= F_LEAVE;
        const q = EASE.inOut(prog(f, F_GIVE, F_GIVE + 8));
        const film: Film = { px: 45 + (left ? walkPx : 0), pf: left ? Math.floor((walkPx * PX_M / 0.75) * 8) % 8 : -1, parm: left ? "down" : give ? "mid" : f >= F_TEAR - 12 && f < F_TEAR + 3 ? "hold" : tear ? "mid" : "down", pmir: !left,
          garm: give ? (f > F_GIVE + 16 ? "hold" : "mid") : "down", nod: left ? 1 : 0, btn: f < F_TEAR - 1 ? [60, 43] : !give ? [52, 42] : f > F_GIVE + 16 ? [43, 46] : [Math.round(52 - 7 * q), 42] };
        this.screen.map = filmTex(film); this.screen.color.setScalar((id === "screen" ? 1.0 : 1.1) * fl);
        const sc = add(C, 0, (K.CINE.SY + K.CINE.SH / 2) * VOX, -6.3);
        const seats: [string, number, number][] = [["filmgirl", -0.63, 0], ["a0", 0.63, 0], ["a1", 1.26, 0], ["a2", -1.26, 1], ["a3", 0, 1], ["a0", -2.42, 1], ["a1", 1.26, 2], ["a2", 2.42, 0], ["a3", -0.63, 3]];
        if (id === "cinema") { v = push(view(add(C, 0, 2.75, 5.9), add(C, 0, 2.75, -6.3), 41), u, 1.0, EASE.inOut); this.cInf = 3; }
        else if (id === "screen") { v = push(view(add(C, -0.1, 2.5, 1.4), add(sc, -0.1, -0.25, 0), 38), u, 0.9, EASE.linear); this.cInf = 3; }
        else { v = push(view(add(C, -0.2, 1.5, -5.75), add(C, -0.5, 1.2, -1.1), 40), u, 0.25, EASE.out); this.cInf = 9; }
        this.beam.visible = id !== "watch";
        if (id !== "screen") seats.forEach(([l, x, r], i) => this.person(l, add(C, x, VOX, -1.1 + r * 1.15), v, t, { facing: id === "watch" ? "front" : "back", seed: i + 50, pose: { sit: true, gaze: 0 } }));
        if (id === "watch") { const g = 1.5 * fl; CHAR.uCharTint.value.set(0.92 * g, 0.95 * g, 1.1 * g); }
        break;
      }
      case "desk": {                                                         // today: one button on a desk by the window
        const p = add(CLS, DESK.x + 0.06, DTOP + 0.002, DESK.z + 0.05);
        v = orbit({ center: p, r: 0.46, r1: 0.39, h: 0.12, h1: 0.1, a0: 104, a1: 84, u, fov: 42, lookY: 0.085, ease: EASE.inOut }); v.focus = v.pos.distanceTo(p);
        this.setLight(LIGHTS.inside, "fair", scene, p, SUN_WIN, 5); this.cInf = 11;
        const l = this.loose; l.g.visible = true; l.mat.color.setScalar(2.5); this.glow(add(p, 0.016, 0.022, 0), 0.12, 0.14); l.g.position.copy(add(p, 0, 0.02, 0)); l.g.rotation.set(-0.45, Math.PI / 2, 0, "YXZ"); l.g.scale.setScalar(1.3);
        this.star(add(p, 0.02, 0.034, -0.012), 0.05, Math.max(0, Math.sin(Math.PI * clamp01((f - W[9][3]) / 20))));
        petals = { kind: "sakura", center: add(CLS, -10, 1.6, 0), density: 0.9, box: [8, 6, 14] };
        break;
      }
      case "rail": {                                                         // black jackets turn into blazers, one by one
        const C = HAL;
        v = push(truck(view(add(C, 5.5, 1.75, 2.4), add(C, 0.75, 1.08, -0.9), 35), u, 0.35, EASE.inOut, false), u, 0.7, EASE.inOut);
        this.setLight(LIGHTS.inside, "fair", scene, C, SUN_HALL, 6); this.cInf = 6;
        petals = { kind: null };
        break;
      }
      case "breath": {                                                       // the girl from the opening; the petals fall again
        const G = add(S0, -0.35, 0.02, -17.0), inh = f >= INHALE && f < INHALE + 24;
        v = push(view(add(S0, 0.55, 1.3, -10.3), add(G, 0, 1.08, 0), 32), u, 0.9, EASE.inOut);
        this.setLight(mixL(LIGHTS.drained, LIGHTS.day, 0.45 + 0.55 * smooth(a, a + 40, f)), "fair", scene, G, SUN, 12); this.cInf = 10;
        this.person("her", G, v, t, { heading: [0.2, 1], seed: 2, idle: false, pose: { arm: "hold", crouch: inh ? -1 : 0, blink: inh ? 1 : blinkAt(2, t), breath: f >= INHALE + 24 && f < INHALE + 36 ? 1 : 0, nod: f < W[10][5] ? 1 : 0, gaze: f < W[10][3] ? -1 : 0, expr: "neutral" } });
        pt = f < a + 12 ? a : a + (f - a - 12) * smooth(a + 12, a + 34, f);
        petals = { kind: "sakura", density: 1.5, box: [14, 8, 24], center: add(S0, 0, 2.6, -18) };
        break;
      }
      case "asks": {                                                         // she walks up to him and points
        const C = add(S0, 0, 0.02, -20), w = travel([[-1.9, 0], [-0.62, 0]], t, { t0: T(a) - 0.15, speed: 1.5 });
        v = orbit({ center: C, r: 7.9, r1: 7.0, h: 1.4, a0: -12, a1: 8, u, fov: 34, lookY: 1.05, ease: EASE.inOut });
        this.setLight(LIGHTS.day, "fair", scene, C, SUN, 12); this.cInf = 9;
        this.person("him", add(C, 0.62, 0, 0), v, t, { heading: [-1, 0.25], seed: 1, pose: { nod: f > ASK + 10 ? 1 : 0 } });
        this.person("her", add(C, w.pos.x, 0, 0), v, t, { heading: [1, 0.1], seed: 2, pose: { ...travelPose(w), arm: f >= ASK ? "point" : "down", expr: talkExpr(2, t, f > ASK && f < LE[10]) } });
        petals = { kind: "sakura", density: 1.3, box: [14, 8, 22], center: add(S0, 0, 2.6, -21) };
        break;
      }
      case "knows": {                                                        // he looks down, and understands
        const H = add(S0, 0.1, 0.02, -20);
        v = push(view(add(S0, -0.75, 1.3, -13.8), add(H, 0, 1.08, 0), 31), u, 0.5, EASE.out);
        this.setLight(LIGHTS.day, "fair", scene, H, SUN, 12); this.cInf = 10;
        this.person(f >= LOOK + 12 ? "himB" : "him", H, v, t, { heading: [-0.2, 1], seed: 1, idle: false, pose: { nod: f >= LOOK ? 1 : 0, blink: blinkAt(1, t), expr: f >= LOOK + 12 ? "happy" : "neutral" } });
        petals = { kind: "sakura", density: 1.2, box: [14, 8, 22], center: add(S0, 0, 2.6, -22) };
        break;
      }
      case "reach": default: {                                               // his hand closes on the second button. Cut.
        v = push(close(1, 0.64, -0.2, 0.05), prog(f, a, TOTAL - 8), 0.04, EASE.inOut);
        this.setLight(LIGHTS.day, "fair", scene, btnAt(1), SUN, 0.8); this.cInf = 13; this.bloom = 0.95;
        this.bustOn([0.9, 1.45, 0.9, 0.9, 0.9]);
        const e = EASE.inOut(prog(f, GRIP - 26, GRIP)), sq = f > GRIP ? 0.003 * Math.sin(Math.min(1, (f - GRIP) / 14) * Math.PI) : 0;
        this.handAt("hisPinch", add(btnAt(1), 0.0 - 0.17 * (1 - e), -0.006 - 0.14 * (1 - e), 0.016 + 0.05 * (1 - e) + sq), 0.28, 0.42);
        this.star(add(btnAt(1), 0.01, 0.01, 0.024), 0.04, 0.9 * Math.max(0, Math.sin(Math.PI * clamp01((f - GRIP - 4) / 22))));
        break;
      }
    }
    this.coats.forEach((c, i) => {                                          // each coat spins once and comes back as a blazer; the last stays (fading, not gone)
      const q = i === 7 ? 0 : EASE.inOut(prog(f, SWITCH + i * 7, SWITCH + i * 7 + 14)), half = q >= 0.25;
      c.g.rotation.y = q * Math.PI * 2; c.a.visible = !half; c.b.visible = half;
    });
    if (this.bust.visible) petals = { kind: "sakura", density: 0.8, center: add(BUST, 0, 1.2, -9), box: [9, 7, 9], minDist: 4 };
    const isIso = v.fov === ISO_FOV, fine = v.focus < 2;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : fine ? 0.02 : 0.1; cam.far = 3000;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus; fg.far += v.focus * 1.1; }
    applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    if (this.sunDisc.visible) { this.sunDisc.position.copy(cam.position).add(v3(-1000, 92, -70)); this.sunDisc.quaternion.copy(cam.quaternion); }
    this.weather.update(f, cam, this.skyP, { sunDir: this.sunDir, hor: untone(this.Lcur.hor), seed: k + 1 });
    this.parts.update(pt, cam, petals.kind, petals);
    for (const ac of this.A) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.roll) ac.mesh.rotateZ(ac.roll);
    }
    for (const P of [this.puffs, this.glows, this.stars]) for (const d of P) if (d.mesh.visible) d.mesh.quaternion.copy(cam.quaternion);
    return v;
  }
}

const Inner: React.FC<{ frame?: number }> = ({ frame }) => {
  const cur = useCurrentFrame(), f = frame ?? cur;
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(), []);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.8, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.25),
  }), []);
  useEffect(() => { scene.fog = new THREE.Fog(0xffffff, 60, 400); return () => { scene.fog = null; }; }, [scene]);
  world.cover = frame !== undefined;
  const v = world.update(f, camera as THREE.PerspectiveCamera, scene);
  fx.lens.focus = v.focus; fx.lens.cInf = v.fov === ISO_FOV ? 3 : world.cInf; fx.bloom.intensity = world.bloom;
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
const Canvas: React.FC<{ frame?: number }> = ({ frame }) => (
  <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.08, far: 3000 }}><Inner frame={frame} /></ThreeCanvas>
);

/** dips at the changes of time: school -> war, war -> cinema, cinema -> today */
const DIPS: [ShotId, number, number][] = [["war", 9, 16], ["cinema", 9, 12], ["desk", 8, 12]];
const dipAt = (f: number) => { let o = 0; for (const [id, out, inn] of DIPS) { const c = SHOTS.find((s) => s[0] === id)![1]; if (f < c) o = Math.max(o, smooth(c - out, c - 1, f)); else o = Math.max(o, 1 - smooth(c, c + inn, f)); } return o; };

export const ButtonShort: React.FC = () => {
  const f = useCurrentFrame(), d = dipAt(f);
  return (
    <AbsoluteFill style={{ background: "#0d0a10" }}>
      <Canvas />
      {d > 0 && <AbsoluteFill style={{ background: "#0d0a10", opacity: d }} />}
    </AbsoluteFill>
  );
};

/** the cover (brief): her hand reaching for the glowing second button, "WHY THE 2ND?" in our pixel font */
export const ButtonCover: React.FC = () => {
  const line = (s: string, y: number, px: number, col: string) => {
    const x0 = Math.round(540 - (textW(s) * px) / 2), back: React.ReactNode[] = [], front: React.ReactNode[] = [];
    [...s].forEach((ch, ci) => (GLYPHS[ch] ?? GLYPHS[" "]).forEach((row, r) => [...row].forEach((bit, c) => {
      if (bit !== "1") return; const X = x0 + (ci * 6 + c) * px, Y = y + r * px;
      back.push(<rect key={`o${s}${ci}_${r}_${c}`} x={X - px * 0.5} y={Y - px * 0.5} width={px * 2} height={px * 2.2} fill={RAMPS.ink[0]} />);
      front.push(<rect key={`f${s}${ci}_${r}_${c}`} x={X} y={Y} width={px} height={px} fill={col} />);
    })));
    return [...back, ...front];
  };
  return (<AbsoluteFill style={{ background: "#0d0a10" }}><Canvas frame={POINT + 14} />
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }} shapeRendering="crispEdges">{line("WHY THE", 130, 20, RAMPS.white[3])}{line("2ND?", 310, 36, RAMPS.mustard[3])}</svg></AbsoluteFill>);
};
