// Pixel-art world textures: 32 x 32 tiles drawn from the palette, nearest-filtered, no mipmaps. This file plays the
// role paint.ts plays in the cartoon engine. TEXEL DENSITY MATCHES THE SPRITES: one texel = PX_M metres, so a tile is
// TILE_M = 1.44 m and a wall pixel is the same size on screen as a character pixel standing next to it. Use tiled()
// to set the repeat from real metres, never by eye.
// Distant surfaces shimmer with nearest filtering and no mipmaps. That is the price of the look: keep big flat
// surfaces under ~60 m from the lens, or hide them in fog / lens blur (lens blur also hides the shimmer).
import * as THREE from "three";
import { RAMPS, Ramp } from "./palette";
import { PixelPen, spriteTex, PX_M, hash } from "./sprite";

export const TILE = 32;
export const TILE_M = TILE * PX_M;

/** clone with a repeat that keeps texel density: surface of wM x hM metres */
export const tiled = (t: THREE.Texture, wM: number, hM: number, tilesW = 1, tilesH = 1) => {
  const c = t.clone(); c.repeat.set(wM / (TILE_M * tilesW), hM / (TILE_M * tilesH)); c.needsUpdate = true; return c;
};
const tile = (key: string, draw: (p: PixelPen) => void, w = TILE, h = TILE) => spriteTex(`tile|${key}`, w, h, draw, true);

/** noise-scattered base: fill with c[1], sprinkle lighter and darker pixels */
const speckle = (p: PixelPen, R: Ramp, seed: number, base = 2, lo = 0.12, hi = 0.1) => {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const n = hash(seed + x * 0.37, y * 1.91);
    p.set(x, y, n < lo ? R[base - 1] : n > 1 - hi ? R[base + 1] : R[base]);
  }
};

export const grassTile = () => tile("grass", (p) => {
  const G = RAMPS.grass;
  speckle(p, G, 3, 2, 0.1, 0.08);
  for (let k = 0; k < 14; k++) { // blade tufts: a lit tip over a dark root
    const x = Math.floor(hash(7, k) * 32), y = Math.floor(hash(8, k) * 32);
    p.set(x, y, G[3]); p.set(x, (y + 1) & 31, G[1]); p.set((x + 1) & 31, (y + 1) & 31, G[3]);
  }
  for (let k = 0; k < 3; k++) { const x = Math.floor(hash(9, k) * 32), y = Math.floor(hash(10, k) * 32); p.set(x, y, RAMPS.white[3]); p.set(x, (y + 1) & 31, RAMPS.ochre[3]); }
});
export const dirtTile = () => tile("dirt", (p) => {
  speckle(p, RAMPS.sand, 11, 1, 0.12, 0.14);
  for (let k = 0; k < 6; k++) { const x = Math.floor(hash(12, k) * 31), y = Math.floor(hash(13, k) * 31); p.rect(x, y, 2, 1, RAMPS.stone[2]); }
});
export const cobbleTile = () => tile("cobble", (p) => {
  const S = RAMPS.stone;
  p.rect(0, 0, 32, 32, S[1]); // mortar
  for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
    const x0 = i * 8 + (row % 2) * 4, y0 = row * 8;
    for (let y = 1; y < 7; y++) for (let x = 1; x < 7; x++) {
      const corner = (x === 1 || x === 6) && (y === 1 || y === 6);
      if (corner) continue;
      const c = y <= 2 || x <= 2 ? S[3] : y >= 5 || x >= 5 ? S[2] : hash(row * 4 + i, 3) < 0.5 ? S[3] : S[2];
      p.set((x0 + x) & 31, y0 + y, c);
    }
    p.set((x0 + 2) & 31, y0 + 2, S[4]);
  }
});
export const brickTile = () => tile("brick", (p) => {
  const R = RAMPS.brick;
  p.rect(0, 0, 32, 32, R[1]);
  for (let row = 0; row < 8; row++) for (let i = 0; i < 4; i++) {
    const x0 = i * 8 + (row % 2) * 4, y0 = row * 4, c = hash(row, i) < 0.25 ? R[3] : R[2];
    for (let x = 0; x < 7; x++) for (let y = 0; y < 3; y++) p.set((x0 + x) & 31, y0 + y, y === 0 ? R[3] : c);
  }
});
export const plasterTile = (ramp: keyof typeof RAMPS = "white") => tile(`plaster|${ramp}`, (p) => {
  const W = RAMPS[ramp];
  speckle(p, W, 21, Math.min(2, W.length - 2), 0.05, 0.05);
  for (let k = 0; k < 3; k++) { const x = Math.floor(hash(22, k) * 28), y = Math.floor(hash(23, k) * 28); p.rect(x, y, 3, 2, W[1]); }
});
export const plankTile = () => tile("planks", (p) => {
  const W = RAMPS.wood;
  for (let i = 0; i < 4; i++) {
    const base = hash(31, i) < 0.5 ? W[2] : W[3];
    p.rect(i * 8, 0, 8, 32, base); p.rect(i * 8, 0, 1, 32, W[0]); p.rect(i * 8 + 1, 0, 1, 32, W[3]);
    const cut = Math.floor(hash(32, i) * 32); p.rect(i * 8, cut, 8, 1, W[0]);
    p.set(i * 8 + 4, (cut + 3) & 31, W[1]); p.set(i * 8 + 4, (cut + 29) & 31, W[1]); // nail heads
  }
});
export const roofTile = (ramp: "roof" | "slate" = "roof") => tile(`roof|${ramp}`, (p) => {
  const R = RAMPS[ramp];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
    const x0 = i * 8 + (row % 2) * 4, y0 = row * 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const edge = y === 7, rim = x === 0, shine = y === 0 || (y < 3 && x === 1);
      p.set((x0 + x) & 31, y0 + y, edge ? R[0] : rim ? R[1] : shine ? R[3] : R[2]);
    }
  }
});
export const stoneTile = () => tile("stone", (p) => {
  const S = RAMPS.stone;
  p.rect(0, 0, 32, 32, S[1]);
  const blocks: [number, number, number, number][] = [[0, 0, 15, 9], [16, 0, 16, 9], [0, 10, 9, 10], [10, 10, 14, 10], [25, 10, 7, 10], [0, 21, 13, 11], [14, 21, 18, 11]];
  blocks.forEach(([x, y, w, h], k) => {
    p.rect(x, y, w - 1, h - 1, hash(41, k) < 0.5 ? S[3] : S[2]);
    p.rect(x, y, w - 1, 1, S[4]); p.rect(x, y + h - 2, w - 1, 1, S[2]);
  });
});
/** water: two frames you alternate at ~4 fps for a pixel shimmer (world.ts: map = waterTile(stepFrame(t, 2, 4))) */
export const waterTile = (frame = 0) => tile(`water|${frame}`, (p) => {
  const W = RAMPS.water;
  p.rect(0, 0, 32, 32, W[2]);
  for (let k = 0; k < 9; k++) {
    const x = Math.floor(hash(51 + frame, k) * 32), y = Math.floor(hash(52 + frame, k) * 32), len = 3 + Math.floor(hash(53, k) * 4);
    for (let i = 0; i < len; i++) p.set((x + i) & 31, y, i === 0 || i === len - 1 ? W[3] : W[4]);
  }
  for (let k = 0; k < 2; k++) p.set(Math.floor(hash(54 + frame, k) * 32), Math.floor(hash(55 + frame, k) * 32), W[5]);
  for (let k = 0; k < 6; k++) p.rect(Math.floor(hash(56 + frame, k) * 30), Math.floor(hash(57 + frame, k) * 32), 3, 1, W[1]);
});

