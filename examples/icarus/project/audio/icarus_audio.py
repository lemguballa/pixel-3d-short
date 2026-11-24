"""Sound for "Daedalus and Icarus" (a myth, the physics, and 1988), pixel-3d-short. Own synthesis only (dsp.py).
Timeline from src/videos/icarus/timing.ts with the same shot anchors and events as Icarus.tsx. Writes mix.wav, stems,
stem_bed.wav and cues.md.
Real sounds: sea on the rocks under a limestone cliff, summer cicadas far inland (kept soft and under ~4 kHz),
gulls, wind at the tower top, feathers and wax on the bench (a bubbling wax pot, a clay lamp's flame), wing beats
(soft low whumps, never gated), the wind of a dive, oars and lapping water, high thin wind at altitude, frost
crackle, sea spray, the 1988 pedal plane (a soft chain-drive whir at pedalling cadence, the propeller's slow hum),
a splash, small waves on a beach.
Music: our own score with an ancient-Greek colour, warm and chiptune-friendly: a lyre-like pluck (kithara), a reedy
double-pipe (aulos-like) line, a frame drum, soft pads; a band-limited square-wave double for the pixel feel. Mode: D
dorian for the island and the flight, D phrygian for the climb and the fall. The hook is high and bright with a frost
chime on "frozen"; the jump swells; the climb rises and thins; "The wax softens" = near silence (a thin high tone,
the wax ticking); the fall and the ring = a slow lament; the physics = light and wry; 1988 = a brighter pulse; the end
resolves the island theme over the sunset."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/icarus/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "crete": at(1), "roof": at(2), "bench": at(3), "warn": at(4), "jump": at(5), "fishers": at(6), "climb": at(7),
      "sunA": at(8), "fall": at(9), "ring": at(10), "notcloser": at(11), "frost": at(12), "harder": at(13), "skim": at(13, 8),
      "route": at(14), "beach": at(15), "end": at(16), "fin": DUR}
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]
# events: same frames as Icarus.tsx
FROZEN = s(W[0][12] - 1)
LOOKUP = s(W[2][10] - 2)
POINT_LOW, POINT_HIGH = s(W[4][2] - 2), s(W[4][11] - 2)
LEAP, FLAP = s(W[5][1] - 1), s(W[5][4] - 3)
FREEZE = s(W[8][2] - 1)
SPLASH = s(W[15][5] - 1)
WAVE = s(W[15][10])
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
D = 50                                                         # D3
DOR = [0, 2, 3, 5, 7, 9, 10]                                   # D dorian (D E F G A B C)
PHR = [0, 1, 3, 5, 7, 8, 10]                                   # D phrygian (D Eb F G A Bb C)
deg = lambda sc, k, base=D: base + sc[k % 7] + 12 * (k // 7)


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


# ---------------------------------------------------------------- sea, air, land
def sea_rocks(dur, seed, near=1.0):
    """waves breaking on rocks below a cliff: slow swells (every ~5-7 s) with a soft wash, no gating"""
    r = rng(seed); n = ns(dur); x = np.zeros(n); tq = r.uniform(0, 2)
    base = lp(colored(n, r, -1.0), 700) * 0.35
    while tq < dur:
        d = r.uniform(2.5, 3.8); k = tt(d)
        w = bp(colored(len(k), r, -0.5), 180, 2400 * near) * (np.sin(np.pi * np.minimum(1, k / d)) ** 2) * np.exp(-k / (d * 0.7))
        place1(x, w * r.uniform(0.6, 1.0), tq); tq += r.uniform(4.5, 6.5)
    return widen(lp(x + base, 3600), r, 21, 1.0)


def lap(dur, seed):
    """small water lapping on a hull / a beach: soft rounded slaps a few times a second, slow movement"""
    r = rng(seed); n = ns(dur); x = lp(colored(n, r, -0.9), 600) * 0.25 * (0.6 + 0.4 * smooth_noise(n, r, 0.4))
    tq = r.uniform(0, 0.5)
    while tq < dur - 0.3:
        k = tt(0.25); place1(x, bp(colored(len(k), r, -0.4), 250, 1600) * np.sin(np.pi * k / 0.25) ** 2 * r.uniform(0.25, 0.6), tq); tq += r.uniform(0.6, 1.3)
    return widen(x, r, 13, 1.0)


def open_sea(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -0.9), 900) * (0.7 + 0.3 * smooth_noise(n, r, 0.25)) * 0.8 + 0.2 * bp(colored(n, r, -0.3), 500, 2200) * smooth_noise(n, r, 0.6) ** 2, r, 19, 1.0)


def wind(dur, seed, lo=150, hi=900, move=0.5):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.5 + 0.5 * smooth_noise(n, r, move)), r, 17, 1.0)


def cicadas(dur, seed):
    """summer cicadas far inland: a soft shimmering buzz band (2.2-3.6 kHz), slow swells, low level"""
    r = rng(seed); n = ns(dur); t = np.arange(n) / SR
    x = bp(colored(n, r, 0), 2200, 3600) * (0.6 + 0.4 * np.sin(2 * np.pi * 28 * t) ** 2) * (0.4 + 0.6 * smooth_noise(n, r, 0.15))
    return widen(lp(x, 3800), r, 23, 1.0)


def gull(seed):
    """a herring gull's call: two or three falling, nasal 'kyow' notes (harmonics, 900-2400 Hz)"""
    r = rng(seed); x = np.zeros(ns(1.2)); tq = 0.0
    for i in range(r.integers(2, 4)):
        d = r.uniform(0.18, 0.3); k = tt(d); f0 = r.uniform(1300, 1600) * (1 - 0.35 * k / d)
        ph = 2 * np.pi * np.cumsum(f0) / SR
        y = sum(np.sin(m * ph) / m for m in range(1, 5)) * np.sin(np.pi * k / d) ** 1.5
        place1(x, lp(y, 3400) * (1 - 0.2 * i), tq); tq += d + r.uniform(0.05, 0.12)
    return x


