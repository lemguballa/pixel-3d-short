"""Sound for "The Man Who Survived Both Atomic Bombs" (pixel-3d-short). Own synthesis only (numpy/scipy via dsp.py).
Timeline from src/videos/yamaguchi/timing.ts (W, LE, TOTAL) with the same shot anchors as Yamaguchi.tsx.
Writes mix.wav, stem_voice/music/sfx.wav, stem_bed.wav (no voice, same limiter) and cues.md.
Restraint rules: the bombs are a muffled boom + ringing after near-silence, never a big cinematic explosion."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, true_peak, read_wav, write_wav

HERE = os.path.dirname(os.path.abspath(__file__))
# Remotion project root (this file: <project>/projects/<name>-short/audio/); override with REMOTION_PROJECT
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
_t = open(P + "src/videos/yamaguchi/timing.ts").read()
W = json.loads(re.search(r"W: number\[\]\[\] = (.*?);", _t).group(1))
LE = json.loads(re.search(r"LE: number\[\] = (.*?);", _t).group(1))
TOTAL = int(re.search(r"TOTAL = (\d+)", _t).group(1))
FPS, VO = 30, 0.3
s = lambda f: f / FPS
at = lambda l, w=0: s(W[l][w] - 2)
DUR = TOTAL / FPS
N = ns(DUR)
SH = {"hook": 0.0, "hiro": at(1), "stamp": at(2), "sky": at(3), "down": at(4), "shelter": at(5), "trainIso": at(5, 7),
      "arrive": at(6), "office": at(7), "boss": at(8), "white": at(9), "again": at(10), "diagram": at(11), "underdesk": at(11, 21),
      "wide": at(12), "doorway": at(12, 7), "decades": at(13), "speaks": at(14), "cert": at(14, 7), "chair": at(15), "cranes": at(16), "end": DUR}
F1, F2 = s(W[3][10] - 1), s(W[9][7] - 1)          # the two flashes ("flash", "white")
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
def train(dur, seed, speed=1.0, slow=False):
    r = rng(seed); n = ns(dur); t = tt(dur)
    rum = lp(colored(n, r, -1.2), 160) * 1.4 + 0.3 * bp(colored(n, r, -0.5), 300, 1200)
    clack = np.zeros(n); per = 0.95 / speed
    tt0 = 0.1
    while tt0 < dur:
        for off in (0.0, 0.11):
            i = ns(tt0 + off)
            if i < n - 2000:
                k = np.arange(1800); clack[i:i + 1800] += np.sin(2 * np.pi * r.uniform(900, 1400) * k / SR) * np.exp(-k / 220) * r.uniform(0.6, 1)
        tt0 += per * ((1 + 0.9 * (tt0 / dur) ** 2) if slow else 1)
    x = rum + 0.5 * bp(clack, 500, 4000)
    return widen(x, r, 10, 0.7)


def whistle(dur=1.4):
    t = tt(dur); x = sum(np.sin(2 * np.pi * f * t) / (i + 1) for i, f in enumerate([523, 659, 784]))
    x = 0.6 * x + 0.5 * bp(colored(len(t), rng(31), 0.0), 600, 3000)
    return fades(x * np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.4), 0.01, 0.1)


def hiss(dur, seed):
    r = rng(seed); t = tt(dur)
    return fades(hp(colored(len(t), r, 0.2), 3000) * np.exp(-t / (dur * 0.6)), 0.005, 0.2)


def birds(dur, seed, rate=1.2):
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(int(dur * rate)):
        i = ns(r.uniform(0, dur - 0.4)); n2 = ns(r.uniform(0.06, 0.14)); k = np.arange(n2) / SR
        f0 = r.uniform(2800, 4600); ch = np.sin(2 * np.pi * (f0 * k + r.uniform(-3000, 3000) * k * k)) * np.sin(np.pi * k / k[-1])
        for rep in range(r.integers(1, 4)):
            j = i + rep * ns(0.12)
            if j + n2 < len(x): x[j:j + n2] += ch * 0.5
    return widen(x, r, 14, 1.0)


def clank(seed):
    r = rng(seed); t = tt(1.2)
    x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in [(r.uniform(180, 260), 0.4), (r.uniform(700, 900), 0.15), (r.uniform(1500, 2100), 0.08)])
    return fades(lp(x, 2500), 0.002, 0.2)


def steps(dur, seed, rate=1.9, grit=False):
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.05
    while tq < dur - 0.2:
        i = ns(tq); n2 = ns(0.09); k = np.arange(n2)
        st_ = bp(colored(n2, r, -0.3), 120, 900 if not grit else 3000) * np.exp(-k / ns(0.025))
        x[i:i + n2] += st_ * r.uniform(0.7, 1); tq += 1 / rate + r.uniform(-0.03, 0.03)
    return widen(x, r, 6, 0.4)


def drone(dur, seed):
    t = tt(dur); r = rng(seed)
    f = 92 * (1 + 0.04 * np.sin(2 * np.pi * t / dur))                 # four engines, slow beating
    x = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) / m for m in (1, 2, 3)) + 0.3 * np.sin(2 * np.pi * np.cumsum(f * 1.013) / SR)
    x = lp(x + 0.2 * lp(colored(len(t), r, -1.0), 400), 900)
    return widen(x * np.sin(np.pi * t / dur) ** 0.7, r, 20, 0.8)


def boom(seed, dur=3.5):
    r = rng(seed); t = tt(dur)
    body = lp(colored(len(t), r, -1.6), 140) * np.exp(-t / 0.9) * np.minimum(1, t / 0.05)
    sub = np.sin(2 * np.pi * (38 * t - 6 * t * t)) * np.exp(-t / 1.1) * np.minimum(1, t / 0.02)
    return widen(fades(1.6 * body + 0.9 * sub, 0.005, 0.5), r, 25, 1.0)


def ringing(dur, f0=3950):
    t = tt(dur); return fades(np.sin(2 * np.pi * f0 * t) * np.exp(-t / (dur * 0.45)) * np.minimum(1, t / 0.3), 0.05, 0.3)


def wind(dur, seed, lo=150, hi=900):
    r = rng(seed); n = ns(dur)
    return widen(bp(colored(n, r, -0.6), lo, hi) * (0.6 + 0.4 * smooth_noise(n, r, 0.4)), r, 17, 1.0)


def crickets(dur, seed):
    r = rng(seed); t = tt(dur); x = np.zeros(len(t))
    for c in range(3):
        f, rate, ph = r.uniform(3800, 4700), r.uniform(2.2, 3.4), r.uniform(0, 6)
        gate = (np.sin(2 * np.pi * rate * t + ph) > 0.55) * (np.sin(2 * np.pi * 28 * t) > 0)
        x += np.sin(2 * np.pi * f * t) * gate * r.uniform(0.4, 0.8)
    return widen(lp(x, 6000), r, 12, 1.0)


def clock(dur, rate=1.0, seed=7):
    r = rng(seed); x = np.zeros(ns(dur)); tq = 0.2; k = 0
    while tq < dur - 0.1:
        i = ns(tq); n2 = ns(0.03); kk = np.arange(n2)
        x[i:i + n2] += np.sin(2 * np.pi * (2600 if k % 2 else 2100) * kk / SR) * np.exp(-kk / ns(0.006))
        tq += 1 / rate; k += 1
    return x


def rattle(dur, seed):
    r = rng(seed); x = np.zeros(ns(dur))
    for _ in range(int(dur * 22)):
        i = ns(r.uniform(0, dur - 0.1)); n2 = ns(0.04); k = np.arange(n2)
        x[i:i + n2] += bp(colored(n2, r, 0), 800, 5000) * np.exp(-k / ns(0.01)) * r.uniform(0.3, 1) * np.exp(-i / ns(dur * 0.5))
    return widen(x + 0.6 * lp(colored(len(x), r, -1.5), 120) * np.exp(-tt(dur) / (dur * 0.4)), r, 9, 0.8)


def hum(dur, seed):
    t = tt(dur); r = rng(seed)
    return widen(fades((np.sin(2 * np.pi * 220 * t) + 0.5 * np.sin(2 * np.pi * 330 * t)) * 0.4 * (0.8 + 0.2 * np.sin(2 * np.pi * 3 * t)) + 0.3 * bp(colored(len(t), r, 0), 2000, 6000), 0.3, 0.3), r, 10, 0.8)


def rustle(seed):
    r = rng(seed); t = tt(0.6)
    return fades(bp(colored(len(t), r, 0.2), 1500, 7000) * (np.abs(np.sin(2 * np.pi * 7 * t)) ** 2) * np.sin(np.pi * t / 0.6), 0.01, 0.05)


def chime(f, dur=2.5):
    t = tt(dur); return fades((np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.2)) * np.exp(-t / 0.8), 0.002, 0.2)


def sfx_track():
    b = buf(); cues = []

    def put(x, t0, db, what):
        place(b, x, t0, dbg(db)); cues.append((t0, what, db))

    t0, d, E = seg("hook", 0.4, 0.05); put(E(train(d, 1)), t0, -8, "train rolling (hook)")
    t0, d, E = seg("hiro", 0.05, 0.05); put(E(birds(d, 2) + 0.3 * wind(d, 3, 200, 1200)), t0, -12, "morning town, birds")
    for k, tq in enumerate([0.6, 2.4, 4.1]): put(pan(clank(10 + k), 0.4), t0 + tq, -22, "distant shipyard clank")
    t0, d, E = seg("stamp", 0.05, 0.05); put(E(birds(d, 4, 0.8) + 0.5 * steps(d, 5)), t0, -13, "street, footsteps")
    t0, d, E = seg("sky", 0.05, 0.01)
    put(E(drone(F1 - t0 + 0.05, 6)), t0, -12, "bomber drone overhead")
    put(E(birds(F1 - t0, 7, 0.6)), t0, -16, "birds")
    put(boom(8), F1 + 0.35, -3, "muffled blast after the flash (in the gap)")
    t0, d, E = seg("down", 0.3, 0.05)
    put(ringing(d + 0.5), t0 - 0.2, -24, "ear ringing (burst eardrums)")
    put(E(lp(wind(d, 9, 80, 500), 600)), t0, -10, "muffled low wind, dust")
    t0, d, E = seg("shelter", 0.1, 0.05); put(E(crickets(d, 11) * 0.6 + 0.4 * wind(d, 12, 150, 700)), t0, -15, "dusk, crickets")
    t0, d, E = seg("trainIso", 0.05, 0.05); put(E(train(d, 13, 1.1)), t0, -9, "train leaving")
    put(whistle(1.3), t0 + 0.15, -14, "steam whistle")
    t0, d, E = seg("arrive", 0.05, 0.05); put(E(train(d, 14, 0.9, slow=True)), t0, -11, "train slowing into Nagasaki")
    put(hiss(1.4, 15), t0 + d - 1.0, -18, "brake hiss")
    t0, d, E = seg("office", 0.05, 0.05); d2 = SH["white"] - t0; put(clock(d2) * env(ns(d2), 0.05, 0.02), t0, -24, "office clock (tension)")
    put(E(0.3 * wind(d, 16, 100, 400)), t0, -22, "room tone")
    t0, d, E = seg("white", 0.05, 0.01)
    put(E(clock(F2 - t0, 1.0, 8)), t0, -24, "clock")
    tr = tt(F2 - t0 + 0.05); put(fades(np.sin(2 * np.pi * (300 + 900 * (tr / tr[-1]) ** 2) * tr) * (tr / tr[-1]) ** 2, 0.01, 0.01), t0, -26, "rising tone into the light")
    put(boom(17), F2 + 0.3, -4, "second muffled blast (in the gap)")
    t0, d, E = seg("again", 0.4, 0.05); put(ringing(d + 0.4, 3700), t0, -26, "ringing")
    t0, d, E = seg("diagram", 0.3, 0.05); put(E(hum(d, 18)), t0, -20, "beam hum (diagram)")
    t0, d, E = seg("underdesk", 0.01, 0.05); put(E(rattle(d, 19)), t0, -14, "debris rattle under the desk")
    t0, d, E = seg("wide", 0.2, 0.05); put(E(wind(d, 20, 100, 600)), t0, -13, "wind over the harbour")
    t0, d, E = seg("doorway", 0.05, 0.3); put(E(steps(d * 0.6, 21, 1.6, grit=True)), t0, -16, "footsteps on grit")
    put(E(wind(d, 22, 100, 600)), t0, -15, "wind")
    t0 = SH["decades"]; d = SH["cert"] - t0; put(clock(d, 1.0, 23) * env(ns(d), 0.3, 0.3), t0, -27, "home clock, years passing")
    put(rustle(24), SH["cert"] + 0.2, -22, "paper")
    t0 = SH["chair"]; d = DUR - t0; put(crickets(d, 25) * env(ns(d), 0.8, 1.5), t0, -24, "evening crickets")
    return b, cues


# ---------------------------------------------------------------- music (original, grave and sparse)
def note(f, dur, kind):
    t = tt(dur)
    if kind == "pluck":
        x = np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.08)
        return fades(x * np.exp(-t / 0.9), 0.003, 0.06)
    x = sum(np.sin(2 * np.pi * f * m * t + m) / m for m in (1, 2, 3))
    return fades(lp(x, 1100) * np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.9), 0.01, 0.05)


def music_track():
    b = buf(); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    # sections: hook/setting (A minor, gentle), drop at flash 1, travel (F, C), office tension (Dm), drop at flash 2,
    # explanation (Am low), aftermath (silence-ish pad), later life (F -> C warm), end (C major + a chime)
    chords = [(0.0, [57, 60, 64]), (SH["hiro"], [53, 57, 60]), (SH["stamp"], [57, 60, 64]), (SH["sky"], [52, 57, 59]),
              (F1, None), (SH["shelter"], [50, 53, 57]), (SH["trainIso"], [53, 57, 60]), (SH["arrive"], [52, 55, 59]),
              (SH["office"], [50, 53, 57]), (F2, None), (SH["diagram"], [45, 52, 57]), (SH["wide"], [45, 52]),
              (SH["decades"], [53, 57, 60]), (SH["cert"], [55, 59, 62]), (SH["chair"], [53, 57, 60]), (SH["cranes"], [48, 55, 60, 64])]
    for i, (t0, ch) in enumerate(chords):
        t1 = chords[i + 1][0] if i + 1 < len(chords) else DUR
        if ch is None or t1 - t0 < 0.3:
            continue
        for m in ch:
            place(b, widen(note(hz(m - 12), t1 - t0 + 0.6, "pad"), rng(m + i), 12, 0.7), t0, dbg(-20))
    mel = [(0.4, 69), (1.6, 72), (2.6, 71), (3.8, 69), (5.4, 64), (6.8, 67), (8.6, 69), (10.2, 72), (11.6, 71)]
    mel += [(SH["shelter"] + 0.3, 65), (SH["shelter"] + 1.6, 69), (SH["trainIso"] + 0.3, 72), (SH["arrive"] + 0.2, 71), (SH["arrive"] + 0.9, 64)]
    mel += [(SH["office"] + 0.5, 62), (SH["office"] + 2.1, 65), (SH["boss"] + 0.3, 64)]
    mel += [(SH["decades"] + 0.4, 69), (SH["decades"] + 1.4, 72), (SH["speaks"] + 0.4, 74), (SH["speaks"] + 2.0, 72), (SH["cert"] + 0.6, 76),
            (SH["chair"] + 0.5, 72), (SH["chair"] + 1.8, 69), (SH["cranes"] + 0.3, 72), (SH["cranes"] + 1.3, 76), (SH["cranes"] + 2.4, 79)]
    for t0, m in mel:
        if t0 < DUR - 0.5 and not (F1 - 0.3 < t0 < SH["shelter"]) and not (F2 - 0.3 < t0 < SH["diagram"]):
            place(b, pan(note(hz(m), 1.6, "pluck"), 0.2 * np.sin(m)), t0, dbg(-12))
    place(b, pan(chime(hz(84)), 0.2), SH["cranes"] + 2.4, dbg(-16))
    return b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/yamaguchi-short/voice/words.json"))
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
    v, sr = read_wav(P + "projects/yamaguchi-short/voice/voice.wav"); assert sr == SR
    voice = buf(); place(voice, v[0] if v.shape[0] == 1 else v, VO)
    voice *= dbg(-17.0 - integrated(voice))
    sfx, cues = sfx_track(); sfx *= dbg(-30.0 - integrated(sfx))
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
