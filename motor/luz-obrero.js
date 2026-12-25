// Motor común (beta) · la luz de adentro, calculada con rayos (22/12). Corre aparte, en un Worker: nunca traba la pantalla. La maneja luz.js.
// Recibe la obra como triángulos con su color y, por ambiente, una grilla de puntos en el aire (sondas) y sus «cartas»: el piso, el cielorraso y cada
// pared como una cuadrícula. En cada punto junta la luz que llega: el cielo y el sol que entran por las ventanas, las luces prendidas y lo que
// rebota en paredes, pisos y muebles. Primero manda algo grueso y lo va afinando.
//   · Lo que alumbra de frente se busca derecho (un rayo a cada luz y a cada ventana): así casi no hay ruido.
//   · El sol que pega adentro (la mancha del piso) no se guarda, porque la dibuja la placa de video con su sombra; sí lo que esa mancha rebota.
//   · El rebote sale de la vuelta anterior: cada vuelta suma un rebote más.
// Unidades: las de three.js (una superficie blanca con irradiancia E se ve de brillo E / π).
'use strict';
const PI = Math.PI, INF = 1e30;
// azar rápido y repetible
let sem = 123456789; const azar = () => { sem ^= sem << 13; sem ^= sem >>> 17; sem ^= sem << 5; return (sem >>> 0) / 4294967296; };
const frac = v => v - Math.floor(v);

// ---------- la obra: triángulos en un árbol de cajas ----------
// TR: a, b − a, c − a (9 por triángulo) · TN: hacia dónde mira · TA: color (0 a 1) y si es de dos caras · NB: cajas de los nodos · NI: hijos o triángulos
let TR = new Float32Array(0), TN = TR, TA = TR, NB = TR, NI = new Int32Array(2), hayObra = false;
function armarArbol(P, A) { const n = P.length / 9 | 0; hayObra = n > 0; if (!n) return;
  const mi = new Float32Array(n * 3), ma = new Float32Array(n * 3), O = new Uint32Array(n), nb = new Float32Array(n * 12), ni = new Int32Array(n * 4), B = 12, bC = new Int32Array(B), bM = new Float32Array(B * 6), de = new Float32Array(B);
  for (let i = 0; i < n; i++) { O[i] = i; for (let k = 0; k < 3; k++) { const a = P[i * 9 + k], b = P[i * 9 + 3 + k], c = P[i * 9 + 6 + k]; mi[i * 3 + k] = Math.min(a, b, c); ma[i * 3 + k] = Math.max(a, b, c); } }
  let us = 1; const pila = [0, 0, n];
  const area = (x0, y0, z0, x1, y1, z1) => { const a = x1 - x0, b = y1 - y0, c = z1 - z0; return a < 0 ? 0 : a * b + b * c + c * a; };
  while (pila.length) { const c = pila.pop(), a = pila.pop(), q = pila.pop(); let x0 = INF, y0 = INF, z0 = INF, x1 = -INF, y1 = -INF, z1 = -INF, cx0 = INF, cy0 = INF, cz0 = INF, cx1 = -INF, cy1 = -INF, cz1 = -INF;
    for (let i = a; i < a + c; i++) { const t = O[i] * 3, u = mi[t], v = mi[t + 1], w = mi[t + 2], U = ma[t], V = ma[t + 1], W = ma[t + 2]; if (u < x0) x0 = u; if (v < y0) y0 = v; if (w < z0) z0 = w; if (U > x1) x1 = U; if (V > y1) y1 = V; if (W > z1) z1 = W;
      const cx = u + U, cy = v + V, cz = w + W; if (cx < cx0) cx0 = cx; if (cx > cx1) cx1 = cx; if (cy < cy0) cy0 = cy; if (cy > cy1) cy1 = cy; if (cz < cz0) cz0 = cz; if (cz > cz1) cz1 = cz; }
    nb[q * 6] = x0; nb[q * 6 + 1] = y0; nb[q * 6 + 2] = z0; nb[q * 6 + 3] = x1; nb[q * 6 + 4] = y1; nb[q * 6 + 5] = z1;
    let mejor = INF, eje = -1, corte = 0; const CM = [cx0, cy0, cz0], CX = [cx1, cy1, cz1];
    if (c > 3) for (let e = 0; e < 3; e++) { const lo = CM[e], an = CX[e] - lo; if (an < 1e-6) continue; const k = B / an; bC.fill(0); for (let i = 0; i < B; i++) { bM[i * 6] = bM[i * 6 + 1] = bM[i * 6 + 2] = INF; bM[i * 6 + 3] = bM[i * 6 + 4] = bM[i * 6 + 5] = -INF; }
      for (let i = a; i < a + c; i++) { const t = O[i] * 3, b = Math.min(B - 1, (mi[t + e] + ma[t + e] - lo) * k | 0), m = b * 6; bC[b]++; for (let d = 0; d < 3; d++) { if (mi[t + d] < bM[m + d]) bM[m + d] = mi[t + d]; if (ma[t + d] > bM[m + 3 + d]) bM[m + 3 + d] = ma[t + d]; } }
      let s0 = INF, s1 = INF, s2 = INF, s3 = -INF, s4 = -INF, s5 = -INF, nn = 0; for (let b = B - 1; b > 0; b--) { const m = b * 6; nn += bC[b]; s0 = Math.min(s0, bM[m]); s1 = Math.min(s1, bM[m + 1]); s2 = Math.min(s2, bM[m + 2]); s3 = Math.max(s3, bM[m + 3]); s4 = Math.max(s4, bM[m + 4]); s5 = Math.max(s5, bM[m + 5]); de[b] = nn ? nn * area(s0, s1, s2, s3, s4, s5) : INF; }
      s0 = s1 = s2 = INF; s3 = s4 = s5 = -INF; nn = 0; for (let b = 0; b < B - 1; b++) { const m = b * 6; nn += bC[b]; s0 = Math.min(s0, bM[m]); s1 = Math.min(s1, bM[m + 1]); s2 = Math.min(s2, bM[m + 2]); s3 = Math.max(s3, bM[m + 3]); s4 = Math.max(s4, bM[m + 4]); s5 = Math.max(s5, bM[m + 5]); if (!nn || nn === c) continue; const co = nn * area(s0, s1, s2, s3, s4, s5) + de[b + 1]; if (co < mejor) { mejor = co; eje = e; corte = lo + (b + 1) / k; } } }
    if (eje < 0 || (c <= 8 && mejor >= c * area(x0, y0, z0, x1, y1, z1))) { if (c <= 8 || eje < 0) { ni[q * 2] = a; ni[q * 2 + 1] = c; continue; } }
    let i = a, j = a + c - 1; while (i <= j) { const t = O[i] * 3; if (mi[t + eje] + ma[t + eje] < corte) i++; else { const s = O[i]; O[i] = O[j]; O[j--] = s; } }
    let iz = i - a; if (iz === 0 || iz === c) iz = c >> 1; const h = us; us += 2; ni[q * 2] = h; ni[q * 2 + 1] = 0; pila.push(h, a, iz, h + 1, a + iz, c - iz); }
  TR = new Float32Array(n * 9); TN = new Float32Array(n * 3); TA = new Float32Array(n * 4); NB = nb.slice(0, us * 6); NI = ni.slice(0, us * 2);
  for (let i = 0; i < n; i++) { const s = O[i] * 9, d = i * 9; for (let k = 0; k < 3; k++) { TR[d + k] = P[s + k]; TR[d + 3 + k] = P[s + 3 + k] - P[s + k]; TR[d + 6 + k] = P[s + 6 + k] - P[s + k]; }
    const ax = TR[d + 3], ay = TR[d + 4], az = TR[d + 5], bx = TR[d + 6], by = TR[d + 7], bz = TR[d + 8]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; TN[i * 3] = x / l; TN[i * 3 + 1] = y / l; TN[i * 3 + 2] = z / l; const w = O[i] * 4; TA[i * 4] = A[w]; TA[i * 4 + 1] = A[w + 1]; TA[i * 4 + 2] = A[w + 2]; TA[i * 4 + 3] = A[w + 3];
    // para el rebote ningún piso devuelve más de la mitad ni ninguna pared más de tres cuartos: con blancos perfectos la luz rellena todo y se pierde el volumen
    const t = TN[i * 3 + 1] > 0.9 ? 0.5 : 0.75, m = Math.max(TA[i * 4], TA[i * 4 + 1], TA[i * 4 + 2]); if (m > t) for (let k = 0; k < 3; k++) TA[i * 4 + k] *= t / m; } }

