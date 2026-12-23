// Motor común (beta) · cercos de alambre, guardarraíl y barrera automática (23/12).
// El tejido es un dibujo con transparencia que se promedia solo: de cerca se ve cada alambre, de lejos un velo parejo que no titila.
import { THREE } from './nucleo.js?v=49';
const oscuro = () => document.documentElement.dataset.tema === 'oscuro', TX = new Map(), MT = new Map(), sombra = (m, c = true) => { m.castShadow = c; m.receiveShadow = true; return m; };
const lienzo = (w, h, f, color) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
const una = (k, f) => TX.get(k) || TX.set(k, f()).get(k), pinta = (c, o = {}) => { const k = c + JSON.stringify(o); return MT.get(k) || MT.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o })).get(k); };

// ---------- texturas ----------
const PASO = 0.2, N = 256;   // cuatro rombos de 5 cm por baldosa
const rombos = (x, w, c, d = 0) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let i = -5; i <= 9; i++) { const a = i * N / 4 + d; x.moveTo(a - N / 4, -N / 4 + d); x.lineTo(a + N * 1.25, N * 1.25 + d); x.moveTo(a - N / 4, N * 1.25 + d); x.lineTo(a + N * 1.25, -N / 4 + d); } x.stroke(); };
const mTejido = c => { const k = 'tejido' + c; if (MT.has(k)) return MT.get(k);
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.35, transparent: true, depthWrite: false, forceSinglePass: true, side: THREE.DoubleSide,
    map: una('tm', () => lienzo(N, N, x => { x.fillStyle = '#8d8d8d'; x.fillRect(0, 0, N, N); rombos(x, 6, '#6a6a6a'); rombos(x, 2.6, '#ffffff', -0.8); }, true)), alphaMap: una('ta', () => lienzo(N, N, x => { x.fillStyle = '#000'; x.fillRect(0, 0, N, N); rombos(x, 4.6, '#fff'); })) }); m.userData.junta = true; MT.set(k, m); return m; };
// hilos sueltos: liso (tensor) y de púa, pintados en una cinta finita
const mHilo = pua => { const k = 'hilo' + pua; if (MT.has(k)) return MT.get(k);
  const m = new THREE.MeshStandardMaterial({ color: '#a7aeb3', roughness: 0.5, metalness: 0.35, transparent: true, depthWrite: false, forceSinglePass: true, side: THREE.DoubleSide, alphaMap: una('h' + pua, () => lienzo(128, 64, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 128, 64); x.strokeStyle = '#fff'; x.lineWidth = pua ? 5 : 7; x.beginPath(); x.moveTo(0, 32); x.lineTo(128, 32); x.stroke();
    if (pua) { x.lineWidth = 4; x.beginPath(); for (const [a, b, c, d] of [[56, 8, 72, 56], [72, 10, 56, 54], [60, 26, 68, 38]]) { x.moveTo(a, b); x.lineTo(c, d); } x.stroke(); } })) }); m.userData.junta = true; MT.set(k, m); return m; };

