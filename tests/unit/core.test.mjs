import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaReloj } from '../../src/core/reloj.js';
import { creaAzar } from '../../src/core/azar.js';
import { creaEventos } from '../../src/core/eventos.js';
import { creaNucleo } from '../../src/core/nucleo.js';
import { creaEntidades } from '../../src/core/entidades.js';

// ---- reloj: pasos fijos
test('reloj: un fotograma de 60 Hz da exactamente un paso', () => {
  const r = creaReloj();
  let n = 0;
  r.avanza(1 / 60, () => n++);
  assert.equal(n, 1);
});

test('reloj: el tiempo de juego no depende de los fotogramas por segundo', () => {
  const ejecuta = fps => {
    const r = creaReloj(), dt = 1 / fps;
    let pasos = 0;
    for (let i = 0; i < fps * 10; i++) pasos += r.avanza(dt, () => {});
    return { pasos, tiempo: r.tiempo };
  };
  for (const fps of [30, 60, 144]) {
    const x = ejecuta(fps);
    assert.ok(Math.abs(x.pasos - 600) <= 1, `${fps} fps: ${x.pasos} pasos`);
    assert.ok(Math.abs(x.tiempo - 10) < 0.02, `${fps} fps: ${x.tiempo} s de juego`);
  }
});

test('reloj: un fotograma muy largo da como mucho tres pasos y no deja deuda', () => {
  const r = creaReloj();
  assert.equal(r.avanza(0.5, () => {}), 3);
  assert.equal(r.avanza(1 / 60, () => {}), 1, 'el siguiente fotograma normal da un paso');
});

test('reloj: cada paso recibe el tiempo de juego en que empieza', () => {
  const r = creaReloj();
  const ts = [];
  r.avanza(3 / 60, (h, t) => ts.push(+t.toFixed(6)));
  assert.deepEqual(ts, [0, 0.016667, 0.033333]);
});

// ---- azar: semilla y flujos independientes
test('azar: la misma semilla da la misma secuencia', () => {
  const a = creaAzar(42).flujo('trafico'), b = creaAzar(42).flujo('trafico');
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
});

test('azar: los valores estan entre 0 y 1', () => {
  const f = creaAzar(9).flujo('x');
  for (let i = 0; i < 10000; i++) { const v = f(); assert.ok(v >= 0 && v < 1, String(v)); }
});

test('azar: cada sistema tiene su propia secuencia', () => {
  const a = creaAzar(42);
  assert.notEqual(a.flujo('trafico')(), a.flujo('peatones')());
});

test('azar: pedir otro flujo no cambia la secuencia de los demas', () => {
  const sin = creaAzar(5).flujo('policia'), con = creaAzar(5);
  const x = [sin(), sin(), sin()];
  const y = [con.flujo('policia')(), con.flujo('otro')(), con.flujo('policia')(), con.flujo('otro')(), con.flujo('policia')()];
  assert.deepEqual([y[0], y[2], y[4]], x);
});

// ---- eventos
test('eventos: un evento emitido al entregar llega despues, en orden, sin recursion', () => {
  const e = creaEventos(), log = [];
  e.on('a', d => { log.push('a' + d); e.emite('b', d + 10); });
  e.on('b', d => log.push('b' + d));
  e.emite('a', 1);
  e.emite('a', 2);
  assert.equal(e.vacia(), 4);
  assert.deepEqual(log, ['a1', 'a2', 'b11', 'b12']);
  assert.equal(e.pendientes, 0);
});

test('eventos: darse de baja deja de recibir', () => {
  const e = creaEventos();
  let n = 0;
  const baja = e.on('x', () => n++);
  e.emite('x'); e.vacia();
  baja();
  e.emite('x'); e.vacia();
  assert.equal(n, 1);
});

test('eventos: un bucle de eventos se corta con un error', () => {
  const e = creaEventos();
  e.on('x', () => e.emite('x'));
  e.emite('x');
  assert.throws(() => e.vacia(), /bucle de eventos/);
});

// ---- nucleo: orden de sistemas
test('nucleo: los sistemas van por orden y los eventos se entregan al final del paso', () => {
  const n = creaNucleo(), log = [];
  n.registra({ name: 'trafico', order: 50, step: () => { log.push('trafico'); n.eventos.emite('x'); } });
  n.registra({ name: 'jugador', order: 20, step: () => log.push('jugador') });
  n.registra({ name: 'red', order: 100, step: () => log.push('red') });
  n.eventos.on('x', () => log.push('evento'));
  n.paso(1 / 60, 0);
  assert.deepEqual(log, ['jugador', 'trafico', 'red', 'evento']);
  assert.deepEqual(n.nombres(), ['jugador', 'trafico', 'red']);
});

test('nucleo: no admite dos sistemas con el mismo nombre ni sin step', () => {
  const n = creaNucleo();
  n.registra({ name: 'a', step() {} });
  assert.throws(() => n.registra({ name: 'a', step() {} }), /repetido/);
  assert.throws(() => n.registra({ name: 'b' }), /sin nombre o sin step/);
});

// ---- entidades
test('entidades: los ids no se reutilizan', () => {
  const r = creaEntidades();
  const a = r.crea('coche');
  r.quita(a);
  const b = r.crea('coche');
  assert.notEqual(a, b);
  assert.equal(r.get(a), undefined);
});

test('entidades: se buscan por tipo y guardan sus partes', () => {
  const r = creaEntidades();
  const c = r.crea('coche', { cuerpo: { x: 1 } });
  r.crea('peaton');
  assert.equal(r.de('coche').length, 1);
  assert.equal(r.get(c).cuerpo.x, 1);
  assert.equal(r.tamano, 2);
});
