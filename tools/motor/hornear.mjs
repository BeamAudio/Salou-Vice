// Convierte los glTF descargados en un binario por modelo con tres niveles de detalle.
// Formato: [u32 n][n bytes de JSON][relleno a 4][vertices f32 x8: pos, normal, uv][indices u32]
// Uso: node tools/motor/hornear.mjs <carpeta-cache> <salida-datos>
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptSimplifier as S } from 'meshoptimizer';

const [cache, salida] = process.argv.slice(2);
await S.ready;
const indice = JSON.parse(fs.readFileSync(path.join(cache, 'indice.json')));
// triangulos por nivel: [madera y objetos, hojas]
const PRESUPUESTO = {
  shrub_02: [[0, 9000], [0, 2500], [0, 600]], shrub_03: [[0, 5000], [0, 1500], [0, 400]], grass_medium_02: [[0, 2400], [0, 700], [0, 150]],
  street_lamp_02: [[12000, 0], [3000, 0], [600, 0]], painted_wooden_bench: [[630, 0], [630, 0], [300, 0]],
  fire_hydrant: [[8000, 0], [1800, 0], [300, 0]], planter_box_01: [[6000, 0], [1500, 0], [300, 0]],
};
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, TIPO = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

function lee(d, bins, i) {
  const a = d.accessors[i], v = d.bufferViews[a.bufferView], T = TIPO[a.componentType], n = NC[a.type], paso = v.byteStride || n * T.BYTES_PER_ELEMENT;
  const b = bins[v.buffer], o = (v.byteOffset || 0) + (a.byteOffset || 0), r = new (a.componentType === 5126 ? Float32Array : Uint32Array)(a.count * n);
  const dv = new DataView(b.buffer, b.byteOffset), leeUno = { 5121: k => dv.getUint8(k), 5123: k => dv.getUint16(k, true), 5125: k => dv.getUint32(k, true), 5126: k => dv.getFloat32(k, true) }[a.componentType];
  for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) r[e * n + c] = leeUno(o + e * paso + c * T.BYTES_PER_ELEMENT);
  return r;
}
// matriz 4x4 por columnas del nodo y sus padres
function matrices(d) {
  const mul = (a, b) => { const r = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) r[c * 4 + f] += a[k * 4 + f] * b[c * 4 + k]; return r; };
  const local = n => {
    if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
      2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
      2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
  };
  const out = [];
  const baja = (i, M) => { const n = d.nodes[i], m = mul(M, local(n)); if (n.mesh !== undefined) out.push([n.mesh, m]); for (const h of n.children || []) baja(h, m); };
  for (const r of d.scenes[d.scene || 0].nodes) baja(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return out;
}
// un monton de triangulos por material, ya en coordenadas del modelo
function materiales(d, bins) {
  const por = new Map();
  // muchas descargas son un surtido de ejemplares puestos en fila: se queda solo el mas frondoso
  const peso = ([mi]) => d.meshes[mi].primitives.reduce((s, p) => s + d.accessors[p.indices].count, 0);
  const uno = matrices(d).sort((a, b) => peso(b) - peso(a)).slice(0, 1);
  for (const [mi, M] of uno) for (const p of d.meshes[mi].primitives) {
    const pos = lee(d, bins, p.attributes.POSITION), nor = lee(d, bins, p.attributes.NORMAL), uv = p.attributes.TEXCOORD_0 !== undefined ? lee(d, bins, p.attributes.TEXCOORD_0) : new Float32Array(pos.length / 3 * 2);
    const ind = p.indices !== undefined ? lee(d, bins, p.indices) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
    let g = por.get(p.material); if (!g) por.set(p.material, g = { v: [], i: [], n: 0 });
    for (let i = 0; i < pos.length / 3; i++) {
      const [x, y, z] = pos.subarray(3 * i, 3 * i + 3), [a, b, c] = nor.subarray(3 * i, 3 * i + 3);
      const nx = M[0] * a + M[4] * b + M[8] * c, ny = M[1] * a + M[5] * b + M[9] * c, nz = M[2] * a + M[6] * b + M[10] * c, l = Math.hypot(nx, ny, nz) || 1;
      g.v.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], nx / l, ny / l, nz / l, uv[2 * i], uv[2 * i + 1]);
    }
    for (const k of ind) g.i.push(k + g.n);
    g.n += pos.length / 3;
  }
  return [...por].map(([m, g]) => ({ m, v: Float32Array.from(g.v), i: Uint32Array.from(g.i) }));
}
// deja solo los vertices que se usan
function compacta(v, ind) {
  const nuevo = new Int32Array(v.length / 8).fill(-1), vs = [], is = new Uint32Array(ind.length); let n = 0;
  ind.forEach((k, j) => { if (nuevo[k] < 0) { nuevo[k] = n++; for (let c = 0; c < 8; c++) vs.push(v[8 * k + c]); } is[j] = nuevo[k]; });
  return { v: Float32Array.from(vs), i: is };
}
// madera y objetos: simplificacion por colapso de aristas; si no llega, a lo bruto
function reduce({ v, i }, tris) {
  if (i.length / 3 <= tris) return compacta(v, i);
  let [r] = S.simplify(i, v, 8, tris * 3, .05);
  if (r.length > tris * 4.5) [r] = S.simplifySloppy(i, v, 8, null, tris * 3, 1);
  return compacta(v, r);
}
// hojas: se quedan unas cuantas tarjetas enteras, agrandadas para que la copa conserve su volumen
function entresaca({ v, i }, tris) {
  if (i.length / 3 <= tris) return compacta(v, i);
  const padre = Int32Array.from({ length: v.length / 8 }, (_, k) => k), raiz = k => { while (padre[k] !== k) k = padre[k] = padre[padre[k]]; return k; };
  for (let t = 0; t < i.length; t += 3) { const a = raiz(i[t]); padre[raiz(i[t + 1])] = a; padre[raiz(i[t + 2])] = a; }
  const islas = new Map(); for (let t = 0; t < i.length; t += 3) { const r = raiz(i[t]); let l = islas.get(r); if (!l) islas.set(r, l = []); l.push(i[t], i[t + 1], i[t + 2]); }
  const frac = tris / (i.length / 3), crece = Math.min(3.2, Math.sqrt(1 / frac)), out = [], vv = v.slice(); let acc = 0, n = 0;
  for (const l of islas.values()) {
    acc += frac; if (acc < 1) continue; acc -= 1; n++;
    const usados = new Set(l); let x = 0, y = 0, z = 0; for (const k of usados) { x += v[8 * k]; y += v[8 * k + 1]; z += v[8 * k + 2]; }
    x /= usados.size; y /= usados.size; z /= usados.size;
    for (const k of usados) { vv[8 * k] = x + (v[8 * k] - x) * crece; vv[8 * k + 1] = y + (v[8 * k + 1] - y) * crece; vv[8 * k + 2] = z + (v[8 * k + 2] - z) * crece; }
    out.push(...l);
  }
  // una sola isla enorme (malla soldada): no se puede entresacar
  return n ? compacta(vv, Uint32Array.from(out)) : reduce({ v, i }, tris);
}

