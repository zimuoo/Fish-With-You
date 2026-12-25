import { MathUtils } from "three";
import { front } from "./dimensions.js";
import { waterline } from "./surface.js";

const { sin, cos, atan2, hypot, abs } = Math;
const { clamp, damp } = MathUtils;

// Long surface passes with room for the rear fins to follow a banked U-turn.
export function cruiseArowana(s, t, dt, fishes, surface, pellet) {
  const { p, phase, model, base } = s;
  const length = model.scale.x;
  const nose = 0.42 * length;
  const fx = cos(s.yaw),
    fz = -sin(s.yaw);
  const a = t * 0.42 + phase;
  const stroke = (0.5 + 0.5 * sin(2.9 * a + 0.8 * sin(a))) ** 2;
  s.pass ??= fx > 0 ? 1 : -1;
  s.lane ??= p.z > 1.2 ? 1 : -1;
  if (p.x * s.pass > 2.57 + 0.19 * sin(a)) {
    s.pass *= -1;
    s.lane = p.z > 1.1 ? -1 : 1;
  }
  let dx = s.pass;
  let dz = 1.14 + s.lane * 0.85 + 0.18 * cos(a) - p.z;
  let dy = (1.63 + 0.21 * sin(a) + 0.08 * sin(a * 2.31) - p.y) * 0.74;
  // Ignore pellets already behind the jaw rather than spinning in place.
  const feeding =
    pellet &&
    pellet.y > 0.55 &&
    (pellet.x - p.x) * fx + (pellet.z - p.z) * fz > nose * 0.69;
  if (feeding) {
    dx = pellet.x - p.x;
    dz = pellet.z - p.z;
    dy = atan2(pellet.y - p.y, hypot(dx, dz));
    s.pass = fx > 0 ? 1 : -1;
  }
  let traffic = 0;
  for (const other of fishes) {
    if (other === s) continue;
    const x = other.p.x - p.x,
      z = other.p.z - p.z;
    const along = x * fx + z * fz;
    if (along < 0 || along > 1.65 * nose) continue;
    const y = p.y - other.p.y;
    const side = x * fz - z * fx;
    const near = Math.max(0, 1 - hypot(side, y, 0.65 * (along - nose)) / 0.76);
    traffic += near;
    if (!feeding) {
      dz += near * side * fx;
      dy += near * y * 1.3;
    }
  }
  // Steer at the snout, not the centre, to clear the glass before turning.
  const tip = p.z + fz * (nose + 0.23);
  dz += 1.6 * (clamp(tip, -1.15, front - 0.32) - tip);
  const delta = atan2(-dz, dx) - s.yaw;
  const err = atan2(sin(delta), cos(delta));
  s.turn = damp(s.turn, clamp(err * 2.4, -1.18, 1.18), 4.2, dt);
  s.yaw += s.turn * dt;
  const bank = abs(s.turn);
  const desired = base * (feeding ? 1.43 : 0.91 + 0.32 * stroke);
  s.speed = damp(
    s.speed,
    desired / (1 + 0.25 * bank + 0.26 * traffic),
    2.3,
    dt,
  );
  const tilt = feeding ? 0.52 : 0.24;
  s.pitch = damp(s.pitch, clamp(dy, -tilt, tilt), feeding ? 5 : 2.2, dt);
  const step = dt * s.speed;
  p.x += step * cos(s.yaw) * cos(s.pitch);
  p.z -= step * sin(s.yaw) * cos(s.pitch);
  p.y += step * sin(s.pitch);
  const lift = nose * sin(s.pitch);
  p.y = Math.min(p.y, waterline - Math.max(0.29, lift + 0.055));
  if (p.y + lift > waterline - 0.16 && surface && model.parent?.visible)
    surface.disturb(p.x + nose * fx, p.z + nose * fz, 0.2, step * 0.18);

  const m = s.motion.value;
  m.x += dt * (3.4 + stroke + 0.85 * bank + (feeding ? 1 : 0));
  m.y = damp(m.y, 0.12 + 0.105 * stroke + 0.055 * bank, 4, dt);
  m.z = damp(m.z, -0.75 * s.turn, 5.5, dt);
  m.w += dt * (4 + 0.25 * stroke);
  model.rotation.set(-0.12 * s.turn, s.yaw + 0.013 * sin(m.x), s.pitch, "YXZ");
}
