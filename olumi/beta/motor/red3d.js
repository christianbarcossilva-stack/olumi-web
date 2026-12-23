// Equipos de red · qué modelos del taller lleva cada uno (servidor/taller3d/afuera/piezas/red.py) y dónde va cada parte. El frente mira a +z, como todos los equipos.
// Un switch es una sola malla hecha de partes: su caja, una boca por cada toma del dato, sus jaulas de fibra y chapa lisa en lo que sobra. Dos switches iguales comparten el dibujo aunque uno esté caído.
import { THREE } from './nucleo.js?v=5d1ef50b';
import { compuesto, armar } from './afuera.js?v=5d1ef50b';
const PASO = 0.014, FILA = 0.013, SFP = 0.0152, PARED = -0.02;   // cada cuánto va una boca, el alto de una fila, el ancho de una jaula de fibra y dónde queda la pared (un equipo se cuelga a 2 cm)
const lugar = (x = 0, y = 0, z = 0, kx = 1, kz = 1, ky = 1) => new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(kx, ky, kz));
// cada caja: ancho, alto, fondo, dónde está su frente (z), su hueco para las bocas [x0, x1], a qué altura está la fila de arriba, cuántas filas entran y cuánto sale atrás el cable
const CAJAS = { 'sw-5': { w: 0.104, h: 0.026, d: 0.098, z: 0.0502, x: [-0.023, 0.047], y: 0, filas: 1, cable: 0.066 }, 'sw-8': { w: 0.16, h: 0.027, d: 0.102, z: 0.0522, x: [-0.045, 0.067], y: 0, filas: 1, cable: 0.066 }, 'sw-16': { w: 0.284, h: 0.034, d: 0.128, z: 0.0652, x: [-0.096, 0.128], y: 0, filas: 1, cable: 0.066 },
  'sw-24': { w: 0.44, h: 0.0436, d: 0.25, z: 0.16, x: [-0.172, 0.214], y: FILA / 2, filas: 2 }, 'sw-48': { w: 0.44, h: 0.0436, d: 0.32, z: 0.16, x: [-0.172, 0.214], y: FILA / 2, filas: 2 }, 'sw-din': { w: 0.062, h: 0.156, d: 0.11, z: 0.1, x: [-0.009, 0.019], y: 0.026, filas: 8 } };
// una fila del frente: lo que lleva, de izquierda a derecha ([modelo o nada, ancho]), y lisa hasta el final
function fila(D, E, c, y, L) { let x = c.x[0]; const liso = a => { if (a > 1e-5) { D.push('rj-liso'); E.push([0, x + a / 2, y, c.z, a / PASO]); } x += a; }; for (const [k, a] of L) { if (!k) { liso(a); continue; } D.push(k); E.push([0, x + a / 2, y, c.z]); x += a; } liso(c.x[1] - x); }
// cuáles tienen cable puesto: siempre las mismas, así un switch no cambia de cara al moverlo
const luz = i => (i * 7 + 3) % 10 < 6 ? 0 : i % 3 ? 2 : 4, boca = (i, abajo) => ['rj-' + (1 + luz(i) + (abajo ? 1 : 0)), PASO];
function frente(D, E, c, n, fibra) {
  if (c.filas === 1) { fila(D, E, c, c.y, Array.from({ length: n }, (_, i) => boca(i, false))); return; }
  if (c.filas > 2) { for (let f = 0; f < c.filas; f++) fila(D, E, c, c.y - f * FILA, [0, 1].filter(i => f * 2 + i < n).map(i => boca(f * 2 + i, false))); return; }   // el industrial: dos columnas
  // de rack: dos filas en grupos de seis columnas, recostadas a la derecha, y las jaulas de fibra en la punta
  const col = Math.ceil(n / 2), gr = Math.max(0, Math.ceil(col / 6) - 1) * 0.003, cf = Math.ceil(fibra / 2), libre = c.x[1] - c.x[0] - col * PASO - gr - (cf ? cf * SFP + 0.005 : 0);
  for (const f of [0, 1]) { const L = [[null, Math.max(0, libre)]]; for (let i = 0; i < col; i++) { if (i && i % 6 === 0) L.push([null, 0.003]); const k = i * 2 + f; L.push(k < n ? boca(k, f === 1) : [null, PASO]); } if (cf) { L.push([null, 0.005]); for (let i = 0; i < cf; i++) L.push(i * 2 + f < fibra ? ['rj-sfp', SFP] : [null, SFP]); } fila(D, E, c, c.y - f * FILA, L); } }
