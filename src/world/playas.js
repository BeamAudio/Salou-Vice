// Las playas de los socorristas: donde va la torre (arena seca) y donde aparece un bañista en apuros (agua que cubre, cerca
// de la orilla). Se busca en el mapa alrededor de la arena real, en cualquier direccion: la costa no mira siempre al sur.
export const PLAYAS = [ // nombre, x, z de su arena en metros del juego
  ['Platja de Llevant', -139, 355],
  ['Platja de Ponent', -1200, 183],
  ['Platja dels Capellans', 555, 840],
  ['Platja Llarga', 1161, 1205],
];
const ANILLO = (x, z, r0, r1, dr, f) => { for (let r = r0; r <= r1; r += dr) for (let k = 0, n = Math.max(1, Math.ceil(r * 6.283 / 14)); k < n; k++) { const a = k / n * 6.283, v = f(x + Math.sin(a) * r, z + Math.cos(a) * r); if (v) return v; } return null; };

// arena seca lo mas cerca posible del centro y con el mar a menos de 45 m
export function torreEn(M, x, z) {
  return ANILLO(x, z, 0, 260, 8, (a, b) => M.playa(a, b) && M.H(a, b) > .5 && M.H(a, b) < 4 && ANILLO(a, b, 12, 45, 8, (c, d) => M.H(c, d) < -.2) ? [a, b] : null);
}

// azar: 0..1, para que no salga siempre en el mismo sitio. Devuelve { x, z, sx, sz }: el bañista y su orilla
export function rescateEn(M, x, z, azar = 0) {
  const T = torreEn(M, x + (azar - .5) * 160, z) || torreEn(M, x, z); if (!T) return null;
  const agua = ANILLO(...T, 16, 160, 6, (a, b) => { const h = M.H(a, b); return h < -1 && h > -3.5 ? [a, b] : null; }); if (!agua) return null;
  const orilla = ANILLO(...agua, 4, 160, 4, (a, b) => M.H(a, b) > .15 && M.H(a, b) < 3 ? [a, b] : null); if (!orilla) return null;
  return { x: agua[0], z: agua[1], sx: orilla[0], sz: orilla[1] };
}
