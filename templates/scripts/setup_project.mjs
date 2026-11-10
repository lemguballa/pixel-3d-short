// One-time setup of the Remotion project the skill renders in. Safe to re-run: it never overwrites a file that exists.
// usage (from anywhere): node <skill>/templates/scripts/setup_project.mjs [projectDir=D:/remotion-shorts]
// Creates the folders, package.json + tsconfig.json (pinned versions that are proven with this engine), installs the
// npm packages, and copies the skill's scripts into <projectDir>/scripts/. Python, ffmpeg and the voice venv: README.md.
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

for (const d of ["src/videos", "src/sandboxes", "scripts", "projects", "out", "public/pixel/vox", "assets/kenney"])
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

console.log("npm install in", dir);
execSync("npm install", { cwd: dir, stdio: "inherit" });
console.log(`\nDone. Render temp folder: ${tmp} (pass REMOTION_TMP=${tmp.replace(/\\/g, "/")} to the stills/render scripts).`);
