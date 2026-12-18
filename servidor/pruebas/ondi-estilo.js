#!/usr/bin/env node
// Ondi beta · Ajustes › Apariencia › Estilo (18/12): «Ondi» de fábrica en la beta, elegir «Familia» (se guarda en el navegador y en la cuenta), la cuenta manda al entrar,
// ?estilo=, teclado, y la red de puntos de la entrada sin pasar por detrás de la tarjeta. Base simulada (no toca la de verdad).
// Uso, desde la raíz del repo:  node servidor/pruebas/ondi-estilo.js
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), pw = require('playwright');
const RAIZ = path.resolve(__dirname, '../..'), PUERTO = +(process.env.PUERTO || 8961), SEG = path.join(RAIZ, 'servidor/pruebas/seguridad');
const FAKE = fs.readFileSync(path.join(SEG, 'ondi-base.js'), 'utf8') + '\n' + fs.readFileSync(path.join(SEG, 'cuentas-falsas.js'), 'utf8');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; f = path.join(RAIZ, path.normalize(f)); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let mal = 0; const ok = (c, t) => { console.log((c ? 'bien   ' : 'FALLA  ') + t); if (!c) mal++; };
(async () => { await new Promise(r => srv.listen(PUERTO, r)); const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1280, height: 860 }, locale: 'es-UY' });
  await ctx.route('**/*', r => { const u = r.request().url();
    if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'application/javascript' });
    if (/\/ondi\/beta\/(index\.html)?(\?.*)?$/.test(u)) { const t = fs.readFileSync(path.join(RAIZ, 'ondi/beta/index.html'), 'utf8').replace(/\nboot\(\)\.catch\(bootCae\);/, '\nwindow.__T=s=>eval(s);boot().catch(bootCae);'); return r.fulfill({ body: t, contentType: 'text/html' }); }
    if (!u.startsWith(`http://127.0.0.1:${PUERTO}/`)) return r.abort(); return r.continue(); });
  const p = await ctx.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) err.push(m.text()); });
  const T = s => p.evaluate(s => window.__T(s), s), est = () => p.evaluate(() => document.documentElement.dataset.estilo || 'familia');
  const listo = () => p.waitForFunction(() => window.__T && window.__T('S.auth') === null, null, { timeout: 20000 });
  await p.goto(`http://127.0.0.1:${PUERTO}/ondi/beta/`); await p.evaluate(() => localStorage.clear()); await p.reload(); await listo();
  ok(await est() === 'ondi', 'sin nada guardado, la beta arranca en «Ondi»');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.head h1')).fontFamily).then(f => /Oxanium/.test(f)), 'los títulos van en Oxanium');
  await T("S.view='ajustes';S.atab='apariencia';render()"); await p.waitForSelector('.apsel');
  ok(await p.$$eval('.apsel input[name=estilo]', l => l.map(x => x.value + (x.checked ? '*' : '')).join(',')) === 'ondi*,familia', 'Ajustes › Apariencia ofrece Ondi (elegido) y Familia');
  ok(await p.$$eval('[data-hl-sw]', l => l.length) === 4 && await p.$$eval('[data-hl-sw=tema]', l => l.length) === 1, 'siguen las opciones de antes (modo noche, menú nuevo, asistente, noche futurista), sin repetir');
  await p.click('.apop:has(input[value=familia])'); await p.waitForTimeout(700);
  ok(await est() === 'familia' && await p.evaluate(() => localStorage.getItem('ondi.estilo')) === 'familia', 'al elegir Familia, se pone y queda guardada en este navegador');
  ok(await T('S.user.user_metadata.ondi_estilo') === 'familia', 'y en la cuenta (user_metadata.ondi_estilo)');
  ok(/familia/.test(await p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '')), 'avisa con un cartelito');
  await p.reload(); await listo(); ok(await est() === 'familia', 'al volver a abrir sigue en Familia');
  await T("estiloDe=null;S.user.user_metadata={...S.user.user_metadata,ondi_estilo:'ondi'};render()"); await p.waitForTimeout(200);
  ok(await est() === 'ondi', 'si la cuenta dice «Ondi» (elegido en otro equipo), al entrar se pone «Ondi»');
  await p.goto(`http://127.0.0.1:${PUERTO}/ondi/beta/?estilo=familia`); await listo(); ok(await est() === 'familia', '?estilo=familia lo cambia para mostrarlo');
  await T("S.view='ajustes';S.atab='apariencia';render()"); await p.focus('.apsel input[value=familia]'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(500);
  ok(await est() === 'ondi', 'con el teclado (flechas) se elige como cualquier grupo de opciones');
  await T("S.auth='login';render()"); await p.waitForTimeout(2600);
  ok(await p.evaluate(() => { const c = document.querySelector('.auth > .ap-red'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n > 500; }), 'en la entrada se dibuja la red de puntos');
  ok(await p.evaluate(() => { const c = document.querySelector('.auth > .ap-red'), q = document.querySelector('.authcard').getBoundingClientRect(), r = c.getBoundingClientRect(), k = c.width / r.width;
    const d = c.getContext('2d').getImageData(Math.round((q.left - r.left + 10) * k), Math.round((q.top - r.top + 10) * k), Math.round((q.width - 20) * k), Math.round((q.height - 20) * k)).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return false; return true; }), 'y nada de la red pasa por detrás de la tarjeta');
  await T("estiloPoner('familia')"); ok(await est() === 'familia', 'en Familia la entrada queda como antes'); 
  ok(!err.length, 'sin errores en la consola' + (err.length ? ': ' + err.join(' | ') : ''));
  console.log(mal ? mal + ' FALLAS' : 'Todo bien'); await br.close(); srv.close(); process.exit(mal ? 1 : 0); })();
