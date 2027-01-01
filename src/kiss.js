// Kiss Dance Club (Carles Buïgas / Passatge del Dr. Pigem): su frente tal como sale en las fotos de kissdanceclub.com:
// barandilla de acero abajo, muro de terraza blanco con rayas de cebra y labios, columnas de neon verde, rotulo
// rojo y la puerta iluminada. Todo dibujado a mano; no se incrusta ninguna imagen suya ni marcas de terceros.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './models.js';
import { lienzo, lambert, luzPropia } from './interior.js';

const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Plano = (w, h) => new THREE.PlaneGeometry(w, h);
const azar = s => { let k = s % 2147483647 || 1; return () => (k = k * 48271 % 2147483647) / 2147483647; };
// origen en la linea del frente, F hacia la calle; x local = derecha del que mira (hacia el norte)
export const KISS = { o: [611.6, 461], F: [.966, .257], puerta: 3.6 };
export const KISS_PUERTA = (() => { const { o: [x, z], F: [fx, fz], puerta } = KISS, px = x + fz * puerta, pz = z - fx * puerta; return { x: px + fx * .9, z: pz + fz * .9, h: Math.atan2(-fx, -fz), pared: { x: px, z: pz } }; })();

export const labios = (g, x, y, a, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x - a, y); g.bezierCurveTo(x - a * .55, y - a * .5, x - a * .2, y - a * .72, x, y - a * .34); g.bezierCurveTo(x + a * .2, y - a * .72, x + a * .55, y - a * .5, x + a, y); g.bezierCurveTo(x + a * .5, y + a * .78, x - a * .5, y + a * .78, x - a, y); g.fill(); g.strokeStyle = 'rgba(40,0,10,.75)'; g.lineWidth = a * .07; g.beginPath(); g.moveTo(x - a * .8, y); g.quadraticCurveTo(x, y + a * .14, x + a * .8, y); g.stroke(); };
// rayas de cebra: hojas negras afiladas sobre blanco
export const cebra = (w, h, semilla, cada, conLabios = []) => lienzo(w, h, g => {
  const r = azar(semilla); g.fillStyle = '#f1eef2'; g.fillRect(0, 0, w, h); g.fillStyle = '#121014';
  for (let x = 10; x < w; x += cada * (.6 + r() * .8)) { const a = cada * (.12 + r() * .2), c = (r() - .35) * h * .5, arriba = r() < .5, fin = h * (.55 + r() * .45); g.beginPath(); const y0 = arriba ? 0 : h, y1 = arriba ? fin : h - fin; g.moveTo(x, y0); g.quadraticCurveTo(x + c, (y0 + y1) / 2, x + c * .4, y1); g.quadraticCurveTo(x + c + a, (y0 + y1) / 2, x + a, y0); g.fill(); }
  for (const u of conLabios) labios(g, u * w, h * .5, h * .34, '#d8101c');
});
// «Kiss» en tubo de neon rojo con los labios blancos
const neonKiss = () => lienzo(384, 168, g => {
  g.save(); g.scale(.75, .75);
  g.lineCap = g.lineJoin = 'round';
  const trazos = () => { g.beginPath(); g.moveTo(206, 40); g.lineTo(188, 186); g.moveTo(292, 62); g.quadraticCurveTo(236, 96, 198, 124); g.quadraticCurveTo(244, 140, 268, 182); g.moveTo(312, 112); g.lineTo(300, 178);
    for (const x of [362, 432]) { g.moveTo(x + 40, 96); g.bezierCurveTo(x, 78, x - 26, 128, x + 12, 136); g.bezierCurveTo(x + 56, 146, x + 30, 196, x - 20, 176); } g.stroke(); g.beginPath(); g.arc(318, 76, 5, 0, 7); g.stroke(); };
  g.shadowColor = '#ff2a10'; g.shadowBlur = 18; g.strokeStyle = '#ff3416'; g.lineWidth = 17; trazos(); g.shadowBlur = 0; g.strokeStyle = '#ffd2a0'; g.lineWidth = 5; trazos();
  g.shadowColor = '#cfe0ff'; g.shadowBlur = 18; g.save(); g.translate(86, 110); g.rotate(-.5); labios(g, 0, 0, 76, '#f6f8ff'); g.restore();
  g.restore();
});

