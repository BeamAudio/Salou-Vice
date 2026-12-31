// Salas de Enjoy, Kiss y La Cage, cada una dibujada a mano sobre la foto publicada de su interior (salir.com),
// y los rotulos de puerta inspirados en el de cada local. Las fotos solo son referencia: no se incrustan.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './models.js';
import { lienzo, sala, lambert, luzPropia } from './interior.js';
import { losa, cartel, botellas, bailarines, solidos } from './tropical.js';
import { cebra, labios as beso } from './kiss.js';

const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cil = (r, h, n = 12) => new THREE.CylinderGeometry(r, r, h, n), Plano = (w, h) => new THREE.PlaneGeometry(w, h);
const azar = s => { let k = s % 2147483647 || 1; return () => (k = k * 48271 % 2147483647) / 2147483647; };
const rgb = c => new THREE.Color(c), aditivo = o => luzPropia({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...o });
const mancha = () => lienzo(128, 128, g => { const c = g.createRadialGradient(64, 64, 2, 64, 64, 62); c.addColorStop(0, '#fff'); c.addColorStop(.5, 'rgba(255,255,255,.45)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, 128, 128); });
const puertaSalida = (h, L, z) => { L.push(part(Box(2.0, 2.5, .08), '#101014', 0, 1.25, z - .05)); h.pon(Plano(1.2, .24), luzPropia({ map: cartel('SALIDA', '#2fbf6a'), transparent: true }), 0, 2.72, z - .12, Math.PI); };
const taburete = (L, x, z, alto = .82, c = '#c4c8cc') => L.push(part(Cil(.19, .07, 14), c, x, alto, z), part(Cil(.035, alto, 8), c, x, alto / 2, z), part(Cil(.2, .03, 14), c, x, .02, z), part(new THREE.TorusGeometry(.15, .015, 5, 16), c, x, .3, z, Math.PI / 2));
const altavoz = (L, x, y, z, ry) => L.push(part(Box(.55, .75, .42), '#0d0d10', x, y, z, 0, ry), part(Cil(.19, .02, 16), '#2e2e36', x + Math.sin(ry) * .22, y - .1, z + Math.cos(ry) * .22, Math.PI / 2, ry), part(Cil(.08, .02, 12), '#4a4a54', x + Math.sin(ry) * .22, y + .2, z + Math.cos(ry) * .22, Math.PI / 2, ry));

// ------------------------------------------------------------------ rotulos de puerta
const trazo = (g, t, x, y, fill, borde, ancho, max) => { g.lineJoin = 'round'; g.lineWidth = ancho; g.strokeStyle = borde; g.strokeText(t, x, y, max); g.fillStyle = fill; g.fillText(t, x, y, max); };
const rojoKiss = (g, w, h) => { const r = azar(5); g.fillStyle = '#d8141c'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, k = .82 + r() * .18; g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * w * .47 * k, h / 2 + Math.sin(a) * h * .47 * k); } g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 900 ${h * .52}px "Brush Script MT",cursive,system-ui`; trazo(g, 'Kiss', w / 2, h * .4, '#fff', '#7a060c', h * .05, w * .8); g.font = `italic 600 ${h * .2}px cursive,system-ui`; g.fillStyle = '#fff'; g.fillText('Disco Salou', w / 2, h * .73, w * .7); };
export const ROTULOS = {
  'Enjoy Salou': [3.6, .72, () => lienzo(640, 128, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#0c0907'; g.fillRect(0, 0, 640, 128); g.font = '700 82px system-ui,sans-serif'; g.shadowColor = '#ffa726'; g.shadowBlur = 16; g.fillStyle = '#ffc56a'; g.fillText('Enjoy Salou', 320, 66, 600); })],
  'Kiss Dance Club': [2.0, 1.15, () => lienzo(384, 224, (g, w, h) => rojoKiss(g, w, h)), 4.45], // mas alto: debajo ya hay un rotulo en la fachada
  'La Cage': [2.8, 1.0, () => lienzo(512, 184, g => { g.fillStyle = '#07070a'; g.fillRect(0, 0, 512, 184); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = '#9fd0ff'; g.shadowBlur = 12; g.font = '800 74px Georgia,serif'; g.fillText('LA', 256, 54); g.fillText('CAGE', 256, 126); g.font = '600 17px system-ui'; g.fillText('SALOU · 1968', 256, 170); })],
  'Medusa': [3.0, 1.2, () => lienzo(480, 192, g => { g.fillStyle = '#1a100e'; g.fillRect(0, 0, 480, 192); const c = g.createLinearGradient(140, 0, 340, 90); c.addColorStop(0, '#6fb6c8'); c.addColorStop(1, '#c58ac0'); g.strokeStyle = c; g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; g.beginPath(); g.moveTo(240 + Math.cos(a) * 16, 52 + Math.sin(a) * 16); g.quadraticCurveTo(240 + Math.cos(a + .5) * 40, 52 + Math.sin(a + .5) * 34, 240 + Math.cos(a) * 46, 52 + Math.sin(a) * 40); g.stroke(); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '900 62px system-ui,sans-serif'; g.fillText('MEDUSA', 240, 130, 440); g.fillStyle = '#b79ac4'; g.font = '500 24px system-ui'; g.fillText('S  A  L  O  U', 240, 174); })],
};

// ------------------------------------------------------------------ Enjoy: tarima, barra de chapa acanalada, teles y el nombre encendido
export function salaEnjoy(calidad) {
  const r = azar(211);
  const tarima = lienzo(256, 256, g => { g.fillStyle = '#2b160d'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { const v = r() * 22 | 0, y = r() * 256; for (const o of [y, y - 256]) { g.fillStyle = `rgb(${62 + v},${32 + v * .6 | 0},${18 + v * .3 | 0})`; g.fillRect(i * 32 + 1, o + 2, 30, 252); } } g.globalAlpha = .14; for (let i = 0; i < 700; i++) { g.fillStyle = r() < .5 ? '#000' : '#c9966a'; g.fillRect(r() * 256, r() * 256, 1, r() * 30); } }, [11, 6]);
  const placas = lienzo(128, 128, g => { g.fillStyle = '#0e0e11'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 260; i++) { g.fillStyle = r() < .5 ? '#16161a' : '#08080a'; g.fillRect(r() * 128, r() * 128, 2, 2); } g.strokeStyle = '#3a3c42'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); }, [20, 16]);
  const h = sala(18, 14, 3.7, new THREE.MeshPhongMaterial({ map: tarima, specular: '#6a5a60', shininess: 90 }), lambert({ color: '#20130f' }), lambert({ map: placas }));
  const pon = h.pon, L = [], caja = (w, alto, d, c, x, y, z) => L.push(part(Box(w, alto, d), c, x, y, z));
  // barra: recta y curvada al final, chapa acanalada de acero con la tapa de madera
  const chapa = [], tapa = [], camino = []; for (let z = -5.2; z <= 1.6; z += .11) camino.push([5.3, z]); for (let a = 0; a <= 1.5708; a += .085) camino.push([6.7 - Math.cos(a) * 1.4, 1.6 + Math.sin(a) * 1.4]);
  for (const [x, z] of camino) { const g = Cil(.062, 1.02, 7); g.translate(x, .56, z); chapa.push(g); tapa.push(part(Cil(.2, .06, 8), '#5a3219', x + .08, 1.12, z)); }
  h.s.add(new THREE.Mesh(mergeGeometries(chapa), new THREE.MeshPhongMaterial({ color: '#9aa2ac', specular: '#ffffff', shininess: 60, emissive: '#15181c' }))); L.push(...tapa);
  const pie = luzPropia({ color: '#33ff9a' }); pon(Box(.04, .03, 6.8), pie, 5.2, .07, -1.8);
  caja(.3, 1.0, 8, '#22140e', 8.8, .5, -1.6); const estante = luzPropia({ color: '#ffd9a0' }); for (const y of [1.2, 1.75]) { pon(Box(.28, .045, 6.4), estante, 8.74, y, -1.9); botellas(L, 8.73, y + .03, -5, 44, .14, r); }
  pon(Plano(6.6, 1.2), luzPropia({ color: '#7a3a14' }), 8.9, 1.75, -1.9, -Math.PI / 2);
  const tele = i => lienzo(128, 80, g => { const c = g.createLinearGradient(0, 0, 128, 80); c.addColorStop(0, ['#1a6ad8', '#d82a6a', '#1aa86a', '#d88a1a'][i]); c.addColorStop(1, '#10122a'); g.fillStyle = c; g.fillRect(0, 0, 128, 80); g.fillStyle = '#fff'; g.globalAlpha = .8; g.beginPath(); g.arc(30 + i * 22, 40, 15, 0, 7); g.fill(); g.fillRect(8, 64, 112, 5); });
  for (let i = 0; i < 4; i++) { const z = -3.3 + i * .92; pon(Plano(.82, .5), luzPropia({ map: tele(i) }), 5.95, 2.75, z, -Math.PI / 2); caja(.07, .58, .9, '#101014', 6.0, 2.75, z); caja(.05, .7, .05, '#2a2c30', 6.0, 3.38, z); }
  for (const z of [-3.6, -1.6, .4]) taburete(L, 4.5, z);
  // columnas forradas de acero
  const acero = new THREE.MeshPhongMaterial({ color: '#8c949e', specular: '#ffffff', shininess: 110, emissive: '#101216' }), COL = [[5.6, -5.6], [5.6, 3.6], [-2.6, -5.3]];
  for (const [x, z] of COL) pon(Box(.55, 3.7, .55), acero, x, 1.85, z);
  // pared izquierda: el nombre encendido sobre espejo ahumado, banco de acero y tarima redonda de la gogo
  pon(Plano(9, 2.2), new THREE.MeshPhongMaterial({ color: '#1a1210', specular: '#aa8866', shininess: 140 }), -8.97, 1.75, -.6, Math.PI / 2);
  for (let z = -5.1; z <= 3.9; z += 1.5) caja(.06, 2.2, .06, '#33241c', -8.93, 1.75, z);
  pon(Plano(6.4, 1.28), luzPropia({ map: ROTULOS['Enjoy Salou'][2](), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), -8.88, 2.0, -.6, Math.PI / 2);
  pon(Box(.5, .42, 8.6), acero, -8.65, .21, -.6); pon(Cil(.75, .8, 28), acero, -6.6, .4, 4.2); L.push(part(Cil(.8, .05, 28), '#4a2a16', -6.6, .83, 4.2));
  // cabina al fondo, altavoces, puerta
  caja(3.0, 1.1, .8, '#16100e', 0, .55, -5.9); const frenteDj = luzPropia({ color: '#4a6aff' }); pon(Box(2.8, .05, .03), frenteDj, 0, .85, -5.48); pon(Box(2.8, .05, .03), frenteDj, 0, .25, -5.48);
  for (const x of [-.6, .6]) L.push(part(Cil(.27, .05, 18), '#0c0c10', x, 1.14, -5.9)); for (const [x, z, a] of [[-4, -6.6, .4], [4, -6.6, -.4], [-8.5, -6.2, .8]]) altavoz(L, x, 2.7, z, a);
  puertaSalida(h, L, 7); solidos(h, L);
  // bolas de espejos, estrella verde del laser y manchas de color en la tarima
  const espejo = new THREE.MeshPhongMaterial({ color: '#cfd6e0', specular: '#ffffff', shininess: 180, flatShading: true, emissive: '#2a2d38' });
  const bolas = [[-2.5, -1], [1.8, 1.6], [2.2, -3.2]].map(([x, z]) => { pon(Cil(.008, .45), lambert({ color: '#888' }), x, 3.48, z); return pon(new THREE.IcosahedronGeometry(.24, 2), espejo, x, 3.1, z); });
  const P = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, R = .5 + (i % 3) * .5; P.push(0, 0, 0, Math.cos(a) * R, Math.sin(a) * R, .05); }
  const rayos = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)), new THREE.LineBasicMaterial({ color: '#4dff7a', transparent: true, opacity: .7, blending: THREE.AdditiveBlending, toneMapped: false })); rayos.position.set(4.6, 3.0, -6.3); h.s.add(rayos);
  const suave = mancha(), manchas = ['#2a5cff', '#1fe06a', '#ff2fa0', '#ffd23a', '#2a5cff', '#1fe06a'].map((c, i) => pon(Plano(2.6, 1.5).rotateX(-Math.PI / 2), aditivo({ map: suave, color: c, opacity: .35 }), 0, .015 + i * .002, 0));
  const TONOS = ['#1fe06a', '#2a5cff', '#ff2fa0', '#ffb020'].map(rgb), luces = [0, 1, 2].map(() => { const l = new THREE.PointLight('#2a5cff', 16, 12); h.s.add(l); return l; });
  h.s.add(new THREE.HemisphereLight('#9a96c8', '#3a2418', 1.3));
  const gente = bailarines(r, [10, 18, 26][calidad] ?? 18, -5.4, 3.4, -4.2, 4.6, Math.PI);
  gente.push({ x: -6.6, z: 4.2, y: .85, h: Math.PI / 2 + .4, look: 1307, fase: .5, baila: true }, { x: 0, z: -6.5, h: 0, look: 619, fase: 0, baila: true }, { x: 7.0, z: -2.8, h: -Math.PI / 2, look: r() * 9999 | 0 }, { x: 7.0, z: .3, h: -Math.PI / 2, look: r() * 9999 | 0 }, { x: 4.4, z: -2.6, h: Math.PI / 2, look: r() * 9999 | 0 });
  return {
    ...h, clave: 'disco:Enjoy Salou', nombre: 'Enjoy Salou', estilo: 1, entrada: { x: 0, z: 4.8, h: Math.PI }, gente,
    altos: COL.map(([x, z]) => [x - .28, z - .28, x + .28, z + .28]),
    muros: [[-1.6, -7, 1.6, -5.4], [5.0, -5.4, 9, 1.8], [5.8, 1.6, 9, 3.1], [-9, -5, -8.35, 3.8], [-7.4, 3.4, -5.8, 5.0], ...COL.map(([x, z]) => [x - .28, z - .28, x + .28, z + .28])],
    pista: [-5, -4.4, 3.8, 4.8],
    sitios: [{ id: 'salir', n: 'Salir', x: 0, z: 6.4, r: 1.2 }, { id: 'barra', n: 'Barra', x: 4.3, z: -1.0, r: 1.6 }, { id: 'dj', n: 'DJ', x: 0, z: -4.8, r: 1.0 }],
    anima(dt, t, golpe) {
      const b = Math.floor(golpe), p = Math.exp(-(golpe % 1) * 4), k = (b >> 3) % 4;
      manchas.forEach((m, i) => { const a = t * (.25 + i * .06) * (i % 2 ? 1 : -1) + i * 1.1; m.position.x = Math.sin(a) * 4.6 - 1; m.position.z = Math.cos(a * 1.3 + i) * 4; m.rotation.y = a; m.material.opacity = .18 + .3 * p; });
      luces.forEach((l, i) => { const a = t * (.55 + i * .21) + i * 2.1; l.position.set(Math.sin(a) * 5, 3.0, Math.cos(a * 1.3) * 3.6); l.intensity = 9 + 15 * p; l.color.copy(TONOS[(i + k) % 4]); });
      bolas.forEach((m, i) => { m.rotation.y += dt * (i % 2 ? .7 : -.6); }); rayos.rotation.z = t * .7; rayos.material.opacity = .25 + .6 * p; pie.color.copy(TONOS[k]); frenteDj.color.copy(TONOS[(k + 1) % 4]);
    },
  };
}

// ------------------------------------------------------------------ Kiss: sala pequeña con guirnaldas de bombillas, guitarra de neon y laser
export function salaKiss(calidad) {
  const r = azar(307), h = sala(11, 10, 3.0, new THREE.MeshPhongMaterial({ map: losa([15, 13], '#161018', '#2c2030'), specular: '#554466', shininess: 70 }), lambert({ color: '#3a1838' }), lambert({ color: '#10143a' }));
  const pon = h.pon, L = [], caja = (w, alto, d, c, x, y, z) => L.push(part(Box(w, alto, d), c, x, y, z)), o = new THREE.Object3D();
  // guirnaldas de bombillas de lado a lado
  const B = [], cable = [], COLS = ['#ffffff', '#3a6cff', '#ffffff', '#ff3a3a'];
  for (const [z0, z1] of [[-4.2, -2.6], [-2.2, -3.4], [-.8, .6], [1.6, .2], [2.6, 3.8]]) for (let i = 0; i <= 18; i++) { const t = i / 18, x = -5.45 + t * 10.9, z = z0 + (z1 - z0) * t, y = 2.93 - Math.sin(t * Math.PI) * .34; if (i < 18) { const t1 = (i + 1) / 18; cable.push(x, y + .06, z, -5.45 + t1 * 10.9, 2.99 - Math.sin(t1 * Math.PI) * .34, z0 + (z1 - z0) * t1); } if (i && i < 18) B.push([x, y, z, COLS[B.length % 4]]); }
  h.s.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cable, 3)), new THREE.LineBasicMaterial({ color: '#0a0a0c' })));
  const bombillas = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 10, 7), luzPropia({ color: '#fff' }), B.length);
  B.forEach(([x, y, z, c], i) => { o.position.set(x, y, z); o.updateMatrix(); bombillas.setMatrixAt(i, o.matrix); bombillas.setColorAt(i, rgb(c)); }); h.s.add(bombillas);
  // lampara central de globos
  const globo = luzPropia({ color: '#eef4ff' }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; pon(new THREE.SphereGeometry(.11, 12, 8), globo, Math.cos(a) * .42, 2.52, Math.sin(a) * .42); L.push(part(Box(.42, .025, .025), '#b08a3a', Math.cos(a) * .21, 2.56, Math.sin(a) * .21, 0, -a)); }
  pon(new THREE.SphereGeometry(.15, 12, 8), globo, 0, 2.34, 0); L.push(part(Cil(.02, .5), '#b08a3a', 0, 2.75, 0));
  // fondo: espejos con luz roja, cabina blanca y la guitarra de neon
  const fondo = luzPropia({ map: lienzo(512, 144, g => { const c = g.createLinearGradient(0, 0, 0, 144); c.addColorStop(0, '#2a0a52'); c.addColorStop(1, '#d81a5a'); g.fillStyle = c; g.fillRect(0, 0, 512, 144); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,${90 + r() * 120 | 0},${120 + r() * 120 | 0},${.12 + r() * .3})`; g.fillRect(r() * 512, 20 + r() * 40, 4 + r() * 12, 144); } g.strokeStyle = '#1a0824'; g.lineWidth = 5; for (let x = 0; x <= 512; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 144); g.stroke(); } }) });
  pon(Plano(8, 2.25), fondo, 1.0, 1.55, -4.97);
  caja(2.8, 1.05, .75, '#d8d4dc', 0, .53, -3.9); caja(2.9, .06, .85, '#222228', 0, 1.09, -3.9); for (const x of [-.6, .6]) L.push(part(Cil(.26, .05, 18), '#0c0c10', x, 1.15, -3.9));
  const guitarra = lienzo(384, 192, g => { g.strokeStyle = '#fff'; g.shadowColor = '#ff6ab0'; g.shadowBlur = 14; g.lineWidth = 8; g.lineJoin = g.lineCap = 'round'; g.translate(192, 96); g.rotate(-.22);
    g.beginPath(); g.moveTo(-20, -18); g.bezierCurveTo(-50, -52, -90, -34, -90, -20); g.bezierCurveTo(-170, -70, -176, 70, -96, 46); g.bezierCurveTo(-70, 70, -30, 60, -34, 30); g.bezierCurveTo(-10, 26, -6, 14, 8, 12); g.lineTo(136, 10); g.lineTo(178, 22); g.lineTo(174, -22); g.lineTo(136, -10); g.lineTo(8, -12); g.closePath(); g.stroke(); g.lineWidth = 3; for (const y of [-4, 4]) { g.beginPath(); g.moveTo(-110, y); g.lineTo(150, y); g.stroke(); } g.beginPath(); g.arc(-88, 6, 17, 0, 7); g.stroke(); });
  pon(Plano(2.5, 1.25), luzPropia({ map: guitarra, transparent: true }), .2, 2.1, -4.9);
  // pared izquierda: pantalla de proyeccion y los labios azules; barra pequeña
  pon(Plano(1.7, 1.2), luzPropia({ map: lienzo(256, 180, g => { const c = g.createLinearGradient(0, 0, 256, 180); c.addColorStop(0, '#e8ecf4'); c.addColorStop(1, '#8a94b8'); g.fillStyle = c; g.fillRect(0, 0, 256, 180); g.fillStyle = '#2a2a3a'; g.fillRect(24, 110, 208, 40); g.fillStyle = '#c8103a'; g.font = '900 46px system-ui'; g.textAlign = 'center'; g.fillText('KISS', 128, 80); }) }), -5.47, 1.95, -2.6, Math.PI / 2);
  const labios = lienzo(192, 128, g => { g.fillStyle = '#35a8ff'; g.shadowColor = '#35a8ff'; g.shadowBlur = 14; g.beginPath(); g.moveTo(18, 62); g.bezierCurveTo(48, 36, 70, 18, 96, 40); g.bezierCurveTo(122, 18, 144, 36, 174, 62); g.bezierCurveTo(130, 60, 116, 54, 96, 62); g.bezierCurveTo(76, 54, 62, 60, 18, 62); g.moveTo(18, 68); g.bezierCurveTo(62, 70, 76, 78, 96, 74); g.bezierCurveTo(116, 78, 130, 70, 174, 68); g.bezierCurveTo(140, 116, 52, 116, 18, 68); g.fill(); });
  pon(Plano(1.2, .8), aditivo({ map: labios }), -5.46, 1.95, -.4, Math.PI / 2);
  // la barra blanca con rayas de luz y los labios, pilares de cebra y globos blancos, como en la web del local
  caja(.65, 1.06, 4.6, '#d4d0e0', -4.3, .53, 1.4); caja(.82, .07, 4.75, '#3a0c14', -4.27, 1.1, 1.4); const led = luzPropia({ color: '#ff2fa0' }); pon(Box(.04, .05, 4.6), led, -3.95, .08, 1.4);
  pon(Plano(4.6, 1.04), luzPropia({ map: lienzo(768, 176, g => { const q = azar(41); g.fillStyle = '#9a9cf0'; g.fillRect(0, 0, 768, 176); g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 6; for (let x = 14; x < 768; x += 16 + q() * 26) { g.lineWidth = 2.5 + q() * 3; g.beginPath(); g.moveTo(x, 18 + q() * 14); g.lineTo(x + (q() - .5) * 34, 160); g.stroke(); } g.shadowBlur = 0; beso(g, 500, 88, 46, '#5a0812'); }) }), -3.96, .55, 1.4, Math.PI / 2);
  const rayas = luzPropia({ map: cebra(128, 384, 13, 34), color: '#a8a4d8' }); for (const z of [-.4, 1.4, 3.2]) pon(Box(.3, 1.9, .5), rayas, -5.34, 2.05, z);
  for (const [x, z, y, R] of [[-4.4, .2, 2.45, .2], [-4.7, 2.3, 2.6, .17], [-3.9, 3.4, 2.35, .14], [-2.6, -3.0, 2.5, .15], [3.4, 2.9, 2.55, .16]]) { pon(new THREE.SphereGeometry(R, 14, 10), luzPropia({ color: '#e8ecff' }), x, y, z); L.push(part(Cil(.008, 3 - y, 4), '#888', x, (3 + y) / 2, z)); }
  botellas(L, -5.28, 1.57, .3, 17, .13, r); caja(.24, .04, 2.6, '#c8d8ff', -5.3, 1.55, 1.4);
  for (const z of [1.0, 1.9, 2.8]) taburete(L, -3.6, z, .76, '#d0ccd4');
  // focos colgados, altavoces, rotulo y puerta
  for (const [x, z] of [[2.6, -1], [3.8, 1.8], [-1.6, -2.4]]) { L.push(part(Cil(.02, .3), '#222', x, 2.85, z), part(Box(.3, .26, .24), '#0d0d10', x, 2.62, z), part(Cil(.12, .2, 12), '#15151a', x, 2.42, z)); }
  altavoz(L, -5.0, 2.35, -4.4, .8); altavoz(L, 5.0, 2.35, -4.4, -.8);
  pon(Plano(1.7, .98), luzPropia({ map: ROTULOS['Kiss Dance Club'][2](), transparent: true }), 5.46, 2.0, 2.4, -Math.PI / 2);
  puertaSalida(h, L, 5); solidos(h, L);
  // piramide de luz en la esquina derecha y haces de laser
  const piramide = aditivo({ color: '#9fd8ff', opacity: .16 }); pon(new THREE.ConeGeometry(1.5, 2.1, 4, 1, true), piramide, 3.9, 1.6, -3.4);
  const haces = [0, 1, 2, 3].map(i => pon(new THREE.ConeGeometry(.3, 3.4, 10, 1, true).translate(0, -1.7, 0), aditivo({ color: COLS[i], opacity: .06 }), [-3, 3, -1.5, 1.5][i], 2.9, [-2, -2, 1.5, 1.5][i]));
  const luces = ['#ff1f8a', '#2a4cff', '#ff2a3a'].map(c => { const l = new THREE.PointLight(c, 9, 8); h.s.add(l); return l; });
  h.s.add(new THREE.HemisphereLight('#b08ad8', '#38142a', 1.45));
  const gente = bailarines(r, [8, 15, 22][calidad] ?? 15, -2.8, 4.4, -2.6, 3.4, Math.PI);
  gente.push({ x: 0, z: -4.5, h: 0, look: 8123, fase: 0, baila: true }, { x: -4.95, z: 1.4, h: Math.PI / 2, look: r() * 9999 | 0 }, { x: -3.5, z: 2.4, h: -Math.PI / 2, look: r() * 9999 | 0 });
  const c = new THREE.Color(); let ultimo = -1;
  return {
    ...h, clave: 'disco:Kiss Dance Club', nombre: 'Kiss Dance Club', estilo: 2, entrada: { x: 0, z: 3.3, h: Math.PI }, gente, altos: [],
    muros: [[-1.5, -5, 1.5, -3.45], [-5.5, -1, -3.9, 3.8]], pista: [-3, -3, 4.6, 3.6],
    sitios: [{ id: 'salir', n: 'Salir', x: 0, z: 4.4, r: 1.0 }, { id: 'barra', n: 'Barra', x: -3.4, z: 1.9, r: 1.3 }, { id: 'dj', n: 'DJ', x: 0, z: -2.9, r: 1.0 }],
    anima(dt, t, golpe) {
      const b = Math.floor(golpe), p = Math.exp(-(golpe % 1) * 4);
      if (b !== ultimo) { ultimo = b; for (let i = 0; i < B.length; i++) bombillas.setColorAt(i, c.set(B[i][3]).multiplyScalar((i + b) % 7 ? 1 : .25)); bombillas.instanceColor.needsUpdate = true; }
      luces.forEach((l, i) => { const a = t * (.6 + i * .25) + i * 2.1; l.position.set(Math.sin(a) * 3.2, 2.3, Math.cos(a * 1.3) * 2.6 - .6); l.intensity = 6 + 9 * p; });
      haces.forEach((m, i) => { m.rotation.set(Math.sin(t * 1.1 + i * 1.7) * .7, 0, Math.cos(t * .9 + i * 2.3) * .7); m.material.opacity = .025 + .06 * p; });
      piramide.opacity = .07 + .18 * p; led.color.setHSL((.9 + (b % 8 < 4 ? 0 : -.3)) % 1, 1, .55);
    },
  };
}

