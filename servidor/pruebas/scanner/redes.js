// Prueba de Ondi Scanner 1.6 «Redes y VLAN» con la red falsa (switch-falso.py: SW-CORE, RT-BORDE y SW-PISO2 por SNMP, y un
// aviso LLDP por la placa lo). Necesita Linux y root (el SNMP falso escucha en 127.0.0.2-4:161). Arma el programa con la
// herramienta de escaneo de prueba (herr-beta) adentro, como la versión de prueba.
// Uso: node servidor/pruebas/scanner/redes.js [carpeta de capturas]
const { chromium } = require('playwright'); const { spawn, execSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const SAL = process.argv[2] || fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-16-'); fs.mkdirSync(SAL, { recursive: true });
const SC = path.join(__dirname, '../../../ondi/scanner'), BIN = os.tmpdir() + '/ondi-scanner-16';
(async () => {
  execSync('python3 armar/herramientas.py poner --beta escaneo', { cwd: SC });
  try { execSync(`go build -ldflags "-X main.canal=prueba" -o ${BIN} .`, { cwd: SC + '/src' }); } finally { execSync('python3 armar/herramientas.py sacar', { cwd: SC }); }
  const home = fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-home-'), conf = home + '/.config/OndiScanner'; fs.mkdirSync(conf, { recursive: true }); fs.writeFileSync(conf + '/idioma.txt', 'es');
  const fa = spawn('python3', [__dirname + '/switch-falso.py', '400', '--escaneo', conf + '/ultimo.json', '--lldp', 'lo'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => fa.stdout.once('data', r));
  const pr = spawn(BIN, ['--sin-avisos'], { env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home + '/.config' } });
  const lin = await new Promise(r => pr.stdout.once('data', d => r(String(d)))); if (!/127\.0\.0\.1:47800\//.test(lin)) throw new Error('el puerto 47800 está ocupado por otro Ondi Scanner: ' + lin);
  process.on('exit', () => { try { pr.kill(); fa.kill('SIGINT'); } catch (e) {} });   // el 47800 queda libre aunque algo falle
  const b = await chromium.launch(), errs = [];
  const nueva = async (w, h, tema) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(`${w} ${tema}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error') errs.push(`${w} ${tema}: ${m.text()}`); }); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await p.goto('http://127.0.0.1:47800/'); await p.waitForTimeout(700); return p; };
  const p = await nueva(1440, 900, 'light');
  ok('arranca con el último escaneo (la red de prueba) y dice «prueba»', await p.evaluate(() => ST.filas.length) === 16 && /prueba/.test(await p.textContent('.marca small')));
  // leer los switches por SNMP v2c
  await p.click('#redbtn'); await p.waitForTimeout(200);
  ok('panel · abre con v2c, comunidad y la nota de solo lectura', await p.isVisible('#redpop') && /nunca cambia nada/.test(await p.textContent('#redpop')));
  await p.click('.seg-snmp [data-v="3"]'); ok('panel · v3 muestra usuario, autenticación y cifrado', await p.isVisible('#redusu') && await p.isVisible('#redpriv') && !(await p.isVisible('#redcom')));
  await p.selectOption('#redauth', ''); ok('panel · sin autenticación no hay cifrado', await p.evaluate(() => document.getElementById('redpriv').disabled && document.getElementById('redak').disabled)); await p.selectOption('#redauth', 'SHA');
  await p.click('.seg-snmp [data-v="2c"]'); await p.fill('#redcom', 'ondi-prueba'); await p.fill('#redeq', '127.0.0.2-4');
  await p.screenshot({ path: SAL + '/panel-snmp.png' });
  await p.click('#redir'); await p.waitForFunction(() => ST.topo && ST.topo.equipos && ST.topo.equipos.length === 3, null, { timeout: 30000 }); await p.waitForTimeout(500);
  const t = await p.evaluate(() => ({ vista: ST.ver, vl: ST.topo.vlans.map(v => v.id).join(','), cam: ST.filas.find(r => r.ip === '192.168.20.11'), sw: document.querySelectorAll('.vr-sw').length, bocas: document.querySelectorAll('.vr-sw .boca').length, cables: document.querySelectorAll('.vr-sw .cable').length, prop: (document.querySelector('.vr-prop') || {}).textContent || '' }));
  ok('leer · pasa a la vista Red con las VLAN 1, 10, 20 y 30', t.vista === 'red' && t.vl === '1,10,20,30', t.vl);
  ok('leer · la cámara de otra VLAN tiene MAC (ARP del router), VLAN 20, SW-CORE boca 1/0/9 y PoE', t.cam.mac === '44:19:B6:20:00:09' && t.cam.vlan === 20 && t.cam.sw === 'SW-CORE' && t.cam.puerto === '1/0/9' && t.cam.poe === 'da' && /Hikvision/i.test(t.cam.fab || 'Hikvision'), JSON.stringify(t.cam).slice(0, 160));
  ok('vista Red · los dos switches con 28 + 10 bocas y cables donde hay equipos', t.sw === 2 && t.bocas === 38 && t.cables >= 14, `${t.sw} ${t.bocas} ${t.cables}`);
  ok('vista Red · propone las redes del router que no se escanearon (ninguna: ya están las tres)', !/192\.168\.10/.test(t.prop), t.prop.slice(0, 80));
  await p.screenshot({ path: SAL + '/red-claro.png' });
  await p.click('.vr-sw[data-ip="127.0.0.2"] .boca[data-n="9"]'); await p.waitForTimeout(250);
  const bd = await p.textContent('.vr-boca-det'); ok('boca · la 9 dice VLAN 20, PoE y la cámara enchufada', /Boca 9/.test(bd) && /VLAN 20/.test(bd) && /PoE/.test(bd) && /192\.168\.20\.11/.test(bd), bd.slice(0, 120));
  await p.click('.vr-sw[data-ip="127.0.0.2"] .boca[data-n="26"]'); await p.waitForTimeout(250);
  ok('boca · la troncal 26 dice que del otro lado está SW-PISO2 (LLDP)', /SW-PISO2/.test(await p.textContent('.vr-boca-det')) && /enlace entre equipos/.test(await p.textContent('.vr-boca-det')));
  await p.click('.vr-sw[data-ip="127.0.0.2"] .boca[data-n="9"]'); await p.waitForTimeout(250);
  await (await p.$('.vr-sw[data-ip="127.0.0.2"]')).screenshot({ path: SAL + '/switch-frente-claro.png' });
  await p.click('.vr-vlan[data-vlan="20"]'); await p.waitForTimeout(200);
  ok('VLAN · tocar la 20 deja solo sus equipos y atenúa las otras bocas', await p.evaluate(() => [...document.querySelectorAll('.vr-grupo h4')].map(h => h.textContent).join('|').startsWith('VLAN 20') && document.querySelectorAll('.vr-grupo').length === 1 && !!document.querySelector('.ov-sw.filtro')));
  await p.click('.vr-vlan[data-vlan="20"]');
  // ficha de un equipo
  await p.click('.vr-eq[data-k^="192.168.20.13|"]'); await p.waitForTimeout(250);
  const fi = await p.textContent('#detalle'); ok('ficha · ilustración, marca, servicios, VLAN y boca, y «Ver video (RTSP)»', await p.$('#detalle .fi-fig svg') !== null && /RTSP/.test(fi) && /Boca 11/.test(fi) && /VLAN 20/.test(fi) && /Ver video/.test(fi) && /Ver en el switch/.test(fi), fi.replace(/\s+/g, ' ').slice(0, 160));
  await p.screenshot({ path: SAL + '/ficha-claro.png' });
  await p.click('#detalle [data-boca]'); await p.waitForTimeout(300); ok('ficha · «Ver en el switch» elige la boca del equipo', await p.evaluate(() => ST.boca && ST.boca.n === 11 && !!document.querySelector('.vr-sw .boca.sel[data-n="11"]')));
  await p.click('#detalle [data-cerrar]');
  // tarjetas
  await p.click('.vistas [data-vista="tarjetas"]'); await p.waitForTimeout(300);
  const tj = await p.evaluate(() => ({ n: document.querySelectorAll('.tj').length, figs: document.querySelectorAll('.tj .ov-fig').length, fav: document.querySelectorAll('.tj .tj-fav').length, vlan: document.querySelectorAll('.tj .vlan').length, marca: [...document.querySelectorAll('.tj .ov-marca')].map(x => x.textContent).filter(Boolean).length }));
  ok('tarjetas · cada equipo con su dibujo, su marca, su ícono de página y su VLAN', tj.n === 16 && tj.figs === 16 && tj.fav === 2 && tj.vlan >= 14 && tj.marca >= 8, JSON.stringify(tj));
  ok('tarjetas · la forma de cada cámara sale del modelo (bullet, domo, PTZ)', await p.evaluate(() => ['192.168.20.12', '192.168.20.14', '192.168.20.15'].map(ip => document.querySelector(`.tj[data-k^="${ip}|"] .ov-fig`).getAttribute('aria-label')).join(',')) === 'Cámara bullet,Cámara domo,Cámara PTZ');
  await p.screenshot({ path: SAL + '/tarjetas-claro.png' });
  // lista: la VLAN y la boca en cada fila; CSV con las columnas nuevas
  await p.click('.vistas [data-vista="lista"]'); await p.waitForTimeout(200);
  ok('lista · cada fila dice VLAN y boca', (await p.$$('#filas .donde .vlan')).length >= 14);
  await p.screenshot({ path: SAL + '/lista-claro.png' });
  const csv = await p.evaluate(() => { let t = ''; const o = URL.createObjectURL; URL.createObjectURL = b => { b.text().then(x => { t = x; }); return o.call(URL, b); }; csv(); return new Promise(r => setTimeout(() => r(t), 200)); });
  ok('CSV · equipos con VLAN, switch y boca', /"VLAN";"Switch";"Boca"/.test(csv) && /"20";"SW-CORE";"1\/0\/9"/.test(csv));
  await p.click('.vistas [data-vista="red"]');
  const cb = await p.evaluate(() => csvBocas().length); ok('CSV · en la vista Red baja las bocas (28 + 10)', cb === 39, cb);
  // informe con switches y VLAN
  const inf = await p.evaluate(async () => (await (await fetch('/api/informe', { method: 'POST', headers: { 'X-Ondi-UI': TOKEN }, body: JSON.stringify({ cliente: 'Depósito de prueba' }) })).json()).url);
  const ip = await p.context().newPage(); await ip.goto('http://127.0.0.1:47800' + inf + '#noimprimir'); await ip.waitForTimeout(400); const itx = await ip.textContent('body');
  ok('informe · trae los switches, las VLAN y el frente', /SW-CORE/.test(itx) && /VLAN 20/.test(itx) && await ip.$('svg.ov-sw') !== null);
  await ip.screenshot({ path: SAL + '/informe.png', fullPage: true }); await ip.close();
  // Mandar a Ondi: /ultimo lleva la topología y no lleva claves
  const cod = await p.evaluate(async () => (await (await fetch('/api/estado', { headers: { 'X-Ondi-UI': TOKEN } })).json()).codigo);
  const ul = await (await p.context().request.get('http://127.0.0.1:47800/ultimo', { headers: { 'X-Ondi-Codigo': cod, Origin: 'https://unitytech.uy' } })).text();
  ok('Mandar a Ondi · /ultimo trae VLAN, switches y bocas', /"topologia"/.test(ul) && /"puerto":"1\/0\/9"/.test(ul));
  ok('seguridad · la comunidad no aparece en /ultimo ni en los archivos del programa', !/ondi-prueba/.test(ul) && !fs.readdirSync(conf).some(f => /ondi-prueba/.test(fs.readFileSync(conf + '/' + f, 'latin1'))));
  // recordar en esta compu (cifrada) y usarla
  await p.click('#redbtn'); await p.fill('#redcom', 'ondi-prueba'); await p.check('#redrec'); await p.click('#redir'); await p.waitForFunction(() => !RED.corre, null, { timeout: 30000 }); await p.waitForTimeout(300);
  const g = await p.evaluate(async () => (await (await fetch('/api/red/clave?lugar=', { headers: { 'X-Ondi-UI': TOKEN } })).json()));
  ok('recordar · queda guardada (la pantalla solo sabe que hay una) y cifrada en el disco', g.hay === true && !('comunidad' in g) && !/ondi-prueba/.test(fs.readFileSync(conf + '/snmp.cofre', 'latin1')));
  await p.click('#redbtn'); await p.waitForTimeout(300); ok('recordar · el panel ofrece usar la guardada', await p.isVisible('#redguard'));
  await p.click('#redusar'); await p.waitForFunction(() => !RED.corre, null, { timeout: 30000 }); ok('recordar · se lee con la guardada', await p.evaluate(() => ST.topo.equipos.length === 3));
  // v3 con cifrado AES y una clave mal (el error dice cuál)
  const v3 = await p.evaluate(async () => { const r = await fetch('/api/red', { method: 'POST', headers: { 'X-Ondi-UI': TOKEN }, body: JSON.stringify({ version: '3', usuario: 'tecnico', auth: 'SHA', authClave: 'clave-auth-1', priv: 'AES', privClave: 'clave-priv-1', equipos: '127.0.0.2' }) }); return r.text(); });
  ok('v3 · SHA + AES lee el switch', /"t":"leido"/.test(v3) && /SW-CORE/.test(v3));
  const mal = await p.evaluate(async () => (await fetch('/api/red', { method: 'POST', headers: { 'X-Ondi-UI': TOKEN }, body: JSON.stringify({ version: '3', usuario: 'tecnico', auth: 'SHA', authClave: 'otra-clave', priv: 'AES', privClave: 'clave-priv-1', equipos: '127.0.0.2' }) })).text());
  ok('v3 · con la clave mal dice que es la de autenticación (y no la muestra)', /clave de autenticación/.test(mal) && !/otra-clave/.test(mal));
  // escuchar al switch (LLDP por lo)
  const es = await p.evaluate(async () => (await fetch('/api/escuchar?placa=lo', { headers: { 'X-Ondi-UI': TOKEN } })).text());
  ok('escuchar · oye el LLDP: SW-CORE, boca 1/0/12, VLAN 20', /"t":"fin"/.test(es) && /SW-CORE/.test(es) && /1\/0\/12/.test(es) && /"vlan":20/.test(es), es.slice(-160));
  await p.reload(); await p.waitForTimeout(800); ok('escuchar · al volver a abrir, la vista Red dice dónde está esta compu', /Esta compu está en/.test(await p.textContent('#vred')));
  await p.screenshot({ path: SAL + '/red-claro-yo.png' });
  ok('sin errores en la página (claro)', !errs.length, errs.slice(0, 3).join(' | '));
  // oscuro y celular
  for (const [w, h, tema, n] of [[1440, 900, 'dark', 'oscuro'], [1024, 768, 'dark', 'tableta-oscuro'], [390, 844, 'light', 'celular-claro'], [390, 844, 'dark', 'celular-oscuro']]) {
    const q = await nueva(w, h, tema);
    for (const v of ['red', 'tarjetas', 'lista']) { await q.evaluate(x => ponerVista(x), v); await q.waitForTimeout(250);
      const an = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`${n} · ${v} sin desborde de costado`, an <= 0, an);
      await q.screenshot({ path: `${SAL}/${v}-${n}.png`, fullPage: w < 500 }); }
    await q.evaluate(() => ponerVista('red')); await q.click('.vr-sw[data-ip="127.0.0.2"] .boca[data-n="9"]'); await q.waitForTimeout(200);
    if (w > 500) await (await q.$('.vr-sw[data-ip="127.0.0.2"]')).screenshot({ path: `${SAL}/switch-frente-${n}.png` });
    await q.evaluate(() => ponerVista('tarjetas')); await q.click('.tj[data-k^="192.168.20.15|"]'); await q.waitForTimeout(250); await q.screenshot({ path: `${SAL}/ficha-${n}.png` });
    await q.context().close();
  }
  const sinMov = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); const m = await sinMov.newPage(); await m.goto('http://127.0.0.1:47800/'); await m.evaluate(() => ponerVista('tarjetas')); await m.waitForTimeout(200);
  ok('reducir movimiento · las tarjetas y las luces no se animan', await m.evaluate(() => [...document.querySelectorAll('.tj, .tj .ov-fig')].every(x => getComputedStyle(x).animationName === 'none')));
  ok('sin errores en ninguna pantalla', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); pr.kill(); fa.kill('SIGINT');
  const fin = await new Promise(r => fa.on('exit', c => r(c)));
  ok('seguridad · el switch falso no recibió ningún SET', fin !== 3, 'salida ' + fin);
  console.log(`\n${R.filter(Boolean).length}/${R.length} · capturas en ${SAL}`); process.exit(R.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
