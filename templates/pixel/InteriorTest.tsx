// Cozy voxel interior look test (style study 2, "Interior Voxel Pack"; our own builders in interior.ts): a cutaway
// bedroom-den diorama, high 3/4 long-lens view, INTERIOR light preset (warm key, warm-brown shade instead of the desert's
// violet, softer contrast), AO_INTERIOR (deeper contact shadows), glowing lamps into bloom, tilt-shift blur,
// pixel-sprite people for scale. 1 frame, 1080x1080. inputProps { lens: false } disables the blur.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES } from "./grade";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { spriteMaterial, spriteDepth } from "./spriteshade";
import { SPR_W, SPR_H, PX_M, charFrame, VILLAGER, LADY, Look, Pose } from "./sprite";
import { VOX, AO_INTERIOR } from "./voxel";
import { cozyRoom } from "./interior";

export const INTERIOR_TEST_FRAMES = 1;
const BG = "#3a302c"; // dark warm backdrop (reference)
const CAMPOS = new THREE.Vector3(7.7, 6.9, 8.2), LOOK = new THREE.Vector3(-0.15, 0.9, 0.05);

/** the INTERIOR light preset (measured on study 2): warm key, warm desaturated brown shade, gentle side falloff */
export const interiorLight = () => {
  TONE.uLitCol.value.set(1.42, 1.3, 1.12); TONE.uShadeCol.value.set(0.36, 0.31, 0.3); TONE.uShadeLift.value.set(0.04, 0.035, 0.035);
  TONE.uLambert.value = 0.5; TONE.uSideK.value = 0.74; TONE.uTerm.value = 0.2; TONE.uSat.value = 1.06;
  CHAR.uCharTint.value.set(1.0, 0.93, 0.86); CHAR.uCharShade.value = 0.82;
};

const build = () => {
  interiorLight();
  const root = new THREE.Group();
  const vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const g = cozyRoom(1);
  root.add(g.object(vmat, 4, 0.03, AO_INTERIOR));
  const at = (gx: number, gz: number) => [(gx - g.w / 2) * VOX, (gz - g.d / 2) * VOX] as const;
  const people: [string, Look, number, number, number, Pose][] = [ // grid x, z, standing height in voxels (floor 2, rug 3)
    ["in_a", VILLAGER, 33, 38, 3, { facing: "front", frame: -1 }],
    ["in_b", LADY, 13, 29, 2, { facing: "side", frame: -1, mirror: false }],
  ];
  for (const [key, look, gx, gz, gy, pose] of people) {
    const [x, z] = at(gx, gz);
    const tex = charFrame(key, look, pose);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), spriteMaterial(tex));
    sp.geometry.translate(0, (SPR_H * PX_M) / 2, 0); sp.castShadow = true; sp.customDepthMaterial = spriteDepth(tex);
    sp.position.set(x, gy * VOX, z); sp.rotation.y = Math.atan2(CAMPOS.x - x, CAMPOS.z - z); root.add(sp);
  }
  // key light: high, from the open (camera) side and a little left, so both walls take furniture shadows
  const sun = new THREE.DirectionalLight("#fff0dc", 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 1; sc.far = 60;
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
  sun.position.set(4, 11, 9); sun.target.position.set(0, 0, 0);
  root.add(sun, sun.target);
  return root;
};

const Inner: React.FC = () => {
  const { camera, scene } = useThree();
  const root = useMemo(build, []);
  const useLens = (getInputProps() as { lens?: boolean }).lens ?? true;
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 18, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.9, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.4),
  }), []);
  useEffect(() => { scene.background = untone(BG); return () => { scene.background = null; }; }, [scene]);
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 26; cam.position.copy(CAMPOS); cam.lookAt(LOOK); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  fx.lens.focus = new THREE.Vector3(0.4, 0.8, 0.6).sub(cam.position).dot(fwd);
  fx.lens.cInf = 7;
  return (<>
    <primitive object={root} dispose={null} />
    <EffectComposer multisampling={4}>
      {useLens ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}
      {useLens ? <primitive object={fx.lens.main} dispose={null} /> : <></>}
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  </>);
};

export const InteriorTest: React.FC = () => (
  <AbsoluteFill style={{ background: BG }}>
    <ThreeCanvas width={1080} height={1080} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 26, near: 0.3, far: 200 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
