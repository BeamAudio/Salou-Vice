// Subir y bajar de los vehiculos: se anda hasta la puerta de la plaza, se abre, se entra y se cierra. Tambien lleva quien va
// sentado en cada coche (tu, otros jugadores, sus pasajeros y los conductores del trafico cercano).
import { PLAZAS, MEDIDA, DURA, claseQ, objetivos, creaPosado } from './fisica/subirse.js';
import { ponPuerta } from './flota.js';
import { mulq, qy } from './fisica/mat.js';
let cuenta = 0;
import { stride } from './people.js';

const loc = (v, x, z) => { const c = Math.cos(v.h), s = Math.sin(v.h); return [v.x + c * x + s * z, v.z - s * x + c * z]; };
const alReves = (v, X, Z) => { const c = Math.cos(v.h), s = Math.sin(v.h), dx = X - v.x, dz = Z - v.z; return [dx * c - dz * s, dx * s + dz * c]; };
const girar = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function creaSubida(sim) {
  const p = sim.p, cuerpos = new Map(), ajenos = sim.ajenos = new Map(); // id -> { q, mesh }: coches de otros jugadores
  let s = null; // { v, plaza, tipo, dir, u, anda, t, alAbrir, alFin }
  const movidas = new Map();
  const posado = k => { let c = cuerpos.get(k); if (!c) { if (cuerpos.size > 260) cuerpos.clear(); cuerpos.set(k, c = creaPosado()); } return c; };

  function empieza({ v, plaza = 0, tipo, color, ruedas, alAbrir, alFin, dir = 1 }) {
    if (!PLAZAS[tipo]) return false; s = { v, plaza, tipo, color, ruedas, alAbrir, alFin, dir, u: dir > 0 ? 0 : 1, anda: dir > 0 && !PLAZAS[tipo].barco, t: 0, desde: null }; if (PLAZAS[tipo].barco) { const [lx, lz] = alReves(v, p.x, p.z); s.desde = [lx, Math.max(0, p.y - (v.mesh?.position.y ?? v.y ?? 0)), lz]; } p.subida = s; p.sv = 0; return true;
  }
  function corta() { if (!s) return; if (s.v.mesh) ponPuerta(s.v.mesh, s.tipo, s.color, PLAZAS[s.tipo].plazas[s.plaza][3], 0, s.ruedas); s = null; p.subida = null; }

  // hacia la puerta, rodeando el coche si esta del otro lado
  function anda(dt, rapido) {
    const v = s.v, o = objetivos(s.tipo, s.plaza, 0), [W, L] = MEDIDA[s.tipo], [lx, lz] = alReves(v, p.x, p.z), [mx, , mz] = o.cad, lado = Math.sign(mx) || 1; let tx = mx, tz = mz;
    const A = W + .42, E = L + .5; if (lx * lado < W * .9) { const punta = lz >= 0 ? E : -E; if (Math.abs(lz) < E - .12) { tx = Math.sign(lx) * Math.max(A, Math.abs(lx)); tz = punta; } else { tx = lado * A; tz = Math.sign(lz) * Math.max(E - .1, Math.abs(lz)); } }
    const [X, Z] = loc(v, tx, tz), dx = X - p.x, dz = Z - p.z, d = Math.hypot(dx, dz), vel = (rapido ? 4.6 : 2.9) + (v.id !== undefined ? Math.min(4, Math.abs(v.v || 0) * 1.15) : 0); s.t += dt;
    if (tx === mx && tz === mz && d < .1 || s.t > 5) { s.anda = false; p.v = 0; return; }
    const k = Math.min(1, vel * dt / (d || 1)); p.x += dx * k; p.z += dz * k; p.h = girar(p.h, Math.atan2(dx, dz), Math.min(1, dt * 12)); p.v = vel; p.phase += vel * dt * stride(vel); p.y = sim.W.groundY(p.x, p.z, p.h, p.y); p.vy = 0;
  }
  return {
    empieza, corta, get activa() { return s; },
    // un paso de la maniobra; devuelve true mientras dura
    paso(dt, mando) {
      if (!s) return false; const v = s.v, rapido = !!mando?.run;
      const invitado = v.id !== undefined, tope = !invitado ? 2.5 : s.anda ? 5 : 14; // al coche de un amigo se puede subir en marcha si va despacio; con el pie dentro ya no te quedas en tierra
      if (p.down || p.derribado > 0 || Math.abs(v.v || 0) > tope || v.ido) { corta(); return false; }
      if (s.anda) { anda(dt, rapido); if (mando?.y < -.5 && s.t > .25) corta(); return true; } // hacia atras: se lo piensa mejor
      const antes = s.u; s.u = Math.max(0, Math.min(1, s.u + s.dir * dt / DURA(s.tipo) * (rapido ? 1.5 : 1)));
      if (s.dir > 0 && antes < .34 && s.u >= .34) { s.alAbrir?.(); s.alAbrir = null; }
      const o = objetivos(s.tipo, s.plaza, s.u, 0, s.desde); s.o = o; const [X, Z] = loc(v, o.cad[0], o.cad[2]); p.x = X; p.z = Z; p.v = 0; p.vy = 0; p.h = girar(p.h, v.h + o.yaw, Math.min(1, dt * 10)); p.y = (v.y ?? sim.M.H(v.x, v.z));
      if (v.mesh) ponPuerta(v.mesh, s.tipo, s.color, PLAZAS[s.tipo].plazas[s.plaza][3], o.puerta, s.ruedas);
      if (s.dir > 0 ? s.u >= 1 : s.u <= 0) { const q = s; corta(); p.h = q.dir > 0 ? v.h : v.h + o.yaw + (q.desde ? Math.PI : 0); if (q.dir < 0) { if (q.desde) { const [X, Z] = loc(v, q.desde[0], q.desde[2]); p.x = X; p.z = Z; } p.y = sim.W.groundY(p.x, p.z); } q.alFin?.(); return false; }
      return true;
    },
    // en dos ruedas: agarrado al manillar; en bici pedalea con lo que avanza la rueda, y en patinete va de pie
    jinete(C, clave, { x, y, z, h, roll = 0, rodado = 0 }, tipo, look, estilo = null) {
      const c = posado('j' + (typeof clave === 'object' ? (clave.idJ ||= ++cuenta) : clave)); let o; if (tipo === 'patin') o = { cad: [0, 1.1, -.1], yaw: 0, inclina: .08, ladeo: 0, pies: [[.06, .28, .14], [-.06, .28, -.14]], manos: [[.24, 1.12, .34], [-.24, 1.12, .34]] };
      else { o = objetivos(tipo, 0, 1); if (tipo === 'bici') { const a = rodado / 4.6 * Math.PI * 2; o.pies.forEach((q, i) => { const k = a + i * Math.PI; q[1] += .17 * Math.cos(k); q[2] += .17 * Math.sin(k); }); } }
      const r = { x: 0, y: 0, z: Math.sin(roll / 2), w: Math.cos(roll / 2) }; c.posa(o, { x, y, z, h, q: roll ? mulq(qy(h), r) : null }); C.muneco(c, look, 0, estilo, { casco: tipo === 'moto' || tipo === 'vespa' });
    },
    // alguien en su plaza (u = 1) o a medio subir, dibujado en el coche v
    dibuja(C, clave, v, tipo, plaza, look, { u = 1, estilo = null, giro = 0, mira = 0, sinCabeza = false, tiron = null, desde = null } = {}) {
      if (!PLAZAS[tipo]?.plazas[plaza]) return; const c = posado(clave), m = v.mesh, o = m ? m.position : v, h = m ? m.rotation.y : v.h;
      const O = objetivos(tipo, plaza, u, giro, desde); // los acelerones y las curvas los nota el propio cuerpo (ligero.js)
      c.posa(O, { x: o.x, y: o.y ?? 0, z: o.z, h, q: m && (m.rotation.x || m.rotation.z) ? m.quaternion : null, mira, respira: Math.sin((sim.reloj || 0) * 1.7 + plaza) * .004 }); C.muneco(c, look, 0, estilo, sinCabeza ? { sinCabeza } : tipo === 'moto' || tipo === 'vespa' ? { casco: true } : null);
    },
    // donde tiene los ojos quien esta subiendo (para la camara en primera persona)
    vista() { if (!s?.o) return null; const c = posado('yo'); c.posa(s.o, { x: s.v.x, y: s.v.y ?? p.y, z: s.v.z, h: s.v.h }); const q = c.cuerpos.cabeza.p; return [q.x, q.y + .06, q.z]; },
    // puertas que mueven los demas jugadores: se abren con su avance y se cierran cuando acaban
    puertasAjenas() {
      const ya = new Set(); for (const [id, { q, mesh }] of ajenos) { if (q.sb === undefined) continue; const [de, plaza] = q.pa || [id, 0], a = de === sim.miId ? p.veh && { mesh: p.veh.mesh, tipo: p.veh.kind === 'boat' ? 'b_' + p.veh.type : p.veh.type, color: p.veh.color, ruedas: false } : (o => o?.mesh && { mesh: o.mesh, tipo: claseQ(o.q), color: o.q.vc })(ajenos.get(de)), P = a && PLAZAS[a.tipo]?.plazas[plaza]; if (!P || P[3] < 0) continue;
        const k = P[3]; ponPuerta(a.mesh, a.tipo, a.color, k, objetivos(a.tipo, plaza, q.sb).puerta, a.ruedas); ya.add(id); movidas.set(id, { ...a, k }); }
      for (const [id, a] of movidas) if (!ya.has(id)) { ponPuerta(a.mesh, a.tipo, a.color, a.k, 0, a.ruedas); movidas.delete(id); }
    },
    // plazas ocupadas del coche de un jugador: la suya y las de sus pasajeros
    ocupadas(id) { const O = new Set([0]); for (const { q } of ajenos.values()) if (q.pa?.[0] === id) O.add(q.pa[1]); if (p.va?.id === id) O.add(p.va.plaza); return O; },
    // la plaza libre cuya puerta pilla mas cerca
    plazaLibre(id, v, tipo) { const O = this.ocupadas(id); let m = -1, md = 1e9; PLAZAS[tipo]?.plazas.forEach((_, k) => { if (O.has(k)) return; const o = objetivos(tipo, k, 0), [X, Z] = loc(v, o.cad[0], o.cad[2]), d = Math.hypot(X - p.x, Z - p.z) + (k === 1 ? -1.6 : k * .01); // delante, si esta libre
      if (d < md) { md = d; m = k; } }); return m; },
    loc,
  };
}
