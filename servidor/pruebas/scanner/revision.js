// Prueba de Ondi Scanner 1.7 «Revisión de la obra» (seguridad y problemas de red, solo lectura) con una obra falsa:
//   - camaras-falsas.py --obra: dos Hikvision sin activar con la IP de fábrica (IP repetida), una Hikvision con firmware de
//     2019 (CVE-2021-36260), una Dahua serie 3 de 2020 (CVE-2021-33044/33045) y la Dahua de siempre en la IP de fábrica;
//   - dhcp-falso.py: dos servidores DHCP en la misma red;
//   - switch-falso.py: el AP a 100 Mb/s en medio dúplex y el NAS con errores de CRC (se leen por SNMP);
//   - 1.7.1, en camaras-falsas.py --obra: un router de proveedor por UPnP (127.0.0.5) con nombre genérico «UPNP IGD» y el
//     modelo en entidades numéricas (y doble-escapadas), y una impresora (127.0.0.6) con HTML escapado en el nombre.
// Necesita Linux y root (DHCP en 67/68 y SNMP en 161). Uso: node servidor/pruebas/scanner/revision.js [carpeta de capturas]
const { chromium } = require('playwright'); const { spawn, execSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const SAL = process.argv[2] || fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-17-'); fs.mkdirSync(SAL, { recursive: true });
const SC = path.join(__dirname, '../../../ondi/scanner'), BIN = os.tmpdir() + '/ondi-scanner-17';
const hijos = []; process.on('exit', () => hijos.forEach(h => { try { h.kill('SIGINT'); } catch (e) {} }));
const arrancar = async conf => { const home = path.dirname(path.dirname(conf)); const pr = spawn(BIN, ['--sin-avisos'], { env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home + '/.config', DISPLAY: '', BROWSER: 'true' } }); hijos.push(pr);
  const lin = await new Promise(r => pr.stdout.once('data', d => r(String(d)))); if (!/127\.0\.0\.1:47800\//.test(lin)) throw new Error('el 47800 está ocupado: ' + lin); return pr; };
const casa = () => { const home = fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-home-'), conf = home + '/.config/OndiScanner'; fs.mkdirSync(conf, { recursive: true }); fs.writeFileSync(conf + '/idioma.txt', 'es'); return conf; };
(async () => {
  execSync('python3 armar/herramientas.py poner --beta escaneo,camaras,wifi', { cwd: SC });
  try { execSync(`go build -ldflags "-X main.canal=prueba" -o ${BIN} .`, { cwd: SC + '/src' }); } finally { execSync('python3 armar/herramientas.py sacar', { cwd: SC }); }
  const b = await chromium.launch(), errs = [];
  const nueva = async (w, h, tema = 'light') => { const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, acceptDownloads: true }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(`${w} ${tema}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${w} ${tema}: ${m.text()}`); });
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await p.goto('http://127.0.0.1:47800/'); await p.waitForTimeout(600); return p; };
  const listo = p => p.waitForFunction(() => !ST.corre, null, { timeout: 60000 }).then(() => p.waitForTimeout(400));
  const idioma = async (p, l) => { await p.evaluate(async l => fetch('/api/idioma', { method: 'POST', headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content }, body: JSON.stringify({ idioma: l }) }), l); await p.reload(); await p.waitForTimeout(600); };

  // ----- 1. la obra: cámaras sin activar, firmware con fallas conocidas, IP repetida, IP de fábrica y dos DHCP -----
  let conf = casa(), pr = await arrancar(conf);
  hijos.push(spawn('python3', [__dirname + '/camaras-falsas.py', '240', '--obra']), spawn('python3', [__dirname + '/dhcp-falso.py', '240']));
  await new Promise(r => setTimeout(r, 900));
  let p = await nueva(1440, 900);
  await p.click('#camaras'); await listo(p);
  const D = await p.evaluate(() => ({ rev: ST.revision, f: ST.filas.map(r => ({ ip: r.ip, k: r.k, sem: r.sem, av: (r.avisos || []).map(a => a.id + ':' + a.n), cve: (r.avisos || []).map(a => a.p && a.p.cve).filter(Boolean) })) }));
  const de = ip => D.f.filter(r => r.ip === ip), uno = ip => de(ip)[0] || { av: [], cve: [] }, red = id => (D.rev && D.rev.red || []).find(c => c.id === id);
  ok('revisión · llega con el escaneo (semáforo y chequeos de la red)', !!D.rev && D.rev.rojo >= 4 && Array.isArray(D.rev.red), JSON.stringify(D.rev && { r: D.rev.rojo, a: D.rev.amarillo, v: D.rev.verde }));
  ok('sin activar · las dos Hikvision de fábrica en rojo, con IP repetida y la IP de fábrica (Hikvision 192.168.1.64)', de('192.168.1.64').length === 2 && de('192.168.1.64').every(r => r.sem === 'r' && ['sinactivar:r', 'repetida:r', 'fabrica_otra:a'].every(x => r.av.includes(x))), JSON.stringify(de('192.168.1.64').map(r => r.av)));
  ok('falla conocida · la Hikvision con firmware de 2019 tiene CVE-2021-36260 (crítica)', uno('192.168.1.65').sem === 'r' && uno('192.168.1.65').cve.includes('CVE-2021-36260'), JSON.stringify(uno('192.168.1.65')));
  ok('falla conocida · la Dahua serie 3 de marzo de 2020 tiene CVE-2021-33044 y CVE-2021-33045', uno('192.168.1.109').cve.join(',') === 'CVE-2021-33044,CVE-2021-33045', JSON.stringify(uno('192.168.1.109')));
  ok('IP de fábrica · la Dahua de siempre en 192.168.1.108 (amarilla, no crítica)', uno('192.168.1.108').sem === 'a' && uno('192.168.1.108').av.includes('fabrica_otra:a'), JSON.stringify(uno('192.168.1.108')));
  ok('DHCP · encuentra los dos servidores (192.0.2.1 y 192.0.2.250) y lo marca en rojo', red('dhcp_varios') && red('dhcp_varios').e === 'mal' && red('dhcp_varios').p.n === '2' && /192\.0\.2\.250/.test(red('dhcp_varios').p.s), JSON.stringify(D.rev && D.rev.red));
  ok('red · revisa también la puerta de enlace, el DNS, el UPnP del router y dice que los enlaces faltan leerlos', ['gw_', 'dns_', 'upnp_', 'enl_nose'].every(x => D.rev.red.some(c => c.id.startsWith(x))), D.rev.red.map(c => c.id).join(' '));
  // la pantalla
  const ui = await p.evaluate(() => ({ vis: !document.getElementById('revision').hidden, leds: document.querySelectorAll('#filas tr[data-k] .c-sem .led').length, filas: document.querySelectorAll('#filas tr[data-k]').length, crit: +(document.querySelector('#revision [data-rv="r"] b') || {}).textContent }));
  ok('pantalla · la revisión arriba de la lista y una luz por equipo', ui.vis && ui.leds === ui.filas && ui.crit === D.f.filter(r => r.sem === 'r').length, JSON.stringify(ui));
  await p.screenshot({ path: SAL + '/revision-compu-claro.png' });
  // 1.7.1: los textos de UPnP decodificados una vez en el programa, el nombre útil y la pantalla escapando igual
  const U = await p.evaluate(() => { const de = ip => ST.filas.find(x => x.ip === ip) || {}, tr = r => document.querySelector(`#filas tr[data-k="${CSS.escape(r.k || '')}"]`) || document.createElement('tr');
    const r = de('127.0.0.5'), i = de('127.0.0.6');
    return { r: { nombre: r.nombre, modelo: r.modelo, fab: r.fab, tipo: r.tipo, fila: tr(r).textContent }, i: { nombre: i.nombre, fila: tr(i).textContent, img: !!tr(i).querySelector('img[src="x"]'), b: [...tr(i).querySelectorAll('b')].some(b => b.textContent === 'Impresora') }, xss: !!window.ondiXSS }; });
  ok('UPnP · el router se llama «Router ZTE F6201B» (no «UPNP IGD») y su modelo sale decodificado (no «&#70;&#54;…»)', U.r.nombre === 'Router ZTE F6201B' && U.r.modelo === 'F6201B' && U.r.fab === 'ZTE' && U.r.tipo === 'router' && /Router ZTE F6201B/.test(U.r.fila) && !/&#|&amp;|UPNP IGD/i.test(U.r.fila), JSON.stringify(U.r));
  ok('UPnP · un nombre con HTML adentro se ve como texto: sin etiquetas ni código del equipo', U.i.nombre === '<b>Impresora</b> & <img src=x onerror=window.ondiXSS=1> oficina' && U.i.fila.includes('<b>Impresora</b> & <img') && !U.i.img && !U.i.b && !U.xss, JSON.stringify(U.i));
  await p.click(`#filas tr[data-k="${D.f.find(r => r.ip === '127.0.0.5').k}"]`); await p.waitForTimeout(300);
  const fr = await p.evaluate(() => ({ h: document.querySelector('#detalle h2').textContent, t: document.getElementById('detalle').textContent }));
  ok('UPnP · la ficha del router: «Router ZTE F6201B», modelo F6201B, sin entidades', fr.h === 'Router ZTE F6201B' && /F6201B/.test(fr.t) && !/&#|UPNP IGD/i.test(fr.t), fr.h);
  await p.screenshot({ path: SAL + '/router-upnp-ficha.png' });
  await p.click('#revision [data-rv="g:sinactivar"]'); await p.waitForTimeout(150);
  ok('filtro · «Sin activar» deja solo las dos cámaras sin activar', (await p.$$('#filas tr[data-k]')).length === 2 && /2 de/.test(await p.textContent('#cuenta')));
  await p.click('#revision [data-rv="g:sinactivar"]'); await p.click('#revision [data-rv="r"]'); await p.waitForTimeout(150);
  ok('filtro · «Crítico» deja solo los rojos', (await p.$$('#filas tr[data-k]')).length === D.f.filter(r => r.sem === 'r').length);
  await p.click('#revision [data-rv="r"]');
  await p.click('th[data-o="sem"]'); ok('orden · por revisión: primero los críticos', await p.evaluate(() => ST.vista[0].sem === 'r' && ST.vista[ST.vista.length - 1].sem !== 'r'));
  const iDhcp = D.rev.red.findIndex(c => c.id === 'dhcp_varios'); ok('red · un problema crítico de la red queda a la vista, sin abrir nada', await p.isVisible(`#revision [data-rvred="${iDhcp}"]`)); await p.click(`#revision [data-rvred="${iDhcp}"]`); await p.waitForTimeout(150);
  const det = await p.textContent('#revision .rv-det'); ok('red · tocar «Hay 2 servidores DHCP» explica qué pasa y qué hacer', /192\.0\.2\.250/.test(det) && /Dejá uno solo/.test(det), det.slice(0, 120));
  await p.screenshot({ path: SAL + '/revision-dhcp.png' }); await p.click(`#revision [data-rvred="${iDhcp}"]`);
  await p.click(`#filas tr[data-k="${uno('192.168.1.65').k}"]`); await p.waitForTimeout(300);
  const fi = await p.textContent('#detalle'); ok('ficha · la falla con su resumen, qué hacer, CVSS y la fuente', /Vulnerabilidad crítica/.test(fi) && /CVE-2021-36260/.test(fi) && /CVSS 9\.8/.test(fi) && /nvd\.nist\.gov/.test(fi) && /Actualizá el firmware/.test(fi), fi.slice(0, 160));
  await p.screenshot({ path: SAL + '/ficha-falla-compu.png' });
  // CSV
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csv')]); const csv = fs.readFileSync(await dl.path(), 'utf8');
  const l65 = csv.split('\r\n').find(l => l.startsWith('"192.168.1.65"')) || '';
  ok('CSV · columnas «Revisión», «Qué pasa y qué hacer» y «Firmware», con la falla y su fuente', /"Revisión";"Qué pasa y qué hacer";"Firmware"/.test(csv) && /"Crítico"/.test(l65) && /CVE-2021-36260/.test(l65) && /nvd\.nist\.gov/.test(l65), l65.slice(0, 140));
  const l5 = csv.split('\r\n').find(l => l.startsWith('"127.0.0.5"')) || ''; ok('CSV · el router con su nombre y modelo decodificados', /^"127\.0\.0\.5";"Router ZTE F6201B";/.test(l5) && /"F6201B"/.test(l5) && !/&#/.test(l5), l5.slice(0, 100));
  const l6 = csv.split('\r\n').find(l => l.startsWith('"127.0.0.6"')) || ''; ok('CSV · lo que manda un equipo no se vuelve fórmula en Excel (\'=HYPERLINK…)', l6.includes(';"\'=HYPERLINK(""http://x"",""IP-200"")";'), l6.slice(0, 140));
  // informe
  const url = await p.evaluate(async () => (await (await fetch('/api/informe', { method: 'POST', headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content }, body: JSON.stringify({ cliente: 'Obra de prueba' }) })).json()).url);
  const inf = await p.context().newPage(); await inf.goto('http://127.0.0.1:47800' + url + '#noimprimir'); await inf.waitForTimeout(400); const it = await inf.textContent('body');
  ok('informe · sección de revisión con el semáforo, la red (2 DHCP), los equipos y qué hacer', /Revisión de seguridad y de la red/.test(it) && /Hay 2 servidores DHCP/.test(it) && /CVE-2021-36260/.test(it) && /Equipos para revisar/.test(it) && /Solo lectura/.test(it));
  ok('informe · el router «Router ZTE F6201B» y la impresora con su nombre como texto (sin entidades ni etiquetas)', /Router ZTE F6201B/.test(it) && !/&#|UPNP IGD/.test(it) && it.includes('<b>Impresora</b> & <img') && !(await inf.$('img[src="x"]')) && !(await inf.evaluate(() => window.ondiXSS)));
  await inf.screenshot({ path: SAL + '/informe.png', fullPage: true }); await inf.close();
  // oscuro, tableta y celular
  const pd = await nueva(1440, 900, 'dark'); await pd.click(`#filas tr[data-k="${uno('192.168.1.65').k}"]`); await pd.waitForTimeout(300); await pd.screenshot({ path: SAL + '/revision-compu-oscuro.png' }); await pd.close();
  const pt = await nueva(768, 1024); await pt.screenshot({ path: SAL + '/revision-tableta.png' });
  ok('tableta · sin corrimiento de costado', await pt.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await pt.close();
  for (const tema of ['light', 'dark']) { const pc = await nueva(390, 844, tema);
    ok(`celular ${tema} · revisión visible, luces en cada fila y sin corrimiento de costado`, await pc.isVisible('#revision') && (await pc.$$('#filas tr[data-k] .c-sem .led')).length === ui.filas && await pc.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await pc.screenshot({ path: SAL + `/revision-celular-${tema === 'light' ? 'claro' : 'oscuro'}.png` });
    await pc.click(`#filas tr[data-k="${uno('192.168.1.64').k}"]`); await pc.waitForTimeout(300); await pc.screenshot({ path: SAL + `/ficha-celular-${tema === 'light' ? 'claro' : 'oscuro'}.png` }); await pc.close(); }
  // idiomas: todo traducido (inglés, árabe de derecha a izquierda y japonés)
  for (const l of ['en', 'ar', 'ja']) { await idioma(p, l);
    await p.click(`#revision [data-rvred="${iDhcp}"]`); await p.click(`#filas tr[data-k="${uno('192.168.1.65').k}"]`); await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({ faltan: OndiIdioma.faltan(), txt: document.getElementById('revision').textContent + document.getElementById('detalle').textContent }));
    const es = ['Sin activar', 'Vulnerabilidad', 'servidores DHCP', 'Actualizá', 'Revisión'].filter(x => r.txt.includes(x));
    ok(`${l} · la revisión y la ficha sin textos en español`, !r.faltan.length && !es.length, [...r.faltan, ...es].slice(0, 4).join(' | '));
    await p.screenshot({ path: SAL + `/revision-${l}.png` }); await p.click(`#revision [data-rvred="${iDhcp}"]`); }
  await idioma(p, 'es'); await p.close(); pr.kill(); await new Promise(r => setTimeout(r, 500));

  // ----- 2. los enlaces: leer los switches por SNMP (el AP a 100 Mb/s en medio dúplex y el NAS con errores de CRC) -----
  conf = casa();
  const fa = spawn('python3', [__dirname + '/switch-falso.py', '200', '--escaneo', conf + '/ultimo.json'], { stdio: ['ignore', 'pipe', 'inherit'] }); hijos.push(fa);
  await new Promise(r => fa.stdout.once('data', r)); pr = await arrancar(conf);
  p = await nueva(1440, 900);
  await p.click('#redbtn'); await p.fill('#redcom', 'ondi-prueba'); await p.fill('#redeq', '127.0.0.2-4'); await p.click('#redir');
  await p.waitForFunction(() => ST.topo && ST.topo.equipos && ST.topo.equipos.length === 3 && ST.revision, null, { timeout: 40000 }); await p.waitForTimeout(500);
  const E = await p.evaluate(() => ({ ap: ST.filas.find(r => r.ip === '192.168.10.2'), nas: ST.filas.find(r => r.ip === '192.168.10.40'), cam: ST.filas.find(r => r.ip === '192.168.20.11'), red: ST.revision.red }));
  const ids = r => (r.avisos || []).map(a => a.id).join(',');
  ok('enlaces · el AP a 100 Mb/s y en medio dúplex (boca 1/0/1 de SW-CORE)', ids(E.ap) === 'vel100,half' && E.ap.enlVel === 100 && E.ap.enlDx === 'half' && /SW-CORE 1\/0\/1/.test(E.ap.avisos[0].p.p), ids(E.ap));
  ok('enlaces · el NAS con 1520 errores de CRC', ids(E.nas) === 'crc' && E.nas.avisos[0].p.n === '1520', ids(E.nas));
  ok('enlaces · una cámara a 100 Mb/s es normal: sin aviso de enlace', !/vel|half|crc/.test(ids(E.cam)), ids(E.cam));
  ok('enlaces · el chequeo de la red pasa a «Enlaces con problemas: 2»', E.red.some(c => c.id === 'enl_mal' && c.p.n === '2'), JSON.stringify(E.red));
  await p.click('.vistas [data-vista="lista"]'); await p.click(`#filas tr[data-k="${E.ap.k}"]`); await p.waitForTimeout(300);
  const fa2 = await p.textContent('#detalle'); ok('ficha · el enlace (100 Mb/s · medio dúplex) y por qué', /100 Mb\/s · medio dúplex/.test(fa2) && /Medio dúplex/.test(fa2) && /Enlace a 100 Mb\/s/.test(fa2));
  await p.screenshot({ path: SAL + '/enlaces-ficha.png' });
  ok('sin errores en las páginas', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan · capturas en ' + SAL); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
