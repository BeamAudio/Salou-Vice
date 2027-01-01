// Genera la geometria de la calle en un hilo aparte. Devuelve arrays tipados listos para subir a la grafica.
// Vertice: posicion (3), normal (3), uv en metros (2). Instancia: x, y, z, escala, cos, sin, variacion, 0.
import earcut from 'earcut';

const CELDA = 48, PISO = 3;
let semilla = 7;
const azar = () => (semilla = (semilla * 48271) % 2147483647) / 2147483647;

const mallas = new Map(); // "material|i|j" -> { v, i }
function malla(mat, x, z) {
  const k = `${mat}|${Math.floor(x / CELDA)}|${Math.floor(z / CELDA)}`;
  let m = mallas.get(k); if (!m) mallas.set(k, m = { mat, v: [], i: [] });
  return m;
}
// cuadrilatero a,b,c,d (en corro) que mira hacia n; el orden de los vertices se ajusta solo
function quad(mat, a, b, c, d, n, uv) {
  const m = malla(mat, a[0], a[2]), base = m.v.length / 8, P = [a, b, c, d];
  P.forEach((p, k) => m.v.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[k][0], uv[k][1]));
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const bien = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0;
  for (const [p, q, r] of [[0, 1, 2], [0, 2, 3]]) m.i.push(base + p, base + (bien ? q : r), base + (bien ? r : q));
}
// caja orientada: centro, eje horizontal (ex, ez), medidas a lo largo, alto y fondo
function caja(mat, x, y, z, ex, ez, w, h, d, tapaAbajo = true) {
  const fx = -ez, fz = ex, P = (u, v, t) => [x + ex * u * w / 2 + fx * t * d / 2, y + v * h / 2, z + ez * u * w / 2 + fz * t * d / 2];
  const cara = (a, b, c, e, n, du, dv) => quad(mat, a, b, c, e, n, [[0, 0], [du, 0], [du, dv], [0, dv]]);
  cara(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), [fx, 0, fz], w, h);
  cara(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), [-fx, 0, -fz], w, h);
  cara(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), [ex, 0, ez], d, h);
  cara(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), [-ex, 0, -ez], d, h);
  cara(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), [0, 1, 0], w, d);
  if (tapaAbajo) cara(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), [0, -1, 0], w, d);
}

// ---------------------------------------------------------------- calles
let tramos = [];
const distSeg = (x, z, s) => { const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - s.ax - dx * t, z - s.az - dz * t); };
const enCalzada = (x, z, menos, margen = 0) => tramos.some(s => s.calle !== menos && distSeg(x, z, s) < s.hw + margen);

