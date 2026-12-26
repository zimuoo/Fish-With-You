import * as T from "three";
import { frontLampZ, lampZ } from "./dimensions.js";
import { lampHeight, lingyinLampHeight, halfEmitter } from "./lamp.js";
// The two LED strips give a steady wash. Water animation stays on the
// surface and never modulates the lighting on submerged architecture.
const definitions = `
varying vec3 scenicPoint;
uniform float dayLight;
uniform float stoneLights;
`;

const lighting = T.ShaderChunk.lights_fragment_begin
  .replace(
    "getDirectionalLightInfo( directionalLight, directLight );",
    `
    getDirectionalLightInfo( directionalLight, directLight );
    #if UNROLLED_LOOP_INDEX == 0
      directLight.color *= mix(vec3(.62,.77,1.18),vec3(1.03,1.01,.97),dayLight)
                         * scenicPower;
    #else
      directLight.color *= mix(vec3(.55,.86,1.35),vec3(.86,.89,.94),dayLight)
                         * .93;
    #endif
  `,
  )
  .replace(
    "rectAreaLight = rectAreaLights[ i ];",
    `
    rectAreaLight = rectAreaLights[ i ];
    rectAreaLight.color *= 1.55;
  `,
  );

// Baked fixture positions in model coordinates. Evaluate only in the nearby
// volume, so the seven storeys don't require 42 additional point lights.
const valleyNight = `
  float dusk=1.-dayLight;
  vec3 tower=scenicPoint-vec3(-2.78,3.595,-7.76);
  if (dusk>0. && tower.y>-.52 && dot(tower.xz,tower.xz)<1.44) {
    float radius=length(tower.xz);
    float rel=tower.y;
    // Fold the six sides onto a single window plane.
    vec2 q=abs(tower.xz);
    float outward=max(q.y,dot(q,vec2(.8660254,.5)));
    float acrossBay=sqrt(max(0.,dot(q,q)-outward*outward));
    float h=rel<.45?.24:rel<.78?.61:rel<1.10?.933:
            rel<1.4?1.237:rel<1.69?1.531:rel<1.97?1.808:2.097;
    float r=.316-.061*h;
    vec3 v=vec3(acrossBay,outward-r,rel-h);
    float bounce=exp(-dot(v,v*vec3(59.,76.,65.)));
    float spill=exp(-8.*radius*radius-13.*(rel-.13)*(rel-.13));
    float rimLight=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
    float finial=smoothstep(2.27,2.48,rel);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*dusk*(
       vec3(1.,.46,.145)*(bounce*(.94-.68*facing.y)+.86*spill
                    +metalnessFactor*(.36+.82*finial)*(.72+rimLight))
       + vec3(.072,.12,.21)*(.45+rimLight+max(0.,facing.y)));
  }
  // Diffuse pools from the gateway lanterns, the main hall and the terraces.
  if (dusk>0. && scenicPoint.y<2.9) {
    vec3 side=vec3(bay,scenicPoint.yz);
    vec3 foot=side-vec3(.61,-1.22,-.26);
    vec3 high=side-vec3(.46,1.4,-6.27);
    vec3 low=side-vec3(.87,-.57,-2.22);
    vec3 boughs=side-vec3(1.72,.56,-2.52);
    float warmBounce=.38*exp(-dot(foot,foot*vec3(1.9,2.6,1.56)))+
       .43*exp(-dot(high,high*vec3(1.63,1.72,.94)))+
       .38*exp(-dot(low,low*vec3(2.48,3.18,4.6)))+
       .27*exp(-dot(boughs,boughs*vec3(2.24,1.38,1.38)));
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.47,.14)*dusk*warmBounce;
    // Light grazing across the bank picks out the east-facing relief edges.
    if (scenicPoint.x< -2.) {
      vec3 bank=scenicPoint-vec3(-3.44,-.66,.07);
      float lateral=dot(bank,vec3(.83,0.,-.558));
      float depth=dot(bank,vec3(.558,0.,.83));
      float reach=exp(-.59*lateral*lateral-2.8*bank.y*bank.y-4.7*depth*depth);
      reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.58,.36,.136)*
          max(0.,dot(facing,vec3(.89,.34,.30)))*dusk*reach;
    }
  }
`;

