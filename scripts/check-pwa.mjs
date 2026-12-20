import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

function fail(message) {
  console.error(`PWA check failed: ${message}`);
  process.exitCode = 1;
}

function publicPath(url) {
  return path.join(root, "public", url.replace(/^\//, ""));
}

const manifestPath = path.join(root, "public", "manifest.webmanifest");
const serviceWorkerPath = path.join(root, "public", "sw.js");

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));

if (manifest.start_url !== "/") fail("manifest.start_url must be /");
if (manifest.scope !== "/") fail("manifest.scope must be /");
if (manifest.display !== "standalone") fail("manifest.display must be standalone");

if (!Array.isArray(manifest.icons) || manifest.icons.length < 2) {
  fail("manifest must define install icons");
}

for (const icon of manifest.icons ?? []) {
  if (!icon.src) {
    fail("manifest icon is missing src");
    continue;
  }
  if (!existsSync(publicPath(icon.src))) {
    fail(`manifest icon is missing on disk: ${icon.src}`);
  }
}

const sw = await readFile(serviceWorkerPath, "utf8");
if (!sw.includes('const cacheName = "ewd-reading-v47";')) fail("ice adult actions require the v47 cache");
const appShellMatch = sw.match(/const appShell = \[([\s\S]*?)\];/);
if (!appShellMatch) fail("service worker appShell array not found");

