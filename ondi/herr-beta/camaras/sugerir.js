/* Ondi Cámaras · sugerir dónde y qué cámara poner para que una zona pedida se cumpla. Sin pantalla: se prueba con Node
   (servidor/pruebas/herr/camaras/sugerir.mjs).
   Cómo busca (lo que haría un instalador, pero probando cientos de combinaciones con las mismas cuentas de la pantalla):
   - Dónde se puede poner: si hay paredes, pegada a una pared (cada 1 m, del lado que da a la zona) o a una columna, más baja
     que la pared; si no hay paredes, en un poste alrededor de la zona.
   - A qué altura: para caras, baja (2,6 y 3,2 m: más alto, las caras se ven desde arriba); para patentes y lo demás, 3 y 4 m.
   - Qué cámara: cada lente de cada modelo del catálogo (las varifocales, en cinco focales). Primero se descarta lo que no puede
     llegar (la densidad del centro no alcanza hasta la esquina más lejana de la zona, la zona no entra en el ángulo, o una
     pared tapa la línea a la zona) y después se calcula de verdad la cobertura con paredes, obstáculos y, de noche, la luz.
   - Se apunta al centro de la zona, con la inclinación que pone el centro de la imagen en el centro de la zona.
   Gana la que cumple con más margen y, entre las que cumplen, la más simple: menos resolución, lente fija, más baja. */
import { DORI, RAD } from './optica.js?v=6';
import { CATALOGO } from './catalogo.js?v=6';
import { cobertura, bordes, esquinas, tapado, dentro } from './cobertura.js?v=6';
import { cumplimiento, CUMPLE } from './zonas.js?v=6';
import { lenteDe, datosCam } from './estado.js?v=6';

const hz = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const dSeg = (q, w) => { const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((q[0] - w.a[0]) * dx + (q[1] - w.a[1]) * dy) / l2)); return Math.hypot(w.a[0] + dx * t - q[0], w.a[1] + dy * t - q[1]); };

// lugares donde se puede poner una cámara: [{ x, y, tope (altura máxima), pared: bool }]
export function montajes(P, z, alcance) {
  const L = [], c = [z.x, z.y], obst = P.obstaculos.filter(o => o.tipo !== 'techo');
  for (const w of P.paredes) {
    if (w.alto < 2.4) continue;   // un muro bajo no sirve para colgar una cámara
    const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], Lw = Math.hypot(dx, dy); if (Lw < 0.3) continue;
    const nx = -dy / Lw, ny = dx / Lw, n = Math.max(1, Math.round(Lw)), off = (w.grosor || 0.2) / 2 + 0.12;
    for (let i = 0; i <= n; i++) { const t = Math.min(1, Math.max(0, i / n)), px = w.a[0] + dx * t, py = w.a[1] + dy * t, lado = Math.sign((c[0] - px) * nx + (c[1] - py) * ny) || 1;
      const q = [px + nx * off * lado, py + ny * off * lado]; if (hz(q, c) > alcance || hz(q, c) < 0.8) continue; if (obst.some(o => dentro(o, q[0], q[1]))) continue;
      if (P.paredes.some(o => o !== w && dSeg(q, o) < (o.grosor || 0.2) / 2 + 0.1)) continue;   // no adentro de otra pared (en una esquina o un encuentro)
      L.push({ x: q[0], y: q[1], tope: Math.min(w.alto - 0.2, 6), pared: true }); }
  }
  for (const o of obst) if (o.tipo === 'columna') for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = (o.rot || 0) * RAD, ux = ex * Math.cos(a) - ey * Math.sin(a), uy = ex * Math.sin(a) + ey * Math.cos(a), r = Math.max(o.w, o.l) / 2 + 0.12, q = [o.x + ux * r, o.y + uy * r];
    if (hz(q, c) <= alcance && hz(q, c) >= 0.8) L.push({ x: q[0], y: q[1], tope: Math.min(o.alto - 0.2, 6), pared: true }); }
  if (!L.length) {   // sin paredes: postes alrededor de la zona
    for (const d of [3, 5, 8, 12, 18, 26].filter(d => d <= alcance)) for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI, q = [c[0] + d * Math.cos(a), c[1] + d * Math.sin(a)];
      if (q[0] < 0 || q[1] < 0 || q[0] > P.plano.ancho || q[1] > P.plano.alto) continue; if (obst.some(o => dentro(o, q[0], q[1]))) continue; L.push({ x: q[0], y: q[1], tope: 6, pared: false }); }
  }
  return L;
}

// las lentes a probar: [{ M, f }] (varifocales en cinco focales, en escala logarítmica)
export function lentes(modelos = CATALOGO) {
  const L = [];
  for (const M of modelos) { if (M.vari && M.lentes.length > 1) { const a = M.lentes[0].f, b = M.lentes[M.lentes.length - 1].f; for (let i = 0; i < 5; i++) L.push({ M, f: Math.round(a * Math.pow(b / a, i / 4) * 10) / 10 }); }
    else for (const q of M.lentes) L.push({ M, f: q.f }); }
  return L;
}

