"""Sound for "Operation Neptune Spear" (Abbottabad, 2 May 2011), pixel-3d-short. Own synthesis only (dsp.py).
Timeline from src/videos/neptune/timing.ts with the same shot anchors and events as Neptune.tsx. Writes mix.wav,
stems, stem_bed.wav and cues.md.
Real sounds: helicopter rotor thump (blade passes + turbine, the stealth birds kept low and dull), soft clock ticks
under the countdown, a desk lamp room, a page, a projector hum, a night town in May (crickets, a far dog), embers
crackling, wind in pines, the crash (a heavy low thud and metal, dust), boots on dirt and concrete, kit rattle,
suppressed shots heard from a distance (dull low "thups", never a hit), radio squelch and hiss, drives dropped into a
bag, a far explosion through walls, the lift, the open sea at dawn (wind and surf).
Brief: no celebratory music, no game-style effects. FULL silence from the cut to black until the radio squelch.
Music (our own): D minor / aeolian. A sparse felt-piano for the hunt over a dark pad; a low pulse that builds from the
ridge through the raid and cuts dead at black; a low drone after the call; a held, unresolved low chord at sea.
Rules: nothing screechy above ~4 kHz, rounded transients, big hits in gaps or low and under the voice."""
import json, os, re, sys
import numpy as np
from scipy.signal import fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/neptune/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.8
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
BLACK = s(LE[11] + 12)
SH = {"hook": 0.0, "hook2": at(0, 5), "file": at(1), "board": at(2), "map": at(3), "model": at(4), "trash": at(4, 8),
      "window": at(5), "brief": at(6), "ridge": at(7), "flyby": at(8), "arrive": at(8, 3), "crash": at(9), "safe": at(10),
      "go": at(10, 6), "guest": at(11), "main": at(11, 4), "stairs": at(11, 8), "third": at(11, 11), "black": BLACK,
      "drives": at(13), "fire": at(13, 5), "lift": at(13, 9), "sea": at(14), "end": at(15), "fin": DUR}
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]
# events: the same frames as Neptune.tsx
TICKS = [s(24 + 30 * k) for k in range(5)]                    # the hook countdown steps a second
POP = s(6)                                                    # "9:00" pops on black
VANISH = s(W[1][6] - 2); STRING = s(W[2][4] - 2)
HL = [s(W[4][1] - 2), s(W[4][3] - 2), s(W[4][5] - 2)]
NOD = s(W[6][2] - 1); IMPACT = s(W[9][1])
FLASHES = [s(W[11][0] - 2 + 8 + d) for d in (0, 4, 7, 15, 19, 34)]
STAIR_FLASH = [s(W[11][8] - 2 + 14), s(W[11][8] - 2 + 18)]
DROP = [s(W[13][4] - 4), s(W[13][4] + 10)]; BOOM = s(W[13][5] + 2); LIFT = s(W[13][9] - 2)
NINE_AT = s(W[15][0] - 4); MORPH_AT = s(W[15][5] - 2)
_rs = json.load(open(P + "projects/neptune-short/voice/radio/radio_span.json"))
CALL = _rs["start"] + VO                                      # the radio transmission (squelch open .. tail) in video time
CALL_END = _rs["end"] + VO
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
D = 50                                                        # D3
AEO = [0, 2, 3, 5, 7, 8, 10]                                  # D E F G A Bb C
deg = lambda k, base=D: base + AEO[k % 7] + 12 * (k // 7)


def buf():
    return np.zeros((2, N))


def env(n, a=0.02, r=0.02):
    e = np.ones(n); na, nr = max(1, ns(a)), max(1, ns(r))
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.minimum(e[-nr:], np.linspace(1, 0, nr)); return e


def seg(k, a=0.02, r=0.02, k2=None):
    t0, t1 = SH[k], nxt(k2 or k)
    return t0, t1 - t0, lambda x: x * env(x.shape[-1], a, r)


def curve(t0, dur, pts):
    """an envelope over [t0, t0 + dur] from (absolute time, value) points"""
    tx = t0 + np.arange(ns(dur)) / SR; return np.interp(tx, [p[0] for p in pts], [p[1] for p in pts])


def place1(x, y, t0):
    i = ns(t0); j = min(len(x), i + len(y))
    if j > i: x[i:j] += y[:j - i]


# ---------------------------------------------------------------- sounds
def rotor(dur, seed, rate=4.6, near=0.5, rate_pts=None, t0=0.0):
    """a helicopter: blade-pass thumps (low sine + dull noise, a little slap when near), the turbine's soft roar and a
    faint low whine; `rate` thumps/s, or a rate curve (absolute time points) for spin-up / wind-down"""
    r = rng(seed); n = ns(dur)
    rt = curve(t0, dur, rate_pts) if rate_pts else np.full(n, rate)
    ph = np.cumsum(rt) / SR; idx = np.nonzero(np.diff(np.floor(ph)) > 0)[0]
    imp = np.zeros(n); imp[idx] = r.uniform(0.75, 1.0, len(idx)) * np.where(np.arange(len(idx)) % 2, 0.85, 1.0)
    k = tt(0.16)
    ker = np.sin(2 * np.pi * 62 * k) * np.exp(-k / 0.035) * np.minimum(1, k / 0.004)
    ker += 0.6 * bp(colored(len(k), r, -0.6), 70, 500) * np.exp(-k / 0.03)
    ker += near * 0.35 * bp(colored(len(k), r, -0.2), 400, 1700) * np.exp(-k / 0.01)
    x = fftconvolve(imp, ker)[:n]
    x += (0.08 + 0.12 * near) * bp(colored(n, r, -0.4), 500, 1800) * (0.85 + 0.15 * smooth_noise(n, r, 0.6))
    x += 0.25 * lp(colored(n, r, -1.2), 160)
    x += near * 0.012 * np.sin(2 * np.pi * np.cumsum(1100 + 30 * (rt - rt.mean())) / SR)
    return lp(x, 900 + 2600 * near)


def ticker(seed):
    """a soft clock tick: a short rounded wooden click"""
    r = rng(seed); t = tt(0.12)
    x = np.sin(2 * np.pi * 1350 * t) * np.exp(-t / 0.012) + 0.5 * bp(colored(len(t), r, -0.3), 600, 2600) * np.exp(-t / 0.004)
    return fades(lp(x, 3200), 0.001, 0.02)


def room(dur, seed, hum=0.0):
    r = rng(seed); n = ns(dur)
    x = lp(colored(n, r, -1.0), 350) * 0.5 + 0.06 * bp(colored(n, r, -0.3), 700, 2200) * (0.6 + 0.4 * smooth_noise(n, r, 2))
    if hum: x += hum * (np.sin(2 * np.pi * 100 * tt(dur)) + 0.4 * np.sin(2 * np.pi * 200 * tt(dur))) * 0.05
    return widen(x, r, 21, 1.0)


def wind(dur, seed, lo=150, hi=900):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.5 + 0.5 * smooth_noise(n, r, 0.5)), r, 17, 1.0)


