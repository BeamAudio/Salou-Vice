import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaFama, reaccionFama, aspecto, parecido, EDICION } from '../../src/fama.js';
import { idioma, garganta, entona, calidadVoz } from '../../src/habla.js';
test('lo que haces sale en el diario y parte de la gente te reconoce; cambiarse de ropa despista', () => {
  let t = 1e6; const E = {}, p = { look: 50, mode: 'foot', estilo: { look: 50, ropa: '#c83232', gorra: '#111111', pelo: 'natural', barba: 'corta' } }, L = [], F = creaFama(E, p, { ahora: () => t, publica: (...a) => L.push(a), calle: () => 'Carrer de Barcelona' });
  F.hecho('golpe', .8); F.paso(); assert.equal(L.length, 0, 'aun no ha salido'); t += EDICION + 1; F.paso(); assert.equal(L.length, 1); assert.match(L[0][1], /Carrer de Barcelona/); assert.match(L[0][2], /gorra.*rojo/); t += 200;
  const quien = () => { let n = 0; for (let l = 1; l < 1000; l++) if (F.conoce(l, 4)) n++; return n; }, antes = quien(); p.estilo = { look: 50, ropa: '#3c64c8', gorra: null, pelo: 'rapado', barba: 'ninguna' }; const luego = quien(); t += 3000; F.paso(); const tarde = quien();
  console.log('# te reconocen', antes, 'de 1000; cambiado,', luego, '; al rato', tarde); assert.ok(antes > 150 && antes < 850); assert.ok(luego < antes * .2); assert.equal(tarde, 0); assert.ok(parecido(aspecto(p), aspecto(p)) > .9);
  const R = {}; for (let l = 1; l < 1000; l++) { const r = reaccionFama(l, { bueno: false, grado: .8 }); R[r] = (R[r] || 0) + 1; } console.log('# reacciones', R); assert.ok(Object.keys(R).length >= 5);
});
test('cada uno con su voz, y la entonacion sigue a la frase', () => {
  const V = new Set(); for (let l = 1; l < 300; l++) { const g = garganta(l, l % 2); V.add(g.tono.toFixed(3) + g.ritmo.toFixed(3)); assert.ok(g.tono > .7 && g.tono < 1.3 && g.ritmo >= .82 && g.ritmo <= 1.24); } assert.ok(V.size > 290);
  const g = garganta(9, true), [a, b, c] = entona('Hola, vecino. ¿Has leído el diario? ¡Corre!', g); assert.ok(b.tono > a.tono && c.vol > a.vol && c.ritmo > a.ritmo); assert.ok(entona('¡Corre!', g, { miedo: 1 })[0].tono > c.tono); assert.equal(entona('★ ♪', g).length, 0);
});
test('reconoce el idioma y descarta las voces roboticas', () => { for (const [t, l] of [['¿Has visto el tráfico?', 'es'], ['Which way is the beach?', 'en'], ['Où est la plage ?', 'fr'], ['Quina calor que fa avui!', 'ca'], ['Пойдём на пляж?', 'ru'], ['Wo ist der Strand?', 'de'], ['Hola agente, hoy está tranquilo', 'es']]) assert.equal(idioma(t), l, t); assert.ok(calidadVoz({ name: 'eSpeak Spanish', lang: 'es' }) < 0); assert.ok(calidadVoz({ name: 'Microsoft Elvira Online (Natural)', lang: 'es-ES' }) > calidadVoz({ name: 'Microsoft Helena', lang: 'es-ES' })); });
