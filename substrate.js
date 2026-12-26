import {
  tankDepth as depth,
  front,
  depthScale,
  rear,
  tankCenter,
} from "./dimensions.js";
import * as T from "three";

export const glassY = -2.79;
let hasSoil = true,
  landscaped = false,
  levelCourt = false;
export function setSoil(visible) {
  hasSoil = visible;
}
export function floor(x, z) {
  if (!hasSoil) return glassY;
  const bed = bedHeight(x, z);
  return bed + (landscaped ? bankLift(x, z, bed, levelCourt) : 0);
}
// Match the paving datum in modeling/laojun_court.py. Blend only behind
// the stair, so substrate, rooting positions and ground animals agree.
function bankLift(x, z, bed, flat) {
  if (flat) {
    const target =
      -1.9 + 0.008 * Math.sin(3 * x + z) + 0.006 * Math.cos(5 * z - x);
    return (target - bed) * T.MathUtils.smoothstep(z, -0.46, 0.96);
  }
  const edge = T.MathUtils.smoothstep(Math.abs(x), 1.18, 1.81);
  const shore = T.MathUtils.smoothstep(z, 0.05, 1.24);
  return shore * (0.085 + edge * 0.39);
}
function bedHeight(x, z) {
  const bank = 1 - Math.exp(-0.54 * (x - 0.52) ** 2);
  return (
    -2.33 +
    (2 - Math.max(-front, z) / depthScale) * (0.069 + 0.092 * bank) +
    0.052 * bank +
    0.026 * Math.sin(2.6 * x + z) +
    0.014 * Math.cos(6 * x - 3 * z) +
    0.011 * Math.sin(13 * x + 8 * z)
  );
}

// Modulate only the key light. Three still applies its shadow map and BRDF.
export function bottomLight(shader) {
  shader.fragmentShader =
    "varying vec3 bedPoint;\n" +
    shader.fragmentShader.replace(
      "#include <lights_fragment_begin>",
      T.ShaderChunk.lights_fragment_begin.replace(
        "getDirectionalLightInfo( directionalLight, directLight );",
        `
 getDirectionalLightInfo( directionalLight, directLight );
 #if UNROLLED_LOOP_INDEX == 0
 vec2 bed=bedPoint.xz/vec2(1.,${depthScale.toFixed(4)});
 vec2 r=(bed-vec2(.81,1.14))/vec2(1.32,.99);
 float focus=exp(-dot(r,r));
 vec2 side=(bed-vec2(-2.54,1.27))/vec2(.94,.69);
 float fringe=exp(-dot(side,side));
 float gain=focus*6.8+fringe*2.8;
 directLight.color*=1.+gain*(1.-smoothstep(-2.,-.95,bedPoint.y));
 #endif
 `,
      ),
    );
}

