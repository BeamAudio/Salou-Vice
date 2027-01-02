// Cinematicas hechas con el propio juego: nada grabado. Cada plano dice donde va la camara y que se dice; los actores son la gente de
// verdad, con su cuerpo y su voz. Franjas negras, subtitulos, y se puede saltar.
const suave = t => t * t * (3 - 2 * t), lim = (v, a, b) => Math.max(a, Math.min(b, v)), va = (a, b, k) => a + (b - a) * k;
export const duraFrase = t => lim(.9 + t.length * .058, 1.7, 9);

export function creaCine({ M, W, p, sim, habla = null, raiz = null }) {
  let S = null, k = 0, t = 0, frase = -1, tf = 0, fin = null, temblor = 0; const cam = { x: 0, y: 0, z: 0, mx: 0, my: 0, mz: 0, fov: 55 };
  const doc = raiz || (typeof document !== 'undefined' ? document.body : null); let caja = null, sub = null, titulo = null;
  if (doc) {
    caja = document.createElement('div'); caja.id = 'cine'; caja.innerHTML = '<i></i><i></i><h2></h2><p role="status"></p><button type="button">Saltar ▸</button>'; doc.append(caja); sub = caja.querySelector('p'); titulo = caja.querySelector('h2'); caja.querySelector('button').onclick = e => { e.stopPropagation(); salta(); };
    addEventListener('keydown', e => { if (S && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') && !e.repeat) { e.preventDefault(); e.stopPropagation(); e.code === 'Space' ? siguienteFrase() : salta(); } }, true);
  }
  const suelo = (x, z) => Math.max(0, W.groundY ? W.groundY(x, z) : M.H(x, z)), cabeza = a => { const c = a.cuerpo?.cuerpos?.cabeza || a.muneco?.cuerpos?.cabeza; if (c) { const q = c.translation(); return { x: q.x, y: q.y, z: q.z }; } return { x: a.x, y: (a === p && p.mode === 'foot' ? p.y : suelo(a.x, a.z)) + 1.64, z: a.z }; };
  // que no haya una pared entre la camara y lo que mira: se acerca lo que haga falta
  const libre = (m, c) => { let u = 1; for (let i = 1; i <= 12; i++) { const f = i / 12; if (M.inBuilding(va(m.x, c.x, f), va(m.z, c.z, f)) >= 0) { u = Math.max(.2, (i - 1.6) / 12); break; } } return { x: va(m.x, c.x, u), y: Math.max(va(m.y, c.y, u), suelo(c.x, c.z) + .35), z: va(m.z, c.z, u) }; };
  // ---- planos hechos. Cada uno devuelve una funcion de u (0..1) a { c: camara, m: a donde mira, fov }
  const PLANOS = {
    // por encima del hombro de a, mirando a b
    hombro: (a, b, lado = 1) => u => { const A = cabeza(a), B = cabeza(b), dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; return { c: libre(B, { x: A.x - ux * (1.15 - u * .12) + uz * .52 * lado, y: A.y + .16, z: A.z - uz * (1.15 - u * .12) - ux * .52 * lado }), m: { x: B.x, y: B.y - .06, z: B.z }, fov: 40 }; },
    cara: (a, b, lado = 1) => u => { const A = cabeza(a), B = b ? cabeza(b) : { x: A.x + Math.sin(a.h), y: A.y, z: A.z + Math.cos(a.h) }, dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, D = 1.35 - u * .18; return { c: libre(A, { x: A.x + ux * D + uz * .42 * lado, y: A.y + .03, z: A.z + uz * D - ux * .42 * lado }), m: { x: A.x, y: A.y - .05, z: A.z }, fov: 34 }; },
    // los dos de perfil, con un travelling corto
    dos: (a, b) => u => { const A = cabeza(a), B = cabeza(b), m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - .25, z: (A.z + B.z) / 2 }, k = Math.atan2(B.x - A.x, B.z - A.z) + Math.PI / 2; let c = { x: m.x + Math.sin(k) * 3.6 + Math.cos(k) * va(-.7, .5, u), y: m.y + .25, z: m.z + Math.cos(k) * 3.6 - Math.sin(k) * va(-.7, .5, u) }; if (M.inBuilding(c.x, c.z) >= 0) c = { x: 2 * m.x - c.x, y: c.y, z: 2 * m.z - c.z }; return { c: libre(m, c), m, fov: 38 }; },
    // gira alrededor de alguien
    orbita: (a, r = 5, y0 = .6, y1 = 2.2, desde = 0, giro = 1.2) => u => { const A = cabeza(a), k = desde + giro * u; return { c: libre(A, { x: A.x + Math.sin(k) * r, y: suelo(A.x, A.z) + va(y0, y1, u), z: A.z + Math.cos(k) * r }), m: { x: A.x, y: A.y - .25, z: A.z }, fov: 46 }; },
    // vuelo entre puntos [x, z, metros sobre el suelo], mirando a otro que tambien se mueve
    vuelo: (de, a, mira0, mira1 = mira0, fov = 52) => u => { const k = suave(u), x = va(de[0], a[0], k), z = va(de[1], a[1], k); return { c: { x, y: Math.max(va(suelo(de[0], de[1]) + de[2], suelo(a[0], a[1]) + a[2], k), suelo(x, z) + 4), z }, m: { x: va(mira0[0], mira1[0], k), y: va(suelo(mira0[0], mira0[1]) + (mira0[2] || 0), suelo(mira1[0], mira1[1]) + (mira1[2] || 0), k), z: va(mira0[1], mira1[1], k) }, fov }; },
  };
  const plano = () => S.planos[k];
  function pon() { const P = plano(); t = 0; frase = -1; tf = 0; P.antes?.(); cam.f = typeof P.cam === 'function' ? P.cam : PLANOS[P.cam[0]](...P.cam.slice(1)); temblor = P.mano ?? .35; if (titulo) { titulo.textContent = P.titulo || ''; titulo.className = P.titulo ? 'on' : ''; } siguienteFrase(); }
  function siguienteFrase() {
    const L = plano()?.dice || [], ant = L[frase]; if (ant?.[0] && typeof ant[0] === 'object') ant[0].gesto = 0; frase++; tf = 0; const f = L[frase]; if (sub) sub.textContent = ''; if (!f) return;
    const [quien, texto, nombre] = f; if (sub) { if (nombre) { const b = document.createElement('b'); b.textContent = nombre; sub.append(b); } sub.append(texto); } if (quien && typeof quien === 'object') { if (quien !== p) habla?.di(quien, texto, 2); quien.gesto = .6; }
  }
  function acaba() { const f = fin, s = S; if (!s) return; habla?.calla?.(); S = null; fin = null; p.enCine = false; if (doc) { document.body.classList.remove('cine'); sub.textContent = ''; titulo.textContent = ''; titulo.className = ''; } for (const P of s.planos) for (const d of P.dice || []) if (d[0] && typeof d[0] === 'object') d[0].gesto = 0; s.limpia?.(); f?.(); }
  function salta() { if (!S) return; for (let i = k; i < S.planos.length; i++) { if (i > k) S.planos[i].antes?.(); S.planos[i].despues?.(); } acaba(); }
  return {
    PLANOS, get activa() { return !!S; }, get plano() { return S ? k : -1; }, salta,
    // planos: [{ cam, dura?, dice: [[quien, texto, nombre]], titulo, antes, despues, mano }]
    pon(planos, { alAcabar = null, limpia = null } = {}) { if (S || !planos.length) return false; S = { planos, limpia }; fin = alAcabar; k = 0; p.enCine = true; p.ivx = p.ivz = 0; if (doc) { document.exitPointerLock?.(); document.body.classList.add('cine'); } pon(); return true; },
    paso(dt) {
      if (!S) return; const P = plano(), L = P.dice || []; t += dt; tf += dt; p.v = 0; p.ivx = p.ivz = 0; p.inmune = Math.max(p.inmune || 0, (sim.reloj || 0) + 1); P.cada?.(t, dt);
      const f = L[frase]; if (f) { const D = duraFrase(f[1]), sigue = f[0] && f[0] !== p && f[0].habla && tf < D + 4; if (tf > D && !sigue) siguienteFrase(); }
      const habladas = !L.length || frase >= L.length; if (habladas && t >= (P.dura || (L.length ? 0 : 3))) { P.despues?.(); if (++k >= S.planos.length) return acaba(); pon(); }
    },
    // coloca la camara; true si manda ella
    camara(camera, T) {
      if (!S) return false; const P = plano(), D = P.dura || Math.max(3, (P.dice || []).reduce((s, d) => s + duraFrase(d[1]) + .4, 0)), o = cam.f(lim(t / D, 0, 1)), h = temblor * .012; // camara al hombro: respira un poco
      camera.position.set(o.c.x + Math.sin(T * .9) * h, o.c.y + Math.sin(T * 1.3 + 1) * h * .8, o.c.z + Math.cos(T * .7) * h); camera.lookAt(o.m.x + Math.sin(T * .6) * h, o.m.y + Math.cos(T * .8) * h, o.m.z); if (Math.abs(camera.fov - o.fov) > .01) { camera.fov = o.fov; camera.updateProjectionMatrix(); } return true;
    },
  };
}
