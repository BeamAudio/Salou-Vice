// Voz propia en español para los aparatos que no traen ninguna. De letras a fonemas con las reglas del español (acento incluido), y de
// fonemas a sonido con un modelo de garganta: cuerdas vocales con su temblor, aire, cinco resonancias que se deslizan de un sonido
// al siguiente y ruido para eses y efes. Cada persona trae la suya: tono, tamaño de la boca, aire y prisa.
const V = 'aeiouáéíóúü', UNI = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'], DEC = ['', '', 'veinti', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'], CEN = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
export const numero = n => n === 0 ? 'cero' : n <= 20 ? UNI[n] : n < 30 ? 'veinti' + UNI[n - 20] : n < 100 ? DEC[n / 10 | 0] + (n % 10 ? ' y ' + UNI[n % 10] : '') : n === 100 ? 'cien' : n < 1000 ? CEN[n / 100 | 0] + (n % 100 ? ' ' + numero(n % 100) : '') : n < 1e6 ? (n < 2000 ? 'mil' : numero(n / 1000 | 0) + ' mil') + (n % 1000 ? ' ' + numero(n % 1000) : '') : String(n).split('').map(c => numero(+c)).join(' ');
const pela = c => ({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' })[c] || c;
// una palabra: [{ f, t }]; t = tonica
export function fonemas(w) {
  const nucleos = []; for (let i = 0; i < w.length; i++) if (V.includes(w[i])) { if ((w[i] === 'u' || w[i] === 'ü') && /[gq]/.test(w[i - 1] || '') && /[eiéí]/.test(w[i + 1] || '') && w[i] === 'u') continue; const a = nucleos.at(-1), debil = c => c === 'i' || c === 'u' || c === 'ü'; if (a && a.fin === i - 1 && (debil(w[i]) || debil(w[a.fin]))) { a.fin = i; if (debil(w[a.centro])) a.centro = i; } else nucleos.push({ centro: i, fin: i }); }
  let t = nucleos.findIndex(n => { for (let i = n.centro; i <= n.fin; i++) if ('áéíóú'.includes(w[i])) { n.centro = i; return true; } return 'áéíóú'.includes(w[n.centro]); }); if (t < 0) t = nucleos.length - (/[aeiouns]$/.test(w) && !/[aeo]u$/.test(w) && nucleos.length > 1 ? 2 : 1); const ton = nucleos[t]?.centro, centros = new Set(nucleos.map(n => n.centro)), R = [];
  for (let i = 0; i < w.length; i++) {
    const c = w[i], s = w[i + 1] || '', a = w[i - 1] || '', blanda = /[eiéí]/.test(s), entre = a && !/[mnñ]/.test(a); let f = null;
    if (V.includes(c)) { if ((c === 'u') && (a === 'q' || a === 'g' && blanda)) continue; const p = pela(c); f = centros.has(i) ? p : p === 'i' ? 'j' : p === 'u' ? 'w' : p; }
    else if (c === 'c') { if (s === 'h') { f = 'C'; i++; } else f = blanda ? 'Z' : 'k'; } else if (c === 'q' || c === 'k') f = 'k'; else if (c === 'z') f = 'Z'; else if (c === 's') f = 's'; else if (c === 'x') { R.push({ f: 'k', t: false }); f = 's'; }
    else if (c === 'g') f = blanda ? 'x' : entre ? 'G' : 'g'; else if (c === 'j') f = 'x'; else if (c === 'h') continue; else if (c === 'l') { if (s === 'l') { f = 'y'; i++; } else f = 'l'; } else if (c === 'y') f = !s || !V.includes(s) ? 'i' : 'y'; else if (c === 'r') { if (s === 'r') { f = 'R'; i++; } else f = !a || /[nls]/.test(a) ? 'R' : 'r'; }
    else if (c === 'b' || c === 'v') f = entre ? 'B' : 'b'; else if (c === 'd') f = entre && a !== 'l' ? 'D' : 'd'; else if (c === 'w') f = 'w'; else if ('ptfmnñ'.includes(c)) f = c; if (f) R.push({ f, t: i === ton });
  }
  return R;
}
// fonema: [F1, F2, F3, ms, voz, aire, ruido, centro del ruido, ancho, cierre ms, nasal]
const F = {
  a: [730, 1280, 2550, 84, 1], e: [470, 1880, 2580, 78, 1], i: [305, 2240, 2960, 74, 1], o: [480, 910, 2450, 80, 1], u: [330, 760, 2320, 74, 1],
  j: [300, 2120, 2880, 44, .82], w: [325, 740, 2260, 44, .82],
  m: [270, 1050, 2200, 62, .52, 0, 0, 4000, 2000, 0, .75], n: [280, 1580, 2580, 56, .52, 0, 0, 4000, 2000, 0, .72], 'ñ': [280, 2020, 2780, 72, .52, 0, 0, 4000, 2000, 0, .72],
  l: [345, 1450, 2720, 52, .68], y: [315, 2080, 2820, 56, .62, .04], r: [420, 1500, 2420, 26, .42], R: [420, 1360, 2320, 82, .58],
  B: [360, 1020, 2250, 48, .58], D: [360, 1600, 2580, 46, .58], G: [335, 1400, 2320, 48, .58],
  b: [270, 960, 2200, 18, .52, .04, .09, 950, 850, 44], d: [270, 1680, 2620, 18, .52, .04, .11, 3200, 1500, 40], g: [270, 1480, 2300, 20, .52, .05, .10, 1800, 850, 42],
  p: [400, 920, 2200, 16, 0, .16, .12, 950, 950, 58], t: [400, 1680, 2620, 16, 0, .18, .20, 3500, 1800, 54], k: [400, 1580, 2320, 22, 0, .20, .21, 1950, 900, 54],
  f: [380, 1120, 2300, 82, 0, .07, .11, 4400, 3200], Z: [380, 1500, 2580, 82, 0, .06, .13, 4900, 2800], s: [380, 1700, 2620, 86, 0, .04, .28, 4800, 1500],
  x: [450, 1500, 2400, 78, 0, .24, .20, 1750, 1100], C: [300, 1880, 2720, 68, 0, .08, .32, 3400, 1400, 42],
};
// g: { f0, tracto, aire, ritmo, canta }; m: { ritmo, tono (relativo), pregunta, grita, duda, miedo }. Devuelve Float32Array
export function sintetiza(texto, g, m = {}, fs = 22050) {
  const palabras = texto.toLowerCase().replace(/\d+/g, n => ' ' + numero(+n) + ' ').replace(/€/g, ' euros ').replace(/[^a-záéíóúüñ,;\s]/g, ' ').split(/\s+/).filter(Boolean), S = [];
  for (const p of palabras) { const w = p.replace(/[,;]/g, ''); if (w) S.push(...fonemas(w)); if (/[,;]/.test(p)) S.push({ f: '_', ms: 145 }); }
  if (!S.length) return new Float32Array(0);
  const paso = .005, rit = (g.ritmo || 1) * (m.ritmo || 1), T = [];
  const ultV = S.map(s => 'aeiou'.includes(s.f)).lastIndexOf(true); let tonicas = 0;
  const mete = (ms, o) => { const n = Math.max(1, Math.round(ms / 1000 / paso)); for (let i = 0; i < n; i++) T.push({ ...o, u: i / n }); };
  S.forEach((s, i) => {
    if (s.f === '_') return mete(s.ms, { F: null, voz: 0, aire: 0, ruido: 0, nasal: 0 });
    const q = F[s.f]; if (!q) return;
    const [f1, f2, f3, ms, voz = 0, aire = 0, ruido = 0, fc = 3600, bw = 1800, cierre = 0, nasal = 0] = q;
    const vocal = 'aeiou'.includes(s.f), d = ms * (vocal ? (s.t ? 1.3 : .93) * (i === ultV ? 1.52 * (m.duda ? 1.45 : 1) : 1) : 1) / rit;
    if (cierre) mete(cierre / rit, { F: [f1 * .72, f2, f3], voz: 'bdg'.includes(s.f) ? .16 : 0, aire: 0, ruido: 0, nasal: 0 });
    if (s.t) tonicas++;
    mete(d, { F: [f1, f2, f3], voz: voz * (vocal && s.t ? 1.10 : 1), aire, ruido, fc, bw, nasal, ton: s.t ? tonicas : 0, f: s.f });
  });
  mete(70, { F: null, voz: 0, aire: 0, ruido: 0, nasal: 0 });
  // melodia natural con coarticulacion suave y contorno prosodico español
  const N = T.length, total = N * paso, canta = (g.canta || 1) * (m.grita ? 1.42 : 1) * (1 + (m.miedo || 0) * .45);
  let pico = 0, f = [500, 1480, 2500], voz = 0, aire = 0, ruido = 0, nasal = 0; const tr = g.tracto || 1, k = [.24, .21, .21];
  for (let i = 0; i < N; i++) {
    const o = T[i], s = i * paso, queda = total - s;
    pico += ((o.ton ? (o.ton === 1 ? .15 : .10) * canta : 0) - pico) * .068;
    let c = 1 + (m.pregunta ? .01 : .06) - .16 * s / Math.max(.6, total) + pico;
    if (m.pregunta && queda < .38) c += .52 * canta * (1 - queda / .38) ** 1.25;
    else if (!m.pregunta && queda < .34) c -= .16 * (1 - queda / .34) * (m.grita ? .4 : 1);
    if (o.F) for (let j = 0; j < 3; j++) f[j] += (o.F[j] * tr - f[j]) * k[j];
    voz += (o.voz - voz) * .34; aire += ((o.aire || 0) - aire) * .38; ruido += ((o.ruido || 0) - ruido) * .42; nasal += ((o.nasal || 0) - nasal) * .35;
    if (o.f === 'R') voz *= .64 + .36 * Math.cos(o.u * Math.PI * 2 * 2.5);
    o.r = { f0: Math.max(58, g.f0 * (m.tono || 1) * c), f: [...f], voz, aire, ruido, nasal, fc: o.fc || 3600, bw: o.bw || 1800 };
  }
  const H = Math.round(fs * paso), out = new Float32Array(N * H);
  // 5 resonadores vocales en cascada + 1 resonador nasal paralelo + 1 filtro de fricativa
  const R = Array.from({ length: 7 }, () => [0, 0, 0, 0, 0]);
  const pon = (r, fr, bw) => {
    const C = -Math.exp(-2 * Math.PI * bw / fs);
    const B = 2 * Math.exp(-Math.PI * bw / fs) * Math.cos(2 * Math.PI * Math.min(fr, fs * .44) / fs);
    r[2] = C; r[1] = B; r[0] = 1 - B - C;
  };
  const pasa = (r, x) => { const y = r[0] * x + r[1] * r[3] + r[2] * r[4]; r[4] = r[3]; r[3] = y; return y; };
  pon(R[3], 3450 * tr, 310); pon(R[4], 4450 * tr, 420); pon(R[6], 265, 110);
  let fase = 0, jit = 1, shi = 1, vib = 0, tilt1 = 0, tilt2 = 0, lp = 0, pink = 0, dcX = 0, dcY = 0;
  const soplo = .04 + (g.aire || .1) * .36;
  // calidez de inclinacion espectral (mas suave en voces tranquilas, mas brillante si grita)
  const tiltAlpha = m.grita ? .42 : .28;
  // onda glotal LF suave (flujo derivado continuo sin chasquidos metalicos)
  const glota = ph => {
    if (ph < .48) { const u = ph / .48; return Math.sin(Math.PI * u) * (.45 + .55 * u); }
    if (ph < .64) { const u = (ph - .48) / .16; return -1.35 * Math.sin(Math.PI * u) * Math.exp(-1.1 * u); }
    return -.12 * Math.exp(-8 * (ph - .64));
  };
  for (let i = 0; i < N; i++) {
    const a = T[i].r, b = (T[i + 1] || T[i]).r;
    for (let n = 0; n < H; n++) {
      const u = n / H;
      if (n % 10 === 0) {
        pon(R[0], a.f[0] + (b.f[0] - a.f[0]) * u, 95 + a.aire * 115 + a.nasal * 55);
        pon(R[1], a.f[1] + (b.f[1] - a.f[1]) * u, 125 + a.nasal * 45);
        pon(R[2], a.f[2] + (b.f[2] - a.f[2]) * u, 195);
        pon(R[5], a.fc, a.bw);
      }
      vib += 1 / fs;
      const f0 = (a.f0 + (b.f0 - a.f0) * u) * jit * (1 + .0045 * Math.sin(vib * 32) + .003 * Math.sin(vib * 11.5));
      fase += f0 / fs;
      if (fase >= 1) { fase -= 1; jit = 1 + (Math.random() - .5) * (.011 + (m.miedo || 0) * .035); shi = 1 + (Math.random() - .5) * .065; }
      const vz = a.voz + (b.voz - a.voz) * u, ai = a.aire + (b.aire - a.aire) * u, ru = a.ruido + (b.ruido - a.ruido) * u, ns = a.nasal + (b.nasal - a.nasal) * u;
      const white = Math.random() * 2 - 1;
      pink = pink * .72 + white * .28; // ruido rosa calido para aspiracion y aire
      const abre = fase < .64 ? 1 : .28;
      // excitacion glotal filtrada por 2 polos de calidez espectral (quita el zumbido de sintetizador)
      const gRaw = glota(fase) * 1.45 * shi * vz;
      tilt1 += (gRaw - tilt1) * tiltAlpha;
      tilt2 += (tilt1 - tilt2) * (tiltAlpha + .18);
      const exc = tilt2 + pink * (soplo * vz * abre * .28 + ai * .42);
      // tracto vocal en cascada + resonancia nasal calida cuando toca (m/n/ñ)
      let y = exc;
      for (let j = 0; j < 5; j++) y = pasa(R[j], y);
      if (ns > .01) y = y * (1 - ns * .45) + pasa(R[6], exc) * ns * 1.35;
      // fricativas esculpidas suavemente (nunca siseo chirriante)
      const z = pasa(R[5], white * .65 + pink * .35) * ru * .52;
      // eliminador DC + filtro paso-bajo natural (~4.4 kHz)
      const raw = y * 1.15 + z;
      const dc = raw - dcX + .994 * dcY; dcX = raw; dcY = dc;
      lp += (dc - lp) * .56;
      out[i * H + n] = lp;
    }
  }
  // toque sutil de aire/espacio natural (dos reflexiones muy suaves) para evitar sonido seco artificial
  const d1 = Math.round(fs * .013), d2 = Math.round(fs * .023), L = out.length;
  for (let i = L - 1; i >= d2; i--) out[i] += out[i - d1] * .09 + out[i - d2] * .05;
  let mx = 1e-6; for (let i = 0; i < L; i++) { const q = Math.abs(out[i]); if (q > mx) mx = q; }
  const q = .86 / mx, E = Math.min(L / 2, fs * .016);
  for (let i = 0; i < L; i++) out[i] = Math.tanh(out[i] * q * .95) * .84 * Math.min(1, i / E, (L - i) / E);
  return out;
}
