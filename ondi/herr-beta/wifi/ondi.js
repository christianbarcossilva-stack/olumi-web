/* Ondi Wifi · guardar y abrir proyectos en Ondi web (solo con ?en=ondi, cuando la herramienta va adentro de Ondi).
   La herramienta no toca la base: le habla a la página de Ondi (el padre) con postMessage, siempre al mismo origen,
   y solo escucha mensajes del padre y de ese origen.
     al cargar:  → {ondi:'listo', tipo:'wifi'}            ← (opcional) {ondi:'abrir', id, nombre, datos}
     guardar:    → {ondi:'guardar', tipo:'wifi', id|null, nombre, datos, mini}   ← {ondi:'guardado', id, cliente} | {ondi:'error', texto}
     abrir:      → {ondi:'lista', tipo:'wifi'}            ← {ondi:'lista', items:[{id, nombre, cliente, fecha, mini}]}
                 → {ondi:'abrir', id}                     ← {ondi:'abrir', id, nombre, datos}
   datos es el mismo objeto del archivo .ondiwifi, con los planos en JPEG para que pese menos de 5 MB. mini es un PNG de
   320 × 200 de menos de 60 kB. */
(function () {
'use strict';
const OW = window.OW = window.OW || {};
const MAX_DATOS = 5 * 1024 * 1024, MAX_MINI = 60 * 1024;
const EN_ONDI = new URLSearchParams(location.search).get('en') === 'ondi' && window.parent !== window;
OW.enOndi = EN_ONDI;
const enviar = m => { try { window.parent.postMessage(m, location.origin); } catch (e) {} };
const esperas = {}; // tipo de respuesta → { ok, mal, t }
function esperar(tipo, ms) { if (esperas[tipo]) esperas[tipo].mal(new Error('Se pidió de nuevo.'));
  return new Promise((ok, mal) => { const t = setTimeout(() => { delete esperas[tipo]; mal(new Error('Ondi no contestó. Probá de nuevo en un rato.')); }, ms); esperas[tipo] = { ok: v => { clearTimeout(t); delete esperas[tipo]; ok(v); }, mal: e => { clearTimeout(t); delete esperas[tipo]; mal(e); } }; }); }
const nombreCliente = c => typeof c === 'string' ? c : c && typeof c === 'object' ? String(c.nombre || c.n || '') : '';

/* ---------- lo que se manda ---------- */
// el proyecto con los planos en JPEG: si pasa de 5 MB se baja la calidad y el tamaño de los planos
OW.datosParaOndi = async function () {
  const E = OW.E; let intento = [{ calidad: .82, lado: 3200 }, { calidad: .7, lado: 2600 }, { calidad: .6, lado: 2000 }, { calidad: .5, lado: 1500 }], d = null, n = 0;
  const p = Object.assign({}, E.p); delete p.ondi; // lo de Ondi (id, cliente) lo guarda Ondi, no va adentro
  for (const j of intento) { d = await OW.exportarObj(p, E.rutas, E.blobs, j); n = new Blob([JSON.stringify(d)]).size; if (n <= MAX_DATOS) return { datos: d, bytes: n }; }
  const err = new Error(`El proyecto pesa ${(n / 1048576).toFixed(1).replace('.', ',')} MB (Ondi acepta hasta 5 MB). Bajalo como archivo .ondiwifi o borrá mediciones repetidas.`); err.bytes = n; throw err;
};
// la miniatura: el piso actual con lo que se ve, en 320 × 200. Si el PNG pasa de 60 kB se reducen los colores.
OW.miniatura = function () {
  const src = OW.lamina(640, 400, { etiquetas: false, fondo: '#FFFFFF', sinEscala: true }), c = document.createElement('canvas'); c.width = 320; c.height = 200;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, 320, 200);
  let url = c.toDataURL('image/png'); if (url.length * .75 <= MAX_MINI) return url;
  const datos = g.getImageData(0, 0, 320, 200);
  for (const paso of [16, 32, 48, 64]) { const d = new ImageData(new Uint8ClampedArray(datos.data), 320, 200), p = d.data;
    for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, Math.round(p[i + k] / paso) * paso);
    g.putImageData(d, 0, 0); url = c.toDataURL('image/png'); if (url.length * .75 <= MAX_MINI) return url; }
  return url;
};

/* ---------- guardar ---------- */
let guardando = false;
OW.guardarEnOndi = async function () {
  if (!EN_ONDI) return; if (guardando) { OW.toast('Ya se está guardando…'); return; } const E = OW.E;
  guardando = true; OW.toast('Preparando el proyecto para Ondi…');
  try {
    const { datos, bytes } = await OW.datosParaOndi(), mini = OW.miniatura(), id = E.p.ondi && E.p.ondi.id || null;
    const r = esperar('guardado', 10 * 60 * 1000); // el padre pregunta el cliente: puede tardar lo que tarde la persona
    enviar({ ondi: 'guardar', tipo: 'wifi', id, nombre: E.p.nombre, datos, mini });
    OW.toast(id ? 'Guardando en Ondi…' : 'Elegí el cliente en Ondi para guardar el proyecto.');
    const m = await r, cli = nombreCliente(m.cliente);
    E.p.ondi = { id: String(m.id), cliente: cli, t: Date.now() }; if (cli && !E.p.cliente) E.p.cliente = cli;
    OW.cambio(false); E.p.ondi.t = E.p.cambiado; OW.pintarGuardado && OW.pintarGuardado();
    OW.toast(`Guardado en Ondi${cli ? ' para ' + cli : ''} (${(bytes / 1048576).toFixed(1).replace('.', ',')} MB).`);
  } catch (e) { if (!e.cancelado) OW.sonar('no'); OW.toast(e.message || 'No se pudo guardar en Ondi.'); }
  finally { guardando = false; }
};

