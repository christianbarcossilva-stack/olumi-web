// Ondi Cámaras · prueba en el navegador de lo sumado el 18/12 (Playwright, Chromium sin pantalla, WebGL por software).
//   HERR=herr-beta node servidor/pruebas/herr/camaras/mejoras.mjs [carpeta de capturas]
// Catálogo ampliado y consumo de la hoja, la cámara de costado (arrastrar altura e inclinación, deshacer), copiar y pegar (también
// en otro proyecto), sugerir una cámara para una zona y ponerla, la lista de materiales (sacar, agregar, bajar la planilla), el
// mosaico como en el grabador, importar un DXF, guardar un modelo propio, el informe con el mosaico y los materiales, idiomas
// (inglés y portugués, y adentro de Ondi el idioma de Ondi), sin desbordes ni errores en compu, tablet y celular, claro y oscuro.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const HERR = process.env.HERR || 'herr-beta';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..'), CAPS = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'ondi-camaras-mejoras')); fs.mkdirSync(CAPS, { recursive: true });
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.woff2': 'font/woff2' };
const MARCO = `<!doctype html><meta charset="utf-8"><title>Ondi web</title><body style="margin:0"><iframe id="f" style="border:0;width:100vw;height:100vh" src="/ondi/${HERR}/camaras/?en=ondi&tema=oscuro"></iframe></body>`;
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/__marco/') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(MARCO); return; }
  if (f.endsWith('/')) f += 'index.html'; const p = path.join(RAIZ, f); if (!p.startsWith(RAIZ) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const ORIG = `http://127.0.0.1:${srv.address().port}`, URL0 = `${ORIG}/ondi/${HERR}/camaras/`;
let fallas = 0; const ok = (c, m) => { console.log((c ? '  bien  ' : '  FALLA ') + m); if (!c) fallas++; };
const b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errores = [];
async function pagina(w = 1440, h = 900, esquema = 'light', url = URL0, antes = null) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: esquema, acceptDownloads: true, hasTouch: w < 800, locale: 'es-UY' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ondi.camaras.guia', '1'); } catch (e) {} }); if (antes) await ctx.addInitScript(antes);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => errores.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_|accounts\.google/.test(m.text())) errores.push(m.text()); });
  await p.goto(url); if (!url.includes('__marco')) { await p.waitForFunction(() => window.__camaras && window.__camaras.P, null, { timeout: 30000 }); await p.waitForTimeout(500); } return p; }
const P = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__camaras.P)));
const enPlano = (p, x, y) => p.evaluate(([x, y]) => { const C = window.__camaras, r = document.querySelector('#plano').getBoundingClientRect(); return [r.left + C.plano.X(x), r.top + C.plano.Y(y)]; }, [x, y]);
const clicPlano = async (p, x, y, op) => { const q = await enPlano(p, x, y); await p.mouse.click(q[0], q[1], op); await p.waitForTimeout(300); };
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

