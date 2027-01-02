import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { creaPuentes } from '../../src/world/puentes.js';
import { Cercas } from '../../src/world/cercas.js';
import { CALLES } from '../../src/mundo/calles.js';
import { cargaMapa, ruta } from '../lib/mapa.mjs';
// Se anda desde el centro de cada puente hacia los dos lados: o se llega a suelo firme o lo para un pretil, nunca se cae
test('de un puente no se cae nadie: ni por los lados ni por el hueco entre calzadas', async () => {
  const M = await cargaMapa(); M.puente ||= creaPuentes(JSON.parse(fs.readFileSync(ruta('data/puentes.json'), 'utf8')), M);
  const nada = { v: () => 0, tri() {} }, cercas = new Cercas(), G = { obra: nada, talud: nada, col: nada, cercas }, yo = Object.assign(Object.create(CALLES), { M }), T = [];
  for (const e of M.E) { if (e.cls === 10) continue; const n = Math.max(1, Math.ceil(e.len / 4)), Q = []; for (let i = 0; i <= n; i++) { const s = e.len * i / n, q = M.at(e, s); Q.push({ ...q, s }); } const tab = q => M.puente.eje(e, q.s); if (!Q.some(q => tab(q) != null)) continue; yo.obraPuente(G, e, Q, tab); T.push([e, Q]); }
  let paseos = 0, caidas = 0; const malas = [];
  for (const [e, Q] of T) for (const c of Q) { if (e.cls > 8 || c.s < 4 || c.s > e.len - 4) continue; const t = M.puente.eje(e, c.s); if (t == null || t - M.H(c.x, c.z) < 2) continue;
    for (const l of [-1, 1]) { const q = { x: c.x, z: c.z, y: t }; paseos++; for (let i = 0; i < 160; i++) { const ax = q.x, az = q.z; q.x += c.mx * l * .1; q.z += c.mz * l * .1; cercas.choca(q, .35, () => true); if (Math.hypot(q.x - ax, q.z - az) < .01) break; const p = M.puente(q.x, q.z, null, null, q.y), s = Math.max(p != null && p < q.y + 1.6 ? p : -1e9, M.H(q.x, q.z)); if (s < q.y - 1.4) { caidas++; if (malas.length < 400) malas.push(`${e.i}(${e.cls}) s${c.s | 0}/${e.len | 0} lado ${l} a ${(i * .1).toFixed(1)} m (hw ${e.hw.toFixed(1)}) cae ${(q.y - s).toFixed(1)}`); break; } q.y = s; } } }
  let pasos = 0, tapados = 0; const cual = new Map();
  for (const e of M.E) { if (e.cls > 9) continue; for (let s = 1; s < e.len - 1; s += 1) { const q = M.at(e, s), y = Math.max(M.puente.eje(e, s) ?? -1e9, M.H(q.x, q.z)), o = { x: q.x, z: q.z, y }; pasos++; if (cercas.choca(o, .9, () => true)) { tapados++; cual.set(e.i, (cual.get(e.i) || 0) + 1); } } }
  console.log(`calzada: ${pasos} m, tapados ${tapados} en ${cual.size} calles`, [...cual].slice(0, 14).map(([i, n]) => { const e = M.E.find(e => e.i === i); return `${i}(${e.cls}) ${n}/${e.len | 0}`; }).join(' | ')); assert.ok(tapados / pasos < .0005, 'pretiles que cortan calles');
  console.log(`paseos ${paseos}, caidas ${caidas}, tramos de pretil ${cercas.n}`, malas.filter((m, i) => i % Math.ceil(malas.length / 14) === 0).join(' | ')); assert.ok(paseos > 400); assert.ok(caidas / paseos < .01, `${caidas} de ${paseos}`);
});
