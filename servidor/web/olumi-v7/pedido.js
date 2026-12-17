/* Tu descarga es un pedido (17/12, vista previa) · el toque de Olumi en las descargas.
   Christian 17/12 18:40: «quiero que la parte de descargas mejore en todas y que cada una le ponga toque de su marca, quiero que me sorprendan».
   La idea de la página es que el punto naranja del logo es un pedido que recorre la empresa. Al tocar «Descargar» (evento utdl:descarga del
   componente común), el punto sale del logo de la barra como un pedido nuevo, con su chapita (T‑0153, el que sigue al de la historia: «Ticket nuevo»,
   «En camino»), baja por los pasillos del plano del fondo (la misma grilla de recorrido.js, esquinas redondeadas, sin pasar por encima de ningún
   texto ni de las otras placas) y llega a tu placa: el borde se enciende desde donde llega, late como un lugar del riel del día y queda la chapita
   «T‑0153 · Entregado · 18:52» (la hora de verdad, 24 h). Si es la placa de esta compu, se abre «Cómo se abre la primera vez».
   Con «reducir movimiento»: no viaja nada; la placa queda encendida con su chapita. Si no hay camino libre, llega igual, sin viaje. */
(function(){
  var sec=document.querySelector('.dl8');if(!sec)return;
  var H=document.documentElement,NAR='#FF7A1A',quieto=matchMedia('(prefers-reduced-motion: reduce)').matches,num=152,vuelo=null;
  var tr=function(s){return window.idiomas&&idiomas.traducir?idiomas.traducir(s):s};
  var hora=function(){var d=new Date();return d.getHours()+':'+('0'+d.getMinutes()).slice(-2)};
  var cv,g,et;
  function capa(){if(cv)return;cv=document.createElement('canvas');cv.className='pd-vuelo';et=document.createElement('div');et.className='pd-et';
    [cv,et].forEach(function(e){e.setAttribute('aria-hidden','true');document.body.appendChild(e)});g=cv.getContext('2d')}
  // lo que el pedido no pisa: cada renglón de texto a la vista (no la caja entera), las fotos, el vidrio y las otras placas
  function obstaculos(destino,solo){var B=[],vw=innerWidth,vh=innerHeight,r=document.createRange(),raiz=document.querySelector('main')||document.body,w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT),t,
      ve=function(e){var b=e.getBoundingClientRect();return b.width&&b.height&&b.bottom>0&&b.top<vh&&b.right>0&&b.left<vw&&(!e.checkVisibility||e.checkVisibility({opacityProperty:true,visibilityProperty:true}))?b:null},
      fuera=function(e){return destino.contains(e)||e.closest('.pd-et,.vprev,.dia')};
    while((t=w.nextNode())){var p=t.parentElement;if(!t.nodeValue.trim()||!p||fuera(p)||!ve(p))continue;r.selectNodeContents(t);[].forEach.call(r.getClientRects(),function(b){if(b.width&&b.height)B.push(b)})}
    if(!solo)[].forEach.call(raiz.querySelectorAll('img,video,iframe,.gl,.ic,.utdl-placa,.btn,.utdl-proc,summary'),function(e){var b;if(!fuera(e)&&(b=ve(e)))B.push(b)});
    var d=destino.getBoundingClientRect();B.push({left:d.left,right:d.right,top:d.top+6,bottom:d.bottom});return B}
  // el camino: por los pasillos del plano (la grilla de recorrido.js, a la vista), el de menos vueltas, y redondeado como la línea de la maqueta
  function camino(destino,solo,alto){
    var top=document.querySelector('#top .wrap'),logo=document.querySelector('#top .logo svg'),fondo=sec.querySelector('.recorrido');if(!top||!logo||!fondo)return null;
    var nb=top.getBoundingClientRect(),lb=logo.getBoundingClientRect(),cr=fondo.getBoundingClientRect(),db=destino.getBoundingClientRect(),vh=innerHeight;
    var W=cr.width,A=cr.height,C=Math.max(58,Math.min(104,W/14)),nx=Math.ceil(W/C)+1,ny=Math.ceil(A/C)+1,ox=cr.left+(W-(nx-1)*C)/2,oy=cr.top+(A-(ny-1)*C)/2;
    var L={x:lb.left+lb.width*92/120,y:lb.top+lb.height*28/120},T={x:db.left+db.width/2,y:db.top},yV=db.top-(alto||24),X=[],i;for(i=0;i<nx;i++)X.push(ox+i*C);
    if(yV<nb.bottom+24)return null;
    // las filas: el borde de abajo de la barra (de ahí sale el pedido), los pasillos del plano que se ven y uno justo arriba de las placas (por ahí llega)
    var R=[{y:nb.bottom-1.5,x:[L.x].concat(X.filter(function(x){return x>nb.left+24&&x<nb.right-24})),barra:1}];
    for(var j=Math.ceil((nb.bottom+12-oy)/C);oy+j*C<Math.min(vh-6,yV-14);j++)R.push({y:oy+j*C,x:X.slice()});
    R.push({y:yV,x:X.concat([T.x])});
    var B=obstaculos(destino,solo),M=9,libre=function(a,b){var x0=Math.min(a.x,b.x)-M,x1=Math.max(a.x,b.x)+M,y0=Math.min(a.y,b.y)-M,y1=Math.max(a.y,b.y)+M;
      for(var k=0;k<B.length;k++){var z=B[k];if(z.left<x1&&z.right>x0&&z.top<y1&&z.bottom>y0)return false}return true};
    var N=[],id={},une=function(a,b,ya){if(a==null||b==null||!(ya||libre(N[a],N[b])))return;N[a].a.push(b);N[b].a.push(a)};
    R.forEach(function(f,r){f.x.sort(function(a,b){return a-b});f.x.forEach(function(x,k){N.push({x:x,y:f.y,a:[]});id[r+'|'+x]=N.length-1;
      if(k)une(id[r+'|'+f.x[k-1]],N.length-1,f.barra);if(r)une(id[(r-1)+'|'+x],N.length-1)})});   // por el borde de la barra no hay nada que esquivar
    var S=id['0|'+L.x],a=id[(R.length-1)+'|'+T.x],t=N.push({x:T.x,y:T.y,a:[]})-1;une(a,t,1);
    // Dijkstra con el rumbo: cada vuelta cuesta como medio pasillo
    var K=N.length*4,D=new Float64Array(K).fill(1e12),P=new Int32Array(K).fill(-1),hecho=new Uint8Array(K),rumbo=function(p,q){var dx=N[q].x-N[p].x,dy=N[q].y-N[p].y;return Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3)};
    D[S*4+1]=0;   // sale para abajo, del logo
    for(;;){var u=-1,m=1e12;for(var s=0;s<K;s++)if(!hecho[s]&&D[s]<m){m=D[s];u=s}if(u<0)return null;hecho[u]=1;var n=u>>2;
      if(n===t){var o=[],x=u;while(x>=0){o.push(N[x>>2]);x=P[x]}o.reverse();var ru=redondear([L].concat(o.filter(function(v,i){return!i||v!==o[i-1]})),C);ru.B=B;return ru}
      N[n].a.forEach(function(y){var d=rumbo(n,y),c=m+Math.hypot(N[y].x-N[n].x,N[y].y-N[n].y)+(d!==(u&3)?C*.5:0),s2=y*4+d;if(c<D[s2]){D[s2]=c;P[s2]=u}})}}
  // los puntos cada 3 px, con las esquinas redondeadas (radio: el de la línea del fondo, o menos si el tramo es corto)
  function redondear(Q,C){var o=[],cur=Q[0],linea=function(p,q){var n=Math.max(1,Math.round(Math.hypot(q.x-p.x,q.y-p.y)/3));for(var i=0;i<n;i++)o.push({x:p.x+(q.x-p.x)*i/n,y:p.y+(q.y-p.y)*i/n})};
    Q=Q.filter(function(q,i){if(!i||i===Q.length-1)return true;var p=Q[i-1],s=Q[i+1];return!((p.x===q.x&&q.x===s.x)||(p.y===q.y&&q.y===s.y))});   // sin puntos en el medio de una recta
    for(var k=1;k<Q.length-1;k++){var p=Q[k-1],q=Q[k],s=Q[k+1],l1=Math.hypot(q.x-p.x,q.y-p.y),l2=Math.hypot(s.x-q.x,s.y-q.y),rr=Math.min(C*.3,l1/2,l2/2);
      var a={x:q.x+(p.x-q.x)*rr/l1,y:q.y+(p.y-q.y)*rr/l1},b={x:q.x+(s.x-q.x)*rr/l2,y:q.y+(s.y-q.y)*rr/l2},n=Math.max(2,Math.round(rr*1.57/3));linea(cur,a);
      for(var i=0;i<n;i++){var u=i/n,w=1-u;o.push({x:w*w*a.x+2*w*u*q.x+u*u*b.x,y:w*w*a.y+2*w*u*q.y+u*u*b.y})}cur=b}
    linea(cur,Q[Q.length-1]);o.push(Q[Q.length-1]);return o}

  // la chapita del pedido: la misma de la historia (T‑0152), con el número que sigue
  function chapita(t,ok){return(ok?'<span class="pd-ok"><svg viewBox="0 0 16 16"><path d="M4 8.4l2.6 2.5L12 5.4"/></svg></span>':'')+'<span>'+t+'</span>'}
  function texto(n,e,h){return 'T‑0'+n+' · '+tr(e)+(h?' · '+h:'')}
  function llegar(pl,n,con){
    if(!pl.isConnected)pl=sec.querySelector('.utdl-placa[data-so="'+pl.dataset.so+'"]');if(!pl)return;var h=hora(),k=sec.querySelector('.pd-chapa');if(k)k.remove();[].forEach.call(sec.querySelectorAll('.pd-placa'),function(x){x.classList.remove('pd-placa','pd-late','pd-quieta');var b=x.querySelector('.pd-borde');if(b)b.remove()});
    pl.classList.add('pd-placa');var c=document.createElement('span');c.className='pd-chapa';c.setAttribute('role','status');c.innerHTML=chapita(texto(n,'Entregado',h),1);pl.appendChild(c);
    // el borde se enciende desde donde llegó el pedido (arriba al medio) y da la vuelta por los dos lados hasta abajo
    var w=pl.offsetWidth,ht=pl.offsetHeight,r=Math.min(parseFloat(getComputedStyle(pl).borderTopLeftRadius)||18,w/2,ht/2),q=r*.4477;
    var der='M'+w/2+' .5H'+(w-r)+'C'+(w-q)+' .5 '+(w-.5)+' '+q+' '+(w-.5)+' '+r+'V'+(ht-r)+'C'+(w-.5)+' '+(ht-q)+' '+(w-q)+' '+(ht-.5)+' '+(w-r)+' '+(ht-.5)+'H'+w/2,
        izq='M'+w/2+' .5H'+r+'C'+q+' .5 .5 '+q+' .5 '+r+'V'+(ht-r)+'C.5 '+(ht-q)+' '+q+' '+(ht-.5)+' '+r+' '+(ht-.5)+'H'+w/2;
    pl.insertAdjacentHTML('beforeend','<svg class="pd-borde" viewBox="0 0 '+w+' '+ht+'" preserveAspectRatio="none" aria-hidden="true"><path pathLength="100" d="'+der+'"/><path pathLength="100" d="'+izq+'"/></svg>');
    if(con){void pl.offsetWidth;pl.classList.add('pd-late')}else pl.classList.add('pd-quieta');
    var ic=sec.querySelector('.dlc-txt .ic');if(ic)ic.classList.add('pd-tiene');
    if(pl.classList.contains('esta')&&!sec.querySelector('[data-despues]')){var d=sec.querySelector('.utdl-pasos');if(d&&!d.open)setTimeout(function(){d.open=true},con?650:0)}}
  function volar(pl,ruta,n){
    capa();if(vuelo)vuelo.fin(true);
    var dpr=Math.min(2,devicePixelRatio||1),vw=innerWidth,vh=innerHeight,y0=scrollY,len=ruta.length*3,dur=Math.max(1.05,Math.min(2.1,.55+len/1150))*1000,t0=0,raf=0,llego=0,fase=-1;
    cv.width=Math.round(vw*dpr);cv.height=Math.round(vh*dpr);cv.style.opacity=1;et.className='pd-et';et.innerHTML=chapita(texto(n,'Ticket nuevo'));
    var logo=document.querySelector('#top .logo');if(logo){logo.classList.remove('pd-sale');void logo.offsetWidth;logo.classList.add('pd-sale')}
    var noche=H.classList.contains('n'),nb=document.querySelector('#top .wrap').getBoundingClientRect().bottom,yo={fin:fin};vuelo=yo;
    function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
    function cuadro(now){raf=0;if(!t0)t0=now;var t=Math.min(1,(now-t0)/dur),k=Math.min(ruta.length-1,Math.round(ease(t)*(ruta.length-1))),dy=y0-scrollY,p=ruta[k],apaga=llego?Math.max(0,1-(now-llego)/2200):1;
      g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,vw,vh);g.translate(0,dy);g.lineCap='butt';g.lineJoin='round';   // tramos que no se pisan (si se pisan, la línea sale en cuentas)
      
      // la línea pintada: la parte recién hecha brilla y la de atrás queda más tenue, como las del fondo; al llegar se apaga sola
      for(var pasada=0;pasada<2;pasada++)for(var i=1;i<=k;i+=6){var j=Math.min(k,i+5),f=.45+.55*Math.pow(i/Math.max(1,k),1.4);
        g.globalAlpha=apaga*f*(pasada?.95:(noche?.24:.17));g.lineWidth=pasada?2:8;g.strokeStyle=NAR;g.beginPath();g.moveTo(ruta[i-1].x,ruta[i-1].y);for(var q=i;q<=j;q++)g.lineTo(ruta[q].x,ruta[q].y);g.stroke()}
      if(!llego){var rad=2.8+1.8*Math.min(1,t*6),gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,24);gr.addColorStop(0,'rgba(255,122,26,'+(noche?.5:.36)+')');gr.addColorStop(1,'rgba(255,122,26,0)');
        g.globalAlpha=1;g.fillStyle=gr;g.beginPath();g.arc(p.x,p.y,24,0,7);g.fill();g.fillStyle=NAR;g.strokeStyle='#fff';g.lineWidth=1.6;g.beginPath();g.arc(p.x,p.y,rad,0,7);g.fill();if(t>.04)g.stroke();
        // la chapita va con el pedido, arriba (abajo si arriba no entra), y aparece cuando salió de la barra
        // la chapita va con el pedido: arriba, al costado o abajo, donde no tape ningún texto (si no hay lugar, no se muestra); aparece cuando salió de la barra
        var sy=p.y+dy,ew=et.offsetWidth,eh=et.offsetHeight,pos=null,cand=[[p.x-14,sy-16-eh],[p.x+16,sy-eh/2],[p.x-14,sy+16],[p.x-16-ew,sy-eh/2]];
        if(sy>nb+26)for(var c=0;c<4&&!pos;c++){var cx=Math.max(8,Math.min(vw-ew-8,cand[c][0])),cy=cand[c][1],ok=cy>nb+6&&cy+eh<vh-6;
          for(var z=0;ok&&z<ruta.B.length;z++){var q=ruta.B[z];if(q.left<cx+ew+6&&q.right>cx-6&&q.top+dy<cy+eh+4&&q.bottom+dy>cy-4)ok=false}if(ok)pos=[cx,cy]}
        if(pos)et.style.transform='translate('+pos[0]+'px,'+pos[1]+'px)';et.classList.toggle('v',!!pos);
        var fa=t<.3?0:1;if(fa!==fase){if(fase>=0){et.innerHTML=chapita(texto(n,'En camino'));et.classList.remove('pum');void et.offsetWidth;et.classList.add('pum')}fase=fa}}
      if(t>=1&&!llego){llego=now;et.classList.remove('v');llegar(pl,n,true)}
      if(llego&&apaga<=0){fin();return}
      raf=requestAnimationFrame(cuadro)}
    function fin(corta){if(raf)cancelAnimationFrame(raf);raf=0;if(!llego&&corta)llegar(pl,n,false);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);et.classList.remove('v');if(vuelo===yo)vuelo=null}
    raf=requestAnimationFrame(cuadro)}
  sec.addEventListener('utdl:descarga',function(e){var pl=e.detail&&e.detail.placa;if(!pl)return;var n=++num;
    var ruta=quieto?null:(camino(pl)||camino(pl,0,15)||camino(pl,true)||camino(pl,true,15));   // si no hay pasillo: la llegada más pegada a la placa, y después esquivando solo el texto
    if(ruta)volar(pl,ruta,n);else{if(vuelo)vuelo.fin(true);requestAnimationFrame(function(){llegar(pl,n,!quieto)})}});   // después del cuadro: el componente puede volver a armar el bloque con el mismo clic
  window.__pedido={get est(){return{num:num,volando:!!vuelo}},camino:camino};
})();
