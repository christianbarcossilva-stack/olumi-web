// Capturas de Ondi Wifi para revisar a ojo: compu (1440), tableta (1024) y celular (390), de día y de noche, con lo
// predicho, lo medido y la diferencia, caminando, la pantalla vacía y el panel de un AP. Usa el proyecto medido que deja
// recorrido.js (<tmp>/ondi-wifi-medido.ondiwifi). También revisa que no haya corrimiento horizontal.
// Uso: node servidor/pruebas/herr/wifi/capturas.js [carpeta de salida]
const H = require('./donde.js');
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const servir = require('./servir.js'), falso = require('./scanner-falso.js');
const SAL = process.argv[2] || path.join(os.tmpdir(), 'ondi-wifi-capturas'), ARCH = path.join(os.tmpdir(), 'ondi-wifi-medido.ondiwifi');
const espera = ms => new Promise(r => setTimeout(r, ms));
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
(async () => {
  if (!fs.existsSync(ARCH)) { console.log('Falta ' + ARCH + ': corré antes recorrido.js'); process.exit(1); }
  fs.mkdirSync(SAL, { recursive: true }); const web = await servir(8131), sc = await falso(); const b = await chromium.launch(); const errs = [];
  const abrir = async (w, h, tema, consulta = '') => { const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: w, height: h }, colorScheme: tema, deviceScaleFactor: w < 500 ? 2 : 1, hasTouch: w < 500, isMobile: w < 500 });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(w + ' ' + e.message)); await p.goto('http://127.0.0.1:8131/ondi/' + H + '/wifi/' + consulta); await p.waitForFunction(() => window.OW && OW.E.p); return p; };
  const cargar = async p => { await p.setInputFiles('#archProy', ARCH); await p.waitForFunction(() => OW.pisoActual().rutas.length >= 2 && OW.calor && OW.calor.listo, null, { timeout: 20000 }); };
  const ver = async (p, fuente, vista) => { await p.evaluate(([f, v]) => { OW.E.p.ajustes.fuente = f; OW.E.p.ajustes.vista = v || 'senal'; OW.pintarTodo(); OW.recalcular(); }, [fuente, vista]);
    await p.waitForFunction(f => OW.calor && OW.calor.fuente === f && OW.calor.V && OW.calor.listo, fuente, { timeout: 20000 }); await espera(400); };
  const foto = async (p, n) => { await p.screenshot({ path: path.join(SAL, n + '.png') }); const anch = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (anch > 1) ok('sin corrimiento horizontal: ' + n, false, anch + ' px'); return n; };
  // con Ondi Scanner (el falso) conectado, como lo ve quien mide: el botón de arriba queda en verde
  const conectar = async p => { await p.evaluate(async () => { await OW.puente().emparejar('123456'); await OW.chequearScanner(); });
    await p.waitForFunction(() => /punto ok/.test(document.querySelector('#scannerPunto').className), null, { timeout: 8000 }); };
  const hechas = [];
  for (const tema of ['light', 'dark']) {
    const t = tema === 'light' ? 'dia' : 'noche';
    // compu
    let p = await abrir(1440, 900, tema); await conectar(p); await cargar(p);
    for (const [f, v] of [['pred', 'senal'], ['med', 'senal'], ['dif', 'senal']]) { await ver(p, f, v); hechas.push(await foto(p, `compu-${t}-${f}`)); }
    if (tema === 'light') { for (const v of ['ap', 'snr', 'inter', 'vel', 'cumple']) { await ver(p, v === 'cumple' ? 'pred' : 'med', v); hechas.push(await foto(p, `compu-dia-med-${v}`)); }
      await ver(p, 'pred', 'senal'); await p.evaluate(() => { const a = OW.pisoActual().aps[0]; OW.elegir({ k: 'ap', id: a.id }); }); await espera(300); hechas.push(await foto(p, 'compu-dia-ap'));
      await p.evaluate(() => { const w = OW.pisoActual().paredes.find(w => w.m === 'vidrio'); OW.elegir({ k: 'pared', id: w.id }); }); await espera(300); hechas.push(await foto(p, 'compu-dia-pared'));
      await p.evaluate(() => { OW.elegir(null); OW.E.tab = 'aps'; OW.pintarTodo(); }); await espera(300); hechas.push(await foto(p, 'compu-dia-lista-aps'));
      await p.click('#proyBtn'); await espera(200); hechas.push(await foto(p, 'compu-dia-menu')); await p.click('#menu [data-a="proyectos"]'); await espera(400); hechas.push(await foto(p, 'compu-dia-proyectos')); await p.click('#dlgCerrar');
      await p.keyboard.press('?'); await espera(300); hechas.push(await foto(p, 'compu-dia-atajos')); await p.click('#dlgCerrar'); }
    else { await ver(p, 'pred', 'senal'); await p.evaluate(() => { const a = OW.pisoActual().aps[1]; OW.elegir({ k: 'ap', id: a.id }); }); await espera(300); hechas.push(await foto(p, 'compu-noche-ap'));
      await p.evaluate(() => { OW.elegir(null); OW.E.tab = 'capas'; OW.pintarTodo(); }); await espera(300); hechas.push(await foto(p, 'compu-noche-capas'));
      await p.evaluate(() => document.querySelector('[data-a="fuentes"]') ? 0 : 0); await p.evaluate(() => { OW.E.tab = 'detalles'; OW.pintarTodo(); }); await p.click('[data-a="fuentes"]'); await espera(400); hechas.push(await foto(p, 'compu-noche-fuentes')); await p.click('#dlgCerrar'); }
    await p.context().close();
    // tableta
    p = await abrir(1024, 768, tema); await conectar(p); await cargar(p); await ver(p, 'pred', 'senal'); hechas.push(await foto(p, `tableta-${t}-pred`)); await ver(p, 'med', 'senal'); hechas.push(await foto(p, `tableta-${t}-med`)); await p.context().close();
    // celular
    p = await abrir(390, 844, tema); await cargar(p); await ver(p, 'pred', 'senal'); hechas.push(await foto(p, `celular-${t}-pred`)); await ver(p, 'med', 'senal'); hechas.push(await foto(p, `celular-${t}-med`));
    await p.evaluate(() => document.querySelector('#lado').classList.add('abierto')); await espera(400); hechas.push(await foto(p, `celular-${t}-detalles`)); await p.context().close();
  }
  // caminando, y después la pantalla vacía con el programa cerrado
  let p = await abrir(1440, 900, 'dark', '?ejemplo'); await p.waitForFunction(() => OW.calor && OW.calor.listo);
  const geo = await p.evaluate(() => { const pi = OW.pisoActual(); return { paredes: pi.paredes, aberturas: pi.aberturas, aps: pi.aps.map(OW.apCalc) }; });
  await fetch('http://127.0.0.1:47800/_verdad', { method: 'POST', body: JSON.stringify(geo) }); await p.evaluate(() => OW.puente().emparejar('123456'));
  await p.keyboard.press('m'); await espera(800); const t0 = Date.now() + 600; await fetch('http://127.0.0.1:47800/_camino', { method: 'POST', body: JSON.stringify([{ x: 4, y: 8, t: t0 }, { x: 14, y: 8, t: t0 + 4000 }, { x: 20, y: 10, t: t0 + 7000 }]) });
  const caja = await p.locator('#cv').boundingBox(), clic = async (x, y) => { const [px, py] = await p.evaluate(([x, y]) => OW.aPantalla(x, y), [x, y]); await p.mouse.click(caja.x + px, caja.y + py); };
  await espera(600); await clic(4, 8); await espera(4000); await clic(14, 8); await espera(2500); hechas.push(await foto(p, 'compu-noche-caminando'));
  await p.context().close(); sc.cerrar();
  const sinPrograma = async p => p.waitForFunction(() => /Medir con Ondi Scanner/.test(document.querySelector('#scannerTxt').textContent), null, { timeout: 8000 }).catch(() => {});
  p = await abrir(1440, 900, 'light'); await sinPrograma(p); await p.evaluate(() => OW.nuevoProyecto(false)); await espera(500); hechas.push(await foto(p, 'compu-dia-vacio')); await p.context().close();
  p = await abrir(390, 844, 'light'); await p.evaluate(() => OW.nuevoProyecto(false)); await espera(500); hechas.push(await foto(p, 'celular-dia-vacio')); await p.context().close();
  // la barra de arriba, en muchos anchos (sola y adentro de Ondi web): nada encimado, nada afuera, el nombre del proyecto se lee
  const malos = [];
  for (const consulta of ['?ejemplo', '?en=ondi&ejemplo']) for (const w of [1920, 1600, 1599, 1440, 1439, 1366, 1300, 1280, 1241, 1240, 1200, 1180, 1101, 1100, 1024, 901, 900, 861, 860, 800, 768, 761, 760, 600, 390]) {
    const q = await abrir(w, 800, 'light', consulta); await q.waitForFunction(() => OW.calor && OW.calor.listo, null, { timeout: 20000 });
    const r = await q.evaluate(() => { document.querySelector('#scannerTxt').textContent = 'Medir con Ondi Scanner'; /* el texto más largo que puede tener */ const R = [...document.querySelectorAll('#barra > *, #barra .fila-2 > *')].filter(e => e.offsetParent && e.getBoundingClientRect().width > 0 && !e.classList.contains('flex') && !e.classList.contains('fila-2')).map(e => ({ n: e.id || e.className, r: e.getBoundingClientRect() }));
      const mal = []; for (let i = 0; i < R.length; i++) { if (R[i].r.right > innerWidth + 1) mal.push(R[i].n + ' afuera'); for (let j = i + 1; j < R.length; j++) { const a = R[i].r, c = R[j].r; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) mal.push(R[i].n + ' sobre ' + R[j].n); } }
      if (document.querySelector('#proyBtn').getBoundingClientRect().width < 110) mal.push('nombre del proyecto muy angosto'); if (document.documentElement.scrollWidth > innerWidth + 1) mal.push('corrimiento horizontal'); return mal; });
    if (r.length) malos.push(w + (consulta.includes('en=ondi') ? ' (en Ondi web)' : '') + ': ' + r.join(', ')); await q.context().close(); }
  ok('la barra de arriba entra en 25 anchos, sola y adentro de Ondi web', !malos.length, malos.slice(0, 4).join(' | '));
  ok('capturas sin errores de la página', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); web.close();
  console.log(hechas.length + ' capturas en ' + SAL); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
