// Datos del pueblo (lineas de bus, tranvia, restaurantes y discotecas): van comprimidos en la pagina
import { gunzipSync } from 'fflate';
import { bytes } from './bin.js';
export const PUEBLO = JSON.parse(new TextDecoder().decode(gunzipSync(bytes(document.getElementById('pueblo').textContent))));
export const reloj = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };
export const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');

// linea quebrada con distancia acumulada
export { Camino, remuestrea, suaviza } from './world/camino.js';
// en que punto de su recorrido esta un servicio: t = minutos desde la salida en cada parada, S = distancia de cada parada
export function enServicio(t, S, seg) {
  const n = t.length; if (seg < 0 || seg > t[n - 1] * 60 + 20) return null;
  let k = 0; while (k < n - 2 && seg >= t[k + 1] * 60) k++;
  const t0 = t[k] * 60, t1 = Math.max(t0 + 20, t[k + 1] * 60), quieto = Math.min(15, (t1 - t0) * .3), u = Math.max(0, Math.min(1, (seg - t0 - quieto) / (t1 - t0 - quieto)));
  return { s: S[k] + (S[k + 1] - S[k]) * u, k, parado: u === 0 || u === 1 };
}
