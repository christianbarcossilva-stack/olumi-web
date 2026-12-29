#!/usr/bin/env node
// La puerta de control: se corre sola en GitHub con cada cambio (.github/workflows/control.yml) y el servidor publica solo lo que pasó.
//   node servidor/pruebas/control.js              todo (2 a 4 minutos)
//   node servidor/pruebas/control.js codigo       solo el código (segundos: conviene antes de subir)
//   node servidor/pruebas/control.js paginas      solo abrir las páginas      node servidor/pruebas/control.js /ondi/beta/  solo esas
// Código: cada .js, cada <script> y cada <style> de las páginas que se publican, los .json, y que exista todo archivo propio que se pide.
// Páginas: se abren todas con la política de seguridad de verdad (servidor/propio/sitio.inc), en compu y celular, sin salir a internet; falla si
// una da un error, queda vacía, pide un archivo que no está o choca con la política. Olumi se abre con la base simulada, como dueño, técnico y cliente.
// Necesita playwright y esbuild (globales, o NODE_PATH).
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
const G = cp.execSync('npm root -g').toString().trim(), pide = m => { try { return require(m); } catch (e) { return require(path.join(process.env.MODULOS || G, m)); } };
const RAIZ = path.resolve(__dirname, '../..'), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), ARG = process.argv.slice(2);
const GIT = cp.execSync('git ls-files -z', { cwd: RAIZ, maxBuffer: 1e8 }).toString().split('\0').filter(Boolean), ESTA = new Set(GIT);   // en GitHub no se bajan los instaladores: valen por figurar en la lista
const NO = /^(servidor|\.|node_modules|README|motor\/(archivo|taller)|ondi\/archivo)/, todos = GIT.filter(f => !NO.test(f) && fs.existsSync(path.join(RAIZ, f)));
// fallas que ya están arregladas en la beta y salen de la app de clientes con el próximo pase (no frenan; borrar la línea después del pase)
const SABIDO = [];
const mal = [], falla = (d, q) => { if (SABIDO.some(([a, b]) => d.startsWith(a) && q.startsWith(b))) return console.log(`· ${d}: ya arreglada en la beta, sale con el próximo pase`); mal.push(d); console.log(`✗ ${d}\n    ${q}`); };

