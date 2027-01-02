import { avanzaRuta } from './world/rutas.js';
import { azar } from './core/semilla.js';
// Conductores: seguimiento del coche de delante (modelo IDM), semaforos, rotondas, prioridad en los cruces, pasos de
// peatones y tipos de conductor. Sim crea y retira los coches; aqui se conducen.
import { esMoto } from './flota.js';
import { angDiff } from './angulo.js';
import { CLIMA } from './tiempo.js';

const rnd = () => azar.flujo('trafico')();
// v: fraccion del limite; T: segundos de distancia; a: aceleracion; b: frenada comoda
const TIPOS = {
  vecino: { v: 1, T: 1.3, a: 2.2, b: 3 }, turista: { v: .8, T: 1.9, a: 1.6, b: 3.5 }, prisas: { v: 1.18, T: .9, a: 3.2, b: 4.2, ambar: true },
  taxi: { v: 1.05, T: 1.1, a: 2.5, b: 3.2 }, reparto: { v: .9, T: 1.5, a: 1.5, b: 3 }, borracho: { v: 1.1, T: .8, a: 2.6, b: 2, zigzag: 1 },
  temerario: { v: 1.42, T: .75, a: 3.8, b: 2.6, ambar: true, saltaRojo: true },
};
export function conductor(tipoVehiculo, hora, zona = null) {
  const r = rnd();
  const noche = hora >= 22 || hora < 6;
  const n = (hora >= 1 && hora < 6) && r < (zona?.zona ? .10 : .06) ? 'borracho'
    : r > (noche ? .92 : .95) ? 'temerario'
    : tipoVehiculo === 'van' && r < .78 ? 'reparto'
    : zona?.costa > .5 && hora >= 10 && hora < 20 && r < .34 ? 'turista'
    : r < .48 ? 'vecino' : r < .68 ? 'turista' : r < .86 ? 'prisas' : 'taxi';
  return { quien: n, ...TIPOS[n], f: .92 + rnd() * .16 };
}

