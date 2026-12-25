import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { depth } from "./dimensions.js";
import { floor, glassY, setSoil } from "./substrate.js";

export const plants = {
  carpet: "前景草坪",
  understory: "缸底矮草",
  stems: "后景长茎草",
  green: "绿羽毛草",
  red: "红羽毛草",
  Hydrocotyle: "天胡荽",
  Rotala: "宫廷草",
  Anubias: "水榕",
  Ludwigia: "红柳",
  Cryptocoryne: "椒草",
  leaves: "前景宽叶草",
  moss: "沉木莫丝",
};
export const equipment = {
  wood: "沉木",
  pump: "循环泵",
  co2: "CO₂ 细化器",
  soil: "水草泥",
};
const key = "aquarium.decor.1";
const hidden = new Set();
export const present = (id) => !hidden.has(id);

function glassBottom(scene) {
  const shader = Reflector.ReflectorShader;
  const mirror = new Reflector(new T.PlaneGeometry(9.98, depth - 0.02), {
    textureWidth: 1024,
    textureHeight: 640,
    multisample: 0,
    clipBias: 0.0003,
    shader: {
      ...shader,
      vertexShader:
        "varying vec3 sight;\n" +
        shader.vertexShader.replace(
          "vUv = textureMatrix",
          "sight = cameraPosition-(modelMatrix*vec4(position,1.)).xyz; vUv = textureMatrix",
        ),
      fragmentShader:
        "varying vec3 sight;\n" +
        shader.fragmentShader.replace(
          "blendOverlay( base.rgb, color )",
          "mix(vec3(.009,.019,.021),base.rgb*vec3(.86,.98,1.),.19+.68*pow(1.-abs(normalize(sight).y),3.))",
        ),
    },
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = glassY;
  mirror.name = "反射玻璃底板";
  scene.add(mirror);
  return mirror;
}

export function decoration(scene) {
  const items = [];
  let mirror;
  scene.traverse((o) => {
    if (!o.userData.decor) return;
    items.push(o);
    if (o.userData.rooted) o.userData.base = o.instanceMatrix.array.slice();
  });
  function apply() {
    const soil = present("soil");
    setSoil(soil);
    if (!soil && !mirror) mirror = glassBottom(scene);
    if (mirror) mirror.visible = !soil;
    for (const item of items) {
      const { decor, base, onWood } = item.userData;
      item.visible = present(decor);
      if (decor === "wood")
        item.position.y = soil ? 0 : glassY - item.userData.low;
      if (!base) continue;
      const values = item.instanceMatrix.array;
      for (let i = 0; i < item.count; i++) {
        const j = i * 16 + 13;
        const x = base[j - 1],
          z = base[j + 1];
        if (i < onWood && present("wood"))
          values[j] = base[j] + (soil ? 0 : glassY - item.userData.low);
        else values[j] = soil && !(i < onWood) ? base[j] : floor(x, z) - 0.012;
      }
      item.instanceMatrix.needsUpdate = true;
      item.boundingSphere = null;
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) {
      // Respect older tanks saved with all plants removed.
      if (
        !localStorage.getItem("aquarium.understory.1") &&
        Object.keys(plants).every(
          (id) => id === "understory" || saved.includes(id),
        )
      ) {
        hidden.add("understory");
      }
      for (const id of Object.keys({ ...plants, ...equipment }))
        if (saved.includes(id)) hidden.add(id);
    }
  } catch {}
  apply();
  return function set(ids, visible) {
    for (const id of ids) visible ? hidden.delete(id) : hidden.add(id);
    apply();
    try {
      localStorage.setItem(key, JSON.stringify([...hidden]));
      localStorage.setItem("aquarium.understory.1", "1");
    } catch {}
  };
}
