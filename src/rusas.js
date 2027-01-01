// Montanas rusas y torres del parque: trazado real en planta (OpenStreetMap), alturas publicadas, estructura y trenes en marcha
import * as THREE from 'three';
import PL from './rusas.json';
import TB from './toboganes.json';
const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cru = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), uni = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// h: altura sobre el suelo en cada metro del plano; v: tramos lentos [a,b,vel]; inv: tramos con inversiones; rizo: [a,b,alto]; giro: [a,b,vueltas]
const MADERA = [[0, 13], [40, 9], [80, 4], [110, 2], [140, 9], [170, 11], [200, 7], [230, 3], [260, 8], [300, 9], [330, 4], [360, 9], [390, 8], [430, 2], [460, 6], [500, 7], [540, 5], [560, 4], [606, 4], [690, 25.6], [712, 24], [762, 2.5], [810, 15], [850, 11], [872, 9], [900, 14.5], [930, 14]];
const DEF = {
  'Shambhala': { c: '#eef1f2', s: '#d5e2e4', u: 1.05, vc: ['#27457c', '#d9a13b'], n: 8, H: 76, v: [[1035, 1125, 6], [1125, 1165, 2.5], [1165, 1288, 5]], h: [[0, -1.5], [22, -1.5], [48, 5], [85, 34], [128, 59], [172, 36], [205, 15], [240, 21], [270, 27], [300, 22], [340, 9], [360, 6], [400, 29], [452, 48], [505, 28], [560, 4], [590, 1.4], [614, 1.4], [650, 21], [700, 38], [750, 20], [790, 8], [830, 13], [895, 22], [950, 12], [985, 8], [1012, 15], [1040, 11], [1060, 9], [1130, 7], [1165, 7], [1180, 9], [1284, 74], [1289, 76], [1295, 74], [1310, 42], [1320, 9]] },
  'Dragon Khan': { rev: 1, c: '#c8202b', s: '#bcd3e0', u: 1.1, vc: ['#2c8f57', '#e2c23a'], n: 7, H: 45, v: [[985, 1060, 5], [945, 985, 2.5], [838, 945, 3.5]], inv: [[684, 746], [606, 664], [404, 508], [244, 300], [122, 158], [30, 60]], giro: [[520, 576, 1]], rizo: [[738, 692, 34], [296, 250, 25]],
    h: [[0, 7], [10, 6], [20, 5], [30, 5], [38, 10], [45, 13], [53, 10], [62, 4], [75, 6], [90, 8], [105, 6], [122, 5], [131, 10], [140, 14], [149, 10], [160, 4], [175, 5], [190, 9], [210, 10], [230, 6], [246, 3], [300, 3], [315, 8], [335, 12], [350, 10], [370, 6], [395, 2], [410, 3], [422, 11], [430, 21], [437, 25], [445, 23], [455, 17], [466, 22], [474, 25], [481, 21], [490, 11], [500, 3], [512, 4], [530, 17], [546, 23], [562, 17], [585, 4], [600, 2], [612, 6], [619, 13], [624, 24], [631, 31], [639, 27], [648, 17], [662, 4], [690, 2], [744, 1.5], [752, 4], [806, 42], [815, 43], [824, 44], [838, 45], [930, 7], [955, 6], [985, 6.5], [1040, 8], [1060, 8]] },
  'Stampida - Blau': { w: 1, c: '#2f62a8', vc: ['#2456a5', '#e9e4d6'], n: 6, H: 25.6, v: [[550, 612, 2.5], [612, 690, 3]], h: MADERA },
  'Stampida - Vermell': { w: 1, c: '#b3352c', vc: ['#b52a25', '#e9e4d6'], n: 6, H: 25.6, v: [[550, 612, 2.5], [612, 690, 3]], h: MADERA },
  'Tomahawk': { w: 1, c: '#7a4a2c', vc: ['#8b5a2b', '#d8b04a'], n: 5, H: 14, v: [[325, 348, 2.5], [348, 412, 3]], h: [[0, 13], [20, 10], [42, 3], [72, 8], [100, 5], [130, 3], [162, 8], [205, 7], [235, 3], [262, 6], [292, 3], [345, 3], [412, 14]] },
  'El Diablo - Tren de la Mina': { c: '#8a4526', s: '#6b4a32', u: .5, vc: ['#5a3a22', '#c79a4a'], n: 7, H: 20, v: [[905, 925, 2.5], [122, 200, 3.5]], h: [[0, 6], [40, 7], [82, 2], [100, .5], [122, 1], [200, 20], [215, 19], [240, 12], [260, 10], [300, 6], [340, 12], [360, 10], [380, 5], [420, 8], [460, 10], [500, 5], [560, 12], [600, 8], [640, 5], [680, 9], [720, 5], [770, 2], [800, .5], [840, 1], [880, 5], [921, 5], [960, 9], [990, 6]] },
  'Furius Baco': { c: '#8fa3b3', s: '#a9b6bf', u: .7, vc: ['#6d1f2c', '#caa15a'], n: 6, H: 20, v: [[20, 78, 3]], giro: [[640, 690, 1]], h: [[0, 3], [80, 3], [150, 3], [190, 9], [230, 12], [260, 6], [300, 4], [340, 10], [380, 5], [416, 1.8], [440, 2], [480, 8], [520, 9], [550, 8], [571, 9], [600, 12], [640, 7], [665, 8], [690, 4], [720, 5], [760, 4], [800, 4], [840, 4]] },
  'Tami Tami': { c: '#e07b28', s: '#5f9f6a', u: .4, vc: ['#3f9b57', '#f0c23c'], n: 5, H: 8.5, v: [[0, 40, 2.5]], h: [[0, 2], [50, 3], [85, 8.5], [105, 4], [130, 6], [155, 3], [180, 4], [200, 2]] },
  'Coco Piloto': { c: '#3c86c6', s: '#e8c04a', u: .4, vc: ['#d94a3a', '#f3e9d2'], n: 5, H: 7, v: [[0, 30, 2.5]], h: [[0, 2.5], [30, 3], [70, 7], [100, 4], [140, 5.5], [180, 3], [220, 4.5], [260, 2.5]] },
};
// interpolacion monotona: las crestas y los valles quedan redondos y nunca se pasa de la altura dada
function pchip(K, T) {
  const n = K.length, h = i => ((K[(i + 1) % n][0] - K[i][0]) + T) % T || T, d = K.map((k, i) => (K[(i + 1) % n][1] - k[1]) / h(i)), m = K.map((_, i) => { const a = d[(i + n - 1) % n], b = d[i]; return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return s => { s = ((s % T) + T) % T; let i = n - 1; for (let k = 0; k < n; k++) if (K[k][0] <= s) i = k; if (s < K[0][0]) i = n - 1; const H = h(i), t = (((s - K[i][0]) + T) % T) / H, j = (i + 1) % n, t2 = t * t, t3 = t2 * t; return K[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * H * (t3 - 2 * t2 + t) + K[j][1] * (3 * t2 - 2 * t3) + m[j] * H * (t3 - t2); };
}
const enT = (R, s) => (R || []).some(([a, b]) => s >= a && s <= b);
function suaviza(P, r, it = 2, m) { const n = P.length; for (let q = 0; q < it; q++) { const S = P.map(p => p.slice()); for (let i = 0; i < n; i++) { const o = [0, 0, 0]; let w = 0; const R = m ? m(i) : r; for (let k = -R; k <= R; k++) { const g = R + 1 - Math.abs(k), p = S[(i + k + n) % n]; o[0] += p[0] * g; o[1] += p[1] * g; o[2] += p[2] * g; w += g; } P[i] = [o[0] / w, o[1] / w, o[2] / w]; } } return P; }

// recorrido en 3D: puntos cada metro con tangente, vector arriba y velocidad
function traza(n, D, M) {
  let P = [], S = []; const F = [];
  if (n === 'Red Force') { // lanzamiento, torre de 112 m y vuelta en paralelo
    const g = M.H(960, -870), A = [1093, -828], B = [866, -905], E = [858, -880], Z = [1098, -817], pon = (p, u, v) => { P.push(p); F.push(u); S.push(v); }, d1 = uni([B[0] - A[0], 0, B[1] - A[1]]), d2 = uni([Z[0] - E[0], 0, Z[1] - E[1]]), R = 22, up = [0, 1, 0], ba = [-d1[0], 0, -d1[2]], la = uni([E[0] - B[0], 0, E[1] - B[1]]), L1 = Math.hypot(B[0] - A[0], B[1] - A[1]) - R, L2 = Math.hypot(Z[0] - E[0], Z[1] - E[1]) - R, r = Math.hypot(E[0] - B[0], E[1] - B[1]) / 2, alto = 112 - r;
    for (let s = 0; s < L1; s++) pon([A[0] + d1[0] * s, g + 3, A[1] + d1[2] * s], up, s < 26 ? 2.5 : Math.min(50, 6 + (s - 26) * .5));
    for (let i = 0; i <= 34; i++) { const t = i / 34 * Math.PI / 2; pon([B[0] - d1[0] * R * (1 - Math.sin(t)), g + 3 + R * (1 - Math.cos(t)), B[1] - d1[2] * R * (1 - Math.sin(t))], uni([ba[0] * Math.sin(t), Math.cos(t), ba[2] * Math.sin(t)]), 48 - i * .1); }
    for (let y = R + 3; y < alto; y++) { const t = THREE.MathUtils.smoothstep(y, 32, 88) * Math.PI / 2; pon([B[0], g + y, B[1]], uni([ba[0] * Math.cos(t) - la[0] * Math.sin(t), 0, ba[2] * Math.cos(t) - la[2] * Math.sin(t)]), Math.sqrt(Math.max(30, 2300 - 19.6 * y))); }
    for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI, m = [(B[0] + E[0]) / 2, (B[1] + E[1]) / 2], c = -Math.cos(t), s = Math.sin(t); pon([m[0] + la[0] * r * c, g + alto + r * s, m[1] + la[2] * r * c], [la[0] * c, s, la[2] * c], 6.5); }
    const de = d2;
    for (let y = alto; y > R + 3; y--) { const t = THREE.MathUtils.smoothstep(alto - y, 8, 62) * Math.PI / 2; pon([E[0], g + y, E[1]], uni([la[0] * Math.cos(t) + de[0] * Math.sin(t), 0, la[2] * Math.cos(t) + de[2] * Math.sin(t)]), Math.sqrt(Math.max(30, 2300 - 19.6 * y))); }
    for (let i = 0; i <= 34; i++) { const t = i / 34 * Math.PI / 2; pon([E[0] + d2[0] * R * (1 - Math.cos(t)), g + 3 + R * (1 - Math.sin(t)), E[1] + d2[2] * R * (1 - Math.cos(t))], uni([d2[0] * Math.cos(t), Math.sin(t), d2[2] * Math.cos(t)]), 47); }
    for (let s = R; s < L2 + R; s++) pon([E[0] + d2[0] * s, g + 3, E[1] + d2[2] * s], up, Math.max(5, 47 - (s - R) * .45));
    const a = P[P.length - 1], b = P[0], q = uni(sub(b, a)), l = Math.hypot(b[0] - a[0], b[2] - a[2]), nn = Math.round(Math.PI * l / 2); for (let i = 1; i < nn; i++) { const t = i / nn * Math.PI, c = (1 - Math.cos(t)) / 2, s = Math.sin(t) * l / 2; pon([a[0] + q[0] * l * c + d2[0] * s, a[1], a[2] + q[2] * l * c + d2[2] * s], up, 4); }
    return remata(P, F, S, true);
  }
  const f = PL[n], p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i] / 10, f[i + 1] / 10]); if (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1) p.pop();
  const cv = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], 0, q[1])), true, 'centripetal'), N0 = p.length * 12, raw = cv.getPoints(N0); let T = 0, Tp = 0; const acum = [0]; for (let i = 1; i < raw.length; i++) acum.push(T += raw[i].distanceTo(raw[i - 1]));
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; Tp += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const en = s => { s = ((s % T) + T) % T; let a = 0, b = acum.length - 1; while (b - a > 1) { const m = a + b >> 1; acum[m] <= s ? a = m : b = m; } const t = (s - acum[a]) / (acum[b] - acum[a] || 1); return [raw[a].x + (raw[b].x - raw[a].x) * t, raw[a].z + (raw[b].z - raw[a].z) * t]; };
  const Hh = pchip(D.h, Tp), k = T / Tp, paso = .5, n0 = Math.round(T / paso); let suelo = []; for (let i = 0; i < n0; i++) { const [x, z] = en(i * paso); suelo.push([M.H(x, z), 0, 0]); } suelo = suaviza(suelo, 40, 1);
  for (let i = 0; i < n0; i++) { const s = i * paso, q = en(s); P.push([q[0], suelo[i][0] + Hh(s / k), q[1]]); S.push(s / k); }
  for (const [a, b, H] of D.rizo || []) { // rizo vertical en gota entre dos puntos de la via
    const ia = Math.round(Math.min(a, b) * k / paso), ib = Math.round(Math.max(a, b) * k / paso), A = P[ia], B = P[ib], ex = D.rev ? [A, B] : [B, A], d = uni([ex[0][0] - ex[1][0], 0, ex[0][2] - ex[1][2]]), m = ib - ia, y0 = (A[1] + B[1]) / 2;
    for (let i = 1; i < m; i++) { const t = i / m, th = (D.rev ? 1 - t : t) * Math.PI * 2, fw = Math.sin(th) * H * .42 * (1 + .25 * Math.cos(th)); P[ia + i] = [A[0] + (B[0] - A[0]) * t + d[0] * fw, y0 + H * (1 - Math.cos(th)) / 2, A[2] + (B[2] - A[2]) * t + d[2] * fw]; }
  }
  suaviza(P, 5, 3, i => enT(D.rizo && D.rizo.map(r => [Math.min(r[0], r[1]) + 3, Math.max(r[0], r[1]) - 3]), S[i]) ? 2 : enT(D.inv, S[i]) ? 4 : 7);
  if (D.rev) { P.reverse(); S.reverse(); }
  // velocidad por energia y peralte segun la fuerza que siente el tren
  const m = P.length, y0 = Math.max(...P.map(q => q[1])), V = P.map((q, i) => { const l = (D.v || []).find(([a, b]) => S[i] >= a && S[i] <= b); return l ? l[2] : Math.sqrt(16 + 2 * 9.8 * .86 * Math.max(0, y0 - q[1])); }), U = [];
  for (let i = 0; i < m; i++) {
    const a = P[(i + m - 4) % m], b = P[i], c = P[(i + 4) % m], t0 = sub(b, a), t1 = sub(c, b), l0 = len(t0), l1 = len(t1), T0 = uni(t0), T1 = uni(t1), k2 = 2 / (l0 + l1) * V[i] * V[i], ac = [(T1[0] - T0[0]) * k2, (T1[1] - T0[1]) * k2, (T1[2] - T0[2]) * k2], inv = enT(D.inv, S[i]);
    let u; if (inv) u = [ac[0], ac[1] + 5, ac[2]]; else { const h = Math.hypot(ac[0], ac[2]), g = Math.min(1, 24 / (h || 1)) * .8; u = [ac[0] * g, 9.8, ac[2] * g]; }
    U.push(uni(u));
  }
  suaviza(U, 7, 3, i => enT(D.inv, S[i]) ? 4 : 12);
  for (const [a, b, vu] of D.giro || []) for (let i = 0; i < m; i++) if (S[i] >= a && S[i] <= b) { const t = THREE.MathUtils.smootherstep((S[i] - a) / (b - a), 0, 1) * Math.PI * 2 * vu, d = uni(sub(P[(i + 1) % m], P[(i + m - 1) % m])), u = U[i], w = cru(d, u); U[i] = add([u[0] * Math.cos(t), u[1] * Math.cos(t), u[2] * Math.cos(t)], w, Math.sin(t)); }
  const e = (D.v || [[0, 0, 0]]).reduce((a, b) => b[2] < a[2] ? b : a), sm = (e[0] + e[1]) / 2; let i0 = 0; for (let i = 1; i < m; i++) if (Math.abs(S[i] - sm) < Math.abs(S[i0] - sm)) i0 = i; const g = a => a.slice(i0).concat(a.slice(0, i0));
  return remata(g(P), g(U), g(V));
}
function remata(P, U, V) { // reparte por longitud real cada metro
  const n = P.length, L = [0]; for (let i = 1; i <= n; i++) L.push(L[i - 1] + len(sub(P[i % n], P[i - 1]))); const T = L[n], N = Math.round(T), O = { p: [], u: [], t: [], l: [], v: [], T: [0], L: T, N }; let j = 0;
  for (let i = 0; i < N; i++) { const s = i * T / N; while (L[j + 1] < s) j++; const f = (s - L[j]) / (L[j + 1] - L[j] || 1), a = P[j % n], b = P[(j + 1) % n], ua = U[j % n], ub = U[(j + 1) % n]; O.p.push(add(a, sub(b, a), f)); O.u.push(add(ua, sub(ub, ua), f)); O.v.push(V[j % n] + (V[(j + 1) % n] - V[j % n]) * f); }
  for (let i = 0; i < N; i++) { const t = uni(sub(O.p[(i + 1) % N], O.p[(i + N - 1) % N])); let u = O.u[i], d = dot(u, t); u = uni([u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d]); O.t.push(t); O.u[i] = u; O.l.push(cru(t, u)); O.T.push(O.T[i] + T / N / Math.max(2, O.v[i])); }
  O.per = O.T[N] + 14; return O;
}
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  v(p, n, c) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  barra(a, b, r, c, n = 4, r2 = r) { const d = uni(sub(b, a)), x = uni(Math.abs(d[1]) > .9 ? cru(d, [1, 0, 0]) : cru(d, [0, 1, 0])), y = cru(d, x), A = [], B = []; for (let i = 0; i < n; i++) { const t = (i + .5) / n * Math.PI * 2, q = add([x[0] * Math.cos(t), x[1] * Math.cos(t), x[2] * Math.cos(t)], y, Math.sin(t)); A.push(this.v(add(a, q, r), q, c)); B.push(this.v(add(b, q, r2), q, c)); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.i.push(A[i], A[j], B[j], A[i], B[j], B[i]); } }
  // tubo que sigue la via con un desplazamiento lateral y vertical
  via(O, lat, alt, r, n, c, paso) { let ant = null, i0 = null; for (let i = 0; i <= O.N; i += paso) { const k = (i + paso > O.N ? O.N : i) % O.N, u = O.u[k], l = O.l[k], q = add(add(O.p[k], l, lat), u, alt), R = []; for (let j = 0; j < n; j++) { const t = (j + .5) / n * Math.PI * 2, w = add([l[0] * Math.cos(t), l[1] * Math.cos(t), l[2] * Math.cos(t)], u, Math.sin(t)); R.push(this.v(add(q, w, r), w, c)); } if (ant) for (let j = 0; j < n; j++) { const m = (j + 1) % n; this.i.push(ant[j], ant[m], R[m], ant[j], R[m], R[j]); } ant = R; } }
  malla(mat, sombra) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = sombra; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}
