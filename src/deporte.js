import { azar } from './core/semilla.js';
// Partidos: futbol/futsal y baloncesto en las pistas del mapa, y voley en la playa.
// Con porterias y redes, canastas con tablero y aro a 3.05 m, equipaciones de equipo,
// regates/botes, tiros a puerta/canasta reales, bloqueos en red y pausa si llueve fuerte.
import * as THREE from 'three';
import { stride } from './people.js';
import { angDiff } from './angulo.js';
import { CLIMA } from './tiempo.js';

const rnd = () => azar.flujo('deporte')();

// las mismas medidas con las que se pinta la pista (calle.js)
function medidas(pts) {
  const P = pts.map(p => Array.isArray(p) ? p : [p.x, p.y]); let L = 0, a = 0;
  for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
  const ca = Math.cos(a), sa = Math.sin(a), U = P.map(p => p[0] * ca + p[1] * sa), V = P.map(p => p[1] * ca - p[0] * sa), u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V);
  let l = u1 - u0, w = v1 - v0, ux = ca, uz = sa;
  if (w > l) { [l, w] = [w, l]; ux = -sa; uz = ca; }
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  const tipo = l >= 36 ? 'futbol' : (l >= 14 && w >= 7) ? 'basket' : null;
  return { tipo, x: cu * ca - cv * sa, z: cu * sa + cv * ca, ux, uz, l, w };
}