def rustle(seed, dur=0.6):
    r = rng(seed); t = tt(dur)
    return fades(bp(colored(len(t), r, -0.3), 400, 3000) * np.sin(np.pi * t / dur) ** 2, 0.01, 0.05)


def crickets(dur, seed, rate=1.4):
    """a May night: a few crickets, soft and low (kept under ~3.4 kHz), each a burst of short pulses"""
    r = rng(seed); x = np.zeros(ns(dur))
    for c in range(3):
        f0 = r.uniform(2700, 3300); tq = r.uniform(0, 0.8); per = r.uniform(0.6, 1.1)
        while tq < dur - 0.4:
            for j in range(r.integers(3, 6)):
                k = tt(0.03); place1(x, np.sin(2 * np.pi * f0 * k) * np.sin(np.pi * k / 0.03) ** 2 * r.uniform(0.4, 1.0) / (1 + c), tq + j * 0.045)
            tq += per * r.uniform(0.85, 1.15) / rate * 1.4
    return widen(lp(x, 3500), r, 13, 1.0)


def dog(seed):
    """a far dog barking twice: voiced, low-passed by distance"""
    r = rng(seed); x = np.zeros(ns(1.2))
    for i in range(2):
        d = 0.16; k = tt(d); f = 380 * (1 - 0.25 * k / d)
        v = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) / m for m in range(1, 7)) + 0.4 * bp(colored(len(k), r, 0), 500, 2000)
        place1(x, v * np.sin(np.pi * k / d) ** 0.8 * (1 - 0.2 * i), i * 0.42)
    return lp(x, 1100)


