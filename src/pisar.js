// Donde puede pisar la gente: por que lado de la calle va, si una recta cruza la calzada y como volver a su acera
export const pisable = e => e.cls >= 3 && e.cls !== 10;

// el tramo cuya calzada se esta pisando, o null
export function enCalzada(M, x, z, margen = 0) { const r = M.nearRoad(x, z, 9, e => e.cls < 9); return r && r.d < r.e.hw + margen ? r : null; }

// ¿se puede ir en linea recta sin meterse en un edificio ni bajar a la calzada? "resto": los ultimos metros no se miran
export function directo(M, ax, az, bx, bz, resto = 1.2) {
  const d = Math.hypot(bx - ax, bz - az);
  for (let k = 1.2; k < d - resto; k += 1.4) { const x = ax + (bx - ax) * k / d, z = az + (bz - az) * k / d; if (M.inBuilding(x, z) >= 0 || enCalzada(M, x, z)) return false; }
  return true;
}

// en avenidas de dos calzadas, la "acera" del lado de la mediana cae dentro del otro sentido
export function aceraMala(M, e, side) {
  if (e.cls >= 11) return false;
  const C = e._mala || (e._mala = {}); if (C[side] !== undefined) return C[side];
  let mala = false;
  for (const f of [.3, .7]) {
    const q = M.at(e, e.len * f), o = (e.hw + 1.2) * side, r = M.nearRoad(q.x + q.mx * o, q.z + q.mz * o, 9, v => v !== e && v.cls < 9);
    if (r && r.d < r.e.hw && Math.abs(r.dx * q.dx + r.dz * q.dz) > .85) mala = true;
  }
  return (C[side] = mala);
}

// el lado (respecto al dibujo del tramo) en el que ya esta alguien; si va por el medio, el que traia
export function ladoDe(M, e, s, x, z, antes = 1) {
  const q = M.at(e, Math.max(0, Math.min(e.len, s))), l = (x - q.x) * q.mx + (z - q.z) * q.mz;
  const lado = Math.abs(l) > .6 ? Math.sign(l) : antes || 1;
  return aceraMala(M, e, lado) && !aceraMala(M, e, -lado) ? -lado : lado;
}

// quien se ha quedado fuera de su camino (huida, recado, recien bajado del coche) vuelve a la acera que tenga mas cerca
export function reengancha(sim, c) {
  const M = sim.M, r = M.nearRoad(c.x, c.z, 40, pisable); if (!r) return false;
  const dir = Math.cos(c.h - Math.atan2(r.dx, r.dz)) >= 0 ? 1 : -1;
  Object.assign(c, { ped: true, e: r.e, dir, s: dir > 0 ? r.s : r.e.len - r.s, side: ladoDe(M, r.e, r.s, c.x, c.z, c.side), pasos: null, paso: false, giro: true, borde: undefined, sigue: null });
  c.v ||= 1.25;
  if (!c.de && !c.enRuta) { c.enRuta = true; (sim.porRutar ||= []).push(c); }
  return true;
}
