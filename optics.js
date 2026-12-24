import { front } from "./dimensions.js";
import { waterline } from "./surface.js";
import { pumpCurrent } from "./pump.js";
import * as T from "three";

// Small air pockets released in short bursts from the substrate.
export function bubbles(scene, floor, surface) {
  const current = new T.Vector3();
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
 varying vec3 n;
 varying vec3 eye;
 void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 n=normalMatrix*normal;eye=-p.xyz;gl_Position=projectionMatrix*p;
 }`,
    fragmentShader: `
 varying vec3 n;
 varying vec3 eye;
 void main(){
 vec3 N=normalize(n);
 float edge=pow(1.-abs(dot(N,normalize(eye))),1.35);
 float glint=pow(max(0.,dot(N,normalize(vec3(-.35,.54,.77)))),56.);
 float band=pow(max(0.,dot(N,normalize(vec3(.23,-.82,.49)))),15.);
 gl_FragColor=vec4(mix(vec3(.39,.74,.88),vec3(1.),glint+.46*band),.023+edge*.89+glint+.41*band);
 #include <colorspace_fragment>
 }`,
  });
  const geometry = new T.SphereGeometry(1, 20, 14);
  const burst = Array.from({ length: 6 }, () => {
    const orb = new T.Mesh(geometry, material);
    orb.visible = false;
    scene.add(orb);
    return { orb, start: Infinity };
  });
  let next = 1.1;
  return (t, visible, flow = 0) => {
    if (t >= next) {
      next = t + 8 + Math.random() * 9;
      const x = Math.random() * 6.8 - 3.4,
        z = front - 0.54 + Math.random() * 0.32;
      const count = 2 + Math.floor(5 * Math.random());
      burst.forEach((b, i) => {
        const size = 0.016 + 0.026 * Math.random();
        Object.assign(b, {
          start: i < count ? t + i * 0.213 : Infinity,
          x,
          z,
          y: floor(x, z),
          size,
          dx: 0,
          dz: 0,
          lastAge: 0,
          popped: false,
          speed: 0.73 + size * 18,
        });
      });
    }
    for (const bubble of burst) {
      const { orb, start, x, z, y, size, speed } = bubble;
      const age = t - start;
      if (bubble.popped || age < 0 || age > 7) {
        orb.visible = false;
        continue;
      }
      const h = y + speed * (age - 0.16 * (1 - Math.exp(-age * 6)));
      const dt = Math.min(0.08, age - bubble.lastAge);
      bubble.lastAge = age;
      pumpCurrent(x + bubble.dx, h, z + bubble.dz, current);
      bubble.dx += flow * dt * current.x;
      bubble.dz += flow * dt * current.z;
      const radius = size * (1 + 0.065 * age);
      bubble.popped = h + radius >= waterline;
      orb.visible = visible && !bubble.popped;
      orb.position.set(
        x + 0.065 * Math.sin(age * 4 + start) + 0.012 * age + bubble.dx,
        h,
        z + bubble.dz + 0.04 * Math.cos(age * 5),
      );
      orb.scale.setScalar(radius);
      if (visible && bubble.popped)
        surface?.disturb(
          orb.position.x,
          orb.position.z,
          0.081 + radius,
          0.019 + 0.54 * radius,
        );
    }
  };
}
