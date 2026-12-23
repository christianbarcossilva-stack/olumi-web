/* Ondi adentro de la app de iPhone (Capacitor). En el navegador no hace nada: sale en la primera línea.
   - Guarda un resumen chico para el widget de la pantalla de inicio: por cliente, equipos en total y caídos, alertas abiertas y
     cámaras sin señal, y la hora en que la app los leyó. Va al grupo compartido de la app (group.uy.unitytech.ondi), nunca a la red.
   - Abre la pantalla que pide el widget: ondi://panel, ondi://alertas, ondi://sitio/<id>.
   - Al salir de la cuenta (o si la sesión venció y aparece «Entrar») borra el resumen.
   Lee la app solo por window.__ondiApp (ver el final de index.html). El lado nativo es servidor/ondi-app/nativo/App/OndiWidgetPlugin.swift. */
(() => {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform() || !C.nativePromise) return;
  const nat = (m, o) => C.nativePromise('OndiWidget', m, o || {}).catch(() => null), A = () => window.__ondiApp || {};
  let ult = '', pend = '', leido = 0, t = 0, fuera = false;
  const abierta = x => x.estado === 'nueva' || x.estado === 'notificada', num = v => (typeof v === 'number' && isFinite(v) ? v : null);
  function resumen() {
    const a = A(), S = a.S; if (!S || !S.user || S.auth || !S.ctx) return null;
    const cli = S.ctx.kind === 'acc', sitios = (S.sites || []).filter(st => cli || !a.vigila || a.vigila(st)).slice(0, 60);
    const al = S.al && S.al.list ? S.al.list.filter(abierta) : null;
    if (S.al && S.al.at) leido = +new Date(S.al.at); else if (!leido) leido = Date.now();
    return { v: 1, demo: !!S.demo, empresa: S.demo ? 'Demostración' : String(S.ctx.name || '').slice(0, 80), leido,
      sitios: sitios.map(st => { const r = (a.resumen ? a.resumen(st) : st.data && st.data.resumen) || {}, m = al && al.filter(x => x.site_id === st.id);
        return { id: String(st.id), nombre: String(st.name || '').slice(0, 80), total: num(r.total), caidos: num(r.caidos), alertas: m ? m.length : null, camaras: m ? m.filter(x => x.tipo === 'cam').length : null, aviso: !!r.aviso }; }) };
  }
  function guardar() { t = 0; if (fuera) return; const r = resumen(); if (r) { const j = JSON.stringify(r); if (j !== ult) { ult = j; nat('guardar', { json: j }); } } else if (document.querySelector('form[data-f="login"]') && ult !== '-') { ult = '-'; leido = 0; nat('borrar'); }
    if (pend) ir(pend); }
  const luego = () => { if (!t) t = setTimeout(guardar, 1200); };
  function ir(d) { const a = A(), S = a.S; d = String(d || '').replace(/^ondi:\/\//, '').replace(/^\/+|\/+$/g, '');
    if (!S || !S.user || S.auth || !S.ctx || (!S.demo && !(S.sites || []).length && !S.falta)) { pend = d; return; } pend = '';
    const m = /^sitio\/(.+)$/.exec(d), id = m && decodeURIComponent(m[1]);
    if (id && (S.sites || []).some(st => String(st.id) === id) && a.openSite) return a.openSite(id);
    if (S.ctx.kind === 'acc') return;   // la vista del cliente tiene una sola pantalla: su sitio
    S.view = 'panel'; S.site = null; S.modal = null; a.render();
    if (d === 'alertas') setTimeout(() => { const c = document.querySelector('.allist'); if (c) (c.closest('.card') || c).scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 400); }
  new MutationObserver(luego).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(t); guardar(); } });
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-a="logout"]')) { fuera = true; ult = '-'; leido = 0; nat('borrar'); } }, true);
  addEventListener('ondi:abrir', e => ir(e.detail));
  // «Imprimir o guardar PDF» (informe del mes): el WebView del iPhone no imprime. El lado nativo arma el PDF paginado en A4 con lo que se ve
  // para imprimir (html.imprime) y abre la hoja de compartir: Imprimir, Guardar en Archivos, Mail, WhatsApp. Al cerrarla, la app limpia como siempre.
  window.print = () => { const t = ((document.querySelector('#infprint h2') || {}).textContent || '').trim();
    nat('imprimir', { nombre: t ? 'Informe de ' + t : 'Informe de Ondi' }).then(() => dispatchEvent(new Event('afterprint'))); };
  nat('listo').then(r => { if (r && r.abrir) ir(r.abrir); });
})();
