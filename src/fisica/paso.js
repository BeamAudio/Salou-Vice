// Andar por reglas, sin clips: cada pie esta apoyado (clavado en el suelo) o dando un paso hacia donde va a hacer falta.
// La pierna resuelve sola sus angulos para llegar al pie, la cadera baja lo que las piernas obligan y los brazos
// contrapesan a los pies. Entrega las mismas partes que el muneco fisico, asi se dibuja igual.
import { rota, mulq, qy, suma, resta, por, punto, largo } from './mat.js';

export const MUSLO = .42, PIERNA = .40, TOBILLO = .10;
const LADOS = [['I', .1], ['D', -.1]];
const suave = t => t * t * (3 - 2 * t);
const unit = v => { const l = largo(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const medio = (a, b) => por(suma(a, b), .5);
const ang = (eje, a) => { const s = Math.sin(a / 2); return { x: eje === 'x' ? s : 0, y: 0, z: eje === 'z' ? s : 0, w: Math.cos(a / 2) }; };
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

export function creaAndante() {
  let pies = null, vAntes = 0, hAntes = 0, inclina = 0, ladeo = 0, partes = null, centro = { x: 0, y: 0, z: 0 };
  const cuerpos = {}, brazos = [0, 0];
  let reloj = Math.random() * 40;
  function actualiza(dt, { x, z, h, v = 0 }, suelo) {
    const f = { x: Math.sin(h), y: 0, z: Math.cos(h) }, lado = { x: Math.cos(h), y: 0, z: -Math.sin(h) };
    const casa = l => ({ x: x + lado.x * l, z: z + lado.z * l });
    if (!pies || pies.some(p => Math.hypot(p.x - x, p.z - z) > 1.6)) pies = LADOS.map(([, l]) => { const c = casa(l); return { x: c.x, z: c.z, y: suelo(c.x, c.z), t: 1 }; });
    const zancada = Math.min(1.25, .24 + .27 * v), dura = Math.max(.18, Math.min(.45, zancada / (2 * v + .35)));
    // quien esta mas lejos de donde deberia pide paso primero
    const falta = LADOS.map(([, l], i) => { const c = casa(l); return Math.hypot(pies[i].x - c.x - f.x * v * dura * .5, pies[i].z - c.z - f.z * v * dura * .5); });
    for (const i of falta[0] >= falta[1] ? [0, 1] : [1, 0]) {
      const p = pies[i], otro = pies[1 - i];
      // un pie que se queda fuera del alcance de la pierna se despega aunque el otro vaya en el aire (correr)
      const c0 = casa(LADOS[i][1]), atras = (c0.x - p.x) * f.x + (c0.z - p.z) * f.z;
      if (p.t >= 1 && ((otro.t >= 1 && falta[i] > (v > .15 ? zancada * .5 : .14)) || (v > 2.6 && atras > .32))) {
        p.t = 0; p.de = { x: p.x, z: p.z, y: p.y };
      }
      if (p.t < 1) {
        p.t = Math.min(1, p.t + dt / dura);
        const c = casa(LADOS[i][1]), ya = v * dura * (1 - p.t) + (v > .15 ? zancada * .5 : 0);
        const a = { x: c.x + f.x * ya, z: c.z + f.z * ya }, k = suave(p.t);
        p.x = p.de.x + (a.x - p.de.x) * k; p.z = p.de.z + (a.z - p.de.z) * k;
        p.y = p.de.y + (suelo(a.x, a.z) - p.de.y) * k + Math.sin(Math.PI * p.t) * Math.min(.22, .07 + .02 * v);
      }
    }
    // el tronco se inclina hacia donde acelera y hacia dentro en las curvas
    const acel = (v - vAntes) / Math.max(dt, 1e-3), giro = Math.atan2(Math.sin(h - hAntes), Math.cos(h - hAntes)) / Math.max(dt, 1e-3);
    vAntes = v; hAntes = h;
    const k = Math.min(1, dt * 6);
    inclina += (Math.max(-.2, Math.min(.35, v * .035 + acel * .03)) - inclina) * k;
    ladeo += (Math.max(-.18, Math.min(.18, -giro * v * .02)) - ladeo) * k;
    // la cadera baja hasta que las dos piernas llegan
    const base = suelo(x, z), alcance = (MUSLO + PIERNA) * .997;
    let cadera = base + TOBILLO + alcance - .01 - Math.min(.07, v * .012);
    const minimo = base + TOBILLO + .74;
    for (let i = 0; i < 2; i++) {
      if (pies[i].t < 1) continue; // el pie que va en el aire no sujeta la cadera
      const c = casa(LADOS[i][1]), d = Math.hypot(pies[i].x - c.x, pies[i].z - c.z);
      cadera = Math.min(cadera, pies[i].y + TOBILLO + Math.sqrt(Math.max(.09, alcance * alcance - d * d)));
    }
    cadera = Math.max(minimo, cadera);
    // lo que hace que no parezca un robot: el peso cae sobre la pierna que apoya, la cadera sube al pasar la otra y gira con el
    // paso, el pecho gira al contrario y, parado, respira y cambia de pierna
    reloj += dt;
    const quieto = Math.max(0, 1 - v * 2.5), anda = Math.min(1, v / 1.2);
    const vuelo = i => pies[i].t < 1 ? Math.sin(Math.PI * pies[i].t) : 0;
    const peso = (vuelo(1) - vuelo(0)) * .03 * anda + Math.sin(reloj * .45) * .022 * quieto;
    const bote = Math.max(vuelo(0), vuelo(1)) * .022 * anda;
    const zan = LADOS.map(([, l], i) => { const c = casa(l); return (pies[i].x - c.x) * f.x + (pies[i].z - c.z) * f.z; });
    const torsion = Math.max(-.16, Math.min(.16, (zan[0] - zan[1]) * .16));
    const yaw = qy(h), cintura = qy(h - torsion), tronco = mulq(qy(h + torsion * 1.2), mulq(ang('x', inclina), ang('z', ladeo - peso * 1.4)));
    const pelvis = { x: x + lado.x * peso, y: cadera + .06 + bote, z: z + lado.z * peso };
    const sobre = (o, q, p) => suma(o, rota(q, { x: p[0], y: p[1], z: p[2] }));
    const pon = (n, p, q) => { const c = cuerpos[n] || (cuerpos[n] = { p, q, translation() { return this.p; }, rotation() { return this.q; } }); c.p = p; c.q = q; };
    pon('pelvis', pelvis, cintura);
    const pecho = sobre(pelvis, tronco, [0, .34 + Math.sin(reloj * 1.7) * .007 * quieto, 0]);
    pon('pecho', pecho, tronco);
    pon('cabeza', sobre(pecho, tronco, [0, .37, 0]), mulq(qy(h + torsion * .2 + Math.sin(reloj * .23) * .22 * quieto), ang('x', inclina * .3)));
    LADOS.forEach(([n, l], i) => {
      const c = casa(l), hombro = sobre(pecho, tronco, [l > 0 ? .23 : -.23, .14, 0]);
      const H = { x: c.x + lado.x * peso, y: cadera + bote, z: c.z + lado.z * peso }, A = { x: pies[i].x, y: pies[i].y + TOBILLO, z: pies[i].z }, K = rodilla(H, A, f);
      pon('muslo' + n, medio(H, K), mulq(desdeAbajo(unit(resta(K, H))), yaw));
      pon('pierna' + n, medio(K, A), mulq(desdeAbajo(unit(resta(A, K))), yaw));
      // despega de puntera y cae de talon; apoyado, la planta queda paralela al suelo
      const punta = pies[i].t < 1 ? Math.sin(2 * Math.PI * pies[i].t) * .42 * anda : 0, qp = mulq(yaw, ang('x', punta));
      pon('pie' + n, suma(A, rota(qp, { x: 0, y: .2, z: 0 })), qp);
      // el brazo va al contrario que el pie de su lado, con algo de retraso, separado del cuerpo, y el codo se dobla al ir hacia delante
      const meta = Math.max(-.75, Math.min(.75, zan[i] * .95)) + Math.sin(reloj * 1.7 + i * 2.6) * .025 * quieto;
      brazos[i] += (meta - brazos[i]) * Math.min(1, dt * 9);
      const brazo = mulq(tronco, mulq(ang('z', l > 0 ? .1 : -.1), ang('x', brazos[i]))), codo = sobre(hombro, brazo, [0, -.31, 0]);
      pon('brazo' + n, medio(hombro, codo), brazo);
      const ante = mulq(brazo, ang('x', -(.22 + Math.max(0, -brazos[i]) * .6 + Math.min(1.1, Math.max(0, v - 1.8) * .5))));
      pon('ante' + n, sobre(codo, ante, [0, -.15, 0]), ante);
    });
    centro = pelvis; partes = cuerpos;
  }
  return { actualiza, cuerpos, posicion: () => centro, get pies() { return pies; } };
}
