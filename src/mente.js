// La cabeza de cada peaton. Ve y oye lo que pasa cerca (los edificios tapan la vista), reacciona segun su caracter,
// mantiene recuerdos estructurados por persona (look) sobre el jugador (ayuda, agresion, robo, charlas, coche visto)
// y contagia rumores y miedo. Solo usa azar determinista y reloj de simulacion.
import { azar } from './core/semilla.js';
import { caracter, rolDe, persona, nombreDe } from './caracter.js';
import { reaccionFama } from './fama.js';
import { enCalzada, directo } from './pisar.js';

const rnd = () => azar.flujo('mente')();
const TURNOS = 8; // cada persona piensa una vez cada 8 pasos: 130 cabezas cuestan lo que 16
const MAX_RECUERDOS = 64;
const EXPIRA_LEVE = 75, EXPIRA_GRAVE = 150;
const GRAVES = new Set(['arma', 'disparo', 'explosion', 'robo', 'atropello', 'golpe', 'ayuda']);

export { caracter, rolDe };

// lo que puede pasar: a cuantos metros se ve y se oye, y cuanto asusta (proporcionado y realista)
export const SUCESOS = {
  disparo: { ve: 55, oye: 70, miedo: 1.0 }, explosion: { ve: 85, oye: 105, miedo: 1.0 }, arma: { ve: 10, oye: 0, miedo: .45 }, atropello: { ve: 30, oye: 18, miedo: .66 },
  golpe: { ve: 14, oye: 6, miedo: .22 }, choque: { ve: 30, oye: 38, miedo: .04 }, acera: { ve: 12, oye: 6, miedo: .25 }, sirena: { ve: 32, oye: 40, miedo: 0 }, derribado: { ve: 20, oye: 0, miedo: .05 }, molestia: { ve: 14, oye: 8, miedo: .02 }, claxon: { ve: 18, oye: 22, miedo: 0 },
};
const DICE = {
  huye: ['¡Corre, corre!', '¡Socorro!', '¡Que lleva un arma!', '¡Aquí no, por favor!', '¡Fora, fora!', '¡Agáchate!'],
  manos: ['¡No dispares!', 'Toma lo que quieras, tío.', '¡Por favor, no!', 'Tranquilo… tranquilo…'],
  llama: ['¿Policía? Vengan, rápido.', '112, sí, es una emergencia…', 'Estoy viéndolo ahora mismo.'],
  ayuda: ['¿Estás bien? No te muevas.', 'Aguanta, ya viene la ambulancia.', '¡Que alguien llame al 112!'],
  mira: ['¿Has visto eso?', 'Madre mía…', 'Esto lo subo.', '¿Pero qué ha pasado?', 'Mare meva!'],
  graba: ['¡Grábalo, grábalo!', '¡Esto va directo a las redes!', '¡Qué barbaridad, mira esto!'],
  enfado: ['¡Animal, que es una acera!', '¡Mira por dónde vas!', '¡A la policía contigo!', '¿Estás ciego o qué?', '¡Eh, tú, con más cuidado!'],
  civismo: ['¡Un poco de respeto!', '¡Eso a la papelera!', 'Qué poca vergüenza…', '¡Que aquí vive gente!'],
  agarra: ['¡Ven aquí!', '¡De aquí no te mueves!', '¡Te vas a enterar!', '¡Baja del coche!'],
  accidente: ['¡Me has dado, animal!', '¿Pero tú miras por dónde vas?', '¡Ibas con el móvil!', '¡Si te has parado en seco!', 'Esto lo paga tu seguro.', '¡Mira cómo me has dejado el coche!', 'Hacemos un parte y ya está.', '¡Yo tenía preferencia!', 'Tranquilo, que nadie se ha hecho daño.', '¿Tú dónde te has sacado el carnet?'],
  micoche: ['¡Mi coche! ¡Ladrón!', '¡Devuélveme el coche!', '¡Eh, que es mío!'],
  empuja: ['¡Oye, perdona!', '¡Vigila por dónde vas, tío!', '¡Me has empujado!', '¡Tranquilo, eh!', '¡Ep, ves amb compte!'],
  recuerda: ['Otra vez ese… vámonos.', 'Es él. Cruza, cruza.', 'Ese es el de antes.'],
  recuerda_arma: ['¡Tú eres el del arma de antes! ¡Aléjate!', 'No me acerco a ti ni loco después de lo de antes.'],
  recuerda_atropello: ['¡Tú casi me atropellas antes!', 'Te vi con ese coche… qué peligro tienes.'],
  recuerda_empuja: ['Oye, tú eres el que me empujó antes. Ten cuidado.', 'Otra vez tú… a ver si miras por dónde caminas.'],
  recuerda_robo: ['¡Eh! Tú eres el que intentó llevarse mi coche.', 'Ya te recuerdo bien… aléjate de mí.'],
  recuerda_ayuda: ['¡Eres tú el que me levantó antes! Muchas gracias otra vez.', 'No me olvido de que me echaste una mano. ¿Qué tal todo?'],
  recuerda_rumor: ['Me han contado que andas metido en líos por el centro…', 'Oye, la gente habla de ti por el barrio. Paso de problemas.'],
  aturdido: ['¡Ay… qué golpe!', '¿Pero qué me ha pasado?', '¡Uf, casi no lo cuento!'],
  defiende: ['¿Pero tú qué haces? ¡Este coche es mío!', '¡Ni lo sueñes, chaval!', '¿Quieres el coche? Ven a por él.', '¡Quita las manos de la puerta!', '¡Hoy no es tu día, ladrón!'],
  arranca: ['¡Ni de broma!', '¡Aparta, que te llevo por delante!', '¡Policía, me roban!'],
  pega: ['¡Toma!', '¡Te vas a enterar!', '¡A mí no me toques!', '¿Quieres más?'],
  fama_huye: ['Es el del diario… vámonos, vámonos.', 'Ay, que es el que salía en las noticias.', 'No mires, es ese.'],
  fama_denuncia: ['¿Policía? El que sale en el diario está aquí mismo.', '112, he visto al que buscan.'],
  fama_admira: ['¡Anda, tú eres el del diario!', '¡Qué crack, te he visto en las noticias!', 'Tío, eres famoso. ¿Una foto?'],
  fama_encara: ['A ti te conozco yo. Saliste en el diario.', '¿No te da vergüenza lo que hiciste?', 'Como te vea liarla por aquí, te enteras.'],
  fama_graba: ['Es él, es él, grábalo.', 'Mira quién es, el de las noticias.'], fama_esquiva: ['¿Ese no es el del diario?', 'Me suena esa cara…'],
  fama_felicita: ['¡Tú eres quien ayudó a aquella persona! Bravo.', 'Lo leí en el diario. ¡Gracias por lo que hiciste!', '¡Bien hecho, chaval!'], fama_asiente: ['Te vi en el diario. Bien.'],
  canta: ['♪ la-la-laaa… ♪', '♪ Tarará, tarará… ♪', '♪ Mmm-mmm… ♪'],
  rumor: ['¿Has visto al que va pegando a la gente?', 'Dicen que anda por aquí uno muy peligroso.', 'Cuidado con ese, que ya la ha liado antes.', 'Me han contado lo de ahí abajo… qué fuerte.'],
  aparta: ['Dejad paso, dejad paso.', 'Que trabajen los sanitarios.', 'Atrás, que necesita aire.'],
  gracias: ['¡Muchas gracias, qué susto!', 'Uf, menos mal… gracias por ayudar.', '¡Gràcies! Me he dado un buen golpe.', 'Gracias, ya puedo seguir.'],
  claxon: ['¡Eh, que ya cruzo!', '¡Tranquilo con el pito!', '¡Vaya prisas llevan hoy!'],
  saludo_turista: ['Excuse me, is Llevant beach this way?', '¡Qué calor hace hoy en Salou!', '¿Por dónde se va hacia PortAventura?', 'Me encanta el Passeig Jaume I.', 'Bon dia! This place is lovely.'],
  saludo_trabajador: ['Buenas, hoy no paramos.', 'A ver si afloja un poco el turno.', 'Bon dia, con prisas como siempre.', 'Todo el día de arriba abajo por Salou.'],
  saludo_deportista: ['¡Buenas! ¡A tope hoy!', 'Qué buena temperatura para correr.', '¡Dale ritmo!', 'Un par de kilómetros más hasta el faro.'],
  saludo_nocturno: ['¡Buenas noches! Hoy promete Carles Buïgas.', '¿Sabes si hay mucha cola en Tropical?', '¡Qué ambientazo hay hoy!', 'Nos vemos en la pista.'],
  saludo_residente: ['¡Bon dia! Qué tranquilo está el barrio.', 'Buenas, hoy corre buena brisa del mar.', '¿Has leído el Diario de Salou hoy?', 'Hola, vecino. Que vaya bien el día.'],
  saludo_poli: ['¡Buenas, agente! Todo tranquilo por aquí.', 'Se agradece ver patrulla por esta zona.', '¡Hola agente! Menos mal que vigiláis.'],
  saludo_soco: ['¿Qué bandera hay hoy en la playa?', '¡Buenas! El agua está buenísima hoy.', 'Gracias por vigilar la orilla.'],
  saludo_lluvia: ['¡Menudo chaparrón nos ha caído!', 'Qué raro ver llover así en Salou…', 'Voy a paso ligero que me empapo.'],
  saludo_seco: ['Ahora no puedo hablar.', 'Déjame tranquilo, por favor.', 'Tengo prisa, perdona.'],
};

