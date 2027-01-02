import { CADA, FREQ_TRAM } from './tranvia_horario.js';
// Autobuses reales (horario de la Generalitat) y el futuro TramCamp: recorridos, paradas, vehiculos en marcha y viajes
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PUEBLO, Camino, remuestrea, suaviza, enServicio, reloj } from './pueblo.js';
import { ahoraS } from './core/reloj.js';
import { geoVeh, meta } from './flota.js';
import { marchaBus } from './world/autobus.js';
import { situaParadas, trazaPorTrozos, crucesDe, aFondo } from './world/lineas.js';
import { part } from './models.js';
import { creaPosado } from './fisica/subirse.js';

const BUS = PUEBLO.bus, TRAM = PUEBLO.tram;
const COLORES = ['#0b7d5c', '#1763b0', '#b8321f', '#7a3fa0', '#c77a0a', '#0f7f8c', '#9b1d55', '#4a6b1f'];
export const colorLinea = i => COLORES[i % COLORES.length];
// composicion del tranvia: [modulo, distancia de su origen a la cabeza, vuelto]
const TREN = [['tramc', 3.6, 0], ['tramm', 9.7, 0], ['tramm', 15.5, 0], ['tramc', 21.6, 1]], TLARGO = 25.2;

// poses articuladas para viajeros en andenes, paradas y dentro de tranvias/autobuses
function poseSentado(actividad, t, fase, vaiven = 0) {
  const b = Math.sin(t * 2.1 + fase), g = Math.sin(t * 3.4 + fase * 1.7);
  let mI = [.16, .62, .26], mD = [-.16, .62, .26], inc = -.08 + vaiven * .35, lad = Math.sin(t * .7 + fase) * .025;
  if (actividad === 'conduce') {
    mI = [.24, .88, .44 + Math.sin(t * .9) * .03]; mD = [-.24, .86, .42]; inc = .08; lad = 0;
  } else if (actividad === 'movil') {
    mI = [.06, .88 + Math.sin(t * 4.5 + fase) * .012, .34]; mD = [-.07, .85, .33]; inc = .10 + vaiven * .25;
  } else if (actividad === 'charla') {
    mI = [.22 + g * .06, .74 + Math.max(0, b) * .12, .32 + g * .04]; mD = [-.16, .64 + Math.max(0, -b) * .07, .28]; inc = .02 + b * .03 + vaiven * .3;
  } else if (actividad === 'ventana') {
    mI = [.18, .66, .24]; mD = [-.15, .60, .28]; inc = -.06 + vaiven * .3;
  }
  return { cad: [0, .54, 0], yaw: 0, inclina: inc, ladeo: lad, pies: [[.11, .08, .41], [-.11, .08, .41]], manos: [mI, mD] };
}
function posePie(actividad, t, fase, vaiven = 0) {
  const b = Math.sin(t * 1.8 + fase), g = Math.sin(t * 3.1 + fase * 1.3), peso = Math.sin(t * .55 + fase) * .03;
  let mI = [.21, .92, .08], mD = [-.21, .92, .08], inc = vaiven, lad = peso;
  if (actividad === 'barra') {
    // agarrado a la barra superior del tranvia, balanceandose con la marcha
    mI = [.18, 1.72, .16]; mD = [-.16, 1.18 + Math.sin(t * 4 + fase) * .012, .26];
    inc = Math.max(-.16, Math.min(.16, vaiven)); lad = Math.sin(t * 1.4 + fase) * .035;
  } else if (actividad === 'barra2') {
    mI = [.20, .96, .08]; mD = [-.18, 1.72, .16];
    inc = Math.max(-.16, Math.min(.16, vaiven)); lad = -Math.sin(t * 1.3 + fase) * .035;
  } else if (actividad === 'movil') {
    mI = [.07, 1.24 + Math.sin(t * 5 + fase) * .01, .31]; mD = [-.08, 1.22, .30]; inc = .09;
  } else if (actividad === 'charla') {
    mI = [.26 + g * .07, 1.14 + Math.max(0, b) * .14, .28 + g * .05]; mD = [-.22, 1.02 + Math.max(0, -b) * .08, .18]; inc = .03;
  } else if (actividad === 'espera') {
    mI = [.21, .94, .10]; mD = [-.13, 1.16, .22]; // mirando el reloj / bolso
  }
  return { cad: [peso * .6, .93, vaiven * .14], yaw: 0, inclina: inc, ladeo: lad, pies: [[.11, .08, .03], [-.11, .08, -.03]], manos: [mI, mD] };
}