function suelo(D) {
  const R = D.radio + 60, plano = (mat, y, x0, z0, x1, z1) => quad(mat, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  for (let x = -R; x < R; x += CELDA) for (let z = -R; z < R; z += CELDA) plano('solar', -.03, x, z, x + CELDA, z + CELDA);
  D.calles.forEach((c, n) => { for (let k = 0; k + 3 < c.p.length; k += 2) tramos.push({ ax: c.p[k], az: c.p[k + 1], bx: c.p[k + 2], bz: c.p[k + 3], hw: c.hw, cls: c.cls, calle: n }); });
  let orden = 0;
  for (const s of tramos) {
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az); if (L < .05) continue;
    const dx = (s.bx - s.ax) / L, dz = (s.bz - s.az) / L, nx = -dz, nz = dx, y = .004 + (orden++ % 7) * .0004; // cada tramo a su altura: sin parpadeo en los cruces
    const franja = (mat, s0, s1, o0, o1, yy) => { const P = (t, o) => [s.ax + dx * t + nx * o, yy, s.az + dz * t + nz * o], q = [P(s0, o0), P(s1, o0), P(s1, o1), P(s0, o1)]; quad(mat, ...q, [0, 1, 0], q.map(p => [p[0], p[2]])); };
    for (let t = -s.hw * .5; t < L + s.hw * .5; t += 4) franja('asfalto', t, Math.min(t + 4, L + s.hw * .5), -s.hw, s.hw, y);
    for (const lado of [1, -1]) for (let t = 0; t < L; t += 1) {
      const t1 = Math.min(L, t + 1), m = (t + t1) / 2, o = lado * (s.hw + .12), x = s.ax + dx * m + nx * o, z = s.az + dz * m + nz * o;
      if (enCalzada(x, z, s.calle)) continue;
      caja('bordillo', x, .055, z, dx, dz, t1 - t - .015, .13, .24, false);
      const oa = lado * (s.hw + 1.45); if (s.cls >= 3 && !enCalzada(s.ax + dx * m + nx * oa, s.az + dz * m + nz * oa, s.calle, 1)) franja('acera', t, t1, lado * (s.hw + .24), lado * (s.hw + 2.7), .012 + y);
    }
    // linea central discontinua
    if (s.hw >= 3) for (let t = 2; t + 2.2 < L; t += 5) if (!enCalzada(s.ax + dx * (t + 1), s.az + dz * (t + 1), s.calle, 1)) franja('pintura', t, t + 2.2, -.07, .07, y + .006);
    // paso de cebra antes de un cruce
    for (const [t, sentido] of [[2.5, 1], [L - 5.5, -1]]) {
      const ext = sentido > 0 ? [s.ax, s.az] : [s.bx, s.bz];
      if (L > 14 && enCalzada(ext[0], ext[1], s.calle, .5)) for (let o = -s.hw + .35; o < s.hw - .5; o += 1) franja('pintura', t, t + 3, o, o + .5, y + .008);
    }
  }
}

// ---------------------------------------------------------------- edificios
// Arquitectura de apartamentos de la Costa Daurada: revoco claro, terrazas corridas de lado a lado con antepecho o
// barandilla, separadores entre pisos, toldos de rayas, persianas a medias y aparatos de aire; casas bajas con teja.
const MUROS = ['blanco', 'blanco', 'blanco', 'crema', 'crema', 'arena', 'salmon', 'teja_muro'];
const TOLDOS = ['toldo_verde', 'toldo_azul', 'toldo_naranja', 'toldo_granate'];
const cercaDeCalle = (x, z) => tramos.some(s => distSeg(x, z, s) < s.hw + 30);

