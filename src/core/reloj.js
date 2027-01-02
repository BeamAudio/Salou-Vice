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
// Hora, nubes, lluvia y viento salen de aqui y de nada mas: todos los jugadores viven el mismo momento. Manda la hora del servidor: la
// del servidor propio o la que pone en sus respuestas la web desde la que se juega (fuente 2). Si no hay, se acuerda entre
// los jugadores: la del que la tenga de servidor, o la del identificador mas bajo.
let desfase = 0, fuente = 0;
export const sincroniza = (ms, f = 2) => { if (Number.isFinite(ms) && f >= fuente) { desfase = ms - Date.now(); fuente = f; } };
export const ahoraMs = () => Date.now() + desfase;
export const ahoraS = () => ahoraMs() / 1000;
export const fuenteHora = () => fuente;
// la cabecera Date de la propia pagina; el segundo que redondea y el viaje de ida y vuelta se compensan a medias
export async function horaDeLaWeb(url = typeof location !== 'undefined' ? location.href : '') {
  if (!/^https?:/.test(url)) return false; try { const u = new URL(url); u.hash = ''; u.searchParams.set('hora', Math.random().toString(36).slice(2)); const a = Date.now(), r = await fetch(u, { method: 'HEAD', cache: 'no-store' }), b = Date.now(), d = Date.parse(r.headers.get('date') || ''), edad = +(r.headers.get('age') || 0); if (!Number.isFinite(d) || b - a > 8000) return false; sincroniza(d + edad * 1000 + 500 + (b - a) / 2); return true; } catch { return false; }
}
// lo que dicen los demas; yo y el: identificadores
export function oyeHora(yo, el, ms, f) { if (!Number.isFinite(ms) || fuente >= 2 || Math.abs(ms - Date.now()) > 864e5) return; if (f === 2 ? true : el < yo && fuente < 2) { if (Math.abs(ms - ahoraMs()) > 1500) desfase = ms - Date.now(); if (f === 2) fuente = 1; } }
