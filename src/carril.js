// Como siguen los vehiculos y los peatones las calles: eleccion de tramo en cada cruce, rutas y carril.
// Separado de sim.js para probarlo sin navegador; Sim lo usa como metodos propios (this.M, this.W, this.vida).
import { azar } from './core/semilla.js';
import { DRIVE } from './map.js';
import { rutaCoche, ciclable } from './world/rutas.js';
import { creaAceras } from './world/aceras.js';
import { ladoDe, pisable } from './pisar.js';
import { angDiff } from './angulo.js';
import { dirige } from './world/direccion.js';

const rnd = () => azar.flujo('sim')(), TAU = Math.PI * 2;

export const CARRIL = {
  next(c) {
    const node = c.dir > 0 ? c.e.b : c.e.a, ped = c.ped;
    if (ped && c.pasos?.length) {
      const p = c.pasos[0];
      if ((p.dir > 0 ? p.e.a : p.e.b) === node) { c.pasos.shift(); c.e = p.e; c.dir = p.dir; c.side = p.side; c.s = 0; return true; }
      c.pasos = null; // se ha salido de su camino (susto, grupo): elegira otro
    }
    // si el coche lleva ruta, en cada cruce prefiere el tramo que la sigue (ver rutaAleatoria)
    const ruta = c.ruta || null, ir = ruta ? ruta.indexOf(node) : -1, sig = ir >= 0 && ir + 1 < ruta.length ? ruta[ir + 1] : -1;
    const inx = this.M.at(c.e, c.dir > 0 ? c.e.len : 0);
    const hx = inx.dx * c.dir, hz = inx.dz * c.dir;
    const opts = [];
    for (const e of this.M.nodes.get(node) || []) {
      if (ped ? (e.cls < 3 || e.cls === 10) : c.type === 'bici' ? !ciclable(e) : e.cls >= DRIVE) continue;
      const dir = e.a === node ? 1 : -1;
      if (!ped && e.one && dir < 0) continue;
      if (e === c.e) continue;
      const q = this.M.at(e, dir > 0 ? Math.min(4, e.len) : Math.max(0, e.len - 4));
      const dot = q.dx * dir * hx + q.dz * dir * hz;
      const lejos = this.vida && (c.meta || c.destino) ? this.vida.rumbo(c, this.M.at(e, dir > 0 ? Math.min(30, e.len) : Math.max(0, e.len - 30))) : 1;
      opts.push({ e, dir, w: Math.max(.05, dot + 1.1) ** 2 * (e.cls === 8 ? .15 : 1) * (c.type === 'bici' && e.cls === 10 ? 5.5 : 1) * lejos * (sig >= 0 && (dir > 0 ? e.b : e.a) === sig ? 25 : 1) });
    }
    // solo se da la vuelta donde la calle se acaba
    if (!opts.length) { if (!ped && (c.e.one || (this.M.nodes.get(node) || []).some(e => e !== c.e && (c.type === 'bici' ? ciclable(e) : e.cls < DRIVE)))) return false; c.s = 0; c.dir = -c.dir; return true; }
    if (!ped) {
      // quien lleva ruta la sigue siempre; sin ella, en la rotonda no se queda dando vueltas y en la calle va de frente
      let mejor = null, m = -1e9;
      for (const o of opts) { const v = (sig >= 0 && (o.dir > 0 ? o.e.b : o.e.a) === sig ? 1e6 : 0) + o.w; if (v > m) { m = v; mejor = o; } }
      if (sig >= 0 || c.e.anillo === undefined && rnd() < .6) { c.e = mejor.e; c.dir = mejor.dir; c.s = 0; return true; }
      if (c.e.anillo !== undefined) { const fuera = opts.filter(o => o.e.anillo === undefined); if (fuera.length && rnd() < .5) { c.e = fuera[0].e; c.dir = fuera[0].dir; c.s = 0; return true; } }
    }
    let tot = 0; for (const o of opts) tot += o.w; let r = rnd() * tot;
    for (const o of opts) if ((r -= o.w) <= 0) { if (ped) c.side = ladoDe(this.M, o.e, o.dir > 0 ? Math.min(6, o.e.len / 2) : Math.max(o.e.len - 6, o.e.len / 2), c.x, c.z, (c.side || 1) * c.dir * o.dir); c.e = o.e; c.dir = o.dir; c.s = 0; if (ped && !c.pideRuta) { c.pideRuta = true; (this.porRutar ||= []).push(c); } return true; }
    c.e = opts[0].e; c.dir = opts[0].dir; c.s = 0; return true;
  },
  // destino lejano de la red de calles: el coche toma la ruta mas corta hasta el (ver next)
  rutaAleatoria(c) {
    const origen = c.dir > 0 ? c.e.b : c.e.a;
    const k = c.intentos = ((c.intentos || 0) + 1) % 4; {
      // de preferencia hacia delante: nadie sale de casa para volverse en la primera esquina
      const a = c.h === undefined || k > 2 ? rnd() * TAU : Math.PI / 2 - c.h + (rnd() - .5) * 3, d = 450 + rnd() * 650;
      const fin = c.npc && k === 1 && c.destino; // quien tiene a donde ir, va
      const q = this.M.nearRoad(fin ? fin.x : c.x + Math.cos(a) * d, fin ? fin.z : c.z + Math.sin(a) * d, 90, e => e.cls < 8);
      if (!q) return null;
      const destino = q.e.one || rnd() < .5 ? q.e.b : q.e.a;
      if (destino === origen) return null;
      const r = rutaCoche(this.M, origen, destino, { maxNodos: 4000, desde: c.e, bici: c.type === 'bici' });
      if (r && r.nodos.length > 2) return r.nodos;
    }
    return null;
  },
  // una ruta nueva para quien la ha pedido; si no la hay desde aqui, se vuelve a pedir en el siguiente cruce
  ponRuta(c) {
    if (c.cruce !== undefined) { (this.porRutar ||= []).push(c); return; } // ya esta entrando en el cruce: despues
    const r = this.rutaAleatoria(c); if (!r && c.intentos) { (this.porRutar ||= []).push(c); return; } // otro destino, en otro fotograma
    c.pideRuta = !r; c.sinRuta = !r;
    if (r) { c.ruta = r; if (c.cruce === undefined) c.sig = undefined; }
  },
  // el peaton tiene un destino a unas calles y va por las aceras (src/world/aceras.js); al llegar elige otro
  sigueRutaPie(c) {
    c.pideRuta = false; c.enRuta = false;
    const m = c.meta; if (c.pasos?.length || !c.e || !m && rnd() < .15) return;
    // con un objetivo se va hacia el por las aceras; sin el, a cualquier sitio de por alli
    const a = rnd() * TAU, d = 150 + rnd() * 300, q = this.M.nearRoad(m ? m.x : c.x + Math.cos(a) * d, m ? m.z : c.z + Math.sin(a) * d, 80, pisable);
    if (!q) return;
    this.aceras ||= creaAceras(this.M);
    c.pasos = this.aceras.ruta(c.dir > 0 ? c.e.b : c.e.a, c.e, c.side || 1, rnd() < .5 ? q.e.a : q.e.b, { maxNodos: 2500 });
  },
  // el siguiente tramo que tomara un coche, sin moverlo aun
  sigue(c) {
    const o = { e: c.e, dir: c.dir, s: c.s, ped: false, x: c.x, z: c.z, destino: c.destino, ruta: c.ruta, type: c.type };
    if (!this.next(o) || (o.e === c.e && o.dir !== c.dir && this.M.nodes.get(c.dir > 0 ? c.e.b : c.e.a)?.length > 1)) return null;
    return { e: o.e, dir: o.dir };
  },
  // ¿hay alguien a menos de r de este punto?
  target(c) {
    const q = this.M.at(c.e, c.dir > 0 ? c.s : c.e.len - c.s);
    const lane = c.ped ? (c.e.cls >= 11 ? c.side * Math.min(c.e.hw * .6, 2) : c.side * (c.e.hw + .9 + (c.side > 0 ? this.W.parkW(c.e) : 0))) : c.e.cls === 10 ? (c.e.one ? 0 : Math.min(.7, c.e.hw * .5)) : c.type === 'patin' || c.type === 'bici' ? Math.max(.6, c.e.hw - .6) * (c.e.one ? c.side : 1) : (c.e.one ? (c.e.hw > 3.6 ? (c.carril ?? c.side) * 1.6 : 0) : Math.min(2.4, c.e.hw / 2));
    const s = c.ped ? 1 : c.dir;
    return { x: q.x + q.mx * s * lane, z: q.z + q.mz * s * lane, h: Math.atan2(q.dx * c.dir, q.dz * c.dir) };
  },
  // el punto del carril m metros por delante, siguiendo por el tramo que va a tomar
  delante(c, m) {
    let e = c.e, dir = c.dir, s = c.s + m;
    if (s > e.len && c.sig) { s = Math.min(s - e.len, c.sig.e.len); e = c.sig.e; dir = c.sig.dir; }
    const sobra = Math.max(0, s - e.len), g = this.target({ e, dir, s: Math.min(s, e.len), side: c.side, carril: c.carril, type: c.type, ped: c.ped });
    if (sobra) { g.x += Math.sin(g.h) * sobra; g.z += Math.cos(g.h) * sobra; }
    return g;
  },
  // como un coche: apunta a un punto de su carril por delante y traza el arco; no se desliza ni gira parado.
  // "g" es donde deberia estar ahora (el carril, ya apartado si esquiva o cede)
  gobierna(c, g, dt) {
    const ex = g.x - c.x, ez = g.z - c.z;
    if (Math.hypot(ex, ez) > 12) { c.x = g.x; c.z = g.z; c.h = g.h; return; }
    const m = this.delante(c, 3.2 + c.v * .45), q = this.target(c); m.x += g.x - q.x; m.z += g.z - q.z;
    const atraso = ex * Math.sin(c.h) + ez * Math.cos(c.h);
    dirige(c, m, c.v < .05 && atraso < .5 ? 0 : Math.max(0, c.v + Math.max(-2, Math.min(2, atraso * 1.2))), dt);
    if (c.v > .5 && Math.hypot(ex, ez) > 3.5) { c.x += ex * Math.min(1, dt); c.z += ez * Math.min(1, dt); } // se ha salido: vuelve
  },
  // cuanta gente y cuantos coches toca segun la hora y la cercania a las discotecas (1 = lo normal a mediodia),
};