def crackle(dur, seed, rate=9):
    """embers: sparse tiny pops over a low breathing hiss"""
    r = rng(seed); n = ns(dur); x = 0.25 * lp(colored(n, r, -0.8), 700) * (0.6 + 0.4 * smooth_noise(n, r, 1.5))
    for _ in range(int(dur * rate)):
        k = tt(0.02); place1(x, bp(colored(len(k), r, 0), 900, 3200) * np.exp(-k / 0.003) * r.uniform(0.2, 1.0), r.uniform(0, dur - 0.05))
    return widen(lp(x, 3400), r, 9, 0.8)


def steps(dur, seed, rate=1.8, lo=150, hi=1800, soft=0.035, feet=1):
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(feet):
        tq = r.uniform(0.02, 0.3)
        while tq < dur - 0.1:
            k = tt(0.14); place1(x, bp(colored(len(k), r, -0.3), lo, hi) * np.exp(-k / soft) * np.minimum(1, k / 0.006) * r.uniform(0.6, 1), tq); tq += 1 / rate * r.uniform(0.9, 1.1)
    return widen(x / np.sqrt(feet), r, 6, 0.4)


def kit(dur, seed, rate=3.0):
    """kit and straps on a moving body: soft small rattles (dull, low)"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(int(dur * rate)):
        k = tt(0.06); place1(x, bp(colored(len(k), r, -0.2), 900, 2600) * np.exp(-k / 0.012) * r.uniform(0.2, 0.7), r.uniform(0, max(0.01, dur - 0.1)))
    return widen(lp(x, 3000), r, 7, 0.6)


def thump(seed, dur=0.5, f0=90):
    r = rng(seed); t = tt(dur)
    x = np.sin(2 * np.pi * f0 * t * (1 + 0.3 * np.exp(-t / 0.02))) * np.exp(-t / 0.08) + 0.5 * lp(colored(len(t), r, -0.8), 500) * np.exp(-t / 0.03)
    return fades(x, 0.002, 0.1)


def crash(seed):
    """the helicopter coming down hard: a deep thud, a dull metal groan and crumple, then dirt and debris settling"""
    r = rng(seed); t = tt(2.6)
    x = np.sin(2 * np.pi * 42 * t * (1 + 0.5 * np.exp(-t / 0.03))) * np.exp(-t / 0.35) * 1.2
    x += 0.8 * lp(colored(len(t), r, -0.7), 900) * np.exp(-t / 0.12)
    x += sum(a * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / d) for f, a, d in [(212, 0.3, 0.45), (347, 0.22, 0.3), (531, 0.15, 0.25), (809, 0.08, 0.18)])
    deb = bp(colored(len(t), r, -0.4), 300, 2400) * np.clip((t - 0.08) / 0.1, 0, 1) * np.exp(-np.maximum(0, t - 0.1) / 0.7) * 0.35
    return fades(lp(x + deb, 3000) * np.minimum(1, t / 0.003), 0.002, 0.4)


def dust(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.4), 300, 2600) * (0.6 + 0.4 * smooth_noise(n, r, 1.2)), r, 15, 1.0)


def shot(seed):
    """a suppressed shot heard from outside, behind walls: a dull low thup with a short room tail, no crack"""
    r = rng(seed); t = tt(0.5)
    x = np.sin(2 * np.pi * 120 * t * (1 + 0.6 * np.exp(-t / 0.008))) * np.exp(-t / 0.035)
    x += 0.7 * bp(colored(len(t), r, -0.5), 150, 1100) * np.exp(-t / 0.02) + 0.18 * lp(colored(len(t), r, -0.8), 500) * np.exp(-t / 0.15)
    return fades(lp(x, 1400), 0.001, 0.1)


def squelch(seed, dur=0.18):
    """a radio key: a click and a short burst of band noise"""
    r = rng(seed); t = tt(dur)
    x = bp(colored(len(t), r, 0), 400, 3000) * (0.8 * np.exp(-t / 0.06)) + np.sin(2 * np.pi * 900 * t) * np.exp(-t / 0.005) * 0.6
    return fades(lp(x, 3400), 0.001, 0.03)


def hiss(dur, seed):
    r = rng(seed); n = ns(dur)
    return bp(colored(n, r, -0.1), 450, 3200) * (0.85 + 0.15 * smooth_noise(n, r, 6))


def clatter(seed, n=3):
    """drives dropped into a bag: small plastic knocks, then the bag settling"""
    r = rng(seed); x = np.zeros(ns(0.8))
    for i in range(n):
        k = tt(0.08); place1(x, (np.sin(2 * np.pi * r.uniform(900, 1500) * k) * np.exp(-k / 0.01) + 0.4 * bp(colored(len(k), r, -0.2), 700, 2600) * np.exp(-k / 0.006)) * r.uniform(0.5, 1), 0.03 + i * r.uniform(0.05, 0.09))
    place1(x, rustle(seed + 1, 0.35) * 0.6, 0.15)
    return fades(lp(x, 3200), 0.001, 0.05)


def boom(seed):
    """a far explosion heard through a compound wall: a long low rumble with a soft front"""
    r = rng(seed); t = tt(4.5)
    x = lp(colored(len(t), r, -1.2), 220) * (np.minimum(1, t / 0.03) * np.exp(-t / 1.1)) * 1.4
    x += np.sin(2 * np.pi * 38 * t * (1 + 0.4 * np.exp(-t / 0.05))) * np.exp(-t / 0.4)
    x += 0.25 * bp(colored(len(t), r, -0.6), 200, 900) * np.exp(-t / 0.25)
    return fades(x, 0.002, 0.8)


def surf(dur, seed, period=7.5):
    """the open sea: slow swells of broadband wash under a steady wind"""
    r = rng(seed); n = ns(dur); t = np.arange(n) / SR
    sw = (0.5 - 0.5 * np.cos(2 * np.pi * t / period + r.uniform(0, 6))) ** 2
    x = lp(colored(n, r, -0.7), 1800) * (0.25 + 0.75 * sw) + 0.5 * lp(colored(n, r, -1.3), 300)
    return widen(x, r, 23, 1.0)


# ---------------------------------------------------------------- instruments
def piano(m, dur=3.5, bright=0.5):
    """a soft felt piano: stretched harmonics, fast high decay, a felt hammer thud"""
    t = tt(dur); f = hz(m)
    x = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + 0.0004 * k * k) * t) * np.exp(-t * (0.7 + k * 0.9)) / k ** (1.6 - bright) for k in range(1, 9))
    x += 0.08 * lp(colored(len(t), rng(int(m)), -0.8), 900) * np.exp(-t / 0.006)
    return fades(lp(x * np.minimum(1, t / 0.004), 3200), 0.002, 0.3)


def pad(notes, dur, att=1.5, rel=1.5, seed=1, cut=900):
    """a dark string-like pad: detuned harmonic stacks through a low-pass, slow swells"""
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for m in notes:
        for det in (-0.004, 0.0, 0.004):
            ph = 2 * np.pi * hz(m) * (1 + det) * t + r.uniform(0, 6)
            x += sum(np.sin(k * ph) / k for k in range(1, 7))
    x = lp(x, cut) * (0.85 + 0.15 * smooth_noise(len(t), r, 0.2)) * np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / rel)
    return widen(x / (3 * len(notes)), r, 15, 1.0)


def pulse(seed, f0=46, size=1.0):
    """the low pulse: a soft sub heartbeat with a felt click"""
    r = rng(seed); t = tt(0.7)
    x = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.7 * np.exp(-t / 0.018))) / SR) * np.exp(-t / (0.16 * size))
    x += 0.12 * lp(colored(len(t), r, -0.8), 900) * np.exp(-t / 0.008)
    return fades(x, 0.001, 0.15)


def bass(m, dur=0.3):
    """a muted synth bass tick for the raid's eighths"""
    t = tt(dur); ph = 2 * np.pi * hz(m) * t
    return fades(lp(np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph), 700) * np.exp(-t / 0.07) * np.minimum(1, t / 0.003), 0.001, 0.04)