// el primer choque de un rayo (hT: a qué distancia, hI: con qué triángulo); con «basta» corta en el primero que encuentra (sirve para las sombras)
const PN = new Int32Array(96), PD = new Float64Array(96); let hT = 0, hI = -1;
function toca(ox, oy, oz, dx, dy, dz, tmax, basta) { hT = tmax; hI = -1; if (!hayObra) return false;
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0, n = 0;
  for (;;) { const c = NI[n * 2 + 1];
    if (c > 0) { let k = NI[n * 2] * 9; for (let i = NI[n * 2], e = i + c; i < e; i++, k += 9) { const bx = TR[k + 6], by = TR[k + 7], bz = TR[k + 8], ax = TR[k + 3], ay = TR[k + 4], az = TR[k + 5], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (det < 1e-12 && det > -1e-12) continue;
        const f = 1 / det, sx = ox - TR[k], sy = oy - TR[k + 1], sz = oz - TR[k + 2], u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue; const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (dx * qx + dy * qy + dz * qz) * f; if (v < 0 || u + v > 1) continue; const t = (bx * qx + by * qy + bz * qz) * f; if (t > 1e-4 && t < hT) { hT = t; hI = i; if (basta) return true; } }
      do { if (!sp) return hI >= 0; sp--; } while (PD[sp] >= hT); n = PN[sp]; }
    else { const l = NI[n * 2], r = l + 1, a = l * 6, b = a + 6; let t0 = (NB[a] - ox) * ix, t1 = (NB[a + 3] - ox) * ix, lo = t0 < t1 ? t0 : t1, hi = t0 < t1 ? t1 : t0; t0 = (NB[a + 1] - oy) * iy; t1 = (NB[a + 4] - oy) * iy; if (t0 > t1) { const s = t0; t0 = t1; t1 = s; } if (t0 > lo) lo = t0; if (t1 < hi) hi = t1; t0 = (NB[a + 2] - oz) * iz; t1 = (NB[a + 5] - oz) * iz; if (t0 > t1) { const s = t0; t0 = t1; t1 = s; } if (t0 > lo) lo = t0; if (t1 < hi) hi = t1;
      const dl = hi >= lo && hi > 0 && lo < hT ? lo : INF; t0 = (NB[b] - ox) * ix; t1 = (NB[b + 3] - ox) * ix; lo = t0 < t1 ? t0 : t1; hi = t0 < t1 ? t1 : t0; t0 = (NB[b + 1] - oy) * iy; t1 = (NB[b + 4] - oy) * iy; if (t0 > t1) { const s = t0; t0 = t1; t1 = s; } if (t0 > lo) lo = t0; if (t1 < hi) hi = t1; t0 = (NB[b + 2] - oz) * iz; t1 = (NB[b + 5] - oz) * iz; if (t0 > t1) { const s = t0; t0 = t1; t1 = s; } if (t0 > lo) lo = t0; if (t1 < hi) hi = t1;
      const dr = hi >= lo && hi > 0 && lo < hT ? lo : INF;
      if (dl < INF) { if (dr < INF) { if (dl < dr) { PN[sp] = r; PD[sp++] = dr; n = l; } else { PN[sp] = l; PD[sp++] = dl; n = r; } } else n = l; } else if (dr < INF) n = r; else { do { if (!sp) return hI >= 0; sp--; } while (PD[sp] >= hT); n = PN[sp]; } } } }

