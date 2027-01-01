// Donde para un autobus y por donde va: la parada se arrima al bordillo de su lado, lejos de los cruces, y el recorrido
// va por el carril y se mete en ella (en la banda de aparcamiento si la hay, como un apartadero). No depende de la pantalla.
import { Camino, remuestrea, suaviza } from './camino.js';

export const ANCHO = 2.55, HOLGURA = .28, MEDIO = 6; // metros: ancho del bus, hueco hasta el bordillo, media longitud
const RECTO = 7, ENTRADA = 20, CRUCE = 16;
const suave = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const rodada = e => e.cls < 8;

// separacion del centro del bus al eje de la calle cuando esta parado junto al bordillo (banda: ancho del aparcamiento)
export const junto = (e, banda) => e.hw + banda - ANCHO / 2 - HOLGURA;

// fija cada parada a su calle: q.e tramo, q.s metro del centro del bus, q.dir sentido, q.banda; y mueve el poste a la acera
export function situaParadas(M, paradas, parkW) {
  const porTramo = new Map();
  for (const q of paradas) {
    const r = M.nearRoad(q.x, q.z, 25, e => rodada(e) && e.len > 12) || M.nearRoad(q.x, q.z, 25, rodada); if (!r) continue;
    const e = r.e, derecha = (q.x - r.x) * -r.dz + (q.z - r.z) * r.dx >= 0;
    q.e = e; q.dir = e.one || derecha ? 1 : -1;
    // el bus entero cabe en el tramo sin pisar el cruce: se corre la parada lo justo, o al centro si el tramo es corto
    const libre = Math.min(CRUCE, e.len / 2); q.s = Math.max(libre, Math.min(e.len - libre, r.s));
    q.banda = q.dir > 0 ? parkW(e) : 0;
    const c = M.at(e, q.s), o = junto(e, q.banda) * q.dir, p = M.at(e, Math.max(0, Math.min(e.len, q.s + q.dir * 4.2))), b = (e.hw + q.banda + .75) * q.dir;
    q.bx = c.x + c.mx * o; q.bz = c.z + c.mz * o; // centro del bus parado
    q.x = p.x + p.mx * b; q.z = p.z + p.mz * b; q.h = Math.atan2(r.dx * q.dir, r.dz * q.dir);
    let l = porTramo.get(e.i); if (!l) porTramo.set(e.i, l = []); l.push(q);
  }
  return porTramo;
}

// recorrido de una linea: P son puntos [x, z, ...] del trazado oficial; ids, sus paradas en orden. Devuelve { cam, S }
// Va por trozos (cada yield es un buen punto para ceder el turno): una linea larga cuesta decenas de milisegundos
export function* trazaPorTrozos(M, P, ids, paradas) {
  const eje = (x, z, dx, dz, r) => { const q = M.nearRoad(x, z, r, e => rodada(e) && e.len > 4); if (!q) return null; const a = q.dx * dx + q.dz * dz; return Math.abs(a) > .7 ? { ...q, sg: Math.sign(a) } : null; };
  const rumbo = (L, i, k) => { const a = Math.max(0, i - 2 * k), b = Math.min(L.length - 2, i + 2 * k), dx = L[b] - L[a], dz = L[b + 1] - L[a + 1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  // a cada punto, su carril: a la derecha del eje en las calles de doble sentido
  const lateral = e => e.one ? (e.hw > 3.6 ? 1.6 : 0) : Math.max(.2, Math.min(2.1, e.hw * .5, e.hw - ANCHO / 2 - .15));
  const A = remuestrea(P, 9), B = [];
  for (let i = 0; i < A.length; i += 2) { const [dx, dz] = rumbo(A, i, 1), q = eje(A[i], A[i + 1], dx, dz, 12), o = q && lateral(q.e); B.push(q ? q.x - q.dz * q.sg * o : A[i], q ? q.z + q.dx * q.sg * o : A[i + 1]); if (i % 40 === 0) yield; }
  // al redondear las esquinas el trazado se sale: se devuelve a la calzada y se alisa un poco mas
  const C = remuestrea(suaviza(B, 3), 3);
  for (let v = 0; v < 2; v++) {
    for (let i = 0; i < C.length; i += 2) {
      const [dx, dz] = rumbo(C, i, 2), q = eje(C[i], C[i + 1], dx, dz, 14); if (!q) continue;
      const rx = -q.dz * q.sg, rz = q.dx * q.sg, off = (C[i] - q.x) * rx + (C[i + 1] - q.z) * rz, tope = Math.max(.1, q.e.hw - ANCHO / 2 - .1), bien = Math.max(q.e.one ? -tope : 0, Math.min(tope, off));
      C[i] += rx * (bien - off); C[i + 1] += rz * (bien - off); if (i % 40 === 0) yield;
    }
    suaviza(C, 2);
  }
  // las paradas: se busca su metro y el recorrido se arrima ahi, con una entrada y una salida suaves
  const previo = new Camino(C.slice()), S0 = []; let s = 0;
  for (const id of ids) { const q = paradas[id]; s = previo.busca(q.bx ?? q.x, q.bz ?? q.z, s); S0.push(s); yield; }
  for (const u of S0) {
    yield; const c = previo.en(u), q = eje(c.x, c.z, c.dx, c.dz, 14); if (!q) continue;
    const banda = q.sg > 0 && q.e.park ? q.e.park : 0, meta = junto(q.e, banda);
    for (let i = 0; i < C.length; i += 2) {
      const d = Math.abs(previo.cum[i / 2] - u); if (d > RECTO + ENTRADA) continue;
      const t = previo.en(previo.cum[i / 2]), r = eje(previo.p[i], previo.p[i + 1], t.dx, t.dz, 14); if (!r || r.e !== q.e) continue;
      const rx = -r.dz * r.sg, rz = r.dx * r.sg, off = (previo.p[i] - r.x) * rx + (previo.p[i + 1] - r.z) * rz, k = suave(1 - (d - RECTO) / ENTRADA);
      C[i] += rx * (meta - off) * k; C[i + 1] += rz * (meta - off) * k;
    }
  }
  const cam = new Camino(C), S = []; s = 0;
  for (const u of S0) { const c = previo.en(u); s = cam.busca(c.x, c.z, s); S.push(s); yield; }
  return { cam, S };
}

export const aFondo = g => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
export const trazaLinea = (...a) => aFondo(trazaPorTrozos(...a));

// donde tiene que mirar antes de seguir: { s, e, n } = metro de la raya, tramo por el que llega y cruce
export function* crucesDe(M, cam, raya) {
  const R = []; let antes = null, n_ = 0;
  for (let s = 0; s < cam.L; s += 4) {
    if (++n_ % 20 === 0) yield;
    const c = cam.en(s), q = M.nearRoad(c.x, c.z, 9, e => rodada(e)); if (!q || Math.abs(q.dx * c.dx + q.dz * c.dz) < .7) continue;
    if (antes && antes.e !== q.e) {
      const n = [antes.e.a, antes.e.b].find(k => k === q.e.a || k === q.e.b);
      if (n !== undefined) { const e = antes.e, p = M.at(e, e.a === n ? 0 : e.len), u = cam.busca(p.x, p.z, Math.max(0, s - 40)); R.push({ s: u - raya(e, n) - MEDIO, e, n, hacia: q.e, x: p.x, z: p.z }); }
    }
    antes = q;
  }
  return R;
}
