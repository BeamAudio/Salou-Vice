// Ningun edificio generico encima de algo hecho a mano (karting, parque, atracciones, hitos). La lista la calcula
// tools/bake_despeje.mjs comparando la geometria real de cada pieza con cada planta del mapa.
// Como en la via del tranvia, la planta se encoge a un punto fuera del mapa: no se dibuja, no choca ni cuenta.
export function despeja(M, lista) {
  const B = M.bld;
  for (const b of lista) {
    for (let k = B.off[b]; k < B.off[b + 1]; k++) { B.xy[2 * k] = M.X0 - 500; B.xy[2 * k + 1] = M.Z0 - 500; }
    M.hito.set(b, { fuera: true });
  }
}
