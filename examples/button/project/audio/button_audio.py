"""Sound for "The Second Button" (pixel-3d-short). Own synthesis only (dsp.py). Timeline from src/videos/button/timing.ts and
the SHOTS table of SecondButton.tsx (shots.json), same events as the scene. Writes mix.wav, stems, stem_bed.wav, cues.md.
Brief: light piano and plucked strings; they drop to almost nothing at "But there's another story" and return at "But every
spring". Sounds: a soft heartbeat at "closest to his heart", a thread snap when a button comes off, wind on the platform.
Music: G major, 100 bpm. G | D/F# | Em7 | C, a small rising motif on piano; ends open on D (so the loop falls back to G)."""
import json, os, re, sys
import numpy as np
from scipy.signal import fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/button/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1)); LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
DUR = TOTAL / FPS; N = ns(DUR)
SH = {x["name"]: (s(x["a"]), s(x["b"])) for x in json.load(open(P + "projects/button-short/shots.json"))["shots"]}
T0 = lambda k: SH[k][0]
E = dict(POINT=W[0][5] - 2, SNAP=W[2][6] - 2, DULL1=W[2][10] - 1, DULL3=W[2][13] - 1, HEART=W[3][15] - 1, FACE1=W[4][10] - 3, FACE2=W[4][15] - 3, GLINT=W[4][2],
         FREEZE=W[6][3], TEAR=W[7][10] - 3, PASS=W[7][13] + 6, TRAIN=W[7][17] + 2, F_TEAR=W[8][11] - 1, F_LEAVE=W[8][19] - 2, SWITCH=W[9][11] - 2,
         INHALE=W[10][8] - 4, ASK=W[10][14] - 2, LOOK=W[11][2] - 2, GRIP=W[11][6] + 4)
E = {k: s(v) for k, v in E.items()}
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BEAT = 0.6


def buf(): return np.zeros((2, N))


def env(n, a=0.02, r=0.02):
    e = np.ones(n); na, nr = max(1, min(n, ns(a))), max(1, min(n, ns(r)))
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.minimum(e[-nr:], np.linspace(1, 0, nr)); return e


def place1(x, y, t0):
    i = ns(t0); j = min(len(x), i + len(y))
    if j > i: x[i:j] += y[:j - i]


# ---------------------------------------------------------------- sounds
def air(dur, seed, lo=200, hi=1400, rate=0.5):
    r = rng(seed); n = ns(dur); return widen(bp(colored(n, r, -0.6), lo, hi) * (0.5 + 0.5 * smooth_noise(n, r, rate)), r, 17, 1.0)


def birds(dur, seed, rate=0.9):
    """small spring birds: short soft whistles, kept below ~3.6 kHz"""
    r = rng(seed); x = np.zeros(ns(dur)); t = r.uniform(0.1, 0.6)
    while t < dur - 0.6:
        f0 = r.uniform(2300, 3100)
        for j in range(r.integers(2, 5)):
            d = r.uniform(0.06, 0.11); k = tt(d); f = f0 * (1 + r.uniform(-0.12, 0.16) * np.sin(np.pi * k / d))
            place1(x, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * k / d) ** 2 * r.uniform(0.3, 1), t + j * 0.13)
        t += r.exponential(1 / rate) + 0.5
    return widen(lp(x, 3800), r, 19, 1.0)


def murmur(dur, seed, voices=9, hi=1500):
    """a happy crowd far enough away to have no words: voiced syllables through moving formants"""
    r = rng(seed); x = np.zeros(ns(dur))
    for v in range(voices):
        base = r.uniform(170, 330); t = r.uniform(0, 0.5)
        while t < dur - 0.3:
            d = r.uniform(0.1, 0.22); k = tt(d); f = base * r.uniform(0.9, 1.25) * (1 - 0.1 * k / d)
            ph = 2 * np.pi * np.cumsum(f) / SR; y = sum(np.sin(m * ph) / m for m in range(1, 8)); c = r.uniform(450, 1100)
            place1(x, bp(y, c * 0.6, c * 1.6) * np.sin(np.pi * k / d) * r.uniform(0.3, 1), t); t += d + (r.uniform(0.01, 0.06) if r.random() < 0.8 else r.uniform(0.3, 1.0))
    return widen(lp(x, hi), r, 23, 1.0)


def steps(dur, seed, rate=1.8, feet=1, lo=180, hi=1800, soft=0.03):
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(feet):
        t = r.uniform(0.02, 0.2)
        while t < dur - 0.1:
            k = tt(0.12); place1(x, bp(colored(len(k), r, -0.3), lo, hi) * np.exp(-k / soft) * np.minimum(1, k / 0.005) * r.uniform(0.6, 1), t); t += r.uniform(0.92, 1.08) / rate
    return widen(x / np.sqrt(feet), r, 7, 0.5)


