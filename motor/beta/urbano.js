// Motor común (beta) · lo del barrio (23/12): la cancha de fútbol y la parada de ómnibus.
//   cancha  césped cortado en franjas y pelado donde más se juega, las líneas del reglamento y los arcos con su red. Una de 11, una de 7 o una de 5 llevan cada una sus
//           medidas: sale sola del largo.
//   parada  refugio de caño y vidrio con su banco, la chapa con caída al frente, la columna con el cartel y un papelero.
// Las líneas van en una sola malla por color (detalles.js, Pinta) y lo demás es liso: los lotes juntan todo.
import * as THREE from 'three';
import { suelo3d } from './suelos.js?v=42';
import { Pinta } from './detalles.js?v=54';
import { liso, caja, tubo, tabla, madera } from './aberturas.js?v=46';
import { oscuro, alHora } from './escena.js?v=1';

const PI = Math.PI, BLANCO = '#eef0ea', TX = new Map(), tex = (k, w, h, f, o = {}) => { if (TX.has(k)) return TX.get(k); const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = o.color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; if (o.repite) t.wrapS = t.wrapT = THREE.RepeatWrapping; TX.set(k, t); return t; };
const plano = (g, P, m) => { const [a, b, c, d] = P, l = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), u = l(a, b), v = l(a, d), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); const k = new THREE.Mesh(q, m); k.userData.noChoca = true; g.add(k); return k; };   // cuatro esquinas, con la textura medida en metros

// ---------- la cancha ----------
// medidas según el largo: área grande y chica [hondo, ancho], punto del penal, radio del círculo y arco [ancho, alto]
const MEDIDAS = L => L >= 85 ? { area: [16.5, 40.32], chica: [5.5, 18.32], penal: 11, radio: 9.15, arco: [7.32, 2.44], hondo: 1.8 } : L >= 48 ? { area: [12, 26], chica: [4.5, 13], penal: 9, radio: 6, arco: [6, 2.1], hondo: 1.5 } : { redonda: 6, penal: 6, radio: 3, arco: [3, 2], hondo: 1 };
// la red: cuadros de 12 cm; de lejos se promedia sola en un velo parejo, no titila
let RED = null; const red = () => RED || (RED = new THREE.MeshStandardMaterial({ color: '#f4f6f4', roughness: 0.9, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, alphaMap: tex('red', 64, 64, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 5); x.fillRect(0, 0, 5, 64); }, { repite: true }) }), RED.alphaMap.repeat.set(1 / 0.12, 1 / 0.12), RED.userData.junta = true, RED);
// tierra a la vista: una mancha que se deshace en el borde
let PELADO = null; const pelado = () => PELADO || (PELADO = new THREE.MeshStandardMaterial({ color: '#8b8461', roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -7, alphaMap: tex('pelado', 256, 256, (x, w) => { let s = 41; const R = () => (s = s * 16807 % 2147483647) / 2147483647; x.fillStyle = '#000'; x.fillRect(0, 0, w, w);
  for (let i = 0; i < 1500; i++) { const a = R() * 2 * PI, d = Math.pow(R(), 0.62) * w * 0.47, t = (1 - d / (w * 0.5)) * 20 + 2; x.fillStyle = `rgba(255,255,255,${0.05 + 0.13 * (1 - d / (w * 0.5))})`; x.beginPath(); x.arc(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, t * (0.4 + R()), 0, 7); x.fill(); } }) }), PELADO.userData.junta = true, PELADO);
