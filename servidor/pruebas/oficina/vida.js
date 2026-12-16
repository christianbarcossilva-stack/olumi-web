// Prueba de vida de la oficina de Olumi sobre el motor: Diego vuelve, Martín sale a la calle. Uso: python3 -m http.server 8765 (raíz del repo) y node servidor/pruebas/oficina/vida.js
const D=require('os').tmpdir();
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = []; pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL/.test(m.text())) errs.push(m.text()); });
  await pg.goto('http://127.0.0.1:8765/servidor/pruebas/oficina/app.html', { waitUntil: 'load' });
  const fr = () => pg.frames().find(f => /oficina\.html/.test(f.url()));
  await pg.waitForFunction(() => { const f = document.getElementById('ofiFrame').contentDocument; return f && f.getElementById('mot') && f.getElementById('mot').classList.contains('lista'); }, null, { timeout: 60000 });
  await pg.waitForTimeout(4000);
  console.log('guardado al abrir:', await pg.evaluate(() => !!(window.GUARDADO && window.GUARDADO.escena) && window.GUARDADO.escena.piezas.length + ' piezas, vivos ' + window.GUARDADO.escena.piezas.filter(p => /^(per|veh)_/.test(p.id)).length));
  console.log('mensajes:', await pg.evaluate(() => [...new Set(window.MSG)].join(' ')));
  const stage = await fr().$('#stage');
  await stage.screenshot({ path: D + '/a0.png' });
  // Diego vuelve y Martín sale
  await pg.evaluate(() => { D.people.find(p => p.id === 'u6').out = false; D.people.find(p => p.id === 'u5').out = true; mandar(); });
  const pos = async () => fr().evaluate(() => { const O = window.__ofi, S = O.S(); return S.people.filter(p => p.role === 'tecnico').map(p => p.n + ' ' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + (p.inVan ? ' VAN' : '')).join(' | ') + ' || ' + S.vans.map(v => v.n + ' ' + (v.x + 2.5).toFixed(1) + ',' + (v.y + .2).toFixed(1) + (v.out ? ' out' : '') + (v.anim ? ' anim' : '') + ' r=' + ((O.VIVO.get('veh_' + v.id) || {}).r || 0).toFixed(2)).join(' | '); });
  for (let i = 1; i <= 12; i++) { await pg.waitForTimeout(2000); console.log(await pos()); if (i % 2 === 0) await stage.screenshot({ path: D + '/a' + i + '.png' }); }
  console.log(errs.slice(0, 10).join('\n'));
  await b.close();
})();
