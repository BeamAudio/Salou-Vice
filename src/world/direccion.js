// Direccion de un coche (modelo de bicicleta con persecucion de un punto): gira en arcos segun lo que avanza, con un
// radio minimo, y nunca se desliza de lado. Parado no puede girar.
import { angDiff } from '../angulo.js';

export const RADIO_MIN = 4.2;
export function dirige(c, meta, v, dt) {
  const n = Math.max(1, Math.ceil(v * dt / .5));
  for (let i = 0; i < n; i++) {
    const dx = meta.x - c.x, dz = meta.z - c.z, d = Math.max(2, Math.hypot(dx, dz));
    const a = angDiff(Math.atan2(dx, dz), c.h);
    const k = Math.max(-1 / RADIO_MIN, Math.min(1 / RADIO_MIN, 2 * Math.sin(Math.max(-1.57, Math.min(1.57, a))) / d));
    const ds = v * dt / n; c.h += k * ds; c.x += Math.sin(c.h) * ds; c.z += Math.cos(c.h) * ds;
  }
}
