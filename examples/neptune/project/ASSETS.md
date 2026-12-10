# Neptune Spear: assets (step 4b)
Inventory against the kits (templates/pixel), the converted library and the sprite Look options. New kit:
`templates/pixel/abbottabad.ts`; new post effect `nvg.ts`; sprite additions (hat `nvg`, Look `vest`, held `carbine`);
ramps `concrete`, `amber`.

| Asset | Have? | Built as | True size / tells |
|---|---|---|---|
| Compound outer walls | new | `compoundWall(len, h)` scale 2 | 3.7-5.5 m cement render (we use 4.3 m), grey-white with rain streaks; TELL: height vs the 1.7 m sprite, the wire on top |
| Barbed wire | new | `wire(lenM)` fine 0.045 m | posts every ~2 m leaning out, 3 strands with barbs; reads as a dark fringe on the wall top |
| Gates | new | `wallGate` | steel double gates (the CIA: "double entry gates") |
| Main house | new | `mainHouse()` scale 2 | three storeys, flat roofs, few small opaque windows, the third floor set back with a 7 ft (2.1 m) privacy wall round its terrace; 15.8 x 10.1 m |
| Guesthouse | new | `guestHouse()` | one storey, flat roof, 10 x 6 m |
| Trash pit | new | `trashPit()` | brick ring, ash, embers (they burned their trash in the yard) |
| Town houses | new | `townHouse(seed)` | flat-roofed 1-2 storey houses, parapets, black plastic water tanks, satellite dishes (Bilal Town, Abbottabad) |
| Utility pole + wires | new | `pole()` + wire boxes | concrete pole; lines run to the neighbours but none to the compound |
| Trees | have | `gumTree` (outback, eucalyptus: common in Pakistan's towns), `conifer` (siberia, the pine hills) | |
| Fields | have | tiled ground (wheat ramp) | May: wheat ripening round the compound |
| Stealth helicopter | new | `stealthHawk()` + `hawkRotor()` + `hawkTail()` scale 2 | modified MH-60: ~15.4 m fuselage, 16.4 m rotor; TELLS: faceted angular nose and flat panels, the hub cover over the tail rotor, matte dark grey |
| Stairwell, room, desk, drives, bag | new | `stairFlight`, `deskModern`, `drive`, `dufflebag`, `chairModern` | concrete stairs 0.18 m rise |
| CIA desk, file, corkboard | new | pixel textures on planes (fine documents) + `deskModern` + desk lamp | the file: a photo card with a BLANK grey silhouette (never a face), redaction bars |
| Briefing room | new | `confTable`, `screenWall`, `chairModern`, suits (Look: tie) | dim, the screen's glow |
| Scale model of the compound | new | the compound builders placed at 1/40 on a base board | the CIA's real tabletop model |
| Relief map | new | `mapRelief()` fine | mountains to the north, a basin (Abbottabad), an amber trail |
| Moonless ridge | new | `ridge()` scale 8 + conifers | silhouette against stars |
| Carrier | new | `carrier()` scale 8 | Nimitz class 333 m: flight deck, angled deck, island to starboard; far on the horizon only |
| SEALs | sprite | Look: hat `nvg` (ballistic helmet + goggles down), `vest` (plate carrier), `held: "carbine"`, khaki/namako | generic, no insignia |
| Suits | sprite | Look: top/bottom namako/grey, `tie` | seen from behind |

Sources: CIA "Minutes and Years: The Bin Ladin Operation" (the compound's walls, wire, gates, opaque windows, burned
trash; the model); 9/11 Memorial "Operation Neptune Spear" (the force, the crash in the animal pen); Wikipedia
"Osama bin Laden's compound in Abbottabad" (three storeys, the privacy wall, plot size), "Modified MH-60 Black Hawk
(stealth helicopter)" (the hub cover, faceted panels), "Nimitz-class aircraft carrier" (dimensions).
