import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const dist = join(root, "dist");
const requiredFiles = [
  "index.html",
  "manifest.webmanifest",
  "icon.svg",
  "apple-touch-icon.png",
  "sw.js"
];

for (const file of requiredFiles) {
  if (!existsSync(join(dist, file))) throw new Error("Missing PWA build artifact: dist/" + file);
}

const html = readFileSync(join(dist, "index.html"), "utf8");
const manifest = JSON.parse(readFileSync(join(dist, "manifest.webmanifest"), "utf8"));
const worker = readFileSync(join(dist, "sw.js"), "utf8");
const wrangler = JSON.parse(readFileSync(join(root, "wrangler.jsonc"), "utf8"));
const icon = readFileSync(join(dist, "apple-touch-icon.png"));

if (!html.includes('rel="manifest"') || !html.includes('rel="apple-touch-icon"')) {
  throw new Error("index.html is missing PWA manifest or iOS icon links");
}
if (manifest.display !== "standalone" || manifest.orientation !== "portrait") {
  throw new Error("PWA manifest must use standalone portrait mode");
}
if (!manifest.icons.some(iconEntry =>
  iconEntry.src === "/apple-touch-icon.png" &&
  iconEntry.sizes === "180x180" &&
  iconEntry.type === "image/png"
)) {
  throw new Error("PWA manifest is missing the 180x180 iOS PNG icon");
}
if (icon.length < 24 || icon.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
  throw new Error("apple-touch-icon.png is not a valid PNG");
}
if (icon.readUInt32BE(16) !== 180 || icon.readUInt32BE(20) !== 180) {
  throw new Error("apple-touch-icon.png must be 180x180");
}

const assetDirectory = join(dist, "assets");
const builtAssets = readdirSync(assetDirectory)
  .filter(name => name.endsWith(".js") || name.endsWith(".css"))
  .map(name => "/assets/" + name);
if (!builtAssets.some(name => name.endsWith(".js")) || !builtAssets.some(name => name.endsWith(".css"))) {
  throw new Error("Expected both JavaScript and CSS bundles in dist/assets");
}
for (const asset of builtAssets) {
  if (!worker.includes(asset)) throw new Error("Service worker does not precache " + asset);
}
if (worker.includes("__BUILD_ASSETS__") || !worker.includes('BUILD_ASSETS.join("|")')) {
  throw new Error("Service worker build placeholders or cache versioning are invalid");
}
if (!worker.includes('caches.match("/index.html")') || !worker.includes('request.mode === "navigate"')) {
  throw new Error("Service worker is missing the offline navigation fallback");
}
if (wrangler.assets?.directory !== "./dist" ||
    wrangler.assets?.not_found_handling !== "single-page-application") {
  throw new Error("Wrangler static asset configuration does not match the Vite build output");
}

console.log("PWA release artifacts verified: manifest, iOS icon, offline shell, hashed bundles and Wrangler assets.");
