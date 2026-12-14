/* Ondi Cámaras · zonas a cubrir con un nivel pedido (una puerta para identificar, una caja para reconocer, un portón
   para leer patentes). Sin pantalla: se prueba con Node (servidor/pruebas/herr/camaras/grabacion.mjs).
   Una zona es un rectángulo { x, y, w, l, rot } con el nivel que se pide (0 = Identificar … 3 = Detectar, como DORI) y la
   altura a la que se mira (cara 1,6 m, patente 0,5 m). Se recorre la zona en una grilla y en cada punto se toma la mejor
   cámara (la misma cuenta que la cobertura del plano, con paredes, obstáculos y, de noche, la luz de cada cámara).
   «Cumple» cuando el nivel pedido llega al 95 % o más del área (la grilla y los bordes de la zona hacen que el 100 % justo
   sea poco práctico); «casi» desde el 70 %. Lo ocupado por obstáculos no cuenta. */
import { esquinas, dentro, nivelEn } from './cobertura.js?v=4';

export const CUMPLE = 95, CASI = 70;
export const ALTURAS = [[1.6, 'Caras · 1,6 m'], [0.5, 'Patentes · 0,5 m']];

// puntos de la grilla dentro de la zona (centro de cada celda), con un paso que deja ~2500 puntos y nunca menos de 10 cm
export function puntos(z, max = 2500) {
  const paso = Math.max(0.1, Math.sqrt(z.w * z.l / max)), nu = Math.max(1, Math.round(z.w / paso)), nv = Math.max(1, Math.round(z.l / paso));
  const c = Math.cos((z.rot || 0) * Math.PI / 180), s = Math.sin((z.rot || 0) * Math.PI / 180), P = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = -z.w / 2 + (i + 0.5) * z.w / nu, v = -z.l / 2 + (j + 0.5) * z.l / nv; P.push([z.x + u * c - v * s, z.y + u * s + v * c]); }
  return { P, area: z.w * z.l / (nu * nv) };
}

/* cobs: [{ cam, cob }] con la cobertura de cada cámara a la altura de la zona; obst: obstáculos (lo ocupado no cuenta).
   → { pct (0–100), niveles: m² por nivel [I, R, O, D], nada: m², total: m², estado: 'cumple' | 'casi' | 'no', mejor: { cam, pct } } */
export function cumplimiento(z, cobs, obst = []) {
  const { P, area } = puntos(z), niv = [0, 0, 0, 0], porCam = new Map(); let total = 0, nada = 0, bien = 0;
  for (const [x, y] of P) {
    if (obst.some(o => o.tipo !== 'techo' && dentro(o, x, y))) continue; total++;
    let mejor = 9;
    for (const { cam, cob } of cobs) { const v = nivelEn(cob, x, y); if (v >= 0 && v <= z.nivel) porCam.set(cam.id, (porCam.get(cam.id) || 0) + 1); if (v >= 0 && v < mejor) mejor = v; }
    if (mejor < 9) { niv[mejor]++; if (mejor <= z.nivel) bien++; } else nada++;
  }
  const pct = total ? bien / total * 100 : 0;
  let mejorCam = null; for (const [id, n] of porCam) if (!mejorCam || n > mejorCam.n) mejorCam = { id, n };
  return { pct, niveles: niv.map(n => n * area), nada: nada * area, total: total * area, estado: pct >= CUMPLE ? 'cumple' : pct >= CASI ? 'casi' : 'no',
    mejor: mejorCam ? { id: mejorCam.id, pct: mejorCam.n / Math.max(1, total) * 100 } : null };
}
export { esquinas };
