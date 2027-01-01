// La gente de dentro de un local: cuerpos con fisica, no maniquies. Cada persona decide que hacer segun su caracter, cuanta
// gente la rodea, la hora que es y lo que acaba de pasar (un empujon, una pelea). Si la arrollas, cae y se levanta; si se
// enfada, viene a por ti; y el portero te echa si la lias.
import { creaMotor } from './fisica/motor.js';
import { creaPosado } from './fisica/subirse.js';
import { creaAndante } from './fisica/paso.js';
import { stride } from './people.js';

const VIVOS = 14; // cuerpos fisicos a la vez: los mas cercanos
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const plano = { H: () => 0, bld: { xy: [], off: [0] }, cB: new Map(), X0: -500, Z0: -500 };
// cuanta gente hay en un local segun la hora
export const llenado = h => { const C = [[0, .95], [3, .9], [5, .45], [6.5, .2], [20, .15], [21, .45], [23, .7], [24, .95]]; for (let i = 1; i < C.length; i++) if (h <= C[i][0]) { const [a, x] = C[i - 1], [b, y] = C[i]; return x + (y - x) * (h - a) / (b - a); } return .6; };

// bailes: donde van cadera, pies y manos en cada pulso; los miembros se resuelven solos (src/fisica/subirse.js)
export function baile(estilo, golpe, fase) {
  const a = Math.sin((golpe + fase) * Math.PI), b = Math.abs(a), c = Math.sin((golpe * .5 + fase) * Math.PI);
  const o = { cad: [c * .06, .93 - b * .055, a * .02], yaw: c * .3, inclina: .06 + b * .07, ladeo: c * .07, pies: [[.14 + Math.max(0, c) * .1, .1, Math.max(0, a) * .05], [-.14 + Math.min(0, c) * .1, .1, Math.max(0, -a) * .05]] };
  if (estilo === 0) o.manos = [[.30 + c * .06, .98 + a * .12, .20 + a * .08], [-.30 + c * .06, .98 - a * .12, .20 - a * .08]]; // brazos bajos
  else if (estilo === 1) o.manos = [[.28 + c * .12, 1.80 + b * .14, .06], [-.28 + c * .12, 1.78 + (1 - b) * .14, .06]]; // arriba
  else if (estilo === 2) o.manos = [[.40 + a * .14, 1.22 + b * .1, .18], [-.22, 1.12 - a * .1, .30 - a * .14]]; // de lado a lado
  else o.manos = [[.20, 1.30 + a * .18, .26], [-.20, 1.30 - a * .18, .26]]; // punos delante
  return o;
}
const charla = (t, f) => ({ cad: [Math.sin(t * .7 + f) * .03, .95, 0], yaw: Math.sin(t * .5 + f) * .12, inclina: .03, ladeo: Math.sin(t * .7 + f) * .03, pies: [[.13, .1, 0], [-.13, .1, .04]],
  manos: [[.28, 1.02 + Math.max(0, Math.sin(t * 2.1 + f)) * .3, .22], [-.27, .90 + Math.max(0, Math.sin(t * 1.3 + f * 3)) * .2, .14]] });
const bebe = (t, f) => { const k = Math.max(0, Math.sin(t * .8 + f * 5)) ** 3; return { cad: [0, .95, 0], yaw: Math.sin(t * .3 + f) * .2, inclina: .02, ladeo: .03, pies: [[.13, .1, .05], [-.13, .1, 0]], manos: [[.30, .86, .06], [-.10 - .08 * (1 - k), 1.05 + k * .52, .30 - k * .14]] }; };
const mezcla = (t, f) => ({ cad: [Math.sin(t * .9 + f) * .02, .93, -.05], yaw: 0, inclina: .16, ladeo: 0, pies: [[.14, .1, 0], [-.14, .1, 0]], manos: [[.24 + Math.sin(t * 3 + f) * .05, 1.16, .36], [-.22, 1.16 + Math.max(0, Math.sin(t * 2.2 + f)) * .2, .30]] }); // el dj

