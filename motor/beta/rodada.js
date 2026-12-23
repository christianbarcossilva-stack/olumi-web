// Motor común · cómo rueda un camión con semirremolque. Son cuentas sueltas, sin dibujo: con esto transito.js arma el recorrido entero de cada camión antes de que arranque, una pose cada medio metro.
// Adelante manda el eje de la dirección: el tractor va atrás de él y el semi atrás del perno, cortando un poco la curva. Marcha atrás mandan los ejes del semi, y el tractor queda quebrado lo que pide la curva.
// Rumbo h: el camión mira hacia (cos h, -sen h). Las medidas van en metros desde el medio del semirremolque, con el camión derecho.
export const PASO = 0.5, PERNO = 4.9, DIRECCION = 7.93, TRACCION = 4.35, EJES = -3.8, TROMPA = 9.36, COLA = -6.16, ANCHO = 2.6;
const LF = DIRECCION - TRACCION, LP = PERNO - TRACCION, LT = PERNO - EJES;
// los círculos que cubren al camión (dónde van y su radio): cuatro el semi, dos el tractor
export const R = 1.42, SEMI = [-4.8, -2.2, 0.4, 3], TRACTOR = [5.4, 7.95];

// ---------- caminos: una línea quebrada con las esquinas dobladas como dobla un volante ----------
// la curva de un cambio de rumbo (g, en radianes) con radio r, y k metros para poner y k para sacar el volante. Sale del origen hacia +x; t: cuánto antes de la esquina empieza y cuánto después termina
const GUARDA = new Map();
function curva(g, r, k) { const id = g.toFixed(3) + '|' + r + '|' + k; if (GUARDA.has(id)) return GUARDA.get(id); const s = Math.sign(g), G = Math.abs(g), m = Math.min(1 / r, G / k), L = G / m + k, n = Math.max(8, Math.ceil(L / 0.4)), P = [[0, 0]]; let a = 0, x = 0, z = 0;
  for (let i = 0; i < n; i++) { const q = (i + 0.5) * L / n, c = m * Math.min(1, q / k, (L - q) / k); a += c * L / n / 2; x += Math.cos(a) * L / n; z += Math.sin(a) * L / n; a += c * L / n / 2; P.push([x, z * s]); }
  const t = Math.abs(z / Math.sin(G)), o = { P, t }; if (GUARDA.size > 400) GUARDA.clear(); GUARDA.set(id, o); return o; }
// V: los vértices. r(giro) da el radio que se quiere; si no entra, la curva se achica. Devuelve puntos cada PASO metros, y adónde cae cada vértice
export function camino(V, radio = 11, k = 4) { const Q = [V[0]], n = V.length, dir = [], lar = []; for (let i = 1; i < n; i++) { const x = V[i][0] - V[i - 1][0], z = V[i][1] - V[i - 1][1], l = Math.hypot(x, z) || 1e-6; dir.push([x / l, z / l]); lar.push(l); }
  const C = []; for (let i = 1; i < n - 1; i++) { const a = dir[i - 1], b = dir[i], g = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); C[i] = Math.abs(g) < 0.004 ? null : Math.abs(g) > 2.9 ? null : curva(g, radio, k); }
  const cabe = (i, j) => { const l = lar[Math.min(i, j)], ti = C[i] ? C[i].t : 0, tj = C[j] ? C[j].t : 0; return ti + tj <= l ? 1 : l / (ti + tj); };
  for (let i = 1; i < n - 1; i++) { if (!C[i]) { Q.push(V[i]); continue; } const f = Math.min(cabe(i, i - 1), cabe(i, i + 1)) * 0.999, [dx, dz] = dir[i - 1], x0 = V[i][0] - dx * C[i].t * f, z0 = V[i][1] - dz * C[i].t * f; for (const [u, w] of C[i].P) Q.push([x0 + (u * dx - w * dz) * f, z0 + (u * dz + w * dx) * f]); }
  Q.push(V[n - 1]); return parejo(Q); }
// los mismos puntos, cada PASO metros
export function parejo(Q) { const out = [Q[0].slice()]; let falta = PASO; for (let i = 1; i < Q.length; i++) { let [ax, az] = Q[i - 1]; const [bx, bz] = Q[i]; let l = Math.hypot(bx - ax, bz - az); while (l >= falta) { const f = falta / l; ax += (bx - ax) * f; az += (bz - az) * f; out.push([ax, az]); l -= falta; falta = PASO; } falta -= l; }
  const u = out[out.length - 1], f = Q[Q.length - 1]; if (Math.hypot(u[0] - f[0], u[1] - f[1]) > 0.05) out.push(f.slice()); return out; }

// ---------- poses: [x, z, rumbo del semi, rumbo del tractor], sin saltos de vuelta entera ----------
const rumbo = (x, z, cerca) => { let a = Math.atan2(-z, x); while (a - cerca > Math.PI) a -= Math.PI * 2; while (a - cerca < -Math.PI) a += Math.PI * 2; return a; };
export const ojo = ([x, z, h, t], d) => d > PERNO ? [x + PERNO * Math.cos(h) + (d - PERNO) * Math.cos(t), z - PERNO * Math.sin(h) - (d - PERNO) * Math.sin(t)] : [x + d * Math.cos(h), z - d * Math.sin(h)];   // un punto del camión, a d metros del medio
// adelante: el eje de la dirección pasa por los puntos de P. Sale de la pose p0 (el primer punto de P es donde ya está ese eje)
export function adelante(P, p0) { let [, , h, t] = p0, [tx, tz] = ojo(p0, TRACCION), [ex, ez] = ojo(p0, EJES); const out = [p0]; for (let i = 1; i < P.length; i++) { const [fx, fz] = P[i]; let dx = fx - tx, dz = fz - tz, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; tx = fx - dx * LF; tz = fz - dz * LF; t = rumbo(dx, dz, t); const px = tx + dx * LP, pz = tz + dz * LP;
    dx = px - ex; dz = pz - ez; l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; ex = px - dx * LT; ez = pz - dz * LT; h = rumbo(dx, dz, h); out.push([px - PERNO * dx, pz - PERNO * dz, h, t]); } return out; }
// atrás: los ejes del semi pasan por los puntos de P; el tractor mira para donde se mueve el perno
export function atras(P, p0) { const n = P.length, H = [], K = [], out = []; let h = p0[2], t = p0[3]; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; h = rumbo(a[0] - b[0], a[1] - b[1], h); H.push(h); K.push([P[i][0] + LT * Math.cos(h), P[i][1] - LT * Math.sin(h)]); }
  for (let i = 0; i < n; i++) { const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)]; t = rumbo(a[0] - b[0], a[1] - b[1], t); out.push([P[i][0] - EJES * Math.cos(H[i]), P[i][1] + EJES * Math.sin(H[i]), H[i], t]); } return out; }
export const derecho = (x, z, h) => [x, z, h, h];
// los seis círculos de una pose, en D desde o
export function circulos([x, z, h, t], D, o) { const c = Math.cos(h), s = Math.sin(h), e = Math.cos(t), f = Math.sin(t); let i = o; for (const d of SEMI) { D[i++] = x + d * c; D[i++] = z - d * s; } for (const d of TRACTOR) { D[i++] = x + PERNO * c + (d - PERNO) * e; D[i++] = z - PERNO * s - (d - PERNO) * f; } }
