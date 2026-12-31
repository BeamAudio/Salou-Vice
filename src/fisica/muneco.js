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
  let tono = .35, quieto = 0, enPie = 0, t = 0;
  const pelvis = cuerpos.pelvis;

  // par que lleva un cuerpo hacia una orientacion (musculo: muelle y amortiguador angular)
  const par = (b, meta, rigidez, amort, dt, contra) => {
    const e = mulq(meta, conj(b.rotation())), s = e.w < 0 ? -1 : 1, w = b.angvel();
    const m = b.mass(), k = m * rigidez, c = m * amort;
    const T = { x: (2 * s * e.x * k - w.x * c * .1) * dt, y: (2 * s * e.y * k - w.y * c * .1) * dt, z: (2 * s * e.z * k - w.z * c * .1) * dt };
    b.applyTorqueImpulse(T, true);
    if (contra) contra.applyTorqueImpulse(por(T, -1), true);
  };

  function paso(dt, suelo) {
    t += dt;
    const c = pelvis.translation(), v = pelvis.linvel(), rap = Math.hypot(v.x, v.y, v.z), piso = suelo(c.x, c.z, c.y);
    const pecho = cuerpos.pecho.rotation(), erguido = rota(pecho, { x: 0, y: 1, z: 0 }).y;
    quieto = rap < .7 ? quieto + dt : Math.max(0, quieto - dt * 3);
    // de pie o tambaleandose (no tumbado) intenta guardar el equilibrio; tumbado, se levanta cuando se calma
    const aguanta = (erguido > .65 && c.y - piso > .6 && rap < 2.8) || quieto > 1.5;
    tono += ((aguanta ? 1 : rap > 2 ? .25 : .4) - tono) * Math.min(1, dt * (aguanta ? 1.6 : 6));
    // musculos: cada articulacion tiende a la postura relativa de reposo
    for (const u of uniones) {
      const hijo = cuerpos[u.n], padre = cuerpos[u.padre];
      par(hijo, padre.rotation(), (u.bisagra ? 14 : 22) * tono, 1.2, dt, padre);
    }
    if (aguanta) {
      // equilibrio: enderezar tronco y piernas, y sostener la pelvis con la fuerza que daria las piernas (limitada)
      const f = rota(pecho, { x: 0, y: 0, z: 1 }), rumbo = Math.abs(erguido) > .3 ? Math.atan2(f.x, f.z) : h, meta = qy(rumbo);
      for (const n of ['pelvis', 'pecho', 'cabeza', 'musloI', 'musloD', 'piernaI', 'piernaD']) par(cuerpos[n], meta, 30 * tono, 4, dt);
      const falta = piso + .97 - c.y, F = Math.max(0, Math.min(MASA * 9.81 * 1.7, MASA * (falta * 40 - v.y * 9 + 9.81 * .85) * tono));
      pelvis.applyImpulse({ x: -v.x * MASA * 2.5 * tono * dt, y: F * dt, z: -v.z * MASA * 2.5 * tono * dt }, true);
      for (const n of ['piernaI', 'piernaD']) cuerpos[n].applyImpulse({ x: 0, y: -MASA * .8 * tono * dt, z: 0 }, true);
    } else if (rap > 1.2 && c.y - piso < 1.2) {
      // protegerse: los brazos van hacia donde se esta cayendo
      const d = Math.hypot(v.x, v.z) || 1;
      for (const n of ['anteI', 'anteD']) { const b = cuerpos[n]; b.applyImpulse({ x: v.x / d * b.mass() * 9 * dt, y: 0, z: v.z / d * b.mass() * 9 * dt }, true); }
    }
    // el terreno no es un colisionador: cada parte que se hunde es empujada hacia fuera
    // lo que toca el suelo es la superficie de la capsula, no su centro
    for (const [n, b] of Object.entries(cuerpos)) {
      const p = b.translation(), [, , medio, radio] = PARTES[n], eje = rota(b.rotation(), { x: 0, y: 1, z: 0 });
      const hondo = suelo(p.x, p.z, c.y + .5) - (p.y - Math.abs(eje.y) * medio - radio);
      if (hondo <= 0) continue;
      const w = b.linvel(), m = b.mass();
      b.applyImpulse({ x: -w.x * m * 6 * dt, y: Math.max(0, Math.min(hondo, .25) * m * 1600 - w.y * m * 40 + m * 9.81) * dt, z: -w.z * m * 6 * dt }, true);
    }
    enPie = erguido > .9 && c.y - piso > .8 && rap < .5 && t > .6 ? enPie + dt : 0;
  }
  return {
    cuerpos, paso,
    get recuperado() { return enPie > .5; },
    get tono() { return tono; },
    golpea(nombre, impulso) { cuerpos[nombre].applyImpulse(impulso, true); tono = .15; quieto = 0; },
    posicion() { return pelvis.translation(); },
    quita() { for (const b of Object.values(cuerpos)) world.removeRigidBody(b); },
  };
}
