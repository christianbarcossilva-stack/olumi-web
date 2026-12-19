/* Idiomas · capa común de las apps y las webs de Unity Tech (26/11/2026). Es la misma idea que ya usa Olumi (1.52i), suelta en un archivo para todas.
   La app está escrita en español; esta capa traduce lo que se ve (textos, botones, avisos, títulos y textos de ayuda) con un diccionario
   por idioma (i18n/<idioma>.json al lado de la página; se baja una vez y queda guardado). Los datos de cada empresa no se tocan.
   Fechas y números salen en el formato del idioma elegido.
   Uso: <script src="…/idiomas.js?v=4" data-app="ondi"></script> antes del programa de la app.
   Idioma (Christian 18/12): por defecto español, el idioma en el que se hizo, diga lo que diga el navegador; cambia solo si la persona elige otro
   (idiomas.cambiar('en') o ?idioma=en) y queda recordado en este dispositivo. data-comparte="web": además se guarda y se lee con esa otra clave.
   El control para elegirlo es uno solo para todas (Christian 18/12: «una pestaña que elijas el idioma», nada de idiomas sueltos): un botón con
   el globo y el idioma actual que abre el menú, cada idioma con su propio nombre, español primero, inglés segundo y después el resto.
   idiomas.selector() devuelve su HTML; en las webs basta con <span data-idiomas></span> donde va (lo arma esta capa al cargar).
   Colores: toma los del lugar (color del texto; el menú sale claro u oscuro según ese color). Se ajusta con --idm-acento (la marca; si no está, el --accent de la app),
   --idm-radio (el botón) y --idm-radio-m (el menú). Con data-solo-menu (Olumi, que tiene su propia capa) solo queda window.idiomaMenu.
   Diccionario: { "t": { "texto en español": "traducción", "Hace {n} min": "{n} min ago" }, "p": [["^regex$", "reemplazo"]] } */
