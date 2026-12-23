// Equipos de red · qué modelos del taller lleva cada uno (servidor/taller3d/afuera/piezas/red.py) y dónde va cada parte. El frente mira a +z, como todos los equipos.
// Un switch es una sola malla hecha de partes: su caja, una boca por cada toma del dato, sus jaulas de fibra y chapa lisa en lo que sobra. Dos switches iguales comparten el dibujo aunque uno esté caído.
import { THREE } from './nucleo.js?v=50';
import { compuesto } from './afuera.js?v=23';
const PASO = 0.014, FILA = 0.013, SFP = 0.0152, PARED = -0.02;   // cada cuánto va una boca, el alto de una fila, el ancho de una jaula de fibra y dónde queda la pared (un equipo se cuelga a 2 cm)
const lugar = (x = 0, y = 0, z = 0, kx = 1, kz = 1, r = 0) => new THREE.Matrix4().makeRotationY(r).setPosition(x, y, z).scale(new THREE.Vector3(kx, 1, kz));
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

// en qué se apoya: arriba de un mueble, el piso de la pieza es el del mueble y el equipo va posado ahí; en una pared, en su ménsula; en un poste, en su bandeja
const posado = p => +p.piso > 0 && (p.y ?? 0) - p.piso < 0.6;
function apoyado(L, p, mont, { w, d, abajo, atras, cable = 0 }) {   // abajo: cuánto baja desde su altura; atras: dónde termina por atrás (z)
  if (posado(p)) { const dy = +p.piso - (p.y ?? 0) + abajo; for (const q of L) q[2].premultiply(lugar(0, dy, 0)); L.aro = Math.max(w, d) * 0.7 + 0.03; }
  else if (mont === 'pared') { const dz = PARED + Math.max(0.012, cable) - atras; for (const q of L) q[2].premultiply(lugar(0, 0, dz)); L.push(['sop-estante', {}, lugar(0, -abajo, PARED, (w + 0.02) / 0.36, (d + cable + 0.02) / 0.24)]); }
  else if (mont === 'poste' && (p.y ?? 0) - (+p.piso || 0) > 0.6) { L.push(['sop-bandeja', {}, lugar(0, -abajo, 0, Math.max(0.6, (w + 0.02) / 0.3), Math.max(0.7, (d + 0.02) / 0.2))]); L.tope = -abajo - 0.03; }
  if (L.tope == null) L.tope = -0.05; return L; }
export function switchDe(p, mont) { const cl = p.clase || 'escritorio', [k, c] = armarSwitch(cl, p.bocas), L = [[k, {}, lugar()]]; if (cl === 'din' || cl === 'exterior') { L.tope = 0.2; return L; }
  return apoyado(L, p, mont, { w: c.w, d: c.d, abajo: c.h / 2, atras: c.z - c.d, cable: c.cable }); }
export const routerDe = (p, mont) => apoyado([['router', {}, lugar()]], p, mont, { w: 0.36, d: 0.22, abajo: 0.024, atras: -0.11 });
export const nvrDe = (p, mont) => apoyado([['nvr', {}, lugar()]], p, mont, { w: 0.38, d: 0.32, abajo: 0.034, atras: -0.16 });
export const upsDe = () => Object.assign([['ups', {}, lugar()]], { tope: -0.05 });
export function proveedorDe(p, mont) { const t = p.tipo || 'ont'; if (t === 'radio' || t === 'sat') return Object.assign([[t === 'sat' ? 'satelital' : 'radio', {}, lugar()]], { tope: -0.05 });
  if (t === 'mesh' || t === 'lte') return apoyado([[t, {}, lugar()]], p, mont, { w: 0.112, d: 0.112, abajo: 0.11, atras: t === 'lte' ? -0.049 : -0.056, cable: 0.05 });
  if (posado(p)) return apoyado([['ont', {}, lugar()], ['ont-pie', {}, lugar()]], p, mont, { w: 0.2, d: 0.08, abajo: 0.11, atras: 0 });
  return Object.assign([['ont', {}, lugar(0, 0, -0.016)], ['ont-cables', {}, lugar(0, 0, -0.016)]], { tope: 0 }); }
