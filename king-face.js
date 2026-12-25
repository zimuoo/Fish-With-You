import { MathUtils, Vector4 } from "three";

// UV landmarks on the frontal makeup atlas, in top-down glTF coordinates.
const features = `
uniform vec4 expression;
float patchWeight(vec2 p,vec2 center,vec2 size){
  vec2 d=(p-center)/size;
  return exp(-dot(d,d));
}
`;
const sculpt = `
#include <begin_vertex>
vec2 faceP=vec2(abs(uv.x-.5),uv.y);
float smile=expression.x;
float curiosity=expression.y;
float breath=expression.z;
float lid=expression.w;
float cheek=patchWeight(faceP,vec2(.204,.51),vec2(.105,.096));
float corner=patchWeight(faceP,vec2(.134,.772),vec2(.084,.069));
float brow=patchWeight(faceP,vec2(.173,.29),vec2(.121,.065));
float lowerLip=patchWeight(faceP,vec2(0.,.823),vec2(.108,.045));
float eye=patchWeight(faceP,vec2(.175,.386),vec2(.088,.043));
transformed.y+=smile*(.0036*corner+.0026*cheek)
 +.0042*brow*curiosity*(1.+.22*sign(uv.x-.5))
 -.0015*lowerLip*breath-.0009*lid*brow;
transformed.x+=sign(uv.x-.5)*(.002*corner*smile+.00068*breath*patchWeight(faceP,vec2(.078,.614),vec2(.042,.04)));
transformed.z+=.002*cheek*smile+.0013*eye*lid+.00065*lowerLip*breath;
`;
const eyes = `
vec2 faceUV=vMapUv;
float dx=abs(faceUV.x-.5)-.176;
float eyeX=clamp(dx/.086,-1.22,1.22);
float eyeY=faceUV.y;
float upper=.359+.035*eyeX*eyeX-.010*eyeX;
float lower=.412-.015*eyeX*eyeX-.005*eyeX;
float aperture=1.-smoothstep(.89,1.21,abs(eyeX));
float closed=eyeMotion.z;
float edge=mix(upper,.403-.012*eyeX*eyeX-.005*eyeX,closed);
float iris=aperture*smoothstep(upper-.003,upper+.01,eyeY)*(1.-smoothstep(lower-.007,lower+.001,eyeY));
vec2 irisUV=faceUV-eyeMotion.xy*iris;
vec3 pigment=texture2D(map,irisUV).rgb;
// Slide the lash line over the iris, stretching the skin above it.
float sweep=max(0.,edge-upper+.009*closed);
float fold=smoothstep(upper-.055,edge,eyeY);
vec2 lidUV=vec2(faceUV.x,eyeY-sweep*fold);
vec3 skin=texture2D(map,lidUV).rgb;
float cover=aperture*(1.-smoothstep(edge-.002,edge+.006,eyeY))*smoothstep(.0,.13,closed);
pigment=mix(pigment,skin,cover);
float seal=smoothstep(.68,.98,closed)*aperture*smoothstep(edge-.007,edge,eyeY)*(1.-smoothstep(lower+.001,lower+.012,eyeY));
pigment=mix(pigment,texture2D(map,vec2(faceUV.x,max(lower+.014,.427))).rgb,seal);
pigment*=1.-.72*aperture*exp(-pow(abs(eyeY-edge)/.004,2.))*closed;
diffuseColor.rgb*=pigment;
`;

export function expressionRig(material) {
  const expression = new Vector4(),
    eyeMotion = new Vector4();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.expression = { value: expression };
    shader.uniforms.eyeMotion = { value: eyeMotion };
    shader.vertexShader =
      features + shader.vertexShader.replace("#include <begin_vertex>", sculpt);
    shader.fragmentShader =
      "uniform vec4 eyeMotion;\n" +
      shader.fragmentShader
        .replace("#include <map_fragment>", eyes)
        .replace(
          "#include <emissivemap_fragment>",
          "totalEmissiveRadiance*=pigment;",
        );
  };
  const { sin, max } = Math;
  const smooth = MathUtils.smoothstep;
  return (t, peek, rest, pose, phase = t % 38) => {
    const clock = t % 19;
    let blink = 0;
    for (const start of [1.43, 5.12, 8.61, 8.99, 13.45, 17.16]) {
      const d = clock - start;
      blink = max(blink, smooth(d, 0, 0.088) - smooth(d, 0.126, 0.284));
    }
    const breath = 0.5 + 0.5 * sin(t * 1.95 + 0.27 * sin(t * 0.68));
    const smile =
      0.03 +
      0.32 * sin(t * 1.28) +
      0.09 * sin(t * 2.4) +
      0.25 * peek -
      0.35 * pose;
    const lift =
      0.31 +
      0.27 * sin(t * 1.28 + 0.72) +
      0.56 * peek -
      0.19 * rest +
      0.22 * pose;
    const gaze = t % 6.7;
    const look =
      smooth(gaze, 0.85, 0.98) -
      smooth(gaze, 2.31, 2.45) -
      smooth(gaze, 4.22, 4.37) +
      smooth(gaze, 5.35, 5.51);
    const lid = max(
      blink,
      rest * (smooth(phase, 27, 27.72) - smooth(phase, 33.7, 34.28)),
    );
    expression.set(smile, lift, breath, lid);
    eyeMotion.set(
      0.014 * look + 0.002 * sin(3 * t),
      -0.005 * peek + 0.003 * sin(t * 1.7),
      lid,
      0,
    );
  };
}