def flaps(dur, seed, rate=2.0, size=1.0):
    """big feathered wings beating: a soft low whump per down-stroke + a feathery rustle, rounded"""
    r = rng(seed); x = np.zeros(ns(dur)); tq = r.uniform(0, 0.2)
    while tq < dur - 0.2:
        k = tt(0.34); y = lp(colored(len(k), r, -1.0), 500 / size) * np.sin(np.pi * k / 0.34) ** 2 * 1.4
        y += 0.35 * bp(colored(len(k), r, -0.3), 900, 3000) * np.sin(np.pi * k / 0.34) ** 3
        place1(x, y * r.uniform(0.75, 1.0), tq); tq += 1 / rate * r.uniform(0.94, 1.06)
    return widen(x, r, 9, 0.6)


def dive(dur=1.4, seed=1):
    """the wind of a dive: rising filtered air, then easing"""
    r = rng(seed); t = tt(dur); k = t / dur
    z = colored(len(t), r, -0.5); x = bp(z, 200, 900) * (1 - k) + bp(z, 300, 2600) * k
    return widen(fades(x * np.sin(np.pi * k) ** 1.5, 0.02, 0.1), r, 13, 1.0)


def rustle(seed, dur=0.6):
    r = rng(seed); t = tt(dur)
    return fades(bp(colored(len(t), r, -0.3), 400, 3000) * np.sin(np.pi * t / dur) ** 2, 0.01, 0.05)


def bubble_pot(dur, seed):
    """warm wax on a clay lamp: a soft low simmer, rare rounded blips; the flame's breath"""
    r = rng(seed); n = ns(dur); x = lp(colored(n, r, -1.2), 300) * 0.4 * (0.7 + 0.3 * smooth_noise(n, r, 1.0))
    for _ in range(int(dur * 2.5)):
        d = r.uniform(0.05, 0.1); k = tt(d); f0 = r.uniform(250, 500)
        place1(x, np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.5 * k / d)) / SR) * np.sin(np.pi * k / d) ** 2 * r.uniform(0.15, 0.3), r.uniform(0, max(0.01, dur - d)))
    return widen(x, r, 7, 0.5)