export function fachadaKiss(scene, M, W) {
  const { o, F, puerta } = KISS, G = new THREE.Group(); G.position.set(o[0], M.H(o[0] + F[0] * 1.5, o[1] + F[1] * 1.5) + .12, o[1]); G.rotation.y = Math.atan2(F[0], F[1]); scene.add(G);
  const pon = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); return m; };
  const L = [], caja = (x0, x1, y0, y1, z0, z1, c) => L.push(part(Box(x1 - x0, y1 - y0, z1 - z0), c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const X0 = -14.5, X1 = 14, hueco = [puerta - 1.25, puerta + 1.25], tramos = [[X0, hueco[0]], [hueco[1], X1]];
  const fondo = luzPropia({ map: lienzo(256, 48, g => { const r = azar(9); g.fillStyle = '#e8d8c8'; g.fillRect(0, 0, 256, 48); for (let x = 0; x < 256; x += 12) { g.fillStyle = r() < .4 ? '#b8a898' : '#f8ece0'; g.fillRect(x, 6, 10, 42); } }) });
  const zebras = luzPropia({ map: cebra(1024, 128, 71, 36, [.14, .56, .9]) });
  for (const [a, b] of tramos) {
    const w = b - a, m = (a + b) / 2;
    caja(a, b, -1.2, .5, -.5, .12, '#26222a');
    pon(Plano(w, 1.3), fondo, m, 1.15, -.34);
    for (let y = .72; y < 1.86; y += .22) caja(a, b, y, y + .035, .05, .09, '#c4c8d0'); for (let x = a; x <= b + .01; x += w / Math.max(1, Math.round(w / 1.5))) caja(x - .035, x + .035, .5, 1.9, .03, .11, '#d0d4dc');
    caja(a, b, 1.86, 2.0, -.55, .24, '#8a8e98');
    const t = new THREE.PlaneGeometry(w, 1.5), uv = t.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, ((a + uv.getX(i) * w) - X0) / (X1 - X0)); pon(t, zebras, m, 2.75, .14);
    caja(a, b, 2.0, 3.5, -.14, .1, '#d8d4dc'); caja(a, b, 3.5, 3.6, -.2, .22, '#b8bcc6');
    for (let x = a + .5; x < b - .3; x += 2.2) { caja(x - .03, x + .03, 3.6, 4.7, -.1, -.04, '#2a2830'); }
    caja(a, b, 4.66, 4.74, -.14, .0, '#2a2830');
  }
  // puerta acristalada con los labios pegados, escalera con pilotos rojos y visera azul
  caja(puerta - 1.25, puerta + 1.25, -.6, .06, -.5, .5, '#3a343c');
  const cristal = luzPropia({ map: lienzo(128, 160, g => { g.save(); g.scale(.5, .533); const c = g.createLinearGradient(0, 0, 0, 300); c.addColorStop(0, '#3a1c70'); c.addColorStop(1, '#120a28'); g.fillStyle = c; g.fillRect(0, 0, 256, 300); for (let i = 0; i < 9; i++) { g.fillStyle = '#4a4458'; g.fillRect(140, 130 + i * 19, 96, 6); g.fillStyle = '#ff3030'; g.fillRect(186, 137 + i * 19, 5, 4); } g.fillStyle = '#d8f0ff'; for (const x of [44, 62, 92, 170, 214]) g.fillRect(x, 24, 3, 90); g.fillStyle = '#141018'; for (const x of [0, 124, 248]) g.fillRect(x, 0, 8, 300); g.fillRect(0, 0, 256, 10); for (const x of [66, 190]) labios(g, x, 118, 40, '#d8101c'); g.restore(); }) });
  pon(Plano(2.3, 2.75), cristal, puerta, 1.42, -.1);
  for (const x of [puerta - 1.3, puerta + 1.3]) caja(x - .09, x + .09, 0, 3.4, -.3, .2, '#1c1822');
  caja(puerta - 1.45, puerta + 1.45, 2.85, 3.05, -.3, .55, '#1c1822');
  const azul = luzPropia({ color: '#2a5cff' }); pon(Box(2.9, .07, .05), azul, puerta, 2.95, .58);
  // focos azules en la barandilla de la terraza y toldo blanco de la esquina
  for (let x = X0 + .8; x < X1; x += 2.2) { caja(x - .1, x + .1, 4.74, 4.9, -.16, .02, '#1a1a22'); pon(new THREE.SphereGeometry(.075, 5, 4), azul, x, 4.82, .06); }
  caja(7.4, 13.4, 4.9, 5.9, -.5, .2, '#eceaf0');
  const toldo = luzPropia({ map: lienzo(256, 64, g => { g.fillStyle = '#f0eef2'; g.fillRect(0, 0, 256, 64); for (const x of [40, 128, 216]) labios(g, x, 32, 22, '#d8101c'); }) }); pon(Plano(5.9, .95), toldo, 10.4, 5.4, .22);
  // columnas de neon verde, por parejas
  const verde = luzPropia({ color: '#35ffa0' }), tubos = [];
  for (const [x, alto] of [[-12.2, 5.4], [-7.2, 5.4], [-1.4, 5.6], [8.4, 6.2]]) {
    for (const d of [-.17, .17]) { caja(x + d - .13, x + d + .13, 2.1, alto, .2, .34, '#3a3438'); tubos.push(pon(Box(.17, alto - 2.45, .04), verde, x + d, (2.2 + alto - .25) / 2, .36)); }
    caja(x - .07, x + .07, -1, 2.1, .18, .3, '#3a3438');
  }
  const rojo = luzPropia({ map: neonKiss(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, y, w, z] of [[8.4, 6.75, 3.4, .42], [-9.7, 4.4, 2.3, .42], [puerta, 4.25, 2.5, .3]]) { caja(x - w / 2, x + w / 2, y - w * .2, y + w * .2, z - .1, z - .02, '#16121a'); pon(Plano(w, w * .44), rojo, x, y, z); }
  G.add(new THREE.Mesh(mergeGeometries(L), lambert({ vertexColors: true })));
  // los circulos pintados en el pavimento del pasaje
  const r = azar(19), discos = [];
  for (let x = X0; x < X1 + 4; x += 1.25) for (let k = 0; k < 2; k++) {
    const u = x + (r() - .5) * 1.1, z = 1.2 + k * 2.6 + r() * 2.1, wx = o[0] + F[1] * u + F[0] * z, wz = o[1] - F[0] * u + F[1] * z;
    discos.push(part(new THREE.CircleGeometry(.24 + r() * .3, 8), r() < .7 ? '#e8dcc0' : '#e0b860', wx, W.groundY(wx, wz) + .02, wz, -Math.PI / 2));
  }
  scene.add(new THREE.Mesh(mergeGeometries(discos), lambert({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 })));
  return {
    anima(t, noche) {
      const de = noche > .25, k = de ? 1 : .62;
      zebras.color.set(noche > .7 ? '#e6c4ea' : de ? '#f0dce8' : '#d2d0d2'); fondo.color.set(de ? '#e8dccc' : '#6a6660'); cristal.color.setScalar(k); toldo.color.setScalar(de ? .8 : .85);
      verde.color.set(de ? '#35ffa0' : '#2f8a62'); azul.color.set(de ? '#3a6cff' : '#27407a');
      rojo.color.setScalar(de ? (Math.sin(t * 1.7) > -.96 ? 1 : .45) : .78);
    },
  };
}
