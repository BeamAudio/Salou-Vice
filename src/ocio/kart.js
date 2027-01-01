// El kart: modelo propio (chasis tubular, pontones, asiento, volante, parachoques y cuatro ruedas), con o sin piloto.
import { Piezas } from './piezas.js';
const memo = new Map();
export function geoKart(color = '#d8232a', piloto = false, casco = '#f4f4f4') {
  const k = color + piloto + casco; if (memo.has(k)) return memo.get(k);
  const P = new Piezas(), n = '#1b1d20', g = '#8a9096';
  P.caja(.72, .05, 1.5, '#2a2d31', 0, .13, 0);
  for (const s of [-1, 1]) { P.caja(.24, .17, .72, color, s * .52, .2, -.02).caja(.25, .03, .5, '#f4f4f0', s * .52, .295, -.02).barra([s * .36, .15, .78], [s * .36, .15, -.8], .018, g); P.caja(.05, .1, .9, n, s * .67, .17, -.02); }
  P.caja(1.0, .16, .22, color, 0, .18, .92).caja(.5, .03, .24, '#f4f4f0', 0, .275, .9).caja(.34, .3, .05, color, 0, .46, .5, 0, -.45).caja(.25, .18, .02, '#f4f4f0', 0, .47, .53, 0, -.45); // morro y placa del numero
  P.caja(1.15, .09, .1, n, 0, .2, -.95).caja(.3, .24, .34, '#3a3e44', .36, .33, -.5).cil(.05, .4, g, .5, .34, -.72, 8, .05, Math.PI / 2); // parachoques trasero, motor y escape
  P.caja(.4, .05, .4, '#24272b', 0, .2, -.18).caja(.4, .48, .05, '#24272b', 0, .42, -.42, 0, -.22); for (const s of [-1, 1]) P.caja(.05, .22, .42, '#2d3136', s * .2, .3, -.2);
  P.barra([0, .18, .5], [0, .52, .2], .018, g).cil(.15, .025, n, 0, .53, .19, 16, .15, -.95);
  for (const s of [-1, 1]) { P.cil(.135, .17, n, s * .55, .135, .62, 14, .135, 0, Math.PI / 2).cil(.07, .175, '#d8dadc', s * .55, .135, .62, 10, .07, 0, Math.PI / 2); P.cil(.145, .24, n, s * .57, .145, -.56, 14, .145, 0, Math.PI / 2).cil(.075, .245, '#d8dadc', s * .57, .145, -.56, 10, .075, 0, Math.PI / 2); }
  if (piloto) {
    P.caja(.36, .46, .24, color, 0, .52, -.24, 0, -.2); for (const s of [-1, 1]) P.barra([s * .1, .3, -.12], [s * .16, .42, .28], .075, '#22252b').barra([s * .16, .42, .28], [s * .17, .22, .6], .06, '#22252b').barra([s * .2, .68, -.26], [s * .24, .5, -.02], .05, color).barra([s * .24, .5, -.02], [s * .13, .55, .17], .045, color).caja(.08, .07, .09, n, s * .13, .56, .18);
    P.cil(.06, .1, '#22252b', 0, .8, -.3); P.geo(new (P.constructor.Esfera)(.15, 16, 12), casco, 0, .95, -.29).caja(.24, .08, .06, '#16181c', 0, .96, -.17);
  }
  const q = P.junta(); memo.set(k, q); return q;
}
