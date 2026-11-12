"""Sound for "Masamune vs. Muramasa" (the stream test, a legend), pixel-3d-short. Own synthesis only (dsp.py).
Timeline from src/videos/blades/timing.ts with the same shot anchors and events as Blades.tsx. Writes mix.wav, stems,
stem_bed.wav and cues.md.
Real sounds: a mountain stream (a steady babble with slow movement, never gated), wind in autumn leaves, a few far
birds, the stream heard from UNDER the water (a low muffled roar, rare soft bubbles), leaves meeting a blade (a tiny
steel tick), blades set into the rock (a knock + a small splash), a fish's tail, distant forge hammering in the
valley, footsteps on leaf litter, a wordless chuckle, robe rustles, a single snip of bonsai scissors and the twig on
the boards, a dim room (lantern flame, steps on tatami), winter wind for the time-lapse. Weinsberg lessons applied:
no hard-gated textures, rounded sparse transients, nothing screechy above ~4 kHz.
Music: our own Japanese score, still warm and chiptune-friendly (a soft square-wave layer doubles the koto):
  - Muramasa = the IN scale on D (D Eb G A Bb): a short, sharp descending koto figure, taiko underneath.
  - Masamune = the YO scale on D (D E G A B): a slow shakuhachi phrase with meri slides, a sho-like cluster pad.
  The hook states both; leaf cuts get high koto tings in the in scale; the fish moment drops to the water alone; the
  underwater shot is shakuhachi + pad, low-passed as if heard through water; the monk's verdict lands on one temple
  bell; the curse room is a low drone and a koto note bent down; the twist is a light koto run; the ending resolves
  Masamune's phrase on the yo scale."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/blades/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "valley": at(1), "pair": at(1, 8), "crane": at(2), "cut": at(3), "fishM": at(4), "monk1": s(LE[4] + 3),
      "lower": at(5), "under": at(6), "laugh": at(7), "monk": at(8), "bladeM": at(9), "bladeS": at(10), "bonsai": at(11),
      "curse": at(12), "twist": at(13), "end": at(14), "fin": DUR}
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]
# events: same frames as Blades.tsx
HITS = [s(W[3][2]), s(W[3][11] - 1), s(W[3][14] - 1)]
SET_M = s(W[2][4] + 4)
FISH_CLOSE = s(LE[4] + 3)
LOWER_S = s(W[5][3] + 2)
WHIP = s(W[7][5] - 4)
RISE = s(W[8][6] - 6)
SNIP = s(W[11][9] - 2)
SWAP1, SWAP2 = s(W[13][6] - 4), s(W[13][9] - 2)
BLADE_HITS = [s(W[9][7]), s(W[9][9])]
LAUGH = s(W[7][1] - 3)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
D = 50                                                         # D3
IN = [0, 1, 5, 7, 8]                                           # D Eb G A Bb (Muramasa)
YO = [0, 2, 5, 7, 9]                                           # D E G A B (Masamune)
deg = lambda sc, k, base=D: base + sc[k % 5] + 12 * (k // 5)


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


# ---------------------------------------------------------------- the stream and the valley
def stream(dur, seed, bright=1.0):
    """a mountain stream: broadband babble with slow swells and many small soft bubbles (no gating)"""
    r = rng(seed); n = ns(dur)
    x = bp(colored(n, r, -0.4), 200, 2600 * bright) * (0.7 + 0.3 * smooth_noise(n, r, 0.5))
    x += 0.5 * bp(colored(n, r, 0.0), 700, 3200 * bright) * (0.5 + 0.5 * smooth_noise(n, r, 3.0))
    for _ in range(int(dur * 9)):                                          # gurgles: short rounded sine blips
        d = r.uniform(0.03, 0.08); k = tt(d); f0 = r.uniform(300, 1100)
        place1(x, np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.6 * k / d)) / SR) * np.sin(np.pi * k / d) ** 2 * r.uniform(0.05, 0.2), r.uniform(0, max(0.01, dur - d)))
    return widen(lp(x, 3800), r, 19, 1.0)


def under(dur, seed):
    """the stream from under the water: a low muffled roar, slow movement, rare soft bubbles"""
    r = rng(seed); n = ns(dur)
    x = lp(colored(n, r, -1.2), 380) * (0.75 + 0.25 * smooth_noise(n, r, 0.4)) * 1.8
    for _ in range(int(dur * 1.2)):
        d = r.uniform(0.06, 0.14); k = tt(d); f0 = r.uniform(500, 900)
        place1(x, np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.8 * k / d)) / SR) * np.sin(np.pi * k / d) ** 2 * r.uniform(0.1, 0.25), r.uniform(0, max(0.01, dur - d)))
    return widen(lp(x, 1400), r, 23, 1.0)


def leaves_wind(dur, seed):
    """wind through autumn leaves: a soft rustle that comes and goes"""
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.2), 600, 3500) * (0.25 + 0.75 * smooth_noise(n, r, 0.3) ** 2) * 0.6 + bp(colored(n, r, -0.8), 120, 600) * 0.3, r, 17, 1.0)


def birds(dur, seed, rate=0.25):
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(max(1, int(dur * rate))):
        i0 = r.uniform(0, max(0.01, dur - 1.0)); f0 = r.uniform(1800, 3000)
        for j in range(r.integers(2, 4)):
            n2 = ns(r.uniform(0.08, 0.16)); k = np.arange(n2) / SR
            ch = np.sin(2 * np.pi * (f0 * k + r.uniform(-500, 600) * k * k)) * np.sin(np.pi * k / k[-1]) ** 2
            place1(x, ch * r.uniform(0.3, 0.7), i0 + j * r.uniform(0.12, 0.2))
    return widen(lp(x, 3600), r, 14, 1.0)


def tick(seed, bright=1.0):
    """a leaf meeting a steel edge: a tiny rounded tick with a short soft ring (< 3.5 kHz)"""
    r = rng(seed); t = tt(0.35)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in [(r.uniform(1900, 2300) * bright, 0.6, 0.06), (r.uniform(2900, 3300) * bright, 0.25, 0.03)])
    x += 0.4 * bp(colored(len(t), r, -0.3), 500, 2500) * np.exp(-t / 0.01)
    return fades(lp(x, 3600), 0.002, 0.05)


def knock(seed, dur=0.6):
    """a blade tip set into a rock under water: a dull knock + a small rounded splash"""
    r = rng(seed); t = tt(dur)
    x = lp(colored(len(t), r, -0.8), 600) * np.exp(-t / 0.03) * 1.4 + np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.06) * 0.5
    x += bp(colored(len(t), r, -0.3), 400, 2400) * np.exp(-((t - 0.05) / 0.12) ** 2) * 0.5
    return widen(fades(x, 0.003, 0.15), r, 7, 0.6)


def splash(seed, dur=0.7, size=1.0):
    r = rng(seed); t = tt(dur)
    x = bp(colored(len(t), r, -0.4), 300, 2600) * np.exp(-t / (0.12 * size)) * np.minimum(1, t / 0.01)
    return widen(fades(x, 0.003, 0.15), r, 9, 0.8)


def swish(seed, dur=0.45):
    """a fish's tail under water: a soft low swirl"""
    r = rng(seed); t = tt(dur)
    return fades(lp(colored(len(t), r, -0.9), 500) * np.sin(np.pi * t / dur) ** 2 * 1.5, 0.01, 0.05)


