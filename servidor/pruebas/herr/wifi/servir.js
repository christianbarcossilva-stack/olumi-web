// Servidor de archivos para las pruebas de Ondi Wifi: sirve el repositorio como lo sirve unitytech.uy
// (la herramienta queda en http://127.0.0.1:<puerto>/ondi/herr/wifi/). Uso: require('./servir.js')(puerto) → Promise<servidor>
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '../../../..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.zip': 'application/zip', '.exe': 'application/octet-stream' };
module.exports = function servir(puerto) {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ)) { r.writeHead(403); r.end(); return; }
    fs.readFile(f, (err, b) => { if (err) { r.writeHead(404); r.end('no'); return; } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); });
  });
  return new Promise(ok => s.listen(puerto, '127.0.0.1', () => ok(s)));
};
if (require.main === module) module.exports(+process.argv[2] || 8123).then(() => console.log('http://127.0.0.1:' + (+process.argv[2] || 8123) + '/ondi/herr/wifi/'));
