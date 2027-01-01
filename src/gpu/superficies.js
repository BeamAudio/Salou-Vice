// Suelos, fachadas y vegetacion en TSL (vale para WebGPU y, si no lo hay, para WebGL2)
import * as THREE from 'three';
import * as TX from '../tex.js';
import { Fn, float, int, vec2, vec3, vec4, uv, attribute, uniformArray, property, texture, positionWorld, positionGeometry, positionLocal, positionView, positionViewDirection, normalGeometry, normalLocal, normalWorldGeometry, normalViewGeometry,
  cameraPosition, cameraViewMatrix, materialColor, materialOpacity, normalize, dot, max, min, mix, smoothstep, step, fract, floor, abs, sin, cos, pow, clamp, length, reflect, atan, select, dFdx, dFdy, fwidth, mx_noise_float, mx_worley_noise_float } from 'three/tsl';
import { SOL, NOCHE, NIEBLA, VIENTO, REL } from './comun.js';

const azar2 = p => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
const ruido = p => mx_noise_float(p).mul(.5).add(.5);
const vis = q => float(1).sub(smoothstep(.18, .7, max(fwidth(q).x, fwidth(q).y)));
const junta = (q, a) => { const d = vec2(.5).sub(abs(fract(q).sub(.5))), w = fwidth(q); return smoothstep(a, float(a).add(max(w.x, w.y)).add(.001), min(d.x, d.y)); };
const aVista = n => cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();
// relieve: pendientes (sx, sz) en el mundo aplicadas a la normal
const relieve = s => aVista(normalize(normalWorldGeometry.add(vec3(s.x.negate(), 0, s.y.negate()))));

// ---------------------------------------------------------------- calzada, acera, paseo y tierra
export function sueloFoto(m, n, k) {
  const p = positionWorld.xz, manchas = ruido(p.div(9.7)).sub(.5).mul(1.6).add(ruido(p.div(37)).sub(.5).mul(2));
  const cerca = float(1).sub(smoothstep(22, 48, length(positionView)));
  let pendiente = vec2(0);
  m.colorNode = Fn(() => {
    const c = materialColor.rgb.toVar(); c.mulAssign(manchas.mul(k).add(1));
    if (n === 'asph') {
      const piedra = mx_worley_noise_float(p.mul(38)), vp = vis(p.mul(38));
      c.mulAssign(mix(1, float(1.32).sub(piedra.mul(.75)), vp.mul(.75)));
      // grietas finas y parches de otro asfaltado
      const g = abs(mx_noise_float(p.mul(.55).add(mx_noise_float(p.mul(2.3)).mul(.35)))), grieta = float(1).sub(smoothstep(0, .018, g)).mul(smoothstep(.45, .7, ruido(p.mul(.13)))).mul(cerca);
      c.mulAssign(float(1).sub(grieta.mul(.6)));
      const q = p.div(vec2(5.3, 1.9)), h = azar2(floor(q)), d = abs(fract(q).sub(.5));
      c.mulAssign(mix(1, .74, step(.93, h).mul(step(d.x, .4)).mul(step(d.y, .36))));
      c.mulAssign(float(1).sub(smoothstep(.72, .95, ruido(p.mul(.9)).mul(.7).add(ruido(p.mul(4)).mul(.3))).mul(.3)));
    } else if (n === 'pave') {
      const zona = azar2(floor(p.div(96)));
      const q = select(zona.lessThan(.3), p.div(.4), select(zona.lessThan(.55), vec2(p.x.div(.24).add(step(1, p.y.div(.12).mod(2)).mul(.5)), p.y.div(.12)), vec2(p.x.div(.6).add(step(1, p.y.div(.4).mod(2)).mul(.5)), p.y.div(.4))));
      const t1 = select(zona.lessThan(.3), vec3(1.04, 1.01, .96), select(zona.lessThan(.55), vec3(1.14, .82, .66), vec3(1.03, 1.02, 1.0))), t2 = select(zona.lessThan(.3), vec3(.86, .84, .82), select(zona.lessThan(.55), vec3(.92, .64, .52), vec3(.84, .85, .88)));
      const h = azar2(floor(q).add(71)), v = vis(q);
      c.mulAssign(vec3(.9, .88, .85));
      c.mulAssign(mix(t1.add(t2).mul(.5), mix(t1, t2, step(.62, h)).mul(azar2(floor(q).add(3)).mul(.22).add(.89)), v));
      c.mulAssign(mix(1, mix(.52, 1, junta(q, .04)), v));
      c.mulAssign(ruido(p.mul(38)).sub(.5).mul(.3).mul(vis(p.mul(38))).add(1));
      c.mulAssign(float(1).sub(smoothstep(.6, .9, ruido(p.mul(.55)).add(ruido(p.mul(3)).mul(.25))).mul(.2)));
    } else if (n === 'prom') {
      const q = p.div(.12), v = vis(q), onda = p.x.mul(.35).add(p.y.mul(.94)).mul(1.25).add(sin(p.x.mul(.94).sub(p.y.mul(.35)).mul(.9)).mul(1.35)), b = fract(onda.div(3)), w = fwidth(onda.div(3)).add(.002);
      let col = mix(vec3(1.06, 1.0, .88), vec3(1.14, .70, .52), smoothstep(float(.34).sub(w), float(.34).add(w), b)); col = mix(col, vec3(.68, .84, 1.02), smoothstep(float(.67).sub(w), float(.67).add(w), b));
      c.mulAssign(mix(vec3(1), col, float(1).sub(smoothstep(.3, .8, w))));
      c.mulAssign(mix(1, mix(.66, 1, junta(q, .08)).mul(azar2(floor(q)).mul(.22).add(.89)), v));
    } else {
      const s = mx_worley_noise_float(p.mul(9));
      c.mulAssign(vec3(1.75, 1.42, .98).mul(ruido(p.mul(1.7)).sub(.5).mul(.4).add(1)));
      c.mulAssign(mix(1, mix(1.5, .75, smoothstep(.15, .6, s)), vis(p.mul(9))));
    }
    return vec4(c, materialColor.a);
  })();
  // relieve: canto biselado de cada losa; grano en el asfalto y en la tierra
  if (n === 'pave') { const q = p.div(.4), d = fract(q).sub(.5), borde = smoothstep(.38, .5, abs(d)); pendiente = borde.mul(d.sign()).mul(.55).mul(vis(q)).mul(cerca); }
  else { const e = n === 'asph' ? 30 : 11, a = n === 'asph' ? .34 : .5; const h = mx_noise_float(p.mul(e)); pendiente = vec2(mx_noise_float(p.mul(e).add(vec2(.35, 0))).sub(h), mx_noise_float(p.mul(e).add(vec2(0, .35))).sub(h)).mul(a * 2).mul(vis(p.mul(e))).mul(cerca); }
  if (n !== 'prom') m.normalNode = relieve(pendiente);
  return m;
}

