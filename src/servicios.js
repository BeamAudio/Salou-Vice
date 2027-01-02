// Bomberos, ambulancia y grua. Cada uno es un vehiculo con su peso, sus ruedas y su conductor: acelera lo que da el motor,
// frena con tiempo, espera detras de quien no se aparta y, si choca, choca de verdad. De la ambulancia bajan dos sanitarios que
// deciden solos a quien atender, cuando apartarse y cuando volver.
import { azar } from './core/semilla.js';
import * as THREE from 'three';
import { geoVeh } from './flota.js';
import { angDiff } from './angulo.js';
import { stride } from './people.js';
import { creaPosado, objetivos } from './fisica/subirse.js';
import { creaAndante } from './fisica/paso.js';
import { triaje, rodea } from './agente_mente.js';

const TIPOS = { bomberos: { color: '#c3111c', tipo: 'van', fis: 'bomberos', s: 1.25, t: 8, punta: 17, motor: 1.9, freno: 4.2 }, ambulancia: { color: '#f4f6f8', tipo: 'van', fis: 'ambulancia', s: 1.06, t: 7, punta: 21, motor: 2.7, freno: 5.4 }, grua: { color: '#e8b100', tipo: 'van', fis: 'grua', s: 1.1, t: 6, punta: 14, motor: 2.2, freno: 4.6 } };
export const SANITARIO = { ropa: '#e9d21c', gorra: null, bolso: '#c3111c' };
const rnd = () => azar.flujo('servicios')();
// rodilla en tierra junto a quien esta en el suelo; las manos trabajan sobre el
export const arrodillado = (t, f) => { const a = Math.sin(t * 5.2 + f), b = Math.sin(t * .7 + f); return { cad: [0, .46, -.05], yaw: b * .12, inclina: .62 + a * .05, ladeo: 0, pies: [[.14, .1, .34], [-.14, .1, -.38]], manos: [[.10, .24 + Math.max(0, a) * .07, .62], [-.10, .24 + Math.max(0, a) * .07, .60]] }; };

