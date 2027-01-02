// Cinematicas hechas con el propio juego: nada grabado. Cada plano dice donde va la camara y que se dice; los actores son la gente de
// verdad, con su cuerpo y su voz. Franjas negras, vinyeta, fundidos, subtitulos cinematograficos, y se puede saltar.
const suave = t => t * t * (3 - 2 * t), lim = (v, a, b) => Math.max(a, Math.min(b, v)), va = (a, b, k) => a + (b - a) * k;
export const duraFrase = t => lim(.9 + t.length * .058, 1.7, 9);

export function creaCine({ M, W, p, sim, habla = null, raiz = null }) {
  let S = null, k = 0, t = 0, frase = -1, tf = 0, fin = null, temblor = 0; const cam = { x: 0, y: 0, z: 0, mx: 0, my: 0, mz: 0, fov: 55 };
  const doc = raiz || (typeof document !== 'undefined' ? document.body : null);
  let caja = null, sub = null, titulo = null, ceja = null, velo = null;
  if (doc) {
    caja = document.createElement('div'); caja.id = 'cine';
    caja.innerHTML = '<i></i><i></i><div class="vinyeta"></div><div class="velo"></div><div class="rot"><span class="ceja"></span><h2></h2></div><p role="status"></p><div class="pista">Espacio: siguiente · Esc: saltar</div><button type="button">Saltar ▸</button>';
    doc.append(caja);
    sub = caja.querySelector('p'); titulo = caja.querySelector('h2'); ceja = caja.querySelector('.ceja'); velo = caja.querySelector('.velo');
    caja.querySelector('button').onclick = e => { e.stopPropagation(); salta(); };
    caja.addEventListener('pointerdown', e => { if (S && e.target.tagName !== 'BUTTON') siguienteFrase(); });
    addEventListener('keydown', e => { if (S && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') && !e.repeat) { e.preventDefault(); e.stopPropagation(); e.code === 'Space' ? siguienteFrase() : salta(); } }, true);
  }
  const suelo = (x, z) => Math.max(0, W.groundY ? W.groundY(x, z) : M.H(x, z));
  const cabeza = a => { const c = a.cuerpo?.cuerpos?.cabeza || a.muneco?.cuerpos?.cabeza; if (c) { const q = c.translation(); return { x: q.x, y: q.y, z: q.z }; } return { x: a.x, y: (a === p && p.mode === 'foot' ? p.y : suelo(a.x, a.z)) + 1.64, z: a.z }; };
  // que no haya una pared entre la camara y lo que mira: se acerca lo que haga falta
  const libre = (m, c) => { let u = 1; for (let i = 1; i <= 12; i++) { const f = i / 12; if (M.inBuilding(va(m.x, c.x, f), va(m.z, c.z, f)) >= 0) { u = Math.max(.2, (i - 1.6) / 12); break; } } const x = va(m.x, c.x, u), z = va(m.z, c.z, u); return { x, y: Math.max(va(m.y, c.y, u), suelo(x, z) + .35), z }; };
  const dirAB = (A, B, a) => { const dx = B ? B.x - A.x : Math.sin(a.h || 0), dz = B ? B.z - A.z : Math.cos(a.h || 0), d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; };

  // ---- planos hechos. Cada uno devuelve una funcion de u (0..1) a { c: camara, m: a donde mira, fov }
  const PLANOS = {
    // por encima del hombro de a, mirando a b (empuje suave y ligera regla de tercios)
    hombro: (a, b, lado = 1) => u => {
      const k = suave(u), A = cabeza(a), B = cabeza(b), [ux, uz] = dirAB(A, B, a);
      const dist = va(1.22, 1.04, k), off = va(.54, .46, k) * lado;
      return { c: libre(B, { x: A.x - ux * dist + uz * off, y: A.y + va(.14, .18, k), z: A.z - uz * dist - ux * off }), m: { x: B.x - uz * .09 * lado, y: B.y - .06, z: B.z + ux * .09 * lado }, fov: va(41, 37, k) };
    },
    // primer plano cinematografico con lento acercamiento emocional
    cara: (a, b, lado = 1) => u => {
      const k = suave(u), A = cabeza(a), B = b ? cabeza(b) : null, [ux, uz] = dirAB(A, B, a), D = va(1.42, 1.16, k);
      return { c: libre(A, { x: A.x + ux * D + uz * .40 * lado, y: A.y + va(.04, .01, k), z: A.z + uz * D - ux * .40 * lado }), m: { x: A.x - uz * .06 * lado, y: A.y - .05, z: A.z + ux * .06 * lado }, fov: va(35, 31, k) };
    },
    // plano detalle intenso (frases clave, tension o giros)
    detalle: (a, b, lado = 1) => u => {
      const k = suave(u), A = cabeza(a), B = b ? cabeza(b) : null, [ux, uz] = dirAB(A, B, a), D = va(1.12, .96, k);
      return { c: libre(A, { x: A.x + ux * D + uz * .28 * lado, y: A.y + .02, z: A.z + uz * D - ux * .28 * lado }), m: { x: A.x, y: A.y - .03, z: A.z }, fov: va(30, 27, k) };
    },
    // contrapicado dramatico (heroe o antagonista mirando hacia abajo con presencia)
    contrapicado: (a, b, lado = 1) => u => {
      const k = suave(u), A = cabeza(a), B = b ? cabeza(b) : null, [ux, uz] = dirAB(A, B, a), D = va(1.95, 1.65, k);
      const yCam = Math.max(suelo(A.x, A.z) + .42, A.y - .38);
      return { c: libre(A, { x: A.x + ux * D + uz * .55 * lado, y: yCam, z: A.z + uz * D - ux * .55 * lado }), m: { x: A.x, y: A.y + .04, z: A.z }, fov: va(39, 34, k) };
    },
    // los dos de perfil, con travelling lateral suave
    dos: (a, b) => u => {
      const k = suave(u), A = cabeza(a), B = cabeza(b), m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - .20, z: (A.z + B.z) / 2 }, ang = Math.atan2(B.x - A.x, B.z - A.z) + Math.PI / 2;
      const lat = va(-.85, .65, k);
      let c = { x: m.x + Math.sin(ang) * 3.55 + Math.cos(ang) * lat, y: m.y + va(.28, .18, k), z: m.z + Math.cos(ang) * 3.55 - Math.sin(ang) * lat };
      if (M.inBuilding(c.x, c.z) >= 0) c = { x: 2 * m.x - c.x, y: c.y, z: 2 * m.z - c.z };
      return { c: libre(m, c), m, fov: va(39, 36, k) };
    },
    // travelling con paralaje al pasar junto a la conversacion o el coche
    travelling: (a, b, dist = 3.4, lado = 1) => u => {
      const k = suave(u), A = cabeza(a), B = b ? cabeza(b) : A, m = { x: va(A.x, B.x, .5), y: va(A.y, B.y, .5) - .18, z: va(A.z, B.z, .5) };
      const ang = (b ? Math.atan2(B.x - A.x, B.z - A.z) : (a.h || 0)) + Math.PI / 2 * lado, barrido = va(-1.6, 1.5, k);
      let c = { x: m.x + Math.sin(ang) * dist + Math.cos(ang) * barrido, y: m.y + va(.35, .10, k), z: m.z + Math.cos(ang) * dist - Math.sin(ang) * barrido };
      if (M.inBuilding(c.x, c.z) >= 0) c = { x: 2 * m.x - c.x, y: c.y, z: 2 * m.z - c.z };
      return { c: libre(m, c), m, fov: va(42, 37, k) };
    },
    // plano general de situacion con suave descenso de grua
    planoGeneral: (a, b, radio = 6.2, altura = 2.4) => u => {
      const k = suave(u), A = cabeza(a), B = b ? cabeza(b) : A, m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - .22, z: (A.z + B.z) / 2 };
      const ang = (b ? Math.atan2(B.x - A.x, B.z - A.z) : (a.h || 0)) + va(.95, 1.45, k), r = va(radio + 1.4, radio, k);
      let c = { x: m.x + Math.sin(ang) * r, y: suelo(m.x, m.z) + va(altura + 1.3, altura, k), z: m.z + Math.cos(ang) * r };
      if (M.inBuilding(c.x, c.z) >= 0) c = { x: 2 * m.x - c.x, y: c.y, z: 2 * m.z - c.z };
      return { c: libre(m, c), m, fov: va(47, 42, k) };
    },
    // gira alrededor de alguien
    orbita: (a, r = 5, y0 = .6, y1 = 2.2, desde = 0, giro = 1.2) => u => {
      const kk = suave(u), A = cabeza(a), ang = desde + giro * kk;
      return { c: libre(A, { x: A.x + Math.sin(ang) * r, y: suelo(A.x, A.z) + va(y0, y1, kk), z: A.z + Math.cos(ang) * r }), m: { x: A.x, y: A.y - .22, z: A.z }, fov: va(46, 42, kk) };
    },
    // vuelo entre puntos [x, z, metros sobre el suelo], mirando a otro que tambien se mueve
    vuelo: (de, a, mira0, mira1 = mira0, fov = 50, fov1 = fov - 5) => u => {
      const kk = suave(u), x = va(de[0], a[0], kk), z = va(de[1], a[1], kk);
      return { c: { x, y: Math.max(va(suelo(de[0], de[1]) + de[2], suelo(a[0], a[1]) + a[2], kk), suelo(x, z) + 4), z }, m: { x: va(mira0[0], mira1[0], kk), y: va(suelo(mira0[0], mira0[1]) + (mira0[2] || 0), suelo(mira1[0], mira1[1]) + (mira1[2] || 0), kk), z: va(mira0[1], mira1[1], kk) }, fov: va(fov, fov1, kk) };
    },
  };
  const plano = () => S.planos[k];
  const destello = () => { if (!velo) return; velo.classList.remove('on'); void velo.offsetWidth; velo.classList.add('on'); };
  function pon() {
    const P = plano(); t = 0; frase = -1; tf = 0; P.antes?.();
    cam.f = typeof P.cam === 'function' ? P.cam : PLANOS[P.cam[0]](...P.cam.slice(1));
    temblor = P.mano ?? .35;
    if (P.fundido) destello();
    if (titulo) {
      if (ceja) ceja.textContent = P.ceja || '';
      titulo.textContent = P.titulo || '';
      titulo.parentElement.className = P.titulo ? 'rot on' : 'rot';
    }
    siguienteFrase();
  }
  function siguienteFrase() {
    const L = plano()?.dice || [], ant = L[frase]; if (ant?.[0] && typeof ant[0] === 'object') ant[0].gesto = 0;
    frase++; tf = 0; const f = L[frase];
    if (sub) { sub.textContent = ''; sub.classList.remove('on'); }
    if (!f) return;
    const [quien, texto, nombre] = f;
    if (sub) {
      if (nombre) { const b = document.createElement('b'); b.textContent = nombre; sub.append(b); }
      sub.append(texto); sub.classList.add('on');
    }
    if (quien && typeof quien === 'object') {
      if (quien !== p) habla?.di(quien, texto, 2);
      quien.gesto = .75;
    }
  }
  function acaba() {
    const f = fin, s = S; if (!s) return;
    habla?.calla?.(); S = null; fin = null; p.enCine = false;
    if (doc) { document.body.classList.remove('cine'); sub.textContent = ''; sub.classList.remove('on'); titulo.textContent = ''; if (ceja) ceja.textContent = ''; titulo.parentElement.className = 'rot'; }
    for (const P of s.planos) for (const d of P.dice || []) if (d[0] && typeof d[0] === 'object') d[0].gesto = 0;
    s.limpia?.(); f?.();
  }
  function salta() { if (!S) return; for (let i = k; i < S.planos.length; i++) { if (i > k) S.planos[i].antes?.(); S.planos[i].despues?.(); } acaba(); }
  return {
    PLANOS, get activa() { return !!S; }, get plano() { return S ? k : -1; }, salta,
    // planos: [{ cam, dura?, dice: [[quien, texto, nombre]], titulo, ceja, fundido, antes, despues, mano }]
    pon(planos, { alAcabar = null, limpia = null } = {}) {
      if (S || !planos.length) return false;
      S = { planos, limpia }; fin = alAcabar; k = 0; p.enCine = true; p.ivx = p.ivz = 0;
      if (doc) { document.exitPointerLock?.(); document.body.classList.add('cine'); destello(); }
      pon(); return true;
    },
    paso(dt) {
      if (!S) return; const P = plano(), L = P.dice || []; t += dt; tf += dt; p.v = 0; p.ivx = p.ivz = 0; p.inmune = Math.max(p.inmune || 0, (sim.reloj || 0) + 1); P.cada?.(t, dt);
      const f = L[frase];
      if (f) {
        // gestos vivos mientras se habla, para que los personajes no queden rigidos
        if (f[0] && typeof f[0] === 'object' && f[0] !== p) f[0].gesto = Math.max(f[0].gesto || 0, .42 + .28 * Math.abs(Math.sin(tf * 3.4)));
        const D = duraFrase(f[1]), sigue = f[0] && f[0] !== p && f[0].habla && tf < D + 4;
        if (tf > D && !sigue) siguienteFrase();
      }
      const habladas = !L.length || frase >= L.length;
      if (habladas && t >= (P.dura || (L.length ? 0 : 3))) { P.despues?.(); if (++k >= S.planos.length) return acaba(); pon(); }
    },
    // coloca la camara; true si manda ella
    camara(camera, T) {
      if (!S) return false;
      const P = plano(), D = P.dura || Math.max(3, (P.dice || []).reduce((s, d) => s + duraFrase(d[1]) + .4, 0));
      const o = cam.f(lim(t / D, 0, 1)), h = temblor * .011; // respiracion organica de camara al hombro
      const bx = (Math.sin(T * .85) + .45 * Math.sin(T * 2.13)) * h;
      const by = (Math.sin(T * 1.27 + 1) + .35 * Math.cos(T * 2.71)) * h * .75;
      const bz = (Math.cos(T * .72) + .4 * Math.sin(T * 1.84)) * h;
      camera.position.set(o.c.x + bx, o.c.y + by, o.c.z + bz);
      camera.lookAt(o.m.x + bx * .6, o.m.y + by * .5, o.m.z + bz * .6);
      if (Math.abs(camera.fov - o.fov) > .01) { camera.fov = o.fov; camera.updateProjectionMatrix(); }
      return true;
    },
  };
}
