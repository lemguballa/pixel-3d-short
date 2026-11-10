"""Sound for "The Dancing Plague of 1518" (pixel-3d-short). Own synthesis only (numpy/scipy via dsp.py).
Timeline from src/videos/dancing/timing.ts (W, TOTAL) with the same shot anchors as Dancing.tsx.
Writes mix.wav, stem_voice/music/sfx.wav, stem_bed.wav (no voice, same limiter) and cues.md.
Tone: eerie, curious. The music follows the story: L03 "No music" is truly silent (only her feet); the council's
band (tabor drum, shawm, fiddle over a drone; our own Dorian dance tune) starts on "hires musicians", swells through
"four hundred", sags and dies at the collapse; the ban is a single church bell; the shrine is a soft hummed choir;
the explanation runs on a slow pulse; the end is the drone, a far shawm phrase and one stamp on "danced"."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st, modal

HERE = os.path.dirname(os.path.abspath(__file__))
# Remotion project root (this file: <project>/projects/<name>-short/audio/); override with REMOTION_PROJECT
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/dancing/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "townIso": at(1), "door": at(1, 4), "husband": at(2), "join": at(3), "doctors": at(4), "more": at(4, 8),
      "squareIso": at(5), "pull": at(6), "cityIso": at(7), "collapse": at(8), "ledger": at(8, 11), "stageEmpty": at(9),
      "road": at(9, 7), "statue": at(9, 12), "shoes": at(10), "still": at(10, 8), "what": at(11), "rye": at(12), "but": at(12, 9),
      "famine": at(13), "niche": at(13, 11), "yawn": at(14), "nightIso": at(15), "nightEnd": at(15, 9), "end": DUR}
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]
STARTS = s(W[1][11] - 4)                     # she starts to dance (Dancing.tsx "door": go)
FALL = s(W[8][5] - 6)                        # the collapse
STEP = s(W[15][15] - 2)                      # the last step, on "danced"
HIRES = s(W[5][9] - 2)                       # "hires musicians": the band starts
YAWN0 = s(W[14][13] - 22)


def buf():
    return np.zeros((2, N))


def env(n, a=0.02, r=0.02):
    e = np.ones(n); na, nr = max(1, ns(a)), max(1, ns(r))
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.minimum(e[-nr:], np.linspace(1, 0, nr)); return e


def seg(k, a=0.02, r=0.02, k2=None):
    t0, t1 = SH[k], nxt(k2 or k)
    return t0, t1 - t0, lambda x: x * env(x.shape[-1], a, r)


def place1(x, y, t0):
    i = ns(t0); j = min(len(x), i + len(y))
    if j > i: x[i:j] += y[:j - i]


# ---------------------------------------------------------------- sounds
def wind(dur, seed, lo=150, hi=900):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.6 + 0.4 * smooth_noise(n, r, 0.4)), r, 17, 1.0)


def stamp(r, hard=1.0):
    """a wooden-soled shoe on cobbles: knock + scuff"""
    t = tt(0.16)
    knock = bp(colored(len(t), r, -0.4), 250, 2600) * np.exp(-t / 0.012) * 1.6
    body = np.sin(2 * np.pi * r.uniform(110, 160) * t) * np.exp(-t / 0.025) * 0.6
    scuff = bp(colored(len(t), r, 0.1), 2000, 7000) * np.exp(-t / 0.04) * 0.25
    return fades((knock + body) * hard + scuff, 0.0005, 0.03)


def stamps(dur, seed, people=1, rate=2.2, jitter=0.12):
    """dancing feet: each person stamps on their own loose beat (not in sync)"""
    r = rng(seed); x = np.zeros(ns(dur + 0.3))
    for p in range(people):
        tq = r.uniform(0, 0.5); rt = rate * r.uniform(0.8, 1.25); g = r.uniform(0.4, 1.0) / max(1, people) ** 0.35
        while tq < dur:
            place1(x, stamp(r, r.uniform(0.6, 1.0)) * g, tq); tq += 1 / rt * r.uniform(1 - jitter, 1 + jitter)
    return widen(x[:ns(dur)], r, 9, 0.8)


def steps(dur, seed, rate=1.8, n=1):
    """ordinary walking on cobbles"""
    return stamps(dur, seed, n, rate, 0.05) * 0.6


def murmur(dur, seed, voices=10):
    """crowd murmur: band-limited babble (formant-like bands, slow syllabic AM)"""
    r = rng(seed); n = ns(dur); x = np.zeros(n)
    for v in range(voices):
        f = r.uniform(350, 1100)
        x += bp(colored(n, r, -0.2), f, f * 1.8) * np.clip(smooth_noise(n, r, r.uniform(3, 6)), 0, None) ** 1.5 * r.uniform(0.4, 1)
    return widen(lp(x, 2500), r, 13, 1.0)


def birds(dur, seed, rate=0.6):
    """sparrow chirps over the roofs"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(max(1, int(dur * rate))):
        i = r.uniform(0, max(0.01, dur - 0.8))
        for j in range(r.integers(2, 5)):
            d = r.uniform(0.04, 0.08); k = tt(d); f0 = r.uniform(3200, 4800)
            ch = np.sin(2 * np.pi * (f0 * k - r.uniform(8000, 16000) * k * k)) * np.sin(np.pi * k / d) ** 2
            place1(x, ch * r.uniform(0.3, 0.7), i + j * r.uniform(0.09, 0.14))
    return widen(x, r, 14, 1.0)


