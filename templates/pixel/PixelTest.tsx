// Pixel look proof-of-concept: a 5 s (150 f) vertical shot of a small pixel street. Pixel sprites (our own procedural
// cast, 10 fps walk cycles, blinks, talking) and pixel-tiled houses / ground in a lit 3D world with real sun shadows,
// fog, a gliding camera, tilt-shift lens blur, bloom, NEUTRAL tone map and the day grade.
// It does not depend on story.ts / world.ts / cast.ts (the cartoon engine), so it renders on its own. Use it to tune
// the look (palette, PX_M, lens, light) before building a real short on top of the engine.
// inputProps: { pixel: { cell: 4, quant: true } } turns on the optional full-retro pixelate pass.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH } from "./grade";
import { LIGHTS } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { blobMaterial } from "./cardshade";
import { spriteMaterial, spriteDepth } from "./spriteshade";
import { pixelatePass } from "./pixelate";
import { SPR_W, SPR_H, PX_M, TREE_W, TREE_H, charFrame, treeTex, bushTex, shadowTex, stepFrame, blinkAt, Look, Pose, Expr, VILLAGER, GUARD, MERCHANT, KIDLOOK, LADY } from "./sprite";
import { TILE_M, tiled, grassTile, cobbleTile, plasterTile, roofTile, facadeTex } from "./pixtex";

export const PIXEL_TEST_FRAMES = 150;
const FPS = 30;
const SKY_TOP = "#4f8ad8", SKY_HOR = "#bcd6ee";

const smoother = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp3 = (a: number[], b: number[], t: number) => new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

// ---------------- camera: high establishing glide down into a medium shot of the talkers ----------------
const CAM = (f: number) => {
  const t = smoother(f / (PIXEL_TEST_FRAMES - 1));
  return { pos: lerp3([7.5, 7.2, 21], [3.4, 1.75, 8.6], t), look: lerp3([0, 1.2, -2], [1.4, 1.15, 1.4], t), fov: 40 - 6 * t };
};

// ---------------- cast ----------------
type Walker = { look: Look; seed: number; at: (t: number) => { x: number; z: number; dir: [number, number] | null; expr: Expr; arm?: Pose["arm"] } };
const CAST: Walker[] = [
  { look: GUARD, seed: 1, at: (t) => ({ x: -0.6, z: -16 + 1.25 * t, dir: [0, 1], expr: "neutral" }) },                 // toward the lens
  { look: VILLAGER, seed: 2, at: (t) => ({ x: -5 + 1.3 * t, z: -3.2, dir: [1, 0], expr: "neutral" }) },                 // crossing
  { look: MERCHANT, seed: 3, at: (t) => ({ x: 0.9, z: 1.3, dir: null, expr: Math.floor(t * 4) % 3 === 0 ? "neutral" : "talk" }) },
  { look: KIDLOOK, seed: 4, at: (t) => ({ x: 2.0, z: 1.5, dir: null, expr: t > 3 ? "happy" : "neutral", arm: t > 3.2 ? "up" : "down" }) },
  { look: LADY, seed: 5, at: (t) => ({ x: 4.6 - 0.9 * t, z: -7, dir: [-1, 0], expr: "neutral" }) },
];

class Demo {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff3e0", 2.8);
  actors: { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; blob: THREE.Mesh; w: Walker }[] = [];
  trees: THREE.Mesh[] = [];

  constructor() {
    const R = this.root, L = LIGHTS.day;
    // light uniforms from the day preset (world.ts does this per shot in the real engine)
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = 0.02; TONE.uSat.value = 1.05; // hard terminator: pixel faces are lit or not
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade;

    // sky dome (linear values that the NEUTRAL tone map turns into the target colours)
    const top = untone(SKY_TOP), hor = untone(SKY_HOR);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: top }, hor: { value: hor } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; R.add(sky);

