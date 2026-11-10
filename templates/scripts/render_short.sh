#!/usr/bin/env bash
# Final render + delivery of a short (SKILL.md steps 10-11). Run from the Remotion project folder (Git Bash on Windows):
#   bash scripts/render_short.sh <name> <CompId> <entry.tsx> [audioDir=projects/<name>-short/audio] [shots.json]
# 1. renders out/<name>/video.mp4 at 1080x1920 (h264 crf 16, 8 GB RAM flags), stops on any failure
# 2. muxes stem_bed.wav -> <name>_no_voice.mp4 and mix.wav -> <name>_full.mp4 (Remotion writes a silent track: -map 1:a:0)
# 3. copies stem_voice.wav -> <name>_voice.wav
# 4. 1 fps overview -> overview.jpg, then short_qa.py -> qa/
# Archive the previous render first (SKILL.md "Versions"): an existing video.mp4 is moved to versions/vN_auto/.
set -euo pipefail
NAME=$1; COMP=$2; ENTRY=$3
AUD=${4:-projects/$NAME-short/audio}
SHOTS=${5:-}
OUT=out/$NAME
TMPDIR_=${REMOTION_TMP:-D:/remotion-tmp}
mkdir -p "$OUT" "$TMPDIR_"
export TEMP="$TMPDIR_" TMP="$TMPDIR_"   # bundles fill the temp folder (~1.3 GB each): keep them off C:

for f in mix.wav stem_bed.wav stem_voice.wav; do [ -f "$AUD/$f" ] || { echo "missing $AUD/$f: run the audio script first"; exit 1; }; done

if [ -f "$OUT/video.mp4" ]; then
  n=1; while [ -d "$OUT/versions/v${n}_auto" ]; do n=$((n + 1)); done
  mkdir -p "$OUT/versions/v${n}_auto"
  mv "$OUT/video.mp4" "$OUT/versions/v${n}_auto/"
  [ -f "$OUT/overview.jpg" ] && cp "$OUT/overview.jpg" "$OUT/versions/v${n}_auto/"
  echo "archived previous render -> $OUT/versions/v${n}_auto (log what changed in $OUT/versions/README.md)"
fi

CHROME=${CHROME:-"C:/Program Files/Google/Chrome/Application/chrome.exe"}
BROWSER=(); [ -f "$CHROME" ] && BROWSER=(--browser-executable="$CHROME")
npx remotion render "$ENTRY" "$COMP" "$OUT/video.mp4" --codec h264 --crf 16 --scale 1 \
  --concurrency=1 --timeout=180000 --gl=angle "${BROWSER[@]}"

mux() { ffmpeg -y -v error -i "$OUT/video.mp4" -i "$1" -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -shortest "$2"; }
mux "$AUD/stem_bed.wav" "$OUT/${NAME}_no_voice.mp4"
mux "$AUD/mix.wav" "$OUT/${NAME}_full.mp4"
cp "$AUD/stem_voice.wav" "$OUT/${NAME}_voice.wav"

ffmpeg -y -v error -i "$OUT/${NAME}_full.mp4" -vf "fps=1,scale=180:320,tile=12x6:padding=4" -frames:v 1 "$OUT/overview.jpg"
python scripts/short_qa.py "$OUT/${NAME}_full.mp4" "$OUT/qa" ${SHOTS:+"$SHOTS"}
echo "delivered: $OUT/${NAME}_no_voice.mp4  $OUT/${NAME}_voice.wav  $OUT/${NAME}_full.mp4  (+ overview.jpg, qa/)"
