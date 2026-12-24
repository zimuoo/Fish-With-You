import * as T from "three";
import { school } from "./fish.js";
import assert from "node:assert/strict";

const assets = new T.Group();
for (const name of ["Scalare", "Danio", "Neon"]) {
  const model = new T.Group();
  model.name = name;
  assets.add(model);
}
function tank(flow, empty = false) {
  let seed = 439;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const scene = new T.Group();
  const splashes = [];
  const step = school(
    scene,
    rand,
    assets,
    [],
    { flow, update() {} },
    {
      disturb(x, z, radius) {
        if (radius === 0.085) splashes.push({ x, z });
      },
    },
  );
  if (empty)
    step.counts().forEach((n, i) => {
      for (let j = 0; j < n; j++) step.remove(i);
    });
  return { step, scene, splashes };
}

for (const flow of [0, 1, 1.6]) {
  const { step, scene, splashes } = tank(flow);
  assert.equal(step.foodCount(), 0);
  assert.equal(step.feed(100), false);
  assert(step.feed());
  assert.equal(step.feed(), false);
  assert.equal(step.foodCount(), 12);
  for (let i = 1; i <= 60; i++) step(i / 60);
  assert.equal(splashes.length, 12);
  const mesh = scene.getObjectByName("鱼粮");
  const paused = mesh.instanceMatrix.array.slice();
  step(1);
  assert.deepEqual(mesh.instanceMatrix.array, paused);
  for (let i = 61; i <= 60 * 14; i++) step(i / 60);
  const eaten = 12 - step.foodCount();
  console.log({ flow, eaten });
  assert(eaten >= 6);
  for (let i = 60 * 14 + 1; i <= 60 * 34; i++) step(i / 60);
  assert.equal(step.foodCount(), 0);
  assert.equal(mesh.count, 0);
}
const { step, splashes } = tank(1, true);
assert(step.feed(18));
for (let i = 1; i <= 120; i++) step(i / 60);
assert.equal(step.feed(12), false);
assert(step.feed(6));
for (let i = 121; i <= 240; i++) step(i / 60);
assert.equal(splashes.length, 24);
assert.equal(step.foodCount(), 24);
assert.equal(step.feed(6), false);
for (let i = 241; i <= 60 * 36; i++) step(i / 60);
assert.equal(step.foodCount(), 0);
console.log(
  "Feeding, surface ripples, pause, portion limits and uneaten pellet removal passed",
);

// Observe mixed buoyancy without fish taking pellets out of the sample.
const { feeding } = await import("./feeding.js");
const { waterline } = await import("./surface.js");
const ratios = new Set();
for (let trial = 1; trial <= 24; trial++) {
  const group = new T.Group();
  let seed = trial * 701;
  let level = waterline;
  const meal = feeding(
    group,
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    { heightAt: () => level, disturb() {} },
  );
  const size = [6, 12, 18][trial % 3];
  meal.feed(0, size);
  const mesh = group.getObjectByName("鱼粮");
  const heights = () =>
    Array.from(
      { length: mesh.count },
      (_, i) => mesh.instanceMatrix.array[i * 16 + 13],
    );
  for (let f = 1; f <= 48; f++) meal.update(f / 60, 1 / 60, [], trial % 2);
  const h = heights();
  assert.equal(h.length, size);
  const sunk = h.filter((y) => y < level - 0.045).length;
  assert(sunk > 0 && sunk < size);
  ratios.add(sunk / size);
  level += 0.025;
  meal.update(49 / 60, 1 / 60, [], 0);
  assert(heights().some((y, i) => y - h[i] > 0.02));
  for (let f = 50; f <= 180; f++) meal.update(f / 60, 1 / 60, [], 1);
  assert(heights().some((y) => y > level - 0.035));
  for (let f = 181; f <= 630; f++) meal.update(f / 60, 1 / 60, [], 1);
  assert(heights().every((y) => y < level - 0.15));
}
assert(ratios.size > 3);
console.log(
  "24 mixed portions passed float, wave tracking, immediate and delayed sinking",
);
