/* Inicio, versión A (18/12, vista previa) · el pedido en vivo, en vidrio.
   La pila de placas (pila.html) cuenta el pedido T‑0152 de punta a punta y rota sola: el punto del logo sale (como en las descargas, pedido.js),
   corre por el borde de abajo de la barra, baja por el costado de la pila y llega al ícono de la placa activa, que se enciende; de una placa
   a la siguiente hace un recorrido corto con las esquinas redondeadas y deja su línea pintada, que se apaga sola. Firmado, cae en el contador
   y sube una visita. En el teléfono, una sola placa sobre la ventana de la maqueta con su riel (el punto sale del logo y baja hasta ella).
   Se para fuera de la pantalla, con la pestaña oculta y cuando se baja a la historia. Con «reducir movimiento» queda quieta (en camino). */
(function(){
  var D=document,H=D.documentElement,cine=D.getElementById('cine'),pila=D.getElementById('pila');if(!cine||!pila)return;
  var hero=cine.querySelector('.ch.hero'),h1=hero&&hero.querySelector('h1'),P=[].slice.call(pila.querySelectorAll('.pa-p')),cu=pila.querySelector('.pa-cuenta'),nB=D.getElementById('paN'),bar=D.getElementById('paB');
  var quieto=matchMedia('(prefers-reduced-motion: reduce)').matches,fino=matchMedia('(pointer:fine)').matches,angosta=matchMedia('(max-width:860px)'),NAR='#FF7A1A';
  var N=24,TOT=38,k=quieto?2:-1,tm=0,pend=null,vis=true,pm=null,cv=null,g=null,vuelo=null;
  // vuelve a correr la animación de una clase sin forzar el armado de toda la página (void offsetWidth costaba en un equipo lento): se saca, se dibuja un cuadro sin ella y se vuelve a poner
  function otra(e,c){e.classList.remove(c);requestAnimationFrame(function(){requestAnimationFrame(function(){e.classList.add(c)})})}
  // el estado: la placa k brilla (la del componente: .esta), las de antes quedan hechas; 4 = firmado y contado
  function pon(n,llega){k=n;P.forEach(function(p,i){p.classList.toggle('hecha',i<n);p.classList.toggle('esta',i===n);if(i===n&&llega)otra(p,'llega')});
    if(pm){var S=pm.S;S.forEach(function(s,i){s.classList.toggle('v',i===Math.min(n,3)||(n<0&&i===0));s.classList.toggle('hecha',n>=4&&i===3)});pm.I.forEach(function(x,i){x.classList.toggle('h',i<Math.min(n,4))});pm.el.style.setProperty('--k',Math.max(0,Math.min(n,3)));pm.el.classList.toggle('hay',n>=0)}}
  function contar(){N=Math.min(TOT-1,N+1);nB.textContent=N;bar.style.setProperty('--w',(N/TOT).toFixed(3));cu.classList.add('esta');otra(cu,'suma');setTimeout(function(){cu.classList.remove('esta')},1900)}
  pon(k);
  // el teléfono: la placa sobre la ventana se arma con los textos de la pila (ya traducidos si el idioma no es español)
  function armarM(){if(pm)return;var el=D.createElement('div');el.className='pila-m utdl';el.setAttribute('aria-hidden','true');el.style.setProperty('--b3',anchoB3()+'px');   // el ancho de «Ver en 3D» se mide antes: si no, la placa nace ancha y se achica (y el título salta de renglón)
    el.innerHTML='<div class="utdl-placa"><div class="pm-pasos">'+P.map(function(p){return '<div class="pm-s">'+p.querySelector('.pa-ic').outerHTML+p.querySelector('.pa-tx').outerHTML+'</div>'}).join('')+'</div><div class="pm-riel"><s></s><i></i><i></i><i></i><i></i><b></b></div></div>';
    cine.querySelector('.bg').appendChild(el);pm={el:el,S:[].slice.call(el.querySelectorAll('.pm-s')),I:[].slice.call(el.querySelectorAll('.pm-riel i'))};pon(k)}
  function anchoB3(){var b=cine.querySelector('.ver3d');return b&&b.isConnected?b.offsetWidth:0}
  function b3(){if(pm&&anchoB3())pm.el.style.setProperty('--b3',anchoB3()+'px')}
  // inclinar con el puntero, como las placas de descarga (las mismas variables del componente)
  if(fino&&!quieto)P.concat([cu]).forEach(function(pl){
    pl.addEventListener('pointermove',function(e){var r=pl.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;pl.classList.add('mueve');
      pl.style.setProperty('--ry',((x-.5)*10).toFixed(2)+'deg');pl.style.setProperty('--rx',((.5-y)*8).toFixed(2)+'deg');pl.style.setProperty('--mx',(x*100).toFixed(1)+'%');pl.style.setProperty('--my',(y*100).toFixed(1)+'%')});
    pl.addEventListener('pointerleave',function(){pl.classList.remove('mueve');pl.style.setProperty('--rx','0deg');pl.style.setProperty('--ry','0deg');pl.style.setProperty('--my','0%')})});
  // ---- el recorrido: puntos cada 3 px con las esquinas redondeadas ----
  function redondear(Q,R){var o=[],cur=Q[0],linea=function(p,q){var n=Math.max(1,Math.round(Math.hypot(q.x-p.x,q.y-p.y)/3));for(var i=0;i<n;i++)o.push({x:p.x+(q.x-p.x)*i/n,y:p.y+(q.y-p.y)*i/n})};
    for(var j=1;j<Q.length-1;j++){var p=Q[j-1],q=Q[j],s=Q[j+1],l1=Math.hypot(q.x-p.x,q.y-p.y),l2=Math.hypot(s.x-q.x,s.y-q.y);if(!l1||!l2)continue;var r=Math.min(R,l1/2,l2/2),
      a={x:q.x+(p.x-q.x)*r/l1,y:q.y+(p.y-q.y)*r/l1},b={x:q.x+(s.x-q.x)*r/l2,y:q.y+(s.y-q.y)*r/l2},n=Math.max(2,Math.round(r*1.57/3));linea(cur,a);
      for(var i=0;i<n;i++){var u=i/n,w=1-u;o.push({x:w*w*a.x+2*w*u*q.x+u*u*b.x,y:w*w*a.y+2*w*u*q.y+u*u*b.y})}cur=b}
    linea(cur,Q[Q.length-1]);o.push(Q[Q.length-1]);return o}
  function centro(e){var r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,r:r}}
  function logo(){var s=D.querySelector('#top .logo svg'),w=D.querySelector('#top .wrap');if(!s||!w)return null;var b=s.getBoundingClientRect();return{x:b.left+b.width*92/120,y:b.top+b.height*28/120,nb:w.getBoundingClientRect().bottom}}
  // de dónde a dónde: n = 0 sale del logo; si no, de la placa de antes (al contador, n = 4). Las medidas se toman una vez por vuelta
  // (al salir del logo) y al cambiar el tamaño: medir en cada paso obligaba a rearmar toda la página
  var geo=null;addEventListener('resize',function(){geo=null},{passive:true});
  function medir(){var L=logo();if(!L)return null;return{L:L,y:scrollY,m:pm&&angosta.matches?pm.el.getBoundingClientRect():null,ic:P.map(function(p){return centro(p.querySelector('.pa-ic'))}),bar:centro(bar),gx:P[0].getBoundingClientRect().left-20}}
  function ruta(n){if(scrollY>40)return null;if(!n||!geo)geo=medir();if(!geo)return null;var L=geo.L,dy=geo.y-scrollY;
    if(geo.m){if(n)return null;var r=geo.m,x=Math.max(r.left+22,Math.min(r.right-22,L.x));if(r.top<L.nb+30)return null;
      return redondear(x===L.x?[L,{x:x,y:r.top+1}]:[L,{x:L.x,y:L.nb+14},{x:x,y:L.nb+14},{x:x,y:r.top+1}],14)}
    var c=n<4?geo.ic[n]:geo.bar,gx=geo.gx,fin={x:n<4?c.x:c.r.left+1,y:c.y+dy};if(fin.y<0||fin.y>innerHeight)return null;   // al contador llega a la punta de la barra
    if(!n)return redondear([L,{x:L.x,y:L.nb-1.5},{x:gx,y:L.nb-1.5},{x:gx,y:fin.y},fin],16);
    var de=geo.ic[n-1];return redondear([{x:de.x-19,y:de.y+dy},{x:gx,y:de.y+dy},{x:gx,y:fin.y},fin],12)}
  // el viaje: la línea recién hecha brilla, la de atrás queda tenue; al llegar se apaga sola (el mismo dibujo que pedido.js)
  function volar(R,dur,llega){
    if(!cv){cv=D.createElement('canvas');cv.className='pa-vuelo';cv.setAttribute('aria-hidden','true');D.body.appendChild(cv);g=cv.getContext('2d')}
    if(vuelo)vuelo(true);var dpr=Math.min(2,devicePixelRatio||1),y0=scrollY,t0=0,ult=0,raf=0,llego=0,noche=H.classList.contains('n'),yo,M=26,
      bx=Math.floor(Math.min.apply(0,R.map(function(p){return p.x}))-M),by=Math.floor(Math.min.apply(0,R.map(function(p){return p.y}))-M),
      bw=Math.ceil(Math.max.apply(0,R.map(function(p){return p.x}))+M)-bx,bh=Math.ceil(Math.max.apply(0,R.map(function(p){return p.y}))+M)-by;
    // el lienzo mide lo que el recorrido (no la pantalla entera): de una placa a otra es un rectángulo chico. Se corre con transform: moverlo con left/top cuenta como salto de la página (CLS)
    cv.style.cssText='width:'+bw+'px;height:'+bh+'px;transform:translate('+bx+'px,'+by+'px);transition:none';cv.width=Math.round(bw*dpr);cv.height=Math.round(bh*dpr);
    function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
    function cuadro(now){raf=0;if(!t0)t0=now;if(ult&&now-ult<30){raf=requestAnimationFrame(cuadro);return}ult=now;   // 30 cuadros por segundo (como recorrido.js): no le gana cuadros a la maqueta
      var t=Math.min(1,(now-t0)/dur),j=Math.min(R.length-1,Math.round(ease(t)*(R.length-1))),p=R[j],ap=1;
      g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,bw,bh);g.translate(-bx,y0-scrollY-by);g.lineCap='butt';g.lineJoin='round';
      for(var pa=0;pa<2;pa++)for(var i=1;i<=j;i+=18){var e=Math.min(j,i+17),f=.45+.55*Math.pow(i/Math.max(1,j),1.4);
        g.globalAlpha=ap*f*(pa?.95:(noche?.24:.17));g.lineWidth=pa?2:8;g.strokeStyle=NAR;g.beginPath();g.moveTo(R[i-1].x,R[i-1].y);for(var q=i;q<=e;q++)g.lineTo(R[q].x,R[q].y);g.stroke()}
      if(t<1){var gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,22);gr.addColorStop(0,'rgba(255,122,26,'+(noche?.5:.36)+')');gr.addColorStop(1,'rgba(255,122,26,0)');
        g.globalAlpha=1;g.fillStyle=gr;g.beginPath();g.arc(p.x,p.y,22,0,7);g.fill();g.fillStyle=NAR;g.strokeStyle='#fff';g.lineWidth=1.6;g.beginPath();g.arc(p.x,p.y,4.4,0,7);g.fill();g.stroke()}
      if(t>=1){llego=now;cv.style.transition='opacity 1.5s cubic-bezier(.22,1,.36,1)';cv.style.opacity=0;if(vuelo===yo)vuelo=null;llega();return}   // llegó: la línea se apaga sola con la opacidad del lienzo (sin dibujar más cuadros)
      if(D.hidden){fin(true);return}   // con la pestaña oculta, llega sin viaje y el guion espera
      raf=requestAnimationFrame(cuadro)}
    function fin(corta){if(raf)cancelAnimationFrame(raf);raf=0;if(!llego&&corta)llega();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);if(vuelo===yo)vuelo=null}
    yo=fin;vuelo=yo;cv.style.opacity=1;raf=requestAnimationFrame(cuadro)}
  // ---- el guion: un paso cada ~2 s, solo mientras la portada se ve ----
  function activo(){return vis&&!D.hidden&&!cine.classList.contains('bajo')}
  function luego(fn,ms){clearTimeout(tm);tm=setTimeout(function(){if(activo())fn();else pend=fn},ms)}
  function seguir(){if(pend&&activo()){var f=pend;pend=null;f()}}
  function ir(n){var R=ruta(n),fin=function(){llegar(n)};
    if(!n){var l=D.querySelector('#top .logo');if(l&&R)otra(l,'pd-sale')}
    if(R)volar(R,n?620:Math.max(900,Math.min(1500,500+R.length*1.1)),fin);else fin()}
  function llegar(n){if(n<4){pon(n,true);luego(function(){ir(n+1)},n===3?1300:1650);return}
    pon(4);contar();luego(function(){cu.classList.remove('esta');pon(-1);luego(function(){ir(0)},900)},5200)}
  function brillo(){if(!h1||quieto)return;[].forEach.call(h1.querySelectorAll('.ln'),function(l){l.setAttribute('data-brillo',l.textContent)});h1.classList.add('brilla');setTimeout(function(){h1.classList.remove('brilla')},2300)}
  function arrancar(){
    if(angosta.matches)armarM();b3();var tono=window.utDescargas&&utDescargas.tono;if(tono)tono();
    // aparece cuando llegó la letra propia (o a los 1,2 s): si la letra cambia con la placa a la vista, el título puede pasar a dos renglones y eso es un salto (CLS)
    var letra=D.fonts&&D.fonts.ready?Promise.race([D.fonts.ready,new Promise(function(r){setTimeout(r,1200)})]):Promise.resolve();
    letra.then(function(){b3();requestAnimationFrame(function(){pila.classList.add('listo');if(pm)pm.el.classList.add('listo')})});
    if(quieto)return;
    setTimeout(brillo,1300);luego(function(){ir(0)},1500);
    if('IntersectionObserver' in window)new IntersectionObserver(function(e){vis=e[0].isIntersecting;seguir()},{threshold:.35}).observe(hero);
    D.addEventListener('visibilitychange',seguir);addEventListener('scroll',function(){if(!cine.classList.contains('bajo'))seguir()},{passive:true});
    var mq=function(){if(angosta.matches){armarM();pm.el.classList.add('listo')}};if(angosta.addEventListener)angosta.addEventListener('change',mq);}   // al tocar «Ver en 3D» la placa queda del mismo ancho: ahí aparece «Armando la oficina» y la maqueta se ve más
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',arrancar);else arrancar();
  window.__inicioA={get est(){return{k:k,n:N,volando:!!vuelo,pend:!!pend,vis:vis}},ruta:ruta};
})();
