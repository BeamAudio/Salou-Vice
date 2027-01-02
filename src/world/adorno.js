// Lo que llena la calle y el mapa no trae: alineaciones de arboles, mobiliario en la acera y verde al pie de las
// fachadas. Sale de la geometria de cada calle y de un azar fijo por sitio, asi que todos los jugadores ven lo mismo.
import { hash, DRIVE } from '../map.js';
import { zona, casco } from '../casas.js';

// rejilla de sitios ya ocupados, para no plantar un arbol encima de otro ni un banco dentro de una jardinera
export function creaSitios(inicial) {
  const g = new Map(), k = (i, j) => i * 100003 + j;
  const mete = (x, z, r) => { const q = k(Math.floor(x / 4), Math.floor(z / 4)); let l = g.get(q); if (!l) g.set(q, l = []); l.push(x, z, r); };
  for (const [x, z, r] of inicial) mete(x, z, r);
  return {
    mete,
    libre(x, z, r) {
      const i = Math.floor(x / 4), j = Math.floor(z / 4);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
        const l = g.get(k(a, b)); if (l) for (let n = 0; n < l.length; n += 3) if (Math.hypot(l[n] - x, l[n + 1] - z) < r + l[n + 2]) return false;
      }
      return true;
    },
  };
}

const ARBOL_ZONA = {
  salou: ['platan', 'palm', 'ficus', 'magnolia', 'platan'],
  cambrils: ['ficus', 'olivo', 'platan', 'palm', 'tree'],
  pineda: ['pine', 'palm', 'platan', 'ficus', 'tree'],
  cap: ['pine', 'olivo', 'palm', 'ficus', 'tree'],
  vila: ['platan', 'tree', 'almez', 'magnolia', 'ficus'],
  int: ['platan', 'tree', 'olivo', 'ficus', 'pine'],
};
// [hasta que punto del sorteo, objeto, radio libre, radio solido, mira a la calzada]
const MUEBLE = [[.14, 'bin', .4, .3], [.27, 'bench', 1.1, 0, true], [.39, 'jardinera', .9, .6], [.47, 'bollard', .3, .15], [.5, 'hydrant', .4, .2],
  [.53, 'post_box', .4, .3, true], [.56, 'vend', .6, .5, true], [.59, 'info', .8, .3, true], [.66, 'flor', .4, 0], [.705, 'cuadroluz', .6, .4, true], [.735, 'parquim', .35, .18, true], [.775, 'aparcabici', 1.1, .7, true], [.835, 'cubo', .35, .24, true], [.90, 'arqueta', .3, 0]];
const MUEBLE_CASCO = [[.14, 'papnegra', .4, .3], [.26, 'bench', 1.1, 0, true], [.38, 'maceta', .6, .35], [.48, 'bollard', .3, .15], [.52, 'barril', .45, .3],
  [.56, 'buzon', .4, .3, true], [.60, 'info', .8, .3, true], [.66, 'flor', .4, 0], [.705, 'cuadroluz', .6, .4, true], [.735, 'parquim', .35, .18, true], [.775, 'aparcabici', 1.1, .7, true], [.835, 'cubo', .35, .24, true], [.90, 'arqueta', .3, 0]];
const MUEBLE_COSTA = [[.13, 'bin', .4, .3], [.25, 'bench', 1.1, 0, true], [.36, 'jardinera', .9, .6], [.43, 'bollard', .3, .15], [.48, 'maceta', .55, .3],
  [.52, 'info', .8, .3, true], [.56, 'vend', .6, .5, true], [.60, 'postales', .45, .3], [.66, 'flor', .4, 0], [.705, 'cuadroluz', .6, .4, true], [.735, 'parquim', .35, .18, true], [.775, 'aparcabici', 1.1, .7, true], [.835, 'cubo', .35, .24, true], [.90, 'arqueta', .3, 0]];

