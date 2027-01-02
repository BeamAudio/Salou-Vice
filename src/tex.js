// Texturas procedurales propias
import { b64 } from './bin.js';
import * as THREE from 'three';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const SHOP0 = 14, NSHOP = 8, NL = 36;
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
export function tex(c, aniso = 8) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
function noise(g, w, h, amt) {
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const n = (rnd() - 0.5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
  g.putImageData(d, 0, 0);
}
// fotos incrustadas (CC0: Poly Haven, ambientCG)
const IMGS = () => IMGS.d || (IMGS.d = JSON.parse(document.getElementById('texs').textContent));
// pavimentos dibujados como los de Salou: losa cuadrada clara en las aceras y baldosa ocre y crema en los paseos
const LOSAS = { pave: { adoquin: true, tonos: ['#aeaba5', '#a3a19c', '#b6b2aa', '#9c9a96', '#b0a89d'], junta: '#85827c' }, prom: { n: 4, tonos: ['#c6c0b3', '#bcb6a9', '#cbc5b9', '#b5afa2'], junta: '#77716a', hueco: 3 } };
const dibujadas = {};
function losas(n) {
  if (dibujadas[n]) return dibujadas[n];
  const S = 512, o = LOSAS[n], [c, g] = cv(S), p = S / o.n;
  g.fillStyle = o.junta; g.fillRect(0, 0, S, S);
  const drawStone = (x, y, w, h, col) => {
    g.fillStyle = col; g.fillRect(x, y, w, h);
    // bisel suave de piedra: arista superior/izq iluminada y labio inferior/der en sombra para relieve realista
    g.fillStyle = 'rgba(255,252,244,0.16)'; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
    g.fillStyle = 'rgba(32,28,24,0.22)'; g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
    if (rnd() < 0.35) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(65,58,48,0.08)' : 'rgba(245,240,228,0.07)';
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
    }
  };
  if (o.adoquin) { // adoquin rectangular a matajunta; las piezas que salen por un lado entran por el otro
    const w = S / 8, h = S / 16;
    for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) {
      const col = o.tonos[rnd() * o.tonos.length | 0], x = i * w + (j % 2) * w / 2;
      drawStone(x + 1, j * h + 1, w - 2, h - 2, col);
      if (x + w > S) drawStone(x - S + 1, j * h + 1, w - 2, h - 2, col);
    }
    for (let k = 0; k < 2600; k++) { g.fillStyle = rnd() < .5 ? 'rgba(40,36,32,.14)' : 'rgba(248,244,234,.12)'; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2); }
    noise(g, S, S, 26); return dibujadas[n] = c;
  }
  for (let i = 0; i < o.n; i++) for (let j = 0; j < o.n; j++) {
    const q = o.hueco || 1, x = i * p + q, y = j * p + q, w = p - 2 * q;
    drawStone(x, y, w, w, o.tonos[rnd() * o.tonos.length | 0]);
    g.strokeStyle = 'rgba(55,50,44,0.12)'; g.lineWidth = 1; g.strokeRect(x + 5, y + 5, w - 10, w - 10);
  }
  for (let k = 0; k < 3000; k++) { g.fillStyle = rnd() < .55 ? 'rgba(52,46,38,.12)' : 'rgba(250,246,236,.10)'; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
  noise(g, S, S, 26);
  return dibujadas[n] = c;
}
const load = n => LOSAS[n] ? Promise.resolve(losas(n)) : new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.src = 'data:image/webp;base64,' + b64(IMGS()[n]); });
export function photo(n, aniso = 8) {
  const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  load(n).then(im => { t.image = im; t.needsUpdate = true; }); return t;
}
const initAniso = () => (typeof window !== 'undefined' && window.SV_Q === 0) ? (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 2 : 4) : 4;
function layers(n, cols, count, S, fill, mask) {
  const data = new Uint8Array(S * S * 4 * count).fill(fill), T = new THREE.DataArrayTexture(data, S, S, count);
  T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = initAniso(); T.needsUpdate = true;
  Promise.all([load(n), mask ? load(mask) : null]).then(([im, mk]) => {
    const [, g] = cv(S), q = im.width / cols, r = mk ? mk.width / cols : 0;
    for (let L = 0; L < count; L++) {
      const x = L % cols, y = L / cols | 0, get = (i, w) => { g.save(); g.translate(0, S); g.scale(1, -1); g.drawImage(i, x * w, y * w, w, w, 0, 0, S, S); g.restore(); return g.getImageData(0, 0, S, S).data; };
      const a = get(im, q), o = L * S * S * 4; data.set(a, o); if (mk) { const m = get(mk, r); for (let i = 0; i < m.length; i += 4) data[o + i + 3] = m[i]; }
    }
    T.needsUpdate = true;
  });
  return T;
}
const normData = (px, S, str, flip = false) => {
  const lum = new Float32Array(S * S), out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    const sy = flip ? S - 1 - y : y;
    for (let x = 0; x < S; x++) { const p = (sy * S + x) * 4; lum[y * S + x] = (px[p] * .299 + px[p + 1] * .587 + px[p + 2] * .114) / 255; }
  }
  const at = (x, y) => lum[((y % S + S) % S) * S + ((x % S + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const tl = at(x - 1, y - 1), t = at(x, y - 1), tr = at(x + 1, y - 1), l = at(x - 1, y), r = at(x + 1, y), bl = at(x - 1, y + 1), b = at(x, y + 1), br = at(x + 1, y + 1);
    const gx = (tr + 2 * r + br - tl - 2 * l - bl) * str * .25, gy = (bl + 2 * b + br - tl - 2 * t - tr) * str * .25;
    const il = 1 / Math.hypot(gx, gy, 1), o = (y * S + x) * 4;
    out[o] = (-gx * il * .5 + .5) * 255 + .5 | 0;
    out[o + 1] = (-gy * il * .5 + .5) * 255 + .5 | 0;
    out[o + 2] = (il * .5 + .5) * 255 + .5 | 0;
    out[o + 3] = Math.max(0, Math.min(255, lum[y * S + x] * 255 + .5 | 0));
  }
  return out;
};
const mkNormTex = (data, S, aniso = 4) => {
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = initAniso() === 1 ? 1 : aniso; t.needsUpdate = true; return t;
};
const _normC = new Map();
export function photoNormal(n, strength = 2.8, aniso = 4) {
  const k = n + ':' + strength; if (_normC.has(k)) return _normC.get(k);
  const t = mkNormTex(new Uint8Array([128, 128, 255, 180]), 1, aniso);
  load(n).then(im => {
    const S = Math.min((typeof window !== 'undefined' && window.SV_TEX > 512) ? 1024 : 256, im.width || 256), [, g] = cv(S); // relieve a toda la resolucion de la foto
    g.save(); g.translate(0, S); g.scale(1, -1); g.drawImage(im, 0, 0, S, S); g.restore();
    t.image = { data: normData(g.getImageData(0, 0, S, S).data, S, strength), width: S, height: S };
    t.needsUpdate = true;
  });
  _normC.set(k, t); return t;
}
export function canvasNormal(c, strength = 2.4, aniso = 4) {
  const S = Math.min(256, c.width || 256), [, g] = cv(S);
  g.save(); g.translate(0, S); g.scale(1, -1); g.drawImage(c, 0, 0, S, S); g.restore();
  return mkNormTex(normData(g.getImageData(0, 0, S, S).data, S, strength), S, aniso);
}
function normalArray(n, cols, count, S, strength = 2.8) {
  const stub = new Uint8Array(4 * count);
  for (let i = 0; i < stub.length; i += 4) { stub[i] = 128; stub[i + 1] = 128; stub[i + 2] = 255; stub[i + 3] = 180; }
  const T = new THREE.DataArrayTexture(stub, 1, 1, count);
  T.colorSpace = THREE.NoColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = initAniso(); T.needsUpdate = true;
  let loaded = false;
  T.userData.load = () => {
    if (loaded) return; loaded = true;
    load(n).then(im => {
      const data = new Uint8Array(S * S * 4 * count), [, g] = cv(S), q = im.width / cols;
      for (let L = 0; L < count; L++) {
        const x = L % cols, y = L / cols | 0;
        g.save(); g.translate(0, S); g.scale(1, -1); g.drawImage(im, x * q, y * q, q, q, 0, 0, S, S); g.restore();
        data.set(normData(g.getImageData(0, 0, S, S).data, S, strength), L * S * S * 4);
      }
      T.dispose();
      T.image = { data, width: S, height: S, depth: count };
      T.needsUpdate = true;
    });
  };
  if (typeof window !== 'undefined' && window.SV_Q > 0) T.userData.load();
  return T;
}
export const ground = () => layers('suelo', 3, 6, Math.min(768, window.SV_TEX || 384), 150);
export const groundNormal = () => normalArray('suelo', 3, 6, Math.min(window.SV_TEX > 512 ? 512 : 256, window.SV_TEX || 384), 3.5);
export function paint() {
  const [c, g] = cv(256); g.fillStyle = '#e9e7df'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(90,90,92,.4)'; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 2); }
  noise(g, 256, 256, 30); return tex(c);
}
export function railing() { // tres filas (de abajo arriba): barrotes negros, barrotes blancos, cristal
  const W = 256, [c, g] = cv(W, 3 * W); g.clearRect(0, 0, W, 3 * W);
  for (let k = 0; k < 2; k++) {
    const y = (2 - k) * W;
    g.fillStyle = k ? '#e6e7e4' : '#26292c'; g.fillRect(0, y + 4, W, 13); g.fillRect(0, y + W - 26, W, 9);
    g.fillStyle = k ? 'rgba(255,255,255,0.5)' : 'rgba(130,138,148,0.4)'; g.fillRect(0, y + 4, W, 2);
    for (let x = 12; x < W; x += 28.44) { g.fillStyle = k ? '#e6e7e4' : '#26292c'; g.fillRect(x, y + 6, 5, W - 26); g.fillStyle = k ? 'rgba(255,255,255,0.35)' : 'rgba(110,118,128,0.28)'; g.fillRect(x, y + 6, 1, W - 26); }
  }
  g.fillStyle = 'rgba(150,178,186,.42)'; g.fillRect(0, 10, W, W - 22); g.fillStyle = '#c3c8ca'; g.fillRect(0, 3, W, 12); g.fillRect(0, W - 16, W, 9); g.fillRect(0, 3, 6, W - 12);
  g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, 3, W, 2);
  return tex(c, 8);
}
export function noiseTex() {
  const [c, g] = cv(256); g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) { const v = 150 + rnd() * 105 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 16, 0, 7); g.fill(); }
  noise(g, 256, 256, 80); const t = tex(c, 4); t.colorSpace = THREE.NoColorSpace; return t;
}
export function sign(text, bg = '#fbfaf4', fg = '#123b63') {
  const [c, g] = cv(256, 56);
  g.fillStyle = bg; g.fillRect(0, 0, 256, 56); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(5, 5, 246, 46);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 26; do { g.font = `600 ${s}px sans-serif`; s -= 2; } while (g.measureText(text).width > 232 && s > 10);
  g.fillText(text, 128, 30); const t = tex(c, Math.min(2, initAniso())); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}

