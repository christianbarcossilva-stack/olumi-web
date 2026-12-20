/* Ondi Escaneo · lo que no depende de la pantalla: tipos de equipo y sus íconos, qué es cada puerto, fabricante,
   direcciones IP, comparación con el escaneo anterior y la lista en CSV. Anda en el navegador y en Node (pruebas). */
(function (raiz) {
'use strict';

/* ---------- tipos de equipo ----------
   Los íconos son trazos de 24×24 (solo «d» de SVG): se usan igual en la página (<path>) y al dibujar la imagen (Path2D). */
const C = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const TIPOS = {
  camara:    { n: 'Cámara', pl: 'Cámaras', c: '#0B5FFF', d: ['M3 8.5l11.6-3.1 1.9 7.1-11.6 3.1z', 'M16.5 9.2l3.8-1.6.9 3.4-4 .7', 'M7.4 15.3l.9 3.2H4', C(9.4, 10.6, 1.3)] },
  grabador:  { n: 'Grabador', pl: 'Grabadores', c: '#7A4FE0', d: ['M2.5 8h19v8h-19z', 'M5.5 12h.01M8.5 12h.01', 'M12.5 10.8h6M12.5 13.2h6', 'M4.5 16v2M19.5 16v2'] },
  router:    { n: 'Router', pl: 'Routers', c: '#FF7A1A', d: ['M3 13h18v6H3z', 'M7 13l-1.5-7.5M17 13l1.5-7.5', 'M6.5 16h.01M9.5 16h.01', 'M13.5 16h4'] },
  switch:    { n: 'Switch', pl: 'Switches', c: '#19C6C1', d: ['M2.5 8.5h19v7h-19z', 'M5 11.2h2v2H5zM8.5 11.2h2v2h-2zM12 11.2h2v2h-2zM15.5 11.2h2v2h-2z', 'M19.6 11.4v.01'] },
  ap:        { n: 'Access point', pl: 'Access points', c: '#18A957', d: ['M4 17.5c0-1.4 3.6-2.5 8-2.5s8 1.1 8 2.5-3.6 2.5-8 2.5-8-1.1-8-2.5z', 'M8.6 10.6a4.8 4.8 0 0 1 6.8 0', 'M5.8 7.8a8.8 8.8 0 0 1 12.4 0', 'M12 13.2v.01'] },
  impresora: { n: 'Impresora', pl: 'Impresoras', c: '#8A5A3C', d: ['M7 8.5V3.5h10v5', 'M4 8.5h16v7.5h-3', 'M7 16H4', 'M7 13h10v7.5H7z', 'M16.8 11h.01'] },
  pc:        { n: 'Computadora', pl: 'Computadoras', c: '#3D6FD9', d: ['M3 4.5h18v11.5H3z', 'M9 20.5h6', 'M12 16v4.5'] },
  movil:     { n: 'Celular', pl: 'Celulares', c: '#F58FB6', d: ['M7.5 2.5h9v19h-9z', 'M10.8 18.5h2.4'] },
  nas:       { n: 'Almacenamiento', pl: 'Almacenamiento', c: '#8D979F', d: ['M6 2.5h12v19H6z', 'M6 8.8h12M6 15.2h12', 'M9 5.6h.01M9 12h.01M9 18.4h.01', 'M12.5 5.6h3M12.5 12h3M12.5 18.4h3'] },
  iot:       { n: 'Domótica o sensor', pl: 'Domótica', c: '#F7C600', d: ['M7 7h10v10H7z', 'M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5', 'M10.2 10.2h3.6v3.6h-3.6z'] },
  otro:      { n: 'Otro', pl: 'Otros', c: '#8D979F', d: [C(12, 12, 3), C(4.5, 6, 1.5), C(19.5, 6, 1.5), C(12, 20.5, 1.5), 'M6 6.9l3.5 3.1M18 6.9l-3.5 3.1M12 15v4'] }
};
const ORDEN_TIPOS = ['camara', 'grabador', 'router', 'switch', 'ap', 'impresora', 'pc', 'movil', 'nas', 'iot', 'otro'];

/* ---------- puertos: los que prueba Ondi Scanner y qué son ---------- */
const PUERTOS = { 80: 'Página web', 443: 'Página web segura', 554: 'Video RTSP', 8000: 'Hikvision (SDK)', 37777: 'Dahua (SDK)', 22: 'SSH', 23: 'Telnet', 8080: 'Página web', 8291: 'Winbox (MikroTik)',
  8443: 'Página web segura', 5000: 'Página web (NAS)', 5001: 'Página web segura (NAS)', 9000: 'Página web', 3389: 'Escritorio remoto', 445: 'Carpetas compartidas', 139: 'NetBIOS', 1883: 'MQTT (domótica)',
  9100: 'Impresión', 631: 'Impresión (IPP)', 21: 'FTP', 5900: 'VNC (control remoto)', 7547: 'Gestión del proveedor (TR-069)' };
// los que conviene avisar: abren el equipo sin cifrar o desde afuera
const PUERTOS_OJO = { 23: 'Telnet manda la clave sin cifrar: conviene apagarlo.', 21: 'FTP manda la clave sin cifrar.', 7547: 'El proveedor de internet administra este equipo por acá.', 5900: 'Control remoto sin cifrar (VNC).' };
const WEB = [[80, 'http'], [8080, 'http'], [443, 'https'], [8443, 'https'], [5000, 'http'], [5001, 'https'], [9000, 'http']];
const queEs = p => PUERTOS[p] || ('Puerto ' + p);
// la dirección de la página de administración, si tiene
function webDe(e) { const P = e.puertos || []; for (const [p, esq] of WEB) if (P.includes(p)) return { puerto: p, url: esq + '://' + e.ip + ((esq === 'http' && p === 80) || (esq === 'https' && p === 443) ? '' : ':' + p) + '/' }; return null; }

/* ---------- fabricante ----------
   Ondi Scanner ya lo da (lista oficial de la IEEE). Si viene vacío: la lista chica que trae el programa adentro
   y, si tampoco, la marca que dice el propio equipo (su página o su modelo). */
const OUI = {};
for (const [n, l] of Object.entries({
  Hikvision: '4419B6 C056E3 BCAD28 4CBD8F 2857BE 540C4D 8CE748 A41437 E0BAAD 849A40 B4A382 18684A 24480F 5850ED',
  Dahua: '3CEF8C 9002A9 E0508B 4C11BF 14A78B BC325F 3CE36B 6C1C71 A0BD1D 38AF29',
  Ubiquiti: '24A43C 44D9E7 687251 788A20 802AA8 F09FC2 FCECDA 7483C2 E063DA 18E829 B4FBE4 602232 70A741 D8B370 9C05D6 0CEA14 245A4C 784558 AC8BA9 D021F9',
  MikroTik: '4C5E0C 64D154 6C3B6B B869F4 CC2DE0 D4CA6D E48D8C 488F5A 2CC81B 18FD74 DC2C6E 085531 744D28 C4AD34',
  'TP-Link': '50C7BF 60E327 98DAC4 B04E26 C006C3 E848B8 30B5C2 54AF97 3C846A 5C628B A842A1 1027F5 F4F26D 14EBB6',
  'Raspberry Pi': 'B827EB DCA632 E45F01 D83ADD 2CCF67',
  Espressif: '240AC4 30AEA4 84F3EB A4CF12 BCDDC2 2CF432 DC4F22 C82B96 600194 ECFABC 483FDA'
})) for (const x of l.split(' ')) OUI[x] = n;
const MARCAS = [[/hikvision|ds-\d/i, 'Hikvision'], [/dahua|dh[i]?-/i, 'Dahua'], [/intelbras/i, 'Intelbras'], [/ubiquiti|unifi|airmax/i, 'Ubiquiti'], [/mikrotik|routeros|routerboard/i, 'MikroTik'],
  [/tp-?link|omada|archer/i, 'TP-Link'], [/cisco|meraki/i, 'Cisco'], [/huawei/i, 'Huawei'], [/\bzte\b/i, 'ZTE'], [/epson/i, 'Epson'], [/brother/i, 'Brother'], [/hewlett|laserjet|officejet|\bhp\b/i, 'HP'],
  [/canon/i, 'Canon'], [/kyocera/i, 'Kyocera'], [/ricoh/i, 'Ricoh'], [/synology|diskstation/i, 'Synology'], [/qnap/i, 'QNAP'], [/axis/i, 'Axis'], [/uniview/i, 'Uniview'], [/ezviz/i, 'EZVIZ'], [/imou/i, 'Imou'],
  [/grandstream/i, 'Grandstream'], [/yealink/i, 'Yealink'], [/fortinet|fortigate/i, 'Fortinet'], [/aruba/i, 'Aruba'], [/ruckus/i, 'Ruckus'], [/sonoff|itead/i, 'Sonoff'], [/zkteco/i, 'ZKTeco']];
function fabricante(e) {
  if (e.yo) return { t: 'Esta compu', de: 'yo' };
  const f = (e.fab || '').trim();
  if (f && !/privada/i.test(f)) return { t: f, de: 'mac' };
  const h = String(e.mac || '').toUpperCase().replace(/[^0-9A-F]/g, '');
  if (h.length >= 6 && OUI[h.slice(0, 6)]) return { t: OUI[h.slice(0, 6)], de: 'mac' };
  const txt = [e.modelo, e.web, e.servidor, e.nombre].filter(Boolean).join(' ');
  for (const [re, n] of MARCAS) if (re.test(txt)) return { t: n, de: 'equipo' };
  if (/privada/i.test(f) || (h.length >= 2 && '26AE'.includes(h[1]))) return { t: 'MAC privada', de: 'privada' };
  if (!e.mac) return { t: '', de: 'sinmac' };
  return { t: '', de: 'desconocido' };
}
const FAB_EXPLICA = { equipo: 'Sale de lo que dice el propio equipo (su página o su modelo).', privada: 'El equipo esconde su MAC verdadera, como hacen los celulares y las compus nuevas. No se puede saber la marca.',
  sinmac: 'Sin MAC: el equipo está en otra red o detrás de un router, así que no se ve su placa.', desconocido: 'La MAC no está en la lista de fabricantes (puede ser una placa genérica).', mac: 'Por los primeros números de la MAC (lista oficial de la IEEE).', yo: 'La compu donde está abierto Ondi Scanner.' };
const FUENTES = { sadp: 'se anunció como Hikvision (SADP)', dahua: 'se anunció como Dahua', onvif: 'se anunció como cámara (ONVIF)', ssdp: 'se anunció por UPnP' };

/* ---------- el tipo de cada equipo ---------- */
function tipoDe(e) {
  let t = e.tipo || 'otro'; const s = [e.fab, e.web, e.modelo, e.nombre, e.servidor].filter(Boolean).join(' ').toLowerCase();
  if (t === 'sensor_puerta') t = 'iot';
  if (e.yo) return 'pc';
  if ((t === 'camara' || t === 'otro') && (/\b(nvr|dvr|xvr|hcvr)\d*[a-z]*\b|grabador|recorder/.test(s) || /\bds-(7|8|9)\d/.test(s))) t = 'grabador';
  if (t === 'otro' && /privada/.test(s)) t = 'movil';
  return TIPOS[t] ? t : 'otro';
}

/* ---------- direcciones IP ---------- */
function ipNum(ip) { const p = String(ip || '').split('.'); if (p.length !== 4) return NaN; let n = 0; for (const x of p) { if (!/^\d{1,3}$/.test(x) || +x > 255) return NaN; n = n * 256 + +x; } return n; }
const numIp = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
// lo mismo que entiende Ondi Scanner: «192.168.1.0/24», «192.168.1.10-200», «10.0.0.1-10.0.0.50» o varias con coma
function leerRed(txt) {
  const partes = String(txt || '').trim().split(/[,;\s]+/).filter(Boolean); let n = 0;
  if (!partes.length) return { ok: false, error: 'Poné una red, por ejemplo 192.168.1.0/24' };
  for (const p of partes) {
    let m;
    if ((m = p.match(/^([\d.]+)\/(\d{1,2})$/))) { const b = +m[2]; if (isNaN(ipNum(m[1])) || b > 32) return { ok: false, error: `No entiendo «${p}»` }; if (b < 20) return { ok: false, error: `«${p}» es muy grande: hasta 4096 direcciones (una /20)` }; const c = 2 ** (32 - b); n += c > 2 ? c - 2 : c; }
    else if ((m = p.match(/^([\d.]+)-([\d.]+)$/))) { const a = ipNum(m[1]); let z = m[2].includes('.') ? ipNum(m[2]) : (isNaN(a) || !/^\d{1,3}$/.test(m[2]) || +m[2] > 255 ? NaN : Math.floor(a / 256) * 256 + +m[2]);
      if (isNaN(a) || isNaN(z)) return { ok: false, error: `No entiendo «${p}»` }; if (z < a) return { ok: false, error: `«${p}»: la segunda dirección tiene que ser más alta` }; n += z - a + 1; }
    else if (!isNaN(ipNum(p))) n += 1;
    else return { ok: false, error: `No entiendo «${p}». Por ejemplo: 192.168.1.0/24 o 192.168.1.10-200` };
  }
  if (n > 4096) return { ok: false, error: 'Hasta 4096 direcciones por vez' };
  return { ok: true, n };
}

/* ---------- comparar con el escaneo anterior de la misma red ----------
   La clave de un equipo es su MAC (si cambió de IP sigue siendo el mismo); sin MAC, la IP. */
const clave = e => e.mac ? String(e.mac).toUpperCase() : e.ip;
function comparar(actuales, antes) {
  const r = { nuevos: 0, faltan: [], cambioIP: 0 }; if (!antes) return r;
  const A = new Map(antes.map(e => [clave(e), e])), V = new Set();
  for (const e of actuales) { if (e.falta) continue; const k = clave(e), p = A.get(k); V.add(k);
    if (!p) { e.cambio = 'nuevo'; r.nuevos++; } else if (e.mac && p.ip !== e.ip) { e.cambio = 'ip'; e.antes = p.ip; r.cambioIP++; } }
  for (const [k, p] of A) if (!V.has(k)) r.faltan.push(Object.assign({}, p, { falta: true, cambio: 'falta', ms: null }));
  return r;
}
// lo que se guarda de cada equipo en el navegador (sin lo que se recalcula)
const CAMPOS = ['ip', 'mac', 'fab', 'tipo', 'nombre', 'web', 'servidor', 'modelo', 'serie', 'version', 'puertos', 'ms', 'yo', 'otra', 'repetida', 'activa', 'fuentes', 'nota', 'vlan', 'sw', 'swip', 'puerto', 'puertoN', 'poe', 'snmp', 'icono'];
const resumir = e => { const o = {}; for (const k of CAMPOS) if (e[k] != null && e[k] !== '' && !(Array.isArray(e[k]) && !e[k].length) && e[k] !== false) o[k] = e[k]; return o; };

/* ---------- textos ---------- */
const fmtMs = ms => ms == null ? '' : ms < 1 ? '<1 ms' : (ms < 10 ? (Math.round(ms * 10) / 10).toString().replace('.', ',') : Math.round(ms)) + ' ms';
const nivelMs = ms => ms == null ? '' : ms < 10 ? 'ok' : ms < 80 ? 'warn' : 'no';
function nombreDe(e) { return e.nombre || e.modelo || e.web || ''; }
const ESTADO_TXT = { nuevo: 'Nuevo', falta: 'No responde', ip: 'Cambió de IP' };

/* ---------- CSV (con BOM y «;», se abre bien en Excel en español) ---------- */
function csv(filas) {
  const L = [['IP', 'Tipo', 'Nombre', 'Fabricante', 'MAC', 'Modelo', 'Serie', 'Página web', 'Puertos', 'Latencia (ms)', 'Estado', 'VLAN', 'Switch', 'Boca']].concat(filas.map(e => {
    const f = fabricante(e);
    return [e.ip, TIPOS[tipoDe(e)].n, nombreDe(e), f.t, e.mac || '', e.modelo || '', e.serie || '', e.web || '', (e.puertos || []).map(p => p + ' ' + queEs(p)).join(', '),
      e.ms == null ? '' : String(Math.round(e.ms * 10) / 10).replace('.', ','), e.cambio === 'ip' ? 'Cambió de IP (antes ' + e.antes + ')' : ESTADO_TXT[e.cambio] || '', e.vlan || '', e.sw || '', e.puerto || ''];
  }));
  // un texto de un equipo que empieza con = + @ o - no se vuelve fórmula en Excel (se le antepone ')
  return '﻿' + L.map(f => f.map(x => { const s = String(x == null ? '' : x); return '"' + (/^[=+@\t\r]|^-(?!\d)/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; }).join(';')).join('\r\n');
}

const API = { TIPOS, ORDEN_TIPOS, PUERTOS, PUERTOS_OJO, FUENTES, FAB_EXPLICA, ESTADO_TXT, queEs, webDe, fabricante, tipoDe, ipNum, numIp, leerRed, comparar, clave, resumir, fmtMs, nivelMs, nombreDe, csv };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else raiz.OndiEscaneoDatos = API;
})(typeof self !== 'undefined' ? self : this);
