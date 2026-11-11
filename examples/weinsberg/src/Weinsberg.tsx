// "The Women of Weinsberg" (1140) - pixel-3d-short (1080x1920). One world, sets far apart:
// HILL (winter 1140: the castle on its hill, a switchback path down the south face, the royal camp at the foot, the
// courtyard inside the walls), RUIN (the same hill today: the ruin in summer vines), ROOM (a monk's writing room).
// Shots are anchored to words (timing.ts from the voice) and cut 2 frames before their word.
// First short under the 2026-11-12 rules (SKILL.md "Camera moves" / "Character motion"): calm by default, a crane
// reveal on the hook, two slow arcs, a slow iso orbit over the ruin, ONE dolly zoom (the king sees what is coming down
// the hill), ONE crash zoom (luggage). Stride-locked walks, the piggyback carry (carry.ts), anticipation and settle.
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
import { SPR_W, SPR_H, PX_M, charFrame, hash, blinkAt, Look, Pose, Facing } from "./sprite";
import { carryFrame, CARRY_H, Rider } from "./carry";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { View, isoView, ISO_FOV, view, applyView, prog, EASE, push, truck, crane, orbit, dollyZoom, crashZoom, rack, creep, glide, follow } from "./cams";
import { facingFor, gaitFrame, travel, travelPose, idlePose, talkExpr, keyed, armTo, waveArm, turnHeading, V2 } from "./motion";
import { writingDesk, ledger, candle } from "./strasbourg";
import { castle, gateLeaf, pavilion, bannerPole, brazier, vineRow, CASTLE } from "./swabia";
import { KIT_LOOKS, WINTER, SUMMER, groundTiles } from "./WeinsbergKit";
import { Scatter } from "./scatter";
import { Weather, weatherLight, hardShadows, SkyPreset, SkyLight } from "./weather";
import { W, LE, TOTAL } from "./timing";

export const WEINSBERG_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "setIso" | "king" | "yard" | "envoy" | "agree" | "gate" | "descendIso" | "kingDZ" | "brother" | "laugh"
  | "luggage" | "scribe" | "ruinIso" | "final";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["setIso", at(2)], ["king", at(3)], ["yard", at(4)], ["envoy", at(5)], ["agree", at(6)], ["gate", at(7)],
  ["descendIso", at(8)], ["kingDZ", at(8, 11)], ["brother", at(9)], ["laugh", at(10)], ["luggage", at(11)], ["scribe", at(13)],
  ["ruinIso", at(14)], ["final", at(15)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;
// events shared with the sound script
export const GATE_OPEN = W[7][3] - 8;          // the doors start to swing on "opened"
export const DZ_AT = at(8, 11);                // the dolly zoom on the king
export const CRASH_AT = W[12][2] - 3;          // the crash zoom on "luggage"
export const LAUGH_AT = W[10][3] - 3;          // the king laughs

// ------------------------------------------------------------------ helpers
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const add = (c: THREE.Vector3, x: number, y: number, z: number) => v3(c.x + x, c.y + y, c.z + z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sstep = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// set origins (the sky follows the camera in update(), so far cuts are safe)
const HILL = v3(0, 0, 0), RUIN = v3(700, 0, 0), ROOM = v3(1400, 0, 0);

// ------------------------------------------------------------------ the hill (local coordinates, metres)
const TOP = 13.0, G = 2 * VOX;                                     // plateau height, terrain voxel (0.18 m)
const hillRaw = (x: number, z: number) => {
  const r = Math.hypot(x / 1.15, z);
  const h = TOP * (1 - sstep(10.5, 36, r));
  return r > 10.5 && r < 36 ? h + 0.35 * Math.sin(x * 0.21 + z * 0.13) * Math.sin((Math.PI * (r - 10.5)) / 25.5) : h;
};
/** the switchback path from the gate down the south face to the camp and on south (x, z) */
const PATH: V2[] = [[0, 8.7], [0, 11.0], [-13.2, 9.6], [-16.9, 10.3], [14.5, 18.0], [19.2, 18.6], [-16.7, 25.1], [-15.5, 29.0], [-4.6, 37], [0, 44], [1, 62]];
const SEGL = PATH.slice(1).map((p, i) => Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]));
const PATH_LEN = SEGL.reduce((a, b) => a + b, 0);
/** point + heading at arclength s along PATH (local) */
const pathAt = (s: number): { x: number; z: number; hd: V2 } => {
  let i = 0, r = Math.max(0, Math.min(PATH_LEN, s));
  while (i < SEGL.length - 1 && r > SEGL[i]) { r -= SEGL[i]; i++; }
  const A = PATH[i], B = PATH[i + 1], k = r / SEGL[i];
  return { x: A[0] + (B[0] - A[0]) * k, z: A[1] + (B[1] - A[1]) * k, hd: [(B[0] - A[0]) / SEGL[i], (B[1] - A[1]) / SEGL[i]] };
};
/** distance from (x, z) to the path polyline */
const pathDist = (x: number, z: number) => {
  let d = 1e9;
  for (let i = 0; i < SEGL.length; i++) {
    const A = PATH[i], B = PATH[i + 1], dx = B[0] - A[0], dz = B[1] - A[1];
    const k = clamp01(((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz));
    d = Math.min(d, Math.hypot(x - A[0] - dx * k, z - A[1] - dz * k));
  }
  return d;
};
/** the path surface height (the ribbon) at (x, z) local */
const pathY = (x: number, z: number) => hillRaw(x, z) + 0.03;
/** ground height (local): terrain voxels, the path ribbon, the courtyard */
const groundY = (x: number, z: number) => (pathDist(x, z) < 1.0 ? pathY(x, z) : Math.round(hillRaw(x, z) / G) * G);

// ------------------------------------------------------------------ cast
const LOOKS: Record<string, Look> = { ...KIT_LOOKS };
const WIFE_TOPS = ["green", "rose", "ochre", "blue", "wood", "plush", "khaki", "slate", "red", "mustard", "grey", "cream"] as const;
const VEILS = ["cream", "plaster", "white", "cream"] as const;
const HAIRS = ["hairBr", "hairBk", "hairBl", "hairBr"] as const;
const MEN_TOPS = ["ochre", "slate", "wood", "khaki", "blue", "grey", "green", "red", "dwood", "cream", "plaster", "moss"] as const;
for (let i = 0; i < 16; i++) {
  const top = WIFE_TOPS[i % WIFE_TOPS.length];
  LOOKS["w" + i] = { skin: hash(i, 1) < 0.3 ? "skin2" : "skin", hair: HAIRS[i % 4], hairStyle: "long", top, bottom: top, shoes: "dwood", dress: true, hat: { kind: "veil", ramp: VEILS[i % 4] }, belt: hash(i, 2) < 0.4 ? "dwood" : undefined };
  LOOKS["m" + i] = { skin: hash(i, 3) < 0.3 ? "skin2" : "skin", hair: HAIRS[(i + 1) % 4], hairStyle: hash(i, 4) < 0.2 ? "bald" : "short", top: MEN_TOPS[i % MEN_TOPS.length], bottom: hash(i, 5) < 0.5 ? "wood" : "grey", shoes: "dwood", beard: hash(i, 6) < 0.45 };
}
LOOKS.envoy = { skin: "skin", hair: "hairBr", hairStyle: "long", top: "green", bottom: "green", shoes: "dwood", dress: true, hat: { kind: "veil", ramp: "cream" }, belt: "dwood" };
LOOKS.modernA = { skin: "skin", hair: "hairBl", hairStyle: "long", top: "red", bottom: "blue", shoes: "grey" };
LOOKS.modernB = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "blue", bottom: "grey", shoes: "ink" };
for (let i = 0; i < 6; i++) LOOKS["s" + i] = { ...KIT_LOOKS.soldier, skin: hash(i, 7) < 0.3 ? "skin2" : "skin", hair: HAIRS[i % 4], beard: hash(i, 8) < 0.4, bottom: i % 2 ? "wood" : "grey" };

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; roll: number };
const makeActor = (root: THREE.Object3D, h: number): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, h * PX_M), mat);
  mesh.geometry.translate(0, (h * PX_M) / 2, 0); mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false;
  root.add(mesh);
  return { mesh, mat, dmat, roll: 0 };
};

