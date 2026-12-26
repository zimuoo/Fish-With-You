import { isTauri, invoke } from "@tauri-apps/api/core";
import { progress, paint } from "./intro.js";
import { ornament } from "./ornament.js";
import { decoration, present } from "./decor.js";
import { aquariumLamp } from "./lamp.js";
import { createScenicLight } from "./scenic-light.js";
import { createAlgae } from "./algae.js";
import { diffuser } from "./diffuser.js";
import { tankDepth, front, rear, tankCenter } from "./dimensions.js";
import { aquariumAudio } from "./sound.js";
import { meadow } from "./meadow.js";
import { floor, substrate } from "./substrate.js";
import { setupPanel, readStock } from "./panel.js";
import { species, order } from "./catalog.js";
import { waterSurface } from "./surface.js";
import { bubbles } from "./optics.js";
import { residents } from "./grazers.js";
import { school, portraits } from "./fish.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { pump } from "./pump.js";
import { createWake } from "./wake.js";
import { aquascape } from "./roots.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
const isIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.1, 80),
  renderer = new T.WebGLRenderer({
    antialias: !isIOS,
    powerPreference: "high-performance",
  });
document.body.prepend(renderer.domElement);
renderer.domElement.setAttribute("aria-label", "沉木草缸，拖动旋转，滚轮缩放");
renderer.setPixelRatio(isIOS ? 1 : Math.min(devicePixelRatio, 2.5));
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.minDistance = 4.5;
controls.minPolarAngle = 0.65;
controls.maxPolarAngle = 1.62;
controls.maxAzimuthAngle = 1.22;
controls.minAzimuthAngle = -1.22;
let landscapeView = false;
let summitView = false;
function reset() {
  controls.minAzimuthAngle = -1.55;
  controls.maxAzimuthAngle = 1.55;
  controls.maxPolarAngle = 1.62;
  controls.minPolarAngle = 0.45;
  controls.target.set(
    0,
    summitView ? 1.56 : landscapeView ? 0.81 : 0.85,
    tankCenter,
  );
  controls.minDistance = 4.5;
  const d = front + Math.max(8.47, Math.min(8.8, 14.7 / camera.aspect));
  if (summitView)
    camera.position.set(0, 5.26, Math.max(19.88, front + 17.4 / camera.aspect));
  else if (landscapeView)
    camera.position.set(0, 4.04, Math.max(17.15, 1.6 + 16.5 / camera.aspect));
  else camera.position.set(0, 0.126 * d, Math.max(15.54, d));
  controls.maxDistance = Math.max(24, 26 / camera.aspect);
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
renderer.shadowMap.enabled = !isIOS;
renderer.shadowMap.autoUpdate = !isIOS;
renderer.shadowMap.needsUpdate = !isIOS;
renderer.shadowMap.type = T.PCFShadowMap;
light.castShadow = !isIOS;
Object.assign(light.shadow.camera, {
  left: -6,
  right: 6,
  top: 4,
  bottom: -4,
  near: 1,
  far: 19,
});
light.shadow.mapSize.set(isIOS ? 1024 : 2048, isIOS ? 768 : 1536);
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
for (const z of [rear, front]) {
  for (const x of [-5, 5]) box(0.025, tankHeight, 0.025, glass, x, 0, z);
  for (const y of [-tankHeight / 2, tankHeight / 2])
    box(10, 0.025, 0.025, glass, 0, y, z);
}
for (const x of [-5, 5])
  for (const y of [-tankHeight / 2, tankHeight / 2])
    box(0.025, 0.025, tankDepth, glass, x, y, tankCenter);
const aquatic = new T.Group();
scene.add(aquatic);
const surface = waterSurface(aquatic);
const backWall = box(10, tankHeight, 0.04, 0x345249, 0, 0, rear);
const defaultWall = backWall.material;
box(10.1, 0.13, tankDepth + 0.1, 0x111719, 0, -2.89, tankCenter);
light.shadow.camera.top = 9;
light.shadow.camera.updateProjectionMatrix();
const time = { value: 0 };
function decorGroup(id) {
  const group = new T.Group();
  group.userData.decor = id;
  aquatic.add(group);
  return group;
}
progress(5, "铺设缸底");
await paint();
const soil = substrate(decorGroup("soil"));
const transmission = { value: 1 };
const scenicLight = createScenicLight(transmission);
progress(10, "唤醒鱼群");
const modelLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const models = [
  "freshwater",
  "collection",
  "photo-fish",
  "snail",
  "eater",
  "shrimp",
  "wukong",
];
const fractions = models.map(() => 0);
async function loadModel(id, index) {
  function update(fraction) {
    fractions[index] = fraction;
    progress(10 + (58 * fractions.reduce((a, b) => a + b, 0)) / models.length);
  }
  // Reserve part of each file's share for mesh and texture decoding.
  const result = await modelLoader.loadAsync(
    import.meta.env.BASE_URL + id + ".glb",
    ({ loaded, total }) => {
      if (total) update(0.85 * Math.min(loaded / total, 1));
    },
  );
  update(1);
  return result;
}
const [
  { scene: assets },
  { scene: extra },
  { scene: photos },
  { scene: snails },
  { scene: eaters },
  { scene: shrimp },
  { scene: statue },
] = await Promise.all(models.map(loadModel));
assets.add(extra, photos, snails, eaters, shrimp);
progress(68, "栽种水草");
await paint();
const wake = createWake();
const circulation = pump(decorGroup("pump"));
const co2Group = decorGroup("co2");
const co2 = diffuser(co2Group, transmission);
const pearls = aquascape(
  aquatic,
  assets,
  rand,
  floor,
  time,
  transmission,
  wake,
);
if (!isIOS) {
  scene.traverse((o) => {
    if (o.isMesh && !o.material.transparent) {
      o.receiveShadow = true;
      o.castShadow =
        o.geometry !== soil.geometry && o.geometry.type !== "BoxGeometry";
    }
  });
}
seed = 439;
const setLamp = aquariumLamp(scene);
const algae = createAlgae(aquatic, transmission);
const swimmers = new T.Group();
aquatic.add(swimmers);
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
    () => landscapeView && changeDecor.active.id,
  ),
  wake,
  algae,
  surface,
);
const monkey = ornament(swimmers, statue, soil);
const changeDecor = decoration(
  scene,
  aquatic,
  () => (dirty = true),
  wake,
  time,
  scenicLight,
  ({ loaded, total }) => {
    if (total) progress(76 + 16 * Math.min(loaded / total, 1));
  },
);
const portrait = portraits(aquatic, assets, animateFish);
let selected = -1;
const air = bubbles(aquatic, floor, surface);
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
function scenicButton(label, go) {
  const b = document.createElement("button");
  b.textContent = label;
  b.setAttribute("aria-label", label);
  b.onclick = () => {
    selectFish(-1);
    go();
    controls.update();
    dirty = true;
  };
  nav.insertBefore(b, home);
  return b;
}
const gate = scenicButton("仰观山门", () => {
  controls.minDistance = 4.5;
  controls.maxPolarAngle = 1.86;
  controls.target.set(0, 0.04, 0);
  camera.position.set(0, -1.12, Math.max(8.15, 13.3 / camera.aspect));
});
home.onclick = () => selectFish(-1);
window.addEventListener("resize", () => {
  if (selected >= 0) selectFish(selected);
});

