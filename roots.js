import { depthScale } from "./dimensions.js";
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
  garden(scene, floor, wake, transmission);
  meadow(scene, floor, time, transmission, wake);
  const wood = assets.getObjectByName("Bogwood");
  wood.position.set(0, 0, 0);
  wood.material.bumpMap = wood.material.map;
  wood.material.bumpScale = 0.009;
  wood.material.map.anisotropy = 8;
  moss(wood);
  scene.add(wood);
  const species = [
    "Hydrocotyle",
    "Rotala",
    "Anubias",
    "Ludwigia",
    "Cryptocoryne",
  ];
  const n = [28, 93, 80, 36, 46];
  const dummy = new T.Object3D();
  for (const [id, name] of species.entries()) {
    for (let v = 0; v < 3; v++) {
      const source = assets.getObjectByName(name + v),
        mat = source.material;
      mat.side = T.DoubleSide;
      mat.roughness = 0.56;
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
          s.fragmentShader
            .replace(
              "#include <color_fragment>",
              `
     #include <color_fragment>
     float lit=.85+.42*smoothstep(-1.7,.82,location.z)+.39*smoothstep(-1.,1.62,location.y);
     if(diffuseColor.g>diffuseColor.r){
       diffuseColor.rgb=vec3(diffuseColor.r*1.15+diffuseColor.g*.18,diffuseColor.g*1.86,diffuseColor.b*.87)*lit;
     }else diffuseColor.rgb*=1.47*lit;
    `,
            )
            .replace(
              "#include <emissivemap_fragment>",
              `
     totalEmissiveRadiance+=transmission*diffuseColor.rgb*(.24+.16*smoothstep(-.9,1.,location.z));
    `,
            );
        s.fragmentShader = s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        outgoingLight=1.-exp(-outgoingLight*vec3(.93,1.15,.98));
        #include <opaque_fragment>
        `,
        );
        bottomLight(s, time);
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
      scene.add(plants);
      for (let j = 0; j < plants.count; j++) {
        let x = rand() * 9.33 - 4.665,
          z = depthScale * (rand() * 0.65 - 1.64),
          k = 0.78 + 0.51 * rand(),
          h = k;
        if (id === 1 || id === 3) {
          if (id === 3)
            x = rand() < 0.5 ? -4.53 + rand() * 2.39 : 1.4 + rand() * 1.48;
          h = Math.min(
            2.29 - floor(x, z),
            2.82 + 0.71 * Math.sin(2 * x + 0.46) + rand() * 0.83,
          );
          k = 1.05 + rand() * 0.82;
        }
        if (id === 0) {
          x = rand() < 0.59 ? -2.84 + rand() * 1.56 : 2.23 + rand() * 1.49;
          z = -0.11 + rand() * 0.49;
          h = 0.81 + rand() ** 2 * (x < 0 ? 3.09 : 2.12);
          k = 0.84 + rand() * 0.69;
        }
        if (id === 2 || id === 4) {
          z = depthScale * (-0.87 + rand() * 1.77);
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
          y = position.getY(index) - 0.034;
          z = position.getZ(index);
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
      for (let k = 0; k < 5; k++) {
        const u = k / 5,
          sign = k % 2 ? 1 : -1;
        const x = base.x + dx * u,
          y = base.y + h * u,
          z = base.z + dz * u;
        const tip = 0.016 * (1 - 0.56 * u);
        verts.push(
          x - 0.005,
          y,
          z,
          x + 0.005,
          y,
          z + 0.004,
          x + dx * 0.21 + tip * sign,
          y + h * 0.36,
          z + dz * 0.25 + tip,
        );
        const c = green * (0.12 + 0.88 * u);
        colors.push(
          0.19 * c,
          c,
          0.052 * c,
          0.19 * c,
          c,
          0.052 * c,
          0.31 * c,
          1.48 * c,
          0.064 * c,
        );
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
