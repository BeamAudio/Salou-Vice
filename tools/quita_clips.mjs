// Quita de data/people.bin.gz las animaciones grabadas: las posturas se calculan (src/fisica/posturas.js)
import fs from 'node:fs'; import zlib from 'node:zlib';
const F = 'data/people.bin.gz', raw = zlib.gunzipSync(fs.readFileSync(F)), n = raw.readUInt32LE(0), meta = JSON.parse(raw.subarray(4, 4 + n)), datos = raw.subarray(4 + n);
const CAMPOS = ['p', 'n', 'u', 'j', 'w', 'x', 'xl', 'm'], B = []; for (const q of meta.people) for (const k of CAMPOS) if (q[k] !== undefined) B.push({ q, k, o: q[k] });
B.sort((a, b) => a.o - b.o); B.forEach((b, i) => { b.fin = B[i + 1]?.o ?? datos.length; });
const sale = []; let o = 0; for (const b of B) { if (b.k === 'm') { delete b.q.m; delete b.q.info; continue; } const d = datos.subarray(b.o, b.fin); b.q[b.k] = o; sale.push(d); o += d.length; }
delete meta.clips; const head = Buffer.from(JSON.stringify(meta)), h4 = Buffer.alloc(4 + head.length + (4 - head.length % 4) % 4, 32); h4.writeUInt32LE(h4.length - 4, 0); head.copy(h4, 4);
fs.writeFileSync(F, zlib.gzipSync(Buffer.concat([h4, ...sale]), { level: 9 })); console.log(raw.length, '->', h4.length + o);
