import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const plantedHidden = [
  "wood",
  "carpet",
  "understory",
  "stems",
  "green",
  "red",
  "Rotala",
  "Ludwigia",
  "leaves",
  "Hydrocotyle",
  "Anubias",
  "Cryptocoryne",
];

function buildScenic(file, label, extraSetup) {
  return (redraw, wake, time, scenicLight, onProgress) => {
    const group = new T.Group();
    // Soil can be removed before the asynchronous model load completes.
    const groundCover = [];
    let soilVisible = true;
    group.userData.setSoil = (visible) => {
      soilVisible = visible;
      for (const mesh of groundCover) mesh.visible = visible;
    };
    const status = document.createElement("div");
    status.setAttribute("role", "status");
    status.style.cssText =
      "position:fixed;top:46%;width:100%;text-align:center;pointer-events:none";
    status.textContent = `正在载入${label}…`;
    if (!onProgress) document.body.append(status);
    group.userData.setActive = (active) => {
      status.hidden = !active;
    };
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    group.userData.ready = loader
      .loadAsync(import.meta.env.BASE_URL + file, onProgress)
      .then(({ scene }) => {
        setFoliageDetail(scene);
        scene.traverse((o) => {
          if (!o.isMesh) return;
          if (o.name.startsWith("庭院")) {
            groundCover.push(o);
            o.visible = soilVisible;
          }
          o.castShadow = o.receiveShadow = true;
          o.material.side = T.DoubleSide;
          if (o.material.name.startsWith("摩崖")) {
            // Boolean faces have no slope tint. Keep the recessed walls dark
            // and vary the worn pigment by position, even when the camera moves.
            const m = o.material;
            m.vertexColors = false;
            const seal = m.name.endsWith("朱印");
            m.customProgramCacheKey = () => (seal ? "seal" : "carving");
            m.onBeforeCompile = (shader) => {
              shader.vertexShader =
                "varying vec3 cutPoint;\n" +
                shader.vertexShader.replace(
                  "#include <begin_vertex>",
                  "#include <begin_vertex>\n cutPoint=(modelMatrix*vec4(position,1.)).xyz;",
                );
              shader.fragmentShader =
                "varying vec3 cutPoint;\n" +
                shader.fragmentShader.replace(
                  "#include <color_fragment>",
                  `
                #include <color_fragment>
                vec2 grain=floor(cutPoint.zy*390.);
                float pit=fract(sin(dot(grain,vec2(17.23,37.71)))*24839.);
                diffuseColor.rgb*=.74+.31*pit+.08*sin(93.*cutPoint.z+57.*cutPoint.y);
                ${
                  seal
                    ? `
                  vec2 edge=abs(cutPoint.zy+vec2(6.85,1.218));
                  float border=abs(max(edge.x,edge.y)-.09);
                  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.64,.33),(.9-.23*pit)*(1.-smoothstep(.001,.004,border)));
                `
                    : ""
                }
              `,
                );
            };
          }
          if (o.name.includes("灯芯") || o.material.name === "灯芯") {
            o.material = o.material.clone();
            o.material.emissive.set(0xffa93d);
            o.material.emissiveIntensity = 1.35;
          }
          if (o.name.includes("殿窗暖光") || o.material.name === "殿窗暖光") {
            o.material = o.material.clone();
            o.material.emissive.set(0xd97d22);
            o.material.emissiveIntensity = 0.55;
          }
          if (o.name.includes("金檐灯带") || o.material.name === "金檐灯带") {
            o.material = o.material.clone();
            o.material.emissive.set(0xe8952a);
            o.material.emissiveIntensity = 0.72;
          }
          // Compensate for the grazing overhead light on the vermilion facade.
          if (o.material.name === "丹墙")
            o.material.color.multiply(new T.Color(1.62, 1.55, 1.05));
          const needle = /^(雪松针叶|山林针叶)/.test(o.material.name);
          // Meshopt can coalesce the two identical needle materials. The
          // instance holder, like its parent branch, identifies the location.
          const forest = o.name.startsWith("山林");
          if (needle) o.material.side = T.FrontSide;
          if (o.material.name === "林下岩层") {
            o.material.bumpMap = o.material.map;
            o.material.bumpScale = 0.014;
          }
          if (
            o.material.name.startsWith("林冠") ||
            o.material.name === "苔藓"
          ) {
            o.material = o.material.clone();
            o.material.color.multiply(new T.Color(1.48, 2.12, 1.05));
          }
          const terrain = o.material.name === "山体岩层";
          if (forest || terrain) {
            // Use distance along the valley so nearby ridges retain contrast.
            o.material = o.material.clone();
            if (terrain) {
              o.material.bumpMap = o.material.map;
              o.material.bumpScale = 0.017;
            }
            o.material.onBeforeCompile = (shader) => {
              shader.vertexShader =
                "varying float valley;\n" +
                shader.vertexShader.replace(
                  "#include <project_vertex>",
                  `
                vec4 valleyPoint = vec4(transformed, 1.);
                #ifdef USE_INSTANCING
                  valleyPoint = instanceMatrix * valleyPoint;
                #endif
                valley = smoothstep(3.5, 8.55, -(modelMatrix * valleyPoint).z);
                #include <project_vertex>
              `,
                );
              shader.fragmentShader =
                "varying float valley;\n" +
                shader.fragmentShader.replace(
                  "#include <opaque_fragment>",
                  `
                // Only the terrain encodes patches of grass in its vertex tint.
                #if defined(USE_COLOR) && ${terrain ? "1" : "0"}
                  float grass=smoothstep(.018,.18,vColor.g-vColor.r);
                  outgoingLight*=mix(vec3(1.),vec3(1.58,2.42,.92),grass);
                #endif
                float brightness=clamp(dot(outgoingLight,vec3(.35,1.2,.25)),0.,1.);
                outgoingLight=mix(outgoingLight,vec3(.19,.32,.39)*(.34+brightness),.23*valley*valley);
                #include <opaque_fragment>
              `,
                );
            };
          }
          const rosette = o.material.name.startsWith("椒草");
          const wood =
            o.material.name === "雪松裂皮" ||
            o.material.name.startsWith("云林枝叶");
          if (wake && (rosette || needle || wood)) {
            // A twig and its needles must move by exactly the same world
            // offset where they meet. Anchor the gate trees at the soil.
            const weight = rosette
              ? "0.14*smoothstep(-1.88,-1.65,bedPoint.y)"
              : forest
                ? "0.19"
                : "0.24*smoothstep(-1.45,1.55,bedPoint.y)";
            const oldCompile = o.material.onBeforeCompile;
            const material = (o.material = o.material.clone());
            const previous = forest ? oldCompile : null;
            const bend = (shader) => wake.bend(shader, weight, true);
            material.onBeforeCompile = (shader) => {
              bend(shader);
              previous?.(shader);
            };
            material.customProgramCacheKey = () => "cedar" + weight;
            const shadow = (o.customDepthMaterial = new T.MeshDepthMaterial({
              depthPacking: T.RGBADepthPacking,
              map: material.map,
              alphaTest: material.alphaTest,
              side: T.DoubleSide,
            }));
            shadow.onBeforeCompile = bend;
            shadow.customProgramCacheKey = material.customProgramCacheKey;
          }
          if (o.material.map) o.material.map.anisotropy = 8;
        });
        group.add(scene);
        valleyClouds(group, time, scenicLight?.transmission);
        extraSetup?.(group, time);
        scenicLight?.install(scene, file);
        status.remove();
        delete group.userData.setActive;
        redraw();
      });
    group.userData.ready.catch(() => {
      status.textContent = `${label}模型加载失败，请刷新重试`;
    });
    return group;
  };
}

