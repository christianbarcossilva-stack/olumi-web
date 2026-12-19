#!/usr/bin/env node
// Olumi beta · las horas en 24 h (Christian 18/12: «la hora de llegada sale 09:34 AM»). Con el navegador en inglés de EE. UU. (como una compu en inglés)
// abre una visita con la base simulada (datos inventados) y revisa: los campos de hora son hh:mm (texto, teclado numérico) y se completan al salir
// («934» → «09:34», «7» → «07:00», «2575» queda marcado), no queda ningún <input type="time">, las fechas con hora salen en 24 h también en inglés,
// y el botón dice «Parte diario» (en inglés «Daily log»). Saca capturas en CAP (por defecto /tmp/horas24).
// uso (desde la raíz del repo): node servidor/pruebas/horas/horas24.js       ANTES=1 → la beta de git (HEAD), para ver cómo estaba
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = 8788, BASE = `http://127.0.0.1:${PUERTO}/olumi/beta/`, CAP = process.env.CAP || '/tmp/horas24';
const FAKE = fs.readFileSync(path.join(RAIZ, 'servidor/pruebas/idiomas/base-simulada.js'), 'utf8');
const APP = process.env.ANTES ? cp.execSync('git show HEAD:olumi/beta/index.html', { cwd: RAIZ, maxBuffer: 64e6 }).toString() : fs.readFileSync(path.join(RAIZ, 'olumi/beta/index.html'), 'utf8');
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(RAIZ, u.endsWith('/') ? u + 'index.html' : u);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let mal = 0; const T0 = (n, ok, x) => { if (!ok) mal++; console.log((ok ? '✓ ' : '✗ ') + n + (!ok && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 300) : '')); };
(async () => {
  await new Promise(r => srv.listen(PUERTO, '127.0.0.1', r)); fs.mkdirSync(CAP, { recursive: true });
  const br = await pw.chromium.launch();
  for (const [L, w] of [['es', 1440], ['en', 1440], ['es', 390]]) {
    const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, locale: 'en-US', timezoneId: 'America/Montevideo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 900 });
    await ctx.route('**/*', r => { const u = r.request().url();
      if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'application/javascript' });
      if (/\/olumi\/beta\/(index\.html)?(\?.*)?$/.test(u)) return r.fulfill({ body: APP.replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();'), contentType: 'text/html; charset=utf-8' });
      if (!u.startsWith(`http://127.0.0.1:${PUERTO}/`) && !/^data:|^blob:/.test(u)) return r.abort(); return r.continue(); });
    const p = await ctx.newPage(), err = [], T = s => p.evaluate(s => window.__T(s), s), n = `${L} ${w}`;
    p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|cola/.test(m.text())) err.push(m.text().slice(0, 200)); });
    await p.addInitScript(L => { if (!sessionStorage.getItem('fk')) { sessionStorage.setItem('fk', 1); localStorage.clear(); localStorage.setItem('fake.user', 'u-owner'); localStorage.setItem('olumi.onb', '1'); localStorage.setItem('olumi.idioma', L); } }, L);
    await p.goto(BASE); await p.waitForFunction(() => window.__T && __T("mode==='live'&&liveCol('trabajos').loaded"), null, { timeout: 20000 }); await p.waitForTimeout(900);
    await T("put('trabajos','jh',{titulo:'Cambio de fuente de la cámara',clienteId:'c2',fecha:today(),hora:'14:30',duracion:2,tecnicos:['u-tec'],estado:'en_curso',llegada:'09:34',salida:'',fotos:[],planos:[]})"); await p.waitForTimeout(400);
    await T("openSheet('trab','jh')"); await p.waitForSelector('#f_llegada'); await p.waitForTimeout(500);
    const a = await p.evaluate(() => { const i = document.getElementById('f_llegada'); return { tipo: i.type, modo: i.inputMode, valor: i.value, ve: Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').get.call(i), times: document.querySelectorAll('input[type=time]').length, horas: document.querySelectorAll('input.h24').length }; });
    await p.evaluate(() => document.getElementById('f_llegada').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
    await p.screenshot({ path: `${CAP}/${L}-${w}-visita.png` });
    T0(`${n}: la llegada se ve «09:34» en un campo de texto con teclado numérico`, a.tipo === 'text' && a.modo === 'numeric' && a.valor === '09:34' && a.ve === '09:34', a);
    T0(`${n}: no queda ningún campo de hora del navegador (con AM/PM)`, a.times === 0 && a.horas >= 2, a);
    const escribe = async (t) => { await p.click('#f_llegada', { clickCount: 3 }); await p.keyboard.press('Control+A'); await p.keyboard.type(t); await p.keyboard.press('Tab'); await p.waitForTimeout(150);
      return p.evaluate(() => { const i = document.getElementById('f_llegada'); return [i.value, i.getAttribute('aria-invalid')]; }); };
    let r = await escribe('934'); T0(`${n}: «934» → «09:34»`, r[0] === '09:34' && r[1] === 'false', r);
    r = await escribe('7'); T0(`${n}: «7» → «07:00»`, r[0] === '07:00' && r[1] === 'false', r);
    r = await escribe('21:05'); T0(`${n}: «21:05» queda`, r[0] === '21:05' && r[1] === 'false', r);
    r = await escribe('2575'); T0(`${n}: «2575» queda marcado (no es una hora)`, r[1] === 'true', r);
    r = await escribe('pm9:3x0'); T0(`${n}: solo entran números y «:»`, r[0] === '09:30', r);
    await p.screenshot({ path: `${CAP}/${L}-${w}-visita-escrita.png` });
    if (w > 500) {
      const f = await p.evaluate(() => { const d = new Date(2026, 11, 18, 21, 34); return [d.toLocaleString('es-UY'), d.toLocaleTimeString('es-UY'), new Intl.DateTimeFormat('es-UY', { hour: 'numeric', minute: '2-digit' }).format(d), d.toLocaleString('es-UY', { dateStyle: 'short', timeStyle: 'short' })]; });
      T0(`${n}: las fechas con hora salen en 24 h (${f.join(' · ')})`, f.every(x => /21:34/.test(x) && !/AM|PM/i.test(x)), f);
      await T("closeSheet(true)"); await T("VIEW='campo';render()"); await p.waitForTimeout(600);
      const b = await p.evaluate(() => { const x = document.querySelector('[data-act="parte"]'); return x && x.textContent.trim(); });
      T0(`${n}: el botón dice «${L === 'en' ? 'Daily log' : 'Parte diario'}»`, b === (L === 'en' ? 'Daily log' : 'Parte diario'), b);
      await p.screenshot({ path: `${CAP}/${L}-${w}-mi-dia.png` });
    }
    T0(`${n}: sin errores en la consola`, !err.length, err); await ctx.close();
  }
  await br.close(); srv.close(); console.log(mal ? `horas24: ${mal} MAL` : 'horas24: todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
