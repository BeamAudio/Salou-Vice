// PortAventura y Ferrari Land: el suelo real (calles de ladrillo, explanadas, lago y piscinas, sacado de la ortofoto del ICGC)
// y las atracciones que no son montaña rusa (esas estan en rusas.js). Referencias: ortofoto y fotos de calle de Mapillary.
import * as THREE from 'three';
import { unzlibSync } from 'fflate';
import SUELO from '../parque_suelo.json';
import { Piezas, rotulo, recorrido, cinta, mate } from './piezas.js';
import { geoKart } from './kart.js';

const f = ([a, b]) => [840 + a * .4, -1130 + b * .4], w = ([a, b]) => [900 + a * .8, -1500 + b * .8], n = ([a, b]) => [1000 + a * .8, -1950 + b * .8];
let D; const mapa = () => D ||= unzlibSync(Uint8Array.from(atob(SUELO.d), c => c.charCodeAt(0)));
// clase del suelo del parque: 0 nada, 1 ladrillo, 2 hormigon, 3 hormigon claro, 4 lago, 5 piscina
export const sueloParque = (x, z) => { const i = Math.floor(x - SUELO.x), j = Math.floor(z - SUELO.z); return i < 0 || j < 0 || i >= SUELO.w || j >= SUELO.h ? 0 : mapa()[j * SUELO.w + i]; };
export const aguaParque = (x, z) => sueloParque(x, z) === 4;

