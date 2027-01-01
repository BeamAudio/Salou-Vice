// Andar por reglas, sin clips: cada pie esta apoyado (clavado en el suelo) o dando un paso hacia donde va a hacer falta.
// La pierna resuelve sola sus angulos para llegar al pie, la cadera baja lo que las piernas obligan y los brazos
// contrapesan a los pies. Entrega las mismas partes que el muneco fisico, asi se dibuja igual.
import { rota, mulq, qy, suma, resta, por, punto, largo } from './mat.js';

export const MUSLO = .42, PIERNA = .40, TOBILLO = .10;
const LADOS = [['I', .1], ['D', -.1]];
const suave = t => { const s = t * t * (3 - 2 * t); return s + .18 * t * (1 - t) * (1 - 2 * t); };
const unit = v => { const l = largo(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const medio = (a, b) => por(suma(a, b), .5);
const ang = (eje, a) => { const s = Math.sin(a / 2); return { x: eje === 'x' ? s : 0, y: eje === 'y' ? s : 0, z: eje === 'z' ? s : 0, w: Math.cos(a / 2) }; };
// giro que lleva el vector "abajo" (0,-1,0) hasta d
const desdeAbajo = d => {
  const w = 1 - d.y, q = { x: -d.z, y: 0, z: d.x, w };
  const l = Math.hypot(q.x, q.z, q.w);
  return l < 1e-6 ? { x: 1, y: 0, z: 0, w: 0 } : { x: q.x / l, y: 0, z: q.z / l, w: q.w / l };
};

// dos huesos: devuelve la rodilla que une cadera y tobillo, doblando hacia "delante"
export function rodilla(cadera, tobillo, delante) {
  const v = resta(tobillo, cadera), d = Math.min(MUSLO + PIERNA - 1e-4, Math.max(Math.abs(MUSLO - PIERNA) + 1e-4, largo(v))), u = unit(v);
  const cos = (MUSLO * MUSLO + d * d - PIERNA * PIERNA) / (2 * MUSLO * d), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
  const n = unit(resta(delante, por(u, punto(delante, u))));
  return suma(cadera, suma(por(u, MUSLO * cos), por(n, MUSLO * sin)));
}

// Correr: un ciclo con fase de vuelo, no las reglas de andar (a 6 m/s pedian pasos que la pierna no alcanza).
// u es la fase del pie (0 = aterriza). Apoyado retrocede justo a la velocidad del cuerpo, asi no resbala.
// Devuelve cuanto va por delante de la cadera y cuanto levanta.
export function zancadaCarrera(v, u) {
  const ciclos = 1.3 + .06 * v, S = Math.min(.62, .34 + .05 * v), D = Math.min(.45, S * ciclos / Math.max(v, .1));
  const alante = .4 * S, atras = -.6 * S;
  u = ((u % 1) + 1) % 1;
  if (u < D) return { s: alante - S * (u / D), alto: 0, apoyo: true, t: u / D, ciclos, D };
  const t = (u - D) / (1 - D), k = t * t * (3 - 2 * t);
  return { s: atras + (alante - atras) * k, alto: Math.sin(Math.PI * Math.pow(t, .7)) * Math.min(.46, .1 + .04 * v), apoyo: false, t, ciclos, D };
}

export function creaAndante() {
  let corre = 0, fase = 0;
  let pies = null, vSuave = 0, giroSuave = 0, hAntes = 0, inclina = 0, ladeo = 0, pesoS = 0, partes = null, centro = { x: 0, y: 0, z: 0 };
  const cuerpos = {}, brazos = [0, 0], velBrazo = [0, 0], antes = [-.24, -.24], velAnte = [0, 0], apoyo = [1, 1];
  let reloj = Math.random() * 40;
  function actualiza(dt, { x, z, h, v = 0 }, suelo) {
    const dtC = Math.max(1e-3, Math.min(.06, dt));
    const f = { x: Math.sin(h), y: 0, z: Math.cos(h) }, lado = { x: Math.cos(h), y: 0, z: -Math.sin(h) };
    const casa = l => ({ x: x + lado.x * l, z: z + lado.z * l });
    if (!pies || pies.some(p => Math.hypot(p.x - x, p.z - z) > 1.6)) {
      pies = LADOS.map(([, l]) => { const c = casa(l); return { x: c.x, z: c.z, y: suelo(c.x, c.z), t: 1 }; });
      apoyo[0] = apoyo[1] = 1;
    }
    corre = Math.max(0, Math.min(1, corre + (v > (corre ? 2.9 : 3.2) ? dt : -dt) * 5));
    const ciclo = corre > 0 ? LADOS.map((_, i) => zancadaCarrera(v, fase + i * .5)) : null;
    if (ciclo) fase = (fase + dt * ciclo[0].ciclos) % 1; else fase = .3; // al arrancar, el primer pie sale volando
    const zancada = Math.min(1.25, .24 + .27 * v), dura = Math.max(.18, Math.min(.45, zancada / (2 * v + .35)));
    // quien esta mas lejos de donde deberia pide paso primero
    const falta = LADOS.map(([, l], i) => { const c = casa(l); return Math.hypot(pies[i].x - c.x - f.x * v * dura * .5, pies[i].z - c.z - f.z * v * dura * .5); });
    // corriendo del todo, los pies van donde dice el ciclo (y quedan apuntados para volver a andar sin saltos)
    if (corre >= 1) LADOS.forEach(([, l], i) => {
      const c = casa(l), q = pies[i], g = ciclo[i];
      if (!(g.apoyo && q.clavado)) { q.x = c.x + f.x * g.s; q.z = c.z + f.z * g.s; q.y = suelo(q.x, q.z); }
      q.clavado = g.apoyo; q.t = g.apoyo ? 1 : g.t * .999; q.de = { x: q.x, y: q.y, z: q.z }; apoyo[i] = 1;
    });
    else for (const p of pies) p.clavado = false;
    if (corre < 1) for (const i of falta[0] >= falta[1] ? [0, 1] : [1, 0]) {
      const p = pies[i], otro = pies[1 - i];
      const c0 = casa(LADOS[i][1]), atras = (c0.x - p.x) * f.x + (c0.z - p.z) * f.z;
      if (p.t >= 1 && ((otro.t >= 1 && falta[i] > (v > .15 ? zancada * .5 : .14)) || (v > 2.6 && atras > .32))) {
        p.t = 0; p.de = { x: p.x, z: p.z, y: p.y };
      }
      if (p.t < 1) {
        p.t = Math.min(1, p.t + dt / dura);
        const c = casa(LADOS[i][1]), ya = v * dura * (1 - p.t) + (v > .15 ? zancada * .5 : 0);
        const a = { x: c.x + f.x * ya, z: c.z + f.z * ya }, k = suave(p.t);
        p.x = p.de.x + (a.x - p.de.x) * k; p.z = p.de.z + (a.z - p.de.z) * k;
        const arco = Math.sin(Math.PI * Math.pow(p.t, .84));
        p.y = p.de.y + (suelo(a.x, a.z) - p.de.y) * k + arco * Math.min(.21, .065 + .018 * v);
        apoyo[i] = p.t >= 1 ? 0 : apoyo[i];
      } else {
        apoyo[i] = Math.min(1, apoyo[i] + dt);
      }
    }
    // inclinacion natural y contenida (sin picos por cambio de rumbo o parada brusca)
    const vPrev = vSuave;
    vSuave += (v - vSuave) * Math.min(1, dtC * 6);
    const acel = Math.max(-2.5, Math.min(2.5, (vSuave - vPrev) / dtC));
    const dh = Math.atan2(Math.sin(h - hAntes), Math.cos(h - hAntes)) / dtC;
    hAntes = h;
    giroSuave += (Math.max(-3.5, Math.min(3.5, dh)) - giroSuave) * Math.min(1, dtC * 5);
    const k = Math.min(1, dtC * 5.5);
    const metaInc = Math.max(-.025, Math.min(.145, vSuave * .022 + acel * .014)) + corre * .13;
    const metaLad = Math.max(-.065, Math.min(.065, -giroSuave * Math.min(vSuave, 4) * .009));
    inclina += (metaInc - inclina) * k;
    ladeo += (metaLad - ladeo) * k;

    // la cadera baja hasta que las dos piernas llegan, con amortiguacion al apoyar el talon
    const base = suelo(x, z), alcance = (MUSLO + PIERNA) * .997;
    let cadera = base + TOBILLO + alcance - .014 - Math.min(.055, vSuave * .010);
    const minimo = base + TOBILLO + .74;
    for (let i = 0; i < 2; i++) {
      if (pies[i].t < 1) continue;
      const c = casa(LADOS[i][1]), d = Math.hypot(pies[i].x - c.x, pies[i].z - c.z);
      cadera = Math.min(cadera, pies[i].y + TOBILLO + Math.sqrt(Math.max(.09, alcance * alcance - d * d)));
    }
    cadera = Math.max(minimo, cadera);
    // corriendo: rodillas algo flexionadas, baja al pisar y sube en el vuelo
    if (corre > 0) cadera += (base + TOBILLO + alcance - .09 - .035 * Math.cos(4 * Math.PI * (fase - ciclo[0].D / 2)) - cadera) * corre;

    reloj += dt;
    const quieto = Math.max(0, 1 - vSuave * 2.5), anda = Math.min(1, vSuave / 1.2);
    const vuelo = i => pies[i].t < 1 ? Math.sin(Math.PI * pies[i].t) : 0;
    const pesoMeta = (vuelo(1) - vuelo(0)) * .032 * anda + Math.sin(reloj * .45) * .018 * quieto;
    pesoS += (pesoMeta - pesoS) * Math.min(1, dtC * 10);
    // absorbe peso al apoyar talon (baja ~2 cm) y se eleva suavemente en medio paso
    const carga = (i => { const u = apoyo[i] / .19; return u < 1 ? Math.sin(Math.PI * u) : 0; });
    const amort = (carga(0) + carga(1)) * .022 * anda;
    const bote = (Math.max(vuelo(0), vuelo(1)) * .018 * anda - amort) * (1 - corre);
    // donde queda cada tobillo: el de andar, mezclado con el del ciclo de carrera
    const tobillos = LADOS.map(([, l], i) => {
      const p = pies[i], A = { x: p.x, y: p.y + TOBILLO, z: p.z };
      if (corre <= 0) return A;
      const c = casa(l), g = ciclo[i], fijo = corre >= 1 && g.apoyo, x1 = fijo ? p.x : c.x + f.x * g.s, z1 = fijo ? p.z : c.z + f.z * g.s;
      return { x: A.x + (x1 - A.x) * corre, y: A.y + (suelo(x1, z1) + TOBILLO + g.alto - A.y) * corre, z: A.z + (z1 - A.z) * corre };
    });
    const zan = LADOS.map(([, l], i) => { const c = casa(l); return (tobillos[i].x - c.x) * f.x + (tobillos[i].z - c.z) * f.z; });
    const torsion = Math.max(-.12, Math.min(.12, (zan[0] - zan[1]) * .14));
    const yaw = qy(h);
    const cintura = mulq(qy(h - torsion * .9), mulq(ang('x', inclina * .35), ang('z', -pesoS * .9)));
    const tronco = mulq(qy(h + torsion * .95), mulq(ang('x', inclina * .75), ang('z', ladeo + pesoS * .55)));
    const pelvis = { x: x + lado.x * pesoS, y: cadera + .06 + bote, z: z + lado.z * pesoS };
    const sobre = (o, q, p) => suma(o, rota(q, { x: p[0], y: p[1], z: p[2] }));
    const pon = (n, p, q) => { const c = cuerpos[n] || (cuerpos[n] = { p, q, translation() { return this.p; }, rotation() { return this.q; } }); c.p = p; c.q = q; };
    pon('pelvis', pelvis, cintura);
    const pecho = sobre(pelvis, tronco, [0, .34 + Math.sin(reloj * 1.7) * .006 * quieto, 0]);
    pon('pecho', pecho, tronco);
    // cabeza estabilizada respecto al horizonte (mira al frente sin cabecear hacia abajo)
    pon('cabeza', sobre(pecho, tronco, [0, .37, 0]), mulq(qy(h + torsion * .15 + Math.sin(reloj * .23) * .20 * quieto), mulq(ang('x', inclina * .18), ang('z', -ladeo * .35))));

    LADOS.forEach(([n, l], i) => {
      const c = casa(l), hombro = sobre(pecho, tronco, [l > 0 ? .23 : -.23, .14, 0]);
      const H = { x: c.x + lado.x * pesoS, y: cadera + bote, z: c.z + lado.z * pesoS }, A = tobillos[i], K = rodilla(H, A, f);
      pon('muslo' + n, medio(H, K), mulq(desdeAbajo(unit(resta(K, H))), yaw));
      pon('pierna' + n, medio(K, A), mulq(desdeAbajo(unit(resta(A, K))), yaw));

      // pie: despega de puntera, llega de talon y rueda suave hasta apoyar la planta
      let punta = 0;
      if (pies[i].t < 1) {
        const pt = pies[i].t;
        punta = pt < .45 ? Math.sin(pt / .45 * Math.PI) * .38 * anda : -Math.sin((pt - .45) / .55 * Math.PI * .5) * .32 * anda;
      } else {
        const rTalon = Math.max(0, 1 - apoyo[i] / .15);
        const atras = (c.x - pies[i].x) * f.x + (c.z - pies[i].z) * f.z;
        const empuj = Math.max(0, Math.min(1, (atras - .08) * 3.5)) * .16 * anda;
        punta = -rTalon * .20 * anda + empuj;
      }
      if (corre > 0) { const g = ciclo[i]; punta += ((g.apoyo ? -.1 + .6 * g.t * g.t : .5 * (1 - g.t) - .25 * g.t) - punta) * corre; }
      const qp = mulq(yaw, ang('x', punta));
      pon('pie' + n, suma(A, rota(qp, { x: 0, y: .2, z: 0 })), qp);

      // brazos con peso e inercia de pendulo + retraso natural del antebrazo
      const metaB = Math.max(-.65, Math.min(.65, zan[i] * .88)) + Math.sin(reloj * 1.7 + i * 2.6) * .022 * quieto;
      velBrazo[i] += ((metaB - brazos[i]) * 78 - velBrazo[i] * 12) * dtC;
      brazos[i] = Math.max(-.85, Math.min(.85, brazos[i] + velBrazo[i] * dtC));
      // corriendo el brazo va a la par de la pierna contraria: el muelle de andar llegaria tarde
      const giroB = brazos[i] + (.72 * Math.cos(2 * Math.PI * (fase + i * .5)) + .22 - brazos[i]) * corre;
      const ab = (l > 0 ? .115 : -.115) * (1 + Math.abs(giroB) * .25);
      const brazo = mulq(tronco, mulq(ang('z', ab), mulq(ang('x', giroB), ang('y', l > 0 ? -.16 : .16)))), codo = sobre(hombro, brazo, [0, -.31, 0]);
      pon('brazo' + n, medio(hombro, codo), brazo);

      const metaA = -(.24 + Math.max(0, -brazos[i]) * .54 + Math.max(0, velBrazo[i]) * .045 + Math.min(1.05, Math.max(0, vSuave - 1.8) * .48));
      velAnte[i] += ((metaA - antes[i]) * 110 - velAnte[i] * 14) * dtC;
      antes[i] = Math.max(-1.6, Math.min(-.12, antes[i] + velAnte[i] * dtC));
      const ante = mulq(brazo, ang('x', antes[i] + (-1.5 + .25 * Math.max(0, giroB) - antes[i]) * corre));
      pon('ante' + n, sobre(codo, ante, [0, -.15, 0]), ante);
    });
    centro = pelvis; partes = cuerpos;
  }
  return { actualiza, cuerpos, posicion: () => centro, get pies() { return pies; } };
}
