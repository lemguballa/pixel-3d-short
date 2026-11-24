// Kit sheet for aegean.ts (SKILL.md "New assets", step 4): the new pieces on dry Cretan ground in the short's light,
// next to approved pieces from older kits (outback gumTree, kamakura maple) and people for scale.
// Frame 0 = iso overview, frame 1 = eye level at shot distance, frame 2 = the pedal plane, frame 3 = flyers in the sky.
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
import { PX_M, charFrame, Look } from "./sprite";
import { VoxelGrid } from "./voxel";
import { RAMPS } from "./palette";
import { isoView, view, applyView, View } from "./cams";
import { tower, palace, workbench, minoanShip, fishBoat, oliveCrete, cypress, pedalPlane, propeller, cycHouse, amphora } from "./aegean";
import { gumTree } from "./outback";
import { maple } from "./kamakura";
import { flyFrame, foldedFrame, WING_W, WING_H, FOLD_W, FOLD_H } from "./wingsprite";

export const DAE: Look = { skin: "skin", hair: "grey", hairStyle: "short", beard: true, top: "cream", bottom: "cream", dress: true, shoes: "wood", belt: "ochre" };
export const ICA: Look = { skin: "skin", hair: "hairBr", hairStyle: "short", top: "white", bottom: "skin", shoes: "wood", kid: true, belt: "ochre" };
const VIL: Look = { skin: "skin2", hair: "hairBk", hairStyle: "short", top: "ochre", bottom: "skin", shoes: "wood", beard: true };

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const W = useMemo(() => {
    const root = new THREE.Group(), vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const place = (g: VoxelGrid, x: number, z: number, s = 1, ry = 0, y = 0) => { const o = g.object(vmat, 3); o.position.set(x, y, z); o.scale.multiplyScalar(s); o.rotation.y = ry; root.add(o); return o; };
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), twoTone(new THREE.MeshLambertMaterial({ color: untone(RAMPS.scrub[2]) })));
    gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; root.add(gr);
    place(tower(), -8, -4); place(palace(), 22, -22, 2); place(workbench(), -1, 4, 0.5);
    place(minoanShip(), 10, 14, 2); place(fishBoat(2), -6, 10); place(oliveCrete(3), 3, -2, 2); place(oliveCrete(7), 5, 1, 2);
    place(cypress(4), -2, -6, 2); place(cypress(9), -1, -7.5, 2); place(gumTree(5), 8, 2, 2); place(maple(61), 11, 0, 2);
    [0, 1, 2].forEach((i) => place(cycHouse(i + 1), -18 + i * 4.5, 6, 2)); place(amphora(1), 1, 5); place(amphora(2), 1.6, 5.3);
    const plane = place(pedalPlane(), 0, 60, 1); const pr = place(propeller(), 0, 60 + 3.3 * 0.09 * 10, 1, 0, 0.5); void plane; void pr;
    const sprites: THREE.Mesh[] = [];
    const spr = (tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, centred = false) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w * PX_M, h * PX_M), spriteMaterial(tex)); if (!centred) m.geometry.translate(0, (h * PX_M) / 2, 0);
      m.position.set(x, y, z); m.castShadow = true; m.customDepthMaterial = spriteDepth(tex); root.add(m); sprites.push(m); return m;
    };
    spr(foldedFrame("dae", DAE, { facing: "front", frame: -1 }), FOLD_W, FOLD_H, -2, 0, 4.6);
    spr(foldedFrame("ica", ICA, { facing: "three", frame: -1 }), FOLD_W, FOLD_H, -0.9, 0, 4.9);
    spr(charFrame("vil", VIL, { facing: "front", frame: -1 }), 32, 48, 0.4, 0, 6);
    spr(flyFrame("ica", ICA, { view: "level", frame: 1 }), WING_W, WING_H, -4, 6, 6, true);
    spr(flyFrame("dae", DAE, { view: "side", frame: 0 }), WING_W, WING_H, 2, 7, 6, true);
    const sun = new THREE.DirectionalLight("#fff0d6", 2.5); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.far = 400; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    sun.position.set(-60, 90, 70); root.add(sun, sun.target);
    const skyMat = new THREE.MeshBasicMaterial({ color: untone("#78a8dc"), side: THREE.BackSide, fog: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 16, 8), skyMat); root.add(sky);
    return { root, sprites, sky };
  }, []);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.85, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADES.day, 0.5),
  }), []);
  useEffect(() => { scene.fog = new THREE.Fog(untone("#e8dcc4"), 200, 900); return () => { scene.fog = null; }; }, [scene]);
  TONE.uLitCol.value.set(1.72, 1.5, 1.14); TONE.uShadeCol.value.set(0.42, 0.42, 0.56); TONE.uShadeLift.value.set(0.05, 0.05, 0.06);
  TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; CHAR.uCharTint.value.set(1.0, 0.95, 0.88);
  const vs: View[] = [isoView(new THREE.Vector3(2, 1, 2), 38, [-0.55, 0.85, 1]), view([-3.5, 1.4, 11], [1, 1.6, 2], 46), view([0, 18, 82], [0, 1, 60], 40), view([-1, 4, 16], [-1, 6, 6], 44)];
  const v = vs[Math.min(f, 3)];
  camera.near = v.fov < 20 ? 30 : 0.1;
  applyView(camera as THREE.PerspectiveCamera, v);
  W.sky.position.copy(camera.position);
  for (const m of W.sprites) m.rotation.set(0, Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z), 0);
  fx.lens.focus = v.focus; fx.lens.cInf = v.fov < 20 ? 3 : 6;
  return (<>
    <primitive object={W.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} /><primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  </>);
};

export const AegeanKit: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 44, near: 0.1, far: 3000 }}><Inner /></ThreeCanvas>
  </AbsoluteFill>
);
