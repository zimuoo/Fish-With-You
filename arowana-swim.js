import { MathUtils, Vector3 } from "three";
import { front, rear } from "./dimensions.js";
import { pursuePellet } from "./feeding.js";
import { waterline } from "./surface.js";

const { sin, cos, atan2, hypot, abs } = Math;
const { clamp, damp } = MathUtils;

// Long cruising passes with room for the rear fins to follow a banked U-turn.
export function cruiseArowana(
  s,
  t,
  dt,
  fishes,
  surface,
  pellet,
  backLimit = 0.45,
) {
  const target = pellet?.isVector3 ? { p: pellet } : pellet;
  if (target && target.p.y > -1.06) {
    pursuePellet(s, target, dt, backLimit, surface);
    s.pass = cos(s.yaw) > 0 ? 1 : -1;
    return;
  }
  const { p, phase, model, base } = s;
  const length = model.scale.x;
  const nose = 0.42 * length;
  const fx = cos(s.yaw),
    fz = -sin(s.yaw);
  const a = t * 0.42 + phase;
  const stroke = (0.5 + 0.5 * sin(2.9 * a + 0.8 * sin(a))) ** 2;
  const midZ = (backLimit + front) * 0.5;
  const halfSpan = Math.max(0.55, (front - backLimit) * 0.36);
  s.pass ??= fx > 0 ? 1 : -1;
  s.lane ??= p.z > midZ ? 1 : -1;
  s.laneTarget ??= midZ + s.lane * halfSpan;
  if (p.x * s.pass > 2.57 + 0.19 * sin(a)) {
    s.pass *= -1;
    s.lane = p.z > midZ ? -1 : 1;
    s.laneTarget =
      backLimit < 0
        ? backLimit + 0.7 + Math.random() * (front - backLimit - 1.35)
        : midZ + s.lane * halfSpan;
  }
  let dx = s.pass;
  let dz =
    (backLimit < 0 ? s.laneTarget : midZ + s.lane * halfSpan) +
    0.12 * cos(a) -
    p.z;
  // A depth cycle takes several crossings. Each fish has its own tempo.
  const cycle = phase + t * (0.135 + 0.023 * cos(phase));
  const level = 0.52 + 1.47 * sin(cycle + 0.32 * sin(a)) + 0.12 * cos(a);
  let dy = (level - p.y) * 0.86;
  let traffic = 0;
  for (const other of fishes) {
    if (other === s) continue;
    const x = other.p.x - p.x,
      z = other.p.z - p.z;
    const along = x * fx + z * fz;
    const long = other.model.name === "Arowana";
    if (along < 0 || along > (long ? 2.85 : 1.65) * nose) continue;
    const y = p.y - other.p.y;
    const side = x * fz - z * fx;
    const near = Math.max(
      0,
      1 -
        hypot(side, y, 0.65 * (along - nose * (long ? 1.8 : 1))) /
          (long ? 1.13 : 0.76),
    );
    traffic += near;
    dz += near * side * fx;
    dx -= near * side * fz;
    if (long && abs(side) < 0.38)
      dy +=
        near * (y === 0 ? Math.sign(phase - other.phase) : Math.sign(y)) * 0.65;
    dy += near * y * 1.3;
  }
  // Steer at the snout, not the centre, to clear the glass before turning.
  const tip = p.z + fz * (nose + 0.23);
  dz += 1.6 * (clamp(tip, backLimit + 0.38, front - 0.34) - tip);
  const aheadX = p.x + fx * (nose + 0.55);
  dx += 2.5 * (clamp(aheadX, -4.25, 4.25) - aheadX);
  const delta = atan2(-dz, dx) - s.yaw;
  const err = atan2(sin(delta), cos(delta));
  s.turn = damp(s.turn, clamp(err * 2.4, -1.18, 1.18), 4.2, dt);
  s.yaw += s.turn * dt;
  const bank = abs(s.turn);
  const desired = base * (0.91 + 0.32 * stroke);
  s.speed = damp(
    s.speed,
    desired / (1 + 0.25 * bank + 0.26 * traffic),
    2.3,
    dt,
  );
  const tilt = 0.42;
  s.pitch = damp(s.pitch, clamp(dy, -tilt, tilt), 2.2, dt);
  const step = dt * s.speed;
  p.x += step * cos(s.yaw) * cos(s.pitch);
  p.z -= step * sin(s.yaw) * cos(s.pitch);
  p.y += step * sin(s.pitch);
  const lift = nose * sin(s.pitch);
  p.y = Math.min(p.y, waterline - Math.max(0.29, lift + 0.055));
  if (
    step > 0 &&
    p.y + lift > waterline - 0.16 &&
    surface &&
    model.parent?.visible
  )
    surface.disturb(p.x + nose * fx, p.z + nose * fz, 0.2, step * 0.18);

  const m = s.motion.value;
  m.x += dt * (3.4 + stroke + 0.85 * bank);
  m.y = damp(m.y, 0.12 + 0.105 * stroke + 0.055 * bank, 4, dt);
  m.z = damp(m.z, -0.75 * s.turn, 5.5, dt);
  m.w += dt * (4 + 0.25 * stroke);
  model.rotation.set(-0.12 * s.turn, s.yaw + 0.013 * sin(m.x), s.pitch, "YXZ");
}

