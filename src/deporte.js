import { azar } from './core/semilla.js';
// Partidos: futbol y baloncesto en las pistas que marca el mapa, y voley en la playa. Pelota con bote, dos equipos
// que la buscan, goles y canastas. El jugador puede meterse: tocando la pelota la golpea hacia donde mira.
import * as THREE from 'three';
import { stride } from './people.js';
import { angDiff } from './angulo.js';

const rnd = () => azar.flujo('deporte')();

// las mismas medidas con las que se pinta la pista (calle.js)
function medidas(pts) {
  const P = pts.map(p => Array.isArray(p) ? p : [p.x, p.y]); let L = 0, a = 0;
  for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
  const ca = Math.cos(a), sa = Math.sin(a), U = P.map(p => p[0] * ca + p[1] * sa), V = P.map(p => p[1] * ca - p[0] * sa), u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V);
  let l = u1 - u0, w = v1 - v0, ux = ca, uz = sa;
  if (w > l) { [l, w] = [w, l]; ux = -sa; uz = ca; }
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  const tipo = l >= 40 ? 'futbol' : (l >= 14 && w >= 7) ? 'basket' : null;
  return { tipo, x: cu * ca - cv * sa, z: cu * sa + cv * ca, ux, uz, l, w };
}

export function creaDeporte(scene, M, sim) {
  const juegos = new Map(); // pista -> partido
  const geo = new THREE.SphereGeometry(1, 12, 10);
  const BALON = { futbol: [.12, '#f4f4f0'], basket: [.13, '#d8641e'], voley: [.12, '#f2d21f'] };
  let pistas = null, revisa = 0;

  // las pistas son los poligonos de tipo 7 del mapa, los mismos que se pintan
  function todas() {
    const P = M.pol, L = [];
    for (let i = 0; i < P.N; i++) {
      if (P.a[i] !== 7) continue; const pts = []; for (let k = P.off[i]; k < P.off[i + 1]; k++) pts.push([P.xy[2 * k], P.xy[2 * k + 1]]);
      const m = medidas(pts); if (m.tipo) L.push(m);
    }
    return L;
  }

  function monta(q) {
    const n = q.tipo === 'futbol' ? Math.max(3, Math.min(7, Math.round(q.l / 14))) : q.tipo === 'voley' ? 2 : 2 + (rnd() * 2 | 0);
    const [r, color] = BALON[q.tipo], balon = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); balon.scale.setScalar(r); balon.castShadow = true; scene.add(balon);
    const G = { q, r, balon, b: { u: rnd() < .5 ? 1.2 : -1.2, v: 0, y: 1, du: 0, dv: 0, dy: 0 }, gente: [], goles: [0, 0], toque: 0 };
    for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) {
      const lado = e ? 1 : -1, u = lado * q.l * (.12 + .3 * (i % 3) / 3), v = q.w * .7 * ((i + .5) / n - .5);
      G.gente.push({ e, i, base: [u, v], u, v, h: 0, phase: rnd() * 9, vel: 0, look: rnd() * 9999 | 0, portero: q.tipo === 'futbol' && i === 0 && n >= 4 });
    }
    return G;
  }
  const mundo = (q, u, v) => [q.x + q.ux * u - q.uz * v, q.z + q.uz * u + q.ux * v];
  const local = (q, x, z) => [(x - q.x) * q.ux + (z - q.z) * q.uz, (z - q.z) * q.ux - (x - q.x) * q.uz];
  const lanza = (b, u, v, y, vel) => { // hacia (u, v, y) con esa velocidad horizontal
    const du = u - b.u, dv = v - b.v, d = Math.hypot(du, dv) || .1, T = d / vel; b.du = du / T; b.dv = dv / T; b.dy = (y - b.y) / T + 4.9 * T;
  };

  function juega(G, dt, p) {
    const { q, b } = G, gol = q.l / 2 - (q.tipo === 'basket' ? 1.6 : q.tipo === 'voley' ? 2 : .4), futbol = q.tipo === 'futbol', voley = q.tipo === 'voley';
    // pelota
    b.dy -= 9.8 * dt; b.u += b.du * dt; b.v += b.dv * dt; b.y += b.dy * dt;
    if (b.y < G.r) { b.y = G.r; if (voley) { b.du *= .5; b.dv *= .5; } b.dy = Math.abs(b.dy) > 1.2 ? -b.dy * .62 : 0; const f = Math.max(0, 1 - dt * (futbol ? .9 : 1.8)); b.du *= f; b.dv *= f; }
    const bandaU = q.l / 2, bandaV = q.w / 2;
    if (Math.abs(b.v) > bandaV) { b.v = Math.sign(b.v) * bandaV; b.dv *= -.6; }
    if (Math.abs(b.u) > bandaU) {
      if (futbol && Math.abs(b.v) < 3.66 && b.y < 2.44) {
        G.goles[b.u > 0 ? 0 : 1]++; G.fiesta = 2.6;
        if (G.jugT > 0) { sim.avisa?.(`¡GOL! (${G.goles[0]}-${G.goles[1]})`); G.jugT = 0; }
        b.u = (b.u > 0 ? 1 : -1) * 2; b.v = b.du = b.dv = 0; b.y = 1;
      } // saca quien ha encajado
      else { b.u = Math.sign(b.u) * bandaU; b.du *= -.6; }
    }
    if (G.fiesta > 0) G.fiesta -= dt;
    if (G.jugT > 0) G.jugT -= dt;
    G.toque -= dt;
    // quien esta mas cerca de la pelota en cada equipo va a por ella; los demas guardan su sitio
    const cerca = [null, null]; for (const j of G.gente) { if (j.portero) continue; const d = Math.hypot(j.u - b.u, j.v - b.v); if (!cerca[j.e] || d < cerca[j.e].d) cerca[j.e] = { j, d }; }
    // quien toca primero cambia de un fotograma a otro, para no favorecer a un equipo
    const orden = rnd() < .5 ? G.gente : [...G.gente].reverse();
    for (const j of orden) {
      const lado = j.e ? 1 : -1, voy = cerca[j.e]?.j === j && (!voley || b.u * lado > 0);
      let tu = j.base[0] + b.u * (voley ? 0 : .45), tv = j.base[1] + b.v * (voley ? .2 : .35), top = 2.2;
      if (voy) { tu = b.u + b.du * .25; tv = b.v + b.dv * .25; top = futbol ? 4.6 : 3.6; }
      if (j.portero) { tu = lado * (q.l / 2 - 1); tv = Math.max(-3, Math.min(3, b.v)); top = 3; }
      if (voley) tu = lado * Math.max(.4, Math.abs(tu));
      tu = Math.max(-q.l / 2, Math.min(q.l / 2, tu)); tv = Math.max(-q.w / 2, Math.min(q.w / 2, tv));
      const du = tu - j.u, dv = tv - j.v, d = Math.hypot(du, dv), vel = d > .25 ? Math.min(top, d * 2.5) : 0;
      if (vel) { j.u += du / d * vel * dt; j.v += dv / d * vel * dt; }
      j.vel = vel; j.phase += vel * dt * stride(vel);
      const mu = vel > .3 ? du : b.u - j.u, mv = vel > .3 ? dv : b.v - j.v, [ax, az] = mundo(q, mu, mv), [ox, oz] = mundo(q, 0, 0);
      j.h += angDiff(Math.atan2(ax - ox, az - oz), j.h) * Math.min(1, dt * 8);
      // toque
      if (G.toque <= 0 && Math.hypot(j.u - b.u, j.v - b.v) < (j.portero ? 1.3 : .75) && b.y < (voley || j.portero ? 2.4 : 1.7)) {
        G.toque = .35; const meta = -lado * (q.l / 2), pase = G.gente.filter(o => o.e === j.e && o !== j && !o.portero)[rnd() * 3 | 0];
        const lejos = Math.abs(meta - j.u);
        if (voley) { b.y = Math.max(b.y, 1.2); lanza(b, -lado * (1 + rnd() * (q.l / 2 - 1.5)), (rnd() - .5) * q.w * .8, .2, 4.5 + rnd() * 2); b.dy = Math.max(b.dy, 5.5); }
        else if (lejos < (futbol ? q.l * .3 : 7) || !pase) {
          if (futbol) lanza(b, meta * 1.04, (rnd() - .5) * 9, .4 + rnd() * 1.5, 14 + rnd() * 6);
          else { const fallo = rnd() < .5 ? .9 : .12; b.y = 1.9; lanza(b, -lado * gol + (rnd() - .5) * fallo, (rnd() - .5) * fallo, 3.05, 6); if (fallo < .5) G.goles[j.e ? 1 : 0]++; }
        } else { b.y = Math.max(b.y, futbol ? .3 : 1.1); lanza(b, pase.u + (rnd() - .5) * 2, pase.v + (rnd() - .5) * 2, futbol ? .2 : 1.1, futbol ? 9 : 7); }
      }
    }
    // el jugador: si toca la pelota, sale hacia donde mira
    if (p.mode === 'foot') {
      const [pu, pv] = local(q, p.x, p.z);
      if (Math.hypot(pu - b.u, pv - b.v) < .8 && b.y < 2 && G.toque <= 0) {
        G.toque = .3; G.jugT = 4.5;
        const [u1, v1] = local(q, p.x + Math.sin(p.h) * 9, p.z + Math.cos(p.h) * 9), fuerte = Math.min(16, 6 + Math.abs(p.v) * 2.2);
        if (!futbol && !voley && Math.hypot(u1 - Math.sign(u1) * gol, v1) < 8 && Math.abs(pu - Math.sign(u1) * gol) < 9) {
          b.y = 1.9; lanza(b, Math.sign(u1) * gol, 0, 3.05, 6);
          G.goles[u1 > 0 ? 0 : 1]++; G.fiesta = 2; sim.avisa?.(`¡CANASTA! (${G.goles[0]}-${G.goles[1]})`); G.jugT = 0;
        } else lanza(b, u1, v1, futbol ? .5 : 1, fuerte);
      }
    }
    const [x, z] = mundo(q, b.u, b.v); G.balon.position.set(x, M.H(x, z) + b.y + .1, z); G.balon.rotation.x += Math.hypot(b.du, b.dv) * dt / G.r;
  }

  return {
    juegos, pistas: () => pistas || (pistas = todas()),
    // q: {tipo:'voley', x, z, ux, uz, l, w} para pistas improvisadas en la playa
    extra: [],
    paso(dt, p) {
      if ((revisa -= dt) < 0) {
        revisa = 2; pistas || (pistas = todas());
        const h = sim.hora ?? 13, hora = h >= 8.5 && h < 23;
        const vivas = [...(pistas || []), ...this.extra].filter(q => hora && (q.tipo !== 'voley' || h < 20.5) && Math.hypot(q.x - p.x, q.z - p.z) < 185).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 4);
        for (const q of vivas) if (!juegos.has(q)) juegos.set(q, monta(q));
        for (const [q, G] of juegos) if (!vivas.includes(q)) { scene.remove(G.balon); juegos.delete(q); }
      }
      for (const G of juegos.values()) juega(G, Math.min(dt, .05), p);
    },
    dibuja(C) {
      for (const G of juegos.values()) for (const j of G.gente) { const [x, z] = mundo(G.q, j.u, j.v); sim.cuerpoDe(j, C, x, z, j.h, j.look, { y: M.H(x, z) + .1, modo: G.fiesta > 0 ? 'celebra' : 'anda', v: j.vel, beach: G.q.tipo === 'voley' ? 1 : 0 }); }
    },
  };
}
