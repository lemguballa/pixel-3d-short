// Character motion: the TIMING layer on top of sprite.ts (house rule since 2026-11-12, SKILL.md "Character motion").
// The characters stay simple 32 x 48 drawings; what makes them read is HOW they move:
//  - pose-to-pose with holds: every action is a few clear key poses, each held long enough to read (>= 6 frames);
//  - anticipation before, follow-through / settle after (crouch 1-2 px, never a scaled billboard);
//  - in-betweens on the drawing side (8-frame walk, three-quarter turn, arm "mid") so nothing pops;
//  - feet locked to the ground: walk frames come from the DISTANCE travelled, not from the clock (no sliding);
//  - travel eases in and out (people accelerate and stop); position moves at 30 fps while the drawing steps at ~10-12;
//  - a living idle: breathing, blinks, the odd glance.
// Everything is a pure function of time (Remotion renders frames in any order): no state, no physics integration.
import * as THREE from "three";
import { Facing, Pose, hash, blinkAt } from "./sprite";

export type V2 = [number, number];
type CamLike = { pos: THREE.Vector3; look: THREE.Vector3 };
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (u: number) => { const x = clamp01(u); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- facing
/** facing + mirror for a figure whose body points along `heading` (x, z), seen from camera v. Uses the three-quarter
 *  view between front and side, so a figure turning, or a camera orbiting a figure, rotates through 4 drawings instead
 *  of popping between 3. GIVE STANDING CHARACTERS A HEADING TOO (where they look): with a fixed "front" an orbiting
 *  camera shows a cardboard cut-out that turns with the lens. */
export const facingFor = (heading: V2, pos: THREE.Vector3, v: CamLike, o: { three?: boolean } = {}): { facing: Facing; mirror: boolean } => {
  const d = new THREE.Vector2(heading[0], heading[1]);
  if (d.lengthSq() < 1e-8) return { facing: "front", mirror: false };
  d.normalize();
  const tc = new THREE.Vector2(v.pos.x - pos.x, v.pos.z - pos.z).normalize();
  const c = d.dot(tc);                                         // 1 = faces the lens, -1 = faces away
  const fwd = v.look.clone().sub(v.pos), right = new THREE.Vector2(-fwd.z, fwd.x).normalize();
  const mirror = d.dot(right) < 0;                             // body points toward screen left
  if (c > 0.85) return { facing: "front", mirror: false };     // within ~32 deg of the lens
  if (c > 0.4 && o.three !== false) return { facing: "three", mirror }; // ~32-66 deg (animals: pass three: false)
  if (c > -0.82) return { facing: "side", mirror };
  return { facing: "back", mirror: false };
};

/** heading (x, z) from an angle in degrees: 0 = +z (toward a camera placed on +z), 90 = +x */
export const headingDeg = (deg: number): V2 => [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
/** turn smoothly from one heading to another over [t0, t0 + dur] (shortest way round); feed it to facingFor and the
 *  drawing passes front -> three -> side on its own */
export const turnHeading = (from: V2, to: V2, t: number, t0: number, dur = 0.25): V2 => {
  const a0 = Math.atan2(from[0], from[1]); let a1 = Math.atan2(to[0], to[1]);
  while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a1 - a0 < -Math.PI) a1 += 2 * Math.PI;
  const a = a0 + (a1 - a0) * smooth((t - t0) / dur);
  return [Math.sin(a), Math.cos(a)];
};

// ---------------------------------------------------------------- gait (feet locked to distance)
/** metres travelled per full cycle (two steps) for the drawn stride: walk feet 8 px apart = 0.36 m -> ~0.75 m per
 *  cycle; run 12 px + flight -> ~1.3 m. Kids (legs 5 px) take ~0.6 of these. */
export const WALK_CYCLE_M = 0.75, RUN_CYCLE_M = 1.3;
/** cycle frame for a figure that has travelled `dist` metres: the planted foot stays put on the ground */
export const gaitFrame = (dist: number, run = false, steps: 4 | 8 = 8, kid = false) => {
  const cyc = (run ? RUN_CYCLE_M : WALK_CYCLE_M) * (kid ? 0.6 : 1);
  const k = Math.floor((dist / cyc) * steps);
  return ((k % steps) + steps) % steps;
};
/** typical speeds (m/s): stroll 0.9, walk 1.3, brisk 1.7, jog 2.6, run 4, sprint 6 (run frames from ~2.2) */
export const SPEED = { stroll: 0.9, walk: 1.3, brisk: 1.7, jog: 2.6, run: 4, sprint: 6 };

export type Travel = {
  pos: THREE.Vector3; heading: V2; dist: number; speed: number;
  moving: boolean; arrived: boolean; started: boolean;
  tArrive: number;                                             // absolute time of arrival
  since: number;                                               // seconds since arrival (< 0 while travelling)
  accel: number;                                               // -1 braking, 0 cruising, 1 speeding up
};
/** a figure walking a polyline (x, z) from time t0 at top speed `speed`, easing in over `accel` s and braking over the
 *  same at the end (trapezoid speed profile: nobody starts or stops at full speed). y = ground height (constant, or
 *  pass a function of x, z). Corners turn the heading instantly: round them with extra points. */
export const travel = (pts: V2[], t: number, o: { t0?: number; speed?: number; accel?: number; y?: number | ((x: number, z: number) => number) } = {}): Travel => {
  const t0 = o.t0 ?? 0, v = o.speed ?? SPEED.walk, ta0 = Math.max(0.01, o.accel ?? (v > 2.2 ? 0.45 : 0.3));
  const seg: number[] = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
  const a = v / ta0;
  let vp = v, ta = ta0;
  if (L < v * ta0) { vp = Math.sqrt(L * a); ta = vp / a; }     // too short to reach top speed: triangle profile
  const T = L > 0 ? 2 * ta + (L - vp * ta) / vp : 0;
  const tau = Math.min(Math.max(t - t0, 0), T);
  let s: number, sp: number, acc: number;
  if (tau < ta) { s = 0.5 * a * tau * tau; sp = a * tau; acc = 1; }
  else if (tau < T - ta) { s = 0.5 * a * ta * ta + vp * (tau - ta); sp = vp; acc = 0; }
  else { const r = T - tau; s = L - 0.5 * a * r * r; sp = a * r; acc = -1; }
  let i = 0, rest = s;
  while (i < seg.length - 1 && rest > seg[i]) { rest -= seg[i]; i++; }
  const A = pts[Math.min(i, pts.length - 1)], B = pts[Math.min(i + 1, pts.length - 1)], l = seg[i] ?? 1;
  const k = l > 0 ? clamp01(rest / l) : 0, x = A[0] + (B[0] - A[0]) * k, z = A[1] + (B[1] - A[1]) * k;
  const y = typeof o.y === "function" ? o.y(x, z) : o.y ?? 0;
  const hd: V2 = l > 0 ? [(B[0] - A[0]) / l, (B[1] - A[1]) / l] : [0, 1];
  const started = t >= t0, arrived = t >= t0 + T;
  return { pos: new THREE.Vector3(x, y, z), heading: hd, dist: s, speed: started && !arrived ? sp : 0, moving: started && !arrived, arrived, started, tArrive: t0 + T, since: t - (t0 + T), accel: started && !arrived ? acc : 0 };
};

/** the pose fields for a travelling figure: stride-locked frames, run frames above ~2.2 m/s, a forward lean while
 *  speeding up, and the weight of the stop (crouch 1 for ~0.1 s after arriving, 2 + 1 after a run) */
export const travelPose = (tr: Travel, o: { kid?: boolean; steps?: 4 | 8; runFrom?: number } = {}): Partial<Pose> => {
  const run = tr.speed > (o.runFrom ?? 2.2) || (tr.moving && tr.accel === 0 && tr.speed > (o.runFrom ?? 2.2) * 0.9);
  if (tr.moving) return { frame: gaitFrame(tr.dist, run, o.steps ?? 8, o.kid), steps: o.steps ?? 8, run, lean: tr.accel > 0 && tr.speed > 0.5 ? 1 : tr.accel < 0 && run ? -1 : 0 };
  if (tr.arrived && tr.since < 0.2) return { frame: -1, crouch: tr.since < 0.1 ? (run ? 2 : 1) : run ? 1 : 0 };
  return { frame: -1 };
};

// ---------------------------------------------------------------- idle life
/** exhale (1) for ~40 % of a 2.4-3.4 s breath, seeded per character: a 1 px rise and fall that keeps a standing
 *  figure alive. Calm = slow; after a run pass rate 2 (panting). */
export const breathAt = (seed: number, t: number, rate = 1) => {
  const period = (2.4 + hash(seed, 31)) / rate, ph = hash(seed, 32) * period;
  return ((t + ph) % period) / period > 0.6 ? 1 : 0;
};
/** an occasional glance: eyes off to one side for ~0.6 s every 3-6 s (front / three views); 0 most of the time */
export const glanceAt = (seed: number, t: number) => {
  const period = 3 + 3 * hash(seed, 41), ph = hash(seed, 42) * period, k = Math.floor((t + ph) / period);
  return ((t + ph) % period) < 0.6 ? (hash(seed, 43 + k) < 0.5 ? -1 : 1) : 0;
};
/** blink + breath + glance for a figure standing still */
export const idlePose = (seed: number, t: number, o: { glance?: boolean; rate?: number } = {}): Partial<Pose> =>
  ({ blink: blinkAt(seed, t), breath: breathAt(seed, t, o.rate ?? 1), gaze: o.glance === false ? 0 : glanceAt(seed, t) });

/** mouth flaps while a character speaks (on = inside the spoken words): irregular 7-9 fps, closed between syllables */
export const talkExpr = (seed: number, t: number, on: boolean, rest: Pose["expr"] = "neutral"): Pose["expr"] =>
  on && hash(seed, Math.floor(t * 8)) < 0.6 ? "talk" : rest;

// ---------------------------------------------------------------- keyed actions (pose-to-pose with holds)
/** a pose timeline: each key states only what CHANGES at time t (seconds); the result is every key up to t merged.
 *  This is how to block an action: write the key poses, hold each >= 0.2 s, add anticipation / settle keys around
 *  the big one. dy / dx (metres) are carried too; for smooth offsets use tween() instead. */
export type Key = { t: number; dy?: number; dx?: number } & Partial<Pose>;
export const keyed = (keys: Key[], t: number): Partial<Pose> & { dy?: number; dx?: number } => {
  const out: Partial<Pose> & { dy?: number; dx?: number } = {};
  for (const k of [...keys].sort((a, b) => a.t - b.t)) { if (k.t > t) break; const { t: _t, ...rest } = k; Object.assign(out, rest); }
  return out;
};
/** smooth value between keys [time, value] (smoothstep between neighbours) */
export const tween = (keys: [number, number][], t: number) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const [ta, a] = keys[i - 1], [tb, b] = keys[i];
    return a + (b - a) * smooth((t - ta) / (tb - ta));
  }
  return keys[keys.length - 1][1];
};

