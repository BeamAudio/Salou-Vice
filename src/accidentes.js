// Los coches del trafico tambien chocan entre si: no se atraviesan. Un toque lento se resuelve dando marcha atras; a mas
// velocidad hay accidente de verdad (con sus cuerpos fisicos): los conductores se bajan, discuten y, al acabar, se van.
import { MEDIDA } from './fisica/subirse.js';
import { stride } from './people.js';
import { azar } from './core/semilla.js';
const rnd = () => azar.flujo('accidentes')();
const medio = t => MEDIDA[t] || (t === 'bus' ? [1.28, 6] : t === 'patin' ? [.25, .6] : [.95, 2.25]);
// dos cajas giradas en planta: cuanto se pisan y hacia donde hay que apartar a la segunda; null si no se tocan
export function solapa(a, b, holgura = 0) {
  const dx = b.x - a.x, dz = b.z - a.z, [aw, al] = medio(a.type), [bw, bl] = medio(b.type); if (Math.hypot(dx, dz) > Math.hypot(aw, al) + Math.hypot(bw, bl) + holgura) return null;
  const ejes = [[Math.cos(a.h), -Math.sin(a.h)], [Math.sin(a.h), Math.cos(a.h)], [Math.cos(b.h), -Math.sin(b.h)], [Math.sin(b.h), Math.cos(b.h)]]; let m = Infinity, n = null;
  for (const [x, z] of ejes) { const ra = aw * Math.abs(ejes[0][0] * x + ejes[0][1] * z) + al * Math.abs(ejes[1][0] * x + ejes[1][1] * z), rb = bw * Math.abs(ejes[2][0] * x + ejes[2][1] * z) + bl * Math.abs(ejes[3][0] * x + ejes[3][1] * z), d = dx * x + dz * z, e = ra + rb + holgura - Math.abs(d); if (e <= 0) return null; if (e < m) { m = e; n = d < 0 ? [-x, -z] : [x, z]; } }
  return { prof: m, n };
}
export function creaAccidentes(sim) {
  const partes = []; let descuido = 30; // accidentes en curso, y segundos hasta el proximo conductor despistado
  const vel = c => [Math.sin(c.h) * c.v, Math.cos(c.h) * c.v];
  function sueltaPeaton(q) {
    if (!q) return;
    q.disputa = null;
    const r = sim.M?.nearRoad?.(q.x, q.z, 30, e => e.cls >= 3 && e.cls !== 10);
    if (r) { Object.assign(q, { ped: true, e: r.e, dir: rnd() < .5 ? 1 : -1, side: 1, v: 1.25 }); q.s = q.dir > 0 ? r.s : r.e.len - r.s; }
    else q.gone = 6;
  }
  function accidente(a, b, rel, n) {
    const F = sim.fis, t = sim.reloj || 0; for (const c of [a, b]) { c.chocado = t + 90; c.averiado = Math.max(c.averiado || 0, 70); c.enAccidente = true; }
    if (F) for (const c of [a, b]) if (!c.fis && F.libres().coches > 1 && F.admite(c.type)) { c.fis = F.coche(c.type, c.x, c.z, c.h, c.v); c.vAntes = null; (sim.cuerpos ||= []).push(c); }
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const f = Math.min(.75, .14 + rel / 20); sim.golpeCoche?.(a, f, n[0], n[1]); sim.golpeCoche?.(b, f, -n[0], -n[1]);
    a.v *= .12; b.v *= .12;
    sim.mente?.pasa?.('choque', mx, mz, false);
    sim.llamaPolicia?.(mx, mz); // la policia acude siempre a ordenar el trafico y tomar parte
    if (f > .26) sim.servicios?.llama?.('ambulancia', a, mx, mz, f > .34);
    if (a.dano >= .95 || b.dano >= .95) sim.servicios?.llama?.('bomberos', a.dano >= .95 ? a : b, mx, mz);
    partes.push({ coches: [a, b], x: mx, z: mz, t: 0, fase: 0, gente: [], dura: 18 + rnd() * 14, pelea: rnd() < .18, herido: f > .38, fuerza: f });
  }
  function baja(c) { const s = Math.cos(c.h), k = -Math.sin(c.h), [w] = medio(c.type), q = { x: c.x + s * (w + .55), z: c.z + k * (w + .55), h: c.h + 1.57, look: c.look, phase: 0, v: 1.3, gone: 0, ped: false, disputa: {} }; c.vacio = true; sim.piezas?.abre?.(c, .75); sim.peds.push(q); return q; }
  const puerta = c => { const [w] = medio(c.type); return [c.x + Math.cos(c.h) * (w + .55), c.z - Math.sin(c.h) * (w + .55)]; };
  function camina(q, x, z, v, dt) { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d < .12) { q.av = 0; return true; } const k = Math.min(1, v * dt / d); q.x += dx * k; q.z += dz * k; q.h += Math.atan2(Math.sin(Math.atan2(dx, dz) - q.h), Math.cos(Math.atan2(dx, dz) - q.h)) * Math.min(1, dt * 9); q.av = v; q.phase += v * dt * stride(v); return false; }
  const mira = (q, o, dt) => { const a = Math.atan2(o.x - q.x, o.z - q.z); q.h += Math.atan2(Math.sin(a - q.h), Math.cos(a - q.h)) * Math.min(1, dt * 7); };
  // rodeando los coches: si la recta al punto de encuentro cruza uno, primero a su esquina
  function rodea(q, x, z, coches) { for (const c of coches) { const [w, l] = medio(c.type), co = Math.cos(c.h), si = Math.sin(c.h), L = (X, Z) => [(X - c.x) * co - (Z - c.z) * si, (X - c.x) * si + (Z - c.z) * co], a = L(q.x, q.z), b = L(x, z); let corta = false; for (let i = 1; i < 12 && !corta; i++) { const u = a[0] + (b[0] - a[0]) * i / 12, v = a[1] + (b[1] - a[1]) * i / 12; corta = Math.abs(u) < w + .2 && Math.abs(v) < l + .2; } if (!corta) continue; const sx = Math.abs(a[0]) < w + .15 ? Math.sign(b[0] || 1) : Math.sign(a[0]), sz = Math.sign(b[1] || 1), ex = Math.abs(a[1]) > l + .2 ? [Math.sign(b[0] || 1) * (w + .5), Math.sign(a[1]) * (l + .5)] : [sx * (w + .5), sz * (l + .5)]; return [c.x + ex[0] * co + ex[1] * si, c.z - ex[0] * si + ex[1] * co]; } return [x, z]; }
  function disputa(P, dt) {
    const [a, b] = P.coches, t0 = P.t; P.t += dt; if (!sim.traffic.includes(a) || !sim.traffic.includes(b)) { for (const q of P.gente) sueltaPeaton(q); return true; } for (const c of P.coches) if (c.averiado < 30) c.averiado = 30;
    if (P.fase === 0) {
      if (P.t < 1.3) return false;
      P.gente = P.coches.map(c => c.vacio || c.type === 'bus' ? null : baja(c));
      if (P.herido && P.gente[0]) {
        const vic = P.gente[0];
        vic.down = true; vic.gone = 0; vic.herido = true; vic.herida = Math.min(1, P.fuerza || .55);
        vic.golpe = { x: Math.cos(a.h) * 2.2, z: -Math.sin(a.h) * 2.2, parte: 'pecho', fuerte: (P.fuerza || 0) > .55 };
        sim.servicios?.llama?.('ambulancia', vic, vic.x, vic.z, true);
      }
      P.fase = 1; P.t = 0; if (P.gente.some(q => !q)) P.fase = 2; return false;
    }
    const vivos = P.gente.filter(q => q && sim.peds.includes(q) && !q.down && !(q.susto > 0) && !q.muneco); if (P.fase === 1 && vivos.length < 2) { if (P.gente.some(q => q?.down) && P.t < P.dura + 6) { for (const q of vivos) { q.av = 0; mira(q, P.gente.find(o => o !== q), dt); } return false; } P.fase = 2; P.t = 0; }
    if (P.fase === 1) { // cara a cara junto al golpe, gesticulando por turnos
      const [q, o] = P.gente; if (!P.sitio) { const m = [(q.x + o.x) / 2, (q.z + o.z) / 2], libre = (x, z) => P.coches.every(c => { const dx = x - c.x, dz = z - c.z, u = Math.abs(dx * Math.cos(c.h) - dz * Math.sin(c.h)), v = Math.abs(dx * Math.sin(c.h) + dz * Math.cos(c.h)), [w, l] = medio(c.type); return u > w + .8 || v > l + .8; }); P.sitio = m; for (let r = 0; r < 7 && !libre(...P.sitio); r += .5) for (let k = 0; k < 10; k++) { const s = [m[0] + Math.sin(k * .628) * r, m[1] + Math.cos(k * .628) * r]; if (libre(...s)) { P.sitio = s; break; } } }
      let listos = 0; [q, o].forEach((z, i) => { const sg = i ? .42 : -.42, X = P.sitio[0] + sg, Z = P.sitio[1] + sg * .4; if (Math.hypot(z.x - X, z.z - Z) > .15 && !z.disputa.llego) { const [ax, az] = rodea(z, X, Z, P.coches); camina(z, ax, az, 1.7, dt); z.gesto = .3; } else { z.disputa.llego = true; z.av = 0; listos++; mira(z, i ? q : o, dt); z.gesto = Math.sin(P.t * 1.9 + i * 3.1) > -.2 ? .95 : .25; if (z.mente) z.mente.enfado = .9; } });
      if (listos === 2) { P.habla = (P.habla || 0) - dt; if (P.habla < 0) { P.habla = 2.6 + rnd() * 1.6; P.turno = !P.turno; sim.dice?.(P.turno ? q : o, sim.mente?.frase?.('accidente') || '¿Pero no me has visto?'); } P.cara = (P.cara || 0) + dt; if (P.pelea && P.cara > 7) { P.pelea = false; const k = Math.atan2(o.x - q.x, o.z - q.z); o.down = true; o.gone = 0; o.golpe = { x: Math.sin(k) * 3.4, z: Math.cos(k) * 3.4, parte: 'pecho', fuerte: true }; sim.dice?.(q, '¡Toma!'); } }
      if (P.t > P.dura) { P.fase = 2; P.t = 0; } return false;
    }
    // cada uno a su coche y a seguir
    let quedan = 0; P.gente.forEach((q, i) => { if (!q || !sim.peds.includes(q) || q.susto > 0) return; if (q.down || q.muneco) { quedan++; return; } const c = P.coches[i], [x, z] = puerta(c), [ax, az] = rodea(q, x, z, P.coches); q.gesto = 0; if (Math.hypot(q.x - x, q.z - z) > .2) { camina(q, ax, az, 1.5, dt); quedan++; } else { const k = sim.peds.indexOf(q); if (q.cuerpo) { sim.fis?.quitaMuneco(q.cuerpo); sim.cuerpos_ = sim.cuerpos_.filter(o => o !== q); } sim.peds.splice(k, 1); P.gente[i] = null; sim.piezas?.cierra?.(c); arranca(c); } });
    if (!quedan || P.t > 30) { P.gente.forEach(q => sueltaPeaton(q)); P.coches.forEach(c => { if (!c.vacio && c.averiado > 1) arranca(c); }); return true; } return false;
  }
  function arranca(c) { c.vacio = false; c.enAccidente = false; c.averiado = .4; c.chocado = (sim.reloj || 0) + 25; if (c.fis) { sim.fis.quitaCoche(c.fis); c.fis = null; c.sinFisica = (sim.reloj || 0) + 8; } if (c.dano > .6) c.dano = .6; }
  const R = new Map(), rPool = [], L = [];
  const mueveSeguro = (c, dx, dz) => {
    const nx = c.x + dx, nz = c.z + dz;
    if (!sim.M?.inBuilding || sim.M.inBuilding(nx, nz) < 0) { c.x = nx; c.z = nz; }
  };
  return { partes, accidente,
    paso(dt) {
      const p = sim.p, t = sim.reloj || 0;
      L.length = 0;
      for (const c of sim.traffic) if (!c.dead && !c.de && Math.abs(c.x - p.x) < 140 && Math.abs(c.z - p.z) < 140) L.push(c);
      if (L.length > 1) {
        for (const arr of R.values()) { arr.length = 0; rPool.push(arr); }
        R.clear();
        for (const c of L) {
          const k = Math.floor(c.x / 12) * 4099 + Math.floor(c.z / 12);
          let l = R.get(k); if (!l) { l = rPool.length ? rPool.pop() : []; R.set(k, l); }
          l.push(c);
        }
        for (const a of L) {
          const ax0 = Math.floor(a.x / 12), az0 = Math.floor(a.z / 12);
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of R.get((ax0 + i) * 4099 + az0 + j) || []) {
            if (b.id <= a.id || (a.fis && b.fis)) continue;
            const s = solapa(a, b, .06); if (!s) continue;
            const [ax, az] = vel(a), [bx, bz] = vel(b), rel = (ax - bx) * s.n[0] + (az - bz) * s.n[1];
            // separacion solida inmediata: ningun coche atraviesa ni queda metido dentro de otro
            const sep = Math.min(2.2, s.prof);
            if (a.fis && !b.fis) {
              mueveSeguro(b, s.n[0] * sep, s.n[1] * sep);
              if (rel > .5) {
                const m = a.fis.masa || 1300, imp = m * Math.min(5.5, rel * .45);
                a.fis.cuerpo?.applyImpulse?.({ x: -s.n[0] * imp, y: 0, z: -s.n[1] * imp }, true);
              }
            } else if (!a.fis && b.fis) {
              mueveSeguro(a, -s.n[0] * sep, -s.n[1] * sep);
              if (rel > .5) {
                const m = b.fis.masa || 1300, imp = m * Math.min(5.5, rel * .45);
                b.fis.cuerpo?.applyImpulse?.({ x: s.n[0] * imp, y: 0, z: s.n[1] * imp }, true);
              }
            } else {
              mueveSeguro(a, -s.n[0] * sep * .5, -s.n[1] * sep * .5);
              mueveSeguro(b, s.n[0] * sep * .5, s.n[1] * sep * .5);
            }
      if (rel > 4.8 && !(a.chocado > t) && !(b.chocado > t) && partes.length < 2 && t >= (partes._proxT || 0)) {
        partes._proxT = t + 45;
        accidente(a, b, rel, s.n);
        continue;
      }
      if (rel > 3.6) {
        // roce/golpe fuerte sin bloquear otro tramo: intercambio de velocidad y separacion limpia
        const f = Math.min(.42, .06 + rel / 28);
        if (!(a.chocado > t)) { sim.golpeCoche?.(a, f, s.n[0], s.n[1]); a.chocado = t + 6; }
        if (!(b.chocado > t)) { sim.golpeCoche?.(b, f, -s.n[0], -s.n[1]); b.chocado = t + 6; }
        a.v *= .25; b.v *= .25;
        a.averiado = Math.max(a.averiado || 0, 5); b.averiado = Math.max(b.averiado || 0, 5);
        continue;
      }
            // toque lento: se detiene quien empuja de frente sin traspasarse
            const fa = Math.sin(a.h) * s.n[0] + Math.cos(a.h) * s.n[1], fb = -(Math.sin(b.h) * s.n[0] + Math.cos(b.h) * s.n[1]);
            if (fa > .15) a.v = 0; if (fb > .15) b.v = 0;
            const c = fa > fb ? a : b;
            if (!c.fis && !(c.averiado > 0) && Math.max(fa, fb) > .15) {
              const atras = Math.min(c.s, Math.max(dt * .8, sep * .35));
              c.s -= atras; c.rodado = (c.rodado || 0) - atras;
            }
          }
        }
      }
      void descuido;
      for (let i = partes.length - 1; i >= 0; i--) if (disputa(partes[i], dt)) partes.splice(i, 1);
    } };
}
