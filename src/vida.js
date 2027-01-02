import { azar } from './core/semilla.js';
import { tiempoSim } from './core/reloj.js';
// La ciudad con cosas que hacer: la gente va a algun sitio (playa, banco, parada, terraza, casa), hay corredores, gente
// paseando al perro, musicos con su corro, barrenderos, camareros, heladeros y socorristas; los coches van a un destino,
// aparcan, reparten en doble fila, tocan el claxon y se apartan de las sirenas.
import * as THREE from 'three';
import { directo, reengancha } from './pisar.js';
import { objetivo } from './agenda.js';
import { CLIMA } from './tiempo.js';

const rnd = () => azar.flujo('vida')(), TAU = Math.PI * 2;

export function creaVida({ scene, M, W, sim, p, sonido }) {
  // ---- perros y carritos de helado: pocas mallas, repetidas
  const caja = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  function junta(L) { const pos = [], nor = []; for (const g of L) { const n = g.toNonIndexed(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; }
  const malla = (geo, color, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), n); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const perros = malla(junta([caja(.22, .22, .5, 0, .36, 0), caja(.17, .18, .2, 0, .52, .3), caja(.07, .26, .07, .07, .13, .18), caja(.07, .26, .07, -.07, .13, .18), caja(.07, .26, .07, .07, .13, -.18), caja(.07, .26, .07, -.07, .13, -.18), caja(.05, .05, .22, 0, .48, -.32)]), '#8a6a45', 12);
  const carros = malla(junta([caja(.8, .7, 1.1, 0, .65, 0), caja(.05, 1.3, .05, 0, 1.6, 0), new THREE.ConeGeometry(.9, .35, 8).translate(0, 2.4, 0), caja(.12, .36, .36, .45, .2, .3), caja(.12, .36, .36, -.45, .2, .3)]), '#e9e2cf', 6);
  const chalecos = malla(caja(.44, .5, .27, 0, 1.2, 0), '#ff7a00', 4);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v3 = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
  const pon = (mesh, x, y, z, h) => { if (mesh.count >= mesh.instanceMatrix.count) return; mesh.setMatrixAt(mesh.count++, m4.compose(v3.set(x, y, z), q4.setFromEuler(e4.set(0, h, 0)), uno)); };

  const cerca = (L, x, z, r) => L.filter(q => Math.hypot(q.x - x, q.z - z) < r);
  const bancos = () => cerca(M.points.filter(q => q.t === 6 || q.t === 5), p.x, p.z, 260);
  let puntos = [], revisa = 0;

  // ---- a donde va cada persona, segun la hora
  function meta(c) {
    const h = sim.hora ?? 13, r = rnd(), lejos = (rad) => { const a = rnd() * TAU; return { x: c.x + Math.cos(a) * rad, z: c.z + Math.sin(a) * rad }; };
    const sitio = t => { const L = puntos.filter(q => q.t === t && Math.hypot(q.x - c.x, q.z - c.z) < 140); return L[rnd() * L.length | 0]; };
    const resto = () => { const L = sim.lugares?.comer.filter(q => Math.hypot(q.lx - c.x, q.lz - c.z) < 220); const q = L?.[rnd() * L.length | 0]; return q && { ...sim.lugares.puerta(q) }; };
    const que = objetivo(c.look, h, CLIMA.lluvia || 0);
    let q = null, hace = 'entra';
    if (que === 'comer') { q = resto(); hace = 'terraza'; }
    else if (que === 'bus') { q = sitio(5); hace = 'parada'; }
    else if (que === 'descanso' || que === 'paseo' && r < .5) { q = sitio(6); hace = 'banco'; }
    else if (que === 'playa') for (let i = 0; i < 8 && !q; i++) { const a = lejos(60 + rnd() * 160); if (M.playa(a.x, a.z) && M.H(a.x, a.z) > .3) { q = a; hace = 'playa'; } }
    else if (que === 'fiesta') { q = sim.fiesta?.find(d => Math.hypot(d.x - c.x, d.z - c.z) < 350) || null; }
    return q ? { x: q.x, z: q.z, h: q.h, hace, que, paciencia: 150 } : { ...lejos(150 + rnd() * 150), hace: 'entra', que, paciencia: 150 };
  }
  function llega(c) {
    const m = c.meta;
    if (m.hace === 'playa') { if (!M.playa(c.x, c.z)) return; c.meta = null; c.quieto = 200; c.beach = true; c.ped = false; c.sit = rnd() < .6; c.h = rnd() * TAU; return; }
    if (m.hace === 'entra') { c.meta = null; if (Math.hypot(c.x - p.x, c.z - p.z) > 45 && !sim.observado?.(c, 45)) c.gone = 9; return; } // entra en un portal, sin que nadie lo vea esfumarse
    // los ultimos metros, andando: nadie aparece de golpe en el banco
    const x = m.x + (rnd() - .5), z = m.z + (rnd() - .5); if (!directo(M, c.x, c.z, x, z, 2)) return;
    c.meta = null;
    c.va = { x, z, t: 20, cerca: .5, llega: () => { c.actividad = true; if (m.hace === 'parada') c.quieto = 30 + rnd() * 90; else { c.quieto = 25 + rnd() * 60; c.sit = 'silla'; if (m.h !== undefined) c.h = m.h; } } };
  }

  // ---- escenas de calle: cada una coloca a su gente y la dirige mientras estas cerca
  const escenas = [];
  const persona = (x, z, h, extra) => { const c = { x, z, h, v: 0, phase: rnd() * 9, look: rnd() * 9999 | 0, gone: 0, fijo: true, ...extra }; if (!sim.ocupado?.(x, z, 185)) sim.peds.push(c); return c; };
  const libre = (x, z) => M.inBuilding(x, z) < 0 && M.H(x, z) > .2;
  const enAcera = (rad, cls = e => e.cls >= 3 && e.cls !== 10) => { for (let i = 0; i < 6; i++) { const a = rnd() * TAU, d = 25 + rnd() * rad, r = M.nearRoad(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 40, cls); if (!r) continue; const o = r.e.hw + 1.6, x = r.x - r.dz * o, z = r.z + r.dx * o; if (libre(x, z) && M.urban(x, z)) return { x, z, h: Math.atan2(r.dz, -r.dx), dx: r.dx, dz: r.dz }; } return null; };
  const nueva = (tipo, x, z, gente, paso, dibuja) => escenas.push({ tipo, x, z, gente, paso, dibuja, t: 0 });
  const hay = t => escenas.filter(e => e.tipo === t).length;

  function monta() {
    const h = sim.hora ?? 13, dia = h >= 9 && h < 21;
    if (hay('musico') < 1 && h >= 11 && h < 24 && rnd() < .2) { const q = enAcera(90, e => e.cls >= 11); if (q) { const m = persona(q.x, q.z, q.h, { musico: true }); const corro = [0, 1, 2, 3].map(i => { const a = q.h + (i - 1.5) * .5; return persona(q.x + Math.sin(a) * 2.6, q.z + Math.cos(a) * 2.6, a + Math.PI, {}); }); nueva('musico', q.x, q.z, [m, ...corro], (e, dt) => { m.h = q.h + Math.sin(e.t * 2) * .25; if ((e.nota = (e.nota || 0) - dt) < 0) { e.nota = .45; sonido('nota', q.x, q.z, .6); } }); } }
    if (hay('barrendero') < 1 && h >= 7 && h < 15 && rnd() < .3) { const q = enAcera(100); if (q) { const c = persona(q.x, q.z, 0, { chaleco: true }); nueva('barrendero', q.x, q.z, [c], (e, dt) => { const d = Math.sin(e.t * .06) * 18, x = q.x + q.dx * d, z = q.z + q.dz * d; if (libre(x, z)) { const v = Math.hypot(x - c.x, z - c.z) / Math.max(dt, .001); c.h = Math.atan2(x - c.x, z - c.z); c.x = x; c.z = z; c.av = Math.min(1, v); c.phase += v * dt * 2; } }); } }
    if (sim.peds.filter(c => c.perro).length < (dia ? 3 : 1) && rnd() < .4) { const c = sim.peds.find(c => c.ped && !c.de && !c.fijo && !c.perro && !c.grupo && Math.hypot(c.x - p.x, c.z - p.z) > 25); if (c) { c.perro = { x: c.x, z: c.z, h: c.h }; c.v = Math.min(c.v, 1.1); } }
    if (hay('terraza') < 3 && (h >= 9 && h < 24) && sim.lugares && rnd() < .5) {
      const q = sim.lugares.comer.find(r => Math.hypot(r.lx - p.x, r.lz - p.z) < 110 && !escenas.some(e => e.id === r.i));
      if (q) { const d = sim.lugares.puerta(q), fuera = d.h + Math.PI, s = Math.sin(fuera), k = Math.cos(fuera), gente = [], n = 2 + (h >= 13 && h < 16 || h >= 20 ? 3 : 0);
        for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 1.5, x = d.x + s * 1.1 + k * u, z = d.z + k * 1.1 - s * u; if (libre(x, z)) gente.push(persona(x, z, fuera + (i % 2 ? Math.PI / 2 : -Math.PI / 2), { sit: 'silla' })); }
        const cam = persona(d.x, d.z, fuera, { camarero: true });
        if (gente.length) { nueva('terraza', d.x, d.z, [...gente, cam], (e, dt) => { const g = gente[Math.floor(e.t / 9) % gente.length], fase = (e.t % 9) / 9, f = fase < .4 ? fase / .4 : fase < .55 ? 1 : fase < .95 ? 1 - (fase - .55) / .4 : 0; const x = d.x + (g.x + s * .6 - d.x) * f, z = d.z + (g.z + k * .6 - d.z) * f, v = Math.hypot(x - cam.x, z - cam.z) / Math.max(dt, .001); if (v > .1) cam.h = Math.atan2(x - cam.x, z - cam.z); cam.x = x; cam.z = z; cam.av = Math.min(1.5, v); cam.phase += v * dt * 2; }); escenas[escenas.length - 1].id = q.i; } else cam.gone = 9; } }
    if (hay('helado') < 2 && h >= 11 && h < 20 && rnd() < .4) for (let i = 0; i < 8; i++) { const a = rnd() * TAU, d = 30 + rnd() * 90, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (!M.playa(x, z) || M.H(x, z) < .4) continue;
      const v = persona(x - .9, z, Math.PI / 2, {}); const c1 = persona(x + 1.1, z, -Math.PI / 2, {}); nueva('helado', x, z, [v, c1], null, () => pon(carros, x, M.H(x, z), z, 0)); break; }
    // porteros y fumadores en las discotecas abiertas
    if ((h >= 23 || h < 5) && hay('puerta') < 2) for (const d of sim.fiesta || []) if (Math.hypot(d.x - p.x, d.z - p.z) < 130 && !escenas.some(e => e.id === d)) {
      const s = -Math.sin(d.h || 0), k = -Math.cos(d.h || 0), en = (f, l) => [d.x + s * f + k * l, d.z + k * f - s * l], gente = [];
      const [px, pz] = en(.7, 1.1); gente.push(persona(px, pz, (d.h || 0) + Math.PI, { portero: true }));
      for (let i = 0; i < 4; i++) { const [x, z] = en(3 + Math.sin(i * 1.6) * .7, 4 + Math.cos(i * 1.6) * .7), [cx, cz] = en(3, 4); if (libre(x, z)) gente.push(persona(x, z, Math.atan2(cx - x, cz - z), {})); }
      nueva('puerta', d.x, d.z, gente); escenas[escenas.length - 1].id = d; break; }
  }

  // ---- coches: aparcar, repartir, sirenas y claxon
  const aparcados = [];
  function coches(dt, sirenas) {
    const aparca = [];
    for (const c of sim.traffic) {
      if (c.de) continue;
      let orilla = 0; if (c.npc) c.edad += dt;
      for (const s of sirenas) { const dx = s.x - c.x, dz = s.z - c.z, f = dx * Math.sin(c.h) + dz * Math.cos(c.h); if (f < 2 && f > -45 && Math.abs(dx * Math.cos(c.h) - dz * Math.sin(c.h)) < 7) { orilla = 2; c.v = Math.min(c.v, 3); } }
      const calle = c.e.cls >= (c.npc ? 3 : 5) && c.e.cls <= 7 && c.e.len > (c.npc ? 20 : 25) && c.s > (c.npc ? 5 : 8) && c.s < c.e.len - (c.npc ? 9 : 14);
      const llegando = c.npc ? c.edad > 200 || !c.destino || c.edad > 15 && Math.hypot(c.destino.x - c.x, c.destino.z - c.z) < 80 : (c.viaje = (c.viaje ?? 40 + rnd() * 500) - dt) < 0;
      // llega a su destino: se arrima y, una vez fuera del carril, deja de ser trafico y queda aparcado
      if (llegando && calle && c.type !== 'patin') { orilla = 2.3; c.v = Math.min(c.v, 2.5); if (c.orilla > 2) aparca.push(c); }
      c.orilla = (c.orilla || 0) + (orilla - (c.orilla || 0)) * Math.min(1, dt * 1.2);
      if (c.stuck > 4 && c.motivo === 'coche' && (c.pita = (c.pita ?? rnd() * 4) - dt) < 0) { c.pita = 6 + rnd() * 10; sonido('claxon', c.x, c.z, .7); }
    }
    for (const c of aparca) {
      // sin montarse encima de otro aparcado: si el sitio esta ocupado, sigue hasta el siguiente hueco
      const junto = o => o !== c && Math.abs(o.x - c.x) < 4.5 && Math.abs(o.z - c.z) < 4.5 && Math.hypot(o.x - c.x, o.z - c.z) < 4.2;
      if (sim.loose.some(junto) || W.near?.(c.x, c.z)?.some(ch => ch.parked?.some(junto))) continue;
      sim.traffic.splice(sim.traffic.indexOf(c), 1); if (c.fis) { sim.fis?.quitaCoche(c.fis); c.fis = null; }
      sim.agenda?.gasta(c); const que = c.que, fin = c.destino; // el coche aparcado es otra cosa para los demas equipos
      Object.assign(c, { kind: 'car', v: 0, y: c.mesh.position.y, npc: false }); sim.loose.push(c); aparcados.push(c);
      sim.agenda?.baja(c, c.look, que, fin);
    }
    // los aparcados desaparecen cuando ya no se ven
    for (let i = aparcados.length - 1; i >= 0; i--) { const c = aparcados[i], k = sim.loose.indexOf(c); if (k < 0) { aparcados.splice(i, 1); continue; } if (Math.hypot(c.x - p.x, c.z - p.z) > 220 && !sim.observado?.(c, 150) || aparcados.length > 14 && i === 0 && Math.hypot(c.x - p.x, c.z - p.z) > 60) { scene.remove(c.mesh); sim.loose.splice(k, 1); aparcados.splice(i, 1); } }
  }

  return {
    escenas,
    // peso de una salida del cruce segun acerque o aleje de la meta
    rumbo(c, q) { const m = c.meta || (c.destino && c.destino); if (!m) return 1; const x = q.x - c.x, z = q.z - c.z, mx = m.x - c.x, mz = m.z - c.z, k = (x * mx + z * mz) / (Math.hypot(x, z) * Math.hypot(mx, mz) || 1); return k > .5 ? 6 : k > 0 ? 2 : .25; },
    paso(dt, sirenas) {
      if ((revisa -= dt) < 0) { revisa = 2; puntos = bancos(); monta();
        for (const c of sim.traffic) if (!c.npc && (!c.destino || Math.hypot(c.destino.x - c.x, c.destino.z - c.z) < 60)) { const a = rnd() * TAU; c.destino = { x: c.x + Math.cos(a) * 500, z: c.z + Math.sin(a) * 500 }; }
        for (let i = escenas.length - 1; i >= 0; i--) { const e = escenas[i]; if (Math.hypot(e.x - p.x, e.z - p.z) > 170 || e.t > 240 && Math.hypot(e.x - p.x, e.z - p.z) > 60) { for (const c of e.gente) c.gone = 9; escenas.splice(i, 1); } }
      }
      const h = sim.hora ?? 13;
      for (const c of sim.peds) {
        if (c.down || c.susto > 0) { c.sit = false; c.quieto = 0; continue; }
        if (c.quieto > 0) { c.quieto -= dt; c.av = 0; if (c.quieto <= 0) { c.sit = false; if (c.actividad) { c.actividad = false; if (c.coche) c.vuelveCoche = true; } } continue; }
        if (!c.ped || c.sigue || c.fijo || c.va || c.de || c.acompana > 0) continue;
        if (c.corre === undefined) { c.corre = (h >= 7 && h < 11 || h >= 18 && h < 21) && !c.grupo && rnd() < .08; if (c.corre) c.v = 3 + rnd() * .6; c.borracho = (h >= 3 && h < 6) && rnd() < .25; }
        if (c.borracho) { c.x += Math.cos(c.h) * Math.sin(tiempoSim() * 1000 / 600 + c.look) * dt * .8; c.z -= Math.sin(c.h) * Math.sin(tiempoSim() * 1000 / 600 + c.look) * dt * .8; }
        if (c.corre) continue;
        if (!c.meta) { c.meta = meta(c); c.pasos = null; if (c.e && !c.enRuta) { c.enRuta = true; (sim.porRutar ||= []).push(c); } }
        else if ((c.meta.paciencia -= dt) < 0) c.meta = null;
        else if (!((c.meta.espera -= dt) > 0) && Math.hypot(c.meta.x - c.x, c.meta.z - c.z) < (c.meta.hace === 'entra' ? 25 : 14)) { c.meta.espera = 1; llega(c); }
      }
      for (let i = escenas.length - 1; i >= 0; i--) { const e = escenas[i]; e.t += dt; if (e.gente.some(c => c.susto > 0 || c.down)) { for (const c of e.gente) c.fijo = false; escenas.splice(i, 1); continue; } e.paso?.(e, dt); }
      coches(dt, sirenas);
      perros.count = carros.count = chalecos.count = 0;
      for (const c of sim.peds) if (c.chaleco && !c.down) pon(chalecos, c.x, W.groundY(c.x, c.z), c.z, c.h);
      for (const e of escenas) e.dibuja?.();
      for (const c of sim.peds) if (c.perro && !c.down) { const d = c.perro, gx = c.x + Math.sin(c.h) * .7 + Math.cos(c.h) * .7, gz = c.z + Math.cos(c.h) * .7 - Math.sin(c.h) * .7, k = Math.min(1, dt * 3); d.h = Math.atan2(gx - d.x, gz - d.z) || d.h; d.x += (gx - d.x) * k; d.z += (gz - d.z) * k; if (Math.hypot(d.x - c.x, d.z - c.z) > 4) { d.x = gx; d.z = gz; } pon(perros, d.x, W.groundY(d.x, d.z), d.z, c.h); }
      perros.instanceMatrix.needsUpdate = carros.instanceMatrix.needsUpdate = chalecos.instanceMatrix.needsUpdate = true;
    },
  };
}
