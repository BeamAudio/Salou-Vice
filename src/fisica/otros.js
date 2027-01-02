// Motos, barcos y aviones como cuerpos rigidos. Misma interfaz que el coche: mandos, fuerzas(dt, suelo), estado().
import { rota, suma, resta, por, punto, cruz, qy, conj } from './mat.js';

const G = 9.81;
const lim = (v, a) => Math.max(-a, Math.min(a, v));

function base(R, world, { x, y, z, h = 0, v = 0, vy = 0 }, masa, [ax, ay, az], altura, angular = .5) {
  const cuerpo = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y + altura, z).setRotation(qy(h))
    .setLinvel(Math.sin(h) * v, vy, Math.cos(h) * v).setAngularDamping(angular).setCanSleep(false).setCcdEnabled(true));
  world.createCollider(R.ColliderDesc.cuboid(ax, ay, az).setFriction(.3).setMassProperties(masa, { x: 0, y: 0, z: 0 },
    { x: masa / 3 * (ay * ay + az * az), y: masa / 3 * (ax * ax + az * az), z: masa / 3 * (ax * ax + ay * ay) }, { x: 0, y: 0, z: 0, w: 1 }), cuerpo);
  const eje = v3 => rota(cuerpo.rotation(), v3);
  const fuerza = (f, dt, en) => (en ? cuerpo.applyImpulseAtPoint(por(f, dt), en, true) : cuerpo.applyImpulse(por(f, dt), true));
  const par = (t, dt) => cuerpo.applyTorqueImpulse(por(t, dt), true);
  const velEn = p => suma(cuerpo.linvel(), cruz(cuerpo.angvel(), resta(p, cuerpo.worldCom())));
  const punto3 = l => suma(cuerpo.translation(), eje(l));
  const estado = () => {
    const c = cuerpo.translation(), v3 = cuerpo.linvel(), f = eje({ x: 0, y: 0, z: 1 }), lado = eje({ x: 1, y: 0, z: 0 }), o = eje({ x: 0, y: -altura, z: 0 });
    return { x: c.x + o.x, y: c.y + o.y, z: c.z + o.z, h: Math.atan2(f.x, f.z), pitch: -Math.asin(lim(f.y, 1)), roll: Math.asin(lim(lado.y, 1)), vx: v3.x, vy: v3.y, vz: v3.z, v: punto(v3, f) };
  };
  return { cuerpo, masa, eje, fuerza, par, velEn, punto3, estado, quita() { world.removeRigidBody(cuerpo); } };
}

