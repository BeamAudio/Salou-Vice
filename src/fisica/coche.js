// Vehiculo como cuerpo rigido: cuatro ruedas con muelle, amortiguador y neumatico con agarre limitado.
// El giro, el balanceo, el cabeceo y el derrape salen de las fuerzas; aqui no hay movimientos escritos.
import { rota, suma, resta, por, punto, cruz, qy, mulq } from './mat.js';

// masa (kg), media anchura, media altura, medio largo, motor (m/s2), punta (m/s), frenada (m/s2), agarre
export const VEHICULOS = { // el kart no esta en la calle: solo sale en el karting
  sedan: [1400, .9, .55, 2.25, 6.5, 50, 10, 1.15], hatch: [1150, .88, .55, 1.95, 6, 44, 10, 1.1], suv: [1900, .98, .7, 2.3, 5.8, 44, 9.5, 1.05],
  van: [2400, 1, .95, 2.6, 4.2, 34, 8, .95], sport: [1350, .95, .48, 2.2, 9, 64, 12, 1.4], kart: [165, .6, .3, .8, 6.2, 19.5, 11, 1.95], bus: [11000, 1.25, 1.35, 6, 2.6, 27, 6, .85],
  // servicios: una ambulancia cargada pasa de las tres toneladas y media; un camion de bomberos, de las doce
  ambulancia: [3600, 1.02, 1.05, 2.75, 4, 38, 7.5, .95], bomberos: [12500, 1.22, 1.35, 3.25, 2.5, 28, 5.6, .85], grua: [5200, 1.08, 1.05, 2.85, 3.1, 30, 6.2, .88],
};
// traccion ('fwd'|'rwd'|'awd'), radio rueda, recorrido reposo, rigidez barra estabilizadora, coef aero (Cd), carga aero (downforce)
const CHASIS = {
  sedan: ['fwd', .33, .31, .42, .30, 0], hatch: ['fwd', .32, .30, .44, .32, 0], suv: ['awd', .36, .34, .36, .40, 0],
  van: ['fwd', .35, .33, .32, .48, 0], sport: ['rwd', .33, .28, .62, .28, 1.8], kart: ['rwd', .20, .14, .85, .55, .4],
  bus: ['rwd', .44, .36, .34, .75, 0], ambulancia: ['awd', .37, .35, .35, .52, 0], bomberos: ['awd', .45, .36, .32, .82, 0], grua: ['awd', .38, .35, .34, .58, 0],
};
const SUPERF = {
  asfalto: [1.0, .03], acera: [.93, .045], arena: [.52, .26], hierba: [.68, .12], tierra: [.72, .09],
};
const G = 9.81;