// Local longitudinal position, half height and half width including the fins.
// The first and last samples cover the barbels and the tip of the caudal fin.
const sections = [
  [0.49, 0.046, 0.05],
  [0.39, 0.068, 0.064],
  [0.27, 0.107, 0.09],
  [0.15, 0.134, 0.13],
  [0.03, 0.154, 0.126],
  [-0.09, 0.144, 0.083],
  [-0.21, 0.176, 0.067],
  [-0.33, 0.117, 0.043],
  [-0.44, 0.11, 0.046],
  [-0.535, 0.096, 0.04],
];

function envelope(fish, backLimit, grotto) {
  const {
    model,
    motion: { value: m },
  } = fish;
  const size = model.scale.x;
  const parts = (fish.sections ??= sections.map(() => new Vector3()));
  const box = (fish.clearance ??= {});
  box.left = -Infinity;
  box.right = Infinity;
  box.back = -Infinity;
  box.front = Infinity;
  box.bottom = -Infinity;
  box.top = Infinity;
  for (let i = 0; i < sections.length; i++) {
    const [u, h, w] = sections[i];
    // Match the nine midpoint steps in spine.js, including bend during a turn.
    const step = Math.max(0, 0.18 - u) / 9;
    let x = Math.max(0.18, u),
      z = 0;
    if (step)
      for (let j = 0; j < 9; j++) {
        const d = (j + 0.5) * step;
        const angle =
          m.y *
            1.73 *
            sin(m.x - 8.6 * d) *
            MathUtils.smoothstep(d, 0.035, 0.71) +
          m.z * d * 1.55;
        x -= step * cos(angle);
        z += step * sin(angle);
      }
    const q = parts[i]
      .set(x, 0, z)
      .multiplyScalar(size)
      .applyQuaternion(model.quaternion);
    const width = size * (w + 0.035),
      height = size * (h + 0.022);
    box.left = Math.max(box.left, -4.93 + width - q.x);
    box.right = Math.min(box.right, 4.93 - width - q.x);
    // Keep clear of the bogwood (or temple gate in landscape mode).
    const bank = grotto
      ? MathUtils.clamp(-0.61 - 0.36 * (fish.p.x + q.x), backLimit, 0.94)
      : backLimit;
    box.back = Math.max(box.back, bank + width - q.z);
    box.front = Math.min(box.front, front - 0.025 - width - q.z);
    box.bottom = Math.max(box.bottom, -1.75 + height - q.y);
    // The barbels sit above the mouth but are much thinner than the head.
    const above = i === 0 ? 0.028 * size : i === 1 ? 0.052 * size : height;
    box.top = Math.min(box.top, waterline - above - q.y);
  }
}

function contain({ p, clearance: b }) {
  p.x = clamp(p.x, b.left, b.right);
  p.y = clamp(p.y, b.bottom, b.top);
  p.z = clamp(p.z, b.back, b.front);
}

const origin = new Vector3();
const small = [origin];
const correction = new Vector3();
function separate(a, b) {
  const both = b.model.name === "Arowana";
  const dx = a.p.x - b.p.x,
    dy = a.p.y - b.p.y,
    dz = a.p.z - b.p.z;
  if (abs(dy) > 1.9 || dx * dx + dz * dz > 9) return;
  const others = both ? b.sections : small;
  let best = 1,
    nx = 0,
    ny = 0,
    nz = 0;
  for (let i = 0; i < sections.length; i++) {
    const p = a.sections[i];
    for (let j = 0; j < others.length; j++) {
      const q = others[j];
      const x = dx + p.x - q.x,
        y = dy + p.y - q.y,
        z = dz + p.z - q.z;
      const r =
        (sections[i][2] + 0.016) * a.model.scale.x +
        (both ? sections[j][2] + 0.016 : 0.215) * b.model.scale.x;
      if (abs(x) > r || abs(z) > r) continue;
      const h =
        sections[i][1] * a.model.scale.x +
        (both ? sections[j][1] : 0.224) * b.model.scale.x;
      const d = (x * x + z * z) / (r * r) + (y * y) / (h * h);
      if (d < best) {
        best = d;
        nx = x;
        ny = y;
        nz = z;
      }
    }
  }
  if (best >= 1) return;
  if (best < 1e-9) {
    ny = 0.38;
    best = 0.25;
  }
  const amount = 1 / Math.sqrt(best) - 1;
  // A committed long fish owns the narrow channel. Yield in open water
  // instead of pushing the spine into a gatepost or through a lintel.
  const share = a.passage ? 0 : b.passage ? 1 : both ? 0.5 : 0.14;
  a.p.addScaledVector(correction.set(nx, ny, nz), amount * share);
  b.p.addScaledVector(correction, -amount * (1 - share));
  contain(a);
  if (both) contain(b);
  else {
    b.p.x = clamp(b.p.x, -4.2, 4.2);
    b.p.z = clamp(b.p.z, b.back ?? 0.42, front - 0.31);
    b.p.y = clamp(b.p.y, -1.52, waterline - 0.19);
  }
}

export function resolveArowanas(fishes, backLimit = 0.45, grotto = false) {
  if (!fishes.some((s) => s.model.name === "Arowana")) return;
  for (const a of fishes)
    if (a.model.name === "Arowana") {
      // During the approach the tail is still sweeping alongside the
      // gate. Release the back stop only after the whole fish is aligned.
      const through = a.passage && a.passage.stage !== "approach";
      envelope(a, through ? rear + 0.9 : backLimit, grotto && !through);
      contain(a);
    }
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < fishes.length; i++) {
      const a = fishes[i];
      if (a.model.name !== "Arowana") continue;
      for (let j = 0; j < fishes.length; j++) {
        const b = fishes[j];
        if (j <= i && b.model.name === "Arowana") continue;
        separate(a, b);
      }
    }
}
