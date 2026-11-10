// "The Dancing Plague of 1518" - pixel-3d-short (1080x1920). One world, sets far apart (fog hides them from each other):
// TOWN (Strasbourg: a cobbled street of half-timbered houses, Frau Troffea's house, a bakery, the market square with
// the dance stage, a well and a St Vitus column, the cathedral far behind), ROAD (the town gate and the road out),
// CHAPEL (St Vitus shrine interior), ROOM (the doctors), DESK (the city's ledger), FIELD (rye with ergot).
// Shots are anchored to words (timing.ts from the voice) and cut 2 frames before their word.
// Cameras: eye-level for people and feelings; isometric for the town, the square, the crowd, the road out and the
// night town (5 of 25, never two in a row).
// Tone: eerie, curious; grave and neutral on the deaths. No gore: a collapse is a dancer sinking, friends catching.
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
import { SPR_W, SPR_H, PX_M, charFrame, spriteTex, puffTex, hash, stepFrame, blinkAt, Look, Pose, Facing, Expr, Hat } from "./sprite";
import { RAMPS, RampName } from "./palette";
import { VoxelGrid, VOX, AO_INTERIOR } from "./voxel";
import { isoView, ISO_FOV, View } from "./cams";
import { room, bookshelf } from "./interior";
import { fachwerk, HouseOpts, stage, well, marketStall, wallLantern, drum, shawm, fiddle, bench, basket, handcart, townWall, gateTower, cathedral, linden, ryePatch, writingDesk, ledger, candle, altar, redShoes, handCross, plinth, flask } from "./strasbourg";
import { W, LE, TOTAL } from "./timing";

export const DANCING_FRAMES = TOTAL;
const FPS = 30;

// ------------------------------------------------------------------ shots (word anchored)
const at = (line: number, word = 0) => W[line][word] - 2;
type ShotId = "hook" | "townIso" | "door" | "husband" | "join" | "doctors" | "more" | "squareIso" | "pull" | "cityIso" | "collapse"
  | "ledger" | "stageEmpty" | "road" | "statue" | "shoes" | "still" | "what" | "rye" | "but" | "famine" | "niche" | "yawn" | "nightIso" | "nightEnd";
const SHOTS: [ShotId, number][] = [
  ["hook", 0], ["townIso", at(1)], ["door", at(1, 4)], ["husband", at(2)], ["join", at(3)], ["doctors", at(4)], ["more", at(4, 8)],
  ["squareIso", at(5)], ["pull", at(6)], ["cityIso", at(7)], ["collapse", at(8)], ["ledger", at(8, 11)], ["stageEmpty", at(9)],
  ["road", at(9, 7)], ["statue", at(9, 12)], ["shoes", at(10)], ["still", at(10, 8)], ["what", at(11)], ["rye", at(12)], ["but", at(12, 9)],
  ["famine", at(13)], ["niche", at(13, 11)], ["yawn", at(14)], ["nightIso", at(15)], ["nightEnd", at(15, 9)],
];
const shotOf = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= SHOTS[i][1]) k = i; return k; };
const span = (k: number) => [SHOTS[k][1], k + 1 < SHOTS.length ? SHOTS[k + 1][1] : TOTAL] as const;
export const SHOT_LIST = SHOTS;

// ------------------------------------------------------------------ helpers
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * u * (u * (u * 6 - 15) + 10); };
const lin = (f: number, a: number, b: number) => Math.min(1, Math.max(0, (f - a) / (b - a)));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
const eye = (pos: THREE.Vector3, look: THREE.Vector3, fov = 44, focus?: number): View => ({ pos, look, fov, focus: focus ?? pos.distanceTo(look) });

// set origins
const ROAD = v3(600, 0, 0), CHAPEL = v3(1200, 0, 0), ROOM = v3(1600, 0, 0), DESK = v3(1900, 0, 0), FIELD = v3(2300, 0, 0);
const SW = 4;                                  // street half width (street along z, x -4 .. 4)
const SQ = { x0: -20, x1: 20, z0: -90, z1: -50 };
const STAGE = v3(0, 0, -74), STAGE_Y = 11 * VOX, WELL = v3(-11, 0, -60), COLUMN = v3(-7.2, 0, -53);
const COL_H = 22 * VOX;

// ------------------------------------------------------------------ cast
const TROFFEA: Look = { skin: "skin", hair: "hairBr", hairStyle: "bun", top: "plush", bottom: "plush", shoes: "dwood", dress: true, hat: { kind: "bonnet", ramp: "white" } };
const HUSBAND: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "khaki", bottom: "dwood", shoes: "dwood", beard: true, hat: { kind: "hood", ramp: "wood" } };
const DOC1: Look = { skin: "skin", hair: "grey", hairStyle: "short", top: "hairBk", bottom: "hairBk", shoes: "dwood", dress: true, hat: { kind: "cap", ramp: "red" } };
const DOC2: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "mahog", bottom: "mahog", shoes: "dwood", dress: true, beard: true, hat: { kind: "cap", ramp: "hairBk" } };
const PRIEST: Look = { skin: "skin", hair: "grey", hairStyle: "bald", top: "hairBk", bottom: "hairBk", shoes: "dwood", dress: true, belt: "white" };
const STATUE: Look = { skin: "stone", hair: "stone", hairStyle: "short", top: "stone", bottom: "stone", shoes: "stone", dress: true };
const BAKER: Look = { skin: "skin", hair: "hairBl", hairStyle: "bald", top: "white", bottom: "wood", shoes: "dwood", hat: { kind: "cap", ramp: "white" } };
const MUS: Look[] = [
  { skin: "skin", hair: "hairBk", hairStyle: "short", top: "red", bottom: "ochre", shoes: "dwood", hat: { kind: "cap", ramp: "green" }, belt: "dwood" },
  { skin: "skin2", hair: "hairBr", hairStyle: "short", top: "green", bottom: "red", shoes: "dwood", hat: { kind: "hood", ramp: "ochre" } },
  { skin: "skin", hair: "hairBl", hairStyle: "long", top: "blue", bottom: "ochre", shoes: "dwood", hat: { kind: "cap", ramp: "red" } },
];
/** townsfolk of 1518 from a seed: muted wool colours, coifs and hoods, no modern hats */
const N_LOOKS = 40;
const folk = (seed: number): Look => {
  const tops: RampName[] = ["wood", "ochre", "red", "green", "blue", "grey", "plaster", "rose", "khaki", "plush", "mahog"];
  const pick = <T,>(a: T[], k: number) => a[Math.floor(hash(seed, k) * a.length) % a.length];
  const dress = hash(seed, 5) < 0.48, kid = hash(seed, 13) < 0.08;
  const hat: Hat | undefined = dress
    ? (hash(seed, 8) < 0.7 ? { kind: "bonnet", ramp: hash(seed, 9) < 0.7 ? "white" : "plaster" } : undefined)
    : hash(seed, 8) < 0.45 ? { kind: "hood", ramp: pick<RampName>(["wood", "red", "green", "khaki", "grey"], 10) } : hash(seed, 8) < 0.65 ? { kind: "cap", ramp: pick<RampName>(["red", "hairBk", "green", "wood"], 10) } : undefined;
  return {
    skin: hash(seed, 1) < 0.25 ? "skin2" : "skin", hair: pick<RampName>(["hairBr", "hairBk", "hairBl", "grey"], 2), hairStyle: dress ? pick<Look["hairStyle"]>(["bun", "long", "bun"], 3) : pick<Look["hairStyle"]>(["short", "short", "bald", "long"], 3),
    top: pick(tops, 4), bottom: dress ? pick(tops, 4) : pick<RampName>(["wood", "grey", "khaki", "dwood"], 6), shoes: pick<RampName>(["dwood", "wood"], 7), dress, kid,
    hat, beard: !dress && !kid && hash(seed, 11) < 0.3,
  };
};
const LOOKS = Array.from({ length: N_LOOKS }, (_, i) => folk(i * 7 + 3));

