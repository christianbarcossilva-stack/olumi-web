/* Ondi Cámaras · grabación, PoE, cable y lista de materiales. Sin pantalla: se prueba con Node (servidor/pruebas/herr/camaras/grabacion.mjs).

   De dónde sale cada número (y qué es estimado):
   - Bitrate por cámara (Mbps), si no se pone a mano: regla de Kush Amerasinghe (Adobe, «H.264 Primer», muy usada para
     calcular ancho de banda de video): bits por segundo = ancho × alto × cuadros por segundo × movimiento × 0,07, con
     movimiento 1 (poco: un pasillo, un depósito de noche), 2 (normal: una entrada, una playa de estacionamiento) o 4
     (mucho: una calle, una caja con gente). Eso es H.264.
     H.265: la mitad de H.264 (es la meta con que se diseñó el estándar, ITU-T H.265 / HEVC: la misma calidad con la mitad
     de bits). H.265+ y los códecs «inteligentes» (H.265+, Smart H.265, U-Code): 60 % de H.265; los fabricantes prometen
     hasta la mitad en escenas quietas, con movimiento ahorran menos. TODO ESTO ES ESTIMADO: el bitrate real depende de la
     escena, la noche (el ruido del infrarrojo lo sube) y la calidad que se configure. Si se sabe, se pone a mano.
   - Espacio: Mbps × 1.000.000 / 8 × 3600 × horas por día × días / 10¹² = TB (decimales, como se venden los discos).
     Se suma un 10 % de margen (el grabador no conviene llenarlo al ras y el disco formateado da un poco menos).
   - Consumo (W): el de la hoja de datos del modelo (renglón «Power» o «Consumo máx.»), que se escribe por modelo.
     Si falta, uno estimado por tipo de cámara, que la pantalla y el informe marcan como estimado.
   - Switch PoE: presupuesto ≥ consumo total × 1,25 (no usar más del 80 % del presupuesto del switch; práctica habitual).
     Algunos switches reservan por clase (15,4 W por puerto 802.3af) y no por consumo real: se avisa.
   - Cable: recorrido en L desde el rack (|Δx| + |Δy|, como va por bandeja o caño, pegado a las paredes) + la subida hasta
     la altura de la cámara + 1,5 m de puntas (dentro del rack y la gaza en la cámara), con 10 % de reserva. Estimado.
     Más de 90 m en un tramo pasa el enlace permanente de TIA-568 (100 m de canal con los cordones): se avisa. */

export const CODECS = { h264: { n: 'H.264', k: 1 }, h265: { n: 'H.265', k: 0.5 }, h265p: { n: 'H.265+ (códec inteligente)', k: 0.3 } };
export const MOVIMIENTO = { poco: { n: 'Poco', k: 1, t: 'Pasillo, depósito, de noche' }, normal: { n: 'Normal', k: 2, t: 'Entrada, estacionamiento' }, mucho: { n: 'Mucho', k: 4, t: 'Calle, caja con gente' } };
export const DISCOS = [1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20];   // TB, tamaños comunes de discos para videovigilancia
export const CANALES = [4, 8, 16, 32, 64, 128];
export const PUERTOS = [4, 8, 16, 24, 48];
export const MARGEN_DISCO = 0.10, MARGEN_POE = 1.25, RESERVA_CABLE = 0.10, PUNTAS_CABLE = 1.5, MAX_TRAMO = 90, CAJA_CABLE = 305;
const BAHIAS = { 4: 1, 8: 2, 16: 4, 32: 8, 64: 8, 128: 16 };   // bahías típicas de un grabador de esos canales (conviene confirmarlo con el modelo)

export function grabacionVacia() { return { dias: 30, codec: 'h265', modo: 'continua', horasMov: 6, fps: 15, movimiento: 'normal', consumos: {}, bitrates: {} }; }

