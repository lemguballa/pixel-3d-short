// The pixel palette. Every sprite and every world tile is drawn from these ramps only, so the whole frame reads as one
// piece of pixel art even though the world is 3D. Ramps run dark -> light and are HUE-SHIFTED (shadows lean cool /
// violet, highlights lean warm / yellow), which is what keeps pixel art from looking muddy when it is lit in 3D.
// Starting values, not measured yet: fill references/reports/palette.md and tune these to it (see SKILL.md).

export type Ramp = readonly string[];

const RAW = {
  ink:    ["#14101c", "#241b2f", "#3a2c45"],                         // outlines, darkest shadow, pupils
  skin:   ["#6b3f3a", "#a8624f", "#d9906b", "#f2b98c", "#ffdcb4"],
  skin2:  ["#3f2526", "#6e3d32", "#9c5c43", "#c4805a", "#e0a679"],
  hairBr: ["#2a1a1f", "#4a2c26", "#6e4330", "#94603e"],
  hairBk: ["#120e18", "#231c2c", "#3a3044", "#544a5e"],
  hairBl: ["#6e4a2a", "#b0803a", "#e0b552", "#f7de8a"],
  red:    ["#3d1428", "#72203a", "#b1323f", "#e0563f", "#f7905a"],
  blue:   ["#161a3d", "#24346e", "#2f5aa8", "#4a8fd6", "#8cc7f0"],
  green:  ["#132a2a", "#1d4a35", "#2f7a3e", "#5aab47", "#a3d65c"],
  ochre:  ["#3b2218", "#6e4523", "#a8722e", "#d9a441", "#f5d47a"],
  purple: ["#24163a", "#43286a", "#6a46a0", "#9a74c9", "#c9a8ea"],
  grey:   ["#1e1c26", "#3c3a48", "#646474", "#9696a2", "#c8c8d0", "#f2f0ec"],
  wood:   ["#2b1a16", "#4d2e22", "#74462e", "#9c663c", "#c48d55"],
  stone:  ["#2c2a36", "#4e4b58", "#76727c", "#a29c9e", "#cfc6bd"],
  brick:  ["#3a1a1e", "#6a2c2a", "#9a4434", "#c26a48", "#e09a6c"],
  roof:   ["#2a1426", "#5a2433", "#8e3a3a", "#c05a44", "#e48a5a"],
  slate:  ["#161a2a", "#262f48", "#3a4a6a", "#56708e", "#86a2b6"],
  grass:  ["#16302a", "#1f4f34", "#2f7a3c", "#58a646", "#9bd45a"],
  water:  ["#10204a", "#183a78", "#2462a8", "#3a8fd0", "#8ad0f0", "#e8f8ff"],
  sand:   ["#5a3a2a", "#8e6440", "#c09456", "#e2c27a", "#f7e2a8"],
  white:  ["#8a8296", "#b4aec0", "#dad6e2", "#fbf8f4"],
  fire:   ["#5a1a1a", "#b0301e", "#ec6a1c", "#f8b02a", "#fff1a0"],
  // desert voxel town (style study: warm adobe + dark wood + red/orange cloth accents)
  adobe:  ["#4e3626", "#7c5c3e", "#a5845c", "#c4a476", "#dcc293", "#efdcb2"],
  dwood:  ["#170f0d", "#2a1a14", "#432a1e", "#61402c", "#83593a"],
  cloth:  ["#5c1a16", "#9a2a1c", "#c8461e", "#e8782a", "#f6ad4a"],
  // cozy voxel interior (style study 2: "Interior Voxel Pack", measured: mahogany wood, brick-red plush, Christmas green,
  // mustard, cream wallpaper; shadows warm desaturated brown, never violet)
  mahog:   ["#1e0a0a", "#381110", "#591a14", "#7d2b1d", "#a0482e"],
  plush:   ["#3d0f12", "#6e1d1c", "#a52b26", "#cf4a36", "#ec7a52"],
  pine:    ["#0f2418", "#22492d", "#2f7a38", "#3f9a40", "#7ccb5a"],
  mustard: ["#6e4a1c", "#a8782e", "#dfb965", "#f0d690", "#fbeec0"],
  cream:   ["#6c524b", "#957455", "#c9ad8c", "#e6d2b4", "#f6ead6"],
  // Western Australian wheat belt, 1932 (The Emu War): red-brown earth, gold wheat, olive-grey gum leaves, khaki,
  // salmon-gum bark, emu plumage. Muted on purpose: big areas use steps 1-3 only.
  earth:   ["#3e1f18", "#6a3424", "#91503a", "#b06c4c", "#cc8e68"],
  wheat:   ["#6a4a24", "#9c7638", "#c49c4c", "#dcbc6c", "#efd89a"],
  gum:     ["#232a20", "#38432f", "#556043", "#76805c", "#a0a682"],
  khaki:   ["#3a321e", "#5e5232", "#87784a", "#ad9e68", "#cfc290"],
  bark:    ["#5a3830", "#8a5848", "#b47a62", "#d29c80", "#ebc2a4"],
  emu:     ["#18121a", "#2c2226", "#47382f", "#665241", "#8a7458"],
  // Strasbourg 1518 (The Dancing Plague): rose sandstone (cathedral, door frames), pastel plaster, grey-gold rye,
  // ergot (dark violet-black spurs). Big areas use steps 1-3.
  rose:    ["#4a2a30", "#7a4448", "#a8645e", "#c98a7c", "#e4b4a0"],
  plaster: ["#5e5446", "#8c7e66", "#bcae8c", "#dccfae", "#efe6cc"],
  rye:     ["#4a4630", "#756e46", "#9e9662", "#bfb682", "#dbd4a6"],
  ergot:   ["#120a14", "#24142a", "#3a2240"],
  // Central Siberia, 1908 (The Tunguska Event): dark spruce, lighter larch, weathered silver dead wood, bog peat, moss,
  // snow, reindeer coat. Muted on purpose: big areas use steps 1-2 only.
  taiga:   ["#101a17", "#1a2c24", "#26402f", "#385a3c", "#577650"],
  larch:   ["#1e2a1c", "#2f4428", "#486032", "#647c42", "#8c9c5c"],
  silver:  ["#2a2628", "#4a4644", "#6e6a64", "#958e84", "#bdb4a6"],
  peat:    ["#1a1310", "#2e2118", "#463322", "#624a30", "#806444"],
  moss:    ["#22261a", "#363e24", "#4e5830", "#6a7440", "#8c9256"],
  snow:    ["#56607a", "#8a96ac", "#b8c4d2", "#dde4ec", "#f6f9fb"],
  deer:    ["#1c1512", "#36281f", "#5a4331", "#82684f", "#bba98e"],
  // sky (weather.ts): fair-weather cloud (blue-grey base -> white sunlit top) and storm cloud (cumulonimbus, rain shafts)
  cloud:   ["#6a7896", "#96a2bc", "#c3cbdb", "#e4e9f1", "#fbfcfd"],
  storm:   ["#22263a", "#363b50", "#4f566c", "#737a8e", "#a2a7b4"],
  // Philippine tropics (Onoda, Lubang 1944-74): palm fronds (a warm green, yellower in the light), the jungle canopy
  // (deep blue-green), bamboo culms (yellow-green), dried nipa thatch, coconut-trunk grey. Big areas: steps 1-2.
  palm:    ["#14261c", "#1f4128", "#356232", "#56863e", "#8cb054"],
  jungle:  ["#0c1a16", "#14291f", "#1f3d29", "#2f5733", "#4d7840"],
  bamboo:  ["#2a3218", "#4a5626", "#6f7c34", "#9aa648", "#c4c872"],
  thatch:  ["#3c2a18", "#5e4426", "#86663a", "#a98a52", "#c8ad74"],
  coco:    ["#2e2824", "#4a423a", "#6a5e50", "#8c7e6a", "#b0a28a"],
  // Kamakura Japan, a mountain stream in autumn (Masamune vs. Muramasa): gold maple / ginkgo leaves (orange-gold, never
  // a deep red: no red may read as blood near a blade), cedar (sugi) blue-green, indigo (aizome) cloth, blade steel with a
  // white temper line, mountain-stream teal (the water tint), stream trout (olive back, silver flank, pale spots).
  momiji:  ["#4e2a16", "#80461c", "#b46e26", "#dc9a34", "#f2c95c"],
  sugi:    ["#0e1a17", "#16291f", "#21392a", "#2f4c35", "#466645"],
  indigo:  ["#0e1226", "#1a2244", "#28366a", "#3c5290", "#6a82b4"],
  steel:   ["#262a34", "#4e5462", "#828a9a", "#b8c0cc", "#e6ecf4"],
  stream:  ["#0a2228", "#103a3e", "#1a5a58", "#2e7e72", "#6aae9c", "#c6e6da"],
  trout:   ["#1c221e", "#343e32", "#56604a", "#8a927c", "#c0c6b8", "#eceee6"],
  // Bronze Age Crete and the Aegean (Daedalus and Icarus): warm limestone, silver-green olive leaves, dark cypress,
  // dry summer scrub, black volcanic sand (Santorini, 1988), feathers (warm white, cool shadow), beeswax.
  lime:    ["#3e3630", "#6a5c4e", "#9a8670", "#c4b296", "#e4d8bc", "#f6efdc"],
  olive:   ["#1c2220", "#313b32", "#4c5a46", "#6e7c60", "#98a284"],
  cypress: ["#0c1612", "#14231b", "#1e3426", "#2c4a32"],
  scrub:   ["#3a3020", "#5c4c2e", "#82703e", "#a89452", "#c8b676"],
  basalt:  ["#121116", "#1e1c22", "#2c2930", "#3e3a42", "#57525a"],
  feather: ["#6e6a78", "#a09aa6", "#cfc8c4", "#ece4d8", "#fdf8ee"],
  wax:     ["#5c3a14", "#94621e", "#c89236", "#e8bc58", "#fbe08e"],
  // Edo Japan (The 47 Ronin): cherry blossom (pale pink, never red), namako wall tiles (blue-black), old pine needles.
  sakura:  ["#6e4a58", "#a2727e", "#cfa2aa", "#ecccd0", "#fbecee"],
  namako:  ["#121520", "#1e2230", "#2e3444", "#444c5e", "#646e80"],
  kmatsu:  ["#0e1a16", "#16291f", "#20392a", "#2e4a33", "#466040"],
  // Abbottabad 2011 (Operation Neptune Spear): grey-white cement render (the compound walls and houses), the countdown amber.
  concrete: ["#2e2e32", "#4e4c4e", "#77736e", "#a29d94", "#cbc5b8"],
  amber:   ["#4a2606", "#8a4a0e", "#cc7e18", "#f2a83a", "#ffd88a"],
} as const satisfies Record<string, Ramp>;

export type RampName = keyof typeof RAW;
/** ramps by name, typed as plain string arrays (ramps differ in length; index past the end at your own risk) */
export const RAMPS: Record<RampName, Ramp> = RAW;

/** colour i of a ramp, clamped (negative i counts from the light end: -1 = lightest) */
export const ramp = (name: RampName, i: number) => {
  const r = RAMPS[name];
  const k = i < 0 ? r.length + i : i;
  return r[Math.max(0, Math.min(r.length - 1, k))];
};

/** one step darker / lighter inside the ramp that contains `hex`; falls back to ink when the colour is not in a ramp */
export const stepIn = (hex: string, d: number) => {
  for (const r of Object.values(RAMPS) as Ramp[]) {
    const i = r.indexOf(hex);
    if (i >= 0) return r[Math.max(0, Math.min(r.length - 1, i + d))];
  }
  return d < 0 ? RAMPS.ink[1] : hex;
};

/** every palette colour as [r, g, b] 0..255 (for quantising and for the palette check in references/) */
export const PALETTE_RGB: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (const r of Object.values(RAMPS) as Ramp[]) for (const h of r) {
    const n = parseInt(h.slice(1), 16);
    out.push([(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  }
  return out;
})();