// All distances use solid geometry. Fine sprays and secondary leaves have a separate
// instanced mesh, so they need not be drawn once individual leaves are
// too small to distinguish. Stagger the three variants at each tree.
function setFoliageDetail(scene) {
  const detail = [];
  scene.traverse((o) => {
    if (o.isInstancedMesh && o.name.endsWith("_detail")) detail.push(o);
  });
  for (const mesh of detail) {
    const lod = new T.LOD();
    mesh.computeBoundingSphere();
    lod.position.copy(mesh.boundingSphere.center).applyMatrix4(mesh.matrix);
    mesh.parent.add(lod);
    mesh.position.sub(lod.position);
    const variant = Number(mesh.name.match(/(\d)_detail$/)?.[1] ?? 0) % 3;
    const distance = mesh.name.startsWith("山林") ? 4 : 5.6;
    lod.addLevel(mesh, 0);
    lod.addLevel(new T.Group(), distance + variant * 1.1, 0.09);
  }
}

const lingshan = buildScenic("lingshan.glb", "灵山寺");
const lingyin = buildScenic("lingyin.glb", "灵隐寺", (group) => {
  // The pair of square lanterns illuminates the shadows under the gateway
  // and picks out the raised bronze work beside the east-hand side door.
  for (const x of [-0.614, 0.614]) {
    const lantern = new T.PointLight(0xffdb9a, 0.53, 1.85, 1.55);
    lantern.position.set(x, -0.68, -1.204);
    group.add(lantern);
  }
  group.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.name.startsWith("双檐铜香炉") && m.metalness > 0) m.metalness *= 0.68;
    if (
      /^山门 · (金地|旧漆|榫木|黛瓦)|^塔身 · |^双檐铜香炉|灵鹫山/.test(
        m.name,
      ) &&
      m.map
    ) {
      m.bumpMap = m.map;
      m.bumpScale = m.name.startsWith("灵鹫山") ? 0.0032 : 0.0013;
    }
  });
});
const laojunshan = buildScenic("laojunshan.glb", "老君山", (group) => {
  group.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.name === "山体岩层") m.bumpScale = 0.029;
    if (m.name.startsWith("庭院") && m.map) {
      m.bumpMap = m.map;
      m.bumpScale = 0.005;
    }
    if (m.name.startsWith("山门 · ") && m.map) {
      m.bumpMap = m.map;
      m.bumpScale = 0.003;
    }
  });
  // Even, soft warm golden uplighting across the Golden Summit (no harsh close-up hotspot).
  const summitLight = new T.PointLight(0xffcf82, 1.35, 10.5, 1.4);
  summitLight.position.set(0, 3.65, -4.65);
  group.add(summitLight);
  for (const x of [-2.85, 2.85]) {
    const sideGlow = new T.PointLight(0xffc268, 0.95, 6.5, 1.5);
    sideGlow.position.set(x, 2.55, -4.15);
    group.add(sideGlow);
  }
});

