// Reloj de la simulacion: avanza en pasos fijos. Asi el juego se comporta igual a 30, 60 o 144 fotogramas por segundo.
import { PASO, PASOS_MAX } from './config.js';

export function creaReloj(paso = PASO, maxPasos = PASOS_MAX) {
  let pendiente = 0, pasos = 0;
  return {
    paso,
    get pasos() { return pasos; },
    get alfa() { return Math.min(1, pendiente / paso); }, // cuanto se ha avanzado hacia el paso siguiente: para dibujar suave
    get tiempo() { return pasos * paso; }, // segundos de juego: solo avanzan con los pasos
    // dt: segundos reales desde el fotograma anterior; fn(paso, tiempo) se llama una vez por cada paso
    avanza(dt, fn) {
      pendiente = Math.min(pendiente + Math.max(0, dt), maxPasos * paso);
      let n = 0;
      while (pendiente >= paso && n < maxPasos) { fn(paso, pasos * paso); pasos++; pendiente -= paso; n++; }
      pendiente = Math.min(pendiente, paso); // el retraso que queda no pasa de un paso: no se acumula deuda
      return n;
    },
  };
}

export const cronometro = creaReloj();
export const tiempoSim = () => cronometro.tiempo;
// reloj real compartido (horarios, turnos de control, marcas de tiempo): solo aqui se lee la hora
// Hora, nubes, lluvia y viento salen de aqui y de nada mas: todos los jugadores viven el mismo momento. Con servidor propio,
// su reloj manda sobre el del aparato.
let desfase = 0;
export const sincroniza = ms => { if (Number.isFinite(ms)) desfase = ms - Date.now(); };
export const ahoraMs = () => Date.now() + desfase;
export const ahoraS = () => ahoraMs() / 1000;
