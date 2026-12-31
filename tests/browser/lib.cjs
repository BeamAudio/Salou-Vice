// Ayudas comunes de las pruebas en navegador: abre dist/index.html en Chromium sin GPU (SwiftShader)
// con la red externa cortada y el multijugador apagado, para que cada prueba sea repetible.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '../..');
const PAGINA = path.join(RAIZ, 'dist/index.html');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function abre({ ventana = { width: 640, height: 360 }, guardado = {}, navegador } = {}) {
  if (!fs.existsSync(PAGINA)) throw new Error('falta dist/index.html: ejecuta npm run build');
  const b = navegador || (await chromium.launch({ args: ARGS }));
  const ctx = await b.newContext({ viewport: ventana });
  const pg = await ctx.newPage();
  const errores = [];
  pg.on('pageerror', e => errores.push(e.message));
  await pg.route(/ign\.es|emqx/, r => r.abort());
  // el guardado inicial se escribe solo la primera vez de la pestana, no en cada recarga
  await pg.addInitScript(g => {
    if (sessionStorage.getItem('sv_prueba')) return;
    sessionStorage.setItem('sv_prueba', '1');
    for (const [k, v] of Object.entries(g)) localStorage.setItem(k, v);
    localStorage.setItem('sv_visto', '1');
    localStorage.setItem('sv_q2', '1');
    localStorage.setItem('sv_cam2', '1');
  }, guardado);
  await pg.goto('file://' + PAGINA + '?broker=ws://127.0.0.1:1');
  await pg.waitForFunction(() => window.__sv && !document.getElementById('loading'), null, { timeout: 240000 });
  return { b, ctx, pg, errores, propio: !navegador };
}

async function cierra(h) {
  if (h.propio) await h.b.close();
  else await h.ctx.close();
}

// imprime el resultado de una comprobacion; si falla, el proceso acaba con error
function comprueba(nombre, ok, detalle = '') {
  console.log((ok ? 'PASA  ' : 'FALLA ') + nombre + (ok ? '' : ' :: ' + detalle));
  if (!ok) process.exitCode = 1;
}

module.exports = { abre, cierra, comprueba, PAGINA };