def hammer(dur, seed, rate=1.1):
    """far forge hammering: rounded metal taps, low-passed and distant"""
    r = rng(seed); x = np.zeros(ns(dur)); tq = r.uniform(0.1, 0.5)
    while tq < dur - 0.3:
        k = tt(0.3); y = sum(a * np.sin(2 * np.pi * f * k) * np.exp(-k / d) for f, a, d in [(r.uniform(900, 1100), 1, 0.06), (r.uniform(2000, 2300), 0.35, 0.03)])
        place1(x, lp(y, 2500) * r.uniform(0.6, 1), tq); tq += 1 / rate * r.uniform(0.85, 1.15)
    return widen(x, r, 25, 0.8)


def steps(dur, seed, rate=1.8, lo=200, hi=2200, soft=0.035):
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.15
    while tq < dur - 0.1:
        k = tt(0.14); place1(x, bp(colored(len(k), r, -0.3), lo, hi) * np.exp(-k / soft) * np.minimum(1, k / 0.006) * r.uniform(0.6, 1), tq); tq += 1 / rate * r.uniform(0.92, 1.08)
    return widen(x, r, 6, 0.4)


def chuckle(seed, n=4):
    """a wordless, low, smug chuckle: voiced 'h-h-h' pulses"""
    r = rng(seed); x = np.zeros(ns(0.25 * n + 0.4))
    for i in range(n):
        d = 0.16; k = tt(d); f = 125 * (1 - 0.1 * i / n) * (1 + 0.05 * k / d)
        v = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) / m ** 1.2 for m in range(1, 10)) + 0.6 * bp(colored(len(k), r, -0.2), 600, 2500)
        place1(x, bp(v, 150, 2800) * np.sin(np.pi * k / d) ** 1.5 * (1 - 0.15 * i), 0.05 + i * 0.22)
    return x


