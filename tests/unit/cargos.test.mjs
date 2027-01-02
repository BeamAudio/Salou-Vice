// cada cargo que la policia puede apuntar tiene su tarifa (si falta, la detencion reventaba)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { INFRACCION, creaLey } from '../../src/ley.js';
import { esGrave } from '../../src/partida.js';

const src = new URL('../../src/', import.meta.url);
const codigo = readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL(f, src), 'utf8')).join('\n');

test('todos los cargos de delito() tienen tarifa', () => {
  const claves = [...codigo.matchAll(/delito\(\s*\d[^)]*?clave:\s*([^,}]+)/g)].flatMap(m => [...m[1].matchAll(/'([a-z0-9]+)'/g)].map(x => x[1]));
  assert.ok(claves.includes('agente') && claves.includes('disparo'), claves.join());
  for (const c of claves) assert.ok(INFRACCION[c], c);
});
test('pegar a un agente o disparar acaba en comisaria y se cobra', () => {
  assert.ok(esGrave(['agente']) && esGrave(['disparo']) && !esGrave(['delito1', 'semaforo']));
  const E = { dinero: 100 }, ley = creaLey(E, () => {}, () => {});
  assert.match(ley.sanciona('agente'), /agente/); ley.sanciona('disparo'); ley.sanciona('no-existe'); assert.equal(E.dinero, 0);
});
