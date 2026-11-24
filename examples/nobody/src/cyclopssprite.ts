// The Cyclops (Polyphemus and his neighbours), our own pixel sprite for "Nobody". Same PX_M as every character
// (0.045 m per pixel): the giant stands ~112 px = ~5 m, three times a man. Cell 96 x 128, soles on row 125, the
// billboard stands on its soles like a person. Tells at 5-20 screen px per px: ONE big eye in the middle of the
// forehead under a heavy brow ridge, a shaggy mane and beard, a fleece kilt and a hide strap over one shoulder,
// huge hands. Views: front, three (features shifted toward screen right), side (faces +x, mirror for -x), back.
// Poses: walk (8 frames, side scissor / front lift), arms (down, out, up, cover = both hands over the eye, drink = a
// bowl at the mouth, forward / push = hands ahead, shrug = palms up, feel = one hand out low, point), sit (on a
// rock: hips at ~0.95 m), lean (upper body forward / down in 3 px steps), eye (open, drunk, closed, up), mouth
// (shut, grin, roar, talk, snore). Blinding is never drawn: after it the eye is simply closed. No red anywhere.
import { PixelPen, spriteTex, hash } from "./sprite";
import { RAMPS, RampName } from "./palette";

export const CY_W = 96, CY_H = 128;
export type CyArms = "down" | "out" | "up" | "cover" | "drink" | "forward" | "push" | "shrug" | "feel" | "point";
export type CyPose = {
  facing: "front" | "three" | "side" | "back"; mirror?: boolean; frame: number; arms?: CyArms; sit?: boolean;
  lean?: number; eye?: "open" | "closed" | "drunk" | "up"; mouth?: "shut" | "grin" | "roar" | "talk" | "snore"; breath?: number; v?: number;
};
const VARS: { skin: RampName; hair: RampName; hide: RampName; strap: RampName }[] = [
  { skin: "skin2", hair: "hairBr", hide: "cream", strap: "deer" },      // Polyphemus
  { skin: "bark", hair: "grey", hide: "deer", strap: "peat" },          // a grey-maned neighbour
  { skin: "skin", hair: "hairBk", hide: "peat", strap: "deer" },        // a black-maned neighbour
];
const C = 48, SOLE = 125;

