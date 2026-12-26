import { tankDepth, tankCenter } from "./dimensions.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const outlet = new T.Vector3(4.1, 2.03, -3.56);
export const secondOutlet = new T.Vector3(4.1, 2.03, 1.49);
// Jet spreads as it rises. The upper layer feeds a slower, broader bottom return.
function stream(x, y, z) {
  const d = Math.max(0, outlet.x - x);
  const width = 0.35 + 0.164 * d;
  const centre = Math.min(2.43, outlet.y + 0.213 * d);
  const cross = (z - outlet.z - 0.19 * d) / width;
  return (
    Math.exp(-cross * cross - ((y - centre) / width) ** 2 - 0.211 * d) *
    T.MathUtils.smoothstep(outlet.x + 0.15 - x, 0, 0.2)
  );
}
export function pumpCurrent(x, y, z, out) {
  const jet = stream(x, y, z);
  const opposite = stream(x, y, secondOutlet.z + outlet.z - z);
  const wall = Math.max(0, 1 - (x / 5) ** 6);
  return out.set(
    -(1.37 * (jet + opposite) + 0.119 * y) * Math.min(1, wall * 1.84),
    (0.072 * (x / 5) ** 3 * Math.max(0, 6.25 - y * y) +
      0.27 * (jet + opposite)) *
      Math.min(1, Math.max(0, 2.53 - y) * 3),
    0.25 *
      (jet - opposite) *
      Math.max(0, 1 - (((z - tankCenter) * 2) / tankDepth) ** 2),
  );
}
const levels = [0, 0.52, 1, 1.6];
const key = "aquarium.pump";
export function pump(parent) {
  const scene = new T.Group();
  parent.add(scene);
  const shell = new T.MeshStandardMaterial({
    color: 0x253037,
    roughness: 0.34,
    metalness: 0.23,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x11181b,
    roughness: 0.63,
  });
  const edging = new T.MeshStandardMaterial({
    color: 0x889598,
    metalness: 0.55,
    roughness: 0.24,
  });
  const lamp = new T.MeshBasicMaterial();
  const fixed = new T.Group(),
    rotor = new T.Group();
  const theta = 0.19;
  // Local +Z points out of the shroud, slightly toward the viewer.
  const unit = new T.Group();
  unit.name = "循环泵";
  unit.rotation.set(-0.21, -Math.PI / 2 + theta, 0, "YXZ");
  unit.position.copy(outlet);
  scene.add(unit);
  unit.add(fixed, rotor);
  function part(g, m, x, y, z, group = fixed) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  function drum(r, l, z, m, group) {
    const g = new T.CylinderGeometry(r, r, l, 48);
    g.rotateX(Math.PI / 2);
    return part(g, m, 0, 0, z, group);
  }
  function ring(r, d, z, m) {
    part(new T.TorusGeometry(r, d, 10, 56), m, 0, 0, z);
  }
  // Rubber mount and external magnet on opposite sides of the right pane.
  for (const [x, r, l, mat] of [
    [4.944, 0.33, 0.103, rubber],
    [5.063, 0.305, 0.108, shell],
    [4.8, 0.153, 0.24, shell],
  ]) {
    const disk = new T.Mesh(new T.CylinderGeometry(r, r, l, 48), mat);
    disk.rotation.z = Math.PI / 2;
    disk.position.set(x, outlet.y - 0.145, outlet.z - 0.142);
    scene.add(disk);
  }
  drum(0.29, 0.22, -0.55, shell);
  ring(0.276, 0.018, -0.653, rubber);
  drum(0.246, 0.32, -0.39, rubber);
  ring(0.295, 0.021, -0.445, edging);
  for (let j = 0; j < 28; j++) {
    const a = (j * Math.PI) / 14;
    const strut = part(
      new T.BoxGeometry(0.022, 0.039, 0.393),
      shell,
      0.302 * Math.sin(a),
      0.302 * Math.cos(a),
      -0.245,
    );
    strut.rotation.z = -a;
  }
  for (let i = 0; i < 4; i++) ring(0.304, 0.013, -0.135 - i * 0.085, shell);
  ring(0.289, 0.041, -0.055, shell);
  ring(0.318, 0.008, -0.032, edging);
  for (let i = 0; i < 4; i++) ring(0.094 + 0.052 * i, 0.009, -0.012, rubber);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    const spoke = part(
      new T.BoxGeometry(0.023, 0.24, 0.026),
      rubber,
      0.165 * Math.sin(a),
      0.165 * Math.cos(a),
      -0.006,
    );
    spoke.rotation.z = -a;
    const blade = part(
      new T.SphereGeometry(1, 16, 9),
      edging,
      0.164 * Math.sin(a),
      0.164 * Math.cos(a),
      -0.119,
      rotor,
    );
    blade.scale.set(0.08, 0.119, 0.015);
    blade.rotation.set(0.32, 0.55, -a + 0.26, "ZXY");
  }
  drum(0.072, 0.046, -0.01, shell);
  ring(0.054, 0.006, 0.014, edging);
  part(new T.SphereGeometry(0.022, 16, 10), lamp, 0.29, 0, -0.532);
  const cable = new T.CatmullRomCurve3(
    [
      [4.68, 2.1, -0.61],
      [4.77, 2.28, -0.72],
      [4.82, 2.72, -0.81],
      [4.98, 2.885, -0.87],
      [5.105, 2.81, -0.97],
      [5.12, 1.2, -1.4],
      [5.1, -2.91, -1.8],
    ].map((p) => new T.Vector3(...p).setZ(p[2] + outlet.z + 0.46)),
  );
  scene.add(new T.Mesh(new T.TubeGeometry(cable, 70, 0.024, 10), rubber));
  // Batch the grille by material while keeping the impeller independent.
  for (const group of [fixed, rotor]) {
    const batches = new Map();
    for (const mesh of group.children) {
      mesh.updateMatrix();
      if (!batches.has(mesh.material)) batches.set(mesh.material, []);
      batches.get(mesh.material).push(mesh.geometry.applyMatrix4(mesh.matrix));
    }
    group.clear();
    for (const [material, geometries] of batches) {
      const mesh = new T.Mesh(mergeGeometries(geometries), material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      geometries.forEach((g) => g.dispose());
    }
  }
  rotor.name = "叶轮";
  const opposite = scene.clone();
  // Reflect only depth so both magnets sit on the right pane.
  opposite.scale.z = -1;
  opposite.position.z = secondOutlet.z + outlet.z;
  parent.add(opposite);
  const otherRotor = opposite.getObjectByName("叶轮");
  let setting = 2,
    speed = 0,
    last = 0;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null && levels[+saved] !== undefined) setting = +saved;
  } catch {}
  function set(level) {
    setting = level;
    lamp.color.setHex([0x273732, 0x57bfb1, 0x78eddf, 0x9deaff][level]);
    try {
      localStorage.setItem(key, String(level));
    } catch {}
  }
  set(setting);
  return {
    set,
    get setting() {
      return setting;
    },
    tick(t) {
      const dt = t - last;
      last = t;
      speed += (levels[setting] - speed) * (1 - Math.exp(-dt * 3));
      rotor.rotation.z -= speed * dt * 12;
      otherRotor.rotation.z = rotor.rotation.z;
      return speed;
    },
  };
}
