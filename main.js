import { isTauri, invoke } from "@tauri-apps/api/core";
import { ornament } from "./ornament.js";
import { decoration, present } from "./decor.js";
import { aquariumLamp } from "./lamp.js";
import { createAlgae } from "./algae.js";
import { diffuser } from "./diffuser.js";
import { depth, front } from "./dimensions.js";
import { aquariumAudio } from "./sound.js";
import { floor, substrate } from "./substrate.js";
import { setupPanel, readStock } from "./panel.js";
import { species, order } from "./catalog.js";
import { waterSurface } from "./surface.js";
import { bubbles } from "./optics.js";
import { residents } from "./grazers.js";
import { school, portraits } from "./fish.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { pump } from "./pump.js";
import { createWake } from "./wake.js";
import { aquascape } from "./roots.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.1, 80),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
renderer.domElement.setAttribute("aria-label", "沉木草缸，拖动旋转，滚轮缩放");
renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5));
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.minDistance = 4.5;
controls.minPolarAngle = 0.65;
controls.maxPolarAngle = 1.62;
controls.maxAzimuthAngle = 1.22;
controls.minAzimuthAngle = -1.22;
function reset() {
  controls.target.set(0, 0, 0);
  controls.minDistance = 4.5;
  const d = front + Math.max(8.47, Math.min(8.8, 14.7 / camera.aspect));
  camera.position.set(0, 0.126 * d, d);
  controls.maxDistance = Math.max(18, 21 / camera.aspect);
  controls.update();
}
onresize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  reset();
};
onresize();
scene.background = new T.Color(0x060d10);

const light = new T.DirectionalLight(0xfffadb, 2.6),
  ambient = new T.HemisphereLight(0xd9ffff, 0x687b80, 1.3);
light.position.set(-1.3, 8, 1.7);
scene.add(light, ambient);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = true;
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = T.PCFShadowMap;
light.castShadow = true;
Object.assign(light.shadow.camera, {
  left: -6,
  right: 6,
  top: 4,
  bottom: -4,
  near: 1,
  far: 19,
});
light.shadow.mapSize.set(2048, 1536);
light.shadow.normalBias = 0.006;
light.shadow.bias = -0.00007;
light.shadow.radius = 1.7;
light.intensity = 3.55;
ambient.intensity = 0.64;
const rim = new T.DirectionalLight(0xa9edff, 0.56);
rim.position.set(2, 4, -4);
scene.add(rim);
const fill = new T.DirectionalLight(0xdcefff, 0.53);
fill.position.set(2, 2, 7);
scene.add(fill);

let seed = 439;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function mesh(g, m, x = 0, y = 0, z = 0, parent = scene) {
  const o = new T.Mesh(
    g,
    m.isMaterial ? m : new T.MeshStandardMaterial({ color: m }),
  );
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function box(w, h, d, m, x, y, z) {
  return mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
}
const glass = new T.MeshBasicMaterial({
  color: 0xa1e9e1,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});
const tankHeight = 5.6;
for (const z of [-front, front]) {
  for (const x of [-5, 5]) box(0.025, tankHeight, 0.025, glass, x, 0, z);
  for (const y of [tankHeight / 2, -tankHeight / 2]) box(10, 0.025, 0.025, glass, 0, y, z);
}
for (const x of [-5, 5])
  for (const y of [tankHeight / 2, -tankHeight / 2]) box(0.025, 0.025, depth, glass, x, y, 0);
const surface = waterSurface(scene);
const backWall = box(10, tankHeight, 0.04, 0x345249, 0, 0, -front);

box(10.1, 0.13, depth + 0.1, 0x111719, 0, -2.89, 0);
const time = { value: 0 };
function decorGroup(id) {
  const group = new T.Group();
  group.userData.decor = id;
  scene.add(group);
  return group;
}
const soil = substrate(decorGroup("soil"), time);
const transmission = { value: 1 };
const loading = document.createElement("div");
loading.setAttribute("role", "status");
loading.textContent = "正在载入草缸…";
loading.style.cssText =
  "position:fixed;top:46%;text-align:center;width:100%;letter-spacing:.08em";
document.body.appendChild(loading);
const [
  { scene: assets },
  { scene: extra },
  { scene: photos },
  { scene: snails },
  { scene: eaters },
  { scene: shrimp },
  { scene: statue },
] = await Promise.all(
  [
    "freshwater",
    "collection",
    "photo-fish",
    "snail",
    "eater",
    "shrimp",
    "wukong",
  ].map((id) =>
    new GLTFLoader().loadAsync(import.meta.env.BASE_URL + id + ".glb"),
  ),
).catch((error) => {
  loading.textContent = "草缸模型加载失败，请刷新重试";
  throw error;
});
assets.add(extra, photos, snails, eaters, shrimp);
loading.remove();
const wake = createWake();
const circulation = pump(decorGroup("pump"));
const co2 = diffuser(decorGroup("co2"), transmission);
const pearls = aquascape(scene, assets, rand, floor, time, transmission, wake);
scene.traverse((o) => {
  if (o.isMesh && !o.material.transparent) {
    o.receiveShadow = true;
    o.castShadow =
      o.geometry !== soil.geometry && o.geometry.type !== "BoxGeometry";
  }
});
seed = 439;
const setLamp = aquariumLamp(scene);
const algae = createAlgae(scene, transmission);
const swimmers = new T.Group();
scene.add(swimmers);
const animateFish = residents(
  swimmers,
  assets,
  school(
    swimmers,
    rand,
    assets,
    readStock()?.looks,
    wake,
    surface,
    Math.random,
  ),
  wake,
  algae,
  surface,
);
const monkey = ornament(swimmers, statue, soil);
const changeDecor = decoration(scene);
const portrait = portraits(scene, assets, animateFish);
let selected = -1;
const air = bubbles(scene, floor, surface);
const nav = document.querySelector("nav"),
  [lamp, pause, home, full] = nav.children;
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches,
  night = false;
lamp.onclick = () => {
  night = !night;

  transmission.value = night ? 0.085 : 1;
  light.intensity = night ? 0.76 : 3.55;

  rim.intensity = night ? 0.21 : 0.56;
  light.color.set(night ? 0x65acff : 0xfffadb);
  setLamp(night);
  tintWallpaper(night);
  lamp.textContent = night ? "灯光 · 月夜" : "灯光 · 日间";
};
window.addEventListener("pagehide", algae.save);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) algae.save();
});
function label() {
  algae.setPaused(paused);
  pause.textContent = paused ? "继续" : "暂停";
}
label();
pause.onclick = () => {
  paused = !paused;
  label();
};
const inspect = document.createElement("button");
nav.insertBefore(inspect, home);
const names = order.map((i) => species[i][1]);
function selectFish(i) {
  selected = i;
  swimmers.visible = i < 0;
  inspect.textContent = i < 0 ? "单鱼特写" : names[i] + " ›";
  inspect.setAttribute(
    "aria-label",
    i < 0 ? "单鱼特写" : names[i] + "，切换到" + (names[i + 1] || "鱼群"),
  );
  if (i < 0) reset();
  else {
    controls.target.set(0, 0, 1.09);
    controls.minDistance = 2.35;
    camera.position.set(0, 0, 5.9);
    controls.update();
  }
  dirty = true;
}
inspect.onclick = () =>
  selectFish(selected === names.length - 1 ? -1 : selected + 1);
