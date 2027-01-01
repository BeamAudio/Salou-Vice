// La red viaria para la IA: limite de cada calle, cruces con su regla (semaforo, rotonda o prioridad) y pasos de peatones,
// todo sacado del mapa. Se calcula una vez al arrancar.
import { DRIVE } from './map.js';

const VERDE = 22, AMBAR = 3, ROJO = 2, FASE = VERDE + AMBAR + ROJO;
const azar = n => { const s = Math.sin(n * 91.73) * 43758.5453; return s - Math.floor(s); };
const dif = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

export function creaRed(M) {
  // rumbo al salir del nodo y al llegar a el
  const rumbo = (e, dir, fin) => { const q = M.at(e, fin ? (dir > 0 ? Math.max(0, e.len - 3) : Math.min(3, e.len)) : (dir > 0 ? Math.min(3, e.len) : Math.max(0, e.len - 3))); return Math.atan2(q.dx * dir, q.dz * dir); };
  const rodados = n => (M.nodes.get(n) || []).filter(e => e.cls < DRIVE);

  // ---- rotondas: anillos cortos de sentido unico que dan una vuelta completa
  const rotonda = new Map(); // tramo -> numero de rotonda
  let nrot = M.nRotondas || 0; for (const e of M.E) if (e.anillo !== undefined) rotonda.set(e, e.anillo); // ya reconocidas al cargar el mapa
  for (const e0 of M.E) {
    if (!e0.one || e0.cls >= DRIVE || rotonda.has(e0) || e0.len > 90) continue;
    const anillo = [e0]; let e = e0, giro = 0, largo = e0.len, signo = 0;
    for (let k = 0; k < 24 && largo < 420; k++) {
      const h = rumbo(e, 1, true);
      let mejor = null, md = 1.4;
      for (const o of rodados(e.b)) if (o !== e && o.one && o.a === e.b) { const d = dif(rumbo(o, 1, false), h); if (Math.abs(d) < 1.4 && (!mejor || (signo ? d * signo > dif(rumbo(mejor, 1, false), h) * signo : Math.abs(d) < md))) { mejor = o; md = Math.abs(d); } }
      if (!mejor) break;
      const d = dif(rumbo(mejor, 1, false), h) + dif(rumbo(mejor, 1, true), rumbo(mejor, 1, false));
      giro += d; if (!signo && Math.abs(giro) > .5) signo = Math.sign(giro);
      if (mejor === e0) break;
      anillo.push(mejor); largo += mejor.len; e = mejor;
    }
    if (e.b !== e0.a || Math.abs(giro) < 4.6 || largo < 25) continue;
    const P = anillo.map(a => M.at(a, a.len / 2)), cx = P.reduce((s, q) => s + q.x, 0) / P.length, cz = P.reduce((s, q) => s + q.z, 0) / P.length;
    const R = anillo.flatMap(a => [0, .5].map(f => { const q = M.at(a, a.len * f); return Math.hypot(q.x - cx, q.z - cz); }));
    if (Math.min(...R) < Math.max(...R) * .45 || Math.max(...R) > 70) continue;
    for (const a of anillo) rotonda.set(a, nrot); nrot++;
  }

  // ---- cruces con semaforo: cada punto del mapa se une al cruce mas cercano; los nodos juntos comparten ciclo
  const cruces = [], semaforo = new Map(); // nodo -> cruce
  const esq = []; for (const [n, L] of M.nodes) { const R = L.filter(e => e.cls < DRIVE); if (R.length < 2) continue; const e = R[0], q = M.at(e, e.a === n ? 0 : e.len); esq.push({ n, x: q.x, z: q.z, R }); }
  for (const p of M.points) {
    if (p.t !== 4) continue;
    let c = cruces.find(c => Math.hypot(c.x - p.x, c.z - p.z) < 30);
    if (!c) cruces.push(c = { x: p.x, z: p.z, nodos: [], desfase: azar(p.x + p.z) * 2 * FASE, fase: new Map() });
  }
  for (const c of cruces) {
    let cerca = esq.filter(q => q.R.length >= 3 && Math.hypot(q.x - c.x, q.z - c.z) < 28);
    if (!cerca.length) { const q = esq.filter(q => Math.hypot(q.x - c.x, q.z - c.z) < 25).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; if (q) cerca = [q]; }
    const nodos = new Set(cerca.map(q => q.n));
    for (const q of cerca) {
      semaforo.set(q.n, c); c.nodos.push(q.n);
      for (const e of q.R) {
        if (rotonda.has(e) || (nodos.has(e.a) && nodos.has(e.b) && e.len < 30)) continue; // rotonda o tramo interior: no se para dentro
        const h = rumbo(e, e.b === q.n ? 1 : -1, true); if (c.eje === undefined) c.eje = h;
        const a = Math.abs(dif(h, c.eje)); c.fase.set(e.i + ':' + q.n, a < Math.PI / 4 || a > 3 * Math.PI / 4 ? 0 : 1);
      }
    }
  }
  // color que ve quien llega por el tramo e al nodo n en el segundo t: 0 verde, 1 ambar, 2 rojo; null si no hay semaforo
  function color(e, n, t) {
    const c = semaforo.get(n); if (!c) return null;
    const f = c.fase.get(e.i + ':' + n); if (f === undefined) return null;
    const u = (t + c.desfase + (f ? FASE : 0)) % (2 * FASE);
    return u < VERDE ? 0 : u < VERDE + AMBAR ? 1 : 2;
  }

  // ---- limite de velocidad (m/s): en poblado, 30 con un carril por sentido y 50 con dos (RD 970/2020)
  const limites = new Float32Array(M.E.length);
  function limite(e) {
    if (limites[e.i]) return limites[e.i];
    let v;
    if (e.cls === 0) v = 120; else if (e.cls === 1) v = 90;
    else if (e.cls === 7 || e.cls === 8) v = 20;
    else { const q = M.at(e, e.len / 2); v = !M.urban(q.x, q.z) ? (e.cls <= 3 ? 80 : 60) : (e.one ? e.hw > 3.6 : e.hw >= 4.7) ? 50 : 30; if (rotonda.has(e)) v = 30; }
    return (limites[e.i] = v / 3.6);
  }

  // ---- pasos de peatones: a que metro de cada tramo estan
  const pasos = new Map();
  for (const p of M.points) {
    if (p.t !== 3) continue; const r = M.nearRoad(p.x, p.z, 6, e => e.cls < DRIVE); if (!r) continue;
    let L = pasos.get(r.e.i); if (!L) pasos.set(r.e.i, L = []); L.push({ s: r.s, x: p.x, z: p.z });
  }

  return { rotonda, nrot, semaforo, cruces, color, limite, pasos, rodados, rumbo };
}
