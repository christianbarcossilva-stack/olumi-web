// Motor común (beta) · materiales de obra (22/12, Christian: «llegar al realismo de las obras… construcción fácil tipo Sims»).
// Ladrillo, bloque, revoque, hormigón, pisos, chapas, tejas y vidrios, dibujados en el momento: ni fotos ni archivos de terceros.
// Cada uno trae color, relieve y brillo propios, con sus medidas reales (en metros).
//
// Cómo se usan: materialDe('ladrillo', '#a8553a', opciones) o MATERIALES.find(…).material(color). El dibujo NO usa las UV de la malla: sale en la
// placa de video de la posición en el mundo y de hacia dónde mira la cara. Por eso el mismo material sirve en una pared, un piso o un faldón, siempre a escala.
// Para que no se note la repetición, cada pieza (ladrillo, placa, tabla) elige al azar una de las dibujadas y un tono apenas distinto; lo que no tiene
// piezas (revoque, asfalto) mezcla dos lugares de su dibujo, con manchas grandes del mundo encima.
// Los id quedan guardados en las maquetas: no se cambian.
import * as THREE from 'three';

const FINO = !matchMedia('(pointer:coarse)').matches, TAU = Math.PI * 2;
const azar = s => { let x = (Math.abs(s | 0) % 2147483646) + 1; for (let i = 0; i < 4; i++) x = (x * 16807) % 2147483647; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
const frac = v => v - Math.floor(v), lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, suave = (a, b, v) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// ruido que empalma en los bordes: fx × fy manchas en el lienzo de N × N, con «oct» vueltas cada vez más finas (0 a 1, promedio 0,5)
function ruido(N, fx, fy, oct, s) { const R = azar(s), o = new Float32Array(N * N); let amp = 0.5, tot = 0;
  for (let k = 0; k < oct && fx <= N && fy <= N; k++) { const G = new Float32Array(fx * fy); for (let i = 0; i < G.length; i++) G[i] = R(); tot += amp;
    const I0 = new Uint16Array(N), I1 = new Uint16Array(N), Q = new Float32Array(N); for (let x = 0; x < N; x++) { const u = x * fx / N, i = u | 0, f = u - i; I0[x] = i % fx; I1[x] = (i + 1) % fx; Q[x] = f * f * (3 - 2 * f); }
    for (let y = 0; y < N; y++) { const v = y * fy / N, j = v | 0, f = v - j, t = f * f * (3 - 2 * f), a = (j % fy) * fx, b = ((j + 1) % fy) * fx;
      for (let x = 0, w = y * N; x < N; x++) { const i0 = I0[x], i1 = I1[x], q = Q[x], p0 = G[a + i0] + (G[a + i1] - G[a + i0]) * q, p1 = G[b + i0] + (G[b + i1] - G[b + i0]) * q; o[w + x] += (p0 + (p1 - p0) * t) * amp; } }
    fx *= 2; fy *= 2; amp *= 0.5; }
  for (let i = 0; i < o.length; i++) o[i] /= tot; return o; }

// ---------- el dibujo de cada material ----------
// Un material dice: metros [ancho, alto] que cubre el dibujo; piezas [columnas, filas] que trae (sin piezas = parejo); trabado: cuánto se corre cada fila por medio
// (−1 = al azar, como las tablas de un piso); junta (m), hondo (m) y bisel (m) de la junta; y px(q, S), que pinta cada punto de la pieza:
// q = { x, y: metros dentro de la pieza; X, Y: metros dentro del dibujo; w, h: su tamaño; a: azar de la pieza (0 a 1); i: índice del punto; d: metros hasta el borde;
//       t: tono; h2: altura en m; r: aspereza; c: [r, g, b] que multiplica; borde: corre el borde (piezas irregulares) }
const RU = (N, id) => { const M = new Map(); return (fx, fy = fx, oct = 4) => { const k = fx + ',' + fy + ',' + oct; if (!M.has(k)) M.set(k, ruido(N, Math.min(fx, N), Math.min(fy, N), oct, k.length * 71 + fx * 13 + fy * 7 + id.length * 97)); return M.get(k); }; };
// Se dibuja de a tandas (es un generador): así, al abrir una maqueta o elegir un material, la pantalla no se traba.
function* dibujando(D, N) { const [W, H] = D.metros, [nx, ny] = D.piezas || [1, 1], pw = W / nx, ph = H / ny, n2 = N * N, col = new Uint8Array(n2 * 4), alt = new Float32Array(n2), dat = new Uint8Array(n2 * 4), S = { D, ru: RU(N, D.id), N }, R = azar(D.id.length * 131 + 7), A = Array.from({ length: nx * ny }, () => R());
  if (D.antes) D.antes(S); const j2 = (D.junta || 0) / 2, bis = Math.max(D.bisel || 0.002, 1.2 * W / N), q = { c: [1, 1, 1] }, gj = D.junta ? S.ru(64, 64, 3) : null;
  yield; for (let y = 0; y < N; y++) { if (y % 16 === 15) yield; const Y = (y + 0.5) / N * H, fj = Math.min(ny - 1, Y / ph | 0); for (let x = 0; x < N; x++) { const X = (x + 0.5) / N * W, fi = Math.min(nx - 1, X / pw | 0), i = y * N + x;
      q.x = X - fi * pw; q.y = Y - fj * ph; q.w = pw; q.h = ph; q.a = A[fj * nx + fi]; q.i = i; q.X = X; q.Y = Y; q.d = Math.min(q.x, pw - q.x, q.y, ph - q.y) - j2; q.t = 1; q.h2 = 0; q.r = D.rug ?? 0.9; q.c[0] = q.c[1] = q.c[2] = 1; q.borde = 0; D.px(q, S);
      let m = 1; if (D.junta) { m = suave(-0.4 * bis, 0.6 * bis, q.d + q.borde); alt[i] = q.h2 * m + (m - 1) * (D.hondo || 0.004) + (1 - m) * (gj[i] - 0.5) * 0.0012; const g = 0.9 + gj[i] * 0.2; for (let k = 0; k < 3; k++) q.c[k] = q.c[k] * q.t * m + g * (1 - m); q.r = q.r * m + (D.rugJ ?? 0.95) * (1 - m); } else { alt[i] = q.h2; for (let k = 0; k < 3; k++) q.c[k] *= q.t; }
      for (let k = 0; k < 3; k++) col[i * 4 + k] = lim(q.c[k] * 186, 0, 255); col[i * 4 + 3] = 255; dat[i * 4 + 2] = lim(q.r * 255, 0, 255); dat[i * 4 + 3] = m * 255; } }
  const ex = N / W / 2, ey = N / H / 2, f = D.fuerza || 1;   // relieve → hacia dónde mira cada punto (pendiente en metros por metro)
  yield; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (alt[y * N + (x + 1) % N] - alt[y * N + (x + N - 1) % N]) * ex * f, dy = (alt[((y + 1) % N) * N + x] - alt[((y + N - 1) % N) * N + x]) * ey * f, l = Math.hypot(dx, dy, 1); dat[i * 4] = lim(128 - dx / l * 127, 0, 255); dat[i * 4 + 1] = lim(128 - dy / l * 127, 0, 255); }
  return { col, dat }; }
