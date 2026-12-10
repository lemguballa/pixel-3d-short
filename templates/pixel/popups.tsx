// Pixel-font pop-ups (first used by "Nobody", 2026-11-13, at the user's request): small fact TAGS and speech
// BUBBLES drawn on top of the 3D frame as crisp SVG pixels (our own 5 x 7 font, palette colours, 1 px ink frame).
// Rules: upper part of the frame (captions go in the lower-middle later), never over a face, one at a time, short
// (<= ~30 characters a line), on screen 1.5-3 s. They "pop" in whole-pixel steps (box grows in 3 steps), type on at
// ~1 character per frame, hold, and shrink out in 3 frames. A bubble has a stepped tail toward the speaker.
import React from "react";
import { RAMPS } from "./palette";

const G: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"], B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"], D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"], F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"], H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"], J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"], L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"], N: ["10001", "10001", "11001", "10101", "10011", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"], P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"], R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"], T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"], V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"], X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"], Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "10101", "11001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"], "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"], "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"], ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"], "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"], ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"], "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "·": ["00000", "00000", "00000", "00100", "00000", "00000", "00000"], '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};
export const GLYPHS = G;
export const textW = (s: string) => s.length * 6 - 1;   // in font pixels (5 + 1 gap)

export type PopSpec = {
  kind: "tag" | "bubble"; lines: string[]; a: number; b: number;
  /** box centre in output pixels (1080 x 1920 frame) */
  x: number; y: number;
  /** font pixel size in output px */
  px?: number;
  /** bubble tail: where it points (output px) */
  tail?: [number, number];
  /** tag accent colour bar */
  accent?: string;
  /** type-on speed in characters a frame (default: tag 1.4; bubble 2.4, the line is heard at the same time) */
  cps?: number;
};

const rect = (k: string, x: number, y: number, w: number, h: number, c: string, o = 1) => <rect key={k} x={x} y={y} width={w} height={h} fill={c} opacity={o} />;

/** draw the pop-ups active at frame f (scale = output height / 1920) */
export const PopUps: React.FC<{ f: number; pops: PopSpec[]; scale?: number }> = ({ f, pops, scale = 1 }) => {
  const els: React.ReactNode[] = [];
  pops.forEach((P, pi) => {
    if (f < P.a || f >= P.b) return;
    const px = (P.px ?? 5) * scale, k = f - P.a, out = P.b - f;
    const grow = Math.min(k + 1, out, 3) / 3;                          // 1/3, 2/3, 1: whole steps
    const chars = Math.max(0, (k - 3) * (P.cps ?? (P.kind === "bubble" ? 2.4 : 1.4))); // type-on
    const tw = Math.max(...P.lines.map(textW)), th = P.lines.length * 9 - 2;
    const pad = 4, bw = tw + 2 * pad, bh = th + 2 * pad;               // in font px
    const W = Math.round(bw * grow) * px, Hh = Math.max(3, Math.round(bh * grow)) * px;
    const cx = P.x * scale, cy = P.y * scale, x0 = Math.round(cx - W / 2), y0 = Math.round(cy - Hh / 2);
    const ink = RAMPS.ink[1], bubble = P.kind === "bubble";
    const fill = bubble ? RAMPS.white[3] : RAMPS.ink[1], text = bubble ? RAMPS.ink[1] : RAMPS.cream[4], edge = bubble ? ink : RAMPS.cream[3];
    const id = `p${pi}`;
    // box with clipped (stepped) corners and a 1 px frame
    els.push(rect(id + "o1", x0 + px, y0, W - 2 * px, Hh, edge), rect(id + "o2", x0, y0 + px, W, Hh - 2 * px, edge));
    els.push(rect(id + "i1", x0 + 2 * px, y0 + px, W - 4 * px, Hh - 2 * px, fill, bubble ? 1 : 0.88), rect(id + "i2", x0 + px, y0 + 2 * px, W - 2 * px, Hh - 4 * px, fill, bubble ? 1 : 0.88));
    if (!bubble && grow === 1) els.push(rect(id + "acc", x0 + 2 * px, y0 + 2 * px, px, Hh - 4 * px, P.accent ?? RAMPS.mustard[2]));
    if (bubble && P.tail && grow === 1) {                              // stepped tail from the box edge toward the speaker
      const [tx, ty] = [P.tail[0] * scale, P.tail[1] * scale], down = ty > cy, bx = Math.max(x0 + 4 * px, Math.min(x0 + W - 6 * px, tx));
      const ey = down ? y0 + Hh - px : y0, steps = 4;
      for (let s = 0; s < steps; s++) {
        const w = (steps - s) * px, yy = down ? ey + s * px : ey - (s + 1) * px + px, xx = Math.round(bx + ((tx - bx) * (s + 1)) / (steps + 1) - w / 2);
        els.push(rect(id + "t" + s, xx - px, yy, w + 2 * px, px, ink), rect(id + "tf" + s, xx, yy - (s === 0 ? px : 0), w, px * (s === 0 ? 2 : 1), fill));
      }
      els.push(rect(id + "te", Math.round(bx + ((tx - bx) * (steps + 1)) / (steps + 1)) - px, down ? ey + steps * px : ey - steps * px, px, px, ink));
    }
    if (grow < 1) return;
    let n = 0;
    P.lines.forEach((line, li) => {
      const lx = x0 + Math.round((W - textW(line) * px) / 2) + (bubble ? 0 : px), ly = y0 + (pad + li * 9) * px;
      [...line].forEach((ch, ci) => {
        if (n++ >= chars) return;
        const g = G[ch.toUpperCase()] ?? G[" "];
        g.forEach((row, r) => [...row].forEach((bit, c) => { if (bit === "1") els.push(rect(`${id}c${li}_${ci}_${r}_${c}`, lx + (ci * 6 + c) * px, ly + r * px, px, px, text)); }));
      });
    });
  });
  return <svg width={1080 * scale} height={1920 * scale} style={{ position: "absolute", left: 0, top: 0 }} shapeRendering="crispEdges">{els}</svg>;
};
