import { spine } from "./spine.js";
import * as T from "three";
import { species } from "./catalog.js";

export function photoName(type) {
  const [id, , , , base] = species[type];
  if (id === "Danio" || base === "Danio")
    return id === "Azure" ? "PhotoAzure" : "PhotoDanio";
  if (id === "Skirt" || base === "Skirt")
    return id === "Skirt" ? "PhotoScarlet" : "Photo" + id;
}

export function photoMaterial(part, state) {
  const type = state.type,
    fish = species[type][0];
  const stripe = photoName(type).includes("Danio") || fish === "Azure";
  const body = part.name.endsWith("Skin");
  const tail = part.name.endsWith("Tail");
  const tint = fish === "Coral" || fish === "Lime" || fish === "Skirt";
  if (part.name.includes("Paddle") || part.name.endsWith("Lip")) {
    const lip = part.name.endsWith("Lip");
    const m = (part.material = new T.MeshStandardMaterial({
      color: lip ? 0x47272a : 0xc1dce3,
      side: T.DoubleSide,
      transparent: !lip,
      depthWrite: lip,
      roughness: 0.5,
    }));
    m.forceSinglePass = true;
    m.customProgramCacheKey = () => (lip ? "jaw" : "paddle");
    m.onBeforeCompile = (s) => {
      s.uniforms.motion = state.motion;
      s.vertexShader =
        "uniform vec4 motion;varying vec2 rayUV;\n" + s.vertexShader;
      spine(
        s,
        lip
          ? "transformed.y+=.0012*sin(motion.w*.58);"
          : `
      rayUV=vec2(uv.x,1.-uv.y);
      float row=motion.w*.87+position.z*2.;
      transformed.z+=sign(position.z)*rayUV.y*(.033+.048*sin(row));
      transformed.y+=.024*rayUV.y*cos(row);
    `,
      );
      if (!lip)
        s.fragmentShader =
          "varying vec2 rayUV;\n" +
          s.fragmentShader.replace(
            "#include <color_fragment>",
            `
      diffuseColor.a=(.12+.31*pow(.5+.5*cos(rayUV.x*78.),5.))*(1.-smoothstep(.8,1.,rayUV.y));
    `,
          );
    };
    return;
  }
  const map = part.material.map;
  map.anisotropy = 8;
  const m = (part.material = new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 0.54,
    transparent: !body,
    depthWrite: body,
  }));
  m.forceSinglePass = true;
  part.receiveShadow = true;
  part.castShadow = body;
  // Photo sections run nose to tail, so the front winding faces inward.
  if (body) m.shadowSide = T.FrontSide;
  function deform(s) {
    s.uniforms.motion = state.motion;
    s.vertexShader = "uniform vec4 motion;\n" + s.vertexShader;
    spine(
      s,
      body
        ? ""
        : tail
          ? "transformed.z+=.019*smoothstep(.31,.5,-position.x)*sin(motion.x-5.2+position.y*5.);"
          : "transformed.z+=.012*sin(motion.w+position.x*9.)*smoothstep(.06,.18,abs(position.y));",
    );
  }
  if (body) {
    part.customDepthMaterial = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
    });
    part.customDepthMaterial.onBeforeCompile = deform;
    part.customDepthMaterial.customProgramCacheKey = () => "photodepth";
  }
  m.customProgramCacheKey = () => ["photo", body, tail, stripe, tint].join();
  m.onBeforeCompile = (s) => {
    deform(s);
    s.uniforms.hue = { value: new T.Color(species[type][5] ?? 0xff5384) };
    s.fragmentShader =
      "uniform vec3 hue;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
    #include <color_fragment>
    vec3 albedo=diffuseColor.rgb;
    #ifdef USE_MAP
    vec2 px=1./vec2(textureSize(map,0));
    vec3 surround=(texture2D(map,vMapUv+px).rgb+texture2D(map,vMapUv-px).rgb+texture2D(map,vMapUv+vec2(px.x,-px.y)).rgb+texture2D(map,vMapUv+vec2(-px.x,px.y)).rgb)*.25;
    albedo=clamp(albedo+.48*(albedo-surround),0.,1.);
    #endif
    float luma=dot(albedo,vec3(.21,.72,.07));
    ${tint && body ? "albedo=mix(albedo,mix(hue,vec3(1.),luma*.24)*(.12+luma*1.22),smoothstep(.012,.15,max(albedo.b,albedo.r)-min(albedo.r,albedo.g)));" : ""}
    ${
      body
        ? stripe
          ? "diffuseColor.rgb=albedo*.56;"
          : "diffuseColor.rgb=pow(albedo,vec3(.94))*1.03;"
        : stripe
          ? `
    diffuseColor.a=.84;
    diffuseColor.rgb=pow(albedo,vec3(.87))*1.17;
    `
          : `
    diffuseColor.a=clamp(.04+sqrt(luma)*2.2,.03,.78);
    diffuseColor.rgb=vec3(luma)/max(.08,diffuseColor.a)+vec3(.105,.114,.12);
    `
    }
  `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
   totalEmissiveRadiance+=diffuseColor.rgb*${body ? ".18" : ".07"};
  `,
        );
  };
}
