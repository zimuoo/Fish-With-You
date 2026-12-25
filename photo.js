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
  const cover = part.name.endsWith("Operculum");
  const body = cover || /Skin$|Lip$/.test(part.name);
  const tail = part.name.endsWith("Tail");
  const tint = fish === "Coral" || fish === "Lime" || fish === "Skirt";
  if (/Mouth$|GillSlit$/.test(part.name)) {
    part.material = new T.MeshStandardMaterial({
      color: 0x300e14,
      side: T.DoubleSide,
      roughness: 0.78,
    });
    return;
  }
  if (part.name.includes("Paddle")) {
    const m = (part.material = new T.MeshStandardMaterial({
      color: 0xc1dce3,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      roughness: 0.5,
    }));
    m.forceSinglePass = true;
    m.customProgramCacheKey = () => "paddle";
    m.onBeforeCompile = (s) => {
      s.uniforms.motion = state.motion;
      s.vertexShader =
        "uniform vec4 motion;varying vec2 rayUV;\n" + s.vertexShader;
      spine(
        s,
        `
      rayUV=vec2(uv.x,1.-uv.y);
      float row=motion.w*.87+position.z*2.;
      transformed.z+=sign(position.z)*rayUV.y*(.033+.048*sin(row));
      transformed.y+=.024*rayUV.y*cos(row);
    `,
      );
      s.fragmentShader =
          "varying vec2 rayUV;\n" +
          s.fragmentShader.replace(
            "#include <color_fragment>",
            `
      float phase=rayUV.x*78.+1.4*rayUV.y*rayUV.y+.38*sin(19.*rayUV.x);
      float rays=pow(.5+.5*cos(phase),5.);
      diffuseColor.a=(.09+.34*rays)*(1.-smoothstep(.72+.17*rays,1.,rayUV.y));
    `,
          );
    };
    return;
  }
  if (part.name.endsWith("Cornea")) {
    part.material = new T.MeshStandardMaterial({
      map: part.material.map,
      side: T.DoubleSide,
      roughness: 0.24,
    });
    part.receiveShadow = true;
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
  part.castShadow = body && !cover;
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
    if (body) {
      // Stagger the rows along the flank and taper the relief at the gills.
      const basis = "varying vec3 alongFish, upFish;\n";
      s.vertexShader = basis + s.vertexShader.replace(
        "#include <project_vertex>",
        `
        alongFish=normalMatrix*vec3(cos(angleTip),0.,-sin(angleTip));
        upFish=normalMatrix[1];
        #include <project_vertex>
        `,
      );
      s.fragmentShader = basis + s.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
        #include <normal_fragment_maps>
        vec2 cell=restPoint.xy*vec2(56.,76.);
        float closeUp=1.-smoothstep(.23,.88,length(fwidth(cell)));
        cell.x+=.5*mod(floor(cell.y),2.);
        vec2 localScale=fract(cell)-.5;
        float arc=localScale.x+.28-1.2*localScale.y*localScale.y;
        float relief=exp(-90.*arc*arc)*(1.-smoothstep(.32,.5,abs(localScale.y)));
        float flank=(1.-smoothstep(.10,.20,restPoint.x))*smoothstep(.008,.04,abs(restPoint.z));
        vec3 slope=2.4*localScale.y*upFish-alongFish;
        normal=normalize(normal+.19*flank*relief*closeUp*normalize(slope));
        `,
      );
    }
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
    vec3 midTone=(texture2D(map,vMapUv+px*3.).rgb+texture2D(map,vMapUv-px*3.).rgb+
      texture2D(map,vMapUv+vec2(-px.x,px.y)*3.).rgb+texture2D(map,vMapUv+vec2(px.x,-px.y)*3.).rgb)*.25;
    float macro=1.-smoothstep(.48,1.25,length(fwidth(vMapUv)/px));
    albedo=clamp(albedo+.48*(albedo-surround)+macro*clamp(.62*(albedo-midTone),-.075,.075),0.,1.);
    #endif
    ${body ? `
    // Pigment sits beneath the reflective scale edge. Filter both at distance.
    vec2 scaleUV=restPoint.xy*vec2(56.,76.);
    float detail=1.-smoothstep(.18,.75,length(fwidth(scaleUV)));
    scaleUV.x+=.5*mod(floor(scaleUV.y),2.);
    vec2 tileID=floor(scaleUV);
    vec2 st=fract(scaleUV)-.5;
    float rim=st.x+.28-1.2*st.y*st.y;
    float scaleSeed=fract(sin(dot(tileID,vec2(37.73,17.21)))*1387.5);
    float pigment=exp(-100.*rim*rim)*(1.-smoothstep(.26,.5,abs(st.y)));
    float flankMask=1.-smoothstep(.105,.222,restPoint.x);
    float grain=fract(sin(dot(floor(restPoint.xy*430.),vec2(19.37,51.29)))*2731.)-.5;
    albedo*=1.+detail*(flankMask*((scaleSeed-.5)*.19-.23*pigment)+grain*.16*(1.-smoothstep(.06,.16,length(fwidth(scaleUV)))));
    albedo+=detail*flankMask*.065*scaleSeed*exp(-140.*(rim-.13)*(rim-.13));
    ` : ""}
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
