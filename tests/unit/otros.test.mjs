import { test } from 'node:test';
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import { creaMoto, creaBarco, creaAvion } from '../../src/fisica/otros.js';

await R.init();
const DT = 1 / 60, plano = () => 0, mar = () => -8;
const mundo = () => { const w = new R.World({ x: 0, y: -9.81, z: 0 }); w.timestep = DT; return w; };
const corre = (w, o, seg, suelo, fn = () => {}) => { for (let i = 0; i < seg * 60; i++) { fn(o.estado()); o.fuerzas(DT, suelo); w.step(); } return o.estado(); };

test('moto: se sostiene, acelera y al girar se inclina hacia dentro de la curva', () => {
  const w = mundo(), m = creaMoto(R, w, { tipo: 'moto', x: 0, y: 0, z: 0 });
  let e = corre(w, m, 3, plano);
  assert.ok(Math.abs(e.roll) < .05 && Math.abs(e.y) < .25, `parada: ${e.roll} ${e.y}`);
  m.mandos.gas = 1; e = corre(w, m, 2.5, plano); assert.ok(e.v > 10, `v=${e.v}`);
  m.mandos.gas = .4; m.mandos.giro = .6; const h0 = e.h; e = corre(w, m, 1.5, plano);
  const giro = Math.atan2(Math.sin(e.h - h0), Math.cos(e.h - h0));
  console.log('moto giro', giro.toFixed(2), 'inclinacion', e.roll.toFixed(2), 'v', e.v.toFixed(1));
  assert.ok(giro > .25, `gira ${giro}`); assert.ok(e.roll < -.12 && e.roll > -1, `inclinacion ${e.roll}`);
});
test('barco: flota quieto, avanza con el motor y gira con el timon', () => {
  const w = mundo(), b = creaBarco(R, w, { tipo: 'lancha', x: 0, z: 0 });
  let e = corre(w, b, 6, mar);
  assert.ok(Math.abs(e.y) < .4 && Math.abs(e.roll) < .05, `flota en ${e.y}`);
  b.mandos.gas = 1; e = corre(w, b, 8, mar); assert.ok(e.v > 9 && e.v < 30, `v=${e.v}`);
  b.mandos.giro = 1; const h0 = e.h; e = corre(w, b, 2, mar);
  assert.ok(Math.atan2(Math.sin(e.h - h0), Math.cos(e.h - h0)) > .5, `gira ${e.h - h0}`);
});
test('avion: despega al tirar con velocidad y alabeando cambia de rumbo', () => {
  const w = mundo(), a = creaAvion(R, w, { tipo: 'small', x: 0, y: 0, z: 0 });
  a.mandos.gas = 1;
  let e = corre(w, a, 9, plano);
  assert.ok(e.v > 25 && e.y < 1.5, `en pista v=${e.v} y=${e.y}`);
  e = corre(w, a, 5, plano, s => { a.mandos.cabeceo = s.pitch > -.2 ? -.7 : 0; });
  assert.ok(e.y > 8, `altura ${e.y}`);
  a.mandos.giro = .7; const h0 = e.h;
  e = corre(w, a, 5, plano, s => { a.mandos.cabeceo = s.pitch > -.05 ? -.4 : .1; });
  const giro = Math.atan2(Math.sin(e.h - h0), Math.cos(e.h - h0));
  console.log('avion altura', e.y.toFixed(0), 'v', e.v.toFixed(0), 'giro', giro.toFixed(2), 'alabeo', e.roll.toFixed(2));
  assert.ok(Math.abs(giro) > .25 && e.y > 5);
});

test('moto del trafico: el conductor automatico la lleva por un recorrido con curvas sin caerse', async () => {
  const { conduce } = await import('../../src/fisica/coche.js');
  for (const tipo of ['moto', 'vespa', 'patin']) {
    const w = mundo(), m = creaMoto(R, w, { tipo, x: 0, y: 0, z: 0 });
    const vel = tipo === 'patin' ? 5 : 9, puntos = [[0, 30], [25, 45], [50, 30], [50, -10], [10, -20]];
    let i = 0, peor = 0, t = 0;
    while (i < puntos.length && t < 60) {
      const e = conduce(m, { x: puntos[i][0], z: puntos[i][1] }, vel);
      m.fuerzas(DT, plano); w.step(); t += DT;
      peor = Math.max(peor, Math.abs(e.roll));
      if (Math.hypot(e.x - puntos[i][0], e.z - puntos[i][1]) < 6) i++;
    }
    assert.equal(i, puntos.length, `${tipo}: solo llego a ${i} puntos`);
    assert.ok(peor < 1, `${tipo}: se cae, inclinacion ${peor}`);
  }
});