/** a whole house front as one texture: wall tiles + windows + door, wTiles x hTiles tiles (each TILE_M metres) */
export const facadeTex = (key: string, wTiles: number, hTiles: number, o: { wall: "brick" | "plaster" | "stone" | "planks"; plaster?: keyof typeof RAMPS; door?: boolean; shutter?: keyof typeof RAMPS; floors?: number }) =>
  spriteTex(`facade|${key}`, wTiles * TILE, hTiles * TILE, (p) => {
    const W = p.w, H = p.h;
    const base = o.wall === "brick" ? brickTile() : o.wall === "stone" ? stoneTile() : o.wall === "planks" ? plankTile() : plasterTile(o.plaster ?? "white");
    const src = (base.image as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, TILE, TILE).data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ((y % TILE) * TILE + (x % TILE)) * 4;
      p.set(x, y, "#" + ((1 << 24) | (src[i] << 16) | (src[i + 1] << 8) | src[i + 2]).toString(16).slice(1));
    }
    const Wd = RAMPS.wood, Sh = RAMPS[o.shutter ?? "blue"], Gl = RAMPS.water, K = RAMPS.ink;
    p.rect(0, H - 6, W, 6, RAMPS.stone[2]); p.rect(0, H - 6, W, 1, RAMPS.stone[3]); // plinth
    const floors = o.floors ?? Math.max(1, Math.floor(hTiles / 2));
    const floorH = (H - 6) / floors;
    const doorX = o.door ? Math.floor(W / 2) - 8 : -999;
    for (let fl = 0; fl < floors; fl++) {
      const y0 = Math.round(fl * floorH + floorH * 0.28), n = Math.max(1, Math.round(W / 40));
      for (let i = 0; i < n; i++) {
        const cx = Math.round(((i + 0.5) * W) / n);
        if (fl === floors - 1 && Math.abs(cx - (doorX + 8)) < 16) continue;
        p.rect(cx - 6, y0, 12, 16, K[1]);                                   // frame
        p.rect(cx - 5, y0 + 1, 10, 14, Gl[1]); p.rect(cx - 5, y0 + 1, 10, 4, Gl[3]); p.set(cx - 4, y0 + 2, Gl[5]);
        p.rect(cx - 5, y0 + 7, 10, 1, Wd[1]); p.rect(cx, y0 + 1, 1, 14, Wd[1]); // muntins
        p.rect(cx - 9, y0 + 1, 3, 14, Sh[2]); p.rect(cx + 6, y0 + 1, 3, 14, Sh[1]); // shutters
        p.rect(cx - 7, y0 + 16, 14, 2, RAMPS.stone[3]);                      // sill
      }
    }
    if (o.door) {
      p.rect(doorX - 1, H - 32, 18, 26, K[1]);
      p.rect(doorX, H - 31, 16, 25, Wd[2]); p.rect(doorX, H - 31, 16, 2, Wd[3]);
      for (let x = doorX + 3; x < doorX + 16; x += 4) p.rect(x, H - 29, 1, 22, Wd[1]);
      p.rect(doorX + 12, H - 19, 2, 2, RAMPS.ochre[3]);
    }
  });
