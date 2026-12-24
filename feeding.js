import * as T from "three";
import { pumpCurrent } from "./pump.js";
import { waterline } from "./surface.js";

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

export function feeding(scene, rand, surface) {
  const pellets = [];
  const targets = new Map();
  const current = new T.Vector3();
  const mouth = new T.Vector3();
  const transform = new T.Object3D();
  const color = new T.Color();
  let mesh,
    nextDrop = 0,
    nextSearch = 0;

  function feed(t, portion = 12) {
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
      pellets.push({
        p: new T.Vector3(center + spread, waterline, 0.84 + rand() * 0.91),
        impact: t + hang + rand() * 0.46,
        hang,
        spread,
        soak,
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

  // Reserve each pellet for a nearby fish. Prefer keeping course to rapid retargeting.
  function search(t, fishes) {
    const free = new Set(fishes);
    const previous = new Map(targets);
    targets.clear();
    for (const pellet of pellets) {
      if (t < pellet.impact + 0.22 || pellet.p.y < -1.54) continue;
      let best,
        score = 3.5;
      for (const fish of free) {
        if (fish.fedUntil > t) continue;
        const { p, yaw } = fish;
        const d = p.distanceTo(pellet.p);
        const ahead =
          cos(yaw) * (pellet.p.x - p.x) - sin(yaw) * (pellet.p.z - p.z);
        const cost =
          d - 0.25 * ahead - (previous.get(fish) === pellet ? 0.8 : 0);
        if (cost < score) {
          score = cost;
          best = fish;
        }
      }
      if (best) {
        targets.set(best, pellet);
        free.delete(best);
      }
    }
  }

  function update(t, dt, fishes, flow) {
    if (!pellets.length || dt <= 0) return;
    mesh.count = 0;
    for (let i = pellets.length - 1; i >= 0; i--) {
      const pellet = pellets[i];
      const { p, phase, impact, sink, radius, soak, hang, shape, spin } =
        pellet;
      const age = t - impact;
      if (age < -hang) continue;
      const falling = Math.max(0, age - soak);
      const wetness = T.MathUtils.smoothstep(age, 0, soak || 0.24);
      const level = surface?.heightAt?.(p.x, p.z) ?? waterline;
      if (age < 0) {
        const flight = 1 + age / hang;
        p.y = level + 0.43 * (1 - flight * flight);
      } else {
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
        }
      }
      let eaten = false;
      for (const fish of fishes) {
        if (age < 0 || fish.fedUntil > t || Math.abs(fish.p.y - p.y) > 0.48)
          continue;
        mouth
          .set(0.42 * fish.model.scale.x, 0, 0)
          .applyQuaternion(fish.model.quaternion)
          .add(fish.p);
        if (mouth.distanceToSquared(p) < (0.095 + radius) ** 2) {
          fish.fedUntil = t + 0.55;
          targets.delete(fish);
          eaten = true;
          break;
        }
      }
      if (eaten || p.y < -1.98) {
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
          : falling * spin + 0.25 * Math.exp(-age * 5) * sin(age * 22);
      transform.rotation.set(
        0.16 * sin(phase + age * 3) + roll,
        phase + age * spin * 0.32,
        0.12 * cos(phase + age * 2) + roll * 0.64,
        "YXZ",
      );
      transform.scale
        .copy(shape)
        .multiplyScalar(
          radius *
            (1 + 0.09 * wetness) *
            T.MathUtils.smoothstep(p.y, -1.98, -1.63),
        );
      transform.updateMatrix();
      mesh.setMatrixAt(mesh.count, transform.matrix);
      mesh.setColorAt(
        mesh.count++,
        color.copy(pellet.tint).multiplyScalar(1 - 0.32 * wetness),
      );
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (t >= nextSearch) {
      nextSearch = t + 0.28;
      search(t, fishes);
    }
  }
  return { feed, update, targets, count: () => pellets.length };
}
