import * as T from "three";

const choices = [
  ["original", "默认 · 原缸"],
  ["sanqing", "道教三清"],
  ["sky", "仙境天空"],
  ["dragon", "东海龙宫"],
  ["forest", "热带雨林"],
];

export function wallpaperPanel(page, wall, redraw) {
  const key = "aquarium.wallpaper";
  const original = wall.material;
  function fitPanel(printed) {
    // The original unprinted panel stops at the waterline.
    wall.scale.y = printed ? 1 : 5.3 / wall.geometry.parameters.height;
    wall.position.y = printed ? 0 : -0.13;
  }
  fitPanel(false);
  const print = new T.MeshBasicMaterial({ toneMapped: false });
  // Only the inside (+Z) of the back pane carries the print.
  const sides = [original, original, original, original, print, original];
  const loader = new T.TextureLoader();
  const grid = page.querySelector(".prints");
  const status = page.querySelector("[role=status]");
  let current = "original",
    sequence = 0;
  const buttons = choices.map(([id, name]) => {
    const button = document.createElement("button");
    button.innerHTML = `<img loading="lazy" alt="" src="./wallpapers/${id}-thumb.webp"><span>${name}</span>`;
    button.onclick = () => choose(id);
    grid.append(button);
    return button;
  });
  const trim = page.querySelector("[role=switch]");
  let compact = true;
  try {
    compact = localStorage.getItem(key + ".compact") !== "off";
  } catch {}
  trim.onclick = () => {
    compact = !compact;
    try {
      localStorage.setItem(key + ".compact", compact ? "on" : "off");
    } catch {}
    mark();
    redraw();
  };
  function mark() {
    trim.disabled = current === "original";
    const low = compact && !trim.disabled;
    trim.setAttribute("aria-checked", String(low));
    // Scale from the original planting transforms, leaving roots and visibility intact.
    wall.parent.traverse((plant) => {
      const { base, decor } = plant.userData ?? {};
      if (!base || ["carpet", "understory", "red", "moss"].includes(decor))
        return;
      if (!plant.geometry.boundingBox) plant.geometry.computeBoundingBox();
      for (let j = 0; j < base.length; j += 16) {
        const height = base[j + 5] * plant.geometry.boundingBox.max.y;
        if (height < 1.45) continue;
        const z = base[j + 14];
        const depthFactor = T.MathUtils.smoothstep(-z, 1.5, 7.5);
        const edge = Math.pow(Math.abs(base[j + 12]) / 5, 4);
        const targetHeight = 0.72 + 0.78 * edge + 0.36 * (1 - depthFactor);
        const scale = low ? Math.min(1, targetHeight / height) : 1;
        for (const row of [1, 5, 9])
          plant.instanceMatrix.array[j + row] = base[j + row] * scale;
      }
      plant.instanceMatrix.needsUpdate = true;
      plant.boundingSphere = null;
    });
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(choices[i][0] === current)),
    );
  }
  async function choose(id) {
    const request = ++sequence;
    const item = choices.find(([value]) => id === value);
    status.textContent = "";
    if (!item || current === id) return;
    let map = null;
    if (id !== "original") {
      status.textContent = "正在载入" + item[1] + "…";
      try {
        map = await loader.loadAsync("./wallpapers/" + id + ".webp");
      } catch {
        if (sequence === request)
          status.textContent = "壁纸载入失败，请重新选择。";
        return;
      }
      if (sequence !== request) {
        map.dispose();
        return;
      }
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      const { width, height } = wall.geometry.parameters;
      map.repeat.x = (width / height) * (map.image.height / map.image.width);
      map.offset.x = (1 - map.repeat.x) / 2;
    }
    print.map?.dispose();
    print.map = map;
    wall.material = map ? sides : original;
    fitPanel(!!map);
    current = id;
    mark();
    status.textContent = "";
    try {
      localStorage.setItem(key, id);
    } catch {}
    redraw();
  }
  mark();
  const tint = (night) => print.color.set(night ? 0x547593 : 0xd1e1e0);
  try {
    tint.ready = choose(localStorage.getItem(key));
  } catch {}
  tint(false);
  return tint;
}
