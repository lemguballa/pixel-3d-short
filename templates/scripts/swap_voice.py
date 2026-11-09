"""Put a replacement narration on a finished short, matched to the original voice's loudness.
python swap_voice.py <name>_no_voice.mp4 <name>_voice.wav new_voice.wav out.mp4
The new take must follow the same timing: picture and ducking were cut to the original words.json."""
import re, subprocess, sys

novoice, ref, new, out = sys.argv[1:5]


def lufs(p):
    e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", p, "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1])


g = lufs(ref) - lufs(new)
print(f"new voice gain {g:+.1f} dB")
subprocess.run(["ffmpeg", "-y", "-hide_banner", "-i", novoice, "-i", new, "-filter_complex",
                f"[1:a]volume={g}dB,aresample=48000[v];[0:a][v]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.87:level=disabled[a]",
                "-map", "0:v:0", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", out], check=True)