// ------------------------------------------------------------------ La Cage: nave negra llena de focos y humo, fondo blanco en angulo
export function salaCage(calidad) {
  const r = azar(1968), h = sala(20, 15, 4.3, new THREE.MeshPhongMaterial({ map: losa([27, 20], '#0e0e12', '#22222a'), specular: '#3a4058', shininess: 60 }), lambert({ color: '#0d0c12' }), lambert({ color: '#050507' }));
  const pon = h.pon, L = [], caja = (w, alto, d, c, x, y, z) => L.push(part(Box(w, alto, d), c, x, y, z)), o = new THREE.Object3D();
  // fondo: paneles blancos en angulo y cabina en alto
  const blanco = new THREE.MeshPhongMaterial({ color: '#c9d0dc', emissive: '#232a36', shininess: 20 });
  for (const [x, ry, rz] of [[-3.6, .45, .22], [3.6, -.45, -.22]]) { const m = pon(Box(3.6, 3.0, .12), blanco, x, 2.0, -6.4, ry); m.rotation.z = rz; }
  pon(Box(3.2, .7, .1), blanco, 0, 3.6, -7.3);
  caja(4.2, .5, 1.9, '#15151c', 0, .25, -6.4); caja(3.0, 1.05, .7, '#101016', 0, 1.02, -5.85); for (const x of [-.65, .65]) L.push(part(Cil(.27, .05, 18), '#0c0c10', x, 1.57, -5.85));
  const frente = luzPropia({ color: '#dfeaff' }); pon(Box(2.8, .06, .03), frente, 0, 1.4, -5.49); pon(Box(4.1, .05, .03), frente, 0, .42, -5.44);
  // arco encendido a la izquierda y paneles rojos a la derecha
  const arco = luzPropia({ map: lienzo(256, 192, g => { const c = g.createRadialGradient(128, 192, 10, 128, 192, 190); c.addColorStop(0, '#eaf2ff'); c.addColorStop(1, '#2a3a78'); g.fillStyle = c; g.beginPath(); g.moveTo(6, 192); g.bezierCurveTo(6, -40, 250, -40, 250, 192); g.fill(); g.strokeStyle = '#05060a'; g.lineWidth = 9; for (let x = 40; x < 250; x += 44) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 192); g.stroke(); } }), transparent: true });
  pon(Plano(4.2, 3.1), arco, -9.96, 1.55, -2.4, Math.PI / 2);
  const rojo = luzPropia({ color: '#b01828' }); for (const z of [-4.2, -1.2, 1.8]) { pon(Plano(1.1, 1.7), rojo, 9.96, 2.1, z, -Math.PI / 2); caja(.06, 1.9, 1.3, '#1a0a0e', 9.99, 2.1, z); }
  // dos barras
  for (const [x, lado] of [[-8.7, 1], [8.7, -1]]) { const z = 3.0; caja(.7, 1.08, 4.2, '#0c0c12', x, .54, z); caja(.85, .06, 4.3, '#23232c', x, 1.11, z); botellas(L, x - lado * 1.0, 1.56, z - 1.7, 24, .15, r); caja(.24, .05, 3.8, '#3a3c46', x - lado * 1.0, 1.53, z); pon(Box(.04, .05, 4.1), frente, x + lado * .37, .98, z); }
  // entramado de focos en el techo
  for (let z = -5; z <= 4; z += 2.25) caja(18, .1, .1, '#2c2e36', 0, 4.08, z); for (let x = -8; x <= 8; x += 4) caja(.1, .1, 11, '#2c2e36', x, 4.14, -.5);
  const F = []; for (let z = -5; z <= 4; z += 2.25) for (let x = -7; x <= 7; x += 2) F.push([x + (r() - .5), z]);
  for (const [x, z] of F) L.push(part(Box(.26, .22, .22), '#111116', x, 3.9, z), part(Cil(.12, .2, 10), '#18181f', x, 3.7, z));
  const lentes = new THREE.InstancedMesh(Cil(.085, .03, 10), luzPropia({ color: '#fff' }), F.length); F.forEach(([x, z], i) => { o.position.set(x, 3.59, z); o.updateMatrix(); lentes.setMatrixAt(i, o.matrix); lentes.setColorAt(i, rgb('#cfe0ff')); }); h.s.add(lentes);
  const tubo = luzPropia({ color: '#f4f8ff' }); pon(Box(1.5, .07, .07), tubo, 2.2, 3.55, -4.2, .5);
  for (const [x, a] of [[-6.5, .45], [6.5, -.45], [-9.4, .9], [9.4, -.9]]) altavoz(L, x, 3.2, -6.6, a);
  puertaSalida(h, L, 7.5); solidos(h, L);
  // haces y humo
  const haces = [0, 1, 2, 3, 4, 5].map(i => pon(new THREE.ConeGeometry(.6, 4.4, 14, 1, true).translate(0, -2.2, 0), aditivo({ color: '#bcd4ff', opacity: .06 }), -6 + i * 2.4, 3.6, i % 2 ? -2.8 : -.6));
  const suave = mancha(), humo = Array.from({ length: [4, 8, 11][calidad] ?? 8 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: suave, color: i % 3 ? '#7c90bc' : '#a0accc', transparent: true, opacity: .07, depthWrite: false })); m.scale.set(4 + r() * 3, 1.8 + r() * 1.4, 1); m.position.set(-7 + r() * 14, 2.4 + r() * 1.1, -5.5 + r() * 7); h.s.add(m); return m; });
  const luces = [0, 1, 2].map(i => { const l = new THREE.PointLight(['#7fa8ff', '#dfe8ff', '#ff3050'][i], 14, 13); h.s.add(l); return l; });
  h.s.add(new THREE.HemisphereLight('#8e9ccc', '#2a1c26', 1.75));
  const gente = bailarines(r, [13, 24, 34][calidad] ?? 24, -6.8, 6.8, -4.4, 5.4, Math.PI);
  gente.push({ x: 0, z: -6.6, y: .5, h: 0, look: 1968, fase: 0, baila: true }, { x: -9.45, z: 2.2, h: Math.PI / 2, look: r() * 9999 | 0 }, { x: 9.45, z: 3.6, h: -Math.PI / 2, look: r() * 9999 | 0 });
  const c = new THREE.Color(); let ultimo = -1;
  return {
    ...h, clave: 'disco:La Cage', nombre: 'La Cage', estilo: 3, entrada: { x: 0, z: 5.3, h: Math.PI }, gente, altos: [],
    muros: [[-2.1, -7.5, 2.1, -5.4], [-10, .8, -8.3, 5.2], [8.3, .8, 10, 5.2]], pista: [-7, -4.6, 7, 5.6],
    sitios: [{ id: 'salir', n: 'Salir', x: 0, z: 6.9, r: 1.2 }, { id: 'barra', n: 'Barra', x: -7.8, z: 3.0, r: 1.6 }, { id: 'barra', n: 'Barra', x: 7.8, z: 3.0, r: 1.6 }, { id: 'dj', n: 'DJ', x: 0, z: -4.8, r: 1.0 }],
    anima(dt, t, golpe) {
      const b = Math.floor(golpe), p = Math.exp(-(golpe % 1) * 4);
      if (b !== ultimo) { ultimo = b; const m = (b >> 4) % 3; for (let i = 0; i < F.length; i++) { const on = m === 0 ? (i + b) % 3 === 0 : m === 1 ? (i % 8) === b % 8 : Math.random() < .35; lentes.setColorAt(i, c.set(on ? '#eaf2ff' : '#1c2436')); } lentes.instanceColor.needsUpdate = true; }
      haces.forEach((m, i) => { m.rotation.set(Math.sin(t * .8 + i * 1.3) * .6, 0, Math.cos(t * .6 + i * 2.1) * .5); m.material.opacity = .015 + .075 * p * ((b + i) % 2 ? 1 : .35); });
      humo.forEach((m, i) => { m.position.x += Math.sin(t * .13 + i) * dt * .3; m.material.opacity = .045 + .035 * Math.sin(t * .4 + i * 1.7); });
      luces.forEach((l, i) => { const a = t * (.5 + i * .2) + i * 2.1; l.position.set(Math.sin(a) * 6, 3.3, Math.cos(a * 1.3) * 4 - .5); l.intensity = 8 + 18 * p; });
      tubo.color.setScalar(b % 4 === 0 ? .4 + .6 * p : .35);
    },
  };
}
