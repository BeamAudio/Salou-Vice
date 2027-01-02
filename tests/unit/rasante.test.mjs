import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aplanaCalles } from '../../src/world/rasante.js';
import { cargaMapa } from '../lib/mapa.mjs';

// cambio de pendiente cada 6 m a lo largo de las calles: lo que se nota como huecos y badenes
function baches(M) {
  const q = [];
  for (const e of M.E) {
    if (e.cls >= 10 || e.len < 30) continue;
    const y = [];
    for (let s = 0; s < e.len; s += 6) { const a = M.at(e, s); y.push(M.H(a.x, a.z)); }
    for (let i = 2; i < y.length; i++) q.push(Math.abs(y[i] - 2 * y[i - 1] + y[i - 2]));
  }
  q.sort((a, b) => a - b);
  return { p99: q[Math.floor(q.length * .99)], medio: q.reduce((s, v) => s + v, 0) / q.length };
}

test('las calles quedan bastante mas lisas que el terreno de partida, sin mover la altura de golpe', async () => {
  const M = await cargaMapa(), antes = baches(M), H0 = M.H;
  assert.ok(aplanaCalles(M) > 1000);
  const ahora = baches(M);
  console.log('# baches', JSON.stringify({ antes, ahora }));
  assert.ok(ahora.medio < antes.medio * .35, 'la media baja');
  assert.ok(ahora.p99 < antes.p99 * .5, 'los peores bajan');
  for (const e of M.E.slice(0, 3000)) if (e.cls < 10) assert.ok(Math.abs(M.H(e.p[0], e.p[1]) - H0(e.p[0], e.p[1])) < 5.1);
});

test('la rasante guardada respeta el terreno: ni paseos levantados ni escalones nuevos', async () => {
  const { gunzipSync } = await import('node:zlib'), fs = await import('node:fs'), { ruta } = await import('../lib/mapa.mjs');
  const { previo } = await import('../../tools/rasante_previo.mjs'), { ponRasante } = await import('../../src/world/rasante.js');
  const M = await cargaMapa(); await previo(M); const base = M.hg.slice(), { gw, gh } = M;
  ponRasante(M, gunzipSync(fs.readFileSync(ruta('data/rasante.bin.gz'))));
  let costa = 0, escalones = 0;
  for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) {
    const k = j * gw + i; if (base[k] < .6) continue;
    if (base[k] < 4 && Math.abs(M.hg[k] - base[k]) > 1.5) costa++;
    for (const o of [1, gw]) if (base[k + o] >= .6 && Math.abs(M.hg[k + o] - M.hg[k]) > Math.abs(base[k + o] - base[k]) + 3) escalones++;
  }
  console.log('# nodos de costa movidos', costa, 'escalones nuevos', escalones);
  assert.ok(costa < 60, `costa ${costa}`); assert.ok(escalones < 200, `escalones ${escalones}`);
  // Passeig de Miramar, junto al puerto de Salou: llego a estar a 13,7 m
  for (let x = -860; x <= -560; x += 20) assert.ok(M.H(x, 112) < 4, `Miramar ${x}: ${M.H(x, 112)}`);
});
