// Limite de velocidad del tramo (km/h) segun la clase de via y si es poblado, y el control que lo mantiene.
export function limiteDe(cls, urbano) {
  if (urbano) return cls <= 1 ? 80 : cls <= 4 ? 50 : cls <= 7 ? 30 : 20;
  return cls === 0 ? 120 : cls === 1 ? 100 : cls <= 4 ? 90 : cls <= 7 ? 50 : 30;
}
// pedales para ir a "meta" (m/s) desde "v": acelera suave, suelta al llegar y frena poco si se pasa
export function crucero(v, meta) {
  const d = meta - v;
  return { gas: d > 0 ? Math.min(.85, .16 + d * .14) : 0, freno: d < -1.5 ? Math.min(.35, (-d - 1.5) * .08) : 0 };
}
