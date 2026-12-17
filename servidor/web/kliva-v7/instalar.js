// ---- Instalar: la planta en plano detrás de las placas. Cuando la sección entra a la pantalla, el alta de Lucía sale del servidor
//      por los cables, llega a cada lector, el lector se pone verde y la puerta se abre. Una sola vez; con «reducir movimiento», el plano ya habilitado.
//      Vista previa 17/12 noche («que cada una le ponga su toque de marca, quiero que me sorprendan»): las placas son credenciales. Al tocar «Descargar»
//      la placa se apoya en el lector (sus ondas sin contacto se prenden una tras otra), el botón dice «Acceso concedido» en verde, y tu servidor se
//      da de alta en la planta como un equipo más: sale un cable nuevo del servidor a una puerta libre, su lector se pone verde, la puerta se abre y la
//      tarjeta pasa a «13 de 13 equipos» con «Tu servidor» arriba de las marcas. Esta copia reemplaza a instalar.js cuando Christian diga sí. ----
(() => {
  const sec = document.getElementById('instalar'); if (!sec) return;
  const $ = id => document.getElementById(id), cv = $('plano'), g = cv.getContext('2d'), R = document.documentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, P = 26, V = 760, ABRE = .5;   // ancho de puerta (px), velocidad del alta (px/s), lo que tarda en abrir (s)
  const MARCAS = ['Hikvision', 'Dahua', 'Intelbras', 'Control iD', 'Relojes ZKTeco'], TILDE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const trad = s => (window.idiomas && idiomas.traducir ? idiomas.traducir(s) : s);   // dentro de las placas no traduce el observador (el bloque es data-noi18n)
  let W = 0, H = 0, PAR = [], LEC = [], TAPA = [], t = quieto ? 99 : 0, t0 = 0, raf = 0, ya = quieto, hechos = -1, TUYO = null, PTU = null;

  function sembrar() {
    const r = sec.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const caja = el => { const b = el.getBoundingClientRect(); return { x0: b.left - r.left, y0: b.top - r.top, x1: b.right - r.left, y1: b.bottom - r.top }; };
    const tx = caja(sec.querySelector('.inst-txt')), s = caja($('srv')), abajo = s.y0 > tx.y1 - 10; TAPA = [[tx, .86], [s, .72]];
    // la planta: se parte el rectángulo en salas (cada pared nueva trae su puerta, así todas las salas se comunican)
    let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, m = 18, MIN = W < 700 ? 96 : 150, PU = [];
    PAR = [{ a: [m, m], b: [W - m, m], h: [] }, { a: [W - m, m], b: [W - m, H - m], h: [] }, { a: [m, H - m], b: [W - m, H - m], h: [] }, { a: [m, m], b: [m, H - m], h: [] }];
    (function partir(x, y, w, h) {
      const pv = w >= MIN * 2, ph = h >= MIN * 2; if (!pv && !ph) return;
      const v = pv && (!ph || w > h * 1.15 || (w > h * .85 && rnd() < .5)), c = Math.round(v ? x + w * (.32 + rnd() * .36) : y + h * (.32 + rnd() * .36));
      const pa = v ? { a: [c, y], b: [c, y + h], h: [] } : { a: [x, c], b: [x + w, c], h: [] }; PAR.push(pa); PU.push({ v, pa, c, lo: (v ? y : x) + P, hi: (v ? y + h : x + w) - P, s: rnd() < .5 ? 1 : -1 });
      if (v) { partir(x, y, c - x, h); partir(c, y, x + w - c, h); } else { partir(x, y, w, c - y); partir(x, c, w, y + h - c); }
    })(m, m, W - m * 2, H - m * 2);
    // la puerta no cae donde llega otra pared
    const choca = (d, q) => PAR.some(p => p !== d.pa && [p.a, p.b].some(e => (d.v ? e[0] === d.c : e[1] === d.c) && Math.abs((d.v ? e[1] : e[0]) - q) < P / 2 + 10));
    PU.forEach(d => { for (let i = 0; i < 12; i++) { d.q = Math.round(d.lo + rnd() * Math.max(0, d.hi - d.lo)); if (!choca(d, d.q)) break; } d.pa.h.push(d.q); });
    // los lectores: doce puertas con Kliva, primero las que no quedan detrás del texto
    const fuera = d => !TAPA.some(([b]) => (d.v ? d.c : d.q) > b.x0 - 20 && (d.v ? d.c : d.q) < b.x1 + 20 && (d.v ? d.q : d.c) > b.y0 - 20 && (d.v ? d.q : d.c) < b.y1 + 20);
    //   la puerta a la vista más cerca de la tarjeta queda reservada para tu servidor: cerrada y con el lector apagado hasta que bajes Kliva
    const cx = (s.x0 + s.x1) / 2, cy = (s.y0 + s.y1) / 2, px = d => d.v ? d.c : d.q, py = d => d.v ? d.q : d.c;
    const orden = PU.map(d => [d, (fuera(d) ? 0 : 1) + rnd()]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    //   (lejos del borde de lo que tapa el plano, así se ve entera, y a un trecho de la tarjeta: que se vea viajar el alta; mejor arriba o abajo que al costado)
    const aire = d => Math.min(...TAPA.map(([b]) => Math.hypot(Math.max(b.x0 - px(d), 0, px(d) - b.x1), Math.max(b.y0 - py(d), 0, py(d) - b.y1))));
    const borde = d => Math.hypot(Math.max(s.x0 - px(d), 0, px(d) - s.x1), Math.max(s.y0 - py(d), 0, py(d) - s.y1));
    //   y a la vista cuando tocás «Descargar»: a media pantalla de las placas, para arriba o para abajo
    const pl = caja($('bajar')), vis = d => Math.abs(py(d) - (pl.y0 + pl.y1) / 2) < innerHeight / 2 - 70;
    const cerca = d => Math.abs(borde(d) - 150) + (aire(d) < 64 ? 1e4 : 0) + (vis(d) ? 0 : 3e3) + (px(d) > s.x1 ? 100 : 0) + (px(d) < 30 || px(d) > W - 30 || py(d) < 30 || py(d) > H - 30 ? 1e4 : 0);
    const tuya = PU.filter(fuera).sort((a, b) => cerca(a) - cerca(b))[0];
    const elig = orden.filter(d => d !== tuya).slice(0, 12);
    const tr = abajo ? null : Math.round(s.x0 - Math.max(14, Math.min(40, (s.x0 - tx.x1) / 2))), O = abajo ? [(s.x0 + s.x1) / 2, s.y1] : [s.x0, (s.y0 + s.y1) / 2];
    const lector = (d, marca) => {
      const h = d.v ? [d.c, d.q - P / 2] : [d.q - P / 2, d.c], lx = d.v ? d.c - d.s * 8 : d.q + P / 2 + 8, ly = d.v ? d.q + P / 2 + 8 : d.c - d.s * 8;
      const cam = abajo ? [O, [O[0], ly], [lx, ly]] : [O, [tr, O[1]], [tr, ly], [lx, ly]], L = [0];
      for (let k = 1; k < cam.length; k++) L.push(L[k - 1] + Math.abs(cam[k][0] - cam[k - 1][0]) + Math.abs(cam[k][1] - cam[k - 1][1]));
      return { d, h, lx, ly, cam, L, sale: 0, llega: L[L.length - 1] / V, marca };
    };
    LEC = elig.map((d, i) => lector(d, i % MARCAS.length)).sort((a, b) => a.llega - b.llega);
    PTU = tuya ? lector(tuya, -1) : null;
    if (PTU && !(PTU.lx < s.x0)) {   // el cable de tu servidor sale por el borde de la tarjeta que mira a su puerta (no pasa por detrás de ella)
      const { lx, ly } = PTU, ent = (a, lo, hi) => Math.max(lo + 30, Math.min(hi - 30, a));
      PTU.cam = lx > s.x1 ? [[s.x1, ent(ly, s.y0, s.y1)], [lx, ent(ly, s.y0, s.y1)], [lx, ly]] : ly < s.y0 ? [[ent(lx, s.x0, s.x1), s.y0], [ent(lx, s.x0, s.x1), ly], [lx, ly]] : [[ent(lx, s.x0, s.x1), s.y1], [ent(lx, s.x0, s.x1), ly], [lx, ly]];
      PTU.L = [0]; for (let k = 1; k < 3; k++) PTU.L.push(PTU.L[k - 1] + Math.abs(PTU.cam[k][0] - PTU.cam[k - 1][0]) + Math.abs(PTU.cam[k][1] - PTU.cam[k - 1][1]));
    }
    if (TUYO) sumarTuyo();
    // la tarjeta del servidor: cuántos equipos de cada marca
    const n = MARCAS.map((_, k) => LEC.filter(l => l.marca === k).length);
    $('srvM').innerHTML = MARCAS.map((mk, k) => n[k] ? `<li data-m="${k}"><i>${TILDE}</i><b>${mk}</b><small>${n[k]} ${n[k] === 1 ? 'equipo' : 'equipos'}</small></li>` : '').join('');
    if (TUYO) filaTuya(false);
    $('srvDe').textContent = 'de ' + LEC.length + ' equipos';
    hechos = -1;
  }
  // tu servidor, el equipo trece: sale del servidor cuando tocaste «Descargar» (TUYO.sale, en el reloj del plano)
  function sumarTuyo() {
    if (LEC.some(l => l.tuyo)) return;   // sin puerta a la vista (teléfono y tablet: el texto tapa el plano) igual cuenta en la tarjeta
    LEC.push(PTU ? Object.assign({}, PTU, { sale: TUYO.sale, llega: TUYO.sale + .7 + largo(PTU) / 900, tuyo: true, pulso: TUYO.pulso }) : { sale: TUYO.sale, llega: TUYO.sale + .5, tuyo: true, sin: true });
  }
  function filaTuya(nueva) {
    const ul = $('srvM'); let li = ul.querySelector('li[data-m="tu"]');
    if (!li) { li = document.createElement('li'); li.dataset.m = 'tu'; li.className = 'kl-tu' + (nueva && !quieto ? ' entra' : ''); li.innerHTML = `<i>${TILDE}</i><b>Tu servidor</b><small></small>`; ul.prepend(li); }
    li.querySelector('small').textContent = TUYO.so;
  }

  const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3);
  function tramo(l, hasta) {   // el pedazo de cable ya recorrido (y dónde va la punta)
    g.moveTo(l.cam[0][0], l.cam[0][1]); let p = l.cam[0];
    for (let k = 1; k < l.cam.length; k++) {
      if (hasta >= l.L[k]) { g.lineTo(l.cam[k][0], l.cam[k][1]); p = l.cam[k]; continue; }
      const f = (hasta - l.L[k - 1]) / (l.L[k] - l.L[k - 1]), a = l.cam[k - 1], b = l.cam[k]; p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; g.lineTo(p[0], p[1]); break;
    }
    return p;
  }
  const largo = l => l.L[l.L.length - 1], hecho = l => Math.min(largo(l), Math.max(0, (t - l.sale) / (l.llega - l.sale)) * largo(l));
  function dibujar() {
    if (!W) return; const dia = R.dataset.mode === 'light';
    const C = dia ? { par: 'rgba(16,20,28,.11)', hoja: 'rgba(16,20,28,.38)', arco: 'rgba(107,79,216,.42)', lec: 'rgba(16,20,28,.32)', apag: 'rgba(16,20,28,.22)', ok: '#1E9E62', vi: '#7656EC', viA: .5 }
      : { par: 'rgba(255,255,255,.085)', hoja: 'rgba(255,255,255,.42)', arco: 'rgba(157,124,255,.45)', lec: 'rgba(255,255,255,.3)', apag: 'rgba(255,255,255,.26)', ok: '#55D69B', vi: '#9D7CFF', viA: .55 };
    g.clearRect(0, 0, W, H); g.lineCap = 'round';
    // paredes, con el hueco de cada puerta
    g.strokeStyle = C.par; g.lineWidth = 2; g.beginPath();
    for (const p of PAR) {
      const v = p.a[0] === p.b[0], ax = v ? 1 : 0, cs = p.h.slice().sort((x, y) => x - y); let ini = p.a[ax];
      for (const q of cs) { if (v) { g.moveTo(p.a[0], ini); g.lineTo(p.a[0], q - P / 2); } else { g.moveTo(ini, p.a[1]); g.lineTo(q - P / 2, p.a[1]); } ini = q + P / 2; }
      if (v) { g.moveTo(p.a[0], ini); g.lineTo(p.a[0], p.b[1]); } else { g.moveTo(ini, p.a[1]); g.lineTo(p.b[0], p.a[1]); }
    }
    g.stroke();
    // los cables: lo recorrido, en violeta (un solo trazo: donde se juntan no se suma el brillo)
    const fin = t > LEC.reduce((x, l) => Math.max(x, l.llega, l.pulso || 0), 0) + ABRE + .8;
    g.globalAlpha = fin ? C.viA * .7 : C.viA; g.strokeStyle = C.vi; g.lineWidth = 1.4; g.shadowColor = C.vi; g.shadowBlur = dia ? 0 : 8; g.beginPath();
    const puntas = LEC.map(l => l.sin ? null : tramo(l, hecho(l))); g.stroke(); g.shadowBlur = 0; g.globalAlpha = 1;
    // el de tu servidor va más marcado: es el que acabás de sumar
    const tu = LEC.find(l => l.tuyo); if (tu && !tu.sin && t > tu.sale) { g.strokeStyle = C.vi; g.lineWidth = 2.2; g.shadowColor = C.vi; g.shadowBlur = dia ? 0 : 12; g.beginPath(); tramo(tu, hecho(tu)); g.stroke(); g.shadowBlur = 0; }
    if (!fin) LEC.forEach((l, i) => { if (!l.sin && t > l.sale && t < l.llega) { g.fillStyle = l.tuyo ? '#fff' : C.vi; g.shadowColor = C.vi; g.shadowBlur = l.tuyo ? 16 : 12; g.beginPath(); g.arc(puntas[i][0], puntas[i][1], l.tuyo ? 3.2 : 2.6, 0, 7); g.fill(); g.shadowBlur = 0; } });
    // puertas y lectores (la de tu servidor, cerrada y apagada hasta que bajes Kliva)
    const puerta = l => {
      const d = l.d, k = ease((t - l.llega) / ABRE), fi = k * Math.PI / 2, [hx, hy] = l.h;
      const dir = (f) => d.v ? [d.s * Math.sin(f), Math.cos(f)] : [Math.cos(f), d.s * Math.sin(f)];
      if (k > 0) { g.strokeStyle = C.arco; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); for (let j = 0; j <= 12; j++) { const [ux, uy] = dir(fi * j / 12); g[j ? 'lineTo' : 'moveTo'](hx + ux * P, hy + uy * P); } g.stroke(); g.setLineDash([]); }
      const [ux, uy] = dir(fi); g.strokeStyle = C.hoja; g.lineWidth = 2; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + ux * P, hy + uy * P); g.stroke();
      // el lector: una cajita al lado de la puerta, con su luz
      const on = t >= l.llega, w = d.v ? 6 : 10, h = d.v ? 10 : 6; g.strokeStyle = C.lec; g.lineWidth = 1.2; g.beginPath(); g.roundRect(l.lx - w / 2, l.ly - h / 2, w, h, 2); g.stroke();
      g.fillStyle = on ? C.ok : C.apag; if (on && !dia) { g.shadowColor = C.ok; g.shadowBlur = 10; } g.beginPath(); g.arc(l.lx, l.ly, 1.8, 0, 7); g.fill(); g.shadowBlur = 0;
      for (const ini of [l.llega, l.pulso]) { const z = l.tuyo ? 1.1 : .7, ar = t - ini; if (ini != null && ar > 0 && ar < z) { g.strokeStyle = C.ok; g.globalAlpha = 1 - ar / z; g.lineWidth = 1.5; g.beginPath(); g.arc(l.lx, l.ly, 4 + ar * (l.tuyo ? 40 : 26), 0, 7); g.stroke(); g.globalAlpha = 1; } }
    };
    LEC.forEach(l => l.sin || puerta(l));
    if (tu && !tu.sin && t > tu.llega) {   // y su nombre al lado del lector
      const a = Math.min(1, (t - tu.llega) / .4), txt = trad('Tu servidor'), F = getComputedStyle(document.body).fontFamily; g.font = `600 12px ${F}`;
      const w = g.measureText(txt).width + 14, x = Math.min(W - w - 22, tu.lx + 12), y = tu.ly - 11;
      g.globalAlpha = a; g.fillStyle = dia ? 'rgba(246,247,249,.9)' : 'rgba(18,16,28,.85)'; g.strokeStyle = C.vi; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, 22, 11); g.fill(); g.stroke();
      g.fillStyle = dia ? '#5B3FC2' : '#C9B8FF'; g.textBaseline = 'middle'; g.fillText(txt, x + 7, y + 11.5); g.globalAlpha = 1;
    }
    if (PTU && !tu) puerta(Object.assign({}, PTU, { llega: Infinity }));
    // nada encima del texto ni de la tarjeta: ahí el plano se apaga, con el borde suave
    g.globalCompositeOperation = 'destination-out';
    for (const [b, a] of TAPA) { g.fillStyle = g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = 36; g.fillRect(b.x0 - 10, b.y0 - 10, b.x1 - b.x0 + 20, b.y1 - b.y0 + 20); }
    g.shadowBlur = 0; g.globalCompositeOperation = 'source-over';
    // la tarjeta va a la par
    const n = LEC.filter(l => t >= l.llega).length;
    if (n !== hechos) { hechos = n; $('srvN').textContent = n; MARCAS.forEach((_, k) => { const li = sec.querySelector(`.srv-m li[data-m="${k}"]`); if (li) li.classList.toggle('ok', LEC.every(l => l.marca !== k || t >= l.llega)); });
      const lt = sec.querySelector('.srv-m li[data-m="tu"]'); if (lt && tu) lt.classList.toggle('ok', t >= tu.llega); }
    return fin;
  }
  const paso = ahora => { t = (ahora - t0) / 1000; raf = dibujar() ? 0 : requestAnimationFrame(paso); };
  const arrancar = () => { if (ya) return; ya = true; t0 = performance.now(); raf = requestAnimationFrame(paso); };
  const mover = () => { if (quieto) { dibujar(); return; } if (!ya) arrancar(); else if (!raf) raf = requestAnimationFrame(paso); };
  let rT = 0; const re = () => { clearTimeout(rT); rT = setTimeout(() => { sembrar(); if (!raf) dibujar(); }, 120); };
  sembrar(); dibujar();
  if (!quieto && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); setTimeout(arrancar, 250); } }, { threshold: .3 }); io.observe($('srv')); }
  else { t = 99; dibujar(); }
  if ('ResizeObserver' in window) new ResizeObserver(re).observe(sec); else addEventListener('resize', re);
  // día o noche: se vuelve a dibujar el plano y las placas de descarga cambian de vidrio (descargas.js mira data-tema y data-theme; Kliva usa data-mode)
  new MutationObserver(() => { if (!raf) dibujar(); }).observe(R, { attributes: true, attributeFilter: ['data-mode'] });

  // ---- las placas son credenciales: las ondas sin contacto en la esquina (se vuelven a poner si el componente redibuja las placas) ----
  const dl = $('bajar'), OLAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.8 8.8a5 5 0 0 1 0 6.4"/><path d="M10.5 6.5a8.5 8.5 0 0 1 0 11"/><path d="M13.2 4.3a12 12 0 0 1 0 15.4"/><path d="M15.9 2a15.5 15.5 0 0 1 0 20"/></svg>';
  const marcar = () => dl.querySelectorAll('.utdl-placa').forEach(p => p.querySelector('.kl-olas') || p.insertAdjacentHTML('beforeend', `<span class="kl-olas">${OLAS}</span>`));
  marcar(); new MutationObserver(marcar).observe(dl, { childList: true });
  const aviso = document.createElement('p'); aviso.className = 'kl-aviso'; aviso.setAttribute('role', 'status'); sec.append(aviso);
  const SO = { win: 'Windows', mac: 'Mac', linux: 'Linux' };
  // ---- tocar «Descargar»: la credencial se apoya en el lector y tu servidor entra a la planta ----
  dl.addEventListener('utdl:descarga', e => {
    const pl = e.detail.placa, so = SO[(e.detail.so || '').split('-')[0]] || '';
    if (pl) {
      const a = pl.querySelector('.utdl-acc a'); clearTimeout(pl._kl);
      if (a && !a.querySelector('.kl-ok')) a.insertAdjacentHTML('beforeend', `<span class="kl-ok">${TILDE}${trad('Acceso concedido')}</span>`);
      pl.classList.remove('kl-lee'); void pl.offsetWidth; pl.classList.add('kl-lee');
      pl._kl = setTimeout(() => pl.classList.remove('kl-lee'), 2800);
    }
    aviso.textContent = ''; setTimeout(() => { aviso.textContent = 'Acceso concedido. Tu descarga de Kliva empezó.'; }, 60);
    const ahora = quieto ? -99 : ya ? (performance.now() - t0) / 1000 : 0, antes = TUYO;
    if (!antes) { TUYO = { so, sale: ahora + .45 }; sumarTuyo(); filaTuya(true); $('srvDe').textContent = 'de ' + LEC.length + ' equipos'; hechos = -1; }
    else { TUYO.so = so; TUYO.pulso = ahora + .45; filaTuya(false); const l = LEC.find(x => x.tuyo); if (l) l.pulso = TUYO.pulso; }
    sec.querySelector('.srv-que').textContent = 'Tu servidor, dado de alta';
    mover();
    // la tarjeta creció una fila: lo que el plano no pisa se vuelve a medir (sin volver a sembrar, así no se borran los tildes)
    setTimeout(() => { const r = sec.getBoundingClientRect(), b = $('srv').getBoundingClientRect(); TAPA[1][0] = { x0: b.left - r.left, y0: b.top - r.top, x1: b.right - r.left, y1: b.bottom - r.top }; if (!raf) dibujar(); }, 450);
  });
})();