// el switch según su clase y sus bocas: [clave del modelo armado, su caja]
export function armarSwitch(clase, bocas) { const n = Math.max(4, Math.min(52, Math.round(+bocas) || 8)), din = clase === 'din' || clase === 'exterior', k = din ? 'sw-din' : clase === 'rack' || n > 16 ? (n > 28 ? 'sw-48' : 'sw-24') : n > 8 ? 'sw-16' : n > 5 ? 'sw-8' : 'sw-5', c = CAJAS[k], clave = `${k}|${clase}|${n}`;
  const D = [k], E = [undefined]; if (clase === 'rack') { D.push('sw-orejas'); E.push(undefined); }
  // de 25 a 28 y de 49 a 52, las que pasan de 24 o de 48 son de fibra
  const f = c.filas !== 2 ? 0 : n > 48 ? n - 48 : n > 24 && n < 29 ? n - 24 : n >= 16 ? 4 : 2; frente(D, E, c, din ? Math.min(n, 16) : f && (n > 48 || (n > 24 && n < 29)) ? n - f : n, f);
  if (clase === 'exterior') { const q = [0, 0.045, -0.01, 0.007]; D.forEach((_, i) => { const e = E[i] || [0, 0, 0, 0]; E[i] = [0, e[1] + q[1], e[2] + q[2], e[3] + q[3], e[4] ?? 1]; }); D.unshift('sw-caja'); E.unshift(undefined); }
  return [compuesto(clave, D, E), c]; }

// en qué se apoya: arriba de un mueble, el piso de la pieza es el del mueble y el equipo va posado ahí; en una pared, en su ménsula; en un poste, en su bandeja o abrazado por delante; en el techo, colgado justo debajo
const posado = p => +p.piso > 0 && (p.y ?? 0) - p.piso < 0.6, enPoste = (p, mont) => mont === 'poste' && (p.y ?? 0) - (+p.piso || 0) > 0.6, CANO = 0.045;
const corre = (L, y, z) => { for (const q of L) q[2].premultiply(lugar(0, y, z)); return L; };
function apoyado(L, p, mont, { w, d, abajo, atras, cable = 0 }) {   // abajo: cuánto baja desde su altura; atras: dónde termina por atrás (z)
  if (posado(p)) { corre(L, +p.piso - (p.y ?? 0) + abajo, 0); L.aro = Math.max(w, d) * 0.7 + 0.03; }
  else if (mont === 'pared') { corre(L, 0, PARED + Math.max(0.012, cable) - atras); L.push(['sop-estante', {}, lugar(0, -abajo, PARED, (w + 0.02) / 0.36, (d + cable + 0.02) / 0.24)]); }
  else if (mont === 'techo') corre(L, -abajo, 0);
  else if (enPoste(p, mont)) { L.push(['sop-bandeja', {}, lugar(0, -abajo, 0, Math.max(0.6, (w + 0.02) / 0.3), Math.max(0.7, (d + 0.02) / 0.2))]); L.tope = -abajo - 0.004; }
  if (L.tope == null) L.tope = -0.05; return L; }
