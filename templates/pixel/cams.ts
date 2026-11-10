// The two camera grammars of the pixel shorts (style decision 2026-11-08: mix them, Claude picks per beat; see
// SKILL.md "Camera: eye-level vs isometric"). Both return { pos, look, fov, focus } like every CAM in story.ts, so a
// shot list can switch view per shot. Proven A/B: projects/salty-short (SaltyShort = eye-level, SaltyIso = iso).
import * as THREE from "three";

export type View = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: number };

/** ISOMETRIC: fixed diagonal ~35 deg down through a long lens, so the voxel world reads near-orthographic.
 *  target = what the frame centres on, frameH = metres of world the frame's height covers (keep <= ~10 m when a
 *  character matters: sprites need >= ~8 screen px per sprite px), from = view direction (camera side), e.g.
 *  [-0.7, 0.98, -1] looks toward +z. Set scene fog far beyond `focus` (salty: 140..520) or the frame greys out. */
export const ISO_FOV = 14;
export const isoView = (target: THREE.Vector3, frameH: number, from: [number, number, number], fov = ISO_FOV): View => {
  const d = new THREE.Vector3(...from).normalize();
  const dist = frameH / (2 * Math.tan((fov * Math.PI) / 360));
  return { pos: target.clone().addScaledVector(d, dist), look: target.clone(), fov, focus: dist };
};

/** EYE-LEVEL: a lens at height `h` above the ground point `at`, aimed at `look`; fov 40-50 for vertical shorts.
 *  groundY = ground height under the lens (e.g. topAt(x, z)). Low (0.6-1.1 m) keeps empty foreground out. */
export const eyeView = (at: [number, number], groundY: number, h: number, look: THREE.Vector3, fov = 46, focus?: number): View => {
  const pos = new THREE.Vector3(at[0], groundY + h, at[1]);
  return { pos, look: look.clone(), fov, focus: focus ?? pos.distanceTo(look) };
};
