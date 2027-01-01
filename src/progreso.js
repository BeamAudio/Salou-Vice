// Progresion y cosas compartidas, sin pantalla ni servidor. Lo que es igual para todos (eventos, retos, contratos) sale del
// reloj real: dos jugadores conectados a la misma hora calculan exactamente lo mismo.
export const TITULOS = ['Guiri recién llegado', 'Turista de pulsera', 'Habitual del paseo', 'Vecino de temporada', 'Vecino empadronado', 'Alma de la fiesta', 'Salouenc', 'Patrón del puerto', 'Rey del paseo', 'Leyenda de la Costa Daurada'];
export const VENTAJAS = [[3, 'Contratos de dos estrellas'], [5, 'Fondo físico: te cansas un 30 % menos'], [8, 'Contratos de tres estrellas'], [10, 'Buen nombre: +15 % en eventos y contratos'], [15, 'Duro de pelar: te sueltas con la mitad de esfuerzo']];
// experiencia total para llegar a un nivel: los primeros salen en minutos, los ultimos en semanas
export const xpPara = n => n <= 1 ? 0 : Math.round(70 * (n - 1) ** 1.65);
export const nivelDe = xp => { let n = 1; while (n < 99 && xp >= xpPara(n + 1)) n++; return n; };
export const tituloDe = n => TITULOS[Math.min(TITULOS.length - 1, Math.floor((n - 1) / 4))];

// azar repetible a partir de un numero
export function semilla(s) { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- eventos en vivo: uno cada 8 minutos, abierto los 6 primeros
export const CADA = 480, ABIERTO = 360;
export const TIPOS = {
  plaza: { n: 'Rey de la plaza', d: 'Aguanta dentro del círculo. Con más gente, los puntos valen doble', r: 16 },
  billetes: { n: 'Lluvia de billetes', d: 'Recoge todos los que puedas: cada minuto cae otra tanda', r: 55 },
  carrera: { n: 'Carrera relámpago', d: 'Seis controles, el vehículo que quieras. Cuenta tu mejor tiempo', r: 10 },
  tesoro: { n: 'El tesoro del pirata', d: 'Está escondido por aquí. Frío, templado, caliente…', r: 230 },
  coche: { n: 'Se busca deportivo', d: 'Encuentra el coche amarillo y tráelo entero', r: 10 },
  fuegos: { n: 'Castillo de fuegos', d: 'Todo el mundo a la playa: cuanto más te quedes, más ganas', r: 80 },
};
export const LUGARES = [ // nombre, latitud, longitud
  ['la plaza de Europa', 41.0770, 1.1440], ['el Passeig de Jaume I', 41.0742, 1.1335], ['el puerto de Salou', 41.0726, 1.1283], ['Carles Buïgas', 41.0741, 1.1471], ['la zona de Barcelona', 41.0769, 1.1338],
  ['el Cap Salou', 41.0635, 1.1650], ['La Pineda', 41.0780, 1.1815], ['Vilafortuny', 41.0702, 1.0945], ['el puerto de Cambrils', 41.0668, 1.0610], ['Via Roma', 41.0785, 1.1404],
];
export function evento(seg) {
  const k = Math.floor(seg / CADA), r = semilla(k), claves = Object.keys(TIPOS), pasado = semilla(k - 1); let tipo = claves[Math.floor(r() * claves.length)];
  if (tipo === claves[Math.floor(pasado() * claves.length)]) tipo = claves[(claves.indexOf(tipo) + 1) % claves.length]; // casi nunca dos iguales seguidos
  const u = r(), i = tipo === 'fuegos' ? 1 : u < .72 ? Math.floor(r() * 5) : Math.floor(r() * LUGARES.length); // casi siempre en Salou, para coincidir
  const va = seg - k * CADA; return { k, tipo, lugar: i, queda: ABIERTO - va, abierto: va < ABIERTO, proximo: CADA - va, va };
}
// clasificacion: [{ id, n, pts }] de mas a menos
export const clasifica = L => L.filter(q => q.pts > 0).sort((a, b) => b.pts - a.pts || (a.id < b.id ? -1 : 1));
export function premio(puesto, cuantos, nivel) { // participar siempre paga; ganar a otros, mas
  const podio = cuantos > 1 ? [90, 50, 25][puesto] || 0 : 20, k = nivel >= 10 ? 1.15 : 1; return { eur: Math.round((35 + podio) * k), xp: 60 + (cuantos > 1 ? [80, 50, 30][puesto] || 10 : 0) };
}

// ---- retos del dia: tres, los mismos para todos
export const RETOS = [ // clave, texto, cuanto, experiencia, euros
  ['km', 'Conduce 6 km', 6000, 70, 30], ['andar', 'Camina 1,5 km', 1500, 70, 30], ['bici', 'Pedalea 2 km en bici', 2000, 90, 40], ['cobrado', 'Gana 250 €', 250, 80, 30], ['evento', 'Participa en 2 eventos en vivo', 2, 110, 60],
  ['contrato', 'Completa 2 contratos', 2, 110, 60], ['sorpresa', 'Resuelve 2 sorpresas de la calle', 2, 90, 45], ['sitio', 'Descubre 2 monumentos', 2, 90, 40], ['choca', 'Choca los cinco con otro jugador', 1, 80, 40], ['escapa', 'Despista a la policía', 1, 100, 50],
  ['suelta', 'Suéltate de alguien que te agarre', 1, 80, 35], ['podio', 'Acaba en el podio de un evento', 1, 120, 70],
];
export const dia = (ms = Date.now()) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 6e4) / 864e5);
export function retosDe(d) { const r = semilla(d * 7 + 3), L = [...RETOS], S = []; while (S.length < 3) S.push(...L.splice(Math.floor(r() * L.length), 1)); return S; }
// racha de dias seguidos cumpliendo los tres: multiplica el premio hasta x2
export const racha = (ultimo, hoy, n) => ultimo === hoy ? n : ultimo === hoy - 1 ? n + 1 : 1;
export const multRacha = n => Math.min(2, 1 + .1 * Math.max(0, n - 1));