def sub_hit(seed, dur=3.0):
    """a low hit for the countdown's pop: a falling sub with a soft air tail"""
    r = rng(seed); t = tt(dur)
    x = np.sin(2 * np.pi * np.cumsum(55 * (1 + 0.6 * np.exp(-t / 0.05)) * (1 - 0.25 * t / dur)) / SR) * np.exp(-t / 0.7)
    x += 0.15 * lp(colored(len(t), r, -1), 400) * np.exp(-t / 0.4)
    return fades(x * np.minimum(1, t / 0.003), 0.002, 0.5)


def glass(notes, dur, seed):
    """the morph to "10 YEARS": a soft glassy swell (sine partials, slow attack, below 3 kHz)"""
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for m in notes:
        x += (np.sin(2 * np.pi * hz(m) * t + r.uniform(0, 6)) + 0.2 * np.sin(4 * np.pi * hz(m) * t)) * (1 + 0.004 * np.sin(2 * np.pi * 4.5 * t))
    return widen(lp(x / len(notes), 3000) * np.minimum(1, t / 0.5) * np.minimum(1, np.maximum(0, dur - t) / 1.6), r, 13, 1.0)


# ---------------------------------------------------------------- tracks
def speech_env():
    w = json.load(open(P + "projects/neptune-short/voice/words.json"))
    e = np.zeros(N)
    for x in w:
        a, z = ns(x["s"] + VO), ns(x["e"] + VO); e[max(0, a):min(N, z)] = 1
    k = ns(0.12); e = fftconvolve(e, np.ones(k) / k, "same") > 0.01            # fft: np.convolve took minutes here
    h = np.hanning(ns(0.25)); return np.clip(fftconvolve(e.astype(float), h / h.sum(), "same"), 0, 1)


