// Quien es cada cual. De un solo numero (look) salen siempre el mismo caracter, el mismo oficio, la misma manera de andar y la
// misma ropa: la misma persona es la misma para todos los jugadores y cada vez que te la cruzas.
const fijo = (n, k) => { const s = Math.sin((n || 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
const va = (a, b, k) => a + (b - a) * k;

// maneras de andar: ritmo (velocidad), paso (largo), cadera, brazo, bote, encorva (rad, + hacia delante), ancho (separacion de
// pies), punta (abre los pies), codo (doblado), cabeza (gacha +), balanceo de hombros
export const ANDARES = {
  energico: { ritmo: 1.22, paso: .96, cadera: .9, brazo: 1.45, bote: 1.35, encorva: .035, ancho: 1, punta: 0, codo: -.16, cabeza: -.03, hombros: 1.1 },
  cansino: { ritmo: .78, paso: 1.06, cadera: 1.1, brazo: .5, bote: .5, encorva: .085, ancho: 1.05, punta: .05, codo: .04, cabeza: .15, hombros: .7 },
  chulo: { ritmo: .92, paso: 1.05, cadera: 1.15, brazo: 1.25, bote: 1.2, encorva: -.05, ancho: 1.28, punta: .14, codo: -.1, cabeza: -.07, hombros: 2.3 },
  timido: { ritmo: .95, paso: .9, cadera: .7, brazo: .45, bote: .8, encorva: .06, ancho: .8, punta: -.03, codo: -.2, cabeza: .2, hombros: .5 },
  elegante: { ritmo: 1, paso: 1.05, cadera: 1.75, brazo: .85, bote: .9, encorva: -.03, ancho: .55, punta: .03, codo: -.05, cabeza: -.05, hombros: .7 },
  mayor: { ritmo: .62, paso: .8, cadera: .6, brazo: .5, bote: .4, encorva: .15, ancho: 1.18, punta: .12, codo: -.25, cabeza: .12, hombros: .8 },
  deportista: { ritmo: 1.15, paso: 1.06, cadera: .85, brazo: 1.3, bote: 1.5, encorva: .01, ancho: 1.02, punta: 0, codo: -.3, cabeza: -.03, hombros: 1.2 },
  normal: { ritmo: 1, paso: 1, cadera: 1, brazo: 1, bote: 1, encorva: 0, ancho: 1, punta: .02, codo: 0, cabeza: 0, hombros: 1 },
};
const ROPA = { // tintes sobre el tejido de cada modelo
  sobria: ['#8f9bb5', '#6f7686', '#b9a99a', '#4d5666', '#a7a094', '#5d5148'], clara: ['#ffffff', '#f3ece0', '#e6d2b8', '#dfe7ef', '#f6efe6'], viva: ['#ff8f6b', '#ffd35c', '#67c8c0', '#ff9fb8', '#8fd16a', '#7fb2ff'],
  oscura: ['#3c3f49', '#55424e', '#37485a', '#4a4a4a', '#5a3c3c'], pastel: ['#f6c9d0', '#cfe3d4', '#cfd8f2', '#f4e3b8', '#e0cdea'], sport: ['#59c7f2', '#ff6f59', '#b6f05a', '#f2f4f7', '#4f5bd5'],
};
const GUSTO = { deportista: ['sport', 'sport', 'clara'], turista: ['viva', 'clara', 'pastel'], trabajador: ['sobria', 'sobria', 'oscura'], nocturno: ['oscura', 'viva', 'oscura'], residente: ['pastel', 'sobria', 'clara'] };
const PELO = ['#2b1d14', '#4f3422', '#6e4a2c', '#9a6b3c', '#1a1614', '#c79a5b'], CANA = ['#b9b6b0', '#d8d6d1', '#8f8c87'], TINTE = ['#c2367a', '#3f7bd6', '#37b28a', '#8a4fd1', '#e5533d'];
const MANIAS = ['movil', 'canta', 'mira', 'estira', 'reloj', null, null, null];

const NOMBRES_F = ['Marta', 'Laia', 'Lucía', 'Paula', 'Núria', 'Carla', 'Sofía', 'Elena', 'Anna', 'Irene', 'Emma', 'Claire', 'Hannah', 'Julia'];
const NOMBRES_M = ['Jordi', 'Marc', 'Pol', 'Sergi', 'Pablo', 'David', 'Carlos', 'Oriol', 'Adrià', 'Lucas', 'Tom', 'Daniel', 'Nico', 'Hugo'];
const NOMBRES_EN_F = ['Emma', 'Sophie', 'Chloe', 'Hannah', 'Lucy', 'Grace'];
const NOMBRES_EN_M = ['Tom', 'Liam', 'Jack', 'Oliver', 'Ben', 'Sam'];
const NOMBRES_FR_F = ['Claire', 'Léa', 'Camille', 'Chloé', 'Manon', 'Inès'];
const NOMBRES_FR_M = ['Lucas', 'Hugo', 'Théo', 'Louis', 'Léo', 'Jules'];
const NOMBRES_DE_F = ['Hannah', 'Lena', 'Mia', 'Laura', 'Anna', 'Marie'];
const NOMBRES_DE_M = ['Lukas', 'Jonas', 'Felix', 'Leon', 'Tim', 'Max'];

export const rolDe = look => { const r = fijo(look, 9); return r < .11 ? 'deportista' : r < .36 ? 'turista' : r < .58 ? 'trabajador' : r < .72 ? 'nocturno' : 'residente'; };
export const caracter = look => ({ valor: fijo(look, 1), curioso: fijo(look, 2), civico: fijo(look, 3), sociable: fijo(look, 4), paciencia: fijo(look, 5) });
// idioma estable por persona: locales en español/catalan; turistas con proporcion realista sin saltar de idioma
export function idiomaDe(look, rol = rolDe(look)) {
  const r = fijo(look, 41);
  if (rol === 'turista') return r < .50 ? 'es' : r < .70 ? 'en' : r < .82 ? 'fr' : r < .92 ? 'de' : 'ca';
  return r < .76 ? 'es' : 'ca';
}
export function arquetipoDe(t, rol = 'residente') {
  if (t.sociable < .24 && t.paciencia < .45) return 'malhumorado';
  if (t.valor < .30 && t.sociable < .45) return 'timido';
  if (t.valor > .72 && t.civico > .50) return 'valiente';
  if (t.curioso > .72 && t.sociable > .48) return 'cotilla';
  if (t.civico > .72) return 'civico';
  if (t.paciencia < .28) return 'prisas';
  if (rol === 'nocturno' && t.sociable > .50) return 'fiestero';
  if (t.sociable > .66) return 'amable';
  return 'tranquilo';
}
export function nombreDe(look, fem = null, idioma = idiomaDe(look)) {
  const esMujer = fem === null ? fijo(look, 43) < .5 : !!fem;
  const pick = L => L[(fijo(look, 47) * L.length) | 0];
  if (idioma === 'en') return pick(esMujer ? NOMBRES_EN_F : NOMBRES_EN_M);
  if (idioma === 'fr') return pick(esMujer ? NOMBRES_FR_F : NOMBRES_FR_M);
  if (idioma === 'de') return pick(esMujer ? NOMBRES_DE_F : NOMBRES_DE_M);
  return pick(esMujer ? NOMBRES_F : NOMBRES_M);
}
const memoria = new Map();
export function persona(look) {
  let P = memoria.get(look); if (P) return P;
  const t = caracter(look), rol = rolDe(look), e = fijo(look, 21), mayor = rol !== 'deportista' && rol !== 'nocturno' && e > .8, prisa = 1 - t.paciencia;
  const idioma = idiomaDe(look, rol), arquetipo = arquetipoDe(t, rol);
  // el andar sale del caracter: se puntua cada manera y se queda la que mas le pega
  const N = { energico: prisa * .9 + (rol === 'trabajador' ? .3 : 0), cansino: t.paciencia * .55 + (1 - t.sociable) * .35, chulo: t.valor * .75 + (1 - t.civico) * .45 + (rol === 'nocturno' ? .25 : 0) - .15, timido: (1 - t.valor) * .6 + (1 - t.sociable) * .5, elegante: t.sociable * .6 + t.civico * .4 + (rol === 'nocturno' ? .15 : 0) - .1, deportista: rol === 'deportista' ? 2 : 0, normal: .62, mayor: mayor ? 2 : 0 };
  let andar = 'normal', nota = -1; for (const k in N) { const v = N[k] + fijo(look, 30 + k.length + k.charCodeAt(0)) * .5; if (v > nota) { nota = v; andar = k; } }
  const B = ANDARES[andar], A = {}; for (const k in B) A[k] = B[k] * (1 + (fijo(look, 50 + k.length * 3 + k.charCodeAt(1)) - .5) * .28); // nadie anda igual que otro del mismo estilo
  const g = GUSTO[rol], pal = ROPA[fijo(look, 22) < .12 + t.sociable * .2 ? 'viva' : g[fijo(look, 23) * g.length | 0]], r = k => fijo(look, k);
  const tinte = rol === 'nocturno' && r(25) < .16 || t.valor > .85 && r(25) < .1;
  const complexion = va(.93, 1.08, r(59)) * (rol === 'deportista' ? .98 : 1);
  const talla = va(.93, 1.07, r(3)) * (mayor ? .97 : 1);
  const masaK = Math.max(.78, Math.min(1.28, talla * complexion * complexion));
  P = { t, rol, idioma, arquetipo, mayor, andar, A, ropa: pal[r(24) * pal.length | 0], talla, complexion, masaK, pelo: tinte ? TINTE[r(26) * TINTE.length | 0] : mayor ? CANA[r(26) * CANA.length | 0] : PELO[r(26) * PELO.length | 0], peinado: tinte ? (r(27) < .5 ? 'mohicano' : 'degradado') : null,
    gorra: r(4) < ({ deportista: .6, turista: .5, trabajador: .18, nocturno: .25, residente: .2 })[rol], bolso: r(7) < ({ deportista: .12, turista: .6, trabajador: .35, nocturno: .2, residente: .28 })[rol], mania: MANIAS[r(28) * MANIAS.length | 0] };
  if (memoria.size > 6000) memoria.clear(); memoria.set(look, P); return P;
}
