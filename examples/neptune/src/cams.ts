// Cameras for the pixel shorts.
// 1. The two GRAMMARS (style decision 2026-11-08, SKILL.md "Camera: eye-level vs isometric"): eyeView() / isoView().
// 2. The MOVES (house rule since 2026-11-12, SKILL.md "Camera moves"): every function returns a View for a local
//    progress u (0..1 over the move) or a time t, so a shot's camera is one expression of the frame. Pure functions
//    of time (Remotion renders frames in any order): no state, no smoothing across frames.
// A View is { pos, look, fov, focus, roll? }; apply it with applyView() (it handles the roll). Proven A/B of the
// grammars: projects/salty-short (SaltyShort = eye-level, SaltyIso = iso).
import * as THREE from "three";
import { PX_M } from "./sprite";

export type View = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: number; roll?: number };
type P3 = THREE.Vector3 | [number, number, number];
const V = (p: P3) => (p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]));
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const D2R = Math.PI / 180;

// ---------------------------------------------------------------- the two grammars
/** ISOMETRIC: fixed diagonal ~35 deg down through a long lens, so the voxel world reads near-orthographic.
 *  target = what the frame centres on, frameH = metres of world the frame's height covers (keep <= ~10 m when a
 *  character matters: sprites need >= ~8 screen px per sprite px), from = view direction (camera side), e.g.
 *  [-0.7, 0.98, -1] looks toward +z. Set scene fog far beyond `focus` (salty: 140..520) or the frame greys out. */
export const ISO_FOV = 14;
export const isoView = (target: THREE.Vector3, frameH: number, from: [number, number, number], fov = ISO_FOV): View => {
  const d = new THREE.Vector3(...from).normalize();
  const dist = frameH / (2 * Math.tan((fov * Math.PI) / 360));
  return { pos: target.clone().addScaledVector(d, dist), look: target.clone(), fov, focus: dist };
};

/** EYE-LEVEL: a lens at height `h` above the ground point `at`, aimed at `look`; fov 40-50 for vertical shorts.
 *  groundY = ground height under the lens (e.g. topAt(x, z)). Low (0.6-1.1 m) keeps empty foreground out. */
export const eyeView = (at: [number, number], groundY: number, h: number, look: THREE.Vector3, fov = 46, focus?: number): View => {
  const pos = new THREE.Vector3(at[0], groundY + h, at[1]);
  return { pos, look: look.clone(), fov, focus: focus ?? pos.distanceTo(look) };
};
/** a View from two points (focus = distance to the look point unless given) */
export const view = (pos: P3, look: P3, fov = 44, o: { focus?: number; roll?: number } = {}): View => {
  const p = V(pos), l = V(look);
  return { pos: p, look: l, fov, focus: o.focus ?? p.distanceTo(l), roll: o.roll ?? 0 };
};

/** put a View on the three.js camera: position, fov, aim, then the roll (dutch / handheld) about the view axis */
export const applyView = (cam: THREE.PerspectiveCamera, v: View) => {
  cam.position.copy(v.pos); cam.fov = v.fov; cam.up.set(0, 1, 0); cam.lookAt(v.look);
  if (v.roll) cam.rotateZ(v.roll);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
};

// ---------------------------------------------------------------- easing
/** curves for u in 0..1. inOut = the house glide (symmetric smootherstep). out = arrives and settles (pushes onto a
 *  face, reveals). in = leaves slowly, ends fast (into a whip or a cut). back = overshoots ~4 % and settles (a
 *  landing crane, a snap onto a subject). expo = almost all motion in the middle (whips, crash zooms). */
export const EASE = {
  linear: (u: number) => clamp01(u),
  inOut: (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); },
  out: (u: number) => 1 - Math.pow(1 - clamp01(u), 3),
  in: (u: number) => Math.pow(clamp01(u), 3),
  back: (u: number) => { const x = clamp01(u) - 1, s = 1.2; return 1 + (s + 1) * x * x * x + s * x * x; },
  expo: (u: number) => { const x = clamp01(u); return x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2; },
};
export type Ease = (u: number) => number;
/** local progress of frame f inside [a, b] */
export const prog = (f: number, a: number, b: number) => clamp01((f - a) / Math.max(1e-6, b - a));

