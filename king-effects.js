import * as T from "three";
import { floor } from "./substrate.js";
const { sin, cos, PI } = Math;

// Pin the pleated mantle to the shoulders, letting the hem trail the turn.
export function mantle(root, torso) {
  const cols = 60,
    rows = 36;
  const mesh = new T.PlaneGeometry(1, 1, cols, rows);
  const pos = mesh.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const u = i % (cols + 1),
      v = Math.floor(i / (cols + 1));
    const border = Math.min(u, cols - u, rows - v);
    const c = new T.Color(
      border === 0 || border === 3
        ? 0xffbb37
        : border < 3
          ? 0x980916
          : 0xf10920,
    );
    colors.push(c.r, c.g, c.b);
  }
  mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const cape = new T.Mesh(
    mesh,
    new T.MeshPhysicalMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.68,
      sheen: 0.55,
      sheenColor: 0xff6359,
      emissive: 0x490004,
    }),
  );
  cape.castShadow = cape.receiveShadow = true;
  cape.frustumCulled = false;
  cape.name = "Crimson mantle";
  root.add(cape);
  const anchor = new T.Vector3();
  return (t, walk, rest, pose, crouch, turn) => {
    for (let i = 0; i <= cols; i++) {
      const u = (2 * i) / cols - 1;
      anchor
        .set(0.145 * u, 0.304 - 0.031 * u * u, -0.078 + 0.016 * u * u)
        .applyQuaternion(torso.quaternion);
      let y = anchor.y,
        z = anchor.z;
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        const wave = sin(4 * t - 7 * v + u * 2);
        const angle =
          0.32 +
          0.23 * walk +
          1.05 * pose +
          0.33 * crouch +
          rest * (0.48 + 0.88 * v) +
          0.18 * v * wave;
        const length = (0.68 - 0.075 * u * u) / rows;
        if (j) {
          y -= length * cos(angle);
          z -= length * sin(angle);
        }
        const fold = sin(16 * u + 0.8 * wave + v * 3) * (0.014 + v * 0.018);
        pos.setXYZ(
          j * (cols + 1) + i,
          anchor.x +
            v * (u * (0.135 + 0.12 * pose) + 0.045 * wave + 0.29 * turn * v),
          Math.max(-0.45 + 0.39 * rest + 0.125 * crouch, y + fold * sin(angle)),
          z - fold * cos(angle),
        );
      }
    }
    pos.needsUpdate = true;
    mesh.computeVertexNormals();
  };
}

// Only lift exposed pellets. Keep each pellet's original scale and colour.
export function soilKick(soil) {
  const active = [],
    matrix = new T.Matrix4(),
    spin = new T.Matrix4();
  function update(age) {
    if (!active.length) return;
    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      const u = T.MathUtils.clamp((age - p.delay) / p.duration, 0, 1);
      const d = 1 - (1 - u) ** 3;
      const x = p.x + d * p.dx,
        z = p.z + d * p.dz;
      const y = floor(x, z) + p.offset + p.h * 4 * u * (1 - u) ** 1.45;
      matrix
        .copy(p.base)
        .premultiply(spin.makeRotationAxis(p.axis, d * 3))
        .setPosition(x, y, z);
      soil.setMatrixAt(p.id, matrix);
      soil.instanceMatrix.addUpdateRange(p.id * 16, 16);
      if (u === 1) active.splice(i, 1);
    }
    soil.instanceMatrix.needsUpdate = true;
  }
  function kick(feet) {
    const a = soil.instanceMatrix.array;
    for (let id = 0; id < soil.count; id++) {
      const k = id * 16 + 12,
        x = a[k],
        y = a[k + 1],
        z = a[k + 2];
      for (const foot of feet) {
        const dx = x - foot.x,
          dz = z - foot.z,
          r = Math.hypot(dx, dz);
        if (r > 0.175 || y < floor(x, z) - 0.003) continue;
        const strength = (1 - r / 0.21) * (0.58 + 0.52 * Math.random());
        const angle = Math.atan2(dz, dx) + 0.42 * (Math.random() - 0.5);
        const dist = 0.23 * strength;
        soil.getMatrixAt(id, matrix);
        active.push({
          id,
          base: matrix.clone(),
          x,
          z,
          offset: y - floor(x, z),
          dx: dist * cos(angle),
          dz: dist * sin(angle),
          axis: new T.Vector3(sin(angle), 0, -cos(angle)),
          delay: r * 0.51,
          duration: 0.42 + 0.55 * strength,
          h: 0.24 * strength,
        });
        break;
      }
    }
  }
  return { kick, update };
}
