// Daños de los vehiculos: rozado, abollado donde recibe el golpe, vapor, humo, chispas, ardiendo, explosion y marcas de quemadura.
import * as THREE from 'three';
import { lienzo } from './interior.js';
import { esMoto } from './flota.js';

// copia de la carroceria con la chapa hundida y tiznada en cada golpe (x, z en coordenadas del coche)
function abolla(base, golpes) {
  const g = base.clone(), P = g.attributes.position, C = g.attributes.color;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i), dano = 0; if (y < .12) continue;
    for (const q of golpes) { const d = Math.hypot(x - q.x, z - q.z), r = .85 + q.f * .7; if (d < r) { const k = (1 - d / r) * q.f, ruido = 1 + Math.sin(i * 12.9898) * .45; x -= x * k * .20 * ruido; z -= (z > 0 ? 1 : -1) * k * .28 * ruido; y -= k * .09 * ruido * (y > .7 ? 1 : .2); dano += k; } }
    P.setXYZ(i, x, y, z);
    if (C && dano > 0) { const s = Math.max(.45, 1 - dano * .65 * (i % 3 ? .5 : 1)); C.setXYZ(i, C.getX(i) * s, C.getY(i) * s, C.getZ(i) * s); }
  }
  P.needsUpdate = true;
  g.computeVertexNormals(); // las abolladuras recogen la luz real en lugar de verse planas
  return g;
}

