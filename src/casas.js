// Todos los edificios de la zona: planta real, alturas, cubierta medida en la foto aerea, comercios reales y composicion de fachada tipica de cada barrio
import { bajos } from './mundo/bajos.js';
import * as THREE from 'three';
import { hash } from './map.js';
const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, L = l => l.map(col), mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// paleta mediterranea: blancos y cremas, pero tambien ocres, salmones, terracotas, azules, verdes y rosas como en el paseo
const BLANCO = L(['#fbfaf6', '#f6f3ea', '#f4efe2', '#ffffff', '#f1ede4', '#eef3f4', '#f7f0e4']), CREMA = L(['#f0e2c6', '#ecd9b6', '#f3e8d2', '#e9d3ab', '#f1e4c4', '#f6dfa6', '#f2d3b4']), CALIDO = L(['#e7b98c', '#dca074', '#e3c08d', '#d98f69', '#efc9a0', '#e6cf9f', '#c97f5b', '#e9a08a', '#f0b96a', '#c96a52', '#e8c0b4', '#b8694a']), FRIO = L(['#dfe5e6', '#cfd9dc', '#e2e2da', '#d5dccf', '#a9c8d8', '#8fb4c9', '#b9d3bd', '#c7d9a8', '#d8c7dd', '#7fb0b4']), OCRE = L(['#dcb36c', '#e6c37f', '#d3a05a', '#cf8a5e', '#e9d29b', '#c9a888', '#c8793f', '#e0a34a', '#b9573f', '#8a9b7a']);
const pick = (l, h) => l[Math.min(l.length - 1, h * l.length | 0)];
const LADR = L(['#c4937a', '#b98770', '#cda286', '#b07f68', '#d0ac8e']), PIEDRA = L(['#d9c39c', '#cdb48a', '#c9b79a']), NAVE = L(['#c9ccd0', '#b7c3cc', '#d8d2c4', '#a9b4a2', '#e2e2de']);
const WHITE = col('#ffffff'), CAP = col('#e8e3d8'), TOLDO = L(['#2f6b4f', '#c8b48a', '#94513f', '#2f5f8a', '#d9c9a4', '#7a8a4a', '#e0dccf', '#c23b2e', '#e07a1f', '#1f7fae', '#f0b52d', '#7a3fa0', '#2d8f6b', '#d8567a']), TCOM = L(['#f4f1e9', '#e9e5da', '#ffffff', '#e4dfd2', '#f4f1e9', '#4a4d50', '#9c3a34']), MARCO = L(['#1d2022', '#26292b', '#1d2022', '#e6e4de', '#8f9290', '#33291f']), RCOM = [['#1d2022', '#f2efe6'], ['#f1efe9', '#22282b'], ['#26292b', '#e8dcbc'], ['#8f2320', '#ffffff'], ['#d9d6cd', '#22282b']], PIED = col('#b9a88c'), GRIS = col('#c9c5bc');
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, TM = [190, 112, 78].map(lin), RM = [205, 203, 198].map(lin);
export function zona(x, z) { return x > 1150 && z > 700 && x < 3800 ? 'cap' : x > 2900 && x < 6600 && z > -2700 && z < 1300 ? 'pineda' : x > -2600 && x < 1950 && z > -1500 ? 'salou' : x > -5000 && x <= -2600 && z > -700 ? 'vila' : x <= -5000 && z > -1300 ? 'cambrils' : 'int'; }
const VIEJO = [[-860, -110, 210], [-6750, 960, 470], [-7430, 300, 260], [900, -3850, 420], [-2800, -8800, 850]];
export const casco = (x, z) => VIEJO.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r);
// barrios reales de toda la comarca (Salou, Vilafortuny, Cambrils Nucli Antic y Port, Cap Salou, La Pineda, Vila-seca y Reus)
export function barrioComarca(x, z) {
  const zn = zona(x, z), old = casco(x, z);
  if (zn === 'vila') return 'vilafortuny';
  if (zn === 'cap') return 'cap_salou';
  if (zn === 'pineda') return 'pineda';
  if (zn === 'cambrils') return old ? 'cambrils_vell' : 'cambrils_port';
  if (zn === 'salou') {
    if (x > -950 && x < 450 && z > 90 && z < 460) return 'paseo';
    if (x >= 180 && x < 1250 && z > 80 && z < 820) return 'buigas';
    if (x > -1150 && x < 220 && z <= 90 && z > -650) return 'centro';
    return 'salou_villas';
  }
  if (old) return x > 0 ? 'vilaseca_vell' : 'reus_vell';
  return z < -6000 ? 'reus' : 'interior';
}
export const barrioSalou = barrioComarca;
// reconocimiento 1:1 de marcas y tipos de comercio reales presentes en data/look.bin.gz
export function marcaTienda(nombre = '', cat = 2) {
  const n = String(nombre || '').trim();
  if (/mercadona/i.test(n)) return { tipo: 'super', bg: '#007a3d', fg: '#f5c400', toldo: '#007a3d', prop: 'fruta', capa: 20 };
  if (/\blidl\b/i.test(n)) return { tipo: 'super', bg: '#0050aa', fg: '#fff000', toldo: '#d61f26', prop: 'fruta', capa: 20 };
  if (/bonpreu|esclat/i.test(n)) return { tipo: 'super', bg: '#e86c00', fg: '#ffffff', toldo: '#e86c00', prop: 'fruta', capa: 20 };
  if (/\bspar\b|eurospar/i.test(n)) return { tipo: 'super', bg: '#00843d', fg: '#ffffff', toldo: '#d61f26', prop: 'fruta', capa: 20 };
  if (/supermercados?\s*dia\b|\bdia\b/i.test(n)) return { tipo: 'super', bg: '#d61f26', fg: '#ffffff', toldo: '#d61f26', prop: 'fruta', capa: 20 };
  if (/michelangelo/i.test(n)) return { tipo: 'super', bg: '#1e4a8c', fg: '#f7d046', toldo: '#1e4a8c', prop: 'fruta', capa: 20 };
  if (/consum|carrefour|condis|caprabo|coviran|supermer|alimentaci|fruter|fruiter/i.test(n)) return { tipo: 'super', bg: '#1b6d3c', fg: '#ffffff', toldo: '#1b6d3c', prop: 'fruta', capa: 20 };
  if (/caixabank|la\s*caixa/i.test(n)) return { tipo: 'banco', bg: '#007eae', fg: '#ffffff', banco: true, capa: 31 };
  if (/\bbbva\b/i.test(n)) return { tipo: 'banco', bg: '#072146', fg: '#ffffff', banco: true, capa: 31 };
  if (/santander/i.test(n)) return { tipo: 'banco', bg: '#ec0000', fg: '#ffffff', banco: true, capa: 31 };
  if (/sabadell/i.test(n)) return { tipo: 'banco', bg: '#0066b3', fg: '#ffffff', banco: true, capa: 31 };
  if (/ibercaja|bankinter|\bing\b|cajero|\batm\b|\bbanc\b|\bbanco\b|western\s*union/i.test(n)) return { tipo: 'banco', bg: '#16385c', fg: '#f4f6f9', banco: true, capa: 31 };
  if (/farm[aà]cia|parafarm|cl[ií]nica|dentista|[òo]ptica|veterinari/i.test(n)) return { tipo: 'farmacia', bg: '#f4f7f5', fg: '#0e8a43', farmacia: true, capa: 17 };
  if (/estanc|tabac|loter[ií]a|\bonce\b/i.test(n)) return { tipo: 'estanco', bg: '#6d121a', fg: '#f7d25c', toldo: '#6d121a', rayas: true, estanco: true, capa: 31 };
  if (/granier|\bforn\b|fleca|pastisser|panader|pastel|croissant/i.test(n)) return { tipo: 'panaderia', bg: '#4e311d', fg: '#f6e4c1', toldo: '#6b3f22', rayas: true, prop: 'vitrina', capa: 18 };
  if (/burger\s*king/i.test(n)) return { tipo: 'restaurante', bg: '#c8231a', fg: '#ffcb3b', toldo: '#c8231a', capa: 14 };
  if (/mcdonald/i.test(n)) return { tipo: 'restaurante', bg: '#1b5e30', fg: '#ffc72c', toldo: '#1b5e30', capa: 14 };
  if (/telepizza|domino|pizzer/i.test(n)) return { tipo: 'restaurante', bg: '#c42424', fg: '#ffffff', toldo: '#c42424', capa: 14 };
  if (/gelater|helader|farggi|jijonenca|yogurt|ice\s*cream/i.test(n)) return { tipo: 'helado', bg: '#ffffff', fg: '#c92a62', toldo: '#1b7f8f', rayas: true, prop: 'cono', capa: 15 };
  if (/barber|perruquer|peluquer|est[eè]tica|beauty|salon/i.test(n)) return { tipo: 'barberia', bg: '#142b52', fg: '#f4e6c6', toldo: '#142b52', rayas: true, barberia: true, capa: 19 };
  if (/finques|inmobili|immobili|tecnocasa|assessors/i.test(n)) return { tipo: 'inmobiliaria', bg: '#143c64', fg: '#f5d061', capa: 21 };
  if (/viatges|viajes|bus\s*plana|rent\b/i.test(n)) return { tipo: 'servicios', bg: '#0f4c81', fg: '#ffffff', capa: 21 };
  if (/ferreter|bricol|reparaci|taller/i.test(n)) return { tipo: 'ferreteria', bg: '#8a3b14', fg: '#f6e8c9', capa: 31 };
  if (/flors|florister|regals|souvenir/i.test(n)) return { tipo: 'moda', bg: '#255c3c', fg: '#f6efe0', prop: 'maceta', capa: 31 };
  if (/moda|roba|ropa|boutique|cal[cç]at|zapat|botiga|sport|surf/i.test(n)) return { tipo: 'moda', bg: '#20242c', fg: '#f4efe6', prop: 'perchero', capa: 31 };
  if (/hotel|apartament|hostal|resort|camping/i.test(n)) return { tipo: 'hotel', bg: '#173e5e', fg: '#f6ebd2', hotel: true, capa: 5 };
  if (cat === 0) return { tipo: 'restaurante' };
  if (cat === 1) return { tipo: 'helado' };
  if (cat === 3) return { tipo: 'farmacia', farmacia: true };
  if (cat === 4) return { tipo: 'panaderia' };
  if (cat === 5) return { tipo: 'barberia', barberia: true };
  if (cat === 6) return { tipo: 'super', prop: 'fruta' };
  if (cat === 7) return { tipo: 'restaurante' };
  return { tipo: 'general' };
}
// rotulos por categoria: [fondo, letra, tipografia]
const ROT = [
  [['#7a2a22', '#f6e8c9'], ['#1d2a26', '#e9d9a8'], ['#23272c', '#ffffff'], ['#174a63', '#ffffff'], ['#f2ead8', '#7a2a22'], ['#0f5b46', '#f4efdc'], ['#8b4513', '#fff4dc']],
  [['#f0e6d6', '#b32d52'], ['#ffffff', '#1b7f8f'], ['#5b3a28', '#f3e2c4'], ['#f7c948', '#5b2a18'], ['#1d6b66', '#fdf6e3'], ['#d9534f', '#ffffff']],
  [['#175a86', '#ffffff'], ['#f4f4f0', '#1d2b38'], ['#23272c', '#ffffff'], ['#b8232f', '#ffffff'], ['#e9e4d8', '#3a4a3a'], ['#2f6b4f', '#ffffff'], ['#6a3d6f', '#ffffff']],
  [['#f2f4f1', '#1c8a4c'], ['#1c8a4c', '#ffffff'], ['#0f766e', '#ffffff']],
  [['#5a3a22', '#f3dfb2'], ['#f3e6cb', '#6b3a1c'], ['#7c4a26', '#fff2d8'], ['#2e4d34', '#f7edd4']],
  [['#20242c', '#f2f2f2'], ['#f5f3ee', '#20242c'], ['#c9a98a', '#2a211b'], ['#3c2638', '#f6e6d9']],
  [['#c4301f', '#ffffff'], ['#1f7a3d', '#ffffff'], ['#f2c21b', '#1c3c8a'], ['#e85d04', '#ffffff']],
  [['#141224', '#ff4d94'], ['#1b1026', '#3df2e6'], ['#26142e', '#ffd166'], ['#0d1b2a', '#ff7b54']],
  [['#1b4965', '#ffffff'], ['#2b2d42', '#edf2f4'], ['#2d6a4f', '#f4f1de'], ['#5f0f40', '#fb8b24']]
];
const FUENTE = ['700 $px serif', '700 $px sans-serif', 'italic 700 $px sans-serif', '600 $px sans-serif', '800 $px sans-serif'], CAPA = [14, 15, 31, 17, 18, 19, 20, 16, 21];
const MARCO2 = L(['#1d2022', '#2b2e31', '#e6e4de', '#8f9290', '#7a5330', '#964a32', '#a88a44', '#2c353d', '#d8cfbe']);
const TOALLA = L(['#e65c4f', '#2898b8', '#f2be35', '#34a86e', '#d95b90', '#f4f1ea']);