def limiter(x, ceil_db=-1.5, rel=0.08):
    from scipy.ndimage import minimum_filter1d
    c = dbg(ceil_db); g = np.minimum(1, c / np.maximum(np.abs(x).max(0), 1e-9))
    g = minimum_filter1d(g, ns(0.004) * 2 + 1)
    out = np.empty_like(g); cur = 1.0; k = np.exp(-1 / ns(rel))
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * k; out[i] = cur
    return x * out


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what, p=None):
        if p is not None and x.ndim == 1: x = pan(x, p)
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    night = lambda d, sd: wind(d, sd, 120, 600) * 0.5 + crickets(d, sd + 1)
    # 1 hook: black, the rotors come in from far; soft ticks under the countdown; hook2: the rotors pass, the night town
    d = SH["file"]; e = curve(0, d, [(0, 0), (0.15, 0.35), (2.0, 0.8), (SH["hook2"] + 0.5, 1.0), (SH["file"] - 0.6, 0.35), (SH["file"], 0)])
    put(widen(rotor(d, 1, 4.6, 0.35) * e, rng(2), 13, 1.0), 0.0, -18, "rotor thump from black, passing")
    for i, t in enumerate(TICKS): put(ticker(10 + i), t, -24, "countdown tick")
    t0, d, E = seg("hook2", 0.6, 0.05); put(E(night(d, 20)), t0, -27, "a May night in the town: crickets")
    put(dog(21), t0 + 1.1, -32, "a far dog")
    # 2-3 office + board: a lamp room, a page; the board's room
    t0, d, E = seg("file", 0.05, 0.05, "board"); put(E(room(d, 30, 0.2)), t0, -26, "an office at night (lamp hum)")
    put(rustle(31, 0.7), t0 + 0.4, -26, "a page in the file")
    t0, d, E = seg("board", 0.05, 0.05); put(E(room(d, 40)), t0, -26, "the corkboard room")
    # 4-5 the briefing: projector hum; the model; then the yard: embers
    t0, d, E = seg("map", 0.05, 0.05, "model"); put(E(room(d, 50, 0.5)), t0, -26, "the briefing room (projector hum)")
    t0, d, E = seg("trash", 0.2, 0.05); put(E(night(d, 60) * 0.7), t0, -27, "the yard at night")
    put(E(crackle(d, 61)), t0, -25, "the trash pit: embers crackling")
    # 6 window: the street at night, a dog far off
    t0, d, E = seg("window", 0.05, 0.1); put(E(night(d, 70)), t0, -27, "the street at night"); put(dog(71), t0 + 1.4, -33, "a far dog")
    # 7 brief: the briefing room; a chair creaks as he stands
    t0, d, E = seg("brief", 0.1, 0.05); put(E(room(d, 80, 0.4)), t0, -26, "the briefing room"); put(rustle(81, 0.5), NOD - 0.3, -28, "a suit sleeve")
    # 8 ridge: wind in the pines; the rotors far off at the end
    t0, d, E = seg("ridge", 0.4, 0.02); put(E(wind(d, 90, 150, 1000)), t0, -23, "wind in the pines on the ridge")
    put(rotor(d, 91, 4.7, 0.2) * curve(t0, d, [(t0, 0), (t0 + d * 0.5, 0.05), (t0 + d, 0.5)]), t0, -18, "rotors far off, coming")
    # 9 flyby + arrive: the two helicopters pass low, then over the compound
    t0 = SH["flyby"]; d = SH["crash"] - t0
    e = curve(t0, d, [(t0, 0.55), (t0 + 0.9, 1.0), (SH["arrive"] + 0.2, 0.75), (t0 + d, 0.7)])
    x = rotor(d, 100, 4.7, 0.6) * e; y = rotor(d, 101, 4.45, 0.45) * e * 0.7
    pp = np.clip(curve(t0, d, [(t0, -0.6), (SH["arrive"], 0.6), (t0 + d, 0.2)]), -1, 1)
    th = (pp + 1) * np.pi / 4; put(np.stack([x * np.cos(th), x * np.sin(th)]) * 1.4 + widen(y, rng(102), 17, 1.0), t0, -18, "two helicopters pass low, then hover")
    put(wind(d, 103, 150, 800) * env(ns(d), 0.2, 0.05), t0, -27, "night wind")
    # 10 crash: the near rotor strains, then the hit, dust; the rotor winds down
    t0, d, E = seg("crash", 0.02, 0.05)
    put(E(rotor(d, 110, 0, 0.8, [(t0, 4.7), (IMPACT, 4.4), (IMPACT + 0.5, 3.6), (t0 + d, 2.2)], t0) * curve(t0, d, [(t0, 0.9), (IMPACT, 1.0), (IMPACT + 0.4, 0.7), (t0 + d, 0.45)])), t0, -18, "the first helicopter, losing lift")
    put(crash(111), IMPACT - 0.02, -16, "the crash: a deep thud and metal (under 'crashes')")
    put(dust(t0 + d - IMPACT, 112) * env(ns(t0 + d - IMPACT), 0.05, 0.4), IMPACT + 0.05, -25, "dust in the rotor wash")
    # 11 safe + go: the wounded bird idling down, the other one hovering far, kit and boots across the yard
    t0, d, E = seg("safe", 0.05, 0.05, "go"); dd = SH["guest"] - t0
    put(E(rotor(d, 120, 0, 0.6, [(t0, 2.2), (t0 + d, 1.2)], t0) * np.linspace(0.45, 0.15, ns(d))), t0, -19, "the downed rotor winding down")
    put(rotor(dd, 121, 4.6, 0.15) * env(ns(dd), 0.3, 0.3), t0, -24, "the second helicopter, far")
    put(E(dust(d, 122)) * 0.5, t0, -28, "dust settling")
    put(kit(SH["go"] - t0, 123, 4), t0 + 0.3, -25, "the team climbs out: kit")
    t0, d, E = seg("go", 0.05, 0.05); put(E(steps(d, 124, 3.4, 150, 1500, 0.03, 6)), t0, -21, "running on dirt (the team)")
    put(E(kit(d, 125, 6)), t0, -25, "kit rattle")
    # 12 guest: suppressed shots, dull and distant; main: the door and boots; stairs: concrete, two more; third: breath
    t0, d, E = seg("guest", 0.05, 0.05); put(E(night(d, 130) * 0.6), t0, -28, "night by the guesthouse")
    for i, t in enumerate(FLASHES): put(shot(131 + i), t, -24 - 2 * (i % 2), "a suppressed shot, muffled", 0.25)
    t0, d, E = seg("main", 0.05, 0.05); put(E(room(d, 140)), t0, -27, "inside the main house")
    put(thump(141, 0.5, 80), t0 + 0.15, -24, "the door"); put(E(steps(d, 142, 3.0, 150, 1800, 0.025, 4)), t0 + 0.2, -22, "boots on concrete")
    t0, d, E = seg("stairs", 0.05, 0.05); put(E(steps(d, 150, 3.2, 180, 2000, 0.022, 3)), t0, -21, "boots up concrete stairs")
    for i, t in enumerate(STAIR_FLASH): put(shot(151 + i), t, -24, "a suppressed shot upstairs, muffled", -0.1)
    t0, d, E = seg("third", 0.05, 0.005); put(E(room(d, 160) * 0.7), t0, -28, "the third-floor landing: still")
    # 13 black: FULL silence (the narrator alone), then the radio transmission in the voice
    # (the squelch, hiss and radio filter are in the voice itself since v4: voice/radio/radio_splice.py)
    # 14 drives: a dark room, drives into the bag; fire: the boom from the road, embers; lift: the rotors away
    t0, d, E = seg("drives", 0.4, 0.05); put(E(room(d, 180)), t0, -27, "a dark room upstairs")
    for i, t in enumerate(DROP): put(clatter(181 + i, 3 - i), t, -23, "drives dropped into a bag")
    t0, d, E = seg("fire", 0.05, 0.05); put(E(night(d, 190) * 0.6), t0, -28, "the road at night")
    put(boom(191), BOOM, -17, "the downed helicopter destroyed: a far boom through the wall")
    put(crackle(nxt("fire") - BOOM - 0.3, 192, 14) * env(ns(nxt("fire") - BOOM - 0.3), 0.6, 0.1), BOOM + 0.3, -23, "fire crackling")
    t0, d, E = seg("lift", 0.1, 0.3); dl = SH["sea"] - t0 + 1.0
    put(rotor(dl, 200, 0, 0.6, [(t0, 4.2), (LIFT, 4.7), (t0 + dl, 4.8)], t0) * curve(t0, dl, [(t0, 0.55), (LIFT, 0.8), (LIFT + 0.6, 1.0), (t0 + dl, 0)]), t0, -18, "the helicopter lifts away")
    # 15-16 sea: wind and surf at grey dawn; end: the same, slowly away
    t0 = SH["sea"]; d = DUR - t0
    put((surf(d, 210) + 0.6 * wind(d, 211, 150, 900)) * env(ns(d), 1.2, 2.0), t0, -21, "the open sea at dawn: wind and surf")
    return b, cues


