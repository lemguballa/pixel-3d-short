# "Masamune vs. Muramasa" (the stream test, a legend): notes (2026-11-13)

72.4 s, 1080x1920, 17 shots (3 iso: valley, bonsai, twist; 3 under or over-under water: hook, fishM, under, end).
Comp `BladesShort`, entry `src/sandboxes/blades/index.tsx`, code `src/videos/blades/Blades.tsx`. Delivered in
`out/blades/`: `blades_no_voice.mp4`, `blades_voice.wav`, `blades_full.mp4`. Script approved by the user, then made
end to end.

## What is new
- **Translucent water** (`water.ts` + `WATER` in shade.ts, the user's request): absorption by the length of the view
  ray under the surface in every world material and sprite (shallow pebble beds read clear, deep water blue-green),
  stepped caustics on the bed, a pixel-grid surface (fresnel, rare glints, foam flecks, V-wakes behind the blades and
  stepping stones), Snell's window + a dim internal-reflection band seen from below, light shafts under water, and
  over-under shots (lens at the waterline, a meniscus strip). Off by default: older shorts render as before.
- **Underwater shots** (the user's request): fishM (a fish swims up to Muramasa's blade; cut away before contact) and
  the hero "under" shot (an orbit round Masamune's blade from below, leaves sliding past above, fish gliding by).
- **A Japanese score** (the user's request): in scale for Muramasa, yo scale for Masamune; koto, shakuhachi, sho pad,
  taiko, one temple bell for the monk's verdict, a soft square-wave double for the pixel feel (details in
  blades_audio.py header).
- Kit `kamakura.ts`, sprite `fishsprite.ts`, sprite parts (eboshi, hachimaki, kasa, topknot, collar, kesa), ramps
  momiji / sugi / indigo / steel / stream / trout, particle kind `momiji`.

## Camera plan as made
hook over-under push | valley iso orbit | pair arc 22 deg | crane down from the bank, over Masamune's shoulder |
cut truck at water level | fishM underwater push | monk1 creep (three-quarter) | lower push | under: underwater orbit
40 deg, rising | laugh creep -> whip (accent) -> creep | monk rack focus over the shoulders | bladeM slow push, light
dips | bladeS slow pull | bonsai iso drift | curse dutch 6 deg + push (accent) | twist iso drift, time-lapse | end
over-under creep, then rising path out of the water.

## Problems found and fixed
1. Stills round 1: sprites far too big (monk, Masamune, the laugh, the curse retainer at 3-4 m = 30-60 px per sprite
   px). Lenses moved to 5.5-7 m (~17-22). The fish cell drew a 0.77 m fish: shrunk to ~0.6 m and kept >= 3 m away.
2. The water surface glittered in patches from above and let the world show through in blotches from below: ripple
   normals were far too steep (uRipple 2.2 -> 0.55). Found by forcing the surface colour, then its alpha.
3. Iso shots: camera-side maples and cedars hid the valley; the time-lapse looked across the huts so both fell off the
   frame. Trees in the iso wedge are hidden for those shots; the time-lapse looks along the line of the huts.
4. Hook lens inside a stepping stone; crane lens (v1 render) inside a maple crown for 1.3 s (brown frames): the maple
   was moved. Lesson: re-check u = 0 after moving any start point.
5. The blade vanished under water: deeper lens looking up so it reads against the bright window; a faint emissive
   steel sheen on the blade material.
6. Seated monk: "sit" in front view barely reads; the lens moved to his side and the billboard stands at the rock's
   front edge, below the seat.
7. QA pops: the planned whip and time-lapse swaps, the 1-px idle breath on close sprites (a head dip of ~20 screen px reads as a spike in the frame diff) and the retainer's quick turn. No repeated frames.

## Voice
First pick 75.2 s at 2.37 w/s with uneven lines (hushed lines read 3.3 w/s). Three lines trimmed (176 -> 172 words),
fast lines regenerated at cfg 0.18-0.25, then tempo 0.88-1.15 per line at pick time: 71.1 s, 2.42 w/s, 0 errors.
"Masamune" spelled "Masamoonay" in plan.json; unhinted Whisper hears "Masamune".

## Sound
mix_check: music median 20.7 LU / p5 8.5 LU under the voice, SFX p5 11.1 LU, master -15.0 LUFS, TP -1.5 dBTP.
Per shot: energy above 4 kHz 14-35 dB under the shot's total, transients <= 1.8/s (the curse room's steps).