def larks(dur, seed):
    """a skylark's long warbling song, high and far"""
    r = rng(seed); t = tt(dur)
    f = 3400 + 900 * smooth_noise(len(t), r, 9) + 400 * np.sin(2 * np.pi * 23 * t)
    g = (smooth_noise(len(t), r, 6) > 0.0) * np.abs(np.sin(2 * np.pi * 11 * t))
    return widen(np.sin(2 * np.pi * np.cumsum(f) / SR) * g * 0.5, r, 12, 1.0)


def rustle(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, 0.1), 1800, 7500) * (0.2 + 0.8 * smooth_noise(n, r, 0.8) ** 2), r, 9, 1.0)


def crickets(dur, seed):
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for c in range(3):
        f, rate, ph = r.uniform(3800, 4700), r.uniform(2.2, 3.4), r.uniform(0, 6)
        gate = (np.sin(2 * np.pi * rate * t + ph) > 0.55) * (np.sin(2 * np.pi * 28 * t) > 0)
        x += np.sin(2 * np.pi * f * t) * gate * r.uniform(0.4, 0.8)
    return widen(lp(x, 6000), r, 12, 1.0)


def bell(f0=196.0, dur=7.0, seed=1):
    """church bell: inharmonic partials (hum, prime, tierce, quint, nominal) with long decays"""
    r = rng(seed)
    modes = [(f0 * 0.5, 0.5, 3.2), (f0, 0.8, 2.4), (f0 * 1.19, 0.6, 1.8), (f0 * 1.5, 0.35, 1.4), (f0 * 2.0, 0.7, 1.2), (f0 * 2.51, 0.25, 0.8), (f0 * 3.0, 0.2, 0.6), (f0 * 4.07, 0.12, 0.4)]
    x = modal(dur, modes, r) + 0.4 * hp(colored(ns(dur), r, 0), 1500) * np.exp(-tt(dur) / 0.01)
    return fades(x, 0.001, 0.8)


def door(seed):
    """old wooden door: creak + latch"""
    r = rng(seed); t = tt(0.9); f = 420 + 160 * np.sin(2 * np.pi * 0.9 * t)
    creak = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * t / 0.9) ** 2
    latch = np.pad(hp(colored(ns(0.05), r, 0), 1500) * np.exp(-tt(0.05) / 0.008), (0, len(t) - ns(0.05)))
    return fades(lp(creak, 3000) * 0.5 + latch, 0.005, 0.1)


def hammer(dur, seed, rate=2.5):
    """carpenters knocking the stage together, far"""
    r = rng(seed); x = np.zeros(ns(dur)); tq = r.uniform(0, 0.3)
    while tq < dur - 0.2:
        t = tt(0.2); y = modal(0.2, [(r.uniform(380, 520), 1, 0.03), (r.uniform(900, 1300), 0.5, 0.015)], r) + 0.5 * lp(colored(len(t), r, -1), 300) * np.exp(-t / 0.02)
        place1(x, y * r.uniform(0.5, 1), tq); tq += 1 / rate * r.uniform(0.7, 1.4)
    return widen(lp(x, 4000), r, 15, 0.8)


def thud(seed):
    """a body sinking onto cobbles: soft low thump + cloth"""
    r = rng(seed); t = tt(0.8)
    return fades(lp(colored(len(t), r, -1.4), 180) * np.exp(-t / 0.12) * 2 + 0.5 * bp(colored(len(t), r, 0), 1500, 6000) * np.exp(-t / 0.15), 0.004, 0.2)


