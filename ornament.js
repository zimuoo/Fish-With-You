import { expressionRig } from "./king-face.js";
import { mantle, soilKick } from "./king-effects.js";
import * as T from "three";
import { floor } from "./substrate.js";
import { present } from "./decor.js";
const { sin, cos, PI } = Math;
const smooth = T.MathUtils.smoothstep;
const down = new T.Vector3(0, -1, 0);
const key = "aquarium.wukong";

export function ornament(parent, asset, soil) {
  const root = asset.getObjectByName("Wukong");
  const joints = {};
  let emote;
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      const material = o.material;
      if (material.name === "king-face") emote = expressionRig(material);
      if (material.name === "king-armor") {
        material.roughness = 0.33;
        material.metalness = 0.23;
        material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <map_fragment>",
            `
          #include <map_fragment>
          float relief=diffuseColor.r;
          vec3 gilding=vec3(1.,.59,.095)*(0.42+1.55*relief);
          vec3 lacquer=vec3(.26+2.6*relief,.004,.009);
          diffuseColor.rgb=mix(lacquer,gilding,smoothstep(.16,.33,relief));
          totalEmissiveRadiance+=.19*diffuseColor.rgb;
          `,
          );
        };
      }
      if (material.map) {
        material.map.anisotropy = 8;
        material.bumpMap = material.map;
        material.bumpScale = material.name === "king-face" ? 0.00013 : 0.00044;
        material.emissiveMap = material.map;
        material.emissive.setScalar(
          material.name === "king-face" ? 0.46 : 0.085,
        );
      }
    } else joints[o.name] = o;
  });
  parent.add(root);
  const cape = mantle(root, joints.Torso);
  const grains = soilKick(soil);
  joints.RibbonL.visible = joints.RibbonR.visible = false;
  let kicked = null;
  root.scale.setScalar(0.76);
  let enabled = false;
  try {
    enabled = localStorage.getItem(key) === "on";
  } catch {}
  root.visible = enabled;
  let elapsed = 0,
    last = null,
    launch = null,
    cycle = -1;
  const inv = new T.Quaternion(),
    q = new T.Quaternion(),
    dir = new T.Vector3();
  // Aim each limb segment in the figure's own frame, compensating its parent.
  function point(part, base, x, y, z) {
    q.setFromUnitVectors(down, dir.set(x, y, z).normalize());
    part.quaternion.copy(inv.copy(base).invert()).multiply(q);
    return q.clone();
  }
  const identity = new T.Quaternion();
  function tick(time) {
    const dt = last === null ? 0 : Math.max(0, time - last);
    last = time;
    if (!enabled) return;
    elapsed += dt;
    const t = elapsed;
    const round = Math.floor(t / 76);
    if (round !== cycle) {
      cycle = round;
      if (launch === null || t - launch > 18) launch = round * 76 + 38;
    }
    const f = t - launch;
    const S = (a, b) => smooth(f, a, b);
    const travelSign = Math.floor(launch / 38) % 2 === 0 ? 1 : -1;
    const flight = 0.46 * S(0.46, 0.98) + 0.54 * S(0.75, 2.25) - S(7.2, 9.6);
    const travel = S(0.48, 4.9) - S(4.9, 9.65);
    const crouch = S(0.08, 0.46) - S(0.46, 0.71) + S(9, 9.63) - S(9.63, 10.44);
    const pose = S(0.44, 1.76) - S(8.3, 9.62);
    const phase = t % 38;
    const stepTime = Math.min(1, phase / 16);
    const walking = smooth(phase, 0, 1.1) - smooth(phase, 14.9, 16);
    const rest =
      (smooth(phase, 16, 18) - smooth(phase, 35.6, 38)) *
      (1 - S(0, 0.44) + S(9.95, 11.5));
    const walk = walking * (1 - pose) * (1 - crouch);
    const sign = Math.floor(t / 38) % 2 === 0 ? 1 : -1;
    const progress =
      stepTime * 22 +
      0.23 * sin(4 * PI * stepTime) +
      0.09 * sin(10 * PI * stepTime);
    const beat = PI * progress;
    const march = beat + 0.065 * sin(2 * beat);
    const peek =
      walk *
      (smooth(phase, 3, 3.65) -
        smooth(phase, 4.28, 4.85) +
        smooth(phase, 10, 10.62) -
        smooth(phase, 11.5, 12.1));
    emote?.(t, peek, rest, pose);
    const baseX = sign * (-1.22 + (2.44 * progress) / 22);

    const x = baseX * (1 - travel) + (travelSign > 0 ? 1.66 : -1.66) * travel;
    const z = 2.43 - 0.22 * flight + sign * 0.018 * walk * cos(beat - 0.18);
    const landing = floor(x, z) + (present("soil") ? 0.035 : 0.006);
    const bounce = walk * (0.026 + 0.017 * cos(2 * march) + 0.007 * sin(march));
    root.position.set(
      x,
      landing +
        0.76 *
          (0.504 +
            0.046 * Math.sin(PI * rest) -
            0.403 * rest -
            0.121 * crouch -
            bounce) +
        flight * (1.67 + 0.16 * sin(f * 1.5)),
      z,
    );
    root.rotation.y =
      sign * 1.48 * walk * (1 - flight) +
      0.12 * sin(t * 0.62) * (1 - walk) +
      flight * travelSign * (0.69 - 1.38 * S(4.1, 5.85));
    joints.Torso.rotation.set(
      0.045 +
        walk * (0.28 + 0.043 * sin(2 * march - 0.65)) +
        0.37 * pose +
        0.26 * crouch +
        0.022 * sin(t * 2.4),
      -0.16 * walk * sin(march - 0.34) - 0.13 * pose,
      0.066 * walk * cos(march - 0.24) - 0.115 * pose,
    );
    joints.Head.rotation.set(
      -(0.27 + 0.025 * sin(2 * march - 1)) * walk -
        0.09 * peek -
        0.39 * pose +
        0.09 * rest +
        0.04 * sin(1.7 * t),
      -((0.47 + 0.105 * sin(march - 0.72)) * walk + 0.51 * peek) * sign +
        0.23 * sin(t * 0.84) * (1 - rest),
      0.06 * pose + 0.115 * peek,
    );
    for (const s of [-1, 1]) {
      const side = s < 0 ? "L" : "R";
      const stride = s * walk * sin(march - 0.28);
      const lift = Math.max(0, s * walk * cos(march));
      const high = s > 0 ? 1 : 0;
      const hip = point(
        joints["Hip" + side],
        identity,
        s * (0.09 + 0.85 * rest + 0.18 * pose),
        -1 + rest * 0.98 + pose * (high ? 1.27 : 0.21) + crouch * 0.36,
        0.19 * stride +
          (0.37 + 0.09 * cos(2 * march)) * walk +
          0.48 * lift +
          0.56 * rest +
          0.64 * crouch +
          pose * (high ? 1 : -0.46),
      );
      const knee = point(
        joints["Knee" + side],
        hip,
        -s * (0.96 * rest + 0.1 * pose),
        -1 + 0.96 * rest + 0.34 * crouch + 0.53 * pose * (1 - high),
        0.19 * stride -
          (0.4 + 0.09 * cos(2 * march)) * walk -
          0.57 * lift -
          0.68 * crouch +
          0.2 * rest -
          pose * (high ? 0.58 : 0.93),
      );
      // Each foot moves between fixed prints during swing and stays planted during stance.
      if (walk > 0) {
        const cycle = progress + (s < 0 ? 1 : 0);
        const center = 2 * Math.floor((cycle + 0.5) / 2);
        const swing = T.MathUtils.clamp(cycle - center + 0.5, 0, 1);
        const reach =
          ((center - cycle - 1 + 2 * smooth(swing, 0, 1)) * 2.44) / 22;
        const arc = sin(PI * swing) ** 2;
        const dx = sign * reach,
          dz = 2.43 - sign * s * 0.057 - z;
        const yaw = root.rotation.y;
        const lateral = (dx * cos(yaw) - dz * sin(yaw)) / 0.76 - s * 0.061;
        const forward = (dx * sin(yaw) + dz * cos(yaw)) / 0.76;
        const drop =
          0.402 - 0.012 * cos(2 * beat - 0.42) - arc * (0.065 + 0.012 * s);
        const length = Math.hypot(drop, forward, lateral);
        const along = (length * length + 0.23 ** 2 - 0.215 ** 2) / (2 * length);
        const bend = Math.sqrt(Math.max(0, 0.23 ** 2 - along ** 2));
        const kx = (lateral * along) / length;
        const ky =
          (-drop * along) / length +
          (bend * forward) / Math.hypot(drop, forward);
        const kz =
          (forward * along) / length +
          (bend * drop) / Math.hypot(drop, forward);
        hip.slerp(
          q.setFromUnitVectors(down, dir.set(kx, ky, kz).normalize()),
          walk,
        );
        knee.slerp(
          q.setFromUnitVectors(
            down,
            dir.set(lateral - kx, -drop - ky, forward - kz).normalize(),
          ),
          walk,
        );
        joints["Hip" + side].quaternion.copy(hip);
        joints["Knee" + side].quaternion.copy(hip.invert()).multiply(knee);
      }
      joints["Foot" + side].quaternion.copy(knee.invert());
      joints["Foot" + side].rotateX(0.55 * pose + 0.33 * lift * lift);
      joints["Foot" + side].rotateY(-s * 1.31 * rest);
      const a = point(
        joints["Arm" + side],
        joints.Torso.quaternion,
        s * (0.41 + 0.31 * rest + pose * (high ? 0.28 : 0.51)),
        -1 + pose * (high ? 1.69 : 0.66),
        -0.58 * stride + 0.12 + pose * (high ? 0.31 : -0.69),
      );
      const fore = point(
        joints["Elbow" + side],
        a,
        -s * (0.06 + 0.76 * rest + pose * (high ? 1.22 : -0.23)),
        -0.61 +
          high * ((0.52 + 0.18 * sin(march - 0.84)) * walk + 1.4 * peek) +
          0.32 * rest +
          pose * (high ? 1.82 : 0.26),
        0.77 -
          0.32 * stride -
          0.48 * peek * high -
          0.23 * rest +
          pose * (high ? -0.16 : 0.12),
      );
      const hand = joints["Hand" + side];
      hand.quaternion.copy(fore.invert());
      hand.rotateZ(-s * rest * 1.24 + high * (pose * 2.25 + peek * 1.6));
      joints["Plume" + side].rotation.set(
        -0.08 + 0.073 * sin(t * 2.7 + s) + 0.24 * pose,
        0.085 * sin(t * 2 + s),
        0.04 * sin(t * 2.3 + s),
      );
    }
    // Follow the bank with the supporting boot until the toes leave the bed.
    const contact =
      (1 - rest) * (1 - smooth(f, 0.47, 0.64) + smooth(f, 9.36, 9.61));
    if (contact > 0) {
      let gap = Infinity;
      for (const foot of [joints.FootL, joints.FootR]) {
        const sole = parent.worldToLocal(
          foot.localToWorld(new T.Vector3(0, -0.055, 0.035)),
        );
        gap = Math.min(
          gap,
          sole.y - floor(sole.x, sole.z) - (present("soil") ? 0.028 : 0.001),
        );
      }
      root.position.y -= gap * contact;
    }
    cape(
      t,
      walk,
      rest,
      pose,
      crouch,
      travelSign * pose * sin(PI * S(3.9, 6.1)),
    );
    if (f >= 0.49 && f < 1.55 && kicked !== launch) {
      kicked = launch;
      if (soil && present("soil")) {
        const feet = [joints.FootL, joints.FootR].map((foot) =>
          parent.worldToLocal(
            foot.localToWorld(new T.Vector3(0, -0.045, 0.028)),
          ),
        );
        grains.kick(feet);
      }
    }
    grains.update(present("soil") ? f - 0.49 : Infinity);
    // The staff pivots about the palm and rests horizontally over folded knees.
    const staff = joints.Staff;
    staff.rotation.set(0, 0, -rest * 1.24);
    staff.rotateY(-root.rotation.y * 0.88);
    staff.rotateZ(
      -1.26 -
        0.31 * rest +
        -1.18 * pose +
        0.04 * walk * sin(march) -
        0.25 * crouch,
    );
    staff.rotateX(0.03 * sin(t * 1.7));
    return { flight, rest, walk };
  }
  return {
    tick,
    root,
    get enabled() {
      return enabled;
    },
    set(on) {
      if (!on) grains.update(Infinity);
      enabled = root.visible = on;
      try {
        localStorage.setItem(key, on ? "on" : "off");
      } catch {}
    },
    fly() {
      if (cycle === -1) cycle = 0;
      if (launch === null || elapsed < launch || elapsed - launch > 10.5)
        launch = elapsed;
    },
  };
}
