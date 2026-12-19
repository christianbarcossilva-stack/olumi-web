// «Guardar en Ondi» y «Abrir de Ondi» de Ondi Wifi adentro de una Ondi web de mentira (padre-falso.html): el mensaje de
// listo, guardar (con cliente, peso menor a 5 MB, miniatura PNG de 320 × 200 y menos de 60 kB), volver a guardar encima,
// cancelar, la lista, abrir, abrir al cargar, y que ignore mensajes que no son del padre o de otro origen.
// Uso: node servidor/pruebas/herr/wifi/ondi-web.js
const H = require('./donde.js');
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const servir = require('./servir.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const SAL = process.argv[2] || path.join(os.tmpdir(), 'ondi-wifi-ondi-web'); fs.mkdirSync(SAL, { recursive: true });
(async () => {
  const web = await servir(8131); const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const PADRE = 'http://127.0.0.1:8131/servidor/pruebas/herr/wifi/padre-falso.html?herr=' + H;
  await p.goto(PADRE); let fr = () => p.frame({ url: new RegExp('/ondi/' + H + '/wifi/') });
  await p.waitForFunction(() => window.__log.some(m => m.ondi === 'listo'), null, { timeout: 15000 });
  ok('al cargar avisa {ondi:"listo", tipo:"wifi"} al padre', await p.evaluate(() => window.__log[0].ondi === 'listo' && window.__log[0].tipo === 'wifi'));
  await fr().waitForFunction(() => window.OW && OW.E.p);
  // el ejemplo, con un plano pesado (foto de 3000 × 2000 con ruido: un PNG de varios MB) para probar el JPEG
  await fr().evaluate(async () => { await OW.nuevoProyecto(true); const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const g = c.getContext('2d'), d = g.createImageData(3000, 2000);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = v; d.data[i + 1] = 255 - v; d.data[i + 2] = (v * 7) % 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/png')); window.__pesoPlano = blob.size; await OW.subirPlano(new File([blob], 'foto.png', { type: 'image/png' })); });
  await fr().waitForFunction(() => OW.pisoActual().plano && OW.E.imgs[OW.pisoActual().plano.img]); await fr().evaluate(() => { OW.setHerr('sel'); });
  await fr().waitForFunction(() => OW.calor && OW.calor.listo, null, { timeout: 20000 });
  ok('adentro de Ondi: el menú tiene «Guardar en Ondi» y «Abrir de Ondi», y arriba dice «Sin guardar en Ondi»', await fr().evaluate(() => { document.querySelector('#proyBtn').click(); const r = !!document.querySelector('#menu [data-a="ondiGuardar"]') && !!document.querySelector('#menu [data-a="ondiAbrir"]'); document.querySelector('#menu')._cerrar(); return r && document.querySelector('#guardado').textContent === 'Sin guardar en Ondi'; }));
  // ---- guardar ----
  await fr().click('#proyBtn'); await fr().click('#menu [data-a="ondiGuardar"]');
  await fr().waitForFunction(() => OW.E.p.ondi && OW.E.p.ondi.id, null, { timeout: 20000 });
  const g1 = await p.evaluate(() => window.__log.find(m => m.ondi === 'guardar')), pesoPlano = await fr().evaluate(() => window.__pesoPlano);
  ok('guardar manda el proyecto (menos de 5 MB, con el plano en JPEG) y una miniatura PNG de menos de 60 kB', g1 && g1.tipo === 'wifi' && g1.id == null && g1.bytes < 5 * 1048576 && g1.mini > 1000 && g1.mini * .75 < 60 * 1024, `datos ${(g1.bytes / 1048576).toFixed(2)} MB (el plano PNG pesaba ${(pesoPlano / 1048576).toFixed(1)} MB), miniatura ${Math.round(g1.mini * .75 / 1024)} kB`);
  const est = await p.evaluate(() => { const x = Object.values(window.__estudios)[0]; return { ondi: x.datos.proyecto.ondi, formato: x.datos.formato, aps: x.datos.proyecto.pisos[0].aps.length, img: Object.values(x.datos.imagenes)[0].slice(0, 23), mini: x.mini.slice(0, 22) }; });
  ok('lo guardado es un .ondiwifi con los APs y el plano como JPEG (sin el id de Ondi adentro); la miniatura es PNG', !est.ondi && est.formato === 'ondi-wifi' && est.aps === 3 && est.img === 'data:image/jpeg;base64,' && est.mini === 'data:image/png;base64,', JSON.stringify(est));
  const mini = await p.evaluate(() => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.src = Object.values(window.__estudios)[0].mini; }));
  ok('la miniatura mide 320 × 200', mini[0] === 320 && mini[1] === 200, mini.join(' × '));
  fs.writeFileSync(path.join(SAL, 'miniatura.png'), Buffer.from((await p.evaluate(() => Object.values(window.__estudios)[0].mini)).split(',')[1], 'base64'));
  ok('después de guardar: el cliente queda en el proyecto y arriba dice «Guardado en Ondi»', await fr().evaluate(() => OW.E.p.cliente === 'Cliente de prueba' && OW.E.p.ondi.cliente === 'Cliente de prueba' && document.querySelector('#guardado').textContent === 'Guardado en Ondi'));
  // un cambio: «Cambios sin guardar»; Ctrl+S guarda encima (mismo id, sin pedir cliente)
  await fr().evaluate(() => { OW.hacer('Nombre', () => { OW.E.p.nombre = 'Oficina renombrada'; }); });
  ok('con un cambio arriba dice «Cambios sin guardar en Ondi»', await fr().evaluate(() => document.querySelector('#guardado').textContent === 'Cambios sin guardar en Ondi'));
  await fr().click('#cv'); await p.keyboard.press('Control+s');
  await p.waitForFunction(() => window.__log.filter(m => m.ondi === 'guardar').length === 2, null, { timeout: 20000 }); await fr().waitForFunction(() => document.querySelector('#guardado').textContent === 'Guardado en Ondi', null, { timeout: 10000 });
  ok('Ctrl+S guarda encima: mismo id y el nombre nuevo', await p.evaluate(() => { const g = window.__log.filter(m => m.ondi === 'guardar')[1]; return g.id === 'org:1' && g.nombre === 'Oficina renombrada' && Object.keys(window.__estudios).length === 1; }));
  // cancelar en Ondi
  await fr().evaluate(() => OW.nuevoProyecto(false)); await p.evaluate(() => { window.__cancelar = true; });
  await fr().evaluate(() => OW.guardarEnOndi()); await fr().waitForFunction(() => /se canceló/.test((document.querySelector('.toast') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
  ok('si en Ondi se cancela, no queda guardado y lo dice', await fr().evaluate(() => !OW.E.p.ondi && /se canceló/.test(document.querySelector('.toast').textContent)));
  await p.evaluate(() => { window.__cancelar = false; });
  // mensajes de otro lado: se ignoran (uno de la misma página, no del padre)
  await fr().evaluate(() => window.postMessage({ ondi: 'abrir', id: 'trampa', nombre: 'Trampa', datos: { formato: 'ondi-wifi', proyecto: { nombre: 'Trampa', pisos: [{ id: 'x', nombre: 'P', paredes: [], aberturas: [], zonas: [], aps: [], rutas: [] }] } } }, location.origin)); await espera(500);
  ok('un mensaje que no viene del padre no abre nada', await fr().evaluate(() => OW.E.p.nombre !== 'Trampa'));
  // ---- abrir de Ondi ----
  await fr().click('#proyBtn'); await fr().click('#menu [data-a="ondiAbrir"]'); await fr().waitForSelector('[data-ondiabrir]', { timeout: 10000 });
  ok('«Abrir de Ondi» lista los estudios con su miniatura y su cliente', await fr().evaluate(() => document.querySelectorAll('[data-ondiabrir]').length === 1 && !!document.querySelector('[data-ondiabrir] img') && /Cliente de prueba/.test(document.querySelector('[data-ondiabrir]').textContent)));
  await p.screenshot({ path: path.join(SAL, 'abrir-de-ondi.png') });
  await fr().click('[data-ondiabrir]'); await fr().waitForFunction(() => OW.E.p.nombre === 'Oficina renombrada' && OW.pisoActual().aps.length === 3 && !document.querySelector('#dlg').open, null, { timeout: 20000 }); await espera(600);
  ok('abre el estudio elegido, con su plano, y al guardar va encima del mismo', await fr().evaluate(() => OW.E.p.ondi.id === 'org:1' && !!OW.pisoActual().plano && !!OW.E.imgs[OW.pisoActual().plano.img] && document.querySelector('#guardado').textContent === 'Guardado en Ondi'));
  // ---- abrir al cargar (Ondi abre la herramienta con un estudio) ----
  await p.evaluate(() => { window.__abrirAlCargar = 'org:1'; window.__log = []; document.getElementById('hfr').src = document.getElementById('hfr').src; });
  await espera(500); await p.waitForFunction(() => window.__log.some(m => m.ondi === 'listo'), null, { timeout: 15000 });
  await fr().waitForFunction(() => window.OW && OW.E.p && OW.E.p.ondi && OW.E.p.ondi.id === 'org:1', null, { timeout: 20000 });
  ok('si Ondi contesta al «listo» con un estudio, lo abre', await fr().evaluate(() => OW.E.p.nombre === 'Oficina renombrada'));
  ok('sin errores en la página', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); web.close();
  console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
