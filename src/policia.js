// Coche patrulla de la Policia Local de Catalunya: blanco, banda Battenberg azul y amarilla (decreto 114/2005) y luces azules.
// Sin escudos municipales ni marcas de fabricante.
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { geoVeh } from './flota.js';
import { lienzo } from './interior.js';

const CALCAS = new Map();
const calca = (geo, pos, giro, tam) => new DecalGeometry(new THREE.Mesh(geo), pos, new THREE.Euler(0, giro, 0), tam);
const lona = (w, h, pinta) => new THREE.MeshLambertMaterial({ map: lienzo(w, h, pinta), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });

let FORMAS = null; // la forma de las calcomanias sobre la chapa: la misma para todos los coches
function calcas(geo, pueblo, mossos) {
  const clave = mossos ? 'mossos' : pueblo;
  let c = CALCAS.get(clave); if (c) return c;
  geo.computeBoundingBox(); const b = geo.boundingBox, L = b.max.z - b.min.z, W = b.max.x, zc = (b.max.z + b.min.z) / 2, H = b.max.y - b.min.y;
  const lado = lona(1024, 192, g => {
    for (let x = 0, i = 0; x < 1024; x += 64, i++) for (let f = 0; f < 2; f++) { g.fillStyle = mossos ? (f ? '#c8102e' : '#14234f') : (i + f) % 2 ? '#f0e81c' : '#10409c'; g.fillRect(x, 92 + f * 50, 64, 50); }
    g.fillStyle = '#10409c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 62px system-ui,sans-serif'; g.fillText(mossos ? "MOSSOS D'ESQUADRA" : 'POLICIA LOCAL', 512, 34, 560); g.font = '700 28px system-ui,sans-serif'; g.fillText(pueblo.toUpperCase(), 512, 76, 560);
  });
  const atras = lona(512, 160, g => { for (let x = 0, i = 0; x < 512; x += 46, i++) { g.fillStyle = i % 2 ? '#f0e81c' : '#c8102e'; g.beginPath(); g.moveTo(x, 160); g.lineTo(x + 46, 160); g.lineTo(x + 80, 96); g.lineTo(x + 34, 96); g.fill(); } g.fillStyle = '#10409c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 56px system-ui,sans-serif'; g.fillText('POLICIA 092', 256, 46, 500); });
  const y = b.min.y + H * .46, t = new THREE.Vector3(L * .82, H * .36, W * .7);
  const F = FORMAS ||= [calca(geo, new THREE.Vector3(W * .92, y, zc), Math.PI / 2, t), calca(geo, new THREE.Vector3(-W * .92, y, zc), -Math.PI / 2, t),
    calca(geo, new THREE.Vector3(0, y, b.min.z + .1), Math.PI, new THREE.Vector3(W * 1.5, H * .34, .6))];
  c = { techo: b.max.y, partes: [
    [F[0], lado], [F[1], lado], [F[2], atras]] };
  CALCAS.set(clave, c); return c;
}

const AZUL = new THREE.MeshBasicMaterial({ color: '#1f6bff', toneMapped: false }), APAGADO = new THREE.MeshBasicMaterial({ color: '#0c1c48', toneMapped: false }), BARRA = new THREE.MeshLambertMaterial({ color: '#c8d0dc' });
const PIEZA = new THREE.BoxGeometry(.36, .12, .26), BASE = new THREE.BoxGeometry(1.1, .05, .3);

// viste una malla de coche ya creada con geoVeh('suv', blanco); devuelve parpadea(t, encendido)
export function patrulla(mesh, pueblo, lod = 1, mossos = false) {
  const c = calcas(geoVeh('suv', '#f4f6f8', lod), pueblo || 'Catalunya', mossos);
  for (const [g, m] of c.partes) mesh.add(new THREE.Mesh(g, m));
  const base = new THREE.Mesh(BASE, BARRA), a = new THREE.Mesh(PIEZA, APAGADO), b = new THREE.Mesh(PIEZA, APAGADO);
  base.position.set(0, c.techo + .02, -.2); a.position.set(.34, c.techo + .1, -.2); b.position.set(-.34, c.techo + .1, -.2); mesh.add(base, a, b);
  return (t, on = true) => { const k = on ? Math.floor(t * 5) % 2 : -1; a.material = k === 0 ? AZUL : APAGADO; b.material = k === 1 ? AZUL : APAGADO; };
}

// en la pantalla de carga: que ningun coche patrulla cueste un tiron la primera vez que aparece
export function preparaPatrullas(pueblos) { for (const n of pueblos) calcas(geoVeh('suv', '#f4f6f8', 1), n, false); calcas(geoVeh('suv', '#f4f6f8', 1), 'Catalunya', true); }
