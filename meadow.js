import { shoot, bendBlade, leafSurface } from "./foliage.js";
import { depthScale, rear } from "./dimensions.js";
import * as T from "three";
import { bottomLight } from "./substrate.js";

// Opposite leaf pairs along a flexing stem. Shared geometry keeps the carpet inexpensive.
function cutting() {
  const xyz = [],
    colors = [],
    indices = [];
  const vert = (x, y, z, g) => {
    xyz.push(x, y, z);
    colors.push(g * g, g, g * 0.75);
  };
  const pairs = 4;
  for (let i = 0; i <= pairs; i++) {
    const y = i / pairs;
    const w = 0.002;
    vert(-w, y, 0, 0.45 + y * 0.4);
    vert(w, y, 0, 0.45 + y * 0.4);
    const n = xyz.length / 3;
    if (i) indices.push(n - 4, n - 3, n - 2, n - 2, n - 3, n - 1);
  }
  for (let i = 0; i < pairs; i++)
    for (let side = 0; side < 2; side++) {
      const a = i * 2.39 + side * Math.PI,
        y = (i + 0.75) / pairs;
      const l = 0.067 * (1.08 - 0.26 * y);
      const rise = 0.185;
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
export function meadow(
  scene,
  floor,
  time,
  transmission,
  wake,
  approach = false,
) {
  const courtyard = approach === "laojunshan" || approach === "lingyin";
  let seed = 173;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const tall of approach ? [false] : [false, true]) {
    const mat = new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
    });
    const plants = new T.InstancedMesh(
      tall ? shoot("stems") : cutting(),
      mat,
      courtyard ? 3700 : approach ? 1740 : tall ? 1050 : 16950,
    );
    // Follow the outer bank of Lengquan. The other side is the stone path
    // along the grotto, except for the low planting under the camphors.
    const beds =
      approach === "lingyin"
        ? [
            [-4.07, 2.62, 0.69, 0.19],
            [-3.12, 2.37, 0.67, 0.24],
            [-2.55, 2.22, 0.43, 0.36],
            [-1.82, 2.02, 0.71, 0.34],
            [-1.34, 2.37, 0.54, 0.44],
            [-1.12, 2.58, 0.32, 0.21],
            [1.12, 2.46, 0.38, 0.26],
            [1.79, 2.54, 0.55, 0.26],
            [2.63, 2.44, 0.57, 0.27],
            [3.44, 2.16, 0.49, 0.38],
            [4.02, 2.08, 0.65, 0.38],
            [4.16, 2.51, 0.54, 0.28],
            [2.07, 0.77, 0.46, 0.26],
            [3.13, 0.46, 0.61, 0.23],
          ]
        : courtyard
          ? [
              // Keep the central approach clear, trailing off into the edge gravel.
              [-1.23, 1.68, 0.49, 0.51],
              [-1.68, 2.04, 0.63, 0.53],
              [-2.42, 1.65, 0.75, 0.44],
              [-2.51, 2.32, 0.51, 0.31],
              [-3.28, 1.74, 0.57, 0.49],
              [-4.06, 1.46, 0.69, 0.67],
              [-3.99, 2.29, 0.67, 0.36],
              [-1.02, 2.53, 0.31, 0.22],
              [1.09, 2.22, 0.42, 0.54],
              [1.36, 1.61, 0.51, 0.46],
              [1.93, 2.22, 0.71, 0.53],
              [2.55, 1.72, 0.78, 0.51],
              [3.2, 2.13, 0.52, 0.34],
              [4.01, 1.46, 0.69, 0.68],
              [4.18, 2.04, 0.55, 0.51],
              [3.72, 2.55, 0.46, 0.24],
            ]
          : [
              [-0.89, 1.82, 0.64, 0.55],
              [-0.25, 1.8, 0.69, 0.48],
              [0.53, 1.84, 0.8, 0.47],
              [1.04, 2.14, 0.5, 0.72],
              [-0.77, 2.36, 0.67, 0.43],
              [0.24, 2.27, 0.55, 0.39],
              [-0.39, 2.67, 0.34, 0.19],
            ];
    const d = new T.Object3D();
    for (let i = 0; i < plants.count; i++) {
      let x,
        z,
        vigor = 1;
      if (approach) {
        // Let the patches overlap at the steps and break up along the gravel.
        const [cx, cz, rx, rz] = beds[i % beds.length];
        const angle = 6.283 * rnd(),
          r = Math.sqrt(rnd());
        x = cx + rx * r * Math.cos(angle);
        z = cz + rz * r * Math.sin(angle);
        vigor = 1.15 - 0.55 * r * r;
        if (courtyard) {
          // Leave the flared landing clear of stems, even at full extension.
          const margin = z < 1.48 ? 1.29 : z < 1.79 ? 0.99 : 0.68;
          if (Math.abs(x) < margin) x = Math.sign(x) * (margin + 0.27 * rnd());
          // Crop the foreground carpet low at the glass and flagstone edges.
          vigor *= 0.39 + 0.22 * (2.9 - z);
        }
      } else {
        x = (rnd() - 0.5) * 9.53;
        if (tall) {
          // Migrate tall background stems to the deepened rear wall, stepping forward at the flanks.
          const flank = T.MathUtils.smoothstep(Math.abs(x), 2.3, 4.4);
          z = rear + 0.35 + (1.95 + 1.85 * flank) * rnd();
        } else {
          z = depthScale * (0.14 + 1.24 * rnd() + 0.074 * Math.sin(4 * x));
        }
      }
      const wave =
        0.047 * Math.sin(3 * x + z) + 0.033 * Math.cos(5 * z - 1.83 * x);
      const h = courtyard
        ? 0.045 + vigor * (0.145 + 0.103 * rnd() + wave)
        : approach
          ? vigor * (0.153 + 0.17 * (2.91 - z) + wave + 0.12 * rnd() ** 2)
          : tall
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
      const green = courtyard
        ? crown * (0.125 + 0.265 * rnd())
        : approach
          ? crown * (0.095 + 0.16 * rnd())
          : tall
            ? 0.23 + 0.39 * rnd()
            : crown * (0.42 + 0.49 * rnd());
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
      if (tall) bendBlade(s, time);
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
    plants.customDepthMaterial.customProgramCacheKey = () =>
      "meadowDepth" + tall;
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
    ${tall ? "#include <emissivemap_fragment>" : "totalEmissiveRadiance+=through*diffuseColor.rgb*(.10+level*level*.68);"}
    `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
    outgoingLight=1.-exp(-outgoingLight*vec3(.95,1.25,.93));
    #include <opaque_fragment>
    `,
          );
      bottomLight(s);
      if (tall) leafSurface(s, "blade.xy", "through");
    };
    if (approach) {
      plants.name = "山门前景草";
      plants.receiveShadow = true;
      scene.add(plants);
      return plants;
    }
    plants.userData = { decor: tall ? "stems" : "carpet", rooted: true };
    scene.add(plants);
    if (!tall) scene.add(understory(plants, floor));
  }
}

