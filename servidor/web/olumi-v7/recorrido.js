/* El recorrido del pedido · el fondo de las descargas (17/12, vista previa).
   La idea de la página llevada al fondo: un plano de pasillos y calles (una grilla a la que le faltan tramos, como una planta) y, encima, los pedidos:
   el punto naranja del logo va de un lugar a otro por el camino con menos vueltas (las esquinas redondeadas, como la línea de la maqueta) y deja su
   línea pintada, que se apaga sola; el lugar al que llega se enciende y late, como los puntos del riel del día.
   Nada por debajo del texto: cerca de los títulos la red se desvanece y los pedidos no pasan. Debajo del vidrio (placas y tarjetas) la luz va más baja.
   Solo dibuja con la sección a la vista y la pestaña abierta; con «reducir movimiento», un cuadro quieto. Lienzo a la resolución de la pantalla, hasta 2×, a 30 cuadros por segundo y borrando solo lo que cambió. */
(function(){
  var sec=document.querySelector('.dl8'),cv=sec&&sec.querySelector('.recorrido');if(!cv||!cv.getContext)return;
  var H=document.documentElement,vivo=cv.cloneNode(),g=vivo.getContext('2d'),bg=cv.getContext('2d'),NAR='#FF7A1A',RES=8;cv.parentNode.insertBefore(vivo,cv.nextSibling);   // dos lienzos: la red quieta abajo, lo que se mueve arriba
  var quieto=matchMedia('(prefers-reduced-motion: reduce)').matches,W=0,A=0,dpr=1,C=0,N=[],E=[],L=[],P=[],Z=[],V=[],sd=1,vis=false,raf=0,tAnt=0,ahora=0,cuadros=0;
  var rnd=function(){return(sd=sd*16807%2147483647)/2147483647},noche=function(){return H.classList.contains('n')};
  function cajas(sel,c,texto){var o=[];[].forEach.call(sec.querySelectorAll(sel),function(e){var R=[];
    if(texto){var w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),r=document.createRange(),t;while((t=w.nextNode()))if(t.nodeValue.trim()){r.selectNodeContents(t);R=R.concat([].slice.call(r.getClientRects()))}}else R=[e.getBoundingClientRect()];   // renglón por renglón (la caja de un título es todo el ancho)
    R.forEach(function(b){if(b.width&&b.height)o.push({x0:b.left-c.left,x1:b.right-c.left,y0:b.top-c.top,y1:b.bottom-c.top})})});return o}
  function dist(x,y,B){var d=1e9;B.forEach(function(z){d=Math.min(d,Math.hypot(Math.max(z.x0-x,0,x-z.x1),Math.max(z.y0-y,0,y-z.y1)))});return d}
  // cuánto se ve la red en cada punto (0 sobre el texto, 1 lejos) y cuánto la luz de los pedidos (más baja debajo del vidrio)
  function medir(){var c=cv.getBoundingClientRect();Z=cajas('.head h2,.head .lede,.dlc-txt h3,.dlc-txt p,.utdl-aviso,.utdl-alt,.utdl-nota,.utdl-pasos summary,.utdl-link,.utdl-menu,.utdl-fila b',c,true);V=cajas('.utdl-placa,.utdl-fila,.grid2 .card',c,false);
    N.forEach(function(n){var d=dist(n.x,n.y,Z),u=Math.min(1,Math.max(0,(d-10)/(C*.85)));n.f=u*u*(3-2*u);n.ok=n.f>.6&&n.y>165&&n.y<A-130;n.v=dist(n.x,n.y,V)<1?.55:1})}
  function sembrar(){var c=cv.getBoundingClientRect();W=c.width;A=c.height;if(!W||!A)return;dpr=Math.min(2,window.devicePixelRatio||1);
    cv.width=vivo.width=Math.round(W*dpr);cv.height=vivo.height=Math.round(A*dpr);C=Math.max(58,Math.min(104,W/14));sd=17;
    var nx=Math.ceil(W/C)+1,ny=Math.ceil(A/C)+1,ox=(W-(nx-1)*C)/2,oy=(A-(ny-1)*C)/2,i,j;N=[];E=[];
    for(j=0;j<ny;j++)for(i=0;i<nx;i++)N.push({x:ox+i*C,y:oy+j*C,a:[]});
    // la planta: un árbol al azar que une todo (Kruskal) y algunos tramos más, así hay vueltas posibles y calles cortadas
    var K=[],U=N.map(function(_,k){return k}),raiz=function(k){while(U[k]!==k)k=U[k]=U[U[k]];return k};
    for(j=0;j<ny;j++)for(i=0;i<nx;i++){var k=j*nx+i;if(i<nx-1)K.push([k,k+1,rnd()]);if(j<ny-1)K.push([k,k+nx,rnd()])}
    K.sort(function(p,q){return p[2]-q[2]}).forEach(function(e){var p=raiz(e[0]),q=raiz(e[1]);if(p!==q||rnd()<.3){if(p!==q)U[p]=q;E.push(e);N[e[0]].a.push(e[1]);N[e[1]].a.push(e[0])}});
    medir();lugares();P=[];for(i=0;i<(W<700?2:W<1100?3:5);i++)P.push({at:L.length?L[(i*3)%L.length]:null,pts:null,s:0,espera:.35+i*1.4,hu:[]});ahora=0;pintarBase()}
  // los lugares (recepción, el técnico, el depósito, el cliente…): nodos lejos del texto y entre sí, en la parte conectada más grande
  function lugares(){var vistos={},mejor=[];N.forEach(function(n,k){if(!n.ok||vistos[k])return;var q=[k],comp=[];vistos[k]=1;
      while(q.length){var x=q.pop();comp.push(x);N[x].a.forEach(function(y){if(N[y].ok&&!vistos[y]){vistos[y]=1;q.push(y)}})}if(comp.length>mejor.length)mejor=comp});
    var cand=mejor.filter(function(k){return N[k].a.length>1}),quiero=W<700?5:9,min=C*2.4;L=[];
    for(var t=0;t<300&&L.length<quiero&&cand.length;t++){var k=cand[Math.floor(rnd()*cand.length)];if(L.every(function(o){return o.k!==k&&Math.hypot(N[o.k].x-N[k].x,N[o.k].y-N[k].y)>=min}))L.push({k:k,t:-99})}}
  // el camino con menos vueltas (Dijkstra con el rumbo: cada vuelta cuesta casi un tramo; debajo del vidrio, más del doble: se prefiere lo que se ve)
  function ruta(a,b){var M=N.length*4,D=new Float64Array(M).fill(1e9),Pr=new Int32Array(M).fill(-1),hecho=new Uint8Array(M),dir=function(p,q){var dx=N[q].x-N[p].x,dy=N[q].y-N[p].y;return Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3)};
    for(var r=0;r<4;r++)D[a*4+r]=0;
    for(;;){var u=-1,m=1e9;for(var s=0;s<M;s++)if(!hecho[s]&&D[s]<m){m=D[s];u=s}if(u<0)return null;hecho[u]=1;var n=u>>2;
      if(n===b){var o=[],x=u;while(x>=0){o.push(x>>2);x=Pr[x]}o.reverse();return o.filter(function(v,i){return i===0||v!==o[i-1]})}
      N[n].a.forEach(function(y){if(!N[y].ok&&y!==b)return;var d=dir(n,y),c=m+(N[y].v<1?2.2:1)+(n!==a&&d!==(u&3)?.85:0)+rnd()*.25,s2=y*4+d;if(c<D[s2]){D[s2]=c;Pr[s2]=u}})}}
  // la ruta en puntos cada 3 px, con las esquinas redondeadas
  function trazo(ids){var Q=ids.map(function(k){return N[k]}),o=[],rr=C*.3,cur=Q[0];
    var linea=function(p,q){var n=Math.max(1,Math.round(Math.hypot(q.x-p.x,q.y-p.y)/3));for(var i=0;i<n;i++)o.push({x:p.x+(q.x-p.x)*i/n,y:p.y+(q.y-p.y)*i/n})};
    for(var k=1;k<Q.length-1;k++){var p=Q[k-1],q=Q[k],s=Q[k+1],d1x=Math.sign(q.x-p.x),d1y=Math.sign(q.y-p.y),d2x=Math.sign(s.x-q.x),d2y=Math.sign(s.y-q.y);if(d1x===d2x&&d1y===d2y)continue;
      var a={x:q.x-d1x*rr,y:q.y-d1y*rr},b={x:q.x+d2x*rr,y:q.y+d2y*rr},n=Math.round(rr*1.57/3);linea(cur,a);
      for(var i=0;i<n;i++){var t=i/n,w=1-t;o.push({x:w*w*a.x+2*w*t*q.x+t*t*b.x,y:w*w*a.y+2*w*t*q.y+t*t*b.y})}cur=b}
    linea(cur,Q[Q.length-1]);o.push({x:Q[Q.length-1].x,y:Q[Q.length-1].y});o.forEach(function(p){p.v=dist(p.x,p.y,V)<1?.55:1});return o}
  function viaje(p){var ya=P.map(function(o){return o.dest}),op=L.filter(function(o){return o!==p.at&&ya.indexOf(o)<0});
    for(var t=0;t<6&&op.length;t++){var d=op.splice(Math.floor(rnd()*op.length),1)[0],r=ruta(p.at.k,d.k);if(r&&r.length>2){p.dest=d;p.pts=trazo(r);p.s=0;return}}p.espera=1}
  function paso(dt){ahora+=dt;var vel=Math.max(78,Math.min(132,W/11))/3;
    P.forEach(function(p){if(!p.at)return;if(!p.pts){if((p.espera-=dt)<=0)viaje(p);return}
      var s1=Math.min(p.pts.length-1,p.s+vel*dt);for(var i=Math.floor(p.s)+1;i<=Math.floor(s1);i++)p.hu.push({x:p.pts[i].x,y:p.pts[i].y,v:p.pts[i].v,t:ahora});p.s=s1;
      if(s1>=p.pts.length-1){p.at=p.dest;p.dest=null;p.pts=null;p.at.t=ahora;p.espera=.8+rnd()*.9}
      while(p.hu.length&&ahora-p.hu[0].t>RES)p.hu.shift()})}
  function pintarBase(){var n=noche(),cs=getComputedStyle(H);bg.setTransform(dpr,0,0,dpr,0,0);bg.clearRect(0,0,W,A);bg.lineWidth=1;
    E.forEach(function(e){var a=N[e[0]],b=N[e[1]],f=Math.min(a.f,b.f)*Math.min(a.v,b.v);if(f<.02)return;bg.strokeStyle=n?'rgba(255,255,255,'+(.1*f).toFixed(3)+')':'rgba(17,18,21,'+(.1*f).toFixed(3)+')';bg.beginPath();bg.moveTo(a.x,a.y);bg.lineTo(b.x,b.y);bg.stroke()});
    N.forEach(function(p){if(p.a.length<3||p.f<.05)return;bg.fillStyle=n?'rgba(255,255,255,'+(.3*p.f).toFixed(3)+')':'rgba(17,18,21,'+(.3*p.f).toFixed(3)+')';bg.beginPath();bg.arc(p.x,p.y,1.4,0,7);bg.fill()});
    var fondo=cs.getPropertyValue('--bg').trim()||(n?'#030304':'#E3E6EA');bg.lineWidth=1.5;
    L.forEach(function(o){var p=N[o.k];bg.fillStyle=fondo;bg.strokeStyle=n?'rgba(235,235,245,.42)':'rgba(17,18,21,.38)';bg.beginPath();bg.arc(p.x,p.y,4.5,0,7);bg.fill();bg.stroke()});todo=true}
  // lo que cambia en este cuadro: una caja por pedido (su línea, mientras se ve, y su luz) y una por lugar encendido. Se borra y se dibuja solo ahí
  // (lo de afuera no se toca, así el vidrio de encima no se vuelve a desenfocar entero en cada cuadro)
  function cajasVivas(){var R=[];P.forEach(function(p){if(!p.at)return;var q=p.pts?p.pts[Math.floor(p.s)]:N[p.at.k],b={x0:q.x-24,y0:q.y-24,x1:q.x+24,y1:q.y+24};
      p.hu.forEach(function(h){b.x0=Math.min(b.x0,h.x-6);b.x1=Math.max(b.x1,h.x+6);b.y0=Math.min(b.y0,h.y-6);b.y1=Math.max(b.y1,h.y+6)});R.push(b)});
    L.forEach(function(o){if(ahora-o.t<=7.05){var q=N[o.k];R.push({x0:q.x-23,y0:q.y-23,x1:q.x+23,y1:q.y+23})}});return R}
  var antes=[],todo=true;
  function dibujar(){var n=noche(),R=cajasVivas(),B=todo?[{x0:0,y0:0,x1:W,y1:A}]:antes.concat(R);todo=false;antes=R;g.setTransform(dpr,0,0,dpr,0,0);
    B.forEach(function(b){g.clearRect(Math.floor(b.x0),Math.floor(b.y0),Math.ceil(b.x1-b.x0)+1,Math.ceil(b.y1-b.y0)+1)});
    g.save();g.beginPath();B.forEach(function(b){g.rect(Math.floor(b.x0),Math.floor(b.y0),Math.ceil(b.x1-b.x0)+1,Math.ceil(b.y1-b.y0)+1)});g.clip();
    g.lineCap='butt';g.lineJoin='round';   // tramos de a 5 puntos que no se pisan (si se pisan, la línea sale en cuentas)
    // la línea pintada: brilla al pasar el pedido y queda un rastro tenue que se apaga en unos segundos
    P.forEach(function(p){var h=p.hu;for(var pasada=0;pasada<2;pasada++)for(var i=1;i<h.length;i+=5){var j=Math.min(h.length-1,i+4),age=ahora-h[i].t,br=Math.pow(Math.max(0,1-age/3.2),1.5),al;
      if(pasada===0){if(br<=0)continue;al=br*(n?.22:.16);g.lineWidth=7}else{al=Math.max(br,.26*(1-age/RES));g.lineWidth=2}
      al*=h[i].v;if(al<=.01)continue;g.globalAlpha=al;g.strokeStyle=NAR;g.beginPath();g.moveTo(h[i-1].x,h[i-1].y);for(var k=i;k<=j;k++)g.lineTo(h[k].x,h[k].y);g.stroke()}});
    // los lugares a los que llegó un pedido: se llenan de naranja y laten una vez
    L.forEach(function(o){var p=N[o.k],u=ahora-o.t;if(u>7)return;g.globalAlpha=1-u/7;g.fillStyle=NAR;g.beginPath();g.arc(p.x,p.y,4.6,0,7);g.fill();
      if(u<1.4){var e=1-Math.pow(1-u/1.4,3);g.globalAlpha=(1-e)*.75;g.strokeStyle=NAR;g.lineWidth=1.5;g.beginPath();g.arc(p.x,p.y,4.6+16*e,0,7);g.stroke()}});
    // el pedido: el punto del logo, con su luz
    P.forEach(function(p){if(!p.at)return;var q=p.pts?p.pts[Math.floor(p.s)]:N[p.at.k],v=q.v||1,r=g.createRadialGradient(q.x,q.y,0,q.x,q.y,22);
      r.addColorStop(0,'rgba(255,122,26,'+(n?.42:.3)+')');r.addColorStop(1,'rgba(255,122,26,0)');g.globalAlpha=v;g.fillStyle=r;g.beginPath();g.arc(q.x,q.y,22,0,7);g.fill();
      g.globalAlpha=v;g.fillStyle=NAR;g.strokeStyle='#fff';g.lineWidth=1.6;g.beginPath();g.arc(q.x,q.y,4.6,0,7);g.fill();g.stroke()});
    g.restore();cuadros++}
  // 30 cuadros por segundo alcanzan (el pedido anda despacio) y gastan la mitad
  var tUlt=0;function cuadro(t){raf=0;if(!vis||document.hidden)return;raf=requestAnimationFrame(cuadro);if(tAnt&&t-tUlt<31)return;tUlt=t;var dt=tAnt?Math.min(.1,(t-tAnt)/1000):0;tAnt=t;paso(dt);dibujar()}
  function andar(){if(quieto){todo=true;dibujar();return}if(vis&&!document.hidden&&!raf){tAnt=0;raf=requestAnimationFrame(cuadro)}}
  // con «reducir movimiento»: el mismo recorrido, adelantado unos segundos y quieto
  function quieta(){if(!quieto)return;for(var i=0;i<150;i++)paso(1/30);dibujar()}
  var rT=0,ant='';function re(){clearTimeout(rT);rT=setTimeout(function(){var c=cv.getBoundingClientRect(),k=Math.round(c.width)+'x'+Math.round(c.height/40);
    if(k!==ant){ant=k;sembrar();quieta()}else{medir();pintarBase();if(quieto)dibujar()}andar()},160)}
  if('ResizeObserver' in window)new ResizeObserver(re).observe(sec);else addEventListener('resize',re);
  if('IntersectionObserver' in window)new IntersectionObserver(function(e){vis=e[0].isIntersecting;andar()},{rootMargin:'160px 0px'}).observe(sec);else vis=true;
  document.addEventListener('visibilitychange',andar);
  new MutationObserver(function(){pintarBase();if(quieto||!raf)dibujar()}).observe(H,{attributes:true,attributeFilter:['class']});
  // lo que aterriza (data-a) se corre unos px al entrar: cuando termina, se vuelve a medir dónde está el texto
  [].forEach.call(sec.querySelectorAll('[data-a]'),function(el){new MutationObserver(function(){setTimeout(re,900)}).observe(el,{attributes:true,attributeFilter:['class']})});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(re);
  re();window.__recorrido={get est(){return{W:W,A:A,nodos:N.length,tramos:E.length,lugares:L.length,pedidos:P.length,andando:P.filter(function(p){return!!p.pts}).length,vis:vis,raf:!!raf,cuadros:cuadros,quieto:quieto}}};
})();
