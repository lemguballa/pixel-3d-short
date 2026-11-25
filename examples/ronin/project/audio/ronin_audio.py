"""Sound for "The 47 Ronin" (Japan, 1701-1703, real history), pixel-3d-short. Own synthesis only (dsp.py).
Timeline from src/videos/ronin/timing.ts with the same shot anchors and events as Ronin.tsx. Writes mix.wav, stems,
stem_bed.wav and cues.md. (Built by assembling _head.py + reused Blades instruments + _body.py: see NOTES.md.)
Real sounds: winter night wind and the hush of falling snow, steps on castle floorboards, robes, a short sword drawn
(a soft steel ring, nothing above ~4 kHz), a stumble, a garden breeze with birds, overcast wind and many steps on a
wooden bridge, a Kyoto night street (a murmur of voices, far laughter, wooden sandals), a sake gulp, a sleeper's slow
breath, snow crunch under many running feet, ladders knocking on a wall, the gate's bar giving way, a sliding door,
a lantern set down in snow, a river at dawn, temple birds, incense, a lone walker on a snowy road, a city far away.
No impact sounds for any death: the raid's end is wind only. Weinsberg lessons: no gated textures, rounded sparse
transients, nothing screechy above ~4 kHz.
Music (our own, Japanese colour like Blades): IN scale on D (D Eb G A Bb) for grief and the waiting, YO scale (D E G A
B) for the court and the ending; shakuhachi laments, koto (with the soft square-wave chip double), sho pads, taiko that
builds from the snowy street into the raid, one temple bell at the grave. Silence at Asano's death, at "It was over" and
at "Forty-six did"."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/ronin/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "corridor": at(1), "draw": at(1, 8), "why": at(2), "garden": at(3), "free": at(4), "ako": at(5),
      "kyoto": at(6), "spy": at(7), "snow": at(8), "iso": at(9), "gate": at(9, 6), "shed": at(10), "over": at(10, 8),
      "march": at(11), "grave": at(11, 10), "die": at(12), "road": at(13), "end": at(14), "fin": DUR}
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]
# events: same frames as Ronin.tsx
DRAW = s(W[1][10]); STUMBLE = s(W[1][16] - 2); GATE_OPEN = s(W[9][6] - 1); SHED_OPEN = s(W[10][1] - 3)
LANTERN_DOWN = s(W[10][8] - 2 + 4); DIP = s(W[12][11] - 2); BOW = s(W[11][11] + 2)
DRINK = s(W[6][9] - 3); WAVE = s(W[6][10] - 3); ARGUE = s(W[7][8] - 2); STORMED = s(W[9][3] - 3)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
D = 50                                                         # D3
IN = [0, 1, 5, 7, 8]                                           # D Eb G A Bb
YO = [0, 2, 5, 7, 9]                                           # D E G A B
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



def birds(dur, seed, rate=0.25):
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(max(1, int(dur * rate))):
        i0 = r.uniform(0, max(0.01, dur - 1.0)); f0 = r.uniform(1800, 3000)
        for j in range(r.integers(2, 4)):
            n2 = ns(r.uniform(0.08, 0.16)); k = np.arange(n2) / SR
            ch = np.sin(2 * np.pi * (f0 * k + r.uniform(-500, 600) * k * k)) * np.sin(np.pi * k / k[-1]) ** 2
            place1(x, ch * r.uniform(0.3, 0.7), i0 + j * r.uniform(0.12, 0.2))
    return widen(lp(x, 3600), r, 14, 1.0)


def steps(dur, seed, rate=1.8, lo=200, hi=2200, soft=0.035):
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.15
    while tq < dur - 0.1:
        k = tt(0.14); place1(x, bp(colored(len(k), r, -0.3), lo, hi) * np.exp(-k / soft) * np.minimum(1, k / 0.006) * r.uniform(0.6, 1), tq); tq += 1 / rate * r.uniform(0.92, 1.08)
    return widen(x, r, 6, 0.4)


def rustle(seed, dur=0.6):
    r = rng(seed); t = tt(dur)
    return fades(bp(colored(len(t), r, -0.3), 400, 3000) * np.sin(np.pi * t / dur) ** 2, 0.01, 0.05)


def room(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -1.0), 350) * 0.5 + 0.08 * bp(colored(n, r, -0.3), 800, 2500) * (0.6 + 0.4 * smooth_noise(n, r, 2)), r, 21, 1.0)


def wind(dur, seed, lo=150, hi=900):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.5 + 0.5 * smooth_noise(n, r, 0.5)), r, 17, 1.0)


def whoosh(dur=0.3, seed=1):
    r = rng(seed); t = tt(dur); k = t / dur
    x = bp(colored(len(t), r, -0.5), 250, 2600) * np.sin(np.pi * k) ** 2
    return widen(fades(x, 0.005, 0.03), r, 9, 0.8)


def tick(seed, bright=1.0):
    """a leaf meeting a steel edge: a tiny rounded tick with a short soft ring (< 3.5 kHz)"""
    r = rng(seed); t = tt(0.35)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in [(r.uniform(1900, 2300) * bright, 0.6, 0.06), (r.uniform(2900, 3300) * bright, 0.25, 0.03)])
    x += 0.4 * bp(colored(len(t), r, -0.3), 500, 2500) * np.exp(-t / 0.01)
    return fades(lp(x, 3600), 0.002, 0.05)


def leaves_wind(dur, seed):
    """wind through autumn leaves: a soft rustle that comes and goes"""
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.2), 600, 3500) * (0.25 + 0.75 * smooth_noise(n, r, 0.3) ** 2) * 0.6 + bp(colored(n, r, -0.8), 120, 600) * 0.3, r, 17, 1.0)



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



def speech_env():
    w = json.load(open(P + "projects/ronin-short/voice/words.json"))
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



# ---------------------------------------------------------------- new sounds for this short
def snowfall(dur, seed):
    """the hush of falling snow at night: very soft, dark air with slow movement"""
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -1.1), 900) * (0.7 + 0.3 * smooth_noise(n, r, 0.25)), r, 21, 1.0)


def crunch(dur, seed, rate=1.8, n_feet=1, run=False):
    """steps in snow: a soft granular crunch per step (small grains under ~3 kHz), several walkers"""
    r = rng(seed); x = np.zeros(ns(dur))
    for w in range(n_feet):
        tq = r.uniform(0.05, 0.6)
        while tq < dur - 0.2:
            d = 0.16 if not run else 0.11; k = tt(d)
            g = bp(colored(len(k), r, -0.2), 350, 2800) * (np.minimum(1, k / 0.01) * np.exp(-k / (d * 0.45)))
            g *= 0.6 + 0.4 * (r.random(len(k)) > 0.6)
            place1(x, lp(g, 3000) * r.uniform(0.5, 1.0), tq); tq += (1 / rate) * r.uniform(0.9, 1.1)
    return widen(x / max(1, np.sqrt(n_feet)), r, 9, 0.7)


def draw_ring(seed):
    """a short sword drawn from its scabbard: a soft scrape rising to a quiet steel ring (< 3.6 kHz)"""
    r = rng(seed); t = tt(1.3)
    scrape = bp(colored(len(t), r, -0.2), 900, 3200) * np.clip(t / 0.25, 0, 1) * np.exp(-np.maximum(0, t - 0.25) / 0.03)
    ring = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-np.maximum(0, t - 0.25) / d) for f, a, d in [(1720, 0.4, 0.5), (2630, 0.25, 0.3), (3310, 0.12, 0.2)]) * (t > 0.25)
    return fades(lp(scrape * 0.7 + ring * 0.6, 3600), 0.01, 0.2)


def thump(seed, dur=0.5, f0=90):
    """a body / bar / lantern landing: a low rounded thud"""
    r = rng(seed); t = tt(dur)
    x = np.sin(2 * np.pi * f0 * t * (1 + 0.3 * np.exp(-t / 0.02))) * np.exp(-t / 0.08) + 0.5 * lp(colored(len(t), r, -0.8), 500) * np.exp(-t / 0.03)
    return fades(x, 0.002, 0.1)


def creak(seed, dur=0.9, f0=180):
    """a heavy wooden gate swinging: a slow, rough, low creak (rounded, no high squeal)"""
    r = rng(seed); t = tt(dur); f = f0 * (1 + 0.25 * np.sin(np.pi * t / dur))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph)) * (0.6 + 0.4 * smooth_noise(len(t), r, 18)) * np.sin(np.pi * t / dur) ** 1.5
    return fades(lp(x, 1400), 0.02, 0.1)


def slide(seed, dur=0.5):
    """a wooden sliding door in its track: a dry rumbling slide"""
    r = rng(seed); t = tt(dur)
    x = bp(colored(len(t), r, -0.5), 180, 1500) * (0.7 + 0.3 * smooth_noise(len(t), r, 30)) * np.sin(np.pi * t / dur) ** 0.7
    return fades(x, 0.01, 0.05)


def murmur(dur, seed, people=6):
    """a night street: a murmur of distant voices (formant-shaped noise swells, no words), far laughter"""
    r = rng(seed); n = ns(dur); x = np.zeros(n)
    for p in range(people):
        f1 = r.uniform(400, 800); env_ = smooth_noise(n, r, r.uniform(2, 4)) ** 3
        x += bp(colored(n, r, -0.3), f1, f1 * 2.2) * env_ * r.uniform(0.4, 1.0)
    return widen(lp(x, 2600), r, 19, 1.0)


def laugh(seed, n=5, f0=170):
    """a far, wordless laugh: voiced pulses, soft"""
    r = rng(seed); x = np.zeros(ns(0.2 * n + 0.4))
    for i in range(n):
        d = 0.13; k = tt(d); f = f0 * (1 - 0.06 * i / n)
        v = sum(np.sin(2 * np.pi * f * m * k) / m ** 1.3 for m in range(1, 8)) + 0.5 * bp(colored(len(k), r, 0), 700, 2400)
        place1(x, bp(v, 200, 2600) * np.sin(np.pi * k / d) ** 1.5 * (1 - 0.12 * i), 0.04 + i * 0.18)
    return x


def gulp(seed):
    """a swallow of sake: a low liquid glug"""
    r = rng(seed); x = np.zeros(ns(0.7))
    for i in range(2):
        t = tt(0.18); f = 220 * (1 + 0.8 * t / 0.18)
        place1(x, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.18) ** 2 * 0.8 + 0.2 * lp(colored(len(t), r, -0.6), 900) * np.exp(-t / 0.05), 0.05 + i * 0.28)
    return fades(x, 0.005, 0.05)


def snore(dur, seed):
    """a sleeper's slow breath: soft low noise in and out (no rasp)"""
    r = rng(seed); t = tt(dur); x = lp(colored(len(t), r, -0.6), 700)
    return x * (0.5 - 0.5 * np.cos(2 * np.pi * t / 2.6)) ** 2


