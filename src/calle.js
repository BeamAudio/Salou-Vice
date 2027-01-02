// Calle real: plazas, jardines, zonas de juego, aparcamientos, muros, vallas, setos y mobiliario con su posicion de OpenStreetMap
import * as THREE from 'three';
import { key, hash } from './map.js';
import { zona, casco } from './casas.js';
import { CARCOL, CARTYPES } from './flota.js';
const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const BORD = C('#cfcabd'), CESP = [1, 1, 1], CAUCHO = ['#95604f', '#6a7f84', '#6d7f5f', '#a08c63'].map(C), AGUA = C('#4f9cae'), PIEDRA = C('#cdbf9f'), REVOCO = ['#f3eee2', '#ece0c6', '#e6cfa6', '#f7f5ef', '#dcc9a8'].map(C), HIERRO = C('#2c3033'), LADR = C('#b06a4a'), CABLE = C('#26282a');
const PISC = ['#efe9dc', '#d9c3a0', '#c9cbc8'].map(C);
const P2 = p => new THREE.Vector2(p[0], p[1]);
// tapiza el terreno (malla de 16 m partida en diagonal) sin que asome
export function tapiz(M, gb, rings, dy, ex) {
  const G = M.G, V = rings.flat(), cut = (p, a, b, c) => { const o = []; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length], d = a * q[0] + b * q[1] + c, e = a * r[0] + b * r[1] + c; if (d >= 0) o.push(q); if ((d > 0 && e < 0) || (d < 0 && e > 0)) { const t = d / (d - e); o.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } } return o; };
  const out = p => { if (p.length < 3) return; const id = p.map(v => gb.v(v[0], M.H(v[0], v[1]) + dy, v[1], 0, 1, 0, ...ex(v))); for (let k = 1; k < p.length - 1; k++) { const a = p[0], b = p[k], c = p[k + 1], s = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); if (s > 1e-4) gb.tri(id[0], id[k], id[k + 1]); else if (s < -1e-4) gb.tri(id[0], id[k + 1], id[k]); } };
  let T; try { T = THREE.ShapeUtils.triangulateShape(rings[0].map(P2), rings.slice(1).map(r => r.map(P2))); } catch { return; }
  for (const t of T) {
    const p = t.map(i => V[i]), xs = p.map(q => (q[0] - M.X0) / G), zs = p.map(q => (q[1] - M.Z0) / G), i0 = Math.floor(Math.min(...xs)), i1 = Math.floor(Math.max(...xs) - 1e-6), j0 = Math.floor(Math.min(...zs)), j1 = Math.floor(Math.max(...zs) - 1e-6);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = M.X0 + i * G, z = M.Z0 + j * G; let q = p; if (i1 > i0) q = cut(cut(q, 1, 0, -x), -1, 0, x + G); if (j1 > j0) q = cut(cut(q, 0, 1, -z), 0, -1, z + G); if (q.length < 3) continue;
      out(cut(q, -1, -1, x + z + G)); out(cut(q, 1, 1, -(x + z + G)));
    }
  }
}
export const dentro = (x, z, p) => { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) s = !s; return s; };
// tira vertical con grosor sobre una linea
export function tira(M, gb, a, b, w, y0, y1, c, tapa = true) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, ya = M.H(a[0], a[1]), yb = M.H(b[0], b[1]);
  for (const s of [1, -1]) { const id = [[a, ya + y0, s], [b, yb + y0, s], [b, yb + y1, s], [a, ya + y1, s]].map(([p, y, k]) => gb.v(p[0] + nx * k, y, p[1] + nz * k, nx * s / w * 2, 0, nz * s / w * 2, c)); s > 0 ? gb.quad(...id) : gb.quad(id[1], id[0], id[3], id[2]); }
  if (tapa) gb.quad(gb.v(a[0] + nx, ya + y1, a[1] + nz, 0, 1, 0, c), gb.v(b[0] + nx, yb + y1, b[1] + nz, 0, 1, 0, c), gb.v(b[0] - nx, yb + y1, b[1] - nz, 0, 1, 0, c), gb.v(a[0] - nx, ya + y1, a[1] - nz, 0, 1, 0, c));
  for (const [p, y, s] of [[a, ya, -1], [b, yb, 1]]) gb.quad(...[[1, y0], [-1, y0], [-1, y1], [1, y1]].map(([k, h]) => gb.v(p[0] + nx * k, y + h, p[1] + nz * k, dx / l * s, 0, dz / l * s, c)));
}
// parte un segmento [a, b] dejando fuera los tramos que cruzan la via del tranvia o sus andenes
function tramosFueraVia(M, a, b) {
  const fn = M.sinVallaVia || M.sinVia;
  if (!fn) return [[a, b]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (l < .1) return fn(a[0], a[1]) ? [] : [[a, b]];
  const n = Math.max(2, Math.ceil(l / 1.2)), out = [];
  let ini = -1;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    const bloqueado = fn(x, z);
    if (!bloqueado && ini < 0) ini = t;
    else if (bloqueado && ini >= 0) {
      const fin = Math.max(ini, (i - 1) / n);
      if ((fin - ini) * l >= .4) out.push([[a[0] + (b[0] - a[0]) * ini, a[1] + (b[1] - a[1]) * ini], [a[0] + (b[0] - a[0]) * fin, a[1] + (b[1] - a[1]) * fin]]);
      ini = -1;
    }
  }
  if (ini >= 0 && (1 - ini) * l >= .4) out.push([[a[0] + (b[0] - a[0]) * ini, a[1] + (b[1] - a[1]) * ini], b]);
  return out;
}
export function muro(M, G, a, b, h, c, k = 12, w = .2) { // muro con textura de revoco, ladrillo o piedra y albardilla
  for (const [p0, p1] of tramosFueraVia(M, a, b)) {
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz); if (l < .15) continue; const nx = -dz / l * w / 2, nz = dx / l * w / 2, ya = M.H(p0[0], p0[1]), yb = M.H(p1[0], p1[1]), F = G.fac, u = l / 3.2, s0 = (p0[0] + p0[1]) % 3 / 3.2, L = [k, k, 0];
    for (const s of [1, -1]) { const id = [[p0, ya - .4, s0, 40 - .13], [p1, yb - .4, s0 + u, 40 - .13], [p1, yb + h, s0 + u, 40 + h / 3], [p0, ya + h, s0, 40 + h / 3]].map(([p, y, q, v]) => F.v(p[0] + nx * s, y, p[1] + nz * s, nx * s / w * 2, 0, nz * s / w * 2, [q, v], c, L)); s > 0 ? F.quad(...id) : F.quad(id[1], id[0], id[3], id[2]); }
    G.cercas?.pon(p0, p1, Math.min(ya, yb), h + Math.abs(ya - yb), w);
    tira(M, G.col, p0, p1, w + .08, h, h + .06, k === 33 ? PIEDRA : k === 34 ? LADR : BORD);
  }
}
export function verja(M, G, a, b, y, h, k = 0) {
  for (const [p0, p1] of tramosFueraVia(M, a, b)) {
    const R = G.rail, l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (l < .15) continue;
    const nx = -(p1[1] - p0[1]) / l, nz = (p1[0] - p0[0]) / l, ya = M.H(p0[0], p0[1]) + y, yb = M.H(p1[0], p1[1]) + y, v0 = (k + .02) / 3, v1 = (k + .98) / 3;
    G.cercas?.pon(p0, p1, Math.min(ya, yb) - y, y + h + Math.abs(ya - yb), .1);
    R.quad(R.v(p0[0], ya, p0[1], nx, .3, nz, [0, v0]), R.v(p1[0], yb, p1[1], nx, .3, nz, [l, v0]), R.v(p1[0], yb + h, p1[1], nx, .3, nz, [l, v1]), R.v(p0[0], ya + h, p0[1], nx, .3, nz, [0, v1]));
  }
}
export function seto(M, put, a, b, h, w = 1) {
  for (const [p0, p1] of tramosFueraVia(M, a, b)) {
    put.cercas?.pon(p0, p1, M.H(p0[0], p0[1]), h, w * .7);
    const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(1, Math.round(l / 1.05)), ry = -Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = p0[0] + (p1[0] - p0[0]) * t, z = p0[1] + (p1[1] - p0[1]) * t; put('seto', x, M.H(x, z), z, ry + (i % 2 ? Math.PI : 0), l / n / 1.0, h, w); }
  }
}

