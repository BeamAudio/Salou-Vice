// El mundo compartido entre todos los jugadores, esten donde esten. Cada cosa (coche, persona, policia, ambulancia, barco)
// la simula un solo equipo y los demas la copian:
// - cada uno solo crea trafico y gente donde no llega otro que entro antes (ocupado), y manda todo lo suyo a todos;
// - quien se acerca a un coche o a una persona se la queda (k sube): chocar, pegar, robar o empujar funciona igual para todos;
// - las patrullas son las mismas en todos los equipos: las lleva quien entro primero, salvo las que estan persiguiendo a
//   alguien, que las lleva el perseguido, con sus agentes;
// - lo que se rompe y los aparcados que alguien se ha llevado se repiten a quien llega despues.
import * as THREE from 'three';
import { angDiff } from './angulo.js';
import { VERSION } from './protocolo.js';
import { ahoraMs } from './core/reloj.js';
import { geoVeh } from './flota.js';
import { creaAndante } from './fisica/paso.js';
import { creaPosado } from './fisica/subirse.js';
import { arrodillado, SANITARIO } from './servicios.js';

// hasta donde llega cada equipo creando cosas, y hasta donde se dibuja lo de los demas
export const ZONA = { c: 340, p: 185, b: 1300 };
const VISTA = { c: 430, p: 230, b: 1300, l: 430, a: 260 };
const PERIODO = .17, TROZO = 6800, CALLADO = 2600;
const ACTIVO = m => m !== 'patrulla' && m !== 'base';
const d1 = v => Math.round(v * 10), h2 = v => Math.round(v * 100);
const lista = v => Array.isArray(v) ? v : [];

