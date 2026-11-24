# "Nobody": asset research (step 4b)

| Asset | Have? | True size | Colours (ramps) | Tells at 5-20 screen px | Built as |
|---|---|---|---|---|---|
| Cyclops (Polyphemus + 2 neighbours) | new | ~5 m (3x a man; Homer: "like a wooded peak", staged readable) | skin2 / bark / skin; mane hairBr / grey / hairBk; fleece cream / deer / peat | ONE eye centred under a heavy brow, shaggy mane and beard, fleece kilt, hide strap, huge hands | sprite `cyclopssprite.ts` (96 x 128, same PX_M) |
| Sheep / the big ram | new | ~1.0 m at the back, 1.2 m long; ram ~1.1 m | cream / deer (wool), peat face + legs, ochre horns | curly dithered fleece, dark narrow face, thin dark legs, spiral horns | sprite `sheepsprite.ts` (48 x 32), `under` = a man clinging below |
| Odysseus | extend | 1.7 m | cream tunic, indigo cloak, khaki pilos | the pilos (conical felt cap: his tell in Greek vase painting), short chiton, beard | sprite Look: hat `pilos`, `tunic`, cape |
| Crew | extend | 1.7 m | khaki / wood / slate / cream tunics | short tunics, bare legs, beards | sprite Look `tunic` |
| Black ship (penteconter type) | new | ~16 m, beam ~2.6 m | ink / dwood hull, ochre wale, white + ink eye | low black hull, the painted eye at the bow, forward-curling stern post, mast + yard | `aegean.ts` `ship()` (scale 2) + `oar()` |
| Olive tree | new | ~4.5 m | silver trunk, gum leaves | twisted split trunk, low silver-green crown | `olive()` (scale 2) |
| Door-stone | new | ~4 m (Homer: 22 wagons could not move it) | stone / plaster / silver | a huge rough round boulder in the cave mouth | `doorStone()` (scale 2, built round its centre to roll) |
| Cave interior | new | ~24 x 28 x 9 m | stone / adobe walls, peat floor | domed rock, firelight, the bright mouth | procedural VoxelGrid in Nobody.tsx |
| Cheese racks, pens, pails, bowl, club, stake, fire pit, wineskin | new | true size | wood / thatch / cream / mustard | racks of round cheeses (9.219), wattle hurdles, the olive-wood club, the stake with a glowing point | `aegean.ts` |
| Island shore: beach, slope, terrace wall, cliff | new | ~50 x 40 m fine terrain | sand, khaki / moss / gum, plaster / adobe cliff | pebble beach, dry maquis slope, stone courtyard wall (9.184), limestone cliff with the cave mouth | heightfield terrain in Nobody.tsx |

Sources: Homer, Odyssey 9 (Murray, Loeb; Fagles; Wilson); theoi.com "Polyphemos"; on the pilos as Odysseus's
attribute: Beazley archive vase descriptions (Odysseus with pilos); penteconter: Morrison & Coates, "Greek and Roman
Oared Warships"; painted eyes on Greek bows (ophthalmoi): common on Archaic vase depictions.
