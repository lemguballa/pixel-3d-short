// Kit sheet for tropics.ts (the "New assets" rule in SKILL.md): every new piece on its own ground, in the short's
// light, NEXT TO APPROVED pieces of the same kind (a Siberian spruce and an outback gum tree beside the palms; the
// Tunguska izba beside the nipa hut) and a villager for scale. Composition "TropicsKit", 1080 x 1920, 6 frames:
//   0 iso over the plants row   1 eye level, plants   2 iso over the camp / village row   3 eye level, camp row
//   4 the new sprites (front)   5 the new sprites (side / back) + the boat and the plane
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
import { SPR_W, SPR_H, PX_M, charFrame, spriteTex, hash, Look, Facing, Pose, VILLAGER } from "./sprite";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { isoView, View } from "./cams";
import { conifer, izba } from "./siberia";
import { gumTree } from "./outback";
import { coconutPalm, banana, bamboo, jungleTree, leafShelter, nipaHut, campfire, boat, plane, tent, loudspeaker, flagStand, hallWall } from "./tropics";
import { Scatter } from "./scatter";
import { Weather, weatherLight, SkyLight } from "./weather";

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const LOOKS: Record<string, Look> = {
  onoda44: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "khaki", bottom: "khaki", shoes: "dwood", hat: { kind: "fieldcap", ramp: "khaki" }, belt: "dwood", rifle: true },
  onoda74: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "khaki", bottom: "khaki", shoes: "dwood", hat: { kind: "fieldcap", ramp: "khaki" }, belt: "dwood", rifle: true, patched: true },
  taniguchi44: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "khaki", bottom: "khaki", shoes: "ink", hat: { kind: "fieldcap", ramp: "khaki" }, belt: "dwood" },
  taniguchi74: { skin: "skin", hair: "grey", hairStyle: "short", top: "slate", bottom: "slate", shoes: "ink", tie: "red" },
  suzuki: { skin: "skin", hair: "hairBk", hairStyle: "long", top: "red", bottom: "blue", shoes: "wood", pack: "khaki", beard: false },
  marcos: { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "cream", bottom: "ink", shoes: "ink" },
  brother: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "white", bottom: "grey", shoes: "ink" },
  kid1: { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "red", bottom: "blue", shoes: "skin2", kid: true },
  kid2: { skin: "skin2", hair: "hairBk", hairStyle: "long", top: "mustard", bottom: "purple", shoes: "skin2", kid: true, dress: true },
};
const DAY: SkyLight = { lit: [1.6, 1.48, 1.24], shade: [0.42, 0.44, 0.58], lift: [0.05, 0.05, 0.06], top: "#4f86c8", hor: "#e4ece2", fog: ["#cfdcd0", 50, 330], sun: 2.5 };

