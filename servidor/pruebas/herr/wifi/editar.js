// Prueba de las herramientas de dibujo de Ondi Wifi: subir un plano (imagen y PDF) y medir la escala, paredes, puerta,
// zona, ubicar APs solos, plan de canales, un segundo piso (la señal de arriba llega con la pérdida de la losa),
// cambiar el material de una pared, borrar y mover con el teclado, y bajar la imagen.
// Uso: node servidor/pruebas/herr/wifi/editar.js   (arma el plano de prueba con Python y Pillow)
const H = require('./donde.js');
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const servir = require('./servir.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  // un plano de prueba: 1500 × 900 px con una línea de cota de 600 px (que va a medir 12 m) y un PDF con lo mismo
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ondi-wifi-plano-')), png = path.join(T, 'plano.png'), pdf = path.join(T, 'plano.pdf');
  execFileSync('python3', ['-I', '-c', `
from PIL import Image, ImageDraw
im = Image.new('RGB', (1500, 900), 'white'); d = ImageDraw.Draw(im)
d.rectangle([50, 50, 1450, 850], outline='black', width=8); d.line([700, 50, 700, 850], fill='black', width=6)
d.line([100, 880, 700, 880], fill='red', width=3); d.text((360, 860), '12 m', fill='red')
im.save(${JSON.stringify(png)}); im.save(${JSON.stringify(pdf)})`]);
  const web = await servir(8131); const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto('http://127.0.0.1:8131/ondi/' + H + '/wifi/'); await p.waitForFunction(() => window.OW && OW.E.p);
  await p.evaluate(() => OW.nuevoProyecto(false)); await espera(300);
  ok('proyecto nuevo: muestra cómo empezar', await p.isVisible('#vacio [data-a="subirPlano"]'));
  // sin Ondi Scanner abierto no es un error: para predecir no hace falta (punto gris, no rojo)
  await p.waitForFunction(() => /Medir con Ondi Scanner/.test(document.querySelector('#scannerTxt').textContent), null, { timeout: 8000 }).catch(() => {});
  ok('arriba, sin Ondi Scanner abierto: «Medir con Ondi Scanner» con punto gris', await p.evaluate(() => document.querySelector('#scannerPunto').className.trim() === 'punto' && document.querySelector('#scannerTxt').textContent === 'Medir con Ondi Scanner'));
  ok('el tema de arriba no tiene «Auto» y «Usala sin internet» va a la página de Ondi Wifi', await p.evaluate(() => !document.querySelector('.temas .ut-tema-auto') && !!document.querySelector('.temas ut-tema') && /\/ondi\/wifi\/#bajar$/.test(document.querySelector('#bajarApp').href) && !document.querySelector('#bajarApp').hidden));
  const caja = async () => p.locator('#cv').boundingBox();
  const clic = async (x, y, opc) => { const c = await caja(), [px, py] = await p.evaluate(([x, y]) => OW.aPantalla(x, y), [x, y]); await p.mouse.click(c.x + px, c.y + py, opc); };
  // ---- plano y escala ----
  await p.setInputFiles('#archPlano', png); await p.waitForFunction(() => OW.pisoActual().plano && OW.E.imgs[OW.pisoActual().plano.img] && OW.E.herr === 'escala', null, { timeout: 10000 });
  const k0 = await p.evaluate(() => OW.pisoActual().plano.escala);
  await clic(100 * k0, 880 * k0); await clic(700 * k0, 880 * k0); await p.waitForSelector('#escalaM');
  await p.fill('#escalaM', '12'); await p.press('#escalaM', 'Enter'); await espera(300);
  const esc = await p.evaluate(() => { const pi = OW.pisoActual(), L = OW.limites(pi); return { k: pi.plano.escala, ancho: L.x1 - L.x0 }; });
  ok('subir el plano y medir la escala con una cota de 12 m: 2 cm por pixel, 30 m de ancho', Math.abs(esc.k - .02) < .0003 && Math.abs(esc.ancho - 30) < .5, JSON.stringify(esc));
  // ---- paredes, puerta y zona ----
  await p.keyboard.press('w'); await clic(1, 1); await clic(13, 1); await clic(13, 9); await p.keyboard.press('Enter');
  const par = await p.evaluate(() => OW.pisoActual().paredes.map(w => Math.round(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) * 100) / 100));
  ok('paredes: clic en cada esquina, Enter termina', par.length === 2 && Math.abs(par[0] - 12) < .1 && Math.abs(par[1] - 8) < .1, par.join(' y ') + ' m');
  await p.keyboard.press('d'); await clic(13.05, 5);
  const pu = await p.evaluate(() => { const o = OW.pisoActual().aberturas[0]; return o && { l: Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]), x: (o.a[0] + o.b[0]) / 2, tipo: o.tipo, m: o.m }; });
  ok('puerta: clic sobre la pared la pone de 0,9 m alineada', pu && Math.abs(pu.l - .9) < .01 && Math.abs(pu.x - 13) < .01 && pu.tipo === 'puerta' && pu.m === 'madera', JSON.stringify(pu));
  await p.keyboard.press('z'); { const c = await caja(), [ax, ay] = await p.evaluate(() => OW.aPantalla(1.5, 1.5)), [bx, by] = await p.evaluate(() => OW.aPantalla(12.5, 8.5));
    await p.mouse.move(c.x + ax, c.y + ay); await p.mouse.down(); await p.mouse.move(c.x + (ax + bx) / 2, c.y + (ay + by) / 2, { steps: 4 }); await p.mouse.move(c.x + bx, c.y + by, { steps: 4 }); await p.mouse.up(); }
  const zo = await p.evaluate(() => { const z = OW.pisoActual().zonas[0]; return z && { n: z.pts.length, area: OW.OndiArea ? 0 : window.OndiModelo.area(z.pts) }; });
  ok('zona: arrastrar un rectángulo', zo && zo.n === 4 && Math.abs(zo.area - 77) < 1, JSON.stringify(zo));
  await p.evaluate(() => { const z = OW.pisoActual().zonas[0]; z.req = 'voz'; OW.cambio(true); });
  // ---- ubicar solos y canales ----
  await p.keyboard.press('v'); await p.evaluate(() => { OW.E.p.ajustes.banda = '2.4'; OW.pintarTodo(); OW.recalcular(); });
  await p.click('[data-tab="aps"]'); await p.click('[data-a="ubicar"]');
  await p.waitForFunction(() => OW.pisoActual().aps.length > 0, null, { timeout: 30000 }); await espera(1500);
  await p.waitForFunction(() => OW.calor && OW.calor.listo && OW.cumplimiento && Object.values(OW.cumplimiento).length, null, { timeout: 20000 });
  const ub = await p.evaluate(() => ({ aps: OW.pisoActual().aps.length, cumple: Object.values(OW.cumplimiento)[0] }));
  ok('ubicar APs solos: la zona de voz queda cubierta', ub.aps >= 1 && ub.cumple >= .9, `${ub.aps} APs, ${Math.round(ub.cumple * 100)} % de la zona`);
  // agregar APs y que el plan reparta los canales de 2,4 GHz
  await p.keyboard.press('a'); await clic(20, 5); await clic(26, 12); await p.keyboard.press('v');
  await p.waitForFunction(() => OW.pisoActual().aps.every(a => a.radios['2.4'].canalAuto), null, { timeout: 15000 });
  const can = await p.evaluate(() => OW.pisoActual().aps.map(a => a.radios['2.4'].canalAuto));
  ok('plan de canales: en 2,4 GHz solo 1, 6 y 11, y repartidos', can.every(c => [1, 6, 11].includes(c)) && new Set(can).size === Math.min(3, can.length), can.join(', '));
  // ---- material de una pared ----
  // la señal del AP de la zona (a la izquierda de la pared de x = 13) del otro lado de la pared
  const delAP = () => p.evaluate(() => { const id = OW.pisoActual().aps[0].id, c = OW.calor.pred.find(c => c.ap.id === id), r = OW.calor.rej, i = Math.floor((16 - r.x0) / r.res), j = Math.floor((5 - r.y0) / r.res); return c ? c.r[j * r.nx + i] : null; });
  const antes = await delAP(), mat0 = await p.evaluate(() => OW.pisoActual().paredes[1].m);
  await p.evaluate(() => { const w = OW.pisoActual().paredes[1]; OW.elegir({ k: 'pared', id: w.id }); }); await p.click('[data-tab="detalles"]'); await p.click('[data-matsel="armado"]');
  await p.waitForFunction(() => OW.pisoActual().paredes[1].m === 'armado'); await espera(300); await p.waitForFunction(() => OW.calor && OW.calor.listo);
  const despues = await delAP(), dif = await p.evaluate(m => OndiDatos.MATERIALES.armado.a[0] - OndiDatos.MATERIALES[m].a[0], mat0);
  ok('cambiar la pared a hormigón armado: la señal del otro lado baja lo que dice la tabla', Math.abs((antes - despues) - dif) < 1.5, `${mat0} → armado: ${antes.toFixed(1)} → ${despues.toFixed(1)} dBm (tabla: ${dif} dB)`);
  // ---- teclado: mover con flechas y borrar ----
  const ap0 = await p.evaluate(() => { const a = OW.pisoActual().aps[0]; OW.elegir({ k: 'ap', id: a.id }); return [a.x, a.id]; });
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('Shift+ArrowRight'); const x1 = await p.evaluate(id => OW.pisoActual().aps.find(a => a.id === id).x, ap0[1]);
  await p.keyboard.press('Delete'); const sigue = await p.evaluate(id => !!OW.pisoActual().aps.find(a => a.id === id), ap0[1]);
  ok('flechas mueven lo elegido (0,1 m y 1 m con Mayús) y Supr lo borra', Math.abs(x1 - ap0[0] - 1.1) < .001 && !sigue);
  await p.keyboard.press('Control+z'); ok('deshacer devuelve el AP borrado', await p.evaluate(id => !!OW.pisoActual().aps.find(a => a.id === id), ap0[1]));
  // ---- otro piso ----
  const abajo = await p.evaluate(() => OW.valorEnPred(6, 15));
  await p.click('[data-a="piso+"]'); await espera(300); await p.keyboard.press('a'); await clic(6, 15); await p.keyboard.press('v');
  ok('agregar un AP en el piso nuevo', await p.evaluate(() => OW.pisoActual().aps.length === 1 && OW.E.p.pisos.length === 2));
  await p.click('#pisos button[data-piso]'); await p.waitForFunction(() => OW.E.calc && OW.E.calc.piso === OW.pisoActual().id && OW.E.calc.aps.some(a => !a.propio), null, { timeout: 10000 });
  await p.waitForFunction(() => OW.calor && OW.calor.piso === OW.pisoActual().id && OW.calor.listo && OW.calor.pred.some(c => !c.ap.propio), null, { timeout: 15000 });
  const conArriba = await p.evaluate(() => OW.valorEnPred(6, 15)), llega = await p.evaluate(() => { const c = OW.calor.pred.find(c => !c.ap.propio), r = OW.calor.rej, i = Math.floor((6 - r.x0) / r.res), j = Math.floor((15 - r.y0) / r.res); return c.r[j * r.nx + i]; });
  // (el plan de canales puede cambiar el canal de los de abajo al sumar el de arriba: eso mueve unas décimas de dB)
  ok('un AP en el piso de arriba llega con la pérdida de la losa (ITU-R P.1238: 14 dB en 2,4 GHz)', conArriba >= abajo - .5 && llega < -45 && llega > -70, `abajo ${abajo.toFixed(2)} → ${conArriba.toFixed(2)} dBm; el de arriba llega con ${llega.toFixed(1)} dBm`);
  // ---- PDF ----
  await p.click('#pisos button[data-piso]:nth-child(2)'); await espera(200);
  await p.setInputFiles('#archPlano', pdf); await p.waitForFunction(() => { const pi = OW.pisoActual(); return pi.plano && OW.E.imgs[pi.plano.img]; }, null, { timeout: 20000 });
  const pl = await p.evaluate(() => { const pi = OW.pisoActual(); return { w: pi.plano.w, h: pi.plano.h }; });
  ok('subir el plano en PDF (con el lector de PDF del sitio, sin internet)', pl.w > 1000 && Math.abs(pl.w / pl.h - 1500 / 900) < .02, JSON.stringify(pl));
  await p.keyboard.press('Escape');
  // ---- bajar la imagen ----
  await p.click('#pisos button[data-piso]'); await espera(500);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { document.querySelector('#proyBtn').click(); }).then(() => p.click('#menu [data-a="png"]'))]);
  const fpng = path.join(T, 'mapa.png'); await dl.saveAs(fpng);
  ok('bajar la imagen del mapa con su leyenda (PNG)', fs.statSync(fpng).size > 60000, dl.suggestedFilename() + ' · ' + Math.round(fs.statSync(fpng).size / 1024) + ' kB');
  fs.copyFileSync(fpng, path.join(os.tmpdir(), 'ondi-wifi-mapa.png'));
  ok('sin errores en la página', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); web.close();
  console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
