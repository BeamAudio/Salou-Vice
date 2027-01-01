// Bolos: reglas de puntuacion y choque de bola y bolos en el plano. Sin graficos: se prueba en Node.
// tiradas: lista de bolos derribados en orden; devuelve puntos por turno (null si aun no se sabe) y el total
export function puntua(T) {
  const P = []; let i = 0, suma = 0;
  for (let k = 0; k < 10; k++) {
    if (i >= T.length) { P.push(null); continue; }
    const a = T[i], b = T[i + 1], c = T[i + 2]; let v = null;
    if (a === 10) { if (c !== undefined) v = 10 + b + c; i += 1; }
    else if (b !== undefined) { if (a + b === 10) { if (c !== undefined) v = 10 + c; } else v = a + b; i += 2; } else i += 2;
    P.push(v === null ? null : suma += v);
  }
  return { turnos: P, total: suma };
}
// en que turno se esta y si quedan tiradas
export function estadoBolos(T) {
  let i = 0;
  for (let k = 0; k < 9; k++) { if (i >= T.length) return { turno: k, bola: 0, fin: false, enPie: 10 }; if (T[i] === 10) { i++; continue; } if (i + 1 >= T.length) return { turno: k, bola: 1, fin: false, enPie: 10 - T[i] }; i += 2; }
  const u = T.slice(i); if (!u.length) return { turno: 9, bola: 0, fin: false, enPie: 10 };
  const extra = u[0] === 10 || u[0] + (u[1] ?? -99) === 10, max = extra || u.length < 2 ? 3 : 2; if (u.length >= max || u.length === 2 && !extra) return { turno: 9, bola: u.length, fin: true, enPie: 0 };
  return { turno: 9, bola: u.length, fin: false, enPie: u.length === 1 ? (u[0] === 10 ? 10 : 10 - u[0]) : u[1] === 10 || u[0] + u[1] === 10 && u[0] !== 10 ? 10 : u[0] === 10 ? 10 - u[1] : 0 };
}
export const LARGO = 18.3, ANCHO = 1.05, RB = .108, RP = .058;
export const coloca = () => { const L = []; for (let f = 0; f < 4; f++) for (let k = 0; k <= f; k++) L.push({ x: (k - f / 2) * .305, z: LARGO + f * .264, vx: 0, vz: 0, caido: false, giro: 0 }); return L; };
// mundo de una tirada: bola {x,z,vx,vz,efecto} y bolos en pie; cada paso avanza dt
export function paso(bola, bolos, dt) {
  if (bola.viva) {
    bola.vx += (bola.canal ? 0 : bola.efecto) * dt * Math.min(1, bola.z / 9); bola.x += bola.vx * dt; bola.z += bola.vz * dt;
    if (Math.abs(bola.x) > ANCHO / 2 && bola.z < LARGO + 1.2) { bola.canal = true; bola.x = Math.sign(bola.x) * (ANCHO / 2 + .09); bola.vx = 0; }
    if (bola.z > LARGO + 1.9 || bola.vz < .3) bola.viva = false;
  }
  const choca = (a, b, ra, ma, mb) => { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), r = ra + RP; if (d >= r || d < 1e-6) return; const nx = dx / d, nz = dz / d, v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (v > 0) { const j = 1.72 * v / (1 / ma + 1 / mb); a.vx -= j / ma * nx; a.vz -= j / ma * nz; b.vx += j / mb * nx; b.vz += j / mb * nz; if (v > .25) { b.caido = true; if (a.giro !== undefined && a.caido !== undefined) a.caido = true; } } const q = (r - d) * .5; b.x += nx * q; b.z += nz * q; };
  for (const b of bolos) {
    if (bola.viva && !bola.canal) choca(bola, b, RB, 6.5, 1.55);
    for (const c of bolos) if (c !== b && b.caido) choca(b, c, RP * 1.9, 1.55, 1.55); // un bolo tumbado barre mas que uno de pie
    b.x += b.vx * dt; b.z += b.vz * dt; const k = Math.exp(-dt * 1.5); b.vx *= k; b.vz *= k; if (b.caido) b.giro = Math.min(1.5, b.giro + dt * 7);
  }
  return bola.viva || bolos.some(b => Math.hypot(b.vx, b.vz) > .25);
}