function cartel(texto, fondo, w = 256, h = 40, letra = 26) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = fondo; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${letra}px system-ui,sans-serif`; g.fillText(texto, w / 2, h / 2 + 1, w - 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = (typeof window !== 'undefined' && window.SV_Q === 0) ? 1 : 4; return t;
}

export function creaTransito({ scene, M, W, sim, onTimbre = null }) {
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
    const via_ = mesh.userData.nom !== undefined, paso = via_ ? 3.8 : 2.6;
    const a = cam.en(s + paso), b = cam.en(s - paso), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, h = Math.atan2(a.x - b.x, a.z - b.z) + atras;
    const y = via_ ? alturaVia({ x, z, dx: a.x - b.x, dz: a.z - b.z }) + .05 : W.groundY(x, z, h) + .05;
    let pitch = Math.atan2((via_ ? alturaVia(b) : W.groundY(b.x, b.z, h)) - (via_ ? alturaVia(a) : W.groundY(a.x, a.z, h)), paso * 2) * (atras ? -1 : 1);
    if (via_) pitch = Math.max(-.12, Math.min(.12, pitch));
    mesh.position.set(x, y, z); mesh.rotation.y = h; mesh.rotation.x = pitch; return { x, y, z, h };
  };
  const activos = new Map(), terminados = new Set(); let repaso = 0; // los que ya llegaron no vuelven a salir
  // los autobuses existen en todo su recorrido cercano, con cualquier calidad grafica: esperan en la cabecera antes de
  // salir, no se crean ni se borran a la vista y, una vez en marcha, no saltan
  const VEN = 700, PIERDE = 850, VEN_TRAM = 1800;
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
      // en la rotonda manda quien ya gira: se espera a que no venga nadie por la izquierda (con paciencia alta antes de desatascar)
      else if (col === null && (a.cede || 0) < 28 && (sim.trafico?.hayCerca ? sim.trafico.hayCerca(c.x, c.z, 14, o => o.e.anillo !== undefined && o.e.anillo === c.hacia.anillo && Math.hypot(o.x - c.x, o.z - c.z) < 14 && (c.x - o.x) * Math.sin(o.h) + (c.z - o.z) * Math.cos(o.h) > -2, sim.traffic) : sim.traffic.some(o => o.e.anillo !== undefined && o.e.anillo === c.hacia.anillo && Math.hypot(o.x - c.x, o.z - c.z) < 14 && (c.x - o.x) * Math.sin(o.h) + (c.z - o.z) * Math.cos(o.h) > -2))) tope = Math.min(tope, c.s);
    }
    // detenerse tambien ante accidentes activos con conos o agentes regulando el trafico
    if (sim.accidentes?.partes?.length) for (const P of sim.accidentes.partes) for (const c of P.coches || []) {
      const ds = a.v.cam.busca(c.x, c.z, Math.max(0, s - 2)); if (ds <= s - .5 || ds > s + vista) continue;
      const u = a.v.cam.en(ds); if (Math.hypot(u.x - c.x, u.z - c.z) < 3.4) tope = Math.min(tope, ds - 8.5);
    }
    a.cede = tope < Infinity && a.m.v < .3 ? (a.cede || 0) + dt : a.m.v > 1 ? 0 : a.cede || 0;
    for (const q of a.v.pasos) if (q.s > s - .5 && q.s < s + vista && sim.peatonEn(q.x, q.z, q.r)) tope = Math.min(tope, q.s);
    return tope;
  }
  // busca el obstaculo mas cercano delante del bus sobre su trayectoria real (trafico, aparcados, buses, emergencias, peatones, jugador, tranvia)
  function obstaculoDelante(a, p) {
    const v = a.m.v, s = a.m.s, alcance = Math.max(12, 10 + v * v / 4.2 + v * 1.4);
    const hayC = (u, ux, uz, nx, nz, ox, oz, lW, lL) => {
      const dx = ox - u.x, dz = oz - u.z;
      return Math.abs(dx * nx + dz * nz) < lW && Math.abs(dx * ux + dz * uz) < lL;
    };
    const pats = sim.patrullas?.() || [], servs = sim.servicios?.activos || [], peds = sim.peds || [];
    for (let d = 5.5; d <= alcance; d += 2.0) {
      const u = a.v.cam.en(s + d), hd = Math.atan2(u.dx, u.dz), ux = u.dx, uz = u.dz, nx = -uz, nz = ux;
      if (hayC(u, ux, uz, nx, nz, p.x, p.z, p.mode === 'car' ? 2.45 : 1.7, 2.5)) {
        const pv = p.mode === 'car' ? Math.max(0, (p.v || 0) * Math.cos((p.h || 0) - hd)) : 0;
        return { alto: s + Math.max(0, d - (p.mode === 'car' ? 8.8 : 7.2)), lV: pv, hay: true };
      }
      const chocaVeh = o => hayC(u, ux, uz, nx, nz, o.x, o.z, 2.35, 2.45) && (Math.cos((o.h || 0) - hd) > -.35 || Math.abs(o.v || 0) < 1.2);
      let obs = null;
      if (sim.trafico?.hayCerca) {
        sim.trafico.hayCerca(u.x, u.z, 3.2, o => { if (chocaVeh(o)) { obs = o; return true; } return false; }, sim.traffic);
      } else obs = sim.traffic.find(chocaVeh) || null;
      if (obs) {
        const ov = Math.max(0, (obs.v || 0) * Math.cos((obs.h || 0) - hd));
        return { alto: s + Math.max(0, d - 9.0), lV: ov, hay: true };
      }
      for (const o of sim.loose || []) if (Math.abs(o.x - u.x) < 3.6 && Math.abs(o.z - u.z) < 3.6 && chocaVeh(o)) return { alto: s + Math.max(0, d - 9.0), lV: 0, hay: true };
      for (const [kb, ob] of activos) if (ob !== a && Math.abs(ob.x - u.x) < 5 && Math.abs(ob.z - u.z) < 5 && hayC(u, ux, uz, nx, nz, ob.x, ob.z, 2.6, 5.2)) return { alto: s + Math.max(0, d - 12.2), lV: Math.max(0, ob.m.v || 0), hay: true };
      for (const o of pats) if (Math.abs(o.x - u.x) < 3.6 && Math.abs(o.z - u.z) < 3.6 && chocaVeh(o)) return { alto: s + Math.max(0, d - 9.0), lV: Math.max(0, o.v || 0), hay: true };
      for (const o of servs) if (Math.abs(o.px - u.x) < 4 && Math.abs(o.pz - u.z) < 4 && hayC(u, ux, uz, nx, nz, o.px, o.pz, 2.5, 3.0)) return { alto: s + Math.max(0, d - 9.5), lV: Math.max(0, o.v || 0), hay: true };
      for (const tr of trenes.values()) if (tr.x !== undefined && Math.abs(tr.x - u.x) < 16 && Math.abs(tr.z - u.z) < 16 && hayC(u, ux, uz, nx, nz, tr.x, tr.z, 2.8, 12.5)) return { alto: s + Math.max(0, d - 11.5), lV: 0, hay: true };
      // peatones en medio de la calzada fuera de pasos de cebra
      for (let i = 0; i < peds.length; i++) {
        const c = peds[i]; if (c.down || c.sit || c.beach) continue;
        if (Math.abs(c.x - u.x) < 2.1 && Math.abs(c.z - u.z) < 2.1 && hayC(u, ux, uz, nx, nz, c.x, c.z, 1.65, 1.5)) return { alto: s + Math.max(0, d - 7.4), lV: 0, hay: true };
      }
    }
    return { alto: Infinity, lV: 0, hay: false };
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
  const andenes = TRAM.paradas.map(([nombre, d], idx) => {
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
    scene.add(grupo); return { n: nombre, d, x: q.x, z: q.z, h, idx, grupo };
  });
  // tranvias en marcha (con rotulo frontal iluminado visible desde lejos)
  const cartelesTram = new Map();
  const faroTramMat = new THREE.MeshBasicMaterial({ color: 0xfff5d4, toneMapped: false });
  const focoGeo = new THREE.BoxGeometry(.36, .12, .05);
  const tren = dir => TREN.map(([nom], idx) => {
    const m = sim.mesh(geoVeh(nom, '#eef1f2', 1, '#0d8a6a', false), null); m.userData.nom = nom;
    if (idx === 0) {
      const clave = 'T_' + dir.destino;
      let t = cartelesTram.get(clave); if (!t) cartelesTram.set(clave, t = new THREE.MeshBasicMaterial({ map: cartel('T · ' + dir.destino, '#081d18', 320, 48, 25), toneMapped: false }));
      const led = new THREE.Mesh(new THREE.PlaneGeometry(1.42, .22), t); led.position.set(0, 2.86, 2.52); led.rotation.x = -.22; m.add(led);
      for (const sx of [-.68, .68]) { const f = new THREE.Mesh(focoGeo, faroTramMat); f.position.set(sx, .89, 3.55); m.add(f); }
    }
    return m;
  });
  function colocaTren(mallas, cam, s, lejos) {
    let cab; TREN.forEach(([nom, d, v], i) => { const q = coloca(mallas[i], cam, s - d, v ? Math.PI : 0); if (!i) cab = q; const g = geoVeh(nom, '#eef1f2', lejos, '#0d8a6a', false); if (mallas[i].geometry !== g) mallas[i].geometry = g; });
    return cab;
  }
  const trenes = new Map();
  function buscaTrenes(p, t) {
    const vivos = new Set();
    for (const D of sentidos) {
      const dur = D.t[D.t.length - 1] * 60 + 20;
      const sal0 = (Math.floor((t - dur) / FREQ_TRAM) - 1) * FREQ_TRAM + D.j * FREQ_TRAM / 2;
      for (let sal = sal0; sal <= t + 5; sal += FREQ_TRAM) {
        const seg = t - sal; if (seg < 0 || seg > dur) continue;
        const e = enServicio(D.t, D.S, seg); if (!e) continue;
        const q = D.cam.en(e.s); if (Math.hypot(q.x - p.x, q.z - p.z) > VEN_TRAM) continue;
        const k = D.j + '@' + Math.round(sal); vivos.add(k);
        if (!trenes.has(k)) trenes.set(k, { D, sal, mallas: tren(D), x: q.x, z: q.z, h: 0, s: e.s, vel: 0, accel: 0, timbreK: -1 });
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
    via = { tipo: 'bus', D: v, cam: v.cam, S: v.S, s: manual ? s : Math.max(0, s - 90), v: manual ? 0 : 9, accel: 0, k: manual ? k + 1 : k, esperando: !manual, quieto: 0, pide: false, mallas: [busMesh(v)], manual, nombres: v.s.map(i => paradas[i].n), timbreK: -1 };
    return via;
  }
  function subeTram(j, k, manual = false) {
    const D = sentidos[j], metaS = D.S[k];
    let s0 = manual ? metaS : Math.max(0, metaS - 110), salTomada = null;
    // si ya viene un tranvia real acercandose por esa via, tomamos el relevo sin duplicarlo
    if (!manual) {
      let mejor = null, bd = 1e9;
      for (const a of trenes.values()) {
        if (a.D.j !== j || a.s > metaS + 6 || a.s < metaS - 280) continue;
        const d = metaS - a.s; if (d < bd) { bd = d; mejor = a; }
      }
      if (mejor) { s0 = Math.max(0, Math.min(metaS - 14, Math.max(metaS - 165, mejor.s))); salTomada = mejor.sal; }
    }
    via = { tipo: 'tram', D, cam: D.cam, S: D.S, s: s0, v: manual ? 0 : (metaS - s0 < 8 ? 0 : 10), accel: 0, k: manual ? k + 1 : k, esperando: !manual, quieto: !manual && metaS - s0 < 8 ? 1.4 : 0, pide: false, mallas: tren(D), manual, nombres: D.nombres, sal: salTomada, timbreK: -1 };
    colocaTren(via.mallas, via.cam, via.s, 0);
    return via;
  }
  function deja() { if (!via) return; for (const m of via.mallas) scene.remove(m); via = null; }
  const salida = () => { // donde queda el jugador al bajar: en el anden o en la acera
    const q = via.cam.en(via.s - (via.tipo === 'tram' ? 9 : 1)), o = via.tipo === 'tram' ? 2.7 : 3.2;
    return { x: q.x - q.dz * o, z: q.z + q.dx * o, h: Math.atan2(q.dx, q.dz) };
  };
  // avanza el viaje; devuelve sucesos: 'llega', 'parada', 'pasada', 'fin'
  function avanza(dt, inp) {
    const n = via.S.length, meta_ = via.S[Math.min(via.k, n - 1)], falta = meta_ - via.s, vmax = via.tipo === 'tram' ? 15 : 12.5, v0 = via.v; let suceso = null;
    if (via.manual) {
      if (inp.gas || inp.y > .3) via.v += 1.1 * dt; if (inp.brake || inp.y < -.3) via.v -= 2.4 * dt; via.v = Math.max(0, Math.min(19, via.v - .02 * via.v * dt)); via.s += via.v * dt;
      if (Math.abs(via.s - meta_) < 7 && via.v < .4) { if ((via.quieto += dt) > 1.6) { suceso = 'parada'; via.k++; via.quieto = 0; } } else via.quieto = 0;
      if (via.s > meta_ + 18) { suceso = 'pasada'; via.k++; }
      if (via.k >= n || via.s >= via.cam.L) suceso = 'fin';
    } else if (via.quieto > 0) {
      via.quieto -= dt;
      if (via.quieto <= 0) {
        if (via.esperando) { suceso = 'llega'; }
        else { via.k++; if (via.k >= n) suceso = 'fin'; }
      }
    } else {
      const quiere = Math.min(vmax, Math.sqrt(2 * 1.1 * Math.max(0, falta)) + .5); via.v += Math.max(-3 * dt, Math.min(1.2 * dt, quiere - via.v)); via.s = Math.min(meta_, via.s + via.v * dt);
      if (via.tipo === 'tram' && falta < 24 && falta > 6 && via.timbreK !== via.k) { via.timbreK = via.k; onTimbre?.(); }
      if (meta_ - via.s < .3) { via.v = 0; via.quieto = via.esperando ? 4 : 7; suceso = via.esperando ? 'llega' : 'parada'; if (via.k >= n - 1) suceso = via.esperando ? 'llega' : 'fin'; }
    }
    via.accel = via.accel * .82 + ((via.v - v0) / Math.max(dt, .016)) * .18;
    via.s = Math.max(0, Math.min(via.cam.L, via.s));
    if (via.tipo === 'tram') return { suceso, ...colocaTren(via.mallas, via.cam, via.s, 0) };
    const g = geoVeh('bus', '#eef1f2', 0, via.D.linea.color); if (via.mallas[0].geometry !== g) via.mallas[0].geometry = g;
    return { suceso, ...coloca(via.mallas[0], via.cam, via.s) };
  }

  // ------------------------------------------------------------ gente en andenes, paradas y pasajeros animados dentro del tranvia y bus
  const poolPoses = [];
  let nPose = 0;
  const tomaPose = () => poolPoses[nPose++] || (poolPoses[nPose - 1] = creaPosado());
  const ESTILO_MAQ = { ropa: '#173652', pelo: 'degradado', colorPelo: '#221c18', barba: 'ninguna', gorra: '' };
  const PR_MOVIL = { movil: true }, PR_NADA = null;
  // asientos y huecos de pie en cada coche del tranvia (x lateral, z longitudinal, tipo, yaw local, actividad)
  const SITIOS_CAB = [
    [-.80, .45, 'sit', -.22, 'movil'], [.80, .40, 'sit', .35, 'ventana'],
    [-.80, -2.35, 'sit', .15, 'charla'], [.28, -1.12, 'pie', 1.35, 'barra'],
  ];
  const SITIOS_MED = [
    [-.80, 1.85, 'sit', -.35, 'charla'], [.80, 1.85, 'sit', .35, 'charla'],
    [-.80, -1.25, 'sit', -.15, 'movil'], [.80, -1.35, 'sit', .4, 'ventana'],
    [-.26, .18, 'pie', -1.2, 'barra'], [.28, -.08, 'pie', 1.15, 'barra2'],
  ];
  const SITIOS_COLA = [
    [-.80, .40, 'sit', Math.PI + .25, 'ventana'], [.80, -2.30, 'sit', Math.PI - .2, 'movil'],
    [-.25, -1.10, 'pie', -.9, 'barra2'],
  ];
  const SITIOS_BUS = [
    [-.82, 2.1, 'sit', -.15, 'movil'], [.82, 1.2, 'sit', .2, 'ventana'],
    [-.82, -1.5, 'sit', -.25, 'charla'], [.82, -2.4, 'sit', .2, 'ventana'],
  ];

  function pintaTrenGente(C, mallas, seed, t, accel, v, ocultaConductor) {
    const vaiven = Math.max(-.15, Math.min(.15, -accel * .065 + Math.sin(t * 2.4 + seed) * Math.min(.022, Math.abs(v) * .002)));
    for (let ci = 0; ci < mallas.length; ci++) {
      const m = mallas[ci]; if (!m.visible) continue;
      const h = m.rotation.y, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), baseY = m.position.y + .42;
      // maquinista en la cabina delantera
      if (ci === 0 && !ocultaConductor) {
        const pos = tomaPose();
        pos.posa(poseSentado('conduce', t, seed * .7, vaiven * .3), {
          x: m.position.x + fx * 2.15, y: baseY + .18, z: m.position.z + fz * 2.15, h,
          mira: Math.sin(t * .6 + seed) * .18, respira: Math.sin(t * 2.1) * .006,
        });
        C.muneco(pos, (seed * 17 + 41) % 9999, 0, ESTILO_MAQ);
      }
      const lista = ci === 0 ? SITIOS_CAB : ci === 3 ? SITIOS_COLA : SITIOS_MED;
      for (let si = 0; si < lista.length; si++) {
        const [lx, lz, tipo, lyaw, act] = lista[si];
        const look = (seed * 53 + ci * 131 + si * 37 + 7) % 9999, fase = (look % 73) * .13;
        const wx = m.position.x + rx * lx + fx * lz, wz = m.position.z + rz * lx + fz * lz;
        const mira = act === 'ventana' ? (lx > 0 ? .55 : -.55) + Math.sin(t * .5 + fase) * .22
          : act === 'charla' ? (lx > 0 ? -.65 : .65) + Math.sin(t * 1.4 + fase) * .18
          : act === 'movil' ? Math.sin(t * .4 + fase) * .12
          : Math.sin(t * .7 + fase) * .45;
        const pos = tomaPose();
        const obj = tipo === 'sit' ? poseSentado(act, t, fase, vaiven) : posePie(act, t, fase, vaiven);
        pos.posa(obj, { x: wx, y: baseY, z: wz, h: h + lyaw, mira, respira: Math.sin(t * 2.2 + fase) * .007 });
        C.muneco(pos, look, 0, null, act === 'movil' ? PR_MOVIL : PR_NADA);
      }
    }
  }

  function dibujaGente(C, t, p, firstPerson = false) {
    nPose = 0;
    // trenes visibles (viaje y servicio regular) para que la gente de los andenes los siga con la mirada
    const trenesCerca = [];
    if (via && via.tipo === 'tram') {
      const m = via.mallas[0];
      if (Math.abs(m.position.x - p.x) < 95 && Math.abs(m.position.z - p.z) < 95) {
        trenesCerca.push({ x: m.position.x, z: m.position.z });
        pintaTrenGente(C, via.mallas, 701 + via.D.j * 19, t, via.accel || 0, via.v || 0, firstPerson && via.manual);
      }
    }
    for (const a of trenes.values()) {
      const m = a.mallas[0];
      if (!m.visible) continue;
      const dx = m.position.x - p.x, dz = m.position.z - p.z;
      if (Math.abs(dx) < 180 && Math.abs(dz) < 180) trenesCerca.push({ x: m.position.x, z: m.position.z });
      if (Math.abs(dx) < 82 && Math.abs(dz) < 82) pintaTrenGente(C, a.mallas, Math.abs(Math.round(a.sal)) % 997 + a.D.j * 31, t, a.accel || 0, a.vel || 0, false);
    }
    // pasajeros esperando en los andenes del tranvia (sentados en los bancos y de pie mirando venir el tren)
    const ANDEN_GENTE = [
      [-1, 5.10, -.75, 'sit', 'movil'], [1, 5.10, .65, 'sit', 'espera'],
      [-1, 4.10, -8.5, 'pie', 'espera'], [-1, 4.25, 3.8, 'pie', 'charla'], [-1, 4.18, 4.95, 'pie', 'charla'],
      [1, 4.12, -5.2, 'pie', 'movil'], [1, 4.15, 7.6, 'pie', 'espera'],
    ];
    for (const a of andenes) {
      if (!a.grupo.visible || Math.abs(a.x - p.x) > 78 || Math.abs(a.z - p.z) > 78) continue;
      const fx = Math.sin(a.h), fz = Math.cos(a.h), rx = Math.cos(a.h), rz = -Math.sin(a.h), baseY = a.grupo.position.y + .34;
      let trenObj = null, bd = 155;
      for (const tr of trenesCerca) { const d = Math.hypot(tr.x - a.x, tr.z - a.z); if (d < bd) { bd = d; trenObj = tr; } }
      for (let i = 0; i < ANDEN_GENTE.length; i++) {
        // variar ligeramente cuantas personas hay segun estacion
        if (i === 4 && a.idx % 3 === 0) continue;
        const [s, distLat, lz, tipo, act] = ANDEN_GENTE[i];
        const look = (a.idx * 97 + i * 53 + 19) % 9999, fase = (look % 61) * .17;
        const lx = s * distLat, wx = a.x + rx * lx + fx * lz, wz = a.z + rz * lx + fz * lz;
        let h = a.h - s * Math.PI / 2;
        if (i === 3) h = a.h + .22; else if (i === 4) h = a.h + Math.PI - .25;
        let mira = Math.sin(t * .45 + fase) * .35;
        if (trenObj && act !== 'movil' && i !== 3 && i !== 4) {
          const ang = Math.atan2(trenObj.x - wx, trenObj.z - wz) - h;
          mira = Math.max(-.85, Math.min(.85, Math.atan2(Math.sin(ang), Math.cos(ang))));
        }
        const pos = tomaPose();
        pos.posa(tipo === 'sit' ? poseSentado(act, t, fase) : posePie(act, t, fase), { x: wx, y: baseY, z: wz, h, mira, respira: Math.sin(t * 2 + fase) * .006 });
        C.muneco(pos, look, 0, null, act === 'movil' ? PR_MOVIL : PR_NADA);
      }
    }
    // gente esperando en paradas de autobus cercanas
    for (let pi = 0; pi < paradas.length; pi++) {
      const q = paradas[pi];
      if (Math.abs(q.x - p.x) > 62 || Math.abs(q.z - p.z) > 62) continue;
      const h = q.h || 0, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      const cuantos = 1 + (pi % 2);
      for (let k = 0; k < cuantos; k++) {
        const wx = q.x + fx * (1.1 + k * 1.15) - rx * .55, wz = q.z + fz * (1.1 + k * 1.15) - rz * .55;
        if (M.inBuilding(wx, wz) >= 0) continue;
        const look = (pi * 83 + k * 41 + 13) % 9999, fase = (look % 59) * .19, act = k === 0 ? 'espera' : 'movil';
        const pos = tomaPose();
        pos.posa(posePie(act, t, fase), { x: wx, y: W.groundY(wx, wz), z: wz, h: h + Math.PI / 2, mira: Math.sin(t * .5 + fase) * .45, respira: Math.sin(t * 2.1 + fase) * .006 });
        C.muneco(pos, look, 0, null, act === 'movil' ? PR_MOVIL : PR_NADA);
      }
    }
    // conductor y pasajeros dentro de los autobuses cercanos
    const buses = [];
    if (via && via.tipo === 'bus') buses.push({ mesh: via.mallas[0], seed: 811, oculta: firstPerson && via.manual });
    for (const a of activos.values()) buses.push({ mesh: a.mesh, seed: Math.abs(Math.round(a.sal)) % 997 + 13, oculta: false });
    for (const b of buses) {
      const m = b.mesh; if (Math.abs(m.position.x - p.x) > 62 || Math.abs(m.position.z - p.z) > 62) continue;
      const h = m.rotation.y, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), baseY = m.position.y + .86;
      if (!b.oculta) {
        const pos = tomaPose();
        pos.posa(poseSentado('conduce', t, b.seed * .5), { x: m.position.x + rx * .76 + fx * 4.9, y: baseY + .06, z: m.position.z + rz * .76 + fz * 4.9, h, mira: Math.sin(t * .5) * .15, respira: .005 });
        C.muneco(pos, (b.seed * 19 + 5) % 9999, 0, ESTILO_MAQ);
      }
      for (let si = 0; si < SITIOS_BUS.length; si++) {
        const [lx, lz, , lyaw, act] = SITIOS_BUS[si], look = (b.seed * 43 + si * 67 + 3) % 9999, fase = (look % 53) * .15;
        const pos = tomaPose();
        pos.posa(poseSentado(act, t, fase), { x: m.position.x + rx * lx + fx * lz, y: baseY, z: m.position.z + rz * lx + fz * lz, h: h + lyaw, mira: Math.sin(t * .6 + fase) * .3, respira: Math.sin(t * 2 + fase) * .006 });
        C.muneco(pos, look, 0, null, act === 'movil' ? PR_MOVIL : PR_NADA);
      }
    }
  }

  const obstaculos = [];
  return {
    paradas, lineas, sentidos, andenes, obstaculos, prepara, subeBus, subeTram, deja, avanza, salida, eje, dibujaGente,
    get via() { return via; },
    get trenes() { return trenes; },
    update(dt, p) {
      const t = reloj(), tTram = ahoraS();
      if ((repaso -= dt) < 0) { repaso = .5; buscaActivos(p, t); buscaTrenes(p, tTram); ponPostes(p); for (const a of andenes) a.grupo.visible = Math.abs(a.x - p.x) < 1200 && Math.abs(a.z - p.z) < 1200; }
      obstaculos.length = 0; adelanta();
      for (const [k, a] of activos) {
        const seg = hace(t, a.sal), dur = a.v.t[a.v.t.length - 1] * 60 + 20, e = enServicio(a.v.t, a.v.S, Math.max(0, Math.min(dur, seg)));
        // se retira solo lejos del jugador, o un rato despues de llegar al final
        if (a.m.k >= a.v.S.length) a.fin += dt;
        const lejos = Math.hypot(a.x - p.x, a.z - p.z);
        if (lejos > PIERDE || (a.fin > 20 && lejos > 60) || a.fin > 90) { if (a.fin > 0) terminados.add(k); scene.remove(a.mesh); activos.delete(k); continue; }
        // nunca atraviesa coches: frena ante el obstaculo real (trafico, aparcados, emergencias, peatones, tranvia o accidentes)
        const obs = seg >= 0 ? obstaculoDelante(a, p) : { alto: Infinity, lV: 0, hay: false };
        const altoRule = alto(a, dt), altoFinal = Math.min(altoRule, obs.alto), lV = obs.alto <= altoRule ? obs.lV : 0;
        const bloqueado = seg >= 0 && obs.hay && obs.alto - a.m.s < .6 && lV < .25;
        a.atasco = obs.hay && a.m.v < .3 ? a.atasco + dt : Math.max(0, a.atasco - dt * 2);
        const quieto = seg < 0 ? true : marchaBus(a.m, a.v.S, e.s, bloqueado, dt, altoFinal, lV);
        const q = coloca(a.mesh, a.v.cam, a.m.s);
        Object.assign(a, q, { e, s: a.m.s });
        const d = Math.abs(q.x - p.x) + Math.abs(q.z - p.z), g = geoVeh('bus', '#eef1f2', d < 28 ? 0 : d < 110 ? 1 : 2, a.v.linea.color); if (a.mesh.geometry !== g) a.mesh.geometry = g;
        obstaculos.push({ x: q.x, z: q.z, h: q.h, L: 4.4, w: 1.4, parado: quieto, v: a.m.v, bus: true });
      }
      for (const a of trenes.values()) {
        const e = enServicio(a.D.t, a.D.S, tTram - a.sal); if (!e) continue;
        const tapado = !!(via && via.tipo === 'tram' && via.D.j === a.D.j && (via.sal === a.sal || Math.abs(e.s - via.s) < 120));
        for (const m of a.mallas) m.visible = !tapado;
        if (tapado) continue;
        if (a.sReal === undefined || Math.abs(e.s - a.sReal) > 85) { a.sReal = e.s; a.vReal = 0; }
        // el tranvia tambien frena y toca la campana si un vehiculo, bus o peaton ocupa la via delante
        const sCab = a.sReal, vT = a.vReal || 0, alcT = Math.max(12, 8 + vT * vT / 3.8 + vT * 1.1);
        let obstT = Infinity, pitT = false;
        const enVia = (ox, oz, wT, lT, u, ux, uz, nx, nz) => { const dx = ox - u.x, dz = oz - u.z; return Math.abs(dx * nx + dz * nz) < wT && Math.abs(dx * ux + dz * uz) < lT; };
        for (let d = 5; d <= alcT; d += 2.5) {
          const u = a.D.cam.en(sCab + d), ux = u.dx, uz = u.dz, nx = -uz, nz = ux;
          if (enVia(p.x, p.z, p.mode === 'car' ? 2.2 : 1.7, 2.2, u, ux, uz, nx, nz)) { obstT = sCab + Math.max(0, d - 6.8); pitT = true; break; }
          if (sim.trafico?.hayCerca ? sim.trafico.hayCerca(u.x, u.z, 2.6, o => enVia(o.x, o.z, 2.1, 2.2, u, ux, uz, nx, nz), sim.traffic) : sim.traffic.some(o => enVia(o.x, o.z, 2.1, 2.2, u, ux, uz, nx, nz))) { obstT = sCab + Math.max(0, d - 7.5); pitT = true; break; }
          for (const ob of activos.values()) if (Math.abs(ob.x - u.x) < 4.5 && Math.abs(ob.z - u.z) < 4.5 && enVia(ob.x, ob.z, 2.2, 4.4, u, ux, uz, nx, nz)) { obstT = sCab + Math.max(0, d - 10.5); pitT = true; break; }
          if (obstT < Infinity) break;
          for (let i = 0; i < (sim.peds?.length || 0); i++) { const c = sim.peds[i]; if (!c.down && !c.sit && Math.abs(c.x - u.x) < 1.9 && Math.abs(c.z - u.z) < 1.9 && enVia(c.x, c.z, 1.55, 1.5, u, ux, uz, nx, nz)) { obstT = sCab + Math.max(0, d - 6.6); pitT = true; break; } }
          if (obstT < Infinity) break;
        }
        const cruceroT = Math.max(0, Math.min(16, (e.s - a.sReal) * .5 + 8));
        const brechaT = obstT - a.sReal;
        const quiereT = obstT < Infinity ? (brechaT < .7 ? 0 : Math.sqrt(Math.max(0, 2.1 * (brechaT - .5)))) : cruceroT;
        const vNueva = Math.max(0, vT + Math.max(-4.4 * dt, Math.min(1.6 * dt, quiereT - vT)));
        a.sReal = Math.min(e.s + 2, a.sReal + vNueva * dt);
        a.accel = (a.accel || 0) * .85 + ((vNueva - vT) / Math.max(dt, .016)) * .15;
        a.vReal = a.vel = vNueva;
        const q = a.D.cam.en(a.sReal), dist = Math.abs(q.x - p.x) + Math.abs(q.z - p.z);
        const c = colocaTren(a.mallas, a.D.cam, a.sReal, dist < 90 ? 0 : dist < 260 ? 1 : 2); Object.assign(a, c, { e, s: a.sReal });
        // timbre realista del tranvia al frenar llegando a un anden o ante un obstaculo cerca del jugador
        const sigS = a.D.S[Math.min(e.k + 1, a.D.S.length - 1)];
        if (pitT && dist < 58 && (a.timbreObsCd = (a.timbreObsCd || 0) - dt) <= 0) { a.timbreObsCd = 3.2; onTimbre?.(); }
        else if (dist < 52 && sigS - a.sReal > 4 && sigS - a.sReal < 24 && a.timbreK !== e.k + 1) { a.timbreK = e.k + 1; onTimbre?.(); }
        for (const d of [4, 12, 21]) { const u = a.D.cam.en(a.sReal - d); obstaculos.push({ x: u.x, z: u.z, h: Math.atan2(u.dx, u.dz), L: 3, w: 1.3 }); }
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
