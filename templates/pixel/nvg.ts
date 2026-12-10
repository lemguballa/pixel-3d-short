// Night-vision look (first used by "Neptune Spear", 2026-12-04): a green phosphor grade as a postprocessing Effect.
// Put it after the tone map and before the grade (or last). amount 0 = bypass, 1 = full NV. It works on display-referred
// values: luminance -> gain + a gentle lift of the darks (image intensifiers see starlight) -> a green ramp with pale
// highlights; a soft round vignette (the tube's field of view, kept wide: a vertical frame cannot carry a binocular mask).
// No grain: grain bloats the file and turns to mush on upload (SKILL.md). Every parameter is resolution independent.
import { Effect, BlendFunction } from "postprocessing";
import { Uniform } from "three";

const frag = /* glsl */ `
uniform float nvAmount;
uniform float nvGain;
uniform float nvLift;
uniform float nvVig;
vec3 nvEnc(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 nvDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 s = nvEnc(inputColor.rgb);
  float y = dot(s, vec3(0.25, 0.6, 0.15));
  y = clamp(nvLift + y * nvGain, 0.0, 1.0);
  y = pow(y, 0.85);
  vec3 g = mix(vec3(0.02, 0.07, 0.03), vec3(0.38, 0.95, 0.42), smoothstep(0.0, 0.75, y));
  g = mix(g, vec3(0.86, 1.0, 0.84), smoothstep(0.72, 1.0, y));
  vec2 p = (uv - 0.5) * vec2(1.0, 1.778);
  float r = length(p) / 0.95;
  g *= 1.0 - nvVig * smoothstep(0.55, 1.05, r);
  vec3 o = mix(s, g, nvAmount);
  outputColor = vec4(nvDec(o), inputColor.a);
}`;

export class NightVisionEffect extends Effect {
  constructor(o: { amount?: number; gain?: number; lift?: number; vig?: number } = {}) {
    super("NightVisionEffect", frag, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform>([
        ["nvAmount", new Uniform(o.amount ?? 0)], ["nvGain", new Uniform(o.gain ?? 1.6)],
        ["nvLift", new Uniform(o.lift ?? 0.05)], ["nvVig", new Uniform(o.vig ?? 0.55)],
      ]),
    });
  }
  set amount(v: number) { this.uniforms.get("nvAmount")!.value = v; }
  get amount() { return this.uniforms.get("nvAmount")!.value; }
  set gain(v: number) { this.uniforms.get("nvGain")!.value = v; }
  set lift(v: number) { this.uniforms.get("nvLift")!.value = v; }
}
