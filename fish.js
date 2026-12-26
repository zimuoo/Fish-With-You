import { turtle } from "./turtle.js";
import { arowana } from "./arowana.js";
import { crossGate } from "./arowana-route.js";
import { cruiseArowana, resolveArowanas } from "./arowana-swim.js";
import { breathe } from "./breathing.js";
import { excursion, clearance } from "./swim-route.js";
import { front, rear } from "./dimensions.js";
import { floor } from "./substrate.js";
import { feeding, bitePose, lipOffset, pursuePellet } from "./feeding.js";
import { pumpCurrent } from "./pump.js";
import { macroLeaf, isGrazer, grazerModel } from "./grazers.js";
import { illuminate } from "./fish-light.js";
import { spine } from "./spine.js";
import { photoMaterial, photoName } from "./photo.js";
import { species, order, dragonColors, dragonColor } from "./catalog.js";
import * as T from "three";
const { sin, cos, atan2, PI } = Math;
const wrap = (x) => atan2(sin(x), cos(x));
const { clamp } = T.MathUtils;
// Blender's first and last radial samples share a position, but not normals.
const smoothed = new WeakSet();
function smoothSeam(geometry) {
  if (smoothed.has(geometry)) return;
  const { position, normal } = geometry.attributes;
  const joins = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)]
      .map((x) => Math.round(x * 1e6))
      .join(",");
    if (!joins.has(key)) joins.set(key, []);
    joins.get(key).push(i);
  }
  for (const indices of joins.values()) {
    if (indices.length < 2) continue;
    const n = new T.Vector3();
    for (const i of indices)
      n.add(new T.Vector3().fromBufferAttribute(normal, i));
    if (n.lengthSq() < 1e-6) continue;
    n.normalize();
    for (const i of indices) normal.setXYZ(i, n.x, n.y, n.z);
  }
  normal.needsUpdate = true;
  smoothed.add(geometry);
}
export function specimen(model, state) {
  if (species[state.type][0] === "Turtle") return turtle();
  if (species[state.type][0] === "Arowana") return arowana(state);
  if (isGrazer(state.type)) return grazerModel(model, state.type);
  const group = model.clone();
  const record = species[state.type];
  const zebra = model.name === "Danio",
    skirt = model.name === "Skirt";
  const tint = new T.Color(record[5] ?? 0xff638f);
  group.traverse((part) => {
    if (!part.isMesh) return;
    if (model.name.startsWith("Photo")) {
      if (/Skin$|Cornea$|Lip$/.test(part.name)) smoothSeam(part.geometry);
      photoMaterial(part, state);
      illuminate(
        part,
        /Skin$|Lip$/.test(part.name),
        !/Skin$|Cornea$|Operculum$|Lip$|Mouth$|GillSlit$/.test(part.name),
        state,
      );
      return;
    }
    const fin = /Tail|Dorsal|Anal|Pectoral|Adipose|Pelvic/.test(part.name);
    const skin = /Skin$|Operculum$|Lip$/.test(part.name);
    const pectoral = part.name.includes("Pectoral");
    const material = (part.material = part.material.clone());
    material.side = T.DoubleSide;
    part.receiveShadow = true;
    if (/Skin$|Lip$/.test(part.name)) {
      smoothSeam(part.geometry);
      part.castShadow = !part.name.endsWith("Lip");
      part.customDepthMaterial = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
      });
      part.customDepthMaterial.onBeforeCompile = (s) =>
        material.onBeforeCompile(s);
      material.roughness = 0.39;
    }
    if (fin) {
      material.transparent = true;
      material.forceSinglePass = true;
    }
    if (skin) {
      material.bumpMap = part.name.endsWith("Lip") ? null : material.map;
      material.bumpScale = state.type > 2 ? 0.0007 : 0.00028;
      material.map.anisotropy = 4;
    }
    if (part.name.includes("Filament")) material.emissive.setHex(0x666d52);
    if (part.name.endsWith("Iris") && state.type === 2)
      material.emissive.setHex(0x001822);
    if (part.name.endsWith("Cornea")) part.visible = false;
    if (part.name.endsWith("Pupil") || part.name.endsWith("Iris")) {
      material.roughness = 0.14;
      material.color.multiplyScalar(0.68);
    }
    material.customProgramCacheKey = () =>
      [
        fin,
        skin,
        pectoral,
        part.name.includes("Filament"),
        Math.min(state.type, 3),
        zebra,
        skirt,
        !!record[5],
      ].join(":");
    material.onBeforeCompile = (s) => {
      s.uniforms.motion = state.motion;
      if (
        skin &&
        state.type === 2 &&
        s.fragmentShader.includes("#include <opaque_fragment>")
      ) {
        s.uniforms.patchSeed = { value: state.variant ?? 0 };
        s.fragmentShader =
          "uniform float patchSeed;\n" +
          s.fragmentShader.replace(
            "#include <map_fragment>",
            `
        #include <map_fragment>
        #ifdef USE_MAP
          float region=(1.-smoothstep(.57,.68,surfaceUV.x))*smoothstep(.41,.57,vMapUv.y);
          vec2 drift=vec2(.046*smoothstep(.24,.56,surfaceUV.x),.027*sin(29.*surfaceUV.x+patchSeed*4.)+.018*cos(52.*surfaceUV.x));
          diffuseColor.rgb=texture2D(map,clamp(vMapUv+region*patchSeed*drift,0.,1.)).rgb;
        #endif
        `,
          );
      }
      s.uniforms.tint = { value: tint };
      s.vertexShader =
        "uniform vec4 motion;varying vec2 surfaceUV;varying vec3 local;\n" +
        s.vertexShader;
      spine(
        s,
        `
      local=position;
      surfaceUV=vec2(uv.x,1.-uv.y);
    ${fin ? "transformed.z+=.014*surfaceUV.y*surfaceUV.y*sin(motion.w*.5+surfaceUV.x*9.);" : ""}

    ${pectoral ? "transformed.z+=sign(position.z)*.053*surfaceUV.y*sin(motion.w);transformed.y+=.023*surfaceUV.y*cos(motion.w);" : ""}
    ${part.name.includes("Filament") ? "transformed.z+=.022*sin(5.*position.y+motion.w*.42)*abs(position.y);" : ""}
   `,
      );
      s.fragmentShader =
        "uniform vec3 tint; varying vec2 surfaceUV; varying vec3 local;\n" +
        s.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
    #include <color_fragment>
    ${
      skin && skirt
        ? `
    float gill=exp(-pow(abs(surfaceUV.x-.766)*23.,2.)-pow(abs(surfaceUV.y-.4)*5.,2.));
    float silver=clamp((surfaceUV.x-.74)*2.5+.36*(1.-surfaceUV.y),0.,.78);
    vec3 pigment=mix(tint,vec3(.84,.79,.74),silver*silver);
    diffuseColor.rgb=pigment*(.31+.87*diffuseColor.r)*(.67+.52*surfaceUV.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.048,.033),gill*.61);
    `
        : ""
    }
    ${
      skin && zebra && record[5]
        ? `
    vec3 layer=mix(tint,vec3(.97,.94,.85),smoothstep(.08,.88,diffuseColor.r)*.84);
    diffuseColor.rgb=mix(diffuseColor.rgb,layer,1.-smoothstep(.65,.846,surfaceUV.x));
    `
        : ""
    }
    ${
      fin
        ? `
     float rays=pow(.5+.5*cos(158.*surfaceUV.x+surfaceUV.y*.8+.38*sin(surfaceUV.x*28.)),4.);
     float edge=smoothstep(.89,1.,surfaceUV.y);
     ${
       state.type > 2
         ? "diffuseColor.rgb*=.84+.36*rays+.14*edge;diffuseColor.a=.80+.18*rays;"
         : `
     diffuseColor=vec4(mix(vec3(.131,.154,.164),vec3(.37,.42,.395),rays*.29+edge*.1),.3+.125*rays+.049*edge);
     diffuseColor.rgb+=vec3(.11,.16,.23); diffuseColor.a+=.115;`
     }
     ${zebra ? "if(local.x<-.307||(local.x<-.016&&local.y<-.035)){float line=smoothstep(-.31,.31,cos(375.*local.y/(1.+max(0.,-local.x-.31)*9.)));diffuseColor.rgb=mix(vec3(.014,.043,.129),vec3(.49,.45,.31),line);diffuseColor.a=.52+.29*(1.-surfaceUV.y);}" : ""}
     ${skirt ? "diffuseColor=vec4(mix(vec3(.09,.09,.12),vec3(.57,.57,.59),rays),.135+.315*rays+.1*edge);" : ""}
     ${state.type === 0 ? "diffuseColor.rgb*=.34+.69*smoothstep(.04,.086,abs(local.x+.114+abs(local.y)*.18));" : ""}
     ${state.type === 0 ? "diffuseColor.a+=.235;diffuseColor.rgb*=.84+.59*smoothstep(-.19,-.026,local.x);" : ""}
    `
        : ""
    }
   `,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `
    #include <emissivemap_fragment>
    ${
      skin
        ? `
    float facing=abs(dot(normal,normalize(vViewPosition)));
    float glimmer=pow(facing,3.);
    totalEmissiveRadiance+=diffuseColor.rgb*(.022+.046*glimmer);
    float rim=pow(1.-facing,3.);
    totalEmissiveRadiance+=vec3(.04,.065,.075)*rim;
    ${skirt ? "totalEmissiveRadiance+=diffuseColor.rgb*.097;" : ""}
    ${state.type === 2 ? "totalEmissiveRadiance+=vec3(.035,.045,.06)*smoothstep(.32,.74,diffuseColor.r)*smoothstep(.32,.74,diffuseColor.b);totalEmissiveRadiance+=vec3(.17,.004,.009)*diffuseColor.r*smoothstep(.23,.61,diffuseColor.r-diffuseColor.g);" : ""}
    ${state.type === 2 ? "totalEmissiveRadiance+=vec3(.01,.22,.36)*smoothstep(.23,.78,diffuseColor.b-diffuseColor.r)*glimmer;" : ""}
    `
        : fin
          ? "totalEmissiveRadiance+=diffuseColor.rgb*.24;"
          : ""
    }
   `,
          );
    };
    illuminate(part, skin, fin, state);
  });
  return group;
}
const varieties = { 1: [1, 28, 29, 30], 9: [9, 22, 23, 24, 25, 26, 27] };
// Extra cruise-speed multiples, powered stroke duration and recovery interval.
const sprints = {
  Danio: { boost: 2.65, duration: 0.48, rest: 5.2 },
  Neon: { boost: 2.85, duration: 0.34, rest: 6.4 },
  Skirt: { boost: 2.28, duration: 0.46, rest: 8.1 },
};

function sprintDrive(s, t, dt, room, err) {
  const { boost, duration, rest } = s.sprint;
  const clear = T.MathUtils.smoothstep(room, 0.39, 1.02) *
    (1 - T.MathUtils.smoothstep(Math.abs(err), 0.22, 0.73));
  if (dt > 0 && t >= s.nextSprint && clear > 0.8) {
    s.launch = t;
    // Independent timing keeps a shoal from accelerating in lockstep.
    const variation = sin(2.31 * t + 4.3 * s.phase);
    s.nextSprint = t + rest * (1 + 0.32 * variation);
    s.strokeTime = duration * (1 + 0.17 * cos(t + s.phase));
  }
  if (s.launch == null) return 0;
  const u = (t - s.launch) / s.strokeTime;
  if (clear < 0.12 || u >= 1) {
    s.launch = null;
    return 0;
  }
  return boost * clear * T.MathUtils.smoothstep(u, 0, 0.19) *
    (1 - T.MathUtils.smoothstep(u, 0.49, 1));
}

export function school(
  scene,
  rand,
  assets,
  saved = [],
  wake,
  surface,
  foodRandom = rand,
  habitat,
) {
  // Draw without replacement within each group. Keep swimming randomness independent.
  const bags = species.map(() => []);
  const next = species.map(() => 0);
  const colors = [];
  function choose(type) {
    const options = varieties[type] ?? [type];
    const bag = bags[type];
    if (!bag.length) bag.push(...options);
    const old = saved?.[type]?.[next[type]++];
    if (options.includes(old?.appearance) && !bag.includes(old.appearance))
      bag.push(old.appearance);
    const index = bag.indexOf(old?.appearance);
    const [appearance] = bag.splice(
      index < 0 ? Math.floor(Math.random() * bag.length) : index,
      1,
    );
    let variant =
      Number.isFinite(old?.variant) && Math.abs(old.variant) <= 1
        ? old.variant
        : Math.random() * 2 - 1;
    if (species[type][0] === "Arowana") {
      if (!colors.length) colors.push(...dragonColors.keys());
      if (Number.isFinite(old?.variant) && Math.abs(old.variant) <= 1) {
        const slot = colors.indexOf(dragonColor(variant));
        if (slot >= 0) colors.splice(slot, 1);
      } else {
        const [color] = colors.splice(Math.floor(Math.random() * colors.length), 1);
        variant = (2 * color + 1) / dragonColors.length - 1;
      }
    }
    return { appearance, variant };
  }

  const fishes = [];
  const current = new T.Vector3();
  const food = feeding(scene, foodRandom, surface);
  let last = 0;
  let nextRise = 1.4;
  function add(type, i = -1) {
    const [, , scale, speed] = species[type];
    const base = speed * (0.83 + rand() * 0.3);
    const s = {
      type,
      base,
      phase: rand() * PI * 2,
      speed: base,
      yaw: i === 0 || type === 2 ? 0 : PI,
      pitch: 0,
      turn: 0,
      motion: { value: new T.Vector4(rand() * 6, 0.22, 0, 0) },
      goal: new T.Vector3(),
      next: 0,
    };
    s.depart = habitat ? last + foodRandom() * 14 : Infinity;
    if (species[type][0] === "Arowana") s.depart += 5;
    s.sprint = sprints[species[type][4] ?? species[type][0]];
    if (s.sprint) s.nextSprint = last + 0.65 + s.phase * 0.83;
    s.look = choose(type);
    const { appearance, variant } = s.look;
    const record = species[appearance];
    s.model = specimen(
      assets.getObjectByName(photoName(appearance)) ??
        assets.getObjectByName(record[4] ?? record[0]),
      { ...s, type: appearance, variant },
    );
    s.model.scale.setScalar(scale * (0.94 + 0.13 * rand()));
    s.p = s.model.position;
    s.lip = lipOffset(s.model);
    const deepOpen = habitat && !habitat();
    if (type === 0)
      s.p.set(
        i ? 2.25 : -1.98,
        i ? -0.57 : 0.61,
        deepOpen ? (i ? -3.4 : 1.15) : 1.41,
      );
    if (type === 1)
      s.p.set(
        -2.9 + (i - 2) * 1.11,
        1.03 + 0.65 * rand(),
        deepOpen
          ? rear + 1.4 + foodRandom() * (front - rear - 2.1)
          : 0.47 + rand() * 0.64,
      );
    if (type === 2)
      s.p.set(
        -2.61 + (i - 8) * 0.436,
        -0.83 + 0.34 * ((i - 8) % 4) + rand() * 0.15,
        deepOpen
          ? rear + 1.2 + foodRandom() * (front - rear - 1.9)
          : 0.72 + rand() * 0.62,
      );
    if (i < 0) {
      let best = -1;
      const pos = new T.Vector3();
      for (let n = 0; n < 28; n++) {
        pos.set(
          rand() * 3.3 - 2.4,
          rand() * 2.37 - 1.04,
          deepOpen && record[0] !== "Arowana"
            ? rear + 1.1 + foodRandom() * (front - rear - 1.8)
            : 1.22 + rand() * 0.35,
        );
        const separation = Math.min(...fishes.map((f) => f.p.distanceTo(pos)));
        if (separation > best) {
          best = separation;
          s.p.copy(pos);
        }
      }
      s.yaw = s.p.x < 0 ? 0 : PI;
    }
    if (deepOpen && record[0] !== "Arowana") {
      s.p.y = Math.max(s.p.y, floor(s.p.x, s.p.z) + 0.42);
    }
    if (record[0] === "Arowana") s.p.y = 0.52 + 1.32 * sin(s.phase);
    scene.add(s.model);
    fishes.push(s);
  }
  function remove(type) {
    const j = fishes.findLastIndex((f) => f.type === type);
    if (j < 0) return;
    const [s] = fishes.splice(j, 1);
    scene.remove(s.model);
    s.model.traverse((p) => {
      p.material?.dispose();
      p.customDepthMaterial?.dispose();
    });
  }
  for (let i = 0; i < 19; i++) add(i < 2 ? 0 : i < 8 ? 1 : 2, i);

  const tick = (t) => {
    const dt = Math.min(0.08, t - last);
    last = t;
    const land = habitat?.() ?? false;
    const freeDeep = Boolean(habitat && !land);
    // Feilai's overhang sits in front of the mountain gate, by the west pane.
    const lingyin = land === "lingyin";
    const dragonBack = freeDeep ? rear + 0.9 : land ? 0.2 : 0.45;
    food.update(t, dt, fishes, wake?.flow ?? 0);
    if (t >= nextRise && scene.visible && !food.count()) {
      const swimmer = fishes
        .filter(
          (s) => (s.type === 1 || species[s.type][4] === "Danio") && !(s.riseUntil > t - 15),
        )
        .sort((a, b) => b.p.y - a.p.y)[0];
      if (swimmer) {
        swimmer.riseUntil = t + 6.4;
        nextRise = t + 9 + 2 * sin(swimmer.phase);
      } else nextRise = t + 1;
    }
    for (const s of fishes) {
      const { type, p, phase, goal, model, base } = s;
      if (model.name === "Arowana") {
        if (!crossGate(s, t, dt, fishes, land, food.count() > 0, foodRandom)) {
          cruiseArowana(
            s, t, dt, fishes, surface, food.targets.get(s), dragonBack,
          );
        }
        breathe(model, s.motion.value.w, bitePose(s, t));
        continue;
      }
      const angel = species[type][3] <= 0.5;
      const roamBack = freeDeep
        ? rear + 0.42
        : lingyin
          ? Math.min(p.z + 0.45 * dt, clamp(-0.44 - 0.38 * p.x, 0.42, 1.08))
          : 0.42;
      const arrived = freeDeep && p.distanceTo(goal) < 1.15;
      if (t >= s.next || arrived) {
        const side = p.x > 2.1 ? -1 : p.x < -2.1 ? 1 : Math.sign(cos(s.yaw));
        const gx = freeDeep
          ? (1.2 + foodRandom() * 2.8) * side
          : (2.6 + rand() * 1.25) * side;
        let gz;
        if (freeDeep) {
          // Pick genuinely random depths across the entire tank, encouraging movement across zones.
          gz = rear + 0.65 + foodRandom() * (front - rear - 0.98);
          if (Math.abs(gz - p.z) < 2.2)
            gz = rear + 0.65 + foodRandom() * (front - rear - 0.98);
        } else {
          gz = 0.61 + rand() * (front - 0.98);
        }
        let gy = angel
          ? (freeDeep ? foodRandom() : rand()) * 1.88 - 0.92
          : type === 1
            ? (freeDeep ? 0.65 + foodRandom() * 1.62 : 0.56 + rand() * 1.22)
            : -1.14 + (freeDeep ? foodRandom() : rand()) * 1.85;
        if (freeDeep) gy = Math.max(gy, floor(gx, gz) + 0.48);
        goal.set(gx, gy, gz);
        s.next =
          t + (freeDeep ? 7.5 + foodRandom() * 8.5 : 2.2 + rand() * 3.8);
      }
      const travelling = land
        ? excursion(s, t, land, food.count() > 0, foodRandom)
        : (s.trip = 0, false);
      const back = (s.back = travelling ? rear + 0.32 : roamBack);
      const target = !travelling && food.targets.get(s);
      if (target) {
        pursuePellet(s, target, dt, back, surface);
        breathe(model, s.motion.value.w, bitePose(s, t));
        continue;
      }
      let dx = clamp(goal.x - p.x, -1, 1),
        dz = freeDeep
          ? clamp((goal.z - p.z) * 0.65, -1.15, 1.15)
          : (goal.z - p.z) * 0.71,
        dy = (goal.y - p.y) * 0.48;
      let ahead = 0;
      const fx = cos(s.yaw), fz = -sin(s.yaw);
      let room = 1.2;
      if (s.sprint) {
        room = Math.min(room,
          (3.6 - Math.sign(fx) * p.x) / Math.max(0.01, Math.abs(fx)),
          (fz > 0 ? front - 0.31 - p.z : p.z - back) / Math.max(0.01, Math.abs(fz)),
          (s.pitch > 0 ? 2.35 - p.y : p.y + 1.52) / Math.max(0.01, Math.abs(sin(s.pitch))),
          Math.hypot(goal.x - p.x, goal.z - p.z));
      }
      for (const other of fishes) {
        if (other === s) continue;
        const x = p.x - other.p.x,
          y = p.y - other.p.y,
          z = p.z - other.p.z;
        const d = Math.hypot(x, y, z);
        if (s.sprint && d < 2.2) {
          const along = -x * fx - z * fz;
          const big = other.model.name === "Arowana";
          if (along > 0 && Math.abs(x * fz - z * fx) < (big ? 0.85 : 0.34) &&
              Math.abs(y + along * sin(s.pitch)) < (big ? 0.55 : 0.34))
            room = Math.min(room, along - (big ? 0.95 : 0.19));
        }
        const radius = angel || species[other.type][3] <= 0.5 ? 0.85 : 0.48;
        if (d < radius) {
          const w = ((radius - d) * 3) / (d + 0.01);
          dx += x * w;
          dy += y * w;
          dz += z * w;
          if (x * cos(s.yaw) - z * sin(s.yaw) < 0) ahead += w * 0.14;
        } else if (type === 2 && other.type === 2 && d < 2.4) {
          dx += 0.18 * cos(other.yaw) - x * 0.052;
          dy -= y * 0.055;
          dz -= 0.16 * sin(other.yaw) + z * 0.061;
        }
      }
      if (!travelling && s.riseUntil > t) {
        const rise = T.MathUtils.smoothstep(s.riseUntil - t, 0, 1);
        dy = T.MathUtils.lerp(dy, (2.35 - p.y) * 2.65, rise);
      }
      const outward = Math.sign(p.x);
      if (Math.abs(p.x) > 3.04 && goal.x * outward > 0) {
        goal.x = -outward * 3.23;
        if (!freeDeep)
          goal.z =
            p.z > (roamBack + front) * 0.5
              ? roamBack + 0.15
              : front - 0.33;
      }
      if (Math.abs(p.x) > 3.17) dx = -outward * 1.3;
      if(travelling){
        dx=clamp((goal.x-p.x)*2.5,-1.5,1.5)+.11*dx;
        dy=atan2(goal.y-p.y,Math.hypot(goal.x-p.x,goal.z-p.z)*.5+.08);
        dz=clamp((goal.z-p.z)*1.7,-1.6,1.6)+.075*dz;
      }
      dz += 7.1 * (clamp(p.z, travelling?back+.3:roamBack + (angel ? 0.53 : 0.34), front - 0.66) - p.z);
      const err = wrap(atan2(-dz, dx) - s.yaw);
      const cap = angel ? 1.95 : 3.36;
      s.turn +=
        (clamp(err * 3.7, -cap, cap) - s.turn) * (1 - Math.exp(-dt * 8));
      s.yaw = wrap(s.yaw + s.turn * dt);
      const pulse =
        0.5 +
        0.5 * sin(t * (angel ? 1.47 : 2.72) + phase + 0.82 * sin(t + phase));
      const photo = photoName(type);
      const dart = type === 1 || type >= 28;
      const kick = Math.pow(
        0.5 + 0.5 * sin(t * (dart ? 3.6 : 2.4) + phase + sin(t * 0.83 + phase)),
        2.6,
      );
      const effort = photo ? kick : pulse ** 2;
      const wanted = (base * (0.49 + 0.94 * effort)) / (1 + Math.abs(err) * 0.68 + ahead);
      const thrust = s.sprint
        ? sprintDrive(s, t, dt, s.riseUntil > t ? 0 : room, err)
        : 0;
      // Stop pushing before the glide ends. Brake faster if the lane closes.
      const brake = s.sprint && (room < 0.55 || Math.abs(err) > 0.6);
      const desired = wanted + base * thrust;
      const response = thrust && desired > s.speed ? 14 : brake && s.speed > base ? 11 : 3;
      s.speed += (desired - s.speed) * (1 - Math.exp(-dt * response));
      s.pitch +=
        (clamp(
          dy,
          travelling ? -0.92 : -0.34,
          travelling ? 0.92 : s.riseUntil > t ? 0.46 : 0.34,
        ) -
          s.pitch) *
        (1 - Math.exp(-dt * 2.4));
      // Slow down before a turn at the front or back glass.
      const margin = sin(s.yaw) > 0 ? p.z - back : front - 0.31 - p.z;
      const step =
        s.speed *
        dt *
        clamp(margin / (0.22 * Math.abs(sin(s.yaw)) + 0.01), 0.1, 1);
      const before = p.y;
      pumpCurrent(p.x, p.y, p.z, current);
      // The fish compensates for most of the drift with its own swimming.
      p.addScaledVector(current, dt * 0.18 * (wake?.flow ?? 0));
      p.x += step * cos(s.yaw) * cos(s.pitch);
      p.z -= step * sin(s.yaw) * cos(s.pitch);
      p.y += step * sin(s.pitch);
      p.z = clamp(p.z, back, front - 0.31);
      const bedClear = floor(p.x,p.z) + .3;
      // Rise out of a bottom-feeding posture without popping to cruise depth.
      const minY = Math.min(
        before + dt * .42,
        Math.max(angel ? -1.12 : -1.52, freeDeep ? bedClear : -Infinity),
      );
      p.y = clamp(
        p.y,
        minY,
        travelling ? 2.29 : Math.max(before - dt * .42, angel ? 1.48 : dart ? 2.35 : 2.09),
      );
      if (surface && scene.visible && p.y > 2.14 && dt > 0) {
        const near = T.MathUtils.smoothstep(p.y, 2.14, 2.36);
        const lift = Math.max(0, (p.y - before) / dt);
        surface.disturb(
          p.x + 0.16 * cos(s.yaw),
          p.z - 0.16 * sin(s.yaw),
          0.155,
          dt * near * (0.092 * s.speed + 0.38 * lift),
        );
      }
      const motion = s.motion.value;
      motion.x += dt * (angel ? 4.1 : 8.3) * (1.02 + effort);
      motion.y = (angel ? 0.13 : 0.19) + effort * 0.29;
      motion.z = -s.turn * 0.37;
      const rate = photo ? (dart ? 8 : 6) : 3.8 + base * 4.2;
      s.breath = (s.breath ?? s.phase) + dt * (rate + 2 * effort);
      breathe(model, s.breath, bitePose(s, t));
      if (photo) {
        const drive = Math.min(1, kick + Math.abs(s.turn) * 0.27);
        motion.x += dt * ((dart ? 13 : 10) * drive - 4);
        motion.y = 0.035 + drive * (dart ? 0.34 : 0.26);
        motion.z = -s.turn * 0.37;
      }
      if (thrust) {
        motion.x += dt * thrust * 6.5;
        motion.y = Math.max(motion.y, 0.17 + 0.104 * thrust);
      }
      motion.w += dt * ((angel ? 6 : 13) + 2 * thrust);
      model.rotation.set(
        -s.turn * 0.076,
        s.yaw + 0.026 * sin(motion.x),
        s.pitch,
        "YXZ",
      );
    }
    // Resolve close passes along the shortest axis of the two body envelopes.
    for (let j = 1; j < fishes.length; j++)
      for (let k = 0; k < j; k++) {
        const a = fishes[j],
          b = fishes[k],
          p = a.p,
          q = b.p;
        if (a.model.name === "Arowana" || b.model.name === "Arowana") continue;
        const x = p.x - q.x,
          y = p.y - q.y,
          z = p.z - q.z;
        if (Math.abs(x) > 0.75 || Math.abs(z) > 0.75 || Math.abs(y) > 0.75)
          continue;
        const rx = 0.19 + 0.2 * (Math.abs(cos(a.yaw)) + Math.abs(cos(b.yaw)));
        const ry =
          0.209 +
          (species[a.type][3] <= 0.5 ? 0.197 : 0) +
          (species[b.type][3] <= 0.5 ? 0.197 : 0);
        const rz = 0.205 + 0.14 * (Math.abs(sin(a.yaw)) + Math.abs(sin(b.yaw)));
        const d = Math.hypot(x / rx, y / ry, z / rz);
        if (d < 1 && d > 0) {
          const w = (0.5 * (1 - d)) / d;
          p.x += x * w;
          q.x -= x * w;
          p.y += y * w;
          q.y -= y * w;
          p.z = clamp(p.z + z * w, a.back, front - 0.31);
          q.z = clamp(q.z - z * w, b.back, front - 0.31);
        }
      }
    resolveArowanas(fishes, dragonBack, lingyin);
    if (land) for (const s of fishes) clearance(s, land);
    wake?.update(scene.visible ? fishes : [], dt);
  };
  return Object.assign(tick, {
    feed: (count) => food.feed(last, count, fishes, habitat?.()),
    add,
    remove,
    snapshot() {
      return {
        counts: this.counts(),
        looks: species.map((_, i) =>
          fishes.filter((f) => f.type === i).map((f) => f.look),
        ),
      };
    },
    counts: () =>
      species.map((_, i) => fishes.filter((f) => f.type === i).length),
  });
}

export function portraits(scene, assets, stock) {
  const motion = { value: new T.Vector4() };
  const models = order.map((type) => {
    const name = species[type][0];
    const object = specimen(
      assets.getObjectByName(photoName(type)) ??
        assets.getObjectByName(species[type][4] ?? name),
      {
        motion,
        type,
      },
    );
    object.position.set(0, 0, 0);
    const bounds = new T.Box3().setFromObject(object);
    object.userData.dim = bounds.getSize(new T.Vector3());
    object.userData.center = bounds.getCenter(new T.Vector3());
    if (name === "Snail" || species[type][4] === "Shrimp") {
      object.userData.blade = macroLeaf();
      object.add(object.userData.blade);
    }
    object.visible = false;
    scene.add(object);
    return object;
  });
  let previous = -2,
    started = 0;
  return (index, time, aspect) => {
    if (index !== previous) {
      started = time;
      previous = index;
      const tint = models[index]?.userData.dragonTint;
      if (tint) {
        const look = stock?.snapshot().looks[order[index]].at(-1);
        tint.value = dragonColor(look?.variant);
      }
    }
    const t = time - started;
    const type = order[index];
    models.forEach((o, i) => {
      o.visible = index === i;
      if (!o.visible) return;
      const { dim, center } = o.userData;
      const scale = Math.min(
        2.09 / dim.y,
        (2.12 * aspect) / dim.x,
        photoName(type) ? 3.42 : 4.12,
      );
      if (o.name === "Turtle") {
        o.scale.setScalar(scale * .89);
        o.position.set(-center.x * scale, -.05, 1.09);
        o.rotation.set(.14+.09*sin(.7*t), -.27-.73*sin(t*.51), .05*sin(t*.94), "YXZ");
        o.userData.pose(t);
        return;
      }
      if (isGrazer(type)) {
        const blade = o.userData.blade;
        const yaw = (blade ? 0.23 : 0.61) * sin(t * 0.56);
        o.scale.setScalar(
          scale * (species[type][4] === "Shrimp" ? 1.12 : 0.85),
        );
        o.rotation.set(
          blade ? 0.17 : 0.09 - 0.86 * (1 - cos(0.43 * t)),
          yaw,
          blade ? -0.094 : 0,
          "YXZ",
        );
        o.position
          .copy(center)
          .multiplyScalar(-o.scale.x)
          .applyQuaternion(o.quaternion);
        o.position.z += 0.86;
        if (blade) {
          const advance = 0.11 * sin(0.37 * t);
          blade.position.x = -advance;
          o.position.add(
            new T.Vector3(advance * o.scale.x, 0, 0).applyQuaternion(
              o.quaternion,
            ),
          );
        }
        o.userData.feed(t);
        return;
      }
      if (o.name === "Arowana") {
        const phase = 0.37 * t;
        const turn = Math.sin(phase);
        const yaw = -PI * 0.5 * (1 - Math.tanh(1.32 * cos(phase)) / Math.tanh(1.32));
        const bank = 0.89 * turn / Math.cosh(1.32 * cos(phase)) ** 2;
        o.scale.setScalar(scale);
        o.position.set(-center.x * scale * cos(yaw) + 0.23 * turn,
          -center.y * scale + 0.05 * sin(2 * phase), 1.09);
        o.rotation.set(bank * 0.12, yaw, 0.035 * cos(2 * phase), "YXZ");
        motion.value.set(4.1*t + .35*sin(t), .16+.052*cos(t)+.06*Math.abs(bank), bank*.78, 4*t);
        breathe(o, 4*t);
        return;
      }
      const fast = species[type][3] > 0.68;
      const phase = t * (fast ? 0.65 : 0.46);
      const q = Math.sin(phase);
      const k = 1.48;
      const yaw =
        -PI * 0.5 * (1 - Math.tanh(k * Math.cos(phase)) / Math.tanh(k));
      const omega =
        ((-PI * 0.5 * k * q) /
          (Math.tanh(k) * Math.cosh(k * Math.cos(phase)) ** 2)) *
        (fast ? 0.65 : 0.46);
      const beat = t * (fast ? 3.35 : 2.18);
      const drive = 0.5 + 0.5 * cos(beat);
      o.scale.setScalar(scale);
      o.position.set(
        -center.x * scale * cos(yaw) + 0.28 * q * Math.min(aspect, 1),
        -center.y * scale + 0.049 * sin(phase * 2),
        1.09 + 0.14 * q * q,
      );
      o.rotation.set(-omega * 0.092, yaw, 0.048 * cos(phase * 2.1), "YXZ");
      const rate = photoName(type) ? (fast ? 8 : 6) : 3.8 + species[type][3] * 4.2;
      breathe(o, t * rate);
      motion.value.set(
        (fast ? 13 : 7.3) * t + 1.54 * sin(beat),
        0.048 + 0.19 * drive + 0.065 * Math.abs(omega),
        -omega * 0.49,
        t * (fast ? 11 : 7),
      );
    });
  };
}
