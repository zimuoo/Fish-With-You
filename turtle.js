import * as T from "three";
import { waterline } from "./surface.js";
import { floor } from "./substrate.js";

const { sin, cos, PI } = Math;
const { lerp, smoothstep } = T.MathUtils;
let map;
const shapes = new Map();

// Coordinates are in thousandths of a model unit. Each longitudinal section
// stores its own texture bounds so the photographed scutes wrap onto the dome.
function surface(name, rows, sample) {
  if (shapes.has(name)) return shapes.get(name);
  const g = new T.BufferGeometry(),
    pos = [],
    uv = [],
    idx = [];
  const steps = 64;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j <= steps; j++) {
      const a = (2 * PI * j) / steps;
      const [x, y, z, u, v] = sample(i, cos(a), sin(a));
      pos.push(x / 1000, y / 1000, z / 1000);
      uv.push(u / 1040, 1 - v / 604);
      const k = i * (steps + 1) + j,
        l = k - steps - 1;
      if (i && j) idx.push(l - 1, l, k, k, k - 1, l - 1);
    }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < rows; i++) {
    const k = i * (steps + 1);
    const v = new T.Vector3()
      .fromBufferAttribute(n, k)
      .add(new T.Vector3().fromBufferAttribute(n, k + steps))
      .normalize();
    n.setXYZ(k, v.x, v.y, v.z);
    n.setXYZ(k + steps, v.x, v.y, v.z);
  }
  shapes.set(name, g);
  return g;
}
const shell = [
  [154, 310, 314, 1, 1],
  [176, 286, 321, 24, 86],
  [215, 244, 332, 58, 145],
  [260, 191, 339, 106, 190],
  [314, 142, 342, 151, 218],
  [370, 107, 339, 189, 234],
  [430, 85, 332, 210, 242],
  [497, 70, 315, 218, 243],
  [552, 81, 295, 202, 235],
  [605, 99, 273, 176, 217],
  [652, 128, 250, 141, 190],
  [691, 163, 233, 102, 154],
  [723, 188, 216, 63, 112],
  [746, 204, 211, 30, 70],
  [754, 209, 210, 1, 1],
];
function carapace() {
  return surface("dome", shell.length, (i, c, s) => {
    const [x, top, edge, h, w] = shell[i];
    const rise = Math.max(0, c);
    const lip = Math.exp(-100 * c * c);
    const y =
      c >= 0 ? h * rise ** 1.19 : -Math.min(106, h * 0.64) * (-c) ** 0.72;
    const u = c >= 0 ? x : lerp(x, 303 + 0.35 * (x - 154), Math.min(1, -c * 6));
    const v =
      c >= 0
        ? lerp(edge - 3, top + 2, rise ** 1.2)
        : lerp(edge - 3, 353 + (u - 303) * 0.08, Math.min(1, -c * 6)) + 35 * -c;
    return [x - 472, y + 10 * sin(i * 0.21), w * s * (1 + 0.065 * lip), u, v];
  });
}
const profile = [
  [0, -10, 43, 53, 553, 343, 78],
  [69, -4, 62, 69, 572, 309, 59],
  [139, 6, 75, 78, 674, 289, 47],
  [196, 16, 69, 75, 707, 288, 46],
  [235, 26, 65, 71, 739, 281, 53],
  [269, 33, 67, 74, 775, 268, 61],
  [312, 42, 72, 82, 809, 255, 59],
  [349, 49, 69, 81, 846, 248, 54],
  [382, 55, 62, 72, 880, 245, 47],
  [410, 58, 52, 55, 909, 245, 40],
  [427, 61, 40, 39, 926, 244, 26],
  [433, 62, 25, 26, 929, 245, 18],
  [437, 64, 1, 1, 930, 246, 1],
];
const limbRows = [
  [0, 48, 606, 331, 31],
  [31, 55, 615, 350, 38],
  [65, 52, 609, 376, 36],
  [94, 46, 588, 406, 40],
  [126, 39, 563, 435, 32],
  [155, 31, 552, 466, 27],
  [173, 29, 554, 486, 23],
  [184, 27, 561, 496, 22],
  [195, 1, 569, 501, 1],
];
export function turtle(texture) {
  if (!texture) {
    map ??= new T.TextureLoader().load(
      import.meta.env.BASE_URL + "fish/Turtle.png",
    );
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    texture = map;
  }
  const root = new T.Group();
  root.name = "Turtle";
  const armor = new T.MeshStandardMaterial({
    map: texture,
    bumpMap: texture,
    bumpScale: 0.0026,
    roughness: 0.46,
  });
  const skin = new T.MeshStandardMaterial({
    map: texture,
    roughness: 0.56,
    bumpMap: texture,
    bumpScale: 0.0015,
  });
  for (const m of [skin, armor]) {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        #if NUM_DIR_LIGHTS > 0
         outgoingLight += diffuseColor.rgb * directionalLights[0].color * .104;
        #endif
        #include <opaque_fragment>`,
      );
    };
  }
  const eye = new T.MeshPhysicalMaterial({
    color: 0x171209,
    roughness: 0.19,
    clearcoat: 1,
  });
  const horn = new T.MeshStandardMaterial({ color: 0x856640, roughness: 0.44 });
  function mesh(parent, g, m, x = 0, y = 0, z = 0) {
    const piece = new T.Mesh(g, m);
    piece.position.set(x, y, z);
    piece.castShadow = piece.receiveShadow = true;
    parent.add(piece);
    return piece;
  }
  function joint(parent, x, y, z) {
    const o = new T.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  mesh(root, carapace(), armor);
  const head = joint(root, 0.065, -0.015, 0);
  mesh(
    head,
    surface("head", profile.length, (i, c, s) => {
      const [x, y, h, w, u, v, r] = profile[i];
      return [x, y + h * c, w * s, u, v - r * c];
    }),
    skin,
  );
  const tail = mesh(root, cone(), horn, -0.344, -0.035, 0);
  tail.scale.set(0.022, 0.134, 0.022);
  tail.rotation.z = 1.85;
  const legs = [];
  for (const side of [-1, 1]) {
    const pupil = mesh(head, sphere(), eye, 0.368, 0.083, side * 0.064);
    pupil.scale.set(0.019, 0.018, 0.012);
    const nose = mesh(head, sphere(), eye, 0.428, 0.081, side * 0.024);
    nose.scale.set(0.004, 0.005, 0.005);
    for (const fore of [true, false]) {
      const limb = joint(root, fore ? 0.153 : -0.19, -0.037, side * 0.126);
      const g = surface("leg" + side + fore, limbRows.length, (i, c, s) => {
        const [d, r, u, v, b] = limbRows[i];
        return [
          r * c - 16 * sin(d * 0.026),
          -d,
          side * d * 0.42 + r * s,
          u + b * c,
          v + 3 * s,
        ];
      });
      // Fold the distal rows around the elbow; keep the shoulder anchored.
      if (!g.morphAttributes.position) {
        const rest = g.attributes.position,
          folded = rest.clone(),
          point = new T.Vector3();
        for (let i = 0; i < rest.count; i++) {
          point.fromBufferAttribute(rest, i);
          bend(point, fore);
          folded.setXYZ(i, point.x, point.y, point.z);
        }
        g.morphAttributes.position = [folded];
        const bent = g.clone();
        bent.setAttribute("position", folded);
        bent.computeVertexNormals();
        g.morphAttributes.normal = [bent.attributes.normal];
        bent.dispose();
      }
      const leg = mesh(limb, g, skin);
      const foot = joint(limb, 0.012, -0.168, 0.072 * side);
      mesh(
        foot,
        surface("foot", 10, (i, c, s) => {
          const r = Math.sin((i * PI) / 9) ** 0.55;
          return [
            -26 + i * 8,
            -9 + r * c * 19,
            r * s * 35,
            553 + 4 * i,
            487 + 12 * c,
          ];
        }),
        skin,
      );
      for (let j = -2; j <= 2; j++) {
        const claw = mesh(
          foot,
          cone(),
          horn,
          0.044 - 0.003 * j * j,
          -0.019,
          j * 0.013,
        );
        claw.scale.set(0.008, 0.048 - 0.003 * j * j, 0.007);
        claw.rotation.set(0, -0.13 * j, -1.92, "YXZ");
      }
      if (!fore) limb.scale.setScalar(0.92);
      const rest = foot.position.clone();
      legs.push({
        limb,
        leg,
        foot,
        rest,
        folded: bend(rest.clone(), fore),
        side,
        fore,
      });
    }
  }
  root.userData.snout = new T.Vector3();
  root.userData.pose = (t, walk = 0, air = 0) => {
    // A short power stroke followed by a slower, folded recovery and glide.
    const beat = 2.84 * t + 0.42 * sin(1.36 * t) + 0.25 * sin(0.71 * t);
    const power =
      (0.54 + 0.46 * smoothstep(cos(0.88 * t), -0.84, 0.65)) * (1 - 0.65 * air);
    for (const { limb, leg, foot, rest, folded, side, fore } of legs) {
      const phase =
        beat +
        (side > 0 ? PI : 0) +
        (fore ? 0 : PI - 0.48) +
        side * 0.12 * sin(0.8 * t);
      const swing = phase + 0.26 * sin(phase);
      const stroke = cos(swing),
        recover = smoothstep(-sin(swing), -0.22, 0.87);
      const flex = lerp(
        0.08 + recover * (0.42 + 0.44 * power),
        recover * 0.3,
        walk,
      );
      leg.morphTargetInfluences[0] = flex;
      foot.position.lerpVectors(rest, folded, flex);
      const reach =
        (fore ? 0.18 : -0.54) + power * stroke * (fore ? 0.82 : 0.59);
      limb.rotation.set(
        -side * lerp(0.75 + 0.25 * sin(swing) - 0.23 * recover, 0.12, walk),
        side *
          lerp((fore ? -0.21 : 0.17) + 0.31 * sin(swing - 0.45), 0.04, walk),
        lerp(reach, stroke * 0.4, walk),
        "ZXY",
      );
      limb.position.y = -0.037 + walk * 0.035 * recover;
      foot.rotation.set(
        side * 0.27 * sin(swing - 0.66) * (1 - walk),
        side * 0.36 * recover * (1 - walk),
        lerp(
          (fore ? -0.77 : 0.77) * flex - 0.3 * sin(swing - 0.6),
          -0.24 * stroke,
          walk,
        ),
      );
    }
    head.rotation.y = 0.13 * sin(0.93 * t) * (1 - 0.8 * air);
    head.rotation.z = lerp(
      0.08 + 0.08 * sin(0.77 * t),
      0.51 + 0.018 * sin(5 * t),
      air,
    );
    head.scale.x = lerp(
      0.96 + 0.036 * sin(1.38 * t),
      1.09 + 0.009 * sin(t * 5),
      air,
    );
    tail.rotation.x = 0.12 * sin(beat);
    head.updateMatrix();
    root.userData.snout.set(0.428, 0.081, 0).applyMatrix4(head.matrix);
  };
  root.userData.pose(0);
  return root;
}
let ball, tip;
function sphere() {
  return (ball ??= new T.SphereGeometry(1, 22, 14));
}
function cone() {
  return (tip ??= new T.ConeGeometry(1, 1, 12));
}

