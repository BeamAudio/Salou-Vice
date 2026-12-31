// Control de calidad hacia 60 fotogramas por segundo. Si el juego va por debajo de "bajo" durante "tBajar" segundos
// devuelve -1 (un escalon menos); si va por encima de "alto" durante "tSubir" segundos devuelve +1 (un escalon mas).
// Despues de cada cambio la media se pone en 56: asi no se encadenan cambios y no oscila.
export function creaControlFps({ bajo = 52, alto = 58, tBajar = 3, tSubir = 12 } = {}) {
  let media = 60, tb = 0, ta = 0;
  return {
    get media() { return media; },
    // dt: segundos reales del fotograma
    paso(dt) {
      media += (1 / Math.max(dt, 0.001) - media) * 0.02;
      tb = media < bajo ? tb + dt : 0;
      ta = media > alto ? ta + dt : 0;
      if (tb > tBajar) { tb = 0; media = 56; return -1; }
      if (ta > tSubir) { ta = 0; media = 56; return 1; }
      return 0;
    },
    reinicia() { media = 60; tb = 0; ta = 0; },
  };
}