// ------------------------------------------------------------------ light presets
const LIGHTS: Record<string, SkyLight> = {
  winter: WINTER,
  pale: { lit: [1.5, 1.42, 1.3], shade: [0.42, 0.43, 0.55], lift: [0.05, 0.05, 0.06], top: "#6c86ac", hor: "#dcd8cc", fog: ["#c4c4c0", 50, 330], sun: 2.2 },
  summer: SUMMER,
  gold: { lit: [1.8, 1.36, 0.96], shade: [0.38, 0.34, 0.5], lift: [0.05, 0.04, 0.05], top: "#4f6ea8", hor: "#f2c08a", fog: ["#d4ae86", 45, 300], sun: 2.4 },
  interior: { lit: [1.5, 1.3, 1.06], shade: [0.34, 0.3, 0.32], lift: [0.04, 0.035, 0.035], top: "#2a221e", hor: "#2a221e", fog: ["#2a221e", 200, 900], sun: 2.0 },
};
const SUN_W = v3(-0.5, 0.55, 0.7).normalize();           // low winter sun from the south-west (mostly hidden: overcast)
const SUN_S = v3(-0.45, 0.8, 0.55).normalize();
const SUN_GOLD = v3(-0.75, 0.32, 0.55).normalize();
const WIN_DIR = v3(-0.9, 0.35, 0.25).normalize();         // the writing room's window light

