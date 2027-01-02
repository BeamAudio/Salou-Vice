import { creaMoto, creaBarco, creaAvion, MOTOS, BARCOS, AVIONES, MAR } from './otros.js';
// El mundo fisico del juego: muros de los edificios cercanos, el coche del jugador, los coches de trafico de cerca
// y los munecos. El suelo es la altura del mapa (con puentes), no un colisionador.
import { creaCoche, conduce, VEHICULOS } from './coche.js';
import { creaMuneco } from './muneco.js';
import { key } from '../map.js';
import { rota } from './mat.js';

const CERCA = 45, MAX_COCHES = 22, MAX_MUNECOS = 32;
const FIJO = 0x0001ffff; // muros, postes y aparcados: no estorban a quien anda (ver GRUPO_ANDA en muneco.js)

// cerca(x, z) devuelve los bloques cargados alrededor, con sus objetos fijos (arboles, farolas) y coches aparcados
// altura(x, z, ya): la del suelo tal como se dibuja (aceras, puentes); sin ella, la del terreno
export function creaMotor(R, M, cerca = () => [], altura = null) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const coches = new Set(), munecos = new Set(), piezas = new Set(), uniones = new Set(), muros = new Map(), fijos = new Map();
  let cuenta = 0;
  const cache = new Map(); // la altura dibujada consulta las calles: se guarda por casillas de medio metro
  const suelo = (x, z, ya) => {
    if (altura) {
      const t = M.puente?.(x, z);
      if (t != null) return altura(x, z, ya);
      const k = Math.round(x * 2) * 100003 + Math.round(z * 2);
      let y = cache.get(k);
      if (y === undefined) { if (cache.size > 20000) cache.clear(); cache.set(k, y = altura(x, z, ya)); }
      return y;
    }
    const h = M.H(x, z), t = M.puente?.(x, z, null, null, ya);
    return (t != null && ya > t - 1.6 ? t : h) + .06;
  };
  // una caja fina por cada fachada a menos de 22 m de algo que se mueve
  function alza(x, z) {
    const B = M.bld, cx = Math.floor((x - M.X0) / 256), cz = Math.floor((z - M.Z0) / 256);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of M.cB.get(key(cx + i, cz + j)) || []) {
      const a = B.off[b], n = B.off[b + 1];
      if (Math.abs(B.xy[2 * a] - x) > 80 || Math.abs(B.xy[2 * a + 1] - z) > 80) continue;
      for (let k = a, q = n - 1; k < n; q = k++) {
        const id = b * 4096 + k - a;
        if (muros.has(id)) continue;
        const x0 = B.xy[2 * q], z0 = B.xy[2 * q + 1], x1 = B.xy[2 * k], z1 = B.xy[2 * k + 1], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, medio = Math.hypot(x1 - x0, z1 - z0) / 2;
        if (Math.hypot(mx - x, mz - z) > 22 + medio || medio < .15) continue;
        const h = Math.atan2(x1 - x0, z1 - z0);
        muros.set(id, { mx, mz, medio, col: world.createCollider(R.ColliderDesc.cuboid(.15, 3, medio).setTranslation(mx, M.H(mx, mz) + 2.5, mz).setRotation({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) }).setFriction(.3).setCollisionGroups(FIJO)) });
      }
    }
  }
  // troncos, farolas y bancos como cilindros; coches aparcados (y los dejados) como cajas
  function obstaculos(sitios, sueltos = []) {
    const vistos = new Set();
    const pon = (id, crea) => { vistos.add(id); if (!fijos.has(id)) fijos.set(id, world.createCollider(crea().setCollisionGroups(FIJO))); };
    const coche = c => {
      const [, ax, ay, az] = VEHICULOS[c.type] || VEHICULOS.sedan;
      pon(`c${c.x.toFixed(1)}:${c.z.toFixed(1)}`, () => R.ColliderDesc.cuboid(ax, ay, az).setTranslation(c.x, M.H(c.x, c.z) + ay, c.z).setRotation({ x: 0, y: Math.sin(c.h / 2), z: 0, w: Math.cos(c.h / 2) }).setFriction(.4));
    };
    for (const s of sitios) {
      for (const ch of cerca(s.x, s.z)) {
        for (const [x, z, r] of ch.solids) if (Math.hypot(x - s.x, z - s.z) < 18) pon(`s${x.toFixed(1)}:${z.toFixed(1)}`, () => R.ColliderDesc.cylinder(1.2, r).setTranslation(x, M.H(x, z) + 1.2, z));
        if (ch.cercas) for (const w of ch.cercas.cerca(s.x, s.z, 12)) { const mx = (w.ax + w.bx) / 2, mz = (w.az + w.bz) / 2; if (!w.firme && ch.pasa?.(mx, mz)) continue; const a = Math.atan2(w.bx - w.ax, w.bz - w.az); pon(`v${w.ax.toFixed(1)}:${w.az.toFixed(1)}:${w.bx.toFixed(1)}:${w.y.toFixed(1)}`, () => R.ColliderDesc.cuboid(Math.max(.08, w.w), w.h / 2 + .2, w.l / 2).setTranslation(mx, w.y + w.h / 2 - .1, mz).setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }).setFriction(.25)); }
        for (const c of ch.parked) if (Math.hypot(c.x - s.x, c.z - s.z) < 18 && VEHICULOS[c.type]) coche(c);
      }
      for (const c of sueltos) if (!c.fis && VEHICULOS[c.type] && Math.hypot(c.x - s.x, c.z - s.z) < 18) coche(c);
    }
    for (const [id, col] of fijos) if (!vistos.has(id)) { world.removeCollider(col, false); fijos.delete(id); }
  }
  function limpia(sitios) {
    for (const [id, m] of muros) if (!sitios.some(s => Math.hypot(m.mx - s.x, m.mz - s.z) < 40 + m.medio)) { world.removeCollider(m.col, false); muros.delete(id); }
  }
  return {
    world, suelo, CERCA, conduce,
    admite: tipo => !!(VEHICULOS[tipo] || MOTOS[tipo] || BARCOS[tipo] || AVIONES[tipo]),
    coche(tipo, x, z, h, v = 0, ya) {
      const bajo = suelo(x, z, ya ?? M.H(x, z)), y = AVIONES[tipo] && ya > bajo + .5 ? ya : bajo; // un avion puede empezar en el aire
      const crea = MOTOS[tipo] ? creaMoto : BARCOS[tipo] ? creaBarco : AVIONES[tipo] ? creaAvion : creaCoche;
      const c = crea(R, world, { tipo, x, z, h, v, y, suelo });
      coches.add(c); alza(x, z); obstaculos([...coches].map(q => q.cuerpo.translation())); return c;
    },
    quitaCoche(c) { if (coches.delete(c)) c.quita(); },
    libres: () => ({ coches: MAX_COCHES - coches.size, munecos: MAX_MUNECOS - munecos.size }),
    muneco(o) {
      const m = creaMuneco(R, world, { ...o, y: suelo(o.x, o.z, o.y ?? M.H(o.x, o.z)) });
      munecos.add(m); if (!o.guia) alza(o.x, o.z); return m;
    },
    quitaMuneco(m) { if (munecos.delete(m)) { for (const u of uniones) if (Object.values(m.cuerpos).some(b => b === u.a || b === u.b)) uniones.delete(u); m.quita(); } },
    // sujeta una parte de un cuerpo a otra con una cuerda corta: una mano que agarra
    une(a, b, pa, pb, largo = .12) { const A = { x: pa[0], y: pa[1], z: pa[2] }, B = { x: pb[0], y: pb[1], z: pb[2] }, d = R.JointData.rope ? R.JointData.rope(largo, A, B) : R.JointData.spherical(A, B), j = world.createImpulseJoint(d, a, b, true); j.setContactsEnabled?.(false); const u = { j, a, b }; uniones.add(u); return u; },
    separa(u) { if (uniones.delete(u)) world.removeImpulseJoint(u.j, true); },
    // pieza suelta (una puerta arrancada): caja con masa que choca con muros y coches, y con el suelo por sus esquinas
    pieza({ x, y, z, q, medio, masa, vel, giro }) {
      const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(q).setLinvel(vel.x, vel.y, vel.z).setAngvel(giro).setLinearDamping(.1).setAngularDamping(.5));
      world.createCollider(R.ColliderDesc.cuboid(...medio.map(v => Math.max(.04, v))).setMass(masa).setFriction(.6).setRestitution(.2).setCollisionGroups(FIJO), b); b.medio = medio; b.masa_ = masa; piezas.add(b); return b;
    },
    quitaPieza(b) { if (piezas.delete(b)) world.removeRigidBody(b); },
    paso(dt, sueltos) {
      if (!coches.size && !munecos.size && !piezas.size) return;
      for (const b of piezas) { if (b.isSleeping()) continue; const c = b.translation(), q = b.rotation(), lin = b.linvel(), w = b.angvel(), piso = suelo(c.x, c.z, c.y), [mx, my, mz] = b.medio, k = b.masa_ / 4; if (c.y - piso > mx + my + mz) continue;
        for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) { const r = rota(q, { x: i * mx, y: j * my, z: l * mz }), h = piso - c.y - r.y; if (h <= 0) continue; const vx = lin.x + w.y * r.z - w.z * r.y, vy = lin.y + w.z * r.x - w.x * r.z, vz = lin.z + w.x * r.y - w.y * r.x; b.applyImpulseAtPoint({ x: -vx * k * 4 * dt, y: Math.max(0, (h * 260 - vy * 14) * k * dt), z: -vz * k * 4 * dt }, { x: c.x + r.x, y: c.y + r.y, z: c.z + r.z }, true); } }
      if (cuenta++ % 15 === 0) {
        const sitios = [...[...coches].map(c => c.cuerpo.translation()), ...[...munecos].filter(m => !m.guiado).map(m => m.posicion())];
        for (const s of sitios) alza(s.x, s.z);
        limpia(sitios); obstaculos(sitios, sueltos);
      }
      world.timestep = dt;
      // en el agua todo flota o se hunde segun lo que pesa: los cuerpos quedan a flor de agua, los coches y las puertas se van al fondo
      const moja = (b, flota, freno) => { const c = b.translation(); if (c.y > 1.2 || M.H(c.x, c.z) > -.25) return; const h = MAR.y(c.x, c.z) - c.y; if (h < -.1) return; const v = b.linvel(), k = b.mass(), e = Math.min(1, (h + .1) / .35), w = b.angvel(); b.applyImpulse({ x: -v.x * k * freno * e * dt, y: (9.81 * flota * e - v.y * freno * 1.6 * e) * k * dt, z: -v.z * k * freno * e * dt }, true); b.setAngvel({ x: w.x * (1 - e * dt * 2), y: w.y * (1 - e * dt * 2), z: w.z * (1 - e * dt * 2) }, true); };
      for (const q of munecos) if (!q.guiado) for (const n in q.cuerpos) moja(q.cuerpos[n], n === 'pecho' || n === 'cabeza' ? 1.35 : 1.02, 2.4);
      for (const b of piezas) moja(b, .55, 2); for (const c of coches) if (c.clase !== 'barco') moja(c.cuerpo, .72, 1.1);
      for (const c of coches) c.fuerzas(dt, suelo);
      for (const m of munecos) m.paso(dt, suelo);
      world.step();
    },
    get cuantos() { return { coches: coches.size, munecos: munecos.size, muros: muros.size, fijos: fijos.size }; },
  };
}
