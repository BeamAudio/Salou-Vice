import { creaCiudadLejana, mosaico } from './lejos.js';
// Construccion del mundo por chunks: terreno, calles, aceras, edificios y mobiliario
import * as THREE from 'three';
import { muelles } from './puerto.js';
import * as TX from './tex.js';
import { props } from './models.js';
import { vegetation } from './actors.js';
import { boatMat } from './models.js';
import { b64 } from './bin.js';
import { carGeo, materiales, materialesDentro, CARCOL, CARTYPES } from './flota.js';
import { key, hash, RAIL } from './map.js';
import { Obra } from './obra.js';
import { casa, zona, casco } from './casas.js';
import { Rusas, pasoRusas } from './rusas.js';
import { pavimento, FACH } from './ejes.js';
import { detalleCalle, tapiz, muro, verja, seto, farola, pista } from './calle.js';

const _tc = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
class GB {
  constructor(attrs) { this.attrs = attrs; this.p = []; this.n = []; this.x = attrs.map(() => []); this.i = []; this.c = 0; }
  v(x, y, z, nx, ny, nz, ...e) { this.p.push(x, y, z); this.n.push(nx, ny, nz); for (let a = 0; a < this.x.length; a++) { const d = e[a]; for (let k = 0; k < d.length; k++) this.x[a].push(d[k]); } return this.c++; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  tri(a, b, c) { this.i.push(a, b, c); }
  mesh(mat, opt = {}) {
    if (!this.c) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    this.attrs.forEach(([name, sz], a) => g.setAttribute(name, new THREE.Float32BufferAttribute(this.x[a], sz)));
    g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.receiveShadow = opt.r !== false; m.castShadow = !!opt.c; return m;
  }
}
// superficie horizontal (cualquier orden de vertices): pts=[[x,y,z],...]
function flat(gb, pts, extra) {
  const ids = pts.map(p => gb.v(p[0], p[1], p[2], 0, 1, 0, ...extra(p)));
  for (let k = 1; k < pts.length - 1; k++) {
    const a = pts[0], b = pts[k], c = pts[k + 1];
    if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) >= 0) gb.tri(ids[0], ids[k], ids[k + 1]); else gb.tri(ids[0], ids[k + 1], ids[k]);
  }
}
const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const CURB = col('#d9d6cd'), ROJO = col('#a3493c'), TAPA = col('#4a4a48');
const REVOCO = ['#f5f1e6', '#efe4cb', '#e8d4ae', '#faf8f2', '#dfcdaa', '#e3c3a0'].map(col), PIED = col('#cdb994'), LADRI = col('#b06a4a');
const LUZ = { disco: [[.48, 4.25]], tripode: [[.42, 4.7]], lamp: [[1.15, 5.4]], lampalta: [[1.8, 8.9], [-1.8, 8.9]], plato: [[0, 4.4]], fernan: [[0, 3.4]], globo: [[0, 3.58]] };
const SOMBRA = new Set(['disco', 'tripode', 'marco', 'parada', 'macetero', 'expo', 'perchero', 'flotas', 'papnegra', 'lamp', 'lampalta', 'plato', 'fernan', 'globo', 'bench', 'busstop', 'fountain', 'art', 'umbrella', 'tobogan', 'columpio', 'sombra', 'recy', 'cont', 'wc', 'tank', 'chim', 'solar']);
const RANGO = { disco: 240, tripode: 240, marco: 170, parada: 170, macetero: 150, lamp: 300, lampalta: 420, plato: 220, fernan: 200, globo: 200, pylon: 900, pole: 500, antenon: 900, busstop: 240, fountain: 260, art: 240, umbrella: 260, chim: 230, ac: 210, solar: 260, tank: 260, antenna: 190, signal: 220, recy: 190, seto: 130, wc: 220 };