function bend(p, fore) {
  const angle = (fore ? -0.86 : 0.86) * smoothstep(-p.y, 0.064, 0.135);
  const y = p.y + 0.084,
    x = p.x + 0.013;
  p.x = x * cos(angle) - y * sin(angle) - 0.013;
  p.y = x * sin(angle) + y * cos(angle) - 0.084;
  return p;
}

export function swimTurtle(o, t, index, surface) {
  const cycle = t * 0.145 + index * 1.93;
  const crest = cycle - 1.31 - 0.095 * sin(0.47 * cycle + index);
  const air = smoothstep(cos(crest), 0.894, 0.989);
  // Reduce forward travel during the breath without discontinuous path jumps.
  const a =
    t * 0.102 -
    0.28 * cos(cycle) +
    index * 2.4 -
    0.31 * sin(crest) -
    0.15 * sin(2 * crest) -
    0.09 * sin(3 * crest);
  const x = 3.47 * sin(a),
    z = 1.9 + 0.42 * cos(a);
  const h = smoothstep(sin(cycle), -0.78, 0.93);
  const walk = 1 - smoothstep(h, 0, 0.12);
  const bed = floor(x, z) + o.scale.x * 0.25;
  const slope = cos(cycle) * (1 - walk) * sin(PI * h);
  const localTime = t + index * 3.1;
  o.rotation.set(
    0.055 * sin(localTime * 2.84) * (1 - walk) * (1 - air),
    Math.atan2(0.42 * sin(a), 3.47 * cos(a)),
    lerp(0.55 * slope, 0.235, air),
    "YXZ",
  );
  o.userData.pose(localTime, walk, air);
  const data = o.userData;
  const nose = data.snout.multiply(o.scale).applyQuaternion(o.quaternion);
  const y = lerp(
    lerp(bed, 1.81, h),
    waterline + 0.068 + 0.007 * sin(localTime * 5) - nose.y,
    air,
  );
  o.position.set(x, y, z);
  nose.add(o.position);
  if (!surface) return;
  const dt = t - data.lastSample;
  if (dt === 0) return;
  const gap = nose.y - surface.heightAt(nose.x, nose.z);
  if (dt > 0 && dt <= 0.15 && o.parent?.visible) {
    const crossed = data.above
      ? gap < -0.012 && sin(crest) > 0
      : gap > 0.012 && sin(crest) < 0;
    if (crossed) data.above = !data.above;
    if (crossed)
      surface.disturb(nose.x, nose.z, 0.146, gap >= 0 ? 0.014 : -0.011);
    if (gap > -0.052 && gap < 0.12) {
      const travel = Math.hypot(nose.x - data.lastX, nose.z - data.lastZ);
      surface.disturb(nose.x, nose.z, 0.117, 0.022 * travel + 0.006 * dt);
    }
  }
  data.lastSample = t;
  if (!(dt > 0 && dt <= 0.15) || !o.parent?.visible) data.above = gap > 0;
  data.lastX = nose.x;
  data.lastZ = nose.z;
}
