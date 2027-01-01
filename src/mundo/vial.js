// Pintura de la calzada y bordillos: dibujados en el sombreador segun su posicion, asi el borde y el desgaste son nitidos a
// cualquier distancia (una textura de 256 pixeles repetida cada dos metros se veia borrosa).
import * as THREE from 'three';
const MUNDO = s => { s.vertexShader = 'varying vec3 vW; varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz; vU=uv;'); };
const RUIDO = `uniform sampler2D oN; varying vec3 vW; varying vec2 vU; float hv(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float nv(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hv(i),hv(i+vec2(1,0)),f.x),mix(hv(i+vec2(0,1)),hv(i+1.),f.x),f.y); }\n`;
// termoplastico blanco: liso, con el arido asomando donde mas pisan las ruedas y grietas finas
export function materialPintura(nt, off) {
  const m = new THREE.MeshLambertMaterial({ color: '#f1efe8', map: unPixel(), ...off }); m.defines = { RUGO: '.50' };
  m.onBeforeCompile = s => { s.uniforms.oN = { value: nt }; MUNDO(s); s.fragmentShader = RUIDO + s.fragmentShader.replace('#include <map_fragment>', `
    { float d=length(vViewPosition), c=1.-smoothstep(10.,34.,d), g=nv(vW.xz*1.3)*.6+nv(vW.xz*5.1)*.4, f=nv(vW.xz*46.)*.6+nv(vW.xz*97.)*.4, w=fwidth(f)+.06;
      float roto=smoothstep(.70-w,.70+w,f*.62+g*.52)*c; diffuseColor.rgb*=.90+.12*g; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.083,.080),roto*.85+ (1.-c)*.07);
      float gr=1.-smoothstep(.006,.02+fwidth(g)*.5,abs(nv(vW.xz*2.2+nv(vW.xz*6.)*.6)-.5)); diffuseColor.rgb*=1.-gr*.45*c; }`); };
  m.customProgramCacheKey = () => 'pintura-v1'; return m;
}
let _p = null; const unPixel = () => { if (_p) return _p; _p = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); _p.needsUpdate = true; return _p; }; // solo para tener coordenadas uv
// tipo 0: cara de arriba; 1: rigola; 2: cara vertical. uv: metros a lo largo, 0..1 a lo ancho
export function materialBordillo(nt, off) {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff', map: unPixel(), side: THREE.DoubleSide, ...off }); m.defines = { RUGO: '.66' };
  m.onBeforeCompile = s => { s.uniforms.oN = { value: nt }; MUNDO(s); s.vertexShader = 'attribute float tipo; varying float vTipo;\n' + s.vertexShader.replace('vU=uv;', 'vU=uv; vTipo=tipo;');
    s.fragmentShader = 'varying float vTipo;\n' + RUIDO + s.fragmentShader.replace('#include <map_fragment>', `
    vec3 _bn=vec3(0.); { float d=length(vViewPosition), cerca=1.-smoothstep(14.,46.,d), L=vTipo>.5&&vTipo<1.5?.5:1., x=vU.x/L, px=fwidth(x)*1.1+1e-4, j=abs(fract(x)-.5), junta=smoothstep(.5-.006/L-px,.5-.003/L,j)*(1.-smoothstep(.25,.8,px*4.));
      vec2 q=vW.xz+vec2(0.,vW.y*1.7); float grano=nv(q*210.)*.5+nv(q*88.)*.5, manc=nv(q*2.1)*.6+nv(q*.5)*.4, pieza=hv(vec2(floor(x+.5),vTipo*7.));
      vec3 c=vTipo<.5?vec3(.60,.585,.555):vTipo<1.5?vec3(.46,.45,.43):vec3(.52,.505,.48); c*=.90+.16*pieza; c*=mix(1.,.80+.42*grano,cerca); c*=.80+.32*manc;
      if(vTipo<.5){ float canto=1.-smoothstep(.0,.16,vU.y); c=mix(c,c*1.18,canto*.8); c*=1.-.35*smoothstep(.93,1.,vU.y); } // arista redondeada y junta con la losa
      else if(vTipo<1.5){ c*=mix(.62,1.,smoothstep(0.,.35,vU.y)); c*=1.-.45*smoothstep(.95,1.,vU.y); } // se ensucia contra el bordillo
      else { c*=mix(1.,.55,smoothstep(.35,1.,vU.y)); }
      diffuseColor.rgb=c*(1.-.62*junta); }`); };
  m.customProgramCacheKey = () => 'bordillo-v1'; return m;
}