    const lam = (map: THREE.Texture) => twoTone(new THREE.MeshLambertMaterial({ map }));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), lam(tiled(grassTile(), 160, 160)));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; R.add(ground);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(TILE_M * 3, 160), lam(tiled(cobbleTile(), TILE_M * 3, 160)));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 0); path.receiveShadow = true; R.add(path);
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(40, TILE_M * 2), lam(tiled(cobbleTile(), 40, TILE_M * 2)));
    cross.rotation.x = -Math.PI / 2; cross.position.set(0, 0.012, -3.2); cross.receiveShadow = true; R.add(cross);

    // houses on both sides of the street, facades toward the street
    const W = TILE_M * 4, H = TILE_M * 4, D = 5, pitch = rad(34), hd = D / 2 + 0.35;
    const walls: ("brick" | "plaster" | "stone" | "planks")[] = ["plaster", "brick", "plaster", "stone", "planks", "plaster"];
    const plasters = ["white", "sand", "ochre", "white"] as const;
    let k = 0;
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++, k++) {
      const z0 = 4 - i * (W + 1.4), x0 = side * (TILE_M * 1.5 + 3.4 + D / 2);
      if (side > 0 && i === 0) continue; // keep the right foreground open for the talkers
      const wall = walls[k % walls.length], pl = plasters[k % plasters.length];
      const front = lam(facadeTex(`h${k}`, 4, 4, { wall, plaster: pl, door: i % 2 === 0, shutter: (["blue", "green", "red"] as const)[k % 3], floors: 2 }));
      const plain = lam(tiled(plasterTile(pl), D, H));
      const mats = [plain, plain, plain, plain, plain, plain];
      mats[side < 0 ? 0 : 1] = front;
      const box = new THREE.Mesh(new THREE.BoxGeometry(D, H, W), mats);
      box.position.set(x0, H / 2, z0); box.castShadow = box.receiveShadow = true; R.add(box);
      // gable (extruded triangle) + two roof slabs
      const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, (D / 2) * Math.tan(pitch))]);
      const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: W, bevelEnabled: false }), lam(tiled(plasterTile(pl), 1, 1)));
      gable.position.set(x0, H, z0 - W / 2); gable.castShadow = gable.receiveShadow = true; R.add(gable);
      const slabL = hd / Math.cos(pitch), roofCol = k % 3 === 1 ? "slate" : "roof";
      for (const s of [-1, 1]) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(slabL, 0.18, W + 0.5), lam(tiled(roofTile(roofCol), slabL, W + 0.5)));
        slab.position.set(x0 + (s * hd) / 2, H + ((hd - 0.35) * Math.tan(pitch)) / 2 + 0.12, z0);
        slab.rotation.z = -s * pitch; slab.castShadow = slab.receiveShadow = true; R.add(slab);
      }
    }

    // trees and bushes: billboards at the sprite pixel size
    const treeGeo = new THREE.PlaneGeometry(TREE_W * PX_M, TREE_H * PX_M); treeGeo.translate(0, (TREE_H * PX_M) / 2, 0);
    const treeSpots: [number, number][] = [[-9.5, -24], [9.8, -18], [-10, -2], [8.6, -30], [-4.4, -34], [5.4, -40], [-12, 8], [12.5, 2]];
    treeSpots.forEach(([x, z], i) => {
      const t = treeTex(i % 3);
      const m = new THREE.Mesh(treeGeo, spriteMaterial(t));
      m.customDepthMaterial = spriteDepth(t); m.position.set(x, 0, z); m.castShadow = true; m.receiveShadow = true;
      R.add(m); this.trees.push(m);
    });
    const bushGeo = new THREE.PlaneGeometry(24 * PX_M, 14 * PX_M); bushGeo.translate(0, 7 * PX_M, 0);
    for (let i = 0; i < 10; i++) {
      const t = bushTex(i % 4), m = new THREE.Mesh(bushGeo, spriteMaterial(t));
      m.position.set((i % 2 ? 1 : -1) * (TILE_M * 1.5 + 0.6 + (i % 3) * 0.2), 0, 6 - i * 3.3);
      m.customDepthMaterial = spriteDepth(t); m.castShadow = true; m.receiveShadow = true; R.add(m); this.trees.push(m);
    }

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

    // sun: from the top-left of the frame (the light the sprites are painted with)
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02;
    this.sun.position.set(-22, 34, 18); this.sun.target.position.set(0, 0, -6);
    R.add(this.sun, this.sun.target, new THREE.AmbientLight("#ffffff", 0.0));
  }

  update(f: number, cam: THREE.PerspectiveCamera) {
    const t = f / FPS, c = CAM(f);
    cam.position.copy(c.pos); cam.fov = c.fov; cam.lookAt(c.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const face = (m: THREE.Object3D) => { m.rotation.set(0, Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z), 0); };
    for (const m of this.trees) face(m);
    for (const a of this.actors) {
      const s = a.w.at(t);
      a.mesh.position.set(s.x, 0, s.z); face(a.mesh);
      a.blob.position.set(s.x, 0.02, s.z);
      // pick the view from the walking direction relative to the lens
      let facing: Pose["facing"] = "front", mirror = false;
      if (s.dir) {
        const toCam = new THREE.Vector2(cam.position.x - s.x, cam.position.z - s.z).normalize();
        const d = s.dir[0] * toCam.x + s.dir[1] * toCam.y;
        facing = d > 0.6 ? "front" : d < -0.6 ? "back" : "side";
        mirror = facing === "side" && s.dir[0] * right.x + s.dir[1] * right.z < 0;
      }
      const tex = charFrame(`${a.w.seed}`, a.w.look, {
        facing, mirror, frame: s.dir ? stepFrame(t + a.w.seed * 0.13) : -1, expr: s.expr, blink: blinkAt(a.w.seed, t), arm: s.arm,
      });
      a.mat.map = tex; a.dmat.map = tex;
    }
    return c.look;
  }
}
const rad = (d: number) => (d * Math.PI) / 180;

type PixelProps = { cell?: number; quant?: boolean; lens?: boolean };
const pixelOpts = (): PixelProps => (getInputProps() as { pixel?: PixelProps }).pixel ?? {};

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const demo = useMemo(() => new Demo(), []);
  const opts = useMemo(pixelOpts, []);
  const fx = useMemo(() => {
    const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
    return {
      lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
      bloom,
      tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
      grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day * 0.8),
      pix: pixelatePass(camera, { cell: opts.cell ?? 1, quant: !!opts.quant }),
    };
  }, [camera, opts]);
  useEffect(() => { scene.fog = new THREE.Fog(untone(SKY_HOR), 28, 150); return () => { scene.fog = null; }; }, [scene]);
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
  demo.update(f, cam);
  // tilt-shift feel: focus on the talkers' eyes, background and the far street go soft (stronger as we close in)
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, new THREE.Vector3(1.4, 1.6, 1.4).sub(cam.position).dot(fwd));
  fx.lens.cInf = 4 + 9 * smoother(f / (PIXEL_TEST_FRAMES - 1));
  return (<><primitive object={demo.root} dispose={null} />{post}</>);
};

export const PixelTest: React.FC = () => (
  <AbsoluteFill style={{ background: SKY_HOR }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.2, far: 1500 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