function edificio(e) {
  let P = []; for (let k = 0; k < e.p.length; k += 2) P.push([e.p[k], e.p[k + 1]]);
  let area = 0; for (let k = 0, j = P.length - 1; k < P.length; j = k++) area += P[j][0] * P[k][1] - P[k][0] * P[j][1];
  if (area < 0) P.reverse(); // con area positiva en (x, z), la normal hacia fuera de a->b es (dz, -dx)
  const pisos = Math.max(1, Math.round((e.tope ?? e.alto) / PISO)), H = e.tope ?? pisos * PISO + .2, casaBaja = pisos <= 2;
  // color del revoco sacado de la foto de esa fachada; los bloques de Carles Buigas, con vidrio y toldo ocre como en la suya
  const muro = e.color || MUROS[azar() * MUROS.length | 0], toldo = e.mod || azar() < .6 ? 'toldo_ocre' : TOLDOS[azar() * TOLDOS.length | 0];
  const corridas = !casaBaja && (e.mod || azar() < .75), h = azar(), antepecho = e.mod ? 'vidrio' : h < .3 ? 'obra' : h < .75 ? 'vidrio' : 'hierro', persiana = azar() < .7 ? 'persiana' : 'persiana_verde';
  for (let k = 0; k < P.length; k++) {
    const a = P[k], b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .2) continue;
    const ex = (b[0] - a[0]) / L, ez = (b[1] - a[1]) / L, nx = ez, nz = -ex, N = [nx, 0, nz];
    const Q = (u, y, f = 0) => [a[0] + ex * u + nx * f, y, a[1] + ez * u + nz * f];
    const pared = (mat, u0, u1, y0, y1, f = 0) => { if (u1 - u0 > .005 && y1 - y0 > .005) quad(mat, Q(u0, y0, f), Q(u1, y0, f), Q(u1, y1, f), Q(u0, y1, f), N, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]); };
    const pieza = (mat, u, y, f, w, h, d, abajo = true) => { const c = Q(u, y, f); caja(mat, c[0], c[1], c[2], ex, ez, w, h, d, abajo); };
    if (!casaBaja) pieza(muro, L / 2, H + .42, 0, L + .18, .85, .18, false); // peto de la azotea
    const visible = L > 2.6 && cercaDeCalle(a[0] + ex * L / 2 + nx * 2, a[1] + ez * L / 2 + nz * 2);
    if (!visible) { pared(muro, 0, L, 0, H); continue; }
    const vanos = Math.max(1, Math.round(L / 3.4)), w = L / vanos, terraza = corridas && L > 5.5;
    for (let p = 0; p < pisos; p++) {
      const y = p * PISO, bajo = p === 0 && !casaBaja;
      for (let v = 0; v < vanos; v++) {
        const u = v * w, puerta = terraza && p > 0;
        const hu = bajo ? Math.max(.6, w - .35) : puerta ? Math.min(2.3, w - .55) : Math.min(1.4, w - .7), y0 = bajo ? .08 : puerta ? y + .06 : y + .95, y1 = bajo ? 2.6 : y + 2.38;
        if (hu < .4) { pared(muro, u, u + w, y, y + PISO); continue; }
        const u0 = u + (w - hu) / 2, u1 = u0 + hu, F = bajo ? -.3 : -.18;
        pared(muro, u, u0, y, y + PISO); pared(muro, u1, u + w, y, y + PISO); pared(muro, u0, u1, y, y0); pared(muro, u0, u1, y1, y + PISO);
        quad(muro, Q(u0, y0), Q(u0, y0, F), Q(u0, y1, F), Q(u0, y1), [ex, 0, ez], [[0, y0], [-F, y0], [-F, y1], [0, y1]]);
        quad(muro, Q(u1, y0, F), Q(u1, y0), Q(u1, y1), Q(u1, y1, F), [-ex, 0, -ez], [[0, y0], [-F, y0], [-F, y1], [0, y1]]);
        quad(muro, Q(u0, y1), Q(u0, y1, F), Q(u1, y1, F), Q(u1, y1), [0, -1, 0], [[u0, 0], [u0, -F], [u1, -F], [u1, 0]]);
        quad('hormigon', Q(u0, y0), Q(u1, y0), Q(u1, y0, F), Q(u0, y0, F), [0, 1, 0], [[u0, 0], [u1, 0], [u1, -F], [u0, -F]]);
        pared('cristal', u0, u1, y0, y1, F);
        for (const [um, ym, mw, mh] of [[u0 + .03, (y0 + y1) / 2, .06, y1 - y0], [u1 - .03, (y0 + y1) / 2, .06, y1 - y0], [(u0 + u1) / 2, y1 - .03, hu, .06], [(u0 + u1) / 2, y0 + .03, hu, .06], [(u0 + u1) / 2, (y0 + y1) / 2, .055, y1 - y0]]) pieza('marco_blanco', um, ym, F + .03, mw, mh, .06);
        // persiana enrollable, cada vecino a su altura
        if (!bajo) { const baja = azar() < .35 ? 0 : azar() * (y1 - y0) * .85; if (baja > .08) pieza(persiana, (u0 + u1) / 2, y1 - baja / 2, F + .085, hu - .02, baja, .03); pieza(persiana, (u0 + u1) / 2, y1 + .09, .03, hu + .06, .18, .1); }
        if (!bajo && !puerta) pieza('hormigon', (u0 + u1) / 2, y0 - .04, .05, hu + .18, .07, .14);
        if (!bajo && azar() < .14) { pieza('aire', u + w - .55, y + .45, .17, .72, .5, .3); pieza('metal', u + w - .55, y + .45, .33, .42, .36, .02); }
        // balconcito suelto en los bloques sin terraza corrida
        if (!terraza && p > 0 && !casaBaja && w > 2.4 && (v + k) % 2 === 0) barandilla(pieza, u + w / 2, y, Math.min(w - .2, hu + .8), .85, muro, antepecho);
        // toldo de rayas, echado o recogido
        if (p > 0 && terraza && azar() < .38) toldoRayas(Q, N, nx, nz, u + .25, u + w - .25, y + 2.72, 1.25, .55, toldo);
        if (bajo) {
          pieza('rotulo' + (1 + ((v + k * 3) % 4)), u + w / 2, 2.9, .05, w - .25, .42, .08);
          if (azar() < .55) toldoRayas(Q, N, nx, nz, u + .2, u + w - .2, 2.68, 1.35, .45, TOLDOS[(v + k) % 4]);
        }
      }
      if (terraza && p > 0) {
        barandilla(pieza, L / 2, y, L - .06, 1.3, muro, antepecho);
        for (let v = 1; v < vanos; v++) pieza('blanco', v * w, y + 1.35, .65, .09, 2.55, 1.3);
      }
      if (p > 0 && !terraza) pieza('hormigon', L / 2, y, .04, L + .06, .09, .1);
    }
    if (terraza) pieza('blanco', L / 2, H - .06, .68, L - .02, .14, 1.36); // cubierta de la ultima terraza
    pared(muro, 0, L, pisos * PISO, H);
    pieza('hormigon', L / 2, .06, .03, L, .18, .08, false);
  }
  const alero = casaBaja && P.length <= 8 && Math.abs(area) / 2 < 420;
  if (alero) {
    // tejado de teja a varias aguas hacia el centro
    const cx = P.reduce((t, p) => t + p[0], 0) / P.length, cz = P.reduce((t, p) => t + p[1], 0) / P.length, top = [cx, H + 1.7, cz];
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .2) continue;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, sale = p => { const d = Math.hypot(p[0] - cx, p[1] - cz) || 1; return [p[0] + (p[0] - cx) / d * .4, H - .05, p[1] + (p[1] - cz) / d * .4]; };
      quad('tejado', sale(a), sale(b), top, top, norma(nx * .6, .8, nz * .6), [[0, 0], [L, 0], [L / 2, 4], [L / 2, 4]]);
    }
  } else {
    const planas = P.flat(), tri = earcut(planas), m = malla('azotea', P[0][0], P[0][1]), base = m.v.length / 8;
    for (const [x, z] of P) m.v.push(x, H, z, 0, 1, 0, x, z);
    for (let t = 0; t < tri.length; t += 3) {
      const [i, j, k] = [tri[t], tri[t + 1], tri[t + 2]], gira = (P[j][1] - P[i][1]) * (P[k][0] - P[i][0]) - (P[j][0] - P[i][0]) * (P[k][1] - P[i][1]) > 0;
      m.i.push(base + i, base + (gira ? j : k), base + (gira ? k : j));
    }
    // casetones de escalera
    if (Math.abs(area) / 2 > 150) { const cx = P.reduce((t, p) => t + p[0], 0) / P.length, cz = P.reduce((t, p) => t + p[1], 0) / P.length; if (dentro(cx, cz, P)) caja(muro, cx, H + 1.2, cz, 1, 0, 3.2, 2.4, 2.6, false); }
  }
  return { P, e };
}
const norma = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
// losa de terraza con su antepecho de obra o su barandilla de hierro
function barandilla(pieza, u, y, ancho, fondo, muro, antepecho) {
  pieza('blanco', u, y - .03, fondo / 2, ancho, .16, fondo);
  if (antepecho === 'vidrio') {
    pieza('vidrio', u, y + .55, fondo - .05, ancho, .88, .025); pieza('marco_blanco', u, y + 1.02, fondo - .05, ancho + .02, .055, .06);
    for (let t = -ancho / 2 + .03; t <= ancho / 2; t += 1.2) pieza('marco_blanco', u + t, y + .54, fondo - .05, .04, .98, .05, false);
    return;
  }
  if (antepecho === 'obra') { pieza(muro, u, y + .52, fondo - .06, ancho, .94, .11); pieza('blanco', u, y + 1.02, fondo - .06, ancho + .04, .07, .16); return; }
  pieza('metal', u, y + 1.04, fondo - .05, ancho, .055, .055);
  for (let t = -ancho / 2 + .05; t <= ancho / 2; t += .15) pieza('metal', u + t, y + .54, fondo - .05, .018, .98, .018, false);
}
function toldoRayas(Q, N, nx, nz, u0, u1, y, sale, cae, color) {
  if (u1 - u0 < .6) return;
  const n = Math.max(2, Math.round((u1 - u0) / .3)), paso = (u1 - u0) / n, normal = norma(nx * cae, sale, nz * cae);
  for (let k = 0; k < n; k++) {
    const a = u0 + k * paso, b = a + paso, mat = k % 2 ? 'toldo_claro' : color, t0 = Q(a, y, .04), t1 = Q(b, y, .04), s0 = Q(a, y - cae, sale), s1 = Q(b, y - cae, sale);
    quad(mat, t0, t1, s1, s0, normal, [[a, 0], [b, 0], [b, sale], [a, sale]]);
    quad(mat, s0, s1, [s1[0], s1[1] - .16, s1[2]], [s0[0], s0[1] - .16, s0[2]], N, [[a, 0], [b, 0], [b, .2], [a, .2]]);
  }
}

