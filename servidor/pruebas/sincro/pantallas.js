#!/usr/bin/env node
// Sincronía en las betas, con bases simuladas (datos inventados; no toca la base de verdad): «Tus apps» en Olumi y en Ondi, el ticket que abrió
// Ondi en Olumi (equipos, «Ver en la maqueta», «Cerrar ticket» que lo hace una persona), el número de ticket desde la base, el ticket automático en
// Ajustes de Ondi (prendido, ajustes, historial, «Falta activar») y el enlace que abre la maqueta parada en el equipo. Dice «bien» o «FALLA» y guarda capturas.
// Uso, desde la raíz del repo (necesita Playwright con Chromium):  [ANCHOS=1440,820,390] [TEMAS=light,dark] [CAP=carpeta] node servidor/pruebas/sincro/pantallas.js
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = +(process.env.PUERTO || 8795), BASE = `http://127.0.0.1:${PUERTO}`;
const ANCHOS = (process.env.ANCHOS || '1440,820,390').split(',').map(Number), TEMAS = (process.env.TEMAS || 'light,dark').split(','), CAP = process.env.CAP || '';
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
// lo que agrega esta prueba a las bases simuladas: las funciones de sincro-1912.sql (o que falten, con ?falta=1) y los tickets que abrió Ondi
const SINCRO = `;(function () {
  const falta = /[?&]falta=1/.test(location.search), N = Date.now(), iso = m => new Date(N - m * 60000).toISOString(), hm = m => new Date(N - m * 60000).toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  window.__llamadas = [];
  const orig = supabase.createClient;
  supabase.createClient = function () { const c = orig.apply(this, arguments), rpc = c.rpc.bind(c), R = x => { const p = Promise.resolve(x); p.range = () => p; return p; }, F = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } };
    c.rpc = (n, a) => { window.__llamadas.push([n, a]);
      if (n === 'ut_mis_apps') return R(falta ? F : { data: [{ org: window.__ORG, nombre: 'Instalaciones Demo', rol: 'owner', olumi: true, ondi: true, kliva: false }], error: null });
      if (n === 'ut_ticket_numero') return R(falta ? F : { data: 'T-0501', error: null });
      if (n === 'ondi_mis_empresas' && window.__ORG === 'org-demo') return R({ data: [{ org_id: 'org-demo', name: 'Instalaciones Demo', role: 'owner', plan: 'pro', activo: true }], error: null });
      if (n === 'ut_sincro_ver') return R(falta ? F : { data: window.__SX, error: null });
      if (n === 'ut_sincro_guardar') { window.__SX = { ...window.__SX, activa: a.activa, recetas: { 'ondi.caido>olumi.ticket': { ...window.__SX.recetas['ondi.caido>olumi.ticket'], ...a.ajustes } } }; return R({ data: window.__SX, error: null }); }
      return rpc(n, a); };
    return c; };
  window.__SX = { activa: true, frenada: false, puede: true, recetas: { 'ondi.caido>olumi.ticket': { on: true, min: 60, corte: 5, tope: 10 } }, historial: [
    { id: 9, tipo: 'ondi.equipo.volvio', lugar: 's1', equipo: 'Cámara depósito', creado: iso(10), hecho: iso(10), estado: 'hecho', resultado: { accion: 'anotado', numero: 'TK-106' } },
    { id: 8, tipo: 'ondi.equipo.caido', lugar: 's2', equipo: 'Cámara 1', creado: iso(70), hecho: iso(5), estado: 'hecho', resultado: { accion: 'corte', numero: 'TK-107', equipos: 8 } },
    { id: 7, tipo: 'ondi.equipo.caido', lugar: 's1', equipo: 'Cámara depósito', creado: iso(80), hecho: iso(20), estado: 'hecho', resultado: { accion: 'ticket', numero: 'TK-106' } },
    { id: 6, tipo: 'ondi.equipo.caido', lugar: 's1', equipo: 'Cámara portón', creado: iso(130), hecho: iso(100), estado: 'ignorado', resultado: { motivo: 'volvió solo a las ' + hm(100) + ', a los 30 min: no hizo falta ticket' } }] };
  if (window.__fake && !window.__fake.get('tickets', 't-ondi1')) {   // Olumi: los dos tickets que abrió Ondi
    const eq = (i, n, ip, desde, volvio) => ({ alerta: 40 + i, site: i ? 's2' : 's1', uid: 'unifi:' + (i ? 'bb0' + i : 'aa02'), nombre: n, ip, modelo: 'IPC-2431', desde: iso(desde), ...(volvio != null ? { volvio: iso(volvio), min: desde - volvio } : {}) });
    const D = window.__fake.docs();
    D.push({ org_id: 'org-demo', col: 'tickets', id: 't-ondi1', data: { numero: 'TK-106', titulo: 'Equipo caído: Cámara depósito · Parque Norte', clienteId: 'c1', tipo: 'reclamo', estado: 'nuevo', origen: 'Ondi', obra: 'Ruta 1 km 24', creado: N - 20 * 60000, actualizado: N - 10 * 60000,
      descripcion: 'Alerta de Ondi: Cámara depósito (IPC-2431) · IP 10.0.0.8 · caído desde ' + hm(80) + '\\n\\nLo abrió Ondi solo, porque seguía caído. Al cliente no se le avisó nada.\\n\\nOndi · Cámara depósito: volvió ' + hm(10) + ', estuvo caído 70 min. Ya anda todo: se puede cerrar el ticket.',
      ondi: { auto: true, tipo: 'equipo', org: 'org-demo', site: 's1', equipos: [eq(0, 'Cámara depósito', '10.0.0.8', 80, 10)], volvieron: [{ alerta: 40, equipo: 'Cámara depósito', hora: hm(10), min: 70 }], proponerCierre: true } } });
    D.push({ org_id: 'org-demo', col: 'tickets', id: 't-ondi2', data: { numero: 'TK-107', titulo: 'Corte general en Depósito Cerro: 8 equipos', clienteId: 'c4', tipo: 'emergencia', estado: 'nuevo', origen: 'Ondi', obra: 'Camino Cibils 5000', creado: N - 5 * 60000, actualizado: N - 5 * 60000,
      descripcion: 'Ondi vio caer 8 equipos de Depósito Cerro a la vez (puede ser un corte de luz o de enlace).',
      ondi: { auto: true, tipo: 'corte', org: 'org-demo', site: 's2', equipos: [1, 2, 3, 4, 5, 6, 7, 8].map(i => eq(i, 'Cámara ' + i, '10.0.1.' + i, 65, i <= 2 ? 3 : null)), volvieron: [], proponerCierre: false } } });
  }
  window.__ORG = window.__fake ? 'org-demo' : 'o-demo';
})();`;
const FAKE_OLUMI = leer('servidor/pruebas/idiomas/base-simulada.js') + '\n' + leer('servidor/pruebas/seguridad/cuentas-falsas.js') + SINCRO;
const FAKE_ONDI = leer('servidor/pruebas/seguridad/ondi-base.js') + '\n' + leer('servidor/pruebas/seguridad/cuentas-falsas.js') + SINCRO;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.ktx2': 'application/octet-stream', '.hdr': 'application/octet-stream' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; f = path.join(RAIZ, path.normalize(f));
  if (!f.startsWith(RAIZ)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let malas = 0; const ok = (c, t) => { console.log((c ? 'bien   ' : 'FALLA  ') + t); if (!c) malas++; };

(async () => {
  await new Promise(r => srv.listen(PUERTO, '127.0.0.1', r)); const br = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  if (CAP) fs.mkdirSync(CAP, { recursive: true });
  for (const w of ANCHOS) for (const tema of TEMAS) {
    console.log(`\n== ${w} px · ${tema}`);
    const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : w < 1000 ? 1180 : 900 }, colorScheme: tema, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 900 });
    await ctx.route('**/*', r => { const u = r.request().url();
      if (/olumi\/beta\/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE_OLUMI, contentType: 'application/javascript' });
      if (/olumi\/app\/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE_ONDI, contentType: 'application/javascript' });   // Ondi beta usa la librería de olumi/app
      if (/\/olumi\/beta\/(index\.html)?(\?.*)?$/.test(u)) return r.fulfill({ body: leer('olumi/beta/index.html').replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();'), contentType: 'text/html' });
      if (/\/ondi\/beta\/(index\.html)?(\?.*)?$/.test(u)) return r.fulfill({ body: leer('ondi/beta/index.html').replace(/\nboot\(\)\.catch\(bootCae\);/, '\nwindow.__T=s=>eval(s);boot().catch(bootCae);'), contentType: 'text/html' });
      if (!u.startsWith(BASE + '/') && !/^data:|^blob:/.test(u)) return r.abort(); return r.continue(); });
    await ctx.addInitScript(() => { try { if (location.pathname.includes('/ondi/beta/')) sessionStorage.setItem('ctx0', localStorage.getItem('ondi.ctx') || ''); } catch (e) {} });
    const p = await ctx.newPage(), err = [];
    p.on('pageerror', e => { err.push('error: ' + e.message); if (process.env.DEPURAR) console.log('PAGEERR', e.stack); }); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|WebGL|GPU stall/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
    const T = s => p.evaluate(s => window.__T(s), s), texto = s => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', s);
    const sufijo = `${w}-${tema === 'dark' ? 'noche' : 'dia'}`;
    const foto = async (n) => { if (CAP) await p.screenshot({ path: path.join(CAP, `${n}-${sufijo}.png`) }); };
    const costado = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const menu = async () => { await p.locator('[data-utapps]:visible').first().click(); await p.waitForSelector('.uta-m.uta-ya'); await p.waitForFunction(() => !document.querySelector('.uta-m .uta-carga'), null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(250); };
    const filasMenu = () => p.$$eval('.uta-m .uta-o', l => l.map(x => x.dataset.uta + ':' + x.querySelector('.uta-x').innerText.trim()));

    // ---------- Olumi beta ----------
    const olumi = async (q = '') => { await p.goto(`${BASE}/olumi/beta/?t=${Date.now()}${q}`); await p.waitForFunction(() => window.__T && window.__T('mode') === 'live', null, { timeout: 20000 }); await p.waitForTimeout(800); };
    await p.goto(`${BASE}/olumi/beta/`); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('crm.view', 'tickets'); }); await olumi();
    ok(w > 600 ? await p.isVisible('#topApps[data-utapps]') : await p.isVisible('.top .mbrand[data-utapps]') && !(await p.isVisible('#topApps')), w > 600 ? 'Olumi: el botón «Tus apps» está arriba' : 'Olumi en el teléfono: el logo de arriba abre «Tus apps» (no entra otro botón sin cortar el título)');
    if (w <= 600) ok(!(await p.$eval('#topTitle', e => e.scrollWidth > e.clientWidth + 1).catch(() => true)), 'Olumi en el teléfono: el título de arriba entra entero');
    await menu();
    ok(JSON.stringify(await filasMenu()) === JSON.stringify(['olumi:Estás acá', 'ondi:Abrir', 'kliva:Probar']), 'Olumi: Tus apps muestra Olumi (estás acá), Ondi (abrir) y Kliva (probar)');
    const r1 = await p.$eval('.uta-m', m => { const r = m.getBoundingClientRect(); return [r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, r.width]; });
    ok(r1[0], `Olumi: el menú entra entero en la pantalla (${Math.round(r1[1])} px)`); await foto('olumi-tus-apps');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(!(await p.$('.uta-m.uta-ya')), 'Olumi: Esc cierra el menú');
    await T("openSheet('tk','t-ondi1')"); await p.waitForSelector('#sheet .rel h3'); await p.waitForTimeout(400);
    const sec = await p.evaluate(() => [...document.querySelectorAll('#sheet .rel')].find(x => /Desde Ondi/.test(x.innerText)));
    ok(!!sec, 'Olumi: el ticket que abrió Ondi tiene su sección «Desde Ondi»');
    const ondiTxt = await p.evaluate(() => [...document.querySelectorAll('#sheet .rel')].map(x => x.innerText).find(t => /Desde Ondi/.test(t)) || '');
    ok(/Abierto solo/.test(ondiTxt) && /Cámara depósito/.test(ondiTxt) && /10\.0\.0\.8/.test(ondiTxt) && /Volvió [0-2]\d:[0-5]\d · estuvo caído 70 min/.test(ondiTxt), 'Olumi: equipo, IP y «Volvió HH:MM · estuvo caído 70 min»');
    const href = await p.$eval('#sheet a[href*="ondi/beta"]', a => a.getAttribute('href')).catch(() => '');
    ok(href === '../../ondi/beta/?org=org-demo&cliente=s1&equipo=unifi%3Aaa02', '«Ver en la maqueta» abre Ondi beta en la empresa, el cliente y el equipo: ' + href);
    ok(/Volvió todo a andar solo/.test(ondiTxt) && /Cerrar ticket/.test(ondiTxt), 'Olumi: propone cerrarlo, con «Cerrar ticket» y «Dejar abierto»');
    await p.evaluate(() => { const s = [...document.querySelectorAll('#sheet .rel')].find(x => /Desde Ondi/.test(x.innerText)); s && s.scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(200); await foto('olumi-ticket-ondi');
    ok(!(await costado()), 'Olumi: sin scroll de costado con el ticket abierto');
    await p.click('#sheet [data-act="tkondi:cerrar"]'); await p.waitForTimeout(600);
    const cerrado = await p.evaluate(() => window.__fake.get('tickets', 't-ondi1'));
    ok(cerrado.estado === 'resuelto' && cerrado.ondi.proponerCierre === false && !!cerrado.resueltoEn, 'Olumi: «Cerrar ticket» lo cierra (lo hizo una persona) y ya no lo propone');
    await T("openSheet('tk','t-ondi2')"); await p.waitForTimeout(500);
    const corte = await p.evaluate(() => [...document.querySelectorAll('#sheet .rel')].map(x => x.innerText).find(t => /Desde Ondi/.test(t)) || '');
    ok(/Corte general/.test(corte) && (corte.match(/Ver en la maqueta/g) || []).length === 8 && !/Cerrar ticket/.test(corte), 'Olumi: el corte general lista los 8 equipos y no propone cerrar mientras falten');
    await p.evaluate(() => { const s = [...document.querySelectorAll('#sheet .rel')].find(x => /Desde Ondi/.test(x.innerText)); s && s.scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(200); await foto('olumi-ticket-corte');
    await T("closeSheet&&closeSheet()").catch(() => {});
    // número de ticket desde la base (y el de siempre si falta el SQL)
    const num = await T("(async()=>{SH={type:'tk',id:null};return await tkNumero()})()"); ok(num === 'T-0501', 'Olumi: un ticket nuevo pide su número a la base (sin repetir): ' + num);
    // menú: ir a Ondi en la misma empresa
    await menu(); await Promise.all([p.waitForURL(/\/ondi\/beta\//, { timeout: 15000 }), p.click('.uta-m a[data-uta=ondi]')]);
    ok(await p.evaluate(() => sessionStorage.getItem('ctx0')) === 'org:org-demo', 'Olumi → Ondi: abre Ondi en la misma empresa, sin volver a entrar');

    // ---------- Olumi sin sincro-1912.sql ----------
    await olumi('&falta=1'); await menu();
    ok(JSON.stringify(await filasMenu()) === JSON.stringify(['olumi:Estás acá', 'ondi:Abrir', 'kliva:Probar']) && /Falta activar/.test(await texto('.uta-m')), 'Olumi sin el SQL: igual sabe que tiene Ondi (ondi_mis_empresas) y dice «Falta activar»');
    await p.keyboard.press('Escape');
    const num2 = await T("(async()=>{TKNUM=null;return await tkNumero()})()"); ok(/^TK?-\d{4}$/.test(num2) && num2 !== 'T-0501', 'Olumi sin el SQL: el número de siempre (' + num2 + ')');

    // ---------- Ondi beta ----------
    const ondi = async (q = "") => { await p.goto(`${BASE}/ondi/beta/${q}`); await p.waitForFunction(() => window.__T && window.__T("S.auth") === null && window.__T("!!S.ctx"), null, { timeout: 20000 }).catch(async e => { console.log(await p.evaluate(() => [window.__T && window.__T("S.auth"), window.__T && JSON.stringify(window.__T("S.ctx")), document.body.innerText.slice(0, 300)])); throw e; }); await p.waitForTimeout(800); };
    await p.evaluate(() => { localStorage.removeItem('ondi.ctx'); localStorage.setItem('ondi.hilo', '0'); localStorage.setItem('fake.ondi', JSON.stringify({ ondi_sites: [{ org_id: 'o-demo', id: 's1', name: 'Parque Norte', data: { base: 'vacia' } }],
      ondi_maquetas: [{ org_id: 'o-demo', site_id: 's1', data: { v: 1, motor: 1, escena: { nombre: 'Parque Norte', piezas: [{ id: 'p1', t: 'camara', x: 4, z: 3, uid: 'unifi:aa02', nombre: 'Cámara depósito' }] } } }] })); });
    await ondi();
    const sel = w < 900 ? '.mtop [data-utapps]' : '.topb [data-utapps]';
    ok(!!(await p.$(sel)), `Ondi: el botón «Tus apps» está arriba (${w < 900 ? 'en la barra del teléfono' : 'en la barra de arriba'})`);
    await p.click(sel); await p.waitForSelector('.uta-m.uta-ya'); await p.waitForTimeout(500);
    ok(JSON.stringify(await filasMenu()) === JSON.stringify(['olumi:Abrir', 'ondi:Estás acá', 'kliva:Probar']), 'Ondi: Tus apps muestra Olumi (abrir), Ondi (estás acá) y Kliva (probar)');
    await foto('ondi-tus-apps'); await p.keyboard.press('Escape');
    await T("S.view='ajustes';S.atab='avisos';S.site=null;render()"); await p.waitForFunction(() => /Ticket automático en Olumi/.test(document.body.innerText) && !!document.querySelector('#sx_min'), null, { timeout: 8000 }).catch(() => {});
    ok(await p.$eval('#sx_on', e => e.checked).catch(() => false) && await p.$eval('#sx_min', e => e.value).catch(() => '') === '60', 'Ondi › Ajustes › Avisos: el ticket automático, prendido, a la hora de caído (60 min de fábrica)');
    ok(/Abrió el ticket TK-106/.test(await texto('.sx-l')) && /Corte general: ticket TK-107/.test(await texto('.sx-l')) && /Volvió solo a las/.test(await texto('.sx-l')), 'Ondi: «Lo último que hizo» con el ticket, el corte y la que volvió antes');
    await p.evaluate(() => document.getElementById('sx_on').closest('.card').scrollIntoView({ block: 'start' })); await p.waitForTimeout(250); await foto('ondi-ajustes-ticket');
    await p.evaluate(() => { for (const [id, v] of [['sx_min', '120'], ['sx_tope', '20']]) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } });   // Ondi tapa los <select> con su propio elegidor if (process.env.DEPURAR) console.log('   botones:', await p.$$eval('form[data-do-f=sincro] [type=submit]', l => l.map(b => b.outerHTML)));
    await p.click('form[data-do-f=sincro] [type=submit]'); await p.waitForTimeout(500);
    const g = await p.evaluate(() => window.__llamadas.filter(x => x[0] === 'ut_sincro_guardar').pop());
    if (!g) console.log('   (llamadas: ' + JSON.stringify(await p.evaluate(() => window.__llamadas.map(x => x[0]).slice(-8))) + ' · ' + (await texto('#toast')).slice(0, 120) + ')');
    ok(g && g[1].activa === true && g[1].ajustes.min === 120 && g[1].ajustes.tope === 20 && g[1].ajustes.corte === 5 && g[1].receta === 'ondi.caido>olumi.ticket', 'Ondi: Guardar manda 2 horas y 20 por hora a la base (ut_sincro_guardar)');
    ok(!(await costado()), 'Ondi: sin scroll de costado en Ajustes');
    await p.evaluate(() => localStorage.setItem('fake.user', 'u-tec')); await ondi(); await T("S.view='ajustes';S.atab='avisos';S.site=null;S.sincro=null;window.__SX.puede=false;render()"); await p.waitForTimeout(700);
    ok(await p.$eval('#sx_on', e => e.disabled).catch(() => false) && /Lo cambia el dueño o un administrador/.test(await texto('.sx-f')), 'Ondi: un técnico lo ve pero no lo cambia');
    await p.evaluate(() => localStorage.setItem('fake.user', 'u-owner'));
    await ondi('?falta=1'); await T("S.view='ajustes';S.atab='avisos';S.site=null;render()"); await p.waitForTimeout(800);
    ok(/Falta activar/.test(await p.evaluate(() => document.body.innerText)) && !(await p.$('#sx_on')), 'Ondi sin el SQL: dice «Falta activar» y no muestra controles que no andan');
    await p.evaluate(() => document.querySelector('.sx-falta') && document.querySelector('.sx-falta').closest('.card').scrollIntoView({ block: 'start' })); await p.waitForTimeout(200); await foto('ondi-ajustes-falta');
    // el enlace del ticket: abre el cliente con la maqueta parada en el equipo
    await ondi('?org=o-demo&cliente=s1&equipo=unifi%3Aaa02');
    const st = await T("[S.view,S.site&&S.site.id,S.tab,location.search]");
    ok(st[0] === 'site' && st[1] === 's1' && st[2] === 'maqueta' && st[3] === '', 'Ondi: el enlace abre el cliente en la maqueta (y saca los datos de la dirección): ' + JSON.stringify(st));
    const vio = await p.waitForFunction(() => /Este es el equipo del ticket|todavía no está ubicado/.test(document.body.innerText), null, { timeout: 45000 }).then(() => p.evaluate(() => document.body.innerText.match(/Este es el equipo del ticket|todavía no está ubicado[^\n]*/)[0])).catch(() => '');
    ok(/Este es el equipo del ticket/.test(vio), 'Ondi: la maqueta va hasta el equipo y lo elige (' + (vio || 'la maqueta no cargó a tiempo') + ')');
    await p.waitForTimeout(1500); await foto('ondi-maqueta-equipo');
    ok(!err.length, 'sin errores en la consola' + (err.length ? ': ' + err.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(malas ? `\n${malas} FALLAS` : '\nTODO BIEN'); process.exit(malas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
