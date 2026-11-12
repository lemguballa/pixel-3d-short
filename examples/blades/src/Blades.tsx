// "Masamune vs. Muramasa" (the stream test, a legend) - pixel-3d-short (1080x1920). One world, sets far apart:
// STREAM (a mountain stream in an autumn valley: a clear pool where the two blades stand, stepping stones, the monk's
// rock, the two smiths' forge huts up the north bank, gold maples, cedars on the valley sides), VERANDA (a gardener and
// a bonsai: the analogy), ROOM (a dim castle room with a sword on a stand: the curse).
// New here: translucent water (water.ts + shade.ts WATER: absorption by depth, caustics, a fresnel surface seen from
// above and below), underwater shots and over-under (half above, half below the waterline) shots.
// Shots are anchored to words (timing.ts) and cut 2 frames before their word. Camera budget (SKILL.md "Camera
// moves"): calm by default; compound: iso orbit of the valley, an arc on the two smiths, a crane down from the
// maples, the underwater orbit round Masamune's blade, the rack focus to the monk, the rising pull-back at the end;
// accents: a whip from Muramasa to Masamune, a held dutch tilt in the curse room. Blood rule: leaves are cut, the fish
// never is (the underwater shot cuts away before it reaches the blade); no red anywhere near a blade.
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
import { fishFrame, FISH_W, FISH_H } from "./fishsprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { View, isoView, ISO_FOV, view, applyView, prog, EASE, push, truck, crane, orbit, rack, creep, whip, whipBlur, dutch, path } from "./cams";
import { facingFor, idlePose, keyed, armTo, travel, travelPose, V2 } from "./motion";
import { maple, sugi, forgeHut, tachi, leaf, torii, bonsai, twigCut, engawa, swordStand, andon, roomWall } from "./kamakura";
import { stoneLantern, tatami, shoji } from "./japan";
import { Scatter } from "./scatter";
import { Weather, Particles, weatherLight, hardShadows, SkyPreset, SkyLight } from "./weather";
import { setWater, WaterSurface, Shafts } from "./water";
import { W, LE, TOTAL } from "./timing";

export const BLADES_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "valley" | "pair" | "crane" | "cut" | "fishM" | "monk1" | "lower" | "under" | "laugh" | "monk"
  | "bladeM" | "bladeS" | "bonsai" | "curse" | "twist" | "end";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["valley", at(1)], ["pair", at(1, 8)], ["crane", at(2)], ["cut", at(3)], ["fishM", at(4)], ["monk1", LE[4] + 3],
  ["lower", at(5)], ["under", at(6)], ["laugh", at(7)], ["monk", at(8)], ["bladeM", at(9)], ["bladeS", at(10)], ["bonsai", at(11)],
  ["curse", at(12)], ["twist", at(13)], ["end", at(14)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// events shared with the sound script (frames)
export const HITS = [W[3][2], W[3][11] - 1, W[3][14] - 1];   // leaves meet Muramasa's blade: "first", "sliced", "two"
export const SET_M = W[2][4] + 4;                              // Muramasa's blade goes into the water ("set his finest sword")
export const FISH_CLOSE = LE[4] + 3;                           // the cut away, just before the fish reaches the blade
export const LOWER_S = W[5][3] + 2;                            // Masamune's blade enters the water ("lowered")
export const WHIP = W[7][5] - 4;                               // whip Muramasa -> Masamune ("Masamune's didn't")
export const RISE = W[8][6] - 6;                               // the monk stands ("disagreed")
export const SNIP = W[11][9] - 2;                              // the gardener's single snip ("cut")
export const SWAP1 = W[13][6] - 4, SWAP2 = W[13][9] - 2;       // time-lapse: Masamune's hut falls to ruin / Muramasa's appears
export const BLADE_HITS = [W[9][7], W[9][9]];                  // leaf halves past Muramasa's blade on "everything", "innocent"

// ------------------------------------------------------------------ the valley
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const add = (c: THREE.Vector3, x: number, y: number, z: number) => v3(c.x + x, c.y + y, c.z + z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

const STREAM = v3(0, 0, 0), VERANDA = v3(600, 0, 0), ROOM = v3(1200, 0, 0);
const WY = 0;                                                  // the water surface
const FLOW = 0.32;                                             // surface current, m/s toward +x
const zc = (x: number) => 0.45 * Math.sin(x * 0.07);           // the stream's centre line (a gentle meander)
const pool = (x: number) => Math.exp(-Math.pow((x - 0.5) / 6, 2));    // the deep pool round the blades
/** ground / bed height (world y) at (x, z) in the STREAM set */
const H = (x: number, z: number) => {
  const d = Math.abs(z - zc(x)), n = (hash(Math.floor(x * 3) * 0.37 + 1, Math.floor(z * 3) * 0.71) - 0.5) * 0.05;
  const bed = -0.62 - 0.62 * pool(x);
  if (d < 2.7) return bed + (0.12 + 0.18 * pool(x)) * Math.pow(d / 2.7, 2) * 2 + n;
  const b0 = bed + (0.12 + 0.18 * pool(x)) * 2;
  if (d < 3.7) return b0 + ((d - 2.7) / 1.0) * (0.36 - b0) + n;
  const e = d - 3.7;
  return 0.36 + 0.07 * e + 0.0105 * e * e + 0.22 * Math.sin(x * 0.13 + z * 0.05) * Math.min(1, e / 6) + n;
};
const BM = v3(0, 0, zc(0) - 1.35), BS = v3(0, 0, zc(0) + 1.35);       // the blades (x, z)
const TIP_Y = -0.5;                                                     // blade tips wedged in the submerged rocks
const STONE_M = v3(0.55, 0.14, zc(0.55) - 2.25), STONE_S = v3(0.55, 0.14, zc(0.55) + 2.25);   // stepping stones (top)
const MONK = v3(4.4, 0, zc(4.4) + 5.3);                                 // the monk's rock (x, z); top set below
const HUT_S = v3(-8, 0, -12.5), HUT_M = v3(8.5, 0, -13.5);              // forge huts (Masamune's, Muramasa's)
const MONK_TOP = H(MONK.x, MONK.z) + 0.62;

// ------------------------------------------------------------------ cast
const LOOKS: Record<string, Look> = {
  muramasa: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "indigo", bottom: "indigo", shoes: "dwood", collar: "indigo", hat: { kind: "eboshi", ramp: "ink" }, belt: "slate" },
  masamune: { skin: "skin", hair: "grey", hairStyle: "short", top: "cream", bottom: "grey", shoes: "dwood", collar: "white", beard: true, hat: { kind: "eboshi", ramp: "ink" }, belt: "grey" },
  masaSword: { skin: "skin", hair: "grey", hairStyle: "short", top: "cream", bottom: "grey", shoes: "dwood", collar: "white", beard: true, hat: { kind: "eboshi", ramp: "ink" }, belt: "grey", held: "sword" },
  monk: { skin: "skin", hair: "hairBk", hairStyle: "bald", top: "grey", bottom: "grey", shoes: "dwood", dress: true, kesa: "mustard" },
  gardener: { skin: "skin2", hair: "grey", hairStyle: "short", top: "khaki", bottom: "wood", shoes: "dwood", beard: true, hat: { kind: "hachimaki", ramp: "white" } },
  retainer: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "slate", bottom: "grey", shoes: "dwood", collar: "white" },
  appr1: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "khaki", bottom: "wood", shoes: "dwood", hat: { kind: "hachimaki", ramp: "white" }, collar: "khaki" },
};

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; roll: number };
const makeActor = (root: THREE.Object3D, w: number, h: number, centred = false): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * PX_M, h * PX_M), mat);
  if (!centred) mesh.geometry.translate(0, (h * PX_M) / 2, 0);
  mesh.castShadow = !centred; mesh.customDepthMaterial = dmat; mesh.visible = false;
  root.add(mesh);
  return { mesh, mat, dmat, roll: 0 };
};