function dibujar(D, N) { const g = dibujando(D, N); let r; while (!(r = g.next()).done); return r.value; }
// ayudas de dibujo
const tinte = (q, r, g, b) => { q.c[0] *= r; q.c[1] *= g; q.c[2] *= b; };
const veta = (S, i, y, a) => { const g = S.ru(2, 24, 4)[i], f = S.ru(4, 256, 2)[i], w = S.ru(3, 48, 4)[i]; return 0.5 + 0.07 * Math.sin(y * 170 + g * 24 + a * 40) + (w - 0.5) * 0.6 + (f - 0.5) * 0.7; };
const onda = { trapezoidal: t => t < 0.56 ? 0 : t < 0.64 ? (t - 0.56) / 0.08 : t < 0.86 ? 1 : 1 - (t - 0.86) / 0.14, acanalada: t => 0.5 - 0.5 * Math.cos(t * TAU) };
const chapaPx = (perf, paso, alto) => (q, S) => { const t = (q.X / paso) % 1, h = onda[perf](t), n = S.ru(6, 3, 4)[q.i]; q.h2 = h * alto; q.t = (0.9 + 0.1 * h) * (0.97 + 0.06 * n); q.r = (S.D.rug ?? 0.45) + (n - 0.5) * 0.12;
  // tornillos en cada cresta (o cada dos ondas), cada 1,5 m, con una chorreadura apenas marcada debajo
  const cx = perf === 'acanalada' ? 0.5 : 0.75, k = Math.floor(q.X / paso), dx = (t - cx) * paso, dy = ((q.Y + 0.4) % 1.5) - 0.75, d = Math.hypot(dx, dy); if (perf !== 'acanalada' || k % 4 === 0) { if (d < 0.009) { q.t = 0.62; q.h2 += 0.003; q.r = 0.4; } else if (d < 0.015) q.t *= 0.72; else if (Math.abs(dx) < 0.004 && dy < 0 && dy > -0.3) q.t *= 1 - 0.07 * (1 + dy / 0.3); } };
