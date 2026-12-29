// Motor común · rayos rápidos: qué hay bajo el puntero, bajo la mira al caminar (en cada cuadro) o entre el muñeco y la cámara.
// three prueba el rayo contra todos los triángulos de cada malla que roza: en un parque logístico eran 20 ms por vez, más que un cuadro entero. Acá las mallas grandes llevan un árbol de cajas
// y se prueban solo los pocos triángulos que el rayo tiene en su camino. El resultado es el mismo: el triángulo que toca lo vuelve a medir three.
// El árbol se arma la primera vez que un rayo pasa por la malla, de a ratitos entre cuadro y cuadro; hasta que está, se mide como siempre.
import * as THREE from 'three';

const CHICA = 800, HOJA = 8, ARBOL = new WeakMap(), COLA = [], P0 = THREE.Mesh.prototype, base = P0._computeIntersections, PILA = new Int32Array(256), SI = [];

function* armar(g, A) { const pos = g.attributes.position, I = g.index && g.index.array, n = A.n, C = new Float32Array(n * 3), O = new Uint32Array(n), B = [], D = []; let P = pos.array;
  if (pos.isInterleavedBufferAttribute || pos.normalized || !(P instanceof Float32Array)) { P = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); } yield; }
  const v = I ? (t, k) => I[t * 3 + k] * 3 : (t, k) => (t * 3 + k) * 3;
  for (let t = 0; t < n; t++) { const a = v(t, 0), b = v(t, 1), c = v(t, 2); O[t] = t; for (let k = 0; k < 3; k++) C[t * 3 + k] = P[a + k] + P[b + k] + P[c + k]; if (t % 8192 === 8191) yield; }
  // de a dos mitades por el lado más largo, hasta que quedan pocos. Cada caja guarda [dónde empieza la segunda mitad, 0] (la primera es la que le sigue) o, si es la última, [desde, cuántos]
  const pila = [0, n, -1]; let hechos = 0; while (pila.length) { const de = pila.pop(), b = pila.pop(), a = pila.pop(), yo = D.length / 2; if (de >= 0) D[de * 2] = yo; const m = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = a; i < b; i++) { const t = O[i]; for (let k = 0; k < 3; k++) { const c = C[t * 3 + k]; if (c < q[k]) q[k] = c; if (c > q[k + 3]) q[k + 3] = c; } for (let j = 0; j < 3; j++) { const w = v(t, j); for (let k = 0; k < 3; k++) { const c = P[w + k]; if (c < m[k]) m[k] = c; if (c > m[k + 3]) m[k + 3] = c; } } }
    B.push(...m); if (b - a <= HOJA) { D.push(a, b - a); continue; } const L = [q[3] - q[0], q[4] - q[1], q[5] - q[2]], e = L[0] >= L[1] && L[0] >= L[2] ? 0 : L[1] >= L[2] ? 1 : 2, corte = (q[e] + q[e + 3]) / 2;
    let i = a, j = b - 1; while (i <= j) if (C[O[i] * 3 + e] < corte) i++; else { const t = O[i]; O[i] = O[j]; O[j--] = t; } if (i === a || i === b) i = (a + b) >> 1;
    D.push(0, 0); pila.push(i, b, yo, a, i, -1); if ((hechos += b - a) > 8192) { hechos = 0; yield; } }
  Object.assign(A, { P, O, B: new Float32Array(B), D: new Int32Array(D) }); }

function arbol(g) { const pos = g.attributes.position, n = Math.floor((g.index || pos).count / 3); if (n < CHICA) return null; const k = pos.version + '|' + (g.index ? g.index.version : 0); let A = ARBOL.get(g);
  if (!A || A.n !== n || A.k !== k) { const vez = A ? A.vez + 1 : 0; ARBOL.set(g, A = { n, k, vez, B: null }); if (vez < 5) COLA.push([g, A, armar(g, A)]); }   // la que cambia a cada rato (el agua) no lleva
  return A.B && A; }