class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.5);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather;
  actors: { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial }[] = [];
  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const tile = spriteTex("t|jfloor", 16, 16, (p) => { const C = [RAMPS.jungle[2], RAMPS.jungle[1], RAMPS.jungle[2], RAMPS.peat[2], RAMPS.jungle[2], RAMPS.palm[1]]; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, C[Math.floor(hash(Math.floor(x / 2) * 0.6 + 2, Math.floor(y / 2) * 0.4) * C.length)]); }, true);
    const t = tile.clone(); t.repeat.set(200 / (16 * VOX), 200 / (16 * VOX)); t.needsUpdate = true;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), twoTone(new THREE.MeshLambertMaterial({ map: t }))); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; R.add(g);
    const place = (gr: VoxelGrid, x: number, z: number, s = 1, ry = 0, seed = 3) => { const o = gr.object(this.vmat, seed); o.position.set(x, 0, z); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o; };
    // row A (z = 0): plants, approved ones marked *
    place(conifer(11, "spruce"), -15, 0, 2);       // * Tunguska
    place(coconutPalm(1), -10, 0, 2);
    place(coconutPalm(2, -1), -6.5, 2, 2);
    place(banana(1), -2.5, 1);
    place(bamboo(1), 2, 0, 2);
    place(jungleTree(1), 8.5, 0, 2);
    place(gumTree(3), 15, 0, 2);                   // * Emu War
    // row B (z = -26): camp and village
    place(izba(1), -14, -26, 1, 0, 1);              // * Tunguska
    place(nipaHut(1), -5.5, -26);
    place(leafShelter(1), 0.5, -26);
    place(campfire(1), 0.5, -23.4);
    place(tent(), 4.5, -26);
    place(loudspeaker(), 8, -25);
    place(flagStand(), 10.5, -26);
    place(hallWall(), 15, -28);
    place(boat(1), -8, -42, 1, Math.PI / 2);
    place(plane(true), 10, -46, 4, 0.3);
    place(plane(false, "white"), 26, -44, 4, -0.5);
    new Scatter(R, this.vmat).fill({ center: v3(0, 0, 4), radius: 40 }, "jungle", { seed: 4, lenses: [v3(0, 0, 26), v3(-2, 0, -12), v3(0, 0, 10.5)], keepOut: [{ a: v3(-30, 0, 4), b: v3(30, 0, 4), r: 1.5 }] });
    for (let i = 0; i < 24; i++) {
      const mat = spriteMaterial(null), dmat = spriteDepth(null);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), mat); mesh.geometry.translate(0, (SPR_H * PX_M) / 2, 0);
      mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false; R.add(mesh); this.actors.push({ mesh, mat, dmat });
    }
    this.weather = new Weather(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 300;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04; R.add(this.sun, this.sun.target);
  }
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const views: View[] = [
      isoView(v3(0, 4, 0), 58, [-0.75, 0.95, 1]),
      { pos: v3(0, 1.6, 26), look: v3(0, 6.5, 0), fov: 50, focus: 26 },
      isoView(v3(2, 1, -30), 50, [-0.75, 0.95, 1]),
      { pos: v3(-2, 1.6, -12), look: v3(0, 1.8, -26), fov: 50, focus: 13 },
      { pos: v3(0, 1.1, 10.5), look: v3(0, 0.95, 3), fov: 40, focus: 7.5 },
      { pos: v3(0, 1.1, 10.5), look: v3(0, 0.95, 3), fov: 40, focus: 7.5 },
    ];
    const v = views[Math.min(5, f)];
    const L = weatherLight(DAY, "fair");
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = 1.0;
    CHAR.uCharTint.value.set(1.0, 0.94, 0.86); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const iso = v.fov < 20, fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1] + (iso ? v.focus : 0); fog.far = L.fog[2] + (iso ? v.focus * 1.2 : 0);
    const sunDir = v3(-0.45, 0.8, 0.55).normalize(); this.sun.intensity = L.sun; this.sun.target.position.copy(v.look).setY(0); this.sun.position.copy(this.sun.target.position).addScaledVector(sunDir, 120);
    cam.near = iso ? v.focus * 0.55 : 0.1; cam.position.copy(v.pos); cam.fov = v.fov; cam.lookAt(v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    this.weather.update(f, cam, "fair", { sunDir, hor: untone(L.hor), seed: 2 });
    this.actors.forEach((a) => (a.mesh.visible = false));
    const names = Object.keys(LOOKS); let n = 0;
    const put = (look: Look, key: string, p: THREE.Vector3, P: Pose) => { const a = this.actors[n++]; const tx = charFrame(key, look, P); a.mat.map = tx; a.dmat.map = tx; a.mesh.position.copy(p); a.mesh.visible = true; a.mesh.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), 0); };
    if (f <= 3) { put(VILLAGER, "vil", v3(-12.5, 0, 3.5), { facing: "front", frame: -1 }); put(VILLAGER, "vil", v3(-3, 0, -21.5), { facing: "front", frame: -1 }); put(LOOKS.onoda44, "onoda44", v3(2, 0, -22), { facing: "front", frame: -1 }); }
    else names.forEach((k, i) => {
      const side = f === 5, P: Pose = { facing: side ? (i % 2 ? "back" : "side") as Facing : "front", frame: -1, arm: k === "suzuki" && !side ? "hold" : k === "taniguchi74" ? "hold" : k === "marcos" ? "down" : "down" };
      const look = k === "suzuki" ? { ...LOOKS[k], held: "camera" as const } : k === "taniguchi74" ? { ...LOOKS[k], held: "paper" as const } : LOOKS[k];
      put(look, k + (P.arm ?? ""), v3(-1.5 + (i % 5) * 0.75, 0, 3.4 - Math.floor(i / 5) * 1.6), P);
    });
    if (f >= 4) put({ ...LOOKS.onoda74, held: "sword" }, "onodaSw", v3(1.5, 0, 1.8), { facing: f === 5 ? "side" : "front", frame: -1, arm: "hold" });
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
  fx.lens.focus = v.focus; fx.lens.cInf = v.fov < 20 ? 3 : 5;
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

export const TropicsKit: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 3000 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
