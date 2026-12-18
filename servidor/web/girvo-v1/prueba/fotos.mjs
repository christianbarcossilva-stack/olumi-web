// Saca las fotos de «Así se ve» con la app de verdad y la base de mentira (datos inventados), de día y de noche, y la imagen para compartir.
//   node srv.mjs &   y después   node fotos.mjs [puerto=8770]      → girvo/img/*.webp y girvo/og.png (pasan por PIL: python3 achicar)
// Si cambia una foto, subir el ?v= con que la pide pagina.html.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
const require = createRequire(process.env.PW || '/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const P = process.argv[2] || 8770, B = `http://127.0.0.1:${P}`, AQUI = new URL('.', import.meta.url).pathname, IMG = AQUI + '../../../../girvo/img/', TMP = '/tmp/girvo-fotos/';
rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });
const nav = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errores = [];
async function foto(nombre, { hash = '', ancho = 1440, alto = 900, tema, ls = {}, antes } = {}) {
  const ctx = await nav.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, locale: 'es-UY' });
  await ctx.addInitScript(([ls, tema]) => { if (sessionStorage.getItem('__ok')) return; sessionStorage.setItem('__ok', 1); localStorage.clear(); localStorage.setItem('girvo.tema', tema); for (const k in ls) localStorage.setItem(k, ls[k]); }, [ls, tema]);
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error') errores.push(nombre + ': ' + m.text()); }); p.on('pageerror', e => errores.push(nombre + ': ' + e.message));
  await p.goto(`${B}/girvo/app/${hash}`); await p.waitForTimeout(1600);
  if (antes) await antes(p);
  await p.waitForTimeout(600);
  await p.screenshot({ path: TMP + nombre + '.png' }); await ctx.close();
}
for (const [tema, t] of [['dark', 'noche'], ['light', 'dia']]) {
  await foto(`inicio-${t}`, { tema });
  await foto(`editor-${t}`, { tema, hash: '#flujo=a1000000-0000-4000-8000-000000000001', ls: { 'mock.def': 'tienda' }, antes: async p => { await p.locator('.nodo', { hasText: 'Agente' }).first().click(); await p.waitForTimeout(400); await p.getByText('Si falla', { exact: true }).first().click(); } });
  await foto(`agente-${t}`, { tema, hash: '#agente=b1000000-0000-4000-8000-000000000001', antes: async p => { await p.click('[data-agtab=herramientas]').catch(() => {}); } });
  await foto(`flujos-${t}`, { tema, hash: '#flujos' });
  await foto(`tel-${t}`, { tema, ancho: 390, alto: 844 });
}
// la imagen para compartir (og.png): la portada de la web, de noche
{ const ctx = await nav.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, locale: 'es-UY', colorScheme: 'dark' }); const p = await ctx.newPage();
  await p.goto(`${B}/girvo/`); await p.waitForTimeout(3800); await p.screenshot({ path: AQUI + '../../../../girvo/og.png' }); await ctx.close(); }
await nav.close();
execFileSync('python3', ['-c', `
from PIL import Image
import glob, os
for f in glob.glob('${TMP}*.png'):
    n = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGB')
    w = 780 if n.startswith('tel') else 1600
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save('${IMG}' + n + '.webp', 'WEBP', quality=82, method=6)
    print(n, im.size, os.path.getsize('${IMG}' + n + '.webp') // 1024, 'KB')
`], { stdio: 'inherit' });
console.log(errores.length ? 'ERRORES:\n' + [...new Set(errores)].join('\n') : 'sin errores de consola');