P0._computeIntersections = function (rc, L, r) { const g = this.geometry, A = rayos.lento || this.isSkinnedMesh || g.morphAttributes.position || !g.attributes.position ? null : arbol(g); if (!A) return base.call(this, rc, L, r);
  const { P, O, B, D } = A, I = g.index && g.index.array, R = g.drawRange, de = R.start, son = R.count, ox = r.origin.x, oy = r.origin.y, oz = r.origin.z, dx = r.direction.x || 1e-15, dy = r.direction.y || 1e-15, dz = r.direction.z || 1e-15, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let s = 1; PILA[0] = 0; SI.length = 0;
  while (s) { const q = PILA[--s], b = q * 6, x0 = (B[b] - ox) * ix, x1 = (B[b + 3] - ox) * ix, y0 = (B[b + 1] - oy) * iy, y1 = (B[b + 4] - oy) * iy, z0 = (B[b + 2] - oz) * iz, z1 = (B[b + 5] - oz) * iz, a = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)), c = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));
    if (c < 0 || a > c + 1e-6 + Math.abs(c) * 1e-9) continue; const n = D[q * 2 + 1], j = D[q * 2]; if (!n) { PILA[s++] = j; PILA[s++] = q + 1; continue; }
    for (let i = j; i < j + n; i++) { const t = O[i]; if (t * 3 < de || t * 3 >= de + son) continue; const u = (I ? I[t * 3] : t * 3) * 3, v = (I ? I[t * 3 + 1] : t * 3 + 1) * 3, w = (I ? I[t * 3 + 2] : t * 3 + 2) * 3;
      const ax = P[v] - P[u], ay = P[v + 1] - P[u + 1], az = P[v + 2] - P[u + 2], bx = P[w] - P[u], by = P[w + 1] - P[u + 1], bz = P[w + 2] - P[u + 2], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (!det) continue;
      const tx = ox - P[u], ty = oy - P[u + 1], tz = oz - P[u + 2], k = (tx * px + ty * py + tz * pz) / det; if (k < -1e-4 || k > 1.0001) continue; const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, l = (dx * qx + dy * qy + dz * qz) / det; if (l >= -1e-4 && k + l <= 1.0001) SI.push(t); } }
  if (!SI.length) return; if (SI.length > 1) SI.sort((a, b) => a - b); const T = SI.splice(0); try { for (const t of T) { R.start = t * 3; R.count = 3; base.call(this, rc, L, r); } } finally { R.start = de; R.count = son; } };

// lo repetido (los caños, las chapas y los postes de un galpón: miles de copias): three arma la matriz de cada una para cada rayo. Acá se mira primero la esfera de cada copia, que queda guardada
const PI = THREE.InstancedMesh.prototype, baseI = PI.raycast, ESF = new WeakMap(), UNA = new THREE.Mesh(), ML = new THREE.Matrix4(), RL = new THREE.Ray(), HI = [];
function esferas(o) { const M = o.instanceMatrix, a = M.array, n = o.count, g = o.geometry, E = ESF.get(M); if (E && E.v === M.version && E.n === n && E.g === g) return E.S; if (!g.boundingSphere) g.computeBoundingSphere(); const { center: c, radius: r } = g.boundingSphere, S = E && E.S.length === n * 4 ? E.S : new Float32Array(n * 4);
  for (let i = 0, k = 0, j = 0; i < n; i++, k += 16) { S[j++] = a[k] * c.x + a[k + 4] * c.y + a[k + 8] * c.z + a[k + 12]; S[j++] = a[k + 1] * c.x + a[k + 5] * c.y + a[k + 9] * c.z + a[k + 13]; S[j++] = a[k + 2] * c.x + a[k + 6] * c.y + a[k + 10] * c.z + a[k + 14];
    S[j++] = r * Math.sqrt(Math.max(a[k] ** 2 + a[k + 1] ** 2 + a[k + 2] ** 2, a[k + 4] ** 2 + a[k + 5] ** 2 + a[k + 6] ** 2, a[k + 8] ** 2 + a[k + 9] ** 2 + a[k + 10] ** 2)) * 1.0001 + 1e-4; } ESF.set(M, { v: M.version, n, g, S }); return S; }
PI.raycast = function (rc, L) { if (rayos.lento || this.count < 16 || this.material === undefined) return baseI.call(this, rc, L); const S = esferas(this), { origin: o, direction: d } = RL.copy(rc.ray).applyMatrix4(ML.copy(this.matrixWorld).invert()), ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z;
  for (let i = 0, j = 0; j < S.length; i++, j += 4) { const x = S[j] - ox, y = S[j + 1] - oy, z = S[j + 2] - oz, t = x * dx + y * dy + z * dz; if (x * x + y * y + z * z - (t > 0 ? t * t : 0) > S[j + 3] * S[j + 3]) continue;
    UNA.geometry = this.geometry; UNA.material = this.material; this.getMatrixAt(i, UNA.matrixWorld); UNA.matrixWorld.premultiply(this.matrixWorld); UNA.raycast(rc, HI); for (const h of HI.splice(0)) { h.instanceId = i; h.object = this; L.push(h); } } };

// paso: arma lo que falta, hasta ms milisegundos (lo llama el núcleo en cada cuadro). lento: medir todo como three, para comparar en las pruebas
export const rayos = { lento: false, hay: () => COLA.length > 0, paso(ms) { const t = performance.now(); while (COLA.length) { const [g, A, f] = COLA[0]; if (ARBOL.get(g) !== A || f.next().done) COLA.shift(); if (performance.now() - t > ms) return; } } };
