import { turtle, swimTurtle } from "./turtle.js";
import { leafSurface } from "./foliage.js";
import { breathe } from "./breathing.js";
import { front } from "./dimensions.js";
import * as T from "three";
import { floor } from "./substrate.js";
import {
  isShrimp,
  shrimpTypes,
  shrimpModel,
  forage,
  shrimpSpawns,
} from "./shrimp.js";
import { species, initialShrimp } from "./catalog.js";
const { sin, cos, PI } = Math,
  V = T.Vector3,
  wall = front - 0.007;
const snail = species.findIndex(([id]) => id === "Snail");
const eater = species.findIndex(([id]) => id === "Eater");
export const isGrazer = (type) =>
  type === snail || type === eater || isShrimp(type);

// The midrib is also the contact path. A rolled leaf tip touches the front pane.
export function leafRoute(side) {
  const x = side * 2.92;
  const curve = new T.CatmullRomCurve3(
    [
      [x, -0.58, wall],
      [x, -0.78, wall],
      [x, -1.03, front - 0.14],
      [x - side * 0.05, -1.12, front - 0.36],
      [x - side * 0.29, -1.15, front - 0.56],
      [x - side * 0.74, -1.27, front - 0.68],
      [x - side * 1.13, -1.49, front - 0.84],
    ].map((p) => new V(...p)),
  );
  const length = curve.getLength();
  const drift = new V();
  const weight = (u) => Math.sin(Math.PI * u) ** 2;
  function frame(u) {
    const p = curve.getPointAt(u),
      f = curve.getTangentAt(u);
    p.addScaledVector(drift, weight(u));
    f.addScaledVector(
      drift,
      (Math.PI * Math.sin(2 * Math.PI * u)) / length,
    ).normalize();
    const b = new V(1, 0, 0).lerp(
      new V(0, 0, -side),
      T.MathUtils.smoothstep(u, 0.23, 0.64),
    );
    b.addScaledVector(f, -b.dot(f)).normalize();
    const n = new V().crossVectors(b, f);
    if (u === 0) {
      p.z = wall;
      f.set(0, -1, 0);
      n.set(0, 0, -1);
      b.set(1, 0, 0);
    }
    return { p, f, n, b };
  }
  const positions = [],
    coords = [],
    colors = [],
    idx = [];
  for (let i = 0; i <= 96; i++) {
    const u = i / 96,
      { p, b, n } = frame(u);
    const width = 0.35 * Math.pow(sin(PI * u), 0.69) * (1 + 0.04 * sin(28 * u));
    for (let j = 0; j <= 32; j++) {
      const v = j / 16 - 1,
        edge = Math.abs(v),
        rib = Math.pow(0.5 + 0.5 * cos(92 * u - 9 * edge), 10);
      const pt = p
        .clone()
        .addScaledVector(b, width * v)
        .addScaledVector(
          n,
          width *
            (0.14 * edge ** 2 +
              0.028 * sin(21 * u + 3 * v) * edge -
              0.018 * edge * rib),
        );
      coords.push(1 - u, v);
      positions.push(pt.x, pt.y, Math.min(wall, pt.z));
      const l =
        (0.67 +
          0.14 * sin(u * 4) +
          0.16 * rib +
          0.07 * sin(u * 84 + v * 12) +
          0.055 * sin(v * 121 + 13 * u)) *
        (1 - 0.2 * edge);
      colors.push(
        0.085 * l + (j === 16 ? 0.22 : 0),
        0.48 * l + (j === 16 ? 0.24 : 0),
        0.024 * l,
      );
      const a = i * 33 + j;
      if (i && j) idx.push(a - 34, a - 33, a, a - 34, a, a - 1);
    }
  }
  const g = new T.BufferGeometry();
  for (const [key, data] of [
    ["position", positions],
    ["color", colors],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const leaf = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.42,
    }),
  );
  const stem = new T.Mesh(
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        curve.getPoint(1),
        new V(x - side * 1.32, -1.63, 1.05),
        new V(x - side * 1.21, -2.79, 0.97),
      ),
      20,
      0.022,
      8,
    ),
    new T.MeshStandardMaterial({ color: 0x599435 }),
  );
  leaf.material.onBeforeCompile = (s) =>
    leafSurface(s, "vec2(uv.x,uv.y)", "0.42");
  leaf.add(stem);
  // The glass contact and stem stay fixed. The centre and its riders move together.
  const flex = Array.from({ length: 97 }, (_, i) => weight(i / 96));
  const probe = curve.getPointAt(0.57);
  function flutter(wake) {
    wake.sample(probe, drift).multiplyScalar(0.2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const amount = flex[Math.floor(i / 33)];
      pos.setXYZ(
        i,
        positions[i * 3] + amount * drift.x,
        positions[i * 3 + 1] + amount * drift.y,
        Math.min(wall, positions[i * 3 + 2] + amount * drift.z),
      );
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  }
  leaf.castShadow = leaf.receiveShadow = true;
  return { frame, length, leaf, x, flutter };
}