for (const [nombre, f] of Object.entries(indice)) {
  const d = JSON.parse(fs.readFileSync(path.join(cache, f.gltf))), bins = d.buffers.map(b => fs.readFileSync(path.join(cache, f.bins[b.uri])));
  const partes = materiales(d, bins), hoja = p => f.materiales[p.m].recorte && (nombre !== 'searsia_lucida' || true);
  const total = [0, 1].map(h => partes.filter(p => !!hoja(p) === !!h).reduce((s, p) => s + p.i.length / 3, 0));
  // el suelo del modelo, en y = 0 y centrado
  let y0 = 1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = -1e9;
  for (const p of partes) for (let k = 0; k < p.v.length; k += 8) { x0 = Math.min(x0, p.v[k]); x1 = Math.max(x1, p.v[k]); y0 = Math.min(y0, p.v[k + 1]); y1 = Math.max(y1, p.v[k + 1]); z0 = Math.min(z0, p.v[k + 2]); z1 = Math.max(z1, p.v[k + 2]); }
  for (const p of partes) for (let k = 0; k < p.v.length; k += 8) { p.v[k] -= (x0 + x1) / 2; p.v[k + 1] -= y0; p.v[k + 2] -= (z0 + z1) / 2; }
  const verts = [], inds = []; let nv = 0, ni = 0;
  // las especies con impostor no necesitan malla de lejos
  const niveles = /shrub_02/.test(nombre) ? 2 : 3;
  const lods = PRESUPUESTO[nombre].slice(0, niveles).map(meta => partes.map(p => {
    const h = hoja(p) ? 1 : 0, cuota = Math.max(12, Math.round(meta[h] * p.i.length / 3 / total[h])), r = h ? entresaca(p, cuota) : reduce(p, cuota);
    const q = { m: p.m, base: nv, primero: ni, n: r.i.length }; verts.push(r.v); inds.push(r.i); nv += r.v.length / 8; ni += r.i.length; return q;
  }));
  const cab = Buffer.from(JSON.stringify({ alto: y1 - y0, radio: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, materiales: f.materiales, lods, nv, ni }));
  const relleno = Buffer.alloc((4 - (4 + cab.length) % 4) % 4, 32), n = Buffer.alloc(4); n.writeUInt32LE(cab.length + relleno.length);
  fs.writeFileSync(path.join(salida, nombre + '.bin'), Buffer.concat([n, cab, relleno, ...verts.map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)), ...inds.map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))]));
  console.log(nombre, 'original', total.map(Math.round), 'niveles', lods.map(l => l.reduce((s, q) => s + q.n / 3, 0)), 'alto', (y1 - y0).toFixed(2));
}
