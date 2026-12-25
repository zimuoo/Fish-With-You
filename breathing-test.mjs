import { arowana } from "./arowana.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { breathe } from "./breathing.js";
import { species } from "./catalog.js";
import { photoName } from "./photo.js";

const fish = new Map();
for (const file of ["freshwater", "collection", "eater", "photo-fish"]) {
  const bytes = readFileSync(new URL("./public/" + file + ".glb", import.meta.url));
  const { nodes, meshes, accessors, bufferViews } = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  const bin = 28 + bytes.readUInt32LE(12);
  function floats(index) {
    const accessor = accessors[index];
    const view = bufferViews[accessor.bufferView];
    assert.equal(accessor.componentType, 5126);
    if (accessor.sparse) {
      const { count, indices, values } = accessor.sparse;
      assert.equal(indices.componentType, 5123);
      assert.equal(accessor.type, "VEC3");
      assert.equal(view, undefined);
      const offset = ref => bytes.byteOffset + bin +
        (bufferViews[ref.bufferView].byteOffset ?? 0) + (ref.byteOffset ?? 0);
      const ids = new Uint16Array(bytes.buffer, offset(indices), count);
      const data = new Float32Array(bytes.buffer, offset(values), 3 * count);
      const result = new Float32Array(3 * accessor.count);
      ids.forEach((id, i) => result.set(data.subarray(3*i, 3*i+3), 3*id));
      return result;
    }
    assert.ok(!view.byteStride);
    return new Float32Array(bytes.buffer,
      bytes.byteOffset + bin + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0),
      accessor.count * (accessor.type === "VEC3" ? 3 : 2));
  }
  for (const node of nodes) {
    if (!node.children) continue;
    const parts = node.children.map(i => meshes[nodes[i].mesh]).filter(Boolean);
    fish.set(node.name, { parts, accessors, floats });
  }
}
let count = 0;
for (const [type, [name, , , speed]] of species.entries()) {
  if (!speed && name !== "Eater") continue;
  if (name === "Arowana") {
    const model = arowana({}, {});
    const skin = model.getObjectByName("ArowanaSkin");
    for (const [phase, key, axis] of [[1.48, "Inhale", "y"], [3.67, "Exhale", "z"]]) {
      breathe(model, phase);
      const index = skin.morphTargetDictionary[key];
      assert(skin.morphTargetInfluences[index] > .95);
      const attr = skin.geometry.morphAttributes.position[index];
      const values = Array.from({length: attr.count}, (_, i) => axis === "y" ? attr.getY(i) : attr.getZ(i));
      assert(Math.min(...values) < -.002 && Math.max(...values) > .002);
    }
    count++;
    continue;
  }
  const id = photoName(type) ?? name;
  const { parts, accessors, floats } = fish.get(id);
  for (const suffix of ["Operculum", "GillSlit"]) {
    const mesh = parts.find(p => p.name.endsWith(suffix));
    assert.ok(mesh, id + suffix);
    const key = mesh.extras.targetNames.indexOf("Exhale");
    const delta = accessors[mesh.primitives[0].targets[key].POSITION];
    assert.ok(delta.min[2] < -.002 && delta.max[2] > .002, id);
  }
  const oral = name === "Eater" ? ["SuckerLip"] : ["Lip", "Mouth"];
  for (const suffix of oral) {
    const mesh = parts.find(p => p.name.endsWith(suffix));
    assert.ok(mesh, id + suffix);
    const key = mesh.extras.targetNames.indexOf("Inhale");
    assert.ok(key >= 0, id + suffix);
    const delta = accessors[mesh.primitives[0].targets[key].POSITION];
    if (name === "Eater") {
      const primitive = mesh.primitives[0];
      const uv = floats(primitive.attributes.TEXCOORD_0);
      const movement = floats(primitive.targets[key].POSITION);
      let sealed = 0;
      for (let i = 0; i < delta.count; i++) {
        if (uv[i * 2] < .4) continue;
        assert.ok(Math.hypot(...movement.subarray(3*i, 3*i+3)) < 1e-6);
        sealed++;
      }
      assert.ok(sealed > delta.count / 2);
    }
    const axis = name === "Eater" ? 0 : 1;
    assert.ok(delta.min[axis] < -.001 && delta.max[axis] > .001, id + suffix);
  }
  count++;
}
const parts = ["Inhale", "Exhale"].map(name => ({
  morphTargetDictionary: { [name]: 0 }, morphTargetInfluences: [0],
}));
for (const [phase, peak] of [[1.48, 0], [3.67, 1]]) {
  breathe({ children: parts }, phase);
  assert.ok(parts[peak].morphTargetInfluences[0] > .95);
  assert.ok(parts[1-peak].morphTargetInfluences[0] < .1);
}
console.log(count, "fish entries passed jaw, bilateral gill and phase checks");