// ---- moto: dos ruedas en linea; el conductor la tumba lo justo para la curva que esta haciendo
export const MOTOS = { moto: [260, 9, 52, 13], vespa: [190, 6, 27, 8], patin: [90, 3, 7, 6], bici: [95, 4, 8, 5] };
export function creaMoto(R, world, o) {
  const [masa, motor, punta, freno] = MOTOS[o.tipo] || MOTOS.moto;
  const altura = .55, b = base(R, world, o, masa, [.22, .25, .7], altura, 1.5);
  const mandos = { gas: 0, freno: 0, giro: 0, mano: false };
  let volante = 0;
  function fuerzas(dt, suelo, supFn = o.superficie, mojado = 0) {
    const delante = b.eje({ x: 0, y: 0, z: 1 }), arriba = b.eje({ x: 0, y: 1, z: 0 }), vel = punto(b.cuerpo.linvel(), delante);
    const tope = .65 / (1 + Math.abs(vel) / 7);
    volante += lim(mandos.giro * tope - volante, 2 * dt);
    const cPos = b.cuerpo.translation(), supTipo = supFn ? supFn(cPos.x, cPos.z) : 'asfalto';
    const gripK = (supTipo === 'arena' ? .55 : supTipo === 'hierba' ? .72 : 1) * (1 - mojado * .24);
    const rodK = supTipo === 'arena' ? .18 : supTipo === 'hierba' ? .09 : .03;
    const m2 = masa / 2, k = m2 * G / .15, amort = 2 * Math.sqrt(k * m2) * .3;
    let apoyo = 0;
    for (const d of [1, -1]) {
      const hub = b.punto3({ x: 0, y: -altura + .3, z: d * .65 }), piso = suelo(hub.x, hub.z, hub.y);
      const contacto = { x: hub.x, y: piso, z: hub.z }, hondo = piso + .3 - hub.y + .06;
      if (hondo <= 0 || arriba.y < .35) continue;
      apoyo++;
      const vp = b.velEn(contacto), fn = Math.max(0, k * Math.min(hondo, .25) - amort * vp.y);
      b.fuerza({ x: 0, y: fn, z: 0 }, dt, { x: cPos.x + delante.x * d * .65, y: hub.y, z: cPos.z + delante.z * d * .65 });
      const n = Math.hypot(delante.x, delante.z) || 1, fx = delante.x / n, fz = delante.z / n, a = d > 0 ? volante : 0;
      const rx = fx * Math.cos(a) + fz * Math.sin(a), rz = fz * Math.cos(a) - fx * Math.sin(a);
      const vl = vp.x * rx + vp.z * rz, vt = vp.x * rz - vp.z * rx;
      let fl = -vl * m2 * rodK;
      if (mandos.gas > 0 && d < 0) fl += mandos.gas * motor * masa * Math.max(0, 1 - vl / punta);
      if (mandos.freno > 0) fl -= vl > .5 ? Math.min(mandos.freno * freno * m2 * (d > 0 ? 1.25 : .75), vl * m2 / dt) : d < 0 ? mandos.freno * 1.5 * m2 * Math.max(0, 1 + vl / 3) : 0;
      let ft = -vt * m2 * 7.2 * gripK;
      const max = 1.7 * gripK * fn * (mandos.mano && d < 0 ? .3 : 1), total = Math.hypot(fl, ft);
      if (total > max) { fl *= max / total; ft *= max / total; }
      // se aplica a la altura del centro: la inclinacion la gobierna el equilibrio del conductor
      b.fuerza({ x: rx * fl + rz * ft, y: 0, z: rz * fl - rx * ft }, dt, { x: contacto.x, y: cPos.y, z: contacto.z });
    }
    // el conductor: angulo de equilibrio de la curva (tan = v * giro / g); caido de lado, ya no puede
    const roll = b.estado().roll;
    if (apoyo && Math.abs(roll) < 1.1) {
      const quiere = -Math.atan(vel * b.cuerpo.angvel().y / G), w = punto(b.cuerpo.angvel(), delante);
      const t = masa * (13 * (lim(quiere, .85) - roll) - 2.4 * w) * .35;
      b.par(por(delante, t), dt);
      b.par({ x: 0, y: masa * .25 * ((vel * Math.tan(volante) / 1.3) - b.cuerpo.angvel().y) * 3, z: 0 }, dt);
      // amortigua el cabeceo para que acelerar/frenar fuerte sea realista sin volcar hacia atras
      const lado = b.eje({ x: 1, y: 0, z: 0 }), pitch = b.estado().pitch;
      b.par(por(lado, masa * (-pitch * 6.5 - punto(b.cuerpo.angvel(), lado) * 2.2) * .22), dt);
    }
    for (const d of [1, -1]) { const p = b.punto3({ x: 0, y: .1, z: d * .7 }), hondo = suelo(p.x, p.z, p.y) + .1 - p.y; if (hondo > 0) b.fuerza({ x: -b.velEn(p).x * m2, y: hondo * m2 * 90, z: -b.velEn(p).z * m2 }, dt, p); }
  }
  return { ...b, mandos, fuerzas, clase: 'moto' };
}

