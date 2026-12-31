// Como siguen los vehiculos y los peatones las calles: eleccion de tramo en cada cruce, rutas y carril.
// Separado de sim.js para probarlo sin navegador; Sim lo usa como metodos propios (this.M, this.W, this.vida).
import { azar } from './core/semilla.js';
import { DRIVE } from './map.js';
import { rutaCoche } from './world/rutas.js';
import { creaAceras } from './world/aceras.js';
import { angDiff } from './angulo.js';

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
      if (ped ? (e.cls < 3 || e.cls === 10) : e.cls >= DRIVE) continue;
      const dir = e.a === node ? 1 : -1;
      if (!ped && e.one && dir < 0) continue;
      if (e === c.e) continue;
      const q = this.M.at(e, dir > 0 ? Math.min(4, e.len) : Math.max(0, e.len - 4));
      const dot = q.dx * dir * hx + q.dz * dir * hz;
      const lejos = this.vida && (c.meta || c.destino) ? this.vida.rumbo(c, this.M.at(e, dir > 0 ? Math.min(30, e.len) : Math.max(0, e.len - 30))) : 1;
      opts.push({ e, dir, w: Math.max(.05, dot + 1.1) ** 2 * (e.cls === 8 ? .15 : 1) * lejos * (sig >= 0 && (dir > 0 ? e.b : e.a) === sig ? 25 : 1) });
    }
    if (!opts.length) { if (c.e.one && !ped) return false; c.s = 0; c.dir = -c.dir; return true; }
    let tot = 0; for (const o of opts) tot += o.w; let r = rnd() * tot;
    for (const o of opts) if ((r -= o.w) <= 0) { c.e = o.e; c.dir = o.dir; c.s = 0; if (ped) this.sigueRutaPie(c); return true; }
    c.e = opts[0].e; c.dir = opts[0].dir; c.s = 0; return true;
  },
  // destino lejano de la red de calles: el coche toma la ruta mas corta hasta el (ver next)
  rutaAleatoria(c) {
    const a = rnd() * TAU, d = 400 + rnd() * 400;
    const q = this.M.nearRoad(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, 80, e => e.cls < DRIVE);
    if (!q) return null;
    const destino = rnd() < .5 ? q.e.a : q.e.b, origen = c.dir > 0 ? c.e.b : c.e.a;
    const r = rutaCoche(this.M, origen, destino, { maxNodos: 3000 });
    return r ? r.nodos : null;
  },
  // el peaton tiene un destino a unas calles y va por las aceras (src/world/aceras.js); al llegar elige otro
  sigueRutaPie(c) {
    if (c.pasos?.length || !c.e || rnd() < .15) return;
    const a = rnd() * TAU, d = 150 + rnd() * 300, q = this.M.nearRoad(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, 80, e => e.cls >= 3 && e.cls !== 10);
    if (!q) return;
    this.aceras ||= creaAceras(this.M);
    c.pasos = this.aceras.ruta(c.dir > 0 ? c.e.b : c.e.a, c.e, c.side || 1, rnd() < .5 ? q.e.a : q.e.b, { maxNodos: 2500 });
  },
  // el siguiente tramo que tomara un coche, sin moverlo aun
  sigue(c) {
    const o = { e: c.e, dir: c.dir, s: c.s, ped: false, x: c.x, z: c.z, destino: c.destino, ruta: c.ruta };
    if (!this.next(o) || (o.e === c.e && o.dir !== c.dir && this.M.nodes.get(c.dir > 0 ? c.e.b : c.e.a)?.length > 1)) return null;
    return { e: o.e, dir: o.dir };
  },
  // ¿hay alguien a menos de r de este punto?
  target(c) {
    const q = this.M.at(c.e, c.dir > 0 ? c.s : c.e.len - c.s);
    const lane = c.ped ? (c.e.cls >= 11 ? c.side * Math.min(c.e.hw * .6, 2) : c.side * (c.e.hw + .9 + (c.side > 0 ? this.W.parkW(c.e) : 0))) : c.type === 'patin' ? Math.max(.6, c.e.hw - .6) * (c.e.one ? c.side : 1) : (c.e.one ? (c.e.hw > 3.6 ? c.side * 1.6 : 0) : Math.min(2.4, c.e.hw / 2));
    const s = c.ped ? 1 : c.dir;
    return { x: q.x + q.mx * s * lane, z: q.z + q.mz * s * lane, h: Math.atan2(q.dx * c.dir, q.dz * c.dir) };
  },
  // cuanta gente y cuantos coches toca segun la hora y la cercania a las discotecas (1 = lo normal a mediodia),
};
