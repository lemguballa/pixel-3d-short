// Small items (produce, potions, tools, weapons) - the rule chosen after the scale test (2026-11-08):
//   * resting in the world (on tables, shelves, the ground): the voxel model at TRUE size (img2vox "size" -> VoxelGrid.scale;
//     finer voxels than the world grid, keeps shape + lighting)                                         = option A
//   * held by a character: a pixel SPRITE at the characters' own pixel size (<name>.item.png, ink outline, moves with
//     the hand)                                                                                          = option C
//     ...unless img2vox marked that sprite unrecognisable (sprite.ok = false: under 8 px of art or under 3 colours),
//     then the character holds the true-size voxel model instead                                         = A again
// Load with loadItems() OUTSIDE the ThreeCanvas (delayRender), like every other asset.
import * as THREE from "three";
import { staticFile } from "remotion";
import { VoxelGrid, VOX, loadVox } from "./voxel";
import { SPR_W, SPR_H, PX_M, crisp, Look, Pose } from "./sprite";
import { spriteMaterial, spriteDepth } from "./spriteshade";

export type Item = { name: string; grid: VoxelGrid; tex: THREE.Texture | null };

/** names like "tiny-farm/carrot"; loads each model plus its held sprite when the sprite is recognisable */
export const loadItems = async (names: string[]) => {
  const grids = await loadVox(names.map((n) => staticFile(`pixel/vox/${n}.json`)));
  const loader = new THREE.TextureLoader();
  const out: Record<string, Item> = {};
  await Promise.all(names.map(async (n) => {
    const key = n.split("/").pop()!, grid = grids[key];
    if (!grid) return;
    let tex: THREE.Texture | null = null;
    if (grid.sprite?.ok) {
      try { tex = crisp(await loader.loadAsync(staticFile(`pixel/vox/${n}.item.png`))); } catch { tex = null; }
    }
    out[key] = { name: key, grid, tex };
  }));
  return out;
};

/** the hand that holds things, in sprite pixels (x, y from top-left) - mirrors drawChar() in sprite.ts.
 *  front/back: the frame's right-hand side hand; side: the near hand. Returns the hand's centre. */
export const handPx = (L: Look, P: Pose) => {
  const legLen = L.kid ? 5 : 10, torsoLen = L.kid ? 9 : 12, shoeTop = 45;
  const walk = P.frame >= 0, f = walk ? P.frame & 3 : -1;
  const bob = walk && (f === 1 || f === 3) ? -1 : 0;
  const torsoTop = shoeTop - legLen - torsoLen + bob, C = SPR_W / 2;
  if (P.facing === "side") {
    const armSwing = f === 0 ? -3 : f === 2 ? 3 : 0;
    const x = 15 + armSwing + 1;
    return { x: P.mirror ? SPR_W - x : x, y: torsoTop + torsoLen };
  }
  const x = C + 5 + 1; // tHalf 5, 2 px arm
  if (P.arm === "up" || P.arm === "point") return { x, y: torsoTop - 6 };
  const handDy = walk ? ((f === 0) === false ? 1 : 0) : 0;
  return { x, y: torsoTop + torsoLen - 1 + handDy };
};

/** the object a character holds: sprite plane if recognisable, else the true-size voxel model. Add it as a CHILD of
 *  the character's sprite mesh (which faces the camera), then call placeHeld() every frame. */
export const heldObject = (it: Item, voxMat: THREE.Material) => {
  if (it.tex && it.grid.sprite) {
    const { w, h } = it.grid.sprite;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * PX_M, h * PX_M), spriteMaterial(it.tex));
    m.castShadow = true; m.customDepthMaterial = spriteDepth(it.tex);
    // grip: long things (tools, weapons) are held a quarter up from the bottom, short things by the middle
    const gripUp = h > 12 ? h * 0.25 : h / 2;
    m.geometry.translate(0, (h / 2 - gripUp) * PX_M, 0);
    m.userData.kind = "sprite";
    return m;
  }
  const g = it.grid.object(voxMat, 7);
  // centre the model on the hand (models are built base-centred)
  g.children.forEach((c) => c.position.y -= (it.grid.h * VOX) / 2);
  g.userData.kind = "voxel";
  return g;
};

/** move a held object to the hand of the current frame (sprite mesh is base-centred, SPR_W x SPR_H at PX_M) */
export const placeHeld = (obj: THREE.Object3D, L: Look, P: Pose) => {
  const h = handPx(L, P);
  obj.position.set((h.x - SPR_W / 2) * PX_M, (SPR_H - h.y) * PX_M, obj.userData.kind === "sprite" ? 0.01 : 0.06);
  obj.visible = P.facing !== "back";
};
