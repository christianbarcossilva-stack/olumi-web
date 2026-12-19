/* Ondi Cámaras · las cuentas de la óptica. Sin pantalla ni navegador: se prueban con Node (servidor/pruebas/herr/camaras/).

   Cómo se modela una cámara (todo sale de su hoja de datos):
   - fc: densidad de píxeles en el centro de la imagen, en píxeles por radián (= píxeles por metro a 1 m de distancia).
     Es lo que usan los fabricantes para su tabla DORI: distancia DORI = fc / píxeles por metro del nivel.
     Fuente, en este orden: la tabla DORI del fabricante (Detectar × 25) · la distancia focal y el tamaño del píxel
     (focal / píxel, la definición física de la focal) · el ángulo horizontal de la hoja como si la lente no deformara.
   - La lente: proyección radial r = fc · G(k, θ) (θ = ángulo desde el eje), con k ajustado al ángulo diagonal de la hoja:
     k = 1 lente sin deformación (rectilínea), k = 0,5 estereográfica, k = 0 equidistante, k < 0 más «ojo de pez».
     Después, una corrección suave por eje (vale 1 en el centro) para que los ángulos horizontal y vertical den
     exactamente los de la hoja. Así coinciden las tres cosas que publica el fabricante: la densidad del centro y los
     ángulos horizontal y vertical; y las líneas rectas se curvan en los bordes como en una lente gran angular de verdad.
   - Píxeles por metro en un punto: cuántos píxeles ocupa un metro horizontal de algo que mira a la cámara, medido con
     la proyección de la lente (no con una fórmula aparte). La vista 3D usa la misma proyección: lo que se ve y las
     cuentas son lo mismo.
   Convención 3D: X = este (derecha del plano), Y = arriba, Z = la «y» del plano (hacia abajo en la pantalla). Rumbo en
   grados desde +X hacia +Z (en el plano, en el sentido de las agujas del reloj). Inclinación: grados hacia abajo. */

export const RAD = Math.PI / 180;

// IEC 62676-4: píxeles por metro (horizontales) que hacen falta en el objetivo para cada tarea
export const DORI = [
  { k: 'I', n: 'Identificar', ppm: 250, c: '#0F9D58', t: 'Se reconoce la cara de alguien que no conocés o se lee una patente.' },
  { k: 'R', n: 'Reconocer', ppm: 125, c: '#7CB342', t: 'Se sabe si es alguien que ya conocés.' },
  { k: 'O', n: 'Observar', ppm: 62.5, c: '#F4B400', t: 'Se ve la ropa, los colores y qué está haciendo.' },
  { k: 'D', n: 'Detectar', ppm: 25, c: '#F2711C', t: 'Se nota que hay una persona o un vehículo.' }
];
export const nivelDe = ppm => DORI.findIndex(d => ppm >= d.ppm);   // 0 = Identificar … 3 = Detectar, −1 = nada

// diagonal útil de cada formato de sensor, en mm (tabla de formatos ópticos; 1/2,8" = Sony IMX307/327, 1/2,9" = IMX322)
export const FORMATOS = [['1/4"', 4.5], ['1/3,6"', 5.0], ['1/3,2"', 5.68], ['1/3"', 6.0], ['1/2,9"', 6.23], ['1/2,8"', 6.46], ['1/2,7"', 6.72], ['1/2,5"', 7.18],
  ['1/2,3"', 7.66], ['1/2"', 8.0], ['1/1,8"', 8.93], ['1/1,7"', 9.5], ['2/3"', 11.0], ['1/1,2"', 12.86], ['1"', 16.0]];
export const diagFormato = f => { const s = String(f || '').replace('.', ','); const x = FORMATOS.find(q => q[0] === s); return x ? x[1] : null; };
// tamaño del píxel (mm) suponiendo que la imagen usa toda la diagonal del sensor
export const pixelDe = (formato, W, H) => { const d = diagFormato(formato); return d ? d / Math.hypot(W, H) : null; };

/* ---------- la familia de proyecciones ---------- */
const E = 1e-9;
export const G = (k, a) => k > E ? Math.tan(k * a) / k : k < -E ? Math.sin(-k * a) / -k : a;              // r / fc
export const Gi = (k, t) => k > E ? Math.atan(k * t) / k : k < -E ? Math.asin(Math.min(1, -k * t)) / -k : t; // inversa
export const Gd = (k, a) => k > E ? 1 / Math.cos(k * a) ** 2 : k < -E ? Math.cos(-k * a) : 1;                 // dG/da

