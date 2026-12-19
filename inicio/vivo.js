/* Portada de Unity Tech · lo vivo (19/12/2026). Christian 18/12 22:19: «quedó muy formal, le falta algo tecnológico».
   Junta lo mejor de las tres vistas previas (T1, T2 y T3):
   1) el título se decodifica una vez por visita (T1), en el idioma elegido. Las letras al azar van en una capa aparte, encima del
      título de verdad (que no se toca ni se mueve): cada palabra de la capa tiene el ancho de la palabra real, así los renglones
      quedan iguales en castellano, inglés, portugués, francés y chino. En hindi aparece sin efecto (las letras se unen entre sí).
   2) la red de la maqueta en vivo sobre la escena (T2): la fibra de la calle al rack y el cableado a cada equipo, con pulsos de luz.
      Con el mouse, la etiqueta del equipo sale al pasar; en el teléfono y la tablet, al tocarlo (y se va tocando afuera).
   3) en «Lo nuevo», los contadores suben desde cero cuando se ven (T3).
   4) en el cierre, el icosaedro vivo (T1): se arma de alambre a sólido, gira lento, se inclina hacia el mouse o el dedo y una luz
      naranja recorre sus aristas.
   Todo arranca después de cargar y se frena fuera de la pantalla. Con «reducir movimiento» queda quieto. */