// ------------------------------------------------------------------ the world
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.2);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather;
  doors: THREE.Group[] = [];
  A: Actor[] = []; T: Actor[] = [];
  private na = 0; private nt = 0;
  private skyP: SkyPreset | null = "overcast"; private sunDir = SUN_W; private Lcur: SkyLight = LIGHTS.winter;
  cInf = 7;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const TL = groundTiles();
    const place = (g: VoxelGrid, p: THREE.Vector3, ry = 0, s = 1, seed = 3) => { const o = g.object(this.vmat, seed); o.position.copy(p); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o; };
    const ground = (w: number, d: number, x: number, z: number, tex: THREE.Texture, y = 0) => {
      const t = tex.clone(); t.repeat.set(w / (16 * VOX), d / (16 * VOX)); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t }))); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; R.add(m); return m;
    };

    // ---------------- the hill (winter at HILL, summer at RUIN)
    const buildHill = (O: THREE.Vector3, summer: boolean, seed: number) => {
      const X0 = -44, X1 = 44, Z0 = -38, Z1 = 42, nx = Math.round((X1 - X0) / G), nz = Math.round((Z1 - Z0) / G), ny = Math.ceil(TOP / G) + 3;
      const g = new VoxelGrid(nx, ny, nz);
      const M = RAMPS.moss, SV = RAMPS.silver, PE = RAMPS.peat, EA = RAMPS.earth, GR = RAMPS.grass, WH = RAMPS.wheat;
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const x = X0 + (i + 0.5) * G, z = Z0 + (k + 0.5) * G, pd = pathDist(x, z);
        let h = hillRaw(x, z); if (pd < 1.3) h = Math.min(h, pathY(x, z) - 0.07);
        const top = Math.round(h / G); if (top < 1) continue;
        const yard = Math.hypot(x / 9.0, z / 7.2) < 1 && h > TOP - 0.3;
        const n = hash(Math.floor(i / 3) * 0.71 + seed, Math.floor(k / 3) * 0.37), n2 = hash(i * 0.9 + seed, k * 1.3);
        const surf = yard ? (n < 0.5 ? PE[3] : n < 0.85 ? PE[2] : SV[2])
          : pd < 1.6 ? (n2 < 0.6 ? PE[3] : n2 < 0.85 ? PE[2] : SV[2])
          : summer ? (n < 0.55 ? GR[1] : n < 0.85 ? GR[2] : WH[2])
          : (n < 0.5 ? M[1] : n < 0.78 ? M[2] : n < 0.93 ? SV[2] : PE[3]);
        for (let y = Math.max(0, top - 3); y < top; y++) g.set(i, y, k, y === top - 1 ? surf : summer ? EA[1] : PE[2]);
      }
      place(g, add(O, (X0 + X1) / 2, 0, (Z0 + Z1) / 2), 0, 2, seed);
      // path ribbon (smooth: the women's feet follow it), from the gate down to the camp road
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      let acc = 0, prev: [number, number] | null = null, n = 0;
      for (let s = 0; s <= PATH_LEN; s += 0.3) {
        const p = pathAt(s), nrm: V2 = [-p.hd[1], p.hd[0]];
        if (prev) acc += Math.hypot(p.x - prev[0], p.z - prev[1]); prev = [p.x, p.z];
        for (const sgn of [-1, 1]) { const x = p.x + nrm[0] * 0.9 * sgn, z = p.z + nrm[1] * 0.9 * sgn; pos.push(O.x + x, O.y + Math.max(0.02, pathY(p.x, p.z)), O.z + z); uv.push((sgn + 1) * 0.9 / (16 * VOX), acc / (16 * VOX)); }
        if (n > 0) { const b = (n - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
        n++;
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const pt = TL.path.clone(); pt.needsUpdate = true;
      const rib = new THREE.Mesh(geo, twoTone(new THREE.MeshLambertMaterial({ map: pt, side: THREE.DoubleSide }))); rib.receiveShadow = true; R.add(rib);
      // vine rows along the contours of the lower slopes (clear of the path and the lenses)
      for (let r = 19; r < 34; r += 1.7) for (let a = -Math.PI; a < Math.PI; a += 4.4 / (r * 1.1)) {
        const X = Math.cos(a) * r, Z = Math.sin(a) * r, x = X * 1.15, z = Z;
        if (pathDist(x, z) < 2.6 || (!summer && z > 15 && Math.abs(x) < 24 && r > 30) || hash(Math.floor(a * 9) + seed, r) < (summer ? 0.08 : 0.25)) continue;
        if (LENS.some((q) => Math.hypot(q.x - (O.x + x), q.z - (O.z + z)) < 3.5)) continue;
        const tx = -Math.sin(a) * 1.15, tz = Math.cos(a), ry = Math.atan2(-tz, tx);
        place(vineRow(40, summer, Math.floor(r * 10 + a * 7)), add(O, x, hillRaw(x, z) - 0.06, z), ry, 1, 7);
      }
    };
    buildHill(HILL, false, 3);
    buildHill(RUIN, true, 5);
    ground(600, 600, HILL.x, HILL.z, TL.frost, -0.01);
    ground(600, 600, RUIN.x, RUIN.z, TL.grass, -0.01);
    ground(30, 26, HILL.x, HILL.z + 52, TL.mud, 0.005);                                  // the trodden camp ground

    // ---------------- the castle and its gate (winter) and the ruin (summer)
    const plateau = Math.round(TOP / G) * G;
    place(castle(false, 1), add(HILL, 0, plateau - 0.02, 0), 0, 2, 11);
    place(castle(true, 2), add(RUIN, 0, plateau - 0.02, 0), 0, 2, 12);
    for (const sgn of [-1, 1]) {
      const grp = new THREE.Group(), o = gateLeaf().object(this.vmat, sgn > 0 ? 4 : 5); o.position.x = -sgn * 0.63; grp.add(o);
      grp.position.copy(add(HILL, sgn * CASTLE.GATE_W / 2, plateau, CASTLE.GATE_Z - 0.45)); R.add(grp); this.doors.push(grp);
    }

    // ---------------- the royal camp at the foot (south) and the siege ring round the hill
    const CAMP = add(HILL, 0, 0, 52);
    place(pavilion(26, "cream", "red", 22, 22), add(CAMP, -12, 0, -7), 1.18, 1, 21);                // the king's pavilion, door toward his spot
    place(bannerPole("red", "ochre"), add(CAMP, -9.0, 0, -7.4), 1.18, 1, 22);
    place(bannerPole("blue", "ochre"), add(CAMP, -9.6, 0, -4.2), 1.18, 1, 23);
    place(brazier(), add(CAMP, -0.6, 0, -2.0), 0, 1, 24);
    const tents: [number, number, string, number][] = [[4.5, 2, "cream", 16], [9, 6.5, "khaki", 15], [-13, 7, "cream", 15], [1, 9, "khaki", 16], [13.5, 0, "cream", 14], [-15, -1, "khaki", 14], [-7, 12, "cream", 15], [7, 13, "cream", 14]];
    tents.forEach(([x, z, c, r], i) => place(pavilion(r, c as "cream"), add(CAMP, x, 0, z), Math.atan2(-x, -z) + Math.PI, 1, 30 + i));
    for (let i = 0; i < 18; i++) {                                                                    // siege ring: tents all round the foot
      const a = (i / 18) * Math.PI * 2 + 0.2, r = 44 + hash(i, 1) * 6, x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r;
      if (z > 30 && Math.abs(x) < 22) continue;
      place(pavilion(14 + Math.floor(hash(i, 2) * 4), hash(i, 3) < 0.5 ? "cream" : "khaki"), add(HILL, x, 0, z), a, 1, 50 + i);
      if (i % 3 === 0) place(brazier(), add(HILL, x + 2, 0, z + 1.5), 0, 1, 70 + i);
    }
    const SC = new Scatter(R, this.vmat);
    SC.fill({ center: add(HILL, 0, 0, 56), size: [70, 30] }, "snow", { seed: 6, density: 0.5, lenses: LENS, where: (x, z) => Math.abs(x - HILL.x) > 15 || z - HILL.z > 66 });
    SC.fill({ center: add(RUIN, 0, 0, 52), size: [90, 30] }, "meadow", { seed: 7, density: 0.7, lenses: LENS, where: (x, z) => Math.abs(x - RUIN.x) > 2.5 });

    // ---------------- the writing room (a stone cell, a desk, a ledger, a candle, a window)
    const room = new VoxelGrid(60, 40, 50), ST = RAMPS.stone, PL = RAMPS.plaster, WD = RAMPS.wood;
    room.box(0, 0, 0, 60, 1, 50, (x, _y, z) => ((x + Math.floor(z / 4)) % 9 === 0 ? WD[1] : z % 4 === 0 ? WD[1] : WD[2]));
    room.box(0, 1, 0, 60, 40, 2, (x, y) => (y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 3) % 6 === 0 ? ST[2] : hash(x, y) < 0.2 ? PL[1] : PL[2]));
    room.box(0, 1, 0, 2, 40, 50, (_x, y, z) => (y % 4 === 0 || (z + (Math.floor(y / 4) % 2) * 3) % 6 === 0 ? ST[2] : PL[2]));
    for (let z = 18; z < 30; z++) for (let y = 14; y < 32; y++) if (y < 27 || Math.hypot(z - 23.5, y - 27) < 6) { room.set(0, y, z, null); room.set(1, y, z, null); }
    for (let z = 18; z < 30; z++) for (let y = 14; y < 32; y++) if (y < 27 || Math.hypot(z - 23.5, y - 27) < 6) room.lamp(0, y, z, "#f4e2c0");
    place(room, add(ROOM, 0.6, 0, -0.4), 0, 1, 80);
    place(writingDesk(), add(ROOM, -0.2, 0, 0.0), -Math.PI / 2, 1, 81);
    place(ledger(2), add(ROOM, -0.2, 1.02, 0.0), -Math.PI / 2 + 0.1, 1, 82);
    place(candle(), add(ROOM, 0.3, 1.02, 0.8), 0, 1, 83);
    place(candle(), add(ROOM, 0.15, 1.02, -0.7), 0, 1, 84);
    ground(40, 40, ROOM.x, ROOM.z, TL.mud, -0.01);

    for (let i = 0; i < 26; i++) this.A.push(makeActor(R, SPR_H));
    for (let i = 0; i < 32; i++) this.T.push(makeActor(R, CARRY_H));
    this.weather = new Weather(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 300;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    R.add(this.sun, this.sun.target);
  }

  setLight(name: string, sky: SkyPreset | null, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN_W, shadowR = 24, gain = 1) {
    const L = sky ? weatherLight(LIGHTS[name], sky) : LIGHTS[name];
    this.Lcur = L; this.skyP = sky; this.sunDir = sunDir;
    TONE.uLitCol.value.set(L.lit[0] * gain, L.lit[1] * gain, L.lit[2] * gain); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = sky === "overcast" ? 0.86 : 1.0;
    CHAR.uCharTint.value.set(Math.min(1.3, 1.0 * gain), Math.min(1.25, 0.95 * gain), Math.min(1.2, 0.9 * gain)); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun; this.sun.castShadow = sky ? hardShadows(sky) : true;
    this.sun.target.position.copy(sunAt); this.sun.position.copy(sunAt).addScaledVector(sunDir, 120);
    const sc = this.sun.shadow.camera; if (sc.right !== shadowR) { sc.left = -shadowR; sc.right = shadowR; sc.top = shadowR; sc.bottom = -shadowR; sc.updateProjectionMatrix(); }
  }

  /** a standing / walking person: heading = where the body points (facingFor picks front / three / side / back) */
  person(look: string, pos: THREE.Vector3, v: View, t: number, o: { heading?: V2; pose?: Partial<Pose>; seed?: number; facing?: Facing; mirror?: boolean; idle?: boolean; roll?: number } = {}) {
    if (this.na >= this.A.length) return;
    const a = this.A[this.na++], seed = o.seed ?? 3;
    const fd = o.facing ? { facing: o.facing, mirror: !!o.mirror } : facingFor(o.heading ?? [0, 1], pos, v);
    const P: Pose = { facing: fd.facing, mirror: fd.mirror, frame: -1, steps: 8, ...(o.idle !== false ? idlePose(seed, t) : { blink: blinkAt(seed, t) }), ...o.pose };
    const tx = charFrame(look, LOOKS[look], P);
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = o.roll ?? 0;
  }
  /** a woman carrying her husband (carry.ts) */
  carrier(wi: number, mi: number, pos: THREE.Vector3, v: View, t: number, heading: V2, pose: Partial<Pose>, rider: Rider = {}) {
    if (this.nt >= this.T.length) return;
    const a = this.T[this.nt++], fd = facingFor(heading, pos, v);
    const P: Pose = { facing: fd.facing, mirror: fd.mirror, frame: -1, steps: 8, blink: blinkAt(wi + 40, t), ...pose };
    const tx = carryFrame(`w${wi % 16}m${mi % 16}`, LOOKS["w" + (wi % 16)], LOOKS["m" + (mi % 16)], P, { blink: blinkAt(mi + 60, t), ...rider });
    a.mat.map = tx; a.dmat.map = tx; a.mesh.visible = true; a.mesh.position.copy(pos); a.roll = 0;
  }
  /** the procession down the path: woman i is GAP metres behind woman i - 1; lead = arclength of the first woman.
   *  Stride-locked frames from the distance each one has walked. only(i) filters who is shown. */
  procession(O: THREE.Vector3, lead: number, v: View, t: number, o: { n?: number; gap?: number; inside?: boolean; only?: (i: number, s: number) => boolean; rider?: (i: number) => Rider; extra?: (i: number) => Partial<Pose> } = {}) {
    const n = o.n ?? 16, gap = o.gap ?? 2.4;
    for (let i = 0; i < n; i++) {
      const s = lead - i * gap - hash(i, 9) * 0.5;
      if (s < (o.inside ? -3.5 : 0.3) || s > PATH_LEN - 0.2 || (o.only && !o.only(i, s))) continue;
      const p = s >= 0 ? pathAt(s) : { x: PATH[0][0], z: PATH[0][1] + s, hd: [0, 1] as V2 }, side = s >= 0 ? hash(i, 10) - 0.5 : 0;   // inside: still in the gate passage
      const pos = add(O, p.x - p.hd[1] * side * 0.5, Math.max(0, pathY(p.x, p.z)), p.z + p.hd[0] * side * 0.5);
      this.carrier(i, (i * 7 + 3) % 16, pos, v, t, p.hd, { frame: gaitFrame(s + hash(i, 11) * 0.6, false, 8), steps: 8, crouch: 1, ...(o.extra ? o.extra(i) : {}) }, o.rider ? o.rider(i) : { expr: (["neutral", "smug", "sad", "neutral", "happy"] as const)[i % 5] });
    }
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = prog(f, a, b), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of [...this.A, ...this.T]) ac.mesh.visible = false;
    this.na = 0; this.nt = 0; this.cInf = 7;
    const open = EASE.inOut(prog(f, GATE_OPEN, GATE_OPEN + 40));
    this.doors[0].rotation.y = 1.25 * (f >= at(7) ? open : 0); this.doors[1].rotation.y = -1.25 * (f >= at(7) ? open : 0);
    const CAMP = add(HILL, 0, 0, 52), K = add(CAMP, -3.5, 0, -3.5);                                   // the king's spot
    let v: View;

    switch (id) {
      case "hook": {                                                          // a woman carries her husband down the hill; crane up reveals the line of them
        const s0 = 72 + 0.8 * tl;                                           // the hero on the long lower leg, walking west
        const p = pathAt(s0), H = add(HILL, p.x, pathY(p.x, p.z), p.z);
        const base = view(add(H, 2.4, 0.7, 6.0), add(H, 0.1, 1.2, 0), 42, { focus: 6.5 });
        const up = prog(f, W[1][0] - 6, W[1][0] + 46);
        const top = view(add(H, 2.0, 4.2, 7.8), add(HILL, 0, 9.0, 15), 44, { focus: 7.5 });
        v = glide(creep(base, prog(f, 0, W[1][0]), 0.04), top, up, EASE.inOut);
        if (up > 0) v.focus = 5.5 + 3 * EASE.inOut(up);
        this.setLight("winter", "overcast", scene, H, SUN_W, 26);
        this.carrier(4, (4 * 7 + 3) % 16, H, v, t, p.hd, { frame: gaitFrame(s0, false, 8), steps: 8, crouch: f > W[0][7] && f < W[0][9] ? 2 : 1 }, { expr: f > W[1][3] ? "smug" : "neutral" });   // the hero first (pool order)
        this.procession(HILL, s0 + 4 * 2.2, v, t, { n: 26, gap: 2.2, only: (i) => i !== 4 });
        break;
      }
      case "setIso": {                                                        // the castle on its hill, the royal camp round its foot
        v = isoView(add(HILL, 0.5, 5.5, 12 - 2 * EASE.inOut(u)), 74 - 6 * EASE.inOut(u), [0.8, 0.95, 1]);
        this.setLight("winter", "overcast", scene, add(HILL, 0, 0, 20), SUN_W, 60);
        for (let i = 0; i < 8; i++) {                                         // patrols at the foot (simple walk)
          const a0 = i * 0.8 + 0.3, r = 39 + (i % 3) * 2, ph = tl * 0.035 * (i % 2 ? 1 : -1);
          const x = Math.cos(a0 + ph) * r * 1.1, z = Math.sin(a0 + ph) * r, hd: V2 = [-Math.sin(a0 + ph) * (i % 2 ? 1 : -1), Math.cos(a0 + ph) * (i % 2 ? 1 : -1)];
          this.person("s" + (i % 6), add(HILL, x, 0, z), v, t, { heading: hd, pose: { frame: gaitFrame(r * Math.abs(ph), false, 8) }, idle: false, seed: 20 + i });
        }
        break;
      }
      case "king": {                                                          // the king before his tent, looking up at the castle
        const base = view(add(K, 1.3, 1.0, 7.4), add(HILL, -4.6, 4.6, 38), 46);
        v = push(base, u, 1.3, EASE.out); v.focus = v.pos.distanceTo(K) - 0.2;
        this.setLight("winter", "overcast", scene, K, SUN_W, 20);
        const ex = W[3][14];                                                  // "example"
        this.person("king", K, v, t, { heading: [0, -1], seed: 1, pose: { arm: armTo(t, (ex - 8) / FPS, true, { dur: 0.25 }) } });
        this.person("s0", add(CAMP, 1.0, 0, -2.6), v, t, { heading: [-0.6, -1], seed: 11 });
        this.person("s1", add(CAMP, -0.2, 0, -0.6), v, t, { heading: [-1, 0.3], seed: 12 });
        break;
      }
      case "yard": {                                                          // inside the walls: the women gather round one who speaks
        const c = add(HILL, -2.5, Math.round(TOP / G) * G, 2.0);
        v = orbit({ center: c, r: 3.9, h: 3.4, a0: -72, a1: -48, u, lookY: 0.5, fov: 54 });
        this.setLight("winter", "overcast", scene, c, SUN_W, 14);
        const sp = add(c, 0.55, 0, -0.55), on = f >= W[4][0] && f < LE[4];
        this.person("envoy", sp, v, t, { heading: [v.pos.x - sp.x, v.pos.z - sp.z], seed: 2, pose: { expr: talkExpr(2, t, on) } });
        for (let i = 0; i < 5; i++) {
          const ang = -2.4 + i * 0.62, p = add(c, Math.cos(ang) * 0.95 + 0.2, 0, Math.sin(ang) * 0.95 + 0.1);
          this.person("w" + (i + 1), p, v, t, { heading: [sp.x - p.x, sp.z - p.z], seed: 30 + i, pose: { gaze: 0 } });
        }
        for (let i = 0; i < 3; i++) this.person("m" + (i + 2), add(HILL, 1.9, Math.round(TOP / G) * G, -0.6 + i * 1.2), v, t, { heading: [-1, 0], seed: 50 + i, pose: { sit: true, nod: 1, expr: "sad" } });
        break;
      }
      case "envoy": {                                                         // the envoy before the king: whatever they could carry on their backs
        const E = add(K, 1.7, 0, 0.05);
        v = creep(view(add(K, 0.85, 1.3, 8.2), add(K, 0.85, 1.05, 0), 42), u, 0.06);
        this.setLight("winter", "overcast", scene, K, SUN_W, 16);
        const carryW = W[5][9] - 4;                                            // "carry"
        this.person("envoy", E, v, t, { heading: [-1, 0], seed: 2, pose: { arm: f < carryW ? "down" : armTo(t, carryW / FPS, true), expr: talkExpr(2, t, f >= W[5][0] && f < LE[5]) } });
        this.person("king", K, v, t, { heading: [1, 0.05], seed: 1 });
        this.person("s0", add(K, -1.8, 0, -2.0), v, t, { heading: [0.3, 1], seed: 11 });
        this.person("s2", add(K, 3.6, 0, -2.2), v, t, { heading: [-0.3, 1], seed: 13 });
        break;
      }
      case "agree": {                                                         // the king agrees, smug; a noble chuckles
        const base = view(add(K, 0.9, 1.3, 7.2), add(K, 0.0, 1.15, 0), 42);
        v = truck(base, u, 0.7, EASE.inOut);
        this.setLight("winter", "overcast", scene, K, SUN_W, 16);
        const wave = W[6][1] - 2;                                              // "agreed"
        const kArm: Pose["arm"] = f < wave ? "down" : f < wave + 16 ? "mid" : armTo(t, (wave + 16) / FPS, false, { dur: 0.15 });
        this.person("king", K, v, t, { heading: [0.35, 1], seed: 1, pose: { expr: f >= wave ? "smug" : "neutral", arm: kArm } });
        this.person("duke", add(K, 0.75, 0, -1.3), v, t, { heading: [-0.5, 1], seed: 5, pose: { expr: f >= W[6][4] ? "happy" : "neutral" } });
        this.person("envoy", add(K, 2.4, 0, 0.4), v, t, { heading: [-1, 0], seed: 2, pose: { nod: f >= W[6][4] ? 1 : 0 } });
        break;
      }
      case "gate": {                                                          // below the gate: the doors swing open
        const g0 = add(HILL, 0, Math.round(TOP / G) * G, CASTLE.GATE_Z);
        const lens = add(HILL, -2.2, 0, 18.0); lens.y = hillRaw(-2.2, 18.0) + 1.9;
        v = push(view(lens, add(g0, 0, 1.9, 0), 40), u, 0.8, EASE.out);
        this.setLight("winter", "overcast", scene, g0, SUN_W, 16, 0.92);
        const out = (f - (GATE_OPEN + 30)) / FPS * 0.8 - 1.0;                // the first woman walks out of the dark passage
        this.procession(HILL, out, v, t, { n: 2, inside: true });
        break;
      }
      case "descendIso": {                                                    // the women come down the switchbacks, every one carrying her husband
        v = isoView(add(HILL, 1.2 - 1.5 * EASE.inOut(u), 7.4, 21.9), 16 - 0.8 * EASE.inOut(u), [-1, 0.95, 0.35]);
        this.setLight("winter", "overcast", scene, v.look, SUN_W, 26);
        this.procession(HILL, 92 + 0.8 * tl, v, t, { n: 26, gap: 2.2 });
        break;
      }
      case "kingDZ": {                                                        // the king sees what is coming down the hill: dolly zoom
        const dz = dollyZoom({ subject: add(K, 0, 1.15, 0), from: [0.25, 0.04, -1], d0: 9, d1: 5.2, frameH: 4.4, u: prog(f, a, a + 46), ease: EASE.inOut });
        v = dz;
        this.setLight("winter", "overcast", scene, K, SUN_W, 18);
        const sh = W[8][13] - 2;                                               // "husband"
        this.person("king", K, v, t, { heading: [0, -1], seed: 1, pose: keyed([{ t: 0, expr: "smug" }, { t: sh / FPS, expr: "shock", crouch: -1 }, { t: sh / FPS + 0.17, crouch: 0 }], t) });
        break;
      }
      case "brother": {                                                       // the king's brother storms up: that was not the deal!
        const tr = travel([[-4.9, 0.4], [-1.9, 0.15]], tl, { t0: 0.0, speed: 1.7 });
        const D = add(K, tr.pos.x, 0, tr.pos.z);
        v = push(view(add(K, -1.1, 1.25, 7.6), add(K, -1.1, 1.3, 0), 42), u, 0.6, EASE.out);
        this.setLight("winter", "broken", scene, K, SUN_W, 16);
        const shout = W[9][5] - 3;                                             // "That was not the deal!"
        const angry = { expr: f >= W[9][3] ? talkExpr(5, t, f >= W[9][0] && f < LE[9], "angry") : "angry", arm: f >= shout ? armTo(t, shout / FPS, true, { both: true }) : undefined } as Partial<Pose>;
        this.person("duke", D, v, t, { heading: tr.moving ? tr.heading : [1, 0.05], seed: 5, pose: { ...travelPose(tr), ...angry } });
        this.person("king", K, v, t, { heading: [-1, 0.25], seed: 1, pose: { expr: "neutral" } });
        break;
      }
      case "laugh": {                                                         // the king laughs: a king's word, once given
        const c = add(K, -1.1, 0, 0.05);
        v = orbit({ center: c, r: 6.4, h: 1.3, a0: 14, a1: -16, u, lookY: 1.15, fov: 42 });
        this.setLight("pale", "broken", scene, c, SUN_S, 16, 1.08);
        const word = W[10][6] - 3;                                             // "word"
        const kp = keyed([{ t: 0, expr: "neutral" }, { t: LAUGH_AT / FPS, expr: "happy", crouch: 1 }, { t: LAUGH_AT / FPS + 0.2, crouch: 0 }, { t: word / FPS - 0.1, expr: "neutral" }], t);
        this.person("king", K, v, t, { heading: [-1, 0.25], seed: 1, pose: { ...kp, arm: f < word ? "down" : "mid" } });
        this.person("duke", add(K, -1.9, 0, 0.15), v, t, { heading: [1, 0.05], seed: 5, pose: { expr: f < word ? "angry" : "sad", arm: f < a + 10 ? "both" : f < a + 16 ? "midBoth" : "down" } });
        break;
      }
      case "luggage": {                                                       // and so the men went free... mostly as luggage
        const tr = travel([[0, 44], [1, 62]], tl, { t0: 0, speed: 0.8 });
        const Wp = add(HILL, tr.pos.x, 0.02, tr.pos.z);
        const posAt = (tt: number) => { const q = travel([[0, 44], [1, 62]], tt - a / FPS, { t0: 0, speed: 0.8 }); return add(HILL, q.pos.x - q.heading[0] * 0.3, 0.25, q.pos.z - q.heading[1] * 0.3); };   // aim at the rider
        let fv = follow(posAt, t, { offset: [7.6, 1.35, -1.2], lookUp: 2.15, lag: 0.3, lead: 0.2, fov: 40 });
        fv = crashZoom(fv, prog(f, CRASH_AT, CRASH_AT + 6), 1.6, EASE.out);
        v = fv; v.focus = v.pos.distanceTo(Wp) - 0.1;
        this.setLight("pale", "broken", scene, Wp, SUN_S, 18, 1.06);
        const wave = f >= W[11][4] - 2 && f < CRASH_AT + 26;
        this.carrier(9, 6, Wp, v, t, tr.heading, travelPose(tr, {}).frame === -1 ? { frame: -1, crouch: 1 } : { ...travelPose(tr), crouch: 1, lean: 1 }, { arm: wave ? waveArm(t) : "mid", expr: f >= CRASH_AT ? "smug" : "neutral" });
        for (let i = 0; i < 3; i++) this.person("s" + i, add(CAMP, -4 + i * 2.6, 0, -1.5 - i * 0.6), v, t, { heading: [1, -0.2], seed: 11 + i, pose: { expr: f >= CRASH_AT ? "happy" : "neutral" } });
        break;
      }
      case "scribe": {                                                        // thirty years later, a chronicler writes it down
        const M = add(ROOM, -0.95, 0, 0.05);
        const base = view(add(ROOM, 1.2, 1.35, 5.6), add(ROOM, -0.6, 0.95, 0.0), 40);
        v = creep(base, u, 0.06);
        v.focus = rack(v.pos.distanceTo(add(ROOM, 0.3, 1.1, 0.8)), v.pos.distanceTo(M) - 0.1, prog(f, a + 6, a + 40));
        this.cInf = 12;
        this.setLight("interior", null, scene, ROOM, WIN_DIR, 8);
        const nodK = Math.floor(tl * 1.3) % 3 === 2;
        this.person("monk", M, v, t, { facing: "side", seed: 9, pose: { sit: true, arm: Math.floor(tl * 5) % 4 === 0 ? "down" : "mid", nod: nodK ? 1 : 0, gaze: 0 } });
        break;
      }
      case "ruinIso": {                                                       // the castle on the hill is still there, in ruins
        const ang = (22 - 22 * EASE.inOut(u)) * Math.PI / 180;
        v = isoView(add(RUIN, 0, 6.5, 6), 52 - 4 * EASE.inOut(u), [Math.sin(ang + 0.65), 0.95, Math.cos(ang + 0.65)]);
        this.setLight("summer", "fair", scene, add(RUIN, 0, 0, 6), SUN_S, 50);
        break;
      }
      default: {                                                              // "final": the ruin against a golden sky; two people walk up the path
        const lens = add(RUIN, 1.0, 1.5, 50.5);
        const base = view(lens, add(RUIN, -0.2, 9.5, 4), 44);
        v = crane(push(base, u, -2.0, EASE.inOut), u, 0.5, 0.2, EASE.inOut); v.focus = 9;
        this.setLight("gold", "fair", scene, add(RUIN, 0, 0, 30), SUN_GOLD, 30);
        for (let i = 0; i < 2; i++) {
          const tr = travel([[0.4, 41], [0.4, 31]], tl + 0.3 * i, { t0: 0, speed: 0.75 });
          const off = i ? 0.5 : -0.05;
          this.person(i ? "modernB" : "modernA", add(RUIN, tr.pos.x + off, 0, tr.pos.z), v, t, { heading: tr.heading, seed: 70 + i, idle: false, pose: travelPose(tr) });
        }
      }
    }
    const isIso = v.fov === ISO_FOV;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : id === "scribe" ? 0.05 : 0.1;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    this.weather.update(f, cam, this.skyP, { sunDir: this.sunDir, hor: untone(this.Lcur.hor), seed: k + 1 });
    for (const ac of [...this.A, ...this.T]) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.roll) ac.mesh.rotateZ(ac.roll);
    }
    return v;
  }
}

// lens points: nothing big (vines, scatter) may stand near these
const LENS = [v3(6.4, 0, 27.4), v3(6.0, 0, 29.2), v3(-2.2, 0, 18.0), v3(RUIN.x + 0.4, 0, 40), v3(RUIN.x + 0.4, 0, 36), v3(-0.6, 0, 55.5), v3(-2, 0, 56), v3(-2.6, 0, 16.2), v3(-1.9, 0, 56.9), v3(7.6, 0, 52), v3(7.6, 0, 58), v3(RUIN.x + 1.2, 0, 47), v3(RUIN.x + 1.2, 0, 50)];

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

export const WeinsbergShort: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 3000 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
