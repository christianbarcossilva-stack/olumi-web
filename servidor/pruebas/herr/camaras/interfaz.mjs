// Ondi Cámaras · prueba de la interfaz con Playwright (Chromium sin pantalla, WebGL por software).
//   node servidor/pruebas/herr/camaras/interfaz.mjs [carpeta de capturas]
// Levanta un servidor local de la raíz del repositorio, abre la herramienta como la abriría alguien y hace lo que haría:
// proyecto nuevo, paredes, cámara apuntada con el mouse, deshacer y rehacer, girar, borrar, persona, vehículo, noche,
// exportar e importar .ondicam, subir un plano (imagen y PDF) y marcar la escala, la vista 3D de día y de noche, adentro
// de Ondi web (?en=ondi, tema por mensaje), que la cobertura no salga de la hoja, el encuadre en el celular con la hoja abierta
// y cerrada, «Patente | Vehículo», el botón para bajarla (y que no esté adentro del programa), y saca capturas en compu, tablet
// y celular, claro y oscuro. Sale con 1 si algo falla.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const HERR = process.env.HERR || 'herr';   // HERR=herr-beta prueba la versión en prueba
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..'), CAPS = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'ondi-camaras-capturas')); fs.mkdirSync(CAPS, { recursive: true });
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json' };
// /api/... lo contesta el programa: la página que hace de programa (window.__ondiUI) late contra /api/estado, y acá alcanza con un «ok».
// /__marco/ hace de Ondi web: la herramienta en un iframe del mismo origen que arranca escondido
const MARCO = `<!doctype html><meta charset="utf-8"><title>Ondi web</title><body style="margin:0"><iframe id="f" style="border:0;display:none;width:100vw;height:100vh" src="/ondi/${HERR}/camaras/?en=ondi&tema=claro"></iframe></body>`;
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.startsWith('/api/')) { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end('{"ok":true}'); return; }
  if (f === '/__marco/') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(MARCO); return; } if (f.endsWith('/')) f += 'index.html'; const p = path.join(RAIZ, f); if (!p.startsWith(RAIZ) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const URL0 = `http://127.0.0.1:${srv.address().port}/ondi/${HERR}/camaras/`;
let fallas = 0; const ok = (c, m) => { console.log((c ? '  bien  ' : '  FALLA ') + m); if (!c) fallas++; };
const b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errores = [], afuera = new Set();
// la guía de la primera vez se prueba en flujo.mjs: acá se abre como alguien que ya la vio
const SIN_GUIA = () => { try { localStorage.setItem('ondi.camaras.guia', '1'); } catch (e) {} };   // afuera: lo que la página pide a otro servidor (no debería: ni CDN ni Google Fonts)
const mirarAfuera = ctx => ctx.on('request', q => { const u = q.url(); if (!u.startsWith(URL0.slice(0, URL0.indexOf('/ondi/'))) && !/^(data|blob|about):/.test(u)) afuera.add(u); });
async function pagina(w = 1440, h = 900, esquema = 'light', url = URL0, antes = null) { const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: w, height: h }, colorScheme: esquema, acceptDownloads: true }); await ctx.addInitScript(SIN_GUIA); if (antes) await ctx.addInitScript(antes); mirarAfuera(ctx); const p = await ctx.newPage();
  p.on('pageerror', e => errores.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_TUNNEL|ERR_PROXY|accounts\.google/.test(m.text())) errores.push(m.text()); });
  await p.goto(url); await p.waitForFunction(() => window.__camaras && window.__camaras.P, null, { timeout: 20000 }); await p.waitForTimeout(400); return p; }
const P = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__camaras.P)));
const enPlano = (p, x, y) => p.evaluate(([x, y]) => { const C = window.__camaras, r = document.querySelector('#plano').getBoundingClientRect(); return [r.left + C.plano.X(x), r.top + C.plano.Y(y)]; }, [x, y]);
const esperar3D = (p, sel = '#verCarga') => p.waitForFunction(s => { const c = document.querySelector(s); return c && c.hidden; }, sel, { timeout: 180000 });
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