(function () {
  'use strict';
  var D = document, W = window, H = D.documentElement, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nume = function (n) { return n.toLocaleString('es-UY'); };
  var luego = function (fn) { if (D.readyState === 'complete') setTimeout(fn, 300); else addEventListener('load', function () { setTimeout(fn, 300); }, { once: true }); };

  // ---- 1) el título que se decodifica ----
  (function () {
    var h = D.querySelector('.portada h1'), listo = function () { H.classList.remove('dec0', 'trad0'); };
    var I = W.idiomas, L = I && I.actual ? I.actual() : 'es', ya = 1; try { ya = sessionStorage.getItem('ut.dec'); } catch (e) {}
    var sp = h ? [].slice.call(h.children).filter(function (s) { return s.tagName === 'SPAN'; }) : [];
    // (el guion del <head> esconde el título, y en otro idioma el texto de arriba, 2,5 s como mucho: si para entonces no arrancó, aparece quieto)
    var CJK = L === 'zh', AZ = CJK ? '数据网络光纤机架云端码流程节点信号接口' : 'abcdefghijklmnopqrstuvwxyz0123456789#%&<>/=+';
    var tarde = function () { return performance.now() > 2300; }, efecto = h && sp.length && !quieto && !ya && L !== 'hi';
    if (L !== 'es' && sp.length) {   // en otro idioma: se espera a que la capa de idiomas traduzca el título
      var tk = setInterval(function () { var ok = sp[0].firstChild && sp[0].firstChild.__i18n; if (ok || tarde()) { clearInterval(tk); if (ok && efecto && !tarde()) arrancar(); else listo(); } }, 30);
      return;
    }
    if (!efecto || tarde()) return listo();
    function arrancar() {
      try { sessionStorage.setItem('ut.dec', '1'); } catch (e) {}
      var capa = D.createElement('span'), pal = [], t0 = performance.now(), dur = 1100, ult = 0;
      capa.className = 'dcapa'; capa.setAttribute('aria-hidden', 'true'); capa.dataset.noi18n = '';
      // la capa copia el título: los mismos renglones y, en cada uno, una caja por palabra con el ancho de la palabra real
      [].forEach.call(h.childNodes, function (n) {
        if (n.nodeType === 3) { capa.appendChild(D.createTextNode(n.nodeValue)); return; }
        if (n.tagName !== 'SPAN' || !n.firstChild) return; var tx = n.firstChild, s = D.createElement('span'), v = tx.nodeValue, re = CJK ? /\S+/g : /[^\s]+/g, m, k = 0;
        while ((m = re.exec(v))) { if (m.index > k) s.appendChild(D.createTextNode(v.slice(k, m.index)));
          var b = D.createElement('i'), r = D.createRange(); r.setStart(tx, m.index); r.setEnd(tx, m.index + m[0].length); b.textContent = m[0]; s.appendChild(b); pal.push({ b: b, r: r, t: m[0] }); k = m.index + m[0].length; }
        if (k < v.length) s.appendChild(D.createTextNode(v.slice(k))); capa.appendChild(s);
      });
      var todo = pal.reduce(function (a, p) { return a + p.t.length; }, 0), orig = sp.map(function (s) { return s.textContent; });
      h.appendChild(capa); h.classList.add('dec'); listo();
      var fin = function () { capa.remove(); h.classList.remove('dec'); };
      (function cuadro(t) {
        if (sp.some(function (s, i) { return s.textContent !== orig[i]; })) return fin();   // el título cambió (llegó otra traducción): se deja el de verdad
        var u = Math.min(1, (t - t0) / dur), n = 0, hechas = Math.floor(u * u * todo);
        if (t - ult > 45 || u >= 1) { ult = t;
          pal.forEach(function (p) { p.b.style.width = p.r.getBoundingClientRect().width + 'px'; var o = '';
            for (var k = 0; k < p.t.length; k++, n++) { var c = p.t[k]; o += n < hechas || !/[\p{L}\p{N}]/u.test(c) ? c : (function (x) { return c !== c.toLowerCase() ? x.toUpperCase() : x; })(AZ[(Math.random() * AZ.length) | 0]); }
            p.b.textContent = o; }); }
        if (u < 1) requestAnimationFrame(cuadro); else fin();
      })(t0);
    }
    arrancar();
  })();

  // ---- 2) la red de la maqueta en vivo, sobre la escena ----
  (function () {
    var esc = D.getElementById('esc'); if (!esc) return;
    var celu = matchMedia('(pointer:coarse)').matches, angosta = function () { return innerWidth <= 860; };
    // equipos (x, y, z en metros de la maqueta, de inicio/escena.json) y tendido: rack → bandeja por el techo → equipo
    var RK = [24.3, 2.2, 1.6], T = 2.95, EQ = {
      ap01: [[4.6, 2.7, 4.4], 'AP-01 · Administración', 'Access point', 'ap'], ap02: [[14.8, 2.7, 14.2], 'AP-02 · Área técnica', 'Access point', 'ap'],
      c01: [[1.2, 2.9, 18.6], 'C-01 · Entrada', 'Cámara', 'cam'], c02: [[25.6, 3, 18.4], 'C-02 · Estacionamiento', 'Cámara', 'cam'],
      acc_ent: [[3.5, 2.1, 18], 'ACC-01 · Entrada', 'Puerta con lector', 'acc'], acc_srv: [[24.45, 2.1, 8.5], 'ACC-02 · Servidores', 'Puerta con lector', 'acc'],
      rack: [RK, 'Rack · Servidores', 'Rack', 'rack'] };
    var R = function (id, via) { return [RK, [RK[0], T, RK[2]]].concat(via.map(function (p) { return [p[0], T, p[1]]; }), [EQ[id][0]]); };
    var RUTAS = { ap01: R('ap01', [[24.3, 3.2], [4.6, 3.2]]), c01: R('c01', [[24.3, 3.2], [1.2, 3.2], [1.2, 18.6]]), acc_ent: R('acc_ent', [[24.3, 3.2], [3.5, 3.2], [3.5, 18]]),
      ap02: R('ap02', [[24.3, 14.2], [14.8, 14.2]]), acc_srv: R('acc_srv', [[24.3, 8.5]]), c02: R('c02', [[24.3, 18.4], [25.6, 18.4]]) };
    var FIBRA = [[26.8, 0.05, 34], [26.8, 0.05, 19], [26.8, 0.05, 4.5], [25, 0.05, 2.2], RK];
    // lo mismo sobre las fotos (compu c0 y teléfono m0): posiciones de 0 a 1, anotadas al sacarlas (calzan al píxel con img/fotos.json)
    var FOT = {"c0":{"w":1600,"h":1000,"f":[[0.6784,1.2022],[0.8036,0.8357],[0.8951,0.5677],[0.8819,0.511],[0.8859,0.4628]],"r":{"ap01":[[0.8859,0.4628],[0.8898,0.4514],[0.8807,0.4762],[0.6201,0.2782],[0.6111,0.2975]],"c01":[[0.8859,0.4628],[0.8898,0.4514],[0.8807,0.4762],[0.5805,0.2482],[0.4545,0.4592],[0.4545,0.46]],"acc_ent":[[0.8859,0.4628],[0.8898,0.4514],[0.8807,0.4762],[0.6071,0.2684],[0.4882,0.4754],[0.4883,0.4882]],"ap02":[[0.8859,0.4628],[0.8898,0.4514],[0.811,0.6668],[0.6695,0.545],[0.6689,0.5487]],"acc_srv":[[0.8859,0.4628],[0.8898,0.4514],[0.8488,0.5635],[0.8469,0.5776]],"c02":[[0.8859,0.4628],[0.8898,0.4514],[0.7805,0.7501],[0.8018,0.7694],[0.8021,0.7688]]},"e":{"ap01":[0.6111,0.2975],"ap02":[0.6689,0.5487],"c01":[0.4545,0.46],"c02":[0.8021,0.7688],"acc_ent":[0.4883,0.4882],"acc_srv":[0.8469,0.5776],"rack":[0.8859,0.4628]}},"m0":{"w":645,"h":1398,"f":[[0.4219,0.6379],[0.663,0.5013],[0.8714,0.3833],[0.8634,0.356],[0.8617,0.3317]],"r":{"ap01":[[0.8617,0.3317],[0.8636,0.326],[0.8415,0.3381],[0.4287,0.2362],[0.4112,0.2464]],"c01":[[0.8617,0.3317],[0.8636,0.326],[0.8415,0.3381],[0.3615,0.2196],[0.1222,0.3299],[0.1224,0.3302]],"acc_ent":[[0.8617,0.3317],[0.8636,0.326],[0.8415,0.3381],[0.4068,0.2308],[0.1785,0.3378],[0.1804,0.3442]],"ap02":[[0.8617,0.3317],[0.8636,0.326],[0.6828,0.4254],[0.4743,0.3708],[0.4743,0.3726]],"acc_srv":[[0.8617,0.3317],[0.8636,0.326],[0.7667,0.3793],[0.7684,0.3865]],"c02":[[0.8617,0.3317],[0.8636,0.326],[0.6187,0.4607],[0.6483,0.4687],[0.6483,0.4683]]},"e":{"ap01":[0.4112,0.2464],"ap02":[0.4743,0.3726],"c01":[0.1224,0.3302],"c02":[0.6483,0.4683],"acc_ent":[0.1804,0.3442],"acc_srv":[0.7684,0.3865],"rack":[0.8617,0.3317]}}};
    var cv = D.createElement('canvas'), cx = cv.getContext('2d'), tag = D.createElement('div'), ley = D.createElement('p'); if (!cx) return;
    cv.className = 'red'; cv.setAttribute('aria-hidden', 'true'); tag.className = 'red-tag'; tag.setAttribute('aria-hidden', 'true');
    ley.className = 'red-ley'; ley.setAttribute('aria-hidden', 'true'); ley.innerHTML = '<i></i><span>Red de la maqueta · datos de ejemplo</span>';
    var mk = D.getElementById('marcas'); esc.insertBefore(cv, mk); esc.insertBefore(tag, mk); esc.appendChild(ley);
    var dpr = 1, w = 0, h = 0, v3 = null, raf = 0, ve = true, mouse = null, fijo = null, sel = null, pulsos = [], tAnt = 0, cada = celu ? 1000 / 30 : 0, ult = null;
    function medir() { dpr = Math.min(celu ? 1.5 : 2, W.devicePixelRatio || 1); w = esc.clientWidth; h = esc.clientHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    // de 3D a la pantalla: con el motor, su cámara; con la foto, la posición guardada pasada a «cover»
    function proy() {
      var P = W.__portada, M = P && P.vivo && P.M, o = { r: {}, e: {} };
      if (M) { v3 = v3 || new M.THREE.Vector3();
        var pr = function (p) { v3.set(p[0], p[1], p[2]).project(M.cam); return v3.z < 1 ? [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h] : null; };
        o.f = FIBRA.map(pr); Object.keys(RUTAS).forEach(function (id) { o.r[id] = RUTAS[id].map(pr); }); Object.keys(EQ).forEach(function (id) { o.e[id] = pr(EQ[id][0]); }); return o; }
      var F = FOT[angosta() ? 'm0' : 'c0'], s = Math.max(w / F.w, h / F.h), ox = (w - F.w * s) / 2, oy = (h - F.h * s) / 2, q = function (p) { return p ? [ox + p[0] * F.w * s, oy + p[1] * F.h * s] : null; };
      o.f = F.f.map(q); Object.keys(F.r).forEach(function (id) { o.r[id] = F.r[id].map(q); }); Object.keys(F.e).forEach(function (id) { o.e[id] = q(F.e[id]); }); return o;
    }
    function largo(L) { var t = 0, a = [0]; for (var i = 1; i < L.length; i++) { t += L[i] && L[i - 1] ? Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) : 0; a.push(t); } return a; }
    function en(L, A, u) { var d = u * A[A.length - 1]; for (var i = 1; i < L.length; i++) if (d <= A[i] || i === L.length - 1) { if (!L[i] || !L[i - 1]) return null; var k = (d - A[i - 1]) / Math.max(1e-6, A[i] - A[i - 1]); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k]; } return null; }
    function linea(L, col, ancho) { cx.beginPath(); var ab = false; L.forEach(function (p) { if (!p) { ab = false; return; } cx[ab ? 'lineTo' : 'moveTo'](p[0] * dpr, p[1] * dpr); ab = true; }); cx.strokeStyle = col; cx.lineWidth = ancho * dpr; cx.stroke(); }
    function punto(p, r, col, glow) { if (!p) return; cx.beginPath(); cx.arc(p[0] * dpr, p[1] * dpr, r * dpr, 0, 7); cx.fillStyle = col; cx.shadowColor = glow || 'transparent'; cx.shadowBlur = glow ? 10 * dpr : 0; cx.fill(); cx.shadowBlur = 0; }
    // en el teléfono la mitad de abajo es del texto: ahí la red se desvanece y sus equipos no se tocan
    var sirve = function (p) { return p && (!angosta() || p[1] < h * 0.5); };
    var lecturas = { ap: function (t) { return 'señal ' + (-47 - Math.round(3 * Math.sin(t / 1700) + Math.sin(t / 530))) + ' dBm'; }, cam: function () { return 'grabando · 25 cps'; }, acc: function () { return 'cerrada'; }, rack: function () { return 'en línea'; } };
    function cuadro(t) {
      raf = 0; if (!ve) return;
      if (cada && t - tAnt < cada) { raf = requestAnimationFrame(cuadro); return; } var dt = Math.min(0.1, (t - (tAnt || t)) / 1000); tAnt = t;
      var P = W.__portada, al = Math.max(0, Math.min(1, (0.42 - (P ? P.S : 0)) / 0.3));   // solo en el primer pantallazo
      esc.classList.toggle('red-on', al > 0.02); cx.clearRect(0, 0, cv.width, cv.height); cv.style.opacity = al;
      if (al <= 0.02) { fijo = null; tag.classList.remove('on'); sel = null; return; }   // más abajo se apaga; vuelve con el scroll
      var o = ult = proy();
      // la fibra (naranja, como el código de color de la fibra) y el cableado (hilo claro)
      linea(o.f, 'rgba(12,14,18,.5)', 4.4); linea(o.f, 'rgba(232,129,58,.45)', 6); linea(o.f, '#FFB37A', 1.6);
      Object.keys(o.r).forEach(function (id) { linea(o.r[id], 'rgba(12,14,18,.5)', 3.6); linea(o.r[id], 'rgba(170,200,255,.9)', 1.3); });
      // los pulsos: salen del rack hacia un equipo; por la fibra entran de la calle
      if (!quieto) {
        if (Math.random() < dt * 2.4) { var ids = Object.keys(o.r); pulsos.push({ id: ids[(Math.random() * ids.length) | 0], u: 0, v: 0.35 + Math.random() * 0.2 }); }
        if (Math.random() < dt * 0.9) pulsos.push({ id: 'f', u: 0, v: 0.3 });
        pulsos = pulsos.filter(function (p) { p.u += dt * p.v; return p.u < 1; });
        pulsos.forEach(function (p) { var L = p.id === 'f' ? o.f : o.r[p.id], A = largo(L), f = p.id === 'f';
          for (var k = 0; k < 5; k++) { var q = en(L, A, Math.max(0, p.u - k * 0.012)); if (q) punto(q, (k ? 1.6 : 2.4) * (1 - k / 7), k ? (f ? 'rgba(255,214,180,' : 'rgba(205,225,255,') + (0.6 - k * 0.1) + ')' : '#fff', k ? 0 : (f ? 'rgba(232,129,58,.95)' : 'rgba(140,180,255,.95)')); } });
      }
      // los equipos: un aro que late; el que está bajo el mouse (o el que se tocó), con su etiqueta
      var cerca = fijo, dm = 46;
      Object.keys(o.e).forEach(function (id) { var p = o.e[id]; if (!p) return; var lat = quieto ? 0.5 : 0.5 + 0.5 * Math.sin(t / 600 + id.length);
        cx.beginPath(); cx.arc(p[0] * dpr, p[1] * dpr, (5 + 3 * lat) * dpr, 0, 7); cx.strokeStyle = 'rgba(52,211,153,' + (0.7 - 0.5 * lat) + ')'; cx.lineWidth = 1.2 * dpr; cx.stroke();
        punto(p, 3, id === 'rack' ? '#E8813A' : '#34d399');
        if (!fijo && mouse) { var d = Math.hypot(mouse[0] - p[0], mouse[1] - p[1]); if (d < dm) { dm = d; cerca = id; } } });
      if (cerca && !sirve(o.e[cerca])) cerca = null;
      if (cerca !== sel) { sel = cerca; tag.classList.toggle('on', !!sel); if (sel) tag.innerHTML = '<b>' + EQ[sel][1] + '</b><span>' + EQ[sel][2] + '</span><em class="num"></em>'; }
      if (sel) { var e = o.e[sel], iz = e[0] > w - 230, x = iz ? e[0] - 16 - tag.offsetWidth : e[0] + 16; tag.style.transform = 'translate(' + Math.round(Math.max(8, x)) + 'px,' + Math.round(e[1] - 22) + 'px)';
        tag.lastChild.textContent = lecturas[EQ[sel][3]](t); }
      if (!quieto) raf = requestAnimationFrame(cuadro);
    }
    function ir() { if (!raf && ve) raf = requestAnimationFrame(cuadro); }
    function donde(x, y) { var r = esc.getBoundingClientRect(); mouse = [x - r.left, y - r.top]; if (quieto) ir(); }
    // tocar (dedo o lápiz): elige el equipo más cercano; tocar afuera lo suelta
    function toque(x, y) { var r = esc.getBoundingClientRect(), p = [x - r.left, y - r.top], dm = 40, id = null;
      if (ult) Object.keys(ult.e).forEach(function (k) { var q = ult.e[k]; if (!sirve(q)) return; var d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < dm) { dm = d; id = k; } });
      fijo = id; ir(); }
    D.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') donde(e.clientX, e.clientY); }, { passive: true });
    D.addEventListener('pointerup', function (e) { if (e.pointerType === 'mouse' || (e.target.closest && e.target.closest('a,button,.txt,.arriba,.barra'))) return; toque(e.clientX, e.clientY); }, { passive: true });
    // el 3D está en un marco de la misma página: el mouse y los toques sobre la escena se escuchan adentro
    var engancha = setInterval(function () { var f = D.getElementById('m3d'); if (!f) return; try { var fw = f.contentWindow; if (!fw || !fw.document) return;
      var fuera = function (e, fn) { var r = f.getBoundingClientRect(); fn(r.left + e.clientX, r.top + e.clientY); };
      fw.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') fuera(e, donde); }, { passive: true });
      fw.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') fuera(e, toque); }, { passive: true }); clearInterval(engancha); } catch (e) { clearInterval(engancha); } }, 500);
    setTimeout(function () { clearInterval(engancha); }, 60000);
    addEventListener('resize', function () { medir(); ir(); });
    addEventListener('scroll', function () { var P = W.__portada; if (P && P.S < 0.42) ir(); }, { passive: true });
    if ('IntersectionObserver' in W) new IntersectionObserver(function (e) { ve = e[0].isIntersecting; ir(); }).observe(esc);
    D.addEventListener('visibilitychange', function () { if (D.hidden) { cancelAnimationFrame(raf); raf = 0; } else ir(); });
    luego(function () { medir(); ir(); });   // arranca cuando la página terminó de cargar (no compite con el primer dibujo)
    if (quieto) setInterval(ir, 1000);   // quieta: se redibuja cada tanto (la cámara del 3D puede haberse movido), sin pulsos
  })();

  // ---- 3) los contadores de «Lo nuevo» suben desde cero cuando se ven ----
  (function () {
    var cnt = ['cMes', 'cTot'].map(function (id) { return D.getElementById(id); }).filter(Boolean);
    if (quieto || !cnt.length || !('IntersectionObserver' in W)) return;
    var io = new IntersectionObserver(function (es) { if (!es[0].isIntersecting) return; io.disconnect();
      (function subir() { if (!cnt.every(function (e) { return /\d/.test(e.textContent); })) return setTimeout(subir, 300);
        cnt.forEach(function (e) { var fin = e.textContent, n = +fin.replace(/\D/g, ''), a = performance.now(); e.dataset.noi18n = '';
          (function c(t) { var u = Math.min(1, (t - a) / 1100); e.textContent = u < 1 ? nume(Math.round(n * (1 - Math.pow(1 - u, 3)))) : fin; if (u < 1) requestAnimationFrame(c); })(a); }); })(); }, { threshold: 0.4 });
    io.observe(cnt[0]);
  })();

  // ---- 4) el icosaedro vivo del cierre ----
  (function () {
    var caja = D.querySelector('.cierre .simbolo'); if (!caja) return;
    var PHI = (1 + Math.sqrt(5)) / 2, V = [], F = [], E = [], i, j, k;
    [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { V.push([0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a]); }); });
    var d2 = function (a, b) { var x = V[a][0] - V[b][0], y = V[a][1] - V[b][1], z = V[a][2] - V[b][2]; return x * x + y * y + z * z; };
    for (i = 0; i < 12; i++) for (j = i + 1; j < 12; j++) if (Math.abs(d2(i, j) - 4) < 1e-6) { E.push([i, j]); for (k = j + 1; k < 12; k++) if (Math.abs(d2(i, k) - 4) < 1e-6 && Math.abs(d2(j, k) - 4) < 1e-6) F.push([i, j, k]); }
    // la orientación del símbolo (la misma de servidor/web/marca/simbolo.py) y su luz
    var R0 = [-0.51259, -0.22223, 0.82938, 0.83975, -0.33122, 0.43025, 0.17909, 0.91701, 0.35639];
    var L1 = [-0.83844, 0.50307, 0.20961], L2 = [0.18814, -0.94072, 0.28222], K2 = 0.2, VMAX = 0.9068, NAR = '0,2,6', A = [230, 230, 230], B = [51, 51, 51], NA = [232, 129, 58];
    var cv = D.createElement('canvas'), cx = cv.getContext('2d'); if (!cx) return;
    cv.className = 'vivo'; cv.setAttribute('aria-hidden', 'true'); caja.appendChild(cv);
    var dpr = 1, S = 0, yaw = 0, tx = 0, ty = 0, px = 0, py = 0, arma = quieto ? 1 : 0, raf = 0, ve = false, luz = { e: 0, u: 0, de: 0 }, tAnt = 0;
    function medir() { var r = caja.getBoundingClientRect(); dpr = Math.min(2, W.devicePixelRatio || 1); S = r.width; cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr); }
    function mul(a, b) { var o = []; for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]); return o; }
    function rx(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
    function ry(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
    function dibujar() {
      var R = mul(mul(ry(yaw + px), rx(py)), R0), P = V.map(function (v) { return [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]; });
      var kk = (S / 2 - 4) / 1.902 * dpr, c0 = S / 2 * dpr, X = function (p) { return c0 + p[0] * kk; }, Y = function (p) { return c0 - p[1] * kk; }, caras = [], vis = {};
      F.forEach(function (f) { var a = P[f[0]], b = P[f[1]], c = P[f[2]];
        var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        var m = Math.hypot(n[0], n[1], n[2]), s = (a[0] + b[0] + c[0]) * n[0] + (a[1] + b[1] + c[1]) * n[1] + (a[2] + b[2] + c[2]) * n[2] < 0 ? -1 : 1; n = [n[0] * s / m, n[1] * s / m, n[2] * s / m];
        if (n[2] <= 0) return; caras.push({ f: f, n: n, z: a[2] + b[2] + c[2] }); vis[f[0] + '-' + f[1]] = vis[f[0] + '-' + f[2]] = vis[f[1] + '-' + f[2]] = 1; });
      caras.sort(function (p, q) { return p.z - q.z; });
      cx.clearRect(0, 0, cv.width, cv.height); cx.lineJoin = cx.lineCap = 'round';
      var solido = Math.max(0, Math.min(1, (arma - 0.35) / 0.65)), alambre = Math.min(1, arma / 0.35);
      caras.forEach(function (c, ix) {   // las caras llegan de atrás para adelante
        var l = (Math.max(0, c.n[0] * L1[0] + c.n[1] * L1[1] + c.n[2] * L1[2]) + K2 * Math.max(0, c.n[0] * L2[0] + c.n[1] * L2[1] + c.n[2] * L2[2])) / VMAX, t = Math.min(1, l);
        var o = Math.max(0, Math.min(1, solido * caras.length - ix * 0.6)), col; if (o <= 0) return;
        col = c.f.join() === NAR ? NA.map(function (x) { return Math.min(255, Math.round(x * (0.86 + 0.2 * t))); }) : [0, 1, 2].map(function (q) { return Math.round(B[q] + (A[q] - B[q]) * t); });
        cx.beginPath(); c.f.forEach(function (q, z) { cx[z ? 'lineTo' : 'moveTo'](X(P[q]), Y(P[q])); }); cx.closePath();
        cx.globalAlpha = o; cx.fillStyle = 'rgb(' + col + ')'; cx.fill(); cx.strokeStyle = cx.fillStyle; cx.lineWidth = 0.6 * dpr; cx.stroke(); });
      cx.globalAlpha = 1; cx.lineWidth = Math.max(1, S / 300) * dpr;
      E.forEach(function (e) {   // aristas: primero todas como alambre, después solo las de adelante como hilo fino
        var ad = vis[e[0] + '-' + e[1]]; if (!ad && solido >= 1) return;
        cx.strokeStyle = 'rgba(255,255,255,' + (ad ? 0.2 + 0.5 * (1 - solido) : 0.35 * (1 - solido)) * alambre + ')';
        cx.beginPath(); cx.moveTo(X(P[e[0]]), Y(P[e[0]])); cx.lineTo(X(P[e[1]]), Y(P[e[1]])); cx.stroke(); });
      luz.vis = vis; if (quieto || arma < 1) return;
      // la luz que recorre las aristas: va de vértice en vértice por las aristas de adelante
      var e = E[luz.e], a = P[luz.de ? e[1] : e[0]], b = P[luz.de ? e[0] : e[1]];
      var en = function (u) { u = Math.max(0, Math.min(1, u)); return [X([a[0] + (b[0] - a[0]) * u]), Y([0, a[1] + (b[1] - a[1]) * u])]; };
      if (vis[e[0] + '-' + e[1]] && luz.u > 0) {
        var p0 = en(luz.u - 0.5), p1 = en(luz.u), g = cx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
        g.addColorStop(0, 'rgba(232,129,58,0)'); g.addColorStop(0.7, 'rgba(232,129,58,.95)'); g.addColorStop(1, '#FFE3CC');
        cx.save(); cx.shadowColor = 'rgba(232,129,58,.9)'; cx.shadowBlur = 14 * dpr; cx.strokeStyle = g; cx.lineWidth = Math.max(2, S / 140) * dpr;
        cx.beginPath(); cx.moveTo(p0[0], p0[1]); cx.lineTo(p1[0], p1[1]); cx.stroke(); cx.restore(); }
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
      if (arma >= 1) { luz.u += dt * 1.3; if (luz.u >= 1) siguiente(); }
      dibujar(); raf = requestAnimationFrame(paso);
    }
    function correr() { if (!raf && ve && !quieto) { tAnt = 0; raf = requestAnimationFrame(paso); } }
    medir(); dibujar(); caja.classList.add('con-vivo');
    addEventListener('resize', function () { medir(); dibujar(); });
    if ('IntersectionObserver' in W) new IntersectionObserver(function (e) { ve = e[0].isIntersecting && !D.hidden; correr(); }, { rootMargin: '80px' }).observe(caja);
    D.addEventListener('visibilitychange', function () { if (D.hidden) ve = false; else { var r = caja.getBoundingClientRect(); ve = r.bottom > 0 && r.top < innerHeight; } correr(); });
    var sec = caja.closest('section') || caja;
    sec.addEventListener('pointermove', function (e) { var r = caja.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width)) * 0.55; ty = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / r.height)) * 0.45; }, { passive: true });
    sec.addEventListener('pointerleave', function () { tx = ty = 0; });
  })();
})();
