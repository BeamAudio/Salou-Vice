// El tiempo: nubes, lluvia y viento que evolucionan solos. Salen del reloj real, asi que todos los jugadores ven el mismo.
import * as THREE from 'three';
import { ahoraS } from './core/reloj.js';
const SIN = (() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })();

export const CLIMA = { uViento: { value: new THREE.Vector3(.3, .8, .6) }, uRel: { value: 0 }, uMojado: { value: 0 }, uNubes: { value: .2 }, uCharco: { value: SIN }, uCharcoO: { value: new THREE.Vector4(0, 0, 1, 0) }, uFarolas: { value: SIN }, uFarolasO: { value: new THREE.Vector4(0, 0, 1, 0) }, uFarolasB: { value: 0 }, sol: 1, lluvia: 0 };
const h = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const ruido = x => { const i = Math.floor(x), f = x - i; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };
const paso = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// el tiempo que hace en el segundo s: [nubes, lluvia, viento]. Es funcion solo del reloj comun
export const climaEn = s => { const n = ruido(s / 420) * .75 + ruido(s / 97 + 31) * .25; return [paso(.32, .72, n), paso(.66, .82, n), .12 + .75 * ruido(s / 260 + 7)]; };
// rayos: uno de cada pocos turnos de 9 s, el mismo para todos; el trueno tarda lo que dice la distancia
export const rayoEn = s => { const k = Math.floor(s / 9), u = h(k + .37); return u < .34 ? { k, en: k * 9 + h(k + .71) * 7, lejos: .6 + h(k + .13) * 2.6 } : null; };

