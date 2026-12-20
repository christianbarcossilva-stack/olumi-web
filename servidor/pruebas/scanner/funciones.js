// Prueba de Ondi Scanner 1.3: lugares, «Buscar cámaras» con cámaras falsas que anuncian por multicast (dos Hikvision con la misma IP de fábrica y una Dahua),
// notas, qué cambió, copiar IPs, importar lista, informe, «Mandar a Ondi» (/ultimo con código) y el celular. Uso: node servidor/pruebas/scanner/funciones.js
const { chromium, devices } = require('playwright'); const { spawn } = require('child_process'); const fs = require('fs');
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
(async () => {
  const T = fs.mkdtempSync(require('os').tmpdir() + '/ondi-scanner-capturas-');
  const home = fs.mkdtempSync(require('os').tmpdir() + '/ondi-scanner-home-'); const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: home + '/.config' };
  fs.mkdirSync(home + '/.config/OndiScanner', { recursive: true }); fs.writeFileSync(home + '/.config/OndiScanner/idioma.txt', 'es');   // 1.6.1: sin la bienvenida de idiomas
  const BIN = require('os').tmpdir() + '/ondi-scanner-prueba'; require('child_process').execSync('go build -o ' + BIN + ' .', { cwd: __dirname + '/../../../ondi/scanner/src' });
  const pr = spawn(BIN, ['--sin-avisos'], { env }); const fa = spawn('python3', [__dirname + '/camaras-falsas.py', '300']); await new Promise(r => setTimeout(r, 900));
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push('pc ' + e.message));
  await p.goto('http://127.0.0.1:47800/'); await p.waitForTimeout(700);
  // lugar
  await p.selectOption('#lugar', '__nuevo'); await p.fill('#lugnom', 'Oficina de prueba'); await p.click('#lugform button'); await p.waitForTimeout(500);
  ok('lugar · se guarda y queda elegido', await p.inputValue('#lugar') === 'Oficina de prueba');
  // buscar cámaras
  await p.click('#camaras'); await p.waitForFunction(() => document.querySelector('#ir span').textContent === 'Escanear', null, { timeout: 30000 }); await p.waitForTimeout(400);
  const f = await p.evaluate(() => ST.filas.map(r => ({ ip: r.ip, rep: !!r.repetida, otra: !!r.otra, act: r.activa, fab: r.fab, k: r.k })));
  const h = f.filter(x => x.ip === '192.168.1.64'), d = f.find(x => x.ip === '192.168.1.108');
  ok('cámaras · las dos Hikvision con la IP de fábrica aparecen, con IP repetida, otra red y sin activar', h.length === 2 && h.every(x => x.rep && x.otra && x.act === false), JSON.stringify(h));
  ok('cámaras · la Dahua aparece con su marca', !!d && /dahua/i.test(d.fab), JSON.stringify(d));
  ok('cámaras · etiquetas y filtros de la revisión (1.7: IP repetida y sin activar van en la revisión)', await p.isVisible('#revision [data-rv="g:repetida"]') && await p.isVisible('#revision [data-rv="g:sinactivar"]') && (await p.$$('#filas .et.roja')).length >= 2);
  await p.screenshot({ path: T + '/13-camaras.png' });
  // ficha y nota
  await p.click(`#filas tr[data-k="${h[0].k}"]`); await p.waitForTimeout(300);
  const fi = await p.textContent('#detalle'); ok('ficha · explica IP repetida, la IP de fábrica de otra red, SADP y sin activar', /IP repetida/.test(fi) && /IP de fábrica/.test(fi) && /para esta red/.test(fi) && /SADP/.test(fi) && /Sin activar/.test(fi));
  await p.fill('#notatxt', 'Cámara del portón'); await p.click('[data-nota]'); await p.waitForTimeout(400);
  ok('ficha · la nota se guarda y se ve en la fila', /Cámara del portón/.test(await p.textContent('#filas')));
  await p.screenshot({ path: T + '/13-ficha.png' });
  // segunda vez: comparación
  await p.click('#detalle [data-cerrar]'); await p.click('#camaras'); await p.waitForFunction(() => document.querySelector('#ir span').textContent === 'Escanear', null, { timeout: 30000 }); await p.waitForTimeout(400);
  const cb = await p.textContent('#cambios'); ok('cambios · la segunda vez compara con la anterior', /escaneo del/.test(cb), cb.slice(0, 90));
  ok('cambios · la nota sigue en el equipo', /Cámara del portón/.test(await p.textContent('#filas')));
  // copiar IPs
  await p.click('#copiar'); await p.waitForTimeout(300); const cp = await p.evaluate(() => navigator.clipboard.readText());
  ok('copiar · copia las IPs de la lista', /192\.168\.1\.64/.test(cp) && /192\.168\.1\.108/.test(cp), cp.replace(/\n/g, ' '));
  // importar lista
  fs.writeFileSync(T + '/lista.csv', 'IP;Comentario\n192.0.2.2;Servidor de prueba\n192.0.2.10-12;\n10.0.0.0/30\n');
  await p.setInputFiles('#archivo', T + '/lista.csv'); await p.waitForTimeout(500);
  ok('importar · la lista queda en «Red a recorrer»', await p.inputValue('#red') === '192.0.2.2, 192.0.2.10-12, 10.0.0.0/30', await p.inputValue('#red'));
  await p.fill('#red', '192.0.2.2/32'); await p.click('#ir'); await p.waitForFunction(() => document.querySelector('#ir span').textContent === 'Escanear', null, { timeout: 30000 }); await p.waitForTimeout(300);
  ok('importar · el comentario aparece como nota del equipo', /Servidor de prueba/.test(await p.textContent('#filas')));
  // informe
  await p.click('#informe'); await p.waitForTimeout(400); await p.fill('#infemp', 'Instalaciones de Prueba'); await p.fill('#infcon', '099 000 000');
  const logo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); fs.writeFileSync(T + '/logo.png', logo);
  await p.setInputFiles('#inflogof', T + '/logo.png'); await p.waitForTimeout(400);
  await p.click('#infform button.pri'); await p.waitForTimeout(500);
  const url = await p.evaluate(async () => (await (await fetch('/api/informe', { method: 'POST', headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content }, body: JSON.stringify({ cliente: 'Oficina de prueba' }) })).json()).url);
  const ip = await ctx.newPage(); await ip.goto('http://127.0.0.1:47800' + url + '#noimprimir'); await ip.waitForTimeout(400); const it = await ip.textContent('body');
  ok('informe · tiene la empresa, el cliente, los equipos y el pie de Ondi', /Instalaciones de Prueba/.test(it) && /Oficina de prueba/.test(it) && /192\.0\.2\.2/.test(it) && /Hecho con Ondi Scanner/.test(it) && await ip.$('header img') !== null);
  await ip.screenshot({ path: T + '/13-informe.png', fullPage: true }); await ip.close();
  const venc = await (await ctx.request.get('http://127.0.0.1:47800/informe?k=nada')).status(); ok('informe · sin clave no se abre', venc === 403);
  // Ondi web: /ultimo con código
  const cod = await p.evaluate(async () => (await (await fetch('/api/estado', { headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content } })).json()).codigo);
  const ul = await ctx.request.get('http://127.0.0.1:47800/ultimo', { headers: { 'X-Ondi-Codigo': cod, Origin: 'https://unitytech.uy' } }); const uj = await ul.json();
  const ul2 = await ctx.request.get('http://127.0.0.1:47800/ultimo', { headers: { 'X-Ondi-Codigo': '000000', Origin: 'https://unitytech.uy' } });
  ok('Mandar a Ondi · Ondi web trae el último escaneo con el código, y sin código no', ul.status() === 200 && uj.equipos && uj.equipos.length > 0 && ul2.status() === 401);
  // oscuro
  await p.emulateMedia({ colorScheme: 'dark' }); await p.click('#camaras'); await p.waitForFunction(() => document.querySelector('#ir span').textContent === 'Escanear', null, { timeout: 30000 }); await p.waitForTimeout(300); await p.screenshot({ path: T + '/13-oscuro.png' });
  ok('cambios · «Buscar cámaras» no marca como que faltan los equipos de la red', await p.evaluate(() => !ST.filas.some(r => r.falta && r.ip === '192.0.2.2')));
  // celular
  await p.emulateMedia({ colorScheme: 'light' }); await p.click('#celbtn'); await p.click('#celon'); await p.waitForTimeout(500);
  const est = await p.evaluate(async () => (await (await fetch('/api/estado', { headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content } })).json()).cel);
  const cc = await b.newContext({ ...devices['iPhone 13'] }); const ph = await cc.newPage(); ph.on('pageerror', e => errs.push('cel ' + e.message));
  await ph.goto(est.url); await ph.waitForTimeout(800); await ph.click('#camaras'); await ph.waitForFunction(() => document.querySelector('#ir span').textContent === 'Escanear', null, { timeout: 30000 }); await ph.waitForTimeout(400);
  ok('celular · busca cámaras y no muestra «Mandar a Ondi»', (await ph.$$('#filas tr[data-k]')).length >= 3 && !(await ph.isVisible('#aondi')));
  ok('celular · sin corrimiento horizontal', await ph.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await ph.screenshot({ path: T + '/13-cel.png' });
  ok('sin errores en las páginas', !errs.length, errs.join(' | '));
  await b.close(); pr.kill(); fa.kill(); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan · capturas en ' + T); process.exit(R.every(x => x) ? 0 : 1); })();
