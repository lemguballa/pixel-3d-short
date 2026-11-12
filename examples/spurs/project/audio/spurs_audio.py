"""Sound for "The Battle of the Golden Spurs" (1302), pixel-3d-short. Own synthesis only (dsp.py).
Timeline from src/videos/spurs/timing.ts with the same shot anchors and events as Spurs.tsx. Writes mix.wav, stems,
stem_bed.wav and cues.md. Tone: an underdog story with relish, grave on the deaths, wry at the end.
Real sounds: a summer field (larks, wind in the grass), the militia shifting (gear, murmurs), horses walking and then a
galloping rumble, wordless battle shouts, the ditch: splashes, mud, wooden thumps and metal clanks, horses whinnying
(nothing gory), the skittles ball rumbling on planks then a mud plop, crows and wind at dusk, the church's room tone and
metal clinks as spurs are hung, a cart's wooden wheels. Lessons from Weinsberg applied: no hard-gated noise textures,
transients rounded and sparse in the beds, nothing above ~4 kHz that can screech.
Music: our own Flemish-flavoured score in G Dorian: a tabor (frame drum) march for the militia, a shawm-like reed
tune (the "townsmen" tune D G A Bb A G), a driving low pulse for the charge that stops dead at the ditches, a grave
drone at dusk, a warm chord in the church, a deadpan two-pluck sting on "and took the spurs home"."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/spurs/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "fieldIso": at(1), "column": at(2), "line": at(3), "goodday": at(4), "laugh": at(5), "ditchIso": at(6),
      "charge": at(7), "crash": at(8), "advance": at(9), "skittles": at(10), "after": at(11), "church": at(12), "spur": at(13),
      "return": at(14), "end": DUR}
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]
# events: same frames as Spurs.tsx
GOODDAY = s(W[4][3] - 3)
FALLS = [s(W[8][1] - 2), s(W[8][3] + 2), s(W[8][6] - 1), s(W[8][9] + 1)]
ROLL = s(W[10][0] + 4)
MUD = s(W[10][13])
AWAY = s(W[15][0] - 2)
# the chest reaches the cart: the carry path (4.13 m at 1.4 m/s, eased) ends 3.25 s into the shot; loading + 0.45 s
LOADED = at(14) + 3.25 + 0.45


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



# ---------------------------------------------------------------- field and battle
def hooves(dur, seed, rate=1.6, n=1, gallop=False):
    """hoofbeats on turf: rounded low thuds (walk: four-beat; gallop: three quick + a gap), no click"""
    r = rng(seed); x = np.zeros(ns(dur))
    for h in range(n):
        tq = r.uniform(0, 0.4); cyc = (0.42 if gallop else 1.0) * r.uniform(0.93, 1.07)
        offs = [0, 0.11, 0.22] if gallop else [0, 0.25, 0.5, 0.75]
        while tq < dur - 0.2:
            for o in offs:
                k = tt(0.09); y = lp(colored(len(k), r, -0.9), 420) * np.sin(np.pi * np.minimum(1, k / 0.006)) * np.exp(-k / 0.03)
                place1(x, y * r.uniform(0.6, 1.0) / max(1, n) ** 0.4, tq + o * cyc)
            tq += cyc
    return widen(lp(x, 900), r, 8, 0.7)


def rumble(dur, seed):
    """a charge of many horses far off: a smooth low roar that swells"""
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -1.2), 180) * (0.7 + 0.3 * smooth_noise(n, r, 3)) + 0.3 * bp(colored(n, r, -0.6), 150, 600), r, 13, 1.0)


def shouts(dur, seed, n=12):
    """many voices shouting, wordless: voiced band noise in swelling waves (no words, no screams)"""
    r = rng(seed); x = np.zeros(ns(dur)); t = tt(dur)
    for v in range(n):
        f0 = r.uniform(140, 260); tq = r.uniform(0, dur * 0.3)
        while tq < dur - 0.6:
            d = r.uniform(0.5, 1.1); k = tt(d); f = f0 * (1 + 0.15 * np.sin(np.pi * k / d))
            y = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) / m ** 1.2 for m in range(1, 7)) * np.sin(np.pi * k / d) ** 1.5
            place1(x, bp(y + 0.4 * colored(len(k), r, -0.3), 250, 2200) * r.uniform(0.3, 0.8) / n ** 0.5, tq); tq += d + r.uniform(0.2, 0.9)
    return widen(lp(x, 2600), r, 19, 1.0)


def whinny(seed, dur=0.9):
    """a horse's whinny: a falling, wavering voiced cry, rounded"""
    r = rng(seed); t = tt(dur); f = 900 - 500 * t / dur + 60 * np.sin(2 * np.pi * 11 * t) * (t / dur)
    x = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) / m ** 1.3 for m in range(1, 6)) * np.sin(np.pi * t / dur) ** 0.8
    return fades(lp(x + 0.2 * colored(len(t), r, -0.4), 3200), 0.02, 0.15)


