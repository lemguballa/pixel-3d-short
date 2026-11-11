// Sprite preview without Remotion: draws every cast look x facing x walk frame (+ idle expressions) into one RGBA
// buffer and writes it as a raw .rgba file; sprite_sheet.py turns it into an upscaled PNG.
// usage (from the Remotion project): npx esbuild <this file> --bundle --platform=node --outfile=<tmp>.cjs && node <tmp>.cjs <out.rgba>
import fs from "node:fs";
import { PixelPen, drawChar, SPR_W, SPR_H, VILLAGER, GUARD, MERCHANT, KIDLOOK, LADY, villager, Look, Pose, Expr } from "../pixel/sprite";

// usage: ... node <tmp>.cjs <out.rgba> [motion]   ("motion" = the motion sheet: 8-frame walk, run, three-quarter,
// crouch/stretch, arm in-betweens, sit, breath, nod, gaze; see SKILL.md "Character motion")
const looks: Look[] = [VILLAGER, GUARD, MERCHANT, KIDLOOK, LADY, villager(7), villager(12)];
const poses: Pose[] = [];
if (process.argv[3] === "motion") {
  for (let f = 0; f < 8; f++) poses.push({ facing: "side", frame: f, steps: 8 });
  for (let f = 0; f < 8; f++) poses.push({ facing: "side", frame: f, steps: 8, run: true });
  for (let f = 0; f < 8; f += 2) poses.push({ facing: "front", frame: f, steps: 8 });
  poses.push({ facing: "front", frame: -1 }, { facing: "three", frame: -1 }, { facing: "side", frame: -1 }, { facing: "three", frame: -1, mirror: true }, { facing: "three", frame: 2, steps: 8 });
  for (const c of [-1, 1, 2, 3]) poses.push({ facing: "side", frame: -1, crouch: c });
  poses.push({ facing: "front", frame: -1, crouch: 2 }, { facing: "front", frame: -1, arm: "mid" }, { facing: "front", frame: -1, arm: "midBoth" }, { facing: "side", frame: -1, arm: "mid" });
  poses.push({ facing: "side", frame: -1, sit: true }, { facing: "front", frame: -1, sit: true }, { facing: "front", frame: -1, breath: 1 }, { facing: "front", frame: -1, nod: 1, expr: "sad" }, { facing: "front", frame: -1, gaze: -1 }, { facing: "front", frame: -1, gaze: 1 });
} else {
  for (const facing of ["front", "side", "back"] as const) for (let f = -1; f < 4; f++) poses.push({ facing, frame: f, mirror: false });
  for (const expr of ["happy", "talk", "shock", "sad", "angry", "smug"] as Expr[]) poses.push({ facing: "front", frame: -1, expr });
  poses.push({ facing: "front", frame: -1, blink: 1 }, { facing: "front", frame: -1, arm: "up" }, { facing: "side", frame: 0, mirror: true });
}
const W = poses.length * (SPR_W + 2), H = looks.length * (SPR_H + 2);
const out = new Uint8ClampedArray(W * H * 4);
looks.forEach((L, j) => poses.forEach((P, i) => {
  const p = new PixelPen(SPR_W, SPR_H);
  drawChar(p, L, P); p.outline("ink"); if (P.mirror) p.flipX();
  for (let y = 0; y < SPR_H; y++) for (let x = 0; x < SPR_W; x++) {
    const s = (y * SPR_W + x) * 4, d = ((j * (SPR_H + 2) + y) * W + i * (SPR_W + 2) + x) * 4;
    for (let k = 0; k < 4; k++) out[d + k] = p.data[s + k];
  }
}));
fs.writeFileSync(process.argv[2], Buffer.from(out.buffer));
fs.writeFileSync(process.argv[2] + ".json", JSON.stringify({ w: W, h: H }));
