import { interceptar, sector, embestida } from './tacticas.js';
import { creaEstadoAgente, decideAgente, respiraAgente, cortaAPie, cubierto, rodea } from './agente_mente.js';
import { creaPosado, objetivos } from './fisica/subirse.js';
import { creaAndante } from './fisica/paso.js';
import { azar } from './core/semilla.js';
import { ahoraMs, ahoraS } from './core/reloj.js';
// La policia como en la calle. Cada pueblo tiene su Policia Local y los Mossos d'Esquadra cubren todo el mapa. Las
// patrullas existen siempre y se mueven aunque no las veas. Solo saben lo que alguien ve: un agente al momento, un
// testigo cuando llama al 112. Persiguen, se relevan al cambiar de municipio, cortan el paso, bajan del coche para
// detener y montan controles de noche. juego.js pone las multas.
import * as THREE from 'three';
import { UNIFORME } from './people.js';
import { stride } from './people.js';
import { angDiff } from './angulo.js';
import { CLIMA } from './tiempo.js';

const geo = (lat, lon) => [(lon - 1.14) * 83916.68, -(lat - 41.0765) * 111132];
export const municipio = (x, z) => { const lon = x / 83916.68 + 1.14, lat = 41.0765 - z / 111132; return lon < 1.117 ? 'Cambrils' : lat > 41.095 || lon > 1.170 ? 'Vila-seca' : 'Salou'; };
const ZONAS = [ // nombre, pueblo, lat, lon, radio, coches
  ['Salou centro', 'Salou', 41.0765, 1.1320, 650, 2], ['Llevant y Jaume I', 'Salou', 41.0740, 1.1450, 700, 2], ['Capellans', 'Salou', 41.0728, 1.1215, 600, 1],
  ['Cap Salou', 'Salou', 41.0635, 1.1650, 800, 1], ['La Pineda', 'Vila-seca', 41.0780, 1.1815, 650, 2], ['Vilafortuny', 'Cambrils', 41.0702, 1.0945, 800, 1],
  ['Cambrils puerto', 'Cambrils', 41.0668, 1.0610, 650, 2], ['Cambrils centro', 'Cambrils', 41.0730, 1.0565, 600, 1],
  // los Mossos: por las vias principales de toda la comarca
  ['Mossos Salou', null, 41.0850, 1.1350, 1800, 2], ['Mossos litoral', null, 41.0750, 1.0900, 3500, 1], ['Mossos autovía', null, 41.1000, 1.1500, 3500, 1],
];
const VER = 380, RESPONDEN = [0, 2, 3, 5], MEMORIA = 600e3;
const CONO = new THREE.ConeGeometry(.2, .6, 10), NARANJA = new THREE.MeshLambertMaterial({ color: '#ff6a13' });
const rnd = () => azar.flujo('policia')();

// saca a una persona de la caja de un coche (centro, rumbo h)
function saca(q, c) {
  const dx = q.x - c.x, dz = q.z - c.z; if (dx * dx + dz * dz > 12) return;
  const fx = Math.sin(c.h), fz = Math.cos(c.h), f = dx * fx + dz * fz, l = dx * fz - dz * fx, pf = 2.55 - Math.abs(f), pl = 1.3 - Math.abs(l);
  if (pf <= 0 || pl <= 0) return;
  if (pl < pf) { const s = l < 0 ? -pl : pl; q.x += fz * s; q.z -= fx * s; } else { const s = f < 0 ? -pf : pf; q.x += fx * s; q.z += fz * s; }
}
// solape de dos coches, cada uno como tres circulos a lo largo: [nx, nz, metros] de b respecto a a
function solape(a, b) {
  let mejor = null, hondo = 0;
  for (const i of [-1.5, 0, 1.5]) for (const j of [-1.5, 0, 1.5]) {
    const dx = b.x + Math.sin(b.h) * j - a.x - Math.sin(a.h) * i, dz = b.z + Math.cos(b.h) * j - a.z - Math.cos(a.h) * i, d = Math.hypot(dx, dz);
    if (d < 2.05 && d > .01 && 2.05 - d > hondo) { hondo = 2.05 - d; mejor = [dx / d, dz / d, hondo]; }
  }
  return mejor;
}

