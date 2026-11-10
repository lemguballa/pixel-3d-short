// "The Man Who Survived Both Atomic Bombs" - pixel-3d-short, first full-length short (1080x1920).
// One world, several sets placed far apart (fog hides them from each other): HIRO (town, shipyard, shelter), RAIL
// (countryside track into NAGA, the Nagasaki harbour city), OFFICE (interior), DIAG (the straight-line explanation),
// HOME (his later years). Shots are anchored to words (timing.ts, generated from the voice) and cut 2 frames before
// their word. Cameras: eye-level for everything about him, isometric for space and process (skill rule).
// Tone rules: no gore, no bodies, no injured people shown; the bombs are a white flash, haze and a distant cloud.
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
import { SPR_W, SPR_H, PX_M, charFrame, spriteTex, puffTex, hash, stepFrame, blinkAt, Look, Pose } from "./sprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX, AO_INTERIOR, loadVox } from "./voxel";
import { isoView, ISO_FOV, View } from "./cams";
import { room, sofa, bookshelf, lamp } from "./interior";
import { jhouse, warehouse, fence, stoneLantern, officeBlock, shipHull, gantryCrane, trackSegment, locomotive, carriage, officeDesk, chair, fileCabinet, tatami, shoji, certificate, paperCrane, mushroomCloud, hanko, inkPad, glassesProp } from "./japan";
import { W, LE, TOTAL } from "./timing";

export const YAMAGUCHI_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "hiro" | "stamp" | "sky" | "down" | "shelter" | "trainIso" | "arrive" | "office" | "boss" | "white" | "again"
  | "diagram" | "underdesk" | "wide" | "doorway" | "decades" | "speaks" | "cert" | "chair" | "cranes";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["hiro", at(1)], ["stamp", at(2)], ["sky", at(3)], ["down", at(4)], ["shelter", at(5)], ["trainIso", at(5, 7)],
  ["arrive", at(6)], ["office", at(7)], ["boss", at(8)], ["white", at(9)], ["again", at(10)], ["diagram", at(11)],
  ["underdesk", at(11, 21)], ["wide", at(12)], ["doorway", at(12, 7)], ["decades", at(13)], ["speaks", at(14)], ["cert", at(14, 7)],
  ["chair", at(15)], ["cranes", at(16)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
const FLASH1 = W[3][10] - 1, FLASH2 = W[9][7] - 1;                         // "flash", "white"
export const SHOT_LIST = SHOTS;

// ------------------------------------------------------------------ helpers
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * u * (u * (u * 6 - 15) + 10); };
const lin = (f: number, a: number, b: number) => Math.min(1, Math.max(0, (f - a) / (b - a)));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
const eye = (pos: THREE.Vector3, look: THREE.Vector3, fov = 44, focus?: number): View => ({ pos, look, fov, focus: focus ?? pos.distanceTo(look) });

// set origins
const HIRO = v3(0, 0, 0), RAIL_Z = 0, NAGA = v3(1100, 0, 0), OFFICE = v3(3000, 0, 0), DIAG = v3(5000, 0, 0), HOME = v3(7000, 0, 0);
const TRACK_X0 = 300, TRACK_X1 = 1160;

// the train: x of the locomotive front over time (hook: rolling; trainIso: leaving; arrive: slowing into Nagasaki)
const trainX = (f: number) => {
  const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), t = (f - a) / FPS;
  if (id === "hook") return 420 + t * 11;
  if (id === "trainIso") return 520 + t * 12;
  if (id === "arrive") { const u = lin(f, a, b); return 1030 + 80 * (1 - (1 - u) * (1 - u)); }
  return 500;
};

// ------------------------------------------------------------------ cast
const YAMA: Look = { skin: "skin", hair: "hairBk", hairStyle: "short", top: "white", bottom: "slate", shoes: "dwood" };
const YAMA_B: Look = { ...YAMA, bandage: true };
const COL1: Look = { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "grey", bottom: "slate", shoes: "ink", hat: { kind: "cap", ramp: "stone" } };
const COL2: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "white", bottom: "grey", shoes: "ink" };
const BOSS: Look = { skin: "skin", hair: "grey", hairStyle: "short", top: "slate", bottom: "slate", shoes: "ink", tie: "red", glasses: true };
const CLERK: Look = { skin: "skin2", hair: "hairBk", hairStyle: "bun", top: "white", bottom: "grey", shoes: "ink", dress: true };
const OLD: Look = { skin: "skin", hair: "white", hairStyle: "short", top: "ochre", bottom: "wood", shoes: "dwood", glasses: true };

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; key: string };
const makeActor = (key: string, root: THREE.Object3D): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), mat);
  mesh.geometry.translate(0, (SPR_H * PX_M) / 2, 0); mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false;
  root.add(mesh);
  return { mesh, mat, dmat, key };
};
const pose = (a: Actor, look: Look, p: Pose, pos: THREE.Vector3, cam: THREE.Camera, roll = 0) => {
  const tex = charFrame(a.key, look, p);
  a.mat.map = tex; a.dmat.map = tex; a.mesh.visible = true;
  a.mesh.position.copy(pos);
  a.mesh.rotation.set(0, Math.atan2(cam.position.x - pos.x, cam.position.z - pos.z), 0);
  a.mesh.userData.roll = roll;
};

