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
const una = l => l[Math.random() * l.length | 0];
export function createChatter(camera, el) {
  const voz = document.createElement('div'); voz.className = 'say voz'; el.appendChild(voz); let quien = null, hasta = 0;
  const pool = [...Array(3)].map(() => { const d = document.createElement('div'); d.className = 'say'; d.dir = 'auto'; el.appendChild(d); return { d, ped: null, t: 0 }; });
  let wait = 1;
  const v = camera.position.clone();
  return {
    // una frase de alguien concreto (policia): globo propio sobre su cabeza
    dice(q, texto, s = 4) { quien = q; hasta = s; voz.textContent = texto; },
    update(dt, peds, p, ground) {
      wait -= dt;
      if (quien) { if ((hasta -= dt) <= 0) { quien = null; voz.style.display = 'none'; } else { v.set(quien.x, ground(quien) + 2.15, quien.z).project(camera); const si = v.z < 1 && Math.abs(v.x) < .95 && Math.abs(v.y) < .95; voz.style.display = si ? 'block' : 'none'; if (si) voz.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`; } }
      for (const b of pool) {
        if (b.ped && ((b.t -= dt) <= 0 || b.ped.down || b.ped.gone)) { b.ped = null; b.d.style.display = 'none'; }
        if (!b.ped && wait <= 0) {
          const near = peds.filter(c => !c.down && Math.hypot(c.x - p.x, c.z - p.z) < 14 && !pool.some(o => o.ped === c));
          if (near.length) { b.ped = near[Math.random() * near.length | 0]; b.t = 3.5; const c = b.ped, d = Math.hypot(c.x - p.x, c.z - p.z); b.d.textContent = una(c.susto > 0 ? (p.mode === 'car' ? DICHOS.coche : DICHOS.susto) : p.armado && d < 9 ? DICHOS.arma : d < 2.5 && Math.random() < .7 ? DICHOS.cerca : LINES); wait = c.susto > 0 ? .6 : 1.5 + Math.random() * 3; }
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
