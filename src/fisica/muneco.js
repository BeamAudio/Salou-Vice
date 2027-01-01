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

export function creaMuneco(R, world, { x, y, z, h = 0, vel = { x: 0, y: 0, z: 0 } }) {
  const giro = qy(h), cuerpos = {}, uniones = [];
  for (const [n, [padre, c, medio, radio, masa, art]] of Object.entries(PARTES)) {
    const p = suma({ x, y, z }, rota(giro, { x: c[0], y: c[1], z: c[2] }));
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(giro).setLinvel(vel.x, vel.y, vel.z)
      .setLinearDamping(.05).setAngularDamping(1.5).setCanSleep(false));
    world.createCollider(R.ColliderDesc.capsule(medio, radio).setMass(masa).setFriction(.8).setCollisionGroups(GRUPO), b);
    cuerpos[n] = b;
    if (!padre) continue;
    const pc = PARTES[padre][1], a1 = { x: art[0] - pc[0], y: art[1] - pc[1], z: art[2] - pc[2] }, a2 = { x: art[0] - c[0], y: art[1] - c[1], z: art[2] - c[2] };
    const lim = BISAGRAS[n];
    const j = world.createImpulseJoint(lim ? R.JointData.revolute(a1, a2, { x: 1, y: 0, z: 0 }) : R.JointData.spherical(a1, a2), cuerpos[padre], b, true);
    if (lim) j.setLimits(lim[0], lim[1]);
    j.setContactsEnabled(false);
    uniones.push({ n, padre, bisagra: !!lim });
  }
  let tono = .35, quieto = 0, enPie = 0, t = 0, sube = -1, muerto = false;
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

  function paso(dt, suelo) {
    t += dt;
    const c = pelvis.translation(), v = pelvis.linvel(), rap = Math.hypot(v.x, v.y, v.z), piso = suelo(c.x, c.z, c.y);
    const pecho = cuerpos.pecho.rotation(), erguido = rota(pecho, { x: 0, y: 1, z: 0 }).y;
    quieto = rap < .7 ? quieto + dt : Math.max(0, quieto - dt * 3);
    // de pie o tambaleandose intenta guardar el equilibrio; tumbado, cuando se calma se levanta por fases: se
    // recoge sobre las piernas y luego se estira
    const enPieAhora = erguido > .65 && c.y - piso > .6 && rap < 2.8;
    if (sube < 0 && !enPieAhora && quieto > 1.3 && !muerto) sube = 0;
    if (sube >= 0) { sube += dt; if (rap > 3 || sube > 5 || enPieAhora && sube > 2.2) sube = -1; }
    const aguanta = !muerto && (enPieAhora || sube >= 0);
    tono += ((muerto ? .06 : aguanta ? 1 : rap > 2 ? .3 : .45) - tono) * Math.min(1, dt * (aguanta ? 1.6 : 6));
    // musculos: cada articulacion tiende a la postura de reposo, con rozamiento y sin pasarse de sus limites
    for (const u of uniones) {
      const hijo = cuerpos[u.n], padre = cuerpos[u.padre], qp = padre.rotation();
      // caido o de pie, cada miembro guarda algo de holgura natural en codos, rodillas y hombros
      const reposo = u.n.startsWith('pierna') ? mulq(qp, enX(!aguanta ? .7 : .12))
        : u.n.startsWith('ante') ? mulq(qp, enX(-.22))
        : u.n.startsWith('brazo') ? mulq(qp, enZ(u.n.endsWith('I') ? .14 : -.14))
        : qp;
      // pasada de sus limites, la articulacion vuelve con mucha mas fuerza que la del musculo
      const L = LIMITES[u.n];
      let meta = reposo, fuerza = (u.bisagra ? 90 : 120) * tono, freno = 9;
      if (L) {
        const v3 = aVector(mulq(conj(qp), hijo.rotation())), tope = v3.map((a, i) => Math.max(L[i][0], Math.min(L[i][1], a)));
        if (tope.some((a, i) => Math.abs(a - v3[i]) > .02)) { meta = mulq(qp, deVector(tope)); fuerza = 1200; freno = 35; }
      }
      musculo(u.n, meta, fuerza, freno, dt, padre);
    }
    if (aguanta) {
      const f = rota(pecho, { x: 0, y: 0, z: 1 }), rumbo = Math.abs(erguido) > .3 ? Math.atan2(f.x, f.z) : h, meta = qy(rumbo);
      const k = sube < 0 ? 1 : Math.min(1, sube / 2), q = k * k * (3 - 2 * k), falta_ = 1 - q;
      const postura = { pelvis: 0, pecho: .75 * falta_, cabeza: .2 * falta_, musloI: -1.5 * falta_, musloD: -1.1 * falta_, piernaI: .45 * falta_, piernaD: .7 * falta_ };
      for (const [n, a] of Object.entries(postura)) par(cuerpos[n], a ? mulq(meta, enX(a)) : meta, 30 * tono, 4, dt);
      const falta = piso + .42 + .55 * q - c.y, F = Math.max(0, Math.min(MASA * 9.81 * 1.7, MASA * (falta * 40 - v.y * 9 + 9.81 * .85) * tono));
      pelvis.applyImpulse({ x: -v.x * MASA * 2.5 * tono * dt, y: F * dt, z: -v.z * MASA * 2.5 * tono * dt }, true);
      for (const n of ['piernaI', 'piernaD']) cuerpos[n].applyImpulse({ x: 0, y: -MASA * .8 * tono * dt * q, z: 0 }, true);
    } else if (rap > 1.2 && c.y - piso < 1.3) {
      // protegerse: los brazos buscan el suelo por delante de la caida (solo musculo, sin empujes de la nada)
      // y el cuello recoge la cabeza
      const d = Math.hypot(v.x, v.z) || 1, meta = haciaD(v.x / d, -.35, v.z / d);
      for (const n of ['brazoI', 'brazoD']) musculo(n, meta, 90, 10, dt, cuerpos.pecho);
      musculo('cabeza', mulq(cuerpos.pecho.rotation(), enX(.45)), 120, 12, dt, cuerpos.pecho);
    }
    // el terreno no es un colisionador: empuja cada extremo de cada capsula que se hunde, y roza contra el; asi las
    // piezas se asientan planas, ruedan y resbalan
    for (const [n, b] of Object.entries(cuerpos)) {
      const p = b.translation(), [, , medio, radio] = PARTES[n], eje = rota(b.rotation(), { x: 0, y: 1, z: 0 }), m = b.mass(), lin = b.linvel(), ang = b.angvel();
      for (const s of [-1, 1]) {
        const r = por(eje, s * medio), punta = suma(p, r), hondo = suelo(punta.x, punta.z, c.y + .5) - (punta.y - radio);
        if (hondo <= 0) continue;
        const w = suma(lin, cruz(ang, r));
        const fy = Math.max(0, Math.min(hondo, .2) * m * 800 - w.y * m * 18 + m * 4.9), roce = Math.min(1 / Math.max(dt, 1e-3) * .2, 7);
        b.applyImpulseAtPoint({ x: -w.x * m * roce * .5 * dt, y: fy * dt, z: -w.z * m * roce * .5 * dt }, punta, true);
      }
    }
    enPie = erguido > .9 && c.y - piso > .8 && rap < .5 && t > .6 ? enPie + dt : 0;
  }
  return {
    cuerpos, paso,
    get recuperado() { return enPie > .5; },
    get tono() { return tono; },
    mata() { if (!muerto) { muerto = true; sube = -1; tono = .08; } },
    golpea(nombre, impulso) { cuerpos[nombre].applyImpulse(impulso, true); tono = .15; quieto = 0; },
    posicion() { return pelvis.translation(); },
    quita() { for (const b of Object.values(cuerpos)) world.removeRigidBody(b); },
  };
}
