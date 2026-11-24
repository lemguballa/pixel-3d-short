// Winged flyers for "Daedalus and Icarus": our own pixel sprites, same PX_M (0.045 m) as every character, drawn
// procedurally from drawChar + feather wings (Ovid: feathers laid smallest to largest, thread in the middle, wax at the
// base). Wingspan ~88 px = ~4 m (arms + long primaries).
// Views (cell 96 x 96, the billboard is CENTRED on the body, origin = the cell centre, use a full camera-facing quad):
//   "level": seen from the front or behind at flight height: body upright in the cell (the angel convention reads at
//            once), arms out, wings to both sides; the flap tips the wings up / down (a V).
//   "side":  seen from the side: body horizontal (head +x, belly down), the near wing over the body, the far wing
//            behind; a level wing is seen almost edge-on, a raised / lowered one as a tall fan.
//   "below": seen from underneath (shot A): body along x (head +x), wings along +-y, foreshortened by the flap.
// States: frame = flap phase (6 per cycle; glide = held level), molt 0..1 (feathers gone, tips first; the wax/arm
// spar stays), frost 0..1 (white-blue rime along the edges, then over the feathers), soft 0..1 (the wax band glows
// and beads: the melt). Standing with wings strapped on: foldedFrame() (48 x 48 cell, soles on row 47, like a person).
import { PixelPen, spriteTex, drawChar, Look, Pose, hash } from "./sprite";
import { RAMPS } from "./palette";

export const WING_W = 96, WING_H = 96;
export type FlyView = "level" | "side" | "below";
export type FlyPose = { view: FlyView; frame: number; glide?: boolean; molt?: number; frost?: number; soft?: number; mirror?: boolean; back?: boolean };
const FE = RAMPS.feather, WX = RAMPS.wax, SN = RAMPS.snow, K = RAMPS.ink;

/** flap angle (deg, + = tips up) for a frame of the 6-frame cycle */
export const flapDeg = (frame: number, glide = false) => glide ? 6 : 34 * Math.cos((2 * Math.PI * (((frame % 6) + 6) % 6)) / 6) + 4;
const q = (x: number, k: number) => Math.round(x * k) / k;

/** one wing painted in a 2D wing frame: s along the span (0 at the shoulder, L at the tip), t across the chord
 *  (0 = leading edge, w(s) = trailing edge). Returns the colour for (s, t) or null. */
const wingCol = (s: number, t: number, L: number, chordK: number, o: { molt: number; frost: number; soft: number; seed: number; dark?: boolean }) => {
  if (s < 0 || s > L) return null;
  const u = s / L, fk = Math.floor(s / 3.2), scal = (s % 3.2) < 1.6 ? 1.5 : 0;                       // feathers 3.2 px wide, scalloped tips
  const taper = u > 0.8 ? (u - 0.8) / 0.2 : 0;
  const w = ((11 + 6 * Math.sin(Math.PI * Math.min(u, 0.9) * 0.83)) * (1 - 0.6 * taper * taper) + scal) * chordK;   // broad secondaries, a tapered tip
  if (t < 0 || t > w) return null;
  if (u > 0.68 && t > w * 0.55 && (s % 3.2) < 0.95) return null;                                     // slotted primaries: the "fingers"
  const edge = t < 1.3;
  if (!edge && hash(fk + o.seed * 13, 3) < o.molt * (0.35 + 0.9 * u)) return null;                  // a lost feather (tips first)
  if (edge && u > 1 - o.molt * 0.45) return null;                                                    // the spar breaks at the tip
  const d = o.dark ? -1 : 0;
  let c: string;
  if (edge) c = u < 0.62 ? (o.soft > 0.3 ? WX[4] : WX[3 + d]) : FE[3 + d];                            // the wax band at the base
  else if (t < 0.38 * w) c = FE[4 + d];                                                              // coverts: the lit top rows
  else if ((s % 3.2) < 0.9) c = FE[2 + d];                                                           // the line between two feathers
  else if (t > w - 1.2) c = FE[2 + d];                                                               // the trailing edge
  else c = u > 0.55 ? FE[3 + d] : FE[4 + d];
  // rime: first on the edges, then over the vanes
  const fr = hash(Math.floor(s * 1.7) + o.seed, Math.floor(t * 1.9));
  if (o.frost > 0 && (t > w - 2.6 || u > 0.85 || edge) && fr < o.frost * 0.95) c = fr < o.frost * 0.4 ? SN[4] : SN[2];
  else if (o.frost > 0.25 && fr < (o.frost - 0.25) * 1.2) c = fr < 0.3 ? SN[3] : SN[2];
  return c;
};

