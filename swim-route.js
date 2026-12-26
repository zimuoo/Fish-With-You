// The first roof behind Lingyin's entrance rises before the long valley in
// the other scenes. Climb in the open court, then cross above the hall.
function courtHeight(z) {
  return Math.max(-0.74, Math.min(0.93, (-z - 1.06) * 1.23 - 0.74));
}

// The gate is only open in the middle. Stage the approach before entering
// the narrow passage, and keep upper swimmers clear of the tiled ridge.
export function excursion(s, t, land, feeding, random = Math.random) {
  const { p, phase, goal } = s;
  const temple = land === "lingyin";
  if (!s.trip) {
    // If switching from grass tank into landscape mode while a fish is behind the gate,
    // adopt it seamlessly into the valley or return stage without teleporting.
    if (land && p.z < 0.35) {
      s.trip = p.z < -1.8 ? 3 : 5;
      s.upper = true;
      s.lane = Math.max(-2.0, Math.min(2.0, p.x));
      s.deepUntil = t + 4 + random() * 8;
      s.reachedFar = p.z < -3.8;
      s.valleyGoal = null;
      return true;
    }
    const eligible = s.model.scale.x <= 1.15 && s.base >= 0.32;
    if (feeding || t < s.depart || !eligible || p.z < 0.74) return false;
    s.trip = 1;
    const canGate = s.model.scale.x <= 0.96;
    s.upper = !canGate || random() < (s.type === 2 ? 0.25 : 0.58);
    s.lane = (random() * 2 - 1) * 1.9;
    s.deepUntil = 0;
    s.valleyGoal = null;
  }
  if (feeding && s.trip === 3) s.trip = 4;
  if (feeding && s.trip <= 2) s.trip = 5;
  const high = s.upper,
    x = high ? s.lane : 0,
    y = high ? 2.21 : temple ? courtHeight(p.z) : -0.74;
  const far = (s.far ??= -3.85 - random() * 1.35);
  const aligned =
    Math.abs(p.x - x) < (high ? 0.68 : 0.23) &&
    Math.abs(p.y - y) < (high ? 0.17 : 0.18);
  switch (s.trip) {
    case 1:
      goal.set(x, y, 1.5);
      if (aligned && p.z > 0.83) s.trip = 2;
      break;
    case 2:
      goal.set(x, temple && !high ? courtHeight(p.z - 0.42) : y, -3.4);
      if (p.z < -2.12) {
        s.trip = 3;
        s.far = -3.85 - random() * 1.35;
        s.deepUntil = t + 6 + random() * 12;
        s.reachedFar = false;
        s.valleyNext = 0;
        s.valleyGoal = null;
      }
      break;
    case 3:
      if (!s.reachedFar) {
        goal.set(
          (s.lane ?? 0) * 0.65 + 0.6 * Math.sin(phase),
          1.38 + 0.35 * Math.sin(phase),
          far,
        );
        if (p.z < far + 0.42) s.reachedFar = true;
      } else {
        // Randomly wander in the scenic valley behind the gate before returning.
        if (!s.valleyGoal || t >= s.valleyNext) {
          const vz = -2.35 - random() * 2.85;
          const vx = (random() * 2 - 1) * 2.4;
          const minVy = temple
            ? Math.min(2.12, 0.98 + Math.max(0, -vz - 3.1) * 0.86)
            : Math.min(1.55, -0.55 + Math.max(0, -vz - 2.9) * 1.39);
          const vy = minVy + random() * Math.max(0.35, 2.1 - minVy);
          s.valleyGoal = [vx, vy, vz];
          s.valleyNext = t + 2.2 + random() * 3.6;
        }
        goal.set(s.valleyGoal[0], s.valleyGoal[1], s.valleyGoal[2]);
        if (t >= s.deepUntil) s.trip = 4;
      }
      break;
    case 4:
      goal.set(x, y, -2.73);
      if (aligned && p.z < -1.8) s.trip = 5;
      break;
    case 5:
      goal.set(x, temple && !high ? courtHeight(p.z + 0.42) : y, 2.36);
      if (p.z > 1.18) {
        s.trip = 0;
        s.next = t;
        s.depart = t + 3 + random() * 14;
      }
  }
  return !!s.trip;
}

export function clearance(s, land) {
  const p = s.p;
  if (!land || !s.trip) return;
  if (s.trip === 1) p.z = Math.max(0.74, p.z);
  if (s.trip === 4) p.z = Math.min(-1.78, p.z);
  if (s.trip === 3) p.z = Math.min(-1.87, p.z);
  if (land === "lingyin") {
    p.z = Math.max(-5.4, p.z);
    if (p.z < 0.66 && p.z > -2.24 && !s.upper) {
      // Project a passing pair back onto the slope, sharing the correction
      // across depth and height so a nudge cannot turn into a vertical jump.
      let h = courtHeight(p.z);
      if (p.z < -1.06 && p.z > -2.23) {
        const offset = p.y - h;
        const excess = offset - Math.max(-0.18, Math.min(0.18, offset));
        p.z -= (excess * 1.23) / (1 + 1.23 ** 2);
        h = courtHeight(p.z);
      }
      p.x = Math.max(-0.28, Math.min(0.28, p.x));
      p.y = Math.max(h - 0.18, Math.min(h + 0.18, p.y));
    } else if (p.z < 0.66) {
      const limit = Math.min(
        2.08,
        courtHeight(p.z) - 0.18 + Math.max(0, -p.z - 3.1) * 1.12,
      );
      p.y = Math.max(p.y, s.upper && p.z > -1.76 ? 2.1 : limit);
      p.x = Math.max(-1.98, Math.min(1.98, p.x));
    }
    return;
  }
  if (p.z < 0.66 && p.z > -1.76) {
    if (s.upper) {
      p.y = Math.max(p.y, 2.1);
      p.x = Math.max(-2.36, Math.min(2.36, p.x));
    } else {
      p.x = Math.max(-0.25, Math.min(0.25, p.x));
      p.y = Math.max(-0.96, Math.min(-0.55, p.y));
    }
  }
  if (p.z < -2.9) {
    p.z = Math.max(-5.4, p.z);
    p.y = Math.max(p.y, Math.min(1.46, -0.78 + (-p.z - 2.9) * 1.39));
  }
}