/* P: el proyecto · z: la zona · op: { modelos, noche, max (cuántas coberturas calcular), progreso(k, n), cortar() }
   → { lista: [{ cam, pct, estado, M, d }], probadas, descartadas } (hasta 3, la mejor primero) */
export async function sugerir(P, z, op = {}) {
  const nivel = z.nivel, ppm = DORI[nivel].ppm, h = z.alto, noche = op.noche ?? P.momento === 'noche', caras = h >= 1.2;
  const B = bordes(P.paredes, P.obstaculos), obst = P.obstaculos.filter(o => o.tipo !== 'techo'), E4 = esquinas(z), c = [z.x, z.y];
  const radio = Math.max(...E4.map(q => hz(q, c)));
  const LS = lentes(op.modelos).map(q => { const cam0 = { modelo: q.M.id, f: q.f, gen: null }, L = lenteDe(cam0), d = datosCam(cam0); return { ...q, L, s: L.fc / ppm, luz: d.ir }; });
  const alcance = Math.max(...LS.map(q => q.s)) + radio;
  const MS = montajes(P, z, alcance), alturas = caras ? [2.6, 3.2] : [3, 4];
  // 1) lo que puede llegar, con un puntaje previo (más margen, más simple)
  const cand = [];
  for (const m of MS) for (const H of alturas) {
    if (H > m.tope + 1e-6) continue; const d = hz([m.x, m.y], c), lejos = Math.max(...E4.map(q => hz([m.x, m.y], q)));
    if (tapado(B, [m.x, m.y, H], [c[0], c[1], h])) continue;
    const ancho = 2 * Math.atan2(radio, Math.max(0.3, d)) / RAD;
    for (const q of LS) { const sl = Math.hypot(lejos, H - h); if (sl > q.s * 0.97) continue; if (noche && sl > q.luz) continue; if (ancho > q.L.hfov * 0.92) continue;
      const simple = q.M.W * q.M.H / 1e6 + (q.M.vari ? 3 : 0), margen = q.s / sl;
      cand.push({ m, H, d, q, pre: Math.min(margen, 2.2) * 2 - simple * 0.25 - (caras ? (H - 2.6) : 0) - (m.pared ? 0 : 0.5) }); }
  }
  cand.sort((a, b) => b.pre - a.pre);
  // no repetir casi lo mismo: como mucho tres lentes por lugar y altura
  const porLugar = new Map(), elegidas = [];
  for (const k of cand) { const key = `${k.m.x.toFixed(1)},${k.m.y.toFixed(1)},${k.H}`, n = porLugar.get(key) || 0; if (n >= 3) continue; porLugar.set(key, n + 1); elegidas.push(k); if (elegidas.length >= (op.max || 70)) break; }
  // 2) la cuenta de verdad
  const res = [];
  for (const [i, k] of elegidas.entries()) {
    if (op.cortar && op.cortar()) break;
    const rumbo = Math.atan2(c[1] - k.m.y, c[0] - k.m.x) / RAD, incl = Math.max(0, Math.min(90, Math.atan2(k.H - h, Math.max(0.1, k.d)) / RAD));
    const cam = { id: 'sug', x: Math.round(k.m.x * 100) / 100, y: Math.round(k.m.y * 100) / 100, alto: k.H, rumbo: Math.round(rumbo * 2) / 2, incl: Math.round(incl * 2) / 2, modelo: k.q.M.id, f: k.q.f, gen: null };
    const cob = cobertura(cam, k.q.L, h, noche ? k.q.luz : Infinity, B, { n: 360, muestras: 36 }), r = cumplimiento(z, [{ cam, cob }], obst);
    res.push({ cam, pct: r.pct, estado: r.estado, M: k.q.M, d: k.d, simple: k.q.M.W * k.q.M.H / 1e6 + (k.q.M.vari ? 3 : 0) });
    if (op.progreso) op.progreso(i + 1, elegidas.length);
    if (i % 6 === 5) await new Promise(ok => setTimeout(ok, 0));   // la pantalla no se traba
  }
  // 3) primero las que cumplen (la más simple y más baja), después las que más se acercan
  res.sort((a, b) => { const ca = a.pct >= CUMPLE, cb = b.pct >= CUMPLE; if (ca !== cb) return cb - ca; if (ca) return (a.simple - b.simple) || (a.cam.alto - b.cam.alto) || (b.pct - a.pct); return b.pct - a.pct; });
  const lista = []; for (const r of res) { if (lista.some(x => x.M.id === r.M.id && Math.abs(x.cam.f - r.cam.f) < 0.05) || lista.some(x => hz([x.cam.x, x.cam.y], [r.cam.x, r.cam.y]) < 0.6 && x.M.id === r.M.id)) continue; lista.push(r); if (lista.length >= 3) break; }
  return { lista, probadas: res.length, descartadas: cand.length - elegidas.length, montajes: MS.length };
}
