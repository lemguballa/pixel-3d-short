// Optional "full retro" pass: snaps the whole frame to big pixels (cell = px at 1080 on the frame's SHORT side) and/or
// snaps every colour to the palette with a 4x4 Bayer dither. Off by default: the default look is HD-2D (pixel sprites
// and pixel textures in a full-resolution 3D frame, smooth lens blur and bloom). Turn it on per project if the style
// bible asks for a fully pixelated frame. Put it LAST, after the grade.
// It transforms UVs, so it must run as its own EffectPass: use pixelatePass(camera), never the bare effect.
// Camera moves make a pixelated frame "crawl". If you use cell > 1, snap camera positions to the world pixel grid
// (snapCamera) and keep glides slow.
import { Effect, EffectPass } from "postprocessing";
import * as THREE from "three";
import { PALETTE_RGB } from "./palette";

const N = PALETTE_RGB.length;
const frag = /* glsl */ `
uniform float cell;        // px at 1080 short side; <= 1 = no pixelation
uniform float quant;       // 0 = off, 1 = snap to the palette
uniform float spread;      // dither spread in sRGB units (0.03-0.08)
uniform vec3 pal[${N}];

float cellPx() { return max(1.0, floor(cell * min(resolution.x, resolution.y) / 1080.0 + 0.5)); }

void mainUv(inout vec2 uv) {
  float c = cellPx();
  if (c <= 1.0) return;
  vec2 p = floor(uv * resolution / c) * c + floor(c * 0.5) + 0.5;
  uv = p / resolution;
}

float bayer(vec2 q) {
  ivec2 i = ivec2(mod(q, 4.0));
  int k = i.y * 4 + i.x;
  int B[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(B[k]) + 0.5) / 16.0 - 0.5;
}
vec3 enc(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 dec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  if (quant < 0.5) { outputColor = inputColor; return; }
  vec3 s = enc(inputColor.rgb) + bayer(floor(gl_FragCoord.xy / cellPx())) * spread;
  float best = 1e9; vec3 bc = s;
  for (int i = 0; i < ${N}; i++) {
    vec3 d = pal[i] - s;
    float e = dot(d * d, vec3(0.3, 0.59, 0.11));
    if (e < best) { best = e; bc = pal[i]; }
  }
  outputColor = vec4(dec(bc), inputColor.a);
}
`;

export class PixelateEffect extends Effect {
  constructor({ cell = 1, quant = false, spread = 0.05 } = {}) {
    super("PixelateEffect", frag, {
      uniforms: new Map<string, THREE.Uniform>([
        ["cell", new THREE.Uniform(cell)], ["quant", new THREE.Uniform(quant ? 1 : 0)], ["spread", new THREE.Uniform(spread)],
        ["pal", new THREE.Uniform(PALETTE_RGB.map(([r, g, b]) => new THREE.Vector3(r / 255, g / 255, b / 255)))],
      ]),
    });
  }
  set cell(v: number) { this.uniforms.get("cell")!.value = v; }
  set quant(v: boolean) { this.uniforms.get("quant")!.value = v ? 1 : 0; }
}

/** the effect wrapped in its own pass (it moves UVs, so it cannot share a pass with convolution effects) */
export const pixelatePass = (camera: THREE.Camera, opts: ConstructorParameters<typeof PixelateEffect>[0] = {}) => {
  const effect = new PixelateEffect(opts);
  return { effect, pass: new EffectPass(camera, effect) };
};

/** snap a camera position to the world pixel grid (metres per screen cell at the focus distance) to stop crawl */
export const snapCamera = (pos: THREE.Vector3, step: number) => pos.set(Math.round(pos.x / step) * step, Math.round(pos.y / step) * step, Math.round(pos.z / step) * step);