def music_track():
    b = buf()
    put = lambda x, t0, db, p=0.0: place(b, pan(x, p) if x.ndim == 1 else x, t0, dbg(db))
    # hook: a low hit as "9:00" pops on black, a dark low drone under the hook
    put(sub_hit(1), POP, -17)
    put(pad([D - 24, D - 17], SH["file"] + 0.8, 1.2, 1.0, 1, 500), 0.0, -21)
    # the hunt (file -> brief): a dark pad and a sparse felt piano; notes on the beats
    t0 = SH["file"]; put(pad([D - 12, D - 5, D + 3], SH["model"] - t0 + 1.0, 2.0, 1.2, 2, 700), t0, -23)
    for k, dt in [(7, 0.4), (4, 1.6), (2, 3.0)]: put(piano(deg(k), 3.5, 0.4), t0 + dt, -22, 0.15)
    put(piano(deg(-7), 5.0, 0.2), VANISH, -19, -0.1)                                     # "vanished": a low D
    put(piano(deg(4), 3.0, 0.5), SH["board"] + 0.3, -22, 0.1)
    put(piano(deg(11), 4.0, 0.6), STRING, -19, 0.2); put(piano(deg(7), 4.0, 0.4), STRING + 0.02, -24, 0.2)   # "courier": the amber string
    for k, dt in [(9, 0.4), (7, 1.5), (5, 2.6)]: put(piano(deg(k), 3.0, 0.4), SH["map"] + dt, -22, -0.1)
    for i, t in enumerate(HL): put(piano(deg(7 + 2 * i), 3.0, 0.55), t, -20, 0.15 * (i - 1))  # walls, wire, phone
    t0 = SH["model"]; put(pad([D - 12, D - 9, D - 5], SH["brief"] - t0 + 0.8, 1.2, 1.0, 3, 650), t0 + 1.0, -23)
    put(piano(deg(2), 4.0, 0.3), SH["window"] + 0.5, -23, 0.1)
    t0 = SH["brief"]; put(pad([D - 16, D - 9, D - 4], SH["ridge"] - t0 + 0.6, 1.5, 0.8, 4, 650), t0, -22)   # Bb: darker
    put(piano(deg(-4), 5.0, 0.2), NOD, -19); put(piano(deg(-7), 5.0, 0.2), NOD + 0.01, -24)
    # the raid: a low pulse from the ridge that builds, a muted bass in eighths from "safe", cut dead at black
    t0 = SH["ridge"]; put(pad([D - 24, D - 12], BLACK - t0, 2.0, 0.01, 5, 400), t0, -22)
    tq, i = t0 + 0.6, 0
    while tq < BLACK - 0.05:
        if IMPACT - 0.6 < tq < IMPACT + 0.9: tq += 0.1; continue                         # a breath around the crash
        u = (tq - t0) / (BLACK - t0); per = 1.0 if tq < SH["flyby"] else 0.8 if tq < SH["safe"] else 0.6 if tq < SH["guest"] else 0.5
        if tq + 0.7 < BLACK: put(pulse(10 + i % 4), tq, -21 + 7 * u)
        tq += per; i += 1
    put(sub_hit(20, 2.5), IMPACT, -18)
    tq, i = SH["safe"] + 0.3, 0; pat = [0, 0, 3, 0, 5, 0, 3, 1]
    while tq < BLACK - 0.2:
        u = (tq - SH["safe"]) / (BLACK - SH["safe"]); put(bass(deg(pat[i % 8], D - 24) + 12, 0.3), tq, -24 + 6 * u); tq += 0.25 if tq < SH["guest"] else 0.25; i += 1
    t0 = SH["stairs"]; put(pad([D - 12, D - 11, D - 5], BLACK - t0, 0.6, 0.01, 6, 900), t0, -22)      # a tight cluster on the climb
    # after the call: a low drone, sparse low piano, no lift
    t0 = CALL_END + 0.3; put(pad([D - 24, D - 17], SH["sea"] - t0 + 1.0, 2.5, 1.5, 7, 450), t0, -21)
    for k, dt in [(0, 0.6), (-2, 3.2)]: put(piano(deg(k), 5.0, 0.2), SH["drives"] + dt, -22, 0.1)
    put(piano(deg(-3), 5.0, 0.2), SH["lift"] + 0.6, -22, -0.1)
    # sea + end: a held, unresolved low chord (D, A, F, E), "9:00" returns with a low note, a glassy swell into "10 YEARS"
    t0 = SH["sea"]; put(pad([D - 24, D - 17, D - 9, D + 2], DUR - t0, 2.5, 2.5, 8, 650), t0, -20)
    put(piano(deg(-7), 6.0, 0.2), NINE_AT, -19); put(piano(deg(4), 6.0, 0.3), NINE_AT + 0.02, -23, 0.1)
    put(glass([D + 12, D + 19, D + 15, D + 26], DUR - MORPH_AT, 9), MORPH_AT, -27)
    return convolve_st(b, make_ir(2.2, 9)) * 0.35 + b