def gasp(seed):
    """an onlooker's sharp breath (no words)"""
    r = rng(seed); t = tt(0.45)
    return fades(bp(colored(len(t), r, 0.2), 900, 4200) * np.sin(np.pi * t / 0.45) ** 0.7 * np.exp(-t / 0.3), 0.01, 0.08)


def scratch(dur, seed):
    """quill on parchment"""
    r = rng(seed); n = ns(dur)
    return bp(colored(n, r, 0.3), 2500, 7500) * (smooth_noise(n, r, 7) > 0.15) * 0.8


def crackle(dur, seed, rate=3):
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(int(dur * rate)):
        i = ns(r.uniform(0, dur - 0.02)); k = ns(0.004); x[i:i + k] += hp(colored(k, r, 0), 2000) * r.uniform(0.2, 1)
    return x


def room(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -1.0), 400) * 0.6, r, 20, 1.0)


# ---------------------------------------------------------------- music: our own Dorian dance tune, tabor, shawm, fiddle, drone
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
TUNE = [0, 2, 3, 5, 3, 2, 0, 2, 3, 9, 7, 5, 7, 9, 10, 12, 10, 9, 7, 5, 3, 2, 0, -2]   # D Dorian, 6/8, 4 bars of eighths
KEY = 62                                                                          # D4


def shawm(f, dur, bright=1.0, vib=0.006):
    """double reed: buzzy odd-heavy harmonics through a nasal formant"""
    t = tt(dur); ph = 2 * np.pi * np.cumsum(f * (1 + vib * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.25))) / SR
    x = sum(np.sin(m * ph) * (1 / m) ** (0.9 if m % 2 else 1.3) for m in range(1, 12))
    x = bp(x, 400, 3200) + 0.6 * bp(x, 1000, 1600) * bright
    return fades(np.tanh(1.6 * x) * np.minimum(1, t / 0.03), 0.003, 0.04)


def fiddle(f, dur):
    t = tt(dur); ph = 2 * np.pi * np.cumsum(f * (1 + 0.007 * np.sin(2 * np.pi * 5.6 * t))) / SR
    x = sum(np.sin(m * ph) / m for m in range(1, 14))
    return fades(lp(x, 2800) * np.minimum(1, t / 0.08), 0.01, 0.08)


def drone(f, dur, seed=1):
    """hurdy-gurdy-like drone: root + fifth, buzzy, slowly breathing"""
    r = rng(seed); t = tt(dur)
    x = np.zeros(len(t))
    for ff, a in [(f, 1.0), (f * 1.5, 0.6), (f * 2, 0.35)]:
        ph = 2 * np.pi * ff * t * (1 + 0.0015 * r.standard_normal())
        x += a * sum(np.sin(m * ph) / m ** 1.2 for m in range(1, 9))
    return lp(x, 1400) * (0.85 + 0.15 * smooth_noise(len(t), r, 0.3))


def tabor(r, accent=1.0):
    """tabor: a small snared drum: membrane thump + snare buzz"""
    t = tt(0.3)
    x = np.sin(2 * np.pi * (140 + 60 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.08) + 0.55 * bp(colored(len(t), r, 0), 1500, 6000) * np.exp(-t / 0.07)
    return fades(x * accent, 0.0005, 0.04)


def choir(f, dur, seed=1):
    """soft hummed 'ooh' pad: detuned saws through low formants"""
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for k in range(5):
        ph = 2 * np.pi * f * (1 + 0.004 * (k - 2)) * t
        x += sum(np.sin(m * ph + r.uniform(0, 6)) / m for m in range(1, 10))
    x = bp(x, 250, 500) + 0.4 * bp(x, 700, 900)
    return fades(x * np.minimum(1, t / 0.6), 0.2, 0.8)


def pluck(f, dur=0.9):
    t = tt(dur); x = sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * (3 + 2.5 * m)) / m for m in range(1, 8))
    return fades(x, 0.0008, 0.05)


