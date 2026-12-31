// Datos incrustados en la pagina en base91: ocupa un 8 % menos que base64 y no usa comillas, '\' ni '<'
const AB = []; for (let c = 33; c < 127; c++) if (c !== 34 && c !== 60 && c !== 92) AB.push(c);
const T = new Uint8Array(128).fill(255); AB.forEach((c, i) => { T[c] = i; });
export function bytes(s) {
  const o = new Uint8Array(Math.ceil(s.length * 7 / 8)); let v = -1, b = 0, n = 0, p = 0;
  for (let i = 0; i < s.length; i++) {
    const d = T[s.charCodeAt(i) & 127]; if (d === 255) continue;
    if (v < 0) v = d; else { v += d * 91; b |= v << n; n += (v & 8191) > 88 ? 13 : 14; do { o[p++] = b & 255; b >>>= 8; n -= 8; } while (n > 7); v = -1; }
  }
  if (v > -1) o[p++] = (b | v << n) & 255;
  return o.subarray(0, p);
}
export function b64(s) { const u = bytes(s); let r = ''; for (let i = 0; i < u.length; i += 0x8000) r += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(r); }