def oars(dur, seed, rate=0.5):
    """oars: a wooden creak in the tholes + a soft dip, slow"""
    r = rng(seed); x = np.zeros(ns(dur)); tq = r.uniform(0, 0.8)
    while tq < dur - 0.6:
        k = tt(0.35); creak = np.sin(2 * np.pi * np.cumsum(r.uniform(180, 260) * (1 + 0.15 * np.sin(2 * np.pi * 9 * k))) / SR) * np.sin(np.pi * k / 0.35) ** 2 * 0.3
        dip = bp(colored(len(k), r, -0.5), 250, 1400) * np.exp(-((k - 0.2) / 0.07) ** 2) * 0.6
        place1(x, lp(creak, 1500) + dip, tq); tq += 1 / rate * r.uniform(0.9, 1.1)
    return widen(x, r, 11, 0.6)


def frost(dur, seed, rate=6):
    """rime forming: tiny rounded glassy ticks and a faint crackle (all under ~3.8 kHz, sparse)"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(int(dur * rate)):
        k = tt(0.12); f = r.uniform(1800, 3200)
        place1(x, np.sin(2 * np.pi * f * k) * np.exp(-k / 0.02) * r.uniform(0.15, 0.4), r.uniform(0, max(0.01, dur - 0.12)))
    return widen(lp(x, 3800), r, 7, 1.0)


def chime_frost():
    """the frost burst on "frozen": a cold glassy shimmer (inharmonic bell partials, 1-3.5 kHz) with a crackle"""
    t = tt(2.2)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in [(1046, 0.6, 1.2), (1568, 0.45, 0.9), (2349, 0.35, 0.6), (2793, 0.25, 0.45), (3322, 0.15, 0.3)])
    y = fades(x * np.minimum(1, t / 0.004), 0.002, 0.3); c = frost(0.8, 91, 18).mean(0)
    y[:len(c)] += c * 0.6
    return y


def drip(seed):
    """a bead of warm wax letting go: a soft, low 'tick' with a tiny sizzle (rounded)"""
    r = rng(seed); t = tt(0.25)
    x = np.sin(2 * np.pi * r.uniform(600, 900) * t) * np.exp(-t / 0.025) * 0.6 + bp(colored(len(t), r, -0.2), 800, 2600) * np.exp(-t / 0.04) * 0.25
    return fades(x, 0.002, 0.05)


def thin_tone(dur):
    """the near-silence of the freeze: a thin high sine (2.1 kHz) breathing in and out, very soft"""
    t = tt(dur); return fades(np.sin(2 * np.pi * 2100 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.3 * t)) * np.minimum(1, t / 0.6), 0.2, 0.6)


def fall_whistle(dur=3.0, seed=1):
    """air past a falling body, far away: a pitch that slowly sinks, filtered, distant"""
    r = rng(seed); t = tt(dur); k = t / dur
    f = 900 * (1 - 0.45 * k); x = bp(colored(len(t), r, -0.3), 400, 1600) * 0.6
    x += 0.3 * np.sin(2 * np.pi * np.cumsum(f) / SR)
    return widen(fades(lp(x, 2000) * np.sin(np.pi * np.minimum(1, k * 1.2)) ** 2, 0.1, 0.5), r, 15, 0.8)


def spray(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.2), 600, 3400) * (0.5 + 0.5 * smooth_noise(n, r, 2.0)) * 0.7, r, 9, 1.0)


def chain_whir(dur, seed, cadence=1.6):
    """the pedal plane's drive: a soft chain-and-sprocket whir that swells with each pedal stroke, a low prop hum"""
    r = rng(seed); n = ns(dur); t = np.arange(n) / SR
    whir = bp(colored(n, r, -0.3), 500, 2200) * (0.55 + 0.45 * np.sin(2 * np.pi * cadence * t) ** 2) * 0.5
    hum = (np.sin(2 * np.pi * 46 * t) + 0.4 * np.sin(2 * np.pi * 92 * t)) * (0.7 + 0.3 * np.sin(2 * np.pi * 4.2 * t)) * 0.5
    return widen(lp(whir + hum, 2600), r, 11, 0.7)


def motor(dur, seed):
    """the escort boat's outboard, far: a low putter"""
    r = rng(seed); n = ns(dur); t = np.arange(n) / SR
    x = lp(colored(n, r, -0.6), 400) * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * t) ** 2)
    return widen(lp(x, 900), r, 19, 0.8)


