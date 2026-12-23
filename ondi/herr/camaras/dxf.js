/* Ondi Cámaras · leer un plano DXF (el formato de intercambio de AutoCAD; el DWG es cerrado: se exporta a DXF desde AutoCAD,
   BricsCAD, LibreCAD o DraftSight con «Guardar como DXF»). Sin pantalla: se prueba con Node (servidor/pruebas/herr/camaras/dxf.mjs).
   Lee líneas, polilíneas (LWPOLYLINE y POLYLINE), arcos y círculos (en tramos rectos) y los bloques insertados (puertas, muebles),
   con su capa. Las unidades salen de $INSUNITS; si el archivo no las dice, se deducen del tamaño. Todo vuelve en metros, con la
   «y» hacia abajo como el plano de Ondi Cámaras y la esquina de arriba a la izquierda en (margen, margen). */

const UNID = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 14: 0.1 };   // pulgadas, pies, mm, cm, m, dm
export const NOMBRE_UNID = { 0.001: 'milímetros', 0.01: 'centímetros', 0.1: 'decímetros', 1: 'metros', 0.0254: 'pulgadas', 0.3048: 'pies' };

// pares (código, valor) del archivo
function pares(t) { const L = t.split(/\r?\n/), P = []; for (let i = 0; i + 1 < L.length; i += 2) P.push([parseInt(L[i], 10), L[i + 1].trim()]); return P; }

// las entidades de una lista de pares, desde i hasta ENDSEC o ENDBLK → { ents, i }
function entidades(P, i, fin) {
  const ents = []; let e = null, poli = null;
  const cerrar = () => { if (e) { if (e.tipo === 'POLYLINE') poli = e; else if (e.tipo === 'VERTEX' && poli) poli.pts.push([e.x, e.y]); else if (e.tipo === 'SEQEND') { if (poli) ents.push(poli); poli = null; } else ents.push(e); } e = null; };
  for (; i < P.length; i++) {
    const [c, v] = P[i];
    if (c === 0) { cerrar(); if (fin.includes(v)) break; e = { tipo: v, capa: '0', pts: [], x: 0, y: 0 }; continue; }
    if (!e) continue; const n = parseFloat(v);
    if (c === 8) e.capa = v;
    else if (c === 2) e.bloque = v;
    else if (c === 10) { if (e.tipo === 'LWPOLYLINE') e.pts.push([n, 0]); else e.x = n; }
    else if (c === 20) { if (e.tipo === 'LWPOLYLINE' && e.pts.length) e.pts[e.pts.length - 1][1] = n; else e.y = n; }
    else if (c === 11) e.x2 = n; else if (c === 21) e.y2 = n;
    else if (c === 40) e.r = n; else if (c === 50) e.a0 = n; else if (c === 51) e.a1 = n;
    else if (c === 41) e.sx = n; else if (c === 42 && e.tipo === 'INSERT') e.sy = n;
    else if (c === 70) e.flags = parseInt(v, 10);
  }
  cerrar(); return { ents, i };
}