home.onclick = () => selectFish(-1);
window.addEventListener("resize", () => {
  if (selected >= 0) selectFish(selected);
});

const view = document.createElement("button");
view.textContent = "全缸";
nav.insertBefore(view, home);
view.onclick = () => {
  if (selected >= 0 || controls.target.x !== 0) selectFish(-1);
  if (camera.position.length() > front + 9) reset();
  else {
    camera.position.set(0, 1.33, front + Math.max(10.8, 17 / camera.aspect));
    controls.update();
  }
};
controls.addEventListener(
  "change",
  () =>
    (view.textContent = camera.position.length() > front + 9 ? "近景" : "全缸"),
);
const inTauri = isTauri();
let isNativeFullscreen = false;
async function toggleFullscreen() {
  if (inTauri) {
    try {
      isNativeFullscreen = await invoke("toggle_fullscreen");
      full.textContent = isNativeFullscreen ? "退出全屏" : "全屏";
      return;
    } catch (e) {
      console.error("toggle_fullscreen failed:", e);
    }
  }
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen();
}
full.onclick = toggleFullscreen;
document.onfullscreenchange = () =>
  (full.textContent = document.fullscreenElement ? "退出全屏" : "全屏");
if (inTauri) {
  document
    .querySelector(".titlebar-drag")
    ?.addEventListener("dblclick", toggleFullscreen);
  window.addEventListener("keydown", (e) => {
    if (e.key === "F11") {
      e.preventDefault();
      toggleFullscreen();
    } else if (
      e.key === "Escape" &&
      isNativeFullscreen &&
      !document.querySelector("dialog[open]")
    ) {
      toggleFullscreen();
    }
  });
}

let last = 0,
  dirty = true;
controls.addEventListener("change", () => (dirty = true));
window.addEventListener("resize", () => (dirty = true));
nav.addEventListener("click", () => (dirty = true));
selectFish(-1);
const sound = aquariumAudio();
const tintWallpaper = setupPanel(
  backWall,
  sound,
  (amount) => {
    if (!animateFish.feed(amount)) return false;
    if (selected >= 0 || camera.position.length() < 8) selectFish(-1);
    paused = false;
    label();
    dirty = true;
    return true;
  },
  nav,
  animateFish,
  selectFish,
  circulation,
  co2,
  () => {
    selectFish(-1);
    controls.target.copy(co2.focus);
    controls.minDistance = 1.15;
    camera.position
      .copy(co2.focus)
      .add(new T.Vector3(-0.48, 0.54, Math.max(2.9, 1.94 / camera.aspect)));
    controls.update();
  },
  () => (dirty = true),
  () => {
    if (selected >= 0) selectFish(-1);
    dirty = true;
  },
  algae,
  changeDecor,
  monkey,
  () => {
    selectFish(-1);
    paused = false;
    label();
    monkey.fly();
    controls.target.set(0, -0.85, 2.38);
    camera.position.set(0, 0.02, 8.62);
    controls.update();
    dirty = true;
  },
);
function updateGlassLight() {
  // Biofilm attenuates light entering through the glass, not the overhead LED.
  fill.intensity = (night ? 0.08 : 0.53) * (1 - 0.62 * algae.density);
  ambient.intensity = (night ? 0.46 : 0.64) * (1 - 0.27 * algae.density);
}
renderer.setAnimationLoop((now) => {
  if (!paused) time.value += Math.min(0.05, (now - last) / 1000);
  last = now;
  if (paused && !dirty) return;
  dirty = false;
  const t = time.value;
  const flow = present("pump") ? circulation.tick(t) : 0;
  wake.circulate(flow, t);
  const stroke = animateFish(t);
  monkey.tick(t);
  updateGlassLight();
  sound.update(flow, selected < 0 ? stroke : 0, paused);
  portrait(selected, t, camera.aspect);
  pearls(t, flow, surface, selected < 0);
  air(t, selected < 0 && present("soil"), flow);
  if (present("co2")) co2.tick(t, flow);
  surface.update(t, flow, transmission.value);
  renderer.render(scene, camera);
});