def rustle(seed, dur=0.6):
    r = rng(seed); t = tt(dur)
    return fades(bp(colored(len(t), r, -0.3), 400, 3000) * np.sin(np.pi * t / dur) ** 2, 0.01, 0.05)


def whoosh(dur=0.3, seed=1):
    r = rng(seed); t = tt(dur); k = t / dur
    x = bp(colored(len(t), r, -0.5), 250, 2600) * np.sin(np.pi * k) ** 2
    return widen(fades(x, 0.005, 0.03), r, 9, 0.8)


def snip(seed):
    """bonsai scissors: two close, rounded metal clicks with a short ring (nothing above ~4 kHz)"""
    r = rng(seed); x = np.zeros(ns(0.4))
    for i, d0 in enumerate([0.0, 0.035]):
        t = tt(0.3); y = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in [(r.uniform(2400, 2700), 0.5, 0.025), (r.uniform(1300, 1500), 0.6, 0.04)])
        y += 0.5 * bp(colored(len(t), r, 0), 800, 3200) * np.exp(-t / 0.006)
        place1(x, y * (1 - 0.3 * i), d0)
    return fades(lp(x, 3800), 0.001, 0.05)


def tap(seed):
    r = rng(seed); t = tt(0.2)
    return fades(bp(colored(len(t), r, -0.5), 300, 1800) * np.exp(-t / 0.015) + 0.4 * np.sin(2 * np.pi * 420 * t) * np.exp(-t / 0.03), 0.001, 0.05)


def room(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -1.0), 350) * 0.5 + 0.08 * bp(colored(n, r, -0.3), 800, 2500) * (0.6 + 0.4 * smooth_noise(n, r, 2)), r, 21, 1.0)


def wind(dur, seed, lo=150, hi=900):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.5 + 0.5 * smooth_noise(n, r, 0.5)), r, 17, 1.0)


