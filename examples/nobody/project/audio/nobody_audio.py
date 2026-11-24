"""Sound for "Nobody" (Odysseus and the Cyclops, Odyssey 9), pixel-3d-short. Own synthesis only (dsp.py).
Timeline from src/videos/nobody/timing.ts with the same shot anchors and events as Nobody.tsx. Writes mix.wav, stems,
stem_bed.wav and cues.md.
Real sounds: a cave (low room tone, a small fire with sparse rounded crackles), sheep (bleats with the "baa" quaver,
hooves on rock), the giant (heavy low footfalls, a low roar), the door-stone rolling (a long low grinding rumble and
a thud), a gulp, a body toppling, the stake hissing in the coals, running bare feet; outside at night: wind and the
distant sea; at dawn: sea birds and surf; at sea: oars (a creak and a splash each stroke), waves, gulls; the storm:
rain, wind, thunder on "Poseidon". No sound of the blinding itself: the cut lands on a drum hit and the roar.
Weinsberg lessons applied: no hard-gated textures, rounded sparse transients, nothing screechy above ~4 kHz.
Music: our own Greek-flavoured score, still warm and chiptune-friendly (a soft square-wave layer doubles the lyre):
  - E Dorian (E F# G A B C# D) for Odysseus's sly figure on a plucked lyre (kithara);
  - E Phrygian (E F G A B C D) for the Cyclops: an aulos (double reed: a buzzy melody pipe over a drone pipe), a frame
    drum (tympanon) heartbeat and a low drone.
  The hook states the sly figure, "Nobody" gets a two-note comic answer each time; the cave is drone and heartbeat; the
  blinding drains to drone and fire and the cut lands on a drum hit; the neighbours' exit gets a deflating lyre run;
  the escape is a tiptoe pizzicato; at sea a bright run, then Poseidon's storm (low aulos, drum roll, thunder); the
  ending plays the sly figure slowly and quietly."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/nobody/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "hookOut": at(0, 8), "cove": at(1), "enter": at(1, 11), "owner": at(2), "eat": at(2, 13), "wine": at(3),
      "name": at(4), "fall": at(5), "fire": at(5, 5), "charge": at(5, 15), "react": at(5, 20), "outside": at(6, 3), "roar": at(7),
      "leave": at(8), "dawn": at(9), "feel": at(9, 9), "under": at(10), "ram": at(10, 6), "sea": at(11), "pray": at(11, 10),
      "storm": at(11, 15), "end": at(12), "fin": DUR}
ORDER = list(SH.keys())
nxt = lambda k: SH[ORDER[ORDER.index(k) + 1]]
# events: same frames as Nobody.tsx
ROLL = [s(W[2][6] - 2), s(W[2][9] + 8)]
GULP = [s(W[3][5] - 4), s(W[3][7] + 8)]
TOPPLE, THUMP = s(W[5][3] + 2), s(W[5][4] + 8)
CUT_EYE = at(5, 20)
SHOUT1, SHOUT2 = s(W[7][0] - 2), s(W[7][3] - 2)
BOLT, BOLT2 = s(W[11][15] - 1), s(W[11][19] + 12)
NOBODY = [s(W[0][7]), s(W[4][5]), s(W[7][0]), s(W[7][3])]
POP_AT = [s(W[1][1] - 2), s(W[7][3] - 4), s(W[11][6] - 2)]
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
E = 52                                                          # E3
DOR = [0, 2, 3, 5, 7, 9, 10]
PHR = [0, 1, 3, 5, 7, 8, 10]
deg = lambda sc, k, base=E: base + sc[k % 7] + 12 * (k // 7)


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


# ---------------------------------------------------------------- places
def cave(dur, seed):
    """inside the cave: a low still room tone with slow air movement"""
    r = rng(seed); n = ns(dur)
    return widen(lp(colored(n, r, -1.2), 260) * 1.2 + 0.06 * bp(colored(n, r, -0.4), 500, 1800) * (0.6 + 0.4 * smooth_noise(n, r, 0.4)), r, 23, 1.0)


def fire(dur, seed, rate=1.4):
    """a small fire: a soft low roar and sparse rounded crackles (no click trains)"""
    r = rng(seed); n = ns(dur)
    x = lp(colored(n, r, -1.0), 500) * (0.7 + 0.3 * smooth_noise(n, r, 1.5)) * 0.8
    for _ in range(int(dur * rate)):
        d = r.uniform(0.02, 0.05); k = tt(d)
        place1(x, bp(colored(len(k), r, -0.2), 600, 3000) * np.sin(np.pi * k / d) ** 2 * r.uniform(0.2, 0.6), r.uniform(0, max(0.01, dur - d)))
    return widen(lp(x, 3500), r, 11, 0.7)


def sizzle(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.2), 900, 3200) * (0.6 + 0.4 * smooth_noise(n, r, 3)) * np.linspace(0.3, 1, n) ** 1.5, r, 7, 0.6)


def wind(dur, seed, lo=150, hi=900):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.5 + 0.5 * smooth_noise(n, r, 0.4)), r, 17, 1.0)


def surf(dur, seed, period=5.0, size=1.0):
    """waves on a pebble shore / open sea: slow swells of filtered noise"""
    r = rng(seed); n = ns(dur); t = tt(dur)
    sw = 0.35 + 0.65 * (0.5 + 0.5 * np.sin(2 * np.pi * t / period + r.uniform(0, 6))) ** 2
    x = bp(colored(n, r, -0.6), 120, 1800 * size) * sw + 0.4 * bp(colored(n, r, -0.2), 600, 3000) * sw ** 3
    return widen(lp(lp(lp(x, 2600), 2600), 3000), r, 19, 1.0)


def rain(dur, seed):
    r = rng(seed); n = ns(dur)
    return widen(lp(lp(bp(colored(n, r, -0.5), 400, 2600) * (0.8 + 0.2 * smooth_noise(n, r, 0.6)), 2400), 2600) + 0.5 * lp(colored(n, r, -1.0), 300), r, 13, 1.0)


def thunder(seed, dur=4.5):
    r = rng(seed); t = tt(dur)
    x = lp(colored(len(t), r, -1.4), 220) * (np.exp(-t / 1.6) * (0.6 + 0.4 * smooth_noise(len(t), r, 2.0))) * 2.2
    x += bp(colored(len(t), r, -0.5), 400, 2500) * np.exp(-t / 0.08) * 0.5
    return widen(fades(x, 0.01, 0.8), r, 21, 1.0)


def birds(dur, seed, rate=0.3):
    """sea birds: a few falling cries, mid-pitched, sparse"""
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(max(1, int(dur * rate))):
        i0 = r.uniform(0, max(0.01, dur - 1.0))
        for j in range(r.integers(1, 3)):
            d = r.uniform(0.25, 0.4); k = tt(d); f = r.uniform(1300, 1700) * (1 - 0.3 * k / d)
            ph = 2 * np.pi * np.cumsum(f) / SR; y = (np.sin(ph) + 0.3 * np.sin(2 * ph)) * np.sin(np.pi * k / d) ** 1.5
            place1(x, y * r.uniform(0.3, 0.6), i0 + j * r.uniform(0.35, 0.5))
    return widen(lp(x, 3500), r, 14, 1.0)


# ---------------------------------------------------------------- creatures and actions
def bleat(seed, dur=0.7, f0=None):
    """a sheep: a nasal voiced 'baa' with the quaver (amplitude + pitch wobble ~7 Hz)"""
    r = rng(seed); t = tt(dur); f0 = f0 or r.uniform(190, 280)
    q = 1 + 0.35 * np.sin(2 * np.pi * r.uniform(6, 8) * t)
    f = f0 * (1 + 0.04 * np.sin(2 * np.pi * 7 * t)) * (1 - 0.08 * t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    v = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 14))
    v = 0.7 * bp(v, 500, 900) + 0.6 * bp(v, 1000, 1500) + 0.25 * bp(v, 2200, 2900)
    return fades(v * q * np.sin(np.pi * np.minimum(1, t / dur)) ** 0.6, 0.03, 0.15)


def hooves(dur, seed, rate=3.0):
    r = rng(seed); x = np.zeros(ns(dur)); tq = r.uniform(0.05, 0.3)
    while tq < dur - 0.1:
        k = tt(0.08); place1(x, (bp(colored(len(k), r, -0.3), 700, 2600) * np.exp(-k / 0.008) + 0.5 * np.sin(2 * np.pi * r.uniform(500, 700) * k) * np.exp(-k / 0.015)) * r.uniform(0.3, 0.8), tq)
        tq += 1 / rate * r.uniform(0.6, 1.4)
    return widen(lp(x, 3200), r, 6, 0.6)


def stomp(seed, size=1.0):
    """a giant's footfall: a heavy low thump, a little grit"""
    r = rng(seed); t = tt(0.7)
    x = np.sin(2 * np.pi * np.cumsum(48 / size * (1 + 0.6 * np.exp(-t / 0.04))) / SR) * np.exp(-t / 0.18) + 0.5 * lp(colored(len(t), r, -0.8), 500) * np.exp(-t / 0.05)
    return fades(x, 0.002, 0.2)


