// Muneco articulado (ragdoll activo): once cuerpos unidos por articulaciones, con musculos y equilibrio.
// No hay animaciones: caer, protegerse y levantarse salen de fuerzas y pares aplicados sobre la fisica.
import { rota, conj, mulq, suma, resta, por, cruz, qy } from './mat.js';

// parte: [padre, centro (x, y, z) de pie, medio largo, radio, masa (Winter ~72.6 kg), articulacion (x, y, z)]
export const PARTES = {
  pelvis: [null, [0, .98, 0], .06, .13, 10.2], pecho: ['pelvis', [0, 1.32, 0], .11, .14, 23.8, [0, 1.12, 0]],
  cabeza: ['pecho', [0, 1.69, 0], .04, .11, 5.8, [0, 1.54, 0]],
  brazoI: ['pecho', [.24, 1.30, 0], .11, .05, 2.1, [.23, 1.46, 0]], anteI: ['brazoI', [.24, 1.00, 0], .11, .045, 1.7, [.24, 1.15, 0]],
  brazoD: ['pecho', [-.24, 1.30, 0], .11, .05, 2.1, [-.23, 1.46, 0]], anteD: ['brazoD', [-.24, 1.00, 0], .11, .045, 1.7, [-.24, 1.15, 0]],
  musloI: ['pelvis', [.1, .71, 0], .15, .075, 7.6, [.1, .92, 0]], piernaI: ['musloI', [.1, .27, 0], .17, .06, 4.6, [.1, .50, 0]],
  musloD: ['pelvis', [-.1, .71, 0], .15, .075, 7.6, [-.1, .92, 0]], piernaD: ['musloD', [-.1, .27, 0], .17, .06, 4.6, [-.1, .50, 0]],
};
const MASA_BASE = Object.values(PARTES).reduce((s, p) => s + p[4], 0);
const BISAGRAS = { anteI: [-2.45, 0], anteD: [-2.45, 0], piernaI: [0, 2.45], piernaD: [0, 2.45] };
// limites anatomicos de cada articulacion esferica, por eje [min, max] en radianes: x flexion (negativo = hacia delante en brazos y
// piernas), y torsion, z abertura. Codos y rodillas son bisagras y ya los limita el motor.
export const LIMITES = {
  pecho: [[-.30, .72], [-.52, .52], [-.35, .35]], cabeza: [[-.62, .72], [-1.15, 1.15], [-.48, .48]],
  brazoI: [[-2.85, .85], [-1.2, 1.2], [-.22, 2.55]], brazoD: [[-2.85, .85], [-1.2, 1.2], [-2.55, .22]],
  musloI: [[-1.95, .42], [-.52, .52], [-.28, .78]], musloD: [[-1.95, .42], [-.52, .52], [-.78, .28]],
};
// giro relativo separado en apertura (x, z) y torsion sobre el propio hueso (y), y vuelta. Asi medir no se vuelve
// ambiguo cuando un brazo se retuerce mucho
export const aVector = q => {
  const l = Math.hypot(q.y, q.w), ty = l < 1e-6 ? 0 : q.y / l, tw = l < 1e-6 ? 1 : q.w / l, s = mulq(q, { x: 0, y: -ty, z: 0, w: tw });
  const sg = s.w < 0 ? -1 : 1, m = Math.hypot(s.x, s.z), a = m < 1e-6 ? 0 : 2 * Math.atan2(m, s.w * sg) / m * sg;
  return [s.x * a, 2 * Math.atan2(ty * (tw < 0 ? -1 : 1), Math.abs(tw)), s.z * a];
};
const deVector = ([x, y, z]) => { const a = Math.hypot(x, z), k = a < 1e-6 ? .5 : Math.sin(a / 2) / a; return mulq({ x: x * k, y: 0, z: z * k, w: Math.cos(a / 2) }, { x: 0, y: Math.sin(y / 2), z: 0, w: Math.cos(y / 2) }); };
const CERO = { x: 0, y: 0, z: 0 };
// velocidad de giro que lleva de una orientacion a otra en h segundos
const giroEntre = (a, b, h) => { const e = mulq(b, conj(a)), s = e.w < 0 ? -1 : 1, m = Math.hypot(e.x, e.y, e.z), k = m < 1e-6 ? 0 : 2 * Math.atan2(m, e.w * s) / m * s / h; return { x: e.x * k, y: e.y * k, z: e.z * k }; };
const enX = a => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }), enZ = a => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });
// giro que lleva un miembro colgando (0,-1,0) a apuntar hacia d
const haciaD = (x, y, z) => { const l = Math.hypot(x, y, z) || 1, w = 1 - y / l, qx = -z / l, qz = x / l, n = Math.hypot(qx, qz, w); return n < 1e-6 ? { x: 1, y: 0, z: 0, w: 0 } : { x: qx / n, y: 0, z: qz / n, w: w / n }; };
const GRUPO = 0x00020001; // las partes chocan con el mundo y los coches, no entre si
const GRUPO_ANDA = 0x00020004; // andando solo los mueven los coches: de paredes y postes ya se aparta quien anda
// fuerza del golpe (cambio de velocidad en m/s) que desequilibra a quien anda y la que lo tumba
export const DESEQUILIBRA = 1.4, TUMBA = 3;
const VECINAS = { cabeza: ['pecho'], pecho: ['cabeza', 'brazoI', 'brazoD'], pelvis: ['musloI', 'musloD', 'pecho'], brazoI: ['anteI'], brazoD: ['anteD'], anteI: ['brazoI'], anteD: ['brazoD'], musloI: ['piernaI'], musloD: ['piernaD'], piernaI: ['musloI'], piernaD: ['musloD'] };

