// One-time setup of the Remotion project the skill renders in. Safe to re-run: it never overwrites a file that exists.
// usage (from anywhere): node <skill>/templates/scripts/setup_project.mjs [projectDir=D:/remotion-shorts]
// Creates the folders, package.json + tsconfig.json (pinned versions that are proven with this engine), installs the
// npm packages, copies the skill's scripts into <projectDir>/scripts/ and installs the bundled assets:
//   assets/kenney/*.zip -> unpacked, then -> <projectDir>/assets/kenney/ (source packs, input for img2vox.py)
//   assets/vox/    -> <projectDir>/public/pixel/vox/ (the converted voxel library, ready to load)
//   assets/items/  -> <projectDir>/public/pixel/items/
//   assets/voice/  -> <projectDir>/assets/voice/ (narrator reference clip, Kokoro bm_george)
// Existing asset files are kept. Python, ffmpeg and the voice venv: README.md.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(process.argv[2] || "D:/remotion-shorts");
const tmp = path.join(path.parse(dir).root, "remotion-tmp");

const DEPS = {
  "remotion": "4.0.542", "@remotion/cli": "4.0.542", "@remotion/three": "4.0.542", "@remotion/bundler": "4.0.542",
  "@remotion/renderer": "4.0.542", "three": "0.187.0", "@react-three/fiber": "9.8.2",
  "@react-three/postprocessing": "3.0.4", "postprocessing": "6.39.6", "react": "19.3.1", "react-dom": "19.3.1",
};
const DEV = { "typescript": "7.0.2", "@types/react": "19.3.0", "@types/three": "0.187.0", "esbuild": "0.28.2" };

for (const d of ["src/videos", "src/sandboxes", "scripts", "projects", "out", "public/pixel/vox", "public/pixel/items", "assets/kenney"])
  fs.mkdirSync(path.join(dir, d), { recursive: true });
fs.mkdirSync(tmp, { recursive: true });

const write = (f, s) => {
  const p = path.join(dir, f);
  if (fs.existsSync(p)) return console.log("keep  ", p);
  fs.writeFileSync(p, s); console.log("write ", p);
};
write("package.json", JSON.stringify({
  name: "remotion-shorts", version: "1.0.0", private: true, type: "module",
  scripts: { studio: "remotion studio", render: "remotion render" }, dependencies: DEPS, devDependencies: DEV,
}, null, 2) + "\n");
write("tsconfig.json", JSON.stringify({
  compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "Bundler", jsx: "react-jsx", strict: true,
    skipLibCheck: true, esModuleInterop: true, noEmit: true, lib: ["DOM", "ES2022"] },
  include: ["src"],
}, null, 2) + "\n");
write(".gitignore", "node_modules/\nout/\n");

for (const f of fs.readdirSync(here)) {
  if (!/\.(mjs|py|sh|ts)$/.test(f) || f === "setup_project.mjs") continue;
  fs.copyFileSync(path.join(here, f), path.join(dir, "scripts", f)); // scripts follow the skill: always refreshed
}
console.log("copied scripts ->", path.join(dir, "scripts"));

// bundled assets (skip files that already exist, so local edits survive a re-run)
const repo = path.resolve(here, "../..");
// the Kenney packs ship as zips: unpack them inside the repo first (assets/kenney/<pack>/, git-ignored)
try { execSync(`python "${path.join(repo, "assets", "unpack.py")}"`, { stdio: "inherit" }); }
catch { console.warn("could not run assets/unpack.py (Python on PATH?): Kenney source packs not unpacked"); }
const copyTree = (src, dst) => {
  if (!fs.existsSync(src)) return 0;
  let n = 0;
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); n += copyTree(s, d); }
    else if (!e.name.endsWith(".zip") && !fs.existsSync(d)) { fs.copyFileSync(s, d); n++; }
  }
  return n;
};
for (const [src, dst] of [["assets/kenney", "assets/kenney"], ["assets/vox", "public/pixel/vox"], ["assets/items", "public/pixel/items"], ["assets/voice", "assets/voice"]]) {
  fs.mkdirSync(path.join(dir, dst), { recursive: true });
  console.log(`assets ${src} -> ${dst}: ${copyTree(path.join(repo, src), path.join(dir, dst))} new files`);
}

console.log("npm install in", dir);
execSync("npm install", { cwd: dir, stdio: "inherit" });
console.log(`\nDone. Render temp folder: ${tmp} (pass REMOTION_TMP=${tmp.replace(/\\/g, "/")} to the stills/render scripts).`);