/** raise (or lower) an arm through the half-raised drawing: down -> mid -> up, ~2-3 frames each. both = two arms */
export const armTo = (t: number, t0: number, up: boolean, o: { both?: boolean; dur?: number } = {}): Pose["arm"] => {
  const u = (t - t0) / (o.dur ?? 0.2), seq: Pose["arm"][] = o.both ? ["down", "midBoth", "both"] : ["down", "mid", "up"];
  const i = u < 0 ? 0 : u < 1 ? 1 : 2;                         // start, the in-between, end
  return up ? seq[i] : seq[2 - i];
};
/** a wave: the arm swings between up and mid at 2 Hz (faster toggles read as flicker on a small sprite) */
export const waveArm = (t: number): Pose["arm"] => (Math.floor(t * 4) % 2 ? "mid" : "up");

/** a jump at t0: anticipation crouch (~5 f) -> take-off stretch -> arc -> landing squash (crouch 2 then 1) -> stand.
 *  Returns pose fields plus dy (metres above the ground). h = apex height, air = time in the air. */
export const jump = (t: number, t0: number, o: { h?: number; air?: number; arms?: boolean } = {}): Partial<Pose> & { dy: number; busy: boolean } => {
  const h = o.h ?? 0.35, air = o.air ?? 2 * Math.sqrt((2 * h) / 9.81), A = 0.17, tau = t - t0;
  if (tau < 0) return { dy: 0, busy: false };
  if (tau < A) return { dy: 0, crouch: tau < 0.07 ? 1 : 2, busy: true, arm: o.arms ? "down" : undefined };
  if (tau < A + air) { const x = (tau - A) / air; return { dy: 4 * h * x * (1 - x), crouch: x < 0.3 ? -1 : 0, busy: true, arm: o.arms ? (x < 0.6 ? "both" : "midBoth") : undefined }; }
  const l = tau - A - air;
  if (l < 0.1) return { dy: 0, crouch: 2, busy: true };
  if (l < 0.2) return { dy: 0, crouch: 1, busy: true };
  return { dy: 0, busy: false };
};

