// Prueba de Ondi Scanner 1.8 «diseño con volumen» (Christian 20/12: «con esa calidad tiene que tener el software»):
// los dos estilos de la prueba (A «Estudio» y B «Vidrio», en Apariencia), el tema (automático, claro, oscuro), los equipos
// dibujados con volumen (todos los tipos, grande y chico) y las capturas de las dos versiones en 1440/1024/768/390, claro y
// oscuro, con la red falsa grande (red-grande.js) y una revisión de obra inventada (avisos por equipo y chequeos de la red).
// Uso: node servidor/pruebas/scanner/diseno.js [carpeta de capturas]
// (usa el puerto 47800: si otro programa lo tiene, correla en su propia red: unshare -n sh -c 'ip link set lo up; node …')
const { chromium } = require('playwright'); const { spawn, execSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const SAL = process.argv[2] || fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-18-'); fs.mkdirSync(SAL, { recursive: true });
const SC = path.join(__dirname, '../../../ondi/scanner'), BIN = os.tmpdir() + '/ondi-scanner-18';
const ESTILOS = ['estudio', 'vidrio'], ANCHOS = process.env.RAPIDO ? [[1440, 900], [390, 844]] : [[1440, 900], [1024, 768], [768, 1024], [390, 844]];
// la red falsa grande, con una revisión de obra inventada y los tipos nuevos de dibujo (Mac, notebook, televisor, tablet)
function red() { const d = require('./red-grande.js')(260), E = d.equipos;
  const av = { 3: [{ id: 'http', n: 'a' }, { id: 'upnp', n: 'a' }], 8: [{ id: 'half', n: 'a', p: { p: 'Gi1/0/7' } }], 12: [{ id: 'viejo', n: 'a', p: { v: 'V5.4.5 build 170124', a: '2017' } }], 17: [{ id: 'rtsp', n: 'r' }], 24: [{ id: 'crc', n: 'a', p: { p: '1/0/5', n: '1820' } }] };
  for (const [i, a] of Object.entries(av)) { E[i].avisos = a; E[i].sem = a.some(x => x.n === 'r') ? 'r' : 'a'; }
  E.forEach(e => { if (!e.avisos && !e.falta) e.sem = e.repetida || e.activa === false || (e.puertos || []).includes(23) ? 'r' : e.otra ? 'a' : 'v'; });
  const mas = [['10.20.3.201', 'pc', 'Apple, Inc.', 'iMac24,1', 'iMac-Recepcion', [445, 5900], ['_smb._tcp', '_device-info._tcp']], ['10.20.3.202', 'pc', 'Apple, Inc.', 'MacBookPro18,3', 'MacBook de Ana', [445], ['_companion-link._tcp']],
    ['10.20.4.203', 'iot', 'Google, Inc.', 'Chromecast', 'TV Sala de reuniones', [8008, 8009], ['_googlecast._tcp']], ['10.20.2.204', 'movil', 'Apple, Inc.', 'iPad Pro 11 (M4)', 'iPad Caja', [], ['_apple-mobdev2._tcp']]];
  mas.forEach(([ip, tipo, fab, modelo, nombre, puertos, bonjour], i) => E.push({ t: 'equipo', ip, k: ip + '|AE:00:00:00:00:0' + i, mac: 'AE:00:00:00:00:0' + i, fab, modelo, nombre, tipo, puertos, bonjour, ms: 3 + i, sem: 'v', fuentes: ['mdns'] }));
  d.revision = { red: [{ id: 'dhcp_varios', e: 'mal', p: { n: '2', s: '10.20.0.1, 10.20.0.77' } }, { id: 'gw_ok', e: 'ok', p: { ip: '10.20.0.1' } }, { id: 'dns_ojo', e: 'ojo', p: { s: '10.20.0.1' } }, { id: 'upnp_prendido', e: 'ojo', p: { ip: '10.20.0.1' } }, { id: 'enl_mal', e: 'ojo', p: { n: '2', s: 'SW-CORE Gi1/0/7, SW-PISO2 1/0/5' } }] };
  return d; }
(async () => {
  execSync('python3 armar/herramientas.py poner --beta escaneo', { cwd: SC });
  try { execSync(`go build -ldflags "-X main.canal=prueba" -o ${BIN} .`, { cwd: SC + '/src' }); } finally { execSync('python3 armar/herramientas.py sacar', { cwd: SC }); }
  const home = fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-home-'), conf = home + '/.config/OndiScanner'; fs.mkdirSync(conf, { recursive: true });
  fs.writeFileSync(conf + '/ultimo.json', JSON.stringify(red())); fs.writeFileSync(conf + '/idioma.txt', 'es');
  const pr = spawn(BIN, ['--sin-avisos'], { env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home + '/.config', DISPLAY: '', BROWSER: 'true' } });
  const lin = await new Promise(r => pr.stdout.once('data', d => r(String(d)))); if (!/127\.0\.0\.1:47800\//.test(lin)) throw new Error('el 47800 está ocupado: ' + lin);
  process.on('exit', () => { try { pr.kill(); } catch (e) {} });
  const b = await chromium.launch(), errs = [];
  const nueva = async (w, h, tema = 'light', estilo) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema }); const p = await ctx.newPage();
    if (estilo) await ctx.addInitScript(e => { try { localStorage.setItem('ondi.scanner.estilo', e); } catch (_) {} }, estilo);
    p.on('pageerror', e => errs.push(`${w} ${tema}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${w} ${tema}: ${m.text()}`); });
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await p.goto('http://127.0.0.1:47800/'); await p.waitForTimeout(900); return p; };
  const ancho = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  // ----- 0. la lista manda: la revisión en un renglón y al menos 14 equipos a la vista en 1440 × 900 (Christian 28/12) -----
  { const q = await nueva(1440, 900), alto = () => q.evaluate(() => { const T = document.querySelector('.tabla-caja').getBoundingClientRect(); return { rev: Math.round(document.getElementById('revision').getBoundingClientRect().height), filas: [...document.querySelectorAll('#filas tr')].filter(r => r.getBoundingClientRect().bottom <= T.bottom).length, chips: document.querySelectorAll('#revision [data-rvred]').length }; });
    const a = await alto(); ok('revisión · un renglón, con los problemas de la red a la vista, y 14 equipos o más', a.rev <= 44 && a.filas >= 14 && a.chips === 4, JSON.stringify(a));
    await q.click('#revision [data-rvtodo]'); await q.waitForTimeout(80); const c = await alto(); await q.click('#revision [data-rvtodo]'); await q.waitForTimeout(80); const d = await alto(); ok('revisión · «La red» abre los chequeos que están bien y los vuelve a guardar', c.chips === 5 && c.rev > a.rev && d.rev === a.rev, JSON.stringify([c, d])); 
    await q.click('#revision [data-rvmas]'); await q.waitForTimeout(80); const m = await q.evaluate(() => [...document.querySelectorAll('#revision .rv-cab .rv-fila button')].filter(b => !b.offsetParent).length), g = await alto(); await q.click('#revision [data-rvmas]'); await q.waitForTimeout(80); const z = await alto(); ok('revisión · lo que no entra se despliega con «+N» y se vuelve a guardar', !m && g.rev > a.rev && z.rev === a.rev, JSON.stringify([m, g, z])); await q.context().close(); }

  // ----- 1. los dibujos: cada tipo, grande y chico, claro y oscuro -----
  let p = await nueva(1440, 900);
  const F = await p.evaluate(() => { const V = OndiVisual, L = [{ tipo: 'router' }, { tipo: 'switch' }, { tipo: 'camara', modelo: 'DS-2CD2T47G2-L' }, { tipo: 'camara', modelo: 'DS-2CD2143G2-I' }, { tipo: 'camara', modelo: 'DS-2CD2387G2-LU' }, { tipo: 'camara', modelo: 'SD49425XB-HNR' },
      { tipo: 'camara', modelo: 'DS-7616NXI-K2' }, { tipo: 'ap' }, { tipo: 'movil' }, { tipo: 'movil', modelo: 'iPad Pro' }, { tipo: 'pc' }, { tipo: 'pc', modelo: 'ThinkPad T14' }, { tipo: 'impresora' }, { tipo: 'nas' }, { tipo: 'iot' }, { tipo: 'pc', modelo: 'iMac24,1', fab: 'Apple' }, { tipo: 'iot', bonjour: ['_googlecast._tcp'] }, { tipo: 'otro' }];
    const formas = L.map(e => V.formaV(e)), c = document.createElement('div'); c.id = 'hoja'; c.innerHTML = L.map(e => `<div style="width:192px;height:144px">${V.figura(e)}</div>${V.mini(e)}`).join(''); document.body.appendChild(c);
    const vacias = [...c.querySelectorAll('.ov-fig')].filter(s => { const r = s.getBBox(); return r.width < 40 || r.height < 30; }).length; c.remove();
    return { formas, distintas: new Set(formas).size, vacias, peso: Math.max(...L.map(e => V.figura(e).length)) }; });
  ok('dibujos · 18 formas distintas (router, switch, 4 cámaras, grabador, AP, celular, tablet, compu, notebook, impresora, NAS, IoT, Mac, televisor, equipo)', F.distintas === 18 && !F.vacias, F.formas.join(' '));
  ok('dibujos · livianos (cada uno menos de 6 KB de SVG)', F.peso < 6000, F.peso + ' bytes el más grande');
  for (const tema of ['light', 'dark']) { const q = await nueva(1100, 620, tema);
    await q.evaluate(() => { const V = OndiVisual, L = [['Router', { tipo: 'router' }], ['Switch', { tipo: 'switch' }], ['Bala', { tipo: 'camara', modelo: 'DS-2CD2T47G2-L' }], ['Domo', { tipo: 'camara', modelo: 'DS-2CD2143G2-I' }], ['Torreta', { tipo: 'camara', modelo: 'DS-2CD2387G2-LU' }], ['PTZ', { tipo: 'camara', modelo: 'SD49425XB-HNR' }],
        ['Grabador', { tipo: 'camara', modelo: 'DS-7616NXI-K2' }, 'r'], ['Access point', { tipo: 'ap' }], ['Celular', { tipo: 'movil' }], ['Tablet', { tipo: 'movil', modelo: 'iPad Pro' }], ['Compu', { tipo: 'pc' }], ['Notebook', { tipo: 'pc', modelo: 'ThinkPad T14' }],
        ['Impresora', { tipo: 'impresora' }, 'a'], ['NAS', { tipo: 'nas' }], ['IoT', { tipo: 'iot' }], ['Mac', { tipo: 'pc', modelo: 'iMac24,1', fab: 'Apple' }], ['TV / Chromecast', { tipo: 'iot', bonjour: ['_googlecast._tcp'] }], ['Equipo', { tipo: 'otro' }]];
      document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:0;z-index:99;overflow:auto;background:var(--bg);padding:18px;display:grid;grid-template-columns:repeat(6,1fr);gap:10px;font:13px var(--f-body);color:var(--ink)">${L.map(([n, e, s]) => `<div class="tj" style="padding:8px;cursor:default"><div style="height:104px">${V.figura(e, null, s || 'v')}</div><div style="display:flex;gap:8px;align-items:center;margin-top:6px">${V.mini(e)}<b>${n}</b></div></div>`).join('')}</div>`); });   // se agrega (no se reemplaza el body: ahí están los degradados)
    await q.waitForTimeout(200); await q.screenshot({ path: `${SAL}/equipos-${tema === 'light' ? 'claro' : 'oscuro'}.png` }); await q.close(); }

  // ----- 2. Apariencia: el estilo y el tema se eligen y quedan -----
  ok('apariencia · arranca en «Estudio»', await p.getAttribute('html', 'data-estilo') === 'estudio');
  await p.click('#apbtn'); ok('apariencia · el panel abre con los dos estilos y el tema', await p.isVisible('#appop') && await p.$$eval('#appop [data-estilo]', l => l.length) === 2);
  await p.screenshot({ path: SAL + '/apariencia.png' });
  await p.click('#appop [data-estilo="vidrio"]'); await p.waitForTimeout(250);
  ok('apariencia · tocar «Vidrio» lo cambia al momento', await p.getAttribute('html', 'data-estilo') === 'vidrio' && await p.getAttribute('#appop [data-estilo="vidrio"]', 'aria-checked') === 'true');
  await p.reload(); await p.waitForTimeout(700); ok('apariencia · queda elegido al volver a abrir', await p.getAttribute('html', 'data-estilo') === 'vidrio');
  await p.click('#apbtn'); await p.click('#appop [data-noche]'); await p.waitForTimeout(250);
  ok('apariencia · el tema oscuro a mano (aunque la compu esté en claro)', await p.getAttribute('html', 'data-theme') === 'dark' && await p.evaluate(() => getComputedStyle(document.body).backgroundColor) !== 'rgb(237, 239, 241)');
  await p.click('.vistas [data-vista="tarjetas"]'); await p.waitForTimeout(300); await p.screenshot({ path: SAL + '/apariencia-noche-a-mano.png' }); await p.click('.vistas [data-vista="lista"]'); await p.click('#apbtn');
  await p.click('#appop [data-auto]'); await p.waitForTimeout(150); ok('apariencia · «Automático» vuelve a seguir a la compu', !(await p.getAttribute('html', 'data-theme')));
  await p.keyboard.press('Escape'); ok('apariencia · Esc lo cierra', !(await p.isVisible('#appop')));
  const t = await p.evaluate(() => { const base = ST.filas, big = []; for (let k = 0; k < 4; k++) for (const r of base) big.push(Object.assign({}, r, { k: r.k + k, _h: '' })); ST.filas = big; const t1 = performance.now(); pintar(); const g = performance.now() - t1; ST.filas = base; pintar(); return g; });
  ok('lista · con los dibujos nuevos no se traba (1068 equipos en menos de 400 ms)', t < 400, t.toFixed(0) + ' ms');
  await p.close();

  // ----- 3. las capturas: las dos versiones en cada ancho, claro y oscuro -----
  for (const estilo of ESTILOS) for (const tema of ['light', 'dark']) for (const [w, h] of ANCHOS) {
    const q = await nueva(w, h, tema, estilo), nom = `${estilo}-${tema === 'light' ? 'claro' : 'oscuro'}-${w}`;
    const est = await q.evaluate(() => ({ e: document.documentElement.dataset.estilo, filas: document.querySelectorAll('#filas tr[data-k]').length, rev: !document.getElementById('revision').hidden }));
    ok(`${nom} · el estilo, la lista con 267 equipos, la revisión y sin desborde de costado`, est.e === estilo && est.filas === 267 && est.rev && await ancho(q), JSON.stringify(est));
    await q.screenshot({ path: `${SAL}/${nom}.png` });
    if (w === 1440 || w === 390) { await q.click('tr[data-k^="10.20.0.19|"]'); await q.waitForTimeout(350); await q.screenshot({ path: `${SAL}/${nom}-ficha.png` }); await q.keyboard.press('Escape'); }
    if (w === 1440 || w === 768) { await q.click('.vistas [data-vista="tarjetas"]'); await q.waitForTimeout(500); await q.screenshot({ path: `${SAL}/${nom}-iconos.png` }); ok(`${nom} · vista Íconos sin desborde`, await ancho(q)); await q.click('.vistas [data-vista="lista"]'); }
    if (w === 1024) { await q.click('.vistas [data-vista="red"]'); await q.waitForTimeout(500); await q.screenshot({ path: `${SAL}/${nom}-red.png` }); await q.click('.vistas [data-vista="lista"]'); }
    await q.close(); }
  // la pantalla vacía (sin escaneo) en las dos versiones
  for (const estilo of ESTILOS) for (const tema of ['light', 'dark']) { const q = await nueva(1440, 900, tema, estilo); await q.evaluate(() => { ST.filas = []; ST.revision = null; ST.fin = ''; pintar(); }); await q.waitForTimeout(300); await q.screenshot({ path: `${SAL}/${estilo}-${tema === 'light' ? 'claro' : 'oscuro'}-vacio.png` }); await q.close(); }
  ok('sin errores en la consola', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); pr.kill();
  console.log(`\n${R.filter(Boolean).length}/${R.length} · capturas en ${SAL}`); process.exit(R.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
