/* Ondi Cámaras · la herramienta: arma la pantalla y une el plano, el panel, la vista 3D, el guardado y los atajos. */
import { inyectar, ico } from './iconos.js?v=7';
import { DORI, RAD, resumen as resumenCam, FORMATOS } from './optica.js?v=7';
import { CATALOGO, MARCAS, FORMAS, RESOLUCIONES, GENERICA, modelo, PROPIOS, cargarPropios, sumarPropio, quitarPropio, todos as todosModelos } from './catalogo.js?v=7';
import * as E from './estado.js?v=7';
import { crearPlano } from './plano.js?v=7';
import { bordes } from './cobertura.js?v=7';
import { calcular as calcGrab, CODECS, MOVIMIENTO, consumoEstimado, bitrateEstimado, MAX_TRAMO, materiales, csvMateriales } from './grabacion.js?v=7';
import { perfil, anguloCara } from './perfil.js?v=7';
import { CUMPLE, CASI, ALTURAS } from './zonas.js?v=7';

inyectar(); cargarPropios();
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const R = document.documentElement, enOndi = R.classList.contains('en-ondi'), esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = (v, d = 1) => v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('es-UY', { minimumFractionDigits: 0, maximumFractionDigits: d });
const m = (v, d) => v == null || !isFinite(v) ? '—' : n1(v, d ?? (v < 10 ? 2 : 1)) + ' m';
const sonar = n => { try { window.UTsonido && UTsonido.tocar(n); } catch (e) {} };
const esMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), CTRL = esMac ? '⌘' : 'Ctrl';

/* ---------- estado ---------- */
let P = null, imagen = null, sel = new Set(), tab = 'prop', capas = { cobertura: true, ciegos: false, nombres: true, zonas: true }, resumenArea = null, objetivo = null, objetivoCam = null, vistaModo = { cuerpo: false };   // objetivoCam: la cámara para la que se eligió lo que se mira
const ultimos = {};
const H = E.historial(() => P, v => { P = v; sel = new Set([...sel].filter(id => existe(id))); plano.invalidar('*'); pintarTodo(); guardarLuego(); });
const existe = id => id === 'rack' ? !!P.rack : ['camaras', 'paredes', 'obstaculos', 'personas', 'vehiculos', 'zonas'].some(k => P[k].some(o => o.id === id));
const buscar = id => { if (id === 'rack') return P.rack ? { t: 'rack', o: P.rack, k: 'rack' } : null;
  for (const [t, k] of [['cam', 'camaras'], ['pared', 'paredes'], ['obs', 'obstaculos'], ['per', 'personas'], ['veh', 'vehiculos'], ['zona', 'zonas']]) { const o = P[k].find(q => q.id === id); if (o) return { t, o, k }; } return null; };

/* ---------- avisos y ayudas ---------- */
let tAviso = 0;
function avisar(t, ms = 2600) { const a = $('#aviso'); a.textContent = t; a.classList.add('mostrar'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('mostrar'), ms); }
const tip = $('#tip'); let tipEl = null;
document.addEventListener('pointerover', e => { const el = e.target.closest('[data-tip]'); if (el === tipEl) return; tipEl = el; if (!el || e.pointerType === 'touch') { tip.hidden = true; return; }
  tip.innerHTML = esc(el.dataset.tip) + (el.dataset.tecla ? ' ' + el.dataset.tecla.split(' ').map(k => `<kbd>${esc(k === 'Ctrl' ? CTRL : k)}</kbd>`).join('') : ''); tip.hidden = false;
  const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect(), lado = el.closest('.rail') && innerWidth > 820;
  let x = lado ? r.right + 8 : r.left + r.width / 2 - t.width / 2, y = lado ? r.top + r.height / 2 - t.height / 2 : r.bottom + 8; if (!lado && y + t.height > innerHeight - 8) y = r.top - t.height - 8;
  tip.style.left = Math.max(6, Math.min(innerWidth - t.width - 6, x)) + 'px'; tip.style.top = Math.max(6, y) + 'px'; });
document.addEventListener('pointerdown', () => { tip.hidden = true; tipEl = null; }, true);

/* ---------- la barra de arriba ---------- */
$('#bProyectos').innerHTML = ico('carpeta'); $('#bProyectos').dataset.tip = 'Proyectos';
$('#bDeshacer').innerHTML = ico('deshacer'); $('#bRehacer').innerHTML = ico('rehacer');
$('#momento').innerHTML = `<button data-m="dia" aria-pressed="true" data-tip="Cobertura y vista de día" data-tecla="N">${ico('sol')}<span>Día</span></button><button data-m="noche" aria-pressed="false" data-tip="De noche: hasta donde llega la luz de cada cámara" data-tecla="N">${ico('luna')}<span>Noche</span></button>`;
$('#bArchivo').innerHTML = `${ico('archivo')}<span>Archivo</span>`; $('#bAyuda').innerHTML = ico('ayuda');
$('#bMosaico').innerHTML = `${ico('mosaico')}<span>Mosaico</span>`; $('#bMosaico').onclick = () => dlgMosaico();
const enPrograma = !!window.__ondiUI, URL_BAJAR = '../../camaras/#bajar';
$('#bBajar').innerHTML = `${ico('bajar')}<span>Usala sin internet</span>`; $('#bBajar').hidden = enPrograma || enOndi;
if (!enOndi) $('#temaSw').innerHTML = '<ut-tema clave="ondi.herr.tema" chico></ut-tema>';   // la misma clave que Ondi Wifi: el tema es uno para las herramientas
const nombre = $('#nombre');
const anchoNombre = () => { const c = document.createElement('canvas').getContext('2d'); c.font = '600 13.5px ' + getComputedStyle(document.body).fontFamily; nombre.style.setProperty('--w', Math.ceil(c.measureText(nombre.value || 'Proyecto').width + 22) + 'px'); };
nombre.addEventListener('focus', () => H.abrir());
nombre.addEventListener('input', () => { P.nombre = nombre.value.slice(0, 80) || 'Proyecto sin nombre'; anchoNombre(); guardarLuego(); });
nombre.addEventListener('change', () => H.cerrar()); nombre.addEventListener('blur', () => H.cerrar());
nombre.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') nombre.blur(); });
$('#bDeshacer').onclick = () => deshacer(); $('#bRehacer').onclick = () => rehacer();
$('#momento').onclick = e => { const b = e.target.closest('button'); if (!b) return; ponerMomento(b.dataset.m); };
function ponerMomento(v) { if (P.momento === v) return; H.marcar(); P.momento = v; plano.invalidar('*'); pintarTodo(); guardarLuego(); sonar('clic'); }
$('#bProyectos').onclick = () => dlgProyectos();
$('#bAyuda').onclick = () => dlgAyuda();

/* menú Archivo */
const menu = $('#menuArchivo');
const ITEMS = [['nuevo', 'mas', 'Nuevo proyecto…', ''], ['abrir', 'carpeta', 'Abrir un proyecto…', CTRL + ' O'], ...(enOndi ? [['-'], ['ondiGuardar', 'nube', 'Guardar en Ondi', ''], ['ondiAbrir', 'nubeAbrir', 'Abrir de Ondi…', '']] : []), ['-'],
  ['informe', 'informe', 'Informe para el cliente (PDF)…', CTRL + ' P'], ['materiales', 'planilla', 'Lista de materiales (planilla)', ''], ['-'], ['plano', 'imagen', 'Subir el plano (imagen, PDF o DXF)…', ''], ['escala', 'escala', 'Marcar la escala del plano', 'E'], ['-'],
  ['importar', 'subir', 'Importar un archivo .ondicam…', ''], ['exportar', 'bajar', 'Exportar como .ondicam', CTRL + ' E'], ['png', 'foto', 'Guardar el plano como imagen (PNG)', ''], ['-'], ['ejemplo', 'cubo', 'Abrir el ejemplo', '']];
const CEL = [['mosaico', 'mosaico', 'Mosaico de las cámaras', ''], ['momento', 'luna', 'Ver de noche', 'N'], ['tema', 'sol', 'Modo oscuro', ''], ['ayuda', 'ayuda', 'Atajos y cómo se calcula', '?'], ['-']];
// bajar el programa: en el celular y adentro de Ondi web va en este menú (adentro del programa no va)
if (!enPrograma) ITEMS.push(['-'], ['bajar', 'bajar', 'Usala sin internet: bajar Ondi Cámaras', '']);
menu.innerHTML = CEL.map(([k, i, t, tec]) => k === '-' ? '<hr class="solo-cel">' : `<button role="menuitem" class="solo-cel" data-a="${k}">${ico(i)}<span>${esc(t)}</span>${tec ? `<kbd>${esc(tec)}</kbd>` : ''}</button>`).join('')
  + ITEMS.map(([k, i, t, tec], j) => k === '-' ? `<hr${ITEMS[j + 1] && ITEMS[j + 1][0] === 'bajar' && !enOndi ? ' class="solo-cel"' : ''}>` : `<button role="menuitem" data-a="${k}"${k === 'bajar' && !enOndi ? ' class="solo-cel"' : ''}>${ico(i)}<span>${esc(t)}</span>${tec ? `<kbd>${esc(tec)}</kbd>` : ''}</button>`).join('');
$('#bArchivo').onclick = e => { e.stopPropagation(); if (!menu.hidden) { cerrarMenu(); return; } const r = $('#bArchivo').getBoundingClientRect();
  const bm = menu.querySelector('[data-a="momento"]'); bm.innerHTML = `${ico(P.momento === 'noche' ? 'sol' : 'luna')}<span>${P.momento === 'noche' ? 'Ver de día' : 'Ver de noche'}</span><kbd>N</kbd>`;
  const bt = menu.querySelector('[data-a="tema"]'), osc = R.getAttribute('data-theme') === 'dark' || (!R.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches); bt.innerHTML = `${ico(osc ? 'sol' : 'luna')}<span>${osc ? 'Modo claro' : 'Modo oscuro'}</span>`; bt.hidden = enOndi;
  menu.hidden = false; const w = menu.offsetWidth;
  menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; menu.style.top = (r.bottom + 6) + 'px'; $('#bArchivo').setAttribute('aria-expanded', 'true'); menu.querySelector('button').focus(); };
function cerrarMenu() { menu.hidden = true; $('#bArchivo').setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) cerrarMenu(); });
menu.addEventListener('keydown', e => { const b = [...menu.querySelectorAll('button')], i = b.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); b[(i + 1) % b.length].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); b[(i - 1 + b.length) % b.length].focus(); } if (e.key === 'Escape') { cerrarMenu(); $('#bArchivo').focus(); } });
menu.onclick = e => { const b = e.target.closest('button'); if (!b) return; cerrarMenu(); accion(b.dataset.a); };
function accion(a) {
  if (a === 'bajar') { window.open(URL_BAJAR, '_blank', 'noopener'); return; }
  if (a === 'momento') ponerMomento(P.momento === 'noche' ? 'dia' : 'noche');
  if (a === 'ayuda') dlgAyuda();
  if (a === 'tema') { const osc = R.getAttribute('data-theme') === 'dark' || (!R.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches), v = osc ? 'light' : 'dark'; try { localStorage.setItem('ondi.herr.tema', v); } catch (e) {} const ut = document.querySelector('ut-tema'); if (ut && ut.poner) ut.poner(v); else aplicarTema(v); setTimeout(() => plano.tema(), 0); }
  if (a === 'nuevo') dlgNuevo();
  if (a === 'abrir') dlgProyectos();
  if (a === 'plano') $('#fPlano').click();
  if (a === 'escala') { if (!P.plano.fondo) { avisar('Primero subí el plano: la escala se marca sobre la imagen.'); return; } elegirHerr('escala'); }
  if (a === 'importar') $('#fProyecto').click();
  if (a === 'exportar') exportar();
  if (a === 'png') { const u = plano.imagenPNG(); bajarArchivo(u, E.nombreArchivo(P.nombre) + '-plano.png'); }
  if (a === 'ejemplo') { abrirProyecto(E.proyectoEjemplo(), null, true); avisar('Ejemplo abierto: es un depósito inventado, con datos de ejemplo.'); }
  if (a === 'informe') dlgInforme();
  if (a === 'materiales') { if (!P.camaras.length) { avisar('Poné cámaras en el plano: la lista sale del diseño.'); return; } bajarPlanilla(); }
  if (a === 'mosaico') dlgMosaico();
  if (a === 'ondiGuardar') ondiGuardar();
  if (a === 'ondiAbrir') ondiLista();
}

/* ---------- herramientas ---------- */
const HERR = [['sel', 'seleccionar', 'Seleccionar y mover', 'V'], ['mano', 'mano', 'Mover la vista', 'H'], '-', ['cam', 'camara', 'Cámara', 'C'], ['pared', 'pared', 'Pared', 'W'], ['obs', 'obstaculo', 'Obstáculo (estantería, contenedor…)', 'O'], '-',
  ['zona', 'zona', 'Zona a cubrir (puerta, caja, portón) con el nivel que se pide', 'Z'], ['rack', 'rack', 'Rack o grabador (de ahí salen los cables)', 'G'], '-',
  ['per', 'persona', 'Persona', 'P'], ['veh', 'vehiculo', 'Vehículo', 'A'], '-', ['medir', 'medir', 'Medir', 'M'], ['escala', 'escala', 'Marcar la escala del plano', 'E']];
const TECLAS = Object.fromEntries(HERR.filter(h => h !== '-').map(h => [h[3].toLowerCase(), h[0]]));
const PISTAS = { cam: '<b>Cámara</b> · hacé clic donde va · arrastrá para apuntarla · cerca de una pared se pega', pared: '<b>Pared</b> · hacé clic en cada esquina · doble clic, Enter o Esc para terminar · Mayús endereza',
  obs: '<b>Obstáculo</b> · arrastrá para dibujarlo o hacé clic para uno estándar', per: '<b>Persona</b> · hacé clic donde está parada (mira a la cámara más cercana)', veh: '<b>Vehículo</b> · hacé clic donde está (de frente a la cámara más cercana)',
  medir: '<b>Medir</b> · arrastrá de un punto a otro', zona: '<b>Zona a cubrir</b> · arrastrá sobre la puerta, la caja o el portón · después elegí qué nivel pedís', rack: '<b>Rack</b> · hacé clic donde va el rack o el grabador: de ahí se miden los cables', escala: '<b>Escala</b> · arrastrá sobre algo del plano que sepas cuánto mide', mano: '<b>Mover la vista</b> · arrastrá (también con la barra espaciadora apretada)' };
$('#rail').innerHTML = HERR.map(h => h === '-' ? '<i class="sep"></i>' : `<button class="h" data-h="${h[0]}" aria-pressed="${h[0] === 'sel'}" data-tip="${esc(h[2])}" data-tecla="${h[3]}" aria-label="${esc(h[2])}">${ico(h[1])}<span class="k">${h[3]}</span></button>`).join('');
$('#rail').onclick = e => { const b = e.target.closest('[data-h]'); if (b) elegirHerr(b.dataset.h); };
function elegirHerr(h) { if (h === 'escala' && !P.plano.fondo) { avisar('Primero subí el plano: la escala se marca sobre la imagen.'); return; } plano.setHerr(h); }
// con el dedo no hay clic ni teclas: los mismos pasos, dichos como se hacen ahí
const DEDO = matchMedia('(pointer:coarse)').matches;
if (DEDO) Object.assign(PISTAS, { cam: '<b>Cámara</b> · apoyá el dedo donde va y arrastrá para apuntarla', pared: '<b>Pared</b> · tocá cada esquina · tocá de nuevo la última para terminar', obs: '<b>Obstáculo</b> · arrastrá para dibujarlo', per: '<b>Persona</b> · tocá donde está parada', veh: '<b>Vehículo</b> · tocá donde está',
  medir: '<b>Medir</b> · apoyá el dedo en una punta, ajustá con la lupa y soltá · después, la otra', escala: '<b>Escala</b> · apoyá el dedo en una punta de algo que sepas cuánto mide, ajustá con la lupa y soltá · después, la otra', rack: '<b>Rack</b> · tocá donde va el rack o el grabador', mano: '<b>Mover la vista</b> · arrastrá' });
function pista(html) { const el = $('#pista'); if (!html) { el.hidden = true; return; } el.innerHTML = html; el.hidden = false; el.className = 'pista flot'; }

/* ---------- plano ---------- */
const plano = crearPlano($('#plano'), {
  P: () => P, sel: () => sel, imagen: () => imagen, capa: k => !!capas[k],
  seleccionar(ids, modo, silencio) { if (modo === 'alternar') { for (const id of ids) sel.has(id) ? sel.delete(id) : sel.add(id); } else sel = new Set(ids); if (!silencio || ids.length <= 1) { if (sel.size) tab = 'prop'; pintarPanel(); } else pintarTabs(); plano.pedir(); },
  marcar: () => H.marcar(), abrir: () => H.abrir(), cerrar: () => { H.cerrar(); botones(); },
  cambio(tipo, ids, enVivo) { if (['camaras', 'mover', 'mira', 'girar', 'fin'].includes(tipo) && ids) for (const id of ids) plano.invalidar(id); else if (tipo !== 'mover' || !enVivo) plano.invalidar('*');
    if (enVivo) { refrescarPanel(); vista.pedir(true); } else { pintarTodo(); guardarLuego(); } recordar(); },
  ultimo: k => ultimos[k], sonido: sonar, herramienta(h) { $$('#rail .h').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.h === h))); pista(PISTAS[h] || null); },
  pista, cursor(p) { const el = $('#pos'); if (!el) return; if (!p) { el.textContent = ''; return; } let t = `x ${n1(p[0], 2)} · y ${n1(p[1], 2)} m`; const c = camaraElegida();
    if (c) { const v = plano.cobDe ? plano.nivelEn(c, p[0], p[1]) : null; if (v) t += ` · ${c.nombre.split(' · ')[0]}: ${v.nivel >= 0 ? n1(v.ppm, 0) + ' px/m, ' + DORI[v.nivel].n.toLowerCase() : 'no lo ve'}`; } el.textContent = t; },
  resumen(r) { resumenArea = r; pintarEstado(); if (tab === 'cams' && !pc.contains(document.activeElement)) pintarPanel(); else { const s0 = [...sel].map(buscar).filter(Boolean); if (s0.length === 1 && s0[0].t === 'zona') { const el = pc.querySelector('#zonaRes'); if (el) el.innerHTML = resultadoZona(s0[0].o); } } },
  vista() { pintarZoom(); }, medida() {}, pedirEscala, abrirPropiedades(id) { sel = new Set([id]); tab = 'prop'; pintarPanel(); hoja(true); },
  // en la compu, la leyenda (arriba a la derecha) no tapa el plano: se encuadra a su izquierda (así se puede poner una cámara en esa esquina)
  libre: () => { if (innerWidth > 820) { const lg = $('#leyenda'), gu = $('.guia'); return { arriba: 0, abajo: 0, der: Math.max(lg && !lg.classList.contains('min') ? lg.offsetWidth + 16 : 0, gu ? gu.offsetWidth + 16 : 0) }; } const cv = $('#plano').getBoundingClientRect(), r = $('#rail').getBoundingClientRect(), lg = ($('.guia') || $('#leyenda')).getBoundingClientRect();
    return { arriba: Math.max(0, lg.bottom - cv.top + 6), abajo: Math.max(0, cv.bottom - r.top + 10) }; },
  menu: menuContexto
});
/* menú del botón derecho, como en los editores conocidos */
const ctx = document.createElement('div'); ctx.className = 'menu'; ctx.setAttribute('role', 'menu'); ctx.hidden = true; document.body.appendChild(ctx);
function menuContexto(x, y, id, m) {
  if (id && !sel.has(id)) { sel = new Set([id]); tab = 'prop'; pintarPanel(); plano.pedir(); }
  if (!id && sel.size) { sel = new Set(); pintarPanel(); plano.pedir(); }
  const s = [...sel].map(buscar).filter(Boolean), item = (a, i, t, k) => `<button role="menuitem" data-c="${a}">${ico(i)}<span>${esc(t)}</span>${k ? `<kbd>${esc(k)}</kbd>` : ''}</button>`;
  const hayCopia = copiado().length > 0;
  ctx.innerHTML = s.length ? (s.length === 1 && s[0].t === 'cam' ? item('ver', 'ojo', 'Ver lo que ve', 'Enter') + '<hr>' : '') + (s.length === 1 && s[0].t === 'zona' ? item('sug', 'sugerir', 'Sugerir una cámara para esta zona', '') + '<hr>' : '') + item('copiar', 'copiar', 'Copiar', CTRL + ' C') + item('cortar', 'cortar', 'Cortar', CTRL + ' X') + item('dup', 'duplicar', 'Duplicar', CTRL + ' D') + (s.some(q => q.t !== 'pared') ? item('girar', 'girar', 'Girar 15°', 'R') : '') + '<hr>' + item('borrar', 'borrar', 'Borrar', 'Supr')
    : (hayCopia ? item('pegar', 'pegar', 'Pegar acá', CTRL + ' V') + '<hr>' : '') + item('cam', 'camara', 'Poner una cámara acá', '') + item('per', 'persona', 'Poner una persona acá', '') + '<hr>' + item('todo', 'ajustar', 'Ver todo el plano', 'Mayús 1');
  ctx.hidden = false; const w = ctx.offsetWidth, h = ctx.offsetHeight; ctx.style.left = Math.min(innerWidth - w - 8, x) + 'px'; ctx.style.top = Math.min(innerHeight - h - 8, y) + 'px';
  ctx.onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; ctx.hidden = true; const a = b.dataset.c;
    if (a === 'ver') vista.grande(); if (a === 'dup') plano.duplicar(); if (a === 'copiar' || a === 'cortar') { copiar(plano.copia()); if (a === 'cortar') plano.borrarSel(); } if (a === 'pegar') plano.pegar(copiado(), m); if (a === 'sug') { tab = 'prop'; pintarPanel(); sugerirZona(s[0].o); } if (a === 'girar') plano.girar(15); if (a === 'borrar') plano.borrarSel(); if (a === 'todo') plano.verTodo(); if (a === 'cam' || a === 'per') plano.ponerEn(a, m); };
  ctx.querySelector('button').focus(); }
