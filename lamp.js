import { lampZ, frontLampZ } from "./dimensions.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const lampHeight = 5.14;
export const lingyinLampHeight = 7.35;
export const halfEmitter = 4.12;
export const halfDepth = 0.32;

// The water is built before the lights and fish can be added at any time.
// Keep a single live shader uniform per tank regardless of creation order.
const heights = new WeakMap();
export function lampHeightUniform(object) {
  while (object.parent && !object.isScene) object = object.parent;
  if (!heights.has(object)) heights.set(object, { value: lampHeight });
  return heights.get(object);
}

export function aquariumLamp(scene) {
  const height = lampHeightUniform(scene);
  RectAreaLightUniformsLib.init();
  const fixture = new T.Group();
  fixture.name = "双侧夹持式草缸灯";
  scene.add(fixture);
  const metal = (color, metalness = 0.48) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness: 0.34,
    });
  const shell = metal(0x465258),
    rail = metal(0xabb9bf, 0.55);
  const trim = metal(0x20282c, 0.26),
    pad = metal(0x101619, 0.04);
  const batches = new Map();
  function piece(mat, geometry, x, y, z) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geometry.translate(x, y, z));
  }
  function block(mat, w, h, d, x, y, z, r = 0.012) {
    piece(mat, new RoundedBoxGeometry(w, h, d, 2, r), x, y, z);
  }
  function rod(mat, a, b, radius) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const dir = end.clone().sub(start);
    const tube = new T.CylinderGeometry(radius, radius, dir.length(), 20);
    tube.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
    piece(mat, tube.toNonIndexed(), ...start.lerp(end, 0.5).toArray());
  }
  const y = lampHeight;
  const sleeveTop = 3.68;
  block(shell, 8.58, 0.135, 0.83, 0, y + 0.092, 0, 0.039);
  block(trim, 8.46, 0.032, 0.742, 0, y + 0.024, 0);
  // Extruded cooling ribs and the fine chamfer on the front and rear lips.
  for (let j = -5; j <= 5; j++)
    block(shell, 8.39, 0.038, 0.033, 0, y + 0.169, j * 0.064);
  for (const s of [-1, 1]) {
    block(rail, 8.51, 0.009, 0.012, 0, y + 0.059, s * 0.414, 0.004);
    block(trim, 0.094, 0.153, 0.84, s * 4.294, y + 0.09, 0, 0.027);
    // The glass edge is at x = ±5, y = 2.8125. The saddle rests on a gasket.
    block(pad, 0.112, 0.019, 0.88, 5 * s, 2.822, 0, 0.005);
    block(shell, 0.194, 0.07, 0.92, 5 * s, 2.866, 0, 0.019);
    for (const face of [-1, 1]) {
      block(trim, 0.056, 0.215, 0.87, (5 + 0.066 * face) * s, 2.75, 0);
      block(pad, 0.025, 0.164, 0.78, (5 + 0.025 * face) * s, 2.745, 0, 0.006);
    }
    for (const z of [-0.253, 0.253]) {
      // Captive steel uprights, diagonal shoulders and telescoping rails.
      block(trim, 0.133, 0.069, 0.131, s * 5, 2.916, z);
      rod(rail, [5 * s, 2.917, z], [5 * s, y - 0.13, z], 0.035);
      rod(trim, [5 * s, 2.917, z], [5 * s, sleeveTop, z], 0.048);
      rod(rail, [5 * s, y - 0.13, z], [4.85 * s, y + 0.089, z], 0.036);
      rod(rail, [4.855 * s, y + 0.089, z], [4.306 * s, y + 0.089, z], 0.036);
      piece(
        rail,
        new T.SphereGeometry(0.036, 16, 12).toNonIndexed(),
        4.85 * s,
        y + 0.089,
        z,
      );
      rod(shell, [4.47 * s, y + 0.089, z], [4.327 * s, y + 0.089, z], 0.052);
      rod(rail, [5.09 * s, 2.748, z], [5.153 * s, 2.748, z], 0.048);
      rod(trim, [5.152 * s, 2.748, z], [5.156 * s, 2.748, z], 0.024);
    }
  }
  const hardware = [];
  for (const [mat, parts] of batches) {
    const geometry = mergeGeometries(parts);
    fixture.add(new T.Mesh(geometry, mat));
    if (mat !== pad) {
      const { position } = geometry.attributes;
      const baseY = new Float32Array(position.count);
      for (let i = 0; i < position.count; i++) baseY[i] = position.getY(i);
      hardware.push({ geometry, baseY });
    }
    parts.forEach((p) => p.dispose());
  }

  // Light wells under a frosted cover. Suppress the LED pitch when the
  // camera is grazing the face and a whole row is smaller than one pixel.
  const face = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color() } },
    vertexShader: `
      varying vec2 panel;
      void main() {
        panel=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 panel;
      uniform vec3 tint;
      void main(){
        vec2 p=panel/vec2(${halfEmitter},${halfDepth});
        vec2 pitch=panel/vec2(.145,.154);
        vec2 modulation=cos(6.2831853*pitch)*(1.-smoothstep(.22,.85,fwidth(pitch)));
        float transmission=(1.-.54*smoothstep(.957,1.,abs(p.x)))*
          (1.-.38*smoothstep(.72,1.,abs(p.y)));
        float lens=.885+.084*modulation.x+.095*modulation.y;
        vec3 colour=mix(vec3(.84,.93,1.),vec3(1.13,1.,.88),1.-abs(p.y));
        gl_FragColor=vec4(tint*colour*lens*transmission,1.);
        #include <colorspace_fragment>
      }`,
  });
  const diffuser = new T.Mesh(
    new RoundedBoxGeometry(2 * halfEmitter, 0.036, 2 * halfDepth, 3, 0.017),
    face,
  );
  diffuser.position.y = y + 0.014;
  fixture.add(diffuser);
  const area = new T.RectAreaLight(
    0xfff6e9,
    4.2,
    2 * halfEmitter,
    2 * halfDepth,
  );
  area.position.y = y - 0.005;
  area.rotation.x = -Math.PI / 2;
  fixture.add(area);
  // A short optical halo at the diffuser lip, feathered at both end caps.
  const spill = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { tint: { value: new T.Color() } },
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform vec3 tint;
      void main(){
        float x=abs(st.x-.5)*2.;
        float d=abs(st.y-.5)*2.;
        float falloff=exp(-8.*d)+.16*exp(-3.5*d);
        float edge=1.-smoothstep(.927,1.,x);
        gl_FragColor=vec4(tint,edge*falloff*.26);
        #include <colorspace_fragment>
      }`,
  });
  for (const s of [-1, 1]) {
    const glow = new T.Mesh(new T.PlaneGeometry(8.53, 0.45), spill);
    glow.position.set(0, y + 0.002, s * 0.323);
    glow.rotation.y = s < 0 ? Math.PI : 0;
    fixture.add(glow);
  }
  function mode(night) {
    area.intensity = night ? 0.46 : 3.82;
    area.color.set(night ? 0x518dff : 0xfff6e9);
    forward.color.copy(area.color);
    forward.intensity = area.intensity;
    face.uniforms.tint.value.set(night ? 0x639cff : 0xf4fcff);
    spill.uniforms.tint.value.set(night ? 0x254885 : 0xc4eaff);
  }
  fixture.position.z = lampZ;
  const second = fixture.clone();
  second.position.z = frontLampZ;
  const forward = second.children.find((o) => o.isRectAreaLight);
  scene.add(second);
  const emitters = [fixture, second].flatMap((lamp) =>
    lamp.children
      .filter(
        (o) => o.isRectAreaLight || o.material === face || o.material === spill,
      )
      .map((o) => [o, o.position.y]),
  );
  mode.setLingyin = (enabled) => {
    const target = enabled ? lingyinLampHeight : lampHeight;
    if (height.value === target) return;
    height.value = target;
    const lift = target - lampHeight;
    // Both fixtures share the same batches. Only the straight inner tubes
    // span this gap, so their top rings stay joined to the rigid shoulders.
    const cut = (sleeveTop + lampHeight) / 2;
    for (const { geometry, baseY } of hardware) {
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i++)
        if (baseY[i] > cut) position.setY(i, baseY[i] + lift);
      position.needsUpdate = true;
      geometry.boundingBox = geometry.boundingSphere = null;
    }
    for (const [part, baseY] of emitters) part.position.y = baseY + lift;
  };
  mode(false);
  return mode;
}
