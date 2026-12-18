/* Portada de Unity Tech · vista previa B (17/12/2026). Las piezas vivas de la grilla, el motor 3D, las escenas, lo nuevo y el aparecer al bajar.
   Todo se detiene cuando la grilla no se ve o la pestaña está oculta. Con «reducir movimiento» nada se escribe ni se anima: queda el estado final. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, html = document.documentElement;
  const oscuro = () => html.dataset.mode === 'dark', dos = n => String(n).padStart(2, '0');
  const hora = (d = new Date(), s = true) => dos(d.getHours()) + ':' + dos(d.getMinutes()) + (s ? ':' + dos(d.getSeconds()) : '');

  // la barra del navegador del celular, del color del papel o de la noche
  const tc = $('meta[name=theme-color]'), color = () => tc && (tc.content = oscuro() ? '#0F1011' : '#F5F2EC');
  color(); new MutationObserver(color).observe(html, { attributes: true, attributeFilter: ['data-mode'] });

  // ── aparecer al bajar ──
  // (lo que quedó arriba, por un salto con el menú, también aparece)
  let rv = $$('.rv'), pend = 0;
  const mirar = () => { pend = 0; const h = innerHeight * .92; rv = rv.filter(e => e.getBoundingClientRect().top < h ? (e.classList.add('ve'), false) : true); if (!rv.length) removeEventListener('scroll', alBajar); };
  const alBajar = () => { if (!pend) pend = requestAnimationFrame(mirar); };
  if (quieto) rv.forEach(e => e.classList.add('ve')); else { addEventListener('scroll', alBajar, { passive: true }); addEventListener('resize', alBajar); mirar(); }

  // ── la grilla viva: un solo reloj que avanza cada pieza mientras se ve ──
  const bento = $('#bento'); let activo = true;
  if (bento && 'IntersectionObserver' in window) new IntersectionObserver(es => { activo = es[0].isIntersecting; }).observe(bento);
  const piezas = [];
  let antes = performance.now();
  setInterval(() => { const ahora = performance.now(), dt = ahora - antes; antes = ahora; if (activo && !document.hidden) piezas.forEach(p => p(dt)); }, 50);

  // tiempo real: el reloj de tu equipo y eventos de ejemplo que entran
  const reloj = $('[data-reloj]'), ev = $('[data-ev]');
  const EV = [['AP-13', 'volvió a estar en línea', '#2FBF7E'], ['Portón 1', 'se abrió con tarjeta', '#9D7CFF'], ['T-0143', 'cerrado con firma', '#FF7A1A'], ['C-07', 'sin imagen', '#E5484D'], ['SW-N1', 'tráfico normal', '#2FBF7E'], ['Pedido 1042', 'salió del depósito', '#0B5FFF']];
  let iev = 0, tev = 2600, trl = 1000;
  // tres renglones fijos: el evento nuevo entra arriba y los demás bajan de renglón (cambia el texto, no la caja: nada salta)
  const filas = ev ? [0, 1, 2].map(() => { const li = document.createElement('li'); li.append(document.createElement('b'), document.createElement('time')); ev.append(li); return li; }) : [], datos = [];
  const evento = () => { const [q, que, c] = EV[iev++ % EV.length]; datos.unshift([q + ' · ' + que, hora(new Date(), false), c]); datos.length = Math.min(datos.length, 3);
    filas.forEach((li, i) => { const d = datos[i]; if (!d) return; li.firstChild.textContent = d[0]; li.lastChild.textContent = d[1]; li.style.setProperty('--c', d[2]); });
    const f = filas[0]; f.style.animation = 'none'; f.offsetWidth; f.style.animation = ''; };
  if (reloj && ev) { reloj.textContent = hora(); for (let i = 0; i < 3; i++) evento();
    piezas.push(dt => { if ((trl += dt) >= 1000) { trl = 0; reloj.textContent = hora(); } if ((tev += dt) >= 2600) { tev = 0; evento(); } }); }

  // automatización: el flujo corre paso a paso
  const fl = $$('.fl li'), flp = $('[data-fl-paso]'), flt = $('[data-fl-t]');
  const PASOS = ['mensaje recibido', 'urgencia alta', 'ticket T-0143 abierto', 'aviso enviado a Martín'], SEG = ['0,0', '0,4', '0,9', '1,2'];
  if (fl.length) { const ver = i => { fl.forEach((li, k) => li.classList.toggle('on', k <= i)); flp.textContent = 'Paso ' + (i + 1) + ' de 4 · ' + PASOS[i]; flt.textContent = SEG[i] + ' s'; };
    if (quieto) ver(3); else { let i = 0, t = 0; ver(0); piezas.push(dt => { t += dt; if (t >= (i === 3 ? 2400 : 800)) { t = 0; i = (i + 1) % 4; ver(i); } }); } }

  // agente: contesta después de consultar el sistema
  const iy = $('[data-ia-yo]'), iu = $('[data-ia-usa]'), ia = $('[data-ia-ag]');
  const CH = [['Buenas, se cortó la cámara del portón.', 'Consultó tickets y técnicos', 'Abrí el ticket T-0143. Martín pasa hoy entre las 14 y las 16.'],
    ['¿Tienen cable UTP cat 6?', 'Consultó el inventario', 'Sí, quedan 8 cajas en el depósito. ¿Te armo el presupuesto?'],
    ['¿Cómo viene mi pedido 1042?', 'Consultó el pedido', 'Salió hoy a las 9:40. Llega mañana antes del mediodía.']];
  if (ia && !quieto) { let c = 0, n = 0, t = 0, fase = 'espera';
    piezas.push(dt => { t += dt;
      if (fase === 'espera' && t > 3200) { t = 0; c = (c + 1) % CH.length; n = 0; iy.textContent = CH[c][0]; iu.textContent = CH[c][1]; ia.textContent = ''; ia.classList.add('cursor'); fase = 'piensa'; }
      else if (fase === 'piensa' && t > 900) { t = 0; fase = 'escribe'; }
      else if (fase === 'escribe' && t > 28) { t = 0; ia.textContent = CH[c][2].slice(0, ++n); if (n >= CH[c][2].length) { ia.classList.remove('cursor'); fase = 'espera'; } } }); }

  // seguridad: la contraseña se vuelve huella
  const ts = $('.t-s'), hu = $('[data-huella]'), B64 = './ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const azar = k => Array.from(crypto.getRandomValues(new Uint8Array(k)), x => B64[x % 64]).join('');
  const pinta = (a, b) => { hu.textContent = a; const s = document.createElement('span'); s.textContent = b; hu.append(s); };
  if (hu && !quieto) { const CL = 'mi-clave-2026'; let n = 0, t = 0, fase = 'muestra';
    piezas.push(dt => { t += dt;
      if (fase === 'muestra' && t > 3000) { t = 0; n = 0; ts.classList.add('abierto'); fase = 'tipea'; }
      else if (fase === 'tipea' && t > 70) { t = 0; pinta('contraseña: ', CL.slice(0, ++n)); if (n >= CL.length) { fase = 'pausa'; } }
      else if (fase === 'pausa' && t > 700) { t = 0; n = 0; ts.classList.remove('abierto'); fase = 'huella'; }
      else if (fase === 'huella' && t > 45) { t = 0; pinta('$2b$12$', azar(22)); if (++n > 12) fase = 'muestra'; } }); }

  // en todos lados: el saludo en los seis idiomas
  const ho = $('[data-hola]'), HO = [['es', 'Hola'], ['en', 'Hello'], ['pt', 'Olá'], ['fr', 'Bonjour'], ['zh', '你好'], ['hi', 'नमस्ते']];
  if (ho && !quieto) { let i = 0, t = 0; piezas.push(dt => { if ((t += dt) < 1700) return; t = 0; i = (i + 1) % HO.length; const s = document.createElement('span'); s.lang = HO[i][0]; s.textContent = HO[i][1]; ho.replaceChildren(s); }); }

  // ── el motor 3D de verdad, en la pieza grande ──
  // La foto se ve desde el primer momento; el motor (unos 2,5 MB) llega cuando la página terminó de cargar y el navegador está libre.
  // En el celular no se carga solo: se carga al tocar «Movelo vos». Se detiene fuera de la pantalla.
  const tm = $('#b-motor'), fr = tm && $('iframe', tm), est = tm && $('[data-est]', tm), mv = tm && $('[data-mover]', tm);
  if (tm) {
    let M = null, pedido = 0, mano = false, ver = true, raf = 0, last = 0; const y0 = .2;
    const liviano = matchMedia('(max-width:860px) and (pointer:coarse)').matches || (navigator.deviceMemory || 4) < 4;
    const estado = (txt, vivo) => { est.replaceChildren(); if (vivo) { const l = document.createElement('span'); l.className = 'led'; est.append(l); } est.append(txt); est.classList.toggle('vivo', !!vivo); };
    const cargar = () => { if (pedido) return; pedido = 1; estado('Cargando el motor…');
      fr.src = '/motor/beta/index.html?app=olumi&escena=olumi-web-v7&nuevo=1&ver=1&embebida=1&tema=' + (oscuro() ? 'oscuro' : 'claro'); };
    fr.addEventListener('load', () => { let n = 0; const k = setInterval(() => { let q = null; try { q = fr.contentWindow.__maqueta; } catch (e) {} if (q && q.motor) { clearInterval(k); listo(q.motor); } else if (++n > 120) { clearInterval(k); estado('Foto · el motor no cargó'); } }, 250); });
    const luz = () => { try { M.ponerHora(oscuro() ? 'azul' : 'manana'); } catch (e) {} };
    function listo(m) { M = m;
      try { const s = fr.contentDocument.createElement('style'); s.textContent = 'body>*:not(#m3d){display:none!important}html,body{background:transparent!important}'; fr.contentDocument.head.appendChild(s); } catch (e) {}
      M.ir({ tx: 13, tz: 16, yaw: y0, pitch: .92, d: 92 }, .01); luz();
      setTimeout(() => { tm.classList.add('listo'); estado('En vivo · en tu navegador', true); if (mano) tomar(); else if (!quieto) raf = requestAnimationFrame(gira); }, 500); }
    function gira(now) { raf = 0; if (!ver || !M || mano) return; if (now - last > 33) { last = now; Object.assign(M.C, { yaw: y0 + now / 90000, tx: 13, tz: 16, pitch: .92, d: 92 }); M.dirty = true; } raf = requestAnimationFrame(gira); }
    const tomar = () => { tm.classList.add('mano'); fr.tabIndex = 0; fr.removeAttribute('aria-hidden'); mv.lastChild.textContent = 'Listo'; estado(matchMedia('(pointer:coarse)').matches ? 'Un dedo mueve · dos dedos giran' : 'Arrastrá para mover · clic derecho para girar', true); };
    mv.addEventListener('click', () => {
      if (!mano) { mano = true; if (M) tomar(); else { cargar(); mv.lastChild.textContent = 'Cargando…'; } }
      else { mano = false; tm.classList.remove('mano'); fr.tabIndex = -1; fr.setAttribute('aria-hidden', 'true'); mv.lastChild.textContent = 'Movelo vos'; estado('En vivo · en tu navegador', true); if (!quieto && !raf) raf = requestAnimationFrame(gira); } });
    if (liviano) estado('Foto por ahora'); else { const ya = () => setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 200)))(cargar, { timeout: 2500 }), 400);
      document.readyState === 'complete' ? ya() : addEventListener('load', ya, { once: true }); }
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { ver = e[0].isIntersecting; if (ver && M && !raf && !mano && !quieto) raf = requestAnimationFrame(gira); }).observe(tm);
    new MutationObserver(() => M && luz()).observe(html, { attributes: true, attributeFilter: ['data-mode'] });
  }

  // ── tecnología: las tres escenas reales del motor ──
  $$('.esc button').forEach(b => b.addEventListener('click', () => { const v = b.dataset.ver, box = b.closest('.tc-vis');
    $$('[data-esc]', box).forEach(e => e.classList.toggle('ve', e.dataset.esc === v)); $$('.esc button', box).forEach(o => o.setAttribute('aria-pressed', o === b)); }));

  // ── lo nuevo: sale de novedades.json ──
  const lin = $('[data-linea]'), todas = $('[data-todas]'), cuenta = $('[data-cuenta]');
  const MES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'set.', 'oct.', 'nov.', 'dic.'], MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  const COLOR = { unity: 'var(--ut)', olumi: 'var(--olumi)', ondi: 'var(--ondi)', kliva: 'var(--kliva)', girvo: 'var(--girvo)' }, ESTADO = { publicado: 'Publicado', prueba: 'En prueba', interno: 'Uso interno' };
  const VISIBLES = 7, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  if (lin) fetch('novedades.json', { cache: 'no-cache' }).then(r => r.json()).then(d => {
    const L = d.items.slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    L.forEach((it, i) => { const [y, m, dd] = it.fecha.split('-').map(Number), li = el('li', i >= VISIBLES ? 'oculto' : ''), t = el('time', '', dd + ' ' + MES[m - 1]), h = el('h3');
      t.dateTime = it.fecha; li.style.setProperty('--c', COLOR[it.area] || 'var(--ut)');
      if (it.enlace) { const a = el('a', '', it.titulo); a.href = it.enlace; h.append(a); } else h.append(it.titulo);
      h.append(el('span', 'est ' + it.estado, ESTADO[it.estado] || it.estado)); li.append(t, h, el('p', '', it.texto)); lin.append(li); });
    const [y, m] = L[0].fecha.split('-').map(Number), n = L.filter(x => x.fecha.startsWith(L[0].fecha.slice(0, 7))).length;
    cuenta.firstChild.textContent = n; cuenta.lastChild.textContent = 'novedades en ' + MESL[m - 1] + ' de ' + y + ', publicadas o en prueba'; cuenta.hidden = false;
    if (L.length > VISIBLES) { todas.textContent = 'Ver todas (' + L.length + ')'; todas.hidden = false; todas.addEventListener('click', () => { $$('.oculto', lin).forEach(x => x.classList.remove('oculto')); todas.hidden = true; }, { once: true }); }
  }).catch(() => { lin.append(el('li', '', 'No se pudo leer la lista de novedades.')); });
})();