// ---- contratos: tres ofertas cada 10 minutos, montadas con piezas
const CLIENTES = ['Toni, el del restaurante', 'La Rosa del mercado', 'Un guiri con prisa', 'El patrón del puerto', 'Una DJ sin furgoneta', 'La abuela Mercè', 'El conserje del hotel', 'Un youtuber perdido', 'El Rubio', 'La alcaldesa (extraoficialmente)'];
const COSAS = ['una paella para doce', 'un flotador con forma de flamenco', 'la tarta de una boda', 'un maletín que no hay que abrir', 'seis sombrillas', 'un loro bastante maleducado', 'los altavoces de la fiesta', 'una caja de gambas vivas', 'el traje del novio', 'un gnomo de jardín robado'];
export const CONDICION = {
  tiempo: 'contrarreloj', limpio: 'sin que te busque la policía', fragil: 'sin un solo golpe', moto: 'en moto o vespa', bici: 'en bicicleta', noche: 'solo de noche',
};
export function contratos(seg, nivel = 1) {
  const k = Math.floor(seg / 600), tope = nivel >= 8 ? 3 : nivel >= 3 ? 2 : 1;
  return [0, 1, 2].map(i => {
    const r = semilla(k * 3 + i + 9e6), de = L => L[Math.floor(r() * L.length)], est = i + 1, C = ['tiempo', 'limpio', 'fragil', 'moto', 'noche', 'bici'], cond = est === 1 ? [] : est === 2 ? [de(C)] : ['tiempo', de(['limpio', 'fragil', 'moto'])];
    return { id: k * 3 + i, est, cliente: de(CLIENTES), cosa: de(COSAS), paradas: est === 1 ? 1 : est === 2 ? 2 : 3, cond, giro: r() * 6.283, lejos: 260 + est * 190 + r() * 200, eur: 28 + est * 34 + Math.floor(r() * 18), xp: 40 + est * 45, bloqueado: est > tope };
  });
}
