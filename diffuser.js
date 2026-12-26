import * as T from "three";
import { pumpCurrent } from "./pump.js";
import { waterline } from "./surface.js";

const x = 4.32,
  y = -0.95,
  z = -2.95;
const key = "aquarium.co2";
const tau = 2 * Math.PI;

// Curved highlights from the overhead strip, a dark inner rim and a second
// reflection on the bore keep the hollow tube readable against moving leaves.
function glass(light, bore) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { light, bore: { value: bore } },
    vertexShader: `
    varying vec3 N,V;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);

      N=mat3(modelMatrix)*normal;
      V=cameraPosition-world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader: `
    varying vec3 N,V;
    uniform float light,bore;
    void main(){
      vec3 n=normalize(N),v=normalize(V),r=reflect(-v,n);
      float edge=pow(1.-abs(dot(n,v)),1.85);
      float side=pow(max(0.,1.-abs(r.x+.76)),22.)*.63+
                 pow(max(0.,1.-abs(r.x-.58)),52.)*.38;
      float top=smoothstep(.72,.99,r.y);
      float spec=min(1.,(top+1.54*side)*(.72+.28*r.z));
      float rim=smoothstep(.04,.43,edge);
      vec3 tint=mix(vec3(.018,.073,.09),vec3(.47,.88,.99),rim);
      tint=mix(tint,vec3(.92,1.,1.),spec);
      float alpha=(.078+.67*rim+1.12*spec)*bore;
      gl_FragColor=vec4(tint*light,min(.92,alpha));
      #include <colorspace_fragment>
    }`,
  });
}

function hardware(group, light) {
  const shell = glass(light, 1),
    inner = glass(light, 0.53);
  function add(geo, mat, px = 0, py = 0, pz = 0) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(px, py, pz);
    obj.renderOrder = mat === inner ? 1 : mat === shell ? 2 : 0;
    group.add(obj);
    return obj;
  }
  const path = new T.CurvePath();
  let last = new T.Vector3(x, y - 0.19, z);
  function line(px, py, pz = z) {
    const end = new T.Vector3(px, py, pz);
    path.add(new T.LineCurve3(last, end));
    last = end;
  }
  function bend(radius, sign) {
    const end = last.clone().add(new T.Vector3(2 * radius, 0, 0));
    const delta = new T.Vector3(0, (sign * radius * 4) / 3, 0);
    path.add(
      new T.CubicBezierCurve3(
        last,
        last.clone().add(delta),
        end.clone().add(delta),
        end,
      ),
    );
    last = end;
  }
  line(x, y - 0.32);
  bend(0.28, -1);
  line(4.88, 2.795);
  bend(0.125, 1);
  line(5.13, 2.02);
  for (const [r, mat] of [
    [0.043, shell],
    [0.03, inner],
  ])
    add(new T.TubeGeometry(path, 260, r, 20), mat);
  // A soft supply line on the dry side runs to the rear of the cabinet.
  const hose = new T.CatmullRomCurve3(
    [
      [5.13, 2.15, z],
      [5.13, 1.66, z],
      [5.14, 0.64, z-.03],
      [5.14, -1.94, z-.08],
      [5.14, -2.73, z-.58],
      [5.12, -2.89, z-2.13],
      [5.12, -2.89, z-3.95],
    ].map((p) => new T.Vector3(...p)),
  );
  add(new T.TubeGeometry(hose, 70, 0.056, 16), inner);
  function lathe(list, mat, cx = x, cy = y) {
    return add(
      new T.LatheGeometry(
        list.map((p) => new T.Vector2(...p)),
        64,
      ),
      mat,
      cx,
      cy,
      z,
    );
  }
  lathe(
    [
      [0.04, -0.22],
      [0.05, -0.185],
      [0.105, -0.17],
      [0.162, -0.146],
      [0.183, -0.107],
      [0.184, -0.046],
      [0.19, -0.038],
      [0.19, -0.027],
      [0.18, -0.02],
      [0.165, -0.028],
      [0.164, -0.101],
      [0.147, -0.126],
      [0.04, -0.16],
    ],
    shell,
  );
  lathe(
    [
      [0.056, -0.026],
      [0.062, -0.01],
      [0.064, 0.004],
      [0.057, 0.015],
      [0.04, 0.013],
    ],
    shell,
    5.13,
    2.15,
  );
  const ceramic = new T.MeshStandardMaterial({
    color: 0xee9974,
    roughness: 0.94,
  });
  ceramic.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      vec3 pore=floor(ceramicPoint*370.);
      float grain=fract(sin(dot(pore,vec3(12.3,94.2,47.1)))*4321.);
      diffuseColor.rgb*=.82+.32*grain;
    `,
    );
    s.vertexShader =
      "varying vec3 ceramicPoint;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nceramicPoint=position;",
      );
    s.fragmentShader = "varying vec3 ceramicPoint;\n" + s.fragmentShader;
  };
  lathe(
    [
      [0, -0.063],
      [0.167, -0.063],
      [0.184, -0.052],
      [0.186, -0.012],
      [0.181, -0.003],
      [0.167, 0],
      [0, 0],
    ],
    ceramic,
  );
  for (const [r, h] of [
    [0.173, -0.126],
    [0.185, -0.055],
    [0.05, -0.19],
  ]) {
    const lip = add(new T.TorusGeometry(r, 0.006, 10, 64), shell, x, y + h, z);
    lip.rotation.x = Math.PI / 2;
  }
}

