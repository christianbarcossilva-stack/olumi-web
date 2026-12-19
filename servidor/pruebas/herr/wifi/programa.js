// Ondi Wifi servida por el propio programa (como la va a servir Ondi Scanner): en http://127.0.0.1:47800/ondi/herr/wifi/
// con su clave en window.__ondiUI, sin internet y sin código de 6 números. Mide caminando y calcula lo medido.
// Uso: node servidor/pruebas/herr/wifi/programa.js
const H = require('./donde.js');
const { chromium } = require('playwright'); const falso = require('./scanner-falso.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const UI = 'clave-de-la-pantalla', sc = await falso({ ui: UI }); const b = await chromium.launch(); const errs = [], afuera = [];
  const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage();
  await ctx.route(u => !/^http:\/\/127\.0\.0\.1:47800\//.test(u.toString()), r => { afuera.push(r.request().url()); r.abort(); }); // sin internet
  await p.addInitScript(k => { window.__ondiUI = k; }, UI);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://127.0.0.1:47800/ondi/' + H + '/wifi/?ejemplo'); await p.waitForFunction(() => window.OW && OW.calor && OW.calor.listo, null, { timeout: 20000 });
  ok('se abre servida por el programa, sin internet', true, 'pedidos afuera: ' + afuera.length);
  await p.click('#proyBtn'); await espera(200);
  ok('adentro del programa no ofrece bajarlo («Usala sin internet»)', await p.evaluate(() => document.querySelector('#bajarApp').hidden && !!document.querySelector('#menu [data-a="exportar"]') && !document.querySelector('#menu [data-a="bajarApp"]')));
  await p.keyboard.press('Escape');
  const geo = await p.evaluate(() => { const pi = OW.pisoActual(); return { paredes: pi.paredes, aberturas: pi.aberturas, aps: pi.aps.map(OW.apCalc) }; });
  await fetch('http://127.0.0.1:47800/_verdad', { method: 'POST', body: JSON.stringify(geo) });
  await p.keyboard.press('m'); await p.waitForFunction(() => OW.scannerListo(), null, { timeout: 8000 });
  ok('modo programa: conectado sin pedir el código', await p.evaluate(() => OW.puente().modo === 'escritorio' && !document.querySelector('#codigo')));
  const t0 = Date.now() + 800, plan = [{ x: 4, y: 8, t: t0 }, { x: 14, y: 8, t: t0 + 4000 }, { x: 20, y: 10, t: t0 + 6500 }];
  await fetch('http://127.0.0.1:47800/_camino', { method: 'POST', body: JSON.stringify(plan) });
  const caja = await p.locator('#cv').boundingBox(), clic = async (x, y) => { const [px, py] = await p.evaluate(([x, y]) => OW.aPantalla(x, y), [x, y]); await p.mouse.click(caja.x + px, caja.y + py); };
  for (const q of plan) { const d = q.t - Date.now(); if (d > 0) await espera(d); await clic(q.x, q.y); }
  await espera(800); await p.click('#cartel [data-a="terminar"]');
  await p.waitForFunction(() => OW.calor && OW.calor.fuente === 'med' && OW.calor.V, null, { timeout: 20000 });
  ok('modo programa: mide caminando con /api/wifi y muestra lo medido', await p.evaluate(() => OW.calor.med.length >= 2), await p.evaluate(() => OW.calor.med.length + ' radios'));
  ok('sin errores y sin pedir nada afuera', !errs.length && !afuera.length, errs.concat(afuera).slice(0, 3).join(' | '));
  await b.close(); sc.cerrar();
  console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
