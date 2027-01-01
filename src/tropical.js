// Tropical Salou (Av. de Carles Buïgas, 39): lo luminoso de la fachada y sus dos salas, dibujado a mano sobre las fotos,
// el video y el dosier del propio local. No se incrusta ninguna imagen suya: todas las texturas se pintan aqui.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './models.js';
import { lienzo, sala, lambert, luzPropia } from './interior.js';
import { TROPICAL_TORRE, TROPICAL_ALA } from './hitos.js';

const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cil = (r, h, n = 12) => new THREE.CylinderGeometry(r, r, h, n), Plano = (w, h) => new THREE.PlaneGeometry(w, h);
const azar = s => { let k = s % 2147483647 || 1; return () => (k = k * 48271 % 2147483647) / 2147483647; };
const rgb = c => new THREE.Color(c);

// ------------------------------------------------------------------ rotulos
const rotulo = (texto, coda, w = 512, h = 128) => lienzo(w, h, g => {
  g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  g.font = `700 ${h * .6}px Georgia,"Times New Roman",serif`; const a = g.measureText(texto).width; g.font = `italic 600 ${h * .3}px Georgia,serif`; const b = coda ? g.measureText(coda).width : 0;
  const k = Math.min(1, (w - 20) / (a + b)), x = (w - (a + b) * k) / 2, y = h * .68; g.save(); g.translate(x, y); g.scale(k, 1);
  g.font = `700 ${h * .6}px Georgia,"Times New Roman",serif`; g.shadowColor = '#ff3b2a'; g.shadowBlur = h * .12; g.strokeStyle = '#fff6ee'; g.lineWidth = h * .055; g.strokeText(texto, 0, 0); g.fillStyle = '#e02a1c'; g.fillText(texto, 0, 0);
  if (coda) { g.font = `italic 600 ${h * .3}px Georgia,serif`; g.shadowBlur = 0; g.strokeStyle = '#10243c'; g.lineWidth = h * .05; g.strokeText(coda, a + 6, -h * .14); g.shadowColor = '#7fd0ff'; g.shadowBlur = h * .08; g.fillStyle = '#fff'; g.fillText(coda, a + 6, -h * .14); }
  g.shadowColor = '#ff3b2a'; g.fillStyle = '#ff5a3c'; g.fillRect(0, h * .08, a * .96, h * .035); g.shadowColor = '#35c8ff'; g.fillStyle = '#35c8ff'; g.fillRect(a * .08, h * .17, a * .9 + b, h * .03); g.restore();
});
const rotuloRojo = (texto, w = 512, h = 64) => lienzo(w, h, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${h * .5}px system-ui,sans-serif`; g.shadowColor = '#ff2a20'; g.shadowBlur = h * .18; g.fillStyle = '#ff5348'; const t = texto.split('').join(String.fromCharCode(8202)); g.fillText(t, w / 2, h / 2, w - 20); g.shadowBlur = 0; g.fillStyle = '#ffd9d2'; g.globalAlpha = .55; g.fillText(t, w / 2, h / 2, w - 20); });
export const cartel = (texto, color) => lienzo(256, 48, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 24px system-ui,sans-serif'; g.shadowColor = color; g.shadowBlur = 8; g.fillStyle = color; g.fillText(texto, 128, 24, 244); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .7; g.fillText(texto, 128, 24, 244); });

// ------------------------------------------------------------------ fachada: rotulos, tiras de led, pantalla y cristal
export function fachadaTropical(scene, M) {
  const marco = ({ o, F }) => { const g = new THREE.Group(); g.position.set(o[0], M.H(o[0] - F[0] * 2, o[1] - F[1] * 2) + .12, o[1]); g.rotation.y = Math.atan2(F[0], F[1]); scene.add(g); return g; };
  const T = marco(TROPICAL_TORRE), A = marco(TROPICAL_ALA);
  const pon = (g, geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  const letras = t => luzPropia({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const azotea = letras(rotulo('TROPICAL', 'Salou'));
  pon(T, Plano(7.2, 1.8), azotea, 0, 15.15, .38); pon(T, Plano(7.2, 1.8), azotea, 3.98, 15.15, -6.35, Math.PI / 2);
  const fusion = lienzo(512, 64, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 34px "Century Gothic",system-ui,sans-serif'; g.fillStyle = '#2a1b12'; g.fillRect(75, 9, 362, 46); g.fillStyle = '#f4efe4'; g.fillText('TROPICAL  FUSION', 256, 33, 345); });
  pon(A, Plano(8, 1.0), letras(fusion), 3.6, 4.95, .22);
  const led = luzPropia({ color: '#fff2dc' }), tiras = [];
  for (let p = 0; p < 4; p++) { const y = 3.5 + p * 3.583 + .19; tiras.push(pon(T, Box(7.4, .05, .04), led, 0, y, .26), pon(T, Box(.04, .05, 12.7), led, 3.91, y, -6.35)); }
  tiras.push(pon(A, Box(18.2, .05, .04), led, 0, 4.68, .22));
  // pantalla gigante, animada
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d'), tv = new THREE.CanvasTexture(cv); tv.colorSpace = THREE.SRGBColorSpace; tv.generateMipmaps = false; tv.minFilter = THREE.LinearFilter;
  pon(T, Box(6.1, 3.0, .2), lambert({ color: '#121214' }), .2, 5.3, .5); pon(T, Plano(5.6, 2.55), luzPropia({ map: tv, color: '#e8e8e8' }), .2, 5.34, .61);
  let ultima = -1;
  const pinta = t => {
    const f = t * 2 | 0; if (f === ultima) return; ultima = f; const tono = (f * 4) % 360;
    const c = g.createLinearGradient(0, 0, 0, 128); c.addColorStop(0, `hsl(${tono},85%,45%)`); c.addColorStop(1, `hsl(${(tono + 70) % 360},80%,16%)`); g.fillStyle = c; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 6; i++) { g.strokeStyle = `hsla(${(tono + i * 40) % 360},95%,80%,.5)`; g.lineWidth = 5; g.beginPath(); g.moveTo(20 + i * 44, -6); g.lineTo(20 + i * 44 + Math.sin(f * .5 + i) * 80, 128); g.stroke(); }
    g.fillStyle = '#140a18'; for (let i = 0; i < 18; i++) { const x = i * 15 + Math.sin(i * 7) * 4, y = 100 + Math.sin(f * 1.4 + i * 2) * 5; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.fillRect(x - 9, y + 6, 18, 40); if (i % 3 === 0) g.fillRect(x + 5, y - 20, 4, 28); }
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 32px Georgia,serif'; g.fillText('TROPICAL', 128, 48, 240); g.font = '600 13px system-ui,sans-serif'; g.fillText((f >> 3) % 2 ? 'MAIN ROOM · HOUSE · SKY GARDEN' : 'TONIGHT · SALOU', 128, 68, 246); tv.needsUpdate = true;
  };
  pinta(0);
  // caja de cristal
  const cristal = new THREE.MeshLambertMaterial({ color: '#9fc8d8', transparent: true, opacity: .24, depthWrite: false, side: THREE.DoubleSide });
  pon(T, Box(1.9, 2.86, 1.1), cristal, -2.47, 12.16, .57);
  const luzCaja = pon(T, Box(1.8, .05, .9), luzPropia({ color: '#ff3fae' }), -2.47, 13.55, .57);
  const y0 = T.position.y, ry = T.rotation.y, local = (x, z) => [TROPICAL_TORRE.o[0] + TROPICAL_TORRE.F[1] * x + TROPICAL_TORRE.F[0] * z, TROPICAL_TORRE.o[1] - TROPICAL_TORRE.F[0] * x + TROPICAL_TORRE.F[1] * z];
  const gogos = [-2.95, -2.0].map((x, i) => ({ p: local(x, .55), look: 3101 + i * 977 }));
  const tvPos = new THREE.Vector3(T.position.x, T.position.y + 5.3, T.position.z);
  return {
    anima(t, noche, cam) {
      azotea.map && azotea.color.setScalar(noche > .25 ? 1 : .72);
      for (const s of tiras) s.visible = noche > .25;
      luzCaja.visible = noche > .25;
      if (!cam || cam.distanceToSquared(tvPos) < 180 * 180) pinta(t);
    },
    gente(C, golpe, noche, sim) { if (noche > .25) gogos.forEach((q, i) => sim.cuerpoDe(q, C, q.p[0], q.p[1], ry, q.look, { y: y0 + 10.73, modo: 'baila' })); },
  };
}

// ------------------------------------------------------------------ texturas de las salas
export const losa = (rep, base = '#121217', junta = '#2c2c36') => lienzo(256, 256, g => { const r = azar(11); g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { g.fillStyle = r() < .5 ? '#1b1b22' : '#0c0c10'; g.fillRect(r() * 256, r() * 256, 3, 3); } g.strokeStyle = junta; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254); }, rep);
const gobo = () => lienzo(256, 256, g => { const r = azar(23); g.translate(128, 128); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let k = 0; k < 42; k++) { const R = 10 + k * 2.6, a = r() * 6.28; g.globalAlpha = .95 - R / 160; g.lineWidth = 4 + r() * 7; g.beginPath(); g.arc(0, 0, R, a, a + .6 + r() * 1.5); g.stroke(); } });
const bambu = semilla => lienzo(512, 384, (g, w, h) => {
  const r = azar(semilla), c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#061a5c'); c.addColorStop(.75, '#1256d8'); c.addColorStop(1, '#58b8ff'); g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const x = r() * w, a = 3 + r() * 9, lejos = i < 22; g.strokeStyle = lejos ? 'rgba(10,40,130,.75)' : 'rgba(3,10,44,.95)'; g.lineWidth = a; g.beginPath(); g.moveTo(x, h); const top = x + (r() - .5) * 50; g.quadraticCurveTo(x + (r() - .5) * 26, h * .5, top, 0); g.stroke();
    g.strokeStyle = 'rgba(150,210,255,.4)'; g.lineWidth = 2; for (let y = 20 + r() * 40; y < h; y += 34 + r() * 30) { const px = x + (top - x) * (1 - y / h); g.beginPath(); g.moveTo(px - a / 2 - 1, y); g.lineTo(px + a / 2 + 1, y); g.stroke(); }
    g.fillStyle = g.strokeStyle; for (let j = 0; j < 7; j++) { g.save(); g.translate(x + (r() - .5) * 60, r() * h * .7); g.rotate(r() * 6.3); g.beginPath(); g.ellipse(14, 0, 16, 2.6, 0, 0, 7); g.fillStyle = 'rgba(3,12,50,.85)'; g.fill(); g.restore(); } }
});
const puntos = () => lienzo(256, 160, (g, w, h) => { g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let y = 5; y < h; y += 10) for (let x = 5; x < w; x += 10) { g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); } });
const capitone = (base, luz, sombra) => lienzo(512, 192, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const p = 56, q = 48;
  for (let j = -1; j <= h / q * 2 + 1; j++) for (let i = -1; i <= w / p + 1; i++) { const x = i * p + (j % 2 ? p / 2 : 0), y = j * q / 2, c = g.createRadialGradient(x - 6, y - 6, 2, x, y, p * .55); c.addColorStop(0, luz); c.addColorStop(1, sombra); g.fillStyle = c; g.beginPath(); g.moveTo(x, y - q / 2); g.lineTo(x + p / 2, y); g.lineTo(x, y + q / 2); g.lineTo(x - p / 2, y); g.closePath(); g.fill(); }
  g.fillStyle = sombra; for (let j = 0; j <= h / q * 2; j++) for (let i = 0; i <= w / p; i++) { g.beginPath(); g.arc(i * p + (j % 2 ? 0 : p / 2), j * q / 2, 4.5, 0, 7); g.fill(); }
});
const calado = rep => lienzo(512, 128, (g, w, h) => { const r = azar(41); g.strokeStyle = '#050507'; g.lineWidth = 4.5; for (let i = 0; i < 230; i++) { const x = r() * w, y = r() * h, R = 9 + r() * 20, a = r() * 6.3; g.beginPath(); g.arc(x, y, R, a, a + 3 + r() * 3.2); g.stroke(); } g.lineWidth = 9; g.strokeRect(0, 0, w, h); }, rep);
const rodela = () => lienzo(256, 256, g => { const r = azar(57); g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); g.fillStyle = '#0a0a10'; for (let y = 6; y < 256; y += 13) for (let x = 6; x < 256; x += 13) { g.beginPath(); const cx = x + (r() - .5) * 6, cy = y + (r() - .5) * 6, R = 3.2 + r() * 3.4; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, d = R * (.7 + r() * .6); g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * d, cy + Math.sin(a) * d); } g.fill(); } g.restore(); g.lineWidth = 7; g.strokeStyle = '#1a1a20'; g.stroke(); });
const celosia = () => lienzo(256, 256, g => { g.fillStyle = '#12060a'; g.fillRect(0, 0, 256, 256); for (let j = 0; j < 11; j++) for (let i = 0; i < 9; i++) { const x = i * 32 + (j % 2 ? 16 : 0), y = j * 24; g.fillStyle = (i * 3 + j) % 7 ? '#ff3a1e' : '#ff7a3a'; g.beginPath(); g.moveTo(x, y - 15); g.lineTo(x + 10, y); g.lineTo(x, y + 15); g.lineTo(x - 10, y); g.closePath(); g.fill(); } });
const marmol = (base, veta, rep) => lienzo(256, 512, (g, w, h) => { const r = azar(71); g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = i % 3 ? veta : 'rgba(20,8,6,.35)'; g.lineWidth = .6 + r() * 2.4; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 44; y += r() * 30 - 6; g.lineTo(x, y); } g.stroke(); } }, rep);
const alfombra = () => lienzo(128, 128, g => { g.fillStyle = '#4a3440'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#b98a98'; g.lineWidth = 3; for (let y = 0; y <= 128; y += 32) for (let x = 0; x <= 128; x += 32) { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 14, y); g.lineTo(x, y + 14); g.lineTo(x - 14, y); g.closePath(); g.stroke(); g.fillStyle = '#8f8f9a'; g.fillRect(x + 13, y + 13, 6, 6); } }, [3, 8]);
export const botellas = (L, x, y, z, n, paso, r, eje = 'z') => { for (let i = 0; i < n; i++) { const c = ['#cfeaff', '#8fd0ff', '#d8e4e8', '#c9a13a', '#3fa45a'][r() * 5 | 0], dx = eje === 'x' ? i * paso : 0, dz = eje === 'z' ? i * paso : 0; L.push(part(Cil(.048, .28, 7), c, x + dx, y + .14, z + dz), part(Cil(.017, .11, 5), c, x + dx, y + .33, z + dz)); } };
export const bailarines = (r, n, x0, x1, z0, z1, mira) => { const G = []; for (let i = 0; i < n; i++) { let x, z, k = 0; do { x = x0 + r() * (x1 - x0); z = z0 + r() * (z1 - z0); } while (G.some(q => Math.hypot(q.x - x, q.z - z) < .85) && ++k < 30); G.push({ x, z, h: mira + (r() - .5) * 2.4, look: r() * 9999 | 0, fase: r() * 4, baila: true }); } return G; };
export const solidos = (h, L) => h.s.add(new THREE.Mesh(mergeGeometries(L), lambert({ vertexColors: true })));

// ------------------------------------------------------------------ sala principal
export function salaPrincipal(calidad) {
  const r = azar(1931), h = sala(18, 14, 4.2, new THREE.MeshPhongMaterial({ map: losa([24, 19]), specular: '#444458', shininess: 70 }), lambert({ color: '#14121c' }), lambert({ color: '#0a0a0f' }));
  const pon = h.pon, L = [], caja = (w, alto, d, c, x, y, z) => L.push(part(Box(w, alto, d), c, x, y, z));
  // fondo: murales de bambu retroiluminados, paneles de puntos y cabina acolchada
  pon(Plano(5.6, 4.1), luzPropia({ map: bambu(3) }), -6.1, 2.07, -6.98); pon(Plano(5.6, 4.1), luzPropia({ map: bambu(8) }), 6.1, 2.07, -6.98);
  const dots = puntos(), dot1 = luzPropia({ map: dots, color: '#6fb4ff' }), dot2 = luzPropia({ map: dots, color: '#6fb4ff' });
  pon(Plano(2.5, 1.55), dot1, -1.4, 2.75, -6.6); pon(Plano(2.5, 1.55), dot2, 1.4, 2.95, -6.55);
  caja(3.1, 1.2, .8, '#101016', 0, .6, -5.3); caja(3.26, .07, .9, '#2a2c34', 0, 1.24, -5.3);
  const cap = capitone('#bfeaf2', '#f2feff', '#4aa4bc'), frente = luzPropia({ map: cap, color: '#d6f6ff' }); pon(Plano(2.86, 1.02), frente, 0, .6, -4.89);
  const tira = luzPropia({ color: '#59e4ff' }); pon(Box(2.9, .05, .04), tira, 0, 1.17, -4.88);
  for (const x of [-2.6, 2.6]) { caja(1.6, .95, .7, '#0e0e13', x, .48, -5.45); for (let y = .2; y < .9; y += .14) caja(1.56, .03, .02, '#2c2e36', x, y, -5.09); }
  for (const x of [-.65, .65]) { L.push(part(Cil(.28, .05, 20), '#0c0c10', x, 1.3, -5.3)); caja(.5, .02, .34, '#c8ccd2', x * .1, 1.29, -5.45); }
  pon(Plano(4.4, 1.1), luzPropia({ map: rotulo('TROPICAL', 'Salou'), transparent: true }), 0, 3.66, -6.9);
  // barra a la derecha: frente calado sobre luz que cambia de color, botellero encendido y techo acolchado
  caja(.8, 1.08, 6.2, '#0d0d12', 7.35, .54, -1.2); caja(.98, .07, 6.3, '#16161d', 7.3, 1.12, -1.2);
  const fondoBarra = luzPropia({ color: '#19c8b4' }); pon(Plano(6.1, .9), fondoBarra, 6.93, .55, -1.2, -Math.PI / 2);
  pon(Plano(6.1, .94), luzPropia({ map: calado([3, 1]), alphaTest: .4, transparent: true }), 6.9, .55, -1.2, -Math.PI / 2);
  caja(.1, 3.1, 6.6, '#1c2230', 8.94, 1.55, -1.2);
  const estante = luzPropia({ color: '#8fe6ff' });
  for (const [y, z, w] of [[1.35, -3.6, 1.3], [1.95, -3.6, 1.3], [1.35, -1.2, 2.7], [1.95, -1.2, 2.7], [1.35, 1.2, 1.3], [1.95, 1.2, 1.3]]) { pon(Box(.26, .045, w), estante, 8.75, y, z); botellas(L, 8.74, y + .03, z - w / 2 + .1, Math.floor(w / .14), .14, r); }
  for (const z of [-3.6, 1.2]) pon(Plano(1.3, 1.25), luzPropia({ color: '#2a7fd0' }), 8.87, 1.93, z, -Math.PI / 2);
  for (const z of [-2.1, -.3]) { L.push(part(Cil(.035, .5, 8), '#d9dde0', 7.3, 1.4, z), part(Cil(.07, .08, 10), '#d9dde0', 7.3, 1.68, z)); }
  const raso = capitone('#8b8fa8', '#c6cade', '#3c4058');
  for (const z of [-2.9, .5]) { pon(Box(2.0, .22, 2.6), lambert({ map: raso }), 7.3, 3.75, z); }
  const cove = luzPropia({ color: '#22d07a' }); for (const z of [-2.9, .5]) { pon(Box(.05, .06, 2.7), cove, 6.27, 3.64, z); pon(Box(2.1, .06, .05), cove, 7.3, 3.64, z + 1.33); pon(Box(2.1, .06, .05), cove, 7.3, 3.64, z - 1.33); }
  for (const z of [-3.2, -1.9, -.6, .7]) { L.push(part(Cil(.2, .08, 14), '#e8e8ee', 6.35, .8, z), part(Cil(.03, .78, 8), '#c4c8cc', 6.35, .39, z), part(Cil(.19, .03, 14), '#c4c8cc', 6.35, .02, z)); }
  // pilares de marmol
  const PIL = [[-4.7, -2.2], [4.5, -2.2], [4.5, 2.9]], mar = lambert({ map: marmol('#8a5048', 'rgba(240,200,185,.4)') });
  for (const [x, z] of PIL) { pon(Box(.68, 4.2, .68), mar, x, 2.1, z); caja(.78, .1, .78, '#1a1216', x, .05, z); for (const [dx, dz] of [[-.45, 0], [.45, 0], [0, .45]]) { L.push(part(Box(.2, .16, .2), '#15151a', x + dx, 3.55, z + dz)); } }
  // pared izquierda: celosia roja, rodela perforada azul y jaula de la gogo
  const cel = luzPropia({ map: celosia() }); pon(Plano(3.4, 3.2), cel, -8.97, 1.9, .9, Math.PI / 2);
  const rod = rodela(), disco1 = luzPropia({ map: rod, transparent: true, color: '#3fb4ff' }), disco2 = luzPropia({ map: rod, transparent: true, color: '#ffb060' });
  pon(Plano(2.7, 2.7), disco1, -8.9, 2.05, -3.6, Math.PI / 2); pon(Plano(1.5, 1.5), disco2, 8.86, 2.6, 2.9, -Math.PI / 2);
  pon(Plano(3.2, .42), luzPropia({ map: rotuloRojo('TROPICAL FUSION'), transparent: true }), -8.9, 3.75, .9, Math.PI / 2);
  const JX = -6.4, JZ = 1.0, hierro = '#c49a62';
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, c = Math.cos(a), s = Math.sin(a); L.push(part(Cil(.018, 1.75, 5), hierro, JX + c * .78, 1.87, JZ + s * .78));
    for (let k = 0; k < 4; k++) { const t0 = k / 4 * 1.5708, t1 = (k + 1) / 4 * 1.5708, x0 = .78 * Math.cos(t0), x1 = .78 * Math.cos(t1), y0 = 2.74 + .7 * Math.sin(t0), y1 = 2.74 + .7 * Math.sin(t1), dr = x1 - x0, dy = y1 - y0, l = Math.hypot(dr, dy);
      const b = Cil(.016, l, 5); b.rotateZ(Math.atan2(-dr, dy)); b.rotateY(-a); L.push(part(b, hierro, JX + c * (x0 + x1) / 2, (y0 + y1) / 2, JZ + s * (x0 + x1) / 2)); } }
  for (const y of [1.0, 2.74]) L.push(part(new THREE.TorusGeometry(.78, .03, 6, 28), hierro, JX, y, JZ, Math.PI / 2));
  L.push(part(Cil(.8, .14, 24), '#2a2024', JX, .93, JZ), part(new THREE.TorusGeometry(.66, .1, 8, 28), '#b02028', JX, 1.04, JZ, Math.PI / 2), part(Cil(.015, .76, 6), '#8a8a90', JX, 3.82, JZ));
  // escalera a la Sky Garden y paso a la sala house
  for (let i = 0; i < 9; i++) caja(1.5, .2 * (i + 1), .3, '#1d1a22', -8.2, .1 * (i + 1), -4.2 - i * .3);
  const borde = luzPropia({ color: '#ffb35a' }); for (let i = 0; i < 9; i++) pon(Box(1.5, .025, .02), borde, -8.2, .2 * (i + 1), -4.04 - i * .3);
  pon(Plano(1.8, .34), luzPropia({ map: cartel('SKY GARDEN ↑', '#ffc04a'), transparent: true }), -8.9, 2.75, -5.1, Math.PI / 2);
  const rojo = luzPropia({ color: '#ff5a2a' }); for (const z of [4.45, 6.15]) pon(Box(.08, 2.7, .08), rojo, 8.92, 1.35, z); pon(Box(.08, .08, 1.78), rojo, 8.92, 2.72, 5.3);
  pon(Plano(1.62, 2.62), luzPropia({ color: '#2a0e0a' }), 8.96, 1.32, 5.3, -Math.PI / 2); pon(Plano(1.7, .32), luzPropia({ map: cartel('SALA HOUSE →', '#ff8a4a'), transparent: true }), 8.9, 3.05, 5.3, -Math.PI / 2);
  // sofas y puerta de la calle
  for (const x of [-7.4, -4.9]) { caja(1.9, .42, .9, '#e8e6ea', x, .22, 6.45); caja(1.9, .5, .24, '#d6d4da', x, .66, 6.86); L.push(part(Cil(.34, .05, 18), '#141419', x, .55, 5.35), part(Cil(.04, .55, 8), '#c4c8cc', x, .28, 5.35)); }
  caja(2.0, 2.5, .08, '#101014', 0, 1.25, 6.95); pon(Plano(1.2, .24), luzPropia({ map: cartel('SALIDA', '#2fbf6a'), transparent: true }), 0, 2.75, 6.88, Math.PI);
  // focos moviles
  for (let z = -3; z <= 3; z += 3) { caja(12, .07, .07, '#2c2e34', 0, 4.02, z); for (let x = -5; x <= 5; x += 2.5) L.push(part(Cil(.13, .28, 10), '#111116', x, 3.82, z)); }
  solidos(h, L);
  // baldosas con dibujo y las flores de luz que giran por el suelo
  const inc = alfombra(); inc.repeat.set(2, 2); for (const [x, z] of [[-2.8, 4.2], [2.2, 3.6], [-1.6, -2.6], [5.6, 4.4]]) pon(Plano(.9, .9).rotateX(-Math.PI / 2), lambert({ map: inc }), x, .008, z, .4);
  const flor = gobo(), flores = ['#35d8ff', '#ff3fb4', '#2f7bff', '#ff5a3a', '#35d8ff', '#b54bff'].map((c, i) => pon(Plano(1.7, 1.7).rotateX(-Math.PI / 2), luzPropia({ map: flor, color: c, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false }), 0, .02 + i * .002, 0));
  const haces = []; for (let i = 0; i < 4; i++) haces.push(pon(new THREE.ConeGeometry(.55, 4.2, 16, 1, true).translate(0, -2.1, 0), luzPropia({ color: '#35d8ff', transparent: true, opacity: .08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [-5, 5, -2.5, 2.5][i], 3.8, [-3, -3, 3, 3][i]));
  const TONOS = ['#2a6cff', '#ff2fa0', '#22d8ff', '#ff4a30'].map(rgb), luces = [0, 1, 2].map(() => { const l = new THREE.PointLight('#2a6cff', 16, 12); h.s.add(l); return l; });
  h.s.add(new THREE.HemisphereLight('#8a90d8', '#2a1c34', 1.45));
  const gente = bailarines(r, [10, 18, 26][calidad] ?? 18, -3.8, 3.6, -3.4, 4.2, Math.PI);
  gente.push({ x: 0, z: -6.05, h: 0, look: 4177, fase: 0, baila: true }, { x: JX, z: JZ, y: 1.0, h: Math.PI / 2, look: 2203, fase: .5, baila: true }, { x: 8.15, z: -2.4, h: -Math.PI / 2, look: r() * 9999 | 0 }, { x: 8.15, z: .2, h: -Math.PI / 2, look: r() * 9999 | 0 }, { x: 6.0, z: -1.9, h: Math.PI / 2, look: r() * 9999 | 0 }, { x: -6.1, z: 5.6, h: 2.2, look: r() * 9999 | 0 });
  return {
    ...h, clave: 'disco:Tropical Salou', nombre: 'Tropical Salou', estilo: 1, entrada: { x: 0, z: 4.6, h: Math.PI }, desde: { x: 7.5, z: 5.3, h: -Math.PI / 2 }, gente,
    altos: PIL.map(([x, z]) => [x - .34, z - .34, x + .34, z + .34]),
    muros: [[-1.65, -7, 1.65, -4.85], [-3.45, -5.85, 3.45, -5.05], [6.85, -4.4, 9, 2.0], [JX - .8, JZ - .8, JX + .8, JZ + .8], [-9, -7, -7.4, -4.0], [-8.4, 6, -3.9, 7], ...PIL.map(([x, z]) => [x - .34, z - .34, x + .34, z + .34])],
    pista: [-3.8, -3.6, 3.8, 4.2],
    sitios: [{ id: 'salir', n: 'Salir', x: 0, z: 6.4, r: 1.2 }, { id: 'sala:house', n: 'Sala House', x: 8.2, z: 5.3, r: 1.2 }, { id: 'barra', n: 'Barra', x: 6.2, z: -1.2, r: 1.6 }, { id: 'dj', n: 'DJ', x: 0, z: -4.3, r: 1.0 }],
    anima(dt, t, golpe) {
      const b = Math.floor(golpe), p = Math.exp(-(golpe % 1) * 4), acorde = (b >> 4) % 4;
      flores.forEach((m, i) => { const a = t * (.22 + i * .05) * (i % 2 ? 1 : -1) + i * 1.05; m.position.x = Math.sin(a) * (2 + i * .7); m.position.z = Math.cos(a * 1.4 + i) * 3.4 + .4; m.rotation.y = t * (i % 2 ? .7 : -.5); m.material.opacity = .45 + .35 * p; });
      luces.forEach((l, i) => { const a = t * (.6 + i * .2) + i * 2.1; l.position.set(Math.sin(a) * 4.5, 3.3, Math.cos(a * 1.3) * 3.5); l.intensity = 9 + 17 * p; l.color.copy(TONOS[(i + acorde) % 4]); });
      haces.forEach((m, i) => { m.rotation.set(Math.sin(t * .9 + i * 1.7) * .55, 0, Math.cos(t * .7 + i * 2.3) * .55); m.material.opacity = .022 + .045 * p; m.material.color.copy(TONOS[(acorde + 2) % 4]); });
      fondoBarra.color.setHSL((.46 + .09 * Math.sin(t * .23)) % 1, .9, .34 + .1 * p); cove.color.setHSL(.4 + .2 * (acorde % 2), .9, .5);
      dot1.color.setHSL(.58, .9, .4 + .35 * p); dot2.color.setHSL((.58 + (b % 2) * .28) % 1, .9, .4 + .35 * (1 - p));
    },
  };
}

// ------------------------------------------------------------------ sala house
export function salaHouse(calidad) {
  const r = azar(977), h = sala(14, 12, 3.8, new THREE.MeshPhongMaterial({ map: losa([19, 16], '#171318', '#332a30'), specular: '#3a3034', shininess: 60 }), lambert({ color: '#171016' }), lambert({ color: '#140a0c' }));
  const pon = h.pon, L = [], caja = (w, alto, d, c, x, y, z) => L.push(part(Box(w, alto, d), c, x, y, z)), o = new THREE.Object3D();
  // pared de bombillas, columnas de tubos y techo de tubos colgantes
  const rejilla = (geo, P, giro) => { const m = new THREE.InstancedMesh(geo, luzPropia({ color: '#ffffff' }), P.length); P.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.rotation.set(...(giro || [0, 0, 0])); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, rgb('#ffd9a0')); }); h.s.add(m); return m; };
  const NC = 21, NF = 7, bombillas = rejilla(new THREE.SphereGeometry(.085, 10, 7), Array.from({ length: NC * NF }, (_, i) => [(i % NC - (NC - 1) / 2) * .38, 1.35 + (i / NC | 0) * .27, -5.9]));
  for (let i = 0; i < NC * NF; i++) L.push(part(Cil(.13, .04, 12), '#2a2226', (i % NC - (NC - 1) / 2) * .38, 1.35 + (i / NC | 0) * .27, -5.97, Math.PI / 2));
  const columnas = rejilla(Cil(.075, .8, 10), [-4.75, 4.75].flatMap(x => Array.from({ length: 11 }, (_, i) => [x, .75 + i * .23, -5.55])), [0, 0, Math.PI / 2]);
  const techo = rejilla(Cil(.055, .42, 8), Array.from({ length: 19 * 5 }, (_, i) => [(i % 19 - 9) * .44 + (r() - .5) * .08, 3.3 - r() * .16, -5.3 + (i / 19 | 0) * .34]));
  // barra de piedra azul
  const piedra = lambert({ map: marmol('#1c3670', 'rgba(150,190,255,.45)', [6, 1]), emissive: '#0c1c4c' });
  pon(Box(8.6, 1.08, .7), piedra, 0, .54, -4.35); caja(8.75, .07, .85, '#18181e', 0, 1.12, -4.35); caja(8.4, .06, .3, '#2a2226', 0, 1.12, -5.75);
  const zocalo = luzPropia({ color: '#2a5cff' }); pon(Box(8.6, .05, .03), zocalo, 0, .09, -3.98);
  botellas(L, -3.6, 1.15, -5.72, 46, .16, r, 'x'); for (const x of [-2.4, 1.8]) caja(.4, .26, .06, '#9aa0ac', x, 1.3, -4.5);
  // rodelas naranjas, paredes de casetones y pantallas
  const rod = rodela(), disc = luzPropia({ map: rod, transparent: true, color: '#ff6a2a' });
  for (const [x, z, d, ry] of [[-6.96, -2.4, 2.4, 1], [6.96, -2.4, 2.4, -1], [6.96, 2.2, 1.7, -1]]) pon(Plano(d, d), disc, x, 1.9, z, ry * Math.PI / 2);
  for (const x of [-6.9, 6.9]) for (let i = 0; i < 16; i++) { const z = -.8 + r() * 2.2, y = .4 + r() * 2.8; caja(.12, .24 + r() * .5, .2 + r() * .5, ['#4a1c14', '#5a2618', '#35130f'][i % 3], x, y, z); }
  for (let z = -3; z <= 5; z += 1.6) caja(14, .14, .16, '#4a1a14', 0, 3.7, z); for (let x = -6; x <= 6; x += 2) caja(.16, .12, 12, '#3c1410', x, 3.72, 0);
  const verde = luzPropia({ color: '#1fe06a' }); pon(Box(8.5, .05, .05), verde, 0, 3.55, -3.4);
  const tv = () => luzPropia({ map: lienzo(256, 144, g => { g.fillStyle = '#0a1a50'; g.fillRect(0, 0, 256, 144); g.fillStyle = '#9fd4ff'; g.textAlign = 'center'; g.font = '700 34px Georgia,serif'; g.fillText('TROPICAL', 128, 70, 240); g.font = '600 26px system-ui,sans-serif'; g.fillText('HOUSE ROOM', 128, 108, 240); }) });
  for (const x of [-3.6, 3.6]) { const m = pon(Plano(1.5, .84), tv(), x, 3.05, -3.55); m.rotation.set(.3, -x * .08, 0, 'YXZ'); }
  // cabina del dj a la izquierda
  caja(.8, 1.1, 2.2, '#121216', -5.9, .55, 1.0); caja(.9, .06, 2.3, '#3a3c44', -5.85, 1.13, 1.0); for (const z of [.45, 1.55]) L.push(part(Cil(.26, .05, 18), '#0c0c10', -5.85, 1.19, z));
  const neonDj = luzPropia({ color: '#ff5a2a' }); for (const y of [.35, .75]) pon(Box(.03, .05, 2.0), neonDj, -5.49, y, 1.0);
  // paso a la sala principal
  const borde = luzPropia({ color: '#3fb4ff' }); for (const z of [3.35, 5.05]) pon(Box(.08, 2.7, .08), borde, -6.92, 1.35, z); pon(Box(.08, .08, 1.78), borde, -6.92, 2.72, 4.2);
  pon(Plano(1.62, 2.62), luzPropia({ color: '#08122e' }), -6.96, 1.32, 4.2, Math.PI / 2); pon(Plano(1.9, .3), luzPropia({ map: cartel('← SALA PRINCIPAL', '#5ac8ff'), transparent: true }), -6.9, 3.05, 4.2, Math.PI / 2);
  for (const z of [-.6, .9, 2.4]) { L.push(part(Cil(.34, .05, 18), '#141419', 5.7, .96, z), part(Cil(.04, .95, 8), '#c4c8cc', 5.7, .48, z)); }
  solidos(h, L);
  pon(Plano(2.6, 7.4).rotateX(-Math.PI / 2), lambert({ map: alfombra() }), 0, .006, .9);
  const luzBarra = [-2.6, 2.6].map(x => { const l = new THREE.PointLight('#ffc27a', 9, 9); l.position.set(x, 2.5, -4.2); h.s.add(l); return l; });
  const luzDisco = [[-5.8, '#ff4a1a'], [5.8, '#2a4cff']].map(([x, c]) => { const l = new THREE.PointLight(c, 11, 9); l.position.set(x, 2.2, 0); h.s.add(l); return l; });
  h.s.add(new THREE.HemisphereLight('#c09a94', '#3a241c', 1.35));
  const gente = bailarines(r, [7, 13, 18][calidad] ?? 13, -2.6, 3.4, -2.4, 4.4, Math.PI);
  gente.push({ x: -6.45, z: 1.0, h: Math.PI / 2, look: 5521, fase: .2, baila: true }, { x: -1.4, z: -5.05, h: 0, look: r() * 9999 | 0 }, { x: 2.2, z: -5.05, h: 0, look: r() * 9999 | 0 }, { x: 5.2, z: .9, h: -Math.PI / 2, look: r() * 9999 | 0 }, { x: 1.9, z: -3.6, h: Math.PI, look: r() * 9999 | 0 });
  const calida = rgb('#ffd9a0'), tenue = rgb('#7a5a38'), c = new THREE.Color();
  let ultimo = -1;
  return {
    ...h, clave: 'disco:Tropical Salou:house', nombre: 'Tropical Salou · Sala House', estilo: 0, entrada: { x: -4.2, z: 3.9, h: 2.62 }, desde: { x: -4.2, z: 3.9, h: 2.62 }, gente, altos: [],
    muros: [[-4.4, -6, 4.4, -3.95], [-5.2, -6, -4.3, -5.3], [4.3, -6, 5.2, -5.3], [-6.35, -.2, -5.45, 2.2], [5.35, -1, 6.05, 2.8]],
    pista: [-2.8, -2.6, 3.6, 4.6],
    sitios: [{ id: 'sala:main', n: 'Sala principal', x: -6.2, z: 4.2, r: 1.2 }, { id: 'barra', n: 'Barra', x: 0, z: -3.4, r: 1.5 }, { id: 'dj', n: 'DJ', x: -4.9, z: 1.0, r: 1.0 }],
    anima(dt, t, golpe) {
      const b = Math.floor(golpe), p = Math.exp(-(golpe % 1) * 4);
      if (b !== ultimo) { ultimo = b; const m = (b >> 4) % 3; for (let i = 0; i < NC * NF; i++) { const x = i % NC, y = i / NC | 0, on = m === 0 ? true : m === 1 ? (x + b) % 5 < 3 : Math.abs(Math.hypot(x - 10, (y - 3) * 1.6) - (b % 8) * 1.6) < 2; bombillas.setColorAt(i, c.copy(on ? calida : tenue)); } bombillas.instanceColor.needsUpdate = true; }
      columnas.material.color.setScalar(.75 + .25 * p); techo.material.color.setScalar(.7 + .3 * (1 - p));
      luzBarra.forEach(l => { l.intensity = 7 + 5 * p; }); luzDisco.forEach((l, i) => { l.intensity = 6 + 12 * ((b + i) % 2 ? p : 1 - p); });
      disc.color.setHSL(.04 + .02 * Math.sin(t * .4), 1, .5 + .12 * p); verde.color.setHSL(.4, .85, .35 + .2 * p);
    },
  };
}
