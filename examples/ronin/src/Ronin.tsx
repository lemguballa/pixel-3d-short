// "The 47 Ronin" (Japan, 1701-1703, real history) - pixel-3d-short (1080x1920). One world, sets far apart:
// CASTLE (Edo Castle's Pine Corridor + an audience room), GARDEN (the white-curtained seppuku garden, a cherry in bloom),
// AKO (the castle gate, moat and bridge), KYOTO (a night street of teahouses), KIRA (Kira's mansion at night in snow:
// namako walls, front and back gates, the main house, the charcoal shed), BRIDGE (dawn: the long bridge over the river),
// TEMPLE (Sengaku-ji: Asano's gorinto, later the ronin's rows of graves), ROAD (a snowy country road at dawn).
// Shots are anchored to words (timing.ts) and cut 2 frames before their word. Camera budget (SKILL.md "Camera moves"):
// a grave short: calm by default; compound: the corridor truck, the arc in the audience room, the crane over the snowy
// street, the follow in Kyoto, the crane up over the graves at the end; accents: rack focus on the watcher, handheld at
// the gate. Violence rule: a blade raised and a man stumbling back, never a hit; Asano's and the 46's deaths and Kira's
// are never shown (white screens and petals; a cut to a lantern in the snow). No red near any blade.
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
import { SPR_W, SPR_H, PX_M, charFrame, puffTex, spriteTex, hash, blinkAt, Look, Pose, Facing } from "./sprite";
import { RAMPS, RampName } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { View, isoView, ISO_FOV, view, applyView, prog, EASE, push, truck, crane, orbit, rack, creep, handheld, follow } from "./cams";
import { facingFor, idlePose, keyed, travel, travelPose, V2, startle, stagger, gaitFrame } from "./motion";
/** stride-locked gait frames for a figure moved by hand (distance walked / run, m) */
const gait = (dist: number, run = false): Partial<Pose> => ({ frame: gaitFrame(dist, run, 8), steps: 8, run });
import { sugi, roomWall, andon } from "./kamakura";
import { stoneLantern, tatami, jhouse } from "./japan";
import * as E from "./edo";
import { Scatter } from "./scatter";
import { Weather, Particles, weatherLight, hardShadows, SkyPreset, SkyLight, ParticleKind } from "./weather";
import { PopUps, PopSpec } from "./popups";
import { W, LE, TOTAL } from "./timing";

export const RONIN_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "corridor" | "draw" | "why" | "garden" | "free" | "ako" | "kyoto" | "spy" | "snow" | "iso" | "gate"
  | "shed" | "over" | "march" | "grave" | "die" | "road" | "end";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["corridor", at(1)], ["draw", at(1, 8)], ["why", at(2)], ["garden", at(3)], ["free", at(4)], ["ako", at(5)],
  ["kyoto", at(6)], ["spy", at(7)], ["snow", at(8)], ["iso", at(9)], ["gate", at(9, 6)], ["shed", at(10)], ["over", at(10, 8)],
  ["march", at(11)], ["grave", at(11, 10)], ["die", at(12)], ["road", at(13)], ["end", at(14)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// events shared with the sound script (frames)
export const DRAW = W[1][10];                  // Asano draws ("drew")
export const STUMBLE = W[1][16] - 2;           // Kira startles back ("Kira")
export const GATE_OPEN = W[9][6] - 1;          // the front gate swings open ("front")
export const SHED_OPEN = W[10][1] - 3;         // the shed door slides open ("found")
export const LANTERN_DOWN = at(10, 8) + 4;     // the lantern set in the snow ("It was over")
export const DIP = W[12][11] - 2;              // the light dips ("Forty-six did")
export const BOW = W[11][11] + 2;              // Oishi bows at the grave ("lord's grave")

export const POPS: PopSpec[] = [
  { kind: "tag", lines: ["EDO CASTLE · 1701"], a: W[1][4] - 2, b: W[1][4] + 103, x: 540, y: 330, px: 6 },
];

// ------------------------------------------------------------------ helpers
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const add = (c: THREE.Vector3, x: number, y: number, z: number) => v3(c.x + x, c.y + y, c.z + z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

const CASTLE = v3(0, 0, 0), ROOM = v3(80, 0, 0), GARDEN = v3(400, 0, 0), AKO = v3(800, 0, 0), KYOTO = v3(1200, 0, 0);
const KIRA = v3(1600, 0, 0), BRIDGE = v3(2000, 0, 0), TEMPLE = v3(2400, 0, 0), ROAD = v3(2800, 0, 0);
const FLOOR = VOX;                                     // corridor floor top
const SHED = v3(-16, 0, -9);                           // the charcoal shed (KIRA local)
const GATE_Z = 15, BACK_X = 16;                        // front gate (x 0), back gate (z -15)
const BR_LEN = 300, BR_Y = -2.4;                       // the bridge (scale 2) and its base height
const deckY = (z: number) => E.bridgeDeckY(BR_LEN, Math.max(0, Math.min(BR_LEN - 1, Math.round((z + 27) / 0.18)))) * 0.18 + BR_Y;
const GORINTO = v3(0, 0, -4.5);                        // TEMPLE local

// ------------------------------------------------------------------ cast
const edoMan = (seed: number): Look => {
  const tops: RampName[] = ["slate", "indigo", "khaki", "wood", "grey", "namako"];
  return { skin: hash(seed, 1) < 0.3 ? "skin2" : "skin", hair: "hairBk", hairStyle: "topknot", top: tops[Math.floor(hash(seed, 2) * 6)], bottom: hash(seed, 3) < 0.5 ? "slate" : "grey", shoes: "dwood", collar: "white", daisho: true };
};
const folk = (seed: number): Look => {
  const woman = hash(seed, 5) < 0.45, tops: RampName[] = ["indigo", "plaster", "wood", "khaki", "slate", "moss"];
  return woman ? { skin: "skin", hair: "hairBk", hairStyle: "bun", top: tops[Math.floor(hash(seed, 6) * 6)], bottom: tops[Math.floor(hash(seed, 6) * 6)], shoes: "dwood", dress: true, collar: "cream" }
    : { skin: hash(seed, 1) < 0.4 ? "skin2" : "skin", hair: "hairBk", hairStyle: "topknot", top: tops[Math.floor(hash(seed, 7) * 6)], bottom: "wood", shoes: "dwood", collar: "cream" };
};
const roninLook = (seed: number): Look => {
  const w = hash(seed, 9);
  return { skin: hash(seed, 1) < 0.3 ? "skin2" : "skin", hair: "hairBk", hairStyle: "topknot", top: hash(seed, 2) < 0.6 ? "namako" : "slate", bottom: hash(seed, 3) < 0.5 ? "namako" : "slate", shoes: "dwood", collar: "white", hat: { kind: "hachimaki", ramp: "white" }, ...(w < 0.4 ? { weapon: "pike" as const } : w < 0.7 ? { weapon: "blade" as const } : { daisho: true }) };
};
const modern = (seed: number): Look => {
  const tops: RampName[] = ["blue", "grey", "ochre", "green", "slate", "purple"];
  return { skin: hash(seed, 1) < 0.3 ? "skin2" : "skin", hair: hash(seed, 2) < 0.5 ? "hairBk" : "hairBr", hairStyle: hash(seed, 3) < 0.4 ? "long" : "short", top: tops[Math.floor(hash(seed, 4) * 6)], bottom: hash(seed, 5) < 0.6 ? "blue" : "grey", shoes: "ink", held: "incense" };
};
const LOOKS: Record<string, Look> = {
  oishi: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "namako", bottom: "slate", shoes: "dwood", collar: "white", hat: { kind: "hachimaki", ramp: "white" }, daisho: true },
  oishiK: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "indigo", bottom: "slate", shoes: "dwood", collar: "cream", held: "sake", daisho: true },
  oishiG: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "namako", bottom: "slate", shoes: "dwood", collar: "white", hat: { kind: "hachimaki", ramp: "white" } },
  asano: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "indigo", bottom: "indigo", shoes: "white", collar: "white", hat: { kind: "eboshi", ramp: "ink" }, dress: true },
  asanoB: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "indigo", bottom: "indigo", shoes: "white", collar: "white", hat: { kind: "eboshi", ramp: "ink" }, dress: true, weapon: "blade" },
  asanoW: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "white", bottom: "white", shoes: "white", collar: "white" },
  kira: { skin: "skin", hair: "grey", hairStyle: "topknot", top: "khaki", bottom: "khaki", shoes: "white", collar: "white", hat: { kind: "eboshi", ramp: "ink" }, dress: true, beard: true },
  kiraB: { skin: "skin", hair: "grey", hairStyle: "topknot", top: "khaki", bottom: "khaki", shoes: "white", collar: "white", hat: { kind: "eboshi", ramp: "ink" }, dress: true, beard: true, bandage: true },
  kiraW: { skin: "skin", hair: "grey", hairStyle: "topknot", top: "white", bottom: "white", shoes: "white", collar: "white", beard: true },
  kaji: { skin: "skin2", hair: "hairBk", hairStyle: "topknot", top: "slate", bottom: "slate", shoes: "white", collar: "white", hat: { kind: "eboshi", ramp: "ink" }, dress: true },
  official: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "namako", bottom: "namako", shoes: "white", collar: "white" },
  spy: { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "namako", bottom: "namako", shoes: "dwood", hat: { kind: "kasa", ramp: "thatch" } },
  terasaka: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "slate", bottom: "namako", shoes: "dwood", collar: "white", hat: { kind: "kasa", ramp: "thatch" }, daisho: true, pack: "thatch" },
};
for (let i = 0; i < 48; i++) { LOOKS["r" + i] = roninLook(i + 3); LOOKS["k" + i] = { ...roninLook(i + 3), weapon: undefined, daisho: true }; LOOKS["m" + i] = edoMan(i + 40); LOOKS["f" + i] = folk(i + 90); }
for (let i = 0; i < 8; i++) LOOKS["v" + i] = modern(i + 7);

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
type L2 = SkyLight & { tint: [number, number, number] };
const LIGHTS: Record<string, L2> = {
  day: { lit: [1.66, 1.48, 1.2], shade: [0.42, 0.42, 0.56], lift: [0.05, 0.05, 0.06], top: "#5a8ccc", hor: "#e6dcc8", fog: ["#d2d4cc", 60, 360], sun: 2.5, tint: [1.0, 0.95, 0.9] },
  inside: { lit: [1.45, 1.3, 1.08], shade: [0.42, 0.37, 0.36], lift: [0.05, 0.045, 0.04], top: "#2a221e", hor: "#2a221e", fog: ["#3a302a", 40, 140], sun: 1.6, tint: [1.0, 0.94, 0.86] },
  grey: { lit: [1.25, 1.22, 1.18], shade: [0.55, 0.55, 0.62], lift: [0.05, 0.05, 0.06], top: "#8290a2", hor: "#c6c6c0", fog: ["#b4b6b2", 50, 320], sun: 1.3, tint: [0.95, 0.94, 0.94] },
  night: { lit: [0.62, 0.7, 1.02], shade: [0.2, 0.22, 0.36], lift: [0.03, 0.035, 0.06], top: "#0a0e22", hor: "#26304c", fog: ["#1c2238", 26, 150], sun: 1.3, tint: [0.72, 0.76, 0.98] },
  snow: { lit: [0.74, 0.82, 1.14], shade: [0.26, 0.29, 0.46], lift: [0.04, 0.045, 0.07], top: "#0c1228", hor: "#34405e", fog: ["#263048", 24, 140], sun: 1.3, tint: [0.78, 0.82, 1.02] },
  dawn: { lit: [1.6, 1.2, 0.96], shade: [0.44, 0.44, 0.64], lift: [0.05, 0.05, 0.07], top: "#6680b4", hor: "#f2c4a2", fog: ["#d8c0b4", 50, 320], sun: 2.1, tint: [1.04, 0.9, 0.82] },
};
const SUN = v3(-0.5, 0.62, 0.6).normalize();
const SUN_IN = v3(0.25, 0.5, 0.83).normalize();       // through the corridor's shoji (+z side)
const MOON = v3(0.45, 0.7, 0.55).normalize();
const SUN_DAWN = v3(0.75, 0.3, -0.6).normalize();      // low, from the east

