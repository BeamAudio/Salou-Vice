// Datos del pueblo (lineas de bus, tranvia, restaurantes y discotecas): van comprimidos en la pagina
import { gunzipSync } from 'fflate';
import { bytes } from './bin.js';
export const PUEBLO = JSON.parse(new TextDecoder().decode(gunzipSync(bytes(document.getElementById('pueblo').textContent))));
export const reloj = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };
export const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');

// linea quebrada con distancia acumulada
export class Camino {
  constructor(xz) {
    this.p = xz; const n = this.n = xz.length / 2; this.cum = new Float32Array(n);
    for (let i = 1; i < n; i++) this.cum[i] = this.cum[i - 1] + Math.hypot(xz[2 * i] - xz[2 * i - 2], xz[2 * i + 1] - xz[2 * i - 1]);
    this.L = this.cum[n - 1];
  }
  en(s) {
    const c = this.cum, p = this.p; s = Math.max(0, Math.min(this.L, s)); let a = 0, b = this.n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (c[m] <= s) a = m; else b = m; }
    const L = c[b] - c[a] || 1, t = (s - c[a]) / L, dx = (p[2 * b] - p[2 * a]) / L, dz = (p[2 * b + 1] - p[2 * a + 1]) / L;
    return { x: p[2 * a] + dx * L * t, z: p[2 * a + 1] + dz * L * t, dx, dz };
  }
  // metro del recorrido donde pasa junto a (x, z), a partir de 'desde': la primera pasada cercana, proyectando sobre
  // cada tramo (con los vertices solos una parada quedaba varios metros corrida, o en una pasada posterior)
  busca(x, z, desde = 0) {
    let mejor = 1e9, s = desde;
    for (let i = 1; i < this.n; i++) {
      if (this.cum[i] < desde) continue;
      const ax = this.p[2 * i - 2], az = this.p[2 * i - 1], dx = this.p[2 * i] - ax, dz = this.p[2 * i + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      const q = Math.max(desde, this.cum[i - 1] + (this.cum[i] - this.cum[i - 1]) * t);
      if (d < mejor) { mejor = d; s = q; } else if (mejor < 25 && d > mejor + 60) break;
    }
    return s;
  }
}
export function remuestrea(P, paso) {
  const R = [P[0], P[1]]; let resto = paso;
  for (let i = 2; i < P.length; i += 2) {
    const ax = P[i - 2], az = P[i - 1], L = Math.hypot(P[i] - ax, P[i + 1] - az); let s = resto;
    for (; s < L; s += paso) R.push(ax + (P[i] - ax) * s / L, az + (P[i + 1] - az) * s / L);
    resto = s - L;
  }
  R.push(P[P.length - 2], P[P.length - 1]); return R;
}
export function suaviza(P, veces) {
  for (let v = 0; v < veces; v++) for (let i = 2; i < P.length - 2; i++) P[i] = (P[i - 2] + 2 * P[i] + P[i + 2]) / 4;
  return P;
}
// en que punto de su recorrido esta un servicio: t = minutos desde la salida en cada parada, S = distancia de cada parada
export function enServicio(t, S, seg) {
  const n = t.length; if (seg < 0 || seg > t[n - 1] * 60 + 20) return null;
  let k = 0; while (k < n - 2 && seg >= t[k + 1] * 60) k++;
  const t0 = t[k] * 60, t1 = Math.max(t0 + 20, t[k + 1] * 60), quieto = Math.min(15, (t1 - t0) * .3), u = Math.max(0, Math.min(1, (seg - t0 - quieto) / (t1 - t0 - quieto)));
  return { s: S[k] + (S[k + 1] - S[k]) * u, k, parado: u === 0 || u === 1 };
}
