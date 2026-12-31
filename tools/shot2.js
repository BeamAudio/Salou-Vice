const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2], only = process.argv[3];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' || /WebGL: INVALID|Shader Error/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  await pg.goto('http://localhost:8123/', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.__sv && !document.getElementById('loading'), null, { timeout: 90000 });
  await pg.evaluate(() => { document.getElementById('name').value = 'Prueba'; __sv.play(); });
  const go = (la, lo) => pg.evaluate(([la, lo]) => { __sv.travel((lo - __sv.M.lon0) * __sv.M.kx, -(la - __sv.M.lat0) * __sv.M.ky); }, [la, lo]);
  const snap = async (n, w = 6000) => { await pg.waitForTimeout(w); await pg.screenshot({ path: `${out}/${n}.png` }); };
  const scenes = {
    async centro() { await go(41.0768, 1.1295); await pg.evaluate(() => __sv.cam(__sv.p.h, 0.03, 2)); await snap('a_centro', 9000); await pg.evaluate(() => __sv.cam(__sv.p.h, 0.3, 1)); await snap('b_centro', 4000); },
    async cambrils() { await go(41.0668, 1.0605); await pg.evaluate(() => __sv.cam(__sv.p.h, 0.06, 0)); await snap('c_cambrils', 9000); },
    async coche() { await go(41.0768, 1.1295); await pg.waitForTimeout(2000); const ok = await pg.evaluate(() => { const s = __sv.sim, p = s.p; const v = s.loose.filter(v => v.kind === 'car').at(-1); p.x = v.x + 1.5; p.z = v.z; return s.enter(); }); console.log('sube', ok); await pg.keyboard.down('KeyW'); await pg.waitForTimeout(5000); await pg.screenshot({ path: `${out}/d_coche.png` }); await pg.keyboard.up('KeyW'); console.log('v', await pg.evaluate(() => __sv.p.v)); },
    async aero() { await pg.evaluate(() => document.getElementById('bMap').click()); await snap('e_mapa', 3000); await pg.evaluate(() => [...document.querySelectorAll('#places button')].at(-1).click()); await pg.evaluate(() => __sv.cam(__sv.p.h + 2.6, 0.25, 1)); await snap('f_aero', 9000); },
    async pineda() { await go(41.0772, 1.1830); await pg.evaluate(() => __sv.cam(__sv.p.h, 0.45, 1)); await snap('g_pineda', 9000); },
    async puerto() { await pg.evaluate(() => { __sv.travel(-756, 322); __sv.cam(0, 0.4, 1); }); await snap('h_puerto', 10000); },
  };
  for (const k of only.split(',')) await scenes[k]();
  console.log(errs.slice(0, 6).join('\n') || 'sin errores');
  await b.close();
})();
