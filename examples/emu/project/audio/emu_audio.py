"""Sound for "The Emu War" (pixel-3d-short). Own synthesis only (numpy/scipy via dsp.py).
Timeline from src/videos/emu/timing.ts (W, LE, TOTAL) with the same shot anchors as Emu.tsx.
Writes mix.wav, stem_voice/music/sfx.wav, stem_bed.wav (no voice, same limiter) and cues.md.
Tone: deadpan comedy. A small mock-heroic march (snare, oom-pah tuba, brass) that keeps deflating; real sounds
(Lewis gun bursts at ~9 rounds/s, a 1930s four-cylinder truck, emu drumming = their real low booming call)."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav

HERE = os.path.dirname(os.path.abspath(__file__))
# Remotion project root (this file: <project>/projects/<name>-short/audio/); override with REMOTION_PROJECT
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/emu/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "belt": at(1), "porch": at(2), "arrive": at(3), "damIso": at(4), "fire": at(5), "stare": at(5, 7),
      "bolt": at(6), "chase": at(7), "ditch": at(8), "scatter": at(9), "peek": at(10), "camp": at(11), "report": at(11, 10),
      "medal": at(12), "farmIso": at(13), "sunset": at(14), "walkoff": at(15), "end": DUR}
FIRE1 = (s(W[5][1] - 1), s(W[5][8] - 2))          # same windows as Emu.tsx
FIRE2 = (s(W[9][8] + 2), s(W[9][13] + 6))
BURST = s(W[9][13] - 4)
JAM = s(W[5][8] - 2)
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]


def buf():
    return np.zeros((2, N))


def env(n, a=0.02, r=0.02):
    e = np.ones(n); na, nr = max(1, ns(a)), max(1, ns(r))
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.minimum(e[-nr:], np.linspace(1, 0, nr)); return e


def seg(k, a=0.02, r=0.02):
    t0, t1 = SH[k], nxt(k)
    return t0, t1 - t0, lambda x: x * env(x.shape[-1], a, r)


# ---------------------------------------------------------------- sounds
def wind(dur, seed, lo=150, hi=900):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.6 + 0.4 * smooth_noise(n, r, 0.4)), r, 17, 1.0)


def wheat(dur, seed):
    """dry wheat rustling in gusts"""
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, 0.1), 2000, 8000) * (0.25 + 0.75 * smooth_noise(n, r, 0.7) ** 2), r, 9, 1.0)


def rustle(seed, dur=0.6):
    r = rng(seed); t = tt(dur)
    return fades(bp(colored(len(t), r, 0.2), 1500, 7000) * (np.abs(np.sin(2 * np.pi * 9 * t)) ** 2) * np.sin(np.pi * t / dur), 0.01, 0.05)


def magpie(dur, seed, rate=0.4):
    """warbling bird calls (fluting, gliding), sparse"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(max(1, int(dur * rate))):
        i = ns(r.uniform(0, max(0.01, dur - 1.0)))
        for j in range(r.integers(3, 6)):
            n2 = ns(r.uniform(0.08, 0.16)); k = np.arange(n2) / SR
            f0 = r.uniform(1100, 2400); ch = np.sin(2 * np.pi * (f0 * k + r.uniform(-1500, 1500) * k * k)) * np.abs(np.sin(np.pi * k / k[-1])) ** 1.5
            ii = i + ns(j * r.uniform(0.12, 0.2))
            if ii + n2 < len(x): x[ii:ii + n2] += ch * r.uniform(0.4, 0.8)
    return widen(x, r, 14, 1.0)


def drum(seed, n=4, gap=0.32):
    """emu drumming: a low resonant boom repeated (their real call, ~60-90 Hz)"""
    r = rng(seed); x = np.zeros(ns(n * gap + 0.8))
    for j in range(n):
        t = tt(0.5); f = r.uniform(62, 82)
        b = np.sin(2 * np.pi * f * t + 2 * np.sin(2 * np.pi * 7 * t)) * np.exp(-t / 0.16) * np.minimum(1, t / 0.03)
        b += 0.3 * lp(colored(len(t), r, -1), 300) * np.exp(-t / 0.08)
        place1(x, b * (0.7 + 0.3 * r.random()), j * gap * r.uniform(0.9, 1.1))
    return fades(lp(x, 500), 0.005, 0.1)


