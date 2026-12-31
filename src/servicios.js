import { azar } from './core/semilla.js';
// Bomberos, ambulancia y grua: salen de lejos, llegan por las calles hasta el siniestro, hacen su trabajo y se van.
import * as THREE from 'three';
import { geoVeh } from './flota.js';

const TIPOS = { bomberos: { color: '#c3111c', tipo: 'van', s: 1.25, t: 8 }, ambulancia: { color: '#f4f6f8', tipo: 'van', s: 1.05, t: 7, franja: '#e0a800' }, grua: { color: '#e8b100', tipo: 'van', s: 1.1, t: 6 } };

export function creaServicios({ scene, M, W, sim, gps, dano, toast }) {
  const activos = [], atendidos = new WeakSet();
  const luz = new THREE.MeshBasicMaterial({ color: '#ffb000', toneMapped: false }), azul = new THREE.MeshBasicMaterial({ color: '#1f6bff', toneMapped: false }), off = new THREE.MeshBasicMaterial({ color: '#222733' });
  function envia(clase, obj, x, z) {
    const T = TIPOS[clase]; let q = null;
    for (let i = 0; i < 12 && !q; i++) { const a = azar.flujo('servicios')() * 6.283, r = M.nearRoad(x + Math.cos(a) * 260, z + Math.sin(a) * 260, 80, e => e.cls < 6); if (r) q = r; }
    const destino = gps.cerca(x, z); if (!q || !destino) return;
    const b = Object.create(gps); b.dest = { q: destino, x: destino.x, z: destino.z }; b.libre = true; const R = b.calcula(q.x, q.z); if (!R) return;
    const mesh = sim.mesh(geoVeh(T.tipo, T.color, 1), null, 1); mesh.scale.setScalar(T.s);
    const barra = new THREE.Mesh(new THREE.BoxGeometry(1.1, .14, .28), off); barra.position.set(0, 2.15, .9); mesh.add(barra);
    activos.push({ clase, T, obj, x, z, ruta: R.xy, k: 0, px: R.xy[0], pz: R.xy[1], h: 0, mesh, barra, fase: 'va', t: 0, vida: 180 });
  }
  return {
    activos,
    // obj: vehiculo quemado o ardiendo, o una persona herida
    llama(clase, obj, x, z) { if (atendidos.has(obj) || activos.length >= 3) return; atendidos.add(obj); toast(clase === 'bomberos' ? 'Vienen los bomberos' : clase === 'ambulancia' ? 'Viene una ambulancia' : 'Viene la grúa'); envia(clase, obj, x, z); },
    paso(dt, t) {
      for (let i = activos.length - 1; i >= 0; i--) {
        const s = activos[i], r = s.ruta, n = r.length / 2;
        const retira = () => { scene.remove(s.mesh); activos.splice(i, 1); };
        if ((s.vida -= dt) < 0) { retira(); continue; }
        if (s.fase === 'va' || s.fase === 'vuelve') {
          let paso = 14 * dt;
          while (paso > 0 && s.k < n - 1) { const bx = r[2 * s.k + 2], bz = r[2 * s.k + 3], d = Math.hypot(bx - s.px, bz - s.pz); if (d <= paso) { s.px = bx; s.pz = bz; s.k++; paso -= d; } else { s.h = Math.atan2(bx - s.px, bz - s.pz); s.px += (bx - s.px) / d * paso; s.pz += (bz - s.pz) / d * paso; paso = 0; } }
          if (s.fase === 'va' && (s.k >= n - 1 || Math.hypot(s.px - s.x, s.pz - s.z) < 7)) { s.fase = 'trabaja'; s.t = s.T.t; }
          else if (s.fase === 'vuelve' && (s.k >= n - 1 || s.t++ > 1500)) { retira(); continue; }
        } else {
          s.t -= dt;
          if (s.clase === 'bomberos' && azar.flujo('efectos')() < dt * 25) { const f = azar.flujo('efectos')(); dano.nube(dano.AGUA, s.px + (s.x - s.px) * f, W.groundY(s.x, s.z) + 1 + Math.sin(f * 3) * 1.5, s.pz + (s.z - s.pz) * f, .5, .5, -.5); }
          if (s.t <= 0) {
            const o = s.obj;
            if (s.clase === 'bomberos') { o.fuego = 0; if (!o.quemado) o.dano = .8; if (o.quemado) envia('grua', o, s.x, s.z); }
            else if (s.clase === 'grua') { scene.remove(o.mesh); o.dead = true; const k = sim.loose.indexOf(o); if (k >= 0) sim.loose.splice(k, 1); const j = sim.traffic.indexOf(o); if (j >= 0) sim.traffic.splice(j, 1); dano.abandona(o); }
            else { o.gone = 99; }
            // se vuelve por donde vino
            const vuelta = []; for (let k = Math.min(s.k, n - 1); k >= 0; k--) vuelta.push(r[2 * k], r[2 * k + 1]); s.ruta = vuelta; s.k = 0; s.fase = 'vuelve'; s.t = 0; s.vida = 90;
          }
        }
        s.mesh.position.set(s.px, W.groundY(s.px, s.pz) + .05, s.pz); s.mesh.rotation.y = s.h;
        s.barra.material = s.fase === 'vuelve' ? off : Math.floor(t * 5) % 2 ? (s.clase === 'grua' ? luz : azul) : off;
      }
    },
  };
}
