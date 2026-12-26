import { shoot, bendBlade, leafSurface } from "./foliage.js";
import { pumpCurrent } from "./pump.js";
import { waterline } from "./surface.js";
import { front, rear } from "./dimensions.js";
import * as T from "three";

export function garden(scene, floor, wake, light, time) {
  const pearls = [];
  const current = new T.Vector3();
  let seed = 371;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dummy = new T.Object3D();
  for (const red of [false, true]) {
    const count = red ? 225 : 560;
    const plants = new T.InstancedMesh(
      shoot(red ? "red" : "green"),
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      count,
    );
    const bubbles = new T.InstancedMesh(
      new T.SphereGeometry(1, 9, 7),
      new T.MeshPhongMaterial({
        color: 0xc6ecde,
        specular: 0xffffff,
        shininess: 18,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      }),
      red ? 22 : 90,
    );
    bubbles.frustumCulled = false;
    bubbles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(rand()),
        a = rand() * Math.PI * 2;
      const side = i % 3 ? 1 : -1;
      const deepAccent = red ? i >= 137 : i >= 396;
      const x = red
        ? deepAccent
          ? side * (1.85 + 1.65 * r * Math.cos(a)) - 0.15
          : side * (2.05 + 1.33 * r * Math.cos(a)) - 0.32
        : deepAccent
          ? side * (2.65 + 1.55 * r * Math.cos(a))
          : -0.25 + 2.35 * r * Math.cos(a);
      // Migrate the main green canopy deeper behind the wood and frame the relocated wood with red clusters.
      const z = red
        ? deepAccent
          ? -4.95 + 1.1 * r * Math.sin(a)
          : -1.15 + 0.65 * r * Math.sin(a)
        : deepAccent
          ? -6.15 + 1.25 * r * Math.sin(a)
          : -5.8 +
            1.35 * r * Math.sin(a) -
            0.45 * T.MathUtils.smoothstep(x, -0.55, 1.15);
      const cx = T.MathUtils.clamp(x, -4.72, 4.72);
      const cz = T.MathUtils.clamp(z, rear + 0.35, front - 0.45);
      const y = floor(cx, cz);
      const top = red
        ? (deepAccent ? -0.42 : -0.79) -
          0.64 * r * r +
          0.24 * rand() +
          0.11 * Math.sin(5 * cx)
        : (deepAccent ? 1.85 : 2.18) -
          0.94 * r * r +
          0.14 * rand() +
          0.07 * Math.sin(cx * 3.7);
      const height = Math.max(0.35, top - y);
      const w = 0.74 + 0.52 * rand();
      dummy.position.set(cx, y - 0.02, cz);
      dummy.scale.set(w, height, w);
      dummy.rotation.set(
        0.045 * (rand() - 0.5),
        rand() * 6.28,
        (red ? 0.32 : 0.125) * (rand() - 0.5),
      );
      dummy.updateMatrix();
      plants.setMatrixAt(i, dummy.matrix);
      const color = red
        ? new T.Color(
            0.59 + 0.4 * rand(),
            0.021 + 0.049 * rand(),
            0.037 + 0.052 * rand(),
          )
        : new T.Color(
            0.12 + 0.16 * rand(),
            0.67 + 0.28 * rand(),
            0.027 + 0.059 * rand(),
          );
      plants.setColorAt(i, color);
      if (i < bubbles.count) {
        const drop = new T.Vector3(0, 1, 0).applyMatrix4(dummy.matrix);
        dummy.position.copy(drop);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.009 + 0.017 * rand() ** 2);
        dummy.updateMatrix();
        bubbles.setMatrixAt(i, dummy.matrix);
        // Stagger release without consuming the planting RNG.
        const cycle = 13 + 23 * ((i * 0.618034 + 0.27) % 1);
        pearls.push({
          bubbles,
          plants,
          baseY: plants.instanceMatrix.array[i * 16 + 13],
          originY: drop.y,
          i,
          drop,
          position: drop.clone(),
          flex: red ? 0.19 : 0.49,
          radius: dummy.scale.x,
          cycle,
          rising: false,
          age: cycle * ((i * 0.75487766 + (red ? 0.54 : 0.91)) % 1),
        });
      }
    }
    // A pearl on a shoot tip receives the same world displacement as the tip.
    const flex = red ? ".19" : ".49";
    function move(s) {
      s.vertexShader =
        "varying vec3 bedPoint;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
   #include <begin_vertex>
   bedPoint=(instanceMatrix*vec4(position,1.)).xyz;
   `,
        );
      bendBlade(s, time);
      wake.bend(s, flex + "*smoothstep(0.,1.,position.y)");
    }
    plants.material.onBeforeCompile = (s) => {
      move(s);
      s.uniforms.through = light;
      s.fragmentShader =
        "uniform float through;\n" +
        s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
   outgoingLight=1.-exp(-outgoingLight*1.25);
   #include <opaque_fragment>
   `,
        );
      leafSurface(s, "blade.xy", "through");
    };
    plants.customDepthMaterial = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      side: T.DoubleSide,
    });
    plants.customDepthMaterial.onBeforeCompile = move;
    bubbles.material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
    float fres=1.-abs(dot(normal,normalize(vViewPosition)));
    diffuseColor.a=.07+.82*fres+.75*smoothstep(.67,.94,normal.y);
    outgoingLight+=vec3(.63)*smoothstep(.6,.93,normal.y);
    #include <opaque_fragment>
   `,
      );
    };
    for (const m of [
      plants.material,
      plants.customDepthMaterial,
      bubbles.material,
    ]) {
      const key = m.onBeforeCompile.toString() + flex;
      m.customProgramCacheKey = () => key;
    }
    plants.userData = { decor: red ? "red" : "green", rooted: true };
    bubbles.userData.decor = plants.userData.decor;
    scene.add(plants, bubbles);
  }

  // Track attached pearls in the same wake field as the shoot. At release
  // their last displaced position becomes the start of a free trajectory.
  let last = 0;
  return (t, flow, surface, visible = true) => {
    const dt = T.MathUtils.clamp(t - last, 0, 0.08);
    last = t;
    dummy.rotation.set(0, 0, 0);
    for (const pearl of pearls) {
      const { bubbles, i, drop, position, flex, radius, cycle } = pearl;
      if (!bubbles.visible) continue;
      const matrix = pearl.plants.instanceMatrix.array;
      const base = pearl.plants.userData.base;
      const scale = base ? matrix[i * 16 + 5] / base[i * 16 + 5] : 1;
      drop.y = matrix[i * 16 + 13] + (pearl.originY - pearl.baseY) * scale;
      let size = radius;
      if (!pearl.rising) {
        pearl.age += dt * light.value;
        position.copy(drop).addScaledVector(wake.sample(drop, current), flex);
        size *= Math.sqrt(Math.min(1, pearl.age / cycle));
        if (pearl.age >= cycle) {
          pearl.rising = true;
          pearl.age = 0;
        }
      } else {
        pearl.age += dt;
        pumpCurrent(position.x, position.y, position.z, current);
        const phase = pearl.age * 5 + i;
        position.x += dt * (flow * current.x + 0.062 * Math.sin(phase));
        position.z += dt * (flow * current.z + 0.04 * Math.cos(phase * 0.82));
        position.x = T.MathUtils.clamp(position.x, -4.95, 4.95);
        position.z = T.MathUtils.clamp(position.z, rear + 0.05, front - 0.05);
        position.y += dt * (0.38 + 18 * radius) * Math.min(1, pearl.age * 5);
        size *= 1 + 0.08 * Math.min(1, pearl.age);
        if (position.y + size >= waterline) {
          if (visible)
            surface.disturb(
              position.x,
              position.z,
              0.055 + size,
              0.008 + 0.46 * size,
            );
          size = 0;
          position.copy(drop).addScaledVector(wake.sample(drop, current), flex);
          pearl.rising = false;
          pearl.age = 0;
        }
      }
      dummy.position.copy(position);
      dummy.scale.setScalar(Math.max(0.00001, size));
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
      if (i === 0) bubbles.instanceMatrix.needsUpdate = true;
    }
  };
}