document.addEventListener('pointerdown', e => { if (!ctx.hidden && !ctx.contains(e.target)) ctx.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ctx.hidden) { ctx.hidden = true; e.stopPropagation(); } }, true);
/* copiar y pegar, como en los editores: Ctrl C, Ctrl X y Ctrl V (pega donde está el mouse); lo copiado se guarda en el navegador,
   así se puede pegar en otro proyecto */
let portapapeles = [];
function copiar(L) { portapapeles = L; try { localStorage.setItem('ondi.camaras.copia', JSON.stringify(L)); } catch (e) {} sonar('clic'); }
function copiado() { if (portapapeles.length) return portapapeles; try { const L = JSON.parse(localStorage.getItem('ondi.camaras.copia') || '[]'); return Array.isArray(L) ? L.filter(q => q && q.t && q.o) : []; } catch (e) { return []; } }
function recordar() { const s = [...sel].map(buscar).filter(Boolean); for (const o of s) { if (o.t === 'cam') ultimos.cam = { alto: o.o.alto, incl: o.o.incl, modelo: o.o.modelo, f: o.o.f, gen: o.o.gen }; if (o.t === 'pared') ultimos.pared = { alto: o.o.alto, grosor: o.o.grosor }; if (o.t === 'obs') ultimos.obs = { tipo: o.o.tipo, alto: o.o.alto }; if (o.t === 'per') ultimos.per = { modelo: o.o.modelo, pose: o.o.pose }; if (o.t === 'zona') ultimos.zona = { nivel: o.o.nivel, alto: o.o.alto }; } }

/* zoom y leyenda */
const zoom = $('#zoom'); zoom.classList.add('flot');
zoom.innerHTML = `<button class="btn-ico" data-z="menos" data-tip="Alejar" data-tecla="−" aria-label="Alejar">${ico('menos')}</button><button class="pct" data-z="pct" data-tip="Ver todo el plano" data-tecla="Mayús 1"></button><button class="btn-ico" data-z="mas" data-tip="Acercar" data-tecla="+" aria-label="Acercar">${ico('mas')}</button><button class="btn-ico" data-z="ajustar" data-tip="Ver todo el plano" data-tecla="Mayús 1" aria-label="Ver todo">${ico('ajustar')}</button>`;
zoom.onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; const z = b.dataset.z; if (z === 'mas') plano.zoomEn(1.25); if (z === 'menos') plano.zoomEn(0.8); if (z === 'ajustar' || z === 'pct') plano.verTodo(); };
function pintarZoom() { const v = plano.vista, el = zoom.querySelector('.pct'); if (el) el.textContent = Math.round(v.s / 20 * 100) + ' %';
  const pasos = [0.5, 1, 2, 5, 10, 20, 50, 100, 200], q = pasos.find(x => x * v.s >= 60) || 200, r = $('#regla'); r.querySelector('i').style.width = q * v.s + 'px'; r.querySelector('span').textContent = n1(q) + ' m'; }
const leyenda = $('#leyenda'); leyenda.classList.add('flot'); if (innerWidth <= 560) leyenda.classList.add('min');
function pintarLeyenda() { const r = resumenArea, tot = r ? r.total : 0;
  leyenda.innerHTML = `<div class="lh"><span>DORI · a ${n1(P.analisis, 2)} m</span><button aria-label="${leyenda.classList.contains('min') ? 'Mostrar' : 'Ocultar'} la leyenda" data-tip="${leyenda.classList.contains('min') ? 'Mostrar' : 'Ocultar'}">${ico(leyenda.classList.contains('min') ? 'abajo' : 'menos')}</button></div>`
    + DORI.map((d, i) => `<div class="fila"><i style="background:${d.c}"></i><span>${d.n}</span><small>${n1(d.ppm)} px/m${tot ? ' · ' + n1(r.niveles[i] / tot * 100, 0) + ' %' : ''}</small></div>`).join(''); }
leyenda.onclick = e => { if (e.target.closest('button')) { leyenda.classList.toggle('min'); pintarLeyenda(); } };

/* ---------- barra de abajo ---------- */
function pintarEstado() { const r = resumenArea, el = $('#estado');
  let cob = '<span>Calculando la cobertura…</span>';
  if (r && r.total > 0) { const pct = r.niveles.map(v => v / r.total * 100), vis = pct.reduce((a, b) => a + b, 0);
    cob = `<div class="barra-cob" aria-hidden="true">${DORI.map((d, i) => `<i style="width:${pct[i]}%;background:${d.c}"></i>`).join('')}</div><span>Cubierto <b>${n1(vis, 0)} %</b> de ${n1(r.total, 0)} m²<span class="det"> · ${DORI.map((d, i) => `${d.n} ${n1(pct[i], 0)} %`).join(' · ')}</span></span>`; }
  el.innerHTML = `<div class="cob">${cob}</div><i class="sepv"></i><span>${P.camaras.length} ${P.camaras.length === 1 ? 'cámara' : 'cámaras'}</span><i class="sepv"></i><span class="pos num" id="pos"></span>`;
  ajustarEstado(); pintarLeyenda(); }
function ajustarEstado() { const el = $('#estado'), sp = el.querySelector('.cob > span'), det = el.querySelector('.det'); if (!sp || !det) return; det.hidden = false; if (sp.scrollWidth > sp.clientWidth + 1) det.hidden = true; }
new ResizeObserver(() => ajustarEstado()).observe($('#estado'));

/* ---------- panel ---------- */
const pc = $('#pcuerpo');
function pintarTabs() { const s = [...sel].map(buscar).filter(Boolean), nom = s.length === 1 ? { cam: 'Cámara', pared: 'Pared', obs: 'Obstáculo', per: 'Persona', veh: 'Vehículo', zona: 'Zona', rack: 'Rack' }[s[0].t] : s.length > 1 ? 'Selección' : 'Propiedades';
  $('#ptabs').innerHTML = [['prop', nom, s.length > 1 ? s.length : ''], ['cams', 'Cámaras', P.camaras.length], ['grab', 'Grabación', ''], ['plano', 'Plano', '']].map(([k, t, n]) => `<button role="tab" data-t="${k}" aria-selected="${tab === k}">${esc(t)}${n !== '' ? `<span class="n">${n}</span>` : ''}</button>`).join(''); } const ta = $('#ptabs [aria-selected="true"]'); if (ta) ta.scrollIntoView({ block: 'nearest', inline: 'nearest' }); bordeTabs();