export function grazerModel(source, type) {
  if (isShrimp(type)) return shrimpModel(source, type);
  const obj = source.clone(),
    feelers = [];
  const clock = { value: 0 };
  const grip = { value: new T.Vector4() };
  obj.userData.grip = grip.value;
  obj.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = !part.material.transparent;
    part.receiveShadow = true;
    const mat = (part.material = part.material.clone());
    if (mat.map) mat.map.anisotropy = 4;
    if (part.name.startsWith("Tentacle")) feelers.push(part);
    if (type === snail) {
      if (part.name === "Whorls") {
        mat.emissiveMap = mat.map;
        mat.emissive.setRGB(0.15, 0.095, 0.034);
      } else if (mat.map) {
        mat.emissiveMap = mat.map;
        mat.emissive.setRGB(0.29, 0.18, 0.06);
      }
      if (part.name === "Foot") {
        mat.onBeforeCompile = (s) => {
          s.uniforms.crawlClock = clock;
          s.vertexShader =
            "uniform float crawlClock;\n" +
            s.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\n transformed.z*=1.+.042*sin(position.x*37.-crawlClock*3.);",
            );
        };
      }
      return;
    }
    if (
      /^Eater(Skin|Operculum)$/.test(part.name) ||
      part.name.endsWith("SuckerLip")
    ) {
      mat.emissiveMap = mat.map;
      mat.emissive.setRGB(0.24, 0.12, 0.016);
    }
    const oral = part.name.endsWith("SuckerLip");
    const skin = /^Eater(Skin|Operculum)$/.test(part.name);
    const paired = /^(Fin|Ray)(Pectoral|Pelvic)/.test(part.name);
    function bend(s) {
      s.uniforms.grazeTime = clock;
      s.uniforms.grip = grip;
      if (skin && s.fragmentShader.includes("#include <opaque_fragment>")) {
        s.fragmentShader =
          "varying vec2 pad;\n" +
          s.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
        float touch=pad.x;
        vec3 pale=vec3(.96,.72,.45)*(.33+.67*dot(outgoingLight,vec3(.35,.5,.15)));
        outgoingLight=mix(outgoingLight,pale,.54*touch);
        outgoingLight*=1.-.215*pad.y;
        #include <opaque_fragment>
       `,
          );
      }
      if (oral && s.fragmentShader.includes("#include <opaque_fragment>")) {
        s.fragmentShader =
          "uniform vec4 grip; varying vec2 pad;\n" +
          s.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
         // Wet edge and compression blanching only where the pad meets glass.
         float r=pad.x;
         float span=max(.018,fwidth(r)*.52);
         float rim=1.-smoothstep(.0,span+.009,abs(r-.62));
         float seal=grip.y*(1.-smoothstep(.16,.63,abs(normal.z-1.)));
         outgoingLight*=1.-.33*grip.y*smoothstep(.64,.81,r);
         outgoingLight+=seal*(vec3(.31,.24,.16)*rim+vec3(.14,.08,.05)*smoothstep(.55,.75,r));
         #include <opaque_fragment>
        `,
          );
      }
      const wave = `
        uniform float grazeTime;
        uniform vec4 grip;
        varying vec2 pad;
        // Tangent along the spine. The suction disc lies ahead of the hinge.
        float bendAt(float d) {
          float t=grazeTime;
          float beat=12.1*t+1.25*sin(2.35*t);
          float drive=.34+.66*smoothstep(-.55,.9,sin(2.35*t+.7));
          float swim=.66*drive*sin(beat-7.8*d)+.13*sin(3.1*t-3.*d);
          float brace=.19*sin(4.6*t-5.4*d)+.093*sin(2.1*t-2.7*d);
          brace+=grip.z*3.8*sin(1.7*t-4.*d);
          return smoothstep(0.,.65,d)*mix(swim,brace,grip.x);
        }
      `;
      s.vertexShader =
        wave +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
   #include <begin_vertex>
   float t=grazeTime;
   ${
     oral
       ? `pad=uv;
   float ring=smoothstep(.18,.49,uv.x);
   float contact=1.-smoothstep(.68,.98,uv.x);
   float pressure=grip.y*contact;
   float jaw=grip.y*sin(t*14.)*.038*(1.-ring);
   transformed.x=.451+(position.x-.451)*(1.+jaw+pressure*mix(-.32,.14,ring));
   transformed.z*=1.+pressure*mix(-.06,.13,ring);
   transformed.y=max(0.,position.y-pressure*.0021*ring)+.002*(grip.x-grip.y)*contact;`
       : `
   // Ventral tissues compress against the pane. Leave the caudal peduncle free.
   float breast=smoothstep(-.206,.005,position.x)*(1.-smoothstep(.296,.40,position.x));
   float load=grip.x*(.88+.12*grip.y);
   float depth=breast*load*(.025+.023*(1.-smoothstep(-.05,.178,position.x)));
   transformed.y=max(.00025,position.y-depth*(1.-smoothstep(.055,.182,position.y)));
   float touch=breast*load*(1.-smoothstep(.0005,.009,transformed.y));
   pad=vec2(touch,breast*load*exp(-abs(transformed.y-.006)*265.));
   transformed.z*=1.+.093*breast*load*(1.-smoothstep(.0,.037,transformed.y));
   ${
     paired
       ? `float fan=load*smoothstep(.05,.13,abs(position.z));
    transformed.z*=1.+fan*(.108+.078*grip.y);
    transformed.x-=fan*.018*grip.y;
    float stroke=smoothstep(.065,.15,abs(position.z))*smoothstep(.04,.19,.33-position.x);
    transformed.x+=stroke*.026*sin(8.*t+position.z*4.);
    transformed.y+=stroke*.018*(1.+cos(8.*t+position.z*4.));
    transformed.z+=sign(position.z)*stroke*.017*sin(8.*t);`
       : ""
   }
   // Integrate the centreline instead of stretching the tail sideways.
   float aft=max(0.,.34-position.x);
   float ds=aft/8.;
   vec2 spinePos=vec2(.34,0.);
   for(int i=0;i<8;i++){
     float theta=bendAt((float(i)+.5)*ds);
     spinePos-=ds*vec2(cos(theta),sin(theta));
   }
   float turn=bendAt(aft);
   if(aft>0.) transformed.xz+=spinePos+vec2(-sin(turn),cos(turn))*transformed.z
       -vec2(position.x,transformed.z);
   float follow=smoothstep(.06,.82,.45-position.x);
   transformed.x-=grip.z*follow;
   transformed.y+=grip.z*.22*follow*(1.-follow);
   transformed.y+=grip.x*smoothstep(.41,.81,aft)*(.014+.012*sin(4.6*t-5.*aft));
   transformed.z+=follow*grip.w;
   transformed.z*=1.+.009*sin(5.4*t-2.24)*exp(-110.*pow(abs(position.x-.29),2.));`
   }
   `,
        );
      if (!oral) {
        s.vertexShader = s.vertexShader.replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
           float twist=bendAt(max(0.,.34-position.x));
           objectNormal.xz=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*objectNormal.xz;`,
        );
      }
    }
    mat.onBeforeCompile = bend;
    mat.customProgramCacheKey = () => "graze" + oral + skin + paired;
    if (part.castShadow) {
      part.customDepthMaterial = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
      });
      part.customDepthMaterial.onBeforeCompile = bend;
      part.customDepthMaterial.customProgramCacheKey =
        mat.customProgramCacheKey;
    }
  });
  obj.userData.feed = (t) => {
    clock.value = t;
    if (type === eater) breathe(obj, 5.4 * t);
    feelers.forEach((part, i) => {
      part.rotation.y =
        0.16 * sin(1.67 * t + i * 2.7) + 0.056 * sin(3.5 * t + i);
      part.rotation.z = 0.055 + 0.054 * sin(2.1 * t + i * 3.2);
    });
  };
  return obj;
}

