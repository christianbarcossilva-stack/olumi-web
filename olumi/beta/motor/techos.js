// Motor común · techos de recintos y de paredes cerradas (22/12, «construcción fácil tipo Sims»): plano, a un agua, a dos aguas y a cuatro aguas,
// con alero, pendiente y material a gusto, y claraboyas que se apoyan en el techo y le abren su hueco.
// Todo sale de unos pocos datos de la pieza: techo (la forma), pend (grados), alero (m), giroT (cuartos de vuelta), techoM y techoC (material y color).
// Un techo es una lista de «cuerpos»; cada cuerpo, una lista de faldones: { P: contorno en el piso, pl: [a, b, c] } con altura y = a·x + b·z + c.
// Una planta en L (o en T, o en U) se cubre con un cuerpo por brazo: donde se cruzan se forma solo el limahoya, como en una obra.
import { THREE } from './nucleo.js?v=d1201eb9';

export const FORMAS_TECHO = [['losa', 'Losa de hormigón (plano)'], ['chapa', 'Chapa (plano)'], ['una', 'A un agua, de chapa'], ['dos', 'A dos aguas, de tejas'], ['dosch', 'A dos aguas, de chapa'], ['cuatro', 'A cuatro aguas, de tejas'], ['cuatroch', 'A cuatro aguas, de chapa']];
export const INCLINADO = new Set(['una', 'dos', 'dosch', 'cuatro', 'cuatroch']);
export const pendDe = p => +p.pend || (p.techo === 'una' ? 10 : 25);
// lo que usa el dibujo nuevo: lo que ya estaba guardado con un techo de antes se sigue viendo exactamente igual
export const esNuevo = p => !!p.techo && (p.alero != null || !!p.techoM || !!p.giroT || /^cuatro/.test(p.techo));
const areaDe = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const dentro = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// recorta un contorno con el semiplano a·x + b·z + c >= 0
function recorta(P, a, b, c) { const out = [], v = P.map(q => a * q[0] + b * q[1] + c); for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; if (v[i] >= -1e-9) out.push(P[i]); if ((v[i] > 1e-9 && v[j] < -1e-9) || (v[i] < -1e-9 && v[j] > 1e-9)) { const t = v[i] / (v[i] - v[j]); out.push([P[i][0] + (P[j][0] - P[i][0]) * t, P[i][1] + (P[j][1] - P[i][1]) * t]); } }
  const lim = out.filter((q, i) => { const r = out[(i + 1) % out.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-4; }); return lim.length > 2 && Math.abs(areaDe(lim)) > 1e-3 ? lim : null; }
// corre un contorno hacia afuera una distancia d (con las esquinas en punta)
export function agranda(P, d) { if (!d) return P.map(q => [...q]); const s = areaDe(P) > 0 ? 1 : -1, n = P.length, N = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [s * (b[1] - a[1]) / l, -s * (b[0] - a[0]) / l]; });
  return P.map((c, i) => { const n1 = N[(i - 1 + n) % n], n2 = N[i], k = Math.max(0.25, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [c[0] + d * (n1[0] + n2[0]) / k, c[1] + d * (n1[1] + n2[1]) / k]; }); }
const convexo = P => { const s = Math.sign(areaDe(P)); for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = P[(i + 2) % n]; if (((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) * s < -1e-6) return false; } return true; };
// ejes del lado más largo
function ejes(P) { let la = null; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!la || l > la.l + 1e-6) la = { a, b, l }; } const ux = (la.b[0] - la.a[0]) / la.l, uz = (la.b[1] - la.a[1]) / la.l; return { aL: q => [q[0] * ux + q[1] * uz, -q[0] * uz + q[1] * ux], aM: q => [q[0] * ux - q[1] * uz, q[0] * uz + q[1] * ux] }; }
// los rectángulos más grandes que entran en una planta de esquinas rectas (los brazos de una L); null si alguna pared va en diagonal
function brazos(L) { const n = L.length; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n]; if (Math.min(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) > 0.03) return null; }
  const unicos = k => [...new Set(L.map(q => Math.round(q[k] * 50) / 50))].sort((a, b) => a - b), X = unicos(0), Z = unicos(1), ok = (i, j) => dentro((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2, L), out = []; if (X.length > 14 || Z.length > 14) return null;
  for (let i0 = 0; i0 < X.length - 1; i0++) for (let i1 = i0; i1 < X.length - 1; i1++) for (let j0 = 0; j0 < Z.length - 1; j0++) for (let j1 = j0; j1 < Z.length - 1; j1++) { let todo = true; for (let i = i0; i <= i1 && todo; i++) for (let j = j0; j <= j1; j++) if (!ok(i, j)) { todo = false; break; } if (todo) out.push([i0, j0, i1, j1]); }
  return out.filter(r => !out.some(q => q !== r && q[0] <= r[0] && q[1] <= r[1] && q[2] >= r[2] && q[3] >= r[3])).map(r => [[X[r[0]], Z[r[1]]], [X[r[2] + 1], Z[r[1]]], [X[r[2] + 1], Z[r[3] + 1]], [X[r[0]], Z[r[3] + 1]]]); }

