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