// si las pestañas no entran (tablet), el borde que corta se difumina: se ve que hay más y se desplazan
function bordeTabs() { const t = $('#ptabs'), mas = t.scrollWidth > t.clientWidth + 1; t.classList.toggle('mas-der', mas && t.scrollLeft + t.clientWidth < t.scrollWidth - 2); t.classList.toggle('mas-izq', mas && t.scrollLeft > 2); }
$('#ptabs').addEventListener('scroll', bordeTabs, { passive: true }); new ResizeObserver(bordeTabs).observe($('#ptabs'));
$('#ptabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; pintarPanel(); hoja(true); };
let pintado = '';
function pintarPanel() { if (plano.fantasma && !(sel.size === 1 && sel.has(sugZona))) plano.fantasma = null; pintarTabs(); const s = [...sel].map(buscar).filter(Boolean);
  if (tab === 'prop') pc.innerHTML = s.length === 1 ? formulario(s[0]) : s.length > 1 ? multiple(s) : sinSeleccion();
  if (tab === 'cams') pc.innerHTML = panelCamaras();
  if (tab === 'plano') pc.innerHTML = panelPlano();
  if (tab === 'grab') pc.innerHTML = panelGrab();
  pc.querySelectorAll('input[type=range].rango').forEach(pintarRango); const que = tab + [...sel]; if (que !== pintado) { pintado = que; pc.scrollTop = 0; }   // otra cosa elegida: desde arriba
  vista.montar(); }
function refrescarPanel() { // valores en vivo mientras se arrastra en el plano, sin rehacer el panel
  pc.querySelectorAll('[data-k]').forEach(el => { if (el === document.activeElement) return; const v = leerK(el.dataset.k); if (v == null) return; if (el.type === 'range') { el.value = v; pintarRango(el); } else if (el.tagName === 'INPUT') el.value = fmtK(el.dataset.k, v); });
  const r = pc.querySelector('#calc'); if (r || pc.querySelector('#perfil')) { const o = buscar([...sel][0]); if (o && o.t === 'cam') { if (r) r.innerHTML = calculos(o.o); refrescarPerfil(o.o); } } }
function pintarRango(el) { const p = (el.value - el.min) / (el.max - el.min) * 100; el.style.setProperty('--p', p + '%'); }

const campo = (et, k, v, u, o = {}) => `<div class="f"><span class="arr" data-scrub="${k}" data-paso="${o.paso || 0.05}" title="Arrastrá a los costados para cambiar">${esc(et)}</span><div class="ctl"><label class="campo${o.corto ? ' corto' : ''}"><input data-k="${k}" inputmode="decimal" value="${esc(fmtK(k, v))}" aria-label="${esc(et)}"><small>${u}</small></label>${o.extra || ''}</div></div>`;
const rango = (k, v, min, max, paso, et) => `<input class="rango" type="range" data-k="${k}" min="${min}" max="${max}" step="${paso}" value="${v}" aria-label="${esc(et)}">`;
const selector = (et, k, opciones, v) => `<div class="f"><span>${esc(et)}</span><select class="sel" data-k="${k}" aria-label="${esc(et)}">${opciones.map(o => Array.isArray(o.g) ? `<optgroup label="${esc(o.n)}">${o.g.map(q => `<option value="${esc(q[0])}"${String(q[0]) === String(v) ? ' selected' : ''}>${esc(q[1])}</option>`).join('')}</optgroup>` : `<option value="${esc(o[0])}"${String(o[0]) === String(v) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>`;
function fmtK(k, v) { if (typeof v !== 'number') return v; const d = /rumbo|incl|rot|giro/.test(k) ? 1 : 2; return isFinite(v) ? v.toLocaleString('es-UY', { maximumFractionDigits: d, useGrouping: false }) : '—'; }   // sin separador de miles: se vuelve a leer con num()
function leerK(k) { const [a, b] = k.split('.'); if (!b) return null; const o = a === 'P' ? P : a === 'plano' ? P.plano : a === 'fondo' ? P.plano.fondo : (buscar([...sel][0]) || {}).o; if (!o) return null;
  if (b === 'largo') return Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]); if (b.startsWith('g_')) return (o.gen || {})[b.slice(2)]; return o[b]; }
const num = s => { const v = parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); return isFinite(v) ? v : null; };
const LIM = { alto: [0.3, 40], incl: [0, 90], rumbo: [-180, 180], rot: [-180, 180], w: [0.1, 200], l: [0.1, 200], grosor: [0.02, 2], largo: [0.05, 500], ancho: [1, 2000], analisis: [0, 5], g_f: [0.8, 300], g_h: [5, 180], g_ir: [0, 500], opac: [0, 1] };
function escribirK(k, v, enVivo) {
  const [a, b] = k.split('.'), sObj = buscar([...sel][0]), o = !b ? null : a === 'P' ? P : a === 'plano' ? P.plano : a === 'fondo' ? P.plano.fondo : sObj && sObj.o; if (!o) return;
  if (typeof v === 'number') { const l = a === 'plano' ? [1, 2000] : LIM[b]; if (l) v = Math.max(l[0], Math.min(l[1], v)); if (b === 'rumbo' || b === 'rot') v = E.grados(v); }
  if (b === 'largo') { const dx = o.b[0] - o.a[0], dy = o.b[1] - o.a[1], L = Math.hypot(dx, dy) || 1; o.b = [o.a[0] + dx / L * v, o.a[1] + dy / L * v]; }
  else if (b.startsWith('g_')) { o.gen = Object.assign({}, GENERICA, o.gen || {}); o.gen[b.slice(2)] = v; if (b === 'g_res') { const r = RESOLUCIONES[+v] || RESOLUCIONES[2]; o.gen.W = r[0]; o.gen.H = r[1]; delete o.gen.res; } }
  else o[b] = v;
  if (sObj && sObj.t === 'cam') plano.invalidar(sObj.o.id); else plano.invalidar('*');
  if (enVivo) { plano.pedir(); refrescarPanel(); vista.pedir(true); } else { pintarTodo(); guardarLuego(); recordar(); }
}
pc.addEventListener('focusin', e => { if (e.target.dataset.k) H.abrir(); });
pc.addEventListener('focusout', e => { if (e.target.dataset.k) { H.cerrar(); botones(); } });
pc.addEventListener('input', e => { const el = e.target, k = el.dataset.k; if (!k) return;
  if (el.type === 'range') { pintarRango(el); escribirK(k, +el.value, true); return; }
  if (el.tagName === 'SELECT') return; if (el.dataset.texto != null) { escribirK(k, el.value, true); return; }
  const v = num(el.value); if (v != null) escribirK(k, v, true); });
pc.addEventListener('change', e => { const el = e.target, k = el.dataset.k; if (!k) return;
  if (el.tagName === 'SELECT') { H.marcar(); cambioSelect(k, el.value); return; }
  if (el.type === 'range') { H.cerrar(); pintarTodo(); guardarLuego(); return; }
  if (el.dataset.texto != null) { escribirK(k, el.value.trim(), false); return; }
  const v = num(el.value); if (v != null) escribirK(k, v, false); else refrescarPanel(); });
pc.addEventListener('keydown', e => { if (e.target.matches('input[data-k]') && !e.target.dataset.texto && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const el = e.target, k = el.dataset.k, p = /rumbo|incl|rot/.test(k) ? 1 : 0.1, v = (num(el.value) || 0) + (e.key === 'ArrowUp' ? 1 : -1) * p * (e.shiftKey ? 10 : 1); escribirK(k, Math.round(v * 100) / 100, true); el.value = fmtK(k, leerK(k)); }
  if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
// arrastrar la etiqueta cambia el número (como en Figma)
pc.addEventListener('pointerdown', e => { const l = e.target.closest('[data-scrub]'); if (!l) return; e.preventDefault(); const k = l.dataset.scrub, paso = +l.dataset.paso, v0 = leerK(k); if (typeof v0 !== 'number') return; const x0 = e.clientX;
  l.setPointerCapture(e.pointerId); H.abrir(); const mov = ev => { const d = (ev.clientX - x0) * paso * (ev.shiftKey ? 10 : 1) * (ev.altKey ? 0.1 : 1); escribirK(k, Math.round((v0 + d) / paso) * paso, true); };
  const fin = () => { l.removeEventListener('pointermove', mov); l.removeEventListener('pointerup', fin); l.removeEventListener('pointercancel', fin); H.cerrar(); pintarTodo(); guardarLuego(); };
  l.addEventListener('pointermove', mov); l.addEventListener('pointerup', fin); l.addEventListener('pointercancel', fin); });
function cambioSelect(k, v) { const o = buscar([...sel][0]);
  if (k === 'cam.marca') { if (v === 'gen') { o.o.gen = Object.assign({}, GENERICA); } else { const M = todosModelos().find(q => q.marca === v); o.o.gen = null; o.o.modelo = M.id; o.o.f = M.lentes[0].f; } }
  else if (k === 'cam.modelo') { const M = modelo(v); o.o.modelo = v; o.o.gen = null; const f = M.lentes.find(q => q.f === o.o.f) ? o.o.f : M.lentes[M.vari ? 0 : Math.min(1, M.lentes.length - 1)].f; o.o.f = f; }
  else if (k === 'cam.f') o.o.f = +v;
  else if (k === 'cam.g_res') { o.o.gen = Object.assign({}, GENERICA, o.o.gen); const r = RESOLUCIONES[+v]; o.o.gen.W = r[0]; o.o.gen.H = r[1]; }
  else if (k === 'cam.g_sensor') { o.o.gen = Object.assign({}, GENERICA, o.o.gen); o.o.gen.sensor = v; }
  else if (k === 'cam.g_luz') { o.o.gen = Object.assign({}, GENERICA, o.o.gen); o.o.gen.luz = v; }
  else if (k === 'obs.tipo') { const T = E.TIPOS_OBST[v]; Object.assign(o.o, { tipo: v, nombre: T.n, alto: T.alto }); }
  else if (k === 'per.modelo') o.o.modelo = v; else if (k === 'veh.modelo') o.o.modelo = v;
  else if (k === 'plano.piso') P.plano.piso = v;
  else if (k === 'objetivo') { objetivo = v; pintarPanel(); return; }
  plano.invalidar(o ? o.o.id : '*'); if (k.startsWith('plano')) plano.invalidar('*'); pintarTodo(); guardarLuego(); recordar(); sonar('clic'); }
pc.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, o = buscar([...sel][0]);
  if (a === 'borrar') { plano.borrarSel(); }
  if (a === 'duplicar') plano.duplicar();
  if (a === 'color') { H.marcar(); o.o.color = b.dataset.v; pintarTodo(); guardarLuego(); }
  if (a === 'pose') { H.marcar(); o.o.pose = b.dataset.v; pintarTodo(); guardarLuego(); vista.pedir(); }
  if (a === 'mirar') { const c = camaraElegida() || P.camaras.reduce((a2, q) => !a2 || Math.hypot(q.x - o.o.x, q.y - o.o.y) < Math.hypot(a2.x - o.o.x, a2.y - o.o.y) ? q : a2, null); if (!c) return; H.marcar(); o.o.rumbo = Math.round(Math.atan2(c.y - o.o.y, c.x - o.o.x) / RAD); pintarTodo(); guardarLuego(); vista.pedir(); avisar(`${o.o.nombre} ahora mira a ${c.nombre}.`); }
  if (a === 'patente') { H.marcar(); o.o.patente = E.patente(); pintarTodo(); guardarLuego(); vista.pedir(); }
  if (a === 'elegir') { sel = new Set([b.dataset.id]); tab = 'prop'; const q = buscar(b.dataset.id); if (q) plano.centrarEn(q.o.x, q.o.y); pintarPanel(); plano.pedir(); }
  if (a === 'capa') { capas[b.dataset.v] = !capas[b.dataset.v]; if (b.dataset.v === 'grilla') { H.marcar(); P.plano.grilla = !P.plano.grilla; } plano.pedir(); pintarPanel(); }
  if (a === 'analisis') { H.marcar(); P.analisis = +b.dataset.v; plano.invalidar('*'); pintarTodo(); guardarLuego(); }
  if (a === 'lugar') { H.marcar(); P.plano.lugar = b.dataset.v; pintarTodo(); guardarLuego(); vista.pedir(); }
  if (a === 'subirPlano') $('#fPlano').click();
  if (a === 'quitarPlano') { H.marcar(); P.plano.fondo = null; imagen = null; pintarTodo(); guardarLuego(); }
  if (a === 'escala') elegirHerr('escala');
  if (a === 'colorPlano') { H.marcar(); const v = b.dataset.v; P.plano.fondo.gris = v === 'gris'; P.plano.fondo.negativo = v === 'negativo'; pintarTodo(); guardarLuego(); }
  if (a === 'herr') elegirHerr(b.dataset.v);
  if (a === 'nuevo') dlgNuevo(); if (a === 'ejemplo') accion('ejemplo');
  if (a === 'ampliar') vista.grande();
  if (a === 'cuerpo') { vistaModo.cuerpo = b.dataset.v === '1'; vista.pedir(); pintarPanel(); }
  if (a === 'nivelZona' || a === 'altoZona') { H.marcar(); if (a === 'nivelZona') o.o.nivel = +b.dataset.v; else o.o.alto = +b.dataset.v; recordar(); plano.invalidar(o.o.id); pintarTodo(); guardarLuego(); sonar('clic'); }
  if (a === 'codec' || a === 'modo' || a === 'mov') { H.marcar(); P.grab[{ codec: 'codec', modo: 'modo', mov: 'movimiento' }[a]] = b.dataset.v; pintarPanel(); guardarLuego(); sonar('clic'); }
  if (a === 'tab') { tab = b.dataset.v; pintarPanel(); }
  if (a === 'ayuda') dlgAyuda();
  if (a === 'guardarMio') dlgModeloPropio(o.o);
  if (a === 'quitarMio') { const M = modelo(o.o.modelo); if (!M || !M.propio) return; quitarPropio(M.id); sumarPropio(M, false); avisar(`«${M.modelo}» ya no está en tus modelos (este proyecto lo sigue usando).`); pintarPanel(); }
  if (a === 'sugerir') sugerirZona(o.o);
  if (a === 'verSug') { const q = sugeridas[+b.dataset.v]; if (q) { plano.fantasma = Object.assign({}, q.cam, { nombre: 'Sugerida', color: '#0B5FFF' }); plano.centrarEn(q.cam.x, q.cam.y); pc.querySelectorAll('[data-a="verSug"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); } }
  if (a === 'ponerSug') ponerSugerida(+b.dataset.v);
  if (a === 'bomQuitar') { H.marcar(); const k = b.dataset.v; if (k.startsWith('extra:')) P.bom.extra.splice(+k.slice(6), 1); else if (!P.bom.ocultos.includes(k)) P.bom.ocultos.push(k); pintarPanel(); guardarLuego(); }
  if (a === 'bomVolver') { H.marcar(); P.bom.ocultos = []; pintarPanel(); guardarLuego(); }
  if (a === 'bomSumar') { H.marcar(); P.bom.extra.push({ item: '', cant: 1, u: 'u.', nota: '' }); pintarPanel(); guardarLuego(); setTimeout(() => { const i = pc.querySelectorAll('[data-bom$=":item"]'); if (i.length) i[i.length - 1].focus(); }, 0); }
  if (a === 'bomCSV') bajarPlanilla();
  if (a === 'mosaico') dlgMosaico();
});
// los números de la grabación: se escriben y valen al salir del campo (o con Enter)
pc.addEventListener('change', e => { const el = e.target, k = el.dataset.g; if (!k) return; const v = num(el.value), G = P.grab; H.marcar();
  if (k === 'dias') G.dias = Math.max(1, Math.min(3650, Math.round(v || 30)));
  else if (k === 'horasMov') G.horasMov = Math.max(0, Math.min(24, v ?? 6));
  else if (k === 'fps') G.fps = +el.value;
  else if (k.startsWith('br:')) { const id = k.slice(3); if (v > 0) G.bitrates[id] = Math.min(200, v); else delete G.bitrates[id]; }
  else if (k.startsWith('w:')) { const id = k.slice(2); if (v > 0) G.consumos[id] = Math.min(100, v); else delete G.consumos[id]; }
  pintarPanel(); guardarLuego(); });
const camaraElegida = () => { const o = [...sel].map(buscar).find(q => q && q.t === 'cam'); return o ? o.o : null; };

function sinSeleccion() {
  return `<div class="vacia"><b>Elegí algo en el plano para ver sus datos</b><span class="nota">O empezá poniendo una cámara: con la herramienta Cámara hacé clic donde va y arrastrá para apuntarla.</span>
    <div class="chips"><button class="btn sm pri" data-a="herr" data-v="cam">${ico('camara')}Poner una cámara</button><button class="btn sm" data-a="herr" data-v="pared">${ico('pared')}Dibujar paredes</button></div>
    <span class="nota">Con <kbd>${CTRL}</kbd> <kbd>Z</kbd> deshacés, con <kbd>Supr</kbd> borrás lo elegido y con <kbd>?</kbd> ves todos los atajos.</span></div>`; }
function multiple(s) { const c = {}; for (const o of s) c[o.t] = (c[o.t] || 0) + 1; const N = { cam: ['cámara', 'cámaras'], pared: ['pared', 'paredes'], obs: ['obstáculo', 'obstáculos'], per: ['persona', 'personas'], veh: ['vehículo', 'vehículos'], zona: ['zona', 'zonas'], rack: ['rack', 'racks'] };
  return `<div class="sec"><h3>${s.length} elementos elegidos</h3><p class="nota">${Object.entries(c).map(([t, n]) => `${n} ${N[t][n === 1 ? 0 : 1]}`).join(', ')}. Arrastralos juntos en el plano, o movelos con las flechas (con Mayús, de a un metro).</p>
    <div class="chips"><button class="btn sm" data-a="duplicar">${ico('duplicar')}Duplicar</button><button class="btn sm peligro" data-a="borrar">${ico('borrar')}Borrar</button></div></div>`; }

function formulario({ t, o }) {
  const acc = `<button class="btn-ico" data-a="duplicar" data-tip="Duplicar" data-tecla="Ctrl D" aria-label="Duplicar">${ico('duplicar')}</button><button class="btn-ico" data-a="borrar" data-tip="Borrar" data-tecla="Supr" aria-label="Borrar">${ico('borrar')}</button>`;
  if (t === 'cam') return formCamara(o, acc);
  if (t === 'zona') return formZona(o, acc);
  if (t === 'rack') return `<div class="sec"><div class="cab"><span class="chip" style="background:var(--ink2)"></span><input value="Rack o grabador" disabled aria-label="Rack"><button class="btn-ico" data-a="borrar" data-tip="Quitar" data-tecla="Supr" aria-label="Quitar">${ico('borrar')}</button></div></div>
    <div class="sec"><h3>Rack</h3><p class="nota">De acá salen los cables de las cámaras. El largo de cada uno se estima con un recorrido en L (como va por bandeja o caño), la subida a la cámara y 1,5 m de puntas, con 10 % de reserva: lo ves en la pestaña Grabación y, con una cámara elegida, en el plano.</p>
    <button class="btn sm" data-a="tab" data-v="grab">${ico('disco')}Ver la grabación y el cable</button></div>`;
  if (t === 'pared') return `<div class="sec"><div class="cab"><span class="chip" style="background:var(--ink2)"></span><input value="Pared" disabled aria-label="Pared">${acc}</div></div>
    <div class="sec"><h3>Medidas</h3>${campo('Largo', 'pared.largo', Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]), 'm')}${campo('Alto', 'pared.alto', o.alto, 'm')}${campo('Espesor', 'pared.grosor', o.grosor || .2, 'm', { paso: .01 })}
    <p class="nota">Una pared más baja que la cámara deja ver por encima a partir de cierta distancia; una más baja que lo que se mira (${n1(P.analisis, 2)} m) no tapa nada. Con la herramienta Pared seguís dibujando.</p></div>`;
  if (t === 'obs') return `<div class="sec"><div class="cab"><span class="chip" style="background:var(--muted)"></span><input data-k="obs.nombre" data-texto value="${esc(o.nombre || '')}" aria-label="Nombre">${acc}</div></div>
    <div class="sec"><h3>Obstáculo</h3>${selector('Tipo', 'obs.tipo', Object.entries(E.TIPOS_OBST).map(([k, v]) => [k, v.n]), o.tipo)}${campo('Ancho', 'obs.w', o.w, 'm')}${campo('Largo', 'obs.l', o.l, 'm')}${campo('Alto', 'obs.alto', o.alto, 'm')}${campo('Giro', 'obs.rot', o.rot || 0, '°', { paso: 1 })}
    <p class="nota">${esc(E.TIPOS_OBST[o.tipo]?.nota || 'Tapa la vista según su altura, igual que una pared.')} Con <kbd>R</kbd> gira de a 15°.</p></div>`;
  if (t === 'per') return `<div class="sec"><div class="cab"><span class="chip" style="background:var(--ink)"></span><input data-k="per.nombre" data-texto value="${esc(o.nombre)}" aria-label="Nombre">${acc}</div></div>
    <div class="sec"><h3>Persona</h3>${selector('Persona', 'per.modelo', E.PERSONAS.map(q => [q.id, `${q.n} · ${n1(q.alto, 2)} m`]), o.modelo)}
    <div class="f"><span>Postura</span><div class="seg llena" role="group" aria-label="Postura"><button data-a="pose" data-v="parado" aria-pressed="${o.pose !== 'camina'}">Parada</button><button data-a="pose" data-v="camina" aria-pressed="${o.pose === 'camina'}">Caminando</button></div></div>
    ${campo('Mira hacia', 'per.rumbo', o.rumbo || 0, '°', { paso: 1 })}<button class="btn sm" data-a="mirar">${ico('objetivo')}Que mire a la cámara${camaraElegida() ? '' : ' más cercana'}</button>
    <p class="nota">Las personas son modelos 3D reales (con esqueleto): en la vista de cada cámara se ve su cara con los píxeles que de verdad tiene la cámara.</p></div>`;
  if (t === 'veh') return `<div class="sec"><div class="cab"><span class="chip" style="background:${esc(o.color)}"></span><input data-k="veh.nombre" data-texto value="${esc(o.nombre)}" aria-label="Nombre">${acc}</div></div>
    <div class="sec"><h3>Vehículo</h3>${selector('Modelo', 'veh.modelo', E.VEHICULOS.map(q => [q.id, q.n]), o.modelo)}
    <div class="f"><span>Patente</span><div class="ctl"><label class="campo"><input data-k="veh.patente" data-texto value="${esc(o.patente)}" maxlength="8" aria-label="Patente"></label><button class="btn-ico" data-a="patente" data-tip="Otra patente inventada" aria-label="Otra patente">${ico('girar')}</button></div></div>
    <div class="f"><span>Color</span><div class="colores">${['#c8ccd2', '#f2f2ef', '#2b3440', '#8c1c22', '#3d4f63', '#1d1f22'].map(c => `<button data-a="color" data-v="${c}" style="background:${c}" aria-pressed="${o.color === c}" aria-label="Color ${c}"></button>`).join('')}</div></div>
    ${campo('Mira hacia', 'veh.rumbo', o.rumbo || 0, '°', { paso: 1 })}<button class="btn sm" data-a="mirar">${ico('objetivo')}De frente a la cámara${camaraElegida() ? '' : ' más cercana'}</button>
    <p class="nota">Patente uruguaya del Mercosur, inventada, de 40 × 13 cm como la real: en la vista de la cámara se lee o no según los píxeles.</p></div>`;
  return '';
}
const EST_ZONA = { cumple: ['Cumple', 'var(--ok)'], casi: ['Casi', 'var(--warn)'], no: ['No cumple', 'var(--crit)'] };
function resultadoZona(z) { const r = plano.zonas().get(z.id); if (!r) return '<p class="nota">Calculando…</p>';
  const [t, col] = EST_ZONA[r.estado], c = r.mejor && P.camaras.find(q => q.id === r.mejor.id), tot = r.total || 1;
  return `<div class="zres"><b class="pct" style="color:${col}">${n1(Math.floor(r.pct))} %</b><span><b style="color:${col}">${t}</b><small>${n1(Math.floor(r.pct))} % de la zona llega a ${DORI[z.nivel].n.toLowerCase()}${P.momento === 'noche' ? ', de noche' : ''}</small></span></div>
    <div class="barra-cob">${DORI.map((d, i) => `<i style="width:${r.niveles[i] / tot * 100}%;background:${d.c}"></i>`).join('')}</div>
    <p class="nota">${c ? `<span>La cubre mejor</span> <b>${esc(c.nombre)}</b> <span>(${n1(r.mejor.pct, 0)} %).</span> ` : `<span>${P.camaras.length ? 'Ninguna cámara llega a ese nivel acá.' : 'Todavía no hay cámaras.'}</span> `}<span>Cumple con el ${CUMPLE} % o más; «casi» desde el ${CASI} %.</span>${r.estado !== 'cumple' && P.camaras.length ? ' <span>Acercá una cámara, usá una lente más larga o bajá la cámara.</span>' : ''}</p>`; }
function formZona(z, acc) {
  const r = plano.zonas().get(z.id), col = r ? EST_ZONA[r.estado][1] : 'var(--muted)';
  return `<div class="sec"><div class="cab"><span class="chip" style="background:${col}"></span><input data-k="zona.nombre" data-texto value="${esc(z.nombre || '')}" aria-label="Nombre de la zona">${acc}</div></div>
    <div class="sec"><h3>Lo que se pide</h3><div class="niveles" role="group" aria-label="Nivel que se pide">${DORI.map((d, i) => `<button data-a="nivelZona" data-v="${i}" aria-pressed="${z.nivel === i}" data-tip="${esc(d.t)}"><i style="background:${d.c}"></i>${d.n}</button>`).join('')}</div>
      <div class="f"><span>A la altura de</span><div class="chips">${ALTURAS.map(([v, t]) => `<button class="chipb" data-a="altoZona" data-v="${v}" aria-pressed="${z.alto === v}">${t}</button>`).join('')}</div></div>
      <p class="nota">${esc(DORI[z.nivel].t)} Hacen falta ${n1(DORI[z.nivel].ppm)} píxeles por metro.</p></div>
    <div class="sec" id="zonaRes">${resultadoZona(z)}</div>
    <div class="sec" id="zonaSug">${htmlSugerencias(z)}</div>
    <div class="sec"><h3>Medidas</h3>${campo('Ancho', 'zona.w', z.w, 'm')}${campo('Largo', 'zona.l', z.l, 'm')}${campo('Giro', 'zona.rot', z.rot || 0, '°', { paso: 1 })}${campo('Altura', 'zona.alto', z.alto, 'm')}
      <p class="nota">Arrastrá las esquinas en el plano para cambiar el tamaño. Con <kbd>R</kbd> gira de a 15°.</p></div>`;
}
/* ---------- sugerir una cámara para la zona (sugerir.js): se ve punteada en el plano y se pone con un clic ---------- */
let sugeridas = [], sugZona = null, sugEstado = '', sugCorte = 0;
function htmlSugerencias(z) {
  const L = sugZona === z.id ? sugeridas : [], tit = `<h3>Que Ondi la ubique</h3>`;
  if (sugZona === z.id && sugEstado) return tit + `<div class="progreso"><i><b style="width:${sugEstado}"></b></i><span>Probando lugares, alturas y lentes…</span></div>`;
  if (!L.length) return tit + `<p class="nota">Prueba cientos de lugares${P.paredes.length ? ' pegados a las paredes' : ''}, alturas y lentes del catálogo, con las mismas cuentas de la pantalla, y te propone la cámara más simple que cumple.</p><button class="btn sm pri" data-a="sugerir">${ico('sugerir')}Sugerir una cámara para esta zona</button>${sugZona === z.id && sugEstado === '' && sugeridas.vacio ? '<p class="aviso-c">No encontró un lugar desde donde una sola cámara llegue. Probá con una zona más chica, un nivel menos exigente o marcá las paredes donde se puede colgar.</p>' : ''}`;
  return tit + `<div class="lista">${L.map((q, i) => `<div class="sug"><button class="item" data-a="verSug" data-v="${i}" aria-pressed="${i === 0}"><span class="chip" style="background:${q.pct >= CUMPLE ? 'var(--ok)' : q.pct >= CASI ? 'var(--warn)' : 'var(--crit)'}"></span><span><b>${esc(MARCAS[q.M.marca] + ' ' + q.M.modelo)}</b><small>${n1(q.cam.f, 1)} mm · a ${n1(q.cam.alto, 2)} m · ${n1(q.d, 1)} m de la zona · inclinada ${n1(q.cam.incl, 1)}°</small></span><span class="tag" style="background:${q.pct >= CUMPLE ? 'var(--ok)' : 'var(--warn)'}">${n1(Math.floor(q.pct))} %</span></button><button class="btn sm" data-a="ponerSug" data-v="${i}">Ponerla</button></div>`).join('')}</div>
    <p class="nota">La punteada en el plano es la que elegiste en la lista. Al ponerla queda como cualquier otra: la podés mover o cambiar.</p><button class="lnk" data-a="sugerir">Buscar de nuevo</button>`;
}
async function sugerirZona(z) {
  const yo = ++sugCorte; sugZona = z.id; sugeridas = []; sugEstado = '0%'; plano.fantasma = null; const el = () => pc.querySelector('#zonaSug'); if (el()) el().innerHTML = htmlSugerencias(z);
  try { const S = await import('./sugerir.js?v=7'); const r = await S.sugerir(P, z, { cortar: () => yo !== sugCorte, progreso: (k, n) => { sugEstado = Math.round(k / n * 100) + '%'; const b = el() && el().querySelector('.progreso b'); if (b) b.style.width = sugEstado; } });
    if (yo !== sugCorte) return; sugeridas = r.lista; sugEstado = ''; if (!sugeridas.length) sugeridas.vacio = true;
    if (sugeridas.length) { plano.fantasma = Object.assign({}, sugeridas[0].cam, { nombre: 'Sugerida', color: '#0B5FFF' }); sonar('listo'); } else sonar('no');
  } catch (e) { console.error(e); sugEstado = ''; avisar('No se pudo buscar: ' + (e.message || e), 4000); }
  const s0 = [...sel].map(buscar).filter(Boolean); if (s0.length === 1 && s0[0].o.id === z.id && el()) el().innerHTML = htmlSugerencias(z); }
function ponerSugerida(i) { const q = sugeridas[i]; if (!q) return; H.marcar(); const c = E.camaraNueva(P, q.cam.x, q.cam.y); Object.assign(c, { alto: q.cam.alto, rumbo: q.cam.rumbo, incl: q.cam.incl, modelo: q.cam.modelo, f: q.cam.f, gen: null });
  const z = P.zonas.find(x => x.id === sugZona); if (z && z.nombre) c.nombre += ' · ' + z.nombre; P.camaras.push(c); plano.fantasma = null; sugeridas = []; sugZona = null;
  sel = new Set([c.id]); tab = 'prop'; plano.invalidar(c.id); pintarTodo(); guardarLuego(); sonar('equipo'); avisar(`${c.nombre} puesta: ${MARCAS[q.M.marca]} ${q.M.modelo}, ${n1(q.cam.f, 1)} mm.`); }

/* ---------- guardar una cámara armada a mano como modelo propio ---------- */
function dlgModeloPropio(c) {
  const g = Object.assign({}, GENERICA, c.gen), dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog"><div class="dc"><h2>Guardar como modelo propio</h2><button class="btn-ico" value="no" aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="dcu"><p class="nota">Queda en «Mis modelos», como uno más del catálogo, en este navegador o en el programa. Los proyectos que lo usan lo llevan adentro.</p>
    <label class="f col"><span>Modelo (como figura en la hoja)</span><label class="campo grande"><input id="mMod" maxlength="60" placeholder="Por ejemplo: IPC-HFW2849S-S-IL" aria-label="Modelo"></label></label>
    <div class="dos"><label class="f col"><span>Marca o descripción</span><label class="campo grande"><input id="mNom" maxlength="80" value="${esc(g.W * g.H >= 7e6 ? 'Bala 8 MP' : g.W * g.H >= 3.6e6 ? 'Bala 4 MP' : 'Bala 2 MP')}" aria-label="Descripción"></label></label>
      <label class="f col"><span>Forma</span><select class="sel" id="mForma" aria-label="Forma">${Object.entries(FORMAS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label></div>
    <label class="f col"><span>Consumo máximo por PoE (si lo sabés)</span><label class="campo grande"><input id="mW" inputmode="decimal" placeholder="W" aria-label="Consumo"><small>W</small></label></label>
    <p class="nota">${g.W} × ${g.H} · sensor ${esc(g.sensor)} · ${n1(g.f, 1)} mm${g.h ? ` · ${n1(g.h, 1)}° de ancho` : ''} · ${g.luz === 'blanca' ? 'luz blanca' : 'infrarrojo'} ${n1(g.ir, 0)} m</p></div>
    <div class="dpie"><button class="btn" value="no">Cancelar</button><button class="btn pri" value="si">Guardar el modelo</button></div></form>`;
  dlg.showModal(); setTimeout(() => $('#mMod').focus(), 30); dlg.onclick = null; dlg.onkeydown = null;
  dlg.onclose = () => { dlg.onclose = null; if (dlg.returnValue !== 'si') return; const mod = $('#mMod').value.trim() || 'Mi modelo';
    const M = sumarPropio({ id: E.nid('mio-'), modelo: mod, nombre: $('#mNom').value.trim() || 'Modelo propio', forma: $('#mForma').value, W: g.W, H: g.H, sensor: g.sensor, ir: g.ir, luz: g.luz, w: num($('#mW').value) || undefined, lentes: [{ f: g.f, h: g.h }] });
    if (!M) { avisar('No se pudo guardar el modelo: revisá la focal y la resolución.'); return; }
    H.marcar(); c.gen = null; c.modelo = M.id; c.f = M.lentes[0].f; plano.invalidar(c.id); pintarTodo(); guardarLuego(); sonar('listo'); avisar(`«${M.modelo}» guardado en Mis modelos.`); };
}