// ---------- afuera: cielo, sol y suelo ----------
// CI: cielo en una tabla (ancho = vuelta, alto = de horizonte a cenit con raíz), sol: hacia dónde está y cuánto da, suelo: color del suelo de afuera
let CI = { w: 1, h: 1, d: new Float32Array([1, 1, 1]) }, SOL = { d: [0, 1, 0], e: [0, 0, 0] }, SUELO = { y: 0, c: [0.3, 0.3, 0.28] }, ECI = [1, 1, 1];
let lr = 0, lg = 0, lb = 0;   // el resultado de las cuentas de luz (para no crear objetos en cada rayo)
function cieloEn(x, y, z) { const v = Math.sqrt(y < 0 ? 0 : y > 1 ? 1 : y) * CI.h - 0.5, u = frac(Math.atan2(z, x) / (2 * PI) + 1) * CI.w - 0.5, j = v < 0 ? 0 : v > CI.h - 1 ? CI.h - 1 : v, j0 = Math.floor(j), j1 = Math.min(CI.h - 1, j0 + 1), fj = j - j0, i0 = Math.floor(u), fi = u - i0, a = (i0 + CI.w) % CI.w, b = (i0 + 1) % CI.w, D = CI.d, W = CI.w;
  const k0 = (j0 * W + a) * 3, k1 = (j0 * W + b) * 3, k2 = (j1 * W + a) * 3, k3 = (j1 * W + b) * 3, p = (1 - fi) * (1 - fj), q = fi * (1 - fj), r = (1 - fi) * fj, s = fi * fj; lr = D[k0] * p + D[k1] * q + D[k2] * r + D[k3] * s; lg = D[k0 + 1] * p + D[k1 + 1] * q + D[k2 + 1] * r + D[k3 + 1] * s; lb = D[k0 + 2] * p + D[k1 + 2] * q + D[k2 + 2] * r + D[k3 + 2] * s; }
const alSol = (x, y, z) => SOL.e[0] + SOL.e[1] + SOL.e[2] > 0 && !toca(x, y, z, SOL.d[0], SOL.d[1], SOL.d[2], 400, true);
// una superficie de afuera, alumbrada por el cielo y el sol
function afuera(x, y, z, nx, ny, nz, r, g, b) { const c = nx * SOL.d[0] + ny * SOL.d[1] + nz * SOL.d[2], s = c > 0 && alSol(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02) ? c : 0, k = 0.5 + 0.5 * ny, q = 0.5 - 0.5 * ny; lr = r / PI * (ECI[0] * k + SOL.e[0] * s + ECI[0] * q * 0.35); lg = g / PI * (ECI[1] * k + SOL.e[1] * s + ECI[1] * q * 0.35); lb = b / PI * (ECI[2] * k + SOL.e[2] * s + ECI[2] * q * 0.33); }
// lo que se ve mirando hacia afuera desde un punto (sin chocar nada): cielo o suelo
function fondo(ox, oy, oz, dx, dy, dz) { if (dy < -0.004 && oy > SUELO.y) { const t = (SUELO.y - oy) / dy; if (t < 250) { afuera(ox + dx * t, SUELO.y, oz + dz * t, 0, 1, 0, SUELO.c[0], SUELO.c[1], SUELO.c[2]); return; } } cieloEn(dx, Math.max(0, dy), dz); }

// ---------- de qué ambiente es cada punto ----------
let MA = null; const AM = new Map();   // MA: { x0, z0, gc y gs (hacia dónde va derecho), t (metros por cuadro), w, h, N: [{ y0, y1, d: Uint16Array }] }
function ambEn(X, y, Z) { if (!MA) return 0; const x = X * MA.gc + Z * MA.gs - MA.x0, z = Z * MA.gc - X * MA.gs - MA.z0, i = x / MA.t | 0, j = z / MA.t | 0; if (x < 0 || z < 0 || i >= MA.w || j >= MA.h) return 0; for (const n of MA.N) if (y > n.y0 && y < n.y1) { const id = n.d[j * MA.w + i]; if (id) return id; } return 0; }
// la luz que ya se sabe que llega a un punto (de las sondas de su ambiente)
function luzEn(R, x, y, z, nx, ny, nz) { const F = R.F, [nu, nv, na] = R.n; if (!R.hay) { lr = lg = lb = 0; return; } const ex = x + nx * R.co - 0, ey = y + ny * R.co, ez = z + nz * R.co, u = (ex * R.cs + ez * R.sn - R.o[0]) / R.e[0], v = (-ex * R.sn + ez * R.cs - R.o[1]) / R.e[1], w = (ey - R.o[2]) / R.e[2];
  const U = u < 0 ? 0 : u > nu - 1 ? nu - 1 : u, V = v < 0 ? 0 : v > nv - 1 ? nv - 1 : v, W = w < 0 ? 0 : w > na - 1 ? na - 1 : w, i = Math.min(nu - 2, U | 0) < 0 ? 0 : Math.min(nu - 2, U | 0), j = Math.min(nv - 2, V | 0) < 0 ? 0 : Math.min(nv - 2, V | 0), k = Math.min(na - 2, W | 0) < 0 ? 0 : Math.min(na - 2, W | 0), fu = U - i, fv = V - j, fw = W - k, su = nu > 1 ? 12 : 0, sv = nv > 1 ? nu * 12 : 0, sw = na > 1 ? nu * nv * 12 : 0, b = ((k * nv + j) * nu + i) * 12;
  let r = 0, g = 0, a = 0; for (let q = 0; q < 8; q++) { const p = (q & 1 ? fu : 1 - fu) * (q & 2 ? fv : 1 - fv) * (q & 4 ? fw : 1 - fw); if (p < 1e-4) continue; const s = b + (q & 1 ? su : 0) + (q & 2 ? sv : 0) + (q & 4 ? sw : 0); r += p * (F[s] + F[s + 3] * nx + F[s + 6] * ny + F[s + 9] * nz); g += p * (F[s + 1] + F[s + 4] * nx + F[s + 7] * ny + F[s + 10] * nz); a += p * (F[s + 2] + F[s + 5] * nx + F[s + 8] * ny + F[s + 11] * nz); } lr = r > 0 ? r : 0; lg = g > 0 ? g : 0; lb = a > 0 ? a : 0; }