export function creaCoche(R, world, { tipo = 'sedan', x, y, z, h = 0, v = 0, suelo = null, superficie = null }) {
  const [masa, ax, ay, az, motor, punta, freno, agarre] = VEHICULOS[tipo] || VEHICULOS.sedan;
  const [traccion, RUEDA, REPOSO, antiRoll, cdAero, downforce] = CHASIS[tipo] || CHASIS.sedan;
  const alturaCentro = RUEDA + REPOSO * .5; // centro sobre el suelo con los muelles ya en equilibrio: al aparecer ni cae ni bota
  // inclinado como la calle y con los muelles en su sitio desde el primer instante: si naciera plano en una cuesta, botaria
  let giro = qy(h), vy = 0;
  if (suelo) { const s = Math.sin(h), c = Math.cos(h), L = az * .68, A = ax * .85, en = (l, d) => suelo(x + c * l * A + s * d * L, z - s * l * A + c * d * L, y + 1), d1 = (en(-1, 1) + en(1, 1)) / 2, d2 = (en(-1, -1) + en(1, -1)) / 2, l1 = (en(1, 1) + en(1, -1)) / 2, l2 = (en(-1, 1) + en(-1, -1)) / 2, lim = (a, m) => Math.max(-m, Math.min(m, a));
    const cab = -lim(Math.atan2(d1 - d2, 2 * L), .4), lad = lim(Math.atan2(l1 - l2, 2 * A), .3); giro = mulq(giro, mulq({ x: Math.sin(cab / 2), y: 0, z: 0, w: Math.cos(cab / 2) }, { x: 0, y: 0, z: Math.sin(lad / 2), w: Math.cos(lad / 2) })); y = (d1 + d2) / 2; vy = -Math.tan(cab) * v; }
  const cuerpo = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y + alturaCentro, z).setRotation(giro)
    .setLinvel(Math.sin(h) * v, vy, Math.cos(h) * v).setAngularDamping(.62).setCanSleep(false).setCcdEnabled(true));
  // caja de la carroceria por encima de las ruedas; la masa se pone baja, como en un coche de verdad
  const colision = R.ColliderDesc.cuboid(ax, ay * .75, az).setTranslation(0, ay * .45, 0).setFriction(.42).setRestitution(.06)
    .setMassProperties(masa, { x: 0, y: -ay * .55, z: 0 },
      { x: masa / 3 * (ay * ay + az * az), y: masa / 3 * (ax * ax + az * az), z: masa / 3 * (ax * ax + ay * ay) }, { x: 0, y: 0, z: 0, w: 1 });
  world.createCollider(colision, cuerpo);
  const ruedas = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([l, d]) => ({ local: { x: l * ax * .85, y: 0, z: d * az * .68 }, delantera: d > 0, lado: l, suelo: false, comp: 0, derrape: 0 }));
  const mandos = { gas: 0, freno: 0, giro: 0, mano: false, dano: 0, desvio: 0 }; // giro: -1..1, positivo gira hacia +h
  let volante = 0, salta = 0;

  // angulo maximo de las ruedas: casi 40 grados maniobrando, y mucho menos deprisa. El conductor del trafico apura el giro
  const topeDe = v => (mandos.conductor ? .76 : .62) / (1 + Math.abs(v) / (mandos.conductor ? 12 : 10.5));
  function fuerzas(dt, suelo, supFn = superficie, mojado = 0) {
    { const v = cuerpo.linvel(); if ((salta -= dt) > 0) { /* una explosion si lo lanza */ } else if (v.y > 8.5) cuerpo.setLinvel({ x: v.x, y: 8.5, z: v.z }, true); const w = cuerpo.angvel(), m = Math.hypot(w.x, w.z); if (m > 3.2) cuerpo.setAngvel({ x: w.x * 3.2 / m, y: w.y, z: w.z * 3.2 / m }, true); } // evita rebotes imposibles sin matar saltos reales
    const q = cuerpo.rotation(), c = cuerpo.translation(), com = cuerpo.worldCom(), lin = cuerpo.linvel(), ang = cuerpo.angvel();
    const delante = rota(q, { x: 0, y: 0, z: 1 }), arriba = rota(q, { x: 0, y: 1, z: 0 }), vel = punto(lin, delante);
    const tope = topeDe(vel);
    const rapidez = mandos.conductor ? 2.9 : 1.9;
    const desvio = mandos.dano > .35 ? (mandos.desvio || 0) * (mandos.dano - .35) * .22 : 0; // direccion tocada tras un golpe
    volante += Math.max(-rapidez * dt, Math.min(rapidez * dt, (mandos.giro + desvio) * tope - volante));
    const m4 = masa / 4, k = m4 * G / (REPOSO * .5), amort = 2 * Math.sqrt(k * m4) * .48;
    const areaF = Math.max(.9, ax * ay * 3.2);
    // resistencia aerodinamica cuadratica y carga (downforce) en deportivos
    const aeroDrag = .5 * 1.225 * cdAero * areaF * vel * Math.abs(vel);
    if (Math.abs(aeroDrag) > 1) cuerpo.applyImpulse({ x: -delante.x * aeroDrag * dt, y: 0, z: -delante.z * aeroDrag * dt }, true);
    const aeroDown = downforce > 0 && Math.abs(vel) > 5 ? downforce * vel * vel * .5 : 0;
    if (aeroDown > 0) cuerpo.applyImpulse({ x: 0, y: -Math.min(masa * G * .55, aeroDown) * dt, z: 0 }, true);

    const pisos = ruedas.map(r => {
      const eje = suma(c, rota(q, r.local));
      const piso = suelo(eje.x, eje.z, eje.y);
      const comp = piso + RUEDA + REPOSO - eje.y;
      r.suelo = comp > 0 && arriba.y > .28;
      r.comp = r.suelo ? Math.min(comp, REPOSO * 1.6) : 0;
      r.alto = eje.y - Math.max(0, REPOSO - Math.max(0, comp));
      return { eje, piso, comp };
    });
    // barra estabilizadora por eje: reduce balanceo excesivo sin perder transferencia real de pesos
    const kRoll = k * antiRoll;
    const rollDiffD = pisos[0].comp > 0 && pisos[1].comp > 0 ? (pisos[0].comp - pisos[1].comp) * kRoll : 0;
    const rollDiffT = pisos[2].comp > 0 && pisos[3].comp > 0 ? (pisos[2].comp - pisos[3].comp) * kRoll : 0;
    const rFuerzas = [rollDiffD, -rollDiffD, rollDiffT, -rollDiffT];
    const supTipo = supFn ? supFn(c.x, c.z) : 'asfalto';
    const [gripSup, rodSup] = SUPERF[supTipo] || SUPERF.asfalto;
    const mojadoK = supTipo === 'asfalto' || supTipo === 'acera' ? 1 - mojado * (.26 + Math.min(.18, Math.abs(vel) / 140)) : 1;
    const gripEf = agarre * gripSup * mojadoK;
    const motorDano = mandos.dano > .72 ? .42 : mandos.dano > .45 ? .72 : 1;
    const numMotriz = traccion === 'awd' ? 4 : 2;
    let maxDerrape = 0;

    for (let ri = 0; ri < 4; ri++) {
      const r = ruedas[ri], { eje, piso, comp } = pisos[ri];
      if (!r.suelo) { r.antes = null; r.derrape = 0; continue; }
      const contacto = { x: eje.x, y: Math.min(eje.y, piso), z: eje.z };
      const brazo = resta(contacto, com), vp = suma(lin, cruz(ang, brazo));
      // normal local del suelo para que la suspension empuje perpendicularmente a las cuestas
      const hx = suelo(eje.x + .25, eje.z, eje.y) - suelo(eje.x - .25, eje.z, eje.y);
      const hz = suelo(eje.x, eje.z + .25, eje.y) - suelo(eje.x, eje.z - .25, eje.y);
      const nl = Math.hypot(-hx, .5, -hz) || 1, nx = -hx / nl * .65, ny = Math.max(.82, .5 / nl), nz = -hz / nl * .65;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      const encoge = r.antes == null ? 0 : Math.max(-3.5, Math.min(3.5, (comp - r.antes) / dt)); r.antes = comp;
      const fn = Math.max(0, k * r.comp + amort * encoge + rFuerzas[ri]);
      cuerpo.applyImpulseAtPoint({ x: (nx / nLen) * fn * dt, y: (ny / nLen) * fn * dt, z: (nz / nLen) * fn * dt }, eje, true);
      const a = r.delantera ? volante : 0;
      let fx = delante.x, fz = delante.z; const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
      const cs = Math.cos(a), sn = Math.sin(a), rx = fx * cs + fz * sn, rz = fz * cs - fx * sn; // rumbo de la rueda
      const vl = vp.x * rx + vp.z * rz, vt = vp.x * rz - vp.z * rx; // a lo largo y de lado
      let fl = 0;
      const esMotriz = traccion === 'awd' || (traccion === 'fwd' ? r.delantera : !r.delantera);
      if (mandos.gas > 0 && esMotriz) fl += mandos.gas * motor * motorDano * masa / numMotriz * Math.max(0, 1 - vl / punta);
      if (mandos.freno > 0) {
        if (vl > .6) {
          // reparto de frenada realista: 68% delante, 32% detras (cabecea al frenar)
          const reparto = r.delantera ? 1.36 : .64;
          fl -= Math.min(mandos.freno * freno * m4 * reparto, vl * m4 / dt * (r.delantera ? .95 : .85));
        } else if (esMotriz) fl -= mandos.freno * motor * motorDano * masa / (numMotriz * 2) * Math.max(0, 1 + vl / 8); // marcha atras
      }
      if (mandos.mano && !r.delantera) fl -= Math.max(-freno * 1.4, Math.min(freno * 1.4, vl / dt)) * m4 * .75; // bloqueo trasero
      fl -= vl * m4 * rodSup + (mandos.gas || mandos.freno ? 0 : Math.max(-1, Math.min(1, vl * 2)) * m4 * (supTipo === 'arena' ? 1.6 : .52));
      if (mandos.parada) fl = -Math.max(-freno, Math.min(freno, vl * .5 / dt)) * m4; // freno puesto: ni gas ni marcha atras
      // curva de neumatico tipo Pacejka ligera: agarre progresivo y derrape controlable
      const vRef = Math.max(2.2, Math.abs(vl)), slip = vt / vRef;
      const rigidez = (r.delantera ? 7.6 : 7.0) * (supTipo === 'arena' ? .62 : 1);
      let ft = -Math.tanh(slip * 1.45) * vRef * m4 * (rigidez / 1.45);
      const limite = gripEf * 1.15 * fn * (mandos.mano && !r.delantera ? .32 : 1), total = Math.hypot(fl, ft);
      r.derrape = total > limite * .88 && Math.abs(vl) > 3.5 ? Math.min(1, (total / Math.max(1, limite) - .88) * 2.5 + Math.abs(vt) * .08) : 0;
      if (r.derrape > maxDerrape) maxDerrape = r.derrape;
      if (total > limite) {
        const drop = mandos.mano && !r.delantera ? .94 : .985;
        fl *= limite / total * drop; ft *= limite / total * drop;
      }
      // fuerza longitudinal aplicada algo arriba para generar cabeceo real (squat/dive)
      cuerpo.applyImpulseAtPoint({ x: rx * fl * dt, y: 0, z: rz * fl * dt }, { x: contacto.x, y: contacto.y + .28, z: contacto.z }, true);
      cuerpo.applyImpulseAtPoint({ x: rz * ft * dt, y: 0, z: -rx * ft * dt }, { x: contacto.x, y: contacto.y + (com.y - contacto.y) * .68, z: contacto.z }, true);
    }
    api.derrape = maxDerrape;
    api.superficie = supTipo;
    // carroceria contra el terreno (saltos, vuelcos): el terreno no es un colisionador, empuja como un muelle
    for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) for (const alto of [0, ay * 1.2]) {
      const p = suma(c, rota(q, { x: i * ax, y: alto, z: j * az })), hondo = suelo(p.x, p.z, c.y) - p.y;
      if (hondo <= 0) continue;
      const vp = suma(lin, cruz(ang, resta(p, com)));
      cuerpo.applyImpulseAtPoint(por({ x: -vp.x * m4 * 2.2, y: Math.max(0, hondo * m4 * 62 - vp.y * m4 * 9), z: -vp.z * m4 * 2.2 }, dt), p, true);
    }
  }
  const api = {
    cuerpo, mandos, ruedas, masa, alturaCentro, fuerzas, topeDe, batalla: az * .68 * 2, agarre, traccion, derrape: 0, superficie: 'asfalto',
    get volante() { return volante; },
    estado() {
      const q = cuerpo.rotation(), c = cuerpo.translation(), v = cuerpo.linvel();
      const f = rota(q, { x: 0, y: 0, z: 1 }), o = rota(q, { x: 0, y: alturaCentro * -1, z: 0 }), lado = rota(q, { x: 1, y: 0, z: 0 });
      return {
        x: c.x + o.x, y: c.y + o.y, z: c.z + o.z, h: Math.atan2(f.x, f.z), pitch: -Math.asin(Math.max(-1, Math.min(1, f.y))),
        roll: Math.asin(Math.max(-1, Math.min(1, lado.y))), vx: v.x, vy: v.y, vz: v.z, v: punto(v, f),
      };
    },
    lanza(vx, vy, vz) { salta = 1.6; const v = cuerpo.linvel(); cuerpo.setLinvel({ x: v.x + vx, y: v.y + vy, z: v.z + vz }, true); cuerpo.setAngvel({ x: vz * .45, y: (vx - vz) * .2, z: -vx * .45 }, true); },
    quita() { world.removeRigidBody(cuerpo); },
  };
  return api;
}

