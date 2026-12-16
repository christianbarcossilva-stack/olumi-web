// Kliva beta · diseño «hilo» (16/12/2026): lo mismo que Ondi beta (menú en dos niveles, buscador de comandos Ctrl K, tarjetas de medida,
// escala de botones, vacíos que dicen qué hacer y el asistente común a la derecha), con la identidad de Kliva: su violeta, su vidrio y su puerta.
// Todo APAGADO de fábrica (regla del 14/11: lo estético se propone). Se prende con ?diseno=hilo (menú y botones), ?diseno=asistente (la burbuja),
// ?diseno=futuro (noche futurista: con el menú nuevo y de noche), ?diseno=todo (las tres) o ?diseno=normal (apaga todo); o en Mi empresa › Apariencia.
// Queda guardado en este navegador (kliva.diseno). La app le pasa lo que necesita por window.__klivaApp (una línea al final de index.html).
// Siempre prendido (no cambia cómo se ve nada): «Guardando…» cuando algo tarda más de un segundo.
// Fuente: este archivo y hilo-kliva.css van tal cual al repositorio de Kliva (ver el informe del 16/12, «Pasar a la fuente de la Mac»).
import { IC } from '../../motor/beta/iconos.js?v=2';
import { crearAsistente, parecido } from '../../asistente.js?v=2';

const K = window.__klivaApp;
const D = document.documentElement, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const celu = () => matchMedia('(max-width: 899px)').matches;