(() => {   // ── el menú de idioma (común a webs y apps) ──
  if (window.idiomaMenu) return;
  const svg = (c, d) => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
  const GLOBO = svg('idm-i', '<circle cx="12" cy="12" r="8.7"/><path d="M3.3 12h17.4M12 3.3c2.3 2.4 3.5 5.3 3.5 8.7s-1.2 6.3-3.5 8.7c-2.3-2.4-3.5-5.3-3.5-8.7s1.2-6.3 3.5-8.7Z"/>');
  const FLECHA = svg('idm-i idm-v', '<path d="m7 10 5 5 5-5"/>'), TILDE = svg('idm-i idm-c', '<path d="m5.5 12.5 4.2 4.2L18.5 8"/>');
  const CSS = `.idm{position:relative;display:inline-flex;vertical-align:middle}
.idm-b{display:inline-flex;align-items:center;gap:7px;min-height:40px;margin:0;padding:0 11px 0 10px;border-radius:var(--idm-radio,999px);border:1px solid color-mix(in srgb,currentColor 26%,transparent);background:color-mix(in srgb,currentColor 5%,transparent);color:inherit;font:inherit;font-size:14px;line-height:1;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background-color .15s,border-color .15s}
.idm-b[aria-expanded=true]{background:color-mix(in srgb,currentColor 11%,transparent);border-color:color-mix(in srgb,currentColor 40%,transparent)}
.idm-b:focus-visible,.idm-o:focus-visible{outline:2px solid var(--idm-acento,var(--accent,currentColor));outline-offset:2px}
.idm-i{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.idm-v{width:15px;height:15px;opacity:.65;transition:transform .2s}.idm-b[aria-expanded=true] .idm-v{transform:rotate(180deg)}
.idm-m{--f:rgba(250,250,251,.84);--l:rgba(17,19,24,.1);--t:#15171b;--s:rgba(21,23,27,.58);--h:rgba(17,19,24,.06);position:fixed;inset:auto;z-index:2147483000;box-sizing:border-box;min-width:212px;max-height:min(70vh,420px);overflow:auto;margin:0;padding:6px;border:1px solid var(--l);border-radius:var(--idm-radio-m,16px);background:var(--f);color:var(--t);font:inherit;font-size:15px;line-height:1.2;box-shadow:0 22px 50px -14px rgba(0,0,0,.4),0 2px 8px rgba(0,0,0,.08),inset 0 1px 0 rgba(255,255,255,.5);-webkit-backdrop-filter:blur(24px) saturate(1.7);backdrop-filter:blur(24px) saturate(1.7);opacity:0;transform:translateY(var(--idm-y,-4px)) scale(.98);transition:opacity .16s ease,transform .2s cubic-bezier(.2,.8,.2,1)}
.idm-m[data-oscuro]{--f:rgba(30,31,36,.84);--l:rgba(255,255,255,.13);--t:#f4f2ee;--s:rgba(244,242,238,.6);--h:rgba(255,255,255,.08);box-shadow:0 22px 50px -14px rgba(0,0,0,.7),0 2px 8px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.08)}
.idm-m.idm-ya{opacity:1;transform:none}.idm-m[hidden]{display:none}
.idm-t{margin:0;padding:8px 12px 6px;font-size:12px;font-weight:500;letter-spacing:.02em;color:var(--s)}
.idm-o{display:flex;align-items:center;justify-content:space-between;gap:16px;box-sizing:border-box;width:100%;min-height:40px;margin:0;padding:0 10px 0 12px;border:0;border-radius:calc(var(--idm-radio-m,16px) - 6px);background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.idm-o:focus-visible{background:var(--h)}.idm-o:focus-visible{outline-offset:-2px}
.idm-o[aria-checked=true]{font-weight:600}.idm-c{visibility:hidden;color:var(--idm-acento,var(--accent,currentColor));stroke-width:2.2}.idm-m[data-oscuro] .idm-c{color:var(--idm-acento-n,var(--idm-acento,var(--accent,currentColor)))}.idm-m[data-oscuro] .idm-o:focus-visible{outline-color:var(--idm-acento-n,var(--idm-acento,var(--accent,currentColor)))}.idm-o[aria-checked=true] .idm-c{visibility:visible}
.idm-m.idm-hoja{left:10px;right:10px;width:auto;bottom:calc(10px + env(safe-area-inset-bottom,0px));top:auto;max-height:75vh;padding:8px;border-radius:var(--idm-radio-m,22px);--idm-y:16px}
.idm-hoja .idm-o{min-height:50px;font-size:16px}.idm-hoja .idm-t{font-size:13px;padding:8px 14px 8px}
.idm-m::backdrop{background:transparent}.idm-m.idm-hoja::backdrop{background:rgba(0,0,0,.3)}
@media (hover:hover){.idm-b:hover{background:color-mix(in srgb,currentColor 11%,transparent);border-color:color-mix(in srgb,currentColor 40%,transparent)}.idm-o:hover{background:var(--h)}}
@media (pointer:coarse){.idm-b{min-height:44px}.idm-o{min-height:46px}}
@media (prefers-reduced-motion:reduce){.idm-m,.idm-v{transition:none}}`;
  const POP = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;
  let n = 0, abierto = null;   // abierto: [menú, botón]
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function estilo() { if (document.getElementById('idm-css')) return; const st = document.createElement('style'); st.id = 'idm-css'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); }
  // actual: código del idioma en uso · lista: [['es','Español'],['en','English'],…] ya en orden · titulo: «Idioma» en el idioma en uso
  function html(actual, lista, titulo) {
    estilo(); const id = 'idm' + (++n), nom = (lista.find(x => x[0] === actual) || lista[0])[1];
    return `<div class="idm" data-noi18n><button type="button" class="idm-b" aria-haspopup="menu" aria-expanded="false" aria-controls="${id}" aria-label="${esc(titulo)}: ${esc(nom)}">${GLOBO}<span lang="${actual}">${esc(nom)}</span>${FLECHA}</button>`
      + `<div class="idm-m" id="${id}" role="menu" aria-label="${esc(titulo)}"${POP ? ' popover="manual"' : ' hidden'}><p class="idm-t" aria-hidden="true">${esc(titulo)}</p>`
      + lista.map(([k, nm]) => `<button type="button" class="idm-o" role="menuitemradio" aria-checked="${k === actual}" data-idioma="${k}" lang="${k}" tabindex="-1"><span>${esc(nm)}</span>${TILDE}</button>`).join('') + '</div></div>';
  }
  const items = m => [...m.querySelectorAll('.idm-o')];
  function cerrar(volver) {
    if (!abierto) return; const [m, b] = abierto; abierto = null; m.classList.remove('idm-ya'); b.setAttribute('aria-expanded', 'false');
    if (POP) { try { m.hidePopover(); } catch (_) {} } else m.hidden = true; if (volver) b.focus();
  }
  function ubicar() {
    if (!abierto) return; const [m, b] = abierto, hoja = matchMedia('(max-width:560px)').matches; m.classList.toggle('idm-hoja', hoja);
    if (hoja) { m.style.top = m.style.left = m.style.minWidth = ''; return; }
    const r = b.getBoundingClientRect(), W = document.documentElement.clientWidth, H = innerHeight; m.style.minWidth = Math.max(212, r.width) + 'px';
    const w = m.offsetWidth, h = m.offsetHeight, abajo = H - r.bottom >= h + 12 || r.top < h + 12;
    m.style.left = Math.round(Math.min(Math.max(8, r.left), W - w - 8)) + 'px'; m.style.top = Math.round(abajo ? r.bottom + 6 : r.top - h - 6) + 'px'; m.style.setProperty('--idm-y', abajo ? '-4px' : '4px');
  }
  function abrir(b, foco) {
    const m = document.getElementById(b.getAttribute('aria-controls')); if (!m) return; cerrar();
    const cs = getComputedStyle(b).color, c = (cs.match(/[\d.]+/g) || [0, 0, 0]).map(Number), lum = (.299 * c[0] + .587 * c[1] + .114 * c[2]) / (/^color\(/.test(cs) ? 1 : 255);   // texto claro → menú oscuro
    m.toggleAttribute('data-oscuro', lum > .55); abierto = [m, b]; b.setAttribute('aria-expanded', 'true');
    if (POP) m.showPopover(); else m.hidden = false; ubicar(); requestAnimationFrame(() => m.classList.add('idm-ya'));
    const l = items(m), i = foco === 'fin' ? l.length - 1 : Math.max(0, l.findIndex(x => x.getAttribute('aria-checked') === 'true')); l[i] && l[i].focus({ preventScroll: true });
  }
  document.addEventListener('click', e => {
    const t = e.target.closest ? e.target : e.target.parentElement; if (!t) return; const b = t.closest('.idm-b');
    if (b) { e.preventDefault(); if (abierto && abierto[1] === b) cerrar(); else abrir(b); return; }
    const o = t.closest('.idm-o'); if (!o) return; e.preventDefault(); const k = o.dataset.idioma;
    if (o.getAttribute('aria-checked') === 'true' || !M.alElegir) cerrar(true); else { cerrar(); M.alElegir(k); }
  });
  document.addEventListener('pointerdown', e => {   // tocar afuera cierra (el velo de la hoja también es afuera)
    if (!abierto) return; const [m, b] = abierto, r = m.getBoundingClientRect(), dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dentro && !b.contains(e.target)) cerrar();
  }, true);
  window.addEventListener('keydown', e => {
    if (!abierto) { const b = e.target.closest && e.target.closest('.idm-b'); if (b && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); abrir(b, e.key === 'ArrowUp' ? 'fin' : 0); } return; }
    const [m] = abierto, l = items(m), i = l.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(true); }   // solo el menú: no cierra la ventana de atrás
    else if (e.key === 'Tab') cerrar(true);
    else if (/^(ArrowDown|ArrowUp|Home|End)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); const j = e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l[j].focus(); }
  }, true);
  addEventListener('resize', () => cerrar()); addEventListener('scroll', e => { if (abierto && !abierto[0].contains(e.target)) ubicar(); }, true);
  const M = window.idiomaMenu = { html, cerrar, alElegir: null };
})();
(() => {   // ── la capa que traduce ──
  const yo = document.currentScript; if (yo && 'soloMenu' in yo.dataset) return;
  const VIEJA = /[?&]v=2\b/.test((yo && yo.src) || '');   // la app de Ondi publicada (ondi/app pide ?v=2) sigue como antes hasta el próximo pase de la beta; después se borra
  const APP = (yo && yo.dataset.app) || 'app', BASE = (yo && yo.dataset.dic) || 'i18n/', VER = (yo && yo.dataset.v) || '1';
  const LISTA = [['es', 'Español'], ['en', 'English'], ['pt', 'Português'], ['fr', 'Français'], ['zh', '中文'], ['hi', 'हिन्दी']].filter(([k]) => !(yo && yo.dataset.langs) || yo.dataset.langs.split(',').includes(k));
  const LOC0 = { es: 'es-UY', en: 'en-US', pt: 'pt-BR', fr: 'fr-FR', zh: 'zh-CN', hi: 'hi-IN' }, SOLO = yo && yo.dataset.langs ? yo.dataset.langs.split(',') : null;
  const LOC = SOLO ? Object.fromEntries(Object.entries(LOC0).filter(([k]) => SOLO.includes(k))) : LOC0;   // data-langs="es,en,pt": la página solo ofrece esos (mientras falten traducciones)
  const leer = k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, poner = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const CLAVES = [...((yo && yo.dataset.comparte) || '').split(',').filter(Boolean), APP].map(k => k + '.idioma'), guardar = k => CLAVES.forEach(c => poner(c, k));
  const elegido = () => { const q = new URLSearchParams(location.search).get('idioma'); if (q && LOC[q]) { guardar(q); return q; }
    for (const c of CLAVES) { const v = leer(c); if (v && LOC[v]) return v; }
    const n = (navigator.language || 'es').slice(0, 2).toLowerCase(); return VIEJA && LOC[n] ? n : 'es'; };   // por defecto español, aunque el navegador esté en otro idioma
  const L = elegido(); let DIC = null, PAT = null, COMOD = null; const NOES = new Set(); const JUNTA = leer(APP + '.i18n.juntar') === '1', FALTAN = new Set(), HECHAS = new Set();
  if (L !== 'es' || !/^es/.test(document.documentElement.lang)) document.documentElement.lang = L;   // en español queda el de la página (es-UY)
  if (L !== 'es') {                                           // fechas y números en el formato del idioma (las apps los piden en es-UY)
    const loc = LOC[L], fix = a => (a === 'es-UY' || a === 'es' || a === 'es-ES' || a === undefined) ? loc : a;
    const d1 = Date.prototype.toLocaleDateString, d2 = Date.prototype.toLocaleString, d3 = Date.prototype.toLocaleTimeString, n1 = Number.prototype.toLocaleString;
    Date.prototype.toLocaleDateString = function (a, b) { return d1.call(this, fix(a), b); }; Date.prototype.toLocaleString = function (a, b) { return d2.call(this, fix(a), b); };
    Date.prototype.toLocaleTimeString = function (a, b) { return d3.call(this, fix(a), b); }; Number.prototype.toLocaleString = function (a, b) { return n1.call(this, fix(a), b); };
    for (const k of ['NumberFormat', 'DateTimeFormat']) { const O = Intl[k]; const F = function (a, b) { return new O(fix(a), b); }; F.prototype = O.prototype; F.supportedLocalesOf = O.supportedLocalesOf.bind(O); Intl[k] = F; }
  }
  const norm = s => s.replace(/\s+/g, ' ').trim();
  function traduce(s) { const t = traduce0(s); if (JUNTA && t != null) HECHAS.add(norm(t)); return t; }
  function traduce0(s) {
    if (!DIC) return null; const k = norm(s); if (!k || k.length > 400) return null; let t = DIC[k]; if (t != null) return t; if (NOES.has(k)) return null;
    if (/\d/.test(k)) {                                        // con números adentro: «6 abiertos» → «{n} abiertos»
      const nums = []; const m = k.replace(/\d+(?:[.,]\d+)*/g, x => { nums.push(x); return '{n}'; }); const t2 = DIC[m];
      if (t2 != null) { let i = 0; return t2.replace(/\{n\}/g, () => nums[i++] ?? '').replace(/\{([1-9])\}/g, (_, q) => nums[q - 1] ?? ''); }
    }
    const fin = k.match(/^(.*?)([:.…]+)$/); if (fin && fin[1] && DIC[fin[1]] != null) return DIC[fin[1]] + fin[2];      // «Nombre:» con «Nombre» en el diccionario
    if (PAT) for (const [re, rep] of PAT) { if (re.test(k)) return k.replace(re, rep); }
    if (COMOD && k.length <= 220) for (const [re, t2] of COMOD) {     // «Usuarios de {n}» también vale con un nombre en lugar del número
      const m = re.exec(k); if (m && !m.slice(1).some(c => /, | · |; |: /.test(c))) { let i = 1; return t2.replace(/\{n\}/g, () => { const c = m[i++] ?? ''; const x = /^[\d.,:]+$/.test(c) ? null : traduce0(c); return x != null ? x : c; }); } }
    if (k.length <= 260) for (const sep of [' · ', '; ', ': ', ', ']) {   // textos armados con partes: «Portón 2, Planta Ruta 8, tarjeta»
      if (!k.includes(sep)) continue; const ps = k.split(sep); if (ps.length > 12) continue; let alguna = false;
      const out = ps.map(p => { const x = traduce0(p); if (x != null) { alguna = true; return x; } return p; }); if (alguna) return out.join(sep);
    }
    if (NOES.size < 6000) NOES.add(k);
    if (JUNTA && /[a-záéíóúñ]{3}/i.test(k) && !HECHAS.has(k)) FALTAN.add(k.replace(/\d+(?:[.,]\d+)*/g, '{n}'));
    return null;
  }
  const ATR = ['placeholder', 'title', 'aria-label', 'data-tip'];
  const NO = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);
  const atrs = x => { for (const a of ATR) { const v = x.getAttribute(a); if (v && x['__i18n' + a] !== v) { const t = traduce(v); if (t != null) { x['__i18n' + a] = t; x.setAttribute(a, t); } } } };
  function nodo(n) {
    if (n.nodeType === 3) {
      const p = n.parentElement; if (!p || NO.has(p.tagName) || p.closest('[data-noi18n],[contenteditable="true"],.rte')) return; const v = n.nodeValue; if (!v || !/[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡]/.test(v)) return;
      if (n.__i18n === v) return; const t = traduce(v); if (t != null) { const nv = v.match(/^\s*/)[0] + t + v.match(/\s*$/)[0]; n.__i18n = nv; n.nodeValue = nv; } return;
    }
    if (n.nodeType !== 1 || NO.has(n.tagName) || (n.closest && n.closest('[data-noi18n]'))) return;
    atrs(n); if (n.tagName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && n.value) { const t = traduce(n.value); if (t != null) n.value = t; }
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let x; while ((x = w.nextNode())) { if (x.nodeType === 3) nodo(x); else if (!x.closest('[data-noi18n]')) atrs(x); }
  }
  const cola = new Set(); const pasar = () => { const l = [...cola]; cola.clear(); l.forEach(nodo); };
  const obs = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') cola.add(m.target); else if (m.type === 'attributes') cola.add(m.target); else m.addedNodes.forEach(x => cola.add(x)); } pasar(); });
  async function cargar() {
    if (L === 'es' && !JUNTA) return; let txt = null; const K = APP + '.i18n.' + L;
    if (L !== 'es') { try { const r = await fetch(BASE + L + '.json?v=' + VER, { cache: 'no-cache' }); if (r.ok) { txt = await r.text(); poner(K, txt); } } catch (_) {} if (!txt) txt = leer(K); }
    try { const j = txt ? JSON.parse(txt) : { t: {} }; DIC = j.t || j; PAT = (j.p || []).map(([a, b]) => [new RegExp(a), b]);
      const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), letras = c => c.replace(/\{n\}/g, ' ').replace(/[^A-Za-zÁÉÍÓÚáéíóúñÑ ]/g, '');
      COMOD = Object.keys(DIC).filter(c => { if (!c.includes('{n}')) return false; const l = letras(c); return l.replace(/ /g, '').length >= 7 && l.trim().split(/\s+/).length >= 2; }).sort((a, b) => b.length - a.length).map(c => [new RegExp('^' + c.split('{n}').map(esc).join('(.{1,80}?)') + '$'), DIC[c]]);
    } catch (e) { return; }
    nodo(document.body); obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATR });
    if (document.title) { const t = traduce(document.title); if (t != null) document.title = t; }
  }
  if (L !== 'es') for (const f of ['alert', 'confirm', 'prompt']) { const o = window[f]; window[f] = function (m, ...r) { const t = typeof m === 'string' ? traduce(m) : null; return o.call(window, t != null ? t : m, ...r); }; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cargar); else cargar();
  const cambiar = k => { if (!LOC[k]) return; guardar(k); const u = new URL(location.href); u.searchParams.delete('idioma'); if (u.toString() === location.href) location.reload(); else { history.replaceState(null, '', u.toString()); location.reload(); } };
  const NOMBRE = { es: 'Idioma', en: 'Language', pt: 'Idioma', fr: 'Langue', zh: '语言', hi: 'भाषा' };
  // cada idioma va con su propio nombre, así lo encuentra quien no lee español
  const selector = () => !VIEJA ? window.idiomaMenu.html(L, LISTA, NOMBRE[L]) : `<div class="idiomas-sel" data-noi18n role="group" aria-label="${NOMBRE[L]}" style="display:flex;flex-wrap:wrap;gap:6px">${LISTA.map(([k, n]) => `<button type="button" data-idioma="${k}" lang="${k}" aria-pressed="${k === L}" style="min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;cursor:pointer;opacity:${k === L ? 1 : .62};font-weight:${k === L ? 700 : 400}">${n}</button>`).join('')}</div>`;
  if (VIEJA) document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.idiomas-sel [data-idioma]'); if (b) { e.preventDefault(); cambiar(b.dataset.idioma); } });
  else { window.idiomaMenu.alElegir = cambiar;
    // webs: el control va donde la página pone <span data-idiomas></span> (y donde quedó el <select class="fidioma"> de antes)
    const montar = () => document.querySelectorAll('[data-idiomas]:empty,select.fidioma').forEach(e => { e.insertAdjacentHTML('afterend', selector()); e.remove(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar(); }
  window.idiomas = { app: APP, actual: () => L, lista: LISTA, nombre: () => NOMBRE[L], cambiar, selector, traducir: s => { const t = traduce(String(s)); return t != null ? t : s; }, faltan: () => [...FALTAN].sort(), juntar: si => { poner(APP + '.i18n.juntar', si ? '1' : '0'); location.reload(); } };
})();
