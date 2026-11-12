// Lighting for pixel sprites (replaces cardshade.ts for the pixel look). Pixel art already carries its own shading
// (light from the top-left, painted into the ramps), so the scene light must NOT add gradients across a sprite: that
// smears the pixel clusters. A sprite takes only
//   1. the light preset's tint (same CHAR uniforms the cartoon cards used, so LIGHTS presets still drive it), and
//   2. a flat step into shade when it stands in a cast shadow (uCharShade floor), per sprite pixel, never smoothed.
// Contract: LFB and CHAR come from shade.ts; world/scene code keeps CHAR in sync with LIGHTS every frame.
import * as THREE from "three";
import { LFB, CHAR, TONE, CLOUD_GLSL, WATER, WATER_GLSL } from "./shade";

const SPRITE = /* glsl */ `
vec3 tintK = mix( vec3( 1.0 ), uCharTint, 0.6 );
tintK /= pow( max( dot( tintK, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.2 ), 0.7 );
float inShade = step( sunVis, 0.5 );                       // hard step: a sprite pixel is either lit or shaded
inShade = max( inShade, step( 0.5, uCloudK * cloudShadow( vViewPosition ) ) * 0.7 );   // under a cloud shadow
vec3 outgoingLight = diffuseColor.rgb * tintK * mix( 1.0, uCharShade * 0.8, inShade ) * uSpriteGain;
`;
const DECL = "#include <common>\nuniform vec3 uCharTint; uniform float uCharShade; uniform float uSpriteGain;\n" + CLOUD_GLSL + WATER_GLSL;
export const SPRITE_K = { uSpriteGain: { value: 1.0 } };

/** MeshLambertMaterial -> lit pixel sprite (cut-out alpha, receives cast shadows as a flat step) */
export function spriteShade(m: THREE.MeshLambertMaterial) {
  m.emissive.set(0x000000);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, CHAR, SPRITE_K, { uCloudK: TONE.uCloudK, uCloudOff: TONE.uCloudOff, uCloudScale: TONE.uCloudScale, uCloudCover: TONE.uCloudCover }, WATER);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", DECL)
      .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
      .replace("vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;", SPRITE)
      .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb = applyWater( gl_FragColor.rgb, vViewPosition, 0.3 );");
  };
  m.customProgramCacheKey = () => "pixelSprite3w";
  return m;
}

/** a sprite material ready to use: alpha cut-out at .5, double-sided, shaded as above */
export const spriteMaterial = (map: THREE.Texture | null = null) =>
  spriteShade(new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide }));

/** shadow caster for a sprite: the cut-out silhouette, not the quad */
export const spriteDepth = (map: THREE.Texture | null = null) =>
  new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
