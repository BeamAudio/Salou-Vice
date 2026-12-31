// La partida: casa, dinero, energia, locales reales, transporte, trabajos, garaje y policia
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PUEBLO, hhmm } from './pueblo.js';
import { casa, disco, andaDentro, miraDentro, neon, lienzo } from './interior.js';
import { fachadaTropical, salaPrincipal, salaHouse } from './tropical.js';
import { fachadaFlash, salaFlash } from './flash.js';
import { fachadaKiss, KISS_PUERTA } from './kiss.js';
import { fachadas } from './fachadas.js';
import { salaEnjoy, salaKiss, salaCage } from './salas.js';

const PROPIAS = { 'Enjoy Salou': salaEnjoy, 'Kiss Dance Club': salaKiss, 'La Cage': salaCage, 'Flash Back': salaFlash }; // salas hechas sobre su foto
import { creaMusica } from './musica.js';
import { geoVeh, CARCOL, esMoto } from './flota.js';
import { patrulla } from './policia.js';
import { creaPersecucion, creaFicha, municipio } from './persecucion.js';
import { toque } from './toque.js';
import { creaNube } from './nube.js';
import { creaLey } from './ley.js';
import { creaEconomia } from './economia.js';
import { fotofachadas, AUTORES } from './fotofachada.js';
import { part } from './models.js';
import { angDiff } from './sim.js';
import { metros } from './gps.js';

const $ = id => document.getElementById(id), rnd = Math.random, TAU = Math.PI * 2;
const TIENDA = [['patin', 'Patinete eléctrico', 60], ['vespa', 'Vespa', 250], ['moto', 'Moto', 600], ['hatch', 'Utilitario', 900], ['sedan', 'Berlina', 1400], ['suv', 'Todoterreno', 1800], ['van', 'Furgoneta', 1500], ['sport', 'Deportivo', 4000]];
const COCINA = { mediterranea: 'Cocina mediterránea', bar: 'Bar', italiana: 'Cocina italiana', cafe: 'Cafetería', brasa: 'Carnes a la brasa', rapida: 'Comida rápida', dulce: 'Helados y pasteles', marisco: 'Marisco y pescado', asiatica: 'Cocina asiática', india: 'Cocina india', mexicana: 'Cocina mexicana' };
// plato, precio, salud, energia
const CARTA = {
  mediterranea: [['Menú del día', 14, 70, 80], ['Paella', 18, 80, 90], ['Bravas y refresco', 8, 35, 45]],
  bar: [['Bocadillo y refresco', 7, 35, 45], ['Tapas variadas', 11, 45, 55], ['Café', 2, 0, 20]],
  italiana: [['Pizza margarita', 11, 60, 70], ['Lasaña', 13, 65, 75], ['Helado', 4, 10, 25]],
  cafe: [['Café con leche y cruasán', 4, 15, 40], ['Tostada con tomate y jamón', 6, 30, 45], ['Zumo de naranja', 3, 10, 25]],
  brasa: [['Entrecot', 22, 90, 85], ['Hamburguesa de la casa', 13, 70, 75], ['Ensalada', 8, 35, 30]],
  rapida: [['Menú hamburguesa', 9, 50, 65], ['Kebab', 7, 45, 60], ['Refresco grande', 3, 0, 25]],
  dulce: [['Helado de dos bolas', 4, 15, 30], ['Gofre con chocolate', 6, 20, 45], ['Granizado', 3, 5, 25]],
  marisco: [['Fideuà', 19, 80, 90], ['Fritura de pescado', 17, 75, 80], ['Mejillones', 10, 45, 40]],
  asiatica: [['Sushi variado', 16, 65, 65], ['Tallarines salteados', 10, 55, 70], ['Rollitos', 5, 20, 30]],
  india: [['Curry con arroz', 14, 70, 80], ['Pan naan y samosas', 8, 35, 50], ['Lassi', 4, 10, 25]],
  mexicana: [['Tacos', 11, 55, 65], ['Burrito', 12, 65, 75], ['Nachos', 8, 30, 40]],
};
const BEBIDAS = [['Agua', 3, 0, 15], ['Refresco', 4, 0, 22], ['Bebida energética', 6, 0, 45], ['Cóctel sin alcohol', 8, 5, 30], ['Cerveza', 4, 0, 10, .13], ['Cóctel', 9, 0, 15, .22]];