def swell(dur=1.2, seed=1):
    """a time-lapse swell: rising filtered air that stops at its peak"""
    r = rng(seed); t = tt(dur); k = t / dur
    z = colored(len(t), r, -0.4); x = bp(z, 200, 900) * (1 - k) + bp(z, 200, 3000) * k
    return widen(fades(x * k ** 2, 0.02, 0.06), r, 13, 1.0)


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    vale = lambda d, sd, w=1.0: stream(d, sd) + 0.5 * w * leaves_wind(d, sd + 1) + 0.35 * birds(d, sd + 2)
    # 1 hook: over-under: the stream close, a little muffled roar under it
    t0, d, E = seg("hook", 0.3, 0.05); put(E(stream(d, 1)), t0, -18, "the stream at the waterline"); put(E(under(d, 2)), t0, -23, "... and under it")
    put(E(leaves_wind(d, 3)), t0, -24, "wind in the maples"); put(swish(4), s(W[0][6] - 6), -22, "the fish turns")
    for i, th in enumerate([1.6, 3.4]): put(tick(5 + i), th, -24, "a leaf meets the blade")
    # 2-3 valley + pair: the valley, far forge hammering, footsteps on leaf litter
    t0, d, E = seg("valley", 0.05, 0.05, "pair"); put(E(vale(d, 10)), t0, -21, "the valley: stream, leaves, birds")
    put(E(hammer(d, 11)), t0, -29, "far forge hammering")
    put(steps(SH["pair"] - t0, 12, 1.7) * env(ns(SH["pair"] - t0), 0.05, 0.1), t0, -26, "the smiths walk to the bank")
    put(rustle(13, 0.4), s(W[1][13] - 6), -26, "Muramasa jabs a finger: a sleeve")
    # 4 crane: the stream nearer as we come down; Muramasa sets his blade
    t0, d, E = seg("crane", 0.05, 0.05); put(E(vale(d, 20) * np.linspace(0.6, 1.0, ns(d))), t0, -20, "down from the maples to the stream")
    put(knock(21), SET_M, -19, "Muramasa's blade knocks into the rock")
    # 5 cut: water level: three leaf hits (tick + a tiny slice), the stream close
    t0, d, E = seg("cut", 0.05, 0.05); put(E(stream(d, 30)), t0, -18, "the stream at water level")
    for i, th in enumerate(HITS):
        put(tick(31 + i, 1.05), th, -18, "a leaf meets Muramasa's edge"); put(rustle(35 + i, 0.18) * 0.6, th + 0.02, -24, "... and parts in two")
    # 6 fishM: under the water: muffled; the tail
    t0, d, E = seg("fishM", 0.04, 0.02); put(E(under(d, 40)), t0, -16, "under the water")
    put(swish(41, 0.5), t0 + 0.3, -20, "the fish's tail"); put(swish(42, 0.4), FISH_CLOSE - 0.5, -20, "a stroke toward the blade")
    # 7 monk1: the stream, only the stream (the gap)
    t0, d, E = seg("monk1", 0.01, 0.05); put(E(vale(d, 43, 0.5)), t0, -20, "the stream flows on")
    # 8 lower: Masamune's blade goes in gently: a soft knock, a smaller splash
    t0, d, E = seg("lower", 0.05, 0.05); put(E(vale(d, 50)), t0, -21, "the stream"); put(knock(51) * 0.6, LOWER_S, -22, "Masamune's blade, gently")
    put(rustle(52, 0.5), LOWER_S - 0.6, -26, "his sleeve")
    # 9 under: under the water: the slow roar, bubbles, the fish gliding by
    t0, d, E = seg("under", 0.05, 0.05); put(E(under(d, 60)), t0, -17, "under the water, around Masamune's blade")
    for i, tq in enumerate([t0 + 0.9, t0 + 3.1]): put(swish(61 + i, 0.6), tq, -21, "a fish glides past")
    # 10 laugh: Muramasa's chuckle, the whip
    t0, d, E = seg("laugh", 0.05, 0.05); put(E(vale(d, 70)), t0, -21, "the stream")
    put(chuckle(71, 4), LAUGH, -21, "Muramasa's chuckle (wordless)"); put(whoosh(0.28, 72), WHIP - 0.05, -22, "whip pan")
    # 11 monk: he stands: robe rustle
    t0, d, E = seg("monk", 0.05, 0.05); put(E(vale(d, 80)), t0, -21, "the stream"); put(rustle(81, 0.7), RISE - 0.1, -23, "the monk stands: his robe")
    # 12 bladeM: grave: the stream close, the leaf halves tick past, the wind drops
    t0, d, E = seg("bladeM", 0.2, 0.05); put(E(stream(d, 90) * 0.8 + 0.4 * leaves_wind(d, 91)), t0, -19, "the stream, a cloud over the sun")
    for i, th in enumerate(BLADE_HITS): put(tick(92 + i, 0.9), th, -22, "a leaf cut on Muramasa's blade")
    # 13 bladeS: warm: the stream, birds; a leaf touches and turns (a softer tick)
    t0, d, E = seg("bladeS", 0.05, 0.05); put(E(vale(d, 95)), t0, -20, "the stream, warm")
    put(tick(96, 0.8) * 0.5, t0 + 1.0, -25, "a leaf touches Masamune's blade and turns")
    # 14 bonsai: a garden: birds, a faint breeze; the snip and the twig on the boards
    t0, d, E = seg("bonsai", 0.1, 0.05); put(E(leaves_wind(d, 100) * 0.5 + 0.6 * birds(d, 101, 0.4)), t0, -23, "a quiet garden")
    put(snip(102), SNIP, -19, "one snip"); put(tap(103), SNIP + 0.5, -24, "the twig drops on the boards")
    # 15 curse: a dim room: room tone, the lantern flame, steps on tatami, a floorboard
    t0, d, E = seg("curse", 0.2, 0.05); put(E(room(d, 110)), t0, -20, "a dim castle room at night")
    put(steps(2.2, 111, 1.4, 150, 900, 0.05), t0 + 0.1, -25, "steps on tatami"); put(steps(0.9, 112, 1.6, 150, 900, 0.05), t0 + 3.2, -25, "a step back")
    # 16 twist: the valley in time-lapse: wind, then winter wind and a swell at each swap
    t0, d, E = seg("twist", 0.05, 0.05); put(E(vale(d, 120, 0.8) * 0.6 + wind(d, 121)), t0, -21, "the valley, seasons passing")
    put(E(hammer(SWAP1 - t0, 122)), t0, -28, "Masamune's forge at work")
    put(hammer(max(0.5, nxt("twist") - SWAP2), 123), SWAP2, -28, "... later, Muramasa's")
    put(swell(1.1, 124), SWAP1 - 1.1, -22, "time passes"); put(swell(1.1, 125), SWAP2 - 1.1, -22, "time passes")
    # 17 end: over-under: the stream, the fish, rising out into the evening valley
    t0 = SH["end"]; d = DUR - t0
    put(stream(d, 130) * env(ns(d), 0.05, 1.5), t0, -19, "the empty stream"); put(under(d, 131) * env(ns(d), 0.05, 1.0) * np.linspace(1, 0.1, ns(d)), t0, -23, "under the surface")
    put(birds(d, 132, 0.4) * env(ns(d), 0.3, 1.2), t0, -25, "evening birds"); put(swish(133), t0 + 1.0, -22, "the fish swims through")
    return b, cues