console.log('\n1) Catálogo ampliado y consumo de la hoja');
let p = await pagina(); let d = await P(p);
await clicPlano(p, d.camaras[0].x, d.camaras[0].y);
const marcas = await p.$$eval('[data-k="cam.marca"] option', o => o.map(x => x.textContent));
ok(['Hikvision', 'Dahua', 'Intelbras', 'Uniview', 'TP-Link VIGI', 'Hanwha Vision', 'Ubiquiti UniFi', 'Axis', 'Reolink', 'Genérica'].every(m => marcas.includes(m)), 'marcas: ' + marcas.join(', '));
await p.selectOption('[data-k="cam.marca"]', 'intelbras'); await p.waitForTimeout(300);
const mods = await p.$$eval('[data-k="cam.modelo"] option', o => o.map(x => x.textContent)); ok(mods.length >= 4, `Intelbras: ${mods.length} modelos (${mods.map(x => x.split(' · ')[0]).join(', ')})`);
await p.selectOption('[data-k="cam.modelo"]', 'intelbras-1230b-fcap'); await p.waitForTimeout(300);
ok(/13,1 W/.test(await p.textContent('.ficha')) && /IP67/.test(await p.textContent('.ficha')), 'la ficha del modelo muestra el consumo y la protección de la hoja: ' + (await p.textContent('.ficha')).replace(/\s+/g, ' '));
await p.click('[data-t="grab"]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => [...document.querySelectorAll('.tabla-g.w [role=row]')].some(r => /VIP 1230 B FC\+ AP/.test(r.textContent) && /de la hoja/.test(r.textContent))), 'en Grabación, ese consumo figura «de la hoja» (no estimado)');
await p.keyboard.press(mod + '+z'); await p.keyboard.press(mod + '+z'); await p.waitForTimeout(300);

console.log('\n2) La cámara de costado: arrastrar la inclinación y la altura');
d = await P(p); await clicPlano(p, d.camaras[0].x, d.camaras[0].y); await p.evaluate(() => document.querySelector('#perfil').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
const c0 = (await P(p)).camaras[0], bx = await (await p.$('#perfil .perfil svg')).boundingBox();
await p.mouse.move(bx.x + bx.width * 0.55, bx.y + bx.height * 0.85); await p.mouse.down(); await p.mouse.move(bx.x + bx.width * 0.35, bx.y + bx.height * 0.88, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300);
const c1 = (await P(p)).camaras[0]; ok(c1.incl > c0.incl + 3, `arrastrar abajo y más cerca inclina más: ${c0.incl}° → ${c1.incl}°`);
const cam = await p.evaluate(() => { const r = document.querySelector('[data-perfil-cam]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
await p.mouse.move(cam[0], cam[1]); await p.mouse.down(); await p.mouse.move(cam[0], cam[1] - 25, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300);
const c2 = (await P(p)).camaras[0]; ok(c2.alto > c1.alto + 0.3, `arrastrar la cámara hacia arriba la sube: ${c1.alto} → ${c2.alto} m`);
await p.keyboard.press(mod + '+z'); await p.keyboard.press(mod + '+z'); await p.waitForTimeout(300); const c3 = (await P(p)).camaras[0];
ok(c3.incl === c0.incl && c3.alto === c0.alto, 'con Ctrl Z vuelve a como estaba (cada arrastre es un paso)');
await p.screenshot({ path: path.join(CAPS, 'perfil.png') });

console.log('\n3) Copiar y pegar');
const n0 = (await P(p)).camaras.length; await p.keyboard.press(mod + '+c'); { const q = await enPlano(p, 40, 4); await p.mouse.move(q[0], q[1]); } await p.keyboard.press(mod + '+v'); await p.waitForTimeout(300);
d = await P(p); const nueva = d.camaras[d.camaras.length - 1];
ok(d.camaras.length === n0 + 1 && Math.abs(nueva.x - 40) < 0.1 && Math.abs(nueva.y - 4) < 0.1 && nueva.modelo === d.camaras[0].modelo && /^CAM \d+$/.test(nueva.nombre), `pegada donde está el mouse, con otro nombre (${nueva.nombre} en ${nueva.x}, ${nueva.y})`);
await p.click('#bArchivo'); await p.click('[data-a="nuevo"]'); await p.fill('#nNom', 'Otro proyecto'); await p.click('[data-o="blanco"] b'); await p.waitForTimeout(400);
{ const q = await enPlano(p, 10, 10); await p.mouse.move(q[0], q[1]); } await p.keyboard.press(mod + '+v'); await p.waitForTimeout(300); d = await P(p);
ok(d.nombre === 'Otro proyecto' && d.camaras.length === 1 && d.camaras[0].modelo === nueva.modelo, 'se puede pegar en otro proyecto');
await p.click('#bArchivo'); await p.click('[data-a="ejemplo"]'); await p.waitForTimeout(600);

console.log('\n4) Sugerir una cámara para una zona y ponerla');
d = await P(p); const z = d.zonas[0]; await clicPlano(p, z.x, z.y);
await p.click('[data-a="sugerir"]'); await p.waitForSelector('[data-a="ponerSug"]', { timeout: 90000 });
const sugs = await p.$$eval('.sug .item', l => l.map(x => x.textContent.replace(/\s+/g, ' ')));
ok(sugs.length >= 1 && /100 %|9\d %/.test(sugs[0]), `propone ${sugs.length}: ${sugs[0]}`);
ok(await p.evaluate(() => !!window.__camaras.plano.fantasma), 'la sugerida se ve punteada en el plano antes de ponerla');
await p.screenshot({ path: path.join(CAPS, 'sugerir.png') });
const antes = (await P(p)).camaras.length; await p.click('[data-a="ponerSug"][data-v="0"]'); await p.waitForTimeout(1200);
d = await P(p); ok(d.camaras.length === antes + 1 && !(await p.evaluate(() => window.__camaras.plano.fantasma)), `puesta: ${d.camaras[d.camaras.length - 1].nombre}`);
await p.keyboard.press('Escape'); await clicPlano(p, z.x, z.y); await p.waitForFunction(() => /Cumple/.test(document.querySelector('#zonaRes')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
ok(/Cumple/.test(await p.textContent('#zonaRes')), 'y la zona ahora cumple: ' + (await p.textContent('#zonaRes .zres')).replace(/\s+/g, ' '));
await p.keyboard.press(mod + '+z'); await p.waitForTimeout(300); ok((await P(p)).camaras.length === antes, 'Ctrl Z la saca');

console.log('\n5) Lista de materiales');
await p.keyboard.press('Escape'); await p.click('[data-t="grab"]'); await p.waitForTimeout(300);
const filas = await p.$$eval('#secBom .bom-f', l => l.length); ok(filas >= 10, `${filas} renglones: cámaras, grabador, discos, switch, cable, cajas, conectores, capuchones y cordones`);
await p.click('#secBom [data-a="bomQuitar"][data-v="capuchon"]'); await p.waitForTimeout(200);
await p.click('#secBom [data-a="bomSumar"]'); await p.waitForTimeout(200); await p.keyboard.type('Poste de 4 m'); await p.keyboard.press('Tab'); await p.keyboard.press('Control+a'); await p.keyboard.type('2'); await p.keyboard.press('Tab'); await p.waitForTimeout(200);
d = await P(p); ok(d.bom.ocultos.includes('capuchon') && d.bom.extra.length === 1 && d.bom.extra[0].item === 'Poste de 4 m' && d.bom.extra[0].cant === 2, 'se saca un renglón y se agrega uno a mano (quedan en el proyecto)');
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#secBom [data-a="bomCSV"]')]); const csvF = path.join(CAPS, await dl.suggestedFilename()); await dl.saveAs(csvF); const csv = fs.readFileSync(csvF, 'utf8');
ok(/materiales\.csv$/.test(csvF) && csv.includes('Agregado a mano;Poste de 4 m;2;u.') && !/Capuchones/.test(csv) && /Grabador de video en red/.test(csv), `planilla ${path.basename(csvF)}: ${csv.trim().split('\r\n').length - 1} renglones, con el agregado y sin el sacado`);
await p.evaluate(() => document.querySelector('#secBom').scrollIntoView()); await p.screenshot({ path: path.join(CAPS, 'materiales.png') });

console.log('\n6) El mosaico, como en el grabador');
await p.click('#bMosaico'); await p.waitForFunction(() => document.querySelector('#mzPng') && !document.querySelector('#mzPng').disabled, null, { timeout: 400000 });
const mz = await p.evaluate(() => [...document.querySelectorAll('.mz canvas')].map(c => { const g = c.getContext('2d'), a = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < a.length; i += 4 * 101) s += a[i] + a[i + 1] + a[i + 2]; return { w: c.width, luz: s / (a.length / (4 * 101)) / 3 }; }));
ok(mz.length === 5 && mz.every(q => q.w >= 480 && q.luz > 30), `cinco cámaras dibujadas (${mz.map(q => q.w + ' px').join(', ')})`);
ok(await p.$$eval('.mz-c .nivel', l => l.length) >= 4, 'debajo de cada una, qué nivel le da a la cara o la patente');
await p.screenshot({ path: path.join(CAPS, 'mosaico.png') });
const [dm] = await Promise.all([p.waitForEvent('download'), p.click('#mzPng')]); ok(/mosaico-dia\.jpg$/.test(await dm.suggestedFilename()), 'se guarda como una imagen: ' + await dm.suggestedFilename());
await p.click('#dlgVista [data-c]'); await p.waitForTimeout(300);

console.log('\n7) Plano DXF');
const dxf = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
for (const [a, b2, c, e] of [[0, 0, 30000, 0], [30000, 0, 30000, 20000], [30000, 20000, 0, 20000], [0, 20000, 0, 0], [12000, 0, 12000, 8000]]) dxf.push('0', 'LINE', '8', 'A-MUROS', '10', a, '20', b2, '11', c, '21', e);
dxf.push('0', 'LINE', '8', 'MUEBLES', '10', 2000, '20', 2000, '11', 5000, '21', 2000, '0', 'ENDSEC', '0', 'EOF'); const dxfF = path.join(CAPS, 'galpon.dxf'); fs.writeFileSync(dxfF, dxf.join('\n'));
await p.click('#bArchivo'); await p.click('[data-a="nuevo"]'); await p.click('[data-o="blanco"] b'); await p.waitForTimeout(300);
await p.setInputFiles('#fPlano', dxfF); await p.waitForSelector('#dlg .capa', { timeout: 10000 });
ok(await p.evaluate(() => document.querySelector('[data-capa="A-MUROS"]').checked && !document.querySelector('[data-capa="MUEBLES"]').checked), 'reconoce la capa de muros por el nombre');
ok(/30 m × 20 m/.test(await p.textContent('#xRes')), 'medida: ' + await p.textContent('#xRes'));
await p.screenshot({ path: path.join(CAPS, 'dxf.png') }); await p.click('#dlg [value="si"]'); await p.waitForTimeout(800);
d = await P(p); ok(d.paredes.length === 5 && d.plano.ancho === 32 && d.plano.alto === 22 && d.plano.fondo && Math.abs(d.plano.fondo.w / d.plano.fondo.ppm - 32) < 0.1, `5 paredes, plano de ${d.plano.ancho} × ${d.plano.alto} m con el dibujo de fondo a escala (sin marcar la escala)`);

console.log('\n8) Guardar un modelo propio');
await p.keyboard.press('c'); await clicPlano(p, 15, 10); await p.selectOption('[data-k="cam.marca"]', 'gen'); await p.waitForTimeout(300);
await p.click('[data-a="guardarMio"]'); await p.fill('#mMod', 'Mi bala 4 MP'); await p.fill('#mW', '6,5'); await p.click('#dlg [value="si"]'); await p.waitForTimeout(400);
d = await P(p); const cm = d.camaras[d.camaras.length - 1]; ok(/^mio-/.test(cm.modelo) && !cm.gen, 'la cámara pasa a ser «Mi bala 4 MP», de Mis modelos');
ok((await p.$$eval('[data-k="cam.marca"] option', o => o.map(x => x.textContent))).includes('Mis modelos'), 'y aparece la marca «Mis modelos»');
const ex = await p.evaluate(() => JSON.parse(window.__camaras.E.exportar(window.__camaras.P, null))); ok(ex.proyecto.mios && ex.proyecto.mios[0].modelo === 'Mi bala 4 MP' && ex.proyecto.mios[0].w === 6.5, 'el .ondicam lo lleva adentro');

console.log('\n9) El informe: mosaico y materiales');
await p.click('#bArchivo'); await p.click('[data-a="ejemplo"]'); await p.waitForTimeout(800); await p.click('[data-t="grab"]'); await p.waitForTimeout(300); await p.click('#secBom [data-a="bomSumar"]'); await p.waitForTimeout(300); await p.keyboard.type('Poste de 4 m'); await p.keyboard.press('Tab'); await p.waitForTimeout(200);
await p.keyboard.press(mod + '+p'); await p.waitForSelector('#iOk'); const t0 = Date.now(); const [di] = await Promise.all([p.waitForEvent('download', { timeout: 600000 }), p.click('#iOk')]);
const pdfF = path.join(CAPS, 'informe.pdf'); await di.saveAs(pdfF); let txt = ''; try { txt = execFileSync('pdftotext', ['-layout', pdfF, '-'], { encoding: 'utf8' }); } catch (e) {}
ok(/Así se ve en el grabador/.test(txt) && /Poste de 4 m/.test(txt) && /Caja de conexión estanca/.test(txt) && /De costado/.test(txt), `PDF en ${Math.round((Date.now() - t0) / 1000)} s con el mosaico, la cámara de costado y la lista de materiales con lo agregado`);
await p.close();

console.log('\n10) Idiomas');
for (const [lg, want] of [['en', ['File', 'Cameras', 'Recording', 'Multiview']], ['pt', ['Arquivo', 'Câmeras', 'Gravação', 'Mosaico']]]) {
  const q = await pagina(1440, 900, 'light', URL0 + '?idioma=' + lg); await q.waitForTimeout(800);
  const top = await q.evaluate(() => document.querySelector('.top').textContent + ' ' + document.querySelector('#ptabs').textContent);
  ok(want.every(w => top.includes(w)), `${lg}: ${want.join(', ')}`);
  d = await P(q); await clicPlano(q, d.camaras[0].x, d.camaras[0].y); await q.waitForTimeout(500);
  const pan = await q.textContent('#pcuerpo'); ok(!/Montaje|Inclinación|Lo que ve|Rumbo/.test(pan), `${lg}: el panel de la cámara está traducido`);
  await q.fill('[data-k="cam.alto"]', lg === 'en' ? '3.5' : '3,5'); await q.press('[data-k="cam.alto"]', 'Enter'); await q.waitForTimeout(300); ok((await P(q)).camaras[0].alto === 3.5, `${lg}: los números se escriben como en el idioma (${lg === 'en' ? '3.5' : '3,5'})`);
  await q.screenshot({ path: path.join(CAPS, `idioma-${lg}.png`) }); await q.close(); }
{ const q = await pagina(1440, 900, 'dark', ORIG + '/__marco/', () => { try { localStorage.setItem('ondi.idioma', 'en'); localStorage.setItem('ondi.camaras.guia', '1'); } catch (e) {} });
  const fr = await (await q.waitForSelector('#f')).contentFrame(); await fr.waitForFunction(() => window.__camaras && window.__camaras.P, null, { timeout: 30000 }); await q.waitForTimeout(800);
  ok(/File/.test(await fr.textContent('#bArchivo')) && await fr.evaluate(() => document.documentElement.classList.contains('en-ondi')), 'adentro de Ondi toma el idioma de Ondi (inglés)');
  ok(await fr.evaluate(() => getComputedStyle(document.querySelector('#bMosaico')).display !== 'none'), 'el mosaico también adentro de Ondi');
  await q.screenshot({ path: path.join(CAPS, 'en-ondi.png') }); await q.close(); }

console.log('\n11) Sin desbordes ni errores: compu, tablet y celular, claro y oscuro');
for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]]) for (const esq of ['light', 'dark']) {
  const q = await pagina(w, h, esq); await q.waitForTimeout(600); d = await P(q);
  if (w < 800) { const s = await enPlano(q, d.camaras[0].x, d.camaras[0].y); await q.touchscreen.tap(s[0], s[1]); await q.waitForTimeout(400); await q.evaluate(() => document.querySelector('#asa').click()); await q.waitForTimeout(500); }
  else await clicPlano(q, d.camaras[0].x, d.camaras[0].y);
  const r = await q.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, fuera: [...document.querySelectorAll('.top *, .perfil, .ficha')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).length, letra: getComputedStyle(document.body).fontFamily }));
  ok(r.sw <= r.iw && !r.fuera && /Barlow/.test(r.letra), `${w}×${h} ${esq}: sin desborde, letra Barlow`);
  if (w === 390 || (w === 1440 && esq === 'dark')) await q.screenshot({ path: path.join(CAPS, `pantalla-${w}-${esq}.png`) });
  await q.close(); }
ok(!errores.length, 'sin errores en la consola' + (errores.length ? ': ' + [...new Set(errores)].slice(0, 4).join(' | ') : ''));

await b.close(); srv.close();
console.log(fallas ? `\n${fallas} cosas fallaron.\n` : '\nTodo bien.\n'); process.exit(fallas ? 1 : 0);
