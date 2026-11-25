# Assets for "The 47 Ronin" (step 4b): inventory, research, tells
Inventory from the SCRIPT.md picture column. Reused: `japan.ts` (jhouse town houses with kawara roofs, stoneLantern,
tatami), `kamakura.ts` (sugi cedar, roomWall fusuma wall, andon), scatter biomes `snow`, `town`, `dry`, the sprite
looks (`eboshi`, `hachimaki`, `kasa`, `topknot`, `collar`, `bandage`, `pack`, `weapon: "pike"`). Everything else was
missing and is new in `templates/pixel/edo.ts` + `sprite.ts` (kit sheet: `src/videos/ronin/EdoKit.tsx`, comp `EdoKit`,
stills in `out/ronin/kit/`).

| Asset | True size | Materials -> ramps | Tells (what makes it read at 5-20 px) |
|---|---|---|---|
| Black pine (kuromatsu) `blackPine` | 5-7 m | dark furrowed bark (dwood/basalt), needles (new ramp `kmatsu`) | a leaning, twisting trunk; branches reaching sideways ending in FLAT layered needle pads (garden pruning) |
| Cherry in bloom `sakura` | 5-6 m, crown wider than tall | dark bark, blossom (new ramp `sakura`: pale pink -> mauve shadow, never red) | short dark trunk forking low, a wide airy cloud of pale pink with dark limbs showing through |
| Pine Corridor `pineCorridor` | ~50 m long, ~3 m wide in reality | polished planks (wood), black lacquer frames (ink), gold leaf (mustard), painted pines (kmatsu), shoji (white) | fusuma painted with pines on a grid of gold-leaf squares; dark lacquer frames; shoji on the courtyard side |
| Ako castle gate `castleGate` + `castleWall` | gate ~11 m wide, ~6.5 m high | ishigaki granite (stone), white plaster (white/plaster), black boards (dwood), kawara (slate) | battered stone base of big irregular blocks; a white tower over a dark passage; dark tiled hip roof. Ako castle never had a keep (no tenshu) |
| Moat bridge `plainBridge` | ~12 m | planks (wood) | flat plank deck, low rails, posts into the water |
| Seppuku curtains `maku` | 1.7 m high, panels | white cloth on dark poles | white panels with seams hung from a rope between poles; an enclosure in a garden |
| Tatami mat `mat`, gift on a stand `giftBox` | 0.9 x 1.8 m; ~0.36 m | rush (thatch), cloth border (ink); lacquer (ink), white paper, gold cord | dark border band; a black stand with a white box tied with a gold cord |
| Kyoto teahouse `teahouse` | ~6.5 m frontage, 2 low storeys | dark wood lattice (koshi), plaster, indigo noren, kawara | a slatted lattice front glowing warm at night, a low upper storey with slit windows (mushiko-mado), a noren over the door |
| Paper lantern `chochin` | ~0.5 m | ribbed cream paper (lamp cells), black top/bottom | a glowing ribbed cylinder with dark caps |
| Bench `bench` | 1.6 x 0.6 m, 0.42 m | wood, cream cloth | low, wide, a cloth on top |
| Nagaya wall `namakoWall` | ~4.3 m high | namako tiles (new ramp `namako`: blue-black) in white plaster joints, white plaster, kawara | the diagonal lattice of dark square tiles with raised white joints on the lower half: the Edo mansion tell |
| Mansion gate `mansionGate` + `gateDoor` | 5 m wide, 3 m passage | dark posts and lintel, iron bands (grey), kawara | a heavy roofed gate in the wall line; two plank leaves with iron bands |
| Charcoal shed `charcoalShed` + `bale` + `shedDoor` | 2.3 x 1.8 m | weathered boards, straw bales (thatch) with black charcoal ends | a lean-to board shed with straw bales stacked inside (charcoal was sold in straw bales, tawara) |
| Ladder `ladder` | ~4 m | pale bamboo (thatch) | two rails and rungs against the wall |
| Gorinto `gorinto` (Asano's grave) | ~1.9 m on a stepped base | grey granite, lichen (moss) | five stacked shapes: cube, sphere, pyramid roof, half-moon, jewel |
| Graves `graveStone`, tablets `sotoba`, `incenseHolder` | ~1.1 m; ~1.5 m; ~0.5 m | granite; weathered wood (silver, kept dark so they don't read as a fence); stone + ash | square shafts on low bases in rows; thin notched wooden tablets behind; a basin with smoke |
| Long bridge `woodBridge` | ~54 m (scale 2) | wood, dark piers | a long, gently arched plank deck on pier bents over the river |
| Snow `snowTop(g)` | 1 voxel | new ramp use: snow[3-4] | a white cap on every top surface (roofs, walls, branches, lanterns) |
| Sprites (sprite.ts) | 32 x 48 | | `kneel` (seiza: the body sinks 8 px onto a folded lap), `weapon: "blade"` (a drawn short sword: raised, levelled, lowered), `daisho` (two sheathed swords at the left hip), `held: "sake"` (a bottle; at the mouth with arm "hold"), `held: "incense"` (a bundle of smoking sticks); the kimono collar is now a V |

Costume notes: the court scene uses formal robes with black eboshi (the day of the attack was a ceremony for the
imperial envoys); the ronin wear dark clothes with white headbands (the famous triangle-pattern coats are from the
later plays, so we do not use them); Asano and Kira at the end of their lives in white. Kira's head bandage after the
attack (his wounds were light: forehead and back).

## Sources
- Wikipedia: "Forty-seven ronin", "Asano Naganori", "Kira Yoshinaka", "Oishi Yoshio", "Sengaku-ji", "Namako-kabe",
  "Ako Castle" (no keep was ever built), "Gorinto", "Sotoba", "Tawara (straw bale)", "Machiya", "Chochin", "Kuromatsu".
- japan-guide.com and japantoday.com on Sengaku-ji (the graves, incense sold at the gate).
- samurai-archives.com "47 Ronin", "Terasaka Kichiemon"; Columbia "The Tale of the 47 Ronin".
