"""Sound for "Why is the ocean salty?" (10 s). Own synthesis only (numpy/scipy via dsp.py).
Timeline from src/videos/salty/timing.ts (frames, 30 fps). Writes mix.wav, stem_voice/music/sfx.wav, stem_bed.wav
(music + SFX, no voice, through the same limiter) and cues.md. Mix targets: SKILL.md step 8 (check with mix_check)."""
import json, os, re, sys
import numpy as np
from scipy.signal import fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, place, pan, widen, integrated, momentary, true_peak, read_wav, write_wav

HERE = os.path.dirname(os.path.abspath(__file__))
# Remotion project root: this file lives in <project>/projects/<name>-short/audio/ (override with REMOTION_PROJECT)
P = os.environ.get("REMOTION_PROJECT", os.path.normpath(os.path.join(HERE, "..", "..", ".."))).replace("\\", "/").rstrip("/") + "/"
T = json.loads(re.search(r"export const T = (\{.*?\})", open(P + "src/videos/salty/timing.ts").read()).group(1))
FPS = 30
f2s = lambda f: f / FPS
DUR = T["end"] / FPS
VO = T["voice"] / FPS
S2, S3, S4 = f2s(T["rain"] - 2), f2s(T["rivers"] - 2), f2s(T["and"] - 2)
N = ns(DUR)


def buf():
    return np.zeros((2, N))


def env_seg(n, a=0.02, r=0.02):
    e = np.ones(n)
    na, nr = max(1, ns(a)), max(1, ns(r))
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.minimum(e[-nr:], np.linspace(1, 0, nr))
    return e


# ---------------------------------------------------------------- SFX
def ocean(dur, seed, swell=0.42):
    r = rng(seed); n = ns(dur); t = tt(dur)
    body = lp(colored(n, r, -1.0), 700)                                  # low roll
    wash = bp(colored(n, r, 0.0), 1800, 7000)                            # hiss of the wash up the sand
    s = 0.5 + 0.5 * np.sin(2 * np.pi * swell * t - 1.2)
    w = np.clip(np.sin(2 * np.pi * swell * t - 2.3), 0, None) ** 2
    L = body * (0.45 + 0.55 * s) + 0.55 * wash * w
    return widen(L, r, 9, 0.8)


def rain(dur, seed):
    r = rng(seed); n = ns(dur)
    hiss = bp(colored(n, r, 0.3), 2500, 11000) * (0.8 + 0.2 * smooth_noise(n, r, 3))
    ticks = np.zeros(n)
    for i in r.integers(0, n - 400, int(dur * 70)):
        k = np.arange(300); ticks[i:i + 300] += r.uniform(0.3, 1) * np.sin(2 * np.pi * r.uniform(2500, 5500) * k / SR) * np.exp(-k / 40)
    return widen(hiss + 0.35 * ticks, r, 13, 0.9)


def river(dur, seed):
    r = rng(seed); n = ns(dur)
    flow = bp(colored(n, r, -0.5), 250, 2600) * (0.7 + 0.3 * smooth_noise(n, r, 7))
    bub = np.zeros(n)
    for i in r.integers(0, n - 4000, int(dur * 14)):
        k = np.arange(ns(0.05)); f0 = r.uniform(500, 1300)
        bub[i:i + len(k)] += 0.5 * np.sin(2 * np.pi * (f0 * k / SR + 2600 * (k / SR) ** 2)) * np.exp(-k / ns(0.012))
    return widen(flow + bub, r, 11, 0.8)


def ping(freq, dur=0.5, bright=1.0):
    t = tt(dur)
    x = np.sin(2 * np.pi * freq * t) + 0.35 * bright * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t / 0.05)
    return fades(x * np.exp(-t / 0.16), 0.002, 0.05)


def whoosh(dur, seed):
    r = rng(seed); n = ns(dur); t = tt(dur)
    x = colored(n, r, 0.0)
    out = np.zeros(n); seg = ns(0.05)
    for a in range(0, n, seg):                                           # rising band-pass sweep, 50 ms blocks
        fc = 350 * (1500 / 350) ** (a / n)
        out[a:a + seg] = bp(x[max(0, a - 2000):a + seg], fc * 0.7, fc * 1.4)[-len(out[a:a + seg]):]
    return widen(out * np.sin(np.pi * t / dur) ** 2, r, 15, 1.0)


def sfx_track():
    b = buf(); cues = []
    def put(x, t, db, what):
        place(b, x, t, dbg(db)); cues.append((t, what, db))
    put(ocean(S2, 1) * env_seg(ns(S2), 0.3, 0.015), 0, -6, "surf + wash (S1)")
    put(rain(S3 - S2, 2) * env_seg(ns(S3 - S2), 0.01, 0.015), S2, -9, "rain on the mountain (S2)")
    put(river(S4 - S3, 3) * env_seg(ns(S4 - S3), 0.01, 0.015), S3, -8, "river (S3)")
    put(ocean(DUR - S4, 4, 0.36) * env_seg(ns(DUR - S4), 0.015, 0.6), S4, -7, "calm surf (S4)")
    r = rng(5); scale = [2093, 2349, 2637, 3136, 3520]
    for k in range(9):                                                    # salt pops off the rock
        put(pan(ping(scale[r.integers(5)]), r.uniform(-0.6, 0.6)), S2 + 0.25 + k * 0.17 + r.uniform(0, 0.08), -24, "salt pop ping")
    for k in range(5):                                                    # salt riding the river
        put(pan(ping(scale[r.integers(5)] * 0.75, 0.4, 0.6), r.uniform(-0.5, 0.5)), S3 + 0.2 + k * 0.28, -27, "river glint")
    put(whoosh(2.2, 6), f2s(T["sun"]) - 0.3, -16, "mist lifting")
    for k, fq in enumerate([1568, 2093, 2637]):                         # "the salt stays" glint arpeggio
        put(pan(ping(fq, 0.9), (k - 1) * 0.4), f2s(T["salt2"]) - 0.08 + k * 0.09, -21, "salt-stays glint")
    return b, cues


