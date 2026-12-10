// Stylised two-tone lighting for every world material (lighting.md 9.2, world part): albedo x mix(shadeCol, litCol,
// sunTerm), sunTerm = real shadow-map visibility x a soft N.L terminator. The sun visibility is captured inside three's
// own light loop (LFB), so nothing is computed twice. Character cards (cardShade) live in the CHAR agent's file and
// can import LFB / CHAR from here; world.ts sets every uniform below once per frame from LIGHTS.
import * as THREE from "three";

export const TONE = {
  uLitCol: { value: new THREE.Vector3(1.5, 1.44, 1.32) }, uShadeCol: { value: new THREE.Vector3(0.6, 0.58, 0.86) },
  uShadeLift: { value: new THREE.Vector3() }, uLambert: { value: 0.35 }, uSideK: { value: 0.84 }, uTerm: { value: 0.2 },
  uBounce: { value: new THREE.Vector3() }, // warm bounce on shaded faces turned to the camera (golden only; day = 0)
  uSat: { value: 1 }, // world albedo saturation around its luminance (characters are not twoTone, so unaffected)
  // drifting cloud shadows (weather.ts sets these; uCloudK = 0 = off): strength, offset (m, wind drift), noise scale
  // (1 / cloud size in m), cover (0..1 share of the ground in shadow)
  uCloudK: { value: 0 }, uCloudOff: { value: new THREE.Vector2() }, uCloudScale: { value: 1 / 60 }, uCloudCover: { value: 0.3 },
};
/** character-card uniforms (lighting.md 9.2 cardShade); world.ts keeps them in sync with LIGHTS for cardshade.ts */
export const CHAR = {
  uCharTint: { value: new THREE.Vector3(1, 0.94, 0.92) }, uCharShade: { value: 0.86 }, uGrad: { value: 0.07 },
  uBodyGrad: { value: 0.2 }, uSideTint: { value: new THREE.Vector3(0.92, 0.9, 0.96) },
};

/** cloud shadow mask at a fragment (0 = sun, 1 = under a cloud): value-noise blobs in WORLD xz, stepped at 0.36 m so the
 *  edge is a pixel staircase like everything else. Used by twoTone (world) and spriteshade (characters). */
export const CLOUD_GLSL = /* glsl */ `
uniform float uCloudK; uniform vec2 uCloudOff; uniform float uCloudScale; uniform float uCloudCover;
float cH( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float cN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( cH( i ), cH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( cH( i + vec2( 0.0, 1.0 ) ), cH( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
float cloudShadow( vec3 viewPos ) {
  if ( uCloudK <= 0.0 ) return 0.0;
  vec3 wp = ( inverse( viewMatrix ) * vec4( -viewPos, 1.0 ) ).xyz;
  vec2 q = ( floor( wp.xz / 0.36 ) * 0.36 + uCloudOff ) * uCloudScale;
  float n = 0.55 * cN( q ) + 0.3 * cN( q * 2.03 + 7.1 ) + 0.15 * cN( q * 4.1 + 3.7 );
  return step( 0.5 + 0.26 * ( 0.5 - uCloudCover ), n );   // fbm sits around 0.5 +- 0.12: threshold for ~uCloudCover
}
`;

/** Translucent water (water.ts, first used by "Masamune vs. Muramasa"). Every world material and sprite tints its
 *  final colour by the length of the view ray that runs UNDER the water plane (uWaterY) inside the water box
 *  (uWaterMin / uWaterMax, world xz): T = exp(-uWaterAbs * L) per channel (red dies first), colour = colour * T +
 *  uWaterCol * (1 - T). So shallow beds read clear, deep water turns blue-green, a camera under the surface sees
 *  everything through water (it IS the underwater fog) and an over-under frame gets both halves from one formula.
 *  Fragments under the surface also lose light with their depth and get stepped, drifting caustics (world-pixel grid).
 *  uWaterK = 0 switches it all off (every other short renders exactly as before). */
export const WATER = {
  uWaterK: { value: 0 }, uWaterY: { value: 0 }, uWaterMin: { value: new THREE.Vector2(-1, -1) }, uWaterMax: { value: new THREE.Vector2(1, 1) },
  uWaterCol: { value: new THREE.Vector3(0.02, 0.09, 0.09) }, uWaterAbs: { value: new THREE.Vector3(0.9, 0.32, 0.28) },
  uWaterTime: { value: 0 }, uCaustK: { value: 0.5 }, uWaterSteps: { value: 14 },
};
export const WATER_GLSL = /* glsl */ `
uniform float uWaterK; uniform float uWaterY; uniform vec2 uWaterMin; uniform vec2 uWaterMax; uniform vec3 uWaterCol;
uniform vec3 uWaterAbs; uniform float uWaterTime; uniform float uCaustK; uniform float uWaterSteps;
float caustic( vec2 p, float t ) {
  vec2 q = floor( p / 0.045 ) * 0.045;
  float a = cN( q * 2.3 + vec2( t * 0.31, t * 0.17 ) ), b = cN( q * 3.1 - vec2( t * 0.23, -t * 0.27 ) + 5.3 );
  float v = 1.0 - abs( a - b ) * 5.0;
  return step( 0.8, v ) + 0.45 * step( 0.6, v ) * ( 1.0 - step( 0.8, v ) );
}
vec3 applyWater( vec3 col, vec3 viewPos, float upK ) {
  if ( uWaterK <= 0.0 ) return col;
  vec3 wp = ( inverse( viewMatrix ) * vec4( -viewPos, 1.0 ) ).xyz, C = cameraPosition;
  bool inP = all( greaterThan( wp.xz, uWaterMin ) ) && all( lessThan( wp.xz, uWaterMax ) );
  bool inC = all( greaterThan( C.xz, uWaterMin ) ) && all( lessThan( C.xz, uWaterMax ) );
  float dP = uWaterY - wp.y, dC = uWaterY - C.y;            // > 0 = under the surface
  if ( !( inP && dP > 0.0 ) && !( inC && dC > 0.0 ) ) return col;
  float len = distance( C, wp ), L = 0.0;
  if ( dP > 0.0 && dC > 0.0 ) L = len; else if ( dP > 0.0 ) L = len * dP / ( dP - dC ); else L = len * dC / ( dC - dP );
  if ( dP > 0.0 && inP ) {
    col *= exp( -uWaterAbs * dP * 0.45 );                    // light lost on its way down
    col *= 1.0 + uCaustK * upK * caustic( wp.xz, uWaterTime ) * exp( -dP * 0.9 );
  }
  if ( uWaterSteps > 0.0 ) L = ceil( L * uWaterSteps ) / uWaterSteps;   // stepped depth bands (pixel-art water)
  vec3 T = exp( -uWaterAbs * L );
  return col * T + uWaterCol * ( 1.0 - T );
}
`;

