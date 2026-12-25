// Motor común · lo que ocupa lugar: contra qué choca el que camina (recorrer.js) y contra qué frenan los camiones (transito.js).
// Cada pieza aporta cajas en su propio marco (aunque esté girada): una por cada parte que se ve (aplanar() guarda las partes que junta en una malla),
// los cilindros y esferas parados como redondos, y las partes inclinadas (una cinta, una rampa de balanza) en tramos, para que no sean una caja enorme.
// Las piezas con userData.segs (paredes, naves, edificios y todo lo que se arma con el obrador) usan sus tramos macizos y userData.cajasL (volúmenes en su marco).
import { THREE } from './nucleo.js?v=69';

const MI = new THREE.Matrix4(), MR = new THREE.Matrix4(), MX = new THREE.Matrix4(), MQ = new THREE.Matrix4(), BX = new THREE.Box3(), VA = new THREE.Vector3();
const REDONDO = /Cylinder|Sphere|Icosahedron|Dodecahedron|Octahedron|Cone|Capsule/;
function cajasDe(bb, mm, tipo, out) { const e = mm.elements, uy = Math.hypot(e[4], e[5], e[6]) || 1, derecho = Math.abs(e[5] / uy) > 0.995, sx = Math.hypot(e[0], e[1], e[2]), sz = Math.hypot(e[8], e[9], e[10]);
  if (derecho && REDONDO.test(tipo || '') && Math.abs(sx * (bb.max.x - bb.min.x) - sz * (bb.max.z - bb.min.z)) < 0.25 * sx * (bb.max.x - bb.min.x) + 0.01) { BX.copy(bb).applyMatrix4(mm); const c = BX.getCenter(VA);
    out.push({ k: 1, cx: c.x, cz: c.z, rad: (sx * (bb.max.x - bb.min.x) + sz * (bb.max.z - bb.min.z)) / 4, y0: BX.min.y, y1: BX.max.y }); return; }
  const yaw = derecho && Math.abs(e[1] / sx) < 0.005 ? Math.atan2(e[8] / sz, e[0] / sx) : 0,   /* sin dividir por la escala, un caño largo y fino puesto en diagonal parecía derecho y ocupaba todo su rectángulo: no se podía cruzar un puente con baranda */
    recto = derecho && Math.abs(Math.sin(2 * yaw)) < 0.01;
  if (derecho && !recto) { MQ.copy(mm).invert(); const q = MQ.elements; BX.copy(bb).applyMatrix4(mm);   // parada pero girada: caja orientada (la prueba pasa el punto al marco de la parte)
    out.push({ k: 2, a: q[0], b: q[8], c: q[12], d: q[2], f: q[10], g: q[14], x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z, sx, sz, y0: BX.min.y, y1: BX.max.y, bx0: BX.min.x, bx1: BX.max.x, bz0: BX.min.z, bz1: BX.max.z }); return; }
  if (derecho) { BX.copy(bb).applyMatrix4(mm); out.push({ k: 0, x0: BX.min.x, x1: BX.max.x, z0: BX.min.z, z1: BX.max.z, y0: BX.min.y, y1: BX.max.y }); return; }
  // inclinada (una cinta, un cubo parado en un vértice): caja orientada en tres dimensiones; la prueba pasa a su marco unos puntos a la altura del cuerpo
  BX.copy(bb).applyMatrix4(mm); out.push({ k: 3, q: MQ.copy(mm).invert().elements.slice(), bb: bb.clone(), sx, sy: uy, sz, y0: BX.min.y, y1: BX.max.y, bx0: BX.min.x, bx1: BX.max.x, bz0: BX.min.z, bz1: BX.max.z }); }
// ¿el punto (en el marco de la pieza) cae adentro de la caja, con un margen r?
export function enCaja(c, lx, lz, r, ya, yb) { if (c.k === 1) return Math.hypot(lx - c.cx, lz - c.cz) < c.rad + r;
  if (c.k === 3) { if (lx < c.bx0 - r || lx > c.bx1 + r || lz < c.bz0 - r || lz > c.bz1 + r) return false; const q = c.q, B = c.bb, rs = r / Math.min(c.sx, c.sy, c.sz), a = Math.max(ya ?? c.y0, c.y0), b = Math.min(yb ?? c.y1, c.y1);
    for (let y = a; y <= b + 1e-6; y += Math.max(0.05, Math.min(0.3, (b - a) / 4 || 1))) { const px = q[0] * lx + q[4] * y + q[8] * lz + q[12], py = q[1] * lx + q[5] * y + q[9] * lz + q[13], pz = q[2] * lx + q[6] * y + q[10] * lz + q[14];
      if (px > B.min.x - rs && px < B.max.x + rs && py > B.min.y - rs && py < B.max.y + rs && pz > B.min.z - rs && pz < B.max.z + rs) return true; } return false; }
  if (c.k === 2) { if (lx < c.bx0 - r || lx > c.bx1 + r || lz < c.bz0 - r || lz > c.bz1 + r) return false; const px = c.a * lx + c.b * lz + c.c, pz = c.d * lx + c.f * lz + c.g; return px > c.x0 - r / c.sx && px < c.x1 + r / c.sx && pz > c.z0 - r / c.sz && pz < c.z1 + r / c.sz; }
  return lx > c.x0 - r && lx < c.x1 + r && lz > c.z0 - r && lz < c.z1 + r; }