def river(dur, seed):
    """a broad river at dawn: a low, steady flow"""
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -0.9), 1100) * (0.8 + 0.2 * smooth_noise(n, r, 0.3)), r, 23, 1.0)


def crow(seed):
    r = rng(seed); x = np.zeros(ns(1.2))
    for i in range(r.integers(2, 4)):
        d = 0.22; k = tt(d); f = 520 * (1 - 0.15 * k / d)
        v = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) / m for m in range(1, 7))
        place1(x, bp(v, 300, 2600) * np.sin(np.pi * k / d) ** 1.2 * (0.9 - 0.2 * i), i * 0.34)
    return lp(x, 2800)


def city(dur, seed):
    """a city far away today: a low steady hum"""
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -1.4), 420) * (0.85 + 0.15 * smooth_noise(n, r, 0.2)), r, 25, 1.0)


def knocks(seed, n=6, span=1.5):
    """ladders set against a wall: a few wooden knocks"""
    r = rng(seed); x = np.zeros(ns(span + 0.4))
    for i in range(n):
        t = tt(0.2); y = np.sin(2 * np.pi * r.uniform(350, 520) * t) * np.exp(-t / 0.03) + 0.4 * bp(colored(len(t), r, -0.4), 300, 1800) * np.exp(-t / 0.01)
        place1(x, y * r.uniform(0.5, 1), r.uniform(0, span))
    return fades(x, 0.002, 0.05)


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    night = lambda d, sd: wind(d, sd, 120, 700) * 0.8 + snowfall(d, sd + 1)
    # 1 hook: snowy night wind, the hush of snow, a lantern's faint flutter
    t0, d, E = seg("hook", 0.4, 0.05); put(E(night(d, 1)), t0, -20, "winter night wind, falling snow")
    # 2-3 corridor + draw: castle room tone, Asano's steps on the boards, the draw, Kira's stumble, Kajikawa's run
    t0, d, E = seg("corridor", 0.05, 0.05, "draw"); put(E(room(d, 10)), t0, -24, "inside Edo Castle")
    put(steps(SH["draw"] - t0 + 1.8, 11, 1.4, 150, 1400, 0.04) * env(ns(SH["draw"] - t0 + 1.8), 0.1, 0.3), t0 + 0.3, -26, "Asano's steps on the floorboards")
    put(draw_ring(12), DRAW - 0.25, -21, "the short sword drawn (soft ring)")
    put(rustle(13, 0.5), STUMBLE, -21, "Kira startles: robes"); put(thump(14, 0.4, 110) * 0.6, STUMBLE + 0.45, -24, "he stumbles back")
    put(steps(1.0, 15, 4.0, 150, 1400, 0.03), STUMBLE + 0.2, -24, "Kajikawa runs in")
    # 4 why: the room, a rustle as Kira turns away
    t0, d, E = seg("why", 0.05, 0.05); put(E(room(d, 20)), t0, -24, "an audience room"); put(rustle(21, 0.6), s(W[2][8] - 3), -26, "Kira turns away")
    # 5 garden: a spring breeze in the blossom, sparse birds; the breeze drops on "that same day"
    t0, d, E = seg("garden", 0.3, 0.1); g = leaves_wind(d, 30) * 0.6 + 0.4 * birds(d, 31, 0.2)
    g *= np.interp(np.arange(ns(d)) / SR + t0, [t0, s(W[3][10]) - 0.2, s(W[3][12]) + 0.4, t0 + d], [1, 1, 0.45, 0.45])
    put(E(g), t0, -24, "a garden breeze in the cherry, birds")
    # 6 free: the corridor, slow steps
    t0, d, E = seg("free", 0.05, 0.05); put(E(room(d, 40)), t0, -24, "the corridor"); put(E(steps(d, 41, 1.3, 150, 1400, 0.04)), t0, -27, "Kira walks away")
    # 7 ako: overcast wind, many slow steps on the bridge planks, a far crow
    t0, d, E = seg("ako", 0.1, 0.1); put(E(wind(d, 50, 150, 900)), t0, -24, "overcast wind at Ako")
    for i in range(4): put(E(steps(d, 51 + i, 1.1, 150, 1300, 0.04)), t0 + i * 0.21, -29, "the retainers cross the bridge")
    put(crow(55), t0 + 1.2, -30, "a far crow")
    # 8 kyoto: a night street: voices, far laughter, sandals; Oishi's gulp; a laugh as he waves
    t0, d, E = seg("kyoto", 0.1, 0.05, "spy"); put(E(murmur(d, 60)), t0, -25, "a Kyoto teahouse street at night")
    put(laugh(61, 5, 190), t0 + 0.8, -30, "far laughter"); put(laugh(62, 4, 230), t0 + 6.0, -31, "another laugh")
    put(steps(DRINK - t0, 63, 1.8, 150, 1200, 0.03), t0 + 0.2, -27, "Oishi's sandals, weaving")
    put(gulp(64), DRINK + 0.1, -22, "a swig of sake"); put(laugh(65, 3, 140), WAVE, -25, "Oishi laughs and waves")
    # 9 spy: quieter: Oishi's slow breath until his eye opens
    t0, d, E = seg("spy", 0.05, 0.1); put(snore(ARGUE - t0, 70) * env(ns(ARGUE - t0), 0.2, 0.3), t0, -26, "Oishi asleep (slow breath)")
    # 10 snow: winter wind + snow; far crunch of the column at the end
    t0, d, E = seg("snow", 0.3, 0.05); put(E(night(d, 80)), t0, -20, "the empty street in the snow")
    put(crunch(d, 81, 1.9, 5) * np.linspace(0, 1, ns(d)) ** 2, t0, -27, "the column walks in (far)")
    # 11 iso: the run: many feet in the snow, ladders against the wall
    t0, d, E = seg("iso", 0.05, 0.02); put(E(night(d, 90) * 0.6), t0, -23, "night")
    put(crunch(SH["gate"] - STORMED, 91, 3.6, 10, True) * env(ns(SH["gate"] - STORMED), 0.15, 0.02), STORMED, -21, "they storm: running in the snow")
    put(knocks(92, 6, 1.2), STORMED + 0.6, -25, "ladders knock against the wall")
    # 12 gate: the bar gives way, the gate swings, the rush
    t0, d, E = seg("gate", 0.02, 0.05); put(E(night(d, 100) * 0.5), t0, -24, "night")
    put(thump(101, 0.6, 75), GATE_OPEN - 0.05, -18, "the gate's bar gives way"); put(creak(102, 1.0, 150), GATE_OPEN, -23, "the gate swings open")
    put(crunch(max(0.4, nxt("gate") - GATE_OPEN), 103, 4.0, 8, True), GATE_OPEN + 0.15, -20, "the ronin pour in")
    # 13 shed: wind, the door slides
    t0, d, E = seg("shed", 0.05, 0.02); put(E(night(d, 110) * 0.8), t0, -22, "the hidden courtyard"); put(slide(111, 0.45), SHED_OPEN, -21, "the shed door slides open")
    # 14 over: wind and snow only; a soft thud as the lantern is set down
    t0, d, E = seg("over", 0.02, 0.3); put(E(night(d, 120)), t0, -21, "wind and snow only"); put(thump(121, 0.3, 140) * 0.5, LANTERN_DOWN, -28, "a lantern set in the snow")
    # 15-16 march + grave: dawn: the river, many steps on the bridge, a crow; then temple birds, kneeling robes
    t0, d, E = seg("march", 0.4, 0.1); put(E(river(d, 130)), t0, -24, "the river at dawn")
    for i in range(5): put(E(steps(d, 131 + i, 1.05, 150, 1200, 0.04)), t0 + i * 0.17, -28, "the column on the bridge")
    put(crow(136), t0 + 0.9, -30, "a crow")
    t0, d, E = seg("grave", 0.1, 0.05); put(E(birds(d, 140, 0.4) + 0.3 * wind(d, 141, 150, 700)), t0, -26, "the temple at dawn"); put(rustle(142, 0.8), BOW - 0.2, -27, "they bow")
    # 17 die: the garden breeze; it drops on "Forty-six did"
    t0, d, E = seg("die", 0.2, 0.05); g = leaves_wind(d, 150) * 0.6 + 0.3 * birds(d, 151, 0.15)
    g *= np.interp(np.arange(ns(d)) / SR + t0, [t0, DIP, DIP + 1.0, t0 + d], [1, 1, 0.3, 0.3]); put(E(g), t0, -24, "the garden; the breeze drops")
    # 18 road: winter wind, one walker's crunch
    t0, d, E = seg("road", 0.2, 0.05); put(E(wind(d, 160, 130, 800)), t0, -23, "a winter road at dawn"); put(E(crunch(d, 161, 1.6, 1)), t0, -25, "one walker")
    # 19 end: today: birds, a far city, a breeze
    t0 = SH["end"]; d = DUR - t0
    put((birds(d, 170, 0.5) + 0.5 * leaves_wind(d, 171) + 0.6 * city(d, 172)) * env(ns(d), 0.3, 1.6), t0, -24, "Sengaku-ji today: birds, a far city")
    return b, cues