function estructura(G, O, D, M, cerca) {
  const c = C(D.c), s = C(D.s || '#8d6f52'), H = (x, z) => M.H(x, z);
  if (D.w) { // via y caballetes de madera
    const m = C('#9b7f62'), m2 = C('#7f674f'), acero = C('#8c8f93'); if (cerca) { G.via(O, -.55, .06, .05, 3, acero, 1); G.via(O, .55, .06, .05, 3, acero, 1); } for (const l of [-.62, .62]) G.via(O, l, -.12, .15, 4, C(D.c), cerca ? 2 : 5);
    const paso = cerca ? 3 : 9, A = []; for (let i = 0; i < O.N; i += paso) { const p = O.p[i], l = uni([O.l[i][0], 0, O.l[i][2]]), g = H(p[0], p[2]), h = p[1] - g; if (cerca) for (let k = 0; k < 3; k++) { const j = (i + k) % O.N; G.barra(add(add(O.p[j], O.l[j], -1.1), O.u[j], -.3), add(add(O.p[j], O.l[j], 1.1), O.u[j], -.3), .08, m2, 3); }
      const P = [-1.45, 1.45].map(k => { const a = add(p, l, k + (k > 0 ? 1 : -1) * h * .045); return [[a[0], H(a[0], a[2]) - .2, a[2]], add(add(p, O.l[i], k * .8), O.u[i], -.35)]; }); for (const q of P) G.barra(q[0], q[1], .11, m, cerca ? 4 : 3); A.push([P, h]);
      const n = Math.floor(h / 3); for (let k = 1; k <= n; k++) { const f = k * 3 / h; if (f > .97) continue; const e = P.map(q => add(q[0], sub(q[1], q[0]), f)); if (cerca) G.barra(e[0], e[1], .07, m2, 3); const b = P.map(q => add(q[0], sub(q[1], q[0]), Math.max(0, (k - 1) * 3 / h))); if (cerca) G.barra(b[k % 2], e[1 - k % 2], .06, m2, 3); } }
    for (let i = 0; i < A.length; i++) { const [a, ha] = A[i], [b, hb] = A[(i + 1) % A.length], y = Math.min(ha, hb); for (let k = 1; k * 3 < y; k++) for (const q of [0, 1]) { if (!cerca && k % 2) continue; const e = (z, h) => add(z[q][0], sub(z[q][1], z[q][0]), k * 3 / h); G.barra(e(a, ha), e(b, hb), .07, m, 3); } if (cerca && y > 3 && i % 3 === 0) for (const q of [0, 1]) G.barra(a[q][0], b[q][1], .06, m2, 3); }
    return;
  }
  const u = D.u, gr = D.u > .8 ? .32 : .2; if (cerca) { G.via(O, -.6, 0, .085, 5, c, 1); G.via(O, .6, 0, .085, 5, c, 1); for (let i = 0; i < O.N; i += u > .8 ? 2 : 1) { const p = O.p[i], a = add(p, O.u[i], -u), l = O.l[i]; G.barra(add(p, l, -.6), a, .06, c, 3); G.barra(add(p, l, .6), a, .06, c, 3); if (u < .8) G.barra(add(p, l, -.6), add(p, l, .6), .05, c, 3); } } else for (const l of [-.6, .6]) G.via(O, l, 0, .12, 3, c, 3);
  G.via(O, 0, -u, gr, cerca ? 6 : 4, c, cerca ? 1 : 3);
  if (D.torre) return;
  const paso = D.H > 40 ? 15 : 9; for (let i = 4; i < O.N; i += paso) {
    let k = i, ok = false; for (const d of [0, 2, -2, 4, -4, 6, -6]) { // el pilar no puede atravesar otro tramo
      k = (i + d + O.N) % O.N; const p = O.p[k]; if (O.u[k][1] < .3) continue; ok = true; for (let j = 0; j < O.N; j += 2) { const q = O.p[j]; if (q[1] < p[1] - 2.2 && Math.abs(q[0] - p[0]) < 2 && Math.abs(q[2] - p[2]) < 2 && Math.hypot(q[0] - p[0], q[2] - p[2]) < 2) { ok = false; break; } } if (ok) break; }
    const p = O.p[k], g = H(p[0], p[2]), h = p[1] - g; if (h < 1.4) continue; const l = uni([O.l[k][0], 0, O.l[k][2]]), a = add(p, O.u[k], -u), r = D.H > 40 ? .22 + h * .0055 : .14, lado = O.u[k][0] * l[0] + O.u[k][2] * l[2] > 0 ? -1 : 1, pie = d => { const x = p[0] + l[0] * d, z = p[2] + l[2] * d; return [x, H(x, z) - .3, z]; };
    if (!ok) { // tramos boca abajo: pilar al lado y brazo hasta la via
      if (O.u[k][1] > -.2 && h < 9) continue; const w = O.l[k], q = add(p, w, 3.4), y = a[1], b = [q[0], H(q[0], q[2]) - .3, q[2]], e = [q[0], y, q[2]]; if (O.p.some(v => v[1] < y - 2 && Math.hypot(v[0] - q[0], v[2] - q[2]) < 1.6)) continue; G.barra(b, e, .3, s, 8); G.barra(e, a, .16, s, 5); continue; }
    if (h > 24) { const d = h * .16, A = pie(-d), B = pie(d); G.barra(A, a, r, s, cerca ? 8 : 4); G.barra(B, a, r, s, cerca ? 8 : 4); for (const f of h > 48 ? [.3, .55, .78] : [.4, .7]) G.barra(add(A, sub(a, A), f), add(B, sub(a, B), f), r * .55, s, 5); }
    else { G.barra(pie(0), a, r, s, cerca ? 8 : 4); if (Math.abs(O.u[k][1]) < .75 && h > 6) G.barra(pie(lado * h * .3), add(p, [0, 1, 0], -h * .22), r * .7, s, 5); }
  }
}
// torres: lanzadera del cohete rojo, caida libre y torres gemelas
function torreRoja(G, M, cerca) {
  const c = C('#c4202a'), y0 = M.H(856, -893), X = [842, 868], Z = [-912, -874], q = (i, j, y) => { const f = Math.min(1, y / 112) * .62; return [X[i] + (855 - X[i]) * f, y0 + y - .3, Z[j] + (-893 - Z[j]) * f]; }, n = 14;
  for (const i of [0, 1]) for (const j of [0, 1]) G.barra(q(i, j, 0), q(i, j, 112), .55, c, cerca ? 8 : 4, .3);
  for (let k = 0; k < n; k++) { const a = k * 8, b = (k + 1) * 8, L = [[0, 0], [1, 0], [1, 1], [0, 1]]; L.forEach((e, m) => { const f = L[(m + 1) % 4]; G.barra(q(...e, b), q(...f, b), .2, c, 4); if (cerca || k % 2) G.barra(q(...(k % 2 ? e : f), a), q(...(k % 2 ? f : e), b), .16, c, 4); }); }
}
function torre(G, M, x, z, H, R, cs, cg, brazos, cerca) {
  const y0 = M.H(x, z), n = cerca ? 12 : 6, r = R * .55, c = C(cs), g = C(cg), P = (a, rr, y) => [x + Math.cos(a) * rr, y0 + y, z + Math.sin(a) * rr];
  G.barra([x, y0 - .5, z], [x, y0 + H, z], r, c, n, r * .8); if (cerca) for (let k = 0; k < brazos; k++) { const a = k / brazos * Math.PI * 2; for (const d of [-.16, .16]) G.barra(P(a + d, r + .5, 1), P(a + d, r * .8 + .5, H - 2), .14, g, 4); for (let y = 3; y < H - 2; y += 4) G.barra(P(a - .16, r + .4, y), P(a + .16, r + .4, y), .07, g, 3); }
  for (let k = 0; k < brazos; k++) { const a = k / brazos * Math.PI * 2; G.barra(P(a, r * .6, H + 1.2), P(a, R + 2.6, H + .4), .45, g, 6, .25); G.barra(P(a, r * .7, H - 5), P(a, R + 1.8, H + .2), .2, g, 4); } G.barra([x, y0 + H, z], [x, y0 + H + 2.4, z], r * 1.15, g, n, r * .5); G.barra([x, y0 + H + 2, z], [x, y0 + H + 9, z], .12, C('#d8dcdf'), 4, .04);
}
// toboganes de los dos parques acuaticos, calcados de la foto aerea
function toboganes(G, M, cerca, lado) {
  const agua = C('#8fd6e8'), gris = C('#c3c8cb'), mad = C('#8a6240'), paja = C('#b89a5e');
  for (const T of TB.t) {
    if (T.p[0] / 10 > 2500 !== lado) continue; const q = []; for (let i = 0; i < T.p.length; i += 2) q.push(new THREE.Vector3(T.p[i] / 10, 0, T.p[i + 1] / 10)); const cv = new THREE.CatmullRomCurve3(q, false, 'centripetal'), L = cv.getLength(), n = Math.max(6, Math.round(L / (cerca ? .9 : 3))), P = cv.getSpacedPoints(n), c = C(T.c), g1 = M.H(q[q.length - 1].x, q[q.length - 1].z), g0 = Math.max(g1, M.H(q[0].x, q[0].z));
    const Y = i => { const t = i / n; return T.k === 2 ? g1 + .35 + (g0 - g1 + T.h) * (T.n === 2 ? Math.pow(Math.max(0, 1 - t * 1.25), 1.5) : Math.max(0, 1 - t * 1.05) + Math.sin(Math.min(1, t * 1.05) * Math.PI * 5) * .035 * (1 - t)) : Math.max(M.H(P[i].x, P[i].z) + .5, g1 + .55 + (g0 - g1 + T.h) * Math.pow(1 - t, 1.08)); };
    let an = null; for (let i = 0; i <= n; i++) {
      const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], d = uni([b.x - a.x, 0, b.z - a.z]), l = [-d[2], 0, d[0]], y = Y(i), R = [];
      if (T.k === 2) { const m = T.n, w = T.r / m; for (let k = 0; k <= m; k++) { const x = -T.r / 2 + k * w; for (const [o, h] of k < m ? [[0, .28], [.1, .03], [w - .1, .03]] : [[0, .28]]) R.push([[p.x + l[0] * (x + o), y + h, p.z + l[2] * (x + o)], [0, 1, 0], h > .1 ? mul3(c, 1.15) : c]); } }
      else { const f = cerca ? 8 : 4, w = T.k === 1 ? Math.PI * 2 : Math.PI * 1.06; for (let k = 0; k <= f; k++) { const t = -Math.PI / 2 - w / 2 + w * k / f, x = Math.cos(t) * T.r, h = Math.sin(t) * T.r + T.r; R.push([[p.x + l[0] * x, y + h, p.z + l[2] * x], T.k === 1 ? [l[0] * Math.cos(t), Math.sin(t), l[2] * Math.cos(t)] : [-l[0] * Math.cos(t), -Math.sin(t) * .6 + .4, -l[2] * Math.cos(t)], T.k === 0 && k > f * .32 && k < f * .68 ? agua : c]); } if (T.k === 0) for (let k = f; k >= 0; k--) { const t = -Math.PI / 2 - w / 2 + w * k / f, r = T.r + .05, x = Math.cos(t) * r; R.push([[p.x + l[0] * x, y + Math.sin(t) * r + T.r, p.z + l[2] * x], [l[0] * Math.cos(t), Math.sin(t), l[2] * Math.cos(t)], c]); } }
      const id = R.map(r => G.v(r[0], r[1], r[2])); if (an) for (let k = 0; k < id.length - 1; k++) T.k === 1 ? G.i.push(an[k], id[k], id[k + 1], an[k], id[k + 1], an[k + 1]) : G.i.push(an[k], id[k + 1], id[k], an[k], an[k + 1], id[k + 1]); an = id;
      const cada = Math.round((T.k === 2 ? 5 : 6) / (L / n)), hg = y - M.H(p.x, p.z); if (i % cada === 0 && hg > .9) for (const x of T.r > 2 ? [-T.r * .4, T.r * .4] : [0]) { const X = p.x + l[0] * x, Z = p.z + l[2] * x; G.barra([X, M.H(X, Z) - .2, Z], [X, y - .05, Z], .13, gris, cerca ? 7 : 4); }
    }
    if (T.k === 2) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], d = uni([b.x - a.x, 0, b.z - a.z]), l = [-d[2] * s, 0, d[0] * s], o = T.r / 2, A = [a.x + l[0] * o, 0, a.z + l[2] * o], B = [b.x + l[0] * o, 0, b.z + l[2] * o], id = [[A, Y(i) - .25], [B, Y(i + 1) - .25], [B, Y(i + 1) + .3], [A, Y(i) + .3]].map(([v, y]) => G.v([v[0], y, v[2]], l, mul3(c, .9))); G.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); }
  }
  for (const W of TB.w) { // torre de salida con escalera
    if (W.x > 2500 !== lado) continue; const g = M.H(W.x, W.z), a = W.a / 2 * .8, y = g + W.h, c = W.c ? mad : gris; for (const i of [-1, 1]) for (const j of [-1, 1]) G.barra([W.x + i * a, g - .4, W.z + j * a], [W.x + i * a, y + 3, W.z + j * a], .2, c, cerca ? 6 : 4);
    for (let h = 0; h <= W.h; h += W.h / Math.round(W.h / 3.4)) { const e = h + .001 >= W.h ? 1 : .55; if (h > .5) for (const i of [-1, 1]) { G.barra([W.x - a, g + h, W.z + i * a], [W.x + a, g + h, W.z + i * a], .11, c, 4); G.barra([W.x + i * a, g + h, W.z - a], [W.x + i * a, g + h, W.z + a], .11, c, 4); if (cerca) { G.barra([W.x - a, g + h + 1.05, W.z + i * a], [W.x + a, g + h + 1.05, W.z + i * a], .05, c, 4); G.barra([W.x + i * a, g + h + 1.05, W.z - a], [W.x + i * a, g + h + 1.05, W.z + a], .05, c, 4); } }
      if (h > .5) { const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => G.v([W.x + i * a * (e === 1 ? 1 : 1), g + h, W.z + j * a * e], [0, 1, 0], mul3(c, .85))); G.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); const k = W.h / Math.round(W.h / 3.4), s = Math.round(h / k) % 2 ? 1 : -1; for (const q of [-.6, .6]) G.barra([W.x - s * a * .9, g + h - k, W.z + a * .8 + q * .8], [W.x + s * a * .9, g + h, W.z + a * .8 + q * .8], .09, c, 4); if (cerca) for (let u = .05; u < 1; u += .055) G.barra([W.x + s * a * .9 * (2 * u - 1), g + h - k + k * u, W.z + a * .8 - .48], [W.x + s * a * .9 * (2 * u - 1), g + h - k + k * u, W.z + a * .8 + .48], .07, c, 4); } }
    const n = 8, top = [W.x, y + 5, W.z]; for (let i = 0; i < n; i++) { const p = [i, i + 1].map(k => { const t = (k + .5) / n * Math.PI * 2; return [W.x + Math.cos(t) * a * 1.75, y + 2.9, W.z + Math.sin(t) * a * 1.75]; }), t = (i + 1) / n * Math.PI * 2, nn = [Math.cos(t) * .6, .8, Math.sin(t) * .6], cc = W.c ? mul3(paja, i % 2 ? 1 : .88) : C(i % 2 ? '#f1ede2' : '#2f7fd0'); G.i.push(G.v(p[0], nn, cc), G.v(p[1], nn, cc), G.v(top, nn, cc)); }
  }
}
const mul3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const TORRES = [{ x: 1594.8, z: -1487, H: 104, R: 4.2, c: '#a8553a', g: '#d9a441', n: 5, k: '#7b2f22', per: 74, off: 0 }, { x: 878.4, z: -941, H: 53, R: 3, c: '#c9ccd0', g: '#c4202a', n: 4, k: '#c4202a', per: 46, off: 11, up: 1 }, { x: 888, z: -944.4, H: 53, R: 3, c: '#c9ccd0', g: '#c4202a', n: 4, k: '#c4202a', per: 46, off: 31 }];