export const drawCyclops = (p: PixelPen, P: CyPose) => {
  const V = VARS[P.v ?? 0], S = RAMPS[V.skin], Hh = RAMPS[V.hair], Hd = RAMPS[V.hide], St = RAMPS[V.strap], K = RAMPS.ink, W = RAMPS.white, Dw = RAMPS.dwood;
  const side = P.facing === "side", back = P.facing === "back", three = P.facing === "three";
  const walk = P.frame >= 0 && !P.sit, n = 8, f = walk ? ((P.frame % n) + n) % n : 0, ph = (2 * Math.PI * f) / n, cs = Math.cos(ph), sn = Math.sin(ph);
  const bob = walk && Math.abs(cs) < 0.5 ? -1 : 0, lean = Math.round(P.lean ?? 0);
  const oy = (P.sit ? 18 : 0) + bob + (P.breath ? 1 : 0) + lean * 3, ox = side ? lean * 3 : 0;
  const arms = P.arms ?? "down";
  // a capsule limb with a lit edge on its left (the sun side of the sheet)
  const cap = (x0: number, y0: number, x1: number, y1: number, r: number, c: string, lit?: string, dark?: string) => {
    const L = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= L; i++) { const x = x0 + ((x1 - x0) * i) / L, y = y0 + ((y1 - y0) * i) / L; p.ell(x, y, r, r, c); }
    if (lit) for (let i = 0; i <= L; i++) { const x = x0 + ((x1 - x0) * i) / L, y = y0 + ((y1 - y0) * i) / L; p.set(Math.round(x - r + 1), Math.round(y), lit); }
    if (dark) for (let i = 0; i <= L; i++) { const x = x0 + ((x1 - x0) * i) / L, y = y0 + ((y1 - y0) * i) / L; p.set(Math.round(x + r - 1), Math.round(y), dark); }
  };
  const hand = (x: number, y: number, c = S[3]) => { p.ell(x, y, 4.5, 4, c); p.set(Math.round(x) - 2, Math.round(y) + 3, S[1]); p.set(Math.round(x) + 1, Math.round(y) + 3, S[1]); };
  const fleece = (x0: number, y0: number, w: number, h: number, hem = true) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const n0 = hash(Math.floor(x / 2) * 0.73 + 11, Math.floor(y / 2) * 1.31);
      p.set(x, y, n0 < 0.18 ? Hd[1] : n0 < 0.62 ? Hd[2] : Hd[3]);
    }
    if (hem) for (let x = x0; x < x0 + w; x++) { const d = Math.floor(hash(x * 0.37, 5) * 4); for (let k = 0; k < d; k++) p.set(x, y0 + h + k, k === d - 1 ? Hd[1] : Hd[2]); }
  };

  // ---------------- legs (and the seat)
  if (P.sit) {
    if (side) {
      cap(C - 2, 106, C + 20, 106, 6, S[2], S[3], S[1]);                                 // thigh forward
      cap(C + 22, 108, C + 22, 120, 5.5, S[2], S[3], S[1]);                              // shin down
      p.rect(C + 18, 119, 14, 6, Dw[3]); p.rect(C + 18, 119, 14, 1, Dw[4]); p.rect(C + 18, 122, 14, 1, Dw[1]);
      fleece(C - 12, 92, 30, 14);
    } else {
      for (const s of [-1, 1]) {
        const x = C + s * 11;
        p.ell(x, 108, 7.5, 5, s < 0 ? S[3] : S[2]);                                      // knees toward the lens
        cap(x, 111, x, 119, 5.5, S[2], S[3], S[1]);
        p.rect(x - 7, 119, 14, 6, Dw[3]); p.rect(x - 7, 119, 14, 1, Dw[4]);
      }
      fleece(C - 20, 90, 40, 14);
    }
  } else if (side) {
    const SW = 9, LIFT = 3, legs: [number, number, boolean][] = [[-Math.round(SW * cs), walk ? Math.max(0, Math.round(LIFT * sn)) : 0, false], [Math.round(SW * cs), walk ? Math.max(0, Math.round(-LIFT * sn)) : 0, true]];
    for (const [dx, lift, near] of legs) {
      cap(C, 92, C + dx, 116 - lift, 5.5, near ? S[2] : S[1], near ? S[3] : S[2], near ? S[1] : S[0]);
      p.rect(C + dx - 6, 119 - lift, 15, 6, near ? Dw[3] : Dw[2]); p.rect(C + dx - 6, 119 - lift, 15, 1, near ? Dw[4] : Dw[3]);
    }
    fleece(C - 13, 74 + bob, 28, 20);
  } else {
    for (const s of [-1, 1]) {
      const lift = walk ? Math.max(0, Math.round(3 * (s < 0 ? sn : -sn))) : 0, x = C + s * 11;
      cap(x, 92, x, 115 - lift, 6, s < 0 ? S[2] : S[1], s < 0 ? S[3] : S[2], S[0]);
      p.set(x, 104 - lift, S[1]);
      p.rect(x - 7, 119 - lift, 14, 6, Dw[3]); p.rect(x - 7, 119 - lift, 14, 1, Dw[4]); p.rect(x - 7, 121 - lift, 14, 1, Dw[2]);
    }
    fleece(C - 20, 72 + bob, 40, 22);
  }

  // ---------------- far arm (side view) goes behind the torso
  const sy = 45 + oy, shX = side ? C - 1 + ox : 0;                                      // shoulder row
  const sideArm = (near: boolean) => {
    const r = 4.5, c = near ? S[2] : S[1], l = near ? S[3] : S[2], d = near ? S[1] : S[0];
    const swing = walk ? Math.round((near ? -6 : 6) * cs) : 0, x0 = shX + (near ? 1 : -2), y0 = sy;
    let hx = x0 + 2 + swing, hy = 84 + oy - lean * 2;
    if (!near && (arms === "drink" || arms === "cover")) { hx = x0 + 10; hy = 30 + oy; }
    else if (!near && (arms === "push" || arms === "forward")) { hx = x0 + 30; hy = sy + 12; }
    else if (!near && arms === "up") { hx = x0 + 8; hy = 6 + oy; }
    else if (!near && arms === "shrug") { hx = x0 + 16; hy = 70 + oy; }
    else if (!near && arms === "feel") { hx = x0 + 6; hy = 92 + oy - 18; }
    else if (near) {
      if (arms === "drink") { hx = x0 + 15; hy = 34 + oy; }
      else if (arms === "cover") { hx = x0 + 15; hy = 25 + oy; }
      else if (arms === "push" || arms === "forward") { hx = x0 + 32; hy = sy + 8; }
      else if (arms === "up") { hx = x0 + 10; hy = 4 + oy; }
      else if (arms === "point") { hx = x0 + 28; hy = 10 + oy; }
      else if (arms === "shrug") { hx = x0 + 22; hy = 66 + oy; }
      else if (arms === "feel") { hx = x0 + 34; hy = 100; }
      else if (arms === "out") { hx = x0 + 18; hy = 76 + oy; }
    }
    const ex = (x0 + hx) / 2 + (near ? -3 : -2), ey = (y0 + hy) / 2 + 3;
    cap(x0, y0, ex, ey, r, c, l, d); cap(ex, ey, hx, hy, r - 0.5, c, l, d);
    hand(hx + 1, hy + 2, near ? S[3] : S[2]);
    if (near && arms === "drink") { p.ell(hx + 4, hy - 1, 7, 4, Dw[3]); p.hline(hx - 3, hx + 11, hy - 4, Dw[4]); p.ell(hx + 4, hy - 4, 6, 1, RAMPS.purple[1]); }
  };
  if (side) sideArm(false);

  // ---------------- torso
  if (side) {
    p.ell(C - 4 + ox, 50 + oy, 11, 10, S[1]);                                             // the hunched back
    for (let y = 40 + oy; y < 76 + oy - lean * 3; y++) p.rect(C - 11 + ox + Math.round((y - 40 - oy) * 0.08), y, 21, 1, S[2]);
    p.ell(C + 6 + ox, 62 + oy, 11, 13, S[2]); p.ell(C + 9 + ox, 64 + oy, 7, 9, S[3]);  // the belly
    for (let y = 44 + oy; y < 72 + oy; y++) p.set(C - 12 + ox + Math.round((y - 40 - oy) * 0.1), y, S[1]);
    for (let y = 44 + oy; y < 70 + oy; y += 3) p.set(C + 12 + ox, y + 1, S[1]);
    p.rect(C - 3 + ox, 40 + oy, 6, 36 - lean * 3, St[2]); p.rect(C - 3 + ox, 40 + oy, 1, 36 - lean * 3, St[3]);   // the strap
  } else {
    p.ell(C, 46 + oy, 25, 7, back ? S[1] : S[2]);                                          // shoulders
    p.ell(C, 60 + oy, 22, 17, back ? S[1] : S[2]);                                         // chest + belly
    if (!back) {
      p.ell(C - 7, 54 + oy, 9, 6, S[3]); p.ell(C + 7, 54 + oy, 8, 6, S[2]);               // chest
      p.ell(C - 2, 68 + oy, 13, 8, S[3]); p.hline(C - 8, C + 8, 76 + oy, S[1]);          // belly + its fold
      for (let k = 0; k < 18; k++) { const x = C - 10 + Math.floor(hash(k, 3) * 20), y = 50 + oy + Math.floor(hash(k, 4) * 12); p.set(x, y, S[1]); }   // chest hair
      for (let y = 42 + oy; y < 74 + oy; y++) p.set(C + 21 - Math.round(Math.abs(y - 58 - oy) * 0.18), y, S[1]);
    } else { p.ell(C, 54 + oy, 18, 10, S[2]); p.line(C, 44 + oy, C, 72 + oy, S[0]); }
    for (let y = 40 + oy; y < 76 + oy; y++) {                                              // the hide strap: left shoulder to right hip
      const x = Math.round(C - 18 + ((y - 40 - oy) * 34) / 36) * (back ? -1 : 1) + (back ? 2 * C : 0);
      p.rect(x - 3, y, 7, 1, St[2]); p.set(x - 3, y, St[3]); p.set(x + 3, y, St[1]);
    }
  }

  // ---------------- arms (front / back views) + the near arm (side)
  if (side) sideArm(true);
  else {
    for (const s of [-1, 1]) {
      const x0 = C + s * 24, y0 = sy + 1, near = s < 0, c = back ? S[1] : near ? S[2] : S[2], l = S[3], d = S[1];
      let ex = x0 + s * 6, ey = y0 + 18, hx = x0 + s * 5, hy = 84 + oy;
      const swing = walk ? Math.round((s < 0 ? 2 : -2) * cs) : 0; hy += swing;
      switch (arms) {
        case "out": ex = x0 + s * 12; ey = y0 + 10; hx = x0 + s * 20; hy = y0 + 22; break;
        case "shrug": ex = x0 + s * 8; ey = y0 + 20; hx = x0 + s * 18; hy = y0 + 12; break;
        case "up": ex = x0 + s * 6; ey = y0 - 16; hx = x0 + s * 4; hy = Math.max(6, 8 + oy); break;
        case "cover": ex = x0 + s * 4; ey = y0 + 16; hx = C + s * 6; hy = 24 + oy; break;
        case "drink": ex = x0 + s * 4; ey = y0 + 14; hx = C + s * 9; hy = 34 + oy; break;
        case "forward": case "push": ex = x0 + s * 2; ey = y0 + 12; hx = C + s * 16; hy = y0 + 14; break;
        case "feel": if (s > 0) { ex = x0 + 10; ey = y0 + 20; hx = x0 + 18; hy = 100; } else { hx = C - 12; hy = 104; ex = x0 - 2; ey = y0 + 18; } break;
        case "point": if (s > 0) { ex = x0 + 8; ey = y0 - 14; hx = x0 + 14; hy = Math.max(6, 8 + oy); } break;
      }
      cap(x0, y0, ex, ey, 5, c, back ? undefined : l, d); cap(ex, ey, hx, hy, 4.5, c, back ? undefined : l, d);
      if (!(back && (arms === "cover" || arms === "drink"))) hand(hx, hy + 2, back ? S[2] : s < 0 ? S[3] : S[2]);
    }
  }

  // ---------------- head
  const hy0 = 26 + oy, hx0 = C + ox + (side ? 2 : 0), fx = side ? 9 : three ? 4 : 0;   // face features shift
  p.ell(hx0, hy0, side ? 12 : 13, 15, S[2]);
  if (!side && !back) { p.ell(hx0 - 4 + fx * 0.5, hy0 - 3, 7, 8, S[3]); p.rect(hx0 - 11, hy0 + 6, 22, 7, S[2]); }
  if (side) { p.ell(hx0 + 4, hy0 - 2, 7, 9, S[3]); p.rect(hx0 + 8, hy0 - 9, 4, 3, S[2]); }   // brow overhang
  // hair (mane): top + sides; the back view is all hair
  for (let y = hy0 - 18; y < hy0 + (back ? 14 : 10); y++) for (let x = hx0 - 17; x <= hx0 + 17; x++) {
    const dx = (x - hx0) / 17, dy = (y - hy0 + 4) / 15, d = dx * dx + dy * dy;
    if (d > 1 + (hash(x * 0.31, Math.floor(y / 2)) - 0.5) * 0.25) continue;
    const top = y < hy0 - 9 + Math.abs(x - hx0 - fx) * 0.12, sideHair = side ? x < hx0 + 2 : Math.abs(x - hx0 - fx * 0.5) > 11;
    if (!(back || top || sideHair)) continue;
    const n0 = hash(Math.floor(x / 2) * 0.57, Math.floor(y / 3) * 1.7);
    p.set(x, y, n0 < 0.3 ? Hh[1] : n0 < 0.85 ? Hh[2] : Hh[Math.min(3, Hh.length - 1)]);
  }
  if (!back) {
    const ex = hx0 + fx, ey = hy0 - 3;
    p.hline(ex - (side ? 2 : 8), ex + (side ? 4 : 8), ey - 5, S[1]); p.hline(ex - (side ? 1 : 7), ex + (side ? 4 : 7), ey - 4, S[1]);   // brow ridge
    const eye = P.eye ?? "open", rx = side ? 2.5 : 5, ry = 3.5;
    if (eye === "closed") { p.hline(ex - rx, ex + rx, ey + 1, S[0]); p.set(ex - rx - 1, ey, S[0]); p.set(ex + rx + 1, ey, S[0]); p.hline(ex - rx + 1, ex + rx - 1, ey + 2, S[1]); }
    else {
      p.ell(ex, ey, rx, ry, W[3]); p.hline(ex - rx + 1, ex + rx - 1, ey + 3, W[1]);
      const gy = eye === "up" ? -2 : 0, gx = side ? 1.5 : three ? 1 : 0;
      p.ell(ex + gx, ey + gy, side ? 1.5 : 2.4, 2.4, RAMPS.ochre[1]); p.rect(Math.round(ex + gx) - 1, Math.round(ey + gy) - 1, 2, 2, K[0]); p.set(Math.round(ex + gx) - 2, Math.round(ey + gy) - 2, W[3]);
      p.hline(ex - rx, ex + rx, ey - 4, K[1]);
      if (eye === "drunk") for (let y = ey - 3; y <= ey; y++) for (let x = Math.floor(ex - rx); x <= Math.ceil(ex + rx); x++) if (p.get(x, y) && p.get(x, y) !== S[1]) p.set(x, y, y === ey ? S[1] : S[2]);
    }
    // nose
    const nx = side ? hx0 + 12 : ex;
    if (side) { p.rect(nx, hy0 + 1, 3, 5, S[3]); p.set(nx + 2, hy0 + 5, S[1]); }
    else { p.rect(nx - 2, hy0 + 2, 4, 5, S[3]); p.set(nx - 2, hy0 + 6, S[1]); p.set(nx + 1, hy0 + 6, S[1]); p.set(nx + 2, hy0 + 3, S[1]); }
    // beard (dark mass from the cheeks over the chin onto the chest), then the mouth cut into it
    for (let y = hy0 + 4; y < hy0 + 26; y++) {
      const w = y < hy0 + 9 ? 12 : Math.max(2, 12 - Math.floor((y - hy0 - 9) * 0.55));
      for (let x = (side ? hx0 + 1 : ex - w); x <= ex + (side ? 4 : w); x++) {
        if (!side && y < hy0 + 8 && Math.abs(x - ex) < 6) continue;
        const n0 = hash(Math.floor(x / 2) * 0.43 + 5, Math.floor(y / 2) * 0.9);
        p.set(x, y, n0 < 0.35 ? Hh[1] : Hh[2]);
      }
    }
    const my = hy0 + 9, mx = side ? hx0 + 9 : ex;
    switch (P.mouth ?? "shut") {
      case "grin": p.hline(mx - (side ? 1 : 5), mx + (side ? 3 : 5), my, K[0]); p.hline(mx - (side ? 0 : 4), mx + (side ? 2 : 4), my + 1, W[2]); p.set(mx + (side ? 3 : 5), my - 1, K[0]); if (!side) p.set(mx - 5, my - 1, K[0]); break;
      case "roar": p.rect(mx - (side ? 1 : 5), my - 1, side ? 5 : 10, 7, K[0]); p.hline(mx - (side ? 1 : 4), mx + (side ? 2 : 3), my - 1, W[2]); p.hline(mx - (side ? 0 : 3), mx + (side ? 2 : 2), my + 5, W[1]); break;
      case "talk": p.rect(mx - (side ? 0 : 3), my, side ? 3 : 6, 3, K[0]); break;
      case "snore": p.ell(mx, my + 1, side ? 1.5 : 2.5, 1.5, K[0]); break;
      default: p.hline(mx - (side ? 0 : 4), mx + (side ? 3 : 4), my, S[0]);
    }
  }
  // cover: the hands are drawn over the face (front / three)
  if (arms === "cover" && !side && !back) { hand(C - 5 + fx, 22 + oy, S[3]); hand(C + 5 + fx, 25 + oy, S[2]); }
  if (arms === "drink" && !side && !back) { p.ell(C + fx, 32 + oy, 11, 5, Dw[3]); p.hline(C + fx - 11, C + fx + 11, 28 + oy, Dw[4]); p.ell(C + fx, 29 + oy, 9, 1.2, RAMPS.purple[1]); }
};

export const cyclopsFrame = (P: CyPose) =>
  spriteTex(`cy|${P.v ?? 0}|${P.facing}|${P.frame}|${P.arms ?? "down"}|${P.sit ? 1 : 0}|${P.lean ?? 0}|${P.eye ?? "open"}|${P.mouth ?? "shut"}|${P.breath ? 1 : 0}|${P.mirror ? 1 : 0}`, CY_W, CY_H, (p) => {
    drawCyclops(p, P);
    p.outline("ink");
    if (P.mirror) p.flipX();
  });
