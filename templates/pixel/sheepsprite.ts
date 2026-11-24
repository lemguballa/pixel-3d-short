// Sheep and the big ram of Polyphemus's flock, our own pixel sprite for "Nobody". Same PX_M (0.045 m per pixel):
// a big fat-tailed island sheep ~1.0 m at the back, ~1.2 m long; the ram ~1.1 m with curled horns. Cell 48 x 32,
// soles on row 30 (stand the billboard on its soles). Tells: a cloud of curly fleece (dithered cream), a dark narrow
// face, thin dark legs, the ram's spiral horns. Views: side (faces +x, mirror for -x), front, back; 8-frame walk
// (diagonal leg pairs). `under`: a man clinging under the belly (Odyssey 9.425-463): side = lying flat under the
// fleece, hands up in the wool, his legs hooked behind; front = his head and hands between the front legs.
import { PixelPen, spriteTex, hash } from "./sprite";
import { RAMPS } from "./palette";

export const SHEEP_W = 48, SHEEP_H = 32;
export type SheepPose = { facing: "side" | "front" | "back"; mirror?: boolean; frame: number; ram?: boolean; dark?: boolean; under?: boolean; head?: number };

export const drawSheep = (p: PixelPen, P: SheepPose) => {
  const ram = !!P.ram, Wl = P.dark ? RAMPS.deer : RAMPS.cream, F = RAMPS.peat, K = RAMPS.ink, Sk = RAMPS.skin, Tn = RAMPS.khaki, Hn = RAMPS.ochre;
  const walk = P.frame >= 0, ph = walk ? (2 * Math.PI * (((P.frame % 8) + 8) % 8)) / 8 : 0, cs = Math.cos(ph), sn = Math.sin(ph);
  const bob = walk && Math.abs(cs) < 0.5 ? -1 : 0, G = 30;
  const rx = ram ? 15 : 13, ry = ram ? 8 : 7, cy = G - 9 - ry + 1 + bob;                // body centre
  const wool = (x0: number, y0: number, a: number, b: number) => {
    for (let y = Math.floor(y0 - b); y <= Math.ceil(y0 + b); y++) for (let x = Math.floor(x0 - a); x <= Math.ceil(x0 + a); x++) {
      const u = (x - x0) / a, v = (y - y0) / b, d = u * u + v * v, n = hash(Math.floor(x / 2) * 0.71 + (ram ? 3 : 0), Math.floor(y / 2) * 1.37);
      if (d > 1 + (n - 0.5) * 0.22) continue;
      const lit = v < -0.3 || u < -0.6;
      p.set(x, y, n < 0.2 ? Wl[2] : lit ? (n < 0.6 ? Wl[4] : Wl[3]) : v > 0.55 ? Wl[2] : n < 0.7 ? Wl[3] : Wl[4]);
    }
  };
  const leg = (x: number, top: number, lift: number, dx: number, near: boolean) => {
    p.line(x, top, x + dx, G - 1 - lift, near ? F[2] : F[1]); p.line(x + 1, top, x + 1 + dx, G - 1 - lift, near ? F[2] : F[1]);
    p.rect(x + dx, G - lift, 2, 1, K[1]);
  };
  const manSide = () => {                                                              // lying flat, face up, under the belly
    const y = cy + ry - 1;
    p.rect(13, y + 1, 16, 4, Tn[2]); p.rect(13, y + 1, 16, 1, Tn[3]);                  // tunic
    p.rect(6, y + 2, 8, 3, Sk[2]); p.rect(6, y + 2, 8, 1, Sk[3]);                     // legs, hooked behind
    p.ell(31, y + 2, 2.6, 2.4, Sk[3]); p.rect(30, y, 3, 2, RAMPS.hairBk[2]);            // head (hair up in the wool)
    p.rect(26, y - 1, 2, 3, Sk[3]); p.rect(20, y - 1, 2, 3, Sk[3]);                     // hands gripping the fleece
  };
  if (P.facing === "side") {
    const s = walk ? Math.round(3 * cs) : 0, la = walk ? Math.max(0, Math.round(2 * sn)) : 0, lb = walk ? Math.max(0, Math.round(-2 * sn)) : 0;
    const bx = 22, top = cy + ry - 2;
    leg(bx - rx + 4, top, la, -s, false); leg(bx + rx - 5, top, lb, s, false);          // far legs
    if (P.under) manSide();
    wool(bx, cy, rx, ry); wool(bx - rx + 2, cy - 1, 3, 4);                               // body + the fat rump
    const hy = cy - 2 + (P.head ?? 0) * 3;                                               // head: down = grazing / sniffing
    p.ell(bx + rx + 2, hy, 3.5, 3, F[1]); p.ell(bx + rx + 3, hy + 1, 3, 2.5, F[2]); p.set(bx + rx + 5, hy + 2, K[0]);
    p.set(bx + rx + 3, hy - 1, K[0]); p.rect(bx + rx - 1, hy - 3, 3, 2, Wl[3]);         // eye, a wool cap
    p.rect(bx + rx - 2, hy, 2, 1, F[1]);                                                // ear
    if (ram) { p.ell(bx + rx, hy - 1, 3.2, 3.2, Hn[2]); p.ell(bx + rx, hy - 1, 1.6, 1.6, Hn[1]); p.set(bx + rx - 1, hy - 3, Hn[3]); p.set(bx + rx + 1, hy + 2, Hn[3]); }
    leg(bx - rx + 6, top, lb, s, true); leg(bx + rx - 3, top, la, -s, true);            // near legs
  } else {
    const front = P.facing === "front", bx = 24, top = cy + ry - 2, s = walk ? Math.round(1.5 * sn) : 0;
    for (const x of [bx - 5, bx + 3]) leg(x, top, Math.max(0, x < bx ? s : -s), 0, true);
    if (P.under && front) { p.ell(bx, G - 7, 2.5, 2.4, Sk[3]); p.rect(bx - 2, G - 10, 1, 3, Sk[3]); p.rect(bx + 1, G - 10, 1, 3, Sk[3]); }
    if (P.under && !front) { p.rect(bx - 3, G - 8, 2, 4, Sk[2]); p.rect(bx + 1, G - 8, 2, 4, Sk[2]); }
    wool(bx, cy, rx - 4, ry);
    if (front) {
      const hy = cy + 1 + (P.head ?? 0) * 2;
      p.ell(bx - 0.5, hy, 3, 4, F[1]); p.rect(bx - 2, hy - 1, 3, 4, F[2]); p.set(bx - 2, hy - 1, K[0]); p.set(bx + 1, hy - 1, K[0]);
      p.rect(bx - 6, hy - 2, 3, 1, F[1]); p.rect(bx + 3, hy - 2, 3, 1, F[1]); p.rect(bx - 2, hy - 5, 3, 2, Wl[3]);
      if (ram) for (const sg of [-1, 1]) { p.ell(bx + sg * 5, hy - 1, 2.6, 3, Hn[2]); p.set(bx + sg * 5, hy - 1, Hn[1]); }
    } else { p.rect(bx - 1, cy - 2, 2, 3, Wl[2]); p.set(bx, cy + 2, Wl[1]); }
  }
};

export const sheepFrame = (P: SheepPose) =>
  spriteTex(`sheep|${P.facing}|${P.frame}|${P.ram ? 1 : 0}|${P.dark ? 1 : 0}|${P.under ? 1 : 0}|${P.head ?? 0}|${P.mirror ? 1 : 0}`, SHEEP_W, SHEEP_H, (p) => {
    drawSheep(p, P);
    p.outline("ink");
    if (P.mirror) p.flipX();
  });
