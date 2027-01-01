import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALCANCE_MAX, ALCANCE_VOZ, calculaProximidad, calculaPan, troceaSenal, creaReensamblador } from '../../src/voz.js';

test('proximidad: volumen maximo de cerca, atenuacion progresiva y silencio lejos', () => {
  const cerca = calculaProximidad(0, true);
  assert.equal(cerca.vol, 1);
  assert.equal(calculaProximidad(ALCANCE_MAX, true).vol, 1);
  const medio = calculaProximidad((ALCANCE_MAX + ALCANCE_VOZ) / 2, true);
  assert.ok(medio.vol > 0 && medio.vol < 1);
  assert.ok(medio.freq < cerca.freq && medio.freq > 1800);
  const lejos = calculaProximidad(ALCANCE_VOZ, true);
  assert.equal(lejos.vol, 0);
  assert.equal(calculaProximidad(120, true).vol, 0);
  assert.equal(calculaProximidad(2, false).vol, 0);
});

test('paneo estereo acotado y centrado a distancia nula', () => {
  assert.equal(calculaPan(0, 0, 0), 0);
  assert.equal(calculaPan(10, 0, 0), -0.9);
  assert.equal(calculaPan(-10, 0, 0), 0.9);
  assert.ok(Math.abs(calculaPan(0, 10, 0)) < 1e-6);
});

test('troceo y reensamblado de senales SDP en cualquier orden', () => {
  const sdp = 'v=0\r\n' + 'a=line:abcdefghijklmnopqrstuvwxyz0123456789\r\n'.repeat(60);
  const partes = troceaSenal('abc', sdp, 900);
  assert.ok(partes.length === 4);
  const r = creaReensamblador(5000);
  assert.equal(r.mete('p2', partes[3], 100), null);
  assert.equal(r.mete('p2', partes[0], 110), null);
  assert.equal(r.mete('p2', partes[0], 120), null); // duplicado no rompe
  assert.equal(r.mete('p2', partes[2], 125), null);
  assert.equal(r.mete('p2', partes[1], 130), sdp);
});

test('reensamblado descarta mensajes caducados', () => {
  const r = creaReensamblador(100);
  assert.equal(r.mete('p1', { sid: 'z', c: 0, n: 2, d: 'hol' }, 0), null);
  assert.equal(r.mete('p1', { sid: 'z', c: 1, n: 2, d: 'a' }, 500), null);
});
