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

export const PRESETS_PERSONAJE = [
  { id: 'verano', nombre: 'Verano', estilo: { look: 0, ropa: '#e05a47', gorra: '#e9e6de', bolso: '#c9c2b0', pelo: 'natural', colorPelo: '#4f3422', barba: 'ninguna' } },
  { id: 'local', nombre: 'Local', estilo: { look: 10, ropa: '#1f5fa8', gorra: '', bolso: '', pelo: 'degradado', colorPelo: '#1b1816', barba: 'corta' } },
  { id: 'urbano', nombre: 'Urbano', estilo: { look: 12, ropa: '#1c1e24', gorra: '#16181d', bolso: '#17181b', pelo: 'pompadour', colorPelo: '#4f3422', barba: 'ninguna' } },
  { id: 'costa', nombre: 'Costa', estilo: { look: 7, ropa: '#148f8b', gorra: '', bolso: '#5f4126', pelo: 'largo', colorPelo: '#c9a050', barba: 'ninguna' } },
  { id: 'noche', nombre: 'Noche', estilo: { look: 15, ropa: '#6a3d9a', gorra: '', bolso: '#7d1f26', pelo: 'rizado', colorPelo: '#1b1816', barba: 'completa' } },
];

export function estiloAleatorio(semilla = Math.random() * 1e6 | 0, totalModelos = 32) {
  const h = k => { const s = Math.sin((semilla + 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  const pick = (L, k) => L[Math.floor(h(k) * L.length)][0];
  return normalizaEstilo({
    look: Math.floor(h(1) * Math.max(1, totalModelos)),
    ropa: pick(ROPA, 2),
    gorra: h(3) < .4 ? pick(GORRAS.slice(1), 4) : '',
    bolso: h(5) < .45 ? pick(BOLSOS.slice(1), 6) : '',
    pelo: pick(PELOS, 7),
    colorPelo: pick(COLORES_PELO.slice(0, 6), 8),
    barba: h(9) < .45 ? pick(BARBAS.slice(1), 10) : 'ninguna',
  });
}