def splash(seed, dur=0.8):
    """a heavy body into a muddy ditch: low thump + a wet, low-passed slosh (no splat)"""
    r = rng(seed); t = tt(dur)
    x = lp(colored(len(t), r, -1.0), 220) * np.exp(-t / 0.12) * 1.6 + bp(colored(len(t), r, -0.4), 300, 2200) * np.exp(-t / 0.25) * 0.6
    return widen(fades(x, 0.002, 0.2), r, 9, 0.8)


def clank(seed):
    """metal on metal / wood: a short rounded clank (low-passed, no ring above ~4 kHz)"""
    r = rng(seed); t = tt(0.5)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in [(r.uniform(420, 620), 1, 0.08), (r.uniform(1100, 1500), 0.5, 0.05), (r.uniform(2100, 2600), 0.25, 0.03)])
    return fades(lp(x + 0.3 * lp(colored(len(t), r, -0.6), 900) * np.exp(-t / 0.02), 3800), 0.001, 0.1)


def thump(seed):
    r = rng(seed); t = tt(0.3); return fades(lp(colored(len(t), r, -0.9), 300) * np.exp(-t / 0.05), 0.001, 0.05)


def larks(dur, seed):
    """skylarks high over a summer field: soft trills, sparse, kept under 4 kHz"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(max(1, int(dur * 0.8))):
        i0 = r.uniform(0, max(0.01, dur - 0.8)); f0 = r.uniform(2200, 3400)
        k = tt(r.uniform(0.3, 0.6)); f = f0 + 250 * np.sin(2 * np.pi * 18 * k)
        place1(x, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * k / k[-1]) ** 2 * r.uniform(0.3, 0.7), i0)
    return widen(lp(x, 3900), r, 14, 1.0)


def roll(dur, seed):
    """a wooden ball rolling fast on planks: a smooth low rumble with a soft plank rhythm"""
    r = rng(seed); n = ns(dur); t = tt(dur)
    return lp(colored(n, r, -1.0), 400) * (0.75 + 0.25 * np.sin(2 * np.pi * 9 * t) ** 2)


def wheels(dur, seed):
    """a handcart's wooden wheels on a dirt road: a low rumble with soft bumps"""
    r = rng(seed); x = lp(colored(ns(dur), r, -1.0), 300) * 0.6
    for _ in range(int(dur * 2)):
        place1(x, thump(int(r.integers(1000))) * r.uniform(0.3, 0.6), r.uniform(0, max(0.01, dur - 0.3)))
    return widen(x, r, 7, 0.6)


