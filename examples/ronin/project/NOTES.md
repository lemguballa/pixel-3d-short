# "The 47 Ronin": notes (2026-11-25)
Made end to end without questions (the user: "do not wait for approval"). 72 s (2150 frames), 15 lines / 157 words,
voice 70.3 s at 2.29 w/s (bm_george ref, cfg 0.22-0.3), 19 shots over 8 sets.

## Process log
1. Facts checked (Wikipedia, Britannica, samurai-archives, Columbia, japantoday): snowy night, two groups (front and
   back gates), the charcoal shed, the walk to Sengaku-ji, 46 seppuku, Terasaka's disputed departure, incense today.
   Dropped as unverified or dramatized: the "spy shop" next to Kira's house, the drum signal, the password, the
   triangle-pattern coats, the Satsuma man.
2. Voice: 4 takes per line; the first pick ran 70.2 s with no Whisper errors. Unhinted Whisper on the takes of line 5
   heard "barely heard" in 3 of 4: forced take 1 (others moved aside, re-pick, moved back). "Oishi", "Asano", "Kira",
   "ronin", "seventeen oh one" all transcribed correctly unhinted.
3. Assets: new kit `edo.ts` (see ASSETS.md) + sprite additions; kit sheet `EdoKit.tsx` (stills `out/ronin/kit/`):
   fixed the gold leaf (read as cream) and the pines (too small) on the corridor fusuma, and the kimono collar (drawn
   as "^", now a V: changes every look with a collar, Blades included).
4. Stills, 5 rounds (`out/ronin/s1..s5`):
   - s1: corridor `truck` slid the lens into the shoji (-> push); the garden/die lens was below the near curtain (-> 5.4-5.6 m
     up); Kyoto and the spy shot were black (lens inside the opposite teahouses: the street is 6 m wide); the raid iso
     showed no ronin; the gate leaf filled the frame; the shed and lantern shots too tight; kneeling ronin with spears
     (-> no weapons while kneeling); pale sotoba read as a fence (-> darker, fewer, shorter).
   - s2-s3: Asano too close in the corridor (start further), Oishi seen from behind in Kyoto (offset ahead of him),
     the raid iso reframed on the front gate (the back gate is 30 m away: cannot share a readable frame).
   - s4-s5: the actions on their words: Kira hid behind Asano at the draw (twice): lens moved to the shoji side; the
     shed ronin cut at the frame edge, then too big: moved next to the shed door.
   - test clip of the raid at half size (f1200-1440, strip of every 8th frame): clean.
5. Sound: `audio/ronin_audio.py` (assembled from the Blades instruments + new SFX). First mix failed "loudest music"
   (0.8 LU, the temple bell): bell -6 dB -> music 18.9 / p5 8.4 LU under the voice, loudest music 5.0, sfx p5 11.0.
6. Render v1: QA clean (pops 222, 260 = the draw and the startle; 1292-1294 = the gate leaves: all planned actions).
   Overview review: the dawn march read as night (navy water, p98 0.45) and the garden never showed its cherry.
   Fixes: a muted clustered grey-blue river (a first try was saturated and striped: "barcode" water), lit +20 %, framed
   on the north bank with the onlookers; the cherry moved behind Asano. Render v2.
7. User review of v2: "some flickering noticed on 0:15 - 0:18" (garden). Cause: the six tatami (1.8 m long) were
   placed 1 m apart, so their coplanar tops overlapped and z-fought (also in the die shot). Fix: 4 mats butt-joined
   (1.8 m spacing). Test clips of both shots: the mat strip's frame-to-frame change fell from 8.7 to creep level. Render v3.

## Deaths and violence (house rule)
- The corridor attack: the blade is raised on "drew", Kira startles and stumbles back on "Kira", Kajikawa runs in and
  grabs; no contact is shown. No red anywhere near a blade.
- Asano and the 46: kneeling figures in white seen from far behind and above, white curtains, cherry petals; the
  light dips on "that same day" and on "Forty-six did". No blade, no second, no body.
- Kira: the shed door opens on him kneeling among the charcoal bales; cut on "It was over" to a lantern set in the
  snow, wind only.
8. User review of v3: "0:22 - 0:26 some flickering on both ends of the bridge" (Ako moat bridge). Cause: the deck top
   (-0.56 + 7 vox = 0.07 m) sat exactly at the stone bank tops (-0.65 + 8 vox = 0.07 m) where they overlap. Fix: bridge
   at -0.54 (deck 2 cm proud). Then swept the whole short with a flip map (|f[a] - 2 f[b] + f[c]| > 30 in >15 % of a
   shot's frames, overlaid red per shot): no other z-fighting; the rest was snow, walk cycles, swinging gates, water,
   and the Kyoto follow cam's moving edges. Render v4.
