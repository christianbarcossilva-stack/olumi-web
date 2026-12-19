/* Portada · variante T3 «Plano técnico» (vista previa, 18/12/2026).
   Un registro de eventos en el primer pantallazo con lo que pasa de verdad en esta visita (carga, conexión, escena, motor, ida y vuelta
   al servidor, cuadros por segundo), el barrido de luz al entrar cada sección y los contadores de «Lo nuevo» que suben. */
(function () {
  'use strict';
  var D = document, W = window, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, esc = D.getElementById('esc');
  var nume = function (n, d) { return n.toLocaleString('es-UY', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var hh = function () { var d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (x) { return (x < 10 ? '0' : '') + x; }).join(':'); };

  // ---- el registro ----
  var log = D.createElement('div'); log.className = 't3-log'; log.setAttribute('aria-hidden', 'true');
  log.innerHTML = '<p class="cab"><span>Registro de esta visita</span><i></i></p>';
  if (esc) esc.appendChild(log);
  // seis renglones fijos: lo nuevo entra abajo y lo demás sube cambiando el texto (sin mover nada, así la página no salta)
  var MAX = 6, RS = [];
  for (var i = 0; i < MAX; i++) { var li = D.createElement('div'); li.className = 'r'; li.innerHTML = '<time data-noi18n></time><span></span> <b class="num" data-noi18n></b>'; log.appendChild(li); RS.push(li); }
  var datos = [];
  function linea(txt, dato) {   // el texto va solo en su nodo (así la capa de idiomas lo encuentra); la hora y el dato, aparte
    datos.push([hh(), txt, dato == null ? '' : dato]); if (datos.length > MAX) datos.shift();
    RS.forEach(function (li, k) { var d = datos[k]; li.classList.toggle('vacio', !d); li.classList.remove('ult');
      li.children[0].textContent = d ? d[0] : ''; li.children[1].textContent = d ? d[1] : ''; li.children[2].textContent = d ? d[2] : ''; });
    var u = RS[datos.length - 1]; void u.offsetWidth; u.classList.add('ult');
  }
  var cola = [], tk = 0;   // los eventos entran de a uno, como en una terminal
  function anotar(t, d) { cola.push([t, d]); if (!tk) tk = setInterval(function () { var x = cola.shift(); if (x) linea(x[0], x[1]); else { clearInterval(tk); tk = 0; } }, quieto ? 0 : 420); }
  function alCargar() {
    var n = performance.getEntriesByType('navigation')[0], s = ((n && n.domContentLoadedEventEnd) || performance.now()) / 1000;
    anotar('Página lista en', nume(s, 2) + ' s');
    anotar(location.protocol === 'https:' ? 'Conexión cifrada' : 'Conexión local, de prueba', location.protocol === 'https:' ? 'HTTPS' : null);
    var I = W.idiomas, L = I && I.lista && I.lista.filter(function (x) { return x[0] === I.actual(); })[0]; if (L) anotar('Idioma', L[1]);
    fetch('/inicio/escena.json').then(function (r) { return r.json(); }).then(function (E) { anotar('Piezas en la escena del motor', nume(E.piezas.length)); }).catch(function () {});
  }
  if (D.readyState === 'complete') alCargar(); else addEventListener('load', alCargar, { once: true });
  // el motor: cuándo quedó listo y sus cuadros por segundo (los mide portada.js en el tablero)
  var t0 = performance.now(), listo = false, nFps = 0, tFps = 0;
  var vigia = setInterval(function () { var P = W.__portada; if (!P) return;
    if (!listo && P.vivo) { listo = true; anotar('Motor 3D en marcha', nume((performance.now() - t0) / 1000, 1) + ' s'); }
    if (listo && nFps < 40 && P.S < 0.4) { var f = D.getElementById('vFps'), v = f && parseInt(f.textContent, 10); if (v > 0 && performance.now() - tFps > 6000) { tFps = performance.now(); nFps++; anotar('Cuadros por segundo', String(v)); } }
    log.classList.toggle('fuera', P.S > 0.35);
  }, 1000);
  // ida y vuelta al servidor: un pedido chiquito sin caché cada 8 s mientras se ve el primer pantallazo, con tope de 20 por visita
  var nPing = 0;
  setInterval(function () { var P = W.__portada; if (D.hidden || nPing >= 20 || !P || P.S > 0.4) return; nPing++; var a = performance.now();
    fetch('/icono.svg?p=' + Date.now().toString(36), { method: 'HEAD', cache: 'no-store' }).then(function (r) { if (r.ok) anotar('Ida y vuelta al servidor', nume(Math.round(performance.now() - a)) + ' ms'); }, function () {}); }, 8000);

  // ---- el barrido al entrar cada sección (una vez) ----
  if ('IntersectionObserver' in W && !quieto) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; var s = e.target; s.style.setProperty('--t3h', s.offsetHeight + 'px'); s.classList.add('t3-ve'); io.unobserve(s); }); }, { threshold: 0.12 });
    [].forEach.call(D.querySelectorAll('.sec'), function (s) { io.observe(s); });
  }
  // ---- los contadores de «Lo nuevo» suben desde cero cuando se ven ----
  var cnt = ['cMes', 'cTot'].map(function (id) { return D.getElementById(id); }).filter(Boolean);
  cnt.forEach(function (e) { e.classList.add('t3-cnt'); });
  if (!quieto && 'IntersectionObserver' in W && cnt.length) {
    var io2 = new IntersectionObserver(function (es) { if (!es[0].isIntersecting) return; io2.disconnect();
      var subir = function () { var ok = cnt.every(function (e) { return /\d/.test(e.textContent); }); if (!ok) return setTimeout(subir, 300);
        cnt.forEach(function (e) { var fin = e.textContent, n = +fin.replace(/\D/g, ''), a = performance.now();
          e.dataset.noi18n = ''; (function c(t) { var u = Math.min(1, (t - a) / 1100); e.textContent = u < 1 ? nume(Math.round(n * (1 - Math.pow(1 - u, 3)))) : fin; if (u < 1) requestAnimationFrame(c); })(a); }); };
      subir(); }, { threshold: 0.4 });
    io2.observe(cnt[0]);
  }
})();
