// Horse sprite with an optional rider (first used by "The Battle of the Golden Spurs", 2026-11-12). Our own drawing in
// the house style: same PX_M as the people (a 1.6 m horse at the withers = 36 px), 1 px ink outline, ramps only.
// Cell 64 x 64, hooves on row 63: make the billboard 64 x 64 px * PX_M and translate it up by half its height.
// Views: side (faces screen right; mirror for left), front, back (use facingFor(..., { three: false })).
// Front view: the rider's upper body behind a long, ink-bordered head that hangs over the chest, his legs down both
// flanks, four thin legs (two thick columns read as trousers: a man in a horse costume). drawHorse() draws into any
// PixelPen, so a sheet can be previewed without Remotion.
// Gaits: frame -1 = stand, else a cycle of `steps` frames: walk (four-beat, 8 steps) or gallop (rotary, 6 steps, the
// body rocks 2 px). Feet lock to the ground through gaitFrame-like distance timing in the scene (cycle ~2.6 m walking,
// ~5.5 m galloping).
// Poses: "stand" | "graze" (head down) | "rear" (draw the side view and rotate the billboard nose-up in the scene) |
// "down" (collapsed in the mud, legs folded: after a fall; never any wound or blood).
// Caparison: a cloth covering body, neck and head down to the knees in `cloth` with a `band` stripe (a knight's horse).
// Rider: any drawChar Look, seated (side-view sit = thighs along the flank), arm per rider pose; lance "up" (column of
// march) or "couched" (charging: level, pointing ahead), with a small pennon in the band colour.
import { PixelPen, drawChar, spriteTex, Look, Pose, SPR_W, SPR_H } from "./sprite";
import { RAMPS, RampName } from "./palette";

export const HORSE_W = 64, HORSE_H = 64;
export type HorseLook = { coat: RampName; mane: RampName; cloth?: RampName; band?: RampName };
export type HorsePose = {
  facing: "side" | "front" | "back"; frame: number; mirror?: boolean;
  gait?: "walk" | "gallop"; pose?: "stand" | "graze" | "down";
  rider?: { look: Look; key: string; arm?: Pose["arm"]; expr?: Pose["expr"]; lance?: "up" | "couched" | "none" };
};

const G = 63;                                                         // hoof row

/** one frame (cached by key + pose) */
export const horseFrame = (key: string, L: HorseLook, P: HorsePose) => {
  const steps = P.gait === "gallop" ? 6 : 8, f = P.frame < 0 ? -1 : ((P.frame % steps) + steps) % steps;
  const k = `horse|${key}|${P.facing}|${f}|${P.gait ?? "walk"}|${P.pose ?? "stand"}|${P.mirror ? 1 : 0}|${P.rider ? `${P.rider.key}|${P.rider.arm ?? "d"}|${P.rider.expr ?? "n"}|${P.rider.lance ?? "none"}` : "-"}`;
  return spriteTex(k, HORSE_W, HORSE_H, (p) => drawHorse(p, L, P));
};

