// Horario del TramCamp: un tranvia cada CADA segundos en cada sentido; el sentido 1 sale medio intervalo despues.
// Es un horario previsto: la linea aun no existe.
export const CADA = 450;
// frecuencia urbana de servicio en partida (cada 2 min 30 s por sentido; un tranvia cada ~75 s alternando)
export const FREQ_TRAM = 150;

// segundos hasta la proxima llegada a la parada k del sentido j.
// t: segundos (reloj real); tiempos[k]: minutos desde la salida hasta la parada k
export function proximaLlegada(t, tiempos, j, k, cada = CADA) {
  const rel = tiempos[k] * 60, off = j * cada / 2;
  const n = Math.ceil((t - rel - off) / cada);
  return n * cada + off + rel - t;
}

// que hacer mientras se espera en el anden: falta en segundos, lejos = metros hasta el anden
export function espera(falta, lejos) {
  if (lejos > 30) return 'te-has-ido';
  return falta < 40 ? 'subir' : 'esperar';
}
export const reloj_ = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