export function switchDe(p, mont) { const cl = p.clase || 'escritorio', [k, c] = armarSwitch(cl, p.bocas), L = [[k, {}, lugar()]]; if (cl === 'din' || cl === 'exterior') { L.tope = 0.2; return mont === 'techo' ? corre(L, cl === 'din' ? -0.095 : -0.242, 0) : enPoste(p, mont) ? corre(L, 0, CANO + 0.02) : L; }
  return apoyado(L, p, mont, { w: c.w, d: c.d, abajo: c.h / 2, atras: c.z - c.d, cable: c.cable }); }
export const routerDe = (p, mont) => apoyado([['router', {}, lugar()]], p, mont, { w: 0.36, d: 0.22, abajo: 0.024, atras: -0.11 });
export const nvrDe = (p, mont) => apoyado([['nvr', {}, lugar()]], p, mont, { w: 0.38, d: 0.32, abajo: 0.034, atras: -0.16 });
export const upsDe = () => Object.assign([['ups', {}, lugar()]], { tope: -0.05 });
export function proveedorDe(p, mont) { const t = p.tipo || 'ont'; if (t === 'radio' || t === 'sat') return Object.assign([[t === 'sat' ? 'satelital' : 'radio', {}, lugar()]], { tope: -0.05 });
  if (t === 'mesh' || t === 'lte') return apoyado([[t, {}, lugar()]], p, mont, { w: 0.112, d: 0.112, abajo: 0.11, atras: t === 'lte' ? -0.049 : -0.056, cable: 0.05 });
  if (posado(p)) return apoyado([['ont', {}, lugar()], ['ont-pie', {}, lugar()]], p, mont, { w: 0.2, d: 0.08, abajo: 0.11, atras: 0 });
  const L = [['ont', {}, lugar(0, 0, -0.016)], ['ont-cables', {}, lugar(0, 0, -0.016)]]; if (mont === 'techo') corre(L, -0.27, 0); else if (enPoste(p, mont)) corre(L, 0, CANO + 0.02); L.tope = 0.1; return L; }

// ---------- rack sin documentar ----------
// La cáscara se estira a la medida de la pieza; adentro van equipos creíbles, a su tamaño y en sus U: siempre los mismos para el mismo alto, así todos los racks iguales comparten el dibujo
const U = 0.04445, RU = { p: ['ru-patch', 1], o: ['ru-orden', 1], w: ['ru-switch', 1], n: ['ru-nvr', 2], u: ['ru-ups', 2], b: ['ru-bandeja', 2], e: ['ru-pdu', 1], c: ['ru-ciego', 1], ' ': [null, 1] };
function adentro(n) { const D = [], E = []; let a = 0, b = n; const va = (k, y) => { D.push(k); E.push([0, 0, -y * U, 0]); };
  for (const q of n > 26 ? 'uu n' : n > 13 ? 'u' : '') { const [k, h] = RU[q]; b -= h; if (k) va(k, b + h / 2); }
  for (const q of n > 26 ? ['pow', 'pow', 'c', 'pow', ' ', 'e', 'b', ' ', 'n', 'c'] : n > 13 ? ['pow', 'pow', 'c', 'b', 'e', 'n'] : n > 7 ? ['pow', 'c', 'b', 'e', 'n'] : ['pow', 'e', 'c']) { const H = [...q].reduce((s, k) => s + RU[k][1], 0); if (a + H > b) continue; if (q === 'pow') va('ru-latigos', a + 0.5); for (const k of q) { if (RU[k][0]) va(RU[k][0], a + RU[k][1] / 2); a += RU[k][1]; } }
  return D.length ? compuesto('rack-int|' + n, D, E) : null; }
export function rackDe({ a, f, b, h, c }) { const [k, H, F, arriba, abajo, z] = { pared: ['rack-pared', 0.5, 0.45, 0.022, 0.02, f / 2 - 0.0795 * f / 0.45], abierto: ['rack-abierto', 2, 0.5, 0.05, 0.1, 0.0405] }[c] || ['rack-piso', 2, 0.8, 0.04, 0.1, f / 2 - 0.0845 * f / 0.8], ky = h / H, n = Math.floor((h - (arriba + abajo) * ky) / U), ad = n > 2 && adentro(n);
  return [[k, {}, lugar(0, b, 0, a / 0.6, f / F, ky)], ...(ad ? [[ad, {}, lugar(0, b + h - arriba * ky, z, a / 0.6)]] : [])]; }

