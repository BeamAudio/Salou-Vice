// La marcha de un autobus: recorre su linea sin saltos, se detiene en cada parada, frena si tiene algo delante o si lo
// mandan las normas. Arrimarse al bordillo va en el propio recorrido (lineas.js). El horario le dice si aprieta o afloja.
export const PARADA = 8; // segundos con las puertas abiertas

// alto = metro donde debe detenerse por un semaforo, rotonda, paso, accidente o vehiculo delante; lV = velocidad del lider (m/s)
export function marchaBus(a, S, previsto, bloqueado, dt, alto = Infinity, lV = 0) {
  const ultima = a.k >= S.length - 1, meta = S[Math.min(a.k, S.length - 1)], falta = Math.max(0, meta - a.s);
  if (a.espera > 0) {
    a.v = 0;
    if ((a.espera -= dt) <= 0) a.k++;
  } else {
    const crucero = Math.max(5, Math.min(13, 9 + (previsto - a.s) * .05));
    const brecha = alto - a.s;
    const vAlto = brecha < .6 ? 0 : lV > .3 ? Math.max(0, lV + Math.max(-2.5, (brecha - 3.5) * .35)) : Math.sqrt(Math.max(0, 2.4 * (brecha - .4)));
    const quiere = bloqueado || a.k >= S.length ? 0 : Math.min(crucero, Math.sqrt(2 * falta) + .35, vAlto);
    const decel = brecha < 5 && lV < .3 ? -6.8 : -4.2;
    a.v = Math.max(0, a.v + Math.max(decel * dt, Math.min(1.25 * dt, quiere - a.v)));
    const paso = Math.min(meta, a.s + a.v * dt);
    a.s = brecha < .4 && lV < .2 ? a.s : Math.min(paso, lV < .2 ? alto - .3 : paso);
    if (a.k < S.length && meta - a.s < .4) { a.v = 0; if (ultima) a.k = S.length; else a.espera = PARADA; }
  }
  const quieto = a.espera > 0 || a.k >= S.length;
  return quieto;
}
