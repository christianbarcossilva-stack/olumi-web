// Ondi Cámaras · prueba de lo que se sumó en la segunda vuelta, con Playwright (Chromium sin pantalla, WebGL por software).
//   node servidor/pruebas/herr/camaras/flujo.mjs [carpeta de capturas]
// La guía de la primera vez, las zonas pedidas, el rack y el cable, el panel de grabación, los sonidos, la vista grande en
// una ventana baja (1470 × 727), el informe en PDF (lo baja, lo revisa con pdftotext y lo pasa a PNG página por página) y
// «Guardar en Ondi» con una página de arriba falsa que hace de Ondi web. Sale con 1 si algo falla.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const HERR = process.env.HERR || 'herr';   // HERR=herr-beta prueba la versión en prueba
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..'), CAPS = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'ondi-camaras-capturas')); fs.mkdirSync(CAPS, { recursive: true });
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json' };
// /__padre/ hace de Ondi web: la herramienta adentro (?en=ondi) y un Ondi de mentira que guarda en memoria y contesta por postMessage
const PADRE = `<!doctype html><meta charset="utf-8"><title>Ondi web de prueba</title><body style="margin:0"><iframe id="f" style="border:0;width:100vw;height:100vh" src="/ondi/${HERR}/camaras/?en=ondi&tema=claro"></iframe>
<script>
window.recibidos = []; window.guardados = {}; window.modo = 'ok'; let n = 0; const f = document.getElementById('f');
addEventListener('message', e => { if (e.source !== f.contentWindow || e.origin !== location.origin) return; const m = e.data; recibidos.push(m); const r = o => f.contentWindow.postMessage(o, location.origin);
  if (m.ondi === 'guardar') { if (modo === 'error') return r({ ondi: 'error', texto: 'No hay conexión con Ondi (prueba).' }); if (modo === 'cancelar') return r({ ondi: 'error', texto: '', cancelado: true });
    const id = m.id || ('org:' + (++n)); guardados[id] = m; r({ ondi: 'guardado', id, cliente: 'Cliente de prueba', nombre: window.nombreOndi || m.nombre }); }
  if (m.ondi === 'lista') r({ ondi: 'lista', items: Object.entries(guardados).map(([id, g]) => ({ id, nombre: g.nombre, cliente: 'Cliente de prueba', fecha: new Date().toISOString(), mini: g.mini })) });
  if (m.ondi === 'abrir') { const g = guardados[m.id]; r(g ? { ondi: 'abrir', id: m.id, nombre: g.nombre, datos: g.datos } : { ondi: 'error', texto: 'Ese proyecto ya no está.' }); } });
</script>`;
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]);
  if (f === '/__padre/') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(PADRE); return; } if (f.endsWith('/')) f += 'index.html';
  const p = path.join(RAIZ, f); if (!p.startsWith(RAIZ) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const ORIG = `http://127.0.0.1:${srv.address().port}`, URL0 = ORIG + `/ondi/${HERR}/camaras/`;
let fallas = 0; const ok = (c, m) => { console.log((c ? '  bien  ' : '  FALLA ') + m); if (!c) fallas++; };
const b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errores = [], afuera = new Set();
// los sonidos se anotan en vez de sonar
const SONIDOS = () => { window.__sonidos = []; Object.defineProperty(window, 'UTsonido', { configurable: true, get() { return { tocar: n => window.__sonidos.push(n) }; }, set() {} }); };
const SIN_GUIA = () => { try { localStorage.setItem('ondi.camaras.guia', '1'); } catch (e) {} };
async function contexto(w = 1440, h = 900, ...inits) { const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: w, height: h }, acceptDownloads: true }); for (const f of inits) await ctx.addInitScript(f);
  ctx.on('request', q => { const u = q.url(); if (!u.startsWith(ORIG) && !/^(data|blob|about):/.test(u)) afuera.add(u); }); return ctx; }
async function abrir(ctx, url = URL0) { const p = await ctx.newPage(); p.on('pageerror', e => errores.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_TUNNEL|ERR_PROXY|accounts\.google/.test(m.text())) errores.push(m.text()); });
  await p.goto(url); return p; }
