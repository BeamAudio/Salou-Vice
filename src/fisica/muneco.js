// Muneco articulado (ragdoll activo): once cuerpos unidos por articulaciones, con musculos y equilibrio.
// No hay animaciones: caer, protegerse y levantarse salen de fuerzas y pares aplicados sobre la fisica.
import { rota, conj, mulq, suma, resta, por, cruz, qy } from './mat.js';

// parte: [padre, centro (x, y, z) de pie, medio largo, radio, masa, articulacion (x, y, z)]
export const PARTES = {
  pelvis: [null, [0, .98, 0], .06, .13, 11], pecho: ['pelvis', [0, 1.32, 0], .11, .14, 22, [0, 1.12, 0]],
  cabeza: ['pecho', [0, 1.69, 0], .04, .11, 5, [0, 1.54, 0]],
  brazoI: ['pecho', [.24, 1.30, 0], .11, .05, 2.2, [.23, 1.46, 0]], anteI: ['brazoI', [.24, 1.00, 0], .11, .045, 1.6, [.24, 1.15, 0]],
  brazoD: ['pecho', [-.24, 1.30, 0], .11, .05, 2.2, [-.23, 1.46, 0]], anteD: ['brazoD', [-.24, 1.00, 0], .11, .045, 1.6, [-.24, 1.15, 0]],
  musloI: ['pelvis', [.1, .71, 0], .15, .075, 8, [.1, .92, 0]], piernaI: ['musloI', [.1, .27, 0], .17, .06, 4.5, [.1, .50, 0]],
  musloD: ['pelvis', [-.1, .71, 0], .15, .075, 8, [-.1, .92, 0]], piernaD: ['musloD', [-.1, .27, 0], .17, .06, 4.5, [-.1, .50, 0]],
};
const MASA = Object.values(PARTES).reduce((s, p) => s + p[4], 0);
const BISAGRAS = { anteI: [-2.4, 0], anteD: [-2.4, 0], piernaI: [0, 2.4], piernaD: [0, 2.4] };
// limites de cada articulacion esferica, por eje [min, max] en radianes: x flexion (negativo = hacia delante en brazos y
// piernas), y torsion, z abertura. Codos y rodillas son bisagras y ya los limita el motor.
export const LIMITES = {
  pecho: [[-.35, .8], [-.5, .5], [-.35, .35]], cabeza: [[-.6, .7], [-.9, .9], [-.45, .45]],
  brazoI: [[-3, .9], [-1.2, 1.2], [-.25, 2.6]], brazoD: [[-3, .9], [-1.2, 1.2], [-2.6, .25]],
  musloI: [[-2, .45], [-.5, .5], [-.35, .8]], musloD: [[-2, .45], [-.5, .5], [-.8, .35]],
};
// giro relativo separado en apertura (x, z) y torsion sobre el propio hueso (y), y vuelta. Asi medir no se vuelve
// ambiguo cuando un brazo se retuerce mucho
export const aVector = q => {
  const l = Math.hypot(q.y, q.w), ty = l < 1e-6 ? 0 : q.y / l, tw = l < 1e-6 ? 1 : q.w / l, s = mulq(q, { x: 0, y: -ty, z: 0, w: tw });
  const sg = s.w < 0 ? -1 : 1, m = Math.hypot(s.x, s.z), a = m < 1e-6 ? 0 : 2 * Math.atan2(m, s.w * sg) / m * sg;
  return [s.x * a, 2 * Math.atan2(ty * (tw < 0 ? -1 : 1), Math.abs(tw)), s.z * a];
};
const deVector = ([x, y, z]) => { const a = Math.hypot(x, z), k = a < 1e-6 ? .5 : Math.sin(a / 2) / a; return mulq({ x: x * k, y: 0, z: z * k, w: Math.cos(a / 2) }, { x: 0, y: Math.sin(y / 2), z: 0, w: Math.cos(y / 2) }); };
const enX = a => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }), enZ = a => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });
// giro que lleva un miembro colgando (0,-1,0) a apuntar hacia d
const haciaD = (x, y, z) => { const l = Math.hypot(x, y, z) || 1, w = 1 - y / l, qx = -z / l, qz = x / l, n = Math.hypot(qx, qz, w); return n < 1e-6 ? { x: 1, y: 0, z: 0, w: 0 } : { x: qx / n, y: 0, z: qz / n, w: w / n }; };
const GRUPO = 0x00020001; // las partes chocan con el mundo y los coches, no entre si
const GRUPO_ANDA = 0x00020004; // andando solo los mueven los coches: de paredes y postes ya se aparta quien anda
// fuerza del golpe (cambio de velocidad en m/s) que desequilibra a quien anda y la que lo tumba
export const DESEQUILIBRA = 1.4, TUMBA = 3;
const VECINAS = { cabeza: ['pecho'], pecho: ['cabeza', 'brazoI', 'brazoD'], pelvis: ['musloI', 'musloD', 'pecho'], brazoI: ['anteI'], brazoD: ['anteD'], anteI: ['brazoI'], anteD: ['brazoD'], musloI: ['piernaI'], musloD: ['piernaD'], piernaI: ['musloI'], piernaD: ['musloD'] };