// _BLADE travels with each folded lamina. Fine forks disappear once their
// separation is below a pixel, without darkening the distant tree crowns.
function veinDetail(shader) {
  shader.vertexShader =
    "attribute vec3 _blade; varying vec3 lamina;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
      #include <begin_vertex>
      lamina=_blade;
    `,
    );
  shader.fragmentShader =
    "varying vec3 lamina;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      vec2 leafUV=lamina.xy;
      float span=max(.0001,length(leafUV));
      float texelSize=length(fwidth(leafUV));
      if(abs(lamina.z)>.5 && texelSize<.054) {
        float ribs;
        float width;
        float midrib=0.;
        if(lamina.z>0.) {
          // Fan veins diverge from the stalk and bifurcate outwards.
          float ray=atan(leafUV.y,max(leafUV.x,.0001));
          ribs=ray*7.6+.06*sin(ray*15.+span*13.);
          width=texelSize*7.6/span;
        } else {
          midrib=1.-smoothstep(.002,.006+texelSize,abs(leafUV.y));
          ribs=(leafUV.x-.69*abs(leafUV.y)-1.1*leafUV.y*leafUV.y)*10.;
          width=texelSize*12.;
        }
        vec2 dist=abs(fract(ribs*vec2(1.,2.)+.5)-.5);
        vec2 lines=(1.-smoothstep(vec2(.011),.077+width*vec2(1.,2.),dist))
            *(1.-smoothstep(vec2(.18),vec2(.53),width*vec2(1.,2.)));
        float ridges=lines.x*.31+lines.y*.14*smoothstep(.18,.56,span)+midrib*.46;
        float mottling=sin(leafUV.x*48.+sin(leafUV.y*35.))*sin(leafUV.y*61.+sin(leafUV.x*42.));
        diffuseColor.rgb*=1.+(ridges*vec3(.82,1.,.62)+.056*mottling)
          *(1.-smoothstep(.018,.054,texelSize));
      }
    `,
    );
}

