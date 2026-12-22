// Ondi Escaneo · prueba de la pantalla con un Ondi Scanner de mentira (scanner-falso.js), en los tres lugares donde corre:
//  A) sola en la web: conectar con el código, escanear con avance, ordenar, filtrar, buscar, detalle, CSV, imagen, PDF,
//     comparar con el escaneo anterior, recordar, cortar y traer de Ondi Scanner;
//  B) adentro del programa (window.__ondiUI y /api/…), sin código;
//  C) adentro de Ondi web (?en=ondi) con un padre falso que contesta «sumado» o «error».
// Siempre sin pedidos a otros servidores, sin errores, con capturas en 1440, 1024 y 390, claro y oscuro.
// Uso: CAPTURAS=/carpeta node servidor/pruebas/herr/escaneo/interfaz.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
const servir = require('../wifi/servir.js'), falso = require('./scanner-falso.js');
const HERR = process.env.HERR || 'herr';   // HERR=herr-beta prueba la versión de prueba
const OUT = process.env.CAPTURAS || path.join(os.tmpdir(), 'ondi-escaneo'); fs.mkdirSync(OUT, { recursive: true });
const WEB = 8394, URL0 = `http://127.0.0.1:${WEB}`, SC = 'http://127.0.0.1:47800', UI = 'clave-de-la-pantalla';
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const post = (ruta, v) => fetch(SC + ruta, { method: 'POST', body: JSON.stringify(v || {}) }).then(r => r.json());
const afuera = [], errs = [];
async function contexto(b, opc = {}) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }, opc));
  await ctx.route(u => !/^http:\/\/127\.0\.0\.1:(8394|47800)\//.test(u.toString()), r => { afuera.push(r.request().url()); r.abort(); }); // sin internet
  return ctx;
}
function vigilar(p, nombre, permitir = () => false) {
  p.on('pageerror', e => errs.push(nombre + ': ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !permitir(m.text())) errs.push(nombre + ': ' + m.text()); });
}
const sonidos = p => p.evaluate(() => { window.__sonidos = []; const t = window.UTsonido.tocar; window.UTsonido.tocar = n => { window.__sonidos.push(n); }; });
const ips = p => p.$$eval('#filas tr[data-k]', t => t.map(x => x.querySelector('.c-ip').firstChild.textContent));
const fin = p => p.waitForFunction(() => window.OndiEscaneo && !window.OndiEscaneo.S.corre && window.OndiEscaneo.S.res && window.OndiEscaneo.S.res.origen !== 'cortado', null, { timeout: 20000 });
const ipN = s => s.split('.').reduce((a, x) => a * 256 + +x, 0);

(async () => {
  const web = await servir(WEB), b = await chromium.launch(); let sc = null;
  try {
    /* ====================== A) sola en la web ====================== */
    const ctx = await contexto(b), p = await ctx.newPage(); let cerrado = true;
    vigilar(p, 'web', t => cerrado && /ERR_CONNECTION_REFUSED/.test(t)); // mientras el programa está cerrado, el navegador avisa que no conecta
    await p.addInitScript(() => { window.__impreso = 0; window.print = () => { window.__impreso++; }; });
    await p.goto(URL0 + `/ondi/${HERR}/escaneo/`); await p.waitForSelector('#vacio [data-a="buscar"]');
    ok('sin Ondi Scanner abierto: los pasos para bajarlo (Windows y Mac)', await p.evaluate(() => !!document.querySelector('#vacio a[href$="OndiScanner.exe"]') && !!document.querySelector('#vacio a[href$="OndiScanner-Mac.zip"]')));
    ok('«Usala sin internet» lleva a la página de Ondi Scanner', await p.evaluate(() => { const a = document.querySelector('#bajarApp'); return !a.hidden && a.getAttribute('href') === '../../scanner/'; }));
    await p.screenshot({ path: path.join(OUT, 'vacio-1440-claro.png') });
    sc = await falso({ ui: UI }); cerrado = false;
    await p.click('#vacio [data-a="buscar"]'); await p.waitForSelector('#vacio .cajas input');
    await p.locator('#vacio .cajas input').first().click(); await p.keyboard.type('111111');
    await p.waitForSelector('#vacio .cajas.mal'); ok('código equivocado: lo dice y deja probar de nuevo', await p.evaluate(() => document.querySelector('#scannerTxt').textContent === 'Código incorrecto'));
    await p.screenshot({ path: path.join(OUT, 'codigo-1440-claro.png') });
    await p.keyboard.type('123456'); await p.waitForSelector('#vacio .conectado');
    ok('con el código queda conectado y sugiere la red de la compu', await p.inputValue('#red') === '192.168.1.0/24', await p.inputValue('#red'));
    await sonidos(p);
    // escanear
    await p.click('#vacio [data-a="escanear"]');
    await p.waitForFunction(() => document.querySelectorAll('#filas tr.prov').length >= 3, null, { timeout: 8000 });
    const prog = await p.evaluate(() => ({ visible: !document.querySelector('#progBarra').hidden, ancho: document.querySelector('#progBarra i').style.width, info: document.querySelector('#info').textContent, boton: document.querySelector('#escanear').textContent }));
    ok('mientras escanea: avance real, los que responden van apareciendo y se puede cortar', prog.visible && /\d+%/.test(prog.ancho) && /Recorriendo \d+ de 254/.test(prog.info) && prog.boton.includes('Cortar'), prog.ancho + ' · ' + prog.info);
    await p.screenshot({ path: path.join(OUT, 'escaneando-1440-claro.png') });
    await fin(p);
    ok('al terminar: los 15 equipos, con tipo, fabricante y puertos', (await p.$$('#filas tr[data-k]')).length === 15 && await p.evaluate(() => document.querySelector('#filas tr[data-k="192.168.1.30|44:19:B6:A0:00:30"] .c-eq').textContent.includes('Grabador')));
    ok('suena «listo» al terminar', (await p.evaluate(() => window.__sonidos)).includes('listo'));
    const pedido = (await (await fetch(SC + '/_pedidos')).json()).pedidos.pop();
    ok('pide a Ondi Scanner la red y los puertos', pedido.ruta === '/escanear' && pedido.red === '192.168.1.0/24' && pedido.puertos === true);
    // ordenar
    let L = await ips(p); ok('ordenado por IP como números (no como texto)', L.every((x, i) => !i || ipN(L[i - 1]) <= ipN(x)) && L.indexOf('192.168.1.100') > L.indexOf('192.168.1.90'), L.slice(-3).join(' '));
    await p.click('th.c-ip button'); L = await ips(p); ok('otro toque: de mayor a menor', L[0] === '192.168.1.100' && L[L.length - 1] === '192.168.0.64');
    await p.click('th.c-ms button'); const ms = await p.$$eval('#filas tr[data-k]', t => t.map(x => (x.querySelector('.c-ms').textContent.match(/[\d,]+/) || [null])[0]).map(v => v == null ? null : +v.replace(',', '.')));
    ok('por respuesta: de la más rápida a la más lenta, los que no dicen al final', ms.filter(v => v != null).every((v, i, a) => !i || a[i - 1] <= v) && ms[ms.length - 1] === null, ms.join(' '));
    await p.click('th.c-ip button'); await p.click('th.c-ip button');
    // filtrar y buscar
    await p.click('#filtros [data-filtro="camara"]'); const cams = (await p.$$('#filas tr[data-k]')).length;
    await p.click('#filtros [data-filtro="grabador"]'); const grab = await ips(p);
    ok('filtrar por tipo: 4 cámaras y 1 grabador', cams === 4 && grab.length === 1 && grab[0] === '192.168.1.30', cams + ' · ' + grab);
    await p.click('#filtros [data-filtro="todos"]');
    await p.fill('#buscar', 'epson'); const b1 = await ips(p); await p.fill('#buscar', '8291'); const b2 = await ips(p); await p.fill('#buscar', 'hikvision sin'); const b3 = await ips(p);
    ok('buscar por marca, por puerto y con dos palabras', b1.join() === '192.168.1.40' && b2.join() === '192.168.1.1' && b3.length === 0, [b1, b2, b3].map(x => x.length).join(' '));
    await p.fill('#buscar', '');
    // detalle
    await p.click('#filas tr[data-k^="192.168.1.21|"]');
    const det = await p.evaluate(() => document.querySelector('#detalle').textContent);
    ok('detalle de un equipo: avisos, serie y puertos con lo que son', /Sin activar/.test(det) && /DS-2CD1023G0E-I20240202/.test(det) && /Video RTSP/.test(det) && /Hikvision \(SDK\)/.test(det));
    await p.screenshot({ path: path.join(OUT, 'detalle-1440-claro.png') });
    await p.keyboard.press('Escape'); ok('Esc vuelve al resumen', await p.evaluate(() => /Resumen/.test(document.querySelector('#detalle h2').textContent)));
    // bajar
    await p.click('#exportar'); let [dl] = await Promise.all([p.waitForEvent('download'), p.click('#menu [data-m="csv"]')]);
    const csv = fs.readFileSync(await dl.path()); const txt = csv.toString('utf8');
    ok('CSV con BOM y «;», una fila por equipo', csv[0] === 0xEF && csv[1] === 0xBB && csv[2] === 0xBF && txt.split('\r\n').length === 16 && txt.includes('"IP";"Tipo";"Nombre"') && /"192\.168\.1\.30";"Grabador"/.test(txt), dl.suggestedFilename());
    await p.click('#exportar'); [dl] = await Promise.all([p.waitForEvent('download'), p.click('#menu [data-m="png"]')]);
    const png = fs.readFileSync(await dl.path()); fs.writeFileSync(path.join(OUT, 'tabla-bajada.png'), png);
    ok('imagen de la tabla (PNG)', png.slice(1, 4).toString() === 'PNG' && png.length > 20000, Math.round(png.length / 1024) + ' KB');
    await p.click('#exportar'); await p.click('#menu [data-m="pdf"]'); await espera(200);
    ok('PDF: abre la ventana de imprimir con el encabezado', await p.evaluate(() => window.__impreso === 1 && /Escaneo de red · 192\.168\.1\.0\/24/.test(document.querySelector('#impresion').textContent)));
    // comparar con el anterior (la misma red otro día)
    await post('/_variante', { n: 2 }); await espera(1100); // otra fecha
    await p.click('#escanear'); await espera(300); await fin(p);
    const cmp = await p.evaluate(() => { const c = (f) => { const b = document.querySelector(`#filtros [data-filtro="${f}"] .n`); return b ? +b.textContent || 0 : -1; }; return { nuevo: c('nuevo'), falta: c('falta'), ip: c('ip'), est: document.querySelector('#comp').textContent }; });
    ok('compara con el escaneo anterior: 1 nuevo, 1 que ya no responde y 1 que cambió de IP', cmp.nuevo === 1 && cmp.falta === 1 && cmp.ip === 1 && /Comparado/.test(cmp.est), JSON.stringify(cmp));
    const fila = k => p.evaluate(k => { const t = document.querySelector(`#filas tr[data-k^="${k}"]`); return t ? t.textContent.replace(/\s+/g, ' ') : ''; }, k);
    ok('las filas lo dicen: «Nuevo», «No responde» y «Cambió de IP» con la IP de antes', /Nuevo/.test(await fila('192.168.1.23|')) && /No responde/.test(await fila('192.168.1.70|')) && /antes 192\.168\.1\.22/.test(await fila('192.168.1.25|')));
    await p.click('#filtros [data-filtro="falta"]'); ok('filtro «Ya no responden»', (await ips(p)).join() === '192.168.1.70'); await p.click('#filtros [data-filtro="todos"]');
    await p.screenshot({ path: path.join(OUT, 'comparado-1440-claro.png') });
    // lo recuerda al volver a abrir
    await p.reload(); await p.waitForSelector('#filas tr[data-k]');
    ok('al volver a abrir muestra el último escaneo guardado, comparado', await p.evaluate(() => window.OndiEscaneo.S.res.origen === 'guardado' && !!window.OndiEscaneo.S.res.comp && document.querySelectorAll('#filas tr[data-k]').length === 16));
    // cortar
    await p.waitForFunction(() => document.querySelector('#scannerPunto').classList.contains('ok')); await sonidos(p);
    const histAntes = await p.evaluate(() => localStorage.getItem('ondi.escaneo.hist'));
    await post('/_lento', { ms: 8000 }); await p.click('#escanear'); await espera(1500); await p.click('#escanear');
    await p.waitForFunction(() => !window.OndiEscaneo.S.corre, null, { timeout: 5000 });
    ok('cortar: para enseguida, muestra lo que alcanzó a responder y no lo guarda', await p.evaluate(h => window.OndiEscaneo.S.res.origen === 'cortado' && localStorage.getItem('ondi.escaneo.hist') === h && /sin terminar/i.test(document.querySelector('#comp').textContent), histAntes) && (await p.evaluate(() => window.__sonidos)).includes('saca'));
    await post('/_lento', { ms: 1400 });
    // traer el último de la ventana de Ondi Scanner
    await post('/_ultimo'); await p.click('#traer'); await p.waitForFunction(() => window.OndiEscaneo.S.res.origen === 'traido');
    ok('«Traer de Ondi Scanner»: el último escaneo de su ventana, con su lugar', await p.evaluate(() => { const r = window.OndiEscaneo.S.res; return r.n === 9 && r.lugar === 'Depósito de prueba' && /Depósito de prueba/.test(document.querySelector('#info').textContent); }));
    if (HERR !== 'herr') { // 1.6: lo leído de los switches viaja con «Traer»
      ok('«Traer» con switches: filtro por VLAN, la boca en la fila y el frente del switch en el resumen', await p.evaluate(() => !!document.querySelector('#filtros [data-filtro="vlan:20"]') && /VLAN 20/.test(document.querySelector('#filas').textContent) && !!document.querySelector('#detalle .frente svg.ov-sw')));
      await p.click('#filtros [data-filtro="vlan:20"]'); await p.waitForTimeout(150);
      ok('filtro VLAN 20: solo sus equipos', await p.evaluate(() => document.querySelectorAll('#filas tr').length === 3));
      await p.click('#filas tr'); await p.waitForTimeout(150);
      ok('detalle: el dibujo del equipo y dónde está enchufado', await p.evaluate(() => !!document.querySelector('#detalle .det-cab .fig svg') && /Dónde está enchufado/.test(document.querySelector('#detalle').textContent) && /SW-PRUEBA/.test(document.querySelector('#detalle').textContent)));
      await p.screenshot({ path: path.join(OUT, 'traer-vlan-1440.png') });
      await p.click('#filtros [data-filtro="todos"]'); await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
    ok('uno traído más viejo no pisa el último guardado', await p.evaluate(() => { const h = JSON.parse(localStorage.getItem('ondi.escaneo.hist')).redes['192.168.1.0/24']; return h.actual.equipos.length === 15; }));
    // red mal escrita
    await p.fill('#red', '192.168.1.0/16'); await p.click('#escanear');
    ok('red muy grande: avisa sin escanear', await p.evaluate(() => document.querySelector('#campoRed').classList.contains('mal') && /muy grande/.test(document.querySelector('.toast').textContent)));
    await p.fill('#red', '192.168.1.0/24');
    // capturas de los resultados: tres anchos, claro y oscuro
    await post('/_variante', { n: 2 }); await p.click('#escanear'); await espera(300); await fin(p);
    for (const tema of ['light', 'dark']) {
      await p.emulateMedia({ colorScheme: tema }); await p.evaluate(t => { document.documentElement.setAttribute('data-theme', t); }, tema);
      const n = tema === 'light' ? 'claro' : 'oscuro';
      await p.setViewportSize({ width: 1440, height: 900 }); await p.click('#filas tr[data-k^="192.168.1.20|"]'); await espera(250); await p.screenshot({ path: path.join(OUT, `resultados-1440-${n}.png`) });
      await p.keyboard.press('Escape');
      await p.setViewportSize({ width: 1024, height: 768 }); await espera(250); await p.screenshot({ path: path.join(OUT, `resultados-1024-${n}.png`) });
      await p.click('#filas tr[data-k^="192.168.1.30|"]'); await espera(350); await p.screenshot({ path: path.join(OUT, `detalle-1024-${n}.png`) }); await p.keyboard.press('Escape'); await espera(300);
      await p.setViewportSize({ width: 390, height: 844 }); await espera(250); await p.screenshot({ path: path.join(OUT, `resultados-390-${n}.png`) });
      await p.click('#filas tr[data-k^="192.168.1.21|"]'); await espera(350); await p.screenshot({ path: path.join(OUT, `detalle-390-${n}.png`) }); await p.keyboard.press('Escape'); await espera(300);
    }
    const anchoOk = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth); ok('en el celular no se sale de costado', anchoOk);
    await ctx.close();
    // la pantalla vacía en el celular, oscuro
    { const c = await contexto(b, { viewport: { width: 390, height: 844 }, colorScheme: 'dark' }), q = await c.newPage(); vigilar(q, 'web-cel');
      await q.goto(URL0 + `/ondi/${HERR}/escaneo/`); await q.waitForSelector('#vacio .cajas input'); await q.screenshot({ path: path.join(OUT, 'vacio-390-oscuro.png') });
      await q.setViewportSize({ width: 1024, height: 768 }); await q.screenshot({ path: path.join(OUT, 'vacio-1024-oscuro.png') }); await c.close(); }

    /* ====================== B) adentro del programa ====================== */
    { await post('/_variante', { n: 1 }); await post('/_ultimo');
      const c = await contexto(b), q = await c.newPage(); vigilar(q, 'programa'); await q.addInitScript(k => { window.__ondiUI = k; }, UI);
      let ventanas = 0; c.on('page', () => ventanas++);
      await q.goto(SC + `/ondi/${HERR}/escaneo/`); await q.waitForFunction(() => document.querySelector('#scannerPunto').classList.contains('ok'), null, { timeout: 8000 });
      ok('adentro del programa: conectado sin código, sin «Usala sin internet»', await q.evaluate(() => window.OndiPuente.modo === 'escritorio' && !document.querySelector('.cajas') && document.querySelector('#bajarApp').hidden && document.querySelector('#red').value === '192.168.1.0/24'));
      await q.click('#vacio [data-a="escanear"]'); await fin(q);
      const ped = (await (await fetch(SC + '/_pedidos')).json());
      ok('escanea por /api/escanear', ped.pedidos.pop().ruta === '/api/escanear' && (await q.$$('#filas tr[data-k]')).length === 15);
      await q.click('#filas tr[data-k^="192.168.1.1|"] [data-a="abrir"]'); await espera(400);
      const ab = (await (await fetch(SC + '/_pedidos')).json()).abiertos.pop();
      ok('«Abrir» le pide al programa que abra la página (no abre otra ventana acá)', ab && ab.que === 'web' && ab.ip === '192.168.1.1' && ab.puerto === 80 && ventanas === 0, JSON.stringify(ab));
      await post('/_ultimo'); await q.click('#traer'); await q.waitForFunction(() => window.OndiEscaneo.S.res.origen === 'traido');
      ok('trae el último de la ventana por /api/ultimo', await q.evaluate(() => window.OndiEscaneo.S.res.lugar === 'Depósito de prueba'));
      await q.screenshot({ path: path.join(OUT, 'programa-1440-claro.png') });
      await c.close(); }

    /* ====================== C) adentro de Ondi web (?en=ondi) ====================== */
    { const c = await contexto(b), q = await c.newPage(); vigilar(q, 'ondi'); await q.addInitScript(() => { try { localStorage.setItem('ondi.tec.cod', '123456'); } catch (e) {} });
      await q.goto(URL0 + '/servidor/pruebas/herr/escaneo/padre.html' + (HERR !== 'herr' ? '?herr=' + HERR : ''));
      await q.waitForFunction(() => window.recibidos.some(m => m.ondi === 'listo' && m.tipo === 'escaneo'), null, { timeout: 8000 });
      ok('avisa al padre que está lista ({ondi:«listo», tipo:«escaneo»})', true);
      const f = q.frame({ url: new RegExp(`/ondi/${HERR}/escaneo/`) });
      await f.waitForFunction(() => document.querySelector('#scannerPunto').classList.contains('ok'), null, { timeout: 8000 });
      ok('sin marca propia, sin interruptor y sin «Usala sin internet»; tema de ?tema=oscuro', await f.evaluate(() => getComputedStyle(document.querySelector('.marca')).display === 'none' && getComputedStyle(document.querySelector('.temas')).display === 'none' && document.querySelector('#bajarApp').hidden && document.documentElement.getAttribute('data-theme') === 'dark'));
      await q.evaluate(() => document.getElementById('h').contentWindow.postMessage({ tema: 'claro' }, location.origin)); await espera(100);
      ok('cambia el tema cuando Ondi lo pide', await f.evaluate(() => document.documentElement.getAttribute('data-theme') === 'light'));
      await q.evaluate(() => document.getElementById('h').contentWindow.postMessage({ tema: 'oscuro' }, location.origin));
      await f.click('#vacio [data-a="escanear"]'); await fin(f); await sonidos(f);
      await f.click('#filas tr[data-k^="192.168.1.20|"] [data-a="sumar"]');
      await f.waitForFunction(() => /Agregado/.test(document.querySelector('#filas tr[data-k^="192.168.1.20|"] .c-acc').textContent));
      const s1 = await q.evaluate(() => window.recibidos.filter(m => m.ondi === 'sumar'));
      const e1 = s1[0] && s1[0].equipos[0];
      ok('«Agregar» manda el equipo al padre y queda «Agregado»', s1.length === 1 && s1[0].equipos.length === 1 && e1.ip === '192.168.1.20' && e1.mac === '44:19:B6:A0:00:20' && e1.fab === 'Hikvision' && e1.tipo === 'camara' && e1.modelo === 'DS-2CD2143G2-I' && e1.serie && e1.puertos.join() === '80,443,554,8000' && 'nombre' in e1 && 'web' in e1, JSON.stringify(e1));
      ok('suena «equipo» al agregar', (await f.evaluate(() => window.__sonidos)).includes('equipo'));
      await q.evaluate(() => { window.respuesta = 'error'; }); await f.click('#filas tr[data-k^="192.168.1.21|"] [data-a="sumar"]');
      await f.waitForFunction(() => /No hay un cliente elegido/.test((document.querySelector('.toast') || {}).textContent || ''));
      ok('si Ondi contesta error, lo muestra y deja probar de nuevo', await f.evaluate(() => !!document.querySelector('#filas tr[data-k^="192.168.1.21|"] [data-a="sumar"]')));
      await f.evaluate(() => window.postMessage({ ondi: 'sumado', ips: ['192.168.1.1'], cliente: 'Intruso' }, location.origin)); await espera(150);
      ok('no hace caso a mensajes que no vienen del padre', await f.evaluate(() => !window.OndiEscaneo.S.agregados.has('192.168.1.1')));
      await q.evaluate(() => { window.respuesta = 'sumado'; }); await f.click('#sumarTodos');
      await f.waitForFunction(n => window.OndiEscaneo.S.agregados.size >= n, HERR === 'herr' ? 14 : 13);
      const s2 = await q.evaluate(() => window.recibidos.filter(m => m.ondi === 'sumar').pop().equipos.map(e => e.ip));
      ok('«Agregar todos» manda los que faltan (sin esta compu, ni los ya agregados, ni los celulares desde la 1.7.2)', s2.length === (HERR === 'herr' ? 13 : 12) && !s2.includes('192.168.1.50') && !s2.includes('192.168.1.20') && (HERR === 'herr' || !s2.includes('192.168.1.70')), s2.length + ' equipos');
      await q.screenshot({ path: path.join(OUT, 'ondi-1440-oscuro.png') });
      if (HERR !== 'herr') { // «Armar los racks» (22/12): lo leído de los switches viaja a la documentación
        await post('/_ultimo'); await f.click('#traer'); await f.waitForFunction(() => window.OndiEscaneo.S.res.origen === 'traido'); await f.click('#detalle [data-a="racks"]'); await espera(150); const m = await q.evaluate(() => window.recibidos.filter(m => m.ondi === 'racks').pop());
        if (process.env.RACKS) fs.writeFileSync(process.env.RACKS, JSON.stringify(m || null));
        ok('«Armar los racks en Ondi» manda los switches con sus bocas y los equipos', !!m && m.topo.equipos.some(d => d.rol === 'switch' && d.puertos.length > 4) && m.equipos.length > 4 && !m.equipos.some(e => e.ip === '192.168.1.50')); }
      await q.setViewportSize({ width: 390, height: 844 }); await espera(300); await q.screenshot({ path: path.join(OUT, 'ondi-390-oscuro.png') });
      await c.close(); }

    ok('sin errores en la página', !errs.length, errs.slice(0, 4).join(' | '));
    ok('sin pedidos a otros servidores (anda sin internet)', !afuera.length, afuera.slice(0, 3).join(' | '));
  } catch (e) { console.error(e); R.push(false); }
  await b.close(); web.close(); if (sc) await sc.cerrar();
  console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan · capturas en ' + OUT); process.exit(R.every(x => x) ? 0 : 1);
})();