/* texto del DXF → { segs: [{ a, b, capa }] en unidades del archivo, capas: { nombre: cantidad }, esc (metros por unidad), unidadDicha } */
export function leerDXF(texto) {
  const P = pares(String(texto)); if (!P.some(([c, v]) => c === 0 && v === 'SECTION')) throw new Error('El archivo no parece un DXF (no tiene secciones).');
  let unid = null; const bloques = {}; let ents = [];
  for (let i = 0; i < P.length; i++) {
    const [c, v] = P[i];
    if (c === 9 && v === '$INSUNITS' && P[i + 1]) unid = parseInt(P[i + 1][1], 10);
    if (c === 2 && v === 'BLOCKS' && P[i - 1] && P[i - 1][1] === 'SECTION') {
      for (i++; i < P.length && !(P[i][0] === 0 && P[i][1] === 'ENDSEC'); i++) if (P[i][0] === 0 && P[i][1] === 'BLOCK') {
        let nom = '', bx = 0, by = 0; for (i++; i < P.length && P[i][0] !== 0; i++) { if (P[i][0] === 2) nom = P[i][1]; if (P[i][0] === 10) bx = +P[i][1]; if (P[i][0] === 20) by = +P[i][1]; }
        const r = entidades(P, i, ['ENDBLK', 'ENDSEC']); bloques[nom] = { ents: r.ents, bx, by }; i = r.i; }
    }
    if (c === 2 && v === 'ENTITIES' && P[i - 1] && P[i - 1][1] === 'SECTION') { const r = entidades(P, i + 1, ['ENDSEC']); ents = r.ents; i = r.i; }
  }
  const segs = [], capas = {};
  const sumar = (a, b, capa) => { if (!isFinite(a[0] + a[1] + b[0] + b[1]) || (a[0] === b[0] && a[1] === b[1])) return; segs.push({ a, b, capa }); capas[capa] = (capas[capa] || 0) + 1; };
  const arco = (cx, cy, r, a0, a1, capa, T) => { let d = ((a1 - a0) % 360 + 360) % 360; if (d === 0) d = 360; const n = Math.max(4, Math.ceil(d / 15)); let ant = null;
    for (let k = 0; k <= n; k++) { const a = (a0 + d * k / n) * Math.PI / 180, q = T([cx + r * Math.cos(a), cy + r * Math.sin(a)]); if (ant) sumar(ant, q, capa); ant = q; } };
  const dibujar = (lista, T, capaPadre, prof) => { for (const e of lista) { const capa = e.capa === '0' && capaPadre ? capaPadre : e.capa;
    if (e.tipo === 'LINE') sumar(T([e.x, e.y]), T([e.x2, e.y2]), capa);
    else if (e.tipo === 'LWPOLYLINE' || e.tipo === 'POLYLINE') { const p = e.pts.map(T); for (let k = 1; k < p.length; k++) sumar(p[k - 1], p[k], capa); if ((e.flags & 1) && p.length > 2) sumar(p[p.length - 1], p[0], capa); }
    else if (e.tipo === 'CIRCLE' && e.r > 0) arco(e.x, e.y, e.r, 0, 360, capa, T);
    else if (e.tipo === 'ARC' && e.r > 0) arco(e.x, e.y, e.r, e.a0 || 0, e.a1 || 0, capa, T);
    else if (e.tipo === 'INSERT' && bloques[e.bloque] && prof < 4) { const B = bloques[e.bloque], sx = e.sx || 1, sy = e.sy || sx, a = (e.a0 || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
      dibujar(B.ents, q => { const x = (q[0] - B.bx) * sx, y = (q[1] - B.by) * sy; return T([e.x + x * co - y * si, e.y + x * si + y * co]); }, capa, prof + 1); } } };
  dibujar(ents, q => q, null, 0);
  if (!segs.length) throw new Error('El DXF no tiene líneas que se puedan leer.');
  let esc = UNID[unid] || null; const dicha = !!esc;
  if (!esc) { const ext = extension(segs), ancho = Math.max(ext.x1 - ext.x0, ext.y1 - ext.y0); esc = ancho > 3000 ? 0.001 : ancho > 300 ? 0.01 : 1; }   // un edificio: miles si es mm, cientos si es cm
  return { segs, capas, esc, unidadDicha: dicha };
}
export function extension(segs) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const s of segs) for (const q of [s.a, s.b]) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; } return { x0, y0, x1, y1 }; }

/* a metros y a la orientación del plano. capasPared: las que son paredes. → { ancho, alto, paredes: [{ a, b }], dibujo: [{ a, b, pared }] } */
export function aPlano(D, capasPared, esc = D.esc, margen = 1) {
  const usa = D.segs, ext = extension(usa), set = new Set(capasPared);
  const T = q => [Math.round(((q[0] - ext.x0) * esc + margen) * 1000) / 1000, Math.round(((ext.y1 - q[1]) * esc + margen) * 1000) / 1000];
  const paredes = [], dibujo = [];
  for (const s of usa) { const a = T(s.a), b = T(s.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]); const pared = set.has(s.capa) && L >= 0.05; dibujo.push({ a, b, pared }); if (pared) paredes.push({ a, b }); }
  return { ancho: Math.round(((ext.x1 - ext.x0) * esc + 2 * margen) * 100) / 100, alto: Math.round(((ext.y1 - ext.y0) * esc + 2 * margen) * 100) / 100, paredes, dibujo };
}
// las capas que parecen paredes por su nombre (muro, pared, tabique, wall, A-WALL…)
export const pareceDePared = nombre => /mur|pared|tabiq|wall|muro|mamp|parede/i.test(nombre);