const listo = p => p.waitForFunction(() => window.__camaras && window.__camaras.P, null, { timeout: 20000 });
const P = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__camaras.P)));
const enPlano = (p, x, y) => p.evaluate(([x, y]) => { const C = window.__camaras, r = document.querySelector('#plano').getBoundingClientRect(); return [r.left + C.plano.X(x), r.top + C.plano.Y(y)]; }, [x, y]);
const arrastrar = async (p, a, z) => { const A = await enPlano(p, ...a), Z = await enPlano(p, ...z); await p.mouse.move(A[0], A[1]); await p.mouse.down(); await p.mouse.move((A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2, { steps: 4 }); await p.mouse.move(Z[0], Z[1], { steps: 4 }); await p.mouse.up(); };
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

console.log('\n1) La guía de la primera vez');
let ctx = await contexto(1440, 900, SONIDOS), p = await abrir(ctx); await listo(p); await p.waitForTimeout(400);
ok(await p.isVisible('.guia') && /1 de 4/.test(await p.textContent('.guia')), 'la primera vez aparece la guía (1 de 4): ' + (await p.textContent('.guia h3')));
ok(await p.evaluate(() => document.querySelector('#bArchivo').classList.contains('guia-foco')), 'y marca el botón Archivo');
await p.screenshot({ path: path.join(CAPS, 'guia-1.png') });
for (let i = 0; i < 3; i++) await p.click('.guia [data-g="si"]');
ok(/4 de 4/.test(await p.textContent('.guia')) && await p.evaluate(() => document.querySelector('[data-t="grab"]').classList.contains('guia-foco')), 'cuatro pasos; el último marca la pestaña Grabación');
await p.screenshot({ path: path.join(CAPS, 'guia-4.png') });
await p.click('.guia [data-g="si"]'); ok(!(await p.isVisible('.guia')), '«Listo» la cierra');
await p.reload(); await listo(p); await p.waitForTimeout(400); ok(!(await p.isVisible('.guia')), 'y no vuelve a salir');
await p.keyboard.press('?'); await p.click('[data-guia]'); ok(await p.isVisible('.guia'), 'se puede volver a ver desde la ayuda (?)'); await p.click('.guia [data-g="no"]'); ok(!(await p.isVisible('.guia')), '«Saltear» o la cruz la cierran');
await ctx.close();
ctx = await contexto(390, 844); p = await abrir(ctx); await listo(p); await p.waitForTimeout(400);
{ const r = await p.evaluate(() => { const g = document.querySelector('.guia').getBoundingClientRect(); return { izq: g.left, der: g.right, arriba: g.top, abajo: g.bottom }; }); ok(r.izq >= 0 && r.der <= 390 && r.abajo < 844 - 120, `en el celular entra en la pantalla, arriba (${Math.round(r.arriba)}–${Math.round(r.abajo)} px)`); }
await p.screenshot({ path: path.join(CAPS, 'guia-390.png') }); await ctx.close();

console.log('\n2) Zonas pedidas, rack y cable, sonidos');
ctx = await contexto(1440, 900, SIN_GUIA, SONIDOS); p = await abrir(ctx); await listo(p); await p.waitForTimeout(300);
await p.click('#bArchivo'); await p.click('[data-a="nuevo"]'); await p.fill('#nNom', 'Zonas'); await p.fill('#nW', '30'); await p.fill('#nH', '20'); await p.click('[data-o="blanco"] b'); await p.waitForTimeout(400);
await p.evaluate(() => { window.__sonidos.length = 0; });
await p.keyboard.press('c'); await arrastrar(p, [2, 10], [12, 10]); await p.waitForTimeout(300);
let d = await P(p); ok(d.camaras.length === 1, 'cámara puesta en (2, 10) mirando a +x');
ok(await p.evaluate(() => window.__sonidos.join(',')) === 'equipo,clic', 'suena «equipo» al ponerla y «clic» al soltar la mira: ' + await p.evaluate(() => window.__sonidos.join(',')));
await p.evaluate(() => { const c = window.__camaras.P.camaras[0]; Object.assign(c, { modelo: 'hik-2043g2-i', f: 4, alto: 3, rumbo: 0, incl: 15 }); window.__camaras.plano.invalidar('*'); });
await p.keyboard.press('z'); await arrastrar(p, [6.4, 9.4], [7.6, 10.6]); await p.waitForTimeout(700);
d = await P(p); const z = d.zonas[0]; ok(d.zonas.length === 1 && Math.abs(z.w - 1.2) < 0.06 && Math.abs(z.x - 7) < 0.06, `zona dibujada de ${z.w} × ${z.l} m en (${z.x}, ${z.y}), pide ${['Identificar', 'Reconocer', 'Observar', 'Detectar'][z.nivel]}`);
const estado = () => p.textContent('#zonaRes .zres span b');
ok(await estado() === 'Cumple', 'a 5 m de una cámara que identifica hasta 8 m: ' + (await p.textContent('#zonaRes .zres')).replace(/\s+/g, ' '));
await p.fill('input[data-k="zona.w"]', '20'); await p.press('input[data-k="zona.w"]', 'Enter'); await p.waitForTimeout(700);
{ const t = (await p.textContent('#zonaRes')).replace(/\s+/g, ' '), r = await p.evaluate(() => { const C = window.__camaras, z = C.P.zonas[0]; return C.plano.zonas().get(z.id); });
  ok(/No cumple|Casi/.test(await estado()) && r.pct < 95 && r.pct > 5, `estirada a 20 m de ancho ya no cumple: ${Math.floor(r.pct)} % (${t.slice(0, 50)}…)`); }
await p.fill('input[data-k="zona.w"]', '6'); await p.press('input[data-k="zona.w"]', 'Enter'); await p.waitForTimeout(300);
await p.click('[data-a="nivelZona"][data-v="3"]'); await p.waitForTimeout(700); ok(await estado() === 'Cumple', 'de 6 m de ancho y pidiendo solo Detectar, cumple: ' + (await p.textContent('#zonaRes .zres')).replace(/\s+/g, ' '));
await p.screenshot({ path: path.join(CAPS, 'zona.png') });
await p.click('[data-t="cams"]'); { const t = (await p.textContent('#pcuerpo .lista')).replace(/\s+/g, ' '); ok(/Zona 1\s*Detectar · a 1,6 m\s*(100|9[5-9]) %/.test(t), 'la pestaña Cámaras lista las zonas con su porcentaje: ' + t); }
await p.keyboard.press('g'); { const q = await enPlano(p, 1, 1); await p.mouse.click(q[0], q[1]); } await p.waitForTimeout(300); d = await P(p);
ok(d.rack && Math.abs(d.rack.x - 1) < 0.06, 'rack puesto con la herramienta G');
await p.click('[data-t="grab"]'); await p.waitForTimeout(200);
{ const g = await p.evaluate(() => window.__camaras.datosGrab()), c = d.camaras[0], esp = Math.ceil((Math.abs(c.x - d.rack.x) + Math.abs(c.y - d.rack.y) + c.alto + 1.5) * 1.1);
  ok(g.cable === esp && (await p.textContent('#pcuerpo')).includes(esp + ' m'), `cable estimado ${g.cable} m = (|Δx| + |Δy| + altura + 1,5) × 1,1, y se ve en el panel`); }
await p.evaluate(() => { window.__sonidos.length = 0; }); { const q = await enPlano(p, 1, 1); await p.mouse.click(q[0], q[1]); } await p.keyboard.press('Delete'); await p.waitForTimeout(200);
ok(!(await P(p)).rack && await p.evaluate(() => window.__sonidos.includes('saca')), 'Supr saca el rack y suena «saca»');
await p.evaluate(() => { window.__sonidos.length = 0; }); await p.setInputFiles('#fProyecto', { name: 'malo.ondicam', mimeType: 'application/json', buffer: Buffer.from('{"no":1}') }); await p.waitForTimeout(300);
ok(await p.evaluate(() => window.__sonidos.includes('no')) && /no es un proyecto/i.test(await p.textContent('#aviso')), 'un archivo que no es un proyecto avisa y suena «no»');
{ const r = await p.evaluate(() => document.querySelector('#aviso').getBoundingClientRect()); ok(r.height < 80, `el aviso es una línea, no un recuadro gigante (${Math.round(r.width)} × ${Math.round(r.height)} px)`); }
await ctx.close();

console.log('\n3) El panel de grabación');
ctx = await contexto(1440, 900, SIN_GUIA); p = await abrir(ctx); await listo(p); await p.waitForTimeout(300);
await p.click('[data-t="grab"]'); await p.waitForTimeout(200);
const G0 = await p.evaluate(() => window.__camaras.datosGrab());
ok(G0.canales === 8 && G0.disco && G0.estimadoBitrate && G0.estimadoW, `ejemplo de 5 cámaras: ${G0.necesario.toFixed(2)} TB, ${G0.disco.n} × ${G0.disco.tb} TB, grabador de ${G0.canales}, ${G0.w} W (estimados marcados)`);
await p.fill('input[data-g="dias"]', '60'); await p.press('input[data-g="dias"]', 'Enter'); await p.waitForTimeout(200);
let G1 = await p.evaluate(() => window.__camaras.datosGrab()); ok(Math.abs(G1.necesario - 2 * G0.necesario) < 1e-6, `60 días: el doble (${G1.necesario.toFixed(2)} TB)`);
await p.click('[data-a="codec"][data-v="h264"]'); await p.waitForTimeout(150); G1 = await p.evaluate(() => window.__camaras.datosGrab()); ok(Math.abs(G1.mbps - 2 * G0.mbps) < 1e-6, `H.264: el doble de Mbps (${G1.mbps.toFixed(1)})`);
await p.click('[data-a="modo"][data-v="evento"]'); await p.waitForTimeout(150); await p.fill('input[data-g="horasMov"]', '6'); await p.press('input[data-g="horasMov"]', 'Enter'); await p.waitForTimeout(150);
G1 = await p.evaluate(() => window.__camaras.datosGrab()); ok(Math.abs(G1.neto - G0.neto * 2 * 2 / 4) < 1e-6, 'con movimiento 6 h por día: la cuarta parte');
const ids = await p.evaluate(() => [...new Set(window.__camaras.P.camaras.map(c => c.modelo))]);
for (const id of ids) { await p.fill(`input[data-g="w:${id}"]`, '6,5'); await p.press(`input[data-g="w:${id}"]`, 'Enter'); await p.waitForTimeout(120); }
G1 = await p.evaluate(() => window.__camaras.datosGrab()); ok(!G1.estimadoW && Math.abs(G1.w - 6.5 * 5) < 1e-9, `con el consumo de la hoja en cada modelo: ${G1.w} W y ya no dice estimado`);
const cam1 = await p.evaluate(() => window.__camaras.P.camaras[0].id); await p.fill(`input[data-g="br:${cam1}"]`, '3'); await p.press(`input[data-g="br:${cam1}"]`, 'Enter'); await p.waitForTimeout(120);
ok(await p.evaluate(id => window.__camaras.P.grab.bitrates[id] === 3, cam1), 'el bitrate de una cámara se escribe a mano (3 Mbps)');
await p.keyboard.press(`${mod}+z`); await p.waitForTimeout(150); ok(await p.evaluate(id => !window.__camaras.P.grab.bitrates[id], cam1), 'y Ctrl+Z lo deshace');
await p.screenshot({ path: path.join(CAPS, 'grabacion.png') });
const cortes = await p.evaluate(() => [...document.querySelectorAll('#panel .f > span, .kpi b, .tabla-g span')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && !(getComputedStyle(e).textOverflow === 'ellipsis' && e.title)).map(e => e.textContent.trim()).slice(0, 5));
ok(!cortes.length, 'sin texto cortado en el panel de grabación (lo largo termina en «…» y se lee entero al pasar el mouse)' + (cortes.length ? ': ' + cortes.join(' | ') : ''));
await ctx.close();
for (const [w, h, esq] of [[1024, 768, 'dark'], [390, 844, 'light']]) { ctx = await b.newContext({ locale: 'es-UY', viewport: { width: w, height: h }, colorScheme: esq }); await ctx.addInitScript(SIN_GUIA); p = await abrir(ctx); await listo(p); await p.waitForTimeout(400);
  if (w <= 820) await p.click('#asa'); await p.click('[data-t="grab"]'); await p.waitForTimeout(500); await p.screenshot({ path: path.join(CAPS, `grabacion-${w}-${esq}.png`) });
  ok(await p.evaluate(() => document.documentElement.scrollWidth) <= w, `grabación en ${w} px ${esq}: sin desborde`);
  { const r = await p.evaluate(() => { const P = document.querySelector('#pcuerpo').getBoundingClientRect(); return [...document.querySelectorAll('#pcuerpo .seg button, #pcuerpo .kpi')].filter(e => e.getBoundingClientRect().right > P.right + 0.5).map(e => e.textContent.trim()); });
    ok(!r.length, `grabación en ${w} px ${esq}: los botones y los recuadros entran en el panel${r.length ? ' (se salen: ' + r.join(' | ') + ')' : ''}`); }
  await ctx.close(); }

console.log('\n4) La vista grande en una ventana baja (1470 × 727)');
ctx = await contexto(1470, 727, SIN_GUIA); p = await abrir(ctx); await listo(p); await p.waitForTimeout(300);
{ const q = await enPlano(p, 18.5, 21.3); await p.mouse.click(q[0], q[1]); } await p.keyboard.press('Enter');
await p.waitForFunction(() => { const c = document.querySelector('#gCarga'); return c && c.hidden; }, null, { timeout: 180000 }).catch(() => {}); await p.waitForTimeout(300);
{ const r = await p.evaluate(() => { const d = document.querySelector('#dlgVista'), q = d.getBoundingClientRect(); return { sobra: d.scrollHeight - d.clientHeight, arriba: q.top, abajo: q.bottom, ver: document.querySelector('#gVer').getBoundingClientRect().width }; });
  ok(r.sobra <= 1 && r.arriba >= 0 && r.abajo <= 727, `entra entera sin desplazar (${r.sobra} px de más; ${Math.round(r.arriba)}–${Math.round(r.abajo)} px; imagen de ${Math.round(r.ver)} px de ancho)`); }
await p.screenshot({ path: path.join(CAPS, 'vista-grande-1470x727.png') }); await ctx.close();

console.log('\n5) El informe en PDF');
ctx = await contexto(1440, 900, SIN_GUIA, SONIDOS); p = await abrir(ctx); await listo(p); await p.waitForTimeout(500);
await p.keyboard.press(`${mod}+p`); await p.waitForSelector('#iCli'); await p.fill('#iCli', 'Logística del Sur (cliente inventado)'); await p.fill('#iAut', 'Ana Pérez'); await p.fill('#iNot', 'Las cámaras del perímetro van en columnas nuevas.');
await p.screenshot({ path: path.join(CAPS, 'informe-dialogo.png') });
const t0 = Date.now(); const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 300000 }), p.click('#iOk')]); const fpdf = path.join(CAPS, 'informe-ejemplo.pdf'); await dl.saveAs(fpdf);
const pdfB = fs.readFileSync(fpdf); ok(pdfB.slice(0, 8).toString() === '%PDF-1.4' && dl.suggestedFilename() === 'deposito-de-ejemplo-informe.pdf', `PDF bajado: ${dl.suggestedFilename()}, ${(pdfB.length / 1048576).toFixed(2)} MB en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
d = await P(p); ok(d.cliente === 'Logística del Sur (cliente inventado)' && d.autor === 'Ana Pérez', 'el cliente y quién lo hizo quedan en el proyecto');
ok(await p.evaluate(() => window.__sonidos.includes('listo')), 'suena «listo» al terminar');
const ip = await p.evaluate(() => window.__camaras.informe.paginas); ok(ip >= 10, `${ip} páginas: portada, resumen, plano, cinco cámaras, zonas, grabación y fuentes`);
try { execFileSync('qpdf', ['--check', fpdf]); ok(true, 'qpdf --check: sin errores'); } catch (e) { ok(!/qpdf: not found|ENOENT/.test(String(e)) ? false : true, 'qpdf --check ' + (/ENOENT/.test(String(e)) ? '(no está, se saltea)' : 'con errores')); }
try { const t = execFileSync('pdftotext', ['-layout', fpdf, '-']).toString();
  for (const [q, m] of [['Logística del Sur', 'el cliente en la portada'], ['inventado)', 'entero (en dos renglones si no entra)'], ['Ana Pérez', 'quién lo hizo'], ['Resumen', 'el resumen'], ['Plano y cobertura', 'el plano'], ['CAM 4 · Entrada de vehículos', 'la ficha de cada cámara'], ['Patente SCA 3051', 'el recorte de la patente'], ['Zonas pedidas', 'las zonas'], ['Grabación y alimentación', 'la grabación'], ['Lista de materiales', 'la lista de materiales'], ['Grabador de video en red (NVR) de 8 canales', 'el grabador en los materiales'], ['Las cámaras del perímetro van en columnas nuevas.', 'las notas'], ['Hecho con Ondi · unitytech.uy', 'el pie'], [`Página ${ip} de ${ip}`, 'la numeración']])
    ok(t.includes(q), `${m}: «${q}»`);
  ok(!/\$|U\$S|precio:/i.test(t), 'sin precios'); ok(/estimado/i.test(t), 'lo estimado dice que es estimado');
} catch (e) { console.log('        (sin pdftotext: no se revisa el texto)'); }
try { for (const f of fs.readdirSync(CAPS)) if (/^informe-pag-\d+\.png$/.test(f)) fs.unlinkSync(path.join(CAPS, f)); execFileSync('pdftoppm', ['-r', '60', '-png', fpdf, path.join(CAPS, 'informe-pag')]); ok(fs.readdirSync(CAPS).filter(f => /^informe-pag-\d+\.png$/.test(f)).length === ip, `cada página pasada a PNG (informe-pag-NN.png)`); } catch (e) { console.log('        (sin pdftoppm)'); }
await ctx.close();

console.log('\n6) Guardar en Ondi (adentro de Ondi web, con un Ondi de mentira arriba)');
ctx = await contexto(1440, 900, SIN_GUIA); const q = await ctx.newPage(); q.on('pageerror', e => errores.push(e.message)); await q.goto(ORIG + '/__padre/');
const fr = await (await q.$('#f')).contentFrame(); await fr.waitForFunction(() => window.__camaras && window.__camaras.P, null, { timeout: 20000 }); await q.waitForTimeout(500);
ok(await q.evaluate(() => recibidos.some(m => m.ondi === 'listo' && m.tipo === 'camaras')), 'al cargar avisa {ondi:"listo", tipo:"camaras"}');
await fr.click('#bArchivo'); ok(await fr.isVisible('[data-a="ondiGuardar"]') && await fr.isVisible('[data-a="ondiAbrir"]'), 'el menú Archivo tiene «Guardar en Ondi» y «Abrir de Ondi»');
await fr.click('[data-a="ondiGuardar"]'); await fr.waitForFunction(() => window.__camaras.P.ondi && window.__camaras.P.ondi.id, null, { timeout: 15000 }).catch(() => {});
{ const m = await q.evaluate(() => { const g = recibidos.find(x => x.ondi === 'guardar'); return g && { tipo: g.tipo, id: g.id, nombre: g.nombre, formato: g.datos && g.datos.formato, cams: g.datos && g.datos.proyecto.camaras.length, peso: JSON.stringify(g.datos).length, mini: g.mini && g.mini.slice(0, 22), miniKB: g.mini && g.mini.length * 0.75 / 1024 }; });
  ok(m && m.tipo === 'camaras' && m.id === null && m.nombre === 'Depósito de ejemplo' && m.formato === 'ondicam' && m.cams === 5, `manda {ondi:"guardar", tipo:"camaras", id:null, nombre, datos (.ondicam con ${m && m.cams} cámaras)}`);
  ok(m && m.peso < 5e6 && m.mini === 'data:image/png;base64,' && m.miniKB < 60, `datos de ${m && (m.peso / 1024).toFixed(0)} KB y miniatura PNG de ${m && m.miniKB.toFixed(1)} KB (menos de 60)`);
  const mi = await q.evaluate(() => new Promise(r => { const g = recibidos.find(x => x.ondi === 'guardar'), i = new Image(); i.onload = () => r([i.width, i.height]); i.src = g.mini; })); ok(mi[0] === 320 && mi[1] === 200, `miniatura de ${mi.join(' × ')}`); }
d = await fr.evaluate(() => JSON.parse(JSON.stringify(window.__camaras.P))); ok(d.ondi && d.ondi.id === 'org:1' && d.cliente === 'Cliente de prueba', 'con la respuesta {ondi:"guardado", id, cliente} el proyecto queda atado a ese id y toma el cliente');
ok(/Guardado en Ondi, en Cliente de prueba/.test(await fr.textContent('#aviso')), 'y avisa: ' + await fr.textContent('#aviso'));
await q.evaluate(() => { window.nombreOndi = 'Depósito Norte'; }); await fr.evaluate(() => window.__camaras.ondiGuardar()); await q.waitForTimeout(500); ok(await q.evaluate(() => recibidos.filter(x => x.ondi === 'guardar').pop().id === 'org:1'), 'guardar otra vez manda el mismo id (guarda encima)');
ok((await fr.evaluate(() => [window.__camaras.P.nombre, document.querySelector('#nombre').value])).join() === 'Depósito Norte,Depósito Norte', 'si en Ondi le cambiaron el nombre ({ondi:"guardado", nombre}), la herramienta lo toma');
await q.evaluate(() => { window.nombreOndi = null; }); await fr.evaluate(() => { window.__camaras.P.nombre = 'Depósito de ejemplo'; });
await q.evaluate(() => { modo = 'error'; }); await fr.evaluate(() => window.__camaras.ondiGuardar()); await q.waitForTimeout(500); ok(/No hay conexión con Ondi/.test(await fr.textContent('#aviso')), 'si Ondi contesta un error, lo muestra');
await q.evaluate(() => { modo = 'cancelar'; }); await fr.evaluate(() => window.__camaras.ondiGuardar()); await q.waitForTimeout(500); ok(!(await fr.evaluate(() => document.querySelector('#aviso').classList.contains('mostrar'))), 'si la persona cancela en Ondi, no queda ningún aviso');
await q.evaluate(() => { modo = 'ok'; });
await fr.evaluate(() => window.postMessage({ ondi: 'abrir', id: 'x:1', nombre: 'Falso', datos: { formato: 'ondicam', v: 1, proyecto: { formato: 'ondicam', v: 1, nombre: 'Falso', plano: { ancho: 10, alto: 10 }, camaras: [] } } }, '*')); await q.waitForTimeout(300);
ok((await fr.evaluate(() => window.__camaras.P.nombre)) === 'Depósito de ejemplo', 'un mensaje que no viene de la página de arriba no se escucha');
await fr.evaluate(() => window.__camaras.E && document.querySelector('#bArchivo').click()); await fr.click('[data-a="nuevo"]'); await fr.click('[data-o="blanco"] b'); await q.waitForTimeout(300);
ok((await fr.evaluate(() => window.__camaras.P.camaras.length)) === 0, 'proyecto nuevo en blanco');
await fr.click('#bArchivo'); await fr.click('[data-a="ondiAbrir"]'); await fr.waitForSelector('[data-ondi]', { timeout: 10000 }).catch(() => {});
ok((await fr.$$('[data-ondi]')).length === 1 && /Cliente de prueba/.test(await fr.textContent('#oLista')), '«Abrir de Ondi» pide la lista y muestra el proyecto con su cliente');
await q.screenshot({ path: path.join(CAPS, 'abrir-de-ondi.png') });
await fr.click('[data-ondi]'); await fr.waitForFunction(() => window.__camaras.P.camaras.length === 5, null, { timeout: 10000 }).catch(() => {});
d = await fr.evaluate(() => JSON.parse(JSON.stringify(window.__camaras.P))); ok(d.camaras.length === 5 && d.ondi && d.ondi.id === 'org:1' && !(await fr.evaluate(() => document.querySelector('#dlg').open)), 'al elegirlo lo abre ({ondi:"abrir", id} → {ondi:"abrir", id, nombre, datos}) y cierra la lista');
await q.evaluate(() => { const g = guardados['org:1']; document.getElementById('f').contentWindow.postMessage({ ondi: 'abrir', id: 'org:1', nombre: 'Abierto desde Ondi', datos: g.datos }, location.origin); }); await q.waitForTimeout(500);
ok((await fr.evaluate(() => window.__camaras.P.nombre)) === 'Abierto desde Ondi', 'Ondi también puede abrir un proyecto por su cuenta (al cargar, {ondi:"abrir", id, nombre, datos})');
await ctx.close();
ctx = await contexto(1440, 900, SIN_GUIA); p = await abrir(ctx); await listo(p); await p.click('#bArchivo'); ok(!(await p.$('[data-a="ondiGuardar"]')), 'afuera de Ondi web no aparece «Guardar en Ondi»'); await ctx.close();

ok(!afuera.size, 'no pide nada a otro servidor' + (afuera.size ? ': ' + [...afuera].slice(0, 4).join(' | ') : ''));
ok(!errores.length, 'sin errores en la consola' + (errores.length ? ': ' + [...new Set(errores)].slice(0, 4).join(' | ') : ''));
await b.close(); srv.close(); console.log(`\nCapturas en ${CAPS}`); console.log(fallas ? `\n${fallas} cosas fallaron.\n` : '\nTodo bien.\n'); process.exit(fallas ? 1 : 0);
