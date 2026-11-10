// "The Emu War" - pixel-3d-short (1080x1920). One world, sets far apart (fog hides them from each other):
// FARM (wheat belt farm: house, tank, windpump, wheat paddock), DAM (farm dam ambush), TRACK (dirt track chase + ditch),
// PLAIN (open stubble: the scatter explanation), CAMP (army camp), DESK (parliament desk insert).
// Shots are anchored to words (timing.ts from the voice) and cut 2 frames before their word.
// Cameras: eye-level for people, the gun, the truck, the emus' faces; isometric for the belt, the dam ambush, the
// scatter, the camp and the farm years later (5 of 19, never two in a row).
// Tone: deadpan. No gore: birds scatter out of frame, none fall on screen.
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
import { SPR_W, SPR_H, PX_M, charFrame, spriteTex, puffTex, sparkTex, hash, stepFrame, blinkAt, Look, Pose, Facing } from "./sprite";
import { emuFrame, EmuPose } from "./emusprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { isoView, ISO_FOV, View } from "./cams";
import { farmhouse, waterTank, windTower, windFan, WIND_HUB, wireFence, gumTree, wheatPatch, armyTruck, lewisGun, ammoCrate, ridgeTent, campTable, campStool, report, medal, pDesk } from "./outback";
import { W, LE, TOTAL } from "./timing";

export const EMU_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "belt" | "porch" | "arrive" | "damIso" | "fire" | "stare" | "bolt" | "chase" | "ditch" | "scatter" | "peek"
  | "camp" | "report" | "medal" | "farmIso" | "sunset" | "walkoff";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["belt", at(1)], ["porch", at(2)], ["arrive", at(3)], ["damIso", at(4)], ["fire", at(5)], ["stare", at(5, 7)],
  ["bolt", at(6)], ["chase", at(7)], ["ditch", at(8)], ["scatter", at(9)], ["peek", at(10)], ["camp", at(11)], ["report", at(11, 10)],
  ["medal", at(12)], ["farmIso", at(13)], ["sunset", at(14)], ["walkoff", at(15)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// gunfire windows (frames): the dam burst (fire shot) and the scatter shot
export const FIRE1: [number, number] = [W[5][1] - 1, W[5][8] - 2];
export const FIRE2: [number, number] = [W[9][8] + 2, W[9][13] + 6];
export const BURST = W[9][13] - 4;                                   // the flock shatters ("bursts")

// ------------------------------------------------------------------ helpers
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * u * (u * (u * 6 - 15) + 10); };
const lin = (f: number, a: number, b: number) => Math.min(1, Math.max(0, (f - a) / (b - a)));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
const eye = (pos: THREE.Vector3, look: THREE.Vector3, fov = 44, focus?: number): View => ({ pos, look, fov, focus: focus ?? pos.distanceTo(look) });

// set origins
const FARM = v3(0, 0, 0), DAM = v3(400, 0, 0), TRACK = v3(800, 0, 0), PLAIN = v3(1400, 0, 0), CAMP = v3(1800, 0, 0), DESK = v3(2400, 0, 0);
const DITCH_X = TRACK.x + 150;

// ------------------------------------------------------------------ cast
const MER: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "khaki", bottom: "khaki", shoes: "dwood", hat: { kind: "cap", ramp: "khaki", band: "red" }, belt: "wood" };
const GUN1: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "khaki", bottom: "khaki", shoes: "dwood", hat: { kind: "slouch", ramp: "khaki", band: "dwood" }, belt: "wood" };
const GUN2: Look = { skin: "skin", hair: "hairBl", hairStyle: "short", top: "khaki", bottom: "khaki", shoes: "dwood", hat: { kind: "slouch", ramp: "khaki", band: "dwood" }, belt: "wood" };
const FARM1: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "white", bottom: "wood", shoes: "dwood", hat: { kind: "slouch", ramp: "khaki" } };   // the old army hat
const FARM2: Look = { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "blue", bottom: "grey", shoes: "dwood", hat: { kind: "slouch", ramp: "wood" } };
const FARM3: Look = { skin: "skin", hair: "grey", hairStyle: "short", top: "ochre", bottom: "wood", shoes: "dwood", hat: { kind: "slouch", ramp: "dwood" } };
const WIFE: Look = { skin: "skin", hair: "hairBr", hairStyle: "bun", top: "red", bottom: "red", shoes: "dwood", dress: true };

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; key: string };
const makeActor = (key: string, root: THREE.Object3D): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), mat);
  mesh.geometry.translate(0, (SPR_H * PX_M) / 2, 0); mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false;
  root.add(mesh);
  return { mesh, mat, dmat, key };
};
const show = (a: Actor, tex: THREE.Texture, pos: THREE.Vector3) => { a.mat.map = tex; a.dmat.map = tex; a.mesh.visible = true; a.mesh.position.copy(pos); a.mesh.userData.roll = 0; };

/** facing of a figure moving along `dir` (x, z) as seen from the camera view v: front/back within ~37 deg, else side,
 *  mirrored when it moves toward screen left */
const facingFor = (dir: [number, number], pos: THREE.Vector3, v: View): { facing: Facing; mirror: boolean } => {
  const d = new THREE.Vector2(dir[0], dir[1]); if (d.lengthSq() < 1e-6) return { facing: "front", mirror: false }; d.normalize();
  const tc = new THREE.Vector2(v.pos.x - pos.x, v.pos.z - pos.z).normalize();
  const c = d.dot(tc);
  if (c > 0.8) return { facing: "front", mirror: false };
  if (c < -0.8) return { facing: "back", mirror: false };
  const fwd = v.look.clone().sub(v.pos); const right = new THREE.Vector2(-fwd.z, fwd.x);   // screen right on the ground
  return { facing: "side", mirror: d.dot(right.normalize()) > 0 ? false : true };
};

