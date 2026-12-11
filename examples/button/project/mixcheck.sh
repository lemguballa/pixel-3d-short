#!/bin/sh
# mix_check with words.json shifted by the voice offset (VO = 0.3 s): stems in mixcheck/audio, words in mixcheck/voice
cd "$(dirname "$0")"
mkdir -p mixcheck/audio mixcheck/voice
cp audio/stem_voice.wav audio/stem_music.wav audio/stem_sfx.wav audio/dsp.py mixcheck/audio/
python -c "import json;w=json.load(open('voice/words.json'));[x.update(s=x['s']+0.3,e=x['e']+0.3) for x in w];json.dump(w,open('mixcheck/voice/words.json','w'))"
python ../../scripts/mix_check.py mixcheck/audio
