/* Girvo · web pública v1: el guion de la historia (una noche en la tienda) y lo demás de la página.
   El flujo de la escena es el mismo dibujo que arma la app: cada capítulo prende su paso, el pulso viaja por el cable y abajo va el registro. */
(function () {
  'use strict';
  var D = document, H = D.documentElement, $ = function (q, r) { return (r || D).querySelector(q); }, $$ = function (q, r) { return [].slice.call((r || D).querySelectorAll(q)); };
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.__girvoWeb = true;

  /* ── las dos formas del dibujo: ancho (compu y tablet) y en columna (teléfono). Medidas en las mismas unidades que el CSS de los pasos ── */
  var FORMAS = {
    dos: { x0: -28, y0: 0, W: 690, H: 610, nw: 270, nh: 60,
      n: { 1: [0, 20], 2: [340, 20], 3: [0, 170], 4: [340, 170], 5: [0, 400], 6: [340, 400], 7: [340, 540] },
      h: { 1: [44, 250], 2: [44, 286], 3: [44, 322] }, hw: 190, hh: 28,
      c: { w1: [[270, 50], [340, 50]], w2: [[610, 50], [632, 50], [632, 130], [-22, 130], [-22, 200], [0, 200]], w3: [[270, 200], [340, 200]],
        w4: [[610, 200], [632, 200], [632, 362], [-22, 362], [-22, 430], [0, 430]], w5: [[270, 422], [306, 422], [306, 430], [340, 430]], wf: [[270, 442], [290, 442], [290, 570], [340, 570]],
        h0: [[26, 230], [26, 336]], h1: [[26, 264], [44, 264]], h2: [[26, 300], [44, 300]], h3: [[26, 336], [44, 336]] },
      lbl: [298, 520] },
    ancha: { x0: -28, y0: 0, W: 952, H: 500, nw: 256, nh: 60,
      n: { 1: [0, 30], 2: [312, 30], 3: [624, 30], 4: [0, 280], 5: [312, 280], 6: [624, 280], 7: [624, 420] },
      h: { 1: [664, 108], 2: [664, 144], 3: [664, 180] }, hw: 176, hh: 28,
      c: { w1: [[256, 60], [312, 60]], w2: [[568, 60], [624, 60]], w3: [[880, 60], [902, 60], [902, 240], [-22, 240], [-22, 310], [0, 310]],
        w4: [[256, 310], [312, 310]], w5: [[568, 302], [596, 302], [596, 310], [624, 310]], wf: [[568, 322], [596, 322], [596, 450], [624, 450]],
        h0: [[646, 90], [646, 194]], h1: [[646, 122], [664, 122]], h2: [[646, 158], [664, 158]], h3: [[646, 194], [664, 194]] },
      lbl: [604, 400] },
    columna: { x0: 0, y0: -10, W: 340, H: 790, nw: 280, nh: 56,
      n: { 1: [30, 0], 2: [30, 96], 3: [30, 192], 4: [30, 400], 5: [30, 496], 6: [30, 592], 7: [30, 712] },
      h: { 1: [100, 266], 2: [100, 302], 3: [100, 338] }, hw: 190, hh: 28,
      c: { w1: [[60, 56], [60, 96]], w2: [[60, 152], [60, 192]], w3: [[60, 248], [60, 400]], w4: [[60, 456], [60, 496]], w5: [[60, 552], [60, 592]],
        wf: [[310, 524], [326, 524], [326, 740], [310, 740]],
        h0: [[84, 248], [84, 352]], h1: [[84, 280], [100, 280]], h2: [[84, 316], [100, 316]], h3: [[84, 352], [100, 352]] },
      lbl: [318, 688, 'end'] }
  };
  var lam = $('#lamina'), plano = $('#plano'), svg = $('#cables'), lienzo = $('#lienzo'), F = null, CAM = 0, NS = 'http://www.w3.org/2000/svg';
  function camino(p) {   // esquinas redondeadas, como los cables de la app
    var d = 'M' + p[0][0] + ' ' + p[0][1], r = 12;
    for (var i = 1; i < p.length; i++) {
      var a = p[i - 1], b = p[i], c = p[i + 1];
      if (!c) { d += 'L' + b[0] + ' ' + b[1]; break; }
      var l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, l1 / 2, l2 / 2);
      var p1 = [b[0] - (b[0] - a[0]) / l1 * k, b[1] - (b[1] - a[1]) / l1 * k], p2 = [b[0] + (c[0] - b[0]) / l2 * k, b[1] + (c[1] - b[1]) / l2 * k];
      d += 'L' + p1[0] + ' ' + p1[1] + 'Q' + b[0] + ' ' + b[1] + ' ' + p2[0] + ' ' + p2[1];
    }
    return d;
  }
  function armar() {
    var pw = plano.clientWidth, ph = plano.clientHeight || 1, nueva = pw < 560 ? FORMAS.columna : pw / ph > 1.45 ? FORMAS.ancha : FORMAS.dos;
    if (nueva !== F) {
      F = nueva; var X = function (x) { return x - F.x0; }, Y = function (y) { return y - F.y0; };
      lam.style.width = F.W + 'px'; lam.style.height = F.H + 'px';
      $$('.nodo', lam).forEach(function (e) { var p = F.n[e.dataset.n]; e.style.cssText += ';left:' + X(p[0]) + 'px;top:' + Y(p[1]) + 'px;width:' + F.nw + 'px;height:' + F.nh + 'px'; });
      $$('.chip', lam).forEach(function (e) { var p = F.h[e.dataset.h]; e.style.cssText = 'left:' + X(p[0]) + 'px;top:' + Y(p[1]) + 'px;width:' + F.hw + 'px;height:' + F.hh + 'px'; });
      svg.setAttribute('viewBox', F.x0 + ' ' + F.y0 + ' ' + F.W + ' ' + F.H); svg.setAttribute('width', F.W); svg.setAttribute('height', F.H);
      var h = '';
      Object.keys(F.c).forEach(function (k) { h += '<path id="' + k + '" class="' + (k[0] === 'h' ? 'herr' : '') + '" d="' + camino(F.c[k]) + '"/>'; });
      ['w1', 'w2', 'w3', 'w4', 'w5', 'wf'].forEach(function (k) { var p = F.c[k], a = p[0], b = p[p.length - 1]; h += '<circle class="punta" r="4.5" cx="' + a[0] + '" cy="' + a[1] + '"/><circle class="punta" r="4.5" cx="' + b[0] + '" cy="' + b[1] + '"/>'; });
      h += '<text class="lbl" x="' + F.lbl[0] + '" y="' + F.lbl[1] + '" text-anchor="' + (F.lbl[2] || 'start') + '">Si falla</text><circle class="pulso" id="pulso" r="6" cx="-99" cy="-99"/>';
      svg.innerHTML = h;
    }
    encuadre();
  }
  function encuadre() {   // la lámina entra entera en la compu; en el teléfono la cámara sigue al paso activo
    var pw = plano.clientWidth, ph = plano.clientHeight; if (!pw || !ph) return;
    var s, tx, ty;
    if (F === FORMAS.columna) { s = Math.min(pw / F.W, 1); tx = (pw - F.W * s) / 2; var y = (F.n[FOCO[CAP] || 1][1] - F.y0 + F.nh / 2) * s; ty = Math.max(Math.min(ph / 2 - y, 12), ph - F.H * s - 12); }
    else { s = Math.min(pw * .94 / F.W, ph * .92 / F.H, 1.1); tx = (pw - F.W * s) / 2; ty = (ph - F.H * s) / 2; }
    lam.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
  }

  /* ── el guion: qué pasa en cada capítulo ── */
  var FOCO = { 0: 1, 1: 1, 2: 2, 3: 3, 4: 4, 5: 6, 6: 7, 7: 3 };
  var HORA = { 0: '23:41:08', 1: '23:41:08', 2: '23:41:48', 3: '23:42:02', 4: '23:42:05', 5: '23:43:11', 6: '23:44:30', 7: '09:12:40' };
  var ESTADO = {   // [hechos, activo, espera, falla, apagados, borrador, cables recorridos, herramientas]
    1: [[], [1], [], [], [], [], [], 0], 2: [[1], [2], [], [], [], [], ['w1'], 0], 3: [[1, 2], [3], [], [], [], [], ['w1', 'w2'], 3],
    4: [[1, 2, 3], [], [4], [], [], [], ['w1', 'w2', 'w3'], 3], 5: [[1, 2, 3, 4, 5, 6], [], [], [], [7], [], ['w1', 'w2', 'w3', 'w4', 'w5'], 3],
    6: [[1, 2, 3, 4], [7], [], [5], [6], [], ['w1', 'w2', 'w3', 'w4'], 3], 7: [[], [], [], [], [], [3], [], 0]
  };
  var VIAJE = { 2: ['w1'], 3: ['w2'], 4: ['w3'], 5: ['w4', 'w5'], 6: ['w4', 'wf'] };
  var CAP = -1, nodos = {}, aprobado = false, tAprob = 0, ciclo = 0, tCiclo = 0;
  $$('.nodo', lam).forEach(function (e) { nodos[e.dataset.n] = e; });
  function pintar(c, e) {
    for (var n in nodos) {
      var x = nodos[n], N = +n;
      x.classList.toggle('hecho', e[0].indexOf(N) >= 0 || (c === 4 && aprobado && N === 4));
      x.classList.toggle('activo', e[1].indexOf(N) >= 0); x.classList.toggle('espera', e[2].indexOf(N) >= 0 && !(c === 4 && aprobado));
      x.classList.toggle('falla', e[3].indexOf(N) >= 0); x.classList.toggle('apagado', e[4].indexOf(N) >= 0); x.classList.toggle('borrador', e[5].indexOf(N) >= 0);
    }
    ['w1', 'w2', 'w3', 'w4', 'w5', 'wf'].forEach(function (k) { var p = D.getElementById(k); if (p) { p.classList.toggle('paso', e[6].indexOf(k) >= 0); p.classList.toggle('mal', k === 'wf' && c === 6); } });
    $$('.chip', lam).forEach(function (x, i) { x.classList.toggle('on', i < e[7]); });
  }
  function registro(c) {
    $$('#registro span').forEach(function (s) { s.classList.toggle('on', +s.dataset.r === c); });
    $('#hora').textContent = HORA[c];
  }
  var viaje = null;
  function pulso(cables, mal) {   // el punto que recorre los cables hasta el paso del capítulo
    var p = D.getElementById('pulso'); if (!p) return; p.classList.toggle('mal', !!mal);
    if (quieto || !cables.length) { p.setAttribute('cx', -99); return; }
    var ls = cables.map(function (k) { var e = D.getElementById(k); return [e, e.getTotalLength()]; }), tot = ls.reduce(function (a, b) { return a + b[1]; }, 0), t0 = performance.now(), dur = Math.min(1400, 500 + tot * 1.2), id = {};
    viaje = id;
    (function paso(t) {
      if (viaje !== id) return; var f = Math.min(1, (t - t0) / dur), d = f * tot, i = 0;
      while (i < ls.length - 1 && d > ls[i][1]) { d -= ls[i][1]; i++; }
      var pt = ls[i][0].getPointAtLength(Math.min(d, ls[i][1])); p.setAttribute('cx', pt.x); p.setAttribute('cy', pt.y);
      if (f < 1) requestAnimationFrame(paso); else setTimeout(function () { if (viaje === id) p.setAttribute('cx', -99); }, 500);
    })(t0);
  }
  function capitulo(c) {
    if (c === CAP) return; var antes = CAP; CAP = c; lienzo.dataset.c = c;
    if (c === 0) { ciclo = 0; tCiclo = 0; }
    else { pintar(c, ESTADO[c]); registro(c); if (VIAJE[c] && (antes < c || quieto)) pulso(VIAJE[c], c === 6); else pulso([]); }
    if (c === 4 && !aprobado) tAprob = performance.now();
    encuadre(); riel(c);
  }
  // en la portada (capítulo 0) el flujo corre solo, en ciclo: así se ve vivo antes de bajar
  var PASOS0 = [[1, [], 1], [2, ['w1'], 2], [3, ['w2'], 3], [4, ['w3'], 4], [6, ['w4', 'w5'], 5]];
  function tic(t) {
    if (CAP === 0 && !quieto && document.visibilityState === 'visible') {
      if (!tCiclo) tCiclo = t;
      if (t - tCiclo > (ciclo === 0 ? 400 : 1700)) {
        tCiclo = t;
        if (ciclo >= PASOS0.length) { ciclo = 0; pintar(0, [[], [], [], [], [], [], [], 0]); registro(0); }
        else { var s = PASOS0[ciclo], hechos = []; for (var i = 1; i < s[0]; i++) hechos.push(i); if (s[0] === 6) hechos.push(4, 5);
          var ws = ['w1', 'w2', 'w3', 'w4', 'w5'].slice(0, Math.max(0, ['w1', 'w2', 'w3', 'w4', 'w5'].indexOf(s[1][s[1].length - 1]) + 1));
          pintar(0, [hechos, [s[0]], [], [], [7], [], ws, s[0] >= 3 ? 3 : 0]); registro(s[2]); pulso(s[1]); ciclo++; }
      }
    }
    if (CAP === 4 && !aprobado && tAprob && t - tAprob > 2600) aprobar();
    requestAnimationFrame(tic);
  }
  if (quieto) { pintar(0, [[1, 2, 3, 4, 5, 6], [], [], [], [7], [], ['w1', 'w2', 'w3', 'w4', 'w5'], 3]); registro(5); }
  function aprobar() { if (aprobado) return; aprobado = true; $('#aprob').classList.add('hecho'); if (CAP === 4) pintar(4, ESTADO[4]); }
  $('#aprobar').addEventListener('click', aprobar);
  $('#cambiar').addEventListener('click', function () { var q = $('#aprob blockquote'); q.contentEditable = 'true'; q.focus(); tAprob = 0; });

  /* ── qué capítulo se está leyendo: en la compu, el que cruza la mitad de la pantalla; en tablet y teléfono, el que pasa por debajo de la ventana ── */
  var cierre = $('#estado'), caps = $$('.cap'), rielEl = $('#riel'), rielA = $$('a', rielEl), hist = $('#historia');
  function riel(c) { rielA.forEach(function (a, i) { if (i + 1 === c) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); }); }
  function leer() {
    var vh = innerHeight, linea = innerWidth >= 1100 ? vh * .5 : vh * .78, c = 0;
    caps.forEach(function (e, i) { if (e.getBoundingClientRect().top < linea) c = i; });
    capitulo(c);
    var r = hist.getBoundingClientRect();
    rielEl.classList.toggle('on', c > 0 && r.bottom > vh * .6);
    $('#top').classList.toggle('bajo', scrollY > 10);
    // el botón de la barra aparece cuando el de la portada ya no se ve, y se va cuando llega el del cierre (nunca dos iguales a la vista)
    var ce = cierre.getBoundingClientRect(); $('#top').classList.toggle('cta', c > 0 && ce.top > vh * .85 || ce.bottom < 0);
  }
  var pend = false;
  addEventListener('scroll', function () { if (!pend) { pend = true; requestAnimationFrame(function () { pend = false; leer(); }); } }, { passive: true });
  addEventListener('resize', function () { armar(); leer(); });

  /* ── apariciones ── */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    $$('.rev').forEach(function (e) { io.observe(e); });
  } else $$('.rev').forEach(function (e) { e.classList.add('vis'); });

  /* ── así se ve: pestañas y las fotos de día o de noche según el tema ── */
  function fotos() { var n = H.dataset.modo !== 'light'; $$('img[data-n]').forEach(function (i) { var s = i.getAttribute(n ? 'data-n' : 'data-d'); if (i.getAttribute('src') !== s) i.setAttribute('src', s); });
    var m = $('meta[name="theme-color"]'); if (m) m.content = n ? '#121418' : '#EEF0F4'; }
  var pest = $$('.pest button');
  pest.forEach(function (b) { b.addEventListener('click', function () { var p = b.dataset.p;
    pest.forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
    $$('#marco img, .pie-ver p').forEach(function (x) { x.classList.toggle('on', x.dataset.p === p); }); }); });
  D.addEventListener('ut-tema', fotos);

  /* ── quien ya entró como administrador en este navegador: un toque a su Girvo ── */
  if (H.classList.contains('es-admin')) { var cta = $('#cta'); cta.textContent = 'Abrir tu Girvo'; cta.href = '/girvo/app/'; }

  /* ── idioma: el selector del pie (el idioma elegido vale también para las otras webs de Unity Tech) ── */
  var sel = $('.fidioma'), I = window.idiomas;
  if (sel) { if (!I) sel.parentNode.remove(); else {
    sel.innerHTML = I.lista.map(function (x) { return '<option value="' + x[0] + '" lang="' + x[0] + '">' + x[1] + '</option>'; }).join('');
    sel.value = I.actual(); sel.addEventListener('change', function () { try { localStorage.setItem('web.idioma', sel.value); } catch (e) {} I.cambiar(sel.value); }); } }

  armar(); fotos(); leer(); requestAnimationFrame(tic);
})();
