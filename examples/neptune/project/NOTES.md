# "Operation Neptune Spear": notes (2026-12-04)
Made from the user's brief ("Operation Neptune Spear Vertical Short Brief.md"). 68.1 s (2043 frames), 16 voice lines
/ 142 words (the brief's script, word for word), voice 65.8 s at 2.16 w/s (bm_george ref), 25 shots over 6 sets.

## User decisions (before production)
- On-screen text: HYBRID. Amber pixel countdown "9:00" (hook) that returns at the end and morphs into "10 YEARS";
  tags DRAMATIZATION (hook, raid start), ABBOTTABAD, PAKISTAN, MAY 2, 2011 · 00:30 LOCAL, GERONIMO EKIA (with a radio
  waveform on black). This breaks the house rule "no labels in the video" on purpose: the brief asks for them.
  Captions are NOT burned in: add them later with the short-captions skill (keep clear of the tags: they sit at
  y 330-760 of 1920, centred).
- The disputed account (Hersh, 2015): not narrated; a pinned comment (below).
- Pace: the brief's slow read kept (2.16 w/s), numbers spelled out for the voice only.

## Pinned comment (post this under the video)
> This video follows the official U.S. account of the raid (CIA, the White House, the 9/11 Memorial & Museum). In 2015
> journalist Seymour Hersh published a different version, claiming Pakistan knew bin Laden's location and helped; the
> White House said it had "too many inaccuracies and baseless assertions" to fact-check, and it rests largely on one
> anonymous source. Others also died in
> the raid: the courier Abu Ahmed al-Kuwaiti, his brother Abrar and Abrar's wife Bushra, and bin Laden's son Khalid.
> The images are a dramatization; no real person is depicted.

## Deaths and violence (house rule + brief)
Nobody is shown being shot or killed; no body, no blood, no kill effects. Gunfire = muzzle light flickering off walls
seen from behind the team, and dull distant "thups" in the sound. The killing = a cut to black, 2 s of total silence,
and the narrator's radio call over an amber waveform. "With his body" = a helicopter lifting away. The burial = an
empty grey sea with the carrier far off. Bin Laden is a blank grey silhouette on a photo card; the President is a
figure seen from behind in a dim room; the SEALs are generic helmet-and-goggles figures (no insignia).

## Process log
1. Facts: the CIA's "Minutes and Years" timeline (arrival 00:30 local, the third floor at +9 min, the crash, the
   destroyed helicopter, the materials, the burial), the 9/11 Memorial (the force, guesthouse -> main house -> stairs
   -> third floor, "Geronimo EKIA"), Wikipedia for the compound and the stealth helicopter. See SCRIPT.md.
2. Voice: 4 takes per line, all picks with 0 Whisper errors. faster-whisper failed on a file path (an `av` metadata
   TypeError on this machine): fixed by passing a numpy array read with soundfile.
3. Assets: new kit `abbottabad.ts` (compound walls, gates, wire, the three-storey house with the set-back third floor
   and privacy wall, guesthouse, trash pit, town houses, pole, the stealth helicopter, stairs, drives, the CIA desk and
   briefing room, a relief map, the carrier, ridges) + `nvg.ts` (a green phosphor grade as a post effect) + sprite
   hat `nvg`, Look `vest`, held `carbine`, ramps `concrete` and `amber`. The compound is built twice: full size, and
   at 1/40 as the CIA's tabletop model with amber highlight boxes.
4. Stills, 5 rounds (`out/neptune/r1..r5`):
   - NV first read as a washed-out green fog: NV gain down, lit levels down, a darker sky.
   - The wall render read as camouflage: fewer, smaller dark patches and rain streaks.
   - VoxelGrid geometry is centred on the grid in x and z: the stairwell sat half a grid off (offset by depth / 2).
   - Lenses inside or behind walls (hook2, lift, fire): moved to roof height / outside the north wall / off a house.
   - Sprites too big at 3-5 m (brief, drives, stairs): pull the lens back; never closer than ~7 m for a figure.
   - The "go" shot (team runs through the inner gate) took four tries: the gate was a closed wall piece (now
     `wallGate(..., open = true)`), the figures stood still before their start time (skip them until `started`).
   - The radio waveform: bare `<rect>`s outside an `<svg>` render nothing.
5. Sound: `audio/neptune_audio.py`. First mix failed only "loudest music vs voice" (3.9 LU, the 9:00 hit): -2 dB ->
   music 20.5 / p5 13.2 LU under the voice, sfx p5 11.6, loudest music 5.1. The bed is digital silence from the cut
   to black (47.9 s) to the squelch (50.1 s). mix_check needs the shifted words (the voice starts at 0.8 s): run
   `sh projects/neptune-short/mixcheck.sh`. `speech_env` used np.convolve on a 3 M-sample array (5.5 min): now
   fftconvolve (10 s for the whole build).
6. Render v1: see below.
   v1 (QA + overview): the map / model / brief floor flickered between two patterns from frame to frame. Not the
   shadows (turning them off changed nothing): the SEA set's 6000 m plane at y 0 reached from x 200 to 6200, through
   BRIEF (x 800), RIDGE and HOUSE, and z-fought their floors. Stills never show it (one frame); the video does.
   Fix: the sea mesh is visible only in the sea / end shots. Also the returning "9:00" read "9:0": BigText drew its
   `from` string (" 9:00   ") before the morph; now "  9:00  " centred, morphing from the same string. Render v2.
7. User review of v2: helicopters facing the wrong way (0:30-0:35), soldiers clipping through the door and the stairs
   (0:45-0:47), the lifting helicopter's gear flickering (0:57-0:59). Causes and fixes: see out/neptune/versions/README.md
   (v3) and the SKILL.md lessons. Test clips of each before render v3.
8. User request after v3: the radio call. George reads only "Then the radio call."; 1 s silence; the call itself in an
   American voice through a radio filter; the waveform moves only for the call. `voice/radio/make_radio_voice.py`
   (Kokoro venv: am_michael / am_adam / am_onyx / am_eric; am_onyx kept: deep, the letters E-K-I-A separate) and
   `voice/radio/radio_splice.py` (cuts George's take at the real end of "call" found by energy, since Whisper butts
   it against the next word; the radio chain; shifts the later words; keeps line 13's 9 words so make_timing.py
   still splits the lines). Unhinted Whisper heard "Genimo" with drive 3.2; drive 2.2 and a 320-3300 Hz band ->
   "Geronimo E.K.I.A". The squelch / hiss left the SFX track (they are in the transmission). Mix passes (sfx p5 12.5).
   Re-run order after a new take: voice pick -> copy to voice_narr.wav / words_narr.json -> radio_splice.py ->
   make_timing.py -> make_radio.py -> shot_frames.py -> audio/neptune_audio.py -> mixcheck.sh.
