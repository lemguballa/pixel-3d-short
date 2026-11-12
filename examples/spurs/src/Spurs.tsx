// "The Battle of the Golden Spurs" (1302) - pixel-3d-short (1080x1920). One world, sets far apart:
// FIELD (the Groeninge field outside Kortrijk: the Flemish line behind the brook, two dug ditches, the marsh, the French
// army and camp beyond, the town walls behind the Flemish; also the dusk aftermath), GREEN (a village skittles lane),
// CHURCH (the Church of Our Lady inside: the spur wall), CHEXT (outside the church, 1382).
// Shots are anchored to words (timing.ts) and cut 2 frames before their word. Camera budget (SKILL.md "Camera moves"):
// calm by default; compound: tracking the column, an arc on the laughing knights, an iso orbit over the ditches, a crane
// up the spur wall; accents: a crash zoom on "good day" and impact shakes as the horses go down. Violence rule: horses
// and riders fall, nothing is wounded, no blood anywhere; the aftermath is an emptied field.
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
import { SPR_W, SPR_H, PX_M, charFrame, spriteTex, puffTex, hash, blinkAt, Look, Pose, Facing } from "./sprite";
import { horseFrame, HORSE_W, HORSE_H, HorseLook, HorsePose } from "./horsesprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { View, isoView, ISO_FOV, view, applyView, prog, EASE, push, truck, crane, orbit, crashZoom, rack, creep, follow, shake, chain, dolly } from "./cams";
import { facingFor, travel, travelPose, idlePose, talkExpr, keyed, armTo, fall, stagger, V2 } from "./motion";
import { townWall, gateTower, chapel, handcart } from "./strasbourg";
import { pavilion, bannerPole } from "./swabia";
import { spurWall, churchBay, spur, skittleLane, skittlePin, ball, helmDown, shieldDown, lanceDown, bannerDown, chest } from "./flanders";
import { Scatter } from "./scatter";
import { Weather, weatherLight, hardShadows, SkyPreset, SkyLight } from "./weather";
import { W, LE, TOTAL } from "./timing";