// k tal que G(k, θ) = T. G crece con k; el dominio es |k|·θ < π/2. Si no hay solución se queda en el borde.
export function ajustarK(theta, T) {
  let lo = -Math.PI / (2 * theta) + 1e-6, hi = Math.min(Math.PI / (2 * theta) - 1e-6, 3);
  if (T <= G(lo, theta)) return lo;
  if (T >= G(hi, theta)) return hi;
  for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (G(m, theta) < T) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/* Con los tres ángulos de la hoja (horizontal, vertical y diagonal), la forma de la lente (k) no depende de la densidad:
   la diagonal de una lente radial sale de la horizontal y la vertical. θd(k) baja cuando k sube (menos deformación). */
export function kDiagonal(th, tv, td) {
  const f = k => Gi(k, Math.hypot(G(k, th), G(k, tv)));
  let lo = -Math.PI / (2 * td) + 1e-4, hi = Math.min(3, Math.PI / (2 * th) - 1e-4);
  if (f(lo) <= td) return lo;
  if (f(hi) >= td) return hi;
  for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (f(m) > td) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/* Corrección por eje, para que los bordes caigan en los ángulos de la hoja sin tocar el centro:
   x = ue·S(u/ue) con S(0) = 0, S'(0) = 1 (la densidad del centro no cambia) y S(1) = 1 + c (el borde va a donde dice la hoja).
   Si hay que achicar (c < 0): S(t) = s·atan(a·t)/atan(a); si hay que agrandar: S(t) = s·tan(a·t)/tan(a). Siempre crece. */
function corrPar(c) {
  if (Math.abs(c) < 1e-9) return { m: 0 };
  const s = 1 + c, g = s < 1 ? (a => a / Math.atan(a) - 1 / s) : (a => a / Math.tan(a) - 1 / s);
  let lo = 1e-9, hi = s < 1 ? 1e7 : Math.PI / 2 - 1e-9;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if ((g(m) < 0) === (s < 1)) lo = m; else hi = m; }
  return { m: s < 1 ? 1 : 2, a: (lo + hi) / 2, s };
}
const Sx = (P, t) => P.m === 0 ? t : P.m === 1 ? P.s * Math.atan(P.a * t) / Math.atan(P.a) : P.s * Math.tan(P.a * t) / Math.tan(P.a);
const Si = (P, x) => P.m === 0 ? x : P.m === 1 ? Math.tan(Math.max(-1.5707, Math.min(1.5707, x / P.s * Math.atan(P.a)))) / P.a : Math.atan(x * Math.tan(P.a) / P.s) / P.a;

/* lente({ W, H, fc, h, v, d }): fc en px/rad; h, v, d = ángulos de la hoja en grados (opcionales).
   Devuelve proyectar(x, y, z) → [xd, yd] en píxeles desde el centro (y hacia arriba) o null, y rayo(xd, yd) → dirección.
   Con los tres ángulos, la forma (k) sale de ellos y la corrección de cada eje acomoda la densidad del centro; si eso pide
   corregir más de un 50 %, la forma se ajusta al ángulo horizontal con la densidad del centro (la diagonal queda libre).
   Si la hoja no cierra (pasa: alguna tabla DORI pide más densidad que la que permite el ángulo), igual se respetan la
   densidad del centro y los ángulos horizontal y vertical. rect: lente sin deformación (cuando la densidad salió del ángulo). */
export function lente({ W, H, fc, h = null, v = null, d = null, rect = false }) {
  const R = Math.hypot(W, H) / 2, th = h ? h / 2 * RAD : null, tv = v ? v / 2 * RAD : null, td = d ? d / 2 * RAD : null;
  const armar = (k, base) => {
    const lim = Math.min(Math.abs(k) > E ? Math.PI / (2 * Math.abs(k)) - 1e-4 : Infinity, 89.5 * RAD);
    let ue = W / 2, ve = H / 2, cx = 0, cy = 0;
    if (th) { ue = fc * G(k, Math.min(th, lim)); cx = W / (2 * ue) - 1; }
    if (tv) { ve = fc * G(k, Math.min(tv, lim)); cy = H / (2 * ve) - 1; }
    const ok = th == null || th < lim, esq = Gi(k, Math.min(Math.hypot(ue, ve) / fc, G(k, lim) * (1 - 1e-9)));
    const valida = ok && cx > -0.9 && cy > -0.9 && Math.hypot(ue, ve) < fc * G(k, lim) && esq < lim;
    return { k, base, lim, ue, ve, cx, cy, valida, pena: Math.max(Math.abs(cx), Math.abs(cy)) };
  };
  const C = [];
  if (rect) C.push(armar(1, 'rect'));   // densidad sacada del ángulo: se toma la lente como rectilínea (cuenta conservadora)
  else {
    // con menos de 45° de ancho el redondeo de la hoja (grados enteros) mueve mucho la diagonal: ahí manda el ángulo horizontal
    if (th && tv && td && h >= 45) { const c = armar(kDiagonal(th, tv, td), 'hvd'); if (c.valida && c.pena <= 0.5) C.push(c); }
    if (!C.length && th) C.push(armar(ajustarK(th, W / 2 / fc), 'h'));
    if (!C.length && td) C.push(armar(ajustarK(td, R / fc), 'd'));
    if (!C.length) C.push(armar(1, 'rect'));
  }
  const A = C[0];
  const { k, lim, ue, ve, cx, cy, base } = A, Px = corrPar(cx), Py = corrPar(cy), Gmax = G(k, lim);
  function proyectar(x, y, z) {
    const rr = Math.hypot(x, y), th2 = Math.atan2(rr, z);
    if (th2 >= lim) return null;
    const rho = fc * G(k, th2), ux = rr > 1e-12 ? rho * x / rr : 0, uy = rr > 1e-12 ? rho * y / rr : 0;
    return [ue * Sx(Px, ux / ue), ve * Sx(Py, uy / ve)];
  }
  function rayo(xd, yd) {
    const ux = ue * Si(Px, xd / ue), uy = ve * Si(Py, yd / ve), rho = Math.hypot(ux, uy);
    if (rho < 1e-12) return [0, 0, 1];
    const t2 = Gi(k, Math.min(rho / fc, Gmax)), s = Math.sin(t2);
    return [s * ux / rho, s * uy / rho, Math.cos(t2)];
  }
  const ang = q => Math.acos(Math.max(-1, Math.min(1, q[2]))) / RAD * 2;
  const L = { W, H, fc, k, cx, cy, ue, ve, lim, base, proyectar, rayo, Px, Py };
  L.hfov = ang(rayo(W / 2, 0)); L.vfov = ang(rayo(0, H / 2)); L.dfov = ang(rayo(W / 2, H / 2));
  L.hRect = 2 * Math.atan(W / 2 / fc) / RAD;   // el ángulo que tendría sin deformar
  return L;
}

/* ---------- cámara armada: catálogo o genérica → lente ---------- */
/* Un modelo del catálogo: { W, H, sensor, lentes: [{ f, h, v, d, dori: [D, O, R, I] }], vari, pixel } (ver catalogo.js).
   Para una varifocal, f entre la más corta y la más larga: densidad y ángulos se interpolan en escala logarítmica
   entre los dos extremos de la hoja (en los extremos da exactamente lo publicado). */
const lerpLog = (a, b, t) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t);
function fcDeLente(M, q) {   // { fc, fuente }
  if (q.dori && q.dori[0]) return { fc: q.dori[0] * 25, fuente: 'dori' };
  const p = M.pixel || (M.sensor ? pixelDe(M.sensor, M.W, M.H) : null);
  if (q.f && p && M.usarFocal !== false) return { fc: q.f / p, fuente: 'focal' };
  if (q.h) return { fc: M.W / 2 / Math.tan(q.h / 2 * RAD), fuente: 'angulo' };
  return { fc: M.W / 2 / Math.tan(45 * RAD), fuente: 'angulo' };
}
export function datosLente(M, f) {
  const L = M.lentes;
  if (!M.vari || L.length < 2) { const q = L.find(x => Math.abs(x.f - f) < 1e-6) || L[0], F = fcDeLente(M, q); return Object.assign({ f: q.f }, q, F, { rect: F.fuente === 'angulo' }); }
  const a = L[0], b = L[L.length - 1], ff = Math.max(a.f, Math.min(b.f, f || a.f)), t = Math.log(ff / a.f) / Math.log(b.f / a.f);
  const A = fcDeLente(M, a), B = fcDeLente(M, b), ta = x => Math.tan(x / 2 * RAD), an = (x, y) => x && y ? 2 * Math.atan(lerpLog(ta(x), ta(y), t)) / RAD : null;
  return { f: ff, h: an(a.h, b.h), v: an(a.v, b.v), d: an(a.d, b.d), fc: lerpLog(A.fc, B.fc, t), fuente: A.fuente, rect: A.fuente === 'angulo', interpolada: t > 1e-6 && t < 1 - 1e-6 };
}
/* Cámara genérica: resolución, formato del sensor, focal y (si se sabe) el ángulo horizontal de la hoja.
   Sin el ángulo, se supone una lente sin deformación: ángulo = 2·atan(ancho del sensor / 2·focal). */