// ------------------------------------------------------------------ light presets
type Light = { lit: [number, number, number]; shade: [number, number, number]; lift: [number, number, number]; top: string; hor: string; fog: [string, number, number]; sun: number };
const LIGHTS: Record<string, Light> = {
  day: { lit: [1.6, 1.44, 1.2], shade: [0.46, 0.42, 0.56], lift: [0.05, 0.04, 0.06], top: "#5d9ad6", hor: "#f0dcb4", fog: ["#f0dcb4", 60, 420], sun: 2.6 },
  doom: { lit: [0.9, 0.62, 0.44], shade: [0.28, 0.2, 0.22], lift: [0.04, 0.025, 0.02], top: "#3e3230", hor: "#a8744a", fog: ["#8a6446", 18, 160], sun: 1.6 },
  dusk: { lit: [1.25, 0.9, 0.66], shade: [0.3, 0.27, 0.4], lift: [0.04, 0.03, 0.05], top: "#36456a", hor: "#e0965e", fog: ["#c98a62", 30, 260], sun: 1.8 },
  interior: { lit: [1.42, 1.3, 1.12], shade: [0.36, 0.31, 0.3], lift: [0.04, 0.035, 0.035], top: "#3a302c", hor: "#3a302c", fog: ["#3a302c", 200, 900], sun: 2.2 },
  evening: { lit: [1.5, 1.2, 0.9], shade: [0.34, 0.28, 0.3], lift: [0.04, 0.03, 0.03], top: "#2c2a36", hor: "#2c2a36", fog: ["#2c2a36", 200, 900], sun: 2.0 },
  diagram: { lit: [1.5, 1.44, 1.32], shade: [0.5, 0.46, 0.5], lift: [0.04, 0.04, 0.04], top: "#e6d6b8", hor: "#e6d6b8", fog: ["#e6d6b8", 200, 900], sun: 2.4 },
};

// ------------------------------------------------------------------ the world
const MODELS = ["tiny-town/pine", "tiny-farm/pine_tall", "tiny-farm/bush"];
const SUN_DIR = v3(-0.45, 0.8, 0.55).normalize();