// ---------------------------------------------------------------- lens maths
/** world height covered by the frame at distance d */
export const heightAt = (fov: number, d: number) => 2 * d * Math.tan((fov * D2R) / 2);
/** the fov that makes the frame cover frameH metres at distance d (the dolly-zoom law: d * tan(fov/2) = const) */
export const fovFor = (frameH: number, d: number) => (2 * Math.atan(frameH / (2 * d))) / D2R;
/** zoom by factor k (k > 1 = tighter) without moving: tan(fov/2) / k */
export const zoomFov = (fov: number, k: number) => (2 * Math.atan(Math.tan((fov * D2R) / 2) / k)) / D2R;
/** screen px per sprite px for a sprite at point p (check it stays ~5-20 over the WHOLE move, not just at the ends) */
export const sprPx = (v: View, p: P3, outH = 1920) => (outH * PX_M) / heightAt(v.fov, Math.max(0.01, v.pos.distanceTo(V(p))));

// ---------------------------------------------------------------- blending views
/** blend two views; fov blends in tan space, so a zoom feels linear */
export const mixView = (a: View, b: View, k: number): View => {
  const ta = Math.tan((a.fov * D2R) / 2), tb = Math.tan((b.fov * D2R) / 2);
  return {
    pos: a.pos.clone().lerp(b.pos, k), look: a.look.clone().lerp(b.look, k),
    fov: (2 * Math.atan(ta + (tb - ta) * k)) / D2R, focus: a.focus + (b.focus - a.focus) * k,
    roll: (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * k,
  };
};
/** glide from view a to view b (pos and aim move together: covers truck, pedestal, crane, push-in with a re-aim) */
export const glide = (a: View, b: View, u: number, ease: Ease = EASE.inOut) => mixView(a, b, ease(u));

/** the house creep: push toward the look point by `k` of the distance over the shot (0.03-0.08). Still the default
 *  for holds, but no longer the only move: see SKILL.md "Camera moves". */
export const creep = (v: View, u: number, k = 0.05, ease: Ease = EASE.linear): View => {
  const p = v.pos.clone().lerp(v.look, k * ease(u));
  return { ...v, pos: p, focus: p.distanceTo(v.look) };
};
/** DOLLY: travel `m` metres along the view axis (+ = in), the aim point fixed in front (moves with the lens) */
export const dolly = (v: View, u: number, m: number, ease: Ease = EASE.inOut): View => {
  const dir = v.look.clone().sub(v.pos).normalize().multiplyScalar(m * ease(u));
  return { ...v, pos: v.pos.clone().add(dir), look: v.look.clone().add(dir) };
};
/** PUSH-IN on a subject: the lens moves toward the look point, the aim stays ON it (the subject grows, the
 *  background grows slower: the classic "realisation" move). m = metres closer. */
export const push = (v: View, u: number, m: number, ease: Ease = EASE.out): View => {
  const d = v.pos.distanceTo(v.look), k = Math.min(0.95, m / d) * ease(u);
  const p = v.pos.clone().lerp(v.look, k);
  return { ...v, pos: p, focus: p.distanceTo(v.look) };
};
/** TRUCK: slide sideways `m` metres (+ = screen right), aim moving with it: foreground passes faster than the
 *  background (parallax). keepAim = true makes it a slide that keeps the subject centred (a short arc). */
export const truck = (v: View, u: number, m: number, ease: Ease = EASE.inOut, keepAim = false): View => {
  const f = v.look.clone().sub(v.pos), r = new THREE.Vector3(-f.z, 0, f.x).normalize().multiplyScalar(m * ease(u)); // screen right
  return { ...v, pos: v.pos.clone().add(r), look: keepAim ? v.look.clone() : v.look.clone().add(r) };
};
/** PEDESTAL / CRANE: rise `m` metres (- = down); tilt = metres the aim rises as well (0 = keep looking at the same
 *  point, so the view tips down as the lens rises: the crane-up reveal) */
export const crane = (v: View, u: number, m: number, tilt = 0, ease: Ease = EASE.inOut): View => {
  const e = ease(u), p = v.pos.clone(), l = v.look.clone();
  p.y += m * e; l.y += tilt * e;
  return { ...v, pos: p, look: l, focus: p.distanceTo(l) };
};
/** PAN / TILT: turn the lens in place by yaw (deg, + = to the right) and pitch (deg, + = up) */
export const turned = (v: View, yawDeg: number, pitchDeg = 0): View => {
  const f = v.look.clone().sub(v.pos), d = f.length();
  let yaw = Math.atan2(f.x, -f.z), pitch = Math.asin(THREE.MathUtils.clamp(f.y / d, -1, 1));
  yaw += yawDeg * D2R; pitch = THREE.MathUtils.clamp(pitch + pitchDeg * D2R, -1.45, 1.45);
  const nf = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d);
  return { ...v, look: v.pos.clone().add(nf) };
};
export const pan = (v: View, u: number, yawDeg: number, pitchDeg = 0, ease: Ease = EASE.inOut) => turned(v, yawDeg * ease(u), pitchDeg * ease(u));