// ---------- juntar luz en un punto ----------
// Dos usos: una sonda (guarda de dónde viene: S[0..11] = pareja y las tres direcciones) o un punto de una superficie (S[0..2], con su normal)
const S = new Float64Array(12); let conN = false, NX = 0, NY = 0, NZ = 0;
function suma(r, g, b, x, y, z, w) { if (conN) { const c = (x * NX + y * NY + z * NZ) * w; if (c > 0) { S[0] += r * c; S[1] += g * c; S[2] += b * c; } return; } const p = w * 0.25, q = w * 0.5; S[0] += r * p; S[1] += g * p; S[2] += b * p; const X = q * x, Y = q * y, Z = q * z; S[3] += r * X; S[4] += g * X; S[5] += b * X; S[6] += r * Y; S[7] += g * Y; S[8] += b * Y; S[9] += r * Z; S[10] += g * Z; S[11] += b * Z; }
const cubre = (a, c, d2) => { const w = a * c / d2; return w / (1 + w / (2 * PI)); };   // cuánto cielo tapa una superficie chica (de cerca no pasa de medio cielo)
// luces, ventanas y la mancha de sol: un rayo a cada una. RL y RV: dos números al azar del punto (los de los vecinos se completan entre sí)
function deFrente(R, x, y, z, a1, a2) { let k = 0; const umbral = R.umbral;
  for (const L of R.luces) { k++; const s1 = frac(a1 + k * 0.7548776662), s2 = frac(a2 + k * 0.5698402910), l = conN ? Math.hypot(L.u[0], L.u[2]) + Math.hypot(L.v[0], L.v[2]) : 0, cerca = l > 0 && Math.hypot(L.c[0] - x, L.c[1] - y, L.c[2] - z) < l * 1.7 ? 2 : 1;   // al lado de un panel (arriba de una pared) su luz cambia mucho de una punta a la otra: se mira en cuatro partes
    for (let g = 0; g < cerca * cerca; g++) { const r1 = (g % cerca + s1) / cerca * 2 - 1, r2 = ((g / cerca | 0) + s2) / cerca * 2 - 1, qx = L.c[0] + L.u[0] * r1 + L.v[0] * r2 - x, qy = L.c[1] + L.u[1] * r1 + L.v[1] * r2 - y, qz = L.c[2] + L.u[2] * r1 + L.v[2] * r2 - z, d2 = qx * qx + qy * qy + qz * qz, d = Math.sqrt(d2), ux = qx / d, uy = qy / d, uz = qz / d; let c = L.n ? -(ux * L.n[0] + uy * L.n[1] + uz * L.n[2]) : 1; if (c <= 0.001) continue; if (conN && ux * NX + uy * NY + uz * NZ <= 0) continue;
    let w = cubre(L.a / cerca / cerca, c, d2); const i = w * L.i; if (i < umbral) { const p = i / umbral + 0.02; if (azar() > p) continue; w /= p; } if (toca(x, y, z, ux, uy, uz, d - 0.015, true)) continue; suma(L.l[0], L.l[1], L.l[2], ux, uy, uz, w); } }
  for (const V of R.ventanas) { k++; const r1 = frac(a1 + k * 0.7548776662) * 2 - 1, r2 = frac(a2 + k * 0.5698402910) * 2 - 1, qx = V.c[0] + V.u[0] * r1 + V.v[0] * r2 - x, qy = V.c[1] + V.u[1] * r1 + V.v[1] * r2 - y, qz = V.c[2] + V.u[2] * r1 + V.v[2] * r2 - z, d2 = qx * qx + qy * qy + qz * qz, d = Math.sqrt(d2) || 1e-6, ux = qx / d, uy = qy / d, uz = qz / d, c = ux * V.n[0] + uy * V.n[1] + uz * V.n[2]; if (c <= 0.001) continue; if (conN && ux * NX + uy * NY + uz * NZ <= 0) continue;
    let w = cubre(V.a, c, d2) * V.t; const i = w * V.i; if (i < umbral) { const p = i / umbral + 0.02; if (azar() > p) continue; w /= p; }
    if (toca(x, y, z, ux, uy, uz, 400, false)) { if (hT < d - 0.12) continue; const t = hI * 3, b = hI * 4, hx = x + ux * hT, hy = y + uy * hT, hz = z + uz * hT, s = TN[t] * ux + TN[t + 1] * uy + TN[t + 2] * uz > 0 ? -1 : 1; if (hT < d + 0.12) { const e = 0.35 / PI; lr = TA[b] * ECI[0] * e; lg = TA[b + 1] * ECI[1] * e; lb = TA[b + 2] * ECI[2] * e; } else afuera(hx, hy, hz, TN[t] * s, TN[t + 1] * s, TN[t + 2] * s, TA[b], TA[b + 1], TA[b + 2]); }
    else fondo(x, y, z, ux, uy, uz); suma(lr, lg, lb, ux, uy, uz, w); }
  // la mancha de sol, como muchos puntos que alumbran: se prueba un puñado distinto en cada vuelta
  const M = R.manchas, nM = M.length / 10; if (nM) { const q = Math.min(nM, 20), sa = nM / q, i0 = frac(a1 + a2 * 7.13) * sa; for (let j = 0; j < q; j++) { const m = (Math.min(nM - 1, i0 + j * sa) | 0) * 10, qx = M[m] - x, qy = M[m + 1] - y, qz = M[m + 2] - z, d2 = qx * qx + qy * qy + qz * qz, d = Math.sqrt(d2); if (d < 0.02) continue; const ux = qx / d, uy = qy / d, uz = qz / d, c = -(ux * M[m + 3] + uy * M[m + 4] + uz * M[m + 5]); if (c <= 0.001) continue; if (conN && ux * NX + uy * NY + uz * NZ <= 0) continue;
      let w = cubre(M[m + 9], c, d2) * sa; const i = w * (M[m + 6] + M[m + 7] + M[m + 8]) * 0.33; if (i < umbral) { const p = i / umbral + 0.02; if (azar() > p) continue; w /= p; } if (toca(x, y, z, ux, uy, uz, d - 0.02, true)) continue; suma(M[m + 6], M[m + 7], M[m + 8], ux, uy, uz, w); } } }