function formCamara(c, acc) {
  const d = E.datosCam(c), M = d.M, gen = !!c.gen, marca = gen ? 'gen' : M.marca;
  const marcas = Object.entries(MARCAS).filter(([k]) => k === 'gen' || k === marca || todosModelos().some(q => q.marca === k));
  const modelos = todosModelos().filter(q => q.marca === marca).map(q => [q.id, `${q.modelo} · ${q.nombre}`]);
  let lente;
  if (gen) { const g = Object.assign({}, GENERICA, c.gen), ri = RESOLUCIONES.findIndex(r => r[0] === g.W && r[1] === g.H);
    lente = `${selector('Resolución', 'cam.g_res', RESOLUCIONES.map((r, i) => [i, r[2]]), ri < 0 ? 2 : ri)}${selector('Sensor', 'cam.g_sensor', FORMATOS.map(f => [f[0], f[0] + ' (' + n1(f[1], 2) + ' mm de diagonal)']), g.sensor)}
      ${campo('Focal', 'cam.g_f', g.f, 'mm', { paso: .1 })}${campo('Ángulo (hoja)', 'cam.g_h', g.h ?? '', '°', { paso: .5 })}
      ${selector('Luz de noche', 'cam.g_luz', [['ir', 'Infrarrojo (blanco y negro)'], ['blanca', 'Luz blanca (color)']], g.luz)}${campo('Alcance', 'cam.g_ir', g.ir, 'm', { paso: 1 })}
      <p class="nota">Sin el ángulo de la hoja, se calcula con el ancho del sensor y la focal, como una lente sin deformación. Si lo sabés, ponelo: las gran angular deforman y abren más.</p>
      <button class="btn sm" data-a="guardarMio">${ico('mas')}Guardar como modelo propio</button>`; }
  else if (M.vari) { const a = M.lentes[0].f, b = M.lentes[M.lentes.length - 1].f;
    lente = `<div class="f"><span class="arr" data-scrub="cam.f" data-paso="0.05">Focal</span><div class="ctl">${rango('cam.f', c.f, a, b, 0.1, 'Focal')}<label class="campo corto"><input data-k="cam.f" inputmode="decimal" value="${fmtK('cam.f', c.f)}" aria-label="Focal"><small>mm</small></label></div></div>`; }
  else lente = selector('Lente', 'cam.f', M.lentes.map(q => [q.f, q.f ? `${n1(q.f, 1)} mm · ${n1(q.h, 1)}° de ancho` : `Fija · ${n1(q.h, 1)}° de ancho`]), c.f);
  const ficha = gen ? '' : [`${M.W} × ${M.H}`, M.sensor, `${M.luz === 'blanca' ? 'luz blanca' : 'infrarrojo'} ${n1(M.ir, 0)} m`, M.wdr ? `WDR ${typeof M.wdr === 'number' ? M.wdr + ' dB' : M.wdr}` : '', M.w ? `${n1(M.w, 1)} W` : '', M.ip || ''].filter(Boolean);
  return `<div class="sec"><div class="cab"><span class="chip" style="background:${esc(c.color)}"></span><input data-k="cam.nombre" data-texto value="${esc(c.nombre)}" aria-label="Nombre de la cámara">${acc}</div></div>
    <div class="sec" id="secVista">${vista.html()}</div>
    <div class="sec"><h3>Cámara</h3>${selector('Marca', 'cam.marca', marcas, marca)}${gen ? '' : selector('Modelo', 'cam.modelo', modelos, c.modelo)}
      ${gen ? '' : `<div class="ficha"><b>${esc(M.nombre)}</b><span>${ficha.map(t => `<span class="etq">${esc(t)}</span>`).join('')}</span></div>`}${lente}
      ${gen ? '' : M.propio ? `<div class="fuente">${ico('info')}<span>Modelo propio, armado a mano. <button class="lnk" data-a="quitarMio">Quitar de mis modelos</button></span></div>` : `<div class="fuente">${ico('archivo')}<span>Datos de <a href="${esc(M.fuente)}" target="_blank" rel="noopener">${esc(M.hoja)}</a>${M.nota ? ' · ' + esc(M.nota) : ''}</span></div>`}</div>
    <div class="sec"><h3>Montaje</h3>${campo('Altura', 'cam.alto', c.alto, 'm')}${campo('Rumbo', 'cam.rumbo', c.rumbo, '°', { paso: 1 })}
      <div class="f"><span class="arr" data-scrub="cam.incl" data-paso="0.25">Inclinación</span><div class="ctl">${rango('cam.incl', c.incl, 0, 90, 0.5, 'Inclinación')}<label class="campo corto"><input data-k="cam.incl" inputmode="decimal" value="${fmtK('cam.incl', c.incl)}" aria-label="Inclinación"><small>°</small></label></div></div>
      <div id="perfil">${perfilCam(c)}</div>
      <div class="f"><span>Color</span><div class="colores">${E.COLORES.map(q => `<button data-a="color" data-v="${q}" style="background:${q}" aria-pressed="${c.color === q}" aria-label="Color ${q}"></button>`).join('')}</div></div>
      <p class="nota">En el plano o en el dibujo de costado, arrastrá para apuntarla; en el dibujo, la cámara sube y baja. Con Mayús, en el plano, solo el rumbo.</p></div>
    <div class="sec"><h3>Lo que ve</h3><div id="calc">${calculos(c)}</div></div>`;
}
// la cámara de costado, con lo que conviene saber de la altura y la inclinación
const oscuro = () => getComputedStyle(R).getPropertyValue('--papel').trim().toLowerCase() !== '#ffffff';
function partesPerfil(c) {
  const d = E.datosCam(c), L = E.lenteDe(c), h = P.analisis, R2 = resumenCam(L, c, h, d.ir), { svg } = perfil(c, L, R2, h, { oscuro: oscuro() }), rI = R2.dori[0].r, ini = R2.ciego || 0, av = [];
  if (h >= 1.2 && rI > ini) { const ang = anguloCara(c.alto, h, (ini + rI) / 2); if (ang > 30) av.push(`Ve las caras desde muy arriba (${n1(ang, 0)}° hacia abajo donde identifica): bajá la cámara o alejala de la puerta.`); }
  if (h >= 1.2 && rI <= ini + 0.05) av.push('A esta altura y con esta inclinación no identifica en ningún punto: bajala, inclinala menos o usá una lente más larga.');
  if ((c.incl || 0) < L.vfov / 2 && c.alto - h > 0.3) av.push('El borde de arriba de la imagen mira sobre el horizonte: el cielo o las luces encandilan la exposición.');
  return { svg, avisos: av.map(t => `<p class="aviso-c">${esc(t)}</p>`).join('') };
}
function perfilCam(c) { const q = partesPerfil(c); return `<div class="perfil" role="group" aria-label="La cámara vista de costado">${q.svg}</div><div class="perfil-av">${q.avisos}</div>`; }
function refrescarPerfil(c) { const a = pc.querySelector('#perfil .perfil'), b = pc.querySelector('#perfil .perfil-av'); if (!a) return; const q = partesPerfil(c); a.innerHTML = q.svg; b.innerHTML = q.avisos; }
// arrastrar en el dibujo de costado: sobre la cámara, la altura; en el resto, para dónde mira
pc.addEventListener('pointerdown', e => { const box = e.target.closest('.perfil'); if (!box || e.button) return; const c = camaraElegida(); if (!c) return; e.preventDefault();
  const sv = box.querySelector('svg'), k = +sv.dataset.k, x0 = +sv.dataset.x0, y0 = +sv.dataset.y0, alto = !!e.target.closest('[data-perfil-cam]');
  box.setPointerCapture(e.pointerId); H.abrir();
  const mov = ev => { const s1 = box.querySelector('svg'), r = s1.getBoundingClientRect(), s = r.width / s1.viewBox.baseVal.width, x = (ev.clientX - r.left) / s, y = (ev.clientY - r.top) / s;   // el dibujo se rehace al arrastrar: se mide el de ahora
    if (alto) c.alto = Math.max(0.5, Math.min(40, Math.round((y0 - y) / k * 20) / 20));
    else { const yc = y0 - c.alto * k, a = Math.atan2(y - yc, Math.max(1, x - x0)) / RAD; c.incl = Math.max(0, Math.min(90, Math.round(a * 2) / 2)); }
    plano.invalidar(c.id); plano.pedir(); refrescarPanel(); vista.pedir(true); };
  const fin = () => { box.removeEventListener('pointermove', mov); box.removeEventListener('pointerup', fin); box.removeEventListener('pointercancel', fin); H.cerrar(); pintarTodo(); guardarLuego(); recordar(); };
  mov(e); box.addEventListener('pointermove', mov); box.addEventListener('pointerup', fin); box.addEventListener('pointercancel', fin); });
function calculos(c) {
  const d = E.datosCam(c), L = E.lenteDe(c), M = d.M, h = P.analisis, R2 = resumenCam(L, c, h, d.ir), noche = P.momento === 'noche';
  const fuente = { dori: 'tabla DORI del fabricante', focal: 'focal ÷ tamaño del píxel', angulo: 'ángulo de la hoja, sin deformación (conservador)' }[d.D.fuente];
  const dori = M.lentes && (M.lentes.find(q => q.f === c.f) || {}).dori;
  return `<div class="dori" role="table" aria-label="Distancias DORI"><div class="cab2" role="row"><span></span><span>Nivel</span><b>Línea recta</b><small>Desde el pie</small></div>
      ${R2.dori.map((q, i) => `<div role="row"><i style="background:${q.c}"></i><span>${q.n} <span class="nota">· ${n1(q.ppm)} px/m</span></span><b>${m(q.s)}</b><small>${q.r > 0 ? m(q.r) : 'no llega'}</small></div>`).join('')}</div>
    <p class="nota">«Línea recta» es la distancia de la cámara a lo que se mira; «desde el pie», medida en el piso hasta un punto a ${n1(h, 2)} m de altura.${dori ? ` La hoja dice ${dori.map((v, i) => ['D', 'O', 'R', 'I'][i] + ' ' + n1(v)).join(' · ')} m.` : ''}</p>
    <div class="dato">
      <span>Ángulo horizontal × vertical</span><b>${n1(L.hfov, 1)}° × ${n1(L.vfov, 1)}°</b>
      <span>Resolución</span><b>${M.W} × ${M.H}</b>
      <span>Densidad en el centro</span><b>${n1(L.fc, 0)} px/m a 1 m</b>
      <span>Píxeles por metro a 5 · 10 · 20 · 40 m</span><b>${[5, 10, 20, 40].map(s => n1(L.fc / s, 0)).join(' · ')}</b>
      <span>Zona ciega (a ${n1(h, 2)} m)</span><b>${R2.ciego > 0.05 ? 'hasta ' + m(R2.ciego) : 'no tiene'}</b>
      <span>El centro de la imagen</span><b>${isFinite(R2.mira) ? 'a ' + m(R2.mira) + ' del pie' : 'mira al horizonte'}</b>
      <span>${d.luz === 'blanca' ? 'Luz blanca' : 'Infrarrojo'} de noche</span><b>${n1(d.ir, 0)} m${noche && R2.luz != null ? ' · ' + m(R2.luz) + ' del pie' : ''}</b>
      <span>Ancho de la escena a ${m(R2.dori[1].s, 1)}</span><b>${m(2 * R2.dori[1].s * Math.tan(L.hfov / 2 * RAD), 1)}</b>
    </div>
    <p class="nota">Densidad: ${fuente}. Lente ${L.k > 0.85 ? 'casi sin deformación' : L.k > 0.2 ? 'gran angular con algo de deformación' : 'gran angular que deforma en los bordes'}${M.nota && d.D.fuente !== 'dori' ? '' : ''}.</p>`;
}
function panelCamaras() {
  const r = resumenArea, tot = r ? r.total : 0, filas = P.camaras.map(c => { const L = E.lenteDe(c), d = E.datosCam(c), s = L.fc / DORI[0].ppm; return `<button class="item" data-a="elegir" data-id="${c.id}" aria-current="${sel.has(c.id)}"><span class="chip" style="background:${esc(c.color)}"></span><span><b>${esc(c.nombre)}</b><small>${esc(d.M.marca === 'gen' ? 'Genérica' : MARCAS[d.M.marca] + ' ' + d.M.modelo)} · ${c.f ? n1(c.f, 1) + ' mm · ' : ''}${n1(c.alto, 2)} m</small></span><span class="tag" style="background:${DORI[0].c}" title="Identifica hasta">${m(s, 1)}</span></button>`; }).join('');
  return `<div class="sec"><h3>Cobertura del plano <span class="nota" style="text-transform:none;letter-spacing:0;font-weight:500">a ${n1(P.analisis, 2)} m de altura</span></h3>
    ${r && tot ? `<div class="barra-cob">${DORI.map((d, i) => `<i style="width:${r.niveles[i] / tot * 100}%;background:${d.c}"></i>`).join('')}</div>
    <div class="dori">${DORI.map((d, i) => `<div><i style="background:${d.c}"></i><span>${d.n}</span><b>${n1(r.niveles[i] / tot * 100, 1)} %</b><small>${n1(r.niveles[i], 0)} m²</small></div>`).join('')}<div><i style="background:var(--sunken);box-shadow:inset 0 0 0 1px var(--line2)"></i><span>Sin ver</span><b>${n1(r.nada / tot * 100, 1)} %</b><small>${n1(r.nada, 0)} m²</small></div></div>
    <p class="nota">Se cuenta el mejor nivel en cada punto del plano (${n1(tot, 0)} m² libres, sin lo que ocupan los obstáculos)${P.momento === 'noche' ? ', de noche: solo hasta donde llega la luz de cada cámara' : ''}.</p>` : '<p class="nota">Calculando…</p>'}</div>
    <div class="sec"><h3>Zonas pedidas <button class="btn-ico" data-a="herr" data-v="zona" data-tip="Marcar una zona a cubrir" data-tecla="Z" aria-label="Marcar una zona">${ico('mas')}</button></h3>${P.zonas.length ? `<div class="lista">${P.zonas.map(z => { const q = plano.zonas().get(z.id), e = q ? EST_ZONA[q.estado] : ['…', 'var(--muted)'];
      return `<button class="item" data-a="elegir" data-id="${z.id}" aria-current="${sel.has(z.id)}"><span class="chip" style="background:${DORI[z.nivel].c}"></span><span><b>${esc(z.nombre || 'Zona')}</b><small>${DORI[z.nivel].n} · a ${n1(z.alto, 2)} m</small></span><span class="tag" style="background:${e[1]}">${q ? n1(Math.floor(q.pct)) + ' %' : '…'}</span></button>`; }).join('')}</div>`
      : '<p class="nota">Marcá dónde el cliente pide algo (la puerta para ver caras, la caja, el portón para leer patentes) y Ondi te dice si se cumple y cuánto.</p>'}</div>
    <div class="sec"><h3>Cámaras <span class="h3-acc">${P.camaras.length ? `<button class="btn-ico" data-a="mosaico" data-tip="Todas juntas, como en el grabador" data-tecla="Mayús M" aria-label="Mosaico">${ico('mosaico')}</button>` : ''}<button class="btn-ico" data-a="herr" data-v="cam" data-tip="Poner otra cámara" data-tecla="C" aria-label="Poner otra cámara">${ico('mas')}</button></span></h3>${P.camaras.length ? `<div class="lista">${filas}</div>` : '<p class="nota">Todavía no hay cámaras. Con la herramienta Cámara (C) hacé clic en el plano.</p>'}</div>`; }