// ---------- barrera ----------
// el gabinete en el origen (el brazo sale hacia +x, a 0,95 m) y el brazo de largo L contado desde x0, en tramos de unos 80 cm. Devuelve el brazo, que gira en z sobre su eje
export function barreraAuto(g, L, color, x0, ctx) { const os = document.documentElement.dataset.tema === 'oscuro', o = new THREE.Group(), fin = x0 - 0.06 + L, a = 0.16, n = Math.max(1, Math.round((fin - a) / 0.8)), t = (fin - a) / n; o.position.set(0.06, 0.95, 0.19); o.userData.sube = L; g.add(o);
  armar(o, [[compuesto('brazo|' + fin.toFixed(2), ['bar-cola', ...Array(n).fill('bar-tramo'), 'bar-punta'], [undefined, ...Array.from({ length: n }, (_, i) => [0, a + i * t, 0, 0, t / 0.8]), [0, fin, 0, 0]]), {}]], [0.1, 0.1, 0.1], ctx); armar(g, [['bar-gabinete', { a: color, luces: os }]], [0.36, 1.05, 0.32], ctx); return o; }

// ---------- cableado y energía ----------
// la plaqueta de red: su tapa, una boca por jack y, donde sobra un lugar, un módulo ciego
export function plaqueta(n) { const c = n <= 2 ? n : n <= 4 ? 2 : 3, f = Math.min(4, Math.ceil(n / c)), h = 0.07 + f * 0.03, m = Math.min(n, c * f), D = ['toma-base-' + c + f], E = [undefined]; for (let i = 0; i < c * f; i++) { D.push(i < m ? 'toma-boca' : 'toma-ciega'); E.push([0, (i % c - (c - 1) / 2) * 0.03, h / 2 - 0.05 - Math.floor(i / c) * 0.03, 0]); } return compuesto('toma|' + m, D, E); }
// cajas de paso y registros: cada tipo a la medida y del color que tenga la pieza. D: [tipo, nombre, ancho, alto, fondo, color]
export function cajaDe(p, D) { const w = +p.ancho || D[2], h = +p.alto || D[3], e = +p.fondo || D[4], y = +(p.y ?? 2.4), a = p.color || D[5], techo = p.donde === 'techo';
  if (D[0] === 'registro') return [['caja-registro', { a }, lugar(0, 0, 0, w / 0.4, w / 0.4)]]; if (D[0] === 'octogonal') return [['caja-octogonal', { a }, lugar(0, y, 0, w / 0.1, w / 0.1, e / 0.05)]];
  const m = lugar(0, 0, 0, w / D[2], e / D[4], h / D[3]); return [['caja-' + D[0], { a }, (techo ? new THREE.Matrix4().makeRotationX(Math.PI / 2) : new THREE.Matrix4()).setPosition(0, y, 0).multiply(m)]]; }
// lo eléctrico que va contra una pared: medidores, tablero y toma industrial (los caños los pone detalles.js). null: no es de acá
export function electrico(p, D) { const y = +(p.y ?? D.y); if (p.tipo === 'medidor') { const n = Math.max(1, Math.min(12, +(p.cant || D.n1) | 0)); return Array.from({ length: n }, (_, i) => ['medidor', { a: '#3ddc84', luces: true }, lugar((i + 0.5 - n / 2) * 0.27, y, 0)]); }
  if (p.tipo === 'tablero') return [['tablero-pared', { a: p.color || D.color }, lugar(0, y, 0, +(p.ancho || D.ancho) / 0.5, 1, +(p.alto || D.alto) / 0.7)]]; return p.tipo === 'tomaind' ? [['toma-cee', {}, lugar(0, y, 0)]] : null; }
