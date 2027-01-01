// Sistema de noticias locales (Diario de Salou): alcalde con politicas municipales que cambian el mercado
// y noticias generadas de forma natural a partir de sucesos reales de NPCs y acciones del jugador.
// Modulo puro (sin Three.js ni DOM) para poder probarlo en Node.
import { azar } from './core/semilla.js';

export const MAX_NOTICIAS = 30;
export const ORDENANZAS = [
  {
    id: 'refuerzo_policial',
    titulo: 'Más patrullas en la calle',
    resumen: 'El alcalde refuerza la vigilancia nocturna en Carles Buïgas y el paseo.',
    titular: 'Alcaldía activa un dispositivo especial de Policía Local en los ejes de ocio',
    inmoK: 1.04, poliK: 1.25, socorristaK: 1.0, ocioK: 1.0,
  },
  {
    id: 'plan_vivienda',
    titulo: 'Plan de vivienda local',
    resumen: 'Nuevas ayudas municipales moderan el precio de estudios y pisos.',
    titular: 'El Ayuntamiento aprueba incentivos para abaratar el acceso a la vivienda',
    inmoK: 0.90, poliK: 1.0, socorristaK: 1.0, ocioK: 1.0,
  },
  {
    id: 'playas_limpias',
    titulo: 'Bandera azul y playas',
    resumen: 'Mayor presupuesto de salvamento y limpieza en Llevant y Ponent.',
    titular: 'Salou amplía turnos de socorristas ante el aumento de bañistas en la costa',
    inmoK: 1.07, poliK: 1.0, socorristaK: 1.35, ocioK: 1.05,
  },
  {
    id: 'regulacion_terrazas',
    titulo: 'Control de horarios y ruido',
    resumen: 'Más inspecciones en terrazas y locales; suben los avisos vecinales.',
    titular: 'El consistorio limita el volumen nocturno tras las quejas de los vecinos',
    inmoK: 1.02, poliK: 1.15, socorristaK: 1.0, ocioK: 0.92,
  },
  {
    id: 'obras_paseo',
    titulo: 'Obras en el frente marítimo',
    resumen: 'Reurbanización y carriles bici que revalorizan Cap Salou y el centro.',
    titular: 'Comienzan las obras de mejora urbana en el paseo y las aceras principales',
    inmoK: 1.12, poliK: 1.0, socorristaK: 1.0, ocioK: 0.96,
  },
  {
    id: 'fiesta_mayor',
    titulo: 'Semana de Fiesta Mayor',
    resumen: 'Aumentan los clientes en restaurantes, tiendas y el movimiento en calle.',
    titular: 'El alcalde inaugura la programación festiva con conciertos y gran afluencia',
    inmoK: 1.05, poliK: 1.1, socorristaK: 1.15, ocioK: 1.3,
  },
];

const TITULARES_ALCALDE_EXTRA = [
  'Alcaldía defiende el balance turístico y promete más limpieza en los barrios',
  'El pleno debate la regulación de alquileres de temporada en Salou',
  'Aprobada la renovación de luminarias LED en varias avenidas del municipio',
  'El alcalde reclama mejoras en el servicio de cercanías y el futuro tranvía',
  'Reunión vecinal en el Ayuntamiento para coordinar tráfico y aparcamiento',
];

const NOMBRES_ALCALDE = ['Joan Martí', 'Núria Soler', 'Pere Rovira', 'Carme Vidal'];

export function generaTitularEvento(tipo, d = {}) {
  const calle = d.calle || 'el centro de Salou';
  const barrio = d.barrio || 'Salou';
  switch (tipo) {
    case 'hurto':
      return { cat: 'Sucesos', txt: `Reportado un tirón en ${calle}; un sospechoso huyó a pie`, sev: 2 };
    case 'pelea':
      return { cat: 'Sucesos', txt: `Altercado y empujones entre peatones en ${calle}`, sev: 2 };
    case 'vandalismo':
      return { cat: 'Sucesos', txt: `Daños y alboroto en el mobiliario urbano junto a ${calle}`, sev: 2 };
    case 'basura':
      return { cat: 'Civismo', txt: `Vecinos denuncian basura tirada fuera de hora en ${calle}`, sev: 1 };
    case 'ruido':
      return { cat: 'Civismo', txt: `Avisos por ruido excesivo de madrugada en ${calle}`, sev: 1 };
    case 'exceso_vel':
      return { cat: 'Tráfico', txt: `Detectado un vehículo a exceso de velocidad en ${calle}`, sev: 2 };
    case 'semaforo_rojo':
      return { cat: 'Tráfico', txt: `Un conductor se salta un semáforo en rojo en ${calle}`, sev: 2 };
    case 'detencion':
      return { cat: 'Policía', txt: `La Policía Local detiene a un infractor en ${calle}`, sev: 2 };
    case 'multa_npc':
      return { cat: 'Policía', txt: `Sancionado un conductor imprudente durante un control en ${calle}`, sev: 1 };
    case 'rescate':
      return { cat: 'Playas', txt: `Un socorrista rescata a un bañista en apuros en ${calle}`, sev: 2 };
    case 'casa_compra':
      return { cat: 'Inmobiliaria', txt: `Cerrada la compra de un ${d.tipoPiso || 'piso'} (${d.eur || 0} €) en ${calle}`, sev: 1 };
    case 'casa_venta':
      return { cat: 'Inmobiliaria', txt: `Vendido un inmueble en ${calle} por ${d.eur || 0} €`, sev: 1 };
    case 'mercado_sube':
      return { cat: 'Inmobiliaria', txt: `La vivienda sube un ${d.pct || 5}% en ${barrio} ante la fuerte demanda`, sev: 1 };
    case 'mercado_baja':
      return { cat: 'Inmobiliaria', txt: `Los precios bajan un ${d.pct || 5}% en ${barrio} tras el ajuste del mercado`, sev: 1 };
    case 'rasca_premio':
      return { cat: 'Sociedad', txt: `Un estanco de ${barrio} reparte un premio de ${d.eur || 50} € en un rasca`, sev: 1 };
    case 'barberia':
      return { cat: 'Sociedad', txt: `Crece la demanda de cortes degradados en las barberías de ${barrio}`, sev: 0 };
    case 'persecucion':
      return { cat: 'Sucesos', txt: `Operativo policial en marcha cerca de ${calle}`, sev: 3 };
    case 'alcalde':
      return { cat: 'Ayuntamiento', txt: d.txt || TITULARES_ALCALDE_EXTRA[0], sev: 1 };
    default:
      return { cat: 'Local', txt: d.txt || `Novedades en ${barrio}`, sev: 0 };
  }
}

