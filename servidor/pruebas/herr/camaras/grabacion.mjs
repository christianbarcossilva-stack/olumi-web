// Ondi Cámaras · prueba de las cuentas de grabación, PoE, cable, materiales y zonas a cubrir (sin navegador).
//   node servidor/pruebas/herr/camaras/grabacion.mjs
// Cada número se calcula a mano acá al lado (con la fórmula escrita en grabacion.js) y se compara. Sale con 1 si algo no da.
const HERR = process.env.HERR || 'herr';   // HERR=herr-beta prueba la versión en prueba
const { bitrateEstimado, tb, discos, calcular, materiales, consumoEstimado, grabacionVacia, csvMateriales } = await import(`../../../../ondi/${HERR}/camaras/grabacion.js`);
const { cumplimiento, puntos } = await import(`../../../../ondi/${HERR}/camaras/zonas.js`);
const { lente, datosLente } = await import(`../../../../ondi/${HERR}/camaras/optica.js`);
const { CATALOGO, modelo } = await import(`../../../../ondi/${HERR}/camaras/catalogo.js`);
const { cobertura, bordes } = await import(`../../../../ondi/${HERR}/camaras/cobertura.js`);

let fallas = 0; const ok = (c, m) => { console.log((c ? '  bien  ' : '  FALLA ') + m); if (!c) fallas++; };
const cerca = (a, b, t = 1e-9) => Math.abs(a - b) <= t;

console.log('\n1) Bitrate estimado (regla de Kush: ancho × alto × cuadros × movimiento × 0,07)');
ok(cerca(bitrateEstimado(2688, 1520, 15, 'normal', 'h264'), 2688 * 1520 * 15 * 2 * 0.07 / 1e6), `4 MP, 15 cuadros, movimiento normal, H.264: ${bitrateEstimado(2688, 1520, 15, 'normal', 'h264').toFixed(2)} Mbps`);
ok(cerca(bitrateEstimado(2688, 1520, 15, 'normal', 'h265'), 2688 * 1520 * 15 * 2 * 0.07 * 0.5 / 1e6), `en H.265 la mitad: ${bitrateEstimado(2688, 1520, 15, 'normal', 'h265').toFixed(2)} Mbps`);
ok(cerca(bitrateEstimado(2688, 1520, 15, 'normal', 'h265p'), 2688 * 1520 * 15 * 2 * 0.07 * 0.3 / 1e6), `en H.265+ el 60 % de H.265: ${bitrateEstimado(2688, 1520, 15, 'normal', 'h265p').toFixed(2)} Mbps`);
ok(cerca(bitrateEstimado(1920, 1080, 15, 'poco', 'h264') * 4, bitrateEstimado(1920, 1080, 15, 'mucho', 'h264')), 'mucho movimiento es 4 veces poco');

console.log('\n2) Espacio y discos');
ok(cerca(tb(4, 24, 30), 4e6 / 8 * 86400 * 30 / 1e12), `4 Mbps, todo el día, 30 días = ${tb(4, 24, 30).toFixed(3)} TB (1,296)`);
ok(cerca(tb(4, 6, 30), tb(4, 24, 30) / 4), 'grabando 6 horas de movimiento por día, la cuarta parte');
const d1 = discos(9.5, 2), d2 = discos(20, 2), d3 = discos(40, 4), d4 = discos(200, 2);
ok(d1.n === 1 && d1.tb === 10, `9,5 TB en un grabador de 2 bahías: ${d1.n} de ${d1.tb} TB`);
ok(d2.n === 2 && d2.tb === 10, `20 TB: ${d2.n} de ${d2.tb} TB`);
ok(d3.n === 3 && d3.tb === 14, `40 TB en 4 bahías: ${d3.n} de ${d3.tb} TB (la menor cantidad de discos de hasta 16 TB)`);
ok(d4.falta === true, '200 TB en 2 bahías: avisa que no alcanza');