/** draw one horse frame into a 64 x 64 pen (outlined and mirrored); horseFrame caches it as a texture */
export const drawHorse = (p: PixelPen, L: HorseLook, P: HorsePose) => {
  const steps = P.gait === "gallop" ? 6 : 8, f = P.frame < 0 ? -1 : ((P.frame % steps) + steps) % steps;
  const C = RAMPS[L.coat], M = RAMPS[L.mane], K = RAMPS.ink, CL = L.cloth ? RAMPS[L.cloth] : null, BD = L.band ? RAMPS[L.band] : RAMPS.ochre;
  const gallop = P.gait === "gallop" && f >= 0, down = P.pose === "down", graze = P.pose === "graze";
  const ph = f < 0 ? 0 : f / steps;
  const bob = down ? 0 : gallop ? Math.round(2 * Math.sin(4 * Math.PI * ph)) : f >= 0 && (f % 4 === 1) ? -1 : 0;
  const by = (down ? 50 : 37) - bob;                                // body centre row
  // ---- rider behind everything on the far side: drawn later on top; first the horse
  if (P.facing === "side") {
    // legs (far pair darker, near pair lighter); offsets per leg = gait phase
    const legs: [number, number, boolean][] = [[44, gallop ? 0.4 : 0.25, false], [20, gallop ? 0.0 : 0.75, false], [41, gallop ? 0.5 : 0.5, true], [23, gallop ? 0.1 : 0.0, true]];
    if (!down) for (const [x0, off, near] of legs) {
      const a = f < 0 ? 0 : Math.sin(2 * Math.PI * (ph + off)), swing = f < 0 ? 0 : Math.max(0, Math.cos(2 * Math.PI * (ph + off)));
      const dx = Math.round((gallop ? 7 : 3.5) * a), lift = Math.round((gallop ? 5 : 2) * swing);
      const top = by + 6, knee = Math.round((top + G) / 2) - Math.round(lift / 2), kx = x0 + Math.round(dx * 0.4) + (x0 > 32 ? -1 : 1) * Math.min(2, lift);
      const col = near ? C[2] : C[1];
      p.line(x0, top, kx, knee, col); p.line(x0 + 1, top, kx + 1, knee, col); p.line(x0 + 2, top, kx + 2, knee, col);
      p.line(kx, knee, x0 + dx, G - 1 - lift, col); p.line(kx + 1, knee, x0 + dx + 1, G - 1 - lift, col);
      p.rect(x0 + dx, G - 1 - lift, 3, 2, K[1]);                    // hoof
    }
    // tail
    for (let y = 0; y < (down ? 6 : 14); y++) p.rect(13 - Math.floor(y / 3), by - 5 + y, 3, 1, y > 10 ? M[1] : M[2]);
    // body
    p.ell(31, by, 17, down ? 6 : 8, C[2]);
    for (let x = 16; x < 47; x++) for (let y = by - 8; y < by; y++) if (p.get(x, y) === C[2] && y < by - 5) p.set(x, y, C[3]);   // lit back
    // neck + head (graze / down: head low)
    const hx = 54, hy = graze ? by + 14 : down ? by + 2 : by - 17;
    for (let t = 0; t <= 10; t++) { const x = Math.round(44 + (hx - 44) * t / 10), y = Math.round(by - 3 + (hy - (by - 3)) * t / 10); p.rect(x - 3, y - 2, 6, 6, C[2]); p.set(x - 3, y - 2, C[3]); }
    p.rect(hx - 2, hy - 2, 8, 6, C[2]); p.rect(hx + 5, hy, 3, 4, C[1]);                  // head, muzzle
    p.set(hx + 1, hy - 1, K[0]);                                                       // eye
    p.rect(hx - 1, hy - 5, 2, 3, C[2]); p.set(hx - 1, hy - 5, C[1]);                   // ear
    for (let t = 0; t <= 10; t++) { const x = Math.round(42 + (hx - 2 - 42) * t / 10), y = Math.round(by - 6 + (hy - 3 - (by - 6)) * t / 10); p.rect(x - 1, y, 2, 1, M[2]); }   // mane
    // caparison: body cloth to the knees, neck and head cloth with an eye hole
    if (CL && !down) {
      for (let x = 13; x < 49; x++) for (let y = by - 8; y < by + 15; y++) {
        const inBody = Math.hypot((x - 31) / 18, (y - by) / 9) < 1 || (y > by && x > 13 && x < 49 && y < by + 13 + ((x + Math.floor(y / 2)) % 4 === 0 ? 1 : 0));
        if (inBody) p.set(x, y, Math.abs(y - by + 2) < 1 ? BD[3] : y > by + 10 ? CL[1] : CL[2]);
      }
      for (let t = 0; t <= 10; t++) { const x = Math.round(44 + (hx - 44) * t / 10), y = Math.round(by - 3 + (hy - (by - 3)) * t / 10); p.rect(x - 3, y - 2, 6, 6, CL[2]); }
      p.rect(hx - 2, hy - 2, 7, 6, CL[2]); p.set(hx + 1, hy - 1, K[0]); p.rect(hx + 5, hy, 3, 4, C[1]);
    }
    if (down) for (const x of [24, 38]) p.rect(x, by + 5, 8, 2, C[1]);                // folded legs
  } else {
    // front / back (2026-11-12 redraw: the first front view hid the rider below the helm, so the helm read as the
    // horse's head). Back to front: hind legs, rider's hanging legs, barrel + chest, cloth, rider's upper body,
    // then (front) the long head in front of his waist / (back) the tail over the rump.
    const front = P.facing === "front", cx = 31.5;
    // four thin legs: the near pair wide apart, the far pair darker between them (two thick columns read as trousers)
    if (!down) for (const [x0, off, near] of [[27, 0.5, false], [33, 0.0, false], [22, 0.0, true], [38, 0.5, true]] as [number, number, boolean][]) {
      const lift = f < 0 ? 0 : Math.round((gallop ? 4 : 2) * Math.max(0, Math.cos(2 * Math.PI * (ph + off))));
      const nearLeg = front ? near : !near;                                 // the pair nearer the lens is lighter
      const top = by + 5, foot = G - 1 - lift - (nearLeg ? 0 : 1);
      p.rect(x0, top, 3, foot - top, nearLeg ? C[2] : C[1]);
      if (nearLeg) { p.rect(x0, by + 15 - Math.round(lift / 2), 3, 2, C[1]); p.rect(x0 + (x0 < 31 ? 0 : 2), top, 1, foot - top, C[1]); }   // knee, shaded edge
      p.rect(x0, foot, 3, 2, K[1]);                                         // hoof
    }
    // rider's legs hang down both flanks, outside the barrel
    if (P.rider && !down) {
      const B = RAMPS[P.rider.look.bottom], Fs = RAMPS[P.rider.look.shoes];
      for (const x of [cx - 13.5, cx + 11.5]) { p.rect(x, by - 7, 3, 15, B[2]); p.rect(x, by - 7, 1, 15, B[3]); p.rect(x - (x < cx ? 1 : 0), by + 8, 4, 3, Fs[1]); }
    }
    // barrel (behind) and chest / rump (in front)
    p.ell(cx, by - 1, 11, down ? 6 : 8, C[1]);
    p.ell(cx, by, 8.5, down ? 6 : 8, C[2]);
    if (!front) { p.rect(cx - 6, by - 6, 4, 3, C[3]); p.rect(cx + 2, by - 6, 4, 3, C[3]); }   // lit haunches
    if (CL && !down) for (let x = 19; x < 45; x++) for (let y = by - 7; y < by + 13; y++) {
      const dx = Math.abs(x + 0.5 - cx), inside = Math.hypot(dx / 12.5, (y - by + 1) / 8) < 1 || (y >= by && dx < 12.5 - (y > by + 10 ? 1 : 0));
      if (inside && !(y > by + 10 && (x + 1) % 4 === 0)) p.set(x, y, Math.abs(y - by + 3) < 1 ? BD[3] : y > by + 9 ? CL[1] : dx > 9 ? CL[1] : CL[2]);
    }
    if (!front && !down) {                                                 // tail over the rump and the cloth
      for (let y = 0; y < 15; y++) p.rect(cx - 1.5 + (y > 11 ? (y % 2 ? -1 : 0) : 0), by - 6 + y, 3 + (y > 8 ? 1 : 0), 1, M[y > 10 ? 1 : 2]);
    }
  }
  // ---- rider (seated on the back)    // ---- rider (seated on the back)
  if (P.rider && !down) {
    const rp = new PixelPen(SPR_W, SPR_H);
    drawChar(rp, P.rider.look, { facing: P.facing === "side" ? "side" : P.facing, frame: -1, sit: true, arm: P.rider.arm ?? (P.rider.lance === "couched" ? "mid" : "down"), expr: P.rider.expr });
    const ox = P.facing === "side" ? 27 - 16 : 16, oy = by - 7 - 35;                   // his hips (row 35) on the saddle
    // front / back: only his upper body above the saddle (the legs hanging down the flanks are drawn with the horse)
    for (let y = 0; y < SPR_H; y++) for (let x = 0; x < SPR_W; x++) { const c = rp.get(x, y); if (c && (P.facing === "side" || y < 35)) p.set(x + ox, y + oy, c); }
    const lance = P.rider.lance ?? "none";
    if (lance !== "none") {
      const hx = P.facing === "side" ? ox + 22 : ox + 24, hy = by - 7 - (lance === "couched" && P.facing === "side" ? 5 : 12);
      if (lance === "up" || P.facing !== "side") { p.rect(hx, 0, 1, hy + 6, RAMPS.dwood[3]); p.rect(hx - 1, 0, 1, 2, RAMPS.grey[4]); p.rect(hx + 1, 3, 4, 3, BD[3]); }
      else { p.rect(hx - 10, hy, 74 - hx, 1, RAMPS.dwood[3]); p.rect(62, hy, 2, 1, RAMPS.grey[4]); p.rect(hx + 6, hy + 1, 5, 2, BD[3]); }
    }
  }
  // ---- front view: the long head in front of the chest and the rider's waist (ears below his chest)
  if (P.facing === "front" && !down) {
    const cx = 31.5, ht = graze ? by + 4 : by - 11, hb = ht + (graze ? 13 : 19);   // a long face hanging over the chest
    // ink border first so the face separates from the rider's surcoat (same colours on a knight and his cloth)
    p.rect(cx - 5, ht - 4, 4, 4, K[1]); p.rect(cx + 1, ht - 4, 4, 4, K[1]);                 // ear outlines
    p.rect(cx - 5, ht - 1, 10, hb - ht - 5, K[1]); p.rect(cx - 4, hb - 7, 8, 8, K[1]);   // tapers to the muzzle
    p.rect(cx - 4, ht - 3, 2, 3, C[2]); p.rect(cx + 2, ht - 3, 2, 3, C[2]);               // ears
    p.rect(cx - 4, ht, 8, hb - ht - 6, C[2]); p.rect(cx - 3, hb - 6, 6, 3, C[2]); p.rect(cx - 1, ht + 3, 2, hb - ht - 8, C[3]);   // face tapering, blaze
    p.rect(cx - 3, hb - 3, 6, 3, C[1]); p.set(cx - 2, hb - 2, K[1]); p.set(cx + 1, hb - 2, K[1]);   // muzzle, nostrils
    if (CL) { p.rect(cx - 4, ht, 8, 6, CL[2]); p.rect(cx - 4, ht + 5, 8, 1, BD[3]); }        // cloth hood on the forehead
    p.set(cx - 4, ht + 3, K[0]); p.set(cx + 3, ht + 3, K[0]);                             // eyes on the edges
    p.rect(cx - 1, ht - 1, 2, 2, M[2]);                                                   // forelock
  }
  p.outline("ink");
  if (P.mirror) p.flipX();
};