/* ---------- íconos propios de Kliva (trazo 1,8 sobre grilla de 24); el resto sale del juego común ---------- */
const KI = {
  gente: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c0-3.4 2.6-5.4 6-5.4s6 2 6 5.4"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 6M17.5 14.4c2.2.6 3.5 2.4 3.5 5.1"/>',
  visita: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c0-3.4 2.6-5.4 6-5.4 1.2 0 2.3.2 3.2.7"/><circle cx="17.5" cy="16.5" r="4"/><path d="M17.5 14.6v2l1.3 1.1"/>',
  licencia: '<path d="M6 3h9l4 4v6"/><path d="M6 3v18h6"/><path d="M14 3v5h5"/><circle cx="17" cy="17" r="2.6"/><path d="M15.6 19.2 15 22l2-1 2 1-.6-2.8"/>',
  registro: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8.5h8M8 12.5h8M8 16.5h4.5"/>',
  puerta: '<path d="M3 6h4M17 6h4M7 6v12M7 18A12 12 0 0 0 19 6"/>',
  vacio: '<path d="M4 9.5 12 5l8 4.5v9L12 23l-8-4.5z" stroke-dasharray="2.4 2.6"/><path d="M12 14v.01M12 10.5v1.5"/>',
  bajar: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
};
const ico = (k, s = 20) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${KI[k] || IC[k] || ''}</svg>`;
const kico = k => String(K.icon(k));   // los de la app (panel, eventos, personas…), con su animación de dibujo

/* ---------- qué está prendido ---------- */
const LLAVES = ['hilo', 'asistente', 'futuro'];
const OP = (() => { const o = { hilo: false, asistente: false, futuro: false }; let guardado = '';
  try { guardado = localStorage.getItem('kliva.diseno') || ''; } catch (e) {}
  const usar = v => { const t = String(v || '').toLowerCase().split(/[,\s+]+/).filter(Boolean); if (!t.some(x => LLAVES.includes(x) || x === 'todo' || x === 'normal')) return false;
    for (const k of LLAVES) o[k] = t.includes('todo') || t.includes(k); return true; };
  const q = new URLSearchParams(location.search).get('diseno');
  if (q != null && usar(q)) { try { localStorage.setItem('kliva.diseno', LLAVES.filter(k => o[k]).join(',')); } catch (e) {}
    // se saca de la dirección: así, al recargar, manda lo que se elija adentro (Apariencia)
    try { const u = new URL(location.href); u.searchParams.delete('diseno'); history.replaceState(history.state, '', u.toString()); } catch (e) {} }
  else usar(guardado);
  return o; })();
const guardar = () => { try { localStorage.setItem('kliva.diseno', LLAVES.filter(k => OP[k]).join(',')); } catch (e) {} };
let css = false;
function aplicar() {
  if ((OP.hilo || OP.asistente) && !css) { css = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('hilo-kliva.css?v=2', import.meta.url).href; document.head.appendChild(l); }
  D.classList.toggle('d-hilo', OP.hilo); D.classList.toggle('d-futuro', OP.hilo && OP.futuro); D.classList.toggle('d-asis', OP.asistente);
  pintar(); asis();
}

/* ---------- el mapa de Kliva: áreas (barra de íconos) y sus opciones ---------- */
const S = () => K.S;
const nombre = id => (id === 'visitas' ? 'Visitas registradas' : K.label(id));
function areas() {
  const hay = new Set(K.navItems().filter(n => n.id).map(n => n.id));
  const op = id => hay.has(id) || id === 'visitas' ? [{ id, t: nombre(id) }] : [];
  const tabs = v => { const g = S().view; S().view = v; let t = []; try { t = K.settingsTabs(); } finally { S().view = g; } return t.map(([id, n]) => ({ id: v, tab: id, t: n })); };
  const L = [
    { id: 'inicio', t: 'Inicio', ic: 'puerta', ops: [...op('panel'), ...op('plano')] },
    { id: 'registro', t: 'Registro', ic: 'registro', ops: [...op('eventos'), ...op('horario')] },
    { id: 'gente', t: 'Gente', ic: 'gente', ops: [...op('personas'), ...(K.canPeople() ? op('visitas') : []), ...op('niveles')] },
    { id: 'empresa', t: 'Empresa', ic: 'edificio', ops: [...op('equipos'), ...op('integraciones'), { id: 'ajustes', t: K.label('ajustes'), sub: tabs('ajustes') }] },
  ];
  if (K.isInstaller()) L.push({ id: 'instaladora', t: 'Instaladora', ic: 'maletin', ops: tabs('instaladora') });
  return L;
}
const areaDe = v => areas().find(a => a.ops.some(o => o.id === v)) || areas()[0];
const actual = () => S().view;
const tabActual = () => { try { return K.settingsTabs().find(t => t[0] === S().settingsTab)?.[0] || K.settingsTabs()[0][0]; } catch (e) { return ''; } };
function ir(o) {
  if (o.tab) { S().settingsTab = o.tab; S().companyOpen = null; if (actual() === o.id) { K.render(); pintar(); } else location.hash = o.id; return; }
  if (actual() === o.id) return; location.hash = o.id;
}
const ultima = {};   // la última pantalla de cada área: tocar el área vuelve ahí

/* ---------- el menú: compu (barra de íconos + opciones) y celular (barra de áreas abajo + opciones arriba) ---------- */
const opHTML = o => {
  const cur = o.tab ? (actual() === o.id && tabActual() === o.tab) : actual() === o.id;
  const ic = o.tab ? '' : o.id === 'visitas' ? ico('visita') : kico(o.id);
  return `<button type="button" class="hk-op${o.tab ? ' hk-tab' : ''}" data-hk-ir="${esc(o.id)}"${o.tab ? ` data-hk-tab="${esc(o.tab)}"` : ''}${cur ? ' aria-current="page"' : ''}>${ic}<span>${esc(o.t)}</span></button>`;
};
function pintar() {
  const app = $('#app'); if (!app || !K.S.me) return;
  let nav = $('#hk-nav'), bar = $('#hk-bar'), ops = $('#hk-ops');
  if (!OP.hilo) { nav?.remove(); bar?.remove(); ops?.remove(); $('#hk-miga')?.remove(); return; }
  const A = areas(), a = areaDe(actual()); ultima[a.id] = { id: actual(), tab: a.ops.find(o => o.tab && o.id === actual()) ? tabActual() : undefined };
  if (!nav) { nav = document.createElement('div'); nav.id = 'hk-nav'; nav.className = 'hk-nav'; app.prepend(nav); }
  const noche = D.dataset.mode === 'dark', yo = S().me;
  const mini = (() => { try { return localStorage.getItem('kliva.nav') === 'mini'; } catch (e) { return false; } })();
  nav.dataset.mini = mini ? '1' : '';
  const html = `<nav class="hk-rail" aria-label="Áreas">
      <a class="hk-logo" href="#panel" aria-label="Kliva, ir al panel">${$('.side .mark')?.outerHTML || ''}</a>
      ${A.map(x => `<button type="button" class="hk-area" data-hk-area="${x.id}"${x.id === a.id ? ' aria-current="true"' : ''} title="${esc(x.t)}">${ico(x.ic, 22)}<span>${esc(x.t)}</span></button>`).join('')}
      <span class="hk-sp"></span>
      <button type="button" class="hk-area hk-chico" data-action="palette" title="Buscar o ir a… (${MAC ? '⌘K' : 'Ctrl K'})">${ico('buscar', 20)}<span>Buscar</span></button>
      <button type="button" class="hk-area hk-chico" data-action="night" role="switch" aria-checked="${noche}" title="${noche ? 'Pasar a día' : 'Pasar a noche'}">${ico(noche ? 'sol' : 'luna', 20)}<span>${noche ? 'Día' : 'Noche'}</span></button>
      <button type="button" class="hk-yo" data-action="account" title="Mi cuenta" aria-label="Mi cuenta"><span class="avatar sm">${esc(K.initials(yo.name))}</span></button>
    </nav>
    <aside class="hk-sub" aria-label="${esc(a.t)}">
      <div class="hk-sub-cab"><div><b>${esc(a.t)}</b><small>${esc(K.isGlobal() ? S().org : (K.viewCompany()?.name ?? S().org))}</small></div>
        <button type="button" class="hk-plegar" data-hk-plegar aria-label="${mini ? 'Mostrar las opciones' : 'Achicar el menú'}" title="${mini ? 'Mostrar las opciones' : 'Achicar el menú'}">${ico('atras', 18)}</button></div>
      ${K.canSwitch() ? `<button type="button" class="hk-lugar" data-action="scope" title="Elegir empresa y lugar">${kico('empresa')}<span><b>${esc(K.scopeTitle())}</b><small>${esc(K.scopeSub())}</small></span>${kico('updown')}</button>` : ''}
      <div class="hk-ops-l">${a.ops.map(o => o.sub ? `${opHTML(o)}<div class="hk-subops">${o.sub.map(opHTML).join('')}</div>` : opHTML(o)).join('')}</div>
      <p class="hk-pista">${esc(MAC ? '⌘K' : 'Ctrl K')} busca personas, puertas, equipos y pantallas.</p>
    </aside>`;
  if (nav.__h !== html) { nav.__h = html; nav.innerHTML = html; }
  // celular: barra de áreas abajo y las opciones del área arriba
  if (!bar) { bar = document.createElement('nav'); bar.id = 'hk-bar'; bar.className = 'hk-bar'; bar.setAttribute('aria-label', 'Áreas'); app.appendChild(bar); }
  const hb = A.map(x => `<button type="button" class="hk-area" data-hk-area="${x.id}"${x.id === a.id ? ' aria-current="true"' : ''}>${ico(x.ic, 22)}<span>${esc(x.t)}</span></button>`).join('');
  if (bar.__h !== hb) { bar.__h = hb; bar.innerHTML = hb; }
  const top = $('.stage > .top');
  if (top) {
    if (!ops || ops.previousElementSibling !== top) { ops?.remove(); ops = document.createElement('nav'); ops.id = 'hk-ops'; ops.className = 'hk-opsc'; ops.setAttribute('aria-label', 'Opciones'); top.after(ops); }
    const lista = a.ops.flatMap(o => o.sub && actual() === o.id ? o.sub : o.sub ? [o] : [o]);
    const ho = lista.map(opHTML).join('') + (a.id === 'empresa' || (a.id === 'instaladora') ? `<button type="button" class="hk-op" data-action="account">${ico('persona')}<span>Mi cuenta</span></button>` : '');
    if (ops.__h !== ho) { ops.__h = ho; ops.innerHTML = ho; }
    ops.hidden = lista.length < 2 && !(a.id === 'empresa' || a.id === 'instaladora');
    const cur = $('[aria-current="page"]', ops); if (cur && celu()) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // dónde estás, arriba (compu)
    let miga = $('#hk-miga'); if (!miga) { miga = document.createElement('span'); miga.id = 'hk-miga'; miga.className = 'hk-miga'; $('#top-title')?.before(miga); }
    const m = a.t === K.label(actual()) ? '' : `${esc(a.t)} <span aria-hidden="true">›</span>`;   // «Instaladora › Instaladora» no if (miga.__h !== m) { miga.__h = m; miga.innerHTML = m; }
    if (actual() === 'visitas') { const t = $('#top-title'), n = nombre('visitas'), tr = window.idiomas ? idiomas.traducir(n) : n; if (t && t.textContent !== n && t.textContent !== tr) t.textContent = n; }   // idiomas.js lo traduce después: no pelear con eso
  }
  botonPrincipal();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-hk-area],[data-hk-ir],[data-hk-plegar]'); if (!t || !OP.hilo) return;
  e.preventDefault();
  if (t.dataset.hkPlegar != null) { const n = $('#hk-nav'), mini = n.dataset.mini !== '1'; try { mini ? localStorage.setItem('kliva.nav', 'mini') : localStorage.removeItem('kliva.nav'); } catch (x) {} const ap = $('#app'); if (ap) ap.dataset.nav = mini ? 'mini' : 'open'; n.__h = ''; pintar(); return; }
  if (t.dataset.hkArea) { const a = areas().find(x => x.id === t.dataset.hkArea); if (!a) return;
    if (a.id === areaDe(actual()).id && celu()) return K.palette.open();   // en el celular, tocar el área en la que estás abre el buscador
    const u = ultima[a.id], o = u && a.ops.some(x => x.id === u.id) ? u : (a.ops[0].sub ? a.ops[0].sub[0] : a.ops[0]);
    // en la compu, con el menú achicado, tocar un área abre sus opciones al costado
    const n = $('#hk-nav'); if (n && n.dataset.mini === '1' && !celu()) { try { localStorage.removeItem('kliva.nav'); } catch (x) {} n.__h = ''; }
    return ir(o); }
  if (t.dataset.hkIr) ir({ id: t.dataset.hkIr, tab: t.dataset.hkTab });
}, true);

/* ---------- el botón principal de cada pantalla: con su palabra en la compu ---------- */
function botonPrincipal() {
  const b = $('#primary .round.pri'); if (!b) return;
  if (!OP.hilo) { $('.hk-pri-t', b)?.remove(); return; }
  const t = b.getAttribute('aria-label') || ''; let s = $('.hk-pri-t', b);
  if (!s) { s = document.createElement('span'); s.className = 'hk-pri-t'; b.appendChild(s); }
  if (s.textContent !== t) s.textContent = t;
}

/* ---------- tarjetas de medida arriba de cada pantalla ---------- */
const pct = (n, de) => de ? Math.max(0, Math.min(100, Math.round(n / de * 100))) : 0;
const medida = ({ t, n, de, s, tono, ir, accion, dato, ic }) => `<button type="button" class="hk-med"${ir ? ` data-hk-ir="${ir}"` : ''}${accion ? ` data-action="${accion}"` : ''}${dato ? ` ${dato}` : ''}${tono ? ` data-tono="${tono}"` : ''}>
  <span class="hk-med-t">${ic ? ico(ic, 16) : ''}${esc(t)}</span><span class="hk-med-n"><b>${esc(n)}</b>${de != null ? `<small>de ${esc(de)}</small>` : ''}</span>
  ${de != null ? `<span class="hk-med-barra" aria-hidden="true"><i style="width:${pct(+n, +de)}%"></i></span>` : ''}${s ? `<span class="hk-med-s">${esc(s)}</span>` : ''}<span class="hk-med-ir" aria-hidden="true">${ico('derecha', 16)}</span></button>`;
const fila = L => `<div class="hk-meds" role="group" aria-label="Resumen">${L.join('')}</div>`;
const MEDIDAS = {
  panel: () => { const o = S().overview; if (!o) return '';
    const off = o.devices.total - o.devices.online, adentro = S().presence.length;
    return fila([
      medida({ t: 'Equipos en línea', n: o.devices.online, de: o.devices.total, tono: off ? 'deny' : 'pass', s: off ? `${off} sin conexión` : 'Todos andando', ir: 'equipos', ic: 'equipos' }),
      medida({ t: 'Puertas abiertas', n: o.doors.open, de: o.doors.total, tono: o.doors.open ? 'warn' : 'pass', s: o.doors.open ? 'Mirá cuáles en el plano' : 'Todas cerradas', ir: 'plano', ic: 'puerta' }),
      medida({ t: 'Personas adentro', n: adentro, de: o.people, s: 'Según las pasadas de hoy', ir: 'personas', ic: 'gente' }),
      medida({ t: 'Accesos hoy', n: o.today.granted, s: o.today.denied ? `${o.today.denied} rechazos` : 'Sin rechazos', tono: o.today.denied ? 'warn' : '', ir: 'eventos', ic: 'registro' }),
    ]); },
  personas: () => { const P = S().people || []; if (!P.length) return '';
    const act = P.filter(p => p.active), vis = P.filter(p => p.kind === 'visit'), vAct = vis.filter(p => p.active).length, foto = P.filter(p => p.has_face).length, des = P.length - act.length;
    return fila([
      medida({ t: 'Habilitadas', n: act.length, de: P.length, tono: 'pass', s: des ? `${des} deshabilitadas o que se fueron` : 'Todas habilitadas', accion: 'people-type', dato: 'data-id="all"', ic: 'gente' }),
      medida({ t: 'Visitas con acceso', n: vAct, s: `${vis.length} visitas en total`, accion: 'people-type', dato: 'data-id="visit"', ic: 'visita' }),
      medida({ t: 'Con foto para rostro', n: foto, de: P.length, s: 'Para los equipos de rostro', ic: 'foto' }),
      ...(K.canPeople() ? [medida({ t: 'Visitas registradas', n: VIS.filter(v => v.estado === 'espera').length, s: 'Esperan con su enlace', ir: 'visitas', ic: 'enlace' })] : []),
    ]); },
  equipos: () => { const E = S().devices || []; if (!E.length) return ''; const l = S().license, on = E.filter(d => d.status === 'online').length, sy = S().overview?.sync || {};
    return fila([
      medida({ t: 'En línea', n: on, de: E.length, tono: on < E.length ? 'deny' : 'pass', s: on < E.length ? `${E.length - on} sin conexión` : 'Todos andando', ic: 'equipos' }),
      ...(l && l.maxDevices ? [medida({ t: 'Lugar en la licencia', n: E.length, de: l.maxDevices, tono: E.length >= l.maxDevices ? 'deny' : '', s: diasTexto(l) || `Plan ${l.plan}`, ...(K.isInstaller() ? { ir: 'instaladora', dato: 'data-hk-tab="instalacion"' } : {}), ic: 'licencia' })] : []),
      medida({ t: 'Altas por enviar', n: (sy.pending || 0) + (sy.error || 0), tono: sy.error ? 'deny' : sy.pending ? 'warn' : 'pass', s: sy.error ? `${sy.error} no llegaron` : sy.pending ? 'Se mandan solas al volver' : 'Todo al día', ic: 'subir' }),
    ]); },
  eventos: () => { const o = S().overview; if (!o) return '';
    return fila([
      medida({ t: 'Accesos hoy', n: o.today.granted, tono: 'pass', s: 'Pasadas con permiso', accion: 'event-group', dato: 'data-id="access"', ic: 'check' }),
      medida({ t: 'Rechazos hoy', n: o.today.denied, tono: o.today.denied ? 'warn' : '', s: o.today.denied ? 'Ver cada intento' : 'Ninguno', accion: 'event-group', dato: 'data-id="denied"', ic: 'cerrar' }),
      medida({ t: 'Alertas hoy', n: o.today.alerts, tono: o.today.alerts ? 'deny' : '', s: o.today.alerts ? 'Puerta forzada o abierta de más' : 'Ninguna', accion: 'event-group', dato: 'data-id="alerts"', ic: 'campana' }),
    ]); },
};
const conHead = (out, extra) => { const s = String(out); if (!extra) return s; const i = s.indexOf('</header>'); return i < 0 ? extra + s : s.slice(0, i + 9) + extra + s.slice(i + 9); };
for (const v of Object.keys(MEDIDAS)) { const orig = K.views[v]; if (!orig) continue; K.views[v] = () => { const out = orig(); return OP.hilo ? K.raw(conHead(out, MEDIDAS[v]())) : out; }; }

/* ---------- licencia: cuántos días le quedan ---------- */
function dias(l) { if (!l || !l.expires) return null; return Math.ceil((l.expires - Date.now()) / 864e5); }
function diasTexto(l) { const d = dias(l); if (d == null) return ''; return d < 0 ? 'Venció' : d === 0 ? 'Vence hoy' : d === 1 ? 'Queda 1 día' : `Quedan ${d} días`; }
{ const orig = K.settings.instalacion; if (orig) K.settings.instalacion = () => { const out = orig(); if (!OP.hilo) return out; const l = S().license, d = dias(l); if (d == null) return out;
  const total = 365, tono = d < 0 ? 'deny' : d <= 30 ? 'warn' : 'pass', usados = (S().devices || []).length;
  const card = fila([
    medida({ t: 'Licencia', n: d < 0 ? 0 : d, s: d < 0 ? 'Venció: los equipos siguen, pero no se suman nuevos' : `Vence el ${K.dateFormat.format(l.expires)}`, tono, ic: 'licencia', dato: 'data-hk-nada' }),
    ...(l.maxDevices ? [medida({ t: 'Equipos', n: usados, de: l.maxDevices, s: `Plan ${l.plan}`, tono: usados >= l.maxDevices ? 'deny' : '', ir: 'equipos', ic: 'equipos' })] : []),
  ]).replace('<b>' + (d < 0 ? 0 : d) + '</b>', `<b>${d < 0 ? 0 : d}</b><small>${d === 1 ? 'día' : 'días'}</small>`);
  void total; return K.raw(card + String(out)); }; }

/* ---------- visitas registradas de antemano (solo la pantalla, con datos inventados) ---------- */
const hoy = (h, m = 0, dd = 0) => { const x = new Date(); x.setDate(x.getDate() + dd); x.setHours(h, m, 0, 0); return x.getTime(); };
const codigo = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const VIS = [
  { id: 'v1', nombre: 'Lucía Fernández', empresa: 'Estudio contable del Sur', a: 'Ana Núñez', cuando: hoy(10, 30), hasta: hoy(12, 30), motivo: 'Reunión', estado: 'espera', cod: 'K7Q2M9' },
  { id: 'v2', nombre: 'Pablo Ríos', empresa: 'Fumigaciones Litoral', a: 'Mantenimiento', cuando: hoy(14, 0), hasta: hoy(17, 0), motivo: 'Fumigación mensual', estado: 'espera', cod: 'P4D8XA' },
  { id: 'v3', nombre: 'Sofía Bentancur', empresa: 'Transportes Arena', a: 'Logística', cuando: hoy(8, 15), hasta: hoy(9, 0), motivo: 'Retiro de mercadería', estado: 'llego', cod: 'S2H6RT' },
  { id: 'v4', nombre: 'Martín Olmos', empresa: 'Técnica Frío', a: 'Bruno Castro', cuando: hoy(9, 0, 1), hasta: hoy(13, 0, 1), motivo: 'Service de cámaras de frío', estado: 'espera', cod: 'M9T3LC' },
  { id: 'v5', nombre: 'Carla Duarte', empresa: 'Particular', a: 'Recursos humanos', cuando: hoy(16, 0, -1), hasta: hoy(17, 0, -1), motivo: 'Entrevista', estado: 'vencio', cod: 'C5W1NE' },
];
const enlace = v => `https://unitytech.uy/kliva/visita/?c=DEMO-${v.cod}`;
const hora = t => new Date(t).toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dia = t => { const d = new Date(t), h = new Date(); const dd = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(h).setHours(0, 0, 0, 0)) / 864e5);
  return dd === 0 ? 'Hoy' : dd === 1 ? 'Mañana' : dd === -1 ? 'Ayer' : d.toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'short' }); };
