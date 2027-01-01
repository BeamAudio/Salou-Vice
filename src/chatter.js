// Conversaciones de calle en los idiomas que se oyen en Salou. Se reparten al azar, sin depender del aspecto
const LINES = [
  'Quina calor que fa avui!', 'Anem a la platja?', 'Ens veiem al passeig.', 'On has aparcat?',
  '¿Nos tomamos algo en el paseo?', 'El bus a Reus sale en nada.', '¡Qué calor hace hoy!', '¿Has visto el tráfico?',
  'Which way is the beach?', 'Lovely evening, isn\'t it?', 'Où est la plage ?', 'On va manger une glace ?',
  'Wo ist der Strand?', 'Lekker weer vandaag!', 'Пойдём на пляж?', 'Andiamo al porto?',
  'السلام عليكم، كيف حالك؟', 'الجو جميل اليوم', 'نلتقي على الشاطئ', 'Hai să mergem la mare!',
];
const DICHOS = {
  susto: ['¡Socorro!', '¡Corre, corre!', '¡Ay, madre!', 'Run!', '¡Que alguien llame al 112!', 'Au secours !'],
  arma: ['¡Tiene un arma!', '¡Eh, baja eso!', '¡Cuidado, va armado!', 'He’s got a gun!'],
  coche: ['¡Mira por dónde vas!', '¡Animal!', '¡Que casi me atropellas!', 'Ves amb compte, home!', 'Idiot!'],
  cerca: ['¿Qué miras?', 'Perdona, no soy de aquí.', 'Bon dia!', 'Ei, què tal?', 'Hello there!', '¿Tienes fuego?', 'Guapo, ¿vas a la playa?'],
};
// segun el momento y el sitio
const NOCHE = ['¿A qué discoteca vamos?', 'Yo hoy no vuelvo antes de las seis.', 'Where is the party tonight?', '¿Tienes pulsera para entrar?', 'Demà treballo, eh.', 'Me duelen los pies.', 'On sort ce soir ?', '¿Pillamos un kebab?', 'One more drink!', 'La cola llega a la calle.'];
const LLUVIA = ['¡Vaya tormenta!', 'Corre, que nos mojamos.', 'Plou a bots i barrals!', 'So much for the sunshine.', '¿Y el paraguas?', 'Quel temps !', 'Mañana playa, decían.'];
const PLAYA = ['¿Te has puesto crema?', 'El agua está buenísima.', 'Vigila las toallas.', 'Ist das Wasser warm?', 'Una cervecita y al agua.', 'Quina sorra més fina.', 'My back is burnt.', '¿Alquilamos una moto de agua?'];
const MANANA = ['Bon dia! Un cafè?', 'Voy a por churros.', '¿Dónde se coge el bus de PortAventura?', 'Breakfast first.', 'Hoy hago el Shambhala sí o sí.', 'He dormido dos horas.'];
// conversaciones de dos: uno dice y el de al lado contesta
const CHARLAS = [
  ['¿Has ido ya a PortAventura?', 'Ayer. Tres horas de cola.'], ['¿Quedamos en la Font Lluminosa?', 'A las diez, que es cuando baila.'], ['Quina calor, no?', 'I que ho diguis.'],
  ['¿Cuánto te ha costado la paella?', 'No preguntes.'], ['Do you speak Spanish?', 'Only "cerveza".'], ['¿Vienes a la cala?', 'Si no hay que subir cuestas...'],
  ['Han puesto un control en plaza Europa.', 'Pues yo no cojo el coche.'], ['El tranvía, ¿pa cuándo?', 'Eso dicen desde hace años.'], ['Me han multado con el patinete.', 'Normal, ibas sin casco.'],
  ['Tu primo vive en Vilafortuny, ¿no?', 'En Cambrils. Casi.'], ['¿Cenamos en el puerto?', 'Si invitas tú.'], ['On va à la plage ?', 'Encore ?'], ['Has visto al de las trenzas?', 'Siempre corriendo, sí.'],
];
const una = l => l[Math.random() * l.length | 0];
export function createChatter(camera, el, voces) {
  const voz = document.createElement('div'); voz.className = 'say voz'; el.appendChild(voz); let quien = null, hasta = 0;
  const pool = [...Array(3)].map(() => { const d = document.createElement('div'); d.className = 'say'; d.dir = 'auto'; el.appendChild(d); return { d, ped: null, t: 0 }; });
  let wait = 1;
  const v = camera.position.clone();
  return {
    // una frase de alguien concreto (policia): globo propio sobre su cabeza
    dice(q, texto, s = 4) { quien = q; hasta = s; voz.textContent = texto; voces?.di(texto, 4, 3, true); },
    update(dt, peds, p, ground, ctx = {}) {
      wait -= dt;
      if (quien) { if ((hasta -= dt) <= 0) { quien = null; voz.style.display = 'none'; } else { v.set(quien.x, ground(quien) + 2.15, quien.z).project(camera); const si = v.z < 1 && Math.abs(v.x) < .95 && Math.abs(v.y) < .95; voz.style.display = si ? 'block' : 'none'; if (si) voz.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`; } }
      for (const b of pool) {
        if (b.ped && ((b.t -= dt) <= 0 || b.ped.down || b.ped.gone)) { b.ped = null; b.d.style.display = 'none'; if (b.replica) { const r = b.replica; b.replica = null; if (!r.c.down) { b.ped = r.c; b.t = 3.2; b.d.textContent = r.texto; } } }
        if (!b.ped && wait <= 0) {
          const near = peds.filter(c => !c.down && Math.hypot(c.x - p.x, c.z - p.z) < 14 && !pool.some(o => o.ped === c));
          if (near.length) { b.ped = near[Math.random() * near.length | 0]; b.t = 3.5; const c = b.ped, d = Math.hypot(c.x - p.x, c.z - p.z); const otro = near.find(o => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 4), ambiente = ctx.lluvia ? LLUVIA : ctx.playa ? PLAYA : ctx.hora >= 21 || ctx.hora < 6 ? NOCHE : ctx.hora < 12 ? MANANA : LINES;
            b.replica = null;
            if (!(c.susto > 0) && !(p.armado && d < 9) && d >= 2.5 && otro && Math.random() < .45) { const [a, r] = una(CHARLAS); b.d.textContent = a; b.replica = { c: otro, texto: r }; }
            else b.d.textContent = una(c.susto > 0 ? (p.mode === 'car' ? DICHOS.coche : DICHOS.susto) : p.armado && d < 9 ? DICHOS.arma : d < 2.5 && Math.random() < .7 ? DICHOS.cerca : Math.random() < .55 ? ambiente : LINES); wait = c.susto > 0 ? .6 : 1.5 + Math.random() * 3; }
        }
        if (!b.ped) continue;
        const c = b.ped; v.set(c.x, ground(c) + 2.05, c.z).project(camera);
        b.x = (v.x + 1) / 2 * innerWidth; b.y = (1 - v.y) / 2 * innerHeight; // sin globos cortados ni encima de otros
        const seen = v.z < 1 && Math.abs(v.x) < .8 && Math.abs(v.y) < .95 && !pool.some(o => o !== b && o.ped && o.d.style.display === 'block' && Math.abs(o.x - b.x) < 190 && Math.abs(o.y - b.y) < 40);
        b.d.style.display = seen ? 'block' : 'none';
        if (seen && b.dicho !== b.d.textContent) { b.dicho = b.d.textContent; voces?.di(b.dicho, Math.hypot(c.x - p.x, c.z - p.z), c.look || 0); }
        if (seen) b.d.style.transform = `translate(${b.x}px,${b.y}px) translate(-50%,-100%)`;
      }
    }
  };
}
