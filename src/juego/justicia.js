// Policia y sus consecuencias: delitos, controles, multas, detencion y hospital.
// Lo que viene del resto del juego llega en jg (ver creaJuego en ../juego.js).
import { cobroHospital, esGrave } from '../partida.js';
import { geoVeh, esMoto } from '../flota.js';
import { patrulla } from '../policia.js';
import { creaPersecucion, creaFicha } from '../persecucion.js';
import { azar } from '../core/semilla.js';

const rnd = () => azar.flujo('justicia')();
export function creaJusticia(jg) {
  const nombrePueblo = q => q.n.replace('Policia Local de ', '');
  // coches aparcados junto a cada comisaria; llevarse uno es delito
  const aparcados = [];
  for (const q of Object.values(jg.POLI)) {
    const nx = Math.sin(q.h), nz = Math.cos(q.h); let puestos_ = 0;
    for (const [a, b] of [[4.5, 2.2], [-4.5, 2.2], [9.5, 2.4], [-9.5, 2.4], [14, 2.4], [-14, 2.4]]) {
      const cx = q.x - nx * b + nz * a, cz = q.z - nz * b - nx * a; if (puestos_ > 1 || jg.M.inBuilding(cx, cz) >= 0) continue;
      const v = jg.sim.vehicle('car', 'suv', '#f4f6f8', cx, cz, q.h + Math.PI / 2); patrulla(v.mesh, nombrePueblo(q)); v.rid = 'com' + aparcados.length; v.k = 0; aparcados.push(v); puestos_++;
    }
  }
  // el agente (o la patrulla) mas cercano habla
  function habla(texto) {
    let q = null, m = 45; for (const a of [...pers.agentes, ...polis]) { const d = Math.hypot(a.x - jg.p.x, a.z - jg.p.z); if (d < m) { m = d; q = a; } }
    if (q) jg.x.dice?.(q, texto); else jg.toast('Agente: «' + texto + '»');
  }
  // un delito solo llega a la policia si un agente lo ve o un testigo llama al 112
  let cargos = null;
  function delito(n = 1, o = {}) {
    let dato = o.avisado;
    if (!dato) { const r = pers.delito(n, o); if (!r.ya) { if (r.llama) { if (r.quien) jg.x.dice?.(r.quien, '¿112? Mire, acabo de ver algo…'); } return; } dato = r.dato; }
    const antes = jg.estrellas; jg.estrellas = Math.min(3, jg.estrellas + n);
    cargos = cargos || []; cargos.push(dato.clave || 'delito' + Math.min(3, n));
    // lo que consta, sale en el diario con tu descripcion (las faltas de trafico no son noticia)
    const clave = dato.clave || '';
    const grave = n >= 2 || /rob|coche|atropell|agente|dispar|arma/.test(clave);
    if (grave && !/veloc|semaf|control|ruido|basura/.test(clave)) jg.sim.fama?.hecho(jg.p.armado && n > 1 ? 'arma' : jg.p.mode === 'car' ? (/rob|coche/.test(clave) ? 'robo' : n > 1 ? 'atropello' : 'huida') : 'golpe', .25 + n * .22);
    pers.avisa({ x: dato.x, z: dato.z, h: dato.h });
    if (jg.estrellas > antes && !o.avisado) habla(jg.estrellas > 1 ? '¡Alto! ¡Policía! ¡Al suelo!' : '¡Eh, usted! Deténgase un momento.');
    if (jg.estrellas > antes) {
      const rr = jg.M.nearRoad(jg.p.x, jg.p.z, 35, e => !!e.name);
      jg.noticias?.registra('persecucion', { calle: rr ? jg.M.names[rr.e.name] : 'Salou' }, { silencio: true, enfriar: 90 });
    }
  }
  const ficha = creaFicha(jg.E, jg.p, () => jg.guarda());
  const pers = creaPersecucion({ scene: jg.scene, M: jg.M, W: jg.W, sim: jg.sim, p: jg.p, gps: jg.gps, patrulla, geoVeh, toast: m => jg.toast(m), ficha, delito: (n, o) => delito(n, o), multa: m => multa(m), control: () => controlTrafico(), onControlAviso: (tipo, k, d) => jg.x.alertaControl?.(tipo, k, d) }), polis = pers.coches;
  // forcejeos (src/agarre.js): quien te coge, quien gana y que pasa despues
  const A = jg.sim.agarre.al;
  A.aviso = a => { if (a.tipo === 'policia') jg.x.dice?.(a.quien, a.enCoche ? '¡Policía! ¡Baje del vehículo!' : '¡Quieto! ¡Queda detenido!'); };
  A.sacado = (a, veh) => { if (a.tipo !== 'policia') { jg.toast('Te han sacado del coche'); if (a.quien.dueno === veh) jg.sim.recupera(a.quien); } };
  A.reducido = a => { if (a.tipo === 'policia') return multa(); jg.p.derribado = 1.5; jg.p.hp = Math.max(5, jg.p.hp - 8); jg.toast('Te han tirado al suelo'); if (a.quien.mente) a.quien.mente.confronta = null; };
  A.suelto = a => { jg.toast('¡Te has soltado!'); jg.soltado?.(); if (a.tipo === 'policia') delito(1, { visto: true }); }; // resistirse tambien cuenta
  jg.sim.agredido = (a, n) => { delito(n, { visto: true }); };
  // de tu lado: entregarte, o preguntar a un agente que pasa
  const agenteCerca = () => pers.agentes.find(a => !a.down && !a.muneco && !a.sujeta && Math.hypot(a.x - jg.p.x, a.z - jg.p.z) < (jg.estrellas ? 9 : 2.6));
  const CHARLA = ['Buenas. Todo tranquilo por aquí.', 'La comisaría está en el mapa, con el icono azul.', 'Cuidado con los tirones en el paseo.', 'Si ve algo raro, llame al 112.', 'Circule, por favor. Buenas noches.'];
  function conAgente(prueba) {
    const a = !jg.p.sujeto && agenteCerca(); if (!a) return;
    if (jg.estrellas) prueba(2.5, 9, 'Entregarse', () => { habla('Ha hecho bien. Acompáñeme.'); multa(); });
    else prueba(1.5, 3, 'Hablar con el agente', () => { a.miraA = a.h = Math.atan2(jg.p.x - a.x, jg.p.z - a.z); a.aturdido = 3; jg.x.dice?.(a, CHARLA[Math.floor(rnd() * CHARLA.length)]); });
  }
  function controlTrafico() {
    habla('Buenas. Documentación y permiso, por favor.');
    if (ficha.conocido()) { habla('Un momento… a usted lo estábamos buscando.'); jg.estrellas = 1; return multa(); }
    if (!jg.E.puntos) return habla(jg.ley.sanciona('sinpuntos'));
    const T_ = jg.p.veh?.type, falta = T_ === 'patin' || T_ === 'bici' ? null : esMoto(T_) ? 'moto' : 'coche';
    if (falta && !jg.eco.carnet(falta)) { const n = Math.min(100, Math.max(0, jg.E.dinero)); jg.E.dinero -= n; jg.guarda(); habla('Sin permiso no puede conducir. ' + (n ? 'Son ' + n + ' euros, y el' : 'El') + ' vehículo se queda aquí.'); if (jg.p.veh) jg.sim.exit(true); return; }
    const a = jg.ley.alcoholemia();
    if (a) { habla('Ha dado ' + jg.E.alcohol.toFixed(2).replace('.', ',') + '. ' + jg.ley.sanciona(a) + ' El vehículo se queda aquí.'); if (jg.p.veh) jg.sim.exit(true); }
    else { habla('Todo en regla. Buen viaje.'); }
  }
  function limpia() { jg.estrellas = 0; jg.preso = 0; cargos = null; pers.calma(); if (jg.sirena) { jg.sirena.g.gain.value = 0; } }
  function pasoPolicia(dt, T) {
    if (jg.p.veh && aparcados.includes(jg.p.veh)) { aparcados.splice(aparcados.indexOf(jg.p.veh), 1); delito(2, { visto: true }); }
    jg.ley.paso(dt); jg.juegoEnMarcha = true; jg.eco.paso(dt);
    if (jg.p.veh?.propio && jg.p.veh.dano) jg.eco.eco.veh[jg.p.veh.propio] = jg.p.veh.dano;
    pasoEncargo(); conduciendoSinPermiso(dt);
    const { cerca, escapado } = pers.paso(dt, T, { estrellas: jg.estrellas, dentro: jg.dentro, noche: jg.x.hora() >= 22 || jg.x.hora() < 6 });
    if (jg.estrellas) {
      if (escapado) { ficha.apunta(); limpia(); jg.huido = true; jg.toast('Has despistado a la policía, pero se acuerdan de tu cara'); }
    }
    const ac = jg.x.ac();
    if (ac && jg.estrellas) {
      if (!jg.sirena) { const o = ac.createOscillator(), gn = ac.createGain(); o.type = 'triangle'; gn.gain.value = 0; o.connect(gn).connect(ac.destination); o.start(); jg.sirena = { o, g: gn }; }
      jg.sirena.o.frequency.value = 680 + 260 * (Math.sin(T * 7) > 0); jg.sirena.g.gain.value = jg.dentro ? 0 : Math.max(0, 1 - cerca / 160) * .09;
    }
  }
  // conducir sin carnet: si te ve un agente, denuncia
  let sinPermiso = 0;
  function conduciendoSinPermiso(dt) {
    sinPermiso -= dt; const v = jg.p.veh; if (sinPermiso > 0 || jg.estrellas || !v) return;
    const falta = jg.p.mode === 'car' ? (v.type === 'patin' ? null : esMoto(v.type) ? 'moto' : 'coche') : jg.p.mode === 'boat' ? 'barco' : jg.p.mode === 'plane' ? 'avion' : null;
    if (!falta || jg.eco.carnet(falta) || v.viaje || Math.abs(jg.p.v) < 3 || pers.controles.some(k => k.montado && Math.hypot(k.x - jg.p.x, k.z - jg.p.z) < 50)) return; // en un control, el permiso se pide al parar
    sinPermiso = 5; if (pers.coches.some(c => Math.hypot(c.x - jg.p.x, c.z - jg.p.z) < 18)) { sinPermiso = 180; delito(1, { visto: true, clave: 'sinpermiso' }); habla('¿Y su permiso? No puede conducir.'); }
  }
  function pasoEncargo() {
    if (jg.curro?.tipo !== 'encargo' || Math.hypot(jg.curro.x - jg.p.x, jg.curro.z - jg.p.z) > 8) return;
    if (!jg.curro.fase) { Object.assign(jg.curro, { fase: 1, x: jg.curro.origen.x, z: jg.curro.origen.z }); jg.gps.pon(jg.curro.x, jg.curro.z, jg.curro.origen.n, jg.p); jg.toast('Hecho. Vuelve a cobrar'); }
    else { const c = jg.curro; jg.curro = null; jg.gps.quita(); c.hecho(); jg.cobra(c.paga, c.titulo.split(':')[0]); }
  }
  function multa(modo = null) {
    // lo leve o cooperativo (1 estrella sin huir ni armas) es una multa en el sitio; lo grave acaba en comisaria
    const L = cargos || ['delito1'], grave = modo !== 'pacifica' && esGrave(L), textos = [...new Set(L)].map(c => jg.ley.sanciona(c));
    ficha.borra(); limpia(); jg.guarda();
    // lo leve se paga alli mismo y se sigue camino, sin bajar del vehiculo
    if (!grave) { habla('Le pongo una multa. Puede seguir, y vaya con cuidado.'); return jg.toast(textos.join(' · ') + ' · Puede seguir'); }
    const q = jg.mossos; jg.funde(() => { aCasa(q); jg.toast('Detenido. ' + textos.join(' · ') + ' · Sales de ' + q.n); });
  }
  // control de los Mossos en el limite del mapa: te detienen y te dejan en su comisaria, sin multa ni antecedentes
  function detenerLimite() {
    if (jg.dentro || jg.viajando) return;
    habla('Alto. Esta zona está cerrada. Acompáñenos a comisaría; no hay multa.');
    limpia(); jg.guarda();
    const q = jg.mossos; jg.funde(() => { aCasa(q); jg.toast('Detenido en el control · Sin multa · Estás en ' + q.n); });
  }
  function interrumpe() { // antes de saltar a otro sitio
    if (jg.dentro) jg.sal(); if (jg.transito.via) { if (!jg.transito.via.esperando) jg.baja(); else jg.transito.deja(); } jg.esperando = null; if (jg.curro && (jg.curro.tipo === 'bus' || jg.curro.tipo === 'tram')) jg.curro = null;
  }
  function aCasa(h = jg.cercana()) { interrumpe(); if (jg.p.veh) jg.sim.exit(true); jg.x.viaja(h.x, h.z); jg.enLaPuerta(h); jg.vista.pitch = .12; }
  function alHospital() { const q = jg.centro(), n = cobroHospital(jg.E.dinero); jg.E.dinero -= n; limpia(); jg.guarda(); aCasa(q); jg.toast('Te han atendido en ' + q.n + (n ? ' · ' + n + ' €' : '')); }

  return { conAgente, delito, ficha, pers, polis, pasoPolicia, multa, detenerLimite, interrumpe, aCasa, alHospital };
}
