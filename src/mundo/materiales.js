// Materiales y sombreadores de la ciudad. Son metodos de World (this).
import * as THREE from 'three';
import * as TX from '../tex.js';
import { casa } from '../casas.js';
import { flat, ASF } from './base.js';
import { SUELO_GL, PATRON, TERRENO_DET } from './suelos.js';
import { sueloFoto, sueloCapas, terreno, fachada } from '../gpu/superficies.js';

export const MATERIALES = {
  // foto repetida + manchas a gran escala para que no se note la repeticion
  photoMat(n, k) {
    return sueloFoto(new THREE.MeshLambertMaterial({ map: n === 'dirt' ? TX.photo('asph') : TX.photo(n, 12) }), n, k);
  },
  setNight(n) {
    this.uNight.value = n; const m = this.m;
    m.glow.opacity = n * .85; m.pool.opacity = 0; m.beam.opacity = n * .45;
    m.glow.visible = m.beam.visible = n > .04; m.pool.visible = false; // la luz de las farolas va en los materiales (farolas.js)
    for (const q of this.rotM) q.emissiveIntensity = n * .75;
  },
  tejaMat() { // teja arabe: el sol la satura demasiado, se apaga hacia la terracota real
    const m = new THREE.MeshLambertMaterial({ map: TX.photo('tile', 4), vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.6)*vec3(.92,.97,1.);'); }; return m;
  },
  aguaMat() { // agua de piscina: gresite claro, reflejos que se mueven y cielo en angulo rasante
    const m = new THREE.MeshLambertMaterial(); this.uT = { value: 0 }; m.onBeforeCompile = s => {
      s.uniforms.uT = this.uT; s.uniforms.oN = { value: this.nt || (this.nt = TX.noiseTex()) }; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'uniform float uT; uniform sampler2D oN; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        float a=texture2D(oN,vW.xz/2.3+uT*vec2(.021,.013)).r, b=texture2D(oN,vW.zx/1.9-uT*vec2(.017,.02)).r; float c=pow(1.-clamp(abs(a-b)*5.,0.,1.),3.); vec2 g=abs(fract(vW.xz*3.3)-.5); float j=smoothstep(.46,.5,max(g.x,g.y))*(1.-smoothstep(6.,22.,distance(vW,cameraPosition)));
        diffuseColor.rgb=mix(vec3(.05,.40,.56),vec3(.30,.78,.86),.35+c*.4)*(1.-j*.12); float f=pow(1.-clamp(normalize(cameraPosition-vW).y,0.,1.),4.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.76,.88),f*.7);`);
    }; return m;
  },
  // graficos ultra: la propia textura hace de relieve (juntas, ladrillos y gravilla responden al sol)
  relieve(m, alto) {
    const antes = m.onBeforeCompile, clave = m.customProgramCacheKey(), U = this.uUltra;
    m.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.uniforms.uUltra = U; s.fragmentShader = 'uniform float uUltra;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uUltra>0.){ float hh=dot(diffuseColor.rgb,vec3(.333)); vec3 p1=dFdx(-vViewPosition), p2=dFdy(-vViewPosition), r1=cross(p2,normal), r2=cross(normal,p1); float det=dot(p1,r1);
        normal=normalize(abs(det)*normal-sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2)*uUltra*${alto.toFixed(3)}); }`); };
    m.customProgramCacheKey = () => clave + 'relieve' + alto;
    return m;
  },
  sueloMat() {
    return sueloCapas(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), this.gT || (this.gT = TX.ground()));
  },
  railMat() { // el alfa se queda como cobertura: cristal translucido y barrotes finos a lo lejos
    const m = new THREE.MeshLambertMaterial({ map: TX.railing(), alphaTest: .1, alphaToCoverage: true, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'if(diffuseColor.a<0.1) discard;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=diffuseColor.a;'); };
    return m;
  },
  facadeMat() {
    return fachada(new THREE.MeshLambertMaterial(), TX.facades(window.SV_TEX || 384), this.nt || (this.nt = TX.noiseTex()));
  },
  terrainMat() {
    const M = this.M, m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
    const ct = new THREE.DataTexture(M.clsr, M.rw, M.rh, THREE.RedFormat, THREE.UnsignedByteType); ct.unpackAlignment = 1; ct.needsUpdate = true;
    const nt = this.nt || (this.nt = TX.noiseTex()), gT = this.gT || (this.gT = TX.ground());
    this.uG = { clsTex: { value: ct }, ntex: { value: nt }, gTex: { value: gT } };
    return terreno(m, M, ct, nt, gT);
  },
  // suelo fotografico: mezcla de tierra, arena, cesped, losa, bosque y grava segun el mapa
  groundGL() {
    const M = this.M;
    return SUELO_GL + `uniform sampler2D clsTex, ntex; uniform highp sampler2DArray gTex; varying vec3 vW;
      float cw[6]; vec3 ct_;
      void addC(int c, float w, float n3, float n4){ vec3 t=vec3(1.0);
        if(c==1) cw[1]+=w;
        else if(c==2||c==10||c==11||c==13){ cw[2]+=w; if(c==13||c==10) t=vec3(1.12,1.0,0.86); if(c==11) t=vec3(0.95,1.12,0.9); }
        else if(c==3){ cw[4]+=w*0.6; cw[2]+=w*0.4; t=vec3(0.82,0.86,0.72); }
        else if(c==4||c==5){ cw[0]+=w; t=c==5?vec3(1.0,0.86,0.72):vec3(1.0,0.95,0.82); }
        else if(c==6||c==7){ cw[3]+=w; if(c==6) t=vec3(0.82); }
        else if(c==8){ cw[5]+=w; t=vec3(0.86,0.82,0.76); }
        else if(c==12){ float g=smoothstep(0.58,0.88,n3); cw[2]+=w*g; cw[0]+=w*(1.0-g); t=vec3(0.95,0.95,0.8); }
        else if(c==14){ float g=smoothstep(0.52,0.86,n4); cw[5]+=w*g*0.55; cw[3]+=w*(1.0-g*0.55); t=mix(vec3(0.95,0.94,0.92),vec3(0.80,0.80,0.80),g); }
        else if(c==15){ float g=smoothstep(0.62,0.92,n3); cw[2]+=w*g*0.5; cw[0]+=w*(1.0-g*0.5); t=vec3(1.0,0.97,0.9); }
        else if(c==16){ cw[3]+=w; t=vec3(0.66,0.66,0.67); }
        else { float g=smoothstep(0.6,0.9,n3); cw[2]+=w*g*0.8; cw[0]+=w*(1.0-g*0.8); t=vec3(1.0,0.97,0.85); }
        ct_+=w*t; }
      vec3 ground(float green){
        float n3=texture2D(ntex,vW.zx/17.0).r, n4=texture2D(ntex,vW.zx/43.0).r, n1=texture2D(ntex,vW.xz/5.3).r, n2=texture2D(ntex,vW.xz/71.0).r;
        for(int i=0;i<6;i++) cw[i]=0.0; ct_=vec3(0.0);
        vec2 p=(vW.xz-vec2(${M.X0}.0,${M.Z0}.0))/${M.R}.0-0.5+(vec2(n1,texture2D(ntex,vW.zx/4.1).r)-0.74)*0.9, f=fract(p), sz=vec2(${M.rw}.0,${M.rh}.0); p=floor(p)+0.5; f=smoothstep(0.25,0.75,f);
        addC(int(texture2D(clsTex,p/sz).r*255.0+0.5),(1.0-f.x)*(1.0-f.y),n3,n4); addC(int(texture2D(clsTex,(p+vec2(1,0))/sz).r*255.0+0.5),f.x*(1.0-f.y),n3,n4);
        addC(int(texture2D(clsTex,(p+vec2(0,1))/sz).r*255.0+0.5),(1.0-f.x)*f.y,n3,n4); addC(int(texture2D(clsTex,(p+1.0)/sz).r*255.0+0.5),f.x*f.y,n3,n4);
        if(green>=0.0){ float s=cw[0]+cw[3]+cw[2]; float o=cw[3]/max(s,0.001); cw[2]=s*green; cw[3]=s*(1.0-green)*o; cw[0]=s*(1.0-green)*(1.0-o); }
        vec3 b=vec3(0.0);
        vec2 dx=dFdx(vW.xz), dy=dFdy(vW.xz);
        if(cw[0]>0.02) { vec3 q=textureGrad(gTex,vec3(vW.xz/3.1,0.0),dx/3.1,dy/3.1).rgb; q=mix(q,textureGrad(gTex,vec3(vW.zx/13.0,0.0),dx.yx/13.0,dy.yx/13.0).rgb,0.35); b+=cw[0]*mix(vec3(dot(q,vec3(0.3,0.59,0.11))),q,0.58)*vec3(0.99,0.95,0.90); }
        if(cw[1]>0.02) b+=cw[1]*textureGrad(gTex,vec3(vW.xz/2.7,1.0),dx/2.7,dy/2.7).rgb*(vW.y<0.35?0.72:1.0);
        if(cw[2]>0.02) b+=cw[2]*mix(textureGrad(gTex,vec3(vW.xz/2.3,2.0),dx/2.3,dy/2.3).rgb, textureGrad(gTex,vec3(vW.zx/9.7,2.0),dx.yx/9.7,dy.yx/9.7).rgb, 0.35);
        if(cw[3]>0.02) b+=cw[3]*textureGrad(gTex,vec3(vW.xz/3.2,3.0),dx/3.2,dy/3.2).rgb;
        if(cw[4]>0.02) b+=cw[4]*textureGrad(gTex,vec3(vW.xz/2.9,4.0),dx/2.9,dy/2.9).rgb;
        if(cw[5]>0.02) b+=cw[5]*textureGrad(gTex,vec3(vW.xz/3.7,5.0),dx/3.7,dy/3.7).rgb;
${TERRENO_DET}
        return b*ct_*(0.62+0.52*n2)*(0.72+0.38*n3);
      }\n`;
  },
};
