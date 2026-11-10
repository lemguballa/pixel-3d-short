"""Narrator reference clip for voice_emotion.py: a neutral Kokoro read that Chatterbox clones (SKILL.md step 3).
The house narrator is Kokoro `bm_george` (British male). Run with the Kokoro venv:
  <kokoro venv python> make_ref.py <out.wav> [--voice bm_george] [--models <dir with kokoro-v1.0.onnx + voices-v1.0.bin>]
Setup (once): python -m venv <venvs>/kokoro; <venv python> -m pip install kokoro-onnx soundfile; download
kokoro-v1.0.onnx and voices-v1.0.bin from github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0) into --models.
A ready-made clip ships with the skill: assets/voice/ref_bm_george.wav (setup_project.mjs installs it)."""
import argparse, os
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

# ~10 s of calm, even narration: no strong emotion (Chatterbox adds that per line), varied vowels and consonants
TEXT = ("The old bridge stood over the river for nearly a hundred years. Every morning, carts and walkers crossed it "
        "on their way to the market, and nobody gave it a second thought. It was simply part of the town.")

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--voice", default="bm_george")
ap.add_argument("--speed", type=float, default=1.0)
ap.add_argument("--models", default=os.environ.get("KOKORO_MODELS", "F:/kokoro-models"))
a = ap.parse_args()

k = Kokoro(os.path.join(a.models, "kokoro-v1.0.onnx"), os.path.join(a.models, "voices-v1.0.bin"))
audio, sr = k.create(TEXT, voice=a.voice, speed=a.speed, lang="en-gb" if a.voice.startswith("b") else "en-us")
audio = np.asarray(audio, dtype=np.float32)
audio *= 0.5 / max(1e-6, float(np.abs(audio).max()))  # peak -6 dBFS
os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
sf.write(a.out, audio, sr, subtype="PCM_16")
print(a.out, f"{len(audio) / sr:.1f}s", sr, "Hz", a.voice)
