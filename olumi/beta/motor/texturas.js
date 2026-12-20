// Motor común (beta) · texturas y materiales dibujados en el momento (sin archivos ni fotos de terceros): pedregullo, tierra, hormigón, asfalto,
// pasto, chapa acanalada, puertas de contenedor y, desde el 16/12, los materiales de los muebles (madera, melamina, tela, cuero, metal, piedra…).
// Copia de motor/texturas.js para la beta (permiso de Christian del 16/12, solo la beta): el motor oficial sigue usando motor/texturas.js.
import { THREE } from './nucleo.js?v=2eb4ee2d';

const CACHE = new Map();
const lienzo = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
// azar repetible: la misma textura cada vez que se abre
function rnd(s) { let x = s * 9301 + 49297; return () => (x = (x * 16807) % 2147483647) / 2147483647; }

// suelo: color base, granos claros y oscuros, manchas grandes y suaves (charcos secos, huellas)
const SUELOS = {
  pedregullo: { base: '#a8a399', granos: 30000, g: 11, tam: [0.6, 1.8], manchas: 40, mv: 8 },
  tierra:     { base: '#c2bba9', granos: 22000, g: 11, tam: [0.6, 1.6], manchas: 40, mv: 8 },
  hormigon:   { base: '#c9ccca', granos: 9000,  g: 8,  tam: [0.5, 1.2], manchas: 24, mv: 6, juntas: 4 },
  asfalto:    { base: '#6d7277', granos: 30000, g: 10, tam: [0.5, 1.3], manchas: 24, mv: 6 },
  pasto:      { base: '#7c9659', granos: 34000, g: 12, tam: [0.8, 2.2], manchas: 46, mv: 9, verde: true, seco: '#a39a6a' },
  monte:      { base: '#6f8a5e', granos: 26000, g: 10, tam: [0.8, 2.2], manchas: 0, mv: 8, verde: true }
};
export function suelo(k) { const key = 'suelo:' + k; if (CACHE.has(key)) return CACHE.get(key); const S = SUELOS[k] || SUELOS.tierra, N = 512, [cv, x] = lienzo(N), R = rnd(k.length * 131 + N);
  x.fillStyle = S.base; x.fillRect(0, 0, N, N); const b = new THREE.Color(S.base), c = new THREE.Color();
  // manchas grandes: se dibujan también corridas un lienzo para que la repetición no muestre costuras
  for (let i = 0; i < S.manchas; i++) { const px = R() * N, py = R() * N, r = S.verde ? 30 + R() * 140 : 20 + R() * 90, d = (R() - 0.5) * S.mv / 100; c.copy(b).offsetHSL(S.verde ? (R() - 0.5) * 0.03 : 0, 0, d); if (S.seco && R() < 0.45) c.set(S.seco).offsetHSL(0, 0, (R() - 0.5) * 0.06);   // pasto seco o pisado
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const gr = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); gr.addColorStop(0, `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${S.verde ? 0.3 : 0.35})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } }
  for (let i = 0; i < S.granos; i++) { const v = (R() - 0.5) * S.g; c.copy(b).offsetHSL(S.verde ? (R() - 0.5) * 0.05 : (R() - 0.5) * 0.01, S.verde ? (R() - 0.5) * 0.1 : 0, v / 100); x.fillStyle = '#' + c.getHexString();
    const t = S.tam[0] + R() * (S.tam[1] - S.tam[0]); x.fillRect(R() * N, R() * N, t, t); }
  if (S.juntas) { x.strokeStyle = 'rgba(70,72,72,.35)'; x.lineWidth = 1.2; for (let i = 0; i <= S.juntas; i++) { const p = i * N / S.juntas; x.beginPath(); x.moveTo(p, 0); x.lineTo(p, N); x.moveTo(0, p); x.lineTo(N, p); x.stroke(); } }
  const t = tex(cv); CACHE.set(key, t); return t; }
// tamaño en metros de un cuadro de cada suelo
export const METROS = { pedregullo: 14, tierra: 18, hormigon: 16, asfalto: 12, pasto: 40, monte: 40 };

// chapa acanalada (contenedores y galpones): gris claro para multiplicar por el color; sirve también de relieve
export function chapa(costillas = 44, tipo = 'cont') { const key = 'chapa:' + costillas + tipo; if (CACHE.has(key)) return CACHE.get(key); const W = 1024, H = 256, [cv, x] = lienzo(W, H), R = rnd(costillas * 7);
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, W, H); const p = W / costillas;
  for (let i = 0; i < costillas; i++) { const g = x.createLinearGradient(i * p, 0, (i + 1) * p, 0); g.addColorStop(0, '#cfcfcf'); g.addColorStop(0.18, '#f2f2f2'); g.addColorStop(0.5, '#e0e0e0'); g.addColorStop(0.72, '#b4b4b4'); g.addColorStop(1, '#cfcfcf'); x.fillStyle = g; x.fillRect(i * p, 0, p, H); }
  if (tipo === 'cont') { x.fillStyle = 'rgba(40,40,40,.55)'; x.fillRect(0, 0, W, 9); x.fillRect(0, H - 11, W, 11); x.fillRect(0, 0, 10, H); x.fillRect(W - 10, 0, 10, H);
    // óxido y suciedad: chorreaduras desde arriba y polvo abajo
    for (let i = 0; i < 26; i++) { const sx = R() * W, l = 20 + R() * 120; const g = x.createLinearGradient(0, 9, 0, 9 + l); g.addColorStop(0, `rgba(110,62,30,${0.18 + R() * 0.2})`); g.addColorStop(1, 'rgba(110,62,30,0)'); x.fillStyle = g; x.fillRect(sx, 9, 2 + R() * 5, l); }
    const g = x.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, 'rgba(90,80,65,0)'); g.addColorStop(1, 'rgba(90,80,65,.35)'); x.fillStyle = g; x.fillRect(0, H * 0.7, W, H * 0.3); }
  const t = tex(cv); CACHE.set(key, t); return t; }

// frente de un contenedor: dos puertas con sus cuatro barras de cierre; reefer: el equipo de frío con su rejilla
export function frente(reefer) { const key = 'frente:' + !!reefer; if (CACHE.has(key)) return CACHE.get(key); const W = 256, H = 256, [cv, x] = lienzo(W, H);
  x.fillStyle = '#d4d4d4'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(40,40,40,.6)'; x.fillRect(0, 0, W, 12); x.fillRect(0, H - 14, W, 14); x.fillRect(0, 0, 12, H); x.fillRect(W - 12, 0, 12, H);
  if (reefer) { x.fillStyle = '#9a9ea2'; x.fillRect(22, 22, W - 44, H - 48); x.fillStyle = '#2e3236'; for (let i = 0; i < 14; i++) x.fillRect(40, 40 + i * 11, W - 120, 5); x.fillStyle = '#5b6066'; x.beginPath(); x.arc(W - 52, 70, 22, 0, 7); x.fill(); x.fillStyle = '#e9ecee'; x.fillRect(W - 76, 120, 48, 70); }
  else { for (let i = 0; i < 2; i++) { const x0 = 14 + i * (W - 28) / 2; for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#c4c4c4' : '#e6e6e6'; x.fillRect(x0, 14 + k * (H - 28) / 8, (W - 28) / 2, (H - 28) / 8); } }
    x.fillStyle = 'rgba(30,30,30,.7)'; x.fillRect(W / 2 - 1.5, 12, 3, H - 26); x.fillStyle = '#5c5f62'; for (const bx of [44, 92, 164, 212]) x.fillRect(bx, 14, 5, H - 28); for (const bx of [44, 92, 164, 212]) { x.fillRect(bx - 6, H / 2 - 4, 16, 9); } }
  const t = tex(cv); CACHE.set(key, t); return t; }

// materiales con textura repetida en metros (cada combinación una sola vez)
const MATS = new Map();
const MACRO = { pasto: 0.2, monte: 0.2, pedregullo: 0.1, tierra: 0.12, asfalto: 0.06, hormigon: 0.05 };
function macro(m, amp) { m.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMW;').replace('#include <project_vertex>', '#include <project_vertex>\nvMW = (modelMatrix * vec4(transformed, 1.0)).xz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMW;\nfloat mh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1.0, 0.0)), f.x), mix(mh(i + vec2(0.0, 1.0)), mh(i + vec2(1.0, 1.0)), f.x), f.y); }')
    .replace('#include <map_fragment>', '#include <map_fragment>\n{ float n = smoothstep(0.22, 0.78, mn(vMW / 140.0) * 0.5 + mn(vMW / 37.0) * 0.32 + mn(vMW / 9.0) * 0.18); diffuseColor.rgb *= (' + (1 - amp).toFixed(3) + ' + n * ' + (2 * amp).toFixed(3) + ') * mix(vec3(1.05, 1.0, 0.88), vec3(0.97, 1.0, 1.03), n); }'); };
  m.customProgramCacheKey = () => 'macro' + amp; return m; }
export function matTex(t, color, rep = [1, 1], o = {}) { const k = t.uuid + color + rep.join(',') + JSON.stringify(o, (n, v) => v && v.isTexture ? v.uuid : v); let m = MATS.get(k); if (m) return m;
  const r = t.clone(); r.needsUpdate = true; r.repeat.set(rep[0], rep[1]); if (o.bumpMap === t) o = { ...o, bumpMap: r };
  const { macro: mc, ...oo } = o; m = new THREE.MeshStandardMaterial(Object.assign({ map: r, color, roughness: 0.92, metalness: 0 }, oo)); if (mc) macro(m, mc); MATS.set(k, m); return m; }
export const macroDe = k => MACRO[k] || 0;

// ---------- muebles con materiales de verdad (16/12) ----------
// Los muebles del catálogo (Furniture Kit de Kenney, CC0) traen una paleta de 14 colores «de juguete» en los vértices. Cada color de esa paleta
// era un material del kit (madera, metal, tapizado, loza…): con eso, y la altura de cada cara (la tapa de una mesa es la franja de arriba),
// cada parte del mueble pasa a ser lo que es en la vida real: tapa, cuerpo, patas, tela, manija, mesada, pantalla, maceta…
// Todo va en UN solo material para todos los muebles (un dibujo por mueble, como antes): el color va en el vértice y, en otro dato del vértice,
// qué dibujo lleva (veta de madera, trama de tela, grano de piedra…), cuán áspero y cuán metálico es. El dibujo se calcula en la placa de video
// en el momento: no se baja ninguna imagen.
// Terminaciones: [color, dibujo, aspereza, metal]. Dibujos: 0 liso, 1 madera, 2 melamina, 3 tela, 4 cuero, 5 metal cepillado, 6 piedra,
// 7 loza, 8 hojas, 9 pantalla, 10 pantalla de lámpara (prende de noche), 11 cartón, 12 alfombra.
export const ACABADOS = {
  roble: ['#a9875f', 1, 0.5, 0], nogal: ['#5a3e2b', 1, 0.45, 0], haya: ['#c6a07a', 1, 0.5, 0],
  'mel-blanca': ['#eceae4', 2, 0.42, 0], 'mel-gris': ['#8b8d8e', 2, 0.45, 0], 'mel-grafito': ['#3e4144', 2, 0.45, 0], 'mel-roble': ['#b39470', 1, 0.36, 0],
  'tela-gris': ['#8b8e91', 3, 0.95, 0], 'tela-petroleo': ['#2d5762', 3, 0.95, 0], 'tela-grafito': ['#3b3e42', 3, 0.95, 0], 'tela-lino': ['#c8bea9', 3, 0.95, 0],
  'cuero-negro': ['#1f2022', 4, 0.42, 0], 'cuero-marron': ['#7a4a2e', 4, 0.45, 0],
  'metal-negro': ['#24262a', 5, 0.42, 0.35], 'metal-blanco': ['#e5e6e5', 0, 0.38, 0.12], 'metal-gris': ['#7c8287', 5, 0.42, 0.45], aluminio: ['#c4c7ca', 5, 0.3, 0.9], inox: ['#c2c6c9', 5, 0.32, 0.6], cromo: ['#dadde0', 0, 0.12, 1],
  vidrio: ['#a6b9bd', 0, 0.05, 0.1], granito: ['#505355', 6, 0.22, 0], cuarzo: ['#e6e4df', 6, 0.2, 0], loza: ['#f3f3f1', 7, 0.12, 0],
  'plastico-negro': ['#1e2023', 0, 0.5, 0], 'plastico-gris': ['#5b5f64', 0, 0.55, 0], 'plastico-blanco': ['#eeeeec', 0, 0.4, 0], 'electro-blanco': ['#eef0ef', 0, 0.3, 0.05], teclado: ['#27292d', 0, 0.62, 0],
  hojas: ['#47733b', 8, 0.7, 0], tierra: ['#3e3125', 0, 1, 0], 'maceta-gris': ['#7f8483', 0, 0.75, 0], 'maceta-blanca': ['#e6e4df', 0, 0.4, 0], terracota: ['#ad603c', 0, 0.85, 0],
  pantalla: ['#0d1116', 9, 0.1, 0], lampara: ['#efe6d2', 10, 0.9, 0], carton: ['#b88c5e', 11, 0.95, 0], cinta: ['#cdae80', 0, 0.5, 0],
  'alfombra-gris': ['#7b8085', 12, 1, 0], 'alfombra-grafito': ['#45494e', 12, 1, 0], 'alfombra-beige': ['#b8a78e', 12, 1, 0], 'alfombra-terracota': ['#9b5a43', 12, 1, 0], 'alfombra-azul': ['#3e5566', 12, 1, 0]
};
// paletas de verdad: qué terminación lleva cada parte según el lugar (sacadas de catálogos de oficina, de casa y de depósito)
export const PALETAS = {
  oficina: { tapa: 'mel-roble', cuerpo: 'mel-blanca', frente: 'mel-blanca', estructura: 'metal-negro', madera: 'haya', patas: 'metal-negro', tela: 'tela-grafito', asiento: 'tela-grafito', manija: 'aluminio', mesada: 'cuarzo', bacha: 'inox', loza: 'loza', pantalla: 'pantalla',
    plastico: 'plastico-negro', plastico2: 'plastico-gris', teclado: 'teclado', hojas: 'hojas', maceta: 'maceta-gris', tierra: 'tierra', carton: 'carton', cinta: 'cinta', alfombra: 'alfombra-gris', alfombra2: 'alfombra-grafito', luz: 'lampara', electro: 'inox', electro2: 'plastico-gris', metal: 'aluminio', grifo: 'cromo', blanco: 'plastico-blanco' },
  casa: { tapa: 'roble', cuerpo: 'roble', frente: 'mel-blanca', estructura: 'metal-negro', madera: 'roble', patas: 'nogal', tela: 'tela-gris', asiento: 'tela-lino', manija: 'metal-negro', mesada: 'granito', bacha: 'inox', loza: 'loza', pantalla: 'pantalla',
    plastico: 'plastico-negro', plastico2: 'plastico-gris', teclado: 'teclado', hojas: 'hojas', maceta: 'terracota', tierra: 'tierra', carton: 'carton', cinta: 'cinta', alfombra: 'alfombra-beige', alfombra2: 'alfombra-terracota', luz: 'lampara', electro: 'electro-blanco', electro2: 'plastico-gris', metal: 'aluminio', grifo: 'cromo', blanco: 'plastico-blanco' },
  deposito: { tapa: 'mel-gris', cuerpo: 'metal-gris', frente: 'metal-gris', estructura: 'metal-gris', madera: 'mel-gris', patas: 'metal-gris', tela: 'tela-grafito', asiento: 'cuero-negro', manija: 'metal-negro', mesada: 'inox', bacha: 'inox', loza: 'loza', pantalla: 'pantalla',
    plastico: 'plastico-negro', plastico2: 'plastico-gris', teclado: 'teclado', hojas: 'hojas', maceta: 'maceta-gris', tierra: 'tierra', carton: 'carton', cinta: 'cinta', alfombra: 'alfombra-grafito', alfombra2: 'alfombra-gris', luz: 'lampara', electro: 'inox', electro2: 'plastico-gris', metal: 'aluminio', grifo: 'cromo', blanco: 'plastico-blanco' }
};
export const PALETAS_NOM = [['', 'Según el mueble'], ['oficina', 'Oficina'], ['casa', 'Casa'], ['deposito', 'Depósito o data center']];
// qué se puede elegir en cada mueble (además de la paleta): la madera o melamina de la tapa y el cuerpo, el tapizado y las patas o la estructura
export const MADERAS = [['', 'La de la paleta'], ['mel-blanca', 'Melamina blanca'], ['mel-gris', 'Melamina gris'], ['mel-grafito', 'Melamina grafito'], ['mel-roble', 'Melamina roble'], ['roble', 'Roble'], ['nogal', 'Nogal'], ['haya', 'Haya']];
export const TAPIZADOS = [['', 'El de la paleta'], ['tela-gris', 'Tela gris'], ['tela-petroleo', 'Tela azul petróleo'], ['tela-grafito', 'Tela grafito'], ['tela-lino', 'Tela lino'], ['cuero-negro', 'Cuero negro'], ['cuero-marron', 'Cuero marrón']];
export const ESTRUCTURAS = [['', 'La de la paleta'], ['metal-negro', 'Metal pintado negro'], ['metal-blanco', 'Metal pintado blanco'], ['aluminio', 'Aluminio'], ['cromo', 'Cromado'], ['nogal', 'Madera nogal'], ['roble', 'Madera roble']];
// cada mueble: color del kit → parte. Las funciones reciben la altura relativa de la cara (0 abajo, 1 arriba) y si mira hacia arriba.
const tapaSi = h0 => (k, y) => k === 0 ? (y >= h0 ? 'tapa' : 'estructura') : null;
const PARTES = {
  desk: (k, y) => k === 0 ? (y >= 0.915 ? 'tapa' : 'cuerpo') : k === 1 ? 'manija' : null, deskCorner: (k, y) => k === 0 ? (y >= 0.915 ? 'tapa' : 'cuerpo') : k === 1 ? 'manija' : null,
  sideTableDrawers: (k, y) => k === 0 ? (y >= 0.915 ? 'tapa' : 'cuerpo') : k === 5 ? 'tapa' : k === 1 ? 'manija' : null,
  table: tapaSi(0.85), tableCross: tapaSi(0.85), tableRound: tapaSi(0.85), tableCoffee: tapaSi(0.78),
  chair: () => 'madera', chairDesk: k => k === 3 ? 'tela' : 'plastico', chairModernCushion: k => k === 13 ? 'tela' : 'estructura', stoolBar: k => k === 3 ? 'asiento' : 'estructura',
  loungeSofa: k => k === 3 ? 'tela' : 'patas', loungeChair: k => k === 3 ? 'tela' : 'patas',
  bookcaseOpen: () => 'cuerpo', bookcaseClosedWide: () => 'cuerpo', bookcaseClosed: () => 'cuerpo', bookcaseOpenLow: () => 'cuerpo', bookcaseClosedDoors: () => 'cuerpo',
  pottedPlant: k => k === 8 ? 'hojas' : k === 9 ? 'tierra' : 'maceta', plantSmall1: k => k === 8 ? 'hojas' : k === 9 ? 'tierra' : 'maceta',
  computerScreen: k => k === 1 ? 'pantalla' : 'plastico', televisionModern: k => k === 1 ? 'pantalla' : 'plastico', laptop: k => k === 1 ? 'pantalla' : k === 2 ? 'teclado' : 'metal',
  kitchenCabinet: (k, y) => k === 1 ? (y >= 0.85 ? 'mesada' : 'manija') : 'frente', kitchenBar: (k, y) => k === 1 ? (y >= 0.85 ? 'mesada' : 'manija') : 'frente',
  kitchenSink: (k, y) => k === 1 ? (y >= 0.78 ? 'mesada' : 'manija') : k === 11 || k === 5 ? 'bacha' : k === 4 ? 'grifo' : 'frente',
  kitchenFridge: k => k === 11 ? 'electro' : k === 12 ? 'electro2' : k === 1 ? 'manija' : 'plastico', kitchenCoffeeMachine: k => k === 2 ? 'plastico' : k === 7 ? 'blanco' : 'metal',
  toiletSquare: () => 'loza', bathroomSinkSquare: k => k === 7 ? 'loza' : k === 4 ? 'grifo' : 'frente', trashcan: k => k === 1 ? 'metal' : 'plastico',
  cardboardBoxClosed: k => k === 9 ? 'cinta' : 'carton', cardboardBoxOpen: k => k === 9 ? 'cinta' : 'carton', rugRectangle: k => k === 6 ? 'alfombra2' : 'alfombra', rugRound: k => k === 6 ? 'alfombra2' : 'alfombra',
  lampSquareFloor: k => k === 10 ? 'luz' : 'estructura', lampRoundFloor: k => k === 10 ? 'luz' : 'estructura', lampSquareTable: k => k === 10 ? 'luz' : 'estructura'
};
// lo que no está en la lista: por el color del kit
const PARTE_KIT = ['madera', 'metal', 'plastico2', 'tela', 'plastico', 'blanco', 'alfombra2', 'loza', 'hojas', 'patas', 'luz', 'electro', 'metal', 'tela'];
// ¿qué partes tiene un mueble? (para mostrar en la ficha solo lo que se puede elegir)
export const tieneParte = (modelo, partes) => { const f = PARTES[modelo]; if (!f) return false; for (const k of [0, 1, 2, 3, 4, 5, 9, 13]) for (const y of [0, 0.5, 0.95]) if (partes.includes(f(k, y))) return true; return false; };
// la paleta de fábrica de cada mueble: por su sección del catálogo (los de cocina, baño y living, de casa; el resto, de oficina)
export function acabadoDe(parte, o) { const P = PALETAS[o.paleta] || PALETAS.oficina;
  if ((parte === 'tapa' || parte === 'cuerpo' || parte === 'madera' || parte === 'frente') && o.madera) return o.madera;
  if ((parte === 'tela' || parte === 'asiento') && o.tapizado) return o.tapizado;
  if ((parte === 'estructura' || parte === 'patas') && o.estructura) return o.estructura;
  return P[parte] || 'mel-blanca'; }
// pinta un mueble: devuelve el color y el dato de terminación de cada vértice (y, en la pantalla, su lugar en la pantalla)
const CC = new THREE.Color();
export function pintarMueble(modelo, pos, K, b, o) { const n = K.length, col = new Float32Array(n * 3), ac = new Float32Array(n * 4), uv = new Float32Array(n * 2), f = PARTES[modelo], H = Math.max(0.01, b[1]), largoZ = b[2] > b[0] ? 1 : 0;
  let sx0 = 1e9, sx1 = -1e9, sy0 = 1e9, sy1 = -1e9;
  const parteDe = t => { const k = K[t * 3]; let y = 1e9; for (let c = 0; c < 3; c++) y = Math.min(y, pos[(t * 3 + c) * 3 + 1]); return (f && f(k, y / H)) || PARTE_KIT[k] || 'madera'; };
  const partes = []; for (let t = 0; t < n / 3; t++) { const p = parteDe(t); partes.push(p); if (p === 'pantalla') for (let c = 0; c < 3; c++) { const i = t * 3 + c; sx0 = Math.min(sx0, pos[i * 3]); sx1 = Math.max(sx1, pos[i * 3]); sy0 = Math.min(sy0, pos[i * 3 + 1]); sy1 = Math.max(sy1, pos[i * 3 + 1]); } }
  for (let t = 0; t < n / 3; t++) { const A = ACABADOS[acabadoDe(partes[t], o)] || ACABADOS['mel-blanca']; CC.set(A[0]);
    for (let c = 0; c < 3; c++) { const i = t * 3 + c; col[i * 3] = CC.r; col[i * 3 + 1] = CC.g; col[i * 3 + 2] = CC.b; ac[i * 4] = A[1]; ac[i * 4 + 1] = A[2]; ac[i * 4 + 2] = A[3]; ac[i * 4 + 3] = largoZ;
      if (A[1] === 9) { uv[i * 2] = (pos[i * 3] - sx0) / Math.max(0.01, sx1 - sx0); uv[i * 2 + 1] = (pos[i * 3 + 1] - sy0) / Math.max(0.01, sy1 - sy0); } } }
  return { col, ac, uv }; }
// detalles que el kit no trae (16/12): el cable que baja del escritorio al piso y el del monitor, como cajas finas que se suman al mismo dibujo del mueble
// (no agregan dibujos: van en la misma malla). Devuelve [posiciones, normales] para sumar al final, o null.
const CABLES = { desk: b => [[b[0] / 2 - 0.16, 0.02, -b[2] / 2 + 0.05, 0.016, b[1] - 0.06, 0.016], [b[0] / 2 - 0.16, 0, -b[2] / 2 + 0.05, 0.016, 0.016, -0.45]], deskCorner: b => [[b[0] / 2 - 0.16, 0.02, -b[2] / 2 + 0.05, 0.016, b[1] - 0.06, 0.016]],
  computerScreen: b => [[0, 0.06, -0.03, 0.012, 0.012, -0.22], [0.02, 0.06, -0.03, 0.008, 0.008, -0.24]], televisionModern: b => [[0.1, 0.02, -0.02, 0.012, 0.3, 0.012]] };
export function cablesDe(modelo, b) { const f = CABLES[modelo]; if (!f) return null; const P = [], N = [];
  for (const [x, y, z, w, h, d] of f(b)) { const x0 = Math.min(x, x + w), x1 = Math.max(x, x + w), y0 = Math.min(y, y + h), y1 = Math.max(y, y + h), z0 = Math.min(z, z + d), z1 = Math.max(z, z + d);
    const q = (a, b2, c, e, n) => { for (const v of [a, b2, c, a, c, e]) { P.push(...v); N.push(...n); } };
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]); }
  return [new Float32Array(P), new Float32Array(N)]; }
// el material de todos los muebles: el estándar de three, más el dibujo de cada terminación calculado en la placa
const MUEBLE_VS = { head: '#include <common>\nattribute vec4 acab; attribute vec2 uvp; varying vec4 vAcab; varying vec3 vPo; varying vec3 vNo; varying vec2 vUvp;',
  body: '#include <begin_vertex>\nvAcab = acab; vPo = position; vNo = normal; vUvp = uvp;' };
const MUEBLE_FS = `#include <common>
varying vec4 vAcab; varying vec3 vPo; varying vec3 vNo; varying vec2 vUvp; uniform float uNoche;
float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1.0, 0.0)), f.x), mix(mh(i + vec2(0.0, 1.0)), mh(i + vec2(1.0, 1.0)), f.x), f.y); }`;
const MUEBLE_COLOR = `#include <color_fragment>
float mRug = 1.0; vec3 mEmi = vec3(0.0);
{ float tipo = floor(vAcab.x + 0.5); vec3 an = abs(vNo); bool arriba = an.y > max(an.x, an.z);
  vec2 q = arriba ? (vAcab.w > 0.5 ? vPo.zx : vPo.xz) : (an.x > an.z ? vPo.zy : vPo.xy);   // q.x a lo largo de la veta, q.y a lo ancho
  float fw = clamp(length(fwidth(vPo)) * 60.0, 0.0, 1.0), fino = 1.0 - fw;                  // lo muy fino se apaga de lejos (sin rayas que bailen)
  if (tipo == 1.0) { float w = q.y * 95.0 + mn(q * vec2(1.6, 11.0)) * 5.0 + mn(q * vec2(0.35, 2.4)) * 7.0, r = pow(0.5 + 0.5 * sin(w), 2.5);
    float poro = mn(q * vec2(18.0, 520.0)); diffuseColor.rgb *= (0.93 + 0.09 * mn(q * vec2(0.7, 4.0))) * (1.0 - 0.13 * r) * (1.0 - 0.07 * poro * fino); mRug = 0.92 + 0.16 * r; }
  else if (tipo == 2.0) { diffuseColor.rgb *= 0.985 + 0.03 * mn(vPo.xz * 260.0 + vPo.y * 190.0) * fino; }
  else if (tipo == 3.0) { vec2 t = q * 620.0; float tr = (0.5 + 0.5 * sin(t.x)) * (0.5 + 0.5 * sin(t.y)); diffuseColor.rgb *= (0.9 + 0.1 * mn(q * 9.0)) * (1.0 - 0.12 * tr * fino) * (0.96 + 0.08 * mn(q * 140.0) * fino); }
  else if (tipo == 4.0) { float c = mn(q * 85.0) * 0.6 + mn(q * 240.0) * 0.4; diffuseColor.rgb *= 0.92 + 0.12 * c; mRug = 0.8 + 0.45 * c; }
  else if (tipo == 5.0) { float c = mn(vec2(q.x * 3.0, q.y * 900.0)); diffuseColor.rgb *= 0.96 + 0.06 * c * fino; mRug = 0.85 + 0.3 * c; }
  else if (tipo == 6.0) { vec2 g = vPo.xz * 140.0 + vPo.y * 90.0; float a = mn(g), b2 = mn(g * 2.7 + 7.0), c = mn(vPo.xz * 9.0); diffuseColor.rgb *= 0.88 + 0.12 * c; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45, smoothstep(0.72, 0.8, a) * fino); diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.0), diffuseColor.rgb * 1.5 + 0.08), smoothstep(0.78, 0.86, b2) * fino); }
  else if (tipo == 8.0) { diffuseColor.rgb *= 0.78 + 0.38 * mn(vPo.xy * 22.0 + vPo.z * 13.0); diffuseColor.rgb *= 0.85 + 0.25 * smoothstep(0.3, 1.4, vPo.y); }
  else if (tipo == 9.0) { vec2 u = vUvp; float borde = step(0.035, u.x) * step(u.x, 0.965) * step(0.05, u.y) * step(u.y, 0.95);
    vec3 fondo = mix(vec3(0.10, 0.20, 0.33), vec3(0.20, 0.42, 0.56), u.y) * 0.9; float ven = step(0.12, u.x) * step(u.x, 0.62) * step(0.22, u.y) * step(u.y, 0.86), ven2 = step(0.55, u.x) * step(u.x, 0.9) * step(0.14, u.y) * step(u.y, 0.6), barra = step(u.y, 0.11);
    vec3 img = fondo; img = mix(img, vec3(0.93, 0.95, 0.97), ven); img = mix(img, vec3(0.86, 0.9, 0.95), ven2 * (1.0 - ven)); img = mix(img, vec3(0.08, 0.1, 0.13), barra);
    img = mix(img, vec3(0.55, 0.6, 0.66), ven * step(0.79, u.y)); img *= 1.0 - 0.25 * step(0.5, mn(vec2(u.x * 8.0, floor(u.y * 22.0)))) * ven;   // ventana con su barra y renglones
    diffuseColor.rgb = vec3(0.02); mEmi = img * borde * (0.5 + 0.12 * uNoche); }
  else if (tipo == 10.0) { mEmi = diffuseColor.rgb * vec3(1.0, 0.85, 0.62) * 1.6 * uNoche; }
  else if (tipo == 11.0) { diffuseColor.rgb *= 0.93 + 0.1 * mn(q * vec2(30.0, 200.0)) * fino; }
  else if (tipo == 12.0) { diffuseColor.rgb *= (0.9 + 0.12 * mn(vPo.xz * 6.0)) * (0.93 + 0.1 * mn(vPo.xz * 300.0) * fino); }
  if (tipo != 12.0 && !arriba) diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.12, vPo.y));   // contra el piso, un poco más oscuro (la luz no llega)
}`;
let MAT_MUEBLE = null;
export function matMueble() { if (MAT_MUEBLE) return MAT_MUEBLE; const u = { uNoche: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 0.65 });
  m.onBeforeCompile = sh => { sh.uniforms.uNoche = u.uNoche;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', MUEBLE_VS.head).replace('#include <begin_vertex>', MUEBLE_VS.body);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', MUEBLE_FS).replace('#include <color_fragment>', MUEBLE_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vAcab.y * mRug, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vAcab.z;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mEmi;'); };
  m.customProgramCacheKey = () => 'mueble-v1'; m.userData.noche = u.uNoche; MAT_MUEBLE = m; return m; }
