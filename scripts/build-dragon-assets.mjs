import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = resolve(root, "assets/dragons/source");
const output = resolve(root, "public/assets/dragons");
const iceOutput = resolve(output, "adult-ice");
await mkdir(iceOutput, { recursive: true });
for (const sheet of ["ground", "air", "attack", "eat"]) {
  const image = sharp(resolve(source, "adult-ice", sheet + ".png"));
  if (sheet === "ground" || sheet === "eat") {
    await image.webp({ lossless: true }).toFile(resolve(iceOutput, sheet + ".webp"));
    continue;
  }
  for (let frame = 0; frame < 9; frame++) {
    await image.clone().extract({ left: frame % 3 * 480, top: Math.floor(frame / 3) * 400, width: 480, height: 400 })
      .webp({ lossless: true }).toFile(resolve(iceOutput, `${sheet}-${frame}.webp`));
  }
}

const thunderFlightFrames = [1, 4, ...Array.from({ length: 22 }, (_, i) => i + 6), 28, 30, 32, 33, 35, 37, 39, 41, 43, 44];
const images = [
  ...["spotted", "striped", "diamond"].map((name) => [`eggs/${name}`, `eggs/${name}`, 1024]),
  ...["lava-open-foreground", "lava-stone-platform", "lava-central-volcano", "lava-waterfall"]
    .map((name) => [`backgrounds/${name}`, `habitats/${name}`, 1600]),
  ...["ancient-dragon-relic", "lava-crystal"].map((name) => [`props/${name}`, `props/${name}`, 640]),
  ...["neutral", "fire", "ice", "blink", "breathe"].map((name) => [`baby/${name}`, `baby/${name}`, 1024]),
  ["baby/walk-bde", "baby/walk-bde", 2400],
  ["baby/fire-walk-bde", "baby/fire-walk-bde", 2400],
  ["baby/thunder-walk-bde", "baby/thunder-walk-bde", 2400],
  ["baby/ice-walk-bde", "baby/ice-walk-bde", 2400],
  ["baby/sit-sequence", "baby/sit-sequence", 5120],
  ["baby/fire-sit-sequence", "baby/fire-sit-sequence", 5120],
  ["baby/ice-sit-sequence", "baby/ice-sit-sequence", 4096],
  ["baby/thunder-sit-sequence", "baby/thunder-sit-sequence", 5120],
  ...["takeoff", "move", "hover"].map((motion) => [`baby/flight-${motion}`, `baby/flight-${motion}`, 3840]),
  ...["takeoff", "move"].map((motion) => [`baby/fire-flight-${motion}`, `baby/fire-flight-${motion}`, 1774]),
  ...["takeoff", "move"].map((motion) => [`baby/thunder-flight-${motion}`, `baby/thunder-flight-${motion}`, 3072]),
  ["baby/thunder-tail-attack", "baby/thunder-tail-attack", 3606],
  ["baby/fire-tail-attack", "baby/fire-tail-attack", 3606],
  ["baby/fire-breath", "baby/fire-breath", 3040],
  ["baby/thunder-breath", "baby/thunder-breath", 3280],
  ...["flight-takeoff", "flight-move", "tail-attack", "breath", "eat"].map(motion => [`baby/ice-${motion}`, `baby/ice-${motion}`, 2880]),
  ["baby/fire-eat", "baby/fire-eat", 2880],
  ["baby/thunder-eat", "baby/thunder-eat", 2880],
  ...["fire", "thunder"].map(element => [`adult-${element}/feed-eat`, `adult-${element}/feed-eat`, 1536]),
  ["food/basic", "food/basic", 4608],
  ["food/magic", "food/magic", 4608],
  ["baby/lightning", "baby/thunder", 1024],
  ...["fire", "lightning", "ice"].flatMap((element) => ["blink", "breathe"].map((motion) =>
    [`baby/${element}-${motion}`, `baby/${element === "lightning" ? "thunder" : element}-${motion}`, 1024])),
  ["adult-fire/adult", "adult-fire", 1200],
  ...thunderFlightFrames.map(frame => {
    const name = `adult-thunder/flight/${String(frame).padStart(3, "0")}`;
    return [name, name, 1204];
  }),
  ...[1, 4, 7, 10, 13, 16, 19, 22, 25, 27, 30, 33, 36, 39, 41, 43, 45, 47].map(frame => {
    const name = `adult-thunder/move/${String(frame).padStart(3, "0")}`;
    return [name, name, 1204];
  }),
  ["adult-thunder/stand", "adult-thunder/stand", 3810],
  ["adult-thunder/walk", "adult-thunder/walk", 3472],
  ...[["thunder", 55], ["fire", 62]].flatMap(([element, frames]) => Array.from({ length: frames }, (_, frame) => {
    const name = `adult-${element}/tail-attack/${String(frame + 1).padStart(3, "0")}`;
    return [name, name, 1204];
  })),
  ...Array.from({ length: 83 }, (_, frame) => {
    const name = `adult-thunder/breath/${String(frame + 1).padStart(3, "0")}`;
    return [name, name, 1204];
  }),
  ...Array.from({ length: 42 }, (_, frame) => {
    const name = `adult-fire/flight/${String(frame + 1).padStart(3, "0")}`;
    return [name, name, 1204];
  }),
  ["adult-fire/standing", "adult-fire/standing", 3200],
  ["adult-fire/walk", "adult-fire/walk", 3200],
  ...["blink-closed", "breathe-in", "01-mouth-opening", "02-forward", "03-head-rising", "04-head-raised", "charge"]
    .map((name) => [`adult-fire/${name}`, `adult-fire/${name}`, 1200]),
  ["effects/fire-stream", "effects/fire-stream", 1200],
];

for (const [input, name, width] of images) {
  const file = resolve(output, `${name}.webp`);
  await mkdir(dirname(file), { recursive: true });
  const nativeFeeding = name.endsWith("-eat") || name.startsWith("food/") || name === "adult-fire/standing" || name === "adult-thunder/stand" || name.startsWith("adult-thunder/breath/") || name.startsWith("adult-thunder/tail-attack/") || name.startsWith("adult-fire/tail-attack/") || name.startsWith("adult-thunder/flight/") || name.startsWith("adult-thunder/move/") || name.startsWith("adult-fire/flight/");
  const image = sharp(resolve(source, `${input}.png`));
  if (!nativeFeeding) image.resize({ width, withoutEnlargement: true });
  await image.webp((nativeFeeding || name.startsWith("baby/ice-flight-") || name === "adult-thunder/walk" || name === "adult-fire/walk" || name.endsWith("walk-bde") || name.endsWith("sit-sequence") || name.endsWith("tail-attack") || name.endsWith("-breath")) ? { lossless: true } : { quality: name.includes("flight-") ? 85 : 90, alphaQuality: 100 }).toFile(file);
}
// Adult breath stays a native-resolution sequence to avoid one huge decoded atlas.
for (let frame = 1; frame <= 76; frame++) {
  const name = `adult-fire/breath/${String(frame).padStart(3, "0")}`;
  const file = resolve(output, `${name}.webp`);
  await mkdir(dirname(file), { recursive: true });
  await sharp(resolve(source, `${name}.png`)).webp({ lossless: true }).toFile(file);
}
console.log(`Dragon assets: ${images.length + 76} WebP files built from assets/dragons/source`);
