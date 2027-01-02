// Limites claros de la zona jugable: controles policiales de los Mossos d'Esquadra en las salidas de carretera
// (coche patrulla con luces azules, valla, conos y 2 agentes), detencion sin multa con traslado a Comissaria
// dels Mossos d'Esquadra, y perimetro visible en el mapa grande y minimapa.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from '../models.js';
import { carGeo } from '../flota.js';
import { patrulla } from '../policia.js';

export const LIMITE = { x0: -8050, x1: 4650, z0: -9150, z1: 3150 };
const MOSSOS_UNIFORME = 2e6; // UNIFORME * 2 (Mossos d'Esquadra en src/people.js)

export function dentroLimite(x, z, lim = LIMITE, margen = 0) {
  return x >= lim.x0 + margen && x <= lim.x1 - margen && z >= lim.z0 + margen && z <= lim.z1 - margen;
}

// busca todos los tramos de carretera que cruzan el perimetro LIMITE y devuelve puntos de control deduplicados
export function crucesLimite(M, lim = LIMITE) {
  const out = [];
  const lados = [
    ['x', lim.x0, 'Oeste'],
    ['x', lim.x1, 'Este'],
    ['z', lim.z0, 'Norte'],
    ['z', lim.z1, 'Sur'],
  ];
  for (const e of M.E || []) {
    if (e.cls > 9) continue;
    const p = e.p;
    for (let i = 0; i < e.np - 1; i++) {
      const ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * i + 2], bz = p[2 * i + 3];
      for (const [eje, val, lado] of lados) {
        const a = eje === 'x' ? ax : az, b = eje === 'x' ? bx : bz;
        if ((a - val) * (b - val) > 0 || a === b) continue;
        const t = (val - a) / (b - a);
        if (t < 0 || t > 1) continue;
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (eje === 'x' && (z < lim.z0 - 10 || z > lim.z1 + 10)) continue;
        if (eje === 'z' && (x < lim.x0 - 10 || x > lim.x1 + 10)) continue;
        // evitar controles en el agua
        if (M.H && M.H(x, z) < -.25) continue;
        if (out.some(o => Math.hypot(o.x - x, o.z - z) < 22)) continue;
        const l = Math.hypot(bx - ax, bz - az) || 1;
        let dx = (bx - ax) / l, dz = (bz - az) / l;
        // orientar el control mirando hacia el interior del mapa
        const haciaDentro = eje === 'x' ? (val === lim.x0 ? dx > 0 : dx < 0) : (val === lim.z0 ? dz > 0 : dz < 0);
        if (!haciaDentro) { dx = -dx; dz = -dz; }
        out.push({ x, z, dx, dz, hw: Math.max(2.6, Math.min(7.5, e.hw || 3.8)), h: Math.atan2(dx, dz), lado });
      }
    }
  }
  return out;
}

