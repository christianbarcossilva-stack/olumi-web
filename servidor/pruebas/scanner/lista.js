// Prueba de Ondi Scanner 1.6.1: la lista densa con 263 equipos (íconos chicos, orden, buscar, teclado), el ping continuo
// (fila, ficha, varios y una IP que no está), la red de la placa activa con el nombre del wifi, la bienvenida para elegir
// idioma y los 16 idiomas (sin textos sin traducir, sin desbordes, árabe de derecha a izquierda, informe y las otras puertas).
// Uso: node servidor/pruebas/scanner/lista.js [carpeta de capturas]
const { chromium } = require('playwright'); const { spawn, execSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const SAL = process.argv[2] || fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-161-'); fs.mkdirSync(SAL, { recursive: true });
const SC = path.join(__dirname, '../../../ondi/scanner'), BIN = os.tmpdir() + '/ondi-scanner-161';
const IDIOMAS = ['es', 'en', 'pt', 'fr', 'de', 'it', 'ru', 'zh-CN', 'ja', 'ko', 'ar', 'hi', 'tr', 'pl', 'id', 'vi'];
const ES = fs.readFileSync(SC + '/i18n/es.txt', 'utf8').trim().split('\n').map(l => l.slice(l.indexOf('|') + 1));
const DIC = l => l === 'es' ? {} : JSON.parse(fs.readFileSync(`${SC}/src/ui/i18n/${l}.json`, 'utf8')).t;
(async () => {
  execSync('python3 armar/herramientas.py poner --beta escaneo,camaras,wifi', { cwd: SC });   // con Cámaras y Wifi de prueba: tienen su capa de idiomas
  try { execSync(`go build -ldflags "-X main.canal=prueba" -o ${BIN} .`, { cwd: SC + '/src' }); } finally { execSync('python3 armar/herramientas.py sacar', { cwd: SC }); }
  const home = fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-home-'), conf = home + '/.config/OndiScanner'; fs.mkdirSync(conf, { recursive: true });
  fs.writeFileSync(conf + '/ultimo.json', JSON.stringify(require('./red-grande.js')(260)));
  // sin ping en el sistema (algunos contenedores): uno de mentira que contesta 127.* y 10.20.* y no los .66
  let PATHX = process.env.PATH, falso = false; try { execSync('command -v ping', { stdio: 'ignore', shell: '/bin/sh' }); } catch (e) { falso = true; const d = fs.mkdtempSync(os.tmpdir() + '/ondi-ping-'); fs.writeFileSync(d + '/ping', '#!/bin/sh\nip=""; for a in "$@"; do ip="$a"; done\ncase "$ip" in *.66) sleep 0.6; exit 1;; 127.*|10.20.*) echo "64 bytes from $ip: icmp_seq=1 ttl=64 time=0.$(date +%N | cut -c1-3) ms"; exit 0;; *) sleep 1; exit 1;; esac\n', { mode: 0o755 }); PATHX = d + ':' + PATHX; }
  const pr = spawn(BIN, ['--sin-avisos'], { env: { ...process.env, PATH: PATHX, HOME: home, XDG_CONFIG_HOME: home + '/.config', LANG: 'pt_BR.UTF-8', LANGUAGE: '', LC_ALL: '', LC_MESSAGES: '', DISPLAY: '', BROWSER: 'true' } });
  const lin = await new Promise(r => pr.stdout.once('data', d => r(String(d)))); if (!/127\.0\.0\.1:47800\//.test(lin)) throw new Error('el 47800 está ocupado: ' + lin);
  process.on('exit', () => { try { pr.kill(); } catch (e) {} });
  const b = await chromium.launch(), errs = [];
  const nueva = async (w, h, tema = 'light') => { const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(`${w} ${tema}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${w} ${tema}: ${m.text()}`); });
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); return p; };
  const ir = async (p, espera = 700) => { await p.goto('http://127.0.0.1:47800/'); await p.waitForTimeout(espera); };
  const idioma = async (p, l) => p.evaluate(async l => (await fetch('/api/idioma', { method: 'POST', headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content }, body: JSON.stringify({ idioma: l }) })).status, l);

  // ----- 1. la bienvenida: la primera vez, con el idioma del sistema (pt) marcado -----
  let p = await nueva(1440, 900); await ir(p);
  ok('bienvenida · aparece la primera vez, con el idioma del sistema marcado', await p.isVisible('.bienv') && await p.getAttribute('.bienv [data-idioma="pt"]', 'aria-checked') === 'true' && /Escolha o idioma/.test(await p.textContent('#bienv-t')));
  ok('bienvenida · los 16 idiomas, cada uno escrito en su idioma', await p.$$eval('.bienv [data-idioma]', l => l.length) === 16 && /Русский/.test(await p.textContent('.bienv')) && /العربية/.test(await p.textContent('.bienv')));
  await p.screenshot({ path: SAL + '/bienvenida.png' });
  await p.click('.bienv [data-idioma="ar"]'); ok('bienvenida · al tocar árabe cambia el título y pasa a derecha a izquierda', await p.getAttribute('.bienv', 'dir') === 'rtl' && /اختر اللغة/.test(await p.textContent('#bienv-t')));
  await p.screenshot({ path: SAL + '/bienvenida-ar.png' });
  await p.focus('.bienv [data-idioma="ar"]'); await p.keyboard.press('ArrowLeft'); ok('bienvenida · las flechas recorren los idiomas', await p.evaluate(() => document.activeElement.dataset.idioma) !== 'ar');
  await p.click('.bienv [data-idioma="de"]'); await Promise.all([p.waitForNavigation(), p.click('#bienv-ir')]); await p.waitForTimeout(700);
  ok('bienvenida · «Weiter» entra al programa en alemán y queda guardado', !(await p.isVisible('.bienv')) && await p.getAttribute('html', 'lang') === 'de' && /Scannen/.test(await p.textContent('#ir')) && fs.readFileSync(conf + '/idioma.txt', 'utf8') === 'de');

  // el globo de arriba: el menú común de las apps (idiomas.js), con los 16, español primero e inglés segundo
  await p.click('.top-der .idm-b'); await p.waitForTimeout(200); const men = await p.$$eval('.idm-m .idm-o', l => l.map(o => o.dataset.idioma + (o.getAttribute('aria-checked') === 'true' ? '*' : '')));
  ok('globo · el menú común con los 16 idiomas, español primero, inglés segundo y el actual marcado', men.length === 16 && men[0].startsWith('es') && men[1] === 'en' && men.includes('de*'), men.slice(0, 4).join(' '));
  await Promise.all([p.waitForNavigation(), p.click('.idm-m [data-idioma="en"]')]); await p.waitForTimeout(500); ok('globo · elegir otro idioma lo cambia al momento', await p.getAttribute('html', 'lang') === 'en' && /Scan/.test(await p.textContent('#ir')));
  // ----- 2. la lista densa en español -----
  await idioma(p, 'es'); await ir(p);
  const L = await p.evaluate(() => { const f = [...document.querySelectorAll('#filas tr[data-k]')]; return { n: f.length, ico: f.filter(r => r.querySelector('.c-ico .ov-t svg use')).length, alto: Math.max(...f.slice(0, 50).map(r => r.getBoundingClientRect().height)), ancho: document.documentElement.scrollWidth <= innerWidth }; });
  ok('lista · 263 equipos, cada fila con su ícono chico del tipo', L.n === 263 && L.ico === 263, `${L.n} filas, ${L.ico} con ícono`);
  ok('lista · una línea por equipo (filas de 32 px) y sin desborde de costado', L.alto <= 34 && L.ancho, `alto ${L.alto}`);
  const t = await p.evaluate(() => { const m = []; for (let i = 0; i < 5; i++) { const t0 = performance.now(); pintar(); m.push(performance.now() - t0); } const base = ST.filas, big = []; for (let k = 0; k < 4; k++) for (const r of base) big.push(Object.assign({}, r, { ip: r.ip.replace(/^10\.20\./, '10.' + (21 + k) + '.'), k: r.k + k, _h: '' })); ST.filas = big; const t1 = performance.now(); pintar(); const g = performance.now() - t1; ST.filas = base; pintar(); return { chica: Math.min(...m), grande: g }; });
  ok('lista · no se traba: 263 equipos en menos de 80 ms y 1052 en menos de 400 ms', t.chica < 80 && t.grande < 400, `${t.chica.toFixed(0)} ms y ${t.grande.toFixed(0)} ms`);
  const orden = await p.evaluate(() => [...document.querySelectorAll('#filas tr[data-k] .c-ip')].slice(5, 9).map(x => x.textContent));
  ok('lista · la IP se ordena como número (.9 antes que .10)', orden.join(' ') === '10.20.0.8 10.20.0.9 10.20.0.10 10.20.0.11', orden.join(' '));
  for (const o of ['nombre', 'tipo', 'fab', 'mac', 'vlan', 'serv', 'ms']) await p.click(`th[data-o="${o}"]`);
  ok('lista · todas las columnas se ordenan (y lo dicen con aria-sort)', await p.getAttribute('th[data-o="ms"]', 'aria-sort') === 'ascending' && !errs.length);
  await p.click('th[data-o="ip"]');
  await p.screenshot({ path: SAL + '/lista-claro.png' });
  // encontrar un AP: el filtro por tipo y buscar
  const t0 = Date.now(); await p.click('#tipos [data-tipo="ap"]'); const aps = await p.$$eval('#filas tr[data-k]', f => f.map(r => r.querySelector('.ov-t').classList.contains('ap')));
  ok('buscar · el filtro «Access points» deja solo los AP, con su ícono aqua', aps.length === 28 && aps.every(Boolean), aps.length + ' filas');
  await p.click('#tipos [data-tipo=""]'); await p.fill('#buscar', 'u6 patio'); await p.waitForTimeout(150);
  const bq = await p.evaluate(() => ({ n: document.querySelectorAll('#filas tr[data-k]').length, marcas: document.querySelectorAll('#filas mark').length, cuenta: document.getElementById('cuenta').textContent }));
  ok('buscar · varias palabras en cualquier dato, lo encontrado resaltado y la cuenta', bq.n >= 1 && bq.marcas >= 2 && /de 263/.test(bq.cuenta), JSON.stringify(bq) + ` · ${Date.now() - t0} ms`);
  await p.fill('#buscar', ''); await p.click('#filas tr[data-k]'); await p.keyboard.press('Escape'); await p.keyboard.press('/');
  ok('teclado · «/» va al buscador', await p.evaluate(() => document.activeElement.id) === 'buscar');
  await p.keyboard.type('vlan 40'); await p.waitForTimeout(100); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150);
  const sel = await p.evaluate(() => ({ sel: ST.sel, vlan: (ST.filas.find(r => r.k === ST.sel) || {}).vlan, ficha: !document.getElementById('detalle').hidden }));
  ok('teclado · la flecha elige el primero de lo buscado y abre su ficha', sel.vlan === 40 && sel.ficha, JSON.stringify(sel));
  await p.keyboard.press('ArrowDown'); ok('teclado · la flecha recorre la lista', await p.evaluate(s => ST.sel !== s, sel.sel));
  ok('ficha · los servicios con su nombre y su puerto (no «(80), (554)»)', await p.evaluate(() => { const d = document.querySelector('.fi-sv').textContent; return /HTTP\s*80/.test(d) && !/\(\d+\)/.test(d); }), await p.textContent('.fi-sv'));
  await p.keyboard.press('Escape'); await p.fill('#buscar', '');

  // ----- 3. ping -----
  await p.click('tr[data-k^="127.0.0.1|"] .pg'); await p.click('tr[data-k^="10.20.0.66|"] .pg');
  await p.waitForFunction(() => { const x = PING.ips.get('127.0.0.1'); return x && x.n >= 3; }, null, { timeout: 15000 });
  const pg = await p.evaluate(() => ({ celda: document.querySelector('[data-pms="127.0.0.1"]').textContent, tira: document.querySelectorAll('#pings .pi').length, lat: !!document.querySelector('[data-pms="127.0.0.1"] .latido .lt-l'), x: PING.ips.get('127.0.0.1'), y: PING.ips.get('10.20.0.66') }));
  ok('ping · desde la fila: el tiempo en ms y el latido en la celda', /ms/.test(pg.celda) && pg.lat && pg.x.perdidos === 0, pg.celda);
  ok('ping · a varios a la vez, en la tira de arriba', pg.tira === 2);
  if (falso) ok('ping · el que no contesta suma perdidos y lo dice', pg.y && pg.y.perdidos >= 1 && pg.y.perdidos === pg.y.n, JSON.stringify(pg.y));
  await p.click('tr[data-k^="127.0.0.1|"]'); await p.waitForTimeout(1300);
  const fp = await p.evaluate(() => ({ t: document.querySelector('.fi-ping').textContent, svg: !!document.querySelector('.fi-ping .latido') }));
  ok('ping · en la ficha: latido, mín./prom./máx., perdidos y TTL, y «Parar»', fp.svg && /Mín/.test(fp.t) && /perdidos 0/.test(fp.t) && /TTL/.test(fp.t) && /Parar/.test(fp.t), fp.t.slice(0, 90));
  await p.screenshot({ path: SAL + '/ping-ficha.png' });
  await p.keyboard.press('Escape'); await p.fill('#buscar', '127.0.0.9'); await p.waitForTimeout(150);
  ok('ping · una IP que no está en la lista se puede pinguear igual', await p.isVisible('#filas [data-ping="127.0.0.9"]'));
  await p.click('#filas [data-ping="127.0.0.9"]'); await p.waitForTimeout(300); ok('ping · aparece en la tira', await p.$$eval('#pings .pi', l => l.length) === 3);
  await p.fill('#buscar', ''); await p.click('[data-pingtodos]'); await p.waitForTimeout(6500);
  const quedan = await p.evaluate(async () => Object.keys(await (await fetch('/api/ping', { method: 'POST', headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content }, body: '{"ips":[]}' })).json()).length);
  ok('ping · «Parar todos» y el programa deja de pinguear solo', await p.isHidden('#pings') && quedan === 0);

  // ----- 4. la red de la placa activa -----
  const est = await p.evaluate(async () => (await (await fetch('/api/estado', { headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content } })).json()).redes);
  ok('red · arranca en la red de la placa activa, con su máscara de verdad', est.length > 0 && await p.inputValue('#red') === est[0].red && est[0].prefijo > 0 && /^\d+\.\d+\.\d+\.\d+$/.test(est[0].mascara), JSON.stringify(est[0]));
  ok('red · un botón por placa, el de la activa marcado', await p.$$eval('#mias [data-red]', l => l.length) >= est.length && await p.getAttribute('#mias [data-red]', 'aria-pressed') === 'true');
  // con wifi (el contenedor no tiene): el programa contesta lo que contestaría una portátil con wifi y cable
  await p.route('**/api/estado', async r => { const x = await (await r.fetch()).json(); x.redes = [{ ip: '192.168.10.23', red: '192.168.10.0/24', placa: 'Wi-Fi', cuantos: 254, prefijo: 24, mascara: '255.255.255.0', wifi: true, ssid: 'Oficina-5G', activa: true }, { ip: '10.20.0.250', red: '10.20.0.0/24', placa: 'Ethernet 2', cuantos: 254, prefijo: 16, mascara: '255.255.0.0', entera: '10.20.0.0/16' }]; r.fulfill({ json: x }); });
  await ir(p); const chips = await p.$$eval('#mias [data-red]', l => l.map(b => b.textContent + '|' + b.getAttribute('aria-pressed') + '|' + b.title));
  ok('red · con wifi: el nombre de la red, la activa primero y marcada', await p.inputValue('#red') === '192.168.10.0/24' && /Oficina-5G/.test(chips[0]) && /\|true\|/.test(chips[0]) && /máscara 255\.255\.255\.0/.test(chips[0]), chips[0]);
  ok('red · la red grande (/16) propone la /24 de esta compu y lo explica', /La red entera es 10\.20\.0\.0\/16/.test(chips[1]), chips[1].split('|')[2]);
  await p.screenshot({ path: SAL + '/red-automatica.png', clip: { x: 0, y: 0, width: 1440, height: 260 } });
  await p.click('#mias [data-red="10.20.0.0/24"]'); ok('red · elegir otra placa cambia la red a recorrer (y se puede escribir a mano)', await p.inputValue('#red') === '10.20.0.0/24');
  await p.unroute('**/api/estado');

  // ----- 5. cada idioma: sin textos sin traducir, sin desbordes, árabe de derecha a izquierda -----
  for (const l of IDIOMAS) {
    await idioma(p, l);
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const q = w === 1440 ? p : await nueva(w, h); if (q !== p) { await q.route('**/api/idioma', r => r.continue()); }
      await ir(q, 600);
      const r = await q.evaluate(async () => { const malos = new Set(), ver = el => el && el.offsetParent !== null;
        const revisar = () => { for (const el of document.querySelectorAll('button, .btn, .tipos button, .vistas button, th, .mias button, .et, .id-op')) if (ver(el) && el.scrollWidth > el.clientWidth + 2 && !el.closest('.tabla td')) malos.add((el.id || el.className || el.tagName) + ': ' + el.textContent.trim().slice(0, 30)); };
        const esperar = ms => new Promise(r => setTimeout(r, ms)); revisar();
        for (const v of ['tarjetas', 'red', 'lista']) { ponerVista(v); await esperar(60); revisar(); }
        ponerVista('red'); await esperar(50); const bo = document.querySelector('.vr-sw .boca[data-n="1"]'); if (bo) { bo.dispatchEvent(new MouseEvent('click', { bubbles: true })); await esperar(50); revisar(); }
        ponerVista('lista'); ST.sel = ST.filas.find(x => x.ip === '192.168.1.64').k; pintar(); await esperar(30); revisar(); ST.sel = ST.filas.find(x => x.ip === '10.20.0.3').k; pintar(); await esperar(30); revisar();
        for (const b of ['#redbtn', '#informe', '#celbtn', '.idm-b', '#ondiweb']) { const x = document.querySelector(b); if (ver(x)) { x.click(); await esperar(80); revisar(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); } }
        document.querySelector('.seg-snmp [data-v="3"]').click(); revisar();
        const s = document.querySelector('#buscar'); s.value = 'xyz-nada'; s.dispatchEvent(new Event('input')); await esperar(50); s.value = '127.0.0.9'; s.dispatchEvent(new Event('input')); await esperar(50); revisar(); s.value = ''; s.dispatchEvent(new Event('input')); await esperar(40);
        const ancho = document.documentElement.scrollWidth <= innerWidth + 1;
        const textos = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const el = n.parentElement; if (el && ver(el) && !el.closest('script,style,[data-noi18n],.tabla td,.tj,.vr-eq,.vr-sw svg,#pie') && n.nodeValue.trim()) textos.push(n.nodeValue.trim()); }
        return { faltan: OndiIdioma.faltan(), malos: [...malos], ancho, textos, dir: document.documentElement.dir, lang: document.documentElement.lang, marcaIzq: document.querySelector('.marca').getBoundingClientRect().left };
      });
      const D = DIC(l), espanol = l === 'es' ? [] : [...new Set(r.textos.filter(x => ES.includes(x) && D[x] !== x))];   // un texto en español que en ese idioma se escribe distinto
      ok(`${l} ${w} · sin textos sin traducir`, !r.faltan.length && !espanol.length, [...r.faltan, ...espanol].slice(0, 5).join(' | '));
      ok(`${l} ${w} · sin desbordes (ni de la página ni de botones)`, r.ancho && !r.malos.length, r.malos.slice(0, 4).join(' | '));
      if (l === 'ar' && w === 1440) ok('ar · derecha a izquierda: la marca pasa a la derecha', r.dir === 'rtl' && r.marcaIzq > 700, `dir ${r.dir} · marca en x=${Math.round(r.marcaIzq)}`);
      if (w === 1440 && ['es', 'en', 'ar', 'ja'].includes(l)) { await q.evaluate(() => { ponerVista('lista'); ST.sel = null; pintar(); }); await q.screenshot({ path: `${SAL}/idioma-${l}.png` }); }
      if (q !== p) await q.context().close();
    }
    // el informe en ese idioma
    await ir(p, 300); const inf0 = await p.evaluate(async () => { const h = { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content }; const u = (await (await fetch('/api/informe', { method: 'POST', headers: h, body: '{"cliente":"Cliente de prueba"}' })).json()).url; return await (await fetch(u)).text(); }), inf = inf0.replace(/<script[\s\S]*?<\/script>/g, '');
    const lang = (/<html lang="([^"]+)"/.exec(inf) || [])[1], D2 = DIC(l), quedan = l === 'es' ? [] : ['Relevamiento de red', 'Hecho con <b>Ondi Scanner</b>, el escáner de red gratis de Ondi', 'Para revisar', 'equipos que responden', 'Marca y modelo'].filter(x => inf.includes(x) && D2[x] !== x);
    ok(`${l} · el informe sale en ese idioma`, lang === l && !quedan.length, quedan.join(', '));
  }
  // las otras puertas (Ondi Cámaras y Ondi Wifi, con su capa de es/en/pt) reciben el idioma del programa
  for (const [l, esp] of [['pt', 'pt'], ['fr', 'en']]) { await ir(p, 300); await idioma(p, l); for (const h of ['camaras', 'wifi']) { await p.goto(`http://127.0.0.1:47800/ondi/herr/${h}/`); await p.waitForTimeout(500); const lg = await p.evaluate(() => document.documentElement.lang);
    ok(`puertas · Ondi ${h === 'wifi' ? 'Wifi' : 'Cámaras'} abre en ${esp} si el programa está en ${l}`, lg === esp, lg); } }

  // ----- 6. capturas para la entrega: oscuro, íconos y celular -----
  await ir(p, 300); await idioma(p, 'es');
  const o = await nueva(1440, 900, 'dark'); await ir(o); await o.screenshot({ path: SAL + '/lista-oscuro.png' });
  await o.evaluate(() => ponerVista('tarjetas')); await o.waitForTimeout(500); await o.screenshot({ path: SAL + '/iconos-oscuro.png' }); await o.evaluate(() => ponerVista('lista'));
  const c = await nueva(390, 844); await ir(c); await c.screenshot({ path: SAL + '/celular.png' }); await c.evaluate(() => { ST.sel = ST.filas.find(x => x.ip === '10.20.0.9').k; pintar(); }); await c.waitForTimeout(300); await c.screenshot({ path: SAL + '/celular-ficha.png' });
  ok('sin errores en ninguna página', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); pr.kill();
  const n = R.filter(Boolean).length; console.log(`\n${n}/${R.length} · capturas en ${SAL}`); process.exit(n === R.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