export function datosGenerica(g) {
  const p = g.pixel || pixelDe(g.sensor, g.W, g.H) || 0.002, fc = g.f / p;
  return { f: g.f, fc, h: g.h || null, v: g.h ? (g.v || null) : null, d: null, fuente: 'focal', pixel: p, anchoSensor: p * g.W };
}

/* ---------- pose: dónde está y para dónde mira ---------- */
export function pose(c) {
  const th = (c.rumbo || 0) * RAD, t = (c.incl || 0) * RAD, ct = Math.cos(t), st = Math.sin(t), cth = Math.cos(th), sth = Math.sin(th);
  return { C: [c.x, c.alto, c.y], f: [ct * cth, -st, ct * sth], r: [-sth, 0, cth], u: [cth * st, ct, sth * st] };
}
export function aCamara(P, p) { const d = [P[0] - p.C[0], P[1] - p.C[1], P[2] - p.C[2]];
  return [d[0] * p.r[0] + d[1] * p.r[1] + d[2] * p.r[2], d[0] * p.u[0] + d[1] * p.u[1] + d[2] * p.u[2], d[0] * p.f[0] + d[1] * p.f[1] + d[2] * p.f[2]]; }
// píxel (desde la esquina de arriba a la izquierda) de un punto del mundo, o null si no entra en la imagen
export function pixel(L, p, P, margen = 0) {
  const c = aCamara(P, p); if (c[2] <= 1e-6) return null; const q = L.proyectar(c[0], c[1], c[2]); if (!q) return null;
  if (Math.abs(q[0]) > L.W / 2 + margen || Math.abs(q[1]) > L.H / 2 + margen) return null;
  return [L.W / 2 + q[0], L.H / 2 - q[1]];
}
// píxeles por metro horizontal en un punto, para algo que mira a la cámara (con la proyección de la lente)
export function ppmEn(L, p, P) {
  const d = [P[0] - p.C[0], P[1] - p.C[1], P[2] - p.C[2]], s = Math.hypot(d[0], d[1], d[2]); if (s < 1e-6) return Infinity;
  let e = [-d[2], 0, d[0]], n = Math.hypot(e[0], e[2]); if (n < 1e-9) { e = p.r; n = 1; }
  const dl = Math.min(0.02, s * 0.005), Q = [P[0] + e[0] / n * dl, P[1], P[2] + e[2] / n * dl];
  const a = aCamara(P, p), b = aCamara(Q, p); if (a[2] <= 1e-6 || b[2] <= 1e-6) return 0;
  const pa = L.proyectar(a[0], a[1], a[2]), pb = L.proyectar(b[0], b[1], b[2]); if (!pa || !pb) return 0;
  return Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) / dl;
}

