# The Emu War - production notes (pixel-3d-short)

Status 2026-11-08: script approved (213 words). Voice: plan.json (16 lines, numbers spelled out), takes running.
- Code: src/videos/emu/Emu.tsx (+ engine copies from yamaguchi; new: outback.ts kit, emusprite.ts), entry
  src/sandboxes/emu/index.tsx, comp EmuShort. timing.ts PROVISIONAL until make_timing.py runs on the real voice.
- New palette ramps: earth, wheat, gum, khaki, bark, emu. New Hat kind "slouch". Farmer beard read as a black bar on
  skin2 + hairBk: no beards in this cast.
- Sets: FARM (0) house/tank/windpump/wheat paddock x -8..32 z -12..42; DAM (400); TRACK (800, ditch at +150);
  PLAIN (1400); CAMP (1800); DESK (2400).
- Sound: audio/emu_audio.py (march that keeps deflating, Lewis gun bursts ~9.5 rps, truck engine, emu drumming).

## Progress 2026-11-08
- Voice: 16 lines, 0 Whisper errors, tempo x0.96 -> 69.45 s at 3.11 w/s. timing.ts real (TOTAL 2143 f = 71.4 s).
- Audio: emu_audio.py -> mix -15.0 LUFS, TP -1.4; mix_check all ok (shifted words in mixcheck/: music median 21.9 LU,
  p5 13.9; sfx p5 12.8). NaN bug: magpie window sin**1.5 went negative -> abs().
- Stills rounds a-e (out/emu/stills/sheet_*.jpg). Fixes: vertical frame is only +-13 deg wide, so the hook missed
  gunner + emus twice (aim the look point so the subject sits within ~6 deg of the centre line); ground texels 1 VOX and
  low-contrast ramps (2 VOX looked like a checkerboard); dam water was slate + earth checker -> slate only, finer;
  emus on the dam bank follow bankY(); stare emu moved out of the water; chase now from behind the truck
  along the track (emus recede ahead); medal moved onto the papers; peek emu rises enough to show eyes + neck.
- Render: scripts/emu_render.sh (2 chunks, crf 16, concurrency 1) -> out/emu/emu_full.mp4, emu_no_voice.mp4, emu_voice.wav.
- DONE (v2, 2026-11-08): out/emu/emu_full.mp4, emu_no_voice.mp4, emu_voice.wav. 1080x1920, 2143 f, 71.4 s,
  -15.0 LUFS, TP -1.4; QA no black / unplanned white / frozen. Full render takes only ~4 min (2 chunks).
- v1 -> v2 (from the 1 fps overview): truck started behind the camera (empty road 2 s); scatter groups ran out of
  frame (2.5 s empty stubble = QA frozen span); farmIso emus off frame; medal papers read as a zebra crossing.