const ESTV = { espera: ['Esperando', 'accent'], llego: ['Llegó', 'pass'], vencio: ['No vino', ''] };
K.views.visitas = () => {
  const L = [...VIS].sort((x, y) => (x.estado === 'vencio') - (y.estado === 'vencio') || x.cuando - y.cuando), esp = VIS.filter(v => v.estado === 'espera').length;
  return K.raw(`<header class="view-head plain"><div><h1>Visitas registradas</h1><p class="lede">Anotá la visita antes de que llegue: le mandás el enlace y entra con el código, sin esperar en portería.</p></div></header>
  ${fila([medida({ t: 'Esperando', n: esp, s: 'Con el enlace mandado', ic: 'visita', dato: 'data-hk-nada' }), medida({ t: 'Llegaron hoy', n: VIS.filter(v => v.estado === 'llego').length, tono: 'pass', s: 'Entraron con su código', ic: 'check', dato: 'data-hk-nada' }), medida({ t: 'No vinieron', n: VIS.filter(v => v.estado === 'vencio').length, s: 'El enlace venció solo', ic: 'reloj', dato: 'data-hk-nada' })])}
  <p class="notice hk-muestra">${ico('chispa', 16)} Pantalla de muestra con visitas inventadas: todavía no guarda ni manda nada.</p>
  <section class="card flush"><div class="card-head"><h2>Próximas y de hoy<small>${esc(K.count(VIS.length, 'visita', 'visitas'))}</small></h2></div>
  ${L.length ? `<ul class="rows">${L.map(v => `<li><button class="row" type="button" data-action="hk-visita" data-id="${v.id}"><span class="avatar${v.estado === 'vencio' ? ' idle' : ''}">${esc(K.initials(v.nombre))}</span>
    <span class="row-main"><strong>${esc(v.nombre)}</strong><span>${esc(v.empresa)} · visita a ${esc(v.a)} · ${esc(v.motivo)}</span></span>
    <span class="row-side"><span>${esc(dia(v.cuando))}, ${hora(v.cuando)} a ${hora(v.hasta)}</span><span class="chip"${ESTV[v.estado][1] ? ` data-tone="${ESTV[v.estado][1]}"` : ''}>${ESTV[v.estado][0]}</span></span></button></li>`).join('')}</ul>`
    : vacioHTML('visita', 'Todavía no hay visitas registradas', 'Registrá una visita y mandale el enlace por WhatsApp o correo.', [['Registrar visita', 'hk-visita-nueva', 'pri']])}</section>`);
};
K.PRIMARY.visitas = () => K.canPeople() && ['Registrar visita', 'hk-visita-nueva', 'plus'];
K.actions['hk-visita-nueva'] = () => K.sheet.open('Registrar visita', K.raw(`<form class="form" data-form="hk-visita">
  <label class="field"><span>Nombre y apellido</span><input name="nombre" required autocomplete="off" placeholder="Como figura en su documento"></label>
  <label class="field"><span>Empresa de la que viene</span><input name="empresa" autocomplete="off" placeholder="Empresa o particular"></label>
  <label class="field"><span>A quién visita</span><input name="a" autocomplete="off" placeholder="Una persona o un sector"></label>
  <label class="field"><span>Qué viene a hacer</span><input name="motivo" autocomplete="off" placeholder="Reunión, entrega, service…"></label>
  <label class="field"><span>Llega</span><input type="datetime-local" name="cuando" required></label>
  <label class="field"><span>Vale hasta</span><input type="datetime-local" name="hasta" required></label>
  <p class="hint">El enlace y el código valen solo en ese horario. Después, la visita se da de baja sola.</p>
  <p class="form-error" role="alert"></p><button class="btn pri" type="submit">Registrar y ver el enlace</button></form>`));
