// Weather and sky test (weather.ts): one farm set, 12 setups of 30 frames each, so a stills sheet at frame 30k + 15
// shows every sky preset and the particles in their natural weather. Composition "WeatherTest" (1080 x 1920, 360 f).
//   0 clear  1 fair  2 partly  3 broken  4 overcast + drizzle  5 storm + rain + lightning  6 night + fireflies
//   7 night, cloudy  8 dawn, fair + dust motes  9 partly, ISO (cloud shadows on the ground)  10 overcast + snow
//   11 fair, autumn + falling leaves
// Use it to tune the amounts ("just right": SKILL.md, "Sky and weather") before a short uses a preset.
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
import { SPR_W, SPR_H, PX_M, charFrame, spriteTex, hash, blinkAt, Look } from "./sprite";
import { RAMPS } from "./palette";
import { VOX } from "./voxel";
import { isoView, ISO_FOV, View } from "./cams";
import { farmhouse, waterTank, gumTree, wheatPatch, wireFence } from "./outback";
import { Weather, Particles, weatherLight, hardShadows, SkyPreset, ParticleKind, SkyLight } from "./weather";
import { Scatter } from "./scatter";

export const WEATHER_TEST_FRAMES = 360;
const FPS = 30;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const LIGHTS: Record<string, SkyLight> = {
  day: { lit: [1.6, 1.46, 1.2], shade: [0.46, 0.42, 0.56], lift: [0.05, 0.04, 0.06], top: "#3f84d4", hor: "#e9dcc0", fog: ["#e2d6bc", 70, 460], sun: 2.7 },
  dawn: { lit: [1.62, 1.2, 0.86], shade: [0.36, 0.33, 0.5], lift: [0.04, 0.035, 0.06], top: "#4b6a9e", hor: "#f2c49a", fog: ["#d6b498", 50, 360], sun: 2.3 },
  night: { lit: [0.6, 0.68, 1.05], shade: [0.13, 0.15, 0.3], lift: [0.02, 0.025, 0.05], top: "#0b1330", hor: "#26345e", fog: ["#18223f", 60, 380], sun: 1.6 },
  autumn: { lit: [1.6, 1.38, 1.05], shade: [0.42, 0.38, 0.52], lift: [0.05, 0.04, 0.06], top: "#4a80c4", hor: "#ecd6b4", fog: ["#e0caa8", 60, 420], sun: 2.6 },
};
type Setup = { sky: SkyPreset; light: keyof typeof LIGHTS; ptc: ParticleKind | null; iso?: boolean; sun?: THREE.Vector3 };
const SETUPS: Setup[] = [
  { sky: "clear", light: "day", ptc: null }, { sky: "fair", light: "day", ptc: null }, { sky: "partly", light: "day", ptc: null },
  { sky: "broken", light: "day", ptc: null }, { sky: "overcast", light: "day", ptc: "drizzle" }, { sky: "storm", light: "day", ptc: "rain" },
  { sky: "night", light: "night", ptc: "fireflies" }, { sky: "nightCloudy", light: "night", ptc: null },
  { sky: "fair", light: "dawn", ptc: "dust", sun: v3(0.9, 0.28, -0.3).normalize() }, { sky: "partly", light: "day", ptc: null, iso: true },
  { sky: "overcast", light: "day", ptc: "snow" }, { sky: "fair", light: "autumn", ptc: "leaves" },
];
const FARMER: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "blue", bottom: "wood", shoes: "dwood", hat: { kind: "slouch", ramp: "wood" } };

