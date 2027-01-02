// Vilafortuny: pandillas en patinete y corrillos fumando. El humo sirve tambien para cualquiera que fume por la calle.
import * as THREE from 'three';
import { carGeo } from './flota.js';

export function creaCanis({ scene, M, sim, centro, glow }) {
  const [cx, cz] = centro, calles = M.E.filter(e => e.cls >= 4 && e.cls <= 7 && e.len > 25 && Math.hypot(e.p[0] - cx, e.p[1] - cz) < 650);
  const conGorra = () => { const L = sim.crowd.street || [], i = L.map((k, n) => [k, n]).filter(([k]) => k.cap).map(q => q[1]); return (i.length ? i[Math.random() * i.length | 0] : 0) + L.length * (1 + Math.random() * 50 | 0); };
  let bandas = [], corro = null;
  function banda() {
    const e = calles[Math.random() * calles.length | 0]; if (!e) return null;
    return { e, dir: 1, s: 0, rastro: [], v: 4.5 + Math.random() * 1.5, miembros: [0, 1, 2, 3].map(i => { const mesh = sim.mesh(carGeo('patin', ['#d62d2d', '#111418', '#2fa4d8', '#f2c21a'][i]), null, 2); return { mesh, look: conGorra(), x: e.p[0], z: e.p[1], h: 0 }; }) };
  }
  function avanza(b, dt) {
    b.s += b.v * dt;
    while (b.s > b.e.len) { b.s -= b.e.len; const nd = b.dir > 0 ? b.e.b : b.e.a, sig = (M.nodes.get(nd) || []).filter(o => o !== b.e && calles.includes(o));
      if (sig.length) { const o = sig[Math.random() * sig.length | 0]; b.dir = o.a === nd ? 1 : -1; b.e = o; } else b.dir = -b.dir; }
    const q = M.at(b.e, b.dir > 0 ? b.s : b.e.len - b.s), lado = b.e.hw * .55;
    const x = q.x + q.mx * b.dir * lado, z = q.z + q.mz * b.dir * lado, u = b.rastro[0];
    if (!u || Math.hypot(x - u.x, z - u.z) > .5) { b.rastro.unshift({ x, z }); if (b.rastro.length > 40) b.rastro.pop(); }
    b.miembros.forEach((m, i) => {
      const t = i ? b.rastro[Math.min(b.rastro.length - 1, i * 5)] : { x, z }; if (!t) return;
      const dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz);
      if (d > 30) { m.x = t.x; m.z = t.z; } else if (d > .05) { m.h = Math.atan2(dx, dz); m.x = t.x; m.z = t.z; }
      m.mesh.position.set(m.x, M.H(m.x, m.z) + .1, m.z); m.mesh.rotation.y = m.h;
    });
  }
  // humo: bocanadas que suben y se deshacen
  const N = 48, pos = new Float32Array(N * 3).fill(-999), edad = new Float32Array(N).fill(9), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const humo = new THREE.Points(geo, new THREE.PointsMaterial({ map: glow, size: .55, transparent: true, opacity: .28, depthWrite: false, color: '#cfd3d6' })); humo.frustumCulled = false; scene.add(humo);
  let siguiente = 0, cada = 0;
  return {
    paso(dt, p, t) {
      const lejos = Math.hypot(p.x - cx, p.z - cz);
      if (lejos < 520) {
        while (bandas.length < 2) { const b = banda(); if (!b) break; bandas.push(b); }
        for (const b of bandas) avanza(b, dt);
        if (!corro || (!corro.some(c => sim.peds.includes(c)))) {
          const e = calles.find(e => { const d = Math.hypot(e.p[0] - p.x, e.p[1] - p.z); return d > 25 && d < 130; });
          if (e) { const q = M.at(e, e.len / 2), x = q.x + q.mx * (e.hw + 2), z = q.z + q.mz * (e.hw + 2);
            if (M.inBuilding(x, z) < 0) { corro = [0, 1, 2, 3].map(i => { const a = i * 1.7, c = { fijo: true, beach: true, sit: false, fuma: i < 3, x: x + Math.cos(a) * .85, z: z + Math.sin(a) * .85, h: Math.atan2(-Math.cos(a), -Math.sin(a)), look: conGorra(), phase: i, gone: 0, v: 0 }; sim.peds.push(c); return c; }); } }
        }
      } else if (bandas.length && lejos > 700) { for (const b of bandas) for (const m of b.miembros) scene.remove(m.mesh); bandas = []; corro = null; }
      // fumadores cercanos (uno de cada siete peatones, y los del corro)
      for (const c of sim.peds) if (c.fuma === undefined && !c.beach) c.fuma = c.look % 7 === 0;
      edad.forEach((a, i) => { if (a > 2.5) return; edad[i] = a + dt; pos[3 * i + 1] += dt * .35; pos[3 * i] += dt * .08; if (edad[i] > 2.5) pos[3 * i + 1] = -999; });
      if ((cada -= dt) <= 0) { cada = .22; const F = sim.peds.filter(c => c.fuma && !c.down && Math.abs(c.x - p.x) + Math.abs(c.z - p.z) < 45); if (F.length) { const c = F[Math.random() * F.length | 0], i = siguiente = (siguiente + 1) % N; pos[3 * i] = c.x + Math.sin(c.h || 0) * .3; pos[3 * i + 1] = M.H(c.x, c.z) + 1.7; pos[3 * i + 2] = c.z + Math.cos(c.h || 0) * .3; edad[i] = 0; } }
      geo.attributes.position.needsUpdate = true;
    },
    gente(C) { for (const b of bandas) for (const m of b.miembros) if (!sim.figura(m, m.x, m.z, m.h, m.look)) sim.subida.jinete(C, m, { x: m.x, y: m.mesh.position.y, z: m.z, h: m.h }, 'patin', m.look); },
    get bandas() { return bandas; },
  };
}
