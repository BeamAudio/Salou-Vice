// Ocio que se juega: karting con tandas y carreras, motos de agua con circuito de boyas, bolera, atracciones y vestibulo del cine.
// Lo que viene del resto del juego llega en jg (ver creaJuego en ../juego.js). Las marcas se guardan en la partida (eco.ocio).
import * as THREE from 'three';
import { creaKarting, KARTING, PISTA, rapidez } from '../ocio/karting.js';
import { creaParque, aguaParque } from '../ocio/parque.js';
import { salaBolera, vestibuloCine } from '../ocio/salas.js';
import { puntua, estadoBolos, coloca, paso as pasoBolos, RB } from '../ocio/bolos.js';
import { geoKart } from '../ocio/kart.js';
import { BOLERA, CINE, delante } from '../hitos_sitios.js';
import { mate, Piezas, rotulo } from '../ocio/piezas.js';

const $ = id => document.getElementById(id);
const crono = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const COLES = ['#1f5fc0', '#f0b81c', '#2f9b57', '#e8e8e4', '#7a3fc0'], NOMBRES = ['Núria', 'Pau', 'Ainhoa', 'Marc', 'Júlia'];
export const MOTOS_AGUA = { x: -700.5, z: 303, salida: [-742, 392], h: -.44 };
// circuito de boyas mar adentro, frente al espigon
export const BOYAS = [[-760, 430], [-700, 480], [-620, 455], [-545, 500], [-470, 450], [-520, 560], [-610, 590], [-700, 575], [-790, 520], [-800, 450]];