function alturaTorre(T, i, tm) {
  const p = (((tm + T.off + (T.n === 5 ? i * 13 : 0)) % T.per + T.per) % T.per) / T.per, A = T.H - 7; let h = 0;
  if (T.up) h = p > .35 && p < .4 ? A * Math.sin((p - .35) / .05 * Math.PI / 2) : p >= .4 && p < .75 ? A * (.55 + .45 * Math.cos((p - .4) / .35 * Math.PI * 5)) * (1 - (p - .4) / .35) : 0; else if (p > .3 && p < .68) h = A * (p - .3) / .38; else if (p >= .68 && p < .78) h = A; else if (p >= .78 && p < .84) { const q = (p - .78) / .06; h = A * (1 - q * q * (2 - q)); }
  return h;
}
const NOMBRE = ['Hurakan Condor', 'Thrill Towers', 'Thrill Towers'];
function cartel(texto) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#17233f'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#f7c21e'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 118); g.textAlign = 'center';
  g.fillStyle = '#fff'; g.font = '900 54px system-ui,sans-serif'; g.fillText(texto, 256, 66, 480); g.fillStyle = '#f7c21e'; g.font = '800 34px system-ui,sans-serif'; g.fillText('▼ SUBE AQUÍ ▼', 256, 110);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(8, 2, 1); return s;
}