// pieza = { e, s0, s1 }; pon(tipo, x, z, ry, escala); solido(x, z, r)
export function adornaCalle(M, { e, s0, s1 }, near, parkW, sidewalkW, sitios, pon, solido) {
  const sw = sidewalkW(e.cls); if (!sw || e.cls >= DRIVE && e.cls !== 11 || e.len < 14) return;
  const r0 = hash(e.i * 3.17), pw = parkW(e);
  const cabe = (x, z, r) => sitios.libre(x, z, r) && M.inBuilding(x, z) < 0 && M.inBuilding(x + r, z) < 0 && M.inBuilding(x - r, z) < 0 &&
    M.inBuilding(x, z + r) < 0 && M.inBuilding(x, z - r) < 0 && !M.insideRoad(x, z, e, r) && !M.enCarrilBici?.(x, z, Math.max(.25, r));
  const mid = M.at(e, e.len * .5), zn = zona(mid.x, mid.z), viejo = casco(mid.x, mid.z);
  const listaArbol = ARBOL_ZONA[zn] || ARBOL_ZONA.salou;
  const listaMueble = viejo ? MUEBLE_CASCO : (zn === 'salou' || zn === 'cambrils' || zn === 'pineda') && M.H(mid.x, mid.z) < 9 ? MUEBLE_COSTA : MUEBLE;
  for (const sg of [1, -1]) {
    const borde = e.hw + (sg > 0 ? pw : 0);
    const sitio = (s, d) => { const q = M.at(e, s), x = q.x - q.dz * sg * d, z = q.z + q.dx * sg * d; return [x, z, Math.atan2(q.x - x, q.z - z)]; };
    // los pasos van multiplos desde el principio de la calle: dos piezas seguidas no repiten ni dejan hueco
    const cada = (paso, desfase, f) => { for (let s = Math.ceil((s0 - desfase) / paso) * paso + desfase; s < s1; s += paso) if (s > 7 && s < e.len - 7 && s >= s0) f(s, hash(e.i * 13.7 + s * .731 + sg * 5.9)); };
    // arboles junto al bordillo, una especie por calle, bien apartados de carriles bici y esquinas
    cada(10.5, 2.5, (s, h) => {
      if (h > (r0 < .2 ? .35 : .88)) return;
      const off = sw > 2.2 ? .95 : .68;
      const [x, z] = sitio(s, borde + off);
      if (!M.urban(x, z) || !cabe(x, z, .75) || M.enCarrilBici?.(x, z, 1.3) || M.calzada?.(x, z, .85) || !sitios.libre(x, z, 3.8)) return;
      const playa = M.H(x, z) < 6, rawT = playa ? 'palm' : sw < 2 ? 'ficus' : listaArbol[r0 * listaArbol.length | 0];
      const t = rawT === 'almez' ? 'tree' : rawT;
      pon(t, x, z, h * 40, (t === 'palm' ? .8 : t === 'ficus' ? .75 : .62) + hash(h * 91) * .25); sitios.mete(x, z, 1.2); if (near) solido(x, z, .28);
    });
    if (!near) continue;
    // mobiliario entre arbol y arbol
    cada(9, 6.5, (s, h) => {
      const m = listaMueble.find(q => h < q[0]); if (!m) return;
      const [x, z, mira] = sitio(s, borde + (sw > 2 ? sw - .55 : .45)); if (!M.urban(x, z) || !cabe(x, z, m[2])) return;
      pon(m[1], x, z, m[4] || m[1] === 'jardinera' || m[1] === 'bin' || m[1] === 'papnegra' ? mira : h * 40, 1); sitios.mete(x, z, m[2]); if (m[3]) solido(x, z, m[3]);
    });
    // sumideros al pie del bordillo y arquetas en la acera
    cada(23, 11, (s, h) => { const [x, z, mira] = sitio(s, borde - .2); if (M.urban(x, z) && M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, .5)) pon('sumidero', x, z, mira, 1); });
    cada(13, 4.4, (s, h) => { if (h > .6) return; const [x, z, mira] = sitio(s, borde + sw * (.35 + h * .5)); if (M.urban(x, z) && M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, .1)) pon('arqueta', x, z, mira, 1); });
    // verde al pie de las fachadas y en los huecos de la acera
    cada(3.2, 1, (s, h) => {
      if (h > .5) return;
      const [x, z] = sitio(s, borde + sw + .45 + hash(h * 57) * .6); if (!cabe(x, z, .45)) return;
      // el verde suelto solo arrimado a una pared; en mitad del pavimento, en jardinera o maceta
      const pared = [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(([a, b]) => M.inBuilding(x + a, z + b) >= 0);
      if (!pared && M.urban(x, z) && h > .2) return;
      const t = !pared && M.urban(x, z) ? (viejo ? 'maceta' : 'jardinera') : h < .2 ? 'bush' : h < .4 ? 'flor' : h < .45 ? 'adelfa' : (viejo ? 'maceta' : 'jardinera');
      pon(t, x, z, t === 'jardinera' ? sitio(s, borde)[2] : h * 40, t === 'bush' ? .55 + hash(h * 13) * .35 : t === 'adelfa' ? .7 : 1); sitios.mete(x, z, .6);
    });
  }
}

