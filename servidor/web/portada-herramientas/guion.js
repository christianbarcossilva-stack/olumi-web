<script>/* (18/12, vista previa) herramientas gratis: «Descargar gratis» baja el programa de esta compu. La lista es la de /descargas.js (la misma de toda la familia), que se pide recién cuando la parte está cerca; en el teléfono y la tablet queda «Ver más», a su página */
(function(){var h=document.getElementById('herramientas');if(!h)return;
  function armar(){var U=window.utDescargas;if(!U)return;var s=U.detectar();
    [].forEach.call(h.querySelectorAll('.herr'),function(c){var p=U.catalogo[c.dataset.h],b=c.querySelector('.bz'),v=c.querySelector('.vm'),m=c.querySelector('.mt');
      var elegir=function(){return p&&!s.movil&&p.archivos.filter(function(a){return !a.alt&&a.so===s.so&&(!a.arq||a.arq===(s.arq||'x64'))})[0]},a=elegir();
      if(!a){v.className='btn vm';m.textContent='Se baja desde la compu';return}
      b.href=a.url;b.hidden=false;m.textContent=(a.so==='win'?'Windows':a.so==='mac'?'Mac':a.arq==='arm64'?'Linux ARM':'Linux')+' · '+a.mb.toLocaleString('es-UY',{maximumFractionDigits:1})+' MB';
      b.addEventListener('click',function(){a=elegir()||a;b.href=a.url;m.innerHTML='<a href="'+p.pagina+(c.dataset.h==='scanner'?'#abrir':'#bajar')+'">Cómo se abre la primera vez</a>'})})}
  function cargar(){if(window.utDescargas)return armar();var x=document.createElement('script');x.src='/descargas.js?v=__VDL__';x.onload=armar;document.head.appendChild(x)}
  if('IntersectionObserver' in window)new IntersectionObserver(function(e,o){if(e[0].isIntersecting){o.disconnect();cargar()}},{rootMargin:'800px 0px'}).observe(h);else cargar()})()</script>