// ---------------------------------------------------------------- piezas de suelo por capas (aceras interiores, jardines...)
export function sueloCapas(m, T) {
  const capa = attribute('capa', 'float'), p = positionWorld.xz, vC = floor(capa.add(.5));
  m.colorNode = Fn(() => {
    const e = select(vC.lessThan(1.5), float(2.7), float(2.3)), m1 = ruido(p.div(7.7)).sub(.5), m2 = ruido(p.div(31)).sub(.5);
    const a = texture(T, p.div(e)).depth(int(vC)).rgb, b = texture(T, p.yx.div(e.mul(3.7))).depth(int(vC)).rgb;
    const c = materialColor.rgb.mul(mix(a, b, .35)).mul(m1.mul(1.1).add(m2.mul(1.6)).add(1)).mul(ruido(p.mul(19)).sub(.5).mul(.34).mul(vis(p.mul(19))).add(1)).toVar();
    c.mulAssign(mix(vec3(1), vec3(1.35, 1.12, .72), clamp(m2.mul(3).add(.18), 0, .6).mul(step(1.5, vC))));
    return vec4(c, materialColor.a);
  })();
  const h = mx_noise_float(p.mul(9)); m.normalNode = relieve(vec2(mx_noise_float(p.mul(9).add(vec2(.35, 0))).sub(h), mx_noise_float(p.mul(9).add(vec2(0, .35))).sub(h)).mul(.9).mul(vis(p.mul(9))));
  return m;
}

