# Bundled assets

Everything the skill needs, so nothing has to be downloaded by hand after cloning. `templates/scripts/setup_project.mjs`
copies these into the Remotion project (existing files are kept).

| Folder | What | License | Installed to |
|---|---|---|---|
| `kenney/<pack>.zip` | 12 Kenney packs, the original zips as released (each contains its `License.txt`); `python assets/unpack.py` (run by setup) unzips them to `kenney/<pack>/` (git-ignored), where the manifests read them: desert-shooter-pack, mini-dungeon, roguelike-indoors, roguelike-modern-city, rpg-urban-pack, tiny-battle, tiny-city, tiny-dungeon, tiny-factory, tiny-farm, tiny-ski, tiny-town | CC0 (credit "Kenney, www.kenney.nl" is welcome, not required) | `<project>/assets/kenney/` |
| `vox/<pack>/` | The converted voxel library: 309 models made from the Kenney packs with `img2vox.py` and the manifests in `templates/vox/` (`<name>.json` model, `<name>.item.png` held-item sprite where one exists, `_sheet.png` preview of the whole pack, `index.json`; per-model preview PNGs are not kept: re-converting writes them again). `vox/test/` holds our own stand-in test models | CC0 sources, conversion MIT | `<project>/public/pixel/vox/` |
| `items/` | Held-item pixel sprites + `meta.json` (see `templates/pixel/items.ts`) | CC0 sources | `<project>/public/pixel/items/` |
| `voice/ref_bm_george.wav` | The house narrator's reference clip: a neutral 12 s read by Kokoro `bm_george`, cloned by Chatterbox (SKILL.md step 3). Remake with `templates/scripts/make_ref.py` | Kokoro-82M, Apache 2.0 | `<project>/assets/voice/` |
| `voxel-desert-town/` | "Voxel Desert Town" by Max Parata, the first style reference: 9 building zips (`.vox`, `.obj`/`.mtl`/`.png`, preview GIF), unmodified | CC BY-ND 4.0, see `voxel-desert-town/CREDITS.md` | not installed (reference) |

To add a new pack: download it by hand (kenney.nl blocks scripted downloads), save the zip as `kenney/<pack>.zip`, run `python assets/unpack.py`, write a
manifest in `templates/vox/<pack>.json` (`"root": "../../assets/kenney/<pack>/..."`) and convert it
(SKILL.md, "2D assets -> voxels"). Copy the result into `vox/<pack>/` so the repo keeps the library.
