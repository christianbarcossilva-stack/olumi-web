// Ondi Scanner de mentira para probar Ondi Wifi sin una laptop: contesta /hola y /wifi en 127.0.0.1:47800 como el
// programa (CORS, código de 6 números), con lecturas que dependen de dónde está «la persona» que camina.
// La verdad sale del mismo modelo multipared con otros números (otra caída con la distancia, paredes más pesadas,
// −4 dB general y un AP más fuerte), así la calibración tiene algo que corregir.
// Imita a Windows: escanea cada 1,5 s (recorre los canales en 1,2 s), entre escaneos repite la lista con «edad» que
// crece, y la red conectada se lee al momento. Dos redes (SSID) por radio con MAC tipo UniFi.
// Control (solo para la prueba): POST /_verdad {paredes, aberturas, aps, banda...} · POST /_camino [{x,y,t}] · POST /_modo {permiso, fuente, sinNombres}
const H = require('./donde.js');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '../../../..'), TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const D = require('../../../../ondi/' + H + '/wifi/datos.js'), M = require('../../../../ondi/' + H + '/wifi/modelo.js');
module.exports = function scannerFalso(opc = {}) {
  const CODIGO = opc.codigo || '123456', PUERTO = opc.puerto || 47800, ESCANEO = opc.escaneo || 1500, BARRIDO = 1200;
  const S = { verdad: null, camino: null, modo: {}, seq: 0, lecturas: 0, escaneo: null, ultimoEscaneo: 0, ult: null, ultT: 0 };
  const VERDAD_CAL = { alfa: 2.25, k: 1.25, off: -4, por: {} };
  let semilla = 12345; const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const ruido = () => (azar() + azar() + azar() - 1.5) * 1.6; // ±2 dB más o menos, como una placa real
  function dondeEsta(t) {
    const c = S.camino; if (!c || !c.length) return [1, 1]; if (t <= c[0].t) return [c[0].x, c[0].y]; if (t >= c[c.length - 1].t) return [c[c.length - 1].x, c[c.length - 1].y];
    for (let i = 1; i < c.length; i++) if (t <= c[i].t) { const a = c[i - 1], b = c[i], f = (t - a.t) / (b.t - a.t); return [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]; }
  }
  // las radios: cada AP en 5 GHz (y 2,4 GHz) con dos redes, Oficina e Invitados; más un vecino lejos
  function radios() {
    const v = S.verdad; if (!v) return [];
    const out = []; v.aps.forEach((a, i) => { const base = [0x74, 0x83, 0xC2, 0x10 + i, 0x20, 0x30 + i * 16];
      for (const [banda, canal] of [['5', [36, 149, 44, 52, 100][i % 5]], ['2.4', [1, 6, 11][i % 3]]]) {
        const mac = (b0, ult) => [b0, ...base.slice(1, 5), ult].map(x => x.toString(16).padStart(2, '0').toUpperCase()).join(':');
        const u = banda === '5' ? base[5] + 1 : base[5];
        out.push({ ap: a, banda, canal, ancho: banda === '5' ? 80 : 20, redes: [['Oficina', mac(0x74, u)], ['Invitados', mac(0x7A, u)]] }); } });
    out.push({ vecino: true, x: -12, y: 4, banda: '5', canal: 36, ancho: 40, redes: [['Vecino', '00:11:22:33:44:55']] });
    return out;
  }
  const ctxs = {};
  function senal(r, x, y) {
    if (r.vecino) return -52 - 20 * Math.log10(Math.max(1, Math.hypot(x - r.x, y - r.y)));
    const v = S.verdad; if (!ctxs[r.banda]) ctxs[r.banda] = { P: M.prepararParedes(v.paredes, v.aberturas, r.banda), amb: D.AMBIENTES.general, hRx: 1, gRx: 0, cal: Object.assign({}, VERDAD_CAL, { por: { [v.aps[1] && v.aps[1].id]: 2 } }) };
    const ap = Object.assign({}, r.ap, { radios: { [r.banda]: { on: true, pot: r.ap.radios[r.banda] ? r.ap.radios[r.banda].pot : 14, canal: r.canal, ancho: r.ancho } } });
    return M.senalEn(ctxs[r.banda], ap, r.banda, x, y);
  }
  // un escaneo: recorre los canales durante BARRIDO ms; cada radio se oye en su momento, donde la persona estaba
  function escanear(t0) {
    const L = []; radios().forEach((r, i) => { const to = t0 + (r.banda === '2.4' ? 100 : 500) + (i % 7) * 90, [x, y] = dondeEsta(to), s = senal(r, x, y);
      for (const [ssid, bssid] of r.redes) { const v = Math.round(s + ruido()); if (v < -92) continue; L.push({ to, red: { ssid, bssid, rssi: v, canal: r.canal, banda: r.banda, frec: D.frec(r.banda, r.canal), ancho: r.ancho, gen: 6, uso: 18, clientes: 4 } }); } });
    S.escaneo = { t0, L };
  }
  function lectura() {
    const t = Date.now(); if (!S.escaneo || t - S.ultimoEscaneo >= ESCANEO) { S.ultimoEscaneo = t; escanear(t - BARRIDO); }
    S.seq++; S.lecturas++;
    const [x, y] = dondeEsta(t), redes = S.escaneo.L.map(o => Object.assign({}, o.red, { edad: Math.max(0, t - o.to) }));
    let mejor = null, mr = -200; for (const r of radios()) { if (r.vecino || r.banda !== '5') continue; const s = senal(r, x, y); if (s > mr) { mr = s; mejor = r; } }
    const actual = mejor ? { ssid: 'Oficina', bssid: mejor.redes[0][1], rssi: Math.round(mr + ruido()), canal: mejor.canal, banda: '5', frec: D.frec('5', mejor.canal), ancho: 80, gen: 6, tasa: 864, edad: 0 } : null;
    const l = { fuente: S.modo.fuente || 'Windows', exacto: true, adaptador: 'Intel(R) Wi-Fi 6 AX201 160MHz', actual, redes, seq: S.seq, t: t / 1000, v: '1.4.0' };
    if (S.modo.permiso) { l.permiso = S.modo.permiso; if (S.modo.permiso === 'ubicacion' && l.fuente === 'Windows') l.redes = []; }
    if (S.modo.sinNombres) { l.redes = l.redes.map(r => Object.assign({}, r, { ssid: '', bssid: '' })); if (l.actual) { l.actual.ssid = ''; l.actual.bssid = ''; } }
    if (S.modo.viejo) { l.redes = l.redes.map(r => ({ ssid: r.ssid, bssid: r.bssid, rssi: r.rssi, canal: r.canal, banda: r.banda })); delete l.adaptador; }
    return l;
  }
  const cuerpo = q => new Promise(ok => { let b = ''; q.on('data', c => b += c); q.on('end', () => { try { ok(JSON.parse(b || 'null')); } catch (e) { ok(null); } }); });
  const srv = http.createServer(async (q, r) => {
    const o = q.headers.origin; if (o) { r.setHeader('Access-Control-Allow-Origin', o); r.setHeader('Vary', 'Origin'); }
    r.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Ondi-Codigo'); r.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); r.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (q.method === 'OPTIONS') { r.writeHead(204); r.end(); return; }
    const u = new URL(q.url, 'http://x'), js = (v, c = 200) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(v)); }, ok = q.headers['x-ondi-codigo'] === CODIGO;
    if (u.pathname === '/hola') return js({ ok: true, version: '1.1', programa: 'Ondi Scanner 1.4.0', so: S.modo.fuente === 'Mac' ? 'Mac' : 'Windows', equipo: 'LAPTOP-PRUEBA', redes: [{ ip: '192.168.1.50', red: '192.168.1.0/24' }], emparejado: ok });
    if (u.pathname === '/wifi') { if (!ok) return js({ error: 'codigo' }, 401); return js(lectura()); }
    if (u.pathname === '/_verdad') { S.verdad = await cuerpo(q); for (const k in ctxs) delete ctxs[k]; S.escaneo = null; return js({ ok: true, radios: radios().length }); }
    if (u.pathname === '/_camino') { S.camino = await cuerpo(q); S.escaneo = null; return js({ ok: true }); }
    if (u.pathname === '/_modo') { S.modo = (await cuerpo(q)) || {}; S.escaneo = null; return js({ ok: true }); }
    if (u.pathname === '/_estado') return js({ lecturas: S.lecturas, seq: S.seq });
    // como el programa: la pantalla propia (y las herramientas) hablan con /api/… con su clave
    if (opc.ui && u.pathname.startsWith('/api/')) { if (q.headers['x-ondi-ui'] !== opc.ui) return js({ error: 'no autorizado' }, 403);
      if (u.pathname === '/api/estado') return js({ version: '1.4.0', so: 'windows', equipo: 'LAPTOP-PRUEBA', redes: [{ ip: '192.168.1.50', red: '192.168.1.0/24' }] });
      if (u.pathname === '/api/wifi') return js(lectura()); }
    if (opc.ui && q.method === 'GET') { let f = decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html'; const a = path.join(RAIZ, f);
      if (a.startsWith(RAIZ) && fs.existsSync(a) && fs.statSync(a).isFile()) { r.writeHead(200, { 'Content-Type': TIPOS[path.extname(a)] || 'application/octet-stream' }); r.end(fs.readFileSync(a)); return; } }
    if (u.pathname === '/_senal') { const x = +u.searchParams.get('x'), y = +u.searchParams.get('y'), b = u.searchParams.get('banda') || '5'; let m = -200; for (const rr of radios()) if (!rr.vecino && rr.banda === b) m = Math.max(m, senal(rr, x, y)); return js({ senal: m }); }
    r.writeHead(404); r.end();
  });
  return new Promise((ok, mal) => { srv.on('error', mal); srv.listen(PUERTO, '127.0.0.1', () => ok({ srv, S, cerrar: () => srv.close() })); });
};
if (require.main === module) module.exports().then(() => console.log('Ondi Scanner falso en http://127.0.0.1:47800 · código 123456'));