export function creaTiempo(scene, M) {
  // gotas: cada una es la estela que deja en lo que dura una foto (velocidad respecto a la camara), con la cabeza brillante y
  // la cola difusa. Refractan el cielo: claras contra lo oscuro, calidas bajo una farola. Tamanos reales: 1 a 4 mm
  const N = 22000, base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position);
  const sem = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) sem[i] = Math.random(); g.setAttribute('sem', new THREE.InstancedBufferAttribute(sem, 4));
  const uLuz = { value: 1 }, uVel = { value: new THREE.Vector3() }, uCielo = { value: new THREE.Color(.6, .66, .74) };
  const gotas = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uRel: CLIMA.uRel, uViento: CLIMA.uViento, uLuz, uVel, uCielo, uFarolas: CLIMA.uFarolas, uFarolasO: CLIMA.uFarolasO, uFarolasB: CLIMA.uFarolasB },
    vertexShader: `uniform float uRel, uFarolasB; uniform vec3 uViento, uVel; uniform sampler2D uFarolas; uniform vec4 uFarolasO; attribute vec4 sem; varying vec2 q; varying float a, lam;
      void main(){ float gor=sem.x*sem.x, caja=sem.w<.55?11.:sem.w<.85?26.:58., vel=5.2+4.6*sqrt(gor+.08); float turb=sin(uRel*.9+sem.z*40.)*.5;
        vec3 v=vec3(uViento.y*uViento.x*(5.2-gor*2.)+turb*.4,-vel,uViento.z*uViento.x*(5.2-gor*2.)-turb*.3);
        vec3 p=vec3(sem.x*caja*7.31, sem.y*53.+v.y*uRel, sem.z*caja*5.17); p.xz+=vec2(uViento.y,uViento.z)*uViento.x*4.2*uRel;
        float alto=caja<12.?9.:caja<30.?16.:26.; vec3 o=cameraPosition-vec3(caja*.5,alto*.42,caja*.5), w=o+mod(p-o,vec3(caja,alto,caja));
        vec3 rel=v-uVel; float rv=length(rel); vec3 eje=rel/rv, V=w-cameraPosition; float d=length(V); vec3 lado=normalize(cross(eje,V/d)+vec3(1e-4));
        float largo=clamp(rv*.021,.07,.55)*(.75+.5*sem.w), ancho=mix(.0009,.0026,gor), pix=d*.00085, fino=min(1.,ancho/pix); ancho=max(ancho,pix);
        w+=eje*position.y*largo+lado*position.x*ancho*2.; q=position.xy+.5;
        a=smoothstep(.35,1.4,d)*(1.-smoothstep(caja*.34,caja*.5,d))*mix(.40,1.,fino)*(.55+.45*gor); lam=0.;
        if(uFarolasO.w>0.){ vec2 fq=(w.xz-uFarolasO.xy)/uFarolasO.z; if(min(fq.x,fq.y)>0.&&max(fq.x,fq.y)<1.){ vec2 f=texture2D(uFarolas,fq).rg; lam=f.r*(1.-smoothstep(1.,7.,w.y-(uFarolasB+f.g*63.75)))*uFarolasO.w; } }
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float uLuz; uniform vec3 uCielo; varying vec2 q; varying float a, lam; void main(){ float x=abs(q.x*2.-1.), nucleo=exp(-x*x*5.), cola=smoothstep(0.,.35,q.y)*(1.-smoothstep(.86,1.,q.y)), k=nucleo*mix(.35,1.,1.-q.y)*cola*a;
      vec3 c=uCielo*(.85+.5*(1.-q.y))*uLuz+vec3(1.,.72,.40)*lam*1.6; float al=k*.34; gl_FragColor=vec4(min(c,vec3(4.))*al*(1.+lam*1.2),al*.55); }` }));
  gotas.frustumCulled = false; gotas.visible = false; gotas.renderOrder = 3; scene.add(gotas);
  // salpicaduras: una corona de agua que se abre y cae, con sus gotitas, y el anillo que queda en el suelo
  const NS = 1100, gs = new THREE.InstancedBufferGeometry(), pv = [], pu = [], pi = []; // dos planos cruzados de pie y uno tumbado
  for (const [k, P] of [[0, [[-1, 0, 0], [1, 0, 0], [1, 1, 0], [-1, 1, 0]]], [0, [[0, 0, -1], [0, 0, 1], [0, 1, 1], [0, 1, -1]]], [1, [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]]]]) { const b = pv.length / 3; P.forEach((v, i) => { pv.push(...v); pu.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0, k); }); pi.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  gs.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); gs.setAttribute('uk', new THREE.Float32BufferAttribute(pu, 3)); gs.setIndex(pi);
  const sitio = new Float32Array(NS * 4), aSitio = new THREE.InstancedBufferAttribute(sitio, 4).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NS; i++) sitio[i * 4 + 3] = Math.random(); gs.setAttribute('sitio', aSitio);
  const salpica = new THREE.Mesh(gs, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { uRel: CLIMA.uRel, uLuz, uCielo },
    vertexShader: `uniform float uRel; attribute vec4 sitio; attribute vec3 uk; varying vec3 q; varying float f, sm, d;
      void main(){ float z=fract(sitio.w*91.7), ritmo=2.2+z*1.2; f=fract(uRel*ritmo+sitio.w*17.); sm=fract(sitio.w*37.1); q=uk; float e=.5+z*.9, ang=sm*6.283, c=cos(ang), s=sin(ang);
        vec3 l=uk.z>.5?position*(.03+.15*sqrt(f))*e:vec3(position.x*(.018+.042*sqrt(f)),position.y*.085*(4.*f*(1.-f)+.05),position.z*(.018+.042*sqrt(f)))*e; l.xz=mat2(c,-s,s,c)*l.xz;
        vec3 w=sitio.xyz+l; w.y+=.008; d=distance(w,cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float uLuz; uniform vec3 uCielo; varying vec3 q; varying float f, sm, d; float hs(float n){ return fract(sin(n*91.345+sm*57.)*43758.5); }
      void main(){ float a=0.; if(q.z>.5){ float r=length(q.xy*2.-1.), w=.07+.10*(1.-f); a=smoothstep(w,0.,abs(r-.84))*.42*(1.-f)*(1.-f)+smoothstep(w,0.,abs(r-.50))*.18*(1.-f)*step(.25,f); }
        else { float x=q.x*9., i=floor(x), al=.45+.5*hs(i), fx=abs(fract(x)-.5)*2.; // puas de la corona, con su gota en la punta
          float pua=(1.-smoothstep(.15,.75,fx+q.y*.5))*(1.-smoothstep(al-.12,al,q.y)), gota=smoothstep(.34,.10,length(vec2(fx*.55,(q.y-al-.07*f)*3.2))), lam=(1.-smoothstep(.0,.38,q.y))*.55; a=(pua*.55+gota*.9+lam*.5)*(1.-f)*smoothstep(0.,.08,f); }
        a*=(1.-smoothstep(11.,19.,d)); if(a<.01) discard; gl_FragColor=vec4(uCielo*(1.15+.35*q.y)*uLuz,min(a,.8)); }` }));
  salpica.frustumCulled = false; salpica.visible = false; scene.add(salpica);
  const antesCam = new THREE.Vector3(); let hayAntes = false;
  let turno = 0;
  function siembra(cam) {
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const cx = cam.position.x + dir.x * 7, cz = cam.position.z + dir.z * 7;
    for (let k = 0; k < 110; k++, turno = (turno + 1) % NS) {
      // mas juntas cerca de la camara, que es donde se distinguen
      const lejos = Math.random() ** .6 * 15, giro = Math.random() * 6.283, x = cx + Math.cos(giro) * lejos, z = cz + Math.sin(giro) * lejos, o = turno * 4;
      const via = M.nearRoad(x, z, 9), acera = via && via.d > via.e.hw + 2.2;
      sitio[o] = x; sitio[o + 2] = z; sitio[o + 1] = M.inBuilding(x, z) >= 0 ? -50 : M.H(x, z) + (acera ? .2 : .065);
    }
    aSitio.needsUpdate = true;
  }
  let flash = 0, ultimoRayo = -1;
  let nubes = null, lluvia = 0, viento = .3, mojado = 0, rumor = null;
  const gris = new THREE.Color(), _rayo = new THREE.Color('#cfd8ff'), _rayoS = new THREE.Color('#6a6e80'), t = { nubes: 0, lluvia: 0,
    // despues de fijar la hora: atenua el sol, agrisa el cielo y acerca la niebla
    paso(env, dt, ac, cam) {
      const s = ahoraS(), obj = climaEn(s), k = nubes === null ? 1 : 1 - Math.exp(-dt / 2); // cambia despacio por si solo; el filtro es solo por si salta el reloj
      if (nubes === null) mojado = climaEn(s - 30)[1] > .1 || obj[1] > .1 ? 1 : 0; // quien entra a media lluvia ya encuentra el suelo mojado
      nubes = (nubes ?? obj[0]) + (obj[0] - (nubes ?? obj[0])) * k; lluvia += (obj[1] - lluvia) * k; viento += (obj[2] - viento) * k;
      mojado += ((lluvia > .1 ? 1 : 0) - mojado) * (1 - Math.exp(-dt / (lluvia > .1 ? 12 : 90)));
      const d = ruido(s / 900 + 3) * 6.283, racha = .75 + .5 * ruido(s * .7);
      CLIMA.uViento.value.set(viento * racha, Math.cos(d), Math.sin(d)); CLIMA.uRel.value = performance.now() / 1000 % 3600; CLIMA.uMojado.value = mojado; CLIMA.uNubes.value = nubes;
      CLIMA.sol = 1 - .82 * paso(.25, .95, nubes); env.sun.intensity *= CLIMA.sol;
      const luz = 1 - env.night * .85; gris.setRGB(.30, .33, .38).multiplyScalar(luz);
      env.hemi.color.lerp(gris.clone().multiplyScalar(2.1), nubes * .6); env.hemi.intensity *= 1 - .18 * lluvia;
      scene.fog.color.lerp(gris, nubes * .7);
      t.nubes = nubes; t.lluvia = CLIMA.lluvia = lluvia; uLuz.value = Math.max(.16, luz); uCielo.value.copy(scene.fog.color).multiplyScalar(1.25).addScalar(.06 * luz);
      if (cam) { if (hayAntes && dt > 1e-4) { const v = uVel.value, k2 = 1 - Math.exp(-dt * 12), x = (cam.position.x - antesCam.x) / dt, y = (cam.position.y - antesCam.y) / dt, z = (cam.position.z - antesCam.z) / dt; if (Math.hypot(x, y, z) < 90) { v.x += (x - v.x) * k2; v.y += (y - v.y) * k2; v.z += (z - v.z) * k2; } } antesCam.copy(cam.position); hayAntes = true; }
      gotas.visible = salpica.visible = lluvia > .03; g.instanceCount = Math.round(N * lluvia); gs.instanceCount = Math.round(NS * lluvia);
      if (salpica.visible && cam) siembra(cam);
      env.sun.shadow.intensity = 1 - .75 * paso(.25, .95, nubes);
      // tormenta: relampagos de vez en cuando, y el trueno llega despues (reutiliza env.hemi sin alterar NUM_HEMI_LIGHTS)
      if (lluvia > .6) { const r = rayoEn(s); if (r && r.k !== ultimoRayo && s >= r.en) { ultimoRayo = r.k; if (s - r.en < 1) { flash = 1; if (ac) truena(ac, r.lejos); } } }
      flash = Math.max(0, flash - dt * 3.5);
      if (flash > .005) {
        const fI = flash * flash * 7 * (.6 + .4 * Math.sin(flash * 40));
        env.hemi.color.lerp(_rayo, Math.min(1, flash));
        env.hemi.groundColor.lerp(_rayoS, Math.min(1, flash * .7));
        env.hemi.intensity += fI;
      }
      // rumor de la lluvia
      if (ac && !rumor && lluvia > .05) { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; const f = ac.createBiquadFilter(), v = ac.createGain(), src = ac.createBufferSource(); src.buffer = b; src.loop = true; f.type = 'lowpass'; f.frequency.value = 2600; v.gain.value = 0; src.connect(f).connect(v).connect(ac.destination); src.start(); rumor = v; }
      if (rumor) rumor.gain.value = lluvia * .09;
    },
    calla() { CLIMA.lluvia = 0; if (rumor) rumor.gain.value = 0; gotas.visible = salpica.visible = false; flash = 0; },
  };
  function truena(ac, espera) {
    const n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0); let v = 0;
    for (let i = 0; i < n; i++) { v = (v + (Math.random() * 2 - 1) * .06) * .995; c[i] = v * Math.exp(-i / (ac.sampleRate * .9)) * Math.min(1, i / 2000); }
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g2 = ac.createGain(); src.buffer = b; f.type = 'lowpass'; f.frequency.value = 500; g2.gain.value = .55; src.connect(f).connect(g2).connect(ac.destination); src.start(ac.currentTime + espera);
  }
  return t;
}