def snap(seed, dull=1.0):
    """a thread giving way: two tiny fibre ticks, then a short pluck"""
    r = rng(seed); x = np.zeros(ns(0.4))
    for t, a in [(0.0, 0.35), (0.05, 0.5), (0.085, 1.0)]:
        k = tt(0.05); place1(x, (bp(colored(len(k), r, 0), 900, 3600) * np.exp(-k / 0.004) + 0.7 * np.sin(2 * np.pi * 640 * k) * np.exp(-k / 0.01)) * a, t)
    k = tt(0.25); place1(x, 0.5 * np.sin(2 * np.pi * 210 * k * (1 + 0.2 * np.exp(-k / 0.02))) * np.exp(-k / 0.04), 0.085)
    return fades(lp(x, 3600 * dull), 0.001, 0.05)


def tick(f=1500, d=0.02):
    """a fingertip or a button on cloth"""
    k = tt(0.12); return fades(lp(np.sin(2 * np.pi * f * k) * np.exp(-k / d) + 0.5 * np.sin(2 * np.pi * 180 * k) * np.exp(-k / 0.03), 3500), 0.001, 0.03)


def ping(m, d=0.9):
    """a small gold glint: a soft bell (two sines)"""
    k = tt(d); return fades((np.sin(2 * np.pi * hz(m) * k) + 0.25 * np.sin(2 * np.pi * hz(m) * 2.76 * k) * np.exp(-k / 0.1)) * np.exp(-k / 0.25) * np.minimum(1, k / 0.004), 0.002, 0.2)


def heart(size=1.0):
    k = tt(0.35); return fades(np.sin(2 * np.pi * np.cumsum(58 * (1 + 0.8 * np.exp(-k / 0.018))) / SR) * np.exp(-k / (0.075 * size)) + 0.25 * np.sin(2 * np.pi * 120 * k) * np.exp(-k / 0.03), 0.002, 0.08)


def rustle(seed, d=0.5, lo=300, hi=2600):
    r = rng(seed); k = tt(d); return fades(bp(colored(len(k), r, -0.3), lo, hi) * np.sin(np.pi * k / d) ** 2 * (0.6 + 0.4 * smooth_noise(len(k), r, 14)), 0.01, 0.05)


def breath(seed, d=0.85):
    r = rng(seed); k = tt(d); e = (k / d) ** 1.4 * np.minimum(1, (d - k) / 0.08)
    return fades(bp(colored(len(k), r, -0.2), 700, 2600) * e, 0.02, 0.05)


def chuff(dur, seed, t_start):
    """a steam engine pulling away: slow soft exhaust beats that quicken, over a hiss"""
    r = rng(seed); x = np.zeros(ns(dur)); t = t_start; per = 0.95
    while t < dur - 0.3:
        k = tt(0.5); place1(x, lp(colored(len(k), r, -0.7), 900) * np.minimum(1, k / 0.03) * np.exp(-k / 0.12), t); t += per; per = max(0.36, per * 0.87)
    return widen(x + 0.12 * lp(colored(ns(dur), r, -0.5), 1600), r, 15, 1.0)


def projector(dur, seed):
    r = rng(seed); x = np.zeros(ns(dur)); t = 0.0
    while t < dur - 0.05:
        k = tt(0.03); place1(x, bp(colored(len(k), r, -0.3), 500, 2200) * np.exp(-k / 0.006) * r.uniform(0.7, 1), t); t += 1 / 18
    return widen(lp(x, 2400) + 0.05 * np.sin(2 * np.pi * 100 * tt(dur)), r, 9, 0.6)


# ---------------------------------------------------------------- instruments
def piano(m, dur=2.6, bright=0.5):
    t = tt(dur); f = hz(m)
    x = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + 0.0004 * k * k) * t) * np.exp(-t * (0.9 + k * 0.9)) / k ** (1.7 - bright) for k in range(1, 8))
    x += 0.06 * lp(colored(len(t), rng(int(m)), -0.8), 900) * np.exp(-t / 0.006)
    return fades(lp(x * np.minimum(1, t / 0.004), 3400), 0.002, 0.3)


def pluck(m, dur=0.7):
    """a plucked string (pizzicato): a short harmonic stack with a woody body"""
    t = tt(dur); f = hz(m)
    x = sum(np.sin(2 * np.pi * f * k * t + k) * np.exp(-t * (5 + 3.5 * k)) / k ** 1.2 for k in range(1, 8)) + 0.2 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.02)
    return fades(lp(x * np.minimum(1, t / 0.003), 3000), 0.001, 0.08)


