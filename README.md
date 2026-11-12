# Pixel 3D Shorts (Claude skill)

A self-contained Claude skill (it grew out of an earlier cartoon-style short skill, but needs nothing from it). It makes 55-70 s vertical animated story shorts in a
"pixel sprites in a 3D world" style: pixel-art characters and pixel-tiled buildings in a lit 3D diorama with real
shadows, fog, tilt-shift lens blur, gliding cameras, voice narration, synthesized music and SFX. Everything is rendered
with three.js inside Remotion on your own PC, with no AI video generator.

Status: the full pipeline (story, voice, sound, render, QA, delivery) is in `SKILL.md` and runs from this repo alone:
the starter clip in `templates/starter/` goes from script to the three delivery files with only the files here.

## What's inside
| Path | What it is |
|---|---|
| `SKILL.md` | The skill: the whole pipeline (steps 1-11), the pixel rules, gotchas, the look-building plan |
| `templates/pixel/` | The engine (copied from the bridge short) plus the pixel modules: `palette.ts`, `sprite.ts`, `pixtex.ts`, `spriteshade.ts`, `pixelate.ts`, `voxel.ts` + `desert.ts` (voxel buildings), and the `PixelTest.tsx` / `DesertTest.tsx` demo scenes |
| `templates/audio/` | Synthesized sound: SFX, music, the mix with ducking and loudness (unchanged) |
| `templates/scripts/` | Project setup (`setup_project.mjs`), final render + delivery (`render_short.sh`), voice, QA, mix check, voice swap, stills (`pixel-stills.mjs`), sprite-sheet preview (`sprite_sheet.ts/.py`) and the 2D-to-voxel converter (`img2vox.py`) |
| `templates/vox/` | Conversion manifests, one per asset pack: all 12 Kenney packs (309 voxel models, CC0, used as references) plus `_example.json` |
| `templates/pixel/VoxGallery.tsx` | Engine check of one converted pack (inputProps `{"pack": "..."}`); sandbox entry `templates/sandbox_voxgallery_example.tsx` |
| `templates/pixel/items.ts` + `ItemTest.tsx` | Small items: true-size voxels in the world, pixel sprites in hands (voxel fallback when a sprite is too small to read) |
| `templates/pixel/interior.ts` + `InteriorTest.tsx` | Cozy voxel interiors (style study 2): cutaway room, loft bed, sofa, rugs, shelves, lamps, plus the INTERIOR light preset |
| `templates/pixel/weather.ts` + `WeatherTest.tsx` | Sky and weather (pixel clouds, presets from clear to storm, lightning, cloud shadows) and ambient particles (rain, snow, dust, fireflies, embers, leaves...) |
| `templates/pixel/scatter.ts` | Ground dressing: rocks, grass tufts, flowers, ferns, twigs, shrubs, reeds, in biome kits, instanced |
| `templates/pixel/tropics.ts` + `TropicsKit.tsx` | Philippines 1944-74 kit (Onoda): coconut palm, banana, bamboo, rainforest tree, lean-to, nipa hut, campfire, boat, planes, tent, loudspeaker, Philippine flag, ceremony wall; kit sheet next to approved pieces |
| `templates/pixel/siberia.ts` + `deersprite.ts` | Siberia 1908 kit (Tunguska): conifers, fallen trunks, stripped poles, log izba, chum, jetty, observatory, reindeer |
| `templates/pixel/cams.ts` | The two camera grammars, `eyeView()` and `isoView()`, plus the camera-move library (arc, path, crane, dolly zoom, whip, handheld...); Claude picks per shot within a restraint budget (rules in SKILL.md) |
| `templates/pixel/motion.ts` | Character timing: stride-locked eased walks, three-quarter turns, anticipation and settle, jumps, falls, idle breathing, talking |
| `templates/pixel/carry.ts`, `swabia.ts` | The piggyback carry sprite; the Swabia 1140 kit (hilltop castle and ruin, gate leaves, pavilions, banners, brazier, vine rows) |
| `templates/pixel/horsesprite.ts`, `flanders.ts` | Horse + rider sprite (walk, gallop, caparison, lance); the Flanders 1302 kit (spurs, spur wall, church bay, skittles, battle debris, chest) |
| `templates/pixel/japan.ts` | 1940s Japan voxel kit: town houses, office block, shipyard, railway + train, office/home props, paper crane, mushroom cloud |
| `templates/starter/` | **Start here for a new short**: the finished salty clip (scene, timing, voice plan, sound script, notes) |
| `examples/` | Full source of the three finished shorts (Emu War = the reference short, Yamaguchi, Dancing Plague) |
| `assets/` | Everything needed, bundled: the 12 Kenney source packs (CC0, as zips; `assets/unpack.py` unzips them), the converted voxel library (309 models), held-item sprites, and the Voxel Desert Town reference pack (CC BY-ND, credit in `assets/voxel-desert-town/CREDITS.md`) |
| `references/` | `STYLE_BIBLE.md`, `shorts/` (stills sheets + final overviews of the three shorts), `ours/` (engine tests, pack galleries), `kenney-index/` (numbered tile sheets of every pack) |

## Install
Tested on Windows 11 with an NVIDIA GPU (8 GB). Keep the big folders on a drive with space. The paths below
(`D:/remotion-shorts`, `D:/venvs/chatterbox`, `D:/hf-cache`) are examples: use any folders, and read them that way in
SKILL.md too.

1. **Skill:** copy this folder to `~/.claude/skills/pixel-3d-short/` (leave out `.git`).
2. **Tools:** Node 20+, Python 3.11+, Google Chrome (renders use it with `--gl=angle`), and ffmpeg on PATH
   (`winget install Gyan.FFmpeg`, then open a new terminal).
3. **Python packages** (main Python): `pip install numpy scipy pillow soundfile faster-whisper`.
4. **Voice venv** (Chatterbox TTS, separate because it pins torch):
   ```
   python -m venv D:/venvs/chatterbox
   D:/venvs/chatterbox/Scripts/python.exe -m pip install torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124
   D:/venvs/chatterbox/Scripts/python.exe -m pip install chatterbox-tts "setuptools<81"
   setx HF_HOME D:\hf-cache
   ```
   (`HF_HOME` keeps the model weights, several GB, off C:. No NVIDIA GPU: install torch without the cu124 index; it runs on CPU, slowly.)
   Optional, only to remake the narrator clip (`assets/voice/ref_bm_george.wav` ships ready): a Kokoro venv with
   `pip install kokoro-onnx soundfile` plus the model files; see `templates/scripts/make_ref.py`.
5. **Remotion project:** `node templates/scripts/setup_project.mjs D:/remotion-shorts`. It creates the folders,
   installs the pinned Remotion / three.js / `@react-three/postprocessing` 3.0.4 packages, copies the scripts and
   installs the bundled assets (Kenney packs, the converted voxel library, item sprites).
6. **Assets:** nothing to download. The Kenney packs and their voxel conversions ship in `assets/` and step 5
   installs them; to add a new pack see `assets/README.md`.
7. In Claude Code, say: *"Use the pixel short skill and make a short about …"*.

**Check the install** with the starter clip: follow `templates/starter/README.md`, then
`bash scripts/render_short.sh salty SaltyShort src/sandboxes/salty/index.tsx` from `D:/remotion-shorts`.

## License
The code and docs are MIT (see `LICENSE`). Bundled third-party assets keep their own licenses: Kenney packs CC0
(`assets/kenney/*/License.txt`), Voxel Desert Town by Max Parata CC BY-ND 4.0 (`assets/voxel-desert-town/CREDITS.md`).
See `assets/README.md`.
