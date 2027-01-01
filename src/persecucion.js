import { interceptar, sector, embestida } from './tacticas.js';
import { azar } from './core/semilla.js';
import { ahoraMs } from './core/reloj.js';
// La policia como en la calle. Cada pueblo tiene su Policia Local y los Mossos d'Esquadra cubren todo el mapa. Las
// patrullas existen siempre y se mueven aunque no las veas. Solo saben lo que alguien ve: un agente al momento, un
// testigo cuando llama al 112. Persiguen, se relevan al cambiar de municipio, cortan el paso, bajan del coche para
// detener y montan controles de noche. juego.js pone las multas.
import * as THREE from 'three';
import { UNIFORME } from './people.js';
import { stride } from './people.js';
import { angDiff } from './angulo.js';

const geo = (lat, lon) => [(lon - 1.14) * 83916.68, -(lat - 41.0765) * 111132];
export const municipio = (x, z) => { const lon = x / 83916.68 + 1.14, lat = 41.0765 - z / 111132; return lon < 1.117 ? 'Cambrils' : lat > 41.095 || lon > 1.170 ? 'Vila-seca' : 'Salou'; };
const ZONAS = [ // nombre, pueblo, lat, lon, radio, coches
  ['Salou centro', 'Salou', 41.0765, 1.1320, 650, 2], ['Llevant y Jaume I', 'Salou', 41.0740, 1.1450, 700, 2], ['Capellans', 'Salou', 41.0728, 1.1215, 600, 1],
  ['Cap Salou', 'Salou', 41.0635, 1.1650, 800, 1], ['La Pineda', 'Vila-seca', 41.0780, 1.1815, 650, 2], ['Vilafortuny', 'Cambrils', 41.0702, 1.0945, 800, 1],
  ['Cambrils puerto', 'Cambrils', 41.0668, 1.0610, 650, 2], ['Cambrils centro', 'Cambrils', 41.0730, 1.0565, 600, 1],
  // los Mossos: por las vias principales de toda la comarca
  ['Mossos Salou', null, 41.0850, 1.1350, 1800, 2], ['Mossos litoral', null, 41.0750, 1.0900, 3500, 1], ['Mossos autovía', null, 41.1000, 1.1500, 3500, 1],
];
const FIJOS = [['el Karting Salou', ...geo(41.09201, 1.1296)], ['la plaza de Europa', ...geo(41.0770, 1.1440)]];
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