export function creaServicios({ scene, M, W, sim, gps, dano }) {
  const activos = [], pide = [], atendidos = new WeakSet(), sanitarios = sim.sanitarios = [];
  const luz = new THREE.MeshBasicMaterial({ color: '#ffb000', toneMapped: false }), azul = new THREE.MeshBasicMaterial({ color: '#1f6bff', toneMapped: false }), off = new THREE.MeshBasicMaterial({ color: '#222733' });
  function traza(s, x, z) { const destino = gps.cerca(x, z); if (!destino) return false; const b = Object.create(gps); b.dest = { q: destino, x: destino.x, z: destino.z }; b.libre = true; const R = b.calcula(s.px, s.pz, s.v > 3 ? s.h : undefined); if (!R) return false; s.ruta = R.xy; s.k = 0; return true; }
  const largoRuta = r => { let l = 0; for (let i = 2; i < r.length; i += 2) l += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]); return l; };
  // sale el que antes llega: uno que ya vuelve de vacio, o uno de la base mas cercana por carretera. Nadie aparece de la nada
  function envia(clase, obj, x, z) {
    const T = TIPOS[clase], op = [];
    for (const o of activos) if (o.clase === clase && o.fase === 'vuelve' && !o.rota && !o.lleva) { const q = { px: o.px, pz: o.pz, v: o.v, h: o.h }; if (traza(q, x, z)) op.push([largoRuta(q.ruta), o, q.ruta]); }
    const B = [...(sim.bases?.[clase] || [])].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, 2);
    for (const b of B) { const r = gps.cerca(b.x, b.z); if (!r) continue; const q = { px: r.x, pz: r.z, v: 0, h: 0 }; if (traza(q, x, z)) op.push([largoRuta(q.ruta) + 120, null, q.ruta, b, r]); } // de la base hay que arrancar
    if (!op.length) return null; op.sort((a, b) => a[0] - b[0]); const [metros, libre, ruta, base, q] = op[0];
    if (libre) { Object.assign(libre, { obj, x, z, ruta, k: 0, fase: 'va', t: 0, parada: false, vida: 120 + metros / 6, metros }); return libre; }
    const s = { clase, T, obj, x, z, base, px: q.x, pz: q.z, cx: q.x, cz: q.z, h: ruta.length >= 4 ? Math.atan2(ruta[2] - ruta[0], ruta[3] - ruta[1]) : Math.atan2(q.dx, q.dz), v: 0, ruta, k: 0, fase: 'va', t: 0, vida: 120 + metros / 6, atasco: 0, atras: 0, equipo: [], metros };
    activos.push(s); return s;
  }
  const VISTA = 420;
  function malla(s, d) {
    if (!s.mesh && d < VISTA) { const T = s.T, mesh = s.mesh = sim.mesh(geoVeh(T.tipo, T.color, 1), null, 1); mesh.scale.setScalar(T.s); s.barra = new THREE.Mesh(new THREE.BoxGeometry(1.1, .14, .28), off); s.barra.position.set(0, 2.15, .9); mesh.add(s.barra); mesh.position.set(s.px, W.groundY(s.px, s.pz, s.h) + .05, s.pz); mesh.rotation.y = s.h; }
    else if (s.mesh && d > VISTA + 60 && !s.equipo.length) { if (s.fis) { sim.fis?.quitaCoche(s.fis); s.fis = null; } scene.remove(s.mesh); s.mesh = null; }
    return !!s.mesh;
  }
  // lejos de la vista sigue por su ruta, a su velocidad y a su hora, sin mirar el trafico
  function lejos(s, dt) {
    const r = s.ruta, n = r.length / 2; s.v += Math.max(-3 * dt, Math.min(s.T.motor * dt, (s.parada ? 0 : s.T.punta * (s.fase === 'va' ? .72 : .5)) - s.v)); let paso = s.v * dt;
    while (paso > 0 && s.k < n - 1) { const bx = r[2 * s.k + 2], bz = r[2 * s.k + 3], d = Math.hypot(bx - s.px, bz - s.pz); if (d <= paso) { s.px = bx; s.pz = bz; s.k++; paso -= d; } else { s.h = Math.atan2(bx - s.px, bz - s.pz); s.px += (bx - s.px) / d * paso; s.pz += (bz - s.pz) / d * paso; paso = 0; } }
    return Math.hypot(s.px - s.x, s.pz - s.z);
  }
  // ---- el 112: algo ha pasado, pero solo se sabe si alguien lo ve y llama, o si lo ve un agente (o un sanitario) y lo da por radio
  const avisos = []; // { clase, obj, x, z, quien, t }
  const veo = (ax, az, bx, bz) => { const d = Math.hypot(bx - ax, bz - az); for (let u = 3; u < d - 2; u += 3) if (M.inBuilding(ax + (bx - ax) * u / d, az + (bz - az) * u / d) >= 0) return false; return true; };
  function pasa(clase, obj, x, z) { if (atendidos.has(obj) || avisos.some(a => a.obj === obj)) return; avisos.push({ clase, obj, x, z, t: 0, quien: null, mira: rnd() * .5 }); }
  function pasoAvisos(dt) {
    for (let i = avisos.length - 1; i >= 0; i--) {
      const a = avisos[i], o = a.obj; a.t += dt; if (o && (o.down === false || o.dead === true) || a.t > 180) { avisos.splice(i, 1); continue; } if (o?.mesh?.position) { a.x = o.mesh.position.x; a.z = o.mesh.position.z; } else if (o?.down) { a.x = o.x; a.z = o.z; } else if (o?.x !== undefined) { a.x = o.x; a.z = o.z; }
      if (a.quien) { // esta hablando con el 112: si se asusta o lo tumban, la llamada se corta
        if (a.quien.down || a.quien.susto > 0 || !sim.peds.includes(a.quien)) { a.quien = null; a.mira = 1; continue; }
        a.quien.miraA = Math.atan2(a.x - a.quien.x, a.z - a.quien.z); if ((a.habla -= dt) < 0) { avisos.splice(i, 1); manda(a.clase, o, a.x, a.z, 'llamada'); } continue;
      }
      if ((a.mira -= dt) > 0) continue; a.mira = .6;
      const oficial = [...(sim.agentes || []), ...(sim.patrullas?.() || []), ...sanitarios].find(q => !q.down && q !== o && Math.hypot(q.x - a.x, q.z - a.z) < 45 && veo(q.x, q.z, a.x, a.z)); if (oficial) { avisos.splice(i, 1); manda(a.clase, o, a.x, a.z, 'radio'); continue; }
      let m = null, md = 38; for (const c of sim.peds) { if (c === o || c.down || c.susto > 0 || c.sujeta || c.llama > 0 || c.beach && c.sit) continue; const d = Math.hypot(c.x - a.x, c.z - a.z) * (1.5 - (c.mente?.t.civico ?? .5)); if (d < md && (d < 8 || Math.cos(Math.atan2(a.x - c.x, a.z - c.z) - c.h) > -.2) && veo(c.x, c.z, a.x, a.z)) { md = d; m = c; } }
      if (m) { a.quien = m; a.habla = 4 + rnd() * 5; m.llama = a.habla + 1; m.cola = null; if (Math.hypot(m.x - sim.p.x, m.z - sim.p.z) < 30) sim.dice?.(m, a.clase === 'bomberos' ? '¿112? ¡Hay un coche ardiendo!' : '¿112? Hay una persona en el suelo, vengan.'); }
    }
  }
  function manda(clase, obj, x, z, como) {
    if (atendidos.has(obj)) return; atendidos.add(obj);
    const ya = activos.find(a => a.clase === clase && a.fase !== 'vuelve' && !a.rota && Math.hypot(a.x - x, a.z - z) < 45); if (ya) return;
    const s = envia(clase, obj, x, z); if (!s) { atendidos.delete(obj); return; }
    if (clase === 'ambulancia' && (obj?.fueJugador || obj?.muerto)) sim.llamaPolicia?.(x, z, como);
  }
  const delante = (s, mira) => { const r = s.ruta, n = r.length / 2; let bd = 1e18, bk = s.k, bt = 0;
    for (let k = s.k; k < Math.min(n - 1, s.k + 20); k++) { const ax = r[2 * k], az = r[2 * k + 1], dx = r[2 * k + 2] - ax, dz = r[2 * k + 3] - az, t = Math.max(0, Math.min(1, ((s.px - ax) * dx + (s.pz - az) * dz) / (dx * dx + dz * dz || 1))), e = (ax + dx * t - s.px) ** 2 + (az + dz * t - s.pz) ** 2; if (e < bd) { bd = e; bk = k; bt = t; } }
    s.k = bk; if (n < 2) return [s.px, s.pz, 0]; let x = r[2 * bk] + (r[2 * bk + 2] - r[2 * bk]) * bt, z = r[2 * bk + 1] + (r[2 * bk + 3] - r[2 * bk + 1]) * bt, queda = 0;
    for (let k = bk + 1; k < n; k++) { const l = Math.hypot(r[2 * k] - x, r[2 * k + 1] - z); if (l >= mira - queda) { const u = (mira - queda) / (l || 1); return [x + (r[2 * k] - x) * u, z + (r[2 * k + 1] - z) * u, 1e9]; } queda += l; x = r[2 * k]; z = r[2 * k + 1]; }
    return [x, z, queda]; };

  // el conductor: mira la curva, lo que tiene delante y lo que le falta, y pide una velocidad. El vehiculo hace lo que puede
  function conduce(s, dt, d) {
    let [lx, lz, fin] = delante(s, 4.6 + Math.max(0, s.v) * .55); if (s.rodea > 0) { const k = 2.5 * Math.min(1, s.rodea); lx += Math.cos(s.h) * k; lz -= Math.sin(s.h) * k; }
    const T = s.T, [cx, cz] = delante(s, 14 + s.v * 1.5), rumbo = Math.atan2(lx - s.px, lz - s.pz), curva = Math.abs(angDiff(Math.atan2(cx - s.px, cz - s.pz), s.h)), prisa = s.fase === 'va';
    let quiere = (prisa ? T.punta : T.punta * .55) * Math.max(.24, 1 - curva * .85); if (fin < 1e8) quiere = Math.min(quiere, Math.sqrt(2 * T.freno * .55 * Math.max(0, fin - 1)));
    const falta = Math.hypot(s.px - s.x, s.pz - s.z); if (prisa) quiere = Math.min(quiere, Math.sqrt(2 * T.freno * .5 * Math.max(0, falta - 7)) + .1);
    const fx = Math.sin(s.h), fz = Math.cos(s.h); let tapa = null;
    const mira = (o, ancho, v = o.v || 0) => { const dx = o.x - s.px, dz = o.z - s.pz, f = dx * fx + dz * fz, l = dx * fz - dz * fx; if (f > 1 && f < 9 + s.v * 1.5 && Math.abs(l) < ancho) { const hueco = Math.max(0, f - 5.4); quiere = Math.min(quiere, Math.max(0, v * Math.cos(angDiff(o.h ?? s.h, s.h))) + Math.sqrt(2 * T.freno * .7 * hueco)); tapa = o; } };
    // con la sirena, a quien no se aparta se le adelanta por la izquierda; los que vienen de frente por su carril no estorban
    s.rodea = Math.max(0, (s.rodea || 0) - dt); const pasa_ = s.rodea > 0 ? 1.05 : 1.55;
    for (const c of sim.traffic) if (Math.cos(angDiff(c.h, s.h)) > -.3 || s.rodea > 0) mira(c, pasa_); for (const c of sim.patrullas?.() || []) mira(c, 1.9); for (const o of activos) if (o !== s) mira({ x: o.px, z: o.pz, v: o.v, h: o.h }, 2);
    for (const c of sim.peds) if (!c.sit && !c.fijo) mira(c, .95, 0); for (const c of sanitarios) mira(c, 1.3, 0); if (sim.p.mode === 'foot' || sim.p.mode === 'car') mira(sim.p, sim.p.mode === 'car' ? 1.9 : 1.3, sim.p.mode === 'car' ? Math.abs(sim.p.v) : 0);
    // bloqueada: con paciencia primero, luego marcha atras y otra ruta
    if (tapa && tapa.e && prisa && s.v < 5 && !s.rodea && (s.tapon = (s.tapon || 0) + dt) > .9) { s.rodea = 4.5; s.tapon = 0; } else if (!tapa) s.tapon = 0;
    if (!s.parada && s.atras <= 0 && (quiere > 2.5 && Math.abs(s.v) < .5 || tapa && Math.abs(s.v) < .4 && prisa && falta > 14)) { if ((s.atasco += dt) > (tapa ? 6 : 1.6)) { s.atasco = 0; s.atras = 1.5; traza(s, s.fase === 'va' ? s.x : s.cx, s.fase === 'va' ? s.z : s.cz); } } else s.atasco = Math.max(0, s.atasco - dt);
    if (s.atras > 0) s.atras -= dt;
    const F = sim.fis; if (F && !s.fis && s.mesh && d < F.CERCA + 20) {
      if (F.libres().coches < 1) { const c = [...(sim.cuerpos || [])].filter(c => !(c.averiado > 0)).sort((a, b) => Math.hypot(b.x - sim.p.x, b.z - sim.p.z) - Math.hypot(a.x - sim.p.x, a.z - sim.p.z))[0]; if (c) { F.quitaCoche(c.fis); c.fis = null; c.sinFisica = (sim.reloj || 0) + 4; sim.cuerpos.splice(sim.cuerpos.indexOf(c), 1); } }
      if (F.libres().coches > 0) { s.fis = F.coche(T.fis, s.px, s.pz, s.h, s.v); s.saltoY = s.mesh.position.y ? s.mesh.position.y - s.fis.estado().y : 0; s.vAntes = null; }
    } else if (s.fis && d > F.CERCA + 35) { F.quitaCoche(s.fis); s.fis = null; }
    if (s.fis) { // manda la fisica: su posicion es la del cuerpo
      const e = s.fis.estado(); if (s.vAntes) { const g = Math.hypot(e.vx - s.vAntes.x, e.vz - s.vAntes.z); if (g > 2.6) { s.golpes = (s.golpes || 0) + g; s.aturde = 1.2; sim.mente?.pasa?.('choque', e.x, e.z, sim.p.mode === 'car' && Math.hypot(sim.p.x - e.x, sim.p.z - e.z) < 7); } } s.vAntes = { x: e.vx, z: e.vz };
      if (s.aturde > 0) { s.aturde -= dt; F.conduce(s.fis, { x: lx, z: lz }, 0); } else if (s.atras > 0) { const m = s.fis.mandos; m.gas = 0; m.freno = .8; m.giro = -Math.max(-1, Math.min(1, angDiff(rumbo, e.h) * 2)); } else F.conduce(s.fis, { x: lx, z: lz }, s.parada ? 0 : Math.min(quiere, e.v + T.motor * .9));
      s.fis.mandos.parada = !!s.parada; if (s.parada) { s.atras = 0; s.fis.mandos.gas = s.fis.mandos.freno = s.fis.mandos.giro = 0; }
      s.px = e.x; s.pz = e.z; s.h = e.h; s.v = e.v; s.saltoY = Math.abs(s.saltoY || 0) < .003 ? 0 : s.saltoY * Math.exp(-dt * 6); s.mesh.position.set(e.x, e.y + .05 + s.saltoY, e.z); s.mesh.rotation.order = 'YXZ'; s.mesh.rotation.set(e.pitch, e.h, e.roll);
      if (Math.abs(e.roll) > 1.1) s.golpes = 99;
    } else { const a = s.atras > 0 ? -1.5 : s.parada ? 0 : quiere; s.v += Math.max(-T.freno * dt, Math.min(T.motor * dt, a - s.v)); s.h += Math.max(-1.5 * dt, Math.min(1.5 * dt, angDiff(rumbo, s.h) * Math.min(1, dt * 4))) * Math.min(1, Math.abs(s.v) / 2.5); s.px += Math.sin(s.h) * s.v * dt; s.pz += Math.cos(s.h) * s.v * dt; s.mesh.position.set(s.px, W.groundY(s.px, s.pz, s.h) + .05, s.pz); s.mesh.rotation.set(0, s.h, 0); }
    return falta;
  }

  // ---- sanitarios
  const heridos = () => [...sim.peds, ...(sim.agentes || [])].filter(c => !c.de && c.down && !c.salvado && (c.herido || c.muerto || (c.espera || 0) > 2.5));
  function bajan(s) { for (const plaza of [0, 1]) { const q = { sanitario: true, s, plaza, x: s.px, z: s.pz, h: s.h, phase: 0, v: 0, av: 0, look: 4200 + (rnd() * 900 | 0), estilo: SANITARIO, sale: 1.0 + plaza * .18, f: rnd() * 6, pose: creaPosado(), miedo: 0, gone: 0 }; s.equipo.push(q); sanitarios.push(q); } }
  function guiaDe(q, o, x, y, z, h) { q.pose.posa(o, { x, y, z, h }); if (!q.cuerpo && sim.fis && Math.hypot(x - sim.p.x, z - sim.p.z) < 38 && sim.hazHueco()) q.cuerpo = sim.fis.muneco({ x, z, y, h, guia: q.pose, desde: q.pose }); else if (q.cuerpo?.guiado && q.cuerpo.guia !== q.pose) q.cuerpo.encarna(q.pose); }
  const anda = (q, dt) => { q.andante ||= creaAndante(q.look); q.andante.actualiza(dt, { x: q.x, z: q.z, h: q.h, v: q.av, susto: q.miedo > .5 ? 1 : 0 }, (x, z) => W.groundY(x, z)); if (q.cuerpo?.guiado && q.cuerpo.guia !== q.andante) { q.cuerpo.encarna(q.andante); q.cuerpo.choca(true); } else if (!q.cuerpo && sim.fis && Math.hypot(q.x - sim.p.x, q.z - sim.p.z) < 30 && sim.hazHueco()) q.cuerpo = sim.fis.muneco({ x: q.x, z: q.z, h: q.h, guia: q.andante, desde: q.andante }); };
  const va = (q, x, z, v, dt, para = .15, ignora = null) => { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); q.v = (q.v || 0) + Math.max(-9 * dt, Math.min(5 * dt, (d > para ? Math.min(v, d * 2.5) : 0) - (q.v || 0))); q.av = q.v; if (d <= para) { q.v = q.av = 0; return true; } const estorbos = activos.filter(o => o !== ignora).map(o => ({ x: o.px, z: o.pz, h: o.h, type: 'van' })); q.h += angDiff(rodea(M, q, x, z, estorbos, dt), q.h) * Math.min(1, dt * 7); q.x += Math.sin(q.h) * q.v * dt; q.z += Math.cos(q.h) * q.v * dt; M.collide(q, .3); q.phase += q.v * dt * stride(q.v); return false; };
  const puerta = (s, k, q) => {
    const o = objetivos('van', k, 0), c = Math.cos(s.h), n = Math.sin(s.h), mundo = (lx, lz) => [s.px + c * lx + n * lz, s.pz - n * lx + c * lz];
    const [dx, dz] = mundo(o.cad[0], o.cad[2]);
    if (!q) return [dx, dz, true, 0];
    const rx = q.x - s.px, rz = q.z - s.pz, lx = rx * c - rz * n, lz = rx * n + rz * c, lado = Math.sign(o.cad[0]) || 1, W = 1.04, A = 1.78, E = 3.25, qDoor = Math.hypot(dx - q.x, dz - q.z);
    if (lx * lado < W * .95) {
      const wx = Math.abs(lz) < E - .35 ? Math.sign(lx || -lado) * Math.max(A, Math.abs(lx)) : lado * A;
      const wz = Math.abs(lz) < E - .35 ? (lz >= 0 ? E : -E) : Math.sign(lz) * Math.max(E, Math.abs(lz));
      const [tx, tz] = mundo(wx, wz);
      return [tx, tz, false, qDoor];
    }
    return [dx, dz, true, qDoor];
  };
  function quita(q) { if (q.cuerpo) sim.fis?.quitaMuneco(q.cuerpo); q.cuerpo = null; const i = sanitarios.indexOf(q); if (i >= 0) sanitarios.splice(i, 1); const k = q.s.equipo.indexOf(q); if (k >= 0) q.s.equipo.splice(k, 1); if (q.paciente?.atiende === q) q.paciente.atiende = null; }
  function pasoSanitario(q, dt, t) {
    const s = q.s, p = sim.p;
    if (q.cuerpo && !q.cuerpo.guiado) { // le han tirado: se levanta solo y sigue
      const c = q.cuerpo.posicion(); q.x = c.x; q.z = c.z; q.down = true; q.sale = 0; q.miedo = Math.min(1, q.miedo + dt * .2); if (q.paciente?.atiende === q) q.paciente.atiende = null; q.paciente = null; q.caidoT = (q.caidoT || 0) + dt; if (q.caidoT > 6 && (q.caidoT % 3) < dt) q.cuerpo.ayudaLevantar(); if (q.cuerpo.recuperado || q.caidoT > 16) { q.caidoT = 0; q.down = false; q.h = q.cuerpo.rumbo(); q.andante = creaAndante(q.look); q.andante.actualiza(1 / 60, { x: q.x, z: q.z, h: q.h, v: 0 }, (x, z) => W.groundY(x, z)); q.cuerpo.encarna(q.andante, true); } return; }
    if (q.sale > 0 || q.sube !== undefined) { // se baja (o se sube) del vehiculo con su cuerpo
      const u = q.sube !== undefined ? (q.sube += dt / 1.5) : Math.min(1, q.sale -= dt / 1.5), o = objetivos('van', q.plaza, Math.max(0, Math.min(1, u))), c = Math.cos(s.h), n = Math.sin(s.h); q.x = s.px + c * o.cad[0] + n * o.cad[2]; q.z = s.pz - n * o.cad[0] + c * o.cad[2]; q.h = s.h + o.yaw; guiaDe(q, o, s.px, s.mesh.position.y, s.pz, s.h); q.cuerpo?.choca(false); if (q.sube >= 1) quita(q); return; }
    // peligro: tiros cerca o un arma a la vista. Un paciente no se deja por un susto, pero si por una pistola
    for (const e of sim.mente?.sucesos || []) if ((e.tipo === 'disparo' || e.tipo === 'explosion') && Math.hypot(e.x - q.x, e.z - q.z) < 55) q.miedo = Math.min(1, q.miedo + dt * 1.6);
    if (p.mode === 'foot' && p.armado && p.aim > 0 && Math.hypot(p.x - q.x, p.z - q.z) < 14) q.miedo = Math.min(1, q.miedo + dt * .9); q.miedo = Math.max(0, q.miedo - dt * .07);
    if (q.miedo > .62) { if (q.paciente) { q.paciente.atiende = null; q.paciente = null; } const dx = s.px - p.x, dz = s.pz - p.z, d = Math.hypot(dx, dz) || 1; va(q, s.px + dx / d * 3, s.pz + dz / d * 3, 4.6, dt, .4); anda(q, dt); return; } // a cubierto tras la ambulancia
    const H = heridos(); if (!q.paciente || !q.paciente.down || q.paciente.salvado) { if (q.paciente?.atiende === q) q.paciente.atiende = null; q.paciente = triaje(q, H) || H.find(c => c.atiende && c.atiende !== q && !c.ayuda2 && Math.hypot(c.x - q.x, c.z - q.z) < 25) || null; if (q.paciente) { if (q.paciente.atiende) q.paciente.ayuda2 = q; else q.paciente.atiende = q; } q.cura = 0; }
    const c = q.paciente;
    if (c) {
      q.vuelveT = 0; q.dirige = null; q.cuerpo?.alza?.('D', null);
      const lado = c.atiende === q ? 1 : -1, a = c.h + Math.PI / 2 * lado, X = c.x + Math.sin(a) * .62, Z = c.z + Math.cos(a) * .62; s.calma = 0;
      if (Math.hypot(q.x - X, q.z - Z) > .45 && !q.rodilla) { va(q, X, Z, 3.9, dt, .3); anda(q, dt); return; }
      if (Math.hypot(q.x - c.x, q.z - c.z) > 1.5) { q.rodilla = false; return anda(q, dt); } // se ha movido
      q.rodilla = true; q.v = q.av = 0; q.h += angDiff(Math.atan2(c.x - q.x, c.z - q.z), q.h) * Math.min(1, dt * 6); guiaDe(q, arrodillado(t, q.f), q.x, W.groundY(q.x, q.z), q.z, q.h);
      c.gone = Math.min(c.gone || 0, 1); if (lado > 0 && (q.cura += dt * (c.ayuda2 ? 1.5 : 1)) > (c.muerto ? 9 : 5 + (c.herida || 0) * 4)) {
        c.salvado = true; c.atiende = c.ayuda2 = null; c.herido = false; q.paciente = null; for (const o of s.equipo) o.rodilla = false;
        if (c.muerto) { s.lleva = (s.lleva || 0) + 1; c.gone = 99; } else { c.muneco?.ayudaLevantar?.(); if (!c.muneco) { c.down = false; c.gone = 0; } c.cojea = .5; c.cojeaT = 25; sim.dice?.(c, sim.mente?.frase?.('gracias')); setTimeout(() => { c.salvado = false; c.espera = 0; }, 9000); }
      }
      return;
    }
    q.rodilla = false;
    const accActivo = sim.accidentes?.partes?.some(pt => Math.hypot((pt.x ?? pt.coches?.[0]?.x ?? 1e9) - s.x, (pt.z ?? pt.coches?.[0]?.z ?? 1e9) - s.z) < 42);
    if (accActivo && s.fase === 'trabaja' && q.plaza === 1) {
      // el segundo sanitario senaliza el accidente y alterna alto / paso mientras siga activo
      s.calma = 0; q.vuelveT = 0;
      const via = M.nearRoad?.(s.x, s.z, 22, e => e.cls <= 8);
      const rdx = via ? via.dx : Math.sin(s.h), rdz = via ? via.dz : Math.cos(s.h);
      const rw = via ? Math.max(2.2, Math.min(4.0, via.e.hw * .72)) : 3.0;
      let tx = s.px - rdz * rw - rdx * 5.0, tz = s.pz + rdx * rw - rdz * 5.0;
      if (M.inBuilding(tx, tz) >= 0) { tx = s.px + rdz * rw - rdx * 5.0; tz = s.pz - rdx * rw - rdz * 5.0; }
      const llegoP = va(q, tx, tz, 2.4, dt, .5, s);
      if (llegoP) {
        q.h += angDiff(Math.atan2(rdx, rdz), q.h) * Math.min(1, dt * 5);
        const ciclo = ((t + (q.f || 0)) % 9) < 4.5;
        q.dirige = ciclo ? 'alto' : 'paso';
        if (ciclo) {
          q.cuerpo?.alza?.('D', { x: q.x + Math.sin(q.h) * .42 - Math.cos(q.h) * .18, y: W.groundY(q.x, q.z) + 1.76, z: q.z + Math.cos(q.h) * .42 + Math.sin(q.h) * .18 });
        } else {
          q.cuerpo?.alza?.('D', null);
        }
      } else { q.dirige = null; q.cuerpo?.alza?.('D', null); }
      anda(q, dt); return;
    }
    if (accActivo && s.fase === 'trabaja' && q.plaza === 0) {
      // el primer sanitario permanece junto al accidente listo para atender si alguien cae
      s.calma = 0; q.vuelveT = 0; q.dirige = null;
      const dx = s.x - s.px, dz = s.z - s.pz, d = Math.hypot(dx, dz) || 1;
      va(q, s.x - dx / d * 2.4, s.z - dz / d * 2.4, 2.1, dt, .6, s);
      anda(q, dt); return;
    }
    q.dirige = null; q.cuerpo?.alza?.('D', null);
    q.vuelveT = (q.vuelveT || 0) + dt;
    const [X, Z, mismoLado, qDoor] = puerta(s, q.plaza, q);
    const llego = va(q, X, Z, 1.9, dt, mismoLado ? .55 : .35, s);
    if ((s.calma || 0) > 2 && ((mismoLado && (llego || qDoor < .65)) || (q.vuelveT > 6 && qDoor < 1.8))) { q.vuelveT = 0; q.sube = 0; }
    anda(q, dt);
  }

  return {
    activos, sanitarios,
    avisos,
    // obj: vehiculo quemado o ardiendo, o una persona herida. radio: lo pide alguien de servicio, no hace falta testigo
    llama(clase, obj, x, z, radio = false) { if (radio) manda(clase, obj, x, z, 'radio'); else pasa(clase, obj, x, z); },
    dibuja(C) { for (const q of sanitarios) if (q.cuerpo || q.andante || q.pose) C.muneco(q.cuerpo || (q.sale > 0 || q.rodilla || q.sube !== undefined ? q.pose : q.andante || q.pose), q.look, 0, q.estilo); },
    paso(dt, t) {
      pasoAvisos(dt); for (let i = pide.length - 1; i >= 0; i--) if ((pide[i][4] -= dt) < 0) { const [c, o, x, z] = pide.splice(i, 1)[0]; manda(c, o, x, z, 'radio'); }
      for (let i = activos.length - 1; i >= 0; i--) {
        const s = activos[i], d = Math.hypot(s.px - sim.p.x, s.pz - sim.p.z), retira = () => { for (const q of [...s.equipo]) quita(q); if (s.fis) sim.fis?.quitaCoche(s.fis); if (s.mesh) scene.remove(s.mesh); activos.splice(i, 1); };
        s.vida -= dt; if (s.vida < -240 && d > 200) { retira(); continue; }
        const visible = malla(s, d);
        if (s.golpes > 16 && !s.rota) { s.rota = true; s.parada = true; if (s.fase === 'va') { atendidos.delete(s.obj); if (s.clase !== 'grua') pide.push([s.clase, s.obj, s.x, s.z, 4]); } s.fase = 'rota'; s.vida = 60; if (s.clase === 'ambulancia' && !s.equipo.length) bajan(s); } // destrozada por el camino: pide otra
        const falta = visible && d < 130 ? conduce(s, dt, d) : lejos(s, dt); if (visible && d >= 130) { if (s.fis) { sim.fis?.quitaCoche(s.fis); s.fis = null; } s.mesh.position.set(s.px, W.groundY(s.px, s.pz, s.h) + .05, s.pz); s.mesh.rotation.set(0, s.h, 0); } s.calma = (s.calma || 0) + dt;
        if (s.fase === 'va' && Math.abs(s.v) < 1.2 && (falta < 15 || s.ruta.length < 4 || s.k >= s.ruta.length / 2 - 2 && falta < 45)) { s.fase = 'trabaja'; s.t = s.T.t; s.parada = true; s.calma = 0; if (s.clase === 'ambulancia') bajan(s); }
        else if (s.fase === 'vuelve' && (s.k >= s.ruta.length / 2 - 1 || Math.hypot(s.px - s.cx, s.pz - s.cz) < 14)) { retira(); continue; } // ha entrado en su base
        else if (s.fase === 'trabaja') {
          if (s.clase === 'bomberos' && azar.flujo('efectos')() < dt * 25) { const f = azar.flujo('efectos')(); dano.nube(dano.AGUA, s.px + (s.x - s.px) * f, W.groundY(s.x, s.z) + 1 + Math.sin(f * 3) * 1.5, s.pz + (s.z - s.pz) * f, .5, .5, -.5); }
          const acaba = s.clase === 'ambulancia' ? !s.equipo.length : (s.t -= dt) <= 0;
          if (acaba) {
            const o = s.obj;
            if (s.clase === 'bomberos') { o.fuego = 0; if (!o.quemado) o.dano = .8; if (o.quemado) { atendidos.delete(o); pide.push(['grua', o, s.x, s.z, 1]); } }
            else if (s.clase === 'grua') { scene.remove(o.mesh); o.dead = true; const k = sim.loose.indexOf(o); if (k >= 0) sim.loose.splice(k, 1); const j = sim.traffic.indexOf(o); if (j >= 0) sim.traffic.splice(j, 1); dano.abandona(o); }
            s.parada = false; s.fase = 'vuelve'; s.t = 0; s.vida = 120; traza(s, s.cx, s.cz);
          }
        }
        if (s.mesh) s.barra.material = s.fase === 'vuelve' ? off : Math.floor(t * 5) % 2 ? (s.clase === 'grua' ? luz : azul) : off;
      }
      for (const q of [...sanitarios]) pasoSanitario(q, dt, t);
      for (const c of [...sim.peds, ...(sim.agentes || [])]) c.espera = c.down ? (c.espera || 0) + dt : 0;
    },
  };
}
