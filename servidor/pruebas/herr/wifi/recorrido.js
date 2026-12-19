// Prueba de punta a punta de Ondi Wifi con un Ondi Scanner de mentira (scanner-falso.js): conectar con el código,
// caminar el ejemplo tocando el plano en cada esquina, ver lo medido y la diferencia, calibrar, medir en un punto,
// los avisos de permisos de Windows y Mac, deshacer, bajar y volver a abrir el proyecto, lo de la herramienta anterior
// y adentro de Ondi web. Deja el proyecto medido en <tmp>/ondi-wifi-medido.ondiwifi (lo usa capturas.js).
// Uso: node servidor/pruebas/herr/wifi/recorrido.js
const H = require('./donde.js');
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const servir = require('./servir.js'), falso = require('./scanner-falso.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const SC = 'http://127.0.0.1:47800', post = (p, d) => fetch(SC + p, { method: 'POST', body: JSON.stringify(d) }).then(r => r.json());
(async () => {
  const web = await servir(8131), sc = await falso({ escaneo: 1500 }); const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto('http://127.0.0.1:8131/ondi/' + H + '/wifi/?ejemplo');
  await p.waitForFunction(() => window.OW && OW.calor && OW.calor.V && OW.calor.listo, null, { timeout: 20000 });
  ok('abre el ejemplo y calcula el predictivo', await p.evaluate(() => OW.calor.pred.length === 3 && OW.pisoActual().paredes.length > 20));
  const geo = await p.evaluate(() => { const pi = OW.pisoActual(); return { paredes: pi.paredes, aberturas: pi.aberturas, aps: pi.aps.map(OW.apCalc) }; });
  await post('/_verdad', geo);
  // ---- conectar ----
  // el botón de arriba: amarillo «Conectar» si el programa está abierto sin código, rojo solo si algo falla, verde conectado
  const chip = () => p.evaluate(() => document.querySelector('#scannerPunto').className.replace('punto', '').trim() + ' · ' + document.querySelector('#scannerTxt').textContent);
  await p.waitForFunction(() => /Conectar/.test(document.querySelector('#scannerTxt').textContent), null, { timeout: 8000 }).catch(() => {});
  ok('arriba: con el programa abierto y sin código pide conectar (sin rojo)', /^warn · Conectar Ondi Scanner$/.test(await chip()), await chip());
  await p.keyboard.press('m'); await p.waitForSelector('#codigo', { timeout: 10000 });
  await p.fill('#codigo', '000000'); await p.click('form.codigo button'); await espera(600);
  ok('un código equivocado no conecta y arriba lo dice en rojo', !(await p.evaluate(() => OW.scannerListo())) && /^no · Código incorrecto$/.test(await chip()), await chip());
  await p.fill('#codigo', '123456'); await p.click('form.codigo button');
  await p.waitForFunction(() => OW.scannerListo(), null, { timeout: 8000 });
  await p.waitForFunction(() => /Intel/.test(document.querySelector('#panel').textContent), null, { timeout: 8000 });
  ok('con el código conecta, muestra la placa wifi y arriba queda en verde', /^ok · Ondi Scanner$/.test(await chip()), await p.evaluate(() => OW.S.est.programa) + ' · ' + await chip());
  // ---- caminar ----
  const camino = [[3, 8], [12, 8], [20, 9], [21, 5.1], [26, 3], [30, 5], [24, 6], [21, 5.1], [20, 10], [28, 11], [19, 15], [10, 11.5], [10, 13.5], [10, 16], [10, 12], [4, 10]], vel = 2.5;
  const t0 = Date.now() + 1500; let t = t0; const plan = camino.map(([x, y], i) => { if (i) t += Math.hypot(x - camino[i - 1][0], y - camino[i - 1][1]) / vel * 1000; return { x, y, t: Math.round(t) }; });
  await post('/_camino', plan);
  const caja = await p.locator('#cv').boundingBox();
  const clic = async (x, y) => { const [px, py] = await p.evaluate(([x, y]) => OW.aPantalla(x, y), [x, y]); await p.mouse.click(caja.x + px, caja.y + py); };
  for (const q of plan) { const d = q.t - Date.now(); if (d > 0) await espera(d); await clic(q.x, q.y); }
  await espera(1200);
  const enVivo = await p.evaluate(() => ({ activo: OW.C.activo, marcas: OW.C.ruta.marcas.length, obs: OW.C.datos.obs.length, enlace: OW.C.datos.enlace.length }));
  ok('caminando: junta lecturas y marcas', enVivo.activo && enVivo.marcas === camino.length && enVivo.obs > 60, JSON.stringify(enVivo));
  await p.click('#cartel [data-a="terminar"]');
  await p.waitForFunction(() => OW.calor && OW.calor.fuente === 'med' && OW.calor.V && OW.calor.med.length >= 3, null, { timeout: 20000 });
  const med = await p.evaluate(() => ({ radios: OW.calor.med.length, red: OW.E.p.ajustes.red === '' ? 'auto' : OW.E.p.ajustes.red, total: (OW.calor.med.reduce((s, m) => s + m.g.n, 0)) }));
  ok('lo medido: tres radios de la red «Oficina» en 5 GHz (las dos redes de cada AP juntas)', med.radios === 3, JSON.stringify(med));
  // cada radio medida se reconoce como el AP del plano que es (el falso pone el canal 36 al 1.º, 149 al 2.º y 44 al 3.º)
  const asoc = await p.evaluate(() => OW.medGrupos.map(m => [m.canal, m.ap && m.ap.nombre]));
  const esperado = { 36: 'Recepción', 149: 'Sala de reuniones', 44: 'Planta libre' };
  ok('cada radio medida se reconoce como su AP del plano (nombre y color)', asoc.length === 3 && asoc.every(([c, n]) => esperado[c] === n), asoc.map(x => x.join(' → ')).join(', '));
  // lo medido contra la verdad, en lugares del recorrido
  const muestras = []; for (let i = 1; i < plan.length; i++) for (const f of [.25, .5, .75]) muestras.push([plan[i - 1].x + (plan[i].x - plan[i - 1].x) * f, plan[i - 1].y + (plan[i].y - plan[i - 1].y) * f]);
  let sErr = 0, n = 0; for (const [x, y] of muestras) { const v = await p.evaluate(([x, y]) => { const o = OW.valorEn(x, y); return o ? o.v : null; }, [x, y]); const vd = (await (await fetch(`${SC}/_senal?x=${x}&y=${y}`)).json()).senal; if (v === null || v !== v) continue; sErr += Math.abs(v - vd); n++; }
  ok('lo medido coincide con la señal verdadera sobre el recorrido (error medio ≤ 3,5 dB)', n > 20 && sErr / n <= 3.5, `±${(sErr / n).toFixed(1)} dB en ${n} lugares`);
  ok('lejos del recorrido no hay dato medido (no se inventa)', await p.evaluate(() => { const o = OW.valorEn(31, 16.5); return !o || o.v !== o.v; }));
  // ---- corrección por placa automática (el falso lee unos 4 dB menos que el modelo: −4 dB general y otra caída) ----
  await p.click('[data-tab="capas"]'); await p.click('[data-a="estimarPlaca"]'); await p.waitForFunction(() => /Corrección sugerida|Faltan lecturas/.test(document.querySelector('#panel').textContent), null, { timeout: 5000 });
  const placa = await p.evaluate(() => OW.E.placa);
  ok('placa automática: estima el desvío con las lecturas cerca de los APs y avisa que junta placa y potencia real', !placa.error && placa.corr >= 3 && placa.corr <= 7 && placa.aps >= 2 && await p.evaluate(() => /potencia cargada en el plano/.test(document.querySelector('#panel').textContent)), JSON.stringify(placa));
  await p.click('[data-a="aplicarPlaca"]'); const corr = await p.evaluate(() => OW.E.p.ajustes.corr); await p.keyboard.press('Control+z');
  ok('aplicar la corrección pone ese valor en «Corrección del equipo» (y se deshace)', corr === placa.corr && await p.evaluate(() => OW.E.p.ajustes.corr === 0), corr + ' dB');
  await p.click('[data-tab="detalles"]');
  // ---- diferencia y calibrar ----
  await p.click('#fuente [data-fuente="dif"]'); await p.waitForFunction(() => OW.calor && OW.calor.tipo === 'dif' && OW.calor.V);
  const dif = await p.evaluate(() => document.querySelector('#panel').textContent);
  ok('diferencia: compara medido contra predicho', /Medido contra predicho/.test(dif) && /Lugares comparados/.test(dif), (dif.match(/Diferencia promedio[^dB]*dB/) || [''])[0]);
  const verdadEn = async pts => { const o = []; for (const [x, y] of pts) o.push((await (await fetch(`${SC}/_senal?x=${x}&y=${y}`)).json()).senal); return o; };
  const azar = []; for (let i = 0; i < 40; i++) azar.push([1 + (i * 7.31) % 30, 1 + (i * 3.77) % 16]);
  const vv = await verdadEn(azar), predAntes = await p.evaluate(pts => pts.map(([x, y]) => OW.valorEnPred(x, y)), azar);
  await p.click('#fuente [data-fuente="pred"]');
  await p.click('[data-tab="detalles"]'); await p.keyboard.press('v'); await p.waitForSelector('[data-a="calibrar"]');
  await p.click('[data-a="calibrar"]'); await p.waitForFunction(() => OW.E.p.ajustes.cal && OW.calor && OW.calor.fuente === 'pred' && /calibrado/.test(document.querySelector('#leyenda').textContent), null, { timeout: 20000 });
  await espera(800); await p.waitForFunction(() => OW.calor.listo);
  const cal = await p.evaluate(() => OW.E.p.ajustes.cal);
  ok('calibrar: el error baja', cal.e1 < cal.e0 && cal.e1 <= 3.5, `antes ±${cal.e0} dB, después ±${cal.e1} dB, en lugares no medidos ±${cal.cv} dB (α ${cal.alfa}, paredes ×${cal.k}, ${cal.off} dB)`);
  const predDespues = await p.evaluate(pts => pts.map(([x, y]) => OW.valorEnPred(x, y)), azar);
  const errA = azar.reduce((s, _, i) => s + Math.abs(predAntes[i] - vv[i]), 0) / azar.length, errD = azar.reduce((s, _, i) => s + Math.abs(predDespues[i] - vv[i]), 0) / azar.length;
  ok('calibrado: también acierta más en lugares que no se caminaron', errD < errA, `40 lugares al azar: antes ±${errA.toFixed(1)} dB, después ±${errD.toFixed(1)} dB`);
  // ---- medir en un punto ----
  await p.keyboard.press('p'); await espera(300); await post('/_camino', [{ x: 6, y: 14, t: 0 }]); await clic(6, 14);
  await p.waitForFunction(() => OW.pisoActual().rutas.some(r => r.tipo === 'punto'), null, { timeout: 20000 });
  const pu = await p.evaluate(() => { const r = OW.pisoActual().rutas.find(r => r.tipo === 'punto'); return { obs: OW.E.rutas[r.id].obs.length, x: r.marcas[0].x }; });
  ok('medir en un punto: guarda el promedio de cada red en ese lugar', pu.obs >= 6 && Math.abs(pu.x - 6) < .05, JSON.stringify(pu));
  // ---- lo que dice el sistema ----
  await p.keyboard.press('m');
  const aviso = async (modo, re) => { await post('/_modo', modo); return p.waitForFunction(r => new RegExp(r).test(document.querySelector('#panel').textContent), re, { timeout: 12000 }).then(() => true, () => false); };
  ok('Windows 11 sin ubicación: lo dice y explica cómo activarla', await aviso({ permiso: 'ubicacion' }, 'Windows no deja leer las redes.*Permitir que las aplicaciones de escritorio'));
  ok('sin permiso, arriba queda en rojo', await p.waitForFunction(() => /punto no/.test(document.querySelector('#scannerPunto').className) && /Falta permiso/.test(document.querySelector('#scannerTxt').textContent), null, { timeout: 8000 }).then(() => true, () => false), await chip());
  ok('Mac sin Localización: lo dice y explica cómo darla', await aviso({ fuente: 'Mac', permiso: 'ubicacion' }, 'La Mac no deja ver las redes.*Localización'));
  ok('Mac que esconde los nombres (macOS 15.1): lo dice, cómo probar y qué se puede medir igual', await aviso({ fuente: 'Mac', permiso: 'oculto', sinNombres: true }, 'La Mac esconde los nombres.*macOS 15.1.*red conectada'));
  ok('Ondi Scanner viejo (sin la hora de cada red): avisa', await aviso({ viejo: true }, 'versión anterior'));
  await post('/_modo', {});
  await p.keyboard.press('Escape'); await p.keyboard.press('v');
  // ---- deshacer y rehacer ----
  const nP = () => p.evaluate(() => OW.pisoActual().paredes.length), n0 = await nP();
  await p.keyboard.press('w'); await clic(2, 2); await clic(5, 2); await p.keyboard.press('Escape');
  const n1 = await nP(); await p.keyboard.press('Control+z'); const n2 = await nP(); await p.keyboard.press('Control+Shift+z'); const n3 = await nP();
  ok('pared nueva, deshacer (Ctrl+Z) y rehacer (Ctrl+Mayús+Z)', n1 === n0 + 1 && n2 === n0 && n3 === n0 + 1, [n0, n1, n2, n3].join(' → '));
  await p.keyboard.press('Control+z'); await p.keyboard.press('v');
  // ---- bajar y volver a abrir ----
  const [dl] = await Promise.all([p.waitForEvent('download'), p.keyboard.press('Control+s')]);
  const archivo = path.join(os.tmpdir(), 'ondi-wifi-medido.ondiwifi'); await dl.saveAs(archivo);
  const js = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  ok('bajar el proyecto: un .ondiwifi con los APs, las mediciones y sus lecturas', js.formato === 'ondi-wifi' && js.proyecto.pisos[0].aps.length === 3 && Object.keys(js.rutas).length === 2 && js.proyecto.ajustes.cal, dl.suggestedFilename() + ' · ' + Math.round(fs.statSync(archivo).size / 1024) + ' kB');
  await p.evaluate(() => OW.nuevoProyecto(false)); await p.waitForFunction(() => OW.pisoActual().aps.length === 0);
  await p.setInputFiles('#archProy', archivo);
  await p.waitForFunction(() => OW.pisoActual().aps.length === 3 && OW.pisoActual().rutas.length === 2, null, { timeout: 10000 });
  await p.click('#fuente [data-fuente="med"]'); await p.waitForFunction(() => OW.calor && OW.calor.fuente === 'med' && OW.calor.V && OW.calor.med.length === 3, null, { timeout: 20000 });
  ok('abrir el archivo: vuelve todo, con lo medido', true);
  const lista = await p.evaluate(async () => (await OW.BD.listar()).length);
  ok('los proyectos quedan guardados en el navegador', lista >= 3, lista + ' proyectos');
  // ---- lo de la herramienta anterior ----
  const viejo = { nombre: 'Estudio viejo', data: { anchoM: 20, altoM: 12, paredes: [{ a: [10, 0], b: [10, 12], m: 'ladrillo' }], aps: [{ id: 'a', m: 'u6p', pot: 'media', x: 5, y: 6, nom: 'Living' }], puntos: [], banda: '5', umbral: -67, amb: 'oficina', equipo: 'notebook', altAP: 2.8 } };
  const fv = path.join(os.tmpdir(), 'estudio-viejo.json'); fs.writeFileSync(fv, JSON.stringify(viejo));
  await p.setInputFiles('#archProy', fv); await p.waitForFunction(() => OW.E.p.nombre === 'Estudio viejo', null, { timeout: 10000 });
  ok('abre un estudio de la herramienta anterior', await p.evaluate(() => OW.pisoActual().aps[0].nombre === 'Living' && OW.pisoActual().aps[0].modelo === 'u6pro' && OW.E.p.ajustes.req === 'voz'));
  // ---- adentro de Ondi web ----
  const p2 = await ctx.newPage(); p2.on('pageerror', e => errs.push('embebida: ' + e.message));
  await p2.goto('http://127.0.0.1:8131/ondi/' + H + '/wifi/?en=ondi&tema=oscuro'); await p2.waitForFunction(() => window.OW && OW.E.p);
  const emb = await p2.evaluate(() => ({ marca: getComputedStyle(document.querySelector('.marca')).display, tema: document.documentElement.getAttribute('data-theme') }));
  await p2.evaluate(() => window.postMessage({ tema: 'claro' }, '*')); await espera(200);
  ok('con ?en=ondi: sin marca propia y con el tema de Ondi', emb.marca === 'none' && emb.tema === 'dark', JSON.stringify(emb));
  ok('sin errores en la página', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); web.close(); sc.cerrar();
  console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
