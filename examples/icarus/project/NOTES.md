# Notes — Daedalus and Icarus
- 2026-11-24: hook #1 + sun shot A chosen by the user; script v1 approved ("just do it"); v2 trimmed to 190 words for
  the house pace (2.6 w/s). Voice: Chatterbox + George ref, 4 takes/line; first pick 75.5 s -> tempo +0.04 and
  gaps x0.75 on calm/light lines (grave lines and the ending untouched) -> 72.4 s, 2.62 w/s.
- Chatterbox: "Metres" was heard as "Mithras" -> spelled "Meters". "Icarian" reads as "uh-KAIR-ian" (spelled
  "Ikairian"); unhinted Whisper hears "Akkarian" in all takes: kept (a normal reduced vowel).
- Remotion project on this machine predated the newer skill: copied templates/scripts/* and assets/voice; no npm reinstall.
- Kit sheet round 1: palace, trees, plane read; the fishing boat hull had one-voxel walls with gaps -> 2-voxel walls.
- Stills rounds 1-5 + an Opus verifier pass (sheet7). Main fixes:
  - Shot A: a beige "glare" sky washed everything out -> deep blue sky top (#2f62b4), glare only from the HDR sun disc
    (stepped glow, bloom 1.5, sunK 1.6). Seen from below, a flyer moving along screen-x showed its wings as a vertical
    plank: make it fly UP the screen and roll the billboard 90 deg (exact quarter turns keep the pixel grid crisp).
  - Billboarded flyers seen from above/below: roll the drawing to the screen direction of travel (flyer() computes it).
  - Side-view flyers with level wings read as logs (wings edge-on): the side drawing always shows a raised V fan.
  - Frost must be strong to read at 15-25 px/px: pale-blue rime over the vanes + icicles under the trailing edge.
  - A vertical frame is narrow: the waving pilot 18 deg off the look line was invisible (twice). Check angles.
  - The floating 34 m wing seen from water level read as a pier / rails; seen from above it reads as a plane. The end
    starts on it from above and tilts up to the low sun.
  - Iso: guard ships near the cliff read as lattices -> pushed out; seagrass/outcrop blotches at 1.4 m cells read as
    a checkerboard -> removed or made rarer; cliff faces need horizontal strata, not per-column noise.
- Mix: first pass failed "loudest music vs voice" (1.5 LU, the take-off swell at 25 s); jump section -3 dB -> 4.6 LU.
