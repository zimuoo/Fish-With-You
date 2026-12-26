import { floor } from "./substrate.js";
import * as T from "three";
import { front, tankDepth, tankCenter } from "./dimensions.js";

const key = "aquarium.algae.1";
const V = T.Vector3;
function field(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y);
  const hash = (a, b) =>
    T.MathUtils.euclideanModulo(Math.sin(a * 153.31 + b * 37.14) * 4711.39, 1);
  const mix = T.MathUtils.lerp,
    u = smooth(x - i, 0, 1),
    v = smooth(y - j, 0, 1);
  return mix(
    mix(hash(i, j), hash(i + 1, j), u),
    mix(hash(i, j + 1), hash(i + 1, j + 1), u),
    v,
  );
}
const { sin, cos, abs } = Math;
const smooth = T.MathUtils.smoothstep;
// Positions are fixed to the glass. U follows the pane, V points up.
function pane(scene, side, light) {
  const width = side ? tankDepth : 10,
    height = 4.6;
  const nx = Math.round(width * 20),
    ny = Math.round(height * 20);
  const data = new Uint8Array(nx * ny);
  const map = new T.DataTexture(data, nx, ny, T.RedFormat);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.unpackAlignment = 1;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: {
      film: { value: map },
      light,
      scale: { value: new T.Vector2(width, height) },
    },
    vertexShader: `
    varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
    varying vec2 st;
    uniform sampler2D film;
    uniform float light;
    uniform vec2 scale;
    float hash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);
      return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 p){
      vec2 cell=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
                 mix(hash(cell+vec2(0,1)),hash(cell+1.),f.x),f.y);
    }
    // Antialiased green spot colonies: dark attachment ring, pale centre.
    float spots(vec2 p, float amount){
      vec2 cell=floor(p);
      vec2 q=fract(p)-.5+.43*(vec2(hash(cell+9.),hash(cell-5.))-.5);
      float radius=(.09+.19*hash(cell+21.))*smoothstep(.02,.47,amount);
      float d=length(q);
      float aa=clamp(fwidth(d),.012,.23);
      float core=.67+.33*smoothstep(.0,radius+.001,d);
      return core*(1.-smoothstep(radius-aa,radius+aa,d))*smoothstep(.48,.92,hash(cell)+amount*.32);
    }
    void main(){
      float density=texture2D(film,st).r;

      vec2 p=st*scale;
      float dust=noise(p*92.);
      float haze=noise(p*vec2(6.,3.1)+.4*dust);
      float grain=noise(p*31.+haze*1.7);
      float strands=noise(p*vec2(103.,14.)+grain*1.4);
      float fleck=spots(p*14.,density)+.65*spots(p*31.+.31,density);
      if(density<.004)discard;
      float filmDepth=density*(.31+.47*haze+.29*grain);
      float moss=smoothstep(.42,.9,density*.65+grain*.22+strands*.24+dust*.12);
      float amber=smoothstep(.37,.83,noise(p*1.85)+.32*(1.-st.y)-.43*density);
      vec3 tint=mix(vec3(.038,.091,.009),vec3(.159,.109,.032),amber);
      tint=mix(tint,vec3(.073,.167,.012),moss)*(.57+.82*dust);
      tint=mix(tint,vec3(.018,.078,.005),min(fleck,1.));
      float alpha=filmDepth*.55+density*(.54*fleck+.39*moss);
      gl_FragColor=vec4(tint*light,min(.91,alpha));
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), material);
  mesh.name = "缸壁藻层";
  mesh.visible = false;
  mesh.renderOrder = 7;
  mesh.position.set(side * 4.997, 0.15, side ? tankCenter : front - 0.003);
  mesh.rotation.y = (side * Math.PI) / 2;
  scene.add(mesh);
  const cells = [];
  const normal = new V(-side, 0, side ? 0 : -1);
  // Fixed, continuous variations in exposure and deposited nutrients, not
  // radial patches. Each cell remains attached to one point on the pane.
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const y = ((j + 0.5) / ny - 0.5) * height + 0.15;
      const u = ((i + 0.5) / nx - 0.5) * width;
      const p = new V(
        side ? side * 4.991 : u,
        y,
        side ? tankCenter - side * u : front - 0.007,
      );
      const bed = y - floor(p.x, p.z);
      const border = width * 0.5 - abs(u);
      if (bed < 0.045 || border < 0.055 || y > 2.39) continue;
      const a = u + side * 17.9;
      const warp = field(a * 2, y * 2) - 0.5;
      const broad = field(a * 0.76 + warp, y * 0.94 + 0.38 * warp);
      const veins = field(3.2 * a + warp, 2 * y + 0.4 * broad);
      const grain = field(12 * a, 11 * y);
      const rim = Math.max(
        Math.exp(-border * 3.4),
        Math.exp(-bed * 3.8),
        0.74 * Math.exp(-(2.42 - y) * 6),
      );
      const exposure =
        0.53 * broad +
        0.29 * veins +
        0.18 * grain +
        0.52 * rim +
        0.085 * side * side;
      const cap = smooth(exposure, 0.36, 0.89) * (0.6 + 0.4 * grain);
      if (cap < 0.06) continue;
      const start = T.MathUtils.clamp(
        0.88 - 0.82 * exposure + 0.13 * warp,
        0.045,
        0.78,
      );
      cells.push({ p, cap, start, index: i + j * nx, value: 0 });
    }
  return { mesh, map, cells, normal, side, claims: [] };
}

export function createAlgae(scene, light) {
  let storage;
  const clock = Date.now;
  const panes = [0, -1, 1].map((side) => pane(scene, side, light));
  const total = panes.reduce(
    (sum, pane) => sum + pane.cells.reduce((n, c) => n + c.cap, 0),
    0,
  );
  let enabled = false,
    hours = 72,
    paused = false,
    progress = 0,
    last = 0,
    mass = 0,
    feeding = 0,
    cleaners = 0;
  let notify = () => {},
    nextReport = 0,
    stamp = clock(),
    checkpoint = stamp,
    dirty = true,
    edible = false;
  const cells = panes.flatMap((p) => p.cells);
  // Integrate real time independently of render speed. A changed duration
  // affects only future growth. Recolonisation starts at the grazed density.
  function advance(now, force = false) {
    const elapsed = Math.max(0, now - stamp);
    if (!force && elapsed < 5000) return;
    stamp = now;
    if (paused || !enabled || !elapsed) return;
    const delta = elapsed / (hours * 3600000);
    const previous = progress;
    progress = Math.min(1, progress + delta);
    for (const c of cells) {
      const active = delta - Math.max(0, c.start - previous);
      if (active > 0)
        c.value = Math.min(c.cap, c.value + (c.cap * active) / (1 - c.start));
    }
    dirty = true;
  }
  try {
    storage = globalThis.window?.localStorage;
    const state = JSON.parse(storage?.getItem(key) ?? "null");
    enabled = state?.enabled === true;
    if (validHours(state?.hours)) hours = state.hours;
    if (
      state?.version === 2 &&
      Number.isFinite(state.at) &&
      state.progress >= 0 &&
      state.progress <= 1
    ) {
      const raw = atob(state.film);
      if (raw.length === cells.length * 2) {
        for (let i = 0; i < cells.length; i++) {
          cells[i].value = Math.min(
            cells[i].cap,
            (raw.charCodeAt(i * 2) * 256 + raw.charCodeAt(i * 2 + 1)) / 65535,
          );
        }
        progress = state.progress;
        if (!state.paused) stamp = state.at;
        advance(clock(), true);
      }
    }
  } catch {}
  function validHours(h) {
    return Number.isInteger(h) && h >= 6 && h <= 168 && h % 6 === 0;
  }
  function report() {
    notify({ coverage: Math.round((mass / total) * 100), cleaners, feeding });
  }
  function save() {
    if (!storage) return;
    advance(clock(), true);
    checkpoint = stamp;
    try {
      const bytes = new Uint8Array(cells.length * 2);
      const view = new DataView(bytes.buffer);
      for (let i = 0; i < cells.length; i++)
        view.setUint16(2 * i, Math.round(cells[i].value * 65535));
      let film = "";
      for (let i = 0; i < bytes.length; i += 8192)
        film += String.fromCharCode(...bytes.subarray(i, i + 8192));
      storage.setItem(
        key,
        JSON.stringify({
          version: 2,
          enabled,
          hours,
          progress,
          paused,
          at: stamp,
          film: btoa(film),
        }),
      );
    } catch {}
  }
  function flush() {
    if (!dirty) return;
    dirty = false;
    mass = 0;
    edible = false;
    for (const pane of panes) {
      let sum = 0;
      const bytes = pane.map.image.data;
      for (const c of pane.cells) {
        sum += c.value;
        if (c.value >= (enabled ? 0.14 : 0.001)) edible = true;
        bytes[c.index] = Math.round(255 * c.value);
      }
      mass += sum;
      pane.mesh.visible = sum > 0.001;
      pane.map.needsUpdate = true;
    }
  }
  flush();
  const workers = new WeakMap();
  let dt = 0;
  function begin(t, count) {
    if (count !== cleaners) nextReport = 0;
    cleaners = count;
    feeding = 0;
    dt = Math.min(0.08, Math.max(0, t - last));
    last = t;
    advance(clock());
    for (const p of panes) p.claims.length = 0;
  }
  function finish() {
    flush();
    if (last >= nextReport) {
      report();
      nextReport = last + 0.3;
    }
    if ((enabled || mass > 0) && clock() - checkpoint >= 30000) save();
  }
  // Search in world units. Nearby unclaimed food beats crossing the tank,
  // and established trails stay attractive until the mouth clears them.
  function find(w, small) {
    let best = null,
      score = -Infinity;
    for (const pane of panes) {
      for (const cell of pane.cells) {
        if (cell.value < (enabled ? 0.14 : 0.001)) continue;
        let cost = w.mouth.distanceTo(cell.p);
        for (const other of pane.claims)
          if (cell.p.distanceToSquared(other) < (small ? 0.11 : 0.4))
            cost += 1.8;
        const merit =
          cell.value * (small ? 0.28 : 0.53) -
          cost +
          (pane === w.pane ? 0.42 : 0);
        if (merit > score) {
          best = { cell, pane };
          score = merit;
        }
      }
    }
    return best;
  }
  const axis = new V(),
    cross = new V(),
    basis = new T.Matrix4(),
    goal = new T.Quaternion(),
    position = new V();
  const forward = new V(1, 0, 0);
  function graze(obj, small, index, roam) {
    let w = workers.get(obj);
    if (!w && !edible) {
      roam();
      return;
    }
    if (!w) {
      w = {
        mouth: obj.position.clone(),
        next: 0,
        angle: 0,
        phase: index * 1.27,

        attached: false,
      };
      if (!find(w, small)) {
        roam();
        return;
      }
      workers.set(obj, w);
    }
    if (
      (w.attached && last >= w.next) ||
      w.returning ||
      !w.target ||
      w.target.value <= 0.0001
    ) {
      const choice = find(w, small);
      if (!choice) {
        const old = obj.position.clone(),
          q = obj.quaternion.clone();
        roam();
        if (!w.returning) {
          w.returning = {
            old,
            q,
            start: last,
            seconds: Math.max(
              1.4,
              old.distanceTo(obj.position) / (small ? 0.71 : 1.18),
            ),
          };
        }
        const back = w.returning;
        const blend = smooth(last - back.start, 0, back.seconds);
        obj.position.lerp(back.old, 1 - blend);
        obj.quaternion.slerp(back.q, 1 - blend);
        if (!small) obj.userData.grip.multiplyScalar(blend);
        if (blend >= 1) workers.delete(obj);
        return;
      }
      if (w.pane !== choice.pane || w.returning) {
        w.attached = false;
        w.returning = null;
        w.pane = choice.pane;
        w.mouth.copy(obj.position);
        w.angle = choice.cell.p.y > 0 ? 1.28 : -1.28;
      }
      w.target = choice.cell;
      w.next = last + (small ? 0.43 : 0.33);
    }
    const { pane, target, mouth } = w;
    pane.claims.push(target.p);
    const normal = pane.normal;
    const delta = axis.subVectors(target.p, mouth);
    const distance = delta.length();
    const reach = (small ? 0.29 : 0.451) * obj.scale.x;
    const phase = last * (small ? 4.7 : 2.57) + w.phase;
    const beat = phase - Math.floor(phase);
    const pull = smooth(beat, 0.04, 0.68) - smooth(beat, 0.31, 0.98);
    const speed = small ? 0.26 : 0.62;
    if (w.attached) {
      // Limit lateral travel and pivot around the mouth, not the body centre.
      const step = dt * speed * (0.24 + 1.52 * sin(Math.PI * beat) ** 2);
      if (distance > 0)
        mouth.addScaledVector(delta, Math.min(1, step / distance));
    }
    const contact = w.attached ? mouth : target.p;
    // Keep the tail clear of the substrate and the pane edges.
    const u = pane.side ? -pane.side * (contact.z - tankCenter) : contact.x;
    const halfPane = pane.side ? tankDepth / 2 : 5;
    const dir = pane.side ? halfPane - 0.8 : 4.7;
    const resting = T.MathUtils.clamp(
      contact.y * 0.64 + sin(last * 0.71 + w.phase) * 0.38,
      -1.24,
      1.24,
    );
    const reverse = u < -dir + 0.95;
    let angle = reverse ? Math.PI - resting : resting;
    if (w.attached && distance > (small ? 0.115 : 0.25)) {
      const dx = pane.side ? -pane.side * delta.z : delta.x;
      const heading = Math.atan2(delta.y, dx);
      const tail = small ? 0.15 : 1.04;
      if (
        abs(u - tail * cos(heading)) < halfPane - 0.09 &&
        contact.y - tail * sin(heading) > -1.88 &&
        contact.y - tail * sin(heading) < 2.36
      )
        angle = heading;
    }
    w.angle += T.MathUtils.clamp(
      Math.atan2(sin(angle - w.angle), cos(angle - w.angle)),
      -dt * 1.6,
      dt * 1.6,
    );
    const f = forward.set(
      pane.side ? 0 : cos(w.angle),
      sin(w.angle),
      -pane.side * cos(w.angle),
    );
    goal.setFromRotationMatrix(
      basis.makeBasis(f, normal, cross.crossVectors(f, normal)),
    );
    position.copy(contact).addScaledVector(f, -reach);
    if (small) position.addScaledVector(normal, 0.027);
    if (!w.attached) {
      const d = obj.position.distanceTo(position);
      const step = dt * (small ? 0.68 : 1.04);
      obj.position.lerp(position, d ? Math.min(1, step / d) : 1);
      obj.quaternion.rotateTowards(goal, dt * 2.6);
      if (d <= step + 0.001 && obj.quaternion.angleTo(goal) < 0.025) {
        w.attached = true;
        mouth.copy(target.p);
      }
    } else {
      obj.position.copy(position);
      obj.quaternion.copy(goal);
    }
    if (small) obj.userData.feed(last + index * 1.7, w.attached ? 0.96 : 0.48);
    else {
      const grip = (obj.userData.grip ??= new T.Vector4());
      if (w.attached && distance < 0.19)
        grip.set(1, 1 - 1.5 * pull, 0.11 * pull, 0.006 * pull * sin(phase));
      else grip.set(w.attached ? 1 : 0, w.attached ? 1 : 0, 0, 0);
    }
    if (!w.attached || !dt) return;
    const radius = small ? 0.109 : 0.216;
    const bite =
      dt * (small ? 2.1 : 3.2) * (0.26 + 1.48 * sin(Math.PI * beat) ** 2);
    let eating = false;
    for (const c of pane.cells) {
      if (!c.value) continue;
      const d = c.p.distanceToSquared(mouth) / (radius * radius);
      if (d >= 1) continue;
      c.value = Math.max(0, c.value - bite * (1 - d));
      if (c.value < 0.001) c.value = 0;
      dirty = true;
      eating = true;
    }
    if (eating) feeding++;
  }
  return {
    begin,
    graze,
    finish,
    get density() {
      return mass / total;
    },
    get enabled() {
      return enabled;
    },
    get hours() {
      return hours;
    },
    save,
    setPaused(v) {
      if (paused === v) return;
      advance(clock(), true);
      paused = v;
      if (enabled || mass) save();
    },
    setEnabled(v) {
      advance(clock(), true);
      enabled = v;
      dirty = true;
      flush();
      save();
      report();
    },
    setHours(h) {
      if (!validHours(h)) return;
      advance(clock(), true);
      hours = h;
      save();
    },
    subscribe(fn) {
      notify = fn;
      report();
    },
  };
}
