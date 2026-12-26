import * as T from "three";
import { pumpCurrent } from "./pump.js";
import { waterline } from "./surface.js";
import { floor } from "./substrate.js";
import { front, rear } from "./dimensions.js";

const capacity = 24;
const { sin, cos } = Math;

// Broken extruded feed. Irregular cut faces, rolled shoulders and a rough hull.
function granule() {
  const geometry = new T.LatheGeometry(
    [
      [0, -0.79],
      [0.34, -0.84],
      [0.69, -0.82],
      [0.9, -0.74],
      [0.99, -0.53],
      [1, -0.22],
      [0.98, 0.13],
      [1, 0.48],
      [0.94, 0.71],
      [0.83, 0.79],
      [0.55, 0.81],
      [0.26, 0.76],
      [0, 0.8],
    ].map((v) => new T.Vector2(...v)),
    22,
  );
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const d =
      1 +
      0.072 * sin(5 * x + 2 * z) +
      0.047 * sin(6 * z - 3 * y) +
      0.032 * cos(16 * x + 14 * z + 8 * y);
    pos.setXYZ(
      i,
      x * d + 0.06 * y,
      y + 0.12 * x - 0.08 * z + 0.047 * sin(11 * x + 7 * z + 4 * y),
      z * d,
    );
  }
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ roughness: 0.91 });
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 crumb;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncrumb=position;",
      );
    s.fragmentShader =
      `varying vec3 crumb;
    float mealNoise(vec3 p){
      vec3 a=fract(floor(p)*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);
      return fract((a.x+a.y)*a.z);
    }
    ` +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      float grain=mealNoise(crumb*12.);
      float detail=1.-smoothstep(.04,.28,length(fwidth(crumb)));
      float cut=smoothstep(.64,.84,abs(crumb.y));
      diffuseColor.rgb*=.85+.34*cut;
      diffuseColor.rgb*=mix(1.,.67+.55*grain+.34*mealNoise(crumb*31.),detail);
      diffuseColor.rgb*=1.-.58*detail*step(.94,grain);
    `,
      );
  };
  return new T.InstancedMesh(geometry, material, capacity);
}

// The photo fish and the Blender specimens expose the actual lip mesh.
// The dragon's mouth is modelled into its skin (see point()/skin() in arowana.js).
export function lipOffset(model) {
  if (model.name === "Arowana")
    return new T.Vector3(0.446, 0.006, 0).multiplyScalar(model.scale.x);
  const lip = model.children.find((o) => o.name.endsWith("Lip"))?.geometry;
  if (!lip) return new T.Vector3(0.326 * model.scale.x, 0, 0);
  if (!lip.boundingBox) lip.computeBoundingBox();
  const { min, max } = lip.boundingBox;
  return new T.Vector3(max.x, (min.y + max.y) * 0.5, 0).multiplyScalar(
    model.scale.x,
  );
}

const { clamp, damp } = T.MathUtils;

// Brake at jaw distance, use the pectoral fins to gain height and pivot
// when the pellet is abeam. Turning towards it at cruising speed describes
// an endless circle if the turn radius is greater than the remaining range.
export function pursuePellet(s, pellet, dt, back, surface) {
  const { p, model } = s;
  const lip = (s.lip ??= lipOffset(model));
  const large = model.name === "Arowana";
  const lead = Math.min(0.55, p.distanceTo(pellet.p) * 0.35);
  const x = pellet.p.x - p.x,
    z = pellet.p.z - p.z;
  const level = pellet.p.y + lead * (pellet.vy ?? 0);
  const range = Math.hypot(x, z);
  const yaw = Math.atan2(-z, x);
  const error = Math.atan2(sin(yaw - s.yaw), cos(yaw - s.yaw));
  const limit = large ? 1.48 : 3.15;
  s.turn = damp(s.turn, clamp(error * 4.6, -limit, limit), 8, dt);
  s.yaw += s.turn * dt;
  const elevation = Math.atan2(level - p.y - lip.y, Math.max(0.05, range));
  // Surface feeding raises the snout while leaving the dorsal fin submerged.
  const pitch = Math.max(
    elevation,
    (large ? 0.45 : 0.66) * T.MathUtils.smoothstep(level, 2.05, 2.47) -
      0.78 * T.MathUtils.smoothstep(range, lip.x + 0.3, lip.x + 1.7),
  );
  s.pitch = damp(
    s.pitch,
    clamp(
      level > 2.05 ? pitch : elevation,
      large ? -0.54 : -0.8,
      large ? 0.54 : 0.74,
    ),
    5.8,
    dt,
  );
  const reach = lip.x * cos(s.pitch) - lip.y * sin(s.pitch);
  const gap = range - reach;
  const aim = Math.max(0, cos(error));
  const speed = Math.min(
    s.base * (large ? 1.74 : 1.65),
    Math.max(0, gap * 3.7),
  );
  s.speed = damp(s.speed, speed * aim, gap < 0.35 || aim < 0.6 ? 9 : 4.2, dt);
  // A short backward scull makes room for the snout if the flake drifts overhead.
  const step = dt * (s.speed * cos(s.pitch) + clamp(gap * 2.8, -0.26, 0) * aim);
  p.x = clamp(p.x + step * cos(s.yaw), -4.2, 4.2);
  p.z = clamp(p.z - step * sin(s.yaw), back, front - 0.31);
  const lift = lip.x * sin(s.pitch) + lip.y * cos(s.pitch);
  const climb = Math.max(0.45, s.base * (large ? 1.16 : 1.05));
  const dy = clamp((level - lift - p.y) * 3.5, -climb, climb);
  const top = waterline - (large ? 0.3 : 0.17 * model.scale.x);
  const low = large ? -1.32 : floor(p.x, p.z) + 0.14;
  p.y = clamp(
    p.y + dt * dy,
    Math.min(low, p.y + climb * dt),
    Math.max(top, p.y - climb * dt),
  );
  const motion = s.motion.value;
  const drive = Math.min(1, s.speed / s.base);
  motion.x += dt * (large ? 4.6 + drive : 7 + 6 * drive);
  motion.y = damp(
    motion.y,
    (large ? 0.135 : 0.19) + drive * (large ? 0.085 : 0.23),
    5,
    dt,
  );
  motion.z = damp(motion.z, -s.turn * (large ? 0.69 : 0.37), 6, dt);
  motion.w += dt * (large ? 4.25 : 10);
  model.rotation.set(
    -s.turn * 0.068,
    s.yaw + 0.012 * sin(motion.x),
    s.pitch,
    "YXZ",
  );
  if (dt && model.parent?.visible && p.y + lift > waterline - 0.16)
    surface?.disturb(
      p.x + reach * cos(s.yaw),
      p.z - reach * sin(s.yaw),
      large ? 0.2 : 0.14,
      dt * (0.04 + 0.16 * s.speed + 0.16 * Math.abs(dy)),
    );
}

// A strike opens the jaw just before contact, then closes it over the pellet.
export function bitePose(s, t) {
  if (s.fedUntil > t) return clamp((s.fedUntil - t - 0.43) / 0.12, 0, 1);
  return s.gape ?? 0;
}

export function feeding(scene, rand, surface) {
  const pellets = [];
  const targets = new Map();
  const current = new T.Vector3();
  const transform = new T.Object3D();
  const color = new T.Color();
  let mesh,
    nextDrop = 0,
    nextSearch = 0;

  function feed(t, portion = 12, school = [], landscape = false) {
    if (
      ![6, 12, 18].includes(portion) ||
      t < nextDrop ||
      pellets.length + portion > capacity
    )
      return false;
    nextDrop = t + 2;
    if (!mesh) {
      mesh = granule();
      mesh.name = "鱼粮";
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
    const dragon = school.find((s) => s.model.name === "Arowana" && !s.passage);
    const center = rand() * 0.96 - 0.32;
    // Guarantee a mixed handful, but vary the share and order on each throw.
    const chance = 0.15 + rand() * 0.3;
    const fast = Math.floor(rand() * portion);
    const slow = (fast + 1 + Math.floor(rand() * (portion - 1))) % portion;
    for (let i = 0; i < portion; i++) {
      const dense = i === fast || (i !== slow && rand() < chance);
      const flake = !dense && (i === slow || rand() < 0.32);
      const radius = 0.018 + 0.016 * rand();
      const spread = (rand() + rand() - 1) * 1.56;
      const hang = 0.14 + rand() * 0.09;
      const soak = dense
        ? 0
        : flake
          ? 4.2 + rand() * 4.8
          : 0.85 + rand() ** 1.45 * 5.6;
      const p = new T.Vector3(center + spread, waterline, 0.84 + rand() * 0.91);
      // Scatter one long-floating flake along the upper swimmer's lane.
      // It is still a normal pellet and another fish can intercept it.
      if (dragon && i === slow) {
        p.x = clamp(dragon.p.x + 1.75 * cos(dragon.yaw), -2.7, 2.7);
        p.z = clamp(
          dragon.p.z - 1.75 * sin(dragon.yaw),
          landscape ? 1.1 : rear + 1.6,
          front - 0.84,
        );
      }
      pellets.push({
        p,
        impact: t + hang + rand() * 0.46,
        hang,
        spread,
        soak: dragon && i === slow ? Math.max(soak, 7.8) : soak,
        phase: rand() * Math.PI * 2,
        radius,
        shape: new T.Vector3(
          flake ? 1.4 + rand() * 0.43 : 0.82 + rand() * 0.24,
          flake ? 0.18 + rand() * 0.16 : 0.71 + rand() * 0.73,
          0.72 + rand() * 0.36,
        ),
        sink: dense ? 0.37 + rand() * 0.28 : 0.22 + rand() * 0.13,
        spin: (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 2),
        tint: color
          .setHSL(
            0.028 + rand() * 0.071,
            0.54 + rand() * 0.27,
            (flake ? 0.45 : 0.39) + rand() * 0.13,
          )
          .clone(),
      });
    }
    return true;
  }

  // Match the whole handful by travel cost. Give sustained approaches
  // priority and keep fish crossing a gate from holding unreachable targets.
  function search(t, fishes) {
    const options = [];
    for (const fish of fishes) {
      if (fish.trip || fish.passage || fish.fedUntil > t) continue;
      const { p, yaw, lip } = fish;
      const large = fish.model.name === "Arowana";
      for (const pellet of pellets) {
        if (t < pellet.impact + 0.1) continue;
        if (large && (pellet.p.y < -1.06 || Math.abs(pellet.p.x) > 4.45))
          continue;
        const dx = pellet.p.x - p.x,
          dz = pellet.p.z - p.z;
        const ahead =
          (cos(yaw) * dx - sin(yaw) * dz) / Math.max(0.01, Math.hypot(dx, dz));
        const distance = Math.hypot(
          Math.hypot(dx, dz) - lip.x,
          pellet.p.y - p.y,
        );
        const floating = pellet.impact + pellet.soak > t;
        const cost =
          distance / (0.65 + fish.base) -
          0.47 * ahead -
          (targets.get(fish) === pellet ? 1.32 : 0) -
          (large && floating ? 1.8 : 0);
        options.push({ fish, pellet, cost });
      }
    }
    options.sort((a, b) => a.cost - b.cost);
    const assigned = new Set();
    targets.clear();
    for (const { fish, pellet } of options) {
      if (targets.has(fish) || assigned.has(pellet)) continue;
      targets.set(fish, pellet);
      assigned.add(pellet);
    }
  }

  function update(t, dt, fishes, flow) {
    if (!pellets.length || dt <= 0) return;
    mesh.count = 0;
    for (const fish of fishes) {
      fish.gape = 0;
      fish.lip ??= lipOffset(fish.model);
      fish.mouth ??= new T.Vector3();
      fish.mouth
        .copy(fish.lip)
        .applyQuaternion(fish.model.quaternion)
        .add(fish.p);
    }
    for (let i = pellets.length - 1; i >= 0; i--) {
      const pellet = pellets[i];
      const { p, phase, impact, sink, radius, soak, hang, shape, spin } =
        pellet;
      const age = t - impact;
      const beforeY = p.y;
      if (age < -hang) continue;
      const falling = Math.max(0, age - soak);
      const wetness = T.MathUtils.smoothstep(age, 0, soak || 0.24);
      const level = surface?.heightAt?.(p.x, p.z) ?? waterline;
      const bedY = floor(p.x, p.z) + radius * Math.max(0.4, shape.y * 0.75);
      if (age < 0) {
        const flight = 1 + age / hang;
        p.y = level + 0.43 * (1 - flight * flight);
      } else if (pellet.settledAt == null) {
        if (!pellet.wet) {
          pellet.wet = true;
          if (scene.visible) surface?.disturb(p.x, p.z, 0.085, radius * 0.39);
        }
        const step = Math.min(age, dt);
        pumpCurrent(p.x, p.y, p.z, current);
        const drift = step * flow * (0.38 + 0.29 * Math.exp(-falling * 4));
        p.x +=
          current.x * drift +
          step *
            (0.036 * cos(phase + age * 2.2) +
              pellet.spread * 0.44 * Math.exp(-age * 3));
        p.z += current.z * drift + step * 0.046 * sin(phase + age * 2.6);
        if (falling === 0) {
          // Ride the local wave, dip on impact, settle lower as pores fill.
          const dip = 0.043 * Math.exp(-age * 8) * sin(22 * age);
          p.y = level - radius * shape.y * (0.1 + 0.5 * wetness) - dip;
        } else {
          const substep = Math.min(falling, step);
          if (falling <= step) p.y = level - radius * shape.y * 0.6;
          const speed =
            soak === 0
              ? sink + 0.45 * Math.exp(-falling * 8)
              : sink * (1 - Math.exp(-falling * 4));
          p.y += substep * (current.y * flow * 0.38 - speed);
          if (p.y <= bedY) {
            p.y = bedY;
            pellet.settledAt = t;
            pellet.restAngle = falling * spin;
          }
        }
      } else {
        p.y = bedY;
      }
      const restAge = pellet.settledAt != null ? t - pellet.settledAt : 0;
      const dissolve =
        pellet.settledAt != null
          ? Math.max(1.8, Math.min(10, 32.5 - (pellet.settledAt - impact)))
          : Infinity;
      pellet.vy = falling > 0 && !pellet.settledAt ? (p.y - beforeY) / dt : 0;
      let eaten = false;
      for (const fish of fishes) {
        if (age < 0 || fish.fedUntil > t) continue;
        const reach =
          (pellet.settledAt != null
            ? 0.145
            : fish.model.name === "Arowana"
              ? 0.119
              : 0.084) + radius;
        const distance = fish.mouth.distanceTo(p);
        fish.gape = Math.max(
          fish.gape,
          1 - T.MathUtils.smoothstep(distance, reach, reach + 0.19),
        );
        if (distance < reach) {
          fish.fedUntil = t + 0.55;
          targets.delete(fish);
          eaten = true;
          break;
        }
      }
      if (eaten || restAge >= dissolve) {
        pellets.splice(i, 1);
        for (const [fish, goal] of targets)
          if (goal === pellet) targets.delete(fish);
        continue;
      }
      transform.position.copy(p);
      if (age < 0) transform.position.x += (pellet.spread * 0.42 * age) / hang;
      const roll =
        age < 0
          ? age * 9
          : pellet.settledAt != null
            ? pellet.restAngle
            : falling * spin + 0.25 * Math.exp(-age * 5) * sin(age * 22);
      transform.rotation.set(
        pellet.settledAt != null ? 0.1 : 0.16 * sin(phase + age * 3) + roll,
        phase +
          (pellet.settledAt != null ? pellet.restAngle : age * spin) * 0.32,
        pellet.settledAt != null
          ? 0.08
          : 0.12 * cos(phase + age * 2) + roll * 0.64,
        "YXZ",
      );
      const fade =
        pellet.settledAt != null
          ? 1 -
            T.MathUtils.smoothstep(
              restAge,
              Math.max(0, dissolve - 1.5),
              dissolve,
            )
          : 1;
      transform.scale
        .copy(shape)
        .multiplyScalar(radius * (1 + 0.09 * wetness) * fade);
      transform.updateMatrix();
      mesh.setMatrixAt(mesh.count, transform.matrix);
      mesh.setColorAt(
        mesh.count++,
        color.copy(pellet.tint).multiplyScalar(1 - 0.32 * wetness),
      );
    }
    if (!pellets.length) for (const fish of fishes) fish.gape = 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (t >= nextSearch) {
      nextSearch = t + 0.28;
      search(t, fishes);
    }
  }
  return { feed, update, targets, count: () => pellets.length };
}
