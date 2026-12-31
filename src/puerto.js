// Darsenas de Cambrils y Salou: borde real del muelle (trazado sobre la foto aerea), muro vertical y explanada
const D = [
  { o: [-6840, 1210], n: 38, p: [108, 500, 225, 445, 430, 365, 640, 290, 800, 232, 925, 207, 1012, 196, 1150, 166, 1365, 138, 1545, 102, 1765, 54, 1870, 36, 1925, 74, 2085, 128, 2100, 230, 2130, 380, 2165, 560, 2215, 800, 2092, 828, 2110, 965, 2070, 1010, 1985, 1029, 1995, 1112, 1802, 1152, 1740, 775, 1700, 763, 1655, 785, 1645, 830, 1690, 1040, 1728, 1240, 1735, 1330, 1245, 1330, 1225, 1240, 1175, 1185, 1105, 1178, 1095, 1230, 600, 1155, 440, 1138, 385, 1075, 230, 915, 130, 830, 40, 738], libre: [29, 30, 31, 32] },
  { o: [-810, 210], p: [147, 95, 230, 83, 330, 80, 440, 108, 468, 330, 505, 500, 528, 590, 525, 610, 485, 640, 400, 665, 250, 668, 130, 660, 0, 632, -60, 610, -60, 360, 0, 350, 50, 345, 100, 318, 107, 285, 68, 275], libre: [12, 13, 14] },
].map(({ o, p, libre }) => { const q = []; for (let i = 0; i < p.length; i += 2) q.push([o[0] + p[i] / 4, o[1] + p[i + 1] / 4]); const xs = q.map(v => v[0]), zs = q.map(v => v[1]); let a = 0; q.forEach((v, i) => { const w = q[(i + 1) % q.length]; a += v[0] * w[1] - w[0] * v[1]; }); return { q, libre: new Set(libre), giro: Math.sign(a), x0: Math.min(...xs) - 34, x1: Math.max(...xs) + 34, z0: Math.min(...zs) - 34, z1: Math.max(...zs) + 34 }; });
const Y = 1.3, A = 12, B = 32; // cota del muelle; llano hasta A metros y desde ahi enlaza con el terreno
export function borde(x, z) { // distancia al borde: negativa dentro del agua; Infinity si no hay puerto cerca
  for (const b of D) {
    if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
    let d = 1e9, dentro = false; const q = b.q;
    for (let i = 0, n = q.length; i < n; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % n]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) dentro = !dentro; if (b.libre.has(i)) continue; const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
    return dentro ? -d : d;
  }
  return Infinity;
}
export function ajusta(M) {
  const h0 = M.H, { X0, Z0, G, gw, R, rw } = M, hg = M.hg = M.hg.slice();
  for (const b of D) {
    for (let j = (b.z0 - Z0) / G | 0; j <= (b.z1 - Z0) / G + 1; j++) for (let i = (b.x0 - X0) / G | 0; i <= (b.x1 - X0) / G + 1; i++) if (borde(X0 + i * G, Z0 + j * G) < G * 1.05) hg[j * gw + i] = -3;
    for (let j = (b.z0 - Z0) / R | 0; j <= (b.z1 - Z0) / R; j++) for (let i = (b.x0 - X0) / R | 0; i <= (b.x1 - X0) / R; i++) { const k = j * rw + i, d = borde(X0 + (i + .5) * R, Z0 + (j + .5) * R), c = M.clsr[k]; if (d < 0) M.clsr[k] = 9; else if (d < 14 && (c < 2 || c === 8 || c === 9 || c === 15)) M.clsr[k] = 7; }
  }
  M.H = (x, z) => { const d = borde(x, z); if (d > B) return h0(x, z); if (d < 0) return -3; return d < A ? Y : Y + (h0(x, z) - Y) * (d - A) / (B - A); };
}
// quad(a,b,c,d,color) recibe el muro; suelo(a,b,c,d) la explanada
export function muelles(M, quad, suelo) {
  for (const { q, libre, giro } of D) {
    const n = q.length, u = i => { const a = q[i], b = q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l * giro, -(b[0] - a[0]) / l * giro]; };
    const esq = i => { const a = u((i + n - 1) % n), b = u(i), s = libre.has((i + n - 1) % n) ? b : libre.has(i) ? a : null; if (s) return s; const x = a[0] + b[0], z = a[1] + b[1], k = Math.min(1.6, 2 / Math.max(.3, x * x + z * z)); return [x * k, z * k]; };
    for (let i = 0; i < n; i++) {
      if (libre.has(i)) continue; const a = q[i], b = q[(i + 1) % n], na = esq(i), nb = esq((i + 1) % n), l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / 6)), nn = u(i);
      const P = (t, d) => { const x = a[0] + (b[0] - a[0]) * t + (na[0] + (nb[0] - na[0]) * t) * d, z = a[1] + (b[1] - a[1]) * t + (na[1] + (nb[1] - na[1]) * t) * d; return [x, d < .1 ? Y : M.H(x, z), z]; };
      for (let k = 0; k < m; k++) {
        const ag = [-nn[0], 0, -nn[1]], ar = [0, 1, 0], s = k / m, t = (k + 1) / m, p = P(s, 0), r = P(t, 0), y = (v, h) => [v[0], h, v[2]], f = (v, o, h) => [v[0] - nn[0] * o, h, v[2] - nn[1] * o];
        quad(y(p, -3), y(r, -3), y(r, .22), y(p, .22), '#5f6257', ag); quad(y(p, .22), y(r, .22), y(r, 1), y(p, 1), '#b7ae9d', ag);
        quad(f(p, .14, 1), f(r, .14, 1), f(r, .14, Y + .04), f(p, .14, Y + .04), '#d2cab9', ag); quad(f(p, .14, Y + .04), f(r, .14, Y + .04), f(r, -.5, Y + .04), f(p, -.5, Y + .04), '#d8d1c2', ar); quad(y(p, 1), y(r, 1), f(r, .14, 1), f(p, .14, 1), '#8d8678', [0, -1, 0]);
        if (k % 2) { const x = p[0] + nn[0] * .3, z = p[2] + nn[1] * .3, h = Y + .42, e = .15; for (const [c, g] of [[[-e, -e], [e, -e]], [[e, -e], [e, e]], [[e, e], [-e, e]], [[-e, e], [-e, -e]]]) quad([x + c[0], Y, z + c[1]], [x + g[0], Y, z + g[1]], [x + g[0] * 1.25, h, z + g[1] * 1.25], [x + c[0] * 1.25, h, z + c[1] * 1.25], '#23282b', [c[0] + g[0], 0, c[1] + g[1]]); quad([x - .19, h, z - .19], [x + .19, h, z - .19], [x + .19, h, z + .19], [x - .19, h, z + .19], '#31383c', ar); } // noray
        const C = [0, 5, A, 18, 25, B]; for (let c = 0; c < 5; c++) suelo(P(s, C[c]), P(t, C[c]), P(t, C[c + 1]), P(s, C[c + 1]));
      }
    }
  }
}