export function creaMuneco(R, world, { x, y, z, h = 0, vel = { x: 0, y: 0, z: 0 }, desde = null, guia = null }) {
  const giro = qy(h), cuerpos = {}, uniones = [];
  for (const [n, [padre, c, medio, radio, masa, art]] of Object.entries(PARTES)) {
    const src = desde?.cuerpos?.[n];
    const p = src ? src.translation() : suma({ x, y, z }, rota(giro, { x: c[0], y: c[1], z: c[2] }));
    const rq = src ? src.rotation() : giro;
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(rq).setLinvel(vel.x, vel.y, vel.z)
      .setLinearDamping(.08).setAngularDamping(1.6).setCanSleep(false));
    world.createCollider(R.ColliderDesc.capsule(medio, radio).setMass(masa).setFriction(.82).setCollisionGroups(GRUPO), b);
    cuerpos[n] = b;
    if (!padre) continue;
    const pc = PARTES[padre][1], a1 = { x: art[0] - pc[0], y: art[1] - pc[1], z: art[2] - pc[2] }, a2 = { x: art[0] - c[0], y: art[1] - c[1], z: art[2] - c[2] };
    const lim = BISAGRAS[n];
    const j = world.createImpulseJoint(lim ? R.JointData.revolute(a1, a2, { x: 1, y: 0, z: 0 }) : R.JointData.spherical(a1, a2), cuerpos[padre], b, true);
    if (lim) j.setLimits(lim[0], lim[1]);
    j.setContactsEnabled(false);
    uniones.push({ n, padre, bisagra: !!lim });
  }
  let tono = .45, quieto = 0, enPie = 0, t = 0, sube = -1, muerto = false;
  let tropiezo = 0, intentosSube = 0, ultimoImpacto = 0, vPrev = { x: vel.x, y: vel.y, z: vel.z }, fase = 'pie';
  const pelvis = cuerpos.pelvis;

  // par que lleva un cuerpo hacia una orientacion (musculo: muelle y amortiguador angular)
  const par = (b, meta, rigidez, amort, dt, contra) => {
    const e = mulq(meta, conj(b.rotation())), s = e.w < 0 ? -1 : 1, w = b.angvel();
    const m = b.mass(), k = m * rigidez, c = m * amort;
    const T = { x: (2 * s * e.x * k - w.x * c * .1) * dt, y: (2 * s * e.y * k - w.y * c * .1) * dt, z: (2 * s * e.z * k - w.z * c * .1) * dt };
    b.applyTorqueImpulse(T, true);
    if (contra) contra.applyTorqueImpulse(por(T, -1), true);
  };

  // musculo de una articulacion: se pide una aceleracion (hacia la meta, frenando el giro relativo) y se multiplica
  // por la inercia real de cada eje de la pieza. Con la misma fuerza en todos, un brazo giraba sobre si mismo sin parar
  // inercia real de cada capsula respecto a su centro [flexion, torsion, abertura]
  const INERCIA = {}; for (const [n, [, , medio, radio, masa]] of Object.entries(PARTES)) { const sw = masa * ((2 * (medio + radio * .6)) ** 2 / 12 + radio * radio / 4); INERCIA[n] = [sw, masa * radio * radio / 2, sw]; }
  const PADRE = Object.fromEntries(uniones.map(u => [u.n, u.padre]));
  const musculo = (n, meta, fuerza, freno, dt, contra) => {
    const b = cuerpos[n], q = b.rotation(), e = mulq(meta, conj(q)), sg = e.w < 0 ? -1 : 1, m = Math.hypot(e.x, e.y, e.z), a = m < 1e-6 ? 2 : 2 * Math.atan2(m, e.w * sg) / m, w = b.angvel(), wp = contra.angvel(), d = Math.min(.6, freno * dt);
    const pide = { x: e.x * sg * a * fuerza * dt - (w.x - wp.x) * d, y: e.y * sg * a * fuerza * dt - (w.y - wp.y) * d, z: e.z * sg * a * fuerza * dt - (w.z - wp.z) * d };
    // la reaccion cae en el padre: se usa la inercia conjunta para que no salga despedida la mas ligera
    const Ip = INERCIA[PADRE[n]], I = INERCIA[n].map((v, i) => v * Ip[i] / (v + Ip[i])), l = rota(conj(q), pide), T = rota(q, { x: l.x * I[0], y: l.y * I[1], z: l.z * I[2] });
    b.applyTorqueImpulse(T, true); contra.applyTorqueImpulse(por(T, -1), true);
  };

  const rumboActual = () => {
    const f = rota(cuerpos.pecho.rotation(), { x: 0, y: 0, z: 1 });
    return Math.hypot(f.x, f.z) > .2 ? Math.atan2(f.x, f.z) : h;
  };

  // ---- andando: el cuerpo fisico persigue a su guia (el andar por reglas de paso.js). Cada parte tiene su tono: con 1 la
  // sigue al milimetro; tras un golpe baja en esa zona, cede a la fisica y se recupera. Un golpe fuerte corta la guia y cae
  let sigue = null; const tonos = {}, orden = {}, previa = {}, ff = {};
  function encarna(g, desdeCero = false) {
    sigue = g; intentosSube = 0; sube = -1; enPie = 0; tropiezo = 0;
    for (const n in cuerpos) { tonos[n] = desdeCero ? .12 : 1; orden[n] = null; previa[n] = null; ff[n] = { x: 0, y: 0, z: 0 }; const b = cuerpos[n]; b.setGravityScale(0, true); b.collider(0).setCollisionGroups(GRUPO_ANDA); }
  }
  function cae() {
    if (!sigue) return; sigue = null; tono = .3; t = 0; enPie = 0; quieto = 0; sube = -1;
    for (const n in cuerpos) { const b = cuerpos[n]; b.setGravityScale(1, true); b.collider(0).setCollisionGroups(GRUPO); }
    vPrev = { ...pelvis.linvel() };
  }
  let edad = 0, bocaAbajo = false;
  function pasoGuiado(dt) {
    const M = sigue.cuerpos; if (!M.pelvis) return; edad += dt;
    // ¿le han dado? lo que se ha desviado el cuerpo de lo que se le pidio en el paso anterior
    for (const n of ['pelvis', 'pecho', 'piernaI', 'piernaD']) {
      const o = orden[n]; if (!o) continue; const v = cuerpos[n].linvel(), d = Math.hypot(v.x - o.x, v.y - o.y, v.z - o.z);
      if (d > TUMBA && tonos[n] > .5) { ultimoImpacto = d; cae(); return; }
      if (d > DESEQUILIBRA && tonos[n] > .8) { afloja(n, .3); ultimoImpacto = Math.max(ultimoImpacto, d); }
    }
    const P = M.pelvis.p, A = pelvis.translation(), salto = Math.hypot(P.x - A.x, P.z - A.z) > 1.1;
    const nueva = previa.pelvis !== P, hace = edad; if (nueva) edad = 0;
    for (const n in cuerpos) {
      const b = cuerpos[n], g = M[n]; if (!g) continue;
      const k = tonos[n] = Math.min(1, tonos[n] + dt);
      if (salto) { b.setTranslation(g.p, true); b.setRotation(g.q, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); orden[n] = null; previa[n] = g.p; continue; }
      const T = g.p, f = ff[n]; if (previa[n] !== T) { const a = previa[n], h = Math.max(dt, hace); if (a) { f.x = (T.x - a.x) / h; f.y = (T.y - a.y) / h; f.z = (T.z - a.z) / h; } previa[n] = T; }
      const p = b.translation(), v = b.linvel(), w = b.angvel(), K = .5 / dt, c = { x: (T.x - p.x) * K + f.x * .5, y: (T.y - p.y) * K + f.y * .5, z: (T.z - p.z) * K + f.z * .5 }, l = Math.hypot(c.x, c.y, c.z); if (l > 9) { c.x *= 9 / l; c.y *= 9 / l; c.z *= 9 / l; }
      const q = b.rotation(), e = mulq(g.q, conj(q)), sg = e.w < 0 ? -1 : 1, s = Math.hypot(e.x, e.y, e.z), a = s < 1e-6 ? 0 : 2 * Math.atan2(s, e.w * sg) / s * sg * .5 / dt, W = { x: e.x * a, y: e.y * a, z: e.z * a }, lw = Math.hypot(W.x, W.y, W.z); if (lw > 22) { W.x *= 22 / lw; W.y *= 22 / lw; W.z *= 22 / lw; }
      const u = k * k * (k < 1 ? .55 : 1), caeG = (1 - u) * 9.81 * dt * .6;
      const o = { x: v.x + (c.x - v.x) * u, y: v.y + (c.y - v.y) * u - caeG, z: v.z + (c.z - v.z) * u };
      b.setLinvel(o, true); b.setAngvel({ x: w.x + (W.x - w.x) * u, y: w.y + (W.y - w.y) * u, z: w.z + (W.z - w.z) * u }, true); orden[n] = o;
    }
  }
  const afloja = (n, a) => { if (tonos[n] === undefined) return; tonos[n] = Math.min(tonos[n], a); for (const o of VECINAS[n] || []) tonos[o] = Math.min(tonos[o], a + .3); };
  if (guia) encarna(guia);

  function paso(dt, suelo) {
    if (sigue) return pasoGuiado(dt);
    t += dt;
    const c = pelvis.translation(), v = pelvis.linvel(), rap = Math.hypot(v.x, v.y, v.z), piso = suelo(c.x, c.z, c.y);
    const dv = Math.hypot(v.x - vPrev.x, v.y - vPrev.y, v.z - vPrev.z);
    if (dv > 3.2 && t > .08) ultimoImpacto = Math.max(ultimoImpacto, dv);
    vPrev = { x: v.x, y: v.y, z: v.z };
    const pecho = cuerpos.pecho.rotation(), erguido = rota(pecho, { x: 0, y: 1, z: 0 }).y;
    const frenteY = rota(pecho, { x: 0, y: 0, z: 1 }).y;
    if (sube < 0) bocaAbajo = frenteY < -.15;
    quieto = rap < .75 ? quieto + dt : Math.max(0, quieto - dt * 3);
    if (tropiezo > 0) tropiezo = Math.max(0, tropiezo - dt);
    // de pie o tambaleandose intenta guardar el equilibrio; tumbado, cuando se calma se levanta por fases:
    // boca abajo empuja con los brazos y recoge rodillas; boca arriba se incorpora flexionando tronco y pierna
    const enPieAhora = erguido > .62 && c.y - piso > .58 && rap < 3.2;
    if (sube < 0 && !enPieAhora && quieto > 1.05 && !muerto) {
      sube = 0; intentosSube++;
      bocaAbajo = frenteY < -.15;
      if (intentosSube >= 2) {
        // si quedo encajado bajo un coche o bordillo, rueda ligeramente para liberarse
        pelvis.applyImpulse({ x: Math.sin(h + intentosSube * 1.7) * MASA * 1.5, y: MASA * 2.3, z: Math.cos(h + intentosSube * 1.7) * MASA * 1.5 }, true);
      }
    }
    if (sube >= 0) {
      sube += dt;
      if (rap > 3.5 || sube > 5.2 || (enPieAhora && sube > 2.2)) sube = -1;
    }
    const aguanta = !muerto && (enPieAhora || sube >= 0);
    const metaTono = muerto ? .04 : aguanta ? (tropiezo > 0 ? .84 : 1) : rap > 2.2 ? .28 : .42;
    tono += (metaTono - tono) * Math.min(1, dt * (aguanta ? 2.1 : 6));
    fase = muerto ? 'muerto' : sube >= 0 ? 'levanta' : enPieAhora ? (tropiezo > 0 ? 'tropiezo' : 'pie') : rap > 1.4 ? 'caida' : 'suelo';
    // musculos: cada articulacion tiende a la postura de reposo, con rozamiento y sin pasarse de sus limites
    for (const u of uniones) {
      const hijo = cuerpos[u.n], padre = cuerpos[u.padre], qp = padre.rotation();
      // caido o de pie, cada miembro guarda algo de holgura natural en codos, rodillas y hombros
      const reposo = u.n.startsWith('pierna') ? mulq(qp, enX(muerto ? .35 : !aguanta ? .82 : tropiezo > 0 ? .32 : .12))
        : u.n.startsWith('ante') ? mulq(qp, enX(muerto ? -.18 : -.32))
        : u.n.startsWith('brazo') ? mulq(qp, enZ(u.n.endsWith('I') ? .16 : -.16))
        : qp;
      // pasada de sus limites, la articulacion vuelve con mucha mas fuerza que la del musculo
      const L = LIMITES[u.n];
      let meta = reposo, fuerza = (u.bisagra ? 92 : 122) * tono, freno = 9.5;
      if (L) {
        const v3 = aVector(mulq(conj(qp), hijo.rotation())), tope = v3.map((a, i) => Math.max(L[i][0], Math.min(L[i][1], a)));
        if (tope.some((a, i) => Math.abs(a - v3[i]) > .02)) { meta = mulq(qp, deVector(tope)); fuerza = 1200; freno = 35; }
      }
      musculo(u.n, meta, fuerza, freno, dt, padre);
    }
    if (aguanta) {
      const rumbo = Math.abs(erguido) > .3 ? rumboActual() : h, meta = qy(rumbo);
      const k = sube < 0 ? 1 : Math.min(1, sube / 1.9), q = k * k * (3 - 2 * k), falta_ = 1 - q;
      const incT = tropiezo > 0 ? Math.min(.28, rap * .08) : 0;
      // fase inicial de incorporacion distinta boca abajo (flexion/empuje) vs boca arriba (incorporacion lateral)
      const empuje = sube >= 0 && sube < .85 ? (1 - sube / .85) : 0;
      const postura = bocaAbajo && empuje > 0
        ? { pelvis: .35 * empuje, pecho: .95 * falta_, cabeza: -.28 * empuje + .2 * falta_, musloI: -1.35 * falta_, musloD: -1.18 * falta_, piernaI: .85 * falta_, piernaD: .95 * falta_ }
        : { pelvis: -.12 * empuje, pecho: .78 * falta_ + incT, cabeza: .32 * empuje + .2 * falta_ + incT * .3, musloI: -1.62 * falta_ - incT * .5, musloD: -1.05 * falta_, piernaI: .55 * falta_, piernaD: .72 * falta_ };
      for (const [n, a] of Object.entries(postura)) par(cuerpos[n], a ? mulq(meta, enX(a)) : meta, 34 * tono, 4.5, dt);
      if (empuje > 0) {
        // brazos apoyando contra el suelo para levantarse con naturalidad
        const bAng = bocaAbajo ? -.95 * empuje : .55 * empuje;
        musculo('brazoI', mulq(cuerpos.pecho.rotation(), enX(bAng)), 95 * tono, 9, dt, cuerpos.pecho);
        musculo('brazoD', mulq(cuerpos.pecho.rotation(), enX(bAng)), 95 * tono, 9, dt, cuerpos.pecho);
        musculo('anteI', mulq(cuerpos.brazoI.rotation(), enX(bocaAbajo ? -.45 * empuje : -.75 * empuje)), 80 * tono, 8, dt, cuerpos.brazoI);
        musculo('anteD', mulq(cuerpos.brazoD.rotation(), enX(bocaAbajo ? -.45 * empuje : -.75 * empuje)), 80 * tono, 8, dt, cuerpos.brazoD);
      }
      // pasos de recuperacion y brazos abriendo equilibrio durante un tropiezo
      if (tropiezo > 0 && rap > .45) {
        const d = Math.hypot(v.x, v.z) || 1, wx = v.x / d, wz = v.z / d;
        const wMeta = haciaD(wx * .8 + Math.sin(t * 14) * .35, -.12, wz * .8 + Math.cos(t * 14) * .35);
        musculo('brazoI', wMeta, 118, 9, dt, cuerpos.pecho);
        musculo('brazoD', haciaD(wx * .8 - Math.sin(t * 14) * .35, -.12, wz * .8 - Math.cos(t * 14) * .35), 118, 9, dt, cuerpos.pecho);
        const pasoPierna = Math.sin(t * 11) > 0 ? 'piernaI' : 'piernaD';
        cuerpos[pasoPierna].applyImpulse({ x: wx * 14 * dt, y: 9 * dt, z: wz * 14 * dt }, true);
      }
      const falta = piso + .42 + .55 * q - c.y, F = Math.max(0, Math.min(MASA * 9.81 * 1.75, MASA * (falta * 42 - v.y * 9.2 + 9.81 * .85) * tono));
      pelvis.applyImpulse({ x: -v.x * MASA * 2.6 * tono * dt, y: F * dt, z: -v.z * MASA * 2.6 * tono * dt }, true);
      for (const n of ['piernaI', 'piernaD']) cuerpos[n].applyImpulse({ x: 0, y: -MASA * .8 * tono * dt * q, z: 0 }, true);
    } else if (!muerto && rap > 1.0 && c.y - piso < 1.6) {
      // reflejo de proteccion: los brazos buscan el suelo por delante de la caida y el cuello recoge la cabeza
      const d = Math.hypot(v.x, v.z) || 1, meta = haciaD(v.x / d, -.4, v.z / d);
      for (const n of ['brazoI', 'brazoD']) musculo(n, meta, 118, 11, dt, cuerpos.pecho);
      musculo('anteI', mulq(cuerpos.brazoI.rotation(), enX(-.92)), 78, 10, dt, cuerpos.brazoI);
      musculo('anteD', mulq(cuerpos.brazoD.rotation(), enX(-.92)), 78, 10, dt, cuerpos.brazoD);
      musculo('cabeza', mulq(cuerpos.pecho.rotation(), enX(dv > 4.2 ? .72 : .55)), 150, 13, dt, cuerpos.pecho);
    }
    // el terreno no es un colisionador: empuja cada extremo de cada capsula que se hunde, y roza contra el; asi las
    // piezas se asientan planas, ruedan y resbalan
    for (const [n, b] of Object.entries(cuerpos)) {
      const p = b.translation(), [, , medio, radio] = PARTES[n], eje = rota(b.rotation(), { x: 0, y: 1, z: 0 }), m = b.mass(), lin = b.linvel(), ang = b.angvel();
      for (const s of [-1, 1]) {
        const r = por(eje, s * medio), punta = suma(p, r), hondo = suelo(punta.x, punta.z, c.y + .5) - (punta.y - radio);
        if (hondo <= 0) continue;
        const w = suma(lin, cruz(ang, r));
        const fy = Math.max(0, Math.min(hondo, .2) * m * 800 - w.y * m * 18 + m * 4.9), roce = Math.min(1 / Math.max(dt, 1e-3) * .2, 7.2);
        b.applyImpulseAtPoint({ x: -w.x * m * roce * .5 * dt, y: fy * dt, z: -w.z * m * roce * .5 * dt }, punta, true);
      }
    }
    enPie = erguido > .88 && c.y - piso > .78 && rap < .55 && t > .6 && tropiezo < .2 ? enPie + dt : 0;
    if (enPie > .5) intentosSube = 0;
  }
  return {
    cuerpos, paso, encarna, cae,
    get guia() { return sigue; }, get guiado() { return !!sigue; }, // anda con su cuerpo fisico
    get recuperado() { return enPie > .5; },
    get tono() { return tono; },
    get fase() { return fase; },
    get bocaAbajo() { return bocaAbajo; },
    get ultimoImpacto() { return ultimoImpacto; },
    rumbo: rumboActual,
    ayudaLevantar() { if (!muerto && !sigue && sube < 0) { sube = .45; quieto = 2; tono = Math.max(tono, .7); } },
    mata() { if (!muerto) { muerto = true; sube = -1; tono = .04; fase = 'muerto'; } },
    // salta hacia delante con los brazos por delante
    abalanza(vx, vz) { if (sigue) cae(); for (const n in cuerpos) { const b = cuerpos[n], arriba = n === 'pecho' || n === 'cabeza' ? 1.15 : n.startsWith('ante') || n.startsWith('brazo') ? 1.35 : .85; b.setLinvel({ x: vx * arriba, y: 1.9, z: vz * arriba }, true); } tono = .5; tropiezo = 0; vPrev = { ...pelvis.linvel() }; },
    // un coche embiste por las piernas: salen a la velocidad del coche, el tronco se queda atras y el cuerpo vuelca sobre el capo
    atropella(vx, vz) {
      if (sigue) cae(); const rap = Math.hypot(vx, vz), k = rap > 20 ? 20 / rap : 1, de = { piernaI: 1.05, piernaD: 1, musloI: .95, musloD: .95, pelvis: .72, pecho: .42, cabeza: .25 };
      for (const n in cuerpos) { const b = cuerpos[n], v = b.linvel(), f = de[n] ?? .4; b.setLinvel({ x: v.x + (vx * k - v.x) * f, y: v.y + Math.min(4.2, rap * .26) * (f > .6 ? 1 : .6), z: v.z + (vz * k - v.z) * f }, true); }
      tono = .12; tropiezo = 0; ultimoImpacto = Math.max(ultimoImpacto, rap * .6); vPrev = { ...pelvis.linvel() };
    },
    golpea(nombre, impulso, opts = null) {
      const b = cuerpos[nombre] || pelvis;
      if (sigue) {
        const floja = opts?.fuerte === false || opts?.fuerte !== true && Math.hypot(impulso.x || 0, impulso.y || 0, impulso.z || 0) < 110;
        if (floja) { afloja(nombre, .12); orden[nombre] = null; for (const o of VECINAS[nombre] || []) orden[o] = null; const im = 1 / b.mass(), v = b.linvel(); b.setLinvel({ x: v.x + Math.max(-4, Math.min(4, (impulso.x || 0) * im)), y: v.y, z: v.z + Math.max(-4, Math.min(4, (impulso.z || 0) * im)) }, true); return; }
        cae();
      }
      b.applyImpulse(impulso, true);
      // reaccion secundaria realista segun la zona golpeada (cabeza/piernas)
      if (nombre === 'piernaI' || nombre === 'piernaD') {
        const muslo = cuerpos[nombre === 'piernaI' ? 'musloI' : 'musloD'];
        if (muslo) muslo.applyImpulse({ x: (impulso.x || 0) * .35, y: -12, z: (impulso.z || 0) * .35 }, true);
      } else if (nombre === 'cabeza') {
        cuerpos.pecho.applyImpulse({ x: (impulso.x || 0) * .28, y: (impulso.y || 0) * .2, z: (impulso.z || 0) * .28 }, true);
      }
      const mag = Math.hypot(impulso.x || 0, impulso.y || 0, impulso.z || 0);
      if (opts?.fuerte === false || (opts?.fuerte !== true && mag < 110)) {
        tono = Math.min(tono, .65);
        tropiezo = Math.max(tropiezo, 1.45);
      } else {
        tono = .14;
        tropiezo = 0;
      }
      quieto = 0;
      ultimoImpacto = Math.max(ultimoImpacto, mag / 35);
    },
    posicion() { return pelvis.translation(); },
    quita() { for (const b of Object.values(cuerpos)) world.removeRigidBody(b); },
  };
}
