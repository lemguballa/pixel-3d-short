// Piggyback carry (first used by "The Women of Weinsberg", 2026-11-12): one person carried on another's back, drawn
// as ONE sprite so the layering is right (the rider behind the carrier, the rider's near leg in front of her hip).
// Both people are ordinary drawChar figures: the carrier leans and bends under the weight (lean 1, crouch 1, arm
// "carry": hands back at the hips), the rider sits on her back (side-view "sit": thighs forward around her waist)
// with his arms forward over her shoulders. The cell is 32 x 64 (16 rows of headroom for the rider), soles on row 63:
// make the billboard SPR_W x CARRY_H and translate it up by half its height, like any sprite.
// The rider rides the carrier's walk bob, so the pair moves as one. Front / three views: the rider peeks over her
// shoulder from behind; back view: his back covers hers.
import { PixelPen, drawChar, spriteTex, SPR_W, SPR_H, Look, Pose } from "./sprite";

export const CARRY_H = 64;
const TOP = CARRY_H - SPR_H;                                   // the carrier's cell starts this many rows down

export type Rider = { arm?: Pose["arm"]; expr?: Pose["expr"]; blink?: number };

/** P = the carrier's pose (facing, frame, steps, mirror, crouch extra...); r = the rider's arm / face */
export const carryFrame = (key: string, carrier: Look, rider: Look, P: Pose, r: Rider = {}) => {
  const side = P.facing === "side", back = P.facing === "back";
  const n = P.steps ?? 4, walk = P.frame >= 0, f = walk ? ((P.frame % n) + n) % n : 0;
  const bob = walk && Math.abs(Math.cos((2 * Math.PI * f) / n)) < 0.5 ? -1 : 0;
  const crouch = Math.max(0, Math.round(P.crouch ?? 1));
  const rArm = r.arm ?? (side ? "mid" : "down");
  const k = `carry|${key}|${P.facing}|${f}|${walk ? 1 : 0}|${n}|${P.mirror ? 1 : 0}|${crouch}|${rArm}|${r.expr ?? "n"}|${(r.blink ?? 0) > 0.5 ? 1 : 0}|${P.expr ?? "n"}|${(P.blink ?? 0) > 0.5 ? 1 : 0}`;
  return spriteTex(k, SPR_W, CARRY_H, (p) => {
    const cp = new PixelPen(SPR_W, SPR_H), rp = new PixelPen(SPR_W, SPR_H);
    drawChar(cp, carrier, { ...P, mirror: false, arm: "carry", crouch, lean: side ? P.lean ?? 1 : 0, sit: false });
    drawChar(rp, rider, { facing: P.facing, frame: -1, sit: true, arm: rArm, expr: r.expr, blink: r.blink });
    // the rider's hips (his row 35) sit on her back (her row 24 side / 25 front, lowered by her crouch and bob); side:
    // he sits behind her (screen left of a figure facing right), his face just clears her head; front: he looks over her
    // shoulder
    const dy = TOP + (side ? 24 : 25) + crouch + bob - 35, dx = side ? -7 : P.facing === "three" ? -3 : 3;
    const blit = (src: PixelPen, ox: number, oy: number, rows: [number, number] = [0, SPR_H]) => {
      for (let y = rows[0]; y < rows[1]; y++) for (let x = 0; x < SPR_W; x++) { const c = src.get(x, y); if (c) p.set(x + ox, y + oy, c); }
    };
    if (back) { blit(cp, 0, TOP); blit(rp, dx, dy); }
    else {
      blit(rp, dx, dy);                                        // rider behind
      blit(cp, 0, TOP);                                        // carrier over him
      if (side) blit(rp, dx, dy, [35, SPR_H]);                 // his near leg in front of her hip
    }
    p.outline("ink");
    if (P.mirror) p.flipX();
  });
};
