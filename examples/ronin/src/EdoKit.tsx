// Kit sheet for edo.ts (The 47 Ronin): the new pieces next to approved ones (maple + sugi from kamakura.ts, jhouse +
// stone lantern from japan.ts) and our cast, in the short's day light. Frames: 0 iso overview, 1 eye level along the
// row, 2 the cast close (new poses), 3 inside the pine corridor, 4 snow-capped mansion wall at night light.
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
import { SPR_W, SPR_H, PX_M, charFrame, Look, Pose } from "./sprite";
import { VoxelGrid } from "./voxel";
import { isoView, view, applyView, ISO_FOV } from "./cams";
import { maple, sugi } from "./kamakura";
import { jhouse, stoneLantern } from "./japan";
import * as E from "./edo";

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LOOKS: Record<string, Look> = {
  ronin: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "namako", bottom: "slate", shoes: "dwood", collar: "white", hat: { kind: "hachimaki", ramp: "white" }, daisho: true },
  roninB: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "namako", bottom: "slate", shoes: "dwood", collar: "white", hat: { kind: "hachimaki", ramp: "white" }, weapon: "blade" },
  roninP: { skin: "skin2", hair: "hairBk", hairStyle: "topknot", top: "slate", bottom: "namako", shoes: "dwood", collar: "white", hat: { kind: "hachimaki", ramp: "white" }, weapon: "pike" },
  asanoW: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "white", bottom: "white", shoes: "white", collar: "white" },
  kira: { skin: "skin", hair: "grey", hairStyle: "topknot", top: "slate", bottom: "grey", shoes: "white", collar: "white", hat: { kind: "eboshi", ramp: "ink" }, beard: true, dress: true },
  oishi: { skin: "skin", hair: "hairBk", hairStyle: "topknot", top: "indigo", bottom: "slate", shoes: "dwood", collar: "cream", held: "sake", daisho: true },
  visitor: { skin: "skin", hair: "hairBr", hairStyle: "short", top: "slate", bottom: "blue", shoes: "ink", held: "incense" },
};

