// Interiores de ocio: la bolera de Port Halley (se juega) y el vestibulo del Ocine (sin proyecciones).
import * as THREE from 'three';
import { sala, lienzo, lambert, luzPropia } from '../interior.js';
import { Piezas, Plano, rotulo, mate } from './piezas.js';
import { LARGO, RB, coloca } from './bolos.js';

const ruido = (w, h, base, pinta, rep) => lienzo(w, h, g => { g.fillStyle = base; g.fillRect(0, 0, w, h); pinta(g); }, rep);
function perfilBolo() { const P = [[0, 0], [.026, 0], [.05, .06], [.0605, .115], [.055, .18], [.035, .235], [.023, .265], [.025, .3], [.032, .335], [.028, .365], [.012, .38], [0, .381]]; return new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), 14); }

export function salaBolera() {
  const moq = ruido(256, 256, '#1b1640', g => { const c = ['#ff3d81', '#22d3c5', '#ffcf3c', '#7b5cff']; for (let i = 0; i < 46; i++) { g.strokeStyle = g.fillStyle = c[i % 4]; g.lineWidth = 4; const x = i * 71 % 256, y = i * 113 % 256; g.beginPath(); if (i % 3) g.arc(x, y, 5 + i % 7, 0, 4); else { g.moveTo(x, y); g.lineTo(x + 18, y + 9); g.lineTo(x + 30, y - 6); } g.stroke(); } }, [6, 7]);
  const h = sala(17, 30, 4.4, lambert({ map: moq }), lambert({ color: '#2a2350' }), lambert({ color: '#141225' })), P = new Piezas(), Z0 = -3.2, pistas = [-6.3, -3.1, .1, 3.3, 6.5], juega = 2;
  const madera = ruido(128, 512, '#d9ab6a', g => { for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(${90 + i * 37 % 80},50,10,.16)`; g.fillRect(i * 8, 0, 7, 512); g.fillStyle = 'rgba(70,35,8,.5)'; g.fillRect(i * 8 + 7, 0, 1, 512); } g.fillStyle = '#5b2a10'; for (let k = -3; k < 4; k++) { const x = 64 + k * 15, y = 512 - 128 - Math.abs(k) * -14; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 4, y + 5); g.lineTo(x - 4, y + 5); g.fill(); } });
  const bri = new THREE.MeshPhongMaterial({ map: madera, specular: '#ffe9c0', shininess: 90 }), G0 = perfilBolo(), blanco = new THREE.MeshPhongMaterial({ color: '#fbfaf4', specular: '#fff', shininess: 80 }), rojo = new THREE.MeshLambertMaterial({ color: '#d4202c' });
  for (const x of pistas) { // tarima, canales y separadores; z decrece hacia los bolos
    h.pon(Plano(1.05, LARGO + 1.9), bri, x, .035, Z0 - (LARGO + 1.9) / 2 + 8, 0, -Math.PI / 2);
    for (const s of [-1, 1]) P.caja(.22, .03, LARGO + 1.9, '#25222f', x + s * .64, .012, Z0 - (LARGO + 1.9) / 2 + 8).caja(.12, .12, LARGO + 1.9, '#4b3b86', x + s * .82, .06, Z0 - (LARGO + 1.9) / 2 + 8);
  }
  const zb = d => Z0 + 8 - d; // distancia desde la falta -> z de la sala
  P.caja(16.6, 1.5, .5, '#120f26', 0, 2.3, zb(LARGO + .1)); P.caja(16.6, .05, 1.6, '#c59a5e', 0, .025, zb(-.8));
  const mural = h.pon(Plano(16.4, 1.35), luzPropia({ map: lienzo(1024, 96, g => { const c = g.createLinearGradient(0, 0, 1024, 0); c.addColorStop(0, '#ff3d81'); c.addColorStop(.5, '#7b2cff'); c.addColorStop(1, '#12c2e9'); g.fillStyle = c; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#0d0a24'; for (let i = 0; i < 24; i++) { const x = i * 43, a = 20 + i * 29 % 50; g.fillRect(x, 96 - a, 34, a); } g.fillStyle = '#fff'; g.font = '900 52px system-ui'; g.textAlign = 'center'; g.fillText('BOLERA · PORT HALLEY', 512, 62); }) }), 0, 2.35, zb(LARGO + .1) + .27);
  const juegos = pistas.map((x, j) => coloca().map(b => { const g = new THREE.Group(), m = new THREE.Mesh(G0, blanco), r = new THREE.Mesh(new THREE.CylinderGeometry(.0262, .0262, .02, 12), rojo); r.position.y = .285; g.add(m, r); g.position.set(x + b.x, .035, zb(b.z)); h.s.add(g); return g; }));
  const bola = new THREE.Mesh(new THREE.SphereGeometry(RB, 24, 16), new THREE.MeshPhongMaterial({ color: '#2456d8', specular: '#fff', shininess: 120 })); bola.position.set(pistas[juega], .035 + RB, zb(0)); h.s.add(bola);
  const flecha = new THREE.Mesh(new THREE.PlaneGeometry(.16, 3.4).translate(0, 1.7, 0).rotateX(-Math.PI / 2), luzPropia({ color: '#ffe14a', transparent: true, opacity: .75 })); flecha.position.set(pistas[juega], .05, zb(0)); flecha.visible = false; h.s.add(flecha);
  // retorno de bolas, sofas, mesas, monitores y mostrador de zapatos
  for (const x of [-4.7, -1.5, 1.7, 4.9]) { P.caja(.5, .5, 1.5, '#2b2e3a', x, .25, zb(-1.9)).caja(.62, .08, 1.7, '#ff3d81', x, .52, zb(-1.9)); for (let i = 0; i < 4; i++) P.geo(new THREE.SphereGeometry(RB, 14, 10), ['#d8232a', '#2f9b57', '#f0b81c', '#7a3fc0'][i], x, .66, zb(-1.35 - i * .36)); }
  for (const x of [-6.3, 0.1, 6.5]) { P.caja(2.3, .42, .7, '#ff3d81', x, .22, 9.4).caja(2.3, .55, .16, '#d42a68', x, .7, 9.72).cil(.5, .05, '#f2f0ea', x, .74, 8.4, 18).cil(.05, .72, '#888', x, .36, 8.4, 8); }
  for (const x of pistas) { P.caja(1.5, .85, .08, '#0c0c12', x, 3.25, zb(1.2)).caja(.05, .6, .05, '#444', x, 3.95, zb(1.2)); }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288; const tm = new THREE.CanvasTexture(cv); tm.colorSpace = THREE.SRGBColorSpace; h.pon(Plano(1.44, .8), luzPropia({ map: tm }), pistas[juega], 3.25, zb(1.2) + .05);
  P.caja(5.5, 1.1, .7, '#3a2f74', -5.2, .55, 13.2).caja(5.7, .07, .85, '#f2f0ea', -5.2, 1.12, 13.2); for (let i = 0; i < 30; i++) P.caja(.1, .09, .26, ['#d8232a', '#2456d8', '#f4f4f0'][i % 3], -7.6 + i % 10 * .5, 1.9 + Math.floor(i / 10) * .4, 14.7); for (let k = 0; k < 3; k++) P.caja(5.4, .04, .4, '#58529a', -5.2, 1.83 + k * .4, 14.7);
  const z = rotulo('ZAPATOS Y PISTAS', { w: 3.6, h: .55, fondo: '#ff3d81', luz: true }); z.position.set(-5.2, 3.35, 14.9); z.rotation.y = Math.PI; h.s.add(z);
  for (let i = 0; i < 3; i++) { P.caja(.8, 1.9, .75, ['#d8232a', '#2456d8', '#7a3fc0'][i], 5 + i * 1.15, .95, 14.4); h.pon(Plano(.6, .5), luzPropia({ color: ['#5ff0c0', '#ffd95a', '#ff7ab0'][i] }), 5 + i * 1.15, 1.45, 14.01, Math.PI); }
  P.caja(1.7, 2.3, .1, '#1d1f2a', 1.2, 1.15, 14.93); const m = new THREE.Mesh(P.junta(), mate()); h.s.add(m);
  h.s.add(new THREE.HemisphereLight('#cfd0ff', '#3a2a50', 1.5)); for (const [c, x, zz, i] of [['#ff6aa8', -5, 3, 14], ['#6ad8ff', 5, 3, 14], ['#fff0d8', .1, zb(LARGO - 1), 20], ['#ffe2c0', -4, 12, 14]]) { const l = new THREE.PointLight(c, i, 13); l.position.set(x, 3.6, zz); h.s.add(l); }
  return {
    ...h, clave: 'bolera', nombre: 'Bolera Port Halley', entrada: { x: 1.2, z: 13.4, h: Math.PI }, altos: [], gente: [[-6.3, 9.5, Math.PI, 3], [6.5, 9.5, Math.PI, 8], [-5.6, 14, Math.PI, 12], [-3.1, 6.2, Math.PI, 21], [3.9, 6, 2.6, 33]].map(([x, zz, hh, look]) => ({ x, z: zz, h: hh, look })),
    muros: [[-8.5, -15, 8.5, zb(-.2)], [-8, 12.8, -2.4, 15], [4.5, 14, 8, 15], ...[-4.7, -1.5, 1.7, 4.9].map(x => [x - .35, zb(-1), x + .35, zb(-2.8)]), ...[-6.3, .1, 6.5].map(x => [x - 1.15, 9, x + 1.15, 9.9])],
    sitios: [{ id: 'salir', n: 'Salir', x: 1.2, z: 14.3, r: 1.1 }, { id: 'ocio:bolos', n: 'Jugar a los bolos', x: pistas[juega], z: zb(-.9), r: 1.1 }, { id: 'ocio:bolosbar', n: 'Mostrador', x: -5.2, z: 12.2, r: 1.6 }],
    estilo: 2, anima(dt, T) { mural.material.color.setScalar(.85 + .15 * Math.sin(T * 2)); this.ocio?.(dt, T); }, bolera: { x: pistas[juega], zb, bola, flecha, bolos: juegos[juega], cv, tm },
  };
}

export function vestibuloCine() {
  const mar = ruido(256, 256, '#3a1016', g => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#4a151c' : '#320c12'; g.fillRect(i * 32, j * 32, 32, 32); g.strokeStyle = '#c99a3c55'; g.strokeRect(i * 32 + 8, j * 32 + 8, 16, 16); } }, [8, 6]);
  const h = sala(20, 14, 4.6, lambert({ map: mar }), lambert({ color: '#26262c' }), lambert({ color: '#17171b' })), P = new Piezas();
  P.caja(8, 1.1, .8, '#8c1420', 0, .55, -4.6).caja(8.2, .07, 1, '#f2efe6', 0, 1.13, -4.6).caja(8, 2.5, .3, '#3a3a42', 0, 1.25, -6.7); // bar de palomitas
  for (const x of [-2.6, 2.6]) { P.caja(1.1, .9, .7, '#d8232a', x, 1.6, -4.7).cil(.05, .9, '#e8c04a', x - .5, 1.6, -4.35, 6).cil(.05, .9, '#e8c04a', x + .5, 1.6, -4.35, 6); for (let i = 0; i < 40; i++) P.geo(new THREE.SphereGeometry(.05, 5, 4), '#fff0b8', x - .42 + i % 8 * .12, 1.36 + Math.floor(i / 8) * .03, -4.35 + (i * 7 % 5) * .02); }
  for (let i = 0; i < 6; i++) P.cil(.11, .3, i % 2 ? '#f4f4f0' : '#d8232a', -1.2 + i * .45, 1.32, -4.6, 10, .14);
  const neon = rotulo('OCINE', { w: 5, h: 1.2, fondo: '#111116', color: '#ffc62e', fuente: '900', luz: true }); neon.position.set(0, 3.5, -6.5); h.s.add(neon);
  const PELIS = ['EL FARO\nDE SALOU', 'NOCHE EN\nLA COSTA', 'TORMENTA\nDE VERANO', 'LA ÚLTIMA\nVUELTA']; [-8.2, -6, 6, 8.2].forEach((x, i) => { const r = rotulo(PELIS[i], { w: 1.5, h: 2.2, fondo: ['#1c4d6b', '#5a1e63', '#7a3a12', '#20242c'][i], color: '#ffe9b8', luz: true, borde: '#e8c04a' }); r.position.set(x, 2, -6.9); h.s.add(r); });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const z = -3.5 + k * 3.6; P.caja(.12, 2.5, 1.9, '#6e1018', s * 9.88, 1.25, z).caja(.16, 2.7, 2.2, '#c99a3c', s * 9.93, 1.35, z); const r = rotulo('SALA ' + (s < 0 ? k + 1 : k + 4), { w: 1.5, h: .4, fondo: '#111116', color: '#ffc62e', luz: true }); r.position.set(s * 9.8, 3, z); r.rotation.y = -s * Math.PI / 2; h.s.add(r); }
  for (const x of [-3, 0, 3]) for (const z of [-2.2, .6]) P.cil(.05, 1, '#d8b04a', x, .5, z, 8).cil(.18, .04, '#d8b04a', x, .02, z, 12); for (const x of [-3, 0, 3]) P.barra([x, .9, -2.2], [x, .9, .6], .03, '#8c1420');
  for (const x of [-6.5, 6.5]) P.caja(2.4, .45, .9, '#8c1420', x, .23, 2.5).caja(2.4, .6, .2, '#6e1018', x, .7, 2.9); P.caja(2.4, 2.5, .1, '#8fa3ad', 0, 1.25, 6.93);
  h.s.add(new THREE.Mesh(P.junta(), mate()), new THREE.HemisphereLight('#fff0dc', '#4a2a2a', 1.6)); for (const [x, z, c] of [[0, -3.5, '#ffd9a0'], [-7, 1, '#ffb070'], [7, 1, '#ffb070']]) { const l = new THREE.PointLight(c, 16, 12); l.position.set(x, 3.8, z); h.s.add(l); }
  return { ...h, clave: 'ocine', nombre: 'Ocine Port Halley', entrada: { x: 0, z: 5.2, h: Math.PI }, altos: [], gente: [[-1, -5.4, 0, 4], [1.6, -5.4, 0, 17], [-1.5, -1, Math.PI, 30], [-6.4, 1.6, 0, 41], [5, 0, 2, 52]].map(([x, z, hh, look]) => ({ x, z, h: hh, look })), muros: [[-4.1, -7, 4.1, -4.1], ...[-6.5, 6.5].map(x => [x - 1.2, 2.05, x + 1.2, 3])],
    sitios: [{ id: 'salir', n: 'Salir', x: 0, z: 6.2, r: 1.2 }, { id: 'ocio:palomitas', n: 'Palomitas', x: 0, z: -3.4, r: 2.6 }, ...[-1, 1].flatMap(s => [0, 1, 2].map(k => ({ id: 'ocio:cine', n: 'Sala ' + (s < 0 ? k + 1 : k + 4), x: s * 9.1, z: -3.5 + k * 3.6, r: 1 })))], estilo: 1, anima() {} };
}