// ---- barco: flota por los puntos del casco sumergidos; el agua frena mucho de lado y poco de frente
export const MAR = { y: () => 0 }; // altura del agua en (x, z): la pone src/agua.js
export const BARCOS = { golondrina: [30000, 2.4, 9], velero: [4000, 1.6, 7], lancha: [1500, 1.2, 24], acuatica: [420, .55, 21] };
export function creaBarco(R, world, o) {
  const [masa, ancho, punta] = BARCOS[o.tipo] || BARCOS.lancha, largoB = ancho * 2.8;
  const b = base(R, world, { ...o, y: 0 }, masa, [ancho, .5, largoB], .25, 1.2);
  const mandos = { gas: 0, freno: 0, giro: 0, mano: false };
  function fuerzas(dt, suelo) {
    const delante = b.eje({ x: 0, y: 0, z: 1 }), lado = b.eje({ x: 1, y: 0, z: 0 });
    for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const p = b.punto3({ x: i * ancho * .8, y: 0, z: j * largoB * .8 }), hondo = MAR.y(p.x, p.z) - p.y + .25, vp = b.velEn(p);
      if (hondo > 0) b.fuerza({ x: 0, y: masa * G * Math.min(hondo, 1.2) - vp.y * masa * .72, z: 0 }, dt, p);
      const tierra = suelo(p.x, p.z, p.y) - p.y; // encallar: el fondo empuja y frena
      if (tierra > 0) b.fuerza({ x: -vp.x * masa * .85, y: Math.min(tierra, .6) * masa * 12, z: -vp.z * masa * .85 }, dt, p);
    }
    const v = b.cuerpo.linvel(), vf = punto(v, delante), vl = punto(v, lado), motor = punta * .3;
    let fl = -vf * Math.abs(vf) * masa * motor / (punta * punta) - vf * masa * .05;
    if (mandos.gas) fl += mandos.gas * masa * motor * 1.05;
    if (mandos.freno) fl -= mandos.freno * masa * motor * .5;
    // la quilla agarra mas cuanto mas rapido navega, y el empuje levanta ligeramente la proa al acelerar
    const quilla = 1.5 + Math.min(.8, Math.abs(vf) * .06);
    b.fuerza(suma(por(delante, fl), por(lado, -vl * masa * quilla)), dt);
    if (mandos.gas && vf > 2 && o.tipo !== 'golondrina') b.par(por(lado, -Math.min(1, vf / 14) * masa * ancho * .55), dt);
    // timon: gira en proporcion al agua que pasa por el (algo tambien con el chorro del motor)
    const quiere = mandos.giro * (lim(vf / 6, 1) * .7 + mandos.gas * .15);
    b.par({ x: 0, y: (quiere - b.cuerpo.angvel().y) * masa * (ancho * ancho + largoB * largoB) / 3 * 1.6, z: 0 }, dt);
  }
  return { ...b, mandos, fuerzas, clase: 'barco' };
}