console.log('\n1) Abre con el ejemplo y calcula la cobertura');
let p = await pagina(); let d = await P(p);
ok(d.camaras.length === 5 && d.paredes.length > 5, `ejemplo con ${d.camaras.length} cámaras, ${d.paredes.length} paredes, ${d.obstaculos.length} obstáculos`);
await p.waitForFunction(() => /Cubierto/.test(document.querySelector('#estado').textContent), null, { timeout: 20000 }).catch(() => {});
ok(/Cubierto \d+ %/.test(await p.textContent('#estado')), 'la barra de abajo muestra el área cubierta: ' + (await p.textContent('#estado')).replace(/\s+/g, ' ').slice(0, 110));
const tc = await p.evaluate(() => window.__camaras.tiempos.cobertura.filter(t => !t.rapido).map(t => t.ms));
console.log(`        cobertura por cámara (720 rayos): mediana ${tc.sort((a, b) => a - b)[tc.length >> 1]?.toFixed(1)} ms, peor ${Math.max(...tc).toFixed(1)} ms`);

console.log('\n2) Proyecto nuevo en blanco, paredes y una cámara apuntada con el mouse');
await p.click('#bArchivo'); await p.click('[data-a="nuevo"]'); await p.fill('#nNom', 'Prueba de interfaz'); await p.fill('#nW', '30'); await p.fill('#nH', '20'); await p.click('[data-o="blanco"] b');
await p.waitForTimeout(500); d = await P(p); ok(d.nombre === 'Prueba de interfaz' && d.plano.ancho === 30 && d.camaras.length === 0, 'proyecto nuevo de 30 × 20 m');
await p.keyboard.press('w'); for (const [x, y] of [[5, 5], [25, 5], [25, 15], [5, 15]]) { const q = await enPlano(p, x, y); await p.mouse.click(q[0], q[1]); await p.waitForTimeout(60); }
{ const q = await enPlano(p, 5, 5); await p.mouse.click(q[0], q[1]); } await p.waitForTimeout(200); d = await P(p); ok(d.paredes.length === 4, `cuatro paredes cerradas (${d.paredes.length})`);
await p.keyboard.press('c'); { const a = await enPlano(p, 6, 6), z = await enPlano(p, 16, 12); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, { steps: 4 }); await p.mouse.move(z[0], z[1], { steps: 4 }); await p.mouse.up(); }
await p.waitForTimeout(300); d = await P(p); const c0 = d.camaras[0];
ok(d.camaras.length === 1 && Math.abs(c0.rumbo - Math.atan2(6, 10) * 180 / Math.PI) < 3, `cámara puesta y apuntada (rumbo ${c0?.rumbo}°, inclinación ${c0?.incl}°)`);
ok(c0 && Math.abs(c0.incl - Math.atan2(c0.alto - d.analisis, Math.hypot(10, 6)) * 180 / Math.PI) < 1.5, 'la inclinación sale del punto de mira');
console.log('\n3) Deshacer, rehacer, girar, borrar');
await p.keyboard.press(`${mod}+z`); await p.waitForTimeout(150); d = await P(p); ok(d.camaras.length === 0, 'Ctrl+Z saca la cámara');
await p.keyboard.press(`${mod}+Shift+z`); await p.waitForTimeout(150); d = await P(p); ok(d.camaras.length === 1, 'Ctrl+Mayús+Z la vuelve a poner');
{ const q = await enPlano(p, 6, 6); await p.mouse.click(q[0], q[1]); } await p.keyboard.press('r'); await p.waitForTimeout(100); const d2 = await P(p); ok(Math.abs(((d2.camaras[0].rumbo - c0.rumbo + 540) % 360) - 180 - 15) < 0.01, 'R gira 15°');
await p.keyboard.press('Delete'); await p.waitForTimeout(100); d = await P(p); ok(d.camaras.length === 0, 'Supr borra lo elegido'); await p.keyboard.press(`${mod}+z`); await p.waitForTimeout(100); d = await P(p); ok(d.camaras.length === 1, 'y se deshace');
console.log('\n4) Persona, vehículo, noche y el panel');
await p.keyboard.press('p'); { const q = await enPlano(p, 14, 10); await p.mouse.click(q[0], q[1]); } await p.keyboard.press('a'); { const q = await enPlano(p, 19, 11); await p.mouse.click(q[0], q[1]); }
await p.waitForTimeout(200); d = await P(p); ok(d.personas.length === 1 && d.vehiculos.length === 1, 'persona y vehículo puestos'); ok(/^S[A-Z]{2} \d{4}$/.test(d.vehiculos[0].patente), 'patente uruguaya inventada: ' + d.vehiculos[0].patente);
const persona = d.personas[0], cam = d.camaras[0]; ok(Math.abs(persona.rumbo - Math.atan2(cam.y - persona.y, cam.x - persona.x) * 180 / Math.PI) < 1, 'la persona mira a la cámara más cercana');
await p.keyboard.press('n'); await p.waitForTimeout(200); d = await P(p); ok(d.momento === 'noche', 'N pasa a la noche'); await p.keyboard.press('n'); await p.waitForTimeout(150);
{ const q = await enPlano(p, 6, 6); await p.mouse.click(q[0], q[1]); } await p.waitForTimeout(200);
ok(await p.isVisible('#calc .dori'), 'el panel muestra las distancias DORI de la cámara elegida');
const alto0 = (await P(p)).camaras[0].alto; await p.fill('input[data-k="cam.alto"]', '4,5'); await p.press('input[data-k="cam.alto"]', 'Enter'); await p.waitForTimeout(150); d = await P(p); ok(d.camaras[0].alto === 4.5 && alto0 !== 4.5, 'la altura se escribe con coma: 4,5 m');
await p.keyboard.press(`${mod}+z`); await p.waitForTimeout(150); d = await P(p); ok(d.camaras[0].alto === alto0, 'y Ctrl+Z la vuelve atrás');
console.log('\n5) Vista 3D de la cámara: personas reales, a la resolución del sensor');
await esperar3D(p).catch(() => {}); const tv = await p.evaluate(() => window.__camaras.tiempos.vista.slice(-1)[0]); ok(!!tv, `vista 3D en el panel (${tv ? Math.round(tv.ms) + ' ms, ' + tv.mpx.toFixed(1) + ' Mpx dibujados por software' : 'no salió'})`);
const zt = await p.textContent('#zt'); ok(/px\/m/.test(zt), 'el recorte dice los píxeles por metro: ' + zt.replace(/\s+/g, ' ').slice(0, 90));
console.log('\n6) Exportar e importar .ondicam');
const [dl] = await Promise.all([p.waitForEvent('download'), p.keyboard.press(`${mod}+e`)]); const fexp = path.join(CAPS, 'prueba.ondicam'); await dl.saveAs(fexp);
const j = JSON.parse(fs.readFileSync(fexp, 'utf8')); ok(j.formato === 'ondicam' && j.proyecto.camaras.length === 1, `archivo ${dl.suggestedFilename()} con el proyecto`);
await p.setInputFiles('#fProyecto', fexp); await p.waitForTimeout(600); d = await P(p); ok(d.nombre === 'Prueba de interfaz' && d.camaras.length === 1 && d.id !== j.proyecto.id, 'importado como proyecto nuevo');
console.log('\n7) Subir un plano (imagen) y marcar la escala');
const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 800); g.strokeStyle = '#000'; g.lineWidth = 6; g.strokeRect(100, 100, 1000, 600); g.font = '40px sans-serif'; g.fillStyle = '#000'; g.fillText('Plano de prueba: el rectángulo mide 25 m de ancho', 120, 80); return c.toDataURL('image/png').split(',')[1]; });
await p.setInputFiles('#fPlano', { name: 'plano.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.waitForTimeout(900); d = await P(p);
ok(!!d.plano.fondo && d.plano.fondo.w === 1200, 'el plano quedó de fondo (1200 × 800 px)'); ok(await p.evaluate(() => window.__camaras.plano.herr === 'escala'), 'y queda lista la herramienta Escala');
{ const f = d.plano.fondo, a = await enPlano(p, 100 / f.ppm, 400 / f.ppm), z = await enPlano(p, 1100 / f.ppm, 400 / f.ppm); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(z[0], z[1], { steps: 6 }); await p.mouse.up(); }
await p.waitForSelector('#eMed'); await p.fill('#eMed', '25'); await p.click('#eOk'); await p.waitForTimeout(400); d = await P(p);
ok(Math.abs(d.plano.ancho - 30) < 0.3, `escala marcada: la imagen mide ${d.plano.ancho} m de ancho (25 m en 1000 de 1200 px → 30 m)`);
let pdf = null; try { const f = path.join(CAPS, 'plano.pdf'); execFileSync('python3', ['-I', '-c', `from PIL import Image, ImageDraw\nim = Image.new('RGB', (1400, 1000), 'white'); d = ImageDraw.Draw(im); d.rectangle([100, 100, 1300, 900], outline='black', width=8); im.save('${f}')`]); pdf = f; } catch (e) { console.log('        (sin Python con Pillow: no se prueba el PDF)'); }
if (pdf) { await p.setInputFiles('#fPlano', pdf); await p.waitForFunction(() => { const f = window.__camaras.P.plano.fondo; return f && f.nombre === 'plano.pdf'; }, null, { timeout: 20000 }).catch(() => {}); d = await P(p); ok(d.plano.fondo && d.plano.fondo.nombre === 'plano.pdf', `PDF convertido en plano (${d.plano.fondo?.w} × ${d.plano.fondo?.h} px)`); }
await p.close();

console.log('\n8) Adentro de Ondi web: ?en=ondi, tema por parámetro y por mensaje');
p = await pagina(1200, 800, 'light', URL0 + '?en=ondi&tema=oscuro');
ok(await p.evaluate(() => document.documentElement.classList.contains('en-ondi') && document.documentElement.dataset.theme === 'dark'), 'compacta y en oscuro por ?tema=oscuro');
ok(!(await p.isVisible('.marca')), 'sin la marca propia arriba');
await p.evaluate(() => window.postMessage({ tema: 'claro' }, '*')); await p.waitForTimeout(150); ok(await p.evaluate(() => document.documentElement.dataset.theme === 'light'), 'postMessage({tema:"claro"}) la pasa a claro');
await p.screenshot({ path: path.join(CAPS, 'en-ondi.png') });
{ const est = await p.evaluate(() => { const sp = document.querySelector('#estado .cob > span'); return { t: sp.innerText.trim(), cortado: sp.scrollWidth > sp.clientWidth + 1 }; }); ok(!est.cortado, `a 1200 px la barra de abajo entra entera: «${est.t}»`); }
ok(await p.evaluate(() => { document.querySelector('#bArchivo').click(); const o = document.querySelector('#menuArchivo [data-a="bajar"]'); return !document.querySelector('#bBajar').offsetParent && !!(o && o.offsetParent); }), 'sin el botón «Usala sin internet» arriba: queda como opción del menú Archivo');
await p.close();

console.log('\n9) La cobertura no sale de la hoja, el celular encuadra el plano, el recorte de una patente y el botón para bajarla');
p = await pagina(1440, 900); await p.waitForFunction(() => /Cubierto/.test(document.querySelector('#estado').textContent), null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(300);
{ // puntos a 2,5 m de la hoja (más allá de la sombra del papel) que alguna cámara alcanza: tienen que quedar del color de la mesa
  const r = await p.evaluate(() => { const C = window.__camaras, cv = document.querySelector('#plano'), g = cv.getContext('2d'), k = cv.width / cv.getBoundingClientRect().width, pl = C.P.plano, W = cv.width / k, H = cv.height / k;
    const px = (sx, sy) => g.getImageData(Math.round(sx * k), Math.round(sy * k), 1, 1).data, mesa = px(4, 4), ptos = [];
    for (let t = 0.5; t < Math.max(pl.ancho, pl.alto); t += 1) ptos.push([t, -2.5], [t, pl.alto + 2.5], [-2.5, t], [pl.ancho + 2.5, t]);
    let alcanzados = 0, pintados = 0;
    for (const [x, y] of ptos) { const sx = C.plano.X(x), sy = C.plano.Y(y); if (sx < 8 || sy < 8 || sx > W - 8 || sy > H - 8) continue;
      if (!C.P.camaras.some(c => { const v = C.plano.nivelEn(c, x, y); return v && v.nivel >= 0; })) continue;
      alcanzados++; const q = px(sx, sy); if (Math.abs(q[0] - mesa[0]) + Math.abs(q[1] - mesa[1]) + Math.abs(q[2] - mesa[2]) + Math.abs(q[3] - mesa[3]) > 6) pintados++; }
    return { alcanzados, pintados }; });
  ok(r.alcanzados > 5 && r.pintados === 0, `afuera de la hoja no se pinta cobertura (${r.alcanzados} puntos afuera que las cámaras alcanzan, ${r.pintados} pintados)`); }
{ const q = await enPlano(p, 46.5, 22); await p.mouse.click(q[0], q[1]); } await p.waitForTimeout(300);
const modos = () => p.evaluate(() => [...document.querySelectorAll('#pcuerpo [data-a="cuerpo"]')].map(b => b.textContent.trim()).join(' | '));
ok(await modos() === 'Patente | Vehículo', `CAM 4 mirando la patente: el recorte dice «${await modos()}»`);
await p.selectOption('#pcuerpo select[data-k="objetivo"]', await p.evaluate(() => window.__camaras.P.personas[0].id)); await p.waitForTimeout(300);
ok(await modos() === 'Cara | Cuerpo', `y mirando a una persona vuelve a «${await modos()}»`);
ok(await p.evaluate(() => { const a = document.querySelector('#bBajar'); return !!a.offsetParent && a.getAttribute('href') === '../../camaras/#bajar' && new URL(a.href).pathname === '/ondi/camaras/' && /sin internet/.test(a.textContent); }), 'botón «Usala sin internet» arriba, lleva a /ondi/camaras/#bajar');
await p.close();
p = await pagina(1440, 900, 'light', URL0, () => { window.__ondiUI = 'prueba'; });
ok(await p.evaluate(() => !document.querySelector('#bBajar').offsetParent && !document.querySelector('#menuArchivo [data-a="bajar"]')), 'adentro del programa no aparece ni el botón ni la opción para bajarlo'); await p.close();
p = await pagina(390, 844);
const caja = () => p.evaluate(() => { const C = window.__camaras, cv = document.querySelector('#plano').getBoundingClientRect(), pl = C.P.plano;
  return { arriba: cv.top + C.plano.Y(0), abajo: cv.top + C.plano.Y(pl.alto), izq: cv.left + C.plano.X(0), der: cv.left + C.plano.X(pl.ancho), techo: document.querySelector('#leyenda').getBoundingClientRect().bottom, piso: document.querySelector('#rail').getBoundingClientRect().top }; });
{ const k = await caja(); ok(k.arriba >= k.techo && k.abajo <= k.piso && k.izq >= 0 && k.der <= 390 && Math.abs((k.arriba + k.abajo) / 2 - (k.techo + k.piso) / 2) < 8, `celular: el plano entero y centrado entre la barra de arriba y las herramientas (${Math.round(k.arriba)}–${Math.round(k.abajo)} px, lugar libre ${Math.round(k.techo)}–${Math.round(k.piso)} px)`); }
await p.click('#asa'); await p.waitForTimeout(700);
{ const k = await caja(); ok(k.arriba >= k.techo - 1 && k.abajo <= k.piso + 1 && k.izq >= 0 && k.der <= 390, `con la hoja abierta el plano se vuelve a encuadrar arriba (${Math.round(k.arriba)}–${Math.round(k.abajo)} px, herramientas en ${Math.round(k.piso)} px)`); }
await p.click('#asa'); await p.waitForTimeout(700);
{ const k = await caja(); ok(Math.abs((k.arriba + k.abajo) / 2 - (k.techo + k.piso) / 2) < 8, 'y al cerrarla vuelve a usar todo el alto'); }
await p.close();

console.log('\n10) «Mirar a» al pasar de una cámara a otra, y el encuadre cuando el lienzo cambia de tamaño');
p = await pagina(1440, 900);
const idDe = n => p.evaluate(n => { const P = window.__camaras.P; return ([...P.personas, ...P.vehiculos].find(o => o.nombre === n || o.patente === n) || {}).id; }, n);
const mira = () => p.inputValue('#pcuerpo select[data-k="objetivo"]'), clicEn = async (x, y) => { const q = await enPlano(p, x, y); await p.mouse.click(q[0], q[1]); await p.waitForTimeout(300); };
await clicEn(18.5, 21.3); ok(await mira() === await idDe('Persona 1'), 'CAM 1 mira a Persona 1');
await clicEn(46.5, 22); const sca = await idDe('SCA 3051');
ok(await mira() === sca, 'al pasar a la CAM 4, donde Persona 1 queda fuera de la imagen, «Mirar a» pasa a la patente SCA 3051 (lo más cercano que se ve)');
{ const g = await p.evaluate(() => [...document.querySelectorAll('#pcuerpo select[data-k="objetivo"] optgroup')].map(x => x.label + ': ' + [...x.querySelectorAll('option')].map(o => o.textContent.split(' · ')[0]).join(', ')).join(' | '));
  ok(/^Se ven desde esta cámara: Patente SCA 3051, Persona 3 \| No se ven desde esta cámara: /.test(g), 'la lista separa lo que se ve de lo que no: ' + g); }
await p.keyboard.press('Enter'); await esperar3D(p, '#gCarga').catch(() => {}); await p.waitForTimeout(200);
{ const t = await p.textContent('#gT'); ok(await p.inputValue('#gObj') === sca && /SCA 3051/.test(t) && !/fuera de la imagen/i.test(t), 'y la vista grande también: la patente adentro de la imagen (' + t.replace(/\s+/g, ' ').slice(0, 60) + '…)'); }
await p.click('#dlgVista [data-c]'); await p.waitForTimeout(200);
await p.selectOption('#pcuerpo select[data-k="objetivo"]', await idDe('Persona 3')); await p.waitForTimeout(200);
await clicEn(35.5, 21.6); ok(await mira() === await idDe('Persona 3'), 'si lo que se mira también se ve desde la otra cámara (Persona 3 desde la CAM 2), queda');
await p.evaluate(() => window.__camaras.plano.zoomEn(1.6)); { const s1 = await p.evaluate(() => window.__camaras.plano.vista.s);
  await p.setViewportSize({ width: 1280, height: 860 }); await p.waitForTimeout(400); ok(Math.abs(await p.evaluate(() => window.__camaras.plano.vista.s) - s1) < 1e-6, 'si la persona acercó la vista, cambiar el tamaño de la ventana no se la toca'); }
await p.click('#zoom [data-z="ajustar"]'); await p.waitForTimeout(400); { const s2 = await p.evaluate(() => window.__camaras.plano.vista.s);
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400); const s3 = await p.evaluate(() => window.__camaras.plano.vista.s); ok(s3 > s2 * 1.05, `con la vista sin tocar, al agrandar la ventana el plano se vuelve a encuadrar (${s2.toFixed(1)} → ${s3.toFixed(1)} px/m)`); }
await p.close();
p = await pagina(390, 844, 'light', URL0 + '?en=ondi&tema=claro');
await p.evaluate(() => { document.querySelector('#lienzo').style.display = 'none'; }); await p.waitForTimeout(250);
await p.evaluate(() => { const C = window.__camaras; C.plano.vista = { s: 20, tx: 40, ty: 40 }; C.plano.ajustar(); });   // como al abrir: la vista de arranque y el encuadre antes de la primera medida
await p.evaluate(() => { document.querySelector('#lienzo').style.display = ''; }); await p.waitForTimeout(600);
{ const k = await caja(); ok(k.izq >= 0 && k.der <= 390 && k.der - k.izq > 300 && Math.abs((k.arriba + k.abajo) / 2 - (k.techo + k.piso) / 2) < 8, `si el primer encuadre llegó con el lienzo sin medir, se encuadra cuando lo mide (${Math.round(k.der - k.izq)} px de ancho)`); }
await p.close();
{ const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 390, height: 844 } }); await ctx.addInitScript(SIN_GUIA); mirarAfuera(ctx); const q = await ctx.newPage(); q.on('pageerror', e => errores.push(e.message));
  await q.goto(URL0.replace(`/ondi/${HERR}/camaras/`, '/__marco/')); const fr = await (await q.$('#f')).contentFrame();
  await fr.waitForFunction(() => window.__camaras && window.__camaras.P, null, { timeout: 20000 }); await q.waitForTimeout(800);
  await q.evaluate(() => { document.getElementById('f').style.display = 'block'; }); await q.waitForTimeout(800);
  const k = await fr.evaluate(() => { const C = window.__camaras, pl = C.P.plano; return { izq: C.plano.X(0), der: C.plano.X(pl.ancho), W: C.plano.ancho, regla: document.querySelector('#regla').textContent.trim() }; });
  ok(k.izq >= 0 && k.der <= k.W && k.der - k.izq > 300, `adentro de Ondi web, escondida al abrir y mostrada después en 390 px: el plano entero (${Math.round(k.der - k.izq)} px de ancho, regla de ${k.regla})`); await ctx.close(); }

