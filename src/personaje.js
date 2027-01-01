// Apariencia persistente del jugador: personaje base, ropa, gorra, bolso, peinado, color de pelo y barba.
// Modulo puro (sin Three.js ni DOM) para poder probarlo en Node.

export const ROPA = [
  ['#ffffff', 'Blanco Salou'],
  ['#1f5fa8', 'Azul mar'],
  ['#e05a47', 'Coral playa'],
  ['#1c1e24', 'Negro noche'],
  ['#2d6a4f', 'Verde pino'],
  ['#d4a359', 'Ocre arena'],
  ['#9e1f2d', 'Rojo Tarraco'],
  ['#6a3d9a', 'Morado club'],
  ['#6b7280', 'Gris urbano'],
  ['#e8dcc4', 'Crema verano'],
  ['#148f8b', 'Turquesa'],
  ['#d9a01b', 'Mostaza'],
];

export const GORRAS = [
  ['', 'Sin gorra'],
  ['#16181d', 'Negra'],
  ['#b3202c', 'Roja'],
  ['#e9e6de', 'Blanca'],
  ['#1f3d75', 'Azul marino'],
  ['#6a5138', 'Arena'],
  ['#2f5a3c', 'Verde'],
];

export const BOLSOS = [
  ['', 'Sin bolso'],
  ['#17181b', 'Negro'],
  ['#5f4126', 'Cuero'],
  ['#26354f', 'Marino'],
  ['#7d1f26', 'Burdeos'],
  ['#c9c2b0', 'Lino'],
];

export const PELOS = [
  ['natural', 'Natural', 0],
  ['rapado', 'Rapado', 8],
  ['degradado', 'Degradado', 12],
  ['pompadour', 'Tupé', 14],
  ['largo', 'Melena', 16],
  ['rizado', 'Rizado', 15],
  ['trenzados', 'Trenzas', 18],
  ['mohicano', 'Cresta', 14],
];

export const COLORES_PELO = [
  ['#1b1816', 'Negro', 0],
  ['#4f3422', 'Castaño', 6],
  ['#c9a050', 'Rubio', 10],
  ['#9c3f1d', 'Pelirrojo', 10],
  ['#7c7e82', 'Gris', 8],
  ['#e3dfd3', 'Platino', 14],
  ['#2563eb', 'Azul', 16],
  ['#db2777', 'Rosa', 16],
];

export const BARBAS = [
  ['ninguna', 'Afeitado', 6],
  ['corta', 'Barba corta', 8],
  ['completa', 'Barba completa', 10],
  ['bigote', 'Bigote', 7],
];

export const ESTILO_DEF = Object.freeze({
  look: 0,
  ropa: '#ffffff',
  gorra: '',
  bolso: '',
  pelo: 'natural',
  colorPelo: '#4f3422',
  barba: 'ninguna',
});

const enLista = (v, L, def) => L.some(x => x[0] === v) ? v : def;

export function normalizaEstilo(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const look = Number.isInteger(o.look) ? Math.max(0, Math.min(9999, o.look)) : 0;
  return {
    look,
    ropa: enLista(o.ropa, ROPA, ESTILO_DEF.ropa),
    gorra: enLista(o.gorra, GORRAS, ESTILO_DEF.gorra),
    bolso: enLista(o.bolso, BOLSOS, ESTILO_DEF.bolso),
    pelo: enLista(o.pelo, PELOS, ESTILO_DEF.pelo),
    colorPelo: enLista(o.colorPelo, COLORES_PELO, ESTILO_DEF.colorPelo),
    barba: enLista(o.barba, BARBAS, ESTILO_DEF.barba),
  };
}

// estilo temporal para turnos de servicio (policia local o socorrista)
export function estiloServicio(base, servicio) {
  const e = normalizaEstilo(base);
  if (servicio === 'policia') return { ...e, uniforme: 1, gorra: '#0e1730', bolso: '' };
  if (servicio === 'socorrista') return { ...e, ropa: '#d92626', gorra: '#f6c927', bolso: '#e03131', servicio: 'socorrista' };
  return e;
}

export function etiquetaLista(L, id) {
  return L.find(x => x[0] === id)?.[1] || L[0][1];
}
