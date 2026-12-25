import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const seatHeight = 0.245;
const { PI, sin, cos } = Math;
const turn = 2 * PI;
const color = (hex) => new T.Color(hex);

// Local zero rests on the substrate. Keep the seed head level for the seated rig.
export function lotus() {
  const base = new T.Group();
  base.name = "Lotus throne";
  let seed = 217;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const vary = () => rand() - 0.5;
  const petals = [],
    heart = [];
  const surface = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.68,
  });
  function add(shapes, material) {
    const mesh = new T.Mesh(mergeGeometries(shapes), material);
    mesh.castShadow = mesh.receiveShadow = true;
    base.add(mesh);
  }
  function tint(g, fn) {
    const values = [];
    for (let i = 0; i < g.attributes.position.count; i++)
      values.push(...fn(i).toArray());
    g.setAttribute("color", new T.Float32BufferAttribute(values, 3));
    return g;
  }
  // The outer calyx cups the flower from below. Successive whorls open at
  // different angles, with lower petals at the front to clear the folded legs.
  const whorls = [
    [8, 0.384, 0.022, 0.046, 0.124],
    [9, 0.487, 0.061, 0.145, 0.147],
    [10, 0.432, 0.085, 0.218, 0.135],
    [9, 0.357, 0.12, 0.284, 0.112],
    [8, 0.288, 0.158, 0.302, 0.096],
  ];
  for (const [layer, [count, radius, start, peak, width]] of whorls.entries()) {
    for (let j = 0; j < count; j++) {
      const a = (turn * j) / count + layer * 2.4 + 0.135 * vary();
      const openness = 1 - cos(a);
      const height =
        peak + 0.049 * vary() + (layer >= 2 ? 0.049 * openness : 0);
      const reach = radius + 0.042 * vary();
      const half = width * (1 + 0.22 * vary());
      const twist = 0.51 * vary();
      const phase = rand() * turn;
      const blush = color(0xe34883).lerp(color(0xb90e51), rand() * 0.66);
      const rows = 32,
        cols = 22;
      const geo = new T.PlaneGeometry(1, 1, cols, rows);
      const veins = [];
      tint(geo, (i) => {
        const u = Math.floor(i / (cols + 1)) / rows,
          v = (2 * (i % (cols + 1))) / cols - 1;
        const shape = sin(PI * u) ** 0.69;
        const edge = v * v;
        const w =
          v * half * shape * (0.85 + 0.32 * u + 0.045 * sin(u * 7 + phase + v));
        const rib =
          sin(v * 19 + 2 * u + phase) + 0.53 * cos(39 * v + phase - u);
        const r =
          0.081 + (reach - 0.081) * u + 0.035 * shape - 0.033 * edge * shape;
        const y =
          start +
          (height - start) * (0.42 * u + 0.58 * u * u) +
          shape *
            (0.059 * edge -
              0.032 +
              0.005 * edge * sin(14 * u + phase + v) +
              0.0022 * rib) +
          w * twist * (0.28 + u) +
          0.016 * sin(u * PI * 2 + phase) * u;
        const yaw = a + 0.072 * sin(phase) * u;
        geo.attributes.position.setXYZ(
          i,
          r * sin(yaw) + w * cos(yaw),
          layer === 0 ? 0.016 + 0.024 * u * u + 0.009 * edge * shape : y,
          r * cos(yaw) - w * sin(yaw),
        );
        veins.push(u, v, phase);
        const c =
          layer === 0
            ? color(0x28482b).lerp(color(0x87a842), u)
            : color(0xffeab5)
                .lerp(color(0xffeef1), T.MathUtils.smoothstep(u, 0.14, 0.58))
                .lerp(
                  blush,
                  Math.min(
                    1,
                    0.05 + u ** 3.1 * 0.86 + 0.12 * edge + 0.054 * sin(phase),
                  ),
                );
        return c.multiplyScalar(
          (0.46 + 0.54 * T.MathUtils.smoothstep(u, 0, 0.73)) *
            (0.96 + 0.044 * rib),
        );
      });
      geo.setAttribute("petal", new T.Float32BufferAttribute(veins, 3));
      geo.computeVertexNormals();
      petals.push(geo);
    }
  }
  const silk = surface.clone();
  silk.onBeforeCompile = (s) => {
    s.vertexShader =
      "attribute vec3 petal; varying vec3 petalUV;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npetalUV=petal;",
      );
    s.fragmentShader =
      "varying vec3 petalUV;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
  #include <color_fragment>
  float u=petalUV.x;
  float v=petalUV.y;
  float a=petalUV.z;
  float line=v*(1.-.09*u)+.026*sin(u*5.+v*7.+a);
  float threads=pow(.5+.5*cos(96.*line+1.5*sin(41.*line+a)),7.);
  float visible=1.-smoothstep(.01,.055,fwidth(line));
  diffuseColor.rgb*=1.-visible*threads*vec3(.075,.22,.15)*u;
  `,
        )
        .replace(
          "#include <lights_fragment_end>",
          `
  #include <lights_fragment_end>
  // Thin petals scatter the overhead light through their shaded undersides.
  // Scale with the actual lamp so moonlight retains its cooler tint.
  #if NUM_DIR_LIGHTS > 0
    float underside=1.-smoothstep(-.7,.58,dot(normal,directionalLights[0].direction));
    float exposed=.26+.74*smoothstep(.10,.89,u);
    vec3 bounce=directionalLights[0].color*vec3(1.,.86,.96);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*exposed*
      (.16*irradiance+bounce*(.056+.205*underside));
  #endif
  `,
        );
  };
  add(petals, silk);
  function lathe(profile, shades) {
    const g = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      96,
    );
    heart.push(tint(g, (i) => color(shades[i % profile.length])));
  }
  lathe(
    [
      [0, 0],
      [0.153, 0],
      [0.175, 0.023],
      [0.161, 0.058],
      [0.115, 0.11],
      [0.105, 0.18],
      [0.169, 0.211],
      [0.19, 0.233],
      [0.18, 0.237],
    ],
    [
      0x23331c, 0x304827, 0x516629, 0x334924, 0x54652b, 0xab8221, 0xc88f1b,
      0xc59c31, 0xc9a437,
    ],
  );
  // Small recessed seed eyes and a fringe of stamens.
  function oval(x, y, z, w, h, d, c, angle = 0) {
    const g = new T.SphereGeometry(1, 9, 6)
      .scale(w, h, d)
      .rotateY(angle)
      .translate(x, y, z);
    heart.push(tint(g, () => color(c)));
  }
  const seeds = [];
  for (let j = 0; j < 24; j++) {
    const a = j * 2.4 + 0.08 * vary(),
      r = 0.03 * Math.sqrt(j + 0.31);
    const x = r * sin(a),
      z = r * cos(a),
      size = 0.012 + 0.003 * vary();
    seeds.push({ x, z, size });
    oval(
      x,
      seatHeight - 0.007 - 0.008 * (r / 0.18) ** 2,
      z,
      size,
      0.005,
      size,
      0x817328,
    );
  }
  const disk = new T.RingGeometry(0, 0.18, 120, 48).rotateX(-PI / 2);
  const pos = disk.attributes.position;
  tint(disk, (i) => {
    const x = pos.getX(i),
      z = pos.getZ(i),
      r = Math.hypot(x, z) / 0.18;
    let dist = Infinity;
    for (const seed of seeds)
      dist = Math.min(
        dist,
        ((x - seed.x) ** 2 + (z - seed.z) ** 2) / seed.size ** 2,
      );
    const pocket = Math.exp(-0.71 * dist);
    const relief = sin(x * 86 + z * 4) * cos(z * 59 - x * 42);
    pos.setY(
      i,
      seatHeight - 0.008 * r ** 2 - 0.014 * pocket + 0.0016 * relief * (1 - r),
    );
    return color(0xae912e)
      .lerp(color(0xd7af3c), r)
      .multiplyScalar(0.89 + 0.09 * relief - 0.67 * pocket);
  });
  disk.computeVertexNormals();
  heart.push(disk);
  for (let i = 0; i < 108; i++) {
    const a = (turn * (i + 0.45 * vary())) / 108;
    const r = 0.201 + 0.027 * rand(),
      h = 0.239 + 0.027 * rand();
    const axis = new T.QuadraticBezierCurve3(
      new T.Vector3(0.134 * sin(a), 0.163, 0.134 * cos(a)),
      new T.Vector3(r * sin(a), 0.194, r * cos(a)),
      new T.Vector3(r * sin(a), h, r * cos(a)),
    );
    heart.push(
      tint(new T.TubeGeometry(axis, 6, 0.0023, 5), (i) =>
        color(0xd6891f).lerp(color(0xffe17d), i / 42),
      ),
    );
    oval(
      r * sin(a),
      h,
      r * cos(a),
      0.0041,
      0.009,
      0.0046,
      i % 3 ? 0xffbf27 : 0xffe379,
      a,
    );
  }
  add(heart, surface);
  return base;
}