export const landscapes = [
  { id: "fish", title: "沉木草缸" },
  {
    id: "lingshan",
    title: "信阳 · 灵山寺",
    build: lingshan,
    hidden: plantedHidden,
  },
  {
    id: "laojunshan",
    title: "洛阳 · 老君山",
    build: laojunshan,
    hidden: plantedHidden,
  },
  {
    id: "lingyin",
    title: "杭州 · 灵隐寺",
    build: lingyin,
    hidden: plantedHidden,
  },
];

// Overlapping banks of mist. Depth testing keeps the stonework in front
// of distant wisps, and the aquarium clock freezes drift when paused.
function valleyClouds(group, time, transmission) {
  const material = new T.ShaderMaterial({
    uniforms: { seconds: time, dayLight: transmission ?? { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
    varying vec3 p;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `
    uniform float seconds;
    uniform float dayLight;
    varying vec3 p;
    float hash(vec2 a){
      vec3 b=fract(a.xyx*vec3(.1031,.103,.0973));
      b+=dot(b,b.yzx+33.33);
      return fract((b.x+b.y)*b.z);
    }
    float noise2d(vec2 a){
      vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float t=seconds*.039;
      vec2 uv=vec2(p.x-t,p.y*3.1)+p.z*vec2(1.78,2.76);
      float n=.51*noise2d(uv)+.28*noise2d(uv*2.3+t*.4)+.14*noise2d(uv*5.2)+.07*noise2d(uv*10.);
      float h=p.y-1.05+.21*p.x+.18*sin(p.x*2.+p.z+t)+.54*(n-.5);
      float a=exp(-h*h*6.)*(1.-smoothstep(1.45,3.1,abs(p.x)));
      vec3 mist=mix(vec3(.02,.068,.165),vec3(.77,.92,1.),dayLight);
      gl_FragColor=vec4(mist,.26*a*smoothstep(.21,.76,n));
      #include <colorspace_fragment>
    }`,
  });
  material.forceSinglePass = true;
  const shape = new T.PlaneGeometry(6.4, 2.85, 24, 1);
  for (let i = 0; i < 7; i++) {
    const layer = new T.Mesh(shape, material);
    layer.position.set(0, 1.05, -4.5 - i * 0.38);
    layer.rotation.x = -0.24 + 0.16 * (i % 4);
    group.add(layer);
  }
}
