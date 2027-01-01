// Modelos propios de vehiculos, personas y vegetacion
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { photo } from './tex.js';
import { cortezaPlatano } from './ejes.js';
import { part } from './models.js';
const _c = new THREE.Color();
const merge = l => { const g = mergeGeometries(l); g.computeBoundingSphere(); return g; };
const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cyl = (a, b, h, s = 10) => new THREE.CylinderGeometry(a, b, h, s);
const Sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);


// ------------------------------------------------------------------ personas
// ------------------------------------------------------------------ vegetacion con hojas recortadas
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function leafTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  if (kind === 'frond') {
    g.strokeStyle = '#8a8f3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 128); g.lineTo(250, 128); g.stroke();
    for (let x = 8; x < 244; x += 7) for (const s of [-1, 1]) {
      const l = 112 * Math.sin(Math.PI * (x + 30) / 300) * (.8 + rnd() * .2);
      g.strokeStyle = `hsl(${74 + rnd() * 20},${28 + rnd() * 16}%,${24 + rnd() * 18}%)`; g.lineWidth = 5.5 - x / 90;
      g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 22, 128 + s * l * .65, x + 46, 128 + s * l); g.stroke();
    }
  } else {
    const needle = kind === 'pine';
    for (let i = 0; i < (needle ? 900 : 330); i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 114, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      const li = 18 + rnd() * 24 + (128 - y) * .06;
      if (needle) { g.strokeStyle = `hsl(${100 + rnd() * 25},${32 + rnd() * 18}%,${li - 3}%)`; g.lineWidth = 2; g.beginPath(); const b = rnd() * 6.283; g.moveTo(x, y); g.lineTo(x + Math.cos(b) * 15, y + Math.sin(b) * 15); g.stroke(); }
      else { g.fillStyle = `hsl(${78 + rnd() * 35},${40 + rnd() * 25}%,${li}%)`; g.beginPath(); g.ellipse(x, y, 11 + rnd() * 5, 5 + rnd() * 3, rnd() * 3.14, 0, 7); g.fill(); }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// ramillete de hojas dibujado una a una: tallos, hojas con nervio y las de atras en sombra (asi la copa tiene fondo)
function ramo(tipo) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.lineCap = 'round';
  const punto = () => { const a = rnd() * 6.283, r = Math.pow(rnd(), .6) * S * .43; return [S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r]; };
  for (let i = 0; i < 26; i++) { const [x, y] = punto(); g.strokeStyle = `hsl(${28 + rnd() * 14},${25 + rnd() * 15}%,${18 + rnd() * 12}%)`; g.lineWidth = 2 + rnd() * 4; g.beginPath(); g.moveTo(S / 2, S / 2); g.quadraticCurveTo((x + S / 2) / 2 + (rnd() - .5) * 90, (y + S / 2) / 2 + (rnd() - .5) * 90, x, y); g.stroke(); }
  if (tipo === 'pino') { // penachos de agujas
    for (let k = 0; k < 520; k++) { const [x, y] = punto(), fondo = k / 520, base = rnd() * 6.283; for (let i = 0; i < 16; i++) { const a = base + (rnd() - .5) * 2.2, l = 11 + rnd() * 14, ox = (rnd() - .5) * 9, oy = (rnd() - .5) * 9; g.strokeStyle = `hsl(${84 + rnd() * 24},${24 + rnd() * 16}%,${13 + fondo * 16 + rnd() * 8}%)`; g.lineWidth = 1.8 + rnd(); g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
  } else {
    const olivo = tipo === 'olivo', n = olivo ? 900 : 620;
    for (let i = 0; i < n; i++) {
      const [x, y] = punto(), fondo = i / n, L = olivo ? 15 + rnd() * 9 : 16 + rnd() * 13, A = L * (olivo ? .2 : .46), a = rnd() * 6.283, tono = olivo ? 78 + rnd() * 18 : 82 + rnd() * 30, sat = olivo ? 12 + rnd() * 10 : 30 + rnd() * 20, luz = 13 + fondo * 22 + rnd() * 10 + (S / 2 - y) * .018;
      g.save(); g.translate(x, y); g.rotate(a);
      const gr = g.createLinearGradient(-L, -A, L, A); gr.addColorStop(0, `hsl(${tono},${sat}%,${luz - 5}%)`); gr.addColorStop(1, `hsl(${tono - 8},${sat}%,${luz + 8}%)`); g.fillStyle = gr;
      g.beginPath(); g.moveTo(-L, 0); g.bezierCurveTo(-L * .45, -A * 1.45, L * .45, -A * 1.1, L, 0); g.bezierCurveTo(L * .45, A * 1.1, -L * .45, A * 1.45, -L, 0); g.fill();
      g.strokeStyle = `hsla(${tono - 14},${sat}%,${luz + 17}%,.75)`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * .8, 0); g.stroke(); g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function card(w, h, x, y, z, rx, ry, rz, center, tint) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), col = new Float32Array(p.count * 3);
  _c.set(tint);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(center).normalize(); n.setXYZ(i, v.x * .7, Math.abs(v.y) * .5 + .6, v.z * .7); col.set([_c.r, _c.g, _c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
// hojas de verdad: cada una es una lamina doblada por el nervio (dos triangulos); las del pino, agujas sueltas
const HOJAS3D = { //        tono, saturacion, luz, largo, ancho, cuantas por ramillete
  leaf: [.255, .42, .27, .30, .18, 24], deep: [.275, .40, .19, .29, .18, 24], plat: [.225, .50, .34, .33, .24, 20],
  magn: [.30, .36, .17, .34, .20, 18], olive: [.21, .14, .40, .21, .08, 34], pine: [.28, .32, .17, .40, .065, 44],
};
function ramillete(tipo, size, cx, cy, cz, centro, sombra) {
  const [h, s_, l, L, A, n] = HOJAS3D[tipo], agujas = tipo === 'pine', pos = [], nor = [], col = [], v = new THREE.Vector3(), d = new THREE.Vector3(), lado = new THREE.Vector3(), alto = new THREE.Vector3(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const R = size * .52;
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283, u = rnd() * 2 - 1, r = R * Math.cbrt(.15 + .85 * rnd()), q = Math.sqrt(1 - u * u);
    v.set(cx + Math.cos(a) * q * r, cy + u * r * .75, cz + Math.sin(a) * q * r);
    // la hoja sale hacia fuera y cae un poco
    d.set(Math.cos(a) * q + (rnd() - .5), u * .6 + (rnd() - .62) * .9, Math.sin(a) * q + (rnd() - .5)).normalize();
    lado.crossVectors(d, UP).normalize(); if (lado.lengthSq() < .1) lado.set(1, 0, 0); lado.applyAxisAngle(d, (rnd() - .5) * 1.4); alto.crossVectors(lado, d).normalize();
    const lg = L * (.75 + rnd() * .5), an = A * (.75 + rnd() * .5);
    c.setHSL(h + (rnd() - .5) * .035, s_ * (.85 + rnd() * .3), l * (.78 + rnd() * .44), THREE.SRGBColorSpace).multiply(sombra);
    N.copy(v).sub(centro).normalize(); N.y = Math.abs(N.y) * .5 + .6; N.addScaledVector(alto, .35).normalize();
    const P = (t, w, z, claro) => { pos.push(v.x + d.x * lg * t + lado.x * w + alto.x * z, v.y + d.y * lg * t + lado.y * w + alto.y * z, v.z + d.z * lg * t + lado.z * w + alto.z * z); nor.push(N.x, N.y, N.z); col.push(c.r * claro, c.g * claro, c.b * claro); };
    if (agujas) { P(0, -an / 2, 0, .8); P(0, an / 2, 0, .8); P(1, 0, 0, 1.35); continue; }
    P(0, 0, 0, .75); P(.45, -an / 2, an * .22, 1); P(1, 0, 0, 1.25);
    P(0, 0, 0, .75); P(1, 0, 0, 1.25); P(.45, an / 2, an * .22, .9);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function canopy(cx, cy, cz, rx, ry, n, size, tipo) {
  const l = [], C = new THREE.Vector3(cx, cy, cz), tono = new THREE.Color();
  // la copa son varias masas de hojas, no una bola: cada lamina tira hacia una de ellas
  const masas = [...Array(n > 18 ? 7 : 1)].map((_, k) => { const a = k * 2.39996, u = k ? 1 - k / 6 * 1.5 : .9; return [Math.cos(a) * Math.sqrt(1 - u * u) * rx * .6, u * ry * .6, Math.sin(a) * Math.sqrt(1 - u * u) * rx * .6]; });
  if (n > 18) { n = Math.round(n * 2.2); size *= .68; } // mas laminas y mas pequenas: copa tupida de cerca
  for (let i = 0; i < n; i++) {
    const m = n * .45 | 0, fib = i < m; // casi la mitad cubre la copa por igual y el resto la deshace
    const a = fib ? i * 2.39996 : rnd() * 6.283, u = fib ? 1 - (i + .5) / m * 1.7 : rnd() * 2 - 1, r = fib ? .74 + rnd() * .14 : Math.cbrt(rnd());
    let px = Math.cos(a) * Math.sqrt(1 - u * u) * rx * r, py = u * ry * r, pz = Math.sin(a) * Math.sqrt(1 - u * u) * rx * r;
    if (masas.length > 1) { const q = masas[i % masas.length]; px = px * .62 + q[0] * .72; py = py * .62 + q[1] * .72; pz = pz * .62 + q[2] * .72; }
    // sombra propia: oscuro por abajo y por dentro, claro arriba y por fuera
    const alto = Math.max(0, Math.min(1, py / ry * .5 + .5)), fuera = Math.min(1, Math.hypot(px / rx, py / ry, pz / rx));
    tono.set(['#ffffff', '#e6f2d6', '#cfe0ba'][i % 3]).multiplyScalar(n > 10 ? (.42 + .58 * alto) * (.66 + .4 * fuera) : .9);
    if (tipo) { l.push(ramillete(tipo, size * 1.08, cx + px, cy + py, cz + pz, C, new THREE.Color().setScalar((.55 + .45 * alto) * (.72 + .33 * fuera)))); continue; }
    l.push(card(size * (.82 + rnd() * .36), size * (.82 + rnd() * .36), cx + px, cy + py, cz + pz, (rnd() - .5) * 2.4, rnd() * 3.14, (rnd() - .5) * 1.6, C, tono.clone()));
  }
  return l;
}
// tronco y ramas: [x0,y0,z0, x1,y1,z1, r0, r1], corteza fotografica
function limbs(l) {
  return merge(l.map(([ax, ay, az, bx, by, bz, r0, r1]) => {
    const d = new THREE.Vector3(bx - ax, by - ay, bz - az), h = d.length(), g = new THREE.CylinderGeometry(r1, r0, h, 9, 3, true), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const k = 1 + .13 * Math.sin(p.getY(i) * 3.1 + Math.atan2(p.getZ(i), p.getX(i)) * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); u.setXY(i, u.getX(i) * 1.5, u.getY(i) * h * .8); }
    g.computeVertexNormals(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
    const q = g.attributes.position, e = new Float32Array(q.count * 3), A = new THREE.Vector3(ax, ay, az), P = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { P.fromBufferAttribute(q, i).sub(A); const t = P.dot(d); e.set([ax + d.x * t, ay + d.y * t, az + d.z * t], i * 3); } g.setAttribute('eje', new THREE.BufferAttribute(e, 3)); return g;
  }));
}
export function vegetation() {
  // las hojas no se oscurecen por la cara de atras; los troncos no engordan tanto como la copa
  const leaf = (map, canto = true) => { const m = new THREE.MeshLambertMaterial({ map, alphaTest: .3, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true }); m.onBeforeCompile = s => {
    // las hojas se mecen con el viento, mas cuanto mas arriba
    s.uniforms.uViento = CLIMA.uViento; s.uniforms.uRel = CLIMA.uRel;
    s.vertexShader = 'uniform vec3 uViento; uniform float uRel;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float fase=0.;
        #ifdef USE_INSTANCING
          fase=instanceMatrix[3].x*.37+instanceMatrix[3].z*.23;
        #endif
        float a=uViento.x*uViento.x*.16*smoothstep(.6,5.,position.y)+uViento.x*.02;
        transformed.xz+=uViento.yz*a*(sin(uRel*1.6+fase)+.5)+vec2(sin(uRel*5.3+position.y*4.+position.x*3.),cos(uRel*4.7+position.z*4.))*uViento.x*.035;
      }`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); if (canto) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n if(abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)))<0.3) discard;'); }; return m; };
  const corteza = (n, map) => { const m = new THREE.MeshLambertMaterial({ map: map || photo(n), color: n === 'pbark' ? 0xd8d2cc : 0xe9e4dc }); m.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 eje;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      transformed=mix(eje,transformed,pow(length(instanceMatrix[0].xyz),-.6)*.66);
    #endif`); s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.36,.52,.12))),diffuseColor.rgb,'+(map?'.9)*vec3(.98,.97,.92);':'.38)*vec3(1.9,1.8,1.66);')); }; if (map) m.customProgramCacheKey = () => 'platan'; return m; };
  const HOJA = ramo('hoja'), AGUJA = ramo('pino'), OLIVA = ramo('olivo');
  const mats = { leaf: leaf(HOJA), pine: leaf(AGUJA), tbark: corteza('tbark'), pbark: corteza('pbark'), frond: leaf(leafTex('frond'), false), bark: new THREE.MeshLambertMaterial({ map: photo('bark') }) };
  // palmeras: datilera del paseo, washingtonia alta y canaria gruesa
  const palmera = ({ h, r, lean, n, len, wd, lifts, flare = .5, skirt = 0, hi = true }) => {
    const path = new THREE.CatmullRomCurve3([...Array(9)].map((_, i) => new THREE.Vector3((i / 8) ** 2 * lean, i / 8 * h - .1, 0))), sg = hi ? Math.round(h * 2.6) : 3, tube = new THREE.TubeGeometry(path, sg, r, hi ? 11 : 5), x = lean;
    { const u = tube.attributes.uv, p = tube.attributes.position; for (let i = 0; i < u.count; i++) { const t = u.getX(i), v = u.getY(i), c = path.getPointAt(Math.min(1, t)), k = 1 + flare * Math.max(0, 1 - t * 7) ** 2 - t * .12 + (hi ? .045 * Math.sin(t * h * 20) : 0); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, p.getY(i), p.getZ(i) * k); u.setXY(i, v, t * h * .71); } tube.computeVertexNormals(); }
    const trunk = [part(Sph(r * 2, 9, 7), '#7a6a2c', x, h - .05, 0, 0, 0, 0, 1, 1.3, 1)]; if (hi && !skirt) trunk.push(part(Sph(.13, 8, 6), '#c98a1e', x + .25, h - .35, .12), part(Sph(.12, 8, 6), '#b9781a', x - .2, h - .32, -.16)); if (skirt) trunk.push(part(new THREE.CylinderGeometry(r * 1.4, r * 2.7, skirt, 9, 1, true), '#6d6142', x, h - skirt * .55, 0));
    const fr = [], sx = hi ? 9 : 2, sy = hi ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const g = new THREE.PlaneGeometry(len, wd, sx, sy).toNonIndexed(), p = g.attributes.position, q = i / n, lift = lifts[Math.min(lifts.length - 1, q * lifts.length | 0)];
      for (let k = 0; k < p.count; k++) { const u = (p.getX(k) + len / 2) / len, v = p.getY(k); p.setXYZ(k, u * len * Math.cos(lift * .5), u * len * Math.sin(lift * .7) - u * u * len * .52 - Math.abs(v) * .35, v); }
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(i * 2.399)); g.applyMatrix4(new THREE.Matrix4().makeTranslation(x, h + .05, 0));
      g.computeVertexNormals(); const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, nn.getX(k) * .35, Math.abs(nn.getY(k)) * .5 + .5, nn.getZ(k) * .35);
      _c.set(q < .72 ? '#ffffff' : '#d8d3a0'); const col = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) col.set([_c.r, _c.g, _c.b], k * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); fr.push(g);
    }
    return [[tube, 'bark'], [merge(trunk), null], [merge(fr), 'frond']];
  };
  const dual = (o, k) => ({ hi: palmera(o), lo: palmera({ ...o, n: k, wd: o.wd * 1.8, hi: false }) });
  // copa lejana: laminas cruzadas del tamano de la copa