def stomps(dur, seed, rate=0.9, size=1.0):
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.1
    while tq < dur - 0.2: place1(x, stomp(int(tq * 100) + seed, size) * r.uniform(0.7, 1), tq); tq += 1 / rate * r.uniform(0.9, 1.1)
    return x


def roar(seed, dur=1.6, f0=85):
    """the giant's roar: a low voiced 'aah' gliding down, rough, with breath"""
    r = rng(seed); t = tt(dur)
    f = f0 * (1.15 - 0.3 * t / dur) * (1 + 0.03 * smooth_noise(len(t), r, 8) - 0.015)
    ph = 2 * np.pi * np.cumsum(f) / SR
    v = sum(np.sin(k * ph + r.uniform(0, 6)) / k ** 0.9 for k in range(1, 30))
    v = 0.9 * bp(v, 450, 800) + 0.6 * bp(v, 900, 1300) + 0.3 * bp(v, 2200, 2900) + 0.5 * lp(v, 300)
    v = np.tanh(v * 1.6) + 0.3 * bp(colored(len(t), r, -0.4), 300, 1800)
    a = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / (dur * 0.5)) ** 1.2
    return widen(fades(lp(v * a, 3500), 0.01, 0.2), r, 9, 0.6)


def grind(dur, seed):
    """the door-stone rolling: a long low grinding rumble with gravel crunch (smooth, never gated)"""
    r = rng(seed); n = ns(dur); t = tt(dur)
    x = lp(colored(n, r, -1.4), 160) * 2.0 * (0.7 + 0.3 * smooth_noise(n, r, 3)) + 0.35 * bp(colored(n, r, -0.5), 250, 1200) * (0.4 + 0.6 * smooth_noise(n, r, 7) ** 2)
    return widen(fades(x * np.sin(np.pi * np.minimum(1, t / dur)) ** 0.5, 0.15, 0.1), r, 9, 0.8)


