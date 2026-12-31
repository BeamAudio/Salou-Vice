// Deportivo: "Car Concept" de Eric Chadwick / Darmstadt Graphics Group (CC BY 4.0), sin logos ni interior, simplificado.
import fs from 'fs'; import zlib from 'zlib'; import { MeshoptSimplifier as MS } from 'meshoptimizer'; await MS.ready;
const b = fs.readFileSync(process.argv[2]), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(20 + jl + 8);
const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array, 5120: Int8Array, 5122: Int16Array }[a.componentType];
  const st = v.byteStride || n * T.BYTES_PER_ELEMENT, o = (v.byteOffset || 0) + (a.byteOffset || 0), out = new (T === Uint32Array ? T : T === Uint16Array ? Uint32Array : Float32Array)(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset);
  const g = { 5126: 'getFloat32', 5123: 'getUint16', 5125: 'getUint32', 5121: 'getUint8', 5120: 'getInt8', 5122: 'getInt16' }[a.componentType]; for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[g](o + k * st + c * T.BYTES_PER_ELEMENT, true); return out; };
const mul = (a, c) => { const r = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) r[i * 4 + k] = a[k] * c[i * 4] + a[4 + k] * c[i * 4 + 1] + a[8 + k] * c[i * 4 + 2] + a[12 + k] * c[i * 4 + 3]; return r; };
const loc = n => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]; };
// clases: 1 pintura 2 cristal 3 llanta 4 negro mate 5 faro 6 piloto 7 negro brillante
const cls = (n, m) => /Wiper|^Interior|Engine|License|Turnsignal|BrakePad|Axles|HoodInterior|HoodUnder|Emblem/.test(n) ? 0 : /Glass/.test(m) ? 2 : /Paint 1/.test(m) ? 1 : /Paint 2|Mirror/.test(m) ? 7 : /Headlight/.test(m) ? 5 : /Brakelight/.test(m) ? 6 : /Rim|Disc/.test(m) ? 3 : 4;
const keep = { 1: .052, 2: .045, 3: .014, 4: .22, 5: .6, 6: .8, 7: .04 }; const P = [], N = [], C = []; let tot = 0;
const walk = (i, M) => {
  const n = j.nodes[i], W = mul(M, loc(n));
  if (n.mesh != null) for (const p of j.meshes[n.mesh].primitives) {
    const name = n.name || 'Tire', c = cls(name, j.materials[p.material]?.name || ''); if (!c) continue;
    const pos = acc(p.attributes.POSITION), nor = acc(p.attributes.NORMAL), idx = acc(p.indices), key = new Map(), up = [], un = [], re = new Uint32Array(pos.length / 3);
    for (let k = 0; k < re.length; k++) { const s = [0, 1, 2].map(q => Math.round(pos[3 * k + q] * 2e3)).join() + '|' + [0, 1, 2].map(q => Math.round(nor[3 * k + q] * 2)).join(); let v = key.get(s); if (v == null) { key.set(s, v = up.length / 3); up.push(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]); un.push(nor[3 * k], nor[3 * k + 1], nor[3 * k + 2]); } re[k] = v; }
    const id = idx.map(x => re[x]), Up = new Float32Array(up), Un = new Float32Array(un), want = Math.max(12, Math.round(idx.length / 3 * keep[c])) * 3;
    let [r] = MS.simplifyWithAttributes(id, Up, 3, Un, 3, [.25, .25, .25], null, Math.min(want, id.length), .03, []); if (r.length > want * 1.25) [r] = MS.simplifySloppy(r, Up, 3, null, want, .02);
    for (const v of r) { const a = [Up[3 * v], Up[3 * v + 1], Up[3 * v + 2]], q = [Un[3 * v], Un[3 * v + 1], Un[3 * v + 2]]; P.push(...[0, 1, 2].map(k => W[k] * a[0] + W[4 + k] * a[1] + W[8 + k] * a[2] + W[12 + k])); const w = [0, 1, 2].map(k => W[k] * q[0] + W[4 + k] * q[1] + W[8 + k] * q[2]), l = Math.hypot(...w) || 1; N.push(...w.map(x => x / l)); C.push(c); }
    tot += r.length / 3;
  }
  for (const k of n.children || []) walk(k, W);
};
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; for (const r of j.scenes[j.scene || 0].nodes) walk(r, I);
const n = C.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], P[3 * k + q]); hi[q] = Math.max(hi[q], P[3 * k + q]); }
const wx = []; for (let k = 0; k < n; k++) if (C[k] === 3) wx.push(P[3 * k + 2]); console.log('tris', tot, 'caja', lo.map(x => x.toFixed(2)), hi.map(x => x.toFixed(2)), 'ruedas z', Math.min(...wx).toFixed(2), Math.max(...wx).toFixed(2));
// une vertices iguales: pos int16 mm, normal int8, clase
const map = new Map(), V = [], ix = new Uint16Array(n); for (let k = 0; k < n; k++) { const r = [...[0, 1, 2].map(q => Math.round((P[3 * k + q] - (q === 1 ? lo[1] : (lo[q] + hi[q]) / 2)) * 1000)), ...[0, 1, 2].map(q => Math.round(N[3 * k + q] * 127)), C[k]], s = r.join(); let v = map.get(s); if (v == null) { map.set(s, v = V.length); V.push(r); } ix[k] = v; }
const o = Buffer.alloc(8 + V.length * 10 + n * 2); o.writeUInt32LE(V.length, 0); o.writeUInt32LE(n, 4); V.forEach((r, k) => { for (let q = 0; q < 3; q++) o.writeInt16LE(r[q], 8 + k * 10 + q * 2); for (let q = 0; q < 3; q++) o.writeInt8(r[3 + q], 8 + k * 10 + 6 + q); o.writeUInt8(r[6], 8 + k * 10 + 9); }); for (let k = 0; k < n; k++) o.writeUInt16LE(ix[k], 8 + V.length * 10 + k * 2);
fs.writeFileSync('data/sport.bin.gz', zlib.gzipSync(o, { level: 9 })); console.log('vertices', V.length, 'KB', fs.statSync('data/sport.bin.gz').size / 1000);
