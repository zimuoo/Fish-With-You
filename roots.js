import { leafSurface } from "./foliage.js";
import { depthScale, rear } from "./dimensions.js";
import { garden } from "./garden.js";
import { meadow } from "./meadow.js";
import { bottomLight } from "./substrate.js";
import * as T from "three";
export function aquascape(
  scene,
  assets,
  rand,
  floor,
  time,
  transmission,
  wake,
) {
  const pearls = garden(scene, floor, wake, transmission, time);
  meadow(scene, floor, time, transmission, wake);
  const wood = assets.getObjectByName("Bogwood");
  const woodZ = -2.1,
    woodBaseY = 0.14;
  wood.position.set(0, woodBaseY, woodZ);
  wood.material.bumpMap = wood.material.map;
  wood.material.bumpScale = 0.016;
  wood.material.roughness = 0.77;
  // Mix a finer, warped sample into exposed fibres. Fade it out before
  // the grooves become smaller than a pixel in the full-tank view.
  wood.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 rootPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nrootPoint=position;",
      );
    shader.fragmentShader =
      "varying vec3 rootPoint;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      #include <map_fragment>
      vec2 scale = vec2(2.23,2.8);
      vec2 fibreUV = vMapUv*scale + vec2(.37,.13);
      float closeUp = 1.-smoothstep(.004,.022,length(fwidth(fibreUV)));
      float warp = texture2D(map,vMapUv*.72+.18).r;
      fibreUV.y += .028*warp;
      vec3 fibre = texture2D(map,fibreUV).rgb;
      float fissure = 1.-smoothstep(.016,.052,fibre.r);
      float weathering = smoothstep(.026,.119,warp);
      // Object-space weathering is continuous where the fork changes UV islands.
      vec2 chipUV=vec2(rootPoint.x+.51*rootPoint.z,rootPoint.y-.63*rootPoint.z);
      float flakes=texture2D(map,chipUV*.53).r;
      float stain=texture2D(map,chipUV.yx*.18+.1).r;
      float pits=1.-smoothstep(.015,.05,flakes+.13*stain);
      diffuseColor.rgb *= 1.22+closeUp*(1.24*(fibre.r-.08)-.21*fissure*weathering
        +.98*(flakes-.075)-.34*pits);
      diffuseColor.rgb*=mix(vec3(.81,.89,.8),vec3(1.17,1.12,1.03),smoothstep(.035,.15,stain));
      `,
      );
  };
  wood.material.map.anisotropy = 8;
  wood.geometry.computeBoundingBox();
  wood.userData = {
    decor: "wood",
    low: wood.geometry.boundingBox.min.y,
    baseY: woodBaseY,
  };
  moss(wood);
  wood.children.at(-1).userData.decor = "moss";
  scene.add(wood);
  const species = [
    "Hydrocotyle",
    "Rotala",
    "Anubias",
    "Ludwigia",
    "Cryptocoryne",
  ];
  const n = [46, 150, 115, 64, 82];
  const dummy = new T.Object3D();
  for (const [id, name] of species.entries()) {
    for (let v = 0; v < 3; v++) {
      const source = assets.getObjectByName(name + v),
        mat = source.material;
      mat.side = T.DoubleSide;
      mat.roughness = 0.69;
      if (mat.map) mat.map.anisotropy = 8;
      mat.onBeforeCompile = (s) => {
        s.uniforms.time = time;
        s.uniforms.transmission = transmission;
        s.vertexShader =
          "uniform float time; varying vec3 location; varying vec3 bedPoint;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            `
     #include <begin_vertex>
     location=(instanceMatrix*vec4(position,1.)).xyz;
     bedPoint=location;
     transformed.x+=position.y*.025*sin(time*.87+2.7*location.x+location.z+position.y*2.);
     transformed.z+=position.y*.012*cos(time*.54+location.x+location.y);
    `,
          );
        wake.bend(s, ".265*smoothstep(0.,.62,position.y)");
        s.fragmentShader =
          "uniform float transmission; varying vec3 location;\n" +
          s.fragmentShader.replace(
            "#include <color_fragment>",
            `
     #include <color_fragment>
     float lit=.88+.38*smoothstep(-8.0,.82,location.z)+.39*smoothstep(-1.,1.62,location.y);
     if(diffuseColor.g>diffuseColor.r){
       diffuseColor.rgb=vec3(diffuseColor.r*1.15+diffuseColor.g*.18,diffuseColor.g*1.64,diffuseColor.b*.87)*lit;
     }else diffuseColor.rgb*=1.47*lit;
    `,
          );

        s.fragmentShader = s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        outgoingLight=1.-exp(-outgoingLight*vec3(.93,1.15,.98));
        #include <opaque_fragment>
        `,
        );
        bottomLight(s);
        leafSurface(s, "vec2(uv.x,2.*uv.y-1.)", "transmission");
      };
      source.geometry.computeBoundingBox();
      const plants = new T.InstancedMesh(
        source.geometry,
        mat,
        Math.ceil((n[id] - v) / 3),
      );
      // Use identical deformation in the depth and colour passes.
      plants.customDepthMaterial = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
        side: T.DoubleSide,
      });
      plants.customDepthMaterial.onBeforeCompile = mat.onBeforeCompile;
      plants.userData = {
        decor: name,
        rooted: true,
        onWood: id === 2 ? 18 : 0,
        low: wood.userData.low,
        baseY: woodBaseY,
      };
      scene.add(plants);
      for (let j = 0; j < plants.count; j++) {
        let x = rand() * 9.33 - 4.665,
          z = rear + 0.45 + rand() * 3.45,
          k = 0.78 + 0.51 * rand(),
          h = k;
        if (id === 1 || id === 3) {
          if (id === 3) {
            x = rand() < 0.5 ? -4.53 + rand() * 2.45 : 1.45 + rand() * 2.95;
            z = rear + 0.65 + rand() * 3.85;
          }
          h = Math.min(
            2.29 - floor(x, z),
            2.82 + 0.71 * Math.sin(2 * x + 0.46) + rand() * 0.83,
          );
          k = 1.05 + rand() * 0.82;
        }
        if (id === 0) {
          const deep = rand() < 0.48;
          x = rand() < 0.55 ? -3.15 + rand() * 1.95 : 1.85 + rand() * 2.15;
          z = deep ? -4.85 + rand() * 1.95 : -2.35 + rand() * 1.15;
          h = 0.81 + rand() ** 2 * (x < 0 ? 3.09 : 2.12);
          k = 0.84 + rand() * 0.69;
        }
        if (id === 2 || id === 4) {
          z =
            id === 2
              ? -5.4 + rand() * (1.15 * depthScale + 4.4)
              : -6.1 + rand() * (1.05 * depthScale + 5.2);
          h = k * (0.84 + 0.62 * Math.sin(2.4 * x + z) ** 2);
        }
        let y = floor(x, z) - 0.025;
        if (id === 2 && j < 18) {
          // Scatter rhizomes on the upper ridges of the large limbs.
          const { position, normal } = wood.geometry.attributes;
          let index;
          for (let attempt = 0; attempt < 80; attempt++) {
            index = Math.floor(rand() * position.count);
            if (
              normal.getY(index) > 0.39 &&
              position.getZ(index) > -0.7 &&
              position.getY(index) > -1.85
            )
              break;
          }
          x = position.getX(index);
          y = position.getY(index) + woodBaseY - 0.034;
          z = position.getZ(index) + woodZ;
          k = h = 0.28 + rand() * 0.48;
        }
        h = Math.min(h, (2.21 - y) / source.geometry.boundingBox.max.y);
        dummy.position.set(x, y, z);
        dummy.scale.set(k, h, k);
        dummy.rotation.set(0, rand() * 6.28, 0);
        dummy.updateMatrix();
        plants.setMatrixAt(j, dummy.matrix);
        plants.setColorAt(
          j,
          new T.Color(
            0.48 + rand() * 0.66,
            0.54 + rand() * 0.58,
            0.49 + rand() * 0.56,
          ),
        );
      }
    }
  }
  return pearls;
}

