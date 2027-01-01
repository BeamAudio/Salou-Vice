// Modelos propios de vehiculos, personas y vegetacion
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { photo, photoNormal } from './tex.js';
import { cortezaPlatano } from './ejes.js';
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// lamina curva (2x2 segmentos): da volumen organico real a cada ramillete sin planos rigidos ni triangulos afilados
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
// copa organica formada por racimos curvos con textura de hojas (150-380 tris/arbol en vez de 4k-11.6k)
function canopy(cx, cy, cz, rx, ry, n, size, rich = true) {
  const l = [], C = new THREE.Vector3(cx, cy, cz), tono = new THREE.Color();
  const lobes = n > 14 ? 6 : 3;
  const masas = [...Array(lobes)].map((_, k) => {
    const a = k * 2.39996, u = k === 0 ? .62 : (.8 - k / lobes * 1.15);
    const rr = k === 0 ? .18 : .52;
    return [Math.cos(a) * Math.sqrt(Math.max(.05, 1 - u * u)) * rx * rr, u * ry * .48, Math.sin(a) * Math.sqrt(Math.max(.05, 1 - u * u)) * rx * rr];
  });
  const count = rich ? Math.max(10, Math.min(34, Math.round(n * .48))) : Math.max(6, Math.min(10, n));
  const sc = rich ? size * .86 : size * 1.05;
  for (let i = 0; i < count; i++) {
    const fib = i < Math.ceil(count * .62);
    const a = fib ? i * 2.39996 : rnd() * 6.283;
    const u = fib ? 1 - (i + .5) / (count * .62) * 1.65 : rnd() * 1.8 - .9;
    const r = fib ? .58 + rnd() * .25 : .35 + Math.cbrt(rnd()) * .48;
    let px = Math.cos(a) * Math.sqrt(Math.max(0, 1 - u * u)) * rx * r;
    let py = u * ry * r;
    let pz = Math.sin(a) * Math.sqrt(Math.max(0, 1 - u * u)) * rx * r;
    if (masas.length > 1) {
      const q = masas[i % masas.length];
      px = px * .58 + q[0] * .75; py = py * .58 + q[1] * .75; pz = pz * .58 + q[2] * .75;
    }
    const alto = Math.max(0, Math.min(1, py / Math.max(ry, .1) * .5 + .5));
    const fuera = Math.min(1, Math.hypot(px / Math.max(rx, .1), py / Math.max(ry, .1), pz / Math.max(rx, .1)));
    // gradiente natural: sombra calida en la base interior, verde fresco vibrante en el borde superior
    tono.set(['#ffffff', '#eef6df', '#dcecc6'][i % 3]).multiplyScalar((.52 + .54 * alto) * (.70 + .34 * fuera));
    // orientacion variada que abraza la copa desde fuera
    const yaw = Math.atan2(px, pz) + (rnd() - .5) * 1.25;
    const pitch = -u * .55 + (rnd() - .5) * .9;
    const roll = (rnd() - .5) * 1.1;
    const w = sc * (.88 + rnd() * .34), h = sc * (.86 + rnd() * .36);
    l.push(card(w, h, cx + px, cy + py, cz + pz, pitch, yaw, roll, C, tono, rich ? .28 : .14));
  }
  return l;
}
// tronco y ramas: [x0,y0,z0, x1,y1,z1, r0, r1], corteza fotografica
function limbs(l) {
  return merge(l.map(([ax, ay, az, bx, by, bz, r0, r1]) => {
    const d = new THREE.Vector3(bx - ax, by - ay, bz - az), h = d.length(), g = new THREE.CylinderGeometry(r1, r0, h, 8, 2, true), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const k = 1 + .11 * Math.sin(p.getY(i) * 3.1 + Math.atan2(p.getZ(i), p.getX(i)) * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); u.setXY(i, u.getX(i) * 1.5, u.getY(i) * h * .8); }
    g.computeVertexNormals(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
    const q = g.attributes.position, e = new Float32Array(q.count * 3), A = new THREE.Vector3(ax, ay, az), P = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { P.fromBufferAttribute(q, i).sub(A); const t = P.dot(d); e.set([ax + d.x * t, ay + d.y * t, az + d.z * t], i * 3); } g.setAttribute('eje', new THREE.BufferAttribute(e, 3)); return g;
  }));
}
export function vegetation() {
  // hojas con translucidez a contraluz, viento suave y sin cross(dFdx,dFdy) degenerados que metian NaN en HalfFloat
  const leaf = (map, keyName) => {
    const m = new THREE.MeshLambertMaterial({ map, alphaTest: .32, side: THREE.DoubleSide, vertexColors: true });
    m.onBeforeCompile = s => {
      s.uniforms.uViento = CLIMA.uViento; s.uniforms.uRel = CLIMA.uRel;
      s.vertexShader = 'uniform vec3 uViento; uniform float uRel;\nvarying vec3 vFWorld;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { float fase=0.;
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
      s.fragmentShader = 'varying vec3 vFWorld;\n' + s.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n float _nl=length(vNormal); normal=_nl>1e-4?vNormal/_nl:vec3(0.,1.,0.);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
          // translucidez suave cuando el sol ilumina por detras de la copa
          vec3 _flV = normalize(cameraPosition - vFWorld);
          vec3 _flL = normalize((vec4(directionalLights[0].direction, 0.) * viewMatrix).xyz);
          float _sss = pow(max(dot(-_flV, _flL), 0.), 3.2) * 0.22;
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(1.06, 1.02, 0.72) * _sss;
#endif
          // evita NaN/Inf en las copas para que HalfFloat/bloom nunca genere cuadros negros
          reflectedLight.directDiffuse = clamp(reflectedLight.directDiffuse, vec3(0.), vec3(10.));
          reflectedLight.indirectDiffuse = clamp(reflectedLight.indirectDiffuse, vec3(0.), vec3(6.));`);
    };
    m.customProgramCacheKey = () => 'foliage-' + keyName;
    return m;
  };
  const corteza = (n, map) => {
    const nMap = map?.userData?.norm || photoNormal(n, 3.1, 4);
    const m = new THREE.MeshLambertMaterial({ map: map || photo(n), normalMap: nMap, normalScale: new THREE.Vector2(1.2, 1.2), color: n === 'pbark' ? 0xd8d2cc : 0xe9e4dc });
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
  const HOJA = ramo('hoja'), AGUJA = ramo('pino'), OLIVA = ramo('olivo');
  const mats = {
    leaf: leaf(HOJA, 'std'),
    pine: leaf(AGUJA, 'std'),
    tbark: corteza('tbark'),
    pbark: corteza('pbark'),
    frond: leaf(leafTex('frond'), 'std'),
    bark: new THREE.MeshLambertMaterial({ map: photo('bark'), normalMap: photoNormal('bark', 3.0, 4), normalScale: new THREE.Vector2(1.2, 1.2) }),
  };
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
  const copa = (cy, rx, ry, m) => [merge(canopy(0, cy, 0, rx * .62, ry * .56, 7, rx * 1.32, false)), m];
  const copaRica = (m, cx, cy, cz, rx, ry, n, sz) => [merge(canopy(cx, cy, cz, rx, ry, n, sz, true)), m];
  const tronco = (h, r) => { const g = new THREE.CylinderGeometry(r * .7, r, h, 5, 1, true); g.translate(0, h / 2, 0); const q = g.attributes.position, e = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) e[i * 3 + 1] = q.getY(i); g.setAttribute('eje', new THREE.BufferAttribute(e, 3)); return g; };

  mats.leaf.color.set('#b8c8a2');
  mats.pine.color.set('#9ab08e');
  mats.frond.color.set('#bcc89c');
  mats.olive = leaf(OLIVA, 'std'); mats.olive.color.set('#c4ceb4');
  mats.deep = leaf(HOJA, 'std'); mats.deep.color.set('#7fa070');
  mats.plat = leaf(HOJA, 'std'); mats.plat.color.set('#8ca66a');
  mats.magn = leaf(HOJA, 'std'); mats.magn.color.set('#749468');
  mats.plbark = corteza('plat', cortezaPlatano());

  const cara = (w, h, x, y, z, rx, ry, n, t) => { const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .24 + u.getX(i) * .5, .26 + u.getY(i) * .44); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); const N = g.attributes.normal; _c.set(t); const col = new Float32Array(N.count * 3); for (let i = 0; i < N.count; i++) { N.setXYZ(i, ...n); col.set([_c.r, _c.g, _c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
  const setoG = () => { const l = [cara(1.05, .97, 0, .49, .41, 0, 0, [0, .5, .87], '#e4eed6'), cara(1.05, .97, 0, .49, -.41, 0, Math.PI, [0, .5, -.87], '#dbe7cb'), cara(1.05, .86, 0, .96, 0, -Math.PI / 2, 0, [0, 1, 0], '#f4faea'), cara(.84, .97, .52, .49, 0, 0, Math.PI / 2, [.87, .5, 0], '#dfe9d0'), cara(.84, .97, -.52, .49, 0, 0, -Math.PI / 2, [-.87, .5, 0], '#dfe9d0')], C = new THREE.Vector3(0, .2, 0); for (let i = 0; i < 6; i++) l.push(card(.5, .42, (rnd() - .5) * .95, .9 + rnd() * .1, (rnd() - .5) * .8, (rnd() - .5), rnd() * 3, 0, C, i % 2 ? '#f0f7e4' : '#d5e2c4', .18)); return merge(l); };
  const cajaS = part(Box(1.02, .9, .72), '#2c3a1f', 0, .46, 0);

  const V = {
    mats,
    palm: dual({ h: 7.6, r: .17, lean: .5, n: 18, len: 3.3, wd: 1.4, lifts: [1.2, .8, .35, -.2, -.7] }, 8),
    washi: dual({ h: 11, r: .16, lean: .5, n: 16, len: 1.9, wd: 1.55, lifts: [1.5, .9, .3, -.4], flare: .9, skirt: .85 }, 7),
    canaria: dual({ h: 5.2, r: .34, lean: .1, n: 24, len: 4, wd: 1.55, lifts: [1.4, 1, .6, .2, -.3], flare: .25 }, 9),
    tree: { hi: [[limbs([[0, 0, 0, 0, 2.5, 0, .19, .13], [0, 2.4, 0, .75, 3.9, .15, .1, .04], [0, 2.4, 0, -.65, 3.8, -.4, .1, .04], [0, 2.4, 0, .1, 4.1, .6, .09, .03]]), 'tbark'], copaRica('leaf', 0, 3.95, 0, 1.85, 1.45, 32, 2.15)], lo: [[tronco(3, .19), 'tbark'], copa(3.9, 2.2, 1.7, 'leaf')] },
    arbolon: { hi: [[limbs([[0, 0, 0, .05, 3.4, 0, .3, .21], [.05, 3.2, 0, 1.7, 5.9, .4, .17, .06], [.05, 3.2, 0, -1.6, 5.8, -.8, .17, .06], [.05, 3.3, 0, .1, 6.4, 1.5, .15, .05], [.05, 3.3, 0, .3, 6.7, -1.5, .14, .05]]), 'tbark'], copaRica('leaf', 0, 6.3, 0, 3.6, 2.35, 58, 3.2)], lo: [[tronco(4.6, .3), 'tbark'], copa(6.3, 4.4, 2.9, 'leaf')] },
    pinon: { hi: [[limbs([[0, 0, 0, .25, 4, .1, .36, .27], [.25, 3.9, .1, 0, 6.8, 0, .27, .19], [0, 6.6, 0, 2.6, 8.4, .5, .15, .05], [0, 6.6, 0, -2.4, 8.5, -.6, .15, .05], [0, 6.6, 0, .3, 8.6, -2.3, .14, .05], [0, 6.7, 0, -.4, 8.6, 2.5, .14, .05]]), 'pbark'], copaRica('pine', 0, 8.7, 0, 4.7, 1.25, 62, 3.2)], lo: [[tronco(8, .36), 'pbark'], copa(8.7, 5.5, 1.7, 'pine')] },
    platan: { hi: [[limbs([[0, 0, 0, .04, 3.3, .02, .2, .15], [.04, 3.1, .02, .85, 5.1, .2, .11, .05], [.04, 3.1, .02, -.75, 5.2, -.4, .11, .05], [.04, 3.2, .02, .1, 5.6, .8, .1, .04], [.04, 3.2, .02, -.1, 6.3, -.5, .1, .035], [.85, 5, .2, 1.2, 6.6, .3, .05, .02], [-.75, 5.1, -.4, -1.1, 6.7, -.6, .05, .02]]), 'plbark'], copaRica('plat', 0, 5.95, 0, 1.9, 1.8, 42, 2.2)], lo: [[tronco(4.4, .2), 'plbark'], copa(5.9, 2.3, 2.1, 'plat')] },
    magnolia: { hi: [[limbs([[0, 0, 0, .06, 2.2, 0, .14, .1], [.06, 2.1, 0, .45, 3.6, .2, .07, .03], [.06, 2.1, 0, -.4, 3.7, -.2, .07, .03], [.06, 2.2, 0, .05, 4.4, -.1, .07, .02]]), 'tbark'], copaRica('magn', 0, 3.75, 0, 1.4, 1.4, 34, 1.75)], lo: [[tronco(3, .13), 'tbark'], copa(3.7, 1.8, 1.7, 'magn')] },
    ficus: { hi: [[limbs([[0, 0, 0, 0, 2.3, 0, .13, .1], [0, 2.2, 0, .3, 3.1, .1, .07, .03], [0, 2.2, 0, -.3, 3.1, -.2, .07, .03]]), 'tbark'], copaRica('deep', 0, 3.2, 0, 1.15, 1.05, 24, 1.5)], lo: [[tronco(2.6, .13), 'tbark'], copa(3.2, 1.45, 1.35, 'deep')] },
    olivo: { hi: [[limbs([[0, 0, 0, .1, 1.1, 0, .26, .17], [.1, 1, 0, .6, 2.2, .1, .12, .04], [.1, 1, 0, -.5, 2.1, -.2, .12, .04]]), 'pbark'], copaRica('olive', 0, 2.6, 0, 1.55, 1.05, 26, 1.75)], lo: [[tronco(1.8, .24), 'pbark'], copa(2.6, 1.9, 1.3, 'olive')] },
    pine: { hi: [[limbs([[0, 0, 0, .15, 2.6, 0, .27, .2], [.15, 2.5, 0, 0, 4.7, .1, .2, .14], [0, 4.5, .1, 1.5, 5.8, .3, .11, .04], [0, 4.5, .1, -1.4, 5.9, -.3, .11, .04], [0, 4.5, .1, .1, 6, -1.2, .1, .04], [0, 4.6, .1, -.2, 6, 1.4, .1, .04]]), 'pbark'], copaRica('pine', 0, 6.1, 0, 2.8, .9, 36, 2.3)], lo: [[tronco(5.6, .27), 'pbark'], copa(6.1, 3.2, 1.25, 'pine')] },
    bush: { hi: [copaRica('leaf', 0, .58, 0, .82, .46, 14, 1.1)], lo: [copa(.55, .85, .55, 'leaf')] },
    adelfa: { hi: [copaRica('deep', 0, .92, 0, .85, .78, 16, 1.2), [merge([...Array(24)].map((_, i) => part(new THREE.IcosahedronGeometry(.04, 0), i % 3 ? '#f08db4' : '#fae4ec', Math.cos(i * 2.4) * (.48 + .35 * rnd()), .92 + rnd() * .68, Math.sin(i * 2.4) * (.48 + .35 * rnd())))), null]], lo: [copa(.9, 1, .9, 'deep')] },
    seto: { hi: [[setoG(), 'deep'], [cajaS, null]], lo: [[cajaS, null]] },
  };
  return V;
}