// aparcamientos: plazas a los lados de los pasillos reales (o en filas si el mapa no los trae), con coches
function aparca(W, G, A, k, near, parked) {
  const M = W.M, P = A.r[0]; if (A.a < 220 || (M.cA.get(k) || []).some(B => B.k === 0 && dentro(B.x, B.z, P))) return;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, gi = 0, gl = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > gl) { gl = l; gi = Math.atan2(q[1] - p[1], q[0] - p[0]); } x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
  const S = [], E = new Set(), libre = (x, z, e) => dentro(x, z, P) && !M.insideRoad(x, z, e, 1.9) && M.inBuilding(x, z) < 0;
  for (let i = Math.floor((x0 - M.X0) / 256); i <= (x1 - M.X0) / 256; i++) for (let j = Math.floor((z0 - M.Z0) / 256); j <= (z1 - M.Z0) / 256; j++) for (const q of M.cE.get(key(i, j)) || []) if (q.e.cls === 8 && q.e.len > 14) E.add(q.e);
  for (const e of E) for (let s = 5; s < e.len - 5; s += 2.55) { const p = M.at(e, s); if (!dentro(p.x, p.z, P)) continue; for (const o of [-1, 1]) { const d = o * (e.hw + 2.75), x = p.x + p.mx * d, z = p.z + p.mz * d, c = o * (e.hw + 5.1); if (libre(x, z, e) && dentro(p.x + p.mx * c, p.z + p.mz * c, P)) S.push([x, z, p.mx * o, p.mz * o]); } if (S.length > 1400) break; }
  if (S.length < 6) { S.length = 0; const c = Math.cos(gi), n = Math.sin(gi), D = Math.min(220, Math.hypot(x1 - x0, z1 - z0) / 2), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; for (let v = -D; v < D; v += 16) for (const [w, o] of [[2.6, 1], [13.4, -1]]) for (let u = -D; u < D; u += 2.55) { const x = mx + u * c - (v + w) * n, z = mz + u * n + (v + w) * c; if (libre(x, z, null) && dentro(x - n * 2.4 * o, z + c * 2.4 * o, P) && dentro(x + n * 2.4 * o, z - c * 2.4 * o, P)) S.push([x, z, n * o, -c * o]); } }
  const T = S.filter(([x, z], i) => i % 1 === 0 && !S.some(([a, b], j) => j < i && j > i - 60 && Math.abs(a - x) < 2.2 && Math.hypot(a - x, b - z) < 2.2)), pr = Math.min(.62, (near ? 190 : 70) / T.length);
  T.forEach(([x, z, nx, nz], i) => {
    const r = hash(x * 1.31 + z * .77), y = M.H(x, z);
    if (near && i < 420) for (const s of [-1.27, 1.27]) W.line(G.mark, x - nx * 2.4 - nz * s, z - nz * 2.4 + nx * s, x + nx * 2.4 - nz * s, z + nz * 2.4 + nx * s, .1, .09);
    if (r < pr * (.55 + 1.1 * hash((x / 45 | 0) + (z / 45 | 0) * 7.3))) parked.push({ x, z, y: y + .05, h: Math.atan2(nx, nz) + (hash(r * 91) < .3 ? Math.PI : 0) + (hash(r * 57) - .5) * .05, type: CARTYPES[r * 977 % 5 | 0], color: CARCOL[r * 3110 % CARCOL.length | 0], lejos: true });
  });
}
const SUE = 5; // grava
export function detalleCalle(W, G, k, near, put, parked, solids) {
  const M = W.M;
  for (const A of M.cA.get(k) || []) {
    const R = A.r, P = R[0], r = hash(A.x * .37 + A.z * .71);
    if (A.k === 0) { // plaza de aparcamiento pintada
      if (near) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; W.line(G.mark, a[0], a[1], b[0], b[1], .1, .1); }
      if (r < .55 && A.a > 8 && A.a < 22 && P.length >= 4) { let l = 0, h = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > l) { l = d; h = Math.atan2(b[0] - a[0], b[1] - a[1]); } } if (l > 4 && l < 6.5 && M.inBuilding(A.x, A.z) < 0) parked.push({ x: A.x, z: A.z, y: M.H(A.x, A.z) + .05, h: h + (r < .27 ? Math.PI : 0), type: CARTYPES[r * 97 % 5 | 0], color: CARCOL[r * 311 % CARCOL.length | 0] }); }
      continue;
    }
    if (A.k === 1) { aparca(W, G, A, k, near, parked); if (A.s !== 2 && A.a < 30000) tapiz(M, G.asph, R, .045, p => [[p[0] / 6, p[1] / 6]]); continue; }
    if (A.k === 3) { tapiz(M, A.s === 3 ? G.asph : zona(A.x, A.z) === 'salou' && M.H(A.x, A.z) < 7 ? G.prom : G.pave, R, .05, p => [[p[0] / (A.s === 3 ? 6 : 1.6), p[1] / (A.s === 3 ? 6 : 1.6)]]); if (near && A.a > 250) borde(M, put, A, casco(A.x, A.z) ? 'fernan' : M.H(A.x, A.z) < 7 ? 'plato' : 'globo'); continue; }
    if (A.k === 2) { // zona de juegos: caucho, columpios, tobogan, muelles y vallado bajo
      const c = CAUCHO[r * 4 | 0], c2 = CAUCHO[(r * 4 + 1 | 0) % 4]; if (A.s === 2) tapiz(M, G.sue, R, .06, () => [[1], CESP]); else { tapiz(M, G.col, R, .06, () => [c]); if (near) for (let t = 0; t < Math.min(9, A.a / 28); t++) { const x = A.x + (hash(A.x * 1.7 + t) - .5) * Math.sqrt(A.a), z = A.z + (hash(A.z * 1.3 + t) - .5) * Math.sqrt(A.a), q = 1 + hash(t + A.x) * 1.3, D = [...Array(18)].map((_, i) => [x + Math.cos(i * .349) * q, z + Math.sin(i * .349) * q]); if (D.every(p => dentro(p[0], p[1], P))) tapiz(M, G.col, [D], .066 + t * .001, () => [t % 3 ? c2 : CAUCHO[3]]); } }
      if (!near) continue; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > .5) verja(M, G, a, b, 0, .9, i % 2 ? 1 : 0); }
      const L = ['tobogan', 'columpio', 'muelle', 'muelle', 'columpio', 'muelle']; let n = 0; for (let t = 0; t < 40 && n < Math.min(6, 1 + A.a / 45); t++) { const x = A.x + (hash(A.x + t * 3.1) - .5) * Math.sqrt(A.a) * 1.1, z = A.z + (hash(A.z + t * 5.7) - .5) * Math.sqrt(A.a) * 1.1; if (!dentro(x, z, P) || M.inBuilding(x, z) >= 0 || L.slice(0, n).some((_, q) => Math.hypot(x - L[q + 'x'], z - L[q + 'z']) < 4.2)) continue; L[n + 'x'] = x; L[n + 'z'] = z; put(L[n], x, M.H(x, z) + .06, z, r * 6 + n); solids.push([x, z, .5]); n++; }
      continue;
    }
    if (A.k === 4 || A.k === 5 || A.k === 6 || A.k === 11) {
      const urb = M.urban(A.x, A.z); if (A.k === 11) { tapiz(M, G.pave, R, .2, p => [[p[0] / 1.6, p[1] / 1.6]]); } else if (A.s !== 2 && A.a < 20000) tapiz(M, G.sue, R, .032, () => [[2], A.k === 6 ? [.85, .8, .6] : CESP]);
      if (near && urb && A.a < 6000) for (const g of R) for (let i = 0; i < g.length; i++) tira(M, G.col, g[i], g[(i + 1) % g.length], .14, -.1, A.k === 11 ? .2 : .13, BORD);
      if (near && (A.k === 6 || (urb && (A.k === 4 || A.k === 5) && A.a > 80))) {
        const nf_ = A.k === 6 ? Math.min(140, A.a * 2.2) : Math.min(45, A.a / 16 | 0);
        for (let t = 0; t < nf_; t++) { const x = A.x + (hash(A.x + t * 1.3) - .5) * Math.sqrt(A.a) * 2.2, z = A.z + (hash(A.z + t * 2.9) - .5) * Math.sqrt(A.a) * 2.2; if (dentro(x, z, P) && M.inBuilding(x, z) < 0) put(A.k !== 6 && t % 5 === 0 ? 'bush' : 'flor', x, M.H(x, z) + .04, z, t * .7); }
        if (A.k !== 6 && A.a > 240) for (let t = 0; t < Math.min(4, A.a / 220 | 0); t++) { const x = A.x + (hash(A.x * 2.1 + t * 5.3) - .5) * Math.sqrt(A.a) * .7, z = A.z + (hash(A.z * 2.7 + t * 3.7) - .5) * Math.sqrt(A.a) * .7; if (dentro(x, z, P) && M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, null, 1.5) && !W.enPista?.(x, z)) { put(t % 2 ? 'bin' : 'bench', x, M.H(x, z) + .05, z, hash(x + z) * 6.28); solids.push([x, z, .35]); } }
      }
      continue;
    }
    if (A.k === 7) { tapiz(M, G.sue, R, .05, () => [[1], [.95, .9, .8]]); if (near) for (let i = 0; i < P.length; i++) verja(M, G, P[i], P[(i + 1) % P.length], 0, 1.2, 0); continue; }
    if (A.k === 8) { if (near) { const step = 1; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } if ((x1 - x0) * (z1 - z0) < 900) for (let x = x0 + .5; x < x1; x += step) for (let z = z0 + .5; z < z1; z += step) if (dentro(x, z, P)) put('seto', x, M.H(x, z), z, (x + z | 0) % 2 * Math.PI / 2, 1.06, .9, 1.4); } continue; }
    if (A.k === 9) { const y = M.H(A.x, A.z); if (M.inBuilding(A.x, A.z) >= 0) continue; const T = THREE.ShapeUtils.triangulateShape(P.map(P2), []); for (const t of T) { const p = t.map(i => P[i]), id = p.map(q => G.col.v(q[0], y + .34, q[1], 0, 1, 0, AGUA)), s = (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]); s > 0 ? G.col.tri(...id) : G.col.tri(id[0], id[2], id[1]); } for (let i = 0; i < P.length; i++) tira(M, G.col, P[i], P[(i + 1) % P.length], .34, -.2, .48, PIEDRA); if (near && A.a > 25) { const n = Math.min(9, A.a / 25 | 0); for (let i = 0; i < n; i++) put('chorro', A.x + (hash(i + A.x) - .5) * Math.sqrt(A.a) * .6, y + .34, A.z + (hash(i * 3 + A.z) - .5) * Math.sqrt(A.a) * .6, i, .8 + hash(i) * .6); } continue; }
  }
  for (const p of M.cZ.get(k) || []) { // piscina privada: vaso, coronacion de piedra y solarium
    const ca = Math.cos(p.a), sa = Math.sin(p.a), Q = (u, v) => [p.x + u * ca - v * sa, p.z + u * sa + v * ca], w = p.w / 2, h = p.h / 2, R = [Q(-w, -h), Q(w, -h), Q(w, h), Q(-w, h)], H = R.map(q => M.H(q[0], q[1])), y = Math.max(...H) - .05, r = hash(p.x * .7 + p.z * .3), B = r < .6 ? PISC[0] : PISC[1 + (r * 20 | 0) % 2];
    const pl = (gb, a, b, c, d, Y, ex) => gb.quad(...[d, c, b, a].map(q => gb.v(q[0], Y, q[1], 0, 1, 0, ...ex(q))));
    pl(G.agua, ...R, y + .02, () => []); const E = .34, ring = [[-w - E, -h - E, w + E, -h], [-w - E, h, w + E, h + E], [-w - E, -h, -w, h], [w, -h, w + E, h]];
    for (const [a, b, c, d] of ring) { const T = [Q(a, b), Q(c, b), Q(c, d), Q(a, d)]; pl(G.col, ...T, y + .12, () => [B]); for (let i = 0; i < 4; i++) { const s = T[i], t = T[(i + 1) % 4], l = Math.hypot(t[0] - s[0], t[1] - s[1]), nx = (t[1] - s[1]) / l, nz = -(t[0] - s[0]) / l; G.col.quad(...[[t, -.7], [s, -.7], [s, .12], [t, .12]].map(([q, dy]) => G.col.v(q[0], y + dy, q[1], nx, 0, nz, B))); } }
    if (!near) continue; const lib = q => M.inBuilding(q[0], q[1]) < 0 && !M.insideRoad(q[0], q[1], null, .5);
    const e = Q(w + .05, h * .4); put('escala', e[0], y - .1, e[1], -p.a); for (const [u, v] of [[-w * .4, h + 1.7], [w * .4, h + 1.7], [-w * .4, -h - 1.7]]) { const q = Q(u, v); if (hash(q[0]) < .62 && lib(q)) put('tumbona', q[0], M.H(q[0], q[1]) + .03, q[1], -p.a + (v < 0 ? Math.PI : 0)); }
    solids.push([p.x, p.z, Math.min(w, h)]);
  }
  for (const l of M.cL.get(k) || []) {
    const P = l.p, r = hash(P[0][0] * .13 + P[0][1] * .29);
    if (l.t === 6 || l.t === 7) { const H = l.t === 7 ? 23.5 : 8.6, off = l.t === 7 ? [-4, 0, 4] : [-.7, 0, .7]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, n = Math.max(2, Math.min(8, d / 14 | 0)), ya = M.H(...a) + H, yb = M.H(...b) + H; for (const o of off) for (let q = 0; q < n; q++) { const F = t => [a[0] + (b[0] - a[0]) * t + nx * o, ya + (yb - ya) * t - d * .028 * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + nz * o], p = F(q / n), s = F((q + 1) / n); G.col.quad(...[[p, 0], [s, 0], [s, .05], [p, .05]].map(([v, e]) => G.col.v(v[0], v[1] + e, v[2], nx, 0, nz, CABLE))); } } continue; }
    if (!near && l.t !== 0 && l.t !== 3) continue;
    for (let i = 0; i < P.length - 1; i++) {
      const n = Math.max(1, Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 12)), at = t => [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t];
      for (let q = 0; q < n; q++) {
        const a = at(q / n), b = at((q + 1) / n);
        if (l.t === 0) muro(M, G, a, b, l.h || (r < .5 ? 1.6 : .9), r < .25 ? PIEDRA : REVOCO[r * 40 % 5 | 0], r < .25 ? 33 : 12);
        else if (l.t === 3) muro(M, G, a, b, l.h || 1.3, PIEDRA, 33, .4);
        else if (l.t === 1) { verja(M, G, a, b, 0, l.h || 1.5, 0); }
        else if (l.t === 2) seto(M, put, a, b, l.h || 1.3);
        else if (l.t === 4) { for (const [p0, p1] of tramosFueraVia(M, a, b)) { tira(M, G.col, p0, p1, .3, 0, .85, BORD); G.cercas?.pon(p0, p1, M.H(p0[0], p0[1]), .85, .3); } }
        else if (l.t === 5) verja(M, G, a, b, 0, 1, 1);
        else if (l.t === 8) { for (const [p0, p1] of tramosFueraVia(M, a, b)) tira(M, G.col, p0, p1, .04, .5, .54, HIERRO); }
        else if (l.t === 9) verja(M, G, a, b, .06, 1.7, r < .4 ? 1 : 0);
      }
    }
  }
  if (!near) return;
  const GIRO = { bike: 0, bici: 0, moto: 0 };
  for (const [t, x0, z0] of M.cD.get(k) || []) {
    if (t === 'bike' || t === 'bici' || t === 'moto') continue; // nada de motos ni bicis aparcadas en la calle
    let x = x0, z = z0; const r = M.nearRoad(x, z, 14, e => e.cls < 10); let ry = r ? Math.atan2(r.x - x, r.z - z) : hash(x) * 6;
    if (t === 'ceda' || t === 'stop') { if (!r) continue; const n = M.nodes.get(r.e.a)?.length > 2 && r.s < r.e.len / 2 ? -1 : 1, sx = -r.dz * n, sz = r.dx * n, d = r.e.hw + .7; x = r.x + sx * d; z = r.z + sz * d; ry = Math.atan2(-r.dx * n, -r.dz * n); if (M.insideRoad(x, z, r.e, .2)) continue; const c = (a, b) => { const X = r.x + r.dx * n * a - r.dz * b, Z = r.z + r.dz * n * a + r.dx * b; return [X, Z]; }; const p = c(1.2, 0), q = c(1.2, n * (r.e.hw - .3)); W.line(G.mark, p[0], p[1], q[0], q[1], .4, .085); }
    else if (r && r.d < r.e.hw + .3 && !['bollard', 'block', 'jersey', 'hito'].includes(t)) { const s = (x - r.x) * -r.dz + (z - r.z) * r.dx >= 0 ? 1 : -1, d = r.e.hw + (t === 'recy' || t === 'bici' ? 1 : .8); x = r.x - r.dz * s * d; z = r.z + r.dx * s * d; ry = Math.atan2(r.x - x, r.z - z); }
    if (M.inBuilding(x, z) >= 0) continue; if (t in GIRO && r) ry = Math.atan2(r.x - x, r.z - z);
    put(t, x, W.groundY(x, z), z, ry); solids.push([x, z, t === 'recy' ? 1.6 : t === 'wc' ? 1.4 : .3]);
  }
}
function borde(M, put, A, tipo) { // farolas y bancos en el contorno de la plaza
  const P = A.r[0]; let acc = 6, n = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3) continue; for (; acc < l; acc += 8) { let nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; const x0 = a[0] + (b[0] - a[0]) * acc / l, z0 = a[1] + (b[1] - a[1]) * acc / l; if (!dentro(x0 + nx, z0 + nz, P)) { nx = -nx; nz = -nz; } const x = x0 + nx * 1.6, z = z0 + nz * 1.6; if (!dentro(x, z, P) || M.inBuilding(x, z) >= 0 || M.insideRoad(x, z, null, .6)) continue; if (n++ > 40) return; if (n % 3 === 0) put(tipo, x, M.H(x, z) + .05, z, 0); else if (n % 3 === 1) put('bench', x, M.H(x, z) + .05, z, Math.atan2(nx, nz)); } acc -= l; }
}
// tipo de farola segun la calle y el barrio
export const farola = (M, x, z, c) => casco(x, z) ? 'fernan' : c <= 2 ? 'lampalta' : c >= 11 ? (M.H(x, z) < 7 ? 'plato' : 'globo') : 'lamp';