// ---------------------------------------------------------------- compound moves
/** ARC / ORBIT around a centre: angle a (deg) 0 = lens on the +z side looking -z, 90 = on +x. Radius and height may
 *  change on the way (r1, h1: a spiral / a rising arc). The aim stays on `look` (default: the centre at lookY). An
 *  arc shows that the world is 3D (parallax all round) and is the best way to give a still subject energy. Keep it
 *  <= ~30 deg/s on eye-level shots, <= ~12 deg/s on iso (thin voxels crawl). Characters need a heading
 *  (motion.ts facingFor) or they turn with the lens like cardboard. */
export const orbit = (o: {
  center: P3; r: number; h: number; a0: number; a1: number; u: number; fov?: number;
  r1?: number; h1?: number; look?: P3; lookY?: number; ease?: Ease; focus?: number; roll?: number;
}): View => {
  const e = (o.ease ?? EASE.inOut)(o.u), c = V(o.center);
  const a = (o.a0 + (o.a1 - o.a0) * e) * D2R, r = o.r + ((o.r1 ?? o.r) - o.r) * e, h = o.h + ((o.h1 ?? o.h) - o.h) * e;
  const pos = new THREE.Vector3(c.x + Math.sin(a) * r, c.y + h, c.z + Math.cos(a) * r);
  const look = o.look ? V(o.look) : new THREE.Vector3(c.x, c.y + (o.lookY ?? 1.2), c.z);
  return { pos, look, fov: o.fov ?? 40, focus: o.focus ?? pos.distanceTo(look), roll: o.roll ?? 0 };
};

/** MULTI-POINT PATH: the lens flies a smooth curve through `pts` (centripetal Catmull-Rom, constant speed along the
 *  curve, eased overall), aiming at a fixed point or along a second curve through `looks`. One shot can push past a
 *  foreground prop, swing round a corner and rise over a wall. fov may change along the way. */
export const path = (o: { pts: P3[]; look: P3 | P3[]; u: number; fov?: number; fov1?: number; ease?: Ease; focus?: number; roll?: number; roll1?: number }): View => {
  const e = (o.ease ?? EASE.inOut)(o.u);
  const cp = new THREE.CatmullRomCurve3(o.pts.map(V), false, "centripetal");
  const pos = o.pts.length > 1 ? cp.getPointAt(e) : V(o.pts[0]);
  let look: THREE.Vector3;
  if (Array.isArray(o.look) && Array.isArray(o.look[0])) {
    const ls = o.look as P3[];
    look = ls.length > 1 ? new THREE.CatmullRomCurve3(ls.map(V), false, "centripetal").getPointAt(e) : V(ls[0]);
  } else look = V(o.look as P3);
  const f0 = o.fov ?? 40, f1 = o.fov1 ?? f0;
  return { pos, look, fov: f0 + (f1 - f0) * e, focus: o.focus ?? pos.distanceTo(look), roll: (o.roll ?? 0) + ((o.roll1 ?? o.roll ?? 0) - (o.roll ?? 0)) * e };
};