// ---------------------------------------------------------------- terreno: mezcla segun el mapa
export function terreno(m, M, clsTex, ruidoTex, T) {
  const W = positionWorld, p0 = W.xz, n = q => texture(ruidoTex, q).r;
  m.colorNode = Fn(() => {
    const n3 = n(p0.yx.div(17)), n4 = n(p0.yx.div(43)), n1 = n(p0.div(5.3)), n2 = n(p0.div(71));
    const pg = p0.sub(vec2(M.X0, M.Z0)).div(M.R).sub(.5).add(vec2(n1, n(p0.yx.div(4.1))).sub(.74).mul(.9)), sz = vec2(M.rw, M.rh), base = floor(pg).add(.5), f = smoothstep(.25, .75, fract(pg));
    const w = [0, 1, 2, 3, 4, 5].map(() => float(0).toVar()), tinte = vec3(0).toVar();
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const peso = (dx ? f.x : float(1).sub(f.x)).mul(dz ? f.y : float(1).sub(f.y)), c = int(texture(clsTex, base.add(vec2(dx, dz)).div(sz)).r.mul(255).add(.5));
      const es = k => float(c.equal(int(k))), alguno = (...L) => L.map(es).reduce((a, b) => a.add(b));
      const e1 = es(1), hierba = alguno(2, 10, 11, 13), bosque = es(3), tierra = alguno(4, 5), losa = alguno(6, 7), grava = es(8), c12 = es(12), c14 = es(14), c15 = es(15), c16 = es(16);
      const resto = float(1).sub(e1.add(hierba).add(bosque).add(tierra).add(losa).add(grava).add(c12).add(c14).add(c15).add(c16));
      const g12 = smoothstep(.58, .88, n3), g14 = smoothstep(.52, .86, n4), g15 = smoothstep(.62, .92, n3), gr = smoothstep(.6, .9, n3);
      w[0].addAssign(peso.mul(tierra.add(c12.mul(float(1).sub(g12))).add(c15.mul(float(1).sub(g15.mul(.5)))).add(resto.mul(float(1).sub(gr.mul(.8))))));
      w[1].addAssign(peso.mul(e1));
      w[2].addAssign(peso.mul(hierba.add(bosque.mul(.4)).add(c12.mul(g12)).add(c15.mul(g15).mul(.5)).add(resto.mul(gr).mul(.8))));
      w[3].addAssign(peso.mul(losa.add(c14.mul(float(1).sub(g14.mul(.55)))).add(c16)));
      w[4].addAssign(peso.mul(bosque.mul(.6)));
      w[5].addAssign(peso.mul(grava.add(c14.mul(g14).mul(.55))));
      const blanco = e1.add(es(2));
      tinte.addAssign(vec3(1).mul(blanco).add(alguno(13, 10).mul(vec3(1.12, 1, .86))).add(es(11).mul(vec3(.95, 1.12, .9))).add(bosque.mul(vec3(.82, .86, .72))).add(es(5).mul(vec3(1, .86, .72))).add(es(4).mul(vec3(1, .95, .82)))
        .add(es(6).mul(.82)).add(es(7)).add(grava.mul(vec3(.86, .82, .76))).add(c12.mul(vec3(.95, .95, .8))).add(c14.mul(mix(vec3(.95, .94, .92), vec3(.8), g14))).add(c15.mul(vec3(1, .97, .9))).add(c16.mul(vec3(.66, .66, .67))).add(resto.mul(vec3(1, .97, .85))).mul(peso));
    }
    const dx = dFdx(p0), dy = dFdy(p0);
    const m1 = (esc, capa) => texture(T, p0.div(esc)).depth(int(capa)).grad(dx.div(esc), dy.div(esc)).rgb;
    const m2 = (esc, capa) => texture(T, p0.yx.div(esc)).depth(int(capa)).grad(dx.yx.div(esc), dy.yx.div(esc)).rgb;
    const q0 = mix(m1(3.1, 0), m2(13, 0), .35);
    const b = mix(vec3(dot(q0, vec3(.3, .59, .11))), q0, .58).mul(vec3(.99, .95, .9)).mul(w[0]).toVar();
    b.addAssign(m1(2.7, 1).mul(w[1]).mul(mix(1, .72, float(1).sub(step(.35, W.y)))));
    b.addAssign(mix(m1(2.3, 2), m2(9.7, 2), .35).mul(w[2]));
    b.addAssign(m1(3.2, 3).mul(w[3])); b.addAssign(m1(2.9, 4).mul(w[4])); b.addAssign(m1(3.7, 5).mul(w[5]));
    // detalle de cerca: grano, piedrecitas, ondas de arena, cesped a manchas con flores
    const cerca = float(1).sub(smoothstep(18, 40, length(positionView)));
    b.mulAssign(ruido(p0.mul(17)).sub(.5).mul(.36).mul(vis(p0.mul(17))).mul(cerca).add(1));
    const piedra = float(1).sub(smoothstep(.06, .2, mx_worley_noise_float(p0.mul(6))));
    b.mulAssign(mix(1, mix(.55, 1.6, step(.5, azar2(floor(p0.mul(6))))), piedra.mul(w[0].add(w[5])).mul(cerca).mul(.8)));
    b.mulAssign(sin(p0.x.mul(.8).add(p0.y.mul(.6)).mul(11).add(ruido(p0.mul(.8)).mul(7))).mul(.11).mul(w[1]).mul(cerca).mul(vis(p0.mul(3))).add(1));
    const verde = smoothstep(.3, .7, ruido(p0.mul(.35)));
    b.mulAssign(mix(vec3(1), mix(vec3(1.18, 1.08, .68), vec3(.8, 1.06, .86), verde), w[2].mul(.6)));
    const flor = float(1).sub(smoothstep(.08, .16, mx_worley_noise_float(p0.mul(4.6)))).mul(smoothstep(.62, .75, ruido(p0.mul(.21)))).mul(w[2]).mul(cerca);
    b.assign(mix(b, mix(vec3(.95, .95, .9), vec3(.98, .78, .12), step(.5, azar2(floor(p0.mul(4.6))))), flor));
    return vec4(b.mul(tinte).mul(n2.mul(.52).add(.62)).mul(n3.mul(.38).add(.72)), 1);
  })();
  const h = mx_noise_float(p0.mul(5)); m.normalNode = relieve(vec2(mx_noise_float(p0.mul(5).add(vec2(.35, 0))).sub(h), mx_noise_float(p0.mul(5).add(vec2(0, .35))).sub(h)).mul(1.1).mul(vis(p0.mul(5))));
  return m;
}