/** paint a wing whose span runs along unit vector d from (sx, sy), chord along unit vector n */
const paintWing = (p: PixelPen, sx: number, sy: number, d: [number, number], n: [number, number], L: number, chordK: number, o: { molt: number; frost: number; soft: number; seed: number; dark?: boolean }) => {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const rx = x + 0.5 - sx, ry = y + 0.5 - sy;
    const s = rx * d[0] + ry * d[1], t = rx * n[0] + ry * n[1];
    const c = wingCol(s, t, L, chordK, o);
    if (c) p.set(x, y, c);
  }
  // melting wax: beads hang 1-2 px under the band
  if (o.soft > 0.15) for (let s = 2; s < L * 0.62; s += 3) {
    if (hash(s + o.seed, 7) > o.soft) continue;
    const x = sx + d[0] * s, y = sy + d[1] * s, len = 1 + Math.floor(hash(s, 8) * 2 * o.soft);
    for (let k = 1; k <= len; k++) p.set(x + n[0] * (k + 1), y + n[1] * (k + 1), k === len ? WX[4] : WX[3]);
  }
};

/** the character drawn into a temp 32 x 48 pen (its own pixels only, outline added later on the whole cell) */
const body = (look: Look, pose: Pose) => { const t = new PixelPen(32, 48); drawChar(t, look, pose); return t; };
/** copy pen a onto pen b at (ox, oy); rot = true: a quarter turn so the head points +x and the front faces +y */
const blit = (a: PixelPen, b: PixelPen, ox: number, oy: number, rot = false) => {
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const c = a.get(x, y); if (!c) continue;
    if (rot) b.set(ox + (a.h - 1 - y), oy + x, c); else b.set(ox + x, oy + y, c);
  }
};
const shoulderRow = (look: Look) => (look.kid ? 31 : 23) + 1;