// ---- rotulos reales: todos los de una manzana en una sola textura. [texto, letra, fondo, esquinas, normal, tipografia]
const DIB = {
  esgrafiado(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = a; g.lineWidth = w * .035; g.strokeRect(w * .06, w * .06, w * .88, h - w * .12); g.lineWidth = w * .04; for (let y = h * .1; y < h * .9; y += w * .42) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.bezierCurveTo(w / 2 + s * w * .45, y + w * .05, w / 2 + s * w * .42, y + w * .34, w / 2 + s * w * .12, y + w * .26); g.stroke(); g.beginPath(); g.ellipse(w / 2 + s * w * .2, y + w * .12, w * .07, w * .035, s * .7, 0, 7); g.fill(); } g.beginPath(); g.ellipse(w / 2, h * .5, w * .2, w * .3, 0, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.ellipse(w / 2, h * .5, w * .13, w * .22, 0, 0, 7); g.fill(); },
  guirnalda(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = a; g.lineWidth = h * .05; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = w / 2 + s * (w * .1 + i * w * .1); g.beginPath(); g.arc(x, h * (.62 - i * .02), w * .055, 0, 5); g.stroke(); g.beginPath(); g.ellipse(x, h * .4, w * .03, w * .05, s * .6, 0, 7); g.fill(); } g.beginPath(); g.ellipse(w / 2, h * .5, w * .09, h * .36, 0, 0, 7); g.fill(); },
  sol(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.strokeStyle = a; g.lineWidth = w * .06; g.strokeRect(w * .05, h * .05, w * .9, h * .9); g.fillStyle = '#f0b93a'; for (let i = 0; i < 16; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(i * Math.PI / 8); g.beginPath(); g.moveTo(-w * .05, w * .2); g.lineTo(w * .05, w * .2); g.lineTo(0, w * (i % 2 ? .33 : .4)); g.fill(); g.restore(); } g.beginPath(); g.arc(w / 2, h / 2, w * .2, 0, 7); g.fill(); g.fillStyle = a; for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * w * .07, h * .47, w * .022, 0, 7); g.fill(); } g.lineWidth = w * .02; g.beginPath(); g.arc(w / 2, h * .51, w * .08, .4, 2.7); g.stroke(); },
  verge(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.strokeStyle = a; g.lineWidth = w * .06; g.strokeRect(w * .05, w * .05, w * .9, h - w * .1); g.fillStyle = '#e8c15a'; g.beginPath(); g.ellipse(w / 2, h * .46, w * .33, h * .36, 0, 0, 7); g.fill(); g.fillStyle = a; g.beginPath(); g.moveTo(w * .5, h * .2); g.lineTo(w * .76, h * .82); g.lineTo(w * .24, h * .82); g.fill(); g.fillStyle = '#f1d3b4'; g.beginPath(); g.arc(w / 2, h * .28, w * .085, 0, 7); g.fill(); g.beginPath(); g.arc(w * .58, h * .46, w * .055, 0, 7); g.fill(); g.fillStyle = '#c64a4a'; g.fillRect(w * .42, h * .4, w * .16, h * .36); },
  greca(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.strokeStyle = a; g.lineWidth = h * .09; g.strokeRect(0, h * .08, w, h * .84); const p = h; for (let x = p * .1; x < w; x += p) { g.beginPath(); g.moveTo(x, h * .75); g.lineTo(x + p * .4, h * .25); g.lineTo(x + p * .8, h * .75); g.stroke(); g.beginPath(); g.arc(x + p * .4, h * .62, h * .08, 0, 7); g.stroke(); } },
  info(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = a; g.textAlign = 'center'; g.font = `italic 700 ${w * .9}px serif`; g.fillText('i', w / 2, h * .42); g.font = `700 ${w * .17}px sans-serif`; g.fillText('TURISME', w / 2, h * .62); g.fillText('SALOU', w / 2, h * .74); },
  placa(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = a; for (let i = 0; i < 6; i++) g.fillRect(w * .15, h * (.15 + i * .13), w * (i ? .7 - (i % 3) * .1 : .5), h * .04); },
  escut(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = a; g.lineWidth = w * .05; g.beginPath(); g.moveTo(w * .25, h * .15); g.lineTo(w * .75, h * .15); g.lineTo(w * .75, h * .55); g.quadraticCurveTo(w * .72, h * .8, w / 2, h * .9); g.quadraticCurveTo(w * .28, h * .8, w * .25, h * .55); g.closePath(); g.stroke(); g.fillRect(w * .46, h * .25, w * .08, h * .5); g.fillRect(w * .33, h * .38, w * .34, h * .07); },
  pendon(g, w, h, a, b) { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = a; g.textAlign = 'center'; g.save(); g.translate(w * .62, h / 2); g.rotate(-Math.PI / 2); g.font = `800 ${w * .42}px sans-serif`; g.fillText('TORRE VELLA', 0, 0, h * .86); g.restore(); g.fillStyle = '#f2b632'; g.fillRect(0, h * .94, w, h * .06); },
};
export function* rotulos(l, px = 40, toca = () => false) {
  const W = 1024, H_MAX = px <= 28 ? 512 : 1024;
  const pack = s => {
    const it = l.map((r, i) => { const [a, b, , d] = r[3], w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), k = Math.min(px * (h > 1.2 ? .55 : 1.0), 240 / w, 96 / h) * s; return { i, w: Math.max(8, w * k | 0), h: Math.max(8, h * k | 0) }; });
    it.sort((a, b) => b.h - a.h); let x = 0, y = 0, rh = 0; for (const t of it) { if (x + t.w + 2 > W) { x = 0; y += rh + 2; rh = 0; } t.x = x; t.y = y; x += t.w + 2; rh = Math.max(rh, t.h); }
    return { it, H: Math.max(16, y + rh + 1) };
  };
  let sc = 1, pk = pack(sc);
  for (let tries = 0; pk.H > H_MAX && tries < 4; tries++) { sc *= Math.max(.45, Math.sqrt(H_MAX / pk.H) * .94); pk = pack(sc); }
  const it = pk.it, H = Math.min(H_MAX, pk.H), [c, g] = cv(W, H), uv = [];
  for (const t of it) {
    const [s, fg, bg, , , f] = l[t.i]; g.save(); g.beginPath(); g.rect(t.x, t.y, t.w, t.h); g.clip(); g.translate(t.x, t.y);
    if (s[0] === '§') DIB[s.slice(1)](g, t.w, t.h, fg, bg);
    else {
      g.fillStyle = bg; g.fillRect(0, 0, t.w, t.h);
      const gr = g.createLinearGradient(0, 0, 0, t.h); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.18)');
      g.fillStyle = gr; g.fillRect(0, 0, t.w, t.h);
      const sty = t.i % 6;
      if (sty === 1 && t.h > 14) { g.strokeStyle = fg; g.globalAlpha = .62; g.lineWidth = Math.max(1.5, t.h * .08); g.strokeRect(g.lineWidth, g.lineWidth, t.w - g.lineWidth * 2, t.h - g.lineWidth * 2); g.globalAlpha = 1; }
      else if (sty === 2 && t.h > 14) { g.fillStyle = fg; g.globalAlpha = .85; g.fillRect(0, 0, t.w, Math.max(2, t.h * .1)); g.fillRect(0, t.h - Math.max(2, t.h * .1), t.w, Math.max(2, t.h * .1)); g.globalAlpha = 1; }
      else if (sty === 3 && t.w > 32) { const bw_ = Math.min(t.h * .7, t.w * .14); g.fillStyle = fg; g.globalAlpha = .24; g.fillRect(0, 0, bw_, t.h); g.fillRect(t.w - bw_, 0, bw_, t.h); g.globalAlpha = 1; }
      else if (sty === 4 && t.h > 14) { g.strokeStyle = fg; g.globalAlpha = .38; g.lineWidth = 1.5; g.strokeRect(3, 3, t.w - 6, t.h - 6); g.globalAlpha = 1; }
      else if (sty === 5 && t.w > 40) { g.fillStyle = fg; g.globalAlpha = .2; g.fillRect(t.w * .06, t.h * .16, t.w * .88, 2); g.fillRect(t.w * .06, t.h * .84 - 2, t.w * .88, 2); g.globalAlpha = 1; }
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let z = t.h * (sty === 1 || sty === 2 ? .64 : .72);
      // el ancho del texto crece en proporcion al cuerpo: se mide una vez y se escala (medir en bucle costaba decimas)
      const fuente = z => (f || '700 $px sans-serif').replace('$', z.toFixed(1)); g.font = fuente(z);
      const ancho = g.measureText(s).width; if (ancho > t.w * .88) g.font = fuente(Math.max(5, z * t.w * .88 / ancho));
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(s, t.w / 2 + .5, t.h * .54 + 1.5); g.fillStyle = fg; g.fillText(s, t.w / 2, t.h * .54);
    }
    g.restore(); uv[t.i] = [(t.x + .5) / W, 1 - (t.y + t.h - .5) / H, (t.x + t.w - .5) / W, 1 - (t.y + .5) / H];
    if (toca()) yield;
  }
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = initAniso(); return { T, uv };
}
// hueco de cada capa de fachada [x, y, ancho, alto] en metros y su profundidad, para darle relieve real
export const HUECOS = (() => {
  const s = [[.12, 0, 2.96, 2.32]], t = { 0: [[1.02, .85, 1.16, 1.3]], 1: [[.42, 0, 1, 2.2], [1.95, .95, .95, 1.15]], 2: [[.4, 0, 2.4, 2.28]], 3: [[.55, 0, 2.1, 2.5]], 4: [[.1, 0, 3, 2.42]], 5: [[0, 0, 3.2, 2.44]], 6: [[1.05, 0, 1.1, 2.4]], 7: [[.95, 0, 1.3, 2.45]], 8: [[.9, 1.5, 1.4, .6]], 9: [[.3, 0, 2.6, 2.6]], 10: [[.4, .7, 1, 1.7], [1.8, .7, 1, 1.7]], 13: [[1.3, 1.1, .6, .75]], 14: s, 15: s, 16: s, 17: s, 18: s, 19: s, 20: s, 21: s, 31: s, 22: [[.95, .85, 1.3, 1.3]], 23: [[.55, .9, .72, 1.15], [1.95, .9, .72, 1.15]], 24: [[.35, .9, 1.05, 1.3], [1.8, .9, 1.05, 1.3]], 25: [[.3, .9, 1.6, 1.3]], 26: [[1.05, 0, 1.1, 2.3]], 27: [[.12, 0, 2.96, 2.5]], 28: [[1.05, .8, 1.1, 1.75]], 29: [[.3, 0, 2.6, 2.3]] }, d = { 4: .34, 5: .14, 8: .08, 9: .1, 27: .4, 29: .16 }, r = [];
  for (let i = 0; i < NL; i++) for (let k = 0; k < 2; k++) { const q = (t[i] || [])[k]; r.push(q ? new THREE.Vector4(q[0] / 3.2, q[1] / 3, (q[0] + q[2]) / 3.2, (q[1] + q[3]) / 3) : new THREE.Vector4(2, 2, 2, 2)); }
  return { r, d: Array.from({ length: NL }, (_, i) => d[i] || .22) };
})();
// ---- fachadas: capa = 1 vano (3,2 m) x 1 planta (3 m). alfa: 255 tintable, 128 color fijo, 0 cristal
export const facades = (S = 384) => layers('fac', 6, NL, Math.min(512, S), 200, 'facm');
export const facadesNormal = (S = 384) => normalArray('fac', 6, NL, Math.min(256, S), 3.4);
export function glow(inner = 'rgba(255,236,190,1)') {
  const [c, g] = cv(64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(.35, 'rgba(255,205,120,.45)'); gr.addColorStop(1, 'rgba(255,190,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// hormigon encofrado: un cuadro de 4 x 4 m con juntas de tablero cada 2 m, taladros y escorrentias
export function hormigon() {
  const S = 512, [c, g] = cv(S);
  g.fillStyle = '#a7a399'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 320; i++) { const x = rnd() * S, y = rnd() * S, r = 5 + rnd() * 48; g.fillStyle = `rgba(${rnd() < .5 ? '76,72,64' : '210,204,192'},${.04 + rnd() * .08})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  for (let i = 0; i < 95; i++) { const x = rnd() * S, y = rnd() * S, l = 45 + rnd() * 220, gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(56,50,42,.28)'); gr.addColorStop(1, 'rgba(56,50,42,0)'); g.fillStyle = gr; g.fillRect(x, y, 1.5 + rnd() * 7, l); }
  for (let i = 0; i < 3800; i++) { g.fillStyle = rnd() < .5 ? 'rgba(42,38,34,.14)' : 'rgba(240,236,226,.11)'; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2); }
  g.fillStyle = 'rgba(48,45,38,.52)'; for (let x = 0; x < S; x += S / 2) { g.fillRect(x, 0, 3, S); g.fillStyle = 'rgba(230,225,214,.18)'; g.fillRect(x + 3, 0, 2, S); g.fillStyle = 'rgba(48,45,38,.52)'; }
  for (let y = 0; y < S; y += S / 4) { g.fillRect(0, y, S, 2); g.fillStyle = 'rgba(230,225,214,.16)'; g.fillRect(0, y + 2, S, 2); g.fillStyle = 'rgba(48,45,38,.52)'; }
  for (let x = S / 8; x < S; x += S / 4) for (let y = S / 8; y < S; y += S / 4) { g.fillStyle = 'rgba(130,124,114,.35)'; g.beginPath(); g.arc(x, y, 6.2, 0, 7); g.fill(); g.fillStyle = 'rgba(34,32,28,.62)'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); }
  noise(g, S, S, 26);
  const t = tex(c); t.userData.norm = canvasNormal(c, 3.0); return t;
}
// hierba rala mediterranea para los taludes (4 x 4 m)
export function cesped() {
  const S = 512, [c, g] = cv(S);
  g.fillStyle = '#757242'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 480; i++) { g.fillStyle = `rgba(${['138,120,76', '82,96,46', '108,114,56', '162,146,100', '64,74,38'][i % 5]},.32)`; g.beginPath(); g.arc(rnd() * S, rnd() * S, 4 + rnd() * 32, 0, 7); g.fill(); }
  g.lineWidth = 1.4; for (let i = 0; i < 6400; i++) { const x = rnd() * S, y = rnd() * S; g.strokeStyle = ['#4a5b26', '#848648', '#ab9b60', '#607032', '#3c4a20'][i % 5]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 7 - 3.5, y - 3 - rnd() * 11); g.stroke(); }
  noise(g, S, S, 32);
  const t = tex(c); t.userData.norm = canvasNormal(c, 2.6); return t;
}
// tierra mediterranea seca sin costuras: arcilla ocre, polvo compactado, grietas finas y gravilla caliza con mapa de normales propio
let _tierraCv = null;
function dibujaTierra() {
  if (_tierraCv) return _tierraCv;
  const S = 512, [c, g] = cv(S);
  g.fillStyle = '#9c7c57'; g.fillRect(0, 0, S, S);
  const wrapArc = (x, y, rx, ry, rot, col) => {
    g.fillStyle = col;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox + rx < -4 || x + ox - rx > S + 4 || y + oy + ry < -4 || y + oy - ry > S + 4) continue;
      g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, rot, 0, Math.PI * 2); g.fill();
    }
  };
  // manchas amplias de tierra humeda/seca y arena ocre
  const tonos = ['124,94,62', '174,142,102', '142,104,68', '104,80,54', '186,158,118', '132,108,78'];
  for (let i = 0; i < 420; i++) wrapArc(rnd() * S, rnd() * S, 10 + rnd() * 44, 7 + rnd() * 34, rnd() * 3.14, `rgba(${tonos[i % tonos.length]},${(.10 + rnd() * .16).toFixed(2)})`);
  // surcos suaves y grietas finas de tierra seca
  g.lineWidth = 1.2;
  for (let i = 0; i < 110; i++) {
    let x = rnd() * S, y = rnd() * S, a = rnd() * 6.28;
    g.strokeStyle = `rgba(68,48,30,${(.16 + rnd() * .20).toFixed(2)})`;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { a += (rnd() - .5) * .9; x += Math.cos(a) * (6 + rnd() * 14); y += Math.sin(a) * (6 + rnd() * 14); g.lineTo(x, y); }
    g.stroke();
  }
  // piedrecillas calizas y terrones con sombra de contacto para dar volumen real en el mapa de normales
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * S, y = rnd() * S, r = 1.1 + rnd() * (rnd() < .14 ? 5.2 : 2.6), ry = r * (.55 + rnd() * .45), rot = rnd() * 3.14;
    wrapArc(x + .9, y + 1.1, r * 1.08, ry * 1.08, rot, 'rgba(46,34,22,0.34)');
    const cl = rnd();
    const col = cl < .32 ? '#cbbca2' : cl < .62 ? '#b49a76' : cl < .84 ? '#8a6c4c' : '#6c543c';
    wrapArc(x, y, r, ry, rot, col);
  }
  // grano fino de arena y polvo
  for (let i = 0; i < 6500; i++) {
    g.fillStyle = rnd() < .52 ? 'rgba(54,40,26,.22)' : 'rgba(224,205,172,.20)';
    g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 1.8, 1 + rnd() * 1.8);
  }
  noise(g, S, S, 24);
  return (_tierraCv = c);
}
export function tierra(aniso = 8) { return tex(dibujaTierra(), aniso); }
export function tierraNormal(strength = 3.4, aniso = 8) {
  const k = 'tierra:' + strength;
  if (_normC.has(k)) return _normC.get(k);
  const c = dibujaTierra(), S = 512, [, g] = cv(S);
  g.save(); g.translate(0, S); g.scale(1, -1); g.drawImage(c, 0, 0, S, S); g.restore();
  const t = mkNormTex(normData(g.getImageData(0, 0, S, S).data, S, strength), S, aniso);
  _normC.set(k, t);
  return t;
}
