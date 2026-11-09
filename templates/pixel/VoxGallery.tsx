// Converted-model check: every voxel model of one pack (public/pixel/vox/<pack>/) laid out on sand, in the engine's
// real lighting (twoTone + baked AO + sun shadows + bloom + grade), with a pixel-sprite person for scale.
// inputProps: { pack: "tiny-farm" }. The model list comes from public/pixel/vox/index.json (written by
// `img2vox.py batch`). 1 frame, 1920x1080. Proves the JSON loads and meshes, not only the Python preview.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, staticFile } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { GradeEffect, GRADES } from "./grade";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { spriteMaterial, spriteDepth } from "./spriteshade";
import { SPR_W, SPR_H, PX_M, charFrame, VILLAGER } from "./sprite";
import { VoxelGrid, VOX, loadVox } from "./voxel";

export const VOX_GALLERY_FRAMES = 1;
const SKY = "#f1d9ae";

const useModels = (pack: string) => {
  const [m, setM] = React.useState<Record<string, VoxelGrid> | null>(null);
  const [h] = React.useState(() => delayRender("gallery models"));
  useEffect(() => {
    fetch(staticFile("pixel/vox/index.json")).then((r) => r.json()).then((idx: Record<string, string[]>) =>
      loadVox((idx[pack] ?? []).map((n) => staticFile(`pixel/vox/${pack}/${n}.json`))))
      .then((x) => { setM(x); continueRender(h); });
  }, [h, pack]);
  return m;
};

const build = (models: Record<string, VoxelGrid>) => {
  const root = new THREE.Group();
  TONE.uLitCol.value.set(1.62, 1.42, 1.12); TONE.uShadeCol.value.set(0.46, 0.38, 0.48); TONE.uShadeLift.value.set(0.06, 0.04, 0.05);
  TONE.uLambert.value = 0.35; TONE.uSideK.value = 0.86; TONE.uTerm.value = 0.15; TONE.uSat.value = 1.0;
  CHAR.uCharTint.value.set(1.0, 0.92, 0.84); CHAR.uCharShade.value = 0.8;
  const vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), twoTone(new THREE.MeshLambertMaterial({ color: "#e2c27a" })));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; root.add(ground);
  // shelf-pack the models into rows (sorted by name, as in _sheet.png)
  const names = Object.keys(models).sort();
  const rowW = 15, gap = 0.5;
  let x = 0, z = 0, rowD = 0;
  const box = new THREE.Box3();
  for (const n of names) {
    const g = models[n], w = g.w * VOX * g.scale, d = g.d * VOX * g.scale;
    if (x + w > rowW && x > 0) { x = 0; z += rowD + gap; rowD = 0; }
    const grp = g.object(vmat, 3);
    grp.position.set(x + w / 2, 0, z + d / 2); root.add(grp);
    box.expandByObject(grp);
    x += w + gap; rowD = Math.max(rowD, d);
  }
  root.position.set(-rowW / 2, 0, -(z + rowD) / 2);
  // a villager for scale, front left
  const tex = charFrame("gal", VILLAGER, { facing: "front", frame: -1 });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), spriteMaterial(tex));
  sp.geometry.translate(0, (SPR_H * PX_M) / 2, 0); sp.castShadow = true; sp.customDepthMaterial = spriteDepth(tex);
  sp.position.set(-0.8, 0, z + rowD + 0.6); root.add(sp);
  const sun = new THREE.DirectionalLight("#fff0d8", 2.8);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 120;
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03;
  sun.position.set(-20, 30, 18); sun.target.position.set(0, 0, 0);
  const scene = new THREE.Group(); scene.add(root, sun, sun.target);
  return { scene, depth: z + rowD };
};

const Inner: React.FC<{ models: Record<string, VoxelGrid> }> = ({ models }) => {
  const { camera } = useThree();
  const w = useMemo(() => build(models), [models]);
  const fx = useMemo(() => ({
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.7, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.5),
  }), []);
  const cam = camera as THREE.PerspectiveCamera;
  const span = Math.max(9, w.depth * 1.15);
  cam.fov = 24; cam.position.set(0, span * 1.5, span * 2.0); cam.lookAt(0, 0.4, 0); cam.updateProjectionMatrix();
  return (<>
    <primitive object={w.scene} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  </>);
};

export const VoxGallery: React.FC = () => {
  const pack = (getInputProps() as { pack?: string }).pack ?? "desert-shooter-pack";
  const models = useModels(pack);
  if (!models) return null;
  return (
    <AbsoluteFill style={{ background: SKY }}>
      <ThreeCanvas width={1920} height={1080} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 24, near: 0.3, far: 500 }}>
        <color attach="background" args={[untone(SKY)]} />
        <Inner models={models} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