# ---------------------------------------------------------------- music: our own Japanese score
def koto(m, dur=1.6, bend=0.0, bright=0.6, t_bend=0.18):
    """a koto-like pluck: harmonics with fast high decay, a plectrum (tsume) click, an optional oshide bend (semitones)
    after the attack; a little inharmonic stretch"""
    t = tt(dur); f = hz(m) * 2 ** ((bend * np.clip((t - t_bend) / 0.12, 0, 1)) / 12)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(ph * k * (1 + 0.0007 * k * k)) * np.exp(-t * (1.6 + k * 1.3)) / k ** (1.5 - bright) for k in range(1, 11))
    x += 0.25 * bp(colored(len(t), rng(int(m * 7)), 0), 1200, 3800) * np.exp(-t / 0.004)
    return fades(x * np.minimum(1, t / 0.002), 0.001, 0.08)


def chip(m, dur=0.6):
    """the soft square-wave double (the pixel-art layer): band-limited, quick decay"""
    t = tt(dur); ph = 2 * np.pi * hz(m) * t
    x = sum(np.sin(k * ph) / k for k in (1, 3, 5, 7, 9))
    return fades(lp(x, 2400) * np.exp(-t / 0.18) * np.minimum(1, t / 0.004), 0.002, 0.05)


def shaku(m, dur, meri=True, swell=0.6, breath=0.22, seed=1):
    """a shakuhachi-like line: a breathy tone that slides up into the note (meri -> kari), swells, delayed vibrato"""
    r = rng(seed); t = tt(dur)
    slide = -1.0 * np.exp(-t / 0.09) if meri else 0
    f = hz(m) * 2 ** (slide / 12) * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.45) / 0.4, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    air = bp(colored(len(t), r, 0), hz(m) * 0.9, min(5000, hz(m) * 5)) * breath
    a = np.minimum(1, t / 0.08) * (1 - swell + swell * np.minimum(1, t / max(0.3, dur * 0.6))) * np.minimum(1, (dur - t) / 0.18)
    a += 0.6 * np.exp(-t / 0.05) * breath                                  # the breath attack
    return fades(lp((tone + air) * a, 3800), 0.005, 0.05)