const local = t => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
document.addEventListener('focusin', e => { const f = e.target.closest?.('form[data-form="hk-visita"]'); if (!f || f.__ok) return; f.__ok = 1; if (!f.cuando.value) f.cuando.value = local(hoy(new Date().getHours() + 1)); if (!f.hasta.value) f.hasta.value = local(hoy(new Date().getHours() + 3)); });
K.forms['hk-visita'] = async (_f, v) => {
  const c = new Date(v.cuando).getTime(), h = new Date(v.hasta).getTime();
  if (!(h > c)) throw new Error('«Vale hasta» tiene que ser después de la llegada.');
  const x = { id: 'v' + Date.now(), nombre: v.nombre.trim(), empresa: v.empresa.trim() || 'Particular', a: v.a.trim() || 'Portería', motivo: v.motivo.trim() || 'Visita', cuando: c, hasta: h, estado: 'espera', cod: codigo() };
  VIS.push(x); K.sheet.close(); if (actual() === 'visitas') K.render(); else location.hash = 'visitas'; K.toast('Visita registrada'); setTimeout(() => K.actions['hk-visita']({ dataset: { id: x.id } }), 120);
};
K.actions['hk-visita'] = el => { const v = VIS.find(x => x.id === el.dataset.id); if (!v) return; const u = enlace(v);
  K.sheet.open(v.nombre, K.raw(`<div class="stack" style="gap:16px">
    <dl class="facts"><dt>Viene de</dt><dd>${esc(v.empresa)}</dd><dt>Visita a</dt><dd>${esc(v.a)}</dd><dt>Qué viene a hacer</dt><dd>${esc(v.motivo)}</dd><dt>Cuándo</dt><dd>${esc(dia(v.cuando))}, ${hora(v.cuando)} a ${hora(v.hasta)}</dd><dt>Código</dt><dd class="mono" data-noi18n>${esc(v.cod)}</dd></dl>
    <div class="hk-qr" data-noi18n>${K.qrSvg ? String(K.qrSvg(u)) : ''}</div>
    <p class="hint">Enlace de muestra: en la demostración no abre nada. En la portería se escanea el código o se escribe.</p>
    <div class="hk-enlace"><span class="mono" data-noi18n>${esc(u)}</span><button class="btn" type="button" data-action="copy" data-text="${esc(u)}">${ico('enlace', 18)}<span>Copiar el enlace</span></button></div>
    ${v.estado === 'espera' ? `<button class="btn" type="button" data-action="hk-visita-baja" data-id="${v.id}">Cancelar la visita</button>` : ''}</div>`)); };
