# Pixel 3D Shorts (Claude skill)

The pixel-art sibling of the cartoon-3d-short skill. It makes 55-70 s vertical animated story shorts in a
"pixel sprites in a 3D world" style: pixel-art characters and pixel-tiled buildings in a lit 3D diorama with real
shadows, fog, tilt-shift lens blur, gliding cameras, voice narration, synthesized music and SFX. Everything is rendered
with three.js inside Remotion on your own PC, with no AI video generator.

Status: the story, voice, sound and delivery pipeline is the proven one from cartoon-3d-short. The pixel look has a
working proof-of-concept scene; references and measured look values come next (see `SKILL.md`, "Building the look").

## What's inside
| Path | What it is |
|---|---|
| `SKILL.md` | The skill: what changes from the cartoon pipeline, the pixel rules, gotchas, the look-building plan |
| `templates/pixel/` | The engine (copied from the bridge short) plus the pixel modules: `palette.ts`, `sprite.ts`, `pixtex.ts`, `spriteshade.ts`, `pixelate.ts`, `voxel.ts` + `desert.ts` (voxel buildings), and the `PixelTest.tsx` / `DesertTest.tsx` demo scenes |
| `templates/audio/` | Synthesized sound: SFX, music, the mix with ducking and loudness (unchanged) |
| `templates/scripts/` | Voice, QA, mix check, voice swap, stills (`pixel-stills.mjs`), sprite-sheet preview (`sprite_sheet.ts/.py`) and the 2D-to-voxel converter (`img2vox.py`) |
| `templates/vox/` | Conversion manifests, one per asset pack: all 12 Kenney packs (309 voxel models, CC0, used as references) plus `_example.json` |
| `templates/pixel/VoxGallery.tsx` | Engine check of one converted pack (inputProps `{"pack": "..."}`); sandbox entry `templates/sandbox_voxgallery_example.tsx` |
| `templates/pixel/items.ts` + `ItemTest.tsx` | Small items: true-size voxels in the world, pixel sprites in hands (voxel fallback when a sprite is too small to read) |
| `templates/pixel/interior.ts` + `InteriorTest.tsx` | Cozy voxel interiors (style study 2): cutaway room, loft bed, sofa, rugs, shelves, lamps, plus the INTERIOR light preset |
| `templates/pixel/cams.ts` | The two camera grammars, `eyeView()` and `isoView()`; Claude switches between them per shot (rules in SKILL.md) |
| `templates/pixel/japan.ts` | 1940s Japan voxel kit: town houses, office block, shipyard, railway + train, office/home props, paper crane, mushroom cloud |
| `templates/starter/` | **Start here for a new short**: the finished salty clip (scene, timing, voice plan, sound script, notes) |
| `references/` | Empty skeleton for the pixel style study, plus `ours/` with the first proof-of-concept renders |

## Install
1. Copy this folder to `~/.claude/skills/pixel-3d-short/`.
2. You need [Remotion](https://www.remotion.dev/) with `@remotion/three` and `@react-three/postprocessing` 3.0.4, plus Node, Python 3 and ffmpeg.
3. In Claude Code, say: *"Use the pixel short skill and make a short about …"*.

## License
The code and docs are MIT (see `LICENSE`).
