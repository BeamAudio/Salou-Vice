// Reglas del diseno, comprobadas en cada cambio (ver SYSTEMS_DESIGN.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from '../lib/mapa.mjs';

const leer = f => fs.readFileSync(path.join(RAIZ, 'src', f), 'utf8');

// el nucleo no toca la pantalla, el sonido ni la pagina: asi corre en Node
const PROHIBIDO_EN_NUCLEO = /from ['"]three['"]|\bdocument\b|\bwindow\b|localStorage|navigator\.|requestAnimationFrame|AudioContext/;
test('src/core no usa three.js, la pagina, el sonido ni el almacenamiento', () => {
  const archivos = fs.readdirSync(path.join(RAIZ, 'src/core')).filter(f => f.endsWith('.js'));
  assert.ok(archivos.length >= 6, 'faltan archivos del nucleo');
  for (const f of archivos) assert.doesNotMatch(fs.readFileSync(path.join(RAIZ, 'src/core', f), 'utf8'), PROHIBIDO_EN_NUCLEO, f);
});

// la simulacion usa el azar y el reloj del nucleo, nunca los suyos
// (juego.js, trafico de pantalla y sonido quedan fuera hasta sus pasos de division)
const SIMULACION = ['sim.js', 'carril.js', 'trafico.js', 'mente.js', 'persecucion.js', 'vida.js', 'peatones.js', 'deporte.js', 'servicios.js', 'siniestros.js', 'economia.js', 'destroz.js'];
const AZAR_O_RELOJ = /Math\.random|Date\.now|performance\.now/;
test('los sistemas de simulacion no leen azar ni reloj propios', () => {
  for (const f of SIMULACION) assert.doesNotMatch(leer(f), AZAR_O_RELOJ, f);
});
