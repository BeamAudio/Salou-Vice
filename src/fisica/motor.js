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
// opts: { superficie(x, z), mojado(), onGolpe(info) }
export function creaMotor(R, M, cerca = () => [], altura = null, opts = null) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const eventos = R.EventQueue ? new R.EventQueue(true) : null;
  const coches = new Set(), munecos = new Set(), piezas = new Set(), uniones = new Set(), muros = new Map(), fijos = new Map();
  const porHandle = new Map(), aparcadoDe = new Map();
  const superficieFn = opts?.superficie || null, mojadoFn = opts?.mojado || (() => 0), onGolpe = opts?.onGolpe || null;
  let cuenta = 0, ultAct = null;
  const cache = new Map(); // la altura dibujada consulta las calles: se guarda por casillas de medio metro
  const cacheKey = (x, z) => (Math.round(x * 2) + 32768) * 65536 + (Math.round(z * 2) + 32768);
  const suelo = (x, z, ya) => {
    if (altura) {
      const t = M.puente?.(x, z);
      if (t != null) return altura(x, z, ya);
      const k = cacheKey(x, z);
      let y = cache.get(k);
      if (y === undefined) { if (cache.size > 24000) cache.clear(); cache.set(k, y = altura(x, z, ya)); }
      return y;
    }
    const h = M.H(x, z), t = M.puente?.(x, z, null, null, ya);
    return (t != null && ya > t - 1.6 ? t : h) + .06;
  };
  // una caja fina por cada fachada a menos de r m de algo que se mueve
  function alza(x, z, radio = 22, ya = null) {
    const B = M.bld, cx = Math.floor((x - M.X0) / 256), cz = Math.floor((z - M.Z0) / 256);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of M.cB.get(key(cx + i, cz + j)) || []) {
      const a = B.off[b], n = B.off[b + 1];
      if (Math.abs(B.xy[2 * a] - x) > 80 + radio || Math.abs(B.xy[2 * a + 1] - z) > 80 + radio) continue;
      const tope = M.bTop ? M.bTop(b) : 12;
      for (let k = a, q = n - 1; k < n; q = k++) {
        const id = b * 4096 + k - a;
        if (muros.has(id)) continue;
        const x0 = B.xy[2 * q], z0 = B.xy[2 * q + 1], x1 = B.xy[2 * k], z1 = B.xy[2 * k + 1], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, medio = Math.hypot(x1 - x0, z1 - z0) / 2;
        if (Math.hypot(mx - x, mz - z) > radio + medio || medio < .15) continue;
        if (ya !== null && ya > tope + 2) continue; // si se va volando o sobre un viaducto por encima del tejado, no estorba
        const h = Math.atan2(x1 - x0, z1 - z0), yh = M.H(mx, mz), alt = Math.max(3, (tope - yh) * .5);
        muros.set(id, { mx, mz, medio, col: world.createCollider(R.ColliderDesc.cuboid(.15, alt, medio).setTranslation(mx, yh + alt - .3, mz).setRotation({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) }).setFriction(.32).setRestitution(.06).setCollisionGroups(FIJO)) });
      }
    }
  }
  // troncos, farolas y bancos como cilindros; coches aparcados (y los dejados) como cajas con radio adaptado a la velocidad
  function obstaculos(sitios, sueltos = [], radios = null) {
    const vistos = new Set();
    const pon = (id, crea, meta = null) => {
      vistos.add(id);
      if (!fijos.has(id)) {
        const col = world.createCollider(crea().setCollisionGroups(FIJO));
        fijos.set(id, col);
        if (meta) aparcadoDe.set(col.handle, meta);
      }
    };
    const coche = (c, ch = null) => {
      const [, ax, ay, az] = VEHICULOS[c.type] || VEHICULOS.sedan;
      const y = c.y !== undefined ? c.y : M.H(c.x, c.z);
      pon(`c${c.x.toFixed(1)}:${c.z.toFixed(1)}`, () => R.ColliderDesc.cuboid(ax, ay, az).setTranslation(c.x, y + ay, c.z).setRotation({ x: 0, y: Math.sin(c.h / 2), z: 0, w: Math.cos(c.h / 2) }).setFriction(.42).setRestitution(.08), ch ? { ch, parked: c } : null);
    };
    for (let si = 0; si < sitios.length; si++) {
      const s = sitios[si], rad = radios ? radios[si] : 22;
      for (const ch of cerca(s.x, s.z)) {
        for (const [x, z, r] of ch.solids) if (Math.hypot(x - s.x, z - s.z) < rad) pon(`s${x.toFixed(1)}:${z.toFixed(1)}`, () => R.ColliderDesc.cylinder(1.4, r).setTranslation(x, M.H(x, z) + 1.3, z));
        if (ch.cercas) for (const w of ch.cercas.cerca(s.x, s.z, Math.min(26, rad * .8))) { const mx = (w.ax + w.bx) / 2, mz = (w.az + w.bz) / 2; if (!w.firme && ch.pasa?.(mx, mz)) continue; const a = Math.atan2(w.bx - w.ax, w.bz - w.az); pon(`v${w.ax.toFixed(1)}:${w.az.toFixed(1)}:${w.bx.toFixed(1)}:${w.y.toFixed(1)}`, () => R.ColliderDesc.cuboid(Math.max(.08, w.w), w.h / 2 + .2, w.l / 2).setTranslation(mx, w.y + w.h / 2 - .1, mz).setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }).setFriction(.28)); }
        for (const c of ch.parked) if (Math.hypot(c.x - s.x, c.z - s.z) < rad && VEHICULOS[c.type]) coche(c, ch);
      }
      for (const c of sueltos) if (!c.fis && VEHICULOS[c.type] && Math.hypot(c.x - s.x, c.z - s.z) < rad) coche(c);
    }
    for (const [id, col] of fijos) if (!vistos.has(id)) { aparcadoDe.delete(col.handle); world.removeCollider(col, false); fijos.delete(id); }
  }
  function limpia(sitios, radios = null) {
    for (const [id, m] of muros) if (!sitios.some((s, i) => Math.hypot(m.mx - s.x, m.mz - s.z) < (radios ? radios[i] + 22 : 44) + m.medio)) { world.removeCollider(m.col, false); muros.delete(id); }
  }
  // interaccion fisica real entre munecos activos: choques torso/pelvis/cabeza para efecto domino y montoneras sin auto-colision
  function choquesMunecos() {
    if (munecos.size < 2) return;
    const lista = [];
    for (const m of munecos) {
      if (m.guiado || !m.cuerpos?.pelvis) continue;
      lista.push(m);
    }
    if (lista.length < 2) return;
    const pares = [['pelvis', .16], ['pecho', .18], ['cabeza', .13]];
    for (let i = 0; i < lista.length; i++) {
      const a = lista[i], pa = a.cuerpos.pelvis.translation();
      for (let j = i + 1; j < lista.length; j++) {
        const b = lista[j], pb = b.cuerpos.pelvis.translation();
        if (Math.abs(pa.x - pb.x) > 1.3 || Math.abs(pa.z - pb.z) > 1.3) continue;
        for (const [parte, r] of pares) {
          const ba = a.cuerpos[parte], bb = b.cuerpos[parte];
          const ca = ba.translation(), cb = bb.translation();
          const dx = cb.x - ca.x, dy = cb.y - ca.y, dz = cb.z - ca.z;
          const d2 = dx * dx + dy * dy + dz * dz, minD = r * 2;
          if (d2 >= minD * minD || d2 < 1e-6) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, pen = minD - d;
          const va = ba.linvel(), vb = bb.linvel();
          const vn = (vb.x - va.x) * nx + (vb.y - va.y) * ny + (vb.z - va.z) * nz;
          const ma = ba.mass(), mb = bb.mass(), red = ma * mb / (ma + mb);
          // empuje elastico suave + separacion posicional proporcional
          const imp = (vn < 0 ? -vn * 1.15 : 0) * red + pen * 55 * red * (1 / 60);
          const jx = nx * imp, jy = ny * imp * .45, jz = nz * imp;
          ba.applyImpulse({ x: -jx, y: -jy, z: -jz }, true);
          bb.applyImpulse({ x: jx, y: jy, z: jz }, true);
          a.notaContacto?.(Math.abs(vn) * .8);
          b.notaContacto?.(Math.abs(vn) * .8);
        }
      }
    }
  }
  const registraCoche = c => {
    try {
      const n = c.cuerpo.numColliders?.() || 0;
      for (let i = 0; i < n; i++) {
        const col = c.cuerpo.collider(i);
        if (R.ActiveEvents?.CONTACT_FORCE_EVENTS) {
          col.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS);
          col.setContactForceEventThreshold?.((c.masa || 1200) * 18);
        }
        porHandle.set(col.handle, c);
      }
    } catch { /* fallback si el build de Rapier omite eventos */ }
  };
  const liberaCoche = c => {
    for (const [h, v] of porHandle) if (v === c) porHandle.delete(h);
  };
  return {
    world, suelo, CERCA, conduce,
    admite: tipo => !!(VEHICULOS[tipo] || MOTOS[tipo] || BARCOS[tipo] || AVIONES[tipo]),
    coche(tipo, x, z, h, v = 0, ya) {
      const bajo = suelo(x, z, ya ?? M.H(x, z)), y = AVIONES[tipo] && ya > bajo + .5 ? ya : bajo; // un avion puede empezar en el aire
      const crea = MOTOS[tipo] ? creaMoto : BARCOS[tipo] ? creaBarco : AVIONES[tipo] ? creaAvion : creaCoche;
      const c = crea(R, world, { tipo, x, z, h, v, y, suelo, superficie: superficieFn });
      coches.add(c); registraCoche(c);
      const rad = Math.min(48, 22 + Math.abs(v) * .65);
      alza(x, z, rad, AVIONES[tipo] ? y : null); obstaculos([...coches].map(q => q.cuerpo.translation()), [], [...coches].map(() => rad));
      return c;
    },
    quitaCoche(c) { if (coches.delete(c)) { liberaCoche(c); c.quita(); } },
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
      const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(q).setLinvel(vel.x, vel.y, vel.z).setAngvel(giro).setLinearDamping(.14).setAngularDamping(.55));
      world.createCollider(R.ColliderDesc.cuboid(...medio.map(v => Math.max(.04, v))).setMass(masa).setFriction(.65).setRestitution(.18).setCollisionGroups(FIJO), b); b.medio = medio; b.masa_ = masa; piezas.add(b); return b;
    },
    quitaPieza(b) { if (piezas.delete(b)) world.removeRigidBody(b); },
    paso(dt, sueltos) {
      if (!coches.size && !munecos.size && !piezas.size) return;
      for (const b of piezas) { if (b.isSleeping()) continue; const c = b.translation(), q = b.rotation(), lin = b.linvel(), w = b.angvel(), piso = suelo(c.x, c.z, c.y), [mx, my, mz] = b.medio, k = b.masa_ / 4; if (c.y - piso > mx + my + mz) continue;
        for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) { const r = rota(q, { x: i * mx, y: j * my, z: l * mz }), h = piso - c.y - r.y; if (h <= 0) continue; const vx = lin.x + w.y * r.z - w.z * r.y, vy = lin.y + w.z * r.x - w.x * r.z, vz = lin.z + w.x * r.y - w.y * r.x; b.applyImpulseAtPoint({ x: -vx * k * 4.5 * dt, y: Math.max(0, (h * 260 - vy * 15) * k * dt), z: -vz * k * 4.5 * dt }, { x: c.x + r.x, y: c.y + r.y, z: c.z + r.z }, true); } }
      // refresco mas rapido (cada 8 pasos) o inmediato si algun coche se ha movido > 4 m
      let movio = false;
      const cc = [...coches];
      if (!ultAct || cc.length !== ultAct.length) movio = true;
      else for (let i = 0; i < cc.length; i++) { const t = cc[i].cuerpo.translation(); if (Math.hypot(t.x - ultAct[i].x, t.z - ultAct[i].z) > 4) { movio = true; break; } }
      if (movio || cuenta++ % 8 === 0) {
        const sitios = [], radios = [];
        ultAct = [];
        for (const c of cc) {
          const t = c.cuerpo.translation(), lv = c.cuerpo.linvel(), sp = Math.hypot(lv.x, lv.z);
          const rad = Math.min(48, 22 + sp * .65);
          sitios.push(t); radios.push(rad); ultAct.push({ x: t.x, z: t.z });
          alza(t.x, t.z, rad, c.clase === 'avion' ? t.y : null);
        }
        for (const m of munecos) if (!m.guiado) {
          const t = m.posicion(); sitios.push(t); radios.push(18);
          alza(t.x, t.z, 18);
        }
        limpia(sitios, radios); obstaculos(sitios, sueltos, radios);
      }
      world.timestep = dt;
      // en el agua todo flota o se hunde segun lo que pesa: los cuerpos quedan a flor de agua, los coches y las puertas se van al fondo
      const moja = (b, flota, freno) => { const c = b.translation(); if (c.y > 1.2 || M.H(c.x, c.z) > -.25) return; const h = MAR.y(c.x, c.z) - c.y; if (h < -.1) return; const v = b.linvel(), k = b.mass(), e = Math.min(1, (h + .1) / .35), w = b.angvel(); b.applyImpulse({ x: -v.x * k * freno * e * dt, y: (9.81 * flota * e - v.y * freno * 1.6 * e) * k * dt, z: -v.z * k * freno * e * dt }, true); b.setAngvel({ x: w.x * (1 - e * dt * 2), y: w.y * (1 - e * dt * 2), z: w.z * (1 - e * dt * 2) }, true); };
      for (const q of munecos) if (!q.guiado) for (const n in q.cuerpos) moja(q.cuerpos[n], n === 'pecho' || n === 'cabeza' ? 1.35 : 1.02, 2.4);
      for (const b of piezas) moja(b, .55, 2); for (const c of coches) if (c.clase !== 'barco') moja(c.cuerpo, .72, 1.1);
      const hum = mojadoFn() || 0;
      for (const c of coches) c.fuerzas(dt, suelo, superficieFn, hum);
      for (const m of munecos) m.paso(dt, suelo, superficieFn, hum);
      choquesMunecos();
      if (eventos) {
        world.step(eventos);
        eventos.drainContactForceEvents?.(ev => {
          const h1 = ev.collider1(), h2 = ev.collider2(), fMax = ev.maxForceMagnitude();
          const a = porHandle.get(h1), b = porHandle.get(h2);
          if (!a && !b) return;
          const m = a?.masa || b?.masa || 1200, mag = Math.min(1.2, fMax / (m * 160));
          if (mag < .12) return;
          const dir = ev.maxForceDirection?.() || { x: 0, y: 0, z: 0 };
          const pk = aparcadoDe.get(h1) || aparcadoDe.get(h2) || null;
          if (a) a.ultimoGolpe = { mag, t: cuenta, dx: dir.x, dz: dir.z, otro: b || null, parked: pk };
          if (b) b.ultimoGolpe = { mag, t: cuenta, dx: -dir.x, dz: -dir.z, otro: a || null, parked: pk };
          onGolpe?.({ a, b, mag, dx: dir.x, dz: dir.z, parked: pk });
        });
      } else world.step();
    },
    get cuantos() { return { coches: coches.size, munecos: munecos.size, muros: muros.size, fijos: fijos.size }; },
  };
}