export function creaMuneco(R, world, { x, y, z, h = 0, vel = { x: 0, y: 0, z: 0 }, desde = null, guia = null, masa = 1 }) {
  const masaK = Math.max(.75, Math.min(1.35, masa || 1)), MASA = MASA_BASE * masaK;
  const giro = qy(h), cuerpos = {}, uniones = [];
  for (const [n, [padre, c, medio, radio, mBase, art]] of Object.entries(PARTES)) {
    const src = desde?.cuerpos?.[n];
    const p = src ? src.translation() : suma({ x, y, z }, rota(giro, { x: c[0], y: c[1], z: c[2] }));
    const rq = src ? src.rotation() : giro;
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(rq).setLinvel(vel.x, vel.y, vel.z)
      .setLinearDamping(.03).setAngularDamping(.16).setCanSleep(false));
    world.createCollider(R.ColliderDesc.capsule(medio, radio).setMass(mBase * masaK).setFriction(.85).setCollisionGroups(GRUPO), b);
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
  let zonaHerida = null, heridaT = 0, reposo = 0, knockT = 0, gracia = 0;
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
  const INERCIA = {}; for (const [n, [, , medio, radio, mBase]] of Object.entries(PARTES)) { const m = mBase * masaK, sw = m * ((2 * (medio + radio * .6)) ** 2 / 12 + radio * radio / 4); INERCIA[n] = [sw, m * radio * radio / 2, sw]; }
  const PADRE = Object.fromEntries(uniones.map(u => [u.n, u.padre]));
  const musculo = (n, meta, fuerza, freno, dt, contra) => {
    const b = cuerpos[n], q = b.rotation(), e = mulq(meta, conj(q)), sg = e.w < 0 ? -1 : 1, m = Math.hypot(e.x, e.y, e.z), a = m < 1e-6 ? 2 : 2 * Math.atan2(m, e.w * sg) / m, w = b.angvel(), wp = contra.angvel(), d = Math.min(.75, freno * dt);
    const pide = { x: e.x * sg * a * fuerza * dt - (w.x - wp.x) * d, y: e.y * sg * a * fuerza * dt - (w.y - wp.y) * d, z: e.z * sg * a * fuerza * dt - (w.z - wp.z) * d };
    // la reaccion cae en el padre: se usa la inercia conjunta para que no salga despedida la mas ligera
    const Ip = INERCIA[PADRE[n]], I = INERCIA[n].map((v, i) => v * Ip[i] / (v + Ip[i])), l = rota(conj(q), pide), T = rota(q, { x: l.x * I[0], y: l.y * I[1], z: l.z * I[2] });
    b.applyTorqueImpulse(T, true); contra.applyTorqueImpulse(por(T, -1), true);
  };

  // tope anatomico criticamente amortiguado: proyecta velocidad saliente con inercia reducida y corrige sin romper la union
  const limitaArt = (u, dt) => {
    const L = LIMITES[u.n]; if (!L) return false;
    const hijo = cuerpos[u.n], padre = cuerpos[u.padre], qp = padre.rotation(), qh = hijo.rotation();
    const v3 = aVector(mulq(conj(qp), qh));
    const tope = [Math.max(L[0][0], Math.min(L[0][1], v3[0])), Math.max(L[1][0], Math.min(L[1][1], v3[1])), Math.max(L[2][0], Math.min(L[2][1], v3[2]))];
    const ex = [v3[0] - tope[0], v3[1] - tope[1], v3[2] - tope[2]];
    const maxEx = Math.max(Math.abs(ex[0]), Math.abs(ex[1]), Math.abs(ex[2]));
    if (maxEx <= .012) return false;
    const wLoc = rota(conj(qp), resta(hijo.angvel(), padre.angvel()));
    const Ip = INERCIA[u.padre], I = INERCIA[u.n].map((v, i) => v * Ip[i] / (v + Ip[i]));
    const corr = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(ex[i]) <= .012) continue;
      const wi = i === 0 ? wLoc.x : i === 1 ? wLoc.y : wLoc.z;
      const sale = ex[i] * wi > 0 ? -wi * .98 : -wi * .32;
      const empuja = Math.max(-18, Math.min(18, -ex[i] * (22 + Math.min(1, dt * 60) * 4)));
      corr[i] = Math.max(-28, Math.min(28, sale + empuja)) * I[i];
    }
    const T = rota(qp, { x: corr[0], y: corr[1], z: corr[2] });
    hijo.applyTorqueImpulse(T, true); padre.applyTorqueImpulse(por(T, -1), true);
    // solo en impactos extremos (ej. atropello muy rapido) evita hiperextension irreversible manteniendo el margen de seguridad
    if (maxEx > .34) {
      const clamped = v3.map((a, i) => Math.max(L[i][0] - .12, Math.min(L[i][1] + .12, a)));
      hijo.setRotation(mulq(qp, deVector(clamped)), true);
    }
    return true;
  };

  // separacion suave entre extremidades y torso para evitar clipping al caer o rodar
  const PARES_AUTO = [['musloI', 'musloD', .15], ['piernaI', 'piernaD', .12], ['brazoI', 'pecho', .18], ['brazoD', 'pecho', .18], ['anteI', 'pecho', .17], ['anteD', 'pecho', .17], ['anteI', 'pelvis', .15], ['anteD', 'pelvis', .15]];
  const separaPartes = dt => {
    for (let i = 0; i < PARES_AUTO.length; i++) {
      const [na, nb, minD] = PARES_AUTO[i], a = cuerpos[na], b = cuerpos[nb];
      const pa = a.translation(), pb = b.translation();
      const dx = pb.x - pa.x, dy = pb.y - pa.y, dz = pb.z - pa.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= minD * minD || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, pen = minD - d;
      const va = a.linvel(), vb = b.linvel(), vn = (vb.x - va.x) * nx + (vb.y - va.y) * ny + (vb.z - va.z) * nz;
      const ma = a.mass(), mb = b.mass(), red = ma * mb / (ma + mb);
      const j = (Math.max(0, -vn * .65) + Math.min(pen, .06) * 26 * dt) * red;
      if (j <= 0) continue;
      a.applyImpulse({ x: -nx * j, y: -ny * j, z: -nz * j }, true);
      b.applyImpulse({ x: nx * j, y: ny * j, z: nz * j }, true);
    }
  };

  const rumboActual = () => {
    const f = rota(cuerpos.pecho.rotation(), { x: 0, y: 0, z: 1 });
    return Math.hypot(f.x, f.z) > .2 ? Math.atan2(f.x, f.z) : h;
  };

  // ---- andando: el cuerpo fisico persigue a su guia (el andar por reglas de paso.js). Cada parte tiene su tono: con 1 la
  // sigue al milimetro; tras un golpe baja en esa zona, cede a la fisica y se recupera. Un golpe fuerte corta la guia y cae
  let sigue = null, manso = false; const tonos = {}, orden = {}, previa = {}, ff = {};
  function encarna(g, desdeCero = false) {
    sigue = g; nado = null; brazada = null; manos.I = manos.D = null; pierde = 0; edad = 0; intentosSube = 0; sube = -1; enPie = 0; tropiezo = 0; knockT = 0;
    gracia = desdeCero ? .65 : .15;
    for (const n in cuerpos) { tonos[n] = desdeCero ? .58 : 1; orden[n] = null; previa[n] = null; ff[n] = { x: 0, y: 0, z: 0 }; const b = cuerpos[n]; b.setGravityScale(0, true); b.collider(0).setCollisionGroups(GRUPO_ANDA); }
  }
  function cae() {
    if (!sigue && !nado) return; sigue = nado = null; golpeo = mira = null; manos.I = manos.D = null; tono = .28; t = 0; enPie = 0; quieto = 0; sube = -1;
    for (const n in cuerpos) { const b = cuerpos[n]; b.setGravityScale(1, true); b.collider(0).setCollisionGroups(GRUPO); }
    vPrev = { ...pelvis.linvel() };
  }
  let edad = 0, bocaAbajo = false, nado = null, pierde = 0, ritmoG = 1 / 60;
  // ---- manos con intencion (pegar, apuntar, agarrarse, bracear): una fuerza limitada tira de la mano hacia un punto y el
  // tronco se lleva la reaccion. El camino del brazo, el giro del hombro y el retroceso salen de la fisica
  const manos = { I: null, D: null }; let golpeo = null, mira = null;
  const punta = l => { const b = cuerpos['ante' + l]; return suma(b.translation(), rota(b.rotation(), { x: 0, y: -.17, z: 0 })); };
  const hombro = l => suma(cuerpos.pecho.translation(), rota(cuerpos.pecho.rotation(), { x: l === 'I' ? .23 : -.23, y: .14, z: 0 }));
  function tiraMano(l, dt) {
    const o = manos[l]; if (!o) return; const b = cuerpos['ante' + l], P = punta(l), v = suma(b.linvel(), cruz(b.angvel(), resta(P, b.translation())));
    const k = o.rigidez ?? 420, c = o.freno ?? 26, f = { x: (o.p.x - P.x) * k - (v.x - (o.v?.x || 0)) * c, y: (o.p.y - P.y) * k - (v.y - (o.v?.y || 0)) * c + 22, z: (o.p.z - P.z) * k - (v.z - (o.v?.z || 0)) * c };
    const m = Math.hypot(f.x, f.y, f.z), g = Math.min(1, o.fuerza / (m || 1)) * dt, J = por(f, g);
    b.applyImpulseAtPoint(J, P, true); cuerpos.pecho.applyImpulseAtPoint(por(J, -.55), hombro(l), true);
  }
  function pasoManos(dt) {
    if (mira) { // apuntar: las dos manos al frente, a la altura de los ojos; el arma pesa y el pulso tiembla
      mira.t -= dt; if (mira.t <= 0) { mira = null; if (!golpeo) manos.I = manos.D = null; }
      else { const d = { x: Math.sin(mira.h) * Math.cos(mira.alza), y: Math.sin(mira.alza), z: Math.cos(mira.h) * Math.cos(mira.alza) }, lx = Math.cos(mira.h), lz = -Math.sin(mira.h), c = cuerpos.pecho.translation(), y = c.y + .19, a = mira.largo;
        manos.D = { p: { x: c.x + d.x * a - lx * .05, y: y + d.y * a, z: c.z + d.z * a - lz * .05 }, v: sigue?.vel, fuerza: 190, rigidez: 900, freno: 34 };
        manos.I = { p: { x: c.x + d.x * (a + mira.delante) + lx * .02, y: y - .03 + d.y * a, z: c.z + d.z * (a + mira.delante) + lz * .02 }, v: sigue?.vel, fuerza: 170, rigidez: 800, freno: 32 }; } }
    if (golpeo) {
      const g = golpeo, l = g.lado, o = l === 'D' ? 'I' : 'D', q = g.meta(), c = cuerpos.pecho.translation(), dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, lx = uz * (l === 'I' ? 1 : -1), lz = -ux * (l === 'I' ? 1 : -1); g.t += dt;
      const guardia = (L, s, atras) => ({ p: { x: c.x + ux * (.26 - atras) + lx * s, y: c.y + .2, z: c.z + uz * (.26 - atras) + lz * s }, fuerza: 120, rigidez: 500, freno: 24 });
      manos[o] = guardia(o, -.14, 0);
      const par_ = k => { const s = (l === 'D' ? 1 : -1) * k * dt; cuerpos.pecho.applyTorqueImpulse({ x: 0, y: s, z: 0 }, true); cuerpos.pelvis.applyTorqueImpulse({ x: 0, y: s * .4, z: 0 }, true); };
      if (g.fase === 'carga') { manos[l] = guardia(l, .2, .34); par_(-16); if (g.t > .11) { g.fase = 'suelta'; g.t = 0; } }
      else if (g.fase === 'suelta') {
        manos[l] = { p: { x: q.x + ux * .22, y: q.y, z: q.z + uz * .22 }, fuerza: g.fuerza, rigidez: 1500, freno: 9 }; par_(20);
        cuerpos.pecho.applyImpulse({ x: ux * 34 * dt, y: 0, z: uz * 34 * dt }, true);
        const P = punta(l), b = cuerpos['ante' + l], v = suma(b.linvel(), cruz(b.angvel(), resta(P, b.translation()))), rap = v.x * ux + v.z * uz; g.rap = Math.max(g.rap, rap);
        if (Math.hypot(P.x - q.x, P.y - q.y, P.z - q.z) < .24) { // ha llegado: lo que hace depende de lo rapido que iba el puño
          const V = Math.max(0, g.rap); { const u = b.linvel(), f = u.x * ux + u.z * uz; b.setLinvel({ x: u.x - ux * f * .92, y: u.y * .6, z: u.z - uz * f * .92 }, true); } cuerpos.pecho.applyImpulse({ x: -ux * V * .45, y: 0, z: -uz * V * .45 }, true); /* el puño se para contra el otro: no rebota */ g.fase = 'vuelve'; g.t = 0; g.alDar?.(V, ux, uz);
        } else if (g.t > .34) { g.fase = 'vuelve'; g.t = 0; g.falla?.(); }
      } else { manos[l] = guardia(l, .14, .02); if (g.t > .3) { golpeo = null; manos.I = manos.D = null; } }
    }
    tiraMano('I', dt); tiraMano('D', dt);
  }
  // ---- andando con fuerza limitada: cada parte acelera hacia donde la guia quiere que este, pero solo lo que dan sus
  // musculos. La gravedad, la inercia, los tirones de los brazos y los choques son de verdad; si el peso se va demasiado, cae
  // [rapidez del musculo (rad/s), amortiguamiento, aceleracion maxima, giro maximo]
  const MUSC = { pelvis: [34, 1, 140, 300], pecho: [30, .95, 130, 280], cabeza: [28, .85, 130, 330], brazo: [24, .6, 200, 600], ante: [24, .55, 260, 800], muslo: [60, 1, 700, 2400], pierna: [70, 1, 1100, 3200] };
  const musc = Object.fromEntries(Object.keys(PARTES).map(n => [n, MUSC[n.replace(/[ID]$/, '')] || MUSC[n]]));
  function pasoGuiado(dt) {
    const M = sigue.cuerpos; if (!M.pelvis) return; edad += dt;
    if (gracia > 0) gracia = Math.max(0, gracia - dt);
    // ¿le han dado? lo que se ha desviado el cuerpo de lo que se le pidio en el paso anterior (suavizando saltos verticales de bordillo)
    for (const n of ['pelvis', 'pecho', 'piernaI', 'piernaD']) {
      const o = orden[n]; if (!o) continue; const v = cuerpos[n].linvel(), d = Math.hypot(v.x - o.x, (v.y - o.y) * .65, v.z - o.z), pierna = n.startsWith('pierna');
      if (d > TUMBA * (pierna ? 1.5 : 1) && tonos[n] > .5) { ultimoImpacto = d; knockT = .85; cae(); return; }
      if (d > DESEQUILIBRA * (pierna ? 2 : 1) && tonos[n] > .8) { afloja(n, .38); ultimoImpacto = Math.max(ultimoImpacto, d); }
    }
    const P = M.pelvis.p, A = pelvis.translation(), aparte = Math.hypot(P.x - A.x, P.z - A.z), salto = aparte > 1.6;
    // el equilibrio: con la cadera fuera de los pies mas de un momento, ya no hay quien lo sujete (respetando la gracia tras levantarse)
    pierde = !salto && gracia <= 0 && (aparte > .56 || rota(cuerpos.pecho.rotation(), { x: 0, y: 1, z: 0 }).y < .42) ? pierde + dt : Math.max(0, pierde - dt * 2.5);
    if (pierde > .25 && !manso) { pierde = 0; cae(); return; }
    const nueva = previa.pelvis !== P, hace = edad; if (nueva) { ritmoG = Math.min(.06, hace); edad = 0; }
    const reaccion = { x: 0, y: 0, z: 0 };
    for (const n in cuerpos) {
      const b = cuerpos[n], g = M[n]; if (!g) continue;
      const k = tonos[n] = Math.min(1, tonos[n] + dt * (gracia > 0 ? 1.4 : 1));
      if (salto) { b.setTranslation(g.p, true); b.setRotation(g.q, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); orden[n] = null; previa[n] = g.p; continue; }
      const T = g.p, f = ff[n]; if (previa[n] !== T) { const a = previa[n], h = Math.max(dt, hace); if (a) { f.x = (T.x - a.x) / h; f.y = (T.y - a.y) / h; f.z = (T.z - a.z) / h; f.q = g.q; f.w = giroEntre(f.qa || g.q, g.q, h); } f.qa = { ...g.q }; previa[n] = T; }
      const [w0, z, amax, gmax] = musc[n], brazo = n.startsWith('brazo') || n.startsWith('ante'), ocupada = brazo && manos[n.slice(-1)], u = k * k * (k < 1 ? .68 : 1) * (ocupada ? .05 : 1), w = w0 * Math.sqrt(u), den = 1 + 2 * z * w * dt + w * w * dt * dt;
      // el hueco entre dos fotogramas de la guia se rellena con su propia velocidad
      const p = b.translation(), v = b.linvel(), av = Math.max(-.05, Math.min(.02, edad + dt - ritmoG)), e = { x: T.x + f.x * av - p.x - v.x * dt, y: T.y + f.y * av - p.y - v.y * dt, z: T.z + f.z * av - p.z - v.z * dt };
      const ac = { x: (w * w * e.x + 2 * z * w * (f.x - v.x)) / den, y: (w * w * e.y + 2 * z * w * (f.y - v.y)) / den, z: (w * w * e.z + 2 * z * w * (f.z - v.z)) / den };
      const l = Math.hypot(ac.x, ac.y, ac.z), tope = amax * Math.max(.12, u), r = l > tope ? tope / l : 1; ac.x *= r; ac.y *= r; ac.z *= r;
      if (brazo || n === 'cabeza') { const m = b.mass(); reaccion.x -= ac.x * m; reaccion.y -= ac.y * m; reaccion.z -= ac.z * m; }
      const pesa = (1 - Math.min(1, u * 2.4)) * 9.81; // los musculos flojos ceden algo, sin hundir al personaje recien levantado
      const o = { x: v.x + ac.x * dt, y: v.y + (ac.y - pesa) * dt, z: v.z + ac.z * dt }; b.setLinvel(o, true); orden[n] = o;
      const q = b.rotation(), dq = mulq(g.q, conj(q)), sg = dq.w < 0 ? -1 : 1, s = Math.hypot(dq.x, dq.y, dq.z), a = s < 1e-6 ? 0 : 2 * Math.atan2(s, dq.w * sg) / s * sg, W = b.angvel(), fw = f.w || CERO;
      const al = { x: (w * w * (dq.x * a - W.x * dt) + 2 * z * w * (fw.x - W.x)) / den, y: (w * w * (dq.y * a - W.y * dt) + 2 * z * w * (fw.y - W.y)) / den, z: (w * w * (dq.z * a - W.z * dt) + 2 * z * w * (fw.z - W.z)) / den }, la = Math.hypot(al.x, al.y, al.z), ra = la > gmax * u ? gmax * u / la : 1;
      b.setAngvel({ x: W.x + al.x * ra * dt, y: W.y + al.y * ra * dt, z: W.z + al.z * ra * dt }, true);
    }
    // el braceo empuja el tronco al reves: por eso balancea y se retuerce al correr
    if (!salto) { const h = por(reaccion, dt * .6); cuerpos.pecho.applyImpulse(h, true); if (orden.pecho) { const m = cuerpos.pecho.mass(); orden.pecho = { x: orden.pecho.x + h.x / m, y: orden.pecho.y + h.y / m, z: orden.pecho.z + h.z / m }; } }
    if (golpeo || mira || manos.I || manos.D) { pasoManos(dt); orden.pecho = null; }
  }
  // ---- nadar: flota lo que pesa menos que el agua, cada parte arrastra agua al moverse y lo que empuja son las manos y los
  // pies. Cada brazo decide cuando tirar y cuando volver segun donde tiene la mano y lo que hace el otro
  const FLOTA = { pelvis: 1.03, pecho: 1.22, cabeza: 1.03, brazo: .98, ante: .96, muslo: .99, pierna: .97 };
  const PALA = { ante: 44, pierna: 26, pecho: 24, pelvis: 20, cabeza: 8, brazo: 14, muslo: 18 }; // cuanta agua mueve cada parte
  let brazada = null, respira = 0, patada = 0;
  function pasoNado(dt, suelo) {
    const N = nado, f = { x: Math.sin(N.h), z: Math.cos(N.h) }, lx = f.z, lz = -f.x, av = Math.min(1, N.v / 1.1); t += dt;
    const pc = cuerpos.pecho.translation(), vp = cuerpos.pecho.linvel(), sup = (x, z) => N.sup(x, z), y0 = sup(pc.x, pc.z);
    for (const n in cuerpos) {
      const b = cuerpos[n], clase = n.replace(/[ID]$/, '') in FLOTA ? n.replace(/[ID]$/, '') : n;
      const c = b.translation(), v = b.linvel(), w = b.angvel(), m = b.mass(), r = PARTES[n][3];
      const e = Math.max(0, Math.min(1, (sup(c.x, c.z) - c.y + r) / (2 * r)));
      if (!e) continue;
      const rap = Math.min(5, Math.hypot(v.x, v.y, v.z));
      const D = Math.min(m * .42 / Math.max(dt, 1e-3), PALA[clase] * (.28 + rap * .65)) * e;
      const L = rota(b.rotation(), { x: 0, y: 1, z: 0 }), largo_ = v.x * L.x + v.y * L.y + v.z * L.z, K = largo_ * .75;
      b.applyImpulse({ x: -(v.x - L.x * K) * D * dt, y: (9.81 * m * FLOTA[clase] * e - (v.y - L.y * K) * D) * dt, z: -(v.z - L.z * K) * D * dt }, true);
      const kd = Math.exp(-5.8 * e * dt);
      b.setAngvel({ x: w.x * kd, y: w.y * kd, z: w.z * kd }, true);
    }
    // postura: avanzando se tumba y rueda con cada brazada; parado, casi vertical
    brazada ||= { I: { f: 'tira', t: 0 }, D: { f: 'vuelve', t: .3 } };
    const rueda = av * .42 * ((brazada.I.f === 'tira' ? 1 : 0) - (brazada.D.f === 'tira' ? 1 : 0));
    const tumba = .14 + av * 1.26, base = qy(N.h), torso = mulq(base, mulq(enX(tumba), { x: 0, y: Math.sin(rueda / 2), z: 0, w: Math.cos(rueda / 2) }));
    respira = Math.max(0, respira - dt);
    const gira = av > .4 && respira > 0 ? .78 : 0;
    par(cuerpos.pecho, torso, 62, 18, dt);
    par(cuerpos.pelvis, mulq(base, enX(tumba * .95)), 58, 18, dt);
    musculo('cabeza', mulq(torso, mulq({ x: 0, y: Math.sin(-gira / 2), z: 0, w: Math.cos(gira / 2) }, enX(-tumba * .52))), 155, 16, dt, cuerpos.pecho);
    for (const [l, s] of [['I', 1], ['D', -1]]) {
      const B = brazada[l], O = brazada[l === 'I' ? 'D' : 'I'], M = punta(l), S = hombro(l), ade = (M.x - S.x) * f.x + (M.z - S.z) * f.z; B.t += dt; let p;
      if (av > .25) {
        if (B.f === 'tira' && (ade < -.30 || B.t > 1.15)) { B.f = 'vuelve'; B.t = 0; if (l === 'D' && ++B.n % 2 !== 1 || !B.n) { B.n ||= 1; respira = .5; } }
        else if (B.f === 'vuelve' && (ade > .38 || B.t > .85)) { B.f = 'espera'; B.t = 0; }
        if (B.f === 'espera' && (O.f !== 'tira' || B.t > .45)) { B.f = 'tira'; B.t = 0; }
        const tira = B.f === 'tira', k = tira ? -.52 : .54;
        const alto = tira ? -.34 * Math.max(0, 1 - Math.abs(ade) * 1.4) - .10 : .22 * Math.max(0, 1 - Math.abs(ade) * 1.6) + .04;
        p = { x: S.x + f.x * k + lx * s * .10, y: (tira ? S.y : Math.max(S.y, y0)) + alto, z: S.z + f.z * k + lz * s * .10 };
        manos[l] = { p, v: vp, fuerza: tira ? 82 + 48 * av : 62, rigidez: 360, freno: 14 };
      } else {
        const a = N.ph * 2.2 + (s > 0 ? 0 : .5);
        p = { x: S.x + lx * s * (.26 + .16 * Math.sin(a)) + f.x * (.28 + .08 * Math.cos(a)), y: y0 - .22 + .05 * Math.cos(a), z: S.z + lz * s * (.26 + .16 * Math.sin(a)) + f.z * (.28 + .08 * Math.cos(a)) };
        manos[l] = { p, v: vp, fuerza: 42, rigidez: 220, freno: 12 };
      }
      tiraMano(l, dt);
      const c = patada + (s > 0 ? 0 : Math.PI);
      const muslo = av > .25 ? .06 + .28 * Math.sin(c) : -.48 + .30 * Math.sin(c * .5);
      const rod = av > .25 ? .18 + .24 * Math.max(0, -Math.cos(c)) : .72 + .38 * Math.cos(c * .5);
      musculo('muslo' + l, mulq(cuerpos.pelvis.rotation(), enX(muslo)), 220, 15, dt, cuerpos.pelvis);
      musculo('pierna' + l, mulq(cuerpos['muslo' + l].rotation(), enX(rod)), 175, 13, dt, cuerpos['muslo' + l]);
    }
    N.ph += dt; patada += dt * (av > .25 ? 8.5 + 4.5 * av : 6.0);
    // seguir al controlador repartiendo el empuje entre pelvis y pecho para que no se estire ni quede atras
    const q = pelvis.translation(), v = pelvis.linvel(), tx = N.x - f.x * .22 * av, tz = N.z - f.z * .22 * av;
    const dx = tx - q.x, dz = tz - q.z, lejos = Math.hypot(dx, dz);
    if (lejos > 2.4) {
      const T = { x: dx, y: 0, z: dz };
      for (const b of Object.values(cuerpos)) b.setTranslation(suma(b.translation(), T), true);
    } else {
      const tvx = f.x * N.v, tvz = f.z * N.v;
      const fx = dx * 820 + (tvx - v.x) * 140, fz = dz * 820 + (tvz - v.z) * 140;
      const fm = Math.hypot(fx, fz), cap = Math.min(1, 1800 / (fm || 1));
      pelvis.applyImpulse({ x: fx * cap * .58 * dt, y: 0, z: fz * cap * .58 * dt }, true);
      cuerpos.pecho.applyImpulse({ x: fx * cap * .42 * dt, y: 0, z: fz * cap * .42 * dt }, true);
    }
    // la cabeza busca aire y la pelvis evita hundirse al nadar rapido
    const cab = cuerpos.cabeza.translation(), falta = y0 + (av > .4 ? .05 : .16) - cab.y;
    if (falta > 0) cuerpos.pecho.applyImpulse({ x: 0, y: Math.min(300, falta * 900) * dt, z: 0 }, true);
    if (av > .4 && q.y < y0 - .22) pelvis.applyImpulse({ x: 0, y: Math.min(220, (y0 - .22 - q.y) * 560) * dt, z: 0 }, true);
    for (const u of uniones) limitaArt(u, dt);
    separaPartes(dt);
    for (const b of Object.values(cuerpos)) {
      const c = b.translation(), u = b.linvel(), h = suelo(c.x, c.z, c.y) + .08 - c.y;
      if (h > 0) b.setLinvel({ x: u.x * .9, y: Math.max(u.y, h * 6), z: u.z * .9 }, true);
      else if (Math.hypot(u.x, u.y, u.z) > 8) { const s = 8 / Math.hypot(u.x, u.y, u.z); b.setLinvel({ x: u.x * s, y: u.y * s, z: u.z * s }, true); }
    }
  }
  const afloja = (n, a) => { if (tonos[n] === undefined) return; tonos[n] = Math.min(tonos[n], a); for (const o of VECINAS[n] || []) tonos[o] = Math.min(tonos[o], a + .3); };
  if (guia) encarna(guia);

  // contacto por impulso con el terreno y rozamiento de Coulomb (cero hundimiento, restitucion segun suelo, frenado real)
  const LARGAS = new Set(['pecho', 'musloI', 'musloD', 'piernaI', 'piernaD']);
  function contactoSuelo(dt, suelo, roceSup, refY, soloReposo = false, reboteSup = .05) {
    for (const [n, b] of Object.entries(cuerpos)) {
      const p = b.translation(), [, , medio, radio] = PARTES[n], eje = rota(b.rotation(), { x: 0, y: 1, z: 0 }), m = b.mass(), lin = b.linvel(), ang = b.angvel();
      const pts = LARGAS.has(n) ? [-1, 0, 1] : [-1, 1];
      let nHit = 0, maxHondo = 0;
      const hits = [];
      for (let pi = 0; pi < pts.length; pi++) {
        const s = pts[pi], r = por(eje, s * medio), punta = suma(p, r);
        const hondo = suelo(punta.x, punta.z, refY + .5) - (punta.y - radio);
        if (hondo <= 0) continue;
        nHit++;
        if (hondo > maxHondo) maxHondo = hondo;
        hits.push([r, punta, hondo]);
      }
      if (!nHit) continue;
      // repartir la masa real entre los puntos que si apoyan evita hundimientos en golpes de punta o pendientes
      const mEff = (nHit === 1 ? m * .82 : m / nHit);
      for (let hi = 0; hi < nHit; hi++) {
        const [r, punta, hondo] = hits[hi];
        const w = suma(lin, cruz(ang, r));
        const rest = !soloReposo && w.y < -2.2 ? reboteSup : 0;
        const vBias = Math.min(hondo, .20) * 26;
        const jn = Math.max(0, (w.y < 0 ? -w.y * (1 + rest) : 0) + vBias) * mEff + (w.y < .15 ? mEff * 9.81 * dt * .68 : 0);
        const vh = Math.hypot(w.x, w.z);
        const mu = (vh < .45 ? 1.18 : .80) * roceSup;
        const jt = vh > 1e-4 ? Math.min(mEff * vh * .74, mu * jn) : 0;
        b.applyImpulseAtPoint({ x: vh > 1e-4 ? -w.x / vh * jt : 0, y: jn, z: vh > 1e-4 ? -w.z / vh * jt : 0 }, punta, true);
      }
      // estabilizacion posicional suave (split-impulse) si un miembro ligero queda aplastado >2 cm bajo el pavimento
      if (maxHondo > .02) {
        const lift = Math.min(maxHondo - .015, .09) * .72;
        b.setTranslation({ x: p.x, y: p.y + lift, z: p.z }, true);
      }
      // amortiguacion suave de rodadura al rozar el suelo para asentarse con peso real y sin temblor
      const damp = Math.exp(-dt * (soloReposo ? 9.5 : 4.6) * roceSup);
      b.setAngvel({ x: ang.x * damp, y: ang.y * damp, z: ang.z * damp }, true);
    }
  }

  function paso(dt, suelo, supFn = null, mojado = 0) {
    if (nado) return pasoNado(dt, suelo);
    if (sigue) return pasoGuiado(dt);
    t += dt;
    if (heridaT > 0) heridaT = Math.max(0, heridaT - dt);
    if (knockT > 0) knockT = Math.max(0, knockT - dt);
    const c = pelvis.translation(), v = pelvis.linvel(), rap = Math.hypot(v.x, v.y, v.z), piso = suelo(c.x, c.z, c.y);
    const dv = Math.hypot(v.x - vPrev.x, v.y - vPrev.y, v.z - vPrev.z);
    if (dv > 3.2 && t > .08) { ultimoImpacto = Math.max(ultimoImpacto, dv); reposo = 0; }
    vPrev = { x: v.x, y: v.y, z: v.z };
    // friccion y restitucion segun el suelo: en asfalto mojado resbala mas, en arena amortigua y frena enseguida
    const sup = supFn ? supFn(c.x, c.z) : 'asfalto';
    const roceSup = sup === 'arena' ? 1.35 : sup === 'hierba' ? 1.15 : (1 - mojado * .35);
    const reboteSup = sup === 'arena' ? 0 : sup === 'hierba' ? .01 : .02;
    // optimizacion: un cuerpo caido sin vida y quieto durante >1.4 s solo mantiene apoyo basico en el suelo (sin resolver musculos ni limites)
    if (muerto && rap < .08 && Math.hypot(pelvis.angvel().x, pelvis.angvel().y, pelvis.angvel().z) < .16 && c.y - piso < .55) {
      reposo += dt;
      if (reposo > 1.4) {
        contactoSuelo(dt, suelo, roceSup, c.y, true, 0);
        return;
      }
    } else reposo = 0;
    const pecho = cuerpos.pecho.rotation(), erguido = rota(pecho, { x: 0, y: 1, z: 0 }).y;
    const frente = rota(pecho, { x: 0, y: 0, z: 1 }), frenteY = frente.y;
    if (sube < 0) bocaAbajo = frenteY < -.12;
    quieto = rap < .65 ? quieto + dt : Math.max(0, quieto - dt * 3);
    if (tropiezo > 0) tropiezo = Math.max(0, tropiezo - dt);
    // un impacto fuerte (knockT > 0) dobla las rodillas y derriba de verdad antes de poder sostenerse de pie
    const enPieAhora = knockT <= 0 && erguido > .64 && c.y - piso > .60 && rap < 2.8;
    const pausaSuelo = ultimoImpacto > 4.5 ? 2.4 : 1.55;
    if (sube < 0 && !enPieAhora && quieto > pausaSuelo && !muerto && knockT <= 0) {
      sube = 0; intentosSube++;
      bocaAbajo = frenteY < -.12;
      if (intentosSube >= 2) {
        // si quedo encajado bajo un coche o bordillo, rueda ligeramente para liberarse
        pelvis.applyImpulse({ x: Math.sin(h + intentosSube * 1.7) * MASA * 1.2, y: MASA * 1.6, z: Math.cos(h + intentosSube * 1.7) * MASA * 1.2 }, true);
      }
    }
    if (sube >= 0) {
      sube += dt;
      if (rap > 3.6 || sube > 6.8 || (enPieAhora && sube > 3.2)) sube = -1;
    }
    const aguanta = !muerto && (enPieAhora || sube >= 0);
    const metaTono = muerto ? .04 : aguanta ? (tropiezo > 0 ? .78 : 1) : rap > 1.8 ? .14 : .18;
    tono += (metaTono - tono) * Math.min(1, dt * (aguanta ? 1.8 : 7.2));
    fase = muerto ? 'muerto' : sube >= 0 ? 'levanta' : enPieAhora ? (tropiezo > 0 ? 'tropiezo' : 'pie') : rap > 1.4 ? 'caida' : 'suelo';
    // musculos: postura natural al caer o en pie; poca rigidez/amortiguacion al caer para que el cuerpo pese de verdad
    for (const u of uniones) {
      const padre = cuerpos[u.padre], qp = padre.rotation();
      const reposoPost = u.n.startsWith('pierna') ? mulq(qp, enX(muerto ? .24 : !aguanta ? .52 : tropiezo > 0 ? .32 : .12))
        : u.n.startsWith('ante') ? mulq(qp, enX(muerto ? -.14 : -.28))
        : u.n.startsWith('brazo') ? mulq(qp, enZ(u.n.endsWith('I') ? .16 : -.16))
        : qp;
      const relajado = muerto ? .04 : aguanta ? 1 : rap > 1.4 ? .16 : .10;
      const fuerza = (u.bisagra ? 82 : 104) * tono * relajado;
      const freno = muerto ? 1.9 : aguanta ? 10.5 : rap > 1.8 ? 2.6 : 4.2;
      musculo(u.n, reposoPost, fuerza, freno, dt, padre);
    }
    if (aguanta) {
      const rumbo = Math.abs(erguido) > .3 ? rumboActual() : h, meta = qy(rumbo);
      const incT = tropiezo > 0 ? Math.min(.28, rap * .08) : 0;
      // incorporacion realista y pesada en 3 fases (~3.75 s): 1) girar/apoyar brazos, 2) rodilla/cuclillas, 3) erguirse despacio
      let altoMeta = .96, postura, empuje = 0;
      if (sube >= 0) {
        const f1 = Math.min(1, sube / 1.05);                         // 0..1.05s: apoyarse/incorporar tronco
        const f2 = Math.max(0, Math.min(1, (sube - 1.05) / 1.30));   // 1.05..2.35s: rodilla arriba / cuclillas
        const f3 = Math.max(0, Math.min(1, (sube - 2.35) / 1.40));   // 2.35..3.75s: erguirse
        const s1 = f1 * f1 * (3 - 2 * f1), s2 = f2 * f2 * (3 - 2 * f2), s3 = f3 * f3 * (3 - 2 * f3);
        empuje = 1 - s2;
        altoMeta = .24 + .18 * s1 + .29 * s2 + .25 * s3;
        const falta_ = 1 - s3, crouch = s2 * (1 - s3);
        postura = bocaAbajo && f2 < .6
          ? { pelvis: .34 * (1 - s2), pecho: .92 * falta_, cabeza: -.28 * (1 - s2) + .18 * falta_, musloI: -1.45 * falta_, musloD: -1.05 * falta_, piernaI: 1.05 * falta_, piernaD: .95 * falta_ }
          : { pelvis: -.10 * (1 - s2) + .08 * crouch, pecho: .76 * (1 - s2) + .40 * crouch, cabeza: .26 * (1 - s2) + .12 * crouch, musloI: -1.55 * falta_, musloD: -.88 * falta_ - .35 * crouch, piernaI: 1.15 * falta_, piernaD: .72 * falta_ + .35 * crouch };
      } else {
        postura = { pelvis: 0, pecho: incT, cabeza: incT * .3, musloI: -incT * .5, musloD: 0, piernaI: 0, piernaD: 0 };
      }
      for (const [n, a] of Object.entries(postura)) par(cuerpos[n], a ? mulq(meta, enX(a)) : meta, (sube >= 0 ? 28 : 34) * tono, 5.2, dt);
      if (empuje > .05) {
        // brazos apoyando contra el suelo o la rodilla para impulsarse con naturalidad
        const bAng = bocaAbajo ? -1.05 * empuje : .58 * empuje;
        musculo('brazoI', mulq(cuerpos.pecho.rotation(), enX(bAng)), 88 * tono, 10, dt, cuerpos.pecho);
        musculo('brazoD', mulq(cuerpos.pecho.rotation(), enX(bAng)), 88 * tono, 10, dt, cuerpos.pecho);
        musculo('anteI', mulq(cuerpos.brazoI.rotation(), enX(bocaAbajo ? -.45 * empuje : -.78 * empuje)), 76 * tono, 9, dt, cuerpos.brazoI);
        musculo('anteD', mulq(cuerpos.brazoD.rotation(), enX(bocaAbajo ? -.45 * empuje : -.78 * empuje)), 76 * tono, 9, dt, cuerpos.brazoD);
      } else if (heridaT > 0 && zonaHerida && sube < 0) {
        // reflejo realista: llevar la mano a la zona golpeada (cabeza, pecho/costillas o abdomen) mientras se recupera
        const bAng = zonaHerida === 'cabeza' ? -2.05 : -1.05;
        const cAng = zonaHerida === 'cabeza' ? -1.45 : -1.2;
        musculo('brazoD', mulq(cuerpos.pecho.rotation(), enX(bAng)), 88 * tono, 9, dt, cuerpos.pecho);
        musculo('anteD', mulq(cuerpos.brazoD.rotation(), enX(cAng)), 74 * tono, 8, dt, cuerpos.brazoD);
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
      const qLift = sube < 0 ? 1 : Math.min(1, sube / 3.1);
      const falta = piso + altoMeta - c.y, fMax = MASA * 9.81 * (sube >= 0 ? 1.42 : 1.8), kLift = sube >= 0 ? 28 : 42;
      const sway = sube >= .8 && sube < 2.8 ? Math.sin(sube * 3.8) * MASA * .65 : 0;
      const F = Math.max(0, Math.min(fMax, MASA * (falta * kLift - v.y * 9.2 + 9.81 * .85) * tono));
      pelvis.applyImpulse({ x: (-v.x * MASA * 2.8 * tono + Math.cos(rumbo) * sway) * dt, y: F * dt, z: (-v.z * MASA * 2.8 * tono - Math.sin(rumbo) * sway) * dt }, true);
      for (const n of ['piernaI', 'piernaD']) cuerpos[n].applyImpulse({ x: 0, y: -MASA * .35 * tono * dt * qLift, z: 0 }, true);
    } else if (!muerto && rap > .9 && c.y - piso < 1.2) {
      // reflejo de proteccion direccional segun si cae de frente, de espaldas o de lado
      const d = Math.hypot(v.x, v.z) || 1, vx = v.x / d, vz = v.z / d;
      const derecha = rota(pecho, { x: 1, y: 0, z: 0 });
      const fl = Math.hypot(frente.x, frente.z) || 1, dl = Math.hypot(derecha.x, derecha.z) || 1;
      const frenteVel = (frente.x * vx + frente.z * vz) / fl;
      const ladoVel = (derecha.x * vx + derecha.z * vz) / dl;
      if (frenteVel > .25) {
        // caida frontal: brazos buscan el suelo por delante, cabeza levanta ligeramente para proteger la cara
        const meta = haciaD(vx, -.45, vz);
        for (const n of ['brazoI', 'brazoD']) musculo(n, meta, 68, 7, dt, cuerpos.pecho);
        musculo('anteI', mulq(cuerpos.brazoI.rotation(), enX(-.95)), 56, 7, dt, cuerpos.brazoI);
        musculo('anteD', mulq(cuerpos.brazoD.rotation(), enX(-.95)), 56, 7, dt, cuerpos.brazoD);
        musculo('cabeza', mulq(pecho, enX(-.35)), 95, 8, dt, cuerpos.pecho);
      } else if (frenteVel < -.25) {
        // caida de espaldas: barbilla recogida al pecho (protege la nuca), brazos se abren en contrapeso
        musculo('cabeza', mulq(pecho, enX(dv > 3.5 ? .74 : .60)), 115, 9, dt, cuerpos.pecho);
        musculo('brazoI', mulq(pecho, mulq(enZ(.92), enX(-.55))), 60, 7, dt, cuerpos.pecho);
        musculo('brazoD', mulq(pecho, mulq(enZ(-.92), enX(-.55))), 60, 7, dt, cuerpos.pecho);
        musculo('anteI', mulq(cuerpos.brazoI.rotation(), enX(-.85)), 48, 7, dt, cuerpos.brazoI);
        musculo('anteD', mulq(cuerpos.brazoD.rotation(), enX(-.85)), 48, 7, dt, cuerpos.brazoD);
      } else {
        // caida lateral: el brazo de abajo busca el suelo para amortiguar; el otro contrapesa
        const abajo = ladoVel >= 0 ? 'I' : 'D', arriba = abajo === 'I' ? 'D' : 'I';
        musculo('brazo' + abajo, haciaD(vx, -.5, vz), 68, 7, dt, cuerpos.pecho);
        musculo('brazo' + arriba, mulq(pecho, enZ(arriba === 'I' ? .75 : -.75)), 46, 7, dt, cuerpos.pecho);
        musculo('ante' + abajo, mulq(cuerpos['brazo' + abajo].rotation(), enX(-.82)), 52, 7, dt, cuerpos['brazo' + abajo]);
        musculo('cabeza', mulq(pecho, enZ(ladoVel >= 0 ? -.42 : .42)), 98, 9, dt, cuerpos.pecho);
      }
    }
    // aplicar topes anatomicos y autocolision DESPUES de todos los musculos/reflejos para que ningun reflejo doble un hombro al reves
    for (const u of uniones) limitaArt(u, dt);
    separaPartes(dt);
    contactoSuelo(dt, suelo, roceSup, c.y, false, reboteSup);
    enPie = knockT <= 0 && erguido > .84 && c.y - piso > .74 && rap < .55 && t > 1.2 && tropiezo < .2 ? enPie + dt : 0;
    if (enPie > .85) intentosSube = 0;
  }
  return {
    cuerpos, paso, encarna, cae,
    get guia() { return sigue; }, get guiado() { return !!sigue || !!nado; }, get nadando() { return !!nado; }, get ocupado() { return !!golpeo; }, get apuntando() { return !!mira; }, punta, // anda con su cuerpo fisico
    get recuperado() { return enPie > .85; },
    get tono() { return tono; },
    get fase() { return fase; },
    get bocaAbajo() { return bocaAbajo; },
    get ultimoImpacto() { return ultimoImpacto; },
    get zonaHerida() { return zonaHerida; },
    notaContacto(dv) { if (dv > .35) { reposo = 0; ultimoImpacto = Math.max(ultimoImpacto, dv); } },
    rumbo: rumboActual,
    ayudaLevantar() { if (!muerto && !sigue && sube < 0) { knockT = 0; sube = 0; quieto = 3; tono = Math.max(tono, .45); reposo = 0; } },
    mata() { if (!muerto) { muerto = true; sube = -1; tono = .04; fase = 'muerto'; } },
    // salta hacia delante con los brazos por delante
    abalanza(vx, vz) { reposo = 0; knockT = .85; if (sigue) cae(); for (const n in cuerpos) { const b = cuerpos[n], arriba = n === 'pecho' || n === 'cabeza' ? 1.15 : n.startsWith('ante') || n.startsWith('brazo') ? 1.35 : .85; b.setLinvel({ x: vx * arriba, y: 1.55, z: vz * arriba }, true); } tono = .28; tropiezo = 0; vPrev = { ...pelvis.linvel() }; },
    // un coche embiste por las piernas (segun altura de paragolpes): deportivo recoge hacia el capo con volteo realista; SUV/furgoneta empuja hacia delante
    atropella(vx, vz, alto = .55) {
      const rap = Math.hypot(vx, vz), k = rap > 20 ? 20 / rap : 1, suv = alto > .68, sport = alto < .48;
      reposo = 0; knockT = Math.min(2.2, 1.25 + rap * .07); if (sigue) cae();
      const ux = rap > 1e-4 ? vx / rap : 0, uz = rap > 1e-4 ? vz / rap : 1;
      const de = suv
        ? { piernaI: .85, piernaD: .85, musloI: .92, musloD: .92, pelvis: 1.02, pecho: .88, cabeza: .52 }
        : sport
          ? { piernaI: 1.12, piernaD: 1.06, musloI: .98, musloD: .98, pelvis: .64, pecho: .30, cabeza: .18 }
          : { piernaI: 1.06, piernaD: 1.02, musloI: .95, musloD: .95, pelvis: .72, pecho: .38, cabeza: .24 };
      for (const n in cuerpos) {
        const b = cuerpos[n], v = b.linvel(), f = de[n] ?? .45;
        const elev = suv ? Math.min(1.4, rap * .07) : Math.min(2.1, rap * .13) * (f > .65 ? .95 : .38);
        const mk = .9 + .1 / masaK; // personas ligeras salen algo mas despedidas; pesadas absorben mas
        b.setLinvel({ x: v.x + (vx * k - v.x) * f * mk, y: v.y + elev * mk, z: v.z + (vz * k - v.z) * f * mk }, true);
      }
      // par de vuelco realista segun altura del morro + latigazo cervical en la cabeza
      const vuelco = (suv ? -1 : sport ? 4.4 : 2.8) * Math.min(1, rap / 11) / Math.sqrt(masaK);
      cuerpos.pecho.setAngvel({ x: uz * vuelco, y: (vx > 0 ? 1 : -1) * Math.min(2.4, rap * .14), z: -ux * vuelco }, true);
      const latigo = (suv ? 1.8 : 3.4) * Math.min(1, rap / 10);
      cuerpos.cabeza.setAngvel({ x: -uz * latigo, y: (vx > 0 ? -1 : 1) * Math.min(1.6, rap * .1), z: ux * latigo }, true);
      zonaHerida = suv ? 'pecho' : 'pierna'; heridaT = 5.5;
      tono = .08; tropiezo = 0; ultimoImpacto = Math.max(ultimoImpacto, rap * .62); vPrev = { ...pelvis.linvel() };
    },
    golpea(nombre, impulso, opts = null) {
      reposo = 0;
      const b = cuerpos[nombre] || pelvis;
      if (nombre === 'cabeza') { zonaHerida = 'cabeza'; heridaT = 4.5; }
      else if (nombre === 'pecho' || nombre === 'pelvis') { zonaHerida = 'pecho'; heridaT = 3.8; }
      else if (nombre?.startsWith('pierna') || nombre?.startsWith('muslo')) { zonaHerida = 'pierna'; heridaT = 4.5; }
      const mag = Math.hypot(impulso.x || 0, impulso.y || 0, impulso.z || 0);
      const floja = opts?.fuerte === false || (opts?.fuerte !== true && mag < 110 * masaK);
      if (sigue) {
        if (floja) { afloja(nombre, .28); orden[nombre] = null; for (const o of VECINAS[nombre] || []) orden[o] = null; const im = 1 / b.mass(), v = b.linvel(); b.setLinvel({ x: v.x + Math.max(-4, Math.min(4, (impulso.x || 0) * im)), y: v.y, z: v.z + Math.max(-4, Math.min(4, (impulso.z || 0) * im)) }, true); return; }
        cae();
      }
      b.applyImpulse(impulso, true);
      // reaccion secundaria realista segun la zona golpeada (cabeza/piernas)
      if (nombre === 'piernaI' || nombre === 'piernaD') {
        const muslo = cuerpos[nombre === 'piernaI' ? 'musloI' : 'musloD'];
        if (muslo) muslo.applyImpulse({ x: (impulso.x || 0) * .35, y: -12 * masaK, z: (impulso.z || 0) * .35 }, true);
      } else if (nombre === 'cabeza') {
        cuerpos.pecho.applyImpulse({ x: (impulso.x || 0) * .28, y: (impulso.y || 0) * .2, z: (impulso.z || 0) * .28 }, true);
      }
      if (floja) {
        tono = Math.min(tono, .58);
        tropiezo = Math.max(tropiezo, 1.55);
      } else {
        // golpe fuerte: las rodillas ceden y el cuerpo cae con peso real antes de poder levantarse
        knockT = Math.max(knockT, Math.min(1.65, .85 + mag / (360 * masaK)));
        tono = .08;
        tropiezo = 0;
      }
      quieto = 0;
      ultimoImpacto = Math.max(ultimoImpacto, mag / (35 * masaK));
    },
    // un puñetazo a un punto que se mueve: meta() -> {x, y, z}; alDar(velocidad del puño, ux, uz) si llega
    pega({ meta, alDar, falla, fuerza = 215 }) { if (!sigue || golpeo) return false; mira = null; const c = punta('D'), d = punta('I'), q = meta(), cd = Math.hypot(c.x - q.x, c.z - q.z), ci = Math.hypot(d.x - q.x, d.z - q.z); golpeo = { lado: this.ultimoPuno === 'D' ? 'I' : this.ultimoPuno === 'I' ? 'D' : cd <= ci ? 'D' : 'I', fase: 'carga', t: 0, rap: 0, meta, alDar, falla, fuerza }; this.ultimoPuno = golpeo.lado; return true; },
    apunta(h, { alza = 0, t = .12, largo = false } = {}) { if (!sigue || golpeo) return; if (!mira) mira = {}; mira.h = h; mira.alza = alza; mira.t = Math.max(mira.t || 0, t); mira.largo = largo ? .3 : .5; mira.delante = largo ? .26 : -.02; },
    // el arma empuja hacia atras y hacia arriba: las manos saltan y vuelven solas a la mira
    retroceso(h, J) { if (!sigue) return; for (const [l, k] of [['D', 1], ['I', .6]]) cuerpos['ante' + l].applyImpulseAtPoint({ x: -Math.sin(h) * J * k, y: J * .9 * k, z: -Math.cos(h) * J * k }, punta(l), true); cuerpos.pecho.applyImpulse({ x: -Math.sin(h) * J * 1.6, y: 0, z: -Math.cos(h) * J * 1.6 }, true); orden.pecho = null; },
    alza(l, p, fuerza = 130) { manos[l] = p && { p, fuerza, rigidez: 520, freno: 22 }; }, // una mano a un sitio: dar el alto, dejar un cono
    agarra(p, fuerza = 200) { manos.I = p && { p: p.I || p, fuerza, rigidez: 700, freno: 26 }; manos.D = p && { p: p.D || p, fuerza, rigidez: 700, freno: 26 }; },
    // al agua: { x, z, h, v, sup(x, z) }; null para salir
    nada(o) { if (!o) { nado = null; manos.I = manos.D = null; brazada = null; return; } if (!nado) { sigue = null; golpeo = mira = null; for (const n in cuerpos) { const b = cuerpos[n]; b.setGravityScale(1, true); b.collider(0).setCollisionGroups(GRUPO_ANDA); } nado = { ph: 0 }; } Object.assign(nado, o); },
    // dentro de un coche (al bajar) no choca con el
    choca(si) { manso = !si; for (const n in cuerpos) cuerpos[n].collider(0).setCollisionGroups(si ? (sigue ? GRUPO_ANDA : GRUPO) : 0); },
    posicion() { return pelvis.translation(); },
    quita() { for (const b of Object.values(cuerpos)) world.removeRigidBody(b); },
  };
}
