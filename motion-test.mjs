import { front } from "./dimensions.js";
import * as T from "three";
import { school } from "./fish.js";
import assert from "node:assert/strict";
let seed = 439;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const assets = new T.Group();
for (const name of ["Scalare", "Danio", "Neon"]) {
  const o = new T.Group();
  o.name = name;
  assets.add(o);
}
let rises = 0;
const scene = new T.Scene(),
  step = school(scene, rand, assets, [], undefined, {
    disturb(x, z, radius, strength) {
      assert(Math.abs(x) < 5 && Math.abs(z) < front && strength > 0);
      rises++;
    },
  });
let maxX = 0,
  turn = 0,
  closest = 10,
  contacts = 0,
  edge = 0;
for (let i = 0; i < 7200; i++) {
  const angles = scene.children.map((o) => o.rotation.y);
  step(i / 60);
  for (const [j, o] of scene.children.entries()) {
    const p = o.position;
    if (p.z === 0.42 || p.z === front - 0.31) edge++;
    maxX = Math.max(maxX, Math.abs(p.x));
    if (i)
      turn = Math.max(
        turn,
        Math.abs(
          Math.atan2(
            Math.sin(angles[j] - o.rotation.y),
            Math.cos(angles[j] - o.rotation.y),
          ),
        ) * 60,
      );
    for (let k = 0; k < j; k++) {
      const d = p.distanceTo(scene.children[k].position);
      closest = Math.min(d, closest);
      if (d < 0.2) contacts++;
    }
  }
}
assert(rises > 0);
console.log({ maxX, turn, closest, contacts, edge });
assert(maxX < 4.45 && turn < 5 && contacts === 0);

const { bubbles } = await import("./optics.js");
const tank = new T.Scene();
const hits = [];
const air = bubbles(tank, () => -2.3, {
  disturb(x, z) {
    hits.push([x, z]);
  },
});
air(0, true);
assert(tank.children.every((b) => !b.visible));
air(1.2, true);
const first = tank.children[0];
assert(first.visible && first.position.y < -2);
const start = first.position.y;
air(2, true);
assert(first.position.y > start);
air(2, false);
assert(tank.children.every((b) => !b.visible));
for (let i = 121; i < 534; i++) air(i / 60, true);
air(8.9, true);
assert(hits.length >= 2 && hits.length <= 6);
assert.equal(hits.length, new Set(hits.map(String)).size);
assert(tank.children.every((b) => !b.visible));
console.log(
  "Bubble release, ascent, portrait exclusion and surface removal passed",
);

// Colour draws are independent of the seeded motion simulation.
for (const name of ["Skirt", "Guppy", "Betta"]) {
  const group = new T.Group();
  group.name = name;
  assets.add(group);
}
for (let i = 0; i < 7; i++) step.add(9);
step.add(4);
step.add(6);
const saved = step.snapshot();
assert.equal(
  new Set(saved.looks[1].slice(0, 4).map((f) => f.appearance)).size,
  4,
);
assert.equal(new Set(saved.looks[9].map((f) => f.appearance)).size, 7);
const restored = school(
  new T.Scene(),
  rand,
  assets,
  JSON.parse(JSON.stringify(saved.looks)),
);
for (let i = 0; i < 7; i++) restored.add(9);
restored.add(4);
restored.add(6);
assert.deepEqual(restored.snapshot(), saved);
restored.remove(9);
assert.deepEqual(restored.snapshot().looks[9], saved.looks[9].slice(0, 6));
console.log("Colour variety, persistence and removal passed");

const { crawl, wipe, leafRoute } = await import("./grazers.js");
const animal = new T.Object3D(),
  up = new T.Vector3(0, 1, 0);
