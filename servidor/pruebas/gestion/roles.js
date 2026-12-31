#!/usr/bin/env node
// El menú corto con cada rol: nadie ve una pestaña que no le toca, y ninguna que le toque queda sin puerta. Uso: node servidor/pruebas/gestion/roles.js
'use strict';
const path = require('path'), cp = require('child_process'), RAIZ = path.resolve(__dirname, '../../..'), srv = require(path.join(RAIZ, 'servidor/web/olumi-v7/prueba/srv.js'));
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
(async () => { const s = await srv([RAIZ], 0), b = await pw.chromium.launch({ args: ['--disable-gpu'] }); let mal = 0; const ok = (n, v, x) => { if (!v) mal++; console.log((v ? '✓ ' : '✗ ') + n + (v ? '' : '  → ' + JSON.stringify(x))); };
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-UY', serviceWorkers: 'block' }), p = await c.newPage(), err = []; p.on('pageerror', e => err.push(String(e).slice(0, 200)));
  await p.route(/^https?:\/\/(?!localhost|127)/, r => r.abort()); await p.route(/demo-gestion\.html/, async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace('window.__demo={', 'window.__t=x=>eval(x);window.__demo={') }); });
  await p.goto(`http://localhost:${s.address().port}/olumi/beta/demo-gestion.html?ver=cot`); await p.waitForSelector('.gsis', { timeout: 25000 }); await p.waitForTimeout(500);
  const roles = ['owner', 'admin', 'encargado', 'ventas', 'administracion', 'tecnico', 'subcontratista', 'viewer'];
  for (const r of roles) { const x = await p.evaluate(async r => { const t = window.__t; t(`ROLE=${JSON.stringify(r)};readonly=${r === 'viewer'}`); const ve = () => [...document.querySelectorAll('.nav [data-view]')].filter(x => x.offsetParent).map(x => x.dataset.view), v = async m => { t(`lsSet('olumi.menu2.'+ME,'${m}');typeof applyRole==='function'&&applyRole();sr();typeof jtAplica==='function'&&jtAplica()`); await new Promise(f => setTimeout(f, 350)); return ve(); };
      const todo = await v('completo'), corto = await v('corto'), G = t('jtG()'); return { todo, corto, sin: todo.filter(x => !corto.includes(x) && !G.some(g => g.l.includes(x) && corto.includes(g.l[0]))), mas: corto.filter(x => !todo.includes(x)), ajeno: G.flatMap(g => g.l).filter(x => !t(`tabOk('${x}')`)) }; }, r);
    ok(`${r}: ${x.todo.length} → ${x.corto.length}`, !x.sin.length && !x.mas.length && !x.ajeno.length && x.corto.length > 0, x); }
  ok('sin errores', !err.length, err); await b.close(); s.close(); console.log(mal ? `\n${mal} mal` : '\nPASA'); process.exit(mal ? 1 : 0); })();