def music_track():
    b = buf()
    put = lambda x, t0, db, p=0.0: place(b, pan(x, p) if x.ndim == 1 else x, t0, dbg(db))
    LAMENT = [(deg(IN, 5), 1.2), (deg(IN, 6), 0.7), (deg(IN, 8), 1.4), (deg(IN, 7), 0.8), (deg(IN, 5), 2.0)]   # D Eb A G D
    HOME = [(deg(YO, 5), 0.9), (deg(YO, 6), 0.6), (deg(YO, 8), 1.4), (deg(YO, 7), 0.8), (deg(YO, 5), 2.0)]     # D E A G D

    def phrase(notes, t0, db, sc=1.0, p=0.1, seed=10):
        tq = t0
        for i, (m, dd) in enumerate(notes):
            put(shaku(m, dd * sc * 1.05, meri=i in (0, 2, 4), seed=seed + i), tq, db, p); tq += dd * sc

    def ostinato(t0, t1, db, sc, pat, beat=0.4, chips=True, p=0.2, detune=0.0):
        tq = t0; i = 0
        while tq < t1 - 0.2:
            m = deg(sc, pat[i % len(pat)]); put(koto(m + detune * np.sin(i), 1.2, bright=0.55), tq, db, p)
            if chips and i % 2 == 0: put(chip(m + 12, 0.2), tq, db - 10, p)
            tq += beat; i += 1

    # hook: a low taiko heartbeat in the snow, a dark sho, the lament on the shakuhachi
    put(sho([D - 12, D - 11], SH["corridor"] + 0.6, 0.8, 0.8, 1), 0.0, -20)
    for k in range(3): put(taiko(1 + k, 1.4, 1.6), 0.1 + k * 1.05, -17)
    phrase(LAMENT, 0.5, -17, 0.55, seed=10)
    # corridor: the court: a stately yo-scale koto line over a sho
    t0, t1 = SH["corridor"], SH["draw"]; put(sho([D - 12, D - 5, D + 2], t1 - t0 + 0.4, 1.0, 0.6, 2), t0, -20)
    ostinato(t0 + 0.1, t1, -20, YO, [5, 7, 8, 7, 5, 4], 0.55)
    # draw: tension, then a taiko hit and a sharp in-scale bend on "drew"; held drone
    t0, t1 = SH["draw"], SH["why"]; put(sho([D - 24, D - 12, D - 11], t1 - t0 + 0.4, 0.4, 0.6, 3), t0, -19)
    put(taiko(4, 1.0), DRAW - 0.02, -15); put(koto(deg(IN, 8), 1.8, bend=1.0, bright=0.8), DRAW, -16, -0.2); put(chip(deg(IN, 8) + 12, 0.3), DRAW, -26)
    put(taiko(5, 1.3), STUMBLE + 0.05, -18)
    # why: questioning: sparse in-scale koto, rests
    t0, t1 = SH["why"], SH["garden"]; put(sho([D - 12, D - 5], t1 - t0 + 0.3, 0.6, 0.4, 4), t0, -22)
    for i, (k2, dt) in enumerate([(6, 0.2), (5, 0.9), (8, 2.1), (7, 3.1)]): put(koto(deg(IN, k2), 1.6, bright=0.6), t0 + dt, -20, 0.2 * (-1) ** i)
    # garden: the shakuhachi lament alone over a soft pad, slow; it thins and stops before "that same day"
    t0, t1 = SH["garden"], SH["free"]; put(sho([D - 12, D - 7], t1 - t0 + 0.4, 1.4, 1.2, 5), t0, -22)
    phrase(LAMENT[:4], t0 + 0.3, -18, 0.75, seed=20)
    # free: a low drone, one koto note bent down ("walked free")
    t0, t1 = SH["free"], SH["ako"]; put(sho([D - 24, D - 23], t1 - t0 + 0.4, 0.6, 0.6, 6), t0, -20)
    put(koto(deg(IN, 3), 3.0, bend=-1.0, bright=0.5, t_bend=0.5), s(W[4][3] - 3), -18, 0.1)
    # ako: the lament in full, slow, over a sho; a soft taiko like a far drum
    t0, t1 = SH["ako"], SH["kyoto"]; put(sho([D - 12, D - 5, D - 11], t1 - t0 + 0.6, 1.0, 1.0, 7), t0, -20)
    phrase(LAMENT, t0 + 0.2, -17, 0.62, seed=30); put(taiko(8, 1.6, 2.0) * 0.7, t0 + 0.2, -21)
    # kyoto: lighter, a little tipsy: a yo-scale koto + chip tune with a wobble; a slip on "Drinking"
    t0, t1 = SH["kyoto"], SH["spy"]; put(sho([D - 12, D - 5], t1 - t0 + 0.3, 0.5, 0.5, 8), t0, -24)
    ostinato(t0 + 0.05, DRINK - 0.1, -19, YO, [5, 7, 8, 10, 8, 7], 0.3, detune=0.2)
    put(koto(deg(YO, 8), 1.4, bend=-1.0, bright=0.6, t_bend=0.15), DRINK + 0.05, -19)
    ostinato(WAVE, t1, -20, YO, [8, 10, 8, 7], 0.3, detune=0.2)
    # spy: the tune stops; a quiet pad; one high in-scale note as his eye opens ("argue")
    t0, t1 = SH["spy"], SH["snow"]; put(sho([D - 12, D - 11], t1 - t0 + 0.4, 0.8, 0.8, 9), t0, -23)
    put(koto(deg(IN, 11), 2.5, bright=0.85), ARGUE, -18, 0.25); put(chip(deg(IN, 11) + 12, 0.3), ARGUE, -27, 0.25)
    # snow: near silence, a low drone; a slow taiko pulse begins under "two years later"
    t0, t1 = SH["snow"], SH["iso"]; put(sho([D - 24, D - 12], t1 - t0 + 0.3, 1.2, 0.2, 10), t0, -21)
    tq = t0 + 1.4
    while tq < t1 - 0.1: put(taiko(11, 1.3, 1.4) * 0.8, tq, -19); tq += 0.75
    # iso + gate: the raid: taiko drive, an in-scale koto ostinato, the figure on "stormed", a big hit on the gate
    t0, t1 = SH["iso"], SH["shed"]; put(sho([D - 24, D - 12, D - 11], t1 - t0 + 0.2, 0.3, 0.3, 11), t0, -20)
    tq = t0; i = 0
    while tq < t1 - 0.1: put(taiko(12 + i % 3, 1.1 if i % 2 else 1.4, 1.0), tq, -16 if i % 2 == 0 else -19); tq += 0.375; i += 1
    ostinato(t0 + 0.05, t1, -19, IN, [5, 6, 8, 6, 5, 3, 5, 6], 0.1875, p=-0.2)
    put(taiko(20, 1.6, 2.0), GATE_OPEN, -14)
    # shed: everything drops to a drone and two slow heartbeats
    t0, t1 = SH["shed"], SH["over"]; put(sho([D - 24, D - 23, D - 12], t1 - t0 + 0.2, 0.1, 0.4, 12), t0, -19)
    for k in range(2): put(taiko(21 + k, 1.6, 1.6), t0 + 0.4 + k * 1.1, -18)
    # over: silence (wind only)
    # march: dawn: the lament softened into the yo scale, over a warm sho
    t0, t1 = SH["march"], SH["grave"]; put(sho([D - 12, D - 5, D + 2], t1 - t0 + 0.8, 1.5, 0.8, 13), t0 + 0.2, -20)
    phrase(HOME[:3], t0 + 0.6, -18, 0.75, seed=40)
    # grave: one temple bell as Oishi bows
    put(convolve_st(bonsho(8.0), make_ir(2.8, 5)) * 0.9, BOW, -21)
    # die: near silence: a very low pad that fades away on "Forty-six did"
    t0, t1 = SH["die"], SH["road"]; put(sho([D - 24, D - 12], DIP - t0 + 1.2, 1.5, 1.2, 14), t0, -22)
    # road: a distant shakuhachi, low-passed, unresolved (in scale)
    t0, t1 = SH["road"], SH["end"]; put(lp(sho([D - 12, D - 7], t1 - t0 + 0.4, 1.0, 0.8, 15), 1800), t0, -23)
    for i, (m, dd) in enumerate(LAMENT[:3]): put(lp(shaku(m, dd * 0.9, seed=50 + i), 2200), t0 + 0.6 + sum(x[1] for x in LAMENT[:i]) * 0.85, -20, 0.2)
    # end: the home phrase resolves in the yo scale: shakuhachi + koto + a full sho chord, a last high ting
    t0 = SH["end"]; put(sho([D - 12, D - 5, D + 2, D + 4, D + 9], DUR - t0, 1.5, 2.2, 16), t0, -18)
    phrase(HOME, t0 + 0.4, -16, 0.9, seed=60)
    for i, m in enumerate([deg(YO, 5), deg(YO, 7), deg(YO, 8), deg(YO, 10)]): put(koto(m, 2.5, bright=0.7), t0 + 0.3 + i * 0.9, -21, 0.2)
    put(koto(deg(YO, 10), 3.0, bright=0.9), DUR - 2.4, -19, 0.1); put(chip(deg(YO, 10) + 12, 0.5), DUR - 2.4, -28, 0.1)
    return convolve_st(b, make_ir(1.6, 9)) * 0.35 + b


def main():
    v, sr = read_wav(P + "projects/ronin-short/voice/voice.wav"); assert sr == SR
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
