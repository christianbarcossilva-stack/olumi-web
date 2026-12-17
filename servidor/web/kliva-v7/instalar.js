// ---- Instalar (vista previa 17/12): la planta en plano detrás de las placas. Cuando la sección entra a la pantalla, el alta de Lucía sale del servidor
//      por los cables, llega a cada lector, el lector se pone verde y la puerta se abre. Una sola vez; con «reducir movimiento», el plano ya habilitado. ----
(() => {
  const sec = document.getElementById('instalar'); if (!sec) return;
  const $ = id => document.getElementById(id), cv = $('plano'), g = cv.getContext('2d'), R = document.documentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, P = 26, V = 760, ABRE = .5;   // ancho de puerta (px), velocidad del alta (px/s), lo que tarda en abrir (s)
  const MARCAS = ['Hikvision', 'Dahua', 'Intelbras', 'Control iD', 'Relojes ZKTeco'], TILDE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  let W = 0, H = 0, PAR = [], LEC = [], TAPA = [], t = quieto ? 99 : 0, t0 = 0, raf = 0, ya = quieto, hechos = -1;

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
    const elig = PU.map(d => [d, (fuera(d) ? 0 : 1) + rnd()]).sort((a, b) => a[1] - b[1]).slice(0, 12).map(x => x[0]);
    const tr = abajo ? null : Math.round(s.x0 - Math.max(14, Math.min(40, (s.x0 - tx.x1) / 2))), O = abajo ? [(s.x0 + s.x1) / 2, s.y1] : [s.x0, (s.y0 + s.y1) / 2];
    LEC = elig.map((d, i) => {
      const h = d.v ? [d.c, d.q - P / 2] : [d.q - P / 2, d.c], lx = d.v ? d.c - d.s * 8 : d.q + P / 2 + 8, ly = d.v ? d.q + P / 2 + 8 : d.c - d.s * 8;
      const cam = abajo ? [O, [O[0], ly], [lx, ly]] : [O, [tr, O[1]], [tr, ly], [lx, ly]], L = [0];
      for (let k = 1; k < cam.length; k++) L.push(L[k - 1] + Math.abs(cam[k][0] - cam[k - 1][0]) + Math.abs(cam[k][1] - cam[k - 1][1]));
      return { d, h, lx, ly, cam, L, llega: L[L.length - 1] / V, marca: i % MARCAS.length };
    }).sort((a, b) => a.llega - b.llega);
    // la tarjeta del servidor: cuántos equipos de cada marca
    const n = MARCAS.map((_, k) => LEC.filter(l => l.marca === k).length);
    $('srvDe').textContent = 'de ' + LEC.length + ' equipos';
    $('srvM').innerHTML = MARCAS.map((mk, k) => n[k] ? `<li data-m="${k}"><i>${TILDE}</i><b>${mk}</b><small>${n[k]} ${n[k] === 1 ? 'equipo' : 'equipos'}</small></li>` : '').join('');
    hechos = -1;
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
    const fin = t > LEC.reduce((x, l) => Math.max(x, l.llega), 0) + ABRE;
    g.globalAlpha = fin ? C.viA * .7 : C.viA; g.strokeStyle = C.vi; g.lineWidth = 1.4; g.shadowColor = C.vi; g.shadowBlur = dia ? 0 : 8; g.beginPath();
    const puntas = LEC.map(l => tramo(l, Math.min(l.L[l.L.length - 1], t * V))); g.stroke(); g.shadowBlur = 0; g.globalAlpha = 1;
    if (!fin) LEC.forEach((l, i) => { if (t > 0 && t < l.llega) { g.fillStyle = C.vi; g.shadowColor = C.vi; g.shadowBlur = 12; g.beginPath(); g.arc(puntas[i][0], puntas[i][1], 2.6, 0, 7); g.fill(); g.shadowBlur = 0; } });
    // puertas y lectores
    for (const l of LEC) {
      const d = l.d, k = ease((t - l.llega) / ABRE), fi = k * Math.PI / 2, [hx, hy] = l.h;
      const dir = (f) => d.v ? [d.s * Math.sin(f), Math.cos(f)] : [Math.cos(f), d.s * Math.sin(f)];
      if (k > 0) { g.strokeStyle = C.arco; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); for (let j = 0; j <= 12; j++) { const [ux, uy] = dir(fi * j / 12); g[j ? 'lineTo' : 'moveTo'](hx + ux * P, hy + uy * P); } g.stroke(); g.setLineDash([]); }
      const [ux, uy] = dir(fi); g.strokeStyle = C.hoja; g.lineWidth = 2; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + ux * P, hy + uy * P); g.stroke();
      // el lector: una cajita al lado de la puerta, con su luz
      const on = t >= l.llega, w = d.v ? 6 : 10, h = d.v ? 10 : 6; g.strokeStyle = C.lec; g.lineWidth = 1.2; g.beginPath(); g.roundRect(l.lx - w / 2, l.ly - h / 2, w, h, 2); g.stroke();
      g.fillStyle = on ? C.ok : C.apag; if (on && !dia) { g.shadowColor = C.ok; g.shadowBlur = 10; } g.beginPath(); g.arc(l.lx, l.ly, 1.8, 0, 7); g.fill(); g.shadowBlur = 0;
      const ar = t - l.llega; if (ar > 0 && ar < .7) { g.strokeStyle = C.ok; g.globalAlpha = 1 - ar / .7; g.lineWidth = 1.5; g.beginPath(); g.arc(l.lx, l.ly, 4 + ar * 26, 0, 7); g.stroke(); g.globalAlpha = 1; }
    }
    // nada encima del texto ni de la tarjeta: ahí el plano se apaga, con el borde suave
    g.globalCompositeOperation = 'destination-out';
    for (const [b, a] of TAPA) { g.fillStyle = g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = 36; g.fillRect(b.x0 - 10, b.y0 - 10, b.x1 - b.x0 + 20, b.y1 - b.y0 + 20); }
    g.shadowBlur = 0; g.globalCompositeOperation = 'source-over';
    // la tarjeta va a la par
    const n = LEC.filter(l => t >= l.llega).length;
    if (n !== hechos) { hechos = n; $('srvN').textContent = n; MARCAS.forEach((_, k) => { const li = sec.querySelector(`.srv-m li[data-m="${k}"]`); if (li) li.classList.toggle('ok', LEC.every(l => l.marca !== k || t >= l.llega)); }); }
    return fin;
  }
  const paso = ahora => { t = (ahora - t0) / 1000; raf = dibujar() ? 0 : requestAnimationFrame(paso); };
  const arrancar = () => { if (ya) return; ya = true; t0 = performance.now(); raf = requestAnimationFrame(paso); };
  let rT = 0; const re = () => { clearTimeout(rT); rT = setTimeout(() => { sembrar(); if (!raf) dibujar(); }, 120); };
  sembrar(); dibujar();
  if (!quieto && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); setTimeout(arrancar, 250); } }, { threshold: .3 }); io.observe($('srv')); }
  else { t = 99; dibujar(); }
  if ('ResizeObserver' in window) new ResizeObserver(re).observe(sec); else addEventListener('resize', re);
  // día o noche: se vuelve a dibujar el plano y las placas de descarga cambian de vidrio (descargas.js mira data-tema y data-theme; Kliva usa data-mode)
  new MutationObserver(() => { if (!raf) dibujar(); if (window.utDescargas) utDescargas.tono(); }).observe(R, { attributes: true, attributeFilter: ['data-mode'] });
})();