export function creaPersecucion({ scene, M, W, sim, p, gps, patrulla, geoVeh, toast, ficha, delito, multa, control }) {
  const zonas = ZONAS.map(([n, pueblo, lat, lon, r, coches]) => { const [x, z] = geo(lat, lon); return { n, pueblo, mossos: !pueblo, x, z, r, coches }; });
  const coches = [], agentes = sim.agentes = [], pendientes = [], controles = []; let huida = 0; // huida: segundos escapando en coche
  let silencio = 0; // tras una llamada por algo leve, durante un rato nadie mas llama
  let ultima = null, vistos = false, sinVer = 0, avisado = false, reparto = 0, proximo = 10 + rnd() * 120, velo = 0, rojo = 0, relevo = null, preso = 0, T = 0;
  const salidas = [];
  for (const [n, L] of M.nodes) { if (!L.some(e => e.cls <= 1)) continue; const e = L.find(e => e.cls >= 2 && e.cls <= 5 && e.len > 45); if (!e) continue; const a = M.at(e, e.a === n ? 30 : e.len - 30); if (!salidas.some(s => Math.hypot(s.x - a.x, s.z - a.z) < 200)) salidas.push({ x: a.x, z: a.z, dx: a.dx, dz: a.dz, e }); }

  const veo = (ax, az, bx, bz, max = 130) => { const d = Math.hypot(bx - ax, bz - az); if (d > max) return false; for (let s = 3; s < d - 2; s += 3) if (M.inBuilding(ax + (bx - ax) * s / d, az + (bz - az) * s / d) >= 0) return false; return true; };
  const calle = (x, z, r, filtro) => { for (let i = 0; i < 25; i++) { const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * r, q = M.nearRoad(x + Math.cos(a) * d, z + Math.sin(a) * d, 80, filtro || gps.util); if (q && gps.util(q.e)) return q; } return gps.cerca(x, z); };

  for (const zona of zonas) for (let i = 0; i < zona.coches; i++) {
    const q = calle(zona.x, zona.z, zona.r); if (!q) continue;
    coches.push({ zona, x: q.x, z: q.z, y: 0, h: Math.atan2(q.dx, q.dz), v: 8, mesh: null, parpadea: null, modo: 'patrulla', ruta: null, k: 0, t: rnd() * 2, atasco: 0, atras: 0, visto: false, ver: rnd(), espera: 0, meta: null, bajados: 0 });
  }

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
        c.t = 2.5; const o = interceptar(ultima, c, 17, c.modo === 'bloqueo' ? 120 : 0), q = gps.cerca(o.x, o.z); if (q) { c.punto = q; rutaA(c, q.x, q.z, true); }
      }
      if (c.modo === 'bloqueo' && c.punto && llego(c, c.punto.x, c.punto.z, 12) && d > 40) { const q = c.punto; c.giro = Math.atan2(q.dx, q.dz) + Math.PI / 2; c.v = 0; c.cruzado = true; toast('Han cortado la calle más adelante'); }
      return [null, null, 17];
    }
    if (c.modo === 'aviso') { if ((c.t -= dt) < 0 || !c.ruta) { c.t = 3; rutaA(c, ultima.x, ultima.z, true); } if (llego(c, ultima.x, ultima.z, 30)) { c.modo = 'busca'; c.ruta = null; } return [null, null, 13]; }
    if (c.modo === 'busca') { // cuanto mas tiempo pasa, mas lejos buscan, hacia donde iba
      if (!c.ruta || llego(c, ...c.meta, 18) || (c.t -= dt) < 0) { c.t = 14; const o = sector(ultima, sinVer, Math.max(0, coches.filter(q => q.modo === 'busca').indexOf(c))), q = calle(o.x, o.z, 60 + sinVer); if (q) rutaA(c, q.x, q.z, true); }
      return [null, null, 9];
    }
    if (c.modo === 'control') {
      const k = c.control;
      if (!k.montado && llego(c, k.x, k.z, 9)) montaControl(k);
      if (k.montado) return [null, null, 0];
      if (!c.ruta || (c.t -= dt) < 0) { c.t = 20; if (!rutaA(c, k.x, k.z, false)) quitaControl(k); }
      return [null, null, 12];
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
    if (c.modo === 'persigue' && c.visto && d < 30) quiere = d < (p.mode === 'foot' ? 7 : 3.8) ? 0 : Math.min(quiere, p.mode === 'foot' ? 2 + d * .45 : Math.abs(p.v) + 3 + d * .35);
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
    if (lejos > 7) { c.x = e.x; c.z = e.z; c.h = e.h; c.v = e.v; }        // un choque la ha sacado de su trayectoria
    const falta = (c.x - e.x) * Math.sin(c.h) + (c.z - e.z) * Math.cos(c.h);
    F.conduce(c.fis, { x: c.x + Math.sin(c.h) * (c.v < 0 ? -5 : 5), z: c.z + Math.cos(c.h) * (c.v < 0 ? -5 : 5) }, c.v + Math.max(-3, Math.min(4, falta * .8)));
    c.y = e.y; c.mesh.position.set(e.x, e.y + .05, e.z); c.mesh.rotation.order = 'YXZ'; c.mesh.rotation.set(e.pitch, e.h, e.roll);
    return true;
  }

  // ---- agentes a pie
  const uniformeDe = (x, z, coche) => (coche?.mosso ?? rnd() < .25) ? 2 : z < -6500 ? 5 : { Salou: 1, Cambrils: 3, 'Vila-seca': 4, 'La Pineda': 4, Reus: 5 }[municipio(x, z)] || 1;
  const nuevoAgente = (x, z, h, coche, ronda) => agentes.push({ agente: true, gone: 0, x, z, h, coche, ronda, phase: rnd() * 9, v: 0, look: UNIFORME * uniformeDe(x, z, coche) + (rnd() * 999 | 0), visto: false, ver: rnd() * .3 });
  function pasoAgentes(dt, estrellas, noche, escondido) {
    for (const r of rondas) {
      const hay = agentes.filter(a => a.ronda === r).length, cerca = Math.hypot(r.e.p[0] - p.x, r.e.p[1] - p.z) < 320;
      if (noche && cerca && !hay && Math.hypot(r.e.p[0] - p.x, r.e.p[1] - p.z) > 130) { const q = M.at(r.e, r.e.len / 2), h = Math.atan2(q.dx, q.dz); for (const l of [-.4, .4]) nuevoAgente(q.x + q.mx * (r.e.hw * .5 + l), q.z + q.mz * (r.e.hw * .5 + l), h, null, r); r.s = r.e.len / 2; r.dir = 1; }
      else if ((!noche || !cerca) && hay) for (let i = agentes.length - 1; i >= 0; i--) if (agentes[i].ronda === r && !estrellas) agentes.splice(i, 1);
    }
    for (let i = agentes.length - 1; i >= 0; i--) {
      const a = agentes[i], d = Math.hypot(p.x - a.x, p.z - a.z), fuera = () => { if (a.coche) a.coche.bajados = Math.max(0, a.coche.bajados - 1); agentes.splice(i, 1); };
      a.av = 0;
      // en el suelo: lo mueve la fisica (sim.fisicaPeatones); lejos de la camara no hay cuerpo y se levanta al rato
      if (a.down || a.muneco) { a.v = 0; a.suelo = (a.suelo || 0) + dt; if (a.muerto ? a.suelo > 45 : d > 120) fuera(); else if (!a.muerto && !a.muneco && a.suelo > 6) { a.down = false; a.golpe = null; a.aturdido = 1; } continue; }
      a.suelo = 0;
      if (a.sujeta) { a.v = 0; continue; } // te tiene cogido: lo lleva agarre.js
      if (a.aturdido > 0) { a.aturdido -= dt; a.v = 0; continue; }
      if ((a.ver -= dt) < 0) { a.ver = .3; a.visto = !escondido && veo(a.x, a.z, p.x, p.z, estrellas ? 80 : 35); }
      let tx = null, tz, v = 0;
      if (estrellas && (a.visto || a.coche) && d < 90 && !escondido) {
        // a por ti: a pie te echan mano; con el coche parado, van a tu puerta y te sacan si la cosa es seria o has huido
        const serio = estrellas >= 2 || huida > 8, alCoche = p.mode === 'car' && serio && Math.abs(p.v) < 2.5;
        [tx, tz] = alCoche ? sim.agarre.meta() : [p.x, p.z]; const q = Math.hypot(tx - a.x, tz - a.z);
        v = q > (alCoche ? .35 : .8) ? Math.min(d > 8 ? 5 : 4.2, q * 3.5) : 0; a.miraA = Math.atan2(p.x - a.x, p.z - a.z);
        if (p.mode === 'foot' && p.v > 1.8 && !(a.ansia > 0) && (serio || huida > 3) && sim.forcejeo?.lanza(a, 'policia')) { a.ansia = 5; continue; } a.ansia = Math.max(0, (a.ansia || 0) - dt); // si corres, placaje
        if (alCoche || p.mode === 'foot' && (serio || p.v > 1)) sim.agarre.intenta(a, 'policia');
        if (a.sujeta) continue;
      }
      else if (a.coche) { tx = a.coche.x; tz = a.coche.z; v = 3; if (Math.hypot(tx - a.x, tz - a.z) < 2) { a.coche.bajados--; agentes.splice(i, 1); continue; } }
      else if (a.ronda) { const r = a.ronda; if (agentes.find(o => o.ronda === r) === a) { r.s += r.dir * 1.1 * dt; if (r.s > r.e.len || r.s < 0) { r.dir = -r.dir; r.s = Math.max(0, Math.min(r.e.len, r.s)); } } const q = M.at(r.e, r.s); tx = q.x + q.mx * r.e.hw * .5; tz = q.z + q.mz * r.e.hw * .5; v = Math.min(1.5, Math.hypot(tx - a.x, tz - a.z)); }
      if (a.coche && d > 120) { a.coche.bajados--; agentes.splice(i, 1); continue; }
      if (tx !== null && v > .15) { a.h += angDiff(Math.atan2(tx - a.x, tz - a.z), a.h) * Math.min(1, dt * 8); a.x += Math.sin(a.h) * v * dt; a.z += Math.cos(a.h) * v * dt; M.collide(a, .3); a.phase += v * dt * stride(v); a.v = a.av = v; } else a.v = 0;
      // si le das con el coche sale despedido de verdad (cuerpo de muneco), y eso es muy grave
      if (p.mode === 'car' && Math.abs(p.v) > 4 && d < 2.6 && sim.toca_?.(a, p)) {
        a.down = true; a.gone = 0; a.fueJugador = true; a.golpe = { x: Math.sin(p.h) * p.v, z: Math.cos(p.h) * p.v, fuerte: true };
        sim.atropellos = (sim.atropellos || 0) + 1; sim.mente?.pasa?.('atropello', a.x, a.z, true); continue;
      }
      // los agentes rodean los coches, no los atraviesan
      for (const c of coches) if (c.mesh) saca(a, c);
      if (p.mode === 'car') saca(a, p);
    }
  }

  function montaControl(k) {
    const c = k.coche, q = k.q, lado = Math.atan2(q.dx, q.dz), o = q.e.hw * .55;
    c.x = q.x - q.dz * o; c.z = q.z + q.dx * o; c.h = lado + .5; c.v = 0; k.montado = true;
    for (let i = -2; i <= 2; i++) { const m = new THREE.Mesh(CONO, NARANJA), x = q.x + q.dx * i * 2.4, z = q.z + q.dz * i * 2.4; m.position.set(x - q.dz * (o - 1.6), W.groundY(x, z) + .3, z + q.dx * (o - 1.6)); scene.add(m); k.conos.push(m); }
    nuevoAgente(q.x - q.dz * (o - 1), q.z + q.dx * (o - 1), lado + Math.PI, null, null); agentes[agentes.length - 1].control = k;
  }
  function quitaControl(k) { for (const m of k.conos) scene.remove(m); for (let i = agentes.length - 1; i >= 0; i--) if (agentes[i].control === k) agentes.splice(i, 1); k.coche.control = null; k.coche.modo = 'patrulla'; k.coche.ruta = null; controles.splice(controles.indexOf(k), 1); }
  // los controles salen del reloj real: a la misma hora, todos los jugadores encuentran los mismos
  const TURNO = 270000, mezcla = n => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };
  function sitiosDelTurno(turno) {
    const fijos = FIJOS.map(([nombre, x, z]) => { const q = gps.cerca(x, z); return q && { nombre, q, x: q.x, z: q.z }; }).filter(Boolean);
    const L = [fijos[mezcla(turno) % fijos.length]];
    if (salidas.length) { const o = salidas[mezcla(turno * 7 + 3) % salidas.length]; L.push({ nombre: 'una salida de autopista', q: o, x: o.x, z: o.z }); }
    return L.filter(Boolean);
  }
  function nuevoControl() {
    const turno = Math.floor(ahoraMs() / TURNO); let puesto = false;
    for (const sitio of sitiosDelTurno(turno)) {
      if (controles.some(k => Math.hypot(k.x - sitio.x, k.z - sitio.z) < 250) || Math.hypot(sitio.x - p.x, sitio.z - p.z) < 90) continue;
      let c = null, bd = 1e9; const pueblo = municipio(sitio.x, sitio.z);
      for (const o of coches) { const d = Math.hypot(o.x - sitio.x, o.z - sitio.z); if (o.modo === 'patrulla' && (o.zona.mossos || o.zona.pueblo === pueblo) && d < bd) { c = o; bd = d; } }
      if (!c) continue;
      const k = { ...sitio, turno, coche: c, vida: ((turno + 1) * TURNO - ahoraMs()) / 1000, montado: false, parado: 0, dentro: false, hecho: false, conos: [] }; controles.push(k); c.control = k; c.modo = 'control'; c.ruta = null; puesto = true;
    }
    return puesto;
  }
  function pasaControles(dt) {
    for (const k of [...controles]) {
      const d = Math.hypot(k.x - p.x, k.z - p.z);
      if ((k.vida -= dt) < 0 && (d > 60 || !k.montado)) { quitaControl(k); continue; }
      if (!k.montado) continue;
      if (p.mode === 'car' && d < 14 && !k.hecho) {
        if (!k.dentro) { k.dentro = true; toast('Control en ' + k.nombre + ': para el vehículo'); }
        if (Math.abs(p.v) < 1) { if ((k.parado += dt) > 2.2) { k.hecho = true; control(); } } else k.parado = 0;
      } else if (k.dentro && d > 24) { if (!k.hecho) { delito(1, { clave: 'control', visto: true }); toast('¡Te has saltado el control!'); } k.dentro = k.hecho = false; k.parado = 0; }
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
    coches, controles, salidas, agentes, pendientes, sitiosDelTurno,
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
    calma() { huida = 0; sim.agarre.suelta(); for (const c of coches) { c.modo = c.control ? 'control' : 'patrulla'; c.ruta = null; c.cruzado = false; } for (let i = agentes.length - 1; i >= 0; i--) if (agentes[i].coche) { agentes[i].coche.bajados = 0; agentes.splice(i, 1); } ultima = null; preso = 0; pendientes.length = 0; },
    dibuja(C) { for (const a of agentes) if (a.muneco) C.muneco(a.muneco, a.look); else if (a.andante && sim.conPaso?.has(a)) C.muneco(a.cuerpo || a.andante, a.look); else C.add(a.x, W.groundY(a.x, a.z), a.z, a.h, a.phase, a.down ? 0 : a.v, a.look, a.down ? 1 : 0); },
    paso(dt, t, { estrellas, dentro, noche }) {
      T = t;
      const escondido = dentro || p.mode === 'boat' || p.mode === 'plane';
      let cerca = 1e9, visto = false;
      for (let i = pendientes.length - 1; i >= 0; i--) if ((pendientes[i].en -= dt) < 0) { const [d] = pendientes.splice(i, 1); delito(d.n, { avisado: d }); }
      if (estrellas && !ultima) avisa({ x: p.x, z: p.z, h: p.h });
      for (const c of coches) {
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if ((c.ver -= dt) < 0) { c.ver = .3 + rnd() * .2;
          const frente = ((p.x - c.x) * Math.sin(c.h) + (p.z - c.z) * Math.cos(c.h)) / (d || 1);
          c.visto = !escondido && d < (estrellas ? 120 : 60) && (estrellas || d < 12 || frente > .25) && veo(c.x, c.z, p.x, p.z); }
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
        conduce(c, dt, d, estrellas);
        // los agentes bajan cuando vas a pie o estas parado
        if (c.modo === 'persigue' && c.visto && d < 22 && !c.bajados && (p.mode === 'foot' || Math.abs(p.v) < 1.5) && c.v < 4 && d < VER) { c.bajados = 2; for (const k of [1.5, -1.5]) nuevoAgente(c.x + Math.cos(c.h) * k, c.z - Math.sin(c.h) * k, c.h, c, null); }
        if (c.modo !== 'patrulla' || d < 20) cerca = Math.min(cerca, d);
        if (!estrellas && c.visto) {
          if (ficha.reconoce(d)) { delito(1, { visto: true }); toast('Un agente te ha reconocido'); }
          else if (p.mode === 'car' && d < 50 && velo <= 0) { const r = M.nearRoad(p.x, p.z, 10, e => e.cls < 9), lim = r ? sim.red.limite(r.e) : 14, v = Math.abs(p.v); if (v > lim + 4) { velo = 40; delito(1, { visto: true, clave: v > lim + 9 ? 'velocidad2' : 'velocidad' }); } }
        }
        if (d < VER && !c.mesh) { c.mesh = sim.mesh(geoVeh('suv', c.zona.mossos ? '#dfe4ee' : '#f4f6f8', 1), null, 1); c.parpadea = patrulla(c.mesh, c.zona.pueblo, 1, c.zona.mossos); }
        else if (d > VER + 40 && c.mesh) { scene.remove(c.mesh); c.mesh = null; }
        if (c.fis && (!c.mesh || d > (sim.fis?.CERCA ?? 45) + 15)) { sim.fis.quitaCoche(c.fis); c.fis = null; }
        if (!c.mesh) continue;
        for (const o of coches) if (o !== c) { const ex = c.x - o.x, ez = c.z - o.z, e = Math.hypot(ex, ez); if (e < 3.6 && e > .01 && !c.control?.montado) { c.x += ex / e * (3.6 - e) * .5; c.z += ez / e * (3.6 - e) * .5; } }
        if (!escondido && p.mode === 'foot' && d < 1.9 && d > .01) { const ex = (p.x - c.x) / d, ez = (p.z - c.z) / d; p.x += ex * (1.9 - d) * .7; p.z += ez * (1.9 - d) * .7; c.v *= .6; }
        else if (p.mode === 'car' && p.veh && d < 6.5 && !c.fis) {
          // los dos coches son cajas alargadas, no circulos: se separan por donde de verdad se tocan
          const s2 = solape(c, p); if (s2) { const [ex, ez, hondo] = s2;
            if (p.veh.fis) { c.x -= ex * hondo; c.z -= ez * hondo; const m = p.veh.fis.masa || 1300, f = m * Math.min(2, hondo * 2 + Math.abs(c.v) * .08); p.veh.fis.cuerpo.applyImpulse({ x: ex * f, y: 0, z: ez * f }, true); }
            else { p.x += ex * hondo * .6; p.z += ez * hondo * .6; c.x -= ex * hondo * .4; c.z -= ez * hondo * .4; if (Math.abs(c.v - p.v) > 5) p.v *= .75; }
            c.v *= .5; }
        }
        if (cuerpoPatrulla(c, d)) c.parpadea(T, ['persigue', 'aviso', 'busca', 'corta', 'bloqueo'].includes(c.modo) || !!c.control?.montado);
        if (c.fis) continue;
        c.y = W.groundY(c.x, c.z, c.h); c.mesh.position.set(c.x, c.y + .05, c.z); c.mesh.rotation.set(0, c.h, 0);
        c.parpadea(T, ['persigue', 'aviso', 'busca', 'corta', 'bloqueo'].includes(c.modo) || !!c.control?.montado);
      }
      pasoAgentes(dt, estrellas, noche, escondido);
      // semaforo en rojo delante de un agente
      rojo -= dt;
      if (!estrellas && p.mode === 'car' && p.v > 4 && rojo <= 0) for (const [n, cr] of sim.red.semaforo) {
        if (Math.abs(cr.x - p.x) > 30 || Math.abs(cr.z - p.z) > 30) continue;
        const e = sim.red.rodados(n).find(e => { if (!cr.fase.has(e.i + ':' + n)) return false; const r = M.nearRoad(p.x, p.z, e.hw + 1, q => q === e); if (!r) return false; const falta = e.b === n ? e.len - r.s : r.s; return falta < 6 && (r.dx * Math.sin(p.h) + r.dz * Math.cos(p.h)) * (e.b === n ? 1 : -1) > .7; });
        if (e && sim.red.color(e, n, sim.reloj || T) === 2) { rojo = 8; if (agenteVe(p.x, p.z)) delito(1, { visto: true, clave: 'semaforo' }); break; }
      }
      if (estrellas && (reparto -= dt) < 0) {
        reparto = 3;
        const pueblo = municipio(ultima.x, ultima.z);
        // relevo al cambiar de municipio: la Policia Local no sale del suyo
        if (relevo && pueblo !== relevo) { toast('La persecución pasa a la Policía Local de ' + pueblo + ' y a los Mossos'); relevo = pueblo; }
        for (const c of coches) if (!c.zona.mossos && c.zona.pueblo !== pueblo && ['aviso', 'persigue', 'busca', 'corta', 'bloqueo'].includes(c.modo)) { c.modo = 'patrulla'; c.ruta = null; c.cruzado = false; }
        const van = coches.filter(c => ['aviso', 'persigue', 'busca', 'corta', 'bloqueo'].includes(c.modo)).length;
        // la que antes llega por carretera (contando un rodeo): local de ese pueblo, y los Mossos desde dos estrellas
        const libres = coches.filter(c => c.modo === 'patrulla' && (c.zona.pueblo === pueblo || (c.zona.mossos && estrellas >= 2))).sort((a, b) => Math.hypot(a.x - ultima.x, a.z - ultima.z) - Math.hypot(b.x - ultima.x, b.z - ultima.z));
        const nuevos = libres.slice(0, Math.max(0, RESPONDEN[estrellas] - van));
        for (const c of nuevos) { c.modo = 'aviso'; c.ruta = null; c.t = 0; c.espera = 0; c.cruzado = false; }
        // con persecucion en marcha, una se adelanta a cortar; con tres estrellas, cruza el coche
        if (vistos && p.mode === 'car' && Math.abs(p.v) > 6 && estrellas >= 2 && !coches.some(c => c.modo === 'corta' || c.modo === 'bloqueo')) { const c = coches.filter(c => c.modo === 'aviso').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (c) { c.modo = estrellas >= 3 ? 'bloqueo' : 'corta'; c.t = 0; } }
      }
      if (!noche) for (const k of controles) k.vida = Math.min(k.vida, 0);
      if (noche && !estrellas && controles.length < 2 && (proximo -= dt) < 0) { nuevoControl(); proximo = 10; }
      pasaControles(dt);
      velo -= dt;
      // detencion: un agente pegado a ti (a pie o con el vehiculo parado) durante tres segundos
      if (estrellas) {
        huida = vistos && p.mode === 'car' && Math.abs(p.v) > 6 ? huida + dt : huida;
        const junto = !dentro && !sim.agarre.activo && p.mode !== 'plane' && Math.abs(p.v) < 2.5 && agentes.some(a => !a.down && !a.muneco && Math.hypot(a.x - p.x, a.z - p.z) < (p.mode === 'car' ? 3 : 1.7));
        preso = junto ? preso + dt : Math.max(0, preso - dt * 2);
        if (preso > (p.mode === 'car' ? 2 : 3)) { preso = 0; multa(); }
      }
      else huida = 0;
      let escapado = false;
      if (estrellas) {
        if (visto) { sinVer = 0; avisado = false; }
        else { sinVer += dt; if (vistos && sinVer > 3 && !avisado) { avisado = true; toast('Te han perdido de vista: no asomes'); } // si aun no le han visto y hay patrullas de camino, se espera a que lleguen (con un tope)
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