export function creaPersecucion({ scene, M, W, sim, p, gps, patrulla, geoVeh, toast, ficha, delito, multa, control, onControlAviso = null }) {
  const zonas = ZONAS.map(([n, pueblo, lat, lon, r, coches]) => { const [x, z] = geo(lat, lon); return { n, pueblo, mossos: !pueblo, x, z, r, coches }; });
  const coches = [], agentes = sim.agentes = [], pendientes = [], controles = []; let huida = 0; // huida: segundos escapando en coche
  let silencio = 0; // tras una llamada por algo leve, durante un rato nadie mas llama
  let ultima = null, vistos = false, sinVer = 0, avisado = false, reparto = 0, proximo = 4 + rnd() * 14, velo = 0, rojo = 0, relevo = null, preso = 0, T = 0;
  const salidas = [];
  for (const [n, L] of M.nodes) { if (!L.some(e => e.cls <= 1)) continue; const via = L.find(e => e.cls <= 1); if (via.cls && M.urban?.(via.p[0], via.p[1])) continue; const e = L.find(e => e.cls >= 2 && e.cls <= 5 && e.len > 45); if (!e) continue; const a = M.at(e, e.a === n ? 30 : e.len - 30); if (!salidas.some(s => Math.hypot(s.x - a.x, s.z - a.z) < 200)) salidas.push({ x: a.x, z: a.z, dx: a.dx, dz: a.dz, e }); }

  const veo = (ax, az, bx, bz, max = 130) => { const d = Math.hypot(bx - ax, bz - az); if (d > max) return false; for (let s = 3; s < d - 2; s += 3) if (M.inBuilding(ax + (bx - ax) * s / d, az + (bz - az) * s / d) >= 0) return false; return true; };
  const calle = (x, z, r, filtro) => { for (let i = 0; i < 25; i++) { const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * r, q = M.nearRoad(x + Math.cos(a) * d, z + Math.sin(a) * d, 80, filtro || gps.util); if (q && gps.util(q.e)) return q; } return gps.cerca(x, z); };

  for (const zona of zonas) for (let i = 0; i < zona.coches; i++) {
    const q = calle(zona.x, zona.z, zona.r); if (!q) continue;
    coches.push({ zona, x: q.x, z: q.z, y: 0, h: Math.atan2(q.dx, q.dz), v: 8, mesh: null, parpadea: null, modo: 'patrulla', ruta: null, k: 0, t: rnd() * 2, atasco: 0, atras: 0, visto: false, ver: rnd(), espera: 0, meta: null, bajados: 0 });
  }

  // y en cada comisaria, un coche de guardia que sale si esta mas cerca que las patrullas
  const guardia = b => { const q = gps.cerca(b.x, b.z); if (!q) return; const lado = q.e.hw * .62, x = q.x - q.dz * lado, z = q.z + q.dx * lado; coches.push({ zona: { n: b.n, pueblo: b.pueblo, mossos: !b.pueblo, x: q.x, z: q.z, r: 300, coches: 1 }, base: { x, z, h: Math.atan2(q.dx, q.dz), n: b.n }, x, z, y: 0, h: Math.atan2(q.dx, q.dz), v: 0, mesh: null, parpadea: null, modo: 'base', ruta: null, k: 0, t: 0, atasco: 0, atras: 0, visto: false, ver: rnd(), espera: 0, meta: null, bajados: 0 }); };
  for (const b of [...(sim.bases?.policia || []), ...(sim.bases?.mossos || [])]) guardia(b);
  const LIBRE = c => c.modo === 'patrulla' || c.modo === 'base', vuelveA = c => { c.modo = 'patrulla'; c.ruta = null; c.caso = null; };
  // metros por carretera hasta un sitio (la recta engaña con el ferrocarril y la autovia de por medio)
  const porCalle = (c, x, z) => { const q = gps.cerca(x, z); if (!q) return 1e9; const b = Object.create(gps); b.dest = { q, x: q.x, z: q.z }; b.libre = true; const R = b.calcula(c.x, c.z); if (!R) return 1e9; let l = 0; for (let i = 2; i < R.xy.length; i += 2) l += Math.hypot(R.xy[i] - R.xy[i - 2], R.xy[i + 1] - R.xy[i - 1]); return l + (c.modo === 'base' ? 100 : 0); };
  const masCerca = (L, x, z, n) => L.map(c => [Math.hypot(c.x - x, c.z - z), c]).sort((a, b) => a[0] - b[0]).slice(0, n + 2).map(([, c]) => [porCalle(c, x, z), c]).sort((a, b) => a[0] - b[0]).slice(0, n).map(q => q[1]);
  // un aviso que no es a por ti: un delito de NPC, un accidente, una pelea, un herido. Va la mas cercana, patrulla o coche de guardia
  function atiende(x, z, c = null, delitoNpc = null) {
    if (delitoNpc && coches.some(o => o.caso?.delito === delitoNpc)) return false;
    if (!delitoNpc && coches.some(o => o.caso && !o.caso.delito && Math.hypot(o.caso.x - x, o.caso.z - z) < 40)) return false;
    const pueblo = municipio(x, z);
    const libres = coches.filter(o => LIBRE(o) && !o.control && !o.bajados);
    c ||= masCerca(libres.filter(o => o.zona.mossos || o.zona.pueblo === pueblo), x, z, 1)[0];
    if (!c) {
      const cercaLibre = libres.filter(o => Math.hypot(o.x - x, o.z - z) < 1400);
      c = masCerca(cercaLibre, x, z, 1)[0];
    }
    if (!c) return false;
    const accidente = !delitoNpc && !!sim.accidentes?.partes?.some(pt => Math.hypot((pt.x ?? pt.coches?.[0]?.x ?? 1e9) - x, (pt.z ?? pt.coches?.[0]?.z ?? 1e9) - z) < 45);
    c.modo = 'atiende';
    c.caso = { x, z, t: 0, hecho: false, delito: delitoNpc || null, accidente };
    c.ruta = null; c.t = 0; c.espera = 0;
    return true;
  }
  sim.llamaPolicia = (x, z, _como = null, delitoNpc = null) => atiende(x, z, null, delitoNpc);
  const o3 = new THREE.Object3D();
  // parejas a pie de noche por las calles de fiesta
  const rondas = [];
  for (const e of M.E) if (e.cls >= 3 && e.cls !== 10 && e.len > 60 && /Carles Bu[iï]gas|Jaume I/.test(M.names[e.name]) && municipio(e.p[0], e.p[1]) === 'Salou' && !rondas.some(r => Math.hypot(r.e.p[0] - e.p[0], r.e.p[1] - e.p[1]) < 350) && rondas.length < 4) rondas.push({ e });

  function rutaA(c, x, z, urgente) {
    const q = gps.cerca(x, z); c.ruta = null; c.meta = [x, z]; if (!q) return false;
    const b = Object.create(gps); b.dest = { q, x: q.x, z: q.z }; b.libre = urgente; const R = b.calcula(c.x, c.z, c.v > 3 ? c.h : undefined); if (R) { c.ruta = R.xy; c.k = 0; } return !!R;
  }
  function delante(c, mira) {
    const r = c.ruta, n = r.length / 2; let bd = 1e18, bk = c.k, bt = 0;
    for (let k = c.k; k < Math.min(n - 1, c.k + 25); k++) { const ax = r[2 * k], az = r[2 * k + 1], dx = r[2 * k + 2] - ax, dz = r[2 * k + 3] - az, t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / (dx * dx + dz * dz || 1))), e = (ax + dx * t - c.x) ** 2 + (az + dz * t - c.z) ** 2; if (e < bd) { bd = e; bk = k; bt = t; } }
    c.k = bk; let x = r[2 * bk] + (r[2 * bk + 2] - r[2 * bk]) * bt, z = r[2 * bk + 1] + (r[2 * bk + 3] - r[2 * bk + 1]) * bt;
    for (let k = bk + 1; k < n && mira > 0; k++) { const l = Math.hypot(r[2 * k] - x, r[2 * k + 1] - z); if (l >= mira) return [x + (r[2 * k] - x) * mira / l, z + (r[2 * k + 1] - z) * mira / l]; mira -= l; x = r[2 * k]; z = r[2 * k + 1]; }
    return [x, z];
  }
  const llego = (c, x, z, m) => Math.hypot(c.x - x, c.z - z) < m;

  function decide(c, dt, d, estrellas) {
    // una patrulla que venia de otro equipo puede traer una orden sin sus datos (sospechoso, control o aviso): a patrullar
    if (c.modo === 'control' ? !c.control : c.modo === 'atiende' ? !c.caso : !ultima && !LIBRE(c)) vuelveA(c);
    if (c.modo === 'persigue') {
      if (c.bajados) return [null, null, 0]; // con los agentes fuera, el coche espera
      if (c.visto && d < 14 && estrellas >= 3 && p.mode === 'car' && Math.abs(p.v) > 8) { c.ruta = null; const o = embestida(p, c); return [o.x, o.z, Math.min(28, Math.abs(p.v) + 4)]; }
      if (c.visto && d < 45) { c.ruta = null; const a = Math.min(1.2, d / 22) * p.v; return [p.x + Math.sin(p.h) * a, p.z + Math.cos(p.h) * a, p.mode === 'foot' ? 9 : Math.max(11, Math.min(25, Math.abs(p.v) * 1.02 + 1 + estrellas * .5))]; }
      if ((c.t -= dt) < 0 || !c.ruta) { c.t = 1.2; rutaA(c, ultima.x, ultima.z, true); }
      return [null, null, 13 + estrellas];
    }
    if (c.modo === 'corta' || c.modo === 'bloqueo') { // adelantarse por donde va y, con tres estrellas, cruzar el coche en la calle
      if (c.cruzado) return [null, null, 0];
      if ((c.t -= dt) < 0 || !c.ruta) {
        c.t = 2.5; const o = interceptar(ultima, c, 17, c.modo === 'bloqueo' ? 120 : 0, c.flanco || 0), q = gps.cerca(o.x, o.z); if (q) { c.punto = q; rutaA(c, q.x, q.z, true); }
      }
      if (c.modo === 'bloqueo' && c.punto && llego(c, c.punto.x, c.punto.z, 12) && d > 40) { const q = c.punto; c.giro = Math.atan2(q.dx, q.dz) + Math.PI / 2; c.v = 0; c.cruzado = true; }
      return [null, null, 17];
    }
    if (c.modo === 'aviso') { if ((c.t -= dt) < 0 || !c.ruta) { c.t = 3; rutaA(c, ultima.x, ultima.z, true); } if (llego(c, ultima.x, ultima.z, 30)) { c.modo = 'busca'; c.ruta = null; } return [null, null, 13]; }
    if (c.modo === 'busca') { // cuanto mas tiempo pasa, mas lejos buscan, hacia donde iba
      if (!c.ruta || llego(c, ...c.meta, 18) || (c.t -= dt) < 0) { c.t = 14; const o = sector(ultima, sinVer, Math.max(0, coches.filter(q => q.modo === 'busca').indexOf(c))), q = calle(o.x, o.z, 60 + sinVer); if (q) rutaA(c, q.x, q.z, true); }
      return [null, null, 9];
    }
    if (c.modo === 'control') {
      const k = c.control;
      if (!k.montado && llego(c, k.x, k.z, 9)) { if (Math.hypot(k.x - p.x, k.z - p.z) > CERCA_C || c.v < 1.2 || (k.frena = (k.frena || 0) + dt) > 4) montaControl(k); else { const o = arcen(k.q.e); return [k.q.x - k.q.dz * o + k.q.dx * 3, k.q.z + k.q.dx * o + k.q.dz * 3, llego(c, k.x, k.z, 4.5) ? 0 : 3]; } }
      if (k.montado) return [null, null, 0];
      if (!c.ruta || (c.t -= dt) < 0) { c.t = 20; if (!rutaA(c, k.x, k.z, false)) quitaControl(k); }
      return [null, null, 12];
    }
    if (c.modo === 'base') return [null, null, 0];
    if (c.modo === 'atiende') {
      const k = c.caso;
      const ev = k.delito;
      if (ev) {
        const viva = !ev.resuelto && (ev.kind === 'ped' ? sim.peds?.includes(ev.ent) && !ev.ent.down : sim.traffic?.includes(ev.ent) && !ev.ent.dead);
        if (!viva) { k.delito = null; k.hecho = true; }
        else {
          k.x = ev.ent.x; k.z = ev.ent.z;
          // coche infractor: al acercarse la patrulla, le hace parar en el arcen/carril
          if (ev.kind === 'car' && llego(c, k.x, k.z, 20)) {
            ev.ent.averiado = Math.max(ev.ent.averiado || 0, 14);
            ev.ent.v *= .55;
            if (!ev.ent._avisoAlto && Math.hypot(c.x - p.x, c.z - p.z) < 60) { ev.ent._avisoAlto = true; sim.dice?.(c, '¡Policía! ¡Detenga el vehículo!'); }
          }
          // delito activo: se acerca y baja los agentes para perseguir/multar
          if (!c.bajados && llego(c, k.x, k.z, ev.kind === 'ped' ? 28 : 16)) {
            if (c.v < 4.5 && Math.hypot(c.x - p.x, c.z - p.z) < 180) {
              k.hecho = true; c.bajados = 2; for (const q of [0, 1]) bajaAgente(c, q).caso = k;
            }
            return [null, null, 0];
          }
          if (!c.bajados) { if ((c.t -= dt) < 0 || !c.ruta) { c.t = 1.6; rutaA(c, k.x, k.z, true); } return [null, null, ev.kind === 'car' ? 21 : 17]; }
          return [null, null, 0];
        }
      }
      const sigueAcc = k.accidente && sim.accidentes?.partes?.some(pt => Math.hypot((pt.x ?? pt.coches?.[0]?.x ?? 1e9) - k.x, (pt.z ?? pt.coches?.[0]?.z ?? 1e9) - k.z) < 42);
      if (llego(c, k.x, k.z, 17) || c.bajados || k.hecho) {
        if (!c.bajados && c.v < 2 && Math.hypot(c.x - p.x, c.z - p.z) < 180 && (!k.hecho || sigueAcc)) {
          k.hecho = true; c.bajados = 2; for (const q of [0, 1]) bajaAgente(c, q).caso = k;
        } else if (!k.hecho && c.v < 2 && !sigueAcc) k.hecho = true;
        if (k.hecho && !c.bajados && !sigueAcc && (k.t += dt) > 3) vuelveA(c);
        return [null, null, 0];
      }
      if ((c.t -= dt) < 0 || !c.ruta) { c.t = 4; rutaA(c, k.x, k.z, true); } return [null, null, 15];
    }
    if (c.bajados > 0) return [null, null, 0]; // espera a que vuelvan los suyos
    if (c.base) { // de guardia: acabado el aviso, vuelve a comisaria
      if (llego(c, c.base.x, c.base.z, 9) && c.v < 3) { c.modo = 'base'; c.ruta = null; return [null, null, 0]; }
      if (!c.ruta || (c.t -= dt) < 0) { c.t = 15; rutaA(c, c.base.x, c.base.z, false); } return [null, null, 9];
    }
    if (c.espera > 0) { c.espera -= dt; return [null, null, 0]; }
    if (!c.ruta || llego(c, ...c.meta, 16) || c.k >= c.ruta.length / 2 - 2) { const q = calle(c.zona.x, c.zona.z, c.zona.r, c.zona.mossos ? e => e.cls <= 4 : null); if (q) rutaA(c, q.x, q.z, false); if (rnd() < .3) c.espera = 3 + rnd() * 8; }
    return [null, null, c.zona.mossos ? 11 : 7];
  }

  function conduce(c, dt, d, estrellas) {
    let [tx, tz, punta] = decide(c, dt, d, estrellas);
    if (c.cruzado) { if (c.giro !== undefined) c.h += angDiff(c.giro, c.h) * Math.min(1, dt * 2.5); return; }
    if (tx === null) { if (c.ruta && c.ruta.length >= 4) [tx, tz] = delante(c, 7 + c.v * .4); else { tx = c.x; tz = c.z; punta = 0; } }
    if (d > VER) { c.v = punta; const l = Math.hypot(tx - c.x, tz - c.z), s = Math.min(l, punta * dt); if (l > .1 && s > 0) { c.x += (tx - c.x) / l * s; c.z += (tz - c.z) / l * s; c.h = Math.atan2(tx - c.x, tz - c.z) || c.h; } return; }
    const err = angDiff(Math.atan2(tx - c.x, tz - c.z), c.h); let quiere = punta * Math.max(.28, 1 - Math.abs(err) / 1.5);
    const urge = c.modo === 'persigue' || c.modo === 'aviso' || c.modo === 'corta' || c.modo === 'bloqueo';
    if (c.modo === 'persigue' && c.visto && d < 30) quiere = d < (p.mode === 'foot' ? 7 : Math.abs(p.v) < 2 ? 8.5 : 3.8) ? 0 : Math.min(quiere, p.mode === 'foot' ? 2 + d * .45 : Math.abs(p.v) + 3 + d * .35);
    else { const fx = Math.sin(c.h), fz = Math.cos(c.h); for (const t of sim.traffic) { const ex = t.x - c.x, ez = t.z - c.z; if (ex > 11 || ex < -11 || ez > 11 || ez < -11) continue; const f = ex * fx + ez * fz; if (f > 0 && f < 9 && Math.abs(ex * fz - ez * fx) < 2) { if (urge) t.v *= .5; else quiere = Math.min(quiere, Math.max(0, f - 5) * 2); } } }
    if (c.atras > 0) { c.atras -= dt; c.v = -4; c.h -= Math.sign(err || 1) * dt * 1.4; }
    else { c.v += Math.max(-26 * dt, Math.min((c.modo === 'patrulla' ? 2.5 : 5) * dt, quiere - c.v)); c.h += Math.max(-3.4 * dt, Math.min(3.4 * dt, err * Math.min(1, dt * 7))) * Math.min(1, Math.abs(c.v) / 3); }
    const ax = c.x, az = c.z; c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt; M.collide(c, 1.15);
    if (quiere > 5 && c.atras <= 0 && Math.hypot(c.x - ax, c.z - az) < 1.5 * dt) { if ((c.atasco += dt) > .9) { c.atasco = 0; c.atras = .9; c.ruta = null; } } else c.atasco = Math.max(0, c.atasco - dt);
  }

  // cerca del jugador la patrulla es un cuerpo fisico que persigue lo que decide su conductor (c.x, c.z, c.h, c.v)
  function cuerpoPatrulla(c, d) {
    const F = sim.fis; if (!F) return false;
    if (!c.fis) { if (d > F.CERCA) return false;
      // la policia va primero: si no quedan cuerpos libres, se le quita a un coche del trafico
      if (F.libres().coches < 1) { const t = sim.traffic.find(o => o.fis && !o.averiado); if (!t) return false; F.quitaCoche(t.fis); t.fis = null; }
      c.fis = F.coche('suv', c.x, c.z, c.h, c.v); }
    let e = c.fis.estado();
    const lejos = Math.hypot(c.x - e.x, c.z - e.z);
    if (lejos > 25) { F.quitaCoche(c.fis); c.fis = null; return false; } // recolocada por el despachador
    const parado = c.bajados > 0 || c.modo === 'base' || !!c.control?.montado || c.cruzado;
    if (parado) {
      c.fis.mandos.parada = true; c.fis.mandos.gas = 0; c.fis.mandos.freno = 1; c.fis.mandos.giro = 0;
      c.x = e.x; c.z = e.z; c.h = e.h; c.v = e.v;
    } else {
      c.fis.mandos.parada = false;
      if (lejos > 7) { c.x = e.x; c.z = e.z; c.h = e.h; c.v = e.v; }        // un choque la ha sacado de su trayectoria
      const falta = (c.x - e.x) * Math.sin(c.h) + (c.z - e.z) * Math.cos(c.h);
      F.conduce(c.fis, { x: c.x + Math.sin(c.h) * (c.v < 0 ? -5 : 5), z: c.z + Math.cos(c.h) * (c.v < 0 ? -5 : 5) }, c.v + Math.max(-3, Math.min(4, falta * .8)));
    }
    c.y = e.y; c.mesh.position.set(e.x, e.y + .05, e.z); c.mesh.rotation.order = 'YXZ'; c.mesh.rotation.set(e.pitch, e.h, e.roll);
    return true;
  }

  // punto real de embarque de una patrulla, rodeando por delante o por detras si el agente viene del lado contrario
  function puertaPatrulla(c, plaza, a) {
    const m = c.mesh, cx = m ? m.position.x : c.x, cz = m ? m.position.z : c.z, ch = m ? m.rotation.y : c.h, cs = Math.sin(ch), ck = Math.cos(ch);
    const mundo = (lx, lz) => [cx + ck * lx + cs * lz, cz - cs * lx + ck * lz];
    let pl = plaza || 0, o = objetivos('suv', pl, 0), [dx, dz] = mundo(o.cad[0], o.cad[2]);
    if (M.inBuilding(dx, dz) >= 0) { const alt = pl ? 0 : 1, o2 = objetivos('suv', alt, 0), [dx2, dz2] = mundo(o2.cad[0], o2.cad[2]); if (M.inBuilding(dx2, dz2) < 0) { pl = alt; o = o2; dx = dx2; dz = dz2; } }
    const rx = a.x - cx, rz = a.z - cz, lx = rx * ck - rz * cs, lz = rx * cs + rz * ck, lado = Math.sign(o.cad[0]) || 1;
    const W = .98, A = 1.68, E = 3.05, qDoor = Math.hypot(dx - a.x, dz - a.z);
    if (lx * lado < W * .95) {
      const punta = lz >= 0 ? E : -E;
      let wx, wz;
      if (Math.abs(lz) < E - .35) { wx = Math.sign(lx || -lado) * Math.max(A, Math.abs(lx)); wz = punta; }
      else { wx = lado * A; wz = Math.sign(lz) * Math.max(E, Math.abs(lz)); }
      const [tx, tz] = mundo(wx, wz);
      return { tx, tz, dx, dz, qDoor, mismoLado: false, pl };
    }
    return { tx: dx, tz: dz, dx, dz, qDoor, mismoLado: true, pl };
  }

  // ---- agentes a pie
  const uniformeDe = (x, z, coche) => (coche?.mosso ?? rnd() < .25) ? 2 : z < -6500 ? 5 : { Salou: 1, Cambrils: 3, 'Vila-seca': 4, 'La Pineda': 4, Reus: 5 }[municipio(x, z)] || 1;
  const nuevoAgente = (x, z, h, coche, ronda) => agentes.push({ agente: true, gone: 0, x, z, h, coche, ronda, phase: rnd() * 9, v: 0, look: UNIFORME * uniformeDe(x, z, coche) + (rnd() * 999 | 0), visto: false, ver: rnd() * .3 });
  // bajan del coche con su cuerpo: del asiento a la puerta y a la calle, y salen corriendo desde ahi
  function bajaAgente(c, plaza) { nuevoAgente(c.x, c.z, c.h, c, null); const a = agentes[agentes.length - 1]; a.plaza = plaza; a.sale = 1 + plaza * .12; a.pose = creaPosado(); pose(a, 1); return a; }
  function pose(a, u) {
    const c = a.coche, m = c.mesh, o = objetivos('suv', a.plaza || 0, Math.max(0, Math.min(1, u))), h = m ? m.rotation.y : c.h, X = m ? m.position.x : c.x, Z = m ? m.position.z : c.z, s = Math.sin(h), k = Math.cos(h); a.x = X + k * o.cad[0] + s * o.cad[2]; a.z = Z - s * o.cad[0] + k * o.cad[2]; a.h = h + o.yaw; a.v = a.av = 0;
    a.pose.posa(o, { x: X, y: m ? m.position.y : W.groundY(X, Z), z: Z, h }); if (!a.cuerpo && sim.fis && Math.hypot(a.x - p.x, a.z - p.z) < 45 && sim.hazHueco()) { a.cuerpo = sim.fis.muneco({ x: a.x, z: a.z, h: a.h, guia: a.pose, desde: a.pose }); (sim.cuerpos_ ||= []).push(a); } else if (a.cuerpo?.guiado && a.cuerpo.guia !== a.pose) a.cuerpo.encarna(a.pose); a.cuerpo?.choca(false);
  }
  function enPie(a) { a.andante = creaAndante(a.look); a.andante.actualiza(1 / 60, { x: a.x, z: a.z, h: a.h, v: 0 }, (x, z) => W.groundY(x, z)); if (a.cuerpo?.guiado) { a.cuerpo.encarna(a.andante); a.cuerpo.choca(true); } }
  const radio = { x: 0, z: 0, h: 0, t: -1e9 }; // el ultimo aviso por radio
  const disparosCerca = a => (sim.mente?.sucesos || []).some(s => s.tipo === 'disparo' && s.edad < dtRadio * 1.5 && Math.hypot(s.x - a.x, s.z - a.z) < 60); let dtRadio = 1 / 60;
  function pasoAgentes(dt, estrellas, noche, escondido) {
    dtRadio = dt;
    for (const r of rondas) {
      const hay = agentes.filter(a => a.ronda === r).length, cerca = Math.hypot(r.e.p[0] - p.x, r.e.p[1] - p.z) < 320;
      if (noche && cerca && !hay && !sim.ocupado?.(r.e.p[0], r.e.p[1], 320) && Math.hypot(r.e.p[0] - p.x, r.e.p[1] - p.z) > 130 && !veo(p.x, p.z, r.e.p[0], r.e.p[1], 400)) { const q = M.at(r.e, r.e.len / 2), h = Math.atan2(q.dx, q.dz); for (const l of [-.4, .4]) nuevoAgente(q.x + q.mx * (r.e.hw * .5 + l), q.z + q.mz * (r.e.hw * .5 + l), h, null, r); r.s = r.e.len / 2; r.dir = 1; }
      else if ((!noche || !cerca) && hay) for (let i = agentes.length - 1; i >= 0; i--) if (agentes[i].ronda === r && !estrellas) agentes.splice(i, 1);
    }
    for (let i = agentes.length - 1; i >= 0; i--) {
      const a = agentes[i], d = Math.hypot(p.x - a.x, p.z - a.z), fuera = () => { if (a.coche) a.coche.bajados = Math.max(0, a.coche.bajados - 1); agentes.splice(i, 1); };
      if (a.de) continue; // lo lleva el equipo de otro jugador
      a.av = 0;
      // en el suelo: lo mueve la fisica (sim.fisicaPeatones); lejos de la camara no hay cuerpo y se levanta al rato
      if (a.down || a.muneco) { a.v = 0; a.suelo = (a.suelo || 0) + dt; if (a.muerto ? a.suelo > 45 : d > 120) fuera(); else if (!a.muerto && !a.muneco && a.suelo > 6) { a.down = false; a.golpe = null; a.aturdido = 1; } continue; }
      a.suelo = 0;
      if (a.sujeta) { a.v = 0; continue; } // te tiene cogido: lo lleva agarre.js
      if (a.aturdido > 0) { a.aturdido -= dt; a.v = 0; continue; }
      const visK = 1 - .32 * (CLIMA.lluvia || 0);
      if ((a.ver -= dt) < 0) { a.ver = .3; a.visto = !escondido && veo(a.x, a.z, p.x, p.z, (estrellas ? 80 : 35) * visK); }
      let tx = null, tz, v = 0;
      if (a.sale > 0) { a.sale -= dt / 1.25; if (a.sale > 0) pose(a, a.sale); else { enPie(a); if (a.control) a.coche = null; } continue; }
      if (a.sube !== undefined) {
        const cv = a.coche ? Math.abs(a.coche.fis ? a.coche.fis.estado().v : a.coche.v) : 99;
        a.sube += dt / 1.35;
        if (a.sube < 1 && cv < 1.8) { pose(a, a.sube); continue; }
        if (a.sube >= 1) { fuera(); sim.liberaPeaton?.(a); continue; }
        a.sube = undefined; enPie(a);
      }
      const E = a.E ||= creaEstadoAgente(a.look), serio = estrellas >= 2 || huida > 8, alCoche = p.mode === 'car' && Math.abs(p.v) < 2.5;
      const hayTiros = disparosCerca(a);
      if ((a.visto && estrellas) || (hayTiros && !escondido && d < 65)) { radio.x = p.x; radio.z = p.z; radio.h = p.h; radio.t = T; if (hayTiros && estrellas < 2 && d < 40) delito(2, { clave: 'disparo', visto: true, x: p.x, z: p.z }); }
      let caido = null; for (const o of agentes) if (o !== a && o.down && (o.suelo || 0) > 2) { const q = Math.hypot(o.x - a.x, o.z - a.z); if (q < 45 && (!caido || q < caido.d)) caido = { x: o.x, z: o.z, d: q, atendido: o.cuida && o.cuida !== a && !o.cuida.down, o }; }
      if (a.control && !estrellas && !caido) { [tx, tz, v] = enControl(a, dt); } else if (a.control) a.cuerpo?.alza?.('D', null);
      const hace = a.control && !estrellas && !caido ? 'control' : estrellas || caido || a.caso ? decideAgente(E, { estrellas: escondido ? 0 : estrellas, visto: a.visto && d < 95, d, armado: p.mode === 'foot' && !!p.armado, rapidez: p.mode === 'foot' ? p.v : 0, huyeEnCoche: p.mode === 'car' && Math.abs(p.v) > 5, disparos: hayTiros, caido, radio: radio.t > -1 ? { hace: T - radio.t } : null, caso: a.caso && (a.caso.delito && !a.caso.delito.resuelto || a.caso.t < 30 || a.caso.accidente) && !a.casoVisto, otros: agentes.filter(o => o !== a && !o.down && o.E?.hace === 'persigue' && Math.hypot(o.x - p.x, o.z - p.z) < d).length }, dt) : 'vuelve';
      if (E.hace !== hace) { if (E.hace === 'investiga' && a.dirige) { a.dirige = null; a.cuerpo?.alza?.('D', null); } E.hace = hace; E.desde = 0; }
      const punta = respiraAgente(E, a.v || 0, dt); a.ansia = Math.max(0, (a.ansia || 0) - dt); a.susto = E.miedo > .6 ? 1 : 0;
      let volviendoCoche = false, enPuerta = false;
      if (hace !== 'vuelve') a.vuelveT = 0;
      if (hace === 'control') { /* lo lleva enControl */ }
      else if (hace === 'persigue' || hace === 'corta') {
        // respuesta proporcional: con 1 estrella, sin armas ni huida, solo identificacion y multa pacifica sin placaje ni esposas
        const pacifico = estrellas === 1 && !serio && !p.armado && !hayTiros;
        const o = hace === 'corta' ? cortaAPie(a, { x: p.x, z: p.z, vx: p.ivx || 0, vz: p.ivz || 0 }, punta) : null;
        [tx, tz] = o && d > 2.5 ? [o.x, o.z] : alCoche ? sim.agarre.meta() : [p.x, p.z]; const q = Math.hypot(tx - a.x, tz - a.z);
        v = q > (alCoche ? .3 : pacifico ? 1.8 : .8) ? Math.min(pacifico ? Math.min(punta, 3.8) : punta, Math.sqrt(2 * 4.5 * Math.max(.05, q - .2))) : 0; a.miraA = Math.atan2(p.x - a.x, p.z - a.z); a.gesto = 0;
        if (alCoche) { // uno a tu puerta; el otro cubre por el otro lado, sin empujar el coche
          const primero = !agentes.some(o => o !== a && !o.down && o.E?.hace === hace && Math.hypot(o.x - tx, o.z - tz) < q - .2);
          if (!primero) { const s = Math.sin(p.h), k = Math.cos(p.h); tx = p.x - k * 2 + s * 1.2; tz = p.z + s * 2 + k * 1.2; const q2 = Math.hypot(tx - a.x, tz - a.z); v = q2 > .4 ? Math.min(punta, Math.sqrt(9 * q2)) : 0; }
          if (q < .9 && primero) {
            v = 0; a.h += angDiff(a.miraA, a.h) * Math.min(1, dt * 9); a.orden = (a.orden || 0) + dt; a.gesto = .5;
            if (!a.manda) { a.manda = true; sim.dice?.(a, pacifico ? '¡Policía! Apague el motor, es solo una sanción.' : '¡Policía! ¡Apague el motor y baje del vehículo!'); }
            if (pacifico && a.orden > 2.6) { a.orden = 0; a.manda = false; multa('pacifica'); continue; }
            if (!pacifico && a.orden > (serio ? .5 : 1.8)) sim.agarre.intenta(a, 'policia');
            if (a.sujeta) { a.orden = 0; a.manda = false; continue; }
          } else a.orden = 0;
        } else if (pacifico && p.mode === 'foot' && p.v < 2.2 && q < 2.4) {
          v = 0; a.h += angDiff(a.miraA, a.h) * Math.min(1, dt * 8); a.orden = (a.orden || 0) + dt; a.gesto = .45;
          if (!a.manda) { a.manda = true; sim.dice?.(a, '¡Policía! Un momento, identificación por favor.'); }
          if (a.orden > 2.5) { a.orden = 0; a.manda = false; multa('pacifica'); continue; }
        } else a.manda = false;
        if (!pacifico && p.mode === 'foot' && p.v > 2.0 && !(a.ansia > 0) && (serio || huida > 3) && sim.forcejeo?.lanza(a, 'policia')) { a.ansia = 5; continue; } // si huyes, placaje
        if (!pacifico && d < 3 && p.mode === 'foot' && (serio || p.v > 2.6)) sim.agarre.intenta(a, 'policia');
        if (a.sujeta) continue;
      }
      else if (hace === 'cubre') { const o = E.sitio ||= cubierto(a, p, [...coches.filter(c => c.mesh), ...sim.traffic, ...sim.loose]) || { x: a.x - Math.sin(a.miraA || 0) * 6, z: a.z - Math.cos(a.miraA || 0) * 6 }; tx = o.x; tz = o.z; v = Math.min(punta, Math.hypot(tx - a.x, tz - a.z) * 3); a.miraA = Math.atan2(p.x - a.x, p.z - a.z); if (v < .4) a.h += angDiff(a.miraA, a.h) * Math.min(1, dt * 6); if (E.desde > 5) E.sitio = null; }
      else if (hace === 'socorre') { const o = caido.o; o.cuida = a; tx = caido.x; tz = caido.z; v = caido.d > 1 ? Math.min(punta, caido.d * 2.5) : 0; a.gesto = v ? 0 : .5; if (!v) { if (!o.avisoComp) { o.avisoComp = true; sim.dice?.(a, '¡Aguanta, ya viene refuerzo!'); } a.h += angDiff(Math.atan2(tx - a.x, tz - a.z), a.h) * Math.min(1, dt * 6); if (!o.muerto && (o.cuidado = (o.cuidado || 0) + dt) > 2.2) { o.cuidado = 0; o.muneco?.ayudaLevantar?.(); } sim.servicios?.llama('ambulancia', o, o.x, o.z, true); } }
      else if (hace === 'rastrea') { // mira donde lo vio por ultima vez y va abriendo el circulo por las esquinas
        if (!E.sitio || Math.hypot(E.sitio.x - a.x, E.sitio.z - a.z) < 1.2 || E.desde > 9) { const n = E.esquina = (E.esquina || 0) + 1, r = n === 1 ? 0 : 4 + n * 2.5, k = radio.h + (n % 2 ? 1 : -1) * (.5 + a.look % 7 * .3) * (n > 1 ? 1 : 0); let x = radio.x + Math.sin(k) * r, z = radio.z + Math.cos(k) * r; if (M.inBuilding(x, z) >= 0) { x = radio.x; z = radio.z; } E.sitio = { x, z }; E.desde = 0; }
        tx = E.sitio.x; tz = E.sitio.z; v = Math.min(punta * .62, Math.hypot(tx - a.x, tz - a.z) * 2.5); a.miraA = a.h + Math.sin(T * 1.1 + a.look) * .9; }
      else if (hace === 'investiga') {
        const k = a.caso, ev = k.delito;
        const sigueActivo = sim.accidentes?.partes?.some(pt => Math.hypot((pt.x ?? pt.coches?.[0]?.x ?? 1e9) - k.x, (pt.z ?? pt.coches?.[0]?.z ?? 1e9) - k.z) < 42);
        if (ev && !ev.resuelto) {
          // respuesta proporcional ante infractores NPC: multa pacifica en faltas leves, detencion en delitos graves
          const ent = ev.ent, viva = ev.kind === 'ped' ? sim.peds?.includes(ent) && !ent.down : sim.traffic?.includes(ent) && !ent.dead;
          if (!viva) { ev.resuelto = true; k.delito = null; a.casoVisto = true; }
          else {
            const graveNpc = ev.tipo === 'pelea' || ev.tipo === 'hurto' || ev.tipo === 'atropello' || ev.tipo === 'robo' || ev.tipo === 'arma';
            a.dirige = null; a.cuerpo?.alza?.('D', null);
            const dx = ent.x - a.x, dz = ent.z - a.z, de = Math.hypot(dx, dz);
            k.x = ent.x; k.z = ent.z;
            tx = ent.x + (ev.kind === 'car' ? Math.cos(ent.h || 0) * 1.45 : 0);
            tz = ent.z + (ev.kind === 'car' ? -Math.sin(ent.h || 0) * 1.45 : 0);
            const q = Math.hypot(tx - a.x, tz - a.z);
            v = q > (ev.kind === 'car' ? 1.0 : graveNpc ? 1.1 : 1.7) ? Math.min(ev.kind === 'ped' ? (graveNpc ? Math.max(5.5, punta) : 3.2) : 4.2, Math.max(1.8, q * 3.0)) : 0;
            a.miraA = Math.atan2(dx, dz); a.gesto = q < 4 ? .8 : 0;
            if ((a.avisoDir = (a.avisoDir || 0) - dt) < 0 && Math.hypot(p.x - a.x, p.z - a.z) < 35) {
              a.avisoDir = 7;
              sim.dice?.(a, ev.kind === 'car' ? '¡Policía! ¡Papeles del vehículo!' : graveNpc ? '¡Alto! ¡Policía! ¡Quieto ahí!' : 'Disculpe, un momento, esto es sancionable.');
            }
            if (de < (ev.kind === 'car' ? 2.8 : graveNpc ? 1.75 : 2.2)) {
              sim.delitos?.detiene(ev.id, a);
              ev.resuelto = true;
              k.delito = null;
              a.casoVisto = true;
              sim.dice?.(a, !graveNpc || ev.kind === 'car' ? 'Le pongo una sanción. Siga su camino con cuidado.' : '¡Quieto! Queda detenido.');
            }
          }
        } else {
          const lado = (a.plaza ? 1 : -1) * 1.3;
          if (a.plaza === 1 && (sigueActivo || k.accidente)) {
            // el segundo agente dirige el trafico alineado con el eje de la calzada del accidente
            const via = M.nearRoad?.(k.x, k.z, 22, e => e.cls <= 8);
            const rdx = via ? via.dx : Math.sin(a.coche?.h || 0), rdz = via ? via.dz : Math.cos(a.coche?.h || 0);
            const rw = via ? Math.max(2.2, Math.min(4.2, via.e.hw * .75)) : 3.2;
            let px = k.x - rdz * rw + rdx * 5.2, pz = k.z + rdx * rw + rdz * 5.2;
            if (M.inBuilding(px, pz) >= 0) { px = k.x + rdz * rw + rdx * 5.2; pz = k.z - rdx * rw + rdz * 5.2; }
            if (M.inBuilding(px, pz) >= 0) { px = k.x + rdx * 4.5; pz = k.z + rdz * 4.5; }
            tx = px; tz = pz;
            const q = Math.hypot(tx - a.x, tz - a.z);
            v = q > .6 ? Math.min(3.4, q * 2.2) : 0;
            a.miraA = Math.atan2(-rdx, -rdz);
            if (!v) {
              const ciclo = ((T + (a.look % 7)) % 9) < 4.5;
              a.dirige = ciclo ? 'alto' : 'paso';
              a.h += angDiff(a.miraA, a.h) * Math.min(1, dt * 5);
              if (ciclo) {
                a.gesto = .85;
                a.cuerpo?.alza?.('D', { x: a.x + Math.sin(a.h) * .45 - Math.cos(a.h) * .18, y: W.groundY(a.x, a.z) + 1.78, z: a.z + Math.cos(a.h) * .45 + Math.sin(a.h) * .18 });
                if ((a.avisoDir = (a.avisoDir || 0) - dt) < 0 && Math.hypot(p.x - a.x, p.z - a.z) < 28) { a.avisoDir = 11; sim.dice?.(a, '¡Alto un momento, accidente delante!'); }
              } else {
                a.gesto = .45 + .35 * Math.sin(T * 5.2);
                a.cuerpo?.alza?.('D', null);
                if ((a.avisoDir = (a.avisoDir || 0) - dt) < 0 && Math.hypot(p.x - a.x, p.z - a.z) < 28) { a.avisoDir = 11; sim.dice?.(a, '¡Despacito, circulen por el carril libre!'); }
              }
            } else { a.dirige = null; a.cuerpo?.alza?.('D', null); a.gesto = 0; }
          } else {
            a.dirige = null;
            tx = k.x + lado; tz = k.z + .8; const q = Math.hypot(tx - a.x, tz - a.z); v = q > .5 ? Math.min(3, q * 2) : 0; a.miraA = Math.atan2(k.x - a.x, k.z - a.z); a.gesto = 0; if (!v) { a.h += angDiff(a.miraA, a.h) * Math.min(1, dt * 5); a.gesto = .4 + .3 * Math.sin(T * 1.7 + a.look); }
          }
          if (!sigueActivo && E.desde > 14 + a.look % 6) { a.dirige = null; a.cuerpo?.alza?.('D', null); a.casoVisto = true; }
        }
      }
      else if (hace === 'recupera') { v = 0; a.miraA = Math.atan2(p.x - a.x, p.z - a.z); }
      else if (a.coche) {
        const wp = puertaPatrulla(a.coche, a.plaza || 0, a), cv = Math.abs(a.coche.fis ? a.coche.fis.estado().v : a.coche.v);
        E.esquina = 0; a.vuelveT = (a.vuelveT || 0) + dt; tx = wp.tx; tz = wp.tz;
        const q = wp.qDoor, qWp = Math.hypot(tx - a.x, tz - a.z), maxV = a.coche.modo === 'persigue' ? punta : 2.3;
        volviendoCoche = true; enPuerta = wp.mismoLado;
        v = wp.mismoLado ? (q > .16 ? Math.min(maxV, q * 2.5) : 0) : Math.min(maxV, Math.max(1.2, qWp * 2.2));
        if (cv < 1.5 && ((wp.mismoLado && q < .68) || (a.vuelveT > 4.5 && q < 1.55) || (a.vuelveT > 8 && Math.hypot(a.coche.x - a.x, a.coche.z - a.z) < 3.4))) {
          a.plaza = wp.pl; a.vuelveT = 0; a.pose ||= creaPosado(); a.sube = 0; continue;
        }
      }
      else if (a.ronda) { const r = a.ronda; if (agentes.find(o => o.ronda === r) === a) { r.s += r.dir * 1.1 * dt; if (r.s > r.e.len || r.s < 0) { r.dir = -r.dir; r.s = Math.max(0, Math.min(r.e.len, r.s)); } } const q = M.at(r.e, r.s); tx = q.x + q.mx * r.e.hw * .5; tz = q.z + q.mz * r.e.hw * .5; v = Math.min(1.5, Math.hypot(tx - a.x, tz - a.z)); }
      if (a.coche && d > 120) { a.coche.bajados = Math.max(0, a.coche.bajados - 1); agentes.splice(i, 1); sim.liberaPeaton?.(a); continue; }
      { const de = a.v || 0; if (tx !== null) { const L = []; for (const c of coches) { if (!c.mesh || (volviendoCoche && c === a.coche)) continue; const cx = c.mesh.position.x, cz = c.mesh.position.z; if (Math.abs(cx - a.x) < 9 && Math.abs(cz - a.z) < 9) L.push({ x: cx, z: cz, h: c.mesh.rotation.y }); } if (p.mode === 'car') L.push({ x: p.x, z: p.z, h: p.h }); for (const c of sim.traffic) if (Math.abs(c.x - a.x) < 7 && Math.abs(c.z - a.z) < 7) L.push(c); a.rumbo = rodea(M, a, tx, tz, L, dt); } const err = tx !== null ? angDiff(a.rumbo, a.h) : 0, pide = tx === null ? 0 : v * Math.max(.25, Math.cos(err)); v = Math.max(0, de + Math.max(-8 * dt, Math.min(5.2 * dt, pide - de))); // arranca, gira y frena con su peso
        if (tx !== null && v > .004) { a.h += Math.max(-7 * dt, Math.min(7 * dt, err * Math.min(1, dt * 9))); const x0 = a.x, z0 = a.z; a.x += Math.sin(a.h) * v * dt; a.z += Math.cos(a.h) * v * dt; M.collide(a, .3); a.phase += v * dt * stride(v); a.v = a.av = v; if (v > 2 && Math.hypot(a.x - x0, a.z - z0) < v * dt * .3) { a.v *= .5; a.h += (a.look % 2 ? 1 : -1) * 2.5 * dt; } } else a.v = a.av = 0; }
      // si le das con el coche sale despedido de verdad (cuerpo de muneco), y eso escala de inmediato a tres estrellas y refuerzos
      if (p.mode === 'car' && Math.abs(p.v) > 4 && d < 2.6 && sim.toca_?.(a, p)) {
        const t2 = p.veh?.type, alto = t2 === 'bus' ? 1.05 : t2 === 'suv' || t2 === 'van' ? .78 : t2 === 'sport' ? .42 : .55;
        a.down = true; a.gone = 0; a.fueJugador = true; a.golpe = { x: Math.sin(p.h) * p.v, z: Math.cos(p.h) * p.v, alto, fuerte: true };
        radio.x = p.x; radio.z = p.z; radio.h = p.h; radio.t = T;
        delito(3, { clave: 'agente', visto: true, x: a.x, z: a.z });
        sim.atropellos = (sim.atropellos || 0) + 1; sim.mente?.pasa?.('atropello', a.x, a.z, true); continue;
      }
      // los agentes rodean los coches, no los atraviesan
      for (const c of coches) if (c.mesh && !(enPuerta && c === a.coche)) saca(a, { x: c.mesh.position.x, z: c.mesh.position.z, h: c.mesh.rotation.y });
      if (p.mode === 'car') saca(a, p);
      // presencia fisica de los agentes con el jugador a pie (no se atraviesan)
      if (!a.sujeta && p.mode === 'foot' && !p.down) {
        const dx = a.x - p.x, dz = a.z - p.z, dd = Math.hypot(dx, dz);
        if (dd < .66 && dd > .01) {
          const push = (.66 - dd) * .5, nx = dx / dd, nz = dz / dd;
          const ax = a.x + nx * push, az = a.z + nz * push;
          if (M.inBuilding(ax, az) < 0) { a.x = ax; a.z = az; }
          const px = p.x - nx * push, pz = p.z - nz * push;
          if (M.inBuilding(px, pz) < 0) { p.x = px; p.z = pz; }
        }
      }
    }
    // separacion fisica entre agentes: nunca se solapan uno encima de otro
    for (let i = 0; i < agentes.length; i++) {
      const a = agentes[i]; if (a.down || a.sale > 0 || a.sube !== undefined) continue;
      for (let j = i + 1; j < agentes.length; j++) {
        const b = agentes[j]; if (b.down || b.sale > 0 || b.sube !== undefined) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        if (Math.abs(dx) > .78 || Math.abs(dz) > .78) continue;
        const dd = Math.hypot(dx, dz) || .01;
        if (dd < .74) {
          const e = (.74 - dd) * .5 / dd;
          const ax = a.x - dx * e, az = a.z - dz * e, bx = b.x + dx * e, bz = b.z + dz * e;
          if (M.inBuilding(ax, az) < 0) { a.x = ax; a.z = az; }
          if (M.inBuilding(bx, bz) < 0) { b.x = bx; b.z = bz; }
        }
      }
    }
  }

  // un control: la patrulla llega, aparcan a un lado, bajan los dos; uno va poniendo los conos y el otro da el alto
  const CERCA_C = 175, cono = (x, z) => { const m = new THREE.Mesh(CONO, NARANJA); m.position.set(x, W.groundY(x, z) + .3, z); scene.add(m); return m; };
  const arcen = e => Math.max(e.hw * .55, e.hw - .9); // pegado al bordillo, para dejar sitio a los conos
  function montaControl(k) {
    const c = k.coche, q = k.q, lado = Math.atan2(q.dx, q.dz), o = arcen(q.e), cerca = Math.hypot(k.x - p.x, k.z - p.z) < CERCA_C; k.montado = true; c.v = 0; c.ruta = null;
    if (!cerca) { c.x = q.x - q.dz * o; c.z = q.z + q.dx * o; c.h = lado + .3; }
    // todo se coloca respecto a donde ha quedado de verdad el coche: conos por el lado de la calzada, el del alto detras y el otro delante
    const l = (c.x - q.x) * -q.dz + (c.z - q.z) * q.dx >= 0 ? -1 : 1, en = (a, b) => [c.x + q.dx * a - q.dz * l * b, c.z + q.dz * a + q.dx * l * b];
    k.sitios = []; for (let i = 0; i < 5; i++) k.sitios.push(en(i * 2.5 - 6, 1.95 - Math.max(0, 1 - i) * .7)); k.puesto = en(-7.6, .9); k.puesto2 = en(5.2, .6);
    if (!cerca) { for (const s of k.sitios) k.conos.push(cono(...s)); k.porPoner = []; } else k.porPoner = [...k.sitios]; // lejos de la vista ya lo encuentras hecho
    for (const plaza of [0, 1]) { let a; if (cerca && c.mesh) a = bajaAgente(c, plaza); else { nuevoAgente(...(plaza ? k.puesto2 : k.puesto), lado + Math.PI, null, null); a = agentes[agentes.length - 1]; } a.control = k; a.papel = plaza ? 'conos' : 'alto'; a.plaza = plaza; }
  }
  function quitaControl(k) {
    const c = k.coche, i = controles.indexOf(k); if (i >= 0) controles.splice(i, 1); for (const m of k.conos) scene.remove(m); c.control = null; c.modo = 'patrulla'; c.ruta = null;
    for (let j = agentes.length - 1; j >= 0; j--) { const a = agentes[j]; if (a.control !== k) continue; a.control = null; if (c.mesh && Math.hypot(a.x - p.x, a.z - p.z) < CERCA_C && Math.hypot(a.x - c.x, a.z - c.z) < 70) { a.coche = c; c.bajados++; } else { agentes.splice(j, 1); sim.liberaPeaton?.(a); } } // vuelven a su coche por su pie
  }
  // lo que hace cada uno en el control: [x, z, velocidad]
  function enControl(a, dt) {
    const k = a.control, va = (x, z, v) => { const d = Math.hypot(x - a.x, z - a.z); return [x, z, d > .3 ? Math.min(v, d * 2.2) : 0]; }; a.gesto = 0;
    if (a.papel === 'conos') {
      const poner = k.porPoner[0], quitar = k.recoge && k.conos[k.conos.length - 1], s = poner || quitar && [quitar.position.x, quitar.position.z];
      if (s) { const r = va(s[0] - .35, s[1], 1.9); if (!r[2]) { a.h += angDiff(Math.atan2(s[0] - a.x, s[1] - a.z), a.h) * Math.min(1, dt * 8); a.cuerpo?.alza?.('D', { x: s[0], y: W.groundY(s[0], s[1]) + .62, z: s[1] }); if ((a.obra = (a.obra || 0) + dt) > .9) { a.obra = 0; a.cuerpo?.alza?.('D', null); if (poner) { k.porPoner.shift(); k.conos.push(cono(...s)); } else scene.remove(k.conos.pop()); } } return r; }
      a.miraA = Math.atan2(k.puesto[0] - a.x, k.puesto[1] - a.z); return va(...k.puesto2, 1.5);
    }
    if (k.pide && p.mode === 'car') { // has parado: va a tu ventanilla, saluda y pide los papeles
      const s = Math.sin(p.h), q = Math.cos(p.h), r = va(p.x + q * 1.6 + s * .1, p.z - s * 1.6 + q * .1, 2.1); a.miraA = Math.atan2(p.x - a.x, p.z - a.z); a.cuerpo?.alza?.('D', null);
      if (Math.hypot(r[0] - a.x, r[1] - a.z) < .8) { a.h += angDiff(a.miraA, a.h) * Math.min(1, dt * 7); a.gesto = .45; if ((a.obra = (a.obra || 0) + dt) > 1.1) { a.obra = 0; k.pide = false; k.hecho = true; control(); } return [r[0], r[1], 0]; } return r;
    }
    const viene = [p.mode === 'car' && !k.hecho ? p : null, ...sim.traffic].find(c => c && !(c.visado === k) && Math.hypot(c.x - k.x, c.z - k.z) < 34 && Math.cos(Math.atan2(k.x - c.x, k.z - c.z) - c.h) > .6), r = va(...k.puesto, 1.6);
    if (viene && !k.porPoner.length) { a.miraA = Math.atan2(viene.x - a.x, viene.z - a.z); a.h += angDiff(a.miraA, a.h) * Math.min(1, dt * 6); if (viene === p || (k.turnoT = (k.turnoT || 0) - dt) < 0 || k.parado_ === viene) { // brazo arriba, palma al frente
        a.cuerpo?.alza?.('D', { x: a.x + Math.sin(a.h) * .42 - Math.cos(a.h) * .2, y: W.groundY(a.x, a.z) + 1.78, z: a.z + Math.cos(a.h) * .42 + Math.sin(a.h) * .2 }); a.gesto = .8; if (viene === p) { if (!k.alto) { k.alto = true; sim.dice?.(a, '¡Alto! Pare aquí, por favor.'); } }
        else if (k.parado_ !== viene) { k.parado_ = viene; viene.averiado = Math.max(viene.averiado || 0, 5 + rnd() * 4); k.sigueT = 7; } else if ((k.sigueT -= dt) < 0) { viene.visado = k; k.parado_ = null; k.turnoT = 8 + rnd() * 14; sim.dice?.(a, 'Puede seguir. Buen viaje.'); } return [a.x, a.z, 0]; } }
    a.cuerpo?.alza?.('D', null); return r;
  }
  // los controles salen del reloj real: a la misma hora, todos los jugadores encuentran los mismos
  const TURNO = 270000, mezcla = n => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };
  // donde: de noche junto a discotecas; de dia y noche en salidas de autovia y avenidas principales de Salou/Cambrils
  let juntoDisco = null, avenidas = null;
  const calles = () => { if (juntoDisco?.length) return juntoDisco; juntoDisco = []; for (const d of sim.fiesta || []) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = M.nearRoad(d.x + Math.sin(a) * 130, d.z + Math.cos(a) * 130, 45, e => e.cls >= 2 && e.cls <= 6 && e.len > 30); if (!r) continue; const q = { x: r.x, z: r.z, dx: r.dx, dz: r.dz, e: r.e }, l = Math.hypot(q.x - d.x, q.z - d.z); if (l < 60 || l > 200 || r.s < 9 || r.e.len - r.s < 9 || juntoDisco.some(o => o.q.e === q.e || Math.hypot(o.x - q.x, o.z - q.z) < 70)) continue; juntoDisco.push({ nombre: d.n, q, x: q.x, z: q.z, disco: true }); } return juntoDisco; };
  const controlesDia = () => {
    if (avenidas) return avenidas;
    avenidas = [];
    // puntos realistas de control diurno: entradas a Salou, Plaça Europa, Vilafortuny y Cambrils
    const puntos = [
      ['Plaça Europa', 41.0778, 1.1476], ['Av. Carles Buïgas', 41.0748, 1.1495],
      ['Acceso Karting', 41.0846, 1.1325], ['Vilafortuny', 41.0706, 1.0952],
      ['Cambrils entrada', 41.0695, 1.0630], ['La Pineda', 41.0782, 1.1812],
    ];
    for (const [nombre, lat, lon] of puntos) {
      const [gx, gz] = geo(lat, lon), r = M.nearRoad(gx, gz, 90, e => e.cls >= 2 && e.cls <= 5 && e.len > 35);
      if (!r || r.s < 10 || r.e.len - r.s < 10) continue;
      avenidas.push({ nombre, q: { x: r.x, z: r.z, dx: r.dx, dz: r.dz, e: r.e }, x: r.x, z: r.z });
    }
    return avenidas;
  };
  function sitiosDelTurno(turno, noche = true) {
    const L = [], C = noche ? calles() : controlesDia();
    if (C.length) L.push(C[mezcla(turno) % C.length]);
    if (salidas.length && (noche || mezcla(turno * 5 + 1) % 2 === 0)) { const o = salidas[mezcla(turno * 7 + 3) % salidas.length]; L.push({ nombre: 'una salida de autovía', q: o, x: o.x, z: o.z }); }
    return L;
  }
  const controlAvisado = (k, t = ahoraMs()) => !!(k.vistoJugador || (k.reportado && t >= (k.avisoEn || 0)));
  function nuevoControl(noche) {
    const turno = Math.floor(ahoraMs() / TURNO); let puesto = false;
    for (const sitio of sitiosDelTurno(turno, noche)) {
      if (controles.some(k => Math.hypot(k.x - sitio.x, k.z - sitio.z) < 250) || coches.some(o => o.de && o.modo === 'control' && o.espejo.ctl && Math.hypot(o.espejo.ctl[0] - sitio.x, o.espejo.ctl[1] - sitio.z) < 250) || Math.hypot(sitio.x - p.x, sitio.z - p.z) < 90) continue;
      let c = null, bd = 1e9; const pueblo = municipio(sitio.x, sitio.z);
      for (const o of coches) { const d = Math.hypot(o.x - sitio.x, o.z - sitio.z); if (o.modo === 'patrulla' && (o.zona.mossos || o.zona.pueblo === pueblo) && d < bd) { c = o; bd = d; } }
      if (!c) continue;
      // estilo Waze: ~70% los reportan otros conductores al poco de montarse; ~30% quedan sin marcar hasta que los ves
      const sem = mezcla(turno * 11 + Math.round(sitio.x) * 3 + Math.round(sitio.z));
      const reportado = (sem % 10) < 7;
      const avisoEn = reportado ? ahoraMs() + (8 + (sem % 34)) * 1000 : Infinity;
      const votos = reportado ? 2 + (sem % 13) : 0;
      const k = { ...sitio, turno, coche: c, vida: ((turno + 1) * TURNO - ahoraMs()) / 1000, montado: false, parado: 0, dentro: false, hecho: false, conos: [], reportado, avisoEn, votos, vistoJugador: false, avisado: false };
      controles.push(k); c.control = k; c.modo = 'control'; c.ruta = null; puesto = true;
    }
    return puesto;
  }
  function pasaControles(dt) {
    const tAhora = ahoraMs();
    for (const k of [...controles]) {
      const dx = k.x - p.x, dz = k.z - p.z, d = Math.hypot(dx, dz);
      if ((k.vida -= dt) < 0 && !k.pide) { if (!k.montado || d > CERCA_C || !k.conos.length || k.vida < -45 || !agentes.some(a => a.control === k && a.papel === 'conos' && !a.down)) { quitaControl(k); continue; } k.recoge = true; } // se acaba el turno: recogen los conos y se van
      const marcado = controlAvisado(k, tAhora);
      // si te topas con un control no marcado en Waze, lo avisas automaticamente para el mapa
      if (k.montado && !marcado && d < 58) {
        k.vistoJugador = true; k.reportado = true; k.avisoEn = tAhora; k.votos = Math.max(1, k.votos || 0); k.avisado = true;
        if (onControlAviso) onControlAviso('marcado', k, d);
        else toast?.('👮 Control policial sin avisar: marcado en el mapa');
      } else if (marcado && !k.avisado && p.mode === 'car' && d < 290 && d > 45) {
        const delante = dx * Math.sin(p.h) + dz * Math.cos(p.h) > 0;
        if (delante) {
          k.avisado = true;
          if (onControlAviso) onControlAviso('aviso', k, d);
          else toast?.(`👮 Control policial avisado a ${Math.round(d / 50) * 50} m (${k.votos} conductores)`);
        }
      }
      if (!k.montado) continue;
      const alguien = agentes.some(a => a.control === k && a.papel === 'alto' && !a.down);
      if (p.mode === 'car' && d < 15 && !k.hecho && alguien && !k.porPoner?.length) { k.dentro = true; k.pide = Math.abs(p.v) < 1 || k.pide && Math.abs(p.v) < 2.5; }
      else if (k.dentro && d > 24) { if (!k.hecho) { const a = agentes.find(a => a.control === k && !a.down); if (a) sim.dice?.(a, '¡Eh! ¡Alto! ¡Se ha saltado el control!'); delito(1, { clave: 'control', visto: true }); } k.dentro = k.hecho = k.pide = k.alto = false; }
    }
  }

  // ¿algun policia lo esta viendo ahora mismo?
  const agenteVe = (x, z) => coches.some(c => Math.hypot(c.x - x, c.z - z) < 42 && veo(c.x, c.z, x, z)) || agentes.some(a => !a.down && Math.hypot(a.x - x, a.z - z) < 30 && veo(a.x, a.z, x, z));
  const mirones = (x, z, r) => sim.peds.filter(c => !c.down && !(c.susto > 0) && Math.hypot(c.x - x, c.z - z) < r && veo(c.x, c.z, x, z, r));
  const testigos = (x, z, r) => mirones(x, z, r).length + sim.traffic.filter(c => Math.hypot(c.x - x, c.z - z) < r * .6).length;
  const descripcion = () => ({ look: p.look, veh: p.mode === 'car' && p.veh ? p.veh.type + p.veh.color : null });
  function avisa(dato) { // empieza o actualiza la busqueda en un sitio
    ultima = { x: dato.x, z: dato.z, h: dato.h }; sinVer = 0; vistos = false; avisado = false; reparto = 0; relevo = municipio(dato.x, dato.z);
  }

  return {
    coches, controles, salidas, agentes, pendientes, sitiosDelTurno, quitaControl,
    controlesAvisados: (t = ahoraMs()) => controles.filter(k => controlAvisado(k, t)),
    // el control que ha montado el equipo de otro jugador: tambien hay que parar en el
    controlesAjenos(L, vistos_, dt) {
      for (const s of L) {
        let k = vistos_.get(s.id); if (!k) vistos_.set(s.id, k = { dentro: false, hecho: false, t: 0 });
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (p.mode === 'car' && d < 15) { if (!k.dentro) { k.dentro = true; const a = agentes.find(a => a.de && Math.hypot(a.x - s.x, a.z - s.z) < 25); if (a) sim.dice?.(a, '¡Alto! Pare aquí, por favor.'); } if (!k.hecho && Math.abs(p.v) < 1 && (k.t += dt) > 2.5) { k.hecho = true; control(); } }
        else if (k.dentro && d > 24) { if (!k.hecho) delito(1, { clave: 'control', visto: true }); k.dentro = k.hecho = false; k.t = 0; }
      }
    },
    // alguien ha hecho algo: lo sabe la policia si lo ve un agente; si no, solo si un testigo llama
    delito(n, { visto, ruido, x = p.x, z = p.z, clave } = {}) {
      const dato = { x, z, h: p.h, n, clave, ...descripcion() };
      if (visto || agenteVe(x, z)) return { ya: true, dato };
      const hay = testigos(x, z, ruido ? 45 : 20);
      // la mayoria mira a otro lado: por algo leve casi nunca llaman, y nunca dos veces seguidas
      if (!hay || pendientes.length || n < 2 && (sim.reloj || 0) < silencio || rnd() > (n < 2 ? .15 : .55)) return { ya: false, dato: null };
      silencio = (sim.reloj || 0) + 120;
      const en = 18 + rnd() * 25, quien = mirones(x, z, ruido ? 45 : 20).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      if (quien) { quien.llama = Math.min(en, 14); quien.h = Math.atan2(x - quien.x, z - quien.z); } // se le ve marcar: da tiempo a irse
      pendientes.push({ ...dato, en }); return { ya: false, dato, llama: true, quien };
    },
    avisa,
    calma() { huida = 0; sim.agarre.suelta(); for (const c of coches) { if (c.de) continue; c.modo = c.control ? 'control' : c.modo === 'base' || c.modo === 'atiende' ? c.modo : 'patrulla'; if (c.modo !== 'atiende') c.ruta = null; c.cruzado = false; } for (let i = agentes.length - 1; i >= 0; i--) if (!agentes[i].de && agentes[i].coche && !agentes[i].cuerpo && !agentes[i].muneco) { agentes[i].coche.bajados = Math.max(0, agentes[i].coche.bajados - 1); agentes.splice(i, 1); } radio.t = -1e9; ultima = null; preso = 0; pendientes.length = 0; },
    dibuja(C) { for (const a of agentes) if (a.muneco) C.muneco(a.muneco, a.look); else if (a.cuerpo || a.sale > 0 || a.sube !== undefined) C.muneco(a.cuerpo || a.pose, a.look); else if (a.andante && sim.conPaso?.has(a)) C.muneco(a.andante, a.look); else if (a.down) sim.caidoLejos(C, a, W.groundY(a.x, a.z), a.look); },
    paso(dt, t, { estrellas, dentro, noche }) {
      T = t;
      const escondido = dentro || p.mode === 'boat' || p.mode === 'plane';
      let cerca = 1e9, visto = false;
      for (let i = pendientes.length - 1; i >= 0; i--) if ((pendientes[i].en -= dt) < 0) { const [d] = pendientes.splice(i, 1); delito(d.n, { avisado: d }); }
      if (estrellas && !ultima) avisa({ x: p.x, z: p.z, h: p.h });
      for (const c of coches) {
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        const visK = 1 - .32 * (CLIMA.lluvia || 0);
        if (!c.de) {
        if ((c.ver -= dt) < 0) { c.ver = .3 + rnd() * .2;
          const frente = ((p.x - c.x) * Math.sin(c.h) + (p.z - c.z) * Math.cos(c.h)) / (d || 1);
          c.visto = !escondido && d < (estrellas ? 120 : 60) * visK && (estrellas || d < 12 || frente > .25) && veo(c.x, c.z, p.x, p.z); }
        // buscado: te reconocen por la ropa o el vehiculo que dieron, o si te tienen encima
        if (estrellas && c.visto && (d < 15 || !ultima || ficha.coincide(ultima.desc) || vistos)) {
          if (c.control) quitaControl(c.control);
          if (c.modo !== 'corta' && c.modo !== 'bloqueo') c.modo = 'persigue';
          if (c.cruzado && d > 25) c.cruzado = false;
          if (c.cruzado === false && c.modo === 'bloqueo') c.modo = 'persigue';
          ultima = { x: p.x, z: p.z, h: p.h, vx: p.vx || 0, vz: p.vz || 0, desc: descripcion() };
          visto = vistos = true;
        }
        else if (c.modo === 'persigue' && !c.bajados) { c.modo = 'busca'; c.ruta = null; }
        // lo que ve al pasar tambien lo atiende: un delito NPC, un accidente, un choque, un atropello, una pelea, alguien en el suelo
        if (!estrellas && c.modo === 'patrulla' && !c.control && !c.bajados && (c.ojo = (c.ojo ?? rnd()) - dt) < 0) {
          c.ojo = .5;
          const del = (sim.delitos?.activos || []).find(ev => !ev.resuelto && Math.hypot(ev.x - c.x, ev.z - c.z) < 75 && veo(c.x, c.z, ev.x, ev.z, 75));
          if (del) atiende(del.x, del.z, c, del);
          else {
            const acc = (sim.accidentes?.partes || []).find(pt => { const ax = pt.x ?? pt.coches?.[0]?.x, az = pt.z ?? pt.coches?.[0]?.z; return ax !== undefined && Math.hypot(ax - c.x, az - c.z) < 75 && veo(c.x, c.z, ax, az, 75); });
            if (acc) atiende(acc.x ?? acc.coches[0].x, acc.z ?? acc.coches[0].z, c);
            else { const s = (sim.mente?.sucesos || []).find(s => ['choque', 'atropello', 'golpe', 'disparo', 'derribado'].includes(s.tipo) && Math.hypot(s.x - c.x, s.z - c.z) < 65 && veo(c.x, c.z, s.x, s.z, 65)); if (s) atiende(s.x, s.z, c); }
          }
        }
        conduce(c, dt, d, estrellas);
        // los agentes bajan cuando vas a pie o estas parado
        if (c.modo === 'persigue' && c.visto && d < 22 && !c.bajados && (p.mode === 'foot' || Math.abs(p.v) < 1.5) && c.v < 4 && d < VER) { c.bajados = 2; for (const k of [0, 1]) bajaAgente(c, k); }
        if (c.modo !== 'patrulla' || d < 20) cerca = Math.min(cerca, d);
        }
        if (!c.de && !estrellas && c.visto) {
          if (ficha.reconoce(d)) { delito(1, { visto: true }); }
          else if (p.mode === 'car' && d < 50 && velo <= 0) { const r = M.nearRoad(p.x, p.z, 10, e => e.cls < 9), lim = r ? sim.red.limite(r.e) : 14, v = Math.abs(p.v); if (v > lim + 4) { velo = 40; delito(1, { visto: true, clave: v > lim + 9 ? 'velocidad2' : 'velocidad' }); } }
        }
        if (d < VER && !c.mesh) { c.mesh = sim.mesh(geoVeh('suv', c.zona.mossos ? '#dfe4ee' : '#f4f6f8', 1), null, 1); c.parpadea = patrulla(c.mesh, c.zona.pueblo, 1, c.zona.mossos); }
        else if (d > VER + 40 && c.mesh) { scene.remove(c.mesh); c.mesh = null; }
        if (c.fis && (!c.mesh || d > (sim.fis?.CERCA ?? 45) + 15)) { sim.fis.quitaCoche(c.fis); c.fis = null; }
        if (!c.mesh) continue;
        for (const o of coches) if (o !== c && !c.control?.montado) {
          const s2 = solape(o, c);
          if (s2) { const [ex, ez, hondo] = s2, k = o.control?.montado ? 1 : .5; c.x += ex * hondo * k; c.z += ez * hondo * k; if (!o.control?.montado) { o.x -= ex * hondo * .5; o.z -= ez * hondo * .5; } c.v *= .7; }
        }
        if (!c.fis && !c.control?.montado) for (const t of sim.traffic) {
          if (Math.abs(t.x - c.x) > 5.5 || Math.abs(t.z - c.z) > 5.5) continue;
          const s2 = solape(t, c);
          if (s2) { const [ex, ez, hondo] = s2; c.x += ex * hondo * .65; c.z += ez * hondo * .65; c.v *= .65; if (!t.fis) { t.x -= ex * hondo * .35; t.z -= ez * hondo * .35; t.v *= .65; } }
        }
        if (!escondido && p.mode === 'foot' && d < 3.6) {
          const ox = p.x, oz = p.z; saca(p, c);
          if (p.x !== ox || p.z !== oz) { c.v *= .6; }
        }
        else if (p.mode === 'car' && p.veh && d < 6.5 && !c.fis) {
          // los dos coches son cajas alargadas, no circulos: se separan por donde de verdad se tocan
          const s2 = solape(c, p); if (s2) { const [ex, ez, hondo] = s2;
            if (p.veh.fis) { c.x -= ex * hondo; c.z -= ez * hondo; const m = p.veh.fis.masa || 1300, f = m * Math.min(2, hondo * 2 + Math.abs(c.v) * .08); p.veh.fis.cuerpo.applyImpulse({ x: ex * f, y: 0, z: ez * f }, true); }
            else { p.x += ex * hondo * .6; p.z += ez * hondo * .6; c.x -= ex * hondo * .4; c.z -= ez * hondo * .4; if (Math.abs(c.v - p.v) > 5) p.v *= .75; }
            c.v *= .5; }
        }
        if (cuerpoPatrulla(c, d)) c.parpadea(T, ['persigue', 'aviso', 'busca', 'corta', 'bloqueo', 'atiende'].includes(c.modo) || !!c.control?.montado);
        if (c.fis) continue;
        c.y = W.groundY(c.x, c.z, c.h); c.mesh.position.set(c.x, c.y + .05, c.z); c.mesh.rotation.set(0, c.h, 0);
        c.parpadea(T, ['persigue', 'aviso', 'busca', 'corta', 'bloqueo', 'atiende'].includes(c.modo) || !!c.control?.montado);
      }
      pasoAgentes(dt, estrellas, noche, escondido);
      // semaforo en rojo delante de un agente
      rojo -= dt;
      if (!estrellas && p.mode === 'car' && p.v > 4 && rojo <= 0) for (const [n, cr] of sim.red.semaforo) {
        if (Math.abs(cr.x - p.x) > 30 || Math.abs(cr.z - p.z) > 30) continue;
        const e = sim.red.rodados(n).find(e => { if (!cr.fase.has(e.i + ':' + n)) return false; const r = M.nearRoad(p.x, p.z, e.hw + 1, q => q === e); if (!r) return false; const falta = e.b === n ? e.len - r.s : r.s; return falta < 6 && (r.dx * Math.sin(p.h) + r.dz * Math.cos(p.h)) * (e.b === n ? 1 : -1) > .7; });
        if (e && sim.red.color(e, n, ahoraS()) === 2) { rojo = 8; if (agenteVe(p.x, p.z)) delito(1, { visto: true, clave: 'semaforo' }); break; }
      }
      if (estrellas && ultima && (reparto -= dt) < 0) {
        reparto = 3;
        const pueblo = municipio(ultima.x, ultima.z);
        // relevo al cambiar de municipio: la Policia Local no sale del suyo
        if (relevo && pueblo !== relevo) relevo = pueblo;
        for (const c of coches) if (!c.de && !c.zona.mossos && c.zona.pueblo !== pueblo && ['aviso', 'persigue', 'busca', 'corta', 'bloqueo'].includes(c.modo)) { c.modo = 'patrulla'; c.ruta = null; c.cruzado = false; }
        const van = coches.filter(c => !c.de && ['aviso', 'persigue', 'busca', 'corta', 'bloqueo'].includes(c.modo)).length;
        // la que antes llega por carretera (contando un rodeo): local de ese pueblo, y los Mossos desde dos estrellas
        const faltan = Math.max(0, RESPONDEN[estrellas] - van), nuevos = faltan ? masCerca(coches.filter(c => (LIBRE(c) || c.modo === 'atiende') && !c.bajados && (c.zona.pueblo === pueblo || (c.zona.mossos && estrellas >= 2))), ultima.x, ultima.z, faltan) : []; for (const c of nuevos) c.caso = null;
        for (const c of nuevos) { c.modo = 'aviso'; c.ruta = null; c.t = 0; c.espera = 0; c.cruzado = false; }
        // con persecucion en marcha: flanqueo coordinado (corta + bloqueo en 3 estrellas en lados distintos)
        if (vistos && (p.mode === 'car' && Math.abs(p.v) > 6 || estrellas >= 3) && estrellas >= 2) {
          const enCorta = coches.filter(c => !c.de && (c.modo === 'corta' || c.modo === 'bloqueo'));
          const cand = coches.filter(c => !c.de && c.modo === 'aviso').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
          if (!enCorta.length && cand[0]) { cand[0].modo = estrellas >= 3 ? 'bloqueo' : 'corta'; cand[0].flanco = 0; cand[0].t = 0; }
          else if (estrellas >= 3 && enCorta.length < 3 && cand[0]) { cand[0].modo = enCorta.length < 2 ? 'bloqueo' : 'corta'; cand[0].flanco = enCorta[0].flanco === 1 ? -1 : 1; cand[0].t = 0; }
        }
      }
      if (!noche) for (const k of controles) if (k.disco) k.vida = Math.min(k.vida, 0);
      if (!estrellas && controles.length < 2 && !sim.ocupado?.(p.x, p.z, 400) && (proximo -= dt) < 0) { nuevoControl(noche); proximo = 10; }
      pasaControles(dt);
      velo -= dt;
      // detencion o multa pacifica: un agente junto a ti (1 estrella sin huir ni armas -> solo multa en el sitio)
      if (estrellas) {
        huida = vistos && p.mode === 'car' && Math.abs(p.v) > 6 ? huida + dt : huida;
        const junto = !dentro && !sim.agarre.activo && p.mode !== 'plane' && Math.abs(p.v) < 2.5 && agentes.some(a => !a.de && !a.down && !a.muneco && Math.hypot(a.x - p.x, a.z - p.z) < (p.mode === 'car' ? 3 : 1.7));
        preso = junto ? preso + dt : Math.max(0, preso - dt * 2);
        if (preso > (p.mode === 'car' ? 2.4 : 2.8)) { preso = 0; multa(estrellas === 1 && !p.armado && huida < 6 ? 'pacifica' : null); }
      }
      else huida = 0;
      let escapado = false;
      if (estrellas) {
        if (visto) { sinVer = 0; avisado = false; }
        else { sinVer += dt; if (vistos && sinVer > 3 && !avisado) { avisado = true; } // si aun no le han visto y hay patrullas de camino, se espera a que lleguen (con un tope)
          escapado = sinVer > (vistos ? 25 + estrellas * 8 : coches.some(c => c.modo === 'aviso') ? 240 : 60); }
      }
      return { cerca, escapado, preso };
    },
  };
}

// memoria: la cara (y el vehiculo) del que se escapo, durante diez minutos
export function creaFicha(E, p, guarda) {
  const veh = () => p.mode === 'car' && p.veh ? p.veh.type + p.veh.color : null;
  return {
    apunta() { E.fichado = { hasta: ahoraMs() + MEMORIA, look: p.look, veh: veh() }; guarda(); },
    borra() { if (E.fichado) { delete E.fichado; guarda(); } },
    conocido() { return !!E.fichado && ahoraMs() < E.fichado.hasta; },
    coincide(d) { return !d || d.look === p.look || !!d.veh && d.veh === veh(); },
    reconoce(d) { const f = E.fichado; if (!f || ahoraMs() > f.hasta) return false; return f.veh && f.veh === veh() ? d < 35 : d < (f.look === p.look ? 18 : 7); },
  };
}
