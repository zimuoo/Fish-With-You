import { MathUtils } from "three";

const { sin, cos, atan, atan2, hypot, PI } = Math;
const { clamp, damp, smoothstep } = MathUtils;
const halfPi = PI / 2;
const wrap = (a) => atan2(sin(a), cos(a));
const turningDepth = 2.78;
const approachZ = 1.61;

// World coordinates from the gate models. The central Laojun lintel is
// at +.348. Lingshan's arch is lower and has grilles in the two side bays.
// Start to pitch up over the bridge parapets as the head leaves the gateway.
function elevation(d, land) {
  // Rise in the first court to clear Tianwang Hall before turning.
  if (land === "lingyin") return -0.706 + 0.963 * Math.max(0, d - 0.98);
  return land === "laojunshan"
    ? -0.32 + 0.3 * Math.max(0, d - 0.88) + 0.26 * Math.max(0, d - 1.76)
    : -0.78 + 0.21 * Math.max(0, d - 0.7) + 0.4 * Math.max(0, d - 1.12);
}

function tilt(d, land) {
  // Fit to the whole spine, so the head leads the change of gradient.
  return atan((elevation(d + 0.78, land) - elevation(d - 0.78, land)) / 1.56);
}

function pose(s, dt, heading, incline, speed) {
  const before = s.yaw;
  s.yaw += clamp(wrap(heading - s.yaw) * 5, -1.32, 1.32) * dt;
  s.turn = dt ? (s.yaw - before) / dt : 0;
  s.pitch = damp(s.pitch, incline, 7, dt);
  s.speed = damp(s.speed, speed, 4, dt);
  const m = s.motion.value;
  m.x += dt * (3.5 + 1.7 * speed);
  m.y = damp(m.y, 0.085 + 0.055 * speed, 5, dt);
  m.z = damp(m.z, -0.57 * s.turn, 6, dt);
  m.w += dt * 4.2;
  s.model.rotation.set(
    -0.08 * s.turn,
    s.yaw + 0.006 * sin(m.x),
    s.pitch,
    "YXZ",
  );
}

// A long fish cannot use the small-fish centre clamp. Line up the whole
// fish on the open side, cruise through and turn only in the wider basin.
export function crossGate(s, t, dt, fishes, land, feeding, rand) {
  if (!land) {
    s.passage = null;
    return false;
  }
  const { p, base } = s;
  if (!s.passage) {
    if (p.z < 0.35) {
      // A change from an open planted tank can leave a fish in the valley.
      s.passage = { stage: "return" };
    } else {
      // Let the longest-waiting dragon go first, even with several in the tank.
      if (
        feeding ||
        t < s.depart ||
        fishes.some(
          (f) =>
            f.passage || (f.model.name === "Arowana" && f.depart < s.depart),
        )
      )
        return false;
      s.passage = { stage: "approach" };
    }
  }
  const route = s.passage;
  if (!dt) return true;
  const speed = base * (feeding ? 1.64 : 1.25);
  if (route.stage === "approach" && feeding) {
    s.passage = null;
    s.depart = t + 6;
    return false;
  }
  if (route.stage === "approach" || route.stage === "return") {
    const goingIn = route.stage === "approach";
    const goalZ = goingIn ? approachZ : -turningDepth;
    const gap = hypot(p.x, goalZ - p.z);
    const heading =
      gap > 0.14 ? atan2(p.z - goalZ, -p.x) : goingIn ? halfPi : -halfPi;
    const y = elevation(-goalZ, land);
    const incline =
      gap > 0.14
        ? clamp((y - p.y) * 0.52, -0.36, 0.36)
        : goingIn
          ? 0
          : -tilt(turningDepth, land);
    pose(s, dt, heading, incline, Math.min(speed, gap * 2));
    const step = Math.min(
      gap,
      dt *
        speed *
        (gap > 0.14 ? 0.18 + 0.82 * Math.max(0, cos(heading - s.yaw)) : 1),
    );
    if (gap > 0) {
      p.x -= (step * p.x) / gap;
      p.z += (step * (goalZ - p.z)) / gap;
    }
    p.y += clamp(y - p.y, -0.5 * dt, 0.5 * dt);
    if (
      gap < 0.035 &&
      Math.abs(y - p.y) < 0.03 &&
      Math.abs(wrap(heading - s.yaw)) < 0.035 &&
      Math.abs(incline - s.pitch) < 0.05 &&
      Math.abs(s.motion.value.z) < 0.1
    ) {
      route.stage = goingIn ? "in" : "out";
    }
    return true;
  }
  if (route.stage === "turn") {
    // Slow S-turn behind the parapets. The tail clears the rear eave even
    // on a 2.25-unit fish. Keep the left flank away from the Lingshan peak.
    const u = (route.u = Math.min(1, route.u + dt * (feeding ? 0.225 : 0.175)));
    const lift = sin(PI * u);
    const heading =
      halfPi + 0.54 * sin(2 * PI * u) - PI * smoothstep(u, 0.18, 0.82);
    const incline = tilt(turningDepth, land) * cos(PI * u);
    pose(s, dt, heading, incline, 0.47);
    p.x = -0.49 * sin(2 * PI * u) * lift;
    p.y = elevation(turningDepth, land) + 1.03 * lift;
    p.z = -turningDepth - 0.55 * lift;
    if (u === 1) route.stage = "out";
    return true;
  }
  const direction = route.stage === "in" ? 1 : -1;
  const d = clamp(-p.z + direction * speed * dt, -approachZ, turningDepth);
  pose(s, dt, direction * halfPi, direction * tilt(d, land), speed);
  p.x = damp(p.x, 0, 5, dt);
  p.y = damp(p.y, elevation(d, land), 13, dt);
  p.z = -d;
  if (direction === 1 && d >= turningDepth) {
    route.stage = "turn";
    route.u = 0;
  } else if (direction === -1 && d <= -approachZ) {
    s.passage = null;
    s.pass = rand() < 0.5 ? -1 : 1;
    s.depart = t + 11 + rand() * 17;
  }
  return true;
}