def pad(notes, dur, att=1.5, rel=1.5, seed=1, cut=900):
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for m in notes:
        for det in (-0.003, 0.003):
            ph = 2 * np.pi * hz(m) * (1 + det) * t + r.uniform(0, 6); x += sum(np.sin(k * ph) / k ** 1.3 for k in range(1, 6))
    x = lp(x, cut) * np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / rel); return widen(x / (2 * len(notes)), r, 15, 1.0)


# ---------------------------------------------------------------- tracks
def speech_env():
    e = np.zeros(N)
    for x in json.load(open(P + "projects/button-short/voice/words.json")): e[ns(x["s"] + VO):min(N, ns(x["e"] + VO))] = 1
    k = ns(0.12); e = fftconvolve(e, np.ones(k) / k, "same") > 0.01
    h = np.hanning(ns(0.25)); return np.clip(fftconvolve(e.astype(float), h / h.sum(), "same"), 0, 1)


def limiter(x, ceil_db=-1.5, rel=0.08):
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(np.minimum(1, dbg(ceil_db) / np.maximum(np.abs(x).max(0), 1e-9)), ns(0.004) * 2 + 1)
    out = np.empty_like(g); cur = 1.0; k = np.exp(-1 / ns(rel))
    for i in range(len(g)): cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * k; out[i] = cur
    return x * out


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what, p=None):
        place(b, pan(x, p or 0.0) if x.ndim == 1 else x, t0, dbg(db)); cues.append((t0, what, db))

    def bed(fn, k0, k1, db, what, a=0.08, r=0.08):
        t0, d = T0(k0), SH[k1][1] - T0(k0); x = fn(d); put(x * env(x.shape[-1], a, r), t0, db, what)
    yard = lambda sd: (lambda d: air(d, sd) * 0.35 + birds(d, sd + 1) * 0.8)
    # the school yard, until the petals stop
    t0, d = 0.0, E["FREEZE"] + 0.2; x = yard(1)(d); put(x * env(ns(d), 0.3, 1.0), t0, -27, "a spring morning: light air, small birds")
    bed(lambda d: murmur(d, 3), "gate", "spot", -26, "graduation crowd, far and wordless", 0.15, 0.3)
    put(tick(1100), E["POINT"], -19, "her fingertip on the button"); put(rustle(5, 0.4), E["POINT"] - 0.7, -28, "her sleeve")
    put(steps(SH["gate"][1] - T0("gate"), 6, 2.0), T0("gate"), -27, "her steps at the gate", -0.3)
    put(rustle(8, 0.3), E["SNAP"] - 0.25, -24, "the lens snaps back"); put(ping(91), E["SNAP"], -23, "the second button glints")
    for k, m in (("DULL1", 55), ("DULL3", 52)): put(tick(420, 0.03), E[k], -20, "a button goes dull")
    for i, dt in enumerate((0, 8, 28, 36)):
        if E["HEART"] + s(dt) < T0("mean") + 0.1: put(heart(1.0 if i % 2 == 0 else 0.75), E["HEART"] + s(dt), -13 if i % 2 == 0 else -17, "a soft heartbeat")
    for i in range(5): put(ping(83 + [0, 2, 4, 7, 9][i], 0.6), E["GLINT"] + s(5 * i), -27, "five buttons glint", -0.3 + 0.15 * i)
    put(ping(86), E["FACE1"], -24, "his face in the first button"); put(ping(91), E["FACE2"], -23, "her face in the second button")
    put(steps(SH["rush"][1] - T0("rush"), 10, 5.0, 8) * env(ns(SH["rush"][1] - T0("rush")), 0.1, 0.5), T0("rush"), -21, "ten girls come running")
    bed(lambda d: murmur(d, 12, 14, 2000), "rush", "rush", -22, "excited girls, wordless", 0.2, 0.15)
    for i in range(5): put(snap(20 + i), SH["rush"][1] - 0.62 + i * 0.12, -25, "buttons come off", -0.4 + 0.2 * i)
    put(steps(SH["bare"][1] - T0("bare"), 13, 1.7), T0("bare"), -24, "he walks out"); bed(lambda d: murmur(d, 14, 6), "bare", "bare", -29, "goodbyes behind him")
    # the other story: the air thins out
    put(air(T0("war") - E["FREEZE"] + 0.4, 30, 120, 500, 0.3) * env(ns(T0("war") - E["FREEZE"] + 0.4), 1.2, 0.5), E["FREEZE"], -20, "the air goes still")
    d = T0("cinema") - T0("war"); put(air(d, 40, 160, 1000, 0.45) * env(ns(d), 0.5, 0.4), T0("war"), -10, "wind on the platform")
    put(chuff(d, 41, E["TRAIN"] - T0("war")) * env(ns(d), 0.8, 0.5), T0("war"), -17, "the engine breathes, then pulls the train away")
    put(snap(42), E["TEAR"] - 0.085, -17, "the thread snaps"); put(tick(900, 0.03), E["PASS"] + 0.4, -22, "the button lands in her palm")
    bed(lambda d: projector(d, 50), "cinema", "screen", -20, "the projector", 0.3, 0.3)
    put(snap(51, 0.6), E["F_TEAR"] - 0.085, -22, "the thread snaps in the film"); put(steps(1.8, 52, 1.9, 1, 150, 900) * env(ns(1.8), 0.05, 0.9), E["F_LEAVE"], -25, "his steps leave, in the film")
    # today
    bed(lambda d: air(d, 60, 200, 900) * 0.4 + lp(birds(d, 61, 0.5), 2600) * 0.6, "desk", "rail", -21, "birds behind the window", 0.5, 0.3)
    for i in range(7): put(rustle(62 + i, 0.4), E["SWITCH"] + s(7 * i), -24, "a jacket turns on the rail", -0.5 + 0.12 * i)
    d = DUR - T0("breath"); put(yard(70)(d) * env(ns(d), 1.2, 0.6), T0("breath"), -27, "the spring morning again")
    put(breath(72), E["INHALE"], -22, "she breathes in"); put(steps(0.9, 73, 2.0), T0("asks"), -24, "she walks up to him", -0.2)
    put(rustle(74, 0.35), E["ASK"], -27, "her sleeve"); put(rustle(75, 0.7), E["GRIP"] - 0.75, -24, "his sleeve"); put(tick(1000), E["GRIP"], -17, "his fingers close on the button")
    put(ping(91, 1.4), E["GRIP"] + 0.15, -24, "it glints")
    return b, cues