def splash(seed, dur=1.6, size=1.0):
    r = rng(seed); t = tt(dur)
    x = bp(colored(len(t), r, -0.5), 150, 2800) * np.exp(-t / (0.35 * size)) * np.minimum(1, t / 0.008)
    x += lp(colored(len(t), r, -1.0), 300) * np.exp(-t / 0.15) * 1.2
    return widen(fades(x, 0.003, 0.3), r, 9, 0.9)


def whoosh(dur=0.5, seed=1):
    r = rng(seed); t = tt(dur); k = t / dur
    return widen(fades(bp(colored(len(t), r, -0.5), 250, 2400) * np.sin(np.pi * k) ** 2, 0.005, 0.03), r, 9, 0.8)


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    # 1 hook: high thin wind, his wings beating; the frost burst on "frozen"
    t0, d, E = seg("hook", 0.3, 0.05); put(E(wind(d, 1, 300, 1600, 0.8)), t0, -22, "high wind at altitude")
    put(E(flaps(d, 2, 2.4, 0.8)), t0, -22, "Icarus's wings")
    put(chime_frost(), FROZEN, -21, "frost cracks across the wings")
    # 2 crete: the sea on the rocks, cicadas inland, far gulls
    t0, d, E = seg("crete", 0.05, 0.05); put(E(sea_rocks(d, 10, 0.8)), t0, -21, "the sea on the rocks below the cliff")
    put(E(cicadas(d, 11)), t0, -32, "cicadas inland (soft)"); put(gull(12), t0 + 1.4, -29, "a far gull")
    # 3 roof: wind at the tower top, the sea far below, gulls overhead (one on "looks up")
    t0, d, E = seg("roof", 0.05, 0.05); put(E(wind(d, 20) + 0.6 * sea_rocks(d, 21, 0.6)), t0, -21, "wind on the roof, the sea below")
    put(gull(22), t0 + 0.6, -26, "a gull"); put(gull(23), LOOKUP + 0.15, -24, "gulls overhead as he looks up")
    # 4 bench: the wax pot simmering on the clay lamp, feathers handled, the sea far off
    t0, d, E = seg("bench", 0.05, 0.05); put(E(bubble_pot(d, 30)), t0, -22, "the wax pot on the lamp")
    put(E(wind(d, 31) * 0.5 + 0.4 * sea_rocks(d, 32, 0.5)), t0, -25, "wind, the sea far off")
    for i in range(3): put(rustle(33 + i, 0.4), t0 + 0.4 + i * 1.2, -27, "feathers laid in a row")
    # 5 warn: the wind, his robe as he kneels
    t0, d, E = seg("warn", 0.05, 0.05); put(E(wind(d, 40) + 0.5 * sea_rocks(d, 41, 0.6)), t0, -22, "wind, the sea below")
    put(rustle(42, 0.6), t0 + 0.2, -26, "his robe as he kneels"); put(rustle(43, 0.3), POINT_HIGH, -27, "a sleeve as he points up")
    # 6 jump: a crouch, the leap, the wind of the dive, then the wings catch the air
    t0, d, E = seg("jump", 0.05, 0.05); put(E(wind(d, 50, 200, 1200)), t0, -22, "wind at the edge")
    put(rustle(51, 0.25), LEAP - 0.15, -24, "feet push off"); put(dive(1.5, 52), LEAP, -20, "the dive")
    put(flaps(nxt("jump") - FLAP + 0.3, 53, 2.2), FLAP, -19, "their wings catch the air")
    # 7 fishers: open sea, oars, lapping; wing beats passing over
    t0, d, E = seg("fishers", 0.05, 0.05); put(E(open_sea(d, 60) + 0.6 * lap(d, 61)), t0, -21, "the open sea, water on the hulls")
    put(E(oars(d, 62)), t0, -25, "oars in the tholes"); put(whoosh(0.9, 63), t0 + 0.6, -24, "wings pass overhead")
    # 8 climb: wind rising and thinning with height; his wings, then Daedalus's fading behind
    t0, d, E = seg("climb", 0.05, 0.05); put(E(wind(d, 70, 250, 1400) * np.linspace(0.7, 1.1, ns(d))), t0, -21, "wind rising with height")
    put(E(flaps(d, 71, 2.6, 0.9) * np.linspace(1, 0.4, ns(d))), t0, -22, "wing beats")
    # 9 sunA: near silence: the wind drops away; on "softens" the wax ticks as beads let go
    t0, d, E = seg("sunA", 0.05, 0.3); put(E(wind(d, 80, 300, 1200) * np.linspace(0.8, 0.15, ns(d))), t0, -27, "the wind dies away")
    put(E(flaps(FREEZE - t0, 81, 2.6, 0.9)) if FREEZE > t0 + 0.3 else np.zeros(2), t0, -24, "wing beats... until they stop")
    for i in range(6): put(drip(82 + i), FREEZE + 0.2 + i * 0.35 + 0.1 * (i % 2), -26, "wax beads let go")
    put(thin_tone(nxt("sunA") - FREEZE + 0.6), FREEZE, -34, "a thin high tone (the stillness)")
    # 10 fall: far below the glare: a falling whistle, distant
    t0, d, E = seg("fall", 0.3, 0.3); put(fall_whistle(d, 90), t0 + 0.2, -26, "a far falling whistle"); put(E(wind(d, 91, 200, 800)), t0, -28, "wind")
    # 11 ring: the waves, his slow wing beats circling
    t0, d, E = seg("ring", 0.5, 0.1); put(E(open_sea(d, 100) + 0.5 * lap(d, 101)), t0, -22, "the sea, quiet")
    put(E(flaps(d, 102, 1.3, 1.1)), t0, -26, "Daedalus circling, slow wing beats")
    # 12 notcloser: thin high air, wing beats
    t0, d, E = seg("notcloser", 0.05, 0.05); put(E(wind(d, 110, 300, 1600, 0.7)), t0, -22, "high thin air"); put(E(flaps(d, 111, 2.6, 0.8)), t0, -24, "wing beats")
    # 13 frost: cold wind, the rime forming, a shiver
    t0, d, E = seg("frost", 0.05, 0.05); put(E(wind(d, 120, 400, 2000, 0.9)), t0, -22, "cold wind")
    put(E(frost(d, 121, 5) * np.linspace(0.3, 1.0, ns(d))), t0, -22, "rime forming on the feathers")
    # 14 harder: the wind, frost crackle settling
    t0, d, E = seg("harder", 0.05, 0.05); put(E(wind(d, 130, 400, 2000)), t0, -23, "cold wind"); put(E(frost(d, 131, 3)), t0, -25, "frost settling")
    # 15 skim: the sea close, spray at the wingtips, his wing beats
    t0, d, E = seg("skim", 0.05, 0.05); put(E(open_sea(d, 140) + 0.8 * spray(d, 141)), t0, -20, "low over the waves, spray")
    put(E(flaps(d, 142, 1.9)), t0, -23, "Daedalus's wing beats")
    # 16 route: 1988: the plane's chain whir and prop hum, the sea, the escort boat far
    t0, d, E = seg("route", 0.1, 0.05); put(E(chain_whir(d, 150)), t0, -22, "the pedal plane: chain whir, prop hum")
    put(E(open_sea(d, 151)), t0, -25, "the sea"); put(E(motor(d, 152)), t0, -30, "the escort boat far off")
    # 17 beach: the plane comes in, splashes down on "dropped"; small waves; the pilot wades
    t0, d, E = seg("beach", 0.05, 0.05); put(E(lap(d, 160) + 0.6 * open_sea(d, 161)), t0, -22, "small waves on a black-sand beach")
    put(chain_whir(SPLASH - t0, 162) * env(ns(SPLASH - t0), 0.05, 0.2), t0, -23, "the plane coming in")
    put(splash(163, 1.8, 1.2), SPLASH, -17, "the splash (under the voice)")
    put(rustle(164, 0.5) * 0.6, WAVE - 0.2, -27, "the pilot climbs out")
    # 18 end: gentle waves at sunset, one gull
    t0 = SH["end"]; d = DUR - t0
    put(lap(d, 170) * env(ns(d), 0.05, 1.5), t0, -22, "evening waves"); put(open_sea(d, 171) * env(ns(d), 0.05, 1.5), t0, -26, "the sea")
    put(gull(172), t0 + 1.0, -30, "a far gull")
    return b, cues