type Actor = { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; key: string };
const makeActor = (key: string, root: THREE.Object3D): Actor => {
  const mat = spriteMaterial(null), dmat = spriteDepth(null);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), mat);
  mesh.geometry.translate(0, (SPR_H * PX_M) / 2, 0); mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false;
  root.add(mesh);
  return { mesh, mat, dmat, key };
};
const show = (a: Actor, tex: THREE.Texture, pos: THREE.Vector3) => { a.mat.map = tex; a.dmat.map = tex; a.mesh.visible = true; a.mesh.position.copy(pos); a.mesh.userData.roll = 0; };

/** facing of a figure moving along `dir` (x, z) as seen from the camera view v */
const facingFor = (dir: [number, number], pos: THREE.Vector3, v: View): { facing: Facing; mirror: boolean } => {
  const d = new THREE.Vector2(dir[0], dir[1]); if (d.lengthSq() < 1e-6) return { facing: "front", mirror: false }; d.normalize();
  const tc = new THREE.Vector2(v.pos.x - pos.x, v.pos.z - pos.z).normalize();
  const c = d.dot(tc);
  if (c > 0.8) return { facing: "front", mirror: false };
  if (c < -0.8) return { facing: "back", mirror: false };
  const fwd = v.look.clone().sub(v.pos); const right = new THREE.Vector2(-fwd.z, fwd.x);
  return { facing: "side", mirror: d.dot(right.normalize()) > 0 ? false : true };
};

// ------------------------------------------------------------------ light presets
type Light = { lit: [number, number, number]; shade: [number, number, number]; lift: [number, number, number]; top: string; hor: string; fog: [string, number, number]; sun: number; lamps: boolean };
const LIGHTS: Record<string, Light> = {
  day: { lit: [1.62, 1.48, 1.24], shade: [0.46, 0.43, 0.58], lift: [0.05, 0.045, 0.06], top: "#4f86c8", hor: "#ead9b8", fog: ["#dcd2bc", 70, 420], sun: 2.6, lamps: false },
  late: { lit: [1.6, 1.3, 0.95], shade: [0.42, 0.36, 0.52], lift: [0.05, 0.035, 0.05], top: "#4a74b8", hor: "#f0c896", fog: ["#e0bc94", 60, 380], sun: 2.4, lamps: false },
  dusk: { lit: [1.3, 0.82, 0.6], shade: [0.3, 0.26, 0.44], lift: [0.04, 0.03, 0.06], top: "#2a3262", hor: "#e08a5c", fog: ["#8e6470", 40, 300], sun: 1.7, lamps: true },
  night: { lit: [0.46, 0.54, 0.84], shade: [0.14, 0.16, 0.28], lift: [0.02, 0.025, 0.045], top: "#0b0f26", hor: "#28324e", fog: ["#1c2238", 30, 240], sun: 1.3, lamps: true },
  grey: { lit: [1.28, 1.22, 1.12], shade: [0.55, 0.53, 0.6], lift: [0.05, 0.05, 0.055], top: "#7d8a9c", hor: "#c8c4ba", fog: ["#b6b2a8", 50, 320], sun: 1.3, lamps: false },
  interior: { lit: [1.4, 1.22, 0.98], shade: [0.34, 0.29, 0.28], lift: [0.04, 0.035, 0.035], top: "#2a201c", hor: "#2a201c", fog: ["#2a201c", 200, 900], sun: 2.0, lamps: true },
  chapel: { lit: [1.25, 1.0, 0.76], shade: [0.24, 0.2, 0.23], lift: [0.03, 0.025, 0.03], top: "#181214", hor: "#181214", fog: ["#181214", 200, 900], sun: 1.7, lamps: true },
};
const SUN_DIR = v3(-0.5, 0.78, 0.42).normalize();

type Placed = { vi: number; x: number; z: number; face: "+x" | "-x" | "+z" | "-z"; len: number; grp: THREE.Group; lit: THREE.Object3D | null };

