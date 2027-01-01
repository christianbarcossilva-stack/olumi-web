// Motor común · el choque sale de lo que se ve (1/1/2027; la idea viene del motor del juego). De cada pieza se hace un plano visto de arriba, en cuadritos de 5 a 20 cm, y en cada uno queda
// entre qué alturas hay algo dibujado. Así una mesa en L deja pasar por el hueco, una válvula frena y alrededor de una máquina no hay paredes invisibles. Nadie anota medidas a mano.
// Se hace la primera vez que alguien se acerca (cuerpo.js) y las piezas iguales lo comparten. Los edificios, las paredes y todo lo que tiene puertas siguen con sus tramos: ahí manda la puerta.
import { THREE } from './nucleo.js?v=71';

export const CAPA = 0.125, NC = 64;   // 64 capas de 12,5 cm: hasta 8 m de alto
const HECHOS = new Map(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), MI = new THREE.Matrix4(), MX = new THREE.Matrix4(), MQ = new THREE.Matrix4(), TOPE = 1.5e6; let celdas = 0;
const enP = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
// altura de una superficie que se pisa en (lx, lz), o null si el punto queda afuera
export function alturaS(S, lx, lz, m = 0) { if (lx < S.x0 - m || lx > S.x1 + m || lz < S.z0 - m || lz > S.z1 + m) return null;
    if (S.rampa === 'z') return S.y0 + (S.y1 - S.y0) * Math.max(0, Math.min(1, (lz - S.za) / (S.zb - S.za)));
    if (S.rampa) return S.y0 + (S.y1 - S.y0) * Math.max(0, Math.min(1, (lx - S.xa) / (S.xb - S.xa)));
    // caracol: sube con la vuelta; el último pedazo es el descanso de llegada
    if (S.caracol) { const K = S.caracol, rr = Math.hypot(lx, lz); if (rr > K.R + m || rr < K.r0) return null; let a = K.sen * Math.atan2(lx, lz); if (a < 0) a += 2 * Math.PI; return a <= K.T ? Math.min(K.H, (a / K.da + 0.5) * K.s) : a <= K.T + K.pl ? K.H : null; }
    if (S.P && !enP(lx, lz, S.P)) return null; const H = S.hueco; if (H && lx > H[0] && lx < H[2] && lz > H[1] && lz < H[3]) return null; if (S.huecos && S.huecos.some(h => enP(lx, lz, h))) return null; return S.y; }
// lo que no frena aunque se vea: hojas, haces de luz, láminas transparentes de aviso, las sillas (se corren) y la caja que solo sirve para tocar la pieza
const frena = (k, g) => { if (!k.isMesh || !k.geometry.attributes.position) return false; const U = k.userData, m = Array.isArray(k.material) ? k.material[0] : k.material; if (U.campo || U.follaje || U.silla || U.blando || k.isSprite || m.blending === THREE.AdditiveBlending || m.colorWrite === false || (m.visible === false ? k.geometry.type === 'BoxGeometry' : m.isMeshBasicMaterial && m.transparent)) return false;
  for (let a = k; a && a !== g; a = a.parent) if (a.userData.silla || (!a.visible && !a.userData.fino)) return false; return true; };   // lo fino se apaga de lejos, pero está

