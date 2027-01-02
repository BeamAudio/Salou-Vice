// Tacticas de la policia: donde cortar el paso, como repartirse una busqueda y como cerrar un coche.
const TAU = Math.PI * 2;

// punto donde estara el fugado cuando la patrulla llegue: se calcula con su velocidad, no a distancia fija
export function interceptar(visto, patrulla, velPolicia = 17, extra = 0, flanco = 0) {
  const rap = Math.hypot(visto.vx || 0, visto.vz || 0);
  if (rap < 2) {
    const fx = Math.sin(visto.h), fz = Math.cos(visto.h);
    return { x: visto.x + fx * (110 + extra) + fz * flanco * 28, z: visto.z + fz * (110 + extra) - fx * flanco * 28 };
  }
  let t = Math.hypot(visto.x - patrulla.x, visto.z - patrulla.z) / velPolicia;
  for (let i = 0; i < 3; i++) t = Math.hypot(visto.x + visto.vx * t - patrulla.x, visto.z + visto.vz * t - patrulla.z) / velPolicia;
  const lejos = Math.max(60 + extra, Math.min(340 + extra, rap * t + extra));
  const ux = visto.vx / rap, uz = visto.vz / rap;
  return { x: visto.x + ux * lejos + uz * flanco * 30, z: visto.z + uz * lejos - ux * flanco * 30 };
}

// cada patrulla que busca toma una direccion distinta; el radio crece con el tiempo sin verle
export function sector(visto, sinVer, indice) {
  const giros = [0, 1.75, -1.75, Math.PI, .85, -.85, 2.5, -2.5];
  const a = visto.h + giros[indice % giros.length], r = Math.min(450, 30 + sinVer * 7) * (1 + Math.floor(indice / giros.length) * .5);
  return { x: visto.x + Math.sin(a) * r, z: visto.z + Math.cos(a) * r, a: ((a % TAU) + TAU) % TAU };
}

// con el fugado al lado, apuntar a su aleta trasera para hacerle trompear
export function embestida(jugador, patrulla) {
  const fx = Math.sin(jugador.h), fz = Math.cos(jugador.h);
  const lado = Math.sign((patrulla.x - jugador.x) * fz - (patrulla.z - jugador.z) * fx) || 1;
  return { x: jugador.x - fx * 1.6 - fz * lado * .4, z: jugador.z - fz * 1.6 + fx * lado * .4 };
}
