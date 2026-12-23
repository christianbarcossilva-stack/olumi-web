/* Ondi Wifi · los proyectos: se guardan en este navegador (IndexedDB) y se pueden bajar y abrir como archivo
   .ondiwifi (JSON con el plano adentro). También: subir el plano (imagen o PDF), el proyecto de ejemplo y lo
   guardado por la herramienta anterior de Ondi. */
(function () {
'use strict';
const OW = window.OW = window.OW || {};
const D = window.OndiDatos, M = window.OndiModelo;
const nid = OW.nid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);

/* ---------- la base del navegador ---------- */
let bd = null;
function abrirBD() {
  if (bd) return bd;
  bd = new Promise((ok, mal) => {
    let q; try { q = indexedDB.open('ondi-wifi', 1); } catch (e) { mal(e); return; }
    q.onupgradeneeded = () => { const b = q.result; for (const n of ['proyectos', 'rutas', 'imagenes']) if (!b.objectStoreNames.contains(n)) b.createObjectStore(n, { keyPath: 'id' }); };
    q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); q.onblocked = () => mal(new Error('bloqueada'));
  }).catch(e => { bd = null; throw e; });
  return bd;
}
async function op(tienda, modo, f) {
  const b = await abrirBD();
  return new Promise((ok, mal) => { const t = b.transaction(tienda, modo), s = t.objectStore(tienda); let r; try { r = f(s); } catch (e) { mal(e); return; }
    t.oncomplete = () => ok(r && 'result' in r ? r.result : r); t.onerror = () => mal(t.error); t.onabort = () => mal(t.error); });
}
const BD = OW.BD = {
  ok: null,
  async probar() { try { await abrirBD(); BD.ok = true; } catch (e) { BD.ok = false; } return BD.ok; },
  listar: () => op('proyectos', 'readonly', s => s.getAll()),
  leer: id => op('proyectos', 'readonly', s => s.get(id)),
  guardar: reg => op('proyectos', 'readwrite', s => s.put(reg)),
  borrar: async id => { const p = await BD.leer(id); await op('proyectos', 'readwrite', s => s.delete(id));
    if (p && p.datos) for (const pi of p.datos.pisos || []) { for (const r of pi.rutas || []) await op('rutas', 'readwrite', s => s.delete(r.id)); if (pi.plano && pi.plano.img) await op('imagenes', 'readwrite', s => s.delete(pi.plano.img)); } },
  leerRuta: id => op('rutas', 'readonly', s => s.get(id)),
  guardarRuta: (id, datos) => op('rutas', 'readwrite', s => s.put({ id, datos })),
  leerImagen: id => op('imagenes', 'readonly', s => s.get(id)),
  guardarImagen: (id, blob) => op('imagenes', 'readwrite', s => s.put({ id, blob }))
};

/* ---------- proyectos nuevos (los nombres que pone Ondi Wifi salen en el idioma elegido; después son datos de cada uno) ---------- */
const T = OW.t = s => { try { return window.idiomas ? window.idiomas.traducir(s) : s; } catch (e) { return s; } };
OW.pisoNuevo = (nombre, ancho, largo) => ({ id: nid(), nombre: nombre || T('Planta baja'), alto: 3, ancho: ancho || 30, largo: largo || 20, plano: null, paredes: [], aberturas: [], zonas: [], aps: [], rutas: [] });
OW.proyectoNuevo = nombre => ({ formato: 'ondi-wifi', v: 1, id: nid(), nombre: nombre || T('Proyecto sin nombre'), creado: Date.now(), cambiado: Date.now(),
  ajustes: { banda: '5', fuente: 'pred', vista: 'senal', req: 'datos', amb: 'general', equipo: 'notebook', losa: 'oficina', corr: 0, radioMed: 5, red: '', usarCal: true, cal: null, anchos: { '2.4': 20, '5': 40, '6': 80 }, dfs: false },
  pisos: [OW.pisoNuevo()] });
OW.apNuevo = (x, y, modelo, numero) => {
  const m = D.MODELOS[modelo] ? modelo : D.MODELO_INICIAL, radios = {};
  for (const b of D.ORDEN_BANDAS) if (D.MODELOS[m].b[b]) radios[b] = { on: true, pot: D.potInicial(m, b), canal: 0, ancho: 0 };
  return { id: nid(), nombre: 'AP ' + (numero || 1), modelo: m, x, y, z: 2.7, radios };
};

