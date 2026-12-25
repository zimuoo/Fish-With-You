import { lampHeight, halfEmitter, halfDepth } from "./lamp.js";
import { front, depth } from "./dimensions.js";
import * as T from "three";
import { outlet } from "./pump.js";

export const waterline = 2.53;
const resolution = 20,
  cols = 10 * resolution + 1,
  rows = depth * resolution + 1;
const step = 1 / 60;
export function waterSurface(scene) {
  const geometry = new T.PlaneGeometry(10, depth, cols - 1, rows - 1).rotateX(
    -Math.PI / 2,
  );
  const { position, normal } = geometry.attributes;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { lightLevel: { value: 1 } },
    vertexShader: `
     varying vec3 point;
     varying vec3 slope;
     void main(){
       point=(modelMatrix*vec4(position,1.)).xyz;
       slope=normal;
       gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
     }`,
    fragmentShader: `
     varying vec3 point;
     varying vec3 slope;
     uniform float lightLevel;
     void main(){
       vec3 N=normalize(slope), V=normalize(cameraPosition-point);
       float grazing=pow(1.-abs(dot(V,N)),4.);
       vec3 ray=reflect(-V,N);
       // Distance to the LED strip in reflection space.
       vec3 hit=point+ray*(${lampHeight}-point.y)/max(.015,ray.y);
       vec2 margin=vec2(${halfEmitter},${halfDepth})-abs(hit.xz);
       vec2 blur=clamp(fwidth(hit.xz),vec2(.035),vec2(.21));
       vec2 mask=smoothstep(-blur,blur,margin);
       float strip=step(.0,ray.y)*mask.x*mask.y*(.55+.45*grazing);
       float shine=clamp(length(N.xz)*2.7+N.z*1.1,0.,1.);
       float edge=1.-smoothstep(0.,.029,min(5.-abs(point.x),${front.toFixed(1)}-abs(point.z)));
       float glint=clamp(.83*strip+.74*pow(shine,2.)+.4*edge,0.,1.);
       vec3 tint=mix(vec3(.025,.103,.116),vec3(.34,.70,.72),.25*grazing+.62*shine);
       tint=mix(tint,vec3(.83,.99,1.),glint);
       gl_FragColor=vec4(tint*mix(vec3(.09,.23,.65),vec3(1.),lightLevel),min(.92,.10+.16*grazing+.65*glint+.14*shine));
       #include <colorspace_fragment>
     }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.position.y = waterline;
  mesh.name = "水面";
  mesh.renderOrder = 6;
  scene.add(mesh);
  const h = new Float32Array(cols * rows),
    v = h.slice(),
    jet = h.slice();
  for (let i = 0; i < jet.length; i++) {
    const d = outlet.x - position.getX(i);
    const lateral = position.getZ(i) - outlet.z - 0.16 * d;
    jet[i] =
      d < 0
        ? 0
        : Math.min(1, d * 2) *
          Math.exp(-d * 0.52 - (lateral / (0.48 + 0.14 * d)) ** 2);
  }
  function disturb(x, z, radius, strength) {
    const cx = (x + 5) * resolution,
      cz = (z + front) * resolution,
      r = radius * resolution;
    for (
      let j = Math.max(0, Math.floor(cz - 2 * r));
      j <= Math.min(rows - 1, cz + 2 * r);
      j++
    )
      for (
        let i = Math.max(0, Math.floor(cx - 2 * r));
        i <= Math.min(cols - 1, cx + 2 * r);
        i++
      ) {
        const d = ((i - cx) ** 2 + (j - cz) ** 2) / (r * r);
        v[j * cols + i] += strength * (1 - d) * Math.exp(-d);
      }
  }
  // Fixed time steps keep the wave speed independent of rendering frame rate.
  let last = 0,
    remaining = 0,
    clock = 0;
  function update(t, flow, light = 1) {
    material.uniforms.lightLevel.value = light;
    remaining += Math.min(0.1, Math.max(0, t - last));
    last = t;
    if (remaining < step) return;
    while (remaining >= step) {
      clock += step;
      remaining -= step;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const k = j * cols + i;
          const lap =
            h[i ? k - 1 : k] +
            h[i < cols - 1 ? k + 1 : k] +
            h[j ? k - cols : k] +
            h[j < rows - 1 ? k + cols : k] -
            4 * h[k];
          v[k] = 0.974 * v[k] + 0.275 * lap;
          if (flow > 0.001 && jet[k] > 0.001) {
            const phase =
              clock * 9.8 +
              i * 0.32 +
              0.64 * Math.sin(j * 0.23 + clock * 1.6) +
              0.48 * Math.cos(i * 0.21 - clock * 2.3);
            v[k] +=
              flow *
              0.00064 *
              jet[k] *
              (Math.sin(phase + j * 0.16) +
                0.68 * Math.sin(clock * 14.9 + i * 0.49 - j * 0.24) +
                0.42 * Math.cos(clock * 7.3 + i * 0.19 + j * 0.18));
          }
        }
      for (let k = 0; k < h.length; k++) h[k] = 0.998 * h[k] + v[k];
    }
    for (let k = 0; k < h.length; k++)
      position.setY(k, 0.066 * Math.tanh(h[k] / 0.066));
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        normal.setXYZ(
          k,
          (position.getY(i ? k - 1 : k) -
            position.getY(i < cols - 1 ? k + 1 : k)) *
            resolution *
            0.5,
          1,
          (position.getY(j ? k - cols : k) -
            position.getY(j < rows - 1 ? k + cols : k)) *
            resolution *
            0.5,
        );
      }
    position.needsUpdate = normal.needsUpdate = true;
  }
  // Bilinear sample of the rendered grid, including the wave-height limiter.
  function heightAt(x, z) {
    const u = T.MathUtils.clamp((x + 5) * resolution, 0, cols - 1.001);
    const v = T.MathUtils.clamp((z + front) * resolution, 0, rows - 1.001);
    const i = Math.floor(u),
      j = Math.floor(v),
      k = j * cols + i;
    const row = (index) =>
      T.MathUtils.lerp(position.getY(index), position.getY(index + 1), u - i);
    return waterline + T.MathUtils.lerp(row(k), row(k + cols), v - j);
  }
  return { update, disturb, mesh, heightAt };
}