// conductor automatico: decide volante, gas y freno para perseguir un punto a una velocidad. El coche hace el resto. Traza el
// arco que lleva hasta el punto, entra a la velocidad que ese arco permite y, si ni con las ruedas a tope cabe, maniobra:
// marcha atras girando al reves y otra vez hacia delante
export function conduce(coche, meta, velocidad) {
  const e = coche.estado(), m = coche.mandos, dx = meta.x - e.x, dz = meta.z - e.z, dist = Math.hypot(dx, dz) || .1;
  let d = Math.atan2(dx, dz) - e.h; d = Math.atan2(Math.sin(d), Math.cos(d)); const ad = Math.abs(d);
  if (!coche.batalla) { // dos ruedas
    const dv = velocidad - e.v; m.giro = Math.max(-1, Math.min(1, d * 2.2)); m.gas = velocidad > .3 && dv > 0 ? Math.min(1, dv * .5) : 0; m.freno = dv < -.8 || velocidad <= .3 && e.v > .2 ? Math.min(1, -dv * .25 + .1) : 0; return e;
  }
  m.conductor = true;
  const curva = 2 * Math.sin(Math.min(ad, Math.PI / 2)) / dist * (ad > Math.PI / 2 ? 1.6 : 1), rueda = Math.atan(coche.batalla * curva), cabe = coche.topeDe(1), S = coche.man ||= { atras: 0, prueba: 0 };
  if (velocidad > .3 && S.atras <= 0) { S.prueba = (rueda > cabe * 1.12 || ad > 1.25) && dist > 1.5 ? S.prueba + 1 : Math.max(0, S.prueba - 2); if (S.prueba > 22 && Math.abs(e.v) < 3.2) { S.atras = 85; S.prueba = 0; S.lado = Math.sign(d) || 1; } }
  if (S.atras > 0 && velocidad > .3) { S.atras--; m.giro = -S.lado; m.gas = 0; m.freno = e.v > .5 ? .7 : e.v > -2.4 ? .75 : 0; if (ad < .55 && S.atras < 60) S.atras = 0; return e; }
  // aceleracion lateral comoda: 3,6 m/s2; los pesados, menos
  const lateral = coche.masa > 3000 ? 2.5 : 3.7, puede = Math.max(1.7, Math.sqrt(lateral / Math.max(.004, curva))), v = Math.min(velocidad, puede), dv = v - e.v;
  m.giro = Math.max(-1, Math.min(1, Math.sign(d) * rueda / coche.topeDe(e.v) * 1.12)); m.gas = v > .3 && dv > 0 ? Math.min(1, dv * .5) : 0; m.freno = dv < -.5 || v <= .3 && e.v > .2 ? Math.min(1, -dv * .3 + .1) : 0;
  return e;
}