// bitrate estimado (Mbps) de una cámara de W × H píxeles
export function bitrateEstimado(W, H, fps, movimiento, codec) {
  const m = (MOVIMIENTO[movimiento] || MOVIMIENTO.normal).k, c = (CODECS[codec] || CODECS.h265).k;
  return W * H * fps * m * 0.07 * c / 1e6;
}
// consumo estimado por tipo de cámara, cuando no se escribió el de la hoja (W)
export function consumoEstimado(M) {
  if (!M) return 7;
  if (M.vari) return 12;                      // lente motorizada: motor y más infrarrojo
  if (M.luz === 'blanca') return 8;            // luz blanca de noche
  if (M.W * M.H >= 7e6) return 9;              // 4K: más procesador
  if (M.forma === 'mini' || M.marca === 'ubnt') return 5;
  return 7;
}
export const tb = (mbps, horasDia, dias) => mbps * 1e6 / 8 * 3600 * horasDia * dias / 1e12;

// el disco: la menor cantidad de discos (de hasta 16 TB cada uno) que entran en el grabador y suman lo necesario
export function discos(necesario, bahias) {
  for (let n = 1; n <= bahias; n++) { const t = DISCOS.find(d => d * n >= necesario && d <= 16); if (t) return { n, tb: t, total: t * n }; }
  const t = DISCOS.find(d => d * bahias >= necesario); if (t) return { n: bahias, tb: t, total: t * bahias };
  return { n: bahias, tb: DISCOS[DISCOS.length - 1], total: DISCOS[DISCOS.length - 1] * bahias, falta: true };
}

/* El cálculo completo.
   cams: [{ id, nombre, modelo (id), W, H, M (modelo del catálogo o null), x, y, alto }]
   G: la grabación del proyecto (grabacionVacia()) · rack: { x, y } o null */
export function calcular(cams, G0, rack) {
  const G = Object.assign(grabacionVacia(), G0 || {}), horas = G.modo === 'evento' ? Math.max(0, Math.min(24, G.horasMov)) : 24;
  const filas = cams.map(c => {
    const manual = G.bitrates && G.bitrates[c.id], est = bitrateEstimado(c.W, c.H, G.fps, G.movimiento, G.codec);
    const mbps = manual > 0 ? manual : est;
    const wMano = G.consumos && G.consumos[c.modelo], wHoja = wMano > 0 ? wMano : c.M && c.M.w > 0 ? c.M.w : 0, w = wHoja > 0 ? wHoja : consumoEstimado(c.M);   // a mano, de la hoja del catálogo o estimado
    let cable = null;
    if (rack) { const h = Math.abs(c.x - rack.x) + Math.abs(c.y - rack.y), v = (c.alto || 3) + PUNTAS_CABLE; cable = { horizontal: h, vertical: v, total: Math.ceil((h + v) * (1 + RESERVA_CABLE)) }; }
    return { id: c.id, nombre: c.nombre, modelo: c.modelo, mbps, estimado: !(manual > 0), mbpsEst: est, tb: tb(mbps, horas, G.dias), w, wEstimado: !(wHoja > 0), cable, largo: cable ? cable.total > MAX_TRAMO : false };
  });
  const mbps = filas.reduce((a, f) => a + f.mbps, 0), neto = filas.reduce((a, f) => a + f.tb, 0), necesario = neto * (1 + MARGEN_DISCO);
  const n = cams.length, canales = CANALES.find(k => k >= Math.max(1, n)) || CANALES[CANALES.length - 1], bahias = BAHIAS[canales] || 8;
  const disco = necesario > 0 ? discos(necesario, bahias) : null;
  const w = filas.reduce((a, f) => a + f.w, 0), presupuesto = w * MARGEN_POE, puertos = PUERTOS.find(k => k >= Math.max(1, n)) || PUERTOS[PUERTOS.length - 1];
  const at = filas.some(f => f.w > 12.95);   // más de lo que da un puerto 802.3af en la cámara: hace falta 802.3at (PoE+)
  const cable = rack ? filas.reduce((a, f) => a + f.cable.total, 0) : null;
  return { G, horas, filas, mbps, neto, necesario, canales, libres: canales - n, bahias, disco, w, presupuesto, puertos, at, porClase: n * 15.4,
    cable, cajas: cable ? Math.ceil(cable / CAJA_CABLE) : null, largos: filas.filter(f => f.largo).length,
    estimadoBitrate: filas.some(f => f.estimado), estimadoW: filas.some(f => f.wEstimado) };
}

