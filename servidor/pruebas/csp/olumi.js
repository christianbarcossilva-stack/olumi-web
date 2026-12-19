// La CSP adentro de Olumi andando: la beta (el mismo código que la app de los clientes) con la base simulada de servidor/pruebas/idiomas
// (datos inventados), pantalla por pantalla, con el mapa, el lector de códigos, un PDF, la oficina 3D y el cambio de idioma.
// La página sale del nginx local con su CSP (ver recorrer.js). Para poder mover la app desde la prueba se le agrega window.__T (usa eval):
// solo en esta prueba la CSP suma 'unsafe-eval'; todo lo demás es la política tal cual.   FOTOS=/carpeta  capturas
const { chromium } = require('playwright'), fs = require('fs'), https = require('https'), path = require('path');
const FAKE = fs.readFileSync(path.join(__dirname, '../idiomas/base-simulada.js'), 'utf8'), FOTOS = process.env.FOTOS;
const traer = ruta => new Promise((ok, no) => https.get({ host: '127.0.0.1', port: 443, path: ruta, servername: 'unitytech.uy', headers: { Host: 'unitytech.uy' }, rejectUnauthorized: false }, r => {
  const b = []; r.on('data', d => b.push(d)); r.on('end', () => ok({ status: r.statusCode, headers: r.headers, body: Buffer.concat(b).toString('utf8') })); }).on('error', no));
