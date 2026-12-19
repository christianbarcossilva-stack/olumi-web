// Ondi Scanner de mentira para probar Ondi Escaneo sin una red de verdad: contesta en 127.0.0.1:47800 como el programa
// (CORS, código de 6 números) /hola, /escanear (de a una línea JSON, como escanearHTTP en ondi/scanner/src/nucleo.go) y
// /ultimo; con la clave de la pantalla (opc.ui) también /api/estado, /api/escanear, /api/ultimo, /api/abrir y sirve las páginas.
// Los equipos son inventados (marcas reales, nombres y series de mentira), con los mismos campos que manda el programa.
// Control (solo para la prueba): POST /_variante {n} (1: la red de siempre, 2: la misma red otro día: uno nuevo, uno que
// ya no está, uno que cambió de IP) · POST /_lento {ms} (cuánto tarda el recorrido) · POST /_ultimo (vuelve al escaneo «de la ventana») · GET /_pedidos (lo que se pidió).
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '../../../..'), TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

const QUE = { 80: 'web', 443: 'web segura', 554: 'video RTSP', 8000: 'Hikvision', 37777: 'Dahua', 22: 'SSH', 23: 'Telnet', 8080: 'web', 8291: 'Winbox (MikroTik)', 8443: 'web segura', 5000: 'web (NAS)', 5001: 'web segura (NAS)', 3389: 'escritorio remoto', 445: 'carpetas compartidas', 139: 'NetBIOS', 1883: 'MQTT', 9100: 'impresión', 631: 'impresión (IPP)' };
const eq = (o) => Object.assign({ nombre: '', mac: '', fab: '', puertos: [], web: '', servidor: '', tipo: 'otro', ms: 3 }, o, { que: (o.puertos || []).map(p => QUE[p] || '') });
function red1() {
  return [
    eq({ ip: '192.168.1.1', mac: '4C:5E:0C:11:22:01', fab: 'MikroTik', puertos: [22, 80, 8291], web: 'RouterOS router configuration page', servidor: '', tipo: 'router', nombre: 'router.oficina', ms: 0.8 }),
    eq({ ip: '192.168.1.2', mac: '50:C7:BF:33:10:02', fab: 'TP-Link', puertos: [80], web: 'JetStream 24-Port Gigabit Smart Switch', tipo: 'switch', ms: 1.2 }),
    eq({ ip: '192.168.1.10', mac: '24:A4:3C:44:55:10', fab: 'Ubiquiti', puertos: [22, 80, 443], web: 'UniFi', tipo: 'ap', ms: 2.1, nombre: 'ap-planta-baja' }),
    eq({ ip: '192.168.1.20', mac: '44:19:B6:A0:00:20', fab: 'Hikvision', puertos: [80, 443, 554, 8000], tipo: 'camara', modelo: 'DS-2CD2143G2-I', serie: 'DS-2CD2143G2-I20240101AAWRF00000001', version: 'V5.7.3', mascara: '255.255.255.0', activa: true, fuentes: ['sadp'], ms: 1.9 }),
    eq({ ip: '192.168.1.21', mac: '44:19:B6:A0:00:21', fab: 'Hikvision', puertos: [80, 554, 8000], tipo: 'camara', modelo: 'DS-2CD1023G0E-I', serie: 'DS-2CD1023G0E-I20240202AAWRF00000002', activa: false, fuentes: ['sadp'], ms: 2.4 }),
    eq({ ip: '192.168.1.22', mac: '3C:EF:8C:B0:00:22', fab: 'Dahua', puertos: [80, 554, 37777], tipo: 'camara', modelo: 'IPC-HFW2431S-S-S2', serie: '7F0000PAZ00001', fuentes: ['dahua'], ms: 3.1 }),
    eq({ ip: '192.168.1.30', mac: '44:19:B6:A0:00:30', fab: 'Hikvision', puertos: [80, 443, 554, 8000], tipo: 'camara', modelo: 'DS-7608NI-K2', serie: 'DS-7608NI-K20230909CCWRF00000003', fuentes: ['sadp'], ms: 1.1 }),
    eq({ ip: '192.168.1.40', mac: '64:EB:8C:00:00:40', fab: 'Seiko Epson Corporation', puertos: [80, 443, 631, 9100], web: 'EPSON WF-C5790 Series', tipo: 'impresora', ms: 4.6 }),
    eq({ ip: '192.168.1.50', mac: '', fab: 'Esta compu', puertos: [139, 445], tipo: 'pc', nombre: 'LAPTOP-PRUEBA', yo: true, ms: 0.1 }),
    eq({ ip: '192.168.1.60', mac: 'F8:BC:12:00:00:60', fab: 'Dell Inc.', puertos: [139, 445, 3389], tipo: 'pc', nombre: 'RECEPCION-PC', ms: 0.9 }),
    eq({ ip: '192.168.1.70', mac: 'DA:A1:19:00:00:70', fab: 'MAC privada (celular o compu)', puertos: [], tipo: 'movil', ms: 48 }),
    eq({ ip: '192.168.1.80', mac: '00:11:32:00:00:80', fab: 'Synology Incorporated', puertos: [80, 443, 5000, 5001], web: 'DiskStation', tipo: 'nas', ms: 1.4 }),
    eq({ ip: '192.168.1.90', mac: '84:F3:EB:00:00:90', fab: 'Espressif', puertos: [80, 1883], tipo: 'iot', ms: 12 }),
    eq({ ip: '192.168.1.100', mac: '00:1A:2B:3C:4D:5E', fab: '', puertos: [23], tipo: 'otro', ms: 140 }),
    eq({ ip: '192.168.0.64', mac: 'E0:50:8B:00:00:64', fab: 'Dahua', puertos: [], tipo: 'camara', modelo: 'IPC-HDW1230T', otra: true, fuentes: ['dahua'], ms: null })
  ];
}
function red2() { // la misma red otro día: el celular no está, hay una cámara nueva y la Dahua cambió de IP
  return red1().filter(e => e.ip !== '192.168.1.70').map(e => e.ip === '192.168.1.22' ? Object.assign({}, e, { ip: '192.168.1.25' }) : e)
    .concat([eq({ ip: '192.168.1.23', mac: '44:19:B6:A0:00:23', fab: 'Hikvision', puertos: [80, 554, 8000], tipo: 'camara', modelo: 'DS-2CD2387G2-LU', fuentes: ['sadp'], ms: 2.2 })]);
}
function contar(red) { const m = String(red).match(/^(\d+\.\d+\.\d+\.\d+)\/(\d+)$/); if (m && +m[2] >= 20 && +m[2] <= 30) return 2 ** (32 - +m[2]) - 2; const r = String(red).match(/^[\d.]+\.(\d+)-(\d+)$/); if (r) return +r[2] - +r[1] + 1; return 0; }
const ipMenor = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