// piedritas (monolítico, asfalto, pedregullo): n × n granos, cada uno con su color y su tamaño; devuelve por punto [cuán adentro del grano, cuál]
function piedras(S, n, s, r0 = 0.25, r1 = 0.55) { const N = S.N, R = azar(s), P = []; for (let i = 0; i < n * n; i++) P.push([R(), R(), r0 + R() * (r1 - r0), R()]); const o = new Float32Array(N * N), k = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * n / N, v = y * n / N, i0 = u | 0, j0 = v | 0; let mejor = -9, cual = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = P[((j0 + b + n) % n) * n + (i0 + a + n) % n], dx = i0 + a + c[0] - u, dy = j0 + b + c[1] - v, an = c[3] * 6, co = Math.cos(an), se = Math.sin(an), p = dx * co + dy * se, r = (dy * co - dx * se) * 1.35, e = c[2] - Math.max(Math.abs(p) * 0.8 + Math.abs(r) * 0.55, Math.abs(r) * 0.95); if (e > mejor) { mejor = e; cual = c[3]; } } o[y * N + x] = mejor; k[y * N + x] = cual; } return [o, k]; }
const LISTA = [
  // ---------- mampostería ----------
  { id: 'ladrillo', nombre: 'Ladrillo visto', grupo: 'Ladrillo y bloque', usos: ['pared'], color: '#96604e', juntaC: '#b9b2a6', metros: [1.0, 0.6], piezas: [4, 8], trabado: 0.5, junta: 0.012, hondo: 0.007, bisel: 0.003, rug: 0.92, vario: 0.13, tono2: [1.08, 0.97, 0.9],
    px(q, S) { const n = S.ru(24, 24, 4)[q.i], f = S.ru(160, 160, 2)[q.i]; q.t = 0.92 + (n - 0.5) * 0.3 + (f - 0.5) * 0.2; q.h2 = (n - 0.5) * 0.0025 + (f - 0.5) * 0.0012; q.borde = (n - 0.5) * 0.004; if (q.a > 0.86) tinte(q, 0.74, 0.74, 0.8); if (f > 0.78) q.t *= 0.75; } },
  { id: 'ladrilloCampo', nombre: 'Ladrillo de campo', grupo: 'Ladrillo y bloque', usos: ['pared'], color: '#93624f', juntaC: '#b7a994', metros: [1.0, 0.52], piezas: [4, 8], trabado: 0.5, junta: 0.018, hondo: 0.008, bisel: 0.006, rug: 0.96, vario: 0.2, tono2: [1.12, 0.94, 0.84],
    px(q, S) { const n = S.ru(18, 18, 5)[q.i], g = S.ru(7, 7, 3)[q.i], f = S.ru(128, 128, 2)[q.i]; q.t = 0.9 + (n - 0.5) * 0.55; q.borde = (g - 0.5) * 0.016 + (n - 0.5) * 0.009; q.h2 = (g - 0.5) * 0.008 + (n - 0.5) * 0.005 + (f - 0.5) * 0.0015; if (q.a > 0.7) { const k = suave(0, 0.12, q.x + (q.a - 0.7) * 0.1); tinte(q, 0.55 + 0.4 * k, 0.5 + 0.45 * k, 0.55 + 0.42 * k); } else if (q.a < 0.2) tinte(q, 1.12, 1.1, 1); } },
  { id: 'ticholo', nombre: 'Ticholo (ladrillo hueco)', grupo: 'Ladrillo y bloque', usos: ['pared'], color: '#a37059', juntaC: '#a9a59c', metros: [1.04, 0.52], piezas: [4, 4], trabado: 0.5, junta: 0.014, hondo: 0.006, bisel: 0.003, rug: 0.85, vario: 0.1, tono2: [1.05, 0.98, 0.93],
    px(q, S) { const n = S.ru(16, 16, 4)[q.i], y = (q.y - 0.012) / 0.0135, e = y - Math.floor(y), l = suave(0, 0.2, e) * (1 - suave(0.8, 1, e)); q.h2 = l * 0.0028; q.t = (0.84 + 0.12 * l) * (0.94 + n * 0.14); q.borde = (n - 0.5) * 0.003; if (q.a > 0.82) tinte(q, 0.86, 0.8, 0.78); } },   // el rayado del ticholo, para que agarre el revoque
  { id: 'bloque', nombre: 'Bloque de hormigón', grupo: 'Ladrillo y bloque', usos: ['pared'], color: '#a3a5a1', juntaC: '#8d8f8b', metros: [1.6, 0.8], piezas: [4, 4], trabado: 0.5, junta: 0.012, hondo: 0.006, bisel: 0.004, rug: 0.97, vario: 0.07,
    px(q, S) { const n = S.ru(8, 8, 4)[q.i], f = S.ru(200, 200, 2)[q.i]; q.t = 0.95 + (n - 0.5) * 0.18 + (f - 0.5) * 0.26; if (f > 0.7) { q.t *= 0.72; q.h2 = -0.002; } else q.h2 = (f - 0.5) * 0.002; q.borde = (f - 0.5) * 0.003; } },
  { id: 'bloquePintado', nombre: 'Bloque pintado', grupo: 'Ladrillo y bloque', usos: ['pared'], color: '#eceae4', juntaC: '', metros: [1.6, 0.8], piezas: [4, 4], trabado: 0.5, junta: 0.012, hondo: 0.004, bisel: 0.005, rug: 0.7, vario: 0.015,
    px(q, S) { const f = S.ru(200, 200, 2)[q.i]; q.t = 0.99 + (S.ru(8, 8, 3)[q.i] - 0.5) * 0.05; q.h2 = f > 0.72 ? -0.0014 : (f - 0.5) * 0.001; } },
  { id: 'piedra', nombre: 'Piedra laja', grupo: 'Ladrillo y bloque', usos: ['pared'], color: '#8f8a80', juntaC: '#5a564f', metros: [1.6, 0.64], piezas: [4, 8], trabado: -1, junta: 0.008, hondo: 0.014, bisel: 0.005, rug: 0.93, vario: 0.2, tono2: [1.1, 1, 0.86],
    px(q, S) { const n = S.ru(6, 20, 5)[q.i], g = S.ru(40, 90, 3)[q.i]; q.t = 0.86 + (n - 0.5) * 0.5 + (g - 0.5) * 0.24; q.h2 = q.a * 0.012 + (n - 0.5) * 0.012 + (g - 0.5) * 0.003; q.borde = (n - 0.5) * 0.012; } },
  // ---------- revoques ----------
  { id: 'revoqueFino', nombre: 'Revoque fino pintado', grupo: 'Revoque y pintura', usos: ['pared', 'techo'], color: '#eceae4', metros: [2, 2], rug: 0.86, macro: 0.045, pie: 0.1,
    px(q, S) { const n = S.ru(5, 5, 5)[q.i], f = S.ru(180, 180, 2)[q.i]; q.t = 1 + (n - 0.5) * 0.05 + (f - 0.5) * 0.025; q.h2 = (n - 0.5) * 0.0022 + (f - 0.5) * 0.00045; q.r += (n - 0.5) * 0.12; } },
  { id: 'revoqueGrueso', nombre: 'Revoque grueso', grupo: 'Revoque y pintura', usos: ['pared'], color: '#b1ada4', metros: [2, 2], rug: 0.98, macro: 0.1, pie: 0.16,
    px(q, S) { const n = S.ru(6, 6, 5)[q.i], f = S.ru(150, 150, 3)[q.i], b = S.ru(3, 22, 4)[q.i]; q.t = 0.97 + (n - 0.5) * 0.2 + (f - 0.5) * 0.28; q.h2 = (f - 0.5) * 0.0045 + (b - 0.5) * 0.004; if (f > 0.76) q.t *= 0.86; } },
  { id: 'bolseado', nombre: 'Bolseado (ladrillo pintado)', grupo: 'Revoque y pintura', usos: ['pared'], color: '#efece4', juntaC: '', metros: [1.0, 0.6], piezas: [4, 8], trabado: 0.5, junta: 0.02, hondo: 0.0045, bisel: 0.01, rug: 0.9, vario: 0.02, macro: 0.05, pie: 0.12,
    px(q, S) { const n = S.ru(14, 14, 5)[q.i], f = S.ru(120, 120, 2)[q.i]; q.t = 0.98 + (n - 0.5) * 0.1; q.h2 = (n - 0.5) * 0.005 + (f - 0.5) * 0.0012; q.borde = (n - 0.5) * 0.014; } },
  { id: 'texturado', nombre: 'Revestimiento texturado', grupo: 'Revoque y pintura', usos: ['pared'], color: '#cbc6bc', metros: [1.5, 1.5], rug: 0.95, macro: 0.04, pie: 0.12,
    px(q, S) { const v = S.ru(220, 7, 3)[q.i], f = S.ru(200, 200, 2)[q.i], k = suave(0.56, 0.68, v); q.h2 = -k * 0.0026 + (f - 0.5) * 0.0012; q.t = 1 - k * 0.13 + (f - 0.5) * 0.08; } },
  { id: 'durlock', nombre: 'Yeso (durlock) pintado', grupo: 'Revoque y pintura', usos: ['pared', 'techo'], color: '#f3f2ee', metros: [2, 2], rug: 0.78, macro: 0.015,
    px(q, S) { const f = S.ru(220, 220, 2)[q.i]; q.t = 1 + (f - 0.5) * 0.012; q.h2 = (f - 0.5) * 0.00022; } },
  { id: 'azulejo', nombre: 'Azulejo', grupo: 'Revoque y pintura', usos: ['pared'], color: '#f4f5f3', juntaC: '#c9cbc8', metros: [1.2, 1.2], piezas: [6, 6], junta: 0.003, hondo: 0.0015, bisel: 0.003, rug: 0.12, vario: 0.02,
    px(q, S) { q.h2 = (S.ru(8, 8, 3)[q.i] - 0.5) * 0.0012; } },
  // ---------- hormigón ----------
  { id: 'hormigonVisto', nombre: 'Hormigón visto (paneles)', grupo: 'Hormigón', usos: ['pared', 'techo'], color: '#aeb0ac', juntaC: '#83857f', metros: [2.4, 2.4], piezas: [1, 2], junta: 0.006, hondo: 0.003, bisel: 0.004, rug: 0.82, vario: 0.06, macro: 0.07, pie: 0.12,
    px(q, S) { const n = S.ru(5, 5, 5)[q.i], v = S.ru(14, 3, 4)[q.i], f = S.ru(200, 200, 2)[q.i], b = S.ru(150, 150, 1)[q.i]; q.t = 0.98 + (n - 0.5) * 0.2 + (v - 0.5) * 0.14 + (f - 0.5) * 0.07; q.h2 = (n - 0.5) * 0.002; if (b > 0.93 && n > 0.5) { q.t *= 0.8; q.h2 -= 0.002; }   // burbujas de aire
      for (const X of [0.3, 0.9, 1.5, 2.1]) for (const Y of [0.3, 0.9]) { const d = Math.hypot(q.x - X, q.y - Y); if (d < 0.016) { q.t = 0.45; q.h2 = -0.012; } else if (d < 0.024) { q.t *= 0.86; q.h2 -= 0.002; } else if (Math.abs(q.x - X) < 0.008 && q.y < Y && Y - q.y < 0.3) q.t *= 0.95; } } },   // los agujeros de los pasantes del encofrado
  { id: 'hormigonTablas', nombre: 'Hormigón visto (tablas)', grupo: 'Hormigón', usos: ['pared', 'techo'], color: '#b0b0aa', juntaC: '#8b8b84', metros: [2.4, 1.2], piezas: [1, 8], trabado: -1, junta: 0.004, hondo: 0.0035, bisel: 0.004, rug: 0.88, vario: 0.08, macro: 0.07, pie: 0.12,
    px(q, S) { const v = veta(S, q.i, q.Y, q.a), n = S.ru(6, 6, 4)[q.i]; q.t = 0.98 + (n - 0.5) * 0.16 + (v - 0.5) * 0.06; q.h2 = (v - 0.5) * 0.0016 + (q.a - 0.5) * 0.003; } },
  { id: 'hormigonAlisado', nombre: 'Hormigón alisado', grupo: 'Hormigón', usos: ['piso'], color: '#a9aba9', metros: [3, 3], rug: 0.5, macro: 0.1, corte: 5,
    px(q, S) { const n = S.ru(4, 4, 6)[q.i], g = S.ru(9, 9, 5)[q.i], f = S.ru(230, 230, 2)[q.i]; q.t = 0.99 + (n - 0.5) * 0.22 + (g - 0.5) * 0.12 + (f - 0.5) * 0.05; q.r = 0.48 + (g - 0.5) * 0.35; q.h2 = (n - 0.5) * 0.0008; } },
  { id: 'hormigonPeinado', nombre: 'Hormigón peinado (exterior)', grupo: 'Hormigón', usos: ['piso'], color: '#b3b3ad', metros: [2, 2], rug: 0.95, macro: 0.08, corte: 4,
    px(q, S) { const v = S.ru(5, 230, 2)[q.i], n = S.ru(6, 6, 4)[q.i]; q.t = 0.98 + (v - 0.5) * 0.16 + (n - 0.5) * 0.12; q.h2 = (v - 0.5) * 0.0024; } },
  // ---------- pisos ----------
  { id: 'porcelanato', nombre: 'Porcelanato 60 × 60', grupo: 'Pisos', usos: ['piso', 'pared'], color: '#c3c1bb', juntaC: '#8f8d88', metros: [2.4, 2.4], piezas: [4, 4], junta: 0.003, hondo: 0.0012, bisel: 0.002, rug: 0.2, vario: 0.025,
    px(q, S) { const n = S.ru(6, 6, 6)[q.i], v = S.ru(3, 3, 6)[q.i]; q.t = 0.99 + (n - 0.5) * 0.12 + 0.05 * (1 - suave(0, 0.035, Math.abs(v - 0.5))); q.r = 0.18 + (n - 0.5) * 0.12; } },
  { id: 'porcelanatoMadera', nombre: 'Porcelanato símil madera', grupo: 'Pisos', usos: ['piso', 'pared'], color: '#9a8873', juntaC: '#6f5a47', metros: [2.4, 1.6], piezas: [2, 8], trabado: 0.33, junta: 0.003, hondo: 0.0012, bisel: 0.002, rug: 0.38, vario: 0.09,
    px(q, S) { const v = veta(S, q.i, q.Y, q.a); q.t = 0.92 + (v - 0.5) * 0.24; q.h2 = (v - 0.5) * 0.0004; q.r = 0.36 + (v - 0.5) * 0.12; } },
  { id: 'ceramica', nombre: 'Cerámica 30 × 30', grupo: 'Pisos', usos: ['piso', 'pared'], color: '#d9d2c4', juntaC: '#a39c8f', metros: [1.2, 1.2], piezas: [4, 4], junta: 0.005, hondo: 0.0018, bisel: 0.004, rug: 0.34, vario: 0.035,
    px(q, S) { const n = S.ru(8, 8, 5)[q.i], f = S.ru(120, 120, 2)[q.i]; q.t = 0.98 + (n - 0.5) * 0.14 + (f - 0.5) * 0.05; q.h2 = (n - 0.5) * 0.0008; } },
  { id: 'baldosa', nombre: 'Baldosa de vereda (9 panes)', grupo: 'Pisos', usos: ['piso'], color: '#a9a8a2', juntaC: '#77766f', metros: [1.6, 1.6], piezas: [8, 8], junta: 0.004, hondo: 0.004, bisel: 0.003, rug: 0.93, vario: 0.09, macro: 0.08,
    px(q, S) { const p = q.w / 3, u = Math.min(q.x % p, p - q.x % p), v = Math.min(q.y % p, p - q.y % p), k = suave(0.002, 0.007, Math.min(u, v)), n = S.ru(20, 20, 4)[q.i], f = S.ru(220, 220, 2)[q.i]; q.h2 = (k - 1) * 0.004 + (f - 0.5) * 0.0007; q.t = (0.76 + 0.24 * k) * (0.97 + (n - 0.5) * 0.18 + (f - 0.5) * 0.14); } },
  { id: 'monolitico', nombre: 'Monolítico', grupo: 'Pisos', usos: ['piso', 'pared'], color: '#cfcac0', juntaC: '#8d897f', metros: [1.2, 1.2], piezas: [4, 4], junta: 0.0025, hondo: 0.0008, bisel: 0.002, rug: 0.24, vario: 0.02,
    antes(S) { S.p = piedras(S, 74, 5, 0.2, 0.55); S.p2 = piedras(S, 170, 9, 0.15, 0.4); }, px(q, S) { const e = S.p[0][q.i], k = S.p[1][q.i], e2 = S.p2[0][q.i], k2 = S.p2[1][q.i]; q.t = 0.97; if (e2 > 0.03) q.t = k2 < 0.4 ? 0.62 : k2 < 0.7 ? 1.1 : 0.82; if (e > 0.05) { q.t = 1; if (k < 0.25) tinte(q, 0.4, 0.4, 0.41); else if (k < 0.45) tinte(q, 0.86, 0.66, 0.52); else if (k < 0.72) tinte(q, 1.16, 1.16, 1.16); else tinte(q, 0.74, 0.73, 0.7); } } },
  { id: 'vinilico', nombre: 'Piso vinílico', grupo: 'Pisos', usos: ['piso'], color: '#a99a86', juntaC: '#7c654e', metros: [2.4, 1.44], piezas: [2, 8], trabado: -1, junta: 0.0014, hondo: 0.0008, bisel: 0.002, rug: 0.46, vario: 0.065, tono2: [1.035, 0.99, 0.945], fibra: [6, 460, 0.11, 0.16], macro: 0.025,
    px(q, S) { const a = S.ru(3, 40, 4)[q.i], f = S.ru(6, 180, 3)[q.i], g = S.ru(2, 7, 3)[q.i], y = q.y - q.h * (0.2 + q.a * 0.6), x = q.x - q.w * (0.15 + 0.7 * frac(q.a * 11)), r = 0.5 + 0.5 * Math.sin(Math.sqrt(y * y * 80 + x * x * 0.08) * 42 + (a - 0.5) * 9); q.t = 0.98 + (g - 0.5) * 0.09 + (a - 0.5) * 0.09 + (f - 0.5) * 0.08 - r * r * r * 0.045; q.h2 = (f - 0.5) * 0.00016; q.r = 0.46 + (f - 0.5) * 0.12; } },
  { id: 'roble', nombre: 'Tabla de roble', grupo: 'Pisos', usos: ['piso', 'pared', 'techo'], color: '#b39c80', juntaC: '#6b5a48', metros: [3.8, 1.52], piezas: [2, 8], trabado: -1, junta: 0.0012, hondo: 0.0008, bisel: 0.0018, rug: 0.44, vario: 0.055, tono2: [1.04, 0.985, 0.93], fibra: [7, 520, 0.16, 0.22], macro: 0.025,
    px(q, S) { const a = S.ru(3, 48, 4)[q.i], f = S.ru(6, 220, 3)[q.i], g = S.ru(2, 9, 3)[q.i], y = q.y - q.h * (0.3 + q.a * 0.4), x = q.x - q.w * (0.2 + 0.6 * frac(q.a * 7)), an = Math.sqrt(y * y * 90 + x * x * 0.05) * 26 + (a - 0.5) * 5, r = 0.5 + 0.5 * Math.sin(an * 2.2); q.t = 0.985 + (g - 0.5) * 0.09 + (a - 0.5) * 0.1 + (f - 0.5) * 0.1 - r * r * r * 0.055; q.h2 = (f - 0.5) * 0.00022; q.r = 0.45 + (f - 0.5) * 0.16 + r * 0.05; } },
  { id: 'flotante', nombre: 'Piso flotante (madera)', grupo: 'Pisos', usos: ['piso', 'pared'], color: '#91775c', juntaC: '#4d3c2d', metros: [2.4, 1.52], piezas: [2, 8], trabado: -1, junta: 0.0016, hondo: 0.0012, bisel: 0.002, rug: 0.4, vario: 0.14, tono2: [1.08, 0.96, 0.84],
    px(q, S) { const v = veta(S, q.i, q.Y, q.a), p = S.ru(8, 256, 2)[q.i]; q.t = 0.92 + (v - 0.5) * 0.36; if (p > 0.72) q.t *= 0.86; q.h2 = (v - 0.5) * 0.0004; q.r = 0.4 + (0.5 - v) * 0.12; } },
  { id: 'deck', nombre: 'Deck de madera', grupo: 'Pisos', usos: ['piso', 'pared'], color: '#7b6552', juntaC: '#17120d', metros: [2.4, 1.16], piezas: [1, 8], trabado: -1, junta: 0.007, hondo: 0.014, bisel: 0.004, rug: 0.8, vario: 0.16, tono2: [0.94, 1, 1.06],
    px(q, S) { const v = veta(S, q.i, q.Y, q.a), n = S.ru(5, 5, 4)[q.i], ra = Math.sin(q.y / 0.012 * TAU); q.t = (0.93 + (v - 0.5) * 0.4) * (0.94 + 0.05 * ra) * (0.95 + n * 0.12); q.h2 = ra * 0.0009 + (v - 0.5) * 0.0008; for (const X of [0.06, 0.6, 1.2, 1.8, 2.34]) for (const Y of [0.035, 0.11]) if (Math.hypot(q.x - X, q.y - Y) < 0.0045) { q.t = 0.4; q.h2 = -0.001; q.r = 0.4; } } },
  { id: 'epoxi', nombre: 'Pintura epoxi', grupo: 'Pisos', usos: ['piso'], color: '#7f878c', metros: [3, 3], rug: 0.16, macro: 0.03,
    px(q, S) { const n = S.ru(5, 5, 4)[q.i], g = S.ru(60, 60, 3)[q.i]; q.t = 1 + (n - 0.5) * 0.05; q.h2 = (g - 0.5) * 0.0005; q.r = 0.15 + (n - 0.5) * 0.14; } },
  // ---------- playa y calle ----------
  { id: 'adoquin', nombre: 'Adoquín de hormigón', grupo: 'Playa y calle', usos: ['piso'], color: '#97989a', juntaC: '#5a5a56', metros: [1.6, 0.8], piezas: [8, 8], trabado: 0.5, junta: 0.005, hondo: 0.006, bisel: 0.007, rug: 0.95, vario: 0.13, macro: 0.08,
    px(q, S) { const n = S.ru(20, 20, 4)[q.i], f = S.ru(200, 200, 2)[q.i]; q.t = 0.96 + (n - 0.5) * 0.18 + (f - 0.5) * 0.3; q.h2 = (f - 0.5) * 0.0016 + q.a * 0.0015; } },
  { id: 'asfaltoNuevo', nombre: 'Asfalto nuevo', grupo: 'Playa y calle', usos: ['piso'], color: '#3d4043', metros: [1.6, 1.6], rug: 0.92, macro: 0.08,
    antes(S) { S.p = piedras(S, 130, 3, 0.25, 0.6); }, px(q, S) { const k = S.p[1][q.i], f = lim(S.p[0][q.i] * 4); q.t = 0.8 + f * (0.16 + k * 0.42); q.h2 = f * 0.0022; q.r = 0.95 - f * 0.14; } },
  { id: 'asfaltoGastado', nombre: 'Asfalto gastado', grupo: 'Playa y calle', usos: ['piso'], color: '#75777a', metros: [3, 3], rug: 0.96, macro: 0.16,
    antes(S) { S.p = piedras(S, 170, 4, 0.25, 0.6); }, px(q, S) { const k = S.p[1][q.i], f = lim(S.p[0][q.i] * 4), n = S.ru(4, 4, 5)[q.i]; q.t = (0.86 + f * (k * 0.42 - 0.02)) * (0.96 + (n - 0.5) * 0.3); q.h2 = f * 0.002; } },
  { id: 'granza', nombre: 'Pedregullo', grupo: 'Playa y calle', usos: ['piso'], color: '#a5a199', metros: [1.4, 1.4], rug: 0.97, macro: 0.1,
    antes(S) { S.p = piedras(S, 56, 6, 0.45, 0.8); }, px(q, S) { const k = S.p[1][q.i], f = lim(S.p[0][q.i] * 2.6); q.t = (0.56 + 0.4 * f) * (0.82 + k * 0.32); if (k > 0.6) tinte(q, 1.04, 0.98, 0.9); q.h2 = f * 0.006; } },
  // ---------- chapa y paneles ----------
  { id: 'chapaT', paso: 0.2525, nombre: 'Chapa trapezoidal', grupo: 'Chapa y paneles', usos: ['pared', 'techo'], color: '#dfe3e5', metros: [2.02, 3], rug: 0.44, metal: 0.3, macro: 0.05, pie: 0.12, fuerza: 0.8, px: chapaPx('trapezoidal', 0.2525, 0.025) },
  { id: 'chapaA', paso: 0.076, nombre: 'Chapa acanalada', grupo: 'Chapa y paneles', usos: ['pared', 'techo'], color: '#dfe3e5', metros: [1.52, 3], rug: 0.44, metal: 0.3, macro: 0.05, pie: 0.12, fuerza: 0.8, px: chapaPx('acanalada', 0.076, 0.018) },
  { id: 'chapaG', paso: 0.076, nombre: 'Chapa galvanizada', grupo: 'Chapa y paneles', usos: ['pared', 'techo'], color: '#c3c9cd', metros: [1.52, 3], rug: 0.34, metal: 0.8, macro: 0.08, fuerza: 0.8,
    antes(S) { S.p = piedras(S, 60, 8, 0.7, 1); S.f = chapaPx('acanalada', 0.076, 0.018); }, px(q, S) { S.f(q, S); q.t *= 0.93 + S.p[1][q.i] * 0.14; } },   // la «flor» del cinc
  { id: 'cortina', nombre: 'Cortina metálica de enrollar', grupo: 'Chapa y paneles', usos: ['pared'], color: '#c3c8cb', metros: [2, 1.6], rug: 0.4, metal: 0.45, macro: 0.05, pie: 0.1,
    px(q, S) { const t = (q.Y / 0.08) % 1, a = Math.sin(lim(t / 0.86) * Math.PI), n = S.ru(5, 9, 4)[q.i]; q.h2 = t > 0.86 ? -0.004 : a * 0.007; q.t = (t > 0.86 ? 0.5 : 0.93 + 0.07 * a) * (0.97 + n * 0.06); q.r = 0.38 + n * 0.1; } },   // lamas de 8 cm
  { id: 'panel', nombre: 'Panel isotérmico', grupo: 'Chapa y paneles', usos: ['pared', 'techo'], color: '#eef0f0', juntaC: '#9da3a6', metros: [2.3, 2.3], piezas: [2, 1], junta: 0.006, hondo: 0.012, bisel: 0.004, rug: 0.42, metal: 0.12, macro: 0.015,
    px(q, S) { const t = (q.x / 0.1) % 1, k = suave(0, 0.1, t) * (1 - suave(0.5, 0.6, t)); q.h2 = k * 0.0009; q.d = Math.min(q.x, q.w - q.x) - 0.003; q.r = 0.42 + (S.ru(6, 6, 3)[q.i] - 0.5) * 0.08; } },
  { id: 'compuesto', nombre: 'Panel de aluminio compuesto', grupo: 'Chapa y paneles', usos: ['pared', 'techo'], color: '#4a5056', juntaC: '#121416', metros: [2.4, 2.4], piezas: [2, 4], junta: 0.014, hondo: 0.018, bisel: 0.004, rug: 0.36, metal: 0.45, vario: 0.02, macro: 0.02,
    px(q, S) { q.h2 = (S.ru(3, 3, 3)[q.i] - 0.5) * 0.002; } },
  // ---------- techos y cielorrasos ----------
  { id: 'teja', nombre: 'Teja colonial', grupo: 'Techos y cielorrasos', usos: ['techo'], color: '#9c6650', metros: [1.44, 1.4], piezas: [8, 4], rug: 0.9, vario: 0.16, tono2: [1.08, 0.95, 0.86], macro: 0.1, fuerza: 0.7,
    px(q, S) { const u = q.x / q.w, l = q.y / q.h, n = S.ru(24, 24, 4)[q.i], c = u < 0.62 ? Math.sin(u / 0.62 * Math.PI) : -0.55 * Math.sin((u - 0.62) / 0.38 * Math.PI); q.h2 = c * 0.045 + (1 - l) * 0.02 + (n - 0.5) * 0.002; q.t = (0.8 + 0.2 * suave(-0.5, 0.6, c)) * (0.92 + n * 0.16) * (l > 0.965 ? 0.45 : l > 0.9 ? 0.82 : 1); if (Math.abs(u - 0.62) < 0.03 || u < 0.03) q.t *= 0.55; } },
  { id: 'tejaPlana', nombre: 'Teja francesa', grupo: 'Techos y cielorrasos', usos: ['techo'], color: '#955f4c', metros: [1.6, 1.4], piezas: [8, 4], trabado: 0.5, rug: 0.88, vario: 0.12, tono2: [1.07, 0.96, 0.89], macro: 0.08, fuerza: 0.8,
    px(q, S) { const u = q.x / q.w, l = q.y / q.h, n = S.ru(24, 24, 4)[q.i], a = suave(0.12, 0.2, u) * (1 - suave(0.38, 0.46, u)), b = suave(0.56, 0.64, u) * (1 - suave(0.82, 0.9, u)); q.h2 = -(a + b) * 0.014 * suave(0.1, 0.2, l) + (1 - l) * 0.018 + (n - 0.5) * 0.002; q.t = (1 - (a + b) * 0.12) * (0.9 + n * 0.18) * (l > 0.96 ? 0.5 : 1); if (u < 0.03) q.t *= 0.6; } },
  { id: 'membrana', nombre: 'Membrana aluminizada', grupo: 'Techos y cielorrasos', usos: ['techo'], color: '#b4b9bc', juntaC: '#83888c', metros: [2, 4], piezas: [2, 1], junta: 0.02, hondo: 0.002, bisel: 0.01, rug: 0.92, metal: 0.08, macro: 0.12, vario: 0.05,
    px(q, S) { const n = S.ru(10, 20, 5)[q.i], g = S.ru(60, 60, 3)[q.i]; q.t = 0.95 + (n - 0.5) * 0.22; q.h2 = (n - 0.5) * 0.008 + (g - 0.5) * 0.0016; q.r = 0.86 + n * 0.12; q.borde = (n - 0.5) * 0.01; q.d = Math.min(q.x, q.w - q.x) - 0.01; } },   // al sol de unos años es mate: no espeja ni al sol ni a la luna
  { id: 'cielorraso', nombre: 'Cielorraso de placas', grupo: 'Techos y cielorrasos', usos: ['techo'], color: '#f3f3f0', juntaC: '#f8f8f6', metros: [2.44, 2.44], piezas: [4, 4], junta: 0.015, hondo: -0.0035, bisel: 0.0024, rug: 0.95, rugJ: 0.45, vario: 0.006,
    px(q, S) { const f = S.ru(190, 190, 2)[q.i], g = S.ru(9, 9, 3)[q.i]; q.t = 0.985 + (g - 0.5) * 0.012; if (f > 0.74) { q.t = 0.945; q.h2 = -0.0004; } if (q.d < 0.004) q.t *= 0.9; } },   // el borde de la placa hace una sombra fina contra el perfil
  { id: 'machimbre', nombre: 'Machimbre', grupo: 'Techos y cielorrasos', usos: ['techo', 'pared'], color: '#b39d82', juntaC: '#5e4a37', metros: [2.4, 0.8], piezas: [1, 8], trabado: -1, junta: 0.004, hondo: 0.004, bisel: 0.004, rug: 0.55, vario: 0.09, tono2: [1.06, 0.97, 0.88],
    px(q, S) { const v = veta(S, q.i, q.Y * 1.6, q.a); q.t = 0.94 + (v - 0.5) * 0.3; q.h2 = (v - 0.5) * 0.0005; } }
];
// vidrios: no llevan dibujo, solo su transparencia y su reflejo
const VIDRIOS = [
  { id: 'vidrio', nombre: 'Vidrio transparente', color: '#a9c0c8', op: 0.26, rug: 0.04, metal: 0.35 }, { id: 'vidrioHumo', nombre: 'Vidrio gris (humo)', color: '#39434a', op: 0.62, rug: 0.06, metal: 0.25 },
  { id: 'vidrioEspejado', nombre: 'Vidrio espejado', color: '#7f9fb0', op: 0.9, rug: 0.06, metal: 0.85 }, { id: 'vidrioEsmerilado', nombre: 'Vidrio esmerilado', color: '#eef5f6', op: 0.78, rug: 0.75, metal: 0 }];

