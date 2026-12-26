// Process only the web build. The Blender inputs and native builds keep
// their original textures, including the two photographs in photo-fish.glb.
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
  EXTTextureWebP,
} from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const mib = 1024 * 1024;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
  });
await MeshoptEncoder.ready;

async function compress(file) {
  const bytes = await readFile(file);
  const source = await io.binaryToJSON(bytes);
  // The scenic models are already compressed by their Blender pipeline.
  if (source.json.extensionsUsed?.includes("EXT_meshopt_compression")) return;
  const doc = await io.readJSON(source);
  for (const texture of doc.getRoot().listTextures()) {
    if (texture.getMimeType() !== "image/png") continue;
    const image = texture.getImage();
    const webp = await sharp(image)
      .webp({ quality: 94, alphaQuality: 100, effort: 5 })
      .toBuffer();
    if (webp.length >= image.length) continue;
    doc.createExtension(EXTTextureWebP).setRequired(true);
    texture.setImage(webp).setMimeType("image/webp");
  }
  // Apply the codec alone. The swimming, breathing and planting shaders
  // rely on the original vertex attributes, morph targets and local space.
  // Expand sparse morph deltas so Meshopt can encode those buffers too.
  for (const accessor of doc.getRoot().listAccessors())
    if (accessor.getSparse()) accessor.setSparse(false);
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  const output = await io.writeBinary(doc);
  if (output.length < bytes.length) await writeFile(file, output);
}

for (const entry of await readdir("dist", {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  if (file.endsWith(".glb")) await compress(file);
  const { size } = await stat(file);
  if (size > 25 * mib) throw new Error(`${file} 超过 Pages 单文件 25 MiB 限制`);
  if (file.endsWith(".glb")) console.log(file, (size / mib).toFixed(2), "MiB");
}
