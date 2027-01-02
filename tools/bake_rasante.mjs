// Rasante de todas las calles del mapa, calculada una vez: node tools/bake_rasante.mjs  ->  data/rasante.bin.gz
// El terreno son triangulos de 16 m y la calzada va pegada a ellos: cualquier quiebro entre triangulos es un bache. Aqui se
// buscan las alturas de los nodos junto a las calles que minimizan, en todo el mapa a la vez, el cambio de pendiente a lo
// largo de cada calle (en el eje y en los dos bordes) y su inclinacion lateral, sin alejarse del terreno mas de lo necesario.
// Es un problema de minimos cuadrados disperso que se resuelve con gradiente conjugado.
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { cargaMapa, ruta } from '../tests/lib/mapa.mjs';
import { aplanaCalles } from '../src/world/rasante.js';
import { creaPuentes } from '../src/world/puentes.js';
import { borde } from '../src/puerto.js';
import { previo, excluidos } from './rasante_previo.mjs';

// El terreno manda: W0 es cuanto tira cada nodo hacia su cota medida, HOLG los metros que se puede apartar sin que le cueste
// mucho mas, TOPEP lo que llega a pesar un quiebro y WV lo que cuesta que dos nodos vecinos se corrijan distinto (un escalon).
// Con un arraigo flojo salia mas barato levantar el paseo de Salou 12 m que quebrar la calle al pie de una cuesta.
const W0 = .15, TOPEP = 30, HOLG = 1.5, WV = .25;
const M = await cargaMapa(), { tram, puentes } = await previo(M), { X0, Z0, G, gw, gh } = M, base = M.hg.slice();
const { cercaVia, puente } = excluidos(tram, puentes), esPuente = (x, z) => puente.has(Math.round(x / 16) + ',' + Math.round(z / 16));
aplanaCalles(M, (x, z) => cercaVia(x, z, 17) || esPuente(x, z)); // buen punto de partida: perfil suave por la red de calles
const P = creaPuentes(puentes, M, tram), LARGO = 6, PASO = 4, TALUD = 44;

// nodos que se pueden mover: cerca de una calle y fuera del agua, el puerto, la via y el vano de los puentes
const lejos = new Float32Array(gw * gh).fill(1e9), vias = M.E.filter(e => (e.cls < 10 || e.cls === 11) && e.len > 3); // y los paseos peatonales
for (const e of vias) for (let s = 0; s <= e.len; s += 6) { const q = M.at(e, s), ci = Math.round((q.x - X0) / G), cj = Math.round((q.z - Z0) / G); for (let a = ci - 3; a <= ci + 3; a++) for (let b = cj - 3; b <= cj + 3; b++) if (a >= 0 && b >= 0 && a < gw && b < gh) { const k = b * gw + a, d = Math.hypot(X0 + a * G - q.x, Z0 + b * G - q.z) - e.hw; if (d < lejos[k]) lejos[k] = d; } }
const idx = new Int32Array(gw * gh).fill(-1), nodos = [];
for (let k = 0; k < lejos.length; k++) { if (lejos[k] > TALUD) continue; const x = X0 + k % gw * G, z = Z0 + (k / gw | 0) * G; if (base[k] < .6 || M.hg[k] < .6 || borde(x, z) < 34 || cercaVia(x, z, 17)) continue; idx[k] = nodos.length; nodos.push(k); }
const n = nodos.length, y0 = Float64Array.from(nodos, k => M.hg[k]); console.log('nodos', n, 'de', gw * gh);