export const PISOS_CANCHA = [['', 'Césped natural'], ['sintetico', 'Césped sintético']];
export function cancha(p) { const g = new THREE.Group(), w = (+p.ancho || 105) / 2, d = (+p.fondo || 68) / 2, M = MEDIDAS(w * 2), sin = p.piso === 'sintetico', P = new Pinta(), m = 2.5, a = w >= 24 ? 0.12 : 0.08, po = { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -3 };
  // el piso: franjas de unos cinco metros y medio, cada una peinada para su lado
  const n = Math.max(4, Math.round((w * 2) / 11) * 2), T = sin ? ['#3f6b3b', '#4a7745'] : ['#586e3d', '#627744'], paño = (x0, x1, c) => { const k = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, d * 2 + m * 2).rotateX(-PI / 2), suelo3d('pasto', { ...po, tinte: c })); k.position.set((x0 + x1) / 2, 0.03, 0); k.receiveShadow = true; k.userData.noChoca = true; g.add(k); };
  for (let i = 0; i < n; i++) paño(i ? -w + 2 * w * i / n : -w - m, i < n - 1 ? -w + 2 * w * (i + 1) / n : w + m, T[i % 2]);
  // las líneas
  const recta = (x0, z0, x1, z1) => { const X = [Math.min(x0, x1) - a / 2, Math.max(x0, x1) + a / 2], Z = [Math.min(z0, z1) - a / 2, Math.max(z0, z1) + a / 2]; P.cuad([[X[0], Z[0]], [X[1], Z[0]], [X[1], Z[1]], [X[0], Z[1]]], BLANCO); }, caja4 = (x0, z0, x1, z1) => { recta(x0, z0, x1, z0); recta(x0, z1, x1, z1); recta(x0, z0, x0, z1); recta(x1, z0, x1, z1); };
  const arco = (x, z, r, a0, a1) => { const k = Math.max(3, Math.ceil(Math.abs(a1 - a0) * Math.max(r, 1) * 1.6)), en = (t, q) => [x + Math.cos(t) * q, z + Math.sin(t) * q]; for (let i = 0; i < k; i++) { const s = a0 + (a1 - a0) * i / k, e = a0 + (a1 - a0) * (i + 1) / k; P.cuad([en(s, r - a / 2), en(e, r - a / 2), en(e, r + a / 2), en(s, r + a / 2)], BLANCO); } }, punto = (x, z) => { const r = a * 0.95, Q = Array.from({ length: 12 }, (_, i) => [x + Math.cos(i * PI / 6) * r, z + Math.sin(i * PI / 6) * r]); for (let i = 1; i < 11; i += 2) P.cuad([Q[0], Q[i], Q[i + 1], Q[Math.min(11, i + 2)]], BLANCO); };
  caja4(-w, -d, w, d); recta(0, -d, 0, d); arco(0, 0, Math.min(M.radio, d * 0.8), 0, 2 * PI); punto(0, 0);
  for (const s of [-1, 1]) { const x = q => s * (w - q), cabe = q => Math.min(q / 2, d - 1.5);
    if (M.redonda) { const r = Math.min(M.redonda, d - 1.5 - M.arco[1] / 2), z = M.arco[0] / 2; arco(s * w, z, r, s > 0 ? PI / 2 : PI / 2, s > 0 ? PI : 0); arco(s * w, -z, r, s > 0 ? PI : 0, s > 0 ? PI * 1.5 : -PI / 2); recta(x(r), -z, x(r), z); }
    else { for (const [h, an] of [M.area, M.chica]) { const z = cabe(an); recta(x(0), -z, x(h), -z); recta(x(0), z, x(h), z); recta(x(h), -z, x(h), z); } const c = Math.acos((M.area[0] - M.penal) / M.radio); arco(x(M.penal), 0, M.radio, s > 0 ? PI - c : -c, s > 0 ? PI + c : c); for (const z of [-1, 1]) arco(s * w, z * d, 1, z > 0 ? (s > 0 ? PI : -PI / 2) : (s > 0 ? PI / 2 : 0), z > 0 ? (s > 0 ? PI * 1.5 : 0) : (s > 0 ? PI : PI / 2)); }
    punto(x(M.penal), 0); }
  P.a(g);
  // gastada: frente a los arcos, en el medio y por donde corren los de las puntas. El sintético no se pela
  if (!sin) for (const [x, z, a1, b1, r] of [[-w + 3, 0, 4.6, M.arco[0] * 0.95, 0.2], [w - 3, 0, 4.6, M.arco[0] * 0.95, -0.3], [0, 0, 5.5, 4.4, 0.5], [-w + M.penal, 0.4, 2.2, 1.9, 1], [w - M.penal, -0.3, 2.1, 1.8, 2]]) { const e = Math.min(1, w / 40), k = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), pelado()); k.scale.set(a1 * e, 1, b1 * e); k.rotation.y = r; k.position.set(x, 0.045, z); k.receiveShadow = true; k.renderOrder = 1; k.userData.noChoca = true; g.add(k); }
  // los arcos
  const cano = liso('#f1f3f1', 'pintura'), gris = liso('#c3c9cc', 'acero'), [an, al] = M.arco, h = M.hondo, r = 0.055, z = an / 2 + r;
  for (const s of [-1, 1]) { const X = s * (w + r - a / 2), F = X + s * h, C = X + s * h * 0.42, pal = [];
    for (const q of [-z, z]) { pal.push(tubo(g, [X, 0, q], [X, al + r, q], r, cano)); tubo(g, [X, al + r, q], [C, al + r, q], 0.022, gris); tubo(g, [C, al + r, q], [F, 0.03, q], 0.022, gris); tubo(g, [X, 0.03, q], [F, 0.03, q], 0.022, gris); plano(g, [[X, 0, q], [F, 0, q], [C, al, q], [X, al, q]], red()); }
    pal.push(tubo(g, [X, al + r, -z - r], [X, al + r, z + r], r, cano)); for (const k of pal) k.userData.noChoca = false; tubo(g, [F, 0.03, -z], [F, 0.03, z], 0.022, gris); tubo(g, [C, al + r, -z], [C, al + r, z], 0.022, gris); plano(g, [[F, 0, -z], [F, 0, z], [C, al + r, z], [C, al + r, -z]], red()); plano(g, [[C, al + r, -z], [C, al + r, z], [X, al + r, z], [X, al + r, -z]], red()); }
  if (M.area && w >= 42) for (const [x, q] of [[-w, -d], [w, -d], [-w, d], [w, d]]) { tubo(g, [x, 0, q], [x, 1.5, q], 0.017, liso('#f0d23c')); plano(g, [[x, 1.14, q], [x + 0.42, 1.16, q + 0.08], [x + 0.4, 1.46, q + 0.06], [x, 1.49, q]], liso('#c8342c', 'mate', { side: THREE.DoubleSide })); }
  return g; }