function suelo(M, uT) {
  const d = mapa(), W = SUELO.w, H = SUELO.h, px = new Uint8Array(W * H * 4);
  for (let i = 0; i < d.length; i++) { const c = d[i]; if (c) px[i * 4 + (c < 4 ? c - 1 : 3)] = 255; if (c === 5) px[i * 4] = 255; }
  const t = new THREE.DataTexture(px, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uMas: { value: t }, uO: { value: new THREE.Vector4(SUELO.x, SUELO.z, W, H) }, uT });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `uniform sampler2D uMas; uniform vec4 uO; uniform float uT; varying vec3 vW;
      float hh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); }
      float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y); }
    ` + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 q=vW.xz; vec4 k=texture2D(uMas,(q-uO.xy)/uO.zw); float tot=max(max(k.r,k.g),max(k.b,k.a)); if(tot<.5) discard;
      float lejos=smoothstep(12.,45.,length(vViewPosition)), gr=.86+.28*ns(q*.35), fino=.93+.14*ns(q*6.); vec3 c;
      if(k.a>.5){ float o=ns(q*.9+uT*.5)+ns(q*2.3-uT*.7); bool pis=k.r>.5; c=(pis?vec3(.16,.62,.70):vec3(.035,.135,.13))*(.75+.3*o)+smoothstep(1.35,1.75,o)*vec3(.10,.14,.15); }
      else if(k.r>=k.g && k.r>=k.b){ // espiga de ladrillo con cenefas claras
        vec2 r=vec2(q.x+q.y,q.y-q.x)*.7071/.22; vec2 b=floor(r); float md=mod(b.x-b.y,4.); vec2 l=fract(r); bool hz=md<2.; vec2 id=hz?vec2(b.x-mod(md,2.),b.y):vec2(b.x,b.y-mod(md,2.)+7.3);
        float borde=hz?min(min(l.y,1.-l.y),md<1.?l.x:1.-l.x):min(min(l.x,1.-l.x),md<3.?l.y:1.-l.y); float junta=mix(smoothstep(.03,.1,borde),.93,lejos);
        vec2 an=q-vec2(1055.,-995.); float ce=step(abs(fract(length(an)/13.)-.5),.022)+step(abs(fract(q.x/17.+ns(q*.03))-.5),.014);
        c=mix(vec3(.46,.17,.10),vec3(.60,.27,.17),mix(hh(id),.5,lejos)); if(ce>0.) c=vec3(.66,.53,.36)*(.92+.16*hh(floor(q*4.))); c*=mix(.62,1.,junta)*gr; }
      else { vec2 j=abs(fract(q/2.4)-.5); float ju=mix(smoothstep(.49,.478,max(j.x,j.y)),1.,lejos); c=(k.b>k.g?vec3(.50,.43,.33):vec3(.33,.33,.33))*mix(.7,1.,ju)*gr*fino; }
      diffuseColor.rgb=c;`);
  };
  m.customProgramCacheKey = () => 'suelo-parque';
  const G = new THREE.Group(), C = 4, T = 32; // baldosas de 128 m para descartar lo que no se ve
  for (let a = 0; a * C < W; a += T) for (let b = 0; b * C < H; b += T) {
    const p = [], ix = [], id = new Map(), v = (i, j) => { const q = i * 4096 + j; let r = id.get(q); if (r === undefined) { r = p.length / 3; id.set(q, r); const x = SUELO.x + i * C, z = SUELO.z + j * C; p.push(x, M.H(x, z) + .05, z); } return r; };
    for (let i = a; i < a + T && i * C < W; i++) for (let j = b; j < b + T && j * C < H; j++) { let hay = false; for (let u = 0; u < C && !hay; u++) for (let e = 0; e < C; e++) if (d[(j * C + e) * W + i * C + u]) { hay = true; break; } if (hay) { const A = v(i, j), B = v(i + 1, j), E = v(i + 1, j + 1), F = v(i, j + 1); ix.push(A, F, B, B, F, E); } }
    if (!ix.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const e = new THREE.Mesh(g, m); e.receiveShadow = true; G.add(e);
  }
  return G;
}

// carril de ida y vuelta con una glorieta en cada punta, como la Maranello Grand Race
const ESPINA = [[412, 362], [385, 370], [355, 350], [325, 360], [312, 395], [298, 428], [255, 444], [200, 438], [165, 438], [120, 420], [75, 432], [50, 470], [65, 510], [115, 530], [165, 522], [192, 508]].map(f), G1 = f([450, 325]), G2 = f([222, 541]);
function dobleCarril() {
  const o = 2.5, L = [], lado = s => ESPINA.map((q, i) => { const a = ESPINA[Math.max(0, i - 1)], b = ESPINA[Math.min(ESPINA.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [q[0] - (b[1] - a[1]) / l * o * s, q[1] + (b[0] - a[0]) / l * o * s]; });
  const A = lado(1), B = lado(-1).reverse(), gira = (c, de, a) => { const t0 = Math.atan2(de[1] - c[1], de[0] - c[0]), t1 = Math.atan2(a[1] - c[1], a[0] - c[0]), R = 14; let d = t1 - t0; const r = []; const s = (() => { const x = ((d % 6.2832) + 6.2832) % 6.2832; return x > 3.1416 ? x : x - 6.2832; })(); for (let i = 1; i < 9; i++) { const t = t0 + s * i / 9; r.push([c[0] + Math.cos(t) * R, c[1] + Math.sin(t) * R]); } return r; };
  L.push(...A, ...gira(G2, A[A.length - 1], B[0]), ...B, ...gira(G1, B[B.length - 1], A[0])); return L;
}

export function creaParque(scene, M, W) {
  const G = new THREE.Group(), H = M.H; scene.add(G); G.add(suelo(M, W.uT));
  const L = new Piezas(), anima = [], paseos = [], rojo = '#c8141c', gris = '#4a4d52', fijo = (g, x, y, z, h = 0) => { const m = new THREE.Mesh(g, mate()); m.position.set(x, y, z); m.rotation.y = h; m.castShadow = true; G.add(m); return m; };
  const cartel = (t, o, x, y, z, h) => { const r = rotulo(t, o); r.position.set(x, y, z); r.rotation.y = h; G.add(r); return r; };
  // ---- Ferrari Land: Maranello Grand Race
  const R = recorrido(dobleCarril(), 2, .5), asf = new THREE.MeshLambertMaterial({ map: W.m.asph.map, color: '#7d7b78', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), bl = new THREE.MeshLambertMaterial({ color: '#e9e6de', polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  G.add(cinta(H, R, -2, 2, .09, asf)); for (const s of [-1, 1]) G.add(cinta(H, R, s * 1.95 - .08, s * 1.95 + .08, .12, bl, { cols: 1 })); G.add(cinta(H, R, -.07, .07, .13, bl, { cols: 1 }));
  const bolidos = Array.from({ length: 8 }, (_, i) => fijo(geoKart(i % 4 === 3 ? '#f0c020' : rojo, true, '#f4f4f4'), 0, 0, 0)); for (const b of bolidos) b.scale.setScalar(1.5);
  const enPista = (s, b) => { const q = R.en(s); b.position.set(q.x, H(q.x, q.z) + .1, q.z); b.rotation.y = Math.atan2(q.dx, q.dz); return q; };
  anima.push(t => bolidos.forEach((b, i) => enPista(t * 7.5 + i * R.largo / 8, b)));
  paseos.push({ n: 'Maranello Grand Race', x: f([262, 400])[0], z: f([262, 400])[1], dura: R.largo / 7.5, pon(t, q) { const s = R.en(t * 7.5), a = R.en(t * 7.5 + 1); q.x = s.x; q.z = s.z; q.y = H(s.x, s.z) + .5; q.h = Math.atan2(a.x - s.x, a.z - s.z); } });
  // ---- la gran cubierta roja: una ola que envuelve el edificio central y se abre hacia la plaza
  { const C = [[372, 592], [340, 578], [326, 545], [322, 508], [330, 476], [352, 455], [385, 442], [420, 430], [455, 424], [487, 434], [506, 455], [510, 482], [500, 508], [488, 528]].map(f), cv = new THREE.CatmullRomCurve3(C.map(q => new THREE.Vector3(q[0], 0, q[1]))), N = 60, P = cv.getSpacedPoints(N), cx = 1008, cz = -917, p = [], ix = [];
    const g0 = Math.min(...P.map(q => H(q.x, q.z))), perfil = [[0, -.5], [1.2, 2.5], [2.6, 6], [3.1, 9.5], [2.2, 12.6], [-.4, 14.6], [-4.5, 15.4], [-8, 14.6]];
    for (let i = 0; i <= N; i++) { const t = i / N, a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); let nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l; if (nx * (P[i].x - cx) + nz * (P[i].z - cz) < 0) { nx = -nx; nz = -nz; } const e = Math.min(1, t * 5) * (.55 + .6 * Math.sin(t * 2.6)) * (t > .93 ? (1 - t) * 10 + .3 : 1); for (const [o, y] of perfil) p.push(P[i].x + nx * o, g0 + Math.max(-.5, y * e), P[i].z + nz * o); }
    for (let i = 0; i < N; i++) for (let j = 0; j < 7; j++) { const k = i * 8 + j; ix.push(k, k + 1, k + 8, k + 1, k + 9, k + 8); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: '#c00d16', specular: '#ffb0a0', shininess: 70, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; G.add(m); }
  // ---- pilones rojos y grises de las torres, con su dintel y el piston
  const pilones = (x, z, h, texto) => { const y = H(x, z), c = Math.cos(h), s = Math.sin(h); for (const k of [-1, 1]) { const X = x + c * 3 * k, Z = z - s * 3 * k; L.caja(1.25, 5.8, 1.1, rojo, X, y + 2.9, Z, h).caja(1.35, 5.2, .7, gris, X + s * .3, y + 2.6, Z + c * .3, h).caja(1.3, .2, 1.2, '#22242a', X, y + .1, Z, h); cartel(texto, { w: 4.6, h: .8, fondo: rojo, color: '#fff', fuente: '900' }, X - s * .57, y + 2.9, Z - c * .57, h + Math.PI).rotateZ(Math.PI / 2); } L.caja(5.4, 1.5, .5, '#2b2d32', x, y + 5, z, h).cil(.55, .5, '#d9dce0', x - s * .4, y + 6.3, z - c * .4, 14).cil(.12, 1.2, '#b9bdc2', x - s * .4, y + 5.6, z - c * .4, 8); };
  pilones(...f([135, 505]), -.9, 'TORRES'); pilones(...f([395, 690]), .35, 'FERRARI LAND'); pilones(...f([505, 262]), 2.5, 'FERRARI LAND');
  // marquesinas rojas inclinadas sobre la estacion de lanzamiento
  for (const [a, b, an, la, fo] of [[318, 672, .2, 15, 9], [385, 695, .35, 18, 12], [462, 715, .25, 18, 8], [520, 728, .25, 11, 10], [600, 742, .1, 32, 20]]) { const [x, z] = f([a, b]), y = H(x, z); L.caja(la, .35, fo, rojo, x, y + 6.4, z, -an, 0, .09).caja(la * .94, .5, .3, '#2a2c31', x, y + 6, z, -an, 0, .09); for (const u of [-.42, .42]) for (const v of [-.4, .4]) L.cil(.14, 6.4, '#35373c', x + Math.cos(an) * la * u - Math.sin(an) * fo * v, y + 3.1, z + Math.sin(an) * la * u + Math.cos(an) * fo * v, 8); }
  // ---- PortAventura: volcan y caida en barca (zona Polinesia)
  const volcan = (x, z, Rv, h) => { const g = new THREE.ConeGeometry(Rv, h, 26, 9, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + .5, a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.max(.2, 1 - y * .8) * Rv * (1 + .1 * Math.sin(a * 5 + y * 9) + .07 * Math.sin(a * 11 - y * 14)); p.setXYZ(i, Math.cos(a) * r, Math.min(p.getY(i), h * .42), Math.sin(a) * r); } g.computeVertexNormals(); L.geo(g, '#6d5440', x, H(x, z) + h / 2 - 1, z); L.cil(Rv * .22, .6, '#ff5a1c', x, H(x, z) + h * .9, z, 18); };
  const canal = (Q, hs, ancho, color, borde) => { // canal elevado: alturas por punto sobre el suelo
    const C = recorrido(Q, 1.5, .5), m = hs.length, base = Math.min(...C.S.map(q => H(q.x, q.z))), alt = s => { const u = ((s / C.largo) % 1 + 1) % 1 * m, i = Math.floor(u) % m, k = u - Math.floor(u), e = k * k * (3 - 2 * k); return hs[i] + (hs[(i + 1) % m] - hs[i]) * e; }, Hc = C.S.map(q => base + alt(q.s)), p = [], ix = [];
    C.S.forEach((q, i) => { for (const o of [-ancho / 2, ancho / 2]) p.push(q.x - q.dz * o, Hc[i] + .1, q.z + q.dx * o); const j = (i + 1) % C.n, b = C.S[j]; for (const o of [-ancho / 2 - .1, ancho / 2 + .1]) L.barra([q.x - q.dz * o, Hc[i] + .25, q.z + q.dx * o], [b.x - b.dz * o, Hc[j] + .25, b.z + b.dx * o], .22, borde, 4); if (i % 5 === 0 && Hc[i] - H(q.x, q.z) > 1) for (const o of [-ancho / 2, ancho / 2]) L.cil(.16, Hc[i] - H(q.x, q.z) + .4, '#6f5a42', q.x - q.dz * o, (Hc[i] + H(q.x, q.z)) / 2 - .2, q.z + q.dx * o, 6); ix.push(i * 2, j * 2, i * 2 + 1, i * 2 + 1, j * 2, j * 2 + 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const a = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color, specular: '#9fd8e6', shininess: 60, side: THREE.DoubleSide })); a.receiveShadow = true; G.add(a);
    return { C, y: s => { const u = ((s / C.largo) % 1 + 1) % 1 * C.n, i = Math.floor(u) % C.n, k = u - Math.floor(u); return Hc[i] + (Hc[(i + 1) % C.n] - Hc[i]) * k; } }; };
  const barca = (c, l, a) => { const P = new Piezas(); P.caja(a, .5, l, c, 0, .25, 0).caja(a * .7, .35, l * .22, c, 0, .3, l * .58); for (let i = 0; i < 4; i++) { const z = l * (.3 - i * .2); P.caja(a * .8, .1, .3, '#3a2a1c', 0, .5, z); for (const s of [-.22, .22]) P.cil(.17, .5, ['#c9503c', '#3b6ea5', '#e3d9c4', '#4a7a4f'][(i + (s > 0 ? 2 : 0)) % 4], a * s, .78, z, 8, .14).cil(.12, .24, '#c99b78', a * s, 1.15, z, 8); } return P.junta(); };
  const flota = (K, geo, num, v, nombre, puerta) => { const B = Array.from({ length: num }, () => fijo(geo, 0, 0, 0)), pos = t => { // en las caidas se acelera
      return t * v; }; anima.push(t => B.forEach((b, i) => { const s = pos(t) + i * K.C.largo / num, q = K.C.en(s), a = K.C.en(s + 1.2), y = K.y(s), y2 = K.y(s + 1.2); b.position.set(q.x, y + .05, q.z); b.rotation.set(-Math.atan2(y2 - y, 1.2), Math.atan2(a.x - q.x, a.z - q.z), 0, 'YXZ'); }));
    paseos.push({ n: nombre, x: puerta[0], z: puerta[1], dura: K.C.largo / v, pon(t, q) { const s = K.C.en(t * v), a = K.C.en(t * v + 1); q.x = s.x; q.z = s.z; q.y = K.y(t * v) + .3; q.h = Math.atan2(a.x - s.x, a.z - s.z); } }); };
  volcan(...w([778, 668]), 19, 30);
  flota(canal([[770, 690], [772, 715], [771, 745], [764, 772], [748, 776], [741, 752], [742, 715], [748, 680], [760, 672]].map(w), [15, 11, 1, .6, .6, .6, 3, 9, 15], 4.2, '#2f8f9a', '#7b6248'), barca('#8a5a2e', 5.4, 2.6), 3, 6, 'Volcán: la gran caída', w([735, 790]));
  // ---- troncos del Far West
  flota(canal([[478, 792], [500, 772], [535, 762], [572, 758], [584, 776], [560, 792], [536, 806], [552, 818], [576, 812], [582, 830], [556, 842], [524, 832], [498, 846], [476, 838], [470, 812]].map(n), [1, 1, 4, 11, 11, 5, 5, 8, 8, 3, 1, 1, .8, .8, .8], 2, '#3aa0a8', '#3f8f92'), barca('#7a5230', 3.2, 1.25), 6, 5, 'Troncos del Far West', n([462, 850]));
  // ---- rapidos: balsas redondas que giran
  { const K = canal([[508, 392], [530, 378], [565, 388], [596, 412], [622, 446], [612, 470], [584, 476], [556, 466], [530, 440], [512, 418]].map(w), [1, 1.6, 2.2, 1.6, .8, 1.4, 1, .6, .6, .8], 5, '#3a8f96', '#8a6a48'), P = new Piezas(); P.geo(new THREE.TorusGeometry(1.5, .42, 8, 20), '#25282c', 0, .3, 0, Math.PI / 2); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; P.cil(.18, .6, ['#c9503c', '#3b6ea5', '#e3b04a', '#4a7a4f'][i % 4], Math.cos(a) * 1.05, .7, Math.sin(a) * 1.05, 8, .14).cil(.12, .24, '#c99b78', Math.cos(a) * 1.05, 1.12, Math.sin(a) * 1.05, 8); } flota(K, P.junta(), 5, 4, 'Rápidos del cañón', w([508, 352])); }
  // ---- noria y tazas de la zona infantil
  { const [x, z] = w([968, 470]), y = H(x, z), P = new Piezas(), R1 = 8; for (const s of [-1, 1]) { P.geo(new THREE.TorusGeometry(R1, .14, 6, 36), '#e8b93c', 0, 0, s * .9); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; P.barra([0, 0, s * .9], [Math.cos(a) * R1, Math.sin(a) * R1, s * .9], .07, '#d8474a', 4); } L.barra([x - 4, y, z + s * 2], [x, y + 10, z + s * 1.4], .25, '#3c86c6').barra([x + 4, y, z + s * 2], [x, y + 10, z + s * 1.4], .25, '#3c86c6'); } const rueda = fijo(P.junta(), x, y + 10, z);
    const C = new Piezas(); C.caja(1.3, .7, 1.5, '#f2efe6', 0, -1.1, 0).cil(.95, .12, '#d8474a', 0, .35, 0, 10).cil(.04, 1.4, '#888', 0, -.4, 0, 5); const cg = C.junta(), cab = Array.from({ length: 12 }, () => fijo(cg, x, y, z)); anima.push(t => { rueda.rotation.z = t * .18; cab.forEach((c, i) => { const a = t * .18 + i / 12 * 6.283; c.position.set(x + Math.cos(a) * R1, y + 10 + Math.sin(a) * R1, z); }); });
    paseos.push({ n: 'Noria', x: x - 5, z: z + 5, dura: 6.283 / .18, pon(t, q) { const a = t * .18 - Math.PI / 2; q.x = x + Math.cos(a) * R1; q.y = y + 9 + Math.sin(a) * R1; q.z = z; q.h = 0; } });
    const [tx, tz] = w([935, 425]), ty = H(tx, tz), T = new Piezas(); T.cil(6, .25, '#e9dfc8', 0, .12, 0, 28); const plato = fijo(T.junta(), tx, ty, tz), tz_ = Array.from({ length: 6 }, (_, i) => { const t = new Piezas(); t.cil(.9, .9, ['#d8474a', '#3c86c6', '#e8b93c', '#5f9f6a', '#a05ab8', '#e07b28'][i], 0, .7, 0, 16, 1.25).cil(.35, .9, '#f4f0e6', 0, .9, 0, 10).geo(new THREE.TorusGeometry(.35, .09, 6, 12), '#f4f0e6', 1.3, .75, 0); const m = new THREE.Mesh(t.junta(), mate()); m.castShadow = true; plato.add(m); return m; }); anima.push(t => { plato.rotation.y = t * .5; tz_.forEach((m, i) => { const a = i / 6 * 6.283; m.position.set(Math.cos(a) * 3.9, .2, Math.sin(a) * 3.9); m.rotation.y = -t * 1.7 + i; }); }); }
  // ---- entrada: arco ocre con teja, como en las fotos de la zona mediterranea
  { const [x, z] = w([318, 497]), y = H(x, z), h = 1.15, c = Math.cos(h), s = Math.sin(h), P = (u, v) => [x + c * u + s * v, z - s * u + c * v]; for (const u of [-11, -3.8, 3.8, 11]) { const q = P(u, 0); L.caja(1.5, 6.4, 2.6, '#e8c987', q[0], y + 3.1, q[1], h).caja(1.7, .9, 2.8, '#c9a878', q[0], y + .4, q[1], h); } const q = P(0, 0); L.caja(24, 2.6, 2.9, '#efd596', q[0], y + 6.6, q[1], h).caja(25, .35, 4.2, '#b4593a', q[0], y + 8.1, q[1], h); for (const [v, r] of [[1.55, 0], [-1.55, Math.PI]]) { const e = P(0, v); cartel('PORTAVENTURA', { w: 11, h: 1.5, fondo: '#2a5d9c', color: '#fff', fuente: '900', borde: '#f2d27a' }, e[0], y + 6.7, e[1], h + r); } }
  // ---- Far West: deposito de agua y portico de madera
  { const [x, z] = n([455, 640]), y = H(x, z); for (const a of [-1, 1]) for (const b of [-1, 1]) L.barra([x + a * 2.2, y, z + b * 2.2], [x + a * 1.5, y + 8, z + b * 1.5], .18, '#5a4028'); L.cil(2.3, 3.4, '#7a5636', x, y + 9.7, z, 16).cil(2.5, 1.6, '#4a3626', x, y + 12.2, z, 16, .1); for (const k of [8.6, 10.6]) L.cil(2.34, .14, '#2a2420', x, y + k, z, 16);
    const [px, pz] = n([430, 700]), py = H(px, pz); for (const u of [-5, 5]) L.caja(.5, 6, .5, '#6b4a2c', px + u, py + 3, pz); L.caja(11.5, .5, .6, '#5a3d24', px, py + 5.8, pz); for (const r of [0, Math.PI]) cartel('FAR WEST', { w: 7, h: 1.2, fondo: '#4a3018', color: '#f0d9a0', fuente: '900' }, px, py + 4.8, pz + (r ? -.1 : .1), r); }
  // ---- farolas de fundicion y bancos en las calles, junto al borde verde
  const far = [], ban = [], d = mapa(); for (let j = 24; j < SUELO.h - 24; j += 15) for (let i = 24; i < SUELO.w - 24; i += 15) { const c = d[j * SUELO.w + i]; if (c < 1 || c > 3) continue; const x = SUELO.x + i, z = SUELO.z + j; if (M.inBuilding(x, z) >= 0) continue; for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) if (!d[(j + b) * SUELO.w + i + a] && M.inBuilding(x + a, z + b) < 0) { ((i + j) / 15 % 3 | 0 ? far : ban).push([x + a * .4, z + b * .4, Math.atan2(-a, -b)]); break; } }
  const o = new THREE.Object3D(); for (const [l, g] of [[far, W.P.fernan], [ban, W.P.bench]]) { if (!l.length || !g) continue; const m = new THREE.InstancedMesh(g, W.m.prop, l.length); l.forEach(([x, z, h], i) => { o.position.set(x, H(x, z) + .05, z); o.rotation.y = h; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); G.add(m); }
  G.add(L.malla());
  return { grupo: G, paseos, paso(t, x, z) { const c = Math.hypot(x - 1330, z + 1150); G.visible = c < 1500; if (c < 900) for (const q of anima) q(t); } };
}
