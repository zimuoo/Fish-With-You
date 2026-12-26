import { tankDepth as depth, tankCenter } from "./dimensions.js";
import { pumpCurrent } from "./pump.js";
import * as T from "three";

// Three samples per scene unit. A single volume serves every blade and both
// render passes, so a full school doesn't add work to each grass vertex.
const density = 3,
  nx = 30,
  ny = 18,
  nz = Math.ceil(depth * density);
export function createWake() {
  const data = new Uint8Array(nx * ny * nz * 4).fill(128);
  const field = new T.Data3DTexture(data, nx, ny, nz);
  field.minFilter = field.magFilter = T.LinearFilter;
  field.needsUpdate = true;
  const force = new Float32Array(data.length),
    displacement = new Float32Array(data.length),
    velocity = new Float32Array(data.length);
  const previous = new WeakMap();
  function emit(fish, dt) {
    const { p, model, turn, motion } = fish;
    const old = previous.get(fish);
    if (!old) {
      previous.set(fish, p.clone());
      return;
    }
    const dx = p.x - old.x,
      dy = p.y - old.y,
      dz = p.z - old.z;
    old.copy(p);
    const length = Math.hypot(dx, dy, dz);
    if (length < 1e-6 || length > 0.2) return;
    const speed = Math.min(1.5, length / dt);
    const x = dx / length,
      z = dz / length,
      y = dy / length;
    const size = model.scale.x;
    const radius = (0.77 + 0.31 * size + 0.12 * speed) * density;
    const strength = speed * size * size * (0.56 + 0.076 * Math.abs(turn));
    // Deposit a pulse behind the tail, with a transverse component on each beat.
    const cx = (p.x - 0.32 * size * x) * density + (nx - 1) / 2;
    const cy = (p.y - 0.32 * size * y) * density + (ny - 1) / 2;
    const cz =
      ((p.z - tankCenter - 0.32 * size * z) * nz) / depth + (nz - 1) / 2;
    const sway = 0.27 * Math.sin(motion.value.x) + 0.14 * turn;
    const ix = Math.max(0, Math.ceil(cx - radius)),
      iy = Math.max(0, Math.ceil(cy - radius)),
      iz = Math.max(0, Math.ceil(cz - radius));
    for (let k = iz; k < nz && k <= cz + radius; k++)
      for (let j = iy; j < ny && j <= cy + radius; j++)
        for (let i = ix; i < nx && i <= cx + radius; i++) {
          const a = (i - cx) / radius,
            b = (j - cy) / radius,
            c = (k - cz) / radius;
          const w = 1 - a * a - b * b - c * c;
          if (w <= 0) continue;
          const mag = w * w * strength;
          const index = 4 * (i + nx * (j + ny * k));
          force[index] += mag * (x - z * sway + 0.53 * a);
          force[index + 1] += mag * (0.43 * y + 0.34 * b);
          force[index + 2] += mag * (z + x * sway + 0.53 * c);
        }
  }
  // Velocity profile for a rightward return below a left-going surface jet.
  // Precompute the stationary envelope; only the travelling eddies change.
  const circulation = new Float32Array(data.length);
  const water = new T.Vector3();
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const at = 4 * (i + nx * (j + ny * k));
        pumpCurrent(
          (i + 0.5) / density - 5,
          (j + 0.5) / density - 3,
          ((k + 0.5) * depth) / nz - depth / 2 + tankCenter,
          water,
        );
        water.toArray(circulation, at);
      }
  let level = 0,
    seconds = 0;
  function circulate(speed, t) {
    level = speed;
    seconds = t;
  }
  function update(fishes, dt) {
    if (dt <= 0) return;
    force.fill(0);
    if (level > 0.001) {
      for (let k = 0; k < nz; k++)
        for (let i = 0; i < nx; i++) {
          const phase = seconds * 2.75 + i * 0.51 + k * 0.26;
          const pulse =
            level *
            (0.96 +
              0.25 * Math.sin(phase) +
              0.09 * Math.sin(seconds * 4.22 + i * 0.74 - k * 0.49));
          const ripple = level * Math.sin(phase + 0.92);
          for (let j = 0; j < ny; j++) {
            const at = 4 * (i + nx * (j + ny * k));
            const dx = circulation[at];
            force[at] = dx * pulse;
            force[at + 1] = circulation[at + 1] * pulse + 0.18 * dx * ripple;
            force[at + 2] = circulation[at + 2] * pulse + 0.22 * dx * ripple;
          }
        }
    }
    for (const fish of fishes) emit(fish, dt);
    // Damped return after the fish has passed. Substep on slow frames.
    const steps = Math.ceil(dt * 90),
      h = dt / steps;
    for (let i = 0; i < data.length; i++) {
      if ((i & 3) === 3) continue;
      if (!force[i] && !velocity[i] && !displacement[i]) continue;
      const target = (0.42 * force[i]) / (1 + 1.28 * Math.abs(force[i]));
      let v = velocity[i],
        d = displacement[i];
      for (let j = 0; j < steps; j++) {
        v += h * (48 * (target - d) - 10.5 * v);
        d += h * v;
      }
      if (!target && Math.abs(d) + Math.abs(v) < 0.001) d = v = 0;
      velocity[i] = v;
      displacement[i] = d;
      data[i] = 128 + Math.round(125 * d);
    }
    field.needsUpdate = true;
  }
  function bend(shader, weight, tree = false) {
    shader.uniforms.wake = { value: field };
    shader.vertexShader =
      `
      uniform highp sampler3D wake;
      // Invert each TRS separately. A scaled parent followed by a rotated
      // branch need not have orthogonal world axes.
      vec3 stemOffset(mat3 axes, vec3 offset) {
        return (transpose(axes)*offset) /
          vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
      }
      ` +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
   ${
     tree
       ? `
     vec4 branchPoint=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       branchPoint=instanceMatrix*branchPoint;
     #endif
     vec3 bedPoint=(modelMatrix*branchPoint).xyz;
   `
       : ""
   }
   vec3 current=(texture(wake,(bedPoint-vec3(0.,0.,${tankCenter}))/vec3(10.,6.,${depth.toFixed(1)})+.5).xyz*255.-128.)/125.;
   vec3 shifted=${tree ? "stemOffset(mat3(modelMatrix),current)" : "current"};
   #ifdef USE_INSTANCING
     shifted=stemOffset(mat3(instanceMatrix),shifted);
   #endif
   transformed+=shifted*(${weight});
   #include <project_vertex>
  `,
      );
  }
  // Match the GPU's trilinear interpolation for leaves carrying animals.
  function sample(p, out) {
    const x = T.MathUtils.clamp(p.x * density + (nx - 1) / 2, 0, nx - 1.001);
    const y = T.MathUtils.clamp(p.y * density + (ny - 1) / 2, 0, ny - 1.001);
    const z = T.MathUtils.clamp(
      ((p.z - tankCenter) * nz) / depth + (nz - 1) / 2,
      0,
      nz - 1.001,
    );
    const i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(z);
    out.set(0, 0, 0);
    for (let a = 0; a <= 1; a++)
      for (let b = 0; b <= 1; b++)
        for (let c = 0; c <= 1; c++) {
          const weight =
            ((a ? x - i : 1 - x + i) *
              (b ? y - j : 1 - y + j) *
              (c ? z - k : 1 - z + k)) /
            125;
          const pos = 4 * (i + a + nx * (j + b + ny * (k + c)));
          out.x += weight * (data[pos] - 128);
          out.y += weight * (data[pos + 1] - 128);
          out.z += weight * (data[pos + 2] - 128);
        }
    return out;
  }
  return {
    update,
    bend,
    sample,
    circulate,
    get flow() {
      return level;
    },
  };
}