// los cuerpos de un techo: P es el eje de las paredes, H la altura de arriba de las paredes
export function cuerpos(p, P, H) { if (!P || P.length < 3) return []; const gr = (+p.grosor || 0.15) / 2, al = Math.max(0, p.alero ?? 0.3), fuera = agranda(P, gr), f = p.techo;
  if (!INCLINADO.has(f)) return [{ F: [{ P: agranda(fuera, al), pl: [0, 0, H] }] }];
  const tg = Math.tan(pendDe(p) * Math.PI / 180), E = ejes(P), L = fuera.map(E.aL), q = (p.giroT | 0) & 3, plano = (nu, nv, c) => { const [a, b] = E.aM([nu, nv]); return [a * tg, b * tg, c]; }, caja = R => { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [u, v] of R) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } return [u0, u1, v0, v1]; };
  // cada plano sube desde el borde de afuera de la pared (ahí vale H) hacia adentro
  if (f === 'una') { const [u0, u1, v0, v1] = caja(L), pl = [plano(0, 1, H - v0 * tg), plano(-1, 0, H + u1 * tg), plano(0, -1, H + v1 * tg), plano(1, 0, H - u0 * tg)][q]; return [{ F: [{ P: agranda(fuera, al), pl }] }]; }
  const R = convexo(L) ? [L] : brazos(L) || [((c) => [[c[0], c[2]], [c[1], c[2]], [c[1], c[3]], [c[0], c[3]]])(caja(L))], solo = R.length === 1;
  return R.map(r => { const Q = agranda(r, al).map(E.aM), [u0, u1, v0, v1] = caja(r); let pls;
    if (/^dos/.test(f)) { const largo = solo ? u1 - u0 >= v1 - v0 - 0.01 : u1 - u0 > v1 - v0; pls = largo !== !!(q & 1) ? [plano(0, 1, H - v0 * tg), plano(0, -1, H + v1 * tg)] : [plano(1, 0, H - u0 * tg), plano(-1, 0, H + u1 * tg)];
      // en una L o una T, la punta de un brazo que cae contra la pared de otro no lleva triángulo: termina en faldón y se forma la esquina
      if (!solo) { const lar = largo !== !!(q & 1), libre = w => L.some((a, i) => { const b = L[(i + 1) % L.length], k = lar ? 0 : 1, m = 1 - k, r0 = lar ? v0 : u0, r1 = lar ? v1 : u1; return Math.abs(a[k] - w) < 0.05 && Math.abs(b[k] - w) < 0.05 && Math.abs(Math.min(a[m], b[m]) - r0) < 0.05 && Math.abs(Math.max(a[m], b[m]) - r1) < 0.05; }); if (lar) { if (!libre(u0)) pls.push(plano(1, 0, H - u0 * tg)); if (!libre(u1)) pls.push(plano(-1, 0, H + u1 * tg)); } else { if (!libre(v0)) pls.push(plano(0, 1, H - v0 * tg)); if (!libre(v1)) pls.push(plano(0, -1, H + v1 * tg)); } } }
    else { const s = areaDe(r) > 0 ? 1 : -1; pls = r.map((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nu = -s * (b[1] - a[1]) / l, nv = s * (b[0] - a[0]) / l; return plano(nu, nv, H - (a[0] * nu + a[1] * nv) * tg); }); }
    pls = pls.filter((m, i) => !pls.slice(0, i).some(o => Math.hypot(o[0] - m[0], o[1] - m[1]) < 1e-6 && Math.abs(o[2] - m[2]) < 1e-4));
    // cada faldón es la parte del cuerpo donde su plano es el más bajo
    const F = []; pls.forEach((m, i) => { let C = Q; for (let j = 0; j < pls.length && C; j++) if (j !== i) C = recorta(C, pls[j][0] - m[0], pls[j][1] - m[1], pls[j][2] - m[2]); if (C) F.push({ P: C, pl: m }); });
    return { F, brazo: !solo }; }); }
