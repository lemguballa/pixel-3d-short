# Finished shorts (full source)

The full-length shorts made with this skill, as working examples. Audio files (voice takes, stems, mixes) are
not included; everything needed to rebuild them is: scene code, word timings, voice plan, sound script, notes.
Stills sheets and the final 1 fps overview of each are in `references/shorts/<name>/`.

| Folder | Short | Model for |
|---|---|---|
| `emu/` | "The Emu War" (71 s) | **the reference short** (look, pacing, process); comedy, animals |
| `yamaguchi/` | "The Man Who Survived Both Atomic Bombs" (72 s) | a multi-location short; serious history |
| `dancing/` | "The Dancing Plague of 1518" (72 s) | a European old town; crowds that do something |
| `weinsberg/` | "The Women of Weinsberg" (72 s) | the camera-move budget and fluid character motion (2026-11-12 rules); a procession; the piggyback carry |
| `spurs/` | "The Battle of the Golden Spurs" (70 s) | a battle under the Violence rule (no gore, no blood); horses and riders; a field with water channels |
| `blades/` | "Masamune vs. Muramasa" (72 s) | a legend; translucent water, underwater and over-under shots; a Japanese score (in / yo scales, koto, shakuhachi) |
| `nobody/` | "Nobody" (72 s) | a myth; pixel-font pop-ups (tags, speech bubbles), actions on their words, a giant sprite, sheep, a cave interior, a Greek score (lyre, aulos) |
| `icarus/` | "Daedalus and Icarus" (74 s) | a myth + a physics twist + a modern callback; winged flyers, the sun as a subject, the sea; a Greek-coloured score (its `AegeanKit.tsx` also needs `templates/pixel/outback.ts` + `kamakura.ts`) |
| `ronin/` | "The 47 Ronin" (72 s) | a grave true story whose deaths are never shown; night snow and lanterns; an eight-set world (castle corridor, garden, castle gate, Kyoto street, mansion raid, bridge, temple, road); its `EdoKit.tsx` kit sheet |
| `neptune/` | "Operation Neptune Spear" (68 s) | a modern raid told from a user brief under the Violence rule (the killing = a cut to black and a radio call); night-vision green post effect (`nvg.ts`), an amber pixel countdown that morphs into text, a radio waveform from the voice, a tabletop scale model of a set; a restrained thriller score (pulse that builds, full silence) |
| `button/` | "The Second Button" (76 s) | a gentle everyday story from a user brief; a small object as the hero (fine voxel close-ups of a jacket, buttons and hands), school uniforms, a film on a cinema screen, a cover composition (`ButtonCover`); light piano and plucks |

## Where each part goes in the Remotion project (`<project>`, e.g. `D:/remotion-shorts`)
| In the example | Copy to |
|---|---|
| `<name>/src/*` | `<project>/src/videos/<name>/` (scene + the engine files it was built with) |
| `<name>/sandbox/index.tsx` | `<project>/src/sandboxes/<name>/index.tsx` |
| `<name>/project/*` | `<project>/projects/<name>-short/` (SCRIPT.md, NOTES.md, make_timing.py, voice/, audio/) |

The Python scripts find `<project>` from their own location (override with `REMOTION_PROJECT`). To re-render, you
need a voice: copy `<project>/assets/voice/ref_bm_george.wav` (the house narrator) to `voice/ref.wav`, run the voice steps (SKILL.md step 3), then `make_timing.py`, the
audio script, and `render_short.sh <name> <CompId> src/sandboxes/<name>/index.tsx`. Comp ids: `EmuShort`,
`YamaguchiShort`, `DancingShort`, `WeinsbergShort` (kit sheet: `WeinsbergKit`), `SpursShort`, `BladesShort`, `IcarusShort` (kit sheet: `AegeanKit`), `RoninShort` (kit sheet: `EdoKit`), `NeptuneShort`, `ButtonShort` (cover: `ButtonCover`). The emu folder also has `sheet.py` (stills contact sheet); dancing has
`shot_frames.py` (one frame per shot) and `sheet.sh`.
