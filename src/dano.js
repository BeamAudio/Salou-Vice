// Daños de los vehiculos: rozado, abollado donde recibe el golpe, destrozado, echando humo, ardiendo y explosion.
import * as THREE from 'three';
import { lienzo } from './interior.js';
import { esMoto } from './flota.js';

// copia de la carroceria con la chapa hundida y tiznada en cada golpe (x, z en coordenadas del coche)
function abolla(base, golpes) {
  const g = base.clone(), P = g.attributes.position, C = g.attributes.color;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i), dano = 0; if (y < .12) continue;
    for (const q of golpes) { const d = Math.hypot(x - q.x, z - q.z), r = .9 + q.f; if (d < r) { const k = (1 - d / r) * q.f, ruido = 1 + Math.sin(i * 12.9898) * .5; x -= x * k * .35 * ruido; z -= (z > 0 ? 1 : -1) * k * .5 * ruido; y -= k * .14 * ruido * (y > .7 ? 1 : .2); dano += k; } }
    P.setXYZ(i, x, y, z);
    if (C && dano > 0) { const s = Math.max(.35, 1 - dano * .9 * (i % 3 ? .6 : 1)); C.setXYZ(i, C.getX(i) * s, C.getY(i) * s, C.getZ(i) * s); }
  }
  P.needsUpdate = true; return g;
}

const bola = (dentro, fuera) => new THREE.SpriteMaterial({ map: lienzo(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, dentro); r.addColorStop(1, fuera); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false });
const QUEMADO = new THREE.MeshLambertMaterial({ color: '#17130f' });

export function creaDano({ scene, M, sim, sonido, toast, delito, herir }) {
  const HUMO = bola('rgba(70,70,70,.8)', 'rgba(90,90,90,0)'), FUEGO = bola('rgba(255,225,120,1)', 'rgba(230,70,10,0)'), AGUA = bola('rgba(220,240,255,.9)', 'rgba(150,200,255,0)');
  const nubes = [], conDano = new Set();
  function nube(mat, x, y, z, tam, vida, sube = 1.2) {
    if (nubes.length > 90) scene.remove(nubes.shift().s);
    const s = new THREE.Sprite(mat.clone()); s.position.set(x, y, z); s.scale.setScalar(tam); scene.add(s); nubes.push({ s, vida, total: vida, sube, tam });
  }
  const maxAbollados = () => sim.maxCars > 40 ? 30 : sim.maxCars > 20 ? 12 : 6;

  // v: vehiculo suelto, coche del trafico o patrulla (algo con .mesh y .type); lado: desde donde llega el golpe, en el mundo
  function golpe(v, fuerza, dx, dz) {
    if (!v?.mesh || v.quemado) return;
    const h = v.mesh.rotation.y, lx = dx * Math.cos(h) - dz * Math.sin(h), lz = dx * Math.sin(h) + dz * Math.cos(h), n = Math.hypot(lx, lz) || 1;
    (v.golpes || (v.golpes = [])).push({ x: lx / n * .9, z: lz / n * 2.1, f: Math.min(1, fuerza) });
    if (v.golpes.length > 8) v.golpes.shift();
    v.dano = Math.min(1.2, (v.dano || 0) + fuerza * (esMoto(v.type) ? .8 : .45)); v.golpeado = true; conDano.add(v);
    sim.piezas?.golpe(v, fuerza, dx, dz); // dx, dz apuntan hacia donde se golpea
    sonido(fuerza > .4 ? 'choque' : 'golpe', v.mesh.position.x, v.mesh.position.z, Math.min(1, .4 + fuerza));
  }
  function explota(v) {
    const q = v.mesh.position; v.quemado = true; v.dano = 1.2;
    for (let i = 0; i < 14; i++) nube(FUEGO, q.x + Math.random() * 3 - 1.5, q.y + Math.random() * 2, q.z + Math.random() * 3 - 1.5, 2 + Math.random() * 3, .5 + Math.random() * .7, 2);
    sonido('explosion', q.x, q.z, 1); herir(q.x, q.z, 7); sim.piezas?.lanza(q.x, q.z, 9, 1); sim.susto(q.x, q.z, 60); v.mesh.material = QUEMADO;
  }
  function abandona(v) { v.golpes = []; v.dano = 0; v.fuego = 0; v.quemado = false; v.golpeado = false; conDano.delete(v); }

  return {
    golpe, explota, nube, AGUA, conDano, abandona,
    repara(v) { sim.piezas?.repara(v); if (v.mesh && v.geoSana) v.mesh.geometry = v.geoSana; v.geoRota?.dispose(); v.geoRota = v.geoSana = null; v.mesh && v.quemado && (v.mesh.material = sim.W.m.car); abandona(v); },
    // factor de velocidad punta que le queda
    fuerza: v => !v?.dano ? 1 : v.quemado || v.dano >= .95 ? 0 : v.dano > .7 ? .35 : v.dano > .45 ? .65 : v.dano > .25 ? .88 : 1,
    paso(dt, p) {
      let abollados = 0;
      const orden = [...conDano].sort((a, b) => Math.hypot(a.mesh.position.x - p.x, a.mesh.position.z - p.z) - Math.hypot(b.mesh.position.x - p.x, b.mesh.position.z - p.z));
      for (const v of orden) {
        const m = v.mesh; if (!m.parent || v.dead) { v.geoRota?.dispose(); conDano.delete(v); continue; }
        const d = Math.hypot(m.position.x - p.x, m.position.z - p.z), cambia = m.geometry !== v.geoRota;
        // la carroceria abollada se rehace cuando cambia el golpe o el nivel de detalle
        if (v.golpes?.length && d < 90 && abollados < maxAbollados()) { abollados++; if (cambia || v.golpeado) { if (cambia) v.geoSana = m.geometry; v.geoRota?.dispose(); v.geoRota = abolla(v.geoSana, v.golpes); m.geometry = v.geoRota; v.golpeado = false; } }
        if (d > 160) continue;
        const h = m.rotation.y, mx = m.position.x + Math.sin(h) * 1.6, mz = m.position.z + Math.cos(h) * 1.6, my = m.position.y + 1;
        if (v.quemado) { if (Math.random() < dt * 4) nube(HUMO, mx, my, mz, 1.4, 2.5, 1.6); continue; }
        if (v.dano > .7 && Math.random() < dt * 9) nube(HUMO, mx, my, mz, .7 + v.dano * .6, 1.8);
        if (v.dano >= .95) { v.fuego = (v.fuego || 0) + dt; if (v.fuego < .1) toast('¡Fuego! Aléjate del vehículo'); if (Math.random() < dt * 14) nube(FUEGO, mx + Math.random() - .5, my - .2, mz + Math.random() - .5, .9, .45, 2.2); if (v.fuego > 7) explota(v); }
      }
      for (let i = nubes.length - 1; i >= 0; i--) { const n = nubes[i]; if ((n.vida -= dt) < 0) { scene.remove(n.s); n.s.material.dispose(); nubes.splice(i, 1); continue; } n.s.position.y += n.sube * dt; n.s.scale.setScalar(n.tam * (1.6 - n.vida / n.total * .6)); n.s.material.opacity = Math.min(1, n.vida / n.total * 1.4); }
    },
  };
}