/** TRACKING / FOLLOW: the lens rides along with a moving subject at an offset (world metres), aimed a little ahead
 *  of it. subjectAt(t) = where the subject is at time t; lag (s) lets the lens trail and catch up on starts and stops
 *  (the operator's reaction), lead (s) aims at where it is going. */
export const follow = (subjectAt: (t: number) => THREE.Vector3, t: number, o: { offset: P3; lookUp?: number; lag?: number; lead?: number; fov?: number }): View => {
  const lag = o.lag ?? 0.25, lead = o.lead ?? 0.35;
  const s = subjectAt(t - lag), ahead = subjectAt(t + lead);
  const pos = s.clone().add(V(o.offset)), look = ahead.clone(); look.y += o.lookUp ?? 1.1;
  return { pos, look, fov: o.fov ?? 40, focus: pos.distanceTo(subjectAt(t)) };
};

// ---------------------------------------------------------------- optical moves
/** DOLLY ZOOM (vertigo / trombone): the lens travels from d0 to d1 metres from the subject along `from` while the fov
 *  changes so the subject keeps the same size (frameH metres of the frame at the subject) and the background
 *  stretches or rushes in around it. d1 < d0 (move in, zoom out) = the background falls away: realisation, dread,
 *  "the floor drops". d1 > d0 (move out, zoom in) = the background looms closer: the walls close in, panic.
 *  Keep fov within ~18..75 (outside, sprites go to mush or the edges bend), 1-2.5 s, at most once or twice a short,
 *  on THE moment. The subject sprite keeps its size by design: check the background for shimmer at the narrow end. */
export const dollyZoom = (o: { subject: P3; from: [number, number, number]; d0: number; d1: number; frameH: number; u: number; lookUp?: number; ease?: Ease; roll?: number }): View => {
  const e = (o.ease ?? EASE.inOut)(o.u), s = V(o.subject), dir = new THREE.Vector3(...o.from).normalize();
  const d = o.d0 + (o.d1 - o.d0) * e, look = s.clone(); look.y += o.lookUp ?? 0;
  const pos = look.clone().addScaledVector(dir, d);
  return { pos, look, fov: fovFor(o.frameH, d), focus: d, roll: o.roll ?? 0 };
};
/** CRASH ZOOM: a fast optical punch-in (k = 1.5-3x tighter) in 4-8 frames on a punchline or a shock; the lens does not
 *  move. Hold after it: the stop is the joke. Pair with a whoosh / sting in the sound. */
export const crashZoom = (v: View, u: number, k: number, ease: Ease = EASE.out): View => ({ ...v, fov: zoomFov(v.fov, 1 + (k - 1) * ease(u)) });

/** WHIP PAN: an extremely fast pan from view a to view b (positions blend too). As a transition: shot A ends with a
 *  whip away (last 4-6 f, EASE.in), CUT at full speed, shot B starts with a whip in (first 4-6 f, EASE.out), same
 *  direction. Add whipBlur() to the lens blur and a whoosh in the mix, or the frames strobe. */
export const whip = (a: View, b: View, u: number, ease: Ease = EASE.expo): View => {
  const e = ease(u), fa = a.look.clone().sub(a.pos), fb = b.look.clone().sub(b.pos);
  const ya = Math.atan2(fa.x, -fa.z), pa = Math.asin(THREE.MathUtils.clamp(fa.y / fa.length(), -1, 1));
  let yb = Math.atan2(fb.x, -fb.z); const pb = Math.asin(THREE.MathUtils.clamp(fb.y / fb.length(), -1, 1));
  while (yb - ya > Math.PI) yb -= 2 * Math.PI; while (yb - ya < -Math.PI) yb += 2 * Math.PI;
  const y = ya + (yb - ya) * e, p = pa + (pb - pa) * e, dist = fa.length() + (fb.length() - fa.length()) * e;
  const pos = a.pos.clone().lerp(b.pos, e);
  const look = pos.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)).multiplyScalar(dist));
  return { pos, look, fov: mixView(a, b, e).fov, focus: a.focus + (b.focus - a.focus) * e, roll: (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * e };
};
/** 0..1 blur amount for a whip at progress u (peaks at full speed): fx.lens.cInf = base + 30 * whipBlur(u) */
export const whipBlur = (u: number) => Math.pow(Math.sin(Math.PI * clamp01(u)), 2);

