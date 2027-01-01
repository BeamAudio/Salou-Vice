// Comisarias, Port Halley y Club Nautic sobre su planta real (catastro/LiDAR) y la ortofoto del ICGC.
// De sus fachadas no hay fotos libres de calle: el reparto de huecos es una interpretacion, no una copia.
import { LISO, LAMA, SILLAR } from './obra.js';
import { ShapeUtils, Vector2 } from 'three';

const fila = (n, u0, u1, h) => Array.from({ length: n }, (_, i) => ({ ...h, u: u0 + (u1 - u0) * (n === 1 ? .5 : i / (n - 1)) }));

// huella del mundo a muros con ventanas por plantas; "como(L, frente)" da los huecos de cada muro
function volumen(b, o, F, pts, y0, alto, c, techo, como, k = LISO) {
  const P = pts.map(([x, z]) => [(x - o[0]) * F[1] - (z - o[1]) * F[0], (x - o[0]) * F[0] + (z - o[1]) * F[1]]);
  if (P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0) P.reverse();
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .3) return; b.muro(p[0], p[1], q[0], q[1], y0, alto, { c, k, h: L > 2.4 && como ? como(L, (q[0] - p[0]) / L > .7) : [] }); const f = b.marco(p[0], p[1], q[0], q[1]); b.bloque(f, 0, L, alto, alto + .5, -.22, .06, techo[1]); });
  for (const t of ShapeUtils.triangulateShape(P.map(p => new Vector2(p[0], p[1])), [])) b.cara(t.map(i => [P[i][0], alto, P[i][1]]), techo[0]), b.cara(t.map(i => [P[i][0], alto, P[i][1]]).reverse(), techo[0]);
}
const bandas = (plantas, h, y, al, m = '#3a3f46', hueco = .8) => L => Array.from({ length: plantas }, (_, p) => ({ u: L / 2, y: y + p * h, w: Math.max(1, L - hueco * 2), h: al, k: 'g', m, tr: 0, al: 0, nv: Math.max(2, Math.round(L / 1.6)) }));
const bandera = (b, x, z, cols) => { b.tubo(x, z, .05, .04, 0, 7.5, '#dfe2e4', LISO, 8); cols.forEach((c, i) => { const h = 1.1 / cols.length; b.cara([[x, 6.2 + i * h, z], [x + 1.6, 6.2 + i * h, z], [x + 1.6, 6.2 + (i + 1) * h, z], [x, 6.2 + (i + 1) * h, z]], c); b.cara([[x + 1.6, 6.2 + i * h, z], [x, 6.2 + i * h, z], [x, 6.2 + (i + 1) * h, z], [x + 1.6, 6.2 + (i + 1) * h, z]], c); }); };
const SENYERA = ['#f2c12e', '#c8202a', '#f2c12e', '#c8202a', '#f2c12e', '#c8202a', '#f2c12e', '#c8202a', '#f2c12e'], ROJIGUALDA = ['#c8202a', '#f2c12e', '#f2c12e', '#c8202a'];
const entrada = (b, c, ancho = 4.4) => { const f = b.marco(-ancho / 2, .02, ancho / 2, .02); b.bloque(f, 0, ancho, 0, 3, .02, .14, '#22262c'); for (let i = 0; i < 4; i++) b.bloque(f, .2 + i * (ancho - .4) / 4 + .05, .2 + (i + 1) * (ancho - .4) / 4 - .05, .08, 2.75, .14, .17, '#9fb6c2'); b.caja(-ancho / 2 - .8, ancho / 2 + .8, 3.05, 3.35, 0, 2.6, c, false); for (const s of [-1, 1]) b.tubo(s * (ancho / 2 + .5), 2.3, .09, .09, 0, 3.05, '#d4d8da', LISO, 8); b.caja(-ancho / 2 - .8, ancho / 2 + .8, -.5, .03, 0, 3, '#b9b4a8'); };

export const POLI_SALOU = { o: [-541.2, -507.4], F: [.773, .634] }, MOSSOS = { o: [825.5, -1889], F: [1, 0] }, CINE = { o: [896.6, -2172.5], F: [-.878, -.478] }, BOLERA = { o: [918.1, -2198], F: [-1, 0] }, NAUTIC = { o: [-736, 181], F: [0, 1] };
// punto de entrada delante de un edificio: x a la derecha del que mira, z hacia la calle
export const delante = (q, d = 1.6) => ({ x: q.o[0] + q.F[0] * d, z: q.o[1] + q.F[1] * d, h: Math.atan2(-q.F[0], -q.F[1]), pared: { x: q.o[0], z: q.o[1] } });