const copa = (cy, rx, ry, m) => [merge(canopy(0, cy, 0, rx * .6, ry * .55, 8, rx * 1.35)), m];
  const tronco = (h, r) => { const g = new THREE.CylinderGeometry(r * .7, r, h, 5, 1, true); g.translate(0, h / 2, 0); const q = g.attributes.position, e = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) e[i * 3 + 1] = q.getY(i); g.setAttribute('eje', new THREE.BufferAttribute(e, 3)); return g; };
  mats.olive = leaf(OLIVA); mats.olive.color.set('#d6dcc4'); mats.deep = leaf(HOJA); mats.deep.color.set('#8fae7c'); mats.plat = leaf(HOJA); mats.plat.color.setRGB(1.42, 1.5, .95); mats.magn = leaf(HOJA); mats.magn.color.set('#7d9a72'); mats.plbark = corteza('plat', cortezaPlatano());
  // seto recortado: caras de hoja tupida y brotes sueltos en el canto
  // material de las hojas 3D: sin textura ni recortes, el color va en los vertices
  for (const k in HOJAS3D) mats[k + '3'] = leaf(null, false);
  // copa de cerca con hojas 3D; "medio" es la misma copa en laminas, mucho mas barata, para media distancia
  const copa3d = (tipo, ...a) => { const e = [merge(canopy(...a, tipo)), tipo + '3']; e.medio = [merge(canopy(...a)), tipo]; return e; };
  const cara = (w, h, x, y, z, rx, ry, n, t) => { const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .24 + u.getX(i) * .5, .26 + u.getY(i) * .44); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); const N = g.attributes.normal; _c.set(t); const col = new Float32Array(N.count * 3); for (let i = 0; i < N.count; i++) { N.setXYZ(i, ...n); col.set([_c.r, _c.g, _c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
  const setoG = () => { const l = [cara(1.05, .97, 0, .49, .41, 0, 0, [0, .5, .87], '#e4eed6'), cara(1.05, .97, 0, .49, -.41, 0, Math.PI, [0, .5, -.87], '#dbe7cb'), cara(1.05, .86, 0, .96, 0, -Math.PI / 2, 0, [0, 1, 0], '#f4faea'), cara(.84, .97, .52, .49, 0, 0, Math.PI / 2, [.87, .5, 0], '#dfe9d0'), cara(.84, .97, -.52, .49, 0, 0, -Math.PI / 2, [-.87, .5, 0], '#dfe9d0')], C = new THREE.Vector3(0, .2, 0); for (let i = 0; i < 7; i++) l.push(card(.5, .42, (rnd() - .5) * .95, .9 + rnd() * .1, (rnd() - .5) * .8, (rnd() - .5), rnd() * 3, 0, C, i % 2 ? '#f0f7e4' : '#d5e2c4')); return merge(l); };
  const cajaS = part(Box(1.02, .9, .72), '#2c3a1f', 0, .46, 0);
  const V = {
    mats,
    palm: dual({ h: 7.6, r: .17, lean: .5, n: 22, len: 3.3, wd: 1.35, lifts: [1.2, .8, .35, -.2, -.7] }, 9),
    washi: dual({ h: 11, r: .16, lean: .5, n: 18, len: 1.9, wd: 1.5, lifts: [1.5, .9, .3, -.4], flare: .9, skirt: .85 }, 8),
    canaria: dual({ h: 5.2, r: .34, lean: .1, n: 30, len: 4, wd: 1.5, lifts: [1.4, 1, .6, .2, -.3], flare: .25 }, 10),
    tree: { hi: [[limbs([[0, 0, 0, 0, 2.5, 0, .19, .13], [0, 2.4, 0, .75, 3.9, .15, .1, .04], [0, 2.4, 0, -.65, 3.8, -.4, .1, .04], [0, 2.4, 0, .1, 4.1, .6, .09, .03]]), 'tbark'], copa3d('leaf', 0, 3.9, 0, 1.75, 1.35, 38, 1.85)], lo: [[tronco(3, .19), 'tbark'], copa(3.9, 2.2, 1.7, 'leaf')] },
    arbolon: { hi: [[limbs([[0, 0, 0, .05, 3.4, 0, .3, .21], [.05, 3.2, 0, 1.7, 5.9, .4, .17, .06], [.05, 3.2, 0, -1.6, 5.8, -.8, .17, .06], [.05, 3.3, 0, .1, 6.4, 1.5, .15, .05], [.05, 3.3, 0, .3, 6.7, -1.5, .14, .05]]), 'tbark'], copa3d('leaf', 0, 6.3, 0, 3.6, 2.3, 96, 2.3)], lo: [[tronco(4.6, .3), 'tbark'], copa(6.3, 4.4, 2.9, 'leaf')] },
    pinon: { hi: [[limbs([[0, 0, 0, .25, 4, .1, .36, .27], [.25, 3.9, .1, 0, 6.8, 0, .27, .19], [0, 6.6, 0, 2.6, 8.4, .5, .15, .05], [0, 6.6, 0, -2.4, 8.5, -.6, .15, .05], [0, 6.6, 0, .3, 8.6, -2.3, .14, .05], [0, 6.7, 0, -.4, 8.6, 2.5, .14, .05]]), 'pbark'], copa3d('pine', 0, 8.7, 0, 4.7, 1.05, 120, 2.35)], lo: [[tronco(8, .36), 'pbark'], copa(8.7, 5.5, 1.7, 'pine')] },
    // platano de sombra de calle: tronco alto y moteado, ramas podadas hacia arriba y copa clara
    platan: { hi: [[limbs([[0, 0, 0, .04, 3.3, .02, .2, .15], [.04, 3.1, .02, .85, 5.1, .2, .11, .05], [.04, 3.1, .02, -.75, 5.2, -.4, .11, .05], [.04, 3.2, .02, .1, 5.6, .8, .1, .04], [.04, 3.2, .02, -.1, 6.3, -.5, .1, .035], [.85, 5, .2, 1.2, 6.6, .3, .05, .02], [-.75, 5.1, -.4, -1.1, 6.7, -.6, .05, .02]]), 'plbark'], copa3d('plat', 0, 5.9, 0, 1.75, 1.75, 62, 1.7)], lo: [[tronco(4.4, .2), 'plbark'], copa(5.9, 2.3, 2.1, 'plat')] },
    magnolia: { hi: [[limbs([[0, 0, 0, .06, 2.2, 0, .14, .1], [.06, 2.1, 0, .45, 3.6, .2, .07, .03], [.06, 2.1, 0, -.4, 3.7, -.2, .07, .03], [.06, 2.2, 0, .05, 4.4, -.1, .07, .02]]), 'tbark'], copa3d('magn', 0, 3.7, 0, 1.35, 1.35, 48, 1.3)], lo: [[tronco(3, .13), 'tbark'], copa(3.7, 1.8, 1.7, 'magn')] },
    ficus: { hi: [[limbs([[0, 0, 0, 0, 2.3, 0, .13, .1], [0, 2.2, 0, .3, 3.1, .1, .07, .03], [0, 2.2, 0, -.3, 3.1, -.2, .07, .03]]), 'tbark'], copa3d('deep', 0, 3.2, 0, 1.05, 1.0, 26, 1.35)], lo: [[tronco(2.6, .13), 'tbark'], copa(3.2, 1.45, 1.35, 'deep')] },
    olivo: { hi: [[limbs([[0, 0, 0, .1, 1.1, 0, .26, .17], [.1, 1, 0, .6, 2.2, .1, .12, .04], [.1, 1, 0, -.5, 2.1, -.2, .12, .04]]), 'pbark'], copa3d('olive', 0, 2.6, 0, 1.5, 1, 26, 1.6)], lo: [[tronco(1.8, .24), 'pbark'], copa(2.6, 1.9, 1.3, 'olive')] },
    pine: { hi: [[limbs([[0, 0, 0, .15, 2.6, 0, .27, .2], [.15, 2.5, 0, 0, 4.7, .1, .2, .14], [0, 4.5, .1, 1.5, 5.8, .3, .11, .04], [0, 4.5, .1, -1.4, 5.9, -.3, .11, .04], [0, 4.5, .1, .1, 6, -1.2, .1, .04], [0, 4.6, .1, -.2, 6, 1.4, .1, .04]]), 'pbark'], copa3d('pine', 0, 6.1, 0, 2.7, .75, 46, 1.95)], lo: [[tronco(5.6, .27), 'pbark'], copa(6.1, 3.2, 1.25, 'pine')] },
    bush: { hi: [copa3d('leaf', 0, .55, 0, .75, .4, 11, .95)], lo: [copa(.55, .85, .55, 'leaf')] },
    adelfa: { hi: [copa3d('deep', 0, .9, 0, .8, .75, 14, 1.05), [merge([...Array(34)].map((_, i) => part(new THREE.IcosahedronGeometry(.032, 0), i % 3 ? '#e58fb0' : '#f3dfe6', Math.cos(i * 2.4) * (.5 + .4 * rnd()), .9 + rnd() * .75, Math.sin(i * 2.4) * (.5 + .4 * rnd())))), null]], lo: [copa(.9, 1, .9, 'deep')] },
    seto: { hi: [[setoG(), 'deep'], [cajaS, null]], lo: [[cajaS, null]] },
  };
  for (const k in V) if (V[k].hi?.some(e => e.medio)) V[k].medio = V[k].hi.map(e => e.medio || e);
  return V;
}