/** RACK FOCUS: pull focus from distance fa to fb (the lens blur's focus) over u; move attention without moving the
 *  camera (foreground object -> the face behind it). Use cInf >= 10 so the change reads. */
export const rack = (fa: number, fb: number, u: number, ease: Ease = EASE.inOut) => fa + (fb - fa) * ease(u);

// ---------------------------------------------------------------- texture on top of a move
/** DUTCH angle: roll the frame (deg, + = clockwise). 4-10 deg for unease, chaos, madness; never on calm beats. */
export const dutch = (v: View, deg: number): View => ({ ...v, roll: (v.roll ?? 0) + deg * D2R });
/** HANDHELD: deterministic low-frequency wobble on position, aim and roll (an operator breathing). amp = metres of
 *  drift (0.01 subtle .. 0.04 panic), rot = radians of roll. Seconds t. Use for tension, panic, documentary
 *  closeness; keep calm/awe shots on the smooth rig. */
export const handheld = (v: View, t: number, o: { amp?: number; rot?: number; seed?: number; hz?: number } = {}): View => {
  const amp = o.amp ?? 0.015, rot = o.rot ?? 0.004, s = o.seed ?? 1, hz = o.hz ?? 0.55;
  const n = (k: number) => Math.sin(t * hz * 2 * Math.PI * (1 + 0.37 * k) + s * 1.7 + k * 2.1) * 0.6
    + Math.sin(t * hz * 2 * Math.PI * (2.3 + 0.21 * k) + s * 0.9 + k * 4.3) * 0.3 + Math.sin(t * hz * 2 * Math.PI * (5.1 + 0.5 * k) + k) * 0.1;
  const dp = new THREE.Vector3(n(1), n(2) * 0.7, n(3)).multiplyScalar(amp), dl = new THREE.Vector3(n(4), n(5), n(6)).multiplyScalar(amp * 1.6);
  return { ...v, pos: v.pos.clone().add(dp), look: v.look.clone().add(dl), roll: (v.roll ?? 0) + n(7) * rot };
};
/** IMPACT SHAKE at t0 (seconds): a sharp jolt that decays over dur (a blast, a slam, a fall). amp in metres. */
export const shake = (v: View, t: number, t0: number, o: { amp?: number; dur?: number; seed?: number } = {}): View => {
  const tau = t - t0, dur = o.dur ?? 0.4;
  if (tau < 0 || tau > dur) return v;
  const k = Math.pow(1 - tau / dur, 2), a = (o.amp ?? 0.06) * k, s = o.seed ?? 3;
  const j = (i: number) => Math.sin(tau * 61 * (1 + 0.23 * i) + s + i * 1.3);
  return { ...v, pos: v.pos.clone().add(new THREE.Vector3(j(1), j(2), j(3)).multiplyScalar(a)), roll: (v.roll ?? 0) + j(4) * a * 0.25 };
};

// ---------------------------------------------------------------- sequencing
/** CHAIN several moves inside one shot: segs = [u0, u1, move(localU)] in order. Before the first segment the first
 *  move's start is held, between segments the previous move's end is held (add a creep segment there instead of a
 *  dead hold), after the last its end. Example: push in 0..0.4, arc 0.4..0.85, settle 0.85..1. Make each segment
 *  start where the previous ended (build the next one from the previous move's end View) or it jumps. */
export const chain = (segs: [number, number, (u: number) => View][], u: number): View => {
  let out = segs[0][2](0);
  for (const [a, b, m] of segs) { if (u < a) break; out = m(clamp01((u - a) / Math.max(1e-6, b - a))); }
  return out;
};
