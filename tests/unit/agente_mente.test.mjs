import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaEstadoAgente, decideAgente, respiraAgente, cortaAPie, cubierto, triaje, caracterAgente } from '../../src/agente_mente.js';
import { climaEn, rayoEn } from '../../src/tiempo.js';
import { ahoraMs, sincroniza } from '../../src/core/reloj.js';
const base = { estrellas: 2, visto: true, d: 15, armado: false, rapidez: 5, otros: 0, caido: null, disparos: false, radio: { hace: 0 } };
const reparte = s => { const N = {}; for (let l = 1; l < 400; l++) { const E = creaEstadoAgente(l); let r; for (let i = 0; i < 30; i++) r = decideAgente(E, { ...base, ...s }, .1); N[r] = (N[r] || 0) + 1; } return N; };
test('cada agente decide segun es: no todos hacen lo mismo', () => {
  const solo = reparte({}), varios = reparte({ otros: 1 }), arma = reparte({ armado: true, disparos: true }), caido = reparte({ caido: { d: 6, atendido: false } }), perdido = reparte({ visto: false, radio: { hace: 5 } });
  console.log('# solo', solo, 'con compañero', varios, 'armado', arma, 'compañero caido', caido, 'sin verle', perdido);
  assert.ok(solo.persigue > 300); assert.ok(varios.corta > 60 && varios.persigue > 60, 'unos persiguen y otros cortan'); assert.ok(arma.cubre > 150); assert.ok(caido.socorre > 60); assert.ok(perdido.rastrea > 300);
});
test('correr cansa y el descanso lo devuelve', () => { const E = creaEstadoAgente(5), v0 = respiraAgente(E, 0, .1); for (let i = 0; i < 400; i++) respiraAgente(E, 6, .1); const v1 = respiraAgente(E, 6, .1); assert.ok(v1 < v0 * .8); for (let i = 0; i < 300; i++) respiraAgente(E, 0, .1); assert.ok(respiraAgente(E, 0, .1) > v1 * 1.15); });
test('corta el paso por delante y se cubre detras de un coche', () => { const c = cortaAPie({ x: 10, z: 20 }, { x: 0, z: 0, vx: 0, vz: 5 }, 6); assert.ok(c.z > 3); const q = cubierto({ x: 0, z: 14 }, { x: 0, z: 0 }, [{ x: 0, z: 10 }]); assert.ok(q.z > 11); assert.notDeepEqual(caracterAgente(1), caracterAgente(2)); });
test('el sanitario va antes al grave que al muerto', () => { const s = { x: 0, z: 0 }; assert.equal(triaje(s, [{ x: 2, z: 0, muerto: true }, { x: 8, z: 0, herida: .6 }]).herida, .6); });
test('misma hora, mismo tiempo para todos', () => { for (let s = 1.8e9; s < 1.8e9 + 5000; s += 97) { assert.deepEqual(climaEn(s), climaEn(s)); assert.deepEqual(rayoEn(s), rayoEn(s)); } let llueve = 0, n = 0; for (let s = 1.8e9; s < 1.8e9 + 200000; s += 31) { n++; if (climaEn(s)[1] > .5) llueve++; } console.log('# llueve', (llueve / n * 100).toFixed(0), '% del tiempo'); sincroniza(Date.now() + 5000); assert.ok(Math.abs(ahoraMs() - Date.now() - 5000) < 50); sincroniza(Date.now()); });