def clinks(dur, seed, n=5):
    """spurs set on pegs: soft metal clinks, rounded"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(n):
        t = tt(0.25); f = r.uniform(1300, 2200)
        place1(x, lp(np.sin(2 * np.pi * f * t) * np.exp(-t / 0.05) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t / 0.03), 3600) * r.uniform(0.4, 0.9), r.uniform(0.2, max(0.21, dur - 0.3)))
    return x


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    field = lambda d, sd: wind(d, sd, 200, 1200) * 0.7 + 0.5 * larks(d, sd + 1)
    # 1 hook: a summer field, the militia's low murmur
    t0, d, E = seg("hook", 0.3, 0.05); put(E(field(d, 1) + 0.35 * babble(d, 2)), t0, -19, "summer field, larks, the line murmurs")
    # 2 fieldIso: wind over the field
    t0, d, E = seg("fieldIso", 0.05, 0.05); put(E(field(d, 3)), t0, -20, "the field from above")
    # 3 column: horses walking, gear
    t0, d, E = seg("column", 0.05, 0.05); put(E(hooves(d, 4, 1.0, 2)), t0, -19, "the column: horses walking (two near, soft)"); put(E(field(d, 5) * 0.6), t0, -22, "field")
    put(jingle(6, 0.6), t0 + 0.8, -22, "mail and harness")
    # 4 line + 5 goodday: the militia shifting
    t0, d, E = seg("line", 0.05, 0.05); put(E(field(d, 7) * 0.6 + 0.4 * babble(d, 8)), t0, -20, "the line: murmurs, wind")
    t0, d, E = seg("goodday", 0.05, 0.05); put(E(field(d, 9) * 0.5), t0, -22, "field"); put(whoosh(0.2, 10, True), GOODDAY - 0.1, -21, "crash-zoom whoosh")
    # 6 laugh: knights laughing (wordless, voiced chuckles), a horse snorts
    t0, d, E = seg("laugh", 0.05, 0.05); put(E(field(d, 11) * 0.6), t0, -21, "field")
    put(shouts(1.4, 12, 3) * 0.6, s(W[5][3] - 2), -22, "the knights' laughter (wordless)")
    # 7 ditchIso: spades in earth, water
    t0, d, E = seg("ditchIso", 0.05, 0.05); put(E(field(d, 13) * 0.6), t0, -21, "field")
    for i in range(int(d * 1.6)): put(thump(14 + i), t0 + 0.3 + i / 1.6, -24, "a spade in wet earth")
    # 8 charge: the rumble and the near hooves at gallop, battle shouts rising
    t0, d, E = seg("charge", 0.05, 0.02); put(E(rumble(d, 20)), t0, -14, "the charge: many horses")
    put(E(hooves(d, 21, 1, 3, True)), t0, -16, "galloping hooves near"); put(E(shouts(d, 22)), t0, -20, "battle shouts (wordless)")
    # 9 crash: splashes, thumps, clanks, whinnies at each fall; shouts
    t0, d, E = seg("crash", 0.02, 0.1); put(E(rumble(d, 23) * np.linspace(1, 0.2, ns(d))), t0, -16, "the charge breaks")
    put(E(shouts(d, 24, 14)), t0, -20, "battle shouts")
    for i, tf in enumerate(FALLS):
        put(splash(25 + i), tf + 0.2, -15, "a horse into the ditch"); put(clank(30 + i), tf + 0.3, -19, "armour clank")
        if i % 2 == 0: put(whinny(35 + i), tf - 0.1, -20, "a horse whinnies")
    for i in range(6): put(clank(40 + i), t0 + 0.6 + i * (d - 1) / 6, -22, "pikes and goedendags meet armour")
    # 10 advance: many feet forward, a shout
    t0, d, E = seg("advance", 0.05, 0.05); put(E(steps(d, 50, 2.2, 150, 1200, 0.04) * 1.2), t0, -18, "the line steps forward"); put(E(shouts(d, 51, 10)), t0, -20, "a shout goes up")
    # 11 skittles: the ball rumbles on planks, then a mud plop and silence
    t0, d, E = seg("skittles", 0.05, 0.05); put(E(field(d, 52) * 0.5), t0, -23, "village green")
    tm = MUD - 0.6; put(roll(max(0.1, tm - ROLL), 53) * env(ns(max(0.1, tm - ROLL)), 0.05, 0.05), ROLL, -17, "the ball rumbles down the planks")
    put(splash(54, 0.5) * 0.7, tm, -18, "... into the mud: plop")
    # 12 after: dusk: wind, crows, the riderless horse grazing (a soft snort)
    t0, d, E = seg("after", 0.3, 0.05); put(E(wind(d, 55, 150, 700)), t0, -18, "dusk wind over the field")
    put(caw(56), t0 + 1.0, -23, "a crow"); put(caw(57), t0 + 3.6, -25, "a crow, far")
    # 13 church + 14 spur: room tone, spurs hung (soft clinks)
    t0, d, E = seg("church", 0.1, 0.05); put(E(room(d, 58)), t0, -22, "the church"); put(clinks(d, 59, 6), t0, -22, "spurs hung on pegs")
    t0, d, E = seg("spur", 0.05, 0.05); put(E(room(d, 60)), t0, -22, "the church, quiet")
    # 15 return: overcast, steps, the cart's wheels as it rolls away
    t0 = SH["return"]; d = DUR - t0; put((wind(d, 61, 150, 800) * 0.7) * env(ns(d), 0.1, 1.6), t0, -20, "1382: grey wind")
    put(steps(max(0.3, LOADED - 0.45 - t0), 62, 1.8, 150, 1400, 0.04), t0 + 0.05, -21, "two men carry the chest")
    put(thump(63), LOADED - 0.05, -18, "the chest onto the cart")
    put(wheels(max(0.3, DUR - LOADED - 0.4), 64) * env(ns(max(0.3, DUR - LOADED - 0.4)), 0.3, 1.2), LOADED + 0.1, -19, "the cart rolls away")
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


def reed(m, dur):
    """a shawm-like reed: bright odd/even harmonics, soft attack, low-passed (never shrill)"""
    t = tt(dur); f = hz(m) * (1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k ** 0.9 for k in range(1, 9))
    return fades(lp(x, 3000) * np.minimum(1, t / 0.04) * np.minimum(1, (dur - t) / 0.1), 0.005, 0.04)


def tabor(seed, dur=0.35):
    """a frame drum: a rounded low thump with a little skin noise"""
    r = rng(seed); t = tt(dur); f = 110 * (1 + 0.3 * np.exp(-t / 0.02))
    return fades(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12) + 0.25 * bp(colored(len(t), r, -0.5), 200, 1500) * np.exp(-t / 0.03), 0.001, 0.05)


def music_track():
    b = buf(); G = 55                                                # G Dorian (G3 = 55)
    put = lambda x, t0, db, p=0.0: place(b, pan(x, p) if x.ndim == 1 else x, t0, dbg(db))
    TUNE = [(G + 7, 0.3), (G + 12, 0.3), (G + 14, 0.3), (G + 15, 0.6), (G + 14, 0.3), (G + 12, 0.8)]   # D G A Bb A G

    def tune(t0, db, sc=1.0):
        tq = t0
        for m, dd in TUNE: put(reed(m, dd * sc * 0.97), tq, db, 0.1); tq += dd * sc

    def march(t0, t1, db, beat=0.5):
        tq = t0; i = 0
        while tq < t1 - 0.1:
            put(tabor(i), tq, db + (0 if i % 4 == 0 else -4), -0.1); tq += beat; i += 1

    # hook: drone + tabor march + the townsmen tune (underdog relish)
    put(pad([G - 12, G - 5], SH["fieldIso"] + 0.4, 0.35, 0.5, 0.6, 1), 0.0, -14); march(0.1, SH["fieldIso"], -17); tune(0.3, -17)
    # fieldIso + column: the French: a stately, darker fifth with a slow pulse
    t0, t1 = SH["fieldIso"], SH["line"]; put(pad([G - 14, G - 7, G - 2], t1 - t0 + 0.3, 0.35, 0.6, 0.6, 2), t0, -14)
    tq = t0 + 0.2
    while tq < t1 - 0.3: put(timp(G - 26, 1.2) * 0.6, tq, -18); tq += 1.0
    # line: the militia: march + plucked figure
    t0, t1 = SH["line"], SH["goodday"]; put(pad([G - 12, G - 5, G], t1 - t0 + 0.2, 0.4, 0.4, 0.4, 3), t0, -15); march(t0 + 0.1, t1, -18)
    for i in range(int((t1 - t0) / 0.5)): put(pluck([G + 12, G + 19, G + 15, G + 19][i % 4], 0.45, 0.6), t0 + 0.1 + i * 0.5, -19, 0.2)
    # goodday: the march stops; one polite pluck on "good day"
    put(pluck(G + 19, 0.6, 0.9), GOODDAY + 0.05, -15); put(pluck(G + 24, 0.9, 0.9), GOODDAY + 0.3, -15)
    # laugh: smug French: a swaggering low figure
    t0, t1 = SH["laugh"], SH["ditchIso"]; put(pad([G - 14, G - 7, G - 2], t1 - t0 + 0.2, 0.4, 0.4, 0.5, 4), t0, -15)
    for i in range(int((t1 - t0) / 0.6)): put(pluck([G - 2, G + 5, G + 2, G + 5][i % 4], 0.6, 0.5), t0 + 0.1 + i * 0.6, -18, -0.2)
    # ditchIso: explaining: the tune, slower, a sly turn
    t0, t1 = SH["ditchIso"], SH["charge"]; put(pad([G - 12, G - 5, G + 3], t1 - t0 + 0.2, 0.4, 0.6, 0.4, 5), t0, -15); tune(t0 + 0.4, -18, 1.2)
    # charge: driving low pulse (timp) accelerating, held drone
    t0, t1 = SH["charge"], SH["crash"]; put(pad([G - 24, G - 17], t1 - t0 + 0.6, 0.3, 0.2, 0.3, 6), t0, -13)
    tq = t0; k = 0
    while tq < t1 + 0.4: put(timp(G - 24, 0.6) * 0.8, tq, -15); tq += max(0.18, 0.32 - k * 0.02); k += 1
    # crash: the music stops dead at the first fall; only a low sustained note under the chaos, then the tune rises as they push forward
    put(pad([G - 24], FALLS[3] - FALLS[0] + 1.5, 0.2, 0.3, 1.0, 7), FALLS[0], -18)
    t0, t1 = SH["advance"], SH["skittles"]; put(pad([G - 12, G - 5, G, G + 4], t1 - t0 + 0.3, 0.5, 0.2, 0.4, 8), t0, -13); march(t0, t1, -16, 0.4); tune(t0 + 0.05, -15, 0.7)
    # skittles: light plucks, a deflating two-note plink at the mud
    t0, t1 = SH["skittles"], SH["after"]
    for i in range(int((MUD - 0.6 - t0) / 0.3)): put(pluck([G + 12, G + 16, G + 19, G + 16][i % 4], 0.35, 0.6), t0 + 0.1 + i * 0.3, -19)
    put(pluck(G + 12, 0.5, 0.9), MUD - 0.5, -16); put(pluck(G + 5, 1.0, 0.9), MUD - 0.25, -16)
    # after: grave: a hollow low fifth, nearly nothing
    t0, t1 = SH["after"], SH["church"]; put(pad([G - 24, G - 17], t1 - t0 + 0.5, 0.2, 1.2, 1.0, 9), t0, -16)
    # church + spur: warm chord, the tune slow on a soft reed
    t0, t1 = SH["church"], SH["return"]; put(pad([G - 12, G - 5, G + 3, G + 7], t1 - t0 + 0.5, 0.45, 1.0, 1.0, 10), t0, -14); tune(t0 + 0.6, -18, 1.4)
    for i, m in enumerate([G + 12, G + 15, G + 19]): put(bell(m, 2.6), SH["spur"] + 0.3 + i * 0.5, -21, 0.1)
    # return: a dry, quiet pulse; the deadpan two-pluck sting on "and took the spurs home", then a low resolving chord
    t0 = SH["return"]; put(pad([G - 12, G - 7], AWAY - t0 + 0.3, 0.3, 0.6, 0.4, 11), t0, -16)
    put(pluck(G + 19, 0.6, 0.95), AWAY + 0.15, -14); put(pluck(G + 12, 1.4, 0.95), AWAY + 0.42, -14)
    put(pad([G - 12, G - 5, G + 3], DUR - AWAY, 0.35, 0.8, 2.0, 12), AWAY + 0.5, -16)
    return b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/spurs-short/voice/words.json"))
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
    v, sr = read_wav(P + "projects/spurs-short/voice/voice.wav"); assert sr == SR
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
