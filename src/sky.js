// Cielo, sol, mar y ciclo de dia y noche
import * as THREE from 'three';
import { Fn, uniform, vec2, vec3, float, positionLocal, positionWorld, cameraPosition, normalize, max, dot, mix, pow, exp, smoothstep, clamp, reflect, length, mx_noise_float, mx_fractal_noise_float, hash, floor, step } from 'three/tsl';
import { CLIMA } from './tiempo.js';
import { SOL, NOCHE, NIEBLA, VIENTO, REL } from './gpu/comun.js';
const K = [ // hora, cenit, horizonte, sol, intensidad, cielo, suelo, intensidad, noche
  [0, '#050a1e', '#1a2744', '#9db4e8', .45, '#44568a', '#a8703c', 1.35, 1],
  [5.6, '#111b44', '#4a416c', '#9db0e0', .4, '#46548a', '#a06a3c', 1.3, 1],
  [7, '#4270bd', '#ffbb8c', '#ffc287', 1.8, '#bccbee', '#8a705a', 1.15, .12],
  [10, '#1f62c4', '#b9d8ee', '#fff1dc', 3.7, '#c4dcff', '#a08f78', 1.32, 0],
  [15.5, '#2a66bc', '#d3d6cc', '#ffe6bd', 3.6, '#cadcf6', '#a68c68', 1.24, 0],
  [17.2, '#3068b8', '#e3cba4', '#ffd394', 3.2, '#ccd8f2', '#a7895f', 1.18, 0],
  [19, '#4c66a8', '#f3b78e', '#ffb273', 2.9, '#c2bcd6', '#93755f', 1.15, .06],
  [20.2, '#26346e', '#b9707a', '#d08a80', .8, '#6f70aa', '#9a6a48', 1.2, .7],
  [21.4, '#050a1e', '#1a2744', '#9db4e8', .45, '#44568a', '#a8703c', 1.35, 1],
  [24, '#050a1e', '#1a2744', '#9db4e8', .45, '#44568a', '#a8703c', 1.35, 1],
].map(k => k.map(v => typeof v === 'string' ? new THREE.Color(v) : v));
// reloj comun a todos los jugadores: 30 min reales = 1 dia, con la noche mas corta
export function autoHour() {
  const u = (Date.now() / 1000 / 1800 + .3) % 1, seg = [[0, 8], [.6, 18], [.77, 20.6], [.9, 29], [1, 32]];
  let i = 0; while (u > seg[i + 1][0]) i++;
  return (seg[i][1] + (seg[i + 1][1] - seg[i][1]) * (u - seg[i][0]) / (seg[i + 1][0] - seg[i][0])) % 24;
}
export function createSky(scene, renderer) {
  const sunDir = new THREE.Vector3(.4, .7, .5).normalize();
  const U = { zen: uniform(new THREE.Color()), hor: uniform(new THREE.Color()), sunCol: uniform(new THREE.Color()), sun: uniform(sunDir), night: uniform(0), t: uniform(0) };
  const uNubes = uniform(.4), uDeriva = uniform(new THREE.Vector2(13, 7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.5), hemi = new THREE.HemisphereLight();
  sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 450 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .45; scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.Fog(0xbcd9ee, 150, 800);
  // ---- cielo: nubes por pixel sobre una capa plana; la forma cambia sola con el tiempo (tercera coordenada del ruido)
  const densidad = p => mx_fractal_noise_float(p, 5, 2.1, .55, 1).mul(.5).add(.5);
  const skyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  skyMat.colorNode = Fn(() => {
    const v = normalize(positionLocal), y = max(v.y, 0), s = max(dot(v, U.sun), 0), dia = float(1).sub(U.night);
    const c = mix(U.hor, U.zen, pow(y, .42)).toVar();
    c.assign(mix(c, mix(U.hor.mul(1.06), U.sunCol.mul(.8).add(U.hor.mul(.3)), pow(s, 3).mul(.7)), exp(y.mul(-11)).mul(.65)));
    c.addAssign(U.sunCol.mul(pow(s, 8).mul(.16).add(pow(s, 64).mul(.3))).mul(dia));
    const q = v.xz.div(y.add(.11)).mul(.85).add(uDeriva.mul(.45)), tm = U.t.mul(.006);
    const borde = float(.78).sub(uNubes.mul(.42));
    const d = densidad(vec3(q, tm)), cl = smoothstep(borde, borde.add(.2), d).mul(smoothstep(0, .09, v.y));
    // luz: cuanta nube hay un poco mas alla hacia el sol; poca = borde encendido, mucha = base oscura
    const hacia = densidad(vec3(q.add(U.sun.xz.mul(.16)), tm)), luz = clamp(d.sub(hacia).mul(4).add(.6), 0, 1);
    const sombra = mix(U.zen, U.hor, .6).mul(.62), clara = U.sunCol.mul(.62).add(U.hor.mul(.45)).add(U.sunCol.mul(pow(s, 6).mul(.6)));
    const nube = mix(sombra, clara, luz).mul(mix(1, .25, U.night)).mul(mix(1, .68, smoothstep(.55, 1, uNubes)));
    const tapa = smoothstep(.45, 1, uNubes);
    c.assign(mix(c, vec3(.30, .33, .39).mul(float(1).sub(U.night.mul(.75))), tapa.mul(.55)));
    c.assign(mix(c, nube, cl.mul(.96)));
    c.addAssign(U.sunCol.mul(smoothstep(.99955, .99975, dot(v, U.sun)).mul(9).add(pow(s, 900).mul(1.5))).mul(float(1).sub(cl.mul(.9))).mul(float(1).sub(tapa)).mul(dia));
    const celda = floor(v.xz.div(v.y.add(.4)).mul(230));
    c.addAssign(step(.9965, hash(celda.x.add(celda.y.mul(517)))).mul(U.night).mul(smoothstep(.05, .3, v.y)).mul(float(1).sub(cl)).mul(.8));
    return c;
  })();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), skyMat); sky.renderOrder = 900; sky.frustumCulled = false; scene.add(sky);
  // ---- mar
  const seaMat = new THREE.MeshBasicNodeMaterial({ transparent: true });
  const ola = Fn(() => {
    const p = positionWorld.xz;
    const g1 = mx_noise_float(vec3(p.mul(.16), U.t.mul(.35))), g2 = mx_noise_float(vec3(p.mul(.16).add(7.3), U.t.mul(.35)));
    const g3 = mx_noise_float(vec3(p.mul(.9).add(U.t.mul(vec2(.55, .35))), U.t.mul(.5))), g4 = mx_noise_float(vec3(p.mul(.9).add(U.t.mul(vec2(.55, .35))).add(11.7), U.t.mul(.5)));
    return vec2(g1.mul(.16).add(g3.mul(.1)), g2.mul(.16).add(g4.mul(.1)));
  });
  const lejos = clamp(length(cameraPosition.sub(positionWorld)).div(650), 0, 1);
  const g = ola(), no = normalize(vec3(g.x.negate().mul(float(1).sub(lejos)), 1, g.y.negate().mul(float(1).sub(lejos))));
  const ve = normalize(cameraPosition.sub(positionWorld)), fr = pow(float(1).sub(max(dot(no, ve), 0)), 4), r = reflect(ve.negate(), no);
  seaMat.colorNode = mix(vec3(.003, .15, .2).mul(float(1).sub(U.night.mul(.85))), mix(U.hor, U.zen, pow(max(r.y, 0), .5)), fr.mul(.82).add(.06)).add(U.sunCol.mul(pow(max(dot(r, U.sun), 0), 260).mul(float(3.2).sub(U.night.mul(2.4)))));
  seaMat.opacityNode = mix(.76, .98, clamp(fr.mul(2).add(lejos), 0, 1));
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), seaMat); sea.frustumCulled = false; scene.add(sea);
  // entorno para los reflejos: un mapa equirectangular pequeño calculado aqui (no necesita el renderer iniciado)
  const EW = 64, EH = 32, ed = new Float32Array(EW * EH * 4), so = new THREE.Vector3(.4, .7, .5).normalize(), w = new THREE.Vector3();
  for (let j = 0; j < EH; j++) for (let i = 0; i < EW; i++) {
    const lat = ((j + .5) / EH - .5) * Math.PI, lon = ((i + .5) / EW - .5) * 2 * Math.PI; w.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    const k = w.y > 0 ? Math.pow(w.y, .45) : Math.min(1, -w.y * 4), A = w.y > 0 ? [1.1, 1, .86] : [.5, .42, .32], B = w.y > 0 ? [.16, .34, .72] : [.06, .055, .05], brillo = Math.max(0, w.dot(so) - .93) * 20;
    ed.set([A[0] + (B[0] - A[0]) * k + brillo, A[1] + (B[1] - A[1]) * k + brillo, A[2] + (B[2] - A[2]) * k + brillo, 1], (j * EW + i) * 4);
  }
  const env = new THREE.DataTexture(ed, EW, EH, THREE.RGBAFormat, THREE.FloatType); env.mapping = THREE.EquirectangularReflectionMapping; env.magFilter = env.minFilter = THREE.LinearFilter; env.needsUpdate = true;
  const out = { sun, sunDir, hemi, env, night: 0, hour: 12 };
  out.set = hour => {
    let i = 0; while (i < K.length - 2 && hour >= K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], f = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0])));
    U.zen.value.lerpColors(a[1], b[1], f); U.hor.value.lerpColors(a[2], b[2], f); U.sunCol.value.lerpColors(a[3], b[3], f);
    const dia = 1 - (a[8] + (b[8] - a[8]) * f);
    sun.color.copy(U.sunCol.value); sun.intensity = (a[4] + (b[4] - a[4]) * f) * (1 + .22 * dia);
    hemi.color.lerpColors(a[5], b[5], f); hemi.groundColor.lerpColors(a[6], b[6], f); hemi.intensity = (a[7] + (b[7] - a[7]) * f) * (1 - .24 * dia);
    out.night = U.night.value = a[8] + (b[8] - a[8]) * f; out.hour = hour;
    scene.fog.color.copy(U.hor.value);
    const d = (hour - 6.3) / 14;
    if (d > -.01 && d < 1.01) { const an = Math.PI * Math.max(0, Math.min(1, d)); sunDir.set(Math.cos(an) * .85, Math.sin(an) * .8 + .13, .3 + Math.sin(an) * .35).normalize(); }
    else sunDir.set(-.35, .75, .45).normalize();
  };
  let antes = 0;
  out.follow = (camera, T) => {
    const dt = Math.max(0, Math.min(2, T - antes)), v = CLIMA.uViento.value, vel = .006 + Math.min(1, v.x) * .012; antes = T; uDeriva.value.x += v.y * vel * dt; uDeriva.value.y += v.z * vel * dt;
    uNubes.value = CLIMA.uNubes.value; SOL.value.copy(sunDir); NOCHE.value = U.night.value; NIEBLA.value.copy(scene.fog.color); VIENTO.value.copy(v); REL.value = CLIMA.uRel.value; sky.position.copy(camera.position); sea.position.set(camera.position.x, 0, camera.position.z); U.t.value = T;
  };
  return out;
}
