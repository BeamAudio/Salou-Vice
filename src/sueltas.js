// Lo que cuelga y se desprende de los coches: puertas que un golpe abre, que se balancean con la inercia del coche y que otro
// golpe arranca (y ruedan por el suelo con su cuerpo fisico); ocupantes que se zarandean y, en un choque brutal, salen fuera.
import * as THREE from 'three';
import { ponPuerta, cierraPuertas } from './flota.js';
import { contorno } from './puertas.js';
import { azar } from './core/semilla.js';

const rnd = () => azar.flujo('sueltas')();
export const MAX_PIEZAS = 12, VIDA = 45;
// bisagra: un paso del giro a (0 cerrada, 1 abierta) de una puerta con el coche acelerando (ax a la izquierda, az delante) y
// avanzando a v. Devuelve si ha llegado al tope con fuerza.
export function bisagra(d, lado, ax, az, v, dt) {
  const s = Math.sin(d.a * 1.1), c = Math.cos(d.a * 1.1);
  d.w += ((-ax * lado * c - az * s) * 1.9 - s * .03 * v * Math.abs(v) - d.w * 1.5) * dt; d.a += d.w * dt; let golpe = 0;
  if (d.a < .05) { d.a = .05; if (d.w < 0) { golpe = -d.w; d.w *= -.3; } } else if (d.a > 1.15) { d.a = 1.15; if (d.w > 0) { golpe = d.w; d.w *= -.35; } }
  return golpe;
}

