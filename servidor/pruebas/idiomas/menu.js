#!/usr/bin/env node
// El menú común de idioma (/idiomas.js, Christian 18/12: «una pestaña que elijas el idioma», español por defecto) en cada web y app.
// Sirve esta copia del repositorio con la CSP de verdad (servidor/propio/sitio.inc, con su nonce en cada <script>) y, con el navegador en
// inglés de EE. UU. (para ver que igual sale en castellano), mira en cada página y en 1440, 820 y 390, de día y de noche:
//   un solo control, sin <select> viejo, <html lang> en castellano, sin scroll de costado; el menú abre, queda dentro de la pantalla,
//   Español primero e English segundo; teclado (flecha abajo abre, flechas mueven, Escape cierra y vuelve al botón);
//   elegir English traduce y queda recordado al recargar; volver a Español anda. Errores de consola y violaciones de la CSP, ninguno.
//   node servidor/pruebas/idiomas/menu.js                  todo        PAGS=/olumi/,/ondi/beta/ …   algunas        FOTOS=/carpeta  capturas del menú abierto
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = +(process.env.PUERTO || 8790), FOTOS = process.env.FOTOS || '';
const FAKE = fs.readFileSync(path.join(__dirname, 'base-simulada.js'), 'utf8');
// la CSP de sitio.inc, armada igual que nginx
const CSP0 = [...fs.readFileSync(path.join(RAIZ, 'servidor/propio/sitio.inc'), 'utf8').matchAll(/^set \$ut_csp "(.*)";$/gm)].reduce((a, m) => m[1].replace('$ut_csp', a), '');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); let f = path.join(RAIZ, path.normalize(decodeURIComponent(u.pathname)));
  if (!f.startsWith(RAIZ) || f.includes(`${path.sep}servidor${path.sep}`)) { r.writeHead(403); return r.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) {}
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); return r.end(); }
    const n = crypto.randomBytes(12).toString('hex'), html = f.endsWith('.html');
    let csp = CSP0.replace('$request_id', n).replace('$host', q.headers.host);
    if (html && /olumi\/beta\/index\.html$/.test(f)) { csp = csp.replace('script-src ', "script-src 'unsafe-eval' ");   // solo para mover la app desde la prueba (window.__T)
      b = Buffer.from(b.toString('utf8').replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();')); }
    r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' });
    r.end(html ? b.toString('utf8').replace(/<script/g, `<script nonce="${n}"`) : b);
  });
});
// cada página: dónde y cómo se pone de día o de noche (null: tiene un solo tema)
const TEMA = {
  olumi: (o) => document.documentElement.classList.toggle('n', o), ondi: (o) => { document.documentElement.dataset.tema = o ? 'noche' : 'dia'; },
  kliva: (o) => { document.documentElement.dataset.mode = o ? 'dark' : 'light'; }, girvo: (o) => { document.documentElement.dataset.modo = o ? 'dark' : 'light'; },
  fam: (o) => { document.documentElement.dataset.theme = o ? 'dark' : 'light'; },
};
const PAGINAS = [
  ['/', null], ['/olumi/', 'olumi'], ['/ondi/', 'ondi'], ['/kliva/', 'kliva'], ['/girvo/', 'girvo'], ['/descargas/', 'fam'], ['/seguridad/', 'fam'],
  ['/ondi/scanner/', 'ondi'], ['/ondi/camaras/', 'ondi'], ['/ondi/wifi/', 'ondi'],
  ['/ondi/beta/', 'app'], ['/kliva/beta/', 'app'], ['/olumi/beta/', 'app'], ['/ondi/herr-beta/wifi/', 'app'], ['/ondi/herr-beta/camaras/', 'app'],
];
const PAGS = process.env.PAGS ? process.env.PAGS.split(',') : PAGINAS.map(p => p[0]);
const ANCHOS = [[1440, 900], [820, 1180], [390, 844]];
// las apps: cómo se llega al control (la página ya cargada)
async function llegar(p, ruta) {
  if (ruta === '/olumi/beta/') { await p.waitForFunction(() => window.__T && __T("mode==='live'"), null, { timeout: 30000 }); await p.evaluate(() => __T("VIEW='ajustes';AJTAB='aj-apariencia';render()")); }
  if (ruta === '/kliva/beta/') { await p.waitForSelector('[data-action]', { state: 'attached', timeout: 15000 }); await p.evaluate(() => { location.hash = 'ajustes'; }); await p.click('[data-action="settings-tab"][data-id="apariencia"]'); }
  if (ruta === '/ondi/herr-beta/wifi/') { await p.click('#proyBtn'); await p.click('#menu [data-a="idioma"]'); }
  if (ruta === '/ondi/herr-beta/camaras/') await p.evaluate(() => { const d = document.querySelector('#dlg'); if (d && d.open) d.close(); document.querySelector('#bAyuda').click(); });
  await p.waitForSelector('.idm-b', { timeout: 15000 });
}
(async () => {
  await new Promise(ok => srv.listen(PUERTO, '127.0.0.1', ok));
  const B = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
  if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });
  for (const ruta of PAGS) {
    const tema = (PAGINAS.find(x => x[0] === ruta) || [0, 'app'])[1], app = tema === 'app', nom = ruta.replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'portada';
    for (const [W, H] of ANCHOS) {
      const movil = W < 1000, ctx = await B.newContext({ viewport: { width: W, height: H }, locale: 'en-US', isMobile: movil, hasTouch: movil, serviceWorkers: 'block', colorScheme: 'dark' });
      await ctx.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => { if (!/unitytech\.uy\/base\//.test(e.blockedURI)) console.error(`CSPV ${e.effectiveDirective} ${e.blockedURI || '-'} @ ${e.sourceFile}:${e.lineNumber}`); });
        if (!sessionStorage.getItem('__ok')) { sessionStorage.setItem('__ok', 1); localStorage.clear(); localStorage.setItem('fake.user', 'u-owner'); localStorage.setItem('olumi.onb', '1'); } });
      await ctx.route('**/olumi/beta/vendor/supabase.js*', r => r.fulfill({ body: FAKE, contentType: 'application/javascript' }));
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());   // nada de afuera (letras, CDN): la prueba es del menú
      // la base de las apps (https://unitytech.uy/base/) acá queda afuera de 'self': esos avisos de la CSP son de la prueba, no de la página
      const p = await ctx.newPage(), err = [], n = `${nom} ${W}`;
      p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/unitytech\.uy\/base\/|net::ERR_FAILED|ERR_BLOCKED|Failed to load resource|WebGL|GPU stall|GroupMarkerNotSet/.test(t)) err.push(t.slice(0, 200)); });
      p.on('pageerror', e => err.push('pageerror: ' + e.message.slice(0, 200)));
      try {
        await p.goto(`http://127.0.0.1:${PUERTO}${ruta}`, { waitUntil: 'load' }); await llegar(p, ruta); await p.waitForTimeout(1200);
        const a = await p.evaluate(() => ({ lang: document.documentElement.lang, n: document.querySelectorAll('.idm-b').length, sel: document.querySelectorAll('select.fidioma,.idiomas-sel').length,
          txt: document.querySelector('.idm-b').textContent.trim(), ancho: document.documentElement.scrollWidth - innerWidth }));
        ok(/^es/.test(a.lang), `${n}: <html lang> «${a.lang}» con el navegador en inglés`); ok(a.n === 1, `${n}: ${a.n} controles de idioma`); ok(!a.sel, `${n}: quedó el selector viejo`);
        ok(a.txt === 'Español', `${n}: el botón dice «${a.txt}»`); ok(a.ancho <= 1, `${n}: scroll de costado (${a.ancho}px)`);
        for (const oscuro of tema && !app ? [false, true] : [null]) {
          if (oscuro !== null) { await p.evaluate(`(${TEMA[tema]})(${oscuro})`); await p.waitForTimeout(400); }
          const b = p.locator('.idm-b').first(); await b.scrollIntoViewIfNeeded(); await p.waitForTimeout(200); await b.click(); await p.waitForTimeout(450);
          const m = await p.evaluate(() => { const m = document.querySelector('.idm-m'), r = m.getBoundingClientRect(), it = [...m.querySelectorAll('.idm-o')];
            return { abierto: m.matches(':popover-open') || !m.hidden, dentro: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5, alto: r.height,
              orden: it.map(x => x.textContent.trim()), foco: document.activeElement && document.activeElement.dataset.idioma, exp: document.querySelector('.idm-b').getAttribute('aria-expanded'), oscuro: m.hasAttribute('data-oscuro') }; });
          const t = oscuro === null ? '' : oscuro ? ' noche' : ' día';
          ok(m.abierto && m.exp === 'true', `${n}${t}: el menú no abre`); ok(m.dentro, `${n}${t}: el menú se sale de la pantalla`);
          ok(m.orden[0] === 'Español' && m.orden[1] === 'English', `${n}${t}: orden ${m.orden.join(', ')}`); ok(m.foco === 'es', `${n}${t}: el foco no quedó en el idioma actual (${m.foco})`);
          if (oscuro !== null) ok(m.oscuro === oscuro, `${n}${t}: el menú salió ${m.oscuro ? 'oscuro' : 'claro'}`);
          if (FOTOS && W !== 820) await p.screenshot({ path: `${FOTOS}/${nom}-${W}${t.replace(' ', '-').replace('í', 'i')}.png` });
          await p.keyboard.press('ArrowDown'); const f2 = await p.evaluate(() => document.activeElement.dataset.idioma); ok(f2 === 'en', `${n}${t}: flecha abajo no pasó a English (${f2})`);
          await p.keyboard.press('Escape'); await p.waitForTimeout(100);
          const c = await p.evaluate(() => ({ abierto: document.querySelector('.idm-m').matches(':popover-open'), foco: document.activeElement.classList.contains('idm-b'), dlg: (d => !!d && (d.open || (!d.hidden && getComputedStyle(d).display !== 'none')))(document.querySelector('#dlg')) }));
          ok(!c.abierto && c.foco, `${n}${t}: Escape no cerró o no volvió al botón`);
          if (/herr-beta/.test(ruta)) ok(c.dlg, `${n}: Escape cerró también la ventana de atrás`);
          await p.keyboard.press('ArrowDown'); await p.waitForTimeout(80); ok(await p.evaluate(() => document.querySelector('.idm-m').matches(':popover-open')), `${n}${t}: flecha abajo en el botón no abre`);
          await p.keyboard.press('Escape');
        }
        if (W !== 820) {   // inglés: traduce, queda recordado y se vuelve a español
          await p.locator('.idm-b').first().click(); await p.waitForTimeout(250);
          await Promise.all([p.waitForEvent('load', { timeout: 30000 }), p.locator('.idm-m [data-idioma="en"]').first().click()]);
          await llegar(p, ruta); await p.waitForTimeout(2500);
          const e1 = await p.evaluate(() => { let k = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) if (x.__i18n) k++; return { lang: document.documentElement.lang, txt: document.querySelector('.idm-b').textContent.trim(), k }; });
          ok(e1.lang === 'en' && e1.txt === 'English' && e1.k >= 3, `${n}: en inglés quedó lang=${e1.lang}, botón «${e1.txt}», ${e1.k} textos traducidos`);
          if (FOTOS && W === 390 && ruta === '/') await p.screenshot({ path: `${FOTOS}/${nom}-${W}-ingles.png` });
          await p.reload({ waitUntil: 'load' }); await llegar(p, ruta); await p.waitForTimeout(800);
          ok(await p.evaluate(() => document.documentElement.lang) === 'en', `${n}: al recargar no recordó el inglés`);
          await p.locator('.idm-b').first().click(); await p.waitForTimeout(250);
          await Promise.all([p.waitForEvent('load', { timeout: 30000 }), p.locator('.idm-m [data-idioma="es"]').first().click()]);
          await llegar(p, ruta); await p.waitForTimeout(800);
          const e2 = await p.evaluate(() => ({ lang: document.documentElement.lang, txt: document.querySelector('.idm-b').textContent.trim() }));
          ok(/^es/.test(e2.lang) && e2.txt === 'Español', `${n}: volver a español dejó lang=${e2.lang}, «${e2.txt}»`);
        }
      } catch (e) { fallas.push(`${n}: ${e.message.split('\n')[0].slice(0, 200)}`); }
      for (const x of new Set(err)) fallas.push(`${n}: consola: ${x}`);
      console.log(`${n}: listo`); await ctx.close();
    }
  }
  await B.close(); srv.close();
  console.log(fallas.length ? `\n${fallas.length} fallas:\n  ` + fallas.join('\n  ') : '\ntodo bien'); process.exit(fallas.length ? 1 : 0);
})();
