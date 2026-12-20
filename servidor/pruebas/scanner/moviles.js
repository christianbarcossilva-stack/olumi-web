// Prueba de Ondi Scanner 1.7.2 «celulares y tablets» (Christian 20/12: «falta que aparezca el celular iPhone conectado») con
// una red falsa de verdad: un puente «lanprueba» (10.77.0.1/24) y tres equipos, cada uno en su espacio de red (netns):
//   - 10.77.0.20 «iPhone de Ana» (MAC privada 6a:1f:…): no contesta el ping ni ningún puerto (iptables) pero sí ARP y
//     Bonjour (iphone-falso.py: multicast, legacy unicast y directo a su IP, con el PTR inverso y model=iPhone18,2);
//   - 10.77.0.21 un Android con MAC aleatoria: solo ARP (ni ping, ni puertos, ni Bonjour) → «Probablemente un celular»;
//   - 10.77.0.30 un equipo de siempre que contesta el ping (MAC universal): no cambia.
// Revisa la lista, el filtro «Celulares», el estado «Solo a nivel de red», la ficha, la vista Íconos, el CSV, el informe,
// otro escaneo con la MAC del iPhone cambiada (rotativa: sin «IP repetida», sin «nuevo» y sin «ya no responde»), claro y
// oscuro, compu, tablet y celular, y los 16 idiomas sin textos sin traducir. Datos inventados.
// Necesita Linux, root, iproute2, iptables y ping. Uso: node servidor/pruebas/scanner/moviles.js [carpeta de capturas]
const { chromium } = require('playwright'); const { spawn, execSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const R = []; const ok = (n, c, d = '') => { R.push(c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const SAL = process.argv[2] || fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-172-'); fs.mkdirSync(SAL, { recursive: true });
const SC = path.join(__dirname, '../../../ondi/scanner'), BIN = os.tmpdir() + '/ondi-scanner-172';
const sh = c => execSync(c, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const hijos = [], EQ = [['ondi-tel1', '10.77.0.20', '6a:1f:02:00:00:20', true], ['ondi-tel2', '10.77.0.21', 'da:a1:19:00:00:21', true], ['ondi-pc3', '10.77.0.30', '00:1b:21:00:00:30', false]];
const limpiar = () => { hijos.forEach(h => { try { h.kill('SIGINT'); } catch (e) {} }); for (const [ns] of EQ) try { sh(`ip netns del ${ns}`); } catch (e) {} try { sh('ip link del lanprueba'); } catch (e) {} };
process.on('exit', limpiar);
const red = () => { limpiar(); sh('ip link add lanprueba type bridge && ip addr add 10.77.0.1/24 dev lanprueba && ip link set lanprueba up');
  EQ.forEach(([ns, ip, mac, mudo], i) => { sh(`ip netns add ${ns} && ip link add v${i}h type veth peer name e0 netns ${ns} && ip link set v${i}h master lanprueba up`);
    sh(`ip netns exec ${ns} sh -c 'ip link set e0 address ${mac} && ip addr add ${ip}/24 dev e0 && ip link set e0 up && ip link set lo up && ip route add 224.0.0.0/4 dev e0'`);
    if (mudo) sh(`ip netns exec ${ns} sh -c 'iptables -A INPUT -p icmp -j DROP && iptables -A INPUT -p tcp -j DROP'`); }); };
const arrancar = async conf => { const home = path.dirname(path.dirname(conf)); const pr = spawn(BIN, ['--sin-avisos'], { env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home + '/.config', DISPLAY: '', BROWSER: 'true' } }); hijos.push(pr);
  const lin = await new Promise(r => pr.stdout.once('data', d => r(String(d)))); if (!/127\.0\.0\.1:47800\//.test(lin)) throw new Error('el 47800 está ocupado: ' + lin); return pr; };
const casa = () => { const home = fs.mkdtempSync(os.tmpdir() + '/ondi-scanner-home-'), conf = home + '/.config/OndiScanner'; fs.mkdirSync(conf, { recursive: true }); fs.writeFileSync(conf + '/idioma.txt', 'es'); return conf; };
(async () => {
  execSync('python3 armar/herramientas.py poner --beta escaneo,camaras,wifi', { cwd: SC });
  try { execSync(`go build -ldflags "-X main.canal=prueba" -o ${BIN} .`, { cwd: SC + '/src' }); } finally { execSync('python3 armar/herramientas.py sacar', { cwd: SC }); }
  red();
  const fa = spawn('ip', ['netns', 'exec', 'ondi-tel1', 'python3', __dirname + '/iphone-falso.py', '10.77.0.20', '300'], { stdio: ['ignore', 'ignore', 'pipe'] }); hijos.push(fa);
  let log = ''; fa.stderr.on('data', d => { log += d; });
  ok('red falsa · el iPhone y el Android no contestan el ping; el equipo de siempre sí', !/ttl=/i.test(sh('ping -c1 -W1 10.77.0.20 || true')) && !/ttl=/i.test(sh('ping -c1 -W1 10.77.0.21 || true')) && /ttl=/i.test(sh('ping -c1 -W1 10.77.0.30 || true')));
  const conf = casa(); let pr = await arrancar(conf);
  const b = await chromium.launch(), errs = [];
  const nueva = async (w, h, tema = 'light') => { const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, acceptDownloads: true }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(`${w} ${tema}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${w} ${tema}: ${m.text()}`); });
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await p.goto('http://127.0.0.1:47800/'); await p.waitForTimeout(600); return p; };
  const escanear = async p => { await p.fill('#red', '10.77.0.10-40'); await p.click('#ir'); await p.waitForFunction(() => !ST.corre && ST.fin, null, { timeout: 90000 }); await p.waitForTimeout(400); };
  const fila = (p, ip) => p.evaluate(ip => { const r = ST.filas.find(x => x.ip === ip && !x.falta); return r && { ...r, que: queEs(r) }; }, ip);

  // ----- 1. el primer escaneo -----
  let p = await nueva(1440, 900); const t0 = Date.now(); await escanear(p); const seg = (Date.now() - t0) / 1000;
  const I = await fila(p, '10.77.0.20'), A = await fila(p, '10.77.0.21'), C = await fila(p, '10.77.0.30');
  ok('iPhone · aparece aunque no conteste el ping ni los puertos', !!I && I.soloRed && I.ms == null && !(I.puertos || []).length, JSON.stringify(I && { soloRed: I.soloRed, ms: I.ms }));
  ok('iPhone · celular, con el nombre del dueño y el modelo por Bonjour', I && I.tipo === 'movil' && !I.prob && I.nombre === 'iPhone de Ana' && I.modelo === 'iPhone 17 Pro Max' && I.modeloId === 'iPhone18,2' && I.fab === 'Apple' && I.que === 'Celular', JSON.stringify(I && { t: I.tipo, n: I.nombre, m: I.modelo, f: I.fab, q: I.que }));
  ok('iPhone · su MAC, sus servicios Bonjour y de dónde salió', I && I.mac === '6A:1F:02:00:00:20' && ['_apple-mobdev2._tcp', '_companion-link._tcp', '_rdlink._tcp'].every(s => I.bonjour.includes(s)) && I.fuentes.includes('mdns') && I.fuentes.includes('vecino'), JSON.stringify(I && { mac: I.mac, b: I.bonjour, f: I.fuentes }));
  ok('iPhone · verde: no tener puertos no es un problema', I && I.sem === 'v' && !(I.avisos || []).length, JSON.stringify(I && I.avisos));
  ok('Android · solo ARP, MAC aleatoria: «Probablemente un celular»', A && A.soloRed && A.tipo === 'movil' && A.prob && A.que === 'Probablemente un celular' && A.sem === 'v', JSON.stringify(A && { t: A.tipo, p: A.prob, q: A.que, s: A.sem }));
  ok('equipo de siempre · contesta el ping: no es «solo a nivel de red» ni celular', C && !C.soloRed && C.ms != null && C.tipo !== 'movil', JSON.stringify(C && { t: C.tipo, ms: C.ms }));
  ok('el iPhone falso contestó Bonjour por multicast y directo', /multicast/.test(log) && /directo/.test(log), log.split('\n').slice(0, 3).join(' | '));
  ok(`tiempo · el escaneo de 31 direcciones con Bonjour tarda ${seg.toFixed(1)} s (menos de 20)`, seg < 20);
  // la pantalla: fila, filtro y estado
  const L = await p.evaluate(() => { const tr = ip => document.querySelector(`#filas tr[data-k^="${ip}|"]`); const t20 = tr('10.77.0.20');
    return { fila: t20 && t20.textContent, ico: t20 && t20.querySelector('.ov-t.movil') ? 1 : 0, arp: t20 && t20.querySelector('.c-ms').textContent, tipos: [...document.querySelectorAll('#tipos button')].map(b => b.textContent.trim()), est: [...document.querySelectorAll('#cambios button')].map(b => b.textContent.trim()) }; });
  ok('lista · la fila del iPhone: ícono de celular, nombre, «Celular», Apple, modelo, «Solo a nivel de red» y ARP', L.ico && /iPhone de Ana/.test(L.fila) && /Celular/.test(L.fila) && /Apple/.test(L.fila) && /iPhone 17 Pro Max/.test(L.fila) && /Solo a nivel de red/.test(L.fila) && L.arp.trim().startsWith('ARP'), L.fila);
  ok('barra · el filtro «Celulares 2» y el estado «Solo a nivel de red 2»', L.tipos.some(x => /^Celulares\s*2$/.test(x)) && L.est.some(x => /^Solo a nivel de red\s*2$/.test(x)), JSON.stringify([L.tipos, L.est]));
  await p.screenshot({ path: SAL + '/lista-compu-claro.png' });
  await p.click('#tipos [data-tipo="movil"]'); await p.waitForTimeout(150);
  ok('filtro · «Celulares» deja el iPhone y el Android', (await p.$$eval('#filas tr[data-k]', t => t.map(x => x.dataset.k.split('|')[0]).sort().join(','))) === '10.77.0.20,10.77.0.21');
  await p.click('#tipos [data-tipo="movil"]'); await p.click('#cambios [data-est="red"]'); await p.waitForTimeout(150);
  ok('filtro · «Solo a nivel de red» deja los dos', (await p.$$('#filas tr[data-k]')).length === 2); await p.click('#cambios [data-est="red"]');
  await p.fill('#buscar', 'iphone18,2'); await p.waitForTimeout(200); ok('buscar · por el identificador del modelo', (await p.$$('#filas tr[data-k]')).length === 1); await p.fill('#buscar', 'companion-link'); await p.waitForTimeout(200);
  ok('buscar · por un servicio Bonjour', (await p.$$('#filas tr[data-k]')).length === 1); await p.fill('#buscar', '');
  // la ficha
  await p.click(`#filas tr[data-k="${I.k}"]`); await p.waitForTimeout(300);
  const F = await p.evaluate(() => ({ h: document.querySelector('#detalle h2').textContent, t: document.getElementById('detalle').textContent, fig: document.querySelector('#detalle .ov-fig').getAttribute('aria-label') }));
  ok('ficha · nombre, dibujo de celular, modelo con su identificador, «Responde: Solo a nivel de red» y por qué, Bonjour y cómo se encontró', F.h === 'iPhone de Ana' && F.fig === 'Celular' && /iPhone 17 Pro Max iPhone18,2/.test(F.t) && /Responde/.test(F.t) && /pantalla bloqueada/.test(F.t) && /companion-link/.test(F.t) && /Bonjour \(mDNS\)/.test(F.t) && /la tabla ARP de esta compu/.test(F.t), F.t.slice(0, 260));
  await p.screenshot({ path: SAL + '/ficha-iphone-compu-claro.png' });
  // íconos
  await p.click('.vistas [data-vista="tarjetas"]'); await p.waitForTimeout(300);
  const T = await p.evaluate(() => { const t = document.querySelector('.tj[data-k^="10.77.0.20|"]'), a = document.querySelector('.tj[data-k^="10.77.0.21|"]'); return { t: t && t.textContent, fig: t && t.querySelector('.ov-fig').getAttribute('aria-label'), a: a && a.textContent }; });
  ok('íconos · la tarjeta del iPhone con el dibujo del celular y la del Android', T.fig === 'Celular' && /iPhone de Ana/.test(T.t) && /Solo a nivel de red/.test(T.t) && !!T.a, JSON.stringify(T).slice(0, 200));
  await p.screenshot({ path: SAL + '/iconos-compu-claro.png' }); await p.click('.vistas [data-vista="lista"]');
  // CSV
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csv')]); const csv = fs.readFileSync(await dl.path(), 'utf8');
  const l20 = csv.split('\r\n').find(l => l.startsWith('"10.77.0.20"')) || '', l21 = csv.split('\r\n').find(l => l.startsWith('"10.77.0.21"')) || '';
  ok('CSV · el iPhone: nombre, «Celular», Apple, «iPhone 17 Pro Max (iPhone18,2)», MAC, «Solo a nivel de red» y «Bien»', /^"10\.77\.0\.20";"iPhone de Ana";"Celular";"Apple";"iPhone 17 Pro Max \(iPhone18,2\)";"";"6A:1F:02:00:00:20"/.test(l20) && /"Solo a nivel de red"/.test(l20) && /"Bien"/.test(l20), l20);
  ok('CSV · el Android: «Probablemente un celular»', /"Probablemente un celular"/.test(l21) && /"Solo a nivel de red"/.test(l21), l21);
  // informe
  const url = await p.evaluate(async () => (await (await fetch('/api/informe', { method: 'POST', headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content }, body: JSON.stringify({ cliente: 'Casa de prueba' }) })).json()).url);
  const inf = await p.context().newPage(); await inf.goto('http://127.0.0.1:47800' + url + '#noimprimir'); await inf.waitForTimeout(400); const it = await inf.textContent('body');
  ok('informe · el iPhone: su nombre, «Celular», marca y modelo, «Solo a nivel de red»; el Android «Probablemente un celular»', /iPhone de Ana\s*Celular\s*Apple iPhone 17 Pro Max/.test(it) && /iPhone 17 Pro Max \(iPhone18,2\)/.test(it) && /Solo a nivel de red/.test(it) && /Probablemente un celular/.test(it) && /Celulares/.test(it));
  await inf.screenshot({ path: SAL + '/informe.png', fullPage: true }); await inf.close();
  // oscuro, tablet y celular
  const pd = await nueva(1440, 900, 'dark'); await pd.click(`#filas tr[data-k="${I.k}"]`); await pd.waitForTimeout(300); await pd.screenshot({ path: SAL + '/ficha-iphone-compu-oscuro.png' });
  await pd.click('.vistas [data-vista="tarjetas"]'); await pd.waitForTimeout(300); await pd.screenshot({ path: SAL + '/iconos-compu-oscuro.png' }); await pd.click('.vistas [data-vista="lista"]'); await pd.close();
  for (const [w, h] of [[768, 1024], [390, 844], [360, 740]]) for (const tema of ['light', 'dark']) { const pc = await nueva(w, h, tema);
    ok(`${w} ${tema} · el iPhone en la lista y sin corrimiento de costado`, await pc.evaluate(() => !!document.querySelector('#filas tr[data-k^="10.77.0.20|"]') && document.documentElement.scrollWidth <= innerWidth + 1));
    if (w !== 768) { await pc.click('#filas tr[data-k^="10.77.0.20|"]'); await pc.waitForTimeout(300); ok(`${w} ${tema} · la ficha sin corrimiento`, await pc.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); }
    await pc.screenshot({ path: SAL + `/${w}-${tema === 'light' ? 'claro' : 'oscuro'}.png` }); await pc.close(); }
  // idiomas: lo nuevo traducido en los 16
  for (const l of ['en', 'pt', 'fr', 'de', 'it', 'ru', 'zh-CN', 'ja', 'ko', 'ar', 'hi', 'tr', 'pl', 'id', 'vi', 'es']) {
    await p.evaluate(async l => fetch('/api/idioma', { method: 'POST', headers: { 'X-Ondi-UI': document.querySelector('meta[name=ondi-ui]').content }, body: JSON.stringify({ idioma: l }) }), l); await p.reload(); await p.waitForTimeout(500);
    await p.click(`#filas tr[data-k="${I.k}"]`); await p.waitForTimeout(250);
    const r = await p.evaluate(() => ({ faltan: OndiIdioma.faltan(), txt: document.getElementById('res').textContent + document.getElementById('detalle').textContent }));
    const es = l === 'es' ? [] : ['Solo a nivel de red', 'Probablemente', 'pantalla bloqueada', ...(l === 'pt' ? [] : ['Celulares'])].filter(x => r.txt.includes(x));
    ok(`${l} · lo nuevo sin textos en español`, !r.faltan.length && !es.length, [...r.faltan, ...es].slice(0, 4).join(' | '));
    if (['en', 'ar', 'ja'].includes(l)) await p.screenshot({ path: SAL + `/ficha-${l}.png` });
  }
  // ----- 2. otro escaneo: el iPhone cambió su MAC privada (iOS «rotativa») y el Android se fue -----
  sh(`ip netns exec ondi-tel1 ip link set e0 address 6e:2b:03:00:00:20 && ip netns del ondi-tel2`); sh('ip neigh flush dev lanprueba');
  await escanear(p);
  const I2 = await fila(p, '10.77.0.20'), D = await p.evaluate(() => ({ filas: ST.filas.map(r => [r.ip, r.mac, !!r.nuevo, !!r.falta, (r.avisos || []).map(a => a.id).join(',')]), cam: ST.cambios }));
  ok('MAC rotada · el iPhone sigue, con su nueva MAC, sin «Nuevo» ni «IP repetida» ni «Cambió la MAC»', I2 && I2.mac === '6E:2B:03:00:00:20' && !I2.nuevo && I2.sem === 'v' && !(I2.avisos || []).length, JSON.stringify(D.filas));
  ok('MAC rotada · la MAC vieja no queda como «Ya no responde», ni el Android que se fue (los celulares van y vienen)', !D.filas.some(f => f[3]) && D.cam.faltan === 0, JSON.stringify(D.cam));
  await p.screenshot({ path: SAL + '/segundo-escaneo.png' });
  ok('sin errores en las páginas', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); pr.kill(); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan · capturas en ' + SAL); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
