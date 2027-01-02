// Andar por reglas, sin clips: cada pie esta apoyado (clavado en el suelo) o dando un paso hacia donde va a hacer falta.
// La pierna resuelve sola sus angulos para llegar al pie, la cadera baja lo que las piernas obligan y los brazos
// contrapesan a los pies. Entrega las mismas partes que el muneco fisico, asi se dibuja igual.
import { persona } from '../caracter.js';
import { rota, mulq, qy, suma, resta, por, punto, largo } from './mat.js';

export const MUSLO = .42, PIERNA = .40, TOBILLO = .10;
const LADOS = [['I', .1], ['D', -.1]];
// aceleracion suave al despegar y frenado a velocidad 0 al posar el talon (evita patinazo al pisar)
const suave = t => { const s = t * t * (3 - 2 * t); return s + .12 * t * (1 - t) * (1 - t); };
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
// IK de pierna acotada al largo real del muslo y la espinilla (evita tobillos despegados o rodillas invertidas)
function piernaIK(cadera, tobillo, delante) {
  const v = resta(tobillo, cadera), raw = largo(v), maxL = MUSLO + PIERNA - 1e-4, minL = Math.abs(MUSLO - PIERNA) + 1e-4;
  const d = Math.min(maxL, Math.max(minL, raw));
  const u = unit(v), cos = (MUSLO * MUSLO + d * d - PIERNA * PIERNA) / (2 * MUSLO * d), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
  const n = unit(resta(delante, por(u, punto(delante, u))));
  return [suma(cadera, suma(por(u, MUSLO * cos), por(n, MUSLO * sin))), raw > maxL ? suma(cadera, por(u, d)) : tobillo];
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

const hashS = (s, k) => { const x = Math.sin((s + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function creaAndante(semilla = 0) {
  let corre = 0, fase = 0, baseS = null;
  let pies = null, vSuave = 0, giroSuave = 0, hAntes = 0, inclina = 0, ladeo = 0, pesoS = 0, partes = null, centro = { x: 0, y: 0, z: 0 };
  const cuerpos = {}, brazos = [0, 0], velBrazo = [0, 0], antes = [-.24, -.24], velAnte = [0, 0], apoyo = [1, 1];
  // rasgos unicos deterministas por persona (cadencia, postura, balanceo de caderas y brazos, apertura de pies)
  const var_ = semilla ? 1 : 0;
  const AN = var_ ? persona(semilla).A : { paso: 1, cadera: 1, brazo: 1, bote: 1, encorva: 0, ancho: 1, punta: 0, codo: 0, cabeza: 0, hombros: 1 }; // su manera de andar
  const pasoK = clamp((1 + (hashS(semilla, 1) - .5) * .1 * var_) * AN.paso, .76, 1.12);
  const erguido = (hashS(semilla, 2) - .5) * .03 * var_ + AN.encorva;
  const caderaK = 1 + (hashS(semilla, 3) - .5) * .55 * var_ + (AN.cadera - 1);
  const brazoK = 1 + (hashS(semilla, 4) - .5) * .3 * var_ + (AN.brazo - 1);
  const codoBase = -.22 - hashS(semilla, 5) * .1 * var_ + AN.codo;
  const puntaPie = (.02 + hashS(semilla, 6) * .05) * var_ + AN.punta;
  const pieLado = (.1 + (hashS(semilla, 7) - .5) * .02 * var_) * AN.ancho;
  let reloj = var_ ? hashS(semilla, 8) * 40 : 0;
  let miraYaw = 0, miraPitch = 0, gestoS = 0, manosS = 0, agarraS = 0, movilS = 0, fumaS = 0, paraguasS = 0, sustoS = 0, cojeaS = 0;
  function actualiza(dt, { x, z, h, v = 0, miraH = null, miraP = 0, gesto = 0, manos = false, agarra = false, agarraEn = null, movil = false, fuma = false, paraguas = false, cojea = 0, susto = 0, enfado = 0 }, suelo) {
    const dtC = Math.max(1e-3, Math.min(.06, dt));
    const f = { x: Math.sin(h), y: 0, z: Math.cos(h) }, lado = { x: Math.cos(h), y: 0, z: -Math.sin(h) };
    const casa = l => ({ x: x + lado.x * l, z: z + lado.z * l });
    if (!pies || pies.some(p => Math.hypot(p.x - x, p.z - z) > 1.15)) {
      pies = LADOS.map(([, l], i) => { const sl = i === 0 ? pieLado : -pieLado, c = casa(sl); return { x: c.x, z: c.z, y: suelo(c.x, c.z), t: 1 }; });
      apoyo[0] = apoyo[1] = 1;
      baseS = suelo(x, z);
    }
    const sm = Math.min(1, dtC * 8);
    manosS += ((manos ? 1 : 0) - manosS) * sm;
    agarraS += ((agarra ? 1 : 0) - agarraS) * sm;
    movilS += ((movil ? 1 : 0) - movilS) * sm;
    fumaS += ((fuma ? 1 : 0) - fumaS) * sm;
    paraguasS += ((paraguas ? 1 : 0) - paraguasS) * sm;
    sustoS += ((susto > 0 ? 1 : 0) - sustoS) * sm;
    cojeaS += (clamp(cojea, 0, 1) - cojeaS) * Math.min(1, dtC * 5);
    gestoS += ((Math.max(gesto, enfado * .7)) - gestoS) * sm;
    let dMira = 0;
    if (miraH !== null && miraH !== undefined) dMira = clamp(Math.atan2(Math.sin(miraH - h), Math.cos(miraH - h)), -.92, .92);
    miraYaw += (dMira - miraYaw) * Math.min(1, dtC * 6.5);
    miraPitch += (clamp(miraP, -.38, .38) - miraPitch) * Math.min(1, dtC * 6.5);

    const correAntes = corre;
    corre = Math.max(0, Math.min(1, corre + (v > (corre ? 2.65 : 2.95) ? dt : -dt) * 5));
    const ciclo = corre > 0 ? LADOS.map((_, i) => zancadaCarrera(v, fase + i * .5)) : null;
    if (ciclo) fase = (fase + dt * ciclo[0].ciclos) % 1; else fase = .3; // al arrancar, el primer pie sale volando
    // cadencia y zancada humanas: pasos proporcionados (55-72 cm) para evitar que el pie se quede atras clavado
    const pasosS = (1.28 + .58 * v) / pasoK, zBase = Math.max(.22, Math.min(.72, v / pasosS));
    const zancadaI = zBase * (1 - cojeaS * .24), zancadaD = zBase * (1 + cojeaS * .06);
    const duraDe = i => {
      const z = i === 0 ? zancadaI : zancadaD;
      return Math.max(.18, Math.min(.40, .74 * z / Math.max(v, .42))); // el pie vuela ~37 % del ciclo
    };
    const falta = LADOS.map((_, i) => {
      const sl = i === 0 ? pieLado : -pieLado, c = casa(sl), dura = duraDe(i);
      return Math.hypot(pies[i].x - c.x - f.x * v * dura * .45, pies[i].z - c.z - f.z * v * dura * .45);
    });
    // corriendo del todo, los pies van donde dice el ciclo sin resbalar al entrar en carrera
    if (corre >= 1) LADOS.forEach((_, i) => {
      const sl = i === 0 ? pieLado : -pieLado, c = casa(sl), q = pies[i], g = ciclo[i];
      if (correAntes < 1 && q.t >= 1 && g.apoyo) q.clavado = true;
      if (!(g.apoyo && q.clavado)) { q.x = c.x + f.x * g.s; q.z = c.z + f.z * g.s; q.y = suelo(q.x, q.z); }
      q.clavado = g.apoyo; q.t = g.apoyo ? 1 : g.t * .999; q.de = { x: q.x, y: q.y, z: q.z }; apoyo[i] = 1;
    });
    else for (const p of pies) p.clavado = false;
    if (corre < 1) for (const i of falta[0] >= falta[1] ? [0, 1] : [1, 0]) {
      const p = pies[i], otro = pies[1 - i], sl = i === 0 ? pieLado : -pieLado, slO = i === 0 ? -pieLado : pieLado, dura = duraDe(i), zan = i === 0 ? zancadaI : zancadaD;
      const c0 = casa(sl), cO = casa(slO), atras = (c0.x - p.x) * f.x + (c0.z - p.z) * f.z, dist0 = Math.hypot(p.x - c0.x, p.z - c0.z);
      const otroAtras = (cO.x - otro.x) * f.x + (cO.z - otro.z) * f.z;
      const cruzados = ((pies[0].x - pies[1].x) * lado.x + (pies[0].z - pies[1].z) * lado.z) < -.02;
      // si ambos pies empiezan juntos (arranque desde parado), el primer paso sale pronto para que el otro no se quede clavado atras
      const arranque = v > .25 && otroAtras > -.04;
      const umbral = v > .15 ? (arranque ? zan * .46 : zan * .78) : .14;
      if (p.t >= 1 && ((otro.t >= 1 && (falta[i] > umbral || (v > .15 && atras > zan * .45) || dist0 > .46 || (cruzados && v < .5))) || (v > 2.4 && atras > .52))) {
        p.t = 0; p.de = { x: p.x, z: p.z, y: p.y };
      }
      if (p.t < 1) {
        // si el pie de apoyo se queda demasiado atras (ej. giro brusco o salto de dt), acelera el cierre del paso en vuelo
        const distOtro = otro.t >= 1 ? Math.hypot(otro.x - cO.x, otro.z - cO.z) : 0;
        const apura = distOtro > .44 ? 1.38 : 1;
        p.t = Math.min(1, p.t + dtC * apura / dura);
        const c = casa(sl), ya = v * dura * (1 - p.t) * .88 + (v > .15 ? zan * .45 : 0);
        const a = { x: c.x + f.x * ya, z: c.z + f.z * ya }, k = suave(p.t);
        p.x = p.de.x + (a.x - p.de.x) * k; p.z = p.de.z + (a.z - p.de.z) * k;
        // arco natural y bajo al andar (4.5-7 cm de despeje real, pico temprano tras el despegue de puntera)
        const arco = Math.sin(Math.PI * Math.pow(p.t, .72));
        const elev = Math.min(.15, (.044 + .018 * v) * (i === 0 ? 1 - cojeaS * .22 : 1));
        const syA = suelo(a.x, a.z);
        p.y = p.de.y + (syA - p.de.y) * k + arco * elev;
        apoyo[i] = p.t >= 1 ? 0 : apoyo[i];
      } else {
        apoyo[i] = Math.min(1, apoyo[i] + dtC);
      }
    }
    // inclinacion natural y contenida (sin picos por cambio de rumbo o parada brusca)
    const vPrev = vSuave;
    vSuave += (v - vSuave) * Math.min(1, dtC * 6);
    const acel = clamp((vSuave - vPrev) / dtC, -2.5, 2.5);
    const dh = Math.atan2(Math.sin(h - hAntes), Math.cos(h - hAntes)) / dtC;
    hAntes = h;
    giroSuave += (clamp(dh, -3.5, 3.5) - giroSuave) * Math.min(1, dtC * 5);
    const k = Math.min(1, dtC * 5.5);
    const metaInc = clamp(vSuave * .022 + acel * .014 + erguido + sustoS * .12 + enfado * .04 + cojeaS * .09, -.09, .26) + corre * .13;
    const cojeaLad = cojeaS * .11 * (pies[0].t >= 1 ? -1 : .45);
    const metaLad = clamp(-giroSuave * Math.min(vSuave, 4) * .009 + cojeaLad, -.12, .12);
    inclina += (metaInc - inclina) * k;
    ladeo += (metaLad - ladeo) * k;

    // suavizado rapido de la cota del suelo: evita saltos secos al subir o bajar un bordillo de 14 cm
    const baseRaw = suelo(x, z);
    if (baseS === null || Math.abs(baseRaw - baseS) > .35) baseS = baseRaw;
    else baseS += (baseRaw - baseS) * Math.min(1, dtC * 16);
    const base = baseS;

    // el pie que se queda atras levanta el talon: la pierna alcanza mas y la cadera describe un pendulo invertido natural
    const talon = i => { if (pies[i].t < 1 || corre > 0) return 0; const a = (x - pies[i].x) * f.x + (z - pies[i].z) * f.z; return clamp((a - .08) * .32, 0, .085); };
    const alcance = (MUSLO + PIERNA) * .995;
    let cadera = base + TOBILLO + alcance - .022 - Math.min(.042, vSuave * .016) - cojeaS * .025;
    const minimo = base + TOBILLO + .75;
    for (let i = 0; i < 2; i++) {
      if (pies[i].t < 1) continue;
      const sl = i === 0 ? pieLado : -pieLado, c = casa(sl), d = Math.min(.55, Math.hypot(pies[i].x - c.x, pies[i].z - c.z));
      const py = clamp(pies[i].y, base - .22, base + .22);
      cadera = Math.min(cadera, py + TOBILLO + talon(i) + Math.sqrt(Math.max(.09, alcance * alcance - d * d)));
    }
    cadera = Math.max(minimo, cadera);
    // corriendo: rodillas algo flexionadas, baja al pisar y sube en el vuelo
    if (corre > 0) cadera += (base + TOBILLO + alcance - .09 - .035 * Math.cos(4 * Math.PI * (fase - ciclo[0].D / 2)) - cadera) * corre;

    reloj += dtC;
    const quieto = Math.max(0, 1 - vSuave * 2.5), anda = Math.min(1, vSuave / 1.15);
    const vuelo = i => pies[i].t < 1 ? Math.sin(Math.PI * pies[i].t) : 0;
    const pesoMeta = (vuelo(1) - vuelo(0)) * .030 * caderaK * anda + Math.sin(reloj * .45) * .014 * quieto - cojeaS * .035 * (pies[0].t >= 1 ? 1 : -.3);
    pesoS += (pesoMeta - pesoS) * Math.min(1, dtC * 10);
    // pendulo invertido: absorbe peso al apoyar talon (~1.8 cm) y se eleva suavemente en apoyo medio
    const carga = (i => { const u = apoyo[i] / .17; return u < 1 ? Math.sin(Math.PI * u) : 0; });
    const amort = (carga(0) * (1 + cojeaS * .75) + carga(1)) * .018 * anda;
    const bote = (Math.max(vuelo(0), vuelo(1)) * .017 * AN.bote * anda - amort) * (1 - corre);
    // donde queda cada tobillo: el de andar, mezclado con el del ciclo de carrera
    const tobillos = LADOS.map((_, i) => {
      const p = pies[i], A = { x: p.x, y: p.y + TOBILLO + talon(i), z: p.z };
      if (corre <= 0) return A;
      const sl = i === 0 ? pieLado : -pieLado, c = casa(sl), g = ciclo[i], fijo = corre >= 1 && g.apoyo, x1 = fijo ? p.x : c.x + f.x * g.s, z1 = fijo ? p.z : c.z + f.z * g.s;
      return { x: A.x + (x1 - A.x) * corre, y: A.y + (suelo(x1, z1) + TOBILLO + g.alto - A.y) * corre, z: A.z + (z1 - A.z) * corre };
    });
    const zan = LADOS.map((_, i) => { const sl = i === 0 ? pieLado : -pieLado, c = casa(sl); return (tobillos[i].x - c.x) * f.x + (tobillos[i].z - c.z) * f.z; });
    const torsion = clamp((zan[0] - zan[1]) * .16 * caderaK, -.15, .15);
    const yaw = qy(h);
    const cintura = mulq(qy(h - torsion * .9), mulq(ang('x', inclina * .35), ang('z', -pesoS * 1.15)));
    const tronco = mulq(qy(h + torsion * .95 + miraYaw * .16), mulq(ang('x', inclina * .75), ang('z', ladeo + pesoS * .55 * AN.hombros)));
    const pelvis = { x: x + lado.x * pesoS, y: cadera + .06 + bote, z: z + lado.z * pesoS };
    const sobre = (o, q, p) => suma(o, rota(q, { x: p[0], y: p[1], z: p[2] }));
    const pon = (n, p, q) => { const c = cuerpos[n] || (cuerpos[n] = { p, q, translation() { return this.p; }, rotation() { return this.q; } }); c.p = p; c.q = q; };
    pon('pelvis', pelvis, cintura);
    const pecho = sobre(pelvis, tronco, [0, .34 + Math.sin(reloj * (1.7 + sustoS * 1.4)) * (.006 * quieto + .004 * sustoS), 0]);
    pon('pecho', pecho, tronco);
    // cabeza estabilizada respecto al horizonte y orientada hacia el objetivo de atencion (miraH, miraP)
    const cabIdle = miraH === null ? Math.sin(reloj * .23) * .20 * quieto : 0;
    const cabYaw = h + torsion * .15 + miraYaw * .84 + cabIdle;
    const cabPitch = inclina * .18 + AN.cabeza * (1 - corre * .7) + miraPitch + Math.sin(reloj * 1.9) * .025 * gestoS;
    pon('cabeza', sobre(pecho, tronco, [0, .37, 0]), mulq(qy(cabYaw), mulq(ang('x', cabPitch), ang('z', -ladeo * .35 + Math.sin(reloj * .9) * .03 * gestoS))));

    LADOS.forEach(([n, l], i) => {
      const sl = i === 0 ? pieLado : -pieLado, c = casa(sl), hombro = sobre(pecho, tronco, [l > 0 ? .23 : -.23, .14, 0]);
      // la articulacion de la cadera gira con la pelvis para que los muslos acompanen el balanceo real
      const H = sobre(pelvis, cintura, [sl, -.06, 0]);
      const out = (l > 0 ? 1 : -1) * clamp(puntaPie * .75, -.05, .14);
      const poloRodilla = { x: f.x + lado.x * out, y: 0, z: f.z + lado.z * out };
      const [K, A] = piernaIK(H, tobillos[i], poloRodilla);
      pon('muslo' + n, medio(H, K), mulq(desdeAbajo(unit(resta(K, H))), yaw));
      pon('pierna' + n, medio(K, A), mulq(desdeAbajo(unit(resta(A, K))), yaw));

      // pie: despega de puntera, pasa rasante, llega de talon (dorsiflexion) y rueda suave hasta apoyar la planta
      let punta = 0;
      if (pies[i].t < 1) {
        const pt = pies[i].t;
        punta = pt < .35 ? Math.sin(pt / .35 * Math.PI) * .32 * anda : -Math.sin((pt - .35) / .65 * Math.PI * .5) * .24 * anda;
      } else {
        const rTalon = Math.max(0, 1 - apoyo[i] / .12);
        const atras = (c.x - pies[i].x) * f.x + (c.z - pies[i].z) * f.z;
        const empuj = Math.max(0, Math.min(1, (atras - .08) * 3.8)) * .24 * anda;
        punta = -rTalon * .18 * anda + empuj;
      }
      if (corre > 0) { const g = ciclo[i]; punta += ((g.apoyo ? -.1 + .55 * g.t * g.t : .45 * (1 - g.t) - .22 * g.t) - punta) * corre; }
      const qp = mulq(qy(h + (l > 0 ? -puntaPie : puntaPie) * (1 - corre)), ang('x', punta));
      pon('pie' + n, suma(A, rota(qp, { x: 0, y: .2, z: 0 })), qp);

      // brazos con pendulo contralateral simetrico (diferencia entre ambas piernas) + gestos
      const metaB = clamp((zan[i] - zan[1 - i]) * .58 * brazoK, -.62, .62) + Math.sin(reloj * 1.7 + i * 2.6) * .02 * quieto;
      velBrazo[i] += ((metaB - brazos[i]) * 82 - velBrazo[i] * 12.5) * dtC;
      brazos[i] = clamp(brazos[i] + velBrazo[i] * dtC, -.82, .82);
      // corriendo el brazo va a la par de la pierna contraria: el muelle de andar llegaria tarde
      let giroB = brazos[i] + (.72 * Math.cos(2 * Math.PI * (fase + i * .5)) + .22 - brazos[i]) * corre;
      let ab = (l > 0 ? .11 : -.11) * (1 + Math.max(0, giroB) * .35 - Math.max(0, -giroB) * .18);
      let giroA = 0;

      const metaA = -(.24 - codoBase - .24 + Math.max(0, -brazos[i]) * .58 + Math.max(0, velBrazo[i]) * .04 + Math.min(1.05, Math.max(0, vSuave - 1.8) * .48));
      velAnte[i] += ((metaA - antes[i]) * 110 - velAnte[i] * 14) * dtC;
      antes[i] = clamp(antes[i] + velAnte[i] * dtC, -1.6, -.12);
      giroA = antes[i] + (-1.5 + .25 * Math.max(0, giroB) - antes[i]) * corre;

      // susto: brazos ligeramente alzados y tensos
      if (sustoS > .02) {
        giroB += (-.38 - giroB) * sustoS * .35;
        giroA += (-1.2 - giroA) * sustoS * .45;
      }
      // conversacion / enfado: gestos alternos naturales con las manos
      if (gestoS > .02) {
        const wave = Math.sin(reloj * (enfado > .3 ? 7.2 : 3.4) + i * 2.4);
        giroB += (-.58 + wave * .26 - giroB) * gestoS * (l < 0 ? .8 : .52);
        giroA += (-.95 - Math.abs(wave) * .35 - giroA) * gestoS * (l < 0 ? .85 : .55);
        ab += (l > 0 ? .12 : -.12) * gestoS;
      }
      // mano izquierda protegiendo costado al cojear
      if (cojeaS > .05 && l > 0 && manosS < .1) {
        giroB += (-.32 - giroB) * cojeaS * .6;
        giroA += (-.85 - giroA) * cojeaS * .7;
      }
      // movil, cigarro o paraguas (mano derecha)
      if (l < 0 && paraguasS > .02) {
        giroB += (-.42 - giroB) * paraguasS;
        giroA += (-1.18 - giroA) * paraguasS;
        ab += (-.12 - ab) * paraguasS;
      } else {
        const mr = l < 0 ? Math.max(movilS, fumaS) : 0;
        if (mr > .02) {
          giroB += (-.62 - giroB) * mr;
          giroA += (-2.05 - giroA) * mr;
          ab += (-.28 - ab) * mr;
        }
      }
      if (agarraS > .02) { // sujeta a alguien: brazos al frente, con tirones
        giroB += (-1.3 + Math.sin(reloj * 11 + i * 2) * .12 - giroB) * agarraS;
        giroA += (-.45 - giroA) * agarraS;
        ab += ((l > 0 ? -.04 : .04) - ab) * agarraS;
      }
      // manos arriba (atraco / pistola)
      if (manosS > .02) {
        giroB += (-2.65 - giroB) * manosS;
        ab += ((l > 0 ? .36 : -.36) - ab) * manosS;
        giroA += (-.35 - giroA) * manosS;
      }
      const brazo = mulq(tronco, mulq(ang('z', ab), mulq(ang('x', giroB), ang('y', l > 0 ? -.16 : .16)))), codo = sobre(hombro, brazo, [0, -.31, 0]);
      pon('brazo' + n, medio(hombro, codo), brazo);
      if (agarraEn && agarraS > .35) { // las manos van al pecho de quien tiene sujeto: el codo sale solo
        const T = { x: agarraEn[0] + lado.x * l * 1.25, y: agarraEn[1] + Math.sin(reloj * 9 + i * 2.1) * .05, z: agarraEn[2] + lado.z * l * 1.25 }, v = resta(T, hombro), d = Math.max(.08, Math.min(.598, largo(v))), u = unit(v), cos = (.31 * .31 + d * d - .29 * .29) / (2 * .31 * d), sen = Math.sqrt(Math.max(0, 1 - cos * cos)), polo = { x: lado.x * l * 5 - f.x * .2, y: -1, z: lado.z * l * 5 - f.z * .2 }, n2 = unit(resta(polo, por(u, punto(polo, u))));
        const C = suma(hombro, suma(por(u, .31 * cos), por(n2, .31 * sen))), M = suma(hombro, por(u, d)), du = unit(resta(M, C)); pon('brazo' + n, medio(hombro, C), mulq(desdeAbajo(unit(resta(C, hombro))), yaw)); pon('ante' + n, suma(C, por(du, .15)), mulq(desdeAbajo(du), yaw)); return;
      }
      const ante = mulq(brazo, ang('x', giroA));
      pon('ante' + n, sobre(codo, ante, [0, -.15, 0]), ante);
    });
    centro = pelvis; partes = cuerpos;
  }
  return { actualiza, cuerpos, posicion: () => centro, get pies() { return pies; } };
}
