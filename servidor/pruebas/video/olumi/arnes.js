// Arnés del video de Olumi: sirve el repo en local, la copia de prueba de la app (con el gancho __t) y la base simulada.
// No toca nada de olumi/: la copia se arma en memoria a partir de olumi/beta/index.html y se sirve en /olumi/beta/_prueba.html.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const falso = require('./falso.js'), DATOS = require('./datos.js');
const RAIZ = path.resolve(__dirname, '../../../..'), AQUI = __dirname;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.webmanifest': 'application/json' };
function prueba() {
  let h = fs.readFileSync(path.join(RAIZ, 'olumi/beta/index.html'), 'utf8');
  const k = '\nboot();\n})();', i = h.lastIndexOf(k); if (i < 0) throw new Error('no encontré boot() en index.html');
  h = h.slice(0, i) + '\nwindow.__t={D,ev:s=>eval(s)};' + h.slice(i);
  h = h.replace('<script src="../../tema.js?v=2"></script>', '<script src="/tema.js?v=2"></script>');
  return h;
}
const EXTRA = {};
let PAGINA = null;
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/olumi/beta/_prueba.html') { PAGINA = PAGINA || prueba(); r.writeHead(200, { 'Content-Type': T['.html'] }); return r.end(PAGINA); }
  if (u.startsWith('/_v/subida/')) { const id = u.slice(11), x = falso.SUBIDAS.get(id); if (x) { r.writeHead(200, { 'Content-Type': x.t }); return r.end(x.b); }
    const f = path.join(AQUI, 'fotos', path.basename(id)); return fs.readFile(fs.existsSync(f) ? f : path.join(AQUI, 'fotos', 'gris.jpg'), (e, d) => { r.writeHead(200, { 'Content-Type': /\.png$/.test(f) ? 'image/png' : 'image/jpeg' }); r.end(d); }); }
  if (u.startsWith('/_v/foto/')) { const n = u.slice(9).replace(/[^a-z0-9._-]/gi, '_'); const f = path.join(AQUI, 'fotos', n.replace(/^.*_/, '')); return fs.readFile(fs.existsSync(f) ? f : path.join(AQUI, 'fotos', 'gris.jpg'), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': 'image/jpeg' }); r.end(d); }); }
  let f = EXTRA[u] || (u.startsWith('/_v/') ? path.join(AQUI, u.slice(4)) : path.join(RAIZ, u));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
async function servidor() { if (!srv.listening) await new Promise(r => srv.listen(0, '127.0.0.1', r)); return 'http://127.0.0.1:' + srv.address().port; }
// abre un navegador con la empresa ficticia ya «logueada»; op: {w,h,dsf,movil,me,role,tema,vista,log}
async function abrir(op = {}) {
  const local = await servidor();
  const b = await chromium.launch({ env: Object.assign({}, process.env, { LANG: 'es_UY.UTF-8', LANGUAGE: 'es_UY:es', LC_ALL: 'es_UY.UTF-8' }), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=IsolateOrigins', '--autoplay-policy=no-user-gesture-required', '--lang=es-UY'] });
  const ctx = await b.newContext({ viewport: { width: op.w || 1280, height: op.h || 720 }, deviceScaleFactor: op.dsf || 1, isMobile: !!op.movil, hasTouch: !!op.movil, locale: 'es-UY', timezoneId: 'America/Montevideo', colorScheme: op.tema === 'light' ? 'light' : 'dark' });
  const datos = DATOS.base(op.me, op.role); datos.local = local; if (op.datos) op.datos(datos);
  const ses = falso.sesion(datos.me, 'x');
  await ctx.addInitScript(([ses, org, tema, vista]) => { try { if (location.protocol === 'http:') { localStorage.setItem('sb-unitytech-auth-token', JSON.stringify(ses)); localStorage.setItem('olumi.org', org); localStorage.setItem('crm.theme', tema); localStorage.setItem('olumi.tema', tema); localStorage.setItem('olumi.lang', 'es'); localStorage.setItem('olumi.seg.off', '2026-12-15'); localStorage.setItem('olumi.setupoff.' + org, '1'); localStorage.setItem('olumi.oficina.motor', '0'); if (vista) { localStorage.setItem('crm.view', vista); sessionStorage.setItem('olumi.ses', '1'); } } } catch (e) { } }, [ses, datos.org, op.tema || 'dark', op.vista || '']);
  // la maqueta 3D dibuja a 1× (el resto de la página sigue a 1,5× o 2×): en el contenedor dibuja por software y así va el doble de rápido
  if (op.dpr3d !== false) await ctx.addInitScript(() => { if (/oficina\.html$/.test(location.pathname)) Object.defineProperty(window, 'devicePixelRatio', { get: () => 1 }); });
  const L = []; const log = op.log ? (s => { L.push(s); if (op.log === 2) console.log('  red', s); }) : null;
  await ctx.route(u => !u.href.startsWith(local) && !u.href.startsWith(falso.BASE) && !u.href.startsWith('data:') && !u.href.startsWith('blob:'), r => { if (log) log('CORTADO ' + r.request().url().slice(0, 100)); r.abort(); });
  await falso.instalar(ctx, datos, log);
  await ctx.routeWebSocket(/.*/, ws => ws.close());
  if (op.reloj !== false) await ctx.clock.install({ time: new Date(op.t0 || DATOS.T0) });
  const P = await ctx.newPage();
  P.on('pageerror', e => console.log('error de página:', e.message.slice(0, 300)));
  if (op.consola) P.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('consola', m.type(), m.text().slice(0, 200)); });
  return { b, ctx, P, local, datos, L };
}
module.exports = { abrir, servidor, srv, EXTRA, RAIZ, AQUI, DATOS };