/* La lista de materiales: cámaras por modelo y lo que sale del cálculo (sin precios). Cada renglón: { k (clave estable), item, cant,
   u (unidad), nota, grupo }. extra: los renglones que se agregan a mano ({ item, cant, u, nota }); ocultos: claves que no van. */
export function materiales(cams, R, nombreModelo, extra = [], ocultos = []) {
  const por = new Map(); for (const c of cams) { const k = c.modelo || 'gen'; if (!por.has(k)) por.set(k, { n: 0, c }); por.get(k).n++; }
  const L = [...por.entries()].map(([k, q]) => ({ k: 'cam:' + k, grupo: 'Cámaras', item: nombreModelo(k), cant: q.n, u: 'u.', nota: q.c.nota || 'Cámara IP' }));
  if (cams.length) {
    const n = cams.length, x = o => L.push(Object.assign({ grupo: 'Grabación y red', u: 'u.' }, o));
    x({ k: 'nvr', item: `Grabador de video en red (NVR) de ${R.canales} canales`, cant: 1, nota: `${R.libres} ${R.libres === 1 ? 'canal libre' : 'canales libres'} · que acepte ${Math.ceil(R.mbps)} Mbps de entrada${R.G.codec === 'h265p' ? ' y H.265+' : R.G.codec === 'h265' ? ' y H.265' : ''}` });
    if (R.disco) x({ k: 'disco', item: `Disco para videovigilancia de ${R.disco.tb} TB`, cant: R.disco.n, nota: `${R.disco.total} TB en total para ${fmt(R.necesario, 1)} TB necesarios (${R.G.dias} días)${R.disco.falta ? ' · no alcanza: hace falta otro grabador o menos días' : ''}` });
    x({ k: 'switch', item: `Switch PoE de ${R.puertos} puertos${R.at ? ' PoE+ (802.3at)' : ''}`, cant: 1, nota: `presupuesto PoE de ${Math.ceil(R.presupuesto)} W o más · o un grabador con ${R.puertos} puertos PoE` });
    const y = o => L.push(Object.assign({ grupo: 'Instalación', u: 'u.' }, o));
    if (R.cable != null) y({ k: 'cable', item: 'Cable UTP Cat 6 (exterior donde corresponda)', cant: R.cable, u: 'm', nota: `${R.cajas} ${R.cajas === 1 ? 'caja' : 'cajas'} de ${CAJA_CABLE} m · estimado` });
    y({ k: 'caja', item: 'Caja de conexión estanca para cámara', cant: n, nota: 'una por cámara: guarda la ficha y la gaza de cable' });
    y({ k: 'rj45', item: 'Conectores RJ45 Cat 6', cant: n * 2, nota: 'dos por cámara' });
    y({ k: 'capuchon', item: 'Capuchones para RJ45', cant: n * 2, nota: 'uno por conector' });
    y({ k: 'cordon', item: 'Cordón de parcheo Cat 6 de 1 m', cant: n, nota: 'del panel o la pared al switch' });
  }
  const oc = new Set(ocultos), out = L.filter(r => !oc.has(r.k));
  for (const [i, e] of (extra || []).entries()) if (e) out.push({ k: 'extra:' + i, grupo: 'Agregado a mano', item: String(e.item || '').trim(), cant: e.cant ?? 1, u: e.u || 'u.', nota: String(e.nota || ''), extra: true });   // vacío: recién agregado, se ve para escribirlo (no sale en la planilla ni en el informe)
  return out;
}
// la lista como planilla (CSV con punto y coma, que Excel en español abre directo), con BOM para los acentos
export function csvMateriales(L, cab = ['Grupo', 'Ítem', 'Cantidad', 'Unidad', 'Nota']) {
  const q = v => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  return '\ufeff' + [cab, ...L.filter(r => r.item).map(r => [r.grupo, r.item, typeof r.cant === 'number' ? String(r.cant).replace('.', ',') : r.cant, r.u, r.nota])].map(f => f.map(q).join(';')).join('\r\n') + '\r\n';
}
export const fmt = (v, d = 1) => v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('es-UY', { minimumFractionDigits: 0, maximumFractionDigits: d });
