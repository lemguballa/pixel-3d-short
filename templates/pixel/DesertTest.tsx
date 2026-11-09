// Voxel desert-town look test: 6 s (180 f) vertical diorama shot. Our own procedural voxel buildings (desert.ts) with
// baked AO, pixel-sprite townsfolk (sprite.ts) walking, trading and talking, sand ground, warm afternoon sun with real
// shadows, glowing lamps into bloom, a long-lens high 3/4 camera that descends into the market, strong tilt-shift.
// inputProps: { pixel: { cell: 4, quant: true } } adds the optional retro pass; { pixel: { lens: false } } disables DOF.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES } from "./grade";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { blobMaterial } from "./cardshade";
import { spriteMaterial, spriteDepth } from "./spriteshade";
import { pixelatePass } from "./pixelate";
import { RAMPS } from "./palette";
import { SPR_W, SPR_H, PX_M, charFrame, shadowTex, stepFrame, blinkAt, spriteTex, hash, Look, Pose, Expr } from "./sprite";
import { VoxelGrid, VOX, loadVox } from "./voxel";
import { house, tower, stall, lampPost, pot, crate } from "./desert";

export const DESERT_TEST_FRAMES = 180;
/** props converted from 2D sprites by img2vox.py (public/pixel/vox/<pack>/, Kenney CC0 packs used as references);
 *  missing files are skipped. Keyed by file name, so keep names unique across packs */
const CONVERTED = [
  "desert-shooter-pack/barrel_red", "desert-shooter-pack/barrel_green", "desert-shooter-pack/cactus_big",
  "desert-shooter-pack/cactus_small", "desert-shooter-pack/cypress", "desert-shooter-pack/signpost",
  "desert-shooter-pack/boulder", "desert-shooter-pack/rocks_small", "desert-shooter-pack/chest",
  "tiny-town/bucket", "tiny-town/log", "test/lantern",
];
type Placed = [name: string, x: number, z: number, rotY: number];
const CONVERTED_AT: Placed[] = [
  ["barrel_red", -3.4, 1.0, 0], ["barrel_green", -3.75, 1.35, 0.4], ["cactus_big", 3.9, 8.5, 0.3], ["cactus_small", -4.0, 8.8, 2.0],
  ["cypress", 4.6, -24.5, 0], ["signpost", -3.9, 5.2, 1.3], ["lantern", -3.95, 1.9, 0], ["boulder", 4.4, 10.5, -0.4],
  ["rocks_small", -4.1, 10.2, 0.8], ["chest", 3.9, 2.4, -Math.PI / 2], ["bucket", -3.55, -0.4, 0], ["log", 3.8, 7.0, -1.2],
];
const FPS = 30;
const SKY_TOP = "#6ea4d4", SKY_HOR = "#f1d9ae", FOG = "#ecd3a6";

const smoother = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp3 = (a: number[], b: number[], t: number) => new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

// long lens, high 3/4 view (diorama), easing down into the market
const CAM = (f: number) => {
  const t = smoother(f / (DESERT_TEST_FRAMES - 1));
  return { pos: lerp3([7, 15, 30], [1.0, 3.0, 14.5], t), look: lerp3([-0.5, 1.5, -8], [-2.1, 1.2, 2.8], t), fov: 28 - 4 * t };
};

// desert townsfolk: robes, head wraps (our own looks)
const ROBE = (top: Look["top"], wrap: Look["top"], skin: Look["skin"] = "skin2"): Look =>
  ({ skin, hair: "hairBk", hairStyle: "short", top, bottom: top, shoes: "dwood", dress: true, hat: { kind: "hood", ramp: wrap } });
const TRADER: Look = { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "cloth", bottom: "dwood", shoes: "dwood", beard: true, hat: { kind: "hood", ramp: "white" }, belt: "ochre" };
const RUNNER: Look = { skin: "skin", hair: "hairBr", hairStyle: "spiky", top: "white", bottom: "adobe", shoes: "dwood", kid: true };

