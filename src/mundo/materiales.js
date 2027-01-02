// Materiales y sombreadores de la ciudad. Son metodos de World (this).
import * as THREE from 'three';
import * as TX from '../tex.js';
import { casa } from '../casas.js';
import { flat, ASF } from './base.js';
import { SUELO_GL, PATRON, TERRENO_DET } from './suelos.js';

const DESGASTE = n => `
        { vec2 P=vW.xz; ${n === 'asph' ? `vec2 tam=vec2(4.6,2.9), c=floor(P/tam), f=fract(P/tam)-.5; float h=fract(sin(dot(c,vec2(41.7,289.3)))*43758.5453);
          if(h<.085){ vec2 d=abs(f)-vec2(.16+h*3.,.18+fract(h*37.)*.26); float m=max(d.x,d.y); diffuseColor.rgb*=mix(1.,fract(h*91.)<.55?.70:1.20,1.-smoothstep(-.004,.006,m)); diffuseColor.rgb*=1.-.40*(1.-smoothstep(.004,.016,abs(m))); _specK+=.35*(1.-smoothstep(.004,.016,abs(m))); }
          float ac=smoothstep(.70,.86,texture2D(oN,P/3.1).r*.55+texture2D(oN,P.yx/9.3).r*.45); diffuseColor.rgb*=1.-.34*ac; _specK+=ac*.5;` : `vec2 c=floor(P/${n === 'prom' ? '.5' : '.4'}); float h=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5453); diffuseColor.rgb*=h<.04?.74:h>.965?1.17:1.; // losas repuestas`}
          float a1=texture2D(oN,P/21.).r-.74, a2=texture2D(oN,P.yx/6.7+.31).r-.74, a3=texture2D(oN,P/1.7+.57).r-.74; diffuseColor.rgb*=1.+a1*.55+a2*.30+a3*.16; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.10,1.0,.86),smoothstep(.0,.12,a1)*.8); }`;

export const MATERIALES = {
  // foto repetida + manchas a gran escala + mapa de normales real y relieve analitico
  photoMat(n, k) {
    const map = n === 'dirt' ? TX.tierra(12) : TX.photo(n, 12);
    const nMap = n === 'dirt' ? TX.tierraNormal(3.6, 12) : TX.photoNormal(n, n === 'asph' ? 3.2 : 2.6, 12);
    const nStr = n === 'asph' ? 1.25 : n === 'dirt' ? 1.38 : n === 'prom' ? 1.15 : n === 'pave' ? 1.10 : .90;
    const m = new THREE.MeshLambertMaterial({ map, normalMap: nMap, normalScale: new THREE.Vector2(nStr, nStr) }), nt = this.nt || (this.nt = TX.noiseTex());
    const spec = n === 'asph' ? .20 : n === 'prom' ? .26 : n === 'pave' ? .14 : n === 'dirt' ? .07 : .0;
    const shin = n === 'asph' ? 24. : n === 'prom' ? 38. : n === 'dirt' ? 14. : 22.;
    const U = this.uUltra; m.defines = { RUGO: { asph: 'clamp(.93-.20*_specK,.34,.95)', pave: 'clamp(.84-.16*_specK,.3,.95)', prom: 'clamp(.72-.18*_specK,.25,.95)', dirt: 'clamp(.96-.14*_specK,.58,.98)' }[n] || '.92' };
    m.onBeforeCompile = s => {
      s.uniforms.oN = { value: nt }; s.uniforms.uUltra = U;
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'uniform sampler2D oN; uniform float uUltra; varying vec3 vW;\n' + SUELO_GL + s.fragmentShader.replace('#include <map_fragment>', `vec3 _wN=vec3(0.); float _specK=1.;\n#include <map_fragment>
        float m1=(texture2D(oN,vW.xz/9.7).r-0.74)*2.0, m2=(texture2D(oN,vW.zx/37.0).r-0.74)*2.6;
        diffuseColor.rgb *= 1.0+${k.toFixed(2)}*(m1+m2);
        float _pd=length(vViewPosition);
        if(_pd<24.){
          float _gf=1.-smoothstep(9.,24.,_pd);
          float _g1=texture2D(oN,vW.xz*1.9).r-0.74, _g2=texture2D(oN,vW.zx*0.52).r-0.74;
          diffuseColor.rgb *= 1.0 + (_g1*${n === 'asph' ? '0.32' : n === 'dirt' ? '0.34' : '0.24'} + _g2*0.18)*_gf;
        }
        ${n === 'asph' || n === 'pave' || n === 'prom' ? DESGASTE(n) : ''}
        #ifdef USE_MAP
        if(uUltra>.05 && _pd<16.){ // la misma textura a 5 y 13 aumentos, sin su color medio: grano fino de cerca, como si tuviera 16 veces mas resolucion
          float _df=1.-smoothstep(5.,16.,_pd); vec2 _u=vMapUv; vec3 _L=vec3(.3,.6,.1); float _m0=max(dot(textureLod(map,_u*5.3,6.).rgb,_L),.02), _e1=dot(texture2D(map,_u*5.3+.37).rgb,_L)/_m0, _e2=dot(texture2D(map,_u*13.7+.11).rgb,_L)/_m0;
          diffuseColor.rgb*=mix(1.,clamp(_e1*.62+_e2*.38,.35,1.9),_df*.72); float _ex=.0016; float _dx=dot(texture2D(map,(_u+vec2(_ex,0.))*5.3+.37).rgb,_L)/_m0-_e1, _dy=dot(texture2D(map,(_u+vec2(0.,_ex))*5.3+.37).rgb,_L)/_m0-_e1; _wN+=vec3(-_dx,0.,-_dy)*.85*_df; _specK*=mix(1.,clamp(_e1,.5,1.6),_df); }
        #endif
        ${n === 'asph' ? ASF : n === 'pave' ? 'diffuseColor.rgb*=vec3(1.14,1.11,1.06);' : ''} ${n === 'dirt' ? 'diffuseColor.rgb = diffuseColor.rgb*vec3(1.06,1.02,0.96);' : ''} if(uUltra>0.05){ ${PATRON[n] || ''} }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(uUltra>0.05 && dot(_wN,_wN)>1e-5){
          vec3 _nn = normal + mat3(viewMatrix) * (_wN * (.25 + .75 * uUltra));
          float _nl = length(_nn); if(_nl > 1e-4) normal = _nn / _nl;
        }`)
        .replace('#include <lights_fragment_end>', spec > 0 ? `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
        if(uUltra>0.05){ vec3 _v=normalize(vViewPosition), _l=directionalLights[0].direction, _h=normalize(_l+_v);
          float _ndotl=max(dot(normal,_l),0.);
          float _fr=pow(clamp(1.-max(dot(normal,_v),0.),0.,1.),4.);
          float _sp=pow(max(dot(normal,_h),0.),${shin.toFixed(1)})*${spec.toFixed(2)}*_ndotl*clamp(_specK,0.,2.4);
          totalEmissiveRadiance += min(directionalLights[0].color * _sp * (0.45 + 0.55*_fr), vec3(4.));
        }
