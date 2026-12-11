---
name: pixel-3d-short
description: Make a ~55-70 s vertical story short (or a shorter clip) in the "pixel sprites in a voxel world" style - 2D pixel-art characters as billboards standing in a 3D VOXEL world (warm baked-AO voxel buildings, terrain, water and props in our own palette, sun shadows, tilt-shift blur, lamp bloom), cameras that switch between eye-level and isometric per beat, emotional voice narration, synthesized SFX + music - rendered with three.js inside Remotion. Self-contained: story, voice, sound, render, QA and delivery are all in this skill. Use when the user asks for a pixel / pixel-art / sprite / voxel / retro short, or says "use the pixel short skill" / "pixel-3d-short".
---

# Pixel sprites in a voxel world: story shorts (three.js + Remotion)

**This skill is self-contained.** Every `templates/...` and `references/...` path below is relative to the folder
this SKILL.md is in (installed copy: `~/.claude/skills/pixel-3d-short/`, or the cloned repo itself).
It grew out of a cartoon-style sibling skill, but nothing here needs that skill: the whole pipeline (topic, script,
voice, sound, render, QA, delivery) is in "Pipeline" below.

**Setup on a new machine** (once; details in README.md): Node 20+, Python 3.11+ with `numpy scipy pillow soundfile
faster-whisper`, ffmpeg on PATH, Google Chrome, and a Chatterbox venv (`D:/venvs/chatterbox`, see step 3). Then
`node templates/scripts/setup_project.mjs D:/remotion-shorts` creates the Remotion project, installs the pinned npm
packages, copies the scripts into `D:/remotion-shorts/scripts/` and installs the bundled assets (Kenney source packs ->
`assets/kenney/`, the converted voxel library -> `public/pixel/vox/`, held-item sprites -> `public/pixel/items/`).
Re-run it after changing a script in the skill.

**Paths:** `D:/remotion-shorts` is only the example location of the Remotion project used throughout this file (it
keeps renders off a full system drive). Any folder works: pass it to `setup_project.mjs` and read `D:/remotion-shorts`
below as "your project folder". Scripts in the project find the project root from their own location (override with
the `REMOTION_PROJECT` environment variable).

Status (2026-11-08): **ready for production; first full-length short in progress.** Locked look: voxel world +
pixel-sprite characters (see LOCKED LOOK). Proven end to end on the 10 s clip "Why is the ocean salty?"
(`D:/remotion-shorts/out/salty/`: eye-level, isometric and mixed-camera cuts, QA clean, mix targets met).
**Start every new short from `templates/starter/` (README there): it is that clip, complete.** The cartoon engine
files still in `templates/pixel/` (Bridge.tsx, story.ts, world.ts, cast.ts, build.ts, toon.ts, paint.ts, ink.ts)
are NOT used by the pixel pipeline; ignore them (lights.ts and cardshade.ts are still used by the test scenes).

- Code: `src/videos/<name>/` of the Remotion project `D:/remotion-shorts` (copy `templates/pixel/` there).
- Script, voice and sound: `D:/remotion-shorts/projects/<name>-short/`. Keep every project file on D:, never in the home folder on C:.
- Style research: `references/`: `STYLE_BIBLE.md`, `ours/` (engine tests), `shorts/<name>/` (stills sheets and the
  final 1 fps overview of the three finished shorts: what the locked look looks like in production).
- Finished shorts as working examples: `examples/<name>/` (yamaguchi, emu, dancing, weinsberg, spurs, blades, nobody; README there).
- Bundled assets: `assets/` (Kenney CC0 source packs, the converted voxel library, the Voxel Desert Town pack; README there).