const bridge = scenicButton("山桥近景", () => {
  controls.target.set(0.59, -0.65, -3.32);
  controls.minDistance = 1.25;
  camera.position.set(-2.33, 0.88, -1.47);
});
const carving = scenicButton("摩崖石刻", () => {
  controls.target.set(-4.43, -0.62, -6.65);
  controls.minDistance = 1.2;
  controls.minAzimuthAngle = -1.75;
  controls.maxPolarAngle = 1.83;
  camera.position.set(-7.92, -0.14, -5.59);
});
const eastCarving = scenicButton("东崖石刻", () => {
  controls.target.set(4.41, -0.45, -6.98);
  controls.minDistance = 1.2;
  controls.maxAzimuthAngle = 1.83;
  controls.maxPolarAngle = 1.83;
  camera.position.set(8.05, -0.02, -6.57);
});
const skyBridge = scenicButton("云海仙桥", () => {
  controls.target.set(-0.05, 2.05, -5.92);
  controls.minDistance = 1.25;
  controls.maxPolarAngle = 1.76;
  camera.position.set(1.02, 3.89, -5.92 + Math.max(7.13, 10.2 / camera.aspect));
});
const hall = scenicButton("大雄宝殿", () => {
  controls.target.set(-1.78, 3.02, -7.02);
  controls.minDistance = 1.4;
  controls.maxPolarAngle = 1.85;
  camera.position.set(-0.72, 3.92, -7.02 + Math.max(5.15, 6.1 / camera.aspect));
});
const tower = scenicButton("山塔近景", () => {
  controls.target.set(2.06, 1.77, -6.25);
  controls.minDistance = 1.35;
  controls.maxPolarAngle = 1.64;
  camera.position.set(3.38, 3.67, -2.55);
});
// Laojun Mountain scenic camera presets
const ljGate = scenicButton("南天门", () => {
  controls.minDistance = 4.2;
  controls.maxPolarAngle = 1.82;
  controls.target.set(0, 0.07, -0.55);
  camera.position.set(0.46, -1.04, Math.max(7.46, 11.9 / camera.aspect));
});
const ljCourt = scenicButton("门前庭院", () => {
  controls.minDistance = 2.3;
  controls.target.set(0, -0.73, 1.05);
  const distance = Math.max(10.4, 18.0 / camera.aspect);
  camera.position
    .copy(controls.target)
    .addScaledVector(new T.Vector3(0, 0.535, 0.845), distance);
});
const ljSummit = scenicButton("金顶主殿", () => {
  controls.target.set(0, 3.13, -6.85);
  controls.minDistance = 1.5;
  controls.maxPolarAngle = 1.82;
  camera.position.set(0.55, 3.95, -6.85 + Math.max(6.36, 7.2 / camera.aspect));
});
function guardianView(side) {
  const x = side * 2.18;
  controls.target.set(x, -0.6, 0.67);
  controls.minDistance = 0.82;
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  const distance = Math.max(1.97, 1.45 / camera.aspect);
  camera.position
    .copy(controls.target)
    .addScaledVector(new T.Vector3(-side * 0.47, 0.175, 0.865), distance);
}
const ljLioness = scenicButton("雌狮护幼", () => guardianView(-1));
const ljLion = scenicButton("雄狮踏球", () => guardianView(1));
const ljLiangbao = scenicButton("亮宝台", () => {
  controls.target.set(-2.85, 2.15, -5.45);
  controls.minDistance = 1.4;
  controls.maxPolarAngle = 1.74;
  camera.position.set(-4.35, 3.25, -1.65);
});
const ljYuhuang = scenicButton("玉皇顶", () => {
  controls.target.set(2.85, 2.08, -5.55);
  controls.minDistance = 1.4;
  controls.maxPolarAngle = 1.74;
  camera.position.set(2.07, 3.18, -1.6);
});
const ljBridge = scenicButton("云海天桥", () => {
  controls.target.set(-1.22, 2.43, -5.85);
  controls.minDistance = 1.4;
  controls.maxPolarAngle = 1.78;
  camera.position.set(-0.42, 3.78, -5.85 + Math.max(8.1, 11.8 / camera.aspect));
});
const ljScreen = scenicButton("十里画屏", () => {
  controls.target.set(1.55, 0.81, -5.24);
  controls.minDistance = 2.5;
  controls.maxPolarAngle = 1.68;
  camera.position.set(-1.24, 1.63, -1.38);
});
// The shorter sight lines follow the temple's rising courtyards. Allow a
// closer approach to the reliefs than to the panoramic views.
function lingyinView(title, target, eye, maxPullback = 3) {
  return scenicButton(title, () => {
    controls.minDistance = 0.35;
    controls.maxPolarAngle = 1.93;
    controls.minPolarAngle = 0.18;
    controls.target.set(...target);
    camera.position
      .set(...eye)
      .sub(controls.target)
      .multiplyScalar(Math.min(maxPullback, Math.max(1, 1.32 / camera.aspect)))
      .add(controls.target);
  });
}
const scenicByLandscape = {
  lingyin: [
    lingyinView("云林全景", [0, 1.86, -3.32], [0.1, 5.18, 12.69]),
    lingyinView("灵隐山门", [0.05, -0.21, -0.23], [1.51, -0.19, 4.22]),
    lingyinView("山门匾额", [0, -0.107, -0.16], [0.2, -0.74, 1.91]),
    lingyinView("飞来峰造像", [-3.43, -0.64, 0.06], [-1.09, -0.49, 2.93]),
    lingyinView(
      "双檐香炉",
      [1.21, -0.956, -1.526],
      [-0.41, -0.715, -1.39],
      1.15,
    ),
    lingyinView("天王殿", [0, -0.45, -2.88], [0, -0.49, -0.53], 1.29),
    lingyinView("灵隐大殿", [0, 0.68, -4.38], [0.35, 1.85, 0.36]),
    lingyinView("北高峰山麓", [0, 1.22, -5.77], [-5.31, 4.43, -0.87]),
    // The tower is taller than it is wide. Keep it close in portrait.
    lingyinView("北高峰塔", [-2.78, 4.89, -7.76], [-1.54, 5.29, -2.59], 1.1),
    lingyinView("塔檐近观", [-2.78, 4.35, -7.76], [-2.25, 3.94, -6.4], 1.9),
    lingyinView("银杏枝叶", [-1.35, 1.06, -1.89], [-1.66, 1.39, -0.49], 1.7),
    lingyinView("冷泉溪", [-0.65, -1.2, 1.13], [3.15, 0.59, 5.57]),
  ],
  lingshan: [tower, gate, bridge, hall, skyBridge, carving, eastCarving],
  laojunshan: [
    ljGate,
    ljCourt,
    ljSummit,
    ljLioness,
    ljLion,
    ljLiangbao,
    ljYuhuang,
    ljBridge,
    ljScreen,
  ],
};
const view = document.createElement("button");
const summitWideTarget = 1.45;
view.textContent = "全缸";
nav.insertBefore(view, home);
view.onclick = () => {
  if (selected >= 0) selectFish(-1);
  if (landscapeView) {
    if (view.textContent === "近景") reset();
    else {
      controls.target.set(0, summitView ? summitWideTarget : -0.33, tankCenter);
      camera.position.set(
        0,
        summitView ? 8.7 : 7.1,
        Math.max(summitView ? 20 : 17.5, 21 / camera.aspect),
      );
      controls.update();
    }
    return;
  }
  if (selected >= 0 || controls.target.x !== 0 || controls.maxPolarAngle > 1.62)
    selectFish(-1);
  if (camera.position.distanceTo(controls.target) > 20.5) reset();
  else {
    controls.target.set(0, 0.35, tankCenter);
    camera.position.set(0, 3.8, front + Math.max(16.2, 20 / camera.aspect));
    controls.update();
  }
};
controls.addEventListener(
  "change",
  () =>
    (view.textContent = (
      landscapeView
        ? (summitView
            ? controls.target.y === summitWideTarget
            : controls.target.y < 0.2) &&
          camera.position.distanceTo(controls.target) > 17
        : camera.position.distanceTo(controls.target) > 20.5
    )
      ? "近景"
      : "全缸"),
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

// Slosh the water surface when the user clicks/drags and shakes the tank back and forth.
{
  const canvas = renderer.domElement;
  const activePointers = new Set();
  const rightAxis = new T.Vector3(),
    forwardAxis = new T.Vector3();
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    activePointers.add(e.pointerId);
    if (activePointers.size > 1) {
      drag = null;
      return;
    }
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      vx: 0,
      vy: 0,
      t: e.timeStamp,
    };
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id || selected >= 0 || paused) return;
    const dt = Math.max(0.008, Math.min(0.08, (e.timeStamp - drag.t) / 1000));
    const span = Math.max(360, Math.min(innerWidth, innerHeight));
    const vx = (e.clientX - drag.x) / span / dt;
    const vy = (e.clientY - drag.y) / span / dt;
    const ax = (vx - drag.vx) * 0.28;
    const ay = (vy - drag.vy) * 0.24;
    // Combine rapid reversals (acceleration) with brisk drag velocity.
    const driveX = ax + vx * 0.16;
    const driveY = ay + vy * 0.12;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.vx = drag.vx * 0.45 + vx * 0.55;
    drag.vy = drag.vy * 0.45 + vy * 0.55;
    drag.t = e.timeStamp;
    if (Math.hypot(driveX, driveY) < 0.05) return;
    rightAxis.set(1, 0, 0).applyQuaternion(camera.quaternion);
    rightAxis.y = 0;
    if (rightAxis.lengthSq() > 1e-6) rightAxis.normalize();
    forwardAxis.set(0, 0, -1).applyQuaternion(camera.quaternion);
    forwardAxis.y = 0;
    if (forwardAxis.lengthSq() > 1e-6) forwardAxis.normalize();
    surface.slosh(
      -driveX * rightAxis.x + driveY * forwardAxis.x,
      -driveX * rightAxis.z + driveY * forwardAxis.z,
    );
  });
  const endDrag = (e) => {
    activePointers.delete(e.pointerId);
    if (drag && e.pointerId === drag.id) drag = null;
  };
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
}
selectFish(-1);
const sound = aquariumAudio();
const grasses = new Map();
let approachGrass;
function syncHabitat() {
  const land = !!changeDecor.active.build;
  landscapeView = land;
  // A raking key separates the granite ribs and the overlapping gate eaves.
  const laojun = changeDecor.active.id === "laojunshan";
  const lingyin = changeDecor.active.id === "lingyin";
  summitView = lingyin;
  setLamp.setLingyin(lingyin);
  if (lingyin) light.position.set(4.1, 8.8, 4.7);
  else if (laojun) light.position.set(-4.9, 8.2, 1.8);
  else light.position.set(-1.3, 8, 1.7);
  light.shadow.camera.left = laojun || lingyin ? -9 : -6;
  light.shadow.camera.right = laojun || lingyin ? 9 : 6;
  light.shadow.camera.bottom = laojun || lingyin ? -7 : -4;
  light.shadow.camera.top = lingyin ? 10 : 9;
  light.shadow.camera.updateProjectionMatrix();
  if (approachGrass) approachGrass.visible = false;
  soil.setLandscape(land, laojun || lingyin);
  approachGrass = grasses.get(changeDecor.active.id);

  defaultWall.color.set(land ? 0x91afbb : 0x345249);
  for (const [id, buttons] of Object.entries(scenicByLandscape))
    for (const button of buttons)
      button.style.display = changeDecor.active.id === id ? "" : "none";
  renderer.domElement.setAttribute(
    "aria-label",
    (land ? changeDecor.active.title + "水景缸" : "沉木草缸") +
      "，拖动旋转，滚轮缩放",
  );
  selectFish(-1);
  label();
}
syncHabitat();
if (changeDecor.ready) {
  progress(76, changeDecor.active.title);
  await changeDecor.ready;
}
progress(94, "调和光影");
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
    controls.minAzimuthAngle = -1.82;
    controls.minDistance = 1.15;
    camera.position
      .copy(controls.target)
      .add(
        new T.Vector3(-2.25, 0.67, -0.26).multiplyScalar(
          Math.max(1, 0.72 / camera.aspect),
        ),
      );
    controls.update();
  },
  () => (dirty = true),
  () => {
    if (selected >= 0) selectFish(-1);
    dirty = true;
  },
  algae,
  changeDecor,
  syncHabitat,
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
  const laojun = changeDecor.active.id === "laojunshan";
  fill.intensity =
    (night ? 0.08 : laojun ? 0.88 : landscapeView ? 1.58 : 0.53) *
    (1 - 0.62 * algae.density);
  ambient.intensity =
    (night ? 0.46 : laojun ? 0.81 : landscapeView ? 1.05 : 0.64) *
    (1 - 0.27 * algae.density);
}
function renderFrame(now) {
  if (!paused) time.value += Math.min(0.05, (now - last) / 1000);
  last = now;
  if (paused && !dirty) return;
  dirty = false;
  const t = time.value;
  const flow = present("pump") ? circulation.tick(t) : 0;
  if (landscapeView && present("soil") && !approachGrass) {
    const id = changeDecor.active.id;
    approachGrass = meadow(aquatic, floor, time, transmission, wake, id);
    grasses.set(id, approachGrass);
  }
  if (approachGrass) approachGrass.visible = landscapeView && present("soil");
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
  if (landscapeView) scenicLight.update(present("soil"));
  renderer.render(scene, camera);
}

await tintWallpaper.ready;
await paint();
renderFrame(performance.now());
renderer.setAnimationLoop(renderFrame);