console.log('\n3) Ocho cámaras: grabador, discos, PoE y cable');
const M1 = modelo('hik-2043g2-i'), M2 = modelo('hik-2643g2-izs');
const cams = Array.from({ length: 8 }, (_, i) => { const M = i < 6 ? M1 : M2; return { id: 'c' + i, nombre: 'CAM ' + (i + 1), modelo: M.id, W: M.W, H: M.H, M, x: 2 + i * 5, y: i % 2 ? 18 : 3, alto: 3 }; });
const G = Object.assign(grabacionVacia(), { dias: 30, codec: 'h265', fps: 15, movimiento: 'normal', consumos: { 'hik-2043g2-i': 6.5 }, bitrates: { c7: 6 } });
const R = calcular(cams, G, { x: 0, y: 0 });
const est = bitrateEstimado(2688, 1520, 15, 'normal', 'h265'), totMbps = est * 7 + 6;
ok(cerca(R.mbps, totMbps, 1e-9), `total ${R.mbps.toFixed(2)} Mbps (7 estimadas de ${est.toFixed(2)} y una puesta a mano en 6)`);
ok(cerca(R.neto, tb(totMbps, 24, 30), 1e-9) && cerca(R.necesario, R.neto * 1.1, 1e-9), `${R.neto.toFixed(2)} TB en 30 días, ${R.necesario.toFixed(2)} TB con el 10 % de margen`);
ok(R.canales === 8 && R.libres === 0, `grabador de ${R.canales} canales`);
ok(R.disco && R.disco.total >= R.necesario && R.disco.n <= R.bahias, `discos: ${R.disco.n} de ${R.disco.tb} TB (${R.disco.total} TB) en ${R.bahias} bahías`);
ok(cerca(R.w, 6 * 6.5 + 2 * consumoEstimado(M2)) && R.estimadoW, `consumo ${R.w} W: 6 × 6,5 W de la hoja y 2 estimadas de ${consumoEstimado(M2)} W (marcado como estimado)`);
ok(cerca(R.presupuesto, R.w * 1.25) && R.puertos === 8, `switch de ${R.puertos} puertos con ${R.presupuesto.toFixed(1)} W de presupuesto PoE (25 % de margen)`);
const c3 = cams[3], cab = Math.ceil((Math.abs(c3.x) + Math.abs(c3.y) + c3.alto + 1.5) * 1.1);
ok(R.filas[3].cable.total === cab, `cable de la CAM 4: (|${c3.x}| + |${c3.y}| + ${c3.alto} + 1,5) × 1,1 = ${cab} m`);
ok(R.cable === R.filas.reduce((a, f) => a + f.cable.total, 0) && R.cajas === Math.ceil(R.cable / 305), `${R.cable} m de cable en total, ${R.cajas} caja(s) de 305 m`);
const lejos = calcular([{ ...cams[0], x: 80, y: 30 }], G, { x: 0, y: 0 }); ok(lejos.largos === 1, 'un tramo de más de 90 m queda marcado');
ok(calcular(cams, G, null).cable === null, 'sin rack no se inventa el cable');
const ev = calcular(cams, Object.assign({}, G, { modo: 'evento', horasMov: 6 }), null); ok(cerca(ev.neto, R.neto / 4, 1e-9), 'por movimiento, 6 h por día: la cuarta parte del espacio');
const L = materiales(cams, R, id => modelo(id).modelo);
ok(L[0].item === 'DS-2CD2043G2-I' && L[0].cant === 6 && L[1].cant === 2 && L.some(x => /8 canales/.test(x.item)) && L.some(x => /Switch PoE de 8 puertos/.test(x.item)), 'materiales: cámaras por modelo, grabador, discos, switch, cable y conectores');
ok(L.every(x => !/\$|U\$S|precio/i.test(x.item + x.nota)), 'sin precios');
if (csvMateriales) {   // desde el 18/12 (herr-beta): consumo de la hoja en el catálogo, cajas y conectores, renglones a mano y planilla
  const M3 = modelo('hik-2023g2-i'), c3s = [0, 1, 2].map(i => ({ id: 'h' + i, nombre: 'H' + i, modelo: M3.id, W: M3.W, H: M3.H, M: M3, x: i, y: 0, alto: 3 }));
  const R3 = calcular(c3s, grabacionVacia(), { x: 0, y: 0 });
  ok(cerca(R3.w, 3 * M3.w) && !R3.estimadoW, `con el consumo de la hoja en el catálogo (${M3.w} W) el PoE deja de ser estimado: ${R3.w} W`);
  const L3 = materiales(c3s, R3, id => modelo(id).modelo, [{ item: 'Poste de 4 m', cant: 2, nota: 'para el portón' }], ['capuchon']);
  ok(L3.some(x => x.k === 'caja' && x.cant === 3) && L3.some(x => x.k === 'rj45' && x.cant === 6) && L3.some(x => x.k === 'cordon' && x.cant === 3), 'cajas estancas, RJ45 y cordones: por cámara');
  ok(!L3.some(x => x.k === 'capuchon') && L3.some(x => x.extra && x.item === 'Poste de 4 m' && x.cant === 2), 'se puede sacar un renglón y agregar otro a mano');
  const csv = csvMateriales(L3), filas = csv.trim().split('\r\n');
  ok(csv.charCodeAt(0) === 0xfeff && filas.length === L3.length + 1 && filas[0].split(';').length === 5 && /^Cámaras;DS-2CD2023G2-I;3;u\.;/.test(filas[1]), `planilla CSV con ${filas.length - 1} renglones, separada por punto y coma (Excel en español)`);
  ok(csvMateriales([{ grupo: 'a', item: 'Cable; "exterior"', cant: 1.5, u: 'm', nota: '' }]).includes('"Cable; ""exterior"""') && csvMateriales([{ grupo: 'a', item: 'x', cant: 1.5, u: 'm', nota: '' }]).includes(';1,5;'), 'la planilla escapa el punto y coma y las comillas, y usa coma decimal');
}

