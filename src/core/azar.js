// Numeros pseudoaleatorios con semilla. Cada sistema tiene su propio flujo, derivado de la semilla y su nombre:
// anadir una llamada aleatoria en un sistema no cambia la secuencia de los demas.
function hashTexto(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function creaAzar(semilla) {
  const flujos = new Map();
  return {
    semilla: semilla >>> 0,
    flujo(nombre) {
      if (!flujos.has(nombre)) flujos.set(nombre, mulberry32((semilla ^ hashTexto(nombre)) >>> 0));
      return flujos.get(nombre);
    },
  };
}