// A separate seed keeps the existing foreground, wood and stems in place.
// Jittered cells avoid bare stripes along the glass and preserve small foraging gaps.
function understory(carpet, floor) {
  let seed = 4931;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nx = 180,
    nz = 128;
  const bed = new T.InstancedMesh(carpet.geometry, carpet.material, nx * nz);
  bed.customDepthMaterial = carpet.customDepthMaterial;
  bed.userData = { decor: "understory", rooted: true };
  const d = new T.Object3D(),
    color = new T.Color();
  let count = 0;
  for (let row = 0; row < nz; row++)
    for (let col = 0; col < nx; col++) {
      const x = 9.68 * ((col + 0.12 + 0.76 * rnd()) / nx - 0.5);
      const seam = 0.14 * depthScale + 0.074 * depthScale * Math.sin(4 * x);
      const rearEdge = rear + 0.22;
      const z = rearEdge + ((seam - rearEdge) * (row + 0.1 + 0.8 * rnd())) / nz;
      const mound =
        0.5 +
        0.21 * Math.sin(3 * x + 1.7 * z) +
        0.18 * Math.cos(5 * z - 2 * x) +
        0.11 * Math.sin(8 * x + 4 * z);
      // Slightly more open aquasoil clearings in the deep rear so the bed breathes naturally.
      const deepGap = 0.07 * T.MathUtils.smoothstep(-z, 3.0, 8.0);
      if (mound + 0.33 * rnd() < 0.29 + deepGap) continue;
      const h = 0.085 + 0.158 * mound + 0.059 * rnd();
      const width = 1.06 + 0.52 * rnd() + 0.27 * mound;
      d.position.set(x, floor(x, z) - 0.014, z);
      d.rotation.set(
        0.35 * (rnd() - 0.5),
        rnd() * Math.PI * 2,
        0.34 * (rnd() - 0.5),
      );
      d.scale.set(width, h, width);
      d.updateMatrix();
      bed.setMatrixAt(count, d.matrix);
      const green = 0.31 + 0.26 * mound + 0.31 * rnd();
      bed.setColorAt(
        count++,
        color.setRGB(
          green * (0.12 + 0.19 * mound),
          green,
          0.025 + 0.034 * rnd(),
        ),
      );
    }
  bed.count = count;
  return bed;
}