const PLAN_TXT = {
  trabajo: 'voy al trabajo',
  comer: 'voy a comer algo',
  playa: 'bajo a la playa',
  compras: 'hago unos recados',
  paseo: 'doy una vuelta',
  descanso: 'busco un banco para descansar',
  bus: 'voy a coger el bus',
  fiesta: 'voy para la zona de fiesta',
  casa: 'vuelvo ya para casa',
};

export function creaMente(sim, { dice = () => {}, lluvia = () => 0 } = {}) {
  const M = sim.M, sucesos = []; let turno = 0, callados = 0;
  // banco de recuerdos a corto plazo por persona (look): caduca solo para que no te guarde rencor eterno
  const recuerdos = new Map();
  const reloj = () => sim.reloj || 0;
  const recuerdaDe = look => {
    const m = recuerdos.get(look);
    if (!m) return null;
    if (m.ultimo?.expira && reloj() > m.ultimo.expira) { recuerdos.delete(look); return null; }
    return m;
  };
  function anota(look, tipo, { deltaAfin = 0, deltaNivel = 0, veh = null, deOidas = false, encuentro = false } = {}) {
    let m = recuerdaDe(look);
    if (!m) {
      if (recuerdos.size >= MAX_RECUERDOS) recuerdos.delete(recuerdos.keys().next().value);
      m = { nivel: 0, afinidad: 0, ultimo: null, encuentros: 0, saludoT: -999, vioCoche: null, deOidas: false };
      recuerdos.set(look, m);
    }
    m.nivel = Math.max(0, Math.min(1, m.nivel + deltaNivel));
    m.afinidad = Math.max(-1, Math.min(1, m.afinidad + deltaAfin));
    const ttl = GRAVES.has(tipo) ? EXPIRA_GRAVE : EXPIRA_LEVE;
    if (tipo) m.ultimo = { tipo, t: reloj(), expira: reloj() + ttl, veh };
    if (veh) m.vioCoche = veh;
    if (deOidas) m.deOidas = true;
    else if (tipo && tipo !== 'rumor') m.deOidas = false;
    if (encuentro) { m.encuentros++; m.saludoT = reloj(); }
    return m;
  }

  const creaEstado = look => {
    const P = persona(look), m = recuerdaDe(look);
    return {
      t: P.t,
      rol: P.rol,
      arquetipo: P.arquetipo,
      idioma: P.idioma,
      miedo: 0,
      enfado: m && m.afinidad < -.45 ? Math.min(.45, -m.afinidad * .4) : 0,
      recuerda: m ? m.nivel : 0,
      vioCoche: m?.vioCoche || null,
      deOidas: !!m?.deOidas,
      graba: 0,
      confronta: null,
      aturdido: 0,
      vistos: new Set(),
    };
  };

  // ¿hay linea de vista? Muestras cada 2,5 m: un edificio en medio la corta
  const ve = (ax, az, bx, bz) => { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 2.5); for (let k = 1; k < n; k++) if (M.inBuilding(ax + (bx - ax) * k / n, az + (bz - az) * k / n) >= 0) return false; return true; };
  const habla = (c, tema, forzar = false) => { if (!forzar && (callados > 0 || Math.hypot(c.x - sim.p.x, c.z - sim.p.z) > 22 && !sim.observado?.(c, 22))) return; callados = forzar ? 1.8 : 3.2; const L = DICE[tema] || DICE.mira; dice(c, L[rnd() * L.length | 0]); };
  const hablaTexto = (c, texto, forzar = false) => { if (!forzar && (callados > 0 || Math.hypot(c.x - sim.p.x, c.z - sim.p.z) > 22 && !sim.observado?.(c, 22))) return; callados = forzar ? 1.8 : 3.2; dice(c, texto); };
  const suelta = c => { c.cola = null; c.sit = false; c.beach = false; c.charla = 0; c.quieto = 0; c.fijo = false; };
  const mirando = (c, x, z) => {
    const a = Math.atan2(x - c.x, z - c.z);
    c.miraA = a;
    c.h += Math.max(-1, Math.min(1, Math.atan2(Math.sin(a - c.h), Math.cos(a - c.h))));
  };

  // huye: de ocho direcciones, la que mas aleja, sin darse contra una pared y mejor si deja un edificio en medio
  function rumboDeHuida(c, x, z) {
    let mejor = 0, nota = -1e9; const fuera = Math.atan2(c.x - x, c.z - z);
    for (let k = 0; k < 8; k++) {
      const a = fuera + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .55, px = c.x + Math.sin(a) * 9, pz = c.z + Math.cos(a) * 9;
      let n = Math.cos(a - fuera) * 2 + rnd() * .5; for (const d of [2.5, 5, 9]) if (M.inBuilding(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d) >= 0) n -= 4 / d * 2.5;
      if (!ve(x, z, px, pz)) n += 1.2; // a cubierto
      if (n > nota) { nota = n; mejor = a; }
    }
    return mejor;
  }
  function escapa(c, x, z, seg, calla) { suelta(c); c.susto = Math.max(c.susto || 0, seg); c.huye = rumboDeHuida(c, x, z); c.ped = c.ped || false; c.mente && (c.mente.graba = 0, c.mente.confronta = null); if (!calla) habla(c, 'huye'); }

  function reacciona(c, s, d) {
    const q = c.mente, T = q.t, S = SUCESOS[s.tipo], cerca = 1 - d / Math.max(S.ve, S.oye, 1);
    const violento = s.tipo === 'disparo' || s.tipo === 'explosion';
    q.miedo = Math.min(1, q.miedo + S.miedo * ((violento ? .52 : .35) + .65 * cerca) * (1.2 - T.valor * (violento ? .62 : .75)));
    if (s.mio && ((violento && d < 35) || (d < 10 && S.miedo >= .45))) {
      const veh = sim.p?.mode === 'car' && sim.p?.veh ? sim.p.veh.type + sim.p.veh.color : null;
      const dNiv = violento ? .62 : .20 + S.miedo * .28;
      q.recuerda = Math.min(1, q.recuerda + dNiv);
      if (veh) q.vioCoche = veh;
      anota(c.look, s.tipo, { deltaNivel: dNiv, deltaAfin: -Math.min(.55, S.miedo * .48), veh });
    }
    if (s.tipo !== 'sirena' && s.tipo !== 'arma' && s.tipo !== 'claxon') q.ultimoSuceso = { tipo: s.tipo, x: s.x, z: s.z };
    // a punta de arma y de cerca, quien no es valiente se queda quieto con las manos en alto
    if (s.tipo === 'arma' && d < 6 && T.valor < .45) { suelta(c); c.quieto = 2.0; q.manos = 2.0; mirando(c, s.x, s.z); habla(c, 'manos'); return; }
    if (s.tipo === 'claxon') {
      mirando(c, s.x, s.z);
      if (c.paso) { c.prisaExtra = 2.0; habla(c, 'claxon'); }
      else if (d < 7 && !(c.quieto > 0) && T.paciencia < .4) habla(c, 'claxon');
      return;
    }
    const umbral = violento ? .44 + T.valor * .30 : .52 + T.valor * .36;
    if (S.miedo >= .22 && q.miedo > umbral) { escapa(c, s.x, s.z, 2.8 + q.miedo * 4.2); if (T.civico > .68 && s.mio && S.miedo >= .45) q.llamara = 4 + rnd() * 5; return; }
    if (s.tipo === 'sirena') { if (!(c.quieto > 0) && T.curioso > .6) { c.quieto = 1.0 + rnd() * 1.2; mirando(c, s.x, s.z); } return; }
    if (s.tipo === 'molestia') { if (!(c.quieto > 0) && T.civico > .65) { c.quieto = 1.2; mirando(c, s.x, s.z); habla(c, 'civismo'); } return; }
    if (s.tipo === 'derribado' && T.civico > .6 && d < 14) { suelta(c); q.ayuda = { x: s.x, z: s.z, t: 12 }; return; }
    if (s.tipo === 'acera' || s.tipo === 'golpe') {
      q.enfado = Math.min(1, q.enfado + .35);
      c.quieto = 1.6; mirando(c, s.x, s.z);
      if (T.valor > .72 && T.civico > .55 && s.mio && d < 10) { suelta(c); q.confronta = { x: s.x, z: s.z, t: 6 }; }
      habla(c, 'enfado');
      return;
    }
    if (T.curioso > .55 && s.tipo !== 'choque') {
      suelta(c); q.curiosea = { x: s.x, z: s.z, t: 4 + T.curioso * 6 };
      if ((s.tipo === 'atropello' || s.tipo === 'golpe') && T.curioso > .75 && q.rol !== 'trabajador') {
        q.graba = 4 + rnd() * 4;
        c.llama = Math.max(c.llama || 0, q.graba);
        habla(c, 'graba');
      } else habla(c, 'mira');
    }
    else { c.quieto = 1.0 + rnd() * 1.2; mirando(c, s.x, s.z); }
  }

  // va hacia un sitio y se queda a "para" metros mirando; devuelve true cuando ha llegado
  function acerca(c, m, para, v, dt) {
    const dx = m.x - c.x, dz = m.z - c.z, d = Math.hypot(dx, dz); mirando(c, m.x, m.z); c.quieto = .3; c.av = 0; c.paso = false; c.va = null;
    if (d <= para) return true;
    const k = Math.min(d - para, v * dt) / d, x = c.x + dx * k, z = c.z + dz * k; if (M.inBuilding(x, z) >= 0) return true;
    c.x = x; c.z = z; c.av = v; c.curV = v; c.phase += v * dt * 3.4; return false;
  }

  function reconoceFama(c, q, d) {
    const h = sim.fama?.conoce(c.look, d); if (!h || q.famaDe === h.t) return false; q.famaDe = h.t; const r = reaccionFama(c.look, h), p = sim.p; mirando(c, p.x, p.z);
    if (r === 'huye') { q.recuerda = Math.max(q.recuerda, .35); anota(c.look, 'rumor', { deltaNivel: .3, deltaAfin: -.4, deOidas: true }); escapa(c, p.x, p.z, 3.5, true); } else if (r === 'denuncia') { q.llamara = 2.5 + rnd() * 3; c.h += Math.PI * .8; q.recuerda = Math.max(q.recuerda, .25); anota(c.look, 'rumor', { deltaNivel: .25, deltaAfin: -.35, deOidas: true }); } else if (r === 'encara') { c.quieto = 3; c.gesto = .7; q.enfado = Math.min(1, q.enfado + .35); } else if (r === 'admira') { c.quieto = 4; c.gesto = .6; q.graba = 4; c.hojea = 4; anota(c.look, 'saludo', { deltaAfin: .25 }); } else if (r === 'graba') { c.quieto = 5; q.graba = 5; c.hojea = 5; } else if (r === 'felicita') { c.quieto = 3; c.gesto = .7; anota(c.look, 'ayuda', { deltaAfin: .35 }); } else c.quieto = .8;
    if (r !== 'denuncia') habla(c, 'fama_' + r); else setTimeout(() => habla(c, 'fama_denuncia'), 3200); return true;
  }

  function fraseRecuerdo(tipo) {
    if (tipo === 'arma' || tipo === 'disparo' || tipo === 'explosion') return 'recuerda_arma';
    if (tipo === 'atropello' || tipo === 'acera') return 'recuerda_atropello';
    if (tipo === 'empuja' || tipo === 'golpe') return 'recuerda_empuja';
    if (tipo === 'robo') return 'recuerda_robo';
    if (tipo === 'ayuda') return 'recuerda_ayuda';
    if (tipo === 'rumor') return 'recuerda_rumor';
    return 'recuerda';
  }

  return {
    frase: tema => (DICE[tema] || DICE.mira)[rnd() * (DICE[tema] || DICE.mira).length | 0],
    sucesos,
    memoriaDe: recuerdaDe,
    // algo ha pasado en (x, z). mio: lo ha hecho el jugador
    pasa(tipo, x, z, mio = false) { if (SUCESOS[tipo] && !sucesos.some(s => s.tipo === tipo && Math.hypot(s.x - x, s.z - z) < 4 && s.edad < 1)) sucesos.push({ tipo, x, z, mio, edad: 0, n: sucesos.length + rnd() }); },
    // interaccion social directa con cualquier peaton cercano (contexto: uniforme, clima, memoria, personalidad y nombre)
    saluda(c, { servicio = null, hora = 13 } = {}) {
      if (!c || c.down || c.susto > 0) return false;
      const q = c.mente ||= creaEstado(c.look);
      const P = q.P ||= persona(c.look);
      const mem = recuerdaDe(c.look);
      mirando(c, sim.p.x, sim.p.z);
      c.quieto = 2.8; c.gesto = .65;
      // recuerdo negativo reciente: solo huye si fue grave y muy reciente
      if (q.recuerda > .45 || (mem && mem.afinidad < -.55)) {
        const tema = fraseRecuerdo(mem?.ultimo?.tipo);
        habla(c, tema, true);
        if (q.t.valor < .45 && q.recuerda > .55 && ['arma', 'disparo', 'explosion', 'robo'].includes(mem?.ultimo?.tipo)) escapa(c, sim.p.x, sim.p.z, 2.8, true);
        return true;
      }
      if (q.enfado > .5) { habla(c, 'empuja', true); return true; }
      if (servicio === 'policia') { habla(c, 'saludo_poli', true); return true; }
      if (servicio === 'socorrista') { habla(c, 'saludo_soco', true); return true; }
      // recuerdo positivo: te agradece si le ayudaste o te reconoce de antes
      if (mem?.ultimo?.tipo === 'ayuda' && mem.afinidad > .15) {
        habla(c, 'recuerda_ayuda', true);
        anota(c.look, 'saludo', { deltaAfin: .08, encuentro: true });
        sim.agenda?.charlaCon(c);
        return true;
      }
      const repetir = mem && mem.encuentros >= 1;
      const miNombre = nombreDe(c.look, null, P.idioma);
      const plan = c.meta?.que && PLAN_TXT[c.meta.que] ? PLAN_TXT[c.meta.que] : null;
      if (repetir) {
        if (q.t.sociable < .25) { hablaTexto(c, 'Ya hemos hablado antes. Tengo cosas que hacer.', true); return true; }
        const n = mem.encuentros + 1;
        const msg = q.t.sociable > .62
          ? `¡Otra vez tú! Qué casualidad, ya van ${n} veces hoy.${plan ? ' Ahora ' + plan + '.' : ''}`
          : `Ey, ¿otra vez por aquí?${lluvia() > .3 ? ' Con este tiempo no apetece ni salir.' : ''}`;
        hablaTexto(c, msg, true);
        anota(c.look, 'saludo', { deltaAfin: .12, encuentro: true });
        sim.agenda?.charlaCon(c);
        return true;
      }
      if (q.t.sociable < .22) { habla(c, 'saludo_seco', true); anota(c.look, 'saludo', { deltaAfin: -.03, encuentro: true }); return true; }
      if (lluvia() > .3) {
        hablaTexto(c, `Soy ${miNombre}. Menudo chaparrón está cayendo…${plan ? ' ' + plan[0].toUpperCase() + plan.slice(1) + ' y me voy a empapar.' : ''}`, true);
        anota(c.look, 'saludo', { deltaAfin: .1, encuentro: true });
        sim.agenda?.charlaCon(c);
        return true;
      }
      // primer saludo coherente con personalidad, rol y momento
      if (q.rol === 'turista' && P.idioma === 'en') {
        hablaTexto(c, `Hi! I'm ${miNombre}. Loving Salou so far${hora >= 21 || hora < 6 ? ', great nightlife!' : '!'}`, true);
      } else if (q.rol === 'turista' && P.idioma === 'fr') {
        hablaTexto(c, `Salut ! Moi c'est ${miNombre}. Il est super beau le bord de mer ici.`, true);
      } else if (q.rol === 'turista' && P.idioma === 'de') {
        hablaTexto(c, `Hallo! Ich bin ${miNombre}. Schön hier in Salou!`, true);
      } else if (P.idioma === 'ca') {
        hablaTexto(c, `${hora >= 21 || hora < 6 ? 'Bona nit' : hora >= 14 ? 'Bona tarda' : 'Bon dia'}! Soc ${miNombre}.${plan ? ' Ara ' + plan + '.' : ' Què tal per Salou?'}`, true);
      } else {
        const saludo = hora >= 21 || hora < 6 ? 'Buenas noches' : hora >= 14 ? 'Buenas tardes' : 'Buenos días';
        const extra = plan ? ` Ahora mismo ${plan}.` : q.rol === 'deportista' ? ' Salgo a entrenar un rato.' : q.rol === 'nocturno' ? ' Hoy promete la noche en Carles Buïgas.' : ' Todo tranquilo por aquí.';
        hablaTexto(c, `${saludo}, soy ${miNombre}.${extra}`, true);
      }
      anota(c.look, 'saludo', { deltaAfin: .12, encuentro: true });
      sim.agenda?.charlaCon(c);
      return true;
    },
    // ayudar a un peaton caido a incorporarse
    ayudaCaido(c) {
      if (!c || c.muerto || !c.down) return false;
      const q = c.mente ||= creaEstado(c.look);
      c.muneco?.ayudaLevantar?.();
      if (!c.muneco) { c.down = false; c.gone = 0; c.quieto = 1.8; }
      q.enfado = Math.max(0, q.enfado - .6);
      q.miedo = Math.max(0, q.miedo - .45);
      q.recuerda = Math.max(0, q.recuerda - .35);
      q.confronta = null;
      anota(c.look, 'ayuda', { deltaNivel: -.4, deltaAfin: .65 });
      c.fueJugador = false; if (sucesos.length < 40 && sim.peds.some(o => o !== c && !o.down && Math.hypot(o.x - c.x, o.z - c.z) < 20)) sim.fama?.hecho('ayuda', .4);
      habla(c, 'gracias', true);
      return true;
    },
    // reaccion inmediata al roce o empujon ligero del jugador a pie (proporcionada, sin salir corriendo)
    empuja(c, fromX, fromZ, fuerza = 1) {
      const q = c.mente ||= creaEstado(c.look);
      if (q.empujaCd > 0 || c.down || c.susto > 0) return;
      q.empujaCd = 4.0;
      mirando(c, fromX, fromZ);
      q.enfado = Math.min(1, q.enfado + .22 + fuerza * .18);
      q.recuerda = Math.min(1, q.recuerda + .06 * fuerza);
      anota(c.look, 'empuja', { deltaNivel: .06 * fuerza, deltaAfin: -.08 * fuerza });
      c.quieto = 1.2 + rnd() * .9;
      if (q.t.valor > .72 && q.enfado > .65) q.confronta = { x: fromX, z: fromZ, t: 4.0 };
      habla(c, 'empuja');
    },
    // le quieren quitar el coche: ¿que hace? Depende de como es, de lo que le acabas de hacer y de si tiene salida
    anteRobo(look, { salida = false, arma = false } = {}) { const t = caracter(look), v = t.valor - (arma ? .45 : 0) + (rnd() - .5) * .24; return v > .56 ? 'pelea' : salida && v > .2 ? 'arranca' : v > .4 ? 'forcejea' : 'cede'; },
    defiende(c) { const q = c.mente ||= creaEstado(c.look); q.enfado = 1; q.miedo = Math.min(q.miedo, .2); q.confronta = { x: c.x, z: c.z, t: 30 }; q.pelea = 30; q.aturdido = 0; anota(c.look, 'robo', { deltaNivel: .7, deltaAfin: -.8 }); habla(c, 'defiende', true); },
    grita(c, que) { habla(c, que, true); },
    // le han dado y sigue en pie: cada cual responde segun es
    encaja(c, V) {
      const q = c.mente ||= creaEstado(c.look); q.miedo = Math.min(1, q.miedo + .08 + V * .04 * (1.25 - q.t.valor)); q.enfado = Math.min(1, q.enfado + .32 + V * .04); q.recuerda = Math.min(1, q.recuerda + .32);
      anota(c.look, 'golpe', { deltaNivel: .32, deltaAfin: -.42 });
      if (q.t.valor > .5 && q.enfado > q.miedo) { suelta(c); q.confronta = { x: c.x, z: c.z, t: 10 }; q.pelea = 10; } else escapa(c, sim.p.x, sim.p.z, 3.8 + q.miedo * 3.5);
    },
    // tras levantarse de una caida ragdoll: queda aturdido, cojea y recuerda al culpable
    trasCaida(c, fueJugador = false) {
      const q = c.mente ||= creaEstado(c.look);
      q.aturdido = c.dueno && q.t.valor > .4 ? .5 + rnd() * .5 : 2.1 + rnd() * 1.4;
      c.quieto = Math.max(c.quieto || 0, q.aturdido);
      if (fueJugador) {
        q.recuerda = Math.min(1, q.recuerda + .65);
        q.miedo = Math.min(1, q.miedo + .5);
        q.enfado = Math.min(1, q.enfado + .75);
        anota(c.look, c.dueno ? 'robo' : 'atropello', { deltaNivel: .65, deltaAfin: -.75, veh: sim.p?.mode === 'car' && sim.p?.veh ? sim.p.veh.type + sim.p.veh.color : null });
      }
      habla(c, 'aturdido');
      if (q.t.valor < (c.dueno ? .4 : .55) && fueJugador) q.llamara = 5 + rnd() * 5;
      else if (fueJugador && (c.dueno || q.t.valor > .68)) { q.confronta = { x: c.x, z: c.z, t: c.dueno ? 22 : 9 }; if (c.dueno) { habla(c, 'micoche'); if (q.enfado > q.miedo - .2) q.pelea = 16; } } // le planta cara
    },
    paso(dt) {
      turno = (turno + 1) % TURNOS; callados -= dt;
      const p = sim.p, L = sim.peds;
      for (let i = sucesos.length - 1; i >= 0; i--) if ((sucesos[i].edad += dt) > 1.4) sucesos.splice(i, 1);
      // lo que el jugador esta haciendo tambien se ve
      if (p.mode === 'foot' && p.armado && !p.down) this.pasa('arma', p.x, p.z, true);
      if (p.mode === 'car' && Math.abs(p.v) > 5) { const r = M.nearRoad(p.x, p.z, 12, e => e.cls < 9); if (!r || r.d > r.e.hw + 1) this.pasa('acera', p.x, p.z, true); }
      L.forEach((c, i) => {
        if (c.disputa || c.de) return;
        if (c.down) { if (!c.avisado) { c.avisado = true; this.pasa('derribado', c.x, c.z); } return; }
        const q = c.mente ||= creaEstado(c.look);
        if (q.empujaCd > 0) q.empujaCd -= dt;
        if (q.graba > 0) q.graba -= dt;
        if (q.aturdido > 0) {
          q.aturdido -= dt;
          if (q.aturdido <= 0 && !q.confronta && q.miedo > .45 && q.recuerda > .4) escapa(c, p.x, p.z, 5 + q.miedo * 6, true);
        }
        // movimientos en curso: todos los pasos, para que se vean suaves
        if (!(c.susto > 0)) {
          if (c.sujeta) { /* lo lleva el forcejeo */ }
          else if (q.confronta && !(q.aturdido > 0)) {
            const A = sim.agarre, [mx, mz] = A ? A.meta() : [p.x, p.z]; q.confronta.x = mx; q.confronta.z = mz;
            if (Math.hypot(mx - c.x, mz - c.z) > (c.dueno ? 26 : 15) || (q.confronta.t -= dt) < 0 || c.dueno && p.down) { q.confronta = null; q.vuelve = !!c.dueno && sim.loose?.includes(c.dueno); }
            else if (q.pelea > 0 && p.mode === 'foot' && !p.sujeto && !p.down) { // a puñetazos: se acerca, guarda la distancia y busca el hueco
              q.pelea -= dt; const d = Math.hypot(p.x - c.x, p.z - c.z); mirando(c, p.x, p.z); q.pausa = (q.pausa ?? .4) - dt; if (d > .95) acerca(c, q.confronta, .85, 2.7, dt); else if (d < .6) { c.x -= Math.sin(c.miraA) * dt * 1.2; c.z -= Math.cos(c.miraA) * dt * 1.2; c.quieto = .3; } else { c.quieto = .3; c.av = 0; }
              if (d < 1.15 && q.pausa < 0 && sim.pega?.(c, p, { h: c.miraA, alDar: (V, ux, uz) => sim.meDan?.(c, V, ux, uz) })) { q.pausa = .55 + rnd() * 1.1 * (1.4 - q.t.valor); habla(c, 'pega'); }
              if (q.miedo > q.enfado + .25) { q.pelea = 0; escapa(c, p.x, p.z, 6); }
            }
            else if (A && p.mode === 'foot' && !p.sujeto && (c.ansia = (c.ansia ?? .25) - dt) < 0 && (c.ansia = .7) && rnd() < (c.dueno ? .6 : .4) && sim.forcejeo?.lanza(c, 'vecino')) habla(c, 'agarra'); // se te tira encima
            else if (acerca(c, q.confronta, .7, c.dueno ? 3.6 : 2.6, dt) && A?.intenta(c, 'vecino')) habla(c, 'agarra');
          } else if (q.vuelve && c.dueno && !(q.aturdido > 0)) { // ha salvado el coche: vuelve a su puerta y se va
            const v = c.dueno; if (!sim.loose?.includes(v)) q.vuelve = false; else if (acerca(c, { x: v.x + Math.cos(v.h) * 1.3, z: v.z - Math.sin(v.h) * 1.3 }, .5, 2.2, dt)) { q.vuelve = false; sim.recupera(c); }
          } else if (q.ayuda) {
            if (acerca(c, q.ayuda, 1.15, 2.6, dt) && !q.ayuda.dicho) {
              q.ayuda.dicho = true; habla(c, 'ayuda'); c.llama = 5;
              const caido = L.find(o => o !== c && o.down && !o.muerto && Math.hypot(o.x - q.ayuda.x, o.z - q.ayuda.z) < 2.6);
              if (caido) { caido.muneco?.ayudaLevantar?.(); if (!caido.muneco) { caido.down = false; caido.gone = 0; caido.quieto = 1.6; } }
            }
            if ((q.ayuda.t -= dt) < 0) q.ayuda = null;
          }
          else if (q.curiosea) {
            const san = sim.sanitarios?.find(o => Math.hypot(o.x - c.x, o.z - c.z) < 4.5);
            if (san) {
              const a = Math.atan2(c.x - san.x, c.z - san.z), x = c.x + Math.sin(a) * dt * 1.5, z = c.z + Math.cos(a) * dt * 1.5;
              if (M.inBuilding(x, z) < 0) { c.x = x; c.z = z; }
              mirando(c, san.x, san.z); c.quieto = .3;
              if (!q.dejaPaso) { q.dejaPaso = true; if (q.t.civico > .6) habla(c, 'aparta'); }
            } else {
              const ang = (c.look % 12) * .5236, r = 6.2 + (c.look % 4) * 1.1;
              const C = q.curiosea;
              if (C.px === undefined) { // el corro se hace en la acera, y solo se acerca quien puede sin cruzar
                let x = C.x + Math.sin(ang) * r, z = C.z + Math.cos(ang) * r; const v = enCalzada(M, x, z, .8);
                if (v) { const s = Math.sign((x - v.x) * -v.dz + (z - v.z) * v.dx) || 1; x = v.x - v.dz * s * (v.e.hw + 1.6); z = v.z + v.dx * s * (v.e.hw + 1.6); }
                C.px = x; C.pz = z; C.ok = directo(M, c.x, c.z, x, z);
              }
              if (!C.ok || acerca(c, { x: C.px, z: C.pz }, .9, 1.35, dt)) { c.quieto = .3; c.av = 0; mirando(c, C.x, C.z); }
            }
            if ((q.curiosea.t -= dt) < 0) q.curiosea = null;
          }
        } else q.ayuda = q.curiosea = q.confronta = null;
        if (q.manos > 0) q.manos -= dt;
        if (i % TURNOS !== turno) return;
        const paso = dt * TURNOS;
        q.miedo = Math.max(0, q.miedo - paso * .10);
        q.enfado = Math.max(0, q.enfado - paso * .10);
        q.recuerda = Math.max(0, q.recuerda - paso * .014); // memoria activa ~70 s (sin rencores eternos)
        const mr = recuerdaDe(c.look);
        if (mr) {
          mr.nivel = q.recuerda;
          mr.afinidad *= Math.max(0, 1 - paso * .018);
          if (mr.nivel < .04 && Math.abs(mr.afinidad) < .1 && !mr.encuentros) recuerdos.delete(c.look);
        }
        if (q.saludoNpcCd > 0) q.saludoNpcCd -= paso; if (q.famaCd > 0) q.famaCd -= paso;
        if (q.llamara > 0 && (q.llamara -= paso) <= 0 && !c.down) { c.susto = 0; c.llama = 7; habla(c, 'llama'); sim.avisan?.(c); }
        for (const s of sucesos) {
          if (q.vistos.has(s.n)) continue; const S = SUCESOS[s.tipo], d = Math.hypot(s.x - c.x, s.z - c.z); if (d > Math.max(S.ve, S.oye)) continue;
          const delante = Math.cos(Math.atan2(s.x - c.x, s.z - c.z) - c.h) > -.25; // lo de detras se oye, pero no se ve
          if (!(d < S.oye || d < S.ve && delante && ve(c.x, c.z, s.x, s.z))) continue;
          q.vistos.add(s.n); if (q.vistos.size > 24) q.vistos.delete(q.vistos.values().next().value);
          reacciona(c, s, d); if (c.susto > 0) break;
        }
        // solo se aparta corriendo si recuerda un delito muy grave y reciente (arma/disparo/robo)
        const dj = Math.hypot(p.x - c.x, p.z - c.z);
        const vehId = p.mode === 'car' && p.veh ? p.veh.type + p.veh.color : null;
        const veCulpable = (p.mode === 'foot' && !sim.disfraz && dj < 10) || (vehId && q.vioCoche === vehId && dj < 16);
        const mr2 = recuerdaDe(c.look);
        if (!(c.susto > 0) && !q.confronta && !c.sujeta && q.recuerda > .45 && veCulpable && ['arma', 'disparo', 'explosion', 'robo'].includes(mr2?.ultimo?.tipo) && ve(c.x, c.z, p.x, p.z)) {
          escapa(c, p.x, p.z, 2.4 + q.recuerda * 2.2, true);
          habla(c, fraseRecuerdo(mr2?.ultimo?.tipo));
        }
        // te reconoce por lo que ha leido en el diario (o porque se lo han contado): cada cual a su manera, y una sola vez por noticia
        else if (!(c.susto > 0) && !q.confronta && !q.ayuda && dj < 9 && p.mode === 'foot' && !p.down && !sim.disfraz && !(q.famaCd > 0) && (q.famaCd = 2.5) && Math.cos(Math.atan2(p.x - c.x, p.z - c.z) - c.h) > .1 && ve(c.x, c.z, p.x, p.z) && reconoceFama(c, q, dj)) { /* ya ha reaccionado */ }
        // curiosidad natural: si pasa el jugador muy cerca y camina despacio, gira la cabeza un momento
        else if (!(c.susto > 0) && !(c.charla > 0) && !q.confronta && !q.ayuda && dj < 4.5 && dj > .8 && p.mode === 'foot') {
          const ang = Math.atan2(p.x - c.x, p.z - c.z);
          if (Math.cos(ang - c.h) > .25) c.miraA = ang;
        }
        // sus manias: cada uno tiene la suya, o ninguna
        const mania = c.hojea > 0 || c.susto > 0 || q.confronta || q.ayuda ? null : (q.P ||= persona(c.look)).mania; if (c.hojea > 0) c.hojea -= paso;
        if (mania && dj < 45 && rnd() < .012) { if (mania === 'movil') c.hojea = 5 + rnd() * 9; else if (mania === 'canta') habla(c, 'canta'); else if (mania === 'reloj') { c.quieto = Math.max(c.quieto || 0, 1.1); c.gesto = .3; c.miraA = c.h; } else if (mania === 'estira' && !c.v) c.gesto = .5; else if (mania === 'mira' && !(c.quieto > 0)) { c.quieto = 1.5 + rnd() * 2.5; c.miraA = c.h + (rnd() < .5 ? 1 : -1) * 1.1; } }
        // saludos espontaneos entre conocidos que se cruzan en la acera
        if (!(c.susto > 0) && !(c.quieto > 0) && !c.paso && !c.va && !c.tension && !c.delito && !q.confronta && !q.ayuda && !(q.saludoNpcCd > 0) && q.t.sociable > .58 && lluvia() < .2 && dj < 36 && rnd() < .022) {
          const G = sim.andando;
          if (G && G.size) {
            const bi = Math.floor(c.x / 8), bj = Math.floor(c.z / 8);
            const buck = G.get(bi * 16384 + bj);
            if (buck) for (const o of buck) {
              if (o === c || o.down || o.paso || o.va || o.susto > 0 || o.quieto > 0 || o.tension || o.delito || o.sigue === c || c.sigue === o) continue;
              const d2 = (o.x - c.x) ** 2 + (o.z - c.z) ** 2;
              if (d2 > 1.0 && d2 < 5.2) {
                const ang = Math.atan2(o.x - c.x, o.z - c.z);
                c.h = c.miraA = ang; o.h = o.miraA = ang + Math.PI;
                c.quieto = 2.6 + rnd() * 2; o.quieto = c.quieto;
                c.gesto = .55; o.gesto = .55;
                q.saludoNpcCd = 38;
                // rumores solo si alguien vivio algo grave hace muy poco (sin contagiar rencor a todo el barrio)
                const qo = o.mente ||= creaEstado(o.look), sabe = Math.max(q.recuerda, qo.recuerda);
                if (sabe > .65 && rnd() < .18) {
                  const menos = q.recuerda < qo.recuerda ? q : qo, mas = menos === q ? qo : q;
                  menos.recuerda = Math.max(menos.recuerda, sabe * .28);
                  if (mas.ultimoSuceso && !menos.ultimoSuceso) menos.ultimoSuceso = mas.ultimoSuceso;
                  menos.deOidas = true;
                  habla(c, 'rumor'); break;
                }
                if ((q.ultimoSuceso || qo.ultimoSuceso) && rnd() < .25) {
                  const su = q.ultimoSuceso || qo.ultimoSuceso;
                  q.ultimoSuceso = qo.ultimoSuceso = su;
                  habla(c, 'rumor'); break;
                }
                habla(c, q.rol === 'turista' ? 'saludo_turista' : 'saludo_residente');
                break;
              }
            }
          }
        }
        // el miedo se contagia solo ante una estampida real de varias personas muy cerca
        if (!(c.susto > 0) && q.t.valor < .55) {
          let n = 0, sx = 0, sz = 0; const G = sim.andando;
          if (G && G.size) {
            const i0 = Math.floor((c.x - 7) / 8), i1 = Math.floor((c.x + 7) / 8), j0 = Math.floor((c.z - 7) / 8), j1 = Math.floor((c.z + 7) / 8);
            for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of G.get(i * 16384 + j) || []) {
              if (o.susto > 3.5 && Math.abs(o.x - c.x) < 7 && Math.abs(o.z - c.z) < 7) { n++; sx += o.x - Math.sin(o.huye) * 12; sz += o.z - Math.cos(o.huye) * 12; }
            }
          } else {
            for (const o of L) if (o.susto > 3.5 && Math.abs(o.x - c.x) < 7 && Math.abs(o.z - c.z) < 7) { n++; sx += o.x - Math.sin(o.huye) * 12; sz += o.z - Math.cos(o.huye) * 12; }
          }
          if (n >= 3 + Math.round(q.t.valor * 4)) { q.miedo = Math.max(q.miedo, .45); escapa(c, sx / n, sz / n, 2.4 + rnd() * 2.0, true); }
        }
        // lluvia: sacar paraguas del inventario si llevan; los que no llevan (o en chaparron fuerte) buscan cobijo bajo fachadas/soportales
        const ll = lluvia();
        if (ll > .20 && !c.down && !c.susto && !c.beach) {
          const tieneP = c.tieneParaguas ??= (((Math.sin((c.look || 1) * 91.7 + 17.3) * 43758.5453) % 1 + 1) % 1) < .68;
          const colP = c.paraguasColor ??= ['#1b3252', '#6e1e2b', '#2c3539', '#1f4f3c', '#b8861e', '#3e506b', '#5a2a5e', '#d6cfc2'][(c.look || 1) % 8];
          const quiereCobijo = !c.bajoCubierto && !c.va && !c.paso && !c.sit && !c.agente && (!tieneP || ll > .62);
          if (quiereCobijo && !(c.buscaRefCd > 0)) {
            c.buscaRefCd = 8;
            // busca un punto pegado a una fachada cercana (fuera de calzada y carril bici)
            let mejor = null, bd = 26;
            for (let a = 0; a < 12; a++) {
              const ang = a * (Math.PI * 2 / 12) + ((c.look || 0) % 7) * .12;
              const sx = Math.sin(ang), sz = Math.cos(ang);
              for (let r = 2; r <= 24; r += 2) {
                const bx = c.x + sx * r, bz = c.z + sz * r;
                if (M.inBuilding(bx, bz) < 0) continue;
                const wx = c.x + sx * Math.max(.5, r - 1.25), wz = c.z + sz * Math.max(.5, r - 1.25);
                if (M.inBuilding(wx, wz) >= 0) break;
                if (M.insideRoad?.(wx, wz, null, .2) || M.enCarrilBici?.(wx, wz, .35)) break;
                if (r < bd) { bd = r; mejor = { x: wx, z: wz, mira: Math.atan2(-sx, -sz) }; }
                break;
              }
            }
            if (mejor) {
              c.charla = 0;
              c.va = {
                x: mejor.x, z: mejor.z, v: tieneP ? 1.85 : 2.55, cerca: .65, t: 14,
                llega(o) {
                  o.bajoCubierto = true;
                  o.paraguas = false;
                  o.miraA = mejor.mira;
                  o.quieto = 12;
                },
              };
            }
          }
          if (c.buscaRefCd > 0) c.buscaRefCd -= paso;
          if (c.bajoCubierto) {
            c.paraguas = false;
            c.quieto = Math.max(c.quieto || 0, 2.5);
          } else if (tieneP && !c.sit && !c.llama && !c.fuma && !(q.manos > 0) && !c.agente) {
            c.paraguas = colP;
          } else {
            c.paraguas = false;
          }
          if (c.ped && c.v && !c.bajoCubierto && !q.prisa) {
            q.prisa = c.v;
            c.v = tieneP ? Math.min(1.75, c.v * 1.15) : Math.min(2.75, c.v * 1.48);
            c.charla = 0;
            if (rnd() < .14) habla(c, 'saludo_lluvia');
          }
        } else if (ll < .12) {
          c.paraguas = false;
          if (c.bajoCubierto) { c.bajoCubierto = false; c.quieto = 0; }
          if (q.prisa) { c.v = q.prisa; q.prisa = 0; }
        }
        // bañistas/gente en toalla recogen cuando empieza a llover de verdad
        if (c.beach && c.sit && ll > .32) { c.sit = false; c.beach = false; }
      });
    },
  };
}