// ---------- formas ----------
// prisma de 1 × 1 × 1 con los cantos matados, parado en y = 0: postes y brazos
const PRISMA = (() => { const c = 0.12, a = 0.5, g = new THREE.ExtrudeGeometry(new THREE.Shape([[-a + c, -a], [a - c, -a], [a, -a + c], [a, a - c], [a - c, a], [-a + c, a], [-a, a - c], [-a, -a + c]].map(q => new THREE.Vector2(...q))), { depth: 1, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; })();
const CANO = new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0), GORRO = new THREE.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0), _c = new THREE.Color(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
// muchas iguales en un dibujo: [x, y, z, giro, ancho, alto, fondo, inclinación hacia afuera, tono]
function tanda(g, geo, m, L, s = true) { if (!L.length) return; const k = new THREE.InstancedMesh(geo, m, L.length); L.forEach((t, i) => { _q.setFromEuler(_e.set(0, t[3] || 0, t[7] || 0)); k.setMatrixAt(i, _m.compose(_v.set(t[0], t[1], t[2]), _q, _s.set(t[4], t[5], t[6]))); if (t[8]) k.setColorAt(i, _c.setScalar(t[8])); }); k.computeBoundingSphere(); g.add(sombra(k, s)); return k; }
// caños de punta a punta
function canos(g, m, L) { const k = new THREE.InstancedMesh(CANO, m, L.length); L.forEach(([a, b, d], i) => { _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = _d.length() || 0.001; _q.setFromUnitVectors(ARRIBA, _d.divideScalar(l)); k.setMatrixAt(i, _m.compose(_v.set(...a), _q, _s.set(d, l, d))); }); k.computeBoundingSphere(); g.add(sombra(k)); }
// la línea corrida d metros hacia la derecha, con las esquinas en inglete
export function correr(P, d) { return P.map((q, i) => { const u = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; }, a = i ? u(P[i - 1], q) : null, b = i < P.length - 1 ? u(q, P[i + 1]) : null, n = a && b ? [a[0] + b[0], a[1] + b[1]] : a || b || [0, 0], k = a && b ? Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]) : 1; return [q[0] + n[0] * d / k, q[1] + n[1] * d / k]; }); }
// superficie parada a lo largo de la línea, con la textura medida en metros; perfil: [alto, corrido] de abajo a arriba
function cinta(P, perfil, mu, mv, y0 = 0) { const L = perfil.map(([, d]) => d ? correr(P, d) : P), v = [], uv = [], ix = [], n = perfil.length; let s = 0;
  for (let i = 0; i < P.length; i++) { if (i) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); perfil.forEach(([y], j) => { v.push(L[j][i][0], y0 + y, L[j][i][1]); uv.push(s / mu, y / mv); }); if (i) for (let j = 1; j < n; j++) { const a = (i - 1) * n + j - 1, b = i * n + j - 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
const hilo = (g, P, y, d = 0, pua = false) => { const a = pua ? 0.06 : 0.026, k = new THREE.Mesh(cinta(d ? correr(P, d) : P, [[0, 0], [a, 0]], pua ? 0.12 : 1, a, y - a / 2), mHilo(pua)); k.raycast = () => {}; g.add(k); };

// ---------- tejido con postes ----------
// P: la línea; Q: dónde van los postes [x, z, dirección]; lado: hacia dónde miran los brazos (1 o −1)
export function tejido(g, P, Q, h, { hormigon = true, pua = false, color = '', lado = 1 } = {}) { const hm = pua ? h - 0.36 : h - 0.03, col = color || '#aeb6bb', az = (x, z) => 0.93 + 0.12 * Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758.5 % 1);
  if (hormigon) { const m = pinta('#b7b7b1', { roughness: 0.95 }); tanda(g, PRISMA, m, Q.map(([x, z, d]) => [x, 0, z, d, 0.13, pua ? hm + 0.02 : h, 0.13, 0, az(x, z)])); if (pua) tanda(g, PRISMA, m, Q.map(([x, z, d]) => [x, hm - 0.03, z, d, 0.09, 0.52, 0.11, lado * Math.PI / 4, az(x, z)])); }
  else { const m = pinta(col, { roughness: 0.42, metalness: 0.5 }); tanda(g, CANO, m, Q.map(([x, z]) => [x, 0, z, 0, 0.06, hm + 0.02, 0.06])); tanda(g, GORRO, m, Q.map(([x, z]) => [x, hm + 0.02, z, 0, 0.07, 0.05, 0.07]), false); if (pua) canos(g, m, Q.map(([x, z, d]) => [[x, hm, z], [x - Math.cos(d) * 0.36 * lado, h, z + Math.sin(d) * 0.36 * lado], 0.035])); canos(g, m, P.slice(1).map((q, i) => [[P[i][0], hm, P[i][1]], [q[0], hm, q[1]], 0.042])); }
  g.add(sombra(new THREE.Mesh(cinta(P, [[0, 0], [hm - 0.05, 0]], PASO, PASO, 0.05), mTejido(col)), false));
  for (const y of [0.09, hm * 0.5, hm - 0.04]) hilo(g, P, y);
  if (pua) for (const f of [0.36, 0.68, 0.97]) hilo(g, P, hm + 0.36 * f, 0.36 * f * lado, true); }

// guardarraíl: la chapa de doble onda, con su separador y sus postes
const ONDA = [[0, 0], [0.03, 0.052], [0.085, 0.075], [0.12, 0.012], [0.155, 0], [0.19, 0.012], [0.225, 0.075], [0.28, 0.052], [0.31, 0]];
export function guardarrail(g, P, Q) { const m = pinta('#b9c0c5', { roughness: 0.38, metalness: 0.7, side: THREE.DoubleSide }); g.add(sombra(new THREE.Mesh(cinta(P, ONDA.map(([y, d]) => [y, d + 0.06]), 1, 1, 0.44), m))); tanda(g, PRISMA, pinta('#9aa2a8', { roughness: 0.5, metalness: 0.55 }), Q.map(([x, z, d]) => [x, 0, z, d, 0.1, 0.72, 0.14])); }

// ---------- barrera automática ----------
const redondo = (w, d, r) => { const s = new THREE.Shape(), a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };
const alza = (s, h, b = 0) => new THREE.ExtrudeGeometry(s, { depth: h - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 5 }).rotateX(-Math.PI / 2).translate(0, b, 0);
let GAB = null;
// gabinete en el origen (el brazo sale hacia +x, a 0,95 m) y brazo de largo L contado desde x0. Devuelve el brazo, que gira en z sobre su eje
export function barreraAuto(g, L, color, x0 = 0.2) { GAB = GAB || { cuerpo: alza(redondo(0.36, 0.32, 0.05), 1.0, 0.012), tapa: alza(redondo(0.38, 0.34, 0.055), 0.05, 0.012), pie: alza(redondo(0.42, 0.38, 0.04), 0.03, 0.006), brazo: alza(redondo(1, 1, 0.3), 1), eje: new THREE.CylinderGeometry(0.095, 0.095, 0.05, 24).rotateX(Math.PI / 2), luz: new THREE.SphereGeometry(0.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2) };
  const os = oscuro(), pon = (en, geo, m, x, y, z, sx = 1, sy = 1, sz = 1, s = true) => { const k = sombra(new THREE.Mesh(geo, m), s); k.position.set(x, y, z); k.scale.set(sx, sy, sz); en.add(k); return k; }, cu = pinta(color, { roughness: 0.38, metalness: 0.15 }), ne = pinta('#24272b', { roughness: 0.55, metalness: 0.2 }), ac = pinta('#c3c8cc', { roughness: 0.35, metalness: 0.75 });
  pon(g, GAB.pie, ac, 0, 0, 0); pon(g, GAB.cuerpo, cu, 0, 0.03, 0); pon(g, GAB.tapa, ne, 0, 1.03, 0);
  // la puerta de servicio, su cerradura y las rejillas, en la cara de atrás; la baliza arriba
  for (const [x, y, w, h] of [[0, 0.12, 0.27, 0.004], [0, 0.9, 0.27, 0.004], [-0.135, 0.51, 0.004, 0.78], [0.135, 0.51, 0.004, 0.78], ...[0, 1, 2, 3].map(i => [0, 0.74 + i * 0.03, 0.16, 0.009])]) pon(g, PRISMA, ne, x, y - h / 2 + 0.03, -0.1605, w, h, 0.004, false); pon(g, GAB.eje, ac, 0.1, 0.5, -0.158, 0.13, 0.13, 0.4, false);
  pon(g, GAB.luz, pinta('#f59e0b', { roughness: 0.25, emissive: '#ff9d0a', emissiveIntensity: os ? 2.2 : 0.35 }), -0.08, 1.08, 0);
  // el brazo: perfil redondeado blanco, bandas rojas reflectivas y goma abajo
  const o = new THREE.Group(); o.position.set(0.06, 0.95, 0.19); g.add(o); pon(o, GAB.eje, ne, 0, 0, 0); pon(o, GAB.eje, ac, 0, 0, 0.012, 0.35, 0.35, 0.8, false);
  const tra = (a, b, h, f, y, m, s) => { const k = pon(o, GAB.brazo, m, a, y, 0, h, b - a, f, s); k.rotation.z = -Math.PI / 2; return k; }, ini = x0 - 0.06, fin = ini + L; tra(-0.14, fin, 0.088, 0.042, 0, pinta('#f3f4f2', { roughness: 0.35, metalness: 0.1 })); tra(-0.02, fin - 0.01, 0.02, 0.026, -0.052, ne, false);
  for (let x = ini + 0.3; x < fin - 0.12; x += 0.8) tra(x, Math.min(fin - 0.02, x + 0.4), 0.0895, 0.0435, 0, pinta('#c81e28', { roughness: 0.3, emissive: '#c81e28', emissiveIntensity: os ? 0.35 : 0 }), false); tra(fin - 0.004, fin + 0.012, 0.094, 0.05, 0, ne, false); return o; }