# ---------------------------------------------------------------- music (original cue)
def note(f, dur, kind):
    t = tt(dur)
    if kind == "pluck":                                                  # soft marimba-like pluck
        x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / 0.03)
        return fades(x * np.exp(-t / 0.35), 0.003, 0.04)
    x = sum(np.sin(2 * np.pi * f * m * t + m) / m for m in (1, 2, 3))   # pad
    return fades(lp(x, 1400) * np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / 0.6), 0.01, 0.05)


def music_track():
    b = buf(); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    chords = [(0.0, [60, 64, 67]), (2.03, [57, 60, 64]), (4.37, [53, 57, 60]), (5.93, [55, 59, 62]), (7.9, [60, 64, 67, 72])]
    for i, (t0, ch) in enumerate(chords):
        t1 = chords[i + 1][0] if i + 1 < len(chords) else DUR
        for m in ch:
            place(b, widen(note(hz(m - 12), t1 - t0 + 0.4, "pad"), rng(m), 12, 0.7), t0, dbg(-21))
    # melody: a rising question on the hook, a running figure under rain/river, a settle at "the salt stays"
    mel = [(0.15, 72), (0.45, 74), (0.75, 76), (1.2, 79), (1.55, 81),
           (2.1, 79), (2.5, 76), (2.9, 74), (3.3, 76), (3.7, 79),
           (4.4, 77), (4.7, 76), (5.0, 74), (5.35, 72),
           (6.0, 74), (6.5, 71), (7.0, 74), (7.95, 76), (8.25, 79), (8.6, 84)]
    for t0, m in mel:
        place(b, pan(note(hz(m), 0.9, "pluck"), 0.15 * np.sin(m)), t0, dbg(-14))
    return b


# ---------------------------------------------------------------- voice, duck, mix
def speech_env():
    w = json.load(open(P + "projects/salty-short/voice/words.json"))
    e = np.zeros(N)
    for x in w:
        a, z = ns(x["s"] + VO), ns(x["e"] + VO)
        e[max(0, a):min(N, z)] = 1
    k = ns(0.12)                                                         # close word gaps, then smooth (attack/release)
    e = fftconvolve(e, np.ones(k) / k, "same") > 0.01            # fft: np.convolve can take minutes on a full short
    return np.clip(fftconvolve(e.astype(float), np.hanning(ns(0.25)) / np.hanning(ns(0.25)).sum(), "same"), 0, 1)


def limiter(x, ceil_db=-1.5, rel=0.08):
    c = dbg(ceil_db); a = np.abs(x).max(0)
    g = np.minimum(1, c / np.maximum(a, 1e-9))
    w = ns(0.004)
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(g, w * 2 + 1)
    out = np.empty_like(g); cur = 1.0; k = np.exp(-1 / ns(rel))
    for i in range(len(g)):                                             # instant attack (lookahead via min filter), smooth release
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * k
        out[i] = cur
    return x * out


def main():
    v, sr = read_wav(P + "projects/salty-short/voice/voice.wav")
    assert sr == SR
    voice = buf(); place(voice, v[0] if v.shape[0] == 1 else v, VO)
    voice *= dbg(-17.0 - integrated(voice))                              # narrator at -17 LUFS before the master trim
    sfx, cues = sfx_track()
    sfx *= dbg(-29.0 - integrated(sfx))                                  # effects bed well under the narrator
    mus = music_track()
    mus *= dbg(-27.0 - integrated(mus))
    duck = speech_env()
    mus *= 1 - (1 - dbg(-8)) * duck                                      # music ducks 8 dB under speech
    sfx *= 1 - (1 - dbg(-5)) * duck                                      # beds dip 5 dB under speech
    mix = voice + mus + sfx
    trim = dbg(-15.0 - integrated(mix))
    voice, mus, sfx = voice * trim, mus * trim, sfx * trim
    full = limiter(voice + mus + sfx)
    bed = limiter(mus + sfx)
    write_wav(os.path.join(HERE, "mix.wav"), full)
    write_wav(os.path.join(HERE, "stem_voice.wav"), voice)
    write_wav(os.path.join(HERE, "stem_music.wav"), mus)
    write_wav(os.path.join(HERE, "stem_sfx.wav"), sfx)
    write_wav(os.path.join(HERE, "stem_bed.wav"), bed)
    with open(os.path.join(HERE, "cues.md"), "w") as f:
        f.write("# Cues (s, event, level dB)\n\n" + "\n".join(f"- {t:5.2f}  {w}  ({d})" for t, w, d in sorted(cues)) + "\n")
    print(f"mix {integrated(full):.1f} LUFS, TP {true_peak(full):.1f} dBTP, {full.shape[1] / SR:.2f} s; bed {integrated(bed):.1f} LUFS")


if __name__ == "__main__":
    main()
