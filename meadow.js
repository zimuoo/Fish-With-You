import { depthScale } from "./dimensions.js";
import * as T from "three";
import { bottomLight } from "./substrate.js";

// Opposite leaf pairs along a flexing stem. Shared geometry keeps the carpet inexpensive.
function cutting(tall) {
  const xyz = [],
    colors = [],
    indices = [];
  const vert = (x, y, z, g) => {
    xyz.push(x, y, z);
    colors.push(g * g, g, g * 0.75);
  };
  const pairs = tall ? 15 : 4;
  for (let i = 0; i <= pairs; i++) {
    const y = i / pairs;
    const w = tall ? 0.006 : 0.002;
    vert(-w, y, 0, 0.45 + y * 0.4);
    vert(w, y, 0, 0.45 + y * 0.4);
    const n = xyz.length / 3;
    if (i) indices.push(n - 4, n - 3, n - 2, n - 2, n - 3, n - 1);
  }
  for (let i = 0; i < pairs; i++)
    for (let side = 0; side < 2; side++) {
      const a = i * 2.39 + side * Math.PI,
        y = (i + 0.75) / pairs;
      const l = (tall ? 0.18 : 0.067) * (1.08 - 0.26 * y);
      const rise = tall ? 0.028 : 0.185;
      const b = xyz.length / 3;
      const leaf = (u, v, h) =>
        vert(
          l * (u * Math.cos(a) - v * Math.sin(a)),
          y + rise * h,
          l * (u * Math.sin(a) + v * Math.cos(a)),
          0.16 + 0.55 * y + 0.28 * u,
        );
      leaf(0, 0, 0);
      leaf(0.49, -0.24, 0.74);
      leaf(0.6, 0, 0.59);
      leaf(0.54, 0.24, 0.72);
      leaf(1, 0, 1);
      indices.push(
        b,
        b + 1,
        b + 2,
        b,
        b + 2,
        b + 3,
        b + 1,
        b + 4,
        b + 2,
        b + 2,
        b + 4,
        b + 3,
      );
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function meadow(scene, floor, time, transmission, wake) {
  let seed = 173;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const tall of [false, true]) {
    const mat = new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
    });
    const plants = new T.InstancedMesh(cutting(tall), mat, tall ? 650 : 16950);
    const d = new T.Object3D();
    for (let i = 0; i < plants.count; i++) {
      const x = (rnd() - 0.5) * 9.53;
      const z =
        depthScale *
        (tall
          ? -1.77 + 0.51 * rnd()
          : 0.14 + 1.24 * rnd() + 0.074 * Math.sin(4 * x));
      const wave =
        0.047 * Math.sin(3 * x + z) + 0.033 * Math.cos(5 * z - 1.83 * x);
      const h = tall
        ? Math.min(
            2.05 +
              0.23 * Math.sin(x * 2.8) -
              0.37 * rnd() +
              0.15 * Math.sin(x * 3) -
              floor(x, z),
            2.5 + 2.2 * rnd(),
          )
        : 0.158 + wave + 0.15 * rnd() ** 2 + 0.085 * (1.7 - z / depthScale);
      const w = 0.74 + rnd() * 0.68;
      d.position.set(x, floor(x, z) - 0.024, z);
      d.rotation.set(
        (rnd() - 0.5) * (tall ? 0.09 : 0.38),
        rnd() * 6.283,
        (rnd() - 0.5) * (tall ? 0.14 : 0.51),
      );
      d.scale.set(w, h, w);
      d.updateMatrix();
      plants.setMatrixAt(i, d.matrix);
      // Dense crowns catch more light than the troughs between neighbouring colonies.
      const crown =
        0.88 + 0.14 * Math.sin(4 * x - 3 * z) + 0.12 * Math.cos(7 * x + 5 * z);
      const green = tall ? 0.23 + 0.39 * rnd() : crown * (0.42 + 0.49 * rnd());
      plants.setColorAt(
        i,
        new T.Color(
          green *
            (tall
              ? (Math.abs(x) > 2.58 ? 0.85 : 0.14) + 0.22 * rnd()
              : 0.13 + 0.23 * rnd()),
          green,
          0.013 + 0.024 * rnd(),
        ),
      );
    }
    function bend(s) {
      s.uniforms.t = time;
      s.vertexShader =
        "varying vec3 bedPoint; varying float level; uniform float t;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
    #include <begin_vertex>
    level=position.y;
    bedPoint=(instanceMatrix*vec4(position,1.)).xyz;
    transformed.x+=level*level*(.006+.011*max(0.,bedPoint.y+1.))*sin(t*.91+bedPoint.x*2.4+bedPoint.z);
    `,
        );
      wake.bend(
        s,
        "smoothstep(0.,1.,level)*mix(.125,.26,step(1.,length(instanceMatrix[1].xyz)))",
      );
    }
    plants.customDepthMaterial = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      side: T.DoubleSide,
    });
    plants.customDepthMaterial.onBeforeCompile = bend;
    mat.customProgramCacheKey = () => "meadow" + tall;
    mat.onBeforeCompile = (s) => {
      bend(s);
      s.uniforms.through = transmission;
      s.fragmentShader =
        "varying float level; uniform float through;\n" +
        s.fragmentShader
          .replace(
            "#include <emissivemap_fragment>",
            `
    totalEmissiveRadiance+=through*diffuseColor.rgb*(.10+level*level*${tall ? ".44" : ".68"});
    `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
    outgoingLight=1.-exp(-outgoingLight*vec3(.95,1.25,.93));
    #include <opaque_fragment>
    `,
          );
      bottomLight(s, time);
    };
    scene.add(plants);
  }
}
