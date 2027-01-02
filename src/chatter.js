// Conversaciones de calle coherentes: cada persona habla siempre en su propio idioma,
// segun su caracter, rol, plan actual, hora, clima y lo que recuerda del jugador.
import { persona } from './caracter.js';

const UNA = (l, seed) => l[Math.floor((seed ?? Math.random()) * l.length) % l.length];
const hPick = (n, k) => { const s = Math.sin((n || 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };

const PELIGRO = {
  es: ['¡Socorro, corre!', '¡Aléjate de mí!', '¡Que alguien llame al 112!', '¡Madre mía, vámonos de aquí!'],
  ca: ['Ajuda, correu!', 'Fora, fora!', 'Que algú truqui al 112!'],
  en: ['Help! Run!', 'Get away from here!', 'Call the police!'],
  fr: ['Au secours !', 'Vite, on s’en va !', 'Appelez la police !'],
  de: ['Hilfe! Lauf weg!', 'Ruf die Polizei!'],
};
const ARMA = {
  es: ['¡Tiene un arma! ¡Cuidado!', '¡Baja eso ahora mismo!', '¡Policía, va armado!'],
  ca: ['Porta una arma! Vigileu!', 'Abaixa això ara mateix!'],
  en: ['He’s got a gun!', 'Watch out, he’s armed!'],
  fr: ['Il a une arme ! Attention !'],
  de: ['Er hat eine Waffe! Vorsicht!'],
};
const ENFADO = {
  es: ['Déjame en paz, que ya me has cansado.', '¿Otra vez buscando lío?', 'Mira por dónde vas, anda.'],
  ca: ['Deixa’m en pau, sisplau.', 'Vigila per on vas, home!'],
  en: ['Leave me alone, please.', 'Watch where you’re going!'],
  fr: ['Laisse-moi tranquille !'],
  de: ['Lass mich in Ruhe!'],
};
const RECUERDO = {
  ayuda: {
    es: ['¡Eh, gracias otra vez por levantarme antes!', 'No me olvido de que me echaste una mano.', 'Si necesitas algo por Salou, ya sabes.'],
    ca: ['Gràcies un altre cop per ajudar-me abans!', 'Què tal? Encara recordo el favor.'],
    en: ['Hey, thanks again for helping me up!'],
    fr: ['Merci encore de m’avoir aidé tout à l’heure !'],
    de: ['Danke nochmal für die Hilfe vorhin!'],
  },
  empuja: {
    es: ['Tú eres el que me empujó antes. Ten cuidado.', 'A ver si esta vez miras por dónde caminas.'],
    ca: ['Tu ets el que m’ha empentat abans. Vigila!'],
    en: ['You bumped into me earlier. Watch it.'],
    fr: ['C’est toi qui m’as bousculé tout à l’heure.'],
    de: ['Du hast mich vorhin angerempelt!'],
  },
  atropello: {
    es: ['¡Tú eres el que casi me atropella antes!', 'Me acuerdo bien de tu coche… qué peligro.'],
    ca: ['Tu quasi m’atropelles abans! Què perill!'],
    en: ['You nearly ran me over earlier! Stay back!'],
    fr: ['Tu as failli m’écraser tout à l’heure !'],
    de: ['Du hättest mich vorhin fast überfahren!'],
  },
  arma: {
    es: ['¡Tú eres el del arma de antes! No te acerques.', 'Aún me tiemblan las piernas desde lo de antes…'],
    ca: ['Tu ets el de l’arma d’abans! No t’acostis.'],
    en: ['You’re the one with the gun earlier! Stay away!'],
    fr: ['C’est toi avec l’arme ! Recule !'],
    de: ['Du warst das mit der Waffe! Bleib weg!'],
  },
  robo: {
    es: ['¡Tú eres el que intentó robarme el coche!', 'Ya sé bien quién eres… ni te acerques.'],
    ca: ['Tu ets el del cotxe! Ni t’hi acostis.'],
    en: ['You tried to steal my car! Stay back!'],
    fr: ['C’est toi qui as voulu voler ma voiture !'],
    de: ['Du wolltest mein Auto klauen!'],
  },
  rumor: {
    es: ['Me han hablado de ti por el barrio… paso de líos.', 'Dicen que la has liado hace nada por aquí.'],
    ca: ['M’han parlat de tu pel barri… passo de problemes.'],
    en: ['People are talking about you… I don’t want trouble.'],
    fr: ['On parle de toi dans le quartier…'],
    de: ['Man redet über dich hier…'],
  },
  saludo: {
    es: ['¡Hombre, otra vez por aquí!', 'Ey, ¿qué tal va el paseo?', 'Nos cruzamos todo el rato hoy, eh.'],
    ca: ['Ei, un altre cop per aquí!', 'Què tal va el dia?'],
    en: ['Oh, hi again! Nice seeing you around.'],
    fr: ['Tiens, rebonjour !'],
    de: ['Oh, hallo nochmal!'],
  },
};
const AGENDA_FRASES = {
  trabajo: { es: ['Llego justo al turno…', 'Otra jornada más en el paseo.', 'A ver si hoy cierra tranquilo.'], ca: ['Arribo just a la feina.', 'Una altra jornada al passeig.'] },
  comer: { es: ['A ver si pillo mesa en la terraza.', 'Tengo un hambre que no veo.', 'Hoy toca comer algo rápido.'], ca: ['A veure si trobo taula a la terrassa.', 'Tinc una gana…'] },
  playa: { es: ['Bajo un rato a la arena.', 'Si no hay viento, me baño.', 'A pillar sitio cerca de la orilla.'], ca: ['Baixo una estona a la platja.', 'Si fa bo, em banyo.'] },
  compras: { es: ['Solo voy a por cuatro cosas.', 'Paso por el súper y para casa.'], ca: ['Vaig a fer quatre encàrrecs.'] },
  paseo: { es: ['Qué gusto pasear sin prisa.', 'Estiro un poco las piernas antes de cenar.'], ca: ['Quin gust passejar tranquil.'] },
  descanso: { es: ['Me siento un momento a la sombra.', 'Necesito descansar los pies.'], ca: ['Em sento una estona a l’ombra.'] },
  bus: { es: ['A ver si no se me escapa el bus.', 'Espero que venga puntual el de Reus.'], ca: ['A veure si no perdo el bus.'] },
  fiesta: { es: ['Hoy nos quedamos hasta tarde.', 'A ver si no hay mucha cola en la disco.'], ca: ['Avui sortim fins tard!'] },
  casa: { es: ['Ya va siendo hora de recogerme.', 'Me voy directo al sofá.'], ca: ['Ja va sent hora d’anar cap a casa.'] },
};
const CLIMA_FRASES = {
  lluvia: {
    es: ['¡Vaya chaparrón nos ha caído!', 'Y yo sin paraguas…', 'Hoy no pisa nadie la playa.'],
    ca: ['Quin xàfec que cau!', 'I jo sense paraigua…'],
    en: ['So much for the Spanish sun…', 'Where’s my umbrella?'],
    fr: ['Quel temps ! Et pas de parapluie…'],
    de: ['So ein Regen! Und kein Schirm…'],
  },
  nubes: {
    es: ['Está nublando rápido, a ver si aguanta.', 'Se ha quedado buen día sin tanto sol.'],
    ca: ['S’està ennuvolant de pressa.', 'S’agraeix que no piqui tant el sol.'],
    en: ['Looks a bit cloudy today, nice breeze though.'],
    fr: ['C’est un peu nuageux aujourd’hui.'],
    de: ['Ziemlich wolkig heute.'],
  },
  tormenta: {
    es: ['¡Vaya tormenta! Hay que ponerse a cubierto.', 'Han caído unos truenos tremendos…'],
    ca: ['Quina tempesta! Cap a sota cobert!'],
    en: ['Crazy storm! Let’s find some cover.'],
    fr: ['Quel orage ! Il faut s’abriter !'],
    de: ['Was für ein Sturm!'],
  },
};
const NOCHE = {
  es: ['¿A qué garito vamos luego?', 'Menudo ambiente hay hoy por Carles Buïgas.', 'Luego un kebab antes de subir.', 'Mañana lo voy a pagar caro…'],
  ca: ['A quina disco anem després?', 'Quin ambient hi ha avui per aquí!'],
  en: ['Where’s the party tonight?', 'One more drink and we’re off!'],
  fr: ['On sort où ce soir ?'],
  de: ['Wo ist heute Abend was los?'],
};
const PLAYA = {
  es: ['El agua está de lujo hoy.', 'Acuérdate de la crema.', 'Vigila las toallas un segundo.', 'Qué a gusto se está en la orilla.'],
  ca: ['L’aigua està boníssima avui.', 'Quina sorra més fina.'],
  en: ['The water feels amazing today!', 'Don’t forget sunscreen.'],
  fr: ['L’eau est super bonne aujourd’hui !'],
  de: ['Das Wasser ist heute herrlich warm!'],
};
const MANANA = {
  es: ['Primero un café y luego ya veremos.', 'Qué bien sienta esta hora sin calor.', '¿Vamos a por unos churros?'],
  ca: ['Bon dia! Primer un cafè.', 'Aquesta hora sense calor és la millor.'],
  en: ['Coffee first, beach second.', 'Morning! Lovely breeze today.'],
  fr: ['Bonjour ! Un café avant la plage ?'],
  de: ['Guten Morgen! Erstmal einen Kaffee.'],
};
const BASE = {
  es: ['Qué calor hace hoy por el paseo.', 'Imposible aparcar cerca de la playa.', 'A ver cuándo ponen en marcha el tranvía.', 'Salou en verano no para nunca.'],
  ca: ['Quina calor que fa avui!', 'Impossible aparcar a prop de la platja.', 'Ens veiem pel passeig.'],
  en: ['Excuse me, which way is Llevant beach?', 'Lovely town, Salou.', 'How far is PortAventura from here?'],
  fr: ['On va manger une glace sur le front de mer ?', 'C’est sympa Salou le soir.'],
  de: ['Wo geht’s hier zum Strand?', 'Schöne Promenade hier in Salou.'],
};
const CERCA_SECO = ['Déjame en paz.', 'Tengo prisa, perdona.', 'Ahora no puedo hablar.'];
const CERCA_TIMIDO = ['Ah, perdona…', 'Disculpa.', 'Perdona, paso.'];
const CHARLAS = {
  dia: [
    ['es', '¿Has ido ya a PortAventura?', 'Ayer. Menuda cola para el Shambhala.'],
    ['es', '¿Quedamos en la Font Lluminosa?', 'A las diez, que es cuando la encienden.'],
    ['es', 'Me han multado con el patinete.', 'Normal, ibas sin casco por la acera.'],
    ['es', 'Han puesto control en Plaça Europa.', 'Pues mejor ir andando hoy.'],
    ['es', '¿Cuánto te ha costado la paella?', 'Mejor no preguntes…'],
    ['ca', 'Quina calor, no?', 'I que ho diguis, sort de la brisa.'],
    ['ca', '¿Anem a la platja després?', 'D’acord, agafo la tovallola.'],
    ['en', 'Should we walk down to the beach?', 'Sure, let’s grab a cold drink first.'],
    ['fr', 'On va vers le port ?', 'Oui, il fait super bon ce soir.'],
  ],
  lluvia: [
    ['es', 'Vaya tormenta, ¿no?', 'Sí, menuda suerte la nuestra en pleno verano.'],
    ['es', '¿Nos metemos en un bar hasta que pase?', 'Venga, un café y esperamos.'],
    ['ca', 'Quin xàfec!', 'A veure si escampa aviat.'],
    ['en', 'So much for our beach day.', 'Guess it’s coffee indoors instead.'],
  ],
  noche: [
    ['es', '¿Tienes lista para la disco?', 'Sí, antes de la una entramos gratis.'],
    ['es', 'La cola da la vuelta a la esquina.', 'Bueno, hoy merece la pena esperar.'],
    ['ca', 'Avui no tornem fins les sis.', 'Demà ho pagarem, ja veuràs.'],
    ['en', 'Where are we heading next?', 'Let’s check out Carles Buïgas.'],
  ],
  rumor: [
    ['es', 'Oye, ¿has visto el lío que ha habido hace nada?', 'Sí, la policía ha pasado pitando hace un momento.'],
    ['es', 'Ten cuidado por aquí, dicen que hay uno armándola.', 'Madre mía, me voy para el paseo entonces.'],
    ['ca', 'Has vist què ha passat abans?', 'Sí, millor passar per l’altre carrer.'],
  ],
};

const lista = (obj, idi) => obj[idi] || obj.es || Object.values(obj)[0];

export function createChatter(camera, el, habla = null) {
  const voz = document.createElement('div'); voz.className = 'say voz'; el.appendChild(voz); let quien = null, hasta = 0;
  const pool = [...Array(3)].map(() => { const d = document.createElement('div'); d.className = 'say'; d.dir = 'auto'; el.appendChild(d); return { d, ped: null, t: 0 }; });
  let wait = 1;
  const v = camera.position.clone();
  const dicePara = (c, ctx, near) => {
    const P = persona(c.look || 1), idi = P.idioma || 'es', mem = ctx.memoria?.(c.look) || null;
    const q = c.mente, d = Math.hypot(c.x - (ctx.p?.x || 0), c.z - (ctx.p?.z || 0));
    const tNow = ctx.tNow || 0;
    // 1. peligro real o arma a la vista
    if (c.susto > 0 || q?.miedo > .48) return [UNA(lista(PELIGRO, idi)), null, 1];
    if (ctx.p?.armado && d < 10) return [UNA(lista(ARMA, idi)), null, 1];
    // 2. recuerdo reciente sobre el jugador (solo si es fresco y relevante)
    if (d < 8.5 && mem?.ultimo?.tipo) {
      const tp = mem.ultimo.tipo;
      if (mem.afinidad < -.55 && RECUERDO[tp] && (tNow - (c._recDijo || -99)) > 28) { c._recDijo = tNow; return [UNA(lista(RECUERDO[tp], idi)), null, 1]; }
      if (tp === 'ayuda' && mem.afinidad > .25 && (tNow - (c._recDijo || -99)) > 28) { c._recDijo = tNow; return [UNA(lista(RECUERDO.ayuda, idi)), null, 0]; }
      if (tp === 'empuja' && mem.afinidad < -.3 && (tNow - (c._recDijo || -99)) > 28) { c._recDijo = tNow; return [UNA(lista(RECUERDO.empuja, idi)), null, 0]; }
      if (tp === 'saludo' && mem.encuentros >= 2 && (tNow - (c._recDijo || -99)) > 40) { c._recDijo = tNow; return [UNA(lista(RECUERDO.saludo, idi)), null, 0]; }
    }
    if (q?.enfado > .35) return [UNA(lista(ENFADO, idi)), null, 0];
    // 3. muy cerca del jugador: personalidad real (timido / malhumorado no suelta fiestas)
    if (d < 2.8) {
      if (P.arquetipo === 'malhumorado') return [UNA(CERCA_SECO), null, 0];
      if (P.arquetipo === 'timido') return [UNA(CERCA_TIMIDO), null, 0];
    }
    // 4. conversacion coherente de dos en el MISMO idioma y contexto real
    const otro = near.find(o => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 4.2 && (persona(o.look || 1).idioma || 'es') === idi);
    if (otro && d >= 2.2 && Math.random() < .46) {
      const hayRumor = !!(q?.ultimoSuceso || otro.mente?.ultimoSuceso);
      const grupo = hayRumor && Math.random() < .55 ? CHARLAS.rumor : ctx.lluvia ? CHARLAS.lluvia : (ctx.hora >= 21.5 || ctx.hora < 5.5) ? CHARLAS.noche : CHARLAS.dia;
      const opciones = grupo.filter(x => x[0] === idi);
      if (opciones.length) {
        const [, a, r] = UNA(opciones);
        return [a, { c: otro, texto: r }, 0];
      }
    }
    // 5. clima real, agenda actual, franja horaria o playa (coherente con su rol)
    if (ctx.tormenta) return [UNA(lista(CLIMA_FRASES.tormenta, idi)), null, 0];
    if (ctx.lluvia) return [UNA(lista(CLIMA_FRASES.lluvia, idi)), null, 0];
    const que = c.meta?.que;
    if (que && AGENDA_FRASES[que] && Math.random() < .45) return [UNA(lista(AGENDA_FRASES[que], idi)), null, 0];
    if (ctx.playa && (ctx.hora >= 8 && ctx.hora < 21.5) && Math.random() < .65) return [UNA(lista(PLAYA, idi)), null, 0];
    if (ctx.hora >= 21.5 || ctx.hora < 5.5) return [UNA(lista(NOCHE, idi)), null, 0];
    if (ctx.hora >= 6 && ctx.hora < 11.5) return [UNA(lista(MANANA, idi)), null, 0];
    if (ctx.nubes > .55 && Math.random() < .45) return [UNA(lista(CLIMA_FRASES.nubes, idi)), null, 0];
    return [UNA(lista(BASE, idi)), null, 0];
  };

  return {
    // una frase de alguien concreto (policia, interaccion, agenda): globo propio sobre su cabeza
    dice(q, texto, s = 4) { quien = q; hasta = s; voz.textContent = texto; habla?.di(q, texto, q.agente || q.modo || q.sanitario || q.llama > 0 ? 2 : 1); },
    update(dt, peds, p, ground, ctx = {}) {
      wait -= dt;
      ctx.p = p; ctx.tNow = (ctx.tNow ?? 0) + dt;
      if (quien) { if ((hasta -= dt) <= 0) { quien = null; voz.style.display = 'none'; } else { v.set(quien.x, ground(quien) + 2.15, quien.z).project(camera); const si = v.z < 1 && Math.abs(v.x) < .95 && Math.abs(v.y) < .95; voz.style.display = si ? 'block' : 'none'; if (si) voz.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`; } }
      for (const b of pool) {
        if (b.ped && ((b.t -= dt) <= 0 || b.ped.down || b.ped.gone)) { b.ped = null; b.d.style.display = 'none'; if (b.replica) { const r = b.replica; b.replica = null; if (!r.c.down) { b.ped = r.c; b.t = 3.2; b.d.textContent = r.texto; habla?.di(r.c, r.texto, 0); } } }
        if (!b.ped && wait <= 0) {
          const near = peds.filter(c => !c.down && Math.hypot(c.x - p.x, c.z - p.z) < 14 && !pool.some(o => o.ped === c) && (c.susto > 0 || !c._chCd || ctx.tNow > c._chCd));
          if (near.length) {
            const c = near[Math.floor(hPick(ctx.tNow * 10 + near.length, 3) * near.length) % near.length];
            b.ped = c; b.t = 3.6; c._chCd = ctx.tNow + 14;
            const [txt, rep, prio] = dicePara(c, ctx, near);
            b.d.textContent = txt; b.replica = rep;
            habla?.di(c, txt, prio);
            wait = c.susto > 0 ? .7 : 2.0 + Math.random() * 2.8;
          }
        }
        if (!b.ped) continue;
        const c = b.ped; v.set(c.x, ground(c) + 2.05, c.z).project(camera);
        b.x = (v.x + 1) / 2 * innerWidth; b.y = (1 - v.y) / 2 * innerHeight; // sin globos cortados ni encima de otros
        const seen = v.z < 1 && Math.abs(v.x) < .8 && Math.abs(v.y) < .95 && !pool.some(o => o !== b && o.ped && o.d.style.display === 'block' && Math.abs(o.x - b.x) < 190 && Math.abs(o.y - b.y) < 40);
        b.d.style.display = seen ? 'block' : 'none';
        if (seen) b.d.style.transform = `translate(${b.x}px,${b.y}px) translate(-50%,-100%)`;
      }
    }
  };
}