/* ---------- abrir ---------- */
OW.abrirDeOndi = async function () {
  if (!EN_ONDI) return;
  OW.dialogo('Abrir de Ondi', '<p class="muted">Buscando los estudios de wifi guardados en Ondi…</p>');
  let items; try { const r = esperar('lista', 20000); enviar({ ondi: 'lista', tipo: 'wifi' }); items = (await r).items || []; }
  catch (e) { OW.dialogo('Abrir de Ondi', `<p>${OW.esc(e.message)}</p>`); return; }
  const fecha = f => { const d = new Date(f); return isNaN(d) ? '' : d.toLocaleString('es-UY', { dateStyle: 'medium', timeStyle: 'short' }); };
  OW.dialogo('Abrir de Ondi', items.length ? `<p class="muted" style="margin:0 0 10px">Los estudios de wifi guardados en Ondi, de todos tus clientes.</p><div class="de-ondi">${items.map(it => `<button data-ondiabrir="${OW.esc(it.id)}">
      ${/^data:image\/(png|jpeg);base64,/.test(it.mini || '') ? `<img src="${OW.esc(it.mini)}" alt="" width="160" height="100">` : '<span class="sin-mini"></span>'}
      <span><b>${OW.esc(it.nombre || 'Sin nombre')}</b><small>${OW.esc(nombreCliente(it.cliente) || 'Sin cliente')}${it.fecha ? ' · ' + OW.esc(fecha(it.fecha)) : ''}</small></span></button>`).join('')}</div>`
    : '<p>Todavía no hay estudios de wifi guardados en Ondi. Usá «Guardar en Ondi» en el menú del proyecto.</p>');
};
async function abrirDatos(m) {
  const E = OW.E; let d = m.datos; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
  if (!d || typeof d !== 'object') throw new Error('Ondi mandó un proyecto vacío.');
  const r = await OW.importar(JSON.stringify(d)), pr = r.proyecto;
  if (m.nombre) pr.nombre = String(m.nombre).slice(0, 80);
  pr.cambiado = pr.cambiado || Date.now(); pr.ondi = { id: String(m.id), cliente: nombreCliente(m.cliente) || '', t: pr.cambiado };
  await OW.abrirProyecto(pr, r.rutas, r.imagenes, true);
  OW.pintarGuardado && OW.pintarGuardado(); OW.sonar('listo'); OW.toast(`Abierto de Ondi: ${E.p.nombre}`);
}
OW.pedirAbrirDeOndi = async function (id) {
  OW.dialogo('Abrir de Ondi', '<p class="muted">Abriendo…</p>');
  try { const r = esperar('abrir', 30000); enviar({ ondi: 'abrir', id }); const m = await r; document.getElementById('dlg').close(); await abrirDatos(m); }
  catch (e) { OW.sonar('no'); OW.dialogo('Abrir de Ondi', `<p>No se pudo abrir: ${OW.esc(e.message)}</p>`); }
};

/* ---------- los mensajes del padre ---------- */
OW.ondiIniciar = function () {
  if (!EN_ONDI) return;
  addEventListener('message', async e => {
    if (e.source !== window.parent || e.origin !== location.origin) return; const d = e.data; if (!d || typeof d !== 'object') return;
    if (d.tema) { const t = /oscuro|dark/.test(d.tema) ? 'dark' : /claro|light/.test(d.tema) ? 'light' : null; if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme'); setTimeout(OW.leerColores, 30); }
    if (typeof d.ondi !== 'string') return;
    if (d.ondi === 'guardado' && esperas.guardado) { if (d.id == null) esperas.guardado.mal(new Error('Ondi no devolvió el número del estudio.')); else esperas.guardado.ok(d); }
    else if (d.ondi === 'error') { const w = esperas.guardado || esperas.abrir || esperas.lista, err = new Error(d.cancelado ? 'No se guardó: se canceló en Ondi.' : String(d.texto || 'Ondi no pudo hacerlo.').slice(0, 300)); err.cancelado = !!d.cancelado;
      if (w) w.mal(err); else if (d.texto) OW.toast(err.message); }
    else if (d.ondi === 'lista' && esperas.lista) esperas.lista.ok({ items: Array.isArray(d.items) ? d.items : [] });
    else if (d.ondi === 'abrir' && d.datos) { if (esperas.abrir) esperas.abrir.ok(d); else { try { await abrirDatos(d); } catch (err) { OW.sonar('no'); OW.toast(err.message); } } }
  });
  document.getElementById('dlg').addEventListener('click', e => { const b = e.target.closest('[data-ondiabrir]'); if (b) OW.pedirAbrirDeOndi(b.dataset.ondiabrir); });
  enviar({ ondi: 'listo', tipo: 'wifi' });
};
})();
