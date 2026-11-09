// usage: node scripts/pixel-stills.mjs <outPrefix> <frame,frame,...> [scale] [compId] [inputPropsJson]
// Bundles once and renders stills (GPU via ANGLE, jpeg). PIXEL_ENTRY=src/sandboxes/<n>/index.tsx picks the entry
// (default src/index.ts). compId defaults to PixelTest. Example props: '{"pixel":{"cell":4,"quant":true}}'
import fs from "node:fs";
// each bundle copies public/ into the temp dir: keep bundles on a big drive
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP; }
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [prefix, frames, scale = "0.5", id = "PixelTest", props = "{}"] = process.argv.slice(2);
const inputProps = JSON.parse(props);
const browserExecutable = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const chromiumOptions = { gl: "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.PIXEL_ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions, inputProps });
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 90, scale: Number(scale),
    browserExecutable, chromiumOptions, inputProps, timeoutInMilliseconds: 180000, onBrowserLog });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
