/* Inicio versión D (18/12, vista previa) · la mezcla de A, B y C. Christian 18/12 15:36: «Mezcla sí y vemos qué sale».
   Un pedido cuenta su historia: el punto naranja de la «o» de la marca (C) nace con un WhatsApp, viaja por el plano de calles (B, muy tenue) hasta la recepción,
   la oficina se enciende sala por sala (C), sale por la puerta a la camioneta y a la calle, y vuelve por el plano a la «o», firmado. La pila de placas de vidrio (A)
   avanza con el viaje (WhatsApp → Lo toma Diego → En camino → Firmado) y el contador sube. Un ciclo cada ~27 s, con pausas.
   En el teléfono y la tablet de pie no hay plano: el punto sube a la maqueta y una sola placa con su riel (A) cuenta el pedido.
   La maqueta no se toca: el plano y el recorrido se ven con la misma cámara (la del motor o, sin maqueta, la de la foto de la portada).
   Dibuja a 30 cuadros por segundo solo mientras pasa algo, con el inicio a la vista y la pestaña abierta; con «reducir movimiento», todo quieto. */
(function(){
  var D=document,H=D.documentElement,cine=D.getElementById('cine'),hero=cine&&cine.querySelector('.ch.hc'),capa=D.getElementById('hcCapa');if(!hero||!capa)return;
  var cv=capa.querySelector('canvas'),g=cv.getContext('2d'),marca=hero.querySelector('.hc-marca'),pto=marca.querySelector('.pto'),wa=D.getElementById('hdWa'),reloj=D.getElementById('hcHora'),
    f=D.getElementById('ofi'),bg=cine.querySelector('.bg'),red=D.getElementById('hdRed'),gR=red&&red.getContext('2d'),pila=D.getElementById('pila');
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,NAR='#FF7A1A',noche=function(){return H.classList.contains('n')},ancha=function(){return innerWidth>860};
  var lisa=function(u){u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)},ease=function(u){u=Math.max(0,Math.min(1,u));return(1-Math.cos(Math.PI*u))/2};   // arranca y frena suave, sin apurarse en el medio (ritmo tranquilo)
  // ---- la hora de Montevideo, como el reloj de Ondi (de C) ----
  var fmt=null,vis=true;try{fmt=new Intl.DateTimeFormat('es-UY',reduce?{timeZone:'America/Montevideo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}:{timeZone:'America/Montevideo',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})}catch(e){}
  function hora(){if(!fmt)return;var t=fmt.format(new Date());if(reloj.textContent!==t)reloj.textContent=t}
  hora();setInterval(function(){if(!D.hidden&&vis)hora()},1000);

  // ---- la cámara (de B): la misma cuenta que el motor (lente de 38°, mira a tx,ty,tz desde d con giro e inclinación); sin maqueta, la toma de la foto ----
  var T38=Math.tan(38*Math.PI/360),K={},camKey='',camVer=0,M=null,fuente='';
  function ponCam(C,bx,by,bw,bh,rw,rh){var cp=Math.cos(C.pitch),ty=C.ty||0,px=C.tx+C.d*cp*Math.sin(C.yaw),py=ty+C.d*Math.sin(C.pitch),pz=C.tz+C.d*cp*Math.cos(C.yaw);
    var fx=C.tx-px,fy=ty-py,fz=C.tz-pz,l=Math.hypot(fx,fy,fz);fx/=l;fy/=l;fz/=l;var rx=-fz,rz=fx,lr=Math.hypot(rx,rz)||1;rx/=lr;rz/=lr;var s=Math.max(bw/rw,bh/rh);
    K={px:px,py:py,pz:pz,fx:fx,fy:fy,fz:fz,rx:rx,rz:rz,ux:-rz*fy,uy:rz*fx-rx*fz,uz:rx*fy,k:rh/2/T38*s,cx:bx+bw/2,cy:by+bh/2}}
  function pro(x,z,y){var vx=x-K.px,vy=(y||0)-K.py,vz=z-K.pz,zc=vx*K.fx+vy*K.fy+vz*K.fz;if(zc<1)return null;return{x:K.cx+K.k*(vx*K.rx+vz*K.rz)/zc,y:K.cy-K.k*(vx*K.ux+vy*K.uy+vz*K.uz)/zc}}
  // la de la foto: la toma de la portada de v7.js (TOMA[0], corrida como en correr()) en el tamaño en que se sacó la foto (prueba/fotos.js); si cambia esa toma, se cambia acá
  function tomaFoto(){var c=[13,13,.22,.95,66,.2],rw,rh;
    if(ancha()){rw=1440;rh=900;var sh=-c[5]*2*c[4]*.3443*rw/rh;c[0]+=Math.cos(c[2])*sh;c[1]-=Math.sin(c[2])*sh}
    else{rw=390;rh=Math.max(844*.44,210);c[4]=56;var sv=.12*2*.3443*c[4]/Math.sin(c[3]);c[0]-=Math.sin(c[2])*sv;c[1]-=Math.cos(c[2])*sv}
    return{C:{tx:c[0],tz:c[1],yaw:c[2],pitch:c[3],d:c[4]},rw:rw,rh:rh}}
  function hay3d(){return !!M&&cine.classList.contains('ready')}
  function camara(){var src=hay3d()?'3d':cine.classList.contains('sin3d')?'foto':'';fuente=src;if(!src){camKey='';return false}
    var bx=f.offsetLeft,by=f.offsetTop,bw=f.clientWidth||bg.offsetWidth,bh=f.clientHeight||bg.offsetHeight,C,rw=bw,rh=bh,t;
    if(src==='3d')C=M.C;else{t=tomaFoto();C=t.C;rw=t.rw;rh=t.rh}
    var key=src+[C.tx,C.tz,C.ty||0,C.yaw,C.pitch,C.d,bx,by,bw,bh].map(function(v){return(+v).toFixed(3)}).join();if(key===camKey)return false;
    camKey=key;camVer++;ponCam(C,bx,by,bw,bh,rw,rh);if(N.length)proyectarRed();return true}
  // la maqueta: se espera a que v7.js la tenga; desde ahí, cada vez que el motor dibuja (el puntero mueve un poco la cámara) el plano se vuelve a ver con ella
  var tk=setInterval(function(){var mq=null;try{mq=f.contentWindow.__maqueta}catch(e){}if(mq&&mq.motor&&mq.motor.C){clearInterval(tk);M=mq.motor;
    try{M.despues.push(function(){if(!fase&&N.length&&+red.style.opacity>0)try{if(camara())pintarRed()}catch(e){}})}catch(e){}}},400);

  // ---- el plano de calles (de B): una grilla cada 7,5 m alineada con la calle de la escena, a la que le faltan tramos; tenue, se apaga cerca del texto y se funde
  //      con el piso de la maqueta (alrededor de la oficina el plano vela la escena y se abre en un hueco suave). Solo en la compu y la tablet acostada ----
  var yNav=0,G=7.5,LOTE=[-2.5,28.5,-2.5,29.8],HUECO=[-3.5,31,-4,40],REC=[3.4,12.7],N=[],E=[],Z=[],sd=1,RW=0,RA=0,rdpr=1;
  var rnd=function(){return(sd=sd*16807%2147483647)/2147483647};
  function fuera(x,z,R){return Math.hypot(Math.max(R[0]-x,0,x-R[1]),Math.max(R[2]-z,0,z-R[3]))}
  // dónde está el texto (y lo que va encima), en píxeles de la ventana de la maqueta: renglón por renglón (la caja de un título es todo el ancho)
  // (de cada renglón, solo la tinta: la caja de un renglón trae el aire de arriba y de abajo de la letra; la de la marca, mucho)
  function cajas(){var o=[],b=bg.getBoundingClientRect(),pon=function(r,p,ar,ab){if(r.width>1&&r.height>1)o.push({x0:r.left-b.left-p,x1:r.right-b.left+p,y0:r.top-b.top-p+r.height*(ar||0),y1:r.bottom-b.top+p-r.height*(ab||0)})};
    [].forEach.call(hero.querySelectorAll('.hc-l,.kick,h1 .ln,.lede'),function(e){var rg=D.createRange(),m=e.classList.contains('hc-l');rg.selectNodeContents(e);[].forEach.call(rg.getClientRects(),function(r){pon(r,0,m?.19:.12,m?.2:.08)})});
    [].forEach.call(hero.querySelectorAll('.hc-o,.cta .btn,.pila,.baja'),function(e){pon(e.getBoundingClientRect(),0)});
    [].forEach.call(D.querySelectorAll('.hc-reloj,p.vprev'),function(e){pon(e.getBoundingClientRect(),0)});var t=D.querySelector('#top .wrap');yNav=t?t.getBoundingClientRect().bottom-b.top:0;return o}
  function dist(x,y,B){var d=1e9;for(var i=0;i<B.length;i++){var z=B[i];d=Math.min(d,Math.hypot(Math.max(z.x0-x,0,x-z.x1),Math.max(z.y0-y,0,y-z.y1)))}return d}
  function sembrar(){N=[];E=[];if(!gR||!ancha())return;var r=bg.getBoundingClientRect();RW=r.width;RA=Math.min(r.height,innerHeight);if(!RW||!RA)return;rdpr=Math.min(2,devicePixelRatio||1);
    red.width=Math.round(RW*rdpr);red.height=Math.round(RA*rdpr);sd=17;var t=tomaFoto(),id={},i,j,m=220;ponCam(t.C,f.offsetLeft,f.offsetTop,f.clientWidth||RW,f.clientHeight||RA,t.rw,t.rh);camKey='';
    for(j=-34;j<=17;j++)for(i=-34;i<=34;i++){var x=-5+G*i,z=34.5+G*j;if(x>LOTE[0]&&x<LOTE[1]&&z>LOTE[2]&&z<LOTE[3])continue;var q=pro(x,z);
      if(!q||q.x<-m||q.x>RW+m||q.y<-m||q.y>RA+m)continue;id[i+','+j]=N.length;N.push({x:x,z:z,i:i,j:j,a:[],av:j===0||j===-5||i===0||i===5})}   // avenidas: la calle de la escena, la de atrás (entera: por ahí sube el pedido) y la vuelta a la manzana
    var Kr=[],U=N.map(function(_,k){return k}),raiz=function(k){while(U[k]!==k)k=U[k]=U[U[k]];return k};
    N.forEach(function(n,k){var a=id[(n.i+1)+','+n.j],b=id[n.i+','+(n.j+1)];if(a!==undefined)Kr.push([k,a,rnd(),n.j===0||n.j===-5]);if(b!==undefined)Kr.push([k,b,rnd(),(n.i===0||n.i===5)&&n.j>=-5&&n.j<0])});
    Kr.sort(function(p,q){return(q[3]-p[3])||(p[2]-q[2])}).forEach(function(e){var p=raiz(e[0]),q=raiz(e[1]);if(p!==q||e[3]||rnd()<.5){if(p!==q)U[p]=q;E.push(e);N[e[0]].a.push(e[1]);N[e[1]].a.push(e[0])}});
    Z=cajas()}
  function proyectarRed(){N.forEach(function(n){var q=pro(n.x,n.z);n.sx=q?q.x:-1e4;n.sy=q?q.y:-1e4;var d=dist(n.sx,n.sy,Z);   // detrás de la letra la línea sigue, más tenue (la letra la tapa); el pedido no pasa por encima del texto
    n.f=(.36+.64*lisa((d-6)/56))*lisa(fuera(n.x,n.z,HUECO)/5);n.ok=d>12&&n.sx>-30&&n.sx<RW+30&&n.sy>yNav+4&&n.sy<RA+30})}
  function poligono(e){var o=[],k,a;if(e<.01)return[[HUECO[0],HUECO[2]],[HUECO[1],HUECO[2]],[HUECO[1],HUECO[3]],[HUECO[0],HUECO[3]]].map(function(p){return pro(p[0],p[1])});
    [[HUECO[1],HUECO[2],-Math.PI/2],[HUECO[1],HUECO[3],0],[HUECO[0],HUECO[3],Math.PI/2],[HUECO[0],HUECO[2],Math.PI]].forEach(function(c){for(k=0;k<=8;k++){a=c[2]+k/8*Math.PI/2;o.push(pro(c[0]+Math.cos(a)*e,c[1]+Math.sin(a)*e))}});return o}
  function pintarRed(){if(!N.length)return;var n=noche(),fondo=getComputedStyle(H).getPropertyValue('--bg').trim()||(n?'#111215':'#E3E6EA'),tinta=n?'255,255,255':'17,18,21',KK=24,EE=6,prev=1,k;
    gR.setTransform(rdpr,0,0,rdpr,0,0);gR.clearRect(0,0,RW,RA);
    // el velo: alrededor de la oficina la escena se aquieta (el galpón y el monte) y el plano se abre en un hueco suave donde está la maqueta
    gR.globalAlpha=n?.9:.88;gR.fillStyle=fondo;gR.fillRect(0,0,RW,RA);gR.globalAlpha=1;gR.globalCompositeOperation='destination-out';
    for(k=0;k<=KK;k++){var e=EE*(1-k/KK),obj=k===KK?0:lisa((e-EE/KK/2)/EE),a=prev>0?1-obj/prev:0;prev=obj;var p=poligono(e);if(p.some(function(q){return!q})||a<=0)continue;
      gR.globalAlpha=Math.min(1,a);gR.fillStyle='#000';gR.beginPath();p.forEach(function(q,i){i?gR.lineTo(q.x,q.y):gR.moveTo(q.x,q.y)});gR.closePath();gR.fill()}
    gR.globalAlpha=1;gR.globalCompositeOperation='source-over';gR.lineWidth=1;
    E.forEach(function(e){var a=N[e[0]],b=N[e[1]],v=Math.min(a.f,b.f)*(a.av&&b.av?1.35:1);if(v<.02)return;gR.strokeStyle='rgba('+tinta+','+((n?.15:.13)*v).toFixed(3)+')';gR.beginPath();gR.moveTo(a.sx,a.sy);gR.lineTo(b.sx,b.sy);gR.stroke()});
    N.forEach(function(p){if(p.a.length<3||p.f<.05)return;gR.fillStyle='rgba('+tinta+','+((n?.22:.2)*p.f).toFixed(3)+')';gR.beginPath();gR.arc(p.sx,p.sy,1.3,0,7);gR.fill()})}
  // el camino con menos vueltas sobre el plano (Dijkstra con el rumbo, como recorrido.js), solo por donde no hay texto
  function ruta(a,b){var M4=N.length*4,Dd=new Float64Array(M4).fill(1e9),Pr=new Int32Array(M4).fill(-1),hecho=new Uint8Array(M4),r,s;
    var dir=function(p,q){var dx=N[q].i-N[p].i,dz=N[q].j-N[p].j;return dx?(dx>0?0:2):(dz>0?1:3)};for(r=0;r<4;r++)Dd[a*4+r]=0;
    for(;;){var u=-1,mi=1e9;for(s=0;s<M4;s++)if(!hecho[s]&&Dd[s]<mi){mi=Dd[s];u=s}if(u<0)return null;hecho[u]=1;var n=u>>2;
      if(n===b){var o=[],x=u;while(x>=0){o.push(x>>2);x=Pr[x]}o.reverse();return o.filter(function(v,i){return i===0||v!==o[i-1]})}
      N[n].a.forEach(function(y){if(!N[y].ok&&y!==b)return;var d=dir(n,y),c=mi+1+(n!==a&&d!==(u&3)?.85:0),s2=y*4+d;if(c<Dd[s2]){Dd[s2]=c;Pr[s2]=u}})}}
  function nodo(i,j){for(var k=0;k<N.length;k++)if(N[k].i===i&&N[k].j===j)return k;return -1}

  // ---- el recorrido en la pantalla (de C): una grilla de 12 px donde el texto, los botones, la pila y la barra son paredes; Dijkstra con costo por vuelta ----
  var W=0,A=0,dpr=1,GR=12;
  function tam(){var r=cv.getBoundingClientRect();W=r.width;A=r.height;dpr=Math.min(2,devicePixelRatio||1);var w=Math.round(W*dpr),h=Math.round(A*dpr);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}}
  function paredes(){var c=cv.getBoundingClientRect(),o=[],add=function(r,p){if(r.width>1&&r.height>1&&r.bottom>c.top&&r.top<c.bottom)o.push([r.left-c.left-p,r.top-c.top-p,r.right-c.left+p,r.bottom-c.top+p])};
    [].forEach.call(hero.querySelectorAll('.hc-l,.kick,h1 .ln,.lede'),function(e){var rg=D.createRange();rg.selectNodeContents(e);[].forEach.call(rg.getClientRects(),function(r){add(r,16)})});
    [].forEach.call(hero.querySelectorAll('.hc-o,.cta .btn,.pila,.baja'),function(e){add(e.getBoundingClientRect(),16)});
    [].forEach.call(D.querySelectorAll('#top .wrap,.hc-reloj,p.vprev,.ver3d,#hdWa'),function(e){add(e.getBoundingClientRect(),14)});   // la placa del teléfono no: el pedido pasa por debajo
    o.push([-99,-99,W+99,8],[-99,A-10,W+99,A+99],[-99,-99,8,A+99],[W-8,-99,W+99,A+99]);return o}
  function rutear(S,T,ob){var ox=S[0]%GR,oy=S[1]%GR,cw=Math.ceil((W-ox)/GR)+1,ch=Math.ceil((A-oy)/GR)+1,n=cw*ch,bl=new Uint8Array(n),i,j;
    ob.forEach(function(b){var i0=Math.max(0,Math.ceil((b[0]-ox)/GR)),i1=Math.min(cw-1,Math.floor((b[2]-ox)/GR)),j0=Math.max(0,Math.ceil((b[1]-oy)/GR)),j1=Math.min(ch-1,Math.floor((b[3]-oy)/GR));for(j=j0;j<=j1;j++)for(i=i0;i<=i1;i++)bl[j*cw+i]=1});
    var cel=function(p){return Math.max(0,Math.min(ch-1,Math.round((p[1]-oy)/GR)))*cw+Math.max(0,Math.min(cw-1,Math.round((p[0]-ox)/GR)))},s=cel(S),t=cel(T);bl[s]=0;bl[t]=0;
    var DX=[1,0,-1,0],DY=[0,1,0,-1],cost=new Float32Array(n*4).fill(1e9),pr=new Int32Array(n*4).fill(-1),hp=[],hc=[];
    function sube(k,c){var q=hp.length;hp.push(k);hc.push(c);while(q){var p=(q-1)>>1;if(hc[p]<=hc[q])break;var a=hp[p];hp[p]=hp[q];hp[q]=a;a=hc[p];hc[p]=hc[q];hc[q]=a;q=p}}
    function saca(){var k=hp[0],l=hp.pop(),lc=hc.pop();if(hp.length){hp[0]=l;hc[0]=lc;var q=0;for(;;){var a=2*q+1,b=a+1,m=q;if(a<hp.length&&hc[a]<hc[m])m=a;if(b<hp.length&&hc[b]<hc[m])m=b;if(m===q)break;var x=hp[m];hp[m]=hp[q];hp[q]=x;x=hc[m];hc[m]=hc[q];hc[q]=x;q=m}}return k}
    cost[s*4+3]=0;sube(s*4+3,0);var fin=-1;
    while(hp.length){var c0=hc[0],k=saca();if(c0>cost[k])continue;var u=k>>2,d=k&3;if(u===t){fin=k;break}var ux=u%cw,uy=(u-ux)/cw;
      for(var e=0;e<4;e++){if(e===((d+2)&3))continue;var vx=ux+DX[e],vy=uy+DY[e];if(vx<0||vy<0||vx>=cw||vy>=ch)continue;var v=vy*cw+vx;if(bl[v])continue;var nc=c0+1+(e!==d?14:0),kk=v*4+e;if(nc<cost[kk]){cost[kk]=nc;pr[kk]=k;sube(kk,nc)}}}
    if(fin<0)return null;var L=[];for(k=fin;k>=0;k=pr[k])L.push(k);L.reverse();
    var P=[S.slice()];for(i=1;i<L.length-1;i++)if((L[i]&3)!==(L[i+1]&3)){var c=L[i]>>2;P.push([ox+(c%cw)*GR,oy+Math.floor(c/cw)*GR])}P.push(T.slice());
    if(P.length>2){var q=P[P.length-2],r=P[P.length-3];if(Math.abs(q[0]-r[0])<.5){q[1]=T[1]}else{q[0]=T[0]}}else if(P.length===2&&Math.abs(P[0][0]-T[0])>.5&&Math.abs(P[0][1]-T[1])>.5)P.splice(1,0,[P[0][0],T[1]]);
    return P}
  function largo(P){var l=0;for(var i=1;i<P.length;i++)l+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return l}

  // ---- un tramo del viaje: puntos de control en la pantalla (s) o en metros de la escena (w, se ven con la cámara de ahora); muestras cada ~3 px con las esquinas
  //      redondeadas. La cantidad de muestras se fija al empezar: si la cámara se mueve un poco (el puntero), la estela sigue pegada a su lugar ----
  function off(){var b=bg.getBoundingClientRect(),c=cv.getBoundingClientRect();return[b.left-c.left,b.top-c.top]}
  function aCapa(p,o){if(p.s)return p.s;var q=pro(p.w[0],p.w[1],p.w[2]||0);return q?[q.x+o[0],q.y+o[1]]:[-1e4,-1e4]}
  function tramo(ctrl){var c={ctrl:ctrl,cnt:[],P:[],L:0,ver:-1};resolver(c,off());c.tp=new Float32Array(c.P.length).fill(-1);return c}
  function resolver(c,o){if(c.ver===camVer&&c.o0===o[0]+','+o[1])return;c.ver=camVer;c.o0=o[0]+','+o[1];var Q=c.ctrl.map(function(p){return aCapa(p,o)}),out=[],nuevo=!c.cnt.length,ix=0,cur=Q[0],j;
    var cuenta=function(v){if(nuevo){c.cnt.push(v);return v}return c.cnt[ix++]};
    var linea=function(p,q){var m=cuenta(Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/3)));for(var i=0;i<m;i++)out.push([p[0]+(q[0]-p[0])*i/m,p[1]+(q[1]-p[1])*i/m])};
    for(j=1;j<Q.length-1;j++){var p=Q[j-1],q=Q[j],s=Q[j+1],l1=Math.max(1e-3,Math.hypot(q[0]-p[0],q[1]-p[1])),l2=Math.max(1e-3,Math.hypot(s[0]-q[0],s[1]-q[1])),rr=Math.min(c.ctrl[j].r||14,l1/2,l2/2),
      a=[q[0]-(q[0]-p[0])/l1*rr,q[1]-(q[1]-p[1])/l1*rr],b=[q[0]+(s[0]-q[0])/l2*rr,q[1]+(s[1]-q[1])/l2*rr];linea(cur,a);
      var m=cuenta(Math.max(2,Math.round(rr*1.57/3)));for(var i=0;i<m;i++){var t=i/m,w=1-t;out.push([w*w*a[0]+2*w*t*q[0]+t*t*b[0],w*w*a[1]+2*w*t*q[1]+t*t*b[1]])}cur=b}
    linea(cur,Q[Q.length-1]);out.push(Q[Q.length-1].slice());var L=0;out[0][2]=0;for(j=1;j<out.length;j++){L+=Math.hypot(out[j][0]-out[j-1][0],out[j][1]-out[j-1][1]);out[j][2]=L}c.P=out;c.L=L}
  function enTramo(c,s){var L=c.P,a=0,b=L.length-1;if(s<=0)return L[0];if(s>=L[b][2])return L[b];while(b-a>1){var m=(a+b)>>1;if(L[m][2]<=s)a=m;else b=m}var t=(s-L[a][2])/Math.max(1e-6,L[b][2]-L[a][2]);return[L[a][0]+(L[b][0]-L[a][0])*t,L[a][1]+(L[b][1]-L[a][1])*t]}
  function marcar(c,s0,s1){var lo=Math.min(s0,s1),hi=Math.max(s0,s1);for(var i=0;i<c.P.length;i++)if(c.tp[i]<0&&c.P[i][2]>=lo&&c.P[i][2]<=hi)c.tp[i]=ahora}
  var sc=function(p,r){return{s:p,r:r||26}},wd=function(x,z,y,r){return{w:[x,z,y||0],r:r||12}};

  // ---- la oficina, en metros (de C): las salas en el orden en que se encienden desde la recepción, el borde del edificio (desde la puerta) y el centro del brillo ----
  var SAL=[[0,10,6,18,0],[6,10,11.5,18,.2],[0,8.5,26,10,.3],[11.5,10,18,18,.42],[0,0,9,8.5,.5],[18,10,26,18,.62],[9,0,13.5,8.5,.7],[13.5,0,19.5,8.5,.84],[19.5,0,26,8.5,.98]];
  var PER=[[3.5,18],[0,18],[0,0],[26,0],[26,18],[3.5,18]],BORDE=[[1,0],[2,1,0],[3,4,0],[4,0]];
  // la entrada desde el plano: del oeste por el pasillo a la recepción (el camino del pedido de la historia al revés, PIE en v7.js)
  var PAS=[[-5,9.25],[1.7,9.25],[1.7,10.6],[2,12.2],REC];
  // la salida: por la puerta (bajo el alero) a la camioneta de Diego (la Fiorino), y la camioneta por la entrada de vehículos a la calle (VAN en v7.js)
  var SALE=[REC,[3.5,15.6],[3.5,19.05],[8.7,19.05],[8.7,21.6]],VAN=[[8.7,21.6],[8.7,25.85],[.2,25.85],[.2,34.5]],FIO=[8.7,21.6];

  // ---- la pila de placas (de A): la activa brilla; las de antes quedan hechas. En el teléfono, una sola placa con su riel ----
  var P=[].slice.call(pila.querySelectorAll('.pa-p')),cu=pila.querySelector('.pa-cuenta'),nB=D.getElementById('paN'),bar=D.getElementById('paB'),Nv=24,TOT=38,k=3,firmado=1,pm=null;
  function otra(e,c){e.classList.remove(c);requestAnimationFrame(function(){requestAnimationFrame(function(){e.classList.add(c)})})}   // vuelve a correr la animación sin forzar el armado de la página
  function pon(n,llega,fir){k=n;firmado=fir?1:0;P.forEach(function(p,i){p.classList.toggle('hecha',!!(i<n||fir&&i===n));p.classList.toggle('esta',i===n);if(i===n&&llega)otra(p,'llega')});
    if(pm){pm.S.forEach(function(s,i){s.classList.toggle('v',i===n);s.classList.toggle('hecha',!!fir&&i===n)});pm.I.forEach(function(x,i){x.classList.toggle('h',!!(i<n||fir&&i===n))});pm.el.style.setProperty('--k',n)}}
  function contar(){Nv=Math.min(TOT-1,Nv+1);nB.textContent=Nv;bar.style.setProperty('--w',(Nv/TOT).toFixed(3));otra(cu,'suma');cu.classList.add('esta');setTimeout(function(){cu.classList.remove('esta')},1900)}
  function anchoB3(){var b=cine.querySelector('.ver3d');return b&&b.isConnected?b.offsetWidth:0}
  function armarM(){if(pm)return;var el=D.createElement('div');el.className='pila-m utdl';el.setAttribute('aria-hidden','true');el.style.setProperty('--b3',anchoB3()+'px');   // el ancho de «Ver en 3D», medido antes: si no, la placa nace ancha y se achica
    el.innerHTML='<div class="utdl-placa"><div class="pm-pasos">'+P.map(function(p){return '<div class="pm-s">'+p.querySelector('.pa-ic').outerHTML+p.querySelector('.pa-tx').outerHTML+'</div>'}).join('')+'</div><div class="pm-riel"><s></s><i></i><i></i><i></i><i></i><b></b></div></div>';
    bg.appendChild(el);pm={el:el,S:[].slice.call(el.querySelectorAll('.pm-s')),I:[].slice.call(el.querySelectorAll('.pm-riel i'))};pon(k,false,firmado)}
  function b3(){if(pm&&anchoB3())pm.el.style.setProperty('--b3',anchoB3()+'px')}
  // inclinar con el puntero, como las placas de las descargas (las mismas variables del componente)
  if(matchMedia('(pointer:fine)').matches&&!reduce)P.concat([cu]).forEach(function(pl){
    pl.addEventListener('pointermove',function(e){var r=pl.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;pl.classList.add('mueve');
      pl.style.setProperty('--ry',((x-.5)*10).toFixed(2)+'deg');pl.style.setProperty('--rx',((.5-y)*8).toFixed(2)+'deg');pl.style.setProperty('--mx',(x*100).toFixed(1)+'%');pl.style.setProperty('--my',(y*100).toFixed(1)+'%')});
    pl.addEventListener('pointerleave',function(){pl.classList.remove('mueve');pl.style.setProperty('--rx','0deg');pl.style.setProperty('--ry','0deg');pl.style.setProperty('--my','0%')})});

  // ---- el ciclo ----
  var motivo='',congelado=0,fase=0,t0=0,ahora=0,T1=1.2,ta=0,tb=0,tc=0,td=0,te=0,ida=null,sale=null,vuelta=null,r0=10,etapa=-1,raf=0,tUlt=0,prox=0,entro=0,listo3d=0,via='';
  function centroPto(){var r=pto.getBoundingClientRect(),c=cv.getBoundingClientRect();return[r.left+r.width/2-c.left,r.top+r.height/2-c.top,r.width/2]}
  // la chapita del origen, al lado de donde nace el punto: a la izquierda de su subida si hay lugar; si no, a la derecha, arriba de las letras
  function ponWa(p,top,y1){var w=wa.offsetWidth,h=wa.offsetHeight,x=p[0]-16-w,y=y1!=null?Math.max(y1+10,(y1+p[1]-p[2])/2-h/2):p[1]-p[2]-h-14;if(x<10){x=p[0]+14;y=top-h-8}wa.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)'}
  // dónde sube al plano: la calle visible más cercana justo arriba del punto (la subida no pisa nada); el punto exacto, en metros, sobre ese tramo
  function subida(p,o){var cand=[],lim=p[1]-p[2]-60,tope=D.querySelector('#top .wrap'),yT=tope?tope.getBoundingClientRect().bottom-cv.getBoundingClientRect().top+12:0;
    E.forEach(function(e){var a=N[e[0]],b=N[e[1]];if(!a.ok||!b.ok||a.f<.3||b.f<.3)return;var xa=a.sx+o[0],xb=b.sx+o[0];if((xa-p[0])*(xb-p[0])>0||xa===xb)return;
      var lo=0,hi=1,t,q;for(var k=0;k<22;k++){t=(lo+hi)/2;q=pro(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);if(!q)return;if((q.x+o[0]-p[0])*(xb-xa)<0)lo=t;else hi=t}
      var y=q.y+o[1];if(y>lim||y<yT)return;cand.push({a:e[0],b:e[1],x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:y})});return cand.sort(function(u,v){return v.y-u.y})}   // de la más cercana a la más lejana
  function largoN(gr){var l=0;for(var j=1;j<gr.length;j++)l+=Math.hypot(N[gr[j]].sx-N[gr[j-1]].sx,N[gr[j]].sy-N[gr[j-1]].sy);return l}
  // de un tramo del plano (a, b) a un cruce, por el lado más corto: devuelve los cruces en orden
  function desde(su,k){var ra=ruta(su.a,k),rb=ruta(su.b,k),pa=su.a===k?[su.a]:ra,pb=su.b===k?[su.b]:rb,da=1e9,db=1e9,qa=pro(su.x,su.z);
    if(pa)da=largoN(pa)+Math.hypot(N[su.a].sx-qa.x,N[su.a].sy-qa.y);if(pb)db=largoN(pb)+Math.hypot(N[su.b].sx-qa.x,N[su.b].sy-qa.y);return da<1e9||db<1e9?(da<=db?pa:pb):null}
  function empezar(){via='';tam();camara();if(!fuente)return false;var o=off(),p=centroPto(),rg=D.createRange();rg.selectNodeContents(hero.querySelector('.hc-l'));
    var top=Math.min(hero.querySelector('.hc-o').getBoundingClientRect().top,rg.getBoundingClientRect().top)-cv.getBoundingClientRect().top,cI=null,cV=null,i,su=null;
    if(ancha()&&N.length){Z=cajas();proyectarRed();var cs=subida(p,o),gr=null;
      var pu=-1;[nodo(0,-4),nodo(0,-3)].forEach(function(k){if(gr||k<0)return;for(i=0;i<cs.length&&!gr;i++){su=cs[i];gr=desde(su,k)}if(gr)pu=k});   // si por la calle más cercana no hay camino (una letra lo corta), la siguiente
      if(gr){if(gr.length>1){var a1=N[gr[gr.length-1]],a2=N[gr[gr.length-2]];if(a1.i===0&&a2.i===0&&(a1.z-9.25)*(a2.z-9.25)<0)gr.pop()}   // sin dar la vuelta en U para entrar al pasillo
        var nod=function(v){return wd(N[v].x,N[v].z,0,16)},Pe=wd(su.x,su.z,0,18),dot=sc([p[0],p[1]]);
        cI=[dot,Pe].concat(gr.map(nod),PAS.map(function(v){return wd(v[0],v[1],0,8)}));
        // la vuelta: la camioneta sale por la entrada de vehículos, da la vuelta a la manzana (la calle, la avenida del este y la calle de atrás) y vuelve a la «o»
        var n55=nodo(5,-5),gv=n55>=0?desde({a:su.a,b:su.b,x:su.x,z:su.z},n55):null;
        if(gv){gv=gv.slice().reverse();if(gv[0]===n55)gv.shift();cV=VAN.map(function(v){return wd(v[0],v[1],0,14)}).concat([wd(32.5,34.5,0,18),wd(32.5,-3,0,18)],gv.map(nod),[Pe,dot]);via='plano · vuelta a la manzana'}
        else{var c00=nodo(0,0),g0=c00>=0?desde({a:su.a,b:su.b,x:su.x,z:su.z},c00):null;if(g0){g0=g0.slice().reverse();if(g0[0]===c00)g0.shift();cV=VAN.map(function(v){return wd(v[0],v[1],0,14)}).concat([nod(c00)],g0.map(nod),[Pe,dot]);via='plano · por el oeste'}}
        if(!via)via='plano'}}
    if(su&&cI)ponWa(p,top,su.y);else ponWa(p,top);var S=[p[0],Math.min(p[1]-p[2]-10,top-24)];
    if(!cI){// sin plano (teléfono, tablet de pie, o no hubo camino): como C, a la esquina del edificio que queda más cerca, por la fachada hasta la puerta y adentro
      var ob=paredes(),best=1e9,T2=null,ent=null;for(i=0;i<4;i++){var c=pro(PER[BORDE[i][0]][0],PER[BORDE[i][0]][1],3);if(!c)continue;var x2=c.x+o[0],y2=c.y+o[1],d=Math.hypot(x2-p[0],y2-p[1]);if(d<best&&x2>4&&y2>4&&x2<W-4&&y2<A-4){best=d;T2=[x2,y2];ent=BORDE[i]}}
      if(!T2)return false;var R2=rutear(S,T2,ob);if(!R2)return false;
      cI=[sc([p[0],p[1]])].concat(R2.slice(0,-1).map(function(v){return sc(v)}),ent.map(function(v){return wd(PER[v][0],PER[v][1],3,9)}),[wd(REC[0],REC[1],1,9)]);via='fachada'}
    if(!cV&&!ancha()){var qf=pro(FIO[0],FIO[1]);if(qf){var Rf=rutear([qf.x+o[0],qf.y+o[1]],S,paredes());if(Rf){cV=[wd(FIO[0],FIO[1],0,20)].concat(Rf.slice(1).map(function(v){return sc(v)}),[sc([p[0],p[1]])]);via+=' · baja a la «o»'}}}   // la camioneta sale de la ventana derecho a la «o»
    ida=tramo(cI);sale=tramo(SALE.map(function(v){return wd(v[0],v[1],0,9)}));
    if(!cV){var atras=SALE.slice().reverse().map(function(v){return wd(v[0],v[1],0,9)});cV=atras.concat(cI.slice(0,-1).reverse());cV.push(cI[0]);via+=' · desanda'}   // sin camino por el plano, la vuelta desanda lo andado
    vuelta=tramo(cV);r0=Math.max(4,p[2]);
    var D1=Math.max(3.2,Math.min(5.4,(ida.L+140)/300)),D2=Math.max(1.8,Math.min(3,(sale.L+60)/200)),D3=Math.max(3.6,Math.min(8.6,(vuelta.L+140)/380));
    fase=1;t0=ahora;ta=t0+T1+D1;tb=ta+4.6;tc=tb+D2;td=tc+1.3;te=td+D3;etapa=-1;sAnt=0;
    marca.classList.remove('llega');otra(marca,'sale');wa.classList.add('v');andar();return true}
  function abortar(m){motivo=m||'';if(fase&&etapa<3)pon(3,false,1);fase=0;marca.classList.remove('sale','vuela');wa.classList.remove('v');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);ida=sale=vuelta=null;prox=Math.max(prox,ahora+3)}
  var sAnt=0;
  function paso(){var o=off();resolver(ida,o);resolver(sale,o);resolver(vuelta,o);var head=null,rad=5,glow=1,u,s;
    if(ahora<t0+T1){head=null}   // late en la «o»: llegó un WhatsApp
    else if(ahora<ta){if(!marca.classList.contains('vuela')){marca.classList.add('vuela');marca.classList.remove('sale')}u=(ahora-t0-T1)/(ta-t0-T1);s=ease(u)*ida.L;marcar(ida,sAnt,s);sAnt=s;head=enTramo(ida,s);rad=r0*.9+(5-r0*.9)*Math.min(1,u*5)}
    else if(ahora<tb){if(sAnt>=0){marcar(ida,sAnt,ida.L);sAnt=-1}head=enTramo(ida,ida.L);rad=5+.8*Math.sin((ahora-ta)*3.1)}
    else if(ahora<tc){u=(ahora-tb)/(tc-tb);s=ease(u)*sale.L;marcar(sale,0,s);head=enTramo(sale,s)}
    else if(ahora<td){marcar(sale,0,sale.L);head=enTramo(sale,sale.L);rad=5+.8*Math.sin((ahora-tc)*3.1)}
    else if(ahora<te){u=(ahora-td)/(te-td);s=ease(u)*vuelta.L;marcar(vuelta,0,s);head=enTramo(vuelta,s);rad=5+(Math.max(5,r0*.55)-5)*Math.max(0,(u-.8)/.2);glow=1-Math.max(0,(u-.85)/.15)}
    else if(fase===1){fase=2;marca.classList.remove('vuela');otra(marca,'llega');prox=ahora+Math.max(7,26-(te-t0))}   // un ciclo cada ~26–30 s
    if(wa.classList.contains('v')&&ahora>t0+T1+1.4)wa.classList.remove('v');
    // la pila avanza con el viaje: nace = WhatsApp; en la recepción = Lo toma Diego; sale a la camioneta = En camino; vuelve a la «o» = Firmado y el contador sube
    var e=ahora<ta?0:ahora<tb?1:ahora<te?2:ahora<te+.6?3:4;
    if(e!==etapa){etapa=e;if(e<3)pon(e,true);else if(e===3)pon(3,true);else{pon(3,false,1);contar()}}
    dibujar(o,head,rad,glow);
    if(fase===2&&ahora>te+5.6){fase=0;ida=sale=vuelta=null;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);return false}return true}
  // la oficina encendida (de C): un brillo de vidrio sobre la maqueta, las salas que se prenden desde la recepción y el borde del edificio que se dibuja desde la puerta
  function luz(t){return Math.min(1,Math.max(0,(t-ta)/.5))*(1-Math.min(1,Math.max(0,(t-(tb-.3))/1.4)))}
  function pW(x,z,y,o){var q=pro(x,z,y||0);return q?[q.x+o[0],q.y+o[1]]:null}
  function anillo(x,z,r,o){var a=[];for(var q=0;q<28;q++){var an=q/28*Math.PI*2,p=pW(x+Math.cos(an)*r,z+Math.sin(an)*r,0,o);if(!p)return null;a.push(p)}return a}
  function onda(x,z,t,dur,r1,o){var u=(ahora-t)/dur;if(u<=0||u>=1)return;var e2=1-Math.pow(1-u,3),a=anillo(x,z,.5+r1*e2,o);if(!a)return;g.globalAlpha=(1-e2)*.85;g.strokeStyle=NAR;g.lineWidth=1.6;g.beginPath();a.forEach(function(q,i){i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.closePath();g.stroke();g.globalAlpha=1}
  function dibujar(o,head,rad,glow){var n=noche(),i,j,q;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,A);
    // en el teléfono el pedido y la luz pasan por debajo de la placa y de «Ver en 3D» (no se dibujan donde están ellos)
    var tapa=!ancha()?[pm&&pm.el,cine.querySelector('.ver3d')].filter(function(e){return e&&e.offsetParent}).map(function(e){return e.getBoundingClientRect()}):[];
    if(tapa.length){var cr=cv.getBoundingClientRect();g.save();g.beginPath();g.rect(0,0,W,A);tapa.forEach(function(t){if(g.roundRect)g.roundRect(t.left-cr.left,t.top-cr.top,t.width,t.height,Math.min(16,t.height/2));else g.rect(t.left-cr.left,t.top-cr.top,t.width,t.height)});g.clip('evenodd')}
    var Lz=luz(ahora);if(Lz>0){g.save();if(!ancha()){g.beginPath();g.rect(0,0,W,o[1]+f.offsetHeight-innerHeight*.04);g.clip()}   /* en el teléfono la luz no pasa de la ventana de la maqueta */
      var c=pW(13,9,1.5,o),c1=pW(0,0,3,o),c2=pW(26,18,3,o);if(c&&c1&&c2){var rr=Math.hypot(c2[0]-c1[0],c2[1]-c1[1])*.62;
        g.globalCompositeOperation=n?'lighter':'source-over';var gr=g.createRadialGradient(c[0],c[1],0,c[0],c[1],rr);gr.addColorStop(0,'rgba(255,140,60,'+((n?.16:.1)*Lz).toFixed(3)+')');gr.addColorStop(1,'rgba(255,140,60,0)');g.fillStyle=gr;g.beginPath();g.arc(c[0],c[1],rr,0,7);g.fill()}
      for(q=0;q<SAL.length;q++){var S=SAL[q],u=Math.min(1,Math.max(0,(ahora-ta-S[4])/.55))*Lz;if(u<=0)continue;u=u*u*(3-2*u);var pts=[pW(S[0],S[1],.06,o),pW(S[2],S[1],.06,o),pW(S[2],S[3],.06,o),pW(S[0],S[3],.06,o)];if(pts.some(function(v){return!v}))continue;
        g.beginPath();pts.forEach(function(v,i){i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1])});g.closePath();g.fillStyle=n?'rgba(255,160,80,'+(.12*u).toFixed(3)+')':'rgba(255,122,26,'+(.1*u).toFixed(3)+')';g.fill();
        g.lineWidth=1;g.strokeStyle=n?'rgba(255,215,180,'+(.36*u).toFixed(3)+')':'rgba(255,122,26,'+(.5*u).toFixed(3)+')';g.stroke()}
      g.globalCompositeOperation='source-over';
      var pr=ease((ahora-ta-.1)/1.8);if(pr>0){var Pp=PER.map(function(v){return pW(v[0],v[1],3,o)});if(!Pp.some(function(v){return!v})){var tot=0,Ls=[0];for(i=1;i<Pp.length;i++){tot+=Math.hypot(Pp[i][0]-Pp[i-1][0],Pp[i][1]-Pp[i-1][1]);Ls.push(tot)}
        var borde=function(d0,d1){g.beginPath();var pri=1;for(var m=1;m<Pp.length;m++){var A0=Ls[m-1],A1=Ls[m];if(A1<d0||A0>d1)continue;var s0=Math.max(d0,A0),s1=Math.min(d1,A1),f0=(s0-A0)/Math.max(1e-6,A1-A0),f1=(s1-A0)/Math.max(1e-6,A1-A0);
          if(pri){g.moveTo(Pp[m-1][0]+(Pp[m][0]-Pp[m-1][0])*f0,Pp[m-1][1]+(Pp[m][1]-Pp[m-1][1])*f0);pri=0}g.lineTo(Pp[m-1][0]+(Pp[m][0]-Pp[m-1][0])*f1,Pp[m-1][1]+(Pp[m][1]-Pp[m-1][1])*f1)}};
        var h=pr*tot/2;g.lineCap='round';g.lineJoin='round';for(var pas=0;pas<2;pas++){g.lineWidth=pas?2:8;g.strokeStyle=pas?'rgba(255,122,26,'+(.95*Lz).toFixed(3)+')':'rgba(255,122,26,'+((n?.22:.14)*Lz).toFixed(3)+')';borde(0,h);g.stroke();borde(tot-h,tot);g.stroke()}}}
      g.restore()}
    // la línea pintada: brilla al pasar el pedido y se apaga sola (como el fondo de las descargas)
    g.lineCap='butt';g.lineJoin='round';
    var pinta=function(c,k0){var pts=c.P,tp=c.tp;for(var pas=0;pas<2;pas++)for(var i=1;i<pts.length;i+=5){var t1=tp[i];if(!(t1>=0))continue;var age=ahora-t1,br=Math.pow(Math.max(0,1-age/3.2),1.5),al;
        if(pas===0){if(br<=0)continue;al=br*(n?.24:.17);g.lineWidth=7}else{al=Math.max(br,.3*(1-age/5.5));g.lineWidth=2}al*=k0;if(al<=.01)continue;
        var j2=Math.min(pts.length-1,i+4);g.globalAlpha=al;g.strokeStyle=NAR;g.beginPath();g.moveTo(pts[i-1][0],pts[i-1][1]);for(var m=i;m<=j2;m++)if(tp[m]>=0||m===i)g.lineTo(pts[m][0],pts[m][1]);g.stroke()}};
    if(ida){pinta(ida,1);pinta(sale,1);pinta(vuelta,.8)}
    g.globalAlpha=1;
    // la llegada: la onda corre por el piso de la recepción (en perspectiva, de B); una más chica en la camioneta
    onda(REC[0],REC[1],ta,1.6,2.6,o);onda(FIO[0],FIO[1],tc,1.3,1.6,o);
    // el pedido: el punto del logo, con su luz
    if(head){var rg=Math.max(22,rad*2.2),gr2=g.createRadialGradient(head[0],head[1],0,head[0],head[1],rg);gr2.addColorStop(0,'rgba(255,122,26,'+((n?.45:.32)*glow).toFixed(3)+')');gr2.addColorStop(1,'rgba(255,122,26,0)');
      g.fillStyle=gr2;g.beginPath();g.arc(head[0],head[1],rg,0,7);g.fill();g.fillStyle=NAR;g.beginPath();g.arc(head[0],head[1],rad,0,7);g.fill();
      var bo=Math.max(0,Math.min(1,(r0-rad)/(r0-5||1)));if(bo>0){g.globalAlpha=bo;g.strokeStyle='#fff';g.lineWidth=1.6;g.stroke();g.globalAlpha=1}}
    if(tapa.length)g.restore()}
  // 30 cuadros por segundo alcanzan; nada si no se ve
  function puede(){return vis&&!D.hidden&&!cine.classList.contains('bajo')&&scrollY<innerHeight*.25}
  function cuadro(t){raf=0;if(congelado)return;if(!puede()){if(fase)abortar('no se ve');return}raf=requestAnimationFrame(cuadro);if(tUlt&&t-tUlt<31)return;tUlt=t;ahora=t/1000;
    if(ancha()&&N.length&&camara())pintarRed();if(!fase||!paso()){cancelAnimationFrame(raf);raf=0}}
  function andar(){if(!raf&&puede()){tUlt=0;raf=requestAnimationFrame(cuadro)}}
  // el plano aparece cuando hay con qué verlo (la maqueta quieta o la foto) y se esconde mientras la maqueta hace su vuelo de entrada
  function intro(){try{return+(window.__olumiHist.est[1])||0}catch(e){return 0}}
  function verRed(){if(!N.length)return;var src=hay3d()?'3d':cine.classList.contains('sin3d')?'foto':'',v=src&&!(src==='3d'&&intro()>.02)&&!(cine.classList.contains('arma')&&!hay3d())&&scrollY<innerHeight*.3&&!cine.classList.contains('bajo');   // al bajar a la historia, el plano se va: la cámara recorre otros lugares
    var a=v?'1':'0';if(red.style.opacity!==a){if(v){camara();pintarRed()}red.style.transition='opacity '+(v?'1.2s':'.35s')+' cubic-bezier(.22,1,.36,1)';red.style.opacity=a}}
  // cuándo arranca: con la maqueta lista (y su vuelo de entrada terminado) o, si no llega, sobre la foto. Si la maqueta entra en el medio, se empieza de nuevo
  function vigia(){if(congelado)return;ahora=performance.now()/1000;verRed();var r=cine.classList.contains('ready');if(r&&!listo3d){listo3d=1;if(fase&&fuente!=='3d')abortar('llegó la maqueta');prox=Math.max(prox,ahora+3.4)}
    if(cine.classList.contains('arma')&&!r&&fase)abortar('se abre la maqueta');
    if(reduce)return;
    if(fase||!puede()||ahora<prox||!entro)return;var hist=window.__olumiHist;if(hist&&hist.anda)return;
    if(!r&&ancha()&&ahora-entro<9)return;   // en la compu la maqueta llega sola: se la espera un rato
    if(!empezar())prox=ahora+2}
  setInterval(vigia,400);addEventListener('scroll',verRed,{passive:true});
  var huella='';function medir(){var h=[hero.querySelector('.hc-o'),hero.querySelector('.hc-l'),pila,hero.querySelector('.cta')].map(function(e){var r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height].map(Math.round).join()}).join('|')+innerWidth+'x'+innerHeight;
    if(h===huella&&N.length)return;huella=h;if(fase)abortar('se mueve el texto');sembrar();camKey='';if(N.length&&+red.style.opacity>0){camara();pintarRed()}}
  function alEntrar(){if(entro)return;entro=performance.now()/1000+2.4;prox=entro;setTimeout(medir,1700);setTimeout(medir,2700)}   // el texto aterriza: cuando terminó, se vuelve a medir dónde está
  if(cine.classList.contains('entra'))alEntrar();else new MutationObserver(function(m,ob){if(cine.classList.contains('entra')){alEntrar();ob.disconnect()}}).observe(cine,{attributes:true,attributeFilter:['class']});
  if('IntersectionObserver' in window)new IntersectionObserver(function(e){vis=e[0].isIntersecting;if(vis)hora();andar()}).observe(capa);
  D.addEventListener('visibilitychange',function(){if(D.hidden&&fase)abortar('pestaña oculta')});
  var rT=0;addEventListener('resize',function(){if(fase)abortar('cambió el tamaño');tam();clearTimeout(rT);rT=setTimeout(function(){medir();if(innerWidth<=860){armarM();b3();pm.el.classList.add('listo')}},180)});
  new MutationObserver(function(){if(N.length&&+red.style.opacity>0)pintarRed()}).observe(H,{attributes:true,attributeFilter:['class']});   // de día o de noche
  // ---- la letra de la marca, para comparar (solo en la vista previa: la chapita trae los dos botones) ----
  var LET=[].slice.call(D.querySelectorAll('.hc-letra button'));
  function letra(l){if(l)H.setAttribute('data-marca',l);else H.removeAttribute('data-marca');LET.forEach(function(b){b.setAttribute('aria-pressed',String((b.dataset.l||'')===(l||'')))});try{localStorage.setItem('olumi.web.letraC',l||'')}catch(e){}
    if(fase)abortar('cambió la letra');setTimeout(medir,120);if(l&&D.fonts&&D.fonts.load)D.fonts.load('700 100px "Funnel Display"').then(function(){setTimeout(medir,60)},function(){})}   // la letra llega después: ahí se vuelve a medir
  if(LET.length){var l0='';try{l0=localStorage.getItem('olumi.web.letraC')||''}catch(e){}letra(/^(funnel)?$/.test(l0)?l0:'');LET.forEach(function(b){b.addEventListener('click',function(){letra(b.dataset.l||'')})})}
  // ---- arranque: la pila aparece cuando llegó la letra propia (si la letra cambia con la pila a la vista, el título puede cambiar de renglón: salto) ----
  function arrancar(){if(innerWidth<=860)armarM();b3();var tono=window.utDescargas&&utDescargas.tono;if(tono)tono();sembrar();
    var fl=D.fonts&&D.fonts.ready?Promise.race([D.fonts.ready,new Promise(function(r){setTimeout(r,1200)})]):Promise.resolve();
    fl.then(function(){b3();requestAnimationFrame(function(){pila.classList.add('listo');if(pm)pm.el.classList.add('listo')});medir()})}
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',arrancar);else arrancar();
  window.__hd={get est(){return{fase:fase,fuente:fuente,via:via,etapa:etapa,placa:k,firmado:firmado,visitas:Nv,vis:vis,raf:!!raf,nodos:N.length,tramos:E.length,ok:N.filter(function(n){return n.ok}).length,red:red.style.opacity,
      ida:ida?Math.round(ida.L):0,sale:sale?Math.round(sale.L):0,vuelta:vuelta?Math.round(vuelta.L):0,ciclo:fase?+(te-t0+Math.max(7,26-(te-t0))).toFixed(1):0,prox:+(prox-ahora).toFixed(1),motivo:motivo}},
    ver:function(seg){congelado=0;if(fase)abortar('prueba');ahora=performance.now()/1000;if(!empezar())return false;congelado=1;cancelAnimationFrame(raf);raf=0;var tf=t0+seg;for(var t=t0;t<=tf;t+=1/30){ahora=t;if(fase&&!paso())break}return __hd.est},
    seguir:function(){congelado=0;andar()},medir:function(){medir()},ya:function(){prox=0;entro=entro||1;vigia()},pro:function(x,z,y){return pro(x,z,y)}};
})();