/** a startle at t0 (a bang, a surprise): no anticipation, a small hop with stretch + arms up + shock face, then a
 *  settle. Hold the shock face ~1 s so it reads. */
export const startle = (t: number, t0: number): Partial<Pose> & { dy: number } => {
  const tau = t - t0;
  if (tau < 0) return { dy: 0 };
  if (tau < 0.2) { const x = tau / 0.2; return { dy: 0.1 * 4 * x * (1 - x), crouch: -1, arm: "both", expr: "shock" }; }
  if (tau < 0.3) return { dy: 0, crouch: 1, arm: "midBoth", expr: "shock" };
  if (tau < 1.1) return { dy: 0, arm: tau < 0.45 ? "midBoth" : "down", expr: "shock" };
  return { dy: 0 };
};

/** a fall at t0 (tripped, knocked down, fainting): a beat of balance loss, then an ACCELERATING tip over (gravity),
 *  a 1-frame bounce, still. roll in radians for the billboard (mesh.userData.roll), dir = +1 falls toward screen
 *  right, -1 left. Cause -> fall -> still, always in that order and after any white-out has cleared. */
export const fall = (t: number, t0: number, o: { dir?: 1 | -1; dur?: number } = {}): { roll: number; crouch: number; arm: Pose["arm"]; expr?: Pose["expr"] } => {
  const tau = t - t0, dur = o.dur ?? 0.38, dir = o.dir ?? 1;
  if (tau < 0) return { roll: 0, crouch: 0, arm: "down" };
  if (tau < 0.12) return { roll: -dir * 0.06, crouch: 0, arm: "midBoth", expr: "shock" };            // the wobble
  const x = (tau - 0.12) / dur;
  if (x < 1) return { roll: -dir * (Math.PI / 2) * x * x, crouch: 0, arm: "both", expr: "shock" };    // accelerating
  if (x < 1.15) return { roll: -dir * (Math.PI / 2 - 0.06), crouch: 0, arm: "down", expr: "shock" };  // bounce
  return { roll: -dir * (Math.PI / 2), crouch: 0, arm: "down" };
};

/** small time offset per crowd member so a group never moves in perfect sync (unless the story needs it) */
export const stagger = (seed: number, spread = 0.25) => (hash(seed, 51) - 0.5) * 2 * spread;