// ---------- el dibujo en la placa ----------
const TX = new Map(), MT = new Map(), HEX = /^#[0-9a-f]{6}$/i;
// Las texturas nacen lisas (un punto, del color del material) y se llenan solas enseguida, de a 10 ms por cuadro; al terminar avisan con el evento «obra» para volver a dibujar.
const COLA = []; let andando = false;
function llenar() { const t0 = performance.now(); while (COLA.length && performance.now() - t0 < 10) { const J = COLA[0], r = J.g.next(); if (!r.done) continue; COLA.shift();
    [[J.T[0], r.value.col], [J.T[1], r.value.dat]].forEach(([t, a]) => { t.dispose(); t.image = { data: a, width: J.N, height: J.N }; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }); window.dispatchEvent(new Event('obra')); }
  if (COLA.length) setTimeout(llenar, 8); else andando = false; }
function texturas(D) { let T = TX.get(D.id); if (T) return T; const N = FINO ? 1024 : 512, mk = (a, srgb) => { const t = new THREE.DataTexture(new Uint8Array(a), 1, 1, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.anisotropy = FINO ? 8 : 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  T = [mk([184, 184, 184, 255], true), mk([128, 128, (D.rug ?? 0.9) * 255, 255], false)]; TX.set(D.id, T); COLA.push({ g: dibujando(D, N), T, N }); if (!andando) { andando = true; setTimeout(llenar, 0); } return T; }
// uObO: cuánto se corrió la pieza que se está llevando (mientras se arrastra, el dibujo va con ella; al soltarla vuelve a calzar con lo de al lado)
const VS_CAB = '#include <common>\nvarying vec3 vObP; varying vec3 vObN; varying vec2 vObE; uniform vec3 uObO;', QUIETO = { value: new THREE.Vector3() };
const VS_POS = `#include <project_vertex>
{ vec4 ob = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
ob = instanceMatrix * ob;
#endif
vObP = ( modelMatrix * ob ).xyz - uObO; vObN = ( vec4( transformedNormal, 0.0 ) * viewMatrix ).xyz; vec2 ej = modelMatrix[0].xz; vObE = dot( ej, ej ) > 1e-6 ? normalize( ej ) : vec2( 1.0, 0.0 ); }`;
const FS_CAB = `#include <common>
varying vec3 vObP; varying vec3 vObN; varying vec2 vObE; uniform sampler2D tObC; uniform sampler2D tObD; uniform vec3 uObC; uniform vec3 uObJ; uniform vec3 uObT; uniform vec4 uObM; uniform vec4 uObV; uniform vec3 uObG; uniform vec4 uObF;
vec4 obD; vec3 obT; vec3 obB;
float obh( vec2 p ){ vec3 k = fract( vec3( p.xyx ) * 0.1031 ); k += dot( k, k.yzx + 33.33 ); return fract( ( k.x + k.y ) * k.z ); }
float obn( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( obh( i ), obh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( obh( i + vec2( 0.0, 1.0 ) ), obh( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }`;
// uObM: metros del dibujo y piezas que trae · uObV: trabado, variación por pieza, manchas grandes, salpicado al pie · uObG: giro y juntas cada tantos metros
const FS_COL = `#include <map_fragment>
{ vec3 N = normalize( vObN );
  if ( abs( N.y ) > 0.996 ) { obT = vec3( vObE.x, 0.0, vObE.y ); obB = vec3( -vObE.y, 0.0, vObE.x ); } else { obT = normalize( vec3( N.z, 0.0, -N.x ) ); obB = cross( N, obT ); }
  bool llano = abs( N.y ) > 0.7; vec3 t0 = obT; obT = t0 * uObG.x + obB * uObG.y; obB = obB * uObG.x - t0 * uObG.y;
  vec2 q = vec2( dot( vObP, obT ), dot( vObP, obB ) ), dx = dFdx( q ) / uObM.xy, dy = dFdy( q ) / uObM.xy; vec4 c; float vr = 0.0, v2 = 0.0;
#ifdef OBRA_PASO
  { float e = 1.0 + 8.0 * smoothstep( 0.13, 0.4, fwidth( q.x ) / OBRA_PASO ); dx *= e; dy *= e; }   // de lejos entran varias ondas de la chapa en un punto de la pantalla: se lee ya promediado, así no vibra
#endif
#ifdef OBRA_PIEZAS
  vec2 pz = uObM.xy / uObM.zw; float fi = floor( q.y / pz.y ); q.x += pz.x * ( uObV.x < 0.0 ? obh( vec2( fi, 7.0 ) ) : uObV.x * mod( fi, uObV.x > 0.3 && uObV.x < 0.4 ? 3.0 : 2.0 ) );
  vec2 ce = floor( q / pz ), f = q / pz - ce, st = ( floor( vec2( obh( ce + 3.1 ), obh( ce + 17.7 ) ) * uObM.zw * 0.999 ) + f ) / uObM.zw;
  c = textureGrad( tObC, st, dx, dy ); obD = textureGrad( tObD, st, dx, dy ); vr = obh( ce + 41.0 ) * 2.0 - 1.0; v2 = obh( ce + 71.0 );
#else
  vec2 st = q / uObM.xy, s2 = st + vec2( 0.37, 0.61 ); float k = smoothstep( 0.38, 0.62, obn( q / uObM.xy * 1.7 + 5.0 ) );
  c = mix( textureGrad( tObC, st, dx, dy ), textureGrad( tObC, s2, dx, dy ), k ); obD = mix( textureGrad( tObD, st, dx, dy ), textureGrad( tObD, s2, dx, dy ), k );
#endif
  vec3 pieza = uObC * mix( vec3( 1.0 ), uObT, v2 * v2 * 0.9 ) * ( 1.0 + vr * uObV.y ), col = c.rgb * 2.02 * mix( uObJ, pieza, obD.a );
  float mg = obn( q / 7.3 ) * 0.5 + obn( q / 2.1 + 9.0 ) * 0.3 + obn( q / 0.7 + 4.0 ) * 0.2; col *= 1.0 + ( mg - 0.5 ) * 2.0 * uObV.z;
  if ( ! llano && uObV.w > 0.0 ) col *= 1.0 - uObV.w * ( 1.0 - smoothstep( 0.0, 0.32 + 0.3 * mg, vObP.y ) );
  if ( uObG.z > 0.0 ) { vec2 g = abs( fract( q / uObG.z + 0.5 ) - 0.5 ) * uObG.z, an = max( fwidth( q ), vec2( 0.0025 ) ), l = ( 1.0 - smoothstep( vec2( 0.0 ), an, g - 0.0025 ) ) * min( vec2( 1.0 ), 0.006 / an ); col *= 1.0 - 0.6 * max( l.x, l.y ); }
  if ( uObF.z > 0.0 ) { vec2 w = q * uObF.xy; float l = 1.0 - smoothstep( 0.25, 0.9, fwidth( w.y ) ), b = obn( w ) * 0.6 + obn( w * vec2( 2.3, 2.1 ) + 31.0 ) * 0.4 - 0.5; col *= 1.0 + b * uObF.z * l; obD.b *= 1.0 + b * uObF.w * l; }   // fibra: metros a lo largo y a lo ancho, color y brillo
  diffuseColor.rgb = col; }`;
const FS_NOR = `#include <normal_fragment_maps>
{ vec3 nO = obD.xyz * 2.0 - 1.0; float z = sqrt( max( 0.05, 1.0 - dot( nO.xy, nO.xy ) ) ); vec3 tv = ( viewMatrix * vec4( obT, 0.0 ) ).xyz, bv = ( viewMatrix * vec4( obB, 0.0 ) ).xyz; normal = normalize( normal * z + tv * nO.x + bv * nO.y ); }`;
function materialObra(D, color, o) { const c = HEX.test(color || '') ? color : D.color, cj = HEX.test(o.junta || '') ? o.junta : D.juntaC || c, gi = ((+o.giro || 0) % 360) * Math.PI / 180, k = [D.id, c, cj, gi.toFixed(4), !!o.piso, !!o.doble].join('|'); if (!o.lleva && MT.has(k)) return MT.get(k);
  const [tc, td] = texturas(D), P = D.piezas || [1, 1], u = { uObO: o.lleva || QUIETO, tObC: { value: tc }, tObD: { value: td }, uObC: { value: new THREE.Color(c) }, uObJ: { value: new THREE.Color(cj) }, uObT: { value: new THREE.Vector3(...(D.tono2 || [1, 1, 1])) }, uObM: { value: new THREE.Vector4(D.metros[0], D.metros[1], P[0], P[1]) }, uObV: { value: new THREE.Vector4(D.trabado || 0, D.vario || 0, D.macro ?? 0.05, D.pie || 0) }, uObG: { value: new THREE.Vector3(Math.cos(gi), Math.sin(gi), D.corte || 0) }, uObF: { value: new THREE.Vector4(...(D.fibra || [0, 0, 0, 0])) } };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: D.metal || 0, envMapIntensity: D.metal ? 0.9 : 0.6, side: o.doble ? THREE.DoubleSide : THREE.FrontSide, ...(o.piso ? { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -2 } : {}) }); m.name = 'obra:' + D.id; m.userData.obra = D.id; m.userData.alb = new THREE.Color(c).multiplyScalar(0.95).toArray();   // alb: el color medio, para el rebote de la luz
  if (D.piezas) m.defines = { ...m.defines, OBRA_PIEZAS: 1 }; if (D.paso) m.defines = { ...m.defines, OBRA_PASO: D.paso };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', VS_CAB).replace('#include <project_vertex>', VS_POS);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FS_CAB).replace('#include <map_fragment>', FS_COL).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor * obD.b, 0.04, 1.0 );').replace('#include <normal_fragment_maps>', FS_NOR); };
  m.customProgramCacheKey = () => 'obra2'; m.userData.lleva = v => materialObra(D, color, { ...o, lleva: v }); if (!o.lleva) MT.set(k, m); return m; }   // lleva(v): el mismo material con su propio desfase, para lo que se está arrastrando