class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  imat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial;
  train = new THREE.Group();
  clouds: THREE.Group[] = [];
  plane = new THREE.Group();
  chutes: THREE.Mesh[] = [];
  beams: THREE.InstancedMesh; laneB = new THREE.Group();
  shojiLit: THREE.Group; homeWinGlow: THREE.Mesh; officeGlow: THREE.Mesh;
  dust: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; seed: number }[] = [];
  A: Record<string, Actor> = {};
  private M = new THREE.Matrix4();

  constructor(models: Record<string, VoxelGrid>) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); sky.renderOrder = -10; sky.frustumCulled = false;
    sky.onBeforeRender = (_r, _s, cam) => sky.position.copy(cam.position); R.add(sky);

    const place = (g: VoxelGrid, x: number, y: number, z: number, ry = 0, s = 1, mat = this.vmat, seed = 3) => {
      const o = g.object(mat, seed); o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o;
    };
    const tile = (key: string, cols: string[], noise: (x: number, y: number) => number) => spriteTex(key, 16, 16, (p) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
    }, true);
    const groundPlane = (w: number, d: number, x: number, z: number, tex: THREE.Texture, rep = 16 * VOX * 2) => {
      const t = tex.clone(); t.repeat.set(w / rep, d / rep); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t })));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); m.receiveShadow = true; R.add(m); return m;
    };
    const S = RAMPS.sand, G = RAMPS.grass, Wt = RAMPS.water;
    const dirt = tile("t|dirt", [S[1], S[2], S[2], S[3]], (x, y) => 0.15 + 0.7 * hash(x * 0.7 + 1, y * 0.37));
    const grassT = tile("t|grass", [G[1], G[2], G[2], G[2], G[3]], (x, y) => hash(x * 0.53 + 3, y * 0.71));
    const paddy = spriteTex("t|paddy3", 32, 32, (p) => {                 // 2 x 2 plots per tile: banks, rice rows, one flooded plot
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const px = x % 16, py = y % 16, plot = (x >> 4) + 2 * (y >> 4);
        const bank = px === 0 || py === 0;
        if (bank) { p.set(x, y, hash(x, y) < 0.5 ? RAMPS.wood[1] : RAMPS.wood[2]); continue; }
        if (plot === 3) { p.set(x, y, (px + py * 3) % 7 === 0 ? G[1] : hash(x * 0.7, y) < 0.15 ? Wt[3] : Wt[2]); continue; }   // flooded, young rice
        p.set(x, y, py % 3 === 0 ? G[1] : hash(x * 0.37 + plot, y * 0.61) < 0.12 ? G[1] : G[2]);                             // rice rows
      }
    }, true);                                                             // large areas: ramp steps 1-2 only
    const waterT = tile("t|water", [Wt[2], Wt[2], Wt[2], Wt[3]], (x, y) => hash(x * 0.9 + 5, y * 0.2 + Math.floor(x / 4)));

    // ---------------- HIRO: town along a main street (z), river + shipyard to the south (-z)
    // ground in layers, each a little above the last (never one big plane over another set's surface)
    const earth = tile("t|earth", [RAMPS.wood[1], RAMPS.sand[1], RAMPS.wood[2], RAMPS.sand[1]], (x, y) => hash(x * 0.61 + 2, y * 0.43));
    const gravel = tile("t|gravel", [RAMPS.stone[2], RAMPS.stone[3], RAMPS.sand[2], RAMPS.stone[3]], (x, y) => hash(x * 0.83 + 7, y * 0.29));
    const garden = tile("t|garden", [G[1], G[1], G[2], RAMPS.wood[1]], (x, y) => hash(x * 0.47 + 4, y * 0.77));
    const stoneT = tile("t|embank", [RAMPS.stone[1], RAMPS.stone[2], RAMPS.stone[3]], (x, y) => (y % 4 === 0 || (x + (y >> 2) * 3) % 6 === 0 ? 0 : 0.4 + 0.6 * hash(x, y)));
    groundPlane(240, 220, HIRO.x, HIRO.z + 10, earth);
    groundPlane(8.5, 130, HIRO.x, HIRO.z + 18, gravel).position.y = 0.04;                       // main street
    for (const cz of [-14, 16]) groundPlane(90, 5, HIRO.x, HIRO.z + cz, gravel).position.y = 0.03; // cross streets
    for (const [gx, gz, gw, gd] of [[-30, -2, 16, 22], [30, 6, 18, 20], [-31, 30, 14, 18], [33, 32, 12, 16], [-12, 40, 10, 8]] as const)
      groundPlane(gw, gd, HIRO.x + gx, HIRO.z + gz, garden).position.y = 0.02;
    groundPlane(240, 2.2, HIRO.x, HIRO.z - 39.6, stoneT).position.y = 0.05;                       // stone embankment
    groundPlane(240, 18, HIRO.x, HIRO.z - 49.8, waterT).position.y = 0.06;                         // the river (above the earth)
    const variants: Parameters<typeof jhouse>[1][] = [
      { w: 56, d: 46 }, { w: 64, d: 46, storeys: 2, shop: true }, { w: 48, d: 40, walls: "board", roof: "dwood" },
      { w: 60, d: 46, storeys: 2, roof: "stone" }, { w: 52, d: 44, hip: true, walls: "board" }, { w: 72, d: 46, shop: true, roof: "stone" },
      { w: 50, d: 42, roof: "dwood" }, { w: 66, d: 48, storeys: 2, walls: "board", roof: "slate" }, { w: 44, d: 40, hip: true, roof: "stone" },
      { w: 58, d: 46, storeys: 2, shop: true, roof: "dwood" },
    ];
    const houses = variants.map((o, k) => jhouse(k + 1, o));
    for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
      const g = houses[(i * 3 + (side > 0 ? 1 : 0)) % houses.length];
      const z = -30 + i * 7.0 + (hash(i, side) - 0.5) * 0.8, x = side * (4.6 + (g.d * VOX) / 2);
      if (Math.abs(z + 14) < 3.5 || Math.abs(z - 16) < 3.5) continue;                       // keep the cross streets open
      place(g, HIRO.x + x, 0, HIRO.z + z, side < 0 ? Math.PI / 2 : -Math.PI / 2, 1, this.vmat, 10 + i);
      if (hash(i, side + 5) < 0.75) place(houses[(i + 4) % houses.length], HIRO.x + side * 15.5, 0, HIRO.z + z + 1.5, side < 0 ? Math.PI / 2 : -Math.PI / 2, 1, this.vmat, 30 + i);
      if (hash(i, side + 9) < 0.5) place(houses[(i + 7) % houses.length], HIRO.x + side * 25, 0, HIRO.z + z - 1, hash(i, 3) < 0.5 ? 0 : Math.PI, 1, this.vmat, 50 + i);
    }
    for (let i = 0; i < 14; i++) {                                                               // garden pines
      const m = models[i % 2 ? "pine" : "pine_tall"]; if (!m) break;
      place(m, HIRO.x + (hash(i, 61) < 0.5 ? -1 : 1) * (28 + hash(i, 62) * 8), 0, HIRO.z - 8 + hash(i, 63) * 46, hash(i, 64) * 6, 0.8 + hash(i, 65) * 0.4, this.vmat, 90 + i);
    }
    const fz = fence(70, 11), lant = stoneLantern();
    for (const [x, z, r] of [[-11, -6, Math.PI / 2], [11, 24, -Math.PI / 2], [-20, 34, 0], [20, -22, 0]] as const) place(fz, HIRO.x + x, 0, HIRO.z + z, r, 1, this.vmat, 70);
    for (const [x, z] of [[-5.2, -15.5], [5.2, 14.6], [-5.2, 17.4]] as const) place(lant, HIRO.x + x, 0, HIRO.z + z, 0, 1, this.vmat, 71);
    place(shipHull(), HIRO.x + 28, 0, HIRO.z - 40, 0.12, 2, this.vmat, 5);
    place(gantryCrane(), HIRO.x + 20, 0, HIRO.z - 34, 0.12, 2, this.vmat, 6);
    place(warehouse(7, 150, 60), HIRO.x - 22, 0, HIRO.z - 34, 0, 1, this.vmat, 7);               // period dockside building
    place(warehouse(8, 110, 54), HIRO.x - 8, 0, HIRO.z - 33.5, 0, 1, this.vmat, 8);
    // the shelter: a grassy mound with a timber-framed dark mouth, at the town's north edge
    const mound = new VoxelGrid(90, 40, 60);
    for (let x = 0; x < 90; x++) for (let z = 0; z < 60; z++) {
      const h = Math.round(38 * Math.max(0, 1 - Math.hypot((x - 45) / 45, (z - 22) / 38) ** 2));
      for (let y = 0; y < h; y++) mound.set(x, y, z, y === h - 1 ? (hash(x, z) < 0.3 ? G[1] : G[2]) : RAMPS.wood[1]);
    }
    mound.box(37, 0, 30, 53, 22, 60, null); mound.box(37, 0, 26, 53, 22, 30, RAMPS.ink[0]);
    for (const x of [35, 36, 53, 54]) mound.box(x, 0, 52, x + 1, 24, 60, RAMPS.dwood[2]);
    mound.box(35, 22, 52, 55, 24, 60, RAMPS.dwood[2]);
    place(mound, HIRO.x - 6, 0, HIRO.z + 46, 0, 1, this.vmat, 8);
    // the bomber + two parachutes (S "sky")
    const b29 = new VoxelGrid(40, 6, 44);
    b29.box(0, 2, 19, 40, 5, 25, RAMPS.grey[4]); b29.box(14, 3, 0, 22, 4, 44, RAMPS.grey[3]); b29.box(0, 3, 14, 5, 4, 30, RAMPS.grey[3]); b29.box(0, 4, 21, 4, 6, 23, RAMPS.grey[3]);
    this.plane.add(b29.object(this.vmat, 2)); R.add(this.plane);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: spriteTex("chute", 8, 8, (p) => { p.ell(3.5, 2.5, 3.5, 2.5, RAMPS.white[3]); p.set(3, 6, RAMPS.ink[1]); p.set(4, 7, RAMPS.ink[1]); }), transparent: true, alphaTest: 0.5, fog: false }));
      m.visible = false; R.add(m); this.chutes.push(m);
    }

    // ---------------- RAIL: countryside, hills, the track into NAGA
    groundPlane(830, 260, 615, RAIL_Z, paddy, 11.5).position.y = -0.02;   // one 32 px tile = 2 x 2 plots of ~5.8 m
    const seg = trackSegment(140), segLen = 140 * VOX;
    for (let x = TRACK_X0; x < TRACK_X1 + 60; x += segLen) { const o = seg.object(this.vmat, 1); o.position.set(x + segLen / 2, 0, RAIL_Z); R.add(o); }
    const hill = (w: number, h: number, seed: number) => {
      const g = new VoxelGrid(w, h, w);
      for (let x = 0; x < w; x++) for (let z = 0; z < w; z++) {
        const r = Math.hypot(x - w / 2, z - w / 2) / (w / 2), hh = Math.round(h * Math.max(0, 1 - r * r) * (0.85 + 0.3 * hash(seed + x * 0.1, z * 0.1)));
        for (let y = Math.max(0, hh - 3); y < hh; y++) g.set(x, y, z, y === hh - 1 ? (hash(x + seed, z) < 0.25 ? G[1] : G[2]) : RAMPS.wood[1]);
      }
      return g;
    };
    const hills = [hill(60, 22, 1), hill(80, 30, 2), hill(50, 18, 3)];
    for (let i = 0; i < 46; i++) {
      const x = TRACK_X0 + hash(i, 1) * (TRACK_X1 - TRACK_X0 - 60), side = hash(i, 2) < 0.5 ? -1 : 1, z = RAIL_Z + side * (30 + hash(i, 3) * 70);
      place(hills[i % 3], x, -0.5, z, hash(i, 4) * 6, 8 * (0.7 + hash(i, 5) * 0.6), this.vmat, i);
    }
    for (let i = 0; i < 60; i++) {
      const x = TRACK_X0 + hash(i, 11) * (TRACK_X1 - TRACK_X0), z = RAIL_Z + (hash(i, 12) < 0.5 ? -1 : 1) * (6 + hash(i, 13) * 22);
      const m = models[i % 3 === 0 ? "bush" : i % 2 ? "pine" : "pine_tall"]; if (m) place(m, x, 0, z, hash(i, 14) * 6, 1, this.vmat, i);
    }
    // a far smoke column over the horizon behind the train (the hook)
    const smoke = mushroomCloud(9); const sm = smoke.object(new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), 9);
    sm.scale.setScalar(26); sm.position.set(250, -20, RAIL_Z - 900); R.add(sm); this.clouds.push(sm);
    // the train
    const loco = locomotive(), car = carriage(170);
    const lo = loco.object(this.vmat, 4); lo.position.set(-(150 * VOX) / 2, 0.27, 0); this.train.add(lo);
    for (let k = 0; k < 3; k++) { const c = car.object(this.vmat, 5 + k); c.position.set(-(150 * VOX) - 0.4 - (k + 0.5) * (170 * VOX + 0.4), 0.27, 0); this.train.add(c); }
    R.add(this.train);

    // ---------------- NAGA: harbour between hills, houses on the slope, the Mitsubishi office by the shore
    groundPlane(260, 140, NAGA.x + 60, NAGA.z - 50, grassT).position.y = 0.05;
    groundPlane(400, 300, NAGA.x + 120, NAGA.z + 160, waterT).position.y = -0.1;
    for (let i = 0; i < 9; i++) place(hills[i % 3], NAGA.x - 20 + i * 26, -1, NAGA.z - 90 - hash(i, 7) * 30, i, 14, this.vmat, 50 + i);
    for (let i = 0; i < 7; i++) place(hills[(i + 1) % 3], NAGA.x + 160 + hash(i, 8) * 40, -2, NAGA.z + 60 + i * 30, i, 12, this.vmat, 60 + i);
    for (let i = 0; i < 60; i++) {
      const x = NAGA.x - 40 + (i % 12) * 13 + hash(i, 21) * 4, z = NAGA.z - 14 - Math.floor(i / 12) * 11 - hash(i, 22) * 3;
      place(houses[i % 6], x, 0, z, (hash(i, 23) < 0.5 ? 0 : Math.PI), 1, this.vmat, 70 + i);
    }
    place(officeBlock(130, 70, 3), NAGA.x + 70, 0, NAGA.z - 6, 0, 1, this.vmat, 9);
    const nagaCloud = mushroomCloud(4).object(new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), 4);
    nagaCloud.scale.setScalar(30); nagaCloud.position.set(NAGA.x + 60, -40, NAGA.z - 560); nagaCloud.visible = false; R.add(nagaCloud); this.clouds.push(nagaCloud);   // inland
    const hiroCloud = mushroomCloud(2).object(new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), 2);
    const nearCloud = mushroomCloud(5).object(new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), 5);
    nearCloud.scale.setScalar(6.5); nearCloud.position.set(NAGA.x + 33, -4, NAGA.z - 86); nearCloud.visible = false; R.add(nearCloud); this.clouds.push(nearCloud);   // inland, behind the town (over land)
    hiroCloud.scale.setScalar(28); hiroCloud.position.set(HIRO.x + 20, -30, HIRO.z - 480); hiroCloud.visible = false; R.add(hiroCloud); this.clouds.push(hiroCloud);   // at the far end of the main street

    // ---------------- OFFICE (interior, cutaway room; the camera stays inside)
    const off = room({ w: 70, d: 50, h: 36, paper: RAMPS.stone, dots: RAMPS.stone, seed: 4 });
    off.box(14, 12, 0, 56, 30, 2, null);                                     // window band in the back wall
    for (let x = 14; x < 56; x++) for (let y = 12; y < 30; y++) if (x % 10 === 4 || y === 12 || y === 21 || y === 29) off.set(x, y, 1, RAMPS.mahog[2]);
    off.stamp(officeDesk(26, 14), 22, 2, 14);
    off.stamp(chair(9), 32, 2, 2);
    off.stamp(officeDesk(22, 12).rotated(1), 3, 2, 26);
    off.stamp(officeDesk(22, 12).rotated(3), 54, 2, 30);
    for (const x of [2, 10]) off.stamp(fileCabinet().rotated(1), 2, 2, x + 4);
    off.stamp(bookshelf(12, 18, 5, 2), 58, 2, 2);
    place(off, OFFICE.x, 0, OFFICE.z, 0, 1, this.imat, 4);
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(untone("#bcd6ea")), toneMapped: true, fog: false });
    this.officeGlow = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), glowMat);
    this.officeGlow.position.set(OFFICE.x, 1.9, OFFICE.z - (50 * VOX) / 2 - 0.6); R.add(this.officeGlow);

    // ---------------- DIAG: source on the left, lane A (open ground) and lane B (a room with a desk)
    const dg = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), twoTone(new THREE.MeshLambertMaterial({ color: RAMPS.cream[3] }))); dg.rotation.x = -Math.PI / 2; dg.position.set(DIAG.x, 0, DIAG.z); dg.receiveShadow = true; R.add(dg);
    const src = new VoxelGrid(9, 9, 9); for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) for (let z = 0; z < 9; z++) if (Math.hypot(x - 4, y - 4, z - 4) < 4.4) src.lamp(x, y, z, "#fff1c0");
    const so = src.object(this.vmat, 1); so.scale.setScalar(4); so.position.set(DIAG.x, 0.5, DIAG.z - 10); R.add(so);
    const shell = new VoxelGrid(40, 26, 40);
    shell.box(0, 0, 0, 40, 1, 40, RAMPS.wood[2]); shell.box(0, 1, 0, 3, 26, 40, RAMPS.stone[3]); shell.box(0, 1, 0, 40, 26, 3, RAMPS.stone[3]);
    shell.stamp(officeDesk(20, 12), 12, 1, 14);
    const sh = shell.object(this.vmat, 2); sh.position.set(DIAG.x + 2.5, 0, DIAG.z + 0.5); this.laneB.add(sh); R.add(this.laneB);
    this.beams = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.2, 2.6), toneMapped: false }), 80);
    this.beams.frustumCulled = false; R.add(this.beams);

    // ---------------- HOME (his later years): tatami room, lit shoji, table + certificate, empty chair, cranes on a sill
    const home = room({ w: 64, d: 48, h: 34, paper: RAMPS.cream, dots: RAMPS.cream, seed: 6 });
    home.stamp(tatami(60, 44), 2, 2, 2);
    home.box(40, 14, 0, 58, 28, 2, null);                                    // window hole (sky backdrop beyond)
    for (let x = 39; x < 59; x++) for (let z = 2; z < 12; z++) home.set(x, 13, z, z === 11 ? RAMPS.wood[2] : RAMPS.wood[3]);   // deep sill
    for (let y = 14; y < 28; y++) { home.set(39, y, 2, RAMPS.wood[2]); home.set(58, y, 2, RAMPS.wood[2]); }
    home.stamp(officeDesk(20, 12), 18, 3, 18);
    home.stamp(certificate(), 22, 12, 21);
    home.stamp(chair(9).rotated(3), 31, 3, 9);
    home.stamp(lamp(4), 32, 12, 18);   // back-right of the desk: clear of the old man (speaks/decades) and of the hanko insert
    home.stamp(sofa(16, RAMPS.wood), 4, 3, 32);
    
    place(home, HOME.x, 0, HOME.z, 0, 1, this.imat, 6);
    const hk = place(hanko(), HOME.x + 0.22, 12 * VOX + 0.023, HOME.z + 0.24, 0, 0.055, this.imat, 5); hk.rotation.set(0, 0.35, Math.PI / 2);   // lying on its side
    place(inkPad(), HOME.x + 0.31, 12 * VOX, HOME.z + 0.15, 0.2, 0.055, this.imat, 6);
    place(glassesProp(), HOME.x + 0.13, 12 * VOX, HOME.z + 0.33, -0.5, 0.05, this.imat, 7);
    const sillY = 14 * VOX, sillZ = HOME.z - (48 * VOX) / 2 + 5 * VOX;
    place(paperCrane(), HOME.x + 1.33, sillY, sillZ, 0.5, 0.28, this.imat, 3);
    place(paperCrane(RAMPS.plush), HOME.x + 1.58, sillY, sillZ + 0.06, -0.4, 0.28, this.imat, 4);
    const shj = shoji(22, 20, true).object(this.imat, 1); shj.position.set(HOME.x - 1.6, 2 * VOX + 0.45, HOME.z - (48 * VOX) / 2 + 2 * VOX); R.add(shj); this.shojiLit = shj;
    this.homeWinGlow = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.ShaderMaterial({
      fog: false, uniforms: { a: { value: untone("#2c3a6a") }, b: { value: untone("#f0a060") } },
      vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 a; uniform vec3 b; varying vec2 vU; void main(){ gl_FragColor = vec4(mix(b, a, pow(vU.y, 0.8)), 1.0); }",
    }));
    this.homeWinGlow.position.set(HOME.x + (49 - 32) * VOX, 1.9, HOME.z - (48 * VOX) / 2 - 0.4); R.add(this.homeWinGlow);

    // dust / haze puffs (aftermath shots)
    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(0.75, 0.58, 0.44) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.dust.push({ mesh, mat, seed: i + 1 });
    }
    for (const k of ["yama", "yama2", "col1", "col2", "boss", "clerk", "old"]) this.A[k] = makeActor(k, R);

    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 200;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    R.add(this.sun, this.sun.target);
  }

  setLight(L: Light, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN_DIR) {
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = 1.0;
    CHAR.uCharTint.value.set(1.0, 0.94, 0.86); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun; this.sun.target.position.copy(sunAt); this.sun.position.copy(sunAt).addScaledVector(sunDir, 80);
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = lin(f, a, b), e = ease(u), t = f / FPS;
    for (const ac of Object.values(this.A)) ac.mesh.visible = false;
    for (const c of this.clouds) c.visible = false;
    this.plane.visible = false; this.chutes.forEach((c) => (c.visible = false)); this.dust.forEach((d) => (d.mesh.visible = false));
    this.beams.visible = false; this.laneB.visible = false;
    (this.officeGlow.material as THREE.MeshBasicMaterial).color.copy(untone("#bcd6ea"));
    const tx = trainX(f); this.train.position.set(tx, 0, RAIL_Z);
    const blink = (s: number) => blinkAt(s, t);
    let v: View;
    const iso = (target: THREE.Vector3, h: number, from: [number, number, number]) => isoView(target, h, from);
    const LAND: [number, number, number] = [-0.75, 0.95, 1], TOWN: [number, number, number] = [0.8, 0.95, 1], HARBOUR: [number, number, number] = [-0.6, 0.95, -1], SEA: [number, number, number] = [0.55, 0.95, 1];

    switch (id) {
      case "hook": {                                                          // at the open carriage window, rolling
        this.clouds[0].visible = true;
        const winX = tx - 150 * VOX - 0.4 - 0.5 * (170 * VOX + 0.4) + (82 - 85) * VOX;   // first carriage, window at gx 82
        const p = v3(winX + 0.5 + 0.35 * e, 2.7, RAIL_Z + 5.6 - 0.5 * e);
        v = eye(p, v3(winX, 2.45, RAIL_Z), 42);
        this.setLight(LIGHTS.day, scene, v3(winX, 0, RAIL_Z));
        pose(this.A.yama, YAMA_B, { facing: "front", frame: -1, expr: "sad", blink: blink(3) }, v3(winX, 1.18, RAIL_Z + 0.75), cam);
        break;
      }
      case "hiro": { v = iso(lerpV(v3(6, 0, -18), v3(3, 0, -13), e), 58 - 5 * e, TOWN); this.setLight(LIGHTS.day, scene, v.look); break; }
      case "stamp": {                                                         // he stops, turns back; colleagues walk on
        const turn = u > 0.45;
        v = eye(v3(1.6, 1.35, 10.5 - 1.2 * e), v3(0.2, 1.1, 2), 42);
        this.setLight(LIGHTS.day, scene, v3(0, 0, 4));
        const wz = 1.5 + Math.min(u, 0.45) * 5;
        pose(this.A.yama, YAMA, turn ? { facing: "back", frame: stepFrame(t), blink: 0 } : { facing: "front", frame: u < 0.35 ? stepFrame(t) : -1, expr: u < 0.35 ? "neutral" : "shock", blink: blink(1) },
          v3(-0.3, 0, turn ? wz - (u - 0.45) * 5 : wz), cam);
        pose(this.A.col1, COL1, { facing: "front", frame: stepFrame(t + 0.3), blink: blink(2) }, v3(0.9, 0, 2.2 + u * 3.2), cam);
        pose(this.A.col2, COL2, { facing: "front", frame: stepFrame(t + 0.6), blink: blink(5) }, v3(1.7, 0, 1.4 + u * 3.2), cam);
        break;
      }
      case "sky": {                                                           // low angle up between the roofs
        const pp = v3(-8 + 22 * u, 30, -22);
        v = eye(v3(-0.6, 1.1, 6), lerpV(v3(0.2, 3.2, -12), pp, ease(lin(f, a + 4, a + (b - a) * 0.6))), 52, 40);
        this.setLight(LIGHTS.day, scene, v3(0, 0, 4));
        this.plane.visible = true; this.plane.position.copy(pp); this.plane.rotation.set(0, 0.35, 0); this.plane.scale.setScalar(2.2);
        const ch = W[3][6] - 4;
        if (f >= ch) this.chutes.forEach((c, i) => { c.visible = true; c.position.set(-2 + 22 * lin(ch, a, b) + i * 2.5, 28 - (f - ch) * 0.05, -21); c.quaternion.copy(cam.quaternion); });
        pose(this.A.yama, YAMA, { facing: "back", frame: -1 }, v3(-1.9, 0, 2.6), cam);
        break;
      }
      case "down": {                                                          // haze, a far cloud, him on the road
        v = eye(v3(-1.2, 0.85, 8.2 - 0.6 * e), v3(0.3, 1.5, -10), 46, 4.2);
        this.setLight(LIGHTS.doom, scene, v3(0, 0, 4), v3(0.2, 0.5, -1).normalize());
        this.clouds[3].visible = true; this.clouds[3].scale.setScalar(28); this.clouds[3].position.y = -30 - 45 * (1 - e);   // rises, constant size
        const fall = ease(lin(f, a + 13, a + 24)) ** 1.6;                     // accelerating fall, then still
        pose(this.A.yama, YAMA, { facing: "side", frame: -1, expr: "shock", mirror: true }, v3(-0.35 - 0.2 * fall, 0.32 * fall, 4.6), cam, (Math.PI / 2) * fall);
        this.haze(f, v3(0, 0, 0), 9, cam);
        break;
      }
      case "shelter": {
        v = eye(v3(-3.6, 1.15, 56 - 1.0 * e), v3(-6, 1.3, 48.6), 42);
        this.setLight(LIGHTS.dusk, scene, v3(-6, 0, 52), v3(0.6, 0.35, 0.7).normalize());
        pose(this.A.yama, YAMA_B, { facing: "front", frame: -1, expr: "sad", blink: blink(4) }, v3(-5.5, 0, 49.6), cam);
        break;
      }
      case "trainIso": { v = iso(v3(tx - 12, 0, RAIL_Z), 30, LAND); this.setLight(LIGHTS.day, scene, v.look); break; }
      case "arrive": { v = iso(lerpV(v3(NAGA.x - 6, 0, NAGA.z + 14), v3(NAGA.x + 30, 0, NAGA.z + 16), e), 62, HARBOUR); this.setLight(LIGHTS.day, scene, v.look); break; }
      case "office": {
        const O = OFFICE, bz = O.z - (50 * VOX) / 2 + 14 * VOX;
        v = eye(v3(O.x - 0.9 + 0.2 * e, 1.5, O.z + 4.4 - 0.3 * e), v3(O.x + 0.45, 1.25, bz - 0.3), 46);
        this.setLight(LIGHTS.interior, scene, v3(O.x, 0, O.z), v3(0.3, 0.9, 0.6).normalize());
        pose(this.A.boss, BOSS, { facing: "front", frame: -1, expr: u > 0.7 ? "neutral" : "neutral", blink: blink(7) }, v3(O.x - 0.0, 2 * VOX, bz - 0.55), cam);
        pose(this.A.yama, YAMA_B, { facing: "back", frame: -1 }, v3(O.x + 0.3, 2 * VOX, bz + 1.35), cam);
        pose(this.A.clerk, CLERK, { facing: "side", frame: -1, blink: blink(8) }, v3(O.x - 2.0, 2 * VOX, O.z + 0.6), cam);
        break;
      }
      case "boss": {
        const O = OFFICE, bz = O.z - (50 * VOX) / 2 + 14 * VOX;
        v = eye(v3(O.x + 0.45, 1.55, bz + 2.4 - 0.3 * e), v3(O.x, 1.45, bz - 0.55), 40);
        this.setLight(LIGHTS.interior, scene, v3(O.x, 0, O.z), v3(0.3, 0.9, 0.6).normalize());
                pose(this.A.boss, BOSS, { facing: "front", frame: -1, expr: Math.floor((f - a) / 6) % 2 ? "talk" : "angry", blink: blink(7) }, v3(O.x, 2 * VOX, bz - 0.55), cam);
        break;
      }
      case "white": {
        const O = OFFICE;
        v = eye(v3(O.x + 2.3 - 0.5 * e, 1.45, O.z + 1.9 - 0.6 * e), v3(O.x - 0.3, 1.5, O.z - 2.2), 48);
        this.setLight(LIGHTS.interior, scene, v3(O.x, 0, O.z), v3(0.3, 0.9, 0.6).normalize());
        const w = lin(f, FLASH2 - 8, FLASH2 + 2);
        (this.officeGlow.material as THREE.MeshBasicMaterial).color.copy(untone("#bcd6ea")).lerp(new THREE.Color(6, 6, 6), w);
        const bz = O.z - (50 * VOX) / 2 + 14 * VOX;
        pose(this.A.boss, BOSS, { facing: "front", frame: -1, expr: f > FLASH2 - 10 ? "shock" : "neutral" }, v3(O.x, 2 * VOX, bz - 0.55), cam);
        pose(this.A.yama, YAMA_B, { facing: "side", frame: -1, expr: "shock", mirror: true }, v3(O.x + 0.35, 2 * VOX, bz + 1.75), cam);
        break;
      }
      case "again": {
        v = iso(v3(NAGA.x + 40, 0, NAGA.z - 62), 84 - 2.5 * e, SEA);   // slow drift: fine rails/windows crawl at 330 m       // from over the bay, looking inland at the cloud
        this.setLight(LIGHTS.doom, scene, v.look, v3(0.1, 0.6, -1).normalize());
        this.clouds[2].visible = true; this.clouds[2].scale.setScalar(6.5); this.clouds[2].position.y = -4 - 16 * (1 - e);   // rises from behind the hills (stretching it shimmered)
        this.haze(f, v3(NAGA.x + 40, 0, NAGA.z - 40), 26, cam);
        break;
      }
      case "diagram": {
        v = iso(v3(DIAG.x - 1.2, 0, DIAG.z - 2.6 + 0.8 * e), 18 - 1.5 * e, [0.45, 1.0, 1]);
        this.setLight(LIGHTS.diagram, scene, v.look, v3(-0.4, 0.9, 0.5).normalize());
        const bAt = W[11][17] - 2;
        this.laneB.visible = f >= bAt;
        this.beams.visible = true;
        for (let i = 0; i < 80; i++) {
          const lane = i < 40 ? 0 : 1, row = (i % 40) % 5;
          const on = lane === 0 || f >= bAt;
          const x = DIAG.x + (lane === 0 ? -2.5 : 2.5) + (row - 2) * 0.45, y = 0.6 + row * 0.25;
          const run = lane === 0 ? 19 : 7.6;                                   // lane B stops at the room's back wall
          const z = DIAG.z - 9 + (((t * 16 + hash(i, 1) * 19) % run) + run) % run;
          this.M.makeTranslation(on ? x : 1e5, y, z); this.beams.setMatrixAt(i, this.M);
        }
        this.beams.instanceMatrix.needsUpdate = true;
        const hitA = f >= W[11][9] - 2;
        pose(this.A.yama, YAMA, { facing: "front", frame: -1, expr: hitA ? "shock" : "neutral" }, v3(DIAG.x - 2.5, 0, DIAG.z + 2.2), cam);
        if (f >= bAt) pose(this.A.yama2, YAMA_B, { facing: "side", frame: -1, expr: "shock", mirror: true }, v3(DIAG.x + 2.7, -0.55, DIAG.z + 0.5), cam);
        break;
      }
      case "underdesk": {                                                     // low, at floor level, under the boss's desk
        const O = OFFICE, bz = O.z - (50 * VOX) / 2 + 14 * VOX;
        v = eye(v3(O.x + 0.35, 0.68, bz + 3.3 - 0.3 * e), v3(O.x + 0.15, 0.5, bz + 0.3), 50);
        this.setLight(LIGHTS.interior, scene, v3(O.x, 0, O.z), v3(0.3, 0.9, 0.6).normalize());
        (this.officeGlow.material as THREE.MeshBasicMaterial).color.setScalar(6);
        pose(this.A.yama, YAMA_B, { facing: "front", frame: -1, expr: "shock", blink: 0 }, v3(O.x + 0.15, -0.72, bz + 0.65), cam);
        break;
      }
      case "wide": {
        v = iso(v3(NAGA.x + 38 + 1.5 * e, 0, NAGA.z - 60), 84, SEA);
        this.setLight(LIGHTS.doom, scene, v.look, v3(0.1, 0.6, -1).normalize());
        this.clouds[2].visible = true; this.clouds[2].scale.setScalar(6.5); this.clouds[2].position.y = -4;
        this.haze(f, v3(NAGA.x + 36, 0, NAGA.z - 36), 30, cam);
        break;
      }
      case "doorway": {                                                       // he walks out of the office, alive
        const ox = NAGA.x + 70, oz = NAGA.z - 6 + (70 * VOX) / 2;
        v = eye(v3(ox + 2.2, 1.0, oz + 7.5 - 0.8 * e), v3(ox, 1.4, oz), 42);
        this.setLight(LIGHTS.doom, scene, v3(ox, 0, oz), v3(0.3, 0.6, -1).normalize());
        this.clouds[1].visible = true; this.clouds[1].scale.setScalar(30);
        pose(this.A.yama, YAMA_B, { facing: "front", frame: u < 0.6 ? stepFrame(t) : -1, expr: "sad", blink: blink(2) }, v3(ox + 0.2, 0, oz + 0.4 + 1.6 * Math.min(u, 0.6)), cam);
        this.haze(f, v3(ox, 0, oz + 3), 8, cam);
        break;
      }
      case "decades": {                                                       // years pass: the light swings across the room
        const H = HOME;
        v = eye(v3(H.x + 1.6, 1.35, H.z + 2.2 - 0.3 * e), v3(H.x - 1.2, 1.15, H.z - 0.8), 44);
        const ang = -0.9 + 1.8 * u;
        this.setLight(LIGHTS.evening, scene, v3(H.x, 0, H.z), v3(Math.sin(ang), 0.7, Math.cos(ang) * 0.6 + 0.4).normalize());
        pose(this.A.old, OLD, { facing: "side", frame: -1, expr: "neutral", blink: blink(9) }, v3(H.x - 1.4, 2 * VOX + VOX, H.z - 0.6), cam);
        break;
      }
      case "speaks": {
        const H = HOME;
        v = eye(v3(H.x - 0.3, 1.5, H.z + 2.4 - 0.4 * e), v3(H.x - 0.6, 1.35, H.z - 0.2), 40);
        this.setLight(LIGHTS.evening, scene, v3(H.x, 0, H.z), v3(0.5, 0.7, 0.6).normalize());
        pose(this.A.old, OLD, { facing: "front", frame: -1, expr: Math.floor((f - a) / 5) % 3 === 2 ? "neutral" : "talk", blink: blink(9) }, v3(H.x - 0.6, 2 * VOX + VOX, H.z - 0.4), cam);
        break;
      }
      case "cert": {
        const H = HOME, cx = H.x + (22 + 5 - 32) * VOX, cz = H.z + (21 + 6 - 24) * VOX;
        v = iso(v3(cx, 12 * VOX, cz), 2.4 - 0.25 * e, [0.25, 1.4, 0.8]);
        this.setLight(LIGHTS.evening, scene, v3(H.x, 0, H.z), v3(0.5, 0.8, 0.6).normalize());
        break;
      }
      case "chair": {                                                         // his hanko, ink pad and glasses, left on the desk
        const H = HOME, hx = H.x + 0.2, hz = H.z + 0.22;
        v = eye(v3(hx + 0.3 - 0.05 * e, 1.62 - 0.03 * e, hz + 0.88 - 0.1 * e), v3(hx, 1.1, hz), 36, 1.0);
        this.setLight(LIGHTS.evening, scene, v3(H.x, 0, H.z), v3(0.7, 0.45, 0.4).normalize());
        break;
      }
      default: {                                                              // "cranes": the sill, the sky beyond; hold
        const H = HOME, sx = H.x + (48 - 32) * VOX, sz = H.z - (48 * VOX) / 2 + 5 * VOX;
        v = eye(v3(sx - 0.12, 1.48 + 0.04 * e, sz + 1.45 - 0.3 * e), v3(sx + 0.02, 1.42, sz - 0.1), 38);
        this.setLight(LIGHTS.evening, scene, v3(H.x, 0, H.z), v3(0.4, 0.5, -0.8).normalize());
      }
    }
    cam.near = v.fov === ISO_FOV ? Math.max(1, v.focus * 0.55) : id === "chair" ? 0.02 : 0.1;   // depth precision per shot (iso flicker fix)
    if (v.fov === ISO_FOV && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    cam.position.copy(v.pos); cam.fov = v.fov; cam.lookAt(v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const ac of Object.values(this.A)) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.mesh.userData.roll) ac.mesh.rotateZ(ac.mesh.userData.roll);
    }
    return v;
  }

  haze(f: number, c: THREE.Vector3, r: number, cam: THREE.Camera) {
    const t = f / FPS;
    for (const d of this.dust) {
      d.mesh.visible = true;
      const life = 3 + hash(d.seed, 1) * 2, a = ((t + hash(d.seed, 2) * life) % life) / life;
      d.mesh.position.set(c.x + (hash(d.seed, 3) - 0.5) * r * 2, 0.2 + a * 2.5, c.z + (hash(d.seed, 4) - 0.5) * r * 2);
      d.mesh.scale.setScalar(0.8 + a * 2.4); d.mat.opacity = Math.sin(Math.PI * a) * 0.35; d.mesh.quaternion.copy(cam.quaternion);
    }
  }
}

