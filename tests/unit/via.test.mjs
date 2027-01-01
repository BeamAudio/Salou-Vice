import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { aplanaVia } from '../../src/world/via.js';
import { cargaMapa, ruta } from '../lib/mapa.mjs';

// cuanto cambia la pendiente entre tramos de 6 m a lo largo de la via: lo que se ve como "deforme"
function baches(M, tp) {
  const y = [];
  for (let i = 2; i < tp.length; i += 2) {
    const ax = tp[i - 2], az = tp[i - 1], L = Math.hypot(tp[i] - ax, tp[i + 1] - az);
    for (let s = 0; s < L; s += 6) y.push(M.H(ax + (tp[i] - ax) * s / L, az + (tp[i + 1] - az) * s / L));
  }
  const q = [];
  for (let i = 2; i < y.length; i++) q.push(Math.abs(y[i] - 2 * y[i - 1] + y[i - 2]));
  q.sort((a, b) => a - b);
  return { p99: q[Math.floor(q.length * .99)], medio: q.reduce((s, v) => s + v, 0) / q.length };
}

test('la via queda mucho mas lisa que el terreno de partida', async () => {
  const M = await cargaMapa(), tp = JSON.parse(fs.readFileSync(ruta('data/tram.json'))).p.map(n => n / 10);
  const antes = baches(M, tp);
  aplanaVia(M, tp);
  const luego = baches(M, tp);
  console.log(`quiebros antes: medio ${antes.medio.toFixed(3)} p99 ${antes.p99.toFixed(2)} m; despues: medio ${luego.medio.toFixed(3)} p99 ${luego.p99.toFixed(2)} m`);
  assert.ok(luego.medio < antes.medio * .5 && luego.p99 < antes.p99 * .6);
});

test('no queda ningun edificio sobre la via', async () => {
  const { despejaVia, cercaDe } = await import('../../src/world/via.js');
  const M = await cargaMapa(), tp = JSON.parse(fs.readFileSync(ruta('data/tram.json'))).p.map(n => n / 10);
  const quitados = despejaVia(M, tp);
  assert.ok(quitados > 0 && quitados < 40, 'quitados: ' + quitados);
  assert.equal(despejaVia(M, tp), 0);
  const cerca = cercaDe(tp, 4.2);
  assert.ok(cerca(tp[0], tp[1]) && cerca(tp[100], tp[101] + 3) && !cerca(tp[100] + 40, tp[101] + 40));
});