K.actions['hk-visita-baja'] = el => { const i = VIS.findIndex(x => x.id === el.dataset.id); if (i >= 0) VIS.splice(i, 1); K.sheet.close(); K.render(); K.toast('Visita cancelada'); };

/* ---------- vacíos que dicen qué hacer ---------- */
function vacioHTML(ic, t, s, botones = []) {
  return `<div class="hk-vacio" data-hk-vacio><span class="hk-vacio-ic">${ico(ic, 26)}</span><b>${esc(t)}</b>${s ? `<p>${esc(s)}</p>` : ''}${botones.length ? `<div class="hk-vacio-b">${botones.map(([n, a, cl, extra]) => `<button type="button" class="btn${cl ? ' ' + cl : ''}" data-action="${a}"${extra ? ' ' + extra : ''}>${esc(n)}</button>`).join('')}</div>` : ''}</div>`;
}
const VACIO = {   // por pantalla: qué ícono, y qué botones según lo que puede hacer la persona
  personas: () => (S().peopleQ ? [['Quitar la búsqueda', 'people-q-clear', '']] : []).concat(K.canPeople() ? [['Agregar persona', 'person-new', 'pri'], ['Cargar desde una planilla', 'import-open', '']] : []),
  niveles: () => K.isAdmin() ? [['Nueva zona', 'level-new', 'pri']] : [],
  equipos: () => K.isAdmin() ? [['Agregar equipo', 'device-new', 'pri']] : [],
  integraciones: () => K.isAdmin() ? [['Nueva conexión', 'hook-new', 'pri']] : [],
  eventos: () => S().eventGroup !== 'all' ? [['Ver todo', 'event-group', '', 'data-id="all"']] : [],
  panel: () => [],
  horario: () => K.canPeople() ? [['Ir a Personas', 'hk-ir-personas', '']] : [],
};
K.actions['hk-ir-personas'] = () => { location.hash = 'personas'; };
const ICV = { personas: 'gente', niveles: 'zona', equipos: 'equipos', integraciones: 'enlace', eventos: 'registro', panel: 'puerta', horario: 'reloj', visitas: 'visita' };
function vacios() {
  if (!OP.hilo) return; const v = $('#view'); if (!v) return;
  // personas: una búsqueda sin resultado dice eso arriba (si no, solo se ven las columnas vacías con su explicación)
  const pl = $('#people-list', v), q = (S().peopleQ || '').trim();
  if (pl && actual() === 'personas' && q && !(S().people || []).length && !$('.hk-vacio', pl)) pl.insertAdjacentHTML('afterbegin', vacioHTML('buscar', `Nadie coincide con «${q}»`, 'Probá con otra parte del nombre, el legajo, la tarjeta o la empresa.', [['Quitar la búsqueda', 'people-q-clear', ''], ...(K.canPeople() ? [['Agregar persona', 'person-new', 'pri']] : [])]));
  for (const e of $$('p.empty, li.empty, .col-empty', v)) {
    if (e.dataset.hk || /Cargando/.test(e.textContent)) continue; e.dataset.hk = '1'; e.classList.add('hk-vacio-t');
    const chico = e.classList.contains('col-empty') || e.closest('.sheet,.picker-list,.col');
    e.insertAdjacentHTML('afterbegin', ico(chico ? 'vacio' : ICV[actual()] || 'vacio', chico ? 18 : 24));
    const B = !chico && (VACIO[actual()]?.() || []);
    if (B && B.length && !e.closest('#feed') && !e.parentElement.querySelector('.hk-vacio-b')) e.insertAdjacentHTML('afterend', `<div class="hk-vacio-b">${B.map(([n, a, cl, extra]) => `<button type="button" class="btn${cl ? ' ' + cl : ''}" data-action="${a}"${extra ? ' ' + extra : ''}>${esc(n)}</button>`).join('')}</div>`);
  }
}