export function creaSueltas(sim, scene) {
  const coches = new Map(), piezas = [], _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _e = new THREE.Vector3();
  const lat = (v, dx, dz) => { const h = v.mesh.rotation.y; return [dx * Math.cos(h) - dz * Math.sin(h), dx * Math.sin(h) + dz * Math.cos(h)]; };
  const ficha = v => { let s = coches.get(v); if (!s) coches.set(v, s = { puertas: {}, x: v.mesh.position.x, z: v.mesh.position.z, vx: 0, vz: 0 }); return s; };

  function arranca(v, k, s) {
    const hoja = v.mesh.userData.puertas?.hojas[k], F = sim.fis; s.puertas[k] = { fuera: true }; if (!hoja) return; hoja.updateWorldMatrix(true, false); hoja.visible = false; if (!F?.pieza) return;
    const g = hoja.geometry; g.boundingBox || g.computeBoundingBox(); const centro = g.boundingBox.getCenter(new THREE.Vector3()), t = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5);
    hoja.matrixWorld.decompose(_p, _q, _e); const mesh = new THREE.Mesh(g, v.mesh.material); mesh.castShadow = true; scene.add(mesh); const c = centro.clone().applyQuaternion(_q).add(_p), lado = k % 2 ? -1 : 1, h = v.mesh.rotation.y;
    const cuerpo = F.pieza({ x: c.x, y: c.y, z: c.z, q: { x: _q.x, y: _q.y, z: _q.z, w: _q.w }, medio: [t.x, t.y, t.z], masa: 28, vel: { x: s.vx * .8 + Math.cos(h) * lado * 2.4, y: 2.2, z: s.vz * .8 - Math.sin(h) * lado * 2.4 }, giro: { x: 2, y: -lado * 4, z: lado * 3 } });
    piezas.push({ mesh, cuerpo, centro, t: VIDA }); while (piezas.length > MAX_PIEZAS) quita(0);
  }
  const quita = i => { const [q] = piezas.splice(i, 1); scene.remove(q.mesh); sim.fis?.quitaPieza(q.cuerpo); };

  return {
    piezas, coches, arranca,
    // su conductor la abre y la deja asi mientras discute
    abre(v, a = .8) { if (contorno(v.type, 0) && v.mesh) { const s = ficha(v); if (!s.puertas[0]?.fuera) s.puertas[0] = { a, w: 0, fija: true }; } },
    cierra(v) { const s = coches.get(v); if (!s || s.puertas[0]?.fuera) return; delete s.puertas[0]; if (v.mesh) ponPuerta(v.mesh, v.type, v.color, 0, 0, !v.sueltas); },
    // fuerza 0..1 y direccion del golpe en el mundo: la puerta de ese lado cede, y si ya colgaba se arranca
    golpe(v, f, dx, dz) {
      if (!v?.mesh || f < .3 || !contorno(v.type, 0) || v.viaje) return; const [lx, lz] = lat(v, dx, dz), s = ficha(v), der = Math.abs(lx) > .3 ? lx < 0 : rnd() < .5, n = f > .75 ? 2 : 1;
      for (let i = 0; i < n; i++) { let k = (i ? !der : der) ? 1 : 0; if (contorno(v.type, 2) && lz < -.3) k += 2; const d = s.puertas[k]; if (!d) s.puertas[k] = { a: .12, w: 1 + f * 5 }; else if (!d.fuera && f > .42) arranca(v, k, s); }
    },
    lanza(x, z, r, fuerza) { // explosion: los coches y piezas de alrededor saltan
      for (const v of [...sim.loose, ...sim.traffic, sim.p.veh]) { if (!v?.mesh || !(v.kind === 'car' || sim.traffic.includes(v))) continue; const q = v.mesh.position, d = Math.hypot(q.x - x, q.z - z); if (d > r) continue; const k = fuerza * (1 - d / r);
        if (!v.fis && v.kind === 'car' && sim.fis?.admite(v.type) && sim.fis.libres().coches > 0) { v.fis = sim.fis.coche(v.type, v.x, v.z, v.h, 0); v.golpeable = true; } const ux = d > .5 ? (q.x - x) / d : rnd() - .5, uz = d > .5 ? (q.z - z) / d : rnd() - .5; v.fis?.lanza?.(ux * k * 5, 3 + k * 4, uz * k * 5); this.golpe(v, .5 + k * .5, ux, uz); }
      for (const q of piezas) { const c = q.cuerpo.translation(), d = Math.hypot(c.x - x, c.z - z); if (d < r) q.cuerpo.applyImpulse({ x: (c.x - x) / (d || 1) * 150, y: 160, z: (c.z - z) / (d || 1) * 150 }, true); }
    },
    repara(v) { const s = coches.get(v); if (!s) return; coches.delete(v); if (v.mesh) cierraPuertas(v.mesh); },
    paso(dt) {
      const p = sim.p;
      // los de dentro se zarandean: muelle movido por las aceleraciones del coche
      if (p.veh && p.mode === 'car') { const z = sim.zarandeo ||= { x: 0, z: 0, vx: 0, vz: 0, px: p.vx, pz: p.vz }, lim = a => Math.max(-40, Math.min(40, a)), ax = lim((p.vx - z.px) / dt), az = lim((p.vz - z.pz) / dt), c = Math.cos(p.h), s = Math.sin(p.h); z.px = p.vx; z.pz = p.vz; for (const [e, a] of [['x', ax * c - az * s], ['z', ax * s + az * c]]) { z['v' + e] += (-a * 1.1 - z[e] * 90 - z['v' + e] * 11) * dt; z[e] = Math.max(-.5, Math.min(.5, z[e] + z['v' + e] * dt)); } } else sim.zarandeo = null;
      for (const [v, s] of coches) {
        const m = v.mesh; if (!m?.parent || v.dead) { coches.delete(v); continue; } const q = m.position, vx = (q.x - s.x) / dt, vz = (q.z - s.z) / dt; s.x = q.x; s.z = q.z; if (Math.hypot(vx, vz) > 90) continue; // lo han movido de sitio
        const lim = a => Math.max(-45, Math.min(45, a)), ax = lim((vx - s.vx) / dt), az = lim((vz - s.vz) / dt), h = m.rotation.y, c = Math.cos(h), n = Math.sin(h); s.vx = vx; s.vz = vz; if (Math.hypot(q.x - p.x, q.z - p.z) > 60) { cierraPuertas(m); continue; }
        for (const k in s.puertas) { const d = s.puertas[k]; if (p.subida?.v === v && +k === 0 && !d.fuera) { if (p.subida.u > .9) delete s.puertas[k]; continue; } // quien se sube la cierra
          if (!d.fuera && !d.fija) { const g = bisagra(d, k % 2 ? -1 : 1, ax * c - az * n, ax * n + az * c, vx * n + vz * c, dt); if (g > 7.5) { arranca(v, +k, s); continue; } }
          ponPuerta(m, v.type, v.color, +k, d.fuera ? 1 : d.a, !v.sueltas); if (d.fuera) { const o = m.userData.puertas?.hojas[k]; if (o) o.visible = false; } }
      }
      for (let i = piezas.length - 1; i >= 0; i--) { const q = piezas[i], c = q.cuerpo.translation(), r = q.cuerpo.rotation(); if ((q.t -= dt) < 0 || Math.hypot(c.x - p.x, c.z - p.z) > 90) { quita(i); continue; } q.mesh.quaternion.set(r.x, r.y, r.z, r.w); q.mesh.position.copy(q.centro).negate().applyQuaternion(q.mesh.quaternion).add(_p.set(c.x, c.y, c.z)); }
    },
  };
}