// ------------------------------------------------------------------ the world
class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial;
  moon: THREE.Mesh;
  houses: Placed[] = [];
  lamps: THREE.Object3D[] = [];               // street lanterns + lit windows (dusk / night only)
  troffLit: THREE.Object3D | null = null;
  troff = v3(SW, 0, 8);                         // Troffea's door (front plane, street side)
  bakery = v3(-SW, 0, -20);                     // the bakery counter (front plane)
  props: Record<string, THREE.Object3D> = {};
  A: Record<string, Actor> = {};
  C: Actor[] = [];
  dust: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; seed: number }[] = [];
  private nc = 0;

  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); sky.renderOrder = -10; sky.frustumCulled = false;
    sky.onBeforeRender = (_r, _s, cam) => sky.position.copy(cam.position); R.add(sky);
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.6), toneMapped: false, fog: false }));
    this.moon.visible = false; R.add(this.moon);

    const place = (g: VoxelGrid | THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1, seed = 3, ao?: number[]) => {
      const o = g instanceof VoxelGrid ? g.object(this.vmat, seed, 0.035, ao) : g.clone(); o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o;
    };
    const tile = (key: string, cols: string[], noise: (x: number, y: number) => number) => spriteTex(key, 16, 16, (p) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
    }, true);
    const groundPlane = (w: number, d: number, x: number, z: number, tex: THREE.Texture, rep = 16 * VOX, y = 0) => {
      const t = tex.clone(); t.repeat.set(w / rep, d / rep); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t })));
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; R.add(m); return m;
    };
    const ST = RAMPS.stone, RS = RAMPS.rose, GN = RAMPS.grass, EA = RAMPS.earth;
    // cobbles: 4 x 4 stones in staggered rows, mortar one step darker, a few warm stones
    const cobT = tile("t|cob", [ST[2], ST[3], ST[3], RS[3], ST[3]], (x, y) => {
      const row = Math.floor(y / 4), off = row % 2 ? 2 : 0;
      if (y % 4 === 3 || (x + off) % 4 === 3) return 0.05;
      const k = hash(Math.floor((x + off) / 4) + row * 17, 3.3);
      return k < 0.12 ? 0.7 : 0.3 + 0.2 * hash(x, y);
    });
    const gutT = tile("t|gut", [ST[1], ST[2], ST[2]], (x, y) => hash(x * 0.7, y * 0.3));
    const grassT = tile("t|grass", [GN[1], GN[1], GN[2], GN[2], GN[2], RAMPS.rye[1]], (x, y) => hash(x * 0.61 + 2, y * 0.43));
    const roadT = tile("t|road", [EA[2], EA[3], EA[3], RAMPS.rye[2], EA[3]], (x, y) => 0.15 + 0.85 * hash(x * 0.83 + 7, y * 0.29));
    const soilT = tile("t|soil", [EA[1], EA[2], EA[2], RAMPS.rye[1]], (x, y) => hash(x * 0.37 + 9, y * 0.59));

    // ---------------- TOWN
    groundPlane(240, 260, 0, -20, cobT);
    groundPlane(0.5, 98, 0, 0, gutT, 16 * VOX, 0.03);
    const V: HouseOpts[] = [
      { w: 60, d: 78, storeys: 3, plaster: "plaster", pl: 3, jetty: 3 },
      { w: 54, d: 78, storeys: 4, plaster: "ochre", pl: 3, jetty: 3 },
      { w: 66, d: 78, storeys: 3, plaster: "rose", pl: 3, stone: true, jetty: 2 },
      { w: 58, d: 78, storeys: 2, plaster: "plaster", pl: 4, shop: true, jetty: 4 },
      { w: 62, d: 78, storeys: 3, plaster: "cream", pl: 3, jetty: 3, roof: "brick" },
      { w: 56, d: 78, storeys: 4, plaster: "plaster", pl: 2, jetty: 2 },
      { w: 64, d: 78, storeys: 3, plaster: "rose", pl: 4, shop: true, jetty: 3 },
      { w: 52, d: 78, storeys: 3, plaster: "sand", pl: 3, shop: true, jetty: 3, roof: "brick" },
      { w: 70, d: 78, storeys: 2, plaster: "plaster", pl: 3, stone: true, jetty: 3 },
      { w: 60, d: 78, storeys: 3, plaster: "cream", pl: 4, jetty: 4 },
    ];
    const TROFF_V = 0, BAKERY_V = 6;
    const built = V.map((o, i) => { const h = fachwerk(i * 13 + 5, { ...o, lit: 0.45 }); return { obj: h.g.object(this.vmat, i + 1), lit: h.lit.lamps.length ? h.lit.lampMesh(5) : null, front: h.front, w: o.w }; });
    const putHouse = (vi: number, fx: number, fz: number, face: Placed["face"]) => {
      const b = built[vi], ry = face === "+x" ? Math.PI / 2 : face === "-x" ? -Math.PI / 2 : face === "+z" ? 0 : Math.PI;
      const F = face === "+x" ? v3(1, 0, 0) : face === "-x" ? v3(-1, 0, 0) : face === "+z" ? v3(0, 0, 1) : v3(0, 0, -1);
      const grp = new THREE.Group(); grp.add(b.obj.clone());
      let lit: THREE.Object3D | null = null;
      if (b.lit) { lit = b.lit.clone(); lit.position.z += 0.012; grp.add(lit); lit.visible = false; this.lamps.push(lit); }
      grp.position.set(fx - F.x * b.front, 0, fz - F.z * b.front); grp.rotation.y = ry; R.add(grp);
      const p: Placed = { vi, x: fx, z: fz, face, len: (b.w + 1) * VOX, grp, lit }; this.houses.push(p); return p;
    };
    /** a row of houses along an axis: fronts on the line `at` (x for faces +-x, z for +-z), from a to b */
    const row = (face: Placed["face"], line: number, a: number, b: number, seed: number, gaps: [number, number][] = [], forced: [number, number][] = []) => {
      let s = a, k = 0;
      while (s < b) {
        const gap = gaps.find(([g0, g1]) => s >= g0 && s < g1); if (gap) { s = gap[1]; continue; }
        let vi = Math.floor(hash(seed, k++) * V.length) % V.length;
        if (vi === TROFF_V || vi === BAKERY_V) vi = (vi + 1) % V.length;
        for (const [tz, fv] of forced) { const L = (V[fv].w + 1) * VOX; if (tz >= s && tz < s + L) vi = fv; }
        const L = (V[vi].w + 1) * VOX; if (s + L > b + 0.5) break;
        const c = s + L / 2;
        const p = face === "+x" || face === "-x" ? putHouse(vi, line, c, face) : putHouse(vi, c, line, face);
        if (vi === TROFF_V && face === "-x") { this.troff.set(line, 0, c); this.troffLit = p.lit; }
        if (vi === BAKERY_V && face === "+x") this.bakery.set(line, 0, c);
        s += L;
      }
    };
    row("+x", -SW, -48, 50, 11, [[18, 22]], [[-20, BAKERY_V]]);
    row("-x", SW, -48, 50, 23, [[18, 22]], [[8, TROFF_V]]);
    row("-x", -SW - 16.2, -48, 50, 37, [[18, 22]]);
    row("+x", SW + 16.2, -48, 50, 41, [[18, 22]]);
    row("+x", SQ.x0, SQ.z0 + 1, SQ.z1 - 1, 53);
    row("-x", SQ.x1, SQ.z0 + 1, SQ.z1 - 1, 59);
    row("+z", SQ.z0, SQ.x0, SQ.x1, 61);
    row("-x", -32, SQ.z0, SQ.z1, 67); row("+x", 32, SQ.z0, SQ.z1, 71);
    row("-z", 52, -SW - 16, SW + 16, 73);
    place(stage(), STAGE.x, 0, STAGE.z, 0, 1, 4);
    place(well(), WELL.x, 0, WELL.z, 0.3, 1, 5);
    place(marketStall(1, "red"), 12.5, 0, -62, -Math.PI / 2, 1, 6);
    place(marketStall(2, "blue"), 12.5, 0, -70, -Math.PI / 2, 1, 7);
    place(marketStall(3, "green"), -13, 0, -80, Math.PI / 2, 1, 8);
    { const col = plinth(22); place(col, COLUMN.x, 0, COLUMN.z, 0, 1, 9); }
    const lan = wallLantern().object(this.vmat, 2);
    for (let z = -44; z < 48; z += 9) for (const sd of [-1, 1]) {
      const o = lan.clone(); o.position.set(sd * (SW - 0.02), 2.25, z + (sd > 0 ? 4.5 : 0)); o.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; R.add(o);
      this.lamps.push(o.children[1]); o.children[1].visible = false;
    }
    for (const [x, z] of [[-19.9, -60], [-19.9, -76], [19.9, -66], [19.9, -82]] as const) { const o = lan.clone(); o.position.set(x, 2.25, z); o.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; R.add(o); this.lamps.push(o.children[1]); o.children[1].visible = false; }
    place(cathedral(), -26, 0, -300, 0.12, 6, 10);
    // bakery counter: empty baskets, one with two loaves
    { const B = this.bakery; for (let i = 0; i < 3; i++) place(basket(i === 1 ? 2 : 0, i + 1), B.x + 0.04, 8 * VOX, B.z + 0.6 + (i - 1) * 0.75, 0, 1, 20 + i); }
    // ---------------- ROAD: the town wall with its gate, the road out through meadows
    groundPlane(400, 400, ROAD.x, ROAD.z, grassT);
    groundPlane(4.2, 80, ROAD.x, ROAD.z + 36, roadT, 16 * VOX, 0.03);
    groundPlane(60, 40, ROAD.x, ROAD.z - 30, cobT, 16 * VOX, 0.02);
    const tw = townWall(120, 60);
    for (let i = -5; i <= 5; i++) if (i !== 0) place(tw, ROAD.x + i * 10.8, 0, ROAD.z - 4, 0, 1, 30 + i);
    place(gateTower(), ROAD.x, 0, ROAD.z - 4, 0, 1, 31);
    for (let i = 0; i < 6; i++) putHouse((i * 3) % V.length, ROAD.x - 20 + i * 7, ROAD.z - 9, "-z");
    const lin1 = linden(1), lin2 = linden(2);
    for (const [x, z, k] of [[-9, 6, 0], [8, 10, 1], [-12, 22, 1], [11, 30, 0], [-7, 44, 0], [14, 52, 1], [-30, 30, 0], [30, 20, 1]] as const) place(k ? lin2 : lin1, ROAD.x + x, 0, ROAD.z + z, hash(x, z) * 6, 2, 40 + k);
    // ---------------- CHAPEL interior (cutaway, open to +z and +x)
    {
      const g = room({ w: 110, d: 84, h: 72, seed: 3, paper: RAMPS.stone, dots: RAMPS.rose });
      g.box(0, 0, 0, 110, 2, 84, (x, _y, z) => ((x % 10 === 0 || z % 10 === 0) ? ST[2] : hash(Math.floor(x / 10), Math.floor(z / 10)) < 0.3 ? ST[4] : ST[3]));
      for (let x = 40; x < 70; x++) for (let y = 30; y < 62; y++) if (y < 52 || Math.hypot(x - 54.5, y - 52) < 15) { const glass = (x + y) % 5 === 0 ? RAMPS.dwood[1] : null; if (glass) g.set(x, y, 1, glass); else g.lamp(x, y, 1, (Math.floor(x / 4) + Math.floor(y / 4)) % 3 === 0 ? "#e86a40" : (Math.floor(x / 4) + Math.floor(y / 4)) % 3 === 1 ? "#5a8ad8" : "#f0c060"); }
      place(g, CHAPEL.x, 0, CHAPEL.z, 0, 1, 50, AO_INTERIOR);
      const back = CHAPEL.z - 84 * VOX / 2;
      place(altar(), CHAPEL.x + 0.4, 2 * VOX, back + 0.8, 0, 1, 51, AO_INTERIOR);
      place(plinth(10), CHAPEL.x - 1.9, 2 * VOX, back + 1.0, 0, 1, 52, AO_INTERIOR);
      const cdl = candle(16);
      for (const [x, y, z] of [[-0.6, 12 * VOX, 0.5], [1.4, 12 * VOX, 0.5], [-2.3, 12 * VOX, 1.0], [-1.5, 12 * VOX, 1.0], [-0.1, 12 * VOX, 0.75]] as const) place(cdl, CHAPEL.x + x, y, back + z, 0, 1, 53);
      place(bench(30), CHAPEL.x + 0.2, 2 * VOX, back + 3.1, 0, 1, 54, AO_INTERIOR);
      this.props.shoes = place(redShoes(), CHAPEL.x + 0.5, 8 * VOX, back + 3.1, 0.35, 1, 55);
      const hc = handCross();
      place(hc, CHAPEL.x - 0.15, 8 * VOX, back + 3.0, -0.3, 1, 56).rotation.x = -Math.PI / 2;
      place(hc, CHAPEL.x + 0.95, 8 * VOX, back + 3.15, 0.5, 1, 56).rotation.x = -Math.PI / 2;
    }
    // ---------------- ROOM: the physicians
    {
      const g = room({ w: 90, d: 70, h: 50, seed: 5 });
      g.stamp(bookshelf(26, 34, 6, 3), 8, 2, 2); g.stamp(bookshelf(20, 34, 6, 4), 36, 2, 2);
      for (const x of [62, 82]) for (let y = 16; y < 36; y++) for (let xx = x; xx < x + 10; xx++) g.set(xx, y, 1, (xx + y) % 2 ? RAMPS.slate[1] : RAMPS.slate[2]);
      place(g, ROOM.x, 0, ROOM.z, 0, 1, 60, AO_INTERIOR);
      const tb = new VoxelGrid(22, 9, 12); tb.box(0, 7, 0, 22, 9, 12, RAMPS.mahog[3]); for (const x of [1, 19]) for (const z of [1, 9]) tb.box(x, 0, z, x + 2, 7, z + 2, RAMPS.mahog[2]);
      place(tb, ROOM.x + 0.6, 2 * VOX, ROOM.z - 0.6, 0, 1, 61, AO_INTERIOR);
      place(flask(), ROOM.x + 0.2, 11 * VOX, ROOM.z - 0.65, 0, 1, 62);
      place(ledger(4), ROOM.x + 1.05, 11 * VOX, ROOM.z - 0.55, 0.2, 1, 63);
      place(candle(12), ROOM.x + 1.5, 11 * VOX, ROOM.z - 0.9, 0, 1, 64);
    }
    // ---------------- DESK: the city clerk's desk with the ledger, a candle
    {
      const g = room({ w: 60, d: 40, h: 40, seed: 7, paper: RAMPS.plaster, dots: RAMPS.wood });
      place(g, DESK.x, 0, DESK.z, 0, 1, 70, AO_INTERIOR);
      place(writingDesk(), DESK.x, 2 * VOX, DESK.z - 0.4, 0, 1, 71, AO_INTERIOR);
      const lg = place(ledger(7), DESK.x, 13.2 * VOX, DESK.z - 0.4, 0, 1, 72); lg.rotation.x = 0.32;
      place(candle(18), DESK.x + 0.72, 12.4 * VOX, DESK.z - 0.62, 0, 1, 73);
    }
    // ---------------- FIELD: rye with ergot, lindens, a farmhouse far off
    groundPlane(400, 400, FIELD.x, FIELD.z, soilT);
    {
      const ps = [ryePatch(111, 111, 1, 0.012), ryePatch(111, 111, 2, 0.012), ryePatch(111, 111, 3, 0.012)];
      const near = ryePatch(150, 130, 9, 0.1, 2, 0.62).object(this.vmat, 9);
      const objs = ps.map((p, i) => p.object(this.vmat, i + 1));
      for (let i = -3; i < 4; i++) for (let j = -5; j < 1; j++) { const o = objs[(((i + 9 + j * 2) % 3) + 3) % 3].clone(); o.position.set(FIELD.x + i * 10, 0, FIELD.z + j * 10); o.rotation.y = ((i + j + 8) % 4) * Math.PI / 2; R.add(o); }
      near.position.set(FIELD.x + 0.2, 0, FIELD.z + 8.4); R.add(near);
      for (const [x, z, k] of [[-14, -40, 0], [16, -52, 1], [26, -30, 0], [-34, -24, 1]] as const) place(k ? lin2 : lin1, FIELD.x + x, 0, FIELD.z + z, k, 2, 80 + k);
      putHouse(4, FIELD.x + 8, FIELD.z - 58, "+z");
    }

    // ---------------- music props, actors, dust
    this.props.drum = place(drum(), 0, 0, 0, 0, 1, 90); this.props.shawm = place(shawm(), 0, 0, 0, 0, 1, 91); this.props.fiddle = place(fiddle(), 0, 0, 0, 0, 1, 92);
    this.props.drumLeft = place(drum(), STAGE.x + 1.2, STAGE_Y, STAGE.z + 0.6, 0.4, 1, 93);
    for (const k of ["troffea", "husband", "doc1", "doc2", "priest", "statue", "statue2", "baker", "m0", "m1", "m2", "victim", "f1", "f2"]) this.A[k] = makeActor(k, R);
    for (let i = 0; i < 300; i++) this.C.push(makeActor("c" + i, R));
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex(i % 3), transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color(0.8, 0.74, 0.66) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; R.add(mesh); this.dust.push({ mesh, mat, seed: i + 1 });
    }
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 260;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    R.add(this.sun, this.sun.target);
  }

  setLight(L: Light, scene: THREE.Scene, sunAt: THREE.Vector3, sunDir = SUN_DIR, shadowR = 24) {
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = 1.0;
    CHAR.uCharTint.value.set(1.0, 0.94, 0.86); CHAR.uCharShade.value = 0.8;
    if (L === LIGHTS.night) CHAR.uCharTint.value.set(0.62, 0.68, 0.92);
    if (L === LIGHTS.dusk) CHAR.uCharTint.value.set(1.0, 0.82, 0.74);
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1]; fog.far = L.fog[2];
    this.sun.intensity = L.sun; this.sun.target.position.copy(sunAt); this.sun.position.copy(sunAt).addScaledVector(sunDir, 120);
    const sc = this.sun.shadow.camera; if (sc.right !== shadowR) { sc.left = -shadowR; sc.right = shadowR; sc.top = shadowR; sc.bottom = -shadowR; sc.updateProjectionMatrix(); }
    for (const l of this.lamps) l.visible = L.lamps;
  }

  person(key: string, look: Look, pos: THREE.Vector3, v: View, t: number, o: { dir?: [number, number]; walk?: boolean; expr?: Expr; facing?: Facing; mirror?: boolean; seed?: number; arm?: Pose["arm"]; frame?: number } = {}) {
    const fd = o.facing ? { facing: o.facing, mirror: !!o.mirror } : o.dir ? facingFor(o.dir, pos, v) : { facing: "front" as Facing, mirror: false };
    const P: Pose = { facing: fd.facing, mirror: fd.mirror, frame: o.frame ?? (o.walk ? stepFrame(t + (o.seed ?? 1) * 0.21) : -1), expr: o.expr, blink: blinkAt(o.seed ?? 3, t), arm: o.arm };
    show(this.A[key], charFrame(key, look, P), pos);
    return this.A[key];
  }
  /** a crowd member from the pool: look index li */
  folk(li: number, pos: THREE.Vector3, v: View, t: number, o: { dir?: [number, number]; walk?: boolean; expr?: Expr; facing?: Facing; mirror?: boolean; seed?: number; arm?: Pose["arm"] } = {}) {
    if (this.nc >= this.C.length) return null;
    const a = this.C[this.nc++], k = li % N_LOOKS;
    const fd = o.facing ? { facing: o.facing, mirror: !!o.mirror } : o.dir ? facingFor(o.dir, pos, v) : { facing: "front" as Facing, mirror: false };
    const P: Pose = { facing: fd.facing, mirror: fd.mirror, frame: o.walk ? stepFrame(t + (o.seed ?? li) * 0.21) : -1, expr: o.expr, blink: blinkAt(o.seed ?? li, t), arm: o.arm };
    show(a, charFrame("f" + k, LOOKS[k], P), pos);
    return a;
  }
  /** the dance: stepping feet, arms thrown up in turns, a hop and a sway; energy 0..1; spin = turns round */
  dance(key: string | null, look: Look | number, pos: THREE.Vector3, v: View, t: number, seed: number, o: { energy?: number; expr?: Expr; spin?: boolean; facing?: Facing } = {}) {
    const en = o.energy ?? 1, ph = hash(seed, 1) * 10, rate = 1.6 + 0.9 * hash(seed, 2);
    const beat = t * rate * (0.55 + 0.45 * en) + ph;
    const arms: Pose["arm"][] = en > 0.45 ? ["both", "up", "down", "left"] : ["down", "down", "up", "down"];
    const arm = arms[Math.floor(beat) % 4];
    let facing: Facing = o.facing ?? "front", mirror = Math.floor(beat * 0.5) % 2 === 1;
    if (o.spin) { const q = Math.floor(beat * 0.5) % 4; facing = (["front", "side", "back", "side"] as Facing[])[q]; mirror = q === 3; }
    else if (!o.facing && Math.floor(beat * 0.5 + ph) % 5 === 0) facing = "side";
    const exprs: Expr[] = ["neutral", "sad", "shock", "neutral", "sad"];
    const expr = o.expr ?? exprs[Math.floor(hash(seed, 3) * exprs.length)];
    const P: Pose = { facing, mirror, frame: stepFrame(t + ph, 4, 4 + 6 * en), expr, blink: blinkAt(seed, t), arm };
    let a: Actor | null;
    if (key) { a = this.A[key]; show(a, charFrame(key, look as Look, P), pos); }
    else { if (this.nc >= this.C.length) return null; a = this.C[this.nc++]; const k = (look as number) % N_LOOKS; show(a, charFrame("f" + k, LOOKS[k], P), pos); }
    a.mesh.position.y += 0.07 * en * Math.abs(Math.sin(Math.PI * beat));
    a.mesh.userData.roll = 0.09 * en * Math.sin(Math.PI * beat * 0.5);
    return a;
  }
  /** a crowd of dancers scattered over rectangles [x0, x1, z0, z1]; count n; skip points inside `avoid` boxes */
  crowd(n: number, rects: [number, number, number, number][], v: View, t: number, seed: number, o: { energy?: number; avoid?: [number, number, number, number][]; frac?: number; still?: boolean } = {}) {
    const area = rects.map((r) => (r[1] - r[0]) * (r[3] - r[2])), tot = area.reduce((s, a) => s + a, 0);
    for (let i = 0; i < n; i++) {
      let u = hash(seed + i, 1) * tot, ri = 0; while (ri < rects.length - 1 && u > area[ri]) { u -= area[ri]; ri++; }
      const r = rects[ri], x = r[0] + hash(seed + i, 2) * (r[1] - r[0]), z = r[2] + hash(seed + i, 3) * (r[3] - r[2]);
      if (o.avoid?.some((b) => x > b[0] && x < b[1] && z > b[2] && z < b[3])) continue;
      if (o.frac !== undefined && hash(seed + i, 9) > o.frac) continue;
      if (o.still) this.folk(i * 3 + seed, v3(x, 0, z), v, t, { facing: "front", seed: i, expr: hash(i, 4) < 0.5 ? "shock" : "sad" });
      else this.dance(null, i * 3 + seed, v3(x, 0, z), v, t, seed * 31 + i, { energy: (o.energy ?? 1) * (0.7 + 0.3 * hash(seed + i, 5)), spin: hash(seed + i, 6) < 0.2 });
    }
  }
  placeProp(name: string, p: THREE.Vector3, ry = 0) { const o = this.props[name]; o.visible = true; o.position.copy(p); o.rotation.set(0, ry, 0); }
  /** musicians on the stage: drummer, piper, fiddler (instruments follow the lens) */
  band(v: View, t: number, playing: boolean) {
    const toCam = (p: THREE.Vector3) => v.pos.clone().sub(p).setY(0).normalize();
    const pos = [v3(STAGE.x - 1.5, STAGE_Y, STAGE.z - 1.0), v3(STAGE.x, STAGE_Y, STAGE.z - 1.3), v3(STAGE.x + 1.5, STAGE_Y, STAGE.z - 1.0)];
    const bob = (k: number) => (playing ? 0.025 * Math.abs(Math.sin(t * 6.3 + k)) : 0);
    this.person("m0", MUS[0], pos[0].clone().setY(STAGE_Y + bob(0)), v, t, { facing: "front", seed: 21, expr: "neutral" });
    this.person("m1", MUS[1], pos[1].clone().setY(STAGE_Y + bob(1)), v, t, { facing: "front", seed: 22, arm: playing ? "both" : "down" });
    this.person("m2", MUS[2], pos[2].clone().setY(STAGE_Y + bob(2)), v, t, { facing: "front", seed: 23, arm: "down" });
    const c0 = toCam(pos[0]), c1 = toCam(pos[1]), c2 = toCam(pos[2]);
    this.placeProp("drum", pos[0].clone().addScaledVector(c0, 0.22).setY(STAGE_Y + 0.72 + bob(0)), 0);
    this.placeProp("shawm", pos[1].clone().addScaledVector(c1, 0.12).setY(STAGE_Y + 1.18 + bob(1)), Math.atan2(c1.x, c1.z));
    this.props.shawm.rotation.x = 0.9;
    this.placeProp("fiddle", pos[2].clone().addScaledVector(c2, 0.1).setY(STAGE_Y + 0.92 + bob(2)), Math.atan2(c2.x, c2.z));
    this.props.fiddle.rotation.z = -0.5;
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const k = shotOf(f), id = SHOTS[k][0], [a, b] = span(k), u = lin(f, a, b), e = ease(u), t = f / FPS, tl = (f - a) / FPS;
    for (const ac of Object.values(this.A)) ac.mesh.visible = false;
    for (const ac of this.C) ac.mesh.visible = false;
    this.nc = 0; this.moon.visible = false;
    for (const n of ["drum", "shawm", "fiddle"]) this.props[n].visible = false;
    if (this.troffLit) this.troffLit.visible = false;
    this.dust.forEach((d) => (d.mesh.visible = false));
    let v: View;
    const iso = (target: THREE.Vector3, h: number, from: [number, number, number]) => isoView(target, h, from);
    const FROM: [number, number, number] = [-0.14, 1.08, 1];
    const T = this.troff, B = this.bakery;
    const street: [number, number, number, number] = [-SW + 0.6, SW - 0.6, -46, 46];
    const square: [number, number, number, number] = [SQ.x0 + 2, SQ.x1 - 2, SQ.z0 + 2, SQ.z1 - 1];
    const avoid: [number, number, number, number][] = [[STAGE.x - 3.4, STAGE.x + 3.4, STAGE.z - 2.4, STAGE.z + 3.2], [WELL.x - 1.4, WELL.x + 1.4, WELL.z - 1.4, WELL.z + 1.4], [10.5, 14, -73, -59], [-15, -11, -83, -77], [COLUMN.x - 0.8, COLUMN.x + 0.8, COLUMN.z - 0.8, COLUMN.z + 0.8]];

    switch (id) {
      case "hook": {                                                          // dusk: a packed street of dancers, lanterns, the spire
        const cp = v3(0.9 - 0.3 * e, 1.15, 13.5 - 1.2 * e);
        v = eye(cp, v3(0.2, 1.75, 0), 46, 7.5);
        this.setLight(LIGHTS.dusk, scene, v3(0, 0, 4), v3(-0.75, 0.32, -0.55).normalize(), 20);
        this.dance("troffea", TROFFEA, v3(0.5, 0, 6.4), v, t, 1, { spin: false });
        this.crowd(60, [[-SW + 0.5, SW - 0.5, -16, 6.6]], v, t, 5);
        break;
      }
      case "townIso": {                                                       // morning Strasbourg; one woman alone in her street
        v = iso(lerpV(v3(3.4, 0, T.z - 1.5), v3(3.1, 0, T.z - 2.6), e), 20, [-0.32, 1.0, 1]);
        this.setLight(LIGHTS.day, scene, v.look, SUN_DIR, 26);
        this.person("troffea", TROFFEA, v3(T.x - 0.9, 0, T.z), v, t, { facing: "side", mirror: true, seed: 1 });
        for (let i = 0; i < 4; i++) this.folk(i * 5 + 2, v3(-2.6 + i * 0.4, 0, T.z - 14 + i * 2.5 + tl * 0.7), v, t, { dir: [0, 1], walk: true, seed: i });
        break;
      }
      case "door": {                                                          // she steps out of her door into the street and starts to dance
        v = eye(v3(-2.3 + 0.25 * e, 1.35, T.z + 6.4 - 0.5 * e), v3(T.x - 0.6, 1.25, T.z - 0.2), 44);
        this.setLight(LIGHTS.day, scene, v3(T.x, 0, T.z), SUN_DIR, 16);
        const go = W[1][11] - 4;                                              // "starts"
        const w = lin(f, a + 4, go);
        const p = v3(T.x - 0.35 - 1.3 * ease(w), 0, T.z + 0.2);
        if (f < go) this.person("troffea", TROFFEA, p, v, t, { dir: [-1, 0], walk: w > 0 && w < 1, seed: 1 });
        else this.dance("troffea", TROFFEA, p, v, t - go / FPS, 1, { energy: 0.6 + 0.4 * lin(f, go, go + 30), expr: "neutral" });
        break;
      }
      case "husband": {                                                       // no music; her husband begs; the sun swings round (days)
        v = eye(v3(-1.6 + 0.3 * e, 1.45, T.z + 5.6 - 0.6 * e), v3(T.x - 1.3, 1.2, T.z - 0.3), 44, 5.6);
        const ang = -1.0 + 2.3 * u;
        this.setLight(LIGHTS.day, scene, v3(T.x, 0, T.z), v3(Math.sin(ang) * 0.8, 0.75, Math.cos(ang) * 0.5).normalize(), 14);
        this.dance("troffea", TROFFEA, v3(T.x - 1.7, 0, T.z + 0.4), v, t, 1, { energy: 0.75, expr: "sad" });
        const beg = f >= W[2][3] - 2;
        this.person("husband", HUSBAND, v3(T.x - 0.45, 0, T.z - 0.6), v, t, { facing: "front", arm: beg ? "point" : "down", expr: beg ? "sad" : "shock", seed: 2 });
        break;
      }
      case "join": {                                                          // neighbours step out of their doors and join
        v = eye(v3(0.6 - 0.2 * e, 1.7, T.z + 13 - 1.5 * e), v3(0.4, 1.0, T.z - 5), 44, 11);
        this.setLight(LIGHTS.day, scene, v3(0, 0, T.z - 4), SUN_DIR, 22);
        this.dance("troffea", TROFFEA, v3(T.x - 1.8, 0, T.z + 0.2), v, t, 1, { energy: 0.8 });
        for (let i = 0; i < 26; i++) {
          const sd = i % 2 ? 1 : -1, z0 = T.z - 14 + hash(i, 1) * 15, ts = a + 4 + hash(i, 2) * (b - a) * 0.75;
          if (f < ts) continue;
          const tgt = v3(sd * (0.6 + hash(i, 3) * 2.4), 0, z0 + (hash(i, 4) - 0.5) * 2), door = v3(sd * (SW - 0.3), 0, z0);
          const w = lin(f, ts, ts + 30);
          if (w < 1) this.folk(i * 3 + 7, lerpV(door, tgt, ease(w)), v, t, { dir: [tgt.x - door.x, tgt.z - door.z], walk: true, seed: i });
          else this.dance(null, i * 3 + 7, tgt, v, t, 50 + i, { energy: 0.5 + 0.5 * lin(f, ts + 30, ts + 70) });
        }
        break;
      }
      case "doctors": {                                                       // two physicians: overheated blood
        v = eye(v3(ROOM.x + 1.9 - 0.25 * e, 1.5, ROOM.z + 3.0 - 0.4 * e), v3(ROOM.x + 0.3, 1.25, ROOM.z - 1.0), 42, 3.6);
        this.setLight(LIGHTS.interior, scene, v3(ROOM.x, 0, ROOM.z), v3(0.45, 0.8, 0.5).normalize(), 8);
        this.person("doc1", DOC1, v3(ROOM.x - 0.55, 2 * VOX, ROOM.z - 1.35), v, t, { facing: "front", expr: f > W[4][4] ? "talk" : "neutral", arm: f > W[4][3] ? "point" : "down", seed: 4 });
        this.person("doc2", DOC2, v3(ROOM.x + 1.15, 2 * VOX, ROOM.z - 1.45), v, t, { facing: "front", expr: "smug", seed: 5 });
        break;
      }
      case "more": {                                                          // "More dancing."
        v = eye(v3(0.4, 1.25, -4.5 - 0.6 * e), v3(0.1, 1.3, -11), 44, 5.2);
        this.setLight(LIGHTS.day, scene, v3(0, 0, -11), SUN_DIR, 14);
        for (let i = 0; i < 9; i++) this.dance(null, i * 5 + 11, v3(-2.4 + (i % 3) * 2.2 + hash(i, 1) * 0.6, 0, -9.5 - Math.floor(i / 3) * 1.8 - hash(i, 2)), v, t, 80 + i, { energy: 1 });
        break;
      }
      case "squareIso": {                                                     // the market square: the stage, musicians arriving
        v = iso(lerpV(v3(0, 0, -71), v3(0.4, 0, -72.5), e), 18, FROM);
        this.setLight(LIGHTS.late, scene, v.look, SUN_DIR, 26);
        const up = lin(f, a, a + 50);
        if (up >= 1) this.band(v, t, true);
        else for (let i = 0; i < 3; i++) this.person("m" + i, MUS[i], v3(STAGE.x - 1.5 + i * 1.5, 0, STAGE.z + 6 - 3.2 * ease(up)), v, t, { dir: [0, -1], walk: true, seed: 21 + i });
        this.crowd(110, [square], v, t, 9, { avoid, energy: 0.9 });
        break;
      }
      case "pull": {                                                          // onlookers at the edge begin to sway, then step in
        v = eye(v3(2.6 - 0.3 * e, 2.3, STAGE.z + 13.5 - 0.8 * e), v3(0.2, 1.4, STAGE.z + 1), 44, 11);
        this.setLight(LIGHTS.late, scene, v3(0, 0, STAGE.z + 4), SUN_DIR, 18);
        this.band(v, t, true);
        this.crowd(16, [[-3.2, 3.2, STAGE.z + 3.6, STAGE.z + 6.5]], v, t, 21, { energy: 1 });
        for (let i = 0; i < 6; i++) {
          const p = v3(-1.9 + i * 0.75 + hash(i, 1) * 0.3, 0, STAGE.z + 7.0 + hash(i, 2) * 0.6), ts = a + 10 + i * ((b - a) * 0.11);
          if (f < ts) this.folk(i * 7 + 3, p, v, t, { facing: "back", seed: 30 + i });
          else this.dance(null, i * 7 + 3, p, v, t - ts / FPS, 120 + i, { energy: lin(f, ts, ts + 40), facing: "back" });
        }
        break;
      }
      case "cityIso": {                                                       // a month: the square and the street are full of dancers
        v = iso(lerpV(v3(0, 0, -60), v3(0.6, 0, -56), e), 30 + 3 * e, FROM);
        this.setLight(LIGHTS.late, scene, v.look, SUN_DIR, 34);
        this.band(v, t, true);
        this.crowd(150, [square], v, t, 31, { avoid, energy: 0.9 });
        this.crowd(110, [[-SW + 0.4, SW - 0.4, -48, -14]], v, t, 37, { energy: 0.9 });
        break;
      }
      case "collapse": {                                                      // dusk: one sinks; two friends catch them
        const P = v3(0.7, 0, -2.4);
        v = eye(v3(P.x + 0.2 - 0.15 * e, 1.6, P.z + 6.6 - 0.5 * e), v3(P.x - 0.55, 0.65, P.z), 44, 6.4);
        this.setLight(LIGHTS.dusk, scene, P, v3(-0.75, 0.32, -0.55).normalize(), 14);
        const fall = W[8][5] - 6, w = ease(lin(f, fall, fall + 16));
        const vic = f < fall ? this.dance("victim", LOOKS[5], P, v, t, 7, { energy: 0.35, expr: "sad" }) : this.person("victim", LOOKS[5], P, v, t, { facing: "front", expr: "sad", seed: 7 });
        if (vic && f >= fall) { vic.mesh.userData.roll = 1.38 * w; vic.mesh.position.x -= 0.15 * w; }
        const c = ease(lin(f, fall + 4, fall + 22));
        this.person("f1", LOOKS[8], v3(P.x - 1.9 + 0.7 * c, 0, P.z - 0.7), v, t, { facing: c > 0 && c < 1 ? "side" : "front", walk: c > 0 && c < 1, expr: "shock", arm: c >= 1 ? "point" : "down", seed: 8 });
        this.person("f2", LOOKS[12], v3(P.x + 1.1 - 0.5 * c, 0, P.z + 0.5), v, t, { facing: c > 0 && c < 1 ? "side" : "front", mirror: true, walk: c > 0 && c < 1, expr: "shock", arm: c >= 1 ? "left" : "down", seed: 9 });
        this.crowd(18, [[-SW + 0.5, SW - 0.5, -14, -5.5]], v, t, 41, { energy: 0.4 });
        break;
      }
      case "ledger": {                                                        // the city's own records: a ledger by candlelight
        v = eye(v3(DESK.x + 0.45 - 0.08 * e, 1.85 - 0.06 * e, DESK.z + 1.25 - 0.15 * e), v3(DESK.x + 0.1, 1.15, DESK.z - 0.42), 40, 1.6);
        this.setLight(LIGHTS.interior, scene, v3(DESK.x, 0, DESK.z), v3(0.5, 0.8, 0.4).normalize(), 4);
        break;
      }
      case "stageEmpty": {                                                    // music banned: the empty stage, a drum left behind
        v = eye(v3(2.6 - 0.3 * e, 2.4, STAGE.z + 7.5 - 0.6 * e), v3(0.4, 1.0, STAGE.z - 1), 44, 7.2);
        this.setLight(LIGHTS.dusk, scene, STAGE, v3(-0.75, 0.32, -0.55).normalize(), 14);
        for (let i = 0; i < 4; i++) this.folk(i * 9 + 4, v3(-4.5 + i * 1.6 + tl * 0.9, 0, STAGE.z - 5.2 - (i % 2) * 0.8), v, t, { dir: [1, 0.1], walk: true, seed: 40 + i, expr: "sad" });
        break;
      }
      case "road": {                                                          // out through the gate: the worst cases, led by a priest
        v = iso(lerpV(v3(ROAD.x + 0.5, 0, ROAD.z + 6), v3(ROAD.x + 0.2, 0, ROAD.z + 9), e), 24, [0.42, 0.95, 1]);
        this.setLight(LIGHTS.day, scene, v.look, SUN_DIR, 28);
        const z0 = ROAD.z + 2 + tl * 1.1;
        this.person("priest", PRIEST, v3(ROAD.x - 0.4, 0, z0 + 3.2), v, t, { dir: [0, 1], walk: true, seed: 31 });
        for (let i = 0; i < 5; i++) {
          const p = v3(ROAD.x + (i % 2 ? 0.7 : -0.7), 0, z0 + 1.4 - i * 1.1);
          if (i % 2 === 0) this.dance(null, i * 11 + 2, p.clone().setZ(p.z), v, t, 140 + i, { energy: 0.35 });
          else this.folk(i * 11 + 2, p, v, t, { dir: [0, 1], walk: true, seed: 50 + i });
        }
        break;
      }
      case "statue": {                                                        // the shrine of St Vitus: the saint on his plinth, candles
        const back = CHAPEL.z - 84 * VOX / 2;
        const S = v3(CHAPEL.x - 1.9, 2 * VOX + 10 * VOX, back + 1.0);
        v = eye(v3(S.x + 1.3 - 0.2 * e, 0.9, S.z + 3.4 - 0.4 * e), v3(S.x + 0.1, 1.85, S.z), 42, 3.6);
        this.setLight(LIGHTS.chapel, scene, S, v3(0.35, 0.75, 0.6).normalize(), 8);
        this.person("statue", STATUE, S, v, 0, { facing: "front", expr: "neutral", arm: "point", seed: 1 });
        break;
      }
      case "shoes": {                                                         // red shoes and small crosses on the bench; a dancer waits
        const back = CHAPEL.z - 84 * VOX / 2;
        v = eye(v3(CHAPEL.x + 1.3 - 0.1 * e, 1.3 - 0.05 * e, back + 5.6 - 0.2 * e), v3(CHAPEL.x + 0.3, 0.85, back + 2.6), 40, 2.9);
        this.setLight(LIGHTS.chapel, scene, v3(CHAPEL.x, 0, back + 2), v3(0.35, 0.75, 0.6).normalize(), 8);
        this.person("statue", STATUE, v3(CHAPEL.x - 1.9, 12 * VOX, back + 1.0), v, 0, { facing: "front", arm: "point", seed: 1 });
        this.person("priest", PRIEST, v3(CHAPEL.x - 0.6, 2 * VOX, back + 2.2), v, t, { facing: "front", seed: 31, arm: "point" });
        this.person("troffea", TROFFEA, v3(CHAPEL.x + 1.2, 2 * VOX, back + 2.0), v, t, { facing: "front", expr: "sad", seed: 1 });
        break;
      }
      case "still": {                                                         // September: an ordinary street again
        v = eye(v3(0.8 - 0.2 * e, 1.6, 30 - 1.5 * e), v3(0.2, 2.6, 0), 44, 18);
        this.setLight(LIGHTS.day, scene, v3(0, 0, 14), SUN_DIR, 28);
        for (let i = 0; i < 6; i++) { const dz = i % 2 ? 1 : -1; this.folk(i * 13 + 6, v3(-2.6 + i * 1.0, 0, 6 + hash(i, 1) * 14 + dz * tl * 1.1), v, t, { dir: [0, dz], walk: true, seed: 60 + i }); }
        break;
      }
      case "what": {                                                          // so what caused it? her door, empty
        v = eye(v3(-1.9 + 0.35 * e, 1.25, T.z + 4.8 - 0.8 * e), v3(T.x, 1.4, T.z), 42);
        this.setLight(LIGHTS.day, scene, T, SUN_DIR, 12);
        break;
      }
      case "rye": {                                                           // rye heads with dark ergot spurs
        v = eye(v3(FIELD.x + 0.3 - 0.15 * e, 1.6, FIELD.z + 11.4 - 0.25 * e), v3(FIELD.x + 0.2, 0.95, FIELD.z + 9.6), 40, 1.9);
        this.setLight(LIGHTS.day, scene, v3(FIELD.x, 0, FIELD.z + 8), SUN_DIR, 14);
        this.folk(23, v3(FIELD.x - 4, 0, FIELD.z - 6 + tl * 0.4), v, t, { dir: [0, 1], walk: true, seed: 70 });
        break;
      }
      case "but": {                                                           // ...but they danced for days
        v = eye(v3(-0.6 + 0.2 * e, 1.3, -18 - 0.5 * e), v3(0.2, 1.2, -23), 44, 4.8);
        this.setLight(LIGHTS.late, scene, v3(0, 0, -23), SUN_DIR, 14);
        this.dance(null, 17, v3(-0.4, 0, -22.4), v, t, 201, { energy: 1, spin: true });
        this.dance(null, 22, v3(1.0, 0, -23.5), v, t, 202, { energy: 1 });
        this.crowd(14, [[-SW + 0.5, SW - 0.5, -34, -25]], v, t, 51, { energy: 0.9 });
        break;
      }
      case "famine": {                                                        // famine: a thin queue at the bakery, empty baskets
        v = eye(v3(B.x + 5.8 - 0.4 * e, 1.6, B.z + 3.6 - 0.3 * e), v3(B.x + 1.2, 1.15, B.z + 0.7), 44, 5.4);
        this.setLight(LIGHTS.grey, scene, B, SUN_DIR, 14);
        this.person("baker", BAKER, v3(B.x - 0.6, 0, B.z + 0.6), v, t, { facing: "front", expr: "sad", seed: 33 });
        for (let i = 0; i < 6; i++) this.folk(i * 4 + 9, v3(B.x + 0.75 + i * 0.62, 0, B.z + 0.55 + (i % 2) * 0.15 - i * 0.05), v, t, { facing: "side", mirror: true, expr: "sad", seed: 80 + i });
        break;
      }
      case "niche": {                                                         // a city that believed a saint could make you dance
        const S = v3(COLUMN.x, COL_H, COLUMN.z);
        v = eye(v3(S.x + 2.4 - 0.3 * e, 0.95, S.z + 4.6 - 0.4 * e), v3(S.x, 2.5, S.z), 42, 5);
        this.setLight(LIGHTS.grey, scene, S, SUN_DIR, 14);
        this.person("statue2", STATUE, S, v, 0, { facing: "front", arm: "point", seed: 1 });
        for (let i = 0; i < 3; i++) this.folk(i * 6 + 5, v3(S.x - 3.2 + tl * 0.9 + i * 1.1, 0, S.z - 1.6 - i * 0.6), v, t, { dir: [1, 0], walk: true, seed: 90 + i, expr: "sad" });
        break;
      }
      case "yawn": {                                                          // fear spreads like a yawn across a room
        v = eye(v3(1.4 - 0.15 * e, 1.55, -53 - 0.3 * e), v3(-0.4, 1.3, -59), 42, 4.6);
        this.setLight(LIGHTS.dusk, scene, v3(0, 0, -59), v3(-0.75, 0.32, -0.55).normalize(), 12);
        const y0 = W[14][13] - 22;                                            // the yawn starts before "yawn" and passes along
        for (let i = 0; i < 6; i++) {
          const dir = v.look.clone().sub(v.pos).setY(0).normalize(), perp = v3(-dir.z, 0, dir.x);
          const p = v.pos.clone().setY(0).addScaledVector(dir, 3.6 + i * 0.75).addScaledVector(perp, -0.75 + i * 0.32), ts = y0 + i * 9;
          const on = f >= ts && f < ts + 26;
          this.folk(i * 5 + 1, p, v, t, { facing: "front", expr: on ? "yawn" : "neutral", arm: on && i % 2 ? "left" : "down", seed: 100 + i });
        }
        break;
      }
      case "nightIso": {                                                      // night: the town asleep, one lit window
        v = iso(lerpV(v3(3.3, 0, T.z - 1.5), v3(3.1, 0, T.z - 0.5), e), 19 + 4 * e, [-0.32, 1.0, 1]);
        this.setLight(LIGHTS.night, scene, v.look, v3(0.35, 0.8, 0.45).normalize(), 28);
        for (const l of this.lamps) l.visible = false;
        if (this.troffLit) this.troffLit.visible = true;
        this.person("troffea", TROFFEA, v3(T.x - 1.4, 0, T.z + 0.3), v, t, { facing: "front", seed: 1 });
        break;
      }
      default: {                                                              // nightEnd: she stands in the street; on "danced", one step
        v = eye(v3(T.x - 4.4 + 0.3 * e, 1.25, T.z + 3.2 - 0.4 * e), v3(T.x - 1.2, 1.15, T.z + 0.1), 42, 3.4);
        this.setLight(LIGHTS.night, scene, v3(T.x, 0, T.z), v3(0.35, 0.8, 0.45).normalize(), 12);
        for (const l of this.lamps) l.visible = false;
        if (this.troffLit) this.troffLit.visible = true;
        this.moon.visible = true; this.moon.position.set(T.x - 60, 70, T.z - 140); this.moon.scale.setScalar(4); this.moon.lookAt(v.pos);
        const step = W[15][15] - 2, s = lin(f, step, step + 8);
        this.person("troffea", TROFFEA, v3(T.x - 1.3 - 0.12 * ease(s), 0, T.z + 0.2), v, t, { facing: s > 0 ? "side" : "front", mirror: true, frame: 0, arm: s > 0 ? "up" : "down", seed: 1 });
        if (s > 0) this.A.troffea.mesh.userData.roll = 0.06 * Math.sin(Math.PI * s);
      }
    }
    const isIso = v.fov === ISO_FOV;
    cam.near = isIso ? Math.max(1, v.focus * 0.55) : id === "ledger" || id === "shoes" ? 0.02 : 0.1;
    if (isIso && scene.fog) { const fg = scene.fog as THREE.Fog; fg.near += v.focus * 0.95; fg.far += v.focus * 1.1; }
    cam.position.copy(v.pos); cam.fov = v.fov; cam.lookAt(v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const ac of [...Object.values(this.A), ...this.C]) if (ac.mesh.visible) {
      ac.mesh.rotation.set(0, Math.atan2(cam.position.x - ac.mesh.position.x, cam.position.z - ac.mesh.position.z), 0);
      if (ac.mesh.userData.roll) ac.mesh.rotateZ(ac.mesh.userData.roll);
    }
    for (const d of this.dust) if (d.mesh.visible) d.mesh.quaternion.copy(cam.quaternion);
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

export const DancingShort: React.FC = () => {
  void LE;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 3000 }}>
        <Inner />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
