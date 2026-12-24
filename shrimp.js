import { front } from "./dimensions.js";
import * as T from "three";
import { species } from "./catalog.js";
import { floor } from "./substrate.js";

export const shrimpTypes = species.flatMap((s, i) =>
  s[4] === "Shrimp" ? [i] : [],
);
export const isShrimp = (type) => shrimpTypes.includes(type);

// The pigment is embedded in the cuticle. Sample in the resting mesh's
// coordinates so individual spots follow the abdomen as it flexes.
const pigment = `
varying vec3 carapace;
uniform vec3 dye;
uniform float seedSpot;
float fleck(vec2 p){
 vec3 h=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
float cells(vec2 p){
 vec2 c=floor(p), f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(fleck(c),fleck(c+vec2(1.,0.)),f.x),mix(fleck(c+vec2(0.,1.)),fleck(c+1.),f.x),f.y);
}
`;
const movement = {
  Leg: `float stepAngle=clockTime*12.+side*1.57+position.x*47.;
 float ankle=1.-smoothstep(.018,.117,position.y);
 transformed.x+=ankle*.014*cos(stepAngle)*activity;
 transformed.y+=ankle*.012*max(0.,sin(stepAngle))*activity;`,
  Feeler: `float spring=pow(smoothstep(.34,.99,position.x),1.55);
 transformed.y+=spring*(.097*sin(2.53*clockTime+side+position.x*5.)+.021*cos(6.2*clockTime));
 transformed.z+=spring*.126*sin(2.03*clockTime+side*1.65+position.x*2.);`,
  Claw: `float pick=(1.-smoothstep(.025,.122,position.y))*smoothstep(.06,.26,position.x);
 float cycle=clockTime*9.4+side*1.58;
 transformed.x+=.026*pick*sin(cycle);
 transformed.y+=.046*pick*(.5+.5*cos(cycle));`,
  Swimmer: `transformed.x+=.018*sin(14.*clockTime+position.x*28.)*(1.-smoothstep(.07,.157,position.y));`,
};