export function creaDentro(R, sala, { hora = 1, avisa = () => {}, echar = () => {}, dice = () => {} } = {}) {
  const F = creaMotor(R, plano), W = sala.ancho / 2, D = sala.fondo / 2;
  const pared = (x0, z0, x1, z1) => F.world.createCollider(R.ColliderDesc.cuboid((x1 - x0) / 2, 1.5, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, 1.5, (z0 + z1) / 2).setCollisionGroups(0x0001ffff));
  pared(-W - .5, -D, -W, D); pared(W, -D, W + .5, D); pared(-W, -D - .5, W, -D); pared(-W, D, W, D + .5); for (const [a, b, c, d] of sala.muros || []) pared(a, b, c, d);
  const libre = (x, z, r = .3) => Math.abs(x) < W - r && Math.abs(z) < D - r && !(sala.muros || []).some(([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r);
  const pista = sala.pista || [-W + 1, -D + 2, W - 1, D - 1.5];
  const puerta = { x: sala.entrada.x, z: sala.entrada.z + .5 };
  const barra = sala.sitios?.find(s => s.id === 'barra');
  const gente = sala.gente.map((n, i) => ({ id: i, x: n.x, y: n.y || 0, z: n.z, h: n.h ?? 0, look: n.look, fase: n.fase ?? hash(i), dj: !!n.baila && (n.y > 0 || Math.abs(n.z) > D - 1.2), baila: !!n.baila,
    social: hash(n.look + 1), genio: hash(n.look + 7), timido: hash(n.look + 13), sed: hash(n.look + 3), estilo: (hash(n.look + 5) * 4) | 0, estado: n.baila ? 'baila' : 'quieto', t: 2 + hash(n.look) * 8, guia: null, m: null, anda: null, pausa: 0, fuera: false }));
  const portero = { id: 999, x: puerta.x + 1.5, y: 0, z: puerta.z - 1.1, h: Math.PI, look: 4093, fase: 0, social: 0, genio: .9, timido: 0, sed: 0, estilo: 0, estado: 'vigila', t: 1e9, guia: null, m: null, anda: null, pausa: 0, fuera: false, portero: true, casa: null };
  portero.casa = [portero.x, portero.z]; gente.push(portero);
  const aforo = gente.filter(g => !g.dj && !g.portero).length;
  let reloj = 0, repasa = 0, acum = 0, incidentes = 0, calma = 0, coge = null, antes = false, cara = 0;
  for (const g of gente) if (!g.dj && !g.portero && hash(g.look + 21) > llenado(hora)) g.fuera = true;

  const dir = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const camina = (g, x, z, tras = 'baila', v = 1.15) => { g.estado = 'anda'; g.meta = [x, z]; g.tras = tras; g.vel = v; g.t = 12; };
  const hueco = () => { let mejor = null, mv = -1; for (let i = 0; i < 12; i++) { const x = pista[0] + Math.random() * (pista[2] - pista[0]), z = pista[1] + Math.random() * (pista[3] - pista[1]); if (!libre(x, z)) continue; let d = 9; for (const o of gente) if (!o.fuera) d = Math.min(d, Math.hypot(o.x - x, o.z - z)); if (d > mv) { mv = d; mejor = [x, z]; } } return mejor || [0, 0]; };
  const apretado = g => gente.reduce((n, o) => n + (o !== g && !o.fuera && Math.hypot(o.x - g.x, o.z - g.z) < 1.1 ? 1 : 0), 0);

  // que hace ahora: manda el caracter, cuanta gente hay alrededor y la sed
  function decide(g) {
    if (g.portero) { g.estado = Math.hypot(g.x - g.casa[0], g.z - g.casa[1]) > .3 ? (camina(g, ...g.casa, 'vigila'), 'anda') : 'vigila'; return; }
    if (g.dj) { g.estado = 'baila'; g.t = 20; return; }
    const cerca = apretado(g);
    if (cerca >= 3 && g.social < .45) { const [x, z] = hueco(); camina(g, x, z); return; }
    const o = gente.find(o => o !== g && !o.fuera && !o.dj && !o.portero && (o.estado === 'baila' || o.estado === 'quieto') && Math.hypot(o.x - g.x, o.z - g.z) < 1.5);
    if (o && Math.random() < g.social * .45) { const t = 4 + Math.random() * 8; for (const [a, b] of [[g, o], [o, g]]) { a.estado = 'habla'; a.t = t; a.con = b; } return; }
    if (barra && g.sed > 1) { const x = barra.x + (Math.random() - .5) * .5, z = barra.z + (Math.random() - .5) * 2.6; if (libre(x, z, .25)) { camina(g, x, z, 'barra'); g.sed = 0; return; } }
    if (g.estado === 'barra' || g.estado === 'habla' || !g.baila && Math.random() < .5) { const [x, z] = hueco(); camina(g, x, z); g.baila = true; return; }
    g.estado = g.baila ? 'baila' : 'quieto'; g.estilo = (Math.random() * 4) | 0; g.t = 5 + Math.random() * 12;
  }
  // algo ha pasado en (x, z): quien esta cerca mira, se aparta o se encara segun como sea
  function suceso(x, z, quien, fuerza = 1) {
    for (const g of gente) {
      if (g === quien || g.fuera || g.dj || g.portero || g.estado === 'caido') continue; const d = Math.hypot(g.x - x, g.z - z); if (d > 2.2 + fuerza) continue;
      if (g.timido > .62) { const u = (g.x - x) / (d || 1), w = (g.z - z) / (d || 1), X = g.x + u * 1.6, Z = g.z + w * 1.6; if (libre(X, Z)) { camina(g, X, Z, 'mira', 1.7); g.foco = { x, z }; } }
      else { g.estado = 'mira'; g.foco = { x, z }; g.t = 2 + Math.random() * 3; }
    }
  }
  function tumba(g, vx, vz, fuerte) {
    if (!g.m) return;
    g.m.golpea('pecho', { x: vx * (fuerte ? 34 : 22), y: fuerte ? 30 : 4, z: vz * (fuerte ? 34 : 22) }, { fuerte });
    if (fuerte) { g.m.golpea('piernaI', { x: vx * 6, y: 0, z: vz * 6 }, { fuerte: true }); g.estado = 'caido'; g.t = 10; }
  }
  // el jugador choca con alguien
  function choque(g, q) {
    if (g.pausa > 0) return; g.pausa = 2.2; const d = Math.hypot(g.x - q.x, g.z - q.z) || 1, u = (g.x - q.x) / d, w = (g.z - q.z) / d, fuerte = q.v > 2.7;
    tumba(g, u * q.v, w * q.v, fuerte); g.x += u * .12; g.z += w * .12; if (g.portero) { incidentes += 2; calma = 25; return; }
    incidentes += fuerte ? 2 : .6; calma = 25; suceso(g.x, g.z, g, fuerte ? 1.5 : .4);
    if (!fuerte && g.genio > .62) { g.estado = 'encara'; g.t = 6; dice(g, '¿Qué haces?'); } else if (!fuerte) { g.estado = 'mira'; g.foco = q; g.t = 1.6; }
  }

  // sus cuerpos: una guia procedural, y el muneco fisico que la sigue en los mas cercanos
  function guia(g, golpe, dt) {
    const y = g.y, h = g.h;
    if (g.estado === 'anda' || g.estado === 'encara' || g.estado === 'va') { g.andante ||= creaAndante(g.look || 1); g.andante.actualiza(dt, { x: g.x, z: g.z, h, v: g.v || 0, enfado: g.estado === 'encara' ? 1 : 0, agarra: g.agarrando, agarraEn: g.agarraEn }, () => y); return g.andante; }
    if (g.agarrando) { g.andante ||= creaAndante(g.look || 1); g.andante.actualiza(dt, { x: g.x, z: g.z, h, v: 0, agarra: true, agarraEn: g.agarraEn }, () => y); return g.andante; }
    g.posado ||= creaPosado();
    const o = g.dj ? mezcla(reloj, g.fase * 6) : g.estado === 'baila' ? baile(g.estilo, golpe, g.fase) : g.estado === 'habla' ? charla(reloj, g.fase * 6) : g.estado === 'barra' ? bebe(reloj, g.fase) : charla(reloj * .3, g.fase * 6);
    g.posado.posa(o, { x: g.x, y, z: g.z, h, mira: g.estado === 'vigila' ? Math.sin(reloj * .6) * .7 : 0 }); return g.posado;
  }
  function cuerpos(q) {
    const cerca = gente.filter(g => !g.fuera && !g.y).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z));
    const si = new Set(cerca.slice(0, VIVOS)); for (const g of gente) if (g.m && !si.has(g) && g.estado !== 'caido') { F.quitaMuneco(g.m); g.m = null; g.guiado = null; }
    for (const g of si) if (!g.m && g.guia) { g.m = F.muneco({ x: g.x, z: g.z, h: g.h, guia: g.guia }); g.guiado = g.guia; }
  }

  function paso(dt, q, golpe, mando = {}) {
    reloj += dt; incidentes = calma > 0 ? incidentes : Math.max(0, incidentes - dt * .4); calma -= dt;
    // entra y sale gente segun la hora
    if ((repasa -= dt) < 0) { repasa = 2.5 + Math.random() * 3; const dentro = gente.filter(g => !g.fuera && !g.dj && !g.portero), quiere = Math.round(aforo * llenado(hora));
      if (dentro.length > quiere + 1) { const g = dentro.find(g => g.estado === 'baila' || g.estado === 'quieto'); if (g) camina(g, puerta.x, puerta.z, 'sale'); }
      else if (dentro.length < quiere - 1) { const g = gente.find(g => g.fuera); if (g && Math.hypot(q.x - puerta.x, q.z - puerta.z) > 1.5) { Object.assign(g, { fuera: false, x: puerta.x, z: puerta.z, h: Math.PI }); const [x, z] = hueco(); camina(g, x, z); g.baila = true; } } }
    for (const g of gente) {
      if (g.fuera) continue; g.pausa -= dt; g.sed += dt / 140; g.t -= dt; g.v = 0;
      if (g.estado === 'caido') {
        const c = g.m?.posicion(); if (c) { g.x = c.x; g.z = c.z; }
        if (!g.m || g.m.recuperado) { if (g.m) g.h = g.m.rumbo(); g.posado = null; g.andante = null; g.guia = null; g.estado = 'mira'; g.foco = q; g.t = 2; g.levanta = true; if (!g.portero && g.genio > .7) { g.estado = 'encara'; g.t = 6; dice(g, '¡Tú de qué vas!'); } }
      } else if (g.estado === 'anda' || g.estado === 'encara') {
        const [x, z] = g.estado === 'encara' ? [q.x, q.z] : g.meta, dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz) || 1e-3, v = g.estado === 'encara' ? 1.5 : g.vel;
        if (d < (g.estado === 'encara' ? .62 : .14) || g.t < 0) {
          if (g.estado === 'encara') { if (d < .7) { q.empuje = [dx / d * 2.4, dz / d * 2.4]; q.aturdido = .45; incidentes += .3; suceso(q.x, q.z, g, .5); } g.estado = 'mira'; g.foco = q; g.t = 1.5; }
          else if (g.tras === 'sale') g.fuera = true;
          else { g.estado = g.tras || 'baila'; g.t = g.tras === 'barra' ? 6 + Math.random() * 10 : g.tras === 'mira' ? 2.5 : 4 + Math.random() * 10; if (g.estado === 'barra') g.h = Math.PI / 2; }
        } else { const k = Math.min(1, v * dt / d); let X = g.x + dx * k, Z = g.z + dz * k;
          for (const o of gente) if (o !== g && !o.fuera) { const e = Math.hypot(o.x - X, o.z - Z); if (e < .45 && e > .01) { X += (X - o.x) / e * (.45 - e) * .5; Z += (Z - o.z) / e * (.45 - e) * .5; } }
          if (libre(X, Z, .1)) { g.v = Math.hypot(X - g.x, Z - g.z) / Math.max(dt, 1e-3); g.x = X; g.z = Z; } const meta = dir(g, { x, z }); g.h += Math.atan2(Math.sin(meta - g.h), Math.cos(meta - g.h)) * Math.min(1, dt * 7); }
      } else {
        const m = g.estado === 'habla' ? g.con : g.estado === 'mira' ? g.foco : g.portero && calma > 0 ? q : null; if (m) { const a = dir(g, m); g.h += Math.atan2(Math.sin(a - g.h), Math.cos(a - g.h)) * Math.min(1, dt * 5); }
        if (g.t < 0) decide(g);
      }
      if (g.estado !== 'caido') { g.guia = guia(g, golpe, dt); if (g.m && g.guiado !== g.guia) { g.m.encarna(g.guia, !!g.levanta); g.guiado = g.guia; g.levanta = false; } }
    }
    // tu: arrollar a la gente tiene consecuencias
    if (!coge) for (const g of gente) if (!g.fuera && !g.y && g.estado !== 'caido' && q.v > .5 && Math.hypot(g.x - q.x, g.z - q.z) < .55) choque(g, q);
    // el portero
    if (!coge && incidentes >= 3 && portero.estado !== 'caido') { portero.estado = 'encara'; portero.t = 20; const d = Math.hypot(portero.x - q.x, portero.z - q.z); if (d < .75) { coge = { t: 0, fuerza: 0, quien: portero, tipo: 'vecino' }; antes = true; portero.agarrando = true; portero.estado = 'va'; avisa('El portero te ha cogido: pulsa Saltar para soltarte'); } }
    if (coge) {
      coge.t += dt; const pulsa = !!mando.jump; if (pulsa && !antes) coge.fuerza += .15; antes = pulsa; coge.fuerza = Math.max(0, coge.fuerza - dt * .15);
      const a = dir(portero, q); portero.h = a; portero.x = q.x - Math.sin(a) * .6; portero.z = q.z - Math.cos(a) * .6; portero.agarraEn = [q.x, 1.27, q.z];
      q.empuje = [Math.sin(a) * Math.sin(coge.t * 7) * .7, Math.cos(a) * Math.sin(coge.t * 7) * .7]; q.aturdido = .2;
      if (coge.fuerza >= 1) { portero.agarrando = false; coge = null; incidentes = 2; calma = 30; portero.estado = 'va'; tumba(portero, Math.sin(a + Math.PI) * 2.2, Math.cos(a + Math.PI) * 2.2, true); avisa('Te has soltado del portero'); suceso(q.x, q.z, portero, 2); }
      else if (coge.t > 3.6) { portero.agarrando = false; coge = null; echar('El portero te ha echado del local'); }
    }
    cuerpos(q);
    for (acum += dt; acum >= 1 / 60; acum -= 1 / 60) { F.paso(1 / 60, []); if (acum > .1) acum = .02; }
  }
  return { paso, gente, F, portero, suceso,
    get agarre() { return coge; }, get incidentes() { return incidentes; },
    dibuja(C) { for (const g of gente) if (!g.fuera) { const c = g.m || g.guia; if (c) C.muneco(c, g.look, 0, g.portero ? { ropa: '#17191d' } : null); } },
    cierra() { for (const g of gente) if (g.m) { F.quitaMuneco(g.m); g.m = null; } F.world.free?.(); },
  };
}
