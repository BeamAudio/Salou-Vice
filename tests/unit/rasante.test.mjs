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
  assert.ok(ahora.medio < antes.medio * .7, 'la media baja');
  assert.ok(ahora.p99 < antes.p99 * .75, 'los peores bajan');
  for (const e of M.E.slice(0, 3000)) if (e.cls < 10) assert.ok(Math.abs(M.H(e.p[0], e.p[1]) - H0(e.p[0], e.p[1])) < 2.6);
});