def boom(seed, size=1.0, dur=1.8):
    r = rng(seed); t = tt(dur)
    x = np.sin(2 * np.pi * np.cumsum(38 / size * (1 + 0.8 * np.exp(-t / 0.05))) / SR) * np.exp(-t / (0.45 * size)) * 1.3 + 0.6 * lp(colored(len(t), r, -1.0), 400) * np.exp(-t / 0.12)
    return widen(fades(x, 0.002, 0.4), r, 11, 0.6)


def glug(seed, n=3):
    r = rng(seed); x = np.zeros(ns(0.28 * n + 0.3))
    for i in range(n):
        d = 0.16; k = tt(d); f = 170 * (1 - 0.4 * k / d) * r.uniform(0.9, 1.1)
        place1(x, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * k / d) ** 2 + 0.2 * lp(colored(len(k), r, -0.6), 600) * np.sin(np.pi * k / d), i * 0.28)
    return x


def steps(dur, seed, rate=1.8, lo=200, hi=2200, soft=0.035):
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.1
    while tq < dur - 0.1:
        k = tt(0.14); place1(x, bp(colored(len(k), r, -0.3), lo, hi) * np.exp(-k / soft) * np.minimum(1, k / 0.006) * r.uniform(0.6, 1), tq); tq += 1 / rate * r.uniform(0.92, 1.08)
    return widen(x, r, 6, 0.4)


def oars(dur, seed, period=1.6, t0=0.0):
    """rowing: per stroke a wooden creak (a short low glide) and a rounded splash"""
    r = rng(seed); x = np.zeros(ns(dur)); tq = (period - (t0 % period)) % period
    while tq < dur - 0.3:
        k = tt(0.25); cr = np.sin(2 * np.pi * np.cumsum(r.uniform(260, 320) * (1 - 0.2 * k / 0.25)) / SR) * np.sin(np.pi * k / 0.25) ** 2 * 0.3
        sp = bp(colored(ns(0.5), r, -0.4), 300, 2400) * np.exp(-tt(0.5) / 0.1) * np.minimum(1, tt(0.5) / 0.01)
        place1(x, lp(cr, 1500), tq); place1(x, sp * 0.8, tq + 0.35); tq += period
    return widen(x, r, 12, 0.8)


def whoosh(dur=0.3, seed=1):
    r = rng(seed); t = tt(dur); k = t / dur
    return widen(fades(bp(colored(len(t), r, -0.5), 250, 2600) * np.sin(np.pi * k) ** 2, 0.005, 0.03), r, 9, 0.8)


