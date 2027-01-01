// Relieve de verdad a pie de calle: lo que en una fachada real sobresale y hace sombra. Marcos y umbrales de portales, porteros
// automaticos, numeros, bajantes con sus abrazaderas, cables y cajas de registro, contadores, rejas, rejillas y focos de rotulo.
import { hash } from '../map.js';
import { col } from './base.js';
const C = col, ZINC = C('#8d9396'), BLANCO = C('#dcdad2'), COBRE = C('#7a4a30'), NEGRO = C('#17191b'), INOX = C('#b4b9bc'), GRAN = C('#8b8780'), MADERA = C('#5d3c24'), AZUL = C('#1e4f8a'), CABLE = C('#26282a'), CREMA = C('#cfc8b6'), LATON = C('#a98a45'), VADO_AM = C('#eab308'), VADO_RO = C('#b91c1c'), PANTALLA = C('#5cd6ff'), AMBAR = C('#f59e0b');
const PUERTA = new Set([1, 3, 5, 6, 7, 9]);
// f: lo que sabe la fachada. bx(s0, s1, y0, y1, d0, d1, color) pone una caja pegada a ella
export function bajos({ bx, gl, gy, gt, bays, bw, len, base, fh, nf, id, tiendas, bancos, viejo, lisa }) {
  const r = n => hash(id * 3.71 + n * 7.13), marco = r(1) < .4 ? GRAN : r(1) < .7 ? BLANCO : CREMA, ton = r(2) < .5 ? ZINC : r(2) < .8 ? BLANCO : COBRE; let puertas = 0;
  for (let q = 0; q < bays; q++) {
    const s0 = q * bw, c = s0 + bw / 2, y = gy[q], t = gt[q], tienda = tiendas.has(q), esBanco = bancos?.has(q), g = gl[q];
    if (tienda) { // umbral de granito, cajon de persiana enrollable, montantes de aluminio y focos sobre el rotulo
      bx(s0 + .08, s0 + bw - .08, y - .12, y + .04, 0, .14, GRAN);
      bx(s0 + .10, s0 + bw - .10, y + .73 * (t - y), y + .78 * (t - y), 0, .11, ZINC); // cajon de persiana
      const n = Math.max(2, Math.round(bw / 1.15));
      for (let j = 1; j < n; j++) bx(s0 + bw * j / n - .022, s0 + bw * j / n + .022, y + .05, y + .73 * (t - y), 0, .055, NEGRO, 0);
      bx(s0 + .12, s0 + bw - .12, y + .55 * (t - y), y + .55 * (t - y) + .04, 0, .05, NEGRO, 0);
      if (esBanco && bw > 2.2) { // cajero automatico empotrado con pantalla iluminada y teclado
        const ax = s0 + bw - .62;
        bx(ax - .32, ax + .32, y + .78, y + 1.88, 0, .07, INOX);
        bx(ax - .22, ax + .22, y + 1.28, y + 1.66, .065, .082, PANTALLA, 0);
        bx(ax - .22, ax + .22, y + 1.00, y + 1.22, .065, .12, NEGRO);
        bx(ax + .16, ax + .25, y + 1.38, y + 1.44, .07, .09, VADO_AM, 0);
      }
      if (r(q + 9) < .55) for (const u of [.25, .75]) { const x = s0 + bw * u, h = t - .02; bx(x - .012, x + .012, h, h + .02, 0, .42, NEGRO, 0); bx(x - .05, x + .05, h - .10, h + .02, .36, .48, NEGRO); }
      if (r(q + 21) < .5) { const x = s0 + bw - .42; for (let j = 0; j < 5; j++) bx(x - .17, x + .17, t - .2 + j * .035, t - .185 + j * .035, 0, .03, INOX, 0); } continue;
    }
    if (PUERTA.has(g) && !puertas++) {
      const a = .55, h = Math.min(2.45, .80 * (t - y));
      bx(c - a - .12, c - a, y - .1, y + h, 0, .085, marco, 0);
      bx(c + a, c + a + .12, y - .1, y + h, 0, .085, marco, 0);
      bx(c - a - .18, c + a + .18, y + h, y + h + .16, 0, .14, marco);
      bx(c - a - .14, c + a + .14, y - .2, y + .035, 0, .34, GRAN); // peldano de portal
      bx(c + a + .22, c + a + .38, y + 1.28, y + 1.62, 0, .028, INOX); for (let j = 0; j < 4; j++) bx(c + a + .25, c + a + .35, y + 1.32 + j * .06, y + 1.35 + j * .06, .028, .034, NEGRO, 0); // portero automatico
      if (c - a - .56 > s0 + .05) { // bateria de buzones de laton en portales residenciales
        bx(c - a - .54, c - a - .18, y + 1.05, y + 1.56, 0, .055, LATON);
        for (let j = 0; j < 3; j++) bx(c - a - .50, c - a - .22, y + 1.15 + j * .14, y + 1.17 + j * .14, .05, .062, NEGRO, 0);
      }
      bx(c - .09, c + .09, y + h + .2, y + h + .37, 0, .02, r(4) < .6 ? AZUL : BLANCO); // placa numero de calle
      bx(c + a - .14, c + a - .10, y + .85, y + 1.25, .0, .07, LATON, 0);
      if (r(5) < .58) { bx(c - .18, c + .18, y + h + .42, y + h + .5, 0, .18, NEGRO); bx(c - .12, c + .12, y + h + .36, y + h + .42, .03, .14, CREMA); }
    } else if (g === 29 || g === 2) {
      bx(s0 + .1, s0 + .22, y, t - .45, 0, .065, marco, 0); bx(s0 + bw - .22, s0 + bw - .1, y, t - .45, 0, .065, marco, 0); bx(s0 + .1, s0 + bw - .1, t - .5, t - .35, 0, .10, marco);
      if (g === 29) { // puerta seccional de garaje, placa VADO PERMANENTE y piloto ambar
        for (let ry = y + .42; ry < t - .58; ry += .44) bx(s0 + .24, s0 + bw - .24, ry, ry + .03, .01, .035, ZINC, 0);
        bx(s0 + .26, s0 + .54, y + 1.38, y + 1.72, .02, .042, VADO_AM);
        bx(s0 + .30, s0 + .50, y + 1.56, y + 1.68, .04, .05, VADO_RO, 0);
        bx(c - .07, c + .07, t - .34, t - .22, .04, .16, AMBAR);
      }
    }
    else if (!lisa && g !== 12 && g !== 31) { // ventana del bajo: alfeizar y, en lo viejo, reja
      const a = bw * .29, y0 = y + .30 * (t - y), y1 = y + .74 * (t - y); bx(c - a - .08, c + a + .08, y0 - .07, y0, 0, .13, marco); if (viejo || r(q + 31) < .45) { for (let j = 0; j <= 8; j++) { const x = c - a + 2 * a * j / 8; bx(x - .009, x + .009, y0, y1, .09, .108, NEGRO, 0); } for (const z of [y0 + .1, y1 - .1]) bx(c - a, c + a, z, z + .02, .085, .112, NEGRO, 0); }
    }
    if (r(q + 41) < .16 && !PUERTA.has(g)) { const x = s0 + .2, w = .34; bx(x, x + w, y + .45, y + 1.02, 0, .035, r(q + 43) < .5 ? CREMA : ZINC); bx(x + w - .06, x + w - .035, y + .7, y + .76, .035, .045, NEGRO, 0); } // contador de gas o luz
  }
  // bajante en un extremo, con abrazaderas y codo; y el mazo de cables de siempre, con sus cajas
  const alto = base + (nf - 1) * fh; if (len > 5 && r(50) < .62) { const x = r(51) < .5 ? .16 : len - .16; bx(x - .045, x + .045, gy[x < 1 ? 0 : bays - 1] + .12, alto + fh * .9, .03, .12, ton, 0); for (let y = gy[0] + 1.1; y < alto + fh * .8; y += 2.4) bx(x - .07, x + .07, y, y + .05, 0, .13, ton, 0); bx(x - .05, x + .05, gy[x < 1 ? 0 : bays - 1], gy[x < 1 ? 0 : bays - 1] + .14, .03, .2, ton); }
  if (nf > 1 && r(60) < .7) { const y = base + fh - .30 + r(61) * .16, n = Math.max(1, Math.round(len / 2.6)); for (let j = 0; j < n; j++) { const a = len * j / n, b = len * (j + 1) / n, d = (j % 2 ? .02 : 0); bx(a, b, y - d, y - d + .022, .012, .034, CABLE, 0); if (r(61 + j) < .5) bx(a + .06, a + .20, y - .1, y + .05, 0, .06, r(62 + j) < .5 ? CREMA : ZINC); } if (r(63) < .5) { const x = len * r(64); bx(x - .01, x + .01, y, Math.min(alto, y + fh * 2), .01, .03, CABLE, 0); } }
}
