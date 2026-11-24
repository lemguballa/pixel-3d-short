# "Nobody" (Odysseus and the Cyclops, Odyssey 9): notes (2026-11-13)

~71.9 s, 1080x1920, 23 shots (2 iso: cove, end). Comp `NobodyShort`, entry `src/sandboxes/nobody/index.tsx`, code
`src/videos/nobody/Nobody.tsx`. Delivered in `out/nobody/`: `nobody_no_voice.mp4`, `nobody_voice.wav`,
`nobody_full.mp4`. Script auto-approved by the user ("auto approve everything until the full video mp4 is produced").

## What is new (the user's requests)
- **Actions on their words.** Every action the narrator names is acted on screen at its word: the stone rolls on
  "rolls" (and thuds shut, a shake), he drinks on "Strong, unmixed wine", topples on "passes out" (lands with a
  shake), the stake glows hotter through "heat ... in the fire", the men charge and the cut lands on "eye", the
  neighbours shrug on "Well", one points to the sea on "pray to your father", they turn and walk off on "And they
  leave", his hand rests on the backs on "feeling each one's back", the ram stops under his hand, Odysseus throws his
  arms up on "shouting", lightning on "Poseidon".
- **Pixel-font pop-ups** (`popups.tsx`): our own 5 x 7 font as crisp SVG pixels on top of the 3D frame. Fact TAGS
  (dark box, cream text, a mustard accent bar) on the informational beats: "Homer · The Odyssey, Book 9", "22 wagons
  couldn't move this stone", "usually mixed 1 cup to 20 of water", "Outis = 'Nobody' in Greek", "3 rams tied
  together, a man under the middle one". Speech BUBBLES (white, ink frame, a stepped tail to the speaker) on the
  dialogue: "My name is Outis.", "Who's hurting you?", "Nobody is hurting me!", "I am Odysseus of Ithaca!". Upper
  part of the frame only (captions go lower), never over a face, one at a time, 1.3-3 s each; they pop in whole-pixel
  steps (3 frames), type on at ~1.4 characters a frame and shrink out; each gets a soft two-note blip in the mix.
- **Test frames and clips first.** Five stills rounds (every shot, then start / middle / end of every shot) and two
  half-size motion test clips of the charge -> reaction -> night arrival before the full render.

## New assets
`cyclopssprite.ts` (the giant, 96 x 128 at the same PX_M: 5 m; poses walk, push, drink, cover, shrug, point, feel,
sit, lean; eye open / drunk / closed / up; 3 variants), `sheepsprite.ts` (sheep and ram, a man clinging underneath),
`aegean.ts` (olive, black ship + oars, door-stone, cheese rack, pen, pail, bowl, club, stake, fire pit, wineskin),
sprite.ts: hat `pilos`, Look `tunic`, held `bowl`. Details in ASSETS.md.

## Problems found and fixed (stills rounds 1-5, test clips 1-2)
1. Night looked like day (moonlit ground fully lit): night light lowered to lit (0.3, 0.37, 0.62) and the sprite tint
   floor lowered.
2. Lenses inside things: the leave shot inside an olive (tree removed from that spot), the wine and fall orbits /
   views outside the cave shell (radius / position pulled in: always check a lens against the cave ellipsoid), the ram
   view inside the open door-stone, the sea shot over a stepped seabed that showed through very clear water (sea bed
   deepened, absorption raised).
3. Foreground crew too close (3 m, blown-up heads) in the owner / eat shots: the men moved 7 m from the lens.
4. Actors out of frame: the neighbours' arrival (route started off-frame), the iso dawn (a seated giant from above
   reads as a box: changed to an eye-level shot), the sheep under the giant's hand (path moved to the hand), a pointing
   arm hidden behind the other giant (forced a front view while pointing).
5. Charge: the tracking camera kept the runners centred so the sleeping giant never appeared, and the fire pit stood
   between lens and lane: the charge was moved to the far side of the fire, shot from behind it with a fixed wide lens,
   the head at the left, the men running in from the right.
6. The lying giant: a rolled billboard pivots at its soles; it must be lifted ~0.6 m (half its depth) and rolled with
   the right sign / mirror so it lies face up with the head toward the action.

## Voice
First pick 69.3 s at 2.47 w/s with lines 3, 6, 10 too fast for their feeling (2.95-3.36 w/s). Lines 6 and 10
regenerated at cfg 0.18, tempo 0.9-0.94 on lines 3, 6, 9, 10, five gaps shortened: 70.6 s, 2.42 w/s, 0 errors.
"Polyphemus" and "Cyclops" are read as written; check the pronunciation by ear.

## Sound
mix_check (final): music median 19.8 LU / p5 9.1 LU under the voice, SFX p5 12.0 LU, master -15.0 LUFS, TP -1.4 dBTP.
Sea / storm / end were ~10 dB brighter above 4 kHz than the shots around them (surf and rain hiss, and the sea's lyre
figure two octaves up): surf and rain low-passed twice, the figure moved down an octave. Now -23 to -27 dB like the
rest.

## QA (render v1)
No black, white or frozen frames; -15.0 LUFS. Frame-diff pops at 462 / 501 (the stone starts rolling / the planned
shake as it shuts), 689 (the giant lowers the bowl: drink -> drunk pose), 793 / 807 (his drunken sway: lean steps
3 px), 1028 (he gets up from sitting), 1211-1262 (the planned shakes on the two roars + the mouth), 1302-1391 (the
neighbours' key poses: shrug, point, turn to leave), 1725 (the ram walks on), 1872 (arms up to Poseidon): all key-pose
changes of big sprites or planned shakes; none are repeated or skipped frames.

## v2 (user review, 2026-11-13)
- **Pop-ups cut from 9 to 3.** The fact tags were information overload and trivia distracted from the story: only the
  source tag "Homer · The Odyssey, Book 9" stays (v3: 3.5 s; v1 4.2 s, v2 2.8 s felt too short for a title). Bubbles kept only for the two lines the
  story turns on: "Nobody is hurting me!" (1.8 s) and "I am Odysseus of Ithaca!" (1.8 s); bubbles now type on at 2.4
  characters a frame (they are heard at the same time) so they are readable sooner. Cut: "22 wagons", "1 cup to 20",
  "Outis = Nobody", "3 rams", "My name is Outis.", "Who's hurting you?". The pop blips follow (3 left).
- **Rain everywhere in the storm and the ending.** v1 rained only in the default 18 x 12 x 30 m particle box round
  the ship, so the crane-up and the iso pull-back showed a rectangle of rain. Now the box is sized to each view (90 x
  24 x 90 m, 110 x 26 x 110 m) with the density scaled by volume; the particle buffer grows to fit.

## v3 (user review, 2026-11-13)
- Title tag 3.5 s (a middle ground: it is the title, 2.8 s was too short).
- **The open cave mouth at the cove showed a void** (the dawn / feel / ram shots): the cliff terrain is only a thin
  top shell and a flat black panel stood in for the inside. Now a real chamber is built behind the mouth: a short
  passage, a domed rock room (it casts shadows, so the dawn light only reaches in through the mouth), rock and floor
  one and two ramp steps darker with depth, cheese racks, pens, pails and the banked fire's glowing coals at the back.

## v4 (user review, 2026-11-13)
- **The ship "had water inside"**: the hull's only floor sat at the waterline (the ship floats with its base ~0.75 m
  under), so the sea surface and its sparkle showed inside the open hull (and the sand at the beach). `ship()` now has
  floorboards two voxels higher, inside the walls; the beached ship is up 0.15 m and the seated crew at sea sit on the
  new floor (y 0.15).
