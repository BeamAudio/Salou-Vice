// Vallas, muros bajos, setos y barandillas que de verdad paran: tramos rectos en una rejilla de 16 m.
const L = 16, clave = (x, z) => Math.floor(x / L) * 100003 + Math.floor(z / L);
export class Cercas {
  constructor() { this.R = new Map(); this.n = 0; }
  // tramo de a a b ([x, z]), con cota de pie, altura y grosor. firme: no se abre aunque pase otra calle (el pretil de un puente)
  pon(a, b, y, h, w = .2, firme = false) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .1) return;
    const s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], y, h, w: w / 2, l, id: this.n++, firme }, v = new Set();
    for (let d = 0; ; d += 4) { const t = Math.min(1, d / l), k = clave(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (!v.has(k)) { v.add(k); let q = this.R.get(k); if (!q) this.R.set(k, q = []); q.push(s); } if (t === 1) break; }
  }
  *cerca(x, z, r) { const v = new Set(); for (let i = Math.floor((x - r) / L); i <= Math.floor((x + r) / L); i++) for (let j = Math.floor((z - r) / L); j <= Math.floor((z + r) / L); j++) for (const s of this.R.get(i * 100003 + j) || []) if (!v.has(s)) { v.add(s); yield s; } }
  // aparta a q = {x, y, z} de radio r; por encima de la valla se pasa
  choca(q, r, libre) {
    let t = false; const y = q.y ?? 0;
    for (const s of this.cerca(q.x, q.z, r + 1)) {
      if (y > s.y + s.h - .12 || y < s.y - (s.firme ? .9 : 2.2)) continue;
      const ux = (s.bx - s.ax) / s.l, uz = (s.bz - s.az) / s.l, d = Math.max(0, Math.min(s.l, (q.x - s.ax) * ux + (q.z - s.az) * uz)), px = s.ax + ux * d, pz = s.az + uz * d, dx = q.x - px, dz = q.z - pz, e = Math.hypot(dx, dz), R = r + s.w;
      if (e >= R || !s.firme && libre?.(px, pz)) continue;
      if (e > .01) { q.x = px + dx / e * R; q.z = pz + dz / e * R; } else { q.x = px - uz * R; q.z = pz + ux * R; } t = true;
    }
    return t;
  }
}