// ------------------------------------------------------------------ light presets
type Light = { lit: [number, number, number]; shade: [number, number, number]; lift: [number, number, number]; top: string; hor: string; fog: [string, number, number]; sun: number };
const LIGHTS: Record<string, Light> = {
  day: { lit: [1.66, 1.46, 1.18], shade: [0.48, 0.42, 0.56], lift: [0.05, 0.04, 0.06], top: "#3f84d4", hor: "#f0dab0", fog: ["#ead4aa", 70, 460], sun: 2.7 },
  late: { lit: [1.6, 1.28, 0.92], shade: [0.42, 0.35, 0.5], lift: [0.05, 0.035, 0.05], top: "#4a78c0", hor: "#f2c890", fog: ["#e6be8e", 60, 400], sun: 2.4 },
  sunset: { lit: [1.55, 0.98, 0.62], shade: [0.3, 0.25, 0.42], lift: [0.04, 0.03, 0.05], top: "#33406e", hor: "#f2904e", fog: ["#d98a5c", 40, 300], sun: 2.0 },
  interior: { lit: [1.42, 1.3, 1.12], shade: [0.36, 0.31, 0.3], lift: [0.04, 0.035, 0.035], top: "#2e2420", hor: "#2e2420", fog: ["#2e2420", 200, 900], sun: 2.2 },
};
const SUN_DIR = v3(-0.45, 0.8, 0.55).normalize();

// ------------------------------------------------------------------ emus
/** ground height on the dam bank at world (x, z) (ring 9.4 .. 13.4 m around DAM, voxels of 0.18 m) */
const bankY = (x: number, z: number) => { const r = Math.hypot(x - DAM.x, z - DAM.z); if (r < 9.4 || r > 13.4) return 0; return Math.round(6.2 * Math.sin(((r - 9.4) / 4) * Math.PI) ** 0.6) * 0.18; };
const N_EMU = 150;

