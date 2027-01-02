// Cuanta gente y trafico hay en cada sitio y a cada hora. La zona sale de los datos reales: comercios por manzana,
// calles peatonales y comerciales, arena, arterias de trafico y zonas de ocio nocturno.
// Un barrio de chalets a las cinco de la tarde o de madrugada esta casi vacio; el carrer de Barcelona, el Passeig Jaume I
// al atardecer o Carles Buigas de noche hierven de vida con la mezcla real de personas y vehiculos de esa hora.
const LADO = 48;
const tramo = (L, h) => {
  const hh = ((h % 24) + 24) % 24;
  for (let i = 1; i < L.length; i++) if (hh <= L[i][0]) { const [a, x] = L[i - 1], [b, y] = L[i]; return x + (y - x) * (hh - a) / (b - a); }
  return L[L.length - 1][1];
};
export const HORAS = { // tanto por uno segun la hora (0..24)
  comercio: [[0, .62], [2, .28], [5, .06], [7.5, .28], [10, .88], [13, 1.32], [15, .78], [17.5, 1.08], [20, 1.65], [22.5, 1.48], [24, .62]],
  playa:    [[0, .06], [7, .22], [9, .72], [11.5, 1.55], [14, 1.50], [16.5, 1.85], [19, 1.42], [21, .75], [23, .22], [24, .06]],
  barrio:   [[0, .12], [5, .05], [7.5, .45], [9, .68], [11, .48], [13.5, .64], [16, .38], [19, .74], [21.5, .52], [24, .12]],
  ocio:     [[0, 2.05], [2.5, 2.25], [4.5, 1.58], [6, .55], [8, .22], [12, .58], [16, .62], [19.5, 1.15], [22, 1.68], [23.5, 2.15], [24, 2.05]],
  // trafico rodado segun tipo de via y hora: puntas laborales, playa al mediodia, reparto de manana y ocio nocturno
  trafArteria: [[0, .42], [3, .20], [5.5, .22], [7.5, .82], [9, 1.28], [11.5, 1.05], [14, 1.18], [16.5, .92], [19, 1.32], [21.5, 1.05], [24, .42]],
  trafBarrio:  [[0, .14], [4, .08], [6.5, .22], [8.5, .75], [11, .42], [14, .58], [16, .36], [19, .78], [21.5, .42], [24, .14]],
  trafOcio:    [[0, 1.15], [3, .95], [5.5, .42], [8, .48], [13, .82], [18, .95], [21.5, 1.15], [23.5, 1.25], [24, 1.15]],
};

export function eligePonderado(pesos, r) {
  let tot = 0;
  for (let i = 0; i < pesos.length; i++) tot += pesos[i][1];
  let acc = 0, x = r * tot;
  for (let i = 0; i < pesos.length; i++) { acc += pesos[i][1]; if (x <= acc) return pesos[i][0]; }
  return pesos[pesos.length - 1][0];
}

