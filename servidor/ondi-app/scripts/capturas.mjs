#!/usr/bin/env node
// Capturas de la ficha de Ondi en el App Store (iPhone 6,9" y iPad 13" apaisado), con la demostración (clientes inventados).
// Uso, desde el repositorio:  node servidor/ondi-app/scripts/capturas.mjs [carpeta-www]
//   sin carpeta arma una www nueva con armar-www.mjs (la misma copia que viaja en la app). Necesita playwright (con su Chromium).
// Guarda JPEG calidad 90, sin alfa y del tamaño exacto que pide Apple en tienda/capturas/iphone-6.9 y tienda/capturas/ipad-13.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const AQUI = dirname(fileURLToPath(import.meta.url)), SALIDA = resolve(AQUI, '../tienda/capturas');
let WWW = process.argv[2] && resolve(process.argv[2]);
if (!WWW) { WWW = join(tmpdir(), 'ondi-www-capturas'); execFileSync('node', [join(AQUI, 'armar-www.mjs'), WWW], { stdio: 'inherit' }); }

// servidor local con las mismas rutas que unitytech.uy (/ondi/app/index.html)
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => { let f = join(WWW, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!f.startsWith(WWW) || !existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TIPOS[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const BASE = `http://127.0.0.1:${srv.address().port}`;

// hora fija de la noche de hoy en Montevideo (saludo «Buenas noches», caída a las 22:52); el reloj sigue andando desde ahí
const HOY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(new Date());
const RELOJ = new Date(`${HOY}T22:52:00-03:00`);

const EQUIPOS = {
  'iphone-6.9': { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },   // 1320 × 2868
  'ipad-13': { viewport: { width: 1376, height: 1032 }, deviceScaleFactor: 2, hasTouch: true } };                  // 2752 × 2064
// [equipo, nombre, tema, escena]
const TOMAS = [
  ['iphone-6.9', '1-entrar', 'light', 'entrar'], ['iphone-6.9', '2-panel', 'dark', 'panel'], ['iphone-6.9', '3-caida-en-3d', 'dark', 'caida'],
  ['iphone-6.9', '4-maqueta-3d', 'light', 'maqueta'], ['iphone-6.9', '5-informe-del-mes', 'light', 'informe'],
  ['ipad-13', '1-panel', 'dark', 'panel'], ['ipad-13', '2-caida-en-3d', 'dark', 'caida-ver'], ['ipad-13', '3-maqueta-3d', 'light', 'maqueta'],
  ['ipad-13', '4-informe-del-mes', 'light', 'informe']];

const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errores = [];
for (const [eq, nombre, tema, escena] of TOMAS.filter(t => !process.env.SOLO || process.env.SOLO.split(',').includes(t[0] + '/' + t[1]))) {
  const ctx = await br.newContext({ ...EQUIPOS[eq], locale: 'es-UY', timezoneId: 'America/Montevideo', colorScheme: tema });
  // nada de red externa: la demostración no la necesita (las letras quedan las del sistema, igual que sin conexión)
  await ctx.route('**/*', r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await ctx.addInitScript(t => { localStorage.setItem('ondi.tema', t); }, tema);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errores.push(`${eq}/${nombre}: ${e.message}`));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push(`${eq}/${nombre}: ${m.text()}`); });
  await pg.clock.install({ time: RELOJ }); await pg.clock.resume();
  await pg.goto(BASE + '/ondi/app/index.html'); await pg.waitForTimeout(2000);
  if (escena !== 'entrar') { await pg.getByText('Ver la demostración').click(); await pg.waitForTimeout(2000); }
  if (escena === 'informe') { await pg.getByRole('button', { name: 'Informe del mes' }).first().click(); await pg.waitForTimeout(1500); }
  if (['caida', 'caida-ver', 'maqueta'].includes(escena)) {
    await pg.getByRole('button', { name: 'Simulación en 3D' }).first().click(); await pg.waitForTimeout(1000);
    await pg.getByText('Parque Logístico Norte').first().click();
    await pg.waitForSelector('iframe[src*="/motor/"]', { timeout: 30000 });   // la maqueta es el motor 3D común, en un iframe
    await pg.frameLocator('iframe[src*="/motor/"]').locator('canvas').first().waitFor({ timeout: 60000 }); await pg.waitForTimeout(15000);   // que la maqueta termine de dibujarse
    if (escena !== 'maqueta') {   // se cae el switch del galpón N1: una alerta por la causa y 7 Wi-Fi sin acceso
      await pg.evaluate(() => { const s = document.querySelector('#simsw');   // el select va escondido detrás del selector propio de la app
        s.value = [...s.options].find(o => o.textContent.startsWith('RK-N1 · Switch 8')).value; s.dispatchEvent(new Event('change', { bubbles: true })); });
       await pg.click('[data-do="simcae"]'); await pg.waitForTimeout(6000);
      if (escena === 'caida-ver') { await pg.click('[data-do="simver"]'); await pg.waitForTimeout(8000); }
    }
    await pg.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); await pg.waitForTimeout(1500);
  }
  mkdirSync(join(SALIDA, eq), { recursive: true });
  await pg.screenshot({ path: join(SALIDA, eq, nombre + '.jpg'), type: 'jpeg', quality: 90 });
  console.log('lista', eq + '/' + nombre); await ctx.close();
}
await br.close(); srv.close();
if (errores.length) { console.log('Errores de consola:\n' + errores.join('\n')); process.exitCode = 1; }
