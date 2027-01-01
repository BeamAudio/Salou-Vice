// Toda la gente suelta (playa, deporte, gogos, radar, taxi, terrazas, otros jugadores) tiene cuerpo procedural: anda, baila,
// flota o se sienta segun lo que este haciendo, y si la tocas o la atropellas pasa a ser un muneco fisico que cae y se levanta.
import { creaPosado } from './fisica/subirse.js';
import { creaAndante } from './fisica/paso.js';
import { baile } from './dentro.js';

export function objetivo(modo, t, f = 0) {
  const s = Math.sin(t * 2.2 + f), c = Math.cos(t * 1.7 + f * 2);
  if (modo === 'baila') return baile((f * 7 | 0) % 4, t * 2, f);
  if (modo === 'llama') return { cad: [0, .95, 0], yaw: s * .08, inclina: 0, ladeo: .03, pies: [[.13, .1, 0], [-.13, .1, .04]], manos: [[.27, .86, .06], [-.34 - c * .12, 1.86 + s * .06, .12]] };
  if (modo === 'llama') return { cad: [0, .95, 0], yaw: s * .08, inclina: 0, ladeo: .03, pies: [[.13, .1, 0], [-.13, .1, .04]], manos: [[.27, .86, .06], [-.34 - c * .12, 1.86 + s * .06, .12]] };
  if (modo === 'nada') return { cad: [c * .03, .93, 0], yaw: s * .06, inclina: .12, ladeo: c * .05, pies: [[.16, .18 + s * .16, .1 - s * .18], [-.16, .18 - s * .16, .1 + s * .18]], manos: [[.52 + c * .12, 1.24 + s * .05, .22 + s * .16], [-.52 + c * .12, 1.24 - s * .05, .22 - s * .16]] };
  if (modo === 'ahoga') return { cad: [s * .06, .9 + c * .04, 0], yaw: s * .3, inclina: -.08, ladeo: s * .16, pies: [[.14, .22 + s * .2, .05], [-.14, .22 - s * .2, .05]], manos: [[.28 + s * .18, 1.85 + c * .1, .05], [-.28 + c * .18, 1.85 - s * .1, .05]] };
  if (modo === 'celebra') return { cad: [0, .93 + Math.abs(s) * .05, 0], yaw: c * .2, inclina: -.04, ladeo: 0, pies: [[.16, .1 + Math.max(0, s) * .06, 0], [-.16, .1 + Math.max(0, -s) * .06, 0]], manos: [[.38, 1.84 + Math.abs(s) * .1, .05], [-.38, 1.84 + Math.abs(c) * .1, .05]] };
  if (modo === 'toalla') return { cad: [0, .2, 0], yaw: Math.sin(t * .3 + f) * .1, inclina: -.38 + Math.sin(t * .4 + f) * .03, ladeo: 0, pies: [[.15, .1, .62], [-.15, .1 + Math.max(0, Math.sin(t * .5 + f)) * .14, .46]], manos: [[.30, .1, -.30], [-.30, .1, -.30]] };
  const g = Math.max(0, Math.sin(t * .9 + f * 4)); // sentado en una silla, gesticulando de vez en cuando
  return { cad: [0, .50, 0], yaw: Math.sin(t * .4 + f) * .14, inclina: .05, ladeo: 0, pies: [[.13, .1, .42], [-.13, .1, .42]], manos: [[.22, .74 + g * g * .34, .34], [-.22, .70, .30]] };
}
export function creaFigurantes(sim) {
  return function cuerpoDe(o, C, x, z, h, look, { y = null, modo = 'parado', v = 0, beach = 0, estilo = null } = {}) {
    const p = sim.p, suelo = y ?? sim.M.H(x, z), cerca = Math.abs(x - p.x) + Math.abs(z - p.z);
    if (suelo < sim.M.H(x, z) + 1.8 && sim.figura(o, x, z, h, look, beach)) return; // le han tirado: lo dibuja su muneco
    if (cerca > 75) { C.add(x, suelo, z, h, o._fase = (o._fase || 0) + (sim.dtAndar || 0) * v * .6, v, look, 0, 0, beach, modo === 'celebra' ? 1 : 0, 0, modo === 'baila' ? (sim.reloj || 0) * 2 : null, false, '', modo === 'nada' || modo === 'ahoga', estilo); return; }
    const dt = Math.min(sim.dtAndar || 1 / 30, .05), f = o._f ??= Math.random() * 6;
    if (modo === 'parado' || modo === 'anda') { o._anda ||= creaAndante(look || 1); o._anda.actualiza(dt, { x, z, h, v }, () => suelo); C.muneco(o._anda, look, beach, estilo); return; }
    o._pose ||= creaPosado(); o._pose.posa(objetivo(modo, sim.reloj || 0, f), { x, y: suelo, z, h }); C.muneco(o._pose, look, beach, estilo);
  };
}
