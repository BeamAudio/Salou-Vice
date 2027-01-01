// Saca del mapa del juego el trozo de Salou que dibuja el motor: calzadas y plantas de edificios con su altura.
// Uso: node tools/motor/calle.mjs <salida.json>
import fs from 'node:fs';
import { loadMap, RAIL } from '../../src/map.js';
import { b91 } from '../b91.mjs';
import { MUROS, AUTORES } from '../../src/fotos_datos.js';
import { FOTOS } from '../../src/fotofachada.js';

const dato = f => b91(fs.readFileSync(new URL(`../../data/${f}.bin.gz`, import.meta.url)));
const M = await loadMap(dato('map'), {});
const centro = [545, 390], R = 170, r2 = v => Math.round(v * 100) / 100;
// la calle con nombre mas cercana al centro: la camara empieza en ella y mira a lo largo
const cerca = M.nearRoad(centro[0], centro[1], 80, e => e.cls >= 3 && e.cls <= 6 && e.len > 60);
const [cx, cz] = [cerca.x, cerca.z];
const calles = [];
for (const e of M.E) {
  if (e.cls === RAIL || e.cls >= 10 && e.cls !== 11) continue;
  const p = []; let dentro = false;
  for (let k = 0; k < e.np; k++) { const x = e.p[2 * k] - cx, z = e.p[2 * k + 1] - cz; p.push(r2(x), r2(z)); if (Math.hypot(x, z) < R) dentro = true; }
  if (dentro) calles.push({ hw: r2(e.hw), cls: e.cls, p });
}
// estilo de cada fachada segun la foto real de su pared (Mapillary, CC BY-SA 4.0): solo se guarda el color dominante
const B = M.bld, edificios = [];
let fotos = 0;
for (let i = 0; i < B.N; i++) {
  const a = B.off[i], b = B.off[i + 1]; if (b - a < 3 || Math.hypot(B.xy[2 * a] - cx, B.xy[2 * a + 1] - cz) > R + 40) continue;
  const alto = M.bTop(i) - M.H(B.xy[2 * a], B.xy[2 * a + 1]); if (!(alto > 2.4)) continue;
  const p = []; for (let k = a; k < b; k++) p.push(r2(B.xy[2 * k] - cx), r2(B.xy[2 * k + 1] - cz));
  const e = { alto: r2(alto), p };
  const muros = MUROS.filter(m => m[0] === i).map(([, k, h, x, y, w, t]) => [k, h, x, y, w, t]);
  if (muros.length) { e.f = muros; e.tope = r2(B.b[i] / 4 - 1); fotos += muros.length; }
  const m = FOTOS.findIndex(f => f.b.includes(i));
  if (m >= 0) { const f = FOTOS[m]; e.mod = { n: m, F: f.F, A: [r2(f.A[0] - cx), r2(f.A[1] - cz)], vano: f.vano, alto: f.alto }; fotos++; }
  edificios.push(e);
}
const rumbo = Math.atan2(cerca.dx, cerca.dz);
fs.writeFileSync(process.argv[2], JSON.stringify({ nombre: M.names[cerca.e.name] || 'Salou', radio: R, rumbo: r2(rumbo), autores: AUTORES, calles, edificios }));
console.log(M.names[cerca.e.name], 'calles', calles.length, 'edificios', edificios.length, 'ancho', cerca.e.hw * 2, 'paredes con foto', fotos);
