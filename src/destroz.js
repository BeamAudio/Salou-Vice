import { azar } from './core/semilla.js';
import { ahoraMs, ahoraS } from './core/reloj.js';
// El mobiliario se rompe: farolas y semaforos que se doblan, papeleras y bancos que salen volando, vallas, arbolitos,
// lunas y paredes con marcas. Lo roto se queda roto diez minutos, aunque te vayas y vuelvas.
import * as THREE from 'three';
import { lienzo } from './interior.js';

// tipo -> velocidad minima (m/s) para llevarselo por delante
export const ROMPE = { lamp: 9, lampalta: 13, plato: 8, fernan: 8, globo: 8, signal: 8, post: 5, noapar: 4, bin: 3, cont: 7, bench: 6, moto: 3, bici: 2, macetero: 6, expo: 2, perchero: 2, parada: 5, busstop: 10, umbrella: 2, papnegra: 3, flotas: 2,
  tripode: 3, marco: 3, disco: 3, fountain: 11, tree: 15, pine: 15, palm: 15, plat: 16, olive: 14, bush: 3 };
const REPARA = 600e3;

export function creaDestroz({ scene, M, W, sim, sonido, delito, toast }) {
  const rotos = new Map(), trozos = [], indices = new WeakMap(), chorros = [], CERO = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), v3 = new THREE.Vector3();
  const recientes = [];
  const clave = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
  const maxTrozos = () => sim.maxCars > 40 ? 200 : sim.maxCars > 20 ? 80 : 30;

  // que hay de rompible en un trozo de ciudad: posicion -> instancias (un arbol son varias mallas)
  function indice(ch) {
    let I = indices.get(ch); if (I) return I; I = new Map(); indices.set(ch, I);
    ch.group.traverse(o => {
      const t = o.userData.t; if (!o.isInstancedMesh || !ROMPE[t]) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4); v3.setFromMatrixPosition(m4); const k = clave(v3.x, v3.z);
        let q = I.get(k); if (!q) I.set(k, q = { x: v3.x, y: v3.y, z: v3.z, t, k, partes: [], roto: false });
        q.partes.push({ m: o, i, antes: m4.clone() });
      }
    });
    for (const q of I.values()) if (rotos.has(q.k)) quita(ch, q);
    return I;
  }
  function quita(ch, q) {
    if (q.roto) return; q.roto = true;
    for (const a of q.partes) { a.m.setMatrixAt(a.i, CERO); a.m.instanceMatrix.needsUpdate = true; }
    q.solido = ch.solids.filter(s => Math.abs(s[0] - q.x) < .6 && Math.abs(s[1] - q.z) < .6);
    for (const s of q.solido) ch.solids.splice(ch.solids.indexOf(s), 1);
  }
  function repone(ch, q) {
    q.roto = false; for (const a of q.partes) { a.m.setMatrixAt(a.i, a.antes); a.m.instanceMatrix.needsUpdate = true; } if (q.solido) ch.solids.push(...q.solido);
  }
  // romper: se esconde en su grupo y sale una copia cayendo
  function rompe(ch, q, vx, vz) {
    quita(ch, q); rotos.set(q.k, ahoraMs()); recientes.push(q.k); if (recientes.length > 10) recientes.shift();
    const v = Math.hypot(vx, vz), alto = /lamp|signal|post|noapar|plato|fernan|globo|tree|pine|palm|plat|olive|umbrella/.test(q.t);
    for (const a of q.partes) {
      const g = new THREE.Mesh(a.m.geometry, a.m.material); a.antes.decompose(g.position, g.quaternion, g.scale); g.castShadow = true; scene.add(g);
      trozos.push({ g, vx: vx * (alto ? .12 : .6), vz: vz * (alto ? .12 : .6), vy: alto ? 0 : 1.5 + v * .15, alto, giro: 0, q0: g.quaternion.clone(), eje: new THREE.Vector3(vz, 0, -vx).normalize(), suelo: W.groundY(q.x, q.z), vida: 120 });
    }
    while (trozos.length > maxTrozos()) scene.remove(trozos.shift().g);
    if (q.t === 'fountain') chorros.push({ x: q.x, y: q.y, z: q.z, vida: 60 });
    sonido('golpe', q.x, q.z, Math.min(1, v / 14));
  }

  // ---- marcas en las paredes: araazos, disparos, hollin y lunas rotas
  const marca = pinta => new THREE.MeshBasicMaterial({ map: lienzo(128, 128, pinta), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 });
  const MARCAS = {
    bala: marca(g => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 30); r.addColorStop(0, '#000'); r.addColorStop(.35, '#222'); r.addColorStop(1, 'rgba(60,55,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }),
    rozada: marca(g => { g.strokeStyle = 'rgba(30,28,26,.75)'; for (let i = 0; i < 26; i++) { g.lineWidth = 1 + i % 4; const y = 30 + (i * 37 % 68); g.beginPath(); g.moveTo(i * 17 % 50, y); g.lineTo(70 + i * 29 % 58, y + (i % 5) - 2); g.stroke(); } }),
    cristal: marca(g => { g.strokeStyle = 'rgba(245,250,255,.95)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); g.stroke(); } for (const r of [16, 34, 52]) { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, d = r * (.85 + (i * 7 % 5) / 14); g[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * d, 64 + Math.sin(a) * d); } g.stroke(); } g.fillStyle = 'rgba(10,12,16,.8)'; g.beginPath(); g.arc(64, 64, 9, 0, 7); g.fill(); }),
  };
  const PLANO = new THREE.PlaneGeometry(1, 1), marcas = [];
  // pone una marca en la pared que hay entre (ax,az) y (bx,bz)
  function enPared(ax, az, bx, bz, y, tipo, tam) {
    const d = Math.hypot(bx - ax, bz - az); if (d < .1) return false;
    for (let s = .25; s <= d; s += .25) {
      const x = ax + (bx - ax) * s / d, z = az + (bz - az) * s / d, i = M.inBuilding(x, z); if (i < 0 || y > M.bTop(i)) continue;
      const B = M.bld; let mejor = null, md = 1e9;
      for (let k = B.off[i], j = B.off[i + 1] - 1; k < B.off[i + 1]; j = k++) { const x1 = B.xy[2 * j], z1 = B.xy[2 * j + 1], ex = B.xy[2 * k] - x1, ez = B.xy[2 * k + 1] - z1, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - x1) * ex + (z - z1) * ez) / l2)), px = x1 + ex * t, pz = z1 + ez * t, e = Math.hypot(px - x, pz - z); if (e < md) { md = e; const l = Math.sqrt(l2); mejor = [px, pz, -ez / l, ex / l]; } }
      let [px, pz, nx, nz] = mejor; if ((ax - px) * nx + (az - pz) * nz < 0) { nx = -nx; nz = -nz; }
      const m = new THREE.Mesh(PLANO, MARCAS[tipo]); m.scale.setScalar(tam); m.position.set(px + nx * .06, y, pz + nz * .06); m.rotation.y = Math.atan2(nx, nz); scene.add(m); marcas.push(m);
      while (marcas.length > 60) scene.remove(marcas.shift());
      return true;
    }
    return false;
  }

  let revisa = 0;
  return {
    rotos, trozos, rompe, indice, recientes,
    // lo que ha roto otro jugador
    aplica(k) { if (rotos.has(k)) return; rotos.set(k, ahoraMs()); for (const ch of W.chunks.values()) { const q = indices.get(ch)?.get(k); if (q) quita(ch, q); } },
    // antes de mover un vehiculo: lo que se va a llevar por delante cae (y deja de frenarlo)
    golpea(x, z, h, v, ancho = 1) {
      if (Math.abs(v) < 2) return 0; const s = Math.sign(v), fx = Math.sin(h) * s, fz = Math.cos(h) * s, ax = x + fx * 1.8, az = z + fz * 1.8; let n = 0;
      for (const ch of W.near(ax, az)) for (const q of indice(ch).values()) if (!q.roto && Math.abs(q.x - ax) < 2.2 && Math.abs(q.z - az) < 2.2 && Math.hypot(q.x - ax, q.z - az) < ancho + .45 && Math.abs(v) >= ROMPE[q.t]) { rompe(ch, q, fx * Math.abs(v), fz * Math.abs(v)); n++; }
      return n;
    },
    // un disparo: marca en la pared (luna rota a la altura de un escaparate) o algo ligero que cae
    disparo(x, y, z, h, largo) {
      const bx = x + Math.sin(h) * largo, bz = z + Math.cos(h) * largo, alto = y + (azar.flujo('destroz')() - .3) * .5, cristal = azar.flujo('destroz')() < .4;
      if (enPared(x, z, bx, bz, alto, cristal ? 'cristal' : 'bala', cristal ? 1.1 : .22) && cristal) sonido('cristal', x, z, 1);
    },
    choque(p, fuerza) { const s = p.v >= 0 ? 1 : -1; const ax = p.x, az = p.z, bx = p.x + Math.sin(p.h) * s * 4, bz = p.z + Math.cos(p.h) * s * 4; if (enPared(ax, az, bx, bz, p.y + .7, fuerza > .3 ? 'cristal' : 'rozada', 1 + fuerza)) { if (fuerza > .3) { sonido('cristal', ax, az, 1); delito(1); } return true; } return false; },
    paso(dt, p) {
      for (let i = trozos.length - 1; i >= 0; i--) {
        const t = trozos[i], g = t.g; if ((t.vida -= dt) < 0) { scene.remove(g); trozos.splice(i, 1); continue; }
        if (t.quieto) continue;
        t.vy -= 9.8 * dt; g.position.x += t.vx * dt; g.position.z += t.vz * dt; g.position.y = Math.max(t.suelo + (t.alto ? 0 : .12), g.position.y + t.vy * dt);
        const enSuelo = g.position.y <= t.suelo + .13;
        t.giro = Math.min(Math.PI / 2, t.giro + dt * (t.alto ? .4 + t.giro * 3 : 6));
        g.quaternion.setFromAxisAngle(t.eje, t.giro).multiply(t.q0);
        if (enSuelo) { t.vx *= Math.max(0, 1 - dt * 5); t.vz *= Math.max(0, 1 - dt * 5); t.vy = 0; if (t.giro >= Math.PI / 2 && Math.hypot(t.vx, t.vz) < .2) t.quieto = true; }
      }
      for (let i = chorros.length - 1; i >= 0; i--) if ((chorros[i].vida -= dt) < 0) chorros.splice(i, 1);
      // reparaciones: pasado un rato, y sin nadie mirando
      if ((revisa -= dt) < 0) {
        revisa = 3; const t = ahoraMs();
        for (const [k, cuando] of rotos) if (t - cuando > REPARA) rotos.delete(k);
        for (const ch of W.chunks.values()) { const I = indices.get(ch); if (I && Math.hypot(ch.cx * 256 - p.x, ch.cz * 256 - p.z) > 60) for (const q of I.values()) if (q.roto && !rotos.has(q.k)) repone(ch, q); }
      }
    },
    chorros,
  };
}