console.log('\n4) Zonas a cubrir');
const M = modelo('hik-2043g2-i'), D = datosLente(M, 4), Ln = lente({ W: M.W, H: M.H, fc: D.fc, h: D.h, v: D.v, d: D.d });
const cam = { id: 'k', x: 0, y: 10, alto: 3, rumbo: 0, incl: 15 }, cob = cobertura(cam, Ln, 1.6, Infinity, []);
const puerta = { x: 5, y: 10, w: 1.2, l: 1.2, rot: 0, nivel: 0 }, lejana = { x: 30, y: 10, w: 2, l: 2, rot: 0, nivel: 0 };
const a = cumplimiento(puerta, [{ cam, cob }]), b = cumplimiento(lejana, [{ cam, cob }]), b2 = cumplimiento({ ...lejana, nivel: 3 }, [{ cam, cob }]);
ok(a.estado === 'cumple' && a.pct > 99, `puerta a 5 m para identificar (la cámara identifica hasta ${(Ln.fc / 250).toFixed(1)} m): ${a.pct.toFixed(0)} %, cumple`);
ok(b.estado === 'no' && b.pct < 1, `a 30 m no se identifica: ${b.pct.toFixed(0)} %`);
ok(b2.estado === 'cumple', `pero se detecta (pedido Detectar): ${b2.pct.toFixed(0)} %`);
const mitad = { x: Ln.fc / 250, y: 10, w: 4, l: 1, rot: 0, nivel: 0 }, m2 = cumplimiento(mitad, [{ cam, cob }]);
ok(m2.pct > 35 && m2.pct < 65 && m2.estado === 'no', `zona partida al medio por el límite de Identificar: ${m2.pct.toFixed(0)} % (no cumple)`);
const pared = [{ a: [3, 8], b: [3, 12], alto: 4 }], cobP = cobertura(cam, Ln, 1.6, Infinity, bordes(pared, []));
ok(cumplimiento(puerta, [{ cam, cob: cobP }]).pct < 1, 'una pared alta en el medio la deja en 0 %');
ok(a.mejor && a.mejor.id === 'k', 'dice qué cámara la cubre');
const pg = puntos({ x: 0, y: 0, w: 10, l: 5, rot: 30 }); ok(pg.P.length > 2000 && pg.P.length <= 2600 && cerca(pg.area * pg.P.length, 50, 1e-6), `grilla de ${pg.P.length} puntos que suma los 50 m² de la zona, girada 30°`);
const caja = cumplimiento(puerta, [{ cam, cob }], [{ tipo: 'mueble', x: 5, y: 10, w: 0.6, l: 1.2, rot: 0 }]); ok(cerca(caja.total, 1.2 * 0.6, 0.05), `lo ocupado por un mostrador no cuenta (${caja.total.toFixed(2)} m² libres de 1,44)`);
void CATALOGO;
console.log(fallas ? `\n${fallas} cosas fallaron.\n` : '\nTodo da.\n'); process.exit(fallas ? 1 : 0);