export function creaTrafico(M, red) {
  const rejilla = new Map(), rPool = [], tPool = [], tramoMap = new Map(), k16 = (x, z) => (Math.floor(x / 16) + 2048) * 4096 + Math.floor(z / 16) + 2048;
  const hayCerca = (x, z, r, fn, fallback) => {
    if (!rejilla.size || r > 64) return fallback ? fallback.some(fn) : false;
    const i0 = Math.floor((x - r) / 16), i1 = Math.floor((x + r) / 16), j0 = Math.floor((z - r) / 16), j1 = Math.floor((z + r) / 16);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of rejilla.get((i + 2048) * 4096 + j + 2048) || []) if (fn(o)) return true;
    return false;
  };
  const turnos = new Map(); // nodo -> coches que estan cruzando
  let serie = 0;
  const capacidad = []; // metros de cada rotonda, para no llenarla del todo
  for (const [e, i] of red.rotonda) capacidad[i] = (capacidad[i] || 0) + e.len;
  // cada rotonda como un circulo de metros: donde empieza cada tramo y donde cae cada nodo
  const anillos = [], enAnillo_ = new Map(); // tramo -> { i, u }
  for (const [e, i] of red.rotonda) (anillos[i] ||= { tramos: [], L: 0, nodo: new Map() }).tramos.push(e);
  for (const A of anillos) {
    if (!A) continue;
    const por = new Map(A.tramos.map(e => [e.a, e])), hechos = new Set();
    for (let e = A.tramos[0]; e && !hechos.has(e); e = por.get(e.b)) { hechos.add(e); enAnillo_.set(e, { A, u: A.L }); A.nodo.set(e.a, A.L); A.L += e.len; }
  }
  // metros que le faltan a "o" (dentro del anillo) para llegar al metro "u"
  const hasta = (o, u) => { const q = enAnillo_.get(o.e); return ((u - q.u - o.s) % q.A.L + q.A.L) % q.A.L; };
  // ¿viene alguien girando hacia este nodo, o lo esta ocupando? El de dentro tiene preferencia
  function anilloLibre(c, sim, n) {
    const q = c.sig && enAnillo_.get(c.sig.e); if (!q) return true;
    const u = q.A.nodo.get(n); if (u === undefined) return true;
    for (const e of q.A.tramos) for (const o of sim.porTramo.get(e.i) || []) {
      if (o === c || !enAnillo_.has(o.e)) continue;
      const d = hasta(o, u);
      if (d > q.A.L - 4 || d < 3 || (o.v > .5 && d < Math.max(7, o.v * 1.8 + 2))) return false;
    }
    return true;
  }
  const fin = c => c.dir > 0 ? c.e.b : c.e.a;
  const largo = c => esMoto(c.type) ? 2 : c.type === 'van' ? 5.4 : 4.4;
  const topeVehiculo = c => c.type === 'bici' ? 5.2 : c.type === 'patin' ? 25 / 3.6 : c.type === 'van' ? 100 / 3.6 : 60;

  // a que distancia se para antes del nodo: media anchura de la calle mas ancha que cruza
  function raya(c, n) { let w = 2; for (const e of red.rodados(n)) if (e !== c.e && e.hw > w) w = e.hw; return Math.min(c.e.len * .5, w + 1.5); }

  // ¿puede entrar en el cruce? devuelve false si tiene que esperar en la raya
  function puedeEntrar(c, n, d, T, sim) {
    const col = red.color(c.e, n, T);
    if (col !== null) {
      if (col === 0) return libreSalida(c, n);
      if (col === 1) return d < c.v * c.v / (2 * c.con.b) + 1 || !!c.con.ambar && d < c.v * 1.5; // ambar: pasa quien ya no puede parar
      if (c.con.saltaRojo && d < Math.max(7, c.v * 2.2)) return true;
      return false;
    }
    const R = red.rodados(n); if (R.length < 3) return true;
    const enAnillo = red.rotonda.has(c.e), entra = !enAnillo && c.sig && red.rotonda.get(c.sig.e);
    if (entra !== undefined && entra !== false) { let dentro = 0; for (const [e, i] of red.rotonda) if (i === entra) dentro += (c.sim.porTramo.get(e.i) || []).length; if (dentro >= Math.max(2, capacidad[entra] / 11)) return false; }
    const tu = turnos.get(n) || [];
    if (!enAnillo && entra !== undefined) return anilloLibre(c, sim, n) && libreSalida(c, n);
    const h = red.rumbo(c.e, c.dir, true);
    if (!enAnillo) for (const e of R) {
      if (e === c.e) continue;
      const anillo = red.rotonda.has(e), prioridad = anillo || (e.cls < c.e.cls - 1);
      // derecha: quien llega por nuestra derecha tiene preferencia entre calles iguales
      const hacia = red.rumbo(e, e.a === n ? 1 : -1, false), derecha = !prioridad && Math.abs(e.cls - c.e.cls) <= 1 && angDiff(hacia, h) < -.5 && angDiff(hacia, h) > -2.6 && (c.espera || 0) < 4;
      if (!prioridad && !derecha) continue;
      for (const o of sim.porTramo.get(e.i) || []) if (o !== c && fin(o) === n && o.e.len - o.s < Math.max(anillo ? 9 : 6, o.v * (anillo ? 1.8 : 2.6)) && (o.v > .8 || o.e.len - o.s < 3)) return false;
    }
    // no coincidir en el cruce con quien viene de otra direccion (los de frente pueden pasar a la vez)
    for (const o of tu) if (o !== c && o.desde !== c.e && !(Math.abs(angDiff(o.h, c.h)) > 2.5) && !enAnillo) return false;
    return libreSalida(c, n);
  }
  // no se entra si la salida esta llena
  function libreSalida(c, n) {
    const s = c.sig; if (!s) return true;
    for (const o of c.sim.porTramo.get(s.e.i) || []) if (o !== c && o.dir === s.dir && o.s < largo(o) + 2 && o.v < 1.5) return false;
    return true;
  }

  function paso(sim, dt, T) {
    const L = sim.traffic, p = sim.p;
    for (const arr of tramoMap.values()) { arr.length = 0; tPool.push(arr); }
    tramoMap.clear(); sim.porTramo = tramoMap;
    for (const arr of rejilla.values()) { arr.length = 0; rPool.push(arr); }
    rejilla.clear();
    for (const c of L) {
      let l = tramoMap.get(c.e.i); if (!l) { l = tPool.length ? tPool.pop() : []; tramoMap.set(c.e.i, l); } l.push(c);
      const k = k16(c.x, c.z); let g = rejilla.get(k); if (!g) { g = rPool.length ? rPool.pop() : []; rejilla.set(k, g); } g.push(c);
    }
    const partes = sim.accidentes?.partes || null;
    for (const [n, tu] of turnos) { const q = tu.filter(o => !o.dead && ((fin(o) === n && o.e.len - o.s < raya(o, n) + .5) || (o.desde && o.cruzado === n && o.s < raya(o, n) + 3))); q.length ? turnos.set(n, q) : turnos.delete(n); }
    for (const c of L) {
      if (c.de) { c.id || (c.id = ++serie); c.sim = sim; c.con || (c.con = TIPOS.vecino); continue; } // lo conduce otro jugador
      c.id || (c.id = ++serie); c.sim = sim; c.con || (c.con = c.taxi ? { quien: 'taxi', ...TIPOS.taxi, f: .95 + rnd() * .12 } : conductor(c.type, sim.hora ?? 13, sim._ultAf));
      // averiado por un golpe: parado con las luces puestas hasta que se le pase o lo recoja la grua
      if (c.averiado > 0 || c.dano > .7) { c.averiado -= dt; c.v = 0; c.stuck = 0; continue; }
      const con = c.con, fx = Math.sin(c.h), fz = Math.cos(c.h), mio = largo(c);
      // al llegar a su destino, otro: la ruta se pide con tiempo y se recalcula el giro si aun no esta en el cruce
      if (!c.pideRuta && !(c.ruta?.length > 1)) { c.pideRuta = true; (sim.porRutar ||= []).push(c); }
      if (c.sig === undefined) c.sig = sim.sigue(c);
      // en calles de dos carriles por sentido: a la derecha para girar a la derecha, a la izquierda para lo contrario
      if (c.sig && c.carrilDe !== c.sig) {
        c.carrilDe = c.sig;
        const ang = angDiff(red.rumbo(c.sig.e, c.sig.dir, false), red.rumbo(c.e, c.dir, true));
        c.carril = red.rotonda.has(c.e) || red.rotonda.has(c.sig.e) || ang < -.5 ? 1 : ang > .5 ? -1 : c.carril ?? c.side;
      }
      // paciencia en atascos: nunca se desactiva la deteccion para atravesar al de delante; lejos de la vista se recicla
      c.parado = c.v < .6 ? (c.parado || 0) + dt : Math.max(0, (c.parado || 0) - dt * 3);
      c.desata = 0;
      if (c.parado > 36 && Math.hypot(c.x - p.x, c.z - p.z) > 45) c.dead = true;
      // el hueco libre por delante y la velocidad de lo que hay alli
      let hueco = 200, vd = 0, motivo = '';
      const obstaculo = (h, v, m = 'x') => { if (h < hueco) { hueco = h; vd = v; motivo = m; } };
      const mira = Math.max(36, 10 + c.v * 3);
      // coches: en la rejilla, dentro de un pasillo por delante
      for (let i = Math.floor((c.x - 24 + fx * 16) / 16); i <= Math.floor((c.x + 24 + fx * 16) / 16); i++) for (let j = Math.floor((c.z - 24 + fz * 16) / 16); j <= Math.floor((c.z + 24 + fz * 16) / 16); j++) {
        for (const o of rejilla.get((i + 2048) * 4096 + j + 2048) || []) {
          if (o === c || (enAnillo_.has(c.e) && enAnillo_.get(o.e)?.A === enAnillo_.get(c.e).A)) continue;
          const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
          const peligro = o.enAccidente || o.averiado > 0 || o.dano > .7 || o.quemado;
          const ancho = (esMoto(c.type) || esMoto(o.type)) ? 1.15 : peligro ? 2.65 : (c.type === 'bus' || o.type === 'bus') ? 2.25 : 2.0;
          if (f <= 0 || f > (peligro ? 46 : mira) || lat > ancho) continue;
          const giro = Math.cos(o.h - c.h); if (giro < -.5 && !peligro && !(c.esquiva > 0)) continue; // el del otro sentido va por su carril salvo accidente o adelantamiento
          // en mi camino: mismo tramo y sentido por delante, el tramo al que voy, o el que ya va por el
          const enCamino = (o.e === c.e && o.dir === c.dir) || (c.sig && o.e === c.sig.e && o.dir === c.sig.dir) || (o.sig && o.sig.e === c.e && o.cruzado === undefined && o.s > o.e.len - 2) || (peligro && lat < 2.2);
          if (!enCamino) {
            // de otra calle: solo si esta encima; quien circula por la rotonda no se para por el que espera fuera, y si
            // los dos se ven de frente pasa uno (el mas antiguo)
            if (f > 8.5 || (red.rotonda.has(c.e) && !red.rotonda.has(o.e)) || (o.v < .3 && o.motivo === 'cruce')) continue;
            const mutuo = (c.x - o.x) * Math.sin(o.h) + (c.z - o.z) * Math.cos(o.h) > 0;
            if (mutuo && c.id < o.id) continue;
          }
          if (peligro) { if (c.esquiva > 0 && c.pasa === o.id && lat > 1.35) continue; c.tapado = true; c.lento = { v: 0, largo: 6.5, quien: o.id }; }
          else if (o.type === 'bici' || o.type === 'patin') { if (c.pasa === o.id && lat > 1.2) continue; if (enCamino && f < 22 && c.type !== 'bici') c.lento = { v: o.v, largo: 2, quien: o.id }; }
          obstaculo(f - (mio + largo(o)) / 2, Math.max(0, o.v * giro), peligro ? 'accidente' : 'coche');
        }
      }
      // dentro de la rotonda la distancia se mide por el arco: en linea recta no se ve al de delante en una curva
      const yo = enAnillo_.get(c.e);
      if (yo) for (const e of yo.A.tramos) for (const o of sim.porTramo.get(e.i) || []) {
        if (o === c || !enAnillo_.has(o.e)) continue; const d = hasta(o, yo.u + c.s);
        const al = yo.A.L - d; // metros que me lleva
        if (al > 0 && al < Math.min(mira, yo.A.L / 2)) obstaculo(al - (mio + largo(o)) / 2, o.v, 'coche');
      }
      const delante = (x, z, ancho, v, l, m = 'x') => { const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz; if (f > 0 && f < mira + 6 && Math.abs(dx * fz - dz * fx) < ancho) obstaculo(f - mio / 2 - l, v, m); };
      if (c.huyeDe > 0) c.huyeDe -= dt;
      if (!(c.huyeDe > 0)) delante(p.x, p.z, p.mode === 'car' ? (c.esquiva > 0 ? 1.5 : 1.95) : 1.85, p.mode === 'car' ? Math.max(0, p.v * Math.cos(p.h - c.h)) : 0, p.mode === 'car' ? 2.25 : .7, p.mode === 'car' ? 'coche' : 'peaton');
      // los demas jugadores tambien estan en la calle: se frena por ellos
      if (!(c.huyeDe > 0)) for (const { q } of sim.ajenos?.values?.() || []) if (!q.dentro && !q.pa && q.m < 2) delante(q.x, q.z, q.m ? 1.9 : 1.8, q.m ? Math.max(0, q.s * Math.cos(q.h - c.h)) : 0, q.m ? 2.2 : .7, q.m ? 'coche' : 'peaton');
      // peatones, policias y sanitarios en medio de la calzada (fuera de pasos de cebra tambien se frena)
      if (!(c.huyeDe > 0) && sim.andando?.size) {
        const anchoP = esMoto(c.type) ? 1.05 : 1.55, alcP = Math.min(mira, 24);
        const ix0 = Math.floor((c.x - alcP) / 8), ix1 = Math.floor((c.x + alcP) / 8), iz0 = Math.floor((c.z - alcP) / 8), iz1 = Math.floor((c.z + alcP) / 8);
        for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
          const buck = sim.andando.get(ix * 16384 + iz); if (!buck) continue;
          for (let bi = 0; bi < buck.length; bi++) {
            const q = buck[bi];
            if (q === p || q.sit || q.beach || q.fijo) continue;
            const dx = q.x - c.x, dz = q.z - c.z, f = dx * fx + dz * fz;
            if (f > .4 && f < alcP && Math.abs(dx * fz - dz * fx) < anchoP) obstaculo(f - mio / 2 - .85, 0, 'peaton');
          }
        }
      }
      // quien lleva rato parado detras de alguien quieto en la calzada toca el claxon con paciencia y solo lo rodea si hay carril libre
      c.esquiva = Math.max(0, (c.esquiva || 0) - dt);
      if (c.pitoCd > 0) c.pitoCd -= dt;
      if (c.stuck > 6 && !c.esquiva && Math.hypot(c.x - p.x, c.z - p.z) < 12 && (p.mode !== 'car' || Math.abs(p.v) < .5) && !hayCerca(c.x, c.z, 34, o => o !== c && Math.cos(o.h - c.h) < -.7 && Math.hypot(o.x - c.x, o.z - c.z) < 34, L)) { c.esquiva = 5; c.stuck = 0; c.pitoCd = 10; sim.claxon?.(c); sim.mente?.pasa?.('claxon', c.x, c.z, false); }
      if (!c.pitoCd && c.stuck > 4.2 && (con.ambar || con.quien === 'taxi') && (c.motivo === 'paso' || c.motivo === 'coche') && c.type !== 'bici' && c.type !== 'patin' && Math.hypot(c.x - p.x, c.z - p.z) < 35) { c.pitoCd = 11; sim.claxon?.(c); sim.mente?.pasa?.('claxon', c.x, c.z, false); }
      if (c.tapado && c.stuck > 5.5 && !c.esquiva && !hayCerca(c.x, c.z, 34, o => o !== c && Math.cos(o.h - c.h) < -.7 && Math.hypot(o.x - c.x, o.z - c.z) < 34, L)) { c.esquiva = 5; c.stuck = 0; }
      c.tapado = false;
      // adelantar: un bus en su parada, una bici o un coche averiado. Hace falta ver libre el carril contrario el tiempo que
      // dura la maniobra, sitio antes del cruce y no estar en una rotonda ni con gente cruzando
      if (c.lento && !(c.esquiva > 0) && c.e.anillo === undefined && !red.pasos.get(c.e.i)?.some(q => sim.peatonEn(q.x, q.z, c.e.hw + .6)) && c.type !== 'patin' && c.type !== 'bici') {
        const va = Math.max(5, Math.min(c.v + 3, 11)), dura = (c.lento.largo + 14) / Math.max(3, va - c.lento.v), corre = va * dura;
        const rad = Math.max(18, corre + 30 * dura + 8);
        const libre = c.e.len - c.s > corre * .8 + 6 && !hayCerca(c.x, c.z, rad, o => {
          if (o === c) return false; const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz, lat = dx * -fz + dz * fx; // lat > 0: a mi derecha
          return Math.cos(o.h - c.h) < -.5 ? f > -4 && f < corre + Math.max(o.v, 8) * dura && Math.abs(lat) < 7 : f < 2 && f > -14 && lat < -1 && lat > -5; // de frente, o adelantandome ya
        }, L);
        c.duda = (c.duda || 0) + dt; // el prudente se lo piensa; el que va con prisa, menos
        if (libre && c.duda > (con.ambar ? .6 : 1.4 * con.T)) { c.esquiva = 6; c.duda = 0; c.stuck = 0; c.pasa = c.lento.quien; }
      } else if (!c.lento) c.duda = 0;
      if (!(c.esquiva > 0)) c.pasa = null;
      c.lento = null;
      for (const o of sim.obstaculos) if (Math.abs(o.x - c.x) < 45 && Math.abs(o.z - c.z) < 45) {
        if (o.bus && o.parado) { const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz, lat = dx * -fz + dz * fx; if (f > 0 && f < 30 && Math.abs(lat) < 2.3 && Math.cos(o.h - c.h) > .8) c.lento = { v: 0, largo: 12, quien: o.id ?? 'bus' }; if (c.esquiva > 0 && f > -8) continue; } const ox = Math.sin(o.h) * o.L, oz = Math.cos(o.h) * o.L; if (o.parado && Math.hypot(o.x - c.x, o.z - c.z) < 14 && c.v < .6) c.tapado = true; // bus en su parada: se le adelanta
        delante(o.x, o.z, 1.9, 0, 1); delante(o.x + ox, o.z + oz, 1.9, 0, 1); delante(o.x - ox, o.z - oz, 1.9, 0, 1); }
      // accidentes activos y agentes/sanitarios dirigiendo el trafico: frenan con antelacion y obedecen las indicaciones
      let precaucion = false;
      if (partes?.length) for (const pt of partes) {
        const ax = pt.x ?? pt.coches?.[0]?.x, az = pt.z ?? pt.coches?.[0]?.z;
        if (ax === undefined) continue;
        const dx = ax - c.x, dz = az - c.z, d2 = dx * dx + dz * dz;
        if (d2 < 46 * 46) {
          const f = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
          if (f > -4 && f < 46 && lat < 9) precaucion = true;
        }
      }
      let dirigidoPaso = false;
      for (const a of [...(sim.agentes || []), ...(sim.sanitarios || [])]) {
        if (!a.dirige || a.down) continue;
        const dx = a.x - c.x, dz = a.z - c.z, f = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
        if (f > 1 && f < 26 && lat < 7.0) {
          if (a.dirige === 'alto') obstaculo(f - mio / 2 - 2.8, 0, a.sanitario ? 'sanitario' : 'policia');
          else { dirigidoPaso = true; precaucion = true; }
        }
      }
      const lluvia = CLIMA.lluvia > .25 ? CLIMA.lluvia : 0;
      // pasos de peatones con alguien cruzando o a punto (mas margen con lluvia o autobus)
      const margenPaso = c.e.hw + (lluvia ? 1.15 : .75);
      for (const q of red.pasos.get(c.e.i) || []) {
        const s = c.dir > 0 ? q.s : c.e.len - q.s, d = s - c.s; if (d < 2 || d > mira) continue;
        if (sim.peatonEn(q.x, q.z, margenPaso)) obstaculo(d - mio / 2 - 1.5, 0, 'paso');
      }
      // el cruce del final del tramo: semaforo, ceda o turno
      const n = fin(c), rest = c.e.len - c.s, stop = raya(c, n), d = rest - stop - mio / 2;
      if (rest < Math.max(30, mira) && c.cruce !== n) {
        const ok = puedeEntrar(c, n, d, T, sim);
        if ((ok || c.huyeDe > 0) && d < 3 + c.v) { // dentro: reserva el turno y ya no se para
          c.cruce = n; let tu = turnos.get(n); if (!tu) turnos.set(n, tu = []); c.desde = c.e; tu.push(c);
          if (red.color(c.e, n, T) === 2) sim.saltos++;
        } else if (!ok && d > -1.5) { obstaculo(d + 1, 0, 'cruce'); if (c.v < .3) { c.espera = (c.espera || 0) + dt; if (c.espera > (red.rotonda.has(c.e) ? 4 : 14) && red.color(c.e, n, T) === null) { c.cruce = n; c.espera = 0; } } }
      }
      // ceder paso a policias/emergencias con sirena cerca por detras, delante o atendiendo accidente
      let cedeSirena = false;
      const sirenas = sim._sirenas || sim.policia?.coches || []; // policia, bomberos y ambulancias
      for (const s of sirenas) {
        if (s.modo !== 'persigue' && s.modo !== 'aviso' && s.modo !== 'corta' && s.modo !== 'atiende') continue;
        const dx = c.x - s.x, dz = c.z - s.z, ds = dx * dx + dz * dz;
        if (ds < 32 * 32) {
          if (s.modo === 'atiende') { precaucion = true; continue; }
          const alante = dx * Math.sin(s.h) + dz * Math.cos(s.h);
          if (alante > -2 && alante < 30 && Math.cos(c.h - s.h) > .35) { cedeSirena = true; break; }
        }
      }
      c.cede = Math.max(0, Math.min(1, (c.cede || 0) + (cedeSirena ? dt * 2.5 : -dt * 1.1)));
      // IDM (adaptado a lluvia, accidentes y agentes dirigiendo)
      let v0 = Math.min(topeVehiculo(c), red.limite(c.e) * con.v * con.f * (lluvia ? .82 : 1));
      if (precaucion) v0 = Math.min(v0, dirigidoPaso ? 5.2 : 6.2);
      if (c.huyeDe > 0) v0 = Math.max(v0 * 1.5, 14); // se escapa de quien le queria quitar el coche
      c.hueco = hueco; if (cedeSirena) v0 = Math.min(v0, 2.2);
      if (rest < 28 && c.sig) { const g = Math.abs(angDiff(red.rumbo(c.sig.e, c.sig.dir, false), red.rumbo(c.e, c.dir, true))); if (g > .55) v0 = Math.min(v0, Math.max(3.2, 9.2 - g * 3.1 + Math.max(0, rest - stop) * .28)); }
      // tambien se frena antes de las curvas de la propia calle
      const curva = sim.delante ? Math.abs(angDiff(sim.delante(c, 6 + c.v * 1.4).h, sim.delante(c, 1).h)) : 0;
      if (curva > .35) v0 = Math.min(v0, Math.max(3.5, 10 - curva * 4.5));
      const tSeg = con.T * (lluvia ? 1.28 : 1), bCom = con.b * (lluvia ? .82 : 1);
      c.motivo = cedeSirena ? 'sirena' : motivo; const dv = c.v - vd, s = Math.max(.3, hueco), ss = 2.4 + Math.max(0, c.v * tSeg + c.v * dv / (2 * Math.sqrt(con.a * bCom)));
      const ac = con.a * (c.huyeDe > 0 ? 2.2 : 1) * (1 - (c.v / Math.max(.1, v0)) ** 4 - (hueco < 200 ? (ss / s) ** 2 : 0));
      c.v = Math.max(0, c.v + Math.max(lluvia ? -9.5 : -12, ac) * dt); if (hueco < .45) c.v = 0;
      // atascado mucho rato y lejos de la vista: se retira
      if (c.v < .2 && !c.esquiva && !cedeSirena) { c.stuck = (c.stuck || 0) + dt; if (c.stuck > 45 && Math.hypot(c.x - p.x, c.z - p.z) > 60) c.dead = true; } else { c.stuck = 0; c.espera = 0; }
      c.s += c.v * dt; c.rodado = (c.rodado || 0) + c.v * dt;
      while (c.s > c.e.len) {
        const resto = c.s - c.e.len, nodo = fin(c), s2 = c.sig;
        if (!s2) { c.dead = true; break; }
        c.e = s2.e; c.dir = s2.dir; c.s = resto; c.cruzado = nodo; c.cruce = undefined; c.ruta = avanzaRuta(c.ruta, nodo); if (c.sinRuta) c.pideRuta = c.sinRuta = false; c.sig = sim.sigue(c);
      }
    }
  }
  return { paso, hayCerca };
}