def sho(notes, dur, att=1.4, rel=1.6, seed=1):
    """a sho-like cluster pad: reedy odd-leaning harmonics, slow breath swells"""
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for m in notes:
        for det in (-0.003, 0.003):
            f = hz(m) * (1 + det); ph = 2 * np.pi * f * t + r.uniform(0, 6)
            x += np.sin(ph) + 0.4 * np.sin(3 * ph) + 0.15 * np.sin(2 * ph) + 0.1 * np.sin(5 * ph)
    x = lp(x, 2600) * (0.8 + 0.2 * smooth_noise(len(t), r, 0.25)) * np.minimum(1, t / att) * np.minimum(1, (dur - t) / rel)
    return widen(x / max(1, 2 * len(notes)), r, 15, 1.0)


def taiko(seed, size=1.0, dur=1.4):
    r = rng(seed); t = tt(dur); f = 62 / size * (1 + 0.5 * np.exp(-t / 0.03))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.35 * size)) + 0.35 * lp(colored(len(t), r, -0.8), 700) * np.exp(-t / 0.04)
    return fades(x, 0.001, 0.2)


def bonsho(dur=7.0):
    """a temple bell struck once: low inharmonic partials in beating pairs, a long decay"""
    t = tt(dur); f0 = 98.0
    parts = [(0.5, 0.6, 6.0), (1.0, 1.0, 4.5), (1.0035, 0.7, 4.5), (2.0, 0.45, 2.6), (2.76, 0.35, 1.8), (2.764, 0.25, 1.8), (3.9, 0.18, 1.1), (5.4, 0.1, 0.6)]
    x = sum(a * np.sin(2 * np.pi * f0 * k * t) * np.exp(-t / d) for k, a, d in parts)
    x += 0.4 * lp(colored(len(t), rng(77), -1), 400) * np.exp(-t / 0.05)
    return fades(x * np.minimum(1, t / 0.004), 0.002, 0.5)


