import { venation } from "./venation.js";
import * as T from "three";

const { sin, cos, PI } = Math;

// Keep a blade's cross section independent of the stalk's instance height.
// The third attribute is the blade's vertical offset from its own node.
export function shoot(kind) {
  const red = kind === "red",
    fine = kind === "stems";
  const points = [],
    colors = [],
    blade = [],
    tri = [];
  const nodes = red ? 8 : fine ? 14 : 13;
  const radius = red ? 0.0058 : 0.004;
  const axis = (t) => [
    0.047 * sin(5 * t) * sin(PI * t),
    0.058 * sin(PI * t) * cos(3 * t),
  ];
  function add(x, y, z, c, u = -1, v = 0, dy = 0) {
    points.push(x, y, z);
    colors.push(...c);
    blade.push(u, v, dy);
  }
  for (let i = 0; i <= nodes; i++) {
    const t = i / nodes,
      [x, z] = axis(t),
      start = points.length / 3;
    for (let j = 0; j < 4; j++) {
      const a = (j * PI) / 2;
      const radiusAtNode = radius * (1 - 0.84 * t ** 4);
      add(
        x + radiusAtNode * cos(a),
        t,
        z + radiusAtNode * sin(a),
        [0.34, 0.45, 0.24],
      );
      const k = start + j,
        b = start + ((j + 1) % 4);
      if (i) tri.push(k - 4, k, b, b, b - 4, k - 4);
    }
  }
  const rows = red ? 18 : fine ? 5 : 7,
    cols = red ? 8 : 2;
  for (let j = 0; j < nodes; j++)
    for (let side = 0; side < 2; side++) {
      const t = (j + 1) / nodes,
        index = 2 * j + side;
      const h =
        (red ? 0.035 : fine ? 0.026 : 0.25) +
        (red ? 0.955 : fine ? 0.946 : 0.71) * t;
      const p = h * nodes,
        k = Math.floor(p),
        blend = p - k;
      const [x, z] = axis(k / nodes).map((val, i) =>
        T.MathUtils.lerp(val, axis((k + 1) / nodes)[i], blend),
      );
      const a = j * 1.636 + side * PI + 0.24 * sin(5.3 * index);
      const len =
        (red ? 0.347 : fine ? 0.18 : 0.23) *
        (1.07 - 0.41 * t ** 4) *
        (0.95 + 0.16 * sin(index * 13.45));
      const width = len * (red ? 0.163 : fine ? 0.142 : 0.126);
      const roll = 0.88 * cos(2.8 * index),
        curl = sin(8.3 * index);
      for (let r = 0; r <= rows; r++) {
        const u = r / rows,
          margin = sin(PI * u) ** (red ? 0.94 : 0.95);
        const pitch = 0.14 + 0.67 * t ** 3 + 0.21 * curl;
        const yaw = a + 0.24 * u * sin(index * 4.1);
        const reach = len * (u * cos(pitch) - 0.016 * u ** 3);
        const rise =
          len *
          (u * sin(pitch) +
            (0.148 + 0.055 * curl) * sin(u * PI) -
            0.13 * u * u * (1 - t));
        for (let l = 0; l <= cols; l++) {
          const v = (2 * l) / cols - 1;
          const w =
            width *
            v *
            margin *
            (0.83 +
              0.33 * u +
              0.075 * sin(17 * u + index + v) +
              0.035 * sin(31 * u + a + v * 2));
          const twist = roll * (u - 0.16) + 0.1 * sin(10 * u + index);
          const dy =
            rise +
            w * (twist + 0.14 * v + 0.115 * sin(u * 18 + a + v * 0.8) * v * v) +
            0.002 * margin * Math.exp(-v * v * 23);
          const light =
            (0.29 + 0.57 * t + 0.19 * u + 0.09 * cos(index * 1.61)) *
            (1 - 0.12 * v * v);
          add(
            x + reach * cos(yaw) - w * sin(yaw),
            h,
            z + reach * sin(yaw) + w * cos(yaw),
            red
              ? [
                  light,
                  light * (0.6 + 0.65 * t ** 4 + 0.37 * curl),
                  light * (0.79 + 0.26 * curl),
                ]
              : [light * (0.59 + 0.5 * t), light, 0.72 * light],
            u,
            v,
            dy,
          );
          const i = points.length / 3 - 1;
          if (l && r)
            tri.push(i - cols - 2, i - cols - 1, i, i - cols - 2, i, i - 1);
        }
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("blade", new T.Float32BufferAttribute(blade, 3));
  g.setIndex(tri);
  // Normals use the typical physical height, not the compressed unit stem.
  const pos = g.attributes.position,
    height = red ? 1.05 : 3.6;
  for (let i = 0; i < pos.count; i++)
    pos.setY(i, pos.getY(i) + blade[i * 3 + 2] / height);
  g.computeVertexNormals();
  pos.array.set(points);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 0.24;
  return g;
}

export function bendBlade(shader, time) {
  shader.uniforms.leafClock = time;
  shader.vertexShader =
    "attribute vec3 blade; uniform float leafClock;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
 #include <begin_vertex>
 vec3 node=instanceMatrix[3].xyz;
 float phase=dot(node.xz,vec2(3.79,4.17))+position.y*13.;
 float tip=max(0.,blade.x);
 float lift=.032*sin(phase)+.009*sin(leafClock*1.24+phase+tip*1.7);
 transformed.y+=(blade.z+tip*tip*lift)/max(.01,length(instanceMatrix[1].xyz));
 `,
    );
}

// Sample a different side and network for each node. Stem triangles use negative U.
export function leafSurface(shader, coordinates, light) {
  shader.uniforms.veinMap = { value: venation() };
  shader.vertexShader =
    "varying vec3 lamina;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
    #include <begin_vertex>
    float seedLeaf=0.;
    #ifdef USE_INSTANCING
      seedLeaf=dot(instanceMatrix[3].xz,vec2(3.7,9.1));
    #endif
    ${coordinates === "blade.xy" ? "seedLeaf+=position.y*31.7;" : ""}
    lamina=vec3(${coordinates},fract(seedLeaf));
    `,
    );
  shader.fragmentShader =
    "varying vec3 lamina; uniform sampler2D veinMap;\n" +
    shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    float along=clamp(lamina.x,0.,1.);
    float span=abs(lamina.y);
    float redLeaf=smoothstep(.0,.23,diffuseColor.r-diffuseColor.g);
    float tissue=step(0.,lamina.x);
    float tile=floor(lamina.z*4.);
    float flipSide=step(.5,fract(lamina.z*4.))*2.-1.;
    vec2 atlas=vec2(.012+along*.976,(tile+.5+.45*lamina.y*flipSide)*.25);
    vec3 organic=texture2D(veinMap,atlas).rgb;
    float vein=tissue*organic.r*(1.65-.65*organic.r);
    float grain=organic.g-.5;
    float edge=smoothstep(.67,1.,span);
    float bladeRim=smoothstep(.91,1.,span)*(1.-smoothstep(.04,.32,fwidth(span)));
    float young=lamina.z-.5;
    float thin=clamp(.34+.31*along+.32*edge-.52*vein-.73*grain+.22*young,.12,1.);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.94+grain*1.32+.14*young,.98+grain*1.76+.32*young,.99+grain+.15*young),tissue);
    diffuseColor.rgb+=vein*mix(vec3(.10,.113,.023),vec3(.25,.102,.047),redLeaf);
    `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
    #include <normal_fragment_maps>
    vec3 dpX=dFdx(vViewPosition),dpY=dFdy(vViewPosition);
    float relief=.00052*vein+.00078*grain+.00011*organic.b;
    vec3 tx=cross(dpY,normal),ty=cross(normal,dpX);
    float det=dot(dpX,tx);
    vec3 offset=(tx*dFdx(relief)+ty*dFdy(relief))*sign(det)/max(abs(det),1.e-9);
    normal=normalize(normal+clamp(offset,vec3(-.16),vec3(.16))*tissue);
    `,
      )
      .replace(
        "#include <lights_fragment_begin>",
        T.ShaderChunk.lights_fragment_begin,
      );
  // Use the key light after Three applies its shadow map. Opaque depth keeps
  // overlapping leaves sorted; only light scattered through the blade is added.
  const start = shader.fragmentShader.indexOf("getDirectionalLightInfo(");
  const end = shader.fragmentShader.indexOf("RE_Direct(", start);
  if (start < 0 || end < 0) return;
  shader.fragmentShader =
    shader.fragmentShader.slice(0, end) +
    `
    #if UNROLLED_LOOP_INDEX == 0
    {
      float cosine=dot(normal,directLight.direction);
      float wrap=max(0.,.27-.73*cosine);
      float forward=pow(max(0.,-dot(geometryViewDir,directLight.direction)),3.);
      vec3 tint=mix(vec3(.79,1.,.56),vec3(1.,.61,.36),redLeaf);
      vec3 scatter=diffuseColor.rgb*tint+redLeaf*vec3(.19,.018,.002);
      float gloss=pow(max(0.,dot(normal,normalize(geometryViewDir+directLight.direction))),24.);
      reflectedLight.directDiffuse+=directLight.color*tissue*(.017*gloss*max(0.,cosine)+.018*bladeRim*thin*tint);
      reflectedLight.directDiffuse+=directLight.color*scatter*tissue*thin*(.079+.43*wrap+.19*forward);
      reflectedLight.indirectDiffuse+=${light}*diffuseColor.rgb*(.052+.135*thin);
    }
    #endif
    ` +
    shader.fragmentShader.slice(end);
}