export const SPURS_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "fieldIso" | "column" | "line" | "goodday" | "laugh" | "ditchIso" | "charge" | "crash" | "advance"
  | "skittles" | "after" | "church" | "spur" | "return";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["fieldIso", at(1)], ["column", at(2)], ["line", at(3)], ["goodday", at(4)], ["laugh", at(5)], ["ditchIso", at(6)],
  ["charge", at(7)], ["crash", at(8)], ["advance", at(9)], ["skittles", at(10)], ["after", at(11)], ["church", at(12)], ["spur", at(13)],
  ["return", at(14)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// events shared with the sound script
export const GOODDAY = W[4][3] - 3;                         // crash zoom on "good day"
export const FALLS = [W[8][1] - 2, W[8][3] + 2, W[8][6] - 1, W[8][9] + 1];   // horses go down in the crash shot
export const ROLL = W[10][0] + 4;                           // the skittles ball is bowled
export const MUD = W[10][13];                               // ... and dies in the mud ("useless")

// ------------------------------------------------------------------ helpers
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const add = (c: THREE.Vector3, x: number, y: number, z: number) => v3(c.x + x, c.y + y, c.z + z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

const FIELD = v3(0, 0, 0), GREEN = v3(-700, 0, 0), CHURCH = v3(700, 0, 0), CHEXT = v3(1400, 0, 0);
const GL = 2 * 2 * VOX;                                     // field ground level: 2 terrain voxels of 0.18 m = 0.36 m
const G2 = 2 * VOX;
const BALL_R = 3 * VOX;                                     // skittles ball: a 6-voxel sphere                                         // terrain voxel
// the brook and the two ditches (bands along x, z in metres): [z0, z1, depth in voxels, water?]
const CUTS: [number, number, number, boolean][] = [[0.5, 2.4, 2, true], [6.0, 7.4, 2, false], [10.0, 11.4, 2, false]];
const cutAt = (z: number) => CUTS.find(([a, b]) => z >= a && z <= b);

// ------------------------------------------------------------------ cast
const LOOKS: Record<string, Look> = {
  butcher: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "red", bottom: "wood", shoes: "dwood", beard: true, apron: "white", hat: { kind: "kettle", ramp: "grey" }, weapon: "goedendag" },
  weaver: { skin: "skin", hair: "hairBl", hairStyle: "short", top: "khaki", bottom: "grey", shoes: "dwood", hat: { kind: "kettle", ramp: "grey" }, weapon: "pike" },
  greeter: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "ochre", bottom: "wood", shoes: "dwood", beard: true, hat: { kind: "kettle", ramp: "grey" }, weapon: "goedendag" },
  knightA: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "blue", bottom: "grey", shoes: "grey", hat: { kind: "greathelm", ramp: "grey", band: "ochre" } },
  knightB: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "slate", bottom: "grey", shoes: "grey", hat: { kind: "greathelm", ramp: "grey" } },
  knightC: { skin: "skin", hair: "hairBl", hairStyle: "short", top: "mustard", bottom: "grey", shoes: "grey", hat: { kind: "greathelm", ramp: "grey", band: "blue" } },
  coif1: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "blue", bottom: "grey", shoes: "grey", hat: { kind: "hood", ramp: "grey" }, beard: true },
  coif2: { skin: "skin", hair: "hairBl", hairStyle: "short", top: "mustard", bottom: "grey", shoes: "grey", hat: { kind: "hood", ramp: "grey" } },
  coif3: { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "slate", bottom: "grey", shoes: "grey", hat: { kind: "hood", ramp: "grey" } },
  french: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "blue", bottom: "grey", shoes: "dwood", hat: { kind: "kettle", ramp: "grey" }, belt: "ochre" },
  french2: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "blue", bottom: "wood", shoes: "dwood", hat: { kind: "kettle", ramp: "grey" }, belt: "ochre" },
  watcher: { skin: "skin", hair: "grey", hairStyle: "short", top: "ochre", bottom: "wood", shoes: "dwood", beard: true },
  hanger1: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "khaki", bottom: "wood", shoes: "dwood" },
  hanger2: { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "red", bottom: "grey", shoes: "dwood", apron: "white" },
  vil1: { skin: "skin", hair: "hairBl", hairStyle: "long", top: "green", bottom: "green", shoes: "dwood", dress: true, hat: { kind: "veil", ramp: "cream" } },
  vil2: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "khaki", bottom: "wood", shoes: "dwood" },
};
// the Flemish militia: craftsmen in their own clothes and padded coats, kettle hats, goedendags and pikes
const MILITIA_TOPS = ["khaki", "ochre", "red", "grey", "wood", "slate", "green", "cream", "mustard", "plaster"] as const;
for (let i = 0; i < 20; i++) {
  const top = MILITIA_TOPS[i % MILITIA_TOPS.length];
  LOOKS["mil" + i] = { skin: hash(i, 1) < 0.25 ? "skin2" : "skin", hair: (["hairBr", "hairBk", "hairBl"] as const)[i % 3], hairStyle: hash(i, 2) < 0.2 ? "bald" : "short", top, bottom: hash(i, 3) < 0.5 ? "wood" : "grey", shoes: "dwood", beard: hash(i, 4) < 0.45, hat: hash(i, 5) < 0.75 ? { kind: "kettle", ramp: "grey" } : undefined, weapon: i % 3 === 0 ? "pike" : "goedendag", apron: i % 7 === 3 ? "white" : undefined };
  LOOKS["dig" + i] = { ...LOOKS["mil" + i], weapon: "spade", hat: undefined };
}
// French knights' horses: caparisons in the knights' colours (no real arms claimed); plain horses for the camp
const HORSES: HorseLook[] = [
  { coat: "wood", mane: "dwood", cloth: "blue", band: "ochre" }, { coat: "dwood", mane: "ink", cloth: "slate", band: "white" },
  { coat: "grey", mane: "stone", cloth: "mustard", band: "blue" }, { coat: "wood", mane: "dwood", cloth: "blue", band: "white" },
  { coat: "dwood", mane: "ink", cloth: "green", band: "ochre" }, { coat: "wood", mane: "dwood", cloth: "purple", band: "ochre" },
];
const PLAIN: HorseLook[] = [{ coat: "wood", mane: "dwood" }, { coat: "dwood", mane: "ink" }, { coat: "grey", mane: "stone" }];
const KNIGHTS = ["knightA", "knightB", "knightC"];

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; roll: number };
const makeActor = (root: THREE.Object3D, w: number, h: number): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * PX_M, h * PX_M), mat);
  mesh.geometry.translate(0, (h * PX_M) / 2, 0); mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false;
  root.add(mesh);
  return { mesh, mat, dmat, roll: 0 };
};

// ------------------------------------------------------------------ light presets (11 July: summer)
const LIGHTS: Record<string, SkyLight> = {
  day: { lit: [1.7, 1.52, 1.22], shade: [0.42, 0.42, 0.56], lift: [0.05, 0.05, 0.06], top: "#4f84c8", hor: "#e8e2cc", fog: ["#d2d4c4", 60, 380], sun: 2.6 },
  dusk: { lit: [1.6, 1.12, 0.78], shade: [0.3, 0.28, 0.44], lift: [0.04, 0.035, 0.05], top: "#3a4c7c", hor: "#e8a06c", fog: ["#b8907c", 40, 260], sun: 2.0 },
  grey: { lit: [1.3, 1.3, 1.32], shade: [0.44, 0.45, 0.55], lift: [0.05, 0.05, 0.06], top: "#7a8496", hor: "#c8ccd0", fog: ["#b8bcc0", 50, 300], sun: 1.9 },
  interior: { lit: [1.5, 1.34, 1.08], shade: [0.36, 0.32, 0.34], lift: [0.04, 0.035, 0.035], top: "#2a2420", hor: "#2a2420", fog: ["#2a2420", 200, 900], sun: 2.0 },
};
const SUN = v3(-0.45, 0.8, 0.55).normalize();
const SUN_LOW = v3(0.7, 0.28, 0.65).normalize();        // dusk sun low in the west-south-west
const WIN = v3(-0.5, 0.5, 0.7).normalize();