export const SITIOS = [
  { n: 'Policia Local de Salou', b: [24414, 55925], ...POLI_SALOU, h: 11, libre: [[0, 5, 7]], f(b) {
    const L = [[-548.25, -516.25], [-553, -511], [-555, -508.5], [-554.5, -508.25], [-559.25, -502.5], [-551, -495.5], [-531.5, -519.25], [-526.5, -515.25], [-522.5, -520.25], [-535.75, -531.25], [-540.25, -525.75], [-536.25, -522.5], [-544.25, -513]];
    volumen(b, this.o, this.F, L, -.6, 7.4, '#e8dfcd', ['#cfc8ba', '#f1ece0'], (l, fr) => bandas(2, 3.6, 1, 1.5)(l).filter(h => !(fr && l > 20 && h.y < 2)).concat(fr && l > 20 ? [{ u: l * .2, y: 1, w: l * .26, h: 1.5, k: 'g', m: '#3a3f46', tr: 0, al: 0 }, { u: l * .8, y: 1, w: l * .26, h: 1.5, k: 'g', m: '#3a3f46', tr: 0, al: 0 }] : []));
    volumen(b, this.o, this.F, [[-548.25, -516.25], [-544.25, -513], [-536.25, -522.5], [-540.25, -525.75]], 7.4, 10.6, '#d9cdb6', ['#bdb6a8', '#efe9dc'], bandas(1, 3, 8.2, 1.3));
    const f = b.marco(-14, .05, 14, .05); b.bloque(f, 0, 28, 3.55, 4.25, 0, .1, '#14439a'); b.texto(f, 14, 3.6, 8.5, .6, 'POLICIA LOCAL', '#ffffff', '#14439a', .14, '800 $px sans-serif'); entrada(b, '#14439a');
    bandera(b, 7, 4.4, SENYERA); bandera(b, 9.4, 4.4, ROJIGUALDA); bandera(b, 11.8, 4.4, ['#1f5fb0', '#f2f2ee']); // mastiles
    for (const x of [-9, -6]) { b.caja(x - .9, x + .9, 0, .55, 3.2, 4.2, '#c9bfae'); b.caja(x - .8, x + .8, .5, 1, 3.3, 4.1, '#4f7a3a'); }
  } },
  { n: "Mossos d'Esquadra Salou - Vila-seca", b: [22235, 58027], ...MOSSOS, h: 10, libre: [[0, 6, 9]], f(b) {
    const g = '#d7dadc', o = '#2b323c';
    volumen(b, this.o, this.F, [[814.75, -1912.75], [815, -1864.75], [825.5, -1864.75], [825.25, -1912.75]], -.8, 8.6, g, ['#9a9ea2', '#c3c7ca'], (l, fr) => bandas(2, 3.7, 1.2, 1.45, o, .5)(l).filter(h => !(fr && h.y < 2)).concat(fr ? [{ u: l * .2, y: 1.2, w: l * .34, h: 1.45, k: 'g', m: o, tr: 0, al: 0 }, { u: l * .8, y: 1.2, w: l * .34, h: 1.45, k: 'g', m: o, tr: 0, al: 0 }] : []), LAMA);
    volumen(b, this.o, this.F, [[804.25, -1920.25], [804.5, -1864.75], [815, -1864.75], [814.75, -1920.25]], -.8, 4.1, '#b9bec2', ['#8d9195', '#c3c7ca'], bandas(1, 3, 1.4, 1.1, o));
    const f = b.marco(-24, .05, 24, .05); b.bloque(f, 0, 48, 3.5, 4.2, 0, .12, '#14234f'); b.bloque(f, 0, 48, 3.36, 3.5, 0, .13, '#c8202a'); b.texto(f, 24, 3.56, 9.5, .58, "MOSSOS D'ESQUADRA", '#ffffff', '#14234f', .16, '800 $px sans-serif'); entrada(b, '#14234f', 5);
    for (let i = 0; i < 12; i++) b.caja(-20 + i * 3.4, -18 + i * 3.4, 8.7, 9.5, -8.5, -6.9, '#1d2a44'); // placas solares de la cubierta
    bandera(b, 6.5, 4, SENYERA); bandera(b, 9, 4, ROJIGUALDA);
    for (const s of [-1, 1]) { const z0 = s < 0 ? -24.5 : 24.5; for (let i = 0; i < 9; i++) b.caja(z0 + s * i * 2.6 - .06, z0 + s * i * 2.6 + .06, -.4, 2.3, -.1, .02, '#3d444c'); b.caja(Math.min(z0, z0 + s * 21), Math.max(z0, z0 + s * 21), -.5, .7, -.14, .06, '#c3c7ca'); for (const y of [1.2, 1.7, 2.2]) b.caja(Math.min(z0, z0 + s * 21), Math.max(z0, z0 + s * 21), y, y + .05, -.06, 0, '#3d444c'); }
  } },
  { n: 'Ocine Port Halley', b: [22038, 58019], ...CINE, h: 17, libre: [[0, 7, 12]], f(b) { // caja ciega de paneles, con la entrada acristalada a la rotonda del aparcamiento
    volumen(b, this.o, this.F, [[906, -2183.75], [906.25, -2170.75], [925.25, -2171.25], [928.25, -2171.5], [928.75, -2157.5], [963, -2158.5], [961.75, -2202.5], [939.75, -2202], [939.75, -2221.75], [926.75, -2221.5], [928, -2185]], -3, 15, '#dedfdc', ['#c6c8c6', '#eceded'], null);
    volumen(b, this.o, this.F, [[902.75, -2183.75], [890.5, -2161.25], [911, -2151.5], [915, -2151.5], [914.5, -2168], [925.5, -2168.25], [925.25, -2171.25], [906.25, -2170.75], [906, -2183.75]], -2, 8.4, '#3a3d42', ['#a9abab', '#55585e'], (l, fr) => fr && l > 20 ? [{ u: l / 2, y: 0, w: 17, h: 4.3, k: 'g', m: '#1a1c20', tr: 0, nv: 10 }] : []);
    const f = b.marco(-11, .05, 11, .05); b.bloque(f, 1.5, 20.5, 4.6, 7.9, 0, .45, '#111216'); b.texto(f, 11, 5, 11, 2.5, 'OCINE', '#ffc62e', '#111216', .5, '900 $px sans-serif'); b.caja(-9.5, 9.5, 4.3, 4.6, 0, 3.4, '#b3202a', false); for (const x of [-8.5, -3, 3, 8.5]) b.tubo(x, 3, .12, .12, -.5, 4.3, '#c9ccd0', LISO, 10);
    ['EL FARO', 'NOCHE', 'TORMENTA', 'LA VUELTA'].forEach((t, i) => { const u = [2.2, 4, 17.9, 19.7][i]; b.bloque(f, u - .75, u + .75, .8, 3.2, .05, .16, '#c99a3c'); b.texto(f, u, .95, 1.25, 2.05, t, '#ffe9b8', ['#1c4d6b', '#5a1e63', '#7a3a12', '#2f5f3a'][i], .2, '800 $px sans-serif'); });
  } },
  { n: 'Bolera Port Halley', b: [58014], ...BOLERA, h: 9, libre: [[0, 5, 9]], f(b) {
    volumen(b, this.o, this.F, [[961.25, -2222.5], [952.25, -2222.25], [951.75, -2238.75], [943.75, -2238.5], [943.25, -2251.5], [951.25, -2251.75], [950.5, -2273], [917.75, -2211.5], [918.5, -2184.75], [928, -2185], [926.75, -2221.5]], -2, 7.6, '#d5d6d3', ['#b9bbba', '#e6e7e5'], null);
    const f = b.marco(-12, .05, 12, .05); b.bloque(f, 0, 24, 0, 7.6, 0, .12, '#2a1b5e'); b.bloque(f, 2, 22, 4.4, 6.9, .12, .5, '#14102e'); b.texto(f, 12, 4.7, 15, 1.9, 'BOLERA', '#ff4d94', '#14102e', .54, '900 $px sans-serif'); entrada(b, '#ff3d81', 5);
    for (const s of [-1, 1]) { const x = s * 8.4; b.giro(x, 1.1, [[0, 0], [.38, 0], [.62, .8], [.72, 1.5], [.6, 2.2], [.34, 2.8], [.3, 3.1], [.4, 3.5], [.36, 3.9], [0, 4.2]], (i, j) => j === 5 ? '#d4202c' : '#f6f4ee', 18); } b.giro(-6.6, 1.5, [[0, 0], [.5, .15], [.75, .75], [.5, 1.35], [0, 1.5]], '#2456d8', 18);
  } },
  { n: 'Centre Port Halley', b: [58013, 58015, 58017, 58020], o: [953, -2086.9], F: [0, 1], h: 14, libre: [[0, 6, 10]], f(b) { // paneles de hormigon claros y una cuña oscura acristalada hacia la rotonda, como en las fotos de calle
    volumen(b, this.o, this.F, [[976, -2087.75], [973.5, -2158.75], [929.75, -2157.5], [930.75, -2122.5], [932, -2086.25]], -4, 12.5, '#cfd0cc', ['#3c3e41', '#dcddda'], null);
    b.cara([[-20, 0, 1.2], [6, 0, .6], [6, 11, 3.4], [-20, 12, 5]], '#2b3138'); b.cara([[6, 0, .6], [6, 0, 0], [6, 11, 0], [6, 11, 3.4]], '#22272d'); b.cara([[-20, 12, 5], [6, 11, 3.4], [6, 11, 0], [-20, 12, 0]], '#3a4048'); for (let i = 0; i < 9; i++) b.cara([[-18.5 + i * 2.6, .2, 1.28 - i * .06], [-16.3 + i * 2.6, .2, 1.24 - i * .06], [-16.3 + i * 2.6, 3.4, 2.35 - i * .1], [-18.5 + i * 2.6, 3.4, 2.4 - i * .1]], '#8fa9b6');
    const f = b.marco(-20, 5.1, 20, 5.1); b.texto(f, 11, 8.6, 12, 1.6, 'PORT HALLEY', '#ffffff', '#1c5f8f', .05, '900 $px sans-serif'); for (const x of [-16, -8, 0]) { b.cara([[x, 0, 4.6], [x + .35, 0, 4.6], [x + 2.3, 11.4, 4.3], [x + 1.95, 11.4, 4.3]], '#8d9399'); }
    for (const z of [-20, -36, -52]) for (const [x, n] of [[21.9, 1], [-22.9, -1]]) { const g = n > 0 ? b.marco(x, z + 6, x, z - 6) : b.marco(x, z - 6, x, z + 6); b.bloque(g, 0, 12, 0, 3.6, .1, .3, '#23272d'); b.bloque(g, .3, 11.7, .2, 3.3, .3, .34, '#86a0ad'); }
  } },
  { n: 'Club Nàutic Salou', b: [28692], ...NAUTIC, h: 8, libre: [[0, 24, 8]], f(b) { // edificio redondo blanco entre la playa y la darsena, con cubierta transitable y mastil
    const R = 21.5, n = 26, P = i => { const t = i / n * Math.PI * 2; return [Math.sin(t) * R, Math.cos(t) * R]; };
    for (let i = 0; i < n; i++) { const a = P(i), c = P(i + 1); b.muro(a[0], a[1], c[0], c[1], -.8, 5.4, { c: '#f6f4ee', h: i === 0 ? [{ u: 2.6, y: 0, w: 3.6, h: 2.8, k: 'g', m: '#2c5f86', tr: 0, nv: 4 }] : [{ u: 2.6, y: .5, w: 4.3, h: 2.9, k: 'g', m: '#f2f2ee', tr: 0, nv: 4, al: 0 }] }); }
    const aro = (r0, r1, y0, y1, c) => b.giro(0, 0, [[r0, y0], [r1, y0], [r1, y1], [r0, y1]], c, 40); aro(R - .2, R + 2.6, 3.7, 4.1, '#ffffff'); aro(R - .1, R + .5, 5.4, 6.3, '#1f5f93'); b.giro(0, 0, [[R, 5.45], [0, 5.5]], '#c9c2b4', 40); b.giro(0, 0, [[3.2, 5.6], [3.2, 6.6], [0, 7]], '#f2f0ea', 20);
    b.tubo(0, 0, .22, .1, 6.5, 17, '#f4f4f0', LISO, 10); b.caja(-4, 4, 13, 13.16, -.08, .08, '#f4f4f0', false); [['#c8202a', -3.4], ['#1f5fb0', -1.4], ['#f2c12e', 1.2], ['#2f9b57', 3]].forEach(([c, x]) => { b.cara([[x, 12.2, 0], [x + 1, 12.5, 0], [x, 12.9, 0]], c); b.cara([[x, 12.9, 0], [x + 1, 12.5, 0], [x, 12.2, 0]], c); });
    b.cuerpo(-14, 13, -23, -14, -.8, 4.6, { c: '#f1ede2', f: [], b: [{ u: 6, y: .6, w: 9, h: 2.3, k: 'g', m: '#f2f2ee', tr: 0 }, { u: 20, y: .6, w: 9, h: 2.3, k: 'g', m: '#f2f2ee', tr: 0 }], l: [{ u: 4.5, y: .6, w: 6, h: 2.3, k: 'g', tr: 0 }], r: [{ u: 4.5, y: .6, w: 6, h: 2.3, k: 'g', tr: 0 }] }); b.terraza(-14, 13, -23, -14, 4.6, '#b5452f'); for (const z of [-23, -14.1]) b.caja(-14, 13, 4.6, 5.3, z - .05, z + .15, '#f6f4ee');
    const f = b.marco(-10, 21.9, 10, 21.9); b.bloque(f, 3, 17, 4.35, 5.5, .6, .8, '#1f5f93'); b.texto(f, 10, 4.45, 13, .95, 'CLUB NÀUTIC SALOU', '#ffffff', '#1f5f93', .84, '800 $px sans-serif'); const g = b.marco(13, -23.02, -14, -23.02); b.texto(g, 13.5, 3.3, 10, .9, 'CLUB NÀUTIC', '#ffffff', '#1f5f93', .08, '800 $px sans-serif');
    b.tubo(14, 27, 3.6, 3.6, -.5, .25, '#e9e3d6', LISO, 24); b.giro(14, 27, [[3.2, .28], [0, .3]], '#3fb6cf', 24); // piscina redonda del lado del puerto
    for (let i = 0; i < 9; i++) { const t = -.9 + i * .22, x = Math.sin(t) * 25, z = Math.cos(t) * 25; b.tubo(x, z, .04, .04, 0, 2.3, '#e8e6e0', LISO, 6); b.giro(x, z, [[1.35, 2.1], [0, 2.65]], i % 2 ? '#f4f2ea' : '#1f5f93', 10); b.tubo(x, z, .42, .42, .7, .75, '#f4f2ea', LISO, 12, 1); }
  } },
  // ---- Vila-seca, La Pineda y Cambrils, segun fotos de referencia; las plantas, las reales del mapa
  { n: 'Castell de Vila-seca', b: [17493, 57523, 57524], o: [622.75, -4246.65], F: [-.77, -.64], h: 17.5, libre: [[-6, 15, 8]], f(b) {
    const c = '#cdb78c', c2 = '#bfa77b', rojo = '#7a1f26', st = '#dccba3', alta = { w: 1.25, h: 2.1, k: 'p', c: rojo, tr: st, tw: .2 }, saetera = { y: 1.3, w: .5, h: 1.3, a: 1, k: 'n', tr: st }, arco = { y: 9.9, w: 1.05, h: 1.75, a: 1, k: 'n', tr: st, tw: .16 };
    const serie = (n, L) => [...fila(Math.round(n / 2.2), 2.4, L - 2.4, { ...alta, y: 5 }), ...fila(Math.round(n / 2.2), 2.4, L - 2.4, saetera), ...fila(n, 1.3, L - 1.3, arco)];
    b.cuerpo(-12.9, 12.9, -23, 0, -.6, 12.6, { c, k: SILLAR, g: .4, f: serie(13, 25.8), r: serie(11, 23), b: serie(13, 25.8), l: serie(11, 23) });
    b.cornisa(-12.9, 12.9, -23, 0, 9.3, .22, .22, st); b.cornisa(-12.9, 12.9, -23, 0, 4.3, .18, .12, st); b.almenas(-12.9, 12.9, -23, 0, 12.6, c, SILLAR, .7); b.terraza(-12.9, 12.9, -23, 0, 12.5, '#b08a68');
    // torre de la esquina, con los hastiales escalonados y el balcon sobre mensulas
    const remate = [0, 1, 2, 3, 4].map(k => [k * .95, 14.4 + k * .75, 14.4 + (k + 1) * .75]);
    const cara = L => [{ u: L / 2, y: 1.2, w: 2.6, h: 2.2, k: 'n', tr: st, tw: .25 }, { ...alta, u: L / 2, y: 5.2, h: 2.4 }, { ...alta, u: L / 2, y: 10.3, h: 1.9, a: .5 }];
    b.cuerpo(-11.4, -1.1, 0, 10, -.6, 14.4, { c, k: SILLAR, g: .45, f: cara(10.3), r: cara(10), l: cara(10) }); b.cornisa(-11.4, -1.1, 0, 10, 4.3, .18, .14, st); b.terraza(-11.4, -1.1, 0, 10, 14.2, '#a58a68');
    for (const [q, y0, y1] of remate) { b.caja(-11.4 + q, -1.1 - q, y0, y1, 9.6, 10, c, false); b.caja(-11.4 + q, -1.1 - q, y0, y1, 0, .4, c, false); b.caja(-11.4, -11, y0, y1, q, 10 - q, c, false); b.caja(-1.5, -1.1, y0, y1, q, 10 - q, c, false); }
    b.caja(-8.1, -4.4, 4.5, 4.75, 10, 11, st); b.balus(-8.1, 10.95, -4.4, 10.95, 4.75, .85, st); for (const x of [-7.7, -6.25, -4.8]) { b.caja(x - .16, x + .16, 3.9, 4.5, 10, 10.8, c2); b.caja(x - .14, x + .14, 3.3, 3.9, 10, 10.4, c2); }
    // cuerpo bajo de la entrada, con su portal
    b.cuerpo(-1.1, 12.9, 0, 2.6, -.6, 4.2, { c: c2, k: SILLAR, f: [{ u: 7, y: 0, w: 2.6, h: 3.3, a: 1, k: 'p', c: '#4a3222', tr: st, tw: .35 }, { u: 2.5, y: 1.4, w: .8, h: 1.3, a: 1, k: 'n', tr: st }, { u: 11.5, y: 1.4, w: .8, h: 1.3, a: 1, k: 'n', tr: st }] }); b.terraza(-1.1, 12.9, 0, 2.6, 4.2, '#b08a68'); b.almenas(-1.1, 12.9, 0, 2.6, 4.2, c2, SILLAR, .6);
  } },
  { n: 'Santuari de la Mare de Déu de la Pineda', b: [22046, 22047], o: [2548.75, -2174.4], F: [-.81, .59], h: 11, libre: [[0, 7, 8]], f(b) {
    const c = '#dccdb8', o = '#c6b199', T = '#c98f68', m = '#3a2a20';
    // fachada lisa con la puerta adintelada, el oculo y la espadaña
    const f = b.muro(-7, 0, 7, 0, -.5, 10.4, { c, top: [[14, 6.5], [11.2, 7.7], [11.2, 8.5], [8.2, 10.4], [5.8, 10.4], [2.8, 8.5], [2.8, 7.7], [0, 6.5]], h: [{ u: 7, y: 0, w: 1.7, h: 3, k: 'p', c: m, tr: '#b9a58c', tw: .28 }, { u: 7, y: 5.9, w: 1.1, h: 1.1, a: 1, k: 'n', tr: o, tw: .16 }] });
    b.cuerpo(-.95, .95, -.8, 0, 10.2, 12.3, { c, f: [{ u: .95, y: 10.6, w: .8, h: 1.35, a: 1, k: 'o', tr: 0, al: 0 }], b: [{ u: .95, y: 10.6, w: .8, h: 1.35, a: 1, k: 'o', tr: 0, al: 0 }] }); b.dos(-.95, .95, -.8, 0, 12.3, .55, .12, T, 'z', .06); b.caja(-.03, .03, 12.8, 13.7, -.43, -.37, '#33312e'); b.caja(-.25, .25, 13.3, 13.37, -.43, -.37, '#33312e'); b.giro(0, -.4, [[.28, 10.75], [.22, 11.3], [.08, 11.5], [0, 11.5]], '#7d6a3a', 10);
    // nave alta y capillas bajas entre contrafuertes
    b.cuerpo(-4.2, 4.2, -25, -.1, 5, 8.5, { c: o }); b.dos(-4.2, 4.2, -25, -.1, 8.5, 1.8, .3, T, 'z', 0);
    for (const s of [-1, 1]) { const x = s * 7; s > 0 ? b.muro(x, 0, x, -25, -.5, 5.2, { c }) : b.muro(x, -25, x, 0, -.5, 5.2, { c }); b.teja([[x + s * .3, 5.2, 0], [x + s * .3, 5.2, -25], [s * 4.2, 6.5, -25], [s * 4.2, 6.5, 0]], T); for (let z = -3.5; z > -24; z -= 4.2) { b.caja(Math.min(s * 4.2, x), Math.max(s * 4.2, x), 5.2, 7.6, z - .35, z + .35, o); } }
    b.muro(7, -25, -7, -25, -.5, 8.5, { c });
    b.cuerpo(6.4, 12, -31, -24, -.5, 9.6, { c: o, g: .3, f: [{ u: 2.8, y: 6.2, w: .7, h: 1.1, k: 'n' }], r: fila(3, 3.5, 3.5, { w: .7, h: 1 }).map((h, i) => ({ ...h, y: 1.6 + i * 2.7, k: 'n' })) }); b.terraza(6.4, 12, -31, -24, 9.6, '#b98468');
    // casa de los ermitaños con su porche de arcos
    b.cuerpo(-19.6, -9.2, -18, -3.4, -.5, 6, { c: '#d6bfa2', f: fila(3, 2, 8.4, { y: 3.7, w: .9, h: 1.3, m, tr: o }), l: fila(4, 2.5, 12, { y: 3.7, w: .9, h: 1.3, m, tr: o }) }); b.dos(-19.6, -9.2, -18, -3.4, 6, 1.3, .35, T, 'x', .2);
    b.cuerpo(-19.6, -9.2, -3.4, 0, -.5, 3.3, { c: '#d6bfa2', f: fila(3, 2, 8.4, { y: 0, w: 2.2, h: 2.7, a: 1, k: 'o', g: .4 }), l: [{ u: 1.7, y: 0, w: 2, h: 2.7, a: 1, k: 'o' }] }); b.teja([[-19.9, 3.3, .3], [-8.9, 3.3, .3], [-8.9, 4.2, -3.4], [-19.9, 4.2, -3.4]], T);
  } },
  { n: 'Far vermell del port de Cambrils', b: [], o: [-6544, 1528], F: [.4, .92], h: 9, fp: [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]], f(b) {
    const r = '#c4181c'; b.tubo(0, 0, 2.3, 2.3, -1.2, .5, '#cfcbc2', LISO, 20, 1); b.giro(0, 0, [[1.5, .5], [1.45, 1.5], [1.05, 2], [1, 6], [1.15, 6.3], [1.75, 6.5], [1.75, 6.7], [0, 6.7]], r, 24); b.bloque(b.marco(-.45, 1.06, .45, 1.06), 0, .9, .5, 2.4, 0, .5, '#8f1013');
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, q = a + Math.PI / 6; b.baranda(Math.sin(a) * 1.65, Math.cos(a) * 1.65, Math.sin(q) * 1.65, Math.cos(q) * 1.65, 6.7, 1, .95); } b.giro(0, 0, [[.6, 6.7], [.6, 8]], r, 16); b.giro(0, 0, [[.42, 8], [.42, 8.7], [.15, 9], [0, 9.05]], '#e9dfd0', 12); b.caja(-.03, .03, 9, 10.1, -.03, .03, '#333');
  } },
  // el pino mas conocido de la costa: copa redonda enorme y banco corrido alrededor, junto a la playa
  { n: 'Pi Rodó', b: [], o: [-5635, 1075], F: [.31, .95], h: 11, libre: [[0, 0, 10]], fp: [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]], palmas: [[0, 0, 1, 'pirodo', 1]], f(b) {
    b.giro(0, 0, [[4.2, -.3], [4.2, .46], [3.7, .46], [3.7, .1], [0, .1]], (i, j) => j === 3 ? '#6b4f38' : '#8f6f58', 28); b.giro(0, 0, [[4.35, .46], [4.35, .54], [3.6, .54], [3.6, .46]], '#8a5a34', 28);
  } },
];