// ---------------------------------------------------------------- fachadas: atlas de fotos con hueco interior, sombra, reflejos y luces
export function fachada(m, T, ntex) {
  const hue = uniformArray(TX.HUECOS.r, 'vec4'), hon = uniformArray(Array.from(TX.HUECOS.d), 'float');
  const emi = property('vec3', 'femi');
  const vF = attribute('fuv', 'vec2'), vT = attribute('tint', 'vec3'), vL = attribute('lay', 'vec3'), vWp = positionGeometry, vNw = normalGeometry;
  m.colorNode = Fn(() => {
    const cell = floor(vF), fu = vF.sub(cell), mt = floor(vL.z.div(100).add(.001)), sd = vL.z.sub(mt.mul(100));
    const h = fract(sin(dot(cell.add(vec2(sd, sd.mul(1.7))), vec2(12.9898, 78.233))).mul(43758.5453)), hd = fract(h.mul(17.3));
    const ly = floor(select(cell.y.lessThan(.5), vL.x, vL.y).add(.5)).toVar(), es = k => ly.equal(float(k));
    const nuevo = select(es(24).and(hd.greaterThan(.72)), select(hd.greaterThan(.9), float(22), float(25)), select(es(25).and(hd.greaterThan(.5)), float(24), select(es(27).and(hd.greaterThan(.7)), select(hd.greaterThan(.86), float(2), float(4)),
      select(es(4).and(hd.greaterThan(.75)), float(27), select(es(0).and(hd.greaterThan(.86)), float(22), select(es(30).and(hd.greaterThan(.16)), select(hd.greaterThan(.9), float(13), float(12)), ly))))));
    ly.assign(nuevo);
    const il = int(ly), gx = dFdx(vF), gy = dFdy(vF), foto = (q, capa) => texture(T, q).depth(int(capa)).grad(gx, gy);
    const t = foto(vF, ly).toVar(), vd = length(positionView);
    const dentro = (q, r) => q.x.greaterThan(r.x).and(q.x.lessThan(r.z)).and(q.y.greaterThan(r.y)).and(q.y.lessThan(r.w));
    const r0 = hue.element(il.mul(2)), rc = select(dentro(fu, r0), r0, hue.element(il.mul(2).add(1)));
    const enHueco = vd.lessThan(95).and(t.a.lessThan(.76)).and(dentro(fu, rc));
    const fd = hon.element(il).mul(float(1).sub(smoothstep(55, 95, vd))), N = normalize(vNw), V = normalize(vWp.sub(cameraPosition)), Tg = vec3(N.z, 0, N.x.negate());
    const vn = max(dot(V, N).negate(), .16), vt = vec2(dot(V, Tg).div(3.2), V.y.div(3)).div(vn), q = fu.add(vt.mul(fd)), q_in = dentro(q, rc);
    const t2 = foto(cell.add(q), ly), ve = q_in.and(t2.a.lessThan(.76));
    const jam = select(enHueco, select(q_in, select(t2.a.lessThan(.76), float(0), float(1)), select(q.y.greaterThanEqual(rc.w), float(.62), select(q.y.lessThanEqual(rc.y), float(1.25), float(1)))), float(0)).toVar();
    t.assign(select(enHueco.and(ve), t2, t));
    t.assign(select(jam.greaterThan(0), vec4(.86, .86, .86, 1), t));
    const sn = dot(SOL, N), z = q.add(vec2(dot(SOL, Tg).div(3.2), SOL.y.div(3)).div(max(sn, .12)).mul(fd)), e = min(min(z.x.sub(rc.x), rc.z.sub(z.x)), rc.w.sub(z.y));
    const som = select(enHueco.and(jam.equal(0)).and(sn.greaterThan(.02)).and(fd.greaterThan(.01)), mix(.46, 1, smoothstep(-.004, .012, e)), float(1));
    const tw = clamp(t.a.sub(.5).mul(2), 0, 1), gl = select(jam.greaterThan(0), float(0), clamp(float(1).sub(t.a.mul(2.6)), 0, 1));
    const mc = select(mt.lessThan(1.5), float(34), select(mt.lessThan(2.5), float(32), float(33)));
    const w = mix(t.rgb, foto(vF, mc).rgb.mul(1.06), tw.mul(step(.5, mt)).mul(float(1).sub(step(.001, jam))));
    const c = w.mul(mix(vec3(1), vT, tw)).mul(som).toVar();
    c.mulAssign(select(jam.greaterThan(0), jam.mul(.66), float(1)));
    const k1 = vec2(2.4, 2.25), k2 = k1.mul(4.7), grano = texture(ntex, vF.mul(k1)).grad(gx.mul(k1), gy.mul(k1)).r.mul(.65).add(texture(ntex, vF.mul(k2)).grad(gx.mul(k2), gy.mul(k2)).r.mul(.35));
    c.mulAssign(grano.sub(.78).mul(.6).mul(float(1).sub(smoothstep(12, 30, vd))).mul(float(1).sub(gl)).add(1));
    c.mulAssign(select(gl.greaterThan(.5).and(cell.y.greaterThan(.5)), fract(h.mul(7)).mul(.75).add(.62), float(1)));
    const bajo = ly.greaterThan(13.5).and(ly.lessThan(20.5)).or(es(31));
    // reflejo: cielo arriba, linea de tejados y fachadas de enfrente, calle abajo
    const rf = normalize(reflect(V, N).add(vec3(h.sub(.5), hd.sub(.5).mul(.5), hd.sub(.5)).mul(.045))), cg = max(dot(V, N).negate(), 0), F0 = select(cell.y.lessThan(.5).and(bajo), float(.24), float(.10)), ff = F0.add(float(1).sub(F0).mul(pow(float(1).sub(cg), 4)));
    const az = atan(rf.z, rf.x).mul(5).add(vWp.x.mul(.03)).add(vWp.z.mul(.021)), ha = fract(sin(floor(az).mul(91.7)).mul(4375.5)), linea = max(.03, float(.16).add(ha.mul(.3)).sub(vWp.y.mul(.012))), up = smoothstep(linea.sub(.012), linea.add(.012), rf.y);
    const cielo = NIEBLA.mul(mix(vec3(1.02), vec3(.34, .56, .95), clamp(rf.y.mul(1.5), 0, 1))), casa = NIEBLA.mul(mix(vec3(.62, .55, .46), vec3(.78, .74, .68), fract(ha.mul(7.3)))).mul(step(.45, fract(rf.y.mul(22))).mul(step(.35, fract(az.mul(6)))).mul(.2).add(.62));
    const rr = select(rf.y.lessThan(0), NIEBLA.mul(vec3(.42, .41, .39)), mix(casa, cielo, up));
    c.assign(mix(c, mix(vec3(dot(c, vec3(.3, .55, .15))).mul(vec3(.92, 1, 1.04)), c, .35), step(.01, gl)));
    c.mulAssign(float(1).sub(ff.mul(gl)));
    const mg = fract(sin(dot(floor(vF.mul(vec2(1, .34)).add(sd)), vec2(41.3, 17.7))).mul(917.3));
    c.mulAssign(float(1).sub(tw.mul(mg.mul(.07).add(.05)).mul(smoothstep(.2, 1, fract(vF.y)))));
    c.mulAssign(mix(.74, 1, smoothstep(0, .35, vF.y)));
    // la intemperie: churretes bajo cada alfeizar, manchas del revoco y zocalo sucio
    const u = dot(vWp.xz, vec2(vNw.z, vNw.x.negate())), lejos = float(1).sub(smoothstep(70, 120, vd)), uq = vec2(u.mul(.9), vWp.y.mul(.05)), mq = vec2(u, vWp.y).mul(.045);
    const chorro = texture(ntex, uq).r, mancha = texture(ntex, mq).r;
    c.mulAssign(float(1).sub(float(1).sub(smoothstep(.62, .86, chorro)).mul(.18).mul(smoothstep(.35, 1, fract(vF.y))).add(mancha.sub(.75).mul(.24)).mul(float(1).sub(gl)).mul(lejos)));
    c.assign(mix(c, c.mul(vec3(.78, .74, .68)), float(1).sub(smoothstep(.05, .55, vF.y)).mul(.7).mul(lejos)));
    const lit = select(cell.y.lessThan(.5), select(bajo.or(es(5)), float(1), float(0)), step(fract(h.mul(13.7)), .34));
    const luz = mix(vec3(1, .62, .3), vec3(.95, .85, .66), fract(h.mul(5.3))).mul(select(cell.y.lessThan(.5), t.rgb.mul(t.rgb).mul(.95), vec3(dot(t.rgb, t.rgb).div(3).mul(.5).add(.14)).mul(fract(h.mul(29)).add(.5))));
    emi.assign(rr.mul(ff).mul(gl).mul(.92).mul(step(.01, gl)).add(luz.mul(NOCHE).mul(gl).mul(lit)));
    return vec4(c, 1);
  })();
  m.emissiveNode = emi;
  return m;
}