export function creaDeporte(scene, M, sim) {
  const juegos = new Map(); // pista -> partido
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const BALON = { futbol: [.12, '#f4f4f0'], basket: [.13, '#d8641e'], voley: [.12, '#f2d21f'] };
  const KITS = [
    [{ ropa: '#d93829' }, { ropa: '#f0f2f5' }], // rojo vs blanco
    [{ ropa: '#1d428a' }, { ropa: '#e6b422' }], // azulgrana/marino vs oro
  ];
  const KIT_PORT = { ropa: '#58c926' };
  const MAT_BLANCO = new THREE.MeshLambertMaterial({ color: '#f2f4f6' });
  const MAT_GRIS = new THREE.MeshLambertMaterial({ color: '#3b414a' });
  const MAT_ARO = new THREE.MeshLambertMaterial({ color: '#e05318' });
  const MAT_RED = new THREE.MeshBasicMaterial({ color: '#eef2f5', wireframe: true, transparent: true, opacity: .65, side: THREE.DoubleSide });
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

  const mundo = (q, u, v) => [q.x + q.ux * u - q.uz * v, q.z + q.uz * u + q.ux * v];
  const local = (q, x, z) => [(x - q.x) * q.ux + (z - q.z) * q.uz, (z - q.z) * q.ux - (x - q.x) * q.uz];

  // porterias de futbol o canastas de baloncesto colocadas al ras del suelo de la pista
  function creaEquipamiento(q) {
    const grupo = new THREE.Group();
    const y0 = M.H(q.x, q.z) + .06;
    const ang = Math.atan2(q.ux, q.uz);
    grupo.position.set(q.x, y0, q.z);
    grupo.rotation.y = ang;
    const addBox = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.castShadow = true; grupo.add(m); return m;
    };
    if (q.tipo === 'futbol') {
      const gw = Math.min(3.3, q.w * .27), gh = gw > 2.7 ? 2.35 : 2.05, gd = 1.05;
      for (const sd of [-1, 1]) {
        const z = sd * (q.l / 2 - .15), back = z + sd * gd;
        // postes y larguero
        addBox(.10, gh, .10, -gw, gh / 2, z, MAT_BLANCO);
        addBox(.10, gh, .10, gw, gh / 2, z, MAT_BLANCO);
        addBox(gw * 2 + .1, .10, .10, 0, gh, z, MAT_BLANCO);
        // fondo y red
        addBox(.08, gh, .08, -gw, gh / 2, back, MAT_BLANCO);
        addBox(.08, gh, .08, gw, gh / 2, back, MAT_BLANCO);
        const redF = new THREE.Mesh(new THREE.PlaneGeometry(gw * 2, gh), MAT_RED);
        redF.position.set(0, gh / 2, back); grupo.add(redF);
        const redT = new THREE.Mesh(new THREE.PlaneGeometry(gw * 2, gd), MAT_RED);
        redT.rotation.x = Math.PI / 2; redT.position.set(0, gh, z + sd * gd / 2); grupo.add(redT);
        for (const sx of [-1, 1]) {
          const redL = new THREE.Mesh(new THREE.PlaneGeometry(gd, gh), MAT_RED);
          redL.rotation.y = Math.PI / 2; redL.position.set(sx * gw, gh / 2, z + sd * gd / 2); grupo.add(redL);
        }
      }
      return { grupo, gw, gh, hoopU: 0 };
    }
    if (q.tipo === 'basket') {
      const hoopU = q.l / 2 - 1.15;
      for (const sd of [-1, 1]) {
        const zAro = sd * hoopU, zBase = sd * (q.l / 2 + .25);
        addBox(.14, 3.35, .14, 0, 1.675, zBase, MAT_GRIS);
        addBox(.12, .12, Math.abs(zBase - zAro) + .1, 0, 3.22, (zBase + zAro) / 2, MAT_GRIS);
        // tablero con recuadro
        addBox(1.8, 1.08, .06, 0, 3.45, zAro + sd * .24, MAT_BLANCO);
        addBox(.58, .44, .07, 0, 3.30, zAro + sd * .24, MAT_ARO);
        // aro reglamentario a 3.05 m + red
        const aro = new THREE.Mesh(new THREE.TorusGeometry(.24, .022, 5, 12), MAT_ARO);
        aro.rotation.x = Math.PI / 2; aro.position.set(0, 3.05, zAro); grupo.add(aro);
        const red = new THREE.Mesh(new THREE.CylinderGeometry(.24, .15, .42, 8, 1, true), MAT_RED);
        red.position.set(0, 2.84, zAro); grupo.add(red);
      }
      return { grupo, gw: 0, gh: 0, hoopU };
    }
    return { grupo, gw: 0, gh: 0, hoopU: 0 };
  }

  function monta(q) {
    const n = q.tipo === 'futbol' ? Math.max(3, Math.min(6, Math.round(q.l / 14))) : q.tipo === 'voley' ? 2 : 3;
    const [r, color] = BALON[q.tipo], balon = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); balon.scale.setScalar(r); balon.castShadow = true; scene.add(balon);
    const eq = creaEquipamiento(q); scene.add(eq.grupo);
    const kitPar = KITS[((q.x | 0) + (q.z | 0)) & 1];
    const G = {
      q, r, balon, eq, kitPar,
      b: { u: q.tipo === 'voley' ? -q.l / 2 + 1.2 : 0, v: 0, y: q.tipo === 'futbol' ? r : 1.0, prevY: 1.0, du: 0, dv: 0, dy: 0 },
      gente: [], goles: [0, 0], toque: 0, fiesta: 0, fiestaEq: -1, ultimoEq: 0, toquesEq: 0, saque: q.tipo === 'voley' ? 1 : 0,
    };
    for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) {
      const lado = e ? 1 : -1;
      const u = q.tipo === 'voley'
        ? lado * (q.l * (i === 0 ? .16 : .34))
        : lado * q.l * (i === 0 ? .42 : i === 1 ? .22 : .10 + .24 * ((i - 1) / Math.max(1, n - 1)));
      const v = q.tipo === 'voley' ? (i === 0 ? -q.w * .18 : q.w * .18) : q.w * .66 * ((i + .5) / n - .5);
      G.gente.push({
        e, i, base: [u, v], u, v, h: lado > 0 ? Math.atan2(-q.ux, -q.uz) : Math.atan2(q.ux, q.uz),
        phase: rnd() * 9, vel: 0, look: 100 + ((rnd() * 9000) | 0),
        portero: q.tipo === 'futbol' && i === 0 && n >= 3,
        pose: null, poseT: 0,
      });
    }
    return G;
  }

  const lanza = (b, u, v, y, vel) => { // hacia (u, v, y) con esa velocidad horizontal
    const du = u - b.u, dv = v - b.v, d = Math.hypot(du, dv) || .1, T = Math.max(.18, d / vel);
    b.du = du / T; b.dv = dv / T; b.dy = (y - b.y) / T + 4.9 * T;
  };
  const resetCentro = (G, ladoSaque = 1) => {
    const b = G.b;
    if (G.q.tipo === 'voley') {
      b.u = ladoSaque * (G.q.l / 2 - 1.1); b.v = (rnd() - .5) * G.q.w * .3; b.y = 1.15;
    } else if (G.q.tipo === 'basket') {
      b.u = ladoSaque * (G.q.l / 2 - 1.8); b.v = 0; b.y = 1.1;
    } else {
      b.u = 0; b.v = 0; b.y = G.r;
    }
    b.prevY = b.y; b.du = b.dv = b.dy = 0; G.toquesEq = 0; G.saque = 1;
  };

  function juega(G, dt, p) {
    const { q, b, eq } = G, futbol = q.tipo === 'futbol', basket = q.tipo === 'basket', voley = q.tipo === 'voley';
    const bandaU = q.l / 2, bandaV = q.w / 2;
    const prevU = b.u;
    b.prevY = b.y;
    // fisica del balon
    b.dy -= 9.8 * dt; b.u += b.du * dt; b.v += b.dv * dt; b.y += b.dy * dt;
    if (b.y < G.r) {
      b.y = G.r;
      if (voley && G.fiesta <= 0 && Math.abs(b.u) > .2 && Math.abs(b.u) < bandaU) {
        // punto real al caer la pelota al suelo en el campo contrario
        const anota = b.u > 0 ? 0 : 1;
        G.goles[anota]++; G.fiesta = 1.8; G.fiestaEq = anota;
        if (G.jugT > 0) { sim.avisa?.(`¡PUNTO! (${G.goles[0]}-${G.goles[1]})`); G.jugT = 0; }
        resetCentro(G, anota ? -1 : 1);
      } else {
        if (futbol) { b.dy = Math.abs(b.dy) > 1.8 ? -b.dy * .48 : 0; const f = Math.max(0, 1 - dt * 1.15); b.du *= f; b.dv *= f; }
        else { b.dy = Math.abs(b.dy) > 1.1 ? -b.dy * .68 : 0; const f = Math.max(0, 1 - dt * 1.6); b.du *= f; b.dv *= f; }
      }
    }
    // red de voley fisica a y = 2.05 m
    if (voley && prevU * b.u < 0 && b.y < 2.05 && Math.abs(b.v) < bandaV) {
      b.u = Math.sign(prevU || 1) * .12;
      b.du *= -.45; b.dv *= .6;
    }
    // tablero y aro de baloncesto reales (la canasta solo cuenta al entrar por arriba!)
    if (basket) {
      for (const sd of [-1, 1]) {
        const aroU = sd * eq.hoopU, tabU = sd * (eq.hoopU + .24);
        if (Math.abs(b.u - tabU) < .16 && Math.abs(b.v) < .92 && b.y > 2.9 && b.y < 4.0 && b.du * sd > 0) {
          b.u = tabU - sd * .17; b.du *= -.55;
        }
        if (b.dy < 0 && b.prevY >= 3.05 && b.y < 3.05) {
          const dr = Math.hypot(b.u - aroU, b.v);
          if (dr < .34) {
            const anota = sd > 0 ? 0 : 1;
            G.goles[anota]++; G.fiesta = 2.1; G.fiestaEq = anota;
            if (G.jugT > 0) { sim.avisa?.(`¡CANASTA! (${G.goles[0]}-${G.goles[1]})`); G.jugT = 0; }
            b.du *= .15; b.dv *= .15; b.dy = -1.6;
            resetCentro(G, sd);
          } else if (dr < .46 && dr >= .26) {
            // rebote real en el hierro del aro
            const nx = (b.u - aroU) / (dr || 1), nz = b.v / (dr || 1);
            b.du = nx * 2.8 + (rnd() - .5) * .8; b.dv = nz * 2.8 + (rnd() - .5) * .8; b.dy = 2.4;
          }
        }
      }
    }
    if (Math.abs(b.v) > bandaV) { b.v = Math.sign(b.v) * bandaV; b.dv *= -.55; }
    if (Math.abs(b.u) > bandaU) {
      if (futbol && Math.abs(b.v) < eq.gw && b.y < eq.gh) {
        const anota = b.u > 0 ? 0 : 1;
        G.goles[anota]++; G.fiesta = 2.4; G.fiestaEq = anota;
        if (G.jugT > 0) { sim.avisa?.(`¡GOL! (${G.goles[0]}-${G.goles[1]})`); G.jugT = 0; }
        resetCentro(G, anota ? -1 : 1);
      } else { b.u = Math.sign(b.u) * bandaU; b.du *= -.55; }
    }
    if (G.fiesta > 0) G.fiesta -= dt;
    if (G.jugT > 0) G.jugT -= dt;
    G.toque -= dt;

    // quien esta mas cerca de la pelota en cada equipo
    const cerca = [null, null];
    for (const j of G.gente) {
      if (j.poseT > 0) { j.poseT -= dt; if (j.poseT <= 0) j.pose = null; }
      if (j.portero) continue;
      const d = Math.hypot(j.u - b.u, j.v - b.v);
      if (!cerca[j.e] || d < cerca[j.e].d) cerca[j.e] = { j, d };
    }
    const orden = rnd() < .5 ? G.gente : [...G.gente].reverse();
    for (const j of orden) {
      const lado = j.e ? 1 : -1, metaU = -lado * (basket ? eq.hoopU : bandaU);
      const miMitad = b.u * lado > -.2;
      const voy = cerca[j.e]?.j === j && (!voley || miMitad);
      const atacando = G.ultimoEq === j.e;
      let tu = j.base[0], tv = j.base[1], top = 2.4, modoBase = 'anda';
      if (G.fiesta > 0 && G.fiestaEq === j.e) {
        tu = j.u; tv = j.v; top = 0; modoBase = 'celebra';
      } else if (j.portero) {
        tu = lado * (bandaU - .95);
        tv = Math.max(-eq.gw * .82, Math.min(eq.gw * .82, b.v * .85));
        top = 3.6; modoBase = 'portero';
      } else if (voy) {
        tu = b.u + b.du * .18; tv = b.v + b.dv * .18;
        top = futbol ? 4.8 : basket ? 4.1 : 3.9;
        if (basket && Math.hypot(j.u - b.u, j.v - b.v) < 1.3 && atacando) modoBase = 'bota';
      } else if (voley) {
        // voley: posicion defensiva/de remate esperando el pase
        tu = lado * Math.max(1.2, Math.abs(j.base[0]));
        tv = j.base[1] + b.v * .18;
        modoBase = 'defiende';
      } else if (atacando) {
        // compañeros se desmarcan hacia adelante abriendo linea de pase
        tu = j.base[0] * .45 + (-lado * q.l * .24);
        tv = j.base[1] * 1.15 + Math.sin((sim.reloj || 0) * .9 + j.i * 2.1) * 1.4;
        top = 3.1;
      } else {
        // defensa entre el balon y la propia porteria/canasta
        tu = (b.u + lado * bandaU) * .5 + j.base[0] * .22;
        tv = j.base[1] * .55 + b.v * .45;
        top = 2.8;
        if (Math.hypot(j.u - b.u, j.v - b.v) < 3.6) modoBase = 'defiende';
      }
      if (voley) tu = lado * Math.max(.65, Math.abs(tu));
      tu = Math.max(-bandaU + .5, Math.min(bandaU - .5, tu));
      tv = Math.max(-bandaV + .4, Math.min(bandaV - .4, tv));
      const du = tu - j.u, dv = tv - j.v, d = Math.hypot(du, dv), vel = d > .22 ? Math.min(top, d * 2.8) : 0;
      if (vel) { j.u += du / d * vel * dt; j.v += dv / d * vel * dt; }
      j.vel = vel; j.phase += vel * dt * stride(Math.max(.3, vel));
      j.modoBase = modoBase;
      const mu = vel > .35 ? du : b.u - j.u, mv = vel > .35 ? dv : b.v - j.v;
      const [ax, az] = mundo(q, mu, mv), [ox, oz] = mundo(q, 0, 0);
      j.h += angDiff(Math.atan2(ax - ox, az - oz), j.h) * Math.min(1, dt * 8);

      // toque del balon
      const alcance = j.portero ? 1.45 : voley ? 1.0 : .82;
      if (G.fiesta <= 0 && G.toque <= 0 && Math.hypot(j.u - b.u, j.v - b.v) < alcance && b.y < (voley || j.portero ? 2.55 : basket ? 2.2 : 1.65)) {
        const mates = G.gente.filter(o => o.e === j.e && o !== j && !o.portero);
        const pase = mates.length ? mates[(rnd() * mates.length) | 0] : null;
        const lejos = Math.abs(metaU - j.u);
        if (G.ultimoEq === j.e) G.toquesEq++; else { G.ultimoEq = j.e; G.toquesEq = 1; }
        G.saque = 0;

        if (voley) {
          G.toque = .34; j.pose = 'voley'; j.poseT = .48;
          b.y = Math.max(b.y, 1.35);
          if (pase && G.toquesEq < 3) {
            // colocacion alta hacia el compañero cerca de la red
            lanza(b, lado * 1.6, pase.v * .7, 2.75, 4.2);
          } else {
            // remate por encima de la red hacia el campo contrario
            G.toquesEq = 0;
            lanza(b, -lado * (1.8 + rnd() * (bandaU - 2.6)), (rnd() - .5) * q.w * .72, .25, 5.2 + rnd() * 2.0);
            b.dy = Math.max(b.dy, 5.4);
          }
        } else if (futbol) {
          if (j.portero) {
            G.toque = .45; j.pose = 'chuta'; j.poseT = .42; b.y = .45;
            lanza(b, pase ? pase.u : 0, pase ? pase.v : (rnd() - .5) * q.w * .6, .4, 12 + rnd() * 4);
          } else if (lejos < q.l * .34 && rnd() < .68) {
            // disparo real a puerta (entre los palos, el portero puede pararlo)
            G.toque = .45; j.pose = 'chuta'; j.poseT = .45; b.y = Math.max(b.y, .25);
            lanza(b, metaU - lado * .6, (rnd() - .5) * eq.gw * 1.65, .35 + rnd() * (eq.gh - .6), 13.5 + rnd() * 5.5);
          } else if (pase && rnd() < .42) {
            G.toque = .36; j.pose = 'chuta'; j.poseT = .38; b.y = Math.max(b.y, .22);
            lanza(b, pase.u - lado * 2.2, pase.v + (rnd() - .5) * 1.4, .2, 8.8 + rnd() * 2.5);
          } else {
            // conduccion / regate hacia la porteria contraria
            G.toque = .32; j.pose = null; b.y = G.r;
            lanza(b, j.u - lado * 2.9, j.v + (rnd() - .5) * 1.1, G.r, 4.6 + rnd() * 1.1);
          }
        } else { // basket
          if (lejos < 7.8 && (rnd() < .65 || !pase)) {
            // tiro en suspension real hacia el aro a 3.05 m (entra o rebota fisicamente!)
            G.toque = .58; j.pose = 'tira'; j.poseT = .55; b.y = 2.15;
            const err = rnd() < .48 ? .10 : .52;
            lanza(b, metaU + (rnd() - .5) * err, (rnd() - .5) * err, 3.08, 4.8 + lejos * .28);
            b.dy = Math.max(b.dy, 5.1);
          } else if (pase && rnd() < .40) {
            G.toque = .38; b.y = 1.25;
            lanza(b, pase.u - lado * 1.0, pase.v, 1.2, 6.8 + rnd() * 1.5);
          } else {
            // bote real bajo la mano mientras avanza
            G.toque = .34; j.pose = 'bota'; j.poseT = .34;
            b.u = j.u - lado * .55; b.v = j.v + (rnd() - .5) * .3; b.y = .85; b.du = -lado * 2.6; b.dv = -j.v * .15; b.dy = -3.4;
          }
        }
      }
    }
    // el jugador: al tocar el balon chuta, pasa o tira hacia donde mira (sin auto-anotar)
    if (p.mode === 'foot') {
      const [pu, pv] = local(q, p.x, p.z);
      if (Math.hypot(pu - b.u, pv - b.v) < .85 && b.y < 2.1 && G.toque <= 0) {
        G.toque = .3; G.jugT = 5.5;
        const [u1, v1] = local(q, p.x + Math.sin(p.h) * 10, p.z + Math.cos(p.h) * 10), fuerte = Math.min(16, 6.5 + Math.abs(p.v) * 2.1);
        if (basket && Math.abs(pu - Math.sign(u1) * eq.hoopU) < 9.5) {
          b.y = 2.05; lanza(b, Math.sign(u1) * eq.hoopU, 0, 3.08, 5.2); b.dy = Math.max(b.dy, 5.2);
        } else lanza(b, u1, v1, futbol ? .45 : voley ? 2.4 : 1.1, fuerte);
      }
    }
    const [x, z] = mundo(q, b.u, b.v);
    G.balon.position.set(x, M.H(x, z) + b.y + .06, z);
    G.balon.rotation.x += Math.hypot(b.du, b.dv) * dt / G.r;
  }

  return {
    juegos, pistas: () => pistas || (pistas = todas()),
    // q: {tipo:'voley', x, z, ux, uz, l, w} para pistas improvisadas en la playa
    extra: [],
    paso(dt, p) {
      if ((revisa -= dt) < 0) {
        revisa = 2; pistas || (pistas = todas());
        const h = sim.hora ?? 13, hora = h >= 8.5 && h < 23, llueve = (CLIMA.lluvia || 0) > .42;
        const vivas = llueve ? [] : [...(pistas || []), ...this.extra]
          .filter(q => hora && (q.tipo !== 'voley' || h < 20.5) && Math.hypot(q.x - p.x, q.z - p.z) < 185)
          .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
          .slice(0, 4);
        for (const q of vivas) if (!juegos.has(q)) juegos.set(q, monta(q));
        for (const [q, G] of juegos) if (!vivas.includes(q)) {
          scene.remove(G.balon); G.balon.material?.dispose?.();
          if (G.eq?.grupo) {
            scene.remove(G.eq.grupo);
            G.eq.grupo.traverse(o => { if (o.geometry) o.geometry.dispose(); });
          }
          juegos.delete(q);
        }
      }
      for (const G of juegos.values()) juega(G, Math.min(dt, .05), p);
    },
    dibuja(C) {
      for (const G of juegos.values()) for (const j of G.gente) {
        const [x, z] = mundo(G.q, j.u, j.v);
        const modo = j.pose || (G.fiesta > 0 && G.fiestaEq === j.e ? 'celebra' : j.modoBase || 'anda');
        const estilo = G.q.tipo === 'voley' ? null : j.portero ? KIT_PORT : G.kitPar[j.e];
        sim.cuerpoDe(j, C, x, z, j.h, j.look, { y: M.H(x, z) + .08, modo, v: j.vel, beach: G.q.tipo === 'voley' ? 1 : 0, estilo });
      }
    },
  };
}
