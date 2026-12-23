// Motor común · símbolos de los equipos en el plano (22/12). Medidas en milímetros de papel, centrados en el equipo; lo que apunta, apunta para abajo (−y) y gira con la pieza.
// Cada uno se entiende en blanco y negro: la forma dice qué es y el color ayuda. Van en el PDF, en la referencia y como bloques del DXF.
const PI = Math.PI, circ = (r, o) => ({ t: 'a', x: 0, y: 0, r, a0: 0, a1: 2 * PI, ...o }), pol = (P, o) => ({ t: 'p', P, z: 1, ...o }), lin = (P, o) => ({ t: 'p', P, ...o }), let_ = (s, h, o) => ({ t: 't', x: 0, y: 0, s, h, al: 0, b: 1, ...o }), caja = (w, h, o) => pol([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], o);
const ROJO = '#c92a2a', AZUL = '#1864ab', VERDE = '#0b7285', NAR = '#c2410c', VIO = '#5f3dc4', SEG = '#b91c1c', B = '#ffffff';
const L = (c, k, r, n, gira, E) => ({ c, k, r, n, gira, E: E.map(e => ({ c, w: 0.25, k, ...e })) });
const letra = (c, k, n, s, forma = 'circ') => L(c, k, forma === 'circ' ? 1.9 : s.length > 2 ? 2.5 : 2, n, 0, [forma === 'circ' ? circ(1.8, { f: B }) : caja(s.length > 2 ? 4.6 : 3.6, 2.6, { f: B }), let_(s, s.length > 2 ? 1.5 : s.length > 1 ? 1.7 : 2)]);
const camara = (n, cuerpo) => L('CAMARAS', ROJO, 2.2, n, 1, [pol([[-0.75, -0.9], [0.75, -0.9], [1.7, -2.7], [-1.7, -2.7]], { f: '#ffd8d8' }), ...cuerpo]);
export const SIMBOLOS = {
  camara: camara('Cámara', [pol([[-0.95, -1.1], [0.95, -1.1], [0.95, 1.6], [-0.95, 1.6]], { f: ROJO })]),
  domo: camara('Cámara domo', [circ(1.5, { f: B }), circ(0.8, { f: ROJO })]),
  ptz: camara('Cámara PTZ', [circ(1.6, { f: B }), lin([[-1.6, 0], [1.6, 0]]), lin([[0, -1.6], [0, 1.6]]), circ(0.6, { f: ROJO })]),
  ojo: L('CAMARAS', ROJO, 2, 'Cámara 360°', 0, [circ(1.9, { f: B }), circ(1.2), circ(0.55, { f: ROJO })]),
  lpr: camara('Cámara de matrículas', [pol([[-1.6, -1.1], [1.6, -1.1], [1.6, 1.3], [-1.6, 1.3]], { f: B }), let_('LPR', 1.1)]),
  wifi: L('WIFI', AZUL, 2.2, 'Wi-Fi', 0, [circ(2.1, { f: B, w: 0.18 }), { t: 'a', x: 0, y: -0.9, r: 0.95, a0: PI * 0.22, a1: PI * 0.78 }, { t: 'a', x: 0, y: -0.9, r: 1.7, a0: PI * 0.22, a1: PI * 0.78 }, { t: 'a', x: 0, y: -0.85, r: 0.32, a0: 0, a1: 2 * PI, f: AZUL }]),
  enlace: L('WIFI', AZUL, 2.2, 'Enlace inalámbrico', 1, [{ t: 'a', x: 0, y: 0.4, r: 1.7, a0: PI, a1: 2 * PI }, lin([[-1.7, 0.4], [1.7, 0.4]]), lin([[0, 0.4], [0, -2.4]]), pol([[0, -2.7], [-0.5, -1.9], [0.5, -1.9]], { f: AZUL })]),
  rack: L('RACKS', VERDE, 1.9, 'Rack', 0, [caja(3.2, 3.2, { f: B }), lin([[-1.6, -1.6], [1.6, 1.6]]), lin([[-1.6, 1.6], [1.6, -1.6]])]),
  gabinete: L('RACKS', VERDE, 1.9, 'Gabinete exterior', 0, [caja(3.2, 2.6, { f: B }), pol([[-1.6, -1.3], [1.6, 1.3], [-1.6, 1.3]], { f: VERDE })]),
  switch: letra('REDES', VERDE, 'Switch', 'SW', 'caja'), nvr: letra('REDES', VERDE, 'Grabador (NVR)', 'NVR', 'caja'), router: letra('REDES', VERDE, 'Router o firewall', 'RT', 'caja'), proveedor: letra('REDES', VERDE, 'Equipo del proveedor', 'ISP', 'caja'), ups: letra('REDES', VERDE, 'UPS', 'UPS', 'caja'),
  cajap: L('REDES', '#495057', 1.3, 'Caja de paso', 0, [caja(2, 2, { f: B }), lin([[-1, -1], [1, 1]])]),
  toma: L('REDES', VERDE, 1.4, 'Toma de red', 0, [pol([[0, 1.25], [-1.25, -0.95], [1.25, -0.95]], { f: VERDE })]),
  mov: letra('SENSORES', NAR, 'Sensor de movimiento', 'M'), humo: letra('SENSORES', NAR, 'Detector de humo', 'H'), temp: letra('SENSORES', NAR, 'Sensor de temperatura', 'T'), puerta: letra('SENSORES', NAR, 'Sensor de puerta', 'P'), sirena: letra('SENSORES', NAR, 'Sirena', 'S'),
  lector: letra('ACCESO', VIO, 'Control de acceso', 'CA', 'caja'), panel: letra('ACCESO', VIO, 'Panel de control de acceso', 'PCA', 'caja'), molinete: L('ACCESO', VIO, 2, 'Molinete', 1, [caja(1.4, 3.4, { f: B }), lin([[0.7, 0], [2.6, 0]]), lin([[0.7, 0], [2, 1.4]]), lin([[0.7, 0], [2, -1.4]])]), barrera: L('ACCESO', VIO, 2, 'Barrera vehicular', 1, [caja(1.8, 1.8, { f: VIO }), lin([[0.9, 0], [5.4, 0]], { w: 0.5 })]),
  extintor: letra('SEGURIDAD', SEG, 'Extintor', 'E'), manguera: letra('SEGURIDAD', SEG, 'Gabinete de incendio', 'GI', 'caja'), central: letra('SEGURIDAD', SEG, 'Central de incendio', 'CI', 'caja'), sirenaInc: letra('SEGURIDAD', SEG, 'Sirena de incendio', 'SI', 'caja'), salida: L('SEGURIDAD', '#2b8a3e', 2, 'Salida', 0, [caja(4.6, 2.4, { f: B }), lin([[-1.5, 0], [0.6, 0]], { w: 0.35 }), pol([[1.6, 0], [0.4, 0.75], [0.4, -0.75]], { f: '#2b8a3e' })]),
  tablero: L('SEGURIDAD', '#1b1f23', 2, 'Tablero eléctrico', 0, [caja(3.6, 2.4, { f: B }), pol([[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2]], { f: '#1b1f23' })])
};
const CAM = { domo: 'domo', torreta: 'domo', ptz: 'ptz', ojo: 'ojo', multisensor: 'ojo', lpr: 'lpr' }, SEN = { mov: 'mov', humo: 'humo', temp: 'temp', puerta: 'puerta', sirena: 'sirena', acceso: 'lector' }, INC = { extintor: 'extintor', extintorPie: 'extintor', manguera: 'manguera', central: 'central', sirena: 'sirenaInc', salida: 'salida', tablero: 'tablero', tableroCh: 'tablero' };
// qué símbolo le toca a una pieza (null: se dibuja con su silueta, o no va)
export function simboloDe(p, T) { const c = p.clase || (T.def || {}).clase; switch (p.t) { case 'camara': return CAM[c] || 'camara'; case 'ap': return c === 'enlace' ? 'enlace' : 'wifi'; case 'sensor': return SEN[c] || 'mov'; case 'acceso': return c === 'molinete' ? 'molinete' : c === 'barrera' ? 'barrera' : 'lector'; case 'panelacc': return 'panel'; case 'cajapaso': return 'cajap'; case 'incendio': return INC[p.tipo || 'extintor'] || null; case 'puesto': return p.jacks ? 'toma' : null; case 'toma': case 'rack': case 'gabinete': case 'switch': case 'nvr': case 'router': case 'proveedor': case 'ups': return p.t; default: return null; } }
// para saber si es una cámara (cualquiera de sus símbolos)
export const ES_CAMARA = new Set(['camara', 'domo', 'ptz', 'ojo', 'lpr']);