/* ---------- buscador de comandos (Ctrl K): pantallas con sinónimos y acciones ---------- */
const SIN = { panel: ['inicio', 'tablero', 'resumen', 'puertas', 'home', 'dashboard', 'doors', 'inicio painel', 'portas'], plano: ['mapa', '3d', 'maqueta', 'planta', 'map', 'floor plan', 'mapa'], eventos: ['registro', 'historial', 'accesos', 'rechazos', 'alertas', 'movimientos', 'events', 'log', 'history', 'access', 'denied', 'eventos', 'histórico'],
  horario: ['asistencia', 'turnos', 'feriados', 'marcas', 'reloj', 'llegadas tarde', 'schedule', 'attendance', 'shifts', 'holidays', 'timesheet', 'horário', 'ponto', 'turnos'], personas: ['gente', 'empleados', 'personal', 'tarjetas', 'invitados', 'contratistas', 'proveedores', 'people', 'staff', 'employees', 'cards', 'pessoas', 'funcionários'],
  visitas: ['visita', 'invitado', 'enlace', 'qr', 'agendar', 'pre registro', 'visitors', 'visit', 'guest', 'link', 'visitantes'], niveles: ['zonas', 'niveles de acceso', 'permisos de puertas', 'zones', 'access levels', 'zonas'], equipos: ['dispositivos', 'relojes', 'lectores', 'controladoras', 'porteros', 'zkteco', 'hikvision', 'dahua', 'intelbras', 'control id', 'devices', 'readers', 'controllers', 'terminals', 'dispositivos', 'equipamentos'],
  integraciones: ['conexiones', 'webhooks', 'claves', 'api', 'olumi', 'ondi', 'connections', 'integrations', 'keys', 'conexões', 'integrações'], ajustes: ['mi empresa', 'apariencia', 'lugares', 'usuarios', 'color', 'idioma', 'my company', 'settings', 'appearance', 'minha empresa', 'aparência'],
  instaladora: ['clientes', 'licencia', 'seguridad', 'copias', 'respaldo', 'bitacora', 'servidor', 'installer', 'clients', 'license', 'backup', 'licença', 'instaladora'] };
