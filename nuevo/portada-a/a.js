/* Portada A de Unity Tech · «señal viva» (17/12/2026).
   Lo que se mide acá es real: la ida y vuelta a nuestro servidor, lo que tardó la página, los cuadros por segundo de la fibra y la conexión.
   Lo que es ejemplo, la página lo dice en su chapita. Cada demostración corre solo mientras se ve. Con «reducir movimiento» nada se anima. */
(() => {
  'use strict';
  const d = document, $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const num = (n, dec = 0) => n.toLocaleString('es-UY', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const hora = () => new Date().toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;

  /* qué se ve: cada pieza se anima solo en pantalla */
  const enPant = new Map();
  const io = new IntersectionObserver(es => es.forEach(e => {
    const el = e.target; enPant.set(el, e.isIntersecting); el.classList.toggle('en', e.isIntersecting);
    if (e.isIntersecting && !el.classList.contains('visto')) { el.classList.add('visto'); (el._al || []).forEach(f => f()); }
  }), { rootMargin: '0px 0px -6% 0px' });
  const mirar = (el, f) => { if (!el) return; if (f) (el._al = el._al || []).push(f); io.observe(el); };
  const ve = el => enPant.get(el) && !d.hidden;
  const esperar = async el => { while (!ve(el)) await dormir(400); };
  $$('.ap').forEach(el => mirar(el));
  const cargada = new Promise(r => d.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }));

  /* barra */
  const nav = $('.nav'), mb = $('.mb');
  mb.addEventListener('click', () => mb.setAttribute('aria-expanded', nav.classList.toggle('abierto')));
  $$('#links a').forEach(a => a.addEventListener('click', () => { nav.classList.remove('abierto'); mb.setAttribute('aria-expanded', 'false'); }));

  /* la medida de verdad: ida y vuelta a nuestro servidor (un pedido chiquito, sin caché) */
  const ping = async () => {
    const t0 = performance.now();
    try { const r = await fetch('/icono.svg?p=' + Date.now().toString(36), { method: 'HEAD', cache: 'no-store' }); if (!r.ok) return null; } catch (e) { return null; }
    return performance.now() - t0;
  };

  /* novedades (una sola lista para el tablero y la línea de tiempo) */
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const COLP = { unity: '#F3EEE6', olumi: '#FF7A1A', ondi: '#3E7BFF', kliva: '#9D7CFF', girvo: '#1FD1B2', motor: '#BDB6AB' };
  const fecha = f => { const [, m, dd] = f.split('-').map(Number); return dd + ' ' + MES[m - 1]; };
  const est = e => { const s = d.createElement('span'); s.className = 'est' + (e === 'en prueba' ? ' pru' : ''); s.textContent = e === 'en prueba' ? 'En prueba' : 'Publicado'; return s; };
  const nov = fetch('novedades.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => null);
  const contar = (el, n) => {
    if (quieto) { el.textContent = num(n); return; }
    const t0 = performance.now(), f = t => { const p = Math.min(1, (t - t0) / 1500); el.textContent = num(Math.round(n * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };

  /* ───────── el tablero de la portada ───────── */
  const hero = $('#inicio'), feed = $('#t-feed');
  let heroVis = true;
  $('#t-con').textContent = location.protocol === 'https:' ? 'Cifrada · HTTPS' : /^(localhost|127\.)/.test(location.hostname) ? 'Local · prueba' : 'Sin cifrar';
  cargada.then(() => { const n = performance.getEntriesByType('navigation')[0]; $('#t-carga').textContent = num(((n && n.domContentLoadedEventEnd) || performance.now()) / 1000, 2); });

  const pings = [], spk = $('#spark'), sLn = spk.querySelector('.ln'), sAr = spk.querySelector('.area');
  const medir = async () => {
    const ms = await ping(); if (ms == null) return;
    pings.push(ms); $('#t-rtt').textContent = num(Math.round(ms));
    const v = pings.slice(-24); if (v.length < 2) return;
    const mx = Math.max(...v), mn = Math.min(...v), r = Math.max(1, mx - mn);
    const p = v.map((x, i) => [(120 - (v.length - 1 - i) * 120 / 23).toFixed(1), (27 - (x - mn) / r * 22).toFixed(1)]);
    const ln = 'M' + p.map(q => q.join(' ')).join('L'); sLn.setAttribute('d', ln); sAr.setAttribute('d', ln + `L120 30L${p[0][0]} 30Z`);
  };
  cargada.then(() => { medir(); let n = 0; const k = setInterval(() => { if (heroVis && !d.hidden) medir(); if (++n > 150) clearInterval(k); }, 2500); });

  let items = [], fi = 0;
  const filaFeed = (t, txt, e) => { const li = d.createElement('li'); li.innerHTML = '<time></time><span></span>'; li.children[0].textContent = t; li.children[1].textContent = txt; li.append(typeof e === 'string' ? Object.assign(d.createElement('span'), { className: 'est', textContent: e }) : e); return li; };
  nov.then(N => {
    if (!N) return;
    items = N.items;
    const m = N.mes, [, mm, dd] = m.hasta.split('-').map(Number);
    contar($('#t-mes'), m.cambios); $('#t-mes-s').textContent = `al ${dd}/${mm}`;
    $('#n-mes-s').textContent = `cambios en el código del 1 al ${dd} de ${MESL[mm - 1].toLowerCase()}`;
    mirar($('.contador'), () => contar($('#n-mes'), m.cambios));
    items.slice(0, 3).forEach(it => feed.append(filaFeed(fecha(it.fecha), it.titulo, est(it.estado)))); fi = 3;
    if (!quieto) setInterval(() => { if (!heroVis || d.hidden) return; feed.firstElementChild.remove(); const it = items[fi++ % items.length]; feed.append(filaFeed(fecha(it.fecha), it.titulo, est(it.estado))); }, 3400);
    linea(N.items);
  });

  /* ───────── la fibra: hilos que laten y se corren con el puntero ───────── */
  const cv = $('#fibra'), g = cv.getContext('2d'), NS = 72, CABLE = .28;
  const C4 = ['#FF7A1A', '#3E7BFF', '#9D7CFF', '#1FD1B2'], BL = '#F3EEE6';
  const sprites = {};
  const brillo = c => sprites[c] || (sprites[c] = (() => {
    const s = d.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.16, rgba(c, .95)); gr.addColorStop(.45, rgba(c, .22)); gr.addColorStop(1, rgba(c, 0));
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return s;
  })());
  let W = 0, H = 0, DPR = 1, HS = [], P = [], PU = [], RI = [], geo = {};
  let mx = 0, my = 0, tmx = 0, tmy = 0, fz = 0, dentro = false, raf = 0, tPrev = 0, fpsN = 0, fpsT = 0, latido = 0, suelto = 0, senales = 0;

  const armar = () => {
    const r = hero.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return;
    const mov = W < 700; DPR = Math.min(devicePixelRatio || 1, mov ? 1.75 : 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    /* en la compu el cable corre abajo y los hilos se abren detrás del tablero; en el teléfono y la tablet, en su franja debajo del título */
    const ba = $('#banda'), bb = ba.offsetHeight ? ba.getBoundingClientRect() : null, bt = bb ? bb.top - r.top : 0, bh = bb ? bb.height : 0;
    const n = mov ? 9 : 13, col = mov ? [1, 3, 5, 7] : [2, 5, 8, 11];
    const cy = bb ? bt + bh * .58 : H * .86, sx = bb ? W * .2 : W * .33; geo = { cy, sx, mov };
    HS = []; P = [];
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), ci = col.indexOf(i), off = (f - .5) * (mov ? 6 : 8), ye = bb ? bt + bh * (.02 + .96 * f) : H * (.06 + .88 * f), pts = [];
      for (let k = 0; k < NS; k++) {
        const s = k / (NS - 1); let x, y, u = 0;
        if (s <= CABLE) { x = -30 + (sx + 30) * (s / CABLE); y = cy + off * .5; }
        else {
          u = (s - CABLE) / (1 - CABLE); const m = 1 - u, a = m * m * m, b = 3 * m * m * u, c = 3 * m * u * u, e = u * u * u;
          x = a * sx + b * (sx + W * (bb ? .16 : .2)) + c * W * (bb ? .5 : .6) + e * (W + 40); y = (a + b) * (cy + off) + (c + e) * ye;
        }
        pts.push({ x, y, u });
      }
      HS.push({ pts, col: ci < 0 ? BL : C4[ci], color: ci >= 0, a: ci < 0 ? .1 + .1 * Math.abs(Math.sin(i * 1.7)) : .5, w: ci < 0 ? 1 : 1.5, fase: i * .9 });
      P.push(pts.map(p => ({ x: p.x, y: p.y })));
    }
    if (quieto || !raf) { mover(performance.now()); dibujar(); }
  };

  const mover = t => {
    const R = geo.mov ? 110 : 170, R2 = R * R, F = (geo.mov ? 26 : 40) * fz;
    for (let i = 0; i < HS.length; i++) {
      const h = HS[i], src = h.pts, dst = P[i];
      for (let k = 0; k < NS; k++) {
        const p = src[k]; let x = p.x, y = p.y;
        if (p.u > 0) {
          if (!quieto) y += Math.sin(t * .0007 + h.fase + k * .16) * (geo.mov ? 4 : 7) * p.u;
          if (F > .5) { const dx = x - mx, dy = y - my, dd = dx * dx + dy * dy; if (dd < R2) { const di = Math.sqrt(dd) || 1, q = 1 - di / R, e = q * q * F * Math.min(1, p.u * 3); x += dx / di * e * .35; y += dy / di * e; } }
        }
        dst[k].x = x; dst[k].y = y;
      }
    }
  };

  const camino = (pts, a, b) => { const i0 = Math.max(0, Math.floor(a)), i1 = Math.min(NS - 1, Math.ceil(b)); g.moveTo(pts[i0].x, pts[i0].y); for (let k = i0 + 1; k <= i1; k++) g.lineTo(pts[k].x, pts[k].y); };

  const dibujar = () => {
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
    HS.forEach((h, i) => { g.beginPath(); camino(P[i], Math.floor(NS * CABLE) - 1, NS - 1); g.strokeStyle = rgba(h.col, h.a); g.lineWidth = h.w; g.stroke(); });
    const { cy, sx, mov } = geo, cw = mov ? 9 : 13;
    g.beginPath(); g.moveTo(-30, cy); g.lineTo(sx, cy); g.strokeStyle = '#1b1a19'; g.lineWidth = cw; g.lineCap = 'butt'; g.stroke();
    g.beginPath(); g.moveTo(-30, cy - cw * .26); g.lineTo(sx, cy - cw * .26); g.strokeStyle = 'rgba(243,238,230,.26)'; g.lineWidth = 1; g.stroke();
    const fg = g.createLinearGradient(0, cy - cw, 0, cy + cw); fg.addColorStop(0, '#4a4743'); fg.addColorStop(.45, '#d8d1c5'); fg.addColorStop(1, '#3a3835');
    g.fillStyle = fg; g.beginPath(); (g.roundRect ? g.roundRect(sx - 8, cy - cw * .78, 16, cw * 1.56, 3) : g.rect(sx - 8, cy - cw * .78, 16, cw * 1.56)); g.fill();
    g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
    for (const p of PU) {
      const pts = P[p.h], h = HS[p.h], s = Math.min(p.s, NS - 1), enCable = s < NS * CABLE, c = enCable ? BL : h.col, i = Math.floor(s), fr = s - i;
      const hx = pts[i].x + (pts[Math.min(NS - 1, i + 1)].x - pts[i].x) * fr, hy = pts[i].y + (pts[Math.min(NS - 1, i + 1)].y - pts[i].y) * fr, j = Math.max(0, Math.floor(s - p.len));
      const gr = g.createLinearGradient(pts[j].x, pts[j].y, hx, hy); gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(1, rgba(c, .9 * p.f));
      g.beginPath(); camino(pts, s - p.len, s); g.lineTo(hx, hy); g.strokeStyle = gr; g.lineWidth = h.color || enCable ? 2.2 : 1.6; g.stroke();
      const r = (enCable ? 14 : h.color ? 16 : 10) * p.f; g.globalAlpha = Math.min(1, p.f); g.drawImage(brillo(c), hx - r, hy - r, r * 2, r * 2); g.globalAlpha = 1;
    }
    for (const r of RI) { g.beginPath(); g.arc(r.x, r.y, r.r, 0, 7); g.strokeStyle = `rgba(243,238,230,${r.a})`; g.lineWidth = 1.2; g.stroke(); }
    g.globalCompositeOperation = 'source-over';
  };

  const lanzar = (h, s = 0, f = 1, v = .026) => PU.push({ h, s, f, v: v * (.9 + Math.random() * .2), len: HS[h].color ? 9 : 6 });
  const cuadro = t => {
    raf = 0; if (!heroVis || d.hidden) return;
    const dt = Math.min(50, t - (tPrev || t)); tPrev = t;
    if (++fpsN && t - fpsT >= 1000) { $('#t-fps').textContent = Math.round(fpsN * 1000 / (t - fpsT)); fpsN = 0; fpsT = t; }
    mx += (tmx - mx) * .14; my += (tmy - my) * .14; fz += ((dentro ? 1 : 0) - fz) * .06;
    if (t > latido) { latido = t + 3200; HS.forEach((h, i) => h.color && lanzar(i)); }
    if (t > suelto) { suelto = t + 420 + Math.random() * 520; const w = HS.map((h, i) => h.color ? -1 : i).filter(i => i >= 0); lanzar(w[Math.random() * w.length | 0], 0, .55); }
    for (let i = PU.length - 1; i >= 0; i--) { PU[i].s += PU[i].v * dt; if (PU[i].s - PU[i].len > NS) PU.splice(i, 1); }
    for (let i = RI.length - 1; i >= 0; i--) { const r = RI[i]; r.r += dt * .12; r.a -= dt * .0011; if (r.a <= 0) RI.splice(i, 1); }
    mover(t); dibujar(); raf = requestAnimationFrame(cuadro);
  };
  const arrancar = () => { if (!raf && !quieto && heroVis && !d.hidden && W) { tPrev = 0; fpsN = 0; fpsT = performance.now(); raf = requestAnimationFrame(cuadro); } };

  const punto = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  hero.addEventListener('pointermove', e => { [tmx, tmy] = punto(e); if (!dentro) { mx = tmx; my = tmy; } dentro = true; });
  hero.addEventListener('pointerleave', () => { dentro = false; });
  cv.addEventListener('pointerdown', e => {
    if (quieto) return;
    const [x, y] = punto(e); let best = 1e9, bh = 0, bk = 0;
    P.forEach((pts, h) => pts.forEach((p, k) => { const dd = (p.x - x) ** 2 + (p.y - y) ** 2; if (dd < best) { best = dd; bh = h; bk = k; } }));
    lanzar(bh, bk, 1.5, .034); HS.forEach((h, i) => h.color && lanzar(i, 0, 1.2, .03));
    RI.push({ x, y, r: 4, a: .7 });
    feed.prepend(filaFeed(hora().slice(0, 5), 'Mandaste una señal por la fibra', 'vos')); while (feed.children.length > 3) feed.lastElementChild.remove();
    $('#t-pie').textContent = ++senales === 1 ? 'Esa luz la largaste vos: tu navegador la dibuja en vivo.' : `Van ${senales} señales tuyas por la fibra.`;
  });
  if (quieto) { $('#t-fps').parentElement.innerHTML = '<b class="txt" id="t-fps">En pausa</b>'; $('#t-pie').textContent = 'Con «reducir movimiento» la fibra queda quieta; lo demás se mide igual.'; }
  new ResizeObserver(armar).observe(hero);
  new IntersectionObserver(e => { heroVis = e[0].isIntersecting; arrancar(); }).observe(hero);
  d.addEventListener('visibilitychange', arrancar);

  /* manifiesto: las palabras se encienden al bajar */
  const man = $('.manifiesto'); let ws = [];
  if (man && !quieto) {
    const t = man.textContent.trim().split(/\s+/); man.textContent = '';
    t.forEach((w, i) => { const s = d.createElement('span'); s.className = 'w'; s.textContent = w; man.append(s, i < t.length - 1 ? ' ' : ''); ws.push(s); });
  }
  let pend = false;
  const alBajar = () => {
    pend = false; nav.classList.toggle('sc', scrollY > 20);
    if (ws.length) { const r = man.getBoundingClientRect(), vh = innerHeight, p = Math.max(0, Math.min(1, (vh * .88 - r.top) / (vh * .55 + r.height * .3))); const n = Math.round(p * ws.length); ws.forEach((w, i) => w.classList.toggle('on', i < n)); }
  };
  addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(alBajar); } }, { passive: true }); alBajar();

  /* 01 · el motor de verdad (en la compu, cuando la tarjeta aparece y la página ya cargó; en el teléfono queda la captura) */
  const mo = $('#motor'), mf = mo.querySelector('iframe');
  if (!matchMedia('(pointer:coarse)').matches && innerWidth > 860 && (navigator.deviceMemory || 8) >= 4) mirar(mo, () => cargada.then(() =>
    (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { mf.src = '/motor/beta/index.html?app=olumi&escena=olumi-web-v7&nuevo=1&ver=1&embebida=1&tema=claro'; }, { timeout: 2500 })));
  mf.addEventListener('load', () => {
    if (!mf.getAttribute('src')) return; let n = 0;
    const k = setInterval(() => { let q = null; try { q = mf.contentWindow.__maqueta; } catch (e) { } if (q && q.motor) { clearInterval(k); listo(q.motor); } else if (++n > 120) clearInterval(k); }, 250);
  });
  const listo = M => {
    try { const s = mf.contentDocument.createElement('style'); s.textContent = 'body>*:not(#m3d){display:none!important}html,body{background:transparent!important}'; mf.contentDocument.head.appendChild(s); } catch (e) { }
    M.ir({ tx: 13, tz: 16, yaw: .2, pitch: .92, d: 96 }, .01); try { M.ponerHora('azul'); } catch (e) { }
    setTimeout(() => { mo.classList.add('listo'); const c = $('#m-chapa'); c.textContent = 'En vivo · nuestro motor, en tu navegador'; c.classList.add('vivo'); }, 600);
    if (quieto) return; let u = 0;
    const gira = t => { if (ve(mo) && t - u > 33) { u = t; Object.assign(M.C, { yaw: .2 + t / 60000, tx: 13, tz: 16, pitch: .92, d: 96 }); M.dirty = true; } requestAnimationFrame(gira); };
    requestAnimationFrame(gira);
  };

  /* 02 · un flujo que corre solo (simulación: la hora es la tuya) */
  const fl = $('#flujo'), pasos = [...fl.children], pzf = fl.closest('.pz');
  if (quieto) pasos.forEach(p => p.classList.add('ok'));
  else (async () => { for (;;) { await esperar(pzf); pasos.forEach(p => { p.className = 'paso'; p.querySelector('small').textContent = ''; }); await dormir(500);
    for (const p of pasos) { await esperar(pzf); p.classList.add('on'); p.querySelector('small').textContent = hora(); await dormir(1100); p.classList.replace('on', 'ok'); }
    await dormir(2400); } })();

  /* 03 · el agente contesta (ejemplo) */
  const ch = $('#chat'), [gc, ga, tk] = ch.children, gs = ga.querySelector('span'), pzc = ch.closest('.pz');
  const RESP = 'Listo: abrí el ticket T-0152 con prioridad alta. Diego pasa hoy a las 15:30.';
  if (quieto) { gc.classList.add('v'); ga.classList.add('v'); tk.classList.add('v'); gs.textContent = RESP; }
  else (async () => { for (;;) { await esperar(pzc); [gc, ga, tk].forEach(x => x.classList.remove('v')); gs.textContent = ''; await dormir(500);
    gc.classList.add('v'); await dormir(1100); gs.innerHTML = '<span class="puntos"><i></i><i></i><i></i></span>'; ga.classList.add('v'); await dormir(1300);
    for (let i = 1; i <= RESP.length; i++) { gs.textContent = RESP.slice(0, i); await dormir(26); }
    await dormir(400); tk.classList.add('v'); await dormir(4200); } })();

  /* 04 · la huella, calculada en tu navegador */
  const hin = $('#h-in'), hout = $('#h-out'); let tocado = false;
  const huella = async v => {
    if (!(crypto && crypto.subtle)) { hout.textContent = 'Tu navegador no calcula huellas en una conexión sin cifrar.'; return; }
    const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))].map(x => x.toString(16).padStart(2, '0')).join('');
    hout.innerHTML = ''; hout.append(Object.assign(d.createElement('b'), { textContent: hex.slice(0, 32) }), hex.slice(32));
  };
  hin.addEventListener('input', () => { tocado = true; huella(hin.value); });
  huella('');
  mirar(hin.closest('.pz'), async () => { const v = 'MiClave2026'; if (quieto) { hin.value = v; return huella(v); } await dormir(500); for (let i = 1; i <= v.length && !tocado; i++) { hin.value = v.slice(0, i); huella(hin.value); await dormir(110); } });

  /* 05 · tu pantalla y seis idiomas */
  const ua = navigator.userAgent;
  const so = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'and' : /Windows/.test(ua) ? 'win' : /Mac OS X/.test(ua) ? 'mac' : /Linux|CrOS/.test(ua) ? 'linux' : 'web';
  const sel = $(`#so [data-so="${so === 'and' ? 'web' : so}"]`); if (sel) sel.classList.add('aca');
  $('#yo').textContent = (so === 'and' ? 'Estás en Android: va en el navegador' : `Estás en ${{ ios: 'iPhone', win: 'Windows', mac: 'Mac', linux: 'Linux', web: 'un navegador' }[so]}`) + ` · tu navegador habla «${navigator.language}»`;
  const FR = [['es', 'Tu empresa, en vivo.'], ['en', 'Your business, live.'], ['pt', 'Sua empresa, ao vivo.'], ['fr', 'Votre entreprise, en direct.'], ['zh', '您的企业，实时在线。'], ['hi', 'आपका व्यवसाय, लाइव।']];
  const fr = $('#frase'), idi = $$('#idi span'), pzp = fr.closest('.pz'); let fk = 0; idi[0].classList.add('on');
  if (!quieto) setInterval(async () => { if (!ve(pzp)) return; fr.classList.add('fuera'); await dormir(350); fk = (fk + 1) % FR.length; fr.lang = FR[fk][0]; fr.textContent = FR[fk][1]; idi.forEach((s, i) => s.classList.toggle('on', i === fk)); fr.classList.remove('fuera'); }, 2400);

  /* 06 · tiempo real: el aviso va a nuestro servidor y vuelve (la ida y vuelta se mide de verdad) */
  const rb = $('#rt-btn'), rl = $('#rt-list'), rms = $('#rt-ms'), pzr = rb.closest('.pz'); let auto = true;
  const llegar = async () => {
    if (rb.disabled) return; rb.disabled = true; rb.textContent = 'Enviando…';
    const ms = await ping(), li = d.createElement('li'); li.className = 'nuevo'; li.innerHTML = '<time></time><span></span><em></em>';
    li.children[0].textContent = hora().slice(0, 5); li.children[1].textContent = 'Diego llegó a Barraca Norte'; li.children[2].textContent = ms == null ? 'sin señal' : num(Math.round(ms)) + ' ms';
    rl.prepend(li); while (rl.children.length > 3) rl.lastElementChild.remove();
    rb.textContent = ms == null ? 'Sin señal' : 'Enviado'; rb.classList.add('ok');
    rms.innerHTML = ''; rms.append(ms == null ? 'No pudimos llegar al servidor.' : 'Ida y vuelta a nuestro servidor: ', ...(ms == null ? [] : [Object.assign(d.createElement('b'), { textContent: num(Math.round(ms)) + ' ms' })]), auto ? ' · se toca solo hasta que lo toques vos.' : '');
    setTimeout(() => { rb.disabled = false; rb.textContent = 'Llegué a la obra'; rb.classList.remove('ok'); }, 1600);
  };
  rb.addEventListener('click', () => { auto = false; llegar(); });
  if (!quieto) setInterval(() => { if (auto && ve(pzr)) llegar(); }, 5200);

  /* lo nuevo: la línea de tiempo sale de novedades.json */
  const MAX = 8;
  function linea(L) {
    const ol = $('#linea'), bt = $('#vertodo'); let mesAnt = '';
    L.forEach((it, i) => {
      const [y, m] = it.fecha.split('-').map(Number), clave = y + '-' + m;
      if (clave !== mesAnt) { mesAnt = clave; const h = d.createElement('li'); h.className = 'mes'; h.textContent = MESL[m - 1] + ' ' + y; if (i >= MAX) h.hidden = true; ol.append(h); }
      const li = d.createElement('li'); li.className = 'hito'; li.hidden = i >= MAX;
      li.innerHTML = '<time></time><span class="nodo"></span><div><h3></h3><p></p></div>';
      li.children[0].textContent = fecha(it.fecha); li.children[0].dateTime = it.fecha; li.children[1].style.setProperty('--c', COLP[it.producto] || BL);
      li.querySelector('h3').textContent = it.titulo; li.querySelector('p').textContent = it.texto; li.append(est(it.estado)); ol.append(li);
    });
    if (L.length > MAX) { bt.hidden = false; bt.textContent = `Ver todo (${L.length})`; bt.addEventListener('click', () => { ol.querySelectorAll('[hidden]').forEach(x => { x.hidden = false; }); bt.remove(); }); }
  }

  /* cómo trabajamos y el cierre: la luz corre por su línea solo mientras se ven */
  const ps = $('#pasos'); const ancho = () => ps.style.setProperty('--pw', ps.offsetWidth + 'px'); ancho(); addEventListener('resize', ancho); mirar(ps); mirar($('.cierre'));
})();