# ---------------------------------------------------------------- music: our own score, ancient-Greek colour
def lyre(m, dur=1.6, bright=0.6):
    """a kithara-like pluck: harmonics with fast high decay, a soft finger/plectrum attack"""
    t = tt(dur); ph = 2 * np.pi * hz(m) * t
    x = sum(np.sin(ph * k * (1 + 0.0004 * k * k)) * np.exp(-t * (1.2 + k * 1.1)) / k ** (1.6 - bright) for k in range(1, 10))
    x += 0.15 * bp(colored(len(t), rng(int(m * 5)), 0), 900, 3000) * np.exp(-t / 0.005)
    return fades(x * np.minimum(1, t / 0.003), 0.002, 0.1)


def chip(m, dur=0.5):
    t = tt(dur); ph = 2 * np.pi * hz(m) * t
    x = sum(np.sin(k * ph) / k for k in (1, 3, 5, 7, 9))
    return fades(lp(x, 2400) * np.exp(-t / 0.16) * np.minimum(1, t / 0.004), 0.002, 0.05)


def aulos(m, dur, seed=1, vib=True, swell=0.5, slide=0.0):
    """a reedy double-pipe line: odd-leaning buzzy harmonics, a breath attack, delayed vibrato, optional slide in"""
    r = rng(seed); t = tt(dur)
    f = hz(m) * 2 ** ((slide * np.exp(-t / 0.12)) / 12) * (1 + (0.007 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.35) / 0.4, 0, 1) if vib else 0))
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) + 0.55 * np.sin(3 * ph) + 0.3 * np.sin(5 * ph) + 0.2 * np.sin(2 * ph) + 0.12 * np.sin(7 * ph)
    a = np.minimum(1, t / 0.06) * (1 - swell + swell * np.minimum(1, t / max(0.3, dur * 0.5))) * np.minimum(1, (dur - t) / 0.15)
    air = bp(colored(len(t), r, 0), hz(m), min(3800, hz(m) * 6)) * 0.12
    return fades(lp((tone * 0.5 + air) * a, 3400), 0.005, 0.05)