export function creaMundoRed({ sim, net, W, M, scene, p, pers, estrellas, destroz, servicios, yaJuega, dentro }) {
  const otros = new Map();   // jugador -> { en, t, trozos, q }
  const espejos = new Map(); // rid -> { kind, peer, obj, m, visto, desde, cae, averia }
  const usados = new Map();  // rid -> { id, t } (lo conduce otro: nadie mas lo vuelve a crear hasta t)
  const fantasmas = new Map(), medicos = new Map(); // ambulancias y sanitarios de otros
  const ajenosControl = new Map();
  let serie = 0, seq = 0, turno = 0, reloj = 0, tomados = new Set(), cola = [], mandados = 0;
  // lo que dice la gente se oye en todos los equipos
  const diAqui = sim.dice;
  sim.dice = (c, t) => { if (!c.de) c.dicho = { t, h: performance.now() }; if (!(Math.hypot(c.x - p.x, c.z - p.z) > 35)) diAqui?.(c, t); };
  let entrada = 0;
  const ahora = () => performance.now();
  const yo = () => net.myId;
  const antes = (id, o = otros.get(id)) => !!o && (o.en < entrada || o.en === entrada && id < yo()); // ¿entro antes que yo?
  const activos = () => [...otros].filter(([, o]) => ahora() - o.t < CALLADO);
  const posDe = id => net.peers.get(id);
  const dist = (a, b) => a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 1e9;

  // ---- reparto del terreno
  sim.ocupado = (x, z, r) => { for (const [id, o] of otros) { if (ahora() - o.t > CALLADO || !antes(id, o)) continue; const q = posDe(id); if (q && Math.hypot(q.x - x, q.z - z) < r) return true; } return false; };
  sim.observado = (c, r) => { for (const [id, o] of otros) { if (ahora() - o.t > CALLADO) continue; const q = posDe(id); if (q && Math.hypot(q.x - c.x, q.z - c.z) < r) return true; } return false; };

  // ---- aparcados que alguien se ha llevado
  const clave = q => Math.round(q.x * 2) + ',' + Math.round(q.z * 2);
  const takeParked = W.takeParked.bind(W);
  W.takeParked = (ch, q) => { tomados.add(clave(q)); takeParked(ch, q); };
  function aplicaTomados() { for (const ch of W.chunks?.values?.() || []) { if (!ch.parked) continue; for (let i = ch.parked.length - 1; i >= 0; i--) { const q = ch.parked[i]; if (tomados.has(clave(q))) takeParked(ch, q); } } }

  // ---- lo mio
  const marca = o => { o.rid ||= String(yo()).slice(0, 5) + '.' + (serie++).toString(36); o.k ||= 0; return o.rid; };
  const propios = () => {
    const m = new Map(), pon = (kind, L) => { for (const o of L) if (o.rid && !o.de) m.set(o.rid, { kind, o }); };
    pon('c', sim.traffic); pon('p', sim.peds); pon('l', sim.loose); pon('b', sim.boats); pon('a', sim.agentes); return m;
  };
  const listaDe = kind => kind === 'c' ? sim.traffic : kind === 'p' ? sim.peds : kind === 'l' ? sim.loose : kind === 'b' ? sim.boats : sim.agentes;
  function borra(kind, o) {
    const L = listaDe(kind), i = L.indexOf(o); if (i >= 0) L.splice(i, 1);
    if (o.fis) { sim.fis?.quitaCoche(o.fis); o.fis = null; }
    if (kind === 'p' || kind === 'a') sim.liberaPeaton(o); else if (o.mesh) scene.remove(o.mesh);
  }

  const coche = c => {
    const s = [marca(c), d1(c.x), d1(c.z), h2(c.h), d1(c.v), c.e.i, c.dir, d1(c.s), c.type, c.color, c.look, (c.averiado > 0 ? 1 : 0) | (c.vacio ? 2 : 0) | (c.taxi ? 4 : 0), c.k];
    if (c.fis || c.averiado > 0) s.push(d1(c.mesh.position.y), h2(c.mesh.rotation.x), h2(c.mesh.rotation.z));
    return s;
  };
  const persona = c => {
    const fl = (c.down || c.muneco ? 1 : 0) | (c.beach ? 2 : 0) | (c.sit ? 4 : 0) | (c.susto > 0 ? 8 : 0) | (c.muerto ? 16 : 0) | (c.llama > 0 || c.hojea > 0 ? 32 : 0) | (c.fuma ? 64 : 0) | (c.ped ? 128 : 0);
    const s = [marca(c), d1(c.x), d1(c.z), h2(c.h), d1(c.av || 0), c.look, fl, c.k, d1(c.gesto || 0)];
    if (fl & 1) { const g = c.golpe; s.push(d1(g?.x || 0), d1(g?.z || 0)); }
    return s;
  };
  const suelto = v => { const q = v.mesh.position, r = v.mesh.rotation; return [marca(v), d1(q.x), d1(q.y), d1(q.z), h2(r.y), h2(r.x), h2(r.z), v.kind, v.type, v.color, v.k]; };
  const barco = b => [marca(b), d1(b.x), d1(b.z), h2(b.h), d1(b.v), b.type, b.k];
  const agente = a => [marca(a), d1(a.x), d1(a.z), h2(a.h), d1(a.v || 0), a.look, (a.down || a.muneco ? 1 : 0) | (a.muerto ? 16 : 0), a.k, d1(a.gesto || 0)];

  function compone() {
    const d = {}, primero = !activos().some(([id, o]) => antes(id, o)), mio = o => !o.de;
    turno++;
    d.c = sim.traffic.filter(c => mio(c) && c.e && c.mesh && !c.dead).map(coche);
    if (turno % 2) d.p = sim.peds.filter(c => mio(c) && !c.privado && !c.sinRed && !(c.gone > 5 && !c.muerto)).map(persona);
    else {
      for (const v of sim.loose) if (mio(v) && v.ox === undefined) { v.ox = v.x; v.oz = v.z; } else if (mio(v) && !v.k && Math.hypot(v.mesh.position.x - v.ox, v.mesh.position.z - v.oz) > .8) v.k = 1; // lo han movido de un golpe
      d.l = sim.loose.filter(v => mio(v) && v !== p.veh && v.mesh && (v.k > 0 || v.kind === 'car' && !v.privado)).map(suelto);
      d.b = sim.boats.filter(mio).map(barco);
    }
    d.a = sim.agentes.filter(mio).map(agente);
    const coches = pers.coches;
    d.f = []; coches.forEach((c, i) => { if (c.de || !(primero || ACTIVO(c.modo))) return; const k = c.control; d.f.push([i, d1(c.x), d1(c.z), h2(c.h), d1(c.v), c.modo, c.bajados || 0, ...(k?.montado ? [d1(k.x), d1(k.z)] : [])]); });
    d.k = []; for (const k of pers.controles) for (const m of k.conos) d.k.push([d1(m.position.x), d1(m.position.z)]);
    d.s = servicios.activos.filter(s => s.mesh || s.fase !== 'vuelve').map(s => [marca(s), s.clase, d1(s.px), d1(s.pz), h2(s.h), d1(s.v), s.fase]);
    d.m = servicios.sanitarios.map(q => [marca(q), d1(q.x), d1(q.z), h2(q.h), d1(q.av || 0), q.look, q.rodilla ? 1 : 0]);
    d.h = []; for (const c of sim.peds) if (mio(c) && c.dicho && !c.dicho.ido && ahora() - c.dicho.h < 1500) { c.dicho.ido = true; d.h.push([marca(c), String(c.dicho.t).slice(0, 120)]); }
    if (turno % 18 === 1) d.z = [...destroz.rotos.keys()].slice(-350);
    if (turno % 18 === 1 || tomados.size !== mandados) { mandados = tomados.size; d.t = [...tomados].slice(-350); } // un coche que alguien se lleva desaparece ya
    return d;
  }
  function envia(dt) {
    if ((reloj -= dt) > 0) return; reloj = PERIODO;
    if (!yaJuega() || !net.peers.size || net.mode === 'sala') return;
    if (dentro()) return; // dentro de un local la calle esta parada: que la lleven otros
    entrada ||= Math.round(ahoraMs());
    const d = compone(), u = [p.veh?.rid, p.subida?.v?.rid, ...(sim.consumidos?.keys() || [])].filter(Boolean);
    // se parte en mensajes pequeños (el rele tiene un tope); una lista larga va en varios trozos
    const trozos = [{}]; let largo = 0;
    for (const [k, L] of Object.entries(d)) { trozos.at(-1)[k] ||= []; for (const e of L) { const n = JSON.stringify(e).length + 1; if (largo + n > TROZO) { trozos.push({ [k]: [] }); largo = 0; } trozos.at(-1)[k].push(e); largo += n; } }
    seq++;
    trozos.forEach((t, i) => net.send({ pv: VERSION, w: 1, en: entrada, q: seq, i, n: trozos.length, u: u.length ? u : undefined, d: t }));
  }

  // ---- lo de los demas
  net.onMundo((id, s) => {
    if (!s.d || typeof s.d !== 'object' || !Number.isFinite(s.en)) return;
    let o = otros.get(id); const nuevo = !o || ahora() - o.t > 12000;
    if (!o) otros.set(id, o = { en: s.en, t: 0, q: -1, partes: [] });
    o.en = s.en; o.t = ahora();
    if (s.q !== o.q) { o.q = s.q; o.partes = []; }
    o.partes[s.i | 0] = s;
    if (o.partes.filter(Boolean).length < (s.n | 0)) return;
    const d = {}; for (const t of o.partes) for (const [k, L] of Object.entries(t.d)) (d[k] ||= []).push(...lista(L));
    o.partes = []; cola.push({ id, d, u: lista(s.u), nuevo });
  });

  function aplica({ id, d, u, nuevo }) {
    const o = otros.get(id); if (!o) return;
    const t = ahora();
    if (nuevo && antes(id, o)) { // acabo de encontrarme con alguien que ya estaba: lo que yo habia puesto en su zona sobra
      const q = posDe(id); if (q) { for (const c of [...sim.traffic]) if (!c.de && c !== p.veh && dist(c, q) < ZONA.c && dist(c, p) > 6) borra('c', c); for (const c of [...sim.peds]) if (!c.de && !c.privado && !c.fijo && dist(c, q) < ZONA.p && dist(c, p) > 3) borra('p', c); for (const b of [...sim.boats]) if (!b.de && dist(b, q) < ZONA.b) borra('b', b); }
    }
    const mios = propios();
    for (const rid of u) { // lo conduce el: aqui desaparece
      usados.set(rid, { id, t: t + 1500 });
      const e = espejos.get(rid); if (e) { borra(e.kind, e.obj); espejos.delete(rid); }
      const m = mios.get(rid); if (m) borra(m.kind, m.o);
    }
    for (const kind of ['c', 'p', 'l', 'b', 'a']) {
      if (!d[kind]) continue;
      const visto = new Set();
      for (const s of d[kind]) {
        if (!Array.isArray(s) || typeof s[0] !== 'string') continue;
        const rid = s[0]; const U = usados.get(rid); if (u.includes(rid) || U && U.t > t && U.id !== id || rid === p.veh?.rid || rid === p.subida?.v?.rid) continue;
        const m = lee(kind, s); if (!m) continue;
        const mio = mios.get(rid);
        if (mio) { // los dos decimos que es nuestro: manda quien la cogio el ultimo
          if (m.k === 0 && mio.o.k === 0 && kind === 'l') continue; // lo que estaba ahi desde el principio y nadie ha tocado: cada uno el suyo
          if (!(m.k > mio.o.k || m.k === mio.o.k && antes(id, o))) continue;
          borra(mio.kind, mio.o); mios.delete(rid);
        }
        let e = espejos.get(rid);
        if (e && e.kind !== kind) { if (e.peer !== id && m.k <= e.obj.k) continue; borra(e.kind, e.obj); espejos.delete(rid); e = null; }
        if (e) { if (e.peer !== id) { if (m.k <= e.obj.k) continue; e.peer = id; e.desde = t; } }
        else {
          if (kind !== 'a' && kind !== 'l' && dist(m, p) > VISTA[kind]) continue; // esta lejos: ya se vera
          const obj = crea(kind, m); if (!obj) continue;
          Object.assign(obj, { rid, k: m.k, de: id }); espejos.set(rid, e = { kind, peer: id, obj, m, desde: t, cae: !!obj.down, averia: obj.averiado > 0 });
        }
        e.m = m; e.m.t = t; e.obj.k = m.k; visto.add(rid);
      }
      for (const [rid, e] of espejos) if (e.peer === id && e.kind === kind && !visto.has(rid)) suelta(rid, e, posDe(id));
    }
    if (d.h) for (const s of d.h) { const e = espejos.get(s?.[0]); if (e && e.kind === 'p' && typeof s[1] === 'string' && dist(e.obj, p) < 28) diAqui?.(e.obj, s[1].slice(0, 120)); }
    if (d.f) patrullas(id, o, d.f);
    if (d.k) conos(id, d.k);
    if (d.s) vehiculos(id, d.s);
    if (d.m) sanitarios(id, d.m);
    if (d.z) for (const k of d.z) if (typeof k === 'string' && k.length < 20) destroz.aplica(k);
    if (d.t) { for (const k of d.t) if (typeof k === 'string' && k.length < 20) tomados.add(k); aplicaTomados(); }
  }

  function lee(kind, s) {
    if (kind === 'c') { const e = M.E[s[5]]; if (!e || !s.slice(1, 5).every(Number.isFinite)) return null; return { x: s[1] / 10, z: s[2] / 10, h: s[3] / 100, v: s[4] / 10, e, dir: s[6] < 0 ? -1 : 1, s: s[7] / 10, type: String(s[8]).slice(0, 10), color: /^#[0-9a-f]{6}$/i.test(s[9]) ? s[9] : '#1b5fa8', look: s[10] | 0, fl: s[11] | 0, k: s[12] | 0, y: s.length > 13 ? s[13] / 10 : null, pt: s.length > 13 ? s[14] / 100 : 0, rl: s.length > 13 ? s[15] / 100 : 0 }; }
    if (!s.slice(1, 5).every(Number.isFinite)) return null;
    if (kind === 'p') return { x: s[1] / 10, z: s[2] / 10, h: s[3] / 100, v: s[4] / 10, look: s[5] | 0, fl: s[6] | 0, k: s[7] | 0, gesto: (s[8] | 0) / 10, gx: (s[9] | 0) / 10, gz: (s[10] | 0) / 10 };
    if (kind === 'a') return { x: s[1] / 10, z: s[2] / 10, h: s[3] / 100, v: s[4] / 10, look: s[5] | 0, fl: s[6] | 0, k: s[7] | 0, gesto: (s[8] | 0) / 10 };
    if (kind === 'b') return { x: s[1] / 10, z: s[2] / 10, h: s[3] / 100, v: s[4] / 10, type: String(s[5]).slice(0, 12), k: s[6] | 0 };
    return { v: 0, x: s[1] / 10, y: s[2] / 10, z: s[3] / 10, h: s[4] / 100, pt: s[5] / 100, rl: s[6] / 100, kind: ['car', 'boat', 'plane'].includes(s[7]) ? s[7] : 'car', type: String(s[8]).slice(0, 12), color: String(s[9] || '').slice(0, 7), k: s[10] | 0 };
  }

  function crea(kind, m) {
    try {
      if (kind === 'c') { const c = { e: m.e, dir: m.dir, s: m.s, x: m.x, z: m.z, h: m.h, v: m.v, type: m.type, color: m.color, look: m.look, taxi: !!(m.fl & 4), side: 1, ruta: null }; c.mesh = sim.mallaTrafico(c); c.mesh.position.set(m.x, m.y ?? M.H(m.x, m.z), m.z); c.mesh.rotation.y = m.h; sim.traffic.push(c); return c; }
      if (kind === 'p') { const c = { x: m.x, z: m.z, h: m.h, v: 1.3, look: m.look, phase: 0, gone: 0, beach: !!(m.fl & 2), sit: !!(m.fl & 4) }; sim.peds.push(c); return c; }
      if (kind === 'a') { const a = { agente: true, x: m.x, z: m.z, h: m.h, look: m.look, phase: 0, v: 0, gone: 0, coche: null, visto: false, ver: 0 }; sim.agentes.push(a); return a; }
      if (kind === 'b') { const b = { x: m.x, z: m.z, h: m.h, v: m.v, type: m.type, turn: 0, mesh: sim.mallaBarco(m.type) }; sim.boats.push(b); return b; }
      const v = sim.vehicle(m.kind, m.type, m.color, m.x, m.z, m.h); v.mesh.position.y = m.y; v.mesh.rotation.set(m.pt, m.h, m.rl); v.y = m.y; return v;
    } catch { return null; } // un tipo que este juego no conoce
  }

  // dejo de copiar: pasa a ser mio y sigo desde donde estaba
  function adopta(rid, e) {
    const o = e.obj; espejos.delete(rid); o.de = undefined; o.k = (o.k || 0) + 1;
    if (e.kind === 'c') { o.sig = undefined; o.con = undefined; o.carrilDe = undefined; o.ruta = null; o.pideRuta = false; o.cruce = undefined; o.stuck = 0; o.averiado = e.m.fl & 1 ? 4 : o.averiado; }
    else if (e.kind === 'p') {
      const r = !o.beach && !o.sit && M.nearRoad(o.x, o.z, 14, q => q.cls >= 3 && q.cls !== 10);
      if (r) { const dir = Math.cos(o.h - Math.atan2(r.dx, r.dz)) >= 0 ? 1 : -1; Object.assign(o, { ped: true, e: r.e, dir, side: (o.x - r.x) * -r.dz + (o.z - r.z) * r.dx >= 0 ? 1 : -1, s: dir > 0 ? r.s : r.e.len - r.s, v: 1.3 }); (sim.porRutar ||= []).push(o); }
      else o.fijo = true;
    }
    else if (e.kind === 'l' && o.kind === 'car') o.golpeable = !!sim.fis;
  }
  // el dueño ya no la manda: si la tengo cerca y el no, la sigo yo; si no, fuera
  function suelta(rid, e, q) {
    const d = dist(e.obj, p), r = ZONA[e.kind] || VISTA.l;
    if (e.kind !== 'a' && d < r && (!q || dist(e.obj, q) > r * .75)) return adopta(rid, e);
    borra(e.kind, e.obj); espejos.delete(rid);
  }

  function copia(rid, e, dt, t) {
    const o = e.obj, m = e.m;
    if (!listaDe(e.kind).includes(o)) { espejos.delete(rid); return; } // alguien de aqui se la ha llevado
    const q = posDe(e.peer), mio = dist(o, p), suyo = dist(o, q);
    if (e.kind !== 'a' && e.kind !== 'l' && mio > VISTA[e.kind] * 1.2) { borra(e.kind, o); espejos.delete(rid); return; } // ya no se ve: fuera, que no se acumulen
    // me la quedo si la tengo encima (y el no tanto), o si aqui le ha pasado algo que alli no
    if (e.kind !== 'a' && !dentro()) {
      const rodando = p.mode === 'car' || p.mode === 'boat', cerca = e.kind === 'c' ? rodando ? Math.max(14, Math.min(34, Math.abs(p.v) * .8)) : 5 : e.kind === 'p' ? rodando ? Math.max(9, Math.abs(p.v) * .8) : 4 : 7;
      if (mio < cerca && mio < suyo - (rodando ? 8 : 2) && t - e.desde > 1500) return adopta(rid, e);
    }
    if (e.kind === 'p' && (o.down || o.muneco) && !e.cae || e.kind === 'c' && o.averiado > 0 && !e.averia) return adopta(rid, e);
    if (e.kind === 'a' && (o.down || o.muneco) && !e.cae) { e.cae = true; }
    const edad = Math.min(.5, (t - m.t) / 1000), vx = Math.sin(m.h) * m.v, vz = Math.cos(m.h) * m.v, x = m.x + vx * edad, z = m.z + vz * edad;
    const lejos = Math.hypot(x - o.x, z - o.z) > 12, k = lejos ? 1 : Math.min(1, dt * 10);
    if (!o.down && !o.muneco) { o.x += (x - o.x) * k; o.z += (z - o.z) * k; o.h += angDiff(m.h, o.h) * k; }
    if (e.kind === 'c') {
      o.e = m.e; o.dir = m.dir; o.s = Math.min(m.e.len, m.s + m.v * edad); o.v = m.v; o.vacio = !!(m.fl & 2); o.averiado = m.fl & 1 ? 5 : 0; e.averia = o.averiado > 0; o.rodado = (o.rodado || 0) + m.v * dt;
      const fx = Math.sin(o.h), fz = Math.cos(o.h), y = m.y ?? Math.max(M.H(o.x, o.z), M.puente?.eje(o.e, o.dir > 0 ? o.s : o.e.len - o.s) ?? -1e9) + .06;
      o.mesh.position.set(o.x, y, o.z); o.mesh.rotation.order = 'YXZ'; o.mesh.rotation.set(m.y !== null ? m.pt : Math.atan((M.H(o.x - fx * 1.5, o.z - fz * 1.5) - M.H(o.x + fx * 1.5, o.z + fz * 1.5)) / 3), o.h, m.rl);
    } else if (e.kind === 'p' || e.kind === 'a') {
      o.av = m.v; if (e.kind === 'a') o.v = m.v; o.gesto = m.gesto; o.gone = 0; o.phase += m.v * dt * 4;
      if (e.kind === 'p') { o.susto = m.fl & 8 ? 1 : 0; o.llama = m.fl & 32 ? 1 : 0; o.fuma = !!(m.fl & 64); o.sit = !!(m.fl & 4); o.beach = !!(m.fl & 2); }
      o.muerto = !!(m.fl & 16);
      const cae = !!(m.fl & 1);
      if (cae && !o.down && !o.muneco) { o.down = true; o.golpe = { x: m.gx || 0, z: m.gz || 0, fuerte: true }; e.cae = true; }
      else if (!cae && e.cae) { sim.liberaPeaton(o); o.down = false; o.golpe = null; o.andante = null; e.cae = false; o.x = x; o.z = z; o.h = m.h; }
    } else if (e.kind === 'b') {
      o.v = m.v; o.mesh.position.set(o.x, sim.mar ? sim.mar.altura(o.x, o.z) : 0, o.z); o.mesh.rotation.set(0, o.h, 0);
    } else {
      o.y += (m.y - o.y) * k; const r = o.mesh.position; r.set(o.x, o.y, o.z); o.mesh.rotation.set(m.pt, o.h, m.rl);
    }
  }

  // ---- patrullas: la flota es la misma en todos los equipos
  function patrullas(id, o, L) {
    const coches = pers.coches, t = ahora(), buscado = estrellas() > 0;
    for (const s of L) {
      const c = coches[s?.[0]]; if (!c || !s.slice(1, 5).every(Number.isFinite)) continue;
      const modo = String(s[5]).slice(0, 10), m = { x: s[1] / 10, z: s[2] / 10, h: s[3] / 100, v: s[4] / 10, modo, bajados: s[6] | 0, ctl: s.length > 7 ? [s[7] / 10, s[8] / 10] : null, t, id };
      if (c.de && c.modo !== c.espejo.modo) c.de = undefined; // aqui le han dado una orden: ya es mia
      const mia = !c.de && ACTIVO(c.modo), suya = ACTIVO(modo);
      if (c.de && c.de !== id && ACTIVO(c.espejo.modo) && !(suya && antes(id, o) && !antes(c.de))) continue;
      if (mia && !(suya && antes(id, o))) continue;
      if (!suya) {
        if (c.de !== id && !antes(id, o)) continue;
        if (buscado && dist(m, p) < 450) { c.de = undefined; continue; } // me buscan: las libres de alrededor vienen a por mi
      }
      if (c.control && c.de === undefined && c.modo === 'control') pers.quitaControl(c.control);
      if (!c.de) { c.x = dist(c, m) > 12 ? m.x : c.x; c.z = dist(c, m) > 12 ? m.z : c.z; }
      c.de = id; c.espejo = m; c.modo = modo; c.bajados = m.bajados; c.ruta = null; c.cruzado = false;
    }
  }
  function copiaPatrullas(dt, t) {
    for (const c of pers.coches) {
      if (!c.de) continue; const m = c.espejo;
      if (c.modo !== m.modo || t - m.t > 1800) { c.de = undefined; c.ruta = null; c.bajados = sim.agentes.filter(a => !a.de && a.coche === c).length; continue; }
      const edad = Math.min(.5, (t - m.t) / 1000), x = m.x + Math.sin(m.h) * m.v * edad, z = m.z + Math.cos(m.h) * m.v * edad, k = Math.hypot(x - c.x, z - c.z) > 12 ? 1 : Math.min(1, dt * 10);
      c.x += (x - c.x) * k; c.z += (z - c.z) * k; c.h += angDiff(m.h, c.h) * k; c.v = m.v;
    }
  }
  const CONO = new THREE.ConeGeometry(.2, .6, 10), NARANJA = new THREE.MeshLambertMaterial({ color: '#ff6a13' }), conosDe = new Map();
  function conos(id, L) {
    let C = conosDe.get(id); if (!C) conosDe.set(id, C = []);
    while (C.length > L.length) scene.remove(C.pop());
    L.slice(0, 40).forEach((s, i) => { if (!Array.isArray(s) || !s.every(Number.isFinite)) return; let m = C[i]; if (!m) { m = C[i] = new THREE.Mesh(CONO, NARANJA); scene.add(m); } m.position.set(s[0] / 10, W.groundY(s[0] / 10, s[1] / 10) + .3, s[1] / 10); });
  }

  // ---- ambulancias, bomberos y grua de otros
  const luz = new THREE.MeshBasicMaterial({ color: '#ffb000', toneMapped: false }), azul = new THREE.MeshBasicMaterial({ color: '#1f6bff', toneMapped: false }), off = new THREE.MeshBasicMaterial({ color: '#222733' });
  const ASPECTO = { bomberos: ['#c3111c', 1.25], ambulancia: ['#f4f6f8', 1.06], grua: ['#e8b100', 1.1] };
  function vehiculos(id, L) {
    const visto = new Set();
    for (const s of L) {
      if (!Array.isArray(s) || !ASPECTO[s[1]] || !s.slice(2, 6).every(Number.isFinite)) continue; visto.add(s[0]);
      let f = fantasmas.get(s[0]); if (!f) fantasmas.set(s[0], f = { id, clase: s[1], px: s[2] / 10, pz: s[3] / 10, h: s[4] / 100, mesh: null });
      f.id = id; f.m = { x: s[2] / 10, z: s[3] / 10, h: s[4] / 100, v: s[5] / 10, fase: s[6], t: ahora() };
    }
    for (const [k, f] of fantasmas) if (f.id === id && !visto.has(k)) { if (f.mesh) scene.remove(f.mesh); fantasmas.delete(k); }
  }
  function sanitarios(id, L) {
    const visto = new Set();
    for (const s of L) {
      if (!Array.isArray(s) || !s.slice(1, 5).every(Number.isFinite)) continue; visto.add(s[0]);
      let q = medicos.get(s[0]); if (!q) medicos.set(s[0], q = { id, x: s[1] / 10, z: s[2] / 10, h: s[3] / 100, look: s[5] | 0, f: (s[5] | 0) % 6, andante: null, posado: null });
      q.id = id; q.m = { x: s[1] / 10, z: s[2] / 10, h: s[3] / 100, v: s[4] / 10, rodilla: !!s[6] };
    }
    for (const [k, q] of medicos) if (q.id === id && !visto.has(k)) medicos.delete(k);
  }
  function copiaServicios(dt, t) {
    for (const f of fantasmas.values()) {
      const m = f.m, edad = Math.min(.5, (t - m.t) / 1000), x = m.x + Math.sin(m.h) * m.v * edad, z = m.z + Math.cos(m.h) * m.v * edad, k = Math.hypot(x - f.px, z - f.pz) > 12 ? 1 : Math.min(1, dt * 8);
      f.px += (x - f.px) * k; f.pz += (z - f.pz) * k; f.h += angDiff(m.h, f.h) * k;
      const d = Math.hypot(f.px - p.x, f.pz - p.z);
      if (!f.mesh && d < 420) { const [color, s] = ASPECTO[f.clase]; f.mesh = sim.mesh(geoVeh('van', color, 1), null, 1); f.mesh.scale.setScalar(s); f.barra = new THREE.Mesh(new THREE.BoxGeometry(1.1, .14, .28), off); f.barra.position.set(0, 2.15, .9); f.mesh.add(f.barra); }
      else if (f.mesh && d > 480) { scene.remove(f.mesh); f.mesh = null; }
      if (f.mesh) { f.mesh.position.set(f.px, W.groundY(f.px, f.pz, f.h) + .05, f.pz); f.mesh.rotation.set(0, f.h, 0); f.barra.material = m.fase !== 'vuelve' && Math.floor(t / 200) % 2 ? (f.clase === 'grua' ? luz : azul) : off; }
      if (d < 7 && p.mode === 'foot' && d > .01 && d < 2.2) { p.x += (p.x - f.px) / d * (2.2 - d); p.z += (p.z - f.pz) / d * (2.2 - d); }
    }
    for (const q of medicos.values()) { const m = q.m, k = Math.min(1, dt * 8); q.x += (m.x - q.x) * k; q.z += (m.z - q.z) * k; q.h += angDiff(m.h, q.h) * k; }
  }

  function paso(dt) {
    if (!yaJuega()) { cola.length = 0; return; }
    entrada ||= Math.round(ahoraMs());
    const t = ahora();
    for (const x of cola.splice(0)) aplica(x);
    for (const [id, o] of otros) if (!net.peers.has(id) || t - o.t > CALLADO) { // se ha ido o se ha quedado parado: sus cosas cercanas las sigo yo
      for (const [rid, e] of espejos) if (e.peer === id) suelta(rid, e, null);
      vehiculos(id, []); sanitarios(id, []); conos(id, []);
      if (!net.peers.has(id)) otros.delete(id);
    }
    for (const [rid, e] of espejos) copia(rid, e, dt, t);
    copiaPatrullas(dt, t); copiaServicios(dt, t);
    // los controles de otros tambien hay que respetarlos
    const K = []; for (const c of pers.coches) if (c.de && c.modo === 'control' && c.espejo.ctl) K.push({ id: pers.coches.indexOf(c), x: c.espejo.ctl[0], z: c.espejo.ctl[1] });
    pers.controlesAjenos(K, ajenosControl, dt);
    if ((paso.n = (paso.n || 0) + 1) % 90 === 0) { aplicaTomados(); for (const [k, h] of usados) if (h.t < t) usados.delete(k); }
  }

  return {
    paso, envia,
    espejos, otros, fantasmas, medicos,
    toma(o) { const e = o?.de && espejos.get(o.rid); if (e) adopta(o.rid, e); }, // hablar con alguien lo trae a este equipo
    dibuja(C) {
      for (const q of medicos.values()) {
        if (Math.hypot(q.x - p.x, q.z - p.z) > 90) continue;
        if (q.m.rodilla) { q.posado ||= creaPosado(); q.posado.posa(arrodillado((sim.reloj || 0), q.f), { x: q.x, y: W.groundY(q.x, q.z), z: q.z, h: q.h }); C.muneco(q.posado, q.look, 0, SANITARIO); }
        else { q.andante ||= creaAndante(q.look || 1); q.andante.actualiza(sim.dtAndar || .016, { x: q.x, z: q.z, h: q.h, v: q.m.v }, (x, z) => W.groundY(x, z)); C.muneco(q.andante, q.look, 0, SANITARIO); }
      }
    },
    // para quien pregunta por sirenas: las ambulancias ajenas tambien hacen apartarse
    sirenas: () => [...fantasmas.values()].filter(f => f.m.fase === 'va').map(f => ({ x: f.px, z: f.pz, h: f.h, modo: 'aviso' })),
  };
}