type Walker = { look: Look; seed: number; at: (t: number) => { x: number; z: number; dir: [number, number] | null; expr: Expr; arm?: Pose["arm"] } };
const CAST: Walker[] = [
  { look: TRADER, seed: 11, at: (t) => ({ x: -3.05, z: 3.0, dir: null, expr: Math.floor(t * 4) % 3 ? "talk" : "smug", arm: t > 2 && t < 4 ? "point" : "down" }) },
  { look: ROBE("blue", "white"), seed: 12, at: (t) => ({ x: -1.45, z: 3.1, dir: null, expr: t > 3.5 ? "happy" : "neutral" }) },
  { look: ROBE("white", "cloth", "skin"), seed: 13, at: (t) => ({ x: 0.4, z: -14 + 1.2 * t, dir: [0, 1], expr: "neutral" }) },
  { look: RUNNER, seed: 14, at: (t) => ({ x: 3.5 - 1.6 * t, z: -1.0, dir: [-1, 0], expr: "happy" }) },
  { look: ROBE("purple", "adobe"), seed: 15, at: (t) => ({ x: 1.6, z: -5 - 0.9 * t, dir: [0, -1], expr: "neutral" }) },
  { look: ROBE("green", "white"), seed: 16, at: (t) => ({ x: 2.6, z: 4.6, dir: null, expr: Math.floor(t * 3) % 2 ? "talk" : "neutral" }) },
  { look: ROBE("red", "white", "skin"), seed: 17, at: (t) => ({ x: 3.3, z: 4.2, dir: null, expr: "neutral" }) },
];

/** sand ground tile, one texel per voxel so ground and buildings share a grain */
const sandTex = () => spriteTex("tile|sandVox", 16, 16, (p) => {
  const S = RAMPS.sand, Ad = RAMPS.adobe;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const n = hash(x * 0.37 + 3, y * 0.91);
    p.set(x, y, n < 0.12 ? Ad[3] : n > 0.93 ? S[4] : S[3]);
  }
  for (let k = 0; k < 3; k++) { const x = Math.floor(hash(5, k) * 15), y = Math.floor(hash(6, k) * 16); p.set(x, y, Ad[2]); p.set(x + 1, y, Ad[2]); }
}, true);

