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
      return {
        cat: 'Sucesos', foto: 'sucesos', firma: 'Redacció Salou',
        txt: `Tirón al descuido en ${calle}; un sospechoso huye a pie entre los peatones`,
        cuerpo: `Varios viandantes presenciaron el incidente en ${calle} y dieron aviso a los servicios de emergencia mientras el presunto autor se alejaba por las calles adyacentes.`,
        sev: 2,
      };
    case 'pelea':
      return {
        cat: 'Sucesos', foto: 'sucesos', firma: 'Redacció Salou',
        txt: `Discusión subida de tono y empujones entre peatones en ${calle}`,
        cuerpo: `Un encontronazo en la acera de ${calle} derivó en un forcejeo ante la mirada de comerciantes y vecinos antes de que los implicados se dispersaran.`,
        sev: 2,
      };
    case 'vandalismo':
      return {
        cat: 'Sucesos', foto: 'sucesos', firma: 'Crònica Local',
        txt: `Quejas vecinales por alboroto y daños en mobiliario junto a ${calle}`,
        cuerpo: `Los residentes de la zona de ${calle} han trasladado su malestar al consistorio por actos incívicos registrados en la vía pública.`,
        sev: 2,
      };
    case 'basura':
      return {
        cat: 'Civismo', foto: 'ciudad', firma: 'Redacció Salou',
        txt: `Vecinos denuncian residuos abandonados fuera de horario en ${calle}`,
        cuerpo: `La asociación de vecinos de ${barrio} pide mayor respeto por los horarios de recogida y más papeleras en los tramos con mayor tránsito.`,
        sev: 1,
      };
    case 'ruido':
      return {
        cat: 'Civismo', foto: 'sucesos', firma: 'Crònica Local',
        txt: `Avisos por alboroto nocturno en el entorno de ${calle}`,
        cuerpo: `Varios pisos cercanos a ${calle} han solicitado vigilancia por gritos y música elevada a altas horas de la madrugada.`,
        sev: 1,
      };
    case 'exceso_vel':
      return {
        cat: 'Tráfico', foto: 'trafico', firma: 'Mobilitat',
        txt: `Conducta temeraria: un turismo circula a gran velocidad por ${calle}`,
        cuerpo: `Peatones y conductores alertaron del paso imprudente de un vehículo por ${calle}, reabriendo el debate sobre el calmado de tráfico en el casco urbano.`,
        sev: 2,
      };
    case 'semaforo_rojo':
      return {
        cat: 'Tráfico', foto: 'trafico', firma: 'Mobilitat',
        txt: `Un conductor ignora un semáforo en rojo en el cruce de ${calle}`,
        cuerpo: `La maniobra obligó a frenar a otros usuarios de la vía en ${calle} sin que afortunadamente se registraran heridos.`,
        sev: 2,
      };
    case 'detencion':
      return {
        cat: 'Policía', foto: 'policia', firma: 'Successos · Costa Daurada',
        txt: `La Policía Local detiene a un infractor en ${calle}`,
        cuerpo: `La rápida intervención de los agentes en ${calle} permitió identificar y reducir al implicado ante la expectación de los transeúntes.`,
        sev: 2,
      };
    case 'multa_npc':
      return {
        cat: 'Policía', foto: 'policia', firma: 'Mobilitat',
        txt: `Sancionado un conductor imprudente durante un control en ${calle}`,
        cuerpo: `La patrulla dio el alto al vehículo en ${calle} y tramitó la correspondiente denuncia administrativa por conducción negligente.`,
        sev: 1,
      };
    case 'rescate':
      return {
        cat: 'Playas', foto: 'playa', firma: 'Costa Daurada',
        txt: `El equipo de socorrismo rescata a un bañista en apuros en ${calle}`,
        cuerpo: `El bañista fue asistido en la orilla de ${calle} tras verse sorprendido por la corriente; los socorristas recuerdan respetar el color de las banderas.`,
        sev: 2,
      };
    case 'casa_compra':
      return {
        cat: 'Inmobiliaria', foto: 'inmo', firma: 'Economia Local',
        txt: `Cerrada la compra de un ${d.tipoPiso || 'piso'} (${d.eur || 0} €) en ${calle}`,
        cuerpo: `Las agencias locales confirman que la compraventa residencial en el entorno de ${calle} mantiene un ritmo sostenido esta temporada.`,
        sev: 1,
      };
    case 'casa_venta':
      return {
        cat: 'Inmobiliaria', foto: 'inmo', firma: 'Economia Local',
        txt: `Vendido un inmueble en ${calle} por ${d.eur || 0} €`,
        cuerpo: `La operación refleja la evolución reciente del metro cuadrado en Salou, impulsada tanto por residentes como por segunda residencia.`,
        sev: 1,
      };
    case 'mercado_sube':
      return {
        cat: 'Inmobiliaria', foto: 'inmo', firma: 'Economia Local',
        txt: `La vivienda sube un ${d.pct || 5}% en ${barrio} ante la fuerte demanda`,
        cuerpo: `Los portales y fincas de ${barrio} registran menos pisos disponibles frente al aumento de visitas en las últimas jornadas.`,
        sev: 1,
      };
    case 'mercado_baja':
      return {
        cat: 'Inmobiliaria', foto: 'inmo', firma: 'Economia Local',
        txt: `Los precios bajan un ${d.pct || 5}% en ${barrio} tras el ajuste del mercado`,
        cuerpo: `Los compradores encuentran mayor margen de negociación en ${barrio} tras varias semanas de estabilización de la oferta.`,
        sev: 1,
      };
    case 'rasca_premio':
      return {
        cat: 'Sociedad', foto: 'comercio', firma: 'Vida Urbana',
        txt: `Un estanco de ${barrio} reparte un premio de ${d.eur || 50} € en un rasca`,
        cuerpo: `Alegría entre clientes habituales y vecinos del barrio al conocerse el boleto premiado vendido esta mañana en el mostrador.`,
        sev: 1,
      };
    case 'barberia':
      return {
        cat: 'Sociedad', foto: 'comercio', firma: 'Vida Urbana',
        txt: `Aumenta la actividad en las barberías y comercios de ${barrio}`,
        cuerpo: `Los locales de proximidad de ${barrio} destacan la buena afluencia de vecinos y visitantes a lo largo de toda la jornada.`,
        sev: 0,
      };
    case 'persecucion':
      return {
        cat: 'Sucesos', foto: 'policia', firma: 'Successos · Costa Daurada',
        txt: `Operativo policial desplegado en el entorno de ${calle}`,
        cuerpo: `Varias dotaciones con rotativos activados acudieron a ${calle} tras diversos avisos ciudadanos recibidos en el 112.`,
        sev: 3,
      };
    case 'alcalde':
      return {
        cat: 'Ayuntamiento', foto: 'alcalde', firma: 'Política Municipal',
        txt: d.txt || TITULARES_ALCALDE_EXTRA[0],
        cuerpo: `Desde la Casa Consistorial se subraya que la medida busca equilibrar la vida cotidiana de los vecinos con la actividad comercial y turística.`,
        sev: 1,
      };
    default:
      return {
        cat: 'Local', foto: 'ciudad', firma: 'Redacció Salou',
        txt: d.txt || `Novedades en ${barrio}`,
        cuerpo: `La actualidad de la jornada en ${barrio} transcurre con movimiento habitual en paseos, comercios y playas.`,
        sev: 0,
      };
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

  function publica(cat, txt, { sev = 1, clave = '', silencio = true, enfriar = 45, cuerpo = '', foto = '', firma = '' } = {}, ahoraS = 0) {
    if (clave) {
      const prev = ultimos.get(clave);
      if (prev !== undefined && ahoraS - prev < enfriar) return null;
      ultimos.set(clave, ahoraS);
    }
    const fotoAuto = foto || ({ Sucesos: 'sucesos', Policía: 'policia', Playas: 'playa', Inmobiliaria: 'inmo', Tráfico: 'trafico', Ayuntamiento: 'alcalde', Sociedad: 'comercio' }[cat] || 'ciudad');
    const item = { cat, txt, cuerpo: cuerpo || '', foto: fotoAuto, firma: firma || 'Redacció Salou', sev, h: formateaHora(), dia: est.dia };
    eco.noticias.unshift(item);
    if (eco.noticias.length > MAX_NOTICIAS) eco.noticias.length = MAX_NOTICIAS;
    // nunca mostrar avisos de delitos en pantalla: las noticias se leen en el periodico o se viven en la calle
    return item;
  }

  // portada inicial si la partida empieza sin noticias
  if (!eco.noticias.length) {
    const o = ordActual();
    publica('Ayuntamiento', `${est.alcalde}: «${o.titular}»`, {
      sev: 1, silencio: true, foto: 'alcalde', firma: 'Política Municipal',
      cuerpo: `${o.resumen} El equipo de gobierno evaluará su impacto durante las próximas jornadas en barrios residenciales y zonas de paseo.`,
    }, 0);
    publica('Inmobiliaria', 'El mercado inmobiliario de Salou registra cambios en los barrios de playa y centro', {
      sev: 0, silencio: true, foto: 'inmo', firma: 'Economia Local',
      cuerpo: 'Los pisos junto a Passeig Jaume I, Carrer de Barcelona y Cap Salou concentran el interés de compradores locales y de temporada.',
    }, 0);
    publica('Playas', 'Buen ambiente en Llevant y Ponent con refuerzo en los puestos de vigilancia', {
      sev: 0, silencio: true, foto: 'playa', firma: 'Costa Daurada',
      cuerpo: 'Las playas urbanas y calas de Cap Salou presentan condiciones favorables para el baño durante las horas centrales del día.',
    }, 0);
  }

  const MENORES = new Set(['semaforo_rojo', 'exceso_vel', 'basura', 'ruido', 'multa_npc']);
  let rel = 0;
  function registra(tipo, datos = {}, { silencio = true, enfriar = 40 } = {}) {
    if (tipo === 'hurto' || tipo === 'pelea' || tipo === 'vandalismo') {
      est.crimen = Math.min(100, (est.crimen || 0) + 4);
      est.aprobacion = Math.max(15, (est.aprobacion || 58) - 1);
    } else if (tipo === 'detencion') {
      est.crimen = Math.max(0, (est.crimen || 0) - 6);
      est.aprobacion = Math.min(92, (est.aprobacion || 58) + 2);
    } else if (tipo === 'rescate') {
      est.aprobacion = Math.min(92, (est.aprobacion || 58) + 2);
    }
    // las infracciones menores (semaforos en rojo, exceso de velocidad, basura, ruido, multas) no salen en el periodico
    if (MENORES.has(tipo)) return null;
    const info = generaTitularEvento(tipo, datos);
    return publica(info.cat, info.txt, { sev: info.sev, clave: tipo + ':' + (datos.calle || ''), silencio: true, enfriar, cuerpo: info.cuerpo, foto: info.foto, firma: info.firma }, rel);
  }

  function cambiaOrdenanza(nuevaId) {
    const idx = nuevaId ? ORDENANZAS.findIndex(o => o.id === nuevaId) : Math.floor(rnd() * ORDENANZAS.length);
    const o = ORDENANZAS[idx >= 0 ? idx : 0];
    est.ordenanza = o.id;
    est.aprobacion = Math.max(20, Math.min(90, Math.round(55 + (rnd() - .5) * 28 - (est.crimen || 0) * .25)));
    if (rnd() < .15) est.alcalde = NOMBRES_ALCALDE[Math.floor(rnd() * NOMBRES_ALCALDE.length)];
    publica('Ayuntamiento', `${est.alcalde} impulsa «${o.titulo}»: ${o.titular}`, { sev: 2, silencio: true, foto: 'alcalde', firma: 'Política Municipal', cuerpo: o.resumen }, rel);
    guarda();
    return o;
  }

  function paso(dt) {
    rel += dt;
    est.cicloT = (est.cicloT || 0) + dt;
    // cada ~3.5 minutos cambia de tema o sale una noticia municipal realista
    if (est.cicloT >= 210) {
      est.cicloT = 0; est.dia = (est.dia || 1) + 1;
      if (rnd() < .55) {
        cambiaOrdenanza();
      } else {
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