// altura y pendiente del techo en un punto (la cara de abajo del faldón), o null si ahí no hay techo
export function alturaEn(C, x, z, otra) { let m = null; for (const c of C) for (const f of c.F) if (dentro(x, z, f.P)) { const y = f.pl[0] * x + f.pl[1] * z + f.pl[2]; if (!m || y > m.y) m = { y, pl: f.pl, f }; } return m || (otra ? null : alturaEn(C, x + 1.3e-4, z + 0.9e-4, true)); }   // justo en la cumbrera, el punto cae entre dos faldones: se mira al lado
export const cumbre = C => { let m = -Infinity; for (const c of C) for (const f of c.F) for (const [x, z] of f.P) m = Math.max(m, f.pl[0] * x + f.pl[1] * z + f.pl[2]); return m; };
export const grosorTecho = p => INCLINADO.has(p.techo) ? 0.08 : p.techo === 'chapa' ? 0.08 : p.techo === 'yeso' ? 0.04 : 0.2;
// contorno del hueco de una claraboya
export const huecoClaraboya = q => { const w = (+q.ancho || 1.2) / 2, d = (+q.fondo || 1.2) / 2, c = Math.cos(q.r || 0), s = Math.sin(q.r || 0); return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [(q.x || 0) + x * c + z * s, (q.z || 0) - x * s + z * c]); };

