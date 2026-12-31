const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2], list = process.argv[3].split(',');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').slice(0, 300))); pg.on('console', m => { if (m.type() === 'error' || /WebGL: INVALID|Shader Error/.test(m.text())) errs.push(m.text().slice(0, 900)); });
  await pg.goto('http://localhost:8123/', { waitUntil: 'load' });
  try { await pg.waitForFunction(() => window.__sv && !document.getElementById('loading'), null, { timeout: 120000 }); } catch { console.log('NO CARGA', errs.join('\n')); process.exit(1); }
  await pg.evaluate(() => { document.getElementById('name').value = 'Prueba'; __sv.play(); });
  const go = (la, lo) => pg.evaluate(([la, lo]) => { __sv.travel((lo - __sv.M.lon0) * __sv.M.kx, -(la - __sv.M.lat0) * __sv.M.ky); }, [la, lo]);
  const snap = async (n, w = 7000) => { await pg.waitForTimeout(w); await pg.screenshot({ path: `${out}/${n}.png` }); };
  const SC = {
    calle: async () => { await go(41.0768, 1.1295); await pg.evaluate(() => { __sv.setTod(2); __sv.cam(__sv.p.h, 0.1, 0); }); await snap('n_calle', 12000); },
    noche: async () => { await go(41.0768, 1.1295); await pg.evaluate(() => { __sv.setTod(3); __sv.cam(__sv.p.h, 0.22, 1); }); await snap('n_noche', 12000); },
    paseo: async () => { await pg.evaluate(() => { __sv.setTod(1); __sv.cam(__sv.p.h, 0.12, 0); }); await snap('n_paseo', 12000); },
    coche: async () => { await go(41.0768, 1.1295); await pg.evaluate(() => { __sv.setTod(1); const s = __sv.sim, p = s.p, v = s.loose.filter(v => v.kind === 'car').at(-1); __sv.cam(v.h + 2.4, 0.2, 0); p.x = v.x + 3; p.z = v.z + 1; }); await snap('n_coche', 12000); },
  };
  for (const k of list) await SC[k]();
  console.log(errs.slice(0, 5).join('\n') || 'sin errores');
  await b.close();
})();
