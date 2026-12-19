/* «Tus apps» · pieza común de las apps de Unity Tech que entran con la cuenta única (Olumi y Ondi). 19/12/2026, Sincronía paso 2.
   Un botón arriba (los cuatro cuadraditos, como Google y Microsoft) abre el menú con las apps de la empresa: las que tiene se abren sin volver a
   entrar (misma cuenta, misma sesión en el navegador) y en la misma empresa; las que no tiene aparecen como «Probar». La app en la que estás
   dice «Estás acá». En el teléfono el menú sale de abajo, como una hoja.
   Kliva: su programa vive en el servidor del cliente con sus propios usuarios (anda sin internet), así que no comparte la sesión; desde acá se
   abre su página de la cuenta Unity Tech (/kliva/cuenta/), que sí la comparte.
   Uso: <script src="../../apps.js?v=1"></script> y después UTapps.usar({ sb, app: 'olumi' | 'ondi', org: () => id, empresa: () => nombre, staff: () => bool }).
     UTapps.boton('clases de la app') devuelve el botón (HTML) para ponerlo donde vaya; UTapps.enlazar(el) hace que otro elemento lo abra.
   Lo que necesita de la base: ut_mis_apps() (servidor/supabase/sincro-1912.sql). Sin eso se arregla con lo que ya hay (ondi_mis_empresas) y
   Kliva queda como «Probar» con la nota «Falta activar». Colores: los del lugar (texto claro → menú oscuro); acento --accent de la app. */
