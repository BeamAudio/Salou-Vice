// La marcha de un autobus: recorre su linea sin saltos, se detiene en cada parada, frena si tiene algo delante o si lo
// mandan las normas. Arrimarse al bordillo va en el propio recorrido (lineas.js). El horario le dice si aprieta o afloja.
export const PARADA = 8; // segundos con las puertas abiertas

// alto = metro donde debe detenerse por un semaforo, una rotonda o un paso; a = { s, v, k (proxima parada), espera }; S = metro de cada parada; previsto = metro donde deberia ir
export function marchaBus(a, S, previsto, bloqueado, dt, alto = Infinity) {
  const ultima = a.k >= S.length - 1, meta = S[Math.min(a.k, S.length - 1)], falta = Math.max(0, meta - a.s);
  if (a.espera > 0) {
    a.v = 0;
    if ((a.espera -= dt) <= 0) a.k++;
  } else {
    const crucero = Math.max(5, Math.min(13, 9 + (previsto - a.s) * .05));
    const quiere = bloqueado || a.k >= S.length ? 0 : Math.min(crucero, Math.sqrt(2 * falta) + .4, alto - a.s < .3 ? 0 : Math.sqrt(2.6 * (alto - a.s)));
    a.v = Math.max(0, a.v + Math.max(-6 * dt, Math.min(1.2 * dt, quiere - a.v)));
    a.s = Math.min(meta, a.s + a.v * dt);
    if (a.k < S.length && meta - a.s < .4) { a.v = 0; if (ultima) a.k = S.length; else a.espera = PARADA; }
  }
  const quieto = a.espera > 0 || a.k >= S.length;
  return quieto;
}