export function creaNoticias(E, { toast = () => {}, guarda = () => {}, hora = () => 12 } = {}) {
  const rnd = () => azar.flujo('noticias')();
  const eco = E.eco || (E.eco = {});
  const est = eco.noticiasEst ||= {
    alcalde: NOMBRES_ALCALDE[0],
    aprobacion: 58,
    ordenanza: ORDENANZAS[0].id,
    cicloT: 0,
    crimen: 0,
    dia: 1,
  };
  eco.noticias ||= [];

  const ultimos = new Map();
  const ordActual = () => ORDENANZAS.find(o => o.id === est.ordenanza) || ORDENANZAS[0];

  function formateaHora() {
    const h = Math.floor(hora()) % 24;
    const m = Math.floor((hora() % 1) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function publica(cat, txt, { sev = 1, clave = '', silencio = false, enfriar = 45 } = {}, ahoraS = 0) {
    if (clave) {
      const prev = ultimos.get(clave);
      if (prev !== undefined && ahoraS - prev < enfriar) return null;
      ultimos.set(clave, ahoraS);
    }
    const item = { cat, txt, sev, h: formateaHora(), dia: est.dia };
    eco.noticias.unshift(item);
    if (eco.noticias.length > MAX_NOTICIAS) eco.noticias.length = MAX_NOTICIAS;
    if (!silencio && sev >= 2) toast(`📰 ${txt}`);
    return item;
  }

  // portada inicial si la partida empieza sin noticias
  if (!eco.noticias.length) {
    const o = ordActual();
    publica('Ayuntamiento', `${est.alcalde}: «${o.titular}»`, { sev: 1, silencio: true }, 0);
    publica('Inmobiliaria', 'El mercado inmobiliario de Salou registra cambios en los barrios de playa y centro', { sev: 0, silencio: true }, 0);
  }

  let rel = 0;
  function registra(tipo, datos = {}, { silencio = false, enfriar = 40 } = {}) {
    const info = generaTitularEvento(tipo, datos);
    if (tipo === 'hurto' || tipo === 'pelea' || tipo === 'vandalismo' || tipo === 'exceso_vel' || tipo === 'semaforo_rojo') {
      est.crimen = Math.min(100, (est.crimen || 0) + 4);
      est.aprobacion = Math.max(15, (est.aprobacion || 58) - 1);
    } else if (tipo === 'detencion' || tipo === 'multa_npc') {
      est.crimen = Math.max(0, (est.crimen || 0) - 6);
      est.aprobacion = Math.min(92, (est.aprobacion || 58) + 2);
    } else if (tipo === 'rescate') {
      est.aprobacion = Math.min(92, (est.aprobacion || 58) + 2);
    }
    return publica(info.cat, info.txt, { sev: info.sev, clave: tipo + ':' + (datos.calle || ''), silencio, enfriar }, rel);
  }

  function cambiaOrdenanza(nuevaId) {
    const idx = nuevaId ? ORDENANZAS.findIndex(o => o.id === nuevaId) : Math.floor(rnd() * ORDENANZAS.length);
    const o = ORDENANZAS[idx >= 0 ? idx : 0];
    est.ordenanza = o.id;
    est.aprobacion = Math.max(20, Math.min(90, Math.round(55 + (rnd() - .5) * 28 - (est.crimen || 0) * .25)));
    if (rnd() < .15) est.alcalde = NOMBRES_ALCALDE[Math.floor(rnd() * NOMBRES_ALCALDE.length)];
    publica('Ayuntamiento', `${est.alcalde} impulsa «${o.titulo}»: ${o.titular}`, { sev: 2, silencio: false }, rel);
    guarda();
    return o;
  }

  function paso(dt) {
    rel += dt;
    est.cicloT = (est.cicloT || 0) + dt;
    // cada ~3.5 minutos cambia de tema o sale una noticia municipal realista
    if (est.cicloT >= 210) {
      est.cicloT = 0;
      if (rnd() < .55) {
        cambiaOrdenanza();
      } else {
        est.dia = (est.dia || 1) + 1;
        const extra = TITULARES_ALCALDE_EXTRA[Math.floor(rnd() * TITULARES_ALCALDE_EXTRA.length)];
        publica('Ayuntamiento', `${est.alcalde}: ${extra}`, { sev: 1, silencio: false }, rel);
        est.crimen = Math.max(0, (est.crimen || 0) - 3);
        guarda();
      }
    }
  }

  return {
    est,
    get lista() { return eco.noticias; },
    politica: ordActual,
    registra,
    publica,
    cambiaOrdenanza,
    paso,
    resumenAlcalde() {
      const o = ordActual();
      return `Alcalde: ${est.alcalde} · Aprobación ${est.aprobacion}% · Seguridad ${Math.max(0, 100 - (est.crimen || 0))}% · Medida activa: ${o.titulo} (${o.resumen})`;
    },
  };
}
