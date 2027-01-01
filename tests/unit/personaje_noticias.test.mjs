import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizaEstilo, estiloServicio, ESTILO_DEF } from '../../src/personaje.js';
import { creaNoticias, ORDENANZAS, MAX_NOTICIAS } from '../../src/noticias.js';

test('normalizaEstilo valida valores y mantiene defaults seguros', () => {
  const d = normalizaEstilo({ look: 'mal', ropa: '#00ff00', pelo: 'desconocido', colorPelo: '#1b1816', barba: 'bigote' });
  assert.equal(d.look, 0);
  assert.equal(d.ropa, ESTILO_DEF.ropa);
  assert.equal(d.pelo, 'natural');
  assert.equal(d.colorPelo, '#1b1816');
  assert.equal(d.barba, 'bigote');
});

test('estiloServicio aplica uniformes de policia y socorrista sin mutar base', () => {
  const base = normalizaEstilo({ look: 5, ropa: '#1f5fa8', pelo: 'degradado' });
  const poli = estiloServicio(base, 'policia');
  const soco = estiloServicio(base, 'socorrista');
  assert.equal(poli.uniforme, 1);
  assert.equal(soco.ropa, '#d92626');
  assert.equal(base.ropa, '#1f5fa8');
  assert.equal(base.uniforme, undefined);
});

test('noticias: eventos reales afectan seguridad, aprobacion y tope de titulares', () => {
  const E = { eco: {} };
  const N = creaNoticias(E, { hora: () => 14.5 });
  assert.ok(N.lista.length >= 2);
  const crime0 = N.est.crimen;
  N.registra('hurto', { calle: 'Carles Buïgas' }, { silencio: true, enfriar: 10 });
  assert.ok(N.est.crimen > crime0);
  assert.match(N.lista[0].txt, /Carles Buïgas/);
  N.registra('detencion', { calle: 'Carles Buïgas' }, { silencio: true, enfriar: 10 });
  assert.match(N.lista[0].txt, /Policía Local detiene/);
  const o = N.cambiaOrdenanza(ORDENANZAS[1].id);
  assert.equal(o.id, 'plan_vivienda');
  assert.ok(N.politica().inmoK < 1);
  for (let i = 0; i < MAX_NOTICIAS + 10; i++) N.publica('Test', 'Titular ' + i, { silencio: true });
  assert.equal(N.lista.length, MAX_NOTICIAS);
});