// lo que rebota: un rayo; si pega adentro de un ambiente, lo que ahí se sabe que llega por el color de la superficie. Devuelve 1 si pegó por atrás y 2 si chocó pegado (a menos de CERCA).
let CERCA = 0.1;
function rebote(x, y, z, dx, dy, dz, w) { if (!toca(x, y, z, dx, dy, dz, 200, false)) return 0; const t = hI * 3, b = hI * 4; let nx = TN[t], ny = TN[t + 1], nz = TN[t + 2], at = 0; if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; if (!TA[b + 3]) at = 1; } if (at) return 1;
  const hx = x + dx * hT, hy = y + dy * hT, hz = z + dz * hT, id = ambEn(hx + nx * 0.12, hy + ny * 0.06, hz + nz * 0.12), Q = id && AM.get(id), pe = hT < CERCA ? 2 : 0; if (!Q) return pe; luzEn(Q, hx, hy, hz, nx, ny, nz); suma(lr * TA[b] / PI, lg * TA[b + 1] / PI, lb * TA[b + 2] / PI, dx, dy, dz, w); return pe; }

// ---------- la mancha de sol de cada ventana ----------
function manchasDe(R) { const out = [], s = SOL.d, E = SOL.e; if (E[0] + E[1] + E[2] <= 0) return new Float32Array(0);
  for (const V of R.ventanas) { const co = s[0] * V.n[0] + s[1] * V.n[1] + s[2] * V.n[2]; if (co < 0.02) continue; const lu = 2 * Math.hypot(...V.u), lv = 2 * Math.hypot(...V.v), p = Math.max(0.14, Math.sqrt(V.a / 90)), nu = Math.max(1, Math.round(lu / p)), nv = Math.max(1, Math.round(lv / p)), dA = V.a / (nu * nv);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const r1 = (i + 0.25 + azar() * 0.5) / nu * 2 - 1, r2 = (j + 0.25 + azar() * 0.5) / nv * 2 - 1, x = V.c[0] + V.u[0] * r1 + V.v[0] * r2, y = V.c[1] + V.u[1] * r1 + V.v[1] * r2, z = V.c[2] + V.u[2] * r1 + V.v[2] * r2; if (toca(x + s[0] * 0.01, y + s[1] * 0.01, z + s[2] * 0.01, s[0], s[1], s[2], 400, true)) continue; if (!toca(x, y, z, -s[0], -s[1], -s[2], 60, false)) continue;
      const t = hI * 3, b = hI * 4, g = TN[t] * s[0] + TN[t + 1] * s[1] + TN[t + 2] * s[2], q = g < 0 ? -1 : 1, cg = Math.max(0.05, Math.abs(g)), A = dA * co / cg, f = cg * V.t / PI; if (g < 0 && !TA[b + 3]) continue; out.push(x - s[0] * hT + TN[t] * q * 0.01, y - s[1] * hT + TN[t + 1] * q * 0.01, z - s[2] * hT + TN[t + 2] * q * 0.01, TN[t] * q, TN[t + 1] * q, TN[t + 2] * q, E[0] * f * TA[b], E[1] * f * TA[b + 1], E[2] * f * TA[b + 2], A); } }
  return new Float32Array(out); }

// ---------- de números comunes a los de media precisión que lee la placa ----------
const fb = new Float32Array(1), ub = new Uint32Array(fb.buffer);
function medio(v) { fb[0] = v; const x = ub[0], s = x >>> 16 & 0x8000, m = x >>> 12 & 0x7ff, e = x >>> 23 & 0xff; if (e < 103) return s; if (e > 142) return s | 0x7bff; if (e < 113) { const k = m | 0x800; return s | (k >> 114 - e) + (k >> 113 - e & 1); } return (s | e - 112 << 10 | m >> 1) + (m & 1); }