class Desert {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d8", 2.8);
  actors: { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; blob: THREE.Mesh; w: Walker }[] = [];
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));

  place(g: VoxelGrid, x: number, z: number, rotY: number, seed = 1) {
    const grp = new THREE.Group();
    const m = new THREE.Mesh(g.geometry(0.035, seed), this.vmat);
    m.castShadow = m.receiveShadow = true;
    grp.add(m, g.lampMesh(5));
    grp.position.set(x, 0, z); grp.rotation.y = rotY; grp.scale.setScalar(g.scale); // small items: true size
    this.root.add(grp);
  }

  constructor(conv: Record<string, VoxelGrid> = {}) {
    const R = this.root;
    for (const [name, x, z, r] of CONVERTED_AT) if (conv[name]) this.place(conv[name], x, z, r, 70);
    // warm afternoon: warm key, violet-brown shade (never grey), a little warm lift
    TONE.uLitCol.value.set(1.62, 1.42, 1.12); TONE.uShadeCol.value.set(0.46, 0.38, 0.48); TONE.uShadeLift.value.set(0.06, 0.04, 0.05);
    TONE.uLambert.value = 0.35; TONE.uSideK.value = 0.86; TONE.uTerm.value = 0.15; TONE.uSat.value = 1.0;
    CHAR.uCharTint.value.set(1.0, 0.92, 0.84); CHAR.uCharShade.value = 0.8;

    const top = untone(SKY_TOP), hor = untone(SKY_HOR);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: top }, hor: { value: hor } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.6); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; R.add(sky);

    const sand = sandTex().clone(); sand.repeat.set(200 / (16 * VOX), 200 / (16 * VOX)); sand.needsUpdate = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), twoTone(new THREE.MeshLambertMaterial({ map: sand })));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; R.add(ground);

    // street along z, 9 m wide; left row faces +x, right row faces -x, a tower closes the far end
    const L = Math.PI / 2, Rr = -Math.PI / 2, half = 4.5;
    const row = (side: number, items: [VoxelGrid, number, number][]) => {
      for (const [g, z, seed] of items) this.place(g, side * (half + ((g.d - 14) * VOX) / 2), z, side < 0 ? L : Rr, seed);
    };
    row(-1, [
      [house(1, { w: 64, d: 40, h: 40, door: [20], windows: [[44, 12], [12, 26], [44, 26]], beams: 35, awning: 0, sideWindows: 2 }), 2.0, 1],
      [tower(2, 30, 104), -5.2, 2],
      [house(3, { w: 70, d: 44, h: 52, door: [50], windows: [[18, 12], [50, 34]], loggia: { x: 20, y: 28, w: 22 }, beams: 47, sideWindows: 3 }), -12.6, 3],
      [house(4, { w: 56, d: 40, h: 36, door: [28], windows: [[10, 14], [46, 14]], beams: 31 }), -20.4, 4],
    ]);
    row(1, [
      [house(5, { w: 60, d: 40, h: 46, door: [16], windows: [[42, 12], [16, 32], [42, 32]], loggia: { x: 42, y: 26, w: 20 }, beams: 41, sideWindows: 2 }), 1.2, 5],
      [house(6, { w: 50, d: 36, h: 34, door: [25], windows: [[9, 14], [41, 14]], awning: 0, beams: 29 }), -5.6, 6],
      [tower(7, 32, 120), -12.0, 7],
      [house(8, { w: 66, d: 40, h: 40, door: [22], windows: [[48, 12], [22, 28], [48, 28]], beams: 35 }), -19.2, 8],
    ]);
    this.place(tower(9, 36, 130), 0, -30, 0, 9);
    this.place(house(10, { w: 120, d: 40, h: 44, door: [30, 90], windows: [[60, 14], [12, 30], [60, 30], [108, 30]], loggia: { x: 60, y: 30, w: 26 }, beams: 39 }), 0, -37, 0, 10);

    // market props
    this.place(stall(1), -2.6, 3.2, L, 21);
    this.place(stall(2), 3.0, 5.8, Rr, 22);
    this.place(stall(3), -3.0, -9.0, L, 23);
    for (const [x, z] of [[-3.6, -1.6], [3.7, -2.6], [-3.6, -16], [3.7, -15.5]] as const) this.place(lampPost(), x, z, 0, 30);
    for (const [x, z, k] of [[-3.7, 5.4, 0], [-3.5, 6.1, 1], [3.8, 0.4, 2], [3.4, -8.4, 3]] as const) this.place(pot(k), x, z, k, 40 + k);
    for (const [x, z, r] of [[-3.2, 0.2, 0.2], [-3.6, -0.6, 0.9], [3.6, 2.2, 0.4]] as const) this.place(crate(), x, z, r, 50);

    // characters
    const geo = new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M); geo.translate(0, (SPR_H * PX_M) / 2, 0);
    const blobGeo = new THREE.PlaneGeometry(16 * PX_M * 1.6, 6 * PX_M * 1.6); blobGeo.rotateX(-Math.PI / 2);
    for (const w of CAST) {
      const mat = spriteMaterial(), dmat = spriteDepth();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.customDepthMaterial = dmat; mesh.castShadow = true; mesh.receiveShadow = true; mesh.renderOrder = 1;
      const blob = new THREE.Mesh(blobGeo, blobMaterial(shadowTex())); blob.renderOrder = 0.5;
      R.add(mesh, blob);
      this.actors.push({ mesh, mat, dmat, blob, w });
    }

    // sun: high from the left of frame, slightly behind: long readable shadows across the street
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 160;
    this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.03;
    this.sun.position.set(-30, 40, 6); this.sun.target.position.set(0, 0, -8);
    R.add(this.sun, this.sun.target);
  }

  update(f: number, cam: THREE.PerspectiveCamera) {
    const t = f / FPS, c = CAM(f);
    cam.position.copy(c.pos); cam.fov = c.fov; cam.lookAt(c.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    for (const a of this.actors) {
      const s = a.w.at(t);
      a.mesh.position.set(s.x, 0, s.z);
      a.mesh.rotation.set(0, Math.atan2(cam.position.x - s.x, cam.position.z - s.z), 0);
      a.blob.position.set(s.x, 0.02, s.z);
      let facing: Pose["facing"] = "front", mirror = false;
      if (s.dir) {
        const toCam = new THREE.Vector2(cam.position.x - s.x, cam.position.z - s.z).normalize();
        const d = s.dir[0] * toCam.x + s.dir[1] * toCam.y;
        facing = d > 0.6 ? "front" : d < -0.6 ? "back" : "side";
        mirror = facing === "side" && s.dir[0] * right.x + s.dir[1] * right.z < 0;
      }
      const tex = charFrame(`d${a.w.seed}`, a.w.look, { facing, mirror, frame: s.dir ? stepFrame(t + a.w.seed * 0.13) : -1, expr: s.expr, blink: blinkAt(a.w.seed, t), arm: s.arm });
      a.mat.map = tex; a.dmat.map = tex;
    }
  }
}