def pop_blip(seed):
    """a pop-up appearing: two soft, low sine blips (nothing sharp)"""
    x = np.zeros(ns(0.25))
    for i, f in enumerate([660, 990]):
        k = tt(0.09); place1(x, np.sin(2 * np.pi * f * k) * np.sin(np.pi * k / 0.09) ** 2 * (1 - 0.3 * i), i * 0.06)
    return x


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    inside = lambda d, sd, fk=1.0: cave(d, sd) + 0.55 * fk * fire(d, sd + 1)
    night_out = lambda d, sd: wind(d, sd, 120, 700) + 0.5 * surf(d, sd + 1, 6.0, 0.7)
    # hook: the cave, the fire
    t0, d, E = seg("hook", 0.2, 0.05); put(E(inside(d, 1)), t0, -21, "the cave, the fire")
    t0, d, E = seg("hookOut", 0.03, 0.05); put(E(night_out(d, 3)), t0, -22, "night outside, the sea below")
    put(stomps(d, 4, 1.5, 1.1) * env(ns(d), 0.01, 0.4), t0 + 0.1, -21, "the neighbours walk away")
    # cove: the shore by day: surf, wind, birds, steps on the path
    t0, d, E = seg("cove", 0.05, 0.05); put(E(surf(d, 10) + 0.6 * wind(d, 11, 200, 1200) + 0.5 * birds(d, 12)), t0, -21, "the island shore")
    put(E(steps(d, 13, 3.2, 300, 2400)), t0, -28, "the men climb the path")
    put(bleat(14), t0 + 1.4, -28, "a far sheep"); put(bleat(15, 0.6), t0 + 3.1, -29, "another")
    t0, d, E = seg("enter", 0.05, 0.05); put(E(cave(d, 16)), t0, -21, "into the cave"); put(E(steps(d, 17, 3.0, 300, 2000)), t0, -27, "their steps")
    put(fire(d, 18) * env(ns(d), 0.05, 0.05), t0, -30, "the torch")
    # owner: the giant comes in with his flock; the stone rolls
    t0, d, E = seg("owner", 0.05, 0.05, "eat"); put(E(cave(d, 20)), t0, -21, "the cave")
    put(stomps(ROLL[0] - t0, 21, 0.9) * env(ns(ROLL[0] - t0), 0.01, 0.2), t0 + 0.2, -18, "the giant's footfalls")
    put(hooves(ROLL[0] - t0, 22, 4.0), t0, -25, "the flock comes in")
    for i, tq in enumerate([t0 + 0.6, t0 + 1.9, t0 + 2.6]): put(bleat(23 + i), tq, -26, "sheep")
    put(grind(ROLL[1] - ROLL[0], 26), ROLL[0], -17, "the door-stone rolls"); put(boom(27, 1.1), ROLL[1] - 0.05, -14, "it thuds shut")
    t0 = SH["eat"]; put(fire(nxt("eat") - t0, 28) * env(ns(nxt("eat") - t0), 0.3, 0.05), t0, -27, "the fire again (dark now)")
    # wine: he drinks it off
    t0, d, E = seg("wine", 0.05, 0.05, "name"); put(E(inside(d, 30)), t0, -21, "the cave, the fire")
    put(glug(31, 3), GULP[0] + 0.3, -18, "he gulps the wine"); put(bleat(32, 0.5), t0 + 0.6, -30, "a lamb in the pen")
    # fall: he topples back
    t0, d, E = seg("fall", 0.05, 0.05, "fire"); put(E(inside(d, 40)), t0, -21, "the cave")
    put(whoosh(0.6, 41), TOPPLE + 0.3, -26, "he tips back"); put(boom(42, 1.2), THUMP, -13, "he lands"); put(roar(43, 1.2, 60) * 0.3, THUMP + 0.6, -24, "a snore")
    # fire: the stake hisses in the coals; snores
    t0, d, E = seg("fire", 0.05, 0.02, "charge"); put(E(inside(d, 50, 1.6)), t0, -21, "the fire, close")
    put(sizzle(d, 51) * env(ns(d), 0.3, 0.05), t0, -27, "the stake heats in the coals")
    for i, tq in enumerate(np.arange(t0 + 0.4, nxt("fire"), 2.2)): put(roar(52 + i, 1.4, 55) * 0.25, tq, -27, "the giant snores")
    # charge: running bare feet; the cut on "eye" -> a heavy hit and the roar
    t0, d, E = seg("charge", 0.02, 0.0); put(E(steps(d, 60, 7.0, 200, 1800, 0.025)), t0, -22, "the men run with the stake")
    put(E(fire(d, 61)), t0, -27, "the fire")
    put(boom(62, 0.9, 1.4), CUT_EYE, -15, "the cut: a heavy hit (no impact detail)"); put(roar(63, 2.4, 95), CUT_EYE + 0.05, -14, "the giant's scream")
    put(stomps(1.2, 64, 2.0, 0.9), CUT_EYE + 0.2, -22, "he scrambles up"); put(steps(1.6, 65, 7, 200, 1800), CUT_EYE + 0.2, -25, "the men scatter")
    put(cave(nxt("react") - CUT_EYE, 66), CUT_EYE, -23, "the cave")
    # outside: night; the neighbours come running
    t0, d, E = seg("outside", 0.05, 0.05); put(E(night_out(d, 70)), t0, -22, "night on the terrace"); put(stomps(d, 71, 2.4, 1.0) * np.linspace(0.5, 1, ns(d)), t0, -19, "giants running")
    put(roar(72, 1.4, 90) * 0.5, t0 + 0.2, -25, "his screams through the stone")
    put(fire(d, 73, 0.8) * 0.6, t0, -30, "a torch")
    # roar: inside, at the stone
    t0, d, E = seg("roar", 0.05, 0.05); put(E(cave(d, 80)), t0, -21, "the cave")
    put(roar(81, 0.9, 100), SHOUT1 - 0.05, -22, "'Nobody!' (low, under the voice)"); put(roar(82, 1.3, 100), LE[7] / FPS + 0.05, -16, "the roar tails off in the gap")
    # leave: night; the shrug; heavy steps away
    t0, d, E = seg("leave", 0.05, 0.05); put(E(night_out(d, 90)), t0, -22, "night")
    tg = s(W[8][11]); put(stomps(nxt("leave") - tg, 91, 1.4) * np.linspace(1, 0.4, ns(nxt("leave") - tg)), tg, -21, "they walk off")
    # dawn: birds, surf, the flock, hooves on rock; the giant's breath
    t0, d, E = seg("dawn", 0.2, 0.05, "ram"); put(E(surf(d, 100, 6, 0.8) * 0.6 + birds(d, 101, 0.25) + 0.4 * wind(d, 102, 200, 1000)), t0, -23, "dawn: sea birds, surf")
    put(E(hooves(d, 103, 3.0)), t0, -25, "hooves on the rock")
    for i, tq in enumerate(np.arange(t0 + 1.2, nxt("ram"), 2.7)): put(bleat(104 + i, 0.6), tq, -27, "sheep")
    tr = SH["ram"]; put(bleat(120, 0.9, 150), tr + 0.9, -24, "the ram (deep)"); put(roar(121, 1.0, 70) * 0.3, tr + 1.7, -27, "the giant murmurs to his ram")
    # sea: waves, oars, gulls
    t0 = SH["sea"]; d = SH["storm"] - t0
    put(surf(d, 130, 4.0) * env(ns(d), 0.05, 0.1), t0, -22, "open sea"); put(oars(d, 131), t0, -22, "the oars"); put(birds(d, 132, 0.4), t0, -26, "gulls")
    put(wind(d, 133, 200, 1200) * np.linspace(0.3, 1.2, ns(d)), t0, -25, "the wind rises")
    # storm + end: rain, wind, waves, thunder on "Poseidon"
    t0 = SH["storm"]; d = DUR - t0
    put(rain(d, 140) * env(ns(d), 0.4, 1.5), t0, -21, "rain"); put(surf(d, 141, 3.0, 1.2) * env(ns(d), 0.2, 1.5), t0, -21, "big waves")
    put(wind(d, 142, 150, 1100) * env(ns(d), 0.3, 1.5), t0, -22, "storm wind"); put(oars(SH["end"] - t0, 143), t0, -26, "the oars")
    put(thunder(144), BOLT, -14, "thunder on 'Poseidon'"); put(thunder(145, 3.5) * 0.7, BOLT2 + 0.4, -17, "thunder again")
    for i, tp in enumerate(POP_AT): put(pop_blip(150 + i), tp + 0.03, -30, "pop-up appears")
    return b, cues