// celdas de 4 m por las que pasa una via: ahi no se plantan arboles
export function pasoRusas() {
  const S = new Set(), pon = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) S.add((Math.floor(x / 3) + a) * 100003 + Math.floor(z / 3) + b); }, L = Object.values(PL).map(f => { const r = []; for (let i = 0; i < f.length; i += 2) r.push([f[i] / 10, f[i + 1] / 10]); return r; }); for (const T of TB.t) { const r = []; for (let i = 0; i < T.p.length; i += 2) r.push([T.p[i] / 10, T.p[i + 1] / 10]); L.push(r); } L.push([[1093, -828], [866, -905], [858, -880], [1098, -817], [1093, -828]]);
  for (const p of L) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3) || 1; for (let k = 0; k <= n; k++) pon(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); }
  return (x, z) => S.has(Math.floor(x / 3) * 100003 + Math.floor(z / 3));
}
export class Rusas {
  constructor(scene, M, mat, high) {
    this.sc = scene; this.M = M; this.mat = mat; this.high = high; this.V = []; this.on = 0;
    const cab = new THREE.MeshLambertMaterial({ vertexColors: true }); this.cab = cab;
    for (const n of [...Object.keys(DEF), 'Red Force']) { const D = DEF[n] || { c: '#4c4f55', s: '#c4202a', u: .9, vc: ['#c4202a', '#1d1f22'], n: 4, H: 112, torre: 1 }, f = n === 'Red Force' ? [9700, -8600] : PL[n]; let x = 0, z = 0; for (let i = 0; i < f.length; i += 2) { x += f[i] / 10; z += f[i + 1] / 10; } const k = f.length / 2; this.V.push({ n, D, x: x / k, z: z / k }); }
    this.V.push({ torres: 1, x: 1240, z: -1210 }, { agua: 1, x: 3050, z: 400, lado: true }, { agua: 1, x: 1140, z: -1370, lado: false });
  }
  hacer(v, cerca) {
    const G = new Geo(); if (v.agua) toboganes(G, this.M, cerca, v.lado); else if (v.torres) for (const t of TORRES) torre(G, this.M, t.x, t.z, t.H, t.R, t.c, t.g, t.n, cerca);
    else { v.O ||= traza(v.n, v.D, this.M); estructura(G, v.O, v.D, this.M, cerca); if (v.D.torre) { torreRoja(G, this.M, cerca); for (let i = 6; i < v.O.N; i += 9) { const p = v.O.p[i], g = this.M.H(p[0], p[2]); if (p[1] - g < 5) for (const l of [-.9, .9]) G.barra(add([p[0], g - .3, p[2]], v.O.l[i], l), add([p[0], p[1] - .7, p[2]], v.O.l[i], l * .4), .18, C('#c4202a'), 5); } } }
    const m = G.malla(this.mat, cerca && this.high); this.sc.add(m); return m;
  }
  coche(v) { // coche del tren: chasis, butacas y viajeros
    const G = new Geo(), a = C(v.D.vc[0]), b = C(v.D.vc[1]), k = C('#22252a'), caja = (x0, x1, y0, y1, z0, z1, c) => { for (const [n, q] of [[[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]], [[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]], [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]], [[0, 0, 1], [[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]]], [[0, 0, -1], [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]]]) { const i = q.map(p => G.v(p, n, c)); G.i.push(i[0], i[1], i[2], i[0], i[2], i[3]); } };
    caja(-.75, .75, .1, .45, -1.15, 1.15, k); for (const s of [-1, 1]) caja(s * .75 - .06, s * .75 + .06, .3, .85, -1.15, 1.15, a); caja(-.8, .8, .3, .7, 1.1, 1.22, b); const ropa = ['#3b6ea5', '#c9503c', '#e3d9c4', '#4a7a4f'].map(C), piel = ['#c99b78', '#8a5a3c', '#e0b796', '#5e3d2a'].map(C); let i = 0;
    for (const z of [-.75, .4]) for (const x of [-.38, .38]) { // butaca, tronco, cabeza y brazos en alto
      caja(x - .24, x + .24, .45, 1.2, z - .3, z - .18, a); const r = ropa[i], c = piel[i], h = i++ % 2; G.barra([x, .5, z], [x, 1.02, z - .03], .15, r, 8, .19); G.barra([x, 1.02, z - .03], [x, 1.1, z - .03], .19, r, 8, .07); G.barra([x, 1.1, z - .02], [x, 1.2, z - .02], .07, c, 6, .1); G.barra([x, 1.2, z - .02], [x, 1.3, z - .02], .1, c, 8, .105); G.barra([x, 1.28, z - .03], [x, 1.37, z - .03], .115, k, 8, .05);
      for (const l of [-1, 1]) { const e = h ? [x + l * .27, 1.35, z + .08] : [x + l * .22, .78, z + .22], w = h ? [x + l * .24, 1.62, z + .1] : [x + l * .1, .8, z + .42]; G.barra([x + l * .19, 1, z], e, .055, r, 5, .045); G.barra(e, w, .042, c, 5, .035); } G.barra([x, .55, z + .05], [x, .55, z + .45], .13, C('#2b3a52'), 6, .1);
    }
    const m = new THREE.InstancedMesh(G.malla(this.cab, false).geometry, this.cab, v.D.n * (v.O.L > 500 ? 2 : 1)); m.frustumCulled = false; m.castShadow = this.high; this.sc.add(m); return m;
  }
  // posicion a lo largo de la via segun la hora: igual para todos los jugadores
  enVia(O, t) { t = ((t % O.per) + O.per) % O.per; if (t >= O.T[O.N]) return O.N - .001; let a = 0, b = O.N; while (b - a > 1) { const m = a + b >> 1; O.T[m] <= t ? a = m : b = m; } return a + (t - O.T[a]) / (O.T[b] - O.T[a]); }
  pose(O, s, m, alt = .1) { s = ((s % O.N) + O.N) % O.N; const i = Math.floor(s), j = (i + 1) % O.N, f = s - i, L = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], t = uni(L(O.t[i], O.t[j])), u = L(O.u[i], O.u[j]), l = uni(cru(u, t)), w = cru(t, l), p = add(L(O.p[i], O.p[j]), w, alt); m.set(l[0], w[0], t[0], p[0], l[1], w[1], t[1], p[1], l[2], w[2], t[2], p[2], 0, 0, 0, 1); return m; }
  carteles(px, pz) {
    this.C ||= [];
    const ver = (i, n, x, y, z) => { const d = Math.hypot(px - x, pz - z), c = this.C[i]; if (d < 220 && !c) { const s = this.C[i] = cartel(n); s.position.set(x, y, z); this.sc.add(s); } else if (c) c.visible = d < 220; };
    this.V.forEach((v, i) => { if (v.O) { const p = v.O.p[0]; ver(i, v.n.split(' - ')[0], p[0], p[1] + 5, p[2]); } });
    TORRES.forEach((T, i) => ver(20 + i, NOMBRE[i], T.x, this.M.H(T.x, T.z) + 7, T.z + T.R + 1));
  }
  update(px, pz, tm) {
    this.carteles(px, pz);
    const m = this._m ||= new THREE.Matrix4(); let hecho = false;
    for (const v of this.V) {
      const d = Math.hypot(px - v.x, pz - v.z), R = v.n === 'Shambhala' ? 260 : v.torres ? 480 : 170, cerca = d < R + 190, lejos = d < (v.agua ? 1100 : 2400);
      if (cerca && !v.a && !hecho) { v.a = this.hacer(v, true); hecho = true; } if (!cerca && lejos && !v.b && !hecho) { v.b = this.hacer(v, false); hecho = true; }
      if (v.a && d > R + 700) { this.sc.remove(v.a); v.a.geometry.dispose(); v.a = null; } if (v.a) v.a.visible = cerca; if (v.b) v.b.visible = lejos && !(cerca && v.a);
      const mueve = d < R + 500 && (v.a || v.b); if (v.tr) v.tr.visible = !!mueve; if (!mueve || v.agua) continue;
      if (v.torres) { if (!v.tr) v.tr = this.gondolas(); this.sube(v.tr, tm, m); continue; }
      v.tr ||= this.coche(v); const O = v.O, n = v.D.n, q = v.tr.count / n; for (let k = 0; k < q; k++) { const s = this.enVia(O, tm - (v.off || 0) + O.per * k / q); for (let i = 0; i < n; i++) v.tr.setMatrixAt(k * n + i, this.pose(O, s - i * 2.7, m)); } v.tr.instanceMatrix.needsUpdate = true;
    }
  }
  // estacion mas cercana a pie, viaje en primera persona y datos de la via
  cerca(x, z, r = 34) {
    let b = null, m = r; for (const v of this.V) if (v.O) { const p = v.O.p[0], d = Math.hypot(p[0] - x, p[2] - z); if (d < m) { m = d; b = v; } }
    TORRES.forEach((T, i) => { const d = Math.hypot(T.x - x, T.z - z); if (d < Math.min(m, 24)) { m = d; b = { n: NOMBRE[i], T }; } });
    return b;
  }
  sube1(v, tm) {
    if (v.T) { v.T.off = (((v.T.up ? .33 : .29) * v.T.per - tm) % v.T.per + v.T.per) % v.T.per; return { v, t0: tm }; } // arranca nada mas sentarse
    v.off = tm - 0.01; return { v, t0: tm };
  }
  // el que va en la torre mira hacia fuera desde su asiento; v es la velocidad de subida o de caida
  viajeTorre(r, tm, m) {
    const T = r.v.T, h = alturaTorre(T, 0, tm), y0 = this.M.H(T.x, T.z), rad = T.R * .55 + 1.45;
    if (tm - r.t0 > (T.up ? .45 : .6) * T.per) return null;
    const C = new THREE.Vector3(1, 0, 0), B = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3().crossVectors(B, C);
    m.makeBasis(A, B, C).setPosition(T.x + rad, y0 + 3 + h, T.z);
    const v = Math.abs(h - (r.h ?? h)) / Math.max(.016, tm - (r.tm ?? tm)); r.h = h; r.tm = tm;
    return { s: 0, v: Math.min(35, v), f: 0 };
  }
  viaje(r, tm, m) { if (r.v.T) return this.viajeTorre(r, tm, m); const O = r.v.O, t = tm - r.t0; if (t >= O.T[O.N]) return null; const s = this.enVia(O, t); this.pose(O, s + .95, m, 1.3); return { s, v: O.v[Math.floor(s) % O.N], f: t / O.T[O.N] }; }
  gondolas() { const G = new Geo(), k = C('#23262b'), N = TORRES.reduce((a, t) => a + t.n, 0); G.barra([-2, .2, 0], [2, .2, 0], .35, C('#ffffff'), 6); for (let i = 0; i < 4; i++) { const x = -1.5 + i; G.barra([x, -.6, .35], [x, .9, .35], .26, k, 5); G.barra([x, -.3, .6], [x, .45, .6], .2, C(['#3b6ea5', '#c9503c', '#e3d9c4', '#4a7a4f'][i]), 5); G.barra([x, .5, .6], [x, .78, .6], .12, C('#c99b78'), 5); } const m = new THREE.InstancedMesh(G.malla(this.cab, false).geometry, this.cab, N); let j = 0; for (const t of TORRES) for (let i = 0; i < t.n; i++) m.setColorAt(j++, new THREE.Color(t.k)); m.frustumCulled = false; this.sc.add(m); return m; }
  sube(I, tm, m) { let j = 0; const e = this._e ||= new THREE.Euler(); for (const T of TORRES) { const y0 = this.M.H(T.x, T.z); for (let i = 0; i < T.n; i++) { const h = alturaTorre(T, i, tm);
    const a = i / T.n * Math.PI * 2, r = T.R * .55 + 1.05; e.set(0, Math.PI / 2 - a, 0); m.makeRotationFromEuler(e); m.setPosition(T.x + Math.cos(a) * r, y0 + 2 + h, T.z + Math.sin(a) * r); I.setMatrixAt(j++, m); } } I.instanceMatrix.needsUpdate = true; }
}
