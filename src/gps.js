// GPS: calcula por el grafo real de calles la ruta de un punto a otro de la region y va diciendo por donde girar
import * as THREE from 'three';
const VEL = [31, 27, 22, 17, 14, 12, 9, 7, 5];   // velocidad media por tipo de via, m/s
const dif = (a, b) => { let d = (a - b) % 6.28318530718; if (d > Math.PI) d -= 6.28318530718; if (d < -Math.PI) d += 6.28318530718; return d; };
class Monton { constructor() { this.a = []; } get n() { return this.a.length; }
  mete(k, v) { const a = this.a; let i = a.push([k, v]) - 1; while (i) { const p = i - 1 >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  saca() { const a = this.a, r = a[0], u = a.pop(); if (a.length) { a[0] = u; let i = 0; for (;;) { let m = i, l = 2 * i + 1; if (l < a.length && a[l][0] < a[m][0]) m = l; if (++l < a.length && a[l][0] < a[m][0]) m = l; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return r; } }
export const coche = e => e.cls < 9;
export class Gps {
  constructor(M, scene) {
    this.M = M; this.dest = null; this.ruta = null; this.fuera = 0; this.pos = new Map(); this.red = new Map(); let raiz;
    for (const e of M.E) if (coche(e)) { this.pos.set(e.a, [e.p[0], e.p[1]]); this.pos.set(e.b, [e.p[2 * e.np - 2], e.p[2 * e.np - 1]]); }
    // red principal: el destino siempre cae en una calle a la que se puede llegar
    const vis = new Map(); let mejor = 0; for (const n of this.pos.keys()) { if (vis.has(n)) continue; const c = [n]; vis.set(n, n); let m = 0; while (c.length) { const u = c.pop(); m++; for (const e of M.nodes.get(u)) if (coche(e)) for (const v of [e.a, e.b]) if (!vis.has(v)) { vis.set(v, n); c.push(v); } } if (m > mejor) { mejor = m; raiz = n; } }
    this.util = e => coche(e) && vis.get(e.a) === raiz;
    // columna de luz en el destino
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,214,60,0)'); gr.addColorStop(1, 'rgba(255,214,60,.75)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
    this.faro = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 26, 24, 1, true), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.faro.visible = false; scene.add(this.faro);
  }
  cerca(x, z) { for (const r of [30, 90, 250, 700, 2000]) { const q = this.M.nearRoad(x, z, r, this.util); if (q) return q; } return null; }
  pon(x, z, nombre, desde) {
    const q = this.cerca(x, z); if (!q) return null; if (!nombre) nombre = this.M.names[q.e.name] || 'Destino';
    this.dest = { x: q.x, z: q.z, q, nombre }; this.faro.visible = true; this.faro.position.set(q.x, this.M.H(q.x, q.z) + 13, q.z); return this.calcula(desde.x, desde.z, desde.h);
  }
  quita() { this.dest = this.ruta = null; this.faro.visible = false; }
  calcula(x, z, h) {
    const M = this.M, A = this.cerca(x, z), B = this.dest.q; this.ruta = null; if (!A) return null;
    const v = e => VEL[e.cls], D = new Map(), P = new Map(), Q = new Monton(), H = n => { const p = this.pos.get(n); return Math.hypot(p[0] - B.x, p[1] - B.z) / 31; };
    const abre = (n, d, w) => { if (d < (D.get(n) ?? 1e18)) { D.set(n, d); P.set(n, w); Q.mete(d + H(n), n); } };
    const giro = (dx, dz) => h === undefined ? 0 : Math.sin(h) * dx + Math.cos(h) * dz < -.3 ? 9 : 0;  // mejor no empezar con un cambio de sentido
    abre(A.e.b, (A.e.len - A.s) / v(A.e) + giro(A.dx, A.dz), { e: A.e, s0: A.s, s1: A.e.len }); abre(A.e.a, A.s / v(A.e) * (A.e.one && !this.libre ? 6 : 1) + giro(-A.dx, -A.dz), { e: A.e, s0: A.s, s1: 0 });
    let fin = 1e18, ult = null; if (A.e === B.e) { fin = Math.abs(B.s - A.s) / v(A.e) * (A.e.one && !this.libre && B.s < A.s ? 6 : 1); ult = { e: A.e, s0: A.s, s1: B.s }; }
    while (Q.n) {
      const [f, n] = Q.saca(), d = D.get(n); if (f >= fin) break; if (f > d + H(n) + 1e-6) continue;
      if (n === B.e.a || n === B.e.b) for (const [m, s] of [[B.e.a, 0], [B.e.b, B.e.len]]) if (m === n) { const t = d + Math.abs(B.s - s) / v(B.e) * (B.e.one && !this.libre && s > B.s ? 6 : 1); if (t < fin) { fin = t; ult = { e: B.e, s0: s, s1: B.s, n }; } }
      for (const e of M.nodes.get(n)) if (coche(e)) { const c = e.len / v(e) + .8; if (e.a === n) abre(e.b, d + c, { e, s0: 0, s1: e.len, n }); if (e.b === n) abre(e.a, d + c * (e.one && !this.libre ? 6 : 1), { e, s0: e.len, s1: 0, n }); }
    }
    if (!ult) return null; const L = []; for (let w = ult; w; w = w.n !== undefined ? P.get(w.n) : null) { L.push(w); if (L.length > 4000) break; } L.reverse();
    const xy = [], cum = [], giros = []; let tot = 0; const mete = (x, z) => { const k = xy.length; if (k) { const l = Math.hypot(x - xy[k - 2], z - xy[k - 1]); if (l < .05) return; tot += l; } xy.push(x, z); cum.push(tot); };
    const dir = (w, s, lado) => { const u = w.s1 > w.s0 ? 1 : -1, a = M.at(w.e, Math.max(0, Math.min(w.e.len, s))), b = M.at(w.e, Math.max(0, Math.min(w.e.len, s + 9 * u * lado))); return lado > 0 ? Math.atan2(b.x - a.x, b.z - a.z) : Math.atan2(a.x - b.x, a.z - b.z); };
    L.forEach((w, i) => {
      if (i) { const p = L[i - 1], g = dif(dir(w, w.s0, 1), dir(p, p.s1, -1)), ram = M.nodes.get(w.n).filter(coche).length; if (ram > 2 && Math.abs(g) > .55 || Math.abs(g) > 1.2) giros.push({ d: tot, g, calle: M.names[w.e.name] || '' }); }
      const { e, s0, s1 } = w, q = M.at(e, s0), r = M.at(e, s1); mete(q.x, q.z); if (s1 > s0) { for (let k = 1; k < e.np - 1; k++) if (e.cum[k] > s0 && e.cum[k] < s1) mete(e.p[2 * k], e.p[2 * k + 1]); } else for (let k = e.np - 2; k > 0; k--) if (e.cum[k] < s0 && e.cum[k] > s1) mete(e.p[2 * k], e.p[2 * k + 1]); mete(r.x, r.z);
    });
    if (cum.length < 2) { mete(B.x + .2, B.z + .2); if (cum.length < 2) return null; }
    this.k = 0; this.fuera = 0; return this.ruta = { xy, cum, giros, largo: tot, seg: fin, tramos: L };
  }
  // cada pocas decimas: donde estoy de la ruta, cuanto falta y cual es el siguiente giro
  paso(p, dt) {
    const R = this.ruta, d = this.dest; if (!d) return null; const recto = Math.hypot(d.x - p.x, d.z - p.z); if (recto < 16) return { fin: d.nombre };
    if (p.mode === 'plane' || p.mode === 'boat') return { recto, nombre: d.nombre, g: dif(Math.atan2(d.x - p.x, d.z - p.z), p.h) };
    this.esp = Math.max(0, (this.esp || 0) - dt); if (!R) { if (!this.esp) { this.esp = 3; this.calcula(p.x, p.z, p.h); } return { recto, nombre: d.nombre, g: 0 }; }
    let bd = 1e18, bs = 0, bk = this.k; const n = R.cum.length - 1; for (let k = Math.max(0, this.k - 4); k < Math.min(n, this.k + 60); k++) { const ax = R.xy[2 * k], az = R.xy[2 * k + 1], dx = R.xy[2 * k + 2] - ax, dz = R.xy[2 * k + 3] - az, l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l)), q = Math.hypot(p.x - ax - dx * t, p.z - az - dz * t); if (q < bd - .01) { bd = q; bk = k; bs = R.cum[k] + Math.sqrt(l) * t; } }
    if (bd > 38) { this.fuera += dt; if (this.fuera > 1.6 && !this.esp) { this.esp = 3; this.calcula(p.x, p.z, p.mode === 'foot' ? undefined : p.h); return { recto, nombre: d.nombre, g: 0, nueva: 1 }; } } else { this.fuera = 0; this.k = bk; this.s = bs; }
    const s = this.s || 0, gi = R.giros.find(q => q.d > s - 3); return { queda: R.largo - s, seg: R.seg * (1 - s / R.largo), nombre: d.nombre, giro: gi ? { a: Math.max(0, gi.d - s), g: gi.g, calle: gi.calle } : null };
  }
  traza(g, w, color, borde) { const R = this.ruta; if (!R) return; g.beginPath(); g.moveTo(R.xy[0], R.xy[1]); for (let i = 1; i < R.cum.length; i++) g.lineTo(R.xy[2 * i], R.xy[2 * i + 1]); g.lineJoin = g.lineCap = 'round'; if (borde) { g.strokeStyle = borde; g.lineWidth = w * 1.6; g.stroke(); } g.strokeStyle = color; g.lineWidth = w; g.stroke(); }
}
export const metros = m => m >= 950 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : (m > 100 ? Math.round(m / 50) * 50 : Math.round(m / 10) * 10) + ' m';
