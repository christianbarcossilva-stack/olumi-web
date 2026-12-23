/* errores.js · cuando a alguien le falla algo, la app lo avisa sola al panel de Unity Tech: qué falló, en qué pantalla, qué versión y qué equipo.
   Común a las apps (Ondi desde el 22/12; Olumi lo trae adentro desde la 1.53z, con el mismo filtro). También oye a lo que la app abre adentro
   (la maqueta, las herramientas). Sin datos de nadie: correos, teléfonos, números largos y enlaces se borran antes de salir. Tope: 15 por sesión
   y el mismo, una vez cada 10 minutos. En la base: reportar_error (servidor/supabase/errores-app.sql).
     UTErrores({ app: 'ondi', ver: '…', sb: clienteSupabase, org: () => idDeLaEmpresa, vista: () => 'panel' }) */
window.UTErrores = o => {
  const RUIDO = /ResizeObserver|Script error|Load failed|NetworkError|Failed to fetch|AbortError|operation was aborted|cancelled|Importing a module script failed|dynamically imported module|play\(\) request/i, ya = new Map(); let n = 0;
  const limpia = m => String(m == null ? '' : m).replace(/^Uncaught (\w*Error: )?/, '').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[correo]').replace(/https?:\/\/[^\s)'"]+/g, u => { try { const x = new URL(u); return x.origin + x.pathname; } catch (e) { return '[enlace]'; } })
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '[número]').replace(/\s+/g, ' ').trim().slice(0, 300);
  const ua = navigator.userAgent, de = (l, x) => (l.find(([r]) => r.test(ua)) || [0, x])[1];
  const nav = de([[/Edg\//, 'Edge'], [/Chrome\//, 'Chrome'], [/Firefox\//, 'Firefox'], [/Safari\//, 'Safari']], 'otro') + ' · ' + de([[/iPhone|iPad/, 'iOS'], [/Android/, 'Android'], [/Mac/, 'Mac'], [/Windows/, 'Windows']], 'otro');
  const manda = (m, d, donde) => { try { const org = o.org(); m = limpia(m); if (!o.sb || !org || !m || RUIDO.test(m) || n >= 15) return;
    const v = [o.vista && o.vista(), donde].filter(Boolean).join(' · ').slice(0, 40), k = m + '|' + v; if (Date.now() - (ya.get(k) || 0) < 6e5) return; ya.set(k, Date.now()); n++;
    o.sb.rpc('reportar_error', { o: org, m, d: limpia(d), v, ver: String(o.ver || '').slice(0, 20), nav, ap: o.app }).then(() => {}, () => {}); } catch (e) {} };
  const pila = (x, si) => String(x && x.stack || '').split('\n').slice(0, 2).join(' ') || si || '';
  const oir = (w, donde) => { if (w.__uterr) return; w.__uterr = 1;
    w.addEventListener('error', e => { if (e.message) manda(e.message, pila(e.error, String(e.filename || '').split('/').pop() + ':' + (e.lineno || '')), donde); });
    w.addEventListener('unhandledrejection', e => { const r = e.reason; if (!r || r.name !== 'AbortError') manda(r && (r.message || r.code) || r, pila(r), donde); }); };
  oir(window);
  document.addEventListener('load', e => { const f = e.target; if (f.tagName === 'IFRAME') try { oir(f.contentWindow, f.contentWindow.location.pathname.split('/').filter(x => x && x !== 'beta').pop()); } catch (x) {} }, true);   // lo de otro sitio no se puede oír
  return manda;
};