// ------------------------------------------------------------------ light presets (an autumn afternoon)
const LIGHTS: Record<string, SkyLight> = {
  day: { lit: [1.66, 1.46, 1.14], shade: [0.4, 0.42, 0.56], lift: [0.05, 0.05, 0.06], top: "#5a8ccc", hor: "#e9dcc0", fog: ["#cdd2c4", 55, 320], sun: 2.5 },
  dim: { lit: [1.18, 1.1, 1.0], shade: [0.36, 0.38, 0.5], lift: [0.04, 0.04, 0.05], top: "#6e7a90", hor: "#bfc2bc", fog: ["#a8aeac", 40, 240], sun: 1.8 },
  late: { lit: [1.72, 1.3, 0.9], shade: [0.36, 0.33, 0.5], lift: [0.05, 0.04, 0.05], top: "#5674b0", hor: "#f0c08a", fog: ["#d6b896", 45, 280], sun: 2.4 },
  night: { lit: [1.45, 1.02, 0.66], shade: [0.13, 0.11, 0.18], lift: [0.03, 0.025, 0.03], top: "#100c12", hor: "#100c12", fog: ["#100c12", 40, 200], sun: 1.5 },
  winter: { lit: [1.4, 1.42, 1.5], shade: [0.42, 0.45, 0.6], lift: [0.05, 0.05, 0.07], top: "#7c8aa6", hor: "#d6dae0", fog: ["#c4c8d0", 45, 300], sun: 2.0 },
};
const SUN = v3(-0.55, 0.62, 0.56).normalize();             // from the south-west, behind most lenses
const SUN_LATE = v3(0.75, 0.32, 0.58).normalize();
const LAMP = v3(0.8, 0.45, 0.6).normalize();                // the andon, low and to the right

// lens points: nothing big may stand near these
const LENS = [v3(0.3, 0, -2.9), v3(2.8, 0, 4.6), v3(0.9, 0, 0.4), v3(3.6, 0, 1.6), v3(2.6, 0, 3.4), v3(-1.6, 0, -3.6), v3(1.2, 0, 2.1), v3(1.2, 0, -0.5), v3(0, 0, 3.3), v3(2.4, 0, 0)];

