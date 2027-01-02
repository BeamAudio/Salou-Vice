// Lo que engancha: nivel, retos, eventos en vivo compartidos, contratos, sorpresas de la calle y album de monumentos.
// Las reglas estan en src/progreso.js; aqui se ponen en el mundo.
import * as THREE from 'three';
import { HITOS } from '../hitos.js';
import { ahoraS, ahoraMs } from '../core/reloj.js';
import { azar } from '../core/semilla.js';
import { LUGARES, TIPOS, CONDICION, VENTAJAS, evento, clasifica, premio, semilla, nivelDe, xpPara, tituloDe, retosDe, dia, racha, multRacha, contratos } from '../progreso.js';

const $ = id => document.getElementById(id), rnd = () => azar.flujo('aventura')(), TAU = Math.PI * 2;
const MINIMO = { plaza: 40, fuegos: 40, billetes: 60 }; // puntos para cobrar: pasar por alli no basta
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), reloj = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), metros = d => d < 950 ? Math.round(d / 5) * 5 + ' m' : (d / 1000).toFixed(1) + ' km';

export function creaAventura(jg, net) {
  const { scene, M, W, sim, p, gps, toast, cobra, panel, x } = jg;
  const P = () => { const q = jg.E.eco.prog ||= {}; q.xp ??= 0; q.album ||= []; q.rec ||= {}; q.racha ??= 0; q.hechos ||= []; const d = dia(ahoraMs()); if (q.dia !== d) { q.dia = d; q.va = {}; q.pagados = []; q.manos = []; } return q; };
  const nivel = () => nivelDe(P().xp), libre = () => !jg.curro && !jg.carrera && !jg.transito.via && !jg.vida.servicio && !mision && !sorpresa && !jg.estrellas && p.mode !== 'plane' && !p.down;
  const gente = () => [...net.peers.values()].filter(q => q.to && !q.dentro), cerca = r => gente().some(q => dist(q, p) < r);

  // ------------------------------------------------------------ experiencia y retos
  function gana(xp, por) {
    const q = P(), a = nivelDe(q.xp); q.xp += Math.round(xp * (cerca(60) ? 1.25 : 1)); const b = nivelDe(q.xp); // en compañia se aprende mas
    if (b > a) {
      const eur = 30 + b * 12; cobra(eur, 'nivel ' + b); x.rotulo?.('NIVEL ' + b, tituloDe(b), 'azul'); const v = VENTAJAS.find(v => v[0] > a && v[0] <= b); if (v) setTimeout(() => toast('Nueva ventaja: ' + v[1]), 2800); ventajas();
    } else if (por) toast(`+${xp} exp · ${por}`);
    jg.guarda(); pinta();
  }
  function suma(k, n = 1) {
    const q = P(); q.va[k] = (q.va[k] || 0) + n;
    for (const [c, t, cuanto, xp, eur] of retosDe(q.dia)) if (c === k && q.va[k] >= cuanto && !q.pagados.includes(c)) {
      q.pagados.push(c); if (q.pagados.length === 3) { q.racha = racha(q.ultimo, q.dia, q.racha); q.ultimo = q.dia; }
      const m = multRacha(q.racha); cobra(Math.round(eur * m), 'reto: ' + t); gana(Math.round(xp * m));
      if (q.pagados.length === 3) setTimeout(() => x.rotulo?.('RETOS CUMPLIDOS', `${q.racha} ${q.racha === 1 ? 'día' : 'días seguidos'} · vuelve mañana y pagan más`, 'azul'), 1500);
    }
  }
  const ventajas = () => { const n = nivel(); jg.fondo = n >= 5 ? .7 : 1; sim.agarre.maña = n >= 15 ? 2 : 1; };
  function pinta() { const q = P(), n = nivelDe(q.xp), a = xpPara(n), b = xpPara(n + 1); $('nivelN').textContent = 'Nv ' + n; $('nivelB').style.width = Math.round((q.xp - a) / (b - a) * 100) + '%'; }

  // ------------------------------------------------------------ marcas en el mundo
  const GEO = { luz: new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), aro: new THREE.RingGeometry(.94, 1, 40).rotateX(-Math.PI / 2), billete: new THREE.PlaneGeometry(.5, .25) };
  function baliza(x0, z0, color, r = 3, alto = 14) {
    const g = new THREE.Group(), y = W.groundY(x0, z0), m = o => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, opacity: o });
    const luz = new THREE.Mesh(GEO.luz, m(.16)), aro = new THREE.Mesh(GEO.aro, m(.9)); luz.scale.set(r, alto, r); luz.position.y = alto / 2; aro.scale.set(r, 1, r); aro.position.y = .25; g.add(luz, aro); g.position.set(x0, y, z0); scene.add(g);
    return { x: x0, z: z0, r, quita() { scene.remove(g); luz.material.dispose(); aro.material.dispose(); }, ve(v) { g.visible = v; } };
  }
  const enCalle = (cx, cz, r, e_ = e => e.cls >= 3 && e.cls <= 7) => { const q = M.nearRoad(cx, cz, r, e_); return q && { x: q.x - q.dz * q.e.hw * .5, z: q.z + q.dx * q.e.hw * .5, n: M.names[q.e.name] || 'la calle', dx: q.dx, dz: q.dz, e: q.e }; };
  const sitioLejos = (c, a, d, fn = rnd) => { for (let i = 0; i < 14; i++) { const t = a + i * .45, l = d * (1 - i * .03), q = enCalle(c.x + Math.cos(t) * l, c.z + Math.sin(t) * l, 70, e => e.cls >= 3 && e.cls <= 7 && gps.util(e)); if (q && M.H(q.x, q.z) > .3) return q; } return null; };
  const lugar = i => { const [x0, z0] = jg.geo(LUGARES[i][1], LUGARES[i][2]); return enCalle(x0, z0, 160) || { x: x0, z: z0 }; };

  // ------------------------------------------------------------ eventos en vivo
  let ev = null, avisoK = -1, pts = 0, dentroEv = false, tic = 0;
  const billetes = new THREE.InstancedMesh(GEO.billete, new THREE.MeshBasicMaterial({ color: '#7ee08a', side: THREE.DoubleSide, toneMapped: false }), 24); billetes.visible = false; billetes.frustumCulled = false; scene.add(billetes);
  const _o = new THREE.Object3D();
  function monta(e) {
    const c = lugar(e.lugar), r = semilla(e.k + 77); ev = { ...e, c, r, marcas: [], t0: null, paso: 0, mejor: 0 }; pts = 0; dentroEv = false;
    if (e.tipo === 'plaza') ev.marcas.push(baliza(c.x, c.z, '#ffd45e', TIPOS.plaza.r, 9));
    if (e.tipo === 'fuegos') { ev.cielo = creaFuegos(c); }
    if (e.tipo === 'tesoro') { const t = sitioLejos(c, r() * TAU, 60 + r() * 130, r) || c; ev.oculto = t; }
    if (e.tipo === 'carrera') { ev.ruta = []; let a = r() * TAU, q = c; for (let i = 0; i < 6; i++) { a += .7 + r() * .6; q = sitioLejos({ x: c.x + Math.cos(a) * 190, z: c.z + Math.sin(a) * 190 }, r() * TAU, 20 + r() * 60, r) || q; ev.ruta.push(q); } ev.marcas.push(baliza(c.x, c.z, '#ff5b4d', 5)); }
    if (e.tipo === 'coche') { const q = sitioLejos(c, r() * TAU, 330 + r() * 260, r); ev.donde = q; ev.marcas.push(baliza(c.x, c.z, '#f2c21a', 5)); }
    if (e.tipo === 'billetes') tanda(0);
  }
  function tanda(n) {
    const r = semilla(ev.k * 9 + n); ev.tanda = n; ev.bill = [];
    for (let i = 0; i < 24; i++) { let q = null; for (let k = 0; k < 8 && !q; k++) { const a = r() * TAU, d = 6 + r() * 46, x0 = ev.c.x + Math.cos(a) * d, z0 = ev.c.z + Math.sin(a) * d; if (M.inBuilding(x0, z0) < 0 && M.H(x0, z0) > .2) q = { x: x0, z: z0, y: W.groundY(x0, z0) + .8 }; } if (q) ev.bill.push(q); }
    billetes.visible = true;
  }
  function desmonta() { if (!ev) return; for (const b of ev.marcas) b.quita(); ev.cielo?.quita(); billetes.visible = false; if (ev.coche && ev.coche !== p.veh) { const i = sim.loose.indexOf(ev.coche); if (i >= 0) { sim.loose.splice(i, 1); scene.remove(ev.coche.mesh); } } ev = null; }
  const tabla = () => clasifica([{ id: net.myId, n: 'Tú', pts: Math.round(pts) }, ...[...net.peers.values()].filter(q => Array.isArray(q.to?.ev) && q.to.ev[0] === ev?.k).map(q => ({ id: q.id, n: q.name || 'Jugador', pts: +q.to.ev[1] || 0 }))]);
  function acaba() {
    const T = tabla(), i = T.findIndex(q => q.n === 'Tú'), n = TIPOS[ev.tipo].n, tipo = ev.tipo;
    if (i >= 0 && pts < (MINIMO[tipo] || 1)) toast(`${n}: has estado muy poco rato para llevarte premio`);
    else if (i >= 0) {
      const r = premio(i, T.length, nivel()), q = P(); cobra(r.eur, n); gana(r.xp); suma('evento'); if (i < 3) suma('podio'); const rec = Math.round(pts) > (q.rec[tipo] || 0); if (rec) q.rec[tipo] = Math.round(pts);
      x.rotulo?.(T.length > 1 ? `${i + 1}.º DE ${T.length}` : '¡CONSEGUIDO!', `${n} · ${Math.round(pts)} puntos${rec ? ' · tu récord' : ''}`, i === 0 ? 'azul' : 'rojo');
      if (T.length > 1 && i === 0) jg.noticias?.publica('Sociedad', `Un vecino gana «${n}» ante ${T.length - 1} rivales`, { silencio: true });
    }
    desmonta();
  }
  function pasoEvento(dt, T) {
    const e = evento(ahoraS());
    if (ev && ev.k !== e.k || ev && !e.abierto) acaba();
    if (!ev && e.abierto && e.queda > 20) { monta(e); if (avisoK !== e.k) { avisoK = e.k; toast(`📣 ${TIPOS[e.tipo].n} en ${LUGARES[e.lugar][0]} · pulsa K`); } }
    if (!ev) return; ev.queda = e.queda;
    const d = dist(p, ev.c), R = TIPOS[ev.tipo].r, antes = dentroEv; dentroEv = pts > 0 || d < Math.max(70, R + 10); if (dentroEv && !antes) toast(TIPOS[ev.tipo].n + ': ' + TIPOS[ev.tipo].d);
    if (p.down || jg.dentro) return;
    if (ev.tipo === 'plaza' || ev.tipo === 'fuegos') { if (d < R && p.mode !== 'plane') pts += dt * (gente().some(q => dist(q, ev.c) < R) ? 2 : 1); ev.cielo?.paso(dt, d); }
    else if (ev.tipo === 'billetes') {
      const n = Math.floor(e.va / 60); if (n !== ev.tanda) tanda(n);
      let k = 0; for (const b of ev.bill) { if (b.ya) continue; if (Math.abs(b.x - p.x) < 1.5 && Math.abs(b.z - p.z) < 1.5) { b.ya = true; pts += 10; jg.E.dinero += 2; continue; } _o.position.set(b.x, b.y + Math.sin(T * 2 + b.x) * .15, b.z); _o.rotation.set(.3, T * 2 + b.z, 0); _o.updateMatrix(); billetes.setMatrixAt(k++, _o.matrix); } billetes.count = k; billetes.instanceMatrix.needsUpdate = true;
    } else if (ev.tipo === 'tesoro') {
      const q = dist(p, ev.oculto); ev.temp = q < 8 ? '¡Te quemas!' : q < 25 ? 'Caliente' : q < 60 ? 'Templado' : q < 130 ? 'Frío' : 'Helado'; if (q < 2.5 && !pts && p.mode === 'foot') { pts = Math.round(1000 - e.va * 2); cobra(40, 'el tesoro'); toast('¡Has encontrado el tesoro!'); }
    } else if (ev.tipo === 'carrera' && ev.t0 !== null) {
      ev.t0 += dt; const q = ev.ruta[ev.paso]; if (dist(p, q) < (p.mode === 'foot' ? 7 : 11)) { ev.paso++; ev.meta?.quita(); ev.marcas = ev.marcas.filter(b => b !== ev.meta); ev.meta = null; if (ev.paso >= 6) { const n = Math.max(50, Math.round(1200 - ev.t0 * 5)); toast(`Meta en ${reloj(ev.t0)}${n > pts ? ' · tu mejor vuelta' : ''}`); pts = Math.max(pts, n); ev.t0 = null; gps.quita(); ev.marcas[0]?.ve(true); } else control(); }
    } else if (ev.tipo === 'coche' && ev.donde) {
      if (!ev.coche && dist(p, ev.donde) < 220) { ev.coche = sim.vehicle('car', 'sport', '#f2c21a', ev.donde.x, ev.donde.z, Math.atan2(ev.donde.dx, ev.donde.dz)); ev.coche.privado = true; } // cada uno el de su encargo
      if (ev.coche && p.veh === ev.coche) { if (!ev.sube) { ev.sube = true; gps.pon(ev.c.x, ev.c.z, 'Entrega el deportivo', p); toast('¡Es este! Tráelo sin destrozarlo'); } if (d < 11 && Math.abs(p.v) < 6 && !pts) { pts = Math.max(100, Math.round(1100 - e.va * 2 - (ev.coche.dano || 0) * 500)); sim.exit(true); const c = ev.coche, i = sim.loose.indexOf(c); if (i >= 0) { sim.loose.splice(i, 1); scene.remove(c.mesh); } ev.coche = null; ev.donde = null; toast('Entregado'); } }
    }
  }
  function control() { const q = ev.ruta[ev.paso]; ev.meta = baliza(q.x, q.z, '#3fd0ff', 6, 18); ev.marcas.push(ev.meta); gps.pon(q.x, q.z, `Control ${ev.paso + 1} de 6`, p); }
  const textoEv = () => {
    if (!ev || !dentroEv) return ''; const T = tabla(), i = T.findIndex(q => q.n === 'Tú'), pos = T.length > 1 && i >= 0 ? ` · ${i + 1}.º de ${T.length}` : '', q = `${TIPOS[ev.tipo].n} · ${reloj(ev.queda)}`;
    if (ev.tipo === 'carrera') return ev.t0 !== null ? `Control ${ev.paso + 1}/6 · ${reloj(ev.t0)}${pos}` : q + (pts ? ` · ${Math.round(pts)} pts${pos} · repite si quieres` : ' · ve a la baliza roja'); if (ev.tipo === 'tesoro') return q + (pts ? ` · ¡tuyo!${pos}` : ' · ' + ev.temp); if (ev.tipo === 'coche') return q + (pts ? ` · entregado${pos}` : ev.sube ? ' · llévalo a la baliza' : ' · deportivo amarillo, ' + metros(dist(p, ev.donde || ev.c)));
    return `${q} · ${Math.round(pts)} pts${pos}`;
  };
  // fuegos artificiales: cuatro palmeras de chispas que se reutilizan
  function creaFuegos(c) {
    const N = 90, L = Array.from({ length: 4 }, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, t: 9, v: Array.from({ length: N }, (_, i) => { const u = 1 - 2 * (i + .5) / N, a = i * 2.39996, s = Math.sqrt(1 - u * u); return [Math.cos(a) * s, u, Math.sin(a) * s]; }) }; }); let espera = 0, k = 0;
    return { quita() { for (const f of L) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); } }, paso(dt, d) {
      if (d > 900) return; if ((espera -= dt) < 0) { espera = .5 + rnd() * .9; const f = L[k++ % 4]; f.t = 0; f.o = [c.x + (rnd() - .5) * 90, 55 + rnd() * 35, c.z + 90 + rnd() * 50]; f.r = 16 + rnd() * 12; f.m.material.color.setHSL(rnd(), 1, .62); f.m.visible = true; }
      for (const f of L) { if (f.t > 2.2) { f.m.visible = false; continue; } f.t += dt; const a = f.m.geometry.attributes.position, e = 1 - Math.exp(-f.t * 2.4); f.v.forEach((v, i) => a.setXYZ(i, f.o[0] + v[0] * f.r * e, f.o[1] + v[1] * f.r * e - f.t * f.t * 3, f.o[2] + v[2] * f.r * e)); a.needsUpdate = true; f.m.material.opacity = Math.max(0, 1 - f.t / 2.2); }
    } };
  }

  // ------------------------------------------------------------ contratos
  let mision = null;
  const puedeCon = c => c === 'noche' ? !(x.hora() >= 21 || x.hora() < 6) && 'Ese es de noche: vuelve después de las nueve' : null;
  function acepta(c) {
    if (!libre()) return toast('Termina antes lo que tienes entre manos'); for (const q of c.cond) { const no = puedeCon(q); if (no) return toast(no); }
    const a = enCalle(p.x, p.z, 200) || p, R = []; let q = a; for (let i = 0; i <= c.paradas; i++) { q = sitioLejos(q, c.giro + i * 1.3, i ? c.lejos / c.paradas : 90); if (!q) return toast('Por aquí no hay nada: prueba en otra zona'); R.push(q); }
    let largo = 0; for (let i = 1; i < R.length; i++) largo += dist(R[i], R[i - 1]); mision = { c, R, i: 0, t: c.cond.includes('tiempo') ? 45 + largo / 6.5 : null, dano: 0, m: null }; sigue(); toast(`${c.cliente}: «Recoge ${c.cosa}»`);
  }
  function sigue() { mision.m?.quita(); const q = mision.R[mision.i]; mision.m = baliza(q.x, q.z, '#b77dff', 4); gps.pon(q.x, q.z, mision.i ? 'Entrega' : 'Recogida', p); }
  function falla(por) { mision.m?.quita(); mision = null; gps.quita(); toast('Contrato perdido: ' + por); }
  function pasoMision(dt) {
    const m = mision, C = m.c.cond; if (p.down) return falla('has acabado en el hospital');
    if (m.i > 0) { if (m.t !== null && (m.t -= dt) < 0) return falla('se acabó el tiempo'); if (C.includes('limpio') && jg.estrellas) return falla('te busca la policía'); if (C.includes('fragil') && p.veh) { const d = p.veh.dano || 0; if (m.veh === p.veh && d > m.dano + .02) return falla('se ha roto ' + m.c.cosa); m.veh = p.veh; m.dano = d; } }
    if (dist(p, m.R[m.i]) > 5.5 || Math.abs(p.v) > 9) return; const t = p.mode === 'car' ? p.veh?.type : '';
    if (C.includes('moto') && t !== 'moto' && t !== 'vespa') return avisa('Hay que venir en moto o vespa'); if (C.includes('bici') && t !== 'bici') return avisa('Hay que venir en bicicleta');
    m.i++; if (m.i < m.R.length) { sigue(); return toast(m.i === 1 ? 'Lo tienes. ¡A repartir!' : `Parada ${m.i - 1} de ${m.c.paradas}`); }
    m.m.quita(); mision = null; gps.quita(); P().hechos = [...P().hechos.slice(-20), m.c.id]; const k = nivel() >= 10 ? 1.15 : 1; cobra(Math.round(m.c.eur * k + (m.t ? Math.min(25, m.t * .5) : 0)), 'contrato ' + '★'.repeat(m.c.est)); gana(m.c.xp); suma('contrato');
  }
  let callado = 0; const avisa = t => { if (callado > 0) return; callado = 4; toast(t); };
  const textoMision = () => { const m = mision; return `${'★'.repeat(m.c.est)} ${m.i ? 'Entrega' : 'Recoge'}: ${m.c.cosa} · ${metros(dist(p, m.R[m.i]))}${m.t !== null && m.i ? ' · ' + reloj(Math.max(0, m.t)) : ''}${m.c.cond.filter(c => c !== 'tiempo').map(c => ' · ' + CONDICION[c]).join('')}`; };

  // ------------------------------------------------------------ sorpresas de la calle
  let sorpresa = null, prox = 70 + rnd() * 60;
  const transeunte = (a, b) => sim.peds.find(c => !c.down && !c.fijo && !c.sit && !c.beach && !c.sujeta && !c.dueno && !c.delito && dist(c, p) > a && dist(c, p) < b);
  const SORPRESAS = {
    ladron() { const c = transeunte(8, 30); if (!c) return null; c.ladron = true; c.susto = 60; c.huye = Math.atan2(c.x - p.x, c.z - p.z); x.dice?.(c, '¡Ja! ¡Hasta luego!'); toast('¡Un tirón! Tumba al ladrón: empújalo corriendo o dale un puñetazo');
      return { t: 50, que: c, texto: () => `¡Al ladrón! · ${metros(dist(c, p))}`, paso() { c.susto = Math.max(c.susto || 0, 2); if (c.down || c.muneco) { c.ladron = false; return [35, 55, 'Has recuperado el bolso']; } if (!sim.peds.includes(c)) return 'Se ha escapado'; }, fin() { c.ladron = false; c.susto = Math.min(c.susto || 0, 3); } }; },
    cartera() { const a = rnd() * TAU, q = enCalle(p.x + Math.cos(a) * 22, p.z + Math.sin(a) * 22, 30); if (!q) return null; const b = baliza(q.x, q.z, '#ffe08a', 1, 4), poli = jg.comisaria(), eur = 25 + Math.floor(rnd() * 50); let m = null; toast('Hay una cartera en el suelo, ahí mismo');
      return { t: 240, que: q, texto: () => m ? `Devuelve la cartera en ${poli.n || 'la comisaría'} · ${metros(dist(poli, p))}` : `Una cartera en el suelo · ${metros(dist(q, p))}`, accion: () => !m && dist(q, p) < 3 && ['Coger la cartera', () => panel('Una cartera', `Dentro hay ${eur} € y un carné`, [['Llevarla a la comisaría (experiencia y recompensa)', () => { b.quita(); m = true; gps.pon(poli.x, poli.z, 'Comisaría', p); }], [`Quedarte los ${eur} €`, () => { b.quita(); cobra(eur, 'una cartera ajena'); sorpresa = null; prox = 120; if (rnd() < .35) jg.delito?.(1, { visto: true }); }]])], paso() { if (m && dist(poli, p) < 7) { gps.quita(); return [Math.round(eur * .6) + 15, 80, 'Gracias por devolverla']; } }, fin() { if (!m) b.quita(); else gps.quita(); } }; },
    apuesta() { const c = transeunte(3, 16); if (!c || p.mode === 'boat') return null; const q = sitioLejos(p, rnd() * TAU, p.mode === 'foot' ? 130 : 420); if (!q) return null; const d = dist(q, p), s = Math.round(p.mode === 'foot' ? d / 3.6 : d / 8 + 8), b = baliza(q.x, q.z, '#ff8ad4', 4); c.quieto = 3; x.dice?.(c, `¿A que no llegas a ${q.n} en ${s} segundos?`); gps.pon(q.x, q.z, 'La apuesta', p); toast(`Apuesta: llega a ${q.n} en ${s} s`);
      return { t: s, que: q, texto: () => `Apuesta: ${q.n} · ${metros(dist(q, p))}`, paso() { if (dist(q, p) < 6) return [25 + Math.round(s * .4), 50, '¡Apuesta ganada!']; }, fin() { b.quita(); gps.quita(); } }; },
    turista() {
      const c = transeunte(4, 18); if (!c || p.mode !== 'foot') return null;
      const cand = SITIOS.filter(s => { const d = dist(s, p); return d > 65 && d < 420; });
      if (!cand.length) return null;
      const s = cand[Math.floor(rnd() * cand.length)], b = baliza(s.x, s.z, '#5eead4', 5);
      c.quieto = 4; c.gesto = .5; x.dice?.(c, `Perdona, ¿me enseñas dónde está ${s.n}?`);
      gps.pon(s.x, s.z, s.n, p); toast(`Un turista busca ${s.n}: acércate para señalárselo`);
      return { t: 180, que: s, texto: () => `Guía al turista: ${s.n} · ${metros(dist(s, p))}`, paso() { if (dist(s, p) < 12) return [30, 60, '¡Gracias por indicar ' + s.n + '!']; }, fin() { b.quita(); gps.quita(); } };
    },
  };
  function pasoSorpresa(dt) {
    if (!sorpresa) { if (!libre() || dentroEv || p.mode === 'boat') return; if ((prox -= dt) > 0) return; const K = Object.keys(SORPRESAS); sorpresa = SORPRESAS[K[Math.floor(rnd() * K.length)]](); prox = sorpresa ? 130 + rnd() * 120 : 12; return; }
    const s = sorpresa, r = s.paso(); s.t -= dt; const mal = typeof r === 'string' ? r : p.down ? 'Otra vez será' : s.t < 0 ? 'Se acabó el tiempo' : null;
    if (Array.isArray(r)) { s.fin(); sorpresa = null; cobra(r[0], r[2]); gana(r[1]); suma('sorpresa'); } else if (mal) { s.fin(); sorpresa = null; toast(mal); }
  }

  // ------------------------------------------------------------ album de monumentos y chocar los cinco
  const SITIOS = HITOS.filter(h => h.n && h.o).map(h => ({ n: h.n, x: h.o[0], z: h.o[1] }));
  function album() { for (const s of SITIOS) if (Math.abs(s.x - p.x) < 42 && Math.abs(s.z - p.z) < 42 && !P().album.includes(s.n)) { P().album.push(s.n); gana(45); suma('sitio'); x.rotulo?.(s.n.toUpperCase(), `Álbum: ${P().album.length} de ${SITIOS.length}`, 'azul'); if (P().album.length === SITIOS.length) cobra(1500, 'álbum completo'); return; } }
  let mano = ['', 0]; const vistas = new Map();
  function choca(q) { mano = [q.id, mano[1] + 1]; chocado(q); }
  function chocado(q) { const L = P().manos, n = q.name || 'Jugador'; toast('✋ ¡Chócala, ' + n + '!'); p.aim = .25; if (L.includes(n)) return; L.push(n); gana(40); suma('choca'); }
  function manos() { for (const q of net.peers.values()) { const c = q.to?.ch; if (!Array.isArray(c)) continue; const v = vistas.get(q.id); vistas.set(q.id, c[1]); if (v !== undefined && v !== c[1] && c[0] === net.myId && dist(q, p) < 6) chocado(q); } }

  // ------------------------------------------------------------ el panel (K)
  const ir = (q, n) => () => { gps.pon(q.x, q.z, n, p); toast('Ruta marcada: ' + n); };
  function abre() {
    const q = P(), n = nivelDe(q.xp), e = evento(ahoraS()), sig = VENTAJAS.find(v => v[0] > n), R = retosDe(q.dia), on = gente().length;
    panel(`Nivel ${n} · ${tituloDe(n)}`, `${q.xp - xpPara(n)} de ${xpPara(n + 1) - xpPara(n)} exp${sig ? ` · Nivel ${sig[0]}: ${sig[1]}` : ''}`, [
      e.abierto && ev ? [`📣 EN VIVO · ${TIPOS[e.tipo].n} en ${LUGARES[e.lugar][0]} · quedan ${reloj(e.queda)}`, ir(ev.c, TIPOS[e.tipo].n)] : [`📣 Próximo evento: ${TIPOS[evento(ahoraS() + e.proximo + 1).tipo].n} en ${reloj(e.proximo)}`, () => { toast('Te avisaremos cuando empiece'); }],
      ev && pts > 0 && ['🏁 Clasificación en directo', () => panel(TIPOS[ev.tipo].n, 'Ahora mismo', tabla().map((t, i) => [`${i + 1}.º ${t.n} · ${t.pts} puntos`, abre]))],
      ['📜 Contratos', tablon], [`✅ Retos de hoy: ${q.pagados.length} de 3${q.racha ? ` · racha de ${q.racha}` : ''}`, () => panel('Retos de hoy', q.racha ? `Racha: ${q.racha} días · premio ×${multRacha(q.racha).toFixed(1)}` : 'Cumple los tres para empezar una racha', R.map(([k, t, c, xp, eur]) => [`${q.pagados.includes(k) ? '✔ ' : ''}${t} · ${Math.min(c, Math.floor(q.va[k] || 0))}/${c} · ${xp} exp y ${eur} €`, abre]))],
      [`🏛 Álbum de la Costa Daurada: ${q.album.length} de ${SITIOS.length}`, () => { const F = SITIOS.filter(s => !q.album.includes(s.n)).sort((a, b) => dist(a, p) - dist(b, p)); panel('Álbum', `${q.album.length} de ${SITIOS.length} monumentos`, [...F.slice(0, 6).map(s => [`? Un sitio sin descubrir · ${metros(dist(s, p))}`, ir(s, 'Algo por descubrir')]), ...q.album.slice(-8).map(s => ['✔ ' + s, abre])]); }],
      [`🏠 Casas: tienes ${jg.eco.eco.casas.filter(c => c.regimen !== 'alquiler').length} · ir a la inmobiliaria más cercana`, () => { const s = jg.eco.inmobiliaria(); ir(s, s.n)(); }],
      [`👥 Jugadores en línea: ${on}`, () => panel('En línea', on ? 'Cerca de otros ganas un 25 % más de experiencia' : 'Ahora estás solo. Comparte la página y jugad juntos', gente().sort((a, b) => (+b.to.lv || 1) - (+a.to.lv || 1)).slice(0, 14).map(o => [`${o.name || 'Jugador'} · Nv ${+o.to.lv || 1} · ${metros(dist(o, p))}`, ir(o, o.name || 'Jugador')]))],
    ]);
  }
  function tablon() { panel('Contratos', 'Cambian cada 10 minutos', contratos(ahoraS(), nivel()).map(c => { const ya = P().hechos.includes(c.id); return [`${'★'.repeat(c.est)} ${c.cliente}: ${c.cosa}${c.cond.length ? ' · ' + c.cond.map(q => CONDICION[q]).join(', ') : ''} · ${c.eur} € y ${c.xp} exp${ya ? ' · hecho' : c.bloqueado ? ` · nivel ${c.est === 2 ? 3 : 8}` : ''}`, () => acepta(c), ya || c.bloqueado]; })); }

  // ------------------------------------------------------------ cada paso
  const antes = { x: p.x, z: p.z }; let estr = 0; ventajas(); pinta();
  $('nivel').onclick = abre;
  $('objX').addEventListener('click', e => { if (mision) { e.stopImmediatePropagation(); falla('lo has dejado'); } else if (sorpresa) { e.stopImmediatePropagation(); sorpresa.fin(); sorpresa = null; } else if (ev?.t0 != null) { e.stopImmediatePropagation(); ev.t0 = null; ev.meta?.quita(); ev.marcas = ev.marcas.filter(b => b !== ev.meta); gps.quita(); } }, true);
  return {
    abre, suma, gana, nivel, tabla, get evento() { return ev; }, get mision() { return mision; }, get sorpresa() { return sorpresa; }, acepta, fuerza: k => { sorpresa?.fin(); sorpresa = SORPRESAS[k](); return !!sorpresa; },
    red: () => ({ lv: nivel(), ...(ev && pts > 0 ? { ev: [ev.k, Math.round(pts)] } : {}), ...(mano[1] ? { ch: mano } : {}) }),
    texto: () => ev?.t0 != null ? textoEv() : mision ? textoMision() : sorpresa ? sorpresa.texto() + (sorpresa.t < 100 ? ' · ' + reloj(Math.max(0, sorpresa.t)) : '') : textoEv(),
    contexto(prueba) {
      const a = sorpresa?.accion?.(); if (a) prueba(.5, 9, a[0], a[1]);
      if (ev?.tipo === 'carrera' && ev.t0 === null && dist(p, ev.c) < 9) prueba(1, 9, 'Empezar la carrera', () => { ev.t0 = 0; ev.paso = 0; ev.marcas[0]?.ve(false); control(); });
      if (p.mode === 'foot') for (const q of gente()) if (q.m === 0 && !q.pa && dist(q, p) < 2.4) { prueba(1.2, 9, 'Chocar los cinco con ' + (q.name || 'Jugador'), () => choca(q)); break; }
    },
    get carreraEnCoche() { return ev?.tipo === 'carrera' && ev.t0 === null && dist(p, ev.c) < 9; },
    paso(dt, T) {
      callado -= dt; pasoEvento(dt, T); if (mision) pasoMision(dt); pasoSorpresa(dt);
      const d = Math.hypot(p.x - antes.x, p.z - antes.z); antes.x = p.x; antes.z = p.z; if (d > 0 && d < 3) { const k = p.mode === 'car' ? p.veh?.type === 'bici' ? 'bici' : 'km' : p.mode === 'foot' && !p.swim ? 'andar' : null; if (k) { const q = P(); q.va[k] = (q.va[k] || 0) + d; } }
      if ((tic -= dt) < 0) { tic = .5; album(); manos(); for (const k of ['km', 'andar', 'bici']) suma(k, 0); if (estr && !jg.estrellas && jg.huido) { suma('escapa'); gana(35); } jg.huido = false; estr = jg.estrellas; }
    },
    mapa(punto) { if (ev) punto(ev.c, '#e0392b', 8, TIPOS[ev.tipo].n); if (mision) punto(mision.R[mision.i], '#8a4fe0', 7, 'Contrato'); },
  };
}
