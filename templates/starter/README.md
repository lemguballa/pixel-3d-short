# Starter for a new pixel short (copied from the first finished clip, "Why is the ocean salty?", 2026-11-08)

Start every new short from these files; they are the proven, complete path (scene, timing, voice plan, sound, mix).

| File | Copy to | Then |
|---|---|---|
| `Salty.tsx` | `D:/remotion-shorts/src/videos/<name>/<Name>.tsx` | rename the components; keep the structure: world class (constructor builds, `update(f, cam)` poses), `CAM` per shot, models loaded OUTSIDE the canvas, post chain |
| `timing_example.ts` | (generated) | written by make_timing.py as `src/videos/<name>/timing.ts` |
| `make_timing.py` | `projects/<name>-short/make_timing.py` | set the paths, VOICE_AT, END and the anchor words |
| `sandbox_index.tsx` | `src/sandboxes/<name>/index.tsx` | registers the compositions (fast bundles: only this video) |
| `voice/plan_example.json` | `projects/<name>-short/voice/plan.json` | one entry per line: text, exag, cfg, gap, tempo |
| `audio/short_audio.py` + `audio/dsp.py` | `projects/<name>-short/audio/` | set the paths, write the SFX/music events per shot; run, then mix_check |
| `SCRIPT_example.md`, `NOTES_example.md` | `projects/<name>-short/` | the formats to follow |

Also copy the engine files the scene imports from `templates/pixel/` (palette, sprite, spriteshade, voxel, shade,
lensblur, grade, cams, + builders you use: desert, interior, items) into `src/videos/<name>/`.
The scene still contains the salty-specific world (terrain heightmap, river, sea, rain, salt): replace it.

## Run order (from `D:/remotion-shorts`, after `setup_project.mjs`)
1. Write `projects/<name>-short/SCRIPT.md` and `voice/plan.json`; copy the narrator clip: `cp assets/voice/ref_bm_george.wav projects/<name>-short/voice/ref.wav`.
2. Voice takes (GPU venv): `D:/venvs/chatterbox/Scripts/python.exe scripts/voice_emotion.py takes projects/<name>-short/voice/plan.json projects/<name>-short/voice --n 4`
3. Pick + word timings: `python scripts/voice_emotion.py pick projects/<name>-short/voice/plan.json projects/<name>-short/voice`
4. Timing: `python projects/<name>-short/make_timing.py` (writes `src/videos/<name>/timing.ts`)
5. Stills of every shot: `REMOTION_TMP=D:/remotion-tmp PIXEL_ENTRY=src/sandboxes/<name>/index.tsx node scripts/pixel-stills.mjs out/<name>/x_ 0,100,200 0.5 <CompId>`
6. Sound + check: `python projects/<name>-short/audio/<name>_audio.py` then `python scripts/mix_check.py projects/<name>-short/audio` (must pass)
7. Render + deliver: `bash scripts/render_short.sh <name> <CompId> src/sandboxes/<name>/index.tsx`

Tested from a clean setup on 2026-11-10: steps 2-7 ran on the salty clip using only repo files. The Kenney tree
models are optional (missing ones are skipped). The music levels in `short_audio.py` were tuned to the original
take: with a new voice, re-tune the music level / duck depth (`dbg(-8)` near the end of the script) until mix_check passes.