function datosGrab() { return calcGrab(P.camaras.map(c => { const d = E.datosCam(c); return { id: c.id, nombre: c.nombre, modelo: c.gen ? 'gen' : c.modelo, W: d.M.W, H: d.M.H, M: c.gen ? null : d.M, x: c.x, y: c.y, alto: c.alto }; }), P.grab, P.rack); }
function panelGrab() {
  const G = P.grab, R = datosGrab(), seg = (a, ops, v) => `<div class="seg llena" role="group">${ops.map(([k, t, tip]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${v === k}"${tip ? ` data-tip="${esc(tip)}"` : ''}>${t}</button>`).join('')}</div>`;
  const campoG = (et, k, v, u, ph) => `<div class="f"><span>${esc(et)}</span><div class="ctl"><label class="campo"><input data-g="${k}" inputmode="decimal" value="${v == null ? '' : esc(String(v).replace('.', ','))}"${ph ? ` placeholder="${esc(ph)}"` : ''} aria-label="${esc(et)}"><small>${u}</small></label></div></div>`;
  const est = '<span class="est" data-tip="Estimado: poné el de la hoja de datos">estimado</span>';
  const porModelo = new Map(); for (const c of P.camaras) { const k = c.gen ? 'gen' : c.modelo; if (!porModelo.has(k)) porModelo.set(k, { n: 0, M: c.gen ? null : E.datosCam(c).M }); porModelo.get(k).n++; }
  const kpi = (t, v, sub, aviso) => `<div class="kpi${aviso ? ' aviso' : ''}"><small>${t}</small><b>${v}</b><span>${sub}</span></div>`;
  return `<div class="sec"><h3>Cómo graba</h3>${campoG('Se guarda', 'dias', G.dias, 'días')}
      <div class="f"><span>Códec</span>${seg('codec', [['h264', 'H.264'], ['h265', 'H.265'], ['h265p', 'H.265+', 'Códecs inteligentes: H.265+, Smart H.265, U-Code']], G.codec)}</div>
      <div class="f col"><span>Graba</span>${seg('modo', [['continua', 'Todo el día'], ['evento', 'Solo con movimiento']], G.modo)}</div>
      ${G.modo === 'evento' ? campoG('Horas por día', 'horasMov', G.horasMov, 'h') : ''}
      <div class="f"><span>Cuadros (fps)</span><select class="sel" data-g="fps" aria-label="Cuadros por segundo">${[6, 8, 10, 12, 15, 20, 25, 30].map(v => `<option${v === G.fps ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="f"><span>Movimiento</span>${seg('mov', Object.entries(MOVIMIENTO).map(([k, v]) => [k, v.n, v.t]), G.movimiento)}</div></div>
    <div class="sec"><h3>Resultado</h3>${P.camaras.length ? `<div class="kpis">
      ${kpi('Espacio', n1(R.necesario, R.necesario < 10 ? 2 : 1) + ' TB', `${G.dias} días · con 10 % de margen`)}
      ${kpi('Discos', R.disco ? `${R.disco.n} × ${R.disco.tb} TB` : '—', R.disco && R.disco.falta ? 'no alcanza: menos días u otro grabador' : `grabador de ${R.bahias} ${R.bahias === 1 ? 'bahía' : 'bahías'} o más`, R.disco && R.disco.falta)}
      ${kpi('Grabador', `${R.canales} canales`, `${n1(R.mbps, 1)} Mbps de entrada`)}
      ${kpi('PoE', n1(R.w, 1) + ' W', `switch de ${R.puertos} puertos, ${Math.ceil(R.presupuesto)} W o más${R.at ? ' (PoE+)' : ''}`)}
      ${R.cable != null ? kpi('Cable', `${R.cable} m`, `${R.cajas} ${R.cajas === 1 ? 'caja' : 'cajas'} de 305 m · estimado`, R.largos) : `<div class="kpi"><small>Cable</small><button class="btn sm" data-a="herr" data-v="rack">${ico('rack')}Marcar el rack</button><span>para estimar los metros</span></div>`}</div>
      ${R.largos ? `<p class="aviso-c">${R.largos} ${R.largos === 1 ? 'cámara queda' : 'cámaras quedan'} a más de ${MAX_TRAMO} m de cable del rack: hace falta un switch en el camino o fibra.</p>` : ''}
      ${R.estimadoBitrate || R.estimadoW ? `<p class="nota">${R.estimadoBitrate && R.estimadoW ? 'El bitrate y el consumo son <b>estimados</b>' : R.estimadoBitrate ? 'El bitrate es <b>estimado</b>' : 'El consumo es <b>estimado</b>'}: si sabés el de la cámara o el de la hoja de datos, escribilo abajo. Si el switch reserva por clase, contá 15,4 W por puerto (${n1(R.porClase, 1)} W).</p>` : ''}`
      : '<p class="nota">Poné cámaras en el plano y acá sale cuánto disco, qué grabador y qué switch hacen falta.</p>'}</div>
    ${P.camaras.length ? `<div class="sec"><h3>Por cámara</h3><div class="tabla-g" role="table"><div class="tg-c" role="row"><span>Cámara</span><span>Mbps</span><span>TB</span><span>Cable</span></div>
      ${R.filas.map((f, i) => { const c = P.camaras[i]; return `<div role="row"><span class="tg-n" title="${esc(f.nombre)}"><i style="background:${esc(c.color)}"></i>${esc(f.nombre)}</span><label class="campo mini"><input data-g="br:${c.id}" inputmode="decimal" value="${f.estimado ? '' : String(f.mbps).replace('.', ',')}" placeholder="${n1(f.mbpsEst, 1)}" aria-label="Mbps de ${esc(f.nombre)}"></label><span class="num">${n1(f.tb, 2)}</span><span class="num${f.largo ? ' mal' : ''}">${f.cable ? f.cable.total + ' m' : '—'}</span></div>`; }).join('')}</div>
      <p class="nota">Mbps en gris: estimado con la resolución, los cuadros, el movimiento y el códec. Si conocés el de la cámara (en su página, «Bitrate»), escribilo.</p></div>
    <div class="sec"><h3>Consumo por modelo</h3><div class="tabla-g w" role="table">${[...porModelo.entries()].map(([k, q]) => { const w = G.consumos[k];
      const hoja = q.M && q.M.w > 0; return `<div role="row"><span class="tg-n" title="${esc(k === 'gen' ? 'Genérica' : MARCAS[q.M.marca] + ' ' + q.M.modelo)} × ${q.n}">${esc(k === 'gen' ? 'Genérica' : q.M.modelo)} <small>× ${q.n}</small></span><label class="campo mini"><input data-g="w:${k}" inputmode="decimal" value="${w > 0 ? String(w).replace('.', ',') : ''}" placeholder="${n1(hoja ? q.M.w : consumoEstimado(q.M), 1)}" aria-label="Consumo de ${esc(k)}"><small>W</small></label>${w > 0 ? '<span class="ok-h">a mano</span>' : hoja ? '<span class="ok-h">de la hoja</span>' : est}</div>`; }).join('')}</div>
      <p class="nota">El consumo máximo está en la hoja de datos (renglón «Power» o «Consumo»): el de PoE. Lo que escribas vale para todas las cámaras de ese modelo.</p></div>` : ''}
    ${P.camaras.length ? htmlMateriales(R) : ''}
    <div class="sec"><p class="nota">Bitrate estimado: regla de Kush (ancho × alto × cuadros × movimiento × 0,07 bits) para H.264; H.265 la mitad; H.265+ el 60 % de H.265. Espacio en TB decimales, como se venden los discos. <button class="lnk" data-a="ayuda">Cómo se calcula</button></p></div>`;
}
/* ---------- lista de materiales: lo que sale del diseño, más lo que se agrega a mano; se baja como planilla ---------- */
const nombreModelo = id => { if (id === 'gen') return 'Cámara genérica (datos a mano)'; const M = modelo(id); return !M ? id : M.propio ? `${M.modelo} (modelo propio)` : `${MARCAS[M.marca]} ${M.modelo}`; };
function listaMateriales(R0) { const R1 = R0 || datosGrab(); return materiales(P.camaras.map(c => ({ modelo: c.gen ? 'gen' : c.modelo, nota: c.gen ? 'Cámara IP' : `Cámara IP · ${E.datosCam(c).M.nombre}` })), R1, nombreModelo, P.bom.extra, P.bom.ocultos); }
function htmlMateriales(R0) {
  const L = listaMateriales(R0), grupos = [...new Set(L.map(r => r.grupo))], ocultos = P.bom.ocultos.length;
  const fila = r => r.extra ? `<div class="bom-f extra" role="row"><label class="campo"><input data-bom="${r.k.slice(6)}:item" value="${esc(r.item)}" placeholder="Qué es (poste, caño, UPS…)" aria-label="Ítem"></label><label class="campo mini"><input data-bom="${r.k.slice(6)}:cant" inputmode="decimal" value="${esc(String(r.cant).replace('.', ','))}" aria-label="Cantidad"></label><button class="btn-ico" data-a="bomQuitar" data-v="${r.k}" data-tip="Sacar este renglón" aria-label="Sacar">${ico('cerrar')}</button></div>`
    : `<div class="bom-f" role="row"><span class="bom-i"><b>${esc(r.item)}</b><small>${esc(r.nota)}</small></span><span class="bom-c num">${typeof r.cant === 'number' ? n1(r.cant, 1) : esc(r.cant)} <small>${esc(r.u)}</small></span><button class="btn-ico" data-a="bomQuitar" data-v="${r.k}" data-tip="No va en este trabajo" aria-label="Sacar de la lista">${ico('cerrar')}</button></div>`;
  return `<div class="sec" id="secBom"><h3>Lista de materiales <span class="nota" style="text-transform:none;letter-spacing:0;font-weight:500">sin precios</span></h3>
    ${grupos.map(g => `<div class="bom-g">${esc(g)}</div><div class="bom" role="table">${L.filter(r => r.grupo === g).map(fila).join('')}</div>`).join('')}
    <div class="chips"><button class="btn sm" data-a="bomSumar">${ico('mas')}Agregar un renglón</button><button class="btn sm" data-a="bomCSV">${ico('planilla')}Bajar la planilla</button>${ocultos ? `<button class="lnk" data-a="bomVolver">Volver a poner ${ocultos === 1 ? 'el renglón sacado' : `los ${ocultos} renglones sacados`}</button>` : ''}</div>
    <p class="nota">La planilla (CSV) abre en Excel, Numbers o Google Sheets. La misma lista va en el informe para el cliente.</p></div>`;
}
pc.addEventListener('change', e => { const k = e.target.dataset.bom; if (!k) return; const [i, campo] = k.split(':'), x = P.bom.extra[+i]; if (!x) return; H.marcar();
  if (campo === 'cant') { const v = num(e.target.value); x.cant = v != null && v >= 0 ? v : 1; } else x[campo] = e.target.value.trim().slice(0, 120); guardarLuego(); });
function bajarPlanilla() { const u = URL.createObjectURL(new Blob([csvMateriales(listaMateriales())], { type: 'text/csv;charset=utf-8' })); bajarArchivo(u, E.nombreArchivo(P.nombre) + '-materiales.csv'); setTimeout(() => URL.revokeObjectURL(u), 4000); sonar('listo'); avisar('Planilla de materiales bajada (CSV).'); }

function panelPlano() {
  const f = P.plano.fondo, pl = P.plano;
  return `<div class="sec"><h3>Plano</h3>${f ? `<div class="dato"><span>Medidas (salen de la escala)</span><b>${m(pl.ancho, 1)} × ${m(pl.alto, 1)}</b></div>` : campo('Ancho', 'plano.ancho', pl.ancho, 'm', { paso: .5 }) + campo('Largo', 'plano.alto', pl.alto, 'm', { paso: .5 })}
    ${f ? `<div class="f"><span>Imagen</span><div class="ctl"><button class="btn sm" data-a="subirPlano">${ico('imagen')}Cambiar</button><button class="btn sm fant" data-a="quitarPlano">Quitar</button></div></div>
      <div class="f"><span>Escala</span><div class="ctl"><span class="nota num">1 m = ${n1(f.ppm, 1)} px</span><button class="btn sm" data-a="escala" style="margin-left:auto">${ico('escala')}Marcar</button></div></div>
      <div class="f"><span>Opacidad</span><div class="ctl">${rango('fondo.opac', f.opac ?? .85, 0.1, 1, 0.05, 'Opacidad')}</div></div>
      <div class="f"><span>Color</span><div class="seg llena"><button data-a="colorPlano" data-v="original" aria-pressed="${!f.gris && !f.negativo}">Original</button><button data-a="colorPlano" data-v="gris" aria-pressed="${!!f.gris && !f.negativo}">Gris</button><button data-a="colorPlano" data-v="negativo" aria-pressed="${!!f.negativo}" title="Para ver un plano de líneas en modo oscuro">Negativo</button></div></div>`
      : `<button class="btn sm" data-a="subirPlano">${ico('subir')}Subir el plano (imagen o PDF)</button><p class="nota">También podés arrastrar la imagen o el PDF arriba del plano. Después marcás la escala sobre algo que sepas cuánto mide.</p>`}</div>
    <div class="sec"><h3>Lo que se mira</h3><div class="chips">${[[1.6, 'Caras · 1,6 m'], [0.5, 'Patentes · 0,5 m'], [0, 'Piso']].map(([v, t]) => `<button class="chipb" data-a="analisis" data-v="${v}" aria-pressed="${P.analisis === v}">${t}</button>`).join('')}</div>
      ${campo('Altura', 'P.analisis', P.analisis, 'm')}<p class="nota">La cobertura, la zona ciega y las paredes que tapan se calculan a esta altura.</p></div>
    <div class="sec"><h3>Lugar</h3><div class="seg llena"><button data-a="lugar" data-v="exterior" aria-pressed="${pl.lugar !== 'interior'}">Al aire libre</button><button data-a="lugar" data-v="interior" aria-pressed="${pl.lugar === 'interior'}">Bajo techo</button></div>
      ${selector('Piso', 'plano.piso', Object.entries(E.PISOS), pl.piso)}<p class="nota">Cambia la luz y el piso de la vista 3D de cada cámara.</p></div>
    <div class="sec"><h3>Ver en el plano</h3><div class="chips">${[['cobertura', 'Cobertura'], ['zonas', 'Zonas pedidas'], ['ciegos', 'Zonas ciegas de todas'], ['nombres', 'Nombres'], ['grilla', 'Grilla']].map(([k, t]) => `<button class="chipb" data-a="capa" data-v="${k}" aria-pressed="${k === 'grilla' ? pl.grilla !== false : !!capas[k]}">${t}</button>`).join('')}</div></div>`; }

/* ---------- la vista de la cámara (3D) ---------- */
const TV = [];   // lo que tardó cada foto 3D (para medir)
const vista = (() => {
  let V3 = null, cargando = null, ultimo = null, pendiente = false, rapidoPend = false, tPed = 0, ocupado = false, progreso = '';
  const esVeh = () => P.vehiculos.some(v => v.id === objetivo), modos = () => esVeh() ? ['Patente', 'Vehículo'] : ['Cara', 'Cuerpo'];
  const html = () => { const c = camaraElegida(); if (!c) return ''; const ops = elegirObjetivo(c), [m0, m1] = modos();
    return `<h3>Vista de la cámara <span class="seg" role="group" aria-label="Recorte"><button data-a="cuerpo" data-v="0" aria-pressed="${!vistaModo.cuerpo}">${m0}</button><button data-a="cuerpo" data-v="1" aria-pressed="${vistaModo.cuerpo}">${m1}</button></span></h3>
      <div class="ver" id="ver"><canvas id="verC" width="640" height="360" aria-label="Lo que ve ${esc(c.nombre)}"></canvas><div class="carga" id="verCarga"><i></i><span>${progreso || 'Armando la escena 3D…'}</span></div><button class="ampliar" data-a="ampliar" data-tip="Ver en grande" aria-label="Ver en grande">${ico('ampliar')}</button></div>
      <div class="recorte"><div class="zc"><canvas id="zcC" width="96" height="128"></canvas></div><div class="zt" id="zt"><span class="nota">Recorte con los píxeles de la cámara</span></div></div>
      ${selectorObjetivo(ops)}`; };
  function selectorObjetivo(ops) { if (!ops.length) return '<p class="nota">Poné una persona o un vehículo frente a la cámara para ver si se reconoce.</p>';
    return `<div class="f"><span>Mirar a</span><select class="sel" data-k="objetivo" aria-label="Qué mirar">${opciones(ops)}</select></div>`; }
  // lo que se puede mirar: personas y vehículos, primero los que se ven desde esta cámara (entran en su imagen, nada los tapa y,
  // si es una patente, da a la cámara) y cada grupo del más cercano al más lejano → [id, nombre, distancia, se ve]
  function objetivos(c) { const B = bordes(P.paredes, P.obstaculos), d = o => Math.hypot(o.x - c.x, o.y - c.y);
    return [...P.personas.map(o => [o.id, `${o.nombre} · ${m(d(o), 1)}`, d(o)]), ...P.vehiculos.map(o => [o.id, `Patente ${o.patente} · ${m(d(o), 1)}`, d(o)])]
      .map(o => [...o, E.seVe(P, c, o[0], vistaModo.cuerpo, B)]).sort((a, b) => (b[3] - a[3]) || (a[2] - b[2])); }
  // al pasar a otra cámara, si lo que se miraba no se ve desde ella, se mira lo más cercano que sí se vea
  function elegirObjetivo(c) { const ops = objetivos(c), a = ops.find(o => o[0] === objetivo);
    if (!a || (objetivoCam !== c.id && !a[3])) objetivo = ops.length ? (ops.find(o => o[3]) || ops[0])[0] : null;
    objetivoCam = c.id; return ops; }
  function opciones(ops) { const op = o => `<option value="${o[0]}"${o[0] === objetivo ? ' selected' : ''}>${esc(o[1])}</option>`, si = ops.filter(o => o[3]), no = ops.filter(o => !o[3]);
    return si.length && no.length ? `<optgroup label="Se ven desde esta cámara">${si.map(op).join('')}</optgroup><optgroup label="No se ven desde esta cámara">${no.map(op).join('')}</optgroup>` : ops.map(op).join(''); }
  async function cargar() { if (V3) return V3; if (!cargando) cargando = import('./vista3d.js?v=7').then(async mod => { await mod.preparar({ base: '../../../olumi/beta/3d/', progreso: t => { progreso = t; const el = $('#verCarga span'); if (el) el.textContent = t; } }); V3 = mod; return mod; });
    return cargando; }
  function montar() { const c = camaraElegida(); if (!c) return; if (ultimo && ultimo.id === c.id) pintar(ultimo); pedir(); }
  function pedir(rapido) { clearTimeout(tPed); rapidoPend = rapidoPend || !!rapido; tPed = setTimeout(sacar, rapido ? 60 : 30); }
  async function sacar() { if (ocupado) { pendiente = true; return; } const c = camaraElegida(), cv = $('#verC'); if (!c || !cv) return; ocupado = true; const rapido = rapidoPend; rapidoPend = false;
    try { const mod = await cargar(); const d = E.datosCam(c), L = E.lenteDe(c), ancho = Math.round(Math.min(d.M.W, (cv.clientWidth || 320) * Math.min(2, devicePixelRatio || 1) * (rapido ? 0.6 : 1)));
      const r = await mod.foto({ P, cam: c, L, datos: d, ancho, noche: P.momento === 'noche', objetivo, cuerpo: vistaModo.cuerpo, rapido, osd: false });
      ultimo = Object.assign(r, { id: c.id }); TV.push({ ms: r.ms, mpx: r.mpx, rapido: !!rapido, ancho }); if (TV.length > 100) TV.shift(); pintar(r); $('#verCarga') && ($('#verCarga').hidden = true); }
    catch (e) { console.error(e); const el = $('#verCarga'); if (el) { el.hidden = false; el.innerHTML = `<span>No se pudo armar la vista 3D en este equipo (${esc(e.message || 'WebGL')}).</span>`; } }
    ocupado = false; if (pendiente) { pendiente = false; pedir(); } else if (rapido) pedir(); }
  function pintar(r) { const cv = $('#verC'), zc = $('#zcC'), zt = $('#zt'); if (!cv) return;
    const w = cv.clientWidth * Math.min(2, devicePixelRatio || 1) | 0, h = cv.clientHeight * Math.min(2, devicePixelRatio || 1) | 0; if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(r.imagen, 0, 0, cv.width, cv.height);
    if (r.recuadro) { const k = cv.width / r.W; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, cv.width / 400); g.setLineDash([]); g.strokeRect(r.recuadro.x * k, r.recuadro.y * k, r.recuadro.w * k, r.recuadro.h * k); }
    if (zc && r.zoom) { zc.width = zc.clientWidth * 2 || 192; zc.height = zc.clientHeight * 2 || 256; const z = zc.getContext('2d'); z.imageSmoothingEnabled = false; z.fillStyle = '#0b0d10'; z.fillRect(0, 0, zc.width, zc.height);
      const s = Math.min(zc.width / r.zoom.width, zc.height / r.zoom.height), ww = r.zoom.width * s, hh = r.zoom.height * s; z.drawImage(r.zoom, (zc.width - ww) / 2, (zc.height - hh) / 2, ww, hh); }
    else if (zc) { const z = zc.getContext('2d'); z.fillStyle = '#0b0d10'; z.fillRect(0, 0, zc.width, zc.height); }
    if (zt) zt.innerHTML = r.info ? infoObjetivo(r.info) : '<span class="nota">Elegí a quién mirar.</span>'; }
  function infoObjetivo(i) { if (!i.visible) return `<b>${esc(i.nombre)}</b><span class="nota">${esc(i.motivo || 'No está a la vista de esta cámara.')}</span>`; const lv = DORI[i.nivel];
    return `<b>${esc(i.nombre)}</b><span class="nivel">${lv ? `<i style="background:${lv.c}"></i>${lv.n}` : 'Ni siquiera se detecta'}</span><span class="num">${n1(i.ppm, 0)} px/m a ${m(i.dist, 1)} en línea recta</span><span class="nota num">Recorte de ${i.px[0]} × ${i.px[1]} píxeles de la cámara${i.oscuro ? ' · más lejos que la luz de la cámara' : ''}</span>${i.espaldas ? '<span class="nota">Está de espaldas a esta cámara: hay píxeles, pero la cara no se ve.</span>' : i.perfil ? '<span class="nota">Se ve de costado: para identificar conviene de frente.</span>' : ''}`; }
  async function grande() { const c = camaraElegida(); if (!c) return; const dlg = $('#dlgVista'), ops = elegirObjetivo(c);
    dlg.innerHTML = `<div class="dc"><h2>${esc(c.nombre)} <span class="nota" style="font-weight:500">· ${esc(E.datosCam(c).M.marca === 'gen' ? 'Genérica' : MARCAS[E.datosCam(c).M.marca] + ' ' + E.datosCam(c).M.modelo)}</span></h2><button class="btn-ico" data-c aria-label="Cerrar">${ico('cerrar')}</button></div>
      <div class="vbarra"><div class="seg" role="group" aria-label="Momento"><button data-gm="dia" aria-pressed="${P.momento !== 'noche'}">${ico('sol')}<span>Día</span></button><button data-gm="noche" aria-pressed="${P.momento === 'noche'}">${ico('luna')}<span>Noche</span></button></div>
      <div class="seg" role="group" aria-label="Recorte" id="gModo"><button data-gc="0" aria-pressed="${!vistaModo.cuerpo}">${modos()[0]}</button><button data-gc="1" aria-pressed="${vistaModo.cuerpo}">${modos()[1]}</button></div>
      ${ops.length ? `<select class="sel" id="gObj" aria-label="Qué mirar">${opciones(ops)}</select>` : ''}
      <button class="btn sm" id="gPng" style="margin-left:auto">${ico('bajar')}Guardar la imagen</button></div>
      <div class="vgrid"><div class="ver" id="gVer"><canvas id="gC" width="1280" height="720"></canvas><div class="carga" id="gCarga"><i></i><span>Sacando la foto con los píxeles de la cámara…</span></div></div>
      <div class="vlado"><div class="zc"><canvas id="gZ" width="300" height="400"></canvas><span class="px" id="gPx"></span></div><div class="zt" id="gT"></div>
      <p class="nota">Cada cuadradito del recorte es un píxel de la cámara: la cara o la patente se distinguen o no por las cuentas, no por un dibujo. La lente deforma los bordes como la de verdad.</p></div></div>`;
    if (!dlg.open) dlg.showModal();
    // se saca al tamaño con que se ve (más no se nota en la pantalla y cuesta más); para guardar, a la resolución de la cámara
    const sacarG = async (completa) => { const carga = $('#gCarga'); carga.hidden = false; const mod = await cargar(), d = E.datosCam(c), L = E.lenteDe(c), cv0 = $('#gC');
      const ancho = completa ? Math.min(d.M.W, 3840) : Math.min(d.M.W, Math.max(640, Math.round((cv0 ? cv0.clientWidth : 960) * Math.min(2, devicePixelRatio || 1))));
      const r = await mod.foto({ P, cam: c, L, datos: d, ancho, noche: P.momento === 'noche', objetivo, cuerpo: vistaModo.cuerpo, osd: true });
      const cv = $('#gC'); if (!cv) return; cv.width = r.imagen.width; cv.height = r.imagen.height; const g = cv.getContext('2d'); g.drawImage(r.imagen, 0, 0);
      if (r.recuadro) { const k = cv.width / r.W; g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(r.recuadro.x * k, r.recuadro.y * k, r.recuadro.w * k, r.recuadro.h * k); }
      const zc = $('#gZ'), z = zc.getContext('2d'); zc.width = zc.clientWidth * 2; zc.height = zc.clientHeight * 2; z.imageSmoothingEnabled = false; z.fillStyle = '#0b0d10'; z.fillRect(0, 0, zc.width, zc.height);
      if (r.zoom) { const s = Math.min(zc.width / r.zoom.width, zc.height / r.zoom.height), ww = r.zoom.width * s, hh = r.zoom.height * s; z.drawImage(r.zoom, (zc.width - ww) / 2, (zc.height - hh) / 2, ww, hh);
        if (s >= 10) { z.strokeStyle = 'rgba(0,0,0,.25)'; z.lineWidth = 1; z.beginPath(); for (let i = 0; i <= r.zoom.width; i++) { const x = Math.round((zc.width - ww) / 2 + i * s) + .5; z.moveTo(x, (zc.height - hh) / 2); z.lineTo(x, (zc.height + hh) / 2); } for (let j = 0; j <= r.zoom.height; j++) { const y = Math.round((zc.height - hh) / 2 + j * s) + .5; z.moveTo((zc.width - ww) / 2, y); z.lineTo((zc.width + ww) / 2, y); } z.stroke(); } }
      $('#gPx').textContent = r.info && r.info.visible ? `${r.info.px[0]} × ${r.info.px[1]} px` : ''; $('#gT').innerHTML = r.info ? infoObjetivo(r.info) : ''; carga.hidden = true; ultimoG = r; };
    let ultimoG = null; await sacarG();
    dlg.onclick = async e => { if (e.target === dlg || e.target.closest('[data-c]')) { dlg.close(); return; }
      const gm = e.target.closest('[data-gm]'); if (gm) { ponerMomento(gm.dataset.gm); dlg.querySelectorAll('[data-gm]').forEach(b => b.setAttribute('aria-pressed', String(b === gm))); await sacarG(); }
      const gc = e.target.closest('[data-gc]'); if (gc) { vistaModo.cuerpo = gc.dataset.gc === '1'; dlg.querySelectorAll('[data-gc]').forEach(b => b.setAttribute('aria-pressed', String(b === gc))); await sacarG(); pintarPanel(); }
      if (e.target.closest('#gPng')) { await sacarG(true); const cv = $('#gC'); bajarArchivo(cv.toDataURL('image/png'), E.nombreArchivo(c.nombre) + (P.momento === 'noche' ? '-noche' : '-dia') + '.png'); sonar('listo'); avisar(`Imagen guardada a ${cv.width} × ${cv.height} px, como la saca la cámara.`); } };
    const so = $('#gObj'); if (so) so.onchange = async () => { objetivo = so.value; const [m0, m1] = modos(), bs = dlg.querySelectorAll('#gModo button'); bs[0].textContent = m0; bs[1].textContent = m1; await sacarG(); pintarPanel(); };
    dlg.onclose = () => { pintarPanel(); }; }
  return { html, montar, pedir, grande, cargar };
})();

