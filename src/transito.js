import { ahoraS } from './core/reloj.js';
import { CADA } from './tranvia_horario.js';
// Autobuses reales (horario de la Generalitat) y el futuro TramCamp: recorridos, paradas, vehiculos en marcha y viajes
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PUEBLO, Camino, remuestrea, suaviza, enServicio, reloj } from './pueblo.js';
import { geoVeh, meta } from './flota.js';
import { marchaBus } from './world/autobus.js';
import { situaParadas, trazaPorTrozos, crucesDe, aFondo } from './world/lineas.js';
import { part } from './models.js';

const BUS = PUEBLO.bus, TRAM = PUEBLO.tram;
const COLORES = ['#0b7d5c', '#1763b0', '#b8321f', '#7a3fa0', '#c77a0a', '#0f7f8c', '#9b1d55', '#4a6b1f'];
export const colorLinea = i => COLORES[i % COLORES.length];
// composicion del tranvia: [modulo, distancia de su origen a la cabeza, vuelto]
const TREN = [['tramc', 3.6, 0], ['tramm', 9.7, 0], ['tramm', 15.5, 0], ['tramc', 21.6, 1]], TLARGO = 25.2;


function cartel(texto, fondo, w = 256, h = 40, letra = 26) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = fondo; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${letra}px system-ui,sans-serif`; g.fillText(texto, w / 2, h / 2 + 1, w - 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = (typeof window !== 'undefined' && window.SV_Q === 0) ? 1 : 4; return t;
}

export function creaTransito({ scene, M, W, sim }) {
  // ------------------------------------------------------------ recorridos de bus, ajustados a las calles del juego
  const paradas = BUS.paradas.map(([x, z, n]) => ({ x, z, n, l: [] }));
  M.paradasBus = situaParadas(M, paradas, e => W.parkW(e)); // por tramo: la acera y los aparcamientos las respetan
  const lineas = BUS.lineas.map((l, i) => ({ ...l, i, color: colorLinea(i) }));
  for (const l of lineas) l.v.forEach((v, j) => {
    v.linea = l; v.destino = paradas[v.s[v.s.length - 1]].n; v.clave = l.i + '.' + j;
    for (const [k, s] of v.s.entries()) paradas[s].l.push({ v, k });
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let q = 0; q < v.p.length; q += 2) { const x = v.p[q] / 10, z = v.p[q + 1] / 10; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } v.caja = [a, b, c, d];
  });
  const tramosDe = function* (cam) { const T = []; for (let u = 0; u < cam.L; u += 10) { if (u % 200 === 0) yield; const c = cam.en(u), r = M.nearRoad(c.x, c.z, 8, e => e.cls < 8); if (r) T.push(r.e); } return T; };
  const prepara = v => v.cam && v.lista ? v.cam : aFondo(v.gen ||= porTrozos(v));
  const cola = []; // lineas a medio calcular: un poco en cada fotograma
  const adelanta = () => { const fin = performance.now() + 1.5; while (cola.length && performance.now() < fin) if (cola[0].lista || cola[0].gen.next().done) cola.shift(); };
  function* porTrozos(v) {
    Object.assign(v, yield* trazaPorTrozos(M, v.p.map(n => n / 10), v.s, paradas));
    // semaforos, rotondas y pasos de peatones que se encuentra por el camino
    v.cruces = (yield* crucesDe(M, v.cam, (e, n) => { let w = 2; for (const o of sim.red.rodados(n)) if (o !== e && o.hw > w) w = o.hw; return Math.min(e.len * .5, w + 1.5); })).filter(c => sim.red.semaforo.has(c.n) || sim.red.rotonda.has(c.hacia) && !sim.red.rotonda.has(c.e));
    v.pasos = []; for (const e of new Set(yield* tramosDe(v.cam))) for (const q of sim.red.pasos.get(e.i) || []) { const u = v.cam.busca(q.x, q.z), c = v.cam.en(u); if (Math.hypot(c.x - q.x, c.z - q.z) < 6) v.pasos.push({ s: u - 7.5, x: q.x, z: q.z, r: e.hw + .6 }); yield; }
    v.pasos.sort((a, b) => a.s - b.s);
    v.lista = true; return v.cam;
  }
  // ------------------------------------------------------------ mallas
  const carteles = new Map();
  function busMesh(v) {
    const m = sim.mesh(geoVeh('bus', '#eef1f2', 1, v.linea.color), null);
    let t = carteles.get(v.clave); if (!t) carteles.set(v.clave, t = new THREE.MeshBasicMaterial({ map: cartel(v.linea.ref + ' ' + v.destino, '#111418', 320, 48, 28), toneMapped: false }));
    const c = new THREE.Mesh(new THREE.PlaneGeometry(1.75, .26), t); c.position.set(0, 2.86, 6.06); m.add(c);
    return m;
  }
  // la via va por su rasante (terreno ya explanado) o por el tablero de un puente, sin los escalones de las aceras
  const alturaVia = q => Math.max(M.H(q.x, q.z), M.puente?.(q.x, q.z, q.dx, q.dz) ?? -1e9) + .03;
  const coloca = (mesh, cam, s, atras = 0) => { // entre dos puntos del recorrido, para que doble bien
    const a = cam.en(s + 2.6), b = cam.en(s - 2.6), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, h = Math.atan2(a.x - b.x, a.z - b.z) + atras, via_ = mesh.userData.nom !== undefined, y = via_ ? alturaVia({ x, z, dx: a.x - b.x, dz: a.z - b.z }) + .05 : W.groundY(x, z, h) + .05;
    mesh.position.set(x, y, z); mesh.rotation.y = h; mesh.rotation.x = Math.atan2((via_ ? alturaVia(b) : W.groundY(b.x, b.z, h)) - (via_ ? alturaVia(a) : W.groundY(a.x, a.z, h)), 5.2) * (atras ? -1 : 1); return { x, y, z, h };
  };
  const activos = new Map(), terminados = new Set(); let repaso = 0; // los que ya llegaron no vuelven a salir
  // los autobuses existen en todo su recorrido cercano, con cualquier calidad grafica: esperan en la cabecera antes de
  // salir, no se crean ni se borran a la vista y, una vez en marcha, no saltan
  const VEN = 700, PIERDE = 850;
  const hace = (t, sal) => t - sal * 60 < -43200 ? t - sal * 60 + 86400 : t - sal * 60;
  function buscaActivos(p, t) {
    for (const l of lineas) for (const v of l.v) {
      const [a, b, c, d] = v.caja; if (p.x < a - VEN || p.x > b + VEN || p.z < c - VEN || p.z > d + VEN) continue;
      const dur = v.t[v.t.length - 1] * 60 + 20;
      for (const sal of v.d) {
        const seg = hace(t, sal), k = v.clave + '@' + sal; if (seg < -90 || seg > dur) { terminados.delete(k); continue; }
        if (activos.has(k) || terminados.has(k)) continue;
        if (!v.lista) { if (!cola.includes(v)) { v.gen ||= porTrozos(v); cola.push(v); } continue; } const e = enServicio(v.t, v.S, Math.max(0, seg)), q = v.cam.en(e.s); if (Math.hypot(q.x - p.x, q.z - p.z) > VEN) continue;
        let sig = v.S.findIndex(s => s >= e.s - .5); if (sig < 0) sig = v.S.length - 1;
        activos.set(k, { v, sal, mesh: busMesh(v), x: q.x, z: q.z, h: 0, s: e.s, v_: 0, m: { s: e.s, v: 0, k: sig, espera: 0, orilla: 0 }, atasco: 0, fin: 0 });
      }
    }
  }
  // metro donde tiene que detenerse por las normas: semaforo en rojo o ambar, ceda de rotonda o peaton en el paso
  function alto(a, dt) {
    const s = a.m.s, vista = 12 + a.m.v * a.m.v / 2; let tope = Infinity;
    for (const c of a.v.cruces) {
      if (c.s < s - .5 || c.s > s + vista) continue;
      const col = sim.red.color(c.e, c.n, ahoraS());
      if (col === 2 || col === 1 && c.s - s > a.m.v * a.m.v / 5) tope = Math.min(tope, c.s);
      // en la rotonda manda quien ya gira: se espera a que no venga nadie por la izquierda, o a que pase un rato
      else if (col === null && (a.cede || 0) < 12 && (sim.trafico?.hayCerca ? sim.trafico.hayCerca(c.x, c.z, 13, o => o.e.anillo !== undefined && o.e.anillo === c.hacia.anillo && Math.hypot(o.x - c.x, o.z - c.z) < 13 && (c.x - o.x) * Math.sin(o.h) + (c.z - o.z) * Math.cos(o.h) > -2, sim.traffic) : sim.traffic.some(o => o.e.anillo !== undefined && o.e.anillo === c.hacia.anillo && Math.hypot(o.x - c.x, o.z - c.z) < 13 && (c.x - o.x) * Math.sin(o.h) + (c.z - o.z) * Math.cos(o.h) > -2))) tope = Math.min(tope, c.s);
    }
    a.cede = tope < Infinity && a.m.v < .3 ? (a.cede || 0) + dt : a.m.v > 1 ? 0 : a.cede || 0;
    for (const q of a.v.pasos) if (q.s > s - .5 && q.s < s + vista && sim.peatonEn(q.x, q.z, q.r)) tope = Math.min(tope, q.s);
    return tope;
  }
  // ¿hay un coche o el jugador en los metros de via que tiene delante?
  function cortado(a, p) {
    const alcance = 9 + a.m.v * a.m.v / 8;
    for (let d = 7; d <= alcance; d += 2.5) {
      const u = a.v.cam.en(a.m.s + d), hay = o => Math.abs(o.x - u.x) < 1.9 && Math.abs(o.z - u.z) < 1.9, hd = Math.atan2(u.dx, u.dz);
      if (hay(p) || (sim.trafico?.hayCerca ? sim.trafico.hayCerca(u.x, u.z, 2, o => hay(o) && Math.cos(o.h - hd) > -.3, sim.traffic) : sim.traffic.some(o => hay(o) && Math.cos(o.h - hd) > -.3))) return true;
    }
    return false;
  }
  // ------------------------------------------------------------ tranvia: via, andenes, catenaria
  const tp = TRAM.p.map(n => n / 10), eje = new Camino(tp);
  const lado = o => { const R = []; for (let i = 0; i < tp.length; i += 2) { const a = Math.max(0, i - 2), b = Math.min(tp.length - 2, i + 2); let dx = tp[b] - tp[a], dz = tp[b + 1] - tp[a + 1]; const L = Math.hypot(dx, dz) || 1; R.push(tp[i] - dz / L * o, tp[i + 1] + dx / L * o); } return new Camino(R); };
  // sentido 0 hacia Vila-seca por su derecha, sentido 1 de vuelta por la suya
  const vuelta = c => { const R = []; for (let i = c.n - 1; i >= 0; i--) R.push(c.p[2 * i], c.p[2 * i + 1]); return new Camino(R); };
  const sentidos = [lado(1.9), vuelta(lado(-1.9))].map((cam, j) => {
    const nombres = TRAM.paradas.map(q => q[0]), orden = j ? [...TRAM.paradas].reverse() : TRAM.paradas;
    let s = 0; const S = orden.map(([, d]) => { const q = eje.en(d); return (s = cam.busca(q.x, q.z, Math.max(0, s - 1))); });
    const t = S.map((d, k) => (d / 8 + k * 22) / 60);
    return { j, cam, S, t, nombres: j ? nombres.reverse() : nombres, destino: orden[orden.length - 1][0], linea: { ref: 'T', color: '#0d8a6a', n: 'TramCamp' } };
  });
  {
    const tris = new Map(), tri = (k, ...v) => { let l = tris.get(k); if (!l) tris.set(k, l = { p: [], c: [] }); l.p.push(...v); };
    const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, LOSA = C('#77797a'), RAIL = C('#c9cdd1'), GARG = C('#3c3f42');
    const cinta = (cam, desde, hasta, a0, a1, alto, col) => {
      for (let s = desde; s < hasta; s += 6) {
        const u = cam.en(s), v = cam.en(Math.min(hasta, s + 6)), yu = alturaVia(u) + alto, yv = alturaVia(v) + alto, k = Math.floor(u.x / 500) + ',' + Math.floor(u.z / 500);
        const P = (q, y, o) => [q.x - u.dz * o, y, q.z + u.dx * o], A = P(u, yu, a0), B = P(u, yu, a1), D = P(v, yv, a0), E = P(v, yv, a1);
        tri(k, ...A, ...B, ...D, ...B, ...E, ...D); const l = tris.get(k); for (let i = 0; i < 6; i++) l.c.push(...col);
      }
    };
    for (const o of [-1.9, 1.9]) { const c = lado(o); cinta(c, 0, c.L, -1.35, 1.35, .09, LOSA); for (const r of [-.72, .72]) { cinta(c, 0, c.L, r - .09, r + .09, .11, GARG); cinta(c, 0, c.L, r - .035, r + .035, .135, RAIL); } }
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const l of tris.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(l.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); }
  }
  const liso = new THREE.MeshLambertMaterial({ vertexColors: true });
  const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  { // postes de catenaria cada 30 m, entre las dos vias, con sus mensulas
    const g = mergeGeometries([part(new THREE.CylinderGeometry(.09, .13, 6.2, 8), '#5d6368', 0, 3.1, 0), part(Box(4.6, .08, .08), '#5d6368', 0, 5.9, 0), part(Box(.02, .02, 30), '#2b2e31', -1.9, 5.55, 0), part(Box(.02, .02, 30), '#2b2e31', 1.9, 5.55, 0)]);
    const n = Math.floor(eje.L / 30), o = new THREE.Object3D(), grupos = new Map();
    for (let i = 0; i < n; i++) { const q = eje.en(i * 30 + 15), k = Math.floor(q.x / 600) + ',' + Math.floor(q.z / 600); o.position.set(q.x, W.groundY(q.x, q.z), q.z); o.rotation.y = Math.atan2(q.dx, q.dz); o.updateMatrix(); (grupos.get(k) || grupos.set(k, []).get(k)).push(o.matrix.clone()); }
    for (const l of grupos.values()) { const m = new THREE.InstancedMesh(g, liso, l.length); l.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); scene.add(m); }
  }
  const andenes = TRAM.paradas.map(([nombre, d]) => {
    const q = eje.en(d), h = Math.atan2(q.dx, q.dz), grupo = new THREE.Group(); grupo.position.set(q.x, W.groundY(q.x, q.z), q.z); grupo.rotation.y = h;
    const L = [];
    for (const s of [-1, 1]) {
      L.push(part(Box(2.6, .34, 32), '#b9b7b1', s * 4.6, .17, 0), part(Box(.22, .345, 32), '#e2b52c', s * 3.42, .17, 0));
      for (const z of [-4, 4]) L.push(part(Box(.12, 2.6, .12), '#3b4146', s * 5.6, 1.6, z));
      L.push(part(Box(2.0, .1, 9.5), '#2b6f63', s * 5.0, 2.95, 0), part(Box(.05, 1.5, 8), '#9fc4cc', s * 5.68, 1.35, 0), part(Box(.45, .08, 3), '#8a6a45', s * 5.3, .8, 0));
    }
    const m = new THREE.Mesh(mergeGeometries(L), liso); m.castShadow = m.receiveShadow = true; grupo.add(m);
    const tex = new THREE.MeshBasicMaterial({ map: cartel(nombre, '#0d6a53', 512, 64, 34), toneMapped: false });
    for (const s of [-1, 1]) for (const r of [-1, 1]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .42), tex); c.position.set(s * (5.0 + r * .001), 2.6, 0); c.rotation.y = r * Math.PI / 2; grupo.add(c); }
    scene.add(grupo); return { n: nombre, d, x: q.x, z: q.z, h, grupo };
  });
  // tranvias en marcha
  const tren = dir => TREN.map(([nom]) => { const m = sim.mesh(geoVeh(nom, '#eef1f2', 1, '#0d8a6a', false), null); m.userData.nom = nom; return m; });
  function colocaTren(mallas, cam, s, lejos) {
    let cab; TREN.forEach(([nom, d, v], i) => { const q = coloca(mallas[i], cam, s - d, v ? Math.PI : 0); if (!i) cab = q; const g = geoVeh(nom, '#eef1f2', lejos, '#0d8a6a', false); if (mallas[i].geometry !== g) mallas[i].geometry = g; });
    return cab;
  }
  const trenes = new Map();
  function buscaTrenes(p, t) {
    const vivos = new Set();
    for (const D of sentidos) {
      const dur = D.t[D.t.length - 1] * 60 + 20;
      for (let sal = Math.floor((t - dur) / CADA) * CADA + D.j * CADA / 2; sal <= t; sal += CADA) {
        const e = enServicio(D.t, D.S, t - sal); if (!e) continue; const q = D.cam.en(e.s); if (Math.hypot(q.x - p.x, q.z - p.z) > 900) continue;
        const k = D.j + '@' + sal; vivos.add(k); if (!trenes.has(k)) trenes.set(k, { D, sal, mallas: tren(D), x: q.x, z: q.z, h: 0 });
      }
    }
    for (const [k, a] of trenes) if (!vivos.has(k)) { for (const m of a.mallas) scene.remove(m); trenes.delete(k); }
  }
  // ------------------------------------------------------------ marcas de parada de bus
  const poste = mergeGeometries([part(new THREE.CylinderGeometry(.045, .045, 2.7, 8), '#9aa0a5', 0, 1.35, 0), part(Box(.06, .5, .62), '#1763b0', 0, 2.55, 0), part(Box(.07, .26, .4), '#ffffff', 0, 2.58, 0), part(Box(.075, .1, .3), '#1763b0', 0, 2.61, 0),
    part(Box(.075, .07, .07), '#22262a', 0, 2.44, -.12), part(Box(.075, .07, .07), '#22262a', 0, 2.44, .12), part(Box(.05, .4, .32), '#f4f4f0', 0, 1.55, 0)]);
  const postes = new THREE.InstancedMesh(poste, liso, 48); postes.count = 0; postes.castShadow = true; postes.frustumCulled = false; scene.add(postes);
  const _o = new THREE.Object3D();
  function ponPostes(p) {
    let n = 0; for (const q of paradas) { if (Math.abs(q.x - p.x) > 260 || Math.abs(q.z - p.z) > 260 || n >= 48) continue; _o.position.set(q.x, W.groundY(q.x, q.z), q.z); _o.rotation.y = q.h || 0; _o.updateMatrix(); postes.setMatrixAt(n++, _o.matrix); }
    postes.count = n; postes.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ viaje del jugador (en bus o en tranvia)
  let via = null;
  function subeBus(v, k, manual = false) { // de pasajero llega a la parada en unos segundos; de conductor se empieza en ella
    prepara(v); const s = v.S[k];
    via = { tipo: 'bus', D: v, cam: v.cam, S: v.S, s: manual ? s : Math.max(0, s - 90), v: manual ? 0 : 9, k: manual ? k + 1 : k, esperando: !manual, quieto: 0, pide: false, mallas: [busMesh(v)], manual, nombres: v.s.map(i => paradas[i].n) };
    return via;
  }
  function subeTram(j, k, manual = false) {
    const D = sentidos[j];
    via = { tipo: 'tram', D, cam: D.cam, S: D.S, s: Math.max(0, D.S[k] - (manual ? 0 : 110)), v: manual ? 0 : 10, k: manual ? k + 1 : k, esperando: !manual, quieto: 0, pide: false, mallas: tren(D), manual, nombres: D.nombres };
    return via;
  }
  function deja() { if (!via) return; for (const m of via.mallas) scene.remove(m); via = null; }
  const salida = () => { // donde queda el jugador al bajar: en el anden o en la acera
    const q = via.cam.en(via.s - (via.tipo === 'tram' ? 9 : 1)), o = via.tipo === 'tram' ? 2.7 : 3.2;
    return { x: q.x - q.dz * o, z: q.z + q.dx * o, h: Math.atan2(q.dx, q.dz) };
  };
  // avanza el viaje; devuelve sucesos: 'llega', 'parada', 'pasada', 'fin'
  function avanza(dt, inp) {
    const n = via.S.length, meta_ = via.S[Math.min(via.k, n - 1)], falta = meta_ - via.s, vmax = via.tipo === 'tram' ? 15 : 12.5; let suceso = null;
    if (via.manual) {
      if (inp.gas || inp.y > .3) via.v += 1.1 * dt; if (inp.brake || inp.y < -.3) via.v -= 2.4 * dt; via.v = Math.max(0, Math.min(19, via.v - .02 * via.v * dt)); via.s += via.v * dt;
      if (Math.abs(via.s - meta_) < 7 && via.v < .4) { if ((via.quieto += dt) > 1.6) { suceso = 'parada'; via.k++; via.quieto = 0; } } else via.quieto = 0;
      if (via.s > meta_ + 18) { suceso = 'pasada'; via.k++; }
      if (via.k >= n || via.s >= via.cam.L) suceso = 'fin';
    } else if (via.quieto > 0) {
      via.quieto -= dt; if (via.quieto <= 0) { via.k++; if (via.k >= n) suceso = 'fin'; }
    } else {
      const quiere = Math.min(vmax, Math.sqrt(2 * 1.1 * Math.max(0, falta)) + .5); via.v += Math.max(-3 * dt, Math.min(1.2 * dt, quiere - via.v)); via.s = Math.min(meta_, via.s + via.v * dt);
      if (meta_ - via.s < .3) { via.v = 0; via.quieto = via.esperando ? 4 : 7; suceso = via.esperando ? 'llega' : 'parada'; if (via.k >= n - 1) suceso = via.esperando ? 'llega' : 'fin'; }
    }
    via.s = Math.max(0, Math.min(via.cam.L, via.s));
    if (via.tipo === 'tram') return { suceso, ...colocaTren(via.mallas, via.cam, via.s, 0) };
    const g = geoVeh('bus', '#eef1f2', 0, via.D.linea.color); if (via.mallas[0].geometry !== g) via.mallas[0].geometry = g;
    return { suceso, ...coloca(via.mallas[0], via.cam, via.s) };
  }

  const obstaculos = [];
  return {
    paradas, lineas, sentidos, andenes, obstaculos, prepara, subeBus, subeTram, deja, avanza, salida, eje,
    get via() { return via; },
    update(dt, p) {
      const t = reloj();
      if ((repaso -= dt) < 0) { repaso = 1; buscaActivos(p, t); buscaTrenes(p, t); ponPostes(p); for (const a of andenes) a.grupo.visible = Math.abs(a.x - p.x) < 900 && Math.abs(a.z - p.z) < 900; }
      obstaculos.length = 0; adelanta();
      for (const [k, a] of activos) {
        const seg = hace(t, a.sal), dur = a.v.t[a.v.t.length - 1] * 60 + 20, e = enServicio(a.v.t, a.v.S, Math.max(0, Math.min(dur, seg)));
        // se retira solo lejos del jugador, o un rato despues de llegar al final
        if (a.m.k >= a.v.S.length) a.fin += dt;
        const lejos = Math.hypot(a.x - p.x, a.z - p.z);
        if (lejos > PIERDE || (a.fin > 20 && lejos > 60) || a.fin > 90) { if (a.fin > 0) terminados.add(k); scene.remove(a.mesh); activos.delete(k); continue; }
        // atascado demasiado rato: pasa despacio, o se quedaria para siempre
        const corte = seg >= 0 && cortado(a, p); a.atasco = corte ? a.atasco + dt : Math.max(0, a.atasco - dt * 2);
        const quieto = seg < 0 ? true : marchaBus(a.m, a.v.S, e.s, corte && a.atasco < 25, dt, alto(a, dt));
        const q = coloca(a.mesh, a.v.cam, a.m.s);
        Object.assign(a, q, { e, s: a.m.s });
        const d = Math.abs(q.x - p.x) + Math.abs(q.z - p.z), g = geoVeh('bus', '#eef1f2', d < 28 ? 0 : d < 110 ? 1 : 2, a.v.linea.color); if (a.mesh.geometry !== g) a.mesh.geometry = g;
        obstaculos.push({ x: q.x, z: q.z, h: q.h, L: 4.4, w: 1.4, parado: quieto, v: a.m.v, bus: true });
      }
      for (const a of trenes.values()) {
        const e = enServicio(a.D.t, a.D.S, t - a.sal); if (!e) continue; const q = a.D.cam.en(e.s);
        const c = colocaTren(a.mallas, a.D.cam, e.s, Math.abs(q.x - p.x) + Math.abs(q.z - p.z) < 45 ? 0 : Math.abs(q.x - p.x) + Math.abs(q.z - p.z) < 160 ? 1 : 2); Object.assign(a, c, { e, s: e.s });
        for (const d of [4, 12, 21]) { const u = a.D.cam.en(e.s - d); obstaculos.push({ x: u.x, z: u.z, h: Math.atan2(u.dx, u.dz), L: 3, w: 1.3 }); }
      }
    },
    // los proximos pasos de cada linea por una parada: [{v, k, minutos, hora}]
    proximos(parada, cuantos = 6) {
      const t = reloj() / 60, R = [];
      for (const { v, k } of parada.l) { if (k === v.s.length - 1) continue; let h = null; for (const sal of v.d) if (sal + v.t[k] >= t) { h = sal + v.t[k]; break; } if (h === null && v.d.length) h = v.d[0] + v.t[k] + 1440; R.push({ v, k, minutos: h === null ? null : Math.round(h - t), hora: h }); }
      R.sort((a, b) => a.minutos - b.minutos); const vistos = new Set(); return R.filter(r => { const c = r.v.linea.ref + r.v.destino; if (vistos.has(c)) return false; vistos.add(c); return true; }).slice(0, cuantos);
    },
    // para el mapa grande: trazado del tranvia y paradas
    dibujaMapa(g, m) {
      g.strokeStyle = '#0d8a6a'; g.lineWidth = Math.max(9, 3.4 / m); g.lineCap = 'round'; g.beginPath(); g.moveTo(tp[0], tp[1]); for (let i = 2; i < tp.length; i += 6) g.lineTo(tp[i], tp[i + 1]); g.stroke();
      g.fillStyle = '#fff'; g.strokeStyle = '#0d6a53'; g.lineWidth = 2 / m; for (const a of andenes) { g.beginPath(); g.arc(a.x, a.z, Math.max(8, 4 / m), 0, 7); g.fill(); g.stroke(); }
      if (m > .3) { g.fillStyle = '#1763b0'; for (const q of paradas) g.fillRect(q.x - 2.5 / m, q.z - 2.5 / m, 5 / m, 5 / m); }
    },
  };
}
