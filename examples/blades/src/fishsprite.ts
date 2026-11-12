// Stream char (iwana, Salvelinus leucomaenis), our own pixel sprite: the fish of "Masamune vs. Muramasa". Same PX_M as
// every character (0.045 m per pixel): a 0.55 m old char is ~12 px long. Cell 32 x 16, the fish centred (the billboard
// origin is the cell centre, not the soles: fish.y = the swimming depth). Tells at 5-25 screen px per px: a dark olive
// back, a paler flank with cream spots, a white belly, and the white leading edges of the lower fins.
// Views: side (faces +x, mirror for -x), front (head-on: a narrow oval with two eyes), back (tail-on). Swim: 6 frames,
// the tail and the rear third of the body sweep side to side (side view: the tail fin opens / closes and dips).
import { PixelPen, spriteTex } from "./sprite";
import { RAMPS } from "./palette";

export const FISH_W = 32, FISH_H = 16;
export type FishPose = { facing: "side" | "front" | "back"; mirror?: boolean; frame: number; dart?: boolean };
const T = RAMPS.trout, WH = RAMPS.white, K = RAMPS.ink, MJ = RAMPS.momiji;

export const drawFish = (p: PixelPen, P: FishPose) => {
  const n = 6, f = ((P.frame % n) + n) % n, ph = (2 * Math.PI * f) / n, s = Math.sin(ph), cy = 8;
  if (P.facing === "side") {
    const L = 10, x0 = 11, tail = Math.round(1.5 * s);                     // body x0..x0+L, head at +x
    for (let x = x0; x < x0 + L; x++) {
      const u = (x - x0) / L, half = Math.max(1, Math.round(2.2 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.95)))), dy = u < 0.35 ? Math.round(tail * (0.35 - u) * 2) : 0;
      for (let y = -half; y <= half; y++) {
        const c = y < -half + 1 ? T[1] : y < 0 ? T[2] : y === 0 ? T[3] : y < half ? T[4] : WH[3];
        p.set(x, cy + y + dy, c);
      }
      if (x % 3 === 0 && u > 0.2 && u < 0.85) p.set(x, cy - 1, T[4]);   // cream spots on the flank
      if (x % 4 === 1 && u > 0.25 && u < 0.8) p.set(x, cy + 1, T[4]);
      if (u > 0.3 && u < 0.75) p.set(x, cy + half, MJ[2]);                // a faint warm belly line (orange, not red)
    }
    p.set(x0 + L - 2, cy - 1, K[0]); p.set(x0 + L - 3, cy - 1, T[5]);    // eye + glint
    p.set(x0 + L - 4, cy + 1, T[1]);                                      // gill line
    p.set(x0 + L, cy, T[2]);                                              // snout
    // tail fin: opens and dips with the sweep
    const ty = cy + tail;
    for (let k = 1; k <= 3; k++) { const spread = 1 + Math.floor(k * 0.7); p.set(x0 - k, ty - spread, T[1]); p.set(x0 - k, ty + spread, T[1]); if (k < 3) p.set(x0 - k, ty, T[2]); }
    p.set(x0 + 4, cy - 3, T[1]); p.set(x0 + 5, cy - 3, T[1]); p.set(x0 + 5, cy - 4, T[1]);            // dorsal fin
    p.set(x0 + 6, cy + 3, WH[3]); p.set(x0 + 2, cy + 3, WH[3]);        // lower fins, white edges
  } else {
    const sway = Math.round(1.2 * s), front = P.facing === "front";
    for (let y = -3; y <= 3; y++) { const half = y === -3 || y === 3 ? 1 : 2; for (let x = -half; x < half; x++) p.set(16 + x, cy + y, y < -1 ? T[1] : y < 1 ? T[2] : y < 3 ? T[4] : WH[3]); }
    if (front) { p.set(14, cy - 1, K[0]); p.set(17, cy - 1, K[0]); p.set(15, cy + 1, T[1]); p.set(16, cy + 1, T[1]); p.set(13, cy + 2, WH[3]); p.set(18, cy + 2, WH[3]); }
    else { for (let k = 4; k < 7; k++) { p.set(16 + sway - 1, cy + (k - 5) * 0, T[1]); } p.rect(15 + sway, cy - 4, 2, 1, T[1]); p.rect(15 + sway, cy + 4, 2, 1, T[1]); p.rect(15 + sway, cy - 2, 2, 5, T[1]); }
  }
};

export const fishFrame = (P: FishPose) =>
  spriteTex(`fish|${P.facing}|${P.frame}|${P.mirror ? 1 : 0}`, FISH_W, FISH_H, (p) => {
    drawFish(p, P);
    p.outline("ink", K[1]);
    if (P.mirror) p.flipX();
  });