function lightSurface(material, transmission, stoneLights, file, broadleaf) {
  const laojun = file === "laojunshan.glb";
  const lingyin = file === "lingyin.glb";
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const leaf = /^(雪松针叶|山林针叶|林冠|苔藓|椒草|云林枝叶)/.test(
    material.name,
  );
  material.customProgramCacheKey = () =>
    key + "-scenic-" + file + "-" + leaf + "-" + broadleaf;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    if (broadleaf) veinDetail(shader);
    shader.uniforms.dayLight = transmission;
    shader.uniforms.stoneLights = stoneLights;
    shader.vertexShader =
      "varying vec3 scenicPoint;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        vec4 litPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          litPoint=instanceMatrix*litPoint;
        #endif
        scenicPoint=(modelMatrix*litPoint).xyz;
        #include <project_vertex>
        `,
      );
    shader.fragmentShader =
      definitions +
      shader.fragmentShader
        .replace(
          "#include <lights_fragment_begin>",
          `
        float dx=max(0.,abs(scenicPoint.x)-${halfEmitter});
        float dzFront=scenicPoint.z-(${frontLampZ});
        float dzRear=scenicPoint.z-(${lampZ});
        float falloff=1.+.12*dx*dx+${lingyin ? ".031" : ".06"}*pow(max(0.,${lingyin ? lingyinLampHeight : lampHeight}-scenicPoint.y),2.);
        float aFront=1./(falloff+.49*dzFront*dzFront);
        float aRear=1./(falloff+.49*dzRear*dzRear);
        float scenicPower=.66+1.08*(aFront+aRear);
        ${lighting}
      `,
        )
        .replace(
          "#include <lights_fragment_end>",
          `
        #include <lights_fragment_end>
        vec3 facing=inverseTransformDirection(normal,viewMatrix);
        // The cold moonlight leaves room for light from the doorways.
        reflectedLight.indirectDiffuse*=mix(vec3(.48,.77,1.25),vec3(.81,.87,.89),dayLight);
        ${
          leaf && lingyin
            ? `
          float through=.16+.44*max(0.,-facing.y);
          float glancing=1.-abs(dot(normal,normalize(vViewPosition)));
          reflectedLight.directDiffuse+=diffuseColor.rgb*
            (through+.32*glancing*glancing)*(aFront+aRear)
            *mix(vec3(.12,.29,.58),vec3(1.2,1.19,.64),dayLight);
        `
            : leaf
              ? `
          float translucent=.13+.37*abs(facing.y);
          reflectedLight.directDiffuse+=diffuseColor.rgb*translucent*(aFront+aRear)
              *mix(vec3(.1,.28,.62),vec3(1.28,1.13,.62),dayLight)
              *.83;
        `
              : ""
        }
        // A short wash from under the eaves catches the raised lettering.
        // The top of each roof stays in cool light above the fixtures.
        float bay=abs(scenicPoint.x);
        float fascia=${lingyin ? ".04" : laojun ? "mix(.79,.22,smoothstep(1.1,1.4,bay))" : "mix(.86,.74,smoothstep(1.,1.45,bay))"};
        vec2 across=scenicPoint.yz-vec2(fascia,${lingyin ? "-.15" : laojun ? "-.35" : ".02"});
        float eave=exp(-dot(across,across*vec2(6.8,8.5)))*(1.-smoothstep(${laojun ? "2.45,3.2" : "3.12,3.72"},bay));
        vec3 warm=vec3(1.,.56,.21)*(.085+.53*(1.-dayLight));
        reflectedLight.directDiffuse+=diffuseColor.rgb*warm*eave*
           (.24+.72*max(0.,dot(facing,vec3(0.,.44,.89))));
        // Window light spilling onto the steps fades before reaching the cliffs.
        vec3 stoop=scenicPoint-vec3(${lingyin ? "0.,.05,-4.02" : laojun ? "0.,2.33,-6.38" : "-1.78,2.42,-6.5"});
        float hall=exp(-dot(stoop,stoop*vec3(.59,4.6,4.7)));
        reflectedLight.directDiffuse+=diffuseColor.rgb*warm*hall*.84;
        ${lingyin ? valleyNight : ""}
        ${
          laojun
            ? `
          vec3 lantern=vec3(bay,scenicPoint.yz);
          vec3 toLamp=vec3(1.87,-.3045,-.55)-lantern;
          toLamp.x*=sign(scenicPoint.x);
          float pool=1./(1.+dot(toLamp,toLamp)*6.5);
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.28,.045)
             *pool*pool*(.16+.75*max(0.,dot(facing,normalize(toLamp))))*(2.8-2.3*dayLight);
          vec3 toStone=vec3(1.3,-1.42,1.72)-lantern;
          toStone.x*=sign(scenicPoint.x);
          float lightPool=1./(1.+dot(toStone,toStone)*3.8);
          reflectedLight.directDiffuse+=diffuseColor.rgb*warm*lightPool*lightPool*stoneLights*
             (.38+1.6*max(0.,dot(facing,normalize(toStone))));
        `
            : ""
        }
      `,
        );
  };
}

export function createScenicLight(transmission) {
  let previousLight;
  const stoneLights = { value: 1 };
  const emissive = [];
  function install(scene, file) {
    previousLight = undefined;
    const seen = new Set();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const { name } = o.material;
      const windowPane =
        (name === "殿内幽暗" && o.name.includes("窗底")) ||
        (name === "铁栅" && o.name.startsWith("大雄宝殿"));
      const lantern = name === "祈福红丝带" && o.name.startsWith("南天门");
      const paper = name === "内檐窗纸" || name === "绛纱宫灯";
      const tower = name === "塔内灯窗";
      if (windowPane || lantern || paper || tower) {
        o.material = o.material.clone();
        if (tower) o.material.emissiveMap = o.material.map;
        o.material.emissive.set(
          lantern || name === "绛纱宫灯" ? 0xff3004 : 0xff982d,
        );
        emissive.push([
          o.material,
          tower ? 1.88 : paper ? 0.76 : lantern ? 0.68 : 1.17,
        ]);
      }
      const m = o.material;
      if (seen.has(m)) return;
      seen.add(m);
      lightSurface(
        m,
        transmission,
        stoneLights,
        file,
        o.geometry.hasAttribute("_blade"),
      );
    });
  }
  function update(soilVisible) {
    stoneLights.value = soilVisible ? 1 : 0;
    if (previousLight === transmission.value) return;
    previousLight = transmission.value;
    for (const [material, strength] of emissive)
      material.emissiveIntensity = 0.06 + (1 - transmission.value) * strength;
  }
  return { install, update, transmission };
}