def dance_band(b, t0, t1, eighth=0.2, level=0.0, shawm_on=True, fiddle_on=True, drum_on=True, seed=1, sag=None):
    """the council's band. sag = (t_start, t_end): tempo + pitch droop into silence (the collapse)"""
    r = rng(seed); tq = t0; i = 0
    while tq < t1 - 0.05:
        bend = 1.0; amp = 1.0
        if sag and tq > sag[0]:
            w = min(1, (tq - sag[0]) / (sag[1] - sag[0])); bend = 1 - 0.06 * w; amp = 1 - w
            if w >= 1: break
        n = TUNE[i % len(TUNE)]
        if shawm_on: place(b, pan(shawm(hz(KEY + n) * bend, eighth * 0.95), 0.18), tq, dbg(-12 + level) * amp)
        if drum_on:
            if i % 6 == 0: place(b, pan(tabor(r, 1.0), -0.15), tq, dbg(-10 + level) * amp)
            elif i % 6 == 3: place(b, pan(tabor(r, 0.6), -0.15), tq, dbg(-12 + level) * amp)
            elif i % 6 == 5: place(b, pan(tabor(r, 0.35), -0.15), tq, dbg(-16 + level) * amp)
        if fiddle_on and i % 6 == 0:
            root = 0 if (i // 12) % 2 == 0 else -2
            place(b, pan(fiddle(hz(KEY - 12 + root) * bend, eighth * 6.1), -0.3), tq, dbg(-20 + level) * amp)
        tq += eighth * (1 + (0.35 * min(1, (tq - sag[0]) / (sag[1] - sag[0])) if sag and tq > sag[0] else 0)); i += 1


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    t0, d, E = seg("hook", 0.4, 0.05); put(E(stamps(d, 1, 26, 2.3)), t0, -13, "dozens of feet stamping out of sync on cobbles")
    put(E(murmur(d, 2, 8) * 0.5 + wind(d, 3) * 0.4), t0, -22, "uneasy murmur, evening wind")
    t0, d, E = seg("townIso", 0.05, 0.05, "door"); put(E(birds(d, 4, 0.8) + wind(d, 5) * 0.4), t0, -19, "morning: sparrows, wind")
    put(steps(SH["door"] - t0, 6, 1.8, 3) * env(ns(SH["door"] - t0)), t0, -22, "a few passers-by")
    put(door(7), SH["door"] + 0.2, -18, "her door")
    put(steps(STARTS - SH["door"] - 0.3, 8, 1.7), SH["door"] + 0.5, -16, "she steps out")
    put(stamps(SH["join"] - STARTS, 9, 1, 2.0), STARTS, -12, "one woman dancing: her feet alone (no music)")
    t0, d, E = seg("husband", 0.05, 0.05); put(E(wind(d, 10) * 0.5 + birds(d, 11, 0.25)), t0, -21, "silence around her")
    t0, d, E = seg("join", 0.05, 0.05)
    g = np.linspace(0.25, 1, ns(d)); put(E(stamps(d, 12, 14, 2.2) * g), t0, -13, "more and more feet join")
    for k in range(5): put(door(13 + k), t0 + 0.3 + k * d / 6, -24, "doors opening")
    t0, d, E = seg("doctors", 0.1, 0.05); put(E(room(d, 18) + crackle(d, 19) * 0.3), t0, -26, "study: room tone, fire crackle")
    t0, d, E = seg("more", 0.01, 0.05); put(E(stamps(d, 20, 9, 2.6)), t0, -12, "dancing feet")
    t0, d, E = seg("squareIso", 0.05, 0.05); put(E(murmur(d, 21, 14) * 0.6 + stamps(d, 22, 20, 2.3)), t0, -15, "square: crowd, feet")
    put(hammer(min(d, HIRES - t0 + 0.5), 23), t0, -20, "carpenters building the stage")
    t0, d, E = seg("pull", 0.05, 0.05); put(E(stamps(d, 24, 16, 2.4) + murmur(d, 25, 10) * 0.5), t0, -14, "dancers at the stage, onlookers")
    t0, d, E = seg("cityIso", 0.05, 0.05); put(E(stamps(d, 26, 60, 2.4) + murmur(d, 27, 24) * 0.8), t0, -11, "hundreds of feet, the whole quarter")
    t0, d, E = seg("collapse", 0.05, 0.05)
    put(stamps(FALL - t0, 28, 8, 1.6) * env(ns(FALL - t0), 0.05, 0.4), t0, -15, "tired feet, slowing")
    put(thud(29), FALL + 0.35, -12, "a dancer sinks to the cobbles")
    put(gasp(30), FALL + 0.2, -22, "an onlooker gasps")
    put(E(wind(d, 31) * 0.6), t0, -22, "dusk wind")
    t0, d, E = seg("ledger", 0.1, 0.05); put(E(room(d, 32) + crackle(d, 33, 4) * 0.4), t0, -24, "clerk's room, candle")
    put(scratch(1.4, 34), t0 + 0.3, -25, "quill on parchment")
    t0, d, E = seg("stageEmpty", 0.05, 0.05); put(E(wind(d, 35) * 0.7), t0, -19, "empty square: wind")
    put(steps(d, 36, 1.6, 3), t0, -24, "people leaving")
    t0, d, E = seg("road", 0.05, 0.05); put(E(birds(d, 37, 0.5) + wind(d, 38) * 0.5 + steps(d, 39, 1.6, 4)), t0, -19, "the road out: birds, footsteps")
    t0, d, E = seg("statue", 0.2, 0.05, "shoes"); put(E(room(d, 40) * 1.2 + crackle(d, 41, 2) * 0.3), t0, -24, "chapel: still air, candles")
    t0, d, E = seg("still", 0.1, 0.05, "what"); put(E(birds(d, 42, 0.7) + wind(d, 43) * 0.4), t0, -19, "ordinary morning: sparrows")
    put(steps(SH["what"] - t0, 44, 1.8, 4) * env(ns(SH["what"] - t0), 0.1, 0.2), t0, -21, "people walking normally")
    t0, d, E = seg("rye", 0.1, 0.05); put(E(rustle(d, 45) + larks(d, 46) * 0.35), t0, -18, "rye rustling, a lark")
    t0, d, E = seg("but", 0.02, 0.05); put(E(stamps(d, 47, 6, 2.6)), t0, -13, "feet: dancing for days")
    t0, d, E = seg("famine", 0.1, 0.05); put(E(wind(d, 48) * 0.6 + murmur(d, 49, 3) * 0.25), t0, -20, "grey day, a few voices")
    t0, d, E = seg("niche", 0.05, 0.05); put(E(wind(d, 50) * 0.5 + steps(d, 51, 1.7, 3)), t0, -21, "square: passers-by")
    t0, d, E = seg("yawn", 0.1, 0.05); put(E(murmur(d, 52, 6) * 0.3 + wind(d, 53) * 0.3), t0, -24, "evening crowd, quiet")
    t0, d, E = seg("nightIso", 0.4, 1.5, "nightEnd"); put(E(crickets(d, 54) * 0.5 + wind(d, 55) * 0.5), t0, -22, "night: crickets, wind")
    ir = make_ir(1.6, 56)
    st1 = stamp(rng(57), 1.0); wet = convolve_st(np.pad(st1, (0, ns(1.8))), ir)
    put(pan(np.pad(st1, (0, ns(1.8))), 0.05) + 0.5 * wet, STEP + 0.12, -9, "one stamp on 'danced', echoing")
    return b, cues


def music_track():
    b = buf()
    # hook: drone + a far, slightly off shawm phrase of the tune + a slow tabor (eerie)
    t1 = SH["townIso"]
    place(b, widen(drone(hz(KEY - 24), t1 + 1.0, 1) * env(ns(t1 + 1.0), 1.0, 1.5), rng(1), 17, 1.0), 0.0, dbg(-14))
    dance_band(b, 0.6, t1 - 0.3, 0.26, -8, fiddle_on=False, seed=2)
    # L02: a thin drone that fades out before "No music." (L03 has none at all)
    d2 = SH["husband"] - t1 - 0.3
    place(b, widen(drone(hz(KEY - 24), d2, 3) * np.linspace(0.6, 0, ns(d2)) ** 1.5, rng(3), 17, 1.0), t1, dbg(-18))
    # L04: neighbours join: a low pulse (tabor alone, distant) with the drone creeping back
    t0, d = SH["join"], SH["doctors"] - SH["join"]
    place(b, widen(drone(hz(KEY - 24), d, 4) * np.linspace(0, 0.8, ns(d)), rng(4), 17, 1.0), t0, dbg(-17))
    r = rng(5); tq = t0 + 0.3
    while tq < t0 + d - 0.2: place(b, pan(tabor(r, 0.5), -0.1), tq, dbg(-20)); tq += 0.62
    # doctors: dry plucks; "More dancing" = a tabor flourish + a shawm trill
    t0 = SH["doctors"]
    for i, n in enumerate([0, 7, 3, 5, 0]): place(b, pan(pluck(hz(KEY - 12 + n)), 0.2), t0 + 0.3 + i * 0.55, dbg(-17))
    t0 = SH["more"]
    r = rng(6)
    for i in range(6): place(b, pan(tabor(r, 0.5 + 0.1 * i), -0.15), t0 + i * 0.07, dbg(-12))
    for i in range(6): place(b, pan(shawm(hz(KEY + 12 + (2 if i % 2 else 0)), 0.07), 0.2), t0 + 0.45 + i * 0.07, dbg(-14))
    # the band: from "hires musicians" through the square and the whole quarter, sagging into silence at the collapse
    dance_band(b, HIRES, SH["cityIso"], 0.2, -3, seed=7)
    dance_band(b, SH["cityIso"], FALL + 1.6, 0.17, -1, seed=8, sag=(FALL - 1.2, FALL + 0.3))
    place(b, widen(drone(hz(KEY - 24), FALL + 0.3 - SH["squareIso"], 9) * env(ns(FALL + 0.3 - SH["squareIso"]), 0.5, 1.2), rng(9), 17, 1.0), SH["squareIso"], dbg(-19))
    # after the collapse: a low held note under the ledger
    t0, d = FALL + 1.0, SH["stageEmpty"] - FALL - 1.0
    place(b, widen(drone(hz(KEY - 24), d, 10) * env(ns(d), 1.0, 0.5) * 0.7, rng(10), 17, 1.0), t0, dbg(-21))
    # the ban: one church bell, then the road: the bell again, far, and a soft drone walking
    place(b, widen(bell(147, 7.0, 11), rng(11), 20, 1.0), SH["stageEmpty"] + 0.15, dbg(-11))
    t0, d = SH["road"], SH["statue"] - SH["road"]
    place(b, widen(drone(hz(KEY - 24), d, 12) * env(ns(d), 0.4, 0.4) * 0.6, rng(12), 17, 1.0), t0, dbg(-21))
    # shrine: a hummed choir chord (Dm -> Bb -> F -> C ... ), resolving on "the dancing stops"
    t0, t1 = SH["statue"], SH["still"] + 1.8
    chords = [[50, 57, 62, 65], [46, 53, 58, 62], [41, 53, 57, 60], [48, 55, 60, 64]]
    seglen = (SH["still"] - t0) / 3
    for i, ch in enumerate(chords[:3]):
        for k, m in enumerate(ch): place(b, pan(choir(hz(m), seglen + 0.9, 20 + i * 4 + k), 0.25 * (k - 1.5)), t0 + i * seglen, dbg(-21))
    for k, m in enumerate([50, 57, 62, 66]): place(b, pan(choir(hz(m), 3.0, 40 + k), 0.25 * (k - 1.5)), SH["still"], dbg(-21))
    # "So what caused it?": one low tabor hit + a plucked question
    place(b, pan(tabor(rng(13), 1.0), 0.0), SH["what"] + 0.05, dbg(-12))
    for i, n in enumerate([0, 3, 7, 8]): place(b, pan(pluck(hz(KEY + n)), 0.15), SH["what"] + 0.25 + i * 0.22, dbg(-19))
    # explanation: slow pulse + drone; at "But" the dance tune flickers back for a moment
    t0, t1 = SH["rye"], SH["yawn"]
    place(b, widen(drone(hz(KEY - 24), t1 - t0, 14) * env(ns(t1 - t0), 0.8, 0.6), rng(14), 17, 1.0), t0, dbg(-21))
    r = rng(15); tq = t0 + 0.4
    while tq < t1 - 0.3: place(b, pan(tabor(r, 0.45), -0.1), tq, dbg(-21)); tq += 0.75
    dance_band(b, SH["but"] + 0.05, SH["famine"] - 0.2, 0.2, -9, fiddle_on=False, seed=16)
    # yawn: a tiny falling three-note pluck each time a yawn passes
    for i in range(6):
        y = YAWN0 + i * 9 / FPS
        if i % 2 == 0:
            for j, n in enumerate([7, 5, 0]): place(b, pan(pluck(hz(KEY + 12 + n), 0.5), -0.2 + 0.08 * i), y + j * 0.12, dbg(-23))
    # night: drone + a far shawm phrase; silence before the last stamp; the drone rings out after
    t0 = SH["nightIso"]
    place(b, widen(drone(hz(KEY - 24), DUR - t0, 17) * env(ns(DUR - t0), 1.2, 1.8), rng(17), 17, 1.0), t0, dbg(-18))
    for i, n in enumerate(TUNE[:9]): place(b, pan(shawm(hz(KEY + n), 0.36, 0.6), 0.3), t0 + 0.8 + i * 0.36, dbg(-24))
    return b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/dancing-short/voice/words.json"))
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
    v, sr = read_wav(P + "projects/dancing-short/voice/voice.wav"); assert sr == SR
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