// ---------- las vueltas ----------
const DIRS = new Map(); function esfera(n) { let D = DIRS.get(n); if (!D) { D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; D[i * 3] = Math.cos(a) * r; D[i * 3 + 1] = y; D[i * 3 + 2] = Math.sin(a) * r; } DIRS.set(n, D); } return D; }
// la luz media del ambiente, en promedio geométrico para que una ventana no mande sobre todo el lugar
function mediaDe(R) { const m = [0, 0, 0], nn = R.n[0] * R.n[1], N = nn * R.n[2]; let n = 0; for (let c = 0; c < N; c++) if (R.dentro[c % nn] && !R.mala[c]) { for (let k = 0; k < 3; k++) m[k] += Math.log(R.F[c * 12 + k] + 1e-4); n++; } return m.map(v => n ? Math.exp(v / n) : 0); }
function* sondas(R, vuelta, rayos) { const [nu, nv, na] = R.n, D = esfera(rayos), dw = 4 * PI / rayos; conN = false; let t = 0;
  const dir = vuelta === 0 || vuelta > 2, reb = vuelta > 0;   // la primera vuelta es solo lo directo (se ve casi al instante)
  if (dir) R.nD++; if (reb) { if (vuelta <= 3) { R.I.fill(0); R.nI = 0; } R.nI++; }
  for (let k = 0; k < na; k++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const c = (k * nv + j) * nu + i; if (!R.dentro[j * nu + i] || R.mala[c]) continue; const U = R.o[0] + i * R.e[0], V = R.o[1] + j * R.e[1], x = U * R.cs - V * R.sn, z = U * R.sn + V * R.cs, y = R.o[2] + k * R.e[2];
    if (dir) { S.fill(0); deFrente(R, x, y, z, frac(i * 0.7548776662 + j * 0.5698402910 + k * 0.41421356 + R.nD * 0.618034), frac(i * 0.5698402910 + j * 0.7548776662 + k * 0.7320508 + R.nD * 0.754878)); for (let q = 0; q < 12; q++) R.D[c * 12 + q] += S[q]; }
    if (reb) { S.fill(0); const g = azar() * 2 * PI, cg = Math.cos(g), sg = Math.sin(g), h = azar() * 2 * PI, ch = Math.cos(h), sh = Math.sin(h); let at = 0; for (let q = 0; q < rayos; q++) { let dx = D[q * 3], dy = D[q * 3 + 1], dz = D[q * 3 + 2], a = dx * cg - dz * sg; dz = dx * sg + dz * cg; dx = a; a = dy * ch - dz * sh; dz = dy * sh + dz * ch; dy = a; at += rebote(x, y, z, dx, dy, dz, dw) === 1 ? 1 : 0; }
      if (vuelta === 1 && at > rayos * 0.28) R.mala[c] = 1; for (let q = 0; q < 12; q++) R.I[c * 12 + q] += S[q]; }
    if (++t % 24 === 0) yield; }
  // lo que queda afuera del ambiente o adentro de un mueble toma lo de sus vecinas (así la placa puede mezclar sin que se cuele oscuridad)
  const F = R.F, N = nu * nv * na, ok = new Uint8Array(N), kd = 1 / R.nD, ki = R.nI ? 1 / R.nI : 0; for (let c = 0; c < N; c++) { ok[c] = R.dentro[c % (nu * nv)] && !R.mala[c] ? 1 : 0; if (ok[c]) for (let q = c * 12, e = q + 12; q < e; q++) F[q] = R.D[q] * kd + R.I[q] * ki; }
  // las vueltas que no se llegan a contar dejan un resto parejo: el fondo de un pasillo sin lámparas es oscuro, no negro
  const me = mediaDe(R); for (let c = 0; c < N; c++) if (ok[c]) for (let k = 0; k < 3; k++) F[c * 12 + k] += 0.06 * me[k];
  for (let v = 0; v < 12; v++) { let falta = 0; const hecho = []; for (let k = 0; k < na; k++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const c = (k * nv + j) * nu + i; if (ok[c]) continue; S.fill(0); let n = 0; const mira = q => { if (ok[q] === 1) { n++; for (let w = 0; w < 12; w++) S[w] += F[q * 12 + w]; } }; if (i) mira(c - 1); if (i < nu - 1) mira(c + 1); if (j) mira(c - nu); if (j < nv - 1) mira(c + nu); if (k) mira(c - nu * nv); if (k < na - 1) mira(c + nu * nv); if (n) { for (let w = 0; w < 12; w++) F[c * 12 + w] = S[w] / n; hecho.push(c); } else falta++; } for (const c of hecho) ok[c] = 1; if (!falta) break; }
  R.hay = true; }
function mandarSondas(R, gen) { const N = R.n[0] * R.n[1] * R.n[2], F = R.F, d = new Uint16Array(N * 12); for (let c = 0; c < N; c++) { const a = c * 12, p = c * 4, q = (N + c) * 4, r = (2 * N + c) * 4; d[p] = medio(F[a]); d[p + 1] = medio(F[a + 1]); d[p + 2] = medio(F[a + 2]); d[p + 3] = medio(F[a + 3]); d[q] = medio(F[a + 4]); d[q + 1] = medio(F[a + 5]); d[q + 2] = medio(F[a + 6]); d[q + 3] = medio(F[a + 7]); d[r] = medio(F[a + 8]); d[r + 1] = medio(F[a + 9]); d[r + 2] = medio(F[a + 10]); d[r + 3] = medio(F[a + 11]); }
  self.postMessage({ t: 'sondas', id: R.id, gen, d, m: mediaDe(R) }, [d.buffer]); }   // m: con eso la cámara elige cuánto abre y su balance de blancos