def main():
    v, sr = read_wav(P + "projects/neptune-short/voice/voice.wav"); assert sr == SR
    voice = buf(); place(voice, v[0] if v.shape[0] == 1 else v, VO)
    voice *= dbg(-17.0 - integrated(voice))
    sfx, cues = sfx_track(); sfx *= dbg(-28.0 - integrated(sfx))
    mus = music_track(); mus = mus[:, :N] if mus.shape[1] > N else mus; mus *= dbg(-27.0 - integrated(mus))
    duck = speech_env()
    mus *= 1 - (1 - dbg(-9)) * duck
    sfx *= 1 - (1 - dbg(-6)) * duck
    # the silence: nothing but the voice from the cut to black until the squelch
    gate = np.ones(N); a, z = ns(BLACK), ns(CALL - 0.01); fl = ns(0.08)
    gate[a:z] = 0; gate[a - fl:a] = np.linspace(1, 0, fl)
    sfx *= gate
    mgate = gate.copy(); mgate[a:ns(CALL_END + 0.3)] = 0; mus *= mgate               # no music under the call either
    trim = dbg(-15.0 - integrated(voice + mus + sfx))
    voice, mus, sfx = voice * trim, mus * trim, sfx * trim
    full = limiter(voice + mus + sfx); bed = limiter(mus + sfx)
    for name, x in [("mix", full), ("stem_voice", voice), ("stem_music", mus), ("stem_sfx", sfx), ("stem_bed", bed)]:
        write_wav(os.path.join(HERE, name + ".wav"), x)
    with open(os.path.join(HERE, "cues.md"), "w") as f:
        f.write("# Cues (s, event, level dB)\n\nFull silence (music and SFX) from %.2f (cut to black) to %.2f (radio squelch).\n\n" % (BLACK, CALL)
                + "\n".join(f"- {t:6.2f}  {w}  ({d})" for t, w, d in sorted(cues)) + "\n")
    print(f"mix {integrated(full):.1f} LUFS, TP {true_peak(full):.1f} dBTP, {full.shape[1] / SR:.2f} s; bed {integrated(bed):.1f} LUFS")


if __name__ == "__main__":
    main()
