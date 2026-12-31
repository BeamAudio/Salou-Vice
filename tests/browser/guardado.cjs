// Guardado: una partida de la version antigua se carga entera; una partida rota recupera la copia
// y, si no hay copia, se aparta sin borrarla.
const { abre, cierra, comprueba } = require('./lib.cjs');

const VIEJA = JSON.stringify({ d: 1234, e: 77, g: [], l: 2, p: 9, u: 0, c: { t: 5, mes: 1, casas: [{ id: 'inmobiliaria0:1', x: 300, z: -200, h: 1, pared: { x: 300, z: -201 }, calle: 'Carrer de prueba', n: 'Salou', m2: 60, tipoPiso: 'Piso', regimen: 'propia', hipoteca: 1000, impagos: 0 }], alquiler: { eur: 60, impagos: 0 }, carnets: { coche: 1 }, veh: {}, prestamo: 0, xp: {}, negocios: [], gas: {} }, q: [333, -200, 1.2], t: 1000 });

async function corre(guardado) {
  const h = await abre({ guardado });
  await h.pg.evaluate(() => {
    document.getElementById('name').value = 'prueba';
    __sv.play();
  });
  await h.pg.waitForTimeout(15000);
  const r = await h.pg.evaluate(() => {
    dispatchEvent(new Event('pagehide')); // guarda la partida al salir
    const g = JSON.parse(localStorage.getItem('sv_juego'));
    return {
      dinero: g.d, puntos: g.p, casas: g.c.casas.length, carnet: g.c.carnets.coche, version: g.v,
      copia: !!localStorage.getItem('sv_juego_copia'), aparte: localStorage.getItem('sv_juego_rota'),
    };
  });
  r.errores = h.errores.slice();
  await cierra(h);
  return r;
}

(async () => {
  const antigua = await corre({ sv_juego: VIEJA });
  comprueba('partida antigua: el dinero se conserva', antigua.dinero === 1234, JSON.stringify(antigua));
  comprueba('partida antigua: puntos, casas y carnet se conservan', antigua.puntos === 9 && antigua.casas === 1 && antigua.carnet === 1, JSON.stringify(antigua));
  comprueba('partida antigua: se guarda en la version actual', antigua.version === 1, JSON.stringify(antigua));
  comprueba('partida antigua: sin errores', antigua.errores.length === 0, antigua.errores.join(' | '));

  const rota = await corre({ sv_juego: '{roto', sv_juego_copia: VIEJA });
  comprueba('partida rota con copia: se recupera el dinero', rota.dinero === 1234, JSON.stringify(rota));
  comprueba('partida rota con copia: la rota se aparta', rota.aparte === '{roto', JSON.stringify(rota));
  comprueba('partida rota con copia: sin errores', rota.errores.length === 0, rota.errores.join(' | '));

  const sinCopia = await corre({ sv_juego: '{roto' });
  comprueba('partida rota sin copia: la rota se aparta, no se borra', sinCopia.aparte === '{roto', JSON.stringify(sinCopia));
  process.exit(process.exitCode || 0);
})().catch(e => {
  console.log('FALLA guardado :: ' + e.message);
  process.exit(1);
});
