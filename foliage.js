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
  const radius = red ? 0.008 : 0.004;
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
      add(x + radius * cos(a), t, z + radius * sin(a), [0.34, 0.45, 0.24]);
      const k = start + j,
        b = start + ((j + 1) % 4);
      if (i) tri.push(k - 4, k, b, b, b - 4, k - 4);
    }
  }
  const rows = red ? 13 : fine ? 5 : 7,
    cols = red ? 6 : 2;
  for (let j = 0; j < nodes; j++)
    for (let side = 0; side < 2; side++) {
      const t = (j + 1) / nodes,
        index = 2 * j + side;
      const h =
        (red ? 0.035 : fine ? 0.026 : 0.25) +
        (red ? 0.88 : fine ? 0.946 : 0.71) * t;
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
      const width = len * (red ? 0.192 : fine ? 0.142 : 0.126);
      const roll = 0.58 * cos(2.8 * index),
        curl = sin(8.3 * index);
      for (let r = 0; r <= rows; r++) {
        const u = r / rows,
          margin = sin(PI * u) ** (red ? 0.81 : 0.95);
        const pitch = 0.18 + 0.59 * t ** 3 + 0.19 * curl;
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
            (0.83 + 0.33 * u + 0.049 * sin(17 * u + index + v));
          const twist = roll * (u - 0.16) + 0.1 * sin(10 * u + index);
          const dy =
            rise +
            w * (twist + 0.23 * v + 0.063 * sin(u * 21 + a)) +
            0.003 * margin * (1 - Math.abs(v));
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
                  light * (0.53 + 1.04 * t ** 4 + 0.37 * curl),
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

// Derivative filtering keeps the secondary veins from flickering in full-tank views.
export function leafSurface(shader, coordinates, light) {
  shader.vertexShader =
    "varying vec2 lamina;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
 #include <begin_vertex>
 lamina=${coordinates};
 `,
    );
  shader.fragmentShader =
    "varying vec2 lamina;\n" +
    shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 float along=lamina.x;
 float span=abs(lamina.y);
 float detail=1.-smoothstep(.03,.21,fwidth(along)+.22*fwidth(span));
 float midrib=1.-smoothstep(.009,.035+fwidth(span),span);
 float ribT=along*8.3-span*(.57+.72*along)+.08*sin(23.*along)+.13*lamina.y;
 float rib=1.-smoothstep(.013,.064+fwidth(ribT),abs(fract(ribT+.5)-.5));
 float pores=sin(171.*along+13.*lamina.y)*sin(91.*lamina.y+37.*along)*(1.-smoothstep(.005,.04,fwidth(along)));
 float chlorophyll=.89+.095*sin(13.*along+3.*lamina.y)*cos(span*8.)+.067*pores;
 float tissue=step(0.,along)*detail;
 float vein=(midrib*(.65-.48*along)+rib*.17*(1.-span))*tissue;
 diffuseColor.rgb*=mix(1.,chlorophyll+.12*span*span,tissue);
 diffuseColor.rgb+=vec3(.83,.68,.25)*vein*(.12+.48*max(diffuseColor.r,diffuseColor.g));
 `,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `
 #include <emissivemap_fragment>
 float backlit=max(0.,-dot(normal,normalize((viewMatrix*vec4(-.15,1.,.22,0.)).xyz)));
 float rimLight=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 totalEmissiveRadiance+=${light}*diffuseColor.rgb*(.09+.39*backlit+.16*rimLight)*(1.-.48*vein);
 `,
      );
}