function materialVidrio(D, color, o) { const c = HEX.test(color || '') ? color : D.color, k = [D.id, c, !!o.doble].join('|'); if (MT.has(k)) return MT.get(k);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: D.rug, metalness: D.metal, transparent: true, opacity: D.op, depthWrite: D.op > 0.85, side: o.doble ? THREE.DoubleSide : THREE.FrontSide }); m.envMapIntensity = 1.5;
  m.name = 'obra:' + D.id; m.userData.obra = D.id; MT.set(k, m); return m; }

// ---------- lo que usan los demás ----------
export const MATERIALES = [...LISTA.map(D => ({ id: D.id, nombre: D.nombre, grupo: D.grupo, usos: D.usos, metros: D.metros, color: D.color, material: (color, o = {}) => materialObra(D, color, o) })),
  ...VIDRIOS.map(D => ({ id: D.id, nombre: D.nombre, grupo: 'Vidrio', usos: ['pared', 'techo'], metros: [1, 1], color: D.color, material: (color, o = {}) => materialVidrio(D, color, o) }))];
export const GRUPOS_OBRA = [...new Set(MATERIALES.map(m => m.grupo))];
const POR_ID = new Map(MATERIALES.map(m => [m.id, m]));
export const materialDe = (id, color, o) => { const m = POR_ID.get(id); return m ? m.material(color, o) : null; };
// muestra(id, color, px): el cuadradito para la lista, como dataURL (con su relieve iluminado de costado)
const MUE = new Map();
export function muestra(id, color, px = 96) { const M = POR_ID.get(id); if (!M) return ''; const c = HEX.test(color || '') ? color : M.color, k = id + c + px; if (MUE.has(k)) return MUE.get(k);
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const x = cv.getContext('2d'), D = LISTA.find(d => d.id === id), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  if (!D) { const g = x.createLinearGradient(0, 0, px, px), [r, a, b] = rgb(c), v = VIDRIOS.find(q => q.id === id); g.addColorStop(0, c); g.addColorStop(0.45, '#fff'); g.addColorStop(0.55, c); g.addColorStop(1, `rgb(${r * 0.75 | 0},${a * 0.75 | 0},${b * 0.75 | 0})`); x.fillStyle = '#8a979f'; x.fillRect(0, 0, px, px); x.globalAlpha = Math.max(0.55, v.op); x.fillStyle = g; x.fillRect(0, 0, px, px); }
  else { const T = MUE.get('#' + id) || dibujar(D, 256); MUE.set('#' + id, T); const im = x.createImageData(px, px), P = D.piezas || [1, 1], pw = D.metros[0] / P[0], ph = D.metros[1] / P[1], ver = Math.min(1.3, Math.max(0.55, Math.max(pw, ph) * 2.1)), C = rgb(c), J = rgb(D.juntaC || c), h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < px; i++) for (let j = 0; j < px; j++) { let X = j / px * ver, Y = (px - i) / px * ver; const fi = Math.floor(Y / ph), tr = D.trabado || 0; X += pw * (tr < 0 ? h(fi, 7) : tr * (fi % 2)); const ce = Math.floor(X / pw), u = D.piezas ? (Math.floor(h(ce, fi) * P[0]) + X / pw - ce) / P[0] : X / D.metros[0], v = D.piezas ? (Math.floor(h(fi, ce + 9) * P[1]) + Y / ph - fi) / P[1] : Y / D.metros[1], q = ((Math.floor(v * 256) & 255) * 256 + (Math.floor(u * 256) & 255)) * 4;
      const luz = lim(0.93 - (T.dat[q] / 127 - 1) * 0.5 + (T.dat[q + 1] / 127 - 1) * 0.5, 0.35, 1.5) * (1 + (D.piezas ? (h(ce + 41, fi) * 2 - 1) * (D.vario || 0) : 0)), m = T.dat[q + 3] / 255, t2 = D.tono2, s2 = t2 ? h(ce + 71, fi) ** 2 * 0.9 : 0, w = (i * px + j) * 4;
      for (let z = 0; z < 3; z++) im.data[w + z] = T.col[q + z] / 186 * luz * (C[z] * m * (1 + (t2 ? (t2[z] - 1) * s2 : 0)) + J[z] * (1 - m)); im.data[w + 3] = 255; }
    x.putImageData(im, 0, 0); }
  const u = cv.toDataURL('image/webp', 0.86); MUE.set(k, u); return u; }
