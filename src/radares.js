// Radares moviles, tipo Waze: la policia los monta solo en autopistas y autovias, nunca dentro de los pueblos, y los va cambiando de sitio. Salen del
// reloj, asi que todos los jugadores ven los mismos. Aparecen en el mapa cuando alguien los avisa (otro conductor, o tu al pasar).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { geoVeh } from './flota.js';
import { UNIFORME } from './people.js';

const TURNO = 12 * 60000, CUANTOS = 9;
const azar = n => { const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); };
const pinta = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };

export function creaRadares({ scene, M, sim, material, toast, multa, ahora = Date.now }) {
  const enPueblo = (x, z) => !!M.urban?.(x, z), rapidas = M.E.filter(e => { if (e.cls > 1 || e.len < 60) return false; const q = M.at(e, e.len / 2); return e.cls === 0 || !enPueblo(q.x, q.z); });
  const aparato = mergeGeometries([
    ...[0, 2.1, 4.2].map(a => pinta(new THREE.CylinderGeometry(.025, .03, 1.3, 5).rotateZ(.22).rotateY(a).translate(Math.cos(a) * .14, .62, -Math.sin(a) * .14), '#2a2d31')),
    pinta(new THREE.BoxGeometry(.42, .5, .3).translate(0, 1.45, 0), '#6d737a'), pinta(new THREE.CylinderGeometry(.09, .09, .06, 12).rotateX(Math.PI / 2).translate(-.08, 1.52, .17), '#0a0c10'),
    pinta(new THREE.BoxGeometry(.13, .1, .04).translate(.1, 1.34, .16), '#e8ecf0')]);
  const montajes = [0, 1, 2].map(() => {
    const g = new THREE.Group(), a = new THREE.Mesh(aparato, material.prop), c = new THREE.Mesh(geoVeh('suv', '#f4f6f8', 1), material.car);
    a.castShadow = c.castShadow = true; c.position.set(.6, 0, -6.5); g.add(a, c); g.visible = false; scene.add(g); return { g, coche: c, de: null };
  });
  let turno = -1, lista = [], destello = 0;
  function reparte(t) {
    turno = t; lista = [];
    for (let i = 0; lista.length < CUANTOS && i < CUANTOS * 4; i++) {
      const L = rapidas; if (!L.length) continue;
      const e = L[azar(t * 7.31 + i * 13.7) * L.length | 0], s = e.len * (.25 + .5 * azar(t + i * 3.1)), q = M.at(e, s), sentido = e.one || azar(t * 1.7 + i) < .5 ? 1 : -1;
      const x = q.x + q.mx * sentido * (e.hw + 1.4), z = q.z + q.mz * sentido * (e.hw + 1.4);
      if (lista.some(o => Math.hypot(o.x - x, o.z - z) < 600) || e.cls && enPueblo(x, z) || M.inBuilding(x, z) >= 0) continue;
      // mira hacia quien llega
      lista.push({ e, x, z, h: Math.atan2(-q.dx * sentido, -q.dz * sentido), lim: sim.red.limite(e), aviso: t * TURNO + (15 + azar(t * 5.3 + i) * 220) * 1000, cazado: false, oido: false });
    }
  }
  const km = v => Math.round(v * 3.6);
  return {
    get lista() { if (turno < 0) reparte(Math.floor(ahora() / TURNO)); return lista; },
    avisados() { const t = ahora(); return this.lista.filter(r => t >= r.aviso); },
    paso(p, conduce) {
      const t = ahora(), n = Math.floor(t / TURNO); if (n !== turno) reparte(n);
      const cerca = lista.filter(r => Math.abs(r.x - p.x) < 260 && Math.abs(r.z - p.z) < 260).slice(0, montajes.length);
      montajes.forEach((m, i) => {
        const r = cerca[i] || null; if (r === m.de) return; m.de = r; m.g.visible = !!r; if (!r) return;
        m.g.position.set(r.x, M.H(r.x, r.z) + .05, r.z); m.g.rotation.y = r.h; m.coche.rotation.y = Math.PI;
      });
      for (const r of lista) {
        const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz); if (d > 420) continue;
        const delante = dx * Math.sin(p.h) + dz * Math.cos(p.h) > 0;
        if (d < 55 && t < r.aviso) { r.aviso = t; r.oido = true; toast('📷 Radar a la vista: has avisado a los demás'); }
        else if (conduce && !r.oido && t >= r.aviso && delante && d > 60) { r.oido = true; toast(`📷 Radar avisado a ${Math.round(d / 50) * 50} m · límite ${km(r.lim)}`); }
        if (conduce && !r.cazado && d < 14 && Math.abs(p.v) > r.lim + 2.8) {
          r.cazado = true; destello = 1; const exceso = km(Math.abs(p.v)) - km(r.lim), euros = exceso > 30 ? 200 : 100;
          toast(`📷 Radar: ${km(Math.abs(p.v))} km/h en zona de ${km(r.lim)} · multa ${euros} €`); multa(euros);
          const f = document.getElementById('fade'); if (f) { const antes = f.style.background; f.style.transition = 'none'; f.style.background = '#fff'; f.style.opacity = '.8'; setTimeout(() => { f.style.transition = ''; f.style.opacity = ''; f.style.background = antes; }, 140); }
        }
      }
    },
    // el agente que atiende cada radar montado
    gente(C) { for (const m of montajes) { const r = m.de; if (!r) continue; const ax = r.x - Math.sin(r.h) * 1.6 + Math.cos(r.h) * .7, az = r.z - Math.cos(r.h) * 1.6 - Math.sin(r.h) * .7; sim.cuerpoDe(m, C, ax, az, r.h, UNIFORME + 7, { y: M.H(ax, az) + .05 }); } },
  };
}
