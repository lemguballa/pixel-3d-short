// Small-item scale test: the same market table four ways, so the user can pick how small props (produce, potions,
// weapons) are made. inputProps { mode: "now" | "scaled" | "grid" | "sprite" }:
//   now    native img2vox models (1 source px = 1 world voxel: a 16 px carrot is 1.4 m)      -> too big
//   scaled the same models shrunk to true size (finer voxels than the world)                 -> option A
//   grid   art resampled to the world grid (img2vox "fit", public/pixel/vox/itemtest/)       -> option B
//   sprite pixel sprites at the characters' pixel size (public/pixel/items/, ink outline)    -> option C
// 1 frame, 1080x1080. Assets: templates/vox/itemtest.json + the make-items step in SKILL.md.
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
import { SPR_W, SPR_H, PX_M, charFrame, VILLAGER, MERCHANT, crisp } from "./sprite";
import { VoxelGrid, VOX, loadVox } from "./voxel";
import { Item, loadItems, heldObject, placeHeld } from "./items";
import { KIDLOOK, GUARD } from "./sprite";

export const ITEM_TEST_FRAMES = 1;
type Mode = "now" | "scaled" | "grid" | "sprite" | "mix";
type Meta = Record<string, { w: number; h: number; native: string; size: number }>;
const SKY = "#f1d9ae";
const CAMPOS = new THREE.Vector3(2.4, 2.5, 6.4), LOOK = new THREE.Vector3(0.55, 0.8, 0);

type Assets = { meta: Meta; native: Record<string, VoxelGrid>; grid: Record<string, VoxelGrid>; table: VoxelGrid; tex: Record<string, THREE.Texture>; held: Record<string, Item> };

const useAssets = () => {
  const [a, setA] = React.useState<Assets | null>(null);
  const [h] = React.useState(() => delayRender("item test assets"));
  useEffect(() => {
    (async () => {
      const meta = (await (await fetch(staticFile("pixel/items/meta.json"))).json()) as Meta;
      const names = Object.keys(meta);
      const native = await loadVox(names.map((n) => staticFile(`pixel/vox/${meta[n].native}.json`)));
      const grid = await loadVox(names.map((n) => staticFile(`pixel/vox/itemtest/${n}.json`)));
      const table = (await loadVox([staticFile("pixel/vox/mini-dungeon/table.json")])).table;
      const loader = new THREE.TextureLoader();
      const tex: Record<string, THREE.Texture> = {};
      await Promise.all(names.map(async (n) => { tex[n] = crisp(await loader.loadAsync(staticFile(`pixel/items/${n}.png`))); }));
      const held = await loadItems(["tiny-dungeon/sword", "tiny-dungeon/potion_red", "tiny-farm/carrot", "tiny-farm/axe"]);
      setA({ meta, native, grid, table, tex, held });
      continueRender(h);
    })();
  }, [h]);
  return a;
};

