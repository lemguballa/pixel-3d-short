# Pixel 3D style bible (TO FILL)

Fill this from `reports/*.md` once the references are collected and measured (SKILL.md, "Building the look").
Every line should be a number or a rule that can be checked on a still, not an adjective.

## Reference 1: "Voxel Desert Town" (studied 2026-11-07, chosen as the base style)
Source: https://maxparata.itch.io/voxel-desert-town (MagicaVoxel models by Max Parata, CC BY-ND 4.0).
The original pack (9 buildings, `.vox` + `.obj`, unmodified) is bundled in `assets/voxel-desert-town/` for study.
We take the STYLE only and build our own buildings in code (`templates/pixel/desert.ts`). We never recolour, re-voxelize
or edit the pack's models, and never share modified versions (ND forbids them; the unmodified pack may be shared with
credit, which is how it is bundled here). If a short ever uses the pack's models as they are,
credit "Max Parata" in the description.
Traits taken (first pass, by eye from the store renders, not measured yet; the bundled `.vox` files allow exact measurements):
- **Voxels, not tiles:** buildings are cube-built geometry; the pixel look comes from the voxel grain. Ours: VOX = 0.09 m (2 sprite px).
- **Walls:** warm sand adobe, mostly one calm tone, rare darker blotches, lighter top rows; stones stick out 1 voxel
  in 2-5 x 1-3 clusters; occasional chipped holes.
- **Wood:** near-black brown door frames standing proud of the wall, plank doors recessed 2-3 voxels, beam ends (vigas)
  poking through the walls in a row under the parapet, wooden loggias and balconies with railings.
- **Accents:** red / orange cloth fringes of uneven length under loggia roofs and awnings; thin red vertical stripes
  beside doorways; small warm lamps beside doors (the only bloom sources).
- **Shapes:** tall narrow towers with a smaller cupola room on top, low wide houses, flat roofs with crenellated parapets.
- **Light:** soft, warm, strong ambient occlusion in corners and under ledges, long soft shadows, beige backdrop.
- **Camera:** store renders are near-isometric (long lens, high 3/4 view). Ours: fov 22-28, elevated diorama views + tilt-shift.
Open questions for the measuring pass: exact voxel size relative to a door, AO strength, wall tone spread, palette count.

## Sprites
- Character height (sprite px, adult / kid):
- Outline: colour, width, inner lines yes/no, selout yes/no:
- Head : body ratio:
- Shading: light direction, ramp steps used on skin / cloth:
- Animation: walk frames, anim fps, idle breathing yes/no, blink length:

## Palette
- Total colours on screen (median / max):
- Ramp hue shift dark -> light (degrees):
- Saturation (lit C* p90), darkest value (non-ink p5):

## World
- World texel size vs sprite pixel (ratio):
- Tile size (px), outlines on geometry yes/no:
- Sky: top / horizon colours, clouds (sprite / painted / none):

## Depth and light
- Tilt-shift cInf per shot type (px at 1080):
- Fog near / far, colour:
- Shadows: hard / soft, colour:
- Bloom sources:

## Camera and motion
- Glide speeds, hold creep, cut rate:
- Camera elevation range on characters:

## Script formula
- As SKILL.md step 2 (beat formula) unless the references show otherwise.

## Reference 2: Interior Voxel Pack (lepyoshka, Unity Asset Store 111252), studied 2026-11-08
Paid asset under the Unity Asset Store EULA: study only. We never buy-and-import, copy, trace or recolour its models;
our own builders live in `templates/pixel/interior.ts`. Only one public screenshot (516 x 389) was measured.
- Subject: a cutaway room diorama (two walls + floor, open toward the camera), high 3/4 long-lens view, dense props.
- Palette (16-colour median cut): mahogany #591a14 / #5e2a1c / #7d2b1d, brick-red plush #bb342e, mustard #dfb965,
  Christmas green #349836 / #22492d, cream walls; low key overall. Shadows are warm, desaturated grey-brown
  (#473d39, #4d4541), NOT violet (our desert shade is violet).
- Surfaces carry patterns drawn into the voxels: diamond-motif textiles in red + mustard (the loft deck is the hero
  surface), sparse dotted cross-stitch diamonds on plain cream wallpaper, striped quilt.
- Detail by 1-voxel relief: frames, mullions, drawer fronts, skirting and crown trim stand proud or sink in.
- Render: soft MagicaVoxel-style light, strong contact AO, glowing lamp, mild tilt-shift, dark warm backdrop.
- Voxel size is close to ours (sofa ~22 voxels wide), so our 0.09 m grid stays.
Result: `references/ours/ours_interior_vs_ref.jpg` (left: reference, right: ours).
