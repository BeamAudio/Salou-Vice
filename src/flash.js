// Flash Back (Salou): lo luminoso del exterior (rotulo, focos, guirnaldas de las palmeras y letrero colgado) y su sala,
// dibujados a mano sobre las fotos, el dosier y el plano publicados por el local. No se incrusta ninguna imagen suya.
import * as THREE from 'three';
import { part } from './models.js';
import { lienzo, sala, lambert, luzPropia } from './interior.js';
import { losa, cartel, botellas, bailarines, solidos } from './tropical.js';
import { FLASH, FLASH_PALMAS } from './hitos.js';

const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cil = (r, h, n = 12) => new THREE.CylinderGeometry(r, r, h, n), Plano = (w, h) => new THREE.PlaneGeometry(w, h);
const azar = s => { let k = s % 2147483647 || 1; return () => (k = k * 48271 % 2147483647) / 2147483647; };
const aditivo = o => luzPropia({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...o });
const mancha = () => lienzo(128, 128, g => { const c = g.createRadialGradient(64, 64, 2, 64, 64, 62); c.addColorStop(0, '#fff'); c.addColorStop(.4, 'rgba(255,255,255,.4)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, 128, 128); });
// cada letra: ancho y trazos en una caja de alto 10 (base en 10, x minuscula desde 4)
const GLIFOS = {
  f: [4.6, g => { g.moveTo(1.4, 10); g.lineTo(1.4, 2.6); g.quadraticCurveTo(1.6, .2, 4, .8); g.moveTo(.2, 4.8); g.lineTo(3.4, 4.6); }],
  l: [2.6, g => { g.moveTo(1, .6); g.quadraticCurveTo(.7, 6, 1.1, 8.6); g.quadraticCurveTo(1.4, 10, 2.2, 9.6); }],
  a: [5.6, g => { g.moveTo(4.4, 4.6); g.bezierCurveTo(-.6, 2.8, -.8, 11.2, 4.2, 9.2); g.moveTo(4.4, 4.4); g.quadraticCurveTo(4, 9.6, 5, 9.8); }],
  s: [4.8, g => { g.moveTo(3.9, 4.7); g.bezierCurveTo(1, 3.2, -.2, 6.4, 2.3, 7); g.bezierCurveTo(5.4, 7.6, 3.8, 11.2, .7, 9.4); }],
  h: [5.6, g => { g.moveTo(1, .6); g.lineTo(1.1, 9.8); g.moveTo(1.1, 6.6); g.bezierCurveTo(2.6, 3.4, 5.2, 3.4, 4.6, 9.8); }],
  b: [5.6, g => { g.moveTo(1, .6); g.lineTo(1.1, 9.6); g.bezierCurveTo(6.6, 11.6, 6.4, 2.6, 1.1, 5.6); }],
  c: [4.8, g => { g.moveTo(4.2, 5); g.bezierCurveTo(.2, 2.6, -1, 11.6, 4.2, 9.2); }],
  k: [5, g => { g.moveTo(1, .6); g.lineTo(1.1, 9.8); g.moveTo(4.2, 4.4); g.lineTo(1.4, 7.2); g.lineTo(4.4, 9.8); }],
  ' ': [2.4, () => {}],
};
const letras = (texto, w, h, borde) => lienzo(w, h, g => {
  const L = [...texto.toLowerCase()].map(c => GLIFOS[c]), ancho = L.reduce((t, q) => t + q[0] + 1, -1), k = Math.min((w - h * .3) / ancho, h * .76 / 10);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [color, grueso] of [[borde, 2.5], ['#fff', 1.9]]) {
    g.save(); g.translate((w - ancho * k) / 2, (h - 10 * k) / 2); g.scale(k, k); g.strokeStyle = color; g.lineWidth = grueso;
    L.forEach(([a, trazo], i) => { g.save(); g.translate(0, i % 2 ? -.35 : .25); g.beginPath(); trazo(g); g.stroke(); g.restore(); g.translate(a + 1, 0); }); g.restore();
  }
});

export function fachadaFlash(scene, M) {
  const { o, F } = FLASH, G = new THREE.Group(); G.position.set(o[0], M.H(o[0] - F[0] * 2, o[1] - F[1] * 2) + .12, o[1]); G.rotation.y = Math.atan2(F[0], F[1]); scene.add(G);
  const pon = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); return m; };
  // el encalado: blanco aunque el muro mire a la sombra, como en la foto
  const cal = luzPropia({ map: lienzo(512, 128, g => { const r = azar(7); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 128); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(120,112,100,${r() * .09})`; g.fillRect(r() * 512, r() * 128, 1 + r() * 4, 1 + r() * 3); } const s = g.createLinearGradient(0, 100, 0, 128); s.addColorStop(0, 'rgba(90,80,70,0)'); s.addColorStop(1, 'rgba(90,80,70,.28)'); g.fillStyle = s; g.fillRect(0, 100, 512, 28); }) });
  pon(Plano(23.25, 6.1), cal, 0, 3.05, .05);
  const rot = luzPropia({ map: letras('flash back', 1024, 224, '#c9d4e8'), transparent: true, depthWrite: false }); pon(Plano(11, 2.4), rot, 1.6, 7.55, .72);
  // focos bajo las lamas y su mancha de luz en la pared encalada
  const haz = aditivo({ map: mancha(), color: '#dfe9ff', opacity: .34 }), focos = [];
  for (const x of [-5.5, 2.5, 8.5]) { pon(Box(.34, .18, .3), lambert({ color: '#2a2c30' }), x, 6.02, .62); focos.push(pon(Plano(3.6, 7.2), haz, x, 3.0, .44)); }
  // letrero de letra suelta colgado de dos cables sobre el jardin
  const script = luzPropia({ map: letras('Flash back', 512, 112, '#ffd9a0'), transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const local = ([x, z], y) => new THREE.Vector3(x, y, z), colgado = pon(Plano(4.4, .96), script, -12.25, 4.9, -29, .298);
  const cable = new THREE.LineBasicMaterial({ color: '#3a3428' });
  for (const y of [5.42, 4.4]) G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([local(FLASH_PALMAS[1], y), local(FLASH_PALMAS[2], y)]), cable));
  // guirnaldas enrolladas en los troncos
  const pts = [], guirnaldas = [];
  for (const [x, z] of FLASH_PALMAS) for (let i = 0; i < 260; i++) { const t = i / 260, a = t * 58 + (i % 2) * Math.PI, rad = .44 - t * .05; pts.push(x + Math.cos(a) * rad + .1 * t * t, .5 + t * 6.6, z + Math.sin(a) * rad); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const puntos = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffcf6e', size: .11, map: mancha(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); G.add(puntos); guirnaldas.push(puntos);
  return {
    anima(t, noche) {
      const de = noche > .25; for (const m of focos) m.visible = de; puntos.visible = de;
      cal.color.set(noche > .7 ? '#57525e' : de ? '#a89c94' : '#d6d4ce');
      rot.color.set(de ? '#e4ecff' : '#d9dade'); script.color.set(de ? '#ffffff' : '#c8c4ba'); colgado.visible = true;
    },
  };
}

// ------------------------------------------------------------------ sala principal: simbolos de la paz colgados, flotadores y confeti
export function salaFlash(calidad) {
  const r = azar(1969), h = sala(22, 16, 5.2, new THREE.MeshPhongMaterial({ map: losa([30, 22], '#161214', '#2c2426'), specular: '#4a3a3a', shininess: 40 }), lambert({ color: '#1c1418' }), lambert({ color: '#0a0809' }));
  const pon = h.pon, L = [], caja = (w, alto, d, c, x, y, z) => L.push(part(Box(w, alto, d), c, x, y, z));
  // barra curva al fondo izquierda, cabina de dj y pantalla
  for (let i = 0; i < 11; i++) { const a = -.7 + i * .14, x = -10.2 + Math.cos(a) * 1.7, z = -1 + Math.sin(a) * 6; L.push(part(Box(.6, 1.1, .92), '#20141c', x, .55, z, 0, -a * .5)); L.push(part(Box(.75, .06, .95), '#b8aaa0', x, 1.13, z, 0, -a * .5)); }
  botellas(L, -10.7, 1.7, -3.6, 34, .15, r); caja(.24, .05, 5.4, '#4a3a40', -10.75, 1.5, -1);
  caja(5.2, .6, 1.8, '#171218', 0, .3, -6.8); caja(3.4, 1.05, .7, '#221a20', 0, 1.1, -6.2);
  for (const x of [-.7, .7]) L.push(part(Cil(.28, .05, 18), '#0c0c10', x, 1.65, -6.2));
  const tele = document.createElement('canvas'); tele.width = 384; tele.height = 224; const tv = new THREE.CanvasTexture(tele); tv.colorSpace = THREE.SRGBColorSpace;
  const pinta = f => {
    const g = tele.getContext('2d'); g.fillStyle = f % 2 ? '#f2b91c' : '#ee9a16'; g.fillRect(0, 0, 384, 224);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#d8402a' : '#2f8f6a'; g.beginPath(); g.arc((i * 97 + f * 9) % 400 - 8, (i * 61) % 224, 10 + i % 4 * 4, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px "Arial Rounded MT Bold",Impact,system-ui,sans-serif'; g.lineWidth = 10; g.strokeStyle = '#c4261c'; g.fillStyle = '#fff6c8';
    for (const [t, y] of [['WILD', 68], ['SUMMER', 156]]) { g.strokeText(t, 192, y, 350); g.fillText(t, 192, y, 350); } tv.needsUpdate = true;
  };
  pinta(0); caja(5.0, 2.9, .12, '#0c0c0e', 0, 3.1, -7.9); pon(Plano(4.7, 2.65), luzPropia({ map: tv, color: '#cfcfcf' }), 0, 3.1, -7.82);
  // simbolos de la paz gigantes, colgados
  const paces = [[-5.5, 3.6, -3, '#e8602a', 1.2], [5.2, 3.7, -3.4, '#6a9a3a', 1.25], [-2.2, 4.0, -5.4, '#e8a030', .8], [6.8, 3.5, 2.2, '#d8323a', 1.0], [-6.8, 3.8, 2.8, '#2a9a9a', .9]].map(([x, y, z, c, R]) => {
    const g = new THREE.Group(), m = lambert({ color: c, emissive: new THREE.Color(c).multiplyScalar(.45) }), pieza = (geo, px, py, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, 0); q.rotation.z = rz; g.add(q); };
    pieza(new THREE.TorusGeometry(R, R * .12, 8, 28), 0, 0); pieza(Box(R * .2, R * 2, R * .16), 0, 0); for (const s of [-1, 1]) pieza(Box(R * .2, R, R * .16), s * R * .354, -R * .354, s * Math.PI / 4);
    g.position.set(x, y, z); h.s.add(g); L.push(part(Cil(.012, 5.2 - y - R, 4), '#8a8078', x, (5.2 + y + R) / 2, z)); return g;
  });
  // flotadores: roscos y un cisne
  for (const [x, y, z, c] of [[2.6, 3.9, -1.2, '#f2a0b4'], [-3.4, 4.1, 1.4, '#f6c83c'], [8.2, 3.8, -5, '#38b8c8']]) L.push(part(new THREE.TorusGeometry(.62, .24, 10, 22), c, x, y, z, 1.2, x));
  L.push(part(new THREE.SphereGeometry(.55, 14, 10), '#f4f2ee', 1.2, 3.7, 2.6, 0, 0, 0, 1.3, .7, 1), part(Cil(.12, .8, 10), '#f4f2ee', 1.85, 4.15, 2.6, 0, 0, -.35), part(new THREE.SphereGeometry(.2, 10, 8), '#f4f2ee', 2.0, 4.58, 2.6), part(new THREE.ConeGeometry(.08, .26, 8), '#f08a1c', 2.24, 4.55, 2.6, 0, 0, -Math.PI / 2));
  // reservados a la derecha y entramado de focos
  for (const z of [-4.6, -1.4, 1.8, 4.6]) { caja(1.0, .45, 2.2, '#5a1c34', 10.4, .23, z); caja(.35, 1.1, 2.2, '#4a142a', 10.82, .55, z); caja(.8, .06, .8, '#141014', 9.2, .72, z); caja(.1, .72, .1, '#3a3a40', 9.2, .36, z); }
  for (let z = -6; z <= 5; z += 2.75) caja(20, .1, .1, '#34343c', 0, 4.95, z); for (let x = -9; x <= 9; x += 4.5) caja(.1, .1, 12, '#34343c', x, 5.02, -.5);
  for (let z = -6; z <= 5; z += 2.75) for (let x = -8; x <= 8; x += 2.7) L.push(part(Box(.26, .24, .24), '#121216', x, 4.76, z));
  caja(2.0, 2.5, .08, '#101014', 0, 1.25, 7.92); pon(Plano(1.2, .24), luzPropia({ map: cartel('SALIDA', '#2fbf6a'), transparent: true }), 0, 2.72, 7.86, Math.PI);
  solidos(h, L);
  // haces cruzados, confeti y luces
  const haces = [0, 1, 2, 3, 4, 5, 6, 7].map(i => pon(new THREE.ConeGeometry(.34, 5.4, 10, 1, true).translate(0, -2.7, 0), aditivo({ color: ['#8fd8ff', '#ff8a4a', '#ffffff', '#ff4ab0'][i % 4], opacity: .1 }), -8 + i * 2.3, 4.7, i % 2 ? -5 : -1.5));
  const N = [120, 280, 420][calidad] ?? 280, confeti = new THREE.InstancedMesh(Plano(.09, .045), luzPropia({ color: '#fff', side: THREE.DoubleSide }), N), o = new THREE.Object3D(), C = Array.from({ length: N }, (_, i) => { confeti.setColorAt(i, new THREE.Color(['#ffd060', '#fff0d8', '#ff7a50', '#ffffff'][i % 4])); return [r() * 16 - 8, r() * 5, r() * 11 - 5.5, r() * 6.28]; }); h.s.add(confeti);
  const luces = [0, 1, 2].map(i => { const l = new THREE.PointLight(['#ff7a3a', '#ffd0a0', '#e83a8a'][i], 16, 15); h.s.add(l); return l; });
  h.s.add(new THREE.HemisphereLight('#e8ccc8', '#503028', 2.7));
  const gente = bailarines(r, [15, 28, 40][calidad] ?? 28, -7.2, 7.6, -4.6, 5.8, Math.PI);
  gente.push({ x: 0, z: -7.0, y: .6, h: 0, look: 1969, fase: 0, baila: true }, { x: -10.45, z: -1, h: Math.PI / 2, look: r() * 9999 | 0 });
  let ultimo = -1;
  return {
    ...h, clave: 'disco:Flash Back', nombre: 'Flash Back', estilo: 1, entrada: { x: 0, z: 6, h: Math.PI }, gente, altos: [],
    muros: [[-2.6, -8, 2.6, -5.8], [-10.2, -5, -8.2, 3], [9.8, -6, 11, 6]], pista: [-7.4, -4.8, 7.8, 6],
    sitios: [{ id: 'salir', n: 'Salir', x: 0, z: 7.4, r: 1.2 }, { id: 'barra', n: 'Barra', x: -7.7, z: -1, r: 1.6 }, { id: 'dj', n: 'DJ', x: 0, z: -5.2, r: 1.0 }],
    anima(dt, t, golpe) {
      const b = Math.floor(golpe), p = Math.exp(-(golpe % 1) * 4);
      if (b !== ultimo) { ultimo = b; if (b % 2 === 0) pinta(b >> 1); }
      paces.forEach((g, i) => { g.rotation.y = Math.sin(t * .35 + i * 2) * .5; });
      haces.forEach((m, i) => { m.rotation.set(Math.sin(t * .9 + i * 1.3) * .7, 0, Math.cos(t * .7 + i * 2.1) * .6); m.material.opacity = .03 + .12 * p * ((b + i) % 2 ? 1 : .4); });
      C.forEach((c, i) => { const y = 5 - ((t * (.6 + (i % 5) * .08) + c[1]) % 5); o.position.set(c[0] + Math.sin(t + c[3]) * .25, y, c[2]); o.rotation.set(t * 3 + c[3], c[3], t * 2); o.updateMatrix(); confeti.setMatrixAt(i, o.matrix); }); confeti.instanceMatrix.needsUpdate = true;
      luces.forEach((l, i) => { const a = t * (.45 + i * .2) + i * 2.1; l.position.set(Math.sin(a) * 6.5, 3.9, Math.cos(a * 1.3) * 4.5 - .5); l.intensity = 10 + 18 * p; });
    },
  };
}