// plazas, paseos y zonas verdes: una trama irregular que llena el hueco sin cerrar el paso
export function adornaZona(M, A, near, sitios, pon, solido, dentro) {
  const dura = A.k === 3 || A.k === 11, verde = A.k === 4 || A.k === 5 || A.k === 6;
  if (!dura && !verde || A.a < 60 || A.a > 60000 || dura && A.s === 3) return;
  const P = A.r[0], paso = dura ? 6.5 : 4.5;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let i = Math.ceil(x0 / paso); i * paso < x1; i++) for (let j = Math.ceil(z0 / paso); j * paso < z1; j++) {
    const h = hash(i * 7.77 + j * 3.33), x = i * paso + (hash(h * 31) - .5) * paso * .5, z = j * paso + (hash(h * 73) - .5) * paso * .5;
    if (h > (dura ? .5 : .75) || !dentro(x, z, P) || M.inBuilding(x, z) >= 0 || M.inBuilding(x + 1, z) >= 0 || M.inBuilding(x - 1, z) >= 0 || M.inBuilding(x, z + 1) >= 0 || M.inBuilding(x, z - 1) >= 0 || M.insideRoad(x, z, null, .8) || M.enCarrilBici?.(x, z, .6) || !sitios.libre(x, z, 1.6)) continue;
    const u = hash(h * 131);
    let t, r = 0, s = 1;
    if (dura) {
      if (u < .35) { t = M.H(x, z) < 6 ? 'palm' : u < .18 ? 'platan' : 'ficus'; r = .25; s = t === 'palm' ? .85 : .65; }
      else if (u < .55) { t = 'bench'; r = .6; } else if (u < .75) { t = 'jardinera'; r = .6; } else if (u < .82) { t = 'bin'; r = .3; } else if (u < .93) { t = 'mesa'; r = .5; } else { t = 'sombra'; r = .3; }
    } else if (u < .25) { t = u < .08 ? 'pine' : u < .17 ? 'tree' : M.H(x, z) < 6 ? 'palm' : 'olivo'; r = .3; s = .6 + u; }
    else { t = u < .55 ? 'bush' : u < .9 ? 'flor' : 'adelfa'; s = .6 + hash(u * 19) * .5; }
    const arbol = r && (t === 'palm' || t === 'pine' || t === 'tree' || t === 'olivo' || t === 'platan' || t === 'ficus');
    if (arbol && (M.enCarrilBici?.(x, z, 1.35) || M.calzada?.(x, z, 1.05) || M.insideRoad(x, z, null, 1.35) || !sitios.libre(x, z, 2.8))) continue;
    if (!near && !arbol) continue;
    pon(t, x, z, h * 40, s); sitios.mete(x, z, arbol ? 1.8 : 1.4); if (near && r) solido(x, z, r);
  }
}