// pista deportiva: suelo, lineas reglamentarias segun el tamano, red, canastas o porterias
const PISTAS = { tenis: ['#7d5544', '#56707f', '#5c7563'], basket: ['#5c7566', '#7b5a4d', '#5b7280'], futbol: ['#ffffff'], padel: ['#4a7090', '#4f7560'] };
export function pista(W, gb, mark, rail, pts, i) {
  const M = W.M, P = pts.map(p => [p.x, p.y]); let L = 0, a = 0; for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
  const ca = Math.cos(a), sa = Math.sin(a), U = P.map(p => p[0] * ca + p[1] * sa), V = P.map(p => p[1] * ca - p[0] * sa), u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V); let l = u1 - u0, w = v1 - v0; const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, giro = w > l; if (giro) [l, w] = [w, l];
  const F = (s, t) => { if (giro) [s, t] = [-t, s]; return [(cu + s) * ca - (cv + t) * sa, (cu + s) * sa + (cv + t) * ca]; }, t = l > 45 ? 'futbol' : l < 22.5 && w < 12 ? 'padel' : w < 13.5 || (l > 30 && w > 14.5 && w < 21) ? 'tenis' : 'basket', c = C(PISTAS[t][i % PISTAS[t].length]);
  let ar = 0; P.forEach((p, k) => { const q = P[(k + 1) % P.length]; ar += p[0] * q[1] - q[0] * p[1]; }); const rect = Math.abs(ar / 2) > l * w * .86;
  if (t === 'futbol') tapiz(M, W.cesp || (W.cesp = W.gbSuelo()), [P], .09, () => [[2], [.85, 1.12, .78]]); else tapiz(M, gb, [P], .09, () => [c]);
  if (!rect) { P.forEach((a, k) => { const b = P[(k + 1) % P.length]; W.line(mark, a[0], a[1], b[0], b[1], .1, .13); }); return; }
  const ln = (x0, y0, x1, y1, g = .07) => { const p = F(x0, y0), q = F(x1, y1); W.line(mark, p[0], p[1], q[0], q[1], g, .13); }, caja = (x0, y0, x1, y1, g) => { ln(x0, y0, x1, y0, g); ln(x1, y0, x1, y1, g); ln(x1, y1, x0, y1, g); ln(x0, y1, x0, y0, g); }, arco = (x, y, r, a0, a1, g) => { const n = 20; for (let k = 0; k < n; k++) { const p = a0 + (a1 - a0) * k / n, q = a0 + (a1 - a0) * (k + 1) / n; ln(x + Math.cos(p) * r, y + Math.sin(p) * r, x + Math.cos(q) * r, y + Math.sin(q) * r, g); } };
  const poste = (x, y, h, g = .05, y0 = 0, cc = '#dfe2e2') => { const p = F(x, y), H = M.H(p[0], p[1]); for (const d of [0, 1]) { const dx = d ? g : 0, dz = d ? 0 : g; gb.quad(...[[-1, y0], [1, y0], [1, h], [-1, h]].map(([s, e]) => gb.v(p[0] + dx * s, H + e, p[1] + dz * s, d ? 0 : 1, .2, d ? 1 : 0, C(cc)))); } };
  const red = (x0, y0, x1, y1, h, y = 0) => { const p = F(x0, y0), q = F(x1, y1), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (h > 1.5 && d > 8) { const k = .8 / d, m = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], a = m(.5 - k), b = m(.5 + k); trozo(x0, y0, ...a, h, y); trozo(...b, x1, y1, h, y); } else trozo(x0, y0, x1, y1, h, y); }; // en medio de cada lado queda la puerta
  const trozo = (x0, y0, x1, y1, h, y) => { const p = F(x0, y0), q = F(x1, y1); for (const [p0, p1] of tramosFueraVia(M, p, q)) { const d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (d < .15) continue; W.cercaFija?.(p0, p1, M.H(...p0) + y, h); const A = M.H(...p0) + y, B = M.H(...p1) + y, nx = -(p1[1] - p0[1]) / d, nz = (p1[0] - p0[0]) / d; rail.quad(rail.v(p0[0], A, p0[1], nx, .3, nz, [0, .35]), rail.v(p1[0], B, p1[1], nx, .3, nz, [d * 2, .35]), rail.v(p1[0], B + h, p1[1], nx, .3, nz, [d * 2, .65]), rail.v(p0[0], A + h, p0[1], nx, .3, nz, [0, .65])); } };
  if (t === 'tenis' || t === 'padel') { const pa = t === 'padel', n = w > 26 && !pa ? Math.max(1, Math.round(w / 17)) : 1; for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * w / n, a = pa ? Math.min(9.9, l / 2 - .2) : Math.min(11.885, l / 2 - .6), b = pa ? Math.min(4.9, w / 2 - .2) : Math.min(5.485, w / n / 2 - .5), s = pa ? 6.95 : 6.4, i_ = pa ? b : b - 1.37; caja(-a, o - b, a, o + b); if (!pa) { ln(-a, o - i_, a, o - i_); ln(-a, o + i_, a, o + i_); } for (const q of [-1, 1]) ln(q * s, o - i_, q * s, o + i_); ln(-s, o, s, o); red(0, o - b - .5, 0, o + b + .5, .92); poste(0, o - b - .5, 1.05); poste(0, o + b + .5, 1.05); if (pa) { for (const q of [-1, 1]) { red(q * a, o - b, q * a, o + b, 3); red(q * a, o - b, q * (a - 4), o - b, 3); red(q * a, o + b, q * (a - 4), o + b, 3); } } } }
  else if (t === 'basket') { const a = Math.min(14, l / 2 - .7), b = Math.min(7.5, w / 2 - .6); caja(-a, -b, a, b); ln(0, -b, 0, b); arco(0, 0, 1.8, 0, 6.284); for (const q of [-1, 1]) { caja(q * a, -2.45, q * (a - 5.8), 2.45); arco(q * (a - 5.8), 0, 1.8, 0, 6.284); arco(q * (a - 1.6), 0, Math.min(6.7, b - .3), q > 0 ? 1.571 : -1.571, q > 0 ? 4.712 : 1.571); poste(q * (a + .3), 0, 3.6, .09, 0, '#2f5f8f'); const p0 = F(q * (a - .9), -.9), p1 = F(q * (a - .9), .9), H = M.H(...p0) + 2.9; for (const s of [0, 1]) { const e = [p0, p1, p1, p0].map((p, k) => gb.v(p[0], H + (k > 1 ? 1.05 : 0), p[1], q * ca, .3, q * sa, C('#f2f3f1'))); s ? gb.quad(e[1], e[0], e[3], e[2]) : gb.quad(...e); } } }
  else { const a = l / 2 - 1.4, b = w / 2 - 1.2, g = .12, k = Math.min(1, l / 100); caja(-a, -b, a, b, g); ln(0, -b, 0, b, g); arco(0, 0, 9.15 * k, 0, 6.284, g); for (const q of [-1, 1]) { caja(q * a, -20.16 * k, q * (a - 16.5 * k), 20.16 * k, g); caja(q * a, -9.16 * k, q * (a - 5.5 * k), 9.16 * k, g); const pw = l > 80 ? 3.66 : 1.6, ph = l > 80 ? 2.44 : 2; poste(q * a, -pw, ph, .06, 0, '#f6f6f4'); poste(q * a, pw, ph, .06, 0, '#f6f6f4'); red(q * a, -pw, q * a, pw, .12, ph - .06); red(q * (a + 1.2), -pw, q * (a + 1.2), pw, ph * .8); } }
}