// Integrate small gas pockets in the same world-space flow as the pump.
// Each particle has its own terminal speed and dissolution time.
export function diffuser(scene, light) {
  const group = new T.Group();
  group.name = "玻璃 CO₂ 细化器";
  scene.add(group);
  hardware(group, light);
  const n = 2100;
  const geo = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const sizes = new T.BufferAttribute(new Float32Array(n), 1).setUsage(
    T.DynamicDrawUsage,
  );
  geo.setAttribute("position", positions);
  geo.setAttribute("radius", sizes);
  const dots = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { light, height: { value: 800 } },
      vertexShader: `
      attribute float radius;
      uniform float height;
      varying float coverage;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float d=radius*height*projectionMatrix[1][1]/max(.1,-mv.z);
        gl_PointSize=max(1.6,d);
        coverage=min(1.,d/1.6);
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader: `
      uniform float light;
      varying float coverage;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float d=length(p);
        if(d>1.)discard;
        float rim=smoothstep(.38,.86,d);
        float glint=exp(-12.*dot(p+vec2(.29,.42),p+vec2(.29,.42)));
        float a=(.31+.46*rim+.64*glint)*(1.-smoothstep(.84,1.,d));
        gl_FragColor=vec4(vec3(.78,.92,1.)*light,a*coverage);
        #include <colorspace_fragment>
      }`,
    }),
  );
  dots.name = "CO₂ 微泡";
  dots.renderOrder = 3;
  dots.frustumCulled = false;
  const viewport = new T.Vector2();
  dots.onBeforeRender = (renderer) => {
    dots.material.uniforms.height.value =
      renderer.getDrawingBufferSize(viewport).y;
  };
  group.add(dots);
  let enabled = true,
    last = 0;
  try {
    enabled = localStorage.getItem(key) !== "off";
  } catch {}
  const current = new T.Vector3();
  const bubbles = Array.from({ length: n }, () => ({
    p: new T.Vector3(),
    age: -1,
  }));
  function spawn(b) {
    const theta = tau * Math.random(),
      r = 0.159 * Math.sqrt(Math.random());
    b.p.set(x + r * Math.cos(theta), y + 0.004, z + r * Math.sin(theta));
    b.age = 0;
    b.phase = Math.random() * tau;
    b.r = 0.003 + Math.random() ** 2 * 0.0057;
    b.lifetime = 1.55 + Math.random() * 3.3 + 175 * b.r;
    b.speed = 0.29 + 51 * b.r;
  }
  function move(b, dt, t, power) {
    const p = b.p;
    pumpCurrent(p.x, p.y, p.z, current);
    const spread = 0.035 + 0.038 * b.age;
    p.x +=
      dt *
      (current.x * power * 0.83 +
        spread * Math.sin(b.phase + t * 0.95) +
        0.026 * Math.sin(b.phase + 11 * t));
    p.z +=
      dt * (current.z * power * 0.83 + spread * Math.cos(b.phase + t * 0.73));
    p.y +=
      dt * (b.speed + power * current.y + 0.04 * Math.cos(t * 4 + b.phase));
    b.age += dt;
    if (b.age >= b.lifetime || p.y + b.r >= waterline || p.x > 4.965)
      b.age = -1;
  }
  function set(value) {
    enabled = value;
    try {
      localStorage.setItem(key, value ? "on" : "off");
    } catch {}
  }
  let first = true,
    emission = 0;
  function tick(t, flow) {
    const dt = Math.min(0.08, Math.max(0, t - last));
    last = t;
    if (!first && !dt) return;
    // Limit each frame's release, including after the valve has been closed.
    emission = enabled ? (emission % 1) + dt * 520 : 0;
    for (let i = 0; i < n; i++) {
      const b = bubbles[i];
      if (first && enabled) {
        spawn(b);
        const age =
          Math.random() * Math.min(b.lifetime, (waterline - y) / b.speed);
        for (let j = 0; j < 16 && b.age >= 0; j++)
          move(b, age / 16, t - age + (j * age) / 16, flow);
      } else if (b.age >= 0) move(b, dt, t, flow);
      else if (emission >= 1) {
        spawn(b);
        emission--;
      }
      const p = b.p;
      positions.setXYZ(i, p.x, p.y, p.z);
      sizes.setX(
        i,
        b.age < 0
          ? 0
          : b.r *
              Math.sqrt(1 - b.age / b.lifetime) *
              Math.min(1, (waterline - p.y) * 8),
      );
    }
    first = false;
    sizes.needsUpdate = positions.needsUpdate = true;
  }
  return {
    tick,
    set,
    get enabled() {
      return enabled;
    },
    focus: new T.Vector3(x + 0.14, y + 0.18, z),
  };
}