export function creaOcio(jg) {
  const { scene, M, W, sim, p, E, toast, cobra, paga, panel } = jg;
  const marcas = () => { const e = jg.eco.eco; return e.ocio ||= {}; };
  const hud = document.createElement('div'); hud.id = 'ocio'; hud.className = 'hide'; document.body.append(hud);
  const pinta = (grande, resto) => { hud.classList.remove('hide'); const t = grande + '\n' + resto; if (hud.dataset.t !== t) { hud.dataset.t = t; hud.textContent = ''; const b = document.createElement('b'); b.textContent = grande; hud.append(b, resto); } };
  const cierraHud = () => hud.classList.add('hide');
  const karting = creaKarting(scene, M, W), parque = creaParque(scene, M, W);
  // ------------------------------------------------------------ sitios
  const S = (tipo, n, x, z, icono, color, r = 3.4) => { const y = W.groundY(x, z); jg.marcaIcono({ x, z }, color, icono); return { tipo, n, x, z, y, r }; };
  const sitios = [
    S('kart', 'Karting Salou', KARTING.entrada.x, KARTING.entrada.z, '🏁', '#c8202a', 4),
    S('moto', 'Motos de agua', MOTOS_AGUA.x, MOTOS_AGUA.z, '🌊', '#0a8fb5', 4),
    S('bolera', 'Bolera Port Halley', delante(BOLERA).x, delante(BOLERA).z, '🎳', '#7b2cff', 4.5),
    S('cine', 'Ocine Port Halley', delante(CINE).x, delante(CINE).z, '🎬', '#b3202a', 4.5),
    ...parque.paseos.map(q => ({ ...S('paseo', q.n, q.x, q.z, '🎢', '#e0762a', 5), q })),
  ];
  for (const s of sitios) { s.h = 0; M.puertas?.push(s); }

  // ------------------------------------------------------------ karting
  const META = PISTA.largo - 12; let c = null; // carrera o tanda en marcha
  const tarjetas = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(geoKart(COLES[i], true, ['#f4f4f4', '#22252b', '#f0b81c', '#d8232a', '#2f9b57'][i]), mate()); m.castShadow = true; m.visible = false; m.rotation.order = 'YXZ'; scene.add(m); return m; });
  const posa = (m, s, o) => { const q = PISTA.en(s), x = q.x - q.dz * o, z = q.z + q.dx * o; m.position.set(x, M.H(x, z) + .1, z); m.rotation.set(Math.atan((M.H(x - q.dx, z - q.dz) - M.H(x + q.dx, z + q.dz)) / 2), Math.atan2(q.dx, q.dz), 0); return [x, z]; };
  function corre(rivales, vueltas, limite) {
    jg.funde(() => {
      const s = META - 5 - (rivales ? 5 * 3.4 : 0), o = rivales ? -1.5 : 0, q = PISTA.en(s), x = q.x - q.dz * o, z = q.z + q.dx * o;
      const v = sim.vehicle('car', 'kart', '#d8232a', x, z, Math.atan2(q.dx, q.dz)); v.alquilado = true; sim.monta(v); jg.vista.yaw = p.h;
      c = { v, s, sA: s, avance: -(META - s), vueltas, limite, t: 0, previa: 3.6, tv: 0, mejor: 0, n: 0, fuera: 0, R: Array.from({ length: rivales }, (_, i) => ({ i, m: tarjetas[i], s: META - 5 - i * 3.4, avance: -5 - i * 3.4, o: i % 2 ? -1.5 : 1.5, om: 0, v: 0, arte: .84 + .035 * ((i * 2 + 1) % 5), fin: 0 })) };
      for (const r of c.R) r.m.visible = true;
      toast(rivales ? 'Carrera a ' + vueltas + ' vueltas. ¡Preparado!' : 'Tanda de ' + limite / 60 + ' minutos: busca tu mejor vuelta');
    });
  }
  const puesto = () => 1 + c.R.filter(r => r.fin || r.avance > c.avance).length;
  function acaba(motivo) {
    const f = c; c = null; cierraHud(); for (const r of f.R) r.m.visible = false; const k = marcas();
    if (f.mejor && (!k.kart || f.mejor < k.kart)) { k.kart = +f.mejor.toFixed(2); toast('¡Récord personal! Vuelta en ' + crono(f.mejor)); }
    if (p.veh === f.v) sim.exit(true); const i = sim.loose.indexOf(f.v); if (i >= 0) sim.loose.splice(i, 1); if (f.v.fis) { sim.fis?.quitaCoche(f.v.fis); f.v.fis = null; } scene.remove(f.v.mesh);
    jg.funde(() => { p.x = KARTING.entrada.x - 1; p.z = KARTING.entrada.z - 1.5; p.y = W.groundY(p.x, p.z); p.v = 0; });
    if (motivo) { const pos = f.pos || 0, premio = [0, 60, 30, 15][pos] || 0; if (f.R.length) { k.carreras = (k.carreras || 0) + 1; if (pos === 1) k.ganadas = (k.ganadas || 0) + 1; } setTimeout(() => { if (premio) cobra(premio, pos + 'º en el karting'); panel(f.R.length ? 'Has quedado ' + pos + 'º de ' + (f.R.length + 1) : 'Fin de la tanda', (f.mejor ? 'Mejor vuelta: ' + crono(f.mejor) + ' · ' : '') + 'Récord: ' + (k.kart ? crono(k.kart) : '—'), [['Otra vez', () => puerta(sitios[0])]]); }, 700); }
    jg.guarda();
  }
  const pita = (f, d = .14, v = .08) => { const a = jg.ac?.(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d); };
  function pasoKart(dt) {
    if (p.veh !== c.v) return acaba(null); // se ha bajado
    const fis = c.v.fis, cuerpo = fis?.cuerpo;
    if (c.previa > 0) {
      c.previa -= dt;
      const fase = c.previa > .6 ? Math.ceil(c.previa - .6) : 0;
      if (fase !== c.ultFase) { c.ultFase = fase; pita(fase ? 440 : 880, fase ? .15 : .32, .1); }
      if (cuerpo) cuerpo.setLinvel({ x: 0, y: Math.min(0, cuerpo.linvel().y), z: 0 }, true);
      pinta(c.previa > .6 ? String(fase) : '¡YA!', 'Karting Salou');
      if (c.previa > .6) return;
    }
    const q = PISTA.cerca(p.x, p.z, c.s), d = Math.abs(q.lado); let ds = q.s - c.sA; if (ds > PISTA.largo / 2) ds -= PISTA.largo; if (ds < -PISTA.largo / 2) ds += PISTA.largo;
    if (q.d < 14) { c.avance += Math.max(-8, Math.min(8, ds)); c.s = c.sA = q.s; }
    c.t += dt; c.tv += dt;
    if (c.avance >= (c.n + 1) * PISTA.largo || c.n === 0 && !c.dentro && c.avance >= 0) { // pasa por meta
      if (!c.dentro) { c.dentro = true; c.tv = 0; } else { c.n++; if (!c.mejor || c.tv < c.mejor) c.mejor = c.tv; pita(784, .18, .09); toast('Vuelta ' + c.n + ': ' + crono(c.tv)); c.tv = 0; }
    }
    if (cuerpo && d > KARTING.ancho + .7) { // en el cesped se pierde agarre; los neumaticos devuelven a la pista
      const v = cuerpo.linvel(), k = Math.exp(-dt * 1.5); let vx = v.x * k, vz = v.z * k;
      if (d > KARTING.ancho + 1.5) { const s = Math.sign(q.lado), nx = -q.q.dz * s, nz = q.q.dx * s, f = vx * nx + vz * nz; if (f > 0) { vx -= nx * f * 1.35; vz -= nz * f * 1.35; } vx -= nx * 2.5 * dt * 10 * Math.min(1, d - KARTING.ancho - 1.5); vz -= nz * 2.5 * dt * 10 * Math.min(1, d - KARTING.ancho - 1.5); }
      cuerpo.setLinvel({ x: vx, y: v.y, z: vz }, true);
    }
    let rebufo = false;
    for (const r of c.R) {
      if (r.fin) { r.v = Math.max(5, r.v - dt * 4); } else { const goma = Math.max(.93, Math.min(1.07, 1 + (c.avance - r.avance) * .0012)), vm = rapidez(PISTA, r.s, r.v, 15.5) * r.arte * goma; r.v += Math.max(-9 * dt, Math.min(5 * dt, vm - r.v)); }
      let huye = 0; for (const a of [...c.R, null]) { if (a === r) continue; const av = a ? a.avance : c.avance, o = a ? a.o : q.lado, e = av - r.avance; if (e > -1 && e < 5 && Math.abs(o - r.o) < 1.5) { huye = o > r.o ? -1 : 1; if (e < 2.2) r.v = Math.min(r.v, (a ? a.v : Math.abs(p.v)) * .97 + .2); } }
      const ideal = -Math.sign(PISTA.en(r.s + 8).k) * Math.min(2, Math.abs(PISTA.en(r.s + 8).k) * 60) * -1; r.om += ((huye ? r.o + huye * 2 : ideal) - r.om) * Math.min(1, dt * 2); r.o += Math.max(-2.2 * dt, Math.min(2.2 * dt, Math.max(-2.5, Math.min(2.5, r.om)) - r.o));
      r.s += r.v * dt; r.avance += r.v * dt; const [x, z] = posa(r.m, r.s, r.o);
      // rebufo real al rodar justo detras de un rival
      const distAv = r.avance - c.avance;
      if (!r.fin && distAv > 2.2 && distAv < 11.5 && Math.abs(r.o - q.lado) < 1.8 && Math.abs(p.v) > 6) rebufo = true;
      const ex = p.x - x, ez = p.z - z, e = Math.hypot(ex, ez); if (e < 1.5 && e > .01 && cuerpo) { const v = cuerpo.linvel(); cuerpo.setLinvel({ x: v.x + ex / e * 1.6, y: v.y, z: v.z + ez / e * 1.6 }, true); r.v *= .97; } // roce
      if (!r.fin && c.vueltas && r.avance >= c.vueltas * PISTA.largo) r.fin = c.t;
    }
    if (rebufo && cuerpo) {
      const fx = Math.sin(p.h), fz = Math.cos(p.h), m0 = fis.masa || 160;
      cuerpo.applyImpulse({ x: fx * m0 * 2.4 * dt, y: 0, z: fz * m0 * 2.4 * dt }, true);
    }
    if (c.vueltas && c.n >= c.vueltas) { c.pos = 1 + c.R.filter(r => r.fin).length; return acaba('fin'); }
    if (c.limite && c.t >= c.limite) return acaba('fin');
    const refLap = c.mejor || marcas().kart || 0;
    const split = c.dentro && refLap && c.s > 25 && c.s < PISTA.largo - 25 ? c.tv - refLap * (c.s / PISTA.largo) : null;
    const splitTxt = split !== null ? ` · ${(split >= 0 ? '+' : '') + split.toFixed(1)}s` : '';
    if (c.previa <= 0) pinta(crono(c.tv), (c.R.length ? puesto() + 'º de ' + (c.R.length + 1) + ' · vuelta ' + Math.min(c.vueltas, c.n + 1) + '/' + c.vueltas : 'Quedan ' + crono(c.limite - c.t)) + (c.mejor ? ' · mejor ' + crono(c.mejor) : '') + splitTxt + (rebufo ? ' · ¡Rebufo!' : '') + ' · ' + Math.round(Math.abs(p.v) * 3.6) + ' km/h');
  }

  // ------------------------------------------------------------ motos de agua
  const caseta = new THREE.Group(), boyas = []; let m = null;
  { // puesto en el muelle: caseta, toldo, chalecos y motos amarradas al pantalan; boyas en el mar
    const P = new Piezas(), { x, z } = MOTOS_AGUA, y = W.groundY(x, z);
    P.caja(3, 2.5, 2.2, '#f2f4f5', x + 2.2, y + 1.25, z).caja(3.6, .16, 3.4, '#0a8fb5', x + 1.6, y + 2.65, z, 0, 0, .08).caja(.1, 1, 2, '#0a6f95', x + .65, y + .55, z); for (const s of [-1, 1]) P.cil(.05, 2.5, '#dfe4e6', x - .1, y + 1.25, z + s * 1.5, 8);
    for (let i = 0; i < 5; i++) P.caja(.08, .6, .36, i % 2 ? '#ff7a1c' : '#ffd23c', x + .62, y + 1.7, z - .8 + i * .4); caseta.add(P.malla());
    const r = rotulo('MOTOS DE AGUA', { w: 2.9, h: .55, fondo: '#0a6f95' }); r.position.set(x - .2, y + 2.95, z); r.rotation.y = -Math.PI / 2; caseta.add(r); scene.add(caseta);
    const cono = new THREE.ConeGeometry(.75, 1.9, 14), cu = [new THREE.MeshLambertMaterial({ color: '#ff5a1c' }), new THREE.MeshLambertMaterial({ color: '#ffd23c' })], on = new THREE.MeshBasicMaterial({ color: '#3cff8a', toneMapped: false });
    BOYAS.forEach(([bx, bz], i) => { const b = new THREE.Mesh(cono, cu[i % 2]); b.position.set(bx, .6, bz); scene.add(b); boyas.push({ b, x: bx, z: bz, mat: cu[i % 2], on }); });
  }
  function alquilaMoto(contra) {
    jg.funde(() => { const [x, z] = MOTOS_AGUA.salida, v = sim.vehicle('boat', 'moto', '', x, z, MOTOS_AGUA.h); v.alquilado = true; sim.monta(v); jg.vista.yaw = p.h; m = { v, t: 0, limite: 600, contra, k: 0, previa: contra ? 3 : 0 }; toast(contra ? 'Rodea las boyas en orden: la verde es la siguiente' : 'Tienes 10 minutos. Vuelve al puerto para devolverla'); });
  }
  const FLECHAS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  function pasoMoto(dt, T) {
    if (p.veh !== m.v || (m.t += dt) > m.limite) { const f = m; m = null; cierraHud(); for (const q of boyas) q.b.material = q.mat; if (p.veh === f.v) { sim.exit(true); } const i = sim.loose.indexOf(f.v); if (i >= 0) sim.loose.splice(i, 1); if (f.v.fis) { sim.fis?.quitaCoche(f.v.fis); f.v.fis = null; } scene.remove(f.v.mesh); if (Math.hypot(p.x - MOTOS_AGUA.x, p.z - MOTOS_AGUA.z) > 25 || p.swim) jg.funde(() => { p.x = MOTOS_AGUA.x - 1.6; p.z = MOTOS_AGUA.z; p.y = W.groundY(p.x, p.z); }); toast('Moto de agua devuelta'); return; }
    if (!m.contra) return pinta(crono(m.limite - m.t), 'Moto de agua · ' + Math.round(Math.abs(p.v) * 3.6) + ' km/h');
    if (m.k < BOYAS.length) {
      boyas.forEach((q, i) => q.b.material = i === m.k ? q.on : q.mat);
      const q = boyas[m.k];
      if (Math.hypot(p.x - q.x, p.z - q.z) < 9.5) {
        if (m.k === 0) m.t = 0; m.k++; pita(520 + m.k * 42, .12, .09);
        if (m.k === BOYAS.length) { const k = marcas(), t = m.t, rec = !k.moto || t < k.moto; if (rec) k.moto = +t.toFixed(2); m.contra = false; m.t = 0; m.limite = 180; for (const e of boyas) e.b.material = e.mat; pita(880, .3, .1); cobra(t < 75 ? 40 : t < 100 ? 20 : 8, 'circuito de boyas en ' + crono(t) + (rec ? ' · ¡récord!' : '')); jg.guarda(); return; }
      }
      const s = boyas[m.k] || q, dist = Math.round(Math.hypot(p.x - s.x, p.z - s.z));
      let rel = Math.atan2(s.x - p.x, s.z - p.z) - p.h; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const fl = FLECHAS[(Math.round(rel / (Math.PI / 4)) + 8) % 8];
      pinta(m.k ? crono(m.t) : 'Ve a la boya verde', `${fl} Boya ${m.k}/${BOYAS.length} · ${dist} m · ${Math.round(Math.abs(p.v) * 3.6)} km/h`);
    }
  }

  // ------------------------------------------------------------ bolera
  let b = null, salaB = null;
  const sitio3 = (q, i) => { const g = salaB.bolera.bolos[i]; g.visible = !q.ido; g.position.set(salaB.bolera.x + q.x, .035 + (q.caido ? .03 * Math.min(1, q.giro) : 0), salaB.bolera.zb(q.z)); g.rotation.set(q.caido ? Math.min(1.5, q.giro) * (q.vz < 0 ? 1 : -1) : 0, 0, q.caido ? Math.min(1.2, q.giro) * Math.sign(q.vx || 1) * -.6 : 0); };
  function marcador() {
    const B = salaB.bolera, g = B.cv.getContext('2d'), R = puntua(b.T), e = estadoBolos(b.T); g.fillStyle = '#0c1030'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#ffcf3c'; g.font = '800 30px system-ui'; g.textAlign = 'left'; g.fillText('Turno ' + Math.min(10, e.turno + 1), 16, 40); g.textAlign = 'right'; g.font = '900 54px system-ui'; g.fillText(R.total, 496, 54);
    let i = 0; g.textAlign = 'center'; for (let k = 0; k < 10; k++) { const x = 6 + k % 5 * 100, y = 78 + Math.floor(k / 5) * 102; g.strokeStyle = k === e.turno ? '#ff3d81' : '#5a6aa8'; g.lineWidth = k === e.turno ? 4 : 2; g.strokeRect(x, y, 98, 96); const u = []; if (k < 9) { if (i < b.T.length) { u.push(b.T[i]); if (b.T[i] !== 10 && i + 1 < b.T.length) u.push(b.T[i + 1]); i += b.T[i] === 10 ? 1 : 2; } } else u.push(...b.T.slice(i)); g.fillStyle = '#fff'; g.font = '700 26px system-ui'; u.forEach((n, j) => g.fillText(n === 10 ? 'X' : j && u[j - 1] !== 10 && u[j - 1] + n === 10 ? '/' : n || '–', x + 22 + j * 27, y + 32)); g.font = '800 30px system-ui'; g.fillStyle = '#7df0d8'; if (R.turnos[k] !== null) g.fillText(R.turnos[k], x + 49, y + 80); }
    B.tm.needsUpdate = true;
  }
  const preparaTiro = nuevos => { const B = salaB.bolera; if (nuevos || !b.bolos) b.bolos = coloca(); b.bolos.forEach((q, i) => { if (q.caido) q.ido = true; sitio3(q, i); }); b.fase = 'apunta'; b.t = 0; b.bola = null; B.bola.position.set(B.x, .035 + RB, B.zb(0)); B.bola.visible = true; B.flecha.visible = true; B.flecha.scale.set(1, 1, 1); };
  function bolos() {
    if (!b) return panel('Bolera Port Halley', 'Récord: ' + (marcas().bolos || '—') + ' puntos. Primero fijas la posición y luego la fuerza.', [['Partida completa · 8 €', () => { if (!paga(8)) return; b = { T: [] }; preparaTiro(true); marcador(); toast('Pulsa «Fijar posición» cuando la flecha esté donde quieres'); }]]);
    if (b.fase === 'apunta') { b.x = Math.sin(b.t * 1.5) * .42; b.fase = 'angulo'; b.t = 0; }
    else if (b.fase === 'angulo') { b.a = Math.sin(b.t * 1.8) * .045; b.fase = 'fuerza'; b.t = 0; }
    else if (b.fase === 'fuerza') { const f = .5 + .5 * Math.sin(b.t * 2.6 - 1.57), v = 5.4 + f * 4.4; b.bola = { x: b.x, z: 0, vx: Math.sin(b.a) * v, vz: Math.cos(b.a) * v, efecto: (b.x > 0 ? -1 : 1) * .18 * (1 - f), viva: true }; b.fase = 'rueda'; b.t = 0; salaB.bolera.flecha.visible = false; }
  }
  const textoBolos = () => b ? { apunta: 'Fijar posición', angulo: 'Fijar dirección', fuerza: 'Lanzar', rueda: '…' }[b.fase] : 'Jugar a los bolos';
  function pasoBolera(dt) {
    const s = salaB.sitios.find(q => q.id === 'ocio:bolos'); s.n = textoBolos(); if (!b) return; const B = salaB.bolera; b.t += dt;
    if (b.fase === 'apunta') { const x = Math.sin(b.t * 1.5) * .42; B.bola.position.x = B.flecha.position.x = B.x + x; B.flecha.rotation.y = 0; }
    else if (b.fase === 'angulo') B.flecha.rotation.y = -Math.sin(b.t * 1.8) * .045 * 5; // exagerada para que se vea
    else if (b.fase === 'fuerza') B.flecha.scale.z = .35 + .9 * (.5 + .5 * Math.sin(b.t * 2.6 - 1.57));
    else if (b.fase === 'rueda') {
      let vivo = true; for (let i = 0; i < 4 && vivo; i++) vivo = pasoBolos(b.bola, b.bolos, Math.min(dt, .05) / 4);
      B.bola.visible = b.bola.viva || b.bola.z < 19.6; B.bola.position.set(B.x + b.bola.x, .035 + RB - (b.bola.canal ? .05 : 0), B.zb(Math.min(b.bola.z, 20))); B.bola.rotation.x -= b.bola.vz * dt / RB; b.bolos.forEach(sitio3);
      if (!vivo || b.t > 9) {
        const antes = estadoBolos(b.T), n = Math.min(antes.enPie, b.bolos.filter(q => q.caido && !q.ido).length); b.T.push(n); const e = estadoBolos(b.T); marcador();
        toast(n === 10 && antes.enPie === 10 ? '¡PLENO!' : n === antes.enPie ? '¡Semipleno!' : n ? n + ' bolos' : 'Al canal…');
        if (e.fin) { const R = puntua(b.T), k = marcas(); if (!(k.bolos >= R.total)) k.bolos = R.total; b = null; B.flecha.visible = false; panel('Partida terminada', R.total + ' puntos · récord ' + k.bolos, [['Otra partida', () => bolos()]]); if (R.total >= 120) cobra(15, 'buena partida de bolos'); jg.guarda(); coloca().forEach(sitio3); } else preparaTiro(e.bola === 0 || e.enPie === 10);
      }
    }
  }

  // ------------------------------------------------------------ atracciones: se va montado y se baja al acabar
  let viaje = null, seco = null;
  function monta(s) { viaje = { s, t0: null, ant: { x: p.x, y: p.y, z: p.z, h: p.h } }; toast('¡Agárrate! ' + s.n); }

  function puerta(s) {
    const k = marcas();
    if (s.tipo === 'kart') return panel('Karting Salou', 'Circuito de ' + Math.round(PISTA.largo) + ' m. Tu mejor vuelta: ' + (k.kart ? crono(k.kart) : '—') + (k.carreras ? ' · ' + (k.ganadas || 0) + ' victorias en ' + k.carreras + ' carreras' : '') + '. Precios del juego.', [
      ['Carrera: 3 vueltas contra 5 rivales · 18 €', () => paga(18) && corre(5, 3, 0)], ['Carrera rápida: 1 vuelta contra 3 rivales · 9 €', () => paga(9) && corre(3, 1, 0)], ['Tanda libre de 8 minutos · 14 €', () => paga(14) && corre(0, 0, 480)]]);
    if (s.tipo === 'moto') return panel('Motos de agua · Port de Salou', 'Récord del circuito de boyas: ' + (k.moto ? crono(k.moto) : '—') + '. Con monitor no hace falta titulín.', [['Circuito de boyas contrarreloj · 25 €', () => paga(25) && alquilaMoto(true)], ['Paseo libre de 10 minutos · 35 €', () => paga(35) && alquilaMoto(false)]]);
    if (s.tipo === 'paseo') return monta(s);
    jg.entraEn({ ...s, n: s.n, h: delante(s.tipo === 'cine' ? CINE : BOLERA).h, i: 0 }, 'ocio');
  }
  return {
    sitios, parque, get activo() { return !!(c || m || viaje); }, get carrera() { return c; }, get moto() { return m; }, get bolos() { return b; },
    sala(l) { return l.tipo === 'bolera' ? (salaB ||= Object.assign(salaBolera(), { ocio: dt => pasoBolera(dt) })) : vestibuloCine(); },
    usa(id) {
      if (id === 'bolos') return bolos();
      if (id === 'cine') return panel('Sala cerrada', 'Hoy no hay proyección.', []);
      panel(id === 'palomitas' ? 'Bar del cine' : 'Mostrador de la bolera', 'Precios del juego', [['Palomitas · 6 €', 6, 10, 25], ['Refresco · 3 €', 3, 0, 14], ['Nachos · 7 €', 7, 15, 35]].map(([t, e, s, n]) => [t, () => jg.toma([t.split(' · ')[0], e, s, n])]));
    },
    contexto(prueba, a) { if (viaje) return; for (const s of sitios) if (Math.abs(s.x - p.x) < 8 && Math.abs(s.z - p.z) < 8) prueba(a(s), s.r, s.tipo === 'paseo' ? 'Subir: ' + s.n : s.n, () => puerta(s)); },
    baja() { if (viaje) { const q = viaje.ant; viaje = null; p.x = q.x; p.y = q.y; p.z = q.z; p.h = q.h; p.v = 0; return true; } return false; },
    // devuelve true si el jugador va montado en algo que lo lleva
    paso(dt, T) {
      karting.visible(p.x, p.z); parque.paso(T, p.x, p.z);
      if (c) pasoKart(dt); if (m) pasoMoto(dt, T);
      if (p.mode === 'foot' && !viaje) { if (aguaParque(p.x, p.z) && M.inBuilding(p.x, p.z) < 0) { if (seco) { p.x = seco[0]; p.z = seco[1]; } } else seco = [p.x, p.z]; }
      if (!viaje) return false; viaje.t0 ??= T; const t = T - viaje.t0; if (t > viaje.s.q.dura) { this.baja(); return false; }
      viaje.s.q.pon(t, p); p.v = 0; p.vy = 0; return true;
    },
    mapa(punto, k) { if (k > .25) for (const s of sitios) punto(s, { kart: '#c8202a', moto: '#0a8fb5', bolera: '#7b2cff', cine: '#b3202a', paseo: '#e0762a' }[s.tipo], 6, k > (s.tipo === 'paseo' ? 1.6 : .6) ? s.n : ''); },
  };
}
