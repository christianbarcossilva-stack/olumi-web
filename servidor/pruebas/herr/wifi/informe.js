// El informe para el cliente en PDF de Ondi Wifi: con el proyecto medido que deja recorrido.js, marca el rack, carga el
// cliente, quién lo hizo y el consumo PoE de un modelo, arma el PDF de 5 y 2,4 GHz y lo revisa: qpdf --check, el texto
// con pdftotext (portada, cumplimiento, canales, APs, materiales, fuentes, margen) y cada página con pdftoppm.
// Deja todo como estaba en la pantalla. Uso: node servidor/pruebas/herr/wifi/informe.js [carpeta de salida]
const H = require('./donde.js');
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const servir = require('./servir.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const SAL = process.argv[2] || path.join(os.tmpdir(), 'ondi-wifi-informe'), ARCH = path.join(os.tmpdir(), 'ondi-wifi-medido.ondiwifi');
(async () => {
  if (!fs.existsSync(ARCH)) { console.log('Falta ' + ARCH + ': corré antes recorrido.js'); process.exit(1); }
  fs.mkdirSync(SAL, { recursive: true }); for (const f of fs.readdirSync(SAL)) if (/^pagina-|\.pdf$/.test(f)) fs.unlinkSync(path.join(SAL, f));
  const web = await servir(8131), b = await chromium.launch(), errs = [], afuera = [];
  const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
  await ctx.route(u => !/^http:\/\/127\.0\.0\.1:(8131|47800)\//.test(u.toString()), r => { afuera.push(r.request().url()); r.abort(); });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto('http://127.0.0.1:8131/ondi/' + H + '/wifi/'); await p.waitForFunction(() => window.OW && OW.E.p);
  await p.setInputFiles('#archProy', ARCH); await p.waitForFunction(() => OW.pisoActual().rutas.length >= 2 && OW.calor && OW.calor.listo, null, { timeout: 20000 });
  await p.evaluate(() => { OW.E.p.ajustes.fuente = 'med'; OW.E.p.ajustes.banda = '5'; OW.pintarTodo(); OW.recalcular(); }); await espera(800);
  const antes = await p.evaluate(() => ({ piso: OW.E.pisoId, banda: OW.E.p.ajustes.banda, fuente: OW.E.p.ajustes.fuente }));
  // el diálogo
  await p.click('#proyBtn'); await p.click('#menu [data-a="informe"]'); await p.waitForSelector('form[data-f="informe"]');
  ok('el diálogo ofrece las bandas de los APs, incluir lo medido y el PoE de cada modelo', await p.evaluate(() => document.querySelectorAll('[name=banda]').length === 2 && !!document.querySelector('[name=medido]') && document.querySelectorAll('[name=poe]').length === 1));
  await p.screenshot({ path: path.join(SAL, 'dialogo.png') });
  // marcar el rack: cierra el diálogo, se toca el plano y vuelve
  await p.click('form[data-f="informe"] [data-a="rack"]'); await espera(200);
  const caja = await p.locator('#cv').boundingBox(), [rx, ry] = await p.evaluate(() => OW.aPantalla(29, 16)); await p.mouse.click(caja.x + rx, caja.y + ry);
  await p.waitForSelector('form[data-f="informe"]', { timeout: 5000 });
  ok('marcar el rack en el plano y volver al diálogo', await p.evaluate(() => OW.E.p.rack && Math.abs(OW.E.p.rack.x - 29) < .1 && /Rack marcado/.test(document.querySelector('.inf-rack').textContent)));
  await p.fill('[name=cliente]', 'Cliente de prueba S.A.'); await p.fill('[name=autor]', 'Técnica de prueba'); await p.check('[name=banda][value="2.4"]'); await p.fill('[name=poe]', '9');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('form[data-f="informe"] button.pri')]);
  const pdf = path.join(SAL, 'informe-wifi.pdf'); await dl.saveAs(pdf);
  await p.waitForSelector('.inf-prog .aviso.bien', { timeout: 10000 });
  const peso = fs.statSync(pdf).size; ok('se baja el PDF', peso > 50000 && /\.pdf$/.test(dl.suggestedFilename()), dl.suggestedFilename() + ' · ' + Math.round(peso / 1024) + ' kB');
  const despues = await p.evaluate(() => ({ piso: OW.E.pisoId, banda: OW.E.p.ajustes.banda, fuente: OW.E.p.ajustes.fuente }));
  ok('la pantalla queda como estaba (piso, banda, predicho o medido)', JSON.stringify(antes) === JSON.stringify(despues), JSON.stringify(despues));
  ok('el cliente y quién lo hizo quedan en el proyecto', await p.evaluate(() => OW.E.p.cliente === 'Cliente de prueba S.A.' && OW.E.p.autor === 'Técnica de prueba' && OW.E.p.ajustes.poe.u6plus === 9));
  let chk = ''; try { chk = execFileSync('qpdf', ['--check', pdf]).toString(); } catch (e) { chk = String(e.stdout || e); }
  ok('qpdf --check: sin errores', /No syntax or stream encoding errors/.test(chk));
  const txt = execFileSync('pdftotext', ['-layout', pdf, '-']).toString(), n = (txt.match(/\f/g) || []).length;
  fs.writeFileSync(path.join(SAL, 'informe-wifi.txt'), txt);
  const hay = (re, nom) => ok('el texto tiene ' + nom, re.test(txt), (txt.match(re) || [''])[0].replace(/\s+/g, ' ').slice(0, 90));
  hay(/Ondi Wifi/, 'la marca'); hay(/Cliente de prueba S\.A\./, 'el cliente'); hay(/Técnica de prueba/, 'quién lo hizo'); hay(/Sala de reuniones[^\n]*%/, 'el cumplimiento por zona');
  hay(/Medida con Ondi Scanner/, 'el mapa medido'); hay(/Plan de canales en 5 GHz: [0-9]/, 'el plan de canales'); hay(/Recepción[^\n]*U6\+[^\n]*dBm/, 'los APs con modelo, canal y potencia');
  hay(/Lista de materiales/, 'la lista de materiales'); hay(/Ubiquiti UniFi U6\+[^\n]*3/, 'los APs por modelo y cantidad'); hay(/Consumo PoE[^\n]*27 W/, 'el consumo PoE (3 × 9 W)'); hay(/Presupuesto PoE mínimo del switch[^\n]*33 W/, 'el presupuesto con 20 % de margen');
  hay(/Total estimado[^\n]*m/, 'los metros de cable'); hay(/Capacidad en 5 GHz/, 'la capacidad de cada AP'); hay(/Aire del canal/, 'el aire de cada canal'); hay(/Wi-Fi 6/, 'la generación de wifi de cada modelo'); hay(/ITU-R P\.2040/, 'las fuentes'); hay(/Margen de lo predicho/, 'el margen'); hay(/Página 2 de/, 'la numeración');
  ok('sin precios', !/\$|U\$S|USD|precio:/i.test(txt));
  try { execFileSync('pdftoppm', ['-r', '60', '-png', pdf, path.join(SAL, 'pagina')]); } catch (e) {}
  const pngs = fs.readdirSync(SAL).filter(f => /^pagina-.*\.png$/.test(f)); ok('cada página se dibuja (pdftoppm)', pngs.length === n && n >= 6, `${n} páginas`);
  ok('sin errores en la página y sin pedir nada afuera', !errs.length && !afuera.length, errs.concat(afuera).slice(0, 3).join(' | '));
  await b.close(); web.close();
  console.log('PDF en ' + pdf); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
