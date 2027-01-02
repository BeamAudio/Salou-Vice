// Sitios del juego: puertas, casas, comisarias y centros de salud, y sus marcas en la calle.
// Lo que viene del resto del juego llega en jg (ver creaJuego en ../juego.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PUEBLO } from '../pueblo.js';
import { casa, disco, lienzo } from '../interior.js';
import { fachadaTropical } from '../tropical.js';
import { fachadaFlash } from '../flash.js';
import { fachadaKiss, KISS_PUERTA } from '../kiss.js';
import { fachadas } from '../fachadas.js';
import { municipio } from '../persecucion.js';
import { fotofachadas } from '../fotofachada.js';
import { part } from '../models.js';
import { POLI_SALOU, MOSSOS, delante } from '../hitos_sitios.js';
import { frente } from '../ocio/restaurantes.js';

export function creaLugares(jg) {
  // ------------------------------------------------------------ puertas: del punto del local a la fachada que da a la calle
  jg.M.puertas = [];
  function puerta(px, pz) { const q = puerta_(px, pz); jg.M.puertas.push(q); return q; }
  function puerta_(px, pz) {
    const r = jg.M.nearRoad(px, pz, 70, e => e.cls >= 2 && e.cls <= 11); if (!r) return { x: px, z: pz, h: 0, pared: null };
    let dx = px - r.x, dz = pz - r.z; const L = Math.hypot(dx, dz); if (L < .5) { dx = -r.dz; dz = r.dx; } else { dx /= L; dz /= L; }
    let pared = null;
    for (let s = r.e.hw + .4; s < Math.max(L, r.e.hw) + 14; s += .35) if (jg.M.inBuilding(r.x + dx * s, r.z + dz * s) >= 0) { pared = s; break; }
    const s = pared !== null ? Math.max(r.e.hw * .5, pared - 1) : Math.min(Math.max(L, r.e.hw + .8), r.e.hw + 6);
    return { x: r.x + dx * s, z: r.z + dz * s, h: Math.atan2(dx, dz), pared: pared === null ? null : { x: r.x + dx * pared, z: r.z + dz * pared } };
  }
  function buscaCasa() { // un portal en el Carrer de Barcelona, en un edificio alto y sin tienda debajo
    const [ox, oz] = jg.geo(41.07665, 1.13125), C = [];
    for (const e of jg.M.E) { if (!e.name || !/carrer de barcelona/i.test(jg.M.names[e.name])) continue; for (let s = 2; s < e.len; s += 4) { const q = jg.M.at(e, s), d = Math.hypot(q.x - ox, q.z - oz); if (d < 260) C.push({ e, q: { x: q.x, z: q.z, dx: q.dx, dz: q.dz }, d }); } }
    C.sort((a, b) => a.d - b.d);
    for (const exige of [true, false]) for (const { e, q } of C) for (const lado of [1, -1]) {
      const nx = -q.dz * lado, nz = q.dx * lado;
      for (let t = e.hw * .5; t < e.hw + 14; t += .3) {
        const i = jg.M.inBuilding(q.x + nx * t, q.z + nz * t); if (i < 0) continue;
        if (exige && (jg.M.shops.has(i) || jg.M.bTop(i) - jg.M.H(q.x, q.z) < 8 || t < 2.4)) break;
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
    policia: icono('#1d4ed8', c => { c.beginPath(); c.moveTo(48, 22); c.lineTo(70, 31); c.lineTo(67, 54); c.quadraticCurveTo(48, 72, 48, 74); c.quadraticCurveTo(48, 72, 29, 54); c.lineTo(26, 31); c.closePath(); c.fill(); c.fillStyle = '#1d4ed8'; c.beginPath(); c.arc(48, 46, 9, 0, 7); c.fill(); }),
    salud: icono('#0f8b6d', c => { c.fillRect(41, 24, 14, 48); c.fillRect(24, 41, 48, 14); }),
  };
  const marca = (tipo, q, alto = 3.1, tam = .8) => { const s = new THREE.Sprite(IC[tipo] || IC.casa); s.position.set(q.x, jg.W.groundY(q.x, q.z) + alto, q.z); s.scale.set(tam, tam, 1); jg.scene.add(s); return s; };
  const lam = new THREE.MeshLambertMaterial({ vertexColors: true });
  function portal(q, color) { // hoja de puerta con marco, pegada a la fachada
    if (!q.pared) return null;
    const m = new THREE.Mesh(mergeGeometries([part(new THREE.BoxGeometry(1.7, 2.65, .1), '#3a3d42', 0, 1.32, 0), part(new THREE.BoxGeometry(1.36, 2.4, .14), color, 0, 1.2, 0), part(new THREE.BoxGeometry(.04, 2.4, .16), '#22252a', 0, 1.2, 0), part(new THREE.BoxGeometry(.05, .5, .2), '#d8c27a', .14, 1.15, 0), part(new THREE.BoxGeometry(.05, .5, .2), '#d8c27a', -.14, 1.15, 0), part(new THREE.BoxGeometry(2.0, .12, .7), '#2a2d31', 0, 2.82, -.2)]), lam);
    m.position.set(q.pared.x - Math.sin(q.h) * .12, jg.W.groundY(q.x, q.z), q.pared.z - Math.cos(q.h) * .12); m.rotation.y = q.h; jg.scene.add(m); return m;
  }
  hogar.n = 'Salou'; hogar.calle = 'Carrer de Barcelona';
  function casaCerca(n, lat, lon) { // un portal junto al centro de cada pueblo
    const [cx, cz] = jg.geo(lat, lon);
    for (let r = 20; r <= 600; r += 20) for (let k = 0; k < 16; k++) {
      const q = puerta(cx + Math.cos(k / 16 * 6.283) * r, cz + Math.sin(k / 16 * 6.283) * r); if (!q.pared) continue;
      const i = jg.M.inBuilding(q.pared.x + Math.sin(q.h) * .3, q.pared.z + Math.cos(q.h) * .3); if (i < 0 || jg.M.bld.b[i] / 4 < 6 || jg.M.hito.has(i)) continue;
      const via = jg.M.nearRoad(q.x, q.z, 30, e => !!e.name);
      return { ...q, n, calle: via ? jg.M.names[via.e.name] : n };
    }
    return null;
  }
  const hogares = [hogar, ...[['Cambrils', 41.0668, 1.0605], ['Vilafortuny', 41.0700, 1.0945], ['Cap Salou', 41.0622, 1.1690], ['La Pineda', 41.0772, 1.1830]].map(q => casaCerca(...q)).filter(Boolean)];
  for (const h of hogares) { portal(h, '#6b4428'); marca('casa', h, 3.5, 1); }
  // ---- comisarias y centros de salud reales (datos abiertos y web del Ajuntament de Vila-seca)
  const cartelPuesto = {};
  const puestoGeo = new THREE.PlaneGeometry(3.4, .64);
  const puesto = (tipo, n, calle, lat, lon, real) => { const q = { ...(real ? delante(real) : puerta(...jg.geo(lat, lon))), tipo, n, calle }; if (real) { jg.M.puertas.push(q); marca(tipo, q, 5.6, .8); return q; } portal(q, tipo === 'policia' ? '#1d3f7a' : '#dfe8ee'); marca(tipo, q, 4.4, .8);
    const mat = cartelPuesto[tipo] ||= new THREE.MeshBasicMaterial({ map: lienzo(512, 96, g => { g.fillStyle = tipo === 'policia' ? '#14336e' : '#f2f6f8'; g.fillRect(0, 0, 512, 96); g.fillStyle = tipo === 'policia' ? '#fff' : '#0a5ea8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 50px system-ui,sans-serif'; g.fillText(tipo === 'policia' ? 'POLICIA LOCAL' : '✚ CENTRE DE SALUT', 256, 51, 490); }), side: THREE.DoubleSide });
    const m = new THREE.Mesh(puestoGeo, mat); m.position.set(q.x + Math.sin(q.h) * .55, jg.W.groundY(q.x, q.z) + 3.15, q.z + Math.cos(q.h) * .55); m.rotation.y = q.h + Math.PI; jg.scene.add(m); return q; };
  const POLI = { Salou: puesto('policia', 'Policia Local de Salou', 'Carrer del Llobregat, 1', 41.08109, 1.13366, POLI_SALOU), Cambrils: puesto('policia', 'Policia Local de Cambrils', "Plaça de l'Ajuntament, 4", 41.0711, 1.05754), 'Vila-seca': puesto('policia', 'Policia Local de Vila-seca', 'Carrer de Sant Antoni, 19', 41.11045, 1.14485) };
  const SALUD = { Salou: puesto('salud', 'CAP Salou', "Carrer de l'Arquitecte Ubach, 9B", 41.08369, 1.13315), Cambrils: puesto('salud', 'CAP Cambrils', 'Cambrils', 41.07009, 1.05713), 'La Pineda': puesto('salud', 'Consultori Mèdic de la Pineda', "Carrer d'Alfredo Kraus, 18", 41.0785, 1.1814) };
  // comisaria de los Mossos de Salou y Vila-seca, en la calle Salvador Espriu
  const mossos = puesto('policia', "Mossos d'Esquadra", 'Carrer de Salvador Espriu', 0, 0, MOSSOS);
  const puestos = [mossos, ...Object.values(POLI), ...Object.values(SALUD)];
  // de donde salen los servicios: ambulancias de los centros de salud, gruas de la policia local y bomberos del parque de Cambrils (Carrer de les Ferreries con Indústria, poligono Belianes)
  const fuego = jg.geo(41.07735, 1.04068); jg.sim.bases = { ambulancia: Object.values(SALUD), grua: Object.values(POLI), bomberos: [{ n: 'Parc de Bombers de Cambrils', x: fuego[0], z: fuego[1] }], policia: Object.entries(POLI).map(([pueblo, q]) => ({ pueblo, n: q.n, x: q.x, z: q.z })), mossos: [{ pueblo: null, n: mossos.n, x: mossos.x, z: mossos.z }] };
  // cada pueblo va a lo suyo; el que no tiene, a lo de su municipio
  const zona = () => { const lon = jg.p.x / 83916.68 + 1.14, lat = 41.0765 - jg.p.z / 111132; return lon < 1.117 ? 'Cambrils' : lat > 41.095 ? 'Vila-seca' : lon > 1.170 ? 'La Pineda' : 'Salou'; };
  const comisaria = () => POLI[zona() === 'La Pineda' ? 'Vila-seca' : zona()], centro = () => SALUD[zona() === 'Vila-seca' ? 'Salou' : zona()];
  const cercana = () => hogares.reduce((a, b) => Math.hypot(b.x - jg.p.x, b.z - jg.p.z) < Math.hypot(a.x - jg.p.x, a.z - jg.p.z) ? b : a);
  // Tropical tiene fachada y salas propias, hechas sobre sus fotos; su puerta va en la torre de Carles Buïgas, 39
  const tropical = fachadaTropical(jg.scene, jg.M), flash = fachadaFlash(jg.scene, jg.M), kiss = fachadaKiss(jg.scene, jg.M, jg.W);
  const discos = PUEBLO.lugares.discos.map(([n, , lx, lz, v], i) => {
    if (n === 'Tropical Salou') { const d = { n, v, i, propia: true, x: 801.3, z: 498.3, h: 2.756, pared: { x: 801.68, z: 497.35 } }; d.marca = marca('disco', d, 3.1, .6); return d; }
    if (n === 'Flash Back') { const d = { n, v, i, propia: true, x: 485.4, z: -67.65, h: 1.541, pared: { x: 486.45, z: -67.6 } }; d.marca = marca('disco', d, 4.6, .8); return d; }
    if (n === 'Kiss Dance Club') { const d = { n, v, i, propia: true, ...KISS_PUERTA }; d.marca = marca('disco', d, 5.6, .7); return d; }
    return { n, v, i, ...puerta(lx, lz) };
  });
  // los demas locales: su frente, su puerta y su marcador
  const frentes = fachadas(jg.scene, jg.M, jg.W, discos.filter(d => !d.propia));
  jg.M.clubs = new Map();
  for (const d of discos) {
    const q = frentes[d.n]; if (!q) continue;
    const i = d.pared ? jg.M.inBuilding(d.pared.x + Math.sin(d.h) * .2, d.pared.z + Math.cos(d.h) * .2) : -1;
    Object.assign(d, q.puerta); d.frente = q; d.marca = marca('disco', d, q.altura, .7);
    if (i >= 0) jg.M.clubs.set(i, [...(jg.M.clubs.get(i) || []), { x: q.x, z: q.z, r: q.ancho / 2 + 1 }]);
  }
  fotofachadas(jg.scene, jg.M, jg.W);
  jg.sim.fiesta = discos;   // donde se junta la gente de noche
  const comer = [...PUEBLO.lugares.comer, ['La Morera de Pablo & Ester', 'mediterranea', -658, -431, 'Carrer de Berenguer de Palou, 10']].map(([n, tipo, lx, lz, dir], i) => ({ n, tipo, dir, i, lx, lz }));
  jg.sim.lugares = { comer, puerta: q => pu(q) };
  const pu = r => r.pu || (r.pu = puerta(r.lx, r.lz));
  // el frente de cada restaurante se levanta al acercarse, uno por repaso, y se quita al alejarse
  const frentesR = new Map();
  function repasaFrentes(cercanos) {
    for (const [r, g] of frentesR) if (Math.hypot(r.lx - jg.p.x, r.lz - jg.p.z) > 170) { if (g) { jg.scene.remove(g); g.traverse(o => { if (o.userData?.shared) { if (!o.isInstancedMesh) o.geometry?.dispose(); return; } o.geometry?.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); } frentesR.delete(r); }
    // La Morera va primero y con su tramo de acera para ella: a menos de 10 m no se levanta el frente de ningun otro
    const mo = comer[comer.length - 1];
    for (const r of cercanos.includes(mo) ? [mo, ...cercanos.filter(o => o !== mo)] : cercanos) { if (frentesR.has(r)) continue; const q = pu(r), i = q.pared ? jg.M.inBuilding(q.pared.x + Math.sin(q.h) * .4, q.pared.z + Math.cos(q.h) * .4) : -1; if (i < 0 || jg.M.hito.has(i) || r !== mo && Math.hypot(pu(mo).x - q.x, pu(mo).z - q.z) < 10 || [...frentesR].some(([o, g]) => g && Math.hypot(pu(o).x - q.x, pu(o).z - q.z) < 5.5)) { frentesR.set(r, null); continue; } const g = frente(r, q, jg.W, jg.M); jg.scene.add(g); frentesR.set(r, g); return; }
  }
  const globos = Array.from({ length: 16 }, () => { const s = new THREE.Sprite(IC.comer); s.scale.set(.55, .55, 1); s.visible = false; jg.scene.add(s); return s; });

  // el tramo de fachada de La Morera es suyo: ahi no se pinta el rotulo ni el toldo del local que trae la finca
  { const q = pu(comer[comer.length - 1]); if (q.pared) for (const t of [-4, 0, 4]) { const x = q.pared.x + Math.cos(q.h) * t, z = q.pared.z - Math.sin(q.h) * t, i = jg.M.inBuilding(x + Math.sin(q.h) * .4, z + Math.cos(q.h) * .4); if (i >= 0) jg.M.clubs.set(i, [...(jg.M.clubs.get(i) || []), { x: q.pared.x, z: q.pared.z, r: 6.5 }]); } }
  return { puerta, hogar, marca, portal, hogares, POLI, mossos, puestos, comisaria, centro, cercana, tropical, flash, kiss, discos, comer, pu, globos, repasaFrentes };
}
