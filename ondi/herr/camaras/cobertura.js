/* Ondi Cámaras · qué ve cada cámara en el plano (sin pantalla: se prueba con Node).
   Se tiran rayos desde el pie de la cámara, a la altura de lo que se mira (h). En cada rayo:
   - qué parte entra en la imagen (con la proyección real de la lente, no un abanico dibujado),
   - qué nivel DORI tiene cada tramo (píxeles por metro en ese punto, con la misma proyección),
   - qué tapan las paredes y los obstáculos, con su altura: una pared más baja que la cámara deja ver por encima
     a partir de cierta distancia (sombra de largo finito); una más alta que la cámara tapa todo lo que queda detrás,
   - de noche, hasta dónde llega la luz de la cámara.
   Resultado: tramos [r0, r1, nivel] por rayo (nivel 0 = Identificar … 3 = Detectar) y la zona ciega bajo la cámara. */
import { DORI, aCamara, pose as poseDe, ppmEn, RAD } from './optica.js?v=3';

const TAU = Math.PI * 2;
const norm = a => ((a % TAU) + TAU) % TAU;

// los bordes que tapan: paredes y los cuatro lados de cada obstáculo → [{ ax, ay, bx, by, alto }]
export function bordes(paredes = [], obst = []) {
  const B = [];
  for (const w of paredes) B.push({ ax: w.a[0], ay: w.a[1], bx: w.b[0], by: w.b[1], alto: w.alto });
  for (const o of obst) { if (o.tipo === 'techo') continue; const P = esquinas(o); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; B.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], alto: o.alto }); } }
  return B;
}
export function esquinas(o) { const c = Math.cos((o.rot || 0) * RAD), s = Math.sin((o.rot || 0) * RAD), w = o.w / 2, l = o.l / 2;
  return [[-w, -l], [w, -l], [w, l], [-w, l]].map(([x, y]) => [o.x + x * c - y * s, o.y + x * s + y * c]); }
export function dentro(o, x, y) { const c = Math.cos(-(o.rot || 0) * RAD), s = Math.sin(-(o.rot || 0) * RAD), dx = x - o.x, dy = y - o.y, u = dx * c - dy * s, v = dx * s + dy * c; return Math.abs(u) <= o.w / 2 && Math.abs(v) <= o.l / 2; }

// tramo tapado por un borde que el rayo cruza a r = rw (alturas: H cámara, h objetivo, hw borde)
function tapa(rw, H, h, hw) {
  if (H > h) { if (hw <= h) return null; if (hw >= H) return [rw, Infinity]; return [rw, rw * (H - h) / (H - hw)]; }
  if (H < h) { if (hw <= H) return null; return [Math.max(rw, rw * (h - H) / (hw - H)), Infinity]; }
  return hw > H ? [rw, Infinity] : null;
}
// el rayo (x, y, dirección) cruza el segmento: distancia o −1
function cruce(x, y, dx, dy, b) {
  const ex = b.bx - b.ax, ey = b.by - b.ay, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) return -1;
  const wx = b.ax - x, wy = b.ay - y, r = (wx * ey - wy * ex) / den, t = (wx * dy - wy * dx) / den;
  return t >= -1e-9 && t <= 1 + 1e-9 && r > 0 ? r : -1;
}
// ¿una pared u obstáculo tapa la línea recta de a a b? (cada uno [x, y, altura]): tapa si donde la cruza es más alto que la línea
export function tapado(B, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) return false;
  for (const w of B) { const r = cruce(a[0], a[1], dx / L, dy / L, w); if (r < 0 || r > L - 0.02) continue; if (w.alto > a[2] + (b[2] - a[2]) * r / L) return true; }
  return false;
}
const restar = (segs, a, b) => { const o = []; for (const s of segs) { if (b <= s[0] || a >= s[1]) { o.push(s); continue; } if (a > s[0]) o.push([s[0], a, s[2]]); if (b < s[1]) o.push([b, s[1], s[2]]); } return o; };

/* cobertura de una cámara.
   cam: { x, y, alto, rumbo, incl }; L: lente (optica.lente); h: altura de lo que se mira; sLuz: alcance de la luz
   (distancia en línea recta) o Infinity de día; B: bordes(); op.n = rayos (720 quieto, menos mientras se arrastra). */
