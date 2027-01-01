// El tiempo: nubes, lluvia y viento que evolucionan solos. Salen del reloj real, asi que todos los jugadores ven el mismo.
import * as THREE from 'three';
const SIN = (() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })();

export const CLIMA = { uViento: { value: new THREE.Vector3(.3, .8, .6) }, uRel: { value: 0 }, uMojado: { value: 0 }, uNubes: { value: .2 }, uCharco: { value: SIN }, uCharcoO: { value: new THREE.Vector4(0, 0, 1, 0) }, uFarolas: { value: SIN }, uFarolasO: { value: new THREE.Vector4(0, 0, 1, 0) }, uFarolasB: { value: 0 }, sol: 1, lluvia: 0 };
const h = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const ruido = x => { const i = Math.floor(x), f = x - i; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };
const paso = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const MODOS = [['automático', null], ['despejado', [.08, 0, .2]], ['nublado', [.75, 0, .5]], ['lluvia', [1, 1, .8]]];

export function creaTiempo(scene, M) {
  // gotas: estelas finas y difusas (cuadrados alargados en la direccion en que caen), en una caja que sigue a la camara
  const N = 14000, base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position);
  const sem = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) sem[i] = Math.random(); g.setAttribute('sem', new THREE.InstancedBufferAttribute(sem, 4));
  const uLuz = { value: 1 };
  const gotas = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uRel: CLIMA.uRel, uViento: CLIMA.uViento, uLuz },
    vertexShader: `uniform float uRel; uniform vec3 uViento; attribute vec4 sem; varying vec2 q; varying float a;
      void main(){ float caja=sem.w<.65?16.:44., vel=8.5+4.*sem.y; vec3 v=vec3(uViento.y*uViento.x*4.,-vel,uViento.z*uViento.x*4.);
        vec3 p=vec3(sem.x*caja, sem.y*31.+v.y*uRel, sem.z*caja); p.xz+=v.xz*uRel;
        vec3 o=cameraPosition-vec3(caja*.5,7.,caja*.5); vec3 w=o+mod(p-o,vec3(caja,18.,caja));
        vec3 eje=normalize(v), lado=normalize(cross(eje, w-cameraPosition)); float largo=.22+.3*sem.w, ancho=.0045+.004*sem.x;
        float d=length(w-cameraPosition); ancho=max(ancho, d*.00055);   // nunca mas fina que un pixel
        w+=eje*position.y*largo+lado*position.x*ancho*2.; q=position.xy+.5;
        a=smoothstep(.6,2.5,d)*(1.-smoothstep(14.,24.,d))*(.45+.55*sem.z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: 'uniform float uLuz; varying vec2 q; varying float a; void main(){ float k=(1.-abs(q.x*2.-1.))*smoothstep(0.,.55,q.y)*(1.-smoothstep(.8,1.,q.y)); gl_FragColor=vec4(vec3(.74,.8,.9)*uLuz,k*a*.27); }' }));
  gotas.frustumCulled = false; gotas.visible = false; gotas.renderOrder = 3; scene.add(gotas);
  // salpicaduras: corona y anillo donde cae cada gota
  const NS = 900, plano = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), gs = new THREE.InstancedBufferGeometry(); gs.index = plano.index; gs.setAttribute('position', plano.attributes.position);
  const sitio = new Float32Array(NS * 4), aSitio = new THREE.InstancedBufferAttribute(sitio, 4).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NS; i++) sitio[i * 4 + 3] = Math.random(); gs.setAttribute('sitio', aSitio);
  const salpica = new THREE.Mesh(gs, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { uRel: CLIMA.uRel, uLuz },
    vertexShader: `uniform float uRel; attribute vec4 sitio; varying vec2 q; varying float f;
      void main(){ f=fract(uRel*2.6+sitio.w); q=position.xz*2.; vec3 w=sitio.xyz+vec3(position.x,0.,position.z)*(.05+.16*f); w.y+=.012; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: 'uniform float uLuz; varying vec2 q; varying float f; void main(){ float r=length(q); float anillo=smoothstep(.22,0.,abs(r-.75)), gota=smoothstep(.45,0.,r)*(1.-smoothstep(0.,.25,f)); gl_FragColor=vec4(vec3(.82,.86,.93)*uLuz,(anillo*.33+gota*.8)*(1.-f)*(1.-f)); }' }));
  salpica.frustumCulled = false; salpica.visible = false; scene.add(salpica);
  let turno = 0;
  function siembra(cam) {
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const cx = cam.position.x + dir.x * 7, cz = cam.position.z + dir.z * 7;
    for (let k = 0; k < 90; k++, turno = (turno + 1) % NS) {
      const x = cx + (Math.random() - .5) * 22, z = cz + (Math.random() - .5) * 22, o = turno * 4;
      const via = M.nearRoad(x, z, 9), acera = via && via.d > via.e.hw + 2.2;
      sitio[o] = x; sitio[o + 2] = z; sitio[o + 1] = M.inBuilding(x, z) >= 0 ? -50 : M.H(x, z) + (acera ? .2 : .065);
    }
    aSitio.needsUpdate = true;
  }
  const relampago = new THREE.HemisphereLight('#cfd8ff', '#6a6e80', 0); scene.add(relampago);
  let flash = 0, proximo = 8;
  let nubes = null, lluvia = 0, viento = .3, mojado = 0, rumor = null;
  const gris = new THREE.Color(), t = { modo: 0, nubes: 0, lluvia: 0,
    // despues de fijar la hora: atenua el sol, agrisa el cielo y acerca la niebla
    paso(env, dt, ac, cam) {
      const s = Date.now() / 1000, m = MODOS[t.modo][1], n = ruido(s / 420) * .75 + ruido(s / 97 + 31) * .25;
      const obj = m || [paso(.32, .72, n), paso(.66, .82, n), .12 + .75 * ruido(s / 260 + 7)];
      const k = nubes === null ? 1 : 1 - Math.exp(-dt / 6);
      nubes = (nubes ?? obj[0]) + (obj[0] - (nubes ?? obj[0])) * k; lluvia += (obj[1] - lluvia) * k; viento += (obj[2] - viento) * k;
      mojado += ((lluvia > .1 ? 1 : 0) - mojado) * (1 - Math.exp(-dt / (lluvia > .1 ? 12 : 90)));
      const d = ruido(s / 900 + 3) * 6.283, racha = .75 + .5 * ruido(s * .7);
      CLIMA.uViento.value.set(viento * racha, Math.cos(d), Math.sin(d)); CLIMA.uRel.value = performance.now() / 1000 % 3600; CLIMA.uMojado.value = mojado; CLIMA.uNubes.value = nubes;
      CLIMA.sol = 1 - .82 * paso(.25, .95, nubes); env.sun.intensity *= CLIMA.sol;
      const luz = 1 - env.night * .85; gris.setRGB(.30, .33, .38).multiplyScalar(luz);
      env.hemi.color.lerp(gris.clone().multiplyScalar(2.1), nubes * .6); env.hemi.intensity *= 1 - .18 * lluvia;
      scene.fog.color.lerp(gris, nubes * .7);
      t.nubes = nubes; t.lluvia = CLIMA.lluvia = lluvia; uLuz.value = Math.max(.25, luz);
      gotas.visible = salpica.visible = lluvia > .03; g.instanceCount = Math.round(N * lluvia); gs.instanceCount = Math.round(NS * lluvia);
      if (salpica.visible && cam) siembra(cam);
      env.sun.shadow.intensity = 1 - .75 * paso(.25, .95, nubes);
      // tormenta: relampagos de vez en cuando, y el trueno llega despues
      if (lluvia > .6 && (proximo -= dt) < 0) { proximo = 12 + Math.random() * 30; flash = 1; if (ac) truena(ac, .8 + Math.random() * 2.5); }
      flash = Math.max(0, flash - dt * 3.5); relampago.intensity = flash * flash * 7 * (.6 + .4 * Math.sin(flash * 40));
      // rumor de la lluvia
      if (ac && !rumor && lluvia > .05) { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; const f = ac.createBiquadFilter(), v = ac.createGain(), src = ac.createBufferSource(); src.buffer = b; src.loop = true; f.type = 'lowpass'; f.frequency.value = 2600; v.gain.value = 0; src.connect(f).connect(v).connect(ac.destination); src.start(); rumor = v; }
      if (rumor) rumor.gain.value = lluvia * .09;
    },
    calla() { CLIMA.lluvia = 0; if (rumor) rumor.gain.value = 0; gotas.visible = salpica.visible = false; relampago.intensity = 0; },
  };
  function truena(ac, espera) {
    const n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0); let v = 0;
    for (let i = 0; i < n; i++) { v = (v + (Math.random() * 2 - 1) * .06) * .995; c[i] = v * Math.exp(-i / (ac.sampleRate * .9)) * Math.min(1, i / 2000); }
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g2 = ac.createGain(); src.buffer = b; f.type = 'lowpass'; f.frequency.value = 500; g2.gain.value = .55; src.connect(f).connect(g2).connect(ac.destination); src.start(ac.currentTime + espera);
  }
  return t;
}
