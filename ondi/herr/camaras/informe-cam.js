/* Ondi Cámaras · el informe para el cliente, en PDF (usa el módulo común ondi/herr/comun/informe.js).
   Portada con el plano · resumen · plano con la cobertura de día y de noche · el mosaico (cómo se ven todas juntas en el
   grabador, de día y de noche) · una ficha por cámara (datos, distancias DORI, la cámara de costado, la vista 3D de día y de
   noche con el recorte de la cara o la patente) · zonas pedidas · grabación · lista de materiales (la misma de la pantalla,
   con lo agregado a mano) · de dónde sale cada dato. Las cuentas son las mismas de la pantalla; lo estimado dice que es
   estimado. Sin precios. */
import '../comun/informe.js?v=2';
import { DORI, RAD, resumen as resumenCam } from './optica.js?v=6';
import { MARCAS } from './catalogo.js?v=6';
import { resumenArea } from './cobertura.js?v=6';
import { calcular, materiales, CODECS, MOVIMIENTO, fmt } from './grabacion.js?v=6';
import { CUMPLE, CASI } from './zonas.js?v=6';
import * as E from './estado.js?v=6';
import { perfil } from './perfil.js?v=6';

const n1 = (v, d = 1) => fmt(v, d), m = (v, d) => v == null || !isFinite(v) ? '—' : fmt(v, d ?? (v < 10 ? 2 : 1)) + ' m';
const pct = v => fmt(v, v < 10 ? 1 : 0) + ' %';
const nombreModelo = c => { const d = E.datosCam(c), M = d.M; return M.marca === 'gen' ? 'Cámara genérica' : M.propio ? `${M.modelo} (modelo propio)` : `${MARCAS[M.marca]} ${M.modelo}`; };
const EST = { cumple: 'Cumple', casi: 'Casi', no: 'No cumple' };

