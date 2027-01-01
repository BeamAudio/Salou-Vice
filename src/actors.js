// Modelos propios de vehiculos, personas y vegetacion
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { photo, photoNormal } from './tex.js';
import { part } from './models.js';
const _c = new THREE.Color();
const merge = l => { const g = mergeGeometries(l); g.computeBoundingSphere(); return g; };
const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

const Sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);

// ------------------------------------------------------------------ vegetacion con hojas recortadas
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function leafTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  if (kind === 'frond') {
    g.strokeStyle = '#7f8932'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 128); g.lineTo(250, 128); g.stroke();
    for (let x = 8; x < 244; x += 6) for (const s of [-1, 1]) {
      const l = 112 * Math.sin(Math.PI * (x + 30) / 300) * (.8 + rnd() * .2);
      const li = 26 + rnd() * 20 + (x / 256) * 8;
      g.strokeStyle = `hsl(${78 + rnd() * 22},${36 + rnd() * 18}%,${li}%)`; g.lineWidth = 5.2 - x / 95;
      g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 22, 128 + s * l * .65, x + 46, 128 + s * l); g.stroke();
    }
  } else {
    const needle = kind === 'pine';
    for (let i = 0; i < (needle ? 900 : 340); i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 114, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      const li = 22 + rnd() * 24 + (128 - y) * .06;
      if (needle) { g.strokeStyle = `hsl(${100 + rnd() * 25},${34 + rnd() * 18}%,${li - 2}%)`; g.lineWidth = 2; g.beginPath(); const b = rnd() * 6.283; g.moveTo(x, y); g.lineTo(x + Math.cos(b) * 15, y + Math.sin(b) * 15); g.stroke(); }
      else { g.fillStyle = `hsl(${80 + rnd() * 34},${42 + rnd() * 24}%,${li}%)`; g.beginPath(); g.ellipse(x, y, 11 + rnd() * 5, 5 + rnd() * 3, rnd() * 3.14, 0, 7); g.fill(); }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = (typeof window !== 'undefined' && window.SV_Q === 0) ? (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 2 : 4) : 4; return t;
}
// ramillete de hojas dibujado una a una: tallos, hojas con nervio y las de atras en sombra (asi la copa tiene fondo y volumen)
function ramo(tipo) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.lineCap = 'round';
  const punto = () => { const a = rnd() * 6.283, r = Math.pow(rnd(), .58) * S * .42; return [S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r]; };
  // ramitas interiores suaves
  for (let i = 0; i < 24; i++) {
    const [x, y] = punto();
    g.strokeStyle = `hsl(${28 + rnd() * 14},${26 + rnd() * 14}%,${18 + rnd() * 12}%)`; g.lineWidth = 2 + rnd() * 4;
    g.beginPath(); g.moveTo(S / 2, S / 2); g.quadraticCurveTo((x + S / 2) / 2 + (rnd() - .5) * 80, (y + S / 2) / 2 + (rnd() - .5) * 80, x, y); g.stroke();
  }
  if (tipo === 'pino') {
    for (let k = 0; k < 560; k++) {
      const [x, y] = punto(), fondo = k / 560, base = rnd() * 6.283;
      const distC = Math.hypot(x - S / 2, y - S / 2) / (S * .45);
      for (let i = 0; i < 16; i++) {
        const a = base + (rnd() - .5) * 2.2, l = 12 + rnd() * 15, ox = (rnd() - .5) * 9, oy = (rnd() - .5) * 9;
        const lit = 18 + fondo * 20 + distC * 5 + rnd() * 8;
        g.strokeStyle = `hsl(${88 + rnd() * 24},${30 + rnd() * 18}%,${lit}%)`; g.lineWidth = 2.0 + rnd() * .9;
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
      }
    }
  } else {
    const olivo = tipo === 'olivo', n = olivo ? 940 : 680;
    for (let i = 0; i < n; i++) {
      const [x, y] = punto(), fondo = i / n, L = olivo ? 16 + rnd() * 9 : 17 + rnd() * 14, A = L * (olivo ? .22 : .48), a = rnd() * 6.283;
      const tono = olivo ? 78 + rnd() * 18 : 82 + rnd() * 28, sat = olivo ? 18 + rnd() * 12 : 36 + rnd() * 20;
      const luz = 18 + fondo * 26 + rnd() * 11 + (S / 2 - y) * .022;
      g.save(); g.translate(x, y); g.rotate(a);
      const gr = g.createLinearGradient(-L, -A, L, A);
      gr.addColorStop(0, `hsl(${tono},${sat}%,${luz - 4}%)`);
      gr.addColorStop(1, `hsl(${tono - 8},${sat + 4}%,${luz + 9}%)`);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-L, 0); g.bezierCurveTo(-L * .45, -A * 1.45, L * .45, -A * 1.1, L, 0); g.bezierCurveTo(L * .45, A * 1.1, -L * .45, A * 1.45, -L, 0); g.fill();
      g.strokeStyle = `hsla(${tono - 14},${sat}%,${luz + 19}%,.65)`; g.lineWidth = 1.25; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * .8, 0); g.stroke(); g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = (typeof window !== 'undefined' && window.SV_Q === 0) ? (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 2 : 4) : 4; return t;
}
// lamina curva con textura de hojas
function card(w, h, x, y, z, rx, ry, rz, center, tint, bend = .22) {
  const g = new THREE.PlaneGeometry(w, h, 2, 2).toNonIndexed();
  const p0 = g.attributes.position;
  for (let i = 0; i < p0.count; i++) {
    const u = p0.getX(i) / (w * .5), v = p0.getY(i) / (h * .5);
    p0.setZ(i, -(u * u + v * v) * Math.max(w, h) * bend * .36);
  }
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), col = new Float32Array(p.count * 3);
  _c.set(tint);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(center);
    const l = v.length() || 1; v.divideScalar(l);
    // normales suaves hemisfericas (copa mullida iluminada por arriba y los lados)
    const ny = Math.max(.22, v.y * .68 + .42);
    const nl = Math.hypot(v.x * .82, ny, v.z * .82) || 1;
    n.setXYZ(i, v.x * .82 / nl, ny / nl, v.z * .82 / nl);
    col.set([_c.r, _c.g, _c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// tronco y ramas: [x0,y0,z0, x1,y1,z1, r0, r1], corteza fotografica
function limbs(l) {
  return merge(l.map(([ax, ay, az, bx, by, bz, r0, r1]) => {
    const fina = r0 < .075, d = new THREE.Vector3(bx - ax, by - ay, bz - az), h = d.length(), g = new THREE.CylinderGeometry(r1, r0, h, fina ? 4 : r0 < .14 ? 5 : 6, 1, true), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const k = 1 + .11 * Math.sin(p.getY(i) * 3.1 + Math.atan2(p.getZ(i), p.getX(i)) * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); u.setXY(i, u.getX(i) * 1.5, u.getY(i) * h * .8); }
    g.computeVertexNormals(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
    const q = g.attributes.position, e = new Float32Array(q.count * 3), A = new THREE.Vector3(ax, ay, az), P = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { P.fromBufferAttribute(q, i).sub(A); const t = P.dot(d); e.set([ax + d.x * t, ay + d.y * t, az + d.z * t], i * 3); } g.setAttribute('eje', new THREE.BufferAttribute(e, 3)); return g;
  }));
}
// copa de hoja fina: muchas tarjetas pequeñas de dos triangulos repartidas por masas [x, y, z, radio, alto]. La normal mira
// hacia fuera de la copa (la luz la redondea) y el color lleva la sombra de dentro y de abajo ya puesta
function fronda(masas, n, lado, dentro = .45) {
  const peso = masas.map(m => m[3] * m[3] * .7 + m[3] * m[4]), total = peso.reduce((a, b) => a + b, 0), L = [];
  let x0 = 1e9, x1 = -1e9; for (const m of masas) { x0 = Math.min(x0, m[1] - m[4]); x1 = Math.max(x1, m[1] + m[4]); }
  const cx = masas.reduce((t, m, k) => t + m[0] * peso[k], 0) / total, cz = masas.reduce((t, m, k) => t + m[2] * peso[k], 0) / total, R = Math.max(...masas.map(m => Math.hypot(m[0] - cx, m[2] - cz) + m[3]));
  masas.forEach((m, k) => { const q = Math.max(2, Math.round(n * peso[k] / total)); for (let i = 0; i < q; i++) { const u = 1 - (i + .5) / q * 1.75, a = i * 2.39996 + k, r = Math.sqrt(Math.max(0, 1 - u * u)), f = dentro + (1 - dentro) * Math.sqrt(rnd()); L.push([m[0] + Math.cos(a) * r * m[3] * f, m[1] + u * m[4] * f, m[2] + Math.sin(a) * r * m[3] * f, Math.cos(a) * r, u, Math.sin(a) * r]); } });
  // barajadas: cualquier tramo del principio es ya una copa entera pero rala (la sombra usa solo la mitad, ver world.js)
  for (let i = 0, n = L.length, k = Math.max(1, Math.round(n * .382)), M_ = L.slice(), u = new Set(); i < n; i++) { let j = i * k % n; while (u.has(j)) j = (j + 1) % n; u.add(j); L[i] = M_[j]; }
  const N = L.length * 6, P = new Float32Array(N * 3), G = new Float32Array(N * 3), T = new Float32Array(N * 2), C = new Float32Array(N * 3), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3();
  L.forEach(([x, y, z, dx, dy, dz], k) => {
    // la tarjeta da la cara hacia fuera, ladeada al azar
    D.set(dx + (rnd() - .5) * 1.5, dy * .7 + .25 + (rnd() - .5) * 1.1, dz + (rnd() - .5) * 1.5).normalize(); A.set(rnd() - .5, rnd() - .5, rnd() - .5).cross(D).normalize(); B.crossVectors(D, A);
    const w = lado * (.75 + rnd() * .5) / 2, alto = (y - x0) / Math.max(.1, x1 - x0), fuera = Math.min(1, Math.hypot(x - cx, z - cz) / R), luz = (.42 + .62 * alto) * (.66 + .36 * Math.max(fuera, alto)) * (.88 + rnd() * .24), calido = rnd() * .09;
    E.set(dx, dy + .45, dz).normalize();
    [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => {
      const q = (k * 6 + j) * 3; P[q] = x + (A.x * a + B.x * b) * w; P[q + 1] = y + (A.y * a + B.y * b) * w; P[q + 2] = z + (A.z * a + B.z * b) * w;
      G[q] = E.x; G[q + 1] = E.y; G[q + 2] = E.z; C[q] = luz * (1 + calido); C[q + 1] = luz; C[q + 2] = luz * (.92 - calido); T[(k * 6 + j) * 2] = a * .5 + .5; T[(k * 6 + j) * 2 + 1] = b * .5 + .5;
    });
  });
  const g = new THREE.BufferGeometry(); for (const [a, v, n] of [['position', P, 3], ['normal', G, 3], ['uv', T, 2], ['color', C, 3]]) g.setAttribute(a, new THREE.BufferAttribute(v, n)); g.computeBoundingSphere(); return g;
}
// arbol que crece: tronco algo torcido, ramas maestras que se abren y se dividen, y una masa de hoja al final de cada una
function crece({ h, r, tuerce = .2, ramas = 5, abre = 1.5, sube = 1.6, hijas = 2, masa = 1, chata = .75, centro = 1, cartas = 150, lado = .7, hoja, corteza }) {
  const M = [], L = [], mx = tuerce * .35, top = [tuerce, h, tuerce * .3];
  M.push([0, -.15, 0, mx, h * .5, 0, r * 1.18, r * .88], [mx, h * .48, 0, ...top, r * .88, r * .7]);
  for (let k = 0; k < ramas; k++) {
    const a = k * 6.283 / ramas + (rnd() - .5) * .7, l = abre * (.8 + rnd() * .4), y = h + sube * (.75 + rnd() * .45), c = Math.cos(a), s = Math.sin(a), m = [top[0] + c * l * .42, h + (y - h) * .62, top[2] + s * l * .42], f = [top[0] + c * l, y, top[2] + s * l];
    M.push([top[0], h - .12, top[2], ...m, r * .46, r * .3], [...m, ...f, r * .3, r * .12]); L.push([f[0], f[1], f[2], masa, masa * chata]);
    for (let j = 0; j < hijas; j++) { const b = a + (j % 2 ? -1 : 1) * (.55 + rnd() * .5), q = l * (.45 + rnd() * .3), g = [m[0] + Math.cos(b) * q, m[1] + (y - h) * (.25 + rnd() * .35), m[2] + Math.sin(b) * q]; M.push([...m, ...g, r * .18, r * .06]); L.push([g[0], g[1], g[2], masa * .8, masa * chata * .75]); }
  }
  if (centro) L.push([top[0], h + sube * 1.25, top[2], masa * 1.25 * centro, masa * chata * 1.15 * centro]);
  const R = Math.max(...L.map(q => Math.hypot(q[0], q[2]) + q[3]));
  return { hi: [[limbs(M), corteza], [fronda(L, cartas, lado), hoja]], lo: [[limbs([[0, 0, 0, ...top, r, r * .6]]), corteza], [fronda(L, 16, Math.max(1.25, R * .68), .6), hoja]] };
}
export function vegetation(uUltra = { value: .75 }) {
  // hojas con translucidez a contraluz, viento suave y sin cross(dFdx,dFdy) degenerados que metian NaN en HalfFloat
  const leaf = (map, keyName) => {
    const m = new THREE.MeshLambertMaterial({ map, alphaTest: .32, side: THREE.DoubleSide, vertexColors: true });
    m.onBeforeCompile = s => {
      s.uniforms.uViento = CLIMA.uViento; s.uniforms.uRel = CLIMA.uRel; s.uniforms.uUltra = uUltra;
      s.vertexShader = 'uniform vec3 uViento; uniform float uRel, uUltra;\nvarying vec3 vFWorld;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        if(uUltra>0.05){ float fase=0.;
          #ifdef USE_INSTANCING
            fase=instanceMatrix[3].x*.37+instanceMatrix[3].z*.23;
          #endif
          float a=uViento.x*uViento.x*.14*smoothstep(.5,5.,position.y)+uViento.x*.018;
          transformed.xz+=uViento.yz*a*(sin(uRel*1.5+fase)+.45)+vec2(sin(uRel*4.2+position.y*3.+position.x*2.),cos(uRel*3.8+position.z*3.))*uViento.x*.025;
        }
        #ifdef USE_INSTANCING
          vFWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
          vFWorld=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif`);
      s.fragmentShader = 'uniform float uUltra; varying vec3 vFWorld;\n' + s.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n float _nl=length(vNormal); normal=_nl>1e-4?vNormal/_nl:vec3(0.,1.,0.);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
          // translucidez suave cuando el sol ilumina por detras de la copa
          if(uUltra>0.05){
            vec3 _flV = normalize(cameraPosition - vFWorld);
            vec3 _flL = normalize((vec4(directionalLights[0].direction, 0.) * viewMatrix).xyz);
            float _sss = pow(max(dot(-_flV, _flL), 0.), 3.2) * 0.22;
            reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(1.06, 1.02, 0.72) * _sss;
          }
#endif
          // evita NaN/Inf en las copas para que HalfFloat/bloom nunca genere cuadros negros
          reflectedLight.directDiffuse = clamp(reflectedLight.directDiffuse, vec3(0.), vec3(10.));
          reflectedLight.indirectDiffuse = clamp(reflectedLight.indirectDiffuse, vec3(0.), vec3(6.));`);
    };
    m.customProgramCacheKey = () => 'foliage-v2-' + keyName;
    return m;
  };
  const corteza = (n, map) => {
    const nMap = map?.userData?.norm || photoNormal(n, 3.1, 4);
    const m = new THREE.MeshLambertMaterial({ map: map || photo(n), normalMap: nMap, normalScale: new THREE.Vector2(1.2, 1.2), color: n === 'pbark' ? 0xd8d2cc : 0xe9e4dc });
    m.userData.nm = nMap;
    m.onBeforeCompile = s => {
      s.vertexShader = 'attribute vec3 eje;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          transformed=mix(eje,transformed,clamp(pow(max(length(instanceMatrix[0].xyz),0.1),-.55)*.68,0.35,1.25));
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.36,.52,.12))),diffuseColor.rgb,' + (map ? '.92)*vec3(.98,.97,.92);' : '.42)*vec3(1.65,1.56,1.44);'));
    };
    m.customProgramCacheKey = () => map ? 'bark-plat-nm' : 'bark-std-nm';
    return m;
  };
  const HOJA = ramo('hoja');
  const barkN = photoNormal('bark', 3.0, 4);
  const mats = {
    leaf: leaf(HOJA, 'std'),
    tbark: corteza('tbark'),
    pbark: corteza('pbark'),
    frond: leaf(leafTex('frond'), 'std'),
    bark: new THREE.MeshLambertMaterial({ map: photo('bark'), normalMap: barkN, normalScale: new THREE.Vector2(1.2, 1.2) }),
  };
  mats.bark.userData.nm = barkN;
  // palmeras: datilera del paseo, washingtonia alta y canaria gruesa
  const palmera = ({ h, r, lean, n, len, wd, lifts, flare = .5, skirt = 0, hi = true }) => {
    const path = new THREE.CatmullRomCurve3([...Array(9)].map((_, i) => new THREE.Vector3((i / 8) ** 2 * lean, i / 8 * h - .1, 0))), sg = hi ? Math.round(h * 2.1) : 3, tube = new THREE.TubeGeometry(path, sg, r, hi ? 9 : 5), x = lean;
    { const u = tube.attributes.uv, p = tube.attributes.position; for (let i = 0; i < u.count; i++) { const t = u.getX(i), v = u.getY(i), c = path.getPointAt(Math.min(1, t)), k = 1 + flare * Math.max(0, 1 - t * 7) ** 2 - t * .12 + (hi ? .045 * Math.sin(t * h * 20) : 0); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, p.getY(i), p.getZ(i) * k); u.setXY(i, v, t * h * .71); } tube.computeVertexNormals(); }
    const trunk = [part(Sph(r * 2, 8, 6), '#7a6a2c', x, h - .05, 0, 0, 0, 0, 1, 1.3, 1)];
    if (hi && !skirt) trunk.push(part(Sph(.13, 7, 5), '#c98a1e', x + .25, h - .35, .12), part(Sph(.12, 7, 5), '#b9781a', x - .2, h - .32, -.16));
    if (skirt) trunk.push(part(new THREE.CylinderGeometry(r * 1.4, r * 2.7, skirt, 8, 1, true), '#6d6142', x, h - skirt * .55, 0));
    const fr = [], sx = hi ? 6 : 2, sy = hi ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const g = new THREE.PlaneGeometry(len, wd, sx, sy).toNonIndexed(), p = g.attributes.position, q = i / n, lift = lifts[Math.min(lifts.length - 1, q * lifts.length | 0)];
      for (let k = 0; k < p.count; k++) { const u = (p.getX(k) + len / 2) / len, v = p.getY(k); p.setXYZ(k, u * len * Math.cos(lift * .5), u * len * Math.sin(lift * .7) - u * u * len * .52 - Math.abs(v) * .35, v); }
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(i * 2.399)); g.applyMatrix4(new THREE.Matrix4().makeTranslation(x, h + .05, 0));
      g.computeVertexNormals(); const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, nn.getX(k) * .35, Math.abs(nn.getY(k)) * .5 + .5, nn.getZ(k) * .35);
      _c.set(q < .72 ? '#e4eed2' : '#c8c498'); const col = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) col.set([_c.r, _c.g, _c.b], k * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); fr.push(g);
    }
    return [[tube, 'bark'], [merge(trunk), null], [merge(fr), 'frond']];
  };
  const dual = (o, k) => ({ hi: palmera(o), lo: palmera({ ...o, n: k, wd: o.wd * 1.8, hi: false }) });

  mats.leaf.color.set('#b8c8a2');
  mats.frond.color.set('#bcc89c');
  mats.deep = leaf(HOJA, 'std'); mats.deep.color.set('#7fa070');
  mats.plbark = corteza('c_platano'); mats.pibark = corteza('c_pino'); mats.olbark = corteza('c_olivo');
  for (const [k, c] of [['platano', '#eef2e2'], ['pino', '#e6eede'], ['olivo', '#f2f4ec'], ['adelfa', '#f2f4ea'], ['ficus', '#e4ecda'], ['almez', '#eef4e0']]) { const m = mats['h_' + k] = leaf(photo('h_' + k, 4), 'std'); m.color.set(c); }

  const cara = (w, h, x, y, z, rx, ry, n, t) => { const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .24 + u.getX(i) * .5, .26 + u.getY(i) * .44); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); const N = g.attributes.normal; _c.set(t); const col = new Float32Array(N.count * 3); for (let i = 0; i < N.count; i++) { N.setXYZ(i, ...n); col.set([_c.r, _c.g, _c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
  const setoG = () => { const l = [cara(1.05, .97, 0, .49, .41, 0, 0, [0, .5, .87], '#e4eed6'), cara(1.05, .97, 0, .49, -.41, 0, Math.PI, [0, .5, -.87], '#dbe7cb'), cara(1.05, .86, 0, .96, 0, -Math.PI / 2, 0, [0, 1, 0], '#f4faea'), cara(.84, .97, .52, .49, 0, 0, Math.PI / 2, [.87, .5, 0], '#dfe9d0'), cara(.84, .97, -.52, .49, 0, 0, -Math.PI / 2, [-.87, .5, 0], '#dfe9d0')], C = new THREE.Vector3(0, .2, 0); for (let i = 0; i < 6; i++) l.push(card(.5, .42, (rnd() - .5) * .95, .9 + rnd() * .1, (rnd() - .5) * .8, (rnd() - .5), rnd() * 3, 0, C, i % 2 ? '#f0f7e4' : '#d5e2c4', .18)); return merge(l); };
  const cajaS = part(Box(1.02, .9, .72), '#2c3a1f', 0, .46, 0);

  const V = {
    mats,
    palm: dual({ h: 7.6, r: .17, lean: .5, n: 18, len: 3.3, wd: 1.4, lifts: [1.2, .8, .35, -.2, -.7] }, 8),
    washi: dual({ h: 11, r: .16, lean: .5, n: 16, len: 1.9, wd: 1.55, lifts: [1.5, .9, .3, -.4], flare: .9, skirt: .85 }, 7),
    canaria: dual({ h: 5.2, r: .34, lean: .1, n: 24, len: 4, wd: 1.55, lifts: [1.4, 1, .6, .2, -.3], flare: .25 }, 9),
    // porte y hoja de lo que de verdad crece aqui: platano de sombra, almez, pino piñonero y carrasco, olivo, ficus y adelfa
    tree: crece({ h: 2.5, r: .15, tuerce: .14, ramas: 5, abre: 1.15, sube: 1.15, hijas: 1, masa: .85, chata: .82, cartas: 92, lado: .77, hoja: 'h_almez', corteza: 'tbark' }),
    arbolon: crece({ h: 3.3, r: .27, tuerce: .25, ramas: 6, abre: 2.3, sube: 2.6, hijas: 2, masa: 1.4, chata: .85, cartas: 148, lado: 1.18, hoja: 'h_platano', corteza: 'plbark' }),
    pinon: crece({ h: 6.6, r: .32, tuerce: .7, ramas: 8, abre: 3.1, sube: 1.75, hijas: 2, masa: 1.45, chata: .42, centro: .9, cartas: 140, lado: 1.30, hoja: 'h_pino', corteza: 'pibark' }),
    platan: crece({ h: 3.1, r: .18, tuerce: .1, ramas: 5, abre: 1.25, sube: 2.3, hijas: 2, masa: 1, chata: 1, cartas: 120, lado: .92, hoja: 'h_platano', corteza: 'plbark' }),
    magnolia: crece({ h: 2, r: .12, tuerce: .06, ramas: 4, abre: .75, sube: 1.3, hijas: 1, masa: .75, chata: 1.15, cartas: 82, lado: .70, hoja: 'h_ficus', corteza: 'tbark' }),
    ficus: crece({ h: 2.2, r: .12, tuerce: .05, ramas: 5, abre: .62, sube: .8, hijas: 1, masa: .68, chata: .9, cartas: 82, lado: .63, hoja: 'h_ficus', corteza: 'tbark' }),
    olivo: crece({ h: 1.15, r: .24, tuerce: .35, ramas: 4, abre: .85, sube: 1.15, hijas: 2, masa: .68, chata: .8, cartas: 100, lado: .63, hoja: 'h_olivo', corteza: 'olbark' }),
    pine: crece({ h: 4.4, r: .22, tuerce: .5, ramas: 6, abre: 1.7, sube: 1.5, hijas: 2, masa: 1, chata: .6, cartas: 108, lado: 1.0, hoja: 'h_pino', corteza: 'pibark' }),
    pirodo: crece({ h: 3.4, r: .62, tuerce: .5, ramas: 11, abre: 6, sube: 2.6, hijas: 3, masa: 2.5, chata: .85, centro: 1.5, cartas: 300, lado: 1.65, hoja: 'h_pino', corteza: 'pibark' }),
    carrasco: crece({ h: 5.6, r: .2, tuerce: .9, ramas: 7, abre: 1.5, sube: 2.4, hijas: 2, masa: .95, chata: .8, cartas: 104, lado: 1.0, hoja: 'h_pino', corteza: 'pibark' }),
    encina: crece({ h: 1.9, r: .24, tuerce: .3, ramas: 6, abre: 1.6, sube: 1.5, hijas: 2, masa: 1.15, chata: .9, centro: .9, cartas: 110, lado: .86, hoja: 'h_ficus', corteza: 'olbark' }),
    cipres: crece({ h: 1.1, r: .13, tuerce: .02, ramas: 9, abre: .34, sube: 6.2, hijas: 1, masa: .62, chata: 2.6, cartas: 110, lado: .62, hoja: 'h_pino', corteza: 'tbark' }),
    algarrobo: crece({ h: 1.5, r: .28, tuerce: .5, ramas: 7, abre: 2.3, sube: 1.3, hijas: 2, masa: 1.2, chata: .72, cartas: 112, lado: .92, hoja: 'h_almez', corteza: 'olbark' }),
    lentisco: { hi: [[fronda([[0, .55, 0, .8, .5], [.6, .45, .3, .6, .4], [-.55, .5, -.35, .62, .42], [.1, .8, -.3, .45, .32]], 40, .46, .5), 'h_almez']], lo: [[fronda([[0, .55, 0, 1, .55]], 12, .95, .6), 'h_almez']] },
    romero: { hi: [[fronda([[0, .42, 0, .5, .42], [.3, .36, .2, .36, .34]], 30, .34, .7), 'h_olivo']], lo: [[fronda([[0, .42, 0, .6, .45]], 9, .7, .7), 'h_olivo']] },
    palmito: { hi: [[fronda([[0, .6, 0, .55, .55], [.45, .5, .2, .4, .42], [-.4, .55, -.25, .42, .45]], 26, .72, .25), 'h_adelfa']], lo: [[fronda([[0, .55, 0, .75, .55]], 9, 1, .3), 'h_adelfa']] },
    bush: { hi: [[fronda([[0, .5, 0, .62, .46], [.42, .4, .2, .42, .34], [-.38, .42, -.24, .44, .36]], 32, .52, .5), 'h_ficus']], lo: [[fronda([[0, .5, 0, .8, .5]], 12, .9, .6), 'h_ficus']] },
    adelfa: { hi: [[fronda([[0, .95, 0, .62, .72], [.4, .8, .25, .42, .5], [-.38, .85, -.22, .44, .55]], 44, .56, .45), 'h_adelfa']], lo: [[fronda([[0, .95, 0, .85, .85]], 12, 1.05, .6), 'h_adelfa']] },
    seto: { hi: [[setoG(), 'deep'], [cajaS, null]], lo: [[cajaS, null]] },
  };
  return V;
}
