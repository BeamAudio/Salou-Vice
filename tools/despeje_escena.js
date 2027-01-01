// La escena que mide bake_despeje.mjs: lo mismo que crea el juego, con un lienzo de mentira para los rotulos.
import * as THREE from 'three';
import fs from 'node:fs';
import { loadMap } from '../src/map.js';
import { b91 } from './b91.mjs';
import { Obra } from '../src/obra.js';
import { HITOS } from '../src/hitos.js';
import { Rusas } from '../src/rusas.js';
import { creaKarting } from '../src/ocio/karting.js';
import { creaParque, sueloParque } from '../src/ocio/parque.js';
import { dentroDe } from '../src/ocio/piezas.js';
import { creaOcupado, recintoKarting } from '../src/world/libre.js';

const nada = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 1 : nada(), apply: () => nada(), set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => nada() }) };

export function mide(raiz) {
  const lee = f => b91(fs.readFileSync(raiz + '/data/' + f));
  const M = loadMap(lee('map.bin.gz'), { det: lee('det.bin.gz') }), B = M.bld;
  const tris = []; // [sitio, a, b, c]
  const malla = (sitio, o) => { o.updateMatrixWorld(true); o.traverse(m => {
    if (!m.isMesh) return; const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count, mats = [];
    if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { const t = new THREE.Matrix4(); m.getMatrixAt(i, t); mats.push(t.premultiply(m.matrixWorld)); } else mats.push(m.matrixWorld);
    for (const t of mats) for (let i = 0; i < n; i += 3) tris.push([sitio, ...[0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(t))]);
  }); };
  const W = { m: { asph: {}, talud: {}, prop: new THREE.MeshLambertMaterial() }, P: {}, uT: { value: 0 }, groundY: M.H };
  { const s = new THREE.Scene(), k = creaKarting(s, M, W); malla('karting', k.grupo); }
  const caminos = {};
  { const s = new THREE.Scene(), p = creaParque(s, M, W);
    // la planta de cada paseo, un punto cada 2 m como mucho
    for (const v of p.paseos) { const q = {}, c = []; for (let t = 0; t <= v.dura; t += .05) { v.pon(t, q); const n = c.length; if (!n || Math.hypot(q.x - c[n - 2], q.z - c[n - 1]) >= 2) c.push(Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10); } caminos[v.n] = c; }
    p.paso(0, 1330, -1150); malla('parque', p.grupo.children.length ? sinSuelo(p.grupo) : p.grupo); }
  { const s = new THREE.Scene(), r = new Rusas(s, M, W.m.prop, false); for (const v of r.V) malla('atracciones', r.hacer(v, true)); }
  for (const h of HITOS) {
    const p = [], col = { v: (x, y, z) => p.push(new THREE.Vector3(x, y, z)) - 1, tri: (a, b, c) => tris.push(['hito ' + h.n, p[a], p[b], p[c]]), quad: (a, b, c, d) => { col.tri(a, b, c); col.tri(a, c, d); } };
    const G = new Proxy({}, { get: (_, k) => k === 'rot' ? [] : col });
    h.f(new Obra(G, h.o[0], h.o[1], h.F[0], h.F[1], M.H(h.o[0] - h.F[0] * 2, h.o[1] - h.F[1] * 2) + .12, true));
  }

  // cada edificio generico, en celdas de medio metro
  const L = 24, celdas = new Map(), cajas = [];
  for (let b = 0; b < B.N; b++) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y0 = 1e9; const q = [];
    for (let k = B.off[b]; k < B.off[b + 1]; k++) { const x = B.xy[2 * k], z = B.xy[2 * k + 1]; q.push([x, z]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); y0 = Math.min(y0, M.H(x, z)); }
    let top = -99; for (const [x, z] of q) top = Math.max(top, M.H(x, z)); top += B.b[b] / 4;
    cajas.push({ q, y0, top, x0, z0, x1, z1 });
    for (let i = Math.floor(x0 / L); i <= Math.floor(x1 / L); i++) for (let j = Math.floor(z0 / L); j <= Math.floor(z1 / L); j++) { const k = i + ',' + j; (celdas.get(k) || celdas.set(k, []).get(k)).push(b); }
  }
  const propios = new Set(M.hito.keys()), toca = new Map(), P = .5;
  const marca = (sitio, x, y, z) => {
    for (const b of celdas.get(Math.floor(x / L) + ',' + Math.floor(z / L)) || []) {
      const c = cajas[b];
      if (propios.has(b) || x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1 || y < c.y0 - .3 || y > c.top + .3 || !dentroDe(x, z, c.q) || borde(x, z, c.q) < .35) continue; // apoyado en la pared no es pisar
      let m = toca.get(b); if (!m) toca.set(b, m = { sitio, n: new Set() }); m.n.add(Math.floor(x / P) + ',' + Math.floor(z / P));
    }
  };
  const t = new THREE.Vector3();
  for (const [sitio, a, b, c] of tris) {
    const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / P));
    for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) { t.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, 1 - (i + j) / n); marca(sitio, t.x, t.y, t.z); }
  }
  // el lago y las piscinas del parque no son malla aparte: fuera lo que esta mayormente dentro del agua. El pavimento
  // de alrededor no cuenta: su mascara sale de los colores de la ortofoto y se cuela en los tejados del propio parque
  const fuera = new Set(), porSitio = {};
  const apunta = (sitio, b) => { if (!fuera.has(b)) { fuera.add(b); porSitio[sitio] = (porSitio[sitio] || 0) + 1; } };
  for (const [b, m] of toca) if (m.n.size >= 4) apunta(m.sitio, b); // 4 celdas = 1 m2: rozar no cuenta
  for (let b = 0; b < B.N; b++) {
    const c = cajas[b]; let dentro = 0, agua = 0;
    for (let x = c.x0 + .5; x < c.x1; x++) for (let z = c.z0 + .5; z < c.z1; z++) if (dentroDe(x, z, c.q)) { dentro++; if (sueloParque(x, z) >= 4) agua++; }
    if (agua > dentro / 2 && !propios.has(b)) apunta('lago y piscinas', b);
  }
  // y nada donde se pasa: recorridos de karts y atracciones, y todo el recinto del karting
  const ocupado = creaOcupado(caminos), recinto = recintoKarting();
  for (let b = 0; b < B.N; b++) {
    if (propios.has(b) || fuera.has(b)) continue;
    const c = cajas[b], estorba = (x, z) => ocupado(x, z) || dentroDe(x, z, recinto);
    let si = c.q.some(([ax, az], i) => { const [bx, bz] = c.q[(i + 1) % c.q.length], n = Math.ceil(Math.hypot(bx - ax, bz - az)) || 1; for (let k = 0; k < n; k++) if (estorba(ax + (bx - ax) * k / n, az + (bz - az) * k / n)) return true; return false; });
    for (let x = c.x0 + .5; !si && x < c.x1; x++) for (let z = c.z0 + .5; z < c.z1; z++) if (dentroDe(x, z, c.q) && estorba(x, z)) { si = true; break; }
    if (si) apunta('recorridos', b);
  }
  return { fuera: [...fuera].sort((a, b) => a - b), porSitio, caminos };
}
const borde = (x, z, q) => { let m = 1e9; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [ax, az] = q[j], ux = q[i][0] - ax, uz = q[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return m; };
// el pavimento del parque se compara aparte (por celdas), no como malla
function sinSuelo(g) { g.remove(g.children[0]); return g; }