// ------------------------------------------------------------------ the world
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.5);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather; parts: Particles;
  A: Actor[] = [];
  puffs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  doors: THREE.Group[] = []; shedDoor: THREE.Object3D; lantern: THREE.Object3D; graves: THREE.Object3D[] = []; ladders: THREE.Object3D[] = [];
  private na = 0; private np = 0;
  private skyP: SkyPreset | null = "fair"; private sunDir = SUN; private Lcur: SkyLight = LIGHTS.day;
  cInf = 7;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const place = (g: VoxelGrid, p: THREE.Vector3, ry = 0, s = 1, seed = 3, shadow = true) => { const o = g.object(this.vmat, seed); o.position.copy(p); o.rotation.y = ry; o.scale.multiplyScalar(s); if (!shadow) o.traverse((c) => (c.castShadow = false)); R.add(o); return o; };
    const tile = (key: string, cols: string[], noise: (x: number, y: number) => number) => spriteTex(key, 16, 16, (p) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
    }, true);
    const ground = (w: number, d: number, c: THREE.Vector3, tex: THREE.Texture, y = 0, rep = 16 * VOX) => {
      const t = tex.clone(); t.repeat.set(w / rep, d / rep); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t }))); m.rotation.x = -Math.PI / 2; m.position.set(c.x, y, c.z); m.receiveShadow = true; R.add(m); return m;
    };
    const SN = RAMPS.snow, SV = RAMPS.silver, MO = RAMPS.moss, PE = RAMPS.peat, GRs = RAMPS.grass, WH = RAMPS.white, ST = RAMPS.stone, SL = RAMPS.slate;
    const snowT = tile("r|snow", [SN[2], SN[3], SN[3], SN[4], SN[3]], (x, y) => 0.15 + 0.7 * hash(Math.floor(x / 2) * 0.37 + 1, Math.floor(y / 2) * 0.53) + (x + y) % 7 * 0.02);
    const gravelT = tile("r|gravel", [WH[1], WH[2], SV[3], WH[2], SV[4]], (x, y) => hash(x * 0.9 + 2, y * 0.7));
    const earthT = tile("r|earth", [PE[2], PE[3], SV[2], PE[3], SV[3]], (x, y) => hash(Math.floor(x / 2) * 0.61 + 5, Math.floor(y / 2) * 0.47));
    const mossT = tile("r|moss", [MO[1], MO[2], MO[2], GRs[1], MO[3]], (x, y) => hash(x * 0.37 + 9, y * 0.53));
    const dawnT = tile("r|dawnwater2", [SL[2], SL[3], RAMPS.cloud[0], SL[3], RAMPS.cloud[1]], (x, y) => 0.1 + 0.8 * hash(Math.floor(x / 4) * 0.7 + 3, Math.floor(y / 2) * 1.3));
    const waterT = tile("r|water", [SL[1], SL[2], SL[1], RAMPS.indigo[2], SL[2]], (x, y) => (y % 5 === 0 ? 0.7 : 0.1 + 0.5 * hash(Math.floor(x / 4) + y * 0.1, y)));
    const scat = new Scatter(R, this.vmat);
    const vm = this.vmat;
    const tree = (g: THREE.BufferGeometry, p: THREE.Vector3, s = 2, ry = 0) => { const m = new THREE.Mesh(g, vm); m.castShadow = m.receiveShadow = true; m.position.copy(p); m.scale.setScalar(s); m.rotation.y = ry; R.add(m); return m; };
    const pines = [1, 2, 3].map((s) => E.blackPine(s).geometry(0.035, s));
    const pinesSnow = [1, 2, 3].map((s) => E.snowTop(E.blackPine(s), 1, s).geometry(0.035, s));
    const sakuras = [1, 2].map((s) => E.sakura(s).geometry(0.035, s));
    const sugis = [0, 1].map((s) => sugi(70 + s).geometry(0.035, 70 + s));

    // ---------------- CASTLE: the Pine Corridor (camera inside: it casts no shadow) + the audience room
    place(E.pineCorridor(300), add(CASTLE, 0, 0, 0), 0, 1, 5, false);
    place(tatami(90, 70), add(ROOM, 0, 0, 0), 0, 1, 6);
    place(roomWall(100), add(ROOM, 0, 0.09, -3.2), 0, 1, 7);
    place(roomWall(76).rotated(1), add(ROOM, -4.4, 0.09, 0), 0, 1, 8);
    place(E.giftBox(), add(ROOM, 0.1, 0.09, 0.0), 0.3, 1, 9);
    place(andon(), add(ROOM, 2.6, 0.09, -2.2), 0, 1, 10);

    // ---------------- GARDEN: raked gravel, moss beyond, the white curtains (8 m square), a mat, cherry and pines
    ground(80, 80, GARDEN, mossT, -0.01); ground(16, 16, GARDEN, gravelT, 0.0, 12 * VOX);
    for (const [x, z, ry] of [[0, -4, 0], [0, 4, Math.PI], [-4, 0, Math.PI / 2], [4, 0, -Math.PI / 2]] as const) place(E.maku(88), add(GARDEN, x, 0, z), ry, 1, 11);
    for (let i = 0; i < 4; i++) place(E.mat(), add(GARDEN, -3.1 + i * 1.8, 0.005, 0), 0, 1, 12); // butt-joined: overlapping mats z-fight
    tree(sakuras[0], add(GARDEN, 1.4, 0, 7.6), 2, 0.4); tree(sakuras[1], add(GARDEN, -6.8, 0, 6.0), 2, 2.2);
    [[-9, 10], [-2, 12], [6, 11], [12, 5], [-12, 2], [10, -6]].forEach(([x, z], i) => tree(pines[i % 3], add(GARDEN, x, 0, z), 2, i * 1.3));
    place(stoneLantern(), add(GARDEN, -5.6, 0, 5.2), 0, 1, 13);
    scat.fill({ center: GARDEN, size: [40, 40] }, "town", { seed: 3, density: 0.6, where: (x, z) => Math.abs(x - GARDEN.x) > 8.5 || Math.abs(z - GARDEN.z) > 8.5 });

    // ---------------- AKO: gate + walls (scale 2) along x at z 0, a moat z 3..13, the bridge, the town beyond
    ground(120, 60, add(AKO, 0, 0, -28), earthT, 0); ground(120, 60, add(AKO, 0, 0, 43), earthT, 0);
    ground(120, 12, add(AKO, 0, 0, 7.5), waterT, -0.6, 24 * VOX);
    place(E.castleGate(), add(AKO, 0, 0, 0), 0, 2, 14);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) place(E.castleWall(60), add(AKO, s * (5.4 + 5.4 + k * 10.8), 0, 0.6), 0, 2, 15 + k);
    {
      const bank = new VoxelGrid(1340, 8, 4); bank.box(0, 0, 0, 1340, 8, 4, (x, y) => (y === 7 ? ST[3] : (x + y * 3) % 7 === 0 ? ST[1] : ST[2]));
      place(bank, add(AKO, 0, -0.65, 1.6), 0, 1, 18); place(bank, add(AKO, 0, -0.65, 13.4), 0, 1, 19);
    }
    place(E.plainBridge(140, 34), add(AKO, 0, -0.54, 7.5), 0, 1, 20); // deck top 0.09: 2 cm above the bank tops (0.07), equal heights z-fought
    [[-9, -6], [7, -7], [-15, -9], [14, -5], [2, -11]].forEach(([x, z], i) => tree(pines[i % 3], add(AKO, x, 0, z), 2, i));
    for (let i = 0; i < 6; i++) place(jhouse(30 + i, { w: 60 + (i % 3) * 10, d: 48, roof: i % 2 ? "stone" : "slate", walls: i % 3 === 0 ? "board" : "plaster" }), add(AKO, -16 + i * 7, 0, 22 + (i % 2) * 2), Math.PI, 1, 21 + i);
    scat.fill({ center: add(AKO, 0, 0, 0), size: [60, 50] }, "dry", { seed: 4, density: 0.5, where: (x, z) => (z - AKO.z < -3 || z - AKO.z > 15) && Math.abs(x - AKO.x) > 2.5 });

    // ---------------- KYOTO: a teahouse street along x, fronts at z = -3 (north) and +3 (south)
    ground(80, 40, KYOTO, earthT, 0);
    for (let i = 0; i < 6; i++) {
      place(E.teahouse(i + 1), add(KYOTO, -16.5 + i * 6.6, 0, -5.2), 0, 1, 30 + i);
      place(E.teahouse(i + 7), add(KYOTO, -16.5 + i * 6.6 + 3.3, 0, 5.2), Math.PI, 1, 40 + i);
      const dx = (i + 1) % 2 ? 0.81 : -0.81;
      place(E.chochin(), add(KYOTO, -16.5 + i * 6.6 + dx + 1.0, 1.85, -2.75), 0, 1, 50 + i);
      place(E.chochin(), add(KYOTO, -16.5 + i * 6.6 + 3.3 - ((i + 7) % 2 ? 0.81 : -0.81) - 1.0, 1.85, 2.75), 0, 1, 56 + i);
    }
    place(E.bench(), add(KYOTO, 2.5, 0, -2.3), 0, 1, 62);
    place(E.bench(), add(KYOTO, -9.0, 0, -2.3), 0, 1, 63);

    // ---------------- KIRA: the mansion compound in snow (local: front wall z = 15, back wall z = -15, sides x = +-22.3)
    ground(120, 90, KIRA, snowT, 0);
    const NW = (len: number, p: THREE.Vector3, ry: number, seed: number) => place(E.snowTop(E.namakoWall(len), 1, seed), p, ry, 1, seed);
    NW(220, add(KIRA, -12.4, 0, GATE_Z), 0, 70); NW(220, add(KIRA, 12.4, 0, GATE_Z), 0, 71);
    place(E.snowTop(E.mansionGate(), 1, 72), add(KIRA, 0, 0, GATE_Z), 0, 1, 72);
    NW(333, add(KIRA, -22.3, 0, 0), Math.PI / 2, 73); NW(333, add(KIRA, 22.3, 0, 0), Math.PI / 2, 74);
    NW(409, add(KIRA, -4.0, 0, -GATE_Z), Math.PI, 75); NW(32, add(KIRA, 20.85, 0, -GATE_Z), Math.PI, 76);
    place(E.snowTop(E.mansionGate(), 1, 77), add(KIRA, BACK_X, 0, -GATE_Z), Math.PI, 1, 77);
    NW(490, add(KIRA, 0, 0, 25.2), Math.PI, 78);                                                         // across the street
    place(E.snowTop(jhouse(9, { w: 170, d: 110, hip: true }), 1, 79), add(KIRA, -3, 0, -4), 0, 1, 79);   // the main house
    place(E.snowTop(jhouse(10, { w: 80, d: 60, roof: "stone" }), 1, 80), add(KIRA, 13, 0, 2), Math.PI / 2, 1, 80);
    place(E.snowTop(E.charcoalShed(), 1, 81), add(KIRA, SHED.x, 0, SHED.z), 0, 1, 81);
    this.shedDoor = place(E.shedDoor(), add(KIRA, SHED.x, 0.09, SHED.z + 0.95), 0, 1, 82);
    [[-12, 9], [9, 10], [-18, 4], [18, -9], [-10, -12]].forEach(([x, z], i) => tree(pinesSnow[i % 3], add(KIRA, x, 0, z), 2, i * 1.7));
    [[-6, 11], [6, 11], [-19.5, -6], [3, 19], [-9, 19]].forEach(([x, z], i) => place(E.snowTop(stoneLantern(), 1, i), add(KIRA, x, 0, z), 0, 1, 83 + i));
    for (const s of [-1, 1]) place(E.chochin(), add(KIRA, s * 1.9, 2.4, GATE_Z + 0.95), 0, 1, 90);
    for (const s of [-1, 1]) {                                                                          // the front gate leaves (pivot at the hinge)
      const pv = new THREE.Group(); const o = E.gateDoor().object(this.vmat, 91); o.position.x = (17 * VOX) / 2; pv.add(o);
      pv.position.copy(add(KIRA, s * 1.4, 0.0, GATE_Z - 0.2)); pv.rotation.y = s < 0 ? 0 : Math.PI; R.add(pv); this.doors.push(pv);
    }
    for (const [x, z, ry] of [[-6.5, 16.6, 0.0], [7.2, 16.6, 0.0], [-14, 16.6, 0], [11, -16.6, Math.PI], [5, -16.6, Math.PI]] as const) { const l = place(E.ladder(46), add(KIRA, x, 0, z), ry, 1, 92); l.rotation.x = (ry ? 1 : -1) * 0.18; this.ladders.push(l); }
    this.lantern = place(E.chochin(), add(KIRA, -14.4, 0, -5.4), 0.4, 1, 93);
    scat.fill({ center: KIRA, size: [56, 46] }, "snow", { seed: 6, density: 0.5, where: (x, z) => { const lx = x - KIRA.x, lz = z - KIRA.z; return !(Math.abs(lx) < 4 && lz > 6) && !(lz > 15.5 && lz < 24.5) && !(Math.abs(lx - BACK_X) < 4) && Math.hypot(lx - SHED.x, lz - SHED.z - 3) > 4 && !(Math.abs(lx + 3) < 9 && Math.abs(lz + 4) < 6.5); } });

    // ---------------- BRIDGE: a river along x (z -20..20), the long bridge along z, snowy banks, houses on both banks
    ground(140, 60, add(BRIDGE, 0, 0, -50), snowT, 0); ground(140, 60, add(BRIDGE, 0, 0, 50), snowT, 0);
    ground(140, 40, BRIDGE, dawnT, -1.2, 24 * VOX);
    {
      const bank = new VoxelGrid(1500, 15, 6); bank.box(0, 0, 0, 1500, 15, 6, (x, y) => (y === 14 ? SN[3] : (x + y * 3) % 7 === 0 ? ST[1] : ST[2]));
      place(bank, add(BRIDGE, 0, -1.3, -20.2), 0, 1, 100); place(bank, add(BRIDGE, 0, -1.3, 20.2), 0, 1, 101);
    }
    place(E.woodBridge(BR_LEN, 22), add(BRIDGE, 0, BR_Y, 0), 0, 2, 102);
    for (let i = 0; i < 10; i++) {
      const side = i < 5 ? -1 : 1, x = -22 + (i % 5) * 9 + (i % 5 > 1 ? 6 : 0);
      place(E.snowTop(jhouse(110 + i, { w: 70 + (i % 3) * 12, d: 52, storeys: i % 4 === 0 ? 2 : 1, roof: i % 2 ? "stone" : "slate", walls: i % 3 === 1 ? "board" : "plaster" }), 1, i), add(BRIDGE, x, 0, side * 30), side < 0 ? 0 : Math.PI, 1, 110 + i);
    }
    [[-8, -24], [9, 25], [14, -26], [-15, 26]].forEach(([x, z], i) => tree(pinesSnow[i % 3], add(BRIDGE, x, 0, z), 2, i));
    scat.fill({ center: BRIDGE, size: [70, 70] }, "snow", { seed: 8, density: 0.4, where: (x, z) => Math.abs(z - BRIDGE.z) > 21.5 && Math.abs(x - BRIDGE.x) > 3 });

    // ---------------- TEMPLE: gravel, the gorinto on a stone platform, the rows of graves (hidden in 1703), trees
    ground(80, 80, TEMPLE, mossT, -0.01); ground(22, 20, add(TEMPLE, 0, 0, 0), gravelT, 0, 12 * VOX);
    {
      const plat = new VoxelGrid(34, 3, 30); plat.box(0, 0, 0, 34, 3, 30, (x, y, z) => (y === 2 ? ((x + z) % 4 === 0 ? ST[2] : ST[3]) : ST[2]));
      place(plat, add(TEMPLE, GORINTO.x, 0, GORINTO.z), 0, 1, 120);
      const fence = new VoxelGrid(34, 6, 1); for (let x = 0; x < 34; x++) fence.set(x, 5, 0, ST[3]); for (let x = 0; x < 34; x += 6) fence.box(x, 0, 0, x + 1, 6, 1, ST[2]);
      place(fence, add(TEMPLE, GORINTO.x, 0.27, GORINTO.z - 1.35), 0, 1, 121);
      place(E.gorinto(), add(TEMPLE, GORINTO.x, 0.27, GORINTO.z), 0, 1, 122);
      place(E.incenseHolder(), add(TEMPLE, GORINTO.x, 0.27, GORINTO.z + 1.0), 0, 1, 123);
    }
    for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) {
      const o = place(E.graveStone(r * 12 + i), add(TEMPLE, -6.05 + i * 1.1, 0, -0.4 + r * 1.9), 0, 1, 130 + r);
      this.graves.push(o);
      if (i % 4 === 1) { const s = place(E.sotoba(3, r * 12 + i), add(TEMPLE, -6.05 + i * 1.1 + 0.5, 0, -0.4 + r * 1.9 - 0.45), 0, 1, 140); this.graves.push(s); }
    }
    tree(sakuras[0], add(TEMPLE, 7.5, 0, -6), 2, 1.0); tree(sakuras[1], add(TEMPLE, -8.5, 0, 4), 2, 2.0);
    [[-11, -9], [11, -10], [-4, -13], [5, -14], [-13, 8], [13, 6]].forEach(([x, z], i) => tree(sugis[i % 2], add(TEMPLE, x, 0, z), 2, i));
    [[-3.5, -3], [3.5, -3]].forEach(([x, z], i) => place(stoneLantern(), add(TEMPLE, x, 0, z), 0, 1, 150 + i));
    scat.fill({ center: TEMPLE, size: [40, 40] }, "town", { seed: 9, density: 0.5, where: (x, z) => Math.abs(x - TEMPLE.x) > 11.5 || Math.abs(z - TEMPLE.z) > 10.5 });

    // ---------------- ROAD: a snowy country road along -z, fields, snowy pines along it
    ground(160, 160, ROAD, snowT, 0); ground(3.2, 120, add(ROAD, 0, 0, -50), earthT, 0.005);
    for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; tree(pinesSnow[i % 3], add(ROAD, s * (3.6 + hash(i, 2) * 3), 0, 1 - i * 6.5 - hash(i, 3) * 2), 2, i * 0.9); }
    scat.fill({ center: add(ROAD, 0, 0, -30), size: [50, 70] }, "snow", { seed: 12, density: 0.5, where: (x) => Math.abs(x - ROAD.x) > 2.2 });

    for (let i = 0; i < 60; i++) this.A.push(makeActor(R));
    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(0.85, 0.85, 0.88) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.puffs.push({ mesh, mat });
    }
    this.weather = new Weather(R); this.parts = new Particles(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 300;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    R.add(this.sun, this.sun.target);
  }

  setLight(name: string, sky: SkyPreset | null, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN, shadowR = 16, gain = 1) {
    const B = LIGHTS[name], L = sky ? weatherLight(B, sky) : B;
    this.Lcur = L; this.skyP = sky; this.sunDir = sunDir;
    TONE.uLitCol.value.set(L.lit[0] * gain, L.lit[1] * gain, L.lit[2] * gain); TONE.uShadeCol.value.set(L.shade[0] * gain, L.shade[1] * gain, L.shade[2] * gain); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = sky === "overcast" ? 0.88 : 1.0;
    CHAR.uCharTint.value.set(B.tint[0] * gain, B.tint[1] * gain, B.tint[2] * gain); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun; this.sun.castShadow = sky ? hardShadows(sky) : true;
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
  /** smoke / incense rising from c */
  smoke(c: THREE.Vector3, t: number, n = 5, seed = 1, o: { rise?: number; size?: number; op?: number; drift?: number } = {}) {
    for (let j = 0; j < n; j++) {
      if (this.np >= this.puffs.length) return;
      const d = this.puffs[this.np++], q = ((t * 0.16 + j / n + hash(seed, j)) % 1);
      d.mesh.visible = true; d.mesh.position.set(c.x + q * (o.drift ?? 0.4) + Math.sin(t * 0.9 + j) * 0.06, c.y + q * (o.rise ?? 1.6), c.z + (hash(seed + j, 2) - 0.5) * 0.15);
      d.mesh.scale.setScalar((o.size ?? 0.18) * (0.6 + q * 2.2)); d.mat.opacity = (o.op ?? 0.32) * (1 - q) * smooth(0, 0.15, q);
    }
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = prog(f, a, b), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of this.A) ac.mesh.visible = false;
    for (const d of this.puffs) d.mesh.visible = false;
    this.na = 0; this.np = 0; this.cInf = 7;
    this.graves.forEach((g) => (g.visible = id === "end"));
    const doorK = clamp01((f - GATE_OPEN) / 7);
    this.doors[0].rotation.y = (Math.PI / 2) * EASE.out(doorK) * 0.92; this.doors[1].rotation.y = Math.PI - (Math.PI / 2) * EASE.out(doorK) * 0.92;
    const shedK = clamp01((f - SHED_OPEN) / 12);
    this.shedDoor.position.x = KIRA.x + SHED.x - 1.15 * EASE.inOut(shedK);
    this.lantern.visible = id === "over";
    let particles: { kind: ParticleKind | null; center?: THREE.Vector3; density?: number } = { kind: null };
    let v: View;

    switch (id) {
      case "hook": {                                                          // the ronin wait in the snow along Kira's wall
        const S = add(KIRA, 0, 0, 0);
        const base = view(add(S, -3.0, 1.0, 18.9), add(S, 3.6, 1.15, 17.5), 44);
        v = push(base, u, 0.8, EASE.out);
        this.setLight("snow", "night", scene, add(S, 4, 0, 17), MOON, 14); this.cInf = 9;
        const tR = (W[0][6] - 6) / FPS;
        this.person("oishi", add(S, 3.2, 0, 17.4), v, t, { heading: [-1, 0.25], seed: 1, pose: t < tR ? { nod: 1, gaze: 0 } : { nod: 0, gaze: -1, blink: 0 } });
        for (let i = 0; i < 30; i++) {
          const row = Math.floor(i / 2) + 1, x = 3.2 + row * 0.95 + (hash(i, 4) - 0.5) * 0.2, z = i % 2 ? 17.0 : 17.85;
          this.person("r" + i, add(S, x, 0, z), v, t, { heading: [-1, 0.1 * (hash(i, 5) - 0.5)], seed: 10 + i });
        }
        particles = { kind: "snow", center: this.parts.ahead(cam, 9), density: 0.9 };
        break;
      }
      case "corridor": {                                                      // Edo Castle: Asano walks down the Pine Corridor toward Kira
        const C = CASTLE;
        const base = view(add(C, -10.5, 1.35, 0.7), add(C, -2.0, 1.15, -0.35), 44);
        v = push(base, u, 1.0, EASE.inOut);
        this.setLight("inside", null, scene, C, SUN_IN, 12); this.cInf = 6;
        const w = travel([[-6.0, -0.3], [-2.0, -0.3]], tl, { speed: 1.0, y: FLOOR });
        this.person("asano", add(C, w.pos.x, FLOOR, w.pos.z), v, t, { heading: [1, 0], seed: 2, idle: !w.moving, pose: travelPose(w) });
        this.person("kira", add(C, 2.0, FLOOR, 0.45), v, t, { heading: [0.4, -1], seed: 3, pose: { expr: Math.sin(t * 7) > 0.2 ? "talk" : "neutral" } });
        this.person("kaji", add(C, 2.9, FLOOR, -0.5), v, t, { heading: [-0.8, 0.5], seed: 4 });
        break;
      }
      case "draw": {                                                          // "drew his sword": the blade up, Kira startles back; Kajikawa grabs Asano
        const C = CASTLE;
        const base = view(add(C, -7.2, 1.35, 1.05), add(C, 1.6, 1.0, -0.15), 40);
        v = push(base, u, 0.7, EASE.out);
        this.setLight("inside", null, scene, C, SUN_IN, 12); this.cInf = 7;
        const tD = DRAW / FPS, tS = STUMBLE / FPS;
        const w = travel([[-1.9, -0.3], [0.5, -0.3]], tl, { speed: 0.8 });
        const ap: Partial<Pose> = t < tD - 0.25 ? { arm: "down" } : t < tD ? { arm: "mid" } : t < tS + 1.4 ? { arm: "up", crouch: t < tD + 0.15 ? 1 : 0 } : { arm: "down", expr: "sad" };
        this.person(t < tD - 0.25 ? "asano" : "asanoB", add(C, w.pos.x, FLOOR, w.pos.z), v, t, { heading: [1, -0.1], seed: 2, idle: !w.moving, pose: { ...travelPose(w), ...ap } });
        const back = smooth(tS, tS + 0.5, t);
        const st = startle(t, tS);
        this.person("kira", add(C, 2.0 + 0.7 * back, FLOOR + Math.max(0, st.dy), 0.45 + 0.15 * back), v, t, { heading: t < tS - 0.3 ? [0.4, -1] : [-1, -0.1], seed: 3, pose: t < tS ? { expr: "talk" } : { ...st, expr: "shock", crouch: back > 0.9 ? 1 : st.crouch } });
        const g = travel([[2.9, -0.5], [1.1, -0.45]], Math.max(0, t - tS - 0.2), { speed: 2.4 });
        this.person("kaji", add(C, g.pos.x, FLOOR, g.pos.z), v, t, { heading: g.moving ? g.heading : [-1, 0], seed: 4, idle: !g.moving, pose: { ...travelPose(g, { runFrom: 2 }), arm: g.arrived ? "midBoth" : "down", expr: t > tS ? "shock" : "neutral" } });
        break;
      }
      case "why": {                                                           // the audience room: Kira talks down to Asano, a gift between them
        const c = add(ROOM, 0, 0.09, -0.1);
        v = orbit({ center: c, r: 6.8, h: 1.35, a0: -14, a1: 8, u, lookY: 0.85, fov: 40 });
        this.setLight("inside", null, scene, ROOM, SUN_IN, 10); this.cInf = 8;
        const tI = (W[2][5] - 3) / FPS, tB = (W[2][8] - 3) / FPS;
        this.person("asano", add(c, -0.95, 0, 0.1), v, t, { heading: [1, 0], seed: 2, pose: { kneel: true, nod: 1 } });
        this.person("kira", add(c, 1.0, 0, -0.1), v, t, { heading: t < tB ? [-1, 0.05] : [0.6, -1], seed: 3, pose: keyed([{ t: 0, expr: "neutral" }, { t: tI, expr: "talk", arm: "mid" }, { t: tI + 0.9, expr: "smug", arm: "down" }, { t: tB, expr: "neutral" }], t) });
        break;
      }
      case "garden": {                                                        // grave: Asano in white kneels inside the white curtains
        const G = GARDEN;
        const base = view(add(G, -1.0, 5.6, -8.0), add(G, 0.05, 0.5, 1.4), 38);
        v = push(base, u, 1.3, EASE.linear);
        const dim = smooth((W[3][10] - 6) / FPS, (W[3][12] + 6) / FPS, t);
        this.setLight("day", "fair", scene, G, SUN, 12, 1 - 0.14 * dim); this.cInf = 6;
        this.person("asanoW", add(G, 0.0, 0.03, 0.0), v, t, { heading: [0, 1], seed: 2, pose: { kneel: true, nod: dim > 0.5 ? 1 : 0 } });
        this.person("official", add(G, -2.6, 0.0, 1.8), v, t, { heading: [1, 0], seed: 5, pose: { kneel: true } });
        this.person("official", add(G, 2.6, 0.0, 1.8), v, t, { heading: [-1, 0], seed: 6, pose: { kneel: true, nod: 1 } });
        particles = { kind: "sakura", center: add(G, 1, 2.5, 2), density: 0.6 };
        break;
      }
      case "free": {                                                          // Kira, bandaged, walks free down the corridor
        const C = CASTLE;
        const base = view(add(C, -2.6, 1.3, 0.75), add(C, 3.0, 1.05, -0.3), 42);
        v = push(base, u, -0.9, EASE.inOut);
        this.setLight("inside", null, scene, C, SUN_IN, 12); this.cInf = 7;
        const w = travel([[5.6, -0.2], [2.4, -0.1]], tl, { speed: 0.75 });
        this.person("kiraB", add(C, w.pos.x, FLOOR, w.pos.z), v, t, { heading: w.moving ? w.heading : [-1, 0.2], seed: 3, idle: !w.moving, pose: travelPose(w) });
        const w2 = travel([[6.5, 0.55], [3.3, 0.6]], tl, { speed: 0.75 });
        this.person("kaji", add(C, w2.pos.x, FLOOR, w2.pos.z), v, t, { heading: w2.moving ? w2.heading : [-1, 0], seed: 4, idle: !w2.moving, pose: travelPose(w2) });
        break;
      }
      case "ako": {                                                           // iso: Ako's retainers leave the castle over the moat bridge
        const A = AKO;
        v = isoView(add(A, 0.3 * EASE.inOut(u), 0.8, 5.6), 15.5 - 0.6 * EASE.inOut(u), [-0.55, 0.8, 1]);
        this.setLight("grey", "overcast", scene, add(A, 0, 0, 8), SUN, 18);
        const yAt = (z: number) => (z > 1.6 && z < 13.4 ? 0.12 : 0);
        for (let i = 0; i < 16; i++) {
          const s = -2.5 + 2.0 * (15 - i) - 2.4 + tl * 0.85, z = s, x = (i % 2 ? 0.45 : -0.45) + (hash(i, 7) - 0.5) * 0.15;
          if (z < -1.8 || z > 26) continue;
          this.person("m" + i, add(A, x, yAt(z), z), v, t, { heading: [0, 1], seed: 30 + i, idle: false, pose: { ...gait(s + 10), nod: 1 } });
        }
        break;
      }
      case "kyoto": {                                                         // Oishi in Kyoto: weaving out of a teahouse, drinking, waving
        const Kx = KYOTO, tDr = (W[6][9] - 3) / FPS, tTe = (W[6][10] - 3) / FPS;
        const w = travel([[-6.4, -1.9], [-5.0, -1.3], [-3.6, -1.8], [-2.6, -1.4]], t - a / FPS, { speed: 0.95, t0: 0.2 });
        const stopX = w.pos.x, wob = w.moving ? Math.sin(t * 5) * 1 : 0;
        const P0 = add(Kx, stopX, 0, w.pos.z);
        v = follow(() => add(P0, 0, 0, 0), t, { offset: [2.0, 1.45, 3.4], lookUp: 1.0, fov: 46 });
        v = { ...v, pos: add(v.pos, 0.4 * Math.sin(u * 1.5), 0, 0) };
        this.setLight("night", null, scene, P0, MOON, 10); this.cInf = 9;
        const drinking = t >= tDr && t < tTe - 0.1, waving = t >= tTe;
        this.person("oishiK", P0, v, t, {
          heading: drinking ? [1, 0] : waving ? [0.2, 1] : w.moving ? w.heading : [1, 0.2], seed: 1, idle: !w.moving,
          facing: drinking ? "side" : undefined, mirror: drinking ? true : undefined,
          pose: { ...travelPose(w), lean: wob > 0.6 ? 1 : 0, expr: "happy", arm: drinking ? "hold" : waving ? (Math.floor(t * 2) % 2 ? "up" : "mid") : "down", crouch: drinking ? -1 : 0 },
        });
        for (let i = 0; i < 5; i++) {
          const wf = travel([[-12 + i * 5.2, (i % 2 ? 1.6 : -1.8)], [-8 + i * 5.2, (i % 2 ? 1.5 : -1.9)]], tl, { speed: 0.6 + 0.1 * i, t0: stagger(i) + 0.3 });
          this.person("f" + i, add(Kx, wf.pos.x, 0, wf.pos.z), v, t, { heading: wf.moving ? wf.heading : [1, 0], seed: 40 + i, idle: !wf.moving, pose: travelPose(wf) });
        }
        this.person("f7", add(Kx, 1.2, 0, -2.5), v, t, { heading: [-1, 0.6], seed: 47, pose: { expr: "happy" } });
        this.person("f8", add(Kx, 0.4, 0, -2.6), v, t, { heading: [0.6, 1], seed: 48 });
        break;
      }
      case "spy": {                                                           // rack focus: a watcher in a kasa -> Oishi asleep on a bench; one eye opens
        const Kx = KYOTO, O = add(Kx, 2.5, 0, -2.2), S = add(Kx, -1.6, 0, 0.9);
        const base = view(add(Kx, -6.5, 1.55, 2.4), add(O, 0, 0.85, 0), 40);
        v = creep(base, u, 0.05);
        v.focus = rack(base.pos.distanceTo(S), base.pos.distanceTo(O), prog(f, a + 6, a + 34));
        this.setLight("night", null, scene, O, MOON, 10); this.cInf = 12;
        const tA = (W[7][8] - 2) / FPS;
        this.person("oishiK", add(O, -0.1, 0, -0.05), v, t, { heading: [0.2, 1], seed: 1, idle: false, pose: t < tA ? { sit: true, nod: 1, blink: 1, expr: "neutral" } : { sit: true, nod: 0, blink: 0, gaze: -1, expr: "neutral" } });
        this.person("spy", S, v, t, { heading: [0.7, -0.75], seed: 9 });
        this.person("f9", add(Kx, 6.5, 0, -1.0), v, t, { heading: [-1, 0], seed: 49 });
        break;
      }
      case "snow": {                                                          // nearly two years later: the empty street in falling snow; crane up
        const S = KIRA;
        const base = view(add(S, 6.0, 0.6, 22.8), add(S, 0.5, 1.4, 15.6), 44);
        v = crane(base, u, 2.6, 0.3, EASE.inOut);
        this.setLight("snow", "night", scene, add(S, 0, 0, 16), MOON, 14); this.cInf = 6;
        for (let i = 0; i < 12; i++) {
          const x = -30 - (i >> 1) * 1.0 + tl * 1.0, z = i % 2 ? 18.6 : 19.4;
          this.person("r" + i, add(S, x, 0, z), v, t, { heading: [1, 0], seed: 10 + i, idle: false, pose: gait(x + 40) });
        }
        particles = { kind: "snow", center: this.parts.ahead(cam, 9), density: 1.1 };
        break;
      }
      case "iso": {                                                           // iso of the compound: front group at the gate + ladders, back group at the back gate
        const S = KIRA;
        v = isoView(add(S, -2 + 0.6 * EASE.inOut(u), 0, 11.5), 19 - 0.8 * EASE.inOut(u), [0.42, 0.95, 1]);
        this.setLight("snow", "night", scene, add(S, 2, 0, 1), MOON, 26); this.cInf = 4;
        const tS = (W[9][3] - 3) / FPS, go = Math.max(0, t - tS);
        for (let i = 0; i < 24; i++) {                                         // the front group
          const x0 = -9 + (i % 12) * 1.5 + (hash(i, 1) - 0.5) * 0.4, z0 = 19.6 + Math.floor(i / 12) * 1.1;
          const tx = (i % 4 === 0) ? [-6.5, 7.2, -14][i % 3] : x0 * 0.4, tz = 16.9;
          const k2 = clamp01(go * 0.9 * (0.8 + hash(i, 3) * 0.4)), x = x0 + (tx - x0) * EASE.inOut(k2), z = z0 + (tz - z0) * EASE.inOut(k2);
          const climb = i % 4 === 0 && k2 >= 1 ? Math.min(2.6, (go - 1.1) * 1.4) : 0;
          this.person("r" + i, add(S, x, Math.max(0, climb), z - Math.max(0, climb) * 0.35), v, t, { heading: [tx - x0, tz - z0 - 0.01], seed: 10 + i, idle: false, pose: k2 > 0 && k2 < 1 ? gait(k2 * Math.hypot(tx - x0, tz - z0) + i, true) : { frame: -1 } });
        }
        for (let i = 0; i < 22; i++) {                                         // the back group at the back gate
          const x0 = BACK_X - 4 + (i % 8) * 1.1, z0 = -18.5 - Math.floor(i / 8) * 1.1, tz = -16.0;
          const k2 = clamp01(go * 0.9 * (0.8 + hash(i, 6) * 0.4)), x = x0 + (BACK_X - x0) * 0.4 * EASE.inOut(k2), z = z0 + (tz - z0) * EASE.inOut(k2);
          this.person("r" + (24 + i), add(S, x, 0, z), v, t, { heading: [0, 1], seed: 40 + i, idle: false, pose: k2 > 0 && k2 < 1 ? gait(k2 * 2.5 + i, true) : { frame: -1 } });
        }
        particles = { kind: "snow", center: add(S, 2, 3, 2), density: 0.6 };
        break;
      }
      case "gate": {                                                          // inside the courtyard: the gate swings open, the ronin pour in
        const S = KIRA;
        const base = view(add(S, 0.5, 1.45, 8.0), add(S, 0, 1.6, GATE_Z), 44);
        v = handheld(creep(base, u, 0.04), t, { amp: 0.022, seed: 3 });
        this.setLight("snow", "night", scene, add(S, 0, 0, 12), MOON, 12); this.cInf = 8;
        for (let i = 0; i < 12; i++) {
          const t0 = GATE_OPEN / FPS + 0.15 + i * 0.22, side = i % 2 ? 1 : -1;
          const w = travel([[side * 0.3, GATE_Z + 2.2], [side * 0.6, GATE_Z - 1.0], [side * (2.6 + (i % 3) * 0.9), 10.6 - (i % 4) * 0.4]], t, { t0, speed: 3.4 });
          if (t < t0) continue;
          this.person("r" + i, add(S, w.pos.x, 0, w.pos.z), v, t, { heading: w.moving ? w.heading : [side * 0.3, -1], seed: 10 + i, idle: !w.moving, pose: { ...travelPose(w, { runFrom: 2 }), arm: w.arrived && i % 3 === 0 ? "mid" : "down" } });
        }
        particles = { kind: "snow", center: this.parts.ahead(cam, 7), density: 0.8 };
        break;
      }
      case "shed": {                                                          // the hidden shed: the door slides open on a figure in white among the bales
        const S = KIRA;
        const base = view(add(S, SHED.x + 1.2, 1.7, SHED.z + 8.6), add(S, SHED.x - 0.1, 0.75, SHED.z + 0.4), 36);
        v = push(base, u, 0.9, EASE.linear);
        this.setLight("snow", "night", scene, add(S, SHED.x, 0, SHED.z), MOON, 10, 1.05); this.cInf = 8;
        this.person("kiraW", add(S, SHED.x + 0.35, 0.1, SHED.z - 0.05), v, t, { heading: [0, 1], seed: 3, idle: false, pose: { kneel: true, expr: f > SHED_OPEN + 6 ? "shock" : "neutral", nod: f > SHED_OPEN + 6 ? 0 : 1 } });
        this.person("r1", add(S, SHED.x - 0.2, 0, SHED.z + 2.2), v, t, { heading: [0.2, -1], seed: 11 });
        this.person("r2", add(S, SHED.x + 1.75, 0, SHED.z + 3.6), v, t, { heading: [-0.3, -1], seed: 12 });
        this.person("r3", add(S, SHED.x - 1.6 + 1.15 * EASE.inOut(shedK) * 0, 0, SHED.z + 1.45), v, t, { heading: [0.9, -0.4], seed: 13, pose: { arm: shedK > 0 && shedK < 1 ? "mid" : "down" } });
        particles = { kind: "snow", center: this.parts.ahead(cam, 6), density: 0.8 };
        break;
      }
      case "over": {                                                          // "It was over": a lantern set down in the snow
        const S = KIRA, L = add(S, -14.4, 0, -5.4);
        const base = view(add(L, 2.0, 0.55, 1.9), add(L, -0.6, 0.35, -1.2), 40);
        v = creep(base, u, 0.06);
        this.setLight("snow", "night", scene, L, MOON, 8, 0.9); this.cInf = 10;
        particles = { kind: "snow", center: this.parts.ahead(cam, 5), density: 0.7 };
        break;
      }
      case "march": {                                                         // iso at dawn: the column crosses the long bridge, townspeople watch
        const B = BRIDGE;
        v = isoView(add(B, 0.5, 1.0, 13.0 - 2 * EASE.inOut(u)), 19, [0.6, 0.85, 1]);
        this.setLight("dawn", "clear", scene, add(B, 0, 0, 8), SUN_DAWN, 22, 1.2);
        for (let i = 0; i < 46; i++) {
          const row = Math.floor(i / 2), z = 18 - row * 0.95 - tl * 1.0, x = i % 2 ? 0.5 : -0.5;
          if (z < -30 || z > 30) continue;
          this.person(i === 0 ? "oishiG" : "r" + i, add(B, x, deckY(z), z), v, t, { heading: [0, -1], seed: 10 + i, idle: false, pose: gait(-z + i * 0.3) });
        }
        for (let i = 0; i < 10; i++) { const s = i < 5 ? -1 : 1; this.person("f" + (10 + i), add(B, (i % 5 - 2) * 1.4 + 2.6 * s, 0, s * (21.5 + (i % 2) * 0.8)), v, t, { heading: [-s * 0.6, -s * 0.3], seed: 60 + i }); }
        break;
      }
      case "grave": {                                                         // Sengaku-ji at dawn: kneeling before Asano's grave; Oishi bows
        const T = TEMPLE;
        const base = view(add(T, 1.4, 4.0, 8.8), add(T, 0, 0.7, GORINTO.z + 0.8), 36);
        v = push(base, u, 0.9, EASE.linear);
        this.setLight("dawn", "clear", scene, T, SUN_DAWN, 12);
        const tB = BOW / FPS;
        this.person("oishiG", add(T, 0, 0, GORINTO.z + 2.2), v, t, { heading: [0, -1], seed: 1, pose: { kneel: true, nod: t > tB ? 1 : 0 } });
        for (let i = 0; i < 14; i++) { const r = Math.floor(i / 5), c = i % 5; this.person("k" + i, add(T, -2.0 + c * 1.0 + (r % 2) * 0.5, 0, GORINTO.z + 3.4 + r * 1.1), v, t, { heading: [0, -1], seed: 10 + i, pose: { kneel: true, nod: t > tB + 0.2 + hash(i, 2) * 0.4 ? 1 : 0 } }); }
        this.smoke(add(T, GORINTO.x, 0.75, GORINTO.z + 1.0), t, 6, 1, { rise: 1.8, size: 0.16, op: 0.35, drift: 0.35 });
        break;
      }
      case "die": {                                                           // the 46 (callback): white figures kneeling far away; the light dips
        const G = GARDEN;
        const base = view(add(G, -0.8, 5.4, -7.2), add(G, 0, 0.45, 0.4), 38);
        v = push(base, u, -1.4, EASE.inOut);
        const dip = smooth(DIP / FPS, DIP / FPS + 0.8, t);
        this.setLight("day", "fair", scene, G, SUN, 12, 1 - 0.2 * dip); this.cInf = 6;
        for (let i = 0; i < 6; i++) this.person("asanoW", add(G, -2.5 + i, 0.03, 0.0), v, t, { heading: [0, 1], seed: 20 + i, pose: { kneel: true, nod: dip > 0.5 ? 1 : 0 } });
        particles = { kind: "sakura", center: add(G, 0.5, 2.5, 1), density: 0.7 };
        break;
      }
      case "road": {                                                          // the forty-seventh: one figure on a snowy road at dawn
        const Rd = ROAD;
        const base = view(add(Rd, 0.7, 1.35, 2.6), add(Rd, 0.1, 1.0, -12), 42);
        v = truck(base, u, 0.6, EASE.inOut, true);
        this.setLight("dawn", "fair", scene, add(Rd, 0, 0, -8), v3(-0.3, 0.32, -0.9).normalize(), 14, 0.95);
        const w = travel([[0.25, -5.0], [0.1, -12]], tl, { speed: 0.9, t0: 0 });
        this.person("terasaka", add(Rd, w.pos.x, 0, w.pos.z), v, t, { heading: [0, -1], seed: 7, idle: false, pose: travelPose(w) });
        break;
      }
      default: {                                                              // today: visitors light incense at the graves; crane up and back
        const T = TEMPLE;
        const p0 = add(T, 1.2, 3.2, 11.5), p1 = add(T, 4.0, 8.5, 15.0);
        const l0 = add(T, -0.2, 0.4, 1.4), l1 = add(T, 0, 0.2, -1.6);
        const q = EASE.inOut(prog(f, a + 20, b));
        v = view(p0.clone().lerp(p1, q), l0.clone().lerp(l1, q), 42);
        this.setLight("day", "fair", scene, T, SUN, 16);
        const vis: [number, number, number][] = [[-0.6, 3.0, 0], [0.5, 4.9, 1], [-2.3, 4.9, 2], [1.6, 3.0, 3], [-1.7, 1.1, 4]];
        vis.forEach(([x, z, i]) => this.person("v" + i, add(T, x, 0, z + 0.75), v, t, { heading: [0, -1], seed: 80 + i, pose: { arm: "hold", nod: i === 1 && t > (W[14][1]) / FPS ? 1 : 0 } }));
        for (let r = 0; r < 4; r++) for (const i of [1, 4, 7, 10]) this.smoke(add(T, -6.05 + i * 1.1, 0.3, -0.4 + r * 1.9 + 0.55), t, 2, r * 12 + i, { rise: 1.4, size: 0.12, op: 0.28, drift: 0.25 });
        this.smoke(add(T, GORINTO.x, 0.75, GORINTO.z + 1.0), t, 4, 99, { rise: 1.6, size: 0.14, op: 0.3 });
        particles = { kind: "sakura", center: add(T, 0, 3, 1), density: 0.5 };
      }
    }
    const isIso = v.fov === ISO_FOV;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : 0.06;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    this.weather.update(f, cam, this.skyP, { sunDir: this.sunDir, hor: untone(this.Lcur.hor), seed: k + 1 });
    this.parts.update(f, cam, particles.kind, { center: particles.center, density: particles.density ?? 1 });
    for (const ac of this.A) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.roll) ac.mesh.rotateZ(ac.roll);
    }
    for (const d of this.puffs) if (d.mesh.visible) d.mesh.quaternion.copy(cam.quaternion);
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

export const RoninShort: React.FC<{ noPops?: boolean }> = ({ noPops }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.08, far: 3000 }}>
        <Inner />
      </ThreeCanvas>
      {!noPops && <PopUps f={f} pops={POPS} />}
    </AbsoluteFill>
  );
};