const basis = new T.Matrix4();
function place(obj, { p, f, n, b }, angle) {
  obj.position.copy(p);
  obj.quaternion.setFromRotationMatrix(basis.makeBasis(f, n, b));
  obj.rotateY(angle);
}
export function crawl(obj, route, t) {
  // Reverse only when the foot has come to a stop.
  const phase = (t * 2 * PI) / 126;
  const s = 0.5 - 0.5 * cos(phase);
  const distance = -1.28 + (0.76 * route.length + 1.28) * s;
  const frame = route.frame(Math.max(0, distance / route.length));
  if (distance < 0) {
    frame.p.y -= distance;
    frame.p.x += 0.16 * (1 - cos(3 * distance));
    frame.f.set(0.48 * sin(3 * distance), -1, 0).normalize();
    frame.b.crossVectors(frame.f, frame.n);
  }
  const angle = PI * T.MathUtils.smoothstep(-sin(phase), -0.111, 0.111);
  place(obj, frame, angle);
}

// The lip moves first. While it seals, the trunk takes up the displacement.
// Use an integer number of bites on each pane to avoid a jump at the corners.
function scrape(u, start, seconds, count, grip) {
  const cycles = ((u - start) * count) / seconds;
  const k = Math.floor(cycles),
    a = cycles - k;
  const slide = T.MathUtils.smoothstep(a, 0.06, 0.74);
  const catchUp = T.MathUtils.smoothstep(a, 0.3, 0.98);
  const pressure =
    1 -
    0.91 *
      T.MathUtils.smoothstep(a, 0, 0.19) *
      (1 - T.MathUtils.smoothstep(a, 0.49, 0.72));
  const lag = slide - catchUp;
  grip.set(1, pressure, 0.11 * lag, 0.014 * lag * sin(k * 2.4));
  return start + ((k + slide) * seconds) / count;
}

