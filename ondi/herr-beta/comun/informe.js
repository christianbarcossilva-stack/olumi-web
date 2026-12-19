/* Ondi · informe en PDF para el cliente, común a las herramientas (Ondi Cámaras, Ondi Wifi…).
   Arma el PDF de verdad, byte a byte, sin librerías ni internet: letra Helvetica (la que trae todo lector de PDF, con
   tildes, eñes y «comillas»), fotos en JPEG tal cual, tablas, color y numeración de páginas. Pesa poco y anda igual en la
   web, adentro de Ondi web y adentro de Ondi Scanner.

   Se carga como script común o como import (no exporta nada: deja window.OndiInforme):
     <script src="../comun/informe.js?v=2"></script>        ·   import '../comun/informe.js?v=2';
   y se usa:
     const inf = OndiInforme.crear({ titulo: 'Depósito Norte', marca: 'Ondi Cámaras', color: '#0B5FFF', autor: 'Ana' });
     inf.portada({ logo, herramienta: 'Ondi Cámaras', titulo: 'Depósito Norte', subtitulo: 'Diseño de CCTV',
                   datos: [['Cliente', 'Logística del Sur'], ['Fecha', '13 de diciembre de 2026'], ['Hecho por', 'Ana']], imagen });
     inf.seccion('Cobertura');                       // título grande; { nueva: true } empieza en una hoja nueva (o en la actual, si está vacía)
     inf.subtitulo('CAM 1 · Portón');                // título chico; asegura 120 pt (él y lo que sigue), o { conLugar }
     inf.texto('Un párrafo, con saltos de línea.');  // { tam, color, negrita, gris, alinear: 'centro' }
     inf.nota('Texto chico y gris (fuentes, aclaraciones).');
     inf.datos([['Altura', '3,2 m'], ['Rumbo', '90°']], { columnas: 2 });   // pares nombre y valor en columnas
     inf.tabla({ columnas: ['Modelo', 'Cant.'], filas: [['DS-2CD2043G2-I', '4']], anchos: [3, 1], alinear: ['izq', 'der'],
                 total: ['Total', '4'] });           // una celda puede ser { texto, color (cuadradito), negrita, gris }
     inf.leyenda([{ color: '#0F9D58', texto: 'Identificar · 250 px/m' }, …]);
     inf.imagen(canvas, { ancho: 300, maxAlto: 400, pie: 'Texto abajo', centrar: true, borde: true });
     inf.imagenes([{ src: canvas1, pie: 'De día' }, { src: canvas2, pie: 'De noche' }], { columnas: 2, alto: 160 });
     inf.aviso('Texto destacado con una barra de color al costado', { color: '#C8222B' });
     inf.espacio(12); inf.salto(); inf.asegurar(alto);   // lugar vertical · hoja nueva · hoja nueva si no entra ese alto
     const bytes = inf.bytes();   // Uint8Array con el PDF · inf.blob() → Blob 'application/pdf' · inf.bajar('archivo.pdf')
   Imágenes que acepta: canvas, <img> ya cargada, ImageBitmap, 'data:image/jpeg;base64,…', o { jpeg: Uint8Array, ancho, alto }.
   Un PNG o un SVG se pasa por canvas: await OndiInforme.cargarImagen(url) devuelve la <img> lista para usar.
   Todas las medidas en puntos (1 pt = 1/72 de pulgada; A4 = 595 × 842 pt). inf.anchoUtil es el ancho entre márgenes.
   Pie de cada hoja: «Hecho con Ondi · unitytech.uy» (enlace) y «Página n de N». La portada no lleva encabezado. */
