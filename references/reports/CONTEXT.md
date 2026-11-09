# Shared brief for reference analysis agents (pixel look)

We are matching a "pixel-art sprites in a 3D world" look (HD-2D-like) for our own original story shorts,
rendered with three.js in Remotion. The references in `../frames/` and `../sheets/` are private study material:
measure them, never copy their sprites, tiles, characters or shots, and never name their source.

Our engine: `templates/pixel/` (sprite.ts = characters, pixtex.ts = world tiles, palette.ts = colours,
spriteshade.ts = sprite lighting, lensblur.ts = tilt-shift DOF, grade.ts = colour grade, pixelate.ts = optional retro pass).
Our current renders: `../ours/`.

Each agent writes ONE topic as numbers (px at 1080 wide, sprite px, hex colours, fps, degrees), with the frame each
number came from, and ends with a list of concrete changes for our engine (file + constant + new value).
Topics: sprites, palette, texels, depth, lighting, motion, grade.