#endif` : '#include <lights_fragment_end>');
    };
    m.customProgramCacheKey = () => 'foto-nm-v4-' + n + spec; return m;
  },
  setNight(n) {
    this.uNight.value = n; const m = this.m;
    m.glow.opacity = n * .85; m.pool.opacity = 0; m.beam.opacity = n * .45;
    m.glow.visible = m.beam.visible = n > .04; m.pool.visible = false; // la luz de las farolas va en los materiales (farolas.js)
    for (const q of this.rotM) q.emissiveIntensity = n * .75;
  },
  tejaMat() { // teja arabe: terracota calida con mapa de normales profundo y brillo al sol
    const m = new THREE.MeshLambertMaterial({ map: TX.photo('tile', 4), normalMap: TX.photoNormal('tile', 3.5, 4), normalScale: new THREE.Vector2(1.35, 1.35), vertexColors: true, side: THREE.DoubleSide }), U = this.uUltra;
    m.onBeforeCompile = s => {
      s.uniforms.uUltra = U;
      s.fragmentShader = 'uniform float uUltra;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.68)*vec3(.96,.96,.98);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
        if(uUltra>0.05){ vec3 _v=normalize(vViewPosition), _l=directionalLights[0].direction, _h=normalize(_l+_v);
          totalEmissiveRadiance += directionalLights[0].color * pow(max(dot(normal,_h),0.),24.) * max(dot(normal,_l),0.) * 0.14; }
#endif`);
    };
    m.customProgramCacheKey = () => 'teja-nm-v2';
    return m;
  },
  aguaMat() { // agua de piscina: gresite claro, reflejos vivos y cielo en angulo rasante
    const m = new THREE.MeshLambertMaterial(); this.uT = { value: 0 };
    m.onBeforeCompile = s => {
      s.uniforms.uT = this.uT; s.uniforms.oN = { value: this.nt || (this.nt = TX.noiseTex()) };
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'uniform float uT; uniform sampler2D oN; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        float a=texture2D(oN,vW.xz/2.3+uT*vec2(.021,.013)).r, b=texture2D(oN,vW.zx/1.9-uT*vec2(.017,.02)).r;
        float c=pow(1.-clamp(abs(a-b)*5.,0.,1.),3.);
        vec2 g=abs(fract(vW.xz*3.3)-.5); float j=smoothstep(.46,.5,max(g.x,g.y))*(1.-smoothstep(6.,22.,distance(vW,cameraPosition)));
        diffuseColor.rgb=mix(vec3(.04,.44,.60),vec3(.30,.84,.90),.38+c*.42)*(1.-j*.10);
        float f=pow(clamp(normalize(cameraPosition-vW).y,0.,1.),4.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.82,.94),(1.-f)*.72);`);
    };
    m.customProgramCacheKey = () => 'agua-pisc';
    return m;
  },
  // graficos medios/altos/ultra: refuerza micro-relieve solo en materiales sin normalMap propio
  relieve(m, alto) {
    const antes = m.onBeforeCompile, clave = m.customProgramCacheKey(), U = this.uUltra;
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r); s.uniforms.uUltra = U;
      s.fragmentShader = (s.fragmentShader.includes('uniform float uUltra;') ? '' : 'uniform float uUltra;\n') + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(uUltra>0.){ float _vd=length(vViewPosition); if(_vd<44.){ float hh=dot(diffuseColor.rgb,vec3(.333)); vec3 p1=dFdx(-vViewPosition), p2=dFdy(-vViewPosition), r1=cross(p2,normal), r2=cross(normal,p1); float det=dot(p1,r1);
          if(abs(det)>1e-7){ vec3 _nn=abs(det)*normal-sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2)*uUltra*(1.-smoothstep(16.,44.,_vd))*${alto.toFixed(3)}; float _nl=length(_nn); if(_nl>1e-5) normal=_nn/_nl; } } }`);
    };
    m.customProgramCacheKey = () => clave + 'relieve' + alto;
    return m;
  },
  sueloMat() {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), nt = this.nt || (this.nt = TX.noiseTex()), T = this.gT || (this.gT = TX.ground()), TN = this.gN || (this.gN = TX.groundNormal()), U = this.uUltra;
    m.onBeforeCompile = s => {
      s.uniforms.gTex = { value: T }; s.uniforms.gNorm = { value: TN }; s.uniforms.oN = { value: nt }; s.uniforms.uUltra = U;
      s.vertexShader = 'attribute float capa; flat varying float vC; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz; vC=capa;');
      s.fragmentShader = 'uniform highp sampler2DArray gTex, gNorm; uniform sampler2D oN; uniform float uUltra; flat varying float vC; varying vec3 vW;\n' + SUELO_GL + s.fragmentShader.replace('#include <map_fragment>', `vec3 _wN=vec3(0.);\n#include <map_fragment>
        float e=vC<1.5?2.7:2.3; float m1=texture2D(oN,vW.xz/7.7).r-0.74, m2=texture2D(oN,vW.zx/31.0).r-0.74; vec3 a=texture(gTex,vec3(vW.xz/e,vC)).rgb, b=texture(gTex,vec3(vW.zx/(e*3.7),vC)).rgb;
        diffuseColor.rgb *= mix(a,b,.35)*(1.0+m1*1.0+m2*1.4); if(vC>1.5) diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.30,1.10,.74),clamp(m2*2.8+.16,0.,.55));
        float _sd=distance(cameraPosition,vW);
        if(uUltra>0.05 && _sd<42.){ vec3 na=texture(gNorm,vec3(vW.xz/e,vC)).xyz*2.-1., nb=texture(gNorm,vec3(vW.zx/(e*3.7),vC)).xyz*2.-1.;
          vec3 nMix=mix(vec3(na.x,0.,na.y),vec3(nb.y,0.,nb.x),.35);
          _wN += nMix*(1.-smoothstep(20.,42.,_sd))*0.95; }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(uUltra>0.05 && dot(_wN,_wN)>1e-5){ vec3 _nn=normal+mat3(viewMatrix)*(_wN*(.25+.75*uUltra)); float _nl=length(_nn); if(_nl>1e-4) normal=_nn/_nl; }`);
    };
    m.customProgramCacheKey = () => 'suelo-mat-nm';
    return m;
  },
  railMat() {
    const m = new THREE.MeshLambertMaterial({ map: TX.railing(), alphaTest: .18, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'if(diffuseColor.a<0.18) discard;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=diffuseColor.a;'); };
    m.customProgramCacheKey = () => 'rail-mat';
    return m;
  },
  facadeMat() {
    const m = Object.assign(new THREE.MeshLambertMaterial(), { defines: { RUGO: '_rugF' } }), T = this.fT = TX.facades(window.SV_TEX || 384), TN = this.fN = TX.facadesNormal(window.SV_TEX || 384), U = this.uUltra;
    m.onBeforeCompile = s => {
      s.uniforms.facTex = { value: T }; s.uniforms.facNorm = { value: TN }; s.uniforms.ntex = { value: this.nt || (this.nt = TX.noiseTex()) }; s.uniforms.night = this.uNight; s.uniforms.sunD = this.uSun; s.uniforms.uUltra = U; s.uniforms.hue = { value: TX.HUECOS.r }; s.uniforms.hon = { value: TX.HUECOS.d };
      s.vertexShader = 'attribute vec2 fuv; attribute vec3 tint; attribute vec3 lay; varying vec2 vF; varying vec3 vT, vWp, vNw; flat varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF=fuv; vT=tint; vL=lay; vWp=position; vNw=normal;');
      s.fragmentShader = `uniform highp sampler2DArray facTex, facNorm; uniform sampler2D ntex; uniform float night, uUltra; uniform vec3 sunD; uniform vec4 hue[${TX.NL * 2}]; uniform float hon[${TX.NL}]; varying vec2 vF; varying vec3 vT, vWp, vNw; flat varying vec3 vL; float _rugF=.86;
      float fzh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
      float fz(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fzh(i),fzh(i+vec2(1,0)),f.x),mix(fzh(i+vec2(0,1)),fzh(i+1.),f.x),f.y); }
      // relieve del revoco en metros: arido proyectado, pasadas de llana y grietas finas
      float revoco(vec2 p, float ti){ float a=fz(p*vec2(118.,118.))*.5+fz(p*57.)*.5, ll=fz(p*vec2(9.,23.)+fz(p*3.)*2.), g=1.-smoothstep(.0,.022,abs(fz(p*1.15+fz(p*3.7)*.55)-.5)); return ti<.45 ? a*a*.95+ll*.12-g*.16*step(.62,fz(p*.31)) : ti<.75 ? ll*.55+a*.22-g*.20*step(.66,fz(p*.27)) : a*.34+ll*.18-g*.12; }
` + s.fragmentShader.replace('#include <map_fragment>', 'float _fGl=0., _fRough=0.5;\n#include <map_fragment>').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 cell=floor(vF), fu=vF-cell; float imp=floor(vL.z/1000.0+0.0001), lz=vL.z-imp*1000.0; float mt=floor(lz/100.0+0.001), sd=lz-mt*100.0; float h=fract(sin(dot(cell+vec2(sd,sd*1.7),vec2(12.9898,78.233)))*43758.5453);
        float ly = floor((cell.y<0.5 ? vL.x : vL.y)+0.5), hd = fract(h*17.3);
        if(ly==24.&&hd>0.72) ly=hd>0.9?22.:25.; else if(ly==25.&&hd>0.5) ly=24.; else if(ly==27.&&hd>0.7) ly=hd>.86?2.:4.; else if(ly==4.&&hd>0.75) ly=27.; else if(ly==0.&&hd>0.86) ly=22.; else if(ly==30.&&hd>0.16) ly=hd>0.9?13.:12.;
        int il=int(ly); vec2 gx=dFdx(vF), gy=dFdy(vF), fnUv=vF;
        vec4 t = textureGrad(facTex, vec3(vF,ly), gx, gy); float jam=0., som=1., vd=length(vViewPosition);
        vec3 N=normalize(vNw), Tg=vec3(N.z,0.,-N.x); float _tl=length(Tg); Tg=_tl>1e-4?Tg/_tl:vec3(1.,0.,0.);
        vec2 jamN=vec2(0.);
        if(uUltra>0.05 && vd<72. && t.a<.76){
          vec4 rc=hue[il*2]; if(fu.x<rc.x||fu.x>rc.z||fu.y<rc.y||fu.y>rc.w) rc=hue[il*2+1];
          if(fu.x>rc.x&&fu.x<rc.z&&fu.y>rc.y&&fu.y<rc.w){
            float fd=hon[il]*(1.-smoothstep(42.,72.,vd)); vec3 V=normalize(vWp-cameraPosition); float vn=max(-dot(V,N),.16);
            vec2 vt=vec2(dot(V,Tg)/3.2,V.y/3.)/vn, q=fu+vt*fd; bool in_=q.x>rc.x&&q.x<rc.z&&q.y>rc.y&&q.y<rc.w;
            if(in_){ vec4 t2=textureGrad(facTex,vec3(cell+q,ly),gx,gy); if(t2.a<.76){ t=t2; fnUv=cell+q; } else { jam=1.; jamN=vec2(sign(fu.x-.5*(rc.x+rc.z)),sign(fu.y-.5*(rc.y+rc.w)))*.35; } }
            else { jam=q.y>=rc.w?.62:q.y<=rc.y?1.25:1.; jamN=q.y>=rc.w?vec2(0.,-1.):q.y<=rc.y?vec2(0.,1.):vec2(q.x>=rc.z?-1.:1.,0.); }
            if(jam>0.) t=vec4(vec3(.86),1.);
            else { if((ly>13.5&&ly<20.5)||ly==31.){ if(t.a<.12){ vec2 z=clamp(q+vt*.95,rc.xy+.012,rc.zw-.012); vec4 t3=textureGrad(facTex,vec3(cell+z,ly),gx,gy); if(t3.a<.2) t.rgb=t3.rgb*.94; } }
              float sn=dot(sunD,N); if(sn>.02&&fd>.01){ vec2 z=q+vec2(dot(sunD,Tg)/3.2,sunD.y/3.)/max(sn,.12)*fd; float e=min(min(z.x-rc.x,rc.z-z.x),rc.w-z.y); som=mix(.46,1.,smoothstep(-.004,.012,e)); } }
          }
        }
        float tw = clamp((t.a-0.5)*2.0,0.,1.); float gl = jam>0. ? 0. : clamp(1.0-t.a*2.6,0.,1.); _fGl = gl;
        vec4 fnS = (uUltra>0.05 && vd<72.) ? textureGrad(facNorm, vec3(fnUv,ly), gx, gy) : vec4(.5,.5,1.,.5);
        vec3 w = t.rgb; if(mt>0.5 && jam==0.) { float mc = mt<1.5?34.:mt<2.5?32.:33.; vec3 b1=textureGrad(facTex,vec3(vF,mc),gx,gy).rgb; w = mix(w, b1*1.06, tw);
          if(uUltra>0.05 && vd<72.){ vec4 fnO=textureGrad(facNorm,vec3(vF,mc),gx,gy); fnS=mix(fnS,fnO,tw); } }
        _fRough = fnS.a;
        vec3 c = w*mix(vec3(1.),vT,tw)*som; if(jam>0.) c*=.66*jam;
        if(vd<28.){ vec2 k1=vec2(2.6,2.45); float gr=textureGrad(ntex,vF*k1,gx*k1,gy*k1).r; c*=1.+(gr-.76)*.44*(1.-smoothstep(11.,28.,vd))*(1.-gl); }
        if(gl>0.5 && cell.y>0.5) c *= 0.64+0.72*fract(h*7.0);
        if(ly==31.) c=mix(c,vec3(dot(c,vec3(.34)))*vec3(1.0,.93,.84),gl*.75)*(1.-gl*.45);
        if(gl>0.01){ // reflejo cristalino realista: cielo, silueta de edificios enfrente y destello solar
          vec3 Vg=normalize(vWp-cameraPosition), Ng=N, rf=normalize(reflect(Vg,Ng)+vec3(h-.5,(hd-.5)*.5,hd-.5)*.035);
          float cg=max(-dot(Vg,Ng),0.), F0=cell.y<0.5&&((ly>13.5&&ly<20.5)||ly==31.)?.14:.28, ff=F0+(1.-F0)*pow(1.-cg,4.);
          float az=atan(rf.z,rf.x)*5.+vWp.x*.03+vWp.z*.021, ia=floor(az), ha=fract(sin(ia*91.7)*4375.5), linea=max(.03,(.16+.28*ha)-vWp.y*.012), up=smoothstep(linea-.012,linea+.012,rf.y);
          vec3 cielo=fogColor*mix(vec3(1.06),vec3(.30,.54,.98),clamp(rf.y*1.45,0.,1.)) + vec3(1.0,.92,.76)*pow(max(dot(rf,sunD),0.),48.)*(1.-night)*1.4;
          vec3 casa=fogColor*mix(vec3(.58,.52,.44),vec3(.78,.72,.65),fract(ha*7.3))*(.62+.2*step(.45,fract(rf.y*22.))*step(.35,fract(az*6.)));
          vec3 rr=rf.y<0.?fogColor*vec3(.40,.39,.37):mix(casa,cielo,up);
          c=mix(vec3(dot(c,vec3(.3,.55,.15)))*vec3(.92,1.,1.05),c,.38); c*=1.-ff*gl; totalEmissiveRadiance+=rr*ff*gl*(uUltra>0.05?.95:.72); }
        float mg = fract(sin(dot(floor(vF*vec2(1.0,0.34)+sd),vec2(41.3,17.7)))*917.3);
        c *= 1.0-tw*(0.05+0.07*mg)*smoothstep(0.2,1.0,fract(vF.y));
        c *= mix(0.68,1.0,smoothstep(0.0,0.38,vF.y));
        c *= mix(0.84,1.0,smoothstep(0.0,0.08,fract(vF.y)));
        if(vd<82.){
          float u=dot(vWp.xz,vec2(vNw.z,-vNw.x)), lejos=1.-smoothstep(48.,82.,vd);
          float mancha=textureGrad(ntex,vec2(u,vWp.y)*.045,dFdx(vec2(u,vWp.y))*.045,dFdy(vec2(u,vWp.y))*.045).r;
          c*=1.-(mancha-.75)*.24*(1.-gl)*lejos;
          c=mix(c,c*vec3(.72,.68,.62),(1.-smoothstep(.05,.58,vF.y))*.72*lejos);
        }
        vec2 _mu=vec2(0.); _rugF=mix(.90-.18*_fRough,.34,gl);
        if(uUltra>.05 && vd<30.){ // de cerca: la textura se queda corta (6 mm por pixel); el material sigue teniendo grano propio
          vec2 p2=vec2(dot(vWp.xz,vec2(vNw.z,-vNw.x)),vWp.y); float de=(1.-smoothstep(9.,30.,vd))*(1.-gl), ti=fract(sd*.37+.13), e=.0042+vd*.00035, r0=revoco(p2,ti), liso=mix(.45,1.,tw)*(mt>.5?.55:1.);
          { vec2 pc=floor(p2/vec2(2.7,1.9)); float hh=fzh(pc+vec2(sd)); if(hh<.07 && tw>.5){ c*=1.+(fzh(pc.yx+3.)-.5)*.22; } c*=1.+(fz(p2*vec2(.34,.22)+sd)-.5)*.20*liso+(fz(p2*2.3)-.5)*.07; c=mix(c,c*vec3(.86,.82,.74),smoothstep(.62,.9,fz(p2*vec2(.9,.33)+7.))*.45); }
          _mu=vec2(revoco(p2+vec2(e,0.),ti)-r0,revoco(p2+vec2(0.,e),ti)-r0)*de*liso*1.9; c*=1.+(r0-.42)*.50*de*liso;
          // chorretones bajo los huecos y cornisas, y salpicaduras junto al suelo
          float ch=fz(vec2(p2.x*7.,p2.y*.35))*fz(vec2(p2.x*19.,p2.y*.8+4.)), cae=smoothstep(.30,.62,ch)*smoothstep(.95,.25,fract(vF.y)); c*=1.-cae*.20*de*tw; c=mix(c,c*vec3(.70,.64,.56),smoothstep(.34,.0,vF.y+fz(p2*vec2(14.,5.))*.10)*.55*de); _rugF=clamp(_rugF+cae*.06-(r0-.4)*.08,.2,1.); }
        // normal real de fachada (ladrillo, revoco, sillar y jamba de ventana) en espacio del mundo -> vista
        if(uUltra>0.05 && vd<72.){
          vec2 fn2 = fnS.xy * 2.0 - 1.0;
          float nStr = (1. - gl * .88) * (.25 + .75 * uUltra) * (1. - smoothstep(32., 72., vd));
          vec3 _fwN = N + (Tg * (fn2.x * 1.15 + jamN.x * .65) + vec3(0., 1., 0.) * (fn2.y * 1.15 + jamN.y * .65)) * nStr - Tg * _mu.x - vec3(0., 1., 0.) * _mu.y;
          vec3 _vn = mat3(viewMatrix) * _fwN;
          float _vnl = length(_vn); if(_vnl > 1e-4) normal = _vn / _vnl;
        }
        if(imp>0.5){ // terraza fingida: forjado, barandilla delantera (con paralaje en medios+), paños y sombra del forjado de arriba
          if(uUltra<=0.05){
            float k=imp-1., est=mod(k,4.), claro=mod(floor(k/8.),2.), balc=floor(k/16.);
            float fy=fract(vF.y), ancho=mix(1.,step(abs(fu.x-.5),.28),balc);
            vec3 crema=vec3(.80,.77,.69), cb=mt>.5&&mt<1.5?crema:vT;
            float forj=step(fy,.09)*ancho, bar=step(.09,fy)*(1.-step(.38,fy))*ancho;
            float xb=vF.x*10., rejas=step(.70,fract(xb)), pasa=step(.34,fy);
            vec3 hierro=est<.5?vec3(.04,.045,.05):vec3(.74,.75,.72);
            vec3 baranda=est>2.5?cb:est>1.5?mix(mix(c,vec3(.30,.44,.50),.48),vec3(.55,.58,.60),pasa):mix(c,hierro,max(rejas,pasa));
            c*=1.-(1.-balc)*.40*smoothstep(.48,.98,fy);
            c=mix(c,baranda,bar);
            c=mix(c,claro>.5?crema:cb,forj);
          } else {
            float k=imp-1., est=mod(k,4.), cada1=mod(floor(k/4.),2.), claro=mod(floor(k/8.),2.), balc=floor(k/16.);
            vec3 Vi=normalize(vWp-cameraPosition); float par=clamp(Vi.y/max(-dot(Vi,N),.25)*mix(.36,.18,balc),-.28,.28);
            float yr=fract(vF.y+par+.065), ay=fwidth(vF.y)+.002, fy=fract(vF.y);
            float ancho=mix(1.,step(abs(fu.x-.5),.24),balc);
            float forj=(1.-smoothstep(.07-ay,.07+ay,yr))*ancho, bar=smoothstep(.07-ay,.07+ay,yr)*(1.-smoothstep(.39-ay,.39+ay,yr))*ancho;
            vec3 crema=vec3(.80,.77,.69), cb=mt>.5&&mt<1.5?crema:vT;
            c*=1.-(1.-balc)*(.42*smoothstep(.45,.98,fy)+.10*step(.39,yr));
            float xb=vF.x*12., ax=clamp(fwidth(xb),0.,1.);
            float rejas=mix(step(.72,fract(xb)),.28,smoothstep(.25,.8,ax)), pasa=1.-smoothstep(.35-ay,.35+ay,yr);
            vec3 hierro=est<.5?vec3(.02,.022,.025):vec3(.75,.76,.73);
            vec3 baranda= est>2.5 ? cb : est>1.5 ? mix(mix(c,vec3(.30,.44,.50),.45),vec3(.55,.58,.60),1.-pasa) : mix(c,hierro,max(rejas,1.-pasa));
            c=mix(c,baranda,bar);
            c=mix(c, claro>.5?crema:cb, forj);
            float x2=vF.x/mix(2.,1.,cada1), sep=1.-smoothstep(.016,.016+fwidth(x2),abs(fract(x2+.5)-.5));
            c=mix(c, cb*.9, sep*(1.-balc)*smoothstep(.07,.09,yr));
            vec3 ni=mat3(viewMatrix)*(N+vec3(0.,forj*.9-smoothstep(.7,1.,fy)*.5*(1.-balc),0.)); normal=normalize(ni);
          }
        }
        diffuseColor.rgb = c;
        float isShop = cell.y<0.5 && ((ly>13.5&&ly<21.5)||ly==31.) ? 1. : 0.;
        float lit = cell.y<0.5 ? (isShop>0.5||ly==5.?1.:0.) : step(fract(h*13.7),0.36);
        vec3 shopTint = mix(mix(vec3(1.0,0.68,0.34),vec3(0.72,0.94,1.0),step(0.68,fract(h*19.3))),vec3(1.0,0.82,0.68),smoothstep(0.25,0.65,fract(h*11.7)));
        vec3 wTint = isShop>0.5 ? shopTint : mix(vec3(1.0,0.64,0.30),vec3(0.96,0.84,0.62),fract(h*5.3));
        float dayShop = isShop>0.5 ? 0.14+0.86*night : night;
        totalEmissiveRadiance += dayShop*gl*lit*wTint*(cell.y<0.5 ? t.rgb*t.rgb*1.18 : vec3(0.18+0.55*dot(t.rgb,t.rgb)/3.0)*(0.55+fract(h*29.0)));`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
        if(uUltra>0.05){ vec3 _v=normalize(vViewPosition), _l=directionalLights[0].direction, _h=normalize(_l+_v);
          float _ndotl=max(dot(normal,_l),0.), _nh=max(dot(normal,_h),0.);
          float _sp = mix(pow(_nh,18.)*(.04+.09*clamp(_fRough,0.,1.)), pow(_nh,84.)*.34, _fGl) * _ndotl;
          totalEmissiveRadiance += min(directionalLights[0].color * _sp, vec3(3.));
        }
#endif`);
    };
    m.customProgramCacheKey = () => 'fachada-v9';
    return m;
  },
  terrainMat() {
    const M = this.M, m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
    const ct = new THREE.DataTexture(M.clsr, M.rw, M.rh, THREE.RedFormat, THREE.UnsignedByteType); ct.unpackAlignment = 1; ct.needsUpdate = true;
    this.uG = { clsTex: { value: ct }, ntex: { value: this.nt || (this.nt = TX.noiseTex()) }, gTex: { value: this.gT || (this.gT = TX.ground()) }, gNorm: { value: this.gN || (this.gN = TX.groundNormal()) }, uUltra: this.uUltra };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uG);
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = this.groundGL() + s.fragmentShader.replace('#include <map_fragment>', 'vec3 _wN=vec3(0.); float _specK=.2;\n#include <map_fragment>\n diffuseColor.rgb = ground(-1.0, _wN, _specK);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(uUltra>0.05 && dot(_wN,_wN)>1e-5){ vec3 _nn=normal+mat3(viewMatrix)*(_wN*(.25+.75*uUltra)); float _nl=length(_nn); if(_nl>1e-4) normal=_nn/_nl; }`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
        if(uUltra>0.05 && _specK>.05){ vec3 _v=normalize(vViewPosition), _l=directionalLights[0].direction, _h=normalize(_l+_v);
          float _fr=pow(clamp(1.-max(dot(normal,_v),0.),0.,1.),4.);
          totalEmissiveRadiance += min(directionalLights[0].color * pow(max(dot(normal,_h),0.),26.) * max(dot(normal,_l),0.) * _specK * (.16 + .24*_fr), vec3(3.)); }
#endif`);
    };
    m.customProgramCacheKey = () => 'terreno-mat-nm';
    return m;
  },
  // suelo fotografico: mezcla de tierra, arena, cesped, losa, bosque y grava segun el mapa, con mapa de normales
  groundGL() {
    const M = this.M;
    return SUELO_GL + `uniform sampler2D clsTex, ntex; uniform highp sampler2DArray gTex, gNorm; uniform float uUltra; varying vec3 vW;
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
      vec3 ground(float green, inout vec3 _wN, inout float _specK){
        float n3=texture2D(ntex,vW.zx/17.0).r, n4=texture2D(ntex,vW.zx/43.0).r, n1=texture2D(ntex,vW.xz/5.3).r, n2=texture2D(ntex,vW.xz/71.0).r;
        for(int i=0;i<6;i++) cw[i]=0.0; ct_=vec3(0.0);
        vec2 p=(vW.xz-vec2(${M.X0}.0,${M.Z0}.0))/${M.R}.0-0.5+(vec2(n1,texture2D(ntex,vW.zx/4.1).r)-0.74)*0.9, f=fract(p), sz=vec2(${M.rw}.0,${M.rh}.0); p=floor(p)+0.5; f=smoothstep(0.25,0.75,f);
        addC(int(texture2D(clsTex,p/sz).r*255.0+0.5),(1.0-f.x)*(1.0-f.y),n3,n4); addC(int(texture2D(clsTex,(p+vec2(1,0))/sz).r*255.0+0.5),f.x*(1.0-f.y),n3,n4);
        addC(int(texture2D(clsTex,(p+vec2(0,1))/sz).r*255.0+0.5),(1.0-f.x)*f.y,n3,n4); addC(int(texture2D(clsTex,(p+1.0)/sz).r*255.0+0.5),f.x*f.y,n3,n4);
        if(green>=0.0){ float s=cw[0]+cw[3]+cw[2]; float o=cw[3]/max(s,0.001); cw[2]=s*green; cw[3]=s*(1.0-green)*o; cw[0]=s*(1.0-green)*(1.0-o); }
        vec3 b=vec3(0.0);
        vec2 dx=dFdx(vW.xz), dy=dFdy(vW.xz);
        float gd=distance(cameraPosition,vW), gFade=uUltra>0.05 ? 1.-smoothstep(22.,48.,gd) : 0.;
        if(cw[0]>0.02) { vec3 q=textureGrad(gTex,vec3(vW.xz/3.1,0.0),dx/3.1,dy/3.1).rgb; q=mix(q,textureGrad(gTex,vec3(vW.zx/13.0,0.0),dx.yx/13.0,dy.yx/13.0).rgb,0.35); b+=cw[0]*mix(vec3(dot(q,vec3(0.3,0.59,0.11))),q,0.58)*vec3(0.99,0.95,0.90);
          if(gFade>0.01){ vec2 na=textureGrad(gNorm,vec3(vW.xz/3.1,0.0),dx/3.1,dy/3.1).xy*2.-1.; _wN+=vec3(na.x,0.,na.y)*cw[0]*gFade; } }
        if(cw[1]>0.02) { b+=cw[1]*textureGrad(gTex,vec3(vW.xz/2.7,1.0),dx/2.7,dy/2.7).rgb*(vW.y<0.35?0.72:1.0);
          if(gFade>0.01){ vec2 na=textureGrad(gNorm,vec3(vW.xz/2.7,1.0),dx/2.7,dy/2.7).xy*2.-1.; _wN+=vec3(na.x,0.,na.y)*cw[1]*gFade*.8; }
          _specK = mix(_specK, 1.35, cw[1]*(1.-smoothstep(0.15,0.55,vW.y))); }
        if(cw[2]>0.02) { b+=cw[2]*mix(textureGrad(gTex,vec3(vW.xz/2.3,2.0),dx/2.3,dy/2.3).rgb, textureGrad(gTex,vec3(vW.zx/9.7,2.0),dx.yx/9.7,dy.yx/9.7).rgb, 0.35);
          if(gFade>0.01){ vec2 na=textureGrad(gNorm,vec3(vW.xz/2.3,2.0),dx/2.3,dy/2.3).xy*2.-1.; _wN+=vec3(na.x,0.,na.y)*cw[2]*gFade*.75; } }
        if(cw[3]>0.02) { b+=cw[3]*textureGrad(gTex,vec3(vW.xz/3.2,3.0),dx/3.2,dy/3.2).rgb;
          if(gFade>0.01){ vec2 na=textureGrad(gNorm,vec3(vW.xz/3.2,3.0),dx/3.2,dy/3.2).xy*2.-1.; _wN+=vec3(na.x,0.,na.y)*cw[3]*gFade; } }
        if(cw[4]>0.02) { b+=cw[4]*textureGrad(gTex,vec3(vW.xz/2.9,4.0),dx/2.9,dy/2.9).rgb;
          if(gFade>0.01){ vec2 na=textureGrad(gNorm,vec3(vW.xz/2.9,4.0),dx/2.9,dy/2.9).xy*2.-1.; _wN+=vec3(na.x,0.,na.y)*cw[4]*gFade; } }
        if(cw[5]>0.02) { b+=cw[5]*textureGrad(gTex,vec3(vW.xz/3.7,5.0),dx/3.7,dy/3.7).rgb;
          if(gFade>0.01){ vec2 na=textureGrad(gNorm,vec3(vW.xz/3.7,5.0),dx/3.7,dy/3.7).xy*2.-1.; _wN+=vec3(na.x,0.,na.y)*cw[5]*gFade*1.1; } }
        if(uUltra>0.05){ ${TERRENO_DET} }
        return b*ct_*(0.62+0.52*n2)*(0.72+0.38*n3);
      }\n`;
  },
};
