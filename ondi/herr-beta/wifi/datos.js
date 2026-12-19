/* Ondi Wifi · los datos con los que calcula: bandas y canales, materiales de pared, access points, ambientes,
   requisitos, equipos y la tabla de velocidades. Cada número dice de dónde sale (F: fuentes al final).
   Se usa en la página, en el cálculo en segundo plano (calculo.js) y en las pruebas (Node). */
(function (raiz) {
'use strict';
const D = {};

/* ---------- fuentes ---------- */
D.F = {
  p1238: { n: 'ITU-R P.1238-12 (2023), modelo de sitio general (Tabla 2) y pérdida por losa (Tabla 5)', url: 'https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.1238-12-202308-I!!PDF-E.pdf' },
  p2040: { n: 'ITU-R P.2040-2 (2021), propiedades de los materiales (Tabla 3) y pérdida al atravesar capas', url: 'https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.2040-2-202109-S!!PDF-E.pdf' },
  p525: { n: 'ITU-R P.525, pérdida en el espacio libre (32,45 + 20·log f + 20·log d)', url: null },
  cost231: { n: 'COST 231, informe final (1999): modelo multipared (espacio libre + pérdida de cada pared y losa)', url: null },
  nyu: { n: 'Shakya, Rappaport y otros, «Wideband Penetration Loss through Building Materials and Partitions» (NYU, 2024), medido a 6,75 GHz', url: 'https://arxiv.org/html/2405.01362v1' },
  hamina: { n: 'Hamina, valores por defecto de paredes a 5 GHz', url: 'https://docs.hamina.com/planner/simulation/walls' },
  cisco: { n: 'Cisco, Enterprise Mobility 3.0 Design Guide, capítulo de voz: −67 dBm y SNR de 25 dB', url: 'https://www.cisco.com/en/US/docs/solutions/Enterprise/Mobility/emob30dg/Voice.html' },
  zebra: { n: 'Zebra, entorno recomendado para sus terminales: −65 dBm, SNR 25 dB, uso del canal menor a 50 %', url: 'https://docs.zebra.com/us/en/mobile-computers/software/bpg-voice-depoly-cisco-wlan-infrastructure/c-voice-network-settings-and-device-rf-characteristics/r-cisco-extreme-recommended-environment.html' },
  ieee: { n: 'IEEE 802.11ax-2021, sensibilidad mínima por MCS (−82 dBm en MCS 0 a 20 MHz) y tasas de datos', url: null },
  ui: { n: 'Ubiquiti, especificaciones técnicas (techspecs.ui.com)', url: 'https://techspecs.ui.com/unifi/wifi/u6-plus' },
  practica: { n: 'Valor habitual de diseño (no hay una norma): cambialo si el cliente pide otro', url: null },
  propio: { n: 'Requisito del proyecto (lo armó quien hizo el estudio)', url: null },
  estimado: { n: 'Estimado: no hay una medición publicada para este caso', url: null },
  tplink: { n: 'TP-Link, hoja de datos EAP650', url: 'https://static.tp-link.com/upload/product-overview/2025/202512/20251230/DATASHEET_EAP650.pdf' },
  aruba22: { n: 'HPE Aruba Instant On AP22, hoja de datos', url: 'https://securewirelessworks.com/datasheets/DS_AIO_AP22-new.pdf' },
  aruba32: { n: 'HPE Aruba Instant On AP32, hoja de datos (2025)', url: 'https://content.etilize.com/Additional-pdf1/1080179458.pdf' },
  r350: { n: 'RUCKUS R350, hoja de datos', url: 'https://webresources.ruckuswireless.com/datasheets/r350/ds-commscope-r350.html' },
  r650: { n: 'RUCKUS R650, hoja de datos', url: 'https://webresources.ruckuswireless.com/datasheets/r650/ds-ruckus-r650.html' },
  mr36: { n: 'Cisco Meraki MR36, hoja de datos', url: 'https://documentation.meraki.com/MR/Product_Information/Overviews_and_Datasheets/MR36_Datasheet' },
  cw9162: { n: 'Cisco Meraki CW9162, hoja de datos', url: 'https://documentation.meraki.com/MR/Product_Information/Overviews_and_Datasheets/CW9162_Datasheet' },
  gwn7660: { n: 'Grandstream GWN7660, especificaciones', url: 'https://documentation.grandstream.com/knowledge-base/gwn7660-technical-specifications/' },
  gwn7660e: { n: 'Grandstream GWN7660E, especificaciones', url: 'https://documentation.grandstream.com/knowledge-base/gwn7660e-technical-specifications/' },
  intelbras: { n: 'Intelbras AP 3000 AX, hoja de datos (2026)', url: 'https://backend.intelbras.com/sites/default/files/2026-01/DataSheet%20AP%203000%20AX_01-26.pdf' },
  ms: { n: 'Microsoft, cambios de ubicación para el acceso al wifi (Windows 11 24H2)', url: 'https://learn.microsoft.com/windows/win32/nativewifi/wi-fi-access-location-changes' },
  apple: { n: 'Foro de desarrolladores de Apple: CoreWLAN no da los nombres en macOS 15.1 aunque haya Localización', url: 'https://developer.apple.com/forums/thread/769950' },
  u6plus: { n: 'Ubiquiti, especificaciones del U6+ (consumo máximo 9 W)', url: 'https://techspecs.ui.com/unifi/wifi/u6-plus' },
  u6pro: { n: 'Ubiquiti, especificaciones del U6 Pro (consumo máximo 13 W)', url: 'https://techspecs.ui.com/unifi/wifi/u6-pro' },
  u6lr: { n: 'Ubiquiti, especificaciones del U6 LR (consumo máximo 18,5 W, PoE+)', url: 'https://techspecs.ui.com/unifi/wifi/u6-lr' },
  u7pro: { n: 'Ubiquiti, especificaciones del U7 Pro (consumo máximo 21 W, PoE+)', url: 'https://techspecs.ui.com/unifi/wifi/u7-pro' },
  u7max: { n: 'Ubiquiti, especificaciones del U7 Pro Max (consumo máximo 25 W, PoE+)', url: 'https://techspecs.ui.com/unifi/wifi/u7-pro-max' },
  u7out: { n: 'Ubiquiti, especificaciones del U7 Outdoor (antena direccional interna o antenas omni externas; 19 W, PoE+)', url: 'https://techspecs.ui.com/unifi/wifi/u7-outdoor' },
  eap650o: { n: 'TP-Link Omada, especificaciones del EAP650-Outdoor (IP68, 14,7 W, PoE+)', url: 'https://www.omadanetworks.com/au/business-networking/omada-wifi-outdoor/eap650-outdoor/' },
  tr38901: { n: '3GPP TR 38.901, Tabla 7.3-1: diagrama de una antena direccional (−12·(θ/θ3dB)², con tope)', url: null },
  propioAP: { n: 'Access point cargado por quien hizo el estudio (con los datos de su hoja de datos)', url: null }
};

/* ---------- bandas y canales ---------- */
const rango = (a, b, p) => { const r = []; for (let c = a; c <= b; c += p) r.push(c); return r; };
D.BANDAS = {
  '2.4': { n: '2,4 GHz', corto: '2,4', f: 2437, canales: rango(1, 13, 1), recomendados: [1, 6, 11], anchos: [20, 40], ancho: 20 },
  '5': { n: '5 GHz', corto: '5', f: 5500, canales: [36, 40, 44, 48, 52, 56, 60, 64, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144, 149, 153, 157, 161, 165],
    dfs: [52, 56, 60, 64, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144], anchos: [20, 40, 80, 160], ancho: 40 },
  '6': { n: '6 GHz', corto: '6', f: 6105, canales: rango(1, 233, 4), psc: rango(5, 229, 16), anchos: [20, 40, 80, 160], ancho: 80 }
};
D.ORDEN_BANDAS = ['2.4', '5', '6'];
// MHz del centro de un canal de 20 MHz
D.frec = (banda, c) => banda === '2.4' ? (c === 14 ? 2484 : 2407 + 5 * c) : banda === '6' ? (c === 2 ? 5935 : 5950 + 5 * c) : 5000 + 5 * c;
// los bloques que se juntan para 40, 80 y 160 MHz en 5 GHz (los de 6 GHz salen contando de a 4 canales)
const BLOQ5 = { 40: [[36, 40], [44, 48], [52, 56], [60, 64], [100, 104], [108, 112], [116, 120], [124, 128], [132, 136], [140, 144], [149, 153], [157, 161]],
  80: [[36, 48], [52, 64], [100, 112], [116, 128], [132, 144], [149, 161]], 160: [[36, 64], [100, 128]] };
// el pedazo del espectro que ocupa un access point: { lo, hi } en MHz (y el ancho que de verdad puede usar)
D.bloque = function (banda, canal, ancho) {
  ancho = +ancho || 20; if (!canal) return null;
  const f0 = D.frec(banda, canal);
  if (banda === '2.4') { if (ancho >= 40) { const s = canal <= 7 ? 1 : -1; return { lo: Math.min(f0, f0 + 20 * s) - 10, hi: Math.max(f0, f0 + 20 * s) + 10, ancho: 40 }; } return { lo: f0 - 10, hi: f0 + 10, ancho: 20 }; }
  if (banda === '5' && ancho > 20) {
    for (let w = ancho; w >= 40; w /= 2) { const b = (BLOQ5[w] || []).find(([a, z]) => canal >= a && canal <= z); if (b) return { lo: D.frec('5', b[0]) - 10, hi: D.frec('5', b[1]) + 10, ancho: w }; }
    return { lo: f0 - 10, hi: f0 + 10, ancho: 20 };
  }
  if (banda === '6' && ancho > 20) { const n = ancho / 20, i0 = Math.floor((canal - 1) / 4 / n) * n; return { lo: D.frec('6', 1 + 4 * i0) - 10, hi: D.frec('6', 1 + 4 * (i0 + n - 1)) + 10, ancho }; }
  return { lo: f0 - 10, hi: f0 + 10, ancho: 20 };
};
// cuánto se pisan dos bloques (0 a 1, respecto del más angosto)
D.solape = (a, b) => !a || !b ? 0 : Math.max(0, Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo)) / Math.min(a.hi - a.lo, b.hi - b.lo);

/* ---------- materiales ----------
   a: atenuación en dB al atravesarlo de frente, en 2,4 / 5 / 6 GHz. er: permitividad (ITU-R P.2040) para la cuenta del
   ángulo. sd: cuánto puede variar (dB), para el margen. Los «P.2040» los calcula servidor/pruebas/herr/wifi/materiales.js:
   capas de la Tabla 3 de ITU-R P.2040-2, promedio en cada banda y con ±20 % de espesor (las paredes reales no son
   perfectas). Los demás son medidos por otros (con su fuente) o estimados, y lo dicen. */
D.MATERIALES = {
  durlock: { n: 'Durlock o yeso', d: 'Tabique de una placa de cada lado', c: '#B9A27A', a: [1.5, 2, 1.5], er: 2.73, sd: 1, f: 'p2040', nota: 'P.2040: 12,5 mm + 70 mm de aire + 12,5 mm. NYU (2024) midió 2,1 dB a 6,75 GHz en un tabique de placa.' },
  durlock2: { n: 'Durlock doble placa', d: 'Dos placas de cada lado', c: '#A88F62', a: [2, 3.5, 3.5], er: 2.73, sd: 1.5, f: 'p2040', nota: 'P.2040: 2×12,5 mm + 70 mm de aire + 2×12,5 mm.' },
  vidrio: { n: 'Vidrio común', d: 'Ventana o mampara de 6 mm', c: '#5FB3D9', a: [2, 3, 2.5], er: 6.31, sd: 1.5, f: 'p2040', nota: 'P.2040: vidrio de 6 mm. NYU (2024) midió 3,6 dB a 6,75 GHz en vidrio común.' },
  dvh: { n: 'Vidrio doble (DVH)', d: 'Doble vidriado hermético 4+12+4', c: '#3E95C2', a: [0.5, 7.5, 9], er: 6.31, sd: 3, f: 'p2040', nota: 'P.2040: 4 mm + 12 mm de aire + 4 mm. Las dos hojas se refuerzan en 5 y 6 GHz.' },
  lowe: { n: 'Vidrio con control solar', d: 'Low-e o con capa metálica', c: '#2D6E91', a: [25, 28, 30], er: 1, sd: 6, f: 'nyu', nota: 'NYU (2024) midió 29,7 dB a 6,75 GHz. A 2,4 y 5 GHz se estima parecido: la capa metálica frena en todas las bandas.' },
  madera: { n: 'Puerta de madera', d: 'Puerta común', c: '#A8743F', a: [3, 4, 5.5], er: 1.99, sd: 2, f: 'nyu', nota: 'NYU (2024) midió 5,8 dB a 6,75 GHz; Hamina usa 5 dB a 5 GHz. A 2,4 GHz, estimado.' },
  chapa: { n: 'Puerta o portón de chapa', d: 'Metálica, con sus rendijas', c: '#5B6470', a: [15, 20, 25], er: 1, sd: 8, f: 'nyu', nota: 'NYU (2024) midió 43,2 dB a 6,75 GHz con la puerta de acero cerrada. En obra las rendijas dejan pasar: valor de diseño estimado.' },
  ladrillo: { n: 'Ladrillo', d: 'Pared de 15 cm con revoque', c: '#C4593A', a: [6.5, 8.5, 9], er: 3.91, sd: 2.5, f: 'p2040', nota: 'P.2040: 12 cm de ladrillo + 2 × 1,5 cm de revoque (como hormigón).' },
  ladrillo2: { n: 'Ladrillo doble', d: 'Pared exterior de unos 28 cm', c: '#9E3F24', a: [9.5, 11.5, 12.5], er: 3.91, sd: 3, f: 'p2040', nota: 'P.2040: 25 cm de ladrillo + 2 × 1,5 cm de revoque.' },
  bloque: { n: 'Bloque de hormigón', d: 'Bloque hueco de 15 cm', c: '#8B8F96', a: [6.5, 10, 11], er: 5.24, sd: 3, f: 'p2040', nota: 'P.2040: dos caras de 3 cm de hormigón con aire. NYU (2024) midió 13,4 dB a 6,75 GHz en un muro de bloques.' },
  hormigon: { n: 'Hormigón', d: 'Tabique de 15 cm', c: '#6E737B', a: [11, 19.5, 22], er: 5.24, sd: 4, f: 'p2040', nota: 'P.2040: hormigón de 15 cm.' },
  armado: { n: 'Hormigón armado', d: 'Muro o núcleo de 20 cm', c: '#50555D', a: [14.5, 25.5, 28.5], er: 5.24, sd: 5, f: 'p2040', nota: 'P.2040: hormigón de 20 cm, sin contar el hierro (con hierro atenúa algo más).' },
  metal: { n: 'Metal', d: 'Cámara de frío, ascensor, tablero', c: '#2F3B52', a: [30, 35, 38], er: 1, sd: 8, f: 'estimado', nota: 'Estimado: el metal refleja casi todo (P.2040); lo que pasa es por bordes y rendijas. Medí y calibrá.' },
  estanteria: { n: 'Estantería con mercadería', d: 'Fila de racks llena', c: '#7A5A2E', a: [8, 10, 11], er: 1, sd: 5, f: 'estimado', nota: 'Estimado: cambia mucho con lo que haya en los estantes. Medí y calibrá.' }
};
D.ORDEN_MAT = ['durlock', 'durlock2', 'vidrio', 'dvh', 'lowe', 'madera', 'chapa', 'ladrillo', 'ladrillo2', 'bloque', 'hormigon', 'armado', 'metal', 'estanteria'];
D.ABERTURAS = { puerta: { n: 'Puerta', mat: 'madera', ancho: 0.9 }, ventana: { n: 'Ventana', mat: 'vidrio', ancho: 1.5 } };

/* ---------- ambientes: la pérdida con la distancia (lo que no son paredes) ----------
   L = 10·α·log10(d) + β + 10·γ·log10(f en GHz), con d en metros (desde 1 m). Las paredes se suman aparte.
   σ: desvío típico del modelo (dB). Los de ITU-R P.1238-12 son los de «línea de vista» (Tabla 2): el resto de la pérdida
   la ponen las paredes que se dibujan. «General» es el espacio libre (ITU-R P.525) + paredes: el modelo multipared de COST 231. */
D.AMBIENTES = {
  general: { n: 'General', alfa: 2, beta: 32.45, gamma: 2, sigma: 4, f: 'cost231', nota: 'COST 231 multipared: espacio libre (ITU-R P.525) más cada pared. Es el más prudente.' },
  oficina: { n: 'Oficina abierta', alfa: 1.46, beta: 34.62, gamma: 2.03, sigma: 3.76, f: 'p1238', nota: 'ITU-R P.1238-12, oficina con línea de vista (medido de 2 a 27 m).' },
  pasillo: { n: 'Pasillo largo', alfa: 1.63, beta: 28.12, gamma: 2.25, sigma: 4.07, f: 'p1238', nota: 'ITU-R P.1238-12, pasillo con línea de vista (de 2 a 160 m).' },
  deposito: { n: 'Depósito o galpón', alfa: 2.34, beta: 24.26, gamma: 2.06, sigma: 2.67, f: 'p1238', nota: 'ITU-R P.1238-12, industrial con línea de vista (de 2 a 102 m).' },
  salon: { n: 'Salón o auditorio', alfa: 1.61, beta: 28.82, gamma: 2.37, sigma: 3.28, f: 'p1238', nota: 'ITU-R P.1238-12, sala de conferencias con línea de vista (de 2 a 21 m).' }
};
D.ORDEN_AMB = ['general', 'oficina', 'pasillo', 'deposito', 'salon'];

/* pérdida al atravesar una losa (un piso). ITU-R P.1238-12, Tabla 5 (oficina): 14 dB a 2,4 GHz, 16 dB a 5,2 GHz y
   22 dB a 5,8 GHz (en el medio se interpola). Más pisos: +4 dB por piso, como la fórmula de 1,8–2 GHz.
   6 GHz no está en P.1238: se usa el de 5,8 GHz + 2 dB (estimado). Vivienda: 10 y 13 dB (apartamento). */
D.losa = function (fMHz, pisos, tipo) {
  if (!pisos) return 0;
  let L1;
  if (tipo === 'vivienda') L1 = fMHz < 3000 ? 10 : 13;
  else if (fMHz < 3000) L1 = 14;
  else if (fMHz <= 5200) L1 = 16;
  else if (fMHz <= 5850) L1 = 16 + (fMHz - 5200) / 600 * 6;
  else L1 = 24;
  return L1 + 4 * (pisos - 1);
};

/* ---------- diagramas de antena (genéricos) ----------
   dB respecto del máximo según el ángulo de elevación (positivo = hacia abajo). No son los de cada fabricante:
   «techo» es el típico de un AP de techo (omni inclinada hacia abajo), «omni» el de uno de pared o exterior.
   «sector»: antena direccional (paneles de exterior, AP de pared que apunta). Pierde −12·(Δ/θ3dB)² en horizontal y en
   vertical, hasta 25 dB (3GPP TR 38.901, Tabla 7.3-1); θ3dB es la apertura de la hoja de datos (haz × hel, por banda). */
D.DIAGRAMAS = {
  techo: { n: 'De techo', p: [[-90, -10], [-30, -6], [0, -4], [20, -1.5], [35, 0], [70, 0], [90, -3]] },
  omni: { n: 'De pared o exterior', p: [[-90, -15], [-70, -10], [-35, -3], [0, 0], [35, -3], [70, -10], [90, -15]] },
  sector: { n: 'Direccional', p: [[-90, -25], [0, 0], [90, -25]], sector: true, tope: 25 }
};
D.SECTOR = { haz: 60, hel: 60 }; // apertura si el modelo no la publica

/* ---------- access points ----------
   pot: potencia máxima de la hoja de datos (dBm; en algunos es la total de todas las cadenas); gan: ganancia (dBi);
   ss: flujos (cadenas). Se configura cada radio con su potencia: por defecto, 6 dB menos que el máximo. */
D.MODELOS = {
  'u6plus': { marca: 'Ubiquiti UniFi', n: 'U6+', gen: '6', poe: 9, b: { '2.4': { pot: 23, gan: 3, ss: 2 }, '5': { pot: 23, gan: 5.4, ss: 2 } }, diag: 'techo', f: 'ui', fpoe: 'u6plus', url: 'https://techspecs.ui.com/unifi/wifi/u6-plus' },
  'u6pro': { marca: 'Ubiquiti UniFi', n: 'U6 Pro', gen: '6', poe: 13, b: { '2.4': { pot: 22, gan: 4, ss: 2 }, '5': { pot: 26, gan: 6, ss: 4 } }, diag: 'techo', f: 'ui', fpoe: 'u6pro', url: 'https://techspecs.ui.com/unifi/wifi/u6-pro' },
  'u6lr': { marca: 'Ubiquiti UniFi', n: 'U6 LR', gen: '6', poe: 18.5, b: { '2.4': { pot: 26, gan: 4, ss: 4 }, '5': { pot: 26, gan: 5.5, ss: 4 } }, diag: 'techo', f: 'ui', fpoe: 'u6lr', url: 'https://techspecs.ui.com/unifi/wifi/u6-lr' },
  'u7pro': { marca: 'Ubiquiti UniFi', n: 'U7 Pro', gen: '7', poe: 21, b: { '2.4': { pot: 23, gan: 4, ss: 2 }, '5': { pot: 26, gan: 6, ss: 2 }, '6': { pot: 23, gan: 5.8, ss: 2 } }, diag: 'techo', f: 'u7pro', url: 'https://techspecs.ui.com/unifi/wifi/u7-pro' },
  'u7max': { marca: 'Ubiquiti UniFi', n: 'U7 Pro Max', gen: '7', poe: 25, b: { '2.4': { pot: 23, gan: 4, ss: 2 }, '5': { pot: 29, gan: 6, ss: 4 }, '6': { pot: 23, gan: 5.9, ss: 2 } }, diag: 'techo', f: 'u7max', url: 'https://techspecs.ui.com/unifi/wifi/u7-pro-max' },
  'u7out': { marca: 'Ubiquiti UniFi', n: 'U7 Outdoor (direccional)', gen: '7', poe: 19, ext: true, b: { '2.4': { pot: 23, gan: 8, ss: 2, haz: 90, hel: 90 }, '5': { pot: 26, gan: 12.5, ss: 2, haz: 45, hel: 45 } }, diag: 'sector', f: 'u7out', url: 'https://techspecs.ui.com/unifi/wifi/u7-outdoor', nota: 'Antena direccional interna: 8 dBi (90° × 90°) en 2,4 GHz y 12,5 dBi (45° × 45°) en 5 GHz' },
  'u7outo': { marca: 'Ubiquiti UniFi', n: 'U7 Outdoor (antenas omni)', gen: '7', poe: 19, ext: true, b: { '2.4': { pot: 23, gan: 3, ss: 2 }, '5': { pot: 26, gan: 4, ss: 2 } }, diag: 'omni', f: 'u7out', url: 'https://techspecs.ui.com/unifi/wifi/u7-outdoor', nota: 'Con las antenas omni externas: 3 dBi en 2,4 GHz y 4 dBi en 5 GHz (360° × 30°)' },
  'eap650': { marca: 'TP-Link Omada', n: 'EAP650', gen: '6', poe: 14.7, b: { '2.4': { pot: 25, gan: 4, ss: 2 }, '5': { pot: 25, gan: 5, ss: 2 } }, diag: 'techo', f: 'tplink', fpoe: 'tplink', nota: 'Potencia FCC (en Europa CE: 20 y 23 dBm)' },
  'eap650o': { marca: 'TP-Link Omada', n: 'EAP650-Outdoor', gen: '6', poe: 14.7, ext: true, b: { '2.4': { pot: 25, gan: 4, ss: 2 }, '5': { pot: 25, gan: 5, ss: 2 } }, diag: 'omni', f: 'eap650o', nota: 'Potencia FCC; en Europa (CE) el máximo es menor' },
  'ap22': { marca: 'HPE Aruba Instant On', n: 'AP22', gen: '6', b: { '2.4': { pot: 21, gan: 4.3, ss: 2 }, '5': { pot: 21, gan: 5.6, ss: 2 } }, diag: 'techo', f: 'aruba22', nota: 'Potencia total de las dos cadenas (18 dBm cada una + 3 dB)' },
  'ap32': { marca: 'HPE Aruba Instant On', n: 'AP32 (6E)', gen: '6E', b: { '2.4': { pot: 21, gan: 2.8, ss: 2 }, '5': { pot: 21, gan: 4.5, ss: 2 }, '6': { pot: 21, gan: 4.5, ss: 2 } }, diag: 'techo', f: 'aruba32', nota: 'Potencia total de las dos cadenas' },
  'r350': { marca: 'RUCKUS', n: 'R350', gen: '6', b: { '2.4': { pot: 23, gan: 3, ss: 2 }, '5': { pot: 23, gan: 3, ss: 2 } }, diag: 'techo', f: 'r350', nota: 'Antena adaptativa BeamFlex: se calcula como omni con su ganancia máxima' },
  'r650': { marca: 'RUCKUS', n: 'R650', gen: '6', b: { '2.4': { pot: 26, gan: 3, ss: 2 }, '5': { pot: 28, gan: 3, ss: 4 } }, diag: 'techo', f: 'r650', nota: 'Potencia por cadena más la ganancia de combinarlas; BeamFlex+ se calcula como omni' },
  'mr36': { marca: 'Cisco Meraki', n: 'MR36', gen: '6', b: { '2.4': { pot: 20, gan: 5.4, ss: 2 }, '5': { pot: 17.5, gan: 6, ss: 2 } }, diag: 'techo', f: 'mr36', nota: 'Potencia conducida de la hoja de datos (en las tasas más bajas)' },
  'cw9162': { marca: 'Cisco Meraki', n: 'CW9162 (6E)', gen: '6E', b: { '2.4': { pot: 20, gan: 4, ss: 2, supuesta: true }, '5': { pot: 20, gan: 5, ss: 2, supuesta: true }, '6': { pot: 20, gan: 5, ss: 2, supuesta: true } }, diag: 'techo', f: 'cw9162', nota: 'La hoja de datos no publica la potencia: se suponen 20 dBm. Cambiala si la sabés.' },
  'gwn7660': { marca: 'Grandstream', n: 'GWN7660', gen: '6', b: { '2.4': { pot: 24, gan: 3, ss: 2 }, '5': { pot: 22, gan: 4, ss: 2 } }, diag: 'techo', f: 'gwn7660' },
  'gwn7660e': { marca: 'Grandstream', n: 'GWN7660E', gen: '6', b: { '2.4': { pot: 24, gan: 4, ss: 2 }, '5': { pot: 24, gan: 5, ss: 2 } }, diag: 'techo', f: 'gwn7660e' },
  'ap3000ax': { marca: 'Intelbras', n: 'AP 3000 AX', gen: '6', b: { '2.4': { pot: 23, gan: 5, ss: 2 }, '5': { pot: 22, gan: 5, ss: 2 } }, diag: 'techo', f: 'intelbras' },
  'generico': { marca: 'Genérico', n: 'Wifi 6 de techo', gen: '6', b: { '2.4': { pot: 20, gan: 3, ss: 2, supuesta: true }, '5': { pot: 23, gan: 4, ss: 2, supuesta: true }, '6': { pot: 20, gan: 4, ss: 2, supuesta: true } }, diag: 'techo', f: 'estimado', nota: 'Valores típicos, para cuando no está el modelo. Cambiá potencia y ganancia.' }
};
// los modelos que arma cada uno (se guardan en el proyecto y viajan en el archivo): la página los suma con D.ponerPropios
// antes de calcular; el cálculo en segundo plano los recibe en cada pedido. Las claves empiezan con «p».
D.PROPIOS = {};
D.ponerPropios = function (lista) { for (const k of Object.keys(D.PROPIOS)) delete D.MODELOS[k]; D.PROPIOS = {};
  for (const [k, m] of Object.entries(lista || {})) if (/^p/.test(k) && m && m.b) { D.MODELOS[k] = Object.assign({ marca: 'Propio', diag: 'techo', f: 'propioAP', propio: true }, m); D.PROPIOS[k] = true; } };
D.MODELO_INICIAL = 'u6plus';
// la potencia con que arranca cada radio: 6 dB menos que el máximo (en 2,4 GHz, además, no más que la de 5 GHz − 6 dB,
// para que 2,4 no cubra de más y los equipos prefieran 5 GHz). Se puede cambiar.
D.potInicial = function (modelo, banda) {
  const m = D.MODELOS[modelo] || D.MODELOS.generico, r = m.b[banda]; if (!r) return null;
  let p = r.pot - 6;
  if (banda === '2.4' && m.b['5']) p = Math.min(p, m.b['5'].pot - 12);
  return Math.max(2, Math.round(p));
};

/* ---------- lo que necesita el cliente ---------- */
D.REQUISITOS = {
  voz: { n: 'Voz y video', senal: -67, snr: 25, f: 'cisco' },
  escaner: { n: 'Escáneres de depósito', senal: -65, snr: 25, f: 'zebra' },
  datos: { n: 'Datos y navegación', senal: -72, snr: 20, f: 'practica' },
  basico: { n: 'Conexión básica', senal: -75, snr: 15, f: 'practica' }
};
D.ORDEN_REQ = ['voz', 'escaner', 'datos', 'basico'];

/* ---------- capacidad: cuántos equipos y qué hacen ----------
   Cada zona dice cuántos equipos usan la red a la vez y qué hacen (Mbps que pide cada uno). Valores habituales de diseño
   (no hay una norma): se cambian en cada zona. El aire que ocupa cada equipo = lo que pide / (tasa del enlace × eficiencia).
   Eficiencia: lo que queda de la tasa del enlace después de encabezados, esperas y acuses (802.11ax, práctica: 60 %). */
D.PERFILES = {
  oficina: { n: 'Oficina (correo, nube, navegar)', mbps: 2, f: 'practica' },
  video: { n: 'Videollamadas', mbps: 4, f: 'practica' },
  streaming: { n: 'Video en alta definición', mbps: 8, f: 'practica' },
  escaner: { n: 'Escáneres y terminales', mbps: 0.5, f: 'practica' },
  camaras: { n: 'Cámaras wifi (1080p)', mbps: 4, f: 'practica' },
  invitados: { n: 'Wifi de invitados', mbps: 1, f: 'practica' }
};
D.ORDEN_PERF = ['oficina', 'video', 'streaming', 'escaner', 'camaras', 'invitados'];
D.EFICIENCIA = 0.6;
// cómo se reparten los equipos entre bandas (%): los de hoy prefieren 5 GHz; con APs de 6 GHz, los nuevos se pasan ahí
D.REPARTO = { '2.4': 20, '5': 80, '6': 0 }; D.REPARTO6 = { '2.4': 15, '5': 55, '6': 30 };
// uso del aire de un canal: menos de 50 % es lo recomendado (Zebra); más de 80 % ya se nota lento
D.AIRE = { ok: 50, mal: 80, f: 'zebra' };

/* ---------- el equipo que va a usar la red ---------- */
D.EQUIPOS = {
  notebook: { n: 'Notebook', h: 1.0, g: 0, ss: 2 },
  celular: { n: 'Celular', h: 1.3, g: -3, ss: 2 },
  escaner: { n: 'Escáner o terminal', h: 1.3, g: -3, ss: 1 },
  iot: { n: 'Cámara o equipo IoT', h: 2.5, g: -5, ss: 1 }
};

/* ---------- ruido y velocidad ----------
   Ruido = −174 dBm/Hz + 10·log10(ancho) + 7 dB de figura de ruido del equipo (típico); en 2,4 GHz +3 dB por el ambiente.
   Velocidad: con la SNR se elige el MCS más alto que se sostiene. La SNR mínima de cada MCS sale de la sensibilidad mínima
   de 802.11ax (−82 dBm en MCS 0 a 20 MHz …) con el ruido que supone el estándar (−101 dBm + 10 dB = −91 dBm). */
D.ruido = (banda, ancho) => -174 + 10 * Math.log10((+ancho || 20) * 1e6) + 7 + (banda === '2.4' ? 3 : 0);
D.SENS = [-82, -79, -77, -74, -70, -66, -65, -64, -59, -57, -54, -52]; // dBm a 20 MHz, MCS 0 a 11
D.SNR_MCS = D.SENS.map(s => s + 91);
// Mbps por flujo (802.11ax, intervalo de guarda de 0,8 µs)
D.TASAS = {
  20: [8.6, 17.2, 25.8, 34.4, 51.6, 68.8, 77.4, 86.0, 103.2, 114.7, 129.0, 143.4],
  40: [17.2, 34.4, 51.6, 68.8, 103.2, 137.6, 154.9, 172.1, 206.5, 229.4, 258.1, 286.8],
  80: [36.0, 72.1, 108.1, 144.1, 216.2, 288.2, 324.3, 360.3, 432.4, 480.4, 540.4, 600.4],
  160: [72.1, 144.1, 216.2, 288.2, 432.4, 576.5, 648.5, 720.6, 864.7, 960.8, 1080.9, 1201.0]
};
// umbral de detección del preámbulo de 802.11 (CCA) en 20 MHz: un AP que se oye más fuerte que esto comparte el aire
D.CCA = -82;

/* ---------- colores ----------
   Los access points llevan los colores de los doce hilos de la fibra (TIA-598): azul, naranja, verde, marrón, gris,
   blanco, rojo, negro, amarillo, violeta, rosa y aguamarina. Así un instalador los reconoce de una. */
D.HILOS = [['Azul', '#0B5FFF'], ['Naranja', '#FF7A1A'], ['Verde', '#18A957'], ['Marrón', '#8A5A3C'], ['Gris', '#8D979F'], ['Blanco', '#F4F5F2'],
  ['Rojo', '#E5383B'], ['Negro', '#2B3036'], ['Amarillo', '#F7C600'], ['Violeta', '#7A4FE0'], ['Rosa', '#F58FB6'], ['Aguamarina', '#19C6C1']];
// para pintar el mapa de «AP que atiende»: el blanco y el negro se aclaran/oscurecen un poco para que se vean sobre el plano
D.HILOS_MAPA = ['#0B5FFF', '#FF7A1A', '#18A957', '#8A5A3C', '#8D979F', '#DADDD6', '#E5383B', '#3B4148', '#F7C600', '#7A4FE0', '#F58FB6', '#19C6C1'];

// escala de la señal (dBm → color): verde fuerte, amarillo cerca de −67/−70, rojo flojo; debajo de −85 no se pinta
D.ESCALA_SENAL = [[-40, '#118C4A'], [-50, '#3FAE54'], [-58, '#8FCB55'], [-64, '#D3E05A'], [-68, '#F6D743'], [-72, '#F7A93B'], [-78, '#EF6A35'], [-85, '#D2283A']];
// diferencia medido − predicho: rojo si llega menos de lo previsto, azul si llega más
D.ESCALA_DIF = [[-15, '#B3122E'], [-8, '#E8735E'], [-3, '#F5DCCF'], [0, '#F4F4F1'], [3, '#D3E3F4'], [8, '#6FA3DB'], [15, '#1D4FA0']];

if (typeof module !== 'undefined' && module.exports) module.exports = D;
raiz.OndiDatos = D;
})(typeof self !== 'undefined' ? self : this);