const texBola = (dentro, fuera) => lienzo(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, dentro); r.addColorStop(1, fuera); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const texQuemadura = () => lienzo(128, 128, g => {
  const r = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  r.addColorStop(0, 'rgba(12,10,8,.88)'); r.addColorStop(.55, 'rgba(26,22,18,.58)'); r.addColorStop(1, 'rgba(26,22,18,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const QUEMADO = new THREE.MeshLambertMaterial({ color: '#17130f' });

export function creaDano({ scene, M, sim, sonido, toast, delito, herir, alExplotar }) {
  const HUMO_T = texBola('rgba(64,64,66,.82)', 'rgba(85,85,88,0)');
  const VAPOR_T = texBola('rgba(232,238,244,.75)', 'rgba(220,230,240,0)');
  const FUEGO_T = texBola('rgba(255,225,120,1)', 'rgba(230,70,10,0)');
  const AGUA_T = texBola('rgba(220,240,255,.9)', 'rgba(150,200,255,0)');
  const CHISPA_T = texBola('rgba(255,248,185,1)', 'rgba(255,140,20,0)');
  const HUMO = { map: HUMO_T }, VAPOR = { map: VAPOR_T }, FUEGO = { map: FUEGO_T }, AGUA = { map: AGUA_T }, CHISPA = { map: CHISPA_T };
  const QUEMA_MAT = new THREE.MeshBasicMaterial({ map: texQuemadura(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const QUEMA_GEO = new THREE.PlaneGeometry(6.8, 6.8).rotateX(-Math.PI / 2);

  // pool fijo de sprites: sin mat.clone()/dispose() en cada bocanada ni tirones de GC
  const MAX_NUBES = 96;
  const nubes = [], libres = [], conDano = new Set(), marcas = [];
  const tomaSprite = map => {
    let s = libres.pop();
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
      scene.add(s);
    } else {
      s.material.map = map;
      s.material.opacity = 1;
      s.visible = true;
    }
    return s;
  };
  const sueltaNube = n => { n.s.visible = false; libres.push(n.s); };

  function nube(mat, x, y, z, tam, vida, sube = 1.2, vx = 0, vz = 0, grav = 0) {
    if (nubes.length >= MAX_NUBES) sueltaNube(nubes.shift());
    const map = mat?.map || HUMO_T;
    const s = tomaSprite(map);
    s.position.set(x, y, z); s.scale.setScalar(tam);
    nubes.push({ s, vida, total: vida, sube, tam, vx, vz, grav, chispa: map === CHISPA_T });
  }
  function chispas(x, y, z, cuantas = 8, dx = 0, dz = 0) {
    for (let i = 0; i < cuantas; i++) {
      const a = Math.random() * 6.283, sp = 2 + Math.random() * 5.5;
      nube(CHISPA, x + (Math.random() - .5) * .3, y + .25 + Math.random() * .3, z + (Math.random() - .5) * .3,
        .22 + Math.random() * .18, .22 + Math.random() * .26, 1.5 + Math.random() * 2.5,
        Math.cos(a) * sp + dx * 2, Math.sin(a) * sp + dz * 2, 11);
    }
  }
  function marcaQuemadura(x, z) {
    const m = new THREE.Mesh(QUEMA_GEO, QUEMA_MAT);
    m.position.set(x, M.H(x, z) + .09, z);
    m.rotation.y = Math.random() * 6.283;
    scene.add(m);
    marcas.push(m);
    if (marcas.length > 10) scene.remove(marcas.shift());
  }
  const maxAbollados = () => sim.maxCars > 40 ? 30 : sim.maxCars > 20 ? 12 : 6;

  // v: vehiculo suelto, coche del trafico o patrulla (algo con .mesh y .type); lado: desde donde llega el golpe, en el mundo
  function golpe(v, fuerza, dx, dz) {
    if (!v?.mesh || v.quemado) return;
    const h = v.mesh.rotation.y, lx = dx * Math.cos(h) - dz * Math.sin(h), lz = dx * Math.sin(h) + dz * Math.cos(h), n = Math.hypot(lx, lz) || 1;
    if (fuerza >= .06) {
      (v.golpes || (v.golpes = [])).push({ x: lx / n * .9, z: lz / n * 2.1, f: Math.min(1, fuerza) });
      if (v.golpes.length > 8) v.golpes.shift();
      v.golpeado = true; conDano.add(v);
    }
    v.dano = Math.min(1.2, (v.dano || 0) + fuerza * (esMoto(v.type) ? .45 : .22));
    // un golpe fuerte y sesgado tuerce algo la direccion
    if (v.dano > .42) v.desvio = Math.max(-.55, Math.min(.55, (v.desvio || 0) + (lx / n) * Math.min(.25, fuerza * .28)));
    if (fuerza > .35) {
      const q = v.mesh.position;
      chispas(q.x + dx * .9, q.y + .45, q.z + dz * .9, Math.min(12, Math.round(4 + fuerza * 8)), -dx, -dz);
    }
    if (fuerza >= .1) sim.piezas?.golpe(v, fuerza, dx, dz); // dx, dz apuntan hacia donde se golpea
    sonido(fuerza > .45 ? 'choque' : 'golpe', v.mesh.position.x, v.mesh.position.z, Math.min(1, .28 + fuerza * .75));
  }
  function explota(v) {
    if (v.quemado) return;
    const q = v.mesh.position; v.quemado = true; v.dano = 1.2;
    for (let i = 0; i < 16; i++) nube(FUEGO, q.x + Math.random() * 3.2 - 1.6, q.y + Math.random() * 2.2, q.z + Math.random() * 3.2 - 1.6, 2 + Math.random() * 3.2, .5 + Math.random() * .75, 2.2, (Math.random() - .5) * 2.5, (Math.random() - .5) * 2.5);
    chispas(q.x, q.y + .7, q.z, 16, 0, 0);
    marcaQuemadura(q.x, q.z);
    sonido('explosion', q.x, q.z, 1); herir(q.x, q.z, 8); sim.piezas?.lanza(q.x, q.z, 10, 1); sim.susto(q.x, q.z, 65);
    v.mesh.material = QUEMADO;
    if (v.fis?.lanza) v.fis.lanza((Math.random() - .5) * 2.5, 4.2, (Math.random() - .5) * 2.5);
    // reaccion en cadena: coches cercanos reciben metralla y onda expansiva
    const cerca = [...sim.traffic, ...sim.loose.filter(o => o.kind === 'car' && o !== v), ...(sim.patrullas?.() || []).filter(o => o !== v)];
    for (const o of cerca) {
      if (!o?.mesh || o === v || o.quemado) continue;
      const dx = o.mesh.position.x - q.x, dz = o.mesh.position.z - q.z, d = Math.hypot(dx, dz);
      if (!(d <= 9.5 && d >= .2)) continue; // (tambien descarta posiciones invalidas)
      const u = d || 1, k = 1 - d / 9.5;
      golpe(o, .45 + k * .65, -dx / u, -dz / u);
      if (o.dano >= 1.0 && !o.fuego) o.fuego = 2.5;
      if (o.fis?.lanza) o.fis.lanza(dx / u * k * 8, 2.5 * k + .8, dz / u * k * 8);
    }
    alExplotar?.(q.x, q.z);
  }
  function abandona(v) { v.golpes = []; v.dano = 0; v.desvio = 0; v.fuego = 0; v.quemado = false; v.golpeado = false; conDano.delete(v); }

  return {
    golpe, explota, nube, chispas, AGUA, HUMO, VAPOR, FUEGO, CHISPA, conDano, abandona,
    repara(v) { sim.piezas?.repara(v); if (v.mesh && v.geoSana) v.mesh.geometry = v.geoSana; v.geoRota?.dispose(); v.geoRota = v.geoSana = null; v.mesh && v.quemado && (v.mesh.material = sim.W.m.car); abandona(v); },
    // factor de velocidad punta que le queda
    fuerza: v => !v?.dano ? 1 : v.quemado || v.dano >= 1.0 ? 0 : v.dano > .85 ? .42 : v.dano > .65 ? .68 : v.dano > .4 ? .88 : 1,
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
        if (v.dano > .62 && v.dano <= .82 && Math.random() < dt * 5.5) nube(VAPOR, mx + (Math.random() - .5) * .35, my - .05, mz + (Math.random() - .5) * .35, .52 + (v.dano - .6) * .9, 1.35, 1.3);
        if (v.dano > .78 && Math.random() < dt * 9) nube(HUMO, mx, my, mz, .7 + v.dano * .6, 1.8);
        if (v.dano >= 1.0) { v.fuego = (v.fuego || 0) + dt; if (v.fuego < .1) toast('¡Fuego! Aléjate del vehículo'); if (Math.random() < dt * 14) nube(FUEGO, mx + Math.random() - .5, my - .2, mz + Math.random() - .5, .9, .45, 2.2); if (v.fuego > 7) explota(v); }
      }
      for (let i = nubes.length - 1; i >= 0; i--) {
        const n = nubes[i];
        if ((n.vida -= dt) < 0) { sueltaNube(n); nubes.splice(i, 1); continue; }
        n.s.position.x += n.vx * dt;
        n.s.position.z += n.vz * dt;
        n.sube -= n.grav * dt;
        n.s.position.y += n.sube * dt;
        if (n.chispa) n.s.scale.setScalar(n.tam * (n.vida / n.total));
        else n.s.scale.setScalar(n.tam * (1.6 - n.vida / n.total * .6));
        n.s.material.opacity = Math.min(1, n.vida / n.total * 1.4);
      }
    },
  };
}
