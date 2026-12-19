// revisión de la página nueva: errores, desbordes, botón de descarga por sistema, pestañas, día y noche
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = require('path').resolve(__dirname, '../../..'), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(RAIZ, u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let n = 0, f = 0; const ok = (c, m) => { n++; if (!c) { f++; console.log('FALLA ' + m); } };
srv.listen(8799, async () => { const b = await chromium.launch();
  for (const [w, h] of (process.env.SOLO ? [[768, 1024]] : [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]])) for (const tema of ['dia', 'noche']) for (const so of (w < 500 ? ['movil'] : ['win', 'mac', 'linux'])) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'es-UY', reducedMotion: 'no-preference', acceptDownloads: false }), p = await ctx.newPage(), errs = [], malos = [];
    await p.addInitScript(t => { try { localStorage.setItem('ondi.web.tema', t); } catch (e) {} }, tema);
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('response', r => { if (r.status() >= 400 && r.url().includes('127.0.0.1')) malos.push(r.status() + ' ' + r.url()); });
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await p.goto(`http://127.0.0.1:8799/ondi/scanner/beta/?so=${so}`); await p.waitForTimeout(800);
    await p.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager')); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(700); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(3300);
    const nom = `${w}·${tema}·${so}`;
    const d = await p.evaluate(() => ({ ancho: document.documentElement.scrollWidth, vw: innerWidth, filas: document.querySelectorAll('#filas li').length, pie: document.getElementById('pie').textContent, pri: (document.querySelector('#bajar .utdl-placa.esta .utdl-acc a') || { getAttribute: () => '' }).getAttribute('href'), placas: document.querySelectorAll('#bajar .utdl-placa').length, links: document.querySelectorAll('#bajar .utdl-placa .utdl-acc a[href]').length, aviso: !!document.querySelector('#bajar .utdl-aviso'), letra: getComputedStyle(document.querySelector('.hero h1')).fontFamily, imgs: [...document.images].filter(i => i.complete && !i.naturalWidth && i.offsetParent).map(i => i.src), tema: document.documentElement.dataset.tema }));
    if (d.ancho > d.vw) console.log(await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 6).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right) + ' ' + getComputedStyle(e).position).join(' | ')));
    ok(d.ancho <= d.vw, `${nom}: sin desborde de costado (${d.ancho} > ${d.vw})`);
    ok(!errs.length && !malos.length, `${nom}: sin errores (${errs.concat(malos).slice(0, 3).join(' | ')})`);
    ok(!d.imgs.length, `${nom}: imágenes que no cargan ${d.imgs.join(' ')}`);
    ok(d.filas === 14 && /14 equipos/.test(d.pie), `${nom}: el escaneo de arriba termina con los 14 equipos (${d.filas} · ${d.pie})`);
    ok(d.tema === tema, `${nom}: tema ${d.tema}`);
    if (so === 'movil') ok(d.aviso && !d.placas, `${nom}: en el teléfono, aviso de que se baja en la compu (aviso ${d.aviso}, placas ${d.placas})`);
    else ok(d.placas === 3 && d.links === 3, `${nom}: tres placas con su descarga cada una (${d.placas}/${d.links})`);
    ok(/Oxanium/.test(d.letra), `${nom}: título en Oxanium (${d.letra})`);
    if (so !== 'movil') ok({ win: /OndiScanner\.exe$/, mac: /OndiScanner-Mac\.zip$/, linux: /OndiScanner-Linux\.tar\.gz$/ }[so].test(d.pri || ''), `${nom}: el botón grande baja el de este sistema (${d.pri})`);
    if (so !== 'movil') {   // la sorpresa: al bajar, tu compu aparece como un equipo más (y el aviso común no se frena)
      await p.route(/\/descargas\/[^?]*\.(exe|zip|gz)$/, r => r.fulfill({ status: 204, body: '' }));
      const fr = await p.evaluate(() => new Promise(res => { let frenado = null; document.addEventListener('utdl:descarga', e => { setTimeout(() => { frenado = e.defaultPrevented; }, 0); }, { once: true });
        document.querySelector('#bajar .utdl-placa.esta .utdl-acc a').click(); setTimeout(() => res(frenado), 50); }));
      await p.waitForTimeout(4200);
      ok(await p.evaluate(() => !!document.querySelector('dialog.utdl-hoja[open]')), `${nom}: después del toque sube la hoja de después de bajar`); await p.keyboard.press('Escape'); await p.waitForTimeout(1600);
      ok(await p.evaluate(() => !document.querySelector('dialog.utdl-hoja[open]')), `${nom}: la hoja se cierra con Esc`);
      const y = await p.evaluate(() => { const li = document.querySelector('#filas li.yo'), r = li && li.getBoundingClientRect(), f = document.getElementById('filas').getBoundingClientRect(); return { n: document.querySelectorAll('#filas li').length, yo: !!li, ve: !!li && r.top >= f.top - 1 && r.bottom <= f.bottom + 1, txt: li ? li.textContent : '', pie: document.getElementById('pie').textContent, est: document.getElementById('estado').textContent }; });
      ok(fr === false, `${nom}: el aviso de descarga sigue de largo (no se frena)`);
      ok(y.n === 15 && y.yo && y.ve && /Tu compu/.test(y.txt) && /con Ondi Scanner/.test(y.txt) && /15 equipos/.test(y.pie) && y.est === 'Red', `${nom}: al bajar, tu compu aparece como equipo 15 y queda a la vista (${JSON.stringify(y)})`);
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nom}: sin desborde después de bajar`);
      ok(!errs.length, `${nom}: sin errores después de bajar (${errs.slice(0, 2).join(' | ')})`);
      if (w === 1440 && tema === 'dia' && so === 'win') { await p.click('#otra'); await p.waitForTimeout(3600); ok(await p.evaluate(() => document.querySelectorAll('#filas li').length === 15 && !!document.querySelector('#filas li.yo')), '«Escanear de nuevo» después de bajar: tu compu sigue en la red (15)'); }
      await p.goto(p.url()); await p.waitForTimeout(800); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(3300);
    }
    if (w === 1440 && tema === 'dia' && so === 'win') {
      ok(await p.evaluate(() => document.fonts.check('700 40px Oxanium')), 'la letra del título carga');
      ok(await p.evaluate(() => { const L = document.querySelector('.utdl-placa[data-so=linux]'), a = L.querySelector('.utdl-acc a'), b = L.querySelectorAll('.utdl-proc button'); const x = a.getAttribute('href'); b[1].click(); const arm = a.getAttribute('href'); b[0].click(); return x && x !== arm && /ARM/.test(arm) && !/ARM/.test(x) && a.getAttribute('href') === x && b[0].getAttribute('aria-checked') === 'true'; }), 'Linux: x86 y ARM cambian la descarga');
      ok(await p.evaluate(() => { const r = [...document.querySelectorAll('.utdl-placa')].map(pl => [pl.getBoundingClientRect(), pl.querySelector('.utdl-acc a').getBoundingClientRect()]); return r.every(([P, A]) => Math.abs((A.left - P.left) - (P.right - A.right)) < 1.5) && new Set(r.map(([, A]) => Math.round(A.bottom))).size === 1; }), 'botones centrados y a la misma altura en las tres placas');
      await p.hover('.utdl-placa[data-so=mac]', { position: { x: 20, y: 20 } }); await p.waitForTimeout(200); ok(await p.evaluate(() => /deg/.test(document.querySelector('.utdl-placa[data-so=mac]').style.getPropertyValue('--rx')) && document.querySelector('.utdl-placa[data-so=mac]').style.getPropertyValue('--rx') !== '0deg'), 'la placa se inclina con el puntero');
      await p.click('#t-mac'); ok(await p.evaluate(() => !document.getElementById('p-mac').hidden && document.getElementById('p-win').hidden), 'pestañas: tocar Mac muestra los pasos de Mac');
      await p.keyboard.press('ArrowRight'); ok(await p.evaluate(() => !document.getElementById('p-linux').hidden && document.activeElement.id === 't-linux'), 'pestañas: con la flecha pasa a Linux');
      await p.click('#tema'); ok(await p.evaluate(() => document.documentElement.dataset.tema === 'noche' && localStorage.getItem('ondi.web.tema') === 'noche'), 'el botón de tema cambia a noche y lo recuerda');
      await p.click('#otra'); await p.waitForTimeout(400); const medio = await p.evaluate(() => document.querySelectorAll('#filas li').length); await p.waitForTimeout(3000);
      ok(medio < 14 && await p.evaluate(() => document.querySelectorAll('#filas li').length) === 14, `«Escanear de nuevo» vuelve a recorrer (${medio} a la mitad, 14 al final)`);
    }
    await ctx.close(); }
  // sin movimiento: queda la lista entera, sin animación
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'es-UY' }), p = await ctx.newPage(); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.goto('http://127.0.0.1:8799/ondi/scanner/beta/'); await p.waitForTimeout(800); ok(await p.evaluate(() => document.querySelectorAll('#filas li').length === 14 && !document.querySelector('#filas li.entra')), 'con «reducir movimiento»: la lista entera, sin animar');
  await p.route(/\/descargas\/[^?]*\.(exe|zip|gz)$/, r => r.fulfill({ status: 204, body: '' }));
  await p.evaluate(() => document.querySelector('#bajar .utdl-placa.esta .utdl-acc a').click()); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.querySelectorAll('#filas li').length === 15 && /con Ondi Scanner/.test(document.querySelector('#filas li.yo').textContent)), 'con «reducir movimiento»: al bajar, tu compu aparece al toque, sin animar');
  await b.close(); srv.close(); console.log(`${n - f} de ${n} pasan`); });