console.log('\n11) Capturas (compu, tablet y celular; claro y oscuro) con una cámara elegida y su vista 3D');
for (const [w, h, esq] of [[1440, 900, 'light'], [1440, 900, 'dark'], [1024, 768, 'light'], [1024, 768, 'dark'], [390, 844, 'light'], [390, 844, 'dark']]) {
  p = await pagina(w, h, esq); await p.waitForTimeout(600); await p.screenshot({ path: path.join(CAPS, `plano-${w}-${esq}.png`) });
  const anchoDoc = await p.evaluate(() => document.documentElement.scrollWidth); ok(anchoDoc <= w, `${w} px ${esq}: sin desborde horizontal (${anchoDoc} px)`);
  const q = await enPlano(p, 18.5, 21.3); await p.mouse.click(q[0], q[1]); if (w <= 820) await p.click('#asa'); await esperar3D(p).catch(() => {}); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(CAPS, `camara-${w}-${esq}.png`) });
  const cortes = await p.evaluate(() => [...document.querySelectorAll('#panel .f > span, #panel .dato span, #panel .dato b, .ptabs button, .top button, .rail .h')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis').map(e => e.textContent.trim()).slice(0, 5));
  ok(!cortes.length, `${w} px ${esq}: sin texto cortado en el panel${cortes.length ? ' (' + cortes.join(' | ') + ')' : ''}`);
  if (w === 1440 && esq === 'light') { await p.keyboard.press('Enter'); await esperar3D(p, '#gCarga').catch(() => {}); await p.waitForTimeout(300); await p.screenshot({ path: path.join(CAPS, 'vista-grande-dia.png') });
    await p.click('[data-gm="noche"]'); await p.waitForTimeout(200); await esperar3D(p, '#gCarga').catch(() => {}); await p.waitForTimeout(300); await p.screenshot({ path: path.join(CAPS, 'vista-grande-noche.png') }); }
  await p.close(); }

ok(!afuera.size, 'no pide nada a otro servidor (ni CDN ni Google Fonts)' + (afuera.size ? ': ' + [...afuera].slice(0, 4).join(' | ') : ''));
ok(!errores.length, 'sin errores en la consola' + (errores.length ? ': ' + [...new Set(errores)].slice(0, 4).join(' | ') : ''));
await b.close(); srv.close(); console.log(`\nCapturas en ${CAPS}`); console.log(fallas ? `\n${fallas} cosas fallaron.\n` : '\nTodo bien.\n'); process.exit(fallas ? 1 : 0);