function cartelControl() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  // estética oficial Mossos d'Esquadra: azul marino + banda roja catalana + letras blancas claras
  g.fillStyle = '#0f2247'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#c8102e'; g.fillRect(0, 0, 512, 16); g.fillRect(0, 112, 512, 16);
  g.fillStyle = '#ffffff'; g.fillRect(0, 16, 512, 4); g.fillRect(0, 108, 512, 4);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 32px system-ui,sans-serif'; g.fillText("CONTROL MOSSOS D'ESQUADRA", 256, 50, 484);
  g.font = '700 20px system-ui,sans-serif'; g.fillStyle = '#f5d26a'; g.fillText('ALTO · LÍMIT DE ZONA · ACCÉS RESTRINGIT', 256, 86, 484);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function creaLimites({ scene, M, W, sim, toast, onDetener, lim = LIMITE }) {
  const cruces = crucesLimite(M, lim);
  const liso = new THREE.MeshLambertMaterial({ vertexColors: true });
  const matCartel = new THREE.MeshBasicMaterial({ map: cartelControl(), toneMapped: false });
  const matBaliza = new THREE.MeshBasicMaterial({ color: 0x2a8cff, toneMapped: false });
  const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const vallaGeo = mergeGeometries([
    // valla de control policial azul/roja/blanca
    part(Box(1, .84, .34), '#132752', 0, .42, 0),
    part(Box(1, .14, .38), '#c8102e', 0, .68, 0),
    part(Box(1, .08, .39), '#f4f6fa', 0, .54, 0),
    part(Box(.10, 2.25, .10), '#4a5462', -.42, 1.12, -.06),
    part(Box(.10, 2.25, .10), '#4a5462', .42, 1.12, -.06),
  ]);
  const conoGeo = mergeGeometries([
    part(new THREE.CylinderGeometry(.06, .19, .62, 8), '#f05a19', 0, .31, 0),
    part(new THREE.CylinderGeometry(.11, .14, .14, 8), '#f5f6f4', 0, .36, 0),
    part(Box(.38, .05, .38), '#26292d', 0, .025, 0),
  ]);
  const balizaGeo = new THREE.SphereGeometry(.14, 8, 6);
  const cartelGeo = new THREE.PlaneGeometry(3.4, .85);
  const suvGeo = carGeo('suv', '#f4f6f8', 1);

  // pool de 6 controles completos de los Mossos d'Esquadra en los cruces mas cercanos (< 420 m)
  const pool = Array.from({ length: 6 }, (_, idx) => {
    const g = new THREE.Group(); g.visible = false;
    const barra = new THREE.Mesh(vallaGeo, liso); barra.castShadow = barra.receiveShadow = true;
    const sig = new THREE.Mesh(cartelGeo, matCartel); sig.position.set(0, 1.92, .22);
    const sigB = new THREE.Mesh(cartelGeo, matCartel); sigB.position.set(0, 1.92, -.22); sigB.rotation.y = Math.PI;
    const balizas = [-1, 1].map(s => { const b = new THREE.Mesh(balizaGeo, matBaliza); b.position.set(s * 1.45, 2.38, 0); return b; });
    const conos = [-2.0, -.7, .7, 2.0].map(u => { const cn = new THREE.Mesh(conoGeo, liso); cn.position.set(u, 0, 3.6); return cn; });
    // coche patrulla de los Mossos d'Esquadra cruzado en el control con puente de luces azules
    const coche = new THREE.Mesh(suvGeo, W?.m?.car || liso);
    coche.castShadow = coche.receiveShadow = true;
    coche.position.set(1.6, 0, -2.1);
    coche.rotation.y = Math.PI * .36;
    const parpadea = patrulla(coche, 'Catalunya', 1, true);
    g.add(barra, sig, sigB, coche, ...balizas, ...conos);
    scene.add(g);
    return { g, barra, coche, parpadea, balizas, conos, de: null, ag1: { id: 'mf1_' + idx }, ag2: { id: 'mf2_' + idx } };
  });

  let avisoT = 0, repaso = 0, arrestoT = 0;

  function sujeta(p, dt, t = 0) {
    avisoT = Math.max(0, avisoT - dt);
    arrestoT = Math.max(0, arrestoT - dt);

    // actualizar controles de los Mossos cercanos
    if ((repaso -= dt) < 0) {
      repaso = .5;
      const cerca = cruces
        .filter(c => Math.abs(c.x - p.x) < 420 && Math.abs(c.z - p.z) < 420)
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
        .slice(0, pool.length);
      pool.forEach((slot, i) => {
        const c = cerca[i] || null;
        if (c === slot.de) return;
        slot.de = c; slot.g.visible = !!c;
        if (!c) return;
        const w = Math.max(4.4, c.hw * 2 + 1.2), y = W.groundY ? W.groundY(c.x, c.z) : M.H(c.x, c.z);
        slot.g.position.set(c.x, y, c.z); slot.g.rotation.y = c.h;
        slot.barra.scale.set(w, 1, 1);
        slot.coche.position.set(Math.min(2.2, w * .22), 0, -2.35);
        slot.balizas[0].position.x = -w * .42; slot.balizas[1].position.x = w * .42;
        slot.conos.forEach((cn, j) => { cn.position.x = ((j / 3) - .5) * Math.min(w - .6, 8.2); });
      });
    }
    // luces policiales azules en balizas y patrullas de los controles visibles
    const pulso = Math.sin(t * 9) > 0;
    matBaliza.color.setHex(pulso ? 0x2a8cff : 0x0b265c);
    for (let i = 0; i < pool.length; i++) if (pool[i].de) pool[i].parpadea(t + i * .17, true);

    const avion = p.mode === 'plane';
    const pad = avion ? 140 : 0;
    const minX = lim.x0 - pad, maxX = lim.x1 + pad, minZ = lim.z0 - pad, maxZ = lim.z1 + pad;
    const distBorde = Math.min(p.x - minX, maxX - p.x, p.z - minZ, maxZ - p.z);

    // aviso al acercarse al control del limite
    if (distBorde < (avion ? 240 : 95) && avisoT <= 0 && arrestoT <= 0) {
      avisoT = 11;
      toast?.(avion ? "✈️ Límite aéreo · Control de los Mossos más adelante" : "🚓 Control dels Mossos d'Esquadra más adelante · Límite de zona");
    }

    // detectar si alcanza el control policial en carretera (dentro de 7.5 m y saliendo) o cruza el limite
    let cruceCerca = null;
    if (!avion) {
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i].de; if (!c) continue;
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < 7.5) {
          // comprobar si intenta pasar hacia fuera (o ya en la linea del control)
          const fueraDot = (p.x - c.x) * c.dx + (p.z - c.z) * c.dz;
          if (fueraDot < 3.4) { cruceCerca = c; break; }
        }
      }
    }

    let fuera = !!cruceCerca;
    if (p.x < minX) { p.x = minX; if (p.vx < 0) p.vx = 0; if (p.ivx < 0) p.ivx = 0; fuera = true; }
    else if (p.x > maxX) { p.x = maxX; if (p.vx > 0) p.vx = 0; if (p.ivx > 0) p.ivx = 0; fuera = true; }
    if (p.z < minZ) { p.z = minZ; if (p.vz < 0) p.vz = 0; if (p.ivz < 0) p.ivz = 0; fuera = true; }
    else if (p.z > maxZ) { p.z = maxZ; if (p.vz > 0) p.vz = 0; if (p.ivz > 0) p.ivz = 0; fuera = true; }

    if (fuera) {
      // frenar con suavidad mientras los Mossos te detienen
      p.v = Math.min(0, p.v) * .25;
      if (p.veh?.fis?.cuerpo) {
        p.veh.fis.cuerpo.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
      if (arrestoT <= 0) {
        arrestoT = 5.0;
        avisoT = 8.0;
        if (onDetener) {
          onDetener({ cruce: cruceCerca, avion });
        } else {
          toast?.("🚓 Control dels Mossos d'Esquadra · Te llevan a comisaría sin multa");
        }
      }
    }
    return fuera;
  }

  // dibuja los 2 agentes de los Mossos d'Esquadra en cada control cercano (integrado en sim.extras)
  function dibujaGente(C, p, frustum = null) {
    if (!sim?.cuerpoDe) return;
    for (let i = 0; i < pool.length; i++) {
      const slot = pool[i], c = slot.de;
      if (!c) continue;
      const dp = Math.hypot(c.x - p.x, c.z - p.z);
      if (dp > 140) continue;
      const y = W.groundY ? W.groundY(c.x, c.z) : M.H(c.x, c.z);
      if (frustum && dp > 18 && !frustum.esfera(c.x, y + 1.2, c.z, 7)) continue;
      const fx = c.dx, fz = c.dz, rx = fz, rz = -fx;
      const a1x = c.x + fx * 3.1 - rx * Math.min(2.6, c.hw * .62);
      const a1z = c.z + fz * 3.1 - rz * Math.min(2.6, c.hw * .62);
      const a2x = c.x + fx * 1.1 + rx * Math.min(2.8, c.hw * .68);
      const a2z = c.z + fz * 1.1 + rz * Math.min(2.8, c.hw * .68);
      const mira1 = dp < 75 ? Math.atan2(p.x - a1x, p.z - a1z) : c.h;
      const mira2 = dp < 55 ? Math.atan2(p.x - a2x, p.z - a2z) : c.h - .35;
      sim.cuerpoDe(slot.ag1, C, a1x, a1z, mira1, MOSSOS_UNIFORME + i * 2 + 1, { y: W.groundY ? W.groundY(a1x, a1z) : y, modo: dp < 85 ? 'llama' : 'parado' });
      sim.cuerpoDe(slot.ag2, C, a2x, a2z, mira2, MOSSOS_UNIFORME + i * 2 + 2, { y: W.groundY ? W.groundY(a2x, a2z) : y, modo: 'parado' });
    }
  }

  // dibuja el limite de zona y los controles de los Mossos en el mapa grande y el minimapa
  function dibujaMapa(g, m, esMini = false) {
    g.save();
    if (!esMini) {
      g.fillStyle = 'rgba(12, 22, 40, .24)';
      const pad = 2500;
      g.fillRect(lim.x0 - pad, lim.z0 - pad, lim.x1 - lim.x0 + pad * 2, pad);
      g.fillRect(lim.x0 - pad, lim.z1, lim.x1 - lim.x0 + pad * 2, pad);
      g.fillRect(lim.x0 - pad, lim.z0, pad, lim.z1 - lim.z0);
      g.fillRect(lim.x1, lim.z0, pad, lim.z1 - lim.z0);
    }
    g.strokeStyle = 'rgba(22, 74, 190, .82)';
    g.lineWidth = Math.max(14, (esMini ? 2.5 : 3.2) / m);
    g.setLineDash([Math.max(40, 14 / m), Math.max(24, 9 / m)]);
    g.strokeRect(lim.x0, lim.z0, lim.x1 - lim.x0, lim.z1 - lim.z0);
    g.setLineDash([]);
    if (!esMini && m > .10) {
      for (const c of cruces) {
        const r = Math.max(13, 6.0 / m);
        g.fillStyle = '#0f2d6e'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, 1.5 / m);
        g.beginPath(); g.arc(c.x, c.z, r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#d61c36'; g.fillRect(c.x - r * .62, c.z - r * .16, r * 1.24, r * .32);
      }
    }
    g.restore();
  }

  return { lim, cruces, sujeta, dibujaGente, dibujaMapa, dentro: (x, z, m = 0) => dentroLimite(x, z, lim, m) };
}
