"""The radio call: George reads only "Then the radio call."; 1 s of silence; then "Geronimo, E K I A" in an American
Kokoro voice (radio/dry_<VOICE>.wav from make_radio_voice.py) through a military radio chain: band 300-3000 Hz, a
presence peak, soft-clip drive, band-limited hiss, a squelch open (click + burst) and a squelch tail.
Reads the narrator's picked take voice_narr.wav / words_narr.json (saved from voice.wav / words.json on the first run)
and writes voice.wav / words.json (same 9 words in line 13, so make_timing.py keeps its line split) + radio/radio_span.json.
Then: make_timing.py, make_radio.py, shot_frames.py, the audio script. python radio/radio_splice.py"""
import json, os, shutil, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
HERE = os.path.dirname(os.path.abspath(__file__)); V = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(V, "..", "audio"))
from dsp import SR, ns, tt, rng, hp, lp, bp, peq, colored, smooth_noise
VOICE, GAP, LINE0 = "am_onyx", 1.0, 100          # LINE0: index of "Then" (line 13) in words.json
for a, b in [("voice.wav", "voice_narr.wav"), ("words.json", "words_narr.json")]:
    if not os.path.exists(os.path.join(V, b)): shutil.copy(os.path.join(V, a), os.path.join(V, b))
nar, sr = sf.read(os.path.join(V, "voice_narr.wav"), dtype="float64"); assert sr == SR
words = json.load(open(os.path.join(V, "words_narr.json"), encoding="utf-8"))
assert words[LINE0]["w"] == "Then" and words[LINE0 + 3]["w"].startswith("call") and words[LINE0 + 8]["w"].startswith("A")

def rms_db(x, win=0.02):
    n = ns(win); k = len(x) // n; return 20 * np.log10(np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1)) + 1e-9)

# the true end of "call" (whisper butts it against "Geronimo"): first 80 ms below -40 dB after its start
c0 = words[LINE0 + 3]["s"]; e = rms_db(nar[ns(c0):ns(c0 + 1.2)]); thr = e.max() - 32
quiet = np.nonzero(np.convolve(e < thr, np.ones(4), "valid") == 4)[0]
call_end = c0 + (quiet[0] * 0.02 if len(quiet) else 0.45) + 0.05
a_end = words[LINE0 + 8]["e"] + 0.06                                 # the old line end: resume the narrator here

# the radio voice
dry, dsr = sf.read(os.path.join(HERE, f"dry_{VOICE}.wav"), dtype="float64")
dry = resample_poly(dry, SR, dsr)
on = np.nonzero(rms_db(dry, 0.01) > rms_db(dry, 0.01).max() - 35)[0]; dry = dry[max(0, ns(on[0] * 0.01) - ns(0.02)): ns((on[-1] + 1) * 0.01) + ns(0.04)]
r = rng(5)
x = hp(dry, 300, 4); x = lp(x, 3200, 4); x = peq(x, 1900, 4.0, 1.0)
x = x / np.abs(x).max(); x = np.tanh(2.2 * x) / np.tanh(2.2)                    # the transmitter's drive
x = bp(x, 320, 3300, 4) * (1 - 0.06 * smooth_noise(len(x), r, 7))                # a little flutter
PRE, POST = 0.16, 0.22
n = ns(PRE) + len(x) + ns(POST); out = np.zeros(n); out[ns(PRE):ns(PRE) + len(x)] = x
hiss = bp(colored(n, r, -0.1), 450, 3300, 4); hiss /= np.abs(hiss).max()
bed = np.zeros(n); bed[ns(0.03):] = 0.045                                        # the carrier hiss while keyed
t = tt(0.07); bed[ns(0.03):ns(0.1)] += 0.3 * np.exp(-t / 0.03)                    # squelch open burst
k0 = ns(PRE) + len(x) + ns(0.04); tq = tt(POST - 0.04)
bed[k0:k0 + len(tq)] += 0.35 * np.exp(-tq / 0.06); bed[k0 + len(tq) - ns(0.01):] = 0  # the squelch tail ("kssh"), cut
out += hiss * bed
cl = tt(0.012); out[ns(0.03):ns(0.03) + len(cl)] += 0.5 * np.sin(2 * np.pi * 1100 * cl) * np.exp(-cl / 0.003)   # key click
out = lp(hp(out, 250, 2), 3400, 2)
# level: the radio voice's speech RMS at the narrator's speech RMS
act = lambda y: np.sqrt(np.mean(y[np.abs(y) > 0.02 * np.abs(y).max()] ** 2))
out *= act(nar[ns(words[LINE0]["s"]):ns(call_end)]) / act(out[ns(PRE):ns(PRE) + len(x)]) * 0.85

# splice
fade = lambda y, f: y * np.minimum(1, np.minimum(np.arange(len(y)), len(y) - 1 - np.arange(len(y))) / ns(f))
head = fade(nar[:ns(call_end)], 0.02); tail = nar[ns(a_end):]
r0 = call_end + GAP; r1 = r0 + n / SR                                          # the transmission in voice time
voice = np.concatenate([head, np.zeros(ns(GAP)), out, tail])
delta = r1 - a_end
# words: line 13 = Then the radio call + the radio words (whisper on the dry take, offset into the clip)
from faster_whisper import WhisperModel
segs, _ = WhisperModel("small.en", device="cpu", compute_type="int8").transcribe(resample_poly(dry, 16000, SR).astype("float32"), word_timestamps=True, language="en", initial_prompt="Geronimo, E K I A.")
ws = [(w.start, w.end) for s in segs for w in s.words]
if len(ws) != 5:                                                                  # "EKIA" as one word: split it evenly
    g = ws[0]; s1, e1 = ws[1][0], ws[-1][1]; d = (e1 - s1) / 4; ws = [g] + [(s1 + i * d, s1 + (i + 1) * d) for i in range(4)]
base = r0 + PRE
new = [dict(w) for w in words[:LINE0 + 4]]; new[-1]["e"] = round(call_end, 3)
for (s, e2), lab in zip(ws, ["Geronimo,", "E.", "K.", "I.", "A."]):
    new.append({"w": lab, "s": round(base + s, 3), "e": round(base + e2, 3)})
new[LINE0 + 4]["s"] = round(base, 3)
for w in words[LINE0 + 9:]: new.append({**w, "s": round(w["s"] + delta, 3), "e": round(w["e"] + delta, 3)})
sf.write(os.path.join(V, "voice.wav"), voice.astype(np.float32), SR, subtype="PCM_16")
json.dump(new, open(os.path.join(V, "words.json"), "w", encoding="utf-8"), indent=1)
json.dump({"start": round(r0, 3), "end": round(r1, 3), "voice": VOICE}, open(os.path.join(HERE, "radio_span.json"), "w"))
print(f"call ends {call_end:.2f}s; radio {r0:.2f}-{r1:.2f}s ({VOICE}); later words +{delta:.2f}s; voice {len(voice) / SR:.2f}s")