export const drawFlyer = (p: PixelPen, look: Look, P: FlyPose, seed: number) => {
  const th = (flapDeg(P.frame, P.glide) * Math.PI) / 180, L = look.kid ? 36 : 42;
  const o = { molt: P.molt ?? 0, frost: P.frost ?? 0, soft: P.soft ?? 0, seed };
  const sr = shoulderRow(look);
  if (P.view === "level") {
    const oy = 44 - sr, sy = 44, cx = 48;
    const b = body(look, { facing: P.back ? "back" : "front", frame: -1, arm: "midBoth", expr: (P.frost ?? 0) > 0.5 ? "shock" : "neutral" });
    // wings behind the body (seen from the front) or over the back (seen from behind)
    const W = () => {
      for (const sgn of [-1, 1]) {
        const d: [number, number] = [sgn * Math.cos(th), -Math.sin(th)], n: [number, number] = [sgn * Math.sin(th) * 0.6, Math.cos(th)];
        paintWing(p, cx + sgn * 5, sy, d, n, L, 0.85, { ...o, seed: seed + (sgn > 0 ? 0 : 50) });
      }
    };
    if (P.back) { blit(b, p, 32, oy); W(); } else { W(); blit(b, p, 32, oy); }
    if ((P.frost ?? 0) > 0.4) for (let x = 2; x < 94; x += 3) {                // icicles under the frozen trailing edges
      let y = p.h - 1; while (y > 0 && !p.filled(x, y)) y--;
      if ((x > 33 && x < 63) || y < sy || hash(x, seed) > (P.frost ?? 0) * 0.8) continue;
      const n = 1 + Math.floor(hash(x, seed + 1) * 3 * (P.frost ?? 0));
      for (let k = 1; k <= n; k++) p.set(x, y + k, k === n ? SN[4] : SN[3]);
    }
  } else if (P.view === "side") {
    const b = body(look, { facing: "side", frame: -1, arm: "down", expr: "neutral" });
    const ox = 54 - (47 - sr), oy = 32;                                   // shoulder lands at (54, 48)
    const sx = 54, sy = 47, dir = Math.sin(th) >= -0.15 ? -1 : 1, hgt = Math.max(0.55, Math.abs(Math.sin(th)));
    // far wing (darker, a little behind), the body, then the near wing; span projected vertically, chord along -x
    const wing = (dx: number, dy: number, dark: boolean) => {
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
        const s = (dir * (y + 0.5 - (sy + dy))) / hgt, t = (sx + dx) - (x + 0.5);
        const c = wingCol(s, t + 0.5, L, 1.0, { ...o, dark, seed: seed + (dark ? 50 : 0) });
        if (c && s * hgt <= L * hgt + 0.5) p.set(x, y, c);
      }
    };
    wing(-2, -1, true); blit(b, p, ox, oy, true); wing(0, 0, false);
  } else {                                                                  // below: body along x, wings along +-y
    const b = body(look, { facing: "front", frame: -1, arm: "midBoth", expr: "neutral" });
    const ox = 50 - (47 - sr), oy = 32, sx = 50, sy = 48, Lp = L * Math.max(0.55, Math.cos(th));
    for (const sgn of [-1, 1]) {
      const d: [number, number] = [0.14, sgn], dl = Math.hypot(d[0], d[1]);
      paintWing(p, sx, sy + sgn * 4, [d[0] / dl, d[1] / dl], [-1, 0], Lp, 1.15, { ...o, seed: seed + (sgn > 0 ? 0 : 50) });
    }
    blit(b, p, ox, oy, true);
  }
};

/** a flyer frame (cached by key + every state, states quantised so the cache stays small) */
export const flyFrame = (key: string, look: Look, P: FlyPose, seed = 1) => {
  const m = q(P.molt ?? 0, 10), fr = q(P.frost ?? 0, 10), so = q(P.soft ?? 0, 5), f = P.glide ? -1 : (((P.frame % 6) + 6) % 6);
  return spriteTex(`fly|${key}|${P.view}|${f}|${m}|${fr}|${so}|${P.back ? 1 : 0}|${P.mirror ? 1 : 0}`, WING_W, WING_H, (p) => {
    drawFlyer(p, look, { ...P, molt: m, frost: fr, soft: so }, seed);
    p.outline("ink", K[1]);
    if (P.mirror) p.flipX();
  });
};

// ---------------------------------------------------------------- standing with the wings strapped on
export const FOLD_W = 48, FOLD_H = 48;
/** a person (Pose as for charFrame) with folded wings on the back: panels from the shoulders to the knees. Soles on
 *  row 47, the body centred at column 24 (so place the billboard exactly like a 32-wide character). */
export const foldedFrame = (key: string, look: Look, P: Pose) =>
  spriteTex(`fold|${key}|${P.facing}|${P.frame}|${P.arm ?? "down"}|${P.expr ?? "neutral"}|${P.blink ?? 0}|${P.crouch ?? 0}|${P.mirror ? 1 : 0}|${P.nod ?? 0}|${P.gaze ?? 0}|${P.breath ?? 0}`, FOLD_W, FOLD_H, (p) => drawFolded(p, look, P));
