# The Dancing Plague of 1518 - production notes (pixel-3d-short)

Status 2026-11-09: script approved (215 words). Voice done, sound done, stills rounds a-d done; full render next.
- Code: src/videos/dancing/Dancing.tsx (+ engine copies from emu; new kit strasbourg.ts), entry
  src/sandboxes/dancing/index.tsx, comp DancingShort. timing.ts from make_timing.py (VOICE_AT 0.3, TAIL 1.5).
- Voice: 16 lines x 4 takes, all 0 Whisper errors. Plan tempos x1.06 and gaps x0.8 after the first pick
  (74.3 s at 2.91 w/s -> 70.15 s at 3.08 w/s). TOTAL 2153 f = 71.8 s. "1518" spelled "fifteen eighteen".
- Sound: audio/dancing_audio.py -> mix -15.0 LUFS, TP -1.5. mix_check (shifted words in mixcheck/): all ok
  (music median 23.7 LU, p5 13.0; sfx p5 13.2). L03 "No music" is truly silent; the band starts on "hires musicians"
  and sags into silence at the collapse; the ban = one church bell; the shrine = hummed choir; last stamp on "danced".
- New sprite bits (sprite.ts): arm "both" / "left", raised near arm in side view, expr "yawn".
- New palette ramps: rose, plaster, rye, ergot.
- Kit strasbourg.ts: fachwerk() (gable-front half-timbered house, jetties, braces, St Andrew's crosses, leaded
  windows, dormer eyes, shop with a deep recess + counter, lit-window lamp grid for dusk/night), stage, well,
  marketStall, wallLantern, drum, shawm, fiddle, bench, basket, handcart, townWall, gateTower, chapel, cathedral,
  linden, ryePatch (fine = finer voxels for close-ups), writingDesk, ledger, candle, altar, redShoes, handCross,
  plinth(h), flask.
- Sets: TOWN (street x -4..4 along z, Troffea's house right row at z~8, bakery left row z~-20, square z -90..-50 with
  stage, well, stalls, Vitus column; cathedral at z -300 scale 6), ROAD 600, CHAPEL 1200, ROOM 1600, DESK 1900, FIELD 2300.
- Shots: 25, 5 iso (townIso, squareIso, cityIso, road, nightIso), never two in a row.

## Stills rounds (out/dancing/stills/sheet_*.jpg)
- a: crash: negative JS modulo index (objs[(i + 9 + j*2) % 3] with j < 0) -> undefined.clone. Then: iso views from
  [-0.38, .95, 1] looked across a whole row of roofs (roofs filled half the frame); rye camera inside the field at head
  height (9 cm stalks = giant pillars); pull/stageEmpty: figures in the lens; famine queue off frame; collapse victim
  fell out of frame; ledger too close (read as a barcode); yawn line hid itself.
- b: steep iso straight down the street read as an alley -> settled on [-0.32, 1.0, 1] aimed at the right-row fronts
  (Troffea's side). Walkers behind the stage showed only floating heads -> camera up to 2.4 m, walkers further back.
- c/d: rye close-up = one fine patch (fine 2, 4.5 cm voxels), darker ramp steps, no coarse patches under the lens.

## Render (2026-11-09)
- v1 (out/dancing/versions/v1_first): QA clean (2153 f, 71.8 s, -15.0 LUFS, TP -1.5, no black / white / frozen).
  1 fps overview: niche shot walker crossed in front of the lens.
- v2 = final: niche walkers behind the column (chunk 2 re-rendered). out/dancing/dancing_full.mp4,
  dancing_no_voice.mp4, dancing_voice.wav. QA clean again.
- Open for a polish pass: rye close-up still reads blocky; ledger lines are chunky; townIso/nightIso are roof-heavy.
