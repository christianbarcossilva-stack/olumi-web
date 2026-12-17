/* las descargas como una patchera (17/12, vista previa). Christian: «que la parte de descargas mejore en todas y que cada una le ponga toque de su marca».
   Cada salida es una boca numerada con el color de su hilo (TIA-598): 01 Windows azul, 02 Mac naranja, 03 Linux verde, 04 Navegador marrón, 05 celular gris.
   Las luces dicen el estado, como en Ondi: apagada = libre, ámbar = esperando (la de esta compu, el celular), verde = conectada (el navegador).
   Al tocar «Descargar» (aviso utdl:descarga de descargas.js): entra el patch cord, la boca negocia en ámbar y queda en verde, la luz entra por el cable
   y recorre la placa, la red del fondo se prende desde ahí y se abre «Cómo se abre la primera vez». Con «reducir movimiento», queda conectada sin animar. */
(function () {
  var B = $('descargas'), DL = B && B.querySelector('[data-descargas]'); if (!DL) return;
  var HILO = { win: ['01', HILOS[0]], mac: ['02', HILOS[1]], linux: ['03', HILOS[2]] }, NS = 'http://www.w3.org/2000/svg';
  var J = '<span class="od-j"><svg viewBox="0 0 40 30"><rect class="cu" x=".5" y=".5" width="39" height="29" rx="3"/><path class="hu" d="M7 9h26v13h-7v4H14v-4H7z"/><path class="pi" d="M9.5 9v5M12.5 9v5M15.5 9v5M18.5 9v5M21.5 9v5M24.5 9v5M27.5 9v5M30.5 9v5"/></svg><i class="l1"></i><i class="l2"></i><b class="fi"></b><span class="cb"><i></i></span></span>';
  function boca(el, n, c, est) { var p = document.createElement('span'); p.className = 'od-p' + (est ? ' ' + est : ''); p.setAttribute('aria-hidden', 'true'); p.innerHTML = J + '<span class="od-n">' + n + '</span>';
    el.style.setProperty('--h', c); el.appendChild(p); return p; }
  // las placas se vuelven a armar (otro chip, «ver todas» en el teléfono): cada vez que cambian, se les pone su boca
  function armar() { [].forEach.call(DL.querySelectorAll('.utdl-placa'), function (pl) { var h = HILO[pl.dataset.so]; if (h && !pl.querySelector('.od-p')) boca(pl, h[0], h[1], pl.classList.contains('esta') ? 'am' : ''); }); }
  new MutationObserver(armar).observe(DL, { childList: true }); armar();
  var cj = B.querySelectorAll('.caja'); if (cj[0]) boca(cj[0], '04', HILOS[3], 've'); if (cj[1]) boca(cj[1], '05', HILOS[4], 'am');
  // al entrar el bloque, las bocas parpadean una vez, como un switch al prender (en el orden en que se ven)
  if (!reducir && 'IntersectionObserver' in window) new IntersectionObserver(function (es, o) { if (!es[0].isIntersecting) return; o.disconnect();
    [].slice.call(B.querySelectorAll('.od-p')).map(function (p) { var q = p.getBoundingClientRect(); return [p, Math.round(q.top / 60), q.left]; }).sort(function (a, b) { return a[1] - b[1] || a[2] - b[2]; })
      .forEach(function (x, i) { x[0].style.setProperty('--d', (.25 + i * .09) + 's'); x[0].classList.add('post'); setTimeout(function () { x[0].classList.remove('post'); }, 1300 + i * 90); }); }, { threshold: .35 }).observe(B);
  // la luz recorre el borde: sale de donde el cable cruza el costado y va por los dos lados hasta encontrarse abajo a la izquierda
  function luz(pl, t) { var w = pl.offsetWidth, h = pl.offsetHeight, y = 35, r = 6, e = .75, s = document.createElementNS(NS, 'svg'), A = [];
    s.setAttribute('class', 'od-luz'); s.setAttribute('aria-hidden', 'true');
    ['M' + (w - e) + ' ' + y + 'V' + (h - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (w - r) + ' ' + (h - e) + 'H' + r,
     'M' + (w - e) + ' ' + y + 'V' + r + 'A' + r + ' ' + r + ' 0 0 0 ' + (w - r) + ' ' + e + 'H' + r + 'A' + r + ' ' + r + ' 0 0 0 ' + e + ' ' + r + 'V' + (h - r) + 'A' + r + ' ' + r + ' 0 0 0 ' + r + ' ' + (h - e)].forEach(function (d) {
      ['tr', 'ca'].forEach(function (k) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', k); s.appendChild(p); A.push(p); }); });
    pl.insertBefore(s, pl.firstChild);   // primera: la etiqueta «Para esta compu» y la boca quedan por encima de la luz
    A.forEach(function (p) { var L = p.getTotalLength(), tr = p.getAttribute('class') === 'tr';
      p.style.strokeDasharray = tr ? L + ' ' + L : '18 ' + (L + 18);
      p.animate(tr ? [{ strokeDashoffset: L }, { strokeDashoffset: 0 }] : [{ strokeDashoffset: 18, opacity: 1 }, { strokeDashoffset: 18 - L, opacity: 1 }, { strokeDashoffset: 18 - L, opacity: 0 }], { duration: t, easing: 'cubic-bezier(.45,.05,.55,1)', fill: 'forwards' }); });
    setTimeout(function () { pl.classList.add('od-on'); s.style.opacity = 0; setTimeout(function () { s.remove(); }, 800); }, t); }
  var hasta = 0, tt = [];
  // se espera un instante: en el teléfono, después de «Ver todas», descargas.js vuelve a armar el bloque en el mismo toque (su data-dl-todo queda en el bloque)
  B.addEventListener('utdl:descarga', function (ev) { var so = ev.detail.placa && ev.detail.placa.dataset.so; if (so) setTimeout(function () { conectar(DL.querySelector('.utdl-placa[data-so="' + so + '"]')); }); });
  function conectar(pl) { var p = pl && pl.querySelector('.od-p'), ya, go;
    if (!p) return;
    var pa = DL.querySelector('details.utdl-pasos'), esta = DL.querySelector('.utdl-placa.esta');   // los pasos son los de esta compu
    var abrir = function () { if (pa && esta === pl && !pa.open && !DL.querySelector('[data-despues]')) pa.open = true; /* con la hoja de después de bajar, los pasos ya están ahí */ };
    [].forEach.call(DL.querySelectorAll('.utdl-placa.od-va'), function (x) { x.classList.remove('od-va'); }); pl.classList.add('od-va');   // la onda del fondo sale de esta placa
    if (reducir) { p.className = 'od-p con ve'; pl.classList.add('od-on'); abrir(); return; }
    ya = p.classList.contains('con'); tt.forEach(clearTimeout); tt = []; go = function (f, ms) { tt.push(setTimeout(f, ms)); };
    p.className = 'od-p con' + (ya ? ' ve act' : ' enchufa');
    var t0 = ya ? 0 : 420;
    if (!ya) { go(function () { p.classList.add('clic', 'neg'); }, 380); go(function () { p.classList.remove('clic'); }, 560); }
    go(function () { var c = p.querySelector('.cb i'); c.animate([{ transform: 'translateX(40px)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'translateX(-20px)', opacity: 1 }], { duration: 300, easing: 'ease-in' }); }, t0 + 180);
    go(function () { p.classList.remove('neg', 'enchufa'); p.classList.add('ve', 'act'); luz(pl, 1000); if (Date.now() > hasta) { hasta = Date.now() + 2400; redD.onda(); } }, t0 + 460);
    go(function () { p.classList.remove('act'); abrir(); }, t0 + 1600);
  }
})();
