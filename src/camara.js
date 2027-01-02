// Hasta donde puede alejarse la camara sin meterse en nada: fachadas, vallas y muros, coches, troncos, rocas y el terreno.
import { MEDIDA } from './fisica/subirse.js';
const ALTO = { van: 2.25, suv: 1.75, bus: 3.3, tramc: 3.4, sport: 1.25, moto: 1.1, vespa: 1.1, bici: 1.1, patin: 1.1 };
// corte de un rayo con una caja girada (en planta) y de alto y0..y1; devuelve la distancia o Infinity
export function cajaRayo(ox, oy, oz, dx, dy, dz, x, z, h, ax, az, y0, y1) {
  const c = Math.cos(h), s = Math.sin(h), px = ox - x, pz = oz - z, a = [px * c - pz * s, oy, px * s + pz * c], d = [dx * c - dz * s, dy, dx * s + dz * c], lo = [-ax, y0, -az], hi = [ax, y1, az]; let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-7) { if (a[i] < lo[i] || a[i] > hi[i]) return Infinity; continue; } let u = (lo[i] - a[i]) / d[i], v = (hi[i] - a[i]) / d[i]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return Infinity; }
  return t0 > 0 ? t0 : Infinity; // empezar dentro no cuenta
}
// o: de donde mira (cabeza o coche); d: direccion unitaria hacia la camara; max: distancia deseada
export function alcance({ M, W, sim }, o, d, max, { propio = null, aPie = true, enTram = false, r = .28 } = {}) {
  let t = max; const baja = v => { if (v - r < t) t = v - r; };
  // edificios y terreno: se avanza en pasos cortos
  const paso = enTram ? .45 : .3;
  for (let s = paso; s <= t + r; s += paso) {
    const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (M.H(x, z) + .22 > y && M.H(x, z) > -.2) { baja(s); break; }
    let dentro = false; for (const [ex, ez] of [[0, 0], [r * .8, 0], [-r * .8, 0], [0, r * .8], [0, -r * .8]]) { const i = M.inBuilding(x + ex, z + ez); if (i >= 0 && y < M.bTop(i) + .35) { dentro = true; break; } } if (dentro) { baja(s); break; }
  }
  const cerca = (x, z, m) => Math.abs(x - o.x) < t + m && Math.abs(z - o.z) < t + m;
  const coche = (x, z, h, tipo, y) => { if (!cerca(x, z, 7)) return; const [ax, az] = MEDIDA[tipo] || (tipo === 'bus' ? [1.3, 6] : [.95, 2.3]); baja(cajaRayo(o.x, o.y, o.z, d.x, d.y, d.z, x, z, h, ax, az, y - .2, y + (ALTO[tipo] || 1.5))); };
  if (!enTram) {
    for (const v of sim.traffic) if (v !== propio) coche(v.x, v.z, v.h, v.type, v.mesh.position.y); for (const v of sim.loose) if (v !== propio && v.kind === 'car') coche(v.x, v.z, v.h, v.type, v.mesh.position.y); for (const { q, mesh } of sim.ajenos?.values() || []) if (mesh && mesh !== propio?.mesh && q.m === 1) coche(q.x, q.z, q.h, q.vt, q.y);
  }
  for (const ch of W.near(o.x, o.z)) {
    if (!enTram) for (const q of ch.parked) coche(q.x, q.z, q.h, q.type, q.y ?? M.H(q.x, q.z));
    // troncos, postes y rocas: redondos. En coche o tranvia, a los postes y catenarias finos no se les hace caso para evitar tirones
    for (const [x, z, R] of ch.solids) { if ((enTram ? R < .95 : !aPie && R < .45) || !cerca(x, z, 2)) continue; const px = o.x - x, pz = o.z - z, a = d.x * d.x + d.z * d.z, b = px * d.x + pz * d.z, c = px * px + pz * pz - (R + .05) ** 2, q = b * b - a * c; if (q < 0 || c < 0 || a < 1e-6) continue; const s = (-b - Math.sqrt(q)) / a; if (s > 0 && s < t + r) { const y = o.y + d.y * s - M.H(x, z); if (y < (R > .9 ? R * 1.5 : R < .2 ? 1.3 : 2.6)) baja(s); } }
    if (!enTram && ch.cercas) for (const w of ch.cercas.cerca(o.x + d.x * t * .5, o.z + d.z * t * .5, t * .5 + 1)) { const ex = w.bx - w.ax, ez = w.bz - w.az, den = d.x * ez - d.z * ex; if (Math.abs(den) < 1e-6) continue; const qx = w.ax - o.x, qz = w.az - o.z, s = (qx * ez - qz * ex) / den, u = (qx * d.z - qz * d.x) / den; if (s > .05 && u > -.02 && u < 1.02 && o.y + d.y * s < w.y + w.h + .1 && w.h > .7) baja(s - w.w); }
  }
  return Math.max(enTram ? 3.2 : .35, t);
}
// se acerca al momento, pero se aleja despacio: sin tirones al pasar junto a una esquina (en tranvia suaviza ambos sentidos)
export const ajusta = (antes, quiere, dt, suave = false) => {
  if (suave) return antes + (quiere - antes) * Math.min(1, dt * (quiere < antes ? 8.5 : 3.2));
  return quiere < antes ? quiere : antes + (quiere - antes) * Math.min(1, dt * 3.2);
};
