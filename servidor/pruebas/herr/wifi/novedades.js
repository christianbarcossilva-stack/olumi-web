// Lo nuevo de Ondi Wifi (18/12): capacidad (equipos por zona, uso del aire de cada canal, la luz de cada AP), AP de
// exterior con antena direccional (girarlo con la manija), paredes detectadas en el plano, un AP que no está en la lista,
// la lista de materiales en CSV con el PoE de la hoja de datos, y la ficha visual del AP. Todo con deshacer.
// Uso: node servidor/pruebas/herr/wifi/novedades.js [carpeta para las capturas]   (arma el plano de prueba con Python y Pillow)
const H = require('./donde.js');
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const servir = require('./servir.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const SAL = process.argv[2] || path.join(os.tmpdir(), 'ondi-wifi-novedades'); fs.mkdirSync(SAL, { recursive: true });
// un plano de 30 × 20 m a 50 px/m: muros de afuera de 30 cm, de adentro de 15 cm, una puerta de 0,9 m, texto y una cota
const PLANO = path.join(os.tmpdir(), 'ondi-wifi-plano-muros.png');
execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw
k=50; o=50; im=Image.new('RGB',(30*k+2*o,20*k+2*o),'white'); d=ImageDraw.Draw(im)
def muro(x0,y0,x1,y1,e): d.rectangle([o+x0*k-e*k/2,o+y0*k-e*k/2,o+x1*k+e*k/2-1,o+y1*k+e*k/2-1],fill=(30,30,30))
muro(0,0,30,0,.3); muro(0,20,30,20,.3); muro(0,0,0,20,.3); muro(30,0,30,20,.3)
muro(12,0,12,8.5,.15); muro(12,9.4,12,20,.15); muro(12,12,30,12,.15); muro(20,12,20,20,.15)
for i in range(14): d.text((o+14*k+i*30,o+5*k),'Sala',fill='black')
d.line([o,o+21*k,o+30*k,o+21*k],fill='black',width=1)
im.save(${JSON.stringify(PLANO)})`]);
(async () => {
  const web = await servir(8131), b = await chromium.launch(), errs = [], afuera = [];
  const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
  await ctx.route(u => !/^http:\/\/127\.0\.0\.1:(8131|47800)\//.test(u.toString()), r => { afuera.push(r.request().url()); r.abort(); });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const listo = async () => { await espera(150); await p.waitForFunction(() => window.OW && OW.calor && OW.calor.listo && !OW.ocupado(), null, { timeout: 20000 }); await espera(60); };
  await p.goto('http://127.0.0.1:8131/ondi/' + H + '/wifi/?ejemplo'); await listo(); await espera(300);

  // ---- capacidad ----
  ok('el ejemplo trae equipos en las zonas y calcula la capacidad de los 3 APs', await p.evaluate(() => OW.capac && OW.capac.aps.length === 3 && OW.capac.total > 40 && document.querySelectorAll('#panel .cap-f').length === 3 && document.querySelectorAll('#panel .cap-f .led.ok').length === 3),
    await p.evaluate(() => OW.capac && OW.capac.aps.map(x => x.ap.nombre + ' ' + Math.round(x.clientes) + ' eq ' + Math.round(x.canal) + ' %').join(', ')));
  await p.selectOption('#vistaSel', 'cap'); await listo(); await espera(300);
  ok('el mapa «Uso del aire» pinta cada lugar con el aire del canal de su AP y lo explica en la leyenda', await p.evaluate(() => OW.calor.tipo === 'cap' && OW.calor.V && [...OW.calor.V].some(v => v === v) && /Uso del aire/.test(document.querySelector('#leyenda').textContent) && /50/.test(document.querySelector('#leyenda .marcas').textContent)));
  // la zona: cuántos equipos y qué hacen (desde el panel)
  const zona = await p.evaluate(() => OW.pisoActual().zonas.find(z => z.nombre === 'Planta libre').id);
  await p.evaluate(id => OW.elegir({ k: 'zona', id }), zona); await p.waitForSelector('[data-c="zonaEquipos"]');
  await p.fill('[data-c="zonaEquipos"]', '160'); await p.press('[data-c="zonaEquipos"]', 'Tab'); await p.selectOption('[data-c="zonaPerfil"]', 'streaming'); await listo(); await espera(300);
  await p.evaluate(() => OW.elegir(null)); await espera(200);
  const sat = await p.evaluate(() => ({ rojo: OW.capac.aps.filter(x => x.canal >= 80).length, aviso: !!document.querySelector('#panel .aviso.mal'), led: document.querySelectorAll('#panel .cap-f .led.no').length, txt: (document.querySelector('#panel .aviso.mal b') || {}).textContent }));
  ok('con 160 equipos viendo video, los APs que no dan abasto se ven en rojo y avisa qué hacer', sat.rojo >= 1 && sat.aviso && sat.led === sat.rojo, JSON.stringify(sat));
  await p.screenshot({ path: path.join(SAL, 'capacidad.png') });
  await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await listo(); await espera(200);
  ok('deshacer vuelve a los equipos de antes', await p.evaluate(id => { const z = OW.pisoActual().zonas.find(x => x.id === id); return z.equipos === 45 && z.perfil === 'oficina'; }, zona));
  await p.fill('[data-c="reparto"]', '0'); await p.press('[data-c="reparto"]', 'Tab'); await listo();
  ok('el reparto entre bandas: 0 % de los equipos en 5 GHz deja la banda sin carga', await p.evaluate(() => OW.capac.total === 0 && OW.E.p.ajustes.reparto['5'] === 0), await p.evaluate(() => JSON.stringify([OW.capac && OW.capac.total, OW.E.p.ajustes.reparto, document.activeElement.outerHTML.slice(0, 80)])));
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('Control+z'); await listo();

  // ---- la ficha del AP ----
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); // como al tocar el plano
  const ap0 = await p.evaluate(() => OW.pisoActual().aps[0].id);
  await p.evaluate(id => OW.elegir({ k: 'ap', id }), ap0); await espera(200);
  ok('la ficha del AP: el equipo dibujado con la luz de su hilo, Wi-Fi 6, bandas, PoE de la hoja de datos y su carga', await p.evaluate(() => { const f = document.querySelector('#panel .ficha'); return f && f.querySelector('.ap-dib .luz') && /Wi-Fi 6/.test(f.textContent) && /PoE 9 W/.test(f.textContent) && /802\.3af/.test(f.textContent) && /equipos/.test(f.textContent) && !!f.querySelector('.led'); }));

  // ---- AP de exterior direccional ----
  await p.evaluate(() => OW.elegir(null)); await p.keyboard.press('a'); await p.selectOption('[data-c="modeloNuevo"]', 'u7out'); await p.waitForFunction(() => /Exterior/.test((document.querySelector('#panel .ficha') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
  ok('elegir un modelo muestra su ficha antes de ponerlo (exterior, direccional, Wi-Fi 7)', await p.evaluate(() => /Exterior/.test(document.querySelector('#panel .ficha').textContent) && /Direccional/.test(document.querySelector('#panel .ficha').textContent) && /Wi-Fi 7/.test(document.querySelector('#panel .ficha').textContent)));
  const caja = await p.locator('#cv').boundingBox(), aPx = async (x, y) => { const [px, py] = await p.evaluate(([x, y]) => OW.aPantalla(x, y), [x, y]); return [caja.x + px, caja.y + py]; };
  await p.mouse.click(...await aPx(2, 9)); await listo(); await espera(300);
  const nuevo = await p.evaluate(() => { const a = OW.pisoActual().aps.slice(-1)[0]; return { id: a.id, modelo: a.modelo }; });
  ok('se pone el U7 Outdoor y el panel ofrece hacia dónde apunta y la inclinación', nuevo.modelo === 'u7out' && await p.evaluate(() => !!document.querySelector('[data-c="apRumbo"]') && !!document.querySelector('[data-c="apIncl"]')));
  await p.fill('[data-c="apRumbo"]', '90'); await p.press('[data-c="apRumbo"]', 'Tab'); await listo(); await espera(200);
  const senal = () => p.evaluate(() => { const c = OW.calor, r = c.rej, v = (x, y) => { const k = Math.floor((y - r.y0) / r.res) * r.nx + Math.floor((x - r.x0) / r.res); return c.pred.find(q => q.ap.modelo === 'u7out').r[k]; }; return { frente: v(6, 9), atras: v(.6, 9), abajo: v(2, 13) }; });
  const s90 = await senal();
  ok('apuntando a 90° llega mucho más al frente que al costado (el haz de 45°)', s90.frente - s90.abajo > 12, JSON.stringify(s90).replace(/(\.\d)\d+/g, '$1'));
  // girarlo con la manija de la punta del haz: hacia abajo en el plano (180°)
  const [ax, ay] = await aPx(2, 9); await p.mouse.move(ax + 62, ay); await p.mouse.down(); await p.mouse.move(ax + 30, ay + 30, { steps: 4 }); await p.mouse.move(ax, ay + 60, { steps: 6 }); await p.mouse.up(); await listo(); await espera(200);
  const rumbo = await p.evaluate(id => OW.pisoActual().aps.find(a => a.id === id).rumbo, nuevo.id), s180 = await senal();
  ok('arrastrar la manija lo gira (de 90° a 180°) y el mapa sigue al haz', rumbo === 180 && s180.abajo > s90.abajo + 10 && s180.frente < s90.frente - 10, 'rumbo ' + rumbo);
  await p.screenshot({ path: path.join(SAL, 'direccional.png') });
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('Control+z'); ok('deshacer vuelve a 90°', await p.evaluate(id => OW.pisoActual().aps.find(a => a.id === id).rumbo, nuevo.id) === 90);

  // ---- un AP que no está en la lista ----
  await p.evaluate(() => OW.elegir(null)); await p.keyboard.press('a'); await p.click('[data-a="apPropio"]'); await p.waitForSelector('form[data-f="apPropio"]');
  await p.click('form[data-f="apPropio"] .btn.pri'); await espera(150);
  ok('sin marca ni modelo no lo carga y dice qué falta', /marca y el modelo/.test(await p.textContent('#dlg .req-error')));
  await p.fill('[name=marca]', 'Marca de prueba'); await p.fill('[name=n]', 'AP-77'); await p.selectOption('[name=gen]', '7'); await p.fill('[name=poe]', '17.5');
  await p.fill('[name="pot2.4"]', '20'); await p.fill('[name="gan2.4"]', '3'); await p.fill('[name=pot5]', '24'); await p.fill('[name=gan5]', '5'); await p.check('[name=b6]'); await p.fill('[name=pot6]', '21'); await p.fill('[name=gan6]', '5.5');
  await p.click('form[data-f="apPropio"] .btn.pri'); await espera(200);
  const propio = await p.evaluate(() => { const k = Object.keys(OW.E.p.ajustes.modelos || {})[0], m = k && OW.E.p.ajustes.modelos[k]; return { k, m, sel: OW.E.modelo, opt: !!document.querySelector(`[data-c="modeloNuevo"] option[value="${k}"]`) }; });
  ok('lo carga en el proyecto con sus tres bandas y queda elegido para los APs nuevos', propio.k && propio.m.poe === 17.5 && propio.m.b['6'].gan === 5.5 && propio.sel === propio.k && propio.opt, JSON.stringify(propio.m));
  await p.mouse.click(...await aPx(28, 16)); await listo(); await p.evaluate(() => { OW.E.p.ajustes.banda = '6'; OW.pintarTodo(); OW.recalcular(); }); await listo();
  ok('un AP de ese modelo calcula en 6 GHz', await p.evaluate(k => OW.calor.pred.some(c => c.ap.modelo === k) && OW.calor.V, propio.k));
  await p.evaluate(() => { OW.E.p.ajustes.banda = '5'; OW.pintarTodo(); OW.recalcular(); }); await listo();

  // ---- la lista de materiales en CSV ----
  await p.click('#proyBtn'); await p.click('#menu [data-a="informe"]'); await p.waitForSelector('form[data-f="informe"]');
  ok('el PoE de la hoja de datos aparece como sugerido en el informe', await p.evaluate(() => [...document.querySelectorAll('[name=poe]')].some(i => i.placeholder === '9') && [...document.querySelectorAll('[name=poe]')].some(i => i.placeholder === '19')));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('form[data-f="informe"] [data-csv]')]);
  const csvF = path.join(SAL, 'materiales.csv'); await dl.saveAs(csvF); const csv = fs.readFileSync(csvF, 'utf8');
  ok('la planilla CSV: los APs con su PoE, el switch PoE con su presupuesto y el cable (UTF-8 para Excel)', csv.charCodeAt(0) === 0xFEFF && /Access point;Ubiquiti UniFi U6\+;3;u;Wi-Fi 6/.test(csv) && /U7 Outdoor \(direccional\);1;u;[^\n]*de exterior/.test(csv) && /Marca de prueba AP-77;1/.test(csv) && /Switch PoE;8 puertos o más, presupuesto PoE de \d+ W/.test(csv) && /Cable UTP/.test(csv), csv.split('\r\n').slice(1, 4).join(' | '));
  await p.evaluate(() => document.querySelector('#dlg').close());
  // no se puede borrar un modelo propio que se usa
  await p.evaluate(() => OW.elegir(null)); await p.keyboard.press('a'); await p.click('[data-a="apPropio"]'); await p.waitForSelector('[data-apborrar]'); await p.click('[data-apborrar]'); await espera(150);
  ok('un modelo propio que usan APs no se borra (avisa)', await p.evaluate(k => !!OW.E.p.ajustes.modelos[k], propio.k) && /Lo usan 1 AP/.test(await p.textContent('.toast')));
  await p.evaluate(() => document.querySelector('#dlg').close()); await p.keyboard.press('Escape');

  // ---- dos diseños para comparar ----
  await p.evaluate(() => { OW.elegir(null); OW.mostrarTab('aps'); }); await espera(200);
  ok('en «Access points» están los diseños: el A y el botón para otro', await p.evaluate(() => document.querySelectorAll('#panel .seg.disenos [data-diseno]').length === 1 && !!document.querySelector('#panel [data-a="disenoNuevo"]')));
  const nA = await p.evaluate(() => OW.pisoActual().aps.length);
  await p.click('#panel [data-a="disenoNuevo"]'); await listo();
  await p.evaluate(() => { const pi = OW.pisoActual(); OW.elegir({ k: 'ap', id: pi.aps[pi.aps.length - 1].id }); OW.borrarSel(); OW.elegir({ k: 'ap', id: pi.aps[pi.aps.length - 1].id }); OW.borrarSel(); OW.mostrarTab('aps'); }); await listo(); await espera(300);
  const dB = await p.evaluate(() => ({ act: OW.E.p.ajustes.disenos.act, n: OW.pisoActual().aps.length, filas: document.querySelectorAll('#panel table.comp tbody tr').length }));
  ok('«+» arma el diseño B como copia y se cambia sin tocar el A', dB.act === 'B' && dB.n === nA - 2 && dB.filas === 2, JSON.stringify(dB));
  await p.click('#panel .seg.disenos [data-diseno="A"]'); await listo(); await espera(300);
  const comp = await p.evaluate(() => ({ n: OW.pisoActual().aps.length, Z: OW.E.p.ajustes.disenos.lista.map(d => d.res && [d.id, d.res.n, d.res.w, Math.round(d.res.cob * 100)]), txt: document.querySelector('#panel table.comp').textContent }));
  ok('al volver al A están sus APs y la tabla compara APs, PoE y cobertura de los dos', comp.n === nA && comp.Z.every(Boolean) && comp.Z[0][1] === nA && comp.Z[1][1] === nA - 2 && comp.Z[0][2] > comp.Z[1][2] && comp.Z[0][3] >= comp.Z[1][3], JSON.stringify(comp.Z));
  await p.screenshot({ path: path.join(SAL, 'disenos.png') });
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('Control+z'); await listo();
  ok('deshacer vuelve al diseño B', await p.evaluate(n => OW.E.p.ajustes.disenos.act === 'B' && OW.pisoActual().aps.length === n, nA - 2));

  // ---- paredes del plano ----
  await p.evaluate(() => OW.nuevoProyecto(false)); await espera(300);
  await p.setInputFiles('#archPlano', PLANO); await p.waitForFunction(() => OW.pisoActual().plano && OW.E.herr === 'escala', null, { timeout: 10000 });
  const k = await p.evaluate(() => OW.pisoActual().plano.escala);
  await p.mouse.click(...await aPx(50 * k, 400 * k)); await p.mouse.click(...await aPx(1550 * k, 400 * k)); await p.fill('#escalaM', '30'); await p.press('#escalaM', 'Enter'); await espera(300);
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('w'); await p.evaluate(() => OW.mostrarTab('detalles')); await p.click('#panel [data-a="detectar"]'); await p.waitForFunction(() => OW.E.propuesta, null, { timeout: 8000 }); await espera(200);
  const prop = await p.evaluate(() => ({ n: OW.E.propuesta.paredes.length, puertas: OW.E.propuesta.puertas.length, grupos: OW.E.propuesta.grupos.map(g => [Math.round(g.esp * 100), g.m]), sel: document.querySelectorAll('#panel [data-c="propMat"]').length }));
  ok('detecta los 8 muros y la puerta, en dos grupos de espesor (15 y 30 cm) con su material sugerido', prop.n === 8 && prop.puertas === 1 && prop.sel === 2 && prop.grupos.some(g => g[1] === 'ladrillo2' && Math.abs(g[0] - 30) <= 3) && prop.grupos.some(g => g[1] === 'ladrillo' && Math.abs(g[0] - 15) <= 3), JSON.stringify(prop));
  await p.screenshot({ path: path.join(SAL, 'paredes-encontradas.png') });
  ok('mientras es propuesta todavía no hay paredes (se ven punteadas)', await p.evaluate(() => OW.pisoActual().paredes.length === 0));
  const gFino = prop.grupos.findIndex(g => g[1] === 'ladrillo'); await p.selectOption(`[data-c="propMat"][data-g="${gFino}"]`, 'durlock');
  await p.click('[data-a="propPoner"]'); await espera(300);
  const puestas = await p.evaluate(() => { const pi = OW.pisoActual(); return { n: pi.paredes.length, dur: pi.paredes.filter(w => w.m === 'durlock').length, dob: pi.paredes.filter(w => w.m === 'ladrillo2').length, puertas: pi.aberturas.length, prop: !!OW.E.propuesta }; });
  ok('«Poner» suma las paredes con el material elegido por grupo y la puerta, en un solo paso', puestas.n === 8 && puestas.dur === 4 && puestas.dob === 4 && puestas.puertas === 1 && !puestas.prop, JSON.stringify(puestas));
  await p.click('#panel [data-a="detectar"]').catch(() => {}); await espera(400);
  ok('detectar de nuevo no repite las que ya están', await p.evaluate(() => !OW.E.propuesta) && /ya están dibujadas/.test(await p.textContent('.toast')));
  await p.keyboard.press('Control+z'); ok('un Ctrl+Z saca todas', await p.evaluate(() => OW.pisoActual().paredes.length === 0 && OW.pisoActual().aberturas.length === 0));

  ok('sin errores en la página y sin pedir nada afuera', !errs.length && !afuera.length, errs.concat(afuera).slice(0, 3).join(' | '));
  await b.close(); web.close();
  console.log('Capturas en ' + SAL); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
