// Frentes de las demas discotecas.
// Enjoy: segun el video de enjoysalou.com. Masia Catalana: segun las fotos de salou.com. Nikita: foto de salir.com. Lotus: foto de ideasdeocio.com.
// El resto no tiene ninguna foto publicada de su fachada: son diseños propios del juego, no copias.
// Todo se pinta aqui; no se incrusta ninguna imagen ni marca de terceros.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './models.js';
import { lienzo, lambert, luzPropia } from './interior.js';

const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Plano = (w, h) => new THREE.PlaneGeometry(w, h);
const azar = s => { let k = s % 2147483647 || 1; return () => (k = k * 48271 % 2147483647) / 2147483647; };

// frente de un local: origen en el pie del muro, z hacia la calle, x a la derecha del que mira
function marco(scene, W, x, z, F) {
  const g = new THREE.Group(); g.position.set(x, W.groundY(x + F[0] * 1.2, z + F[1] * 1.2), z); g.rotation.y = Math.atan2(F[0], F[1]); scene.add(g);
  const L = [], luces = [];
  const pon = (geo, mat, px, py, pz, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.y = ry; g.add(m); return m; };
  const caja = (x0, x1, y0, y1, z0, z1, c) => L.push(part(Box(x1 - x0, y1 - y0, z1 - z0), c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  // pintado que brilla: de dia se apaga
  const pintado = (w, h, px, py, pz, pinta, res = 96, dia = .72, o = {}) => { const m = luzPropia({ map: lienzo(Math.min(1024, w * res | 0), Math.min(512, h * res | 0), pinta), transparent: true, depthWrite: false, ...o }); pon(Plano(w, h), m, px, py, pz); luces.push([m, dia]); return m; };
  const tira = (x0, x1, y, pz, color, grueso = .06) => { const m = luzPropia({ color }); pon(Box(x1 - x0, grueso, .05), m, (x0 + x1) / 2, y, pz); luces.push([m, .45, new THREE.Color(color)]); return m; };
  const cierra = () => { g.add(new THREE.Mesh(mergeGeometries(L), lambert({ vertexColors: true }))); };
  const anima = noche => { const de = noche > .25; for (const [m, dia, c] of luces) { if (c) m.color.copy(c).multiplyScalar(de ? 1 : dia); else m.color.setScalar(de ? (m.userData.noche || .92) : dia); } };
  return { g, pon, caja, pintado, tira, cierra, anima };
}
// puerta doble de cristal oscuro con cordon de entrada
function puerta(f, x, marcoColor, luz) {
  f.caja(x - 1.3, x + 1.3, 0, 2.85, .02, .16, marcoColor); f.caja(x - 1.05, x + 1.05, 0, 2.55, .16, .2, '#0d0a12'); f.caja(x - .03, x + .03, 0, 2.55, .2, .22, marcoColor);
  for (const d of [-.22, .22]) f.caja(x + d - .025, x + d + .025, .95, 1.55, .2, .27, '#c8a44a');
  f.tira(x - 1.3, x + 1.3, 2.92, .2, luz);
  for (const s of [-1, 1]) { for (const z of [.55, 1.65]) { f.caja(x + s * 1.55 - .04, x + s * 1.55 + .04, -.3, 1.0, z - .04, z + .04, '#b8bcc4'); f.caja(x + s * 1.55 - .07, x + s * 1.55 + .07, 1.0, 1.08, z - .07, z + .07, '#c8a44a'); } f.caja(x + s * 1.55 - .03, x + s * 1.55 + .03, .84, .92, .55, 1.65, '#8a1228'); }
  f.caja(x - 1.4, x + 1.4, -.9, .03, .02, 1.7, '#3a1018');
}
const texto = (g, t, x, y, tam, color, halo, fuente = 'system-ui,sans-serif', peso = 900, max) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${peso} ${tam}px ${fuente}`; g.shadowColor = halo; g.shadowBlur = tam * .28; g.fillStyle = color; g.fillText(t, x, y, max); g.shadowBlur = 0; g.fillText(t, x, y, max); };

// ------------------------------------------------------------------ Enjoy
function enjoy(f) {
  f.caja(-5.6, 5.6, -.9, 4.5, -.1, .06, '#0c0d12'); f.caja(-5.7, 5.7, 4.5, 4.65, -.2, .3, '#16181f');
  // ovalo y letras en lo alto
  f.caja(-.05, .05, 4.5, 5.0, 0, .1, '#1a1c22');
  f.pintado(7.4, 1.7, -.6, 5.3, .34, g => { const w = g.canvas.width, h = g.canvas.height; g.fillStyle = '#0a0c14'; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 6, h / 2 - 6, 0, 0, 7); g.fill(); g.strokeStyle = '#3a8cff'; g.lineWidth = 6; g.stroke(); texto(g, 'enjoy salou', w / 2, h * .52, h * .46, '#f4f9ff', '#4aa0ff', '"Century Gothic",Futura,system-ui,sans-serif', 'italic 700', w * .86); }, 96, .8);
  // tira escalonada
  f.tira(-5.6, -2.2, 3.95, .1, '#58b4ff', .09); f.tira(-2.2, 1.0, 4.3, .1, '#58b4ff', .09); f.tira(1.0, 5.6, 3.95, .1, '#58b4ff', .09);
  // logotipo redondo «eS»
  f.pintado(1.55, 1.55, -.9, 3.25, .12, g => { const s = g.canvas.width, c = s / 2; g.fillStyle = '#08131c'; g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.fill(); g.strokeStyle = '#bff0ff'; g.shadowColor = '#60d0ff'; g.shadowBlur = s * .08; g.lineWidth = s * .07; g.beginPath(); g.arc(c, c, c - s * .09, 0, 7); g.stroke(); texto(g, 'eS', c, c * 1.02, s * .5, '#e8fcff', '#60d0ff', '"Century Gothic",system-ui,sans-serif', 'italic 700'); }, 128, .8);
  puerta(f, -.9, '#1c1f28', '#58b4ff');
  // escaparates de cristal a la izquierda
  for (const x of [-4.6, -3.2]) { f.caja(x - .62, x + .62, .1, 2.85, .06, .12, '#2a2e3a'); f.pintado(1.1, 2.6, x, 1.47, .13, g => { const h = g.canvas.height, w = g.canvas.width, c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#1c3c78'); c.addColorStop(1, '#0a0e20'); g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(160,210,255,.55)'; for (let i = 0; i < 9; i++) g.fillRect((i * 37) % w, h * (.2 + (i % 4) * .12), 3, h * .12); }, 64, .55); }
  // toldo de tela blanca recogida, a la derecha, iluminado de azul
  const tela = g => { const w = g.canvas.width, h = g.canvas.height; for (let i = 0; i < 9; i++) { const c = g.createLinearGradient(i * w / 9, 0, (i + 1) * w / 9, 0); c.addColorStop(0, '#6c90d8'); c.addColorStop(.5, '#e8f2ff'); c.addColorStop(1, '#6c90d8'); g.fillStyle = c; g.beginPath(); g.moveTo(i * w / 9, 0); g.lineTo((i + 1) * w / 9, 0); g.lineTo((i + 1) * w / 9, h * .8); g.quadraticCurveTo((i + .5) * w / 9, h, i * w / 9, h * .8); g.fill(); } };
  f.pintado(4.2, 2.3, 3.4, 3.0, 1.9, tela, 72, .85, { side: THREE.DoubleSide });
  const techo = f.pintado(4.2, 1.9, 3.4, 4.15, .96, tela, 48, .85, { side: THREE.DoubleSide }); f.g.children.find(m => m.material === techo).rotation.x = -Math.PI / 2;
  for (const x of [1.3, 5.5]) f.caja(x - .08, x + .08, -.9, 4.2, 1.84, 2.0, '#14161c');
  f.tira(1.3, 5.5, 4.2, 1.96, '#58b4ff');
}

// ------------------------------------------------------------------ diseños propios para los que no tienen foto
const barra = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const DISEÑOS = {
  'La Cage': { muro: '#100a10', luz: '#ff2f8e', rotulo: 'LA CAGE', fuente: 'Georgia,serif', fondo: (g, w, h) => { barra(g, 0, 0, w, h, '#1a0c16'); for (let x = 18; x < w; x += 34) { const c = g.createLinearGradient(x, 0, x + 9, 0); c.addColorStop(0, '#5a3c14'); c.addColorStop(.5, '#e8c060'); c.addColorStop(1, '#5a3c14'); barra(g, x, 0, 9, h, c); } barra(g, 0, h * .16, w, 9, '#c89a3c'); barra(g, 0, h * .8, w, 9, '#c89a3c'); } },
  Medusa: { muro: '#0e2430', luz: '#38f0d0', rotulo: 'MEDUSA', fuente: 'Georgia,serif', fondo: (g, w, h) => { const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#123c4c'); c.addColorStop(1, '#08141e'); barra(g, 0, 0, w, h, c); g.lineCap = 'round'; for (let i = 0; i < 22; i++) { g.strokeStyle = i % 3 ? 'rgba(60,240,208,.6)' : 'rgba(180,90,255,.7)'; g.lineWidth = 3 + i % 3 * 2; g.beginPath(); const x = i * w / 21; g.moveTo(x, 0); g.bezierCurveTo(x + 46, h * .3, x - 46, h * .6, x + 18, h); g.stroke(); } } },
  'Koko Drink': { muro: '#6a4a2a', luz: '#20e0c0', rotulo: 'KOKO DRINK', fuente: '"Trebuchet MS",system-ui,sans-serif', fondo: (g, w, h) => { const r = azar(5); for (let x = 0; x < w; x += 22) { barra(g, x, 0, 22, h, `hsl(28,${38 + r() * 14}%,${24 + r() * 14}%)`); barra(g, x, 0, 2, h, '#24140a'); } g.fillStyle = 'rgba(30,150,90,.85)'; for (const cx of [w * .08, w * .92]) for (let i = 0; i < 9; i++) { g.save(); g.translate(cx, h * .25); g.rotate(i * .7); g.beginPath(); g.ellipse(46, 0, 52, 10, 0, 0, 7); g.fill(); g.restore(); } } },
  'Discoteca 555': { muro: '#0c0c0c', luz: '#ffd21c', rotulo: '555', fuente: 'Impact,"Arial Narrow",sans-serif', fondo: (g, w, h) => { barra(g, 0, 0, w, h, '#0e0e10'); g.fillStyle = '#ffd21c'; for (let y = 8; y < h; y += 20) for (let x = 8; x < w; x += 20) { const k = Math.max(0, Math.sin(x * .011 + y * .02)); g.beginPath(); g.arc(x, y, 1 + k * 4, 0, 7); g.fill(); } } },
  Pk2: { muro: '#2a2c30', luz: '#ff7a14', rotulo: 'PK2', fuente: 'Impact,"Arial Narrow",sans-serif', fondo: (g, w, h) => { barra(g, 0, 0, w, h, '#33363c'); for (let x = 0; x < w; x += 16) barra(g, x, 0, 7, h, '#26282d'); for (let x = -40; x < w; x += 60) { g.fillStyle = '#ff7a14'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 30, h); g.lineTo(x + 60, h - 34); g.lineTo(x + 30, h - 34); g.fill(); } } },
  Offidown: { muro: '#0a1630', luz: '#3a80ff', rotulo: 'OFFIDOWN', fuente: '"Arial Narrow",system-ui,sans-serif', fondo: (g, w, h) => { barra(g, 0, 0, w, h, '#0c1834'); const r = azar(31); for (let i = 0; i < 60; i++) { const x = r() * w, a = 20 + r() * 90; barra(g, x, h - a, 8, a, `rgba(58,128,255,${.25 + r() * .5})`); } } },
  'El Cielo': { muro: '#3a6ab0', luz: '#bfe4ff', rotulo: 'EL CIELO', fuente: 'Georgia,serif', fondo: (g, w, h) => { const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#15306a'); c.addColorStop(1, '#7ab0e8'); barra(g, 0, 0, w, h, c); const r = azar(8); g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 16; i++) { const x = r() * w, y = h * (.35 + r() * .6); for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + k * 16, y + (r() - .5) * 10, 10 + r() * 14, 0, 7); g.fill(); } } for (let i = 0; i < 40; i++) { g.fillStyle = '#fff'; g.fillRect(r() * w, r() * h * .4, 2, 2); } } },
};
function propio(f, D, ancho) {
  const A = ancho / 2, px = -ancho * .16;
  f.caja(-A, A, -.9, 3.9, -.1, .04, D.muro); f.caja(-A - .1, A + .1, 3.9, 4.08, -.2, .28, '#14141a');
  f.pintado(ancho - .2, 3.75, 0, 1.95, .06, g => D.fondo(g, g.canvas.width, g.canvas.height), 80, .8, { transparent: false, depthWrite: true });
  f.tira(-A, A, 3.82, .12, D.luz, .08); f.tira(-A, A, .1, .12, D.luz);
  for (const s of [-1, 1]) f.caja(s * A - .14, s * A + .14, -.9, 4.05, 0, .24, '#14141a');
  puerta(f, px, '#1a1a22', D.luz);
  // visera y rotulo
  f.caja(px - 1.7, px + 1.7, 3.05, 3.2, 0, 1.0, '#14141a'); f.tira(px - 1.7, px + 1.7, 3.1, 1.02, D.luz);
  const w = Math.min(ancho - .4, 6.4);
  f.caja(-w / 2, w / 2, 3.95, 5.15, 1.12, 1.24, '#0c0c10'); for (const s of [-1, 1]) f.caja(s * w * .4 - .03, s * w * .4 + .03, 4.0, 4.06, 0, 1.14, '#2a2c32');
  f.pintado(w - .1, 1.14, 0, 4.55, 1.26, g => { const cw = g.canvas.width, ch = g.canvas.height; texto(g, D.rotulo, cw / 2, ch * .54, ch * .72, '#fff', D.luz, D.fuente, 700, cw * .92); g.strokeStyle = D.luz; g.lineWidth = 5; g.strokeRect(4, 4, cw - 8, ch - 8); }, 96, .85);
  // carteleras a la derecha de la puerta
  for (let i = 0, x = px + 2.6; x < A - .7; x += 1.35, i++) { f.caja(x - .52, x + .52, .75, 2.45, .06, .11, '#c4c8d0'); f.pintado(.94, 1.6, x, 1.6, .12, g => { const cw = g.canvas.width, ch = g.canvas.height, c = g.createLinearGradient(0, 0, cw, ch); c.addColorStop(0, D.luz); c.addColorStop(1, '#120a1c'); barra(g, 0, 0, cw, ch, c); texto(g, ['FRI', 'SAT', 'SUN'][i % 3], cw / 2, ch * .2, cw * .3, '#fff', '#000'); texto(g, D.rotulo, cw / 2, ch * .5, cw * .24, '#fff', '#000', D.fuente, 900, cw * .9); texto(g, '23:00', cw / 2, ch * .82, cw * .2, '#fff', '#000'); }, 80, .8); }
}

// ------------------------------------------------------------------ Masia Catalana: masia de piedra con torre entre pinos
function masia(f) {
  const piedra = lambert({ map: lienzo(256, 256, g => { const r = azar(77); barra(g, 0, 0, 256, 256, '#8c7c66'); for (let y = 0, j = 0; y < 256; j++) { const a = 16 + r() * 10; for (let x = -(j % 2) * 14; x < 256;) { const w = 20 + r() * 26; g.fillStyle = `hsl(${30 + r() * 10},${18 + r() * 14}%,${44 + r() * 20}%)`; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, w - 3, a - 3, 6); g.fill(); x += w; } y += a; } }, [1, 1]) });
  const muro = (x0, x1, y0, y1, z0, z1) => { const geo = Box(x1 - x0, y1 - y0, z1 - z0), uv = geo.attributes.uv, D = [[z1 - z0, y1 - y0], [z1 - z0, y1 - y0], [x1 - x0, z1 - z0], [x1 - x0, z1 - z0], [x1 - x0, y1 - y0], [x1 - x0, y1 - y0]]; for (let i = 0; i < uv.count; i++) { const [a, b] = D[i / 4 | 0]; uv.setXY(i, uv.getX(i) * a / 2.6, uv.getY(i) * b / 2.6); } f.pon(geo, piedra, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  muro(-8.5, -2.4, -.9, 3.2, -5, -.2); muro(-2.4, 1.6, -.9, 8.2, -4.2, .25); muro(1.6, 7.4, -.9, 5.8, -5.4, -.1);
  for (const [x0, x1, y, z0, z1] of [[-8.8, -2.4, 3.2, -5.3, .15], [1.6, 7.7, 5.8, -5.7, .2]]) f.caja(x0, x1, y, y + .28, z0, z1, '#a85a38');
  f.caja(-2.55, 1.75, 8.2, 8.45, -4.35, .4, '#a85a38');
  // huecos: arco, ventanas y porton de madera
  const hueco = (x, y, w, h, z, arco, c = '#1c140e') => { f.caja(x - w / 2 - .12, x + w / 2 + .12, y - .1, y + h + .08, z, z + .05, '#c4b49a'); f.caja(x - w / 2, x + w / 2, y, y + h, z + .03, z + .09, c); if (arco) { f.pon(new THREE.CircleGeometry(w / 2 + .12, 16, 0, Math.PI), lambert({ color: '#c4b49a' }), x, y + h, z + .055); f.pon(new THREE.CircleGeometry(w / 2, 16, 0, Math.PI), lambert({ color: c }), x, y + h, z + .095); } };
  hueco(-.4, 0, 1.5, 2.2, .25, true, '#4a2e18'); hueco(-.4, 4.1, .7, .9, .25, true); hueco(-.4, 6.7, .55, .7, .25, true);
  hueco(4.4, 0, 2.2, 2.4, -.1, false, '#3a2414'); for (const x of [2.9, 5.7]) hueco(x, 3.6, .9, 1.15, -.1, false); for (const x of [-7, -4.6]) hueco(x, 1.2, .8, .9, -.2, false);
  // ruedas de molino en el patio
  const gris = '#a8a298'; f.caja(-7.2, -3.4, -.6, .3, 2.6, 4.6, '#8a8276');
  f.caja(-6.6, -5.6, .3, .9, 3.1, 4.1, gris);
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(.75, 1.5, 18), lambert({ color: gris })); c1.position.set(-6.1, 1.65, 3.6); c1.rotation.z = .25; f.g.add(c1);
  const c2 = new THREE.Mesh(new THREE.CylinderGeometry(.55, .65, 1.5, 18), lambert({ color: gris })); c2.position.set(-4.4, .9, 3.6); c2.rotation.z = Math.PI / 2 - .12; f.g.add(c2);
  f.tira(-1.5, .7, 2.9, .4, '#ffc870', .05);
  f.pintado(2.8, .55, 4.4, 2.95, .02, g => { const w = g.canvas.width, h = g.canvas.height; barra(g, 0, 0, w, h, '#2c1c10'); texto(g, 'MASIA CATALANA', w / 2, h * .55, h * .52, '#f4e0b8', '#000', 'Georgia,serif', 700, w * .92); }, 128, .9);
}

// ------------------------------------------------------------------ Nikita: esquina blanca, puerta roja encendida, apliques y barra fuera
function nikita(f) {
  f.caja(-5, 5, -.9, 3.9, -.1, .04, '#d8d4d6'); f.caja(-5.1, 5.1, 3.9, 4.2, -.2, .5, '#e4e0e2');
  // hueco de entrada con luz calida y hojas rojas
  f.caja(-3.3, -.5, 0, 3.0, .02, .1, '#7a1410');
  f.pintado(2.4, 2.7, -1.9, 1.36, .12, g => { const w = g.canvas.width, h = g.canvas.height, c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#ffd040'); c.addColorStop(.4, '#e8501c'); c.addColorStop(1, '#3a0408'); barra(g, 0, 0, w, h, c); barra(g, w * .24, h * .3, w * .44, h * .7, '#14040a'); for (const x of [.08, .72]) { barra(g, w * x, h * .34, w * .2, h * .66, '#a01c14'); g.strokeStyle = '#3a0806'; g.lineWidth = 6; g.beginPath(); g.arc(w * (x + .1), h * .56, w * .065, 0, 7); g.stroke(); } }, 110, .8, { transparent: false, depthWrite: true });
  for (const x of [-3.38, -.42]) f.caja(x - .08, x + .08, 0, 3.08, .02, .2, '#c8c2c4');
  // ventanal con la silueta y el nombre
  f.caja(.1, 1.9, .7, 2.95, .02, .08, '#b8b4ba');
  f.pintado(1.64, 2.1, 1.0, 1.82, .1, g => { const w = g.canvas.width, h = g.canvas.height; barra(g, 0, 0, w, h, '#2a242c'); g.fillStyle = 'rgba(240,236,240,.85)'; g.beginPath(); g.arc(w * .5, h * .22, w * .13, 0, 7); g.fill(); g.beginPath(); g.moveTo(w * .22, h * .72); g.quadraticCurveTo(w * .3, h * .34, w * .5, h * .34); g.quadraticCurveTo(w * .78, h * .36, w * .72, h * .72); g.fill(); texto(g, 'NIKITA', w / 2, h * .84, w * .24, '#fff', '#ff60a0', 'Impact,"Arial Narrow",sans-serif', 400, w * .92); }, 100, .85);
  // barra exterior rosa
  f.caja(2.3, 4.8, 0, 1.05, .35, .9, '#3a1028'); f.caja(2.25, 4.85, 1.05, 1.14, .3, .98, '#e8e4e8'); f.tira(2.3, 4.8, .95, .92, '#ff3cb0', .1);
  f.pintado(2.5, 1.7, 3.55, 2.15, .08, g => { const w = g.canvas.width, h = g.canvas.height, c = g.createRadialGradient(w / 2, h * .4, 4, w / 2, h * .5, w * .7); c.addColorStop(0, '#ffd8f4'); c.addColorStop(.4, '#e02c98'); c.addColorStop(1, '#2a0820'); barra(g, 0, 0, w, h, c); g.fillStyle = '#1a0812'; for (const y of [.45, .72]) { barra(g, 0, h * y, w, 4, '#1a0812'); for (let x = 10; x < w - 10; x += 17) g.fillRect(x, h * y - 22, 7, 22); } }, 90, .7, { transparent: false, depthWrite: true });
  // apliques: cuencos que iluminan la pared
  for (const [x, c] of [[-4.2, '#5a6cff'], [-1.9, '#c8ecff'], [1.0, '#8ab4ff'], [3.6, '#5a6cff']]) {
    f.pintado(1.5, 1.1, x, 3.45, .07, g => { const w = g.canvas.width, h = g.canvas.height, r = g.createRadialGradient(w / 2, h * .5, 2, w / 2, h * .5, w * .5); r.addColorStop(0, c); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }, 48, .25);
    f.pon(new THREE.SphereGeometry(.3, 14, 7, 0, 7, Math.PI / 2, Math.PI / 2), luzPropia({ color: '#e4f2ff', side: THREE.DoubleSide }), x, 3.55, .3);
  }
  // toldo recogido
  f.caja(.2, 4.9, 3.18, 3.26, 1.7, 1.82, '#8a7a6a'); for (const x of [.3, 4.8]) { f.caja(x - .03, x + .03, 3.2, 3.26, 0, 1.75, '#8a7a6a'); f.caja(x - .04, x + .04, -.6, 3.2, 1.72, 1.8, '#8a7a6a'); }
}

// ------------------------------------------------------------------ Lotus: volumen blanco escalonado con el loto proyectado y jardineras
function lotus(f) {
  f.caja(-3, 3, -.9, 5.2, -.1, .04, '#dcd6d8'); f.caja(-3, .6, 5.2, 6.3, -.1, .04, '#dcd6d8');
  for (const [a, b, y] of [[-3.1, 3.1, 5.2], [-3.1, .7, 6.3], [-3.1, 3.1, 2.85]]) f.caja(a, b, y, y + .14, -.2, .2, '#c4bec2');
  for (const x of [-2.2, -.9]) f.caja(x - .5, x + .5, 3.3, 4.5, .02, .09, '#1c1a24');
  f.pintado(2.5, 2.9, 1.3, 4.2, 1.25, g => { const w = g.canvas.width, h = g.canvas.height, c = w / 2; g.shadowColor = '#ff70d8'; g.shadowBlur = 18; g.fillStyle = '#e88ae0'; for (const a of [-1.25, 1.25, -.7, .7, 0]) { g.save(); g.translate(c, h * .5); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-w * .13, -h * .2, 0, -h * .4); g.quadraticCurveTo(w * .13, -h * .2, 0, 0); g.fill(); g.restore(); } texto(g, 'lotus', c, h * .43, w * .2, '#fff', '#c040b0', '"Century Gothic",system-ui,sans-serif', 700); texto(g, 'The Club', c, h * .76, w * .23, '#c8fff8', '#30e0d0', '"Brush Script MT","Segoe Script",cursive', 'italic 400', w * .96); }, 110, .5);
  puerta(f, -1.3, '#2a2630', '#e060d0');
  // jardineras delante, hojas claras (una sola malla combinada para evitar 150 llamadas de dibujo)
  f.caja(.4, 3.1, -.6, .55, .6, 1.5, '#5a5056');
  const r = azar(19), verdes = ['#c8d83c', '#7ab02c', '#4c8a2a', '#e0d850'], hojas = [];
  for (let i = 0; i < 150; i++) hojas.push(part(new THREE.PlaneGeometry(.42, .2), verdes[i % 4], .55 + r() * 2.4, .6 + r() * .85, .65 + r() * .8, -.9 + r() * .8, r() * 6, r() - .5));
  f.g.add(new THREE.Mesh(mergeGeometries(hojas), lambert({ vertexColors: true, side: THREE.DoubleSide })));
  for (const h of hojas) h.dispose();
  f.pintado(3.4, 3.4, 1.3, 1.9, .07, g => { const w = g.canvas.width, r = g.createRadialGradient(w / 2, w, 4, w / 2, w, w); r.addColorStop(0, 'rgba(255,60,200,.55)'); r.addColorStop(1, 'rgba(255,60,200,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, 32, .15);
}

export const ENJOY = { o: [857.5, 378.5], F: [-.982, -.187] };
export const MASIA = { o: [1090.6, 690.6], F: [-.97, -.243] };
const entrada = (o, F, x, d = 1) => { const px = o[0] + F[1] * x, pz = o[1] - F[0] * x; return { x: px + F[0] * d, z: pz + F[1] * d, h: Math.atan2(-F[0], -F[1]), pared: { x: px, z: pz } }; };

// muro de fachada donde colgar el frente: la arista del edificio mas cercana a la puerta calculada desde la calle
function muroDe(M, d) {
  if (!d.pared) return null;
  const i = M.inBuilding(d.pared.x + Math.sin(d.h) * .2, d.pared.z + Math.cos(d.h) * .2); if (i < 0) return null;
  const B = M.bld, o = B.off[i], n = B.off[i + 1] - o; let mejor = null;
  for (let k = 0; k < n; k++) {
    const ax = B.xy[2 * (o + k)], az = B.xy[2 * (o + k) + 1], j = o + (k + 1) % n, bx = B.xy[2 * j], bz = B.xy[2 * j + 1], L = Math.hypot(bx - ax, bz - az); if (L < 3.5) continue;
    const t = Math.max(0, Math.min(L, ((d.pared.x - ax) * (bx - ax) + (d.pared.z - az) * (bz - az)) / L)), dist = Math.hypot(ax + (bx - ax) * t / L - d.pared.x, az + (bz - az) * t / L - d.pared.z);
    if (!mejor || dist < mejor.dist) mejor = { ax, az, bx, bz, L, t, dist };
  }
  if (!mejor || mejor.dist > 4) return null;
  const { ax, az, bx, bz, L } = mejor, ux = (bx - ax) / L, uz = (bz - az) / L, ancho = Math.min(10, L), t = Math.max(ancho / 2, Math.min(L - ancho / 2, mejor.t));
  let F = [-uz, ux]; const x = ax + ux * t, z = az + uz * t; if (M.inBuilding(x + F[0] * .4, z + F[1] * .4) === i) F = [uz, -ux];
  return { x, z, F, ancho };
}

// devuelve las discotecas que tienen frente aqui, con su puerta: { nombre: { puerta, altura, anima } }
export function fachadas(scene, M, W, discos) {
  const R = {};
  M.libre.push([854, 379, 7], [1084, 689, 10]); // sin matas delante de Enjoy ni de la masia
  const haz = (n, x, z, F, pinta, puertaX, altura, ancho, dist = 1) => { const f = marco(scene, W, x, z, F); pinta(f); f.cierra(); R[n] = { puerta: entrada([x, z], F, puertaX, dist), altura, ancho, x, z, anima: f.anima }; };
  haz('Enjoy Salou', ...ENJOY.o, ENJOY.F, enjoy, -.9, 6.6, 11.4);
  haz('Masia Catalana', ...MASIA.o, MASIA.F, masia, -.4, 4.0, 17, 1.4);
  for (const d of discos) {
    const real = { Nikita: [nikita, -1.9, 4.9, 10], 'Lotus Club': [lotus, -1.3, 6.9, 6] }[d.n];
    const D = DISEÑOS[d.n]; if (!D && !real) continue;
    const m = muroDe(M, d), F = m ? m.F : [-Math.sin(d.h), -Math.cos(d.h)], ancho = m ? m.ancho : 8;
    const x = m ? m.x : (d.pared ? d.pared.x : d.x), z = m ? m.z : (d.pared ? d.pared.z : d.z);
    if (real) haz(d.n, x + F[0] * .12, z + F[1] * .12, F, real[0], real[1], real[2], real[3]);
    else haz(d.n, x + F[0] * .12, z + F[1] * .12, F, f => propio(f, D, ancho), -ancho * .16, 5.7, ancho);
  }
  return R;
}