export function creaJuego(x) {
  const { scene, camera, M, W, sim, p, gps, transito, toast, store, geo, vista } = x;
  // ------------------------------------------------------------ partida guardada
  // una partida guardada nunca se pierde por una actualizacion: hay copia, y si no se puede leer no se pisa sin guardarla antes.
  // Los campos nuevos han de tener valor por defecto y los viejos no cambian de significado (v = version del formato).
  const lee = k => { try { const o = JSON.parse(store.get(k) || 'null'); return o && typeof o === 'object' ? o : null; } catch { return null; } };
  const crudo = store.get('sv_juego'); let g = lee('sv_juego');
  if (g) store.set('sv_juego_copia', crudo); else { if (crudo) store.set('sv_juego_rota', crudo); g = lee('sv_juego_copia') || {}; }
  const E = { dinero: g.d ?? 50, energia: g.e ?? 100, garaje: Array.isArray(g.g) ? g.g : [], fichado: g.f, puntos: g.p, deuda: g.u, antecedentes: g.a, eco: g.c, pos: g.q };
  if (Number.isInteger(g.l)) p.look = g.l;
  const foto = () => ({ v: 1, d: E.dinero, e: E.energia | 0, g: E.garaje, l: p.look, f: E.fichado || null, p: E.puntos, u: E.deuda, a: E.antecedentes, c: E.eco, q: E.pos });
  let ultimo = '';
  const guarda = () => { const d = foto(); ultimo = JSON.stringify(d); d.t = Date.now(); store.set('sv_juego', JSON.stringify(d)); nube.pon(d); };
  // en claude.ai la partida se guarda ademas en la base de datos de la pagina, privada de cada jugador: sigue en otro movil
  const nube = creaNube(d => {
    if ((d.t || 0) <= (g.t || 0)) return;
    E.dinero = d.d ?? E.dinero; E.energia = d.e ?? E.energia; E.garaje = Array.isArray(d.g) ? [...d.g] : E.garaje; E.fichado = d.f || undefined; E.puntos = d.p ?? E.puntos; E.deuda = d.u ?? E.deuda; E.antecedentes = d.a ?? E.antecedentes; if (d.c) Object.assign(E.eco, d.c); if (Number.isInteger(d.l)) p.look = d.l;
    ultimo = JSON.stringify(foto()); store.set('sv_juego', JSON.stringify(d)); setTimeout(() => toast('Progreso recuperado'), 500);
  }, () => g.t ? { ...foto(), t: g.t } : null);
  // se vuelve a aparecer donde se dejo: la posicion se guarda cada pocos segundos, siempre en tierra
  const anota = () => { if (!juegoEnMarcha) return; const q = dentro ? { x: dentro.lugar.x, z: dentro.lugar.z, h: dentro.lugar.h } : p; if (!dentro && (p.mode === 'boat' || p.mode === 'plane' || M.H(q.x, q.z) < -.2)) return; E.pos = [Math.round(q.x), Math.round(q.z), +(q.h || 0).toFixed(2)]; };
  let juegoEnMarcha = false;
  setInterval(() => { anota(); if (JSON.stringify(foto()) !== ultimo) guarda(); }, 10000);
  addEventListener('pagehide', () => { anota(); guarda(); });
  const ley = creaLey(E, () => guarda(), m => toast(m));
  const cobra = (n, motivo) => { E.dinero += ley.ingreso(n); guarda(); toast('+' + n + ' € · ' + motivo); };
  const paga = n => { if (E.dinero < n) { toast('No te llega: cuesta ' + n + ' €'); return false; } E.dinero -= n; guarda(); return true; };

  // ------------------------------------------------------------ ventanas
  function panel(titulo, sub, filas) {
    $('pt').textContent = titulo; $('ps').textContent = sub || ''; const l = $('pl'); l.textContent = '';
    for (const f of filas.filter(Boolean)) {
      const fila = document.createElement('div'); fila.className = 'fila';
      for (const [t, fn, no] of Array.isArray(f[0]) ? f : [f]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.disabled = !!no; b.onclick = () => { cierra(); fn?.(); }; fila.append(b); }
      l.append(fila);
    }
    $('panel').classList.remove('hide');
  }
  const cierra = () => $('panel').classList.add('hide');
  $('pc').onclick = cierra;
  let fundiendo = false;
  function funde(fn) { if (fundiendo) return; fundiendo = true; const f = $('fade'); f.classList.add('on'); setTimeout(() => { fundiendo = false; fn(); setTimeout(() => f.classList.remove('on'), 90); }, 260); }

  // ------------------------------------------------------------ puertas: del punto del local a la fachada que da a la calle
  function puerta(px, pz) {
    const r = M.nearRoad(px, pz, 70, e => e.cls >= 2 && e.cls <= 11); if (!r) return { x: px, z: pz, h: 0, pared: null };
    let dx = px - r.x, dz = pz - r.z; const L = Math.hypot(dx, dz); if (L < .5) { dx = -r.dz; dz = r.dx; } else { dx /= L; dz /= L; }
    let pared = null;
    for (let s = r.e.hw + .4; s < Math.max(L, r.e.hw) + 14; s += .35) if (M.inBuilding(r.x + dx * s, r.z + dz * s) >= 0) { pared = s; break; }
    const s = pared !== null ? Math.max(r.e.hw * .5, pared - 1) : Math.min(Math.max(L, r.e.hw + .8), r.e.hw + 6);
    return { x: r.x + dx * s, z: r.z + dz * s, h: Math.atan2(dx, dz), pared: pared === null ? null : { x: r.x + dx * pared, z: r.z + dz * pared } };
  }
  function buscaCasa() { // un portal en el Carrer de Barcelona, en un edificio alto y sin tienda debajo
    const [ox, oz] = geo(41.07665, 1.13125), C = [];
    for (const e of M.E) { if (!e.name || !/carrer de barcelona/i.test(M.names[e.name])) continue; for (let s = 2; s < e.len; s += 4) { const q = M.at(e, s), d = Math.hypot(q.x - ox, q.z - oz); if (d < 260) C.push({ e, q: { x: q.x, z: q.z, dx: q.dx, dz: q.dz }, d }); } }
    C.sort((a, b) => a.d - b.d);
    for (const exige of [true, false]) for (const { e, q } of C) for (const lado of [1, -1]) {
      const nx = -q.dz * lado, nz = q.dx * lado;
      for (let t = e.hw * .5; t < e.hw + 14; t += .3) {
        const i = M.inBuilding(q.x + nx * t, q.z + nz * t); if (i < 0) continue;
        if (exige && (M.shops.has(i) || M.bTop(i) - M.H(q.x, q.z) < 8 || t < 2.4)) break;
        return { x: q.x + nx * (t - 1), z: q.z + nz * (t - 1), h: Math.atan2(nx, nz), pared: { x: q.x + nx * t, z: q.z + nz * t } };
      }
    }
    return puerta(ox, oz);
  }
  const hogar = buscaCasa();

  // ------------------------------------------------------------ marcas en la calle
  function icono(color, dibuja) {
    const t = lienzo(96, 96, c => { c.fillStyle = color; c.beginPath(); c.arc(48, 48, 42, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; dibuja(c); });
    return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false });
  }
  const IC = {
    casa: icono('#e0762a', c => { c.beginPath(); c.moveTo(22, 48); c.lineTo(48, 24); c.lineTo(74, 48); c.lineTo(66, 48); c.lineTo(66, 72); c.lineTo(30, 72); c.lineTo(30, 48); c.closePath(); c.fill(); }),
    comer: icono('#1d8f5a', c => { c.lineWidth = 7; c.beginPath(); for (const a of [28, 36, 44]) { c.moveTo(a, 22); c.lineTo(a, 40); } c.moveTo(28, 40); c.quadraticCurveTo(36, 52, 44, 40); c.moveTo(36, 46); c.lineTo(36, 74); c.moveTo(62, 74); c.lineTo(62, 22); c.quadraticCurveTo(78, 32, 62, 52); c.stroke(); }),
    disco: icono('#8a2fc0', c => { c.lineWidth = 7; c.beginPath(); c.moveTo(40, 66); c.lineTo(40, 28); c.lineTo(68, 22); c.lineTo(68, 60); c.stroke(); c.beginPath(); c.ellipse(32, 66, 10, 8, -.3, 0, 7); c.ellipse(60, 60, 10, 8, -.3, 0, 7); c.fill(); }),
  };
  const marca = (tipo, q, alto = 3.1, tam = .8) => { const s = new THREE.Sprite(IC[tipo]); s.position.set(q.x, W.groundY(q.x, q.z) + alto, q.z); s.scale.set(tam, tam, 1); scene.add(s); return s; };
  const lam = new THREE.MeshLambertMaterial({ vertexColors: true });
  function portal(q, color) { // hoja de puerta con marco, pegada a la fachada
    if (!q.pared) return null;
    const m = new THREE.Mesh(mergeGeometries([part(new THREE.BoxGeometry(1.7, 2.65, .1), '#3a3d42', 0, 1.32, 0), part(new THREE.BoxGeometry(1.36, 2.4, .14), color, 0, 1.2, 0), part(new THREE.BoxGeometry(.04, 2.4, .16), '#22252a', 0, 1.2, 0), part(new THREE.BoxGeometry(.05, .5, .2), '#d8c27a', .14, 1.15, 0), part(new THREE.BoxGeometry(.05, .5, .2), '#d8c27a', -.14, 1.15, 0), part(new THREE.BoxGeometry(2.0, .12, .7), '#2a2d31', 0, 2.82, -.2)]), lam);
    m.position.set(q.pared.x - Math.sin(q.h) * .12, W.groundY(q.x, q.z), q.pared.z - Math.cos(q.h) * .12); m.rotation.y = q.h; scene.add(m); return m;
  }
  hogar.n = 'Salou'; hogar.calle = 'Carrer de Barcelona';
  function casaCerca(n, lat, lon) { // un portal junto al centro de cada pueblo
    const [cx, cz] = geo(lat, lon);
    for (let r = 20; r <= 600; r += 20) for (let k = 0; k < 16; k++) {
      const q = puerta(cx + Math.cos(k / 16 * 6.283) * r, cz + Math.sin(k / 16 * 6.283) * r); if (!q.pared) continue;
      const i = M.inBuilding(q.pared.x + Math.sin(q.h) * .3, q.pared.z + Math.cos(q.h) * .3); if (i < 0 || M.bld.b[i] / 4 < 6 || M.hito.has(i)) continue;
      const via = M.nearRoad(q.x, q.z, 30, e => !!e.name);
      return { ...q, n, calle: via ? M.names[via.e.name] : n };
    }
    return null;
  }
  const hogares = [hogar, ...[['Cambrils', 41.0668, 1.0605], ['Vilafortuny', 41.0700, 1.0945], ['Cap Salou', 41.0622, 1.1690], ['La Pineda', 41.0772, 1.1830]].map(q => casaCerca(...q)).filter(Boolean)];
  for (const h of hogares) { portal(h, '#6b4428'); marca('casa', h, 3.5, 1); }
  // ---- comisarias y centros de salud reales (datos abiertos y web del Ajuntament de Vila-seca)
  const puesto = (tipo, n, calle, lat, lon) => { const q = { ...puerta(...geo(lat, lon)), tipo, n, calle }; portal(q, tipo === 'policia' ? '#1d3f7a' : '#dfe8ee'); marca(tipo, q, 4.4, .8);
    const c = lienzo(512, 96, g => { g.fillStyle = tipo === 'policia' ? '#14336e' : '#f2f6f8'; g.fillRect(0, 0, 512, 96); g.fillStyle = tipo === 'policia' ? '#fff' : '#0a5ea8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 50px system-ui,sans-serif'; g.fillText(tipo === 'policia' ? 'POLICIA LOCAL' : '✚ CENTRE DE SALUT', 256, 51, 490); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .64), new THREE.MeshBasicMaterial({ map: c, side: THREE.DoubleSide })); m.position.set(q.x + Math.sin(q.h) * .55, W.groundY(q.x, q.z) + 3.15, q.z + Math.cos(q.h) * .55); m.rotation.y = q.h + Math.PI; scene.add(m); return q; };
  const POLI = { Salou: puesto('policia', 'Policia Local de Salou', 'Carrer del Llobregat, 1', 41.08109, 1.13366), Cambrils: puesto('policia', 'Policia Local de Cambrils', "Plaça de l'Ajuntament, 4", 41.0711, 1.05754), 'Vila-seca': puesto('policia', 'Policia Local de Vila-seca', 'Carrer de Sant Antoni, 19', 41.11045, 1.14485) };
  const SALUD = { Salou: puesto('salud', 'CAP Salou', "Carrer de l'Arquitecte Ubach, 9B", 41.08369, 1.13315), Cambrils: puesto('salud', 'CAP Cambrils', 'Cambrils', 41.07009, 1.05713), 'La Pineda': puesto('salud', 'Consultori Mèdic de la Pineda', "Carrer d'Alfredo Kraus, 18", 41.0785, 1.1814) };
  // comisaria de los Mossos de Salou y Vila-seca, en la calle Salvador Espriu
  const mossos = (() => { const e = M.E.find(e => /Salvador Espriu/.test(M.names[e.name]) && municipio(e.p[0], e.p[1]) !== 'Cambrils'); if (!e) return POLI.Salou; const c = M.at(e, e.len / 2), q = { ...puerta(c.x + c.mx * 14, c.z + c.mz * 14), tipo: 'policia', n: "Mossos d'Esquadra", calle: 'Carrer de Salvador Espriu' }; portal(q, '#14234f'); marca('policia', q, 4.4, .8); return q; })();
  const puestos = [mossos, ...Object.values(POLI), ...Object.values(SALUD)];
  // cada pueblo va a lo suyo; el que no tiene, a lo de su municipio
  const zona = () => { const lon = p.x / 83916.68 + 1.14, lat = 41.0765 - p.z / 111132; return lon < 1.117 ? 'Cambrils' : lat > 41.095 ? 'Vila-seca' : lon > 1.170 ? 'La Pineda' : 'Salou'; };
  const comisaria = () => POLI[zona() === 'La Pineda' ? 'Vila-seca' : zona()], centro = () => SALUD[zona() === 'Vila-seca' ? 'Salou' : zona()];
  const cercana = () => hogares.reduce((a, b) => Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a);
  // Tropical tiene fachada y salas propias, hechas sobre sus fotos; su puerta va en la torre de Carles Buïgas, 39
  const tropical = fachadaTropical(scene, M), flash = fachadaFlash(scene, M), kiss = fachadaKiss(scene, M, W);
  const discos = PUEBLO.lugares.discos.map(([n, , lx, lz, v], i) => {
    if (n === 'Tropical Salou') { const d = { n, v, i, propia: true, x: 801.3, z: 498.3, h: 2.756, pared: { x: 801.68, z: 497.35 } }; d.marca = marca('disco', d, 3.1, .6); return d; }
    if (n === 'Flash Back') { const d = { n, v, i, propia: true, x: 485.4, z: -67.65, h: 1.541, pared: { x: 486.45, z: -67.6 } }; d.marca = marca('disco', d, 4.6, .8); return d; }
    if (n === 'Kiss Dance Club') { const d = { n, v, i, propia: true, ...KISS_PUERTA }; d.marca = marca('disco', d, 5.6, .7); return d; }
    return { n, v, i, ...puerta(lx, lz) };
  });
  // los demas locales: su frente, su puerta y su marcador
  const frentes = fachadas(scene, M, W, discos.filter(d => !d.propia));
  M.clubs = new Map();
  for (const d of discos) {
    const q = frentes[d.n]; if (!q) continue;
    const i = d.pared ? M.inBuilding(d.pared.x + Math.sin(d.h) * .2, d.pared.z + Math.cos(d.h) * .2) : -1;
    Object.assign(d, q.puerta); d.frente = q; d.marca = marca('disco', d, q.altura, .7);
    if (i >= 0) M.clubs.set(i, [...(M.clubs.get(i) || []), { x: q.x, z: q.z, r: q.ancho / 2 + 1 }]);
  }
  fotofachadas(scene, M, W);
  sim.fiesta = discos;   // donde se junta la gente de noche
  const comer = PUEBLO.lugares.comer.map(([n, tipo, lx, lz, dir], i) => ({ n, tipo, dir, i, lx, lz }));
  sim.lugares = { comer, puerta: q => pu(q) };
  const pu = r => r.pu || (r.pu = puerta(r.lx, r.lz));
  const globos = Array.from({ length: 16 }, () => { const s = new THREE.Sprite(IC.comer); s.scale.set(.55, .55, 1); s.visible = false; scene.add(s); return s; });
  let cercanos = [];
  function repasaLocales() {
    cercanos = comer.filter(r => Math.abs(r.lx - p.x) < 90 && Math.abs(r.lz - p.z) < 90).sort((a, b) => Math.hypot(a.lx - p.x, a.lz - p.z) - Math.hypot(b.lx - p.x, b.lz - p.z));
    globos.forEach((s, i) => { const r = cercanos[i]; s.visible = !!r; if (r) { const q = pu(r); s.position.set(q.x, W.groundY(q.x, q.z) + 2.9, q.z); } });
  }

  // ------------------------------------------------------------ interiores
  let dentro = null; const salas = new Map(); let musica = null, estilo = 0;
  const sonido = () => { const ac = x.ac(); if (ac && !musica) musica = creaMusica(ac); return musica; };
  const abierta = () => { const h = x.hora(); return h >= 21 || h < 6.5; };
  function local_(clave, lugar, tipo) {
    let S = salas.get(clave);
    if (!S) salas.set(clave, S = tipo === 'casa' ? casa() : clave === 'main' ? salaPrincipal(x.calidad()) : clave === 'house' ? salaHouse(x.calidad()) : PROPIAS[clave]?.(x.calidad()) ?? disco(lugar.n, lugar.i + 1, x.calidad()));
    return S;
  }
  function cambiaSala(clave) { // de una sala a otra del mismo local
    funde(() => {
      if (!dentro) return; const S = local_(clave, dentro.lugar, 'disco'), e = S.desde;
      dentro.sala = S; dentro.q = { x: e.x, z: e.z, h: e.h, v: 0, phase: 0 }; dentro.baila = false; estilo = S.estilo; sim.crowd.mueve(S.s); vista.yaw = e.h; vista.pitch = .2;
    });
  }
  function entra(lugar, tipo) {
    funde(() => {
      const S = local_(tipo === 'casa' ? 'casa' : lugar.n === 'Tropical Salou' ? 'main' : lugar.n, lugar, tipo);
      dentro = { sala: S, tipo, lugar, q: { x: S.entrada.x, z: S.entrada.z, h: S.entrada.h, v: 0, phase: 0 }, baila: false };
      if (tipo === 'disco') estilo = S.estilo ?? lugar.i;
      sim.crowd.mueve(S.s); vista.yaw = S.entrada.h; vista.pitch = .2; p.v = 0; gps.faro.visible = false; document.body.classList.add('dentro');
    });
  }
  function sal() {
    if (!dentro) return;
    const q = dentro.lugar; sim.crowd.mueve(scene); dentro = null; document.body.classList.remove('dentro');
    enLaPuerta(q); vista.pitch = .18; gps.faro.visible = !!gps.dest;
  }
  function enLaPuerta(q) { // en la acera junto a la puerta, mirando calle abajo: ni pegado a ella ni con la camara dentro
    p.x = q.x - Math.sin(q.h) * .6; p.z = q.z - Math.cos(q.h) * .6;
    p.h = q.h + Math.PI / 2; if (M.inBuilding(p.x - Math.sin(p.h) * 2.5, p.z - Math.cos(p.h) * 2.5) >= 0) p.h += Math.PI;
    p.y = W.groundY(p.x, p.z); p.v = 0; p.vy = 0; vista.yaw = p.h;
  }
  function duerme(hora) { funde(() => { E.energia = 100; p.hp = 100; x.ponHora(hora); guarda(); toast('Has descansado. Partida guardada'); }); }
  function armario() {
    panel('Armario', 'Cambia de aspecto: se ve al momento', [
      ['Otro aspecto', () => { p.look = (p.look + 1 + (rnd() * 997 | 0)) % 9999; guarda(); armario(); }]]);
  }
  function toma([nombre, precio, salud, energia, alcohol]) { if (!paga(precio)) return; if (alcohol) ley.bebe(alcohol); funde(() => { p.hp = Math.min(100, p.hp + salud); E.energia = Math.min(100, E.energia + energia); guarda(); toast(nombre + ' · ¡buen provecho!'); }); }
  function usaSitio(id) {
    if (id === 'salir') funde(sal);
    else if (id.startsWith('sala:')) cambiaSala(id.slice(5));
    else if (id === 'cama') panel('Cama', 'Dormir recupera salud y energía y guarda la partida', [['Dormir hasta la mañana', () => duerme(1)], ['Dormir hasta la noche', () => duerme(3)]]);
    else if (id === 'armario') armario();
    else if (id === 'nevera') panel('Nevera', '', [['Bocadillo · 4 €', () => toma(['Bocadillo', 4, 25, 35])], ['Vaso de agua · gratis', () => toma(['Agua', 0, 0, 8])]]);
    else if (id === 'sofa') { E.energia = Math.min(100, E.energia + 8); toast('Un rato de tele en el sofá'); }
    else if (id === 'barra') panel('Barra', 'Precios del juego', BEBIDAS.map(b => [b[0] + ' · ' + b[1] + ' €', () => toma(b)]));
    else if (id === 'dj') { estilo++; toast('El DJ cambia de música'); }
  }

  // ------------------------------------------------------------ paneles de la calle
  // un encargo de cualquier empleo: ir a un punto y volver a cobrar
  function encargo(titulo, paga_, origen, hecho, desde = 200, hasta = 900) {
    if (curro) return toast('Termina antes el trabajo que tienes');
    const d = puntoCalle(origen.x, origen.z, desde, hasta); if (!d) return toast('Ahora no hay encargos');
    curro = { tipo: 'encargo', fase: 0, ...d, origen, paga: paga_, hecho, titulo }; gps.pon(d.x, d.z, d.n, p); toast(titulo + ' · en ' + d.n);
  }
  function marcaIcono(q, color, letra) {
    const t = lienzo(96, 96, c => { c.fillStyle = color; c.beginPath(); c.arc(48, 48, 42, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.font = '700 44px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letra, 48, 52); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.position.set(q.x, W.groundY(q.x, q.z) + 3.4, q.z); s.scale.set(.75, .75, 1); scene.add(s);
  }
  const eco = creaEconomia({ E, sim, p, M, W, panel, toast: m => toast(m), guarda: () => guarda(), puerta, marcaIcono, ley, hogar, hogares, portal: h => { portal(h, '#6b4428'); marca('casa', h, 3.5, 1); },
    encargo, reparar: v => x.repara(v), botar: t => botar(t) });
  function botar(t) { // el barco comprado, en el agua mas cercana al puerto de Cambrils o de Salou
    const [cx, cz] = geo(p.x < -3000 ? 41.0640 : 41.0715, p.x < -3000 ? 1.0620 : 1.1290);
    for (let r = 10; r < 500; r += 12) for (let a = 0; a < 6.28; a += .4) { const bx = cx + Math.cos(a) * r, bz = cz + Math.sin(a) * r; if (M.H(bx, bz) < -1.5) { const v = sim.vehicle('boat', t, '', bx, bz, 0); v.propio = 'b:' + t; gps.pon(bx, bz, 'Tu barco', p); return; } }
  }
  function casaFuera(h = cercana()) {
    if (!eco.abierta(h)) return;
    panel('Tu casa · ' + h.calle, '', [['Entrar', () => entra(h, 'casa')], ['Garaje (' + E.garaje.length + ')', garaje]]);
  }
  function garaje() {
    if (!E.garaje.length) return panel('Garaje', 'Aún no tienes vehículos propios. Gana dinero trabajando y cómpralos en un concesionario (están marcados en la calle).', []);
    panel('Garaje', 'El vehículo aparece junto a tu portal', E.garaje.map(t => t.startsWith('b:') ? ['Tu barco (' + t.slice(2) + '): llamar al puerto', () => botar(t.slice(2))] : ['Sacar ' + (TIENDA.find(v => v[0] === t)?.[1] || t) + (eco.eco.sinSeguro.includes(t) ? ' · sin seguro' : ''), () => eco.eco.sinSeguro.includes(t) ? toast('Paga el seguro antes de usarlo (acaba el mes con dinero)') : saca(t)]));
  }
  const fuera = new Map();
  function saca(t) {
    const viejo = fuera.get(t); if (viejo && viejo !== p.veh) { const i = sim.loose.indexOf(viejo); if (i >= 0) { sim.loose.splice(i, 1); scene.remove(viejo.mesh); } }
    const h = cercana(), nx = Math.sin(h.h), nz = Math.cos(h.h), k = E.garaje.indexOf(t);
    let vx = h.x, vz = h.z;
    for (const [a, b] of [[2.6, 2.2], [-2.6, 2.2], [5, 2.4], [-5, 2.4], [0, 3], [7.5, 2.4]].slice(k % 4)) { const cx = h.x - nx * b + nz * a, cz = h.z - nz * b - nx * a; if (M.inBuilding(cx, cz) < 0 && !sim.loose.some(v => Math.hypot(v.x - cx, v.z - cz) < 2.4)) { vx = cx; vz = cz; break; } }
    const v = sim.vehicle('car', t, CARCOL[(p.look + k) % CARCOL.length], vx, vz, h.h + Math.PI / 2); v.propio = t; v.gas = eco.eco.gas[t] ?? 100; if (eco.eco.veh[t]) x.dana(v, eco.eco.veh[t]); fuera.set(t, v); toast('Lo tienes en la puerta');
  }
  function restaurante(r) {
    panel(r.n, COCINA[r.tipo] + (r.dir ? ' · ' + r.dir : '') + ' · Local de los datos abiertos: puede haber cambiado o cerrado. Precios del juego.', [
      ...CARTA[r.tipo].map(c => [c[0] + ' · ' + c[1] + ' €', () => toma(c)]),
      ['Trabajar: repartir un pedido', () => reparto(r.n), !!curro],
      ['Trabajar de camarero: servir una mesa', () => encargo('Camarero: sirve la mesa de fuera', Math.round(9 * eco.temporada()), { ...pu(r), n: r.n }, () => {}, 9, 40), !!curro]]);
  }
  function discoFuera(d) {
    const nota = d.v ? 'Aparece en guías de ocio de 2026' : 'Solo consta en datos abiertos: puede que ya no exista';
    if (!abierta()) return panel(d.n, nota + '. En el juego abre de 21:00 a 6:30.', [['Esperar a la noche', () => funde(() => { x.ponHora(3); setTimeout(() => discoFuera(d), 150); })]]);
    panel(d.n, nota, [['Entrar · 10 €', () => { if (paga(10)) entra(d, 'disco'); }], ['Trabajar de relaciones: repartir pases', () => encargo('Relaciones: lleva los pases', Math.round(20 * eco.temporada()), { x: d.x, z: d.z, n: d.n }, () => {}, 60, 250), !!curro]]);
  }
  function paradaBus(q) {
    const P = transito.proximos(q), filas = P.map(r => {
      const txt = r.v.linea.ref + ' → ' + r.v.destino + (r.hora === null ? '' : ' · ' + hhmm(r.hora) + (r.minutos < 90 ? ' (' + Math.max(0, r.minutos) + ' min)' : ''));
      return [[txt + ' · subir 2 €', () => coge(q, r)], ['Conducirla', () => conduceBus(r.v, r.k), !!curro]];
    });
    panel('Parada ' + q.n, 'Horario real de un laborable de junio de 2026 (Generalitat). Al subir, el autobús llega enseguida para no hacerte esperar.', filas.length ? filas : [['No salen líneas desde aquí']]);
  }
  function parada(a) {
    const k = transito.andenes.indexOf(a), n = transito.andenes.length;
    const filas = [0, 1].map(j => { const D = transito.sentidos[j], kk = j ? n - 1 - k : k; if (kk >= n - 1) return null; return [[`Subir hacia ${D.destino} · 2 €`, () => coge(a, { j, k: kk })], ['Conducirlo', () => conduceTram(j, kk), !!curro]]; });
    panel('TramCamp · ' + a.n, 'Proyecto: la Generalitat prevé abrirlo a finales de 2029 y aún no existe. Posición de las paradas aproximada.', filas);
  }

  // ------------------------------------------------------------ viajes
  let esperando = null, modoPrevio = 2;
  function coge(q, r) {
    if (!paga(2)) return;
    const via = r.v ? transito.subeBus(r.v, r.k) : transito.subeTram(r.j, r.k);
    esperando = { x: q.x, z: q.z, via }; toast(r.v ? 'Tu ' + r.v.linea.ref + ' está llegando' : 'Tu tranvía está llegando');
  }
  function sube(conductor) {
    const via = transito.via, bus = via.tipo === 'bus';
    modoPrevio = vista.modo;
    p.veh = { type: bus ? 'bus' : 'tramc', ojos: bus ? (conductor ? 'bus' : 'buspas') : (conductor ? 'tramc' : 'trampas'), color: bus ? via.D.linea.color : '#0d8a6a', mesh: via.mallas[0], viaje: true };
    p.mode = 'car'; p.swim = false; document.body.dataset.via = conductor ? 'con' : 'pas';
    if (!conductor && vista.modo === 2) vista.modo = 1;
    vista.yaw = p.h = via.mallas[0].rotation.y;
  }
  function baja() {
    const s = transito.salida(); transito.deja();
    Object.assign(p, { mode: 'foot', veh: null, x: s.x, z: s.z, h: s.h, y: W.groundY(s.x, s.z), v: 0, vx: 0, vz: 0, vy: 0, pitch: 0, roll: 0 });
    vista.modo = modoPrevio; vista.yaw = s.h; delete document.body.dataset.via;
  }
  function pideBajar() {
    const via = transito.via; if (!via || via.esperando) return;
    if (via.manual) { if (via.v > 2) return toast('Frena para bajar'); baja(); fin('Turno terminado'); }
    else if (via.v < 1) baja();
    else { via.pide = true; toast('Bajas en la próxima parada'); }
  }

  // ------------------------------------------------------------ trabajos
  let curro = null;
  const fin = motivo => { curro = null; gps.quita(); if (motivo) toast(motivo); };
  function puntoCalle(cx, cz, a, b) {
    for (let i = 0; i < 80; i++) {
      const g_ = rnd() * TAU, d = a + rnd() * (b - a), r = M.nearRoad(cx + Math.cos(g_) * d, cz + Math.sin(g_) * d, 60, e => e.cls >= 3 && e.cls <= 7 && e.name > 0 && gps.util(e));
      if (r && M.urban(r.x, r.z)) { const o = r.e.hw * .6; return { x: r.x - r.dz * o, z: r.z + r.dx * o, n: M.names[r.e.name] }; }
    }
    return null;
  }
  function reparto(local) {
    const d = puntoCalle(p.x, p.z, 300, 1300); if (!d) return toast('Ahora no hay pedidos');
    const dist = Math.hypot(d.x - p.x, d.z - p.z);
    curro = { tipo: 'reparto', ...d, paga: Math.round(12 + dist / 40), limite: dist / 7 + 50, t: 0 }; gps.pon(d.x, d.z, d.n, p);
    toast('Pedido de ' + local + ': llévalo a ' + d.n);
  }
  function taxi() {
    if (p.mode !== 'car' || p.veh.viaje || esMoto(p.veh.type)) return toast('Para hacer de taxista súbete a un coche');
    if (!eco.carnet('taxi')) return toast('Necesitas la licencia de taxista (en un concesionario)');
    const d = puntoCalle(p.x, p.z, 90, 380); if (!d) return toast('Ahora no hay clientes');
    curro = { tipo: 'taxi', fase: 0, ...d, look: rnd() * 9999 | 0 }; gps.pon(d.x, d.z, 'Cliente en ' + d.n, p); toast('Un cliente te espera en ' + d.n);
  }
  function destinoTaxi() {
    const L = [...discos, ...comer].filter(q => { const d = Math.hypot((q.lx ?? q.x) - p.x, (q.lz ?? q.z) - p.z); return d > 450 && d < 2600; });
    const q = L[rnd() * L.length | 0]; if (q) { const u = q.lx !== undefined ? pu(q) : q; return { x: u.x, z: u.z, n: q.n }; }
    return puntoCalle(p.x, p.z, 500, 1800);
  }
  function conduceBus(v, k) {
    if (p.mode !== 'foot') return;
    funde(() => { transito.subeBus(v, k, true); sube(true); curro = { tipo: 'bus', paradas: 0 }; gps.quita(); toast('Recorre la línea ' + v.linea.ref + ' parando en cada parada'); });
  }
  function conduceTram(j, k) {
    if (p.mode !== 'foot') return;
    funde(() => { transito.subeTram(j, k, true); sube(true); curro = { tipo: 'tram', paradas: 0 }; gps.quita(); toast('Acelera, frena suave y para en cada andén'); });
  }
  function pasoCurro(dt) {
    if (!curro || dentro) return;
    if (curro.tipo === 'bus' || curro.tipo === 'tram') return;
    curro.t += dt;
    const d = Math.hypot(curro.x - p.x, curro.z - p.z);
    if (curro.tipo === 'reparto') {
      if (d < 10 && p.mode !== 'plane' && Math.abs(p.v) < 9) { const extra = curro.t < curro.limite ? Math.round(curro.paga * .4) : 0; cobra(curro.paga + extra, extra ? 'pedido entregado a tiempo' : 'pedido entregado'); fin(); }
    } else if (curro.tipo === 'taxi') {
      if (p.mode !== 'car' || p.veh.viaje || esMoto(p.veh.type)) { if ((curro.sin = (curro.sin || 0) + dt) > 25) fin('El cliente se ha cansado de esperar'); return; }
      curro.sin = 0;
      if (curro.fase === 0 && d < 9 && Math.abs(p.v) < 1.5) {
        const a = destinoTaxi(); if (!a) return fin('El cliente se lo ha pensado mejor');
        const dist = Math.hypot(a.x - p.x, a.z - p.z); Object.assign(curro, a, { fase: 1, paga: Math.round(8 + dist / 35) }); gps.pon(a.x, a.z, a.n, p); toast('«Lléveme a ' + a.n + ', por favor»');
      } else if (curro.fase === 1 && d < 16 && Math.abs(p.v) < 1.5) { cobra(curro.paga, 'carrera de taxi'); curro = null; gps.quita(); setTimeout(() => { if (!curro && p.mode === 'car' && !p.veh.viaje) taxi(); }, 4000); }
    }
  }
  function textoCurro() {
    const via = transito.via;
    if (via && !via.esperando) {
      const k = Math.min(via.k, via.S.length - 1), falta = Math.max(0, via.S[k] - via.s), sig = via.nombres[k];
      return (via.tipo === 'bus' ? 'Línea ' + via.D.linea.ref : 'TramCamp') + ' · ' + (via.manual ? 'para en ' : 'próxima: ') + sig + ' · ' + metros(falta);
    }
    if (esperando) return 'Esperando en la parada…';
    if (!curro) return '';
    const d = metros(Math.hypot(curro.x - p.x, curro.z - p.z));
    if (curro.tipo === 'encargo') return curro.titulo + ' · ' + (curro.fase ? 'volver' : curro.n) + ' · ' + d;
    if (curro.tipo === 'reparto') return 'Reparto a ' + curro.n + ' · ' + d + ' · ' + (curro.t < curro.limite ? 'prima si llegas en ' + Math.ceil(curro.limite - curro.t) + ' s' : 'sin prima');
    return (curro.fase ? 'Taxi a ' : 'Recoge al cliente en ') + curro.n + ' · ' + d;
  }
  $('objX').onclick = () => { const via = transito.via; if (esperando) { transito.deja(); esperando = null; cobra(2, 'billete devuelto'); } else if (via && !via.esperando) pideBajar(); else fin('Trabajo cancelado'); };
  // taxi como pasajero: recorre la ruta del GPS de verdad y se paga al llegar o al bajar
  let carrera = null;
  function pideTaxi() {
    if (p.mode !== 'foot' || dentro || estrellas) return toast('Ahora no puedes pedir un taxi');
    if (!gps.dest) return toast('Marca antes tu destino en el mapa');
    const q = gps.cerca(p.x, p.z), R = q && gps.calcula(q.x, q.z); if (!R || R.xy.length < 4) return toast('No hay ruta por carretera');
    let largo = 0; for (let i = 2; i < R.xy.length; i += 2) largo += Math.hypot(R.xy[i] - R.xy[i - 2], R.xy[i + 1] - R.xy[i - 1]);
    const tarifa = Math.round(4 + largo / 250); if (E.dinero < tarifa) return toast('La carrera cuesta ' + tarifa + ' € y no te llega');
    const mesh = sim.mesh(geoVeh('sedan', '#f4f5f2', 1), null, 1);
    carrera = { xy: R.xy, k: 0, x: R.xy[0], z: R.xy[1], mesh, tarifa }; modoPrevio = vista.modo; if (vista.modo === 2) vista.modo = 1;
    p.veh = { type: 'sedan', color: '#f4f5f2', mesh, viaje: true }; p.mode = 'car'; toast('Taxi: ' + tarifa + ' € · toca «Menú» y «Trabajos» para bajar');
  }
  function bajaTaxi(llegado) {
    const c = carrera; carrera = null; E.dinero -= c.tarifa; scene.remove(c.mesh); guarda();
    const x_ = c.x + Math.cos(p.h) * 2, z_ = c.z - Math.sin(p.h) * 2; Object.assign(p, { mode: 'foot', veh: null, x: x_, z: z_, y: W.groundY(x_, z_), v: 0, vx: 0, vz: 0 }); vista.modo = modoPrevio; if (llegado) gps.quita(); toast((llegado ? 'Has llegado' : 'Te bajas aquí') + ' · ' + c.tarifa + ' €');
  }
  function pasoTaxi(dt) {
    const c = carrera, r = c.xy, n = r.length / 2; let h = p.h, resto = 12 * dt;
    while (resto > 0 && c.k < n - 1) { const bx = r[2 * c.k + 2], bz = r[2 * c.k + 3], d = Math.hypot(bx - c.x, bz - c.z); if (d <= resto) { c.x = bx; c.z = bz; c.k++; resto -= d; } else { h = Math.atan2(bx - c.x, bz - c.z); c.x += (bx - c.x) / d * resto; c.z += (bz - c.z) / d * resto; resto = 0; } }
    const giro = Math.atan2(Math.sin(h - p.h), Math.cos(h - p.h)) * Math.min(1, dt * 4); p.h += giro; vista.yaw += giro;
    Object.assign(p, { x: c.x, z: c.z, y: W.groundY(c.x, c.z), v: 12 }); c.mesh.position.set(c.x, p.y + .05, c.z); c.mesh.rotation.y = p.h;
    if (c.k >= n - 1) bajaTaxi(true);
  }
  function trabajos() {
    const mas = (L, f) => L.reduce((a, b) => f(b) < f(a) ? b : a);
    const hacia = (q, n) => { if (dentro) sal(); gps.pon(q.x, q.z, n, p); toast('Marcado en el GPS: ' + n); };
    panel('Trabajos', 'Tienes ' + E.dinero + ' €', [
      carrera ? ['Bajar del taxi', () => bajaTaxi(false)] : ['Pedir un taxi hasta el destino del mapa', pideTaxi],
      ['Socorrista: turno en la playa', () => { let q = null; for (let r = 40; r < 1200 && !q; r += 40) for (let a = 0; a < 6.28 && !q; a += .5) { const x_ = p.x + Math.cos(a) * r, z_ = p.z + Math.sin(a) * r; if (M.playa(x_, z_) && M.H(x_, z_) > .3) q = { x: x_, z: z_, n: 'tu torre' }; } if (!q) return toast('No hay playa cerca'); encargo('Socorrista: vigilar la orilla', Math.round(30 * eco.temporada()), q, () => {}, 20, 90); }, !!curro],
      ['Taxi (súbete a un coche)', taxi, !!curro],
      ['Reparto: ir a un restaurante', () => { const r = mas(comer, c => Math.hypot(c.lx - p.x, c.lz - p.z)); hacia(pu(r), r.n); }],
      ['Conducir un autobús: ir a una parada', () => { const q = mas(transito.paradas, c => Math.hypot(c.x - p.x, c.z - p.z)); hacia(q, 'Parada ' + q.n); }],
      ['Conducir el tranvía: ir a un andén', () => { const a = mas(transito.andenes, c => Math.hypot(c.x - p.x, c.z - p.z)); hacia(a, 'Tranvía ' + a.n); }],
      ['Ir a casa', () => hacia(cercana(), 'Tu casa')],
      ['Cómo se juega', ayuda]]);
  }
  const ayuda = () => panel('Cómo se juega', 'Sin historia: ciudad abierta. Empiezas en una habitación alquilada en el Carrer de Barcelona. Hay inmobiliarias, concesionarios, bancos, talleres y gasolineras en sus sitios; cada 30 minutos de juego pagas los recibos del mes. Gana dinero repartiendo, de taxista o conduciendo el bus y el tranvía. Gástalo en restaurantes, discotecas y vehículos. Si atropellas o disparas a alguien, la policía te perseguirá:  Fachadas con foto: Mapillary (' + AUTORES.join(', ') + '), CC BY-SA 4.0. Policía: las patrullas están siempre en su zona y acuden desde donde estén. Para escapar, que no te vean un rato; después se acuerdan de tu cara y tu vehículo durante diez minutos (cambiarte de ropa ayuda). Hay controles en el Karting, la plaza de Europa y salidas de autopista: para o tendrás problemas.', []);

  // ------------------------------------------------------------ policia
  let estrellas = 0, preso = 0, sirena = null;
  const nombrePueblo = q => q.n.replace('Policia Local de ', '');
  // coches aparcados junto a cada comisaria; llevarse uno es delito
  const aparcados = [];
  for (const q of Object.values(POLI)) {
    const nx = Math.sin(q.h), nz = Math.cos(q.h); let puestos_ = 0;
    for (const [a, b] of [[4.5, 2.2], [-4.5, 2.2], [9.5, 2.4], [-9.5, 2.4], [14, 2.4], [-14, 2.4]]) {
      const cx = q.x - nx * b + nz * a, cz = q.z - nz * b - nx * a; if (puestos_ > 1 || M.inBuilding(cx, cz) >= 0) continue;
      const v = sim.vehicle('car', 'suv', '#f4f6f8', cx, cz, q.h + Math.PI / 2); patrulla(v.mesh, nombrePueblo(q)); aparcados.push(v); puestos_++;
    }
  }
  // un delito solo llega a la policia si un agente lo ve o un testigo llama al 112
  let cargos = null;
  function delito(n = 1, o = {}) {
    let dato = o.avisado;
    if (!dato) { const r = pers.delito(n, o); if (!r.ya) { if (r.llama) toast('Alguien está llamando al 112'); return; } dato = r.dato; }
    const antes = estrellas; estrellas = Math.min(3, estrellas + n);
    cargos = cargos || []; cargos.push(dato.clave || 'delito' + Math.min(3, n));
    pers.avisa({ x: dato.x, z: dato.z, h: dato.h });
    if (estrellas > antes) toast((o.avisado ? 'Han avisado a la policía ' : '¡La policía te busca! ') + '★'.repeat(estrellas));
  }
  const ficha = creaFicha(E, p, () => guarda());
  const pers = creaPersecucion({ scene, M, W, sim, p, gps, patrulla, geoVeh, toast: m => toast(m), ficha, delito: (n, o) => delito(n, o), multa: () => multa(), control: () => controlTrafico() }), polis = pers.coches;
  function controlTrafico() {
    if (ficha.conocido()) { toast('Te han reconocido en el control'); estrellas = 1; return multa(); }
    if (!E.puntos) return toast(ley.sanciona('sinpuntos'));
    const a = ley.alcoholemia();
    if (a) { toast('Control de alcoholemia: ' + E.alcohol.toFixed(2).replace('.', ',') + ' mg/l. ' + ley.sanciona(a)); if (p.veh) { sim.exit(true); toast('Vehículo inmovilizado'); } }
    else toast('Documentación y alcoholemia en regla. Puede seguir');
  }
  function limpia() { estrellas = 0; preso = 0; cargos = null; pers.calma(); if (sirena) { sirena.g.gain.value = 0; } }
  function pasoPolicia(dt, T) {
    if (p.veh && aparcados.includes(p.veh)) { aparcados.splice(aparcados.indexOf(p.veh), 1); delito(2, { visto: true }); }
    ley.paso(dt); juegoEnMarcha = true; eco.paso(dt);
    if (p.veh?.propio && p.veh.dano) eco.eco.veh[p.veh.propio] = p.veh.dano;
    pasoEncargo(); conduciendoSinPermiso(dt);
    const { cerca, escapado } = pers.paso(dt, T, { estrellas, dentro, noche: x.hora() >= 22 || x.hora() < 6 });
    if (estrellas) {
      if (escapado) { ficha.apunta(); limpia(); toast('Has despistado a la policía, pero se acuerdan de tu cara'); }
    }
    const ac = x.ac();
    if (ac && estrellas) {
      if (!sirena) { const o = ac.createOscillator(), gn = ac.createGain(); o.type = 'triangle'; gn.gain.value = 0; o.connect(gn).connect(ac.destination); o.start(); sirena = { o, g: gn }; }
      sirena.o.frequency.value = 680 + 260 * (Math.sin(T * 7) > 0); sirena.g.gain.value = dentro ? 0 : Math.max(0, 1 - cerca / 160) * .09;
    }
  }
  // conducir sin carnet: si te ve un agente, denuncia
  let sinPermiso = 0;
  function conduciendoSinPermiso(dt) {
    sinPermiso -= dt; const v = p.veh; if (sinPermiso > 0 || estrellas || !v) return;
    const falta = p.mode === 'car' ? (v.type === 'patin' ? null : esMoto(v.type) ? 'moto' : 'coche') : p.mode === 'boat' ? 'barco' : p.mode === 'plane' ? 'avion' : null;
    if (!falta || eco.carnet(falta) || v.viaje || Math.abs(p.v) < 3) return;
    sinPermiso = 5; if (pers.coches.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 18)) { sinPermiso = 180; delito(1, { visto: true, clave: 'sinpermiso' }); toast('Conducías sin carnet'); }
  }
  function pasoEncargo() {
    if (curro?.tipo !== 'encargo' || Math.hypot(curro.x - p.x, curro.z - p.z) > 8) return;
    if (!curro.fase) { Object.assign(curro, { fase: 1, x: curro.origen.x, z: curro.origen.z }); gps.pon(curro.x, curro.z, curro.origen.n, p); toast('Hecho. Vuelve a cobrar'); }
    else { const c = curro; curro = null; gps.quita(); c.hecho(); cobra(c.paga, c.titulo.split(':')[0]); }
  }
  function multa() {
    // lo leve es una multa en el sitio; lo grave acaba en la comisaria de los Mossos
    const L = cargos || ['delito1'], grave = L.some(c => c.startsWith('delito') && c !== 'delito1'), textos = [...new Set(L)].map(c => ley.sanciona(c));
    ficha.borra(); limpia(); guarda();
    const q = grave ? mossos : comisaria(); funde(() => { aCasa(q); toast('Detenido. ' + textos.join(' · ') + ' · Sales de ' + q.n); });
  }
  function interrumpe() { // antes de saltar a otro sitio
    if (dentro) sal(); if (transito.via) { if (!transito.via.esperando) baja(); else transito.deja(); } esperando = null; if (curro && (curro.tipo === 'bus' || curro.tipo === 'tram')) curro = null;
  }
  function aCasa(h = cercana()) { interrumpe(); if (p.veh) sim.exit(true); x.viaja(h.x, h.z); enLaPuerta(h); vista.pitch = .12; }
  function alHospital() { const q = centro(), n = Math.min(E.dinero, 30); E.dinero -= n; limpia(); guarda(); aCasa(q); toast('Te han atendido en ' + q.n + (n ? ' · ' + n + ' €' : '')); }

  // ------------------------------------------------------------ boton de accion
  function contexto() {
    if (dentro) {
      const S = dentro.sala, q = dentro.q;
      for (const s of S.sitios) if (Math.hypot(q.x - s.x, q.z - s.z) < s.r) return [s.n, () => usaSitio(s.id)];
      if (S.pista && q.x > S.pista[0] && q.x < S.pista[2] && q.z > S.pista[1] && q.z < S.pista[3]) return [dentro.baila ? 'Parar' : 'Bailar', () => { dentro.baila = !dentro.baila; }];
      return null;
    }
    const via = transito.via;
    if (via && !via.esperando) return [via.manual ? 'Dejar turno' : via.pide ? 'Parada pedida' : via.v < 1 ? 'Bajar' : 'Pedir parada', pideBajar];
    if (p.mode !== 'foot' || p.down) return null;
    let mejor = null, md = 1e9; const prueba = (d, max, et, fn) => { if (d < max && d < md) { md = d; mejor = [et, fn]; } }, a = q => Math.hypot(q.x - p.x, q.z - p.z);
    for (const h of hogares) prueba(a(h), 3, 'Tu casa', () => casaFuera(h));
    eco.contexto(prueba, a);
    for (const d of discos) if (Math.abs(d.x - p.x) < 5 && Math.abs(d.z - p.z) < 5) prueba(a(d), 4, 'Discoteca', () => discoFuera(d));
    for (const r of cercanos.slice(0, 8)) prueba(a(pu(r)) + .4, 3.6, 'Restaurante', () => restaurante(r));
    for (const q of transito.paradas) if (Math.abs(q.x - p.x) < 5 && Math.abs(q.z - p.z) < 5) prueba(a(q), 3.6, 'Parada bus', () => paradaBus(q));
    for (const t of transito.andenes) if (Math.abs(t.x - p.x) < 20 && Math.abs(t.z - p.z) < 20) { const dx = p.x - t.x, dz = p.z - t.z, fx = Math.sin(t.h), fz = Math.cos(t.h); if (Math.abs(dx * fx + dz * fz) < 17 && Math.abs(dx * fz - dz * fx) < 7) prueba(2, 3, 'Tranvía', () => parada(t)); }
    return mejor;
  }
  let actual = null;
  toque('bAct', () => actual?.[1]());
  $('bJobs').onclick = () => { $('menu').classList.add('hide'); trabajos(); };

  // ------------------------------------------------------------ cada fotograma
  let lento = 0, locales = 0, sinEnergia = false;
  let ahora = 0;
  sim.extras = C => { if (!dentro) pers.dibuja(C); if (!dentro && Math.hypot(p.x - 801, p.z - 497) < 90) tropical.gente(C, ahora * 2, W.uNight.value); if (curro?.tipo === 'taxi' && curro.fase === 0 && !dentro) C.add(curro.x, W.groundY(curro.x, curro.z), curro.z, Math.atan2(p.x - curro.x, p.z - curro.z), 0, 0, curro.look, 0, 0, 0, Math.hypot(p.x - curro.x, p.z - curro.z) < 60 ? 1 : 0); };

  return {
    hogar, hogares, discos, comer, E,
    get dentro() { return dentro; }, get estrellas() { return estrellas; }, get viajando() { return !!transito.via && !transito.via.esperando; },
    ley, eco, sitiosControl: () => pers.sitiosDelTurno(Math.floor(Date.now() / 270000)).map(s => s.nombre + " " + Math.round(s.x) + "," + Math.round(s.z)), get agentes() { return pers.agentes; }, get llamadas() { return pers.pendientes; }, get patrullas() { return polis; }, pasoPolicia: (dt, T) => pasoPolicia(dt, T), get controles() { return pers.controles; }, get salidas() { return pers.salidas; }, delito, interrumpe, aCasa, alHospital, puestos, comisaria, centro, multa, trabajos, ayuda, guarda, accion: () => actual?.[1](),
    // antes de la fisica: energia y viajes; devuelve true si el jugador va en transporte o esta dentro
    paso(dt, T, inp) {
      if (carrera) { pasoTaxi(dt); return true; }
      const corre = p.mode === 'foot' && inp.run && p.v > 3;
      E.energia = Math.max(0, E.energia - dt * (corre ? .3 : p.mode === 'foot' && p.v > .3 ? .07 : .02));
      if (E.energia <= 0) { inp.run = false; if (!sinEnergia) { sinEnergia = true; toast('Sin energía: come algo o duerme en casa'); } } else if (E.energia > 8) sinEnergia = false;
      const via = transito.via;
      if (via) {
        const r = transito.avanza(dt, inp);
        if (via.esperando) {
          if (r.suceso === 'llega') { const q = esperando; esperando = null; if (q && p.mode === 'foot' && !dentro && Math.hypot(p.x - q.x, p.z - q.z) < 25) { via.esperando = false; sube(false); } else { transito.deja(); toast('Se te ha escapado'); } }
        } else {
          p.x = r.x; p.z = r.z; p.y = r.y; p.h = r.h; p.v = via.v; p.pitch = p.roll = 0;
          if (r.suceso === 'parada') { if (via.manual) { if (curro) curro.paradas++; cobra(via.tipo === 'bus' ? 5 : 9, 'parada servida'); } else if (via.pide) baja(); else toast(via.nombres[Math.min(via.k, via.nombres.length - 1)]); }
          else if (r.suceso === 'pasada') toast('Te has saltado la parada');
          else if (r.suceso === 'fin') { const manual = via.manual, n = curro?.paradas || 0; baja(); if (manual) { curro = null; if (n > 2) cobra(25, 'línea completada'); else toast('Fin de línea'); } else toast('Fin de línea'); }
          if (transito.via) return true;
        }
      }
      pasoCurro(dt);
      return !!dentro;
    },
    despues(dt, T) {
      if ((locales -= dt) < 0) { locales = .8; repasaLocales(); }
      ahora = T; if (!dentro && Math.hypot(p.x - 801, p.z - 497) < 400) tropical.anima(T, W.uNight.value); if (!dentro && Math.hypot(p.x - 486, p.z + 58) < 400) flash.anima(T, W.uNight.value); if (!dentro && Math.hypot(p.x - 612, p.z - 461) < 400) kiss.anima(T, W.uNight.value); if (!dentro) for (const d of discos) if (d.frente && Math.abs(d.x - p.x) < 400 && Math.abs(d.z - p.z) < 400) d.frente.anima(W.uNight.value);
      pasoPolicia(dt, T);
      const m = sonido();
      if (m) {
        if (dentro?.tipo === 'disco') m.pon(estilo, 1, false);
        else { let d = 1e9, k = 0; if (!dentro && abierta()) for (const q of discos) { const u = Math.hypot(q.x - p.x, q.z - p.z); if (u < d) { d = u; k = q.i; } } if (d < 40) m.pon(k, (1 - d / 40) * .8, true); else m.calla(); }
        m.tick();
      }
      if ((lento -= dt) < 0) {
        lento = .15; actual = contexto(); const b = $('bAct'); b.classList.toggle('hide', !actual); if (actual) b.textContent = actual[0];
        const t = textoCurro(), o = $('obj'); o.classList.toggle('hide', !t || !!dentro); if (t) $('objT').textContent = t;
        $('money').textContent = E.dinero + ' €'; $('stars').textContent = '★'.repeat(estrellas); $('en').style.width = E.energia + '%';
      }
    },
    // ---------------------------------------- dentro de un local
    pinta(dt, T, inp, pares) {
      const S = dentro.sala, q = dentro.q;
      andaDentro(S, q, dt, inp, vista.yaw, angDiff);
      if (q.v > .3) dentro.baila = false;
      const golpe = musica && dentro.tipo === 'disco' ? musica.golpe(T) : T * 2; S.anima(dt, T, golpe);
      const C = sim.crowd; C.begin(q.x, q.z);
      if (vista.modo !== 2) C.add(q.x, 0, q.z, q.h, q.phase, q.v, p.look, 0, 0, 0, 0, 0, dentro.baila ? golpe : null);
      for (const n of S.gente) C.add(n.x, n.y || 0, n.z, n.h, 0, 0, n.look, 0, 0, 0, 0, 0, n.baila ? golpe + n.fase : null);
      for (const o of pares) if (o.dentro === S.clave) C.add(o.ix, 0, o.iz, o.ih, o.iphase, o.iv, o.look, 0, 0, 0, 0, 0, o.baila ? golpe : null);
      C.end(); miraDentro(S, camera, q, vista.yaw, vista.pitch, vista.modo === 2);
      return S.s;
    },
    red() { return dentro ? { in: dentro.sala.clave.slice(0, 40), ix: +dentro.q.x.toFixed(2), iz: +dentro.q.z.toFixed(2), ih: +dentro.q.h.toFixed(2), bl: dentro.baila ? 1 : 0 } : null; },
    // ---------------------------------------- mapas
    mapaMundo(g_, m) { transito.dibujaMapa(g_, m); },
    mapaIconos(g_, at, m, px, texto, W_, H_) {
      const punto = (q, col, r, nombre) => { const [i, j] = at(q.x, q.z); if (i < -20 || j < -20 || i > W_ + 20 || j > H_ + 20) return; g_.fillStyle = col; g_.strokeStyle = '#fff'; g_.lineWidth = 1.5 * px; g_.beginPath(); g_.arc(i, j, r * px, 0, 7); g_.fill(); g_.stroke(); if (nombre) texto(nombre, i, j + (r + 8) * px, 11, col); };
      if (m > 1.1) for (const r of comer) punto({ x: r.lx, z: r.lz }, '#1d8f5a', 4, m > 3.2 ? r.n : '');
      if (m > .09) for (const d of discos) punto(d, '#8a2fc0', 5, m > .7 ? d.n : '');
      if (m > .7) for (const a of transito.andenes) { const [i, j] = at(a.x, a.z); texto(a.n, i, j - 11 * px, 11, '#0d6a53'); }
      for (const h of hogares) punto(h, '#e0762a', 8, 'Tu casa');
      for (const c of polis) if (Math.hypot(c.x - p.x, c.z - p.z) < 250) punto(c, c.modo === 'patrulla' || c.modo === 'control' ? '#2f7bff' : Date.now() % 500 < 250 ? '#2f7bff' : '#ff3040', 4.5, '');
      for (const q of puestos) punto(q, q.tipo === 'policia' ? '#1d4fd0' : '#d8323c', 7, m > .5 ? q.n : '');
    },
  };
}
