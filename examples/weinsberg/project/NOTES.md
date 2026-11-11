# "The Women of Weinsberg" (1140): notes (2026-11-12)

72.0 s, 1080x1920, 15 shots (3 iso). Comp `WeinsbergShort`, entry `src/sandboxes/weinsberg/index.tsx`, code
`src/videos/weinsberg/Weinsberg.tsx`. Delivered in `out/weinsberg/`: `weinsberg_no_voice.mp4`, `weinsberg_voice.wav`,
`weinsberg_full.mp4`. First short made under the 2026-11-12 camera-move and character-motion rules.

## World
- HILL (winter 1140): a voxel hill at 0.18 m (plateau 13 m, compressed from ~70 m), a smooth path ribbon down the
  south face in switchbacks (the women's feet follow `pathY`; the terrain under it is cut 7 cm lower), vine rows along
  the contours, the castle (`swabia.ts castle()`, scale 2) with hinged gate leaves, the royal camp at the foot and a
  siege ring of pavilions round the hill. RUIN (summer): the same hill and path, `castle(true)`, summer vines.
  ROOM: a stone cell with an arched window (lamp cells), a writing desk, ledger, two candles.
- Cast: 16 wife and 16 husband looks (veils, wool colours), the king (crown, mantle), Duke Frederick (nasal helmet,
  blue mantle), soldiers (nasal helmet, mail), a monk, two modern visitors. The piggyback is one sprite (`carry.ts`).

## Camera plan as made (budget: calm by default)
| Shot | Move | Kind |
|---|---|---|
| hook | creep, then a crane up (glide) revealing the line of women on the path above | compound |
| setIso | slow drift + frameH 74 -> 68 | calm |
| king | push-in 1.3 m (EASE.out) behind the king, castle above | calm |
| yard | arc 24 deg round the women, high | compound |
| envoy | creep | calm |
| agree | truck 0.7 m | calm |
| gate | push-in 0.8 m as the doors open | calm |
| descendIso | iso looking ALONG the lower path leg, slow drift: the whole line recedes up the frame | calm |
| kingDZ | dolly zoom d 9 -> 5.2 m, frameH 4.4 m (fov 28 -> 46), 1.5 s | the one dolly zoom |
| brother | push-in 0.6 m; the duke walks in (travel, settle), arms up through "mid" | calm |
| laugh | arc 30 deg round the two | compound |
| luggage | follow (lag 0.3 s), crash zoom 1.6x in 6 f on "luggage" | accent |
| scribe | creep + rack focus candle -> monk | calm |
| ruinIso | iso orbit 22 deg, frameH 52 -> 48 | compound (slow) |
| final | slow pull-back + crane 0.5 m | calm |

## Problems found and fixed (stills rounds 1-6, render v1)
1. Lenses too close: hook woman, yard women, the monk (~30-50 screen px per sprite px). Backed off to ~6-6.5 m (hook),
   raised the yard lens to 3.4 m, monk camera 5.6 m away.
2. The king fell out of frame (subject 14 deg off the look line in a +-13 deg frame). Camera re-aimed behind him.
3. A soldier's back filled the gate shot; soldiers removed there.
4. A camera inside the king's pavilion and the duke walking through it: pavilion moved west, door turned to the king.
5. The hook lens sat BELOW the path on the slope: the hill bump hid the hero for the first 2 s. Lens raised above the
   path level.
6. The hook hero was missing even then: the procession filled the 18-slot carry pool first and the hero's call was
   dropped silently. Hero drawn first, pool 32. (Lesson: draw featured actors before crowds; size pools for the
   biggest crowd + featured.)
7. The descent iso showed 3 women: a vertical frame cuts a path that runs ACROSS it to ~8 m. Looking along the leg
   (from the west) shows ~20 women receding up the frame.
8. The path and courtyard terrain cells were red-brown (`earth`): read as a red snake from above. Now peat/silver.
9. Kit: blotchy grey/beige stone read as camouflage (regular low-contrast ashlar now); the frost ground was a
   high-contrast checker; a blue/white banner read as the French flag (blue + ochre now); summer vines too bright.
10. Sprites: the old `hood` reads as a helmet frame: new `veil`. The carry's rider was hidden behind the carrier in
    every view until he sat higher (her shoulder blades) and further back (7 px).
11. Render v1 QA: the first woman popped into the gateway (frame 1078): the procession now starts inside the passage
    (`inside`), revealed as the doors open. The husband's wave toggled every 5 frames (flicker): 2 Hz.
12. File names: `weinsberg.ts` (kit) and `Weinsberg.tsx` (scene) are the same file on Windows: kit renamed `swabia.ts`.

## Voice
Chatterbox read this script fast with the George ref (2.90 w/s at cfg 0.4). Fast lines redone at cfg 0.3, three still
rushed lines at cfg 0.2, then pick-time tempo 0.88-0.95 and gaps by feeling: 2.50 w/s overall, 0 word errors.
"Weibertreu" spelled "Vybertroy" in plan.json. Three lines remain a little brisk (~2.7-2.9 w/s).

## Sound
`audio/weinsberg_audio.py`: winter wind, crows, frozen-ground steps (one heavy walker; ten on the descent), breath of
effort, a camp (brazier, banners, murmur, mail), the gate's creak and boom in the gap after "opened", a reverse
whoosh under the dolly zoom, a whoosh into the crash zoom, a quill, summer birds/insects. Score in D Dorian: the
"loyal wives" recorder tune (A D E F E D) on the hook, quicker on the descent, slow at the end; a deadpan two-pluck
sting on "luggage". mix_check: music 19.1 / 10.0 LU under the voice (median / p5), SFX p5 11.3, master -15.0 LUFS,
TP -1.6 dBTP: all pass.

## Review 1 (user)
- 0:56-1:02 "high pitched screeching": the quill in the writing room (high-passed noise above 2.5 kHz, gated, at
  -21 dB: its energy above 4 kHz was 17 dB over the neighbouring shots). Now soft strokes in 0.9-3.5 kHz at -27 dB;
  re-muxed. Lesson: synthesized "small" sounds built from high-passed noise read as screech; keep them below ~4 kHz
  and measure each section's energy above 4 kHz against its neighbours.
- 1:08 "Vybertroy": the real name is Weibertreu; the plan.json spelling makes Chatterbox say it the German way
  (VYE-ber-troy). Unprompted Whisper hears "vibatroy".

## Review 2 (user)
- 0:12-0:18 and 0:24-0:33 "weird tapping": the camp bed. `flap()` (banners) gated noise on/off at 6-12 Hz (~65
  transients/s on its own) and `crackle()` (brazier) fired sharp high clicks at 6/s. Now a smooth rustle that swells
  with the gusts and a soft low roar with ~1.5 quiet rounded pops/s. Transients in the sfx stem: 11.6 -> 2.7/s (king),
  9.6 -> 0/s (envoy, agree). Same bed under the brother / laugh shots, fixed there too. Lesson: never hard-gate noise
  for a texture; count transients per second per section (5 ms frames, > 4x the local median) before delivery.