House rules:
- No captions or labels in the video, EXCEPT a few small pixel-font pop-ups: usually one source tag and one or two
  speech bubbles for the lines the story turns on (since 2026-11-13, the user's request; see "Pixel-font pop-ups").
- Every action the narration names is shown on screen on its word (see "Actions on their words").
- English only.
- Voice: one narrator at a natural, emotion-led pace (~2.6 words/s overall: slower for grave lines, a little quicker for
  light ones; captions are added on top later and must stay readable), performed with emotion that fits each beat (step 3).
- Jokes are researched real facts. No jokes about a real person's death; disputed events get every account, told neutrally.
- Violence (house rule since 2026-11-12): combat and light violence MAY be shown (a charge, a clash of swords, a
  shove, a punch, someone knocked down or falling) when the story needs it. Never gore: no wounds, no severed parts,
  no bodies lying in blood, no lingering on the hurt. **Never show blood that results from combat or violence**, not
  even a drop or a pixel of red on a weapon. The only exception: a future story where blood is truly vital to what
  happened (the fact itself is about blood). Then it is a deliberate choice, written and justified in SCRIPT.md, kept
  to the minimum the story needs, never graphic, and flagged to the user before rendering. Show the action and its
  result by staging (the fall, the stillness after, a reaction, a cut away, the light dipping), never by injury.
- Mix: the voice always wins and nothing overpowers anything else (step 8 targets).
- Delivery: always separate. Picture + music + SFX in one file, the voice in another (step 11).
- Final export HD vertical: 1080x1920, `--scale 1`.
- Opus max verifies every check. Save after every step. "Just do it" once the script is approved.
- Reference material is private study material. Never upload, publish or send it, never copy its sprites, tiles,
  characters, maps or shots, and never name the games/channels it came from in a voice-over or description.
  Every sprite and tile is OUR OWN (drawn in code from `palette.ts`, or drawn by hand for the project).
  (The bundled assets in `assets/` are licensed for reuse; see `assets/README.md`.)

## REFERENCE SHORT: "The Emu War" (style decision, 2026-11-08)
The Emu War is the benchmark for every short going forward. Its full source is in this repo:
`examples/emu/` (scene code, sandbox entry, SCRIPT.md, NOTES.md, voice plan + word timings, audio script; see
`examples/README.md` for where each part goes in the Remotion project). Stills sheets and the final overview:
`references/shorts/emu/`. Render with `templates/scripts/render_short.sh` (it replaces the old emu_render.sh).
- Copy its structure: one World class, sets far apart, word-anchored SHOTS, `facingFor()`, actor pools, light
  presets; a project folder with SCRIPT.md (sources + feeling + picture per line), voice/plan.json, make_timing.py,
  audio/<name>_audio.py, NOTES.md.
- Match its look: warm sunlit voxel sets with baked AO, low-contrast ground at 1 texel = 1 VOX, sprites 5-25 screen px
  per sprite px, tilt-shift, ~5 of ~18 shots isometric (never two in a row), every shot creeping.
  (Its cameras are all gentle creeps and glides and its people step on a 4-frame cycle: since 2026-11-12 shorts go
  further with motivated camera moves and fluid character motion; see "Camera moves" and "Character motion".)
- Match its process: stills sheet of every shot before rendering (several rounds), 1 fps overview after every render,
  versions/ archive, mix_check with shifted words.
- Match its sound: a short own-synth score that follows the beats (its pacing, ~213 words at ~3.1 w/s, is now too
  fast: use the pace in step 3, ~170 words for ~70 s),
  (stings on punchlines), real-world SFX for every action.
Details: section "Second full-length short: The Emu War" below.

## The look in one paragraph
Pixel art lives in the **textures**, not in the frame. Characters, trees and effects are camera-facing billboards
with nearest-filtered pixel textures; buildings and ground are real 3D geometry wrapped in pixel tiles **at the same
texel size as the sprites** (one sprite pixel = one wall texel = `PX_M` = 0.045 m). The frame itself renders at full
1080x1920, so the 3D parts keep what makes the cartoon engine look expensive: real sun shadows, fog to the horizon
colour, smooth camera glides, lens blur and bloom. Animation is on its own clock: sprite frames step at 8-12 fps
(`ANIM_FPS`) while the camera glides at 30 fps. A fully pixelated frame (`pixelate.ts`) is an option, not the default.

## Engine basics (inherited from the cartoon engine, all in `templates/pixel/`)
- `story.ts` (SHOTS, CAMS, XFADE, KICKS, DOF), `lights.ts`, `shade.ts` (two-tone world lighting), `lensblur.ts`,
  `grade.ts`, the `world.ts` / `build.ts` / `cast.ts` structure, the canvas pool, crossfades, flash.
- Camera rules: cuts on big jumps, smootherstep glides 18-40 f, every hold creeps, flip kicks on impacts, plus the
  move library in `cams.ts` (arc, path, crane, dolly zoom, whip...) chosen per beat: "Camera moves" below.
- Character timing: `motion.ts` (stride-locked walks, eased travel, anticipation, settle, turns, idle life):
  "Character motion" below.
- The old cartoon files (`toon.ts`, `paint.ts`, `cardshade.ts`, `ink.ts`, `Bridge.tsx`) are kept only because the
  test scenes import a few of them; the table maps each to its pixel replacement.

## What changes (file map)
| Cartoon engine (old) | Pixel engine | Notes |
|---|---|---|
| `toon.ts` (Canvas2D vector Pen, bean heads) | `sprite.ts` (`PixelPen`, `drawChar`, `charFrame`) | 32x48 frames, soles on row 47, 1 px ink outline, front/three/side/back, 4- or 8-frame walk, run, crouch/stretch, sit, breath, 7 expressions, blinks, hats |
| n/a | `motion.ts` | character timing: `travel`/`travelPose` (eased, stride-locked walks), `facingFor` (with three-quarter), `jump`, `startle`, `fall`, `armTo`, `keyed`, `idlePose`, `talkExpr` |
| n/a | `cams.ts` moves | `orbit`, `path`, `push`, `dolly`, `truck`, `crane`, `pan`, `follow`, `dollyZoom`, `crashZoom`, `whip`, `rack`, `dutch`, `handheld`, `shake`, `chain`, `applyView` |
| `paint.ts` (HD painted textures) | `pixtex.ts` (32x32 tiles, `facadeTex`) | `tiled(tex, wM, hM)` keeps texel density from real metres |
| `cardshade.ts` (gradient-lit cards) | `spriteshade.ts` (`spriteMaterial`) | tint + flat shadow step only: never a gradient across a sprite |
| `ink.ts` (world ink lines) | off by default | outlines live in the sprites; world lines on pixel tiles look like vector art pasted on |
| palette: free | `palette.ts` (hue-shifted ramps) | every sprite/tile colour comes from a ramp |
| n/a | `pixelate.ts` (optional) | full-retro: big-pixel frame + palette snap with Bayer dither, own EffectPass |
| `bridge-stills.mjs` | `pixel-stills.mjs` | any comp id, inputProps as JSON |
| n/a | `sprite_sheet.ts` + `.py` | preview every look/facing/frame without Remotion |
| `build.ts` boxes + painted facades | `voxel.ts` (`VoxelGrid`, AO mesher) + `desert.ts` (house, tower, stall, lampPost, pot, crate) | voxel world option, see below |

## Pipeline
Folders: code in `D:/remotion-shorts/src/videos/<name>/` (entry `src/sandboxes/<name>/index.tsx`), script, voice and
sound in `D:/remotion-shorts/projects/<name>-short/`, renders in `D:/remotion-shorts/out/<name>/`. Start from
`templates/starter/` (its README maps every file to where it goes).

1. **Topic and facts.** Pick one surprising true story with a physical cause and effect (it should be visual), plus
   a simple everyday analogy that explains it. Pixel shorts suit game-like beats (a quest, a race, a heist), but the
   story stays a true one. Write the facts with their source at the top of `SCRIPT.md` (`templates/SCRIPT_example.md`).
2. **Script** (~2.6 words/s overall, about 145-185 words, 55-72 s; aim ~170). Beat formula (proven on the earlier shorts):
   - **Hook:** the absurd fact in one line ("Seventy-four soldiers knocked down an iron bridge just by walking across it.").
   - **Setting:** year, place, pride.
   - **Action:** escalation over three or four beats, each a little bigger.
   - **Snap:** the moment it breaks.
   - **Deadpan double line:** "Luckily ... / Unluckily ...".
   - **Explanation:** one physics idea through an everyday analogy (the kid on a swing).
   - **Consequence:** the rule it created.
   - **Callback twist:** the ending.
   - Never describe on screen what the viewer already sees. Mark each line's feeling (amused, hushed, wistful...) and
     the picture under it in SCRIPT.md, including the camera move and what the characters DO (step 4).
3. **Voice** with `templates/scripts/voice_emotion.py` (Chatterbox TTS + faster-whisper), into `projects/<name>-short/voice/`.
   - `voice/plan.json` (`templates/starter/voice/plan_example.json`): one entry per line with `text`, `exag`
     (0.25 hushed .. 0.5 neutral .. 0.9 big), `cfg`, `gap` (silence after, s), `tempo`. Spell out numbers and years.
   - **Narrator: Kokoro `bm_george` (British male), the house voice.** `ref` in plan.json is a short neutral
     reference clip that Chatterbox clones; every short uses George: copy
     `D:/remotion-shorts/assets/voice/ref_bm_george.wav` (installed by setup from `assets/voice/`) to
     `projects/<name>-short/voice/ref.wav`. Regenerate it (or try another Kokoro voice) with
     `<kokoro venv>/python templates/scripts/make_ref.py <out.wav> --voice bm_george` (setup in the script header).
     Never a real person's voice. No ref = Chatterbox's built-in voice (only as a fallback).
   - Start at `cfg` 0.3 (0.22-0.25 for grave lines) and tempo 1.0, then tune tempo 0.9-1.1 per line at pick time to
     the feeling table: with the George ref, cfg 0.4 read ~2.9 w/s (Weinsberg); cfg 0.3 read 2.54 (Golden Spurs).
   - Stage 1 (Chatterbox venv, GPU): `D:/venvs/chatterbox/Scripts/python.exe scripts/voice_emotion.py takes <proj>/voice/plan.json <proj>/voice --n 4`
     (`--only 3,7` redoes lines). Stage 2 (main Python): `python scripts/voice_emotion.py pick <proj>/voice/plan.json <proj>/voice`
     keeps the take with the fewest Whisper word errors and writes `voice.wav` (48 kHz), `words.json`, `picks.json`.
   - The venv: `python -m venv D:/venvs/chatterbox`, then `pip install torch==2.6.0 torchaudio==2.6.0 --index-url
     https://download.pytorch.org/whl/cu124`, then `pip install chatterbox-tts "setuptools<81"`. Set `HF_HOME=D:/hf-cache`
     so the model weights (several GB) do not land on C:.
   - **Pace follows the feeling** (house rule since 2026-11-11; 3.1 w/s sounded rushed and flashed the captions by).
     Target words/s per line, pauses included, by the feeling marked in SCRIPT.md:

     | Feeling | words/s | gap after (s) | tempo (Chatterbox) |
     |---|---|---|---|
     | grave, hushed, eerie, awed, sad | 2.1-2.4 | 0.6-1.0 | 1.0-1.05 |
     | calm, explaining, setting the scene | 2.5-2.7 | 0.4-0.6 | 1.05-1.1 |
     | light, amused, brisk, curious | 2.7-2.9 | 0.3-0.45 | 1.1-1.15 |
     | excited, alarm (a short burst only) | 2.9-3.1 | 0.25-0.35 | 1.15 |

     Overall ~2.6 w/s. The hook may be a little brisker; the last line is always slow with a long tail. Leave the
     longest gaps at the turns (before the snap, after the reveal, before the twist). Chatterbox at tempo 1.0 reads
     ~2.5 w/s. If the short runs long, cut words, never speed the read up past these targets.
   - Emotion: never one flat read. Listen to a test line before the full take. Whisper is given the line as a hint,
     so a clean score does not prove a good read: listen.
   - Hand-fix word timings in words.json if needed. Everything is timed to words.json: `make_timing.py` turns it
     into `src/videos/<name>/timing.ts` (word-start frames). A new take -> re-run make_timing.py + the audio script.
4. **Shot plan** in `story.ts` (or the starter's `CAM` table). Copy the engine files from `templates/pixel/` to
   `src/videos/<name>/`, register the composition in `src/sandboxes/<name>/index.tsx`.
   - `SHOTS` anchored to words (`[id, W[line][word] - 2]`), `XFADE` crossfades at place/time changes, `CAMS` per-shot
     keys, `KICKS` impact shakes, `DOF` lens blur per beat. Every visual reaction lands 0-3 frames before its word.
   - Pixel sprites are small: a character is ~1.7 m and only 38 sprite pixels tall. Screen px per sprite pixel at
     1080x1920 = 1920 * PX_M / (2 * dist * tan(vfov / 2)): ~20 at 6 m / fov 40, ~10 at 12 m, ~5 at 24 m. Below ~4
     the sprite turns to mush; above ~25 it looks like a blown-up icon. Keep featured characters 5-20 m from the lens
     (PixelTest's end frame: ~18 at ~7 m, already near the upper limit).
   - Crowds: reuse looks (`villager(seed)`), they share textures by key like the cartoon pool.
   - **Move plan** (since 2026-11-12): give every shot a camera move chosen from the beat's feeling and a list of
     the characters' actions as key poses, in SCRIPT.md next to the picture. Use the "Camera moves" menu and budget
     and the "Character motion" rules. Check the plan for restraint before writing code: most shots calm, a few
     bigger moves where the story turns, nothing that fights the voice.
4b. **Missing assets: research, then build them** (house rule since 2026-11-11; see "New assets" below). Right after
   the script is approved, list every object, plant, building, vehicle, animal and costume in the SCRIPT.md picture
   column, tick off what the kits and the voxel library already have, and research + build the rest as a new kit
   BEFORE the shot plan. Never drop or swap a story object because no asset exists.
5. **World.** Geometry as in `build.ts` (boxes, gables, slabs; Kenney kit props are fine as SHAPES but give them
   pixel tiles, not their own colormap). Materials: `twoTone(new MeshLambertMaterial({ map: tiled(tile, wM, hM) }))`.
   - Use `TONE.uTerm` ~0.02 (hard terminator): a pixel face is lit or shaded, no soft roll-off.
   - Sky: gradient dome via `untone()` + the weather kit (`weather.ts`): pixel clouds, cloud shadows, particles. See
     "Sky, weather and particles". Never an empty sky; never a crowded one.
   - Ground: dress every set with `scatter.ts` (rocks, grass tufts, flowers, ferns, twigs...). See "Ground dressing".
   - Water: translucent water from `water.ts` (absorption by depth, caustics, a fresnel surface, underwater and
     over-under shots; see "Water"). The old flat `waterTile(0/1)` at ~4 fps is only for far, unimportant water.
6. **Characters.** `charFrame(key, look, pose)` returns a cached nearest-filtered texture; put it on a yaw-only
   billboard (`PlaneGeometry(SPR_W*PX_M, SPR_H*PX_M)` translated up by half its height) with `spriteMaterial()` and
   `spriteDepth()` as `customDepthMaterial` so the sun casts the sprite's silhouette.
   - Choose `facing` with `motion.ts` `facingFor(heading, pos, view)`: front, three-quarter, side or back from the
     heading relative to the lens, mirrored toward screen left. Standing characters get a heading too (where they
     look), so a turning figure or an orbiting camera passes through the in-between drawings.
   - Walks: `travel(points, t, { t0, speed })` + `travelPose(tr)` (8-frame cycle locked to the distance walked, eased
     start and stop, lean and settle). Crowds: `stagger(seed)` on t0 so nobody steps in sync (unless the story needs
     it). Old shorts used `stepFrame(t + seed * 0.13)`: fine for background extras only.
   - Actions: `jump`, `startle`, `fall`, `armTo`, `keyed` (pose-to-pose with holds), idle `idlePose`, speech
     `talkExpr`. See "Character motion".
   - Contact: a multiply blob (`shadowTex()` + `blobMaterial`) under every standing sprite.
   - Hand-drawn sprites: export a sheet from Aseprite to `public/<name>/`, load with `TextureLoader`, cut with
     `sheetFrames(tex, cols, rows)`. Same 32x48 cell and soles on row 47 so they mix with the procedural cast.
7. **Post.** `lens pre -> lens main -> bloom -> NEUTRAL tone map -> grade [-> pixelate]`, MSAA 4.
   - Tilt-shift is the signature: lens blur on most shots (cInf 6-14 at 1080), focus on the speaker's eyes. It also
     hides far-texture shimmer.
   - Optional retro: `pixelatePass(camera, { cell: 3-6, quant: true })` as the last child. With cell > 1, snap the
     camera (`snapCamera`) and slow the glides, or the frame crawls.
   - Every pixel-sized post parameter scales with output height / 1920 (stills render at 0.5, finals at 1).
8. **Sound** (`templates/audio/`: timeline.py, sfx_gen.py, sfx.py, music.py, instruments.py, dsp.py, mix.py; for a
   short clip one self-contained `templates/starter/audio/short_audio.py` + `dsp.py` is enough), into
   `projects/<name>-short/audio/`.
   - Event table -> synthesized SFX plus an original score ducked under the voice. All sound is our own synthesis.
   - Output: `mix.wav` (48 kHz, exact video length), `stem_voice/music/sfx.wav`, `stem_bed.wav` (music + SFX, no
     voice) and `cues.md`.
   - Mix targets while the narrator speaks (`python scripts/mix_check.py <audioDir>` must pass; it reads
     `../voice/words.json`):
     - Music: median at least 14 LU under the voice, worst moments (p5) at least 8 LU under. Duck -6 dB under speech.
     - SFX: worst moments at least 10 LU under the voice. Big hits go in gaps between lines, never louder than the voice.
     - Music swells between lines stay at least 4 LU under the voice.
     - Master -15 LUFS, true peak at most -1.2 dBTP. (A mix at 10.5 median / 2.6 p5 was too hot; 15.2 / 9.7 passed.)
     - Section targets that worked (LU under the voice): lively -13, quiet or grave -19, coda -12.5. Event levels:
       under speech -6 to -10, hits in gaps up to +1.
     - The no-voice bed goes through the limiter, never a gain trim, or a swapped voice sits wrongly against it.
   - Lock the picture's timing before the sound is made. Any later timing change means re-running the sound.
9. **Look checks.** Stills of every shot before any full render, several rounds:
   `REMOTION_TMP=D:/remotion-tmp PIXEL_ENTRY=src/sandboxes/<name>/index.tsx node scripts/pixel-stills.mjs out/<name>/x_ 100,400 0.5 <CompId>`.
   - Side-by-sides against reference frames: `python scripts/sbs_sheet.py out.jpg --ours ... --ref ...`.
   - Send them to an Opus max verifier: 1-3 images, a ≤200-word verdict. Fix, repeat.
   - Go through the DON'T REPEAT checklist below.
10. **Final render**: from D:/remotion-shorts, `bash scripts/render_short.sh <name> <CompId> src/sandboxes/<name>/index.tsx [audioDir] [shots.json]`.
    It archives the previous render to `versions/`, renders 1080x1920 (h264 crf 16, `--concurrency=1
    --timeout=180000` for 8 GB RAM), muxes both audio versions with `-map 0:v:0 -map 1:a:0` (Remotion writes a
    silent track), copies the voice, writes the 1 fps `overview.jpg` and runs `short_qa.py` (black, white, frozen and
    pop frames, loudness, contact sheets; `shots.json` = `{"shots":[{"id":1,"a":0,"b":130}], "flash":[a,b], "xfade":[[a,b]]}`
    marks planned flashes and crossfades). A failed render stops the chain.
    - Fix anything QA or the overview shows, then run a deep Opus audit.
11. **Deliver.** Always hand over these separately, in `out/<name>/`, then write NOTES.md and add new lessons here:
    - `<name>_no_voice.mp4`: picture + music + SFX, no narration.
    - `<name>_voice.wav`: narration alone, full length from 0:00, at mix level, 48 kHz.
    - `<name>_full.mp4`: everything together, for reviewing.
    - To replace the voice: `python scripts/swap_voice.py <name>_no_voice.mp4 <name>_voice.wav new.wav out.mp4`.
      A new take must keep the same timing, because picture and ducking follow words.json.

## Sky, weather and particles (`templates/pixel/weather.ts`, test: `WeatherTest.tsx`)
The sky is part of every shot that shows it. Pick the weather per scene in SCRIPT.md (a "Sky" note per line or set),
from the record first (what that day was really like: the Tunguska morning was clear and sunny), then from the mood.
- Presets (`SKIES`): `clear` (only high wisps: for a record-clear day), `fair` (the default: 2-4 cumulus in view),
  `partly` (4-8), `broken` (most of the sky, with gaps), `overcast` (a grey deck, flat light, no hard shadows), `storm`
  (dark deck, cumulonimbus, lightning), `night` (stars), `nightCloudy`. `weatherLight(L, preset)` adjusts a short's
  light preset (sky colours, contrast, fog) per shot; `hardShadows(preset)` = false under a deck (switch the sun's
  castShadow off). `Weather.update()` returns `flash` (0..1) for lightning: add it to the light gain and the sky.
- "Just right" (from the WeatherTest sheet, vertical frame, eye level, ~1/3 sky): clouds cover ~10-20 % of the visible
  sky (fair), ~25-40 % (partly), ~50-70 % (broken). Clouds never sit behind a face or cross the subject's head; keep
  the subject's part of the sky clean and put the weight in the other half of the frame.
- Clouds are our own pixel sprites (cumulus, stratus, cirrus, cumulonimbus) from the `cloud` / `storm` ramps, lit from
  the sun's side and hazed toward the horizon colour. A vertical frame sees ~7 % of the sky circle, so a preset's
  counts are ~14x the clouds in view. Big clouds need more texture pixels (a 1.5 km cumulonimbus at 96 px turned into
  blocks: keep ~5-8 m per texel); no painted rain shafts (they read as a barcode).
- Iso shots never see the sky: there the weather shows as drifting cloud SHADOWS on the ground (`TONE.uCloud*`, set by
  `Weather.update`; world materials and sprites both take them) and as particles around the look target.
- Particles (`Particles.update(f, cam, kind, { center })`): rain, drizzle, snow, dust (sunlit motes), fireflies,
  embers, ash, leaves, needles, pollen. ONLY when the story or the record calls for them (rain on the day it rained,
  ash after a fire, dust in a sunbeam in a quiet interior), never as decoration on every shot. One particle pixel =
  PX_M; they stay >= 4 m (rain streaks >= 7 m) from the lens. Eye level: `center: P.ahead(cam, 12)`; iso: the target.
  **The default box is small (rain 18 x 12 x 30 m): on a wide shot, a crane up or a pull-back its edges show as a
  rectangle of rain with dry air around it** (user review, "Nobody" v1 ending). For weather that is everywhere, pass
  `box` sized to the view (e.g. 90 x 24 x 90 m for a crane-up, 110 x 26 x 110 m for an iso pull-back to a 38 m frame),
  centred between the lens and the subject, and scale `density` by box volume / default volume (x ~0.45-0.8: far rain
  piles up). The instance buffer grows to fit (an integer hash keeps big counts random). Check the
  widest frame of the shot on a still. (Rows of white dots on a storm sea are the water's foam sparkle, not rain.)
- The sky dome moves with the camera in update() (not onBeforeRender): see the DON'T REPEAT list.

## Ground dressing (`templates/pixel/scatter.ts`)
A ground texture alone reads bare, worst in iso shots and low eye-level shots (review: Tunguska 0:00-0:04). Dress every
set with small voxel props in our palette, instanced:
`new Scatter(root, vmat).fill({ center, radius }, "taiga", { seed, keepOut, lenses, where })`.
- Biomes (`BIOMES`): `taiga` (moss tufts, berry shrubs, ferns, mossy rocks, twigs, mushrooms, small flowers), `bog`
  (reeds, sedge, cotton grass), `meadow` (grass, flower patches, rocks, shrubs), `dry` (dry grass, pebbles, rocks,
  shrubs), `desert`, `snow` (rocks, dead grass, sticks), `town` (pebbles, weeds at walls). Add a biome per new place.
- Amounts: density 1 = right for iso; 0.6-1 for eye level. Clustered, never uniform (patches of flowers, groups of
  rocks). Big items (rocks, shrubs, ferns) stay 7 m from every lens (`lenses`), small ones 3 m. Keep out of paths,
  floors, water, prop footprints and a character's feet (`keepOut`, `where`).
- Builders for one-off props: `rock`, `pebbles`, `tuft`, `flowers`, `fern`, `mushrooms`, `twig`, `stump`, `shrub`, `reeds`.

## New assets: research, then build in our style (house rule, 2026-11-11)
When a short needs things no kit has (Onoda: jungle plants, a 1940s Japanese soldier, a 1970s backpacker, a small
plane, leaflets), research them and build our own voxel / sprite versions. The existing kits are the style reference.
1. **Inventory.** From the SCRIPT.md picture column list every needed asset. Check, in order: the kits in
   `templates/pixel/` (desert, japan, outback, strasbourg, siberia, interior, tropics, swabia, flanders, kamakura, aegean, edo, abbottabad, school, scatter, weather), the converted library
   (`public/pixel/vox/index.json`, 309 models), the sprite Look options (`sprite.ts`). Reuse or extend first.
2. **Research the real thing** (WebSearch; photos, museum pages, specs; the time and place of the story) and write
   `projects/<name>-short/ASSETS.md`: per asset its true size, materials and colours (mapped to our ramps), and the
   2-3 TELLS that make it read at 5-20 screen px (a palm = arched fronds from one crown + a curved ringed trunk; a field
   cap = neck flaps). Sources at the end. Research what is real; never copy a game's or a model maker's asset.
3. **Build** a kit `templates/pixel/<place>.ts` with the house conventions: builders return a `VoxelGrid`, front +z,
   VOX 0.09 m, true size against a 1.7 m sprite (`scale 2` only for big plants and buildings, as in siberia.ts),
   colours ONLY from `palette.ts` ramps (add a 5-step hue-shifted ramp when a material is missing), per-cluster colour
   noise (3+ voxels), no single-voxel detail that must read from far away. People and animals are sprites: new Look
   options in `sprite.ts` (hats, packs, slung rifles...) or a `<animal>sprite.ts` in the 32x48 cell.
4. **Match the style by comparison, not by eye alone.** Render a kit sheet: the new pieces on the short's ground in
   its light, next to 2-3 APPROVED pieces of the same kind from older kits (a conifer next to a palm, a gumTree next
   to a jungle tree) and a villager for scale, at an iso view and at the real shot distance. Check: same voxel size,
   baked AO, value and saturation within the approved ramps, silhouette reads at shot size, true scale. Fix and
   repeat; an Opus verifier signs it off.
5. **Keep it.** The new kit goes into the repo (`templates/pixel/`), the README table and this file (the short's
   section), so the next short starts with it.

## Proof of concept: PixelTest
`templates/pixel/PixelTest.tsx`: 150 f, 1080x1920. A street of pixel-tiled houses, billboard trees and bushes,
five of our characters (walking toward the lens, crossing, talking, a kid who cheers), sun shadows, fog, a camera
glide from a high establishing view down to a medium two-shot with growing tilt-shift blur. It needs only the
engine's `shade/lights/lensblur/grade/cardshade` files, not story/world/cast.
- Run: copy `templates/pixel/*` to `D:/remotion-shorts/src/videos/pixeltest/`, entry
  `src/sandboxes/pixeltest/index.tsx` (see `templates/sandbox_index_example.tsx`), then from D:/remotion-shorts:
  `REMOTION_TMP=D:/remotion-tmp PIXEL_ENTRY=src/sandboxes/pixeltest/index.tsx node scripts/pixel-stills.mjs out/pixeltest/a_ 0,75,149 0.5`
  Retro variant: append `PixelTest '{"pixel":{"cell":4,"quant":true}}'`.
- First result (2026-11-07, `references/ours/`): sprites crisp, shadows and tilt-shift read well. Open: grass ramp
  too saturated / neon; far cobbles moire; sky plain (no clouds); no world outline at all may be too clean.
- Sprite sheet without Remotion (from D:/remotion-shorts):
  `npx esbuild <skill>/templates/scripts/sprite_sheet.ts --bundle --platform=node --outfile=<tmp>/sheet.cjs && node <tmp>/sheet.cjs <tmp>/sheet.rgba && python <skill>/templates/scripts/sprite_sheet.py <tmp>/sheet.rgba <tmp>/sheet.png 4`

## Voxel world (desert town style, reference 1)
The first style reference (references/STYLE_BIBLE.md, "Voxel Desert Town"; the original pack is bundled in
`assets/voxel-desert-town/`, CC BY-ND 4.0, credit Max Parata) is VOXEL art. The world is built from cubes
and the characters stay pixel sprites, so the frame stays "2D characters in a 3D world".
- `voxel.ts`: `VoxelGrid(w, h, d)` with `set/box/paint/lamp`; `geometry()` emits exposed faces only, flat normals,
  per-corner AO (0.5/0.68/0.84/1) and ±3.5 % per-voxel tone jitter baked into vertex colours; `lampMesh()` = HDR
  cubes for bloom. Material: `twoTone(new MeshLambertMaterial({ vertexColors: true }))`. VOX = 0.09 m.
- `desert.ts`: our own builders, front faces +z (rotate ±90° to face a street along z). `house(seed, opts)` (doors with
  frames/stripes/step/lamp, windows with grilles, beams, loggia with fringe, awning, cupola, stones), `tower()`,
  `stall()` (roof at 2.25 m: a stall roof at sprite height hides heads from above), `lampPost()`, `pot()`, `crate()`.
- `DesertTest.tsx` (180 f): our desert market street, seven townsfolk, high long-lens descent into a two-shot at a stall.
  Stills: `PIXEL_ENTRY=src/sandboxes/deserttest/index.tsx node scripts/pixel-stills.mjs out/pixeltest/d_ 0,100,179 0.5 DesertTest`.
- First result (2026-11-07, `references/ours/ours_desert_*`): reads as a voxel desert diorama; AO, shadows, lamps
  and tilt-shift work. Open: the hood/head-wrap sprite reads as a white box frame (needs a draped shape); sky never
  shows from high views (add distant dunes / palms); fringes small at wide sizes; a cast shadow edge crosses sprites
  diagonally (hard step per screen pixel, not per sprite pixel).
- Gotchas: wall patches at 5-voxel cells with 16 % dark looked like a checkerboard: keep dark blotches ≤ 6 %. Keep
  characters out of prop footprints (a trader placed at the stall centre stood inside the counter): stand them behind
  the counter (trader) or in front (customer). Camera along the street, not across the roofs.

## LOCKED LOOK (style decision, 2026-11-07)
The DesertTest look is the locked house style: **voxel world (desert.ts style, baked AO, warm adobe/dark
wood/cloth palette) + 2D pixel-sprite characters + warm sun shadows + tilt-shift + lamp bloom.** New assets must be
brought INTO this look (voxels, our palette). Never place flat 2D tiles or foreign 3D models in a shot as they are.

## DON'T REPEAT: checklist before every final render (mistakes made so far, 2026-11-08)
Run through this on the 1 fps overview of the render (`ffmpeg -i video.mp4 -vf "fps=1,scale=180:320,tile=12x6:padding=4" -frames:v 1 overview.jpg`)
and on a half-res still of every shot. Most of these were found in review, not by short_qa.py.

**Sets and set dressing**
- [ ] **No plain sets.** A town is never one flat ground plane with rows of identical houses (review, Yamaguchi 0:04: "too
      plain, the yellowish ground"). Layer the ground: base earth + streets (gravel) + cross streets + garden plots
      (dark green) + water with an embankment; use 8+ building variants (wall type, roof colour, storeys, shop
      fronts); add trees, fences, lanterns. Judge the establishing shot: it must look lived-in.
- [ ] **Period and place.** Every building and prop belongs to the time and place. A single building in another style
      reads as an error (review: the lone concrete office block among 1945 wooden houses "looks modern"). If the story
      needs it, give it company (other masonry, a yard) or pick a period form (`warehouse()` in japan.ts).
- [ ] **Plausible placement of events.** Big events happen where they really happened and where they physically can:
      the Nagasaki cloud was placed in the bay to fit an iso frame (review: "is the mushroom cloud supposed to be in
      the water?"); the bomb burst over land (Urakami valley). Move the CAMERA to get the event in frame, never the
      event to an implausible spot. Re-check history for where it happened.
- [ ] **True scale.** Build props at real size against the 0.09 m grid and a 1.7 m sprite (paper cranes were 1 m).
- [ ] **Textures read as the real thing at the shot's scale.** Stripes of water across green read as glitched
      graphics, not rice paddies (review, Yamaguchi 0:26). Draw the real structure: paddy PLOTS (earth banks around
      each plot, rice rows, some plots flooded), set the tile repeat so one plot is a believable size (~6 m).
- [ ] **Ground planes never cover another surface.** Layer surfaces with small y offsets (0.01-0.02 m). Twice a big
      plane hid water: the town dirt covered the Hiroshima river, the railway paddies covered Nagasaki's bay.

**Assets**
- [ ] **Every story object exists and is researched.** ASSETS.md lists each new asset with size, colours, tells and
      sources; the kit sheet next to approved pieces was signed off before the shot stills.

**Sky and ground**
- [ ] **No empty sky, no crowded sky.** Every eye-level shot with sky has a weather preset chosen for a reason (record
      or mood); amounts as in "Sky, weather and particles"; nothing in the sky crosses the subject's head.
- [ ] **No bare ground.** Every set is dressed (`scatter.ts`), clustered, clear of lenses, paths and feet; check the
      iso shots and the low shots first.
- [ ] **Particles only with a reason**, written next to the shot in SCRIPT.md.

**Colour**
- [ ] **No neon greens.** Large ground areas use ramp steps 1-2 only; the brightest steps (grass[3], water[3+]) are for
      small highlights. Neon grass happened twice (PixelTest street, the railway paddies at Yamaguchi 0:26; the darker
      Nagasaki grass was approved at 0:41: grass[1-2]). Compare every big surface against an approved shot.

**Rendering stability**
- [ ] **No depth flicker (z-fighting).** Far cameras (iso at 150-330 m) with a 0.1 m near plane lose depth precision:
      layered ground planes 1-2 cm apart flickered (review: Yamaguchi 0:04-0:11 "flickering", 0:38-0:41 "the shader is
      not consistent"). Set `cam.near` per shot (iso: ~0.55 x the camera distance; tiny close-ups: 0.02) and keep
      stacked planes >= 2-5 cm apart. Watch every iso shot in motion, not only as a still.
      Also at eye level: two voxel pieces whose TOP faces share a height and overlap fight even 5 m from the lens
      (Ronin 0:15-0:18: six 1.8 m tatami placed 1 m apart, the mat row shimmered). Butt-join repeated flat pieces
      (spacing = their length) or step them 1 voxel apart. QA tell: an amplified frame diff (x8) where one surface
      lights up as blotches while the rest shows only thin creep edges.
      Same trap where a deck meets a bank or a floor meets a sill (Ronin 0:22: a bridge deck and the moat banks both
      topped at 0.07 m): add up each piece's top (y + voxels x VOX) and keep it >= 2 cm off its neighbour's.
      Sweep the whole render once per review: per shot, mark pixels where |f[a] - 2 f[b] + f[c]| > 30 in > 15 % of
      frames and overlay them red on a mid frame. Z-fighting stays put in one patch; snow, sprites and camera
      edges move on.
- [ ] **No shimmer from per-voxel noise at a distance.** Random per-voxel colours (the mushroom cloud) shimmer when
      the object is far away, moves or grows: put colour noise in clusters of 3+ voxels. Thin 1-voxel details (rails,
      window bars) crawl at iso distances: keep iso drifts slow there.
- [ ] **Animate growth by moving, not stretching.** Scaling a voxel object a little every frame (the clouds "growing")
      re-samples its edges every frame and shimmers (it was the last 1.6 % of Nagasaki's flicker; everything else read
      0.000 %). Let it RISE at constant size from behind terrain (iso: start it inside/behind the hills, not lowered
      onto the town, which in an iso view also moves it toward the lens). Steps (3-4 discrete sizes) are the alternative.
- [ ] **Measure flicker, don't guess it**: % of pixels jumping > 40 levels between frames over the shot (v3 -> v4
      Hiroshima iso 1.76 % -> 0.21 %), plus a heat map of where they jump (it found the cloud and the rails).
- [ ] **The sky dome must move with the camera in the SAME frame.** The scenes copy the camera position into the
      sky in `onBeforeRender`, which is one frame late. On a cut between sets farther apart than the sky radius
      (1400 m) the lens sits outside the sky for one frame and the sky renders black (Tunguska: jetty x 2800 ->
      taiga x 700, frame 1529; stills never show it, only a sequential render does). Fix: in `update()`, after
      placing the camera, `sky.position.copy(cam.position); sky.updateMatrixWorld()` (Tunguska.tsx). Or keep sets
      within ~1000 m of each other.
- [ ] **Instanced fields ignore cameras.** Hundreds of trunks/trees placed by a grid will lie across some lens. Keep
      a list of lens points and skip every instance whose footprint (the whole SEGMENT for a fallen trunk) passes
      within ~2.5 m of one (Tunguska `LENS`). Root plates and poles at the lens became huge blurred blobs.

**Cameras and characters**
- [ ] **A vertical frame is narrow**: at fov 44 it is only about +-13 deg wide. A subject 25 deg off the look line is
      out of frame (Emu War hook: gunner and emus missed twice). Aim the look point so the subject sits within ~6 deg
      of the centre line; spread crowds along the view direction, not across it.
- [ ] **Two-shots: distance from the frame width.** Half-width = d * tan(vfov/2) * 9/16 (~0.2 d at fov 40); people at
      +-0.8 m need d >= ~7 m (Onoda: four two-shots cut at the edges at 5 m).
- [ ] **Walking paths through instanced forests are cleared.** Characters walked straight through a jungle trunk
      (review, Onoda 0:16): keep the forest (and big scatter) out of every walk path, not only away from the lenses.
- [ ] **Speech needs a visible source and a target.** A man with a raised arm 13 m away did not read as "calling
      through a loudspeaker" (review, Onoda 0:29): put the speaker at a readable size (~10 m), give him the object
      (megaphone at the mouth), aim him at who he is calling, and keep props from poking out behind heads.
- [ ] **Iso: nothing tall between the camera and the target** (jungle trees hid the subject at the bottom of the frame).
- [ ] Every character fully in frame (check the frame edges: heads were cut, a figure hid behind a lamp); nothing
      walks into the lens (a colleague did); the subject is not hidden by a foreground prop (a chair in front of the
      boss); the important background element is not blocked (new houses hid the Hiroshima cloud: aim down the
      street).
- [ ] **Camera moves end on the subject.** A reveal tilt goes from just below the subject up until the subject is
      centred, then follows it; it never overshoots or tilts into empty sky (review, Yamaguchi 0:14 bomber pan). Aim the
      look target AT the subject (`lerp(start, subjectPos, ease(...))`). Nobody stands in front of the lens at the
      start of a shot (his back filled the bomber shot).
- [ ] **Actions read physically, in the right order and visibly.** "Throws him down" was a figure already lying that
      then rotated up, so it read as being lifted (review, 0:20). Show the cause-effect order: standing -> falling
      (accelerating) -> still on the ground. Time it AFTER any flash/white-out clears (a fall under a 16-frame white
      fade is invisible).
- [ ] **Every insert / b-roll carries story meaning.** An empty chair said nothing (review, 1:04). Use a callback
      object the story set up (his hanko, the stamp he went back for, with his glasses on his desk), a document, a
      place. Ask: why THIS object on THIS line?
- [ ] **Moving a prop for one shot? Re-check every shot that sees that set.** Moving the lamp to clear the hanko
      insert put it in front of the old man's face in two other shots (v6). Render a still of every shot in the set.
- [ ] Sprites yawed AFTER the camera is placed (else culled / invisible); a lying figure keeps its roll.
- [ ] Iso shots: fog pushed beyond the iso distance; horizon objects (clouds, sun) cannot appear: bring a nearer copy
      into the ground frame; frame wide enough to show the layout (an iso shot that shows only water is wasted).
- [ ] No static holds over ~1.5 s (every shot creeps); no mirror-flip "head shakes" (they read as jitter).
- [ ] **Moves fit the beat and stay within the budget** ("Camera moves"): mostly calm, compound moves where the story
      turns, at most 2-3 accents and one dolly zoom, never two big moves in a row, none on grave beats, nothing fast
      across a sentence. Watch the 1 fps overview AND the full-speed render for "too much".
- [ ] **Not the same move every shot.** Neighbouring shots differ in move type or direction (all creeps = samey,
      all arcs = seasick).
- [ ] **Sprite scale over the whole move** (`sprPx` at u = 0, 0.5, 1): pushes and crash zooms stay <= ~25.
- [ ] **Characters seen by an orbiting / arcing lens have a heading** and use `facingFor`, never a fixed "front".
- [ ] **No sliding feet**: walk frames from `travelPose` (distance), not from the clock; starts and stops eased.
- [ ] **No pops**: arms through "mid", turns through "three", crouch before jumps, settle after landings and stops.
- [ ] **Key poses held long enough to read** (>= 6 frames; the pose the line is about 0.5-1 s).
- [ ] **Nobody pops in.** Walkers enter from off-frame or from behind something (a gate passage, a corner); repeated
      gestures (waves) cycle at <= 2 Hz on small sprites.
- [ ] **Featured actors drawn before crowds**; pools large enough (a full pool drops sprites silently).
- [ ] **No teleports between staged states** (carry -> load -> push): positions continue across the hand-off; every
      unplanned QA pop gets a frame sheet and a cause.
- [ ] **Violence without gore or blood** (house rule "Violence"): combat and light violence read through staging and
      reactions; no wounds, no blood from combat or violence anywhere (sprites, props, ground, effects, particles).
      Any red near a fight is checked: it must not read as blood.
- [ ] **On slopes, the lens is not below the subject's ground** (the hill hides the subject).
- [ ] Never an all-isometric short (dead space); eye-level for people and feelings, iso for space and process.
- [ ] **Long thin things pointing AT a low lens vanish** (seen end-on). To show "everything points at you", raise the
      lens (~2.5 m) and look down along them so they read as converging lines (Tunguska hook).
- [ ] **Check every directional motion against the words.** "Every tree pointing away from one spot" rendered with
      the forest falling TOWARD the centre (a rotation sign error); the radial starburst read either way in three
      stills rounds and was caught only in review. For any "away / toward / up / out" line, render a still where the
      direction is unambiguous (mid-motion, the reference point in frame) and compare it to the line.
- [ ] **Directions on a rotated building rotate too.** The izba was placed at 180 deg, so "out of the window" is -z:
      the glass first flew into the house.
- [ ] **Props on a table are at true size** (a 0.8 m "rock" hid both scientists behind it).
- [ ] **Beards (and every face detail) follow the facing.** Until 2026-11-24 `drawChar` drew the beard mirrored round
      the head centre in every view, so side / three-quarter heads wore a front-facing beard (user review, Icarus). Fixed
      in sprite.ts (beard along the jaw in profile, centred on the mouth in three-quarter). Check every new face part on
      a sheet with front / three / side / mirrored views before the stills.
- [ ] **Anything that spins pivots on its own centre, and sits where it belongs** (second time, user review: the 1988
      propeller "spinning incorrectly"). `VoxelGrid.object()` puts the origin at the BASE centre: drop the mesh child by
      the hub height before rotating. Positions inside a grid are relative to its CENTRE: z = (index - d / 2) * VOX
      (the prop sat 4.6 m ahead of the nose from using index * VOX).
- [ ] **Terrain patches at two voxel sizes meet on shared cell edges.** A fine patch edge at -22 vs coarse cells at
      -84 + 0.36 k left an 8 cm crack: a thin line from the clifftop into the sea in an iso shot (user review, Icarus 0:04).
      Put patch edges at coarse-cell multiples.

**Versions (always)**
- [ ] Before every re-render, archive the current render in `out/<name>/versions/vN_<label>/` (full video + 1 fps
      overview) and log what changed in `versions/README.md`, so every round can be compared. (The first two
      Yamaguchi renders were overwritten; only their overviews survived.)
- [ ] After a review, list every point with its cause and fix in NOTES.md and add the lesson here.

**Voice and sound**
- [ ] Spell out years and numbers in plan.json ("nineteen forty-five"): Chatterbox dropped "1945" in every take.
- [ ] Pace by feeling (step 3 table), ~2.6 words/s overall; Chatterbox reads ~2.5 w/s at tempo 1.0. Long? Cut words,
      don't speed up. Keep within 55-72 s (~145-185 words).
- [ ] mix_check must pass; if the voice starts late, check with a shifted words.json (salty / yamaguchi `mixcheck/`).

**Code hygiene (bugs that cost renders)**
- [ ] When patching code from a script, never put a `//` comment in the MIDDLE of a line: it swallowed the rest of
      the line twice (`R.add(...)` and `clouds.push(...)` vanished, the render crashed). Comments go at the end of a
      line or on their own line; after patching, grep that every add/push is still there.
- [ ] A new function parameter must not share a name with a local (the `ao` parameter was shadowed by the per-face
      `ao` array: every vertex colour went NaN, the scene rendered black).
- [ ] `scene.fog` may be null on the first update: create it where it is first set.

## Cozy interior look (style study 2, 2026-11-08)
Style study 2 is the "Interior Voxel Pack" look: a warm, dense cutaway room (STYLE_BIBLE.md, Reference 2: study
only, paid asset, not bundled). Our own version:
- `interior.ts`: `room()` (cutaway shell: plank floor, cream wallpaper with sparse cross-stitch diamonds, raised
  skirting + crown), `rug()` (diamond-motif textile), `loftBed()` (patterned deck = hero surface), `ladder()`,
  `bookshelf()`, `cubbies()`, `wallShelf()`, `drawers()`, `sofa()`, `roundTable()`, `lamp()` (glowing core),
  `windowFrame()`, `picture()`, `plant()`, and `cozyRoom()` (the demo arrangement). Front faces +z; `VoxelGrid.rotated()`
  turns a piece to face +x for the left wall. Stamp everything into the room grid so AO runs between furniture,
  floor and walls (one mesh).
- New palette ramps: `mahog`, `plush`, `pine`, `mustard`, `cream`.
- Light: `interiorLight()` in `InteriorTest.tsx` (warm key, grey-brown shade (0.36, 0.31, 0.30) instead of violet,
  `uLambert` 0.5, `uSideK` 0.74), `AO_INTERIOR` passed to `grid.object(mat, seed, jitter, AO_INTERIOR)`, dark backdrop
  #3a302c, bloom 0.9, tilt-shift focused on the room centre.
- Test: `InteriorTest.tsx`, sandbox `src/sandboxes/interiortest`, comp `InteriorTest` (1080 x 1080, 1 frame).
  Render: `references/ours/ours_interior_cozy.jpg`; side by side with the reference: `ours_interior_vs_ref.jpg`.
- Still short of the reference: fewer props (desk, chair, monitor, clutter boxes), and its softer path-traced bounce
  light. Add props as builders; do not copy theirs.
- Bug that cost a render: a new `geometry()` parameter named `ao` was shadowed by the local per-face `ao` array, so
  every vertex colour came out NaN (the scene went black except shadows). Parameter is now `aoK`.

## Camera: eye-level vs isometric (style decision, 2026-11-08)
Both views are in the kit (`templates/pixel/cams.ts`: `eyeView()`, `isoView()`); **Claude picks per shot**, so a short
switches between them where the beat calls for it. Not everything isometric: an all-iso cut leaves
dead space and loses the emotion; an all-eye-level cut hides the layout. Default to eye-level; use iso as a tool.
- **Isometric** (fixed diagonal ~35 deg down, fov ~14, near-orthographic) when the beat is about SPACE or a SYSTEM:
  showing where things are (establishing a town, a route, a coastline), a process travelling across the map (rain on
  the mountain -> river -> sea), many things at once (crowds, traffic, a market), before/after or time passing on the
  same ground, a cutaway interior reveal, a pull-back summary at the end.
- **Eye-level / low 3/4** (fov 40-50, lens 0.6-1.8 m up) when the beat is about a CHARACTER or a FEELING: the hook
  (first 2 s needs a big readable subject), faces, reactions, dialogue, the payoff line, awe and scale (looking up at
  a mountain, a wave), anything where the sky, sun or weather carries the mood.
- Rules for switching:
  - Cut between the two on a word (never glide: fov 14 vs 46 makes a glide look like a zoom accident).
  - Keep screen direction across the cut (same side of the action: land-side iso -> land-side eye-level).
  - About a third iso at most in a short. Never two iso shots in a row unless the second moves to new ground.
  - Iso shots still move: a slow drift or a gentle frameH change (salty: 8.5 -> 7.9 m). Hold <= ~3 s.
  - Characters in iso: frameH <= ~10 m so sprites keep >= ~8 screen px per sprite px.
  - Iso needs: fog pushed far (start beyond the camera distance), the shadow camera centred on the iso target.
    Billboard mist and puffs read as round blobs from above: make them smaller and fainter in iso shots.
    Sky and sun are not in frame, so put mood into ground colour and light.
- An iso shot earns its place only if it shows the LAYOUT: frame wide enough (salty river: 13 m, not 7.5 m, so the
  route, the mouth and the sea read). A tight iso of one thing is just a worse eye-level shot.
- Salty as an example of the mix: S1 hook = eye-level (the kid and the waves), S2 rain on the mountain = eye-level
  (awe) or iso (process), S3 river carrying salt = iso (the whole route reads at once), S4 sun takes the water back,
  salt stays = eye-level (sky, sun, mist and the kid's reaction). Rendered as `SaltyMix`
  (`out/salty/salty_mix_full.mp4`; `salty_compare_3way.mp4` = eye-level | mix | iso).

## Camera moves (house rule since 2026-11-12): motivated, varied, never too much
The earlier shorts used one move: a gentle creep or glide on every shot. That is calm but samey. Now each shot gets
the move its beat calls for, from the library in `templates/pixel/cams.ts`. Every function returns a `View`
(`{ pos, look, fov, focus, roll? }`) for a local progress `u` (`prog(f, a, b)`) or a time, so a shot's camera stays
one expression of the frame. Put it on the camera with `applyView(cam, v)` (it handles the roll) instead of the old
`cam.position.copy(...); cam.lookAt(...)`.

**Restraint first (the user's rule).** Movement must fit the scene and the context, and never become so much that it
overwhelms the viewer. The camera serves the story and the voice; if a move draws attention to itself, it is wrong.
- **Calm is the default.** A gentle creep, push or slow arc is right for most shots. A bigger move needs a reason in
  the story (a reveal, a turn, a shock, a change of scale) and is written next to the shot in SCRIPT.md.
- **Budget per ~70 s short (~18 shots):** about half the shots calm (creep, push-in, slow truck or pedestal); about a
  third with one compound move (arc, crane reveal, multi-point path, tracking); at most 2-3 accents (whip transition,
  crash zoom, dutch, handheld, impact shake); at most ONE dolly zoom, and only on the story's biggest realisation.
  Never two big moves back to back: a big move is followed by a calm shot.
- **One idea per move.** Inside one shot chain at most 2-3 segments (`chain`), and only if each one does something
  (push in -> arc to reveal -> settle).
- **Speed limits.** Eye-level: pans and arcs <= ~30 deg/s, travel <= ~1.5 m/s at 6 m from the subject. Iso: drift,
  slow orbit <= ~12 deg/s, gentle frameH change; no whips, no handheld, no dutch (thin voxels crawl, the diorama
  shakes). Whips and crash zooms last 4-8 frames and nothing else moves fast around them.
- **Grave beats stay still and slow.** Death, war, grief: slow push-ins, slow pull-backs, long gentle arcs. No crash
  zooms, whips, handheld or dutch angles. Comedy can take the accents (a crash zoom on the punchline, a whip to the
  reaction), still within the budget.
- **The voice wins.** Fast moves go in the gaps between lines or land ON a key word, never across a sentence the
  viewer must follow. Captions sit on top later: no move may make the frame hard to read for long.

**The menu** (what the move says -> function -> how):
| Move | Says | `cams.ts` | Notes |
|---|---|---|---|
| Creep / push-in | "listen", "this matters", a realisation | `creep`, `push` | 3-8 % (creep) to 1-3 m (push) over the shot, `EASE.out` to land on the face |
| Pull-back | loneliness, scale, the aftermath, the ending | `push` with negative m, `dolly(-m)`, `crane` | slow (2-4 s); end wide on the layout |
| Truck (slide) | walking alongside, a row of things, parallax | `truck` | foreground layers make it sing: put a prop near the lens |
| Pedestal / crane | reveal (rise over a wall / crowd), arrival, awe | `crane(v, u, rise, tilt)` | rise with the aim fixed = the frame tips down onto the scene |
| Pan / tilt | look from A to B (cause -> effect) | `pan`, `turned` | end ON the subject (tilt-reveal rule in DON'T REPEAT) |
| Arc / orbit | energy on a still subject, a decision, two sides of a confrontation, "it's real 3D" | `orbit` | 20-90 deg over 2-4 s; spiral with `r1`, rising arc with `h1`; give standing characters a heading |
| Multi-point path | a journey through the set: past a foreground prop, round a corner, up over a roof | `path` | 3-5 points; check every point for props near the lens |
| Tracking / follow | travelling with a character (a chase, a march, a walk home) | `follow` | lag 0.2-0.4 s (an operator reacting), lead 0.3 s |
| Dolly zoom (vertigo) | the floor drops: realisation, dread, disbelief | `dollyZoom` | d1 < d0 = background falls away; d1 > d0 = background looms. fov 18-75, 1-2.5 s, once per short at most |
| Crash zoom | punchline, shock, "wait, what?" | `crashZoom` | 1.5-3x in 4-8 f, then HOLD (the stop is the joke) + a sting |
| Whip pan | "meanwhile", a fast link between two places or two people | `whip` + `whipBlur` | out of shot A (last 4-6 f, `EASE.in`), cut at full speed, into shot B (first 4-6 f, `EASE.out`), same direction; boost lens blur `cInf += 30 * whipBlur(u)`; a whoosh in the mix |
| Rack focus | move attention without moving: object -> face | `rack` on `focus` | cInf >= 10 so it reads |
| Dutch angle | unease, madness, chaos | `dutch` | 4-10 deg; hold it for the whole beat, don't wobble it |
| Handheld | panic, a chase, documentary closeness | `handheld` | amp 0.01-0.03 m; the calm shots around it stay smooth |
| Impact shake | a blast, a slam, a fall | `shake` | 0.3-0.5 s, decays; replaces the old flip kick |

**Pixel-specific checks for every move:**
- Sprite scale over the WHOLE move (`sprPx(view, subject)` stays ~5-20). A push or crash zoom can blow a sprite up
  past ~25 (a blown-up icon) mid-move; a pull-back can shrink it to mush.
- Billboards turn with an orbiting lens: give every visible character a heading and pick its drawing with
  `facingFor` every frame, so the figure turns front -> three -> side as the lens goes round. A figure locked to
  "front" during an arc reads as cardboard.
- Moving lenses meet props: render stills at u = 0, 0.5 and 1 of every compound move (props near the lens,
  frame edges, nothing walks into the lens mid-move).
- Fast moves shimmer on thin voxels and far ground: measure flicker on the whip / crash-zoom frames like any shot.
- The tilt-shift focus follows the subject during the move (`focus` comes with the View; set `fx.lens.focus` from
  it every frame).
- Glides between eye-level and iso remain forbidden (cut on a word). An iso shot may orbit slowly (<= ~25 deg in
  total): a turning diorama reads beautifully.

## Character motion (house rule since 2026-11-12): fluid, readable, simple drawings
The characters keep their simple 32 x 48 design. What makes them read is how they move. The rules come from classic
animation principles applied to small sprites: anticipation, squash and stretch in 1-px steps, smears for fast
actions, readable key poses, low frame counts held well. `templates/pixel/motion.ts` does the timing and `sprite.ts`
has the in-between drawings. Proof sheet: `templates/scripts/sprite_sheet.ts` with the `motion` argument (every
new pose for every stock look; `references/ours/ours_motion_sheet.png`: 8-frame walk, run, front walk, front /
three / side / three mirrored, crouch -1..3, arm mid, sit, breath, nod, gaze).

**Restraint here too.** Fluid does not mean busy. A figure that never stops fidgeting is as tiring as a frozen one.
Background extras get the simple version (walk + blink); featured characters get the full set, and only for what the
line is about. One clear action at a time per character, and only one featured character acting at once.

**Rules:**
1. **Pose to pose with holds.** Block every action as 2-4 key poses (`keyed`) and hold each one long enough to read:
   at least 6 frames (0.2 s), 0.5-1 s for the pose the line is about (the shock face, the pointing arm). Actions
   happen 0-3 frames before their word.
2. **Anticipation before, settle after.** A jump crouches first (`jump`: crouch 1 -> 2 -> stretch -> air -> land
   2 -> 1). A start leans forward, a stop sinks for ~0.1 s (`travelPose`). A startle has no anticipation (that's what
   makes it a startle) but still settles. Never scale the billboard for squash: `crouch` / `stretch` move whole pixels
   of the same drawing (mixed pixel sizes break the look).
3. **In-betweens, never pops.** Arms go down -> mid -> up (`armTo`); turns go front -> three -> side (`facingFor`
   with `turnHeading`); a fall tips with gravity (`fall`: wobble, accelerating tip, a bounce, still).
4. **Feet stick to the ground.** Walk and run frames come from the DISTANCE travelled (`gaitFrame` /
   `travelPose`), never from the clock, so the planted foot never slides. 8-frame cycle for featured characters;
   run frames above ~2.2 m/s. Travel eases in and out (`travel`'s speed profile): nobody starts or stops at full speed.
5. **Smooth position, stepped drawing.** Positions move at 30 fps; the drawing changes at ~8-14 fps (stride-locked).
   That mix is the HD-2D feel. Don't step positions to the drawing rate.
6. **A living idle.** Standing featured characters breathe (1 px, `breathAt`), blink and glance now and then
   (`idlePose`); talkers flap their mouth only inside their own words (`talkExpr`). A stand-still frame held for
   seconds is dead.
7. **Staging for readability.** Choose the view that shows the action's silhouette: walking, reaching, pointing,
   pushing and sitting read best in side or three-quarter view (front-view sitting barely reads); faces and reactions
   in front / three-quarter. Keep the acting character at a readable size (~10-18 screen px per sprite px) and in
   clear space, not behind props or other people.
8. **Fast actions get a smear.** A dash, a throw or a swing gets 2-4 frames of `streakTex` behind the mover plus a
   dust `puffTex` on take-off and landing. One smear per action, not a trail on every walk.
9. **Cause and effect in order**, visibly (DON'T REPEAT: "Actions read physically").

**Drawings available** (`Pose` in sprite.ts): `steps: 8` (smooth walk), `run`, facing `"three"`, `crouch` -1..3,
`lean`, `breath`, `nod`, `gaze` -1/0/1, `sit`, arm `"mid"` / `"midBoth"` (side view `"mid"` / `"point"` = reaching
ahead). Every combination is its own cached texture key; old poses draw exactly as before (the classic sheet is
byte-identical).

**Typical recipes:**
- Walk in, stop, look up, gasp: `travel` + `travelPose` -> after arrival `idlePose` -> on the word `keyed` [{gaze 0,
  nod 0}, {t: word - 0.1, expr: "shock", crouch: -1}, {t: word + 0.1, crouch: 0}] and a slow push-in.
- Wave: `armTo(t, t0, true)` then `waveArm(t)` for ~1 s, then `armTo(t, t1, false)`.
- Two people talking: three-quarter views facing each other (headings toward each other), `talkExpr` on each
  speaker's words, the listener `idlePose` with an occasional `nod`. A slow arc of 20-30 deg across the pair.
- Knocked down: `fall(t, t0, { dir })` -> roll on `mesh.userData.roll` + a small `shake` on the landing.

## First clip: "Why is the ocean salty?" (10 s, 2026-11-08)
Source in this repo: `templates/starter/`. Installed: code `D:/remotion-shorts/src/videos/salty/` (SaltyShort, entry `src/sandboxes/salty/index.tsx`), project folder
`D:/remotion-shorts/projects/salty-short/` (SCRIPT.md, voice/, audio/salty_audio.py, make_timing.py, NOTES.md),
outputs `out/salty/` (salty_no_voice.mp4, salty_voice.wav, salty_full.mp4). Use it as the template for the next one.
- Cameras: see "Camera: eye-level vs isometric" (an isometric A/B of this clip is `SaltyIso`, side by side in
  `out/salty/salty_compare_side_by_side.mp4`).
- One continuous voxel world: terrain at 0.18 m voxels (2 x VOX, a heightmap stamped into one VoxelGrid, scaled x2);
  props stay on 0.09 m. Water = one InstancedMesh column per wet cell, rebuilt per frame (stepped sea waves in VOX
  steps, flowing river stripes, foam at crests and shore). Effects (salt sparkles, sun) are HDR MeshBasic sprites
  for bloom; mist = puffTex at ~40 % opacity.
- Short clips: one self-contained `audio/<name>_audio.py` (own synthesis via dsp.py) is enough. mix_check needs words
  timed like the stems: if the voice starts late, check with a shifted words.json (see salty NOTES.md).
- Traps hit: camera above the river mouth, flat-inflated Kenney oaks reading as green walls side-on, rain streaks
  next to the lens, mist reading as clouds, empty grass in the lower half of low beach shots (lower the camera).

## First full-length short: "The Man Who Survived Both Atomic Bombs" (72 s, 2026-11-08)
Source in this repo: `examples/yamaguchi/`; sheets `references/shorts/yamaguchi/`. Installed: code
`D:/remotion-shorts/src/videos/yamaguchi/` (YamaguchiShort, entry `src/sandboxes/yamaguchi/index.tsx`), project
`D:/remotion-shorts/projects/yamaguchi-short/` (SCRIPT.md with sources, voice/, make_timing.py, audio/yamaguchi_audio.py,
NOTES.md). Use it as the model for a multi-location short (salty is the model for a one-location clip).
- **Multi-set world:** each location is a set at its own origin far from the others (fog hides them); one World
  class, a `switch` per shot id that poses actors and returns a View; light presets per mood (day, doom, dusk,
  interior, evening, diagram) set TONE, sky, fog and the sun per shot.
- **Word-anchored shots:** `make_timing.py` writes W[line][word] frames (lines split exactly like voice_emotion.py);
  shots are `[id, W[l][w] - 2]`. A new voice take -> re-run make_timing.py + the audio script; nothing else moves.
- New kit `templates/pixel/japan.ts` (1940s Japan): `jhouse()` town houses with kawara roofs, `officeBlock()`,
  `shipHull()` + `gantryCrane()` (place at scale 2), `trackSegment()`, `locomotive()`, `carriage()` (open windows a
  sprite can sit behind), `officeDesk()`, `chair()`, `fileCabinet()`, `tatami()`, `shoji()`, `certificate()`,
  `paperCrane()`, `mushroomCloud()` (place at scale 7-30 with a fog:false material). After review: `jhouse()` options
  `walls: "board"` and `roof: "slate" | "stone" | "dwood"` (variety), `warehouse()` (period dockside building instead of
  `officeBlock()`, which reads modern on its own), `fence()`, `stoneLantern()`; small personal objects at true size (scale ~0.05): `hanko()`, `inkPad()`,
  `glassesProp()`. Sprite Look options added:
  `bandage`, `glasses`, `tie`.
- Sensitive history: no gore, no bodies, no injured people on screen; the bombs are a white flash (CSS overlay),
  a muffled boom AFTER near-silence, ringing, haze and a distant cloud. No jokes.
- **Always check the finished render with a 1 fps overview** (`ffmpeg -i video.mp4 -vf "fps=1,scale=180:320,tile=12x6:padding=4" -frames:v 1 overview.jpg`):
  on this short it caught 5 problems short_qa.py cannot see (1 m paper cranes, a hidden character, a walk into the lens,
  a too-wide diagram, a cut-off cloud).
- Bugs that cost renders (now fixed in the code; avoid in new shorts):
  - `scene.fog` is null on the first update if it is created in an effect: create it lazily where it is set.
  - Pose sprites AFTER the camera is placed (or re-yaw them at the end): a sprite yawed to the previous shot's camera
    shows its back face and is culled (invisible). Keep a roll (lying figure) in userData and re-apply it.
  - Iso shots: push fog near/far beyond the iso distance (focus + ~100 m), or the frame is solid fog colour.
  - A far object on the horizon (a cloud) can never appear in an iso frame (it looks down): put a nearer, smaller
    copy inside the iso ground frame.
  - Ground planes of neighbouring sets overlap: the railway paddy plane covered Nagasaki's bay.
  - In a vertical frame, lay a diagram ALONG the frame (source far, motion toward the lens), not across it.
  - Chatterbox dropped "August 1945" in all four takes: spell numbers and years out in plan.json.
  - Chatterbox reads ~2.5 words/s at plan tempo 1.15 (that short was pushed to ~3 w/s; the house pace is now ~2.6).

## Second full-length short: "The Emu War" (71 s, 2026-11-08)
Source in this repo: `examples/emu/`; sheets `references/shorts/emu/`. Installed: code
`D:/remotion-shorts/src/videos/emu/` (EmuShort, entry `src/sandboxes/emu/index.tsx`), project
`D:/remotion-shorts/projects/emu-short/` (SCRIPT.md with sources, voice/, make_timing.py, audio/emu_audio.py, NOTES.md),
render with `render_short.sh`. Comedy (deadpan): the model for a funny short with animals.
- New kit `templates/pixel/outback.ts` (1930s Western Australian wheat belt): `farmhouse()` (weatherboard, verandah,
  corrugated-iron hip roof), `waterTank()`, `windTower()` + `windFan()` (spin the fan; hub `WIND_HUB`), `wireFence()`,
  `gumTree()` (scale 2), `wheatPatch()` (voxel wheat, 10 m patches, share geometry by cloning), `armyTruck()`,
  `lewisGun()` (scale 0.5), `ammoCrate()`, `ridgeTent()`, `campTable()`, `campStool()`, `report()`, `medal()`, `pDesk()`.
- New animal sprite `templates/pixel/emusprite.ts` (`emuFrame`): side/front/back, walk + run cycles, graze, stare.
  Same 32x48 cell and PX_M as people. Animals in a crowd: a pool of ~150 billboards; `facingFor(dir, pos, view)` picks
  front/back/side + mirror from the move direction and the camera.
- New palette ramps `earth, wheat, gum, khaki, bark, emu`; new hat kind `slouch`. Beards on dark skin + black hair read
  as a black bar: avoid.
- Hiding sprites in voxel wheat works well: the wheat occludes legs; heads "rise" by moving the sprite up from below
  ground (the ground plane hides the rest).
- Sound: a tiny march that keeps deflating (sad-trombone stings on the punchlines), real-world sounds (Lewis gun
  ~9.5 rounds/s, 1930s four-cylinder, the emus' real low drumming call).

## Third full-length short: "The Dancing Plague of 1518" (72 s, 2026-11-09)
Source in this repo: `examples/dancing/`; sheets `references/shorts/dancing/`. Installed: code
`D:/remotion-shorts/src/videos/dancing/` (DancingShort, entry `src/sandboxes/dancing/index.tsx`), project
`D:/remotion-shorts/projects/dancing-short/` (SCRIPT.md with sources, voice/, make_timing.py, shot_frames.py,
sheet.sh, audio/dancing_audio.py, NOTES.md), render with `render_short.sh`. Eerie history with a crowd: the model
for a European old-town short and for crowds that do something (dance).
- New kit `templates/pixel/strasbourg.ts` (late-medieval Alsace): `fachwerk()` gable-front half-timbered house
  (jetties, braces, St Andrew's crosses, leaded windows, dormer eyes, shop with a deep recess; returns a `lit` lamp
  grid for night windows, offset +0.012 m to avoid z-fighting with the glass), `stage`, `well`, `marketStall`,
  `wallLantern`, `drum`/`shawm`/`fiddle` (fine, self-scaled), `townWall`, `gateTower`, `chapel`, `cathedral` (scale 6,
  far), `linden` (scale 2), `ryePatch(w, d, seed, ergot, fine, sparse)`, `writingDesk`, `ledger`, `candle`, `altar`,
  `redShoes`, `handCross`, `plinth(h)`, `flask`. New ramps `rose, plaster, rye, ergot`.
- Sprite additions (sprite.ts): arm `"both"` / `"left"`, a raised near arm in side view, expression `"yawn"`.
  The dance = stepping frames + arms in turns + a hop + a small roll sway (`World.dance()` in Dancing.tsx); a crowd of
  ~260 from 40 period looks (`folk()`: coifs, hoods, no modern hats).
- Lessons: an old town is TALL and NARROW: iso views across a row of houses show only roofs, iso straight down the
  street reads as an alley; aim iso at the house fronts on the action's side (`[-0.32, 1.0, 1]`). 9 cm voxels are too
  coarse for crop close-ups: use `fine` (4.5 cm) for the near patch only and keep coarse patches out from under the
  lens. Anything walking in a shot: route it behind the subject or across, never toward the lens (3 shots needed
  this). JS `%` is negative for negative indices (crashed the bundle).
- Sound: music that follows the story (silence on "No music", a diegetic band that sags at the collapse, one bell
  for the ban). Full render ~6 min (2 chunks).

## Fourth full-length short: "The Tunguska Event" (71.5 s, 2026-11-11)
Installed: code `D:/remotion-shorts/src/videos/tunguska/` (TunguskaShort, entry `src/sandboxes/tunguska/index.tsx`),
project `D:/remotion-shorts/projects/tunguska-short/` (SCRIPT.md with sources, voice/ (Kokoro bm_george ref),
make_timing.py, shot_frames.py, sheet.py, audio/tunguska_audio.py, NOTES.md). Not yet copied into `examples/`.
Science mystery with a natural disaster: the model for an event seen from several places and an explanation.
- New kit `siberia.ts`: `conifer(seed, "spruce"|"larch"|"pine")` (scale 2), `fallenTrunk()` (bare grey trunk + root
  plate, root at x = 0), `poleTree()` (stripped standing trunk), `izba()` (log house, carved window frames, porch),
  `poleFence()`, `labaz()` (storehouse on stilts), `woodpile()`, `chum()` (Evenki conical tent), `jetty()`,
  `obsBase()` + `obsDome()` + `telescope()`, `hill()`, `boardWall()` (chalkboard, no text), `table()`, `spaceRock()`.
  New sprite `deersprite.ts` (reindeer, 48 x 40 cell, same PX_M). New ramps `taiga, larch, silver, peat, moss, snow, deer`.
- Forests and the fallen zone are `InstancedMesh` (a few shared geometries, thousands of instances, ~5 s per still);
  the falling forest rewrites ~800 instance matrices per frame (a front racing outward, each tree tipping away from
  the centre with an accelerating fall; the centre trees swap to stripped poles).
- Effects: a fireball (HDR glow sprite + a trail of puffs), a white flash overlay, then ~0.5 s near-silence before the
  boom (light first, sound later), glass shards, a shock ring + smoke for the airburst, snow fading in and out for
  "years passing". Sound: reindeer knees really click when they walk (a nice true detail for the herd).
- Voice ran 73.8 s on the first pick: tempo x1.035 and gaps x0.85 at pick time (no new takes) -> 71.5 s.

## Fifth full-length short: "The Soldier Who Didn't Know the War Ended" (Hiroo Onoda, 71 s, 2026-11-11)
Installed: code `D:/remotion-shorts/src/videos/onoda/` (OnodaShort, entry `src/sandboxes/onoda/index.tsx`), project
`D:/remotion-shorts/projects/onoda-short/` (SCRIPT.md with sources, ASSETS.md (the asset research), voice/,
make_timing.py, shot_frames.py, sheet.py, audio/onoda_audio.py, NOTES.md). First short made with the new-asset rule,
the weather kit, ground dressing and the emotion-led pace (2.7 w/s). History with a real person: the model for a
story told over decades with several places and a small cast.
- New kit `templates/pixel/tropics.ts` (Philippines 1944-74): `coconutPalm` (scale 2, curved ringed trunk, arched
  fronds), `banana`, `bamboo` (scale 2), `jungleTree` (scale 2: buttress roots, umbrella crown, lianas),
  `leafShelter`, `nipaHut`, `campfire`, `boat`, `plane(twin, ramp)` (scale 4), `tent` (flag draped), `loudspeaker`,
  `flagStand` (Philippine flag), `hallWall` (capiz windows). Kit sheet: `TropicsKit.tsx` (new pieces next to a
  Siberian spruce, an outback gum tree and the izba). New ramps `palm, jungle, bamboo, thatch, coco`. New scatter
  builders `taro`, `litter` and biomes `jungle`, `beach`, `village`.
- Sprite additions (sprite.ts): hat `fieldcap` (1940s Japanese army cap with neck flaps and a star), `rifle` (slung),
  `pack` (backpack), `patched` (faded clothes), arm `"hold"` with `held: "paper" | "camera" | "sword" | "horn"` (both hands in
  front of the chest; "horn" = a hand megaphone at the mouth; nothing is drawn in the back view). The texture cache key is the LOOK name, so give every look
  variant (with or without a held item) its own key.
- Lessons:
  - **Two-shots in a vertical frame need distance.** The visible half-width at distance d is d * tan(vfov/2) * 9/16
    (~0.2 d at fov 40). Two people at +-0.8 m need d >= ~7 m; at 5 m both were cut at the frame edges (four shots in
    stills round 1) and at +-2 m both were out of frame entirely.
  - **Tall trees on the camera side of an iso shot lean into the bottom of the frame** and hid the subject (the hiding
    kid). Clear a wedge of forest between the iso camera and its target, or look in from the open side.
  - Chatterbox read "December, nineteen forty-four" as "September" in all four takes; dropping the comma fixed it.
    Always read the HEARD lines of the pick.
  - At the new pace the first pick ran 74.7 s: gaps x0.7 and tempo x1.03 on the calm/light lines only (grave lines
    and the ending untouched) gave 70.0 s at 2.73 w/s with no new takes.
  - A death in the story without violence on screen: the men simply are not there after a short dip in the light;
    the narration carries it.

## Sixth full-length short: "The Women of Weinsberg" (1140, 72 s, 2026-11-12)
Source in this repo: `examples/weinsberg/`. Installed: code `D:/remotion-shorts/src/videos/weinsberg/` (WeinsbergShort,
entry `src/sandboxes/weinsberg/index.tsx`), project `D:/remotion-shorts/projects/weinsberg-short/` (SCRIPT.md with
sources and the move plan per line, ASSETS.md, voice/, make_timing.py, shot_frames.py (`--thirds` = start/mid/end of
every shot), sheet.py, audio/weinsberg_audio.py, NOTES.md). **The first short under the camera-move and
character-motion rules: the model for a legend told warmly, a procession, and a planned move budget.**
- New kit `templates/pixel/swabia.ts` (Swabia 1140): `castle(ruin)` (Romanesque hilltop castle in Keuper sandstone:
  oval ring wall, gatehouse with a round-arched passage, square keep, palas; `ruin = true` = the same castle today,
  jagged and ivied; 0.18 m voxels, place at scale 2; `CASTLE.GATE_Z` for the doors), `gateLeaf()` (hinged in a group),
  `pavilion(r, cloth, stripes)` (round 12th-c. tent), `bannerPole()`, `brazier()`, `vineRow(len, summer)` (rows along
  the contours). Kit sheet `WeinsbergKit.tsx` (with `groundTiles()`, `WINTER` / `SUMMER` light, the 1140 looks).
- New sprite parts: hats `crown`, `nasal` (conical helmet with nose guard), `veil` (12th-c. head cloth: use it
  instead of `hood` for women, which reads as a helmet frame), Look `cape` (mantle), `mail` (ring texture), arm
  `carry`; `carry.ts` `carryFrame()` = a piggyback as ONE 32 x 64 sprite (rider behind, his near leg in front of her
  hip, riding her walk bob).
- A hill with a walkable path: a voxel heightfield at 0.18 m plus a smooth path RIBBON mesh on top (feet follow the
  ribbon height; the terrain under it is cut a few cm lower), so walkers never pop up 0.18 m voxel steps.
- Lessons:
  - **Lenses below a subject on a slope lose it behind the hill bump** (the hook hero was invisible for 2 s). On
    slopes put the lens at or above the subject's ground level, or check the line of sight.
  - **Draw featured actors before crowds.** Actor pools fail silently when full: the procession took all 18 carry
    slots and the hook's hero vanished. Size pools for crowd + featured and draw the featured first.
  - **A procession in a vertical frame: look ALONG it.** A path running across the frame shows only ~8 m (3 people);
    an iso looking down the path leg shows ~20 people receding up the frame.
  - **People must enter from somewhere.** A walker that starts at the gate threshold pops in; start it inside (the
    dark passage) so the opening reveals it.
  - **Small-sprite gestures need a slow cycle**: a wave toggling every 5 frames read as flicker; 2 Hz reads as a wave.
  - **File names are case-insensitive on Windows**: a kit `weinsberg.ts` and a scene `Weinsberg.tsx` collide. Name
    kits after the region (`swabia.ts`).
  - Neutral colours for paths: `earth` (red-brown) paths read as a red snake from above; use `peat` / `silver`.
  - **Synthesized small sounds made from high-passed noise screech** (review: the quill at 0:56-1:02, its energy above
    4 kHz 17 dB over the shots around it). Keep such sounds under ~4 kHz, soft envelopes, low level, and compare each
    section's energy above 4 kHz with its neighbours before delivery.
  - **Textures made of hard-gated noise or dense click trains read as "weird tapping"** (review: banner flap gated
    on/off at 6-12 Hz, a fire of sharp clicks at 6/s under the camp shots). Build textures with smooth amplitude
    movement; keep pops rare, rounded and quiet; count transients per second per section (5 ms frames, > 4x the local
    median) and keep ambience beds near 0-3/s.
  - Banners: no real heraldry claims, and avoid colour pairs that read as a modern flag (blue/white/red).
  - Chatterbox with the George ref read this script at 2.9 w/s at cfg 0.4. Redo fast lines at cfg 0.3 (0.2 for the
    slowest), then tempo 0.88-0.95 at pick time; check the per-line rate against the feeling table, not only the total.

## Seventh full-length short: "The Battle of the Golden Spurs" (1302, 70 s, 2026-11-12)
Source in this repo: `examples/spurs/`. Installed: code `D:/remotion-shorts/src/videos/spurs/` (SpursShort, entry
`src/sandboxes/spurs/index.tsx`), project `D:/remotion-shorts/projects/spurs-short/` (SCRIPT.md, ASSETS.md, voice/,
make_timing.py, shot_frames.py, sheet.py, audio/spurs_audio.py, NOTES.md). **The model for a battle under the
"Violence" rule (charge, falls, the emptied field; no gore, no blood), and for horses and riders.** Made end to end
without questions (script auto-approved by the user).
- New sprite `templates/pixel/horsesprite.ts` (`horseFrame`): horse + optional rider in a 64 x 64 cell (same PX_M:
  36 px at the withers), side / front / back, walk (four-beat, 8 frames) and gallop (rotary, 6 frames, the body
  rocks), a caparison in the knight's colours, lance "up" or "couched", poses `graze` and `down` (collapsed after a
  fall). Feet lock to distance (walk ~2.6 m, gallop ~5.5 m per cycle). Stumble = roll the side-view billboard
  nose-down while it sinks; horses use `facingFor(..., { three: false })`.
- New kit `templates/pixel/flanders.ts`: `spur()` (gilded prick spur, fine), `spurWall()` (a church bay of spurs on
  pegs), `churchBay()`, `skittleLane()`, `skittlePin()`, `ball()`, battle debris `helmDown()`, `shieldDown()`,
  `lanceDown()`, `bannerDown()`, `chest()`. Sprite: hats `kettle` (iron kettle hat), `greathelm` (flat-topped, no
  face: use a mail coif = hood "grey" when a knight must act), Look `apron`, `weapon` ("goedendag" | "pike" |
  "spade", upright beside the body, raised with arm "up", levelled with side-view arm "mid").
- A field with water channels: carve them into a 0.18 m voxel terrain (two voxels thick), put water planes in the
  cuts, and lay the surrounding meadow as planes AROUND the terrain rectangle, never over it.
- Lessons:
  - **A column or a charge in a vertical frame: look along it** (from nearly behind / ahead-side). Side-on, the
    frame shows one horse.
  - **A rider seen from the front** (user review: "the front view of the knights on their horses look weird"): the
    first drawing cut the rider off at the helm, so the helm sat where the horse's head belongs and the horse had no
    face. Front view now: his upper body above the saddle, his legs down both flanks, the horse's long head (own ink
    border, coat colour, cloth only as a hood) hanging in front of his waist, four thin legs. Check every view of a new
    sprite on a sheet at 3x before the stills (`drawHorse` draws into any PixelPen).
  - **Anything that rolls or spins pivots at its own centre** (user review: the skittles ball "bouncing instead of
    rolling"): `VoxelGrid.object()` puts the origin at the centre of the grid's BASE, so rotating it swings the body
    around its lowest point. Offset the mesh child down by half its height and lift the group by the same amount
    (`o.children.forEach(c => c.position.y = -r)`), then roll with `rotation = -distance / r`.
  - **Hand-offs between two staged states must be continuous**: carriers that teleport to a cart, a chest that jumps
    onto it. End the carry where the next action starts, ease the object across, and start the next action from the
    arrival time.
  - **Shot clock vs global clock**: `travel()` returns `tArrive` in the clock you fed it (`tl`); comparing it with
    the global `t` threw the cart out of frame. Keep one clock per shot.
  - The QA pop list + a 6-frame sheet around every unplanned pop finds these in minutes; check every one.
  - cfg 0.3 from the first take gave 2.54 w/s straight away with the George ref (no regeneration needed).

## Eighth full-length short: "Masamune vs. Muramasa" (a legend, 72 s, 2026-11-13)
Installed: code `D:/remotion-shorts/src/videos/blades/` (BladesShort, entry `src/sandboxes/blades/index.tsx`), project
`D:/remotion-shorts/projects/blades-short/` (SCRIPT.md, ASSETS.md, voice/, make_timing.py, shot_frames.py, sheet.py,
audio/blades_audio.py, NOTES.md). **The model for water (translucent, underwater, over-under shots) and for a score
built on a real musical tradition.** A legend told as one ("the story goes"), with the twist that the two smiths
lived ~200 years apart.
- New engine part `templates/pixel/water.ts` + `WATER` / `WATER_GLSL` in shade.ts (see "Water" below).
- New kit `templates/pixel/kamakura.ts` (Japan c. 1300): `maple` (autumn gold, scale 2), `sugi` (cedar, scale 2),
  `forgeHut(seed, ruin)` (thatched smithy, glowing hearth, shimenawa; ruin = abandoned), `tachi(wrap)` (fine, tip down,
  edge +x), `leaf(seed, half)` (fine, whole or one half), `torii`, `bonsai` + `twigCut` (fine), `engawa`, `swordStand`,
  `andon`, `roomWall`. New sprite `fishsprite.ts` (`fishFrame`: a stream char, side / front / back, 6-frame swim;
  billboard CENTRED, not on its soles). Sprite.ts: hats `eboshi`, `hachimaki`, `kasa`, hairStyle `topknot`, Look
  `collar` (kimono crossed collar) and `kesa` (monk's band). Ramps `momiji, sugi, indigo, steel, stream, trout`.
  Particle kind `momiji` (gold-only falling leaves).
- Lessons:
  - **Blood rule with a "cut" story**: leaves are cut on screen; the fish never is. The underwater shot cuts away
    0.3 m before the fish reaches the blade, to the monk's closed eyes; the sound drops to the water alone. No red near
    a blade: autumn maples are orange-gold, never crimson.
  - **Underwater sprites blow up**: a fish 1.5-2 m from an underwater lens reads 40-60 screen px per sprite px. Keep
    swimming sprites >= ~3.5 m from the lens and route them BEHIND the subject, never toward the lens.
  - **Ripple normals must stay gentle** (uRipple ~0.5): steep ones (2.2) flipped patches of the underside into Snell's
    window (the world above showed through in blotches) and made the top side glitter in patches. Debug a surface by
    forcing its colour (red below / blue above) and then its alpha.
  - Over-under: the lens 2 cm above the surface, the surface hidden (`port`), a meniscus strip on the waterline; the
    lower half gets its water tint from the same absorption formula. A stepping stone near the start point put the
    lens inside it: check every over-under lens against props at u = 0, 0.5 and 1.
  - Chatterbox at cfg 0.18-0.22 still read hushed lines at 3.3 w/s; the fix was tempo 0.88-0.92 at pick time plus
    cutting 6 words (the first pick ran 75 s). Unhinted Whisper heard "Masamoonay" (the plan spelling) as "Masamune".
- Sound: a mountain stream bed (never gated), underwater = a low muffled roar, steel ticks for leaves, a knock as each
  blade sets, the snip. Score in the IN scale (D Eb G A Bb) for Muramasa and the YO scale (D E G A B) for Masamune:
  synth koto (harmonic pluck + tsume click + oshide bend), shakuhachi (breath + meri slide up into the note + late
  vibrato), sho-like cluster pads, taiko, one temple bell (bonsho: beating inharmonic pairs) for the verdict, a soft
  band-limited square-wave double on the koto for the pixel feel. Music under water is low-passed. Music -26.6 LUFS
  before ducking, duck -9 dB (p5 8.5 LU): the score is heard in the gaps without crossing the voice.

## Ninth full-length short: "Nobody" (Odysseus and the Cyclops, myth, 72 s, 2026-11-13)
Installed: code `D:/remotion-shorts/src/videos/nobody/` (NobodyShort, entry `src/sandboxes/nobody/index.tsx`), project
`D:/remotion-shorts/projects/nobody-short/` (SCRIPT.md, ASSETS.md, voice/, make_timing.py, shot_frames.py, sheet.py,
audio/nobody_audio.py, NOTES.md). **The model for pixel-font pop-ups, for actions timed to their words, for a giant
character and for a "cut before contact" violent beat.** Made end to end without questions (auto-approved).
- New sprite `templates/pixel/cyclopssprite.ts` (`cyclopsFrame`): a 5 m giant in a 96 x 128 cell at the SAME PX_M
  (bigger things get more pixels, never a bigger pixel). Poses: walk (8), arms down / out / up / cover (hands over the
  eye) / drink (a bowl at the mouth) / forward / push / shrug / feel (one hand out low) / point; sit; lean (stoop);
  eye open / drunk / closed / up; mouth shut / grin / roar / talk / snore; 3 variants (skin, mane, fleece).
- New sprite `templates/pixel/sheepsprite.ts` (`sheepFrame`): sheep and the horned ram, side / front / back, 8-frame
  walk, `under` = a man clinging beneath (Odyssey 9.425-463).
- New kit `templates/pixel/aegean.ts`: `olive` (scale 2), `ship(furled)` (black Homeric ship, bow eye, scale 2) +
  `oar()` (rowing: pivot groups at the oarlocks, yaw sweep + dip), `doorStone()` (scale 2, built round its centre so it
  can ROLL), `cheeseRack`, `pen` (wattle hurdle), `pail`, `bowl`, `club`, `stake` (+ a separate HDR tip that heats
  up), `firePit`, `wineSkin`. Sprite.ts: hat `pilos`, Look `tunic` (short chiton; use bottom "skin" for bare legs),
  held `bowl`.
- New overlay `templates/pixel/popups.tsx` (see "Pixel-font pop-ups" below).
- Lessons:
  - **A cave interior**: an ellipsoid shell VoxelGrid at 0.18 m with the floor inside; walls and roof must NOT cast
    shadows (a directional "fire" key inside a closed shell shadows everything); props and sprites do. Fog to near-
    black gives the depth. Every lens must be checked against the shell (two orbits ended up outside the rock).
  - **An open cave mouth seen from OUTSIDE needs an inside** (user review: "it just goes into the void"). Heightfield
    terrain is only a thin top shell, so a carved mouth looks into nothing; a black panel reads as a void. Build a
    small chamber behind it: a passage, a domed shell that CASTS shadows (daylight reaches in only through the mouth),
    rock one and two ramp steps darker with depth, a few of the cave's props and a glow (coals) at the back.
  - **An open boat needs a floor ABOVE the waterline**: `ship()` floats with its base ~0.75 m under water; with the
    floor at the waterline the sea surface (sparkle, tint) showed inside the hull: "it looks like it has water inside".
    Floorboards sit two voxels higher; seated crew at y ~0.15 on them. Check any hull on a still from above.
  - **A giant lying down**: roll the billboard 90 deg about its soles, lift it by half its depth (~0.6 m), and pick
    roll sign + mirror per camera side so he lies face up with the head toward the action (looking +z, +x is screen
    LEFT).
  - **Night that reads as night**: moonlit lit ~(0.3, 0.37, 0.62), shade ~(0.05, 0.06, 0.12); a torch flame as the
    one warm point.
  - **Clear sea + a stepped seabed** shows 0.36 m voxel steps through the water near the lens: put the seabed deep
    (-10 m and more) where the camera floats and raise the absorption.
  - **Charge to a cut**: a fixed wide lens that shows BOTH the runners and the target, the runners entering from one
    side; a camera that tracks the runners hides the target (test clip 1).
  - **Test clips**: a half-size render of 6 s around the busiest action (`--scale 0.5 --frames=a-b`, ~1 min) plus a
    strip of every 4th frame caught two motion problems no still showed.
- Sound: Greek-flavoured own synthesis: lyre (kithara) plucks in E Dorian for Odysseus, aulos (buzzy double reed over
  a drone pipe) and frame drum in E Phrygian for the Cyclops, a square-wave double; a two-note comic answer on every
  "Nobody"; the blinding is a drum hit + the roar (no impact sound); the stone is a long low grind and a thud; sheep
  bleats with the quaver; rain / surf / thunder for Poseidon. Surf and rain need hard low-passing (two passes ~2.6 kHz):
  they ran ~10 dB brighter above 4 kHz than the shots around them.

## Pixel-font pop-ups (since 2026-11-13, at the user's request: `popups.tsx`)
Small on-screen text is allowed, SPARINGLY (an exception to "no captions or labels"). **User review of "Nobody" v1
(2026-11-13): 9 pop-ups was information overload.** Trivia distracts from the story, so the rule is:
- **Fact TAGS: usually ONE per short, the source** ("Homer · The Odyssey, Book 9"), at the setting line. A second
  tag only if the story cannot be followed without it. Never trivia or colour ("22 wagons couldn't move this stone",
  "usually mixed 1 cup to 20 of water" were cut). A dark box, cream text, a mustard accent bar.
- **Speech BUBBLES: only the one or two lines the story turns on** (in "Nobody": the punchline "Nobody is hurting
  me!" and the real name that brings the curse, "I am Odysseus of Ithaca!"). Not every quoted line, not a line that
  needs a second tag to explain it. White, ink frame, a stepped tail to the speaker.
- **On screen just long enough to read, never longer:** hold = type-on + ~0.5 s + ~3 words/s, about 1.8-3 s; a tag
  of ~5 words ~2.8 s; a bubble of 4-5 words, heard at the same time, ~1.8 s. **The opening source tag is a TITLE and
  holds longer: ~3.5 s** (user: 4.2 s felt right for a title, 2.8 s too short). Leave it once read, even if
  the shot goes on. Bubbles type on at 2.4 characters a frame (the line is heard at the same time), tags at 1.4 (`cps`).
- Our own 5 x 7 pixel font drawn as crisp SVG rects over the 3D canvas (`<PopUps f={frame} pops={POPS} />` inside the
  AbsoluteFill, after the ThreeCanvas). Output coordinates are 1080 x 1920 (Remotion scales stills).
- Non-disruptive: upper third (captions are added lower later), never over a face (place bubbles beside the head with
  the tail pointing at the mouth), one at a time, <= ~30 characters a line. They pop in whole-pixel steps (3 frames)
  and shrink out in 3 frames. A soft two-note blip in the mix (-30 dB) for each.
- Check every pop-up on a still at its mid-point (does the tail point at the speaker, is a face covered?).

## Actions on their words (house rule since 2026-11-13)
Whenever the narration names an action, show it on screen, accurately and on the word (0-3 frames before): rolls ->
the stone rolls; drinks -> the bowl at the mouth; passes out -> topples back and lands; shrug, point, leave -> the
gesture on that word. Write the word -> action pairs next to the shot in SCRIPT.md, export the event frames
(ROLL, GULP, TOPPLE ...) for the sound script, and render a still or a test clip at each of them.

## Ninth full-length short: "Daedalus and Icarus" (a myth + the physics + 1988, 74 s, 2026-11-24)
Source in this repo: `examples/icarus/`; sheets `references/shorts/icarus/`. Installed: code
`D:/remotion-shorts/src/videos/icarus/` (IcarusShort, entry `src/sandboxes/icarus/index.tsx`), project
`D:/remotion-shorts/projects/icarus-short/` (HOOKS.md (the hook options the user chose from), SCRIPT.md, ASSETS.md,
voice/, make_timing.py, shot_frames.py, sheet.py, shots.json, audio/icarus_audio.py, NOTES.md). **The model for
flight, the sky and the sun as a subject, and for a myth retold with a real-physics twist and a modern callback.**
- New sprite `templates/pixel/wingsprite.ts`: winged flyers (96 x 96 cell, CENTRED, full camera-facing billboard):
  `flyFrame(key, look, { view: "level" | "side" | "below", frame, glide, molt, frost, soft, back, mirror })` built from
  drawChar + feather wings (slotted primaries, a wax band); `foldedFrame()` = standing with folded wings (48 x 48, soles
  on row 47); `gullFrame`, `featherFrame`, `dropTex` (HDR wax bead), `frostTex`. Sheet without Remotion: draw with
  `drawFlyer` / `drawFolded` into a PixelPen (examples/icarus NOTES).
- New kit `templates/pixel/aegean.ts` (Bronze Age Crete + Santorini 1988): `tower()`, `palace()` (Minoan: down-tapering
  red columns, black capitals, horns of consecration; scale 2), `workbench()` (feathers smallest to largest; scale
  0.5), `minoanShip()` (scale 2), `fishBoat()`, `oliveCrete()`, `cypress()` (scale 2), `pedalPlane()` + `propeller()` (MIT
  Daedalus 88, 34 m wing), `cycHouse()` (scale 2), `amphora()`. Kit sheet `AegeanKit.tsx`. Ramps `lime, olive,
  cypress, scrub, basalt, feather, wax`.
- The sun as a subject: an HDR pixel disc + stepped glow billboard at camera + sunDir * 1000 (fixed angular size: it
  never grows however high you climb, which is the physics point), bloom 1.5 near it. Keep the sky DEEP blue: a pale
  "glare" sky washed the whole frame beige; the glare must come from the disc only. Backlit sprites: `SPRITE_K.uSpriteGain` 0.45.
- Lessons:
  - **Billboarded flyers seen from below / above** show the "below" drawing (body along x): roll it to the screen
    direction of travel (`flyer()` in Icarus.tsx); for the hero shot fly UP the screen with an exact 90 deg roll (pixel
    grid stays crisp). Moving along screen-x, the wings stood up like a plank.
  - **Side-view wings edge-on read as logs**: always draw a raised V fan in side view.
  - **Effects on small sprites must be loud**: frost at 0.35 coverage was invisible to the verifier; full pale-blue rime
    + icicles reads. A 12 Hz 1-px shiver read as jitter (QA pops every 2 frames): removed.
  - **Long thin objects at water level read as piers / rails** (the floating 34 m wing): show them from above.
  - **The vertical frame is narrow** (again): a pilot 18 deg off the look line was invisible twice.
  - **Hand-offs**: the pilot "stood up" 1 m beside his seat (QA pop): start the standing pose at the seat.
  - Clouds sit at a fixed 500-750 m: put the lens at ~900-1000 m for "above the clouds" shots.
  - Chatterbox: "Metres" read as "Mithras" -> spell "Meters". "Icarian" -> "Ikairian" (heard as uh-KAIR-ian).
  - Render took only ~4.5 min for 2212 frames (no instanced forests, mostly sky).
- Sound: our own Greek-coloured score (lyre pluck, aulos-like reed, frame drum, D dorian / D phrygian, chip double);
  "The wax softens" drops to near silence (a thin high tone, wax beads ticking); the first mix failed "loudest music"
  (the take-off swell) by 2.5 LU: -3 dB on that section.

## Tenth full-length short: "The 47 Ronin" (Japan 1701-1703, real history, 72 s, 2026-11-25)
Source in this repo: `examples/ronin/`. Installed: code `D:/remotion-shorts/src/videos/ronin/` (RoninShort, entry
`src/sandboxes/ronin/index.tsx`; kit sheet `EdoKit.tsx`, entry `src/sandboxes/edokit`), project
`D:/remotion-shorts/projects/ronin-short/` (SCRIPT.md, ASSETS.md, voice/, make_timing.py, shot_frames.py, sheet.py,
audio/ronin_audio.py, NOTES.md). **The model for a grave true story with deaths that are never shown, night snow, and
an eight-set world.** Made end to end without questions (auto-approved).
- New kit `templates/pixel/edo.ts` (Edo Japan, ~1700): `blackPine` + `sakura` (scale 2), `pineCorridor` (Edo Castle's
  Pine Corridor: pines on gold-leaf fusuma, shoji, coffered ceiling; place with castShadow off, the lens goes inside),
  `castleGate` + `castleWall` (scale 2), `plainBridge`, `maku` (white curtains), `mat`, `giftBox` (fine), `teahouse`
  (lit lattice front at night), `chochin`, `bench`, `namakoWall` + `mansionGate` + `gateDoor`, `charcoalShed` + `bale`
  + `shedDoor`, `ladder`, `gorinto`, `graveStone`, `sotoba`, `incenseHolder`, `woodBridge` + `bridgeDeckY` (scale 2),
  and `snowTop(grid)` (a snow cap on every exposed top: use it on any kit piece). Ramps `sakura`, `namako`, `kmatsu`;
  particle kind `sakura` (pale pink petals).
- Sprite.ts: pose `kneel` (seiza), `weapon: "blade"` (drawn sword: raised with arm "up", levelled with side "mid"),
  `daisho` (two swords at the hip), `held: "sake"` (drinking = arm "hold": stage it in SIDE view, the front view
  covers the face), `held: "incense"`; the kimono `collar` is now drawn as a V (it read as "^").
- Deaths without showing them: Asano and the 46 = a kneeling figure in white seen from far behind and above, inside
  white curtains, cherry petals, the light dipping on the line; Kira = the shed door opens on him, then a cut to a
  lantern set down in the snow with wind only (no impact sound). Combat = a raised blade and a stumble, never a hit.
- Lessons:
  - **Dark clothes: never `ink` for a top or bottom.** The ink ramp has 3 steps; drawChar reads T[3] and crashes
    (`toRGBA` of undefined). Use `namako` (blue-black, 5 steps).
  - **A narrow street limits the lens**: Kyoto's street is 6 m between house fronts; a follow offset of 6.6 m put the
    lens inside the opposite houses (two black frames). Keep street lenses between the fronts (and clear of lanterns
    and eaves) and get distance by looking ALONG the street.
  - **`truck()` moves sideways**: in a corridor it slid the lens into the wall; use `push` to travel along it.
  - **The lens line through three people**: in a two-plus-one staging (attacker in front, victim and a third man
    behind) check that the victim is not on the line from the lens through the attacker (Kira hid behind Asano twice);
    put the lens on the side that separates them.
  - **Iso of a big compound in a vertical frame** shows ~20 m of depth at frameH 20; it cannot hold both gates 30 m
    apart with readable sprites. Frame the group that the line is about (the front gate) and let the next shot carry
    the rest.
  - **Whisper heard "barely hurt" as "barely heard"** in 3 of 4 takes: transcribe the takes unhinted and force the
    clean one (move the others aside, re-pick, move them back).
  - Mix: the temple bell was 5 dB louder than any other music (failed "loudest music"); -6 dB fixed it.
- Sound: own synthesis with the Blades instruments (koto + chip double, shakuhachi with meri slides, sho, taiko,
  bonsho): IN-scale laments for the waiting, a YO-scale court line and ending, a taiko build from the snowy street into
  the raid, one bell at the grave; snow crunch made of soft grains under 3 kHz, a sword draw as a scrape into a quiet
  ring, a gate creak kept low and rounded, a night street as formant-shaped murmurs.

## Eleventh full-length short: "Operation Neptune Spear" (Abbottabad 2011, from a user brief, 68 s, 2026-12-04)
Source in this repo: `examples/neptune/`. Installed: code `D:/remotion-shorts/src/videos/neptune/` (NeptuneShort, entry
`src/sandboxes/neptune/index.tsx`), project `D:/remotion-shorts/projects/neptune-short/` (SCRIPT.md, ASSETS.md, voice/,
make_timing.py, make_radio.py, shot_frames.py, sheet.py, mixcheck.sh, audio/neptune_audio.py, NOTES.md). **The model
for a short made from a user's brief, a modern military story, night vision, and on-screen text the brief asks for.**
- The brief set the script, the shot list and the tone (a restrained documentary thriller: no victory lap, no gore, no
  celebratory music, no game-style effects). Asked the user three things before production: the on-screen text
  (hybrid: an amber pixel countdown + a few tags; captions added later with **short-captions**, so the master stays
  clean and the tags sit at y 330-760), the disputed account (a pinned comment, its text in NOTES.md), and the pace
  (the brief's slow read, 2.16 w/s, kept). The brief's text overrides the house rule "no labels".
- New kit `templates/pixel/abbottabad.ts`: `compoundWall`, `wallGate` (with `open = true` an empty passage), `wire`
  (fine), `mainHouse` + `HOUSE` (third floor set back, privacy wall, `THIRD` window), `guestHouse`, `trashPit`,
  `townHouse`, `pole`, the stealth helicopter `stealthHawk` + `hawkRotor` + `hawkTail`, `stairFlight`, `drive`,
  `dufflebag`, `deskModern`, `chairModern`, `confTable`, `screenWall`, `mapRelief` + `MAPREL`, `carrier` (scale 8),
  `ridge` + `RIDGE_H`. New post effect `templates/pixel/nvg.ts` (`NightVisionEffect`: green phosphor grade with
  `amount`, `gain`, `lift`; add it after the grade). Sprite: hat `nvg` (helmet, goggles down), Look `vest`, held
  `carbine`; ramps `concrete`, `amber`; `popups.tsx` exports `GLYPHS` (the 5x7 font) for big text.
- Deaths under the Violence rule: gunfire = muzzle light flickering off walls seen from behind the team plus dull far
  "thups"; the killing = a cut to black, ~2 s of TOTAL silence (music and SFX gated to digital zero) and the radio
  call over an amber waveform built from the voice (`make_radio.py` -> `radio.ts`); "with his body" = a helicopter
  lifting away; the burial = an empty grey sea. Real people are never drawn recognisably (a blank silhouette card,
  a figure from behind, generic helmeted figures).
- Lessons:
  - **One huge ground plane crosses other sets.** The sea (6000 m at x 3200, y 0) reached through the sets at x 800,
    1300 and 1700 and z-fought every floor at y 0: the video flickered between the two floors while every still looked
    right (a still renders one frame). Size a set's ground to the set or toggle its `visible` per shot; check that no
    plane spans into another set's x range. short_qa's POPS list found it (40+ spikes in three shots -> 5 planned).
  - **The flicker was not the shadows**: turning shadows off changed nothing; tile two consecutive frames of the
    floor (crop + `tile`) and look at which pattern alternates before guessing.
  - **VoxelGrid geometry is centred on the grid in x and z** (base at y 0): an interior built along +z sits half its
    depth off unless placed at `depth * VOX / 2`.
  - **Text morphs: pad both strings to the same length** and centre them ("  9:00  " -> "10 YEARS"); BigText draws
    the `from` string while `k` is 0, so passing `from` before the morph showed "9:0".
  - **Figures that have not started their run still stand in frame**: `if (!w.started) continue;` for staggered
    teams (they stood still near the lens for the first frames).
  - **Night vision**: keep NV gain ~1.25 with lit ~0.8 and a near-black sky, or the frame turns into green fog.
  - **mix_check with a late voice** (voice at 0.8 s): `mixcheck.sh` copies the stems and writes a shifted words.json
    (without it p5 failed by 6 LU on moments that were really pauses). `speech_env` must use `fftconvolve`:
    `np.convolve` with a 0.25 s window over a 68 s track took 5.5 min (the starter's `short_audio.py` is fixed).
  - **Vehicles: derive the yaw from the path** (`Math.atan2(vx, vz)` with the nose on +z), never type an angle: three
    hand-set yaws flew the helicopters sideways and backwards (user review).
  - **Rotors strobe**: a 4-blade rotor turning ~0.7 rad a frame jumps every frame and its blade shadows flicker over
    the body ("the gear flickers"). At full spin hide the blades behind a translucent blur disc; show them only when
    slow (spin-up, wind-down).
  - **Doors are drawn shut**: a team that goes "into the house" needs an open (dark) doorway, a lens no more than
    ~35 deg off square to the wall (an oblique billboard cuts through the jambs), and each figure hidden just inside
    the recess.
  - **Stairs: follow the real steps** (a height function per flight and landing), never one linear ramp: the climber
    sank into the second flight.
  - **A second voice inside the narration** (the radio call, user request): splice it into voice.wav rather than the
    SFX (it is dialogue: it belongs in the delivered voice file). `voice/radio/radio_splice.py` cuts the narrator's
    take where the line should stop (find the real word end by energy: Whisper butts words together), inserts the
    silence and the processed clip, shifts the later words, and keeps the line's word count so make_timing.py still
    splits it. Other voices come from Kokoro directly (American: am_onyx, am_michael, am_adam, am_eric). A radio
    chain: band 300-3300 Hz, +4 dB at 1.9 kHz, tanh drive ~2.2 (3.2 smeared "Geronimo" for unhinted Whisper),
    carrier hiss while keyed, a key click + squelch burst, a squelch tail. Check it with unhinted Whisper.
  - shots.json: write no `"flash": []` (short_qa unpacks it as a pair and crashes); list planned events under
    `"planned": [[a, b], ...]` (black, flashes, impacts, text pops).
- Sound: own synthesis. Rotors as blade-pass thumps (an impulse train at ~4.6/s convolved with a low thud, plus
  turbine noise; a rate curve spins them up or down), soft clock ticks under the countdown, May-night crickets kept
  under 3.4 kHz, the crash as a deep thud with low metal modes under the word, suppressed shots as dull low thups,
  radio squelch + band-limited hiss, the far explosion as a long low rumble, surf as slow swells. Music: D aeolian,
  a felt piano on the hunt's beats over a dark pad, a sub pulse from the ridge that speeds up (1.0 -> 0.5 s) and
  grows +7 dB into the stairs with muted bass eighths, cut dead at black; a held unresolved D-A-F-E chord at sea.

## Twelfth full-length short: "The Second Button" (Japan, graduation day, from a user brief, 76 s, 2026-12-11)
Source in this repo: `examples/button/`. Installed: code `D:/remotion-shorts/src/videos/button/` (ButtonShort, ButtonCover, entry
`src/sandboxes/button/index.tsx`), project `D:/remotion-shorts/projects/button-short/`. **The model for a gentle, everyday story,
a small OBJECT as the main character, and a cover image made from the scene.**
- New kit `templates/pixel/school.ts`: fine close-up models (`bust` with `BUST.BTN` / `bustFront` for placing things on the
  jacket, `button`, `hand("point" | "pinch" | "palm")`, `diplomaTube`, `hangJacket`), the school (`gatePillar`, `schoolWall`,
  `gateSlide`, `schoolBuilding`, `porch`, `classroom`, `schoolDesk`, `schoolChair`, `clothesRail`), a 1940s platform (`platform`,
  `shelter`, `nameBoard`, `platLamp`, `oldCarriage`), a small cinema (`cinemaHall`, `seatRow`). Sprite: Look `gakuran`
  (full / no2 / open), `sailor`, `blazer`, `skirt`, `blush`, `clip`, `corsage`; hair `bob`, `ponytail`; expression `puzzled`.
- Fine models: 6 mm voxels for cloth and hands, 2.2 mm for the button, lens 0.35-1.0 m away, fov 30, cInf 12-13, near 0.02,
  shadow radius 0.8 and normalBias 0.002. Hands are groups pivoted at the FINGERTIP, so a touch is one position.
- The hero object stays the brightest thing: its own material per button, colour scalar 0.3 (dull) to ~1.5 (hero).
- Lessons:
  - **No colour blotches on fine models.** Clustered noise that reads as texture at 10 m reads as glitched squares at 0.5 m.
  - **A standing side-view sprite is a keyhole as a silhouette** (one leg, round head). Use the three-quarter drawing and two
    tones for shadow figures; a white object needs a mid-grey sky behind it.
  - **Looking down at hands: the ground must be in shade.** A shadow-only box (`colorWrite: false, depthWrite: false,
    castShadow: true`) between the hands and the ground does it.
  - **An open palm seen from the side is a slab**: raise the lens ~40 deg.
  - **Check the first frames of every push inside a room**: the lens started behind the screen wall and the shot opened black.
  - **"Never came back" needs the train gone.** Work out where the last carriage's tail is at the end of the shot (the shot was
    2.4 s: start it already rolling). A slow realistic start reads as a parked train.
  - **A camera-facing glow near a surface is sliced by it** along a hard diagonal (two renders missed it: brighten a frame to
    see it). Set `depthTest = false` on glow sprites and draw anything that must stay clean after them.
  - shot_frames.py reads SHOTS out of the .tsx: one list, no copy to keep in step.
  - A whole-frame flicker measure flags gliding shots with rows of windows (20 %): look at three consecutive frames first.
  - Chatterbox at cfg 0.24-0.32 read this script at 2.78 w/s; tempo 0.86-0.98 per line brought it to 2.59.
- Sound: own synthesis. G major, 100 bpm, piano motif over off-beat plucks (G, D/F#, Em7, C), a quick pluck run for the rush,
  one low note at "another story" and single notes after it, the theme back at "every spring", an open Dsus4 at the end so the
  loop falls back to G. Thread snap = fibre ticks + a low pluck; a wordless crowd = voiced syllables through formants.

## Water (translucent, since 2026-11-13: `water.ts`; use instead of the old flat blue tiles)
- `setWater({ y, min, max, col, abs, caust, steps }, t)` every frame (or `setWater(null)`): turns on the absorption in
  EVERY twoTone material and sprite: colour * T + col * (1 - T), T = exp(-abs * L), L = the length of the view ray
  under the surface inside the box. Shallow beds show through, deep water tints, a lens under the surface sees the
  underwater world (no fog needed: push the scene fog far away while under), and caustics drift on the bed.
  Clear mountain stream: abs (0.48, 0.17, 0.15), col #1f5652; murkier rivers: raise abs. steps = depth bands (12-14).
- `new WaterSurface(root, w, d, centre)` + `surf.update({ top, hor, sunDir, flow, t, port, deep })` +
  `surf.setObstacles([[x, z, r, k], ...])` (V-wakes behind blades, rocks, posts). Above: stepped fresnel, rare sun
  glints, sparse foam flecks; below: Snell's window (bright, the world above seen through it), total internal
  reflection outside it (a dim stepped mirror colour `deep`).
- `Shafts` for light shafts when the lens is under. Over-under shots: lens 1-2 cm above the surface, `port: true`,
  plus a meniscus strip on the waterline (Blades.tsx). Sky, glints and foam stay on the world-pixel grid (PX_M).
- Build the bed as real terrain (0.09 m voxels in and near the channel) and dress it: pebbles, boulders, submerged
  rocks. A flat bed under clear water looks empty.

## 2D assets -> voxels (Kenney packs and other 2D references)
The 2D packs used so far are bundled in `assets/kenney/` (Kenney tiny-battle, tiny-ski, tiny-dungeon, rpg-urban, mini-dungeon, tiny-city,
tiny-factory, tiny-farm, desert-shooter, tiny-town, roguelike-modern-city, roguelike-indoors). They are REFERENCES:
what ends up on screen is always a voxel model in our palette. (Kenney is CC0, so converting is allowed; credit optional.)
The packs ship in this repo as their original zips (`assets/kenney/<pack>.zip`, each with Kenney's License.txt);
`python assets/unpack.py` (run by `setup_project.mjs`) unzips them to `assets/kenney/<pack>/`, and setup also copies them to `D:/remotion-shorts/assets/kenney/<pack>/` (outside `public/`, so bundles do not copy them). The
manifests in `templates/vox/` point at the repo copy (`"root": "../../assets/kenney/..."`, relative to the manifest).
A NEW pack: kenney.nl blocks scripted downloads, so download it by hand, save it as `assets/kenney/<pack>.zip`, run
`python assets/unpack.py` and convert it.
1. **Index** a pack: `python templates/scripts/img2vox.py index assets/kenney/<pack> <tmp>/<pack>_index.png`
   (numbered contact sheet of every single tile; packed sheets are skipped).
2. **Choose and assign modes** in a manifest `templates/vox/<pack>.json` (format: `templates/vox/_example.json`):
   - `inflate`: side-view things (trees, bushes, cacti, crates seen from the front, vehicles, rocks). Depth grows
     with distance from the silhouette, so shapes come out rounded. `scale 2` for anything taller than a person.
   - `slab`: flat things (fences, signs, doors, banners, wall pieces). Use `depth 1-3`.
   - `lathe`: round things (barrels, pots, bottles, lamps, columns, round crowns). Put light pixels in `emissive`.
   - `floor`: top-down tiles (roads, floors, rugs, farmland). Use `relief 1-2` to raise bright pixels.
   - Top-down 3/4 BUILDINGS from these packs do not convert well: use them as layout and colour references and build
     the building with `desert.ts`-style builders (add new builders per theme: farm, dungeon, city).
3. **Convert:** `python templates/scripts/img2vox.py batch templates/vox/<pack>.json D:/remotion-shorts/public/pixel/vox/<pack>`
   (copy the result into `assets/vox/<pack>/` too, so the repo keeps the library).
   This writes `<name>.json` plus a `<name>.png` isometric preview and `_sheet.png`. Check the sheet before rendering.
   - Colours snap to `palette.ts` (Lab distance, lightness weighted 0.6). Use `--keep-colors` / `"keep": true` only for
     a deliberate exception. If a pack's colour never maps well, add a ramp to palette.ts; don't keep its colours.
   - Dark 2D outlines are stripped (on voxels, the shading and AO draw the edges): the dark band along the
     silhouette, up to `thick` px deep (default 2: Kenney tiny packs draw 2 px outlines; a 1 px-only stripper left
     them all and turned barrels black), filled from the nearest light colour. `"outline": "keep"` for art whose
     dark edge pixels are real details.
   - Interior dark contour lines use SOFT INK (default): the body takes the surrounding colour and only the front/back
     surface shows the line, as a darker step of that ramp (selout, like our sprites). Without it, inflate extruded
     Kenney's branch/rib/crack lines into black slabs. `"ink": "keep"` for solid ink.
   - Hues our palette lacks: top-level or per-item `"map": {"#7bd8c4": "green"}` sends that source colour to a ramp
     (nearest lightness). The desert-shooter pack's teal plants snapped to water blue without it.
4. **Use:** load the models OUTSIDE the ThreeCanvas with `loadVox(names.map(n => staticFile("pixel/vox/<pack>/" + n + ".json")))`
   plus delayRender (DesertTest.tsx `useConverted`), then `VoxelGrid` -> `place()` / `stamp()` into bigger grids.
   - Loading inside the canvas rendered BLANK stills: Remotion screenshotted before the scene redrew.
   - Scale: 1 source pixel = 1 voxel = 0.09 m. A 16 px Kenney tile is 1.44 m at `scale 1`; use `scale 2` for trees and big props.
- **Converted library (2026-11-08): 309 models, 12 packs, bundled in `assets/vox/<pack>/`** (no conversion needed after
  cloning: `setup_project.mjs` copies it to `D:/remotion-shorts/public/pixel/vox/`), manifests in
  `templates/vox/<pack>.json`, list in `public/pixel/vox/index.json` (written by every batch run).
  desert-shooter 19, tiny-town 18, mini-dungeon 28, tiny-dungeon 22, tiny-farm 38, tiny-city 17, tiny-factory 22,
  tiny-battle 19, tiny-ski 18, rpg-urban 38, roguelike-modern-city 51, roguelike-indoors 19. Index sheets of the
  source packs: `references/kenney-index/idx_*.png` / `props_*.png` (props-only pages for the big packs).
- **Check a pack in the engine:** `VoxGallery.tsx` (sandbox `src/sandboxes/voxgallery`, comp `VoxGallery`, inputProps
  `{"pack": "tiny-farm"}`) lays every model out on sand in the real lighting with a villager for scale. Stills:
  `references/ours/gallery/<pack>_0.jpg`.
- **3D packs (mini-dungeon):** `mode: "mesh"` voxelizes a textured .obj (colormap texture), `res` = voxels per model
  unit (default 24: a Kenney tile = 2.16 m, wall 2.4 m, barrel 1 m). Characters skipped: our people are sprites.
- **Per-pack fixes that were needed:** teal plants (desert-shooter, rpg-urban) and pale-blue snow (tiny-ski) need `"map"`
  to green / white, otherwise they snap to water blue (and soft ink then steps them to saturated blue).
  roguelike-indoors is one packed sheet: `crop` per tile at 17 px pitch, plus `"pitch": 17` for multi-tile crops
  (without it a 1 px gap splits pianos and mirrors). Objects split across tiles: `"src": ["a.png", "b.png"]`.
- **What does NOT convert (dropped or reference-only):** top-down vehicles and furniture (tiny-city cars, rpg-urban
  front-view car/bus/truck, indoor beds and tables): they come out as slabs. Build those with builders like desert.ts.
  Animals and people: never voxels, they are pixel sprites.
- **SMALL ITEMS RULE (chosen 2026-11-08 after a side-by-side test; comparison: `references/ours/ours_item_scale_compare.jpg`, result:
  `ours_item_rule_mix.jpg`):** give small things a true `"size"` (m, long side) in the manifest.
  - Resting in the world (tables, shelves, ground): the voxel model at true size (JSON `"s"` -> `VoxelGrid.scale`,
    applied by `grid.object()`; finer voxels than the world, keeps shape and lighting).
  - Held by a character: the pixel sprite `<name>.item.png` at the characters' pixel size (ink outline), via
    `items.ts` (`loadItems`, `heldObject`, `placeHeld`, hand position from `handPx` = drawChar's hand).
  - BUT if img2vox marks the sprite unrecognisable (`sprite.ok = false`: under 8 px of art inside the outline or under
    3 colours: produce, potions, bottles, candles, buckets...), the character holds the true-size voxel model instead.
    Tools and weapons (sword, axe, hammer, shovel, scythe, shield) pass as sprites.
  - Rejected: native size (a 16 px carrot = 1.4 m), and resampling to the world grid (img2vox `fit`; a carrot and a
    tomato become 2-3 indistinguishable blocks).
  - `ItemTest.tsx` (sandbox `src/sandboxes/itemtest`, inputProps `{"mode": "now|scaled|grid|sprite|mix"}`) renders
    all of these.
- First proven on our own stand-in 16 px sprites (`references/ours/ours_img2vox_test_sheet.png`, in the scene:
  `ours_desert_converted_f60.jpg`): barrel (lathe), tree and cactus (inflate x2), sign (slab), lantern (lathe +
  emissive), cobbles (floor). Before outline stripping the barrel's whole surface came out outline-black.
- Placement: re-check every converted prop against each shot's camera. A sign and a lantern placed at the stall
  blocked the end two-shot and had to move.

## Building the look (do this before the first real short)
The earlier cartoon look reached its scores because it was measured against references first. Do the same here:
1. **Collect references** (private study only): 20-40 stills of the pixel-in-3D look you are aiming for,
   into `references/frames/`, and contact sheets into `references/sheets/` (`sbs_sheet.py` makes side-by-sides).
2. **Measure** with one agent per topic, numbers not adjectives, into `references/reports/`: `sprites.md` (sprite
   height in sprite px, outline colour/width, head:body ratio, shading direction, frame rates), `palette.md` (colour
   count, ramp hue shifts, saturation), `texels.md` (sprite px vs world texel size, tile sizes), `depth.md`
   (tilt-shift strength per shot type, fog), `lighting.md`, `motion.md` (camera speeds, sprite anim fps), `grade.md`.
   Shared brief in `references/reports/CONTEXT.md`. Then fill `references/STYLE_BIBLE.md`.
3. **Tune** `palette.ts`, `PX_M`, `sprite.ts` proportions, `pixtex.ts`, `lights.ts`, lens and grade to the reports,
   using the look-match loop (below).
   Owners for the pixel engine: cam = story.ts; world = world.ts, lights.ts, shade.ts, grade.ts; mat = pixtex.ts,
   build.ts, palette.ts; char = sprite.ts, cast.ts, spriteshade.ts; post = Bridge.tsx, lensblur.ts, pixelate.ts.
4. **Port the engine.** `world.ts` / `cast.ts` / `build.ts` still call the cartoon `toon.ts` / `paint.ts` / `cardShade`.
   Switch them to `sprite.ts` / `pixtex.ts` / `spriteMaterial` (cast.ts: the Pool's Req draws with a Pen; give it a
   `charFrame` texture instead) and drop `toon.ts`, `paint.ts`, `cardshade.ts`, `ink.ts` once nothing imports them.
   Record the final look values here.

### Look-match loop (reuse for any "make it look like X" pass)
1. Measure the target into numbers (reports above), never adjectives.
2. Split the engine by owner (cam, world, mat, char, post). Each owner works in its own sandbox: a copy of the short
   in `src/videos/<name>_<owner>/` with its own entry `src/sandboxes/<n>/index.tsx`, so passes never collide.
3. Each owner renders stills (`pixel-stills.mjs` with `PIXEL_ENTRY`), makes side-by-sides with `sbs_sheet.py`, and
   iterates until its numbers match.
4. Merge the owners' changes into the real short, render the same frames, and send 1-3 side-by-sides to an Opus max
   verifier for a ≤200-word verdict. Repeat from 2 for whatever it flags.
5. Sub-agents can't write report files in this harness: ask them for a ≤150-word final message and save it yourself
   to `out/<name>/<n>/REPORT.md`.

## General gotchas (render, disk, tooling)
- **Disk:** every Remotion bundle copies `public/` into the temp folder (`remotion-webpack-bundle-*`) and never
  deletes it; a full system drive kills renders with ENOSPC. Always render with `REMOTION_TMP=D:/remotion-tmp`
  (`pixel-stills.mjs` and `render_short.sh` set TEMP/TMP from it). When a project is finished and nothing is
  rendering, delete its `remotion-webpack-bundle-*` and `puppeteer_dev_chrome_profile-*` folders there (ask first).
- In JS strings write `"D:/remotion-tmp"`, never `"D:\remotion-tmp"` (`\r` becomes a carriage return).
- 8 GB RAM: render with `--concurrency=1 --timeout=180000`. Stills at 0.5 take 1-8 s each after a ~40 s bundle.
- Remotion writes a silent audio track: always mux with `-map 0:v:0 -map 1:a:0`.
- R3F clamps dpr to ≥ 1, so `--scale 0.5` stills still render a 1080x1920 buffer: pixel-sized post parameters must
  scale with output height / 1920, not with dpr.
- Scratch `.ts` files inside `out/` break `tsc`: name them `.txt`.
- Crossfades: check that the outgoing and incoming shots both exist over the whole overlap.
- Film grain bloats the file (2.5 % grain: 910 MB instead of ~250 MB) and turns to mush on YouTube: keep it off.
- Props closer than ~2 m to a lens become huge cut-off blobs at the frame edge; re-check near props whenever a camera moves.
- Serious beats (deaths, tragedies, real victims): no slapstick poses, no comic faces, no gunfire SFX. Keep the lens
  far away and let music drop to wind. Combat that the story is about may be shown and heard (house rule "Violence"),
  never gore and never blood.

## Pixel gotchas
- **Mixed pixel sizes** (a sprite scaled up next to one at `PX_M`) break the look at once. Bigger things get more
  pixels (`treeTex` is 64x96), never a bigger `PX_M`. Squash and stretch too: `crouch` / `stretch` move whole pixels,
  never scale the billboard.
- **Mipmaps / linear filtering** blur sprites to mush. Every pixel texture goes through `crisp()` (sprite.ts).
- **Non-integer repeats** cut a tile mid-pattern at an edge; fine on the ground, ugly on a facade: size facades in
  whole tiles (`facadeTex(key, wTiles, hTiles)` and a box of `wTiles * TILE_M`).
- **Distant shimmer:** nearest filtering without mipmaps sparkles on far ground. Fog, lens blur and keeping big flat
  areas within ~60 m hide it. If a wide aerial must be sharp, give far tiles a mipmapped copy.
- **Sprite lighting gradients** smear pixel clusters: spriteshade.ts only tints and steps; do not port cardshade's rim.
- **Billboards at grazing angles** (top-down cameras) flatten to slivers: keep the camera below ~45° elevation on
  featured characters, or tilt sprites back slightly toward the lens.
- `getImageData` warnings in the browser log from pixtex.ts are harmless (one read per facade).
- `PixelPen.outline()` needs a 1 px empty border around the drawing; keep art off the edge rows/columns.
