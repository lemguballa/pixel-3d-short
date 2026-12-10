"""The radio call ("Geronimo, E K I A") in an American Kokoro voice (synthetic, no real person), dry, for radio_splice.py.
Run with the Kokoro venv: F:/venvs/kokoro/Scripts/python.exe radio/make_radio_voice.py [voice ...]"""
import os, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
HERE = os.path.dirname(os.path.abspath(__file__))
M = os.environ.get("KOKORO_MODELS", "F:/kokoro-models")
k = Kokoro(os.path.join(M, "kokoro-v1.0.onnx"), os.path.join(M, "voices-v1.0.bin"))
TEXT = "Geronimo. E. K. I. A."
for v in (sys.argv[1:] or ["am_michael", "am_adam", "am_onyx", "am_eric"]):
    a, sr = k.create(TEXT, voice=v, speed=0.92, lang="en-us")
    a = np.asarray(a, np.float32); a *= 0.5 / max(1e-6, float(np.abs(a).max()))
    sf.write(os.path.join(HERE, f"dry_{v}.wav"), a, sr, subtype="PCM_16"); print(v, f"{len(a) / sr:.2f}s", sr)
