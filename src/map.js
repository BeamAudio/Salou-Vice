// Carga del mapa binario e indices espaciales
import { orientaRotondas } from './world/rotondas.js';
import { gunzipSync } from 'fflate';
import { bytes } from './bin.js';
import { HITOS } from './hitos.js';
import { FOTOS, aristasFoto } from './fotofachada.js';
import { ajusta } from './puerto.js';
import { ejes } from './ejes.js';
export const key = (i, j) => (i + 2048) * 8192 + (j + 2048);
export const hash = n => { const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); };
export const DRIVE = 9;           // clases < DRIVE admiten trafico
export const RAIL = 16;

const gz = t => gunzipSync(bytes(t));
export function loadMap(b64, X = {}) {
  const raw = gz(b64);
  const jl = new DataView(raw.buffer).getUint32(0, true);
  const M = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + jl)));
  const body = raw.subarray(4 + jl);
  const sec = n => { const [o, l] = M.sec[n]; return body.slice(o, o + l); };

  function polys(n) {
    const s = sec(n), d = new DataView(s.buffer), N = d.getUint32(0, true);
    let o = 8;
    const u16 = () => { const a = new Uint16Array(s.buffer.slice(o, o + 2 * N)); o += 2 * N; return a; };
    const a = u16(), b = u16(), np = u16();
    const st = new Int32Array(s.buffer.slice(o, o + 8 * N)); o += 8 * N;
    let total = 0; for (let i = 0; i < N; i++) total += np[i];
    const xy = new Float32Array(total * 2), off = new Uint32Array(N + 1);
    const rd = () => { let v = 0, sh = 0, c; do { c = s[o++]; v |= (c & 127) << sh; sh += 7; } while (c & 128); return (v >>> 1) ^ -(v & 1); };
    let k = 0;
    for (let i = 0; i < N; i++) {
      off[i] = k; let x = st[2 * i], z = st[2 * i + 1];
      xy[2 * k] = x / 4; xy[2 * k + 1] = z / 4; k++;
      for (let j = 1; j < np[i]; j++) { x += rd(); z += rd(); xy[2 * k] = x / 4; xy[2 * k + 1] = z / 4; k++; }
    }
    off[N] = k;
    return { N, a, b, off, xy };
  }
  M.bld = polys('bld');
  { // volumen medido con LiDAR: tipo de tejado (0 plano, 1 dos aguas, 2 cuatro aguas, 3 un agua), pendiente, orientacion y finca que manda en el estilo
    const s = M.sec.cub && sec('cub'), n = M.bld.N; M.own = new Uint32Array(n + 400); for (let i = 0; i < n + 400; i++) M.own[i] = i; M.cub = null;
    if (s) { const o = 2 * n + (-2 * n & 3), d = new Int32Array(s.buffer.slice(o, o + 4 * n)); for (let i = 0; i < n; i++) M.own[i] = i - d[i]; M.cub = { n, a: s.subarray(0, n), b: s.subarray(n, 2 * n) }; }
  }
  hitos(M); M.pol = polys('pol'); M.rco = polys('rco');
  const eg = polys('edg'), en = new Uint32Array(sec('edn').buffer);
  M.names = new TextDecoder().decode(sec('nam')).split('\n').map(n => n === 'TAXI' || n === 'BUS SOLO' ? '' : n);
  const pt = sec('pts'), pxy = new Int32Array(sec('pxy').buffer);
  M.points = [];
  for (let i = 0; i < M.npts; i++) M.points.push({ t: pt[i], x: pxy[2 * i] / 4, z: pxy[2 * i + 1] / 4 });
  M.clsr = sec('cls');
  const hb = sec('hgt'), n = M.gw * M.gh, hg = new Float32Array(n);
  for (let j = 0; j < M.gh; j++) {
    let acc = 0;
    for (let i = 0; i < M.gw; i++) { const k = j * M.gw + i; acc += (hb[k] | hb[n + k] << 8) << 16 >> 16; hg[k] = acc / 20; }
  }
  M.hg = hg;
  const { X0, Z0, G, gw, gh, R, rw, rh } = M;
  M.H = (x, z) => {
    let fx = (x - X0) / G, fz = (z - Z0) / G;
    fx = fx < 0 ? 0 : fx > gw - 1.001 ? gw - 1.001 : fx; fz = fz < 0 ? 0 : fz > gh - 1.001 ? gh - 1.001 : fz;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * gw + i;
    return tx + tz <= 1 ? hg[k] + (hg[k + 1] - hg[k]) * tx + (hg[k + gw] - hg[k]) * tz
      : hg[k + gw + 1] + (hg[k + gw] - hg[k + gw + 1]) * (1 - tx) + (hg[k + 1] - hg[k + gw + 1]) * (1 - tz);
  };
  M.C = (x, z) => {
    const j = Math.max(0, Math.min(rw - 1, (x - X0) / R | 0)), i = Math.max(0, Math.min(rh - 1, (z - Z0) / R | 0));
    return M.clsr[i * rw + j];
  };
  ajusta(M);

  // ---- calles
  const E = [], nodes = new Map();
  // calles en curva: cada polilinea pasa a ser una curva (Catmull-Rom) por sus mismos puntos. Donde una calle sigue en
  // otro tramo se mira el punto del vecino para que la union tambien salga suave
  const vecinos = new Map(), ver = (n, i, x, z) => { let l = vecinos.get(n); if (!l) vecinos.set(n, l = []); l.push([i, x, z]); };
  for (let i = 0; i < eg.N; i++) { const o = eg.off[i], f = eg.off[i + 1] - 1; if ((eg.a[i] & 255) === RAIL || f <= o) continue; ver(en[2 * i], i, eg.xy[2 * o + 2], eg.xy[2 * o + 3]); ver(en[2 * i + 1], i, eg.xy[2 * f - 2], eg.xy[2 * f - 1]); }
  // el punto que continua mejor la direccion de entrada (no un ramal que sale de lado)
  const sigue = (n, i, x, z, dx, dz) => { let mejor = null, c = .6; for (const [j, qx, qz] of vecinos.get(n) || []) { if (j === i) continue; const l = Math.hypot(qx - x, qz - z) || 1, d = ((qx - x) * dx + (qz - z) * dz) / l; if (d > c) { c = d; mejor = [qx, qz]; } } return mejor; };
  function suaviza(p, np, i) {
    const P = []; for (let k = 0; k < np; k++) P.push([p[2 * k], p[2 * k + 1]]);
    if (np < 2) return p;
    const u = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / l, (a[1] - b[1]) / l]; };
    const d0 = u(P[0], P[1]), d1 = u(P[np - 1], P[np - 2]);
    const antes = sigue(en[2 * i], i, ...P[0], ...d0) || P[0], luego = sigue(en[2 * i + 1], i, ...P[np - 1], ...d1) || P[np - 1];
    const Q = [antes, ...P, luego], out = [...P[0]];
    for (let k = 1; k < Q.length - 2; k++) {
      const a = Q[k - 1], b = Q[k], c = Q[k + 1], d = Q[k + 2], l = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const giro = (p0, p1, p2) => { const v = u(p1, p0), w = u(p2, p1); return (p0 === p1 || p1 === p2) ? 0 : Math.acos(Math.max(-1, Math.min(1, v[0] * w[0] + v[1] * w[1]))); };
      const g = Math.max(giro(a, b, c), giro(b, c, d));
      const n = g < .05 || g > 1.9 || l < 2.5 ? 1 : Math.min(8, Math.ceil(g / .09), Math.ceil(l / 2.5));
      // tangentes limitadas al largo del tramo, para que un vecino lejano no lo saque de su sitio
      const tan = (p0, p2) => { const dx = (p2[0] - p0[0]) / 2, dz = (p2[1] - p0[1]) / 2, m = Math.hypot(dx, dz) || 1, f = Math.min(1, l / m); return [dx * f, dz * f]; };
      const m1 = tan(a, c), m2 = tan(b, d);
      for (let j = 1; j <= n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t;
        for (const q of [0, 1]) out.push((2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * m1[q] + (-2 * t3 + 3 * t2) * c[q] + (t3 - t2) * m2[q]);
      }
    }
    return Float32Array.from(out);
  }
  for (let i = 0; i < eg.N; i++) {
    const o = eg.off[i], bruto = eg.xy.subarray(o * 2, eg.off[i + 1] * 2);
    const p = (eg.a[i] & 255) === RAIL ? bruto : suaviza(bruto, eg.off[i + 1] - o, i), np = p.length / 2;
    const cls = eg.a[i] & 255, cum = new Float32Array(np), mn = new Float32Array(np * 2), dir = new Float32Array(np * 2);
    for (let k = 1; k < np; k++) {
      const dx = p[2 * k] - p[2 * k - 2], dz = p[2 * k + 1] - p[2 * k - 1], l = Math.hypot(dx, dz) || 1e-3;
      cum[k] = cum[k - 1] + l; dir[2 * k - 2] = dx / l; dir[2 * k - 1] = dz / l;
    }
    dir[2 * np - 2] = dir[2 * np - 4]; dir[2 * np - 1] = dir[2 * np - 3];
    for (let k = 0; k < np; k++) {     // normal "derecha" con inglete
      const q = Math.max(0, k - 1), ax = -dir[2 * q + 1], az = dir[2 * q], bx = -dir[2 * k + 1], bz = dir[2 * k];
      let x = ax + bx, z = az + bz; const l = Math.hypot(x, z);
      if (l < 0.3) { x = bx; z = bz; } else { x /= l; z /= l; const c = Math.max(0.5, x * bx + z * bz); x /= c; z /= c; }
      mn[2 * k] = x; mn[2 * k + 1] = z;
    }
    const e = { i, cls, one: eg.a[i] >> 8 & 1, name: eg.b[i], a: en[2 * i], b: en[2 * i + 1], p, np, cum, dir, mn, len: cum[np - 1], hw: M.wid[cls] / 2 };
    E.push(e);
    if (cls !== RAIL) for (const nd of [e.a, e.b]) { let l = nodes.get(nd); if (!l) nodes.set(nd, l = []); l.push(e); }
  }
  M.E = E; M.nodes = nodes;
  M.nRotondas = orientaRotondas(M, DRIVE);
  M.at = (e, s) => {
    const c = e.cum; let lo = 0, hi = e.np - 1;
    while (hi - lo > 1) { const m = lo + hi >> 1; if (c[m] <= s) lo = m; else hi = m; }
    const t = Math.max(0, Math.min(1, (s - c[lo]) / (c[hi] - c[lo] || 1)));
    return {
      x: e.p[2 * lo] + (e.p[2 * hi] - e.p[2 * lo]) * t, z: e.p[2 * lo + 1] + (e.p[2 * hi + 1] - e.p[2 * lo + 1]) * t,
      mx: e.mn[2 * lo] + (e.mn[2 * hi] - e.mn[2 * lo]) * t, mz: e.mn[2 * lo + 1] + (e.mn[2 * hi + 1] - e.mn[2 * lo + 1]) * t,
      dx: e.dir[2 * lo], dz: e.dir[2 * lo + 1]
    };
  };
  ejes(M);
  const rg = new Map();
  const add = (m, k, v) => { let l = m.get(k); if (!l) m.set(k, l = []); l.push(v); };
  for (const e of E) {
    if (e.cls === RAIL) continue;
    for (let k = 0; k < e.np - 1; k++) {
      const s = { e, k, ax: e.p[2 * k], az: e.p[2 * k + 1], bx: e.p[2 * k + 2], bz: e.p[2 * k + 3] };
      for (let i = Math.floor((Math.min(s.ax, s.bx) - 8) / 32); i <= Math.floor((Math.max(s.ax, s.bx) + 8) / 32); i++)
        for (let j = Math.floor((Math.min(s.az, s.bz) - 8) / 32); j <= Math.floor((Math.max(s.az, s.bz) + 8) / 32); j++) add(rg, key(i, j), s);
    }
  }
  const segD = (x, z, s) => {
    const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1e-6;
    let t = ((x - s.ax) * dx + (z - s.az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(x - s.ax - dx * t, z - s.az - dz * t);
  };
  M.nearRoad = (x, z, max, filter) => {
    let best = null, bd = max;
    // cada tramo esta apuntado en todas las celdas que toca su caja con 8 m de margen: basta mirar las celdas que alcanza
    // el circulo de busqueda (de 1 a 4 para las consultas cortas, no 9), y primero la propia para acortar el radio pronto
    const mira = (i, j) => {
      const l = rg.get(key(i, j)); if (!l) return;
      for (let n = 0; n < l.length; n++) {
        const s = l[n], dx = s.bx - s.ax, dz = s.bz - s.az;
        let t = ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1e-6); t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ux = x - s.ax - dx * t, uz = z - s.az - dz * t;
        if (ux * ux + uz * uz < bd * bd && (!filter || filter(s.e))) { bd = Math.sqrt(ux * ux + uz * uz); best = s; }
      }
    };
    const ci = Math.floor(x / 32), cj = Math.floor(z / 32); mira(ci, cj);
    const i0 = Math.floor((x - bd) / 32), i1 = Math.floor((x + bd) / 32), j0 = Math.floor((z - bd) / 32), j1 = Math.floor((z + bd) / 32);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      if (i === ci && j === cj) continue;
      const fx = Math.max(i * 32 - x, 0, x - i * 32 - 32), fz = Math.max(j * 32 - z, 0, z - j * 32 - 32);
      if (fx * fx + fz * fz < bd * bd) mira(i, j);
    }
    if (!best) return null;
    const dx = best.bx - best.ax, dz = best.bz - best.az, l2 = dx * dx + dz * dz || 1e-6;
    const t = Math.max(0, Math.min(1, ((x - best.ax) * dx + (z - best.az) * dz) / l2));
    return { e: best.e, d: bd, s: best.e.cum[best.k] + Math.sqrt(l2) * t, x: best.ax + dx * t, z: best.az + dz * t, dx: dx / Math.sqrt(l2), dz: dz / Math.sqrt(l2) };
  };
  M.insideRoad = (x, z, own, margin, dx, dz, crossOnly) => {
    const l = rg.get(key(Math.floor(x / 32), Math.floor(z / 32))); if (!l) return false;
    for (const s of l) {
      const e = s.e; if (e === own || e.cls > 11 || e.cls === 10) continue;
      if (crossOnly) { const ux = s.bx - s.ax, uz = s.bz - s.az; if (Math.abs(ux * dx + uz * dz) > 0.85 * Math.hypot(ux, uz)) continue; }
      if (segD(x, z, s) < e.hw + margin) return true;
    }
    return false;
  };
  // devuelve vector para salir del carril bici (cls 10) si el punto cae dentro
  M.enCarrilBici = (x, z, margin = .3) => {
    const l = rg.get(key(Math.floor(x / 32), Math.floor(z / 32))); if (!l) return null;
    for (const s of l) {
      const e = s.e; if (e.cls !== 10) continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
      const ox = x - (s.ax + dx * t), oz = z - (s.az + dz * t), d = Math.hypot(ox, oz), lim = e.hw + margin;
      if (d < lim) {
        const len = Math.sqrt(l2), nx = -dz / len, nz = dx / len, sg = (ox * nx + oz * nz) >= 0 ? 1 : -1;
        return { x: nx * sg, z: nz * sg, falta: lim - d };
      }
    }
    return null;
  };
  M.roadGrid = rg;

  // ---- edificios
  const B = M.bld, bg = new Map(), bc = new Float32Array(B.N * 2), coarse = new Set();
  for (let i = 0; i < B.N; i++) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, sx = 0, sz = 0;
    for (let k = B.off[i]; k < B.off[i + 1]; k++) {
      const x = B.xy[2 * k], z = B.xy[2 * k + 1]; sx += x; sz += z;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const n = B.off[i + 1] - B.off[i]; bc[2 * i] = sx / n; bc[2 * i + 1] = sz / n;
    // suelo urbano (patios, parcelas) alrededor de cada edificio
    for (let a = Math.max(0, (z0 - 16 - M.Z0) / R | 0); a <= Math.min(rh - 1, (z1 + 16 - M.Z0) / R | 0); a++)
      for (let b = Math.max(0, (x0 - 16 - M.X0) / R | 0); b <= Math.min(rw - 1, (x1 + 16 - M.X0) / R | 0); b++) { const q = a * rw + b; if (M.clsr[q] === 0) M.clsr[q] = 14; }
    coarse.add(key(Math.floor(sx / n / 40), Math.floor(sz / n / 40)));
    for (let a = Math.floor((x0 - 2) / 24); a <= Math.floor((x1 + 2) / 24); a++)
      for (let b = Math.floor((z0 - 2) / 24); b <= Math.floor((z1 + 2) / 24); b++) add(bg, key(a, b), i);
  }
  M.bc = bc;
  M.urban = (x, z) => {
    const i = Math.floor(x / 40), j = Math.floor(z / 40);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (coarse.has(key(i + a, j + b))) return true;
    return false;
  };
  M.bTop = i => {
    const o = B.off[i], o1 = B.off[i + 1]; let hi = -99;
    for (let k = o; k < o1; k += Math.max(1, (o1 - o) >> 3)) hi = Math.max(hi, M.H(B.xy[2 * k], B.xy[2 * k + 1]));
    return hi + B.b[i] / 4;
  };
  // arena de playa de verdad (no los areneros de los parques): baja, ancha y con el mar cerca
  M.playa = (x, z) => { if (M.C(x, z) !== 1 || M.H(x, z) > 6 || M.H(x, z) < .3) return false; for (const r of [40, 80, 130]) for (let a = 0; a < 8; a++) if (M.H(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r) < 0) return true; return false; };
  M.inBuilding = (x, z) => {
    const l = bg.get(key(Math.floor(x / 24), Math.floor(z / 24))); if (!l) return -1;
    for (const i of l) {
      let inside = false;
      for (let k = B.off[i], j = B.off[i + 1] - 1; k < B.off[i + 1]; j = k++) {
        const xi = B.xy[2 * k], zi = B.xy[2 * k + 1], xj = B.xy[2 * j], zj = B.xy[2 * j + 1];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
      }
      if (inside) return i;
    }
    return -1;
  };
  // empuja un circulo fuera de las paredes; devuelve true si choco
  M.collide = (p, r) => {
    let hit = false;
    const l = bg.get(key(Math.floor(p.x / 24), Math.floor(p.z / 24))); if (!l) return false;
    for (const i of l) {
      if (p.y > M.bTop(i) - 0.5) continue;
      let inside = false, bx = 0, bz = 0, bd = 1e9;
      for (let k = B.off[i], j = B.off[i + 1] - 1; k < B.off[i + 1]; j = k++) {
        const xi = B.xy[2 * k], zi = B.xy[2 * k + 1], xj = B.xy[2 * j], zj = B.xy[2 * j + 1];
        if ((zi > p.z) !== (zj > p.z) && p.x < (xj - xi) * (p.z - zi) / (zj - zi) + xi) inside = !inside;
        const dx = xj - xi, dz = zj - zi, l2 = dx * dx + dz * dz || 1e-6;
        let t = ((p.x - xi) * dx + (p.z - zi) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = xi + dx * t, cz = zi + dz * t, d = Math.hypot(p.x - cx, p.z - cz);
        if (d < bd) { bd = d; bx = cx; bz = cz; }
      }
      if (inside || bd < r) {
        let nx = p.x - bx, nz = p.z - bz; const d = Math.hypot(nx, nz) || 1e-3;
        nx /= d; nz /= d; if (inside) { nx = -nx; nz = -nz; }
        p.x = bx + nx * r; p.z = bz + nz * r; hit = true;
      }
    }
    return hit;
  };
  // ---- reparto por chunks
  const ck = (x, z) => key(Math.floor((x - X0) / 256), Math.floor((z - Z0) / 256));
  M.cB = new Map(); M.cE = new Map(); M.cP = new Map();
  for (let i = 0; i < B.N; i++) add(M.cB, ck(bc[2 * i], bc[2 * i + 1]), i);
  for (const e of E) {
    if (e.cls === RAIL) continue;
    const n = Math.ceil(e.len / 48) || 1;
    for (let k = 0; k < n; k++) {
      const s0 = e.len * k / n, s1 = e.len * (k + 1) / n, m = M.at(e, (s0 + s1) / 2);
      add(M.cE, ck(m.x, m.z), { e, s0, s1 });
    }
  }
  for (const p of M.points) add(M.cP, ck(p.x, p.z), p);
  M.cH = new Map(); for (const h of HITOS) add(M.cH, ck(h.o[0] - h.F[0] * 6, h.o[1] - h.F[1] * 6), h);
  detalle(M, X, add, ck);
  return M;
}
// edificios modelados a mano: sustituyen al edificio generico y conservan su planta para los choques
function hitos(M) {
  const B = M.bld, ex = []; M.hito = new Map(); M.libre = []; // sitios donde manda la vegetacion puesta a mano
  M.foto = new Map(); for (const f of FOTOS) for (const i of f.b) M.foto.set(i, f); // fachadas cubiertas con su foto
  M.aristas = aristasFoto();
  for (const h of HITOS) {
    for (const [x, z, r] of h.libre || []) M.libre.push([h.o[0] + h.F[1] * x + h.F[0] * z, h.o[1] - h.F[0] * x + h.F[1] * z, r]);
    for (const i of h.b) { M.hito.set(i, h); B.b[i] = Math.round(h.h * 4); }
    for (const f of h.fps || (h.fp ? [h.fp] : [])) { M.hito.set(B.N + ex.length, h); ex.push([h, f.map(([x, z]) => [h.o[0] + h.F[1] * x + h.F[0] * z, h.o[1] - h.F[0] * x + h.F[1] * z])]); }
  }
  const N = B.N + ex.length, np = B.off[B.N], tot = np + ex.reduce((a, e) => a + e[1].length, 0), grow = (o, n) => { const r = new o.constructor(n); r.set(o); return r; };
  const a = grow(B.a, N), b = grow(B.b, N), off = grow(B.off, N + 1), xy = grow(B.xy.subarray(0, np * 2), tot * 2); let k = np;
  ex.forEach(([h, p], q) => { a[B.N + q] = 7; b[B.N + q] = Math.round(h.h * 4); off[B.N + q] = k; for (const v of p) { xy[2 * k] = v[0]; xy[2 * k + 1] = v[1]; k++; } }); off[N] = k;
  M.bld = { N, a, b, off, xy };
}
// aspecto medido de cada edificio, vegetacion detectada en la foto aerea y mobiliario de OpenStreetMap
function detalle(M, X, add, ck) {
  M.look = null; M.shops = new Map(); M.bnames = new Map(); M.cV = null; M.cD = new Map(); M.cL = new Map(); M.cA = new Map(); M.lampOSM = [];
  if (X.look) {
    const u = gz(X.look), d = new DataView(u.buffer, u.byteOffset), N = d.getUint32(0, true), S = d.getUint32(4, true), nl = d.getUint32(8, true); let o = 12;
    const t = () => { const r = u.subarray(o, o + N); o += N; return r; }; M.look = { N, r: t(), g: t(), b: t(), t: t() };
    const bi = new Uint32Array(u.slice(o, o + 4 * S).buffer); o += 4 * S; const ek = u.subarray(o, o + S), ba = u.subarray(o + S, o + 2 * S), ca = u.subarray(o + 2 * S, o + 3 * S); o += 3 * S;
    const nm = new TextDecoder().decode(u.subarray(o, o + nl)).split('\n'); for (let i = 0; i < S; i++) add(M.shops, bi[i], { k: ek[i], b: ba[i], c: ca[i], n: nm[i] });
  }
  if (X.veg) {
    const u = gz(X.veg), n = new DataView(u.buffer, u.byteOffset).getUint32(0, true), nc = M.NCX * M.NCZ, c = new Uint16Array(u.slice(4, 4 + 2 * nc).buffer), off = new Uint32Array(nc + 1), o = 4 + 2 * nc;
    for (let i = 0; i < nc; i++) off[i + 1] = off[i] + c[i]; const vx = u.slice(o, o + n); for (let i = 1; i < n; i++) vx[i] += vx[i - 1]; M.cV = { off, x: vx, z: u.subarray(o + n, o + 2 * n), k: u.subarray(o + 2 * n, o + 3 * n), h: u.subarray(o + 3 * n, o + 4 * n) };
  }
  M.cZ = new Map(); // piscinas privadas vistas en la foto y suelo real de patios y solares
  if (X.suelo) {
    const u = gz(X.suelo), n = new DataView(u.buffer, u.byteOffset).getUint32(0, true), q = new Uint16Array(u.slice(8, 8 + 4 * n).buffer), o = 8 + 4 * n, C = M.clsr, Z = o + 3 * n;
    for (let i = 0; i < n; i++) { const x = M.X0 + q[i] / 4, z = M.Z0 + q[n + i] / 4; add(M.cZ, ck(x, z), { x, z, w: u[o + i] / 10, h: u[o + n + i] / 10, a: u[o + 2 * n + i] / 256 * Math.PI }); }
    for (let i = Z, e = u.length; i < e; i++) { const b = u[i]; if (b) for (let k = 0; k < 4; k++) { const v = b >> 2 * k & 3, j = (i - Z) * 4 + k; if (v && (C[j] === 14 || C[j] === 0)) C[j] = [0, 2, 15, 16][v]; } }
  }
  if (X.det) {
    const D = JSON.parse(new TextDecoder().decode(gz(X.det))), dec = (a, o = 0) => { const r = []; let x = 0, z = 0; for (; o < a.length; o += 2) { x += a[o]; z += a[o + 1]; r.push([x / 4, z / 4]); } return r; };
    for (const t in D.p) for (let i = 0; i < D.p[t].length; i += 2) { const x = D.p[t][i] / 4, z = D.p[t][i + 1] / 4; if (t !== 'lamp') add(M.cD, ck(x, z), [t, x, z]); }
    for (const l of D.l) { const p = dec(l, 2), m = p[p.length >> 1]; add(M.cL, ck(m[0], m[1]), { t: l[0], h: l[1] / 10, p }); }
    for (const a of D.a) { const R = a.slice(2).map(r => dec(r)); let x = 0, z = 0; for (const p of R[0]) { x += p[0]; z += p[1]; } x /= R[0].length; z /= R[0].length; let s = 0; R[0].forEach((p, i) => { const q = R[0][(i + 1) % R[0].length]; s += p[0] * q[1] - q[0] * p[1]; }); add(M.cA, ck(x, z), { k: a[0], s: a[1], r: R, x, z, a: Math.abs(s / 2) }); }
    for (let i = 0; i < D.n.length; i += 2) M.bnames.set(D.n[i], D.n[i + 1]);
  }
}
