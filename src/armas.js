// Armas: se empieza siempre con las manos vacias y un clic no hace nada hasta que se elige un arma.
// PC: mantener T abre la rueda (el raton elige, soltar confirma); 1-4 directo; X guarda o saca la ultima. Movil: boton "Armas".
export const ARMAS = {
  manos: { n: 'Manos vacías', i: 'M34 58c-6-8-14-16-12-20 2-3 6-1 10 4V20c0-6 7-6 7 0v14V15c0-6 7-6 7 0v19l1-15c0-6 7-6 7 0v18l3-10c2-5 8-3 7 2l-5 22c-2 9-8 14-15 14-5 0-8-3-10-7z' },
  punos: { n: 'Puños', i: 'M18 36c0-10 4-14 9-14 1-5 9-6 11-1 3-4 10-3 11 2 5-2 11 1 11 8v12c0 11-8 18-20 18S18 53 18 44zM27 24v12M38 22v13M49 24v12M18 40h24c5 0 5 8 0 8h-9', alcance: 1.9, pausa: .45, dano: 1 },
  pistola: { n: 'Pistola', i: 'M12 26h50v10H42l-3 8H30l-5 18H13l6-22h-7z', alcance: 60, pausa: .28, dano: 1, tiros: 1, abre: .09 },
  escopeta: { n: 'Escopeta', i: 'M6 32h62v5H44l-2 6H28l-4 3-12 10H6V42l8-3zM44 40h18v4H44z', alcance: 24, pausa: .95, dano: 3, tiros: 5, abre: .26 },
  paraguas: { n: 'Paraguas', i: 'M37 12c-16 0-27 11-27 24h54c0-13-11-24-27-24zM37 36v20a5 5 0 0 1-10 0' },
};
export const ORDEN = Object.keys(ARMAS);

export function creaArmas({ touch, alCambiar }) {
  let actual = 'manos', ultima = 'pistola', abierta = false, sobre = 0, vx = 0, vy = 0;
  const caja = document.createElement('div'); caja.id = 'armas'; caja.className = 'hide'; caja.setAttribute('role', 'menu');
  const N = ORDEN.length, sec = ORDEN.map((k, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.dataset.arma = k;
    const a = i / N * Math.PI * 2 - Math.PI / 2; b.style.left = 50 + Math.cos(a) * 34 + '%'; b.style.top = 50 + Math.sin(a) * 34 + '%';
    b.innerHTML = `<svg viewBox="0 0 74 74" aria-hidden="true"><path d="${ARMAS[k].i}"/></svg><span>${ARMAS[k].n}</span>${touch ? '' : `<kbd>${i + 1}</kbd>`}`;
    b.addEventListener('click', e => { e.stopPropagation(); elige(k); cierra(); }); caja.append(b); return b;
  });
  document.body.append(caja);
  const ficha = document.createElement('button'); ficha.id = 'arma'; ficha.type = 'button'; document.body.append(ficha);
  ficha.addEventListener('click', e => { e.stopPropagation(); abierta ? cierra() : abre(); });
  const marca = k => sec.forEach((b, i) => b.classList.toggle('on', ORDEN[i] === k));
  function pinta() { ficha.innerHTML = `<svg viewBox="0 0 74 74" aria-hidden="true"><path d="${ARMAS[actual].i}"/></svg><span>${ARMAS[actual].n}</span>${touch ? '' : '<kbd>T</kbd>'}`; ficha.setAttribute('aria-label', 'Arma: ' + ARMAS[actual].n + '. Cambiar'); document.body.dataset.arma = actual; }
  function elige(k) { if (!ARMAS[k]) return; if (k !== 'manos') ultima = k; if (k !== actual) { actual = k; pinta(); alCambiar?.(k); } }
  function abre() { abierta = true; vx = vy = 0; sobre = ORDEN.indexOf(actual); marca(actual); caja.classList.remove('hide'); }
  function cierra() { abierta = false; caja.classList.add('hide'); }
  pinta();
  return {
    get actual() { return actual; }, get datos() { return ARMAS[actual]; }, get abierta() { return abierta; }, elige, abre, cierra,
    // raton capturado: el movimiento elige el sector
    raton(dx, dy) { vx += dx; vy += dy; const l = Math.hypot(vx, vy); if (l < 24) return; if (l > 90) { vx *= 90 / l; vy *= 90 / l; } const a = (Math.atan2(vy, vx) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2); sobre = Math.round(a / (Math.PI * 2) * N) % N; marca(ORDEN[sobre]); },
    suelta() { if (!abierta) return; elige(ORDEN[sobre]); cierra(); },
    guarda() { elige(actual === 'manos' ? ultima : 'manos'); },
  };
}