// ---------------------------------------------------------------- plantado y mobiliario
const inst = {};
const pon = (tipo, x, y, z, escala, giro = azar() * 6.2832) => (inst[tipo] ||= []).push(x, y, z, escala, Math.cos(giro), Math.sin(giro), azar(), 0);
const dentro = (x, z, P) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) s = !s; return s; };

function viste(D, casas) {
  const enCasa = (x, z, m = 0) => casas.some(c => [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => dentro(x + a, z + b, c.P)));
  const ocupado = [], libre = (x, z, r) => !ocupado.some(o => Math.hypot(o[0] - x, o[1] - z) < r + o[2]), ocupa = (x, z, r) => ocupado.push([x, z, r]);
  for (const s of tramos) {
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az); if (L < 4 || s.cls < 3) continue;
    const dx = (s.bx - s.ax) / L, dz = (s.bz - s.az) / L, nx = -dz, nz = dx;
    for (const lado of [1, -1]) {
      const en = (t, o) => [s.ax + dx * t + nx * lado * o, s.az + dz * t + nz * lado * o];
      const cabe = (x, z, r, pared) => !enCalzada(x, z, -1, .3) && !enCasa(x, z, pared) && libre(x, z, r);
      for (let t = 5; t < L - 3; t += 17) { const [x, z] = en(t, s.hw + .6); if (!cabe(x, z, .3, .5)) continue; ocupa(x, z, .4); caja('metal', x, 1.8, z, dx, dz, .11, 3.6, .11, false); caja('metal', x, .2, z, dx, dz, .22, .4, .22, false); pon('street_lamp_02', x, 3.55, z, 1, Math.atan2(dx, dz)); }
      // cada calle tiene su arbol de alineacion, como en Salou: palmeras en las avenidas, platanos y algun pino
      const especie = ['datilera', 'washingtonia', 'platano', 'datilera', 'washingtonia', 'canaria'][s.calle % 6];
      for (let t = 2 + azar() * 4; t < L - 2; t += especie === 'platano' ? 8 : 7) { const [x, z] = en(t, s.hw + 1.15); if (enCalzada(x, z, -1, 1) || !cabe(x, z, 1.6, 1.4)) continue; ocupa(x, z, 1.2); pon(especie, x, 0, z, .85 + azar() * .3); caja('tierra', x, .02, z, dx, dz, 1.1, .03, 1.1, false); for (let g = 0; g < 7; g++) pon('grass_medium_02', x + (azar() - .5) * .8, .02, z + (azar() - .5) * .8, .5 + azar() * .4); }
      for (let t = 7; t < L - 2; t += 13) { const [x, z] = en(t, s.hw + 2.3); if (!cabe(x, z, .9, .5)) continue; ocupa(x, z, .9); pon('painted_wooden_bench', x, 0, z, 1.25, Math.atan2(-nx * lado, -nz * lado)); }
      for (let t = 11; t < L; t += 41) { const [x, z] = en(t, s.hw + .55); if (cabe(x, z, .3, .3)) { ocupa(x, z, .3); pon('fire_hydrant', x, 0, z, 1); } }
      // hierbas que brotan junto al bordillo
      for (let t = 0; t < L; t += .55) { if (azar() > .16) continue; const [x, z] = en(t, s.hw + .26 + azar() * .08); if (!enCalzada(x, z, -1, .1) && !enCasa(x, z)) pon('grass_medium_02', x, 0, z, .18 + azar() * .22); }
    }
  }
  // al pie de las fachadas: jardineras con arbusto y matas
  for (const c of casas) for (let k = 0; k < c.P.length; k++) {
    const a = c.P[k], b = c.P[(k + 1) % c.P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3) continue;
    const ex = (b[0] - a[0]) / L, ez = (b[1] - a[1]) / L, nx = ez, nz = -ex;
    for (let t = .8; t < L - .6; t += 1.9) {
      const h = azar(), x = a[0] + ex * t + nx * .5, z = a[1] + ez * t + nz * .5;
      if (h > .42 || enCalzada(x, z, -1, .4) || enCasa(x, z) || !libre(x, z, .5) || !cercaDeCalle(x, z)) continue; ocupa(x, z, .5);
      if (h < .14) { const giro = Math.atan2(nx, nz); pon('planter_box_01', x, 0, z, 1.15, giro); pon(azar() < .5 ? 'adelfa' : 'shrub_02', x, .36, z, .34 + azar() * .16); }
      else if (h < .24) pon(h < .2 ? 'adelfa' : 'shrub_02', x, 0, z, .45 + azar() * .3);
      else for (let g = 0; g < 6; g++) pon(g % 3 ? 'grass_medium_02' : 'shrub_03', x + (azar() - .5) * .9, 0, z + (azar() - .5) * .35, .45 + azar() * .6);
    }
  }
  // solares y patios: arboleda y sotobosque
  const R = D.radio;
  for (let x = -R; x < R; x += 3.4) for (let z = -R; z < R; z += 3.4) {
    const px = x + (azar() - .5) * 2.6, pz = z + (azar() - .5) * 2.6, h = azar();
    if (h > .55 || enCalzada(px, pz, -1, 3.2) || enCasa(px, pz, 1.2) || !libre(px, pz, 1)) continue;
    if (h < .06 && !enCalzada(px, pz, -1, 4.5)) { pon(h < .025 ? 'pino' : h < .038 ? 'canaria' : h < .05 ? 'olivo' : 'datilera', px, 0, pz, .8 + azar() * .4); ocupa(px, pz, 2.5); }
    else if (h < .16) pon(h < .11 ? 'adelfa' : 'shrub_02', px, 0, pz, .6 + azar() * .6);
    else for (let g = 0; g < 5; g++) pon(g % 4 ? 'grass_medium_02' : 'shrub_03', px + (azar() - .5) * 1.8, 0, pz + (azar() - .5) * 1.8, .5 + azar() * .9);
  }
}

self.onmessage = ({ data: D }) => {
  suelo(D);
  const casas = D.edificios.map(edificio);
  viste(D, casas);
  const estaticas = [], transfiere = [];
  for (const m of mallas.values()) {
    if (!m.i.length) continue;
    const v = Float32Array.from(m.v), i = Uint32Array.from(m.i), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (let k = 0; k < v.length; k += 8) for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], v[k + c]); b[c] = Math.max(b[c], v[k + c]); }
    estaticas.push({ mat: m.mat, v, i, min: a, max: b }); transfiere.push(v.buffer, i.buffer);
  }
  const instancias = {};
  for (const t in inst) { instancias[t] = Float32Array.from(inst[t]); transfiere.push(instancias[t].buffer); }
  // la camara empieza en la calle principal y mira a lo largo de ella
  self.postMessage({ estaticas, instancias }, transfiere);
};
