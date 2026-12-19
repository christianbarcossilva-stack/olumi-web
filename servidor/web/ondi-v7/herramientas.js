  /* las herramientas gratis (18/12, vista previa): Ondi Scanner, Cámaras y Wifi son las bocas 06, 07 y 08 de la misma patchera (hilos blanco, rojo y negro).
     «Descargar gratis» baja el programa de esta compu (lista de descargas.js) y enchufa su boca, como las placas; en el teléfono lleva a su página */
  function herr() { var U = window.utDescargas; if (!U) return;
    var elegir = function (p) { var s = U.detectar(); return !s.movil && p.archivos.filter(function (a) { return !a.alt && a.so === s.so && (!a.arq || a.arq === (s.arq || 'x64')); })[0]; };
    [].forEach.call(B.querySelectorAll('.hz'), function (c, i) { var p = U.catalogo[c.dataset.h], a = p && elegir(p), b = c.querySelector('.bz'), m = c.querySelector('.mt'), v = c.querySelector('.vm');
      boca(c, '0' + (6 + i), HILOS[5 + i], '');
      if (!a) { v.className = 'vm btn sec'; m.textContent = 'Se baja desde la compu'; return; }   // teléfono, tablet o un sistema sin programa: su página
      var dice = function (a) { return (a.so === 'win' ? 'Windows' : a.so === 'mac' ? 'Mac' : a.arq === 'arm64' ? 'Linux ARM' : 'Linux') + ' · ' + a.mb.toLocaleString(document.documentElement.lang || 'es-UY', { maximumFractionDigits: 1 }) + ' MB'; };   // sistema y tamaño: iguales en todos los idiomas (data-noi18n)
      b.href = a.url; b.hidden = false; m.textContent = dice(a); m.dataset.noi18n = '';
      b.addEventListener('click', function () { a = elegir(p) || a; b.href = a.url;   // (en Linux, Chrome dice tarde si es ARM)
        [].forEach.call(B.querySelectorAll('.od-va'), function (x) { x.classList.remove('od-va'); }); conectar(c);
        delete m.dataset.noi18n; m.innerHTML = '<a href="' + p.pagina + (c.dataset.h === 'scanner' ? '#abrir' : '#bajar') + '">Cómo se abre la primera vez</a>'; });   // ya se está bajando: lo que sigue es abrirlo
    }); }
  if (window.utDescargas) herr(); else addEventListener('DOMContentLoaded', herr);