def pad(notes, dur, att=1.2, rel=1.5, seed=1, bright=2400):
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for m in notes:
        for det in (-0.004, 0.004):
            ph = 2 * np.pi * hz(m) * (1 + det) * t + r.uniform(0, 6)
            x += np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    x = lp(x, bright) * (0.85 + 0.15 * smooth_noise(len(t), r, 0.2)) * np.minimum(1, t / att) * np.minimum(1, (dur - t) / rel)
    return widen(x / max(1, 2 * len(notes)), r, 15, 1.0)


def drum(seed, size=1.0, dur=0.9, rim=False):
    """a frame drum (tympanon): a low thump with a skin ring; rim = a lighter edge stroke"""
    r = rng(seed); t = tt(dur); f = (95 if not rim else 210) / size * (1 + 0.3 * np.exp(-t / 0.02))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.22 * size if not rim else 0.07)) + 0.4 * bp(colored(len(t), r, -0.5), 200, 1800) * np.exp(-t / 0.02)
    return fades(x, 0.001, 0.1)


def music_track():
    b = buf()
    put = lambda x, t0, db, p=0.0: place(b, pan(x, p) if x.ndim == 1 else x, t0, dbg(db))
    THEME = [(4, 0.5), (5, 0.25), (4, 0.25), (2, 0.5), (3, 0.5), (1, 0.5), (0, 1.0)]       # the island theme (dorian degrees)

    def theme(t0, db, sc=DOR, speed=1.0, base=7, inst="lyre", p=0.15, chips=True):
        tq = t0
        for k, d in THEME:
            m = deg(sc, base + k)
            if inst == "lyre": put(lyre(m, 1.4, 0.65), tq, db, p)
            else: put(aulos(m, d * speed * 1.1, seed=int(m)), tq, db, p)
            if chips and inst == "lyre": put(chip(m + 12, 0.25), tq, db - 10, p)
            tq += d * speed
        return tq

    def ost(t0, t1, db, sc, pat, beat=0.4, p=-0.15, chips=True, bright=0.55):
        tq = t0; i = 0
        while tq < t1 - 0.2:
            m = deg(sc, pat[i % len(pat)]); put(lyre(m, 1.2, bright), tq, db, p)
            if chips and i % 2 == 0: put(chip(m + 12, 0.2), tq, db - 11, p)
            tq += beat; i += 1

    def drums(t0, t1, db, beat=0.8, pat=(1, 0, 0, 1, 0, 1, 0, 0)):
        tq, i = t0, 0
        while tq < t1 - 0.2:
            if pat[i % len(pat)]: put(drum(i, 1.0), tq, db)
            elif i % 2: put(drum(i + 50, 1.0, 0.3, True) * 0.5, tq, db - 4)
            tq += beat / 2; i += 1

    # hook: bright and high: a shimmering pad, an aulos note rising, lyre glints; a cold high chord on "frozen"
    put(pad([D + 12, D + 19, D + 24], FROZEN + 1.2, 0.6, 0.8, 1, 3000), 0.0, -21)
    put(aulos(deg(DOR, 11), FROZEN - 0.3, seed=2, slide=-2), 0.3, -20, 0.1)
    for i, tq in enumerate([0.5, 1.4, 2.2]): put(lyre(deg(DOR, 14 + i * 2), 1.5, 0.85), tq, -22, 0.25 * (-1) ** i)
    put(pad([D + 7, D + 14, D + 22], SH["crete"] - FROZEN + 0.6, 0.05, 0.5, 2, 3400), FROZEN, -21)
    # crete + roof: the island theme on the lyre over a dorian ostinato, a soft frame drum
    t0, t1 = SH["crete"], SH["bench"]; put(pad([D - 12, D - 5], t1 - t0 + 0.5, 1.0, 0.8, 3), t0, -20)
    ost(t0 + 0.1, t1, -21, DOR, [0, 4, 7, 4, 2, 4, 7, 4], 0.42)
    theme(t0 + 0.6, -18)
    drums(t0 + 0.1, t1, -24)
    put(aulos(deg(DOR, 11), 1.6, seed=5, slide=-2), LOOKUP, -19, 0.1)                       # the idea: "looks up"
    # bench: playful: the ostinato lighter, a little lyre run
    t0, t1 = SH["bench"], SH["warn"]; put(pad([D - 12, D - 5, D + 2], t1 - t0 + 0.4, 0.6, 0.6, 4), t0, -21)
    ost(t0 + 0.05, t1, -21, DOR, [7, 9, 11, 9, 7, 8, 9, 6], 0.34, p=0.2)
    # warn: soft and grave: a low pad, the aulos gives the warning phrase (down on "low", up on "high")
    t0, t1 = SH["warn"], SH["jump"]; put(pad([D - 12, D - 9, D - 5], t1 - t0 + 0.5, 1.0, 0.6, 5), t0, -19)
    put(aulos(deg(DOR, 4), 1.4, seed=6), POINT_LOW - 0.1, -20, -0.1); put(aulos(deg(DOR, 0), 1.6, seed=7), POINT_LOW + 1.3, -21, -0.1)
    put(aulos(deg(DOR, 7), 1.2, seed=8), POINT_HIGH - 0.1, -20, -0.1); put(aulos(deg(DOR, 11), 1.8, seed=9, slide=-1), POINT_HIGH + 1.1, -21, -0.1)
    # jump: a held breath, a drum on "jump", the full theme swells on "fly"
    t0, t1 = SH["jump"], SH["climb"]
    put(drum(20, 1.3, 1.4), LEAP, -18.5); put(pad([D - 12, D - 5, D + 2, D + 9], t1 - FLAP + 0.6, 0.4, 0.8, 6, 3000), FLAP, -21)
    tq = theme(FLAP, -19.5, speed=0.8); ost(FLAP + 0.1, t1, -24, DOR, [0, 4, 7, 9, 7, 4], 0.3); drums(FLAP, t1, -25, 0.6)
    # climb: phrygian, rising sequence, thinning out as he climbs
    t0, t1 = SH["climb"], SH["sunA"]; put(pad([D - 5, D + 1, D + 7], t1 - t0 + 0.3, 0.8, 0.4, 7, 3200), t0, -20)
    for i in range(8): put(lyre(deg(PHR, 7 + i), 1.0, 0.8), t0 + 0.1 + i * 0.32, -20 + i * 0.3, 0.2 * (-1) ** i)
    put(aulos(deg(PHR, 12), t1 - t0 - 0.2, seed=10, swell=0.8), t0 + 0.2, -21, 0.0)
    # sunA: nothing (the sfx carry the stillness); one very soft high fifth after the freeze
    t0, t1 = SH["sunA"], SH["fall"]; put(pad([D + 19, D + 26], t1 - FREEZE + 0.5, 0.8, 0.6, 8, 3200), FREEZE + 0.3, -30)
    # fall + ring: the lament: a low pad, the aulos theme slowed in phrygian, sparse lyre
    t0, t1 = SH["fall"], SH["notcloser"]; put(pad([D - 12, D - 11, D - 5], t1 - t0 + 0.6, 1.5, 0.6, 9), t0 + 0.2, -19)
    put(aulos(deg(PHR, 7), 2.4, seed=11, slide=1), t0 + 0.4, -19, 0.1); put(aulos(deg(PHR, 6), 2.0, seed=12), t0 + 2.6, -20, 0.1)
    theme(SH["ring"] + 0.3, -19, PHR, 1.3, 7, "aulos", 0.1)
    for i, tq in enumerate(np.arange(SH["ring"] + 0.2, t1 - 0.6, 1.6)): put(lyre(deg(PHR, 4 - i % 3), 2.2, 0.4), tq, -22, -0.2)
    # notcloser + frost + harder: the turn: light and wry, pizzicato lyre + chip, a cold glassy shimmer for the frost
    t0, t1 = SH["notcloser"], SH["skim"]; put(pad([D - 12, D - 5, D + 2], t1 - t0 + 0.4, 0.4, 0.6, 10), t0, -21)
    ost(t0 + 0.05, t1, -20, DOR, [7, 9, 7, 11, 9, 7, 6, 4], 0.36, p=0.15, bright=0.8)
    for i, tq in enumerate(np.arange(SH["frost"] + 0.2, t1 - 0.4, 0.9)): put(lyre(deg(DOR, 16 + (i * 3) % 5), 1.6, 0.95), tq, -23, 0.3 * (-1) ** i)
    # skim: the realisation: a drum, the theme low on the aulos
    t0, t1 = SH["skim"], SH["route"]; put(drum(30, 1.2, 1.2), t0, -18); put(pad([D - 12, D - 5], t1 - t0 + 0.4, 0.4, 0.5, 11), t0, -20)
    theme(t0 + 0.2, -19, DOR, 0.7, 0, "aulos", -0.1)
    # route + beach: 1988: a brighter pulse, the theme on lyre with chips; the pulse stops for the splash, resumes softly
    t0, t1 = SH["route"], SH["end"]; put(pad([D - 12, D - 5, D + 2, D + 4], t1 - t0 + 0.6, 0.8, 0.6, 12, 2800), t0, -20)
    ost(t0 + 0.05, SPLASH - 0.15, -20, DOR, [0, 4, 7, 9, 11, 9, 7, 4], 0.28, p=0.2, bright=0.7)
    theme(t0 + 0.6, -18, speed=0.75)
    drums(t0 + 0.05, SPLASH - 0.2, -23, 0.56)
    put(lyre(deg(DOR, 14), 2.0, 0.9), WAVE + 0.1, -19, 0.2); put(chip(deg(DOR, 14) + 12, 0.4), WAVE + 0.1, -29, 0.2)
    ost(WAVE + 0.5, t1, -22, DOR, [7, 9, 11, 9], 0.4)
    # end: the island theme resolves over the sunset: aulos + lyre, a full warm pad, a last high lyre note
    t0 = SH["end"]; put(pad([D - 12, D - 5, D + 2, D + 7, D + 9], DUR - t0, 1.2, 2.0, 13), t0, -18)
    theme(t0 + 0.2, -17, DOR, 0.95, 7, "aulos", 0.05)
    for i, m in enumerate([deg(DOR, 7), deg(DOR, 9), deg(DOR, 11), deg(DOR, 14)]): put(lyre(m, 2.4, 0.7), t0 + 0.2 + i * 0.6, -21, 0.2)
    put(lyre(deg(DOR, 14), 3.0, 0.9), DUR - 2.2, -19, 0.1); put(chip(deg(DOR, 14) + 12, 0.5), DUR - 2.2, -28, 0.1)
    return convolve_st(b, make_ir(1.8, 9)) * 0.35 + b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/icarus-short/voice/words.json"))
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
    v, sr = read_wav(P + "projects/icarus-short/voice/voice.wav"); assert sr == SR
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