CH = [(43, [59, 62, 67]), (42, [57, 62, 66]), (40, [59, 62, 67]), (48, [60, 64, 67])]       # G, D/F#, Em7, C
MOTIF = [[(0, 74), (1, 71), (1.5, 74), (2.5, 79)], [(0, 78), (1.5, 74), (3, 69)], [(0, 71), (1, 74), (1.5, 76), (2.5, 74)], [(0, 72), (1.5, 71), (2, 67)]]


def music_track():
    b = buf()
    put = lambda x, t0, db, p=0.0: place(b, pan(x, p) if x.ndim == 1 else x, t0, dbg(db)) if t0 < DUR - 0.05 else None

    def theme(t0, t1, plk=True, mel=True, db=0.0, start=0):
        bar = start; t = t0
        while t < t1 - 0.3:
            lo, ch = CH[bar % 4]
            put(piano(lo, 3.0, 0.25), t, -20 + db, -0.1)
            for i in range(8):
                tq = t + i * BEAT / 2
                if tq > t1 - 0.2: break
                if plk and i % 2 == 1: put(pluck(ch[(i // 2) % 3] + 12), tq, -21 + db, 0.35 if i % 4 == 1 else -0.35)
                elif not plk and i in (2, 5): put(piano(ch[i % 3], 2.2, 0.3), tq, -25 + db, 0.15)
            if plk: put(pluck(lo + 12), t + 2 * BEAT, -20 + db, -0.2)
            if mel:
                for q, m in MOTIF[bar % 4]:
                    if t + q * BEAT < t1 - 0.2: put(piano(m, 2.4, 0.55), t + q * BEAT, -20 + db, 0.1)
            t += 4 * BEAT; bar += 1
    theme(0.1, T0("say"))                                                             # cute
    theme(T0("say") + 0.05, E["HEART"] - 0.6, True, False, -1)                        # thins out before the heartbeat
    put(pad([55, 62, 67, 71], 3.4, 0.6, 1.6, 4, 900), E["HEART"] - 0.3, -25)
    theme(T0("mean") + 0.1, T0("rush") - 0.1, False, True, -1)                        # meaning: piano alone
    t, i = T0("rush") + 0.02, 0                                                       # funny: quick plucks climbing, then a plonk
    while t < T0("bare") - 0.1: put(pluck([55, 59, 62, 67, 71, 67, 62, 59][i % 8] + 12 * (i // 8 % 2)), t, -18, -0.3 + 0.6 * (i % 2)); t += BEAT / 4; i += 1
    for q, m in [(0, 55), (1, 59), (2, 62), (3, 59), (4, 55), (5, 50), (6, 55)]:
        if T0("bare") + q * BEAT < T0("drain") - 0.3: put(pluck(m), T0("bare") + q * BEAT, -17, 0.2 if q % 2 else -0.2)
    put(piano(40, 5.0, 0.1), E["FREEZE"] + 0.1, -20)                                   # "another story": one low note, then almost nothing
    for tq, m in [(T0("war") + 0.6, 67), (T0("gave") + 0.3, 66), (E["PASS"] + 0.5, 71), (T0("never") + 0.4, 64), (T0("never") + 1.6, 59)]: put(piano(m, 4.5, 0.2), tq, -26, 0.1)
    put(pad([40, 47, 55], T0("cinema") - T0("war") + 0.4, 2.5, 1.5, 6, 420), T0("war"), -30)
    for j, m in enumerate([71, 67, 64, 66, 62, 59, 64]):
        if T0("cinema") + 0.8 + j * 1.2 < T0("desk") - 0.4: put(lp(piano(m, 3.0, 0.2), 1500), T0("cinema") + 0.8 + j * 1.2, -27, -0.1)
    for j, (q, m) in enumerate([(0.5, 67), (1.7, 71), (3.1, 69), (4.3, 66), (5.5, 64), (6.5, 62)]): put(piano(m, 3.5, 0.3), T0("desk") + q, -25, 0.1)
    theme(T0("breath") + 0.05, E["INHALE"], True, True, 0)                            # "But every spring": it returns
    put(pad([55, 62, 67, 71], DUR - E["INHALE"] + 0.2, 1.0, 1.2, 8, 1100), E["INHALE"] + 0.2, -24)
    theme(T0("asks") + 0.05, T0("knows") - 0.1, True, True, 1, 2)
    put(piano(48, 4, 0.3), T0("knows"), -20); put(piano(76, 3, 0.5), T0("knows") + 0.3, -20, 0.1); put(piano(74, 3, 0.5), E["LOOK"] + 0.35, -20, 0.1)
    for j, m in enumerate([50, 62, 67, 69, 74]): put(piano(m, 4.0, 0.45), E["GRIP"] + 0.05 + 0.07 * j, -18 - (j > 0) * 2, -0.1 + 0.06 * j)   # Dsus4: unresolved, back to G
    return convolve_st(b, make_ir(1.8, 9))[:, :N] * 0.28 + b


def main():
    v, sr = read_wav(P + "projects/button-short/voice/voice.wav"); assert sr == SR
    voice = buf(); place(voice, v[0] if v.shape[0] == 1 else v, VO); voice *= dbg(-17.0 - integrated(voice))
    sfx, cues = sfx_track(); sfx *= dbg(-30.0 - integrated(sfx)); mus = music_track(); mus *= dbg(-27.5 - integrated(mus))
    duck = speech_env(); mus *= 1 - (1 - dbg(-7)) * duck; sfx *= 1 - (1 - dbg(-5)) * duck
    end = np.ones(N); k = ns(0.25); end[-k:] = np.linspace(1, 0, k); mus *= end; sfx *= end
    trim = dbg(-15.0 - integrated(voice + mus + sfx)); voice, mus, sfx = voice * trim, mus * trim, sfx * trim
    full = limiter(voice + mus + sfx); bed = limiter(mus + sfx)
    for name, x in [("mix", full), ("stem_voice", voice), ("stem_music", mus), ("stem_sfx", sfx), ("stem_bed", bed)]: write_wav(os.path.join(HERE, name + ".wav"), x)
    with open(os.path.join(HERE, "cues.md"), "w") as f: f.write("# Cues (s, event, level dB)\n\n" + "\n".join(f"- {t:6.2f}  {w}  ({d})" for t, w, d in sorted(cues)) + "\n")
    print(f"mix {integrated(full):.1f} LUFS, TP {true_peak(full):.1f} dBTP, {full.shape[1] / SR:.2f} s; bed {integrated(bed):.1f} LUFS")
    rms = lambda x, a, z: 20 * np.log10(np.sqrt(np.mean(x[:, ns(a):ns(z)] ** 2)) + 1e-9)
    for a in ("btn", "slide", "heart", "mean", "rush", "bare", "drain", "war", "cinema", "desk", "breath", "asks", "reach"): print(f"{a:8} music {rms(mus, *SH[a]):6.1f}  sfx {rms(sfx, *SH[a]):6.1f}  voice {rms(voice, *SH[a]):6.1f} dB")


if __name__ == "__main__": main()
