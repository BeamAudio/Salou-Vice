import { test } from 'node:test';
import assert from 'node:assert/strict';
import { b91 } from '../../tools/b91.mjs';
import { bytes } from '../../src/bin.js';
import { azar } from '../lib/azar.mjs';

test('base91: ida y vuelta con datos aleatorios de 0 a 300 bytes', () => {
  const r = azar(1);
  for (let k = 0; k < 500; k++) {
    const n = Math.floor(r() * 300), buf = new Uint8Array(n);
    for (let i = 0; i < n; i++) buf[i] = Math.floor(r() * 256);
    assert.deepEqual(Buffer.from(bytes(b91(buf))), Buffer.from(buf), `caso ${k}, ${n} bytes`);
  }
});

test('base91: el texto no usa comillas, barra invertida ni <', () => {
  const buf = Uint8Array.from({ length: 2000 }, (_, i) => (i * 37) & 255);
  assert.doesNotMatch(b91(buf), /["\\<]/);
});
