// Cielo atmosferico, nubes volumetricas rapidas, mar mediterraneo y ciclo dia/noche
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';
import { ahoraS } from './core/reloj.js';
const K = [ // hora, cenit, horizonte, sol, intensidad, cielo, suelo, intensidad, noche
  [0, '#080e1d', '#1b2538', '#9ab0dc', .36, '#30426b', '#5c422c', .68, 1],
  [5.5, '#121c3a', '#443e5c', '#a2b4de', .42, '#3a4b72', '#6a4c32', .74, 1],
  [7, '#3c68a6', '#ecc096', '#ffd098', 2.25, '#c4d2e4', '#98826a', 1.14, .12],
  [10, '#2c63a6', '#cbdbe5', '#fff6e8', 3.40, '#c6d8ec', '#a69680', 1.32, 0],
  [15.5, '#3065a2', '#d2dce2', '#ffefd4', 3.30, '#cad9e8', '#aa9476', 1.28, 0],
  [17.4, '#345ea0', '#e4c8a6', '#ffd092', 3.05, '#c8d2e2', '#a68968', 1.20, 0],
  [19.05, '#364d86', '#f0a272', '#ff9f64', 2.85, '#c4a89e', '#926c52', 1.12, .08],
  [20.1, '#1c284f', '#9c686e', '#d08672', .90, '#62688f', '#725646', .90, .68],
  [21.3, '#080e1d', '#1b2538', '#9eb4e0', .38, '#32446c', '#5c432c', .70, 1],
  [24, '#080e1d', '#1b2538', '#9eb4e0', .38, '#32446c', '#5c432c', .70, 1],
].map(k => k.map(v => typeof v === 'string' ? new THREE.Color(v) : v));
// reloj comun a todos los jugadores: 30 min reales = 1 dia, con la noche mas corta
export function autoHour() {
  const u = (ahoraS() / 1800 + .3) % 1, seg = [[0, 8], [.6, 18], [.77, 20.6], [.9, 29], [1, 32]];
  let i = 0; while (u > seg[i + 1][0]) i++;
  return (seg[i][1] + (seg[i + 1][1] - seg[i][1]) * (u - seg[i][0]) / (seg[i + 1][0] - seg[i][0])) % 24;
}
const TACTIL = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export function createSky(scene, renderer) {
  const sunDir = new THREE.Vector3(.4, .7, .5).normalize();
  const U = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sun: { value: sunDir }, night: { value: 0 }, t: { value: 0 } };
  const sun = new THREE.DirectionalLight(0xffffff, 2.5), hemi = new THREE.HemisphereLight();
  sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: 10, far: 450 });
  sun.shadow.bias = -.00025; sun.shadow.normalBias = .075; scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.FogExp2(0xbedbf2, 0.0011);
  const uNubesA = { value: null }, uNubesB = { value: null }, uFunde = { value: 0 };
  // ---- nubes volumetricas: el cielo entero en una textura que se repinta poco a poco, en franjas, y se funde con la anterior.
  // [ancho, alto, franjas, pasos del rayo, octavas]; a mas calidad, mas grande y mas fina.
  const TAMS = [[512, 192, 48, 12, 4], [1024, 384, 84, 16, 5], [1536, 512, 104, 20, 5], [2048, 768, 128, 24, 6]]; let [NW, NH, NF] = TAMS[1], tam = 1;
  const nubes = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(NW, NH, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
  const uCicloT = { value: 0 }, uDeriva = { value: new THREE.Vector2(13, 7) }, uNubesPx = { value: new THREE.Vector2(NW, NH) }, uDerivaYa = { value: new THREE.Vector2(13, 7) }, uFinas = { value: 1 };
  // las nubes salen del reloj comun: dos jugadores miran al cielo y ven la misma
  const deriva = v => { const s = ahoraS() % 86400; v.set(13 + s * .0074, 7 + s * .0041); return s; };
  function tamanoNubes(q) { const k = Math.max(0, Math.min(3, q)); if (k === tam) return; tam = k; let P, O; [NW, NH, NF, P, O] = TAMS[k]; for (const rt of nubes) rt.setSize(NW, NH); uNubesPx.value.set(NW, NH); nubesMat.defines.PASOS = P; nubesMat.defines.OCT = O; nubesMat.needsUpdate = true; uFinas.value = k ? 1 : .65; hechas = false; franja = 0; listas = 0; }
  const nubesMat = new THREE.ShaderMaterial({ defines: { PASOS: 16, OCT: 5 }, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { sun: U.sun, sunCol: U.sunCol, hor: U.hor, zen: U.zen, night: U.night, t: uCicloT, uDeriva, uNubes: CLIMA.uNubes },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform vec3 sun,sunCol,hor,zen; uniform float night,t,uNubes; uniform vec2 uDeriva; varying vec2 u;
    float h(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
    // ruido trilineal quintico (derivada C2 continua): cero cuadriculas ni bloques en los bordes de las nubes
    float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    const mat2 ROT=mat2(.80,-.60,.60,.80);
    // fBM con rotacion por octava para cumulos organicos y esponjosos en vez de formas cuadradas
    float forma(vec3 p, int o){ float s=0., a=.52, tot=0.;
      for(int i=0;i<6;i++){ if(i>=o) break;
        float v=n(p); s+=a*(i<2?v:smoothstep(.15,.95,v)*.85+.15); tot+=a;
        p.xz=ROT*p.xz; p=p*2.07+vec3(4.3,2.1,7.9); a*=.49; }
      return s/max(tot,.001); }
    float hg(float c, float g){ float g2=g*g; return (1.-g2)/(4.*3.14159265*pow(max(1.+g2-2.*g*c,.02),1.5)); }
    float dens(vec3 p, int o){
      float alt=clamp((p.y-1.)/.66,0.,1.); vec2 xz=p.xz+uDeriva;
      float w1=n(vec3(xz*.46,t*.0022)), w2=n(vec3((ROT*xz)*1.08+11.3,t*.0032));
      float mapa=w1*.68+w2*.32;
      float hay=smoothstep(.76-.52*uNubes,.97-.48*uNubes,mapa);
      if(hay<=.002) return 0.;
      // perfil de cumulo mediterraneo: base suave, cuerpo redondeado y cimas algodonosas
      float cima=.34+.66*hay;
      float perfil=smoothstep(0.,.14,alt)*smoothstep(cima,cima*.32,alt);
      vec3 q=vec3(xz.x,p.y*.95+t*.0018,xz.y)*vec3(2.4,2.8,2.4);
      q.xz+=vec2(w2-.5,w1-.5)*.45; // distorsion suave de dominio
      float bultos=forma(q,o);
      float base=hay*perfil*1.65;
      float eros=mix(.58,.24,smoothstep(.25,.75,alt));
      return clamp((base-(1.-bultos)*eros)*1.85,0.,1.);
    }
    void main(){
      float az=(u.x-.5)*6.2831853, y=max(u.y*u.y,.014); vec3 d=normalize(vec3(cos(az)*sqrt(1.-y*y), y, sin(az)*sqrt(1.-y*y)));
      float t0=1./d.y, t1=min(1.66/d.y, t0+3.3), paso=(t1-t0)/float(PASOS);
      float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float s=t0+paso*(.25+.5*ign);
      vec3 luz=normalize(vec3(sun.x, max(sun.y,.10), sun.z));
      float cSun=dot(d,sun);
      float phase=mix(hg(cSun,.35), hg(cSun,.76), .38)*2.4;
      vec3 alta=mix(sunCol, vec3(1.,.98,.94), .38)*.88+vec3(.38,.42,.48);
      vec3 baja=mix(zen,hor,.62)*.64+vec3(.09,.12,.19);
      float dia=1.-night;
      vec3 col=vec3(0.); float tr=1.;
      for(int i=0;i<PASOS;i++){
        vec3 p=d*s; float r=dens(p,OCT);
        if(r>.008){
          float alt=clamp((p.y-1.)/.66,0.,1.);
          float tapa=dens(p+luz*.055,3)*.75+dens(p+luz*.15,3)*.85+dens(p+luz*.34,2)*.7;
          // Beer-Lambert + efecto powder (borde iluminado por dispersion multiple)
          float beer=exp(-tapa*1.55), powder=1.-exp(-tapa*2.6);
          float L=mix(beer, beer*mix(.55,1.28,powder), .55);
          // multi-scattering suave en la base del cumulo
          vec3 sombra=mix(baja*(.78+.42*alt), hor*.72, (1.-alt)*.38);
          vec3 luzSol=alta*L + sunCol*clamp(phase,0.,2.2)*exp(-tapa*.55)*.38*dia;
          vec3 c=mix(sombra, luzSol, clamp(L*.92+alt*.18,0.,1.));
          c=mix(c, vec3(.28,.32,.40), smoothstep(.55,1.,uNubes)*.68)*(1.-night*.86);
          float st=1.-exp(-r*paso*6.8);
          col+=c*st*tr;
          tr*=1.-st;
          if(tr<.025) break;
        }
        s+=paso;
      }
      float a=1.-tr;
      float lejos=exp(-y*11.);
      col=mix(col, hor*a, lejos*.80);
      a*=1.-lejos*.28;
      gl_FragColor=vec4(clamp(col,vec3(0.),vec3(8.)),clamp(a,0.,1.)); }` });
  const nubesEscena = new THREE.Scene(), nubesCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), nubesMat); q.frustumCulled = false; nubesEscena.add(q); }
  let franja = 0, ciclo = 0, hechas = false, listas = 0;
  function franjaEn(rt, k) {
    rt.scissorTest = k >= 0; if (k >= 0) rt.scissor.set(Math.floor(k * NW / NF), 0, Math.ceil(NW / NF), NH);
    renderer.setRenderTarget(rt); renderer.render(nubesEscena, nubesCam);
  }
  function pintaNubes() {
    const antes = renderer.getRenderTarget(), tono = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    if (!hechas) { for (const rt of nubes) { renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); } hechas = true; listas = 0; }
    {
      if (franja === 0) uCicloT.value = deriva(uDeriva.value); deriva(uDerivaYa.value);
      franjaEn(nubes[(ciclo + 2) % 3], franja);
      if (++franja >= NF) { franja = 0; ciclo = (ciclo + 1) % 3; listas = Math.min(2, listas + 1); }
    }
    uNubesA.value = nubes[ciclo % 3].texture; uNubesB.value = nubes[(ciclo + 1) % 3].texture; uFunde.value = franja / NF;
    renderer.setRenderTarget(antes); renderer.toneMapping = tono;
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 40, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uNubes: CLIMA.uNubes, uViento: CLIMA.uViento, uNubesTex: uNubesB, uNubesAnt: uNubesA, uFunde, uNubesPx, uDerivaYa, uFinas },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 sun,hor,zen,sunCol; uniform float t,night,uNubes; uniform vec3 uViento; uniform sampler2D uNubesTex, uNubesAnt; uniform float uFunde, uFinas; uniform vec2 uNubesPx, uDerivaYa; varying vec3 d;
    float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
    // ruido quintico 2D con rotacion para cirros suaves y sedosos (sin cuadriculas)
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    const mat2 R2=mat2(.80,-.60,.60,.80);
    float fbm2(vec2 p){ float s=0., a=.52; for(int i=0;i<4;i++){ s+=a*vn(p); p=R2*p*2.04+vec2(3.7,1.9); a*=.48; } return s; }
    // muestreo bicubico B-spline suave (siempre positivo: cero halo oscuro ni cuadros)
    vec4 bic(sampler2D T, vec2 u){
      vec2 p=u*uNubesPx-.5, f=fract(p), i=floor(p);
      vec2 f2=f*f, f3=f2*f;
      vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(3.*f3-6.*f2+4.)/6., w2=(-3.*f3+3.*f2+3.*f+1.)/6., w3=f3/6.;
      vec2 g0=w0+w1, g1=w2+w3;
      vec2 t0=(i-.5+w1/g0)/uNubesPx, t1=(i+1.5+w3/g1)/uNubesPx;
      return mix(mix(texture2D(T,vec2(t0.x,t0.y)), texture2D(T,vec2(t1.x,t0.y)), g1.x),
                 mix(texture2D(T,vec2(t0.x,t1.y)), texture2D(T,vec2(t1.x,t1.y)), g1.x), g1.y);
    }
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float s=max(dot(v,sun),0.), dia=1.-night;
      // dispersion atmosferica Rayleigh + Mie: horizonte calido hacia el sol, cenit mediterraneo profundo
      vec3 c=mix(hor, zen, pow(y,0.44));
      float mie=exp(-y*8.5)*(0.36+0.64*pow(s,3.));
      c=mix(c, mix(hor*1.06+0.01, sunCol*.92+hor*.22, pow(s,2.4)*.78), mie*0.66);
      c+=sunCol*(pow(s,8.)*0.16+pow(s,48.)*0.34)*dia;
      float tapa=smoothstep(.45,1.,uNubes);
      // capa alta de cirros finos y alargados (siempre a resolucion de pantalla, 100% suave)
      if(v.y>.02){
        vec2 cq=v.xz/(v.y+.24)*1.35+uDerivaYa*.22;
        cq.x*=1.55;
        vec2 cw=vec2(fbm2(cq*.7), fbm2(cq*.7+vec2(5.2,1.3)))-.5;
        float cirrus=smoothstep(.54,.86,fbm2(cq+cw*.95))*smoothstep(.02,.20,v.y)*(1.-tapa*.55)*.38;
        vec3 cirCol=mix(hor*1.12, sunCol*1.05+vec3(.25), pow(s,2.)*.65)*(1.-night*.82);
        c=mix(c, cirCol, cirrus);
      }
      // nubes volumetricas con filtrado B-spline positivo (sin recorte ni cuadritos)
      vec2 dir=normalize(v.xz+vec2(1e-5)); vec2 nu=vec2(atan(dir.y,dir.x)/6.2831853+.5, sqrt(y));
      vec4 nb=mix(bic(uNubesAnt,nu), bic(uNubesTex,nu), uFunde);
      if(nb.a>.004&&v.y>.02){
        vec2 q=(v.xz/max(v.y,.06))*1.15+uDerivaYa;
        float cerca=smoothstep(.02,.24,v.y);
        float wisp=fbm2(q*3.2+vec2(fbm2(q*1.6)-.5, fbm2(q*1.6+7.1)-.5)*.65);
        float borde=4.*nb.a*(1.-nb.a);
        float a1=clamp(nb.a+(wisp-.5)*borde*.52*uFinas*cerca,0.,1.);
        nb.rgb*=a1/max(nb.a,.02)*(1.+(wisp-.5)*.16*uFinas*cerca*nb.a);
        nb.a=a1;
      }
      float cl=nb.a*smoothstep(.0,.06,v.y);
      c=mix(c, vec3(.28,.32,.39)*(1.-night*.78), tapa*.52);
      c=c*(1.-cl)+nb.rgb*smoothstep(.0,.06,v.y);
      c+=sunCol*(smoothstep(.9995,.99975,dot(v,sun))*8.5+pow(s,700.)*1.4)*(1.-cl*0.9)*(1.-tapa)*dia;
      // estrellas circulares y suaves (no pixeles cuadrados)
      if(night>.01 && v.y>.04){
        vec2 sp=v.xz/(v.y+0.38)*190., sc=floor(sp), sf=fract(sp)-.5;
        float sr=h(sc);
        float offX=h(sc+1.7)-.5, offY=h(sc+3.1)-.5;
        float dd=length(sf-vec2(offX,offY)*.5);
        float st=smoothstep(.24,.04,dd)*step(0.9945,sr)*night*smoothstep(0.05,0.32,v.y)*(1.-cl);
        c+=mix(vec3(.82,.88,1.),vec3(1.,.92,.8),h(sc+7.))*st*(0.5+0.5*h(sc+3.))*1.15;
      }
      c+=(h(gl_FragCoord.xy)-.5)/255.;
      gl_FragColor=vec4(clamp(c,vec3(0.),vec3(16.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  sky.renderOrder = 900; sky.frustumCulled = false; scene.add(sky);
  const WU = { ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), ...U, uUltra: { value: .75 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms: WU,
    vertexShader: `varying vec3 w;
    #include <fog_pars_vertex>
    void main(){ vec4 wp=modelMatrix*vec4(position,1.); w=wp.xyz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `uniform float t,night,uUltra; uniform vec3 sun,sunCol,hor,zen; varying vec3 w;
    #include <fog_pars_fragment>
    vec2 wv(vec2 p, vec2 d, float f, float s){ return d*cos(dot(p,d)*f+t*s)*f; }
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){ vec2 p=w.xz;
      vec2 g=wv(p,vec2(.82,.57),.18,1.2)*.42 + wv(p,vec2(-.32,.95),.41,1.85)*.22;
      float dist=length(cameraPosition-w), far=clamp(dist/750.,0.,1.), caust=0., shallow=smoothstep(650.,110.,dist);
      if(uUltra>0.05){
        g += wv(p,vec2(.93,-.36),.95,2.5)*.08;
        vec2 q=p*.85+t*vec2(.52,.32), q2=p*2.1-t*vec2(.35,.48), q3=p*4.8+t*vec2(.28,-.41);
        g+=vec2(n(q)-n(q+vec2(.6,0.)), n(q)-n(q+vec2(0.,.6)))*.28;
        g+=vec2(n(q2)-n(q2+vec2(.4,0.)), n(q2)-n(q2+vec2(0.,.4)))*.14;
        g+=vec2(n(q3)-n(q3+vec2(.25,0.)), n(q3)-n(q3+vec2(0.,.25)))*.06;
        shallow *= (0.5+0.5*n(p*.015+t*.03));
        caust=pow(1.-clamp(abs(n(p*.72+t*vec2(.24,.18))-n(p*.86-t*vec2(.19,.26)))*4.8,0.,1.),3.4)*shallow*(1.-far)*(1.-night*.85);
      }
      vec3 no=normalize(vec3(-g.x*(1.-far*.85),1.,-g.y*(1.-far*.85)));
      vec3 v=normalize(cameraPosition-w);
      float fr=.04+.96*pow(clamp(1.-max(dot(no,v),0.),0.,1.),4.);
      vec3 r=reflect(-v,no);
      // reflejo del cielo mediterraneo + destello solar calido en el horizonte
      vec3 refl=mix(hor, zen, pow(max(r.y,0.),0.48)) + sunCol*pow(max(dot(r,sun),0.),10.)*.25*(1.-night*.7);
      // gradiente de mar + causticas solares en aguas poco profundas
      vec3 deepCol=vec3(0.008,0.10,0.27), turqCol=vec3(0.02,0.44,0.50);
      vec3 water=(mix(deepCol, turqCol, shallow*0.68) + vec3(0.18,0.42,0.40)*caust*0.42)*(1.-night*0.86);
      vec3 c=mix(water, refl, clamp(fr*0.88+0.05,0.,0.95));
      // crestas de espuma y destellos de sol sobre el oleaje
      if(uUltra>0.05){ float foam=smoothstep(0.62,0.92,length(g))*(1.-far)*0.28*(1.-night*.8); c=mix(c, vec3(0.92,0.97,1.0), foam); }
      float specA=pow(max(dot(r,sun),0.),340.)*(4.2-night*3.0);
      float specB=pow(max(dot(r,sun),0.),32.)*0.24*(1.-night*.7);
      c+=sunCol*(specA+specB);
      gl_FragColor=vec4(clamp(c,vec3(0.),vec3(14.)), mix(0.76,0.99,clamp(fr*1.85+far,0.,1.)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`
  }));
  sea.frustumCulled = false; scene.add(sea);
  // entorno para los reflejos de la carroceria
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 d; void main(){ vec3 n=normalize(d); float y=n.y; vec3 c = y>0. ? mix(vec3(1.18,1.06,.90), vec3(.14,.36,.84), pow(y,.42)) : mix(vec3(.52,.45,.36), vec3(.06,.055,.05), min(1.,-y*4.)); c+=vec3(2.4,2.1,1.7)*smoothstep(.91,1.,dot(n,normalize(vec3(.4,.7,.5)))); gl_FragColor=vec4(c,1.); }'
  })));
  const env = new THREE.PMREMGenerator(renderer).fromScene(es, 0, .1, 100).texture;
  const out = { sun, sunDir, hemi, env, night: 0, hour: 12, uUltra: WU.uUltra, sea, U: { ...WU, uNubesTex: uNubesB, uNubesAnt: uNubesA, uFunde } };
  let nubeTick = 0;
  out.set = hour => {
    let i = 0; while (i < K.length - 2 && hour >= K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], f = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0])));
    U.zen.value.lerpColors(a[1], b[1], f); U.hor.value.lerpColors(a[2], b[2], f); U.sunCol.value.lerpColors(a[3], b[3], f);
    const dia = 1 - (a[8] + (b[8] - a[8]) * f);
    sun.color.copy(U.sunCol.value); sun.intensity = (a[4] + (b[4] - a[4]) * f) * (1 + .20 * dia);
    hemi.color.lerpColors(a[5], b[5], f); hemi.groundColor.lerpColors(a[6], b[6], f); hemi.intensity = (a[7] + (b[7] - a[7]) * f) * (1 - .20 * dia);
    out.night = U.night.value = a[8] + (b[8] - a[8]) * f; out.hour = hour;
    // la niebla atmosferica coge un tono mas celeste de dia y mas calido al atardecer
    scene.fog.color.copy(U.hor.value).lerp(U.zen.value, .12 * dia);
    const d = (hour - 6.3) / 14;
    if (d > -.01 && d < 1.01) { const an = Math.PI * Math.max(0, Math.min(1, d)); sunDir.set(Math.cos(an) * .85, Math.sin(an) * .8 + .12, .3 + Math.sin(an) * .35).normalize(); }
    else sunDir.set(-.35, .75, .45).normalize();
  };
  out.follow = (camera, T, q = 2, modesta = false) => {
    const step = !hechas || listas < 2 ? 1 : q === 0 ? 8 : q === 1 ? 4 : 2;
    tamanoNubes(q <= 0 ? 0 : (TACTIL || modesta) ? 1 : Math.min(3, q));
    if (step === 1 || (++nubeTick % step) === 0) pintaNubes();
    sky.position.copy(camera.position); sky.scale.setScalar(Math.min(1, camera.far * .85 / 4000)); sea.position.set(camera.position.x, 0, camera.position.z); U.t.value = T;
  };
  return out;
}
