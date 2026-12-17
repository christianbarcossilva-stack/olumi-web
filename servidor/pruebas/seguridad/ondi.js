#!/usr/bin/env node
// Ondi beta · prueba la seguridad de la cuenta con cuentas simuladas (no toca la base de verdad): Ajustes › Seguridad (doble verificación con
// códigos de rescate, equipos, lo que elige la empresa), «Mantener abierto» en el monitoreo, «¿Seguís ahí?», cierre por inactividad,
// entrar con el código o con uno de rescate, aviso de equipo nuevo y la doble verificación obligatoria. Dice «bien» o «FALLA» y guarda capturas.
// Uso, desde la raíz del repo (necesita Playwright con Chromium):  [ANCHOS=1440,820,390] [TEMAS=light] [CAP=carpeta] node servidor/pruebas/seguridad/ondi.js
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = +(process.env.PUERTO || 8793), URL0 = `http://127.0.0.1:${PUERTO}/ondi/beta/`;
const ANCHOS = (process.env.ANCHOS || '1440,820,390').split(',').map(Number), TEMAS = (process.env.TEMAS || 'light').split(','), CAP = process.env.CAP || '';
const FAKE = fs.readFileSync(path.join(__dirname, 'ondi-base.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'cuentas-falsas.js'), 'utf8');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; f = path.join(RAIZ, path.normalize(f));
  if (!f.startsWith(RAIZ)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let malas = 0; const ok = (c, t) => { console.log((c ? 'bien   ' : 'FALLA  ') + t); if (!c) malas++; };

(async () => {
  await new Promise(r => srv.listen(PUERTO, '127.0.0.1', r)); const br = await pw.chromium.launch();
  if (CAP) fs.mkdirSync(CAP, { recursive: true });
  for (const w of ANCHOS) for (const tema of TEMAS) {
    console.log(`\n== ${w} px · ${tema}`);
    const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : w < 1000 ? 1180 : 900 }, colorScheme: tema, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 900 });
    await ctx.route('**/*', r => { const u = r.request().url();
      if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'application/javascript' });
      if (/\/ondi\/beta\/(index\.html)?(\?.*)?$/.test(u)) { const t = fs.readFileSync(path.join(RAIZ, 'ondi/beta/index.html'), 'utf8').replace(/\nboot\(\)\.catch\(bootCae\);/, '\nwindow.__T=s=>eval(s);boot().catch(bootCae);'); return r.fulfill({ body: t, contentType: 'text/html' }); }
      if (!u.startsWith(`http://127.0.0.1:${PUERTO}/`) && !/^data:|^blob:/.test(u)) return r.abort(); return r.continue(); });
    const p = await ctx.newPage(), err = []; const T = s => p.evaluate(s => window.__T(s), s);
    p.on('pageerror', e => err.push('error: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
    const foto = async (n, sel) => { if (!CAP) return; const f = path.join(CAP, `ondi-${n}-${w}${TEMAS.length > 1 ? '-' + tema : ''}.png`);
      if (sel) { const e = await p.$(sel); if (e) { await e.scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(150); } } await p.screenshot({ path: f }); };
    const listo = async () => { await p.waitForFunction(() => window.__T && (window.__T('S.auth') === null || document.querySelector('.authcard form, .authcard [data-a]')), null, { timeout: 15000 }); await p.waitForTimeout(700); };
    const abrir = async (antes) => { await p.goto(URL0 + '?t=' + Date.now()); await listo(); if (antes) { await p.evaluate(antes); await p.reload(); await listo(); } };
    const texto = s => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', s);
    const aSeg = async () => { await T("S.view='ajustes';S.atab='seguridad';S.site=null;render()"); await p.waitForSelector('#utsMfa'); await p.waitForTimeout(500); };

    await abrir(() => { localStorage.clear(); localStorage.setItem('ondi.hilo', '0'); });
    ok(await T('S.auth') === null && await T('S.view') === 'panel', 'entra la dueña (simulada) al Panel');
    ok(/Mantener abierto/.test(await texto('[data-do=mantener]')), 'el Panel ofrece «Mantener abierto»'); await foto('1-panel');
    await aSeg(); await foto('2-seguridad');
    ok(/Activar doble verificación/.test(await texto('#utsMfa')) && await p.$$eval('#utsSes .uts-fila', l => l.length) === 3, 'Ajustes › Seguridad: doble verificación y los 3 equipos');
    await p.click('#utsMfa [data-uts=mfa-alta]'); await p.waitForSelector('#utsMfa .uts-qr img'); await foto('3-activar-qr', '#utsMfa');
    await p.fill('#uts_cod', '123456'); await p.waitForSelector('#utsMfa .uts-cods', { timeout: 5000 }).catch(() => {});
    ok(await p.$$eval('#utsMfa .uts-cods li', l => l.length) === 10, 'al activarla muestra los 10 códigos de rescate'); await foto('4-codigos', '#utsMfa');
    await p.click('#utsMfa [data-uts=guardados]'); await p.waitForTimeout(300);
    ok(/Doble verificación activada/.test(await texto('#utsMfa')) && /quedan 10/.test(await texto('#utsMfa')), 'queda activada con 10 códigos');
    const elegir = (sel, v) => p.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v);   // Ondi dibuja su propio selector encima del de siempre
    await elegir('select[data-seg=mfa]', 'todos'); await p.waitForTimeout(400); await elegir('select[data-seg=inactividad]', '15'); await p.waitForTimeout(400);
    ok(await T("JSON.stringify(S.ajustes.seguridad)") === '{"mfa":"todos","inactividad":15}', 'la empresa pide la doble verificación a todos y cierra a los 15 minutos (guardado)'); await foto('5-empresa', 'select[data-seg=inactividad]');

    // «¿Seguís ahí?» en el Panel ofrece mantenerlo abierto; con eso no se cierra; fuera del monitoreo sí
    await T("S.view='panel';render()"); await p.waitForTimeout(300);
    await p.evaluate(() => localStorage.setItem('ut.uso', String(Date.now() - (15 * 60 - 45) * 1000))); await p.waitForSelector('.uts-dlg', { timeout: 7000 }).catch(() => {});
    ok(/¿Seguís ahí\?/.test(await texto('.uts-dlg')) && !!await p.$('.uts-dlg [data-uts=mantener]'), 'en el Panel, «¿Seguís ahí?» ofrece mantenerlo abierto'); await foto('6-seguis-ahi');
    await p.click('.uts-dlg [data-uts=mantener]'); await p.waitForTimeout(400);
    ok(!await p.$('.uts-dlg') && await p.evaluate(() => localStorage.getItem('ondi.mantener')) === '1' && /Abierto en el monitoreo/.test(await texto('[data-do=mantener]')), 'queda «Abierto en el monitoreo»'); await foto('7-mantener-abierto');
    await p.evaluate(() => localStorage.setItem('ut.uso', String(Date.now() - 30 * 60e3))); await p.waitForTimeout(5600);
    ok(await T('S.auth') === null && !await p.$('.uts-dlg'), 'con «Mantener abierto», 30 minutos sin tocar nada y la sesión sigue');
    await T("S.view='ajustes';S.atab='empresa';render()"); await p.evaluate(() => localStorage.setItem('ut.uso', String(Date.now() - 16 * 60e3)));
    await p.waitForFunction(() => document.querySelector('.authcard form[data-f=login]'), null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(500);
    ok(/15 minutos sin uso/.test(await texto('.authcard')), 'fuera del monitoreo, a los 15 minutos sin uso cierra la sesión y lo explica'); await foto('8-cerrada');

    // volver a entrar: pide el código; con uno de rescate entra; la empresa la pide a todos: le pide activarla de nuevo
    await p.fill('#a_email', 'ana@demo.uy'); await p.fill('#a_pass', 'una-clave-de-prueba'); await p.click('form[data-f=login] [type=submit]'); await p.waitForTimeout(900);
    ok(/Código de verificación/.test(await texto('.authcard')), 'al volver a entrar pide el código del teléfono'); await foto('9-codigo-al-entrar');
    await p.fill('#a_mfa', '000000'); await p.click('form[data-f=mfa] [type=submit]'); await p.waitForTimeout(400); ok(/no es correcto/.test(await texto('.authcard')), 'un código equivocado no entra');
    await p.click('[data-a=rescate]'); await p.waitForSelector('#a_resc'); await foto('10-codigo-de-rescate');
    await p.fill('#a_resc', 'bd3wz-8n6tc'); await p.click('form[data-f=rescate] [type=submit]'); await p.waitForTimeout(1500);
    ok(await T('S.auth') === null && !(await p.evaluate(() => window.__seg.st().factores.length)), 'con un código de rescate entra y la doble verificación queda apagada');
    await p.waitForSelector('#segObl', { timeout: 7000 }).catch(() => {}); ok(!!await p.$('#segObl'), 'como la empresa la pide a todos, le pide activarla de nuevo'); await foto('11-obligatoria');

    // aviso de equipo nuevo · el técnico no ve lo de la empresa · sin el SQL nuevo
    await abrir(() => { window.__seg.reset(); localStorage.setItem('ut.uso', String(Date.now())); localStorage.setItem('ut.ses.visto.u-owner', String(Date.now() - 3600e3)); });
    await p.waitForSelector('.uts-aviso', { timeout: 7000 }).catch(() => {});
    ok(/Nuevo ingreso a tu cuenta/.test(await texto('.uts-aviso')), 'avisa del ingreso desde un equipo nuevo'); await foto('12-aviso-equipo-nuevo');
    await p.click('.uts-aviso [data-uts=revisar]'); await p.waitForTimeout(500); ok(await T('S.atab') === 'seguridad', '«Revisar» lleva a Ajustes › Seguridad');
    await abrir(() => { window.__seg.poner({ falta: true }); localStorage.setItem('fake.user', 'u-tec'); });
    await aSeg(); ok(!await p.$('select[data-seg]') && !await p.$('#utsSes .uts-fila') && !!await p.$('#utsSes [data-uts=otras]'), 'el técnico no ve lo de la empresa; sin seguridad-1.66.sql la lista no aparece y no hay errores'); await foto('13-tecnico-sin-sql');
    ok(!err.length, 'sin errores en la consola' + (err.length ? ': ' + [...new Set(err)].slice(0, 4).join(' | ') : ''));
    await ctx.close();
  }
  await br.close(); srv.close(); console.log(`\n${malas ? malas + ' FALLAS' : 'Todo bien'}`); process.exit(malas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