// ------------------------------------------------------------------ the world
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.5);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather; parts: Particles;
  surf: WaterSurface; shafts: Shafts; meniscus: THREE.Mesh;
  A: Actor[] = []; F: Actor[] = [];
  bladeM: THREE.Object3D; bladeS: THREE.Object3D; bladeRack: THREE.Object3D;
  leafGeo: { whole: THREE.BufferGeometry[]; L: THREE.BufferGeometry[]; R: THREE.BufferGeometry[] } = { whole: [], L: [], R: [] };
  leaves: THREE.Mesh[] = [];
  southTrees: THREE.Mesh[] = []; eastTrees: THREE.Mesh[] = [];
  hutS: THREE.Object3D; hutSRuin: THREE.Object3D; hutM: THREE.Object3D; twig: THREE.Object3D;
  puffs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private na = 0; private nf = 0; private nl = 0; private np = 0;
  private skyP: SkyPreset | null = "fair"; private sunDir = SUN; private Lcur: SkyLight = LIGHTS.day;
  cInf = 7; port = false;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const place = (g: VoxelGrid, p: THREE.Vector3, ry = 0, s = 1, seed = 3) => { const o = g.object(this.vmat, seed); o.position.copy(p); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o; };
    const tile = (key: string, cols: string[], noise: (x: number, y: number) => number) => spriteTex(key, 16, 16, (p) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
    }, true);
    const ground = (w: number, d: number, x: number, z: number, tex: THREE.Texture, y = 0, rep = 16 * VOX) => {
      const t = tex.clone(); t.repeat.set(w / rep, d / rep); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t }))); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; R.add(m); return m;
    };
    const ST = RAMPS.stone, SV = RAMPS.silver, MO = RAMPS.moss, PE = RAMPS.peat, MJ = RAMPS.momiji, GRs = RAMPS.grass, OC = RAMPS.ochre, SA = RAMPS.sand;
    /** surface colour at (x, z, height): pebble bed, stony bank, mossy forest floor with gold leaf litter */
    const colAt = (x: number, z: number, h: number, cell: number) => {
      const n = hash(Math.floor(x / cell) * 0.61 + 3, Math.floor(z / cell) * 0.43), m = hash(Math.floor(x / (cell * 3)) * 0.29 + 7, Math.floor(z / (cell * 3)) * 0.83);
      if (h < -0.15) return n < 0.3 ? ST[2] : n < 0.55 ? SV[3] : n < 0.72 ? ST[3] : n < 0.86 ? SV[2] : n < 0.94 ? SA[2] : OC[2];   // the pebble bed
      if (h < 0.42) return n < 0.35 ? ST[2] : n < 0.6 ? SV[2] : n < 0.8 ? MO[2] : ST[3];                                           // stony bank
      if (m < 0.18) return n < 0.5 ? MJ[1] : MJ[2];                                                                                // leaf litter
      return n < 0.4 ? MO[1] : n < 0.7 ? MO[2] : n < 0.88 ? PE[3] : GRs[1];
    };

    // ---------------- STREAM: fine terrain (0.09 m) round the channel, coarse (0.18 m) valley beyond
    const Y0 = -1.44;
    {
      const X0 = -18, X1 = 18, Z0 = -7.2, Z1 = 7.2, nx = Math.round((X1 - X0) / VOX), nz = Math.round((Z1 - Z0) / VOX);
      const g = new VoxelGrid(nx, 30, nz);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const x = X0 + (i + 0.5) * VOX, z = Z0 + (k + 0.5) * VOX, h = H(x, z), ty = Math.min(29, Math.floor((h - Y0) / VOX));
        const c = colAt(x, z, h, 0.09);
        for (let y = Math.max(0, ty - 5); y <= ty; y++) g.set(i, y, k, y === ty ? c : h < -0.15 ? ST[1] : PE[2]);
      }
      place(g, add(STREAM, (X0 + X1) / 2, Y0, (Z0 + Z1) / 2), 0, 1, 3);
      const V2_ = 2 * VOX, OX0 = -64, OX1 = 64, OZ0 = -34, OZ1 = 34, mx = Math.round((OX1 - OX0) / V2_), mz = Math.round((OZ1 - OZ0) / V2_);
      const G = new VoxelGrid(mx, 62, mz);
      for (let i = 0; i < mx; i++) for (let k = 0; k < mz; k++) {
        const x = OX0 + (i + 0.5) * V2_, z = OZ0 + (k + 0.5) * V2_;
        if (x > X0 + 0.1 && x < X1 - 0.1 && z > Z0 + 0.1 && z < Z1 - 0.1) continue;
        const h = H(x, z), ty = Math.max(0, Math.min(61, Math.floor((h - Y0) / V2_)));
        const c = colAt(x, z, h, 0.18);
        for (let y = Math.max(0, ty - 3); y <= ty; y++) G.set(i, y, k, y === ty ? c : h < -0.15 ? ST[1] : PE[2]);
      }
      place(G, add(STREAM, (OX0 + OX1) / 2, Y0, (OZ0 + OZ1) / 2), 0, 2, 4);
    }
    // boulders: under each blade (the tip is wedged in it), stepping stones, the monk's rock, a few in the shallows
    const boulder = (seed: number, rx: number, ry: number, rz: number, moss = true) => {
      const g = new VoxelGrid(2 * rx + 2, ry + 1, 2 * rz + 2);
      for (let x = 0; x < 2 * rx + 2; x++) for (let z = 0; z < 2 * rz + 2; z++) for (let y = 0; y <= ry; y++) {
        const d = Math.hypot((x + 0.5 - rx - 1) / rx, (z + 0.5 - rz - 1) / rz, y / ry) + (hash(Math.floor(x / 2) + seed, Math.floor(z / 2) * 1.3 + Math.floor(y / 2) * 0.7) - 0.5) * 0.18;
        if (d > 1) continue;
        const top = y >= ry - 1 || d > 0.86 && y > ry * 0.6, n = hash(Math.floor(x / 2) * 0.9 + seed, Math.floor(z / 2) + y * 0.3);
        g.set(x, y, z, top && moss && n < 0.45 ? (n < 0.2 ? MO[2] : MO[3]) : n < 0.35 ? ST[2] : n < 0.75 ? ST[3] : SV[3]);
      }
      return g;
    };
    for (const B of [BM, BS]) { const y0 = H(B.x, B.z); place(boulder(B.z < 0 ? 11 : 12, 5, Math.round((TIP_Y + 0.04 - y0) / VOX), 4, false), add(STREAM, B.x, y0 - 0.05, B.z), 0, 1, 20); }
    for (const S of [STONE_M, STONE_S]) { const y0 = H(S.x, S.z); place(boulder(S.z < 0 ? 13 : 14, 6, Math.round((S.y - y0) / VOX) + 1, 5), add(STREAM, S.x, y0 - 0.06, S.z), 0, 1, 21); }
    { const y0 = H(MONK.x, MONK.z); place(boulder(15, 8, Math.round((MONK_TOP - y0) / VOX) + 1, 7), add(STREAM, MONK.x, y0 - 0.06, MONK.z), 0, 1, 22); }
    const shallows: [number, number, number][] = [[-5.5, -2.4, 4], [-6.2, 1.9, 5], [5.8, -2.0, 4], [7.5, 2.6, 6], [-9, 0.4, 5], [10.5, -0.6, 4], [-3.4, 2.7, 3], [3.2, -2.9, 3]];
    shallows.forEach(([x, z, r], i) => { const y0 = H(x, z); place(boulder(30 + i, r, r + 2, r - 1), add(STREAM, x, y0 - 0.08, z), hash(i, 3) * 3, 1, 23 + i); });
    // the blades: Muramasa's (black grip) and Masamune's (indigo grip), edge upstream (-x): rotated half a turn
    const bmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color(0.07, 0.08, 0.09) }));
    const placeB = (g: VoxelGrid, p: THREE.Vector3, seed: number) => { const o = g.object(bmat, seed); o.position.copy(p); o.rotation.y = Math.PI; R.add(o); return o; };
    this.bladeM = placeB(tachi("ink"), add(STREAM, BM.x, TIP_Y, BM.z), 40);
    this.bladeS = placeB(tachi("indigo"), add(STREAM, BS.x, TIP_Y, BS.z), 41);
    // the water surface (one plane over the whole channel) + shafts + the over-under port's meniscus line
    this.surf = new WaterSurface(R, 128, 20, add(STREAM, 0, WY, 0));
    this.shafts = new Shafts(R, 8);
    {
      const c = document.createElement("canvas"); c.width = 2; c.height = 16; const gx = c.getContext("2d")!;
      for (let y = 0; y < 16; y++) { gx.fillStyle = y < 3 ? "rgba(236,248,244,0.75)" : `rgba(10,44,46,${(0.32 * (1 - (y - 3) / 13)).toFixed(3)})`; gx.fillRect(0, y, 2, 1); }
      const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestFilter; tx.generateMipmaps = false;
      this.meniscus = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      this.meniscus.renderOrder = 20; this.meniscus.visible = false; R.add(this.meniscus);
    }
    // forge huts (front +z, facing the stream), the ruin of Masamune's hut (time-lapse), a torii, lanterns
    this.hutS = place(forgeHut(1), add(STREAM, HUT_S.x, H(HUT_S.x, HUT_S.z) - 0.1, HUT_S.z), 0.15, 1, 50);
    this.hutSRuin = place(forgeHut(1, true), add(STREAM, HUT_S.x, H(HUT_S.x, HUT_S.z) - 0.1, HUT_S.z), 0.15, 1, 51); this.hutSRuin.visible = false;
    this.hutM = place(forgeHut(2), add(STREAM, HUT_M.x, H(HUT_M.x, HUT_M.z) - 0.1, HUT_M.z), -0.2, 1, 52);
    place(torii(), add(STREAM, -15, H(-15, 9.5) - 0.05, 9.5), 0.3, 1, 53);
    place(stoneLantern(), add(STREAM, -12.5, H(-12.5, 8.6), 8.6), 0, 1, 54);
    // trees: gold maples along the banks (some lean over the water), cedars up the valley sides
    const maples = [0, 1, 2, 3, 4].map((s) => maple(60 + s).geometry(0.035, 60 + s));
    const sugis = [0, 1, 2, 3].map((s) => sugi(70 + s).geometry(0.035, 70 + s));
    const tree = (geo: THREE.BufferGeometry, x: number, z: number, s = 2, ry = 0) => { const m = new THREE.Mesh(geo, this.vmat); m.castShadow = m.receiveShadow = true; m.position.set(x, H(x, z) - 0.1, z); m.scale.setScalar(s); m.rotation.y = ry; R.add(m); return m; };
    const MAPLES: [number, number][] = [[-4.2, -5.6], [3.6, -6.4], [-1.2, -8.2], [8.2, -5.2], [-9.5, -6.8], [8.4, 7.4], [-3.2, 6.4], [-7.4, 5.4], [11.5, 7.2], [13, -7.6], [-13.5, -5.4], [5.6, 11.4], [-5.2, 10.6], [16, 4.4], [-17, 6.2]];
    MAPLES.forEach(([x, z], i) => { const m = tree(maples[i % 5], x, z + zc(x), 2, hash(i, 9) * 6); if ((z > 4 && Math.abs(x) < 9) || Math.abs(x) < 7) this.southTrees.push(m); if (z < -4 && x > 2 && x < 15) this.eastTrees.push(m); });
    for (let i = 0; i < 420; i++) {
      const x = -60 + hash(i, 1) * 120, z = (hash(i, 2) < 0.5 ? -1 : 1) * (11 + hash(i, 3) * 22);
      if (Math.hypot(x - HUT_S.x, z - HUT_S.z) < 6.5 || Math.hypot(x - HUT_M.x, z - HUT_M.z) < 6.5 || Math.hypot(x + 15, z - 9.5) < 4) continue;
      if (Math.abs(x) < 20 && Math.abs(z) < 14 && hash(i, 4) < 0.5) continue;
      if (x > -14 && x < 22 && z > -21 && z < -8) continue;                // the time-lapse iso looks along the huts from +x
      const m = tree(sugis[i % 4], x, z, 2, hash(i, 5) * 6); if (z > 8 && z < 26 && Math.abs(x) < 18) this.southTrees.push(m);
    }
    const scat = new Scatter(R, this.vmat);
    scat.fill({ center: add(STREAM, 0, 0, 0), size: [70, 50] }, "taiga", { seed: 5, density: 0.6, lenses: LENS, y: (x, z) => H(x, z),
      where: (x, z) => Math.abs(z - zc(x)) > 4.0 && Math.hypot(x - HUT_S.x, z - HUT_S.z) > 4 && Math.hypot(x - HUT_M.x, z - HUT_M.z) > 4 && Math.hypot(x - MONK.x, z - MONK.z) > 1.6 });

    // leaves (fine voxels): 3 variants x whole / left half / right half, a pool of meshes
    for (let s = 0; s < 3; s++) { this.leafGeo.whole.push(leaf(80 + s, 0).geometry(0.03, 80 + s)); this.leafGeo.L.push(leaf(80 + s, -1).geometry(0.03, 80 + s)); this.leafGeo.R.push(leaf(80 + s, 1).geometry(0.03, 80 + s)); }
    for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(this.leafGeo.whole[0], this.vmat); m.scale.setScalar(0.18); m.visible = false; m.receiveShadow = true; R.add(m); this.leaves.push(m); }

    // ---------------- VERANDA: an engawa, a gravel garden, the bonsai on the deck edge
    {
      const GV = RAMPS.white, gravelT = tile("s|gravel", [GV[1], GV[2], GV[2], SV[3], GV[1]], (x, y) => (y % 4 === 0 ? 0.05 : 0.2 + 0.8 * hash(x * 0.9 + 2, y * 0.7)));
      const mossT = tile("s|mossb", [MO[1], MO[2], MO[1], GRs[1]], (x, y) => hash(x * 0.37 + 9, y * 0.53));
      ground(60, 60, VERANDA.x, VERANDA.z, mossT, -0.01); ground(10, 6, VERANDA.x, VERANDA.z + 2.2, gravelT, 0.005, 12 * VOX);
      place(engawa(80), add(VERANDA, 0, 0, -1.6), 0, 1, 70);
      place(bonsai(), add(VERANDA, 0.75, 0.54, -0.55), 0, 1, 71);
      this.twig = place(twigCut(), add(VERANDA, 0.95, 0.54 + 0.42, -0.55), 0, 1, 72);
      place(maple(64), add(VERANDA, -3.8, 0, -4.4), 0.5, 2, 73); place(stoneLantern(), add(VERANDA, -2.6, 0, 2.6), 0, 1, 74);
      place(boulder(90, 6, 5, 5), add(VERANDA, 1.6, -0.05, 3.4), 0, 1, 75); place(boulder(91, 4, 4, 3), add(VERANDA, 2.4, -0.05, 2.6), 0, 1, 76);
    }
    // ---------------- ROOM: tatami, a fusuma wall with pillars, a sword stand on a low dais, an andon
    {
      place(tatami(80, 60), add(ROOM, 0, 0, 0), 0, 1, 80);
      place(roomWall(90), add(ROOM, 0, 0.09, -2.75), 0, 1, 81);
      place(roomWall(66).rotated(1), add(ROOM, -3.9, 0.09, 0), 0, 1, 82);
      place(shoji(24, 22, false), add(ROOM, 3.4, 0.09, -2.6), 0, 1, 83);
      const dais = new VoxelGrid(16, 2, 8); dais.box(0, 0, 0, 16, 2, 8, (x, y) => (y === 1 ? RAMPS.dwood[2] : RAMPS.dwood[1])); place(dais, add(ROOM, 0, 0.09, -2.1), 0, 1, 84);
      this.bladeRack = place(swordStand(), add(ROOM, 0, 0.27, -2.1), 0, 1, 85);
      place(andon(), add(ROOM, 1.25, 0.09, -1.7), 0, 1, 86);
    }

    for (let i = 0; i < 18; i++) this.A.push(makeActor(R, SPR_W, SPR_H));
    for (let i = 0; i < 10; i++) this.F.push(makeActor(R, FISH_W, FISH_H, true));
    for (let i = 0; i < 30; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(0.62, 0.6, 0.6) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.puffs.push({ mesh, mat });
    }
    this.weather = new Weather(R); this.parts = new Particles(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 300;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    R.add(this.sun, this.sun.target);
  }

  setLight(name: string, sky: SkyPreset | null, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN, shadowR = 16, gain = 1) {
    const L = sky ? weatherLight(LIGHTS[name], sky) : LIGHTS[name];
    this.Lcur = L; this.skyP = sky; this.sunDir = sunDir;
    TONE.uLitCol.value.set(L.lit[0] * gain, L.lit[1] * gain, L.lit[2] * gain); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = sky === "overcast" ? 0.86 : 1.0;
    CHAR.uCharTint.value.set(Math.min(1.3, 1.0 * gain), Math.min(1.25, 0.95 * gain), Math.min(1.2, 0.88 * gain)); CHAR.uCharShade.value = 0.8;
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
  /** a fish: pos = body centre; heading = swim direction (xz); swim cycle from the distance swum (tail beats lock to it) */
  fish(pos: THREE.Vector3, v: View, heading: V2, dist: number) {
    if (this.nf >= this.F.length) return;
    const a = this.F[this.nf++], fd = facingFor(heading, pos, v, { three: false });
    const tx = fishFrame({ facing: fd.facing === "side" ? "side" : fd.facing === "front" ? "front" : "back", mirror: fd.mirror, frame: Math.floor(dist / 0.07) });
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = 0;
  }
  /** a floating leaf: variant s, part (whole / L / R), position on the surface, yaw */
  leafAt(s: number, part: "whole" | "L" | "R", p: THREE.Vector3, yaw: number, tilt = 0) {
    if (this.nl >= this.leaves.length) return;
    const m = this.leaves[this.nl++]; m.geometry = this.leafGeo[part][s % 3]; m.visible = true; m.position.copy(p); m.rotation.set(tilt, yaw, 0);
  }
  /** a stream of leaves riding the current down one lane toward a blade at x = bx: hits at the given times (s).
   *  mode "cut": each leaf splits in two halves at the blade that drift apart; "slide": it turns and slides round. */
  leafLane(t: number, bx: number, lz: number, hits: number[], mode: "cut" | "slide", seed = 0) {
    hits.forEach((th, i) => {
      const x = bx + (t - th) * FLOW, s = seed + i, jz = (hash(s, 3) - 0.5) * 0.03, yaw = Math.PI / 2 + (hash(s, 4) - 0.5) * 0.3;
      if (x < bx - 7 || x > bx + 6) return;
      const y = WY + 0.006 + 0.004 * Math.sin(t * 3 + s);
      if (t < th) { this.leafAt(s, "whole", v3(x - 0.07, y, lz + jz), yaw + 0.15 * Math.sin(t * 0.8 + s)); return; }
      if (mode === "cut") {
        const q = t - th, sep = 0.012 + 0.06 * (1 - Math.exp(-q * 1.4)) + 0.015 * q;
        this.leafAt(s, "L", v3(x - 0.07, y, lz + jz - sep), yaw - 0.25 * (1 - Math.exp(-q)));
        this.leafAt(s, "R", v3(x - 0.07, y, lz + jz + sep), yaw + 0.3 * (1 - Math.exp(-q)));
      } else {
        const side = hash(s, 5) < 0.5 ? -1 : 1, k = Math.exp(-Math.pow((x - bx) / 0.22, 2));
        this.leafAt(s, "whole", v3(x - 0.07, y, lz + jz + side * 0.09 * k + side * 0.02 * clamp01((x - bx) / 0.3)), yaw + side * 0.9 * clamp01((x - bx + 0.2) / 0.5));
      }
    });
  }
  /** grey smoke rising from a hut's smoke gable */
  smoke(c: THREE.Vector3, t: number, n = 6, seed = 1) {
    for (let j = 0; j < n; j++) {
      if (this.np >= this.puffs.length) return;
      const d = this.puffs[this.np++], q = ((t * 0.18 + j / n + hash(seed, j)) % 1);
      d.mesh.visible = true; d.mesh.position.set(c.x + q * 1.2 + Math.sin(t + j) * 0.1, c.y + q * 3.2, c.z + (hash(seed + j, 2) - 0.5) * 0.4);
      d.mesh.scale.setScalar(0.5 + q * 1.4); d.mat.opacity = 0.42 * (1 - q) * smooth(0, 0.15, q);
    }
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = prog(f, a, b), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of [...this.A, ...this.F]) ac.mesh.visible = false;
    for (const d of this.puffs) d.mesh.visible = false;
    for (const l of this.leaves) l.visible = false;
    this.na = 0; this.nf = 0; this.nl = 0; this.np = 0; this.cInf = 7; this.port = false;
    // stream state: Muramasa's blade from SET_M, Masamune's from LOWER_S (both gone in the ending)
    const setM = clamp01((f - (SET_M - 18)) / 18), setS = clamp01((f - (LOWER_S - 20)) / 20);
    const bladesOn = id !== "end" && id !== "twist" && id !== "valley" && id !== "pair";
    this.bladeM.visible = bladesOn && f >= SET_M - 18; this.bladeS.visible = bladesOn && f >= LOWER_S - 20;
    this.bladeM.position.y = TIP_Y + 0.55 * (1 - EASE.out(setM)); this.bladeS.position.y = TIP_Y + 0.55 * (1 - EASE.inOut(setS));
    this.hutS.visible = true; this.hutSRuin.visible = false; this.hutM.visible = true;
    this.southTrees.forEach((m) => (m.visible = id !== "valley")); this.eastTrees.forEach((m) => (m.visible = id !== "twist"));
    let particles: { kind: "momiji" | "snow" | "dust" | null; center?: THREE.Vector3; density?: number } = { kind: null };
    let underK = 0;                                                         // light shafts
    let v: View;
    const OBS: [number, number, number, number][] = [];
    if (this.bladeM.visible) OBS.push([BM.x, BM.z, 0.03, 1]);
    if (this.bladeS.visible) OBS.push([BS.x, BS.z, 0.03, 0.6]);
    OBS.push([STONE_M.x, STONE_M.z, 0.5, 0.6], [STONE_S.x, STONE_S.z, 0.5, 0.6]);
    const lit = (gain = 1, sky: SkyPreset = "fair", c = add(STREAM, 0, 0, 0), r = 14) => this.setLight("day", sky, scene, c, SUN, r, gain);
    const smiths = (vv: View, o: { mPose?: Partial<Pose>; sPose?: Partial<Pose>; sLook?: string; mHead?: V2; sHead?: V2 } = {}) => {
      this.person("muramasa", add(STREAM, STONE_M.x - 0.15, STONE_M.y, STONE_M.z), vv, t, { heading: o.mHead ?? [-0.45, 1], seed: 1, pose: o.mPose });
      this.person(o.sLook ?? "masamune", add(STREAM, STONE_S.x - 0.15, STONE_S.y, STONE_S.z), vv, t, { heading: o.sHead ?? [-0.45, -1], seed: 2, pose: o.sPose });
    };
    const SEAT = add(STREAM, MONK.x - 0.31, MONK_TOP - 0.42, MONK.z - 0.52);
    const monkSit = (vv: View, pose: Partial<Pose> = {}) => this.person("monk", SEAT, vv, t, { heading: [-0.6, -1], seed: 3, pose: { sit: true, ...pose } });
    // fish that live in the pool (swim slow loops; heading upstream mostly, holding against the current)
    const poolFish = (vv: View, skip: number[] = []) => {
      const F: [number, number, number, number][] = [[1.6, 0.4, -0.42, 0.9], [-2.2, -0.6, -0.7, 1.4], [3.4, 1.9, -0.55, 1.1], [-0.8, 2.1, -0.35, 0.7], [2.6, -2.0, -0.6, 1.2]];
      F.forEach(([x, z, y, r], i) => {
        if (skip.includes(i)) return;
        const ph = t * 0.22 * (i % 2 ? 1 : -1) + i, px = x + Math.cos(ph) * r * 0.6, pz = z + Math.sin(ph) * r * 0.25;
        const hx = -Math.sin(ph) * (i % 2 ? 1 : -1), hz = Math.cos(ph) * 0.4 * (i % 2 ? 1 : -1);
        this.fish(add(STREAM, px, y + 0.03 * Math.sin(t * 2 + i), pz), vv, [hx - 0.6, hz], t * 0.5 + i);
      });
    };

    switch (id) {
      case "hook": {                                                          // over-under: Muramasa's blade near, Masamune's far, the fish below
        const base = view(add(STREAM, -0.4, WY + 0.02, -3.0), add(STREAM, 0.0, WY + 0.06, 1.0), 46);
        v = push(base, u, 0.55, EASE.out);
        this.port = true; lit(1, "fair");
        this.bladeM.visible = true; this.bladeS.visible = true; this.bladeM.position.y = TIP_Y; this.bladeS.position.y = TIP_Y;
        const fishT = W[0][6] - 6;                                           // "fish": it turns toward the lens
        const fp = add(STREAM, 0.15 - 0.1 * Math.sin(t * 0.9), -0.34, 1.55);
        const turn = f >= fishT ? [-0.25, -1] as V2 : [-1, 0.05] as V2;
        this.fish(fp, v, turn, t * 0.6);
        this.fish(add(STREAM, -1.6 + 0.2 * Math.sin(t * 0.5), -0.6, 2.4), v, [-1, 0.1], t * 0.4 + 3);
        this.leafLane(t, BM.x, BM.z, [1.6, 3.4], "cut", 1);
        particles = { kind: "momiji", center: add(STREAM, 0, 1.6, -0.5), density: 0.3 };
        break;
      }
      case "valley": {                                                        // the valley: the stream, two forges, the monk's rock
        const ang = (8 + 14 * EASE.inOut(u)) * Math.PI / 180;
        v = isoView(add(STREAM, 0, 0.4, -4.5), 21, [Math.sin(ang), 0.95, Math.cos(ang)]);
        lit(1, "fair", add(STREAM, 0, 0, -5), 22);
        const wS = travel([[-3.2, -4.6], [-0.75, -4.4]], tl, { speed: 0.55 }), wM = travel([[3.4, -4.4], [0.75, -4.35]], tl, { speed: 0.5 });
        this.person("masamune", add(STREAM, wS.pos.x, H(wS.pos.x, wS.pos.z), wS.pos.z), v, t, { heading: wS.moving ? wS.heading : [1, 0], seed: 2, idle: !wS.moving, pose: travelPose(wS) });
        this.person("muramasa", add(STREAM, wM.pos.x, H(wM.pos.x, wM.pos.z), wM.pos.z), v, t, { heading: wM.moving ? wM.heading : [-1, 0], seed: 1, idle: !wM.moving, pose: travelPose(wM) });
        monkSit(v);
        this.person("appr1", add(STREAM, HUT_S.x + 1.2, H(HUT_S.x + 1.2, HUT_S.z + 3), HUT_S.z + 3), v, t, { heading: [0.3, 1], seed: 9 });
        this.smoke(add(STREAM, HUT_S.x, H(HUT_S.x, HUT_S.z) + 4.6, HUT_S.z), t, 6, 1); this.smoke(add(STREAM, HUT_M.x, H(HUT_M.x, HUT_M.z) + 4.6, HUT_M.z), t, 6, 2);
        poolFish(v);
        this.leafLane(t, BM.x, BM.z - 0.3, [t + 3, t + 8], "slide", 20);
        particles = { kind: "momiji", center: add(STREAM, 0.5, 2, -5), density: 0.6 };
        break;
      }
      case "pair": {                                                          // the two smiths face each other on the bank
        const c = add(STREAM, 0, H(0, -4.35), -4.35);
        v = orbit({ center: c, r: 7.4, h: 1.25, a0: -14, a1: 8, u, lookY: 1.05, fov: 40 });
        lit(1, "fair", c, 14);
        const jab = W[1][13] - 4;                                            // "argued": Muramasa jabs a finger
        this.person("masamune", add(c, -0.75, 0, 0), v, t, { heading: [1, 0.1], seed: 2, pose: keyed([{ t: 0, nod: 0 }, { t: (jab + 10) / FPS, nod: 1 }, { t: (jab + 20) / FPS, nod: 0 }], t) });
        this.person("muramasa", add(c, 0.75, 0, 0.05), v, t, { heading: [-1, 0.1], seed: 1, pose: keyed([{ t: 0, expr: "angry", arm: "down" }, { t: (jab - 4) / FPS, arm: "mid" }, { t: jab / FPS, arm: "point" }, { t: (jab + 26) / FPS, arm: "mid" }, { t: (jab + 32) / FPS, arm: "down" }], t) });
        particles = { kind: "momiji", center: add(c, 0, 1.5, 2), density: 0.4 };
        break;
      }
      case "crane": {                                                         // from the maples down to the stream: Muramasa sets his blade
        const base = view(add(STREAM, 2.0, 5.4, 9.0), add(STREAM, 0.3, 0.1, -0.4), 42);
        v = crane(base, u, -3.0, 0.45, EASE.inOut);
        lit(1, "fair", STREAM, 12);
        const tSet = SET_M / FPS;
        smiths(v, { mPose: { arm: t < tSet + 0.3 ? "hold" : "down", crouch: t < tSet - 0.4 ? 1 : t < tSet + 0.3 ? 2 : 1 }, sLook: "masaSword", sPose: { arm: "hold", crouch: 1 } });
        monkSit(v); poolFish(v);
        particles = { kind: "momiji", center: add(STREAM, 0.5, 1.8, 0), density: 0.6 };
        break;
      }
      case "cut": {                                                           // water level, side-on: leaves meet Muramasa's blade and split
        const base = view(add(STREAM, 0.95, WY + 0.17, 0.55), add(STREAM, 0.05, WY + 0.08, BM.z), 40);
        v = truck(base, u, 0.35, EASE.inOut);
        lit(1, "fair", BM, 8); this.cInf = 9;
        this.leafLane(t, BM.x, BM.z, HITS.map((h) => h / FPS), "cut", 3);
        this.person("muramasa", add(STREAM, -2.2, H(-2.2, -6.4), -6.4), v, t, { heading: [0.3, 1], seed: 1, pose: { expr: "smug" } });
        poolFish(v, [1]);
        break;
      }
      case "fishM": {                                                         // UNDER the water: a fish swims up toward Muramasa's blade
        const base = view(add(STREAM, 1.9, -0.72, 1.6), add(STREAM, 0.05, -0.3, BM.z), 44);
        v = push(base, u, 0.5, EASE.linear);
        lit(1, "fair", BM, 10); this.cInf = 5; underK = 1;
        const tc = FISH_CLOSE / FPS, x = 0.32 + 0.42 * (tc - t);              // ~0.3 m short of the blade at the cut
        this.fish(add(STREAM, x, -0.3 + 0.02 * Math.sin(t * 3), BM.z + 0.02), v, [-1, 0], x);
        this.fish(add(STREAM, 3.4 + 0.3 * Math.sin(t * 0.4), -0.85, -0.2), v, [-1, 0.2], t * 0.4);
        this.leafLane(t, BM.x, BM.z, [tc - 1.2, tc + 1.4], "cut", 9);
        break;
      }
      case "monk1": {                                                         // the gap: the monk closes his eyes, a slow bow of the head
        const M = add(STREAM, MONK.x, MONK_TOP, MONK.z);
        const base = view(add(M, -6.0, 0.7, -1.4), add(M, 0, 0.62, 0), 38);
        v = creep(base, u, 0.06);
        lit(1, "fair", M, 10);
        monkSit(v, keyed([{ t: 0, blink: 0, nod: 0 }, { t: (a + 8) / FPS, blink: 1 }, { t: (a + 18) / FPS, blink: 1, nod: 1 }], t));
        particles = { kind: "momiji", center: add(M, -1, 1.5, -1), density: 0.4 };
        break;
      }
      case "lower": {                                                         // Masamune kneels on his stone and lowers his blade
        const base = view(add(STREAM, 3.3, 1.05, -2.7), add(STREAM, 0.25, 0.3, 1.85), 40);
        v = push(base, u, 0.9, EASE.out);
        lit(1, "fair", BS, 10);
        this.person("masamune", add(STREAM, STONE_S.x - 0.15, STONE_S.y, STONE_S.z), v, t, { heading: [-0.45, -1], seed: 2, pose: { crouch: 2, arm: f < LOWER_S + 6 ? "hold" : "down" } });
        this.leafLane(t, BM.x, BM.z, [a / FPS + 0.5, a / FPS + 2.3], "cut", 30);
        poolFish(v);
        break;
      }
      case "under": {                                                         // the hero shot: under the water round Masamune's blade
        const c = add(STREAM, BS.x, -0.95, BS.z);
        v = orbit({ center: c, r: 2.5, r1: 2.3, h: 0.05, h1: 0.15, a0: 116, a1: 76, u, look: add(c, 0, 1.1, 0), fov: 46 });
        lit(1, "fair", BS, 10); this.cInf = 5; underK = 1;
        // leaves above slide around the blade; two fish glide round it and on past
        const t0 = a / FPS;
        this.leafLane(t, BS.x, BS.z, [t0 + 0.6, t0 + 1.9, t0 + 3.3, t0 + 4.6], "slide", 40);
        for (let i = 0; i < 2; i++) {                                         // they cross just behind the blade and curve round it
          const q = t - t0 - 0.7 - i * 2.2, dir = i ? -1 : 1, z = BS.z - dir * 1.6 + dir * 0.55 * q;
          const g = Math.exp(-Math.pow((z - BS.z) / 0.35, 2)), x = -0.55 - 0.3 * g, dxdz = 0.3 * 2 * ((z - BS.z) / 0.1225) * g;
          this.fish(add(STREAM, x - i * 0.4, -0.3 - i * 0.12, z), v, [dir * dxdz, dir], q * 0.55);
        }
        this.fish(add(STREAM, -2.5 + 0.2 * Math.sin(t * 0.3), -0.9, 2.2), v, [-1, 0], t * 0.3 + 2);
        break;
      }
      case "laugh": {                                                         // Muramasa laughs and points; whip to Masamune, who just waits
        const vM = view(add(STREAM, 5.7, 1.35, 0.15), add(STREAM, STONE_M.x - 0.15, 1.0, STONE_M.z), 38);
        const vS = view(add(STREAM, 5.7, 1.35, 0.15), add(STREAM, STONE_S.x - 0.15, 0.95, STONE_S.z), 38);
        const wu = prog(f, WHIP, WHIP + 8);
        v = wu <= 0 ? creep(vM, prog(f, a, WHIP), 0.04) : wu < 1 ? whip(creep(vM, 1, 0.04), vS, wu) : creep(vS, prog(f, WHIP + 8, b), 0.05);
        this.cInf = 7 + 30 * whipBlur(wu);
        lit(1, "fair", STREAM, 10);
        const L0 = W[7][1] - 3;
        smiths(v, {
          mHead: [0.6, 0.6], mPose: keyed([{ t: 0, expr: "smug" }, { t: L0 / FPS, expr: "happy", crouch: 1 }, { t: (L0 + 6) / FPS, crouch: 0 }, { t: (L0 + 12) / FPS, crouch: 1 }, { t: (L0 + 18) / FPS, crouch: 0, arm: "point" }], t),
          sHead: [0.5, -0.4], sPose: { expr: "neutral" },
        });
        break;
      }
      case "monk": {                                                          // rack focus: the smiths (soft, near) -> the monk, who stands
        const M = add(STREAM, MONK.x, MONK_TOP, MONK.z);
        const base = view(add(STREAM, -4.6, H(-4.6, -8.0) + 1.3, -8.0), add(M, 0, 0.75, 0), 36);
        v = creep(base, u, 0.05);
        v.focus = rack(base.pos.distanceTo(STONE_M), base.pos.distanceTo(M), prog(f, a + 6, a + 30));
        this.cInf = 11;
        lit(1, "fair", STREAM, 14);
        smiths(v, { mHead: [0.4, 1], sHead: [0.6, 0.6] });
        const tr = RISE / FPS;
        if (t < tr) monkSit(v); else this.person("monk", M, v, t, { heading: [-0.6, -1], seed: 3, pose: keyed([{ t: tr, crouch: 2 }, { t: tr + 0.2, crouch: -1 }, { t: tr + 0.45, crouch: 0, arm: "mid" }], t) });
        break;
      }
      case "bladeM": {                                                        // grave: Muramasa's blade, the light dips, halves slide past
        const base = view(add(STREAM, 1.25, WY + 0.32, -0.1), add(STREAM, BM.x, WY + 0.22, BM.z), 40);
        v = push(base, u, 0.35, EASE.linear);
        const dip = smooth(0, 0.25, u) * (1 - smooth(0.85, 1, u) * 0.3);
        this.setLight("dim", "partly", scene, BM, SUN, 8, 1 - 0.22 * dip); this.cInf = 9;
        this.leafLane(t, BM.x, BM.z, BLADE_HITS.map((h) => h / FPS), "cut", 50);
        break;
      }
      case "bladeS": {                                                        // warm: Masamune's blade; a leaf touches, turns, slides on whole
        const base = view(add(STREAM, 1.75, WY + 0.3, 0.55), add(STREAM, BS.x, WY + 0.2, BS.z), 40);
        v = push(base, u, -0.4, EASE.inOut);
        this.setLight("day", "fair", scene, BS, SUN, 8, 1.04); this.cInf = 9;
        this.leafLane(t, BS.x, BS.z, [a / FPS + 1.0, a / FPS + 2.6], "slide", 60);
        break;
      }
      case "bonsai": {                                                        // the analogy: one snip, the rest left alone
        v = isoView(add(VERANDA, 0.3 - 0.25 * EASE.inOut(u), 0.75, -0.6), 4.2 - 0.3 * EASE.inOut(u), [0.6, 0.62, 1]);
        this.setLight("day", "fair", scene, VERANDA, SUN, 8);
        const tS = SNIP / FPS, fall = clamp01((t - tS) / 0.55);
        this.twig.position.set(VERANDA.x + 0.95 + 0.12 * fall, 0.54 + 0.42 * (1 - fall * fall) + 0.02, VERANDA.z - 0.55 + 0.1 * fall); this.twig.rotation.z = -1.4 * fall;
        this.person("gardener", add(VERANDA, -0.05, 0.54, -0.55), v, t, { heading: [1, 0.05], seed: 7, pose: { sit: true, arm: Math.abs(t - tS) < 0.35 ? "point" : t < tS ? "mid" : "down", expr: t > tS + 0.4 ? "happy" : "neutral" } });
        break;
      }
      case "curse": {                                                         // centuries later: the sword on its stand, whispered about
        const S = add(ROOM, 0, 0.62, -2.1);
        v = dutch(push(view(add(ROOM, 2.0, 1.25, 5.0), S, 32), u, 1.1, EASE.linear), 6);
        const flick = 1 + 0.06 * Math.sin(t * 13) * Math.sin(t * 7.3);
        this.setLight("night", null, scene, ROOM, LAMP, 6, 0.72 * flick); this.cInf = 8;
        const w1 = travel([[2.4, -0.7], [0.72, -1.05]], tl, { t0: 0.0, speed: 0.8 });
        const back = w1.arrived && tl - w1.tArrive > 1.1;
        const w2 = travel([[0.72, -1.05], [1.2, -0.7]], back ? tl - w1.tArrive - 1.1 : 0, { speed: 0.6 });
        const p = back ? w2.pos : w1.pos;
        this.person("retainer", add(ROOM, p.x, 0.09, p.z), v, t, { heading: back ? [-1, -0.6] : w1.moving ? w1.heading : [-1, -0.6], seed: 8, idle: false, pose: back ? { ...travelPose(w2), expr: "shock" } : { ...travelPose(w1), gaze: w1.arrived ? -1 : 0 } });
        break;
      }
      case "twist": {                                                         // time-lapse over the valley: Masamune's forge falls to ruin, Muramasa's appears
        const tgt = add(STREAM, 0.5, H(0.5, -12.8), -12.8);
        v = isoView(tgt, 22 - 1.5 * EASE.inOut(u), [1, 0.9, 0.1]);
        const s1 = SWAP1, s2 = SWAP2, snow = f > s1 - 30 && f < s2 + 30;
        const winter = f > s1 - 20 && f < s2 + 10;
        this.setLight(winter ? "winter" : "day", winter ? "overcast" : "fair", scene, tgt, SUN, 22);
        this.hutS.visible = f < s1; this.hutSRuin.visible = f >= s1; this.hutM.visible = f >= s2;
        if (f < s1) { this.smoke(add(STREAM, HUT_S.x, H(HUT_S.x, HUT_S.z) + 4.6, HUT_S.z), t, 6, 1); this.person("masamune", add(STREAM, HUT_S.x + 1.0, H(HUT_S.x + 1, HUT_S.z + 3.2), HUT_S.z + 3.2), v, t, { heading: [0.6, 1], seed: 2 }); }
        if (f >= s2) { this.smoke(add(STREAM, HUT_M.x, H(HUT_M.x, HUT_M.z) + 4.6, HUT_M.z), t, 6, 2); this.person("muramasa", add(STREAM, HUT_M.x - 1.0, H(HUT_M.x - 1, HUT_M.z + 3.3), HUT_M.z + 3.3), v, t, { heading: [-0.4, 1], seed: 1 }); }
        particles = snow ? { kind: "snow", center: tgt.clone().add(v3(0, 4, 0)), density: 1.4 } : { kind: "momiji", center: tgt.clone().add(v3(0, 4, 0)), density: 0.8 };
        break;
      }
      default: {                                                              // the ending: the empty stream, over-under, then rising out into the gold valley
        const pts: [number, number, number][] = [[-0.4, WY + 0.02, -2.8], [-0.9, WY + 0.02, -3.6], [-1.6, 0.9, -5.2], [-2.6, 2.6, -7.6]];
        const looks: [number, number, number][] = [[0.3, 0.0, 1.4], [0.3, 0.05, 1.4], [0.8, 0.4, 2.5], [1.5, 1.2, 6.5]];
        const r0 = W[14][6] - 4, uu = prog(f, r0, b), base = view(v3(...pts[0]), v3(...looks[0]), 46), held = creep(base, prog(f, a, r0), 0.08);
        const p0 = held.pos, l0 = held.look;
        v = uu <= 0 ? held : path({ pts: [[p0.x, p0.y, p0.z], ...pts.slice(1)], look: [[l0.x, l0.y, l0.z], ...looks.slice(1)], u: uu, fov: 46, fov1: 42, ease: EASE.inOut });
        this.port = v.pos.y < WY + 0.08;
        this.setLight("late", "fair", scene, STREAM, SUN_LATE, 16);
        const tE = a / FPS;
        this.fish(add(STREAM, 2.2 - 0.55 * (t - tE), -0.32, BS.z - 0.6 + 0.1 * Math.sin(t)), v, [-1, 0.05], t * 0.55);
        this.leafLane(t, BS.x, BS.z - 1.1, [tE + 2.6], "slide", 70);
        poolFish(v, [0]);
        particles = { kind: "momiji", center: add(STREAM, 0, 1.8, 0), density: 0.5 };
      }
    }
    const isIso = v.fov === ISO_FOV;
    const under = v.pos.y < WY && v.pos.x < 300;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : under || this.port ? 0.03 : 0.08;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    if (under && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near = 400; fg.far = 900; }
    applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    // water: absorption + surface + shafts (only the STREAM set has water; the box keeps it there)
    setWater({ y: WY, min: [-64, -8.5], max: [64, 8.5], col: "#1f5652", abs: [0.48, 0.17, 0.15], caust: 0.42, steps: 12 }, t);
    this.surf.update({ top: this.Lcur.top, hor: this.Lcur.hor, sunDir: this.sunDir, flow: [FLOW, 0], t, port: this.port, deep: "#2e6660" });
    this.surf.setObstacles(OBS.slice(0, 4));
    this.shafts.update(cam, WY, 1.4, this.sunDir, t, underK);
    this.meniscus.visible = this.port;
    if (this.port) {
      const fwd = cam.getWorldDirection(new THREE.Vector3()); fwd.y = 0; fwd.normalize();
      this.meniscus.position.copy(cam.position).addScaledVector(fwd, 3); this.meniscus.position.y = WY - 0.012;
      this.meniscus.quaternion.copy(cam.quaternion); this.meniscus.scale.set(8, 0.03, 1);
    }
    this.weather.update(f, cam, under ? null : this.skyP, { sunDir: this.sunDir, hor: untone(this.Lcur.hor), seed: k + 1 });
    this.parts.update(f, cam, under ? null : particles.kind, { center: particles.center, density: particles.density ?? 1 });
    for (const ac of [...this.A, ...this.F]) if (ac.mesh.visible) {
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

export const BladesShort: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.08, far: 3000 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