# ---------------------------------------------------------------- music: our own Greek-flavoured score
def lyre(m, dur=1.4, bright=0.7):
    """a lyre / kithara pluck: harmonics with fast high decay, a soft plectrum tick, slight stretch"""
    t = tt(dur); ph = 2 * np.pi * hz(m) * t
    x = sum(np.sin(ph * k * (1 + 0.0005 * k * k)) * np.exp(-t * (2.0 + k * 1.5)) / k ** (1.5 - bright) for k in range(1, 10))
    x += 0.18 * bp(colored(len(t), rng(int(m * 5)), 0), 1500, 3800) * np.exp(-t / 0.003)
    return fades(x * np.minimum(1, t / 0.002), 0.001, 0.06)


def chip(m, dur=0.5):
    t = tt(dur); ph = 2 * np.pi * hz(m) * t
    x = sum(np.sin(k * ph) / k for k in (1, 3, 5, 7, 9))
    return fades(lp(x, 2400) * np.exp(-t / 0.16) * np.minimum(1, t / 0.004), 0.002, 0.05)


def aulos(m, dur, seed=1, drone=None, vib=0.5, slide=0.0):
    """the aulos: a double-reed melody pipe (buzzy, nasal formant) over an optional drone pipe"""
    r = rng(seed); t = tt(dur)
    f = hz(m) * 2 ** (slide * np.exp(-t / 0.12) / 12) * (1 + 0.007 * vib * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.3) / 0.4, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k ** 1.1 for k in range(1, 16))
    if drone is not None:
        pd = 2 * np.pi * hz(drone) * t; x += 0.45 * sum(np.sin(k * pd) / k ** 1.2 for k in range(1, 12))
    x = 0.6 * bp(x, 250, 900) + 0.9 * bp(x, 1000, 1700) + 0.3 * bp(x, 2000, 3200) + 0.15 * bp(colored(len(t), r, 0), 800, 3000)
    a = np.minimum(1, t / 0.06) * np.minimum(1, (dur - t) / 0.12)
    return fades(lp(x * a, 3600), 0.005, 0.05)


