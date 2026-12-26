import * as T from "three";
import { dragonColor } from "./catalog.js";
import { spine } from "./spine.js";

// Pixel coordinates in the supplied 2090 × 758 side view. Cross sections
// describe the dorsal line, belly and half-beam independently.
const body = [
  [392, 281, 407, 12],
  [451, 274, 416, 21],
  [530, 267, 409, 30],
  [602, 236, 447, 40],
  [680, 173, 492, 54],
  [739, 144, 516, 60],
  [838, 157, 551, 71],
  [968, 160, 566, 78],
  [1110, 159, 577, 86],
  [1280, 165, 590, 93],
  [1410, 186, 581, 98],
  [1540, 208, 564, 102],
  [1645, 234, 539, 100],
  [1745, 263, 503, 87],
  [1817, 284, 468, 67],
  [1870, 298, 420, 48],
  [1898, 314, 392, 35],
  [1915, 327, 374, 24],
  [1932, 356, 367, 4],
];
const mix = T.MathUtils.lerp,
  smooth = T.MathUtils.smoothstep;
function cubic(a, b, c, d, t) {
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  );
}
function sample(table, t) {
  const a = Math.min(table.length - 2, Math.floor(t)),
    b = t - a;
  return table[a].map((v, k) =>
    cubic(
      table[Math.max(0, a - 1)][k],
      v,
      table[a + 1][k],
      table[Math.min(table.length - 1, a + 2)][k],
      b,
    ),
  );
}
const V = T.Vector3;
function point(x, y, z) {
  return new V((x - 1110) / 1820, (367 - y) / 1820, z / 1820);
}
function grid(nx, ny, fn) {
  const pos = [],
    uv = [],
    idx = [],
    inhale = [],
    exhale = [],
    flex = [];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const [x, y, z, u = x, v = y, jaw = 0, gill = 0, bend = 0] = fn(
        i / nx,
        j / ny,
      );
      const p = point(x, y, z);
      pos.push(p.x, p.y, p.z);
      uv.push(u / 2090, 1 - v / 758);
      inhale.push(0, jaw / 1820, 0);
      exhale.push(0, 0, gill / 1820);
      flex.push(bend);
      const k = pos.length / 3 - 1,
        a = k - ny - 1;
      if (i && j) idx.push(a - 1, a, k, k, k - 1, a - 1);
    }
  const g = new T.BufferGeometry();
  g.setIndex(idx);
  for (const [key, data, n] of [
    ["position", pos, 3],
    ["uv", uv, 2],
    ["flex", flex, 1],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, n));
  if (inhale.some(Boolean)) {
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [inhale, exhale].map((data, i) => {
      const a = new T.Float32BufferAttribute(data, 3);
      a.name = i ? "Exhale" : "Inhale";
      return a;
    });
  }
  g.computeVertexNormals();
  if (fn === skin) {
    const n = g.attributes.normal;
    for (let i = 0; i <= nx; i++) {
      const k = i * (ny + 1);
      const avg = new V()
        .fromBufferAttribute(n, k)
        .add(new V().fromBufferAttribute(n, k + ny))
        .normalize();
      n.setXYZ(k, avg.x, avg.y, avg.z);
      n.setXYZ(k + ny, avg.x, avg.y, avg.z);
    }
  }
  return g;
}
function skin(u, v) {
  const [x, top, bottom, r] = sample(body, u * (body.length - 1));
  const angle = v * Math.PI * 2,
    side = Math.sin(angle),
    h = (1 - Math.cos(angle)) / 2;
  const y = mix(top, bottom, h);
  const lip = smooth(x, 1740, 1915);
  const seam = 351 + 0.72 * (1903 - x);
  const jaw = lip * mix(5, -14, smooth(y - seam, -6, 6));
  const gill =
    side * 13 * Math.exp(-(((x - 1550) / 54) ** 2 + ((y - 397) / 101) ** 2));
  // Round the nose and fold the mouth line around its front surface.
  const tip = smooth(x, 1870, 1932);
  return [
    x - 12 * tip * h,
    y,
    r * side,
    x - 20 * tip,
    mix(y, 351 + 25 * (h - 0.5), tip),
    jaw,
    gill,
  ];
}
// Each fin ray spans from a root on the body to a point on a scalloped rim.
const fins = [
  [
    [410, 284, 396, 253],
    [425, 300, 288, 180],
    [425, 320, 191, 188],
    [426, 340, 135, 238],
    [428, 350, 144, 316],
    [426, 362, 120, 413],
    [425, 380, 196, 508],
    [423, 394, 293, 541],
    [410, 402, 445, 413],
  ],
  [
    [524, 287, 439, 259],
    [562, 280, 377, 207],
    [610, 257, 429, 145],
    [655, 215, 536, 103],
    [718, 176, 666, 113],
    [776, 158, 762, 147],
  ],
  [
    [510, 385, 464, 433],
    [571, 405, 448, 526],
    [693, 480, 530, 621],
    [777, 514, 654, 682],
    [857, 536, 805, 687],
    [985, 559, 954, 571],
  ],
  [
    [1550, 504, 1510, 520],
    [1558, 514, 1312, 624],
    [1561, 522, 1186, 680],
    [1555, 535, 1390, 636],
    [1548, 544, 1554, 550],
  ],
  [
    [1127, 559, 1049, 591],
    [1150, 566, 1015, 684],
    [1178, 571, 1111, 650],
    [1188, 574, 1182, 584],
  ],
];
let meshes, texture;
function geometry() {
  const parts = [["Skin", grid(166, 72, skin)]];
  fins.forEach((table, k) => {
    for (const side of k < 3 ? [0] : [-1, 1]) {
      const g = grid(60, 20, (u, v) => {
        const [a, b, c, d] = sample(table, u * (table.length - 1));
        const x = mix(a, c, v),
          y = mix(b, d, v);
        const z =
          side * ((k === 3 ? 62 : 32) + v * (k === 3 ? 146 : 62)) +
          Math.sin(3.14 * v) * (5 + 2 * Math.sin(94 * u));
        return [x, y, z, x, y, 0, 0, side ? v * side : v * 0.19];
      });
      parts.push([["Tail", "Dorsal", "Anal", "Pectoral", "Pelvic"][k], g]);
    }
  });
  for (const sign of [-1, 1]) {
    const curve = new T.CatmullRomCurve3(
      [
        [1895, 362, 26],
        [1928, 351, 37],
        [1986, 339, 55],
        [2020, 329, 64],
      ].map(([x, y, z]) => point(x, y, sign * z)),
    );
    parts.push([
      "Barbel",
      grid(24, 10, (u, v) => {
        const p = curve.getPoint(u),
          r = 4.6 - 3.8 * u;
        return [
          p.x * 1820 + 1110,
          367 - p.y * 1820 + r * Math.cos(6.283 * v),
          p.z * 1820 + r * Math.sin(6.283 * v),
          1810 + u * 20,
          400,
          -10,
          0,
          sign * u * 0.12,
        ];
      }),
    ]);
  }
  return parts;
}
export function arowana(state, map) {
  const group = new T.Group();
  group.name = "Arowana";
  const tint = { value: dragonColor(state.variant) };
  group.userData.dragonTint = tint;
  if (!map) {
    texture ??= new T.TextureLoader().load(
      (import.meta.env?.BASE_URL ?? "/") + "fish/Arowana.png",
    );
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 8;
    map = texture;
  }
  for (const [name, geo] of (meshes ??= geometry())) {
    const skin = name === "Skin",
      whisker = name === "Barbel";
    const mat = new T.MeshStandardMaterial({
      map: whisker ? null : map,
      color: whisker ? 0xffc585 : 0xfbfaff,
      side: T.DoubleSide,
      roughness: skin ? 0.32 : 0.45,
      metalness: skin ? 0.18 : 0.06,
      transparent: !skin && !whisker,
      opacity: skin || whisker ? 1 : 0.89,
      depthWrite: skin || whisker,
    });
    mat.onBeforeCompile = (s) => {
      s.uniforms.motion = state.motion;
      s.uniforms.dragonTint = tint;
      s.fragmentShader = "uniform float dragonTint;\n" + s.fragmentShader;
      s.vertexShader =
        "uniform vec4 motion; attribute float flex;\n" + s.vertexShader;
      spine(
        s,
        `
 float flutter=sin(motion.w*1.26+position.x*11.+position.z*3.);
 transformed.z+=flex*(.024*flutter+.006*sin(motion.x*1.7+position.y*23.));
 transformed.y+=abs(flex)*.016*cos(motion.w*1.26+position.x*8.);`,
      );
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 #if NUM_DIR_LIGHTS > 0
  vec3 keyLight = directionalLights[0].color;
  float moon = 1.0 - smoothstep(.8, 2.8, keyLight.b);
  vec3 through = keyLight * .21 + moon * vec3(.205,.18,.145);
  outgoingLight += through * diffuseColor.rgb * (1.0 - .45 * max(normal.y, 0.0));
 #endif
 #include <opaque_fragment>`,
      );
      if (!skin && !whisker)
        s.fragmentShader = s.fragmentShader.replace(
          "#include <map_fragment>",
          `
 #include <map_fragment>
 if(vMapUv.x < .19 && vMapUv.y > .53 && vMapUv.y < .64)
   diffuseColor.rgb=max(diffuseColor.rgb,vec3(.39,.024,.016));
 diffuseColor.a*=smoothstep(.003,.046,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
 if(diffuseColor.a<.05)discard;
 vec3 ray=diffuseColor.rgb;
 vec3 finTint=vec3(1.26,.91,.95);
 if(dragonTint==1.) finTint=vec3(1.28,.47,.063);
 if(dragonTint==2.) finTint=vec3(1.35,.063,.039);
 if(dragonTint==3.) finTint=vec3(.67,.92,1.12);
 if(dragonTint==4.) finTint=vec3(.23,.84,.62);
 diffuseColor.rgb=dragonTint==0.?ray*finTint:
 mix(ray.r*finTint,vec3(max(ray.g,ray.b)),.33*smoothstep(.15,.86,ray.g));`,
        );
      if (skin) {
        // Avoid mirroring the lateral jaw crease across the underside.
        s.vertexShader =
          "varying vec3 restJaw;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n restJaw=position;",
          );
        s.fragmentShader =
          "varying vec3 restJaw;\n" +
          s.fragmentShader.replace(
            "#include <map_fragment>",
            `
        #include <map_fragment>
        // Separate warm scale edges from cool centres in linear light.
        vec3 base=diffuseColor.rgb;
        float value=dot(base,vec3(.29,.56,.15));
        float rim=smoothstep(-.05,.17,base.r-base.b*.85);
        float eye=1.-smoothstep(.015,.025,length((vMapUv-vec2(.8512,.541))*vec2(1.,.363)));
        float belly=1.-smoothstep(-.116,-.032,restJaw.y);
        vec3 tone=mix(vec3(.21,.99,1.83),vec3(1.62,1.14,.41),rim);
        if(dragonTint==1.)tone=mix(vec3(1.83,.86,.105),vec3(1.89,1.34,.32),rim);
        if(dragonTint==2.)tone=mix(vec3(2.34,.133,.073),vec3(2.23,.55,.085),rim);
        if(dragonTint==3.)tone=mix(vec3(.97,1.41,1.86),vec3(1.74,1.74,1.68),rim);
        if(dragonTint==4.)tone=mix(vec3(.14,1.42,.94),vec3(1.32,1.58,.54),rim);
        vec3 pigment=tone*pow(max(value,.0001),.87);
        pigment=mix(pigment,vec3(1.15,1.07,.97)*value,smoothstep(.52,1.,value)*.65);
        float coverage=(1.-eye)*(1.-.67*belly)*(dragonTint==0.?.52:.91);
        diffuseColor.rgb=mix(base,pigment,coverage);
        float chin=smoothstep(.33,.40,restJaw.x)*(1.-smoothstep(.009,.038,abs(restJaw.z)));
        float lower=1.-smoothstep(-.012,.005,restJaw.y);
        vec3 pearl=mix(vec3(.32,.33,.51),vec3(.83,.56,.53),smoothstep(-.055,.002,restJaw.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,pearl,chin*lower*.95);
        `,
          );
      }
      if (skin)
        s.fragmentShader = s.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `
 #include <normal_fragment_maps>
 float gilding=smoothstep(.04,.35,diffuseColor.r-diffuseColor.b*.56);
 normal=normalize(normal+vec3(-dFdx(gilding),-dFdy(gilding),0.)*.34);`,
        );
    };
    mat.customProgramCacheKey = () => "arowana-" + name;
    const m = new T.Mesh(geo, mat);
    m.name = "Arowana" + name;
    m.castShadow = skin;
    m.receiveShadow = true;
    group.add(m);
  }
  for (const sign of [-1, 1]) {
    const eye = new T.Mesh(
      new T.SphereGeometry(1, 32, 20),
      new T.MeshPhysicalMaterial({
        color: 0x150d19,
        roughness: 0.18,
        clearcoat: 1,
      }),
    );
    eye.position.copy(point(1779, 348, 75 * sign));
    eye.scale.set(17 / 1820, 18 / 1820, 9 / 1820);
    group.add(eye);
  }
  return group;
}
