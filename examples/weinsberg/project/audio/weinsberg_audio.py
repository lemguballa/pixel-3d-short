"""Sound for "The Women of Weinsberg" (1140), pixel-3d-short. Own synthesis only (dsp.py).
Timeline from src/videos/weinsberg/timing.ts with the same shot anchors and events as Weinsberg.tsx. Writes mix.wav,
stems, stem_bed.wav and cues.md. Tone: a warm, wry legend. Real sounds: winter wind, crows, a camp (brazier, banners,
soldiers murmuring, mail jingling), frozen ground underfoot, the castle gate's creak and boom, many feet on the hill
path with breath of effort, a quill on parchment, summer birds and crickets at the ruin. Music: our own medieval-
flavoured score in D Dorian: a fifth drone, a recorder-like melody, lute plucks; the "loyal wives" tune (A D E F E D)
on the hook, fuller on the descent, slow and warm at the end; a deadpan pluck sting on "luggage"; a low swell under
the dolly zoom; quiet under the grave lines."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/weinsberg/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "setIso": at(2), "king": at(3), "yard": at(4), "envoy": at(5), "agree": at(6), "gate": at(7),
      "descendIso": at(8), "kingDZ": at(8, 11), "brother": at(9), "laugh": at(10), "luggage": at(11), "scribe": at(13),
      "ruinIso": at(14), "final": at(15), "end": DUR}
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]
# events: same frames as Weinsberg.tsx
GATE_OPEN = s(W[7][3] - 8)
CRASH_AT = s(W[12][2] - 3)
LAUGH_AT = s(W[10][3] - 3)


def buf():
    return np.zeros((2, N))


def env(n, a=0.02, r=0.02):
    e = np.ones(n); na, nr = max(1, ns(a)), max(1, ns(r))
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.minimum(e[-nr:], np.linspace(1, 0, nr)); return e


def seg(k, a=0.02, r=0.02):
    t0, t1 = SH[k], nxt(k)
    return t0, t1 - t0, lambda x: x * env(x.shape[-1], a, r)


def place1(x, y, t0):
    i = ns(t0); j = min(len(x), i + len(y))
    if j > i: x[i:j] += y[:j - i]


# ---------------------------------------------------------------- ambience (from the earlier shorts)
def wind(dur, seed, lo=150, hi=900):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.6 + 0.4 * smooth_noise(n, r, 0.4)), r, 17, 1.0)


def birds(dur, seed, rate=0.5, lo=1800, hi=3600):
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(max(1, int(dur * rate))):
        i0 = r.uniform(0, max(0.01, dur - 1.2)); f0 = r.uniform(lo, hi)
        for j in range(r.integers(2, 6)):
            n2 = ns(r.uniform(0.05, 0.12)); k = np.arange(n2) / SR
            ch = np.sin(2 * np.pi * (f0 * k + r.uniform(-900, 900) * k * k)) * np.sin(np.pi * k / k[-1]) ** 2
            place1(x, ch * r.uniform(0.4, 0.9), i0 + j * r.uniform(0.08, 0.15))
    return widen(x, r, 14, 1.0)


def crickets(dur, seed):
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for c in range(3):
        f, rate, ph = r.uniform(3800, 4700), r.uniform(2.2, 3.4), r.uniform(0, 6)
        gate = (np.sin(2 * np.pi * rate * t + ph) > 0.55) * (np.sin(2 * np.pi * 28 * t) > 0)
        x += np.sin(2 * np.pi * f * t) * gate * r.uniform(0.4, 0.8)
    return widen(lp(x, 6000), r, 12, 1.0)


def insects(dur, seed):
    r = rng(seed); t = tt(dur); f = 520 + 40 * smooth_noise(len(t), r, 1.5)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.4 + 0.6 * smooth_noise(len(t), r, 0.8))
    return widen(bp(x + 0.2 * colored(len(t), r, 0), 400, 2500), r, 10, 1.0)


def caw(seed):
    r = rng(seed); t = tt(0.42); f = 620 - 180 * t / 0.42
    x = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) / m ** 0.7 for m in range(1, 9))
    x *= (1 + 0.6 * np.sign(np.sin(2 * np.pi * 70 * t))) * np.sin(np.pi * t / 0.42) ** 0.7
    return fades(bp(x + 0.4 * colored(len(t), r, 0), 500, 4000), 0.01, 0.05)


def steps(dur, seed, rate=1.8, lo=150, hi=1400, soft=0.03):
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.1
    while tq < dur - 0.1:
        k = tt(0.12); place1(x, bp(colored(len(k), r, -0.6), lo, hi) * np.exp(-k / soft) * r.uniform(0.6, 1), tq); tq += 1 / rate * r.uniform(0.92, 1.08)
    return widen(x, r, 6, 0.4)


def room(dur, seed):
    r = rng(seed); n = ns(dur); return widen(lp(colored(n, r, -1.0), 400) * 0.5 + 0.1 * bp(colored(n, r, 0), 2000, 5000), r, 21, 1.0)


def crackle(dur, seed):
    """a brazier: a soft low roar with only occasional, quiet, rounded pops (a dense train of sharp high clicks at
    6/s read as annoying tapping in review)"""
    r = rng(seed); n = ns(dur); x = lp(colored(n, r, -0.9), 500) * (0.7 + 0.3 * smooth_noise(n, r, 1.5))
    for _ in range(int(dur * 1.5)):
        k = tt(0.05); place1(x, bp(colored(len(k), r, 0), 400, 2200) * np.sin(np.pi * np.minimum(1, k / 0.012)) * np.exp(-k / 0.012) * r.uniform(0.1, 0.3), r.uniform(0, max(0.01, dur - 0.06)))
    return widen(lp(x, 2500), r, 6, 0.5)


def babble(dur, seed):
    """far, muffled voices: syllable-paced band noise (unintelligible)"""
    r = rng(seed); n = ns(dur); t = tt(dur)
    syl = (np.sin(2 * np.pi * 4.2 * t + 3 * smooth_noise(n, r, 1)) > 0.1) * (smooth_noise(n, r, 0.6) > 0.25)
    x = bp(colored(n, r, -0.3) + 0.6 * np.sin(2 * np.pi * (140 + 30 * smooth_noise(n, r, 2)) * t), 400, 1600) * syl
    return widen(lp(x, 1400), r, 30, 1.0)


# ---------------------------------------------------------------- winter, camp, castle
def crunch_steps(dur, seed, rate=1.7, n_walkers=1, soft=0.04):
    """steps on frozen ground: a short crisp crunch (grainy high band) over a soft thud"""
    r = rng(seed); x = np.zeros(ns(dur))
    for w in range(n_walkers):
        tq = r.uniform(0, 0.5); rt = rate * r.uniform(0.9, 1.1)
        while tq < dur - 0.15:
            k = tt(0.14); g = r.uniform(0.5, 1.0) / max(1, n_walkers) ** 0.35
            y = bp(colored(len(k), r, 0.3), 1800, 7000) * (smooth_noise(len(k), r, 120) > 0.2) * np.exp(-k / 0.05) * 0.6
            y += bp(colored(len(k), r, -0.6), 120, 900) * np.exp(-k / soft)
            place1(x, y * g, tq); tq += 1 / rt * r.uniform(0.92, 1.08)
    return widen(x, r, 6, 0.6)


def effort(dur, seed, n=6):
    """the breath of people working hard: short huffs, band-limited (no words)"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(max(1, int(dur * n * 0.7))):
        d = r.uniform(0.18, 0.32); k = tt(d); f = r.uniform(140, 260)
        y = (bp(colored(len(k), r, -0.2), 500, 2400) + 0.3 * np.sin(2 * np.pi * f * k)) * np.sin(np.pi * k / d) ** 2
        place1(x, y * r.uniform(0.3, 0.8), r.uniform(0, max(0.01, dur - d)))
    return widen(x, r, 11, 1.0)