// ---- avion: empuje, resistencia y sustentacion segun la velocidad y el angulo de ataque; alabear hace girar
export const AVIONES = { small: [1100, 5.5, 4], big: [42000, 4, 9] };
export function creaAvion(R, world, o) {
  const [masa, empuje, semi] = AVIONES[o.tipo] || AVIONES.small;
  const altura = o.tipo === 'big' ? 2.6 : 1.1, b = base(R, world, o, masa, [o.tipo === 'big' ? 2 : .7, .6, semi], altura, 1.2);
  const mandos = { gas: 0, freno: 0, giro: 0, cabeceo: 0, mano: false };
  const kl = masa * G / 900, kd = masa * empuje / 6400;
  let motor = 0;
  const inercia = masa * semi * semi / 3;
  function fuerzas(dt, suelo) {
    motor = Math.max(0, Math.min(1, motor + (mandos.gas * .5 - mandos.freno * .8) * dt));
    const q = b.cuerpo.rotation(), v = b.cuerpo.linvel(), rap = Math.hypot(v.x, v.y, v.z);
    const local = rota(conj(q), v), alfa = rap > 3 ? Math.atan2(-local.y, Math.max(1, local.z)) : 0;
    const delante = b.eje({ x: 0, y: 0, z: 1 }), arriba = b.eje({ x: 0, y: 1, z: 0 }), lado = b.eje({ x: 1, y: 0, z: 0 });
    const cPos = b.cuerpo.translation(), sobreSuelo = Math.max(0, cPos.y - altura - suelo(cPos.x, cPos.z, cPos.y));
    const efectoSuelo = sobreSuelo < semi * 2 ? 1 + (1 - sobreSuelo / (semi * 2)) * .16 : 1; // efecto suelo cerca de la pista
    const cl = (Math.abs(alfa) > .35 ? .5 * Math.sign(alfa) : .45 + 4.5 * alfa) * efectoSuelo; // pasado el angulo, entra en perdida
    b.fuerza(suma(por(delante, motor * masa * empuje), suma(por(v, -kd * rap), suma(por(arriba, kl * local.z * Math.max(0, local.z) * cl), por(lado, -local.x * masa * 1.2)))), dt);
    let enTierra = 0;
    for (const [x, z] of [[0, semi * .7], [-semi * .45, -semi * .15], [semi * .45, -semi * .15]]) {
      const p = b.punto3({ x, y: -altura, z }), hondo = suelo(p.x, p.z, p.y) + .06 - p.y;
      if (hondo <= -.04) continue;
      enTierra++;
      const vp = b.velEn(p), m3 = masa / 3, fn = Math.max(0, m3 * (G / .08 * Math.min(Math.max(0, hondo + .04), .4) - vp.y * 14));
      const n = Math.hypot(delante.x, delante.z) || 1, fx = delante.x / n, fz = delante.z / n, vt = vp.x * fz - vp.z * fx, vl = vp.x * fx + vp.z * fz;
      const fl = -(mandos.freno && motor < .05 ? Math.sign(vl) * Math.min(Math.abs(vl) * 2.4, 7) : vl * .02) * m3, ft = lim(-vt * 8, 9) * m3;
      b.fuerza({ x: fx * fl + fz * ft, y: fn, z: fz * fl - fx * ft }, dt, { x: p.x, y: cPos.y - altura * .2, z: p.z });
    }
    const mando = Math.min(1, rap * rap / 900), w = b.cuerpo.angvel(), roll = b.estado().roll, f = b.estado();
    // cola y alas: tienden a alinear el morro con el viento; el piloto manda alabeo y cabeceo
    if (rap > 3) {
      b.par(por(lado, inercia * ((mandos.cabeceo * 1.1 + (alfa - .05) * 4) * mando - punto(w, lado) * 2 * mando)), dt);
      b.par(por(arriba, inercia * (Math.atan2(local.x, Math.max(1, local.z)) * 8 * mando - punto(w, arriba) * 2.5)), dt);
    }
    if (enTierra >= 2) b.par({ x: 0, y: inercia * (mandos.giro * .7 * lim(f.v / 6, 1) - w.y) * 3, z: 0 }, dt);
    else b.par(por(delante, inercia * ((-mandos.giro * .75 - roll) * 2.5 - punto(w, delante) * 2.5) * mando), dt);
    for (const l of [{ x: 0, y: 0, z: semi }, { x: 0, y: .3, z: -semi }, { x: semi, y: .2, z: 0 }, { x: -semi, y: .2, z: 0 }]) {
      const p = b.punto3(l), hondo = suelo(p.x, p.z, p.y) - p.y;
      if (hondo > 0) { const vp = b.velEn(p); b.fuerza({ x: -vp.x * masa * .5, y: hondo * masa * 30, z: -vp.z * masa * .5 }, dt, p); }
    }
  }
  return { ...b, mandos, fuerzas, clase: 'avion', get potencia() { return motor; }, set potencia(v) { motor = v; } };
}
