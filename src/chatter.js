// Conversaciones de calle en los idiomas que se oyen en Salou. Se reparten al azar, sin depender del aspecto
const LINES = [
  'Quina calor que fa avui!', 'Anem a la platja?', 'Ens veiem al passeig.', 'On has aparcat?',
  '¿Nos tomamos algo en el paseo?', 'El bus a Reus sale en nada.', '¡Qué calor hace hoy!', '¿Has visto el tráfico?',
  'Which way is the beach?', 'Lovely evening, isn\'t it?', 'Où est la plage ?', 'On va manger une glace ?',
  'Wo ist der Strand?', 'Lekker weer vandaag!', 'Пойдём на пляж?', 'Andiamo al porto?',
  'السلام عليكم، كيف حالك؟', 'الجو جميل اليوم', 'نلتقي على الشاطئ', 'Hai să mergem la mare!',
];
export function createChatter(camera, el) {
  const pool = [...Array(3)].map(() => { const d = document.createElement('div'); d.className = 'say'; d.dir = 'auto'; el.appendChild(d); return { d, ped: null, t: 0 }; });
  let wait = 1;
  const v = camera.position.clone();
  return {
    update(dt, peds, p, ground) {
      wait -= dt;
      for (const b of pool) {
        if (b.ped && ((b.t -= dt) <= 0 || b.ped.down || b.ped.gone)) { b.ped = null; b.d.style.display = 'none'; }
        if (!b.ped && wait <= 0) {
          const near = peds.filter(c => !c.down && Math.hypot(c.x - p.x, c.z - p.z) < 14 && !pool.some(o => o.ped === c));
          if (near.length) { b.ped = near[Math.random() * near.length | 0]; b.t = 3.5; b.d.textContent = LINES[Math.random() * LINES.length | 0]; wait = 1.5 + Math.random() * 3; }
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
