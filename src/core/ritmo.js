// Ritmo de dibujo: el navegador avisa en cada refresco de la pantalla (vsync) y aqui se decide en cuales se dibuja.
// Siempre uno de cada N, para que todos los fotogramas duren lo mismo: 30 constantes se ven mejor que entre 35 y 60.
export const LIMITES = ['auto', '30', '60', 'pantalla'];

const VENTANA = 5, TARDE = .12, ESPERA = 180;

export function creaRitmo({ limite = 'auto', modesta = false } = {}) {
  let modo = LIMITES.includes(limite) ? limite : 'auto', tope = modesta ? 30 : 60, periodo = 1000 / 60, antes = 0, ultimo = -1e9, muestras = [];
  let total = 0, tarde = 0, reloj = 0, malas = 0, calma = 0, subidas = 0;
  const pedido = () => modo === 'auto' ? tope : modo === 'pantalla' ? 1e3 : +modo;
  // refrescos por fotograma: el menor N que no pasa del limite (con holgura, que una pantalla de "60" va a 59,94)
  const cada = () => Math.max(1, Math.ceil(1000 / periodo / (pedido() * 1.04)));
  const mideVentana = () => { total = tarde = reloj = 0; };
  return {
    get modo() { return modo; },
    get fps() { return 1000 / (periodo * cada()); }, // lo que se espera alcanzar
    get hz() { return 1000 / periodo; },
    pon(m) { modo = LIMITES.includes(m) ? m : 'auto'; tope = modesta ? 30 : 60; malas = subidas = 0; mideVentana(); },
    // ahora: marca de tiempo del refresco en ms; devuelve si toca dibujar en este
    toca(ahora) {
      const d = ahora - antes; antes = ahora;
      // el refresco de la pantalla es el intervalo corto que mas se repite; los largos son fotogramas perdidos
      if (d > 3 && d < 60) { muestras.push(d); if (muestras.length >= 90) { muestras.sort((a, b) => a - b); const p = muestras[18]; periodo += (p - periodo) * (Math.abs(p - periodo) > 2 ? 1 : .3); muestras = []; } }
      if (ahora - ultimo < periodo * (cada() - .5)) return false;
      const dt = ahora - ultimo; ultimo = ahora;
      if (dt < 400) { total++; reloj += dt / 1000; if (dt > periodo * (cada() + .5)) tarde++; }
      return true;
    },
    // en automatico: si ni bajando la resolucion se sostiene, se pasa a 30 fijos. Se vuelve a probar una vez, con calma
    revisa(apurado) {
      if (calma > 0 && reloj > 0) calma -= reloj < VENTANA ? 0 : reloj;
      if (modo !== 'auto' || reloj < VENTANA) return false;
      const mal = tarde / Math.max(1, total) > TARDE; mideVentana();
      if (tope === 60) {
        malas = mal ? malas + 1 : 0;
        if (malas >= 2 && apurado || malas >= 4) { tope = 30; malas = 0; calma = ESPERA * (1 + subidas * 1e3); return true; }
      } else if (!modesta && !mal && calma <= 0) { tope = 60; subidas++; return true; }
      return false;
    },
  };
}