export function cobertura(cam, L, h, sLuz, B, op = {}) {
  const p = poseDe(cam), n = op.n || 720, H = cam.alto, dz = H - h;
  const sMax = Math.min(sLuz, L.fc / DORI[3].ppm * 2.4, 900), rMax = Math.sqrt(Math.max(0.01, sMax * sMax - dz * dz)) + 0.5, r0 = 0.02, N = op.muestras || 42;
  const est = (ca, sa, r) => {   // −2 fuera de la imagen · −1 en la imagen pero sin alcanzar Detectar o sin luz · 0..3 nivel
    const P = [cam.x + r * ca, h, cam.y + r * sa], c = aCamara(P, p); if (c[2] <= 1e-6) return -2;
    const q = L.proyectar(c[0], c[1], c[2]); if (!q || Math.abs(q[0]) > L.W / 2 || Math.abs(q[1]) > L.H / 2) return -2;
    if (r * r + dz * dz > sLuz * sLuz) return -1;
    const v = ppmEn(L, p, P); for (let i = 0; i < 4; i++) if (v >= DORI[i].ppm) return i; return -1; };
  const base = a => {   // tramos de un rayo sin contar paredes
    const ca = Math.cos(a), sa = Math.sin(a), R = [], k = Math.pow(rMax / r0, 1 / (N - 1));
    let ra = 0, ea = est(ca, sa, 0.001), entra = ea >= -1 ? 0 : -1;
    for (let j = 0; j < N; j++) { const rb = r0 * Math.pow(k, j), eb = est(ca, sa, rb);
      if (eb !== ea) { let lo = ra, hi = rb, el = ea;   // dónde cambia; si cambia más de una vez en el intervalo, se sigue buscando
        for (let g = 0; g < 4 && el !== eb; g++) { let a0 = lo, b0 = hi; for (let i = 0; i < 12; i++) { const m = (a0 + b0) / 2; if (est(ca, sa, m) === el) a0 = m; else b0 = m; }
          R.push([b0, est(ca, sa, b0 + 1e-6)]); lo = b0; el = R[R.length - 1][1]; if (entra < 0 && el >= -1) entra = b0; } }
      else if (entra < 0 && eb >= -1) entra = rb;
      ra = rb; ea = eb; }
    // de los cambios a tramos con nivel
    const segs = []; let e = est(ca, sa, 0.001), desde = 0;
    for (const [r, e2] of R) { if (e >= 0 && r > desde) segs.push([desde, r, e]); desde = r; e = e2; }
    if (e >= 0) segs.push([desde, rMax, e]);
    return { segs, entra }; };
  // ángulos: parejos y, además, justo a cada lado de cada punta de pared (así la sombra tiene el borde neto)
  const angs = []; for (let i = 0; i < n; i++) angs.push(i / n * TAU);
  if (B.length && !op.rapido) { const eps = 1e-4; for (const b of B) for (const [x, y] of [[b.ax, b.ay], [b.bx, b.by]]) { const d = Math.hypot(x - cam.x, y - cam.y); if (d < 0.05 || d > rMax) continue; const a = norm(Math.atan2(y - cam.y, x - cam.x)); angs.push(norm(a - eps), norm(a + eps)); } }
  angs.sort((a, b) => a - b);
  // el tramo base cambia suave con el ángulo: se calcula en los ángulos parejos y los demás toman el del más cercano
  const bases = new Array(n); for (let i = 0; i < n; i++) bases[i] = base(i / n * TAU);
  const rayos = [], ciego = [];
  for (const a of angs) {
    const bb = bases[Math.round(a / TAU * n) % n];
    let segs = bb.segs.map(s => s.slice());
    if (segs.length && B.length) { const ca = Math.cos(a), sa = Math.sin(a);
      for (const b of B) { const rw = cruce(cam.x, cam.y, ca, sa, b); if (rw < 0.05) continue; const t = tapa(rw, H, h, b.alto); if (t) segs = restar(segs, t[0], t[1]); if (!segs.length) break; } }
    rayos.push({ a, segs, base: bb.segs }); ciego.push(bb.entra > 0.05 ? bb.entra : 0);
  }
  return { cam, h, rayos, ciego, rMax, sLuz };
}

// nivel en un punto (x, y) según la cobertura ya calculada (−1 = no se ve)
export function nivelEn(cob, x, y) {
  const dx = x - cob.cam.x, dy = y - cob.cam.y, r = Math.hypot(dx, dy); if (r > cob.rMax) return -1;
  const a = norm(Math.atan2(dy, dx)), R = cob.rayos; let lo = 0, hi = R.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m].a <= a) lo = m; else hi = m; }
  const k = (a - R[lo].a) <= (R[hi].a - a) ? lo : hi, j = (a > R[R.length - 1].a && (TAU - a + R[0].a) < (a - R[R.length - 1].a)) ? 0 : k;
  for (const s of R[j].segs) if (r >= s[0] && r <= s[1]) return s[2];
  return -1;
}

/* cuánto del área queda cubierto y con qué nivel: la mejor cámara en cada punto.
   zona: { x0, y0, x1, y1 } (el plano); obst: obstáculos (lo que está ocupado no cuenta). Devuelve m² por nivel. */
export function resumenArea(cobs, zona, obst = [], celdasMax = 40000) {
  const W = zona.x1 - zona.x0, Hh = zona.y1 - zona.y0, paso = Math.max(0.1, Math.sqrt(W * Hh / celdasMax)), nx = Math.max(1, Math.round(W / paso)), ny = Math.max(1, Math.round(Hh / paso));
  const px = W / nx, py = Hh / ny, cuenta = [0, 0, 0, 0], area = px * py; let libre = 0, nada = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = zona.x0 + (i + 0.5) * px, y = zona.y0 + (j + 0.5) * py;
    if (obst.some(o => o.tipo !== 'techo' && dentro(o, x, y))) continue; libre++;
    let mejor = 9; for (const c of cobs) { const v = nivelEn(c, x, y); if (v >= 0 && v < mejor) { mejor = v; if (mejor === 0) break; } }
    if (mejor < 9) cuenta[mejor]++; else nada++;
  }
  return { total: libre * area, niveles: cuenta.map(c => c * area), nada: nada * area, paso };
}