// ------------------------------------------------------------------ the world
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial;
  sunDisc: THREE.Mesh;
  fan = new THREE.Group();
  truckA = new THREE.Group(); truckG = new THREE.Group();
  gun1 = new THREE.Group(); gunT = new THREE.Group();
  flash: THREE.Mesh;
  dust: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; seed: number }[] = [];
  A: Record<string, Actor> = {};
  E: Actor[] = [];
  private ne = 0;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); sky.renderOrder = -10; sky.frustumCulled = false;
    sky.onBeforeRender = (_r, _s, cam) => sky.position.copy(cam.position); R.add(sky);
    this.sunDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.0, 1.6), toneMapped: false, fog: false }));
    this.sunDisc.visible = false; R.add(this.sunDisc);

    const place = (g: VoxelGrid | THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1, seed = 3) => {
      const o = g instanceof VoxelGrid ? g.object(this.vmat, seed) : g.clone(); o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o;
    };
    const tile = (key: string, cols: string[], noise: (x: number, y: number) => number) => spriteTex(key, 16, 16, (p) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
    }, true);
    const groundPlane = (w: number, d: number, x: number, z: number, tex: THREE.Texture, rep = 16 * VOX, y = 0) => {
      const t = tex.clone(); t.repeat.set(w / rep, d / rep); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t })));
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; R.add(m); return m;
    };
    const EA = RAMPS.earth, WH = RAMPS.wheat, GU = RAMPS.gum;
    const earthT = tile("t|earth", [EA[1], EA[2], EA[2], EA[2], EA[2], EA[3]], (x, y) => 0.1 + 0.85 * hash(x * 0.61 + 2, y * 0.43));
    const roadT = tile("t|road", [EA[2], EA[3], EA[3], EA[3], EA[3], EA[4]], (x, y) => (x % 8 === 3 || x % 8 === 4 ? 0.05 : 0.2 + 0.8 * hash(x * 0.83 + 7, y * 0.29)));
    const dryT = tile("t|dry", [WH[1], WH[2], WH[2], WH[2], WH[2], EA[3], WH[1]], (x, y) => hash(x * 0.47 + 4, y * 0.77));
    const stubT = tile("t|stub", [WH[1], WH[2], WH[2], WH[2], WH[3]], (x, y) => (y % 3 === 0 ? 0.0 : 0.2 + 0.8 * hash(x * 0.53 + 3, y * 0.71)));
    const underT = tile("t|under", [EA[1], WH[1], EA[2], WH[1]], (x, y) => hash(x * 0.37 + 9, y * 0.59));
    const waterT = tile("t|dam", [RAMPS.slate[2], RAMPS.slate[2], RAMPS.slate[2], RAMPS.slate[3]], (x, y) => (y % 5 === 0 && hash(Math.floor(x / 3), y) < 0.5 ? 0.9 : 0.5 * hash(x * 0.9 + 5, y)));

    const gums = [1, 2, 3, 4].map((s) => gumTree(s).object(this.vmat, s));
    const gum = (x: number, z: number, k: number) => place(gums[k % 4], x, 0, z, hash(k, 7) * 6, 2 * (0.8 + hash(k, 8) * 0.35));
    const crate = ammoCrate(1).object(this.vmat, 1);

    // ---------------- FARM: farmhouse north, road (x -16) running south, wheat paddock east of the road
    groundPlane(380, 380, FARM.x, FARM.z, stubT, 16 * VOX);                                        // far fields
    groundPlane(60, 60, FARM.x + 10, FARM.z + 12, underT, 16 * VOX, 0.03);                         // under the paddock wheat
    groundPlane(30, 22, FARM.x - 16, FARM.z - 20, earthT, 16 * VOX, 0.06);                         // house yard
    groundPlane(5, 120, FARM.x - 16, FARM.z + 30, roadT, 16 * VOX, 0.09);                           // farm road (z)
    groundPlane(140, 4.5, FARM.x + 20, FARM.z + 43.5, roadT, 16 * VOX, 0.12);                       // track along the south edge
    place(farmhouse(1), FARM.x - 16, 0, FARM.z - 20, 0, 1, 1);
    place(waterTank(2), FARM.x - 6.5, 0, FARM.z - 22, 0, 1, 2);
    place(windTower(), FARM.x - 3, 0, FARM.z - 30, 0, 1, 3);
    const fo = windFan().object(this.vmat, 4); this.fan.add(fo); this.fan.position.set(FARM.x - 3 + WIND_HUB.x, WIND_HUB.y, FARM.z - 30 + WIND_HUB.z); fo.position.y = -(16 * VOX); R.add(this.fan);
    // wheat: 10 m patches (shared geometry), paddock x -8 .. 32, z -12 .. 40
    const patches = [wheatPatch(111, 111, 1).object(this.vmat, 1), wheatPatch(111, 111, 2).object(this.vmat, 2), wheatPatch(111, 111, 3, 0.25).object(this.vmat, 3)];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
      const x = FARM.x - 3 + i * 10, z = FARM.z - 7 + j * 10;
      place(patches[(i * 2 + j) % 3], x, 0, z, ((i + j) % 4) * (Math.PI / 2));
    }
    const fence = wireFence(220, 1).object(this.vmat, 1);
    place(fence, FARM.x - 8.4, 0, FARM.z + 13, Math.PI / 2);                    // road side of the paddock (x = -8.4)
    place(fence, FARM.x - 8.4, 0, FARM.z + 30, Math.PI / 2);
    place(fence, FARM.x + 12, 0, FARM.z - 12.6);                                 // north edge
    place(fence, FARM.x + 22, 0, FARM.z + 41.7);                                 // south edge (gap at x 0 .. 2 for the walk-off? keep closed)
    for (const [x, z, k] of [[-27, -14, 0], [-24, -30, 1], [-9, -16, 2], [-20, 2, 3], [-22, 18, 0], [-21, 34, 1], [38, -18, 2], [44, 10, 3], [40, 36, 0], [-30, 48, 1], [12, 56, 2], [30, 60, 3], [60, 30, 0], [-50, -10, 1], [-45, 25, 2]] as const) gum(FARM.x + x, FARM.z + z, k);
    place(crate, FARM.x - 10.2, 0, FARM.z + 6.3, 0.2);                           // the hook's gun rest
    place(crate, FARM.x - 10.4, 0, FARM.z + 7.1, -0.1);
    // ---------------- DAM: dry paddock, a round dam inside an earth bank
    groundPlane(380, 380, DAM.x, DAM.z, dryT, 16 * VOX);
    const bankG = new VoxelGrid(150, 8, 150);
    for (let x = 0; x < 150; x++) for (let z = 0; z < 150; z++) {
      const r = Math.hypot(x - 74.5, z - 74.5) * 0.18;                         // metres (placed at scale 2)
      if (r < 9.4 || r > 13.4) continue;
      const h = Math.round(6.2 * Math.sin(((r - 9.4) / 4) * Math.PI) ** 0.6);
      for (let y = 0; y < h; y++) bankG.set(x, y, z, y === h - 1 ? (hash(x, z) < 0.25 ? RAMPS.wheat[1] : EA[3]) : EA[2]);
    }
    place(bankG, DAM.x, 0, DAM.z, 0, 2, 5);
    const water = new THREE.Mesh(new THREE.CircleGeometry(10.2, 48), twoTone(new THREE.MeshLambertMaterial({ map: (() => { const t = waterT.clone(); t.repeat.set(14, 14); t.needsUpdate = true; return t; })() })));
    water.rotation.x = -Math.PI / 2; water.position.set(DAM.x, 0.35, DAM.z); water.receiveShadow = true; R.add(water);
    for (const [x, z, k] of [[-22, -16, 0], [18, -24, 1], [26, 12, 2], [-30, 20, 3], [-8, -38, 0], [40, -6, 1], [-44, -8, 2]] as const) gum(DAM.x + x, DAM.z + z, k);
    place(fence, DAM.x + 6, 0, DAM.z + 24, 0);
    // ---------------- TRACK: a long dirt track along x through dry scrub, a ditch near the end
    groundPlane(600, 380, TRACK.x + 120, TRACK.z, dryT, 16 * VOX);
    groundPlane(500, 4.2, TRACK.x + 100, TRACK.z, roadT, 16 * VOX, 0.04);
    const ditchT = tile("t|ditch", [EA[0], EA[1], EA[1], EA[2]], (x, y) => hash(x * 0.71 + 1, y * 0.31));
    groundPlane(3.2, 9, DITCH_X + 1.2, TRACK.z, ditchT, 16 * VOX, 0.07);
    const spoil = new VoxelGrid(14, 6, 50);
    for (let x = 0; x < 14; x++) for (let z = 0; z < 50; z++) { const h = Math.round(5 * Math.sin((x / 13) * Math.PI) * (0.7 + 0.3 * hash(x, z))); for (let y = 0; y < h; y++) spoil.set(x, y, z, y === h - 1 ? EA[3] : EA[2]); }
    place(spoil, DITCH_X + 3.4, 0, TRACK.z, 0, 1, 6);
    for (let i = 0; i < 40; i++) gum(TRACK.x - 40 + i * 13 + hash(i, 1) * 6, TRACK.z + (hash(i, 2) < 0.5 ? -1 : 1) * (9 + hash(i, 3) * 30), i);
    // ---------------- PLAIN: harvested stubble, a fence line, a few gums, the gun position at the west
    groundPlane(380, 380, PLAIN.x, PLAIN.z, stubT, 16 * VOX);
    place(fence, PLAIN.x - 4, 0, PLAIN.z - 14, 0); place(fence, PLAIN.x + 16, 0, PLAIN.z - 14, 0);
    for (const [x, z, k] of [[-20, -22, 0], [16, -26, 1], [26, 14, 2], [-28, 18, 3], [8, 26, 0]] as const) gum(PLAIN.x + x, PLAIN.z + z, k);
    place(crate, PLAIN.x - 13.2, 0, PLAIN.z + 4.2, 0.3);
    // ---------------- CAMP: tent, crates, table + stool, a parked truck, gums, dry ground
    groundPlane(380, 380, CAMP.x, CAMP.z, dryT, 16 * VOX);
    groundPlane(22, 18, CAMP.x, CAMP.z, earthT, 16 * VOX, 0.04);
    place(ridgeTent(), CAMP.x - 3, 0, CAMP.z - 4, 0.15, 1, 7);
    place(ridgeTent(), CAMP.x + 3.5, 0, CAMP.z - 5.5, -0.1, 1, 8);
    for (const [x, z, y, r] of [[-6.5, 1, 0, 0.1], [-5.6, 1.4, 0, 0.5], [-6.1, 1.2, 0.63, 0.3], [5, 2, 0, -0.3]] as const) place(crate, CAMP.x + x, y, CAMP.z + z, r);
    place(campTable(), CAMP.x + 1.5, 0, CAMP.z + 1.5, 0, 1, 9);
    place(campStool(), CAMP.x + 1.6, 0, CAMP.z + 0.6, 0.3, 1, 9);
    place(report(), CAMP.x + 1.45, 9 * VOX, CAMP.z + 1.55, 0.2, 1, 9);
    for (const [x, z, k] of [[-12, -10, 0], [9, -12, 1], [14, 6, 2], [-14, 9, 3], [0, -20, 0]] as const) gum(CAMP.x + x, CAMP.z + z, k);
    // ---------------- DESK: dark panelled wall + the desk top + the medal
    const wall = new VoxelGrid(80, 50, 2); wall.box(0, 0, 0, 80, 50, 2, (x, y) => (x % 16 === 0 || y % 20 === 0 ? RAMPS.mahog[1] : RAMPS.mahog[2]));
    place(wall, DESK.x, 0, DESK.z - 2.2, 0, 1, 2);
    place(pDesk(), DESK.x, 0, DESK.z, 0, 1, 3);
    const md = medal().object(this.vmat, 4); md.scale.setScalar(0.085); md.rotation.set(-Math.PI / 2, 0, 0.5); md.position.set(DESK.x - 1.2, 12 * VOX + 0.004, DESK.z + 0.15); R.add(md);

    // ---------------- moving things: trucks, guns, muzzle flash
    const tA = armyTruck(false).object(this.vmat, 11); this.truckA.add(tA); R.add(this.truckA);
    const tG = armyTruck(true).object(this.vmat, 12); this.truckG.add(tG); R.add(this.truckG);
    const gunGrid = lewisGun(true), gunGridT = lewisGun(false);
    const g1 = gunGrid.object(this.vmat, 13); g1.scale.setScalar(0.5); this.gun1.add(g1); R.add(this.gun1);
    const g2 = gunGridT.object(this.vmat, 14); g2.scale.setScalar(0.5); this.gunT.add(g2);
    this.gunT.position.set((44 - 31) * VOX + 0.1, 21 * VOX - 9 * PX_M + 0.03, 0); this.truckG.add(this.gunT);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: sparkTex(1), transparent: true, alphaTest: 0.3, color: new THREE.Color(6, 4.5, 2.2), toneMapped: false, fog: false, depthWrite: false }));
    this.flash.visible = false; R.add(this.flash);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(0.86, 0.66, 0.5) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.dust.push({ mesh, mat, seed: i + 1 });
    }
    for (const k of ["mer", "gun1", "gun2", "farm1", "farm2", "farm3", "wife", "driver"]) this.A[k] = makeActor(k, R);
    for (let i = 0; i < N_EMU; i++) this.E.push(makeActor("e" + i, R));

    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    R.add(this.sun, this.sun.target);
  }

  setLight(L: Light, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN_DIR, shadowR = 24) {
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = 1.0;
    CHAR.uCharTint.value.set(1.0, 0.94, 0.86); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun; this.sun.target.position.copy(sunAt); this.sun.position.copy(sunAt).addScaledVector(sunDir, 90);
    const sc = this.sun.shadow.camera; if (sc.right !== shadowR) { sc.left = -shadowR; sc.right = shadowR; sc.top = shadowR; sc.bottom = -shadowR; sc.updateProjectionMatrix(); }
  }

  /** one emu at pos moving along dir (m/s, x/z; null = standing) */
  emu(pos: THREE.Vector3, dir: [number, number] | null, v: View, t: number, seed: number, o: { run?: boolean; head?: "up" | "graze"; look?: boolean; stand?: boolean } = {}) {
    if (this.ne >= this.E.length) return;
    const a = this.E[this.ne++];
    const fd = o.look ? { facing: "front" as Facing, mirror: false } : dir ? facingFor(dir, pos, v) : { facing: "side" as Facing, mirror: hash(seed, 4) < 0.5 };
    const moving = !!dir && !o.stand;
    const run = !!o.run;
    const P: EmuPose = { facing: fd.facing, mirror: fd.mirror, frame: moving ? stepFrame(t + seed * 0.137, 4, run ? 14 : 8) : -1, run, head: o.head, seed: 1 + (seed % 3) };
    show(a, emuFrame("e", P), pos);
  }
  person(key: string, look: Look, pos: THREE.Vector3, v: View, t: number, o: { dir?: [number, number]; walk?: boolean; expr?: Pose["expr"]; facing?: Facing; mirror?: boolean; seed?: number; arm?: Pose["arm"] } = {}) {
    const fd = o.facing ? { facing: o.facing, mirror: !!o.mirror } : o.dir ? facingFor(o.dir, pos, v) : { facing: "front" as Facing, mirror: false };
    const P: Pose = { facing: fd.facing, mirror: fd.mirror, frame: o.walk ? stepFrame(t + (o.seed ?? 1) * 0.21) : -1, expr: o.expr, blink: blinkAt(o.seed ?? 3, t), arm: o.arm };
    show(this.A[key], charFrame(key, look, P), pos);
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = lin(f, a, b), e = ease(u), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of Object.values(this.A)) ac.mesh.visible = false;
    for (const ac of this.E) ac.mesh.visible = false;
    this.ne = 0; this.flash.visible = false; this.sunDisc.visible = false;
    this.dust.forEach((d) => (d.mesh.visible = false));
    this.truckA.visible = false; this.truckG.visible = false; this.gun1.visible = false;
    this.truckA.rotation.set(0, 0, 0); this.truckG.rotation.set(0, 0, 0);
    this.fan.rotation.z = -t * 2.2;
    let v: View;
    const iso = (target: THREE.Vector3, h: number, from: [number, number, number]) => isoView(target, h, from);
    const SW: [number, number, number] = [-0.75, 0.95, 1], SE: [number, number, number] = [0.8, 0.95, 1];
    const fireOn = (w: [number, number]) => f >= w[0] && f < w[1] && f % 3 !== 2;

    switch (id) {
      case "hook": {                                                          // over the gunner's shoulder into the paddock; emu heads rise out of the wheat
        const cp = v3(-16.4 + 0.4 * e, 1.3, 10.4 - 0.3 * e), lk = v3(-5.7, 1.3, 4.95);
        v = eye(cp, lk, 44, 6.5);
        this.setLight(LIGHTS.day, scene, v3(-6, 0, 5));
        this.gun1.visible = true; this.gun1.position.set(-10.3, 7 * VOX - 0.02, 6.7); this.gun1.rotation.set(0, -0.12, 0);
        const turn = f >= W[0][6] - 2;
        this.person("gun1", GUN1, v3(-11.1, 0, 6.95), v, t, turn ? { facing: "front", expr: "shock", seed: 2 } : { facing: "back", seed: 2 });
        const rise0 = W[0][5] - 8, dir = lk.clone().sub(cp).setY(0).normalize(), perp = v3(-dir.z, 0, dir.x);
        for (let i = 0; i < 26; i++) {
          const d = 9 + hash(i, 1) * 14, l = (hash(i, 2) - 0.5) * d * 0.36, r0 = rise0 + hash(i, 3) * 26;
          const up = ease(lin(f, r0, r0 + 9));
          if (up <= 0) continue;
          const p = cp.clone().setY(0).addScaledVector(dir, d).addScaledVector(perp, l);
          if (p.x < -7) continue;
          this.emu(v3(p.x, -1.3 + 1.0 * up, p.z), null, v, t, i, { look: hash(i, 5) < 0.6 });
        }
        break;
      }
      case "belt": {                                                          // the wheat belt; a wave of emus pours in from the east
        v = iso(lerpV(v3(1, 0, -4), v3(-0.5, 0, -5), e), 17, SW);
        this.setLight(LIGHTS.day, scene, v.look);
        for (let i = 0; i < 130; i++) {
          const sp = 3.2 + hash(i, 4) * 1.4, x0 = 4 + hash(i, 1) * 30, z = -11 + hash(i, 2) * 26 + Math.sin(t * 0.7 + i) * 0.4;
          const x = x0 - sp * (tl + 1.5);
          this.emu(v3(x, 0, z), [-sp, 0], v, t, i, { run: hash(i, 6) < 0.3 });
        }
        break;
      }
      case "porch": {                                                         // the farmers on the verandah, many ex-soldiers
        v = eye(v3(-16.4 + 0.3 * e, 1.5, -7.4 - 0.5 * e), v3(-16.6, 1.3, -16.8), 42);
        this.setLight(LIGHTS.day, scene, v3(-16, 0, -18));
        const vy = 3 * VOX;
        this.person("farm1", FARM1, v3(-16.62, vy, -16.7), v, t, { facing: "front", expr: "neutral", seed: 4 });
        this.person("farm2", FARM2, v3(-18.4, vy, -17.0), v, t, { facing: "front", expr: "angry", seed: 5 });
        this.person("farm3", FARM3, v3(-14.75, vy, -17.0), v, t, { facing: "front", expr: "neutral", seed: 6 });
        break;
      }
      case "arrive": {                                                        // the army arrives: truck up the farm road, soldiers climb down
        const stop = 0.4, s = Math.min(u, stop) / stop, tz = 4 - 9 * (1 - (1 - s) * (1 - s));
        this.truckA.visible = true; this.truckA.position.set(-16, 0, tz); this.truckA.rotation.y = Math.PI / 2;
        v = eye(v3(-8.6 - 0.3 * e, 1.7, 5.6 - 0.5 * e), v3(-15.0, 1.1, -3.4), 44);
        this.setLight(LIGHTS.day, scene, v3(-16, 0, -4));
        if (u < stop) this.dustAt(f, v3(-16, 0, tz + 3.4), 1.6, 12, v, 0.3 * (1 - u / stop));
        if (u > stop) {
          const w = lin(f, a + (b - a) * stop, b);
          this.person("mer", MER, v3(-14.2 + 0.7 * w, 0, -4.6 + 1.6 * w), v, t, { dir: [0.4, 1], walk: w < 0.8, seed: 8, expr: "smug" });
          this.person("gun1", GUN1, v3(-14.3, 0, -1.6), v, t, { facing: "front", seed: 9 });
          this.person("gun2", GUN2, v3(-15.4, 0, -0.9), v, t, { facing: "front", seed: 10 });
        } else this.person("driver", GUN2, v3(-16 + 0.55, 0.3, tz + 1.0), v, t, { facing: "front", seed: 10 });
        break;
      }
      case "damIso": {                                                        // the dam: a long line of emus walks in to drink; the gun waits behind the south bank
        v = iso(lerpV(v3(DAM.x - 4, 0, DAM.z - 4), v3(DAM.x - 4.5, 0, DAM.z - 5), e), 20, SE);
        this.setLight(LIGHTS.day, scene, v.look);
        this.gun1.visible = true; this.gun1.position.set(DAM.x + 0.4, 1.12 - 9 * PX_M + 0.12, DAM.z + 11.1); this.gun1.rotation.set(0, Math.PI / 2, 0);
        this.person("gun1", GUN1, v3(DAM.x + 0.5, 0, DAM.z + 13.6), v, t, { facing: "back", seed: 2 });
        this.person("mer", MER, v3(DAM.x - 1.4, 0, DAM.z + 14.0), v, t, { facing: "back", seed: 8 });
        for (let i = 0; i < 70; i++) {
          const lane = (i % 3) - 1, sp = 1.4, stopAt = 9.9 + hash(i, 3) * 0.8;
          const dist = Math.max(stopAt, 15 + Math.floor(i / 3) * 1.6 + hash(i, 1) * 0.9 - sp * (tl + 1));
          const ang = -2.36 + lane * 0.16 + (hash(i, 2) - 0.5) * 0.06 + (dist <= stopAt ? (hash(i, 9) - 0.5) * 0.9 : 0);
          const px = DAM.x + Math.cos(ang) * dist, pz = DAM.z + Math.sin(ang) * dist;
          if (dist > 34) continue;
          const drinking = dist <= stopAt;
          this.emu(v3(px, bankY(px, pz), pz), drinking ? null : [-Math.cos(ang) * sp, -Math.sin(ang) * sp], v, t, i, { head: drinking && hash(i, 7) < 0.6 ? "graze" : "up" });
        }
        break;
      }
      case "fire": {                                                          // over the gunner's shoulder: fire, the birds scatter
        v = eye(v3(DAM.x + 1.6 - 0.2 * e, 1.95, DAM.z + 17.2 - 0.5 * e), v3(DAM.x - 0.6, 1.2, DAM.z + 2), 44, 6);
        this.setLight(LIGHTS.day, scene, v3(DAM.x, 0, DAM.z + 6));
        this.gun1.visible = true; this.gun1.position.set(DAM.x + 0.4, 1.12 - 9 * PX_M + 0.12, DAM.z + 11.1); this.gun1.rotation.set(0, Math.PI / 2, 0);
        this.person("gun1", GUN1, v3(DAM.x + 0.5, 0, DAM.z + 13.6), v, t, { facing: f >= W[5][8] - 2 ? "side" : "back", expr: "shock", seed: 2 });
        if (fireOn(FIRE1)) this.muzzle(this.gun1, cam, v);
        const go = FIRE1[0] + 3;
        for (let i = 0; i < 60; i++) {
          const ang = -Math.PI * (0.08 + 0.84 * hash(i, 1)), rr = 9.6 + hash(i, 2) * 5;
          const home = v3(DAM.x + Math.cos(ang) * rr, 0, DAM.z + Math.sin(ang) * rr); home.y = bankY(home.x, home.z);
          if (f < go + hash(i, 3) * 6) { this.emu(home, null, v, t, i, { head: hash(i, 7) < 0.5 ? "graze" : "up" }); continue; }
          const ft = (f - go - hash(i, 3) * 6) / FPS, grp = i % 7, da = -Math.PI / 2 + (grp - 3) * 0.55 + (hash(i, 4) - 0.5) * 0.3;
          const dir: [number, number] = [Math.cos(da), Math.sin(da)], sp = 9 + hash(i, 5) * 3;
          const d = sp * ft * Math.min(1, ft * 2);
          const px = home.x + dir[0] * d, pz = home.z + dir[1] * d; this.emu(v3(px, bankY(px, pz), pz), [dir[0] * sp, dir[1] * sp], v, t, i, { run: true });
          if (ft < 0.6) this.dustAt(f, home, 0.6, 1, v, 0.5);
        }
        break;
      }
      case "stare": {                                                         // the gun jams; one emu stays and stares at the lens
        const E0 = v3(DAM.x - 15.0, 0, DAM.z + 0.5);
        v = eye(v3(E0.x + 0.6, 1.3, E0.z + 5.6 - 0.4 * e), v3(E0.x, 1.35, E0.z), 40, 5.4);
        this.setLight(LIGHTS.day, scene, E0);
        this.emu(E0, null, v, t, 3, { look: true });
        for (let i = 0; i < 10; i++) {                                         // the rest, far off, still running
          const da = -Math.PI / 2 - 0.3 + (hash(i, 1) - 0.5) * 0.8, d = 16 + tl * 9 + hash(i, 2) * 8;
          this.emu(v3(E0.x + Math.cos(da) * d, 0, E0.z + Math.sin(da) * d), [Math.cos(da), Math.sin(da)], v, t, 20 + i, { run: true });
        }
        break;
      }
      case "bolt": {                                                          // the gun bolted onto the truck, engine running
        const T = v3(TRACK.x - 30, 0, TRACK.z);
        this.truckG.visible = true; this.truckG.position.set(T.x, 0.02 * Math.abs(Math.sin(t * 31)), T.z);
        v = eye(v3(T.x + 4.2 - 0.6 * e, 1.6, T.z + 6.4 - 0.4 * e), v3(T.x + 0.4, 1.7, T.z), 44);
        this.setLight(LIGHTS.day, scene, T);
        this.updateTruckCrew(T, v, t, cam, "smug");
        this.dustAt(f, v3(T.x - 2.9, 0.3, T.z - 0.6), 0.25, 6, v, 0.35, [-0.8, 0.4]);
        break;
      }
      case "chase": {                                                         // the chase: the truck bounces, the emus pull away
        const tx = TRACK.x + 40 * 0 + (tl + 0.0) * 8.5 - 30;
        const bump = 0.07 * Math.abs(Math.sin(tl * 11)) + 0.05 * Math.abs(Math.sin(tl * 6.3 + 1));
        this.truckG.visible = true; this.truckG.position.set(TRACK.x + tx - TRACK.x, bump, TRACK.z);
        this.truckG.rotation.set(0.05 * Math.sin(tl * 9.1), 0, 0.035 * Math.sin(tl * 7.7));
        const T = this.truckG.position.clone();
        v = eye(v3(T.x - 8.0, 2.5, T.z + 2.6), v3(T.x + 5, 1.0, T.z - 0.4), 46, 8.5);
        this.setLight(LIGHTS.day, scene, v3(T.x + 6, 0, T.z));
        this.updateTruckCrew(T, v, t, cam, "shock", bump * 3);
        if (f % 4 < 2 && f >= W[7][6] - 2) this.muzzle(this.gunT, cam, v);
        for (let i = 0; i < 14; i++) {
          const sp = 11.5 + hash(i, 1) * 3, x = T.x + 4 + hash(i, 2) * 7 + (sp - 8.5) * tl, z = TRACK.z + (hash(i, 3) - 0.5) * 5;
          this.emu(v3(x, 0, z), [sp, 0], v, t, i, { run: true });
        }
        this.dustAt(f, v3(T.x - 2.2, 0, T.z - 0.6), 0.9, 10, v, 0.25, [-2.5, 0]);
        break;
      }
      case "ditch": {                                                         // the truck nose-down in a ditch; the crew, dusty
        const T = v3(DITCH_X, -0.32, TRACK.z);
        this.truckG.visible = true; this.truckG.position.copy(T); this.truckG.rotation.set(0.04, 0, -0.14);
        v = eye(v3(T.x + 2.4 + 0.3 * e, 1.45, T.z + 10.6 - 0.6 * e), v3(T.x - 0.9, 0.95, T.z + 0.9), 44);
        this.setLight(LIGHTS.day, scene, v3(T.x, 0, T.z));
        const d1 = f >= W[8][5] - 2;
        this.person("gun1", GUN1, v3(T.x - 1.2, 0, T.z + 1.8), v, t, { facing: "front", expr: d1 ? "sad" : "neutral", seed: 2 });
        this.person("gun2", GUN2, v3(T.x - 2.5, 0, T.z + 1.5), v, t, { facing: "front", expr: "sad", seed: 10 });
        this.person("mer", MER, v3(T.x + 0.6, 0, T.z + 2.1), v, t, { facing: "front", expr: d1 ? "angry" : "neutral", seed: 8 });
        this.dustAt(f, v3(T.x + 1.0, 0, T.z), 2.0, 14, v, Math.max(0, 0.5 - u * 0.5));
        for (let i = 0; i < 4; i++) this.emu(v3(T.x + 26 + i * 3 + tl * 2, 0, T.z - 8 - i * 2), [1, 0], v, t, 40 + i);
        break;
      }
      case "scatter": {                                                       // one packed flock; a burst; it shatters into small groups
        v = iso(v3(PLAIN.x - 1 + 1.2 * e, 0, PLAIN.z + 1 - 0.8 * e), 24 - 1.5 * e, SW);
        this.setLight(LIGHTS.day, scene, v.look);
        this.gun1.visible = true; this.gun1.position.set(PLAIN.x - 13.2, 7 * VOX - 0.02, PLAIN.z + 4.2); this.gun1.rotation.set(0, -0.15, 0);
        this.person("gun1", GUN1, v3(PLAIN.x - 14.2, 0, PLAIN.z + 4.6), v, t, { facing: "side", seed: 2 });
        if (fireOn(FIRE2)) this.muzzle(this.gun1, cam, v);
        for (let i = 0; i < 90; i++) {
          const g = i % 11, ga = (g / 11) * Math.PI * 2 + 0.3;
          const ra = hash(i, 1) * Math.PI * 2, rr = Math.sqrt(hash(i, 2)) * 3.6;
          const home = v3(PLAIN.x + 3 + Math.cos(ra) * rr, 0, PLAIN.z + Math.sin(ra) * rr);
          if (f < BURST) { this.emu(home, [-0.3 + 0.6 * hash(i, 3), 0.2], v, t, i, { head: hash(i, 7) < 0.4 ? "graze" : "up", stand: hash(i, 8) < 0.5 }); continue; }
          const ft = (f - BURST) / FPS, sp = 2.2 + hash(g, 5) * 1.2;
          const gc = v3(PLAIN.x + 3 + Math.cos(ga) * 1.5, 0, PLAIN.z + Math.sin(ga) * 1.5);
          const d = sp * ft * Math.min(1, ft * 2.5);
          const tight = 1 - 0.55 * Math.min(1, ft * 2);
          const p = v3(gc.x + (home.x - gc.x) * tight * 0.6 + Math.cos(ga) * d, 0, gc.z + (home.z - gc.z) * tight * 0.6 + Math.sin(ga) * d);
          this.emu(p, [Math.cos(ga) * sp, Math.sin(ga) * sp], v, t, i, { run: true });
          if (ft < 0.5) this.dustAt(f, home, 0.5, 1, v, 0.4);
        }
        break;
      }
      case "peek": {                                                          // a single emu peeks over the wheat... and ducks
        v = eye(v3(6.2 - 0.1 * e, 1.1, 41.2 - 0.3 * e), v3(6.0, 1.15, 36.0), 40, 5.2);
        this.setLight(LIGHTS.day, scene, v3(6, 0, 36));
        const duck = ease(lin(f, W[10][9] - 4, W[10][9] + 4)), up = ease(lin(f, a + 6, a + 18));
        this.emu(v3(6.0, -1.85 + 1.45 * up - 1.45 * duck, 36.0), null, v, t, 5, { look: true });
        break;
      }
      case "camp": {                                                          // the camp, days passing (the light swings round, twice)
        v = iso(v3(CAMP.x - 0.5, 0, CAMP.z - 1 + 0.6 * e), 16, SE);
        const ph = u * 2, ang = -1.1 + 2.2 * (ph % 1);
        this.setLight(LIGHTS.late, scene, v.look, v3(Math.sin(ang), 0.75, Math.cos(ang) * 0.4 + 0.5).normalize(), 16);
        this.truckA.visible = true; this.truckA.position.set(CAMP.x - 9.5, 0, CAMP.z + 2); this.truckA.rotation.y = 0.3;
        this.person("mer", MER, v3(CAMP.x + 1.5, 0, CAMP.z + 0.75), v, t, { facing: "front", seed: 8 });
        this.person("gun1", GUN1, v3(CAMP.x - 4.6 + 2.2 * (ph % 1), 0, CAMP.z + 2.4), v, t, { dir: [1, 0], walk: true, seed: 2 });
        this.person("gun2", GUN2, v3(CAMP.x - 5.4, 0, CAMP.z + 0.4), v, t, { facing: "side", seed: 10 });
        break;
      }
      case "report": {                                                        // the major writes his claim; behind him, an emu strolls past
        v = eye(v3(CAMP.x + 1.8 - 0.25 * e, 1.5, CAMP.z + 5.2 - 0.6 * e), v3(CAMP.x + 1.5, 1.25, CAMP.z + 0.9), 42, 4.3);
        this.setLight(LIGHTS.late, scene, v3(CAMP.x, 0, CAMP.z), v3(-0.5, 0.7, 0.6).normalize(), 16);
        this.person("mer", MER, v3(CAMP.x + 1.5, 0, CAMP.z + 0.75), v, t, { facing: "front", expr: f >= W[11][19] - 2 ? "smug" : "neutral", seed: 8 });
        const em = W[11][23] - 14;
        if (f > em) { const w = (f - em) / FPS; this.emu(v3(CAMP.x - 6 + w * 1.6, 0, CAMP.z - 9), [1, 0], v, t, 7); }
        break;
      }
      case "medal": {                                                         // in parliament: a medal on the desk
        v = eye(v3(DESK.x - 1.08 - 0.03 * e, 1.36 - 0.02 * e, DESK.z + 0.72 - 0.08 * e), v3(DESK.x - 1.2, 1.07, DESK.z + 0.12), 38);
        this.setLight(LIGHTS.interior, scene, v3(DESK.x, 0, DESK.z), v3(0.4, 0.85, 0.5).normalize(), 6);
        break;
      }
      case "farmIso": {                                                       // years later: the farm, the wheat, the emus still about
        v = iso(lerpV(v3(-11, 0, -8.5), v3(-10.2, 0, -7.8), e), 18, SW);
        this.setLight(LIGHTS.late, scene, v.look);
        this.person("farm1", FARM1, v3(-12.5 + tl * 0.7, 0, -12.6), v, t, { dir: [1, 0], walk: true, seed: 4 });
        for (let i = 0; i < 16; i++) {
          const x = -12 + hash(i, 1) * 9, z = -9 + hash(i, 2) * 9, mv = hash(i, 3) < 0.4;
          this.emu(v3(x + (mv ? tl * 0.8 : 0), 0, z), mv ? [1, 0.2] : null, v, t, i, { head: !mv && hash(i, 4) < 0.6 ? "graze" : "up" });
        }
        break;
      }
      case "sunset": {                                                        // low angle: one tall emu against the sunset
        const P0 = v3(4.0, 0.12, 43.6);
        v = eye(v3(P0.x + 1.2 - 0.25 * e, 0.42, P0.z + 4.9 - 0.4 * e), v3(P0.x, 1.25, P0.z), 40);
        this.setLight(LIGHTS.sunset, scene, P0, v3(0.05, 0.22, -1).normalize(), 12);
        this.sunDisc.visible = true; this.sunDisc.position.set(P0.x - 30, 9, P0.z - 220); this.sunDisc.scale.setScalar(7); this.sunDisc.lookAt(v.pos);
        this.emu(P0, null, v, t, 9, { look: f > a + (b - a) * 0.7 });
        break;
      }
      default: {                                                              // "walkoff": it turns and walks off into the wheat; hold
        const P0 = v3(4.0, 0.12, 43.6), w = Math.max(0, tl - 0.5);
        v = eye(v3(P0.x + 0.9 - 0.2 * e, 0.62, P0.z + 6.6 - 0.3 * e), v3(P0.x - 0.2, 1.1, P0.z - 2), 42);
        this.setLight(LIGHTS.sunset, scene, P0, v3(0.05, 0.22, -1).normalize(), 12);
        this.sunDisc.visible = true; this.sunDisc.position.set(P0.x - 30, 9, P0.z - 220); this.sunDisc.scale.setScalar(7); this.sunDisc.lookAt(v.pos);
        const pz = P0.z - Math.min(3.4, w * 1.1);
        this.emu(v3(P0.x, P0.y, pz), tl < 0.5 ? null : [0, -1], v, t, 9, { look: tl < 0.5 });
      }
    }
    const isIso = v.fov === ISO_FOV;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : id === "medal" ? 0.02 : 0.1;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    cam.position.copy(v.pos); cam.fov = v.fov; cam.lookAt(v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const ac of [...Object.values(this.A), ...this.E]) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.mesh.userData.roll) ac.mesh.rotateZ(ac.mesh.userData.roll);
    }
    if (this.flash.visible) this.flash.quaternion.copy(cam.quaternion);
    for (const d of this.dust) if (d.mesh.visible) d.mesh.quaternion.copy(cam.quaternion);
    return v;
  }

  /** the gunner on the tray and the driver in the cab of truckG (local coordinates follow the truck) */
  updateTruckCrew(T: THREE.Vector3, v: View, t: number, _cam: THREE.Camera, expr: Pose["expr"], hop = 0) {
    this.truckG.updateMatrixWorld();
    const gp = this.truckG.localToWorld(v3((44 - 31) * VOX - 1.0, 10 * VOX + hop * 0.3, 0));
    this.person("gun1", GUN1, gp, v, t, { facing: "side", expr, seed: 2 });
    const dp = this.truckG.localToWorld(v3((21 - 31) * VOX, 0.3, 0.35));
    this.person("driver", GUN2, dp, v, t, { facing: "side", seed: 10 });
    void T;
  }

  /** muzzle flash at the gun's muzzle */
  muzzle(gun: THREE.Group, _cam: THREE.Camera, _v: View) {
    gun.updateMatrixWorld(true);
    const p = gun.children[0].localToWorld(v3((31 - 15.5) * VOX, 9.5 * VOX, 0.5 * VOX));
    this.flash.visible = true; this.flash.position.copy(p); this.flash.scale.setScalar(0.8 + 0.4 * Math.random() * 0);
  }

  /** dust puffs around c (radius r), n of them; opacity k; drift = wind (m/s) */
  dustAt(f: number, c: THREE.Vector3, r: number, n: number, _v: View, k = 0.45, drift: [number, number] = [0, 0]) {
    const t = f / FPS;
    let used = 0;
    for (const d of this.dust) {
      if (d.mesh.visible) continue;
      if (used++ >= n) break;
      d.mesh.visible = true;
      const life = 1.2 + hash(d.seed, 1) * 1.2, a = ((t + hash(d.seed, 2) * life) % life) / life;
      d.mesh.position.set(c.x + (hash(d.seed, 3) - 0.5) * r * 2 + drift[0] * a * life, c.y + 0.15 + a * 1.2, c.z + (hash(d.seed, 4) - 0.5) * r * 2 + drift[1] * a * life);
      d.mesh.scale.setScalar(0.5 + a * 1.4); d.mat.opacity = Math.sin(Math.PI * a) * k;
    }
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

export const EmuShort: React.FC = () => {
  void LE;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 3000 }}>
        <Inner />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
