// Viajes y trabajos: autobus, tranvia, taxi, reparto y conducir.
// Lo que viene del resto del juego llega en jg (ver creaJuego en ../juego.js).
import { PLAZAS } from '../fisica/subirse.js';
import { espera } from '../tranvia_horario.js';
import { casa } from '../interior.js';
import { geoVeh, esMoto, ponTaxi } from '../flota.js';
import { AUTORES } from '../fotofachada.js';
import { metros } from '../gps.js';
import { azar } from '../core/semilla.js';
const $ = id => document.getElementById(id), rnd = () => azar.flujo('juego')(), TAU = Math.PI * 2;

export function creaViajes(jg) {
  function coge(q, r) {
    const bono = jg.E.inv?.bonoBus > 0;
    if (bono) { jg.E.inv.bonoBus--; jg.guarda(); jg.toast(`Bono bus: te quedan ${jg.E.inv.bonoBus} viajes`); } else if (!jg.paga(2)) return;
    const via = r.v ? jg.transito.subeBus(r.v, r.k) : jg.transito.subeTram(r.j, r.k);
    jg.esperando = { x: q.x, z: q.z, via, bono }; jg.toast(r.v ? 'Tu ' + r.v.linea.ref + ' está llegando' : 'Tu tranvía está llegando');
  }
  function sube(conductor) {
    const via = jg.transito.via, bus = via.tipo === 'bus';
    jg.modoPrevio = jg.vista.modo;
    jg.p.veh = { type: bus ? 'bus' : 'tramc', ojos: bus ? (conductor ? 'bus' : 'buspas') : (conductor ? 'tramc' : 'trampas'), color: bus ? via.D.linea.color : '#0d8a6a', mesh: via.mallas[0], viaje: true };
    jg.p.mode = 'car'; jg.p.swim = false; document.body.dataset.via = conductor ? 'con' : 'pas';
    if (!conductor && jg.vista.modo === 2) jg.vista.modo = 1;
    jg.vista.yaw = jg.p.h = via.mallas[0].rotation.y;
  }
  function baja() {
    const s = jg.transito.salida(); jg.transito.deja();
    Object.assign(jg.p, { mode: 'foot', veh: null, x: s.x, z: s.z, h: s.h, y: jg.W.groundY(s.x, s.z), v: 0, vx: 0, vz: 0, vy: 0, pitch: 0, roll: 0 });
    jg.vista.modo = jg.modoPrevio; jg.vista.yaw = s.h; delete document.body.dataset.via;
  }
  function pideBajar() {
    const via = jg.transito.via; if (!via || via.esperando) return;
    if (via.manual) { if (via.v > 2) return jg.toast('Frena para bajar'); baja(); fin('Turno terminado'); }
    else if (via.v < 1) baja();
    else { via.pide = true; jg.toast('Bajas en la próxima parada'); }
  }
  const fin = motivo => { jg.curro = null; jg.gps.quita(); if (motivo) jg.toast(motivo); };
  function puntoCalle(cx, cz, a, b) {
    for (let i = 0; i < 80; i++) {
      const g_ = rnd() * TAU, d = a + rnd() * (b - a), r = jg.M.nearRoad(cx + Math.cos(g_) * d, cz + Math.sin(g_) * d, 60, e => e.cls >= 3 && e.cls <= 7 && e.name > 0 && jg.gps.util(e));
      if (r && jg.M.urban(r.x, r.z)) { const o = r.e.hw * .6; return { x: r.x - r.dz * o, z: r.z + r.dx * o, n: jg.M.names[r.e.name] }; }
    }
    return null;
  }
  function reparto(local) {
    const d = puntoCalle(jg.p.x, jg.p.z, 300, 1300); if (!d) return jg.toast('Ahora no hay pedidos');
    const dist = Math.hypot(d.x - jg.p.x, d.z - jg.p.z);
    jg.curro = { tipo: 'reparto', ...d, paga: Math.round(12 + dist / 40), limite: dist / 7 + 50, t: 0 }; jg.gps.pon(d.x, d.z, d.n, jg.p);
    jg.toast('Pedido de ' + local + ': llévalo a ' + d.n);
  }
  function taxi() {
    if (jg.p.mode !== 'car' || jg.p.veh.viaje || esMoto(jg.p.veh.type)) return jg.toast('Para hacer de taxista súbete a un coche');
    if (!jg.eco.carnet('taxi')) return jg.toast('Necesitas la licencia de taxista (en un concesionario)');
    const d = puntoCalle(jg.p.x, jg.p.z, 90, 380); if (!d) return jg.toast('Ahora no hay clientes');
    ponTaxi(jg.p.veh.mesh, jg.p.veh.type, true); jg.curro = { tipo: 'taxi', fase: 0, ...d, look: rnd() * 9999 | 0 }; jg.gps.pon(d.x, d.z, 'Cliente en ' + d.n, jg.p); jg.toast('Un cliente te espera en ' + d.n);
  }
  function destinoTaxi() {
    const L = [...jg.discos, ...jg.comer].filter(q => { const d = Math.hypot((q.lx ?? q.x) - jg.p.x, (q.lz ?? q.z) - jg.p.z); return d > 450 && d < 2600; });
    const q = L[rnd() * L.length | 0]; if (q) { const u = q.lx !== undefined ? jg.pu(q) : q; return { x: u.x, z: u.z, n: q.n }; }
    return puntoCalle(jg.p.x, jg.p.z, 500, 1800);
  }
  function conduceBus(v, k) {
    if (jg.p.mode !== 'foot') return;
    jg.funde(() => { jg.transito.subeBus(v, k, true); sube(true); jg.curro = { tipo: 'bus', paradas: 0 }; jg.gps.quita(); jg.toast('Recorre la línea ' + v.linea.ref + ' parando en cada parada'); });
  }
  function conduceTram(j, k, robado = false) {
    if (jg.p.mode !== 'foot') return;
    jg.funde(() => { jg.transito.subeTram(j, k, true); sube(true); jg.curro = robado ? null : { tipo: 'tram', paradas: 0 }; jg.gps.quita(); if (!robado) jg.toast('Acelera, frena suave y para en cada andén'); });
  }
  function pasoCurro(dt) {
    if (!jg.curro || jg.dentro) return;
    if (jg.curro.tipo === 'bus' || jg.curro.tipo === 'tram') return;
    jg.curro.t += dt;
    const d = Math.hypot(jg.curro.x - jg.p.x, jg.curro.z - jg.p.z);
    if (jg.curro.tipo === 'reparto') {
      if (d < 10 && jg.p.mode !== 'plane' && Math.abs(jg.p.v) < 9) { const extra = jg.curro.t < jg.curro.limite ? Math.round(jg.curro.paga * .4) : 0; jg.cobra(jg.curro.paga + extra, extra ? 'pedido entregado a tiempo' : 'pedido entregado'); fin(); }
    } else if (jg.curro.tipo === 'taxi') {
      if (jg.p.mode !== 'car' || jg.p.veh.viaje || esMoto(jg.p.veh.type)) { if ((jg.curro.sin = (jg.curro.sin || 0) + dt) > 25) fin('El cliente se ha cansado de esperar'); return; }
      jg.curro.sin = 0;
      if (jg.curro.fase === 0 && d < 9 && Math.abs(jg.p.v) < 1.5) {
        const a = destinoTaxi(); if (!a) return fin('El cliente se lo ha pensado mejor');
        const dist = Math.hypot(a.x - jg.p.x, a.z - jg.p.z); ponTaxi(jg.p.veh.mesh, jg.p.veh.type, false); Object.assign(jg.curro, a, { fase: 1, paga: Math.round(8 + dist / 35) }); jg.gps.pon(a.x, a.z, a.n, jg.p); jg.toast('«Lléveme a ' + a.n + ', por favor»');
      } else if (jg.curro.fase === 1 && d < 16 && Math.abs(jg.p.v) < 1.5) { jg.cobra(jg.curro.paga, 'carrera de taxi'); jg.curro = null; jg.gps.quita(); setTimeout(() => { if (!jg.curro && jg.p.mode === 'car' && !jg.p.veh.viaje) taxi(); }, 4000); }
    }
  }
  jg.sim.pasaje = () => jg.curro?.tipo === 'taxi' && jg.curro.fase === 1 ? [{ plaza: PLAZAS[jg.p.veh.type]?.plazas.length > 2 ? 2 : 1, look: jg.curro.look }] : null;
  function textoCurro() {
    const via = jg.transito.via;
    if (via && !via.esperando) {
      const k = Math.min(via.k, via.S.length - 1), falta = Math.max(0, via.S[k] - via.s), sig = via.nombres[k];
      return (via.tipo === 'bus' ? 'Línea ' + via.D.linea.ref : 'TramCamp') + ' · ' + (via.manual ? 'para en ' : 'próxima: ') + sig + ' · ' + metros(falta);
    }
    if (jg.esperando) return 'Esperando en la parada…';
    if (!jg.curro) return '';
    const d = metros(Math.hypot(jg.curro.x - jg.p.x, jg.curro.z - jg.p.z));
    if (jg.curro.tipo === 'encargo') return jg.curro.titulo + ' · ' + (jg.curro.fase ? 'volver' : jg.curro.n) + ' · ' + d;
    if (jg.curro.tipo === 'reparto') return 'Reparto a ' + jg.curro.n + ' · ' + d + ' · ' + (jg.curro.t < jg.curro.limite ? 'prima si llegas en ' + Math.ceil(jg.curro.limite - jg.curro.t) + ' s' : 'sin prima');
    return (jg.curro.fase ? 'Taxi a ' : 'Recoge al cliente en ') + jg.curro.n + ' · ' + d;
  }
  $('objX').onclick = () => { if (jg.esperaTram) { jg.esperaTram = null; jg.toast('Ya no esperas el tranvía'); return; } const via = jg.transito.via; if (jg.esperando) { const { bono } = jg.esperando; jg.transito.deja(); jg.esperando = null; if (bono) { jg.E.inv.bonoBus++; jg.guarda(); jg.toast('Viaje devuelto al bono'); } else jg.cobra(2, 'billete devuelto'); } else if (via && !via.esperando) pideBajar(); else fin('Trabajo cancelado'); };
  function pideTaxi() {
    if (jg.p.mode !== 'foot' || jg.dentro || jg.estrellas) return jg.toast('Ahora no puedes pedir un taxi');
    if (!jg.gps.dest) return jg.toast('Marca antes tu destino en el mapa');
    const q = jg.gps.cerca(jg.p.x, jg.p.z), R = q && jg.gps.calcula(q.x, q.z); if (!R || R.xy.length < 4) return jg.toast('No hay ruta por carretera');
    let largo = 0; for (let i = 2; i < R.xy.length; i += 2) largo += Math.hypot(R.xy[i] - R.xy[i - 2], R.xy[i + 1] - R.xy[i - 1]);
    const tarifa = Math.round(4 + largo / 250); if (jg.E.dinero < tarifa) return jg.toast('La carrera cuesta ' + tarifa + ' € y no te llega');
    const mesh = jg.sim.mesh(geoVeh('sedan', '#f4f5f2', 0), null, 1); ponTaxi(mesh, 'sedan', false);
    jg.carrera = { xy: R.xy, k: 0, x: R.xy[0], z: R.xy[1], mesh, tarifa }; jg.modoPrevio = jg.vista.modo; if (jg.vista.modo === 2) jg.vista.modo = 1;
    jg.p.veh = { type: 'sedan', color: '#f4f5f2', mesh, viaje: true }; jg.p.mode = 'car'; jg.toast('Taxi: ' + tarifa + ' € · toca «Menú» y «Trabajos» para bajar');
  }
  function bajaTaxi(llegado) {
    const c = jg.carrera; jg.carrera = null; jg.E.dinero -= c.tarifa; jg.scene.remove(c.mesh); jg.guarda();
    const x_ = c.x + Math.cos(jg.p.h) * 2, z_ = c.z - Math.sin(jg.p.h) * 2; Object.assign(jg.p, { mode: 'foot', veh: null, x: x_, z: z_, y: jg.W.groundY(x_, z_), v: 0, vx: 0, vz: 0 }); jg.vista.modo = jg.modoPrevio; if (llegado) jg.gps.quita(); jg.toast((llegado ? 'Has llegado' : 'Te bajas aquí') + ' · ' + c.tarifa + ' €');
  }
  function pasoTaxi(dt) {
    const c = jg.carrera, r = c.xy, n = r.length / 2; let h = jg.p.h, resto = 12 * dt;
    while (resto > 0 && c.k < n - 1) { const bx = r[2 * c.k + 2], bz = r[2 * c.k + 3], d = Math.hypot(bx - c.x, bz - c.z); if (d <= resto) { c.x = bx; c.z = bz; c.k++; resto -= d; } else { h = Math.atan2(bx - c.x, bz - c.z); c.x += (bx - c.x) / d * resto; c.z += (bz - c.z) / d * resto; resto = 0; } }
    const giro = Math.atan2(Math.sin(h - jg.p.h), Math.cos(h - jg.p.h)) * Math.min(1, dt * 4); jg.p.h += giro; jg.vista.yaw += giro;
    Object.assign(jg.p, { x: c.x, z: c.z, y: jg.W.groundY(c.x, c.z), v: 12 }); c.mesh.position.set(c.x, jg.p.y + .05, c.z); c.mesh.rotation.y = jg.p.h;
    if (c.k >= n - 1) bajaTaxi(true);
  }
  function trabajos() {
    const mas = (L, f) => L.reduce((a, b) => f(b) < f(a) ? b : a);
    const hacia = (q, n) => { if (jg.dentro) jg.sal(); jg.gps.pon(q.x, q.z, n, jg.p); jg.toast('Marcado en el GPS: ' + n); };
    jg.panel('Trabajos', 'Tienes ' + jg.E.dinero + ' €', [
      jg.carrera ? ['Bajar del taxi', () => bajaTaxi(false)] : ['Pedir un taxi hasta el destino del mapa', pideTaxi],
      [jg.vida?.servicio?.tipo === 'policia' ? 'Policía Local: terminar turno' : 'Policía Local: patrullar y detener infractores', () => jg.vida?.empiezaPolicia()],
      [jg.vida?.servicio?.tipo === 'socorrista' ? 'Socorrista: terminar turno' : 'Socorrista: rescates en la playa', () => jg.vida?.empiezaSocorrista()],
      ['Taxi (súbete a un coche)', taxi, !!jg.curro],
      ['Reparto: ir a un restaurante', () => { const r = mas(jg.comer, c => Math.hypot(c.lx - jg.p.x, c.lz - jg.p.z)); hacia(jg.pu(r), r.n); }],
      ['Conducir un autobús: ir a una parada', () => { const q = mas(jg.transito.paradas, c => Math.hypot(c.x - jg.p.x, c.z - jg.p.z)); hacia(q, 'Parada ' + q.n); }],
      ['🏠 Comprar o alquilar casa: ir a la inmobiliaria más cercana', () => { const s = jg.eco.inmobiliaria(); hacia(s, s.n); }],
      ['Ir al estanco más cercano', () => { const s = mas(jg.vida.estancos, c => Math.hypot(c.x - jg.p.x, c.z - jg.p.z)); hacia(s, s.n); }],
      ['Ir a la barbería más cercana', () => { const s = mas(jg.vida.barberias, c => Math.hypot(c.x - jg.p.x, c.z - jg.p.z)); hacia(s, s.n); }],
      ['Diario de Salou (noticias y alcalde)', () => jg.vida?.abreNoticias()],
      ['Ir a casa', () => hacia(jg.cercana(), 'Tu casa')],
      ['Cómo se juega', ayuda]]);
  }
  const ayuda = () => jg.panel('Cómo se juega', 'Sin historia: ciudad abierta. Empiezas en una habitación alquilada en el Carrer de Barcelona. Hay inmobiliarias, concesionarios, bancos, talleres y gasolineras en sus sitios; cada 30 minutos de juego pagas los recibos del mes. Gana dinero repartiendo, de taxista o conduciendo el bus y el tranvía. Gástalo en restaurantes, discotecas y vehículos. Si atropellas o disparas a alguien, la policía te perseguirá:  Fachadas con foto: Mapillary (' + AUTORES.join(', ') + '), CC BY-SA 4.0. Policía: las patrullas están siempre en su zona y acuden desde donde estén. Para escapar, que no te vean un rato; después se acuerdan de tu cara y tu vehículo durante diez minutos (cambiarte de ropa ayuda). Con K ves tu nivel, los eventos en vivo, los contratos y los retos del día. Si te agarran, pulsa Espacio deprisa. Hay controles en el Karting, la plaza de Europa y salidas de autopista: para o tendrás problemas.', []);

  return { coge, sube, baja, pideBajar, puntoCalle, reparto, conduceBus, conduceTram, pasoCurro, textoCurro, pasoTaxi, trabajos, ayuda };
}