// Mirror each circuit. The local X axis follows the head and local Y points
// away from the feeding surface. The mouth is the anchor even during turns.
export function wipe(obj, t, index) {
  const time = t * (1 + 0.038 * (index % 4)) + index * 45.836;
  const u = time % 60,
    side = Math.floor(time / 60) % 2 ? -1 : 1;
  const ramp = (a, b) => T.MathUtils.smoothstep(u, a, b);
  const half = PI / 2,
    pane = 4.991,
    zBed = front - 0.3;
  const pulse = sin(time * 1.4) * 0.045;
  const reach = 0.951 * obj.scale.x;
  let p, f, n;
  const grip = (obj.userData.grip ??= new T.Vector4());
  grip.set(0, 0, 0, 0);
  if (u < 14) {
    const v = scrape(u, 0, 14, 36, grip);
    // Finish with a quarter turn in the plane of the glass.
    const speed = 4.58 / (11 + 3 / half);
    const angle = (half * Math.max(0, v - 11)) / 3;
    const r = (3 * speed) / half;
    const a = Math.min(v / 11, 1);
    const rise = 1.11 - r - 0.65;
    const dy = (rise * 6 * a * (1 - a) + 0.32 * PI * sin(4 * PI * a)) / 11;
    p = new V(
      speed * Math.min(v, 11) + r * sin(angle),
      0.65 +
        rise * a * a * (3 - 2 * a) +
        0.16 * sin(2 * PI * a) ** 2 +
        r * (1 - cos(angle)),
      wall,
    );
    f = new V(cos(angle), sin(angle) + dy / speed, 0).normalize();
    n = new V(0, 0, -1);
  } else if (u < 17) {
    grip.x = grip.y = 1 - ramp(14, 14.6) + ramp(16.4, 17);
    // Lift off briefly to clear both panes with the fins.
    const a = ramp(14, 17),
      angle = half * a;
    p = new V(
      4.58 + (pane - 4.58) * (1 - cos(angle)),
      1.11 + 0.12 * sin(PI * a),
      wall - 0.92 * sin(angle),
    );
    n = new V(-sin(angle), 0, -cos(angle));
    // Lead with the head as the fish crosses the corner, then straighten
    // before reattaching. Leave clearance behind for the caudal fin.
    const bank = 0.64 * sin(PI * a) ** 2;
    f = new V(cos(angle) * sin(bank), cos(bank), -sin(angle) * sin(bank));
  } else if (u < 31) {
    const v = scrape(u, 17, 14, 38, grip);
    const angle = PI * Math.min(1, (v - 17) / 6);
    const a = Math.max(0, (v - 23) / 8);
    const r = 0.46;
    const z0 = wall - 0.92;
    const dz = zBed - z0 + 2 * r;
    p = new V(
      pane,
      1.11 + r * sin(angle) - 2.15 * a,
      z0 - r * (1 - cos(angle)) + dz * a * a * (3 - 2 * a),
    );
    f = new V(
      0,
      cos(angle),
      -sin(angle) + (dz * 6 * a * (1 - a)) / 2.15,
    ).normalize();
    n = new V(-1, 0, 0);
  } else if (u < 35) {
    grip.x = grip.y = 1 - ramp(31, 31.7);
    const angle = half * ramp(31, 35);
    const x = pane - 1.29 * sin(angle);
    const descent = angle + 0.28 * sin(2 * angle);
    const y = floor(side * x, zBed) + 0.037;
    p = new V(x, y + (-1.04 - y) * cos(descent), zBed);
    f = new V(-sin(angle), -cos(angle), 0);
    n = new V(-cos(angle), sin(angle), 0);
  } else if (u < 51) {
    // A low excursion over the soil between two grazing stops.
    const a = 0.55 * ramp(35, 51) + 0.45 * ramp(39, 48),
      wiggle = sin(PI * a);
    const x =
      pane -
      1.29 -
      (pane - 1.29 - 0.52) * a +
      wiggle * (0.072 * sin(u * 1.85) + pulse);
    const arc = PI * ramp(39, 48);
    const liftOff = sin(arc) ** 2;
    const z = zBed - 0.32 * liftOff;
    grip.x = 0.76 * (1 - liftOff) * ramp(35, 36) * (1 - ramp(50, 51));
    const y = floor(side * x, z) + 0.037;
    // Follow the substrate under the body as well as under the lips.
    const lift = Math.max(0, floor(side * (x + reach), z) + 0.044 - y);
    const pitch = wiggle * (lift / reach + 0.026 + 0.012 * sin(3 * u));
    const climb = 0.36 * sin(2 * arc) * liftOff;
    p = new V(x, y + 0.52 * liftOff, z);
    f = new V(-1, climb - pitch, -0.18 * sin(2 * arc) * liftOff).normalize();
    n = new V(climb - pitch, 1, 0).normalize();
  } else if (u < 55) {
    const a = ramp(51, 55),
      angle = half * a;
    const y = T.MathUtils.lerp(floor(side * 0.52, zBed) + 0.037, -1.04, a);
    const heading = half * ramp(52, 55);
    p = new V(0.52, y, T.MathUtils.lerp(zBed, wall, a));
    n = new V(0, cos(angle), -sin(angle));
    f = new V(
      -cos(heading),
      sin(heading) * sin(angle),
      sin(heading) * cos(angle),
    );
    grip.x = grip.y = ramp(54.4, 55);
  } else {
    const v = scrape(u, 55, 5, 15, grip) - 55;
    const r = 0.52;
    const speed = (1.69 - r + half * r) / 5;
    const angle = Math.max(0, (speed * v - (1.69 - r)) / r);
    p = new V(
      r * cos(angle),
      -1.04 + Math.min(1.69 - r, speed * v) + r * sin(angle),
      wall,
    );
    f = new V(-sin(angle), cos(angle), 0);
    n = new V(0, 0, -1);
  }
  p.x *= side;
  f.x *= side;
  n.x *= side;
  p.addScaledVector(f, -0.451 * obj.scale.x);
  place(obj, { p, f, n, b: new V().crossVectors(f, n) }, 0);
}
export function residents(scene, assets, fish, wake, algae, surface) {
  const trails = [leafRoute(-1), leafRoute(1)];
  for (const r of trails) {
    r.leaf.userData.decor = "leaves";
    scene.parent.add(r.leaf);
  }
  const turtleId = species.findIndex(([id]) => id === "Turtle");
  const ids = [snail, eater, ...shrimpTypes, turtleId];
  const groups = Object.fromEntries(ids.map((id) => [id, []]));
  const slots = new Set();
  const spawn = shrimpSpawns();
  const wild = species.findIndex(([id]) => id === "WildShrimp");
  function add(type) {
    if (!groups[type]) return fish.add(type);
    const [name, , size] = species[type];
    const o = type === turtleId ? turtle() : grazerModel(
      assets.getObjectByName(species[type][4] ?? name),
      type,
    );
    o.scale.setScalar(size * (1 - 0.06 * (groups[type].length % 3)));
    if (isShrimp(type)) {
      let slot = 0;
      while (slots.has(slot)) slot++;
      slots.add(slot);
      o.userData.slot = slot;
      if (slot !== 1 && slot !== 4) o.userData.spawn = spawn();
      o.userData.spots.value = slot * 0.39;
    }
    if (type === turtleId) swimTurtle(o, 0, groups[type].length);
    groups[type].push(o);
    scene.add(o);
  }
  function remove(type) {
    if (!groups[type]) return fish.remove(type);
    const o = groups[type].pop();
    if (!o) return;
    if (isShrimp(type)) slots.delete(o.userData.slot);
    scene.remove(o);
    o.traverse((part) => {
      part.material?.dispose();
      part.customDepthMaterial?.dispose();
    });
  }
  function tick(t) {
    fish(t);
    groups[turtleId].forEach((o,i) => swimTurtle(o,t,i,surface));
    for (const trail of trails) trail.flutter(wake);
    algae?.begin(t, groups[eater].length + groups[wild].length);
    for (const type of shrimpTypes)
      for (const obj of groups[type]) {
        const slot = obj.userData.slot;
        const roam = () => forage(obj, slot, t, trails);
        if (type === wild && algae) algae.graze(obj, true, slot, roam);
        else roam();
      }
    groups[snail].forEach((obj, i) => {
      const phase = t + 53 + i * 61;
      if (i < 2 && trails[i].leaf.visible) crawl(obj, trails[i], phase);
      else {
        const a = t * 0.064 + i * 2.4;
        const f = new V(-sin(a), cos(a), 0),
          n = new V(0, 0, -1);
        place(
          obj,
          {
            p: new V(
              (((i + 7) % 9) - 4) * 0.82 + 0.44 * cos(a),
              1.55 -
                (Math.floor(Math.max(0, i - 2) / 9) % 6) * 0.58 +
                0.44 * sin(a),
              wall,
            ),
            f,
            n,
            b: new V().crossVectors(f, n),
          },
          0,
        );
      }
      obj.userData.feed(phase);
    });
    let stroke = 0;
    groups[eater].forEach((obj, i) => {
      if (algae) algae.graze(obj, false, i, () => wipe(obj, t, i));
      else wipe(obj, t, i);
      // Only the forward pull offsets the body from its anchored mouth.
      stroke = Math.max(stroke, Math.min(1, obj.userData.grip.z * 18));
      obj.userData.feed(t + i * 13);
    });
    algae?.finish();
    return stroke;
  }
  add(snail);
  add(snail);
  add(eater);
  shrimpTypes.forEach((type, i) => {
    for (let j = 0; j < initialShrimp[i]; j++) add(type);
  });
  function counts() {
    const c = fish.counts();
    for (const id of ids) c[id] = groups[id].length;
    return c;
  }
  return Object.assign(tick, {
    feed: fish.feed,
    foodCount: fish.foodCount,
    add,
    remove,
    counts,
    snapshot: () => ({ ...fish.snapshot(), counts: counts() }),
  });
}

