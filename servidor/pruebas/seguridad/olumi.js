#!/usr/bin/env node
// Olumi beta · prueba la seguridad de la cuenta con cuentas simuladas (no toca la base de verdad): doble verificación con códigos de rescate,
// equipos con la sesión abierta, lo que elige la empresa, «¿Seguís ahí?», cierre por inactividad, entrar con un código de rescate,
// aviso de equipo nuevo y la doble verificación obligatoria para todo el equipo. Dice «bien» o «FALLA» y guarda capturas.
// Uso, desde la raíz del repo (necesita Playwright con Chromium):
//   node servidor/pruebas/seguridad/olumi.js                 → 1440, 820 y 390 de ancho, tema oscuro
//   ANCHOS=390 TEMAS=light CAP=/tmp/cap node servidor/pruebas/seguridad/olumi.js
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = +(process.env.PUERTO || 8791), URL0 = `http://127.0.0.1:${PUERTO}/olumi/beta/`;
const ANCHOS = (process.env.ANCHOS || '1440,820,390').split(',').map(Number), TEMAS = (process.env.TEMAS || 'dark').split(','), CAP = process.env.CAP || '';
const FAKE = fs.readFileSync(path.join(RAIZ, 'servidor/pruebas/idiomas/base-simulada.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'cuentas-falsas.js'), 'utf8');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; f = path.join(RAIZ, path.normalize(f));
  if (!f.startsWith(RAIZ)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let malas = 0; const ok = (c, t) => { console.log((c ? 'bien   ' : 'FALLA  ') + t); if (!c) malas++; };

(async () => {
  await new Promise(r => srv.listen(PUERTO, '127.0.0.1', r)); const br = await pw.chromium.launch();
  if (CAP) fs.mkdirSync(CAP, { recursive: true });
  for (const w of ANCHOS) for (const tema of TEMAS) {
    console.log(`\n== ${w} px · ${tema}`);
    const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : w < 1000 ? 1180 : 900 }, colorScheme: tema, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 900, acceptDownloads: true });
    await ctx.route('**/*', r => { const u = r.request().url();
      if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'application/javascript' });
      if (/\/olumi\/beta\/(index\.html)?(\?.*)?$/.test(u)) { const t = fs.readFileSync(path.join(RAIZ, 'olumi/beta/index.html'), 'utf8').replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();'); return r.fulfill({ body: t, contentType: 'text/html' }); }
      if (!u.startsWith(`http://127.0.0.1:${PUERTO}/`) && !/^data:|^blob:/.test(u)) return r.abort(); return r.continue(); });
    const p = await ctx.newPage(), err = []; const T = s => p.evaluate(s => window.__T(s), s);
    p.on('pageerror', e => err.push('error: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
    const foto = async (n, sel) => { if (!CAP) return; const f = path.join(CAP, `olumi-${n}-${w}${TEMAS.length > 1 ? '-' + tema : ''}.png`);
      if (sel) { const e = await p.$(sel); if (e) { await e.scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(150); } } await p.screenshot({ path: f }); };
    const listo = async () => { await p.waitForFunction(() => window.__T && (window.__T("mode") === 'live' || document.querySelector('#authBody form')), null, { timeout: 15000 }); await p.waitForTimeout(600); };
    const abrir = async (antes) => { await p.goto(URL0 + '?t=' + Date.now()); await listo(); if (antes) { await p.evaluate(antes); await p.reload(); await listo(); } };
    const aSeg = async () => { await T("VIEW='ajustes';AJTAB='aj-seguridad';render()"); await p.waitForSelector('#aj-seguridad'); await p.evaluate(() => { const t = document.getElementById('aj-seguridad'); scrollTo(0, t.getBoundingClientRect().top + scrollY - 70); }); await p.waitForTimeout(400); };
    const texto = s => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', s);

    // 1. la doble verificación, de apagada a activa, con sus códigos de rescate
    await abrir(() => { localStorage.clear(); localStorage.setItem('crm.view', 'hoy'); });
    ok(await T("mode") === 'live', 'entra la dueña (simulada)');
    await aSeg(); await foto('1-seguridad', '#aj-seguridad');
    ok(/Activar doble verificación/.test(await texto('#mfaBox')), 'Seguridad muestra «Activar doble verificación»');
    ok(await p.$$eval('#utsSes .uts-fila', l => l.length) === 3, 'lista los 3 equipos con la sesión abierta');
    ok(/Este equipo/.test(await texto('#utsSes')) && /Chrome en Windows/.test(await texto('#utsSes')) && /Safari en iPhone/.test(await texto('#utsSes')), 'nombra los equipos como Google («Chrome en Windows», «Safari en iPhone»)');
    await p.click('#mfaBox [data-mfa=alta]'); await p.waitForSelector('#mfaBox .mfa-qr img'); await foto('2-activar-qr', '#mfaBox');
    await p.fill('#mfa_cod', '111111'); await p.waitForTimeout(400);   // con el sexto número se confirma solo
    ok(/no es correcto/.test(await texto('#mfaBox')) && !(await p.evaluate(() => window.__seg.st().factores.some(f => f.status === 'verified'))), 'un código equivocado no activa nada' + (/no es correcto/.test(await texto('#mfaBox')) ? '' : ' [' + (await texto('#mfaBox')).slice(0, 160) + ']'));
    await p.fill('#mfa_cod', '123456'); await p.waitForSelector('#mfaBox .uts-cods', { timeout: 5000 }).catch(() => {});
    ok(await p.$$eval('#mfaBox .uts-cods li', l => l.length) === 10, 'al activarla muestra los 10 códigos de rescate'); await foto('3-codigos-rescate', '#mfaBox');
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }).catch(() => null), p.click('#mfaBox [data-uts=bajar]')]);
    ok(dl && /codigos-de-rescate/.test(dl.suggestedFilename()), '«Descargar» baja el archivo con los códigos');
    await p.click('#mfaBox [data-uts=guardados]'); await p.waitForTimeout(300);
    ok(/Doble verificación activada/.test(await texto('#mfaBox')) && /quedan 10 códigos/.test(await texto('#mfaBox')), 'queda activada y dice cuántos códigos quedan'); await foto('4-activada', '#mfaBox');

    // 2. equipos: cerrar uno y cerrar los otros (dos toques)
    await p.click('#utsSes [data-uts=cerrar][data-id=s-win]'); await p.waitForTimeout(400);
    ok(await p.$$eval('#utsSes .uts-fila', l => l.length) === 2, 'cerrar la sesión de un equipo la saca de la lista');
    await p.click('#utsSes [data-uts=otras]'); await p.waitForTimeout(150); ok(/Tocá de nuevo/.test(await texto('#utsSes [data-uts=otras]')), '«Cerrar sesión en los otros equipos» pide un segundo toque');
    await p.click('#utsSes [data-uts=otras]'); await p.waitForTimeout(500);
    ok((await p.evaluate(() => window.__seg.st().salidas)).includes('others') && await p.$$eval('#utsSes .uts-fila', l => l.length) === 1, 'y cierra la sesión en todos los otros equipos, menos en este'); await foto('5-equipos', '#utsSes');

    // 3. lo que elige la empresa
    await p.selectOption('#aj-seguridad ~ .panel select[data-mfa=pedir], select[data-mfa=pedir]', 'todos'); await p.waitForTimeout(300);
    await p.selectOption('select[data-mfa=inact]', '15'); await p.waitForTimeout(400);
    const cfg = await T("({t:CFG.mfaTodos,j:CFG.mfaJefes,i:CFG.inactividad})");
    ok(cfg.t === true && cfg.j === true && cfg.i === 15, 'la empresa pide la doble verificación a todo el equipo y cierra a los 15 minutos (guardado)'); await foto('6-empresa', 'select[data-mfa=inact]');

    // 4. «¿Seguís ahí?» un minuto antes, y el cierre
    await p.evaluate(() => localStorage.setItem('ut.uso', String(Date.now() - (15 * 60 - 45) * 1000)));
    await p.waitForSelector('.uts-dlg', { timeout: 7000 }).catch(() => {});
    ok(/¿Seguís ahí\?/.test(await texto('.uts-dlg')) && /0:4\d|0:3\d/.test(await texto('.uts-dlg')), '«¿Seguís ahí?» aparece un minuto antes, con la cuenta regresiva'); await foto('7-seguis-ahi');
    await p.click('.uts-dlg [data-uts=seguir]'); await p.waitForTimeout(300); ok(!await p.$('.uts-dlg'), '«Seguir conectado» lo cierra y sigue');
    await p.evaluate(() => localStorage.setItem('ut.uso', String(Date.now() - 16 * 60 * 1000))); await p.waitForTimeout(5600);
    ok(!(await p.evaluate(() => document.querySelector('#auth').hidden)) && /15 minutos sin uso/.test(await texto('#auth')), 'a los 15 minutos sin uso cierra la sesión y lo explica'); await foto('8-cerrada');
    ok((await p.evaluate(() => window.__seg.st().salidas)).includes('local'), 'la sesión se cierra también en el servidor (no solo en la pantalla)');

    // 5. volver a entrar: pide el código; con un código de rescate entra y la doble verificación queda apagada
    await p.fill('#a_pass', 'una-clave-de-prueba'); await p.click('#authBody form[data-form=login] button[type=submit]'); await p.waitForTimeout(800);
    ok(/Código de verificación/.test(await texto('#auth')), 'al volver a entrar pide el código del teléfono'); await foto('9-codigo-al-entrar');
    await p.click('#auth [data-auth=rescate]'); await p.waitForSelector('#a_resc'); await foto('10-codigo-de-rescate');
    await p.fill('#a_resc', 'zzzzz-zzzzz'); await p.click('#authBody form[data-form=rescate] button[type=submit]'); await p.waitForTimeout(400);
    ok(/no sirve/.test(await texto('#auth')), 'un código de rescate equivocado no entra');
    await p.fill('#a_resc', '4K7MQ X2R9H'); await p.click('#authBody form[data-form=rescate] button[type=submit]'); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => document.querySelector('#auth').hidden) && !(await p.evaluate(() => window.__seg.st().factores.length)), 'con un código de rescate entra y la doble verificación queda apagada');
    await p.waitForSelector('#mfaObl', { timeout: 7000 }).catch(() => {});
    ok(!!await p.$('#mfaObl'), 'como la empresa la pide a todos, enseguida le pide activarla de nuevo'); await foto('11-obligatoria');

    // 6. al abrir después del tope sin uso: «Entrar» con el motivo · aviso de equipo nuevo
    await abrir(() => { localStorage.setItem('ut.uso', String(Date.now() - 20 * 60e3)); localStorage.setItem('ut.inact.olumi', '15'); });
    ok(!(await p.evaluate(() => document.querySelector('#auth').hidden)) && /Cerramos la sesión/.test(await texto('#auth')), 'si la dejaron abierta y pasó el tope, al abrir pide entrar de nuevo');
    await abrir(() => { window.__seg.reset(); localStorage.removeItem('ut.inact.olumi'); localStorage.setItem('ut.uso', String(Date.now()));
      for (const k of Object.keys(localStorage)) if (k.startsWith('ut.ses.visto.')) localStorage.setItem(k, String(Date.now() - 3600e3)); localStorage.setItem('ut.ses.visto.u-owner', String(Date.now() - 3600e3)); });
    await p.waitForSelector('.uts-aviso', { timeout: 7000 }).catch(() => {});
    ok(/Nuevo ingreso a tu cuenta/.test(await texto('.uts-aviso')) && /Chrome en Windows/.test(await texto('.uts-aviso')), 'avisa del ingreso desde un equipo nuevo (Chrome en Windows)'); await foto('12-aviso-equipo-nuevo');
    await p.click('.uts-aviso [data-uts=revisar]'); await p.waitForTimeout(600); ok(await T("VIEW") === 'ajustes' && !await p.$('.uts-aviso'), '«Revisar» lleva a Ajustes → Seguridad');

    // 7. sin el SQL nuevo en la base: no hay lista de equipos ni códigos, pero sí «Cerrar sesión en los otros equipos»; el técnico ve lo suyo
    await abrir(() => { window.__seg.poner({ falta: true, firmado: true, aal: 'aal1', factores: [] }); });
    await aSeg(); ok(!await p.$('#utsSes .uts-fila') && !!await p.$('#utsSes [data-uts=otras]'), 'sin seguridad-1.66.sql la sección se achica sin errores'); await foto('13-sin-sql', '#aj-seguridad');
    await abrir(() => { window.__seg.poner({ falta: false }); localStorage.setItem('fake.user', 'u-tec'); });
    await T("VIEW='ajustes';AJTAB='aj-seguridad';render()"); await p.waitForTimeout(400);
    ok(!await p.$('select[data-mfa=inact]'), 'el técnico no ve lo que elige la empresa'); await p.evaluate(() => localStorage.setItem('fake.user', 'u-owner'));
    ok(!err.length, 'sin errores en la consola' + (err.length ? ': ' + [...new Set(err)].slice(0, 4).join(' | ') : ''));
    await ctx.close();
  }
  await br.close(); srv.close(); console.log(`\n${malas ? malas + ' FALLAS' : 'Todo bien'}`); process.exit(malas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
