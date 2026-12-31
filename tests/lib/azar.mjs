// Generador de pruebas: el mismo generador que usa el juego, con una semilla
import { creaAzar } from '../../src/core/azar.js';
export function azar(semilla) {
  return creaAzar(semilla).flujo('prueba');
}
