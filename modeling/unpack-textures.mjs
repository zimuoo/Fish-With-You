// Recover the two embedded PNGs for Blender without overwriting local artwork.
import { readFile, writeFile } from "node:fs/promises";
const glb = await readFile(
  new URL("../public/photo-fish.glb", import.meta.url),
);
const end = 20 + glb.readUInt32LE(12);
const { images, bufferViews } = JSON.parse(glb.toString("utf8", 20, end));
for (const name of ["danio", "skirt"]) {
  const image = images.find(
    (i) => i.name === name && i.mimeType === "image/png",
  );
  if (!image) throw new Error("Missing embedded texture " + name);
  const view = bufferViews[image.bufferView];
  const start = end + 8 + (view.byteOffset ?? 0);
  const bytes = glb.subarray(start, start + view.byteLength);
  if (bytes.length !== view.byteLength)
    throw new Error("Incomplete texture " + name);
  try {
    await writeFile(new URL(name + ".png", import.meta.url), bytes, {
      flag: "wx",
    });
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    console.log("Kept existing " + name + ".png");
  }
}