// ---------- código ----------
async function codigo() {
  const eb = pide('esbuild'), t0 = Date.now(); let n = 0;
  // lo que esbuild avisa y acá es una falla: datos repetidos en un objeto, cambiar una constante, estilos que el navegador saltea
  const GRAVE = /duplicate-object-key|duplicate-class-member|assign-to-constant|css-syntax-error|unsupported-css-nesting|equals-nan|equals-negative-zero|unsupported-regexp/;
  const ver = async (f, linea, texto, loader) => { n++;
    const r = await eb.transform(texto, { loader, logLevel: 'silent', target: loader === 'css' ? 'safari15' : 'es2022' }).catch(e => ({ warnings: e.errors.map(x => ({ ...x, id: 'css-syntax-error' })) }));
    for (const w of r.warnings) if (GRAVE.test(w.id || '')) falla(`${f}:${linea + (w.location ? w.location.line : 1) - 1}`, `${w.text}  ${(w.location && w.location.lineText || '').trim().slice(0, 140)}`); };
  const hay = (f, u) => { if (/^ondi\/scanner\/src\//.test(f)) return; /* esa pantalla se arma adentro del programa, con sus archivos */ u = u.replace(/[?#].*$/, ''); if (!u || /^([a-z][\w+.-]*:|\/\/|#)|[${}'"\\<>+ ]/i.test(u)) return;
    const p = path.join(RAIZ, u.startsWith('/') ? '.' + u : path.join(path.dirname(f), u)); if (/^\/(base|clima|descargas\/archivos|admin-api)/.test(u)) return;
    let d; try { d = decodeURIComponent(p); } catch (e) { d = p; } if (ESTA.has(path.relative(RAIZ, d))) return; if (!fs.existsSync(d) || (fs.statSync(d).isDirectory() && !fs.existsSync(d + '/index.html'))) falla(f, `pide un archivo que no está: ${u}`); };
  for (const f of todos) {
    if (/\.html$/.test(f)) { const s = leer(f), li = i => s.slice(0, i).split('\n').length;
      // se apartan los scripts (adentro hay textos con <style> o <a>) y los comentarios
      const g = []; const h = s.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/g, (m, a, c, i) => { g.push([a, c, i]); return m.replace(/[^\n]/g, ' '); }).replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
      for (const [a, c, i] of g) { const src = (a.match(/\bsrc="([^"]+)"/) || [])[1]; if (src) { hay(f, src); continue; } const tipo = (a.match(/\btype="([^"]+)"/) || [])[1] || '';
        if (/json|importmap/.test(tipo)) { try { JSON.parse(c); n++; } catch (e) { falla(`${f}:${li(i)}`, 'JSON: ' + e.message); } } else if (!tipo || /javascript|module/.test(tipo)) await ver(f, li(i), c, 'js'); }
      for (const m of h.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) await ver(f, li(m.index), m[1], 'css');
      const base = /<base\b/.test(h); if (!base) for (const m of h.matchAll(/<(?:link|img|source|video|iframe)\b[^>]*?\b(?:href|src|poster)="([^"]+)"/g)) hay(f, m[1]); }
    else if (/\.m?js$/.test(f)) { const s = leer(f); if (!/\.min\.js$|\/vendor\//.test(f)) await ver(f, 1, s, 'js');
      if (!/\/vendor\//.test(f)) for (const m of s.matchAll(/^\s*(?:import|export)\b[^'"\n;]*?\bfrom\s*['"](\.[^'"]+)['"]/gm)) hay(f, m[1]); }
    else if (/\.css$/.test(f)) { const s = leer(f); await ver(f, 1, s, 'css'); for (const m of s.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) hay(f, m[1]); }
    else if (/\.(json|webmanifest)$/.test(f)) { n++; try { JSON.parse(leer(f)); } catch (e) { falla(f, 'JSON: ' + e.message); } }
  }
  // un solo motor 3D para todos (regla de oro, 29/12): se programa en motor/beta/ y pasa a motor/. Ninguna web lleva copia; la de un programa instalable la arma servidor/motor_adentro.py
  // olumi/app: la de los clientes se va con su próximo pase (ahí se borra de esta lista). Kliva: la lleva adentro el instalador, y toma el motor del día con cada versión
  const COPIA = /^(olumi\/app|servidor\/instaladores\/kliva\/app\/web\/dist)\/motor\//, DUENO = /^motor\/(beta\/|archivo\/)?/;
  for (const f of GIT) { const m = f.match(/^(.*\/)(nucleo|maqueta|piezas|inspector|naves|guias)\.js$/); if (m && fs.existsSync(path.join(RAIZ, f)) && !DUENO.test(f) && !COPIA.test(f) && fs.existsSync(path.join(RAIZ, 'motor/beta', m[2] + '.js')) && fs.existsSync(path.join(RAIZ, m[1], 'nucleo.js'))) falla(f, 'es una copia del motor 3D: el motor es uno solo (motor/beta/ y motor/). Usalo desde ahí; ver servidor/motor_adentro.py'); }
  { const K = 'servidor/instaladores/kliva/app/web/dist/motor/', d = GIT.filter(f => f.startsWith(K) && fs.existsSync(path.join(RAIZ, f)) && fs.existsSync(path.join(RAIZ, 'motor', f.slice(K.length))) && !fs.readFileSync(path.join(RAIZ, f)).equals(fs.readFileSync(path.join(RAIZ, 'motor', f.slice(K.length))))); if (d.length) console.log(`· el instalador de Kliva lleva el motor de antes (${d.length} archivos): con su próxima versión, python3 servidor/motor_adentro.py kliva`); }
  // lo que nunca puede subir a un repositorio público
  const SECRETO = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\bAPP_USR-\d{6,}|\bsk_live_\w{10,}|\bghp_\w{30,}|\bgithub_pat_\w{30,}|\bxox[bp]-\w{10,}/;
  for (const f of GIT) if (/\.(html|m?js|json|sh|py|sql|ts|md|ya?ml|inc|conf|env|txt|go|swift)$/.test(f) && f !== 'servidor/pruebas/control.js' && fs.existsSync(path.join(RAIZ, f))) {
    const t = leer(f); let m = t.match(SECRETO); if (m) falla(f, 'parece una clave secreta: ' + m[0].slice(0, 12) + '…');
    for (const k of t.matchAll(/eyJ[\w-]{10,}\.(eyJ[\w-]{10,})\./g)) { try { if (/service_role/.test(Buffer.from(k[1], 'base64url').toString())) falla(f, 'lleva la llave maestra de la base'); } catch (e) {} } }
  await guardados(); console.log(`código: ${todos.length} archivos, ${n} pedazos revisados en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

// ---------- lo guardado para abrir sin señal (sw.js): cada uno se corre de verdad, con una red y una caché de mentira ----------
// 23/12: a la beta de Olumi se le había perdido la línea de la caché. No daba error a la vista, pero quien ya la tenía instalada veía para siempre la versión de antes
async function guardados() { const vm = require('vm'); for (const f of todos.filter(f => /(^|\/)sw\.js$/.test(f))) {
  const D = 'https://prueba.uy/' + path.dirname(f) + '/', oye = {}, cajas = new Map(), dir = r => new URL(typeof r === 'string' ? r : r.url, D).href, sin = u => u.split('?')[0]; let red = async () => new Response('nuevo');
  const caja = k => { if (!cajas.has(k)) cajas.set(k, new Map()); const m = cajas.get(k), pone = r => void m.set(dir(r), new Response('guardado')); return { put: async (r, q) => void m.set(dir(r), q), add: async r => pone(r), addAll: async L => L.forEach(pone), keys: async () => [...m.keys()].map(url => ({ url })), delete: async r => m.delete(dir(r)), match: async (r, o) => { const u = dir(r); for (const [q, v] of m) if (q === u || o && o.ignoreSearch && sin(q) === sin(u)) return v.clone(); } }; };
  const caches = { open: async k => caja(k), keys: async () => [...cajas.keys()], has: async k => cajas.has(k), delete: async k => cajas.delete(k), match: async (r, o) => { for (const k of [...cajas.keys()]) { const v = await caja(k).match(r, o); if (v) return v; } } };
  const S = { addEventListener: (t, g) => { oye[t] = g; }, skipWaiting: async () => {}, clients: { claim: async () => {}, matchAll: async () => [] }, registration: { scope: D }, location: new URL(D + 'sw.js') };
  const dispara = async (t, x) => { const w = []; let r; if (!oye[t]) return; oye[t]({ waitUntil: p => w.push(p), respondWith: p => { r = p; }, ...x }); await Promise.all(w); return r; }, pide = async u => { const r = await dispara('fetch', { request: { url: dir(u), method: 'GET', mode: 'navigate', headers: new Headers() } }); return r ? (await r).text() : 'nuevo'; };
  try { vm.runInNewContext(leer(f), { self: S, caches, fetch: (...a) => red(...a), Response, Request, Headers, URL, setTimeout, clearTimeout, console, addEventListener: S.addEventListener, clients: S.clients, location: S.location });
    await dispara('install'); await dispara('activate'); for (const u of ['index.html', './']) if (await pide(u) !== 'nuevo') throw Error(`con señal muestra lo guardado en vez de lo nuevo (${u})`);
    red = async () => { throw TypeError('sin señal'); }; if (!/nuevo|guardado/.test(await pide('index.html'))) throw Error('sin señal no abre');
  } catch (e) { falla(f, 'lo que se guarda para abrir sin señal no anda: ' + e.message); } } }

// ---------- páginas ----------
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain', '.mp4': 'video/mp4', '.wasm': 'application/wasm' };
async function paginas(pedidas) {
  const FAKE = leer('servidor/pruebas/idiomas/base-simulada.js'), crypto = require('crypto'), t0 = Date.now();
  const politica = [...leer('servidor/propio/sitio.inc').matchAll(/^set \$ut_csp "(?:\$ut_csp; )?(.*)";$/gm)].map(m => m[1]).join('; ').replace("connect-src 'self'", "connect-src 'self' https://unitytech.uy");   // allá, 'self' es unitytech.uy
  const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (/^\/(base\/|clima$)/.test(u)) { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end('{}'); }
    if (u.endsWith('/')) u += 'index.html'; const f = path.join(RAIZ, path.normalize(u)); if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(ESTA.has(path.relative(RAIZ, f)) ? 200 : 404); return r.end(); }   // un instalador que en GitHub no se bajó: está
    const h = { 'Content-Type': TIPO[path.extname(f)] || 'application/octet-stream' }; let b = /\/olumi\/(beta|app)\/vendor\/supabase\.js$/.test(u) && /olumi\/(beta|app)\//.test(q.headers.referer || '') ? Buffer.from(FAKE) : fs.readFileSync(f);
    if (/\.html$/.test(f)) { const k = crypto.randomBytes(16).toString('hex'); b = Buffer.from(b.toString().replaceAll('<script', `<script nonce="${k}"`)); h['Content-Security-Policy'] = politica.replaceAll('$request_id', k).replaceAll('$host', '127.0.0.1'); }
    r.writeHead(200, h); r.end(b); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const URL0 = `http://127.0.0.1:${srv.address().port}`;
  // no van: archivos viejos, correos, lo que solo se arma adentro de otra cosa
  const VIEJO = /^(correo|monitor|portuno|nuevo|notas|img|motor\/archivo|motor\/taller|olumi\/(beta|app)\/motor|ondi\/archivo|ondi\/scanner\/(src|descargas))\//;
  const lista = pedidas.length ? pedidas : todos.filter(f => /\.html$/.test(f) && !VIEJO.test(f)).map(f => '/' + f.replace(/(^|\/)index\.html$/, '$1'));
  const casos = lista.flatMap(p => (/^\/olumi\/(beta|app)\/$/.test(p) ? ['u-owner', 'u-tec', 'u-cli'] : ['']).flatMap(u => [1440, 390].map(w => [p, u, w])));
  const br = await pide('playwright').chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let i = 0;
  const uno = async ([p, u, w], vez = 1) => { const er = new Set(), c = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, isMobile: w < 500, hasTouch: w < 500, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block' });
    await c.route(x => x.origin !== URL0 && /^(https?|wss?):$/.test(x.protocol), r => r.abort());
    // el 3D arranca y corre entero, pero no pinta: sin placa de video, pintar tarda minutos y acá se buscan errores (cómo se ve lo mira la prueba del motor)
    await c.addInitScript({ path: path.join(__dirname, 'motor/sin-dibujo.js') });
    await c.addInitScript(u => { document.addEventListener('securitypolicyviolation', e => console.error(`POLITICA ${e.effectiveDirective} ${e.blockedURI}`)); if (u && !sessionStorage.getItem('ctl')) { sessionStorage.setItem('ctl', 1); localStorage.setItem('fake.user', u); localStorage.setItem('olumi.onb', '1'); } }, u);
    const pg = await c.newPage(); pg.on('pageerror', e => er.add('error: ' + e.message.slice(0, 200)));
    pg.on('console', m => { const t = m.text(); if (/^POLITICA /.test(t)) er.add(t.replace(URL0, '')); });
    pg.on('response', r => { if (r.status() === 404 && r.url().startsWith(URL0)) er.add('no está: ' + r.url().slice(URL0.length)); });
    try { await pg.goto(URL0 + p, { waitUntil: 'load', timeout: 45000 });
      await pg.waitForFunction(() => { const t = document.body && document.body.innerText.trim().length || 0; return t > 8 || document.querySelector('canvas,svg'); }, null, { timeout: 30000, polling: 400 }).catch(() => er.add('quedó vacía'));
      if (u) await pg.waitForFunction(() => { const m = document.querySelector('#main'); return m && m.innerText.trim().length > 40; }, null, { timeout: 25000 }).catch(() => er.add('no abrió la app'));
      await pg.waitForTimeout(1200);
      const d = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth).catch(() => 0); if (w < 500 && d > 2 && !/^\/admin\//.test(p)) er.add(`se sale de costado ${d} px`);
    } catch (e) { er.add('carga: ' + e.message.split('\n')[0].slice(0, 160)); }
    await c.close(); if (er.size && vez === 1) return uno([p, u, w], 2);   // una falla se mira dos veces, para no frenar por una casualidad
    if (er.size) falla(`${p}${u ? ' como ' + u.slice(2) : ''} (${w})`, [...er].slice(0, 5).join('\n    ')); };
  await Promise.all(Array.from({ length: Math.max(3, require('os').cpus().length) }, async () => { while (i < casos.length) await uno(casos[i++]); }));
  await br.close(); srv.close(); console.log(`páginas: ${casos.length} abiertas en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

(async () => { const pg = ARG.filter(a => a.startsWith('/'));
  if (!pg.length && !ARG.includes('paginas')) await codigo(); if (!ARG.includes('codigo')) await paginas(pg);
  console.log(mal.length ? `\nNO PASA: ${mal.length} fallas` : '\nPASA'); process.exit(mal.length ? 1 : 0);
})();