// marco de la pieza: x, z del mundo → x, z de la pieza (solo gira en y)
function marco(g) { g.updateMatrixWorld(true); const e = MI.copy(g.matrixWorld).invert().elements; return { g, a: e[0], b: e[8], c: e[12], d: e[2], f: e[10], h: e[14], oy: g.matrixWorld.elements[13] }; }
export const enMarco = (P, x, z) => [P.a * x + P.b * z + P.c, P.d * x + P.f * z + P.h];
// cuánto falta de un punto a un tramo [x0, z0, x1, z1, grosor, y0, y1, …]
export const aTramo = (x, z, s) => { const ax = s[2] - s[0], az = s[3] - s[1], l2 = ax * ax + az * az, t = l2 ? Math.max(0, Math.min(1, ((x - s[0]) * ax + (z - s[1]) * az) / l2)) : 0; return Math.hypot(x - s[0] - ax * t, z - s[1] - az * t); };
// el rectángulo que ocupa una caja en el lugar, con sus alturas
export function enMundo(P, c) { const xs = [], zs = []; if (c.k === 1) for (const [dx, dz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) { xs.push(c.cx + dx * c.rad); zs.push(c.cz + dz * c.rad); } else { const [x0, x1, z0, z1] = c.k >= 2 ? [c.bx0, c.bx1, c.bz0, c.bz1] : [c.x0, c.x1, c.z0, c.z1]; for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { xs.push(x); zs.push(z); } }
  const M = P.g.matrixWorld.elements, wx = xs.map((x, i) => M[0] * x + M[8] * zs[i] + M[12]), wz = xs.map((x, i) => M[2] * x + M[10] * zs[i] + M[14]); return { x0: Math.min(...wx), x1: Math.max(...wx), z0: Math.min(...wz), z1: Math.max(...wz), y0: c.y0 + P.oy, y1: c.y1 + P.oy }; }
const visto = (m, g) => { for (let a = m; a && a !== g; a = a.parent) if (!a.visible) return false; return true; };
// lo macizo de una pieza: { P: su marco, cajas, segs }. area: las que son una superficie (un recinto, una losa) no aportan cajas; bajo: de esa altura para abajo se pasa por arriba
export function solidos(g, { area = false, bajo = 0.35 } = {}) { const U = g.userData, P = marco(g), cajas = (U.cajasL || []).map(c => ({ k: 0, x0: c[0], z0: c[1], x1: c[2], z1: c[3], y0: c[4], y1: c[5] })), segs = !U.segs ? null : !U.interiorMalla || U.interiorMalla.visible ? U.segs : U.segs.filter(q => q[8] !== 'int');
  if (!U.mallas && (segs || area)) return { P, cajas, segs }; const out = []; MR.copy(g.matrixWorld).invert();
  g.traverse(m => { if (!m.isMesh || m.userData.campo || m.userData.noChoca || (U.mallas && !m.userData.choca) || !visto(m, g)) return; MX.multiplyMatrices(MR, m.matrixWorld);
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    if (m.userData.partes) { for (const q of m.userData.partes) cajasDe(q.bb, MQ.multiplyMatrices(MX, q.mm).clone(), q.tipo, out); return; }
    if (m.isInstancedMesh) { const X = new THREE.Matrix4(), Y = new THREE.Matrix4(), n0 = out.length; for (let i = 0; i < Math.min(m.count, 4000); i++) { m.getMatrixAt(i, X); cajasDe(m.geometry.boundingBox, Y.multiplyMatrices(MX, X), m.geometry.type, out); }
      if (m.userData.follaje) for (let i = n0; i < out.length; i++) if (out[i].y0 > 1) out[i].y1 = -1; return; }
    cajasDe(m.geometry.boundingBox, MX.clone(), m.geometry.type, out); });
  for (const c of out) { const lx = c.k === 1 ? 2 * c.rad : c.k >= 2 ? c.bx1 - c.bx0 : c.x1 - c.x0, lz = c.k === 1 ? 2 * c.rad : c.k >= 2 ? c.bz1 - c.bz0 : c.z1 - c.z0; if (c.y1 >= bajo && lx <= 400 && lz <= 400) cajas.push(c); }
  return { P, cajas, segs }; }