module.exports = function scannerFalso(opc = {}) {
  const CODIGO = opc.codigo || '123456', PUERTO = opc.puerto || 47800;
  // 1.6: lo leído de un switch por SNMP (VLAN y bocas) viene con el último escaneo de la ventana
  const conVLAN = l => l.map((e, i) => i < 3 && e.mac ? Object.assign(e, { vlan: 20, sw: 'SW-PRUEBA', swip: '192.168.1.2', puerto: 'ge' + (i + 1), puertoN: i + 1, poe: 'da' }) : e);
  const topo = l => ({ fecha: '2026-12-12T15:31:00-03:00', vlans: [{ id: 1, nombre: 'default' }, { id: 20, nombre: 'Camaras', red: '192.168.1.0/24' }], redes: [],
    equipos: [{ ip: '192.168.1.2', nombre: 'SW-PRUEBA', marca: 'TP-Link', rol: 'switch', puertos: Array.from({ length: 10 }, (_, i) => ({ n: i + 1, if: i + 1, nombre: 'ge' + (i + 1), fibra: i > 7, estado: i < 4 || i === 8 ? 'arriba' : 'abajo', vel: 1000, pvid: i < 3 ? 20 : 1, poe: i < 3 ? 'da' : '', macs: l[i] && i < 3 && l[i].mac ? { [l[i].mac]: 20 } : {} })) }] });
  const preset = () => { const eq = conVLAN(red1().slice(0, 9).map(e => Object.assign({ t: 'equipo', k: e.ip + '|' + e.mac }, e))); return { red: '192.168.1.0/24', lugar: 'Depósito de prueba', fecha: '2026-12-12T15:30:00-03:00', seg: 21.4, equipos: eq, topologia: topo(eq), cambios: { antes: '', nuevos: 0, cambioIP: 0, faltan: 0, repetidas: [], otra: 0, sinActivar: 1 } }; };
  const S = { variante: 1, lento: opc.lento || 1400, pedidos: [], abiertos: [], ultimo: preset() };
  const cuerpo = q => new Promise(ok => { let b = ''; q.on('data', c => b += c); q.on('end', () => { try { ok(JSON.parse(b || 'null')); } catch (e) { ok(null); } }); });
  async function escanear(q, r) {
    const o = (await cuerpo(q)) || {}, total = contar(o.red);
    if (!total) { r.writeHead(400, { 'Content-Type': 'application/json' }); r.end(JSON.stringify({ error: 'no entiendo «' + o.red + '»' })); return; }
    S.pedidos.push({ ruta: q.url, red: o.red, puertos: o.puertos });
    r.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
    let cortado = false; r.on('close', () => { if (!r.writableEnded) cortado = true; });
    const t0 = Date.now(), lista = (S.variante === 2 ? red2() : red1()), enRed = lista.filter(e => !e.otra), lin = v => r.write(JSON.stringify(v) + '\n'), espera = ms => new Promise(ok => setTimeout(ok, ms));
    lin({ t: 'inicio', total, red: o.red, solo: false });
    const pasos = 16;
    for (let s = 1; s <= pasos; s++) {
      await espera(S.lento / pasos); if (cortado) return;
      const hasta = Math.round(total * s / pasos);
      for (const e of enRed) { const n = +e.ip.split('.')[3]; if (n > Math.round(total * (s - 1) / pasos) && n <= hasta) lin({ t: 'visto', ip: e.ip }); }
      if (s === 3) lin({ t: 'anuncio', ip: '192.168.0.64', fuente: 'dahua', modelo: 'IPC-HDW1230T' });
      lin({ t: 'avance', hechos: hasta });
    }
    await espera(250); if (cortado) return;
    const sal = lista.sort((a, b) => ipMenor(a.ip, b.ip)).map(e => Object.assign({ t: 'equipo', k: e.ip + '|' + e.mac }, o.puertos === false ? Object.assign({}, e, { puertos: e.puertos.filter(p => [80, 443, 554, 445, 22].includes(p)) }) : e));
    for (const e of sal) lin(e);
    const seg = Math.round((Date.now() - t0) / 100) / 10;
    S.ultimo = { red: o.red, fecha: new Date().toISOString(), seg, equipos: sal, cambios: { antes: '', nuevos: 0, cambioIP: 0, faltan: 0, repetidas: [], otra: 1, sinActivar: 1 } };
    lin({ t: 'fin', encontrados: sal.length, seg, cambios: S.ultimo.cambios }); r.end();
  }
  const srv = http.createServer(async (q, r) => {
    const o = q.headers.origin; if (o) { r.setHeader('Access-Control-Allow-Origin', o); r.setHeader('Vary', 'Origin'); }
    r.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Ondi-Codigo'); r.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); r.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (q.method === 'OPTIONS') { r.writeHead(204); r.end(); return; }
    const u = new URL(q.url, 'http://x'), js = (v, c = 200) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(v)); }, ok = q.headers['x-ondi-codigo'] === CODIGO;
    if (u.pathname === '/hola') return js({ ok: true, version: '1.1', programa: 'Ondi Scanner 1.4.0', so: 'Windows', equipo: 'LAPTOP-PRUEBA', redes: [{ ip: '192.168.1.50', red: '192.168.1.0/24', placa: 'Wi-Fi', cuantos: 254 }], emparejado: ok });
    if (u.pathname === '/escanear') { if (!ok) return js({ error: 'codigo' }, 401); return escanear(q, r); }
    if (u.pathname === '/ultimo') { if (!ok) return js({ error: 'codigo' }, 401); return js(S.ultimo); }
    if (u.pathname === '/_variante') { S.variante = ((await cuerpo(q)) || {}).n || 1; return js({ ok: true }); }
    if (u.pathname === '/_lento') { S.lento = ((await cuerpo(q)) || {}).ms || 1400; return js({ ok: true }); }
    if (u.pathname === '/_ultimo') { S.ultimo = preset(); return js({ ok: true }); }
    if (u.pathname === '/_pedidos') return js({ pedidos: S.pedidos, abiertos: S.abiertos });
    // como el programa: la pantalla propia (y las herramientas) hablan con /api/… con su clave
    if (opc.ui && u.pathname.startsWith('/api/')) { if (q.headers['x-ondi-ui'] !== opc.ui) return js({ error: 'no autorizado' }, 403);
      if (u.pathname === '/api/estado') return js({ version: '1.4.0', so: 'windows', equipo: 'LAPTOP-PRUEBA', redes: [{ ip: '192.168.1.50', red: '192.168.1.0/24', placa: 'Wi-Fi', cuantos: 254 }] });
      if (u.pathname === '/api/escanear') return escanear(q, r);
      if (u.pathname === '/api/ultimo') return js(S.ultimo);
      if (u.pathname === '/api/abrir') { S.abiertos.push(await cuerpo(q)); return js({ ok: true }); }
      return js({ error: 'no' }, 404); }
    if (opc.ui && q.method === 'GET') { let f = decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html'; const a = path.join(RAIZ, f);
      if (a.startsWith(RAIZ) && fs.existsSync(a) && fs.statSync(a).isFile()) { r.writeHead(200, { 'Content-Type': TIPOS[path.extname(a)] || 'application/octet-stream' }); r.end(fs.readFileSync(a)); return; } }
    r.writeHead(404); r.end();
  });
  // el 47800 lo pueden estar usando otras pruebas: si está ocupado, espera y reintenta (hasta 2 minutos)
  return new Promise((ok, mal) => { let n = 0; const probar = () => { srv.once('error', e => { if (e.code === 'EADDRINUSE' && n++ < 60) { setTimeout(probar, 2000); } else mal(e); }); srv.listen(PUERTO, '127.0.0.1', () => ok({ srv, S, cerrar: () => new Promise(c => { srv.closeAllConnections && srv.closeAllConnections(); srv.close(() => c()); }) })); }; probar(); });
};
if (require.main === module) module.exports().then(() => console.log('Ondi Scanner falso en http://127.0.0.1:47800 · código 123456'));
