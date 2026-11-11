// Kit sheet for swabia.ts + the 1140 cast (the "New assets" rule in SKILL.md): every new piece on winter ground in
// the short's overcast light, NEXT TO APPROVED pieces (the Strasbourg gate tower and chapel beside the castle, the
// market stall and well beside the camp) and a villager for scale. Composition "WeinsbergKit", 1080 x 1920, 6 frames:
//   0 iso over the castle + approved stone buildings   1 eye level at the castle gate   2 eye level, the camp row
//   3 iso over the ruin and the summer vines            4 the cast (front)               5 the cast (side / back) + carries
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
import { carryFrame, CARRY_H } from "./carry";
import { RAMPS } from "./palette";
import { VoxelGrid, VOX } from "./voxel";
import { isoView, View, applyView } from "./cams";
import { gateTower, chapel, marketStall, well } from "./strasbourg";
import { castle, gateLeaf, pavilion, bannerPole, brazier, vineRow, CASTLE } from "./swabia";
import { Weather, weatherLight, SkyLight } from "./weather";

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const KIT_LOOKS: Record<string, Look> = {
  king: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "red", bottom: "wood", shoes: "dwood", beard: true, hat: { kind: "crown", ramp: "ochre" }, cape: "plush" },
  duke: { skin: "skin", hair: "hairBl", hairStyle: "short", top: "blue", bottom: "grey", shoes: "dwood", hat: { kind: "nasal", ramp: "grey" }, cape: "blue" },
  soldier: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "grey", bottom: "wood", shoes: "dwood", hat: { kind: "nasal", ramp: "grey" }, mail: true, belt: "wood" },
  wife1: { skin: "skin", hair: "hairBr", hairStyle: "long", top: "green", bottom: "green", shoes: "dwood", dress: true, hat: { kind: "veil", ramp: "cream" } },
  wife2: { skin: "skin", hair: "hairBl", hairStyle: "long", top: "rose", bottom: "rose", shoes: "dwood", dress: true, hat: { kind: "veil", ramp: "plaster" }, belt: "dwood" },
  man1: { skin: "skin", hair: "hairBk", hairStyle: "short", top: "ochre", bottom: "wood", shoes: "dwood", beard: true },
  man2: { skin: "skin2", hair: "hairBr", hairStyle: "short", top: "slate", bottom: "khaki", shoes: "dwood" },
  monk: { skin: "skin", hair: "hairBr", hairStyle: "bald", top: "dwood", bottom: "dwood", shoes: "dwood", dress: true, hat: { kind: "hood", ramp: "dwood" } },
};
export const WINTER: SkyLight = { lit: [1.38, 1.36, 1.34], shade: [0.42, 0.44, 0.56], lift: [0.05, 0.05, 0.065], top: "#73829a", hor: "#cfd2d4", fog: ["#bcc0c4", 50, 330], sun: 2.0 };
export const SUMMER: SkyLight = { lit: [1.74, 1.42, 1.04], shade: [0.4, 0.37, 0.52], lift: [0.05, 0.045, 0.05], top: "#5679b0", hor: "#f0d0a0", fog: ["#d2bc98", 50, 330], sun: 2.5 };

/** frosted winter meadow / summer grass / earth path tiles (16 x 16, one texel = VOX) */
export const groundTiles = () => {
  const M = RAMPS.moss, SV = RAMPS.silver, GR = RAMPS.grass, PE = RAMPS.peat, EA = RAMPS.earth, PL = RAMPS.plaster;
  const tile = (key: string, cols: string[], noise: (x: number, y: number) => number) => spriteTex(key, 16, 16, (p) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, cols[Math.min(cols.length - 1, Math.floor(noise(x, y) * cols.length))]);
  }, true);
  return {
    frost: tile("w|frost", [M[1], M[1], M[2], M[1], SV[2], M[2], M[1], PE[3]], (x, y) => hash(Math.floor(x / 2) * 0.61 + 2, Math.floor(y / 2) * 0.43)),
    grass: tile("w|grass", [GR[1], GR[2], GR[1], M[2], GR[2], RAMPS.wheat[2]], (x, y) => hash(Math.floor(x / 2) * 0.47 + 4, Math.floor(y / 2) * 0.77)),
    path: tile("w|path", [PE[3], PE[3], SV[2], PE[2], PL[1], PE[3]], (x, y) => hash(Math.floor(x / 2) * 0.83 + 7, Math.floor(y / 2) * 0.29)),
    mud: tile("w|mud", [PE[3], PE[2], PE[3], M[1], PE[3]], (x, y) => hash(Math.floor(x / 2) * 0.5 + 1, Math.floor(y / 2) * 0.71)),
  };
};

