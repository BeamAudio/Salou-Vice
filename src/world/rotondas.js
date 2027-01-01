// Las rotondas del mapa: muchas calzadas circulares llegan sin marca de sentido unico, y alguna al reves. Aqui se
// reconocen por su forma y se orientan como se circula en España: en sentido contrario a las agujas del reloj.
const TAU = Math.PI * 2, LARGO = 330, REDONDEZ = .86;
const dif = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// da la vuelta a un tramo: la geometria, las normales y los nodos
function invierte(e) {
  const n = e.np, p = new Float32Array(2 * n), cum = new Float32Array(n), mn = new Float32Array(2 * n), dir = new Float32Array(2 * n);
  for (let k = 0; k < n; k++) {
    const j = n - 1 - k;
    p[2 * k] = e.p[2 * j]; p[2 * k + 1] = e.p[2 * j + 1]; cum[k] = e.len - e.cum[j]; mn[2 * k] = -e.mn[2 * j]; mn[2 * k + 1] = -e.mn[2 * j + 1];
    const s = Math.max(0, n - 2 - k); dir[2 * k] = -e.dir[2 * s]; dir[2 * k + 1] = -e.dir[2 * s + 1];
  }
  Object.assign(e, { p, cum, mn, dir, a: e.b, b: e.a });
}

export function orientaRotondas(M, DRIVE) {
  const rodados = new Map(); for (const [n, l] of M.nodes) rodados.set(n, l.filter(e => e.cls < DRIVE));
  // rumbo al salir (fin = false) o al llegar (fin = true) recorriendo el tramo en sentido d
  const rumbo = (e, d, fin) => { const k = (d > 0) === fin ? e.np - 2 : 0; return Math.atan2(e.dir[2 * k] * d, e.dir[2 * k + 1] * d); };
  const puesto = new Set(), B = M.bld; let n = 0;
  const edificioDentro = (x, z, r) => { for (let i = 0; i < B.N; i++) { const k = B.off[i], dx = B.xy[2 * k] - x, dz = B.xy[2 * k + 1] - z; if (dx * dx + dz * dz < r * r) return true; } return false; };
  for (const e0 of M.E) {
    if (e0.cls >= DRIVE || e0.len > 110) continue;
    for (const d0 of [1, -1]) for (const sg of [1, -1]) {
      if (puesto.has(e0)) continue;
      let e = e0, d = d0, L = 0, cierra = false; const c = [], meta = d0 > 0 ? e0.a : e0.b;
      for (let k = 0; k < 20; k++) {
        c.push([e, d]); L += e.len; if (L > LARGO || puesto.has(e)) break;
        const nodo = d > 0 ? e.b : e.a; if (nodo === meta) { cierra = c.length > 1; break; }
        const h = rumbo(e, d, true); let m = null, md = 1e9;
        for (const o of rodados.get(nodo)) {
          if (o === e || o.len > 110) continue; const od = o.a === nodo ? 1 : -1, g = dif(rumbo(o, od, false), h) * sg;
          if (g > -1.2 && g < 2 && -g < md) { md = -g; m = [o, od]; }
        }
        if (!m) break; [e, d] = m;
      }
      if (!cierra || L < 22) continue;
      let a = 0, cx = 0, cz = 0, N = 0, x0 = 0, z0 = 0, prim = null;
      const paso = (x, z) => { if (prim) a += x0 * z - x * z0; else prim = [x, z]; x0 = x; z0 = z; cx += x; cz += z; N++; };
      for (const [q, w] of c) for (let j = 0; j < q.np; j++) { const i = w > 0 ? j : q.np - 1 - j; paso(q.p[2 * i] - e0.p[0], q.p[2 * i + 1] - e0.p[1]); }
      a += x0 * prim[1] - prim[0] * z0;
      if (2 * TAU * Math.abs(a / 2) / (L * L) < REDONDEZ) continue;
      const r = L / TAU; if (edificioDentro(cx / N + e0.p[0], cz / N + e0.p[1], r * .7)) continue;
      // en planta (x al este, z al sur) el sentido correcto da area negativa
      for (const [q, w] of c) { if ((a > 0 ? -w : w) < 0) invierte(q); q.one = 1; q.anillo = n; puesto.add(q); }
      n++;
    }
  }
  return n;
}
