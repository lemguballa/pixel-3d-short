// Translucent pixel water (first used by "Masamune vs. Muramasa", 2026-11-13). Replaces the old flat animated blue
// tiles (waterTile / a tiled plane) for any short where water matters. Three parts:
//  1. ABSORPTION (shade.ts WATER / WATER_GLSL, inside twoTone and spriteMaterial): every world surface and sprite is
//     tinted by the length of its view ray under the water plane, so the bed shows through shallow water, deep water
//     turns blue-green, underwater shots get their "fog" for free, and over-under frames work. Caustics on the bed.
//  2. SURFACE (waterSurface): a flat plane with a pixel-stepped ripple field that drifts with the flow. From above:
//     fresnel (clear looking down, sky-reflective at grazing angles), stepped sun glints, foam flecks, a V-wake behind
//     every obstacle (setObstacles: blades, rocks, posts). From below: Snell's window (bright, the sky and the world
//     above seen through it) ringed by total internal reflection (the deep water colour), sparkling ripple edges.
//  3. SHAFTS (Shafts): soft light shafts under water (additive, stepped bands), only when the lens is under.
// Usage per frame: setWater({...}) once (or WATER_OFF), surface.update(cam, t), shafts.update(cam, t).
// Pixel rules: every pattern is on the 0.045 m world-pixel grid (PX_M) so it matches the sprites; nothing smooth.
import * as THREE from "three";
import { WATER, TONE, CLOUD_GLSL, WATER_GLSL, untone } from "./shade";
import { PX_M } from "./sprite";

export type WaterSpec = {
  y: number; min: [number, number]; max: [number, number];
  /** in-scatter colour as seen on screen (hex, sRGB); default a mountain-stream teal */
  col?: string;
  /** absorption per metre (r, g, b): clear stream ~ (0.9, 0.32, 0.28); murky river ~ (1.4, 0.9, 1.1) */
  abs?: [number, number, number];
  caust?: number; steps?: number;
};
export const setWater = (w: WaterSpec | null, t = 0) => {
  if (!w) { WATER.uWaterK.value = 0; return; }
  WATER.uWaterK.value = 1; WATER.uWaterY.value = w.y; WATER.uWaterMin.value.set(...w.min); WATER.uWaterMax.value.set(...w.max);
  const c = untone(w.col ?? "#1d5452"); WATER.uWaterCol.value.set(c.r, c.g, c.b);
  WATER.uWaterAbs.value.set(...(w.abs ?? [0.9, 0.34, 0.3])); WATER.uCaustK.value = w.caust ?? 0.55; WATER.uWaterSteps.value = w.steps ?? 14;
  WATER.uWaterTime.value = t;
};