const build = (A: Assets, mode: Mode) => {
  const root = new THREE.Group();
  TONE.uLitCol.value.set(1.62, 1.42, 1.12); TONE.uShadeCol.value.set(0.46, 0.38, 0.48); TONE.uShadeLift.value.set(0.06, 0.04, 0.05);
  TONE.uLambert.value = 0.35; TONE.uSideK.value = 0.86; TONE.uTerm.value = 0.15; TONE.uSat.value = 1.0;
  CHAR.uCharTint.value.set(1.0, 0.92, 0.84); CHAR.uCharShade.value = 0.8;
  const vmat = twoTone(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), twoTone(new THREE.MeshLambertMaterial({ color: "#e2c27a" })));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; root.add(ground);
  const vox = (g: VoxelGrid, x: number, y: number, z: number, s = 1, ry = 0) => {
    const m = new THREE.Mesh(g.geometry(0.035, 5), vmat); m.castShadow = m.receiveShadow = true;
    const grp = new THREE.Group(); grp.add(m); grp.position.set(x, y, z); grp.scale.setScalar(s); grp.rotation.y = ry; root.add(grp);
  };
  const sprite = (tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number) => {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(w * PX_M, h * PX_M), spriteMaterial(tex));
    sp.geometry.translate(0, (h * PX_M) / 2, 0); sp.castShadow = true; sp.customDepthMaterial = spriteDepth(tex);
    sp.position.set(x, y, z); sp.rotation.y = Math.atan2(CAMPOS.x - x, CAMPOS.z - z); root.add(sp);
  };
  vox(A.table, 0, 0, 0);
  const top = A.table.h * VOX;
  // table goods in a row, then the sword standing beside the table
  const goods = ["cabbage", "carrot", "tomato", "corn", "potion_red", "potion_blue"];
  const xs = [-0.75, -0.45, -0.18, 0.1, 0.42, 0.7];
  goods.forEach((n, i) => {
    const x = xs[i], z = i % 2 ? 0.18 : -0.12, M = A.meta[n];
    if (mode === "sprite") sprite(A.tex[n], M.w, M.h, x, top, z);
    else if (mode === "grid") vox(A.grid[n], x, top, z);
    else {
      const g = A.native[n];
      const s = mode === "scaled" ? M.size / (Math.max(g.w, g.h) * VOX) : mode === "mix" ? g.scale : 1;
      vox(g, x, top, z, s);
    }
  });
  const sw = A.meta.sword;
  if (mode === "sprite") sprite(A.tex.sword, sw.w, sw.h, 1.35, 0, 0.35);
  else if (mode === "grid") vox(A.grid.sword, 1.35, 0, 0.35, 1, -0.5);
  else if (mode !== "mix") { const g = A.native.sword; vox(g, 1.35, 0, 0.35, mode === "scaled" ? sw.size / (g.h * VOX) : 1, -0.5); }
  // people for scale: a trader behind the table, a customer in front
  // people for scale: a trader behind the table, a customer in front. mix: they hold things (items.ts rule)
  const people: [string, typeof VILLAGER, number, number, string | null][] = mode === "mix"
    ? [["it_a", MERCHANT, -0.2, -1.05, "potion_red"], ["it_b", VILLAGER, 1.95, 0.95, "sword"], ["it_c", KIDLOOK, -1.0, 1.2, "carrot"], ["it_d", GUARD, 0.95, -1.25, "axe"]]
    : [["it_a", MERCHANT, -0.2, -1.05, null], ["it_b", VILLAGER, 1.95, 0.95, null]];
  for (const [key, look, x, z, holds] of people) {
    const pose = { facing: "front" as const, frame: -1, arm: key === "it_a" && mode === "mix" ? ("up" as const) : undefined };
    const tex = charFrame(key, look, pose);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(SPR_W * PX_M, SPR_H * PX_M), spriteMaterial(tex));
    sp.geometry.translate(0, (SPR_H * PX_M) / 2, 0); sp.castShadow = true; sp.customDepthMaterial = spriteDepth(tex);
    sp.position.set(x, 0, z); sp.rotation.y = Math.atan2(CAMPOS.x - x, CAMPOS.z - z); root.add(sp);
    if (holds && A.held[holds]) { const o = heldObject(A.held[holds], vmat); sp.add(o); placeHeld(o, look, pose); }
  }
  const sun = new THREE.DirectionalLight("#fff0d8", 2.8);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 1; sc.far = 60;
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
  sun.position.set(-8, 12, 7); sun.target.position.set(0, 0, 0);
  root.add(sun, sun.target);
  return root;
};

const Inner: React.FC<{ A: Assets; mode: Mode }> = ({ A, mode }) => {
  const { camera } = useThree();
  const root = useMemo(() => build(A, mode), [A, mode]);
  const fx = useMemo(() => ({
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.7, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.5),
  }), []);
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 30; cam.position.copy(CAMPOS); cam.lookAt(LOOK); cam.updateProjectionMatrix();
  return (<>
    <primitive object={root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  </>);
};

export const ItemTest: React.FC = () => {
  const mode = ((getInputProps() as { mode?: Mode }).mode ?? "now") as Mode;
  const A = useAssets();
  if (!A) return null;
  return (
    <AbsoluteFill style={{ background: SKY }}>
      <ThreeCanvas width={1080} height={1080} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 30, near: 0.1, far: 200 }}>
        <color attach="background" args={[untone(SKY)]} />
        <Inner A={A} mode={mode} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