(function (G) {
  'use strict';
  if (G.OndiInforme) return;

  /* ---------- la letra: Helvetica y Helvetica-Bold, anchos de las métricas de Adobe (codificación WinAnsi, 32 a 255) ---------- */
  const W_R = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
  const W_B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];
  // los caracteres de 0x80 a 0x9F de WinAnsi que no están en Latin-1
  const WIN = { 0x20AC: 128, 0x201A: 130, 0x0192: 131, 0x201E: 132, 0x2026: 133, 0x2020: 134, 0x2021: 135, 0x02C6: 136, 0x2030: 137, 0x0160: 138, 0x2039: 139, 0x0152: 140, 0x017D: 142,
    0x2018: 145, 0x2019: 146, 0x201C: 147, 0x201D: 148, 0x2022: 149, 0x2013: 150, 0x2014: 151, 0x02DC: 152, 0x2122: 153, 0x0161: 154, 0x203A: 155, 0x0153: 156, 0x017E: 158, 0x0178: 159 };
  // lo que no existe en la letra se cambia por lo más parecido (nunca un cuadradito vacío)
  const CAMBIO = { '−': '-', '→': '->', '←': '<-', '≤': '<=', '≥': '>=', '≈': '~', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', '‑': '-', '‐': '-', ' ': ' ', '✕': 'x', '✓': 'v', '­': '' };
  function codigos(s) {
    const out = [];
    for (const ch of String(s ?? '')) {
      const c = ch.codePointAt(0);
      if (c === 10 || c === 9) { out.push(32); continue; }
      if (c >= 32 && c <= 126) out.push(c);
      else if (c >= 160 && c <= 255) out.push(c === 160 ? 32 : c === 173 ? -1 : c);
      else if (WIN[c]) out.push(WIN[c]);
      else if (CAMBIO[ch] != null) { for (const q of CAMBIO[ch]) out.push(q.charCodeAt(0)); }
      else { const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, ''); const b = base.charCodeAt(0); out.push(b >= 32 && b <= 126 ? b : 63); }
    }
    return out.filter(c => c >= 0);
  }
  const anchoCod = (c, negrita) => c === 178 || c === 179 ? 556 * 0.6 : (negrita ? W_B : W_R)[c - 32] || 556;   // ² y ³: un 2 o un 3 al 60 %
  const medir = (s, tam, negrita) => codigos(s).reduce((a, c) => a + anchoCod(c, negrita), 0) * tam / 1000;
  const cadenaPDF = cods => '(' + cods.map(c => c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c)).join('') + ')';
  // texto del diccionario de información (título, autor): UTF-16 con BOM, así se ve bien en cualquier lector
  const cadenaUnicode = s => '<FEFF' + [...String(s ?? '')].map(ch => { const c = ch.codePointAt(0); if (c > 0xFFFF) { const v = c - 0x10000; return ((0xD800 + (v >> 10)).toString(16) + (0xDC00 + (v & 1023)).toString(16)).toUpperCase(); } return c.toString(16).padStart(4, '0').toUpperCase(); }).join('') + '>';

  // parte un texto en renglones que entren en «ancho» (respeta los saltos de línea; una palabra muy larga se corta)
  function renglones(texto, tam, ancho, negrita) {
    const out = [];
    for (const par of String(texto ?? '').split('\n')) {
      const pal = par.split(/ +/); let ren = '';
      for (let w of pal) {
        const prueba = ren ? ren + ' ' + w : w;
        if (medir(prueba, tam, negrita) <= ancho) { ren = prueba; continue; }
        if (ren) out.push(ren);
        while (medir(w, tam, negrita) > ancho && w.length > 1) { let k = w.length - 1; while (k > 1 && medir(w.slice(0, k), tam, negrita) > ancho) k--; out.push(w.slice(0, k)); w = w.slice(k); }
        ren = w;
      }
      out.push(ren);
    }
    return out;
  }

  /* ---------- colores e imágenes ---------- */
  function rgb(c) {
    if (Array.isArray(c)) return c;
    let s = String(c || '#000').trim(); if (s[0] === '#') s = s.slice(1); if (s.length === 3) s = s.split('').map(x => x + x).join('');
    const n = parseInt(s.slice(0, 6), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  const f3 = v => (Math.round(v * 1000) / 1000).toString();
  const colorOp = (c, trazo) => rgb(c).map(f3).join(' ') + (trazo ? ' RG' : ' rg');
  const n2 = v => (Math.round(v * 100) / 100).toString();

  function base64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  // ancho, alto y canales de un JPEG (marcador SOF)
  function medidasJPEG(u) {
    if (u[0] !== 0xFF || u[1] !== 0xD8) throw new Error('La imagen no es un JPEG.');
    let i = 2;
    while (i < u.length) {
      if (u[i] !== 0xFF) { i++; continue; }
      const m = u[i + 1]; if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      const largo = u[i + 2] << 8 | u[i + 3];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { alto: u[i + 5] << 8 | u[i + 6], ancho: u[i + 7] << 8 | u[i + 8], canales: u[i + 9] };
      i += 2 + largo;
    }
    throw new Error('No se encontró el tamaño del JPEG.');
  }
  // cualquier imagen → { jpeg, ancho, alto, canales }. Las de canvas pasan por un fondo blanco (el JPEG no tiene transparencia).
  function aJPEG(src, op = {}) {
    if (!src) throw new Error('Falta la imagen.');
    if (src.jpeg) { const m = medidasJPEG(src.jpeg); return { jpeg: src.jpeg, ancho: src.ancho || m.ancho, alto: src.alto || m.alto, canales: m.canales }; }
    if (typeof src === 'string') {
      const m = /^data:image\/jpe?g;base64,(.*)$/i.exec(src);
      if (!m) throw new Error('Una imagen que no es JPEG se pasa como canvas o <img> (OndiInforme.cargarImagen).');
      const u = base64(m[1]); return Object.assign({ jpeg: u }, medidasJPEG(u));
    }
    const w0 = src.naturalWidth || src.videoWidth || src.width, h0 = src.naturalHeight || src.videoHeight || src.height;
    if (!w0 || !h0) throw new Error('La imagen todavía no cargó o no tiene tamaño.');
    const tope = op.maxPx || 2400, k = Math.min(1, tope / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    g.fillStyle = op.fondo || '#ffffff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high';
    if (op.pixelado) g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, w, h);
    const u = base64(cv.toDataURL('image/jpeg', op.calidad || 0.86).split(',')[1]);
    return { jpeg: u, ancho: w, alto: h, canales: 3 };
  }
  function cargarImagen(url) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo cargar la imagen ' + url)); i.src = url; }); }

  /* ---------- el informe ---------- */
  function crear(op = {}) {
    const PW = op.ancho || 595.28, PH = op.alto || 841.89, M = op.margen || 46, ARR = op.margenArriba || 58, ABA = op.margenAbajo || 54;
    const ACENTO = op.color || '#0B5FFF', TINTA = '#0E1114', TINTA2 = '#363E45', GRIS = '#5B646B', LINEA = '#D5DADE', SUAVE = '#F1F3F5';
    const PIE = op.pie || 'Hecho con Ondi · unitytech.uy', URL_PIE = op.url || 'https://unitytech.uy';
    const hojas = [], imagenes = []; let hoja = null, y = 0, enPortada = false;
    const anchoUtil = PW - 2 * M;

    function nuevaHoja(portada) { hoja = { ops: [], links: [], portada: !!portada }; hojas.push(hoja); enPortada = !!portada; y = portada ? M : ARR; if (!portada) encabezado(); hoja.n0 = hoja.ops.length; }
    // la hoja actual no tiene nada más que el encabezado: una sección nueva o un salto la usan en vez de dejarla en blanco
    const vacia = () => !!hoja && !hoja.portada && hoja.ops.length === hoja.n0;
    function hojaNueva() { if (vacia()) y = ARR; else nuevaHoja(false); }
    const op_ = s => { if (!hoja) nuevaHoja(false); hoja.ops.push(s); };
    const Y = v => n2(PH - v);   // de «desde arriba» a las coordenadas del PDF (desde abajo)
    function rect(x, yy, w, h, relleno, trazo, grosor = 0.6) {
      let s = 'q '; if (relleno) s += colorOp(relleno) + ' '; if (trazo) s += colorOp(trazo, true) + ' ' + n2(grosor) + ' w ';
      s += `${n2(x)} ${Y(yy + h)} ${n2(w)} ${n2(h)} re ${relleno && trazo ? 'B' : relleno ? 'f' : 'S'} Q`; op_(s);
    }
    function linea(x1, y1, x2, y2, color = LINEA, grosor = 0.6) { op_(`q ${colorOp(color, true)} ${n2(grosor)} w ${n2(x1)} ${Y(y1)} m ${n2(x2)} ${Y(y2)} l S Q`); }
    // texto en una línea; base = línea de base desde arriba
    function escribir(x, base, s, tam, { negrita = false, color = TINTA, alinear = 'izq', ancho = 0 } = {}) {
      const cods = codigos(s); if (!cods.length) return; const w = cods.reduce((a, c) => a + anchoCod(c, negrita), 0) * tam / 1000;
      const xx = alinear === 'der' ? x + ancho - w : alinear === 'centro' ? x + (ancho - w) / 2 : x;
      // ² y ³ van como un 2 o un 3 chico y subido (no todas las letras de reemplazo de los lectores traen esos signos)
      const F = negrita ? 'F2' : 'F1'; let t = `BT ${colorOp(color)} ${n2(xx)} ${Y(base)} Td`, run = [];
      const sale = () => { if (run.length) t += ` /${F} ${n2(tam)} Tf ${cadenaPDF(run)} Tj`; run = []; };
      for (const c of cods) { if (c === 178 || c === 179) { sale(); t += ` /${F} ${n2(tam * 0.6)} Tf ${n2(tam * 0.38)} Ts ${cadenaPDF([c === 178 ? 50 : 51])} Tj 0 Ts`; } else run.push(c); }
      sale(); op_(t + ' ET');
    }
    function encabezado() {
      const b = ARR - 26;
      escribir(M, b, op.marca || 'Ondi', 8.5, { negrita: true, color: ACENTO });
      if (op.titulo) escribir(M, b, op.titulo, 8.5, { color: GRIS, alinear: 'der', ancho: anchoUtil });
      linea(M, b + 6, PW - M, b + 6, LINEA, 0.5);
    }
    const limite = () => PH - ABA;
    function asegurar(h) { if (!hoja || y + h > limite()) nuevaHoja(false); }
    function espacio(h = 10) { if (!hoja) nuevaHoja(false); y += h; if (y > limite()) nuevaHoja(false); }

    function parrafo(texto, { tam = 10, color = TINTA2, negrita = false, interlinea = 1.38, alinear = 'izq', x = M, ancho = anchoUtil, antes = 0, despues = 6 } = {}) {
      if (!hoja) nuevaHoja(false); y += antes; const rs = renglones(texto, tam, ancho, negrita), lh = tam * interlinea;
      for (const r of rs) { asegurar(lh); escribir(x, y + tam * 0.95, r, tam, { negrita, color, alinear, ancho }); y += lh; }
      y += despues;
    }

    // hilos de Ondi: la franja de doce colores de la marca
    const HILOS = ['#0B5FFF', '#FF7A1A', '#18A957', '#8A5A3C', '#8D979F', '#F4F5F2', '#E5383B', '#3B4148', '#F7C600', '#7A4FE0', '#F58FB6', '#19C6C1'];
    function hilos(x, yy, w, h) { const p = w / HILOS.length; HILOS.forEach((c, i) => rect(x + i * p, yy, p + 0.3, h, c)); }

    function ponerImagen(src, x, yy, w, h, o = {}) {
      const im = src.__pdf || aJPEG(src, o); const k = imagenes.push(im) - 1;
      op_(`q ${n2(w)} 0 0 ${n2(h)} ${n2(x)} ${Y(yy + h)} cm /Im${k} Do Q`);
      if (o.borde) rect(x, yy, w, h, null, LINEA, 0.6);
      return im;
    }
    function medidasDe(src, o) { if (src.jpeg || typeof src === 'string') { const im = aJPEG(src, o); return { im, ancho: im.ancho, alto: im.alto }; }
      return { im: null, ancho: src.naturalWidth || src.videoWidth || src.width, alto: src.naturalHeight || src.videoHeight || src.height }; }

    const api = {
      get anchoUtil() { return anchoUtil; }, get y() { return y; }, get pagina() { return hojas.length; }, medir, renglones,
      portada(o = {}) {
        nuevaHoja(true);
        hilos(0, 0, PW, 5);
        let yy = 64;
        if (o.logo) { const t = 44; ponerImagen(o.logo, M, yy, t, t, { maxPx: 256 }); }
        escribir(M + (o.logo ? 56 : 0), yy + 20, o.herramienta || op.marca || 'Ondi', 15, { negrita: true, color: TINTA });
        if (o.lema) escribir(M + (o.logo ? 56 : 0), yy + 37, o.lema, 9.5, { color: GRIS });
        yy += 96;
        rect(M, yy, 36, 3, ACENTO); yy += 22;
        for (const r of renglones(o.titulo || op.titulo || 'Informe', 28, anchoUtil, true)) { escribir(M, yy + 26, r, 28, { negrita: true, color: TINTA }); yy += 34; }
        if (o.subtitulo) { yy += 2; for (const r of renglones(o.subtitulo, 13, anchoUtil)) { escribir(M, yy + 13, r, 13, { color: TINTA2 }); yy += 18; } }
        yy += 18;
        if (o.datos && o.datos.length) {
          const col = Math.min(3, o.datos.length), w = anchoUtil / col, dos = o.datos.some(([, v]) => renglones(v || '—', 11.5, w - 12, true).length > 1), paso = dos ? 56 : 42;
          o.datos.forEach(([k, v], i) => { const cx = M + (i % col) * w, cy = yy + Math.floor(i / col) * paso;
            escribir(cx, cy + 9, String(k).toUpperCase(), 7.5, { negrita: true, color: GRIS });
            const rs = renglones(v || '—', 11.5, w - 12, true); rs.slice(0, 2).forEach((r, k) => escribir(cx, cy + 25 + k * 14, r + (k === 1 && rs.length > 2 ? '…' : ''), 11.5, { negrita: true, color: TINTA })); });
          yy += Math.ceil(o.datos.length / col) * paso + 8;
        }
        if (o.imagen) {
          const d = medidasDe(o.imagen, { maxPx: 2400 }), maxH = PH - ABA - 30 - yy, k = Math.min(anchoUtil / d.ancho, maxH / d.alto), w = d.ancho * k, h = d.alto * k;
          if (h > 60) { ponerImagen(d.im ? { __pdf: d.im } : o.imagen, M + (anchoUtil - w) / 2, yy, w, h, { borde: true, maxPx: 2400 }); yy += h + 8; }
        }
        if (o.nota) { for (const r of renglones(o.nota, 8.5, anchoUtil)) { escribir(M, yy + 9, r, 8.5, { color: GRIS }); yy += 12; } }
        nuevaHoja(false);
        return api;
      },
      seccion(t, o = {}) { if (o.nueva || !hoja || enPortada) hojaNueva(); else { if (y > ARR + 4) y += 10; asegurar(70); }
        escribir(M, y + 17, t, 17, { negrita: true, color: TINTA }); y += 24; rect(M, y, 28, 2.4, ACENTO); y += 12;
        if (o.texto) parrafo(o.texto, { tam: 10 }); return api; },
      // el subtítulo no queda solo al pie: se asegura lugar para él y el primer bloque que le sigue (una tabla con su cabecera y una fila)
      subtitulo(t, o = {}) { asegurar(o.conLugar || 120); y += 4; if (o.color) rect(M, y + 2, 9, 9, o.color);
        escribir(M + (o.color ? 15 : 0), y + 11, t, 12, { negrita: true, color: TINTA }); y += 19; return api; },
      texto(t, o = {}) { parrafo(t, { tam: o.tam || 10, color: o.gris ? GRIS : o.color || TINTA2, negrita: !!o.negrita, alinear: o.alinear === 'centro' ? 'centro' : o.alinear === 'der' ? 'der' : 'izq' }); return api; },
      nota(t, o = {}) { parrafo(t, { tam: o.tam || 8.5, color: GRIS, despues: o.despues ?? 6 }); return api; },
      aviso(t, o = {}) { const tam = 9.5, rs = renglones(t, tam, anchoUtil - 22), h = rs.length * tam * 1.38 + 14; asegurar(h + 6);
        rect(M, y, anchoUtil, h, o.fondo || SUAVE); rect(M, y, 3, h, o.color || ACENTO);
        rs.forEach((r, i) => escribir(M + 13, y + 7 + tam * 0.95 + i * tam * 1.38, r, tam, { color: TINTA2, negrita: !!o.negrita })); y += h + 8; return api; },
      espacio(h) { espacio(h); return api; },
      salto() { hojaNueva(); return api; },
      asegurar(h) { asegurar(h); return api; },
      datos(pares, o = {}) {
        const col = o.columnas || 2, gap = 14, w = (anchoUtil - gap * (col - 1)) / col, tam = o.tam || 9.5, lh = tam * 1.9;
        for (let i = 0; i < pares.length; i += col) { asegurar(lh);
          for (let j = 0; j < col && i + j < pares.length; j++) { const [k, v] = pares[i + j], x = M + j * (w + gap);
            escribir(x, y + tam, k, tam, { color: GRIS }); escribir(x, y + tam, v ?? '—', tam, { negrita: true, color: TINTA, alinear: 'der', ancho: w });
            linea(x, y + lh - 3, x + w, y + lh - 3, LINEA, 0.4); }
          y += lh; }
        y += 6; return api;
      },
      tabla(o) {
        const cols = o.columnas || [], n = cols.length || (o.filas[0] || []).length, tam = o.tam || 9, pad = 5, lh = tam * 1.3;
        const pesos = o.anchos || cols.map(() => 1), sum = pesos.reduce((a, b) => a + b, 0), W = pesos.map(p => p / sum * anchoUtil);
        const al = o.alinear || [], X = W.map((_, i) => M + W.slice(0, i).reduce((a, b) => a + b, 0));
        const celda = c => c && typeof c === 'object' ? c : { texto: c == null ? '' : String(c) };
        const alto = (fila, neg) => Math.max(...fila.map((c0, i) => { const c = celda(c0); return renglones(c.texto, tam, W[i] - 2 * pad - (c.color ? 12 : 0), neg || c.negrita).length; })) * lh + 2 * pad - 2;
        const cab = () => { if (!cols.length) return; const h = alto(cols, true); rect(M, y, anchoUtil, h, SUAVE);
          cols.forEach((t, i) => renglones(t, tam - 0.5, W[i] - 2 * pad, true).forEach((r, k) => escribir(X[i] + pad, y + pad + tam * 0.9 + k * lh, r, tam - 0.5, { negrita: true, color: GRIS, alinear: al[i] === 'der' ? 'der' : al[i] === 'centro' ? 'centro' : 'izq', ancho: W[i] - 2 * pad })));
          y += h; linea(M, y, PW - M, y, '#B9C0C6', 0.6); };
        const fila = (f, neg, fondo) => { const h = alto(f, neg); if (y + h > limite()) { nuevaHoja(false); cab(); }
          if (fondo) rect(M, y, anchoUtil, h, fondo);
          f.forEach((c0, i) => { const c = celda(c0); let x = X[i] + pad, w = W[i] - 2 * pad;
            if (c.color) { rect(x, y + pad + 1, 8, 8, c.color); x += 12; w -= 12; }
            renglones(c.texto, tam, w, neg || c.negrita).forEach((r, k) => escribir(x, y + pad + tam * 0.9 + k * lh, r, tam, { negrita: neg || c.negrita, color: c.gris ? GRIS : TINTA, alinear: al[i] === 'der' ? 'der' : al[i] === 'centro' ? 'centro' : 'izq', ancho: w })); });
          y += h; linea(M, y, PW - M, y, LINEA, 0.4); };
        asegurar(Math.min(120, (cols.length ? alto(cols, true) : 0) + (o.filas.length ? alto(o.filas[0]) : 0) + 4));
        cab(); for (const f of o.filas) fila(f, false); if (o.total) fila(o.total, true, '#F7F8F9');
        y += 8; return api;
      },
      leyenda(items, o = {}) { const tam = o.tam || 9; let x = M; asegurar(tam * 2);
        for (const it of items) { const w = medir(it.texto, tam) + 22; if (x + w > PW - M) { x = M; y += tam * 1.9; asegurar(tam * 2); }
          rect(x, y + 1, 9, 9, it.color); escribir(x + 13, y + tam, it.texto, tam, { color: TINTA2 }); x += w + 6; }
        y += tam * 2.2; return api; },
      imagen(src, o = {}) {
        const d = medidasDe(src, o); let w = o.ancho || anchoUtil, h = w * d.alto / d.ancho; const maxH = Math.min(o.maxAlto || Infinity, limite() - ARR - (o.pie ? 16 : 0));
        if (h > maxH) { h = maxH; w = h * d.ancho / d.alto; }
        asegurar(h + (o.pie ? 16 : 0)); const x = o.x != null ? o.x : o.centrar === false ? M : M + (anchoUtil - w) / 2;
        ponerImagen(d.im ? { __pdf: d.im } : src, x, y, w, h, o); y += h;
        if (o.pie) { escribir(x, y + 11, o.pie, 8.5, { color: GRIS, alinear: 'centro', ancho: w }); y += 15; }
        y += o.despues ?? 8; return api;
      },
      imagenes(lista, o = {}) {
        const col = o.columnas || lista.length || 1, gap = o.separacion ?? 10, w = (anchoUtil - gap * (col - 1)) / col;
        for (let i = 0; i < lista.length; i += col) {
          const fila = lista.slice(i, i + col).map(it => Object.assign({}, it, medidasDe(it.src, it)));
          const alturas = fila.map(it => o.alto || w * it.alto / it.ancho), h = Math.max(...alturas), conPie = fila.some(it => it.pie);
          asegurar(h + (conPie ? 16 : 0));
          fila.forEach((it, j) => { const ah = alturas[j], aw = Math.min(w, ah * it.ancho / it.alto), x = M + j * (w + gap) + (w - aw) / 2;
            ponerImagen(it.im ? { __pdf: it.im } : it.src, x, y + (h - ah) / 2, aw, ah, Object.assign({ borde: o.borde !== false }, it));
            if (it.pie) escribir(M + j * (w + gap), y + h + 11, it.pie, 8.5, { color: GRIS, alinear: 'centro', ancho: w }); });
          y += h + (conPie ? 16 : 0) + (o.despues ?? 8);
        }
        return api;
      },
      // para lo que una herramienta quiera dibujar a mano en la hoja actual (x, y desde arriba a la izquierda, en puntos)
      dibujo: { rect, linea, escribir: (x, base, s, tam, o) => escribir(x, base, s, tam, o), imagen: (src, x, yy, w, h, o) => ponerImagen(src, x, yy, w, h, o || {}), mover: dy => { y += dy; } },

      bytes() {
        if (!hojas.length) nuevaHoja(false);
        const N = hojas.length, antes = hojas.map(h => [h.ops.length, h.links.length]), hojaAntes = hoja;
        // pie de cada hoja: «Hecho con Ondi · unitytech.uy» con enlace, y el número de página (la portada no lo lleva)
        hojas.forEach((h, i) => { hoja = h; const b = PH - ABA + 30;
          linea(M, b - 12, PW - M, b - 12, LINEA, 0.5);
          escribir(M, b, PIE, 8, { color: GRIS });
          h.links.push({ x: M, y: b - 9, w: medir(PIE, 8), h: 12, url: URL_PIE });
          if (!h.portada) escribir(M, b, `Página ${i + 1} de ${N}`, 8, { color: GRIS, alinear: 'der', ancho: anchoUtil }); });
        const partes = [], offs = []; let largo = 0;
        const poner = x => { const u = typeof x === 'string' ? latin(x) : x; partes.push(u); largo += u.length; };
        const latin = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
        let nObj = 0; const nuevo = () => ++nObj;
        const objeto = (n, cuerpo, flujo) => { offs[n] = largo; poner(`${n} 0 obj\n${cuerpo}\n`); if (flujo) { poner('stream\n'); poner(flujo); poner('\nendstream\n'); } poner('endobj\n'); };
        poner('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
        const cat = nuevo(), pags = nuevo(), fR = nuevo(), fB = nuevo(), info = nuevo();
        const imgN = imagenes.map(() => nuevo());
        const pagN = hojas.map(() => ({ p: nuevo(), c: nuevo(), a: [] }));
        hojas.forEach((h, i) => { pagN[i].a = h.links.map(() => nuevo()); });
        objeto(cat, `<< /Type /Catalog /Pages ${pags} 0 R /PageMode /UseNone /Lang ${cadenaUnicode(op.idioma || 'es-UY')} >>`);
        objeto(pags, `<< /Type /Pages /Count ${N} /Kids [${pagN.map(q => q.p + ' 0 R').join(' ')}] >>`);
        objeto(fR, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
        objeto(fB, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        const fecha = new Date(), dd = v => String(v).padStart(2, '0');
        const D = `D:${fecha.getFullYear()}${dd(fecha.getMonth() + 1)}${dd(fecha.getDate())}${dd(fecha.getHours())}${dd(fecha.getMinutes())}${dd(fecha.getSeconds())}`;
        objeto(info, `<< /Title ${cadenaUnicode(op.titulo || 'Informe')} /Author ${cadenaUnicode(op.autor || '')} /Subject ${cadenaUnicode(op.asunto || op.marca || '')} /Creator ${cadenaUnicode(op.marca || 'Ondi')} /Producer ${cadenaUnicode('Ondi · unitytech.uy')} /CreationDate (${D}) >>`);
        imagenes.forEach((im, i) => { const cs = im.canales === 1 ? '/DeviceGray' : im.canales === 4 ? '/DeviceCMYK /Decode [1 0 1 0 1 0 1 0]' : '/DeviceRGB';
          objeto(imgN[i], `<< /Type /XObject /Subtype /Image /Width ${im.ancho} /Height ${im.alto} /ColorSpace ${cs} /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>`, im.jpeg); });
        const recursos = `<< /Font << /F1 ${fR} 0 R /F2 ${fB} 0 R >> /XObject << ${imgN.map((n, i) => `/Im${i} ${n} 0 R`).join(' ')} >> /ProcSet [/PDF /Text /ImageC /ImageB] >>`;
        hojas.forEach((h, i) => { const q = pagN[i], flujo = latin(h.ops.join('\n'));
          objeto(q.p, `<< /Type /Page /Parent ${pags} 0 R /MediaBox [0 0 ${n2(PW)} ${n2(PH)}] /Resources ${recursos} /Contents ${q.c} 0 R${q.a.length ? ` /Annots [${q.a.map(n => n + ' 0 R').join(' ')}]` : ''} >>`);
          objeto(q.c, `<< /Length ${flujo.length} >>`, flujo);
          h.links.forEach((l, j) => objeto(q.a[j], `<< /Type /Annot /Subtype /Link /Rect [${n2(l.x)} ${n2(PH - l.y - l.h)} ${n2(l.x + l.w)} ${n2(PH - l.y)}] /Border [0 0 0] /A << /S /URI /URI (${l.url.replace(/[()\\]/g, '')}) >> >>`)); });
        const xref = largo;
        let t = `xref\n0 ${nObj + 1}\n0000000000 65535 f \n`; for (let i = 1; i <= nObj; i++) t += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
        poner(t); poner(`trailer\n<< /Size ${nObj + 1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
        const out = new Uint8Array(largo); let p = 0; for (const u of partes) { out.set(u, p); p += u.length; }
        hojas.forEach((h, i) => { h.ops.length = antes[i][0]; h.links.length = antes[i][1]; }); hoja = hojaAntes;   // se puede volver a pedir
        return out;
      },
      blob() { return new Blob([api.bytes()], { type: 'application/pdf' }); },
      bajar(nombre = 'informe.pdf') { const u = URL.createObjectURL(api.blob()), a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000); }
    };
    return api;
  }

  G.OndiInforme = { crear, cargarImagen, medir, renglones, codigos, version: 2 };   // v2: ² y ³ chicos y subidos; los datos de la portada en dos renglones si no entran
})(typeof window !== 'undefined' ? window : globalThis);
