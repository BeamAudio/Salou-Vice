// Albanileria: piezas para levantar edificios a mano (muros con huecos reales, arcos, balaustradas, tejados)
import * as THREE from 'three';
export const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const memo = new Map(), CC = h => typeof h === 'string' ? memo.get(h) || (memo.set(h, C(h)), memo.get(h)) : h;
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const LISO = 12, SILLAR = 32, MAMPO = 33, LADRILLO = 34, LAMA = 35, VIDRIO = 11;

// contorno de un hueco centrado en u; a: 0 recto, 1 medio punto, <1 rebajado
export function hueco(h) {
  const w = h.w / 2, a = h.a || 0, r = Math.min(a * w, h.h), P = [[h.u - w, h.y], [h.u + w, h.y]];
  if (!a) return P.push([h.u + w, h.y + h.h], [h.u - w, h.y + h.h]), P;
  const n = h.w > 2 ? 14 : 8; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n; P.push([h.u + Math.cos(t) * w, h.y + h.h - r + Math.sin(t) * r]); }
  return P;
}
export class Obra {
  constructor(G, ox, oz, fx, fz, y, near) { this.G = G; this.ox = ox; this.oz = oz; this.fx = fx; this.fz = fz; this.y = y; this.near = near; this.rot = Math.atan2(fx, fz); this.s = 1; }
  p(x, y, z) { return [this.ox + this.fz * x + this.fx * z, this.y + y, this.oz - this.fx * x + this.fz * z]; }
  n(x, z) { return [this.fz * x + this.fx * z, -this.fx * x + this.fz * z]; }
  // ---- cara plana de color
  cara(pts, c) {
    c = CC(c); const q = pts.map(p => this.p(...p)), a = q[0], b = q[1], d = q[q.length - 1];
    let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); const l = Math.hypot(nx, ny, nz) || 1;
    const id = q.map(v => this.G.col.v(v[0], v[1], v[2], nx / l, ny / l, nz / l, c)); for (let i = 1; i < id.length - 1; i++) this.G.col.tri(id[0], id[i], id[i + 1]);
  }
  caja(x0, x1, y0, y1, z0, z1, c, sinBase = true) {
    this.cara([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c); this.cara([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], c);
    this.cara([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], c); this.cara([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c);
    this.cara([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], c); if (!sinBase) this.cara([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], c);
  }
  // ---- muro visto desde fuera de izquierda (x0,z0) a derecha (x1,z1). devuelve un marco para colgar cosas
  marco(x0, z0, x1, z1) {
    const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, nx = -dz, nz = dx;
    return { L, w: (u, v, o = 0) => [x0 + dx * u + nx * o, v, z0 + dz * u + nz * o], n: this.n(nx, nz), d: [dx, dz], nl: [nx, nz] };
  }
  tex(f, u0, u1, v0, v1, o, capa, c, uv = [u0 / 3.2, u1 / 3.2, v0 / 3, v1 / 3], sd = 0) {
    c = CC(c); const F = this.G.fac, l = [capa, capa, sd], v = (u, y, a, b) => { const q = this.p(...f.w(u, y, o)); return F.v(q[0], q[1], q[2], f.n[0], 0, f.n[1], [a, b], c, l); };
    F.quad(v(u0, v0, uv[0], uv[2]), v(u1, v0, uv[1], uv[2]), v(u1, v1, uv[1], uv[3]), v(u0, v1, uv[0], uv[3]));
  }
  bloque(f, u0, u1, v0, v1, o0, o1, c) { // caja pegada al muro
    const w = f.w; this.cara([w(u0, v0, o1), w(u1, v0, o1), w(u1, v1, o1), w(u0, v1, o1)], c); this.cara([w(u0, v1, o1), w(u1, v1, o1), w(u1, v1, o0), w(u0, v1, o0)], c);
    this.cara([w(u0, v0, o0), w(u1, v0, o0), w(u1, v0, o1), w(u0, v0, o1)], mul(CC(c), .7)); this.cara([w(u0, v0, o0), w(u0, v0, o1), w(u0, v1, o1), w(u0, v1, o0)], c); this.cara([w(u1, v0, o1), w(u1, v0, o0), w(u1, v1, o0), w(u1, v1, o1)], c);
  }
  aro(f, h, tw, o, c) { // recercado de un hueco
    const P = hueco(h), n = P.length, w = f.w, cy = h.y + h.h / 2, out = P.map(([u, v], i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; if (!h.a || i < 2) return [u + Math.sign(u - h.u) * tw, i < 2 ? v - (h.y > .3 && !h.puerta ? tw : 0) : v + tw]; let x = b[1] - a[1], y = a[0] - b[0]; const l = Math.hypot(x, y) || 1; return i === 2 ? [u + tw, v] : i === n - 1 ? [u - tw, v] : [u + x / l * tw, v + y / l * tw]; });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (i === 0 && (h.y < .3 || h.puerta)) continue; this.cara([w(...P[i], o), w(...out[i], o), w(...out[j], o), w(...P[j], o)], c); this.cara([w(...out[i], o), w(...out[i], 0), w(...out[j], 0), w(...out[j], o)], c); }
  }
  muro(x0, z0, x1, z1, y0, y1, o = {}) {
    const f = this.marco(x0, z0, x1, z1), L = f.L, c = CC(o.c || '#ffffff'), capa = o.k ?? LISO, hs = (o.h || []).filter(h => h), dep = o.g ?? .26, tr = o.tr;
    const cont = [[0, y0], [L, y0], ...(o.top ? o.top.map(p => [p[0] < 0 ? L + p[0] : p[0] > 0 && p[0] <= 1 ? p[0] * L : p[0], p[1]]) : [[L, y1], [0, y1]])];
    const P = this.near ? hs.map(hueco) : [], V = a => a.map(p => new THREE.Vector2(p[0], p[1])), all = [...cont, ...P.flat()], F = this.G.fac;
    const id = all.map(([u, v]) => { const q = this.p(...f.w(u, v, 0)); return F.v(q[0], q[1], q[2], f.n[0], 0, f.n[1], [u / 3.2 + (o.du || 0), v / 3], c, [capa, capa, o.sd || 0]); });
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(V(cont), P.map(V))) { const A = all[a], B = all[b], D = all[d]; (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) > 0 ? F.tri(id[a], id[b], id[d]) : F.tri(id[a], id[d], id[b]); }
    hs.forEach((h, i) => this.relleno(f, h, P[i], c, dep, h.tr === undefined ? tr : h.tr, o));
    return f;
  }
  relleno(f, h, P, c, dep, tr, o) {
    const w = f.w, k = h.k || 'v', u0 = h.u - h.w / 2, u1 = h.u + h.w / 2, y1 = h.y + h.h, sd = (h.u * 7.3 + h.y * 3.1 + this.ox) % 97;
    if (!this.near) { // de lejos: solo el hueco pintado
      if (k !== 'o') { const q = [w(u0, h.y, .02), w(u1, h.y, .02), w(u1, y1, .02), w(u0, y1, .02)]; if (k === 'v' || k === 'g') this.tex(f, u0, u1, h.y, y1, .02, VIDRIO, '#fff', [.02, .98, 1.02, 1.98], sd); else this.cara(q, h.c || '#3a2c22'); }
      else if (h.a) this.cara(hueco(h).map(p => w(p[0], p[1], .02)), '#3b3630');
      if (h.s) for (const [a, b] of [[u0 - h.w / 2, u0], [u1, u1 + h.w / 2]]) this.cara([w(a, h.y, .03), w(b, h.y, .03), w(b, y1, .03), w(a, y1, .03)], h.s); return;
    }
    const n = P.length, jc = mul(c, .93), d = k === 'o' ? (o.g ?? .35) : dep;
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (i === 0 && h.y < .05) continue; this.cara([w(...a, 0), w(...b, 0), w(...b, -d), w(...a, -d)], h.jc || jc); }
    if (tr) this.aro(f, h, h.tw || o.tw || .13, .045, tr);
    if (h.y > .3 && k !== 'o' && h.al !== 0) this.bloque(f, u0 - .1, u1 + .1, h.y - .09, h.y, 0, .1, h.al || tr || '#d9d2c2');
    const fill = (col, off) => this.cara(P.map(p => w(p[0], p[1], off)), col);
    if (k === 'v' || k === 'g') {
      this.tex(f, u0, u1, h.y, y1, -d + .02, VIDRIO, '#fff', [.03, .97, 1.03, 1.97], sd);
      const m = h.m || '#ece9e2', t = h.w > 1.8 ? .07 : .055, e = -d + .07, nv = h.nv ?? Math.max(2, Math.round(h.w / .75));
      for (let i = 0; i <= nv; i++) { const u = u0 + (h.w - t) * i / nv; this.cara([w(u, h.y, e), w(u + t, h.y, e), w(u + t, y1, e), w(u, y1, e)], m); }
      for (const y of [h.y, y1 - t, ...(h.h > 1.9 ? [h.y + h.h * .72] : [])]) this.cara([w(u0, y, e + .005), w(u1, y, e + .005), w(u1, y + t, e + .005), w(u0, y + t, e + .005)], m);
    } else if (k === 'p') { // puerta de madera
      const m = CC(h.c || '#4a2f1d'); fill(m, -d + .02); const nb = Math.max(4, Math.round(h.w / .24));
      for (let i = 0; i < nb; i++) this.cara([w(u0 + h.w * (i + .08) / nb, h.y + .1, -d + .05), w(u0 + h.w * (i + .92) / nb, h.y + .1, -d + .05), w(u0 + h.w * (i + .92) / nb, y1 - (h.a || 0) * h.w * .5 - .05, -d + .05), w(u0 + h.w * (i + .08) / nb, y1 - (h.a || 0) * h.w * .5 - .05, -d + .05)], mul(m, i % 2 ? 1.12 : .9));
      this.bloque(f, h.u - .02, h.u + .02, h.y, y1 - .1, -d + .04, -d + .07, mul(m, .5));
    } else if (k === 'l') { this.lama(f, u0, h.u - .01, h.y, y1, -d + .1, h.c); this.lama(f, h.u + .01, u1, h.y, y1, -d + .1, h.c); if (h.a) fill(h.c, -d + .08); }
    else if (k === 'r') this.tex(f, u0, u1, h.y, y1, -d + .05, LAMA, h.c || '#cfc5ae', [u0, u1, h.y / 3, y1 / 3]);
    else if (k === 'n') fill('#171514', -d + .01);
    if (h.per) this.tex(f, u0, u1, y1 - h.h * h.per, y1, -d + .13, LAMA, h.pc || '#e7e0cf', [0, 1, 0, h.h * h.per / 3]);
    if (h.s) { const sw = h.w / 2; this.lama(f, u0 - sw - .02, u0 - .02, h.y, y1 - (h.a || 0) * h.w * .25, .06, h.s); this.lama(f, u1 + .02, u1 + sw + .02, h.y, y1 - (h.a || 0) * h.w * .25, .06, h.s); }
    if (h.rj) this.reja(f, u0, u1, h.y, y1, .06);
    if (h.b) this.balcon(f, u0 - (h.bw ?? .35), u1 + (h.bw ?? .35), h.y, h.bd ?? .55, h.b, h.bc);
  }
  lama(f, u0, u1, v0, v1, o, c) {
    this.tex(f, u0, u1, v0, v1, o, LAMA, c, [0, .5, v0 / 3, v1 / 3]); const t = .055, k = mul(CC(c), .88), q = (a, b, y, z) => this.cara([f.w(a, y, o + .012), f.w(b, y, o + .012), f.w(b, z, o + .012), f.w(a, z, o + .012)], k);
    q(u0, u0 + t, v0, v1); q(u1 - t, u1, v0, v1); q(u0, u1, v0, v0 + t); q(u0, u1, v1 - t, v1); q(u0, u1, (v0 + v1) / 2, (v0 + v1) / 2 + t); this.cara([f.w(u0, v0, o), f.w(u0, v0, o - .05), f.w(u0, v1, o - .05), f.w(u0, v1, o)], k); this.cara([f.w(u1, v0, o - .05), f.w(u1, v0, o), f.w(u1, v1, o), f.w(u1, v1, o - .05)], k);
  }
  reja(f, u0, u1, v0, v1, o) { const n = Math.round((u1 - u0) / .14), c = '#1d1f21'; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; this.cara([f.w(u - .01, v0, o), f.w(u + .01, v0, o), f.w(u + .01, v1, o), f.w(u - .01, v1, o)], c); } for (const v of [v0 + .15, v1 - .15]) this.cara([f.w(u0 - .05, v, o + .01), f.w(u1 + .05, v, o + .01), f.w(u1 + .05, v + .025, o + .01), f.w(u0 - .05, v + .025, o + .01)], c); }
  // barandilla de hierro (0 negra, 1 blanca, 2 cristal)
  baranda(x0, z0, x1, z1, y, k = 0, h = 1) { if (!this.near) return; const f = this.marco(x0, z0, x1, z1), R = this.G.rail, a = (k + .02) / 3, b = (k + .98) / 3, v = (u, yy, t) => { const q = this.p(...f.w(u, yy)); return R.v(q[0], q[1], q[2], f.n[0], .3, f.n[1], [u, t]); }; R.quad(v(0, y, a), v(0, y + h, b), v(f.L, y + h, b), v(f.L, y, a)); }
  balcon(f, u0, u1, v, d, kind, c = '#ddd6c6') {
    this.bloque(f, u0, u1, v - .13, v, 0, d, c); const a = f.w(u0 + .03, 0, d - .04), b = f.w(u1 - .03, 0, d - .04), a0 = f.w(u0 + .03, 0, 0), b0 = f.w(u1 - .03, 0, 0), g = kind === 'b' ? (p, q) => this.balus(p[0], p[2], q[0], q[2], v, .95, c) : (p, q) => this.baranda(p[0], p[2], q[0], q[2], v, kind === 'w' ? 1 : kind === 'g' ? 2 : 0);
    g(a, b); g(a0, a); g(b, b0); if (kind !== 'g') for (let i = 0, n = Math.max(2, Math.round((u1 - u0) / 1.4)); i <= n; i++) { const u = u0 + .06 + (u1 - u0 - .2) * i / n; this.bloque(f, u, u + .08, v - .38, v - .13, 0, d * .7, mul(CC(c), .9)); }
  }
  // balaustrada con pilarillos
  balus(x0, z0, x1, z1, y, h = .95, c = '#e9e1cd', o = {}) {
    const f = this.marco(x0, z0, x1, z1), L = f.L; if (L < .3) return; this.bloque(f, 0, L, y + h - .13, y + h, -.13, .13, c); this.bloque(f, 0, L, y, y + .12, -.12, .12, c);
    const np = Math.max(1, Math.round(L / (o.p || 2.6))); for (let i = 0; i <= np; i++) { const u = Math.min(L - .13, Math.max(.13, L * i / np)); this.bloque(f, u - .15, u + .15, y, y + h + .04, -.15, .15, c); }
    if (!this.near) { this.cara([f.w(0, y, 0), f.w(L, y, 0), f.w(L, y + h, 0), f.w(0, y + h, 0)], mul(CC(c), .75)); return; }
    const pf = [[.05, .12], [.095, .3], [.045, .58], [.075, .7], [.05, h - .13]], bc = o.bc || c, nb = Math.floor(L / .24);
    for (let i = 0; i < nb; i++) { const [px, , pz] = f.w((i + .5) * L / nb, 0, 0); for (let j = 0; j < pf.length - 1; j++) { const [r0, a] = pf[j], [r1, b] = pf[j + 1]; for (let q = 0; q < 4; q++) { const t = q * Math.PI / 2 + Math.PI / 4, s = t + Math.PI / 2, m = (r, g, yy) => [px + Math.cos(g) * r, y + yy, pz + Math.sin(g) * r]; this.cara([m(r0, s, a), m(r0, t, a), m(r1, t, b), m(r1, s, b)], bc); } } }
  }
  cornisa(x0, x1, z0, z1, y, h, v, c) { this.caja(x0 - v, x1 + v, y, y + h, z0 - v, z1 + v, c, false); this.caja(x0 - v * .5, x1 + v * .5, y - h * .8, y, z0 - v * .5, z1 + v * .5, mul(CC(c), .95), false); }
  // cuatro muros; hs = {f:[...], r:[...], b:[...], l:[...]} (frente, derecha, detras, izquierda)
  cuerpo(x0, x1, z0, z1, y0, y1, o = {}) { const a = { ...o, h: o.f, top: o.tf }, r = { ...o, h: o.r, top: o.tr_ }, b = { ...o, h: o.b, top: o.tb }, l = { ...o, h: o.l, top: o.tl }; return { f: this.muro(x0, z1, x1, z1, y0, y1, a), r: this.muro(x1, z1, x1, z0, y0, y1, r), b: this.muro(x1, z0, x0, z0, y0, y1, b), l: this.muro(x0, z0, x0, z1, y0, y1, l) }; }
  esquinas(x0, x1, z0, z1, y0, y1, c, w = .45) { // cadena de sillares en las cuatro esquinas
    for (const [x, sx] of [[x0, 1], [x1, -1]]) for (const [z, sz] of [[z0, 1], [z1, -1]]) for (let y = y0, i = 0; y < y1 - .1; y += .42, i++) { const a = w * (i % 2 ? 1 : 1.7), b = w * (i % 2 ? 1.7 : 1); this.caja(Math.min(x - sx * .035, x + sx * a), Math.max(x - sx * .035, x + sx * a), y, Math.min(y + .39, y1), Math.min(z - sz * .035, z + sz * b), Math.max(z - sz * .035, z + sz * b), c); }
  }
  teja(pts, c = '#fff', al = null) { // faldon con teja; pts: primero el alero
    c = CC(c); c = [c[0], c[1] * 1.4, c[2] * 1.5]; const q = pts.map(p => this.p(...p)), A = new THREE.Vector3(...q[0]), B = new THREE.Vector3(...q[1]), D = new THREE.Vector3(...q[q.length - 1]), N = B.clone().sub(A).cross(D.clone().sub(A)).normalize(); if (N.y < 0) N.negate();
    const e = B.clone().sub(A).normalize(), s = N.clone().cross(e); const id = q.map(v => { const w = new THREE.Vector3(...v).sub(A); return this.G.tile.v(v[0], v[1], v[2], N.x, N.y, N.z, [w.dot(e) / 2.6, w.dot(s) / 2.6], c); }); for (let i = 1; i < id.length - 1; i++) this.G.tile.tri(id[0], id[i], id[i + 1]);
  }
  alero(x0, x1, z0, z1, y, v, c = '#6b4a32') { this.cara([[x0 - v, y, z0 - v], [x1 + v, y, z0 - v], [x1 + v, y, z1 + v], [x0 - v, y, z1 + v]], c); this.caja(x0 - v, x1 + v, y, y + .1, z0 - v, z1 + v, '#a8674a'); if (this.near) for (const [a, b, z, ax] of [[x0, x1, z1, 0], [x0, x1, z0 - v, 0], [z0, z1, x1, 1], [z0, z1, x0 - v, 1]]) for (let q = a + .2; q < b; q += .55) ax ? this.caja(z, z + v, y - .14, y, q, q + .1, c, false) : this.caja(q, q + .1, y - .14, y, z, z + v, c, false); }
  cuatro(x0, x1, z0, z1, y, h, v = .5, c = '#fff', ac) { // tejado a cuatro aguas
    if (v) this.alero(x0, x1, z0, z1, y, v, ac); y += .1; x0 -= v; x1 += v; z0 -= v; z1 += v; const w = x1 - x0, d = z1 - z0, m = Math.min(w, d) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = w >= d ? [x0 + m, y + h, cz] : [cx, y + h, z1 - m], b = w >= d ? [x1 - m, y + h, cz] : [cx, y + h, z0 + m];
    if (w >= d) { this.teja([[x0, y, z1], [x1, y, z1], b, a], c); this.teja([[x1, y, z0], [x0, y, z0], a, b], c); this.teja([[x1, y, z1], [x1, y, z0], b], c); this.teja([[x0, y, z0], [x0, y, z1], a], c); }
    else { this.teja([[x0, y, z1], [x1, y, z1], a], c); this.teja([[x1, y, z0], [x0, y, z0], b], c); this.teja([[x1, y, z1], [x1, y, z0], b, a], c); this.teja([[x0, y, z0], [x0, y, z1], a, b], c); }
  }
  dos(x0, x1, z0, z1, y, h, v = .4, c = '#fff', eje = 'z', vf = v) { // a dos aguas; eje de la cumbrera
    const t = (a, b) => { const s = v / (eje === 'z' ? (x1 - x0) / 2 : (z1 - z0) / 2) * h; return s; }, s = t(), y0 = y - s;
    if (eje === 'z') { const m = (x0 + x1) / 2, a = z0 - vf, b = z1 + vf; for (const k of [0, -.12]) { this.teja([[x0 - v, y0 + k, b], [x0 - v, y0 + k, a], [m, y + h + k, a], [m, y + h + k, b]], c); this.teja([[x1 + v, y0 + k, a], [x1 + v, y0 + k, b], [m, y + h + k, b], [m, y + h + k, a]], c); } for (const z of [a, b]) { this.cara([[x0 - v, y0 - .14, z], [m, y + h - .14, z], [m, y + h + .03, z], [x0 - v, y0 + .03, z]], '#a8674a'); this.cara([[x1 + v, y0 - .14, z], [m, y + h - .14, z], [m, y + h + .03, z], [x1 + v, y0 + .03, z]], '#a8674a'); } }
    else { const m = (z0 + z1) / 2, a = x0 - vf, b = x1 + vf; for (const k of [0, -.12]) { this.teja([[a, y0 + k, z1 + v], [b, y0 + k, z1 + v], [b, y + h + k, m], [a, y + h + k, m]], c); this.teja([[b, y0 + k, z0 - v], [a, y0 + k, z0 - v], [a, y + h + k, m], [b, y + h + k, m]], c); } for (const x of [a, b]) { this.cara([[x, y0 - .14, z0 - v], [x, y + h - .14, m], [x, y + h + .03, m], [x, y0 + .03, z0 - v]], '#a8674a'); this.cara([[x, y0 - .14, z1 + v], [x, y + h - .14, m], [x, y + h + .03, m], [x, y0 + .03, z1 + v]], '#a8674a'); } }
  }
  terraza(x0, x1, z0, z1, y, c = '#b98468') { c = CC(c); const R = this.G.roof, id = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(([x, z]) => { const q = this.p(x, y, z); return R.v(q[0], q[1], q[2], 0, 1, 0, [x / 3, z / 3], c); }); R.quad(...id); }
  almenas(x0, x1, z0, z1, y, c, k = MAMPO, n = .9) { for (const [a, b, z, ax] of [[x0, x1, z1 - .35, 0], [x0, x1, z0, 0], [z0, z1, x1 - .35, 1], [z0, z1, x0, 1]]) { const m = Math.max(2, Math.round((b - a) / (2 * n))), p = (b - a) / (m * 2 - 1); for (let i = 0; i < m; i++) { const s = a + i * 2 * p; ax ? this.pieza(z, z + .35, s, s + p, y, y + .75, c, k) : this.pieza(s, s + p, z, z + .35, y, y + .75, c, k); } } }
  pieza(x0, x1, z0, z1, y0, y1, c, k) { const o = { c, k }; this.muro(x0, z1, x1, z1, y0, y1, o); this.muro(x1, z1, x1, z0, y0, y1, o); this.muro(x1, z0, x0, z0, y0, y1, o); this.muro(x0, z0, x0, z1, y0, y1, o); this.cara([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], c); }
  // ---- cuerpos redondos; r puede variar con la altura
  tubo(cx, cz, r0, r1, y0, y1, c, k = LISO, n = 24, tapa = 0) {
    c = CC(c); const F = this.G.fac, P = []; if (!this.near) n = Math.min(n, 12);
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, s = Math.sin(t), q = Math.cos(t), [nx, nz] = this.n(s, q); P.push([[r0, y0], [r1, y1]].map(([r, y]) => { const w = this.p(cx + s * r, y, cz + q * r); return F.v(w[0], w[1], w[2], nx, 0, nz, [i / n * Math.round(Math.PI * 2 * r0 / 3.2 + .3), y / 3], c, [k, k, 0]); })); }
    for (let i = 0; i < n; i++) F.quad(P[i][0], P[i + 1][0], P[i + 1][1], P[i][1]);
    if (tapa) this.cara([...Array(n)].map((_, i) => { const t = i / n * Math.PI * 2; return [cx + Math.sin(t) * r1, y1, cz + Math.cos(t) * r1]; }), c);
  }
  giro(cx, cz, perfil, c, n = 20, t0 = 0, t1 = Math.PI * 2) { // superficie de revolucion lisa; perfil [[r,y],...], c color o fn(i,j)
    if (!this.near) n = Math.max(6, n >> 1); const f = typeof c === 'function' ? c : () => c, m = (r, t, y) => [cx + Math.sin(t) * r, y, cz + Math.cos(t) * r];
    for (let j = 0; j < perfil.length - 1; j++) for (let i = 0; i < n; i++) { const a = t0 + (t1 - t0) * i / n, b = t0 + (t1 - t0) * (i + 1) / n, [r0, y0] = perfil[j], [r1, y1] = perfil[j + 1], P = [m(r0, a, y0), m(r0, b, y0), m(r1, b, y1), m(r1, a, y1)]; if (r1 < .001) P.pop(); if (r0 < .001) P.splice(1, 1); this.cara(P, f(i, j)); }
  }
  texto(f, u, v, w, h, s, fg, bg, o = .06, font) { if (this.near && this.G.rot) this.G.rot.push([s, fg, bg, [f.w(u - w / 2, v, o), f.w(u + w / 2, v, o), f.w(u + w / 2, v + h, o), f.w(u - w / 2, v + h, o)].map(p => this.p(...p)), f.n, font]); }
}