/* ---------- el ejemplo: una oficina inventada de 32 × 18 m ---------- */
OW.ejemplo = function () {
  const p = OW.proyectoNuevo(T('Oficina de ejemplo')), pi = p.pisos[0]; pi.nombre = T('Planta baja'); pi.ancho = 32; pi.largo = 18;
  const pared = (a, b, m) => pi.paredes.push({ id: nid(), a, b, m }), ab = (a, b, tipo, m) => pi.aberturas.push({ id: nid(), a, b, tipo, m: m || D.ABERTURAS[tipo].mat });
  // fachada de ladrillo doble con ventanas
  pared([0, 0], [32, 0], 'ladrillo2'); pared([32, 0], [32, 18], 'ladrillo2'); pared([32, 18], [0, 18], 'ladrillo2'); pared([0, 18], [0, 0], 'ladrillo2');
  for (const x of [2, 8.5, 23, 28]) ab([x, 0], [x + 2.4, 0], 'ventana'); for (const x of [10, 15, 20, 27]) ab([x, 18], [x + 2, 18], 'ventana');
  ab([0, 7.5], [0, 9.3], 'puerta', 'dvh');
  // núcleo de hormigón con el ascensor
  pared([13, 0], [13, 5], 'armado'); pared([18, 0], [18, 5], 'armado'); pared([13, 5], [18, 5], 'armado'); pared([14.2, 1], [16.4, 1], 'metal'); pared([16.4, 1], [16.4, 3.4], 'metal'); pared([16.4, 3.4], [14.2, 3.4], 'metal'); pared([14.2, 3.4], [14.2, 1], 'metal');
  // sala de reuniones de vidrio
  pared([21, 0], [21, 7], 'vidrio'); pared([21, 7], [32, 7], 'vidrio'); ab([21, 4.6], [21, 5.6], 'puerta', 'vidrio');
  // tres oficinas de durlock y la cocina de ladrillo
  pared([0, 12], [12, 12], 'durlock'); pared([4, 12], [4, 18], 'durlock'); pared([8, 12], [8, 18], 'durlock'); pared([12, 12], [12, 18], 'durlock');
  ab([1.5, 12], [2.4, 12], 'puerta'); ab([5.5, 12], [6.4, 12], 'puerta'); ab([9.5, 12], [10.4, 12], 'puerta');
  pared([0, 4.5], [6, 4.5], 'ladrillo'); pared([6, 4.5], [6, 0], 'ladrillo'); ab([4, 4.5], [4.9, 4.5], 'puerta');
  // sala de servidores de bloque con puerta de chapa
  pared([26, 13], [32, 13], 'bloque'); pared([26, 13], [26, 18], 'bloque'); ab([26, 14], [26, 15], 'puerta', 'chapa');
  pi.zonas.push({ id: nid(), nombre: T('Sala de reuniones'), req: 'voz', equipos: 14, perfil: 'video', pts: [[21.2, .2], [31.8, .2], [31.8, 6.8], [21.2, 6.8]] });
  pi.zonas.push({ id: nid(), nombre: T('Oficinas'), req: 'datos', equipos: 9, perfil: 'oficina', pts: [[.2, 12.2], [11.8, 12.2], [11.8, 17.8], [.2, 17.8]] });
  pi.zonas.push({ id: nid(), nombre: T('Planta libre'), req: 'datos', equipos: 45, perfil: 'oficina', pts: [[6.2, 5.2], [20.8, 5.2], [20.8, 7.2], [31.8, 7.2], [31.8, 12.8], [25.8, 12.8], [25.8, 17.8], [12.2, 17.8], [12.2, 11.8], [.2, 11.8], [.2, 4.8], [6.2, 4.8]] });
  [[9, 8, 'Recepción'], [26.5, 3.6, 'Sala de reuniones'], [19, 12, 'Planta libre']].forEach(([x, y, n], i) => { const a = OW.apNuevo(x, y, 'u6plus', i + 1); a.nombre = T(n); pi.aps.push(a); });
  p.ajustes.req = 'datos'; p.ejemplo = true;
  return p;
};

