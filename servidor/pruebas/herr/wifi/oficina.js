// Ondi Wifi usada como la usa un técnico: arma una oficina de 3 ambientes desde un PDF (escala con la cota, la
// fachada como habitación, los tabiques seguidos con el imán, puertas, zonas), cambia materiales de varias paredes a la
// vez, arma un requisito propio, pone dos APs y la camina con el Ondi Scanner de mentira. Revisa la guía de primeros
// pasos, que no se dupliquen paredes, el largo exacto escrito, los sonidos y que no se pida nada afuera.
// Uso: node servidor/pruebas/herr/wifi/oficina.js [carpeta para las capturas]
const H = require('./donde.js');
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const servir = require('./servir.js'), falso = require('./scanner-falso.js');
const SAL = process.argv[2] || path.join(os.tmpdir(), 'ondi-wifi-oficina'); fs.mkdirSync(SAL, { recursive: true });
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const SC = 'http://127.0.0.1:47800', post = (p, d) => fetch(SC + p, { method: 'POST', body: JSON.stringify(d) }).then(r => r.json());
(async () => {
  // el plano: 14 × 8 m a 60 px por metro, con margen de 80 px y una cota de 14,00 m abajo (como un plano de arquitecto)
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ondi-wifi-oficina-')), pdf = path.join(T, 'oficina.pdf');
  execFileSync('python3', ['-I', '-c', `
from PIL import Image, ImageDraw
k, m = 60, 80
im = Image.new('RGB', (14 * k + 2 * m, 8 * k + 2 * m + 60), 'white'); d = ImageDraw.Draw(im)
P = lambda x, y: (m + x * k, m + y * k)
d.rectangle([*P(0, 0), *P(14, 8)], outline='black', width=10)
d.line([*P(6, 0), *P(6, 8)], fill='black', width=6); d.line([*P(6, 4), *P(14, 4)], fill='black', width=4)
for (x, y, t) in [(1.5, 3.8, 'RECEPCION'), (8.5, 1.8, 'OFICINA'), (8.2, 5.8, 'SALA DE REUNIONES')]: d.text(P(x, y), t, fill='black')
y = 8 * k + m + 40; d.line([m, y, m + 14 * k, y], fill='black', width=2); d.line([m, y - 10, m, y + 10], fill='black', width=2); d.line([m + 14 * k, y - 10, m + 14 * k, y + 10], fill='black', width=2)
d.text((m + 7 * k - 20, y - 18), '14,00 m', fill='black')
im.save(${JSON.stringify(pdf)})`]);
  const web = await servir(8131), sc = await falso({ escaneo: 1500 }); const b = await chromium.launch(); const errs = [], afuera = [];
  const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
  await ctx.route(u => !/^http:\/\/127\.0\.0\.1:(8131|47800)\//.test(u.toString()), r => { afuera.push(r.request().url()); r.abort(); });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto('http://127.0.0.1:8131/ondi/' + H + '/wifi/'); await p.waitForFunction(() => window.OW && OW.E.p);
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForFunction(() => window.OW && OW.E.p);
  await p.evaluate(() => { const t = UTsonido.tocar; window.__son = []; UTsonido.tocar = (n, k) => { __son.push(n); t(n, k); }; });
  const foto = async n => { await p.screenshot({ path: path.join(SAL, n + '.png') }); };
  const caja = async () => p.locator('#cv').boundingBox();
  const aP = async (x, y) => { const c = await caja(), [px, py] = await p.evaluate(([x, y]) => OW.aPantalla(x, y), [x, y]); return [c.x + px, c.y + py]; };
  const clic = async (x, y, opc) => { const [a, c] = await aP(x, y); await p.mouse.click(a, c, opc); };
  const arrastrar = async (x0, y0, x1, y1, mod) => { const [a, c] = await aP(x0, y0), [d, e] = await aP(x1, y1); if (mod) await p.keyboard.down(mod); await p.mouse.move(a, c); await p.mouse.down(); await p.mouse.move((a + d) / 2, (c + e) / 2, { steps: 5 }); await p.mouse.move(d, e, { steps: 5 }); await p.mouse.up(); if (mod) await p.keyboard.up(mod); };
  const paso = () => p.evaluate(() => { const g = document.querySelector('#guia'); return g.hidden ? null : (g.querySelector('.guia-tit b') || g.querySelector('.guia-fin b') || {}).textContent; });
  await espera(400);
  ok('primera vez: la pantalla vacía enseña el camino (plano, escala, paredes, APs, medir)', await p.evaluate(() => !document.querySelector('#vacio').hidden && document.querySelectorAll('#vacio .camino li').length === 5));
  await foto('01-vacio');
  // ---- el plano en PDF y la escala con la cota ----
  await p.setInputFiles('#archPlano', pdf); await p.waitForFunction(() => OW.pisoActual().plano && OW.E.imgs[OW.pisoActual().plano.img] && OW.E.herr === 'escala', null, { timeout: 20000 });
  ok('subido el plano: aparece la guía en el paso 2, «Marcá la escala»', (await paso()) === 'Marcá la escala', await paso());
  await foto('02-escala');
  const k0 = await p.evaluate(() => OW.pisoActual().plano.escala * OW.pisoActual().plano.w / (14 * 60 + 160)); // metros por pixel del PNG original
  const px2m = x => x * k0; // pixel del dibujo original → metros antes de la escala
  await clic(px2m(80), px2m(8 * 60 + 80 + 40)); await clic(px2m(80 + 14 * 60), px2m(8 * 60 + 80 + 40)); await p.waitForSelector('#escalaM');
  await p.fill('#escalaM', '14'); await p.press('#escalaM', 'Enter'); await espera(400);
  const mpp = await p.evaluate(() => OW.pisoActual().plano.escala * OW.pisoActual().plano.w / (14 * 60 + 160)), o = mpp * 80; // metros por pixel del dibujo; el origen de la oficina (80 px de margen)
  const X = x => o + x, Y = y => o + y;
  ok('escala con la cota de 14 m: 60 px del dibujo por metro', Math.abs(mpp - 1 / 60) < 1e-4, (1 / mpp).toFixed(2) + ' px por metro');
  ok('la guía pasa sola a «Dibujá las paredes»', (await paso()) === 'Dibujá las paredes', await paso());
  // ---- la fachada como habitación (R), de ladrillo doble ----
  await p.click('#guia [data-a="herrPared"]'); await p.click('[data-mat="ladrillo2"]');
  await p.keyboard.press('r'); await arrastrar(X(0), Y(0), X(14), Y(8));
  const fach = await p.evaluate(() => OW.pisoActual().paredes.map(w => +Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]).toFixed(2)));
  ok('habitación: arrastrar de esquina a esquina pone las 4 paredes (14 × 8 m)', fach.length === 4 && fach.filter(l => Math.abs(l - 14) < .1).length === 2 && fach.filter(l => Math.abs(l - 8) < .1).length === 2, fach.join(', '));
  // ---- los tabiques: paredes seguidas, con el imán sobre la fachada ----
  await p.keyboard.press('r'); await p.click('[data-mat="ladrillo"]');
  await clic(X(6.08), Y(.05)); await clic(X(6.02), Y(7.96)); await p.keyboard.press('Escape');
  await clic(X(6.05), Y(4.03)); await clic(X(13.95), Y(4.06)); await p.keyboard.press('Escape');
  const tab = await p.evaluate(() => OW.pisoActual().paredes.slice(4).map(w => [w.a.map(v => +v.toFixed(3)), w.b.map(v => +v.toFixed(3))]));
  const enLinea = tab.length === 2 && Math.abs(tab[0][0][0] - tab[0][1][0]) < 1e-6 && Math.abs(tab[1][0][1] - tab[1][1][1]) < 1e-6;
  const pegado = tab.length === 2 && Math.abs(tab[0][0][1] - Y(0)) < .01 && Math.abs(tab[0][1][1] - Y(8)) < .01 && Math.abs(tab[1][1][0] - X(14)) < .01 && Math.abs(tab[1][0][0] - tab[0][0][0]) < 1e-6 && Math.abs(tab[0][0][0] - X(6)) < .1;
  ok('tabiques: quedan rectos y pegados a la fachada aunque el clic caiga a unos cm', enLinea && pegado, JSON.stringify(tab));
  // dibujar encima de una pared que ya está no la suma dos veces
  const n0 = await p.evaluate(() => OW.pisoActual().paredes.length);
  await clic(X(0), Y(0)); await clic(X(14), Y(0)); await p.keyboard.press('Escape');
  ok('dibujar encima de la fachada no duplica la pared (no se cuenta dos veces la pérdida)', (await p.evaluate(() => OW.pisoActual().paredes.length)) === n0);
  // largo escrito: un mueble de 3,5 m dentro de la recepción, y se borra
  await clic(X(1), Y(6)); await p.keyboard.type('3,5'); await p.mouse.move(...await aP(X(3), Y(6))); await p.keyboard.press('Enter'); await p.keyboard.press('Escape');
  const lg = await p.evaluate(() => { const w = OW.pisoActual().paredes[OW.pisoActual().paredes.length - 1]; return Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); });
  ok('largo exacto: escribir 3,5 y Enter pone una pared de 3,50 m en la dirección del puntero', Math.abs(lg - 3.5) < .001, lg.toFixed(3) + ' m');
  await p.keyboard.press('Control+z');
  ok('la guía pasa a «Poné los access points»', (await paso()) === 'Poné los access points', await paso());
  await foto('03-paredes');
  // ---- varias paredes a la vez: los dos tabiques pasan a durlock con Mayús + clic ----
  await p.keyboard.press('v');
  await clic(X(6), Y(2)); await p.keyboard.down('Shift'); await clic(X(10), Y(4)); await p.keyboard.up('Shift');
  ok('Mayús + clic elige dos paredes', await p.evaluate(() => OW.E.sel && OW.E.sel.k === 'varias' && OW.E.sel.ids.length === 2));
  await p.click('[data-matsel="durlock"]');
  ok('cambiar el material de las dos a la vez (un solo paso de deshacer)', await p.evaluate(() => OW.pisoActual().paredes.slice(4).every(w => w.m === 'durlock') && /Material de 2 paredes/.test(OW.E.hist.atras[OW.E.hist.atras.length - 1].nombre)));
  await foto('04-varias');
  // Mayús + caja: elegir toda la fachada (y los tabiques que quedan adentro)
  await arrastrar(X(-.4), Y(-.4), X(14.4), Y(8.4), 'Shift');
  ok('Mayús + arrastrar una caja elige las 6 paredes', await p.evaluate(() => OW.E.sel && OW.E.sel.k === 'varias' && OW.E.sel.ids.length === 6));
  await p.keyboard.press('Escape');
  // «todas las de este material»
  await clic(X(3), Y(0)); await p.click('[data-a="mismoMat"]');
  ok('«Elegir todas las de ladrillo doble» elige las 4 de la fachada', await p.evaluate(() => OW.E.sel.k === 'varias' && OW.E.sel.ids.length === 4));
  await p.keyboard.press('Escape');
  // ---- puertas y zonas ----
  await p.keyboard.press('d'); await clic(X(6), Y(2)); await clic(X(8), Y(4)); await clic(X(3), Y(8));
  ok('tres puertas sobre las paredes', await p.evaluate(() => OW.pisoActual().aberturas.length === 3));
  await p.keyboard.press('z'); await arrastrar(X(.2), Y(.2), X(5.8), Y(7.8)); await arrastrar(X(6.2), Y(.2), X(13.8), Y(3.8)); await arrastrar(X(6.2), Y(4.2), X(13.8), Y(7.8));
  await p.evaluate(() => { const z = OW.pisoActual().zonas; ['Recepción', 'Oficina', 'Sala de reuniones'].forEach((n, i) => { z[i].nombre = n; }); z[2].req = 'voz'; OW.cambio(true); });
  ok('tres zonas, una por ambiente', await p.evaluate(() => OW.pisoActual().zonas.length === 3));
  // ---- requisito propio ----
  await p.keyboard.press('v'); await p.keyboard.press('Escape'); await p.click('[data-tab="detalles"]');
  await p.click('[data-a="requisitos"]'); await p.waitForSelector('form[data-f="reqNuevo"]');
  await p.fill('form[data-f="reqNuevo"] [data-rq="n"]', 'Cámaras IP'); await p.fill('form[data-f="reqNuevo"] [data-rq="senal"]', '-60'); await p.fill('form[data-f="reqNuevo"] [data-rq="snr"]', '28');
  await p.click('form[data-f="reqNuevo"] button'); await espera(200); await foto('05-requisitos');
  const rq = await p.evaluate(() => Object.entries(OW.E.p.ajustes.reqs || {}));
  ok('requisito propio: nombre, −60 dBm y SNR 28 dB, guardado en el proyecto', rq.length === 1 && rq[0][1].senal === -60 && rq[0][1].snr === 28 && rq[0][1].n === 'Cámaras IP', JSON.stringify(rq));
  await p.fill('form[data-f="reqNuevo"] [data-rq="n"]', 'Mal'); await p.fill('form[data-f="reqNuevo"] [data-rq="senal"]', '-20'); await p.fill('form[data-f="reqNuevo"] [data-rq="snr"]', '20'); await p.click('form[data-f="reqNuevo"] button'); await espera(200);
  ok('un requisito con −20 dBm no se acepta y dice por qué', await p.evaluate(() => Object.keys(OW.E.p.ajustes.reqs).length === 1 && /entre −90 y −40/.test(document.querySelector('.req-error').textContent)));
  await p.click('#dlgCerrar');
  // ---- los APs ----
  await p.keyboard.press('a'); await clic(X(3), Y(4)); await clic(X(10), Y(4)); await p.keyboard.press('v'); await p.keyboard.press('Escape');
  await p.waitForFunction(() => OW.calor && OW.calor.listo && OW.calor.pred.length === 2 && Object.keys(OW.cumplimiento).length === 3, null, { timeout: 20000 });
  ok('al poner cada AP suena «equipo»', await p.evaluate(() => __son.filter(n => n === 'equipo').length >= 2), await p.evaluate(() => __son.join(',')));
  // la zona de la oficina con el requisito propio (más exigente): cumple menos que con «datos»
  const cumple = () => p.evaluate(() => OW.cumplimiento[OW.pisoActual().zonas[1].id]);
  const cDatos = await cumple(); await p.evaluate(() => { const z = OW.pisoActual().zonas[1]; OW.elegir({ k: 'zona', id: z.id }); });
  const kReq = rq[0][0]; await p.selectOption('[data-c="zonaReq"]', kReq); await p.waitForFunction(() => OW.calor && OW.calor.listo); await espera(400);
  const cCam = await cumple(), zTxt = await p.evaluate(() => document.querySelector('[data-c="zonaReq"]').selectedOptions[0].textContent);
  // se edita en el diálogo: −45 dBm y además el segundo AP a −40 dBm (el otro AP está detrás de un tabique) y la zona cumple menos
  await p.keyboard.press('Escape'); await p.click('[data-a="requisitos"]'); await p.waitForSelector('form[data-req]');
  await p.fill('form[data-req] [data-rq="senal"]', '-45'); await p.press('form[data-req] [data-rq="senal"]', 'Tab'); await espera(150);
  await p.fill('form[data-req] [data-rq="segunda"]', '-40'); await p.press('form[data-req] [data-rq="segunda"]', 'Tab'); await espera(150); await p.click('#dlgCerrar');
  await espera(300); await p.waitForFunction(() => OW.calor && OW.calor.listo); await espera(300); const cExig = await cumple();
  ok('una zona con el requisito propio se mide contra él: −60 dBm cumple, con segundo AP a −40 dBm (imposible acá) cumple menos', /Cámaras IP \(−?-?60 dBm/.test(zTxt) && cCam >= .95 && cExig < cCam, `datos ${Math.round(cDatos * 100)} %, cámaras −60 ${Math.round(cCam * 100)} %, editado ${Math.round(cExig * 100)} % · «${zTxt}»`);
  await p.keyboard.press('Escape');
  ok('la guía pasa a «Caminá midiendo»', (await paso()) === 'Caminá midiendo', await paso());
  await foto('06-aps');
  // ---- caminarla con el Ondi Scanner de mentira ----
  const geo = await p.evaluate(() => { const pi = OW.pisoActual(); return { paredes: pi.paredes, aberturas: pi.aberturas, aps: pi.aps.map(OW.apCalc) }; });
  await post('/_verdad', geo); await p.evaluate(() => OW.puente().emparejar('123456'));
  await p.click('#guia [data-a="herrCaminar"]'); await p.waitForFunction(() => OW.scannerListo(), null, { timeout: 8000 });
  const camino = [[1, 1], [5, 1], [5, 7], [1, 7], [3, 4], [6.5, 6], [13, 6], [13, 2], [7, 2]].map(([x, y]) => [X(x), Y(y)]), vel = 2.2;
  const t0 = Date.now() + 1200; let t = t0; const plan = camino.map(([x, y], i) => { if (i) t += Math.hypot(x - camino[i - 1][0], y - camino[i - 1][1]) / vel * 1000; return { x, y, t: Math.round(t) }; });
  await post('/_camino', plan);
  let fotoCaminando = false;
  for (const q of plan) { const d = q.t - Date.now(); if (d > 0) await espera(d); await clic(q.x, q.y); if (!fotoCaminando && q === plan[4]) { fotoCaminando = true; await foto('07-caminando'); } }
  await espera(1200);
  const clics = await p.evaluate(() => __son.filter(n => n === 'clic').length);
  await p.click('#cartel [data-a="terminar"]');
  await p.waitForFunction(() => OW.calor && OW.calor.fuente === 'med' && OW.calor.V && OW.calor.med.length >= 2, null, { timeout: 20000 });
  ok('caminando suena un clic suave con cada escaneo y al terminar «listo»', clics >= 8 && await p.evaluate(() => __son[__son.length - 1] === 'listo' || __son.includes('listo')), `${clics} clics`);
  ok('medido: los dos APs, reconocidos como los del plano', await p.evaluate(() => OW.medGrupos.length === 2 && OW.medGrupos.every(m => m.ap)), await p.evaluate(() => OW.medGrupos.map(m => m.canal + ' → ' + (m.ap && m.ap.nombre)).join(', ')));
  await espera(300);
  ok('la guía termina: «Listo: predicho y medido en el mismo plano»', /^Listo/.test(await paso() || ''), await paso());
  await foto('08-medido');
  await p.click('[data-tab="capas"]'); await p.click('[data-a="estimarPlaca"]'); await espera(300); await foto('09-placa'); await p.click('[data-tab="detalles"]');
  // ---- error: Ondi Scanner se cierra a mitad de camino ----
  await p.keyboard.press('m'); await clic(X(2), Y(2)); await espera(600); sc.cerrar(); await espera(2500);
  ok('si Ondi Scanner deja de contestar suena «no» y lo dice', await p.evaluate(() => __son.includes('no') && /no contesta/.test(document.querySelector('#panel').textContent)));
  await p.evaluate(() => OW.terminarMedicion(true));
  // la guía no vuelve a salir en un proyecto nuevo
  await p.evaluate(() => OW.nuevoProyecto(false)); await espera(300); await p.setInputFiles('#archPlano', pdf); await p.waitForFunction(() => OW.pisoActual().plano, null, { timeout: 20000 }); await espera(300);
  ok('terminada una vez, la guía no vuelve a salir', (await paso()) === null);
  ok('sin errores en la página y sin pedir nada afuera', !errs.length && !afuera.length, errs.concat(afuera).slice(0, 3).join(' | '));
  await b.close(); web.close();
  console.log('Capturas en ' + SAL); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
