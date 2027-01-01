// Interiores: el piso del protagonista y las discotecas. Cada uno es una escena aparte, a la que se traen las personas
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './models.js';
import { stride } from './people.js';

const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cil = (r, h, n = 12) => new THREE.CylinderGeometry(r, r, h, n);
export const lambert = o => new THREE.MeshLambertMaterial(o), luzPropia = o => new THREE.MeshBasicMaterial({ toneMapped: false, ...o });
const azar = s => { let k = s % 2147483647 || 1; return () => (k = k * 48271 % 2147483647) / 2147483647; };

export function lienzo(w, h, pinta, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
export const neon = (texto, color, w = 1024, h = 192) => lienzo(w, h, g => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 900 ${h * .52}px system-ui,sans-serif`; g.lineJoin = 'round';
  g.shadowColor = color; g.shadowBlur = h * .18; g.strokeStyle = color; g.lineWidth = h * .09; g.strokeText(texto, w / 2, h / 2, w - 60); g.strokeText(texto, w / 2, h / 2, w - 60);
  g.shadowBlur = h * .05; g.fillStyle = '#fff'; g.fillText(texto, w / 2, h / 2, w - 60);
});

export function sala(ancho, fondo, alto, suelo, pared, techo) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#05060a');
  const pon = (geo, mat, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); s.add(o); return o; };
  pon(new THREE.PlaneGeometry(ancho, fondo), suelo, 0, 0, 0, 0, -Math.PI / 2);
  pon(new THREE.PlaneGeometry(ancho, alto), pared, 0, alto / 2, -fondo / 2);
  pon(new THREE.PlaneGeometry(ancho, alto), pared, 0, alto / 2, fondo / 2, Math.PI);
  pon(new THREE.PlaneGeometry(fondo, alto), pared, -ancho / 2, alto / 2, 0, Math.PI / 2);
  pon(new THREE.PlaneGeometry(fondo, alto), pared, ancho / 2, alto / 2, 0, -Math.PI / 2);
  pon(new THREE.PlaneGeometry(ancho, fondo), techo, 0, alto, 0, 0, Math.PI / 2);
  return { s, pon, ancho, fondo, alto };
}

// ------------------------------------------------------------------ el piso
export function casa() {
  const parquet = lienzo(256, 256, g => { const r = azar(7); g.fillStyle = '#8a5f3c'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { const v = r() * 26 | 0; g.fillStyle = `rgb(${158 + v},${112 + v},${72 + v * .7 | 0})`; g.fillRect(x * 128 + (y % 3) * 43, y * 32, 126, 30); } g.globalAlpha = .12; for (let i = 0; i < 900; i++) { g.fillStyle = r() < .5 ? '#3a2410' : '#fff'; g.fillRect(r() * 256, r() * 256, r() * 22, 1); } }, [3, 2.6]);
  const h = sala(8, 7, 2.8, lambert({ map: parquet }), lambert({ color: '#efe7da' }), lambert({ color: '#f7f4ee' }));
  const L = [], caja = (w, alto, d, c, x, y, z, ry = 0) => L.push(part(Box(w, alto, d), c, x, y, z, 0, ry));
  // cama
  caja(1.7, .3, 2.25, '#7a5335', -2.7, .2, -2.3); caja(1.62, .22, 2.15, '#f2efe8', -2.7, .45, -2.3); caja(1.66, .07, 1.45, '#2f6f8f', -2.7, .59, -1.93); caja(1.66, .25, .1, '#2f6f8f', -2.7, .47, -1.2);
  caja(.62, .14, .42, '#ffffff', -3.1, .62, -3.0); caja(.62, .14, .42, '#ffffff', -2.3, .62, -3.0); caja(1.8, 1.0, .08, '#5e3d24', -2.7, .55, -3.45);
  caja(.45, .5, .45, '#7a5335', -1.5, .25, -3.2); L.push(part(Cil(.1, .22), '#e9d9a8', -1.5, .72, -3.2));
  // armario
  caja(1.9, 2.3, .6, '#8a6342', 2.85, 1.15, -3.18); for (const x of [2.38, 3.32]) caja(.9, 2.16, .03, '#a07a55', x, 1.15, -2.87); for (const x of [2.77, 2.93]) caja(.03, .28, .04, '#d9dde0', x, 1.15, -2.83);
  // sofa, mesa baja y alfombra
  caja(.95, .42, 2.3, '#8c3b36', 3.45, .23, .1); caja(.28, .55, 2.3, '#7d312d', 3.82, .66, .1); for (const z of [-1.15, 1.35]) caja(.95, .62, .24, '#7d312d', 3.45, .33, z);
  for (const z of [-.55, .45]) caja(.66, .12, .9, '#a2504a', 3.36, .5, z); caja(.55, .06, 1.1, '#6a4a30', 2.2, .4, .1); for (const [x, z] of [[1.98, -.38], [2.42, -.38], [1.98, .58], [2.42, .58]]) caja(.05, .38, .05, '#2a2d30', x, .19, z);
  caja(2.8, .012, 2.6, '#c9b79a', 1.5, .007, .1); L.push(part(Cil(.05, .24, 8), '#2f7d4a', 2.2, .55, .35)); caja(.22, .02, .3, '#e8e4da', 2.2, .44, -.15);
  // mueble de la tele
  caja(.42, .45, 1.8, '#3b2d22', -3.75, .23, .7); caja(.08, .9, 1.55, '#15181c', -3.92, 1.15, .7);
  // cocina y nevera
  caja(1.9, .86, .6, '#e7e3da', 2.0, .43, 3.18); caja(1.94, .05, .64, '#4a4d52', 2.0, .885, 3.18); caja(.5, .012, .4, '#111418', 1.6, .917, 3.18); caja(.42, .03, .34, '#aeb4ba', 2.45, .92, 3.18);
  caja(.72, 1.85, .66, '#d7dbdf', 3.6, .925, 3.1); caja(.03, .5, .04, '#666c72', 3.33, 1.15, 2.74); caja(.7, .02, .01, '#9aa0a6', 3.6, 1.28, 2.765);
  // puerta, zocalo, lampara y planta
  caja(1.02, 2.12, .06, '#6b4428', 0, 1.06, 3.47); caja(.82, .8, .02, '#7a5030', 0, 1.5, 3.43); caja(.82, .62, .02, '#7a5030', 0, .55, 3.43); L.push(part(new THREE.SphereGeometry(.035, 8, 6), '#e3c15a', -.38, 1.05, 3.40));
  L.push(part(Cil(.02, 1.5, 6), '#2a2d30', -3.55, .75, 2.9), part(Cil(.16, .02), '#2a2d30', -3.55, .02, 2.9));
  L.push(part(Cil(.2, .4), '#b5653d', -3.55, .2, -.6)); for (let i = 0; i < 9; i++) L.push(part(new THREE.SphereGeometry(.15, 7, 5), i % 2 ? '#2f7d4a' : '#3b9058', -3.55 + Math.sin(i * 2.4) * .16, .6 + i * .07, -.6 + Math.cos(i * 2.4) * .16, 0, 0, 0, 1, .7, 1));
  const muebles = new THREE.Mesh(mergeGeometries(L), lambert({ vertexColors: true })); h.s.add(muebles);
  // ventana al mar, tele, cuadro y pantalla de la lampara
  h.pon(new THREE.PlaneGeometry(1.9, 1.3), luzPropia({ map: lienzo(256, 176, g => { const c = g.createLinearGradient(0, 0, 0, 100); c.addColorStop(0, '#3f8fd2'); c.addColorStop(1, '#bfe2f2'); g.fillStyle = c; g.fillRect(0, 0, 256, 100); g.fillStyle = '#1d7a9c'; g.fillRect(0, 96, 256, 50); g.fillStyle = '#e6d2a4'; g.fillRect(0, 142, 256, 34); g.strokeStyle = '#6b4a2b'; g.lineWidth = 7; g.beginPath(); g.moveTo(214, 176); g.quadraticCurveTo(206, 110, 190, 66); g.stroke(); g.fillStyle = '#2c6e3f'; for (let i = 0; i < 7; i++) { g.save(); g.translate(190, 64); g.rotate(i * .9); g.beginPath(); g.ellipse(24, 0, 28, 6, 0, 0, 7); g.fill(); g.restore(); } g.strokeStyle = '#f4f1ea'; g.lineWidth = 9; g.strokeRect(0, 0, 256, 176); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 176); g.stroke(); }) }), .3, 1.55, -3.49);
  h.pon(new THREE.PlaneGeometry(1.45, .82), luzPropia({ map: lienzo(256, 144, g => { const c = g.createLinearGradient(0, 0, 256, 144); c.addColorStop(0, '#f0563c'); c.addColorStop(1, '#5a2a7a'); g.fillStyle = c; g.fillRect(0, 0, 256, 144); g.fillStyle = '#fff'; g.font = 'italic 900 30px system-ui'; g.textAlign = 'center'; g.fillText('SALOU VICE TV', 128, 82, 236); }) }), -3.87, 1.15, .7, Math.PI / 2);
  h.pon(new THREE.PlaneGeometry(1.1, .75), lambert({ map: lienzo(128, 88, g => { g.fillStyle = '#f4efe4'; g.fillRect(0, 0, 128, 88); g.fillStyle = '#ffb629'; g.beginPath(); g.arc(84, 34, 18, 0, 7); g.fill(); g.fillStyle = '#1f74a4'; g.fillRect(8, 52, 112, 28); g.strokeStyle = '#3b2d22'; g.lineWidth = 6; g.strokeRect(0, 0, 128, 88); }) }), 3.98, 1.75, .1, -Math.PI / 2);
  h.pon(new THREE.CylinderGeometry(.14, .22, .3, 16, 1, true), luzPropia({ color: '#ffdfa8', side: THREE.DoubleSide }), -3.55, 1.6, 2.9);
  h.s.add(new THREE.HemisphereLight('#fff6ea', '#7b6a55', 1.7));
  for (const [c, i, x, y, z] of [['#ffd39c', 5, -3.3, 1.9, 2.6], ['#fff1dc', 7, .4, 2.5, -.4]]) { const l = new THREE.PointLight(c, i, 9); l.position.set(x, y, z); h.s.add(l); }
  return {
    ...h, clave: 'casa', nombre: 'Tu casa', entrada: { x: 0, z: 1.5, h: Math.PI }, gente: [], altos: [[1.85, -3.5, 3.85, -2.75], [3.15, 2.65, 4, 3.5]],
    muros: [[-3.6, -3.5, -1.25, -1.15], [1.85, -3.5, 4, -2.82], [2.95, -1.3, 4, 1.5], [1.9, -.5, 2.5, .7], [-4, -.25, -3.5, 1.65], [1.02, 2.85, 2.98, 3.5], [3.2, 2.72, 4, 3.5]],
    sitios: [{ id: 'salir', n: 'Salir', x: 0, z: 3.1, r: 1.0 }, { id: 'cama', n: 'Cama', x: -2.5, z: -.8, r: 1.1 }, { id: 'armario', n: 'Armario', x: 2.7, z: -2.3, r: 1.0 }, { id: 'nevera', n: 'Nevera', x: 3.2, z: 2.2, r: 1.0 }, { id: 'sofa', n: 'Sofá', x: 2.7, z: -1.2, r: .8 }],
    anima() {},
  };
}

// ------------------------------------------------------------------ discoteca
export function disco(nombre, semilla, calidad) {
  const r = azar(semilla * 31 + 5), tono = r();
  const col = (d, s = .9, l = .55) => new THREE.Color().setHSL((tono + d) % 1, s, l);
  const losa = lienzo(256, 256, g => { g.fillStyle = '#17171f'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1400; i++) { g.fillStyle = r() < .5 ? '#20202a' : '#101016'; g.fillRect(r() * 256, r() * 256, 3, 3); } g.strokeStyle = '#2a2a36'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); }, [9, 7]);
  const h = sala(18, 14, 5, lambert({ map: losa }), lambert({ color: col(.55, .35, .16) }), lambert({ color: '#0c0c12' }));
  const L = [], caja = (w, alto, d, c, x, y, z) => L.push(part(Box(w, alto, d), c, x, y, z));
  caja(3.4, 1.05, .85, '#23232c', 0, .525, -5.6); caja(3.5, .06, .95, '#8d9096', 0, 1.08, -5.6); for (const x of [-.8, .8]) { L.push(part(Cil(.3, .05, 20), '#101014', x, 1.14, -5.6)); L.push(part(Cil(.07, .07), '#d9dde0', x, 1.15, -5.6)); }
  for (const x of [-4.6, 4.6]) for (let i = 0; i < 3; i++) { caja(1.1, .95, .8, '#141418', x, .48 + i * .97, -6.45); L.push(part(Cil(.3, .06, 18), '#34343e', x, .42 + i * .97, -6.03, Math.PI / 2)); L.push(part(Cil(.11, .08, 12), '#6a6a78', x, .72 + i * .97, -6.03, Math.PI / 2)); }
  caja(.75, 1.05, 6.4, '#2a1d16', 7.3, .525, -.2); caja(.9, .07, 6.5, '#b9a27c', 7.3, 1.09, -.2); caja(.3, .05, 6, '#8d9096', 8.82, 1.5, -.2); caja(.3, .05, 6, '#8d9096', 8.82, 2.1, -.2);
  for (let i = 0; i < 52; i++) { const c = ['#3fa45a', '#c9a13a', '#b8423a', '#dfe8ee', '#2f6fb0'][r() * 5 | 0], y = i % 2 ? 2.28 : 1.68; L.push(part(Cil(.05, .3, 8), c, 8.82, y, -3 + (i >> 1) * .22)); L.push(part(Cil(.018, .12, 6), c, 8.82, y + .2, -3 + (i >> 1) * .22)); }
  for (const z of [-2.2, -.7, .8, 2.3]) { L.push(part(Cil(.21, .08, 14), '#8c1f3a', 6.45, .78, z)); L.push(part(Cil(.035, .76, 8), '#c4c8cc', 6.45, .38, z)); L.push(part(Cil(.19, .03, 14), '#c4c8cc', 6.45, .02, z)); }
  for (const z of [-3.4, 0, 3.4]) { caja(1.0, .42, 2.4, '#4a1430', -8.4, .22, z); caja(.3, .7, 2.4, '#3b0f26', -8.82, .7, z); L.push(part(Cil(.38, .05, 18), '#1b1b22', -7.2, .55, z)); L.push(part(Cil(.04, .55, 8), '#c4c8cc', -7.2, .28, z)); }
  caja(2.0, 2.5, .08, '#101014', 0, 1.25, 6.95);
  h.s.add(new THREE.Mesh(mergeGeometries(L), lambert({ vertexColors: true })));
  // tiras de led, rotulo, puerta y frontal de la cabina
  const led = luzPropia({ color: col(0) }), led2 = luzPropia({ color: col(.33) });
  for (let x = -8; x <= 8; x += 2.3) h.pon(Box(.07, 3.2, .05), Math.abs(x) < 4 ? led2 : led, x, 2.2, -6.97);
  for (let z = -5.5; z <= 5.5; z += 2.2) { h.pon(Box(.05, 2.6, .07), led, -8.97, 2.4, z); h.pon(Box(.05, 1.6, .07), led2, 8.97, 3.4, z); }
  h.pon(Box(3.3, .05, .03), led2, 0, .2, -5.16); h.pon(Box(3.3, .05, .03), led, 0, .9, -5.16); h.pon(Box(.75, .03, 6.4), led, 6.9, .12, -.2);
  h.pon(new THREE.PlaneGeometry(8.4, 1.55), luzPropia({ map: neon(nombre.toUpperCase(), '#' + col(0, 1, .55).getHexString()), transparent: true }), 0, 4.15, -6.9);
  h.pon(new THREE.PlaneGeometry(1.2, .34), luzPropia({ map: neon('SALIDA', '#2fbf6a', 256, 72), transparent: true }), 0, 2.75, 6.88, Math.PI);
  // pista de baldosas que cambian con la musica
  const NX = 8, NZ = 6, pista = new THREE.InstancedMesh(new THREE.PlaneGeometry(.94, .94).rotateX(-Math.PI / 2), luzPropia({ transparent: true, opacity: .82 }), NX * NZ), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < NX * NZ; i++) { o.position.set(i % NX - (NX - 1) / 2, .012, (i / NX | 0) - (NZ - 1) / 2); o.updateMatrix(); pista.setMatrixAt(i, o.matrix); pista.setColorAt(i, c.set('#111')); }
  h.s.add(pista);
  const bola = h.pon(new THREE.IcosahedronGeometry(.42, 2), new THREE.MeshPhongMaterial({ color: '#cfd6e0', specular: '#ffffff', shininess: 180, flatShading: true, emissive: '#2a2d38' }), 0, 4.35, 0);
  const haces = []; for (let i = 0; i < 4; i++) { const g = new THREE.ConeGeometry(.75, 5.4, 18, 1, true).translate(0, -2.7, 0), m = h.pon(g, luzPropia({ color: col(i / 4), transparent: true, opacity: .09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [-5, 5, -5, 5][i], 4.95, [-3.5, -3.5, 3.5, 3.5][i]); haces.push(m); }
  const luces = [0, 1, 2].map(i => { const l = new THREE.PointLight(col(i / 3), 22, 13); h.s.add(l); return l; });
  h.s.add(new THREE.HemisphereLight('#8d86c8', '#201a2c', 1.15));
  // gente: bailando en la pista, un dj, camareros y algunos en la barra y en los sofas
  const gente = [], n = [10, 20, 28][calidad] ?? 20, look = () => r() * 9999 | 0;
  for (let i = 0; i < n; i++) { let x, z, k = 0; do { x = -4.4 + r() * 8.8; z = -3.6 + r() * 7.4; } while (gente.some(q => Math.hypot(q.x - x, q.z - z) < .85) && ++k < 30); gente.push({ x, z, h: Math.PI + (r() - .5) * 2.4, look: look(), fase: r() * 4, baila: true }); }
  gente.push({ x: 0, z: -6.3, h: 0, look: look(), fase: 0, baila: true }, { x: 8.15, z: -1.4, h: -Math.PI / 2, look: look() }, { x: 8.15, z: 1.6, h: -Math.PI / 2, look: look() }, { x: 6.2, z: -1.5, h: Math.PI / 2, look: look() }, { x: -6.3, z: 1.4, h: 1.2, look: look() }, { x: -6.5, z: -1.9, h: 1.9, look: look() });
  let ultimo = -1;
  return {
    ...h, clave: 'disco:' + nombre, nombre, entrada: { x: 0, z: 4.1, h: Math.PI }, gente, altos: [[-5.3, -7, -3.9, -5.9], [3.9, -7, 5.3, -5.9]],
    muros: [[-1.85, -7, 1.85, -5.1], [-5.3, -7, -3.9, -5.9], [3.9, -7, 5.3, -5.9], [6.85, -3.5, 9, 3.1], [-9, -4.7, -7.8, -2.1], [-9, -1.3, -7.8, 1.3], [-9, 2.1, -7.8, 4.7]],
    pista: [-4, -3, 4, 3],
    sitios: [{ id: 'salir', n: 'Salir', x: 0, z: 6.4, r: 1.2 }, { id: 'barra', n: 'Barra', x: 6.2, z: .2, r: 1.5 }, { id: 'dj', n: 'DJ', x: 0, z: -4.5, r: 1.1 }],
    anima(dt, t, golpe) { // golpe: pulsos de la musica desde que empezo
      const b = Math.floor(golpe);
      if (b !== ultimo) { ultimo = b; for (let i = 0; i < NX * NZ; i++) { const x = i % NX, z = i / NX | 0, m = b >> 3 & 3; const on = m === 0 ? (x + z + b) % 2 : m === 1 ? (x + b) % 4 < 2 : m === 2 ? Math.abs(Math.hypot(x - 3.5, z - 2.5) - b % 5) < .9 : Math.random() < .4; pista.setColorAt(i, on ? c.copy(col(m * .2 + (x + z) * .02, .9, .5)) : c.set('#14141c')); } pista.instanceColor.needsUpdate = true; }
      const p = Math.exp(-(golpe % 1) * 4);
      luces.forEach((l, i) => { const a = t * (.7 + i * .23) + i * 2.1; l.position.set(Math.sin(a) * 4.5, 3.6, Math.cos(a * 1.3) * 3.5 - .5); l.intensity = 12 + 22 * p; l.color.copy(col(i / 3 + (b >> 4) * .13)); });
      haces.forEach((m, i) => { m.rotation.set(Math.sin(t * .9 + i * 1.7) * .55, 0, Math.cos(t * .7 + i * 2.3) * .55); m.material.opacity = .05 + .08 * p; });
      led.color.copy(col((b >> 2) * .17, 1, .42 + .18 * p)); led2.color.copy(col((b >> 2) * .17 + .4, 1, .42 + .18 * p));
      bola.rotation.y += dt * .6;
    },
  };
}

// ------------------------------------------------------------------ interiores reales de comercios 1:1
export function tiendaInterior({ n = 'Comercio', tipo = 'general', bg = '#1b4965', fg = '#ffffff', id = 1 } = {}) {
  const r = azar((id | 0) * 37 + 13);
  const esSuper = tipo === 'super', esFarm = tipo === 'farmacia', esEst = tipo === 'estanco', esBarb = tipo === 'barberia', esBanco = tipo === 'banco';
  const esComida = tipo === 'panaderia' || tipo === 'restaurante' || tipo === 'helado';
  const W_ = esSuper ? 11 : esComida || esBanco ? 9.4 : 8.2;
  const D_ = esSuper ? 9.8 : esComida || esBanco ? 8.0 : 6.8;
  const H_ = esSuper ? 3.2 : 2.95;

  const sueloTex = lienzo(256, 256, g => {
    if (esBarb) {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#e8e4da' : '#262b33'; g.fillRect(x * 32, y * 32, 32, 32); }
    } else if (esSuper || esFarm || esBanco) {
      g.fillStyle = esFarm ? '#edf6f2' : esBanco ? '#ddd8ce' : '#eae6de'; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(0,0,0,.09)'; g.lineWidth = 2;
      for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    } else {
      g.fillStyle = esComida ? '#b9825c' : '#966b46'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { const v = (r() * 20) | 0; g.fillStyle = esComida ? `rgb(${182 + v},${126 + v},${88 + v * .6 | 0})` : `rgb(${150 + v},${108 + v},${70 + v * .6 | 0})`; g.fillRect(x * 128 + (y % 2) * 48, y * 32, 126, 30); }
    }
  }, [Math.round(W_ / 2), Math.round(D_ / 2)]);

  const paredCol = esFarm ? '#f4faf7' : esEst ? '#eadbc2' : esBarb ? '#ece8df' : esBanco ? '#eef1f4' : esComida ? '#f4e6d0' : '#f2efe8';
  const h = sala(W_, D_, H_, lambert({ map: sueloTex }), lambert({ color: paredCol }), lambert({ color: '#f8f7f3' }));
  const L = [], muros = [], altos = [], sitios = [{ id: 'salir', n: 'Salir a la calle', x: 0, z: D_ / 2 - .55, r: 1.15 }];
  const caja = (w, alto, d, c, x, y, z, ry = 0) => L.push(part(Box(w, alto, d), c, x, y, z, 0, ry));
  const obst = (x, z, w, d, alto = false) => { muros.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); if (alto) altos.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); };

  // escaparate acristalado y puerta de entrada en la pared frontal (+Z)
  caja(1.5, 2.25, .08, '#2d343d', 0, 1.12, D_ / 2 - .04);
  caja(1.3, 2.08, .05, '#a8d2e6', 0, 1.1, D_ / 2 - .06);
  for (const sx of [-W_ * .32, W_ * .32]) {
    caja(W_ * .32, 1.85, .08, '#9ecbe0', sx, 1.35, D_ / 2 - .04);
    caja(W_ * .34, .42, .12, bg, sx, .21, D_ / 2 - .05);
  }
  // franja de marca en pared trasera (-Z)
  caja(W_ - .1, .52, .06, bg, 0, H_ - .32, -D_ / 2 + .03);

  const gente = [];
  const lookStaff = ((id * 173 + 41) % 9000) + 100;

  if (esSuper) {
    // mostrador / caja registradora
    caja(2.6, .92, .75, '#e8e4dc', -3.0, .46, 2.3); caja(2.65, .06, .8, bg, -3.0, .94, 2.3);
    caja(.42, .34, .34, '#262b31', -3.6, 1.12, 2.25); obst(-3.0, 2.3, 2.7, .9);
    sitios.push({ id: 'tienda:mostrador', n: `Caja · ${n}`, x: -2.6, z: 3.15, r: 1.45 });
    gente.push({ x: -3.0, z: 1.55, h: 0, look: lookStaff });
    // dos pasillos de estanterias llenas de productos de colores
    const prodCol = ['#d93829', '#eab308', '#2563eb', '#16a34a', '#ea580c', '#f4f1e8', '#7c3aed'];
    for (const ax of [-1.4, 2.0]) {
      caja(.9, 1.75, 4.4, '#d7d5ce', ax, .88, -.6); obst(ax, -.6, 1.05, 4.5, true);
      for (let sy = .45; sy <= 1.55; sy += .36) for (let sz = -2.4; sz <= 1.2; sz += .48) {
        const pc = prodCol[(Math.abs(Math.round((ax + sz + sy) * 13)) + id) % prodCol.length];
        caja(.32, .22, .34, pc, ax - .34, sy, sz); caja(.32, .22, .34, pc, ax + .34, sy, sz);
      }
    }
    // neveras de bebidas al fondo y puesto de fruta
    caja(6.4, 2.1, .65, '#c9d7e0', .2, 1.05, -D_ / 2 + .36);
    caja(6.1, 1.45, .06, '#7ec4e2', .2, 1.22, -D_ / 2 + .69); obst(.2, -D_ / 2 + .38, 6.5, .75, true);
    caja(1.7, .82, 1.1, '#7c5330', -4.1, .41, -2.1); obst(-4.1, -2.1, 1.8, 1.2);
    for (let i = 0; i < 6; i++) L.push(part(new THREE.SphereGeometry(.12, 6, 4), ['#e87a1e', '#16a34a', '#dc2626', '#eab308'][i % 4], -4.55 + (i % 3) * .42, .88, -2.35 + (i >> 1) * .45));
    sitios.push({ id: 'tienda:estanteria', n: 'Coger productos', x: .3, z: -.6, r: 1.5 });
    gente.push({ x: .3, z: -2.0, h: 1.4, look: lookStaff + 31 }, { x: 3.6, z: .5, h: -1.5, look: lookStaff + 77 });
  } else if (esFarm) {
    caja(4.2, 1.0, .75, '#ffffff', 0, .5, -1.35); caja(4.28, .07, .82, '#0e8a43', 0, 1.03, -1.35); obst(0, -1.35, 4.3, .85);
    // estanterias traseras de farmacia y cruz verde luminosa
    caja(6.6, 2.1, .45, '#e8f1ec', 0, 1.05, -D_ / 2 + .26); obst(0, -D_ / 2 + .3, 6.7, .55, true);
    for (let sx = -2.8; sx <= 2.8; sx += .56) for (let sy = .6; sy <= 1.8; sy += .38) caja(.36, .22, .22, (Math.round(sx * 5 + sy * 7) % 2) ? '#15803d' : '#0284c7', sx, sy, -D_ / 2 + .46);
    h.pon(Box(.18, .66, .04), luzPropia({ color: '#16a34a' }), 0, 2.15, -D_ / 2 + .06);
    h.pon(Box(.66, .18, .04), luzPropia({ color: '#16a34a' }), 0, 2.15, -D_ / 2 + .06);
    sitios.push({ id: 'tienda:mostrador', n: `Mostrador · ${n}`, x: 0, z: -.3, r: 1.5 });
    gente.push({ x: 0, z: -2.2, h: 0, look: lookStaff });
  } else if (esEst) {
    caja(3.8, 1.02, .72, '#6b4226', 0, .51, -1.1); caja(3.88, .07, .78, '#c9a45a', 0, 1.04, -1.1); obst(0, -1.1, 3.9, .82);
    caja(6.2, 2.15, .42, '#5a361e', 0, 1.08, -D_ / 2 + .24); obst(0, -D_ / 2 + .28, 6.3, .5, true);
    for (let sx = -2.5; sx <= 2.5; sx += .45) for (let sy = .65; sy <= 1.85; sy += .32) caja(.26, .2, .16, ['#d93829', '#eab308', '#1d4ed8', '#f5f2ea'][Math.abs(Math.round(sx * 7 + sy * 5)) % 4], sx, sy, -D_ / 2 + .44);
    // expositor de prensa Diari de Salou
    caja(1.1, 1.15, .45, '#7c5330', -2.7, .58, 1.2); caja(.95, .75, .06, '#f4ecd8', -2.7, .82, 1.44); obst(-2.7, 1.2, 1.2, .6);
    sitios.push({ id: 'tienda:mostrador', n: `Mostrador · ${n}`, x: 0, z: -.15, r: 1.55 });
    sitios.push({ id: 'tienda:prensa', n: 'Leer Diari de Salou', x: -2.1, z: 1.4, r: 1.2 });
    gente.push({ x: 0, z: -1.95, h: 0, look: lookStaff });
  } else if (esBarb) {
    // 3 estaciones con espejo y sillones de barbero
    for (const sx of [-2.4, 0, 2.4]) {
      caja(1.4, .82, .48, '#2b241d', sx, .41, -D_ / 2 + .28);
      caja(1.15, 1.25, .05, '#c6dce6', sx, 1.52, -D_ / 2 + .06);
      caja(.68, .48, .66, '#7c1d26', sx, .52, -1.65); caja(.68, .55, .14, '#7c1d26', sx, .92, -1.36);
      L.push(part(Cil(.08, .44, 8), '#c4c9ce', sx, .22, -1.65)); obst(sx, -1.65, .8, .8);
    }
    caja(2.2, .48, .72, '#1e293b', -3.3, .24, 1.2, Math.PI / 2); obst(-3.3, 1.2, .85, 2.3);
    sitios.push({ id: 'tienda:mostrador', n: `Sillón de barbería · ${n}`, x: 0, z: -.45, r: 1.65 });
    gente.push({ x: .85, z: -1.6, h: -1.2, look: lookStaff });
  } else if (esBanco) {
    caja(4.8, 1.0, .78, '#e8ecf0', -.6, .5, -1.5); caja(4.86, .06, .84, bg, -.6, 1.03, -1.5);
    caja(4.6, .68, .04, '#b8d7e8', -.6, 1.4, -1.5); obst(-.6, -1.5, 4.9, .9);
    // cajero automatico interior
    caja(.95, 1.9, .62, '#303842', 3.4, .95, -.2); caja(.52, .42, .05, '#5cd6ff', 3.4, 1.38, .12); obst(3.4, -.2, 1.1, .75, true);
    sitios.push({ id: 'tienda:mostrador', n: `Ventanilla · ${n}`, x: -.6, z: -.45, r: 1.55 });
    sitios.push({ id: 'tienda:cajero', n: 'Cajero automático', x: 3.4, z: .75, r: 1.25 });
    gente.push({ x: -.6, z: -2.35, h: 0, look: lookStaff });
  } else if (esComida) {
    // barra con vitrina de cristal y cafetera
    caja(4.6, 1.0, .82, '#6b4226', -.4, .5, -1.6); caja(4.66, .06, .88, '#e9dfd0', -.4, 1.03, -1.6);
    caja(2.0, .42, .62, '#c8e4ef', -1.2, 1.26, -1.6); caja(.62, .44, .44, '#b9c0c7', 1.1, 1.27, -1.6); obst(-.4, -1.6, 4.7, .95);
    // mesas y sillas para clientes
    for (const [tx, tz] of [[-2.9, 1.1], [2.7, 1.1], [2.7, -1.2]]) {
      caja(.85, .05, .85, '#ede6d8', tx, .74, tz); L.push(part(Cil(.05, .74, 8), '#2c3138', tx, .37, tz));
      for (const dz of [-.58, .58]) caja(.42, .46, .42, '#5e3c24', tx, .23, tz + dz);
      obst(tx, tz, 1.15, 1.35);
    }
    sitios.push({ id: 'tienda:mostrador', n: `Barra · ${n}`, x: -.4, z: -.55, r: 1.6 });
    gente.push({ x: -.4, z: -2.45, h: 0, look: lookStaff }, { x: -2.0, z: 1.1, h: 1.5, look: lookStaff + 55 });
  } else {
    // tienda de moda, inmobiliaria, ferreteria o comercio general
    caja(3.4, .98, .72, '#3a3530', 0, .49, -1.5); caja(3.46, .06, .78, '#e6e0d4', 0, 1.0, -1.5); obst(0, -1.5, 3.5, .82);
    const cols = ['#2f4a6d', '#c84b31', '#3b7a57', '#d8b970', '#f1ede4'];
    for (const sx of [-2.6, 2.6]) {
      caja(.55, 1.55, 2.8, '#d4cdc0', sx, .78, .2); obst(sx, .2, .75, 2.9, true);
      for (let i = 0; i < 5; i++) caja(.36, .68, .32, cols[(i + id) % cols.length], sx, 1.05, -.85 + i * .42);
    }
    sitios.push({ id: 'tienda:mostrador', n: `Mostrador · ${n}`, x: 0, z: -.5, r: 1.55 });
    gente.push({ x: 0, z: -2.35, h: 0, look: lookStaff });
  }

  h.s.add(new THREE.Mesh(mergeGeometries(L), lambert({ vertexColors: true })));
  // rotulo interior con el nombre real del comercio + cartel de salida
  const rotTex = lienzo(512, 96, g => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 96);
    g.strokeStyle = fg; g.globalAlpha = .45; g.lineWidth = 4; g.strokeRect(4, 4, 504, 88); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 38px system-ui,sans-serif'; g.fillText(n.toUpperCase(), 256, 50, 476);
  });
  h.pon(new THREE.PlaneGeometry(Math.min(W_ - 1.2, 5.2), .88), luzPropia({ map: rotTex }), 0, H_ - .62, -D_ / 2 + .08);
  h.pon(new THREE.PlaneGeometry(1.0, .28), luzPropia({ map: neon('SALIDA', '#2fbf6a', 256, 72), transparent: true }), 0, 2.48, D_ / 2 - .1, Math.PI);

  h.s.add(new THREE.HemisphereLight('#fffaf0', '#8d8272', 1.95));
  for (const [x, z] of [[-W_ * .24, -D_ * .15], [W_ * .24, D_ * .15]]) {
    const l = new THREE.PointLight('#fff4e2', 7.5, 11); l.position.set(x, H_ - .25, z); h.s.add(l);
  }
  return {
    ...h, clave: 'tienda:' + id + ':' + n, nombre: n, tipoTienda: tipo, entrada: { x: 0, z: D_ / 2 - 1.25, h: Math.PI },
    gente, altos, muros, sitios, anima() {},
  };
}

// ------------------------------------------------------------------ moverse y mirar dentro
export function andaDentro(sala_, q, dt, inp, camYaw, angDiff) {
  let mx = inp.x, my = inp.y; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const go = l > .08, sp = inp.run ? 3.6 : 2.1; q.sv = (q.sv || 0) + ((go ? sp * Math.min(1, l) : 0) - (q.sv || 0)) * Math.min(1, dt * (go ? 6 : 11));
  if (go) q.dir = camYaw + Math.atan2(-mx, my);
  if (q.sv > .06) {
    q.h += angDiff(q.dir, q.h) * Math.min(1, dt * 12); q.x += Math.sin(q.dir) * q.sv * dt; q.z += Math.cos(q.dir) * q.sv * dt; q.v = q.sv; q.phase += q.sv * dt * stride(q.sv);
  } else q.v = 0;
  const R = .28;
  q.x = Math.max(-sala_.ancho / 2 + R, Math.min(sala_.ancho / 2 - R, q.x)); q.z = Math.max(-sala_.fondo / 2 + R, Math.min(sala_.fondo / 2 - R, q.z));
  for (const [a, b, c, d] of sala_.muros) if (q.x > a - R && q.x < c + R && q.z > b - R && q.z < d + R) { // se sale por el lado mas corto
    const s = [q.x - (a - R), c + R - q.x, q.z - (b - R), d + R - q.z], m = Math.min(...s), i = s.indexOf(m);
    if (i === 0) q.x = a - R; else if (i === 1) q.x = c + R; else if (i === 2) q.z = b - R; else q.z = d + R;
  }
}
export function miraDentro(sala_, camera, q, camYaw, camPitch, primera) {
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw), cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  if (primera) { camera.position.set(q.x, 1.66, q.z); camera.lookAt(q.x + fx * cp, 1.66 - sp, q.z + fz * cp); return; }
  const d = Math.min(3.6, sala_.ancho * .34), mx = sala_.ancho / 2 - .15, mz = sala_.fondo / 2 - .15;
  let x = Math.max(-mx, Math.min(mx, q.x - fx * cp * d)), z = Math.max(-mz, Math.min(mz, q.z - fz * cp * d));
  const n = Math.ceil(Math.hypot(x - q.x, z - q.z) / .12); // sin atravesar tabiques ni meterse en un armario
  for (let i = 1; i <= n; i++) { const t = i / n, px = q.x + (x - q.x) * t, pz = q.z + (z - q.z) * t; if (sala_.altos.some(([a, b, c, e]) => px > a - .1 && px < c + .1 && pz > b - .1 && pz < e + .1)) { x = q.x + (x - q.x) * (i - 1) / n; z = q.z + (z - q.z) * (i - 1) / n; break; } }
  const cerca = Math.hypot(x - q.x, z - q.z);
  camera.position.set(x, Math.max(.6, Math.min(sala_.alto - .15, 1.7 + sp * d + Math.max(0, d * .6 - cerca) * .3)), z);
  camera.lookAt(q.x + fx * .8, 1.15, q.z + fz * .8);
}
