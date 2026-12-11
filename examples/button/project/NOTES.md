# "The Second Button": notes (2026-12-11)
Made from the user's brief ("The Second Button video brief.md"). 76.1 s (2283 frames), 12 voice lines, the brief's script
word for word, voice at 2.59 w/s (bm_george ref), 25 shots over 5 sets. No text in the picture: captions are added later.

## User decisions
- The PIXEL look (the brief's "Cartoon 3D" line is void). Keep every word (~74 s). No approval stops until the final.

## Posting (from the brief)
- Titles: 1. "Why Japanese Girls Ask for the Second Button" (top pick) 2. "She Asked for His Button. He Knew What It Meant."
  3. "Never Give Away Your Second Button in Japan"
- Pinned comment: "What did people at your school do when they were too shy to say 'I like you'?"
- Cover: `out/button/button_cover.jpg` ("WHY THE 2ND?").

## Safe wording and pictures
"Some say / they say / most people say / one was seen" are kept. The film is shown as two original silhouettes on an
airfield; it is never said or shown that the pilot dies. No crest, flag or combat. Sizes in ASSETS.md marked as estimates are
our own (no source found for the button size or the platform's details).

## Process log
1. Voice: 4 takes a line, 0 Whisper errors. Tempo 1.0 read 2.78 w/s (the war line 3.23): tempo 0.86-0.98 per line + longer
   gaps -> 2.59. The pick was made by word errors and length; nobody has listened to it critically yet.
2. Kit `school.ts`, sprite options (gakuran, sailor, blazer, skirt, blush, clip, corsage, bob, ponytail, puzzled).
3. Stills, 7 rounds (`out/button/r1..r7`). Fixed: a tree in the gate lens; canopy in the iso lens; keyhole-shaped film figures
   (side view, one leg -> three-quarter view, two greys); cloth blotches that read as glitches close up; the palm seen edge-on;
   bright ground behind the hands (shadow-only box); a desk button too small (now leaning on a diploma tube); `watch` started
   inside the screen wall (black frames); the white film button lost on a white sky.
4. Render v1: QA clean, but two dead holds (drain, mean) and the train hardly moved under "never came back". v2 fixes these. v3 (final): the
   glow round the button was cut along a hard line by the cloth (now drawn without a depth test).
5. Mix: mix_check passes (music median 20.7 / p5 12.6 LU, SFX p5 11.6 LU under the voice), -15.0 LUFS, -1.4 dBTP.