// directional light 0 = the sun = the only shadow caster (three sorts shadow-casting lights first). Only the
// UNROLLED index 0 compiles the shadow block, so sunVis is written once.
export const LFB = THREE.ShaderChunk.lights_fragment_begin
  .replace("directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]",
    "sunVis = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]")
  .replace("vDirectionalShadowCoord[ i ] ) : 1.0;", "vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\tdirectLight.color *= sunVis;");
if (!LFB.includes("directLight.color *= sunVis")) throw new Error("shade.ts: three lights_fragment_begin changed");

const TWO_TONE = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{
  sunVis *= 1.0 - uCloudK * cloudShadow( vViewPosition );                    // drifting cloud shadows (weather.ts)
  vec3 sunV = directionalLights[ 0 ].direction;                               // view space, towards the sun
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  float ndl = max( dot( geometryNormal, sunV ), 0.0 );
  float sunTerm = sunVis * smoothstep( 0.0, uTerm, ndl );                     // 0 = cast/form shadow, 1 = lit
  float skyK = mix( uSideK, 1.0, 0.5 + 0.5 * dot( geometryNormal, upV ) );    // up-facing a bit brighter
  vec3 lit = uLitCol * mix( 1.0, ndl, uLambert );                             // keep some cosine modelling
  float facing = max( dot( geometryNormal, geometryViewDir ), 0.0 );        // 1 = faces the lens
  vec3 alb = max( mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, uSat ), 0.0 );
  reflectedLight.directDiffuse = alb * ( mix( uShadeCol, lit, sunTerm ) * skyK + uBounce * facing * clamp( 1.0 - dot( geometryNormal, upV ), 0.0, 1.0 ) * ( 1.0 - sunTerm ) )
    + uShadeLift * LIFT_K * ( 1.0 - sunTerm );
  reflectedLight.indirectDiffuse = vec3( 0.0 );                               // hemisphere/fill no longer used here
}
#endif
`;
const DECL = "#include <common>\nuniform vec3 uLitCol; uniform vec3 uShadeCol; uniform vec3 uShadeLift; uniform float uLambert; uniform float uSideK; uniform float uTerm; uniform vec3 uBounce; uniform float uSat;\n" + CLOUD_GLSL + WATER_GLSL;

/** Lambert (or Phong: its specular term is kept, masked by the shadow) -> two-tone. Call once per material. */
export function twoTone<T extends THREE.MeshLambertMaterial | THREE.MeshPhongMaterial>(m: T, liftK = 1): T {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, TONE, WATER);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", DECL + `\n#define LIFT_K ${liftK.toFixed(3)}`)
      .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + TWO_TONE)
      .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb = applyWater( gl_FragColor.rgb, vViewPosition, clamp( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ), 0.0, 1.0 ) );");
  };
  m.customProgramCacheKey = () => "twoTone7w_" + liftK.toFixed(3);
  return m;
}

// ---------------- tone-map inversion ----------------
// The composer ends in PBR-Neutral tone mapping, so a colour written to the scene buffer is NOT what lands on screen
// (toe: -0.04 linear offset, shoulder above 0.76). Self-lit things whose on-screen colour is a measured target (sky,
// fog, river) are written as untone(target): the linear value that the Neutral curve maps onto the target.
const neutral = (c: number[]) => {
  const x = Math.min(c[0], c[1], c[2]), off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  const v = c.map((k) => k - off), peak = Math.max(v[0], v[1], v[2]), S = 0.76;
  if (peak < S) return v;
  const d = 1 - S, np = 1 - (d * d) / (peak + d - S), g = 1 - 1 / (0.15 * (peak - np) + 1);
  return v.map((k) => (k * np) / peak * (1 - g) + np * g);
};
/** linear input that the Neutral tone map turns into the given on-screen colour (hex or THREE.Color, sRGB target) */
export const untone = (target: THREE.ColorRepresentation, out = new THREE.Color()) => {
  const t = new THREE.Color(target); // linear working space
  const tt = [t.r, t.g, t.b].map((k) => Math.min(k, 0.985));
  let c = tt.slice();
  for (let i = 0; i < 60; i++) { const y = neutral(c); c = c.map((k, j) => Math.max(0, k + (tt[j] - y[j]))); }
  return out.setRGB(c[0], c[1], c[2]);
};