/* ---------- el mosaico: todas las cámaras juntas, como en la pantalla del grabador ---------- */
let mzCorte = 0;
async function dlgMosaico() {
  if (!P.camaras.length) { avisar('Poné cámaras en el plano para ver el mosaico.'); return; }
  const yo = ++mzCorte, dlg = $('#dlgVista'), n = P.camaras.length; let noche = P.momento === 'noche'; const fotos = [];
  dlg.innerHTML = `<div class="dc"><h2>Mosaico <span class="nota" style="font-weight:500">· las ${n} ${n === 1 ? 'cámara' : 'cámaras'} como se ven en el grabador</span></h2><button class="btn-ico" data-c aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="vbarra"><div class="seg" role="group" aria-label="Momento"><button data-mm="dia" aria-pressed="${!noche}">${ico('sol')}<span>Día</span></button><button data-mm="noche" aria-pressed="${noche}">${ico('luna')}<span>Noche</span></button></div>
      <span class="nota num" id="mzEst" role="status"></span><button class="btn sm" id="mzPng" style="margin-left:auto" disabled>${ico('bajar')}Guardar la imagen</button></div>
    <div class="mosaico" style="--col:${E.columnasMosaico(n)}">${P.camaras.map((c, i) => `<button class="mz" data-i="${i}" aria-label="Ver en grande: ${esc(c.nombre)}"><span class="mz-v"><canvas width="640" height="360"></canvas><i class="mz-carga"></i></span><span class="mz-c"><i style="background:${esc(c.color)}"></i><b>${esc(c.nombre)}</b><small>Armando la escena…</small></span></button>`).join('')}</div>`;
  if (!dlg.open) dlg.showModal();
  const est = $('#mzEst'), tiles = [...dlg.querySelectorAll('.mz')];
  const sacarTodas = async () => { const yo2 = ++mzCorte; $('#mzPng').disabled = true; let mod; try { mod = await vista.cargar(); } catch (e) { est.textContent = 'No se pudo armar la vista 3D en este equipo.'; return; }
    for (const [i, c] of P.camaras.entries()) { if (yo2 !== mzCorte || !dlg.open) return; est.textContent = `Cámara ${i + 1} de ${n}…`; const t = tiles[i], cv = t.querySelector('canvas'); t.classList.add('cargando');
      try { const d = E.datosCam(c), L = E.lenteDe(c), ancho = Math.round(Math.min(d.M.W, Math.max(480, (cv.clientWidth || 480) * Math.min(2, devicePixelRatio || 1))));
        const r = await mod.foto({ P, cam: c, L, datos: d, ancho, noche, objetivo: E.mejorObjetivo(P, c), cuerpo: false, osd: true }); if (yo2 !== mzCorte) return; fotos[i] = r;
        cv.width = r.imagen.width; cv.height = r.imagen.height; const g = cv.getContext('2d'); g.drawImage(r.imagen, 0, 0); if (r.recuadro) { const k = cv.width / r.W; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, cv.width / 500); g.strokeRect(r.recuadro.x * k, r.recuadro.y * k, r.recuadro.w * k, r.recuadro.h * k); }
        const i0 = r.info, lv = i0 && i0.visible ? DORI[i0.nivel] : null; t.querySelector('small').innerHTML = !i0 ? 'Sin nadie a quien mirar' : !i0.visible ? esc(i0.nombre + ': ' + (i0.motivo || 'no se ve')) : `<span class="nivel">${lv ? `<i style="background:${lv.c}"></i>${lv.n}` : 'Ni se detecta'}</span> ${esc(i0.nombre)} · ${n1(i0.ppm, 0)} px/m`;
      } catch (e) { console.error(e); t.querySelector('small').textContent = 'No se pudo armar la vista 3D'; }
      t.classList.remove('cargando'); }
    est.textContent = noche ? 'De noche, con la luz de cada cámara' : 'De día'; $('#mzPng').disabled = false; sonar('listo'); };
  dlg.onclick = async e => { if (e.target === dlg || e.target.closest('[data-c]')) { mzCorte++; dlg.close(); return; }
    const mm = e.target.closest('[data-mm]'); if (mm) { noche = mm.dataset.mm === 'noche'; dlg.querySelectorAll('[data-mm]').forEach(b => b.setAttribute('aria-pressed', String(b === mm))); sacarTodas(); return; }
    const t = e.target.closest('.mz'); if (t) { const c = P.camaras[+t.dataset.i]; mzCorte++; dlg.close(); sel = new Set([c.id]); tab = 'prop'; pintarPanel(); plano.pedir(); if (noche !== (P.momento === 'noche')) ponerMomento(noche ? 'noche' : 'dia'); vista.grande(); return; }
    if (e.target.closest('#mzPng')) { const cv = E.imagenMosaico(fotos); bajarArchivo(cv.toDataURL('image/jpeg', 0.9), E.nombreArchivo(P.nombre) + '-mosaico' + (noche ? '-noche' : '-dia') + '.jpg'); sonar('listo'); avisar('Mosaico guardado como imagen.'); } };
  dlg.onclose = () => { mzCorte++; };
  void yo; sacarTodas();
}
/* ---------- pintar todo ---------- */
function botones() { $('#bDeshacer').disabled = !H.puedeDeshacer; $('#bRehacer').disabled = !H.puedeRehacer; }
function pintarTodo() { if (nombre !== document.activeElement) { nombre.value = P.nombre; anchoNombre(); }
  $$('#momento button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === P.momento))); botones(); pintarPanel(); pintarEstado(); plano.pedir(); vacio(); }
function vacio() { const v = $('#vacio'), hay = P.camaras.length || P.paredes.length || P.obstaculos.length || P.plano.fondo; v.hidden = !!hay; if (hay) return; v.className = 'vacio flot';
  v.innerHTML = `<h2>Empezá por el plano</h2><p>Subí la imagen o el PDF del lugar (o arrastralo acá) y marcá la escala. También podés dibujar las paredes sobre la grilla, de ${n1(P.plano.ancho)} × ${n1(P.plano.alto)} m.</p>
    <div class="acc"><button class="btn pri" data-v="plano">${ico('subir')}Subir el plano</button><button class="btn" data-v="pared">${ico('pared')}Dibujar paredes</button><button class="btn" data-v="cam">${ico('camara')}Poner una cámara</button></div>`; }
$('#vacio').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; if (b.dataset.v === 'plano') $('#fPlano').click(); else elegirHerr(b.dataset.v); };
function deshacer() { if (H.deshacer()) { sonar('clic'); avisar('Deshecho', 1200); } }
function rehacer() { if (H.rehacer()) { sonar('clic'); avisar('Rehecho', 1200); } }

/* ---------- guardar y abrir ---------- */
let tGuardar = 0, guardando = false;
function guardarLuego() { P.actualizado = Date.now(); const g = $('#guardado'); g.textContent = 'Guardando…'; g.classList.add('cambia'); clearTimeout(tGuardar); tGuardar = setTimeout(guardarYa, 700); }
async function guardarYa() { if (guardando) { guardarLuego(); return; } guardando = true; const g = $('#guardado');
  try { await E.guardar(JSON.parse(JSON.stringify(P)), imagen, plano.miniatura()); try { localStorage.setItem('ondi.camaras.ultimo', P.id); } catch (e) {} g.textContent = 'Guardado'; g.classList.remove('cambia'); }
  catch (e) { g.textContent = 'Sin guardar en este navegador'; g.classList.add('cambia'); }
  guardando = false; }
function abrirProyecto(p, img, nuevo) { P = E.normalizar(p); imagen = img || null; sel = new Set(); objetivo = null; objetivoCam = null; H.limpiar(); plano.invalidar('*'); plano.setHerr('sel'); pintarTodo(); requestAnimationFrame(() => plano.ajustar()); if (nuevo) guardarLuego(); else { $('#guardado').textContent = 'Guardado'; $('#guardado').classList.remove('cambia'); try { localStorage.setItem('ondi.camaras.ultimo', P.id); } catch (e) {} } }
function exportar() { const txt = E.exportar(P, imagen), u = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); bajarArchivo(u, E.nombreArchivo(P.nombre) + '.ondicam'); setTimeout(() => URL.revokeObjectURL(u), 4000); sonar('listo'); avisar('Proyecto exportado como .ondicam'); }
function bajarArchivo(url, nom) { const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); }
$('#fProyecto').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const { P: p, imagen: im } = E.importar(await f.text()); p.id = E.nid('p'); abrirProyecto(p, im, true); sonar('listo'); avisar(`Proyecto «${p.nombre}» importado.`); } catch (err) { sonar('no'); avisar(err.message, 4000); } };

/* plano: imagen o PDF */
$('#fPlano').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) subirPlano(f); };
async function subirPlano(f) {
  if (/\.dxf$/i.test(f.name) || /dxf/i.test(f.type)) { dlgDXF(f); return; }
  if (/\.dwg$/i.test(f.name)) { sonar('no'); avisar('El DWG es un formato cerrado: desde AutoCAD, BricsCAD o DraftSight guardalo como DXF y subí ese.', 6000); return; }
  try { let url, w, h; avisar('Leyendo el plano…', 1500);
    if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)) { const pdf = await import('../../../olumi/app/vendor/pdfjs/pdf.min.js'); pdf.GlobalWorkerOptions.workerSrc = new URL('../../../olumi/app/vendor/pdfjs/pdf.worker.min.js', location.href).href;
      const doc = await pdf.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, pg = await doc.getPage(1), v0 = pg.getViewport({ scale: 1 }), k = Math.min(4, 3200 / Math.max(v0.width, v0.height)), vp = pg.getViewport({ scale: k });
      const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: g, viewport: vp }).promise; url = cv.toDataURL('image/jpeg', 0.86); w = cv.width; h = cv.height; if (doc.numPages > 1) avisar(`El PDF tiene ${doc.numPages} páginas: se usó la primera.`, 3500); }
    else { const im = await cargarImagen(URL.createObjectURL(f)), k = Math.min(1, 3200 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); url = cv.toDataURL('image/jpeg', 0.88); w = cv.width; h = cv.height; }
    H.marcar(); const ppm = w / Math.max(10, P.plano.ancho); P.plano.fondo = { w, h, ppm, x: 0, y: 0, opac: 0.85, gris: false, nombre: f.name }; P.plano.alto = Math.round(h / ppm * 10) / 10; imagen = url;
    pintarTodo(); plano.ajustar(true); guardarLuego(); sonar('listo'); elegirHerr('escala'); avisar(DEDO ? 'Ahora tocá las dos puntas de algo del plano que sepas cuánto mide (una pared, un portón).' : 'Ahora arrastrá sobre algo del plano que sepas cuánto mide (una pared, un portón) para marcar la escala.', 5200); }
  catch (err) { console.error(err); sonar('no'); avisar('No se pudo abrir ese archivo como plano. Probá con una imagen (PNG o JPG) o un PDF.', 4500); } }
const cargarImagen = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// arrastrar y soltar sobre el plano
const lz = $('#lienzo'); let nDrag = 0;
lz.addEventListener('dragenter', e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); nDrag++; $('#soltar').hidden = false; $('#soltar div').textContent = 'Soltá el plano (imagen, PDF o DXF) o un proyecto .ondicam'; });
lz.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
lz.addEventListener('dragleave', () => { if (--nDrag <= 0) { nDrag = 0; $('#soltar').hidden = true; } });
lz.addEventListener('drop', async e => { e.preventDefault(); nDrag = 0; $('#soltar').hidden = true; const f = e.dataTransfer.files[0]; if (!f) return;
  if (/\.ondicam$/i.test(f.name)) { try { const { P: p, imagen: im } = E.importar(await f.text()); p.id = E.nid('p'); abrirProyecto(p, im, true); avisar(`Proyecto «${p.nombre}» importado.`); } catch (err) { avisar(err.message, 4000); } return; }
  subirPlano(f); });