// lens points: nothing big may stand near these
const LENS = [v3(-6, 0, 3), v3(0, 0, 3.6), v3(2.5, 0, 4.4), v3(1, 0, 2.6), v3(-1, 0, 2.6), v3(1.4, 0, 26.5), v3(0.8, 0, -11.5), v3(-2, 0, 16), v3(14, 0, 31.5), v3(5.9, 0, 24), v3(5.9, 0, 18), v3(5.9, 0, 12)];

// ------------------------------------------------------------------ the world
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.5);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather;
  A: Actor[] = []; H: Actor[] = [];
  debris: THREE.Object3D[] = []; ballO: THREE.Object3D; pins: THREE.Object3D[] = []; chestO: THREE.Object3D; cartO: THREE.Object3D;
  puffs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private na = 0; private nh = 0; private np = 0;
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
    const place = (g: VoxelGrid, p: THREE.Vector3, ry = 0, s = 1, seed = 3) => { const o = g.object(this.vmat, seed); o.position.copy(p); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o; };
    const tile = (key: string, cols: string[], noise: (x: number, y: number) => number) => spriteTex(key, 16, 16, (p) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
    }, true);
    const GRs = RAMPS.grass, MO = RAMPS.moss, PE = RAMPS.peat, WA = RAMPS.water, WH = RAMPS.wheat, SV = RAMPS.silver;
    const meadowT = tile("s|meadow", [GRs[1], GRs[1], MO[2], GRs[1], MO[1], GRs[2], GRs[1], MO[2]], (x, y) => hash(x * 0.61 + 2, y * 0.43));   // low contrast, no neon
    const waterT = tile("s|water", [WA[1], WA[2], WA[2], WA[1], WA[3]], (x, y) => (y % 6 === 0 && hash(Math.floor(x / 3), y) < 0.5 ? 0.95 : 0.6 * hash(x * 0.9 + 5, y)));
    const roadT = tile("s|road", [PE[3], PE[2], SV[2], PE[3], WH[1]], (x, y) => hash(Math.floor(x / 2) * 0.83 + 7, Math.floor(y / 2) * 0.29));
    const floorT = tile("s|floor", [SV[2], SV[3], SV[2], RAMPS.stone[3]], (x, y) => (x % 8 === 0 || y % 8 === 0 ? 0 : 0.3 + 0.7 * hash(x >> 3, y >> 3)));
    const ground = (w: number, d: number, x: number, z: number, tex: THREE.Texture, y = 0, rep = 16 * VOX) => {
      const t = tex.clone(); t.repeat.set(w / rep, d / rep); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t }))); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; R.add(m); return m;
    };

    // ---------------- FIELD: marsh terrain with the brook and two ditches carved in (0.18 m voxels)
    {
      const X0 = -44, X1 = 44, Z0 = -14, Z1 = 26, nx = Math.round((X1 - X0) / G2), nz = Math.round((Z1 - Z0) / G2);
      const g = new VoxelGrid(nx, 3, nz);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const x = X0 + (i + 0.5) * G2, z = Z0 + (k + 0.5) * G2, cut = cutAt(z);
        const n = hash(Math.floor(i / 3) * 0.71 + 3, Math.floor(k / 3) * 0.37), wet = hash(Math.floor(x / 4), Math.floor(z / 4)) < 0.12;
        if (cut) { if (!cut[3]) g.set(i, 0, k, n < 0.5 ? PE[2] : PE[1]); continue; }            // ditch bottom (brook: water plane)
        const top = 2;
        for (let y = 0; y < top; y++) g.set(i, y, k, y === top - 1 ? (wet ? (n < 0.5 ? PE[3] : MO[1]) : n < 0.55 ? GRs[1] : n < 0.8 ? MO[2] : n < 0.93 ? MO[1] : GRs[2]) : PE[2]);
      }
      place(g, add(FIELD, (X0 + X1) / 2, 0, (Z0 + Z1) / 2), 0, 2, 3);
      ground(88, 1.9, FIELD.x, FIELD.z + 1.45, waterT, 0.14, 12 * VOX);
      // the meadow round the carved terrain (never over it: a plane on top hid the brook and the ditches)
      ground(600, 286, FIELD.x, FIELD.z - 157, meadowT, GL - 0.02); ground(600, 274, FIELD.x, FIELD.z + 163, meadowT, GL - 0.02);
      ground(256, 40, FIELD.x - 172, FIELD.z + 6, meadowT, GL - 0.02); ground(256, 40, FIELD.x + 172, FIELD.z + 6, meadowT, GL - 0.02);
      ground(4, 40, FIELD.x + 30, FIELD.z + 45, roadT, GL);                               // the road the column takes
      // Kortrijk behind the Flemish: wall, gate, the church
      place(townWall(160, 70), add(FIELD, -20, GL, -52), 0, 1, 4); place(townWall(160, 70), add(FIELD, 26, GL, -52), 0, 1, 5);
      place(gateTower(), add(FIELD, 3, GL, -51), 0, 1, 6);
      place(chapel(54, 90, 60), add(FIELD, -14, GL, -62), 0, 1.4, 7);
      // the French camp beyond
      for (let i = 0; i < 9; i++) place(pavilion(15 + (i % 3) * 3, i % 2 ? "cream" : "khaki", i === 4 ? "blue" : undefined), add(FIELD, -24 + i * 6 + hash(i, 1) * 2, GL, 58 + (i % 2) * 5), hash(i, 2) * 6, 1, 20 + i);
      for (let i = 0; i < 5; i++) place(bannerPole(i % 2 ? "blue" : "mustard", "ochre"), add(FIELD, -16 + i * 8, GL, 52), 0, 1, 30 + i);
      // the aftermath debris (shown only at dusk)
      const D: [VoxelGrid, number, number, number][] = [[helmDown(), -2.2, 4.4, 0.3], [shieldDown(1), 1.5, 4.0, 1.2], [lanceDown(46), -3, 3.4, 0.25], [helmDown(), 3.2, 8.4, 2.0], [shieldDown(2, "slate", "white"), -1.4, 8.6, 2.5],
        [lanceDown(40), 0.5, 9.0, 1.9], [bannerDown(), 2.6, 12.6, 0.4], [shieldDown(3, "mustard", "blue"), -3.6, 13.2, 0.9], [lanceDown(50), -0.8, 14, 2.8], [helmDown(), 0.4, 15.8, 1.0]];
      for (const [gd, x, z, ry] of D) { const o = place(gd, add(FIELD, x, GL, z), ry, 1, 40); o.visible = false; this.debris.push(o); }
      new Scatter(R, this.vmat).fill({ center: add(FIELD, 0, GL, 10), size: [80, 70] }, "bog", { seed: 5, density: 0.55, lenses: LENS, where: (_x, z) => !cutAt(z - FIELD.z) && (z - FIELD.z > 13 || z - FIELD.z < -6) });
    }

    // ---------------- GREEN: a village skittles lane
    ground(200, 200, GREEN.x, GREEN.z, meadowT, 0);
    place(skittleLane(120, 34), add(GREEN, 0, 0, 0), 0, 1, 50);
    this.ballO = place(ball(), add(GREEN, -5, 0.1 + BALL_R, 0), 0, 1, 51);
    this.ballO.children.forEach((c) => (c.position.y = -BALL_R));       // pivot at the ball's centre (grid origin = base): rolls, never bounces
    for (let i = 0; i < 6; i++) this.pins.push(place(skittlePin(), add(GREEN, 4.6 + (i % 3) * 0.3, 0.1, -0.35 + Math.floor(i / 3) * 0.4 + (i % 3) * 0.1), 0, 1, 52 + i));
    new Scatter(R, this.vmat).fill({ center: GREEN, radius: 30 }, "meadow", { seed: 9, density: 0.6, keepOut: [{ a: add(GREEN, -7, 0, 0), b: add(GREEN, 7, 0, 0), r: 2.2 }] });

    // ---------------- CHURCH: the spur wall between nave bays
    ground(40, 40, CHURCH.x, CHURCH.z, floorT, 0, 12 * VOX);
    place(spurWall(12, 8, 0, 3), add(CHURCH, 0, 0, -2), 0, 1, 60);
    place(churchBay(), add(CHURCH, -7.4, 0, -2.1), 0, 1, 61); place(churchBay(), add(CHURCH, 7.4, 0, -2.1), 0, 1, 62);
    { const o = place(spur(), add(CHURCH, 0.15, 1.36, 1.2), 0, 1, 63); o.rotation.set(Math.PI / 2, 0, 0.25); }   // the close-up spur hangs upright
    const peg2 = new VoxelGrid(4, 2, 2); peg2.box(0, 0, 0, 4, 2, 2, RAMPS.wood[2]); place(peg2, add(CHURCH, 0.12, 1.33, 1.08), 0, 1, 65);


    // ---------------- CHEXT: outside the church, 1382: the cart, the chest
    ground(200, 200, CHEXT.x, CHEXT.z, meadowT, 0); ground(80, 3.4, CHEXT.x + 30, CHEXT.z + 4, roadT, 0.01);
    place(chapel(54, 90, 60), add(CHEXT, -6, 0, -12), 0, 1.4, 70);
    this.cartO = place(handcart(), add(CHEXT, 2, 0, 4), -Math.PI / 2, 1, 71);   // handles to -x: pushed toward +x
    this.chestO = place(chest(), add(CHEXT, 0, 0.8, 0), 0, 1, 72);
    new Scatter(R, this.vmat).fill({ center: CHEXT, radius: 30 }, "town", { seed: 11, density: 0.7, keepOut: [{ a: add(CHEXT, -6, 0, -6), b: add(CHEXT, 2, 0, 4), r: 2.0 }, { a: add(CHEXT, -2, 0, 4), b: add(CHEXT, 40, 0, 4), r: 2.4 }, { p: add(CHEXT, -5.5, 0, 11), r: 3 }] });

    for (let i = 0; i < 46; i++) this.A.push(makeActor(R, SPR_W, SPR_H));
    for (let i = 0; i < 26; i++) this.H.push(makeActor(R, HORSE_W, HORSE_H));
    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(0.55, 0.47, 0.38) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.puffs.push({ mesh, mat });
    }
    this.weather = new Weather(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 300;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    R.add(this.sun, this.sun.target);
  }

  setLight(name: string, sky: SkyPreset | null, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN, shadowR = 24, gain = 1) {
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
  /** a horse (with or without rider); dist = metres travelled (feet locked: walk 2.6 m / gallop 5.5 m per cycle) */
  horse(hi: number, pos: THREE.Vector3, v: View, heading: V2, o: { gait?: "walk" | "gallop"; dist?: number; pose?: HorsePose["pose"]; rider?: HorsePose["rider"]; roll?: number } = {}) {
    if (this.nh >= this.H.length) return;
    const a = this.H[this.nh++], fd = facingFor(heading, pos, v, { three: false });
    const gait = o.gait ?? "walk", steps = gait === "gallop" ? 6 : 8, cyc = gait === "gallop" ? 5.5 : 2.6;
    const frame = o.dist === undefined ? -1 : Math.floor((o.dist / cyc) * steps);
    const tx = horseFrame(`h${hi % 6}`, o.rider ? HORSES[hi % HORSES.length] : PLAIN[hi % PLAIN.length], { facing: fd.facing as "side" | "front" | "back", mirror: fd.mirror, frame, gait, pose: o.pose, rider: o.rider });
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos);
    a.roll = (o.roll ?? 0) * (fd.facing === "side" ? (fd.mirror ? -1 : 1) : 1);            // nose-down pitch reads in side view
  }
  /** the Flemish line: two ranks along x at z0, facing +z; men shift and breathe; advance = metres stepped forward */
  militia(O: THREE.Vector3, v: View, t: number, o: { z0?: number; x0?: number; x1?: number; advance?: number; tl?: number; level?: boolean; skip?: (i: number) => boolean } = {}) {
    const z0 = o.z0 ?? -3, x0 = o.x0 ?? -14, x1 = o.x1 ?? 14;
    let i = 0;
    for (let rank = 0; rank < 2; rank++) for (let x = x0; x <= x1; x += 1.05) {
      const k = i++; if (o.skip && o.skip(k)) continue;
      const jitter = (hash(k, 7) - 0.5) * 0.25, zr = z0 - rank * 1.2 + jitter;
      let dz = 0, pose: Partial<Pose> = {};
      if (o.advance !== undefined && o.tl !== undefined) {
        const tr = travel([[0, 0], [0, o.advance]], o.tl, { t0: 0.15 + stagger(k, 0.25), speed: 1.4 });
        dz = tr.pos.z; pose = travelPose(tr);
      }
      const look = "mil" + (k % 20), lv = o.level && LOOKS[look].weapon === "pike" && rank === 0;
      this.person(look, add(O, x + (rank ? 0.5 : 0), GL, zr + dz), v, t, { heading: [0, 1], seed: 100 + k, pose: { ...pose, arm: lv ? "mid" : pose.arm } });
    }
  }
  puff(c: THREE.Vector3, t: number, t0: number, n: number, size = 0.9, seed = 1) {
    const tau = t - t0; if (tau < 0 || tau > 1.4) return;
    for (let j = 0; j < n; j++) {
      if (this.np >= this.puffs.length) return;
      const d = this.puffs[this.np++], q = tau / 1.4; d.mesh.visible = true;
      d.mesh.position.set(c.x + (hash(seed + j, 3) - 0.5) * 1.6 * (0.3 + q), c.y + 0.3 + q * 0.9, c.z + (hash(seed + j, 4) - 0.5) * 1.2);
      d.mesh.scale.setScalar(size * (0.5 + q)); d.mat.opacity = 0.55 * (1 - q);
    }
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = prog(f, a, b), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of [...this.A, ...this.H]) ac.mesh.visible = false;
    for (const d of this.puffs) d.mesh.visible = false;
    this.na = 0; this.nh = 0; this.np = 0; this.cInf = 7;
    this.debris.forEach((o) => (o.visible = id === "after"));
    let v: View;

    switch (id) {
      case "hook": {                                                          // a butcher and a weaver in the Flemish line
        const B = add(FIELD, 0, GL, -2.2);
        v = push(view(add(B, 0.7, 1.15, 6.2), add(B, 0, 1.25, 0), 42), u, 1.2, EASE.out);
        this.setLight("day", "partly", scene, B, SUN, 20);
        this.person("butcher", B, v, t, { heading: [0, 1], seed: 1, pose: { gaze: 0 } });
        this.person("weaver", add(B, 1.1, 0, -0.15), v, t, { heading: [-0.2, 1], seed: 2 });
        this.militia(FIELD, v, t, { skip: (i) => i === 13 || i === 14 });
        break;
      }
      case "fieldIso": {                                                      // the Groeninge field: the town, the brook, the ditches, two armies
        v = isoView(add(FIELD, 0, 0, 14 - 3 * EASE.inOut(u)), 62 - 4 * EASE.inOut(u), [0.5, 0.95, 1]);
        this.setLight("day", "fair", scene, add(FIELD, 0, 0, 10), SUN, 60);
        this.militia(FIELD, v, t);
        for (let i = 0; i < 18; i++) this.horse(i, add(FIELD, -12 + (i % 9) * 3 + hash(i, 1), GL, 30 + Math.floor(i / 9) * 4), v, [0, -1], { rider: { look: LOOKS[KNIGHTS[i % 3]], key: KNIGHTS[i % 3], lance: "up" } });
        break;
      }
      case "column": {                                                        // the king's finest knights ride out
        const lead = (tt: number) => add(FIELD, 18 + 1.6 * (tt - a / FPS), GL, 45);
        v = follow(lead, t, { offset: [8.0, 1.8, 3.0], lookUp: 1.9, lag: 0.3, lead: 0.4, fov: 42 });   // nearly along the column: it recedes behind the lead
        this.setLight("day", "fair", scene, lead(t), SUN, 22);
        for (let i = 0; i < 5; i++) {
          const d = 1.6 * tl + 30 - i * 4.2, p = add(FIELD, -12 + d, GL, 45 + (i % 2) * 0.6);
          this.horse(i, p, v, [1, 0], { gait: "walk", dist: d, rider: { look: LOOKS[KNIGHTS[i % 3]], key: KNIGHTS[i % 3], lance: "up" } });
        }
        break;
      }
      case "line": {                                                          // along the Flemish line: craftsmen with pikes and goedendags
        const base = view(add(FIELD, -3.2, 1.3, 3.3), add(FIELD, -3.2, 1.2, -3), 42);
        v = truck(base, u, 2.4, EASE.inOut);
        this.setLight("day", "partly", scene, add(FIELD, -2, 0, -3), SUN, 20);
        this.militia(FIELD, v, t);
        break;
      }
      case "goodday": {                                                       // "Its name means good day": a polite nod
        const M = add(FIELD, 2.6, GL, -1.9);
        let vv = view(add(M, 0.25, 1.2, 5.4), add(M, 0, 1.45, 0), 40);
        vv = crashZoom(vv, prog(f, GOODDAY, GOODDAY + 6), 1.6, EASE.out);
        v = vv;
        this.setLight("day", "partly", scene, M, SUN, 16);
        const kp = keyed([{ t: 0, arm: "down" }, { t: (GOODDAY - 6) / FPS, arm: "mid", crouch: -1 }, { t: (GOODDAY - 2) / FPS, arm: "up", crouch: 0 }, { t: (GOODDAY + 14) / FPS, nod: 1, expr: "happy" }, { t: (GOODDAY + 24) / FPS, nod: 0 }], t);
        this.person("greeter", M, v, t, { heading: [0, 1], seed: 5, pose: kp });
        this.militia(FIELD, v, t, { skip: (i) => i === 16 });
        break;
      }
      case "laugh": {                                                         // the knights are not worried
        const c = add(FIELD, 12, GL, 38);
        v = orbit({ center: c, r: 6.6, h: 1.4, a0: 168, a1: 196, u, lookY: 1.1, fov: 42 });
        this.setLight("day", "fair", scene, c, SUN, 18);
        const laughs = (s: number) => keyed([{ t: 0, expr: "smug" }, { t: (W[5][3] - 2) / FPS + s, expr: "happy", crouch: 1 }, { t: (W[5][3] + 4) / FPS + s, crouch: 0 }], t);
        this.person("coif1", add(c, -0.9, 0, 0.2), v, t, { heading: [0, -1], seed: 11, pose: { ...laughs(0), arm: f > W[5][9] - 4 ? "point" : "down" } });
        this.person("coif2", add(c, 0.15, 0, -0.25), v, t, { heading: [0.2, -1], seed: 12, pose: laughs(0.1) });
        this.person("coif3", add(c, 1.1, 0, 0.3), v, t, { heading: [-0.3, -1], seed: 13, pose: laughs(0.2) });
        this.horse(0, add(c, -2.6, 0, 2.4), v, [1, 0.2], { pose: "stand" }); this.horse(1, add(c, 2.8, 0, 2.6), v, [-1, 0.1], { pose: "graze" });
        break;
      }
      case "ditchIso": {                                                      // the ground: marsh, the brook, fresh ditches
        const ang = (30 - 22 * EASE.inOut(u)) * Math.PI / 180;
        v = isoView(add(FIELD, 0, 0, 6.5), 19 - 1.5 * EASE.inOut(u), [Math.sin(ang), 0.95, Math.cos(ang)]);
        this.setLight("day", "fair", scene, add(FIELD, 0, 0, 6), SUN, 22);
        for (let i = 0; i < 8; i++) {                                         // diggers finishing the far ditch
          const dig = Math.floor(t * 1.6 + hash(i, 3) * 3) % 2;
          this.person("dig" + i, add(FIELD, -6 + i * 1.7, GL, 12.1 + (i % 2) * 0.3), v, t, { heading: [0, -1], seed: 60 + i, pose: { crouch: dig ? 2 : 0, arm: dig ? "down" : "mid" } });
        }
        this.militia(FIELD, v, t);
        break;
      }
      case "charge": {                                                        // the knights charge
        const z = (tt: number) => 30 - 6.5 * Math.max(0, tt - a / FPS);
        const lead = (tt: number) => add(FIELD, 0.5, GL, z(tt));
        v = follow(lead, t, { offset: [5.4, 1.4, -6.4], lookUp: 1.4, lag: 0.25, lead: 0.15, fov: 42 });
        this.setLight("day", "fair", scene, lead(t), SUN, 22);
        for (let i = 0; i < 7; i++) {
          const zz = z(t) + 2.2 + i * 1.1 + (i % 2) * 0.8 - 2.2, x = 0.5 - (i % 3) * 1.8 - Math.floor(i / 3) * 0.5;
          this.horse(i, add(FIELD, x, GL, zz), v, [0, -1], { gait: "gallop", dist: 30 - zz, rider: { look: LOOKS[KNIGHTS[i % 3]], key: KNIGHTS[i % 3], lance: "couched" } });
        }
        break;
      }
      case "crash": {                                                         // into the ditches; the pike wall holds
        const base = view(add(FIELD, 1.4, GL + 2.6, 26.5), add(FIELD, -0.2, GL + 0.4, 4), 42);
        let vv = push(base, u, 2.0, EASE.out);
        for (const fq of FALLS) vv = shake(vv, t, fq / FPS, { amp: 0.05, dur: 0.35 });
        v = vv;
        this.setLight("day", "fair", scene, add(FIELD, 0, 0, 9), SUN, 22);
        this.militia(FIELD, v, t, { level: true });
        for (let i = 0; i < 8; i++) {
          const tf = (FALLS[i % 4] + Math.floor(i / 4) * 9) / FPS, x = -4.2 + i * 1.25, zStart = 16 + hash(i, 2) * 2.5;
          const dz = 6.5 * Math.max(0, t - a / FPS), zz = Math.max(i < 4 ? 10.6 : 6.6, zStart - dz);
          const rider = { look: LOOKS[KNIGHTS[i % 3]], key: KNIGHTS[i % 3], lance: "couched" as const };
          if (t < tf) this.horse(i, add(FIELD, x, GL, zz), v, [0, -1], { gait: "gallop", dist: 30 - zz, rider });
          else {
            const q = clamp01((t - tf) / 0.45), sink = 0.55 * q * q;
            const down = t - tf > 0.6;
            this.horse(i, add(FIELD, x, GL - sink, zz), v, down ? [i % 2 ? 1 : -1, -0.2] : [0, -1], down ? { pose: "down" } : { gait: "gallop", dist: 30 - zz, roll: -0.5 * q });
            const fl = fall(t, tf + 0.05, { dir: i % 2 ? 1 : -1, dur: 0.4 });
            this.person(KNIGHTS[i % 3], add(FIELD, x + (i % 2 ? 0.4 : -0.4) * clamp01((t - tf) / 0.4), GL - 0.3 * clamp01((t - tf) / 0.5), zz - 1.2 * clamp01((t - tf) / 0.4)), v, t, { facing: "back", seed: 30 + i, idle: false, roll: fl.roll, pose: { arm: fl.arm } });
            this.puff(add(FIELD, x, GL - 0.2, zz), t, tf + 0.25, 3, 1.0, i * 7);
          }
        }
        break;
      }
      case "advance": {                                                       // then the townsmen pushed forward
        const base = view(add(FIELD, 0.8, 2.6, -11.5), add(FIELD, 0.2, 0.8, 6), 44);
        v = dolly(base, u, 1.8, EASE.inOut);
        this.setLight("day", "fair", scene, add(FIELD, 0, 0, -2), SUN, 20);
        this.militia(FIELD, v, t, { advance: 2.6, tl });
        break;
      }
      case "skittles": {                                                      // like a bowling ball: fast on planks, stuck in the mud
        v = isoView(add(GREEN, 0.4 - 0.4 * EASE.inOut(u), 0, 0), 7.5, [-1, 0.85, 0.3]);
        this.setLight("day", "fair", scene, GREEN, SUN, 14);
        const t0 = ROLL / FPS, tm = (MUD - 18) / FPS;                          // reaches the mud ~0.6 s before "useless"
        const x0 = -5.2, xm = 2.2;
        let x: number;
        if (t < t0) x = x0; else if (t < tm) x = x0 + (xm - x0) * ((t - t0) / (tm - t0)); else x = xm + 0.7 * (1 - Math.exp(-(t - tm) * 5));
        const sink = t > tm ? Math.min(0.12, (t - tm) * 0.25) : 0;
        this.ballO.position.set(GREEN.x + x, 0.1 + BALL_R - sink, GREEN.z); this.ballO.rotation.z = -(x - x0) / BALL_R;
        this.person("vil1", add(GREEN, -6.2, 0, -1.4), v, t, { heading: [1, 0.2], seed: 80, pose: { arm: t > t0 - 0.3 && t < t0 + 0.2 ? "mid" : "down", expr: t > tm + 0.4 ? "sad" : "neutral" } });
        this.person("vil2", add(GREEN, -6.6, 0, 1.4), v, t, { heading: [1, -0.2], seed: 81, pose: { expr: t > tm + 0.4 ? "shock" : "neutral" } });
        break;
      }
      case "after": {                                                         // dusk: the emptied field
        const base = view(add(FIELD, -6.0, GL + 1.6, 3.0), add(FIELD, 1.0, GL + 0.4, 13), 42);
        v = push(base, u, -1.6, EASE.inOut);
        this.setLight("dusk", "clear", scene, add(FIELD, 0, 0, 8), SUN_LOW, 22, 0.95);
        this.horse(3, add(FIELD, 3.8, GL, 17.5), v, [-1, -0.3], { pose: "graze" });
        break;
      }
      case "church": {                                                        // the spurs hung in the church
        const base = view(add(CHURCH, 0.3, 1.4, 7.8), add(CHURCH, 0, 1.3, -1), 42);
        v = crane(base, u, 3.4, 3.2, EASE.inOut);
        this.setLight("interior", null, scene, CHURCH, WIN, 10);
        this.person("hanger1", add(CHURCH, -0.8, 0, -0.9), v, t, { heading: [0, -1], seed: 90, pose: { arm: armTo(t, (a + 12) / FPS, true) } });
        this.person("hanger2", add(CHURCH, 0.9, 0, -0.8), v, t, { heading: [0.1, -1], seed: 91, pose: { arm: Math.floor(tl * 0.8) % 2 ? "mid" : "up" } });
        break;
      }
      case "spur": {                                                          // one gilded spur on its peg
        const S = add(CHURCH, 0.15, 1.25, 1.2);
        const base = view(add(CHURCH, 0.4, 1.36, 2.4), S, 26);
        v = creep(base, u, 0.1);
        v.focus = rack(3.4, v.pos.distanceTo(S), prog(f, a + 4, a + 34));
        this.cInf = 8;
        this.setLight("interior", null, scene, CHURCH, WIN, 8);
        break;
      }
      default: {                                                              // 1382: the French come back and take the spurs home
        const away = W[15][0] - 2;
        const base = view(add(CHEXT, -5.5, 1.5, 11), add(CHEXT, 1.5, 1.0, 2.5), 42);
        v = chain([[0, 0.5, (q) => push(base, q, 1.2, EASE.out)], [0.5, 1, (q) => push(push(base, 1, 1.2, EASE.out), q, -3.0, EASE.inOut)]], u);
        this.setLight("grey", "overcast", scene, CHEXT, SUN, 20);
        // two soldiers carry the chest from the church door to the cart, load it, then push the cart away along the road
        const w1 = travel([[-1.8, 1.6], [-1.4, 4.0], [0.3, 4.0]], tl, { t0: 0.0, speed: 1.4 });   // ends at the cart's tail, already in pushing places
        const load = w1.arrived && tl - w1.tArrive > 0.45, tp = Math.max(0, tl - w1.tArrive - 0.45);   // tArrive is in the shot clock (tl)   // loading follows their arrival (no teleport)
        const cartX = 2 + (load ? 1.2 * tp * Math.min(1, tp) : 0);
        this.cartO.position.set(CHEXT.x + cartX, 0, CHEXT.z + 4);
        if (!load) {
          const c = add(CHEXT, w1.pos.x, 0, w1.pos.z);
          // carried side by side (across the walk), so at the cart they already stand where they push from
          const side: V2 = [-w1.heading[1], w1.heading[0]], lift = w1.arrived ? clamp01((tl - w1.tArrive) / 0.4) : 0;
          const cartPos = add(CHEXT, cartX, 0.68, 4);
          this.chestO.position.copy(add(c, 0, 0.62, 0).lerp(cartPos, EASE.inOut(lift))); this.chestO.position.y += 0.25 * Math.sin(Math.PI * lift);
          this.chestO.rotation.y = Math.PI / 2;
          this.person("french", add(c, side[0] * 0.45 - 0.0, 0, side[1] * 0.45), v, t, { heading: w1.moving ? w1.heading : [1, 0], seed: 95, idle: false, pose: { ...travelPose(w1), arm: "hold" } });
          this.person("french2", add(c, -side[0] * 0.45, 0, -side[1] * 0.45), v, t, { heading: w1.moving ? w1.heading : [1, 0], seed: 96, idle: false, pose: { ...travelPose(w1), arm: "hold" } });
        } else {
          this.chestO.position.set(CHEXT.x + cartX, 0.68, CHEXT.z + 4); this.chestO.rotation.y = Math.PI / 2;
          for (let i = 0; i < 2; i++) this.person(i ? "french2" : "french", add(CHEXT, cartX - 1.7, 0, 4.45 - i * 0.9), v, t, { heading: [1, 0], seed: 95 + i, idle: false, pose: { frame: Math.floor(((cartX - 2) / 0.75) * 8) % 8, steps: 8, arm: "hold", lean: 1 } });
        }
        this.person("watcher", add(CHEXT, -3.4, 0, 1.4), v, t, { heading: [1, 0.3], seed: 97, pose: { arm: "hold", expr: f >= away ? "sad" : "neutral" } });
      }
    }
    const isIso = v.fov === ISO_FOV;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : id === "spur" ? 0.02 : 0.1;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    this.weather.update(f, cam, this.skyP, { sunDir: this.sunDir, hor: untone(this.Lcur.hor), seed: k + 1 });
    for (const ac of [...this.A, ...this.H]) if (ac.mesh.visible) {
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

export const SpursShort: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 3000 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