const useConverted = () => {
  const [conv, setConv] = React.useState<Record<string, VoxelGrid> | null>(null);
  const [h] = React.useState(() => delayRender("converted voxel props"));
  useEffect(() => {
    loadVox(CONVERTED.map((n) => staticFile(`pixel/vox/${n}.json`)))
      .then((m) => { setConv(m); continueRender(h); });
  }, [h]);
  return conv;
};

type PixelProps = { cell?: number; quant?: boolean; lens?: boolean };
const pixelOpts = (): PixelProps => (getInputProps() as { pixel?: PixelProps }).pixel ?? {};

const Inner: React.FC<{ conv: Record<string, VoxelGrid> }> = ({ conv }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new Desert(conv), [conv]);
  const opts = useMemo(pixelOpts, []);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.7, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.5),
    pix: pixelatePass(camera, { cell: opts.cell ?? 1, quant: !!opts.quant }),
  }), [camera, opts]);
  useEffect(() => { scene.fog = new THREE.Fog(untone(FOG), 45, 220); return () => { scene.fog = null; }; }, [scene]);
  const usePix = (opts.cell ?? 1) > 1 || !!opts.quant, useLens = opts.lens ?? true;
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      {useLens ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}
      {useLens ? <primitive object={fx.lens.main} dispose={null} /> : <></>}
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
      {usePix ? <primitive object={fx.pix.pass} dispose={null} /> : <></>}
    </EffectComposer>
  ), [fx, usePix, useLens]);
  const cam = camera as THREE.PerspectiveCamera;
  world.update(f, cam);
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, new THREE.Vector3(-2.0, 1.5, 3.0).sub(cam.position).dot(fwd)); // the trader and his customer
  fx.lens.cInf = 9 + 5 * smoother(f / (DESERT_TEST_FRAMES - 1));
  return (<><primitive object={world.root} dispose={null} />{post}</>);
};

// models load OUTSIDE the canvas (like Bridge.tsx's kit): the canvas mounts with everything ready, so the first
// screenshot after continueRender already contains them
export const DesertTest: React.FC = () => {
  const conv = useConverted();
  if (!conv) return null;
  return (
    <AbsoluteFill style={{ background: SKY_HOR }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 26, near: 0.3, far: 1500 }}>
        <Inner conv={conv} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
