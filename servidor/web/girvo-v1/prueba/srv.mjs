// Servidor local para probar la web y la app de Girvo como en el servidor: sirve el repositorio, pone la llave (nonce) en cada <script>
// de las páginas y manda la misma CSP que servidor/propio/sitio.inc. La app usa la base de mentira (datos inventados, sin red).
//   node srv.mjs [puerto=8770]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { randomBytes } from 'node:crypto';
const AQUI = new URL('.', import.meta.url).pathname, RAIZ = join(AQUI, '../../../..'), PUERTO = Number(process.argv[2] || 8770);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
// la CSP de verdad, leída de sitio.inc (las líneas «set $ut_csp …»)
const inc = readFileSync(join(RAIZ, 'servidor/propio/sitio.inc'), 'utf8');
let CSP = ''; for (const m of inc.matchAll(/^set \$ut_csp "(.*)";$/gm)) CSP = m[1].replace('$ut_csp', CSP);
const MOCK = { '/olumi/app/config.js': 'config-mentira.js', '/olumi/app/vendor/supabase.js': 'base-mentira.js', '/girvo/config.js': 'config-vacia.js' };
createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p === '/__csp') { let b = ''; q.on('data', d => b += d); q.on('end', () => { console.log('CSP', b.slice(0, 300)); r.end(); }); return; }
  let f = MOCK[p] ? join(AQUI, MOCK[p]) : join(RAIZ, normalize(p));
  if (MOCK[p] === 'config-vacia.js') { r.writeHead(200, { 'content-type': TIPOS['.js'] }); return r.end('// sin configuración propia: usa la de Olumi\n'); }
  try { if ((await stat(f)).isDirectory()) { if (!p.endsWith('/')) { r.writeHead(301, { location: p + '/' }); return r.end(); } f = join(f, 'index.html'); } } catch {}
  try {
    let b = await readFile(f); const t = TIPOS[extname(f)] || 'application/octet-stream', h = { 'content-type': t, 'cache-control': 'no-store' };
    if (t.startsWith('text/html')) { const n = randomBytes(12).toString('hex'); b = b.toString().replaceAll('<script', `<script nonce="${n}"`); h['content-security-policy'] = CSP.replaceAll('$request_id', n).replaceAll('$host', '127.0.0.1:' + PUERTO); }
    r.writeHead(200, h); r.end(b);
  } catch { r.writeHead(404); r.end('no'); }
}).listen(PUERTO, '127.0.0.1', () => console.log('listo ' + PUERTO));