// una carta: cuadrícula de w × h puntos sobre una superficie. o: esquina, du y dv: el paso, n: hacia dónde mira, m: cuáles van (0 = no es de este ambiente)
// La luz no se mide en la cara sino unos centímetros adelante, en el aire: así un cuadro, un panel de listones, un zócalo o un marco apoyados en la pared toman la que llega a su
// frente y no la de adentro del bulto. Cada muestra cae en otro lugar del cuadro: la que cae adentro o justo detrás de algo (un tercio de sus rayos pega por atrás, o casi todos
// chocan pegados) no cuenta. Un cuadro sin ninguna que valga no se ve: toma la luz de sus vecinos
const ADELANTE = [0.05, 0.035], PEGADO = [0.1, 0.06];   // pared y cielorraso, piso
function* carta(R, K, vuelta, rayos) { const { w, h, o, du, dv, n } = K, dw = PI / rayos; if (!K.E) { K.E = new Float32Array(w * h * 3); K.nt = new Uint8Array(w * h); K.q = new Float32Array(w * h); K.nv = 0; if (REVISA) K.li = new Uint16Array(w * h); } K.nv++; const ad = ADELANTE[n[1] > 0.5 ? 1 : 0], va = K.va || [0, w, 0, h]; CERCA = PEGADO[n[1] > 0.5 ? 1 : 0];
  // ejes sobre la superficie, para repartir los rayos en medio cielo
  const tx = Math.abs(n[1]) > 0.7 ? 1 : 0, ax = n[1] * 0 - n[2] * (1 - tx), ay = n[2] * tx, az = n[0] * (1 - tx) - n[1] * tx, al = Math.hypot(ax, ay, az), bx = (n[1] * az - n[2] * ay) / al, by = (n[2] * ax - n[0] * az) / al, bz = (n[0] * ay - n[1] * ax) / al, cx = ax / al, cy = ay / al, cz = az / al; let t = 0;
  conN = true; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = j * w + i; if ((K.m && !K.m[c]) || (K.nv > 4 && !K.nt[c])) continue; const z1 = Math.sin(i * 12.9898 + j * 78.233 + K.k * 3.17) * 43758.5453, z2 = Math.sin(i * 39.346 + j * 11.135 + K.k * 7.71) * 24634.6345, r1 = frac(z1 + K.nv * 0.618034), r2 = frac(z2 + K.nv * 0.754878), fi = Math.min(va[1], Math.max(va[0], i + 0.5 + (r1 - 0.5) * 0.8)), fj = Math.min(va[3], Math.max(va[2], j + 0.5 + (r2 - 0.5) * 0.8)), x = o[0] + du[0] * fi + dv[0] * fj + n[0] * ad, y = o[1] + du[1] * fi + dv[1] * fj + n[1] * ad, z = o[2] + du[2] * fi + dv[2] * fj + n[2] * ad;
    S[0] = S[1] = S[2] = 0; NX = n[0]; NY = n[1]; NZ = n[2]; conN = true; let tr = 0, pe = 0, li = 0; deFrente(R, x, y, z, r1, r2);
    for (let q = 0; q < rayos; q++) { const f = (q + frac(r1 + 0.37)) / rayos, g = 2 * PI * frac(r2 + q * 0.618034), s = Math.sqrt(f), u = s * Math.cos(g), v = s * Math.sin(g), e = Math.sqrt(1 - f), dx = cx * u + bx * v + n[0] * e, dy = cy * u + by * v + n[1] * e, dz = cz * u + bz * v + n[2] * e, l = 1 / Math.max(1e-3, e); const at = rebote(x, y, z, dx, dy, dz, dw * l); if (at) at > 1 ? pe++ : tr++; else if (REVISA) li += hI < 0 || hT > 0.8 ? 1 : hT < 0.15 ? -99 : 0; }
    if (tr * 2 + pe <= rayos * 0.62) { K.nt[c]++; if (REVISA && li > 0 && !pe) K.li[c] += li; K.E[c * 3] += S[0]; K.E[c * 3 + 1] += S[1]; K.E[c * 3 + 2] += S[2]; K.q[c] += S[1] * S[1]; } if (++t % 24 === 0) { yield; conN = true; CERCA = PEGADO[n[1] > 0.5 ? 1 : 0]; } } }
// Se manda suavizada: el ruido se va y los bordes de sombra quedan (un vecino con una luz muy distinta pesa poco). Cuantas más vueltas, más fina la diferencia que se respeta; y donde las
// muestras de un mismo punto de una pared difieren mucho entre sí (er: su error probable), la diferencia con el vecino es ruido y no un borde: ahí se suaviza más
function mandarCarta(R, K, gen) { const { w, h } = K, N = w * h, r = K.nv < 3 ? 4 : 3, cielo = K.n[1] < -0.5, piso = K.n[1] > 0.5, tol = Math.max(piso ? 0.14 : 0.1, 0.7 / K.nv) * (cielo ? 2.2 : 1); /* el cielorraso recibe solo rebote: no tiene bordes que cuidar y ahí es donde más se notan las manchas. El piso, liso y grande, también muestra nubes */ let A = new Float32Array(N * 3), W = new Float32Array(N), er = new Float32Array(N); for (let c = 0; c < N; c++) if (K.nt[c]) { const n = K.nt[c]; W[c] = n / K.nv; for (let k = 0; k < 3; k++) A[c * 3 + k] = K.E[c * 3 + k] / n; if (!K.n[1]) er[c] = 1.5 * Math.sqrt(Math.max(0, K.q[c] / n - A[c * 3 + 1] ** 2) / Math.max(1, n - 1)); }
  const pasa = (sx, sy) => { const B = new Float32Array(N * 3), V = new Float32Array(N); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = j * w + i, g0 = A[c * 3 + 1], u = W[c] > 0 ? 1 / (tol * g0 + er[c] + 1e-3) : 0; let s = 0, a = 0, b = 0, g = 0; for (let d = -r; d <= r; d++) { const x = i + d * sx, y = j + d * sy; if (x < 0 || y < 0 || x >= w || y >= h) continue; const p = y * w + x; if (!W[p]) continue; const e = (A[p * 3 + 1] - g0) * u, k = W[p] * (1 - Math.abs(d) / (r + 1)) / (1 + e * e); s += k; a += A[p * 3] * k; b += A[p * 3 + 1] * k; g += A[p * 3 + 2] * k; } if (s > 0) { B[c * 3] = a / s; B[c * 3 + 1] = b / s; B[c * 3 + 2] = g / s; V[c] = Math.min(1, s); } } A = B; W = V; };
  pasa(1, 0); pasa(0, 1); if (cielo || piso) { pasa(2, 0); pasa(0, 2); } for (let v = 0; v < 7; v++) { let falta = false; for (let c = 0; c < N; c++) if (!(W[c] > 0)) { falta = true; break; } if (!falta) break; pasa(1, 0); pasa(0, 1); }
  if (R.hay) { const { o, du, dv, n } = K; for (let c = 0; c < N; c++) if (!(W[c] > 0) && (!K.m || K.m[c])) { const i = c % w + 0.5, j = (c / w | 0) + 0.5; luzEn(R, o[0] + du[0] * i + dv[0] * j + n[0] * 0.15, o[1] + du[1] * i + dv[1] * j + n[1] * 0.15, o[2] + du[2] * i + dv[2] * j + n[2] * 0.15, n[0], n[1], n[2]); A[c * 3] = lr; A[c * 3 + 1] = lg; A[c * 3 + 2] = lb; W[c] = 1; } }   // detrás de un ropero de tres metros no hay vecinos: va la del aire
  if (REVISA) { K.fin = new Float32Array(N); for (let c = 0; c < N; c++) K.fin[c] = 0.2126 * A[c * 3] + 0.7152 * A[c * 3 + 1] + 0.0722 * A[c * 3 + 2]; }
  const d = new Uint16Array(N * 4); for (let c = 0; c < N; c++) { d[c * 4] = medio(A[c * 3]); d[c * 4 + 1] = medio(A[c * 3 + 1]); d[c * 4 + 2] = medio(A[c * 3 + 2]); d[c * 4 + 3] = W[c] > 0 ? 15360 : 0; } self.postMessage({ t: 'carta', id: R.id, k: K.k, gen, w, h, d }, [d.buffer]); }