export function substrate(scene) {
  const heightAt = bedHeight;
  let seed = 1329;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const material = new T.MeshStandardMaterial({ roughness: 0.88 });
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 bedPoint;varying vec3 pellet;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 bedPoint=(instanceMatrix*vec4(position,1.)).xyz;
 pellet=position;
 `,
      );
    s.fragmentShader =
      "varying vec3 pellet;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec3 cell=floor(pellet*11.);
 float grit=fract(sin(dot(cell,vec3(43.17,78.19,27.41)))*4393.);
 diffuseColor.rgb*=.81+.37*grit;
 `,
      );
    bottomLight(s);
  };
  // Rounded but not perfectly spherical, with a smooth surface normal.
  const shape = new T.IcosahedronGeometry(1, 1);
  const pos = shape.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const r =
      1 + 0.048 * Math.sin(x * 4 + y * 5) * Math.cos(5 * z) + 0.036 * x * y;
    pos.setXYZ(i, x * r, y * r, z * r);
  }
  const pellets = [];
  const add = (x, y, z, exposure) => {
    const size = 0.022 + 0.016 * random() + 0.009 * random() ** 5;
    const c = new T.Color().setHSL(
      0.063 + 0.03 * random(),
      0.09 + 0.17 * random(),
      0.108 + 0.136 * random(),
      T.SRGBColorSpace,
    );
    c.multiplyScalar(exposure);
    x = T.MathUtils.clamp(x, -4.945, 4.945);
    z = T.MathUtils.clamp(z, rear + 0.055, front - 0.055);
    if (y < glassY + 0.055) return;
    pellets.push({ x, y, z, size, c });
  };
  // Staggered packing with local displacement. A darker course fills the interstices.
  for (let j = 0; j < Math.ceil((depth - 0.09) / 0.048); j++)
    for (let i = 0; i < 182; i++) {
      const x = -4.95 + (i + 0.5 * (j % 2) + 0.55 * (random() - 0.5)) * 0.0545;
      const z = front - 0.047 - j * 0.048 + 0.027 * (random() - 0.5);

      const y = heightAt(x, z);
      add(x, y + 0.037 * (random() - 0.5), z, 1);
      if (z > 0.24) add(x + 0.015, y - 0.034, z - 0.019, 0.34);
    }
  for (const face of [true, false]) {
    const width = face ? 10 : depth;
    for (let i = 0; i < Math.floor((width - 0.05) / 0.054); i++) {
      const u = 0.05 + i * 0.054 - width / 2 + (face ? 0 : tankCenter);
      for (const sign of [-1, 1]) {
        const top = heightAt(
          face ? u : sign * 4.95,
          face ? tankCenter + sign * (depth / 2 - 0.05) : u,
        );
        for (let j = 0; j < 32; j++) {
          const y = top - 0.024 - j * 0.046 + 0.035 * (random() - 0.5);
          if (y < -2.786) break;
          const v = u + 0.027 * (j % 2) + 0.037 * (random() - 0.5);
          const edge =
            (face ? tankCenter : 0) + sign * (face ? depth / 2 - 0.048 : 4.952);
          const p = edge - sign * random() * 0.012;
          if (!face) {
            // Stagger a second packed course against each side pane.
            add(p - sign * 0.029, y - 0.021, v + 0.026, 0.22);
          }
          add(
            face ? v : p,
            y,
            face ? p : v,
            0.16 + 0.39 * Math.exp((y - top) * 6),
          );
        }
      }
    }
  }
  const mesh = new T.InstancedMesh(shape, material, pellets.length);
  const dummy = new T.Object3D();
  pellets.forEach(({ x, y, z, size, c }, i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(
      size,
      size * (0.75 + 0.25 * random()),
      size * (0.86 + 0.21 * random()),
    );
    dummy.rotation.set(random() * 6, random() * 6, random() * 6);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, c);
  });
  scene.add(mesh);
  const bed = new T.BoxGeometry(9.89, 1, depth - 0.11, 96, 1, 110).translate(
    0,
    0,
    tankCenter,
  );
  const vertices = bed.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    vertices.setY(
      i,
      vertices.getY(i) < 0
        ? glassY
        : heightAt(vertices.getX(i), vertices.getZ(i)) - 0.034,
    );
  }
  bed.computeVertexNormals();
  scene.add(
    new T.Mesh(
      bed,
      new T.MeshStandardMaterial({
        color: 0x100e0c,
        roughness: 1,
        side: T.DoubleSide,
      }),
    ),
  );
  // Redistribute the upper courses while leaving the base against the glass.
  const originalY = new Float32Array(mesh.count);
  const lift = new Float32Array(mesh.count);
  const courtLift = new Float32Array(mesh.count);
  for (let i = 0; i < mesh.count; i++) {
    const p = mesh.instanceMatrix.array,
      k = i * 16 + 12;
    const x = p[k],
      y = p[k + 1],
      z = p[k + 2];
    originalY[i] = y;
    const bed = bedHeight(x, z);
    const weight = T.MathUtils.smoothstep(y, glassY, bed - 0.05);
    lift[i] = bankLift(x, z, bed, false) * weight;
    courtLift[i] = bankLift(x, z, bed, true) * weight;
  }
  mesh.setLandscape = (enabled, flat = false) => {
    levelCourt = flat;
    const offsets = flat ? courtLift : lift;
    landscaped = enabled;
    for (let i = 0; i < mesh.count; i++)
      mesh.instanceMatrix.array[i * 16 + 13] =
        originalY[i] + (enabled ? offsets[i] : 0);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingSphere = null;
    for (let i = 0; i < vertices.count; i++) {
      if (vertices.getY(i) === Math.fround(glassY)) continue;
      const x = vertices.getX(i),
        z = vertices.getZ(i);
      const bed = bedHeight(x, z);
      vertices.setY(i, bed + (enabled ? bankLift(x, z, bed, flat) : 0) - 0.034);
    }
    vertices.needsUpdate = true;
    bed.computeVertexNormals();
    bed.computeBoundingSphere();
  };
  return mesh;
}
