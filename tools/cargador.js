// Cargador del archivo compacto: descomprime el paquete xz, rellena los datos como en dist/index.html y arranca el juego.
import { XzReadableStream } from 'xz-decompress';

const AB = []; for (let c = 33; c < 127; c++) if (c !== 34 && c !== 60 && c !== 92) AB.push(c);
const VAL = new Int16Array(128).fill(-1); AB.forEach((c, i) => { VAL[c] = i; });
function lee(s) {
  const out = new Uint8Array(s.length); let b = 0, n = 0, v = -1, k = 0;
  for (let i = 0; i < s.length; i++) {
    const d = VAL[s.charCodeAt(i)]; if (d < 0) continue;
    if (v < 0) { v = d; continue; }
    v += d * 91; b |= v << n; n += (v & 8191) > 88 ? 13 : 14;
    do { out[k++] = b; b >>>= 8; n -= 8; } while (n > 7);
    v = -1;
  }
  if (v >= 0) out[k++] = b | v << n;
  return out.subarray(0, k);
}
function escribe(a) { // la misma codificacion que tools/b91.mjs
  const out = new Uint8Array(Math.ceil(a.length * 16 / 13) + 2); let b = 0, n = 0, k = 0;
  for (let i = 0; i < a.length; i++) {
    b |= a[i] << n; n += 8;
    if (n > 13) { let v = b & 8191; if (v > 88) { b >>>= 13; n -= 13; } else { v = b & 16383; b >>>= 14; n -= 14; } out[k++] = AB[v % 91]; out[k++] = AB[v / 91 | 0]; }
  }
  if (n) { out[k++] = AB[b % 91]; if (n > 7 || b > 90) out[k++] = AB[b / 91 | 0]; }
  return new TextDecoder().decode(out.subarray(0, k));
}
const CRC = new Uint32Array(256).map((_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function gzip0(a) { // gzip sin comprimir (bloques "stored"): el juego lo lee igual que antes
  const nb = Math.max(1, Math.ceil(a.length / 65535)), out = new Uint8Array(10 + a.length + 5 * nb + 8); out.set([31, 139, 8, 0, 0, 0, 0, 0, 0, 255]); let k = 10;
  for (let i = 0; i < nb; i++) { const t = a.subarray(i * 65535, (i + 1) * 65535), l = t.length; out.set([i === nb - 1 ? 1 : 0, l & 255, l >> 8, ~l & 255, ~l >> 8 & 255], k); out.set(t, k + 5); k += 5 + l; }
  let c = -1; for (let i = 0; i < a.length; i++) c = CRC[(c ^ a[i]) & 255] ^ (c >>> 8); c = ~c >>> 0;
  for (const v of [c, a.length]) for (let s = 0; s < 32; s += 8) out[k++] = v >>> s;
  return out;
}
(async () => {
  const aviso = document.getElementById('loading'); aviso.textContent = 'Descomprimiendo…';
  await new Promise(ok => setTimeout(ok, 60)); // que se pinte la pantalla de carga antes de trabajar
  const caja = document.getElementById('paquete');
  const texto = caja.textContent, esperado = +caja.dataset.n;
  if (esperado && texto.length !== esperado) throw new Error('el archivo está incompleto (' + Math.round(texto.length / esperado * 100) + ' %): vuelve a descargarlo');
  if (typeof WebAssembly !== 'object') throw new Error('este navegador no permite WebAssembly: ábrelo en Chrome');
  const xz = lee(texto); caja.remove();
  const todo = new Uint8Array(await new Response(new XzReadableStream(new Blob([xz]).stream())).arrayBuffer());
  const n = new DataView(todo.buffer).getUint32(0, true), indice = JSON.parse(new TextDecoder().decode(todo.subarray(4, 4 + n)));
  let k = 4 + n, codigo = ''; const grupos = {};
  for (const [tipo, id, nombre, len] of indice) {
    const d = todo.subarray(k, k + len); k += len;
    if (tipo === 'gz') document.getElementById(id).textContent = escribe(gzip0(d));
    else if (tipo === 'img') (grupos[id] ||= {})[nombre] = escribe(d);
    else codigo = new TextDecoder().decode(d);
  }
  for (const id in grupos) document.getElementById(id).textContent = JSON.stringify(grupos[id]);
  aviso.textContent = 'Construyendo la ciudad…'; await new Promise(ok => setTimeout(ok, 60));
  const s = document.createElement('script'); s.textContent = codigo; document.body.appendChild(s);
})().catch(e => { window.onerror('no se pudo descomprimir (' + e.message + ')'); });