class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff0d6", 2.2);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  skyMat: THREE.ShaderMaterial; sky: THREE.Mesh; weather: Weather;
  actors: { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; tall: boolean }[] = [];
  constructor() {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = pow(clamp(vP.y, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(hor, top, k), 1.0); }",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; R.add(this.sky);
    const T = groundTiles();
    const ground = (w: number, d: number, x: number, z: number, tex: THREE.Texture, y = 0) => { const t = tex.clone(); t.repeat.set(w / (16 * VOX), d / (16 * VOX)); t.needsUpdate = true; const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d), twoTone(new THREE.MeshLambertMaterial({ map: t }))); g.rotation.x = -Math.PI / 2; g.position.set(x, y, z); g.receiveShadow = true; R.add(g); };
    ground(240, 120, 0, 0, T.frost); ground(240, 120, 0, -120, T.grass); ground(3, 40, 0, 26, T.path, 0.02);
    const place = (gr: VoxelGrid, x: number, z: number, s = 1, ry = 0, seed = 3) => { const o = gr.object(this.vmat, seed); o.position.set(x, 0, z); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o; };
    // row A (z = 0): the castle between approved stone buildings (*)
    place(gateTower(), -30, 4, 1);                  // * Dancing Plague
    place(castle(false, 1), 0, 0, 2);
    place(chapel(), 26, 2, 1);                      // * Dancing Plague
    const leafL = new THREE.Group(); const lo = gateLeaf().object(this.vmat, 2); lo.position.x = 0.63; leafL.add(lo); leafL.position.set(-CASTLE.GATE_W / 2, 0, CASTLE.GATE_Z - 0.3); leafL.rotation.y = 0.9; R.add(leafL);
    const leafR = new THREE.Group(); const ro = gateLeaf().object(this.vmat, 3); ro.position.x = -0.63; leafR.add(ro); leafR.position.set(CASTLE.GATE_W / 2, 0, CASTLE.GATE_Z - 0.3); leafR.rotation.y = -0.2; R.add(leafR);
    // row B (z = 40): the camp
    place(pavilion(26, "cream", "red", 22, 22), -6, 42, 1, 0, 4);
    place(pavilion(16, "cream"), 0, 40, 1, 0.4, 5);
    place(pavilion(15, "khaki"), 4.5, 42, 1, -0.3, 6);
    place(bannerPole("red", "ochre"), -2.4, 45, 1, 0, 7);
    place(bannerPole("blue", "ochre"), 2.2, 45.5, 1, 0, 8);
    place(brazier(), -0.5, 46, 1, 0, 9);
    place(marketStall(1, "red"), 9, 41, 1, 0, 10);      // * Dancing Plague
    place(well(), 12.5, 44, 1, 0, 11);                   // * Dancing Plague
    for (let k = 0; k < 5; k++) place(vineRow(110, false, k), -14, 52 + k * 1.6, 1, 0, 12 + k);
    // row C (z = -60): the ruin in summer vines
    place(castle(true, 2), 0, -62, 2);
    for (let k = 0; k < 8; k++) place(vineRow(150, true, k), -12, -44 + k * 1.6, 1, 0, 20 + k);
    for (let i = 0; i < 24; i++) {
      const tall = i >= 16, h = tall ? CARRY_H : SPR_H, mat = spriteMaterial(null), dmat = spriteDepth(null);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, h * PX_M), mat); mesh.geometry.translate(0, (h * PX_M) / 2, 0);
      mesh.castShadow = true; mesh.customDepthMaterial = dmat; mesh.visible = false; R.add(mesh); this.actors.push({ mesh, mat, dmat, tall });
    }
    this.weather = new Weather(R);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 300;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04; R.add(this.sun, this.sun.target);
  }
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): View {
    const views: View[] = [
      isoView(v3(0, 6, 2), 62, [-0.75, 0.95, 1]),
      { pos: v3(2, 1.6, 30), look: v3(0, 7, 2), fov: 50, focus: 26 },
      { pos: v3(1, 1.6, 54), look: v3(0, 1.8, 42), fov: 50, focus: 11 },
      isoView(v3(0, 4, -55), 46, [-0.75, 0.95, 1]),
      { pos: v3(0, 1.1, 50.5), look: v3(0, 1.0, 43), fov: 40, focus: 7.5 },
      { pos: v3(0, 1.1, 50.5), look: v3(0, 1.0, 43), fov: 40, focus: 7.5 },
    ];
    const v = views[Math.min(5, f)], summer = f === 3;
    const L = weatherLight(summer ? SUMMER : WINTER, summer ? "fair" : "overcast");
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; TONE.uSat.value = summer ? 1.0 : 0.85;
    CHAR.uCharTint.value.set(1.0, 0.95, 0.9); CHAR.uCharShade.value = 0.8;
    this.skyMat.uniforms.top.value.copy(untone(L.top)); this.skyMat.uniforms.hor.value.copy(untone(L.hor));
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const iso = v.fov < 20, fog = scene.fog as THREE.Fog; fog.color.copy(untone(L.fog[0])); fog.near = L.fog[1] + (iso ? v.focus : 0); fog.far = L.fog[2] + (iso ? v.focus * 1.2 : 0);
    const sunDir = v3(-0.45, 0.8, 0.55).normalize(); this.sun.intensity = L.sun; this.sun.castShadow = summer; this.sun.target.position.copy(v.look).setY(0); this.sun.position.copy(this.sun.target.position).addScaledVector(sunDir, 120);
    cam.near = iso ? v.focus * 0.55 : 0.1; applyView(cam, v);
    this.sky.position.copy(cam.position); this.sky.updateMatrixWorld();
    this.weather.update(f, cam, summer ? "fair" : "overcast", { sunDir, hor: untone(L.hor), seed: 2 });
    this.actors.forEach((a) => (a.mesh.visible = false));
    let n = 0, nt = 16;
    const show = (tall: boolean, tx: THREE.Texture, p: THREE.Vector3) => { const a = this.actors[tall ? nt++ : n++]; a.mat.map = tx; a.dmat.map = tx; a.mesh.position.copy(p); a.mesh.visible = true; a.mesh.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), 0); };
    const put = (key: string, p: THREE.Vector3, P: Pose) => show(false, charFrame(key, KIT_LOOKS[key] ?? VILLAGER, P), p);
    if (f <= 3) {
      show(false, charFrame("vil", VILLAGER, { facing: "front", frame: -1 }), v3(-1.5, 0, 12)); put("soldier", v3(1.5, 0, 11.5), { facing: "front", frame: -1 });
      put("king", v3(-3, 0, 45.5), { facing: "front", frame: -1 }); put("soldier", v3(1.2, 0, 46.2), { facing: "three", frame: -1 });
      show(true, carryFrame("k1", KIT_LOOKS.wife1, KIT_LOOKS.man1, { facing: "side", frame: 2, steps: 8 }), v3(3, 0, 47));
      show(false, charFrame("vil", VILLAGER, { facing: "front", frame: -1 }), v3(-2, 0, -50));
    } else {
      const names = Object.keys(KIT_LOOKS), side = f === 5;
      names.forEach((k, i) => put(k, v3(-2.2 + (i % 4) * 1.0, 0, 46 - Math.floor(i / 4) * 1.6), { facing: side ? (i % 2 ? "back" : "side") as Facing : i % 3 === 1 ? "three" : "front", frame: -1, sit: k === "monk" && side }));
      show(true, carryFrame("k1", KIT_LOOKS.wife1, KIT_LOOKS.man1, { facing: side ? "side" : "three", frame: side ? 2 : -1, steps: 8 }), v3(1.9, 0, 45.6));
      show(true, carryFrame("k2", KIT_LOOKS.wife2, KIT_LOOKS.man2, { facing: side ? "side" : "front", frame: side ? 5 : -1, steps: 8, mirror: side }, { arm: side ? "up" : "down", expr: "smug" }), v3(1.9, 0, 44.0));
    }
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

export const WeinsbergKit: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 3000 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