/* ---------- subir el plano ---------- */
const MAXPX = 3200;
function aCanvas(fuente, w, h) { const k = Math.min(1, MAXPX / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(fuente, 0, 0, c.width, c.height); return c; }
const blobDe = (c, tipo, q) => new Promise(ok => c.toBlob(b => ok(b), tipo, q));
// devuelve { blob, w, h } con el plano listo (máximo 3200 px de lado, PNG si es dibujo, JPG si es foto)
OW.leerPlano = async function (f) {
  if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) return pdfAImagen(f);
  const url = URL.createObjectURL(f);
  try {
    const im = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('No pude abrir esa imagen. Probá con PNG, JPG o PDF.')); i.src = url; });
    const c = aCanvas(im, im.naturalWidth, im.naturalHeight), foto = /jpe?g|heic|webp/i.test(f.type);
    return { blob: await blobDe(c, foto ? 'image/jpeg' : 'image/png', .88), w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(url); }
};
// PDF: el lector de PDF que ya usa Olumi (pdf.js, guardado en el sitio: anda sin internet), primera página
async function pdfAImagen(f) {
  const base = new URL('../../../olumi/app/vendor/pdfjs/', location.href).href; let pdfjs;
  try { pdfjs = await import(base + 'pdf.min.js'); pdfjs.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js'; }
  catch (e) { throw new Error('No pude abrir el lector de PDF. Subí el plano como imagen (PNG o JPG).'); }
  let doc; try { doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; }
  catch (e) { throw new Error(/password/i.test(String(e && e.name)) ? 'Ese PDF tiene contraseña: sacásela o subí una imagen del plano.' : 'No pude leer ese PDF. Subí el plano como imagen (PNG o JPG).'); }
  const pag = await doc.getPage(1), v0 = pag.getViewport({ scale: 1 }), k = Math.min(6, MAXPX / Math.max(v0.width, v0.height)), v = pag.getViewport({ scale: k });
  const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await pag.render({ canvasContext: g, viewport: v }).promise;
  return { blob: await blobDe(c, 'image/png'), w: c.width, h: c.height, paginas: doc.numPages };
}

/* ---------- archivo .ondiwifi ---------- */
const aDataURL = b => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(b); });
const deDataURL = async u => (await fetch(u)).blob();
// el proyecto entero como objeto (lo que va adentro del .ondiwifi). Con jpeg: { calidad, lado } los planos van como JPEG
// (más livianos: para guardarlos en Ondi web, que acepta hasta 5 MB)
OW.exportarObj = async function (p, rutas, imagenes, jpeg) {
  const img = {}; for (const pi of p.pisos) if (pi.plano && pi.plano.img && imagenes[pi.plano.img]) img[pi.plano.img] = jpeg ? await aJPEG(imagenes[pi.plano.img], jpeg.calidad, jpeg.lado) : await aDataURL(imagenes[pi.plano.img]);
  const r = {}; for (const pi of p.pisos) for (const ru of pi.rutas) if (rutas[ru.id]) r[ru.id] = rutas[ru.id];
  return { formato: 'ondi-wifi', v: 1, programa: 'Ondi Wifi', exportado: new Date().toISOString(), proyecto: p, rutas: r, imagenes: img };
};
OW.exportar = async (p, rutas, imagenes) => new Blob([JSON.stringify(await OW.exportarObj(p, rutas, imagenes))], { type: 'application/json' });
async function aJPEG(blob, calidad, lado) {
  const url = URL.createObjectURL(blob);
  try { const im = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
    const k = Math.min(1, (lado || 99999) / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', calidad || .82); }
  finally { URL.revokeObjectURL(url); }
}
// lee un .ondiwifi, o lo guardado por la herramienta anterior; devuelve { proyecto, rutas, imagenes (blobs), aviso }
OW.importar = async function (texto) {
  let d; try { d = JSON.parse(texto); } catch (e) { throw new Error('Ese archivo no es un proyecto de Ondi Wifi.'); }
  if (d && d.formato === 'ondi-wifi' && d.proyecto && Array.isArray(d.proyecto.pisos)) {
    const imagenes = {}; for (const [id, u] of Object.entries(d.imagenes || {})) imagenes[id] = await deDataURL(u);
    const p = d.proyecto; p.id = nid(); delete p.ondi; // un archivo no queda atado al estudio de Ondi de donde salió
    for (const pi of p.pisos) for (const k of ['paredes', 'aberturas', 'zonas', 'aps', 'rutas']) pi[k] = Array.isArray(pi[k]) ? pi[k] : [];
    return { proyecto: p, rutas: d.rutas || {}, imagenes };
  }
  const v = M.desdeViejo(d, nid);
  if (!v) throw new Error('Ese archivo no es un proyecto de Ondi Wifi.');
  const imagenes = {}; for (const pi of v.proyecto.pisos) if (pi.plano && pi.plano.dataURL) { const id = nid(); imagenes[id] = await deDataURL(pi.plano.dataURL); pi.plano.img = id; delete pi.plano.dataURL; }
  const p = v.proyecto; p.ajustes = Object.assign(OW.proyectoNuevo().ajustes, p.ajustes);
  return { proyecto: p, rutas: v.rutas, imagenes, aviso: 'Abierto desde la herramienta anterior.' + (v.cambios.length ? ' Algunos modelos de AP no están en la lista nueva y quedaron como el más parecido: revisalos.' : '') };
};
OW.bajar = function (blob, nombre) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
OW.nombreArchivo = (s, ext) => (String(s || 'proyecto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'proyecto') + ext;
})();