class Kit {
  root = new THREE.Group(); sun = new THREE.DirectionalLight("#fff0d6", 2.4);
  vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  sprites: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial }[] = [];
  constructor() {
    const R = this.root;
    const place = (g: VoxelGrid, x: number, z: number, s = 1, ry = 0, y = 0) => { const o = g.object(this.vmat, 3); o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); R.add(o); return o; };
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), twoTone(new THREE.MeshLambertMaterial({ color: "#8a8070" }))); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; R.add(gr);
    // row 1 (z = 0): trees
    place(E.blackPine(1), -12, 0, 2); place(E.sakura(2), -3, 0, 2); place(maple(60), 6, 0, 2); place(sugi(70), 13, 0, 2);
    // row 2 (z = 12): castle + town
    place(E.castleGate(), -12, 12, 2); place(E.castleWall(40), -1, 12, 2); place(E.teahouse(1, 64, 48, false), 8, 12); place(jhouse(5, { w: 60, d: 50 }), 16, 12);
    place(E.chochin(), 11.5, 15.5, 1, 0, 1.6); place(E.bench(), 6, 15.5);
    // row 3 (z = 24): the mansion
    const wall = E.snowTop(E.namakoWall(120), 1, 2); place(wall, -10, 24); place(E.snowTop(E.mansionGate(), 1, 3), -2.5, 24);
    place(E.gateDoor(), -3.9, 25.2, 1, -1.2); place(E.gateDoor(), -1.1, 25.2, 1, Math.PI + 1.2);
    place(E.snowTop(E.charcoalShed(), 1, 4), 4, 24); place(E.ladder(), 7, 24.8, 1, 0.3);
    place(E.bale(), 6, 26.5); place(E.shedDoor(), 5.4, 25.2);
    // row 4 (z = 34): temple + garden
    place(E.gorinto(), -12, 34); for (let i = 0; i < 6; i++) place(E.graveStone(i), -9 + i * 1.1, 34); place(E.sotoba(5, 1), -6, 33.2);
    place(E.incenseHolder(), -12, 35.4); place(stoneLantern(), -14, 35);
    place(E.maku(66), 0, 33); place(E.mat(), 0, 35); place(E.giftBox(), 2.5, 35);
    place(E.woodBridge(120, 22), 10, 34, 2, Math.PI / 2);
    // corridor (frame 3) far away
    place(E.pineCorridor(160), 0, 0, 1, 0, 0).position.set(300, 0, 0);
    // cast
    for (let i = 0; i < 24; i++) { const mat = spriteMaterial(null), m = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), mat); m.geometry.translate(0, (SPR_H * PX_M) / 2, 0); m.castShadow = true; m.customDepthMaterial = spriteDepth(null); m.visible = false; R.add(m); this.sprites.push({ m, mat }); }
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096); const sc = this.sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.far = 400;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; R.add(this.sun, this.sun.target);
  }
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    TONE.uLitCol.value.set(1.66, 1.46, 1.14); TONE.uShadeCol.value.set(0.4, 0.42, 0.56); TONE.uShadeLift.value.set(0.05, 0.05, 0.06);
    TONE.uLambert.value = 0.4; TONE.uSideK.value = 0.8; TONE.uTerm.value = 0.12; CHAR.uCharTint.value.set(1, 0.95, 0.88);
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 200, 900);
    (scene.fog as THREE.Fog).color.copy(untone("#cdd2c4"));
    scene.background = untone("#9fb4cc");
    const cast: [string, Partial<Pose>, number, number][] = [
      ["ronin", { facing: "front" }, 0, 0], ["ronin", { facing: "side" }, 0.8, 0], ["roninB", { facing: "front", arm: "up" }, 1.6, 0], ["roninB", { facing: "side", arm: "up" }, 2.4, 0],
      ["roninB", { facing: "side", arm: "mid" }, 3.2, 0], ["roninB", { facing: "three", arm: "down" }, 4.0, 0], ["roninP", { facing: "side", arm: "mid" }, 4.8, 0], ["roninP", { facing: "front" }, 5.6, 0],
      ["asanoW", { facing: "front", kneel: true }, 0, 1.2], ["asanoW", { facing: "side", kneel: true }, 0.8, 1.2], ["asanoW", { facing: "back", kneel: true }, 1.6, 1.2], ["asanoW", { facing: "three", kneel: true, nod: 1 }, 2.4, 1.2],
      ["kira", { facing: "front", expr: "talk" }, 3.2, 1.2], ["kira", { facing: "three", expr: "shock" }, 4.0, 1.2], ["oishi", { facing: "front", arm: "hold", expr: "happy" }, 4.8, 1.2], ["oishi", { facing: "side", arm: "hold" }, 5.6, 1.2],
      ["oishi", { facing: "front" }, 6.4, 1.2], ["oishi", { facing: "side", frame: 2, steps: 8 }, 7.2, 1.2], ["visitor", { facing: "front", arm: "hold" }, 6.4, 0], ["visitor", { facing: "side", arm: "hold" }, 7.2, 0],
    ];
    const C0 = f === 2 ? v3(-2.6, 0, 44) : v3(-3, 0, 6.5);
    let v;
    if (f === 0) v = isoView(v3(0, 1, 18), 52, [0.55, 0.85, 1]);
    else if (f === 1) v = view(v3(-14, 1.6, 52), v3(-4, 2.2, 26), 44);
    else if (f === 2) v = view(v3(1.0, 1.0, 66), v3(1.0, 0.8, 44.6), 32);
    else if (f === 3) v = view(v3(301 - 7, 1.5, 0), v3(301 + 3, 1.3, -0.6), 50);
    else v = view(v3(-3, 1.6, 34), v3(-4, 2.4, 24), 46);
    this.sprites.forEach((s) => (s.m.visible = false));
    cast.forEach(([lk, p, dx, dz], i) => {
      const s = this.sprites[i]; const P: Pose = { facing: "front", frame: -1, ...p } as Pose;
      s.mat.map = charFrame(lk, LOOKS[lk], P); s.m.visible = true; s.m.position.set(C0.x + dx, 0, C0.z + dz);
    });
    cam.near = v.fov === ISO_FOV ? 30 : 0.08;
    applyView(cam, v);
    this.sprites.forEach((s) => s.m.visible && (s.m.rotation.y = Math.atan2(cam.position.x - s.m.position.x, cam.position.z - s.m.position.z)));
    const tgt = f === 3 ? v3(300, 0, 0) : v3(0, 0, 18);
    this.sun.target.position.copy(tgt); this.sun.position.copy(tgt).add(v3(-0.55, 0.62, 0.56).normalize().multiplyScalar(150));
    return v;
  }
}
const Inner: React.FC = () => {
  const f = useCurrentFrame(); const { camera, scene } = useThree();
  const kit = useMemo(() => new Kit(), []);
  const fx = useMemo(() => ({ lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }), bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.85, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }), tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADES.day, 0.5) }), []);
  useEffect(() => { scene.fog = new THREE.Fog(0xffffff, 200, 900); return () => { scene.fog = null; }; }, [scene]);
  const v = kit.update(f, camera as THREE.PerspectiveCamera, scene);
  fx.lens.focus = v.focus; fx.lens.cInf = 2;
  return (<><primitive object={kit.root} dispose={null} /><EffectComposer multisampling={4}><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} /><primitive object={fx.bloom} dispose={null} /><primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} /></EffectComposer></>);
};
export const EdoKit: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 44, near: 0.08, far: 3000 }}><Inner /></ThreeCanvas>
  </AbsoluteFill>
);