for (const side of [-1, 1]) {
  const route = leafRoute(side);
  let onGlass = false,
    onLeaf = false;
  const last = new T.Vector3();
  for (let frame = 0; frame < 126 * 30; frame++) {
    crawl(animal, route, frame / 30);
    assert(Math.abs(animal.quaternion.length() - 1) < 1e-6);
    const normal = up.clone().applyQuaternion(animal.quaternion);
    if (animal.position.y > -0.58) {
      assert(
        Math.abs(animal.position.z - (front - 0.007)) < 1e-6 &&
          normal.z < -0.9999,
      );
      onGlass = true;
    }
    if (animal.position.z < front - 0.5 && normal.y > 0.8) onLeaf = true;
    if (frame) assert(last.distanceTo(animal.position) < 0.005);
    last.copy(animal.position);
  }
  assert(onLeaf && onGlass);
}
const { floor } = await import("./substrate.js");
for (let i = 0; i < 4; i++) {
  animal.scale.setScalar(1.12 * (1 - 0.06 * (i % 3)));
  const last = new T.Vector3(),
    rotation = new T.Quaternion();
  const contact = { left: 0, right: 0, bed: 0, front: 0 };
  for (let frame = 0; frame < 120 * 30; frame++) {
    const t = frame / 30;
    wipe(animal, t, i);
    const lip = animal.localToWorld(new T.Vector3(0.451, 0, 0));
    const normal = up.clone().applyQuaternion(animal.quaternion);
    if (Math.abs(lip.z - (front - 0.007)) < 0.0001 && normal.z < -0.999)
      contact.front++;
    if (Math.abs(lip.x - 4.991) < 0.0001 && normal.x < -0.999) contact.right++;
    if (Math.abs(lip.x + 4.991) < 0.0001 && normal.x > 0.999) contact.left++;
    if (
      Math.abs(lip.y - floor(lip.x, lip.z) - 0.037) < 0.001 &&
      normal.y > 0.97
    )
      contact.bed++;
    if (frame) {
      assert(last.distanceTo(lip) < 0.04, JSON.stringify({ t, i, lip, last }));
      assert(
        rotation.angleTo(animal.quaternion) < 0.065,
        JSON.stringify({ t, i }),
      );
    }
    last.copy(lip);
    rotation.copy(animal.quaternion);
    for (const x of [-0.5, -0.12, 0.28, 0.49]) {
      const v = animal.localToWorld(new T.Vector3(x, x < 0 ? 0.09 : 0.025, 0));
      assert(
        Math.abs(v.x) < 5 &&
          Math.abs(v.z) < front &&
          v.y < 2.53 &&
          v.y > floor(v.x, v.z),
        JSON.stringify({ i, t, v }),
      );
    }
  }
  for (const frames of Object.values(contact))
    assert(frames > 300, JSON.stringify(contact));
}
console.log(
  "Both side panes, front, substrate and continuous grazing transitions passed",
);

// An attached mouth has a stationary phase even as the trunk catches up.
// Check the direction of travel against the head on all three panes.
animal.scale.setScalar(1.12);
const previousMouth = new T.Vector3();
let holds = 0,
  advances = 0,
  pulls = 0,
  previousLag = 0;
for (let i = 0; i < 120 * 60; i++) {
  const t = i / 60,
    u = t % 60;
  wipe(animal, t, 0);
  const lip = animal.localToWorld(new T.Vector3(0.451, 0, 0));
  const delta = lip.clone().sub(previousMouth);
  const grip = animal.userData.grip;
  if (i && (u < 14 || (u > 17 && u < 31) || u > 55)) {
    assert.equal(grip.x, 1);
    if (delta.length() < 1e-7) {
      holds++;
      if (grip.y > 0.99 && previousLag > grip.z + 0.001) pulls++;
    } else {
      const forward = new T.Vector3(1, 0, 0).applyQuaternion(animal.quaternion);
      assert(
        delta.normalize().dot(forward) > 0.995,
        JSON.stringify({ t, delta, forward }),
      );
      advances++;
    }
  }
  previousMouth.copy(lip);
  previousLag = grip.z;
}
assert(holds > 800 && pulls > 300 && advances > 1800);
console.log("Glass grip passed", { holds, pulls, advances });

const { forage, shrimpTypes } = await import("./shrimp.js");
const trails = [leafRoute(-1), leafRoute(1)];
assert.equal(shrimpTypes.length, 4);
const prawn = new T.Object3D();
prawn.userData.feed = (time, walk) => assert(walk >= 0 && walk <= 1);
for (let slot = 0; slot < 8; slot++) {
  const prev = new T.Vector3();
  for (let frame = 0; frame < 1800; frame++) {
    forage(prawn, slot, frame / 30, trails);
    const p = prawn.position;
    assert(Math.abs(p.x) < 4.6 && p.z < front - 0.06);
    if (slot === 1 || slot === 4) assert(p.y > -1.58 && p.y < -0.92);
    else assert(Math.abs(p.y - floor(p.x, p.z) - 0.032) < 1e-6);
    if (frame) assert(prev.distanceTo(p) < 0.006);
    prev.copy(p);
  }
}
console.log("Shrimp leaf and substrate foraging paths passed");