// H(x, z) es lineal en los nodos: tres pesos
const pesos = (x, z, f, out) => { const fx = (x - X0) / G, fz = (z - Z0) / G, i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * gw + i; if (tx + tz <= 1) { out.push(k, f * (1 - tx - tz), k + 1, f * tx, k + gw, f * tz); } else { out.push(k + gw + 1, f * (tx + tz - 1), k + gw, f * (1 - tx), k + 1, f * (1 - tz)); } };
const ini = [0], col = [], val = [], rhs = [];
const fila = L => { let b = 0, hay = false; for (let i = 0; i < L.length; i += 2) { const v = idx[L[i]]; if (v < 0) b -= M.hg[L[i]] * L[i + 1]; else { col.push(v); val.push(L[i + 1]); hay = true; } } if (!hay) return; ini.push(col.length); rhs.push(b); };
const cabe = q => q.x > X0 + 40 && q.z > Z0 + 40 && q.x < X0 + (gw - 1) * G - 40 && q.z < Z0 + (gh - 1) * G - 40; // hay calles que siguen fuera del terreno
for (const e of vias) for (let s = 0; s <= e.len; s += PASO) {
  const q = M.at(e, s); if (P.eje(e, s) != null || !cabe(q)) continue; const dentro = s >= LARGO && s <= e.len - LARGO, suave = e.cls === 11 ? .6 : [-24, -12, 12, 24].some(d => s + d > 0 && s + d < e.len && P.eje(e, s + d) != null) ? .35 : 1; // el acceso a un puente cede ante lo que pasa por debajo
  // junto a los cruces se sigue recto: lo que hay delante tambien es calzada (o acera) y no debe quebrarse
  for (const o of [0, e.hw, -e.hw]) { const x = q.x + q.mx * o, z = q.z + q.mz * o, a = dentro ? M.at(e, s - LARGO) : null, b = dentro ? M.at(e, s + LARGO) : null, f = (o ? .7 : 1) * suave, L = [];
    const A = a ? [a.x + a.mx * o, a.z + a.mz * o] : [x - q.dx * LARGO, z - q.dz * LARGO], B = b ? [b.x + b.mx * o, b.z + b.mz * o] : [x + q.dx * LARGO, z + q.dz * LARGO];
    pesos(A[0], A[1], f, L); pesos(x, z, -2 * f, L); pesos(B[0], B[1], f, L); fila(L); }
  const L = [], t = .12 * LARGO / e.hw; pesos(q.x + q.mx * e.hw, q.z + q.mz * e.hw, t, L); pesos(q.x - q.mx * e.hw, q.z - q.mz * e.hw, -t, L); fila(L);
}
// arraigo al terreno: muy flojo en la calle y fuerte al borde del talud, para no dejar escalones en las fincas
const llano = k => { const a = k % gw, b = k / gw | 0; let mn = 1e9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = (b + j) * gw + a + i; if (a + i >= 0 && a + i < gw && b + j >= 0 && b + j < gh) mn = Math.min(mn, base[q]); } return mn; };
const ancla = new Float64Array(n);
nodos.forEach((k, v) => { const d = Math.max(0, lejos[k]), mn = llano(k), costa = mn < 3 ? 1 : mn < 8 ? (8 - mn) / 5 : 0, w = ancla[v] = W0 + .9 * Math.min(1, d / TALUD) ** 2 + .5 * costa; col.push(v); val.push(w); ini.push(col.length); rhs.push(w * base[k]); });
// y la correccion tiene que morir poco a poco: dos nodos vecinos no pueden corregirse muy distinto, o sale un escalon
const nAncla = rhs.length;
nodos.forEach((k, v) => { const a = k % gw; for (const j of [a > 0 ? k - 1 : -1, a < gw - 1 ? k + 1 : -1, k - gw, k + gw]) { if (j < 0 || j >= gw * gh || base[j] < .6) continue; const u = idx[j]; if (u >= 0 && j < k) continue; col.push(v); val.push(WV); let b = WV * (base[k] - base[j]); if (u >= 0) { col.push(u); val.push(-WV); } else b += WV * M.hg[j]; ini.push(col.length); rhs.push(b); } });
const m = rhs.length, I = Int32Array.from(ini), C = Int32Array.from(col), V = Float64Array.from(val), r0 = Float64Array.from(rhs); console.log('ecuaciones', m);
const peso = new Float64Array(m).fill(1);
const At = (r, out) => { out.fill(0); for (let i = 0; i < m; i++) { const f = r[i] * peso[i]; if (f) for (let k = I[i]; k < I[i + 1]; k++) out[C[k]] += V[k] * f; } }, A = (x, out) => { for (let i = 0; i < m; i++) { let s = 0; for (let k = I[i]; k < I[i + 1]; k++) s += V[k] * x[C[k]]; out[i] = s; } };
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const x = y0.slice(), Ax = new Float64Array(m), g = new Float64Array(n), Ap = new Float64Array(m), diag = new Float64Array(n);
// los quiebros grandes cuentan mas en cada vuelta: se reparte el error hasta que no queda ninguno que se note
for (let v = 0; v < 5; v++) {
  A(x, Ax); if (v) { for (let i = 0; i < nAncla - n; i++) { const e = Math.abs(Ax[i] - r0[i]); peso[i] = Math.min(TOPEP, peso[i] * (1 + (e / .06) ** 2)); }
    for (let q = 0; q < n; q++) { const e = Math.abs(x[q] - base[nodos[q]]); peso[nAncla - n + q] = (1 + (e / HOLG) ** 2) ** 2; }
    for (let i = nAncla; i < m; i++) { const e = Math.abs(Ax[i] - r0[i]) / WV; peso[i] = (1 + (e / 1.2) ** 2) ** 1.5; } }
  diag.fill(0); for (let i = 0; i < m; i++) for (let k = I[i]; k < I[i + 1]; k++) diag[C[k]] += V[k] * V[k] * peso[i];
  const r = new Float64Array(m); for (let i = 0; i < m; i++) r[i] = r0[i] - Ax[i]; At(r, g); const z = g.map((q, i) => q / diag[i]), p = z.slice(); let gz = dot(g, z); const ini0 = gz;
  for (let it = 0; it < 170 && gz > ini0 * 1e-9; it++) { A(p, Ap); let d = 0; for (let i = 0; i < m; i++) d += Ap[i] * Ap[i] * peso[i]; const a = gz / d; for (let i = 0; i < n; i++) x[i] += a * p[i]; for (let i = 0; i < m; i++) r[i] -= a * Ap[i]; At(r, g); for (let i = 0; i < n; i++) z[i] = g[i] / diag[i]; const g2 = dot(g, z), b = g2 / gz; gz = g2; for (let i = 0; i < n; i++) p[i] = z[i] + b * p[i]; }
}
nodos.forEach((k, v) => { M.hg[k] = Math.max(.6, base[k] - 8, Math.min(base[k] + 8, x[v])); });
// se guarda la diferencia con el terreno de partida, en centimetros: bytes bajos y altos por separado, en zigzag y por diferencias
const out = new Uint8Array(gw * gh * 2); let prev = 0, mayor = 0; for (let k = 0; k < gw * gh; k++) { const q = Math.round((M.hg[k] - base[k]) * 100); mayor = Math.max(mayor, Math.abs(q)); const d = q - prev; prev = q; const u = (d < 0 ? -2 * d - 1 : 2 * d) & 65535; out[k] = u & 255; out[gw * gh + k] = u >> 8; }
const gz = gzipSync(out, { level: 9 }); fs.writeFileSync(ruta('data/rasante.bin.gz'), gz); console.log('data/rasante.bin.gz', (gz.length / 1024).toFixed(0), 'KB; mayor cambio', mayor / 100, 'm');