const SURF_VS = /* glsl */ `
varying vec3 vWorld; varying vec3 vViewPosition;
void main() { vec4 wp = modelMatrix * vec4( position, 1.0 ); vWorld = wp.xyz; vec4 mv = viewMatrix * wp; vViewPosition = -mv.xyz; gl_Position = projectionMatrix * mv; }
`;
const SURF_FS = /* glsl */ `
${CLOUD_GLSL}
${WATER_GLSL}
uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uDeep; uniform vec2 uFlow;
uniform float uT; uniform vec4 uObs[4]; uniform float uPort; uniform float uFoam; uniform float uRipple; uniform float uAlpha;
varying vec3 vWorld; varying vec3 vViewPosition;
float hgt( vec2 p ) { return cN( p * 1.6 ) + 0.5 * cN( p * 3.7 + 4.1 ) + 0.25 * cN( p * 7.9 - 2.3 ); }
float hsh( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ); }
void main() {
  vec2 q = floor( vWorld.xz / ${PX_M.toFixed(4)} ) * ${PX_M.toFixed(4)};          // world-pixel grid
  vec2 fq = q - uFlow * uT;                                                       // the pattern rides the current
  float e = 0.09, h0 = hgt( fq ), hx = hgt( fq + vec2( e, 0.0 ) ) - h0, hz = hgt( fq + vec2( 0.0, e ) ) - h0;
  hx += 0.5 * ( hgt( q * 1.3 + vec2( uT * 0.21, -uT * 0.17 ) + vec2( e, 0.0 ) ) - hgt( q * 1.3 + vec2( uT * 0.21, -uT * 0.17 ) ) );
  vec3 n = normalize( vec3( -hx * uRipple, 1.0, -hz * uRipple ) );
  // obstacles: a V-wake downstream (along uFlow) and a small bow wave
  float wake = 0.0; vec2 fd = normalize( uFlow + vec2( 1e-5 ) ), sd = vec2( -fd.y, fd.x );
  for ( int i = 0; i < 4; i++ ) {
    if ( uObs[ i ].w <= 0.0 ) continue;
    vec2 d = q - uObs[ i ].xy; float s = dot( d, fd ), l = abs( dot( d, sd ) );
    float arm = abs( l - ( 0.05 + s * 0.32 ) );
    if ( s > -0.05 && s < 1.8 && arm < 0.05 + s * 0.02 ) wake += uObs[ i ].w * ( 1.0 - s / 1.8 ) * step( 0.35, hsh( floor( ( q + uFlow * 0.0 ) / 0.045 ) + floor( uT * 8.0 ) ) );
    if ( length( d ) < 0.09 + uObs[ i ].z ) wake += 0.6 * uObs[ i ].w;
  }
  // foam flecks: sparse world pixels advected by the flow (they flicker on/off slowly)
  vec2 cell = floor( fq / 0.045 );
  float fleck = step( 1.0 - uFoam * 0.004, hsh( cell ) ) * step( 0.3, cN( fq * 0.7 + uT * 0.05 ) );
  vec3 V = normalize( cameraPosition - vWorld );
  bool below = cameraPosition.y < vWorld.y;
  vec3 col; float a;
  if ( !below ) {
    float cosT = max( dot( n, V ), 0.0 );
    float F = 0.03 + 0.97 * pow( 1.0 - cosT, 5.0 );
    F = floor( F * 6.0 + 0.5 ) / 6.0;                                             // stepped fresnel
    vec3 R = reflect( -V, n );
    vec3 sky = mix( uSkyHor, uSkyTop, pow( clamp( R.y, 0.0, 1.0 ), 0.55 ) );
    float glint = step( 0.9985, dot( R, uSunDir ) ) * step( 0.6, hsh( floor( q / 0.045 ) + floor( uT * 3.0 ) ) );
    float rim = step( 0.5, abs( hx ) * uRipple * 4.0 ) * step( 0.5, hsh( floor( q / 0.09 ) ) );                            // bright ripple crests
    col = sky * F + uSunCol * glint * 2.2 + uSkyHor * rim * 0.08;
    a = clamp( uAlpha * ( F + 0.06 + rim * 0.08 ) + glint, 0.0, 1.0 );
    float fo = clamp( fleck + wake, 0.0, 1.0 );
    col = mix( col, uSunCol * 0.95, fo ); a = max( a, fo * 0.9 );
    a *= uPort;                                                                   // over-under port: the glass hides the surface
  } else {
    vec3 nd = -n;                                                                 // the normal the lens sees from below
    float cosT = max( dot( nd, V ), 0.0 );
    float win = step( 0.5, cosT );                                               // Snell's window (critical angle ~48.6 deg)
    float edge = step( 0.46, cosT ) * ( 1.0 - win );
    vec3 sky = mix( uSkyHor, uSkyTop, 0.5 ) * 1.25;
    float spark = step( 0.5, abs( hx + hz ) * uRipple * 4.0 ) * step( 0.5, hsh( floor( q / 0.09 ) + 3.0 ) );
    vec3 tir = uDeep * ( 0.85 + 0.3 * floor( hgt( fq * 0.8 ) * 3.0 ) / 3.0 );
    col = mix( tir, sky, win ) + uSunCol * 0.5 * edge + vec3( 0.25 ) * spark * win;
    col += uSunCol * 2.0 * win * step( 0.985, dot( refract( -V, nd, 1.33 ), uSunDir ) );   // the sun through the window
    a = mix( 0.92, 0.45, win );
    col = mix( col, uSunCol * 0.7, clamp( wake * 0.6 + fleck * 0.5, 0.0, 1.0 ) * win );
    col = applyWater( col, vViewPosition, 0.0 );
  }
  gl_FragColor = vec4( col, a );
}
`;

