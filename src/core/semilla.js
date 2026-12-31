// Azar compartido del juego. Al arrancar se elige una semilla; las pruebas la fijan para repetir resultados.
import { creaAzar } from './azar.js';

let actual = creaAzar((Math.random() * 4294967296) >>> 0);
export const azar = {
  flujo: nombre => actual.flujo(nombre),
  fija(semilla) { actual = creaAzar(semilla); },
  get semilla() { return actual.semilla; },
};