const cachedUrls = [...(appShellMatch?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((match) => match[1]);
if (!cachedUrls.includes("/assets/dragons/dragons-v2.png")) fail("dragon scene artwork must be cached");
const dragonArtwork = [
  "/assets/dragons/adult-ice/ground.webp",
  "/assets/dragons/adult-ice/eat.webp",
  "/assets/dragons/adult-ice/air-0.webp",
  "/assets/dragons/adult-ice/air-1.webp",
  "/assets/dragons/adult-ice/air-2.webp",
  "/assets/dragons/adult-ice/air-3.webp",
  "/assets/dragons/adult-ice/air-4.webp",
  "/assets/dragons/adult-ice/air-5.webp",
  "/assets/dragons/adult-ice/air-6.webp",
  "/assets/dragons/adult-ice/air-7.webp",
  "/assets/dragons/adult-ice/air-8.webp",
  "/assets/dragons/adult-ice/attack-0.webp",
  "/assets/dragons/adult-ice/attack-1.webp",
  "/assets/dragons/adult-ice/attack-2.webp",
  "/assets/dragons/adult-ice/attack-3.webp",
  "/assets/dragons/adult-ice/attack-4.webp",
  "/assets/dragons/adult-ice/attack-5.webp",
  "/assets/dragons/adult-ice/attack-6.webp",
  "/assets/dragons/adult-ice/attack-7.webp",
  "/assets/dragons/adult-ice/attack-8.webp",
  "/assets/dragons/eggs/spotted.webp",
  "/assets/dragons/eggs/striped.webp",
  "/assets/dragons/eggs/diamond.webp",
  "/assets/dragons/habitats/lava-open-foreground.webp",
  "/assets/dragons/habitats/lava-stone-platform.webp",
  "/assets/dragons/habitats/lava-central-volcano.webp",
  "/assets/dragons/habitats/lava-waterfall.webp",
  "/assets/dragons/props/ancient-dragon-relic.webp",
  "/assets/dragons/props/lava-crystal.webp",
  "/assets/dragons/adult-fire.webp",
  "/assets/dragons/adult-thunder/stand.webp",
  "/assets/dragons/adult-thunder/walk.webp",
  ...Array.from({ length: 55 }, (_, frame) => `/assets/dragons/adult-thunder/tail-attack/${String(frame + 1).padStart(3, "0")}.webp`),
  ...Array.from({ length: 62 }, (_, frame) => `/assets/dragons/adult-fire/tail-attack/${String(frame + 1).padStart(3, "0")}.webp`),
  "/assets/dragons/adult-thunder/move/001.webp",
  "/assets/dragons/adult-thunder/move/004.webp",
  "/assets/dragons/adult-thunder/move/007.webp",
  "/assets/dragons/adult-thunder/move/010.webp",
  "/assets/dragons/adult-thunder/move/013.webp",
  "/assets/dragons/adult-thunder/move/016.webp",
  "/assets/dragons/adult-thunder/move/019.webp",
  "/assets/dragons/adult-thunder/move/022.webp",
  "/assets/dragons/adult-thunder/move/025.webp",
  "/assets/dragons/adult-thunder/move/027.webp",
  "/assets/dragons/adult-thunder/move/030.webp",
  "/assets/dragons/adult-thunder/move/033.webp",
  "/assets/dragons/adult-thunder/move/036.webp",
  "/assets/dragons/adult-thunder/move/039.webp",
  "/assets/dragons/adult-thunder/move/041.webp",
  "/assets/dragons/adult-thunder/move/043.webp",
  "/assets/dragons/adult-thunder/move/045.webp",
  "/assets/dragons/adult-thunder/move/047.webp",
  "/assets/dragons/adult-thunder/flight/001.webp",
  "/assets/dragons/adult-thunder/flight/004.webp",
  "/assets/dragons/adult-thunder/flight/006.webp",
  "/assets/dragons/adult-thunder/flight/007.webp",
  "/assets/dragons/adult-thunder/flight/008.webp",
  "/assets/dragons/adult-thunder/flight/009.webp",
  "/assets/dragons/adult-thunder/flight/010.webp",
  "/assets/dragons/adult-thunder/flight/011.webp",
  "/assets/dragons/adult-thunder/flight/012.webp",
  "/assets/dragons/adult-thunder/flight/013.webp",
  "/assets/dragons/adult-thunder/flight/014.webp",
  "/assets/dragons/adult-thunder/flight/015.webp",
  "/assets/dragons/adult-thunder/flight/016.webp",
  "/assets/dragons/adult-thunder/flight/017.webp",
  "/assets/dragons/adult-thunder/flight/018.webp",
  "/assets/dragons/adult-thunder/flight/019.webp",
  "/assets/dragons/adult-thunder/flight/020.webp",
  "/assets/dragons/adult-thunder/flight/021.webp",
  "/assets/dragons/adult-thunder/flight/022.webp",
  "/assets/dragons/adult-thunder/flight/023.webp",
  "/assets/dragons/adult-thunder/flight/024.webp",
  "/assets/dragons/adult-thunder/flight/025.webp",
  "/assets/dragons/adult-thunder/flight/026.webp",
  "/assets/dragons/adult-thunder/flight/027.webp",
  "/assets/dragons/adult-thunder/flight/028.webp",
  "/assets/dragons/adult-thunder/flight/030.webp",
  "/assets/dragons/adult-thunder/flight/032.webp",
  "/assets/dragons/adult-thunder/flight/033.webp",
  "/assets/dragons/adult-thunder/flight/035.webp",
  "/assets/dragons/adult-thunder/flight/037.webp",
  "/assets/dragons/adult-thunder/flight/039.webp",
  "/assets/dragons/adult-thunder/flight/041.webp",
  "/assets/dragons/adult-thunder/flight/043.webp",
  "/assets/dragons/adult-thunder/flight/044.webp",
  "/assets/dragons/adult-thunder/breath/001.webp",
  "/assets/dragons/adult-thunder/breath/002.webp",
  "/assets/dragons/adult-thunder/breath/003.webp",
  "/assets/dragons/adult-thunder/breath/004.webp",
  "/assets/dragons/adult-thunder/breath/005.webp",
  "/assets/dragons/adult-thunder/breath/006.webp",
  "/assets/dragons/adult-thunder/breath/007.webp",
  "/assets/dragons/adult-thunder/breath/008.webp",
  "/assets/dragons/adult-thunder/breath/009.webp",
  "/assets/dragons/adult-thunder/breath/010.webp",
  "/assets/dragons/adult-thunder/breath/011.webp",
  "/assets/dragons/adult-thunder/breath/012.webp",
  "/assets/dragons/adult-thunder/breath/013.webp",
  "/assets/dragons/adult-thunder/breath/014.webp",
  "/assets/dragons/adult-thunder/breath/015.webp",
  "/assets/dragons/adult-thunder/breath/016.webp",
  "/assets/dragons/adult-thunder/breath/017.webp",
  "/assets/dragons/adult-thunder/breath/018.webp",
  "/assets/dragons/adult-thunder/breath/019.webp",
  "/assets/dragons/adult-thunder/breath/020.webp",
  "/assets/dragons/adult-thunder/breath/021.webp",
  "/assets/dragons/adult-thunder/breath/022.webp",
  "/assets/dragons/adult-thunder/breath/023.webp",
  "/assets/dragons/adult-thunder/breath/024.webp",
  "/assets/dragons/adult-thunder/breath/025.webp",
  "/assets/dragons/adult-thunder/breath/026.webp",
  "/assets/dragons/adult-thunder/breath/027.webp",
  "/assets/dragons/adult-thunder/breath/028.webp",
  "/assets/dragons/adult-thunder/breath/029.webp",
  "/assets/dragons/adult-thunder/breath/030.webp",
  "/assets/dragons/adult-thunder/breath/031.webp",
  "/assets/dragons/adult-thunder/breath/032.webp",
  "/assets/dragons/adult-thunder/breath/033.webp",
  "/assets/dragons/adult-thunder/breath/034.webp",
  "/assets/dragons/adult-thunder/breath/035.webp",
  "/assets/dragons/adult-thunder/breath/036.webp",
  "/assets/dragons/adult-thunder/breath/037.webp",
  "/assets/dragons/adult-thunder/breath/038.webp",
  "/assets/dragons/adult-thunder/breath/039.webp",
  "/assets/dragons/adult-thunder/breath/040.webp",
  "/assets/dragons/adult-thunder/breath/041.webp",
  "/assets/dragons/adult-thunder/breath/042.webp",
  "/assets/dragons/adult-thunder/breath/043.webp",
  "/assets/dragons/adult-thunder/breath/044.webp",
  "/assets/dragons/adult-thunder/breath/045.webp",
  "/assets/dragons/adult-thunder/breath/046.webp",
  "/assets/dragons/adult-thunder/breath/047.webp",
  "/assets/dragons/adult-thunder/breath/048.webp",
  "/assets/dragons/adult-thunder/breath/049.webp",
  "/assets/dragons/adult-thunder/breath/050.webp",
  "/assets/dragons/adult-thunder/breath/051.webp",
  "/assets/dragons/adult-thunder/breath/052.webp",
  "/assets/dragons/adult-thunder/breath/053.webp",
  "/assets/dragons/adult-thunder/breath/054.webp",
  "/assets/dragons/adult-thunder/breath/055.webp",
  "/assets/dragons/adult-thunder/breath/056.webp",
  "/assets/dragons/adult-thunder/breath/057.webp",
  "/assets/dragons/adult-thunder/breath/058.webp",
  "/assets/dragons/adult-thunder/breath/059.webp",
  "/assets/dragons/adult-thunder/breath/060.webp",
  "/assets/dragons/adult-thunder/breath/061.webp",
  "/assets/dragons/adult-thunder/breath/062.webp",
  "/assets/dragons/adult-thunder/breath/063.webp",
  "/assets/dragons/adult-thunder/breath/064.webp",
  "/assets/dragons/adult-thunder/breath/065.webp",
  "/assets/dragons/adult-thunder/breath/066.webp",
  "/assets/dragons/adult-thunder/breath/067.webp",
  "/assets/dragons/adult-thunder/breath/068.webp",
  "/assets/dragons/adult-thunder/breath/069.webp",
  "/assets/dragons/adult-thunder/breath/070.webp",
  "/assets/dragons/adult-thunder/breath/071.webp",
  "/assets/dragons/adult-thunder/breath/072.webp",
  "/assets/dragons/adult-thunder/breath/073.webp",
  "/assets/dragons/adult-thunder/breath/074.webp",
  "/assets/dragons/adult-thunder/breath/075.webp",
  "/assets/dragons/adult-thunder/breath/076.webp",
  "/assets/dragons/adult-thunder/breath/077.webp",
  "/assets/dragons/adult-thunder/breath/078.webp",
  "/assets/dragons/adult-thunder/breath/079.webp",
  "/assets/dragons/adult-thunder/breath/080.webp",
  "/assets/dragons/adult-thunder/breath/081.webp",
  "/assets/dragons/adult-thunder/breath/082.webp",
  "/assets/dragons/adult-thunder/breath/083.webp",
  "/assets/dragons/adult-fire/standing.webp",
  "/assets/dragons/adult-fire/walk.webp",
  ...Array.from({ length: 42 }, (_, frame) => `/assets/dragons/adult-fire/flight/${String(frame + 1).padStart(3, "0")}.webp`),
  ...Array.from({ length: 76 }, (_, frame) => `/assets/dragons/adult-fire/breath/${String(frame + 1).padStart(3, "0")}.webp`),
  "/assets/dragons/baby/neutral.webp",
  "/assets/dragons/baby/flight-takeoff.webp",
  "/assets/dragons/baby/flight-move.webp",
  "/assets/dragons/baby/flight-hover.webp",
  "/assets/dragons/baby/fire-flight-takeoff.webp",
  "/assets/dragons/baby/fire-flight-move.webp",
  "/assets/dragons/baby/thunder-flight-takeoff.webp",
  "/assets/dragons/baby/thunder-flight-move.webp",
  "/assets/dragons/baby/thunder-tail-attack.webp",
  "/assets/dragons/baby/fire-tail-attack.webp",
  "/assets/dragons/baby/fire-breath.webp",
  "/assets/dragons/baby/thunder-breath.webp",
  "/assets/dragons/baby/fire-eat.webp",
  "/assets/dragons/baby/thunder-eat.webp",
  "/assets/dragons/adult-fire/feed-eat.webp",
  "/assets/dragons/adult-thunder/feed-eat.webp",
  "/assets/dragons/food/basic.webp",
  "/assets/dragons/food/magic.webp",
  "/assets/dragons/baby/walk-bde.webp",
  "/assets/dragons/baby/fire-walk-bde.webp",
  "/assets/dragons/baby/thunder-walk-bde.webp",
  "/assets/dragons/baby/ice-walk-bde.webp",
  "/assets/dragons/baby/sit-sequence.webp",
  "/assets/dragons/baby/fire-sit-sequence.webp",
  "/assets/dragons/baby/ice-sit-sequence.webp",
  "/assets/dragons/baby/ice-flight-takeoff.webp",
  "/assets/dragons/baby/ice-flight-move.webp",
  "/assets/dragons/baby/ice-tail-attack.webp",
  "/assets/dragons/baby/ice-breath.webp",
  "/assets/dragons/baby/ice-eat.webp",
  "/assets/dragons/baby/thunder-sit-sequence.webp",
  "/assets/dragons/baby/breathe.webp",
  "/assets/dragons/baby/blink.webp",
  "/assets/dragons/baby/fire-breathe.webp",
  "/assets/dragons/baby/fire-blink.webp",
  "/assets/dragons/baby/thunder-breathe.webp",
  "/assets/dragons/baby/thunder-blink.webp",
  "/assets/dragons/baby/ice-breathe.webp",
  "/assets/dragons/baby/ice-blink.webp",
  "/assets/dragons/baby/fire.webp",
  "/assets/dragons/baby/thunder.webp",
  "/assets/dragons/baby/ice.webp",
];
for (const url of dragonArtwork) {
  if (!cachedUrls.includes(url)) fail(`dragon artwork must be cached: ${url}`);
}
for (const url of cachedUrls) {
  if (url === "/") continue;
  if (!existsSync(publicPath(url))) {
    fail(`service worker cache target is missing on disk: ${url}`);
  }
}

if (!sw.includes("event.request.mode === \"navigate\"")) {
  fail("service worker must handle navigation fallback");
}

if (!process.exitCode) {
  console.log("PWA check passed");
}