// zonas tematicas del parque: colores de fachada y tiovivos
const TEMA = { china: ['#a8322a', '#e6d6b4', '#8f2a24', '#d8b56a'], west: ['#a9774a', '#8a5a38', '#b9b08e', '#7f8f86', '#c79a5c'], mexico: ['#d58a3c', '#c4563c', '#dfb04a', '#4f9390', '#e3c79a'], polinesia: ['#9b7347', '#7b5836', '#b48b5a'], ferrari: ['#c4242a', '#e9e6e0', '#d8d4cc'], medi: ['#f0e6d2', '#dcae6e', '#cf8f5e', '#f5f1e8'] };
const C = col; for (const k in TEMA) TEMA[k] = L(TEMA[k]);
export const tema = (x, z) => x > 1640 && x < 1840 && z > -1520 && z < -1280 ? 'china' : x > 1230 && x < 1560 && z > -1660 && z < -1400 ? 'west' : x > 1500 && x < 1660 && z > -1520 && z < -1250 ? 'mexico' : x > 1330 && x < 1640 && z > -1250 && z < -900 ? 'polinesia' : x > 790 && x < 1085 && z > -1010 && z < -790 ? 'ferrari' : x > 1085 && x < 1330 && z > -1130 && z < -960 ? 'medi' : null;
function tiovivo(G, x, y, z, R, h, near, k) {
  const n = near ? 20 : 12, cs = [['#b5342c', '#f1e7d2'], ['#2f5f94', '#f1e7d2'], ['#c98a2c', '#f6efe0']][k % 3].map(C), oro = C('#c9993f'), osc = C('#5b3a28'), P = (a, r, yy) => [x + Math.cos(a) * r, y + yy, z + Math.sin(a) * r], q4 = (a, b, c, d, col, nm) => G.col.quad(...[a, b, c, d].map(p => G.col.v(p[0], p[1], p[2], nm[0], nm[1], nm[2], col))), yb = .45, yt = Math.max(3.2, Math.min(5.5, h * .72));
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2, nm = [Math.cos(m), 0, Math.sin(m)], c = cs[i & 1];
    q4(P(a, R, -.5), P(b, R, -.5), P(b, R, yb), P(a, R, yb), osc, nm); q4(P(a, R, yb), P(b, R, yb), [x, y + yb, z], [x, y + yb, z], oro, [0, 1, 0]); q4(P(a, R + .3, yt), P(b, R + .3, yt), P(b, .5, yt + R * .42), P(a, .5, yt + R * .42), c, [nm[0] * .5, .85, nm[2] * .5]); q4(P(a, R + .3, yt - .7), P(b, R + .3, yt - .7), P(b, R + .3, yt), P(a, R + .3, yt), cs[1 - (i & 1)], nm); q4(P(a, R + .25, yt - .02), P(b, R + .25, yt - .02), [x, y + yt, z], [x, y + yt, z], osc, [0, -1, 0]); q4(P(a, R * .3, yb), P(b, R * .3, yb), P(b, R * .3, yt), P(a, R * .3, yt), i & 1 ? oro : cs[1], nm); }
  const palo = (px, pz, y0, y1, w, c) => { for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) q4([px - v * w + u * w, y0, pz + u * w + v * w], [px + v * w + u * w, y0, pz - u * w + v * w], [px + v * w + u * w, y1, pz - u * w + v * w], [px - v * w + u * w, y1, pz + u * w + v * w], c, [u, 0, v]); };
  if (near) for (let i = 0, m = Math.round(R * 2.4); i < m; i++) for (const r of R > 4 ? [R * .84, R * .58] : [R * .74]) { const a = (i + (r < R * .7 ? .5 : 0)) / m * 6.2832, p = P(a, r, 0), t = [-Math.sin(a), Math.cos(a)], up = Math.sin(i * 2.1) * .22 + 1.15, c = C(['#f4efe4', '#8a5a3a', '#3a3230', '#c9b49a'][i % 4]); palo(p[0], p[2], y + yb, y + yt, .025, oro); palo(p[0], p[2], y + yb + up - .22, y + yb + up + .2, .2, c); palo(p[0] + t[0] * .3, p[2] + t[1] * .3, y + yb + up - .18, y + yb + up + .16, .17, c); palo(p[0] - t[0] * .3, p[2] - t[1] * .3, y + yb + up - .18, y + yb + up + .16, .18, c); palo(p[0] + t[0] * .5, p[2] + t[1] * .5, y + yb + up + .05, y + yb + up + .6, .09, c); palo(p[0] + t[0] * .66, p[2] + t[1] * .66, y + yb + up + .42, y + yb + up + .62, .09, c); for (const l of [-.42, .38]) palo(p[0] + t[0] * l, p[2] + t[1] * l, y + yb + up - .75, y + yb + up - .15, .05, c); palo(p[0], p[2], y + yb + up + .2, y + yb + up + .28, .16, cs[0]); }
}
// estilo de la finca: todos los cuerpos de un mismo edificio comparten color, ventanas y altura de planta
const EST = new Map();
function estilo(M, q) {
  let e = EST.get(q); if (e) return e; const B = M.bld, o = B.off[q], n = B.off[q + 1] - o, h = B.b[q] / 4; let a = 0;
  for (let k = 0; k < n; k++) { const l = o + (k + 1) % n; a += B.xy[2 * (o + k)] * B.xy[2 * l + 1] - B.xy[2 * l] * B.xy[2 * (o + k) + 1]; } a = Math.abs(a / 2);
  const cx = M.bc[2 * q], cz = M.bc[2 * q + 1], st = B.a[q], nf = st === 4 || st === 6 ? Math.max(1, Math.round(h / 4.5)) : Math.max(1, Math.round((h - .3) / 3.05));
  EST.set(q, e = { area: a, h, nf, fh: h / nf, gs: Math.round(a / 9) * 3.71 + Math.floor(cx / 70) * 13.13 + Math.floor(cz / 70) * 7.77 }); return e;
}
const PISOS_CON_TERRAZA = 1, IMPOSTOR = 1000; // IMPOSTOR * estilo se suma a lay.z; lo lee facadeMat
export function casa(W, G, i, near, put) {
  const M = W.M, B = M.bld, o = B.off[i], n = B.off[i + 1] - o; if (M.hito.has(i)) return;
  const h = B.b[i] / 4, pts = []; let st = B.a[i], lo = 1e9, hi = -1e9, area = 0, per = 0;
  for (let k = o; k < o + n; k++) { const x = B.xy[2 * k], z = B.xy[2 * k + 1], y = M.H(x, z); pts.push(new THREE.Vector2(x, z)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n]; area += a.x * b.y - b.x * a.y; per += a.distanceTo(b); } area = Math.abs(area / 2);
  const cx = M.bc[2 * i], cz = M.bc[2 * i + 1], zn = zona(cx, cz), br = barrioComarca(cx, cz), old = casco(cx, cz), ow = M.own[i], ES = estilo(M, ow), gs = ES.gs, r = hash(ow + .5), g1 = hash(gs), g2 = hash(gs * 1.7 + 3), g3 = hash(gs * 2.3 + 9);
  const tm = h < 14 && area < 3500 ? tema(cx, cz) : null; if (tm && n > 7 && h < 10 && area > 28 && area < 520 && 12.566 * area / (per * per) > .88) return tiovivo(G, cx, hi, cz, Math.sqrt(area / Math.PI), h, near, i); if (tm && st !== 6) st = 3;
  const nf = ow !== i ? Math.max(1, Math.round(h / ES.fh)) : ES.nf, fh = h / nf, base = hi, roofY = base + h, shops = M.shops.get(i), name = M.bnames.get(i);
  if (old && st < 2 && ES.area < 380 && ES.nf < 6) st = 3;
  if (br === 'vilafortuny' && st === 1 && ES.nf <= 3 && ES.area < 420) st = 0; // adosados y chalets bajos en Vilafortuny
  if (st === 2 && h > 16 && hash(i * 7.1) > .9) st = 8; if (st === 1 && name && /hotel|resort/i.test(name)) st = 2;
  const fx = W.fach.get(ow); if (fx) st = fx.st;
  // ---- color y material de los muros adaptado a cada pueblo y barrio real de la comarca
  let mat = 0, tint;
  if (st === 2) tint = g1 < .72 ? pick(BLANCO, r) : g1 < .9 ? pick(CREMA, r) : pick(CALIDO, r);
  else if (st === 1 || st === 5) {
    if (br === 'paseo' || br === 'pineda') tint = g1 < .56 ? pick(BLANCO, r) : g1 < .84 ? pick(CREMA, r) : pick(CALIDO, r);
    else if (br === 'buigas') tint = g1 < .64 ? pick(BLANCO, r) : g1 < .88 ? pick(CREMA, r) : pick(FRIO, r);
    else if (br === 'cambrils_port') tint = g1 < .46 ? pick(BLANCO, r) : g1 < .74 ? pick(CREMA, r) : g1 < .90 ? pick(FRIO, r) : pick(CALIDO, r);
    else if (br === 'vilafortuny' || br === 'cap_salou') tint = g1 < .62 ? pick(BLANCO, r) : g1 < .88 ? pick(CREMA, r) : pick(OCRE, r);
    else if (br === 'centro') { if (g1 < .22) { mat = 1; tint = pick(LADR, g2); } else tint = g1 < .48 ? pick(CREMA, r) : g1 < .78 ? pick(CALIDO, r) : pick(OCRE, r); }
    else if (br === 'reus' || br === 'reus_vell') { if (g1 < .30) { mat = 1; tint = pick(LADR, g2); } else tint = g1 < .45 ? pick(OCRE, r) : g1 < .75 ? pick(CALIDO, r) : pick(CREMA, r); }
    else if (g1 < (zn === 'int' ? .38 : .17)) { mat = 1; tint = pick(LADR, g2); }
    else tint = g1 < .42 ? pick(BLANCO, r) : g1 < .62 ? pick(CREMA, r) : g1 < .82 ? pick(CALIDO, r) : pick(FRIO, r);
  }
  else if (st === 3) {
    if (br === 'cambrils_vell' || br === 'vilaseca_vell') {
      if (g1 < .24) { mat = 3; tint = pick(PIEDRA, g2); }
      else tint = r < .26 ? pick(BLANCO, hash(ow)) : r < .58 ? pick(OCRE, hash(ow)) : r < .82 ? pick(CREMA, hash(ow)) : pick(CALIDO, hash(ow));
    } else if (g1 < .13) { mat = 3; tint = pick(PIEDRA, g2); }
    else tint = r < .34 ? pick(BLANCO, hash(ow)) : r < .6 ? pick(CREMA, hash(ow)) : pick(OCRE, hash(ow));
  }
  else if (st === 4) tint = pick(NAVE, r); else if (st === 6) tint = GRIS; else if (st === 8) tint = WHITE;
  else if (st === 7) { tint = r < .4 ? pick(CREMA, r) : pick(BLANCO, g2); if (g1 < .2) { mat = 1; tint = pick(LADR, g2); } }
  else {
    if (br === 'vilafortuny' || br === 'cap_salou' || br === 'salou_villas') {
      if (g1 < .10) { mat = 2; tint = pick(PIEDRA, g2); }
      else tint = g1 < .66 ? pick(BLANCO, g2) : g1 < .88 ? pick(CREMA, g2) : pick(OCRE, g2);
    }
    else if (g1 < .07) { mat = 1; tint = pick(LADR, g2); } else if (g1 < .13) { mat = 2; tint = pick(PIEDRA, g2); } else tint = g1 < .62 ? pick(BLANCO, g2) : g1 < .86 ? pick(CREMA, g2) : pick(CALIDO, g2);
  }
  if (tm && st === 3) { mat = 0; tint = pick(TEMA[tm], hash(i * 1.9)); }
  if (fx) { mat = fx.mat; tint = col(fx.tint); }
  const costaB = br === 'paseo' || br === 'buigas' || br === 'cap_salou' || br === 'pineda' || br === 'vilafortuny' || br === 'cambrils_port';
  const LT = st === 2 ? pick([4, 27, 27], g2) : pick([27, 4, 2, 27], g2), LW = st === 0 ? pick(br === 'vilafortuny' || br === 'cap_salou' ? [0, 23, 28, 24, 22] : [0, 24, 25, 22, 23, 24], g3) : st === 3 ? pick([0, 23, 28, 0, 24], r) : st === 7 ? pick([10, 24, 11], g3) : pick([24, 24, 25, 10, 24], g3), LF = pick([26, 6, 26], r);
  const rk = fx ? fx.rk : (st === 3 || br === 'cambrils_vell' || br === 'vilaseca_vell') ? 0 : st === 2 ? (g2 < .5 ? 2 : 1) : g2 < .34 ? 0 : g2 < .62 ? 1 : 2, muro = st < 3 && rk === 2 && g3 < .34, sd0 = i * 7 % 97, F = G.fac, Cb = mat === 1 && st !== 3 ? CAP : tint;
  // ---- cubierta
  const lk = M.look && i < M.look.N && M.look.r[i] ? M.look : null, cu = M.cub && i < M.cub.n ? M.cub.a[i] >> 6 : -1, sl = cu > 0 ? (M.cub.a[i] & 63) / 60 : .36, an = cu > 0 ? M.cub.b[i] / 256 * Math.PI * 2 : 0, incl = cu > 0 && st !== 6 && st !== 8, teja = cu >= 0 ? incl && (lk ? lk.t[i] > 70 : st === 0 || st === 3) : (lk ? lk.t[i] > 110 : st === 0 || st === 3) && h < 17 && st !== 4 && st !== 6 && st !== 8 && area < 900;
  const rc = lk ? [lk.r[i], lk.g[i], lk.b[i]].map((v, k) => Math.min(1.35, Math.max(.1, lin(v) / (teja ? TM : RM)[k]))) : teja ? [1, .95, .9] : [.85, .84, .8];
  const party = [], dirs = []; let anyParty = false;
  for (let k = 0; k < n; k++) {
    const a = pts[k], b = pts[(k + 1) % n], dx = b.x - a.x, dz = b.y - a.y, len = Math.hypot(dx, dz); if (len < .2) { party.push(0); continue; }
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux, mx = (a.x + b.x) / 2, mz = (a.y + b.y) / 2;
    const j = len > 1.5 && st !== 6 ? M.inBuilding(mx + nx * .55, mz + nz * .55) : -1, jt = j >= 0 && j !== i ? M.bTop(j) : -99; party.push(j >= 0 && j !== i ? 1 : 0); if (party[k]) { anyParty = true; if (len > 3) dirs.push([ux, uz, mx, mz]); }
    const quad = (s0, s1, y0, y1, u0, u1, v0, v1, ly, tn, off = 0) => { const X0 = a.x + ux * s0 + nx * off, Z0 = a.y + uz * s0 + nz * off, X1 = a.x + ux * s1 + nx * off, Z1 = a.y + uz * s1 + nz * off; F.quad(F.v(X0, y0, Z0, nx, 0, nz, [u0, v0], tn, ly), F.v(X1, y0, Z1, nx, 0, nz, [u1, v0], tn, ly), F.v(X1, y1, Z1, nx, 0, nz, [u1, v1], tn, ly), F.v(X0, y1, Z0, nx, 0, nz, [u0, v1], tn, ly)); };
    const par = tm === 'west' && st === 3 && len > 5 ? 1.7 : teja || incl || st === 6 ? 0 : st === 4 ? .5 : h < 4 ? .35 : .95, ms = mat * 100;
    const foto = M.foto?.get(i); if (foto && nx * foto.F[0] + nz * foto.F[1] > .7) continue; // la pone fotofachada.js
    if (M.aristas?.get(i)?.has(k) && !M.clubs?.has(i)) continue;     // muro con foto real proyectada
    if (jt > roofY - .4) continue;                                  // medianera tapada por el vecino
    if (party[k] && M.own[j] === ow && roofY - jt > 2.3 && st !== 4) { // atico o torre que sale por encima de su propio edificio: fachada con ventanas
      const y0 = jt - .3, b2 = Math.max(1, Math.round(len / 3.2)), l = len < 2 ? 12 : LW, v0 = Math.max(0, (y0 - base) / fh); quad(0, len, y0, roofY, 0, b2, v0, nf, [l, l, sd0 + ms], tint); if (par) quad(0, len, roofY, roofY + par, 0, len / 3.2, 1.05, 1.05 + par / 3, [12, 12, ms], tint); continue;
    }
    if (party[k]) { const y0 = Math.max(lo - .4, jt - .3); quad(0, len, y0, roofY + par, 0, len / 3.2, y0 / 3 + 40, (roofY + par) / 3 + 40, [12, 12, ms], mul(tint, .93)); continue; }
    const zoc = (s0, s1, y) => { const p = st !== 6 && g3 < .4; quad(s0, s1, lo - .5, y, s0 / 3.2, s1 / 3.2, 40, 40 + (y - lo + .5) / 3, [p ? 33 : 12, p ? 33 : 12, 0], st === 6 ? tint : p ? PIED : mul(tint, .8)); };
    if (st === 6) zoc(0, len, base);
    if (st === 6) { quad(0, len, base, roofY, 0, len / 3.2, 0, nf, [12, 12, 0], tint); continue; }
    const street = len > 2.4 ? M.nearRoad(mx + nx * 5, mz + nz * 5, 17, e => e.cls !== 10) : null, bays = Math.max(1, Math.round(len / 3.2)), bw = len / bays, front = !!street && len > 2.8, com = front && !!street.e.eje && street.e.eje.tiendas && st !== 6, urbCom = front && !com && st < 4 && street.e.cls >= 2 && street.e.cls <= 6 && bays >= 2; let sh = shops && shops.filter(s => s.k === k);
    // solo los comercios que constan en data/look.bin.gz (registro de negocios): donde no consta ninguno no se inventa
    if (par) quad(0, len, roofY, roofY + par, 0, len / 3.2, 1.05, 1.05 + par / 3, [12, 12, ms], tint);
    // ---- planta baja: un tramo por vano
    const gl = new Array(bays).fill(12);
    if (st === 4) { for (let q = 0; q < bays; q++) gl[q] = front ? (q + (i % 3)) % 3 === 1 ? 9 : 8 : 8; }
    else if (st === 8) gl.fill(front ? 5 : 11);
    else if (len >= 2.2) {
      const door = Math.min(bays - 1, Math.floor(bays * (.25 + g2 * .5)));
      for (let q = 0; q < bays; q++) {
        const v = hash(i * 3.1 + q * 5.7 + k);
        gl[q] = !front ? (v < .5 ? 13 : v < .7 ? 24 : 12) : st === 2 ? (Math.abs(q - door) <= (bays > 6 ? 1 : 0) ? 5 : v < .75 ? LT : 12) : st === 5 ? (v < .55 ? 31 : v < .8 ? 2 : 12) : st === 7 ? (q === door ? 3 : 10) : st === 3 ? (v < .22 ? 23 : v < .4 ? 0 : v < .55 ? 13 : 12) : st === 0 ? (v < .55 ? LW : v < .75 ? 13 : 12) : v < .22 ? 29 : v < .5 ? 2 : v < .8 ? LW : 12;
      }
      if (front && st !== 2 && st !== 5 && st !== 7) { gl[door] = st === 3 ? pick([1, 7, 1], r) : st === 0 ? 1 : 3; if (bays > 1 && (st === 0 ? g3 < .6 : st === 3 ? r < .3 : g3 < .7)) gl[door ? door - 1 : 1] = 29; }
      if (tm && st === 3) for (let q = 0; q < bays; q++) { const v = hash(i * 3.1 + q * 5.7 + k); gl[q] = q === door && len > 4 ? 3 : v < .62 ? 31 : v < .74 ? 2 : 12; }
      if (sh && sh.length) { for (const s of sh) if (s.b < bays) { const mk = marcaTienda(s.n, s.c); gl[s.b] = !com && !mk.bg && hash(i + s.b * 9.7 + k) < .12 ? 2 : (mk.capa || CAPA[s.c] || 31); } }
    }
    const club = M.clubs?.get(i); // junto a la puerta de una discoteca no hay escaparate ni otro rotulo
    if (club) { const junto = q => club.some(c => Math.hypot(a.x + ux * (q + .5) * bw - c.x, a.y + uz * (q + .5) * bw - c.z) < c.r); for (let q = 0; q < bays; q++) if (junto(q)) gl[q] = 12; if (sh) sh = sh.filter(s => !junto(s.b)); }
    // en calles con pendiente, puertas, garajes y tiendas bajan hasta la acera
    const gy = gl.map((l, q) => { if (!front || !(l === 1 || l === 3 || l === 5 || l === 6 || l === 7 || l === 9 || l === 29 || l === 2 || l > 13 && l < 22 || l === 31)) return base; const H = t => M.H(a.x + ux * t * bw + nx * .6, a.y + uz * t * bw + nz * .6) + .16; return Math.min(base, Math.min(H(q), H(q + 1))); }), y1 = base + fh, gt = gy.map(g => base - g > 1.5 ? g + Math.min(3.3, Math.max(2.9, fh)) : y1); // con mucho desnivel la puerta queda a ras de calle y encima sigue el muro
    for (let q = 0, p = 0; q <= bays; q++) if (q === bays || gy[q] !== gy[p]) { if (gy[p] > lo - .3) zoc(p * bw, q * bw, gy[p]); p = q; }
    let q0 = 0; for (let q = 1; q <= bays; q++) if (q === bays || gl[q] !== gl[q0] || gy[q] !== gy[q0]) { quad(q0 * bw, q * bw, gy[q0], gt[q0], q0, q, 0, .9995, [gl[q0], gl[q0], sd0 + ms], tint); if (gt[q0] < y1) quad(q0 * bw, q * bw, gt[q0], y1, q0, q, 40 + gt[q0] / 3, 40 + y1 / 3, [12, 12, ms], tint); q0 = q; }
    // ---- plantas altas: tramos de terraza (T), ventana (W), balconcillo (F) o ciegos (P)
    const runs = [];
    if (nf > 1) {
      let P = '';
      if (st === 4) P = 'M'; else if (st === 8) P = 'G'; else if (len < 2.2) P = 'P'; else if (len < 4) P = bays > 1 ? 'S' : st === 2 ? 'S' : 'W';
      else if (st === 2) P = !front && len < 15 && per / len > 3.4 && r < .6 ? 'S' : 'T';
      else if (st === 3) P = front ? pick(['F', 'F', 'FW', 'W'], r) : 'W';
      else if (st === 0) P = front && nf > 1 && bays > 2 ? pick(['WTW', 'W', 'TW', 'WT', 'W'], g2) : 'W';
      else if (st === 7) P = 'W';
      else P = !front && g1 < .7 ? pick(['W', 'WTW', 'T'], g3) : pick(['T', 'WTTW', 'TTW', 'WWTT', 'WTW', 'T', 'WF'], g3);
      if (fx && len >= 4) P = fx.P;
      const cy = P.length > 1 ? Array.from({ length: bays }, (_, q) => P[q * P.length / bays | 0]) : new Array(bays).fill(P || 'W'); if (P.length > 1 && bays > P.length * 1.6) for (let q = 0; q < bays; q++) cy[q] = P[q % P.length];
      for (let q = 0; q < bays; q++) { if (runs.length && runs[runs.length - 1].t === cy[q]) runs[runs.length - 1].b = q + 1; else runs.push({ t: cy[q], a: q, b: q + 1 }); }
      for (const R of runs) { const l = { T: LT, W: LW, F: LF, S: 13, P: 12, M: 8, G: 11 }[R.t]; // las terrazas con volumen solo estan en el primer piso: por encima (y en los bloques lejanos) las finge el sombreador
        const imp = front && (R.t === 'T' || R.t === 'F'), v1 = !imp ? nf : near ? Math.min(nf, 1 + PISOS_CON_TERRAZA) : 1, ym = y1 + (roofY - y1) * (v1 - 1) / (nf - 1);
        if (v1 > 1) quad(R.a * bw, R.b * bw, y1, ym, R.a, R.b, 1, v1, [l, l, sd0 + ms], tint);
        // el codigo le dice que fingir, igual que lo de abajo: barandilla (rk, o 3 = muro), paño por vano o por dos,
        // forjado claro o del color del edificio, y balconcillo
        const est = 1 + (muro ? 3 : rk) + (st === 2 ? 4 : 0) + (st === 2 || g3 < .5 ? 0 : 8) + (R.t === 'F' ? 16 : 0);
        if (v1 < nf) quad(R.a * bw, R.b * bw, ym, roofY, R.a, R.b, v1, nf, [l, l, sd0 + ms + IMPOSTOR * est], tint); }
    }
    if (!near) continue;
    // ================= detalle con volumen
    const bx = (s0, s1, y0, y1, d0, d1, c, caps = 1) => {
      const P = (s, y, d) => [a.x + ux * s + nx * d, y, a.y + uz * s + nz * d], q = (p, x, y, z, c_) => G.col.quad(...p.map(v => G.col.v(v[0], v[1], v[2], x, y, z, c_)));
      q([P(s0, y0, d1), P(s1, y0, d1), P(s1, y1, d1), P(s0, y1, d1)], nx, 0, nz, c); q([P(s0, y1, d1), P(s1, y1, d1), P(s1, y1, d0), P(s0, y1, d0)], 0, 1, 0, c); q([P(s0, y0, d0), P(s1, y0, d0), P(s1, y0, d1), P(s0, y0, d1)], nx * .5, -.5, nz * .5, c);
      if (caps) { q([P(s0, y0, d0), P(s0, y0, d1), P(s0, y1, d1), P(s0, y1, d0)], -ux, 0, -uz, c); q([P(s1, y0, d1), P(s1, y0, d0), P(s1, y1, d0), P(s1, y1, d1)], ux, 0, uz, c); }
    };
    if (par && st !== 4) bx(-.06, len + .06, roofY + par - .12, roofY + par, -.12, .1, mat ? CAP : mul(tint, .97), 0);
    if (st === 3 && !teja) bx(-.05, len + .05, roofY - .22, roofY - .02, 0, .22, CAP, 0);
    if (!front) continue;
    const low = W.R <= 1, hiTrim = near && !low;
    if ((st === 3 || st === 0 || st === 7) && len > 3 && mat < 2) for (let q = 0, s = 0; q <= bays; q++) { if (q < bays && gl[q] !== 1 && gl[q] !== 7 && gl[q] !== 29 && gl[q] !== 3 && gl[q] < 14) continue; if (q * bw - s * bw > .5) bx(s * bw, q * bw, base - .1, base + .5, 0, .035, st === 3 ? PIED : mul(tint, .78), 0); s = q + 1; }
    if (hiTrim && nf > 1 && len > 3.5 && st < 5) { bx(0, len, base + fh - .07, base + fh + .03, 0, .085, CAP, 0); if (nf >= 3) bx(0, len, roofY - .14, roofY, 0, .16, CAP, 0); for (let f = 3; f < Math.min(nf, 7); f += 2) bx(0, len, base + f * fh - .05, base + f * fh + .02, 0, .06, CAP, 0); }
    if (near && nf >= 2 && len > 5.5 && st < 4 && hash(ow * 2.7 + k * 3.1) < .68) { // bajante pluvial en la esquina
      const sx = hash(i + k) < .5 ? .14 : len - .14, pipe = mat === 1 ? col('#3b3937') : mul(tint, .56);
      bx(sx - .045, sx + .045, lo - .1, roofY - .08, 0, .095, pipe, 1);
      for (let fy = base + 2.2; fy < roofY - .5; fy += 2.8) bx(sx - .065, sx + .065, fy, fy + .06, .01, .11, col('#2b2d30'), 0);
    }
    if (hiTrim && old && st === 3 && nf >= 2 && len > 4.5 && mat < 2) { // sillares de esquina en el casco antiguo
      const qCol = mul(PIED, .94);
      for (let qy = base + .3; qy < roofY - .4; qy += .72) {
        const wq = ((qy / .72 | 0) % 2) ? .36 : .22;
        bx(-.02, wq, qy, qy + .34, 0, .055, qCol, 0);
        bx(len - wq, len + .02, qy, qy + .34, 0, .055, qCol, 0);
      }
    }
    if (hiTrim) for (let q = 0; q < bays; q++) if (gl[q] === 2) bx(q * bw + .14, (q + 1) * bw - .14, gy[q] + .83 * (gt[q] - gy[q]), gy[q] + .95 * (gt[q] - gy[q]), 0, .17, GRIS);
    const rail = (s0, s1, y, d, k_ = rk) => {
      const P = (s, dd, yy, u, v) => G.rail.v(a.x + ux * s + nx * dd, yy, a.y + uz * s + nz * dd, nx, .3, nz, [u, v]), u = s1 - s0, v0 = (k_ + .02) / 3, v1 = (k_ + .98) / 3;
      G.rail.quad(P(s0, d, y, 0, v0), P(s0, d, y + 1, 0, v1), P(s1, d, y + 1, u, v1), P(s1, d, y, u, v0)); for (const s of [s0, s1]) G.rail.quad(P(s, 0, y, 0, v0), P(s, 0, y + 1, 0, v1), P(s, d, y + 1, d, v1), P(s, d, y, d, v0));
    };
    const dep = st === 2 ? 1.35 : st === 0 ? 1.1 : 1.15;
    for (const R of runs) {
      if (R.t === 'T') for (let f = 1; f < Math.min(nf, 1 + PISOS_CON_TERRAZA); f++) {
        const s0 = R.a * bw + (R.a ? .02 : .12), s1 = R.b * bw - (R.b === bays ? .12 : .02), y = base + f * fh + .05; bx(s0, s1, y - .2, y, 0, dep, st === 2 || g3 < .5 ? Cb : CAP);
        if (muro) { bx(s0, s1, y, y + .92, dep - .1, dep, Cb); bx(s0, s0 + .1, y, y + .92, 0, dep - .1, Cb); bx(s1 - .1, s1, y, y + .92, 0, dep - .1, Cb); } else rail(s0 + .03, s1 - .03, y, dep - .05);
        const un = st === 2 ? 1 : 2; for (let q = R.a + un; q < R.b; q += un) bx(q * bw - .05, q * bw + .05, y, y + (st === 2 && g1 < .6 ? 1.9 : fh - .2), 0, dep - .08, Cb);
        if (!low && st !== 2 && f < 7) for (let q = R.a; q < R.b; q += un) {
          const v = hash(i * 1.9 + f * 7.3 + q * 3.1 + k);
          if (v <= (com ? .14 : .3 + g1 * .25)) {
            const w1 = Math.min(R.b, q + un) * bw - .1, c1 = pick(com ? TCOM : TOLDO, g2), dy = v < .1 ? 1.35 : .75, P = (s, d, yy, c_) => G.col.v(a.x + ux * s + nx * d, yy, a.y + uz * s + nz * d, nx * .5, .8, nz * .5, c_), s_ = q * bw + .12, top = y + fh - .28; G.col.quad(P(s_, dep - .3, top, c1), P(w1, dep - .3, top, c1), P(w1, dep + .55, top - dy, c1), P(s_, dep + .55, top - dy, c1)); G.col.quad(P(s_, dep + .55, top - dy, c1), P(w1, dep + .55, top - dy, c1), P(w1, dep + .55, top - dy - .2, mul(c1, .85)), P(s_, dep + .55, top - dy - .2, mul(c1, .85)));
          }
          // vida real de balcon en primer piso: jardineras, toallas tendidas en costa, mesitas o cartel de venta (0 draw calls extra)
          const bs0 = q * bw + .25, bs1 = Math.min(R.b, q + un) * bw - .25, bMid = (bs0 + bs1) / 2;
          if (bs1 - bs0 > 1.3) {
            const bv = hash(i * 6.7 + q * 4.3 + k * 2.1);
            if (bv < .26) { // jardinera de terracota con plantas en la barandilla
              bx(bMid - .42, bMid + .42, y + .88, y + 1.06, dep - .16, dep + .08, col('#9e4e32'));
              bx(bMid - .38, bMid + .38, y + 1.06, y + 1.24, dep - .13, dep + .06, col('#2e6c38'));
            } else if (costaB && bv < .44) { // toalla de playa tendida sobre la barandilla en toda la costa
              const tc = pick(TOALLA, hash(bv * 37));
              bx(bMid - .34, bMid + .34, y + .42, y + .98, dep - .02, dep + .06, tc, 0);
              bx(bMid - .34, bMid + .34, y + .94, y + 1.01, dep - .12, dep + .06, mul(tc, .92), 0);
            } else if (bv < .58 && dep >= 1.1) { // mesita y dos sillas de terraza
              bx(bMid - .26, bMid + .26, y + .62, y + .67, .42, .88, col('#ece8dc'));
              bx(bMid - .04, bMid + .04, y, y + .62, .61, .69, col('#3b4046'), 0);
              bx(bMid - .62, bMid - .34, y + .38, y + .43, .48, .80, col('#c8b694'), 0);
              bx(bMid + .34, bMid + .62, y + .38, y + .43, .48, .80, col('#c8b694'), 0);
            } else if (bv > .93) { // discreto cartel naranja/rojo de SE VENDE en un balcon
              bx(bMid - .38, bMid + .38, y + .32, y + .86, dep, dep + .04, col('#c8281e'), 0);
              bx(bMid - .30, bMid + .30, y + .56, y + .72, dep + .035, dep + .048, WHITE, 0);
            }
          }
        }
      }
      else if (R.t === 'F') for (let f = 1; f < Math.min(nf, 1 + PISOS_CON_TERRAZA); f++) for (let q = R.a; q < R.b; q++) { const c_ = (q + .5) * bw, y = base + f * fh + .04; bx(c_ - .78, c_ + .78, y - .12, y, 0, .6, CAP); rail(c_ - .74, c_ + .74, y, .55, 0); }
      else if (hiTrim && R.t === 'W' && st < 4 && (LW === 24 || LW === 25 || LW === 0 || LW === 22 || LW === 23 || LW === 28)) for (let f = 1; f < Math.min(nf, 4); f++) for (let q = R.a; q < R.b; q++) for (const [x, w] of (LW === 24 || LW === 28) ? [[.35, 1.05], [1.8, 1.05]] : [[.3, 1.6]]) {
        const u0 = (q + x / 3.2) * bw - .06, u1 = (q + (x + w) / 3.2) * bw + .06;
        bx(u0, u1, base + (f + .26) * fh, base + (f + .295) * fh, 0, .12, CAP);
        bx(u0 + .02, u1 - .02, base + (f + .85) * fh, base + (f + .885) * fh, 0, .09, CAP);
        const hW = hash(i * 4.3 + f * 7.1 + q * 2.9 + x);
        if (hW < .24) { bx(u0 + .12, u1 - .12, base + (f + .295) * fh, base + (f + .44) * fh, .01, .17, col('#8d4932')); bx(u0 + .15, u1 - .15, base + (f + .44) * fh, base + (f + .56) * fh, .02, .16, col('#2e6b34')); }
        else if (hW > .84 && u1 + .65 < (q + 1) * bw) { // unidad exterior de aire acondicionado (split tipico)
          bx(u1 + .08, u1 + .62, base + (f + .32) * fh, base + (f + .52) * fh, .02, .29, col('#d9d7cf'));
          bx(u1 + .14, u1 + .36, base + (f + .35) * fh, base + (f + .49) * fh, .29, .31, col('#30353a'), 0);
        }
      }
    }
    if (st === 1 && g3 > .6 && nf > 2) bx(0, len, base + fh - .14, base + fh, 0, .14, CAP, 0);
    const bancosSet = new Set();
    if (sh) for (const s of sh) if (marcaTienda(s.n, s.c).banco) bancosSet.add(s.b);
    if (hiTrim && st < 6) bajos({ bx, gl, gy, gt, bays, bw, len, base, fh, nf, id: i * 1.37 + k * 5.1, tiendas: new Set((sh || []).map(s => s.b)), bancos: bancosSet, viejo: old, lisa: st === 2 });
    // ---- comercios reales con su rotulo 1:1 y marca autentica
    if (sh) for (const s of sh) {
      if (s.b >= bays) continue;
      const v = hash(i * 5.3 + s.b * 3.1 + k), mk = marcaTienda(s.n, s.c);
      const [bg, fg] = mk.bg ? [mk.bg, mk.fg] : pick(com && v < .55 ? RCOM : ROT[s.c] || ROT[2], hash(v * 53));
      const s0 = (s.b + .03) * bw, s1 = (s.b + .97) * bw, ya = gy[s.b] + .782 * (gt[s.b] - gy[s.b]), yb = gy[s.b] + .955 * (gt[s.b] - gy[s.b]), P = (q, y, d) => [a.x + ux * q + nx * d, y, a.y + uz * q + nz * d];
      bx(s0, s1, ya, yb, 0, .15, mul(col(bg), .92)); if (s.n && near) G.rot.push([s.n, fg, bg, [P(s0, ya, .16), P(s1, ya, .16), P(s1, yb, .16), P(s0, yb, .16)], [nx, nz], pick(FUENTE, hash(v * 91))]);
      if (hiTrim && s.n && (mk.bg || hash(v * 41) < .35) && len > 4) {
        const bn = s.n.split(/\s+/)[0] || s.n;
        bx(s0 + .04, s0 + .1, ya - .02, yb - .02, .15, .82, mul(col(bg), .85));
        G.rot.push([bn, fg, bg, [P(s0 + .105, ya - .02, .80), P(s0 + .105, ya - .02, .16), P(s0 + .105, yb - .02, .16), P(s0 + .105, yb - .02, .80)], [ux, uz], pick(FUENTE, hash(v * 91))]);
        G.rot.push([bn, fg, bg, [P(s0 + .035, ya - .02, .16), P(s0 + .035, ya - .02, .80), P(s0 + .035, yb - .02, .80), P(s0 + .035, yb - .02, .16)], [-ux, -uz], pick(FUENTE, hash(v * 91))]);
      }
      if (near && (com || s.urb || mk.bg)) { // marco arquitectonico real alrededor del escaparate
        const cm = mk.bg ? mul(col(bg), .55) : pick(MARCO2, hash(ow * 3.7 + (s.b >> 1) * 1.9 + k)), a0 = s.b * bw, a1 = a0 + bw, y0 = gy[s.b] - .1; bx(a0, a0 + .17, y0, yb, 0, .15, cm); bx(a1 - .17, a1, y0, yb, 0, .15, cm); bx(a0 + .17, a1 - .17, y0, y0 + .36, 0, .12, mul(cm, .9)); bx(a0, a1, yb, yb + .1, 0, .19, cm);
        if (!low) {
          if ((com && v >= .5 && v < .72) || (!com && v >= .55 && v < .72)) { bx(a0, a1, yb + .02, yb + .22, 0, 1.35, WHITE); for (let t = .15; t < 1.3; t += .19) bx(a0, a1, yb - .02, yb + .02, t, t + .07, GRIS); }
          else if (v >= .72 && v < .88 && !mk.farmacia && s.c !== 3 && gl[s.b] !== 2) { const oak = col('#6e4828'); bx(a0, a1, yb, yb + .12, 0, 1.25, mul(oak, .85)); for (let t = .18; t < 1.22; t += .22) bx(a0 + .04, a1 - .04, yb - .03, yb, t, t + .08, oak); }
        }
      }
      if (gl[s.b] !== 2 && !mk.banco && (mk.toldo || v < .5 || s.c < 2)) { const c1 = mk.toldo ? col(mk.toldo) : pick(com ? TCOM : TOLDO, hash(v * 17)), str = !low && (mk.rayas || (com ? v < .16 : v < .34)), m = str ? 8 : 1, top = ya - .02, cae = Math.max(.12, Math.min(.5, top - gy[s.b] - 2.12)), fal = cae > .3 ? .22 : .12, out = s.c < 2 ? 1.9 : 1.2, Q = (q, d, y, c_) => G.col.v(a.x + ux * q + nx * d, y, a.y + uz * q + nz * d, nx * .4, .85, nz * .4, c_); for (let t = 0; t < m; t++) { const t0 = s0 + (s1 - s0) * t / m, t1 = s0 + (s1 - s0) * (t + 1) / m, c_ = t % 2 ? WHITE : c1; G.col.quad(Q(t0, .15, top, c_), Q(t1, .15, top, c_), Q(t1, out, top - cae, c_), Q(t0, out, top - cae, c_)); G.col.quad(Q(t0, out, top - cae, c_), Q(t1, out, top - cae, c_), Q(t1, out, top - cae - fal, mul(c_, .85)), Q(t0, out, top - cae - fal, mul(c_, .85))); } }
      if (near) {
        const ry_ = Math.atan2(nx, nz), putSafe = (nm, t, d, rot = ry_, dy = 0) => { const p = P((s.b + t) * bw, 0, d); if (!M.insideRoad(p[0], p[2], null, .85) && M.inBuilding(p[0], p[2]) < 0) put(nm, p[0], M.H(p[0], p[2]) + .18 + dy, p[2], rot); };
        if (s.c < 2 && !M.insideRoad(mx + nx * 2.2, mz + nz * 2.2, null, .6)) { for (const t of low ? [.5] : [.25, .78]) putSafe('mesa', t, 1.75 + hash(v * 7 + t) * .5, hash(v * 13 + t) * 6, .02); if (!low && v < .55) putSafe(s.c === 0 ? 'pizarra' : 'cono', .16, .85, ry_ + .15); }
        else if (!low && gl[s.b] !== 2 && !M.insideRoad(mx + nx * 1.4, mz + nz * 1.4, null, .6)) {
          if (mk.barberia) { const pb = P(s0 + .1, gy[s.b] + 1.55, .24); put('barbero', pb[0], pb[1], pb[2], ry_); }
          else if (mk.prop) putSafe(mk.prop, .74, .78, ry_);
          else if (s.c === 2 && !mk.banco) putSafe(hash(v * 23) < .45 ? 'surf' : 'perchero', .72, .85, ry_);
          else if (s.c === 4) putSafe(v < .48 ? 'fruta' : v < .8 ? 'vitrina' : 'pizarra', .74, .78, ry_);
          else if (s.c === 5) { if (v < .42) { const pb = P(s0 + .1, gy[s.b] + 1.55, .24); put('barbero', pb[0], pb[1], pb[2], ry_); } else putSafe('maceta', .18, .65, ry_); }
          else if (s.c === 6) putSafe(v < .5 ? 'fruta' : 'maceta', .78, .72, ry_);
          else if (s.c === 7) { putSafe('barril', .2, .75, ry_); if (v < .6) putSafe('pizarra', .82, .85, ry_ - .15); }
          else if (s.c === 8) putSafe(v < .4 ? 'maceta' : v < .72 ? 'surf' : 'pizarra', .74, .82, ry_);
        }
        if (s.c === 3 || mk.farmacia) { const p = P(s0 + .1, base + fh + .5, .5); put('cruz', p[0], p[1], p[2], ry_); }
      }
    }
  }
  // ---- nombre real de hoteles y edificios publicos sobre la fachada principal
  if (name && near) {
    let bk = -1, bs = 0; for (let k = 0; k < n; k++) { if (party[k]) continue; const a = pts[k], b = pts[(k + 1) % n], len = a.distanceTo(b); if (len < 5) continue; const nx = -(b.y - a.y) / len, nz = (b.x - a.x) / len, e = M.nearRoad((a.x + b.x) / 2 + nx * 5, (a.y + b.y) / 2 + nz * 5, 22, e => e.cls < 12), s = Math.min(len, 30) * (e ? 2 : 1); if (s > bs) { bs = s; bk = k; } }
    if (bk >= 0) {
      const a = pts[bk], b = pts[(bk + 1) % n], len = a.distanceTo(b), ux = (b.x - a.x) / len, uz = (b.y - a.y) / len, nx = -uz, nz = ux, H = st === 2 ? (nf > 3 ? 1.5 : .8) : nf > 3 ? .85 : .6, w = Math.min(len - .8, name.length * H * .56), s = (len - w) / 2, y = nf > 3 ? roofY + (teja ? -1.8 : .1) : base + fh * .8, d = nf > 3 && !teja ? .12 : .16, P = (q, yy) => [a.x + ux * q + nx * d, yy, a.y + uz * q + nz * d], hot = st === 2 || /hotel|apart/i.test(name);
      G.rot.push([name, hot ? pick(['#ffffff', '#f6efdc', '#1f3b52'], g2) : '#3a3a38', hot ? pick(['#1d5a86', '#8a2f2a', '#f4f1e8'], g2) : '#ece7da', [P(s, y), P(s + w, y), P(s + w, y + H), P(s, y + H)], [nx, nz], '700 $px sans-serif']);
    }
  }
  // ================= cubiertas
  if (cu === 3 && incl) { // faldon unico: cubierta y remates de muro siguen el plano medido
    const R = teja ? G.tile : G.roof, dx = Math.cos(an), dz = Math.sin(an); let t0 = 1e9; for (const p of pts) t0 = Math.min(t0, p.x * dx + p.y * dz); const Y = p => roofY + Math.min(6, sl * (p.x * dx + p.y * dz - t0)), l = Math.hypot(1, sl), N = [-dx * sl / l, 1 / l, -dz * sl / l], uv = p => [(-p.x * dz + p.y * dx) / 2.6, (p.x * dx + p.y * dz) / 2.6];
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) { const id = t.map(q => R.v(pts[q].x, Y(pts[q]) + .02, pts[q].y, ...N, uv(pts[q]), rc)), [p, q, s] = t.map(q => pts[q]); (q.y - p.y) * (s.x - p.x) - (q.x - p.x) * (s.y - p.y) >= 0 ? R.tri(id[0], id[1], id[2]) : R.tri(id[0], id[2], id[1]); }
    for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n], ya = Y(a), yb = Y(b), len = a.distanceTo(b); if (len < .2 || ya + yb - 2 * roofY < .1) continue; const nx = -(b.y - a.y) / len, nz = (b.x - a.x) / len, V = (p, y, u) => F.v(p.x, y, p.y, nx, 0, nz, [u, 40 + y / 3], tint, [12, 12, mat * 100]); F.quad(V(a, roofY, 0), V(b, roofY, len / 3.2), V(b, yb, len / 3.2), V(a, ya, 0)); }
    if (near && area > 45 && r < .5) put('antenna', cx, Y({ x: cx, y: cz }) - .1, cz, r * 9, .9); return;
  }
  const T = teja || incl ? tejado(W, G, pts, area, roofY, rc, tint, mat, near && teja, cu > 0 ? { ty: cu, an, sl } : anyParty ? dirs : null, st, teja ? G.tile : G.roof) : null;
  if (!(teja || incl) || !T.full) {
    const tris = THREE.ShapeUtils.triangulateShape(pts, []), R = teja ? G.tile : G.roof; for (const t of tris) { const id = t.map(q => R.v(pts[q].x, roofY + .02, pts[q].y, 0, 1, 0, [pts[q].x / 3, pts[q].y / 3], rc)); const [p, q, s] = t.map(q => pts[q]); (q.y - p.y) * (s.x - p.x) - (q.x - p.x) * (s.y - p.y) >= 0 ? R.tri(id[0], id[1], id[2]) : R.tri(id[0], id[2], id[1]); }
  }
  if (!near || st === 6 || st === 4) return;
  const r2 = hash(i * 3.3); if (M.inBuilding(cx, cz) !== i) return;
  if (area < 45 && ow !== i) return;
  if (teja || incl) { if (teja && (st === 0 || st === 3)) { const q = T.cum; put('chim', q[0], q[1] - .5, q[2], q[3]); if (r < .45) put('antenna', q[0] + .8, q[1] - .3, q[2] + .4, r * 6); } return; }
  put('ac', cx + (r - .5) * 3, roofY, cz + (r2 - .5) * 3, r * 6); if (r < .5) put('antenna', cx + 1.6, roofY, cz - 1, r * 9, 1.1);
  if (area > 120 && r > .42 && r < .86) { // lucernario de cubierta plana
    const sx = cx + (r2 - .5) * 3.5, sz = cz + (r - .6) * 3.5;
    if (M.inBuilding(sx, sz) === i && M.inBuilding(sx + 1.4, sz + 1.4) === i && M.inBuilding(sx - 1.4, sz - 1.4) === i) {
      const q4 = (p0, p1, p2, p3, nx_, ny_, nz_, c_) => G.col.quad(...[p0, p1, p2, p3].map(v => G.col.v(v[0], v[1], v[2], nx_, ny_, nz_, c_)));
      const fr = col('#dcd9cf'), glc = col('#4c6e80');
      q4([sx - 1.1, roofY + .32, sz - 1.1], [sx - 1.1, roofY + .32, sz + 1.1], [sx + 1.1, roofY + .32, sz + 1.1], [sx + 1.1, roofY + .32, sz - 1.1], 0, 1, 0, glc);
      q4([sx - 1.2, roofY, sz + 1.2], [sx + 1.2, roofY, sz + 1.2], [sx + 1.2, roofY + .36, sz + 1.2], [sx - 1.2, roofY + .36, sz + 1.2], 0, 0, 1, fr);
      q4([sx + 1.2, roofY, sz - 1.2], [sx - 1.2, roofY, sz - 1.2], [sx - 1.2, roofY + .36, sz - 1.2], [sx + 1.2, roofY + .36, sz - 1.2], 0, 0, -1, fr);
      q4([sx + 1.2, roofY, sz + 1.2], [sx + 1.2, roofY, sz - 1.2], [sx + 1.2, roofY + .36, sz - 1.2], [sx + 1.2, roofY + .36, sz + 1.2], 1, 0, 0, fr);
      q4([sx - 1.2, roofY, sz - 1.2], [sx - 1.2, roofY, sz + 1.2], [sx - 1.2, roofY + .36, sz + 1.2], [sx - 1.2, roofY + .36, sz - 1.2], -1, 0, 0, fr);
    }
  }
  if (r2 > .72) for (let q = 0; q < 3; q++) { const px = cx - 2.4 + q * 1.7, pz = cz + 2.2; if (M.inBuilding(px, pz) === i) put('solar', px, roofY, pz, 0); }
  if (r2 < .16) put('tank', cx - 1.8, roofY, cz - 1.8, 0); if (st === 2) for (let q = 0; q < 4; q++) { const px = cx + (hash(i + q) - .5) * 14, pz = cz + (hash(i + q * 3.1) - .5) * 14; if (M.inBuilding(px, pz) === i) put('ac', px, roofY, pz, r * 6, 1.3); }
  if (nf > 3 && st < 3) { // casetón de escalera y ascensor alineado con el edificio
    let bl = 0, ux = 1, uz = 0; for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n], l = a.distanceTo(b); if (l > bl) { bl = l; ux = (b.x - a.x) / l; uz = (b.y - a.y) / l; } } const s = 2.2, t = 1.6, P = [[-s, -t], [s, -t], [s, t], [-s, t]].map(([x, y]) => [cx + ux * x - uz * y, cz + uz * x + ux * y]); if (!P.every(p => M.inBuilding(p[0], p[1]) === i)) return;
    P.forEach((p, q) => { const b = P[(q + 1) % 4], l = Math.hypot(b[0] - p[0], b[1] - p[1]), nx = (b[1] - p[1]) / l, nz = -(b[0] - p[0]) / l; F.quad(F.v(b[0], roofY, b[1], nx, 0, nz, [0, 1], tint, [12, q ? 12 : 12, 0]), F.v(p[0], roofY, p[1], nx, 0, nz, [l / 3.2, 1], tint, [12, 12, 0]), F.v(p[0], roofY + 2.6, p[1], nx, 0, nz, [l / 3.2, 1.87], tint, [12, 12, 0]), F.v(b[0], roofY + 2.6, b[1], nx, 0, nz, [0, 1.87], tint, [12, 12, 0])); });
    const id = P.map(p => G.roof.v(p[0], roofY + 2.6, p[1], 0, 1, 0, [p[0] / 3, p[1] / 3], rc)); G.roof.quad(id[0], id[3], id[2], id[1]);
  }
}
// tejado inclinado sobre cualquier planta: rectangulos maximos en el eje del edificio, cada uno a dos o cuatro aguas
function tejado(W, G, pts, area, y, c, tint, mat, near, dirs, st, Tl) {
  const med = dirs && dirs.ty ? dirs : null, PD = med ? Math.max(.12, med.sl) : .36, TOPE = med ? 7 : 3.4; if (med) dirs = null;
  const n = pts.length; let best = null; const E = []; for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n], l = a.distanceTo(b); if (l > 1) E.push([l, (b.x - a.x) / l, (b.y - a.y) / l]); } E.sort((a, b) => b[0] - a[0]);
  for (const [, ux, uz] of E.slice(0, 8)) { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of pts) { const u = p.x * ux + p.y * uz, v = -p.x * uz + p.y * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const s = (u1 - u0) * (v1 - v0); if (!best || s < best.s - .5) best = { s, ux, uz, u0, u1, v0, v1 }; }
  if (!best) return { full: false, cum: [pts[0].x, y, pts[0].y, 0] };
  const { ux, uz } = best, loc = pts.map(p => [p.x * ux + p.y * uz, -p.x * uz + p.y * ux]), w = (u, v, h) => [u * ux - v * uz, h, u * uz + v * ux]; let R = [], full = area / best.s > .8;
  if (full) R = [[best.u0, best.u1, best.v0, best.v1]];
  else {
    const ax = q => { const l = loc.map(p => p[q]).sort((a, b) => a - b), r = []; for (const v of l) if (!r.length || v - r[r.length - 1] > (n > 14 ? 1.3 : .7)) r.push(v); return r.slice(0, 13); }, U = ax(0), V = ax(1), a = U.length - 1, b = V.length - 1, In = [], cov = [];
    const ins = (x, z) => { let s = false; for (let i = 0, j = n - 1; i < n; j = i++) { const p = loc[i], q = loc[j]; if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) s = !s; } return s; };
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { In.push(ins((U[i] + U[i + 1]) / 2, (V[j] + V[j + 1]) / 2)); cov.push(false); }
    let done = 0; for (let t = 0; t < 4 && done < area * .92; t++) {
      let B = null; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { let jm = b; for (let i2 = i; i2 < a; i2++) { let j2 = j; while (j2 < jm && In[i2 * b + j2]) j2++; jm = j2; if (jm === j) break; let nw = 0; for (let p = i; p <= i2; p++) for (let q = j; q < jm; q++) if (!cov[p * b + q]) nw += (U[p + 1] - U[p]) * (V[q + 1] - V[q]); const all = (U[i2 + 1] - U[i]) * (V[jm] - V[j]), sc = nw + all * .15; if (nw > 5 && (!B || sc > B.sc)) B = { sc, nw, i, i2, j, jm }; } }
      if (!B) break; for (let p = B.i; p <= B.i2; p++) for (let q = B.j; q < B.jm; q++) cov[p * b + q] = true; done += B.nw; R.push([U[B.i], U[B.i2 + 1], V[B.j], V[B.jm]]);
    }
  }
  const face = (vs, k = 1) => { const [A, B, D] = [vs[0], vs[1], vs[vs.length - 1]], e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [D[0] - A[0], D[1] - A[1], D[2] - A[2]]; let nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0]; const l = (Math.hypot(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1); nx /= l; ny /= l; nz /= l; const el = Math.hypot(...e) || 1, E = e.map(v => v / el), S = [ny * E[2] - nz * E[1], nz * E[0] - nx * E[2], nx * E[1] - ny * E[0]], cc = k === 1 ? c : c.map(v => v * k), id = vs.map(v => { const q = [v[0] - A[0], v[1] - A[1], v[2] - A[2]]; return Tl.v(v[0], v[1], v[2], nx, ny, nz, [(q[0] * E[0] + q[1] * E[1] + q[2] * E[2]) / 2.6, (q[0] * S[0] + q[1] * S[1] + q[2] * S[2]) / 2.6], cc); }); for (let q = 1; q < id.length - 1; q++) Tl.tri(id[0], id[q], id[q + 1]); };
  let top = null; const CK = [.62, .4, .28];
  for (const [a0, a1, b0, b1] of R) {
    const W_ = a1 - a0, D_ = b1 - b0, e = near ? st === 0 ? .42 : .3 : .3, u0 = a0 - e, u1 = a1 + e, v0 = b0 - e, v1 = b1 + e, m = Math.min(W_, D_) / 2, rh = Math.min(TOPE, (m + e) * PD), yy = y - e * .1, my = yy + rh, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2; let gable = null; // eje de la cumbrera: 0 a lo largo de u, 1 de v
    if (med) { if (med.ty === 1) gable = Math.abs(Math.cos(med.an) * ux + Math.sin(med.an) * uz) > .7 ? 0 : 1; else if (Math.max(W_, D_) > m * 7) gable = W_ > D_ ? 0 : 1; } else if (dirs && dirs.length) { let s = 0; for (const [dx, dz] of dirs) s += Math.abs(dx * ux + dz * uz) > .7 ? 1 : -1; gable = s > 0 ? 1 : 0; } else if (Math.max(W_, D_) > m * 5) gable = W_ > D_ ? 0 : 1;
    if (gable !== null) { const wl = (P, Q, T_) => { const nx = -(Q[2] - P[2]), nz = Q[0] - P[0], l = Math.hypot(nx, nz) || 1, id = [P, Q, T_].map((v, q) => G.fac.v(v[0], v[1], v[2], nx / l, 0, nz / l, [q === 0 ? 0 : q === 1 ? l / 3.2 : l / 6.4, 40 + v[1] / 3], tint, [12, 12, mat * 100])); G.fac.tri(...id); };
      if (gable === 0) { const h = Math.min(TOPE, (D_ / 2 + e) * PD), t = yy + h; face([w(u0, v1, yy), w(u1, v1, yy), w(u1, cv, t), w(u0, cv, t)]); face([w(u1, v0, yy), w(u0, v0, yy), w(u0, cv, t), w(u1, cv, t)]); wl(w(a1, b1, y), w(a1, b0, y), w(a1, cv, t - .08)); wl(w(a0, b0, y), w(a0, b1, y), w(a0, cv, t - .08)); if (!top || t > top[1]) top = [...w(cu, cv + .5, t)]; }
      else { const h = Math.min(TOPE, (W_ / 2 + e) * PD), t = yy + h; face([w(u1, v1, yy), w(u1, v0, yy), w(cu, v0, t), w(cu, v1, t)]); face([w(u0, v0, yy), w(u0, v1, yy), w(cu, v1, t), w(cu, v0, t)]); wl(w(a0, b1, y), w(a1, b1, y), w(cu, b1, t - .08)); wl(w(a1, b0, y), w(a0, b0, y), w(cu, b0, t - .08)); if (!top || t > top[1]) top = [...w(cu + .5, cv, t)]; }
    } else if (W_ >= D_) { const p = w(u0 + m + e, cv, my), q = w(u1 - m - e, cv, my); face([w(u0, v1, yy), w(u1, v1, yy), q, p]); face([w(u1, v0, yy), w(u0, v0, yy), p, q]); face([w(u1, v1, yy), w(u1, v0, yy), q]); face([w(u0, v0, yy), w(u0, v1, yy), p]); if (!top || my > top[1]) top = [...w(cu, cv + .6, my)]; }
    else { const p = w(cu, v0 + m + e, my), q = w(cu, v1 - m - e, my); face([w(u0, v1, yy), w(u1, v1, yy), q]); face([w(u1, v0, yy), w(u0, v0, yy), p]); face([w(u1, v1, yy), w(u1, v0, yy), p, q]); face([w(u0, v0, yy), w(u0, v1, yy), q, p]); if (!top || my > top[1]) top = [...w(cu + .6, cv, my)]; }
    if (near) { // alero: canto de teja y vuelo por debajo
      const P = [w(u0, v1, yy), w(u1, v1, yy), w(u1, v0, yy), w(u0, v0, yy)]; for (let q = 0; q < 4; q++) { if (gable === 0 && q % 2 || gable === 1 && !(q % 2)) continue; const a = P[q], b = P[(q + 1) % 4], nx = b[2] - a[2], nz = -(b[0] - a[0]), l = -(Math.hypot(nx, nz) || 1); G.col.quad(...[[a, -.13], [b, -.13], [b, .02], [a, .02]].map(([p, d]) => G.col.v(p[0], p[1] + d, p[2], nx / l, 0, nz / l, CK))); }
      G.col.quad(...P.map(p => G.col.v(p[0], p[1] - .13, p[2], 0, -1, 0, [.55, .47, .38])));
    }
  }
  return { full, cum: top ? [...top, Math.atan2(ux, uz)] : [pts[0].x, y, pts[0].y, 0] };
}