(() => {
  if (window.UTapps) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONO = '<svg class="uta-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/></svg>';
  const FLECHA = '<svg class="uta-f" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9.5 6 6 6-6 6"/></svg>';
  const TILDE = '<svg class="uta-f" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5.5 12.5 4.2 4.2L18.5 8"/></svg>';
  // los íconos de cada app, los mismos de sus webs (olumi/index.html, ondi/icono.svg, kliva/icono.svg)
  const APPS = [
    { k: 'olumi', n: 'Olumi', d: 'Tickets, clientes y oficina', url: c => `/olumi/${c}/`, probar: c => `/olumi/${c}/`, org: id => ['olumi.org', id],
      svg: '<svg viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" rx="30" fill="#1E1F23"/><circle cx="56" cy="64" r="30" stroke="#FFC93C" stroke-width="15" fill="none"/><circle cx="92" cy="28" r="10.5" fill="#FF7A1A"/></svg>' },
    { k: 'ondi', n: 'Ondi', d: 'Monitoreo y maqueta 3D', url: c => `/ondi/${c}/`, probar: c => `/ondi/${c}/`, org: id => ['ondi.ctx', 'org:' + id],
      svg: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#0a7fa3"/><g transform="translate(16 16) scale(.82) translate(-16 -16)"><circle cx="16" cy="16" r="9.5" fill="none" stroke="#fff" stroke-width="2.2" opacity=".45"/><circle cx="16" cy="16" r="4.5" fill="none" stroke="#fff" stroke-width="2.2" opacity=".45"/><path d="M16 6.5A9.5 9.5 0 0 1 25.5 16H16z" fill="#fff" opacity=".28"/><path d="M16 16L22.7 9.3" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="21.6" cy="21" r="2.3" fill="#fff"/></g></svg>' },
    { k: 'kliva', n: 'Kliva', d: 'Control de acceso y horarios', url: () => '/kliva/cuenta/', probar: () => '/kliva/', org: () => null,
      svg: '<svg viewBox="0 0 38 38" aria-hidden="true"><rect width="38" height="38" rx="10" fill="#1E1F23"/><g fill="none" stroke="#F3F4F6" stroke-linecap="round"><path d="M12 9v20" stroke-width="3.2"/><path d="M14.5 19.5l9-8.3" stroke-width="2.4"/><path d="M16.5 21.5L25 29" stroke-width="1.4" stroke-dasharray="1.6 2.4" opacity=".6"/></g><circle cx="26.5" cy="9.5" r="2.8" fill="#9D7CFF"/></svg>' }];
  const CSS = `.uta-b{display:inline-grid;place-items:center;flex:none;width:38px;height:38px;margin:0;padding:0;border-radius:50%;border:0;background:transparent;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.uta-i{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}
.uta-b:focus-visible,.uta-o:focus-visible{outline:2px solid var(--accent,currentColor);outline-offset:2px}
.uta-m{--f:rgba(250,250,251,.86);--l:rgba(17,19,24,.1);--t:#15171b;--s:rgba(21,23,27,.6);--h:rgba(17,19,24,.06);--tag:rgba(17,19,24,.07);position:fixed;inset:auto;z-index:2147482990;box-sizing:border-box;width:340px;max-height:min(80vh,520px);overflow:auto;margin:0;padding:8px;border:1px solid var(--l);border-radius:18px;background:var(--f);color:var(--t);font:inherit;font-size:15px;line-height:1.25;text-align:left;box-shadow:0 24px 56px -16px rgba(0,0,0,.42),0 2px 8px rgba(0,0,0,.08),inset 0 1px 0 rgba(255,255,255,.5);-webkit-backdrop-filter:blur(24px) saturate(1.7);backdrop-filter:blur(24px) saturate(1.7);opacity:0;transform:translateY(var(--uta-y,-4px)) scale(.98);transition:opacity .16s ease,transform .2s cubic-bezier(.2,.8,.2,1)}
.uta-m[data-oscuro]{--f:rgba(30,31,36,.86);--l:rgba(255,255,255,.13);--t:#f4f2ee;--s:rgba(244,242,238,.62);--h:rgba(255,255,255,.08);--tag:rgba(255,255,255,.1);box-shadow:0 24px 56px -16px rgba(0,0,0,.7),0 2px 8px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.08)}
.uta-m.uta-ya{opacity:1;transform:none}.uta-m[hidden]{display:none}.uta-m::backdrop{background:transparent}
.uta-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:8px 10px 10px}.uta-h b{font-size:16px;font-weight:650;letter-spacing:-.01em}.uta-h span{font-size:12.5px;color:var(--s);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.uta-o{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-height:60px;margin:0;padding:8px 10px;border-radius:12px;color:inherit;text-decoration:none;cursor:pointer}
.uta-o[aria-current]{cursor:default;background:var(--h)}
.uta-m .uta-o,.uta-m .uta-o b{color:var(--t)}
.uta-o>svg:first-child{width:40px;height:40px;flex:none;border-radius:10px;outline:1px solid var(--l);outline-offset:-1px;box-shadow:0 1px 2px rgba(0,0,0,.18)}
.uta-o .uta-t{display:grid;gap:2px;min-width:0;flex:1}.uta-o .uta-t b{font-weight:600;font-size:15.5px}.uta-o .uta-t small{font-size:13px;color:var(--s);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.uta-o .uta-x{flex:none;display:inline-flex;align-items:center;gap:4px;font-size:12.5px;color:var(--s)}
.uta-tag{padding:3px 9px;border-radius:999px;background:var(--tag);color:var(--t);font-weight:600;font-size:12px}
.uta-f{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.uta-o[aria-current] .uta-f{color:var(--accent,currentColor);stroke-width:2.2}
.uta-o.uta-carga .uta-x{visibility:hidden}
.uta-p{margin:4px 10px 6px;padding-top:10px;border-top:1px solid var(--l);font-size:12.5px;color:var(--s);line-height:1.4}
.uta-m.uta-hoja{left:10px;right:10px;width:auto;bottom:calc(10px + env(safe-area-inset-bottom,0px));top:auto;max-height:80vh;border-radius:22px;--uta-y:16px}.uta-m.uta-hoja::backdrop{background:rgba(0,0,0,.3)}
.uta-hoja .uta-o{min-height:64px}
.uta-l{position:relative;cursor:pointer;-webkit-tap-highlight-color:transparent;border-radius:8px}.uta-l::after{content:"";position:absolute;right:-5px;bottom:-5px;width:16px;height:16px;border-radius:50%;background:#2b2d33 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='m7 10 5 5 5-5' fill='none' stroke='%23fff' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/12px no-repeat;box-shadow:0 0 0 2px var(--bg,#fff)}.uta-l:focus-visible{outline:2px solid var(--accent,currentColor);outline-offset:3px}
@media (hover:hover){.uta-b:hover{background:color-mix(in srgb,currentColor 9%,transparent)}a.uta-o:hover{background:var(--h)}}
@media (prefers-reduced-motion:reduce){.uta-m{transition:none}}`;
  const POP = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;
  const C = { sb: null, app: '', canal: /\/beta\//.test(location.pathname) ? 'beta' : 'app', org: () => null, empresa: () => '', staff: () => true };
  let tiene = null, falta = false, cargando = null, deOrg = null, abierto = null, menu = null;
  const estilo = () => { if (document.getElementById('uta-css')) return; const st = document.createElement('style'); st.id = 'uta-css'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); };
  // qué tiene la empresa: ut_mis_apps (sincro-1912.sql); si todavía no está, lo que se puede saber hoy (la app en la que estás y Ondi)
  async function cargar() {
    const o = C.org(); if (!C.sb || !o) return;
    if (deOrg === o && tiene) return; if (cargando) return cargando;
    cargando = (async () => {
      const t = { [C.app]: true };
      try {
        const r = await C.sb.rpc('ut_mis_apps'); if (r.error) throw r.error;
        const e = (r.data || []).find(x => x.org === o); if (e) for (const a of APPS) t[a.k] = !!e[a.k] || a.k === C.app; falta = false;
      } catch (e) {
        falta = true; t.olumi = true;   // la empresa es la misma de Olumi: siempre se puede abrir
        if (C.app !== 'ondi') { try { const r = await C.sb.rpc('ondi_mis_empresas'); t.ondi = !r.error && (r.data || []).some(x => x.org_id === o && x.activo !== false); } catch (_) { t.ondi = false; } }
      }
      tiene = t; deOrg = o;
    })().finally(() => { cargando = null; });
    return cargando;
  }
  function filas() {
    const c = C.canal, listo = tiene && deOrg === C.org();
    return APPS.map(a => {
      if (a.k === C.app) return `<div class="uta-o" role="menuitem" aria-current="page" tabindex="-1" data-uta="${a.k}">${a.svg}<span class="uta-t"><b>${a.n}</b><small>${esc(a.d)}</small></span><span class="uta-x">Estás acá ${TILDE}</span></div>`;
      const si = listo && tiene[a.k];
      return `<a class="uta-o${listo ? '' : ' uta-carga'}" role="menuitem" tabindex="-1" href="${si ? a.url(c) : a.probar(c)}" data-uta="${a.k}" data-tiene="${si ? 1 : 0}">${a.svg}<span class="uta-t"><b>${a.n}</b><small>${esc(a.d)}</small></span>`
        + `<span class="uta-x">${si ? 'Abrir ' + FLECHA : '<span class="uta-tag">Probar</span>'}</span></a>`;
    }).join('');
  }
  const pie = () => tiene && falta ? '<p class="uta-p">Falta activar la Sincronía para saber todo lo que tiene tu empresa (por ejemplo, Kliva).</p>' : '<p class="uta-p">La misma cuenta en todas: no hace falta volver a entrar.</p>';
  function pintar() { if (!menu) return; menu.innerHTML = `<div class="uta-h"><b>Tus apps</b><span>${esc(C.empresa() || '')}</span></div>${filas()}${pie()}`; }
  const items = () => menu ? [...menu.querySelectorAll('.uta-o')] : [];
  function cerrar(volver) {
    if (!abierto) return; const b = abierto; abierto = null; menu.classList.remove('uta-ya'); b.setAttribute('aria-expanded', 'false');
    if (POP) { try { menu.hidePopover(); } catch (_) {} } else menu.hidden = true; if (volver) b.focus();
  }
  function ubicar() {
    if (!abierto) return; const hoja = matchMedia('(max-width:560px)').matches; menu.classList.toggle('uta-hoja', hoja);
    if (hoja) { menu.style.top = menu.style.left = ''; return; }
    const r = abierto.getBoundingClientRect(), W = document.documentElement.clientWidth, w = menu.offsetWidth;
    menu.style.left = Math.round(Math.min(Math.max(8, r.right - w), W - w - 8)) + 'px'; menu.style.top = Math.round(r.bottom + 8) + 'px';
  }
  function abrir(b, foco) {
    estilo(); cerrar();
    if (!menu) { menu = document.createElement('div'); menu.className = 'uta-m'; menu.id = 'utaMenu'; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Tus apps'); if (POP) menu.setAttribute('popover', 'manual'); else menu.hidden = true; document.body.appendChild(menu); }
    const cs = getComputedStyle(b).color, c = (cs.match(/[\d.]+/g) || [0, 0, 0]).map(Number), lum = (.299 * c[0] + .587 * c[1] + .114 * c[2]) / (/^color\(/.test(cs) ? 1 : 255);
    menu.toggleAttribute('data-oscuro', lum > .55); pintar();
    abierto = b; b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-controls', 'utaMenu');
    if (POP) menu.showPopover(); else menu.hidden = false; ubicar(); requestAnimationFrame(() => menu.classList.add('uta-ya'));
    const l = items(); (l[foco === 'fin' ? l.length - 1 : 0] || menu).focus({ preventScroll: true });
    cargar().then(() => { if (abierto === b) { const i = items().indexOf(document.activeElement); pintar(); const l2 = items(); (l2[Math.max(0, i)] || menu).focus({ preventScroll: true }); } }, () => {});
  }
  document.addEventListener('click', e => {
    const t = e.target.closest ? e.target : e.target.parentElement; if (!t) return; const b = t.closest('[data-utapps]');
    if (b) { e.preventDefault(); if (abierto === b) cerrar(); else abrir(b); return; }
    const o = t.closest('.uta-o'); if (!o || !menu || !menu.contains(o)) return;
    if (o.hasAttribute('aria-current')) { e.preventDefault(); cerrar(true); return; }
    // se abre en la misma empresa: cada app recuerda la suya en este navegador (olumi.org, ondi.ctx)
    const a = APPS.find(x => x.k === o.dataset.uta), kv = a && o.dataset.tiene === '1' && C.org() ? a.org(C.org()) : null;
    if (kv) try { localStorage.setItem(kv[0], kv[1]); } catch (_) {}
  });
  document.addEventListener('pointerdown', e => { if (abierto && !menu.contains(e.target) && !abierto.contains(e.target)) cerrar(); }, true);
  window.addEventListener('keydown', e => {
    if (!abierto) { const b = e.target.closest && e.target.closest('[data-utapps]'); if (b && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (b.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')))) { e.preventDefault(); abrir(b, e.key === 'ArrowUp' ? 'fin' : 0); } return; }
    const l = items(), i = l.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(true); }
    else if (e.key === 'Tab') cerrar(true);
    else if (/^(ArrowDown|ArrowUp|Home|End)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); const j = e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l[j] && l[j].focus(); }
    else if ((e.key === 'Enter' || e.key === ' ') && l[i] && l[i].hasAttribute('aria-current')) { e.preventDefault(); cerrar(true); }
  }, true);
  addEventListener('resize', () => cerrar());
  window.UTapps = {
    usar(o) { Object.assign(C, o || {}); estilo(); setTimeout(() => { try { if (C.org() && C.staff()) cargar().catch(() => {}); } catch (_) {} }, 1500); },   // después: la app termina de arrancar
    boton: (cls = '') => (C.staff() ? `<button type="button" class="uta-b ${esc(cls)}" data-utapps aria-haspopup="menu" aria-expanded="false" aria-label="Tus apps" title="Tus apps">${ICONO}</button>` : ''),
    enlazar(el) { if (!el || el.hasAttribute('data-utapps')) return; el.setAttribute('data-utapps', ''); el.setAttribute('aria-haspopup', 'menu'); el.setAttribute('aria-expanded', 'false'); el.setAttribute('aria-label', 'Tus apps');
      if (el.tagName !== 'BUTTON') { el.setAttribute('role', 'button'); el.tabIndex = 0; } },
    olvidar() { tiene = null; deOrg = null; cerrar(); },   // al cambiar de empresa
    cerrar, abrir, APPS
  };
})();