const dentroP = (x, z, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
const AMAR = col('#d6a62a'), BORDA = col('#b9b2a2'), TIERRA = [.62, .52, .42];
const ASF = `{ vec2 m=vMapUv*6.; float ll=abs(abs(m.y)-1.05), ro=1.-smoothstep(.12,.75,ll); vec2 q=vec2(m.x/5.3,m.y/1.9), iq=floor(q), fq=fract(q); float hp=fract(sin(dot(iq,vec2(41.7,289.1)))*4375.8); diffuseColor.rgb=mix(texture2D(map,vMapUv,9.).rgb,diffuseColor.rgb,.52);
  diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.5)*vec3(1.70,1.71,1.72)+.018; diffuseColor.rgb*=1.+.09*ro;
  if(hp>.9){ vec2 b=abs(fq-.5); float d=max(b.x-.36,b.y-.34); diffuseColor.rgb*=mix(.74+.2*fract(hp*31.),1.,smoothstep(0.,.012,d)); diffuseColor.rgb*=1.-.35*(1.-smoothstep(.006,.02,abs(d))); }
  float gr=abs(texture2D(oN,vW.xz/13.).r-texture2D(oN,vW.zx/11.+.37).r); diffuseColor.rgb*=1.-.28*(1.-smoothstep(.0,.012,gr))*step(.72,texture2D(oN,vW.xz/53.).r); }`;
export class World {
  constructor(scene, M) {
    this.scene = scene; this.M = M; this.chunks = new Map(); this.terr = new Map(); this.R = 2; this.paso = pasoRusas();
    this.P = props(); this.veg = vegetation(); this.signCache = new Map();
    this.uUltra = { value: 0 }; this.lodK = 1;
    this.uNight = { value: 0 }; this.uSun = { value: new THREE.Vector3(.4, .7, .5) }; this.rotM = new Set(); this.texSize = 384;
    this.ortho = null; this.orthoC = new Map(); this.orthoBusy = 0;
    const L = (o) => new THREE.MeshLambertMaterial(o);
    const off = (f) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
    this.m = {
      asph: Object.assign(this.photoMat('asph', .34), off(-1)), pave: Object.assign(this.photoMat('pave', .2), off(-1)), prom: Object.assign(this.photoMat('prom', .16), off(2)), dirt: this.photoMat('dirt', .2), losa: pavimento('losa', this.nt || (this.nt = TX.noiseTex()), off(-1)), rosa: pavimento('rosa', this.nt || (this.nt = TX.noiseTex()), off(-1)),
      mark: L({ map: TX.paint(), ...off(-3) }), roof: L({ map: TX.photo('roof', 4), vertexColors: true }), tile: this.tejaMat(),
      col: L({ vertexColors: true, side: THREE.DoubleSide }), rail: this.railMat(),
      pint: L({ vertexColors: true, ...off(-2) }), sue: this.sueloMat(), agua: this.aguaMat(),
      prop: L({ vertexColors: true, side: THREE.DoubleSide }), car: materiales(this.uNight || (this.uNight = { value: 0 })), cabina: materialesDentro(this.uNight), boat: boatMat(this.uNight),
      fac: this.facadeMat(), terr: this.terrainMat(),
      glow: new THREE.PointsMaterial({ map: TX.glow(), size: 3.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      pool: new THREE.MeshBasicMaterial({ map: TX.glow('rgba(255,215,140,.75)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...off(-6) }),
      beam: new THREE.MeshBasicMaterial({ map: TX.glow('rgba(255,245,215,.8)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...off(-6) }),
    };
    { // desgaste del asfalto: en las calzadas uv*6 = (metros a lo largo, metros desde el eje)
      const m = this.m.asph, antes = m.onBeforeCompile, clave = m.customProgramCacheKey();
      m.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.fragmentShader = 'float ha(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\nfloat na(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+1.),f.x),f.y); }\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q=vMapUv*6.0; float fw=max(length(fwidth(q)),1e-4), cerca=1.-smoothstep(.04,.18,fw);
          diffuseColor.rgb*=.66+.30*na(q*.11)+.10*(na(q*1.9)-.5);
          if(abs(q.y)<16.){ // calzada: rodadas mas claras y mancha de aceite en el centro de cada carril
            float c=abs(mod(q.y,3.2)-1.6); float rodada=1.-smoothstep(.18,.42,abs(c-.82)), aceite=(1.-smoothstep(.05,.45,c))*(.5+na(q*vec2(.25,2.)));
            diffuseColor.rgb*=1.+.2*rodada*(.6+.8*na(q*vec2(.07,1.)))-.26*aceite; }
          // parches de obra
          vec2 pc=floor(q/vec2(9.,2.6)), pf=q/vec2(9.,2.6)-pc; float ph=ha(pc);
          if(ph>.86){ vec2 lo=vec2(.1+.3*ha(pc+1.),.12), hi=lo+vec2(.3+.3*ha(pc+2.),.7); if(all(greaterThan(pf,lo))&&all(lessThan(pf,hi))) diffuseColor.rgb*=ph>.93?1.14:.80; }
          // grietas
          float g=abs(na(q*.55)+.45*na(q*1.7)-.72); diffuseColor.rgb*=1.-.38*(1.-smoothstep(.0,.018+fw*.04,g))*step(.52,na(q*.09+7.))*cerca;
          // tapas de registro
          float n=floor(q.x/23.); vec2 t=vec2(q.x-(n+.2+.6*ha(vec2(n,3.)))*23., q.y-(ha(vec2(n,9.))-.5)*3.); float d=length(t);
          if(d<.36){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.125,.12),.85); diffuseColor.rgb*=d>.30?1.5:.85+.3*step(.5,fract(d*14.)); }
        }`); };
      m.customProgramCacheKey = () => clave + 'desgaste';
    }
    // lejos, el terreno es la foto aerea de verdad
    this.uMo = mosaico(M); {
      const m = this.m.terr, antes = m.onBeforeCompile, clave = m.customProgramCacheKey(), U = this.uMo;
      m.onBeforeCompile = (s, r) => { antes.call(m, s, r); Object.assign(s.uniforms, U);
        s.vertexShader = 'varying vec3 vMo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMo=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = 'uniform sampler2D uMos; uniform vec4 uMosR; uniform float uHay; varying vec3 vMo;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          if(uHay>.5) diffuseColor.rgb=mix(diffuseColor.rgb, texture2D(uMos,(vMo.xz-uMosR.xy)/uMosR.zw).rgb*.82, smoothstep(160.,380.,length(vViewPosition)));`); };
      m.customProgramCacheKey = () => clave + 'mosaico';
    }
    for (const k of ['asph', 'pave', 'prom', 'dirt', 'losa', 'rosa', 'roof', 'tile', 'sue', 'fac', 'terr']) if (this.m[k]) this.relieve(this.m[k], k === 'fac' ? .035 : .022);
    this.fach = new Map(); for (const f of FACH) { const i = M.inBuilding(...f.p); if (i >= 0) this.fach.set(M.own[i], f); }
    this.poolGeo = new THREE.PlaneGeometry(18, 18).rotateX(-Math.PI / 2);
    this.setNight(0);
    this.buildGlobal();
  }
  // foto repetida + manchas a gran escala para que no se note la repeticion
  photoMat(n, k) {
    const m = new THREE.MeshLambertMaterial({ map: n === 'dirt' ? TX.photo('asph') : TX.photo(n, 12) }), nt = this.nt || (this.nt = TX.noiseTex());
    m.onBeforeCompile = s => {
      s.uniforms.oN = { value: nt }; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'uniform sampler2D oN; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float m1=(texture2D(oN,vW.xz/9.7).r-0.74)*2.2, m2=(texture2D(oN,vW.zx/37.0).r-0.74)*3.0;
        diffuseColor.rgb *= 1.0+${k.toFixed(2)}*(m1+m2); ${n === 'asph' ? ASF : n === 'pave' ? 'diffuseColor.rgb*=vec3(1.16,1.13,1.08);' : ''} ${n === 'dirt' ? 'diffuseColor.rgb = diffuseColor.rgb*vec3(1.75,1.42,0.98);' : ''}`);
    };
    m.customProgramCacheKey = () => 'foto' + n; return m;
  }
  setNight(n) {
    this.uNight.value = n; const m = this.m;
    m.glow.opacity = n; m.pool.opacity = n * .36; m.beam.opacity = n * .45;
    m.glow.visible = m.pool.visible = m.beam.visible = n > .04; for (const q of this.rotM) q.emissiveIntensity = n * .75;
  }
  tejaMat() { // teja arabe: el sol la satura demasiado, se apaga hacia la terracota real
    const m = new THREE.MeshLambertMaterial({ map: TX.photo('tile', 4), vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.6)*vec3(.92,.97,1.);'); }; return m;
  }
  aguaMat() { // agua de piscina: gresite claro, reflejos que se mueven y cielo en angulo rasante
    const m = new THREE.MeshLambertMaterial(); this.uT = { value: 0 }; m.onBeforeCompile = s => {
      s.uniforms.uT = this.uT; s.uniforms.oN = { value: this.nt || (this.nt = TX.noiseTex()) }; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'uniform float uT; uniform sampler2D oN; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        float a=texture2D(oN,vW.xz/2.3+uT*vec2(.021,.013)).r, b=texture2D(oN,vW.zx/1.9-uT*vec2(.017,.02)).r; float c=pow(1.-clamp(abs(a-b)*5.,0.,1.),3.); vec2 g=abs(fract(vW.xz*3.3)-.5); float j=smoothstep(.46,.5,max(g.x,g.y))*(1.-smoothstep(6.,22.,distance(vW,cameraPosition)));
        diffuseColor.rgb=mix(vec3(.05,.40,.56),vec3(.30,.78,.86),.35+c*.4)*(1.-j*.12); float f=pow(1.-clamp(normalize(cameraPosition-vW).y,0.,1.),4.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.76,.88),f*.7);`);
    }; return m;
  }
  // graficos ultra: la propia textura hace de relieve (juntas, ladrillos y gravilla responden al sol)
  relieve(m, alto) {
    const antes = m.onBeforeCompile, clave = m.customProgramCacheKey(), U = this.uUltra;
    m.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.uniforms.uUltra = U; s.fragmentShader = 'uniform float uUltra;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uUltra>0.){ float hh=dot(diffuseColor.rgb,vec3(.333)); vec3 p1=dFdx(-vViewPosition), p2=dFdy(-vViewPosition), r1=cross(p2,normal), r2=cross(normal,p1); float det=dot(p1,r1);
        normal=normalize(abs(det)*normal-sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2)*uUltra*${alto.toFixed(3)}); }`); };
    m.customProgramCacheKey = () => clave + 'relieve' + alto;
    return m;
  }
  sueloMat() {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), nt = this.nt || (this.nt = TX.noiseTex()), T = this.gT || (this.gT = TX.ground());
    m.onBeforeCompile = s => {
      s.uniforms.gTex = { value: T }; s.uniforms.oN = { value: nt }; s.vertexShader = 'attribute float capa; flat varying float vC; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz; vC=capa;');
      s.fragmentShader = 'uniform highp sampler2DArray gTex; uniform sampler2D oN; flat varying float vC; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float e=vC<1.5?2.7:2.3; float m1=texture2D(oN,vW.xz/7.7).r-0.74, m2=texture2D(oN,vW.zx/31.0).r-0.74; vec3 a=texture(gTex,vec3(vW.xz/e,vC)).rgb, b=texture(gTex,vec3(vW.zx/(e*3.7),vC)).rgb;
        diffuseColor.rgb *= mix(a,b,.35)*(1.0+m1*1.1+m2*1.6); if(vC>1.5) diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.12,.72),clamp(m2*3.0+.18,0.,.6));`);
    };
    return m;
  }
  railMat() { // el alfa se queda como cobertura: cristal translucido y barrotes finos a lo lejos
    const m = new THREE.MeshLambertMaterial({ map: TX.railing(), alphaTest: .1, alphaToCoverage: true, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'if(diffuseColor.a<0.1) discard;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=diffuseColor.a;'); };
    return m;
  }
  facadeMat() {
    const m = new THREE.MeshLambertMaterial(), T = TX.facades(window.SV_TEX || 384);
    m.onBeforeCompile = s => {
      s.uniforms.facTex = { value: T }; s.uniforms.ntex = { value: this.nt || (this.nt = TX.noiseTex()) }; s.uniforms.night = this.uNight; s.uniforms.sunD = this.uSun; s.uniforms.hue = { value: TX.HUECOS.r }; s.uniforms.hon = { value: TX.HUECOS.d };
      s.vertexShader = 'attribute vec2 fuv; attribute vec3 tint; attribute vec3 lay; varying vec2 vF; varying vec3 vT, vWp, vNw; flat varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF=fuv; vT=tint; vL=lay; vWp=position; vNw=normal;');
      s.fragmentShader = `uniform highp sampler2DArray facTex; uniform sampler2D ntex; uniform float night; uniform vec3 sunD; uniform vec4 hue[${TX.NL * 2}]; uniform float hon[${TX.NL}]; varying vec2 vF; varying vec3 vT, vWp, vNw; flat varying vec3 vL;\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 cell=floor(vF), fu=vF-cell; float mt=floor(vL.z/100.0+0.001), sd=vL.z-mt*100.0; float h=fract(sin(dot(cell+vec2(sd,sd*1.7),vec2(12.9898,78.233)))*43758.5453);
        float ly = floor((cell.y<0.5 ? vL.x : vL.y)+0.5), hd = fract(h*17.3);
        if(ly==24.&&hd>0.72) ly=hd>0.9?22.:25.; else if(ly==25.&&hd>0.5) ly=24.; else if(ly==27.&&hd>0.7) ly=hd>.86?2.:4.; else if(ly==4.&&hd>0.75) ly=27.; else if(ly==0.&&hd>0.86) ly=22.; else if(ly==30.&&hd>0.16) ly=hd>0.9?13.:12.;
        int il=int(ly); vec2 gx=dFdx(vF), gy=dFdy(vF);
        vec4 t = textureGrad(facTex, vec3(vF,ly), gx, gy); float jam=0., som=1., vd=length(vViewPosition);
        if(vd<95. && t.a<.76){
          vec4 rc=hue[il*2]; if(fu.x<rc.x||fu.x>rc.z||fu.y<rc.y||fu.y>rc.w) rc=hue[il*2+1];
          if(fu.x>rc.x&&fu.x<rc.z&&fu.y>rc.y&&fu.y<rc.w){
            float fd=hon[il]*(1.-smoothstep(55.,95.,vd)); vec3 N=normalize(vNw), V=normalize(vWp-cameraPosition), Tg=vec3(N.z,0.,-N.x); float vn=max(-dot(V,N),.16);
            vec2 vt=vec2(dot(V,Tg)/3.2,V.y/3.)/vn, q=fu+vt*fd; bool in_=q.x>rc.x&&q.x<rc.z&&q.y>rc.y&&q.y<rc.w;
            if(in_){ vec4 t2=textureGrad(facTex,vec3(cell+q,ly),gx,gy); if(t2.a<.76) t=t2; else jam=1.; } else jam=q.y>=rc.w?.62:q.y<=rc.y?1.25:1.;
            if(jam>0.) t=vec4(vec3(.86),1.);
            else { if((ly>13.5&&ly<20.5)||ly==31.){ if(t.a<.12){ vec2 z=clamp(q+vt*.95,rc.xy+.012,rc.zw-.012); vec4 t3=textureGrad(facTex,vec3(cell+z,ly),gx,gy); if(t3.a<.2) t.rgb=t3.rgb*.94; } }
              float sn=dot(sunD,N); if(sn>.02&&fd>.01){ vec2 z=q+vec2(dot(sunD,Tg)/3.2,sunD.y/3.)/max(sn,.12)*fd; float e=min(min(z.x-rc.x,rc.z-z.x),rc.w-z.y); som=mix(.46,1.,smoothstep(-.004,.012,e)); } }
          }
        }
        float tw = clamp((t.a-0.5)*2.0,0.,1.); float gl = jam>0. ? 0. : clamp(1.0-t.a*2.6,0.,1.);
        vec3 w = t.rgb; if(mt>0.5 && jam==0.) { float mc = mt<1.5?34.:mt<2.5?32.:33.; vec3 b1=textureGrad(facTex,vec3(vF,mc),gx,gy).rgb; w = mix(w, b1*1.06, tw); }
        vec3 c = w*mix(vec3(1.),vT,tw)*som; if(jam>0.) c*=.66*jam;
        if(vd<30.){ vec2 k1=vec2(2.4,2.25), k2=k1*4.7; float gr=textureGrad(ntex,vF*k1,gx*k1,gy*k1).r*.65+textureGrad(ntex,vF*k2,gx*k2,gy*k2).r*.35; c*=1.+(gr-.78)*.45*(1.-smoothstep(12.,30.,vd))*(1.-gl); } // grano del revoco y la piedra de cerca
        float fr = pow(1.0-abs(dot(normalize(vViewPosition),normal)),2.0);
        if(gl>0.5 && cell.y>0.5) c *= 0.62+0.75*fract(h*7.0);
        if(ly==31.) c=mix(c,vec3(dot(c,vec3(.34)))*vec3(1.0,.93,.84),gl*.75)*(1.-gl*.45);
        if(gl>0.01){ // reflejo: cielo arriba, linea de tejados y fachadas de enfrente, calle abajo
          vec3 Vg=normalize(vWp-cameraPosition), Ng=normalize(vNw), rf=normalize(reflect(Vg,Ng)+vec3(h-.5,(hd-.5)*.5,hd-.5)*.045); float cg=max(-dot(Vg,Ng),0.), F0=cell.y<0.5&&((ly>13.5&&ly<20.5)||ly==31.)?.10:.24, ff=F0+(1.-F0)*pow(1.-cg,4.);
          float az=atan(rf.z,rf.x)*5.+vWp.x*.03+vWp.z*.021, ia=floor(az), ha=fract(sin(ia*91.7)*4375.5), linea=max(.03,(.16+.3*ha)-vWp.y*.012), up=smoothstep(linea-.012,linea+.012,rf.y);
          vec3 cielo=fogColor*mix(vec3(1.02),vec3(.34,.56,.95),clamp(rf.y*1.5,0.,1.)), casa=fogColor*mix(vec3(.62,.55,.46),vec3(.78,.74,.68),fract(ha*7.3))*(.62+.2*step(.45,fract(rf.y*22.))*step(.35,fract(az*6.)));
          vec3 rr=rf.y<0.?fogColor*vec3(.42,.41,.39):mix(casa,cielo,up); c=mix(vec3(dot(c,vec3(.3,.55,.15)))*vec3(.92,1.,1.04),c,.35); c*=1.-ff*gl; totalEmissiveRadiance+=rr*ff*gl*.92; }
        float mg = fract(sin(dot(floor(vF*vec2(1.0,0.34)+sd),vec2(41.3,17.7)))*917.3);
        c *= 1.0-tw*(0.05+0.07*mg)*smoothstep(0.2,1.0,fract(vF.y));
        c *= mix(0.74,1.0,smoothstep(0.0,0.35,vF.y));
        if(vd<120.){ // la intemperie: churretes bajo cada alfeizar, manchas del revoco y el zocalo sucio
          float u=dot(vWp.xz,vec2(vNw.z,-vNw.x)), lejos=1.-smoothstep(70.,120.,vd);
          float chorro=textureGrad(ntex,vec2(u*.9,vWp.y*.05),vec2(dFdx(u)*.9,0.),vec2(dFdy(u)*.9,0.)).r, mancha=textureGrad(ntex,vec2(u,vWp.y)*.045,dFdx(vec2(u,vWp.y))*.045,dFdy(vec2(u,vWp.y))*.045).r;
          c*=1.-((1.-smoothstep(.62,.86,chorro))*.16*smoothstep(.35,1.,fract(vF.y))+(mancha-.75)*.22)*(1.-gl)*lejos;
          c=mix(c,c*vec3(.78,.74,.68),(1.-smoothstep(.05,.55,vF.y))*.7*lejos);
        }
        diffuseColor.rgb = c;
        float lit = cell.y<0.5 ? ((ly>13.5&&ly<20.5)||ly==31.||ly==5.?1.:0.) : step(fract(h*13.7),0.34);
        totalEmissiveRadiance += night*gl*lit*mix(vec3(1.0,0.62,0.3),vec3(0.95,0.85,0.66),fract(h*5.3))*(cell.y<0.5 ? t.rgb*t.rgb*0.95 : vec3(0.14+0.5*dot(t.rgb,t.rgb)/3.0)*(0.5+fract(h*29.0)));`);
    };
    return m;
  }
  terrainMat() {
    const M = this.M, m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
    const ct = new THREE.DataTexture(M.clsr, M.rw, M.rh, THREE.RedFormat, THREE.UnsignedByteType); ct.unpackAlignment = 1; ct.needsUpdate = true;
    this.uG = { clsTex: { value: ct }, ntex: { value: this.nt || (this.nt = TX.noiseTex()) }, gTex: { value: this.gT || (this.gT = TX.ground()) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uG);
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = this.groundGL() + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = ground(-1.0);');
    };
    return m;
  }
  // suelo fotografico: mezcla de tierra, arena, cesped, losa, bosque y grava segun el mapa
  groundGL() {
    const M = this.M;
    return `uniform sampler2D clsTex, ntex; uniform highp sampler2DArray gTex; varying vec3 vW;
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
        return b*ct_*(0.62+0.52*n2)*(0.72+0.38*n3);
      }\n`;
  }
  ck(x, z) { return key(Math.floor((x - this.M.X0) / 256), Math.floor((z - this.M.Z0) / 256)); }
  groundY(x, z) {
    const M = this.M; let y = M.H(x, z);
    const r = M.nearRoad(x, z, 12, e => e.cls !== 10);
    if (r) {
      const e = r.e, sw = this.sidewalkW(e.cls);
      if (r.d < e.hw) y += .06; else if (sw && r.d < e.hw + sw + 2.1 && M.urban(x, z)) y += .2; else y += .02;
    }
    for (const d of this.decks) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && inPoly(x, z, d.p)) y = Math.max(y, d.y);
    return y;
  }
  groundY_(c) { if (c.gy === undefined || Math.abs(c.x - c.gx) + Math.abs(c.z - c.gz) > 1) { c.gx = c.x; c.gz = c.z; c.gy = this.groundY(c.x, c.z) - this.M.H(c.x, c.z); } return this.M.H(c.x, c.z) + c.gy; }
  sidewalkW(c) { return c === 2 || c === 3 ? 2.8 : c === 4 ? 2.4 : c >= 5 && c <= 7 ? 1.7 : 0; }
  // ¿hay una pista deportiva en este punto (o a un par de metros)?
  enPista(x, z) {
    const P = this.M.pol;
    if (!this.cajas) { this.cajas = []; for (let i = 0; i < P.N; i++) if (P.a[i] === 7) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = P.off[i]; k < P.off[i + 1]; k++) { a = Math.min(a, P.xy[2 * k]); c = Math.max(c, P.xy[2 * k]); b = Math.min(b, P.xy[2 * k + 1]); d = Math.max(d, P.xy[2 * k + 1]); } this.cajas.push([a - 2, b - 2, c + 2, d + 2]); } }
    return this.cajas.some(q => x > q[0] && z > q[1] && x < q[2] && z < q[3]);
  }
  parkW(e) {
    if (e.park !== undefined) return e.park;
    let w = 0; const M = this.M;
    if (e.cls >= 4 && e.cls <= 6 && e.len > 25 && hash(e.i) < .86) {
      w = 2.1;
      for (let s = 3; s < e.len; s += 7) { const q = M.at(e, s); if (M.inBuilding(q.x + q.mx * (e.hw + 3), q.z + q.mz * (e.hw + 3)) >= 0 || !M.urban(q.x, q.z)) { w = 0; break; } }
    }
    return e.park = w;
  }
  // ----------------------------------------------------------------- terreno
  terrain(cx, cz) {
    const M = this.M, N = 16, pos = [], nor = [], idx = [], i0 = cx * N, j0 = cz * N;
    if (i0 + N >= M.gw || j0 + N >= M.gh || i0 < 0 || j0 < 0) return null;
    const h = (i, j) => M.hg[Math.max(0, Math.min(M.gh - 1, j)) * M.gw + Math.max(0, Math.min(M.gw - 1, i))];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const a = i0 + i, b = j0 + j; pos.push(M.X0 + a * M.G, h(a, b), M.Z0 + b * M.G);
      const nx = h(a - 1, b) - h(a + 1, b), nz = h(a, b - 1) - h(a, b + 1), l = Math.hypot(nx, 32, nz); nor.push(nx / l, 32 / l, nz / l);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * 17 + i; idx.push(a, a + 17, a + 1, a + 1, a + 17, a + 18); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, this.m.terr); m.receiveShadow = true; m.matrixAutoUpdate = false; this.scene.add(m); return m;
  }
  // ----------------------------------------------------------------- geometria fija (puerto, aeropuerto, piscinas, vias)
  buildGlobal() {
    const M = this.M, P = M.pol, col_ = new GB([['color', 3]]), mark = new GB([['uv', 2]]), asph = new GB([['uv', 2]]);
    const uvw = p => [[p[0] / 8, p[2] / 8]];
    this.decks = []; this.piers = []; this.aprons = []; this.runway = null;
    const C = c => { const v = col(c); return () => [v]; };
    for (let i = 0; i < P.N; i++) {
      const t = P.a[i], pts = [];
      for (let k = P.off[i]; k < P.off[i + 1]; k++) pts.push(new THREE.Vector2(P.xy[2 * k], P.xy[2 * k + 1]));
      const tris = THREE.ShapeUtils.triangulateShape(pts, []);
      let cx = 0, cz = 0; pts.forEach(p => { cx += p.x; cz += p.y; }); cx /= pts.length; cz /= pts.length;
      const base = M.H(cx, cz);
      const surf = (gb, yf, extra) => { for (const tr of tris) flat(gb, tr.map(k => [pts[k].x, yf(pts[k]), pts[k].y]), extra); };
      const skirt = (gb, y0, y1, c) => pts.forEach((a, k) => { const b = pts[(k + 1) % pts.length]; const v = col(c); const q = [[a.x, y0, a.y], [b.x, y0, b.y], [b.x, y1, b.y], [a.x, y1, a.y]].map(p => gb.v(p[0], p[1], p[2], 0, 1, 0, v)); gb.quad(...q); });
      if (t === 0) { surf(this.pisc || (this.pisc = new GB([])), () => base + .14, () => []); skirt(col_, base - .2, base + .22, '#f2eee4'); }
      else if (t === 1 || t === 2) {
        const y = t === 1 ? 1.25 : 2.2; surf(col_, () => y, C(t === 1 ? '#c9b893' : '#98948c')); skirt(col_, -2, y, t === 1 ? '#8f7b5c' : '#77736b');
        const xs = pts.map(p => p.x), zs = pts.map(p => p.y); this.decks.push({ p: pts, y, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
        if (t === 1) this.piers.push(pts);
      }
      else if (t === 3 || t === 4) { surf(asph, p => M.H(p.x, p.y) + (t === 3 ? .12 : .1), p => uvw(p)); }
      else if (t === 5) { surf(col_, p => M.H(p.x, p.y) + .07, C('#a9a8a2')); let a = 0; for (let k = 0; k < pts.length; k++) { const q = pts[(k + 1) % pts.length]; a += pts[k].x * q.y - q.x * pts[k].y; } this.aprons.push({ x: cx, z: cz, a: Math.abs(a / 2), p: pts }); }
      else if (t === 6) { surf(col_, p => M.H(p.x, p.y) + .1, C('#5d6266')); }
      else if (t === 7) pista(this, col_, mark, this.reja || (this.reja = new GB([['uv', 2]])), pts, i);
      if (t === 3) { // eje largo de la pista
        let best = 0, A, B; for (const a of pts) for (const b of pts) { const d = a.distanceToSquared(b); if (d > best) { best = d; A = a; B = b; } }
        if (!this.runway || best > this.runway.len ** 2) this.runway = { ax: A.x, az: A.y, bx: B.x, bz: B.y, len: Math.sqrt(best) };
      }
    }
    const rw = this.runway;
    if (rw) {
      if (rw.ax > rw.bx) [rw.ax, rw.az, rw.bx, rw.bz] = [rw.bx, rw.bz, rw.ax, rw.az];
      const dx = (rw.bx - rw.ax) / rw.len, dz = (rw.bz - rw.az) / rw.len; rw.dx = dx; rw.dz = dz;
      for (let s = 90; s < rw.len - 90; s += 55) this.line(mark, rw.ax + dx * s, rw.az + dz * s, rw.ax + dx * (s + 30), rw.az + dz * (s + 30), .9, .2);
      for (const s0 of [15, rw.len - 55]) for (let o = -16; o <= 16; o += 4) this.line(mark, rw.ax + dx * s0 - dz * o, rw.az + dz * s0 + dx * o, rw.ax + dx * (s0 + 40) - dz * o, rw.az + dz * (s0 + 40) + dx * o, 1.8, .2);
      for (const o of [-20, 20]) for (let s = 0; s < rw.len; s += 60) this.line(mark, rw.ax + dx * s - dz * o, rw.az + dz * s + dx * o, rw.ax + dx * Math.min(rw.len, s + 60) - dz * o, rw.az + dz * Math.min(rw.len, s + 60) + dx * o, .5, .2);
    }
    // vias de tren
    for (const e of M.E) {
      if (e.cls !== RAIL) continue;
      for (let s = 0; s < e.len; s += 8) {
        const a = M.at(e, s), b = M.at(e, Math.min(e.len, s + 8)), v = col('#7d746a'), r = col('#4a4d52');
        const ya = M.H(a.x, a.z), yb = M.H(b.x, b.z);
        const strip = (o0, o1, dy, c) => flat(col_, [[a.x + a.mx * o0, ya + dy, a.z + a.mz * o0], [a.x + a.mx * o1, ya + dy, a.z + a.mz * o1], [b.x + b.mx * o1, yb + dy, b.z + b.mz * o1], [b.x + b.mx * o0, yb + dy, b.z + b.mz * o0]], () => [c]);
        strip(-1.7, 1.7, .08, v); strip(-.78, -.68, .2, r); strip(.68, .78, .2, r);
      }
    }
    const mu = new GB([]), cara = (gb, q, N, ...e) => { const [a, b, , d] = q, n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(); if (n.dot(new THREE.Vector3(...N)) < 0) { n.negate(); q.reverse(); } gb.quad(...q.map(p => gb.v(p[0], p[1], p[2], n.x, n.y, n.z, ...e))); };
    muelles(M, (a, b, c, d, k, N) => cara(col_, [a, b, c, d], N, col(k)), (...q) => cara(mu, q, [0, 1, 0]));
    this.scene.add(mu.mesh(this.m.terr));
    for (const m of [this.pisc && this.pisc.mesh(this.m.agua), this.reja && this.reja.mesh(this.m.rail, { r: false }), this.cesp && this.cesp.mesh(this.m.sue), col_.mesh(this.m.col), asph.mesh(this.m.asph), mark.mesh(this.m.mark)]) if (m) this.scene.add(m);
  }
  line(gb, ax, az, bx, bz, w, dy) {
    const M = this.M, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2;
    const ya = M.H(ax, az) + dy, yb = M.H(bx, bz) + dy;
    flat(gb, [[ax + nx, ya, az + nz], [ax - nx, ya, az - nz], [bx - nx, yb, bz - nz], [bx + nx, yb, bz + nz]], p => [[p[0] / 2, p[2] / 2]]);
  }
  signMesh(text, x, y, z, ry, w = 1.3) {
    let mat = this.signCache.get(text);
    if (!mat) this.signCache.set(text, mat = new THREE.MeshLambertMaterial({ map: TX.sign(text) }));
    const g = new THREE.Group();
    for (const f of [0, Math.PI]) { const p = new THREE.Mesh(this.signGeo || (this.signGeo = new THREE.PlaneGeometry(1, .22)), mat); p.rotation.y = f; p.position.z = f ? -.02 : .02; g.add(p); }
    g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(w); return g;
  }
  // ----------------------------------------------------------------- chunk
  build(cx, cz, lod) {
    const M = this.M, k = key(cx, cz), near = lod === 0, group = new THREE.Group(), X = M.X0 + cx * 256, Z = M.Z0 + cz * 256;
    const G = {
      fac: new GB([['fuv', 2], ['tint', 3], ['lay', 3]]), roof: new GB([['uv', 2], ['color', 3]]), tile: new GB([['uv', 2], ['color', 3]]), sue: new GB([['capa', 1], ['color', 3]]), pint: new GB([['color', 3]]),
      col: new GB([['color', 3]]), rail: new GB([['uv', 2]]), asph: new GB([['uv', 2]]), pave: new GB([['uv', 2]]), prom: new GB([['uv', 2]]), dirt: new GB([['uv', 2]]), mark: new GB([['uv', 2]]), losa: new GB([['uv', 2]]), rosa: new GB([['uv', 2]]), rot: [], agua: new GB([]),
    };
    const inst = {}, parked = [], solids = [], lods = [];
    const put = (type, x, y, z, ry = 0, s = 1, sy = s, sz = s) => { const q = type + '/' + (near ? (x - X > 128 ? 1 : 0) + (z - Z > 128 ? 2 : 0) : 0); (inst[q] || (inst[q] = [])).push([x, y, z, ry, s, sy, sz]); };
    // ---- calles
    const signed = new Set(); G.sol = solids; G.evita = near ? [...(M.cP.get(k) || []).filter(p => p.t >= 3).map(p => [p.x, p.z, p.t === 5 ? 5.5 : p.t === 3 ? 4 : 2.2]), ...(M.cD.get(k) || []).map(d => [d[1], d[2], 2.6])] : [];
    if (near && M.cV) { const V = M.cV, q = cz * M.NCX + cx; for (let i = V.off[q]; i < V.off[q + 1]; i++) if (V.k[i] >> 4 !== 3) G.evita.push([X + V.x[i] + hash(i * 1.37), Z + V.z[i] + hash(i * 2.91), .75]); }
    for (const pc of M.cE.get(k) || []) this.road(G, pc, near, put, parked, group, signed);
    detalleCalle(this, G, k, near, put, parked, solids);
    // ---- edificios
    for (const i of M.cB.get(k) || []) casa(this, G, i, near, put);
    for (const h of M.cH.get(k) || []) { const c = Math.cos(0), ob = new Obra(G, h.o[0], h.o[1], h.F[0], h.F[1], M.H(h.o[0] - h.F[0] * 2, h.o[1] - h.F[1] * 2) + .12, near); h.f(ob); for (const [a, b, s, tipo = 'palm', ancho = .95] of h.palmas || []) { const x = h.o[0] + h.F[1] * a + h.F[0] * b, z = h.o[1] - h.F[0] * a + h.F[1] * b; put(tipo, x, M.H(x, z), z, hash(a * 7 + b) * 6.28, ancho, s); if (near && ancho >= .9) solids.push([x, z, .3]); } for (const [a, b, c] of h.coches || []) { const x = h.o[0] + h.F[1] * a + h.F[0] * b, z = h.o[1] - h.F[0] * a + h.F[1] * b; parked.push({ x, z, y: M.H(x, z) + .06, h: Math.atan2(-h.F[0], -h.F[1]), type: CARTYPES[(a * 7 + 40) % 4 | 0], color: CARCOL[c % CARCOL.length] }); } }
    // ---- puntos del mapa
    for (const p of M.cP.get(k) || []) {
      const y = M.H(p.x, p.z);
      if (p.t <= 2) { if (!M.cV && M.inBuilding(p.x, p.z) < 0) { put(['tree', 'palm', 'pine'][p.t], p.x, y, p.z, hash(p.x) * 6, .8 + hash(p.z) * .45); solids.push([p.x, p.z, .3]); } }
      else if (p.t === 3) {
        const r = M.nearRoad(p.x, p.z, 7, e => e.cls < 10); if (!r) continue; const q = (a, b) => [r.x + r.dx * a - r.dz * b, 0, r.z + r.dz * a + r.dx * b], hw = r.e.hw, pw = this.parkW(r.e);
        if (zona(p.x, p.z) === 'salou') { const c = [q(-1.75, -hw), q(-1.75, hw + pw), q(1.75, hw + pw), q(1.75, -hw)]; c.forEach(v => v[1] = M.H(v[0], v[2]) + .072); flat(G.pint, c, () => [ROJO]); }
        for (let o = -hw + .35; o < hw + pw - .2; o += 1) { const c = [q(-1.7, o), q(-1.7, o + .5), q(1.7, o + .5), q(1.7, o)]; c.forEach(v => v[1] = M.H(v[0], v[2]) + .085); flat(G.mark, c, v => [[v[0] / 2, v[2] / 2]]); }
        if (near && r.e.cls < 8) for (const sg of [1, -1]) { const v = q(-2.1 * sg, sg * (hw + (sg > 0 ? pw : 0) + .5)); if (M.inBuilding(v[0], v[2]) < 0 && !M.insideRoad(v[0], v[2], r.e, .3)) put('paso', v[0], M.H(v[0], v[2]) + .2, v[2], Math.atan2(-r.dx * sg, -r.dz * sg)); }
      } else if (near) {
        const r = M.nearRoad(p.x, p.z, 12, e => e.cls < 10);
        const face = r ? Math.atan2(r.x - p.x, r.z - p.z) : hash(p.x) * 6;
        let x = p.x, z = p.z;
        if (r && r.d < r.e.hw + .8 && (p.t === 4 || p.t === 5 || p.t === 7)) { const nx = -r.dz, nz = r.dx, s = (x - r.x) * nx + (z - r.z) * nz >= 0 ? 1 : -1, d = r.e.hw + 1.1; x = r.x + nx * s * d; z = r.z + nz * s * d; }
        const t = { 4: 'signal', 5: 'busstop', 6: 'bench', 7: farola(M, x, z, r ? r.e.cls : 11), 8: 'fountain', 9: 'art', 12: 'pylon' }[p.t];
        if (t && M.inBuilding(x, z) < 0) { put(t, x, this.groundY(x, z), z, p.t === 7 ? face - Math.PI / 2 : face); if (p.t !== 6) solids.push([x, z, p.t === 8 ? 2.5 : .25]); }
      }
    }
    // ---- vegetacion real: cada copa vista en la foto aerea, con su radio
    if (M.cV) {
      const V = M.cV, q = cz * M.NCX + cx, pis = M.cZ.get(k);
      for (let i = V.off[q]; i < V.off[q + 1]; i++) {
        const r = hash(i * 1.37), r2 = hash(i * 2.91); let x = X + V.x[i] + r, z = Z + V.z[i] + r2, T = V.k[i] >> 4, R = ((V.k[i] & 15) + 1) / 2; if (!near && T === 3 || T !== 3 && this.paso(x, z)) continue;
        const e = M.nearRoad(x, z, 12, e => e.cls < 10); const s = e && (x - e.x) * -e.dz + (z - e.z) * e.dx < 0 ? -1 : 1, pk = e && s > 0 ? this.parkW(e.e) : 0; if (e && e.d < e.e.hw + pk + .5) { if (T === 3) continue; const d = e.e.hw + pk + .9; if (d - e.d > 4.5) continue; x = e.x - e.dz * s * d; z = e.z + e.dx * s * d; if (M.insideRoad(x, z, e.e, .3)) continue; }
        if (M.libre.some(([a, b, d]) => Math.hypot(x - a, z - b) < d)) continue;
        if (M.inBuilding(x, z) >= 0 || pis && pis.some(p => { const u = (x - p.x) * Math.cos(p.a) + (z - p.z) * Math.sin(p.a), v = (z - p.z) * Math.cos(p.a) - (x - p.x) * Math.sin(p.a); return Math.abs(u) < p.w / 2 + .4 && Math.abs(v) < p.h / 2 + .4; })) continue; const y = M.H(x, z); const cc = M.C(x, z), duro = cc === 7 || cc === 14 || cc === 6 || cc === 16 || !!e && M.urban(x, z) && e.d < e.e.hw + pk + this.sidewalkW(e.e.cls); if (y < .3 || T !== 2 && M.C(x, z) === 11 && M.urban(x, z)) continue; const j = .92 + r * .16;
        const Hm = V.h.length ? V.h[i] / 4 : 0, alt = (h0, lo = .55, hi = 2.1) => Math.max(lo, Math.min(hi, Hm / h0)), pe = T !== 3 && T !== 1 && near ? M.nearRoad(x, z, 7, e => e.eje && e.eje.peatonal) : null; let aro = false;
        if (cc === 13 && T !== 3) continue; // en el recinto del aeropuerto lo alto son postes y aviones, no arboles
        if (T === 1 && near && e && e.e.eje && e.e.eje.linea) T = 0;
        if (T === 1) { const c = Hm > 11 ? 'washi' : R > 2.9 && Hm < 9 ? 'canaria' : 'palm', s = c === 'canaria' ? R / 3.6 : c === 'washi' ? .95 + r * .2 : Math.max(.8, Math.min(1.3, R / 2.5)); put(c, x, y, z, r * 6.28, s * j, c === 'canaria' ? alt(7.2) : c === 'washi' ? alt(12) : alt(8.8, .4, 1.7)); }
        else if (pe) { put('magnolia', x, y, z, r * 6.28, Math.max(.75, R / 1.9), alt(5.2, .7, 1.7)); aro = true; }
        else if (T === 3 && duro) { if (r < .34 && e && e.d < e.e.hw + pk + 7 && !e.e.eje) { const a = Math.atan2(e.dx, e.dz) + Math.PI / 2, gy = this.groundY(x, z); if (gy - y < .5) { put('jardinera', x, gy, z, a); put(r2 < .5 ? 'adelfa' : 'bush', x, gy + .42, z, r * 6.28, .5, .55); if (near) solids.push([x, z, .6]); } } }
        else if (T === 3) { if (r2 < .2 && R > .9) put('adelfa', x, y, z, r * 6.28, R / 1.1, alt(1.7, .5, 1.6)); else put('bush', x, y, z, r * 6.28, R / .95, alt(1.05, .5, 1.9)); }
        else if (T === 2 && R > 3.4 && Hm > 7) put('pinon', x, y, z, r * 6.28, R / 5.3, alt(10.4)); else if (T === 2) put('pine', x, y, z, r * 6.28, Math.max(.45, R / 3.1), alt(7.4));
        else if (T === 4) put('olivo', x, y, z, r * 6.28, R / 1.95, alt(4, .6, 2));
        else if (Hm && Hm < 1.7) put('bush', x, y, z, r * 6.28, R / .95, alt(1.05, .8, 1.7)); else if (Hm && Hm < 2.9) put('ficus', x, y, z, r * 6.28, Math.max(.5, R / 1.35), alt(4.5, .4));
        else if (Hm > 4.6 && R < 4.2 && e && M.urban(x, z) && e.d < e.e.hw + pk + 4.6) put('platan', x, y, z, r * 6.28, Math.max(.72, R / 2.35), alt(8.2, .55, 1.9));
        else if (R < 1.5) put('ficus', x, y, z, r * 6.28, Math.max(.7, R / 1.35), alt(4.5)); else if (R > 3.1 || Hm > 9) put('arbolon', x, y, z, r * 6.28, Math.max(.5, R / 4.3), alt(9.1)); else put('tree', x, y, z, r * 6.28, R / 2.2, alt(5.6));
        if (aro) { put('aro', x, y + .05, z, r * 6.28); solids.push([x, z, .7]); }
        else if (near && T !== 3) { solids.push([x, z, .3]); if (duro && T !== 2) { const gy = this.groundY(x, z), a = e ? Math.atan2(e.dx, e.dz) : 0, ca = Math.cos(a), sa = Math.sin(a), Q = (w, h) => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([u, v]) => [x + u * ca + v * sa, gy + h, z - u * sa + v * ca]); if (gy - y < .3) { flat(G.col, Q(.62, .012), () => [BORDA]); flat(G.sue, Q(.52, .02), () => [[0], TIERRA]); } } }
      }
    }
    // ---- monte y campo sin detalle en la foto, y sombrillas de playa
    const step = near ? 7 : 12;
    for (let a = 0; a < 256; a += step) for (let b = 0; b < 256; b += step) {
      const r = hash((X + a) * 7.31 + (Z + b) * 3.17), x = X + a + r * step, z = Z + b + hash(r * 91) * step, c = M.C(x, z), r2 = hash(r * 57.3); if (c > 5 && c !== 10 && c !== 12) continue; if (c !== 1 && M.urban(x, z) || this.paso(x, z)) continue;
      let t = null, pr = 0;
      if (c === 3) { t = 'pine'; pr = .4; } else if (c === 12) { t = 'bush'; pr = .35; } else if (c === 5) { t = 'olivo'; pr = .4; } else if (c === 2) { t = r2 < .1 ? 'pine' : 'bush'; pr = .12; }
      else if (c === 1 && near) { if (!M.playa(x, z) || this.enPista(x, z)) continue; t = 'umbrella'; pr = .2; } else if (c === 10) { t = 'pine'; pr = .05; } else if (c === 4 || c === 0) { t = 'bush'; pr = .03; }
      if (!t || r2 > pr) continue; const y = M.H(x, z); if (y < .3 || M.nearRoad(x, z, 6.5) || M.inBuilding(x, z) >= 0) continue;
      put(t, x, y, z, r * 40, t === 'umbrella' ? 1 : .7 + hash(r2 * 77) * .55);
    }
    // ---- mallas
    const add = (m) => m && group.add(m);
    const roof = G.roof.mesh(this.m.roof); add(G.fac.mesh(this.m.fac, { c: near })); add(roof); add(G.tile.mesh(this.m.tile, { c: near })); add(G.sue.mesh(this.m.sue)); add(G.pint.mesh(this.m.pint)); add(G.agua.mesh(this.m.agua));
    add(G.col.mesh(this.m.col, { c: near })); add(G.rail.mesh(this.m.rail, { r: false })); add(G.asph.mesh(this.m.asph));
    add(G.pave.mesh(this.m.pave)); add(G.prom.mesh(this.m.prom)); add(G.dirt.mesh(this.m.dirt)); add(G.mark.mesh(this.m.mark)); add(G.losa.mesh(this.m.losa)); add(G.rosa.mesh(this.m.rosa));
    if (G.rot.length) { // rotulos con el nombre real de cada local
      const { T, uv } = TX.rotulos(G.rot, window.SV_TEX > 300 ? 72 : 52), g = new GB([['uv', 2]]); G.rot.forEach((r, i) => { const [a, b, c, d] = uv[i], n = r[4], P = r[3], q = [[a, b], [c, b], [c, d], [a, d]].map((w, j) => g.v(P[j][0], P[j][1], P[j][2], n[0], 0, n[1], w)); g.quad(...q); });
      const m = new THREE.MeshLambertMaterial({ map: T, emissive: 0xffffff, emissiveMap: T, emissiveIntensity: this.uNight.value * .75, side: THREE.DoubleSide }), me = g.mesh(m); me.userData.rot = m; this.rotM.add(m); group.add(me);
    }
    const o = new THREE.Object3D(), VERDE = new Set(['plat', 'magn', 'leaf', 'deep', 'olive', 'pine', 'frond']);
    const manada = (geo, mat, l, sh, tono) => {
      const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((v, i) => { o.position.set(v[0], v[1], v[2]); o.rotation.set(0, v[3], 0); o.scale.set(v[4], v[5], v[6]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (tono) { const a = hash(v[0] * 3.3 + v[2]), b = hash(v[0] + v[2] * 5.1); im.setColorAt(i, _tc.setRGB(.82 + a * .3, .86 + b * .22, .78 + a * .2)); } });
      im.userData.t = l.t; im.castShadow = sh; im.receiveShadow = false; im.computeBoundingSphere(); return im;
    };
    for (const q in inst) {
      const l = inst[q], t = q.split('/')[0]; l.t = t; const v = this.veg[t], box = new THREE.Box3(); for (const p of l) box.expandByPoint(o.position.set(p[0], p[1], p[2])); const c = box.getCenter(new THREE.Vector3()), r = box.getSize(o.position).length() / 2;
      if (v) {
        const mk = (L, sh) => { const g = new THREE.Group(); for (const [geo, m] of L) g.add(manada(geo, m ? this.veg.mats[m] : this.m.prop, l, sh, VERDE.has(m))); group.add(g); return g; };
        // lejos, un recorte plano por arbol en vez del modelo; los setos siguen siendo modelo
        let far = null;
        if (this.imp && t !== 'seto') { const h = this.imp.de(t, v.hi); if (h) { far = manada(h.geo, h.m, l, false, true); group.add(far); } }
        if (!near) { if (!far) mk(v.lo, false); }
        else { const lo = mk(v.lo, t === 'seto'), hi = mk(v.hi, t !== 'bush'); hi.visible = false; if (far) far.visible = false;
          lods.push({ x: c.x, z: c.z, r, hi, lo, far, d: t === 'seto' ? 60 : t === 'bush' || t === 'adelfa' ? 45 : 70, max: t === 'bush' || t === 'adelfa' ? 260 : 1e9 }); }
      } else { const im = manada(this.P[t], this.m.prop, l, near && SOMBRA.has(t)); group.add(im); if (near) lods.push({ x: c.x, z: c.z, r, hi: im, d: RANGO[t] || 115 }); }
    }
    // luz de las farolas
    const L3 = []; for (const q in inst) { const z = LUZ[q.split('/')[0]]; if (z) for (const v of inst[q]) for (const [a, h] of z) L3.push([v[0] + a * Math.cos(v[3]), v[1] + h, v[2] - a * Math.sin(v[3])]); }
    if (L3.length) {
      const gp = new Float32Array(L3.length * 3), pool = new THREE.InstancedMesh(this.poolGeo, this.m.pool, L3.length);
      L3.forEach(([x, y, z], i) => { gp.set([x, y, z], i * 3); o.position.set(x, this.M.H(x, z) + .24, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pool.setMatrixAt(i, o.matrix); });
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); pg.computeBoundingSphere();
      pool.computeBoundingSphere(); group.add(pool, new THREE.Points(pg, this.m.glow));
    }
    // coches aparcados
    const byGeo = new Map();
    for (const p of parked) { const id = p.type; if (!byGeo.has(id)) byGeo.set(id, []); byGeo.get(id).push(p); }
    for (const l of byGeo.values()) {
      const im = new THREE.InstancedMesh(carGeo(l[0].type, '#ffffff', 3), this.m.car, l.length);
      l.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.h, 0); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, _tc.set(p.color)); p.mesh = im; p.idx = i; p.m = o.matrix.clone(); });
      im.computeBoundingSphere(); group.add(im); lods.push({ x: X + 128, z: Z + 128, r: 128, hi: im, d: 210 }); // la sombra la ponen los cercanos
    }
    // nada de esto se mueve: no se recalculan sus matrices en cada fotograma
    group.updateMatrixWorld(true); group.traverse(o => { o.matrixAutoUpdate = false; }); group.matrixWorldAutoUpdate = false;
    this.scene.add(group);
    return { group, lod, parked, solids, cx, cz, roof, lods };
  }
  road(G, { e, s0, s1 }, near, put, parked, group, signed) {
    const M = this.M, c = e.cls, hw = e.hw;
    const n = Math.max(1, Math.ceil((s1 - s0) / 4)), S = [];
    for (let i = 0; i <= n; i++) S.push(s0 + (s1 - s0) * i / n);
    for (let k = 1; k < e.np - 1; k++) if (e.cum[k] > s0 + .3 && e.cum[k] < s1 - .3) S.push(e.cum[k]);
    S.sort((a, b) => a - b);
    const Q = S.map(s => ({ ...M.at(e, s), s }));
    const pt = (q, o, dy) => { const x = q.x + q.mx * o, z = q.z + q.mz * o; return [x, M.H(x, z) + dy, z, q.s, o]; };
    const ribbon = (gb, o0, o1, dy, sc) => { for (let i = 0; i < Q.length - 1; i++) flat(gb, [pt(Q[i], o0, dy), pt(Q[i], o1, dy), pt(Q[i + 1], o1, dy), pt(Q[i + 1], o0, dy)], p => [[p[3] / sc, p[4] / sc]]); };
    const disc = (gb, s, r, dy, sc) => { const q = M.at(e, s), y = M.H(q.x, q.z) + dy, l = []; for (let a = 0; a < 10; a++) l.push([q.x + Math.cos(a * .6283) * r, y, q.z + Math.sin(a * .6283) * r]); flat(gb, l, p => [[p[0] / sc, p[2] / sc]]); };
    // distancia real del borde de la calle a la fachada
    const fachada = (q, side, o0, max) => { for (let d = .2; d <= max; d += .4) if (M.inBuilding(q.x + q.mx * side * (o0 + d), q.z + q.mz * side * (o0 + d)) >= 0) return d; return -1; };
    if (e.eje && e.eje.peatonal) {
      const W2 = Q.map(q => [-1, 1].map(sd => { const f = near ? fachada(q, sd, hw - 1.6, 5) : 1.6; return hw - 1.6 + (f < 0 ? 1.6 : f + .3); }));
      for (let i = 0; i < Q.length - 1; i++) flat(G.rosa, [pt(Q[i], -W2[i][0], .06), pt(Q[i], W2[i][1], .06), pt(Q[i + 1], W2[i + 1][1], .06), pt(Q[i + 1], -W2[i + 1][0], .06)], p => [[p[4], p[3]]]);
      if (!near) return; this.escaparate(G, e, s0, s1, put, [hw - 1.2, hw - 1.2]);
      for (let t = Math.ceil(s0 / 15) * 15; t < s1; t += 15) { const sd = (t / 15 | 0) % 2 ? 1 : -1, q = M.at(e, t), x = q.x + q.mx * sd * 2.5, z = q.z + q.mz * sd * 2.5; if (M.inBuilding(x, z) >= 0 || M.insideRoad(x, z, e, 1) || G.evita.some(v => Math.hypot(v[0] - x, v[1] - z) < 1)) continue; put(e.eje.farola, x, M.H(x, z) + .06, z, Math.atan2(q.mz * sd, -q.mx * sd)); G.sol.push([x, z, .3]); if (hash(t + e.i) < .5) for (const d of [1.7, 2.5]) put('sillon', x + q.dx * d, M.H(x, z) + .06, z + q.dz * d, Math.atan2(-q.mx * sd, -q.mz * sd)); }
      return;
    }
    if (c >= 10) {
      const mid = M.at(e, (s0 + s1) / 2);
      let gb = G.pave, sc = 1.6, dy = .035;
      if (c === 10 || c === 14) { gb = G.dirt; sc = 4; dy = .03; } else if (c === 11 && M.H(mid.x, mid.z) < 7) { gb = G.prom; sc = 6; dy = .045; }
      if (c === 13) { const v = col('#a4503f'); for (let i = 0; i < Q.length - 1; i++) flat(G.col, [pt(Q[i], -hw, .045), pt(Q[i], hw, .045), pt(Q[i + 1], hw, .045), pt(Q[i + 1], -hw, .045)], () => [v]); return; }
      // dentro de una plaza ya pavimentada no se pinta otra losa encima
      const plz = this.plz || (this.plz = [...new Set([...M.cA.values()].flat())].filter(A => A.k === 3 && A.s !== 3).map(A => { const R = A.r[0]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of R) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return { a, b, c, d, R, H: A.r.slice(1) }; }));
      const enPlaza = q => plz.some(P => q.x > P.a && q.x < P.c && q.z > P.b && q.z < P.d && dentroP(q.x, q.z, P.R) && !P.H.some(h => dentroP(q.x, q.z, h)));
      if (gb === G.dirt) ribbon(gb, -hw, hw, dy, sc); else { const en = Q.map(enPlaza); for (let i = 0; i < Q.length - 1; i++) if (!en[i] || !en[i + 1]) flat(gb, [pt(Q[i], -hw, dy), pt(Q[i], hw, dy), pt(Q[i + 1], hw, dy), pt(Q[i + 1], -hw, dy)], p => [[p[3] / sc, p[4] / sc]]); }
      if (c === 11 && /Carles Bu[iï]gas/.test(M.names[e.name])) {
        const losa = col('#b9aaa4'), canal = col('#45464c'), banda = (a, b, y, tono) => { for (let i = 0; i < Q.length - 1; i++) flat(G.col, [pt(Q[i], a, y), pt(Q[i], b, y), pt(Q[i + 1], b, y), pt(Q[i + 1], a, y)], () => [tono]); };
        banda(-6, 6, .058, losa); banda(-1.75, -1.45, .064, canal); banda(3.05, 3.3, .064, canal);
        if (near) for (let s = Math.ceil(s0 / 11) * 11; s < s1; s += 11) {
          const q = M.at(e, s), n = s / 11 | 0, sd = n % 2 ? 1 : -1, pon = o => [q.x + q.mx * sd * o, q.z + q.mz * sd * o], libre = ([x, z]) => M.inBuilding(x, z) < 0;
          if (n % 2 === 0) { const [x, z] = pon(4.4); if (libre([x, z])) { put('lampalta', x, M.H(x, z) + .06, z, Math.atan2(q.mz, -q.mx) + (sd < 0 ? Math.PI : 0), .72); G.sol.push([x, z, .15]); } }
          else { const [x, z] = pon(5.2); if (libre([x, z])) { put('bench', x, M.H(x, z) + .06, z, Math.atan2(-q.mx * sd, -q.mz * sd)); G.sol.push([x, z, .5]); } }
        }
        return;
      }
      if (near && c === 11 && e.len > 30) for (let s = Math.ceil(s0 / 21) * 21; s < s1; s += 21) { const q = M.at(e, s), x = q.x + q.mx * (hw - .5), z = q.z + q.mz * (hw - .5); if (M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, 1)) { put(farola(M, x, z, 11), x, M.H(x, z) + .05, z, s); if (hash(e.i + s) < .4) put('bench', x + q.dx * 3, M.H(x, z) + .05, z + q.dz * 3, Math.atan2(-q.mx, -q.mz)); } }
      return;
    }
    const pw = this.parkW(e);
    ribbon(G.asph, -hw, hw + pw, .06, 6);
    if (s0 < .1) disc(G.asph, 0, hw, .058, 6);
    if (s1 > e.len - .1) disc(G.asph, e.len, hw, .058, 6);
    // aceras con bordillo
    const sw = this.sidewalkW(c), mid = M.at(e, (s0 + s1) / 2), urb = sw && M.urban(mid.x, mid.z);
    const viejo = casco(mid.x, mid.z);
    if (urb) for (const side of [-1, 1]) {
      const in_ = side > 0 ? hw + pw : hw;
      // la acera llega hasta la fachada real; si hay jardin privado, hasta su valla
      const an = Q.map(q => { if (!near) return sw; for (let d = .3; d <= (e.eje ? 9 : 6.6); d += .45) if (M.inBuilding(q.x + q.mx * side * (in_ + d), q.z + q.mz * side * (in_ + d)) >= 0) return -d; return sw; });
      for (let i = 0; i < Q.length - 1; i++) {
        const a = Q[i], b = Q[i + 1], wa = Math.abs(an[i]), wb = Math.abs(an[i + 1]), mw = (wa + wb) / 2, mx = (a.x + b.x) / 2 + a.mx * side * (in_ + mw / 2), mz = (a.z + b.z) / 2 + a.mz * side * (in_ + mw / 2);
        if (M.insideRoad(mx, mz, e, Math.min(sw, mw) / 2 - .1) || M.insideRoad(a.x + a.mx * side * (in_ + .4), a.z + a.mz * side * (in_ + .4), e, .1)) continue;
        const A = pt(a, side * in_, .2), B = pt(b, side * in_, .2);
        const Lq = [A, pt(a, side * (in_ + wa), .2), pt(b, side * (in_ + wb), .2), B];
        if (e.eje && e.eje.acera) { const ros = M.rosas.some(r => Math.hypot(r[0] - mx, r[1] - mz) < 11.5); flat(ros ? G.rosa : G.losa, Lq, p => [ros ? [0, p[3]] : [Math.abs(p[4]) - in_, p[3]]]); }
        else flat(G.pave, Lq, p => [[p[3] / 1.6, p[4] / 1.6]]);
        flat(G.col, [pt(a, side * in_, .203), pt(a, side * (in_ + .18), .203), pt(b, side * (in_ + .18), .203), pt(b, side * in_, .203)], () => [CURB]);
        const nx = -a.mx * side, nz = -a.mz * side;
        G.col.quad(G.col.v(A[0], A[1] - .16, A[2], nx, 0, nz, CURB), G.col.v(B[0], B[1] - .16, B[2], nx, 0, nz, CURB), G.col.v(B[0], B[1], B[2], nx, 0, nz, CURB), G.col.v(A[0], A[1], A[2], nx, 0, nz, CURB));
        if (near && an[i] > 0 && an[i + 1] > 0 && !viejo && c >= 3) this.linde(G, a, b, side, in_ + sw, put, e, i);
      }
    }
    if (e.eje && e.eje.linea) for (const sd of [-1, 1]) for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], o = sd * (hw - .28); if (M.insideRoad(a.x + a.mx * o, a.z + a.mz * o, e, .6) || M.insideRoad(b.x + b.mx * o, b.z + b.mz * o, e, .6)) continue; flat(G.pint, [pt(a, o - .06, .082), pt(a, o + .06, .082), pt(b, o + .06, .082), pt(b, o - .06, .082)], () => [AMAR]); }
    // marcas viales
    const dash = (o, w, len, per) => {
      for (let t = Math.floor(s0 / per) * per; t < s1; t += per) {
        const a = Math.max(s0, t), b = Math.min(s1, t + len); if (b - a < .3) continue;
        for (let u = a; u < b - .01; u += 4) {
          const p = M.at(e, u), q = M.at(e, Math.min(b, u + 4));
          if (M.insideRoad(p.x + p.mx * o, p.z + p.mz * o, e, .3, p.dx, p.dz, true)) continue;
          flat(G.mark, [pt(p, o - w / 2, .08), pt(p, o + w / 2, .08), pt(q, o + w / 2, .08), pt(q, o - w / 2, .08)], v => [[v[0] / 2, v[2] / 2]]);
        }
      }
    };
    if (e.eje && !e.one) dash(0, .1, 2, 5.5); if (c <= 4) { if (!e.one) dash(0, .13, c <= 2 ? 6 : 3, c <= 2 ? 8 : 7); else if (hw > 3.6) dash(0, .12, 3, 8); }
    if (c <= 3) { dash(hw - .3, .14, 40, 40); dash(-hw + .3, .14, 40, 40); }
    if (pw) { dash(hw, .1, 40, 40); if (near) for (let t = Math.ceil(s0 / 5.2) * 5.2; t < s1; t += 5.2) { const p = M.at(e, t); if (M.insideRoad(p.x + p.mx * (hw + 1), p.z + p.mz * (hw + 1), e, 1.2)) continue; flat(G.mark, [pt(p, hw, .08), pt(p, hw + pw - .1, .08), [...pt(p, hw + pw - .1, .08).map((v, j) => j === 0 ? v + p.dx * .1 : j === 2 ? v + p.dz * .1 : v)], [...pt(p, hw, .08).map((v, j) => j === 0 ? v + p.dx * .1 : j === 2 ? v + p.dz * .1 : v)]], v => [[v[0] / 2, v[2] / 2]]); } }
    if (e.one && c >= 3 && near) for (let t = Math.ceil((s0 - 12) / 45) * 45 + 12; t < s1; t += 45) {
      if (t < s0) continue; const p = M.at(e, t);
      const q = (a, b) => [p.x + p.dx * a - p.dz * b, M.H(p.x, p.z) + .085, p.z + p.dz * a + p.dx * b];
      flat(G.mark, [q(-1.6, -.09), q(-1.6, .09), q(.3, .09), q(.3, -.09)], v => [[v[0], v[2]]]); flat(G.mark, [q(.3, -.42), q(.3, .42), q(1.3, 0)], v => [[v[0], v[2]]]);
    }
    if (!urb) return;
    // coches aparcados
    if (pw) for (let t = Math.ceil((s0 - 2.6) / 5.2) * 5.2 + 2.6; t < s1; t += 5.2) {
      if (t < s0 || hash(e.i * 13.7 + t) > .8) continue;
      const p = M.at(e, t), o = hw + pw / 2, x = p.x + p.mx * o, z = p.z + p.mz * o;
      if (t < 5 || t > e.len - 5 || M.insideRoad(x, z, e, 2) || M.inBuilding(x, z) >= 0) continue;
      parked.push({ x, z, y: M.H(x, z) + .06, h: Math.atan2(p.dx, p.dz), type: CARTYPES[hash(t + e.i) * 4.04 | 0], color: CARCOL[hash(t * 3 + e.i) ** 1.35 * CARCOL.length | 0] });
    }
    if (!near) return;
    // farolas segun el barrio, papeleras, contenedores y senales
    const EJ = e.eje, tipo = EJ ? EJ.farola : farola(M, mid.x, mid.z, c), cada = EJ ? 19 : tipo === 'lampalta' ? 32 : tipo === 'fernan' ? 18 : 25;
    if (sw) for (let t = Math.ceil(s0 / cada) * cada; t < s1; t += cada) {
      const side = (t / cada | 0) % 2 ? 1 : -1, p = M.at(e, t), o = side * (hw + (side > 0 ? pw : 0) + .5), x = p.x + p.mx * o, z = p.z + p.mz * o, H = M.H(x, z) + .2, ry = Math.atan2(p.mz * side, -p.mx * side);
      if (M.insideRoad(x, z, e, .5) || M.inBuilding(x, z) >= 0) continue; const v = hash(t + e.i);
      G.sol.push([x, z, .12]); put(tipo, x, H, z, tipo === 'lampalta' ? Math.atan2(p.mz, -p.mx) : ry);
      if (EJ) { if (v < .5) { put(EJ.bin, x + p.dx * 1.1, H, z + p.dz * 1.1, 0); G.sol.push([x + p.dx * 1.1, z + p.dz * 1.1, .28]); } continue; }
      if (v < .16) put('bin', x + p.dx * 1.5, H, z + p.dz * 1.5, ry - Math.PI / 2); else if (v < .24 && c < 7) put('cont', x + p.dx * 3, H, z + p.dz * 3, ry + Math.PI / 2); else if (v < .3) put('noapar', x + p.dx * 4, H, z + p.dz * 4, Math.atan2(-p.dx * side, -p.dz * side)); else if (v < .38 && c < 6) put('bench', x + p.dx * 5 + p.mx * side * .5, H, z + p.dz * 5 + p.mz * side * .5, ry - Math.PI / 2);
      if (v > .5) { const m = M.at(e, Math.min(s1, t + 7)), y = M.H(m.x, m.z) + .068, d = []; for (let q = 0; q < 10; q++) d.push([m.x + m.mx * .9 + Math.cos(q * .628) * .33, y, m.z + m.mz * .9 + Math.sin(q * .628) * .33]); flat(G.pint, d, () => [TAPA]); }
    }
    // mobiliario menudo a lo largo de la acera: motos, bicis, papeleras, vados, bolardos en las esquinas
    if (EJ) this.escaparate(G, e, s0, s1, put, [hw, hw]);
    if (sw && !EJ && c >= 3 && c <= 7) for (const side of [-1, 1]) for (let t = Math.ceil((s0 - 4) / 11) * 11 + 4; t < s1; t += 11) {
      if (t < s0 || t < 3 || t > e.len - 3) continue; const v = hash(t * 1.91 + e.i * 5.3 + side), p = M.at(e, t), pk = side > 0 ? pw : 0, P = o => [p.x + p.mx * side * o, p.z + p.mz * side * o], ry = Math.atan2(p.mz * side, -p.mx * side);
      const pon = (n, o, yy, a) => { const [x, z] = P(o); const l = n === 'moto' || n === 'bici'; if (M.inBuilding(x, z) >= 0 || M.insideRoad(x, z, e, .3) || G.evita.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + (l ? 1.6 : 0))) return; put(n, x, M.H(x, z) + yy, z, a); for (const d of l ? [-1.1, 0, 1.1] : [0]) G.sol.push([x + p.dx * d, z + p.dz * d, l ? .55 : n === 'bin' || n === 'charge' ? .25 : .08]); };
      if (Math.min(t, e.len - t) < 13) { if (v < .55) for (const d of [-1.7, 0, 1.7]) { const q = M.at(e, t + d), o = hw + pk + .38, x = q.x + q.mx * side * o, z = q.z + q.mz * side * o; if (M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, .3)) { put('bollard', x, M.H(x, z) + .2, z); G.sol.push([x, z, .08]); } } }
      else if (v < .25) pon('bin', hw + pk + .55, .2, ry - Math.PI / 2); else if (v < .33) pon('noapar', hw + pk + .45, .2, Math.atan2(-p.dx * side, -p.dz * side)); else if (v < .376 && c < 6) pon('charge', hw + pk + .6, .2, ry - Math.PI / 2);
    }
    // placas con el nombre de la calle junto a los cruces
    const name = M.names[e.name];
    if (name && !signed.has(e.name) && e.len > 18 && (M.nodes.get(e.a) || []).length > 2 && s0 < .1) {
      const p = M.at(e, 9), o = hw + pw + .7, x = p.x + p.mx * o, z = p.z + p.mz * o;
      if (!M.insideRoad(x, z, e, .4) && M.inBuilding(x, z) < 0) { signed.add(e.name); const y = M.H(x, z) + .2; put('post', x, y, z, 0, .9, .82); group.add(this.signMesh(name, x, y + 2.55, z, Math.atan2(-p.dx, -p.dz) + .5)); }
    }
  }
  // vida de calle comercial: expositores, percheros, paradas y toldos delante de los escaparates; jardineras y bolas en los cruces rosas
  escaparate(G, e, s0, s1, put, base) {
    const M = this.M, pea = !!e.eje.peatonal, alto = pea ? .06 : .2, libre = (x, z, r) => M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, .4) && !G.evita.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r), pon = (n, x, z, a, r) => { if (!libre(x, z, r)) return false; put(n, x, M.H(x, z) + alto, z, a); G.evita.push([x, z, r + .15]); G.sol.push([x, z, r * .8]); return true; };
    for (const side of [-1, 1]) for (let t = Math.ceil(s0 / 4.3) * 4.3; t < s1; t += 4.3) {
      if (t < 1.5 || t > e.len - 1.5) continue; const p = M.at(e, t), v = hash(t * 2.31 + e.i * 7.7 + side), in_ = base[side > 0 ? 1 : 0]; let f = -1; for (let d = .4; d < 9; d += .3) if (M.inBuilding(p.x + p.mx * side * (in_ + d), p.z + p.mz * side * (in_ + d)) >= 0) { f = d; break; }
      const P = (o, l = 0) => [p.x + p.mx * side * o + p.dx * l, p.z + p.mz * side * o + p.dz * l], ry = Math.atan2(-p.mx * side, -p.mz * side), cruce = M.rosas.find(r => Math.hypot(r[0] - p.x, r[1] - p.z) < 13);
      if (cruce && !pea) { const d = Math.hypot(cruce[0] - p.x, cruce[1] - p.z); if (d > 4.4) { if (v < .55) { const q = P(in_ + 1.1); if (pon('macetero', ...q, ry, .7)) put('bush', q[0], M.H(...q) + alto + .75, q[1], v * 40, .72, 1.25); } else for (const l of [-1.3, .7]) { const q = P(in_ + .5, l); pon('bola', ...q, 0, .28); } } continue; }
      if (f < 2.2) continue; const muro_ = in_ + f;
      if (v < .20) pon('expo', ...P(muro_ - .75, v * 6), v * 30, .35); else if (v < .32) pon('postales', ...P(muro_ - .7, v * 3), v * 30, .35); else if (v < .42) pon('perchero', ...P(muro_ - .8), ry, .5); else if (v < .48) pon('flotas', ...P(muro_ - .9), ry, .6); else if (v < .515) pon('cono', ...P(muro_ - .7), ry, .35); else if (v < .57) pon('reclamo', ...P(muro_ - 1.1), ry + 1.57, .35);
      else if (v < .66 && f > 3.6) { if (pon('marco', ...P(in_ + 1.15), Math.atan2(p.mz * side, -p.mx * side) + Math.PI, .9)) pon('perchero', ...P(in_ + 1.9), ry + 1.57, .3); } else if (v < .71 && f > 4) pon('parada', ...P(in_ + 1.4), Math.atan2(p.mx * side, p.mz * side), 1.2); else if (v < .77 && pea) { const q = P(in_ - .3); if (pon('mesa', ...q, v * 9, .8)) put('sombra', q[0], M.H(...q) + alto, q[1], 0); }
    }
  }
  // valla de parcela en las calles de casas y bloques con jardin
  gbSuelo() { return new GB([['capa', 1], ['color', 3]]); }
  linde(G, a, b, side, off, put, e, i) {
    const M = this.M, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, P = d => [mx + a.mx * side * (off + d), mz + a.mz * side * (off + d)], m = P(.1); if (Math.hypot(b.x - a.x, b.z - a.z) < 1.2) return;
    const c = M.C(...P(1.6)); if (c !== 14 && c !== 0 && c !== 2 && c < 15) return; if (M.insideRoad(m[0], m[1], e, .7) || M.insideRoad(...P(2.5), e, .2)) return;
    let bi = -1; for (const d of [2, 4, 6, 9, 12, 16, 20]) { const q = P(d); if (M.insideRoad(q[0], q[1], e, 0)) return; bi = M.inBuilding(q[0], q[1]); if (bi >= 0) break; } if (bi < 0) return; const st = M.bld.a[bi]; if (st > 2 && st !== 7 || M.hito.has(bi) || M.shops.has(bi)) return; if (!this.hl) this.hl = [...M.cH.values()].flat(); for (const h of this.hl) if (Math.hypot(h.o[0] - mx, h.o[1] - mz) < 24) return;
    const h = hash(bi * 1.7), h2 = hash(bi * 3.1 + i), A = [a.x + a.mx * side * (off + .1), a.z + a.mz * side * (off + .1)], B = [b.x + b.mx * side * (off + .1), b.z + b.mz * side * (off + .1)], c1 = REVOCO[hash(bi * 5.3) * REVOCO.length | 0], back = d => [[a.x + a.mx * side * (off + d), a.z + a.mz * side * (off + d)], [b.x + b.mx * side * (off + d), b.z + b.mz * side * (off + d)]];
    if (h2 > .86) { muro(M, G, A, [A[0] + (B[0] - A[0]) * .06, A[1] + (B[1] - A[1]) * .06], 1.9, c1, 12, .34); verja(M, G, A, B, .08, 1.65, h < .5 ? 0 : 1); return; }
    if (st === 2 || h < .32) { muro(M, G, A, B, .6, c1); verja(M, G, A, B, .64, .95, h < .2 ? 0 : 1); if (h < .26) seto(M, put, ...back(.65), 1.45); }
    else if (h < .54) muro(M, G, A, B, 1.55 + h * .5, c1); else if (h < .66) { muro(M, G, A, B, .85, PIED, 33, .3); verja(M, G, A, B, .9, .9, 0); } else if (h < .74) muro(M, G, A, B, 1.35, LADRI, 34); else if (h < .9) { muro(M, G, A, B, .45, c1); seto(M, put, ...back(.3), 1.75); } else { muro(M, G, A, B, .95, c1); verja(M, G, A, B, 1, .7, 0); }
  }
  drop(ch) {
    for (const p of ch.parked) this.undetail(p);
    this.scene.remove(ch.group);
    ch.group.traverse(o => { if (o.userData.rot) { this.rotM.delete(o.userData.rot); o.userData.rot.map.dispose(); o.userData.rot.dispose(); } if (o.isInstancedMesh) o.dispose(); else if ((o.isMesh || o.isPoints) && o.geometry !== this.signGeo) o.geometry.dispose(); });
  }
  // ----------------------------------------------------------------- ortofoto: suelo y cubiertas con la foto aerea real
  orthoLoad(a, b, res) {
    const M = this.M, S = 352, x0 = M.X0 + a * 256 - 48, z0 = M.Z0 + b * 256 - 48, baked = window.SV_TILES, z = baked ? 17 : res > 1000 ? 19 : res > 500 ? 18 : 17, n = 2 ** z;
    const lon = x => M.lon0 + x / M.kx, lat = v => M.lat0 - v / M.ky;
    const tx = lo => (lo + 180) / 360 * n, ty = la => (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n;
    const c = document.createElement('canvas'); c.width = c.height = res; const g = c.getContext('2d');
    g.fillStyle = '#a89c84'; g.fillRect(0, 0, res, res);
    const jobs = [];
    for (let i = Math.floor(tx(lon(x0))); i <= Math.floor(tx(lon(x0 + S))); i++) for (let j = Math.floor(ty(lat(z0))); j <= Math.floor(ty(lat(z0 + S))); j++) {
      jobs.push(new Promise(ok => {
        const tm = setTimeout(() => ok(0), 15000), done = v => { clearTimeout(tm); ok(v); };
        const im = new Image(); im.crossOrigin = 'anonymous';
        im.onerror = () => done(0);
        im.onload = () => {
          const lo0 = i / n * 360 - 180, lo1 = (i + 1) / n * 360 - 180, la = q => Math.atan(Math.sinh(Math.PI * (1 - 2 * q / n))) * 180 / Math.PI;
          const px = ((lo0 - M.lon0) * M.kx - x0) / S * res, px1 = ((lo1 - M.lon0) * M.kx - x0) / S * res, py = (-(la(j) - M.lat0) * M.ky - z0) / S * res, py1 = (-(la(j + 1) - M.lat0) * M.ky - z0) / S * res;
          g.drawImage(im, px, py, px1 - px + .6, py1 - py + .6); done(1);
        };
        if (baked) { const q = baked[i + '/' + j]; if (q) im.src = 'data:image/jpeg;base64,' + b64(q); else done(0); }
        else im.src = this.ortho.replace('{z}', z).replace('{x}', i).replace('{y}', j);
      }));
    }
    return Promise.all(jobs).then(r => {
      const good = r.filter(Boolean).length;
      if (good) this.orthoOk = true; else if (!baked && !this.orthoOk && (this.orthoBad = (this.orthoBad || 0) + 1) > 5) this.ortho = null; // sin red o bloqueado: suelo dibujado
      if (good < r.length * (baked ? 1 : .8)) return null;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
      const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
      m.onBeforeCompile = s => {
        s.uniforms.oTex = { value: t }; s.uniforms.oOrg = { value: new THREE.Vector2(x0, z0) };
        s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
        Object.assign(s.uniforms, this.uG);
        s.fragmentShader = 'uniform sampler2D oTex; uniform vec2 oOrg;\n' + this.groundGL() + s.fragmentShader.replace('#include <map_fragment>', `
          vec3 ph = texture2D(oTex,(vW.xz-oOrg)/352.0).rgb; float lm = dot(ph,vec3(.3,.59,.11));
          ph = mix(vec3(lm),ph,1.12)*0.74; float nr = 1.0-smoothstep(26.0,110.0,length(vViewPosition));
          if(nr>0.0){ vec3 pb = texture2D(oTex,(vW.xz-oOrg)/352.0,4.5).rgb; float gn = smoothstep(0.0,0.05,pb.g-max(pb.r,pb.b)); vec3 d = ground(gn); float dl = dot(d,vec3(.3,.59,.11)); d = mix(d, d*(ph/max(dl,0.05)), 0.22); ph = mix(ph,d,nr*0.94); }
          diffuseColor.rgb = ph;`);
      };
      m.customProgramCacheKey = () => 'orto';
      const rm = new THREE.MeshLambertMaterial(); rm.onBeforeCompile = s => {
        s.uniforms.oTex = { value: t }; s.uniforms.oOrg = { value: new THREE.Vector2(x0, z0) }; s.uniforms.ntex = this.uG.ntex;
        s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = 'uniform sampler2D oTex,ntex; uniform vec2 oOrg; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = texture2D(oTex,(vW.xz-oOrg)/352.0).rgb*0.78*(0.7+0.4*texture2D(ntex,vW.xz/2.1).r);');
      }; rm.customProgramCacheKey = () => 'orto-tejado';
      return { m, t, r: rm };
    });
  }
  orthoStep(cx, cz) {
    if (!this.ortho) return;
    const R = this.R;
    for (let ring = 0; ring <= R && this.orthoBusy < 2; ring++) for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring || this.orthoBusy >= 2) continue;
      const a = cx + i, b = cz + j, k = key(a, b), res = ring === 0 && !window.SV_TILES ? 1536 : ring <= 1 ? 768 : 384;
      let e = this.orthoC.get(k);
      if (!e) this.orthoC.set(k, e = { a, b, res: 0 });
      if (e.res >= res || e.loading) continue;
      e.loading = true; this.orthoBusy++;
      this.orthoLoad(a, b, res).then(r => {
        e.loading = false; this.orthoBusy--; e.res = res;
        if (!r) return; if (this.orthoC.get(k) !== e) { r.t.dispose(); r.m.dispose(); r.r.dispose(); return; }
        e.m?.dispose(); e.r?.dispose(); e.t?.dispose(); e.m = r.m; e.r = r.r; e.t = r.t;
      });
    }
    for (const [k, e] of this.orthoC) {
      const far = Math.max(Math.abs(e.a - cx), Math.abs(e.b - cz)) > R + 1;
      const t = this.terr.get(k), c = this.chunks.get(k);
      if (t?.m) t.m.material = !far && e.m ? e.m : this.m.terr;
      if (c?.roof) c.roof.material = !far && e.r ? e.r : this.m.roof;
      if (far) { e.m?.dispose(); e.r?.dispose(); e.t?.dispose(); this.orthoC.delete(k); }
    }
  }
  // carga incremental alrededor del jugador; devuelve cuantos faltan
  update(x, z, budget, high) {
    (this.rusas ||= new Rusas(this.scene, this.M, this.m.col, this.R > 2)).update(x, z, Date.now() / 1000);
    this.uT.value = performance.now() / 1000 % 1000;
    const M = this.M, cx = Math.floor((x - M.X0) / 256), cz = Math.floor((z - M.Z0) / 256), R = this.R + (high ? 2 : 0);
    // volando alto se ve la zona como en la foto aerea: huellas y alturas reales sobre la ortofoto, sin el detalle de calle
    this.aire = this.alto > (this.aire ? 110 : 140); const TR = R + 3;
    let made = 0, missing = 0;
    const need = [];
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const a = cx + i, b = cz + j; if (a < 0 || b < 0 || a >= M.NCX || b >= M.NCZ) continue;
      const lod = Math.max(Math.abs(i), Math.abs(j)) <= 1 ? 0 : 1, c = this.chunks.get(key(a, b));
      if (!c || (c.lod !== lod && !(c.lod === 0 && Math.max(Math.abs(i), Math.abs(j)) === 2))) need.push([i * i + j * j, a, b, lod]);
    }
    need.sort((p, q) => p[0] - q[0]);
    for (const c of this.chunks.values()) c.group.visible = !this.aire;
    for (const t of this.terr.values()) if (t.m) t.m.visible = !this.aire;
    if (this.aire) need.length = 0;
    for (const [, a, b, lod] of need) {
      if (made >= budget) { missing++; continue; }
      const old = this.chunks.get(key(a, b)); if (old) this.drop(old);
      this.chunks.set(key(a, b), this.build(a, b, lod)); made++;
    }
    for (const [k, c] of this.chunks) if (Math.abs(c.cx - cx) > R + 1 || Math.abs(c.cz - cz) > R + 1) { this.drop(c); this.chunks.delete(k); }
    let tm = 0;
    for (let i = -TR; i <= TR; i++) for (let j = -TR; j <= TR; j++) {
      const a = cx + i, b = cz + j, k = key(a, b); if (this.terr.has(k)) continue;
      if (tm++ > 6 && budget < 20) break;
      this.terr.set(k, { m: this.terrain(a, b), a, b });
    }
    this.orthoStep(cx, cz); this.detailParked(x, z); this.detalle(x, z);
    (this.lejos ||= creaCiudadLejana(this.scene, M, this.uMo)).paso(cx, cz, this.aire ? 12 : TR, this.chunks, this.aire);
    for (const [k, t] of this.terr) if (Math.abs(t.a - cx) > TR + 1 || Math.abs(t.b - cz) > TR + 1) { if (t.m) { this.scene.remove(t.m); t.m.geometry.dispose(); } this.terr.delete(k); }
    return missing;
  }
  detalle(x, z) {
    if ((this.deT = (this.deT || 0) + 1) % 8 !== 1) return; const f = [.62, .85, 1.15][this.R - 1] || 1;
    for (const c of this.chunks.values()) for (const l of c.lods) { const d = Math.hypot(l.x - x, l.z - z) - l.r, n = d < l.d * f * this.lodK; l.hi.visible = n; if (l.lo) { const lejos = !!l.far && d > 125 * f * this.lodK; l.lo.visible = !n && !lejos && d < l.max; if (l.far) l.far.visible = lejos && d < l.max; } }
  }
  near(x, z) {
    const M = this.M, cx = Math.floor((x - M.X0) / 256), cz = Math.floor((z - M.Z0) / 256), r = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = this.chunks.get(key(cx + i, cz + j)); if (c) r.push(c); }
    return r;
  }
  // los aparcados se dibujan simples; los 5 mas cercanos completos y hasta 44 a medio detalle, una sola malla por tipo
  detailParked(x, z) {
    if ((this.dpT = (this.dpT || 0) + 1) % 12) return;
    const l = []; for (const c of this.near(x, z)) for (const p of c.parked) { const d = Math.hypot(p.x - x, p.z - z); if (d < 62) l.push([d, p]); }
    l.sort((a, b) => a[0] - b[0]); const now = new Map(), was = this.dp || (this.dp = new Set());
    l.slice(0, 44).forEach(([d, p], i) => now.set(p, i < 5 && d < 15 ? 0 : 1));
    for (const p of was) if (!now.has(p)) this.undetail(p, true);
    const mid = this.mid || (this.mid = {}); for (const t in mid) mid[t].count = 0;
    for (const [p, q] of now) {
      if (!was.has(p)) { was.add(p); p.mesh.setMatrixAt(p.idx, ZERO); p.mesh.instanceMatrix.needsUpdate = true; }
      if (q) { if (p.hi) { this.scene.remove(p.hi); p.hi = null; } let m = mid[p.type]; if (!m) { m = mid[p.type] = new THREE.InstancedMesh(carGeo(p.type, '#ffffff', 1), this.m.car, 44); m.count = 0; m.castShadow = true; m.frustumCulled = false; this.scene.add(m); } m.setMatrixAt(m.count, p.m); m.setColorAt(m.count++, _tc.set(p.color)); }
      else if (!p.hi) { p.hi = new THREE.Mesh(carGeo(p.type, p.color, 0), this.m.car); p.hi.matrixAutoUpdate = false; p.hi.matrix.copy(p.m); p.hi.castShadow = true; this.scene.add(p.hi); }
    }
    for (const t in mid) { mid[t].visible = mid[t].count > 0; mid[t].instanceMatrix.needsUpdate = true; if (mid[t].instanceColor) mid[t].instanceColor.needsUpdate = true; }
  }
  undetail(p, back) { if (p.hi) { this.scene.remove(p.hi); p.hi = null; } this.dp?.delete(p); if (back) { p.mesh.setMatrixAt(p.idx, p.m); p.mesh.instanceMatrix.needsUpdate = true; } }
  takeParked(c, p) {
    this.undetail(p); this.dpT = 11;
    c.parked.splice(c.parked.indexOf(p), 1);
    p.mesh.setMatrixAt(p.idx, new THREE.Matrix4().makeScale(0, 0, 0)); p.mesh.instanceMatrix.needsUpdate = true;
  }
}
function inPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > z) !== (p[j].y > z) && x < (p[j].x - p[i].x) * (z - p[i].y) / (p[j].y - p[i].y) + p[i].x) c = !c;
  return c;
}