// Sample the light-facing bark itself so moss stays attached to the branch.
function moss(wood) {
  let seed = 907;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { position, normal } = wood.geometry.attributes,
    verts = [],
    colors = [];
  const v = new T.Vector3(),
    n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    const patch =
      Math.sin(v.x * 6 + v.y * 3) +
      Math.sin(v.y * 11 - v.z * 5) +
      Math.cos(v.z * 10 + v.x * 3);
    if (n.y < 0.28 || patch < 0.89 || rnd() > 0.26) continue;
    for (let j = 0; j < 6; j++) {
      const h = 0.018 + 0.085 * rnd(),
        a = rnd() * 6.28;
      const dx = 0.047 * Math.cos(a),
        dz = 0.047 * Math.sin(a);
      const base = v.clone().addScaledVector(n, -0.007);
      const green = 0.16 + rnd() * 0.31;
      // Joined shoots with small alternating, tapered leaflets along the axis.
      const curl = Math.sin(7 * a + base.x * 9);
      for (let k = 0; k < 6; k++) {
        const u = k / 6,
          sign = k % 2 ? 1 : -1;
        const x = base.x + dx * u + curl * dz * u * u * 0.32,
          y = base.y + h * u,
          z = base.z + dz * u - curl * dx * u * u * 0.32;
        const ex = x + (dx + curl * dz * (2 * u + 1 / 6) * 0.32) / 6,
          ey = y + h / 6,
          ez = z + (dz - curl * dx * (2 * u + 1 / 6) * 0.32) / 6;
        const spread = sign * (0.47 - 0.28 * u);
        const tx = x + dx * 0.24 + dz * spread,
          ty = y + h * (0.29 + 0.12 * u),
          tz = z + dz * 0.24 - dx * spread;
        const sx = dz * 0.058,
          sz = -dx * 0.058;
        verts.push(
          x - sx,
          y,
          z - sz,
          x + sx,
          y,
          z + sz,
          ex,
          ey,
          ez,
          x,
          y,
          z,
          ex + dz * spread * 0.31,
          ey,
          ez - dx * spread * 0.31,
          tx,
          ty,
          tz,
        );
        const c = green * (0.26 + 0.74 * u);
        for (const f of [0.51, 0.52, 0.79, 0.65, 0.94, 1.42])
          colors.push((0.16 + 0.11 * u) * c * f, c * f, 0.062 * c * f);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  wood.add(
    new T.Mesh(
      g,
      new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
    ),
  );
}