export class WaterSurface {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  constructor(parent: THREE.Object3D, w: number, d: number, center: THREE.Vector3) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: SURF_VS, fragmentShader: SURF_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: {
        ...TONE, ...WATER,
        uSkyTop: { value: new THREE.Color() }, uSkyHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunCol: { value: new THREE.Color(1.6, 1.5, 1.3) }, uDeep: { value: new THREE.Color() }, uFlow: { value: new THREE.Vector2(0.35, 0) },
        uT: { value: 0 }, uObs: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uPort: { value: 1 }, uFoam: { value: 1 },
        uRipple: { value: 0.55 }, uAlpha: { value: 1 },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.mat);
    this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.copy(center); this.mesh.renderOrder = 5; this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  /** sky colours (on-screen hex targets), sun direction (world, toward the sun), flow (m/s, xz), time s */
  update(o: { top: string; hor: string; sunDir: THREE.Vector3; flow?: [number, number]; t: number; port?: boolean; foam?: number; sunCol?: [number, number, number]; deep?: string; alpha?: number }) {
    const u = this.mat.uniforms;
    u.uSkyTop.value.copy(untone(o.top)); u.uSkyHor.value.copy(untone(o.hor)); u.uSunDir.value.copy(o.sunDir).normalize();
    if (o.flow) u.uFlow.value.set(...o.flow);
    u.uT.value = o.t; u.uPort.value = o.port ? 0.0 : 1.0; u.uFoam.value = o.foam ?? 1;
    if (o.sunCol) u.uSunCol.value.setRGB(...o.sunCol);
    u.uDeep.value.copy(untone(o.deep ?? "#163e40")); u.uAlpha.value = o.alpha ?? 1;
  }
  /** up to 4 obstacles: [x, z, radius m, strength 0..1] */
  setObstacles(obs: [number, number, number, number][]) {
    const a = this.mat.uniforms.uObs.value as THREE.Vector4[];
    for (let i = 0; i < 4; i++) { const o = obs[i]; if (o) a[i].set(o[0], o[1], o[2], o[3]); else a[i].set(0, 0, 0, 0); }
  }
}

/** soft light shafts seen from under the water: n tall additive planes slanting from the surface along the sun's
 *  refracted direction, stepped vertical fade, drifting slowly; visible only when the lens is under the surface */
export class Shafts {
  items: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; ox: number; oz: number; w: number }[] = [];
  constructor(parent: THREE.Object3D, n = 7) {
    const tex = (() => {
      const H = 32, c = document.createElement("canvas"); c.width = 4; c.height = H; const g = c.getContext("2d")!;
      for (let y = 0; y < H; y++) { const k = Math.floor((1 - y / H) * 5) / 5; g.fillStyle = `rgba(255,255,255,${(k * k).toFixed(3)})`; g.fillRect(0, y, 4, 1); }
      const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
    })();
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, color: new THREE.Color(0.55, 0.75, 0.7), fog: false });
      const g = new THREE.PlaneGeometry(1, 1); g.translate(0, -0.5, 0);
      const mesh = new THREE.Mesh(g, mat); mesh.visible = false; mesh.renderOrder = 6; parent.add(mesh);
      this.items.push({ mesh, mat, ox: Math.sin(i * 2.4) * 2.6, oz: Math.cos(i * 1.7) * 2.6, w: 0.12 + 0.1 * ((i * 7) % 3) });
    }
  }
  update(cam: THREE.Camera, waterY: number, depth: number, sunDir: THREE.Vector3, t: number, k = 1) {
    const under = cam.position.y < waterY;
    const dir = new THREE.Vector3(sunDir.x * 0.4, -1, sunDir.z * 0.4).normalize();      // refracted: steeper than the sun
    this.items.forEach((s, i) => {
      s.mesh.visible = under && k > 0;
      if (!s.mesh.visible) return;
      const f = cam.getWorldDirection(new THREE.Vector3());
      const cx = cam.position.x + f.x * 2.5 + s.ox + Math.sin(t * 0.3 + i) * 0.3, cz = cam.position.z + f.z * 2.5 + s.oz;
      s.mesh.position.set(cx, waterY - 0.01, cz);
      s.mesh.scale.set(s.w, depth / Math.abs(dir.y), 1);
      // stand along dir, face the lens around that axis
      const up = dir.clone().negate(), toCam = cam.position.clone().sub(s.mesh.position); toCam.addScaledVector(up, -toCam.dot(up)).normalize();
      const x = new THREE.Vector3().crossVectors(up, toCam).normalize();
      s.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, toCam));
      s.mat.opacity = k * (0.1 + 0.05 * Math.sin(t * 0.7 + i * 1.3));
    });
  }
}