// el plano de una pieza, de una sola vez; o de a pedacitos (planea) para no trabar el cuadro mientras se camina
export function campoDe(g) { const G = planea(g); for (;;) { const q = G.next(1e9); if (q.done) return q.value; } }
export function* planea(g) { let fin = yield; const tarde = () => performance.now() > fin; const L = [], R = []; let n = 0; MI.copy(g.matrixWorld).invert(); g.traverse(k => { if (!frena(k, g)) return; const I = k.geometry.index, c = (I ? I.count : k.geometry.attributes.position.count) * (k.isInstancedMesh ? k.count : 1); n += c; L.push(k); MX.multiplyMatrices(MI, k.matrixWorld); R.push(k.geometry.uuid, k.isInstancedMesh ? k.count : 0, ...MX.elements.map(v => Math.round(v * 500))); });
  if (!L.length || n > TOPE) return null; const clave = R.join(), ya = HECHOS.get(clave); if (ya) return ya;
  const S = g.userData.pisables, ALTO = Math.min(NC * CAPA, 2 + Math.max(1, ...(S || []).map(q => Math.max(q.y ?? 0, q.y0 ?? 0, q.y1 ?? 0, q.caracol ? q.caracol.H : 0))));   // más arriba de la cabeza no interesa: un techo no frena a nadie
  const T = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const k of L) { const P = k.geometry.attributes.position, I = k.geometry.index, c = I ? I.count : P.count; for (let q = 0; q < (k.isInstancedMesh ? k.count : 1); q++) { MX.multiplyMatrices(MI, k.matrixWorld); if (k.isInstancedMesh) { k.getMatrixAt(q, MQ); MX.multiply(MQ); }
    for (let i = 0; i < c; i += 3) { if (!(i % 3000) && tarde()) fin = yield; A.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(MX); B.fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1).applyMatrix4(MX); C.fromBufferAttribute(P, I ? I.getX(i + 2) : i + 2).applyMatrix4(MX); if (Math.max(A.y, B.y, C.y) < 0.06 || Math.min(A.y, B.y, C.y) > ALTO) continue;
      T.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z); x0 = Math.min(x0, A.x, B.x, C.x); x1 = Math.max(x1, A.x, B.x, C.x); z0 = Math.min(z0, A.z, B.z, C.z); z1 = Math.max(z1, A.z, B.z, C.z); } } }
  if (!T.length) return null; const s = Math.min(0.4, Math.max(0.05, Math.max(x1 - x0, z1 - z0) / 500)); x0 -= s; z0 -= s; const nx = Math.ceil((x1 - x0) / s) + 2, nz = Math.ceil((z1 - z0) / s) + 2; if (nx * nz > 1.2e6) return null;
  const a = new Uint32Array(nx * nz), b = new Uint32Array(nx * nz), hi = new Float32Array(nx * nz).fill(-1), e = Math.min(s, CAPA) * 0.8;
  // los peldaños y las plataformas que se pisan no frenan: lo que frena son sus barandas
  const PI = S && new Map(), pisa = (q, y) => { let l = PI.get(q); if (!l) { const x = x0 + (q % nx + 0.5) * s, z = z0 + (Math.floor(q / nx) + 0.5) * s; PI.set(q, l = S.map(k => alturaS(k, x, z, 0.06)).filter(h => h != null)); } for (const h of l) if (y > h - 0.6 && y < h + 0.37) return true; return false; };
  let cu = 0; for (let t = 0; t < T.length; t += 9) { const ux = T[t + 3] - T[t], uy = T[t + 4] - T[t + 1], uz = T[t + 5] - T[t + 2], vx = T[t + 6] - T[t], vy = T[t + 7] - T[t + 1], vz = T[t + 8] - T[t + 2], n1 = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / e)), n2 = Math.max(1, Math.ceil(Math.hypot(vx, vy, vz) / e));
    for (let i = 0; i <= n1; i++) { if ((cu += n2) > 3000) { cu = 0; if (tarde()) fin = yield; } const u = i / n1, m = Math.ceil(n2 * (1 - u)); for (let j = 0; j <= m; j++) { const v = m ? (1 - u) * j / m : 0, y = T[t + 1] + uy * u + vy * v; if (y < 0 || y >= ALTO) continue; const q = Math.floor((T[t + 2] + uz * u + vz * v - z0) / s) * nx + Math.floor((T[t] + ux * u + vx * v - x0) / s), c = Math.floor(y / CAPA); if (S && pisa(q, y)) continue; if (c < 32) a[q] |= 1 << c; else b[q] |= 1 << (c - 32); if (y > hi[q]) hi[q] = y; } } }
  // lo que queda encerrado (adentro de un casco, de un tanque, de una máquina) es macizo: de afuera no se llega y nadie puede aparecer ahí
  if (!S) { const B0 = 0x3ff8, L1 = new Uint8Array(nx * nz), pila = []; for (let i = 0; i < nx; i++) pila.push(i, (nz - 1) * nx + i); for (let j = 0; j < nz; j++) pila.push(j * nx, j * nx + nx - 1);
  while (pila.length) { const q = pila.pop(); if (L1[q] || a[q] & B0) continue; L1[q] = 1; const i = q % nx; if (i) pila.push(q - 1); if (i < nx - 1) pila.push(q + 1); if (q >= nx) pila.push(q - nx); if (q < nx * (nz - 1)) pila.push(q + nx); }
  for (let q = 0; q < a.length; q++) if (!L1[q]) a[q] |= B0; }
  const F = { x0, z0, s, nx, nz, a, b, hi, alto: ALTO, w: [x0, z0, x0 + nx * s, z0 + nz * s] }; HECHOS.set(clave, F); celdas += nx * nz; for (const [k, v] of HECHOS) { if (celdas < 5e6) break; HECHOS.delete(k); celdas -= v.nx * v.nz; } return F; }

// qué piezas chocan por su forma: todas las que no son una superficie, una línea con sus tramos, algo con interior, puertas u hojas, ni un piso que se camina (userData.pisoEn)
export const porForma = (g, T) => { const U = g.userData, S = U.segs; if (U.forma) return true; if (!T || T.forma === 'area' || U.suelos || U.pisoEn || (U.pisables && U.pisables.length) || (S && S.length && (T.forma === 'linea' || S.some(s => s[8] || s[9])))) return false; let h = false; g.traverse(k => { if (k.userData.follaje) h = true; }); return !h; };

// ¿hay algo entre las alturas ya e yb a menos de r del punto (x, z)? Todo en el marco de la pieza. De cada cuadrito cuenta la mitad del medio: entero, todo quedaba hasta 5 cm más gordo y una silla arrimada a la mesa no se corría
export function toca(F, x, z, r, ya, yb) { const { s, nx, nz, a, b } = F, c0 = Math.max(0, Math.ceil(ya / CAPA - 1e-6)), c1 = Math.min(NC, Math.ceil(yb / CAPA)); if (c1 <= c0) return false; let ma = 0, mb = 0; for (let c = c0; c < c1; c++) if (c < 32) ma |= 1 << c; else mb |= 1 << (c - 32);
  const px = (x - F.x0) / s, pz = (z - F.z0) / s, q = r / s, i0 = Math.max(0, Math.floor(px - q)), i1 = Math.min(nx - 1, Math.floor(px + q)), j0 = Math.max(0, Math.floor(pz - q)), j1 = Math.min(nz - 1, Math.floor(pz + q)), q2 = q * q;
  for (let j = j0; j <= j1; j++) { const dz = Math.max(Math.abs(j + 0.5 - pz) - 0.25, 0), f = j * nx; for (let i = i0; i <= i1; i++) { if (!((a[f + i] & ma) | (b[f + i] & mb))) continue; const dx = Math.max(Math.abs(i + 0.5 - px) - 0.25, 0); if (dx * dx + dz * dz < q2) return true; } } return false; }
// lo más alto que hay en ese cuadrito, o −1
export const tope = (F, x, z) => { const i = Math.floor((x - F.x0) / F.s), j = Math.floor((z - F.z0) / F.s); return i < 0 || j < 0 || i >= F.nx || j >= F.nz ? -1 : F.hi[j * F.nx + i]; };