/* ---------- resumen de una cámara montada ---------- */
// h = altura de lo que se mira (cara 1,6 m; patente 0,5 m). Distancias horizontales desde el pie de la cámara.
export function resumen(L, c, h, alcanceLuz) {
  const dz = c.alto - h, hz = s => s > Math.abs(dz) ? Math.sqrt(s * s - dz * dz) : 0;
  const dori = DORI.map(q => { const s = L.fc / q.ppm; return { ...q, s, r: hz(s) }; });
  const t = (c.incl || 0) * RAD, vh = L.vfov / 2 * RAD, abajo = t + vh, arriba = t - vh;
  // zona ciega: lo que queda entre el pie de la cámara y el borde de abajo de la imagen (en el eje, a la altura h)
  const ciego = dz <= 0 ? 0 : abajo >= Math.PI / 2 ? 0 : dz / Math.tan(abajo);
  const lejos = dz <= 0 || arriba <= 0 ? Infinity : dz / Math.tan(arriba);   // donde el borde de arriba toca la altura h
  const mira = dz > 0 && t > 0 ? dz / Math.tan(t) : Infinity;                  // donde el centro de la imagen toca la altura h
  const luz = alcanceLuz ? hz(alcanceLuz) : null;
  return { dori, ciego, lejos, mira, luz, dz };
}
export const ppmA = (L, s) => L.fc / s;   // en el centro de la imagen, a s metros en línea recta
export const anchoEscena = (L, s) => 2 * s * Math.tan(L.hfov / 2 * RAD);
