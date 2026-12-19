// Una red grande inventada para probar la lista densa de Ondi Scanner 1.6.1: n equipos (250+) de todos los tipos, con VLAN,
// bocas de dos switches, estados (nuevo, ya no responde, IP repetida, otra red, sin activar, Telnet) y notas. Datos de mentira.
// Uso: require('./red-grande.js')(260) → el «Resultado» que el programa guarda en ultimo.json
module.exports = function (n = 260) {
  const M = [ // tipo, fabricante, modelo, nombre, puertos, vlan
    ['camara', 'Hangzhou Hikvision Digital Technology Co.,Ltd.', 'DS-2CD2143G2-I', 'CAM-DOMO', [80, 443, 554, 8000], 10],
    ['camara', 'Hangzhou Hikvision Digital Technology Co.,Ltd.', 'DS-2CD2387G2-LU', 'CAM-TORRETA', [80, 554, 8000], 10],
    ['camara', 'Hangzhou Hikvision Digital Technology Co.,Ltd.', 'DS-2CD2T47G2-L', 'CAM-BULLET', [80, 554, 8000], 10],
    ['camara', 'Zhejiang Dahua Technology Co., Ltd.', 'IPC-HFW2441S-S', 'CAM-PERIMETRO', [80, 554, 37777], 10],
    ['camara', 'Zhejiang Dahua Technology Co., Ltd.', 'SD49425XB-HNR', 'CAM-PTZ', [80, 554, 37777], 10],
    ['camara', 'Hangzhou Hikvision Digital Technology Co.,Ltd.', 'DS-7616NXI-K2', 'NVR', [80, 443, 554, 8000], 10],
    ['ap', 'Ubiquiti Inc', 'U6-Lite', 'AP', [22, 443], 20], ['ap', 'TP-LINK TECHNOLOGIES CO.,LTD.', 'EAP650', 'AP', [80, 443], 20],
    ['switch', 'TP-LINK TECHNOLOGIES CO.,LTD.', 'TL-SG3428MP', 'SW', [80, 22], 1], ['router', 'Routerboard.com', 'RB5009UG+S+', 'RT', [80, 22, 8291], 1],
    ['impresora', 'HP Inc.', 'LaserJet M428fdw', 'IMP', [80, 443, 631, 9100], 30], ['nas', 'Synology Incorporated', 'DS923+', 'NAS', [80, 443, 445, 5000, 5001], 30],
    ['pc', 'Dell Inc.', 'OptiPlex 7010', 'PC', [445, 139, 3389], 30], ['pc', 'LCFC(HeFei) Electronics Technology co., ltd', 'ThinkPad T14', 'NB', [445], 30],
    ['movil', 'Apple, Inc.', '', 'iPhone', [], 20], ['movil', 'Samsung Electronics Co.,Ltd', '', 'Galaxy', [], 20],
    ['iot', 'Espressif Inc.', '', 'SENSOR', [80, 1883], 40], ['iot', 'Shenzhen Sonoff', '', 'RELE', [80], 40], ['otro', '', '', '', [], 30]];
  const zonas = ['Portón', 'Depósito', 'Oficina', 'Andén', 'Patio', 'Recepción', 'Pasillo', 'Taller'];
  const eq = [], h = x => x.toString(16).padStart(2, '0').toUpperCase(), sw = ['SW-CORE', 'SW-PISO2'], porSw = [[], []];
  for (let i = 0; i < n; i++) {
    const m = M[i % M.length], o3 = Math.floor((i + 2) / 254), o4 = (i + 2) % 254 + 1, ip = `10.20.${o3}.${o4}`;
    const mac = `${['44:19:B6', '3C:EF:8C', 'F4:92:BF', '00:1B:21', 'E0:D5:5E', '24:0A:C4'][i % 6]}:${h(o3)}:${h(o4)}:${h(i % 251)}`;
    const nombre = m[3] ? `${m[3]}-${zonas[i % zonas.length]}-${String(i + 1).padStart(3, '0')}` : '';
    const e = { t: 'equipo', ip, k: ip + '|' + mac, mac, fab: m[1], modelo: m[2], nombre, tipo: m[0], puertos: m[4], ms: 1 + (i * 7) % 40 + (i % 3) / 3, vlan: m[5], fuentes: m[0] === 'camara' ? ['sadp'] : [] };
    if (m[0] === 'camara' && i % 2) e.serie = 'DS' + (100000 + i * 37);
    const s = i % 5 === 0 ? 1 : 0, b = porSw[s].length + 1; if (b <= (s ? 24 : 44)) { e.sw = sw[s]; e.swip = s ? '10.20.0.3' : '10.20.0.2'; e.puerto = s ? `1/0/${b}` : `Gi1/0/${b}`; e.puertoN = b; porSw[s].push(e); if (m[0] === 'camara' || m[0] === 'ap') e.poe = 'da'; }
    if (i % 23 === 7) e.nuevo = true; if (i % 41 === 9) { e.falta = true; e.ms = null; e.visto = '2026-12-10T09:12:00Z'; }
    if (i % 37 === 11) e.nota = 'Revisar fuente en el rack ' + (i % 4 + 1);
    eq.push(e);
  }
  // los clásicos: dos cámaras con la IP de fábrica, una sin activar y en otra red, un Telnet abierto y esta compu
  eq.push({ t: 'equipo', ip: '192.168.1.64', k: '192.168.1.64|44:19:B6:AA:00:01', mac: '44:19:B6:AA:00:01', fab: 'Hangzhou Hikvision Digital Technology Co.,Ltd.', modelo: 'DS-2CD1043G2-LIU', tipo: 'camara', puertos: [], repetida: true, otra: true, activa: false, mascara: '255.255.255.0', fuentes: ['sadp'] });
  eq.push({ t: 'equipo', ip: '192.168.1.64', k: '192.168.1.64|44:19:B6:AA:00:02', mac: '44:19:B6:AA:00:02', fab: 'Hangzhou Hikvision Digital Technology Co.,Ltd.', modelo: 'DS-2CD1043G2-LIU', tipo: 'camara', puertos: [], repetida: true, otra: true, activa: false, mascara: '255.255.255.0', fuentes: ['sadp'] });
  eq[30].puertos = eq[30].puertos.concat([23]);
  eq.push({ t: 'equipo', ip: '127.0.0.1', k: '127.0.0.1|', mac: '', fab: 'Esta compu', nombre: 'Esta compu', tipo: 'pc', puertos: [], ms: 0.1, yo: true });
  const vlans = [{ id: 1, nombre: 'Gestión', red: '10.20.0.0/24' }, { id: 10, nombre: 'CCTV', red: '10.20.1.0/24' }, { id: 20, nombre: 'Wi-Fi', red: '10.20.2.0/24' }, { id: 30, nombre: 'Oficina', red: '10.20.3.0/24' }, { id: 40, nombre: 'IoT', red: '10.20.4.0/24' }];
  const puertos = (l, tot, pre) => Array.from({ length: tot }, (_, k) => { const e = l[k]; return { n: k + 1, if: k + 1, nombre: pre + (k + 1), estado: e ? 'arriba' : k % 7 === 3 ? 'apagado' : 'abajo', vel: e ? (e.tipo === 'nas' ? 1000 : 100) : 0, pvid: e ? e.vlan : 1, poe: e && e.poe, macs: e ? { [e.mac]: e.vlan } : undefined }; });
  const topologia = { fecha: '2026-12-18T22:40:00Z', vlans, redes: [], equipos: [
    { ip: '10.20.0.2', nombre: 'SW-CORE', marca: 'TP-Link', modelo: 'TL-SG3452XP', rol: 'switch', uptime: 864000, poeW: 500, poeUso: 186, puertos: puertos(porSw[0], 48, 'Gi1/0/') },
    { ip: '10.20.0.3', nombre: 'SW-PISO2', marca: 'TP-Link', modelo: 'TL-SG3428MP', rol: 'switch', uptime: 432000, poeW: 384, poeUso: 92, puertos: puertos(porSw[1], 24, '1/0/') },
    { ip: '10.20.0.1', nombre: 'RT-BORDE', marca: 'MikroTik', modelo: 'RB5009UG+S+', rol: 'router', arp: n, redes: vlans.map((v, i) => ({ red: v.red, ip: v.red.replace('0/24', '1'), vlan: v.id })) }] };
  return { red: '10.20.0.0/22', fecha: '2026-12-18T22:41:00Z', equipos: eq, seg: 41.2, cambios: { antes: '2026-12-10T09:12:00Z', nuevos: eq.filter(e => e.nuevo).length, cambioIP: 0, faltan: eq.filter(e => e.falta).length, repetidas: ['192.168.1.64'], otra: 2, sinActivar: 2 }, topologia };
};
