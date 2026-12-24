// Integrate the centreline and rotate cross sections with their normals.
export function spine(s, extras = "") {
  s.vertexShader = s.vertexShader
    .replace(
      "#include <beginnormal_vertex>",
      `
 #include <beginnormal_vertex>
 float nd=max(0.,.18-position.x);
 float an=motion.y*1.73*sin(motion.x-8.6*nd)*smoothstep(.035,.71,nd)+motion.z*nd*1.55;
 objectNormal.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*objectNormal.xz;
 `,
    )
    .replace(
      "#include <begin_vertex>",
      `
 #include <begin_vertex>
 float span=max(.0,.18-position.x);
 float stride=span/9.;
 vec2 center=vec2(.18,0.);
 for(int j=0;j<9;j++){
  float d=(float(j)+.5)*stride;
  float theta=motion.y*1.73*sin(motion.x-8.6*d)*smoothstep(.035,.71,d)+motion.z*d*1.55;
  center+=stride*vec2(-cos(theta),sin(theta));
 }
 float angleTip=motion.y*1.73*sin(motion.x-8.6*span)*smoothstep(.035,.71,span)+motion.z*span*1.55;
 if(span>0.)transformed.xz=center+position.z*vec2(sin(angleTip),cos(angleTip));
 ${extras}
 `,
    );
}
