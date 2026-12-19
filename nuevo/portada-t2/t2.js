/* Portada · variante T2 «La red en vivo» (vista previa, 18/12/2026).
   Sobre la escena del motor, una capa de datos: la fibra que entra de la calle al rack y el cableado del rack a cada equipo
   (access points, cámaras y puertas con lector de la maqueta), con pulsos de luz que viajan por los cables. Al pasar el mouse por
   un equipo aparece su etiqueta con su lectura. Todo es la red de la maqueta, con datos de ejemplo, y la capa lo dice.
   Con el 3D abierto se proyecta con la cámara del motor; con la foto, con las posiciones guardadas al sacarla (t2-fotos.json).
   Con «reducir movimiento» las líneas quedan quietas, sin pulsos. */
(function () {
  'use strict';
  var D = document, W = window, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, esc = D.getElementById('esc');
  if (!esc) return;
  var celu = matchMedia('(pointer:coarse)').matches, angosta = function () { return innerWidth <= 860; };
  // equipos (x, y, z en metros de la maqueta, de inicio/escena.json) y tendido: rack → bandeja por el techo → equipo
  var RK = [24.3, 2.2, 1.6], T = 2.95;
  var EQ = {
    ap01: [[4.6, 2.7, 4.4], 'AP-01 · Administración', 'Access point', 'ap'], ap02: [[14.8, 2.7, 14.2], 'AP-02 · Área técnica', 'Access point', 'ap'],
    c01: [[1.2, 2.9, 18.6], 'C-01 · Entrada', 'Cámara', 'cam'], c02: [[25.6, 3, 18.4], 'C-02 · Estacionamiento', 'Cámara', 'cam'],
    acc_ent: [[3.5, 2.1, 18], 'ACC-01 · Entrada', 'Puerta con lector', 'acc'], acc_srv: [[24.45, 2.1, 8.5], 'ACC-02 · Servidores', 'Puerta con lector', 'acc'],
    rack: [RK, 'Rack · Servidores', 'Rack', 'rack']
  };
  var R = function (id, via) { return [[RK[0], RK[1], RK[2]], [RK[0], T, RK[2]]].concat(via.map(function (p) { return [p[0], T, p[1]]; }), [EQ[id][0]]); };
  var RUTAS = {
    ap01: R('ap01', [[24.3, 3.2], [4.6, 3.2]]), c01: R('c01', [[24.3, 3.2], [1.2, 3.2], [1.2, 18.6]]), acc_ent: R('acc_ent', [[24.3, 3.2], [3.5, 3.2], [3.5, 18]]),
    ap02: R('ap02', [[24.3, 14.2], [14.8, 14.2]]), acc_srv: R('acc_srv', [[24.3, 8.5]]), c02: R('c02', [[24.3, 18.4], [25.6, 18.4]])
  };
  var FIBRA = [[26.8, 0.05, 34], [26.8, 0.05, 19], [26.8, 0.05, 4.5], [25, 0.05, 2.2], [RK[0], RK[1], RK[2]]];
  W.__t2 = { EQ: EQ, RUTAS: RUTAS, FIBRA: FIBRA };

  var cv = D.createElement('canvas'), cx = cv.getContext('2d'), tag = D.createElement('div'), ley = D.createElement('p');
  if (!cx) return;
  cv.className = 't2-red'; cv.setAttribute('aria-hidden', 'true'); tag.className = 't2-tag'; tag.setAttribute('aria-hidden', 'true');
  ley.className = 't2-ley'; ley.innerHTML = '<i></i><span>Red de la maqueta · datos de ejemplo</span>';
  var mk = D.getElementById('marcas'); esc.insertBefore(cv, mk); esc.insertBefore(tag, mk); esc.appendChild(ley);
  var dpr = 1, w = 0, h = 0, FOT = null, v3 = null, raf = 0, ve = true, t0 = performance.now(), mouse = null, sel = null, pulsos = [], tAnt = 0, cada = celu ? 1000 / 30 : 0;
  function medir() { dpr = Math.min(celu ? 1.5 : 2, W.devicePixelRatio || 1); w = esc.clientWidth; h = esc.clientHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  fetch('/nuevo/portada-t2/t2-fotos.json?v=1').then(function (r) { return r.json(); }).then(function (j) { FOT = j; }).catch(function () {});

  // de 3D a la pantalla: con el motor, su cámara; con la foto, la posición guardada pasada a «cover»
  function proy() {
    var P = W.__portada, M = P && P.vivo && P.M, o = {};
    if (M) { var Tt = M.THREE; v3 = v3 || new Tt.Vector3();
      var pr = function (p) { v3.set(p[0], p[1], p[2]).project(M.cam); return v3.z < 1 ? [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h] : null; };
      o.f = FIBRA.map(pr); o.r = {}; Object.keys(RUTAS).forEach(function (id) { o.r[id] = RUTAS[id].map(pr); }); o.e = {}; Object.keys(EQ).forEach(function (id) { o.e[id] = pr(EQ[id][0]); }); return o; }
    var F = FOT && FOT[angosta() ? 'm0' : 'c0']; if (!F) return null;
    var s = Math.max(w / F.w, h / F.h), ox = (w - F.w * s) / 2, oy = (h - F.h * s) / 2, q = function (p) { return p ? [ox + p[0] * F.w * s, oy + p[1] * F.h * s] : null; };
    o.f = F.f.map(q); o.r = {}; Object.keys(F.r).forEach(function (id) { o.r[id] = F.r[id].map(q); }); o.e = {}; Object.keys(F.e).forEach(function (id) { o.e[id] = q(F.e[id]); }); return o;
  }
  function largo(L) { var t = 0, a = [0]; for (var i = 1; i < L.length; i++) { t += L[i] && L[i - 1] ? Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) : 0; a.push(t); } return a; }
  function en(L, A, u) { var d = u * A[A.length - 1]; for (var i = 1; i < L.length; i++) if (d <= A[i] || i === L.length - 1) { if (!L[i] || !L[i - 1]) return null; var k = (d - A[i - 1]) / Math.max(1e-6, A[i] - A[i - 1]); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k]; } return null; }
  function linea(L, col, ancho, guion) { cx.beginPath(); var ab = false; L.forEach(function (p) { if (!p) { ab = false; return; } cx[ab ? 'lineTo' : 'moveTo'](p[0] * dpr, p[1] * dpr); ab = true; });
    cx.setLineDash(guion || []); cx.strokeStyle = col; cx.lineWidth = ancho * dpr; cx.stroke(); cx.setLineDash([]); }
  function punto(p, r, col, glow) { if (!p) return; cx.beginPath(); cx.arc(p[0] * dpr, p[1] * dpr, r * dpr, 0, 7); cx.fillStyle = col; cx.shadowColor = glow || 'transparent'; cx.shadowBlur = glow ? 10 * dpr : 0; cx.fill(); cx.shadowBlur = 0; }

  var lecturas = { ap: function (t) { return 'señal ' + (-47 - Math.round(3 * Math.sin(t / 1700) + Math.sin(t / 530))) + ' dBm'; }, cam: function (t) { return 'grabando · 25 cps'; }, acc: function () { return 'cerrada'; }, rack: function (t) { return 'en línea'; } };
  function cuadro(t) {
    raf = 0; if (!ve) return;
    if (cada && t - tAnt < cada) { raf = requestAnimationFrame(cuadro); return; } var dt = Math.min(0.1, (t - (tAnt || t)) / 1000); tAnt = t;
    var P = W.__portada, S = P ? P.S : 0, al = Math.max(0, Math.min(1, (0.42 - S) / 0.3));   // solo en el primer pantallazo
    esc.classList.toggle('t2-on', al > 0.02);
    cx.clearRect(0, 0, cv.width, cv.height); cv.style.opacity = al;
    var o = al > 0.02 && proy(); if (!o) { if (!quieto) raf = requestAnimationFrame(cuadro); return; }
    // la fibra (naranja, como el código de color de la fibra) y el cableado (hilo claro)
    linea(o.f, 'rgba(12,14,18,.5)', 4.4); linea(o.f, 'rgba(232,129,58,.45)', 6); linea(o.f, '#FFB37A', 1.6);
    Object.keys(o.r).forEach(function (id) { linea(o.r[id], 'rgba(12,14,18,.5)', 3.6); linea(o.r[id], 'rgba(170,200,255,.9)', 1.3); });
    // los pulsos: salen del rack hacia un equipo; por la fibra entran de la calle
    if (!quieto) {
      if (Math.random() < dt * 2.4) { var ids = Object.keys(o.r); pulsos.push({ id: ids[(Math.random() * ids.length) | 0], u: 0, v: 0.35 + Math.random() * 0.2 }); }
      if (Math.random() < dt * 0.9) pulsos.push({ id: 'f', u: 0, v: 0.3 });
      pulsos = pulsos.filter(function (p) { p.u += dt * p.v; return p.u < 1; });
      pulsos.forEach(function (p) { var L = p.id === 'f' ? o.f : o.r[p.id], A = largo(L); for (var k = 0; k < 5; k++) { var q = en(L, A, Math.max(0, p.u - k * 0.012)); if (q) punto(q, (k ? 1.6 : 2.4) * (1 - k / 7), k ? (p.id === 'f' ? 'rgba(255,214,180,' : 'rgba(205,225,255,') + (0.6 - k * 0.1) + ')' : '#fff', k ? 0 : (p.id === 'f' ? 'rgba(232,129,58,.95)' : 'rgba(140,180,255,.95)')); } });
    }
    // los equipos: un aro que late; el que está bajo el mouse, con su etiqueta
    var cerca = null, dm = 46;
    Object.keys(o.e).forEach(function (id) { var p = o.e[id]; if (!p) return; var lat = quieto ? 0.5 : 0.5 + 0.5 * Math.sin(t / 600 + id.length);
      cx.beginPath(); cx.arc(p[0] * dpr, p[1] * dpr, (5 + 3 * lat) * dpr, 0, 7); cx.strokeStyle = 'rgba(52,211,153,' + (0.7 - 0.5 * lat) + ')'; cx.lineWidth = 1.2 * dpr; cx.stroke();
      punto(p, 3, id === 'rack' ? '#E8813A' : '#34d399');
      if (mouse) { var d = Math.hypot(mouse[0] - p[0], mouse[1] - p[1]); if (d < dm) { dm = d; cerca = id; } } });
    if (cerca !== sel) { sel = cerca; tag.classList.toggle('on', !!sel); if (sel) tag.innerHTML = '<b>' + EQ[sel][1] + '</b><span>' + EQ[sel][2] + '</span><em class="num"></em>'; }
    if (sel && o.e[sel]) { var e = o.e[sel], iz = e[0] > w - 260; tag.style.transform = 'translate(' + Math.round(iz ? e[0] - 16 - tag.offsetWidth : e[0] + 16) + 'px,' + Math.round(e[1] - 22) + 'px)';
      tag.lastChild.textContent = lecturas[EQ[sel][3]](t); }
    if (!quieto) raf = requestAnimationFrame(cuadro);
  }
  function ir() { if (!raf && ve) raf = requestAnimationFrame(cuadro); }
  function donde(x, y) { var r = esc.getBoundingClientRect(); mouse = [x - r.left, y - r.top]; if (quieto) ir(); }
  D.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') donde(e.clientX, e.clientY); }, { passive: true });
  // el 3D está en un marco de la misma página: el mouse sobre la escena se escucha adentro
  var engancha = setInterval(function () { var f = D.getElementById('m3d'); if (!f) return; try { var fw = f.contentWindow; if (!fw || !fw.document) return;
    fw.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { var r = f.getBoundingClientRect(); donde(r.left + e.clientX, r.top + e.clientY); } }, { passive: true }); clearInterval(engancha); } catch (e) { clearInterval(engancha); } }, 500);
  setTimeout(function () { clearInterval(engancha); }, 60000);
  medir(); addEventListener('resize', function () { medir(); ir(); });
  addEventListener('scroll', function () { if (quieto) ir(); }, { passive: true });
  if ('IntersectionObserver' in W) new IntersectionObserver(function (e) { ve = e[0].isIntersecting; ir(); }).observe(esc);
  D.addEventListener('visibilitychange', function () { if (D.hidden) { cancelAnimationFrame(raf); raf = 0; } else ir(); });
  // la capa arranca cuando la página terminó de cargar (no compite con el primer dibujo)
  if (D.readyState === 'complete') setTimeout(ir, 300); else addEventListener('load', function () { setTimeout(ir, 300); }, { once: true });
  if (quieto) setInterval(ir, 1000);   // quieta: se redibuja cada tanto (la cámara del 3D puede haberse movido), sin pulsos
})();
