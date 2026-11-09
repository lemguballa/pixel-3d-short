"""Balance check for a finished short: python mix_check.py <audioDir>   (reads stem_voice/music/sfx.wav at mix gain)
Prints how far music and SFX sit under the voice while the narrator speaks, and exits 1 if a SKILL.md mix target fails.
Momentary loudness (400 ms), measured inside words. 'p5' = the worst 5 % of speaking moments. Needs ../voice/words.json."""
import json, os, sys
import numpy as np

d = os.path.abspath(sys.argv[1])
sys.path.insert(0, d)
from dsp import read_wav, integrated, momentary

v, m, s = (read_wav(os.path.join(d, f"stem_{n}.wav"))[0] for n in ("voice", "music", "sfx"))
Mv, Mm, Ms = momentary(v), momentary(m), momentary(s)
n = min(len(Mv), len(Mm), len(Ms))
Mv, Mm, Ms = Mv[:n], Mm[:n], Ms[:n]
# speaking moments: inside a word (from words.json), so the pauses between lines don't count as "speech"
tc = np.arange(n) * 0.01 + 0.2
wj = os.path.join(d, "..", "voice", "words.json")
speak = np.zeros(n, bool)
for w in json.load(open(wj, encoding="utf-8")):
    speak |= (tc >= float(w["s"]) + 0.03) & (tc <= float(w["e"]) - 0.03)
speak &= Mv > np.nanmax(Mv) - 20
med_v = float(np.median(Mv[speak]))


def pc(a, q):
    return float(np.percentile(a[np.isfinite(a)], q))


vm, vs = (Mv - Mm)[speak], (Mv - Ms)[speak]
checks = [("music under voice, median", pc(vm, 50), 14), ("music under voice, p5", pc(vm, 5), 8),
          ("sfx under voice, p5", pc(vs, 5), 10),
          ("loudest music vs voice median", med_v - float(np.nanmax(Mm)), 4),
          ("loudest sfx vs voice median", med_v - float(np.nanmax(Ms)), 0)]
print(f"integrated LUFS  voice {integrated(v):.1f}  music {integrated(m):.1f}  sfx {integrated(s):.1f}")
bad = 0
for name, val, tgt in checks:
    ok = val >= tgt
    bad += not ok
    print(f"{'ok  ' if ok else 'FAIL'} {name:<32} {val:5.1f} LU (target >= {tgt})")
sys.exit(1 if bad else 0)
