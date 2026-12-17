// Recorre las páginas de unitytech.uy servidas por un nginx local con servidor/propio/sitio.inc y anota cada violación de la CSP.
// El navegador cree que está en https://unitytech.uy (así 'self' y wss:// son los de verdad); lo de afuera (letras, mapa) sale por el proxy.
// El nginx local: un server en 127.0.0.1:443 con un certificado propio para unitytech.uy que hace «include» de sitio.inc,
// /srv/unitytech/web/sitio enlazado a esta copia del repositorio y en /srv/unitytech/comun/nginx/rutas/base.conf una base de mentira:
//   location ^~ /base/ { default_type application/json; return 200 '{}'; }
//   node recorrer.js        todas las páginas que se publican, más paginas.txt       LISTAR=1  solo dice cuáles
//   PAGS=/olumi/app/,/ondi/app/ node recorrer.js        algunas       FOTOS=/carpeta  una captura por página       PUERTO=8443  otro nginx
const { chromium } = require('playwright'), fs = require('fs');
const PUERTO = process.env.PUERTO || 443, FOTOS = process.env.FOTOS, ESPERA = +(process.env.ESPERA || 7000);
// sin PAGS: cada .html que se publica (todo menos servidor/) y lo de paginas.txt (acciones y archivos que no son páginas)
const RAIZ = require('path').resolve(__dirname, '../../..'), html = d => fs.readdirSync(RAIZ + d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (/^(\.|servidor$|node_modules$)/.test(e.name) && d === '/' || e.name.startsWith('.') ? [] : html(d + e.name + '/')) : e.name.endsWith('.html') ? [d + e.name.replace(/^index\.html$/, '')] : []);
const PAGS = (process.env.PAGS || [...html('/').sort(), fs.readFileSync(__dirname + '/paginas.txt', 'utf8')].join('\n')).split(/[\n,]/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
// en cada documento (también en los iframes) se escucha la violación con su detalle
if (process.env.LISTAR) { console.log(PAGS.join('\n')); process.exit(0); }   // LISTAR=1: solo dice qué recorrería
const OIDO = () => document.addEventListener('securitypolicyviolation', e => console.error(`CSPV ${e.effectiveDirective} ${e.blockedURI || '-'} @ ${(e.sourceFile || '').replace('https://unitytech.uy', '')}:${e.lineNumber}`));
(async () => {
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP unitytech.uy 127.0.0.1:' + PUERTO, '--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'],
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'unitytech.uy,127.0.0.1' } : undefined });
  let total = 0; const res = {};
  for (const pag of PAGS) {
    const [ruta, accion] = pag.split(' ');
    const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 }, locale: 'es-UY', serviceWorkers: 'block' });
    await c.addInitScript(OIDO);
    const p = await c.newPage(), v = new Set(), err = new Set();
    // una línea por violación (los blob: cambian de nombre en cada carga); lo de los workers solo llega como «Refused to…»
    p.on('console', m => { const t = m.text().replace(/blob:https:\/\/unitytech\.uy\/[\w-]+/g, 'blob:…'); if (/^CSPV /.test(t) || /Refused to/.test(t) && !/Fetch API cannot load|violates the document's/.test(t)) v.add(t.slice(0, 260)); });
    p.on('pageerror', e => err.add(e.message.slice(0, 160)));
    try {
      await p.goto('https://unitytech.uy' + ruta, { waitUntil: 'load', timeout: 60000 });
      await p.waitForTimeout(ESPERA / 2);
      await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, 0); }).catch(() => {});
      if (accion) await require('./acciones.js')[accion](p).catch(e => err.add('acción: ' + e.message.slice(0, 120)));
      await p.waitForTimeout(ESPERA / 2);
      if (FOTOS) await p.screenshot({ path: `${FOTOS}/${(ruta + (accion || '')).replace(/[^\w]+/g, '_') || 'portada'}.png` });
    } catch (e) { err.add('carga: ' + e.message.slice(0, 120)); }
    res[pag] = { violaciones: [...v], errores: [...err] }; total += v.size;
    console.log(`${v.size ? 'MAL ' : 'bien'} ${pag}${v.size ? '\n   ' + [...v].join('\n   ') : ''}${err.size ? '\n   errores de la página: ' + [...err].join(' | ') : ''}`);
    await c.close();
  }
  await b.close();
  if (process.env.SALIDA) fs.writeFileSync(process.env.SALIDA, JSON.stringify(res, null, 1));
  console.log(total ? `${total} violaciones` : 'cero violaciones');
  process.exit(total ? 1 : 0);
})();