export const drawFolded = (p: PixelPen, look: Look, P: Pose) => {
    const b = body(look, { ...P, mirror: false });
    const sr = shoulderRow(look) + (P.crouch && P.crouch > 0 ? P.crouch : 0), knee = look.kid ? 42 : 39, C = 24;
    const panel = (x0: number, x1: number, y0: number, y1: number) => {
      for (let y = y0; y <= y1; y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
        const v = (y - y0) / Math.max(1, y1 - y0), fk = Math.floor((x - Math.min(x0, x1)) / 2);
        if (y === y1 && (x + fk) % 2 === 0) continue;                                               // scalloped tips
        p.set(x, y, y === y0 ? WX[3] : v < 0.3 ? FE[4] : (x % 2 === 0 && v > 0.45) ? FE[2] : FE[3]);
      }
    };
    if (P.facing === "back") { blit(b, p, 8, 0); panel(C - 9, C - 1, sr - 1, knee); panel(C, C + 8, sr - 1, knee); }
    else if (P.facing === "side" || P.facing === "three") {
      // the folded wing hangs behind the back (away from the facing side), the near edge over the shoulder
      panel(C - 12, C - 3, sr - 2, knee + 1);
      blit(b, p, 8, 0);
      if (P.facing === "three") panel(C + 5, C + 7, sr, knee - 4);
    } else { panel(C - 11, C - 6, sr - 1, knee); panel(C + 5, C + 10, sr - 1, knee); blit(b, p, 8, 0); }
    p.outline("ink", K[1]);
    if (P.mirror) p.flipX();
};

// ---------------------------------------------------------------- small things
/** a gull (side view, 4-frame flap), 16 x 10 */
export const gullFrame = (frame: number, mirror = false) => spriteTex(`gull|${frame % 4}|${mirror ? 1 : 0}`, 16, 10, (p) => {
  const W = RAMPS.white, G = RAMPS.grey, f = frame % 4, tip = [-3, -1, 1, -1][f];
  p.rect(6, 5, 5, 2, W[3]); p.set(11, 5, W[3]); p.set(12, 5, RAMPS.wax[3]); p.set(5, 5, W[2]);          // body, head, beak, tail
  p.line(9, 5, 4, 5 + tip, W[2]); p.line(4, 5 + tip, 2, 5 + tip + (tip < 0 ? -1 : 1), G[2]);           // the wing (one, side view)
  p.outline("ink", K[1]);
  if (mirror) p.flipX();
});
/** a loose feather (8 x 8), 4 drawings tumbling */
export const featherFrame = (frame: number) => spriteTex(`feather|${frame % 4}`, 8, 8, (p) => {
  const f = frame % 4;
  const pts: [number, number][][] = [[[1, 6], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]], [[1, 4], [2, 4], [3, 4], [4, 4], [5, 3], [6, 3]], [[2, 1], [3, 2], [3, 3], [4, 4], [4, 5], [5, 6]], [[1, 3], [2, 3], [3, 4], [4, 4], [5, 4], [6, 5]]];
  pts[f].forEach(([x, y], i) => { p.set(x, y, i < 2 ? FE[2] : FE[4]); p.set(x + (f % 2 ? 0 : 1), y + (f % 2 ? 1 : 0), FE[3]); });
});
/** a wax drop (3 x 4) for the melt; shown HDR (bloom) */
export const dropTex = () => spriteTex("waxdrop", 3, 4, (p) => { p.set(1, 0, WX[4]); p.rect(0, 1, 3, 2, WX[4]); p.set(1, 3, WX[3]); });
/** frost crystals burst (16 x 16), 3 frames */
export const frostTex = (frame: number) => spriteTex(`frostburst|${frame % 3}`, 16, 16, (p) => {
  const f = frame % 3, r = 2 + f * 2;
  for (let a = 0; a < 6; a++) { const an = (a * Math.PI) / 3; for (let k = 0; k <= r; k++) p.set(8 + Math.cos(an) * k, 8 + Math.sin(an) * k, k === r ? SN[4] : SN[3]); }
  p.set(8, 8, SN[4]);
});