const PDF = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF';
const PASOS = [
  ['inicio', "VIEW='inicio';render()"], ['pipeline', "VIEW='pipeline';render()"], ['facturacion', "VIEW='facturacion';render()"], ['gastos', "VIEW='gastos';render()"],
  ['inventario', "VIEW='inventario';render()"], ['vivo (mapa)', "VIEW='vivo';render()", 6000], ['oficina 3D', "VIEW='oficina';render()", 9000],
  ['ajustes', "VIEW='ajustes';render()"], ['ajustes · apariencia', "VIEW='ajustes';AJTAB='aj-apariencia';render()"], ['ajustes · cobros', "VIEW='ajustes';AJTAB='aj-cobros';render()"],
  ['lector de códigos', "scanOpen('prod')", 5000], ['cerrar lector', 'scanClose()'],
  ['PDF a imágenes (pdf.js)', `pdfToImages(new File([${JSON.stringify(PDF)}],'a.pdf',{type:'application/pdf'})).then(r=>window.__pdf=r&&r.length)`, 4000],
];
(async () => {
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP unitytech.uy 127.0.0.1', '--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'unitytech.uy,127.0.0.1' } : undefined });
  const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 }, locale: 'es-UY', serviceWorkers: 'block', permissions: ['camera', 'geolocation'], geolocation: { latitude: -34.88, longitude: -56.17 } });
  // CDN=/carpeta con leaflet-1.9.4/ y zxing-library-0.21.3/ (npm pack): lo de afuera se contesta desde acá, después de que la CSP lo dejó pasar
  if (process.env.CDN) { const D = process.env.CDN, png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await c.route(/unpkg\.com\/leaflet@1\.9\.4\/dist\//, r => r.fulfill({ path: `${D}/leaflet-1.9.4/package/dist/${new URL(r.request().url()).pathname.split('/dist/')[1]}` }));
    await c.route(/cdn\.jsdelivr\.net\/npm\/@zxing\/library@0\.21\.3\//, r => r.fulfill({ path: `${D}/zxing-library-0.21.3/package/umd/index.min.js` }));
    await c.route(/tile\.openstreetmap\.org/, r => r.fulfill({ body: png, contentType: 'image/png' }));
    await c.route(/nominatim\.openstreetmap\.org/, r => r.fulfill({ json: [{ lat: '-34.88', lon: '-56.17' }] }));
    await c.route(/router\.project-osrm\.org/, r => r.fulfill({ json: { code: 'Ok', routes: [{ duration: 600, distance: 5000, geometry: { type: 'LineString', coordinates: [[-56.17, -34.88], [-56.16, -34.87]] } }] } })); }
  await c.route('**/olumi/beta/vendor/supabase.js*', r => r.fulfill({ body: FAKE, contentType: 'application/javascript' }));
  await c.route(/\/olumi\/beta\/(index\.html)?(\?.*)?$/, async r => { const x = await traer(new URL(r.request().url()).pathname);
    const h = { ...x.headers }; h['content-security-policy'] = h['content-security-policy'].replace("script-src ", "script-src 'unsafe-eval' ");
    r.fulfill({ status: x.status, headers: h, body: x.body.replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();') }); });
  await c.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => console.error(`CSPV ${e.effectiveDirective} ${e.blockedURI || '-'} @ ${(e.sourceFile || '').replace('https://unitytech.uy', '')}:${e.lineNumber}`));
    if (!sessionStorage.getItem('fk')) { sessionStorage.setItem('fk', 1); localStorage.clear(); localStorage.setItem('fake.user', 'u-owner'); localStorage.setItem('olumi.onb', '1'); localStorage.setItem('olumi.idioma', 'es'); } });
  const p = await c.newPage(), v = [], err = []; let paso = 'carga';
  p.on('console', m => { const t = m.text().replace(/blob:https:\/\/unitytech\.uy\/[\w-]+/g, 'blob:…'); if (/^CSPV /.test(t) || /Refused to/.test(t) && !/Fetch API cannot load|violates the document's/.test(t)) v.push(`[${paso}] ${t.slice(0, 220)}`); });
  p.on('pageerror', e => err.push(`[${paso}] ${e.message.slice(0, 160)}`));
  const T = s => p.evaluate(s => window.__T(s), s), afuera = {};
  p.on('request', q => { const h = new URL(q.url()).host; if (h && h !== 'unitytech.uy') afuera[h] = (afuera[h] || 0) + 1; });
  await p.goto('https://unitytech.uy/olumi/beta/', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__T && __T("mode==='live'&&liveCol('trabajos').loaded"), null, { timeout: 30000 });
  const foto = n => FOTOS && p.screenshot({ path: `${FOTOS}/olumi-${n.replace(/[^\w]+/g, '_')}.png` });
  for (const [n, s, ms] of PASOS) { paso = n; try { await T(s); } catch (e) { err.push(`[${n}] ${e.message.slice(0, 140)}`); } await p.waitForTimeout(ms || 1500); await foto(n); console.log('  hecho:', n); }
  paso = 'pdf'; console.log('  páginas del PDF leídas:', await p.evaluate(() => window.__pdf));
  // el menú común de idioma (/idiomas.js, sin atributos on…=): English recarga la app en inglés
  paso = 'idioma'; await T("VIEW='ajustes';AJTAB='aj-apariencia';render()"); await p.waitForTimeout(800);
  const mb = await p.$('.panel.idioma .idm-b'); if (mb) await mb.click(); const bt = await p.$('.idm-m [data-idioma="en"]'); if (bt) { await bt.click(); await p.waitForLoadState('load'); await p.waitForTimeout(3000); console.log('  idioma tras el clic:', await p.evaluate(() => localStorage.getItem('olumi.idioma'))); await foto('idioma-en'); } else err.push('[idioma] no encontré el botón English');
  // el portal del cliente
  paso = 'portal del cliente'; await p.evaluate(() => { localStorage.setItem('olumi.idioma', 'es'); localStorage.setItem('fake.user', 'u-cli'); }); await p.reload(); await p.waitForTimeout(5000); await foto('portal');
  // y la prueba al revés: lo que metería un atacante en un dato tiene que quedar bloqueado
  paso = 'ataque (debe bloquearse)'; const antes = v.length;
  await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<img src="/x.png" onerror="window.__malo=1"><iframe srcdoc="<script>parent.__malo2=1<\/script>"></iframe>'; document.body.append(d); });
  await p.waitForTimeout(1500); const malo = await p.evaluate(() => [window.__malo, window.__malo2]);
  const bloqueos = v.splice(antes);
  console.log(`  ataque: ${malo.some(Boolean) ? 'CORRIÓ (mal)' : 'bloqueado (bien)'} · avisos de bloqueo: ${bloqueos.length}`);
  await b.close();
  console.log('  pedidos a afuera que la CSP dejó salir:', JSON.stringify(afuera));
  console.log(v.length ? `${v.length} violaciones:\n   ${v.join('\n   ')}` : 'cero violaciones');
  if (err.length) console.log('errores de la página:\n   ' + [...new Set(err)].join('\n   '));
  process.exit(v.length || malo.some(Boolean) ? 1 : 0);
})();