// Macro leaf in specimen coordinates. Keep the midrib under the sole while the
// snail advances slowly; use the same shadow map as the animal.
export function macroLeaf() {
  const g = new T.PlaneGeometry(2.12, 1, 166, 90),
    pos = g.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - 0.18,
      v = pos.getY(i) * 2;
    const w = 0.51 * Math.pow(Math.max(0, cos(((x + 0.18) * PI) / 2.12)), 0.66);
    const vein =
      (0.5 + 0.5 * cos((x - 0.32 * Math.abs(v) + 0.06 * v * v) * 75)) ** 9;
    const edge = Math.abs(v);
    const y =
      -0.007 -
      0.34 * Math.max(0, Math.abs(x) - 0.42) ** 2 -
      w * v * v * (0.22 + 0.07 * sin(11 * x)) +
      0.005 * vein * edge +
      0.005 * Math.exp(-1200 * v * v);
    pos.setXYZ(i, x, y, -w * v);
    const lum =
      0.78 +
      0.18 * cos(x * 4 + v) +
      0.2 * vein +
      0.16 * sin(x * 300 + v * 43) * cos(92 * v + x * 18) +
      0.52 * Math.exp(-800 * v * v);
    colors.push(lum * 0.085, lum * 0.32, lum * 0.011);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const blade = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      side: T.DoubleSide,
    }),
  );
  blade.receiveShadow = true;
  return blade;
}
