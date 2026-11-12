# "The Battle of the Golden Spurs" (1302): notes (2026-11-12)

70.2 s, 1080x1920, 15 shots (3 iso). Comp `SpursShort`, entry `src/sandboxes/spurs/index.tsx`, code
`src/videos/spurs/Spurs.tsx`. Delivered in `out/spurs/`: `spurs_no_voice.mp4`, `spurs_voice.wav`, `spurs_full.mp4`.
Made end to end without questions (the user auto-approved the script). First short under the "Violence" house rule:
the charge and the falls are shown; no wounds, no blood, no bodies; the aftermath is an emptied field.

## World
- FIELD: marsh terrain at 0.18 m with the brook and two dug ditches carved in (water plane in the brook, peat ditch
  bottoms), the meadow planes AROUND the terrain (not over it), the Flemish line (two ranks, 54 men from 20 militia
  looks), Kortrijk behind them (strasbourg wall, gate, chapel), the French camp beyond (swabia pavilions, banners),
  dusk debris (helms, shields, lances, a fallen banner, a riderless horse grazing).
- GREEN: a skittles lane (planks, a mud patch, pins, a ball). CHURCH: the spur wall between nave bays, a single spur
  on a peg. CHEXT: the church outside in 1382, a handcart, a chest.
- New: `horsesprite.ts` (horse + rider, 64 x 64, side / front / back, walk + gallop, caparison, lance up / couched,
  graze / down), `flanders.ts` (spur, spurWall, churchBay, skittleLane, skittlePin, ball, helmDown, shieldDown,
  lanceDown, bannerDown, chest), sprite.ts hats `kettle`, `greathelm`, Look `apron`, `weapon` (goedendag, pike, spade).

## Camera plan as made
hook push-in | fieldIso drift | column follow (along the column) | line truck | goodday crash zoom 1.6x (accent) |
laugh arc 28 deg | ditchIso orbit 22 deg | charge follow from ahead-side (the wedge in depth) | crash push-in +
impact shakes on the falls (accent) | advance dolly forward | skittles iso drift (looking down the lane) | after slow
pull-back | church crane up the spur wall | spur rack focus + creep | return push then pull-back (chain).

## Problems found and fixed
1. **A ground plane covered the carved brook and ditches** (stills round 1: the iso shots showed no trenches). The
   meadow is now four planes around the terrain grid (the DON'T REPEAT rule "ground planes never cover another surface").
2. Neon meadow (grass[2] + wheat[2] in 2x2 clusters): now grass[1] / moss in single texels.
3. The column and the charge showed one horse: a vertical frame cuts a column that runs across it. Lenses now look
   nearly along the column / from ahead-side so the line recedes behind the lead.
4. A knight's back filled the crash lens at the start: lens moved back, horses start nearer the ditch.
5. Skittles from the side showed only a corner of the lane: the iso now looks down the lane.
6. The spur model lay flat (read as a line) and a big peg filled the close-up: stood upright, small peg, less blur.
7. 1382: the cart first rolled toward the lens with a soldier in front of it; now it rolls away along the road. Render
   v1 QA: the soldiers and the chest teleported to the cart at the loading moment (frame 2010): they now carry it to
   the cart's tail, the chest lifts on, and the push starts from their arrival (computed in the shot clock: a first
   try compared the shot-clock arrival with the global clock and threw the cart out of frame).
8. Sound: built with the Weinsberg lessons (no gated textures, rounded transients, nothing screechy); per-shot checks
   (energy above 4 kHz, transients per second) clean except the column's walking hooves (intended rhythm, softened).
9. A front-view goedendag was hidden behind the head: drawn just outside the head's width.

## Voice
cfg 0.3 from the start (lesson from Weinsberg): 2.54 w/s on the first pick, 0 word errors; pick-time tempo 0.9-1.1 by
feeling: 68.5 s of voice, 70.2 s video. "Kortrijk" spelled "Kortrike", "goedendag" spelled "goodendahg" in plan.json.

## Sound
`audio/spurs_audio.py`: summer field (wind, larks), murmurs, hooves (walk, then gallop + a low rumble), wordless shouts,
splashes, clanks and whinnies at the ditch (nothing gory), a spade in wet earth, the skittles ball on planks and its mud
plop, dusk wind and crows, the church (room tone, spurs clinking on pegs), the cart's wheels. Score in G Dorian: tabor
march, a reed tune for the townsmen, a driving pulse for the charge that stops dead at the first fall, a grave drone at
dusk, a warm chord in the church, a deadpan two-pluck sting on "and took the spurs home". mix_check passes.

## Review 1 (user)
- "0:06 - 0:10 the front view of the knight on their horses look weird": the front view drew the rider only above
  the saddle line cut at the helm, so his helm sat where the horse's head belongs, the head was painted over, and two
  thick legs read as trousers. Redrawn in `horsesprite.ts`: rider's upper body behind a long ink-bordered horse head
  (coat colour, cloth hood with the band), his legs down both flanks, four thin legs; back view: his thighs no longer
  point at the lens, the tail sits over the cloth. Previewed as a sheet, checked in stills (column, charge), re-rendered.

## Review 2 (user)
- "0:40 - 0:47 the bowling ball seems to have the wrong center point ... bouncing instead of rolling": the voxel ball's
  origin was the centre of its base, so rotation.z swung it around its contact point. Mesh offset by -BALL_R inside
  the group, group lifted by BALL_R, roll = -distance / BALL_R. Checked in stills across the roll, re-rendered.
