// Motor común · el campo de visión de una cámara, en planta (22/12/2026). Cuentas puras, sin three: también las usan los relevamientos y las pruebas.
// S: tramos que tapan, en metros del mundo: [ax, az, bx, bz, medio grosor, y de abajo, y de arriba], con las alturas medidas desde el piso que se mira.
// c: { x, z, r: hacia dónde mira, h: altura, ap: apertura (radianes), al: alcance }. Devuelve triángulos [u, v, …] en los ejes de la cámara (v, hacia adelante).
// Un muro tapa todo lo de atrás; uno más bajo que la cámara, solo una franja; por una ventana pasa lo que de verdad se ve por ella.
// de lejos, una cámara, una antena o un sensor se dibuja agrandado para encontrarlo; de cerca (REAL) queda en su medida. LEJOS: a cuántos metros llega al tamaño entero
export const REAL = 0.4, LEJOS = 24, CAMBIAN = /^(camara|ap|sensor)$/;
export function campo(S, c) { const { h, al } = c, m = Math.min(Math.PI, c.ap / 2), cr = Math.cos(c.r || 0), sr = Math.sin(c.r || 0); let ox = c.x, oz = c.z;
  // colgada de una pared, el ojo se corre a la cara desde donde mira: así su propia pared tapa lo de atrás
  for (const s of S) { const ex = s[2] - s[0], ez = s[3] - s[1], l = Math.hypot(ex, ez) || 1, t = ((ox - s[0]) * ex + (oz - s[1]) * ez) / l, d = ((oz - s[1]) * ex - (ox - s[0]) * ez) / l, g = s[4] + 0.03; if (s[6] < h - 0.4 || t < -0.05 || t > l + 0.05 || Math.abs(d) >= g) continue;
    const f = (cr * ex - sr * ez) / l, q = (Math.abs(f) > 0.15 ? Math.sign(f) : Math.sign(d) || 1) * g - d; ox -= ez / l * q; oz += ex / l * q; }
  const T = [], loc = (x, z) => { const a = x - ox, b = z - oz; return [a * cr - b * sr, a * sr + b * cr]; };
  for (const s of S) { if (s[6] < 1.3 || s[5] >= h) continue; const A = loc(s[0], s[1]), B = loc(s[2], s[3]), E = [B[0] - A[0], B[1] - A[1]], l2 = E[0] * E[0] + E[1] * E[1] || 1e-9, k = Math.max(0, Math.min(1, -(A[0] * E[0] + A[1] * E[1]) / l2)); if (Math.hypot(A[0] + E[0] * k, A[1] + E[1] * k) >= al) continue;
    const a = Math.atan2(A[0], A[1]); let d = Math.atan2(B[0], B[1]) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1e-4) continue; const lo = Math.min(a, a + d), hi = Math.max(a, a + d);
    for (const g of [-2 * Math.PI, 0, 2 * Math.PI]) if (hi + g > -m && lo + g < m) T.push({ lo: lo + g, hi: hi + g, A, E, y0: s[5], y1: s[6] }); }
  // la vuelta se parte en gajos donde empieza o termina un tramo: adentro de cada uno, lo que tapa y su orden no cambian
  const G = [-m, m], n = Math.max(2, Math.ceil(m / 0.03)); for (let i = 1; i < n; i++) G.push(m * (2 * i / n - 1)); for (const t of T) for (const a of [t.lo, t.hi]) if (a > -m && a < m) G.push(a); G.sort((a, b) => a - b);
  const w = (t, a) => { const k = Math.sin(a) * t.E[1] - Math.cos(a) * t.E[0]; return Math.abs(k) < 1e-9 ? 1e9 : (t.A[0] * t.E[1] - t.A[1] * t.E[0]) / k; }, [du, dv] = [(ox - c.x) * cr - (oz - c.z) * sr, (ox - c.x) * sr + (oz - c.z) * cr], out = [];
  for (let i = 1; i < G.length; i++) { const a = G[i - 1], b = G[i], q = (a + b) / 2; if (b - a < 1e-5) continue; let V = [[null, null, 0, al]];   // franjas que se ven: [borde de cerca, borde de lejos, de, a]
    for (const t of T) { if (t.lo > q || t.hi < q) continue; const d = w(t, q); if (d <= 0 || d >= al) continue; const f0 = t.y0 < 0.1 ? 1 : h / (h - t.y0), f1 = t.y1 > h - 0.1 ? Infinity : h / (h - t.y1), lo = d * f0, hi = d * f1, N = [];
      for (const v of V) { if (hi <= v[2] || lo >= v[3]) { N.push(v); continue; } if (lo > v[2]) N.push([v[0], [t, f0], v[2], lo]); if (hi < v[3]) N.push([[t, f1], v[1], hi, v[3]]); } V = N; }
    for (const [p, r] of V) { const D = (o, x, s) => o ? Math.max(0, Math.min(al, w(o[0], x) * o[1])) : s, P = (x, d) => [Math.sin(x) * d + du, Math.cos(x) * d + dv], a0 = P(a, D(p, a, 0)), a1 = P(a, D(r, a, al)), b0 = P(b, D(p, b, 0)), b1 = P(b, D(r, b, al)); out.push(...a0, ...a1, ...b1); if (p) out.push(...a0, ...b1, ...b0); } }
  return out; }
// hasta qué distancia alcanza la imagen para cada cosa, según la norma EN 62676-4 (píxeles por metro): identificar una cara, reconocer a alguien, ver cómo va vestido y notar que hay alguien
const PX = { 2: 1920, 4: 2688, 5: 2592, 6: 3072, 8: 3840, 12: 4000 };
export function nitidez(p, ap) { const zoom = p.clase === 'ptz', a = (zoom ? 60 : ap) * Math.PI / 180, px = (PX[p.mp] || PX[4]) * (p.clase === 'multisensor' ? 3 : 1); return [250, 125, 62, 25].map(k => px / k / (a < 2.2 ? 2 * Math.tan(a / 2) : a)); }
