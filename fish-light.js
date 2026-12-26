import { lampHeightUniform, halfEmitter } from "./lamp.js";
import { lampZ, frontLampZ, tankCenter } from "./dimensions.js";
import * as T from "three";

// The strip is parallel to X. Use the existing shadowed key so leaves and
// branches still occlude it. The reflection is stretched along the LED bar.
export function illuminate(part, skin, fin, state) {
  const m = part.material;
  const compile = m.onBeforeCompile;
  const eye = /Iris|Pupil|Cornea/.test(part.name);
  const key = m.customProgramCacheKey() + eye;
  m.customProgramCacheKey = () => key + "-strip-" + skin + "-" + fin;
  m.onBeforeCompile = (s) => {
    compile(s);
    s.uniforms.lampHeight = lampHeightUniform(part);
    // Limit hue drift on named morphs and signature markings.
    const v = state.variant ?? 0,
      id = state.type;
    const range =
      id >= 22 || id === 2 || id === 15
        ? 0.065
        : [3, 4, 6, 7, 8, 16, 17, 19].includes(id)
          ? 1.55
          : 0.29;
    const angle = v * range;
    s.uniforms.pigmentShift = {
      value: new T.Vector3(
        Math.sin(angle),
        Math.cos(angle),
        [0, 7, 8, 11, 20, 21].includes(id) ? v : 0,
      ),
    };
    s.vertexShader =
      "varying vec3 surfacePoint; varying vec3 restPoint;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
   surfacePoint=(modelMatrix*vec4(transformed,1.)).xyz;
   restPoint=position;
   #include <project_vertex>
  `,
      );
    s.fragmentShader =
      "uniform float lampHeight; uniform vec3 pigmentShift; varying vec3 surfacePoint; varying vec3 restPoint;\n" +
      s.fragmentShader
        .replace(
          "#include <lights_fragment_begin>",
          T.ShaderChunk.lights_fragment_begin
            .replace(
              "getDirectionalLightInfo( directionalLight, directLight );",
              `
   getDirectionalLightInfo( directionalLight, directLight );
   #if UNROLLED_LOOP_INDEX == 0
    vec3 toBar=vec3(clamp(surfacePoint.x,-${halfEmitter},${halfEmitter}),lampHeight,mix(${lampZ},${frontLampZ},smoothstep(-.5,.5,surfacePoint.z-(${tankCenter}))))-surfacePoint;
    float energy=clamp(5.4/(1.9+dot(toBar,toBar)*.31),.38,1.86);
    directLight.color*=1.+energy*.76;
   #endif`,
            )
            .replace(
              "directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;",
              `directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
    #if UNROLLED_LOOP_INDEX == 0
     vec3 L=normalize(mat3(viewMatrix)*toBar);
     vec3 V=normalize(vViewPosition);
     vec3 H=normalize(L+V);
     vec3 axis=mat3(viewMatrix)*vec3(1.,0.,0.);
     vec3 delta=normal-H;
     float band=exp(-36.*max(0.,dot(delta,delta)-.87*pow(abs(dot(delta,axis)),2.)));
     float top=max(0.,dot(normal,L));
     vec3 scatter=diffuseColor.rgb*(.151+.181*sqrt(top));
     ${
       skin
         ? `
     vec2 tile=restPoint.xy*vec2(63.,88.);
     tile.x+=.5*mod(floor(tile.y),2.);
     float seed=fract(sin(dot(floor(tile),vec2(11.21,23.41)))*4157.);
     vec2 f=fract(tile)-.5;
     float lip=exp(-28.*abs(f.y+.17-1.42*f.x*f.x));
     float resolve=1.-smoothstep(.22,.95,length(fwidth(restPoint.xy)*vec2(63.,88.)));
     float scales=resolve*lip*seed*seed*(1.-smoothstep(.12,.24,restPoint.x));
     scatter+=mix(vec3(1.),diffuseColor.rgb,.63)*(band*(.16+.46*scales)+scales*.105*top);
     `
         : fin
           ? "scatter+=vec3(.095)*band;"
           : ""
     }
     ${eye ? "scatter+=vec3(1.)*pow(max(0.,dot(normal,H)),68.);" : ""}
     reflectedLight.directDiffuse+=directLight.color*energy*scatter*.61;
    #endif`,
            ),
        )
        .replace(
          "#include <opaque_fragment>",
          `
   ${
     (skin || fin) && !eye
       ? `
   vec3 neutral=vec3(dot(outgoingLight,vec3(.333333)));
   vec3 chroma=outgoingLight-neutral;
   float intensity=length(chroma)/max(.001,neutral.x);
   vec3 rotated=chroma*pigmentShift.y+cross(vec3(.57735),chroma)*pigmentShift.x;
   vec3 sheen=mix(vec3(.52,.78,1.),vec3(1.,.66,.28),step(0.,pigmentShift.z));
   outgoingLight=max(vec3(0.),neutral+rotated*(1.+.37*(1.-smoothstep(.24,1.14,intensity))));
   outgoingLight*=mix(vec3(1.),sheen,abs(pigmentShift.z)*(1.-smoothstep(.18,.85,intensity)));
   `
       : ""
   }
   float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
   if(peak>.81)outgoingLight*=(.81+.19*(1.-exp(-5.26*(peak-.81))))/peak;
   #include <opaque_fragment>
  `,
        );
  };
}