// ---------- el dibujo ----------
// K: { arriba, abajo, canto, muro(i) → material de la pared i por fuera y por dentro }; claras: contornos de las claraboyas
export function dibujar(g, p, P, H, K, claras = []) { const C = cuerpos(p, P, H), e = grosorTecho(p), R = new THREE.Group(); R.userData.techo = true;
  // todo lo del mismo material va en una sola malla (un techo son tres o cuatro dibujos, no quince)
  const G = new Map(), malla = (T, m) => { if (!T.v.length) return; const A = G.get(m) || G.set(m, { v: [], u: [], n: [] }).get(m); for (const v of T.v) A.v.push(v); for (const v of T.u) A.u.push(v); if (T.n) for (const v of T.n) A.n.push(v); else for (let k = 0; k < T.v.length; k += 9) { const V = T.v, ax = V[k + 3] - V[k], ay = V[k + 4] - V[k + 1], az = V[k + 5] - V[k + 2], bx = V[k + 6] - V[k], by = V[k + 7] - V[k + 1], bz = V[k + 8] - V[k + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1; for (let q = 0; q < 3; q++) A.n.push(nx / l, ny / l, nz / l); } };
  const arr = { v: [], u: [] }, aba = { v: [], u: [] }, can = { v: [], u: [] }, cua = (T, a, b, c, d, n) => { if (n) { const e1 = b.map((v, i) => v - a[i]), e2 = c.map((v, i) => v - a[i]), e3 = d.map((v, i) => v - a[i]), cr = (p, q) => (p[1] * q[2] - p[2] * q[1]) * n[0] + (p[0] * q[1] - p[1] * q[0]) * n[2]; if (cr(e1, e2) + cr(e2, e3) < 0) [b, d] = [d, b]; }   /* que mire para afuera */ const u = q => Math.hypot(q[0] - a[0], q[2] - a[2]); for (const q of [a, b, c, a, c, d]) { T.v.push(...q); T.u.push(u(q), q[1]); } };
  for (const cu of C) for (const f of cu.F) { const [a, b, c] = f.pl, y = q => a * q[0] + b * q[1] + c, gl = Math.hypot(a, b), su = gl > 1e-6 ? [a / gl, b / gl] : [0, 1], k = Math.sqrt(1 + gl * gl), uv = q => [q[0] * su[1] - q[1] * su[0], (q[0] * su[0] + q[1] * su[1]) * k];
    let Q = f.P; if (areaDe(Q) < 0) Q = [...Q].reverse();   // siempre con el mismo sentido: así los triángulos miran para arriba
    const hs = claras.filter(h => h.every(v => dentro(v[0], v[1], Q))).map(h => areaDe(h) > 0 ? [...h].reverse() : h), v2 = h => h.map(q => new THREE.Vector2(q[0], q[1])), T = THREE.ShapeUtils.triangulateShape(v2(Q), hs.map(v2)), V = [...Q, ...hs.flat()];
    for (const t of T) { let [i, j, l] = t; const A = V[i], B = V[j], D = V[l]; if ((B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) > 0) [j, l] = [l, j]; for (const n of [i, j, l]) { const q = V[n]; arr.v.push(q[0], y(q) + e, q[1]); arr.u.push(...uv(q)); } for (const n of [i, l, j]) { const q = V[n]; aba.v.push(q[0], y(q), q[1]); aba.u.push(...uv(q)); } }
    for (const [L, hueco] of [[Q, false], ...hs.map(h => [h, true])]) for (let i = 0; i < L.length; i++) { const q = L[i], r = L[(i + 1) % L.length]; if (!hueco && cu.F.some(o => o !== f && [q, r].every(w => Math.abs(o.pl[0] * w[0] + o.pl[1] * w[1] + o.pl[2] - y(w)) < 1e-3))) continue;   // la arista que comparte con otro faldón no lleva canto
        cua(can, [r[0], y(r), r[1]], [q[0], y(q), q[1]], [q[0], y(q) + e, q[1]], [r[0], y(r) + e, r[1]]); } }
  malla(arr, K.arriba); malla(aba, K.abajo); malla(can, K.canto);
  // cumbreras y limatesas: el caballete que tapa la unión de dos faldones
  if (INCLINADO.has(p.techo)) for (const cu of C) for (let i = 0; i < cu.F.length; i++) for (let j = i + 1; j < cu.F.length; j++) { const A = cu.F[i], B = cu.F[j], com = A.P.filter(q => Math.abs(B.pl[0] * q[0] + B.pl[1] * q[1] + B.pl[2] - A.pl[0] * q[0] - A.pl[1] * q[1] - A.pl[2]) < 1e-3); if (com.length < 2) continue;
      let a = com[0], b = com[1]; for (const s of com) for (const t of com) if (Math.hypot(s[0] - t[0], s[1] - t[1]) > Math.hypot(a[0] - b[0], a[1] - b[1])) { a = s; b = t; } const y = q => A.pl[0] * q[0] + A.pl[1] * q[1] + A.pl[2] + e, va = new THREE.Vector3(a[0], y(a), a[1]), vb = new THREE.Vector3(b[0], y(b), b[1]), l = va.distanceTo(vb); if (l < 0.05) continue;
      const c0 = new THREE.CylinderGeometry(0.085, 0.085, l, 8, 1), c = c0.toNonIndexed(), medio = va.clone().add(vb).multiplyScalar(0.5); c.applyMatrix4(new THREE.Matrix4().compose(medio, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize()), new THREE.Vector3(1, 1, 1))); malla({ v: c.attributes.position.array, u: c.attributes.uv.array, n: c.attributes.normal.array }, K.canto); c0.dispose(); c.dispose(); }
  // la pared sube hasta el techo (los triángulos de las puntas y el lado alto)
  if (INCLINADO.has(p.techo)) { const gr = (+p.grosor || 0.15) / 2, n = P.length, s = areaDe(P) > 0 ? 1 : -1; for (let i = 0; i < n; i++) { if (K.sin && K.sin(i)) continue; const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = s * dz, nz = -s * dx, S = [0, l];
      for (const cu of C) for (const f of cu.F) for (let q = 0; q < f.P.length; q++) { const c = f.P[q], d = f.P[(q + 1) % f.P.length], ex = d[0] - c[0], ez = d[1] - c[1], de = dx * ez - dz * ex; if (Math.abs(de) < 1e-9) continue; const wx = c[0] - a[0], wz = c[1] - a[1], t = (wx * ez - wz * ex) / de, u = (wx * dz - wz * dx) / de; if (t > 0.01 && t < l - 0.01 && u >= -1e-6 && u <= 1 + 1e-6) S.push(t); }
      const S2 = [...new Set(S.map(t => Math.round(t * 1000) / 1000))].sort((q, r) => q - r), alt = t => { const h = alturaEn(C, a[0] + dx * t + nx * -0.001, a[1] + dz * t + nz * -0.001); return h ? h.y : H; }, Y = S2.map(t => alt(Math.min(l - 0.002, Math.max(0.002, t)))); if (Math.max(...Y) - H < 0.03) continue;
      for (const lado of [1, -1]) { const T = { v: [], u: [] }, o = gr * lado, pt = (t, y) => [a[0] + dx * t + nx * o, y, a[1] + dz * t + nz * o]; for (let q = 0; q < S2.length - 1; q++) { const [t0, t1, y0, y1] = [S2[q], S2[q + 1], Y[q], Y[q + 1]], ex = v => v === 0 ? (lado > 0 ? -gr : gr) : v === l ? (lado > 0 ? l + gr : l - gr) : v, A = pt(ex(t0), H), B = pt(ex(t1), H), D = pt(ex(t1), Math.max(H, y1)), F = pt(ex(t0), Math.max(H, y0)); cua(T, A, B, D, F, [nx * lado, 0, nz * lado]); }
        malla(T, K.muro(i, lado > 0)); } } }
  for (const [m, T] of G) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(T.v, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(T.u, 2)); const k = new THREE.Mesh(q, m); k.castShadow = k.receiveShadow = true; k.userData.techo = true; R.add(k); }
  g.add(R); return { C, e }; }
