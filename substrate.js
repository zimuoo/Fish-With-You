import { depth, front, depthScale } from "./dimensions.js";
import * as T from "three";

// Narrow at the rear, widening towards the front glass.
export function clearing(x, z) {
  const axis = 0.77 + 0.33 * Math.sin(3 * z + 0.5);
  return Math.abs(x - axis) - (0.36 + 0.56 * z + 0.14 * Math.sin(6 * z));
}
export const glassY = -2.79;
let hasSoil = true;
export function setSoil(visible) {
  hasSoil = visible;
}
export function floor(x, z) {
  if (!hasSoil) return glassY;
  const bank = 1 - Math.exp(-0.54 * (x - 0.52) ** 2);
  return (
    -2.33 +
    (2 - z / depthScale) * (0.069 + 0.092 * bank) +
    0.052 * bank +
    0.026 * Math.sin(2.6 * x + z) +
    0.014 * Math.cos(6 * x - 3 * z) +
    0.011 * Math.sin(13 * x + 8 * z)
  );
}

// Modulate only the key light. Three still applies its shadow map and BRDF.
export function bottomLight(shader, time) {
  shader.uniforms.poolTime = time;
  shader.fragmentShader =
    "uniform float poolTime; varying vec3 bedPoint;\n" +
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
 float phase=poolTime*.57;
 float a=sin(bed.x*5.+phase+1.7*sin(bed.y*6.-phase));
 float b=cos(bed.y*7.+a+phase*.73);
 float ripple=pow(max(0.,1.-abs(a+b)),4.);
 float gain=(focus*6.8+fringe*2.8)*(.89+.24*a+.74*ripple);
 directLight.color*=1.+gain*(1.-smoothstep(-2.,-.95,bedPoint.y));
 #endif
 `,
      ),
    );
}

export function substrate(scene, time) {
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
    bottomLight(s, time);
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
    pellets.push({ x, y, z, size, c });
  };
  // Staggered packing with local displacement. A darker course fills the interstices.
  for (let j = 0; j < Math.ceil((depth - 0.09) / 0.048); j++)
    for (let i = 0; i < 182; i++) {
      const x = -4.95 + (i + 0.5 * (j % 2) + 0.55 * (random() - 0.5)) * 0.0545;
      const z = front - 0.047 - j * 0.048 + 0.027 * (random() - 0.5);
      const y = floor(x, z);
      add(x, y + 0.037 * (random() - 0.5), z, 1);
      if (z > 0.24) add(x + 0.015, y - 0.034, z - 0.019, 0.34);
    }
  for (const face of [true, false]) {
    const width = face ? 10 : depth;
    for (let i = 0; i < Math.floor((width - 0.05) / 0.054); i++) {
      const u = 0.05 + i * 0.054 - width / 2;
      for (const sign of [-1, 1]) {
        const top = floor(
          face ? u : sign * 4.95,
          face ? sign * (front - 0.05) : u,
        );
        for (let j = 0; j < 32; j++) {
          const y = top - 0.024 - j * 0.046 + 0.035 * (random() - 0.5);
          if (y < -2.786) break;
          const v = u + 0.027 * (j % 2) + 0.037 * (random() - 0.5);
          const edge = sign * (face ? front - 0.048 : 4.952);
          const p = edge - sign * random() * 0.012;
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
  const bed = new T.BoxGeometry(9.89, 1, 3.89, 96, 1, 48);
  const vertices = bed.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    vertices.setY(
      i,
      vertices.getY(i) < 0
        ? -2.8
        : floor(vertices.getX(i), vertices.getZ(i)) - 0.034,
    );
  }
  bed.computeVertexNormals();
  scene.add(
    new T.Mesh(
      bed,
      new T.MeshStandardMaterial({ color: 0x100e0c, roughness: 1 }),
    ),
  );
  return mesh;
}
