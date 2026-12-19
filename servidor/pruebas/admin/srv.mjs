// Servidor local para probar el panel (/admin/) como en el servidor: sirve el repositorio, pone la llave (nonce) en cada <script>
// y manda la misma CSP que servidor/propio/sitio.inc. La página usa la base de mentira (datos inventados, sin red).
//   node srv.mjs [puerto=8790]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { randomBytes } from 'node:crypto';
const AQUI = new URL('.', import.meta.url).pathname, RAIZ = join(AQUI, '../../..'), PUERTO = Number(process.argv[2] || 8790);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const inc = readFileSync(join(RAIZ, 'servidor/propio/sitio.inc'), 'utf8');
let CSP = ''; for (const m of inc.matchAll(/^set \$ut_csp "(.*)";$/gm)) CSP = m[1].replace('$ut_csp', CSP);
const MOCK = { '/olumi/app/config.js': null, '/olumi/app/vendor/supabase.js': 'base-mentira.js' };
createServer(async (q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p in MOCK && !MOCK[p]) { r.writeHead(200, { 'content-type': TIPOS['.js'] }); return r.end("window.OLUMI_CONFIG = { supabaseUrl: 'http://127.0.0.1:1/base', supabaseAnonKey: 'mentira' };\n"); }
  let f = MOCK[p] ? join(AQUI, MOCK[p]) : join(RAIZ, normalize(p));
  try { if ((await stat(f)).isDirectory()) { if (!p.endsWith('/')) { r.writeHead(301, { location: p + '/' }); return r.end(); } f = join(f, 'index.html'); } } catch {}
  try {
    let b = await readFile(f); const t = TIPOS[extname(f)] || 'application/octet-stream', h = { 'content-type': t, 'cache-control': 'no-store' };
    if (t.startsWith('text/html')) { const n = randomBytes(12).toString('hex'); b = b.toString().replaceAll('<script', `<script nonce="${n}"`); h['content-security-policy'] = CSP.replaceAll('$request_id', n).replaceAll('$host', '127.0.0.1:' + PUERTO); }
    r.writeHead(200, h); r.end(b);
  } catch { r.writeHead(404); r.end('no'); }
}).listen(PUERTO, '127.0.0.1', () => console.log('listo ' + PUERTO));