// ---------- el trabajo: primero lo grueso de todos, después lo fino, empezando por donde está la cámara ----------
// Puede haber varios obreros a la vez: cada uno calcula las sondas de algunos ambientes (luz.js le pasa a los demás lo que cada uno va sacando) y una parte de los mapas.
let TRABAJO = null, andando = false, GEN = 0, REVISA = false; const ESPERAN = new Map(), P2 = Float64Array.from({ length: 32 }, (_, e) => 2 ** (e - 15)), entero = h => { const e = h >> 10 & 31, m = h & 1023, v = e ? P2[e] * (1 + m / 1024) : m * 2 ** -24; return h & 0x8000 ? -v : v; };
function usar(R, d) { const N = R.n[0] * R.n[1] * R.n[2], F = R.F; for (let c = 0; c < N; c++) for (let k = 0; k < 4; k++) { F[c * 12 + k] = entero(d[c * 4 + k]); F[c * 12 + 4 + k] = entero(d[(N + c) * 4 + k]); F[c * 12 + 8 + k] = entero(d[(2 * N + c) * 4 + k]); } R.hay = true; R.van++; }
function preparar(R, mio, gen) { const N = R.n[0] * R.n[1] * R.n[2]; R.F = new Float32Array(N * 12); if (mio) { R.D = new Float32Array(N * 12); R.I = new Float32Array(N * 12); } R.mala = R.sinAire ? new Uint8Array(R.sinAire) : new Uint8Array(N); R.nD = R.nI = R.van = 0; R.gen = gen; R.hay = false; R.co = Math.min(R.e[0], R.e[1], R.e[2]) * 0.5; R.manchas = manchasDe(R); R.umbral = 0.004 * R.nivel; AM.set(R.id, R); const e = ESPERAN.get(R.id); if (e && e.gen === gen) { usar(R, e.d); R.van = e.van; } }
function* todo(P, gen) { const L = P.L, C = P.calidad || {}, r0 = C.rayos || 64, t0 = Date.now(), de = P.de || 1, yo = P.yo || 0, mios = L.filter((_, i) => i % de === yo); for (const R of L) { preparar(R, mios.includes(R), gen); yield; }
  for (let v = 0; v < 4; v++) for (const R of mios) { yield* sondas(R, v, v ? r0 : 1); R.van++; mandarSondas(R, gen); }
  self.postMessage({ t: 'grueso', gen, ms: Date.now() - t0 });
  // los mapas se reparten parejo por tamaño (todos los obreros hacen la misma cuenta y cada uno toma los suyos)
  const cartas = [], carga = new Float64Array(de); for (const R of L) for (const K of R.cartas || []) { let m = 0; for (let i = 1; i < de; i++) if (carga[i] < carga[m]) m = i; carga[m] += K.w * K.h; if (m === yo) cartas.push([R, K]); }
  const vg = C.vueltas || 6, vs = Math.max(vg, ...L.map(R => R.vueltas || 0)); for (let v = 0; v < vs; v++) { for (const [R, K] of cartas) { if (v >= (R.vueltas || vg)) continue; while (R.van < 4) yield; yield* carta(R, K, v, R.finos || C.finos || 8); mandarCarta(R, K, gen); } if (v < 4) for (const R of mios) { yield* sondas(R, 4 + v, r0); mandarSondas(R, gen); } self.postMessage({ t: 'vuelta', gen, v: v + 1, de: vs, ms: Date.now() - t0 }); }
  // para la prueba fija: la luz de cada punto a la vista y qué parte de su medio cielo tiene libre (más de ochenta centímetros; cero si hay algo a menos de quince)
  if (REVISA) for (const [R, K] of cartas) { const N = K.w * K.h, li = new Float32Array(N), n = R.finos || C.finos || 8; for (let c = 0; c < N; c++) li[c] = K.nt[c] ? K.li[c] / n / K.nt[c] : -1; self.postMessage({ t: 'revision', gen, id: R.id, k: K.k, w: K.w, E: K.fin, li }, [K.fin.buffer, li.buffer]); }
  self.postMessage({ t: 'listo', gen, ms: Date.now() - t0 }); }
const canal = new MessageChannel(); canal.port1.onmessage = seguir;
function seguir() { if (!TRABAJO) { andando = false; return; } const t0 = performance.now(); while (performance.now() - t0 < 24) if (TRABAJO.next().done) { TRABAJO = null; break; } canal.port2.postMessage(0); }
self.onmessage = e => { const m = e.data;
  if (m.t === 'obra') { TRABAJO = null; armarArbol(m.P, m.A); }
  else if (m.t === 'calcular') { GEN = m.gen; REVISA = !!m.revisa; if (m.cielo) CI = m.cielo; if (m.sol) SOL = m.sol; if (m.suelo) SUELO = m.suelo; if (m.eci) ECI = m.eci; MA = m.mapa || null; for (const [id] of AM) if (!m.L.some(R => R.id === id) && !(m.quedan || []).includes(id)) AM.delete(id); sem = 123456789; TRABAJO = todo(m, m.gen); if (!andando) { andando = true; canal.port2.postMessage(0); } }
  else if (m.t === 'otra') { if (m.gen !== GEN) return; const R = AM.get(m.id); if (R && R.gen === m.gen) usar(R, m.d); else { const e = ESPERAN.get(m.id); ESPERAN.set(m.id, { ...m, van: (e && e.gen === m.gen ? e.van : 0) + 1 }); } }
  else if (m.t === 'parar') TRABAJO = null; };