class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh;
  weather: Weather; ptc: Particles;
  man: THREE.Mesh; manMat = spriteMaterial(null); manD = spriteDepth(null);
  snow: THREE.Mesh;
  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const place = (o: THREE.Object3D, x: number, z: number, ry = 0, s = 1) => { o.position.set(x, 0, z); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o; };
    const W = RAMPS.wheat, E = RAMPS.earth;
    const tile = spriteTex("wt|stub", 16, 16, (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, [W[1], W[2], W[2], E[2], W[1]][Math.floor(hash(x * 0.5, y * 0.7) * 5)]); }, true);
    const t = tile.clone(); t.repeat.set(600 / (16 * VOX), 600 / (16 * VOX)); t.needsUpdate = true;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), twoTone(new THREE.MeshLambertMaterial({ map: t }))); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; R.add(g);
    const snowT = spriteTex("wt|snow", 16, 16, (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, RAMPS.snow[hash(x, y) < 0.2 ? 2 : 3]); }, true);
    const st = snowT.clone(); st.repeat.set(300 / (16 * VOX), 300 / (16 * VOX)); st.needsUpdate = true;
    this.snow = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), twoTone(new THREE.MeshLambertMaterial({ map: st }))); this.snow.rotation.x = -Math.PI / 2; this.snow.position.y = 0.04; this.snow.receiveShadow = true; R.add(this.snow);
    place(farmhouse(1).object(this.vmat, 1), -6, -16);
    place(waterTank(2).object(this.vmat, 2), 3.5, -18);
    const gums = [1, 2, 3].map((k) => gumTree(k).object(this.vmat, k));
    for (const [x, z, k] of [[-18, -12, 0], [10, -24, 1], [16, -8, 2], [-24, 4, 1], [22, 10, 0], [-14, -40, 2], [30, -30, 0]] as const) place(gums[k].clone(), x, z, k, 2);
    const wp = wheatPatch(111, 111, 1).object(this.vmat, 1);
    for (const [x, z] of [[8, 4], [18, 4], [8, 14], [18, 14]] as const) place(wp.clone(), x, z);
    const fence = wireFence(200, 1).object(this.vmat, 1); place(fence, 2.6, 9, Math.PI / 2);
    // ground dressing (scatter.ts): dry grass, pebbles, rocks, shrubs, twigs; clear of the house, tank, wheat, farmer, lens
    new Scatter(R, this.vmat).fill({ center: v3(0, 0, -6), radius: 60 }, "dry", { seed: 5, keepOut: [
      { p: v3(-6, 0, -16), r: 7 }, { p: v3(3.5, 0, -18), r: 2.5 }, { p: v3(0, 0, 3.2), r: 1.6 }, ], lenses: [v3(1.6, 0, 12), v3(1.9, 0, 12)],
      where: (x, z) => !(x > 2.8 && x < 23.5 && z > -1.5 && z < 19.5) });
    this.man = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), this.manMat); this.man.geometry.translate(0, SPR_H * PX_M / 2, 0);
    this.man.castShadow = true; this.man.customDepthMaterial = this.manD; R.add(this.man);
    this.weather = new Weather(R); this.ptc = new Particles(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 260;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04; R.add(this.sun, this.sun.target);
  }
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View & { flash: number } {
    const k = Math.min(SETUPS.length - 1, Math.floor(f / 30)), S = SETUPS[k], t = f / FPS;
    const L = weatherLight(LIGHTS[S.light], S.sky), sunDir = S.sun ?? v3(-0.45, 0.8, 0.55).normalize();
    const v: View = S.iso ? isoView(v3(4, 0, -6), 34, [-0.75, 0.95, 1]) : { pos: v3(1.5 + (f % 30) * 0.01, 1.4, 12), look: v3(-1, 5.5, -20), fov: 46, focus: 7 };
    cam.near = S.iso ? v.focus * 0.55 : 0.1;
    cam.position.copy(v.pos); cam.fov = v.fov; cam.lookAt(v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    const hor = untone(L.hor);
    const wx = this.weather.update(f, cam, S.sky, { sunDir, hor, seed: 3 });
    const gain = 1 + 1.6 * wx.flash;
    TONE.uLitCol.value.set(L.lit[0] * gain, L.lit[1] * gain, L.lit[2] * gain); TONE.uShadeCol.value.set(L.shade[0] * (1 + wx.flash), L.shade[1] * (1 + wx.flash), L.shade[2] * (1 + wx.flash)); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = S.sky === "overcast" || S.sky === "storm" ? 0.8 : 1.0;
    CHAR.uCharTint.value.set(1.0 * gain, 0.94 * gain, 0.86 * gain); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)).multiplyScalar(1 + 2.5 * wx.flash); this.skyMat.uniforms.hor.value.copy(hor).multiplyScalar(1 + 1.5 * wx.flash);
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1] + (S.iso ? v.focus : 0); fog.far = L.fog[2] + (S.iso ? v.focus * 1.2 : 0);
    this.sun.castShadow = hardShadows(S.sky); this.sun.intensity = L.sun;
    const at = v3(0, 0, -6); this.sun.target.position.copy(at); this.sun.position.copy(at).addScaledVector(sunDir, 110);
    this.snow.visible = S.ptc === "snow";
    // the farmer, walking slowly across
    const mp = v3(-0.6 + (f % 30) * 0.02, 0, 3.2);
    const tex = charFrame("farmer", FARMER, { facing: "front", frame: -1, blink: blinkAt(3, t) });
    this.manMat.map = tex; this.manD.map = tex; this.man.position.copy(mp); this.man.rotation.set(0, Math.atan2(cam.position.x - mp.x, cam.position.z - mp.z), 0);
    this.ptc.update(f, cam, S.ptc, { center: S.iso ? v.look.clone().setY(4) : this.ptc.ahead(cam, 12), wind: S.sky === "storm" ? [2.5, 0] : [0.3, 0] });
    return { ...v, flash: wx.flash };
  }
}

const Inner: React.FC<{ onFlash: (k: number) => void }> = () => {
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
  fx.lens.focus = v.focus; fx.lens.cInf = v.fov === ISO_FOV ? 4 : 6;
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

export const WeatherTest: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 46, near: 0.1, far: 3000 }}>
      <Inner onFlash={() => undefined} />
    </ThreeCanvas>
  </AbsoluteFill>
);