// agranda un recorte sin suavizar: cada píxel de la cámara se ve como un cuadradito (como en la pantalla)
function pixelado(src, alto = 300, marco = 3 / 4) {
  const cv = document.createElement('canvas'); cv.height = alto; cv.width = Math.round(alto * marco); const g = cv.getContext('2d');
  g.fillStyle = '#0b0d10'; g.fillRect(0, 0, cv.width, cv.height); if (!src) return cv;
  const s = Math.min(cv.width / src.width, cv.height / src.height), w = src.width * s, h = src.height * s; g.imageSmoothingEnabled = false; g.drawImage(src, (cv.width - w) / 2, (cv.height - h) / 2, w, h); return cv;
}
function conRecuadro(r) { if (!r.recuadro) return r.imagen; const cv = r.imagen, g = cv.getContext('2d'), k = cv.width / r.W; g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, cv.width / 400); g.strokeRect(r.recuadro.x * k, r.recuadro.y * k, r.recuadro.w * k, r.recuadro.h * k); return cv; }
// el dibujo de costado (SVG) pasado a imagen, al doble para que se lea
async function perfilImg(c, L, Rc, h) { const { svg } = perfil(c, L, Rc, h, { ancho: 520, alto: 200 }), im = await window.OndiInforme.cargarImagen('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  const cv = document.createElement('canvas'); cv.width = 1040; cv.height = 400; cv.getContext('2d').drawImage(im, 0, 0, 1040, 400); return cv; }
function textoObjetivo(i) { if (!i) return 'Sin nadie a quien mirar'; if (!i.visible) return `${i.nombre}: ${i.motivo || 'no se ve'}`;
  const lv = DORI[i.nivel]; return `${i.nombre}: ${lv ? lv.n.toLowerCase() : 'ni se detecta'} · ${n1(i.ppm, 0)} px/m a ${m(i.dist, 1)}${i.oscuro ? ' · fuera de la luz' : ''}${i.espaldas ? ' · de espaldas' : ''}`; }

/* ctx: { P, imagen (plano de fondo), plano, cargar3D (→ módulo vista3d), fotos (bool), progreso(texto, k, n), logo (img) }
   → { bytes, paginas } */
export async function armar(ctx) {
  const { P, plano } = ctx, I = window.OndiInforme, hoy = new Date(), cams = P.camaras, momento0 = P.momento;
  const pasos = 5 + (ctx.fotos ? cams.length * 2 : 0); let paso = 0; const avanza = t => ctx.progreso && ctx.progreso(t, ++paso, pasos);
  const fecha = hoy.toLocaleDateString('es-UY', { day: 'numeric', month: 'long', year: 'numeric' });
  const inf = I.crear({ titulo: P.nombre, marca: 'Ondi Cámaras', autor: P.autor || '', asunto: 'Diseño de CCTV', color: '#0B5FFF' });

  // coberturas y zonas de día y de noche (el plano calcula; acá se cambia el momento un rato y se vuelve)
  avanza('Calculando la cobertura de día y de noche…');
  const zonaPl = { x0: 0, y0: 0, x1: P.plano.ancho, y1: P.plano.alto }, obst = P.obstaculos.filter(o => o.tipo !== 'techo'), R = {}, Z = {};
  try { for (const mo of ['dia', 'noche']) { P.momento = mo; R[mo] = resumenArea(cams.map(c => plano.cobDe(c, false).cob), zonaPl, obst, 16000); Z[mo] = new Map(plano.calcularZonas()); } }
  finally { P.momento = momento0; plano.calcularZonas(); }
  const G = calcular(cams.map(c => { const d = E.datosCam(c); return { id: c.id, nombre: c.nombre, modelo: c.gen ? 'gen' : c.modelo, W: d.M.W, H: d.M.H, M: c.gen ? null : d.M, x: c.x, y: c.y, alto: c.alto }; }), P.grab, P.rack);

  avanza('Dibujando el plano…');
  // 1000 px lógicos al doble de densidad: los nombres del plano se leen en la hoja (unos 6 pt)
  const asp = P.plano.alto / P.plano.ancho, ancho = 1000, alto = Math.round(Math.max(320, Math.min(1400, ancho * asp)));
  const planoDia = plano.imagen({ ancho, alto, dpr: 2, noche: false, margen: 16 }), planoNoche = plano.imagen({ ancho, alto, dpr: 2, noche: true, margen: 16 });

  /* ---------- portada ---------- */
  inf.portada({ logo: ctx.logo, herramienta: 'Ondi Cámaras', lema: 'Diseño de videovigilancia', titulo: P.nombre, subtitulo: `${cams.length} ${cams.length === 1 ? 'cámara' : 'cámaras'} sobre el plano de ${m(P.plano.ancho, 1)} × ${m(P.plano.alto, 1)}`,
    datos: [['Cliente', P.cliente || '—'], ['Fecha', fecha], ['Hecho por', P.autor || '—']], imagen: planoDia,
    nota: 'La cobertura del plano usa la tabla de cada fabricante y la norma IEC 62676-4 (DORI). Antes de instalar, confirmá con la hoja de datos del modelo exacto.' });

  /* ---------- resumen ---------- */
  const rd = R.dia, rn = R.noche, vis = r => r && r.total ? (r.total - r.nada) / r.total * 100 : 0;
  inf.seccion('Resumen', { texto: `${cams.length} ${cams.length === 1 ? 'cámara cubre' : 'cámaras cubren'} el ${pct(vis(rd))} del área libre del plano (${n1(rd.total, 0)} m²) mirando a ${m(P.analisis)} de altura${P.analisis >= 1.2 ? ' (la de una cara)' : P.analisis > 0 ? ' (la de una patente)' : ''}. De noche, con la luz de cada cámara, el ${pct(vis(rn))}. Se identifica (caras de desconocidos o patentes) en el ${pct(rd.niveles[0] / rd.total * 100)} de día.` });
  inf.tabla({ columnas: ['Nivel (IEC 62676-4)', 'Píxeles por metro', 'De día', 'm²', 'De noche', 'm²'], anchos: [2.4, 1.4, 1, 1, 1, 1], alinear: ['izq', 'der', 'der', 'der', 'der', 'der'],
    filas: [...DORI.map((d, i) => [{ texto: d.n, color: d.c }, n1(d.ppm) + ' px/m', pct(rd.niveles[i] / rd.total * 100), n1(rd.niveles[i], 0), pct(rn.niveles[i] / rn.total * 100), n1(rn.niveles[i], 0)]),
      [{ texto: 'Sin ver', color: '#E3E7EA' }, '', pct(rd.nada / rd.total * 100), n1(rd.nada, 0), pct(rn.nada / rn.total * 100), n1(rn.nada, 0)]] });
  if (P.zonas.length) {
    inf.subtitulo('Lo que pidió el cliente');
    inf.tabla({ columnas: ['Zona', 'Se pide', 'A la altura de', 'De día', 'De noche'], anchos: [2.4, 1.3, 1.2, 1.3, 1.3], alinear: ['izq', 'izq', 'der', 'der', 'der'],
      filas: P.zonas.map(z => { const a = Z.dia.get(z.id), b = Z.noche.get(z.id); return [z.nombre || 'Zona', { texto: E.NIVELES_ZONA[z.nivel], color: DORI[z.nivel].c }, m(z.alto), `${pct(a ? a.pct : 0)} · ${EST[a ? a.estado : 'no']}`, `${pct(b ? b.pct : 0)} · ${EST[b ? b.estado : 'no']}`]; }) });
    inf.nota(`Cumple cuando el nivel pedido llega al ${CUMPLE} % o más del área de la zona; «casi» desde el ${CASI} %.`);
  }
  inf.subtitulo('Cámaras');
  inf.tabla({ columnas: ['Cámara', 'Modelo', 'Lente', 'Altura', 'Identifica hasta'], anchos: [2, 2.6, 1, 0.9, 1.2], alinear: ['izq', 'izq', 'der', 'der', 'der'],
    filas: cams.map(c => { const L = E.lenteDe(c); return [{ texto: c.nombre, color: c.color }, nombreModelo(c), c.f ? n1(c.f, 1) + ' mm' : 'fija', m(c.alto), m(L.fc / 250, 1)]; }) });
  if (cams.length) inf.datos([['Espacio para grabar', `${n1(G.necesario, 1)} TB (${G.G.dias} días)`], ['Discos', G.disco ? `${G.disco.n} × ${G.disco.tb} TB` : '—'], ['Grabador', `${G.canales} canales`], ['Consumo PoE', `${n1(G.w, 1)} W${G.estimadoW ? ' (estimado)' : ''}`]]);
  if (P.notas) { inf.subtitulo('Notas'); inf.texto(P.notas); }

  /* ---------- las fotos de cada cámara (se sacan una vez: van al mosaico y a la ficha de cada una) ---------- */
  let mod = null; const FOT = new Map(); if (ctx.fotos && cams.length) { try { mod = await ctx.cargar3D(); } catch (e) { mod = null; } }
  if (mod) for (const c of cams) { const d = E.datosCam(c), L = E.lenteDe(c), objetivo = E.mejorObjetivo(P, c), f = {};
    for (const mo of ['dia', 'noche']) { avanza(`Sacando la foto de ${c.nombre} ${mo === 'dia' ? 'de día' : 'de noche'}…`);
      try { f[mo] = await mod.foto({ P, cam: c, L, datos: d, ancho: Math.min(1100, d.M.W), noche: mo === 'noche', objetivo, cuerpo: false, osd: true }); } catch (e) { f[mo] = null; } }
    FOT.set(c.id, f); }
  else if (ctx.fotos) paso += cams.length * 2;

  /* ---------- plano ---------- */
  inf.seccion('Plano y cobertura', { nueva: true });
  const ley = DORI.map(d => ({ color: d.c, texto: `${d.n} · ${n1(d.ppm)} px/m` }));
  inf.imagen(planoDia, { maxAlto: 300, pie: `De día · mirando a ${m(P.analisis)} de altura · cada color es el mejor nivel que da alguna cámara en ese punto`, borde: true });
  inf.leyenda(ley.concat(P.zonas.length ? [{ color: '#0F9D58', texto: 'Zona que cumple' }, { color: '#C98A00', texto: 'Casi' }, { color: '#E5383B', texto: 'No cumple' }] : []));
  inf.imagen(planoNoche, { maxAlto: 300, pie: 'De noche · hasta donde llega la luz (infrarroja o blanca) de cada cámara, según su hoja de datos', borde: true });

  /* ---------- el mosaico: así se ven todas en el grabador ---------- */
  if (FOT.size) { avanza('Armando el mosaico…');
    inf.seccion('Así se ve en el grabador', { nueva: true, texto: `Las ${cams.length} ${cams.length === 1 ? 'cámara' : 'cámaras'} juntas, como en la pantalla del grabador, con los píxeles de verdad de cada una. Arriba de día; abajo de noche, con la luz de cada cámara.` });
    for (const mo of ['dia', 'noche']) { const L = cams.map(c => (FOT.get(c.id) || {})[mo]).filter(Boolean); if (L.length) inf.imagen(E.imagenMosaico(L, 1600), { maxAlto: 330, pie: mo === 'dia' ? 'De día' : 'De noche', borde: false }); } }
  else paso++;

  /* ---------- una ficha por cámara ---------- */
  for (const [i, c] of cams.entries()) {
    const d = E.datosCam(c), L = E.lenteDe(c), M = d.M, Rc = resumenCam(L, c, P.analisis, d.ir);
    if (i === 0) inf.seccion('Cámaras, una por una', { nueva: true }); else inf.salto();
    inf.subtitulo(c.nombre, { color: c.color });
    inf.datos([['Modelo', nombreModelo(c)], ['Tipo', M.nombre || 'Genérica'], ['Lente', c.f ? `${n1(c.f, 1)} mm` : 'fija'], ['Ángulo', `${n1(L.hfov, 1)}° × ${n1(L.vfov, 1)}°`],
      ['Resolución', `${M.W} × ${M.H}`], ['Altura', m(c.alto)], ['Rumbo', `${n1(E.grados(c.rumbo), 1)}°`], ['Inclinación', `${n1(c.incl, 1)}° hacia abajo`],
      [d.luz === 'blanca' ? 'Luz blanca de noche' : 'Infrarrojo de noche', `${n1(d.ir, 0)} m`], ['Zona ciega al pie', Rc.ciego > 0.05 ? 'hasta ' + m(Rc.ciego) : 'no tiene'],
      ...(M.w ? [['Consumo (hoja)', `${n1(M.w, 1)} W`]] : []), ...(M.ip ? [['Protección', M.ip]] : [])]);
    try { inf.imagen(await perfilImg(c, L, Rc, P.analisis), { maxAlto: 150, pie: `De costado: lo que abarca la imagen y hasta dónde llega cada nivel a ${m(P.analisis)} de altura`, borde: true }); } catch (e) { /* sin el dibujo, sigue */ }
    inf.tabla({ columnas: ['Nivel', 'Píxeles por metro', 'Hasta (línea recta)', `Desde el pie (a ${m(P.analisis)})`], anchos: [1.6, 1.2, 1.3, 1.5], alinear: ['izq', 'der', 'der', 'der'],
      filas: Rc.dori.map(q => [{ texto: q.n, color: q.c }, n1(q.ppm) + ' px/m', m(q.s), q.r > 0 ? m(q.r) : 'no llega']) });
    if (FOT.has(c.id)) {
      const fotos = FOT.get(c.id), ok = Object.values(fotos).filter(Boolean);
      if (ok.length) {
        inf.imagenes(['dia', 'noche'].filter(mo => fotos[mo]).map(mo => ({ src: conRecuadro(fotos[mo]), pie: mo === 'dia' ? 'De día, con los píxeles de la cámara' : 'De noche' })), { columnas: 2 });
        const rec = ['dia', 'noche'].filter(mo => fotos[mo] && fotos[mo].zoom);
        if (rec.length) inf.imagenes(rec.map(mo => ({ src: pixelado(fotos[mo].zoom, 320, fotos[mo].recuadro && fotos[mo].recuadro.w > fotos[mo].recuadro.h ? 4 / 3 : 3 / 4), pie: `${mo === 'dia' ? 'Día' : 'Noche'} · ${textoObjetivo(fotos[mo].info)}` })), { columnas: 2, alto: 150 });
        else inf.nota('Sin una persona o un vehículo frente a esta cámara: no hay recorte de cara o patente.');
      }
    }
    inf.nota(M.marca === 'gen' ? 'Cámara genérica: datos puestos a mano.' : `Datos de la hoja «${M.hoja}»${M.nota ? '. ' + M.nota : ''}.`);
  }

  /* ---------- zonas ---------- */
  if (P.zonas.length) {
    inf.seccion('Zonas pedidas', { nueva: true, texto: 'Cada zona es un lugar donde el cliente pidió un nivel: ver la cara de quien entra, leer una patente, reconocer a quien está en la caja. Se recorre la zona en una grilla y en cada punto se toma la mejor cámara, con las paredes, los obstáculos y, de noche, el alcance de la luz.' });
    for (const z of P.zonas) { const a = Z.dia.get(z.id), b = Z.noche.get(z.id), cam = id => (cams.find(c => c.id === id) || {}).nombre || '—';
      inf.subtitulo(`${z.nombre || 'Zona'} · ${E.NIVELES_ZONA[z.nivel]}`, { color: DORI[z.nivel].c });
      inf.tabla({ columnas: ['', 'Llega al nivel pedido', 'Estado', 'La cubre mejor', 'Medidas'], anchos: [0.9, 1.5, 1, 1.6, 1.3], alinear: ['izq', 'der', 'izq', 'izq', 'der'],
        filas: [['De día', pct(a.pct), EST[a.estado], a.mejor ? `${cam(a.mejor.id)} (${pct(a.mejor.pct)})` : '—', `${m(z.w, 1)} × ${m(z.l, 1)}`], ['De noche', pct(b.pct), EST[b.estado], b.mejor ? `${cam(b.mejor.id)} (${pct(b.mejor.pct)})` : '—', `a ${m(z.alto)} de altura`]] }); }
  }

  /* ---------- grabación ---------- */
  if (cams.length) {
    inf.seccion('Grabación y alimentación', { nueva: true });
    inf.datos([['Días de guardado', String(G.G.dias)], ['Códec', CODECS[G.G.codec].n], ['Graba', G.G.modo === 'evento' ? `con movimiento, ${n1(G.horas, 1)} h por día` : 'siempre (24 h)'], ['Cuadros por segundo', String(G.G.fps)],
      ['Movimiento de la escena', MOVIMIENTO[G.G.movimiento].n], ['Entrada al grabador', `${n1(G.mbps, 1)} Mbps`], ['Espacio necesario', `${n1(G.neto, 2)} TB + 10 % = ${n1(G.necesario, 2)} TB`], ['Discos', G.disco ? `${G.disco.n} × ${G.disco.tb} TB (${G.disco.total} TB)` : '—'],
      ['Grabador', `${G.canales} canales (${G.libres} libres)`], ['Consumo total', `${n1(G.w, 1)} W`], ['Switch PoE', `${G.puertos} puertos, ${Math.ceil(G.presupuesto)} W o más${G.at ? ', PoE+' : ''}`], ['Cable estimado', G.cable != null ? `${G.cable} m (${G.cajas} ${G.cajas === 1 ? 'caja' : 'cajas'} de 305 m)` : 'falta marcar el rack']]);
    inf.tabla({ columnas: ['Cámara', 'Mbps', 'TB', 'W', 'Cable'], anchos: [2.4, 1, 1, 1, 1], alinear: ['izq', 'der', 'der', 'der', 'der'],
      filas: G.filas.map(f => [f.nombre, n1(f.mbps, 2) + (f.estimado ? ' *' : ''), n1(f.tb, 2), n1(f.w, 1) + (f.wEstimado ? ' *' : ''), f.cable ? f.cable.total + ' m' + (f.largo ? ' (!)' : '') : '—']),
      total: ['Total', n1(G.mbps, 1), n1(G.neto, 2), n1(G.w, 1), G.cable != null ? G.cable + ' m' : '—'] });
    if (G.estimadoBitrate || G.estimadoW) inf.aviso(`* Estimado.${G.estimadoBitrate ? ' Bitrate: regla de Kush (ancho × alto × cuadros × movimiento × 0,07 bits) para H.264; H.265 la mitad; H.265+ el 60 % de H.265. El real depende de la escena y de la noche.' : ''}${G.estimadoW ? ' Consumo: valor típico del tipo de cámara; el que manda es el de la hoja de datos.' : ''}`, { color: '#C98A00' });
    if (G.largos) inf.aviso(`(!) ${G.largos} ${G.largos === 1 ? 'tramo pasa' : 'tramos pasan'} los 90 m del enlace permanente (TIA-568): hace falta un switch en el camino o fibra.`, { color: '#C8222B' });
    inf.nota(`Espacio: Mbps ÷ 8 × 3600 × horas × días, en TB decimales (como se venden los discos), más 10 % de margen. Switch: consumo × 1,25 (no pasar del 80 % de su presupuesto); si el switch reserva por clase, cuente 15,4 W por puerto (${n1(G.porClase, 1)} W). Cable: recorrido en L desde el rack (por bandeja o caño) + subida a la cámara + 1,5 m de puntas, con 10 % de reserva.`);

    inf.seccion('Lista de materiales', { nueva: false, texto: 'Sin precios. Las cantidades salen del diseño; el modelo exacto de grabador, discos y switch se elige con estas medidas.' });
    const LM = ctx.materiales || materiales(cams.map(c => ({ modelo: c.gen ? 'gen' : c.modelo })), G, id => id === 'gen' ? 'Cámara genérica' : nombreModelo(cams.find(c => c.modelo === id && !c.gen)), P.bom && P.bom.extra, P.bom && P.bom.ocultos);
    inf.tabla({ columnas: ['', 'Cant.', 'Nota'], anchos: [2.6, 0.8, 3], alinear: ['izq', 'der', 'izq'], filas: LM.filter(x => x.item).map(x => [x.item, `${typeof x.cant === 'number' ? n1(x.cant, 1) : x.cant}${x.u && x.u !== 'u.' ? ' ' + x.u : ''}`, x.nota || '']) });
  }

  /* ---------- fuentes ---------- */
  inf.seccion('De dónde sale cada dato', { nueva: true });
  inf.texto('DORI (IEC 62676-4): Identificar 250 píxeles por metro en lo que se mira, Reconocer 125, Observar 62,5 y Detectar 25. La distancia de cada nivel es la densidad del centro de la imagen dividida por ese número; con la tabla DORI del fabricante da exactamente sus distancias.');
  inf.texto('La lente se arma con los tres ángulos de la hoja (horizontal, vertical y diagonal) y la densidad del centro: una gran angular deforma los bordes como la de verdad. Paredes y obstáculos tapan según su altura. De noche se ve hasta el alcance de la luz de la hoja. Las fotos 3D salen de la misma proyección y de la resolución del sensor: el recorte muestra los píxeles que tendría la cámara.');
  const usados = [...new Map(cams.filter(c => !c.gen).map(c => [c.modelo, E.datosCam(c).M])).values()];
  if (usados.length) inf.tabla({ columnas: ['Modelo', 'Hoja de datos'], anchos: [1.6, 4], filas: usados.map(M => M.propio ? [M.modelo, 'Modelo propio, con los datos puestos a mano'] : [`${MARCAS[M.marca]} ${M.modelo}`, `${M.hoja} · ${M.fuente}`]), tam: 8 });
  inf.nota('Ondi Cámaras es para diseñar. Antes de instalar, confirmá con la hoja de datos del modelo exacto: los fabricantes cambian las lentes sin cambiar el nombre.');
  avanza('Armando el PDF…');
  const bytes = inf.bytes(); avanza('Listo');
  return { bytes, paginas: inf.pagina };
}
void RAD;