// ---------- la parada de ómnibus ----------
// el cartel: la señal azul con el ómnibus y, si se lo escriben, el nombre de la parada
const cartel = t => new THREE.MeshStandardMaterial({ roughness: 0.4, map: tex('parada' + t, 256, 340, (x, W, H) => { x.fillStyle = '#1d4f91'; x.fillRect(0, 0, W, H); x.strokeStyle = '#fff'; x.lineWidth = 9; x.strokeRect(9, 9, W - 18, H - 18); x.fillStyle = '#fff'; const R = (a, b, c, d, r) => { x.beginPath(); x.roundRect(a, b, c, d, r); x.fill(); }; R(58, 56, 140, 128, 18); R(74, 176, 26, 30, 6); R(156, 176, 26, 30, 6); x.fillStyle = '#1d4f91'; R(72, 84, 112, 52, 8); R(100, 66, 56, 9, 4); for (const q of [82, 158]) { x.beginPath(); x.arc(q + 8, 160, 9, 0, 7); x.fill(); }
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; const s = t || 'Parada'; let f = 44; do x.font = `700 ${f}px "Instrument Sans", system-ui, sans-serif`; while (x.measureText(s).width > W - 44 && (f -= 2) > 14); x.fillText(s, W / 2, 262); }, { color: true }) });
// el panel del costado: el recorrido dibujado, con sus paradas
let RECO = null; const recorrido = () => { if (RECO) return RECO; const t = tex('recorrido', 128, 256, (x, W, H) => { x.fillStyle = '#f4f6f5'; x.fillRect(0, 0, W, H); x.fillStyle = '#1d4f91'; x.fillRect(0, 0, W, 34); x.fillStyle = '#fff'; x.fillRect(12, 13, 62, 8); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#d5dcda'; x.lineWidth = 5; for (const q of [[0, 80, 128, 62], [0, 150, 128, 172], [38, 40, 24, 256], [96, 40, 104, 256]]) { x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(q[2], q[3]); x.stroke(); }
  const P = [[28, 232], [28, 178], [54, 152], [54, 104], [92, 78], [92, 50]]; x.strokeStyle = '#e07a1f'; x.lineWidth = 8; x.beginPath(); P.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); for (const q of P) { x.fillStyle = '#fff'; x.strokeStyle = '#1b2229'; x.lineWidth = 3; x.beginPath(); x.arc(q[0], q[1], 6, 0, 7); x.fill(); x.stroke(); } }, { color: true }); RECO = new THREE.MeshStandardMaterial({ roughness: 0.35, map: t, emissiveMap: t, emissive: '#ffffff' }); alHora(n => { RECO.emissiveIntensity = n ? 1.1 : 0.05; }); return RECO; };
