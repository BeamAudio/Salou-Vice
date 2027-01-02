// Lo que cada cual quiere hacer: su objetivo segun la hora, su coche (andar hasta el, subir, conducir, aparcar y volver),
// quedar con otros y tratar con los jugadores. Solo decide el equipo que simula a esa persona; los demas copian donde esta,
// que coche lleva y lo que dice. El objetivo sale de su look y la hora: si pasa a otro equipo sigue queriendo lo mismo.
import { azar } from './core/semilla.js';
import { rolDe, caracter } from './caracter.js';
import { PLAZAS, DURA, clase, objetivos } from './fisica/subirse.js';
import { ponPuerta } from './flota.js';
import { directo, reengancha } from './pisar.js';

const rnd = () => azar.flujo('agenda')(), TAU = Math.PI * 2;
const fijo = (n, k) => { const s = Math.sin((n || 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
const uno = L => L[rnd() * L.length | 0];

export function objetivo(look, hora = 13, lluvia = 0) {
  const rol = rolDe(look), h = hora | 0;
  const elige = L => { let r = fijo(look, 200 + h) * L.reduce((s, x) => s + x[1], 0); for (const [k, w] of L) if ((r -= w) <= 0) return k; return L[0][0]; };
  if (lluvia > .3) return elige([['casa', 4], ['comer', 2], ['compras', 2], ['bus', 1]]);
  if (h < 7) return rol === 'nocturno' ? elige([['fiesta', 5], ['casa', 3]]) : 'casa';
  if (h >= 13 && h < 16 || h >= 20 && h < 23) return elige([['comer', 6], ['paseo', 2], [rol === 'trabajador' ? 'trabajo' : 'descanso', 2]]);
  if (h >= 23) return elige([['fiesta', rol === 'nocturno' ? 6 : 2], ['casa', 4], ['paseo', 1]]);
  if (rol === 'trabajador') return elige([['trabajo', 6], ['compras', 1], ['bus', 2], ['descanso', 1]]);
  if (rol === 'turista') return elige([['playa', 4], ['paseo', 3], ['compras', 2], ['descanso', 1]]);
  return elige([['compras', 3], ['paseo', 3], ['descanso', 2], ['playa', 2], ['bus', 1]]);
}

const PLAN = {
  trabajo: ['Voy a currar, que entro ya.', 'Al trabajo, como todos los días.'], comer: ['Me voy a comer algo.', 'Tengo un hambre… busco una terraza.'],
  playa: ['Bajo a la playa un rato.', 'Hoy toca playa.'], compras: ['Voy a hacer unos recados.', 'A por cuatro cosas y vuelvo.'],
  paseo: ['Dando una vuelta, sin prisa.', 'Estirando las piernas.'], descanso: ['Busco un banco para sentarme.', 'Voy a descansar un poco.'],
  bus: ['Voy a pillar el bus.', 'A ver si no se me escapa el bus.'], fiesta: ['¡Hoy salimos! Voy para la disco.', 'He quedado de fiesta.'], casa: ['Tirando para casa.', 'Ya va siendo hora de volver.'],
};
const CHARLAS = [
  ['¡Hombre! ¿Qué tal todo?', 'Tirando, mucho curro. ¿Y tú?', 'Aprovechando que hace bueno.'],
  ['¿Vas esta noche a la disco?', 'Si no acabo reventado, sí.', 'Anda, que te esperamos.'],
  ['¿Has visto cómo está el tráfico?', 'Imposible aparcar cerca de la playa.', 'Por eso voy andando.'],
  ['¿Comemos juntos un día?', 'Cuando quieras, conozco un sitio.', 'Pues te tomo la palabra.'],
  ['Què tal, com anem?', 'Anar fent, ja veus.', 'Doncs vinga, a seguir bé.'],
];

export function creaAgenda(sim) {
  const M = sim.M, maniobras = [], charlas = [], juntos = [], luego = [];
  const consumidos = sim.consumidos ||= new Map(); // rid que deja de existir (subio al coche, aparco): los demas lo borran
  const gasta = o => { if (o.rid) { consumidos.set(o.rid, (sim.reloj || 0) + 2); o.rid = undefined; o.k = 0; } };
  const jugadores = () => { const L = []; if (sim.p.mode === 'foot' && !sim.p.down) L.push(sim.p); for (const a of sim.ajenos?.values?.() || []) if (a.q.m === 0 && !a.q.dentro && a.q.hp > 0) L.push(a.q); return L; };
  const di = (c, texto) => { if (Math.hypot(c.x - sim.p.x, c.z - sim.p.z) < 24 || sim.observado?.(c, 24)) sim.dice?.(c, texto); };
  const mira = (c, o) => { c.miraA = Math.atan2(o.x - c.x, o.z - c.z); };
  const despues = (s, f) => luego.push({ s, f });
  const libre = c => c.ped && !c.de && !c.fijo && !c.sigue && !c.va && !c.paso && !c.down && !c.muneco && !(c.susto > 0) && !(c.quieto > 0) && !c.beach && !c.sit && !c.disputa && !c.delito && !c.sujeta && !c.chaleco && !c.dueno && !(c.mente?.confronta || c.mente?.curiosea || c.mente?.ayuda);
  const lejosDeJugadores = (x, z, r) => Math.hypot(x - sim.p.x, z - sim.p.z) > r && jugadores().every(j => Math.hypot(x - j.x, z - j.z) > r);

  // ---- coches: donde hay que ponerse para abrir la puerta del conductor
  function puerta(v) {
    const o = objetivos(clase(v), 0, 0), co = Math.cos(v.h), si = Math.sin(v.h);
    return { x: v.x + co * o.cad[0] + si * o.cad[2], z: v.z - si * o.cad[0] + co * o.cad[2], h: v.h + o.yaw };
  }
  const abre = (v, u) => { const k = PLAZAS[clase(v)].plazas[0][3]; if (k >= 0) ponPuerta(v.mesh, v.type, v.color, k, u === null ? 0 : objetivos(clase(v), 0, u).puerta); };
  const sirve = v => v && PLAZAS[clase(v)]?.coche && v.type !== 'bus' && M.nearRoad(v.x, v.z, 10, e => e.cls < 8);

  // su coche si lo tiene a mano; si no, uno aparcado cerca
  function buscaCoche(c) {
    if (c.coche) { if (sim.loose.includes(c.coche) && c.coche !== sim.p.veh && Math.hypot(c.coche.x - c.x, c.coche.z - c.z) < 60) return { v: c.coche }; c.coche = null; }
    let mejor = null, md = 40;
    for (const ch of sim.W.near?.(c.x, c.z) || []) for (const q of ch.parked || []) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < md && sirve(q) && lejosDeJugadores(q.x, q.z, 9)) { md = d; mejor = { ch, q }; } }
    return mejor;
  }
  function destino(c, que) {
    const lejos = () => { for (let i = 0; i < 6; i++) { const a = rnd() * TAU, d = 350 + rnd() * 550, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (que === 'playa' ? M.playa(x, z) : M.nearRoad(x, z, 60, e => e.cls < 8)) return { x, z }; } return null; };
    if (que === 'comer') { const L = sim.lugares?.comer.filter(q => { const d = Math.hypot(q.lx - c.x, q.lz - c.z); return d > 200 && d < 1200; }); if (L?.length) { const q = uno(L); return { x: q.lx, z: q.lz }; } }
    if (que === 'fiesta' && sim.fiesta?.length) { const q = uno(sim.fiesta); return { x: q.x, z: q.z }; }
    return lejos();
  }
  function vaAlCoche(c, coche) {
    const v = coche.v || coche.q, q = puerta(v);
    if (!directo(M, c.x, c.z, q.x, q.z, 3.5)) return false;
    c.va = { x: q.x, z: q.z, t: 30, cerca: .45, llega: () => sube(c, coche) };
    return true;
  }
  function sube(c, coche) {
    let v = coche.v;
    if (!v) { // un aparcado del decorado pasa a ser un coche de verdad
      const { ch, q } = coche; if (!ch.parked.includes(q) || !lejosDeJugadores(q.x, q.z, 5)) return;
      sim.W.takeParked(ch, q); v = sim.vehicle('car', q.type, q.color, q.x, q.z, q.h); v.rid = 'q' + Math.round(q.x * 2) + ',' + Math.round(q.z * 2); v.k = 1; if (q.y !== undefined) v.mesh.position.y = q.y;
    } else if (!sim.loose.includes(v) || v === sim.p.veh) return;
    const q = puerta(v); Object.assign(c, { x: q.x, z: q.z, h: q.h, coche: v, fijo: true, quieto: 99, subiendo: { v, u: 0 } });
    maniobras.push({ c, v, sale: false });
  }
  // se sienta, cierra y sale cuando no viene nadie
  function arranca(c, v) {
    const r = M.nearRoad(v.x, v.z, 14, e => e.cls < 8); if (!r) return false;
    if (sim.traffic.some(o => Math.hypot(o.x - v.x, o.z - v.z) < 9)) return null;
    const dir = r.e.one || Math.cos(v.h - Math.atan2(r.dx, r.dz)) > 0 ? 1 : -1, que = objetivo(c.look, sim.hora);
    const n = { e: r.e, dir, s: dir > 0 ? r.s : r.e.len - r.s, side: 1, v: 0, type: v.type, color: v.color, look: c.look, x: v.x, z: v.z, h: v.h, ruta: null, npc: true, edad: 0, que, destino: destino(c, que) };
    if (v.fis) { sim.fis?.quitaCoche(v.fis); v.fis = null; }
    sim.scene.remove(v.mesh); sim.loose.splice(sim.loose.indexOf(v), 1); gasta(v);
    gasta(c); sim.liberaPeaton(c); const i = sim.peds.indexOf(c); if (i >= 0) sim.peds.splice(i, 1);
    n.mesh = sim.mallaTrafico(n); n.mesh.position.set(n.x, M.H(n.x, n.z) + .06, n.z); n.mesh.rotation.y = n.h;
    sim.traffic.push(n); (sim.porRutar ||= []).push(n);
    return true;
  }
  // ha aparcado (src/vida.js): se baja el mismo que conducia y sigue a pie hasta donde iba
  function baja(v, look, que, fin) {
    if (!sirve(v)) { const c = { x: v.x + Math.cos(v.h), z: v.z - Math.sin(v.h), h: v.h, look, phase: 0, v: 1.25, gone: 0 }; if (M.inBuilding(c.x, c.z) < 0 && reengancha(sim, c)) sim.peds.push(c); return true; }
    const q = puerta(v), c = { x: q.x, z: q.z, h: q.h, look, phase: 0, v: 1.25, gone: 0, coche: v, fijo: true, quieto: 99, subiendo: { v, u: 1 } };
    if (fin && Math.hypot(fin.x - q.x, fin.z - q.z) < 250) c.meta = { x: fin.x, z: fin.z, hace: que === 'comer' ? 'terraza' : 'entra', que, paciencia: 150 };
    sim.peds.push(c); maniobras.push({ c, v, sale: true });
    return true;
  }
  function pasoManiobras(dt) {
    for (let i = maniobras.length - 1; i >= 0; i--) {
      const m = maniobras[i], { c, v } = m, S = c.subiendo;
      const corta = !S || c.down || c.muneco || c.susto > 0 || c.de || !sim.peds.includes(c) || !sim.loose.includes(v) || v === sim.p.veh;
      if (!corta) {
        S.u = Math.max(0, Math.min(1, S.u + (m.sale ? -dt : dt) / DURA(clase(v)))); abre(v, S.u);
        if (m.sale ? S.u > 0 : S.u < 1) continue;
        if (!m.sale) { abre(v, null); const r = arranca(c, v); if (r === null && (m.espera = (m.espera || 0) + dt) < 12) continue; if (r) { maniobras.splice(i, 1); continue; } }
      }
      maniobras.splice(i, 1); if (sim.loose.includes(v)) abre(v, null);
      c.subiendo = null; c.fijo = false; c.quieto = 0; if (!c.down && !c.de) reengancha(sim, c);
    }
  }

  // ---- entre ellos: se acercan, hablan por turnos y a veces siguen juntos un rato
  function queda() {
    const L = sim.peds.filter(c => libre(c) && !c.grupo && Math.hypot(c.x - sim.p.x, c.z - sim.p.z) < 60);
    const a = uno(L); if (!a || caracter(a.look).sociable < .5) return;
    const b = L.find(o => o !== a && Math.hypot(o.x - a.x, o.z - a.z) > 2 && Math.hypot(o.x - a.x, o.z - a.z) < 14 && caracter(o.look).sociable > .35);
    if (!b || !directo(M, a.x, a.z, b.x, b.z, 0)) return;
    const d = Math.hypot(a.x - b.x, a.z - b.z), x = b.x + (a.x - b.x) / d, z = b.z + (a.z - b.z) / d;
    b.quieto = 14; mira(b, a);
    a.va = { x, z, t: 12, cerca: .4, llega: () => { if (!sim.peds.includes(b) || b.down || b.susto > 0) return; const F = uno(CHARLAS); a.quieto = b.quieto = F.length * 2.8 + 1; mira(a, b); mira(b, a); charlas.push({ a, b, F, i: 0, t: .2 }); } };
  }
  function pasoCharlas(dt) {
    for (let i = charlas.length - 1; i >= 0; i--) {
      const q = charlas[i], { a, b } = q;
      if (a.down || b.down || a.susto > 0 || b.susto > 0) { charlas.splice(i, 1); continue; }
      a.gesto = q.i % 2 ? .6 : 0; b.gesto = q.i % 2 ? 0 : .6;
      if ((q.t -= dt) > 0) continue;
      if (q.i < q.F.length) { di(q.i % 2 ? b : a, q.F[q.i]); q.i++; q.t = 2.8; continue; }
      charlas.splice(i, 1); a.quieto = b.quieto = 0;
      if (rnd() < .45 && a.ped && sim.peds.includes(a) && sim.peds.includes(b)) { Object.assign(b, { sigue: a, lat: .75 * (a.side || 1), atras: .15 }); juntos.push({ b, t: 25 + rnd() * 40 }); }
    }
    for (let i = juntos.length - 1; i >= 0; i--) { const q = juntos[i]; if ((q.t -= dt) > 0 && q.b.sigue) continue; juntos.splice(i, 1); if (q.b.sigue) { di(q.b, uno(['Bueno, yo tiro por aquí. ¡Nos vemos!', 'Me quedo por aquí. ¡Hasta luego!'])); q.b.dir = q.b.sigue.dir; reengancha(sim, q.b); } }
  }

  // ---- con los jugadores
  // despues del saludo te cuentan a donde van; si les vuelves a hablar, los sociables te acompañan
  function charlaCon(c) {
    sim.mundo?.toma?.(c);
    const t = sim.reloj || 0, otraVez = c.habladoT && t - c.habladoT < 25; c.habladoT = t;
    if (otraVez && caracter(c.look).sociable > .55 && c.ped && !c.fijo) { di(c, uno(['Venga, te acompaño un rato.', 'Voy contigo, no tengo prisa.'])); c.acompana = 30 + rnd() * 30; c.quieto = 0; acompanantes.add(c); return; }
    const que = c.meta?.que || objetivo(c.look, sim.hora);
    despues(2.6, () => { if (!c.down && !(c.susto > 0)) di(c, uno(PLAN[que] || PLAN.paseo)); });
  }
  const acompanantes = new Set();
  function pasoAcompanan(dt) {
    const p = sim.p;
    for (const c of acompanantes) {
      const d = Math.hypot(p.x - c.x, p.z - c.z), fin = (c.acompana -= dt) < 0 || d > 25 || p.mode !== 'foot' || p.down || c.down || c.susto > 0 || c.de || !sim.peds.includes(c);
      if (fin) { acompanantes.delete(c); c.va = null; c.acompana = 0; if (!c.down && !c.de && sim.peds.includes(c)) { if (!(c.susto > 0)) di(c, uno(['Bueno, me vuelvo. ¡Cuídate!', 'Yo me quedo aquí. ¡Hasta otra!'])); reengancha(sim, c); } continue; }
      c.quieto = 0;
      c.va = { x: p.x - Math.sin(p.h) * .8 + Math.cos(p.h) * 1, z: p.z - Math.cos(p.h) * .8 - Math.sin(p.h) * 1, t: 2, cerca: .5, v: Math.max(1.3, Math.min(5, d * 1.4)) };
    }
  }
  // alguien con ganas de hablar se acerca a un jugador que esta parado
  function seAcerca() {
    const j = uno(jugadores().filter(j => Math.abs(j.v ?? j.s ?? 0) < .8)); if (!j) return false;
    const c = sim.peds.find(c => libre(c) && !c.grupo && caracter(c.look).sociable > .7 && !(c.mente?.recuerda > .2) && Math.hypot(c.x - j.x, c.z - j.z) > 2.5 && Math.hypot(c.x - j.x, c.z - j.z) < 12 && directo(M, c.x, c.z, j.x, j.z, 1.5));
    if (!c) return false;
    const d = Math.hypot(c.x - j.x, c.z - j.z), h = sim.hora ?? 13, hm = `${h | 0}:${String((h % 1) * 60 | 0).padStart(2, '0')}`;
    const [pide, gracias] = rolDe(c.look) === 'turista' ? uno([['Perdona, ¿me haces una foto?', '¡Genial, muchas gracias!'], ['Disculpa, ¿la playa por dónde cae?', 'Vale, ya me oriento. ¡Gracias!']]) : uno([['Perdona, ¿tienes hora?', `Ah, las ${hm} ya. ¡Gracias!`], ['Oye, ¿tú no eres de por aquí, no?', 'Pues bienvenido. ¡Que lo disfrutes!']]);
    c.va = { x: j.x + (c.x - j.x) / d * 1.3, z: j.z + (c.z - j.z) / d * 1.3, t: 14, cerca: .4, llega: () => { c.quieto = 6; mira(c, j); c.gesto = .6; di(c, pide); despues(3.4, () => { if (!c.down && !(c.susto > 0)) { mira(c, j); di(c, gracias); } }); } };
    return true;
  }

  let reloj = 1, social = 8, jugador = 25, turno = 0;
  return {
    baja, gasta, charlaCon, buscaCoche, vaAlCoche,
    paso(dt) {
      pasoManiobras(dt); pasoCharlas(dt); pasoAcompanan(dt);
      for (let i = luego.length - 1; i >= 0; i--) if ((luego[i].s -= dt) < 0) { const [q] = luego.splice(i, 1); q.f(); }
      if ((social -= dt) < 0) { social = 4 + rnd() * 5; if (charlas.length < 3) queda(); }
      if ((jugador -= dt) < 0) jugador = seAcerca() ? 45 + rnd() * 45 : 6;
      // quien coge el coche: pocos a la vez, de dos en dos miradas por segundo
      if ((reloj -= dt) > 0) return; reloj = .5;
      for (const [rid, hasta] of consumidos) if (hasta < (sim.reloj || 0)) consumidos.delete(rid);
      if (maniobras.length >= 3 || sim.traffic.length > (sim.maxCars || 30) + 4 || !sim.peds.length) return;
      for (let k = 0; k < 6; k++) {
        const c = sim.peds[turno = (turno + 1) % sim.peds.length];
        if (!libre(c) || c.grupo || c.perro || Math.hypot(c.x - sim.p.x, c.z - sim.p.z) > 120) continue;
        // quien ha dejado el coche cerca vuelve a por el; de los demas, los que conducen, de vez en cuando
        if (!(c.vuelveCoche && rnd() < .5) && !(fijo(c.look, 77) < .4 && rnd() < .06)) continue;
        const coche = buscaCoche(c); if (coche && vaAlCoche(c, coche)) { c.vuelveCoche = false; return; }
      }
    },
  };
}