export function shrimpModel(source, type) {
  const obj = source.clone();
  const [id, , , , , color] = species[type];
  const wild = id === "WildShrimp",
    rili = id === "Rili",
    orange = id === "Sunkist";
  const time = { value: 0 },
    active = { value: 0.24 },
    seed = { value: 0 };
  obj.userData.feed = (t, walk = 0.24) => {
    time.value = t;
    active.value = walk;
  };
  obj.userData.spots = seed;
  obj.traverse((part) => {
    if (!part.isMesh) return;
    part.receiveShadow = true;
    if (part.name.startsWith("Eye")) {
      part.material = part.material.clone();
      return;
    }
    const kind =
      part.name.match(/^(Shell|Organ|Leg|Claw|Feeler|Swimmer)/)?.[0] ?? "Shell";
    const shell = kind === "Shell",
      organ = kind === "Organ";
    const mat = (part.material = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: shell ? 0.35 : 0.42,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: shell,
      forceSinglePass: true,
    }));
    part.renderOrder = organ ? 1 : shell ? 3 : 2;
    function deform(s) {
      s.uniforms.clockTime = time;
      s.uniforms.activity = active;
      s.vertexShader =
        "uniform float clockTime,activity;varying vec3 carapace;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
    #include <begin_vertex>
    carapace=position;
    float side=sign(position.z);
    ${movement[kind] ?? ""}
    float fan=1.-smoothstep(-.46,-.075,position.x);
    transformed.y+=fan*(.006*sin(clockTime*3.)+.021*pow(max(0.,sin(clockTime*1.38)),12.));
    transformed.z+=fan*.009*cos(2.7*clockTime);
    `,
        );
    }
    if (shell) {
      part.castShadow = true;
      part.customDepthMaterial = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
      });
      part.customDepthMaterial.onBeforeCompile = deform;
    }
    mat.customProgramCacheKey = () => id + kind;
    mat.onBeforeCompile = (s) => {
      deform(s);
      s.uniforms.dye = { value: new T.Color(color) };
      s.uniforms.seedSpot = seed;
      s.fragmentShader =
        pigment +
        s.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
     #include <color_fragment>
     vec2 pt=carapace.xy+vec2(.31,.42)*carapace.z+seedSpot;
     float cloud=cells(pt*16.);
     float dust=cells(pt*155.);
     float dots=.56*dust+.28*cells(pt*66.)+.16*cloud;
     float back=smoothstep(.088,.233,carapace.y);
     float x=carapace.x;
     float morphMask=${rili ? "smoothstep(.129,.18,abs(x+.044)+.126*(dots-.5)+.05*(cloud-.5))" : "1."};
     float granules=smoothstep(.32,.48,dots+.113*back);
     float pigmentAmount=morphMask*(.25+.75*granules);
     ${rili ? "pigmentAmount+= (1.-morphMask)*smoothstep(.718,.79,dots);" : ""}
     vec3 chitin=mix(vec3(.94,.62,.32),vec3(.65,.92,.85),1.-morphMask);
     float freckles=cells(pt*310.);
     float vein=cells(pt*vec2(15.,75.)+.81*cloud);
     float line=smoothstep(.68,.86,vein)*.25;
     vec3 tone=dye*(.36+.55*cloud+.48*dust+.23*freckles);
     ${wild ? "tone*=.52+1.13*cells(pt*32.);" : ""}
     ${
       shell
         ? `
      float stripe=exp(-abs(carapace.z)*76.)*back;
      float edge=smoothstep(.72,.84,freckles)*(.14+.26*cloud);
      float mottling=smoothstep(.58,.80,vein)*smoothstep(.42,.64,dust);
      tone=mix(tone,chitin,(line*.2+edge+.14*mottling)*(.84-.42*back));
      diffuseColor.rgb=mix(chitin,tone,pigmentAmount)+stripe*vec3(.165,.095,.042);
      diffuseColor.a=mix(.13,${wild ? ".78" : orange ? ".81" : ".96"},pigmentAmount);
     `
         : organ
           ? `
      diffuseColor.rgb=mix(vec3(.25,.112,.036),tone,.52)*(.52+.71*cloud);
      diffuseColor.a=.56*morphMask+.10;
     `
           : `
      diffuseColor.rgb=mix(chitin,tone,(.17+.81*granules)*morphMask);
      diffuseColor.a=${kind === "Feeler" ? ".73" : ".49+.37*granules"};
     `
     }
    `,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `
     #include <emissivemap_fragment>
     totalEmissiveRadiance+=.17*diffuseColor.rgb;
    `,
          );
      if (shell)
        s.fragmentShader = s.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
         #include <roughnessmap_fragment>
         roughnessFactor=clamp(.21+.19*dust+.087*cloud-.076*stripe,.18,.51);
      `,
        );
    };
  });
  return obj;
}

// Each shrimp keeps its own foraging patch and a separate clock.
export function forage(obj, slot, t, trails) {
  const phase = t * (0.22 + 0.012 * (slot % 5)) + slot * 2.47;
  const swing = Math.sin(phase);
  const direction = Math.tanh(5 * Math.cos(phase));
  const walk = Math.abs(Math.cos(phase)) * (0.6 + 0.4 * Math.cos(t * 2 + slot));
  const turn = Math.PI * 0.5 * (1 - direction);
  if (slot === 1 || slot === 4) {
    const { p, f, n, b } = trails[slot === 1 ? 1 : 0].frame(
      0.691 + 0.12 * swing,
    );
    obj.position.copy(p).addScaledVector(b, 0.122).addScaledVector(n, 0.01);
    obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(f, n, b));
    obj.rotateY(turn);
  } else {
    const x = (((slot * 7 + 4) % 17) - 8) * 0.435 + 0.21 * swing;
    const z = front - 0.43 + (0.24 * ((slot * 3) % 5)) / 4;
    const h = floor(x, z);
    const slope = (floor(x + 0.068, z) - floor(x - 0.068, z)) / 0.136;
    obj.position.set(x, h + 0.032, z);
    obj.rotation.set(0, turn, Math.atan(slope), "ZXY");
  }
  obj.userData.feed(t + 1.78 * slot, walk);
}