export function parada(p) { const g = new THREE.Group(), W = (+p.ancho || 4) / 2, F = 0.72, H = 2.35, acero = liso('#4a5157', 'aluminio'), chapa = liso(p.color || '#2F5DA8'), vid = liso('#cfe0e6', 'plastico', { transparent: true, opacity: 0.28, roughness: 0.06, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  caja(g, -W - 0.35, 0, -F - 0.35, W + 0.35, 0.12, F + 0.3, liso('#b9bbb7', 'mate'));
  for (const x of [-W + 0.08, -W / 3 * 0.98, W / 3 * 0.98, W - 0.08]) { tubo(g, [x, 0.12, F - 0.06], [x, H, F - 0.06], 0.04, acero).userData.noChoca = false; tubo(g, [x, H - 0.04, F - 0.04], [x, H + 0.17, -F - 0.1], 0.032, acero); }
  // el techo cae hacia atrás: la frente es de color y abajo lleva una línea de luz
  { const k = caja(g, -W - 0.15, -0.03, -F - 0.28, W + 0.15, 0.03, F + 0.16, liso('#d7dbdd', 'aluminio')); k.position.y = H + 0.12; k.rotation.x = 0.145; caja(g, -W - 0.17, H + 0.12, -F - 0.31, W + 0.17, H + 0.34, -F - 0.25, chapa); caja(g, -W + 0.2, H + 0.13, -F - 0.12, W - 0.2, H + 0.16, -F - 0.04, liso('#ffffff', 'plastico', { emissive: '#fff1da', emissiveIntensity: oscuro() ? 5 : 0.4 })); }
  for (let i = 0; i < 3; i++) { const x0 = -W + 0.08 + i * (2 * W - 0.16) / 3 + 0.05, x1 = x0 + (2 * W - 0.16) / 3 - 0.1; caja(g, x0, 0.42, F - 0.066, x1, H - 0.16, F - 0.054, vid, true); for (const y of [0.42, H - 0.16]) caja(g, x0, y - 0.018, F - 0.08, x1, y + 0.018, F - 0.04, acero); }
  // el costado: vidrio de un lado, del otro el panel con el recorrido, prendido de noche
  caja(g, W - 0.086, 0.42, -F * 0.45, W - 0.074, H - 0.1, F - 0.12, vid, true); caja(g, -W + 0.03, 0.4, -F * 0.62, -W + 0.13, 2.06, F - 0.14, acero, true); caja(g, -W + 0.13, 0.5, -F * 0.62 + 0.08, -W + 0.138, 1.96, F - 0.22, recorrido());
  // el banco: tres listones sobre dos patas
  for (let i = 0; i < 3; i++) tabla(g, -W * 0.52, 0.55, F - 0.56 + i * 0.13, W * 0.72, 0.585, F - 0.45 + i * 0.13, madera('#94683f')); for (const x of [-W * 0.38, W * 0.58]) { caja(g, x - 0.025, 0.12, F - 0.4, x + 0.025, 0.55, F - 0.33, acero, true); caja(g, x - 0.025, 0.52, F - 0.56, x + 0.025, 0.55, F - 0.18, acero); }
  // la columna con el cartel, y el papelero
  tubo(g, [W + 0.95, 0, -F + 0.1], [W + 0.95, 2.9, -F + 0.1], 0.03, acero).userData.noChoca = false; { const c = caja(g, W + 0.98, 2.16, -F + 0.088, W + 1.48, 2.83, -F + 0.112, [chapa, chapa, chapa, chapa, cartel(p.nombre || ''), cartel(p.nombre || '')]); c.castShadow = true; }
  tubo(g, [W + 0.5, 0.42, F - 0.1], [W + 0.5, 0.95, F - 0.1], 0.17, liso('#3b5b4a')).userData.noChoca = false; tubo(g, [W + 0.5, 0, F - 0.1], [W + 0.5, 0.44, F - 0.1], 0.03, acero); tubo(g, [W + 0.5, 0.95, F - 0.1], [W + 0.5, 0.965, F - 0.1], 0.18, acero);
  return g; }