def flap(dur, seed):
    """cloth banners stirring in the wind: a soft rustle swelling with the gusts, smooth flutter (no hard gate: an
    on/off gated noise read as tapping in review)"""
    r = rng(seed); n = ns(dur); t = tt(dur)
    g = smooth_noise(n, r, 0.4) ** 2
    flut = 0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(3 + 2 * g) / SR) ** 2
    x = bp(colored(n, r, -0.4), 200, 1800) * flut * g
    return widen(lp(x, 2200), r, 9, 0.8)


def jingle(seed, dur=0.5):
    """mail rings shifting: tiny metallic ticks"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(14):
        k = tt(0.03); f = r.uniform(3500, 7500)
        place1(x, np.sin(2 * np.pi * f * k) * np.exp(-k / 0.006) * r.uniform(0.3, 1), r.uniform(0, dur - 0.04))
    return x


def creak(seed, dur=1.6):
    """a heavy wooden door on iron hinges: a slow, rough, rising groan"""
    r = rng(seed); t = tt(dur); f = 70 + 60 * t / dur + 15 * smooth_noise(len(t), r, 6)
    pulses = (np.sin(2 * np.pi * np.cumsum(f) / SR) > 0.85).astype(float)
    x = bp(pulses + 0.3 * colored(len(t), r, 0), 200, 2400) * (0.4 + 0.6 * smooth_noise(len(t), r, 3))
    return fades(x, 0.05, 0.3)


def boom(seed, dur=1.6):
    """the gate leaves hitting their stops: a low wooden thump with a stone ring"""
    r = rng(seed); t = tt(dur)
    x = lp(colored(len(t), r, -1.0), 260) * np.exp(-t / 0.18) * 2 + np.sin(2 * np.pi * 62 * t) * np.exp(-t / 0.35)
    return widen(fades(x, 0.002, 0.4), r, 15, 0.8)


def quill(dur, seed):
    """a quill on parchment: soft, papery strokes in the 1-3.5 kHz band (a high-passed, gated version above 2.5 kHz
    read as screeching in review), smooth envelopes, pauses between words"""
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.3
    while tq < dur - 0.4:
        d = r.uniform(0.15, 0.35); k = tt(d)
        y = bp(colored(len(k), r, -0.3), 900, 3500) * (0.6 + 0.4 * smooth_noise(len(k), r, 12)) * np.sin(np.pi * k / d) ** 2
        place1(x, y * r.uniform(0.5, 0.9), tq); tq += d + r.uniform(0.15, 0.5)
    return lp(x, 4000)


def whoosh(dur=0.35, seed=1, up=True):
    """band noise sweeping up (or down) under a smooth swell"""
    r = rng(seed); t = tt(dur); e = np.sin(np.pi * t / dur) ** 2; n = colored(len(t), r, 0)
    lo_, hi_ = (bp(n, 300, 1200), bp(n, 1500, 6000))
    k = t / dur if up else 1 - t / dur
    return widen(((1 - k) * lo_ + k * hi_) * e, r, 7, 0.6)


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    # 1 hook: winter wind on the hill, crows; her slow heavy steps and breath; the line of women swells in with the crane
    t0, d, E = seg("hook", 0.4, 0.05); put(E(wind(d, 1)), t0, -18, "winter wind on the hill")
    put(caw(2), t0 + 0.6, -22, "a crow"); put(caw(3), t0 + 3.4, -24, "a crow, farther")
    put(E(crunch_steps(d, 4, 1.3, 1, 0.06)), t0, -18, "her slow heavy steps on frozen ground")
    put(E(effort(d, 5, 2)), t0, -24, "her breath under the weight")
    put(E(crunch_steps(d, 6, 1.4, 6)) * np.linspace(0, 1, ns(d)), t0, -23, "the line of women up the path (swells with the crane)")
    # 2 setIso: wind, a far camp
    t0, d, E = seg("setIso", 0.05, 0.05); put(E(wind(d, 7) + 0.4 * babble(d, 8)), t0, -19, "wind, a far camp")
    # 3 king: brazier, banners, mail
    t0, d, E = seg("king", 0.05, 0.05); put(E(crackle(d, 9) + 0.5 * flap(d, 10) + 0.4 * wind(d, 11)), t0, -19, "brazier, banners")
    put(jingle(12), t0 + 0.8, -24, "mail shifts")
    # 4 yard: wind over the walls, a low murmur
    t0, d, E = seg("yard", 0.05, 0.05); put(E(wind(d, 13, 120, 600) * 0.7 + 0.35 * babble(d, 14)), t0, -21, "inside the walls: wind, low voices")
    # 5 envoy + 6 agree: the camp
    t0, d, E = seg("envoy", 0.05, 0.05); put(E(crackle(d, 15) * 0.7 + 0.5 * flap(d, 16) + 0.3 * babble(d, 17)), t0, -20, "the camp")
    t0, d, E = seg("agree", 0.05, 0.05); put(E(crackle(d, 18) * 0.7 + 0.5 * flap(d, 19) + 0.3 * babble(d, 20)), t0, -20, "the camp")
    # 7 gate: near silence, then the creak and the boom of the doors (in the gap after "opened")
    t0, d, E = seg("gate", 0.05, 0.3); put(E(wind(d, 21, 100, 500)), t0, -22, "hush: thin wind")
    put(creak(22, 1.4), GATE_OPEN + 0.05, -15, "the gate creaks open")
    put(boom(23), GATE_OPEN + 1.35, -16, "the leaves hit their stops")
    put(crunch_steps(max(0.3, nxt("gate") - GATE_OPEN - 1.6), 24, 1.2, 1), GATE_OPEN + 1.6, -21, "the first steps out")
    # 8 descendIso: many feet, breath, wind
    t0, d, E = seg("descendIso", 0.05, 0.05); put(E(crunch_steps(d, 25, 1.3, 10)), t0, -18, "many feet on the hill path")
    put(E(effort(d, 26, 7)), t0, -23, "breath of effort"); put(E(wind(d, 27)), t0, -22, "wind")
    # 9 kingDZ: a slow reverse whoosh under the dolly zoom
    t0, d, E = seg("kingDZ", 0.05, 0.05); put(whoosh(min(1.4, d), 28, False), t0 + 0.05, -20, "a slow reverse whoosh under the dolly zoom")
    # 10 brother: his quick steps, mail
    t0, d, E = seg("brother", 0.05, 0.05); put(E(crackle(d, 29) * 0.6 + 0.4 * flap(d, 30)), t0, -21, "the camp")
    put(crunch_steps(1.6, 31, 2.6, 1, 0.03), t0 + 0.05, -18, "the brother storms up")
    put(jingle(32, 0.8), t0 + 0.2, -21, "mail jingling as he walks")
    # 11 laugh: camp, a bird or two (the pale sun)
    t0, d, E = seg("laugh", 0.05, 0.05); put(E(crackle(d, 33) * 0.5 + 0.4 * flap(d, 34) + 0.3 * birds(d, 35, 0.3, 2400, 3600)), t0, -21, "the camp, a bird or two")
    # 12 luggage: her steps past the camp, the crash-zoom whoosh
    t0, d, E = seg("luggage", 0.05, 0.05); put(E(crunch_steps(d, 36, 1.3, 1, 0.06) + 0.3 * babble(d, 37)), t0, -19, "her steps past the camp")
    put(whoosh(0.22, 38, True), CRASH_AT - 0.12, -20, "crash-zoom whoosh")
    # 13 scribe: room tone, the quill
    t0, d, E = seg("scribe", 0.1, 0.05); put(E(room(d, 39)), t0, -22, "a stone room"); put(E(quill(d, 40)), t0, -27, "a quill on parchment (soft)")
    # 14 ruinIso + 15 final: summer: birds, insects, a warm breeze
    t0, d, E = seg("ruinIso", 0.2, 0.05); put(E(birds(d, 41, 0.9) + 0.5 * insects(d, 42) + 0.4 * wind(d, 43, 300, 1500)), t0, -19, "summer: birds, insects, breeze")
    t0 = SH["final"]; d = DUR - t0; put((birds(d, 44, 0.6) + 0.6 * crickets(d, 45) + 0.4 * wind(d, 46, 300, 1500)) * env(ns(d), 0.2, 1.8), t0, -19, "a summer evening at the ruin")
    put(steps(d - 0.6, 47, 1.6, 300, 2500, 0.04) * env(ns(d - 0.6), 0.1, 1.2), t0 + 0.2, -24, "two people walking up through the grass")
    return b, cues


# ---------------------------------------------------------------- music: our own score
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def pad(notes, dur, bright=0.5, att=1.2, rel=1.5, seed=1):
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for m in notes:
        for det in (-0.004, 0.004):
            f = hz(m) * (1 + det)
            x += sum(np.sin(2 * np.pi * f * k * t + r.uniform(0, 6)) / k ** 1.4 for k in range(1, 7))
    x = lp(x, 500 + 1600 * bright) * np.minimum(1, t / max(att, 1e-3)) * np.minimum(1, (dur - t) / max(rel, 1e-3))
    return widen(x / max(1, len(notes)), r, 15, 1.0)


def bell(m, dur=3.0):
    t = tt(dur); f = hz(m)
    x = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d) for k, a, d in [(1, 1, 1.2), (2.76, 0.4, 0.5), (5.4, 0.2, 0.25), (8.9, 0.1, 0.12)])
    return fades(x, 0.002, 0.3)


def pluck(m, dur=1.0, bright=0.6):
    t = tt(dur); f = hz(m)
    x = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2 + k * 1.5)) / k ** (1.6 - bright) for k in range(1, 8))
    return fades(x * np.minimum(1, t / 0.003), 0.001, 0.05)


def timp(m, dur=2.5):
    t = tt(dur); f = hz(m) * (1 + 0.1 * np.exp(-t / 0.05))
    return fades(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.7) + 0.3 * lp(colored(len(t), rng(5), -1), 300) * np.exp(-t / 0.1), 0.001, 0.3)


def recorder(m, dur, breath=0.08):
    """a recorder-like line: soft square-ish tone, breath, gentle vibrato after the attack"""
    t = tt(dur); f = hz(m) * (1 + 0.004 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t / 0.4))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.25 * np.sin(3 * ph) + 0.08 * np.sin(5 * ph) + breath * bp(colored(len(t), rng(int(m) + 7), 0), 1000, 6000)
    return fades(lp(x, 4000) * np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.12), 0.005, 0.04)


def lute(m, dur=0.9):
    x = pluck(m, dur, 0.5); y = pluck(m + 12, dur * 0.6, 0.7); x[:len(y)] += 0.4 * y
    return x


def music_track():
    b = buf(); D = 50                                                # D Dorian (D3 = 50)
    put = lambda x, t0, db, p=0.0: place(b, pan(x, p) if x.ndim == 1 else x, t0, dbg(db))
    WIVES = [(D + 7, 0.45), (D + 12, 0.45), (D + 14, 0.45), (D + 15, 0.9), (D + 14, 0.45), (D + 12, 1.2)]   # A D E F E D

    def tune(t0, db, sc=1.0, oct=0):
        tq = t0
        for m, dd in WIVES: put(recorder(m + oct, dd * sc * 0.98), tq, db, 0.1); tq += dd * sc

    # hook: fifth drone + the tune over a light lute beat (a wry legend)
    put(pad([D - 12, D - 5], SH["setIso"] + 0.5, 0.35, 0.8, 1.0, 1), 0.0, -14)
    tune(0.4, -17)
    for i in range(int((SH["setIso"] - 0.2) / 0.5)): put(lute([D, D + 7][i % 2], 0.5), 0.2 + i * 0.5, -21, -0.2)
    # setIso: the drone opens out, a slow lute figure
    t0, t1 = SH["setIso"], SH["king"]; put(pad([D - 12, D - 5, D], t1 - t0 + 0.3, 0.35, 0.6, 0.6, 2), t0, -14)
    fig = [D, D + 5, D + 7, D + 10]
    for i in range(int((t1 - t0) / 0.42)): put(lute(fig[i % 4], 0.6), t0 + 0.1 + i * 0.42, -19, 0.15)
    # king: grave: a low fifth, a slow timp pulse
    t0, t1 = SH["king"], SH["yard"]; put(pad([D - 24, D - 17], t1 - t0 + 0.5, 0.2, 0.8, 0.8, 3), t0, -14)
    tq = t0 + 0.3
    while tq < t1 - 0.4: put(timp(D - 24, 1.4) * 0.7, tq, -18); tq += 1.2
    # yard: hushed: one high recorder phrase over a soft chord
    t0, t1 = SH["yard"], SH["envoy"]; put(pad([D - 12, D - 9, D - 5], t1 - t0 + 0.3, 0.3, 0.8, 0.8, 4), t0, -15)
    tq = t0 + 0.8
    for m, dd in [(D + 19, 0.8), (D + 17, 0.6), (D + 15, 1.4)]: put(recorder(m, dd), tq, -20, 0.1); tq += dd
    # envoy: earnest, a gentle walking lute line
    t0, t1 = SH["envoy"], SH["agree"]; put(pad([D - 12, D - 5, D + 2], t1 - t0 + 0.2, 0.35, 0.6, 0.5, 5), t0, -15)
    for i in range(int((t1 - t0) / 0.38)): put(lute([D + 2, D + 5, D + 9, D + 5][i % 4], 0.5), t0 + 0.1 + i * 0.38, -20, -0.15)
    # agree: amused: bouncy plucks, a smug little turn after "after all?"
    t0, t1 = SH["agree"], SH["gate"]
    bounce = [D + 12, D + 19, D + 15, D + 19]
    for i in range(int((t1 - t0 - 0.5) / 0.26)): put(pluck(bounce[i % 4], 0.35, 0.7), t0 + 0.1 + i * 0.26, -18, 0.2)
    tq = s(LE[6]) + 0.02; put(pluck(D + 24, 0.4, 0.9), tq, -15); put(pluck(D + 22, 0.4, 0.9), tq + 0.13, -15); put(pluck(D + 19, 0.9, 0.9), tq + 0.26, -15)
    # gate: the music drops to one held low note, then nothing until the boom
    t0 = SH["gate"]; put(pad([D - 24], GATE_OPEN - t0 + 1.5, 0.15, 0.4, 1.2, 6), t0, -18)
    # descendIso: the tune returns, quicker and fuller (the reveal)
    t0, t1 = SH["descendIso"], SH["kingDZ"]; put(pad([D - 12, D - 5, D, D + 3], t1 - t0 + 0.4, 0.45, 0.4, 0.4, 7), t0, -14)
    tune(t0 + 0.05, -16, 0.62)
    # kingDZ: a low swell rising with the dolly zoom, cut dead before the brother
    t0, t1 = SH["kingDZ"], SH["brother"]; sw = pad([D - 24, D - 23, D - 17], t1 - t0, 0.4, t1 - t0 - 0.05, 0.05, 8)
    put(sw * np.linspace(0.3, 1.3, sw.shape[1]), t0, -15)
    # brother: a blunt low stab on "outraged"
    put(timp(D - 24, 1.6), s(W[9][4]) - 0.05, -15); put(pad([D - 24, D - 18], 1.2, 0.4, 0.02, 0.8, 9), s(W[9][4]) - 0.05, -16)
    # laugh: warm D major, three rising plucks on the laugh
    t0, t1 = SH["laugh"], SH["luggage"]; put(pad([D - 12, D - 5, D + 4, D + 7], t1 - t0 + 0.3, 0.5, 0.6, 0.6, 10), t0, -14)
    for i, m in enumerate([D + 12, D + 16, D + 19]): put(pluck(m, 0.8, 0.8), LAUGH_AT + 0.05 + i * 0.12, -17)
    # luggage: light walking plucks, then the deadpan sting on "luggage" (two plinks down)
    t0 = SH["luggage"]
    for i in range(int((CRASH_AT - t0 - 0.2) / 0.32)): put(pluck([D + 12, D + 16][i % 2], 0.4, 0.6), t0 + 0.1 + i * 0.32, -19)
    put(pluck(D + 19, 0.6, 0.95), CRASH_AT + 0.08, -14); put(pluck(D + 12, 1.2, 0.95), CRASH_AT + 0.33, -14)
    # scribe: curious, a lone recorder over a soft modal chord
    t0, t1 = SH["scribe"], SH["ruinIso"]; put(pad([D - 12, D - 7, D - 3], t1 - t0 + 0.3, 0.3, 0.8, 0.8, 11), t0, -16)
    tq = t0 + 0.5
    for m, dd in [(D + 14, 0.6), (D + 15, 0.6), (D + 17, 0.9), (D + 15, 1.2)]: put(recorder(m, dd), tq, -21, -0.1); tq += dd
    # ruinIso + final: the tune once more, slow and warm, D major colour, resolving under the last line
    t0 = SH["ruinIso"]; put(pad([D - 12, D - 5, D + 4], DUR - t0, 0.4, 1.0, 2.4, 12), t0, -13)
    tune(t0 + 0.4, -16, 1.15)
    for i, m in enumerate([D + 12, D + 16, D + 19, D + 24]): put(bell(m, 3.0), SH["final"] + 0.6 + i * 0.5, -19, 0.1)
    return b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/weinsberg-short/voice/words.json"))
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
    v, sr = read_wav(P + "projects/weinsberg-short/voice/voice.wav"); assert sr == SR
    voice = buf(); place(voice, v[0] if v.shape[0] == 1 else v, VO)
    voice *= dbg(-17.0 - integrated(voice))
    sfx, cues = sfx_track(); sfx *= dbg(-29.0 - integrated(sfx))
    mus = music_track(); mus *= dbg(-27.4 - integrated(mus))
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
