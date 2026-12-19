// El panel servido por nginx con su CSP de verdad (la de sitio.inc) y la cookie del equipo: la ficha con «Qué le pasó» y el alta de la doble
// verificación (el QR es una imagen data:) sin ninguna violación de la CSP ni error de consola.
//   PUERTO=8792 bash probar-puerta.sh /tmp/cookie.txt   y después   node probar-csp.mjs /tmp/cookie.txt 8792 [carpeta de capturas]
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/'); const { chromium } = require('playwright'); import { readFileSync } from 'node:fs';
const tok = readFileSync(process.argv[2], 'utf8').trim(), U = 'http://127.0.0.1:' + (process.argv[3] || 8792);
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); let fallas = 0;
for (const [ls, hash, foto] of [[{ 'mock.sql': '1', 'mock.master': '1', 'mock.vigia': 'caido' }, '#flujo/e/00000004-0000-4000-8000-000000000004', 'nginx-ficha'], [{ 'mock.mfa': 'no' }, '', 'nginx-activar']]) {
  const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: 'ut_equipo', value: tok, url: U + '/admin/' }]);
  await ctx.addInitScript(ls => { if (sessionStorage.getItem('__ok')) return; sessionStorage.setItem('__ok', 1); localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); addEventListener('securitypolicyviolation', e => console.error('CSP: ' + e.violatedDirective + ' ' + e.blockedURI)); }, ls);
  const p = await ctx.newPage(), err = []; p.on('console', m => m.type() === 'error' && err.push(m.text())); p.on('pageerror', e => err.push(e.message));
  await p.goto(U + '/admin/' + hash); await p.waitForTimeout(1500);
  if (foto === 'nginx-activar') { await p.locator('[data-uts=mfa-alta]').click(); await p.waitForTimeout(500); }
  const ok = foto === 'nginx-ficha' ? await p.locator('#f-linea .ev').count() > 3 : await p.locator('.uts-qr img').count() === 1 && await p.evaluate(() => document.querySelector('.uts-qr img').naturalWidth > 0);
  console.log((ok && !err.length ? '   bien · ' : '   MAL · ') + foto + ' con la CSP del panel servida por nginx' + (err.length ? ': ' + err.join(' | ') : ''));
  if (!ok || err.length) fallas++;
  await p.screenshot({ path: (process.argv[4] || '/tmp/') + foto + '.png' }); await ctx.close();
}
await nav.close(); process.exit(fallas ? 1 : 0);
