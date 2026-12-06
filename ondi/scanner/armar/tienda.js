// Íconos y capturas para la ficha de la Microsoft Store (y la página de descarga).
// Uso (con Ondi Scanner corriendo en esta compu, 127.0.0.1:47800): node armar/tienda.js <ícono svg> <carpeta de salida>
//   node armar/tienda.js ../icono.svg salida/
// Las capturas usan equipos INVENTADOS (el repositorio es público: nada de clientes reales).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [svgF, out] = process.argv.slice(2); fs.mkdirSync(path.join(out, 'Assets'), { recursive: true }); fs.mkdirSync(path.join(out, 'capturas'), { recursive: true });
const svg = fs.readFileSync(svgF, 'utf8').replace('<svg ', '<svg width="100%" height="100%" ');
const EQ = [
  ['192.168.10.1', 'Router principal', 'router', 'MikroTik', '48:8F:5A:3C:11:02', [80, 443, 8291], ['web', 'web segura', 'Winbox'], 1.2],
  ['192.168.10.2', 'SW-CORE', 'switch', 'Cisco', '00:1B:54:22:A0:10', [22, 443], ['SSH', 'web segura'], 1.6],
  ['192.168.10.3', 'SW-PISO-1', 'switch', 'TP-Link', '50:C7:BF:8E:03:21', [80], ['web'], 2.1],
  ['192.168.10.20', 'AP-RECEPCION', 'ap', 'Ubiquiti', '24:5A:4C:61:7B:02', [22, 443], ['SSH', 'web segura'], 3.4],
  ['192.168.10.21', 'AP-DEPOSITO', 'ap', 'Ubiquiti', '24:5A:4C:61:7B:3E', [22, 443], ['SSH', 'web segura'], 4.0],
  ['192.168.10.50', 'NVR-OFICINA', 'camara', 'Hikvision', '44:19:B6:0C:55:10', [80, 554, 8000], ['web', 'video (RTSP)', 'Hikvision'], 2.8],
  ['192.168.10.51', 'CAM-ENTRADA', 'camara', 'Hikvision', '44:19:B6:0C:55:31', [80, 554], ['web', 'video (RTSP)'], 3.1],
  ['192.168.10.52', 'CAM-PORTON', 'camara', 'Dahua', '3C:EF:8C:4A:12:09', [80, 554, 37777], ['web', 'video (RTSP)', 'Dahua'], 5.2],
  ['192.168.10.53', 'CAM-DEPOSITO', 'camara', 'Dahua', '3C:EF:8C:4A:12:1A', [80, 554, 37777], ['web', 'video (RTSP)', 'Dahua'], 4.7],
  ['192.168.10.60', 'Reloj de personal', 'iot', 'ZKTeco', '00:17:61:10:9E:44', [80, 4370], ['web', 'ZKTeco'], 6.3],
  ['192.168.10.80', 'Impresora recepción', 'impresora', 'HP', '3C:52:82:91:0D:7F', [80, 631, 9100], ['web', 'IPP', 'impresión'], 2.2],
  ['192.168.10.90', 'NAS-RESPALDOS', 'nas', 'Synology', '00:11:32:AB:40:02', [5000, 5001, 445], ['web', 'web segura', 'archivos'], 1.9],
  ['192.168.10.101', 'ADMIN-01', 'pc', 'Dell', 'B0:7B:25:6E:1D:90', [445, 3389], ['archivos', 'escritorio remoto'], 0.9],
  ['192.168.10.102', 'VENTAS-02', 'pc', 'Lenovo', '8C:16:45:2F:9A:61', [445], ['archivos'], 1.1],
  ['192.168.10.140', '', 'movil', 'Apple', 'F0:18:98:3D:6A:0C', [], [], 18.4],
].map(([ip, nombre, tipo, fab, mac, puertos, que, ms]) => ({ ip, nombre, tipo, fab, mac, puertos, que, ms, web: tipo === 'camara' ? 'Web Service' : '' }));
(async () => { const br = await chromium.launch(); let pg = await br.newPage();
  // íconos del paquete (tamaño exacto, fondo transparente) y el de la ficha (300 × 300)
  for (const [n, w, h, pad] of [['Square44x44Logo', 44, 44, 2], ['StoreLogo', 50, 50, 3], ['Square150x150Logo', 150, 150, 22], ['Wide310x150Logo', 310, 150, 22], ['Ficha300x300', 300, 300, 30]]) {
    await pg.setViewportSize({ width: w, height: h }); const L = Math.min(w, h) - 2 * pad;
    await pg.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${w}px;height:${h}px;display:grid;place-items:center"><div style="width:${L}px;height:${L}px">${svg}</div></div></body></html>`);
    await pg.screenshot({ path: path.join(out, n === 'Ficha300x300' ? n + '.png' : 'Assets/' + n + '.png'), omitBackground: true }); }
  await pg.close();
  // capturas de la ficha: 1920 × 1080, claro y oscuro, con la lista, la ficha de un equipo y «Usar desde el celular»
  const tomas = [['1-lista', 'light', null], ['2-equipo', 'light', '192.168.10.50'], ['3-oscuro', 'dark', null], ['4-celular', 'light', 'cel']];
  for (const [n, tema, que] of tomas) {
    pg = await br.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: tema });
    await pg.goto('http://127.0.0.1:47800/'); await pg.waitForTimeout(500);
    await pg.evaluate(([EQ, sel]) => { document.querySelector('#red').value = '192.168.10.0/24'; document.querySelector('#mias').innerHTML = '<button type="button">192.168.10.0/24</button>';
      Object.assign(ST, { filas: EQ, fin: `${EQ.length} equipos en 9,4 s · 192.168.10.0/24`, sel: sel && sel !== 'cel' ? sel : null }); pintar(); }, [EQ, que]);
    if (que === 'cel') { await pg.click('#celbtn'); await pg.click('#celon'); await pg.waitForTimeout(500);
      await pg.evaluate(() => { document.querySelector('#celurl').textContent = 'http://192.168.10.101:47801'; document.querySelector('#celcod').textContent = '482 913'.replace(' ', '');
        document.querySelector('#celqr').innerHTML = qrSvg('http://192.168.10.101:47801/?k=ejemplo-para-la-captura', 200); document.querySelector('#celest').textContent = 'El teléfono lo usó recién. Se apaga solo a los 30 minutos sin uso.'; }); }
    await pg.waitForTimeout(300); await pg.screenshot({ path: path.join(out, 'capturas', n + '.png') });
    if (que === 'cel') await pg.click('#celoffb'); await pg.close(); }
  // el teléfono (para la página de descarga): iPhone, con la misma lista
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  pg = await ctx.newPage(); await pg.goto('http://127.0.0.1:47800/');
  await pg.evaluate(EQ => { document.documentElement.classList.add('celu'); ['#salir', '#ondiweb', '#celbtn'].forEach(s => { document.querySelector(s).hidden = true; });
    document.querySelector('#red').value = '192.168.10.0/24'; document.querySelector('#mias').innerHTML = ''; Object.assign(ST, { filas: EQ, fin: `${EQ.length} equipos en 9,4 s` }); pintar(); }, EQ);
  await pg.waitForTimeout(300); await pg.screenshot({ path: path.join(out, 'capturas', 'telefono.png') });
  await br.close(); console.log('listo'); })();