const { createWake } = await import("./wake.js");
function pass(speed, count = 1) {
  const flow = createWake(),
    probe = new T.Vector3(-0.35, 0, 0.7),
    offset = new T.Vector3();
  const swimmer = {
    p: new T.Vector3(-speed * 0.5, 0, 0.7),
    model: { scale: { x: 1 } },
    motion: { value: { x: 0 } },
    turn: 0,
  };
  const school = Array.from({ length: count }, (_, i) => ({
    ...swimmer,
    p: swimmer.p
      .clone()
      .add(
        new T.Vector3(
          0,
          ((i % 3) - 1) * 0.22,
          (Math.floor(i / 3) - 1) * 0.22,
        ).multiplyScalar(count === 1 ? 0 : 1),
      ),
  }));
  for (let i = 0; i <= 30; i++) {
    for (const fish of school) fish.p.x = speed * (i / 60 - 0.5);
    flow.update(school, 1 / 60);
  }
  const near = flow.sample(probe, offset).x;
  assert(flow.sample(new T.Vector3(3, 0, -1), offset).length() === 0);
  flow.update([], 0);
  assert.equal(flow.sample(probe, offset).x, near);
  for (let j = 0; j < 180; j++) flow.update([], 1 / 60);
  assert(flow.sample(probe, offset).length() < 0.01);
  return near;
}
assert.equal(pass(0), 0);
const fast = pass(0.9);
const groupWake = pass(0.9, 9);
console.log({ fast, groupWake });
assert(groupWake > fast && groupWake < 2.5 * fast);
assert(fast > pass(0.26) && fast < 0.15);
const leaf = leafRoute(1);
const original = leaf.frame(0.5).p;
leaf.flutter({ sample: (_, v) => v.set(0.4, 0, 0) });
assert(Math.abs(leaf.frame(0.5).p.x - original.x - 0.08) < 1e-6);
assert(
  Math.abs(
    leaf.leaf.geometry.attributes.position.getX(48 * 33 + 16) -
      leaf.frame(0.5).p.x,
  ) < 1e-5,
);
assert(Math.abs(leaf.frame(0).p.z - (front - 0.007)) < 1e-6);
console.log(
  "Wake locality, speed response, pause, recovery and leaf contact passed",
);

const circuit = createWake();
const readFlow = (x, y, z) =>
  circuit.sample(new T.Vector3(x, y, z), new T.Vector3());
function runPump(power) {
  for (let frame = 0; frame < 180; frame++) {
    circuit.circulate(power, frame / 60);
    circuit.update([], 1 / 60);
  }
}
runPump(0.52);
const low = readFlow(3.55, 1.75, -0.49).x;
assert(low < 0);
runPump(1.6);
assert(readFlow(3.55, 1.75, -0.49).x < low);
assert(readFlow(0, -1.9, 0.21).x > 0);
assert(readFlow(-4.4, 0, 0).y < 0 && readFlow(4.4, 0, 0).y > 0);
runPump(0);
assert(readFlow(3.55, 1.75, -0.49).length() < 0.01);
console.log("Outlet direction, strength, recirculation and switch-off passed");

const { waterSurface } = await import("./surface.js");
const water = waterSurface(new T.Scene());
const vertices = water.mesh.geometry.attributes.position;
function amplitude() {
  let peak = 0;
  for (let i = 0; i < vertices.count; i++)
    peak = Math.max(peak, Math.abs(vertices.getY(i)));
  return peak;
}
water.disturb(0, 0, 0.11, 0.035);
water.update(1 / 60, 0);
const peak = amplitude();
assert(peak > 0.02 && peak < 0.066);
water.update(1 / 60, 0);
assert.equal(amplitude(), peak);
for (let i = 2; i <= 300; i++) water.update(i / 60, 0);
assert(amplitude() < peak * 0.01);
for (let i = 301; i <= 360; i++) water.update(i / 60, 1);
assert(amplitude() > 0.001 && amplitude() < 0.066);
console.log(
  "Fish and bubble surface impacts, pause, decay and pump waves passed",
);

const { diffuser } = await import("./diffuser.js");
const gasTank = new T.Scene();
const co2 = diffuser(gasTank, { value: 1 });
const mist = gasTank.getObjectByName("CO₂ 微泡").geometry.attributes;
const live = () => mist.radius.array.filter((r) => r > 0);
co2.tick(0, 1);
assert(live().length > 1000 && Math.max(...live()) < 0.009);
const frozen = mist.position.array.slice();
co2.tick(0, 1);
assert.deepEqual(mist.position.array, frozen);
co2.set(false);
for (let i = 1; i <= 240; i++) co2.tick(i / 30, 1.6);
assert.equal(live().length, 0);
co2.set(true);
co2.tick(8 + 1 / 30, 1);
assert(live().length >= 16 && live().length <= 18);
for (let i = 0; i < mist.radius.count; i++)
  if (mist.radius.getX(i) > 0) {
    assert(
      Math.hypot(mist.position.getX(i) - 4.32, mist.position.getZ(i) - 0.83) <
        0.16,
    );
  }
console.log("Diffuser particle size, pause, shutoff and restart passed");