def drone(notes, dur, att=1.2, rel=1.5, seed=1):
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for m in notes:
        for det in (-0.003, 0.003):
            ph = 2 * np.pi * hz(m) * (1 + det) * t + r.uniform(0, 6)
            x += np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph) + 0.15 * np.sin(4 * ph)
    x = lp(x, 1600) * (0.85 + 0.15 * smooth_noise(len(t), r, 0.2)) * np.minimum(1, t / att) * np.minimum(1, (dur - t) / rel)
    return widen(x / max(1, 2 * len(notes)), r, 15, 1.0)


def drum(seed, size=1.0, dur=0.9):
    """frame drum (tympanon): a low skin thump + a slap"""
    r = rng(seed); t = tt(dur); f = 85 / size * (1 + 0.4 * np.exp(-t / 0.02))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.22 * size)) + 0.4 * bp(colored(len(t), r, -0.4), 300, 1600) * np.exp(-t / 0.025)
    return fades(x, 0.001, 0.15)


def music_track():
    b = buf()
    put = lambda x, t0, db, p=0.0: place(b, pan(x, p) if x.ndim == 1 else x, t0, dbg(db))
    SLY = [(0, 0.2), (2, 0.2), (3, 0.2), (4, 0.4), (3, 0.2), (2, 0.2), (0, 0.6)]          # E G A B . A G E. : Odysseus

    def sly(t0, db, oct=1, sc=1.0, chips=True, p=0.15):
        tq = t0
        for k, d in SLY:
            m = deg(DOR, k + 7 * oct); put(lyre(m, 1.2, 0.75), tq, db, p)
            if chips: put(chip(m + 12, 0.22), tq, db - 10, p)
            tq += d * sc

    def answer(t0, db):                                                                   # the "Nobody" comic answer
        put(lyre(deg(DOR, 11), 1.0, 0.85), t0, db, 0.2); put(chip(deg(DOR, 11) + 12, 0.2), t0, db - 9, 0.2)
        put(lyre(deg(DOR, 7), 1.6, 0.85), t0 + 0.22, db, 0.2); put(chip(deg(DOR, 7) + 12, 0.3), t0 + 0.22, db - 9, 0.2)

    def ost(t0, t1, db, sc, pat, beat=0.4, chips=True, p=0.2, oct=1):
        tq = t0; i = 0
        while tq < t1 - 0.2:
            m = deg(sc, pat[i % len(pat)] + 7 * oct); put(lyre(m, 1.0, 0.6), tq, db, p)
            if chips and i % 2 == 0: put(chip(m + 12, 0.18), tq, db - 11, p)
            tq += beat; i += 1

    def heart(t0, t1, db, beat=0.9, seed=0):
        tq = t0; i = 0
        while tq < t1 - 0.2: put(drum(seed + i, 1.2), tq, db); put(drum(seed + i + 50, 1.3) * 0.6, tq + 0.22, db - 2); tq += beat; i += 1

    # hook: drone + one drum, the sly figure, the comic answer on "Nobody"
    put(drum(1, 1.3), 0.05, -14); put(drone([E - 12, E - 5], SH["hookOut"] + 0.4, 0.6, 0.6, 1), 0.0, -21)
    sly(0.4, -16); answer(NOBODY[0] + 0.15, -15)
    t0, t1 = SH["hookOut"], SH["cove"]; put(drone([E - 12], t1 - t0 + 0.3, 0.2, 0.5, 2), t0, -22)
    for i, k in enumerate([7, 6, 4, 2]): put(lyre(deg(DOR, k), 1.4, 0.6), t0 + 0.3 + i * 0.35, -20, -0.2)
    # cove + enter: storytelling: a gentle Dorian ostinato, an aulos phrase, soft drum
    t0, t1 = SH["cove"], SH["owner"]; put(drone([E - 12, E - 5], t1 - t0 + 0.4, 1.0, 0.8, 3), t0, -21)
    ost(t0 + 0.1, t1, -20, DOR, [0, 4, 2, 4, 3, 4, 2, 1], 0.38)
    put(aulos(deg(DOR, 7), 1.4, 4, drone=E, slide=-1), t0 + 1.2, -21, 0.1); put(aulos(deg(DOR, 9), 1.0, 5, drone=E), t0 + 2.7, -21, 0.1); put(aulos(deg(DOR, 7), 1.6, 6, drone=E), t0 + 3.7, -21, 0.1)
    heart(t0 + 0.2, t1, -26, 1.52, 10)
    # owner + eat: the Cyclops: low Phrygian aulos over the drone, drum heartbeat; a hit when the stone shuts
    t0, t1 = SH["owner"], SH["wine"]; put(drone([E - 24, E - 12, E - 11], t1 - t0 + 0.3, 0.6, 0.5, 7), t0, -19)
    heart(t0 + 0.1, ROLL[1], -20, 0.85, 20)
    put(aulos(deg(PHR, 0), 2.0, 8, drone=E - 12, slide=-1), t0 + 0.4, -20, -0.1); put(aulos(deg(PHR, 1), 1.6, 9, drone=E - 12), t0 + 2.5, -20, -0.1)
    put(drum(30, 1.5, 1.4), ROLL[1], -15)
    put(aulos(deg(PHR, 1), 1.6, 31, drone=E - 12, slide=1), SH["eat"] + 0.3, -19, -0.1); put(aulos(deg(PHR, 0), 1.2, 32, drone=E - 12), SH["eat"] + 1.4, -20, -0.1)
    # wine: the sly figure (pizzicato) as he offers; a wobbly drunken aulos slide after the gulp
    t0, t1 = SH["wine"], SH["name"]; put(drone([E - 12, E - 5], t1 - t0 + 0.3, 0.5, 0.5, 33), t0, -22)
    sly(t0 + 0.2, -18, 1, 1.1)
    put(aulos(deg(DOR, 4), 1.8, 34, slide=-2, vib=2.0), GULP[1] - 0.3, -20, 0.1)
    # name: hold, then the comic answer on "Nobody"
    t0, t1 = SH["name"], SH["fall"]; put(drone([E - 12, E - 5], t1 - t0 + 0.3, 0.5, 0.5, 35), t0, -22)
    answer(NOBODY[1] + 0.2, -15)
    # fall: a slow drunken descent, the drum on the landing
    t0 = SH["fall"]
    for i, k in enumerate([7, 6, 5, 4, 3]): put(lyre(deg(PHR, k), 1.6, 0.5), t0 + 0.1 + i * 0.3, -20, -0.15)
    put(drum(40, 1.6, 1.4), THUMP, -15)
    # fire + charge: drone and a quickening heartbeat, the tension rises; it all stops on the cut
    t0, t1 = SH["fire"], CUT_EYE; put(drone([E - 24, E - 12, E - 11], t1 - t0 + 0.1, 1.2, 0.05, 41), t0, -19)
    tq, beat, i = t0 + 0.3, 0.8, 0
    while tq < t1 - 0.1: put(drum(50 + i, 1.1), tq, -20 + min(5, i * 0.6)); tq += beat; beat = max(0.22, beat * 0.88); i += 1
    put(aulos(deg(PHR, 1), t1 - SH["charge"], 52, drone=E - 12, slide=-1), SH["charge"], -19, 0)
    put(drum(55, 1.7, 1.6), CUT_EYE, -12); put(drum(56, 1.2, 1.0), CUT_EYE + 0.02, -15)
    # react: nothing but the roar; outside: running drums at night
    t0, t1 = SH["outside"], SH["roar"]; put(drone([E - 12, E - 11], t1 - t0 + 0.3, 0.3, 0.4, 60), t0, -22)
    tq = t0 + 0.1; i = 0
    while tq < t1 - 0.3: put(drum(61 + i, 1.0, 0.6), tq, -21 if i % 2 else -23); tq += 0.3; i += 1
    # roar: drum hits on the shouts, the comic answer on "Nobody"
    put(drum(70, 1.5, 1.2), SHOUT1 - 0.03, -15); put(drum(71, 1.5, 1.2), SHOUT2 - 0.03, -16)
    answer(LE[7] / FPS + 0.35, -16)
    # leave: deadpan: little plucks, then a deflating run as they leave
    t0, t1 = SH["leave"], SH["dawn"]; put(drone([E - 12], t1 - t0, 0.5, 1.0, 72), t0, -23)
    put(lyre(deg(DOR, 7), 1.0, 0.8), s(W[8][5]), -19, 0.2); put(lyre(deg(DOR, 9), 1.0, 0.8), s(W[8][7]), -19, 0.2)
    for i, m in enumerate([deg(DOR, 11), deg(DOR, 10) - 1, deg(DOR, 9) - 1, deg(DOR, 7) - 1]): put(lyre(m, 1.2, 0.7), s(W[8][11]) + 0.15 + i * 0.28, -18, 0.2); put(chip(m + 12, 0.25), s(W[8][11]) + 0.15 + i * 0.28, -28, 0.2)
    # dawn .. ram: the tiptoe: staccato lyre plucks, aulos drone, a pause while the hand rests on the ram
    t0, t1 = SH["dawn"], SH["sea"]; put(drone([E - 12, E - 5], t1 - t0, 1.0, 0.5, 80), t0, -22)
    ost(t0 + 0.2, SH["ram"] + 1.5, -21, DOR, [0, 4, 0, 4, 2, 4, 3, 4], 0.45, p=-0.15)
    put(aulos(deg(DOR, 4), 1.4, 81, drone=E - 12), SH["under"] + 0.3, -22, 0.1)
    ost(SH["ram"] + 2.6, t1, -21, DOR, [4, 5, 6, 7], 0.3, p=-0.15)
    # sea: the bright sly figure, up an octave; the music darkens before "Poseidon"
    t0, t1 = SH["sea"], SH["pray"]; put(drone([E - 12, E - 5, E + 2], t1 - t0 + 0.2, 0.4, 0.4, 90), t0, -21)
    sly(t0 + 0.1, -17, 1, 0.9); sly(t0 + 2.2, -17, 1, 0.9)
    put(drum(91, 1.0), t0 + 0.1, -21); put(drum(92, 1.0), t0 + 2.2, -21)
    # pray + storm: Poseidon: low aulos, a drum roll, a hit with the lightning
    t0 = SH["pray"]; put(drone([E - 24, E - 12, E - 11], SH["end"] - t0 + 1.0, 0.6, 1.0, 100), t0, -18)
    put(aulos(deg(PHR, 0) - 12, SH["storm"] - t0 + 2.5, 101, drone=E - 24, slide=-2), t0, -18, 0)
    tq = t0; i = 0
    while tq < BOLT - 0.1: put(drum(110 + i, 1.2, 0.5), tq, -24 + min(6, i * 0.5)); tq += 0.15; i += 1
    put(drum(130, 1.8, 1.8), BOLT, -12)
    # end: the storm music thins; the sly figure slowly and quietly, resolving on E
    t0 = SH["end"]; put(drone([E - 12, E - 5], DUR - t0, 1.5, 2.0, 140), t0, -20)
    sly(t0 + 0.5, -18, 1, 1.9, chips=False)
    put(lyre(deg(DOR, 7), 3.0, 0.8), DUR - 2.0, -18, 0.1); put(chip(deg(DOR, 7) + 12, 0.5), DUR - 2.0, -28, 0.1)
    return convolve_st(b, make_ir(1.4, 9)) * 0.35 + b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/nobody-short/voice/words.json"))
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
    v, sr = read_wav(P + "projects/nobody-short/voice/voice.wav"); assert sr == SR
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