export function creaAfluencia(M) {
  let R = null, A = null;
  const clave = (x, z) => Math.floor(x / LADO) * 100003 + Math.floor(z / LADO);
  function rejilla() {
    R = new Map(); A = new Map();
    const mas = (map, x, z, v) => { const k = clave(x, z); map.set(k, (map.get(k) || 0) + v); };
    for (const [i, L] of M.shops || []) if (M.bc) mas(R, M.bc[2 * i], M.bc[2 * i + 1], L.length);
    for (const e of M.E || []) {
      const v = e.eje?.gente ? 1.2 : e.eje?.tiendas || e.eje?.peatonal ? .8 : 0;
      const tr = e.cls <= 2 ? 1.5 : e.cls === 3 ? 1.15 : e.cls === 4 ? .7 : e.cls <= 6 ? .3 : 0;
      if (v || tr) for (let s = 0; s < e.len; s += 16) { const q = M.at(e, s); if (v) mas(R, q.x, q.z, v); if (tr) mas(A, q.x, q.z, tr); }
    }
  }
  // comercios alrededor, suavizado a unos 75 m
  function comercio(x, z) { if (!R) rejilla(); let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += (R.get(clave(x + a * LADO, z + b * LADO)) || 0) * (a || b ? .5 : 1); return Math.min(1, s / 26); }
  // peso arterial / trafico viario alrededor
  function arteria(x, z) { if (!A) rejilla(); let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += (A.get(clave(x + a * LADO, z + b * LADO)) || 0) * (a || b ? .45 : 1); return Math.min(1, s / 16); }
  const costa = (x, z) => { if (M.playa(x, z)) return 1; for (const rad of [35, 75]) for (let a = 0; a < 6; a++) if (M.playa(x + Math.sin(a * 1.047) * rad, z + Math.cos(a * 1.047) * rad)) return 1; return 0; };
  function ocio(x, z, fiesta) {
    if (!fiesta?.length) return 0;
    let best = 0;
    for (let i = 0; i < fiesta.length; i++) {
      const d = Math.hypot(fiesta[i].x - x, fiesta[i].z - z);
      if (d < 260) { const w = Math.max(0, 1 - d / 260); if (w > best) best = w; }
    }
    return best;
  }

  function en(x, z, h = 13) {
    const c = comercio(x, z), p = costa(x, z);
    return Math.max(.08, Math.min(2.1, Math.max(c * 1.5 * tramo(HORAS.comercio, h) + (1 - c) * .22 * tramo(HORAS.barrio, h), p * tramo(HORAS.playa, h))));
  }

  // perfil completo para un lugar y hora: densidad peatonal, trafico, cola de discotecas, mezcla de roles y vehiculos
  function perfil(x, z, h = 13, fiesta = null) {
    const hh = ((h % 24) + 24) % 24;
    const c = comercio(x, z), p = costa(x, z), a = arteria(x, z), oc = ocio(x, z, fiesta);
    const noche = hh >= 22 || hh < 5.5, madrugada = hh >= 1 && hh < 6, manana = hh >= 7 && hh < 11.5, tarde = hh >= 17.5 && hh < 22;
    const basePed = en(x, z, hh);
    // zona de ocio: de dia se comporta como comercial normal; de noche sube progresivamente hasta llenar Carles Buigas
    const ocPeso = oc * tramo(HORAS.ocio, hh);
    const esZonaOcio = oc > .15 && (hh >= 21 || hh < 6);
    const concurrencia = c > .25 || p > 0 || oc > .2 ? 1.22 : 1;
    const peds = esZonaOcio
      ? Math.max(.35, Math.min(2.3, Math.max(basePed * .95, ocPeso * (hh >= 23 || hh < 4 ? 1.2 : .92))))
      : Math.max(.10, Math.min(1.85, basePed * concurrencia));

    // trafico realista segun arteria, comercio, costa, ocio y hora
    const tArt = tramo(HORAS.trafArteria, hh), tBar = tramo(HORAS.trafBarrio, hh), tOc = tramo(HORAS.trafOcio, hh);
    let cars = tBar + (tArt - tBar) * Math.min(1, a * .75 + c * .35 + p * .25);
    if (oc > .15) cars = Math.max(cars, tOc * (.55 + .45 * oc));
    cars = Math.max(.14, Math.min(1.38, cars));

    // mezcla de arquetipos de peatones realista segun zona y hora
    const roles = [
      ['deportista', (hh >= 6 && hh < 10 ? .36 : hh >= 18 && hh < 20.5 ? .22 : .06) + p * .22],
      ['turista', (p * .62 + c * .34 + (hh >= 10 && hh < 22 ? .24 : .06)) * (madrugada ? .35 : 1)],
      ['trabajador', (manana ? .48 : hh >= 11.5 && hh < 19.5 ? .34 : .08) + c * .26 + a * .14],
      ['nocturno', (esZonaOcio ? 1.1 : noche ? .45 : .05) + oc * (noche ? .85 : .08)],
      ['residente', .30 + (1 - c) * .35 + (tarde ? .22 : 0) - (madrugada ? .22 : 0)],
    ];

    // mezcla de vehiculos segun zona y hora (furgonetas de reparto por la manana, taxis y ocio de noche, bicis/patines en costa)
    const dia = hh >= 8 && hh < 21;
    const vehiculos = [
      ['sedan', .22 + a * .08],
      ['hatch', .27 + (1 - a) * .06],
      ['suv', .19 + p * .05],
      ['van', (manana ? .24 : hh >= 11.5 && hh < 18 ? .11 : .03) + c * (manana ? .14 : .03)],
      ['sport', .04 + (esZonaOcio ? .08 : 0) + (p * .03)],
      ['moto', .06 + (dia ? .04 : .02) + (p * .03)],
      ['vespa', .07 + (dia ? .05 : .01) + c * .04],
      ['patin', (dia ? .06 : .03) + (p + c) * .04],
    ];
    const biciProb = Math.min(.28, (dia ? .12 : .03) + p * .10 + (hh >= 7 && hh < 11 ? .04 : 0));
    const taxiProb = Math.min(.42, .08 + (esZonaOcio ? .24 : noche ? .12 : 0) + c * .06 + p * .04);

    return {
      peds, cars,
      zona: esZonaOcio,
      cola: esZonaOcio && (hh >= 23 || hh < 5),
      comercio: c, costa: p, arteria: a, ocio: oc,
      roles, vehiculos, biciProb, taxiProb,
    };
  }

  return { comercio, costa, arteria, ocio, en, perfil };
}
