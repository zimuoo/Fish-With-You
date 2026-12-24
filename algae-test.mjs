import * as T from "three";
import { createAlgae } from "./algae.js";
import assert from "node:assert/strict";
const hour = 3600000;
let now = 0;
const clock = () => now;
const storage = {
  getItem() {
    return this.data;
  },
  setItem(k, v) {
    this.data = v;
  },
};
function tank(persist = null) {
  const scene = new T.Scene();
  const layer = createAlgae(scene, { value: 1 }, clock, persist);
  const maps = scene.children.map(
    (o) => o.material.uniforms.film.value.image.data,
  );
  return { layer, maps };
}
function step(a, t = 0) {
  a.begin(t, 0);
  a.finish();
  return a.density;
}
const { layer } = tank(storage);
assert.equal(layer.hours, 72);
layer.setEnabled(true);
now += 60 * 1000;
assert.equal(step(layer, 10000), 0);
now = 36 * hour;
const half = step(layer);
assert(half > 0.1 && half < 0.5);
layer.setHours(168);
assert.equal(step(layer), half);
layer.setPaused(true);
now += 7 * 24 * hour;
assert.equal(step(layer), half);
layer.setPaused(false);
layer.save();
now += 42 * hour;
const resumed = tank(storage).layer;
assert.equal(resumed.hours, 168);
assert(resumed.density > half && resumed.density < 1);
resumed.setHours(6);
now += 2 * hour;
assert(Math.abs(step(resumed) - 1) < 1e-6);
resumed.setEnabled(false);
now += hour * 24;
assert(Math.abs(step(resumed) - 1) < 1e-6);

function simulate(sizes, seconds) {
  const storage = {
    getItem() {
      return this.data;
    },
    setItem(k, v) {
      this.data = v;
    },
  };
  const { layer, maps } = tank(storage);
  layer.setHours(6);
  layer.setEnabled(true);
  now += 6 * hour;
  step(layer);
  layer.setEnabled(false);
  const initial = maps.map((b) => b.slice());
  const animals = sizes.map((small, i) => {
    const obj = new T.Object3D();
    obj.position.set(0.8 - 2 * i, 0.5, 2.98);
    obj.scale.setScalar(small ? 0.215 : 1.12);
    obj.userData.feed = () => {};
    obj.userData.grip = new T.Vector4();
    return obj;
  });
  let prev = layer.density;
  for (let j = 1; j <= seconds * 15; j++) {
    layer.begin(j / 15, animals.length);
    animals.forEach((obj, i) => layer.graze(obj, sizes[i], i, () => {}));
    layer.finish();
    if (j === 60) {
      assert.notDeepEqual(maps[0], initial[0]);
      assert.deepEqual(maps.slice(1), initial.slice(1));
    }
    assert(layer.density <= prev + 1e-8);
    prev = layer.density;
    if (prev === 0) break;
  }
  layer.save();
  const again = tank(storage);
  for (const [i, map] of maps.entries()) {
    assert(map.every((b, k) => Math.abs(b - again.maps[i][k]) <= 1));
  }
  return prev;
}
const fish = simulate([false], 30),
  shrimp = simulate([true], 30);
const team = simulate([false, true, true], 30);
assert(fish < 1 && shrimp < 1 && team < fish);
console.log(
  "Wall clock, offline catch-up, pause, rate change, local cleaning passed",
  { fish, shrimp, team },
);

assert(simulate([false, true, true], 900) < 0.001);