const destinosTodos = () => areas().flatMap(a => a.ops.flatMap(o => o.sub ? [o, ...o.sub.map(x => ({ ...x, t: `${o.t} › ${x.t}` }))] : [o]).map(o => ({ ...o, area: a.t })));
const COMANDOS = () => [
  ...(K.canPeople() ? [{ t: 'Agregar persona', claves: ['nueva persona', 'alta', 'agregar persona', 'dar de alta'], ic: 'mas', hacer: () => K.actions['person-new']() },
    { t: 'Registrar una visita', claves: ['registrar visita', 'nueva visita', 'visita', 'agendar visita'], ic: 'visita', hacer: () => { location.hash = 'visitas'; setTimeout(() => K.actions['hk-visita-nueva'](), 200); } }] : []),
  ...(K.canOperate() ? [{ t: 'Abrir una puerta', claves: ['abrir puerta', 'abrir una puerta', 'abri la puerta'], ic: 'puerta', hacer: () => K.palette.open('doors') }] : []),
  { t: 'Bajar la planilla de eventos', claves: ['planilla de eventos', 'descargar eventos', 'exportar eventos'], ic: 'bajar', hacer: () => { location.hash = 'eventos'; setTimeout(() => K.actions['events-download']?.(), 300); } },
  { t: 'Bajar la planilla de horario', claves: ['planilla de horario', 'descargar horario', 'exportar horario', 'marcas'], ic: 'bajar', hacer: () => { location.hash = 'horario'; setTimeout(() => K.actions['horario-download']?.(), 300); } },
  { t: D.dataset.mode === 'dark' ? 'Pasar a modo día' : 'Pasar a modo noche', claves: ['modo noche', 'modo dia', 'oscuro', 'claro', 'noche', 'dia'], ic: D.dataset.mode === 'dark' ? 'sol' : 'luna', hacer: () => { K.actions.night(); pintar(); } },
  { t: 'Mi cuenta', claves: ['mi cuenta', 'contraseña', 'dos pasos', 'sesiones'], ic: 'persona', hacer: () => K.actions.account() },
  ...(OP.asistente && ASIS ? [{ t: 'Abrir el asistente', claves: ['asistente', 'ayuda'], ic: 'chispa', hacer: () => ASIS.abrir() }] : []),
];
{ const P = K.palette, orig = P.render.bind(P);
  P.render = function () {
    orig(); if (!OP.hilo || this.mode !== 'all') return;
    const raw = $('#palette-q').value.trim(); const extra = [];
    const D2 = raw ? destinosTodos().map(d => ({ d, p: parecido(raw, d.t, SIN[d.id] || [], d.area) })).filter(x => x.p).sort((a, b) => b.p - a.p).map(x => x.d) : [];
    const C = COMANDOS().map(c => ({ c, p: raw ? parecido(raw, c.t, c.claves) : 1 })).filter(x => x.p).sort((a, b) => b.p - a.p).slice(0, raw ? 4 : 5).map(x => x.c);
    // las pantallas que ya trae la app no se repiten; se suman las que encontró por sinónimo (y Visitas registradas)
    const ya = new Set(this.items.filter(i => i.icon && !i.key).map(i => i.title));
    const nuevos = D2.filter(d => !ya.has(d.t)).slice(0, 4).map(d => ({ icon: null, ic: d.id === 'visitas' ? 'visita' : 'ir', title: d.t, sub: d.area, run: () => ir(d) }));
    if (nuevos.length) extra.push(['Pantallas', nuevos]);
    if (C.length) extra.push(['Acciones', C.map(c => ({ ic: c.ic, title: c.t, run: c.hacer }))]);
    if (!extra.length) return;
    const ul = $('#palette-list'); if (!this.items.length) ul.innerHTML = '';
    // «Buscar «…» en Personas» (lo último que pone la app) queda al final
    const fin = raw && this.items.length && /^Buscar «/.test(this.items[this.items.length - 1].title) ? this.items.length - 1 : -1;
    const nuevosHTML = extra.map(([g, l]) => `<li class="group" role="presentation">${esc(g)}</li>${l.map(it => `<li role="presentation"><button class="opt" type="button" role="option" data-action="palette-run" data-i="0" aria-selected="false">${ico(it.ic)}<span><b>${esc(it.title)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span></button></li>`).join('')}`).join('');
    const nuevos2 = extra.flatMap(([, l]) => l);
    if (fin >= 0) { const opts = $$('#palette-list .opt'); opts[fin].closest('li').insertAdjacentHTML('beforebegin', nuevosHTML); this.items.splice(fin, 0, ...nuevos2); }
    else { ul.insertAdjacentHTML('beforeend', nuevosHTML); this.items = this.items.concat(nuevos2); }
    // si la app no encontró nada propio (solo la búsqueda en Personas), lo primero es lo nuevo
    $$('#palette-list .opt').forEach((o, n) => { o.dataset.i = n; o.setAttribute('aria-selected', String(n === 0)); }); this.index = 0;
    if (fin === 0) { /* la búsqueda en Personas era lo único: ahora va después de pantallas y acciones */ }
  };
  const oo = P.open.bind(P); P.open = function (m) { oo(m); const q = $('#palette-q'); if (OP.hilo && m !== 'doors' && q) q.placeholder = 'Buscar o ir a… personas, puertas, pantallas, acciones'; };
}

/* ---------- «Guardando…» cuando algo tarda más de un segundo (siempre prendido: con datos de la demo nunca tarda) ---------- */
let pend = 0, tGuard = null, cartel = null;
function guardando(on) {
  if (on) { pend++; if (pend === 1) tGuard = setTimeout(() => { if (!cartel) { cartel = document.createElement('div'); cartel.className = 'hk-guardando'; cartel.setAttribute('role', 'status'); cartel.innerHTML = `<span class="hk-giro" aria-hidden="true"></span><span>Guardando…</span>`; Object.assign(cartel.style, estiloCartel); document.body.appendChild(cartel); } cartel.hidden = false; }, 1000); return; }
  pend = Math.max(0, pend - 1); if (!pend) { clearTimeout(tGuard); if (cartel) cartel.hidden = true; }
}
// el cartel lleva su estilo puesto: así funciona también con el diseño apagado (sin cargar hilo-kliva.css)
const estiloCartel = { position: 'fixed', zIndex: 60, left: '50%', top: 'calc(14px + env(safe-area-inset-top))', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', borderRadius: '999px',
  background: 'var(--pop)', color: 'var(--fg)', boxShadow: 'inset 0 0 0 1px var(--line), 0 12px 30px -10px rgb(0 0 0 / .35)', font: '600 14px/1 var(--text)' };
if (!document.getElementById('hk-giro-css')) { const st = document.createElement('style'); st.id = 'hk-giro-css'; st.textContent = '.hk-giro{width:16px;height:16px;border-radius:50%;border:2px solid color-mix(in srgb,var(--accent) 30%,transparent);border-top-color:var(--accent);animation:hk-giro .8s linear infinite}@keyframes hk-giro{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.hk-giro{animation-duration:2.4s}}.hk-guardando[hidden]{display:none!important}button[data-hk-guarda]{cursor:progress}'; document.head.appendChild(st); }
const envolver = api => { if (!api || api.__hk) return api; const w = Object.create(api);
  for (const m of ['post', 'put', 'patch', 'del']) if (typeof api[m] === 'function') w[m] = async (...a) => { guardando(true); try { return await api[m](...a); } finally { guardando(false); } };
  w.__hk = true; return w; };
{ let _api = K.S.api ? envolver(K.S.api) : null; Object.defineProperty(K.S, 'api', { configurable: true, enumerable: true, get: () => _api, set: v => { _api = envolver(v); } }); }
// en un formulario, además, el botón dice «Guardando…» mientras tanto
for (const k of Object.keys(K.forms)) { const f = K.forms[k]; K.forms[k] = async (form, v) => { const b = form.querySelector('button[type="submit"]'); let txt = null;
  const t = setTimeout(() => { if (b && b.isConnected) { txt = b.innerHTML; b.dataset.hkGuarda = ''; b.innerHTML = '<span class="hk-giro" aria-hidden="true"></span><span>Guardando…</span>'; } }, 1000);
  try { return await f(form, v); } finally { clearTimeout(t); if (txt != null && b && b.isConnected) { b.innerHTML = txt; delete b.dataset.hkGuarda; } } }; }

/* ---------- Apariencia: los interruptores del diseño nuevo ---------- */
const sw = (k, t, s, dis) => `<li><button class="row flat" type="button" role="switch" aria-checked="${OP[k]}" data-hk-op="${k}"${dis ? ' disabled' : ''}><span class="row-main"><strong>${esc(t)}</strong><span>${esc(s)}</span></span><span class="switch"></span></button></li>`;
{ const orig = K.settings.apariencia; K.settings.apariencia = () => K.raw(String(orig()) + `<section class="card flush" id="hk-diseno"><div class="card-head"><h2>Diseño nuevo, de prueba<small>Para mirarlo antes de decidir. Queda guardado en este navegador.</small></h2></div><ul class="rows">
  ${sw('hilo', 'Menú y botones nuevos', 'Menú en dos niveles, buscador de comandos, tarjetas de resumen y botones con su palabra.')}
  ${sw('asistente', 'Asistente', 'Una burbuja abajo a la derecha que busca, explica la pantalla y te lleva.')}
  ${sw('futuro', 'Noche futurista', 'Solo de noche y con el menú nuevo: más profundo, con brillo violeta.', !OP.hilo)}</ul>
  <p class="hint" style="padding:0 2px 12px"><span>Para mostrarlo sin tocar nada, agregá esto a la dirección:</span> <span class="mono" data-noi18n>?diseno=todo</span><br><span>Para apagarlo:</span> <span class="mono" data-noi18n>?diseno=normal</span></p></section>`); }
document.addEventListener('click', e => { const b = e.target.closest('[data-hk-op]'); if (!b) return; e.preventDefault(); const k = b.dataset.hkOp; OP[k] = !OP[k]; guardar(); aplicar(); K.render(); pintar(); vacios(); });

/* ---------- el asistente común, con lo que hay en Kliva ---------- */
let ASIS = null;
const EXPL = {
  panel: ['El panel', 'Cómo están tus lugares ahora: equipos en línea, puertas y lo último que pasó.', ['Tocá una puerta para abrirla o ver su horario.', 'Arriba, las tarjetas te llevan a lo que está mal.', 'A la derecha, los movimientos en vivo.']],
  plano: ['El plano', 'Tus lugares en 3D, con cada puerta en su lugar y su estado.', ['Tocá una puerta para ver quién pasó.', 'Con «Repetir» ves lo que pasó en la última hora.']],
  eventos: ['Eventos', 'Cada pasada, rechazo y alerta, con hora, persona y puerta.', ['Filtrá con las pestañas de arriba.', 'Bajá la planilla con el botón de arriba a la derecha.']],
  horario: ['Horario', 'A qué hora entró y salió cada persona, contra su turno.', ['Elegí hoy, esta semana o este mes.', 'Los turnos y feriados se cargan acá abajo.', 'La planilla sale lista para sueldos.']],
  personas: ['Personas', 'Quién puede entrar: personal fijo, temporales, contratistas, proveedores e invitados.', ['Agregá con el botón violeta.', 'Arrastrá una tarjeta para cambiarle el tipo.', 'Para muchas de una vez: «Cargar desde una planilla».']],
  visitas: ['Visitas registradas', 'Visitas anotadas de antemano, con un enlace y un código para entrar.', ['Registrá la visita con su horario.', 'Mandale el enlace.', 'En portería se escanea el código.']],
  niveles: ['Zonas', 'Grupos de puertas. Una persona entra a las puertas de sus zonas.', ['Creá una zona y elegí sus puertas.', 'Después, a cada persona le das sus zonas.']],
  equipos: ['Equipos', 'Los relojes, lectores y controladoras de cada lugar, de cualquier marca.', ['Agregá un equipo con su dirección y clave.', '«Probar» dice si Kliva llega.', 'Cada equipo trae sus puertas.']],
  integraciones: ['Conexiones', 'Mandá los eventos a otros programas (Olumi, Ondi, sueldos) y dales claves para leer.', ['Una conexión recibe avisos.', 'Una clave deja que otro programa pregunte.']],
  ajustes: ['Mi empresa', 'Los datos de la empresa, sus lugares, quién la maneja y cómo se ve Kliva.', []],
  instaladora: ['Instaladora', 'Lo tuyo como instaladora: clientes, licencia, seguridad y copias. Tus clientes no ven esto.', ['En «Licencia y usuarios» ves cuántos días le quedan.']],
};
function asis() {
  if (!OP.asistente) { if (ASIS) ASIS.mostrar(false); return; }
  if (ASIS) { ASIS.mostrar(true); return; }
  ASIS = crearAsistente({
    app: 'Kliva', subtitulo: 'Te ayudo a encontrar personas, puertas y pantallas',
    placeholder: 'Escribí una persona, una puerta o una pantalla',
    textoHola: '¡Hola! Decime una persona, una puerta o una pantalla y te llevo. También te explico la pantalla en la que estás.',
    textoNada: q => `No encontré nada con «${q}». Probá con el nombre de una persona, de una puerta o de una pantalla (por ejemplo «horario»), o preguntame «¿qué es esta pantalla?».`,
    pantalla: () => { const e = EXPL[actual()] || [nombre(actual()), '', []]; return { titulo: e[0], texto: e[1], pasos: e[2], acciones: (K.PRIMARY[actual()]?.() ? [{ t: K.PRIMARY[actual()]()[0], ir: () => $('#primary .round.pri')?.click() }] : []) }; },
    destinos: () => destinosTodos().map(d => ({ t: d.t, s: d.area, claves: SIN[d.id] || [], ir: () => ir(d) })),
    buscar: q => { const r = [], n = String(q).toLowerCase();
      for (const p of S().people || []) if (parecido(q, p.name, p.company || '', p.ref || '')) r.push({ t: p.name, s: p.kind === 'visit' ? 'Visita' : (p.company || 'Persona'), grupo: 'Personas', ir: () => { location.hash = 'personas'; setTimeout(() => K.actions['person-edit']({ dataset: { id: p.id } }), 250); } });
      for (const d of S().doors || []) if (parecido(q, d.name, d.site_name || '')) r.push({ t: d.name, s: d.site_name, grupo: 'Puertas', ir: () => K.actions.door?.({ dataset: { door: d.id } }) });
      for (const d of S().devices || []) if (parecido(q, d.name, d.brand_label || '', d.model || '')) r.push({ t: d.name, s: [d.brand_label, d.site_name].filter(Boolean).join(', '), grupo: 'Equipos', ir: () => { location.hash = 'equipos'; } });
      void n; return r.slice(0, 8); },
    comandos: () => COMANDOS().map(c => ({ t: c.t, claves: c.claves, hacer: () => { c.hacer(); return `Listo: ${c.t.toLowerCase()}.`; } })),
    sugerencias: () => ['¿Qué es esta pantalla?', ...(K.canPeople() ? ['Registrar una visita'] : []), 'Llevame al horario', 'Modo noche'],
  });
  window.klivaAsistente = ASIS; visAsis();
}
// en el celular la burbuja no tapa el plano, una ficha abierta ni el buscador
function visAsis() { if (!ASIS || !OP.asistente) return; const sh = $('#sheet'), pa = $('#palette'); ASIS.mostrar(!(celu() && (actual() === 'plano' || (sh && !sh.hidden) || (pa && !pa.hidden)))); }
for (const id of ['sheet', 'palette']) { const el = document.getElementById(id); if (el) new MutationObserver(visAsis).observe(el, { attributes: true, attributeFilter: ['hidden'] }); }
addEventListener('resize', () => visAsis());

/* ---------- arranque: espera a que la app esté adentro y acompaña sus cambios ---------- */
let obsV = null;
function enganchar() {
  const app = $('#app'); if (!app) return;
  if (OP.hilo) pintar();
  const v = $('#view'); if (v && v !== obsV) { obsV = v; new MutationObserver(() => { if (OP.hilo) { vacios(); botonPrincipal(); } }).observe(v, { childList: true, subtree: true }); }
  const pr = $('#primary'); if (pr && !pr.__hk) { pr.__hk = 1; new MutationObserver(() => botonPrincipal()).observe(pr, { childList: true }); }
  const tt = $('#top-title'); if (tt && !tt.__hk) { tt.__hk = 1; new MutationObserver(() => { if (OP.hilo) pintar(); }).observe(tt, { childList: true, characterData: true, subtree: true }); }
  vacios();
}
new MutationObserver(() => { if ($('#app') && !$('#hk-nav') && OP.hilo) enganchar(); else if ($('#app')) enganchar(); }).observe($('#root'), { childList: true });
addEventListener('hashchange', () => setTimeout(() => { pintar(); visAsis(); }, 0));
new MutationObserver(() => { if (OP.hilo) { const n = $('#hk-nav'); if (n) n.__h = ''; pintar(); } }).observe(D, { attributes: true, attributeFilter: ['data-mode'] });
aplicar(); enganchar();
window.klivaHilo = { get prendido() { return { ...OP }; }, pintar, abrirBuscador: () => K.palette.open(), asistente: () => ASIS, visitas: VIS };
