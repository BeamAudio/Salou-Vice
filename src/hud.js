// HUD de ciudad abierta: dinero y estrellas grandes, cifras que saltan, calle que entra deslizando,
// velocimetro de aguja y rotulos a pantalla completa. Solo mira lo que el juego ya escribe en la pagina.

// diferencia entre dos textos de dinero ("120 €" -> "70 €" = -50); null si no hay cambio
export function diferencia(antes, ahora) {
  const n = t => (t == null || t === '' ? null : parseInt(String(t).replace(/[^\d-]/g, ''), 10));
  const a = n(antes), b = n(ahora);
  return a == null || b == null || Number.isNaN(a) || Number.isNaN(b) || a === b ? null : b - a;
}
// angulo de la aguja: de -120 (parado) a 120 grados (240 km/h)
export const aguja = kmh => Math.max(0, Math.min(240, kmh)) - 120;

export function creaHud(doc = document) {
  const $ = id => doc.getElementById(id);
  const mira = (id, fn) => { const e = $(id); if (e) new MutationObserver(() => fn(e.textContent, e)).observe(e, { childList: true, characterData: true, subtree: true }); };
  const salta = e => { e.classList.remove('salta'); void e.offsetWidth; e.classList.add('salta'); };

  let dinero = null;
  mira('money', (t, e) => {
    const d = diferencia(dinero, t); dinero = t;
    if (d == null) return;
    salta(e);
    const x = doc.createElement('i'); x.textContent = (d > 0 ? '+' : '') + d + ' €'; x.className = d > 0 ? 'sube' : 'baja';
    $('delta').append(x); setTimeout(() => x.remove(), 1800);
  });
  const casillas = () => {
    const n = $('stars').textContent.length;
    $('estrellas').innerHTML = Array.from({ length: 5 }, (_, i) => `<span class="${i < n ? 'on' : ''}">★</span>`).join('');
    doc.body.classList.toggle('buscado', n > 0);
  };
  mira('stars', casillas); casillas();
  let calle = '';
  mira('street', t => { if (t !== calle) { calle = t; salta($('lugar')); } });
  mira('speed', t => {
    const m = /(\d+)\s*km\/h/.exec(t), v = $('velo');
    v.classList.toggle('hide', !m);
    if (m) $('aguja').setAttribute('transform', `rotate(${aguja(+m[1])} 60 60)`);
  });
  let quita = 0;
  const rotulo = (titulo, sub = '', tono = 'rojo') => {
    const r = $('rotulo'); r.className = tono; r.querySelector('b').textContent = titulo; r.querySelector('small').textContent = sub;
    salta(r); clearTimeout(quita); quita = setTimeout(() => r.classList.add('hide'), 3200);
  };
  mira('toast', t => { if (/^Detenido/.test(t)) rotulo('DETENIDO', 'Te llevan a comisaría'); });
  return { rotulo };
}