def music_track():
    b = buf()
    put = lambda x, t0, db, p=0.0: place(b, pan(x, p) if x.ndim == 1 else x, t0, dbg(db))
    MUR = [deg(IN, 8), deg(IN, 9), deg(IN, 8), deg(IN, 6), deg(IN, 5)]          # A Bb A Eb D (high): Muramasa's figure
    MAS = [(deg(YO, 5), 0.9), (deg(YO, 6), 0.6), (deg(YO, 8), 1.4), (deg(YO, 7), 0.8), (deg(YO, 5), 1.8)]   # D E A G D: Masamune's phrase

    def mura(t0, db, gap=0.16, chips=True):
        for i, m in enumerate(MUR):
            put(koto(m, 1.0, bend=1.0 if i == 1 else 0, bright=0.75), t0 + i * gap, db, -0.15)
            if chips: put(chip(m + 12, 0.25), t0 + i * gap, db - 9, -0.15)

    def masa(t0, db, sc=1.0, p=0.12, lpf=None):
        tq = t0
        for i, (m, dd) in enumerate(MAS):
            x = shaku(m, dd * sc * 1.05, meri=i in (0, 2, 4), seed=10 + i)
            if lpf: x = lp(x, lpf)
            put(x, tq, db, p); tq += dd * sc

    def ostinato(t0, t1, db, sc, pat, beat=0.4, chips=True, p=0.2):
        tq = t0; i = 0
        while tq < t1 - 0.2:
            m = deg(sc, pat[i % len(pat)]); put(koto(m, 1.2, bright=0.55), tq, db, p)
            if chips and i % 2 == 0: put(chip(m + 12, 0.2), tq, db - 10, p)
            tq += beat; i += 1

    # hook: one taiko, Muramasa's sharp figure, Masamune's answer on the shakuhachi, a high ting on "winner"
    put(taiko(1, 1.2), 0.05, -14); put(sho([D - 12, D - 5], SH["valley"] + 0.5, 0.6, 0.8, 1), 0.0, -20)
    mura(0.35, -15); masa(1.7, -17, 0.55)
    put(koto(deg(YO, 10), 2.4, bright=0.9), s(W[0][8] - 2), -18, 0.2); put(chip(deg(YO, 10) + 12, 0.4), s(W[0][8] - 2), -27, 0.2)
    # valley + pair: storytelling: a gentle yo-scale koto ostinato over a sho pad
    t0, t1 = SH["valley"], SH["crane"]; put(sho([D - 12, D - 5, D + 2], t1 - t0 + 0.6, 1.0, 0.8, 2), t0, -19)
    ostinato(t0 + 0.1, t1, -19, YO, [5, 7, 8, 7, 5, 6, 7, 4], 0.42)
    put(koto(deg(IN, 6), 1.2, bend=1, bright=0.7), s(W[1][13] - 4), -17, -0.2)          # "argued": a sharp in-scale bend
    # crane: the ostinato thins; a low koto + taiko as Muramasa sets his blade
    t0, t1 = SH["crane"], SH["cut"]; put(sho([D - 12, D - 5], t1 - t0 + 0.4, 0.8, 0.6, 3), t0, -20)
    ostinato(t0 + 0.05, SET_M - 0.4, -21, YO, [5, 7, 8, 7], 0.5)
    put(taiko(2, 1.4), SET_M, -17); put(koto(deg(IN, 0), 2.5, bright=0.5), SET_M + 0.02, -17)
    # cut: Muramasa's world: an in-scale pulse, the figure, a high ting on each cut leaf
    t0, t1 = SH["cut"], SH["fishM"]; put(sho([D - 12, D - 11], t1 - t0 + 0.2, 0.6, 0.3, 4), t0, -21)
    ostinato(t0 + 0.05, t1, -21, IN, [5, 6, 5, 3, 5, 6, 8, 6], 0.36, p=-0.2)
    for i, th in enumerate(HITS): put(koto(deg(IN, 13 - i), 1.6, bright=0.9), th, -17, 0.25); put(chip(deg(IN, 13 - i) + 12, 0.3), th, -26, 0.25)
    tq = t0 + 0.1
    while tq < t1 - 0.3: put(taiko(5, 0.8, 0.8) * 0.7, tq, -22); tq += 1.44
    # fishM: the music drains away: one low held note fading; then nothing (the water alone through monk1)
    put(sho([D - 12], FISH_CLOSE - SH["fishM"] + 0.6, 0.05, 1.4, 6), SH["fishM"], -22)
    # lower: Masamune's phrase enters, soft, alone over a yo pad
    t0, t1 = SH["lower"], SH["under"]; put(sho([D - 12, D - 5, D + 4], t1 - t0 + 0.8, 1.2, 0.6, 7), t0 + 0.1, -21)
    put(shaku(deg(YO, 5), 1.6, seed=20), t0 + 0.4, -18, 0.1)
    # under: the phrase in full, heard through water (low-passed), pad, a few soft koto harmonics like light
    t0, t1 = SH["under"], SH["laugh"]; put(lp(sho([D - 12, D - 5, D + 2, D + 7], t1 - t0 + 0.6, 1.0, 0.8, 8), 1500), t0, -18)
    masa(t0 + 0.3, -16, 1.05, 0.1, 1800)
    for i, tq in enumerate(np.arange(t0 + 0.8, t1 - 0.5, 1.3)): put(lp(koto(deg(YO, 10 + (i * 2) % 5), 2.0, bright=0.9), 2200), tq, -23, 0.3 * (-1) ** i)
    # laugh: Muramasa's smug strut: staccato koto in the in scale, small taiko; it stops on the whip; Masamune: one calm note
    t0, t1 = SH["laugh"], SH["monk"]
    ostinato(t0 + 0.05, WHIP, -19, IN, [0, 3, 5, 3, 6, 5, 3, 0], 0.3, p=-0.25)
    put(taiko(9, 0.9, 0.9) * 0.8, LAUGH, -19); put(taiko(10, 0.9, 0.9) * 0.6, LAUGH + 0.6, -21)
    put(shaku(deg(YO, 5), t1 - WHIP - 0.3, seed=30, swell=0.3), WHIP + 0.25, -20, 0.15)
    # monk: silence, then one temple bell as he stands ("disagreed"), its tail runs under the next line
    put(convolve_st(bonsho(7.5), make_ir(2.8, 5)) * 0.9, RISE, -15)
    # bladeM: grave: a low dissonant in-scale cluster (D + Eb), two slow taiko heartbeats, a koto note bent DOWN
    t0, t1 = SH["bladeM"], SH["bladeS"]; put(sho([D - 24, D - 12, D - 11], t1 - t0 + 0.5, 1.5, 0.8, 11), t0 + 0.3, -18)
    for k in range(2): put(taiko(12 + k, 1.5, 2.0), t0 + 1.2 + k * 2.2, -18)
    put(koto(deg(IN, 3), 3.0, bend=-1.0, bright=0.5, t_bend=0.4), s(W[9][5] - 4), -19, -0.2)                  # "bloodthirsty"
    # bladeS: warm: Masamune's phrase slow over the yo pad
    t0, t1 = SH["bladeS"], SH["bonsai"]; put(sho([D - 12, D - 5, D + 2, D + 4], t1 - t0 + 0.6, 1.0, 0.7, 12), t0, -19)
    masa(t0 + 0.2, -17, 0.75, 0.1)
    # bonsai: light and wry: a yo-scale koto melody with the chip layer, it pauses for the snip
    t0, t1 = SH["bonsai"], SH["curse"]; put(sho([D - 12, D - 5], t1 - t0 + 0.4, 0.8, 0.6, 13), t0, -21)
    ostinato(t0 + 0.1, SNIP - 0.3, -19, YO, [5, 7, 8, 10, 8, 7], 0.32)
    put(koto(deg(YO, 10), 1.5, bright=0.85), SNIP + 0.25, -18, 0.2); ostinato(SNIP + 0.9, t1, -20, YO, [8, 7, 5, 7], 0.4)
    # curse: a low drone, a far taiko, one eerie koto note slowly bent down, nothing else
    t0, t1 = SH["curse"], SH["twist"]; put(sho([D - 24, D - 23, D - 17], t1 - t0 + 0.4, 1.0, 0.5, 14), t0, -18)
    put(taiko(15, 1.6, 2.2), t0 + 0.4, -20); put(koto(deg(IN, 4), 3.5, bend=-1.2, bright=0.4, t_bend=0.6), s(W[12][7] - 3), -18, 0.1)   # "cursed"
    # twist: a light, playful koto run (in -> yo), chip doubled; a soft chime at each swap
    t0, t1 = SH["twist"], SH["end"]
    ostinato(t0 + 0.05, SWAP1, -20, IN, [5, 6, 8, 6], 0.3)
    ostinato(SWAP1 + 0.1, t1, -20, YO, [5, 7, 8, 10, 8, 7], 0.3)
    for tq in (SWAP1, SWAP2): put(koto(deg(YO, 12), 1.8, bright=0.95), tq, -21, 0.3); put(chip(deg(YO, 12) + 12, 0.3), tq, -29, 0.3)
    # end: Masamune's phrase resolves on the yo scale: shakuhachi + koto + a full sho chord, a last high ting
    t0 = SH["end"]; put(sho([D - 12, D - 5, D + 2, D + 4, D + 9], DUR - t0, 1.5, 2.2, 15), t0, -18)
    masa(t0 + 0.3, -16, 0.85)
    for i, m in enumerate([deg(YO, 5), deg(YO, 7), deg(YO, 8), deg(YO, 10)]): put(koto(m, 2.5, bright=0.7), t0 + 0.3 + i * 0.85, -21, 0.2)
    put(koto(deg(YO, 10), 3.0, bright=0.9), DUR - 2.4, -19, 0.1); put(chip(deg(YO, 10) + 12, 0.5), DUR - 2.4, -28, 0.1)
    return convolve_st(b, make_ir(1.6, 9)) * 0.35 + b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/blades-short/voice/words.json"))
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
    v, sr = read_wav(P + "projects/blades-short/voice/voice.wav"); assert sr == SR
    voice = buf(); place(voice, v[0] if v.shape[0] == 1 else v, VO)
    voice *= dbg(-17.0 - integrated(voice))
    sfx, cues = sfx_track(); sfx *= dbg(-29.0 - integrated(sfx))
    mus = music_track(); mus = mus[:, :N] if mus.shape[1] > N else mus; mus *= dbg(-26.6 - integrated(mus))
    duck = speech_env()
    mus *= 1 - (1 - dbg(-9)) * duck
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