/* plano DXF: las capas de paredes se vuelven paredes que tapan; el resto, el dibujo de fondo; la escala sale sola */
async function dlgDXF(f) {
  let D; try { const X = await import('./dxf.js?v=7'); D = X.leerDXF(await f.text()); D.X = X; } catch (er) { sonar('no'); avisar(er.message || 'No se pudo leer el DXF.', 5000); return; }
  const capas = Object.entries(D.capas).sort((a, b) => b[1] - a[1]), dlg = $('#dlg'), unid = Object.entries(D.X.NOMBRE_UNID);
  dlg.innerHTML = `<form method="dialog"><div class="dc"><h2>Plano DXF · ${esc(f.name)}</h2><button class="btn-ico" value="no" aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="dcu"><p class="nota">Elegí qué capas son paredes: esas tapan la vista de las cámaras. Las demás quedan como dibujo de fondo. La escala sale del archivo: no hace falta marcarla.</p>
    <div class="dos"><label class="f col"><span>Unidades del dibujo${D.unidadDicha ? '' : ' (el archivo no las dice: revisalas)'}</span><select class="sel" id="xUni" aria-label="Unidades">${unid.map(([k, v]) => `<option value="${k}"${+k === D.esc ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <label class="f col"><span>Alto de las paredes</span><label class="campo grande"><input id="xAlto" inputmode="decimal" value="3" aria-label="Alto de las paredes"><small>m</small></label></label></div>
    <div class="capas" role="group" aria-label="Capas">${capas.map(([n, k]) => `<label class="capa"><input type="checkbox" data-capa="${esc(n)}"${D.X.pareceDePared(n) ? ' checked' : ''}><span>${esc(n)}</span><small>${k} ${k === 1 ? 'línea' : 'líneas'}</small></label>`).join('')}</div>
    <p class="nota" id="xRes"></p></div>
    <div class="dpie"><button class="btn" value="no">Cancelar</button><button class="btn pri" value="si">Usar este plano</button></div></form>`;
  const res = () => { const esc2 = +$('#xUni').value, ext = D.X.extension(D.segs), n = [...dlg.querySelectorAll('[data-capa]:checked')].reduce((a, i) => a + D.capas[i.dataset.capa], 0);
    $('#xRes').textContent = `El plano mide ${m((ext.x1 - ext.x0) * esc2, 1)} × ${m((ext.y1 - ext.y0) * esc2, 1)}. ${n ? `${n} ${n === 1 ? 'línea queda' : 'líneas quedan'} como paredes.` : 'Ninguna capa como paredes: solo el dibujo.'}`; };
  dlg.onchange = res; dlg.onclick = null; dlg.onkeydown = null; dlg.showModal(); res();
  dlg.onclose = () => { dlg.onchange = null; dlg.onclose = null; if (dlg.returnValue !== 'si') return; const esc2 = +$('#xUni').value, alto = Math.max(0.3, Math.min(40, num($('#xAlto').value) || 3)), sel2 = [...dlg.querySelectorAll('[data-capa]:checked')].map(i => i.dataset.capa);
    const Pl = D.X.aPlano(D, sel2, esc2); if (Pl.ancho > 2000 || Pl.alto > 2000) { avisar('Ese plano mide más de 2 km: revisá las unidades.', 5000); return; }
    // el dibujo de fondo, a escala: hasta 3200 píxeles del lado más largo
    const ppm = Math.min(60, 3200 / Math.max(Pl.ancho, Pl.alto)), cv = document.createElement('canvas'); cv.width = Math.round(Pl.ancho * ppm); cv.height = Math.round(Pl.alto * ppm); const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.lineCap = 'round'; for (const pared of [false, true]) { g.strokeStyle = pared ? '#1B2026' : '#6E7880'; g.lineWidth = pared ? Math.max(1.5, ppm * 0.06) : Math.max(1, ppm * 0.02); g.beginPath(); for (const s of Pl.dibujo) if (s.pared === pared) { g.moveTo(s.a[0] * ppm, s.a[1] * ppm); g.lineTo(s.b[0] * ppm, s.b[1] * ppm); } g.stroke(); }
    H.marcar(); imagen = cv.toDataURL('image/png'); P.plano.fondo = { w: cv.width, h: cv.height, ppm, x: 0, y: 0, opac: 0.85, gris: false, nombre: f.name }; P.plano.ancho = Pl.ancho; P.plano.alto = Pl.alto;
    const max = 2500, ps = Pl.paredes.slice(0, max); for (const w of ps) P.paredes.push({ id: E.nid('w'), a: w.a, b: w.b, alto, grosor: 0.15 });
    plano.invalidar('*'); pintarTodo(); plano.ajustar(true); guardarLuego(); sonar('listo');
    avisar(`Plano DXF de ${m(Pl.ancho, 1)} × ${m(Pl.alto, 1)}${ps.length ? `, con ${ps.length} paredes de ${n1(alto, 1)} m` : ''}.${Pl.paredes.length > max ? ` Se tomaron las primeras ${max} paredes.` : ''}`, 5000); };
}

/* escala: dos puntos y su medida real */
function pedirEscala(L, med) {
  const dlg = $('#dlg'); dlg.innerHTML = `<form method="dialog"><div class="dc"><h2>¿Cuánto mide esa línea?</h2><button class="btn-ico" value="no" aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="dcu"><p class="nota">Ahora, con la escala de antes, mide ${m(L)}. Poné la medida real (por ejemplo, el largo de una pared o el ancho de un portón).</p>
    <label class="campo" style="height:36px"><input id="eMed" inputmode="decimal" value="" placeholder="Medida real" aria-label="Medida real" style="font-size:15px"><small>m</small></label>
    ${P.camaras.length + P.paredes.length + P.obstaculos.length + P.personas.length + P.vehiculos.length ? '<label class="nota" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="eMover" checked> Mover también lo que ya está dibujado, para que siga en el mismo lugar del plano</label>' : ''}</div>
    <div class="dpie"><button class="btn" value="no">Cancelar</button><button class="btn pri" value="si" id="eOk">Aplicar la escala</button></div></form>`;
  dlg.showModal(); setTimeout(() => $('#eMed').focus(), 30);
  dlg.onclose = () => { dlg.onclose = null; const real = num(($('#eMed') || {}).value); plano.medida = null; plano.setHerr('sel');
    if (dlg.returnValue !== 'si' || !real || real <= 0) return; const k = real / L, mover = ($('#eMover') || {}).checked; H.marcar(); const f = P.plano.fondo;
    if (f) { f.ppm = f.ppm / k; f.x = (f.x || 0) * k; f.y = (f.y || 0) * k; P.plano.ancho = Math.round(f.w / f.ppm * 100) / 100; P.plano.alto = Math.round(f.h / f.ppm * 100) / 100; }
    if (mover) { const e2 = q => [q[0] * k, q[1] * k]; for (const o of [...P.camaras, ...P.personas, ...P.vehiculos, ...P.obstaculos]) { o.x *= k; o.y *= k; } for (const o of P.obstaculos) { o.w *= k; o.l *= k; } for (const w of P.paredes) { w.a = e2(w.a); w.b = e2(w.b); } }
    plano.invalidar('*'); pintarTodo(); plano.ajustar(true); guardarLuego(); sonar('listo'); avisar(`Escala marcada: el plano mide ${m(P.plano.ancho, 1)} × ${m(P.plano.alto, 1)}.${P.paredes.length ? '' : ' Repasá con Pared (W) las paredes que tapan: las del plano son solo una imagen.'}`, P.paredes.length ? 2600 : 6000); };
}

/* ---------- diálogos ---------- */
async function dlgProyectos() {
  const dlg = $('#dlg'); let L = []; try { L = await E.lista(); } catch (e) {}
  const fecha = t => new Date(t).toLocaleString('es-UY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  dlg.innerHTML = `<div class="dc"><h2>Proyectos</h2><button class="btn-ico" data-c aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="dcu"><p class="nota">Se guardan solos en este navegador. Para llevarlos a otra compu, exportalos como archivo .ondicam.</p>
    <div class="proyectos">${L.map(p => `<div class="pcard${p.id === P.id ? ' actual' : ''}" role="button" tabindex="0" data-abrir="${p.id}"><div class="min" style="${p.mini ? `background-image:url('${p.mini}')` : ''}"></div><b>${esc(p.nombre)}</b><small>${p.cams} ${p.cams === 1 ? 'cámara' : 'cámaras'} · ${fecha(p.actualizado)}</small>
      <div class="pacc"><button data-dup="${p.id}" aria-label="Duplicar" title="Duplicar">${ico('duplicar')}</button><button data-del="${p.id}" aria-label="Borrar" title="Borrar">${ico('borrar')}</button></div></div>`).join('') || '<p class="nota">Todavía no hay proyectos guardados.</p>'}</div></div>
    <div class="dpie"><button class="btn" data-imp>${ico('subir')}Importar .ondicam</button><button class="btn pri" data-nuevo>${ico('mas')}Nuevo proyecto</button></div>`;
  if (!dlg.open) dlg.showModal();
  dlg.onclick = async e => { if (e.target === dlg || e.target.closest('[data-c]')) { dlg.close(); return; }
    const del = e.target.closest('[data-del]'), dup = e.target.closest('[data-dup]'), ab = e.target.closest('[data-abrir]');
    if (del) { e.stopPropagation(); const id = del.dataset.del; if (!confirm('¿Borrar este proyecto de este navegador? No se puede deshacer.')) return; await E.borrar(id); if (id === P.id) { const r = await E.lista(); if (r.length) { const x = await E.leer(r[0].id); abrirProyecto(x.datos, x.imagen); } else abrirProyecto(E.proyectoEjemplo(), null, true); } dlgProyectos(); return; }
    if (dup) { e.stopPropagation(); const x = await E.leer(dup.dataset.dup); const p = x.datos; p.id = E.nid('p'); delete p.ondi; p.nombre += ' (copia)'; p.actualizado = Date.now(); await E.guardar(p, x.imagen, x.mini); dlgProyectos(); return; }
    if (ab) { const x = await E.leer(ab.dataset.abrir); if (x) { dlg.close(); abrirProyecto(x.datos, x.imagen); } return; }
    if (e.target.closest('[data-imp]')) { dlg.close(); $('#fProyecto').click(); }
    if (e.target.closest('[data-nuevo]')) dlgNuevo(); };
  dlg.onkeydown = e => { const ab = e.target.closest && e.target.closest('[data-abrir]'); if (ab && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ab.click(); } };
}
function dlgNuevo() {
  const dlg = $('#dlg'); dlg.innerHTML = `<div class="dc"><h2>Nuevo proyecto</h2><button class="btn-ico" data-c aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="dcu"><label class="f col"><span>Nombre</span><label class="campo" style="height:34px"><input id="nNom" value="Proyecto nuevo" aria-label="Nombre"></label></label>
    <div class="opciones"><button class="opcion" data-o="plano">${ico('subir')}<span><b>Con el plano del lugar</b><small>Imagen (PNG, JPG) o PDF. Después marcás la escala con dos puntos.</small></span></button>
      <button class="opcion" data-o="blanco">${ico('grilla')}<span><b>En blanco, con medidas</b><small>Una grilla de <input id="nW" value="40" inputmode="decimal" style="width:52px" aria-label="Ancho"> × <input id="nH" value="25" inputmode="decimal" style="width:52px" aria-label="Largo"> m para dibujar las paredes.</small></span></button>
      <button class="opcion" data-o="ejemplo">${ico('cubo')}<span><b>El ejemplo</b><small>Un depósito inventado con cinco cámaras, para probar.</small></span></button></div></div>`;
  if (!dlg.open) dlg.showModal();
  dlg.onclick = e => { if (e.target === dlg || e.target.closest('[data-c]')) { dlg.close(); return; } const o = e.target.closest('[data-o]'); if (!o || e.target.tagName === 'INPUT') return; const nom = $('#nNom').value.trim() || 'Proyecto nuevo';
    if (o.dataset.o === 'ejemplo') { dlg.close(); accion('ejemplo'); return; }
    const p = E.proyectoVacio(nom, num($('#nW').value) || 40, num($('#nH').value) || 25); dlg.close(); abrirProyecto(p, null, true); if (o.dataset.o === 'plano') $('#fPlano').click(); }; dlg.onkeydown = null; }
function dlgAyuda() {
  const A = [['Seleccionar', 'V'], ['Mover la vista', 'H · Espacio'], ['Cámara', 'C'], ['Pared', 'W'], ['Obstáculo', 'O'], ['Persona', 'P'], ['Vehículo', 'A'], ['Medir', 'M'], ['Escala del plano', 'E'],
    ['Zona a cubrir', 'Z'], ['Rack o grabador', 'G'], ['Informe en PDF', CTRL + ' P'], ['Deshacer', CTRL + ' Z'], ['Rehacer', CTRL + ' Mayús Z'], ['Copiar, cortar y pegar', CTRL + ' C · ' + CTRL + ' X · ' + CTRL + ' V'], ['Duplicar', CTRL + ' D'], ['Borrar', 'Supr'], ['Girar 15°', 'R · Mayús R'], ['Mover de a 10 cm', '← ↑ → ↓'], ['Mover de a 1 m', 'Mayús ←'], ['Elegir todo', CTRL + ' A'],
    ['Acercar y alejar', 'Rueda · + −'], ['Ver todo el plano', 'Mayús 1'], ['Día o noche', 'N'], ['Vista grande de la cámara', 'Enter'], ['Mosaico de todas las cámaras', 'Mayús M'], ['Exportar .ondicam', CTRL + ' E'], ['Cancelar', 'Esc']];
  const dlg = $('#dlg'); dlg.innerHTML = `<div class="dc"><h2>Atajos y cómo se calcula</h2><button class="btn-ico" data-c aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="dcu"><div class="atajos">${A.map(([t, k]) => `<div><span>${esc(t)}</span><span>${k.split(' · ').map(x => x.split(' ').map(y => `<kbd>${esc(y)}</kbd>`).join(' ')).join(' o ')}</span></div>`).join('')}</div>
    <div class="explica"><h3 style="margin:6px 0 0;font-size:13px">Cómo se calcula</h3>
    <p><b>DORI (IEC 62676-4)</b>: Identificar 250 px/m, Reconocer 125, Observar 62,5 y Detectar 25 píxeles por metro en lo que se mira. La distancia de cada nivel es la densidad del centro de la imagen dividida por ese número: con la tabla DORI del fabricante da exactamente sus distancias.</p>
    <p><b>La lente</b>: se arma con los tres ángulos de la hoja (horizontal, vertical y diagonal) y la densidad del centro, así una gran angular deforma los bordes como la de verdad. En el plano, cada punto toma los píxeles por metro que le da esa lente, y la vista 3D usa la misma proyección.</p>
    <p><b>Paredes y obstáculos</b> tapan según su altura: una pared más baja que la cámara deja ver por encima a partir de cierta distancia. <b>De noche</b> se ve hasta el alcance de la luz de la hoja de datos, con ruido y en blanco y negro si es infrarrojo.</p>
    <p><b>Zonas</b>: se recorre la zona en una grilla y en cada punto se toma la mejor cámara, a la altura de la zona. Cumple si el nivel pedido llega al ${CUMPLE} % o más del área.</p>
    <p><b>Grabación (estimada)</b><span>: si no ponés el bitrate de la cámara, se estima con la regla de Kush (Adobe, «H.264 Primer»): ancho × alto × cuadros × movimiento (1, 2 o 4) × 0,07 bits por segundo, en H.264. H.265 usa la mitad (la meta del estándar HEVC) y H.265+ el 60 % de H.265 (los fabricantes prometen hasta la mitad en escenas quietas).</span> <span>Espacio = Mbps ÷ 8 × 3600 × horas × días, en TB decimales, más 10 % de margen. El consumo es el de la hoja de datos de cada modelo (o uno típico, marcado como estimado); el switch, con 25 % de margen.</span> <span>Cable: recorrido en L desde el rack + la subida a la cámara + 1,5 m, con 10 % de reserva; más de 90 m pasa el límite de TIA-568.</span></p>
    <p class="nota">Ondi Cámaras es para diseñar. Antes de instalar, confirmá con la hoja de datos del modelo exacto: los fabricantes cambian las lentes sin cambiar el nombre.</p></div>
    <button class="btn sm" data-guia>${ico('info')}Ver la guía de los primeros pasos</button>${window.idiomas && !enOndi ? `<div class="f col"><span>${idiomas.nombre()}</span>${idiomas.selector()}</div>` : ''}</div>`;
  if (!dlg.open) dlg.showModal(); dlg.onclick = e => { if (e.target === dlg || e.target.closest('[data-c]')) dlg.close(); if (e.target.closest('[data-guia]')) { dlg.close(); guia.abrir(); } }; dlg.onkeydown = null; }

/* ---------- informe para el cliente (PDF) ---------- */
let ultimoInforme = null;
function dlgInforme() {
  const dlg = $('#dlg'); let autor0 = P.autor; if (!autor0) { try { autor0 = localStorage.getItem('ondi.camaras.autor') || ''; } catch (e) {} }
  dlg.innerHTML = `<div class="dc"><h2>Informe para el cliente</h2><button class="btn-ico" data-c aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="dcu"><p class="nota">Un PDF para mandarle al cliente: portada, plano con la cobertura de día y de noche, el mosaico como en el grabador, una ficha por cámara con lo que ve, ${P.zonas.length ? 'las zonas pedidas, ' : ''}la grabación y la lista de materiales. Sin precios.</p>
    <label class="f col"><span>Proyecto</span><label class="campo grande"><input id="iNom" value="${esc(P.nombre)}" maxlength="80" aria-label="Proyecto"></label></label>
    <div class="dos"><label class="f col"><span>Cliente</span><label class="campo grande"><input id="iCli" value="${esc(P.cliente)}" maxlength="80" placeholder="Nombre del cliente" aria-label="Cliente"></label></label>
      <label class="f col"><span>Hecho por</span><label class="campo grande"><input id="iAut" value="${esc(autor0)}" maxlength="80" placeholder="Tu nombre o el de tu empresa" aria-label="Hecho por"></label></label></div>
    <label class="f col"><span>Notas para el cliente (si querés)</span><textarea id="iNot" rows="3" maxlength="1500" aria-label="Notas">${esc(P.notas || '')}</textarea></label>
    <label class="chk"><input type="checkbox" id="iFot" checked> Fotos 3D de cada cámara, de día y de noche, con el recorte de la cara o la patente</label>
    <div class="progreso" id="iProg" hidden><i><b></b></i><span>Preparando…</span></div></div>
    <div class="dpie"><button class="btn" data-c>Cancelar</button><button class="btn pri" id="iOk">${ico('informe')}Armar el PDF</button></div>`;
  if (!dlg.open) dlg.showModal(); setTimeout(() => { const i = $('#iCli'); if (i && !i.value) i.focus(); }, 30);
  let armando = false;
  dlg.oncancel = e => { if (armando) e.preventDefault(); };
  dlg.onkeydown = null;
  dlg.onclick = async e => { if (armando) return; if (e.target === dlg || e.target.closest('[data-c]')) { dlg.close(); return; }
    if (!e.target.closest('#iOk')) return;
    const nom = $('#iNom').value.trim(), cli = $('#iCli').value.trim(), aut = $('#iAut').value.trim(), not = $('#iNot').value.trim(), fotos = $('#iFot').checked;
    if (nom !== P.nombre || cli !== P.cliente || aut !== P.autor || not !== (P.notas || '')) { H.marcar(); P.nombre = nom || P.nombre; P.cliente = cli; P.autor = aut; P.notas = not; guardarLuego(); pintarTodo(); }
    try { localStorage.setItem('ondi.camaras.autor', aut); } catch (er) {}
    armando = true; $('#iOk').disabled = true; const pr = $('#iProg'); pr.hidden = false; sonar('clic');
    try {
      const mod = await import('./informe-cam.js?v=7'), logo = await logoOndi();
      const r = await mod.armar({ P, imagen, plano, cargar3D: () => vista.cargar(), fotos, logo, materiales: P.camaras.length ? listaMateriales() : [],
        progreso: (t, k, n) => { pr.querySelector('span').textContent = t; pr.querySelector('b').style.width = Math.round(k / n * 100) + '%'; } });
      ultimoInforme = r; const u = URL.createObjectURL(new Blob([r.bytes], { type: 'application/pdf' })); bajarArchivo(u, E.nombreArchivo(P.nombre) + '-informe.pdf'); setTimeout(() => URL.revokeObjectURL(u), 8000);
      armando = false; dlg.close(); sonar('listo'); avisar(`Informe listo: ${r.paginas} páginas, ${n1(r.bytes.length / 1048576, 1)} MB.`, 3500);
    } catch (er) { console.error(er); armando = false; $('#iOk').disabled = false; pr.querySelector('span').textContent = 'No se pudo armar el PDF: ' + (er.message || er); sonar('no'); }
    vista.pedir(); };
}
let logoP = null;
function logoOndi() { return logoP = logoP || window.OndiInforme.cargarImagen('icono.svg').then(im => { const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(im, 0, 0, 256, 256); return c; }).catch(() => null); }

/* ---------- Guardar en Ondi (solo adentro de Ondi web, ?en=ondi) ----------
   La herramienta no toca la base: le pide a Ondi (la página de arriba, del mismo origen) por postMessage y Ondi contesta.
   listo → (abrir) · guardar → guardado | error · lista → lista · abrir → abrir. Solo se escucha a la página de arriba. */
const ondi = { espera: null };
const aOndi = m => { try { if (window.parent !== window) window.parent.postMessage(m, location.origin); } catch (e) {} };
function esperarOndi(tipo, ms) { if (ondi.espera) ondi.espera.no(Object.assign(new Error(''), { cancelado: true }));
  return new Promise((ok, no) => { const t = setTimeout(() => { ondi.espera = null; no(new Error('Ondi no contestó: probá de nuevo en un rato.')); }, ms);
    ondi.espera = { tipo, ok: v => { clearTimeout(t); ondi.espera = null; ok(v); }, no: er => { clearTimeout(t); ondi.espera = null; no(er); } }; }); }
addEventListener('message', e => {
  if (!enOndi || window.parent === window || e.source !== window.parent || e.origin !== location.origin) return;
  const d = e.data; if (!d || typeof d !== 'object' || typeof d.ondi !== 'string') return;
  if (d.ondi === 'abrir' && d.datos) { const w = ondi.espera && ondi.espera.tipo === 'abrir' ? ondi.espera : null; try { abrirDeOndi(d); if (w) w.ok(d); } catch (er) { if (w) w.no(er); else { sonar('no'); avisar(er.message, 4500); } } return; }
  if (!ondi.espera) return;
  if (d.ondi === 'error') ondi.espera.no(Object.assign(new Error(String(d.texto || '')), { cancelado: !!d.cancelado || !d.texto }));
  else if (d.ondi === ondi.espera.tipo) ondi.espera.ok(d);
});
function abrirDeOndi(d) { const { P: p, imagen: im } = E.importar(d.datos); p.ondi = { id: String(d.id || ''), cliente: '' }; if (d.nombre) p.nombre = String(d.nombre).slice(0, 80);
  $('#dlg').open && $('#dlg').close(); abrirProyecto(p, im, true); sonar('listo'); avisar(`Abierto de Ondi: «${p.nombre}».`); }
// el mismo JSON del .ondicam; si con el plano pasa de 4,8 MB, el plano se achica (JPEG más chico) hasta que entre
async function datosParaOndi() {
  const o = JSON.parse(E.exportar(P, imagen)); delete o.proyecto.ondi; let txt = JSON.stringify(o);
  for (let i = 0, k = 0.8; txt.length > 4.8e6 && o.imagen && i < 6; i++, k *= 0.8) {
    const im = await new Promise((ok, no) => { const q = new Image(); q.onload = () => ok(q); q.onerror = no; q.src = imagen; }), cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
    const sx = cv.width / P.plano.fondo.w; o.imagen = cv.toDataURL('image/jpeg', 0.72); o.proyecto.plano.fondo = Object.assign({}, P.plano.fondo, { w: cv.width, h: cv.height, ppm: P.plano.fondo.ppm * sx }); txt = JSON.stringify(o); }
  if (txt.length > 4.8e6) throw new Error('El proyecto pesa demasiado para guardarlo en Ondi: achicá el plano.');
  return o;
}
async function ondiGuardar() {
  if (!enOndi) return;
  try { avisar('Guardando en Ondi…', 1800); const datos = await datosParaOndi(), mini = plano.miniPNG(60000);
    const espera = esperarOndi('guardado', 10 * 60000);   // si es nuevo, en Ondi se elige el cliente: puede tardar
    aOndi({ ondi: 'guardar', tipo: 'camaras', id: (P.ondi && P.ondi.id) || null, nombre: P.nombre, datos, mini });
    const r = await espera; P.ondi = { id: String(r.id), cliente: r.cliente ? String(r.cliente) : '' }; if (r.cliente && !P.cliente) P.cliente = String(r.cliente);
    if (typeof r.nombre === 'string' && r.nombre.trim() && r.nombre.trim() !== P.nombre) { P.nombre = r.nombre.trim().slice(0, 80); pintarTodo(); }   // el nombre que quedó en Ondi (se puede cambiar en su diálogo)
    guardarLuego(); sonar('listo'); avisar(r.cliente ? `Guardado en Ondi, en ${r.cliente}.` : 'Guardado en Ondi.');
  } catch (er) { if (er.cancelado) { $('#aviso').classList.remove('mostrar'); return; } sonar('no'); avisar(er.message || 'No se pudo guardar en Ondi.', 4500); } }
async function ondiLista() {
  if (!enOndi) return; const dlg = $('#dlg'); const fecha = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString('es-UY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); };
  dlg.innerHTML = `<div class="dc"><h2>Abrir de Ondi</h2><button class="btn-ico" data-c aria-label="Cerrar">${ico('cerrar')}</button></div><div class="dcu"><p class="nota" id="oEst">Buscando los proyectos guardados en Ondi…</p><div class="proyectos" id="oLista"></div></div>`;
  if (!dlg.open) dlg.showModal(); dlg.onkeydown = null;
  dlg.onclick = async e => { if (e.target === dlg || e.target.closest('[data-c]')) { dlg.close(); return; } const ab = e.target.closest('[data-ondi]'); if (!ab) return;
    $('#oEst').textContent = 'Abriendo…'; const espera = esperarOndi('abrir', 30000); aOndi({ ondi: 'abrir', id: ab.dataset.ondi });
    try { await espera; } catch (er) { if (!er.cancelado) { $('#oEst').textContent = er.message || 'No se pudo abrir.'; sonar('no'); } } };
  try { const espera = esperarOndi('lista', 20000); aOndi({ ondi: 'lista', tipo: 'camaras' }); const r = await espera, L = Array.isArray(r.items) ? r.items : [];
    if (!dlg.open) return; $('#oEst').textContent = L.length ? 'Guardados en tu cuenta de Ondi, con su cliente.' : 'Todavía no guardaste proyectos de cámaras en Ondi. Usá Archivo › Guardar en Ondi.';
    $('#oLista').innerHTML = L.map(x => `<div class="pcard" role="button" tabindex="0" data-ondi="${esc(x.id)}"><div class="min" style="${typeof x.mini === 'string' && /^data:image\/(png|jpeg);base64,/.test(x.mini) ? `background-image:url('${x.mini}')` : ''}"></div><b>${esc(x.nombre || 'Sin nombre')}</b><small>${esc(x.cliente || 'Sin cliente')}${x.fecha ? ' · ' + esc(fecha(x.fecha)) : ''}</small></div>`).join('');
    dlg.onkeydown = e => { const ab = e.target.closest && e.target.closest('[data-ondi]'); if (ab && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ab.click(); } };
  } catch (er) { if (!er.cancelado && dlg.open) { $('#oEst').textContent = er.message || 'No se pudo leer la lista de Ondi.'; sonar('no'); } }
}

/* ---------- la primera vez: una guía corta (cuatro pasos, se puede saltear, no vuelve a salir) ---------- */
const guia = (() => {
  const CLAVE = 'ondi.camaras.guia'; let i = 0, el = null, foco = null;
  // cada paso: título, texto con mouse, texto con el dedo, el botón que lo hace, y qué se resalta
  const PASOS = [
    ['Subí el plano', 'Arrastrá la imagen o el PDF del lugar arriba del plano (o Archivo › Subir el plano) y marcá la escala sobre algo que sepas cuánto mide. Las paredes del plano son solo una imagen: repasá con Pared (W) las que tapan la vista.',
      'Elegí la foto o el PDF del lugar y marcá la escala sobre algo que sepas cuánto mide. Después repasá con Pared lo que tapa la vista.', 'Subir el plano', () => $('#fPlano').click(), '#bArchivo'],
    ['Poné las cámaras', 'Con Cámara (C) hacé clic donde va y arrastrá hacia donde mira; cerca de una pared se pega sola. El color dice qué se ve: verde oscuro identifica, naranja apenas detecta.',
      'Apoyá el dedo donde va la cámara y arrastrá hacia donde mira; cerca de una pared se pega sola. Verde oscuro identifica, naranja apenas detecta.', 'Poner una cámara', () => elegirHerr('cam'), '[data-h="cam"]'],
    ['Pedí lo que quiere el cliente', 'Con Zona (Z) marcá la puerta, la caja o el portón y elegí «Identificar» o «Reconocer»: Ondi te dice si se cumple y cuánto. Tocá una cámara para ver lo que ve, con sus píxeles de verdad.',
      'Marcá la puerta, la caja o el portón y elegí «Identificar» o «Reconocer»: Ondi te dice si se cumple. Tocá una cámara para ver lo que ve.', 'Marcar una zona', () => elegirHerr('zona'), '[data-h="zona"]'],
    ['Grabación e informe', 'En la pestaña Grabación salen los discos, el grabador, el PoE y el cable. En Archivo › Informe para el cliente armás el PDF para mandarle.',
      'En Grabación salen los discos, el grabador, el PoE y el cable. En Archivo › Informe armás el PDF para el cliente.', 'Ver la grabación', () => { tab = 'grab'; pintarPanel(); hoja(true); }, '[data-t="grab"]']];
  const reencuadrar = () => { if (!plano.tocada) plano.ajustar(true); };   // el plano se corre para que la guía no lo tape
  const visto = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch (e) { return false; } };
  function pintar() { if (foco) foco.classList.remove('guia-foco'); const [t, xm, xd, bt, , sel] = PASOS[i], x = DEDO ? xd : xm; foco = document.querySelector(sel); if (foco && foco.offsetParent) foco.classList.add('guia-foco'); else foco = null;
    el.innerHTML = `<div class="gh"><span>${i + 1} de ${PASOS.length}</span><button class="btn-ico" data-g="no" aria-label="Cerrar la guía">${ico('cerrar')}</button></div><h3>${t}</h3><p>${x}</p>
      <div class="gp"><span class="puntos">${PASOS.map((_, k) => `<i${k === i ? ' class="si"' : ''}></i>`).join('')}</span>${i ? '<button class="btn sm fant" data-g="atras">Atrás</button>' : ''}<button class="btn sm" data-g="si">${i < PASOS.length - 1 ? 'Siguiente' : 'Listo'}</button><button class="btn sm pri" data-g="hacer">${bt}</button></div>`;
    el.querySelector('[data-g="hacer"]').focus({ preventScroll: true }); reencuadrar(); }
  function abrir() { if (!el) { el = document.createElement('div'); el.className = 'guia flot'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Primeros pasos'); $('#lienzo').appendChild(el);
      el.onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g; if (g === 'no') cerrar(); else if (g === 'hacer') { const f = PASOS[i][4]; if (i === PASOS.length - 1) cerrar(); f(); } else if (g === 'atras') { i = Math.max(0, i - 1); pintar(); } else if (i < PASOS.length - 1) { i++; pintar(); sonar('clic'); } else { cerrar(); sonar('listo'); } }; }
    i = 0; pintar(); }
  function cerrar() { if (foco) foco.classList.remove('guia-foco'); foco = null; if (el) { el.remove(); el = null; reencuadrar(); } try { localStorage.setItem(CLAVE, '1'); } catch (e) {} }
  return { abrir, cerrar, get abierta() { return !!el; }, get paso() { return i; }, siPrimera() { if (!visto()) abrir(); } };
})();

/* ---------- atajos ---------- */
const enCampo = e => e.target.closest && e.target.closest('input,select,textarea,[contenteditable]') && !(e.target.type === 'range' && /^[vhcwopamern?]$/i.test(e.key));
document.addEventListener('keydown', e => {
  if ($('#dlg').open || $('#dlgVista').open) return;
  if (guia.abierta && e.key === 'Escape') { guia.cerrar(); return; }
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { if (enCampo(e) && e.target.type !== 'range') return; e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); return; }
  if (mod && k === 'y') { e.preventDefault(); rehacer(); return; }
  if (mod && !e.shiftKey && ['p', 'e', 'o', 's'].includes(k) && enCampo(e)) { e.target.blur(); }   // los atajos de archivo andan también escribiendo en un campo (no son de texto)
  if (enCampo(e) && !(mod && ['p', 'e', 'o', 's'].includes(k))) return;
  if (mod && (k === 'c' || k === 'x')) { const L = plano.copia(); if (!L.length) return; e.preventDefault(); copiar(L); if (k === 'x') plano.borrarSel(); avisar(`${k === 'x' ? 'Cortado' : 'Copiado'}: ${L.length} ${L.length === 1 ? 'elemento' : 'elementos'}. Pegalo con ${CTRL} V donde esté el mouse, también en otro proyecto.`); return; }
  if (mod && k === 'v') { const L = copiado(); if (!L.length) return; e.preventDefault(); plano.pegar(L, plano.cursorM); return; }
  if (mod && k === 'd') { e.preventDefault(); plano.duplicar(); return; }
  if (mod && k === 'a') { e.preventDefault(); sel = new Set(['camaras', 'paredes', 'obstaculos', 'personas', 'vehiculos', 'zonas'].flatMap(q => P[q].map(o => o.id))); pintarPanel(); plano.pedir(); return; }
  if (mod && k === 'p') { e.preventDefault(); dlgInforme(); return; }
  if (mod && k === 'e') { e.preventDefault(); exportar(); return; }
  if (mod && k === 'o') { e.preventDefault(); dlgProyectos(); return; }
  if (mod && k === 's') { e.preventDefault(); guardarYa(); sonar('listo'); avisar('Guardado en este navegador. Para llevarlo a otra compu: Archivo › Exportar.'); return; }
  if (mod && (k === '=' || k === '+')) { e.preventDefault(); plano.zoomEn(1.25); return; }
  if (mod && k === '-') { e.preventDefault(); plano.zoomEn(0.8); return; }
  if (mod && k === '0') { e.preventDefault(); plano.verTodo(); return; }
  if (mod || e.altKey) return;
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) plano.espacio = true; return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { if (plano.borrarSel()) e.preventDefault(); return; }
  if (e.key === 'Escape') { if (!menu.hidden) { cerrarMenu(); return; } if (innerWidth <= 820 && $('#panel').classList.contains('abierto')) { hoja(false); return; } if (plano.escapar()) { pintarPanel(); } return; }
  if (e.key === 'Enter') { if (plano.herr === 'pared') { plano.terminarPared(); return; } if (camaraElegida()) { e.preventDefault(); vista.grande(); } return; }
  if (e.key.startsWith('Arrow')) { if (!sel.size) return; e.preventDefault(); const p = e.shiftKey ? 1 : 0.1, d = { ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p] }[e.key]; plano.empujar(d[0], d[1]); return; }
  if (e.shiftKey && (e.key === '!' || e.code === 'Digit1')) { plano.verTodo(); return; }
  if (k === 'm' && e.shiftKey) { dlgMosaico(); return; }
  if (k === 'r') { plano.girar(e.shiftKey ? -15 : 15); return; }
  if (k === 'n') { ponerMomento(P.momento === 'noche' ? 'dia' : 'noche'); return; }
  if (e.key === '?' || (e.shiftKey && k === '¿')) { dlgAyuda(); return; }
  if (e.key === '+' || e.key === '=') { plano.zoomEn(1.25); return; }
  if (e.key === '-') { plano.zoomEn(0.8); return; }
  if (TECLAS[k]) { elegirHerr(TECLAS[k]); }
});
document.addEventListener('keyup', e => { if (e.key === ' ') plano.espacio = false; });
window.addEventListener('blur', () => { plano.espacio = false; });

/* ---------- celular: el panel es una hoja que sube ---------- */
const panel = $('#panel'), asa = $('#asa');
function hoja(abrir) { if (innerWidth > 820) return; if (abrir === panel.classList.contains('abierto')) return; panel.classList.toggle('abierto', abrir); $('#app').classList.toggle('hoja-abierta', abrir);
  requestAnimationFrame(() => plano.ajustar(true)); }
let y0 = null, arrastro = false;
asa.addEventListener('pointerdown', e => { y0 = e.clientY; arrastro = false; asa.setPointerCapture(e.pointerId); });
asa.addEventListener('pointerup', e => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; if (Math.abs(d) > 30) { arrastro = true; hoja(d < 0); } });
asa.addEventListener('click', () => { if (arrastro) { arrastro = false; return; } hoja(!panel.classList.contains('abierto')); });

/* ---------- tema ---------- */
function aplicarTema(t) { const v = /oscuro|dark|noche/.test(t) ? 'dark' : /claro|light|dia/.test(t) ? 'light' : null; if (v) R.setAttribute('data-theme', v); else R.removeAttribute('data-theme'); plano.tema(); }
addEventListener('message', e => { const d = e.data; if (d && typeof d === 'object' && d.tema) aplicarTema(String(d.tema)); });
document.addEventListener('ut-tema', () => setTimeout(() => plano.tema(), 0));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => plano.tema());

/* ---------- arranque ---------- */
(async () => {
  let abierto = false;
  try { const id = localStorage.getItem('ondi.camaras.ultimo'); if (id) { const x = await E.leer(id); if (x && x.datos) { abrirProyecto(x.datos, x.imagen); abierto = true; } } } catch (e) {}
  if (!abierto) { try { const L = await E.lista(); if (L.length) { const x = await E.leer(L[0].id); abrirProyecto(x.datos, x.imagen); abierto = true; } } catch (e) {} }
  if (!abierto) abrirProyecto(E.proyectoEjemplo(), null, true);
  pintarZoom(); guia.siPrimera(); if (document.fonts) document.fonts.ready.then(() => plano.tema());
  window.__camaras = { get P() { return P; }, plano, vista, sel: () => sel, E, H, tiempos: { cobertura: plano.tiempos, vista: TV }, guia, datosGrab, get informe() { return ultimoInforme; }, ondiGuardar, ondiLista, dlgInforme };   // para las pruebas
  if (enOndi) aOndi({ ondi: 'listo', tipo: 'camaras' });
})();