const useModels = () => {
  const [m, setM] = React.useState<Record<string, VoxelGrid> | null>(null);
  const [h] = React.useState(() => delayRender("yamaguchi models"));
  useEffect(() => { loadVox(MODELS.map((n) => staticFile(`pixel/vox/${n}.json`))).then((x) => { setM(x); continueRender(h); }); }, [h]);
  return m;
};

/** white flash overlay: up over 3 frames at the word, holds to the cut, then fades over the next shot's start */
const flashAt = (f: number) => {
  const one = (at: number, cutAfter: number, fade: number) => (f < at ? 0 : f < at + 3 ? (f - at) / 3 : f < cutAfter ? 1 : Math.max(0, 1 - (f - cutAfter) / fade));
  return Math.max(one(FLASH1, at(4), 16), one(FLASH2, at(10), 14));
};

const Inner: React.FC<{ models: Record<string, VoxelGrid> }> = ({ models }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(models), [models]);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.85, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.5),
  }), []);
  useEffect(() => { scene.fog = new THREE.Fog(0xffffff, 60, 400); return () => { scene.fog = null; }; }, [scene]);
  const v = world.update(f, camera as THREE.PerspectiveCamera, scene);
  fx.lens.focus = v.focus; fx.lens.cInf = v.fov === ISO_FOV ? 4 : 7;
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

export const YamaguchiShort: React.FC = () => {
  const models = useModels();
  const f = useCurrentFrame();
  if (!models) return null;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 3000 }}>
        <Inner models={models} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "#fffaf0", opacity: flashAt(f) }} />
    </AbsoluteFill>
  );
};
