// Pruebas de unidad para los nuevos sistemas: afluencia zona x hora, delitos emergentes silenciosos,
// periodico editorial, interacciones de mente, ragdoll boca abajo y reconocimiento 1:1 de comercios/barrios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargaMapa } from '../lib/mapa.mjs';
import { creaAfluencia } from '../../src/afluencia.js';
import { creaMente } from '../../src/mente.js';
import { creaDelitosNpc, rasgosCivicos } from '../../src/delitos_npc.js';
import { creaNoticias } from '../../src/noticias.js';
import { marcaTienda, barrioComarca } from '../../src/casas.js';
import { azar } from '../../src/core/semilla.js';

const M = await cargaMapa();

test('afluencia.perfil diferencia zonas y horas en densidad, roles y mezcla de vehiculos', () => {
  const af = creaAfluencia(M);
  const fiesta = [{ x: 450, z: 380, n: 'Carles Buigas' }];
  const w = list => Object.fromEntries(list);
  // playa mediodia vs noche
  const playaDia = af.perfil(-200, 260, 14, fiesta);
  const playaNoche = af.perfil(-200, 260, 3, fiesta);
  assert.ok(playaDia.peds > playaNoche.peds, 'playa debe tener mas gente a las 14h que a las 3h');
  assert.ok(w(playaDia.roles).turista > w(playaNoche.roles).turista);

  // ocio nocturno en Carles Buigas a medianoche vs madrugada 7h
  const ocioNoche = af.perfil(450, 380, 0.5, fiesta);
  const ocioAmanecer = af.perfil(450, 380, 7, fiesta);
  assert.ok(ocioNoche.peds > ocioAmanecer.peds, 'Carles Buigas mas vivo a medianoche que a las 7h');
  assert.ok(w(ocioNoche.roles).nocturno > w(ocioAmanecer.roles).nocturno);
  assert.ok(ocioNoche.taxiProb > ocioAmanecer.taxiProb, 'mas taxis en zona de ocio de noche');

  // manana en centro comercial: mas furgonetas de reparto y trabajadores/deportistas
  const centroManana = af.perfil(-720, -40, 8.5, fiesta);
  assert.ok(w(centroManana.vehiculos).van > w(ocioNoche.vehiculos).van, 'mas reparto a primera hora');
});

test('mente: saluda reacciona a uniforme, lluvia y memoria; ayudaCaido calma y levanta', () => {
  azar.fija(7);
  const dichos = [];
  let lluvia = 0;
  const c = { x: 0, z: 0, h: 0, look: 42, phase: 0, v: 1 };
  const sim = { M: { inBuilding: () => -1, nearRoad: () => null }, p: { x: 0, z: 1.5, mode: 'foot', v: 0 }, peds: [c] };
  const mente = creaMente(sim, { dice: (_, t) => dichos.push(t), lluvia: () => lluvia });

  assert.equal(mente.saluda(c, { servicio: 'policia', hora: 12 }), true);
  assert.ok(dichos.length === 1);

  lluvia = 0.7;
  c.mente.enfado = 0;
  assert.equal(mente.saluda(c, { servicio: null, hora: 12 }), true);
  assert.ok(dichos.length === 2);

  // ayudaCaido reduce enfado y memoria y dispara ayudaLevantar
  let lev = 0;
  c.down = true;
  c.mente.enfado = 0.9;
  c.mente.recuerda = 0.8;
  c.muneco = { ayudaLevantar() { lev++; } };
  assert.equal(mente.ayudaCaido(c), true);
  assert.equal(lev, 1);
  assert.ok(c.mente.enfado < 0.4);
  assert.ok(c.mente.recuerda < 0.5);
});

test('delitos y noticias: nunca muestran avisos de delitos en pantalla y generan cuerpo editorial con foto', () => {
  azar.fija(11);
  const toasts = [];
  const E = { eco: {} };
  const noticias = creaNoticias(E, { toast: m => toasts.push(m), hora: () => 23.5 });
  const sim = {
    p: { x: 0, z: 0, mode: 'foot' },
    peds: [{ x: 30, z: 0, h: 0, look: 12, v: 1 }, { x: 32, z: 0, h: 0, look: 19, v: 1 }],
    traffic: [{ x: 35, z: 0, v: 10, type: 'sedan', con: { v: 1, ambar: false, saltaRojo: false } }],
  };
  const delitos = creaDelitosNpc({ sim, M: { nearRoad: () => null, names: [] }, noticias, hora: () => 23.5 });
  // aseguraAlguno no escenifica delitos falsos si no hay ninguno activo
  assert.equal(delitos.aseguraAlguno(), null);
  assert.ok(delitos.generaPeaton());
  assert.ok(delitos.generaCoche());
  assert.equal(toasts.length, 0, 'ningun delito debe mostrar mensajes en pantalla');
  const lead = noticias.lista[0];
  assert.ok(lead.cuerpo && lead.cuerpo.length > 20, 'el articulo del periodico debe tener cuerpo editorial');
  assert.ok(lead.foto, 'el articulo debe llevar categoria de fotografia de prensa');
  const rg = rasgosCivicos(123);
  assert.ok(rg.civismo >= 0 && rg.civismo <= 1 && rg.impulso >= 0 && rg.impulso <= 1);
});

test('casas: marcaTienda reconoce marcas reales 1:1 y barrioComarca adapta toda la comarca', () => {
  assert.equal(marcaTienda('Mercadona', 6).bg, '#007a3d');
  assert.equal(marcaTienda('Lidl', 6).tipo, 'super');
  assert.equal(marcaTienda('CaixaBank Store', 2).banco, true);
  assert.equal(marcaTienda('BBVA', 2).banco, true);
  assert.equal(marcaTienda('Farmàcia Coret', 2).farmacia, true);
  assert.equal(marcaTienda('Tabacs', 2).estanco, true);
  assert.equal(marcaTienda('Panadería Granier', 4).tipo, 'panaderia');
  assert.equal(marcaTienda('Azahara Gijón Perruquers', 5).barberia, true);

  assert.equal(barrioComarca(-3500, 100), 'vilafortuny');
  assert.equal(barrioComarca(-7430, 300), 'cambrils_vell');
  assert.equal(barrioComarca(-5800, 800), 'cambrils_port');
  assert.equal(barrioComarca(-400, 200), 'paseo');
  assert.equal(barrioComarca(-720, -100), 'centro');
  assert.equal(barrioComarca(500, 380), 'buigas');
  assert.equal(barrioComarca(2000, 1000), 'cap_salou');
  assert.equal(barrioComarca(4200, 200), 'pineda');
  assert.equal(barrioComarca(900, -3850), 'vilaseca_vell');
});