// ---------------------------------------------------------------- hojas: viento, normal igual por las dos caras, contraluz y tono variable
export function hoja(m, canto = true) {
  const f = positionLocal.x.mul(.37).add(positionLocal.z.mul(.23)), y = positionGeometry.y;
  const a = VIENTO.x.mul(VIENTO.x).mul(.16).mul(smoothstep(.6, 5, y)).add(VIENTO.x.mul(.02));
  const onda = sin(REL.mul(1.6).add(f)).add(.5), tiembla = vec2(sin(REL.mul(5.3).add(y.mul(4)).add(positionGeometry.x.mul(3))), cos(REL.mul(4.7).add(positionGeometry.z.mul(4)))).mul(VIENTO.x.mul(.035).add(.006));
  const d = VIENTO.yz.mul(a.mul(onda)).add(tiembla);
  m.positionNode = positionLocal.add(vec3(d.x, 0, d.y));
  m.normalNode = normalViewGeometry;
  const tono = mix(vec3(1.18, 1.08, .74), vec3(.82, 1.0, .96), ruido(positionWorld.xz.mul(.11))).mul(azar2(floor(positionWorld.xz.mul(1.7)).add(floor(positionWorld.y.mul(1.7)))).mul(.3).add(.86));
  const claro = smoothstep(.2, 3.5, y).mul(.32).add(.72); // mas sombra dentro y abajo de la copa
  m.colorNode = vec4(materialColor.rgb.mul(tono).mul(claro), materialColor.a);
  // contraluz: la hoja deja pasar el sol cuando se mira hacia el
  const mira = normalize(positionWorld.sub(cameraPosition)), tras = pow(max(dot(mira, SOL), 0), 3);
  m.emissiveNode = materialColor.rgb.mul(vec3(.75, 1.0, .25)).mul(tras.mul(.55).add(.05)).mul(float(1).sub(NOCHE));
  if (canto) m.opacityNode = materialOpacity.mul(smoothstep(.12, .34, abs(dot(normalize(dFdx(positionView).cross(dFdy(positionView))), positionViewDirection))));
  return m;
}
