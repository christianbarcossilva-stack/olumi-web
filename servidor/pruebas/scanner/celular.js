// Prueba de «Usar desde el celular» de Ondi Scanner: arma el programa, lo abre, prende el modo celular desde la compu,
// entra como iPhone con el QR y con el código, escanea, y revisa que por la red no pase nada más. Uso: node servidor/pruebas/scanner/celular.js
const { chromium, devices } = require('playwright'); const { spawn } = require('child_process');
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
(async () => {
  const BIN = require('os').tmpdir() + '/ondi-scanner-prueba'; require('child_process').execSync('go build -o ' + BIN + ' .', { cwd: __dirname + '/../../../ondi/scanner/src' }); const home = require('fs').mkdtempSync(require('os').tmpdir() + '/ondi-scanner-home-'); require('fs').mkdirSync(home + '/.config/OndiScanner', { recursive: true }); require('fs').writeFileSync(home + '/.config/OndiScanner/idioma.txt', 'es'); const pr = spawn(BIN, [], { env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home + '/.config', DISPLAY: '', BROWSER: 'true' } }); await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(); const errs = [];
  const pc = await b.newPage({ viewport: { width: 1280, height: 820 } }); pc.on('pageerror', e => errs.push('pc ' + e.message));
  await pc.goto('http://127.0.0.1:47800/'); await pc.waitForTimeout(600);
  ok('compu · se ve el botón Celular', await pc.isVisible('#celbtn'));
  await pc.click('#celbtn'); await pc.click('#celon'); await pc.waitForTimeout(600);
  const est = await pc.evaluate(async () => (await (await fetch('/api/estado', { headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content } })).json()).cel);
  ok('compu · prende y muestra QR, dirección y código', est.on && !!est.url && /^\d{6}$/.test(est.codigo) && await pc.isVisible('#celqr svg'), JSON.stringify({ url: est.url && est.url.replace(/k=.*/, 'k=…'), corta: est.corta }));
  await pc.screenshot({ path: require('os').tmpdir() + '/scanner-pc.png' });
  const base = est.corta[0];
  // teléfono sin clave → pide código
  const ctx = await b.newContext({ ...devices['iPhone 13'] }); const ph = await ctx.newPage(); ph.on('pageerror', e => errs.push('cel ' + e.message));
  await ph.goto(base + '/'); ok('celular · sin clave pide el código', await ph.isVisible('input[name=codigo]'));
  await ph.fill('input[name=codigo]', '000001' === est.codigo ? '000002' : '000001'); await ph.click('button'); await ph.waitForTimeout(1200);
  ok('celular · código equivocado avisa', /no es/.test(await ph.textContent('body')));
  await ph.fill('input[name=codigo]', est.codigo); await ph.click('button'); await ph.waitForTimeout(800);
  ok('celular · con el código entra a la pantalla', await ph.isVisible('#form') && !(await ph.isVisible('#salir')) && !(await ph.isVisible('#celbtn')));
  // con el QR
  const ctx2 = await b.newContext({ ...devices['iPhone 13'] }); const ph2 = await ctx2.newPage(); ph2.on('pageerror', e => errs.push('qr ' + e.message));
  await ph2.goto(est.url); await ph2.waitForTimeout(800); ok('celular · con el QR entra directo y la clave sale de la dirección', await ph2.isVisible('#form') && !/k=/.test(ph2.url()), ph2.url());
  // escanear desde el teléfono
  const red = await ph2.inputValue('#red'); await ph2.fill('#red', base.replace('http://', '').replace(/:\d+$/, '') + '/32'); await ph2.click('#ir');
  await ph2.waitForTimeout(300); await ph2.waitForFunction(() => document.querySelector('#ir span').textContent === 'Escanear', null, { timeout: 30000 }); await ph2.waitForTimeout(500);
  const filas = await ph2.$$eval('#filas tr[data-k]', t => t.length); ok('celular · escanea y muestra equipos', filas >= 1, filas + ' equipos (red ' + red + ')');
  if (filas) { await ph2.click('#filas tr[data-k]'); await ph2.waitForTimeout(300); ok('celular · la ficha sube desde abajo sin «Escritorio remoto»', await ph2.isVisible('#detalle') && !(await ph2.isVisible('[data-rdp]'))); }
  const ancho = await ph2.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1); ok('celular · sin corrimiento horizontal', ancho);
  await ph2.screenshot({ path: require('os').tmpdir() + '/scanner-cel.png' });
  // lo que no tiene que pasar por la red
  const bloq = await ph2.evaluate(async () => { const T = document.querySelector('meta[name=ondi-ui]').content, h = { 'X-Ondi-UI': T, 'Content-Type': 'application/json' }, o = {};
    for (const [p, m] of [['/hola', 'GET'], ['/escanear', 'POST'], ['/wifi', 'GET'], ['/api/salir', 'POST'], ['/api/abrir', 'POST'], ['/api/celular', 'POST'], ['/api/red', 'POST'], ['/api/red/clave', 'GET'], ['/api/escuchar', 'GET'], ['/red', 'POST']]) { const r = await fetch(p, { method: m, headers: h, body: m === 'POST' ? '{"on":false}' : undefined }); o[p] = r.status; }
    const e = await (await fetch('/api/estado', { headers: h })).json(); o.codigoOndi = 'codigo' in e; o.sinClave = (await fetch('/api/ultimo')).status; return o; });
  ok('celular · no pasan Ondi web, cerrar, abrir en la compu, el código de Ondi web ni las claves SNMP', bloq['/api/red'] === 404 && bloq['/api/red/clave'] === 404 && bloq['/api/escuchar'] === 404 && bloq['/red'] === 404 && bloq['/hola'] === 404 && bloq['/escanear'] === 404 && bloq['/wifi'] === 404 && bloq['/api/salir'] === 404 && bloq['/api/abrir'] === 404 && bloq['/api/celular'] === 404 && !bloq.codigoOndi && bloq.sinClave === 403, JSON.stringify(bloq));
  // cinco errores cambian el código
  const ctx3 = await b.newContext(); const ph3 = await ctx3.newPage(); for (let i = 0; i < 5; i++) { await ph3.goto(base + '/'); await ph3.fill('input[name=codigo]', String(100000 + i)); await ph3.click('button'); }
  const est2 = await pc.evaluate(async () => (await (await fetch('/api/estado', { headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content } })).json()).cel);
  ok('celular · después de 5 errores el código cambia', est2.codigo !== est.codigo || est.codigo.startsWith('10000'));
  // apagar desde la compu: el teléfono vuelve a pedir código
  await pc.click('#celoffb'); await pc.waitForTimeout(400); await ph2.waitForTimeout(5600);
  const fuera = await ph2.evaluate(() => fetch('/').then(r => r.status).catch(() => 'cortado')); ok('compu · al apagar, el teléfono queda afuera', fuera === 'cortado', String(fuera));
  ok('sin errores en las páginas', !errs.length, errs.join(' | '));
  await b.close(); pr.kill(); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1); })();