def place1(x, y, t0):
    i = ns(t0); j = min(len(x), i + len(y)); x[i:j] += y[:j - i]


def feet(dur, seed, rate=14, lo=200, hi=1600):
    """many birds running on dry ground: dense soft thuds"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(int(dur * rate)):
        i = ns(r.uniform(0, max(0.01, dur - 0.1))); n2 = ns(0.06); k = np.arange(n2)
        x[i:i + n2] += bp(colored(n2, r, -0.5), lo, hi) * np.exp(-k / ns(0.015)) * r.uniform(0.3, 1)
    return widen(x, r, 7, 0.6)


def shot(r):
    """one round: sharp crack + low thump + short tail"""
    t = tt(0.35)
    crack = hp(colored(len(t), r, 0.3), 1200) * np.exp(-t / 0.006)
    thump = lp(colored(len(t), r, -1.2), 220) * np.exp(-t / 0.05) * 2.2
    tail = bp(colored(len(t), r, -0.4), 300, 2500) * np.exp(-t / 0.09) * 0.4
    return fades(crack + thump + tail, 0.0005, 0.05)


def burst(dur, seed, rps=9.5):
    """Lewis gun burst: ~550-600 rounds per minute"""
    r = rng(seed); x = np.zeros(ns(dur + 0.6)); tq = 0.0
    while tq < dur:
        place1(x, shot(r) * r.uniform(0.8, 1.0), tq); tq += 1 / rps * r.uniform(0.93, 1.07)
    return widen(x, r, 23, 0.9)


def clank(seed, f0=None):
    r = rng(seed); t = tt(0.9); f0 = f0 or r.uniform(500, 800)
    x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in [(f0, 0.12), (f0 * 2.7, 0.06), (f0 * 4.1, 0.04)])
    return fades(lp(x + 0.5 * hp(colored(len(t), r, 0), 2000) * np.exp(-t / 0.01), 5000), 0.001, 0.2)


def engine(dur, seed, rpm0=900, rpm1=900, load=0.5):
    """1930s four-cylinder: low firing pulses (rpm/30 Hz) + exhaust noise + rattle"""
    r = rng(seed); t = tt(dur); rpm = rpm0 + (rpm1 - rpm0) * (t / max(dur, 1e-3))
    fire = rpm / 30.0; ph = 2 * np.pi * np.cumsum(fire) / SR
    pulses = (0.5 + 0.5 * np.cos(ph)) ** 6
    body = lp(pulses * (0.6 + 0.4 * colored(len(t), r, -0.8)), 380) * 2.0
    exhaust = bp(colored(len(t), r, -0.3), 120, 900) * pulses * load
    rattle = hp(colored(len(t), r, 0), 2500) * (pulses > 0.7) * 0.08
    return widen(body + exhaust + rattle, r, 8, 0.5)


def bumps(dur, seed):
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.1
    while tq < dur - 0.3:
        t = tt(0.3); y = lp(colored(len(t), r, -1.0), 180) * np.exp(-t / 0.06) + 0.3 * clank(int(tq * 100) + seed, r.uniform(300, 600))[:len(t)]
        place1(x, y * r.uniform(0.5, 1), tq); tq += r.uniform(0.18, 0.45)
    return widen(x, r, 6, 0.4)


def thud(seed, dur=1.2):
    r = rng(seed); t = tt(dur)
    return widen(fades(lp(colored(len(t), r, -1.4), 160) * np.exp(-t / 0.18) * 2 + 0.4 * np.pad(clank(seed, 260), (0, len(t)))[:len(t)] * np.exp(-t / 0.3), 0.002, 0.3), r, 12, 0.8)


def crickets(dur, seed):
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for c in range(3):
        f, rate, ph = r.uniform(3800, 4700), r.uniform(2.2, 3.4), r.uniform(0, 6)
        gate = (np.sin(2 * np.pi * rate * t + ph) > 0.55) * (np.sin(2 * np.pi * 28 * t) > 0)
        x += np.sin(2 * np.pi * f * t) * gate * r.uniform(0.4, 0.8)
    return widen(lp(x, 6000), r, 12, 1.0)


def creak(seed, dur=1.6):
    """windmill: slow metallic squeak"""
    r = rng(seed); t = tt(dur); f = 900 + 140 * np.sin(2 * np.pi * 0.7 * t)
    return fades(np.sin(2 * np.pi * np.cumsum(f) / SR) * (np.sin(np.pi * t / dur) ** 3) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t)), 0.05, 0.2)


def scratch(dur, seed):
    r = rng(seed); n = ns(dur)
    return bp(colored(n, r, 0.3), 2500, 7000) * (smooth_noise(n, r, 6) > 0.1) * 0.8


def clock(dur, rate=1.0, seed=7):
    x = np.zeros(ns(dur)); tq = 0.2; k = 0
    while tq < dur - 0.1:
        i = ns(tq); n2 = ns(0.03); kk = np.arange(n2)
        x[i:i + n2] += np.sin(2 * np.pi * (2600 if k % 2 else 2100) * kk / SR) * np.exp(-kk / ns(0.006))
        tq += 1 / rate; k += 1
    return x


def ting(f=2400, dur=1.5):
    t = tt(dur); return fades((np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.15)) * np.exp(-t / 0.5), 0.001, 0.2)


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    t0, d, E = seg("hook", 0.3, 0.05); put(E(wind(d, 1) + 0.6 * wheat(d, 2)), t0, -16, "wind in the wheat")
    rise = s(W[0][5] - 8)
    for k in range(7): put(rustle(10 + k, 0.4), rise + k * 0.13, -24, "wheat rustle: heads popping up")
    put(drum(3, 3), rise + 0.9, -14, "emu drumming (their real call)")
    t0, d, E = seg("belt", 0.05, 0.05); put(E(feet(d, 4, 40) + 0.5 * wind(d, 5)), t0, -15, "thousands of feet, wind")
    put(drum(6, 4, 0.28), t0 + 0.8, -18, "emu drumming")
    t0, d, E = seg("porch", 0.05, 0.05); put(E(wind(d, 7) * 0.6 + magpie(d, 8, 0.5)), t0, -17, "farm: wind, birds")
    put(creak(9), t0 + 0.4, -26, "windmill creak")
    t0, d, E = seg("arrive", 0.05, 0.05)
    put(E(engine(d, 11, 1100, 650, 0.6)), t0, -13, "truck engine slowing")
    put(fades(bp(colored(ns(1.0), rng(12), 0), 2000, 6000) * np.exp(-tt(1.0) / 0.3), 0.01, 0.1), t0 + d * 0.42, -24, "brake squeal")
    put(clank(13, 420), t0 + d * 0.55, -20, "door")
    t0, d, E = seg("damIso", 0.05, 0.05); put(E(wind(d, 14) * 0.5 + feet(d, 15, 8) + magpie(d, 16, 0.3)), t0, -17, "dam: footsteps, birds")
    t0, d, E = seg("fire", 0.02, 0.01)
    put(E(wind(d, 17) * 0.5), t0, -20, "wind")
    put(burst(FIRE1[1] - FIRE1[0], 18), FIRE1[0], -6, "Lewis gun burst")
    put(feet(min(d, 2.5), 19, 50), FIRE1[0] + 0.15, -15, "the flock scatters")
    put(clank(20, 650), JAM, -9, "the gun jams: clunk")
    t0, d, E = seg("stare", 0.01, 0.05); put(E(wind(d, 21) * 0.4 + crickets(d, 22) * 0.3), t0, -24, "silence: wind, one cricket")
    put(drum(23, 2, 0.4), t0 + d * 0.45, -16, "the emu drums once")
    t0, d, E = seg("bolt", 0.05, 0.05); put(E(engine(d, 24, 800, 1300, 0.5)), t0, -14, "engine idle, revving")
    for k in range(3): put(clank(25 + k, 700 + k * 60), t0 + 0.3 + k * 0.35, -20, "bolting the gun")
    t0, d, E = seg("chase", 0.05, 0.05)
    put(E(engine(d, 28, 1700, 1900, 0.9) + 0.6 * bumps(d, 29)), t0, -11, "truck flat out, bumps")
    put(E(feet(d, 30, 30)), t0, -19, "emus running")
    tq = s(W[7][6] - 2)
    while tq < t0 + d - 0.4:
        put(burst(0.35, int(tq * 10)), tq, -12, "short burst (can't aim)"); tq += 0.75
    t0, d, E = seg("ditch", 0.01, 0.05)
    put(thud(31), t0, -9, "truck lands in the ditch")
    put(E(wind(d, 32) * 0.6), t0, -20, "wind")
    put(fades(hp(colored(ns(2.2), rng(33), 0.2), 3000) * np.exp(-tt(2.2) / 1.0), 0.01, 0.3), t0 + 0.4, -26, "radiator hiss")
    t0, d, E = seg("scatter", 0.05, 0.05)
    put(E(wind(d, 34) * 0.5 + magpie(d, 35, 0.2)), t0, -20, "open paddock")
    put(burst(FIRE2[1] - FIRE2[0], 36), FIRE2[0], -9, "burst (diagram)")
    put(feet(3.0, 37, 45) * np.exp(-tt(3.0) / 1.2), BURST, -14, "flock shatters, feet fading")
    t0, d, E = seg("peek", 0.05, 0.05); put(E(wheat(d, 38) * 0.6 + wind(d, 39) * 0.4), t0, -20, "wheat")
    put(rustle(40, 0.5), t0 + 0.2, -18, "peek rustle"); put(rustle(41, 0.5), s(W[10][9] - 4), -16, "ducks: rustle")
    t0, d, E = seg("camp", 0.05, 0.05)
    half = d / 2
    for k in range(2):
        put(magpie(half * 0.5, 42 + k, 1.0) * env(ns(half * 0.5), 0.1, 0.2), t0 + k * half, -20, "day: birds")
        put(crickets(half * 0.5, 44 + k) * env(ns(half * 0.5), 0.2, 0.1), t0 + k * half + half * 0.5, -24, "night: crickets")
    t0, d, E = seg("report", 0.05, 0.05); put(E(wind(d, 46) * 0.4), t0, -22, "camp wind")
    put(scratch(1.6, 47), t0 + 0.3, -24, "pen scratching the tally")
    put(drum(48, 2, 0.35), s(W[11][23] - 6), -20, "emu drums behind him")
    t0, d, E = seg("medal", 0.05, 0.05); put(clock(d, 1.0, 49) * env(ns(d), 0.1, 0.1), t0, -27, "parliament clock")
    put(ting(2600), t0 + 0.25, -24, "medal glint")
    t0, d, E = seg("farmIso", 0.05, 0.05); put(E(wind(d, 50) * 0.6 + magpie(d, 51, 0.4)), t0, -18, "farm years later")
    put(creak(52), t0 + 1.0, -26, "windmill")
    t0 = SH["sunset"]; d = DUR - t0; put(wind(d, 53) * env(ns(d), 0.5, 1.5) + 0.4 * crickets(d, 54) * env(ns(d), 1.5, 1.5), t0, -20, "evening wind, crickets")
    put(drum(55, 4, 0.33), t0 + 1.2, -14, "emu drumming at sunset")
    t0 = SH["walkoff"]; put(rustle(56, 1.2), t0 + 0.8, -20, "walks into the wheat")
    return b, cues


# ---------------------------------------------------------------- music: a little mock-heroic march that keeps deflating
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def brass(f, dur, bright=1.0):
    t = tt(dur)
    x = sum(np.sin(2 * np.pi * f * m * t + 0.3 * m) * (1 / m) ** (1.3 - 0.4 * bright) for m in range(1, 9))
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.3)
    x = lp(x, 900 + 2200 * bright)
    return fades(x * np.minimum(1, t / 0.04) * np.exp(-t / (dur * 2.5)) * vib, 0.003, 0.05)


def tuba(f, dur):
    t = tt(dur); x = sum(np.sin(2 * np.pi * f * m * t) / m ** 1.6 for m in range(1, 5))
    return fades(lp(x, 500) * np.minimum(1, t / 0.02) * np.exp(-t / 0.25), 0.002, 0.04)


def snare(r, roll=False):
    t = tt(0.25 if not roll else 0.06)
    x = bp(colored(len(t), r, 0.1), 1500, 7000) * np.exp(-t / (0.06 if not roll else 0.02)) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.03)
    return fades(x, 0.0005, 0.02)


def kick(r):
    t = tt(0.3); return fades(np.sin(2 * np.pi * (55 + 60 * np.exp(-t / 0.03)) * t) * np.exp(-t / 0.12), 0.0005, 0.03)


def sad_trombone(dur=2.2, root=58):
    """four falling notes, the last one sagging"""
    x = np.zeros(ns(dur + 0.5)); notes = [root + 3, root + 2, root + 1, root]
    for i, m in enumerate(notes):
        d = 0.42 if i < 3 else dur - 1.26
        t = tt(d); f = hz(m) * (1 - (0.03 * (t / d) if i == 3 else 0)) * (1 + 0.012 * np.sin(2 * np.pi * 6 * t) * (i == 3))
        y = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k ** 1.1 for k in range(1, 7))
        place1(x, fades(lp(y, 1400) * np.minimum(1, t / 0.05), 0.01, 0.06), i * 0.42)
    return x


MARCH = [0, 4, 7, 12, 11, 7, 9, 7,   5, 9, 12, 9, 7, 4, 2, 4]          # our own 2-bar tune (scale degrees, semitones)


def march(b, t0, t1, bpm, key, level=0.0, melody=True, drums=True, seed=1):
    r = rng(seed); beat = 60 / bpm; n = int((t1 - t0) / (beat / 2))
    for i in range(n):
        tq = t0 + i * beat / 2
        if tq > t1 - 0.05: break
        if i % 2 == 0:
            bi = i // 2
            place(b, pan(tuba(hz(key - 24 + (0 if bi % 2 == 0 else 7)), beat * 0.9), -0.1), tq, dbg(-8 + level))
            if drums:
                if bi % 2 == 1: place(b, pan(snare(r), 0.15), tq, dbg(-13 + level))
                else: place(b, kick(r)[None].repeat(2, 0), tq, dbg(-12 + level))
        elif drums: place(b, pan(snare(r, True), 0.15), tq, dbg(-24 + level))
        if melody:
            m = MARCH[i % len(MARCH)]
            place(b, pan(brass(hz(key + m), beat * 0.48, 0.8), 0.12), tq, dbg(-13 + level))


def roll(b, t0, dur, level=-14, seed=3, crescendo=True):
    r = rng(seed); tq = 0.0
    while tq < dur:
        g = (tq / dur if crescendo else 1.0) * 0.8 + 0.2
        place(b, pan(snare(r, True) * g, 0.15), t0 + tq, dbg(level)); tq += 0.045


def music_track():
    b = buf()
    # hook: the march starts proud, then the heads pop up and it stops dead; "did not go well" = sad trombone
    stop = s(W[0][5] - 2)
    march(b, 0.25, stop, 112, 58, -1)
    place(b, pan(sad_trombone(1.9, 55), 0.0), s(W[0][7]), dbg(-11))
    # setting: march again, proud (belt, porch, arrive)
    march(b, SH["belt"], SH["damIso"] - 0.1, 112, 58, -2, seed=2)
    # ambush: a quiet snare roll building to the burst, then silence at the jam
    roll(b, SH["damIso"] + 0.3, FIRE1[0] - SH["damIso"] - 0.3, -18)
    # bolt + chase: faster, cheekier march
    march(b, SH["bolt"] + 0.3, SH["ditch"] - 0.05, 138, 60, -2, seed=4)
    # ditch: sad trombone after "unluckily"
    place(b, pan(sad_trombone(2.4, 53), 0.0), s(W[8][12]) + 0.2, dbg(-12))
    # explanation: light plucks (no drums)
    march(b, SH["scatter"] + 0.2, SH["camp"] - 0.1, 104, 62, -6, melody=True, drums=False, seed=5)
    # camp + report: slow drum only, then a tiny mock fanfare on the medal
    march(b, SH["camp"] + 0.2, SH["medal"] - 0.1, 84, 55, -8, melody=False, seed=6)
    for i, m in enumerate([0, 4, 7, 12]): place(b, pan(brass(hz(67 + m), 0.22 if i < 3 else 0.9, 1.0), 0.1), SH["medal"] + 0.3 + i * 0.18, dbg(-15))
    # farm + ending: the march tune slow and warm, no drums; last chord rings out
    march(b, SH["farmIso"] + 0.2, SH["walkoff"] + 0.5, 76, 58, -6, drums=False, seed=7)
    end = SH["walkoff"] + 0.6
    for m in (46, 53, 58, 62, 65): place(b, pan(brass(hz(m), DUR - end, 0.5), 0.1 * (m % 3 - 1)), end, dbg(-17))
    return b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/emu-short/voice/words.json"))
    e = np.zeros(N)
    for x in w:
        a, z = ns(x["s"] + VO), ns(x["e"] + VO); e[max(0, a):min(N, z)] = 1
    k = ns(0.12); e = np.convolve(e, np.ones(k) / k, "same") > 0.01
    h = np.hanning(ns(0.25)); return np.clip(np.convolve(e.astype(float), h / h.sum(), "same"), 0, 1)


def limiter(x, ceil_db=-1.5, rel=0.08):
    from scipy.ndimage import minimum_filter1d
    c = dbg(ceil_db); g = np.minimum(1, c / np.maximum(np.abs(x).max(0), 1e-9))
    g = minimum_filter1d(g, ns(0.004) * 2 + 1)
    out = np.empty_like(g); cur = 1.0; k = np.exp(-1 / ns(rel))
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * k; out[i] = cur
    return x * out


def main():
    v, sr = read_wav(P + "projects/emu-short/voice/voice.wav"); assert sr == SR
    voice = buf(); place(voice, v[0] if v.shape[0] == 1 else v, VO)
    voice *= dbg(-17.0 - integrated(voice))
    sfx, cues = sfx_track(); sfx *= dbg(-29.0 - integrated(sfx))
    mus = music_track(); mus *= dbg(-28.0 - integrated(mus))
    duck = speech_env()
    mus *= 1 - (1 - dbg(-8)) * duck
    sfx *= 1 - (1 - dbg(-6)) * duck
    trim = dbg(-15.0 - integrated(voice + mus + sfx))
    voice, mus, sfx = voice * trim, mus * trim, sfx * trim
    full = limiter(voice + mus + sfx); bed = limiter(mus + sfx)
    for name, x in [("mix", full), ("stem_voice", voice), ("stem_music", mus), ("stem_sfx", sfx), ("stem_bed", bed)]:
        write_wav(os.path.join(HERE, name + ".wav"), x)
    with open(os.path.join(HERE, "cues.md"), "w") as f:
        f.write("# Cues (s, event, level dB)\n\n" + "\n".join(f"- {t:6.2f}  {w}  ({d})" for t, w, d in sorted(cues)) + "\n")
    print(f"mix {integrated(full):.1f} LUFS, TP {true_peak(full):.1f} dBTP, {full.shape[1] / SR:.2f} s; bed {integrated(bed):.1f} LUFS")


if __name__ == "__main__":
    main()
