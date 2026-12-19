/* Portada · variante T1 «El icosaedro vivo» (vista previa, 18/12/2026).
   1) El título se resuelve desde letras al azar, una sola vez por visita.
   2) En el cierre, el símbolo es un icosaedro de verdad dibujado en 2D (sin librerías): se arma de alambre a caras sólidas al verlo,
      gira lento, se inclina hacia el mouse o el dedo y una luz naranja recorre sus aristas. Con «reducir movimiento» queda quieto. */
(function () {
  'use strict';
  var D = document, W = window, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- 1) el título que se decodifica ----
  (function () {
    var h = D.querySelector('.cap h1, h1'); if (!h || quieto) return;
    try { if (sessionStorage.getItem('ut.t1.dec')) return; } catch (e) {}
    var sp = [].slice.call(h.querySelectorAll('span')); if (!sp.length) return;
    // solo con un renglón por bloque (castellano y chino): en los otros idiomas los renglones los decide el largo y las letras al azar los moverían
    var bloques = function () { return sp.every(function (s) { return getComputedStyle(s).display === 'block'; }); };
    var AZ = 'abcdefghijklmnñopqrstuvwxyz0123456789#%&<>/=+', es = D.documentElement.lang.indexOf('es') === 0, t0 = performance.now();
    var arrancar = function () {
      if (!bloques()) return;
      var fin = sp.map(function (s) { return s.textContent; }), dur = 950;
      try { sessionStorage.setItem('ut.t1.dec', '1'); } catch (e) {}
      h.setAttribute('aria-label', fin.join(' ')); h.dataset.noi18n = ''; h.classList.add('dec');
      (function cuadro(t) {
        var u = Math.min(1, (t - t0) / dur), todo = fin.join('').length, ya = Math.floor(u * u * todo), n = 0;
        sp.forEach(function (s, i) { var f = fin[i], o = '';
          for (var k = 0; k < f.length; k++, n++) o += n < ya || f[k] === ' ' ? f[k] : AZ[(Math.random() * AZ.length) | 0];
          s.textContent = o; });
        if (u < 1) requestAnimationFrame(cuadro);
        else { sp.forEach(function (s, i) { s.textContent = fin[i]; }); h.removeAttribute('aria-label'); delete h.dataset.noi18n; h.classList.remove('dec'); }
      })(t0 = performance.now());
    };
    // en otro idioma la capa común traduce el título apenas llega el diccionario: se espera un momento para decodificar el texto ya traducido
    if (es && !(W.idiomas && W.idiomas.actual() !== 'es')) arrancar();
    else { var orig = sp[0].textContent, k = 0, tk = setInterval(function () { if (sp[0].textContent !== orig || ++k > 12) { clearInterval(tk); t0 = performance.now(); arrancar(); } }, 100); }
  })();

  // ---- 2) el icosaedro vivo ----
  var caja = D.querySelector('.cierre .simbolo'); if (!caja) return;
  var PHI = (1 + Math.sqrt(5)) / 2, V = [], F = [], E = [], i, j, k;
  [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { V.push([0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a]); }); });
  var d2 = function (a, b) { var x = V[a][0] - V[b][0], y = V[a][1] - V[b][1], z = V[a][2] - V[b][2]; return x * x + y * y + z * z; };
  for (i = 0; i < 12; i++) for (j = i + 1; j < 12; j++) if (Math.abs(d2(i, j) - 4) < 1e-6) { E.push([i, j]); for (k = j + 1; k < 12; k++) if (Math.abs(d2(i, k) - 4) < 1e-6 && Math.abs(d2(j, k) - 4) < 1e-6) F.push([i, j, k]); }
  // la orientación del logo (la misma de servidor/web/marca/simbolo.py) y su luz
  var R0 = [-0.51259, -0.22223, 0.82938, 0.83975, -0.33122, 0.43025, 0.17909, 0.91701, 0.35639];
  var L1 = [-0.83844, 0.50307, 0.20961], L2 = [0.18814, -0.94072, 0.28222], K2 = 0.2, VMAX = 0.9068, NAR = '0,2,6';
  var A = [230, 230, 230], B = [51, 51, 51], NA = [232, 129, 58];

  var cv = D.createElement('canvas'), cx = cv.getContext('2d'); if (!cx) return;
  cv.className = 'vivo'; cv.setAttribute('aria-hidden', 'true'); caja.appendChild(cv);
  var dpr = 1, S = 0, yaw = 0, tx = 0, ty = 0, px = 0, py = 0, arma = quieto ? 1 : 0, t0 = 0, raf = 0, ve = false, luz = { e: 0, u: 0, de: 0 }, tAnt = 0;
  function medir() { var r = caja.getBoundingClientRect(); dpr = Math.min(2, W.devicePixelRatio || 1); S = r.width; cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr); }
  function mul(a, b) { var o = []; for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]); return o; }
  function rx(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function ry(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function dibujar() {
    var R = mul(mul(ry(yaw + px), rx(py)), R0), P = V.map(function (v) { return [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]; });
    var kk = (S / 2 - 4) / 1.902 * dpr, c0 = S / 2 * dpr, X = function (p) { return c0 + p[0] * kk; }, Y = function (p) { return c0 - p[1] * kk; };
    var caras = [], vis = {};
    F.forEach(function (f) { var a = P[f[0]], b = P[f[1]], c = P[f[2]];
      var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      var m = Math.hypot(n[0], n[1], n[2]), s = (a[0] + b[0] + c[0]) * n[0] + (a[1] + b[1] + c[1]) * n[1] + (a[2] + b[2] + c[2]) * n[2] < 0 ? -1 : 1; n = [n[0] * s / m, n[1] * s / m, n[2] * s / m];
      if (n[2] <= 0) return; caras.push({ f: f, n: n, z: a[2] + b[2] + c[2] }); vis[f[0] + '-' + f[1]] = vis[f[0] + '-' + f[2]] = vis[f[1] + '-' + f[2]] = 1; });
    caras.sort(function (p, q) { return p.z - q.z; });
    cx.clearRect(0, 0, cv.width, cv.height); cx.lineJoin = cx.lineCap = 'round';
    var solido = Math.max(0, Math.min(1, (arma - 0.35) / 0.65)), alambre = Math.min(1, arma / 0.35);
    caras.forEach(function (c, ix) {
      var l = (Math.max(0, c.n[0] * L1[0] + c.n[1] * L1[1] + c.n[2] * L1[2]) + K2 * Math.max(0, c.n[0] * L2[0] + c.n[1] * L2[1] + c.n[2] * L2[2])) / VMAX, t = Math.min(1, l);
      var o = Math.max(0, Math.min(1, solido * caras.length - ix * 0.6)), col;   // las caras llegan de atrás para adelante
      if (o <= 0) return;
      if (c.f.join() === NAR) col = NA.map(function (x) { return Math.min(255, Math.round(x * (0.86 + 0.2 * t))); });
      else col = [0, 1, 2].map(function (q) { return Math.round(B[q] + (A[q] - B[q]) * t); });
      cx.beginPath(); c.f.forEach(function (q, z) { cx[z ? 'lineTo' : 'moveTo'](X(P[q]), Y(P[q])); }); cx.closePath();
      cx.globalAlpha = o; cx.fillStyle = 'rgb(' + col + ')'; cx.fill(); cx.strokeStyle = cx.fillStyle; cx.lineWidth = 0.6 * dpr; cx.stroke();
    });
    cx.globalAlpha = 1; cx.lineWidth = Math.max(1, S / 300) * dpr;
    E.forEach(function (e) {   // aristas: primero todas como alambre, después solo las de adelante como hilo fino
      var ad = vis[e[0] + '-' + e[1]]; if (!ad && solido >= 1) return;
      cx.strokeStyle = 'rgba(255,255,255,' + (ad ? 0.2 + 0.5 * (1 - solido) : 0.35 * (1 - solido)) * alambre + ')';
      cx.beginPath(); cx.moveTo(X(P[e[0]]), Y(P[e[0]])); cx.lineTo(X(P[e[1]]), Y(P[e[1]])); cx.stroke();
    });
    if (quieto || arma < 1) return;
    // la luz que recorre las aristas: va de vértice en vértice por las aristas de adelante
    var e = E[luz.e], a = P[luz.de ? e[1] : e[0]], b = P[luz.de ? e[0] : e[1]], cola = 0.5, ve_ = vis[e[0] + '-' + e[1]];
    var en = function (u) { u = Math.max(0, Math.min(1, u)); return [X([a[0] + (b[0] - a[0]) * u]), Y([0, a[1] + (b[1] - a[1]) * u])]; };
    if (ve_ && luz.u > 0) {
      var p0 = en(luz.u - cola), p1 = en(luz.u), g = cx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
      g.addColorStop(0, 'rgba(232,129,58,0)'); g.addColorStop(0.7, 'rgba(232,129,58,.95)'); g.addColorStop(1, '#FFE3CC');
      cx.save(); cx.shadowColor = 'rgba(232,129,58,.9)'; cx.shadowBlur = 14 * dpr; cx.strokeStyle = g; cx.lineWidth = Math.max(2, S / 140) * dpr;
      cx.beginPath(); cx.moveTo(p0[0], p0[1]); cx.lineTo(p1[0], p1[1]); cx.stroke(); cx.restore();
    }
    luz.vis = vis; luz.P = P;
  }
  function siguiente() {   // otra arista que salga del vértice donde terminó, mejor una que se vea
    var e = E[luz.e], v = luz.de ? e[0] : e[1], op = [];
    E.forEach(function (x, i) { if (i !== luz.e && (x[0] === v || x[1] === v)) op.push(i); });
    var vistas = op.filter(function (i) { return luz.vis && luz.vis[E[i][0] + '-' + E[i][1]]; }), l = vistas.length ? vistas : op;
    luz.e = l[(Math.random() * l.length) | 0]; luz.de = E[luz.e][1] === v ? 1 : 0; luz.u = 0;
  }
  function paso(t) {
    raf = 0; if (!ve) return; var dt = Math.min(0.05, (t - (tAnt || t)) / 1000); tAnt = t;
    if (arma < 1) arma = Math.min(1, arma + dt / 1.8);
    yaw += dt * 0.22; px += (tx - px) * Math.min(1, dt * 3); py += (ty - py) * Math.min(1, dt * 3);
    if (arma >= 1) { luz.u += dt * 1.3; if (luz.u >= 1) { siguiente(); } }
    dibujar(); raf = requestAnimationFrame(paso);
  }
  function correr() { if (!raf && ve && !quieto) { tAnt = 0; raf = requestAnimationFrame(paso); } }
  medir(); if (quieto) { yaw = 0; dibujar(); } else { dibujar(); }
  caja.classList.add('con-vivo');
  addEventListener('resize', function () { medir(); dibujar(); });
  if ('IntersectionObserver' in W) new IntersectionObserver(function (e) { ve = e[0].isIntersecting && !D.hidden; correr(); }, { rootMargin: '80px' }).observe(caja);
  D.addEventListener('visibilitychange', function () { ve = !D.hidden && ve; if (!D.hidden) { var r = caja.getBoundingClientRect(); ve = r.bottom > 0 && r.top < innerHeight; } correr(); });
  var sec = caja.closest('section') || caja;
  sec.addEventListener('pointermove', function (e) { var r = caja.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width)) * 0.55; ty = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / r.height)) * 0.45; }, { passive: true });
  sec.addEventListener('pointerleave', function () { tx = ty = 0; });
})();
