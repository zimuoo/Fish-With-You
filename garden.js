import { depthScale } from "./dimensions.js";
import * as T from "three";

// Stem height is normalised, so each cutting can follow the shape of a mound.
function tuft(red) {
  const points = [],
    colors = [],
    tri = [];
  function vertex(x, y, z, light) {
    points.push(x, y, z);
    colors.push(
      ...(red
        ? [light, light * light, 0.86 * light]
        : [light * light, light, 0.82 * light]),
    );
  }
  const count = red ? 12 : 24,
    shaft = red ? 0.009 : 0.004;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    for (let a = 0; a < 3; a++) {
      const angle = (a * 2 * Math.PI) / 3;
      vertex(
        shaft * Math.cos(angle),
        t,
        shaft * Math.sin(angle),
        0.09 + 0.55 * t * t,
      );
      if (i) {
        const k = points.length / 3 - 1,
          next = a === 2 ? k - 2 : k + 1;
        tri.push(k - 3, next - 3, k, k, next - 3, next);
      }
    }
  }
  for (let j = 0; j < count; j++) {
    const t = (j + 0.3) / count;
    const a = 2.4 * j + 0.16 * Math.sin(j);
    const h = red ? 0.09 + 0.84 * t : 0.44 + 0.545 * t;
    const length =
      (red ? 0.38 : 0.254) *
      (1.14 - 0.55 * t * t) *
      (0.91 + 0.16 * Math.cos(j * 13));
    const width = red ? 0.285 : 0.111;
    const sections = red ? 8 : 4;
    const base = points.length / 3;
    for (let k = 0; k <= sections; k++) {
      const u = k / sections;
      for (let l = -1; l <= 1; l++) {
        const v = l * Math.sin(Math.PI * u) ** 0.77 * width;
        const bend = a + u * 0.27 * Math.sin(j * 24);
        const x = length * (u * Math.cos(bend) - v * Math.sin(bend));
        const z = length * (u * Math.sin(bend) + v * Math.cos(bend));
        const y =
          h +
          (red ? 0.17 : 0.022) *
            (u * (0.68 + t * 0.48) +
              0.42 * Math.sin(Math.PI * u) +
              0.46 * v * v +
              0.32 * v * Math.cos(j));
        const shade =
          (0.12 + 0.68 * h ** 3 + 0.23 * u + 0.05 * Math.sin(18 * j)) *
          (l === 0 ? 1.18 : 0.92);
        vertex(x, y, z, shade);
        const i = points.length / 3 - 1;
        if (k && l > -1) tri.push(i - 4, i - 3, i, i - 4, i, i - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}
export function garden(scene, floor, wake, light) {
  let seed = 371;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dummy = new T.Object3D();
  for (const red of [false, true]) {
    const count = red ? 137 : 396;
    const plants = new T.InstancedMesh(
      tuft(red),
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
      red ? 16 : 74,
    );
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(rand()),
        a = rand() * Math.PI * 2;
      const side = i % 3 ? 1 : -1;
      const x = red
        ? side * (2.05 + 1.33 * r * Math.cos(a)) - 0.32
        : -0.31 + 1.94 * r * Math.cos(a);
      const z =
        depthScale *
        (red ? 0.39 + 0.38 * r * Math.sin(a) : -0.97 + 0.64 * r * Math.sin(a));
      const y = floor(x, z);
      const top = red
        ? -0.79 - 0.64 * r * r + 0.24 * rand() + 0.11 * Math.sin(5 * x)
        : 2.18 - 0.94 * r * r + 0.14 * rand() + 0.07 * Math.sin(x * 3.7);
      const height = top - y;
      const w = 0.74 + 0.52 * rand();
      dummy.position.set(x, y - 0.02, z);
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
            0.55 + 0.41 * rand(),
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
      wake.bend(s, flex + "*smoothstep(0.,1.,position.y)");
    }
    plants.material.onBeforeCompile = (s) => {
      move(s);
      s.uniforms.through = light;
      s.fragmentShader =
        "uniform float through;\n" +
        s.fragmentShader
          .replace(
            "#include <emissivemap_fragment>",
            `
   totalEmissiveRadiance+=diffuseColor.rgb*through*.43;
   `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
   outgoingLight=1.-exp(-outgoingLight*1.25);
   #include <opaque_fragment>
   `,
          );
    };
    plants.customDepthMaterial = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      side: T.DoubleSide,
    });
    plants.customDepthMaterial.onBeforeCompile = move;
    bubbles.material.onBeforeCompile = (s) => {
      s.vertexShader =
        "varying vec3 bedPoint;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
   #include <begin_vertex>
   bedPoint=instanceMatrix[3].xyz;
   `,
        );
      wake.bend(s, flex);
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
    scene.add(plants, bubbles);
  }
}
