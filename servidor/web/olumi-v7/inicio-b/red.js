/* Inicio B (18/12, vista previa) · la red de pedidos de tu empresa.
   El fondo de las descargas (recorrido.js) llevado a la portada y unido a la maqueta: el plano de calles es el piso alrededor de la oficina, en metros de la
   escena y visto con la misma cámara (la del motor si ya está la maqueta; si no, la de la foto), así sus calles siguen a la calle de verdad y la maqueta queda
   apoyada en el plano. Alrededor de la oficina el plano tapa la escena (el galpón, el monte) y se abre en un hueco suave donde está la maqueta.
   Los pedidos nacen en los clientes, cerca de los bordes, con su origen (WhatsApp, Portal, Teléfono, Correo: lo que entra a la bandeja de Olumi),
   van por el camino con menos vueltas, entran por el pasillo y llegan a la recepción (la bandeja), el mismo camino del pedido de la historia al revés:
   cada llegada suma en la placa. Cerca del texto la red se desvanece y los pedidos no pasan.
   Dos lienzos (la red quieta y lo que se mueve), 30 cuadros por segundo, solo con la portada a la vista y la pestaña abierta, borrando solo lo que cambió;
   con «reducir movimiento», un cuadro quieto. window.__redB para las pruebas. */
(function(){
  var D=document,H=D.documentElement,cine=D.getElementById('cine'),caja=D.getElementById('cbRed');if(!cine||!caja)return;
  var cvB=caja.querySelector('.cb-base'),cvV=caja.querySelector('.cb-vivo'),gB=cvB.getContext&&cvB.getContext('2d'),gV=gB&&cvV.getContext('2d');if(!gV)return;
  var hero=cine.querySelector('.ch.hero'),bg=cine.querySelector('.bg'),f=D.getElementById('ofi'),NAR='#FF7A1A',T=Math.tan(38*Math.PI/360);
  var quieto=matchMedia('(prefers-reduced-motion: reduce)').matches,W=0,A=0,dpr=1,ancha=true,Cp=70,sd=1,K={},N=[],E=[],CLI=[],P=[],Z=[],pulsos=[],ahora=0,cuadros=0,llegadas=0;
  var camVer=0,raf=0,tAnt=0,tUlt=0,op=1,alfa=quieto?1:0,usaMotor=false,M=null,camKey='',todo=true,antes=[];
  var rnd=function(){return(sd=sd*16807%2147483647)/2147483647},noche=function(){return H.classList.contains('n')};
  var lisa=function(u){u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
  // la escena (motor/escenas/olumi-web-v7.json): el terreno de la oficina, el hueco que deja ver la maqueta (con la calle) y la recepción
  var G=7.5,LOTE=[-2.5,28.5,-2.5,29.8],HUECO=[-3.5,31,-4,40],REC=[3.4,12.7];
  // la entrada: del plano al pasillo por el oeste y por el pasillo a la recepción (el camino del pedido de la historia al revés, PIE en v7.js)
  var PAS=[[-5,9.25,2.6],[1.7,9.25,.6],[1.7,10.6,.4],[2,12.2,.4],REC];
  // en el teléfono y la tablet de pie la maqueta llena la ventana y no queda lugar para el plano: los pedidos entran desde el borde por caminos de la escena,
  // por el pasillo (oeste) o desde la calle por la entrada de vehículos y la puerta (entre el árbol y la camioneta, bajo el alero)
  var BORDE=[[[-24,9.25]].concat(PAS),[[-26,34.5],[1.3,34.5,2.6],[1.3,19.6,.9],[3.5,19.6,.6],[3.5,15.4]]];
  var ORG=[['wa',.42],['portal',.2],['tel',.22],['correo',.16]],cuenta={total:31,wa:14,portal:7,tel:6,correo:4};
  function fuera(x,z,R){return Math.hypot(Math.max(R[0]-x,0,x-R[1]),Math.max(R[2]-z,0,z-R[3]))}

  // ---- la cámara: la misma cuenta que el motor (nucleo.js: lente de 38°, mira a tx,ty,tz desde d con giro e inclinación) ----
  function ponCam(C,bx,by,bw,bh,rw,rh){var cp=Math.cos(C.pitch),ty=C.ty||0,px=C.tx+C.d*cp*Math.sin(C.yaw),py=ty+C.d*Math.sin(C.pitch),pz=C.tz+C.d*cp*Math.cos(C.yaw);
    var fx=C.tx-px,fy=ty-py,fz=C.tz-pz,l=Math.hypot(fx,fy,fz);fx/=l;fy/=l;fz/=l;var rx=-fz,rz=fx,lr=Math.hypot(rx,rz)||1;rx/=lr;rz/=lr;
    var s=Math.max(bw/rw,bh/rh);   // la foto se ve «cover» en su caja; el lienzo del motor es la caja misma
    K={px:px,py:py,pz:pz,fx:fx,fy:fy,fz:fz,rx:rx,rz:rz,ux:-rz*fy,uy:rz*fx-rx*fz,uz:rx*fy,k:rh/2/T*s,cx:bx+bw/2,cy:by+bh/2}}
  function pro(x,z,y){var vx=x-K.px,vy=(y||0)-K.py,vz=z-K.pz,zc=vx*K.fx+vy*K.fy+vz*K.fz;if(zc<1)return null;
    return{x:K.cx+K.k*(vx*K.rx+vz*K.rz)/zc,y:K.cy-K.k*(vx*K.ux+vy*K.uy+vz*K.uz)/zc}}
  // la de la foto (sin maqueta todavía): la toma de la portada de v7.js (TOMA[0], corrida como en correr()) en el tamaño en que se sacó la foto (prueba/fotos.js)
  function tomaFoto(){var c=[13,13,.22,.95,66,.2],rw,rh;
    if(ancha){rw=1440;rh=900;var sh=-c[5]*2*c[4]*.3443*rw/rh;c[0]+=Math.cos(c[2])*sh;c[1]-=Math.sin(c[2])*sh}
    else{rw=390;rh=Math.max(844*.44,210);c[4]=56;var sv=.12*2*.3443*c[4]/Math.sin(c[3]);c[0]-=Math.sin(c[2])*sv;c[1]-=Math.cos(c[2])*sv}
    return{C:{tx:c[0],tz:c[1],yaw:c[2],pitch:c[3],d:c[4]},rw:rw,rh:rh}}
  function motor(){if(M)return M;if(!cine.classList.contains('ready'))return null;try{var mq=f.contentWindow.__maqueta;if(mq&&mq.motor)M=mq.motor}catch(e){}return M}
  function camara(){var bx=f.offsetLeft,by=f.offsetTop,bw=f.clientWidth||W,bh=f.clientHeight||A,C,rw=bw,rh=bh;
    if(usaMotor&&M)C=M.C;else{var t=tomaFoto();C=t.C;rw=t.rw;rh=t.rh}
    var key=[C.tx,C.tz,C.ty||0,C.yaw,C.pitch,C.d,bx,by,bw,bh].map(function(v){return(+v).toFixed(3)}).join();if(key===camKey)return false;
    camKey=key;camVer++;ponCam(C,bx,by,bw,bh,rw,rh);proyectar();return true}

  // ---- dónde está el texto (y lo que va encima): la red se desvanece cerca y los pedidos no pasan ----
  function cajas(){var o=[],h=hero.getBoundingClientRect(),b=bg.getBoundingClientRect(),c=caja.getBoundingClientRect(),dy=b.top-c.top;
    var pon=function(r,ref){if(r.width&&r.height)o.push({x0:r.left-c.left,x1:r.right-c.left,y0:r.top-ref+dy,y1:r.bottom-ref+dy})};
    [].forEach.call(hero.querySelectorAll('.kick,h1 .ln,.lede'),function(e){var w=D.createTreeWalker(e,NodeFilter.SHOW_TEXT),r=D.createRange(),t;
      while((t=w.nextNode()))if(t.nodeValue.trim()){r.selectNodeContents(t);[].forEach.call(r.getClientRects(),function(q){pon(q,h.top)})}});   // renglón por renglón (la caja de un título es todo el ancho)
    [].forEach.call(hero.querySelectorAll('.kick,.cta a,.mini,.baja'),function(e){if(e.offsetParent)pon(e.getBoundingClientRect(),h.top)});
    [].forEach.call(D.querySelectorAll('#top,.vprev,.cine .ver3d,.cb-cuenta'),function(e){if(e.offsetParent||getComputedStyle(e).position==='fixed')pon(e.getBoundingClientRect(),b.top)});
    return o}
  function dist(x,y,B){var d=1e9;for(var i=0;i<B.length;i++){var z=B[i];d=Math.min(d,Math.hypot(Math.max(z.x0-x,0,x-z.x1),Math.max(z.y0-y,0,y-z.y1)))}return d}

  // ---- el plano: una grilla de calles cada 7,5 m alineada con la calle de la escena, a la que le faltan tramos (Kruskal y algunos más, como recorrido.js) ----
  function sembrar(){var c=caja.getBoundingClientRect();W=c.width;A=c.height;if(!W||!A)return false;ancha=innerWidth>860;Cp=ancha?56:36;
    dpr=Math.min(2,window.devicePixelRatio||1);cvB.width=cvV.width=Math.round(W*dpr);cvB.height=cvV.height=Math.round(A*dpr);sd=17;
    var t=tomaFoto(),bw=f.clientWidth||W,bh=f.clientHeight||A;ponCam(t.C,f.offsetLeft,f.offsetTop,bw,bh,t.rw,t.rh);camKey='';
    var id={},i,j,m=150;N=[];E=[];if(!ancha){medir();return true}
    for(j=-34;j<=17;j++)for(i=-34;i<=34;i++){var x=-5+G*i,z=34.5+G*j;if(x>LOTE[0]&&x<LOTE[1]&&z>LOTE[2]&&z<LOTE[3])continue;var q=pro(x,z);
      if(!q||q.x<-m||q.x>W+m||q.y<-m||q.y>A+m)continue;id[i+','+j]=N.length;N.push({x:x,z:z,i:i,j:j,a:[],av:j===0||j===-5||i===0||i===5})}   // avenidas: la calle de la escena y la vuelta a la manzana
    var Kr=[],U=N.map(function(_,k){return k}),raiz=function(k){while(U[k]!==k)k=U[k]=U[U[k]];return k};
    N.forEach(function(n,k){var r=id[(n.i+1)+','+n.j],d=id[n.i+','+(n.j+1)];if(r!==undefined)Kr.push([k,r,rnd(),n.j===0||(n.j===-5&&n.i>=0&&n.i<5)]);if(d!==undefined)Kr.push([k,d,rnd(),(n.i===0||n.i===5)&&n.j>=-5&&n.j<0])});
    Kr.sort(function(p,q){return(q[3]-p[3])||(p[2]-q[2])}).forEach(function(e){var p=raiz(e[0]),q=raiz(e[1]);if(p!==q||e[3]||rnd()<.5){if(p!==q)U[p]=q;E.push(e);N[e[0]].a.push(e[1]);N[e[1]].a.push(e[0])}});
    medir();return true}
  function proyectar(){N.forEach(function(n){var q=pro(n.x,n.z);n.sx=q?q.x:-1e4;n.sy=q?q.y:-1e4;var d=dist(n.sx,n.sy,Z),u=lisa((d-12)/(Cp*.9));
      n.f=u*lisa(fuera(n.x,n.z,HUECO)/5);n.ok=u>.45&&n.sx>-30&&n.sx<W+30&&n.sy>-30&&n.sy<A+30});todo=true}
  function medir(){Z=cajas();camKey='';camara();proyectar();clientes()}
  // los clientes: nodos lejos de la oficina, del texto y entre sí, con lugar para su chapita
  function clientes(){var pu=pro(-5,9.25)||{x:W/2,y:A/2},quiero=ancha?7:4,c=[],viejo={};CLI.forEach(function(o){viejo[o.k]=o});CLI=[];
    N.forEach(function(n,k){if(!n.ok||!n.a.length||fuera(n.x,n.z,HUECO)<8)return;var ch={x0:n.sx-64,x1:n.sx+64,y0:n.sy-48,y1:n.sy+6};
      if(ch.x0<8||ch.x1>W-8||ch.y0<8||ch.y1>A-8||dist(n.sx,n.sy-24,Z)<44)return;c.push([k,Math.hypot(n.sx-pu.x,n.sy-pu.y)])});
    c.sort(function(p,q){return q[1]-p[1]});
    for(var t=0;t<c.length&&CLI.length<quiero;t++){var n=N[c[t][0]];if(CLI.every(function(o){return Math.hypot(N[o.k].sx-n.sx,N[o.k].sy-n.sy)>=Cp*2.4}))CLI.push(viejo[c[t][0]]||{k:c[t][0],x:n.x,z:n.z,t:-99})}}   // los que ya estaban siguen siendo los mismos (un pedido en viaje no comparte su cliente)

  // ---- el camino con menos vueltas (Dijkstra con el rumbo, como recorrido.js) y la entrada por el pasillo ----
  function ruta(a,b){var M4=N.length*4,Dd=new Float64Array(M4).fill(1e9),Pr=new Int32Array(M4).fill(-1),hecho=new Uint8Array(M4),r,s;
    var dir=function(p,q){var dx=N[q].i-N[p].i,dz=N[q].j-N[p].j;return dx?(dx>0?0:2):(dz>0?1:3)};for(r=0;r<4;r++)Dd[a*4+r]=0;
    for(;;){var u=-1,mi=1e9;for(s=0;s<M4;s++)if(!hecho[s]&&Dd[s]<mi){mi=Dd[s];u=s}if(u<0)return null;hecho[u]=1;var n=u>>2;
      if(n===b){var o=[],x=u;while(x>=0){o.push(x>>2);x=Pr[x]}o.reverse();return o.filter(function(v,i){return i===0||v!==o[i-1]})}
      N[n].a.forEach(function(y){if(!N[y].ok&&y!==b)return;var d=dir(n,y),c=mi+1+(n!==a&&d!==(u&3)?.85:0)+rnd()*.25,s2=y*4+d;if(c<Dd[s2]){Dd[s2]=c;Pr[s2]=u}})}}
  // esquinas redondeadas y un punto cada «paso» metros con su largo acumulado (la misma cuenta que redondear() de v7.js)
  function redondear(P,paso){var Q=[P[0]],i,k;
    for(i=1;i<P.length-1;i++){var Aa=Q[Q.length-1],B=P[i],C=P[i+1],ux=Aa[0]-B[0],uz=Aa[1]-B[1],lu=Math.hypot(ux,uz),vx=C[0]-B[0],vz=C[1]-B[1],lv=Math.hypot(vx,vz);
      if(lu<1e-6||lv<1e-6)continue;ux/=lu;uz/=lu;vx/=lv;vz/=lv;var t=Math.min(B[2]||0,lu*.5,lv*.5);if(ux*vx+uz*vz<-.9995||t<.02){Q.push([B[0],B[1]]);continue}
      var p1=[B[0]+ux*t,B[1]+uz*t],p2=[B[0]+vx*t,B[1]+vz*t],n=Math.max(4,Math.ceil(t/paso*2));
      for(k=0;k<=n;k++){var q=k/n,a=(1-q)*(1-q),b=2*q*(1-q),c=q*q;Q.push([a*p1[0]+b*B[0]+c*p2[0],a*p1[1]+b*B[1]+c*p2[1]])}}
    Q.push(P[P.length-1]);var out=[[Q[0][0],Q[0][1],0]],tot=0,resto=paso;
    for(i=1;i<Q.length;i++){var x0=Q[i-1][0],z0=Q[i-1][1],dx=Q[i][0]-x0,dz=Q[i][1]-z0,L=Math.hypot(dx,dz),d=0;while(L-d>=resto){d+=resto;out.push([x0+dx*d/L,z0+dz*d/L,tot+d]);resto=paso}resto-=L-d;tot+=L}
    var u=Q[Q.length-1];out.push([u[0],u[1],tot]);return out}
  // la puerta: el nodo de la calle del oeste (x = −5) más cómodo, y el pasillo si se ve sin pisar texto
  function puerta(){var o=null;[[0,-4],[0,-3]].forEach(function(p){var k=-1;N.forEach(function(n,q){if(n.i===p[0]&&n.j===p[1])k=q});if(k>=0&&!o&&N[k].ok)o=k});return o}
  function pasilloLibre(){return PAS.every(function(p){var q=pro(p[0],p[1]);return q&&dist(q.x,q.y,Z)>26})}

  // ---- los pedidos ----
  function elegirOrigen(p){var usados=P.filter(function(o){return o!==p&&o.pts}).map(function(o){return o.o}),op=ORG.filter(function(o){return usados.indexOf(o[0])<0}),t=0,r;op.forEach(function(o){t+=o[1]});r=rnd()*t;
    for(var i=0;i<op.length;i++){r-=op[i][1];if(r<=0)return op[i][0]}return op.length?op[0][0]:'wa'}
  function nuevo(p){if(!ancha)return borde(p);var pu=puerta(),usados=P.filter(function(o){return o!==p&&o.pts}).map(function(o){return o.cli.k}),op=CLI.filter(function(c){return usados.indexOf(c.k)<0&&ahora-c.t>2.5});   // los clientes de los otros pedidos en viaje no
    if(op.length>1&&p.cli)op=op.filter(function(c){return c.k!==p.cli.k});if(pu===null||!op.length){p.espera=1.2;return}
    for(var t=0;t<5&&op.length;t++){var c=op.splice(Math.floor(rnd()*op.length),1)[0],r=ruta(c.k,pu);if(!r||r.length<3)continue;
      var pts=r.map(function(k,i){return[N[k].x,N[k].z,i&&i<r.length-1?2.2:0]});if(pasilloLibre())pts=pts.concat(PAS);
      p.cli=c;p.o=elegirOrigen(p);p.pts=redondear(pts,.35);p.s=0;p.hu=[];p.fin=pts[pts.length-1];c.t=ahora;pulsos.push({x:N[c.k].x,z:N[c.k].z,t:ahora,ch:1});chapa(p.o,c,true);p.ch=ahora;return}
    p.espera=1}
  // la chapita va donde el camino entra a la ventana (sin tapar la barra, la chapita de vista previa ni los botones)
  function borde(p){var ya=P.filter(function(o){return o!==p&&o.pts}).map(function(o){return o.ruta}),op=[0,1].filter(function(k){return ya.indexOf(k)<0});if(!op.length){p.espera=1;return}
    var k=op[Math.floor(rnd()*op.length)],pts=redondear(BORDE[k],.35),cli=null;
    for(var i=0;i<pts.length&&!cli;i+=3){var q=pro(pts[i][0],pts[i][1]);if(q&&q.x>14&&q.y>40&&q.y<A-70&&dist(q.x,q.y-26,Z)>30)cli={x:pts[i][0],z:pts[i][1],t:ahora}}
    p.ruta=k;p.cli=cli;p.o=elegirOrigen(p);p.pts=pts;p.s=0;p.hu=[];p.fin=BORDE[k][BORDE[k].length-1];if(cli){chapa(p.o,cli,true);p.ch=ahora}}
  function velocidad(x,z){return 4.2+8.8*lisa(fuera(x,z,LOTE)/10)}   // de a pie en la oficina, ligero en el plano
  function paso(dt){ahora+=dt;P.forEach(function(p){
      if(!p.pts){if((p.espera-=dt)<=0)nuevo(p);return}
            var L=p.pts[p.pts.length-1][2];if(p.s<L){var i0=Math.floor(p.s/.35),q=p.pts[Math.min(p.pts.length-1,i0)];p.s=Math.min(L,p.s+velocidad(q[0],q[1])*dt);
        for(var i=i0+1;i<=Math.min(p.pts.length-1,Math.floor(p.s/.35));i++)if(i%2===0||i===p.pts.length-1)p.hu.push({x:p.pts[i][0],z:p.pts[i][1],t:ahora,k:-1});if(p.s>=L)llega(p)}
      else if(ahora-p.lt>.7){p.pts=null;p.espera=2+rnd()*2.6;if(p.ch){chapa(p.o,null,false);p.ch=0}}
      while(p.hu.length&&ahora-p.hu[0].t>8)p.hu.shift()});
    pulsos=pulsos.filter(function(u){return ahora-u.t<(u.ch?2.4:4.2)})}
  function llega(p){p.lt=ahora;pulsos.push({x:p.fin[0],z:p.fin[1],t:ahora});if(!quieto)sumar(p.o)}

  // ---- la placa (y en el teléfono, la pastilla): cada llegada suma, el origen se enciende y el vidrio brilla ----
  var placa=D.getElementById('mini'),pild=D.querySelector('.cb-cuenta'),nT=D.querySelectorAll('[data-cb="total"]'),tmP=0;
  function sumar(o){llegadas++;cuenta.total++;cuenta[o]++;[].forEach.call(nT,function(e){e.textContent=cuenta.total});
    var n=D.querySelector('.cbp-src [data-o="'+o+'"] b');if(n)n.textContent=cuenta[o];
    [].forEach.call(D.querySelectorAll('.cbp,.cb-cuenta'),function(e){e.classList.remove('llega');void e.offsetWidth;e.classList.add('llega')});
    [].forEach.call(D.querySelectorAll('.cbp-src li'),function(li){li.classList.toggle('on',li.dataset.o===o)});
    clearTimeout(tmP);tmP=setTimeout(function(){[].forEach.call(D.querySelectorAll('.cbp-src li.on'),function(li){li.classList.remove('on')})},1600)}
  // inclinar la placa con el puntero, como las placas de las descargas (descargas.js, inclinar)
  if(placa&&matchMedia('(pointer:fine)').matches&&!quieto){var pl=placa.querySelector('.utdl-placa');if(pl){
    pl.addEventListener('pointermove',function(e){var r=pl.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;pl.classList.add('mueve');
      pl.style.setProperty('--ry',((x-.5)*14).toFixed(2)+'deg');pl.style.setProperty('--rx',((.5-y)*12).toFixed(2)+'deg');pl.style.setProperty('--mx',(x*100).toFixed(1)+'%');pl.style.setProperty('--my',(y*100).toFixed(1)+'%')});
    pl.addEventListener('pointerleave',function(){pl.classList.remove('mueve');pl.style.setProperty('--rx','0deg');pl.style.setProperty('--ry','0deg');pl.style.setProperty('--my','0%')})}}
  // las chapitas de origen: una por canal, sobre el cliente del que sale el pedido
  var CH={};[].forEach.call(caja.querySelectorAll('.cb-org'),function(e){CH[e.dataset.o]=e});
  function chapa(o,c,v){var e=CH[o];if(!e)return;if(c){e.cli=c;ubicar(e)}e.classList.toggle('v',v)}
  function ubicar(e){if(!e.cli)return;var q=pro(e.cli.x,e.cli.z);if(!q)return;var w=(e.firstChild.offsetWidth||110)/2+8,dx=Math.max(w,Math.min(W-w,q.x))-q.x;
    e.style.transform='translate('+q.x.toFixed(1)+'px,'+q.y.toFixed(1)+'px)';e.style.setProperty('--dx',dx.toFixed(1)+'px')}

  // ---- la red quieta: el plano tapa la escena alrededor de la oficina y se abre en un hueco suave donde está la maqueta ----
  function poligono(e){var R=[HUECO[0]-e,HUECO[1]+e,HUECO[2]-e,HUECO[3]+e],o=[],k,a;
    if(e<.01)return[[R[0],R[2]],[R[1],R[2]],[R[1],R[3]],[R[0],R[3]]].map(function(p){return pro(p[0],p[1])});
    var esq=[[HUECO[1],HUECO[2],-Math.PI/2],[HUECO[1],HUECO[3],0],[HUECO[0],HUECO[3],Math.PI/2],[HUECO[0],HUECO[2],Math.PI]];
    esq.forEach(function(c){for(k=0;k<=8;k++){a=c[2]+k/8*Math.PI/2;o.push(pro(c[0]+Math.cos(a)*e,c[1]+Math.sin(a)*e))}});return o}
  function velo(g,n,fondo){var KK=24,EE=6,prev=1;g.globalAlpha=ancha?.96:.92;g.fillStyle=fondo;g.fillRect(0,0,W,A);g.globalAlpha=1;g.globalCompositeOperation='destination-out';
    for(var k=0;k<=KK;k++){var e=EE*(1-k/KK),obj=k===KK?0:lisa((e-EE/KK/2)/EE),a=prev>0?1-obj/prev:0;prev=obj;var p=poligono(e);if(p.some(function(q){return!q})||a<=0)continue;
      g.globalAlpha=Math.min(1,a);g.fillStyle='#000';g.beginPath();p.forEach(function(q,i){i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)});g.closePath();g.fill()}
    g.globalAlpha=1;g.globalCompositeOperation='source-over'}
  function pintarBase(){var n=noche(),fondo=getComputedStyle(H).getPropertyValue('--bg').trim()||(n?'#030304':'#E3E6EA'),tinta=n?'255,255,255':'17,18,21';
    gB.setTransform(dpr,0,0,dpr,0,0);gB.clearRect(0,0,W,A);todo=true;if(!ancha)return;velo(gB,n,fondo);gB.lineWidth=1;
    E.forEach(function(e){var a=N[e[0]],b=N[e[1]],v=Math.min(a.f,b.f)*(a.av&&b.av?1.45:1);if(v<.02)return;gB.strokeStyle='rgba('+tinta+','+((n?.26:.2)*v).toFixed(3)+')';gB.beginPath();gB.moveTo(a.sx,a.sy);gB.lineTo(b.sx,b.sy);gB.stroke()});
    N.forEach(function(p){if(p.a.length<3||p.f<.05)return;gB.fillStyle='rgba('+tinta+','+(.3*p.f).toFixed(3)+')';gB.beginPath();gB.arc(p.sx,p.sy,1.4,0,7);gB.fill()});
    gB.lineWidth=1.5;CLI.forEach(function(o){var p=N[o.k];gB.fillStyle=fondo;gB.strokeStyle=n?'rgba(235,235,245,.42)':'rgba(17,18,21,.38)';gB.beginPath();gB.arc(p.sx,p.sy,4.5,0,7);gB.fill();gB.stroke()});
    todo=true}

  // ---- lo que se mueve: la línea pintada que se apaga sola, el punto con su luz, el cliente que late al salir y la recepción que se enciende al llegar ----
  function aro(x,z,r){var o=[];for(var k=0;k<24;k++){var a=k/24*Math.PI*2,q=pro(x+Math.cos(a)*r,z+Math.sin(a)*r);if(!q)return null;o.push(q)}return o}
  function vivos(){var R=[],V=[];P.forEach(function(p){if(!p.pts)return;var h=p.hu.map(function(u){if(u.k!==camVer){var q=pro(u.x,u.z)||{x:-1e4,y:-1e4};u.sx=q.x;u.sy=q.y;u.k=camVer}return u}),
      e=p.s>=p.pts[p.pts.length-1][2],i=Math.min(p.pts.length-1,Math.floor(p.s/.35)),q=pro(p.pts[i][0],p.pts[i][1]),b=q?{x0:q.x-24,y0:q.y-24,x1:q.x+24,y1:q.y+24}:{x0:0,y0:0,x1:0,y1:0};
      h.forEach(function(u){b.x0=Math.min(b.x0,u.sx-6);b.x1=Math.max(b.x1,u.sx+6);b.y0=Math.min(b.y0,u.sy-6);b.y1=Math.max(b.y1,u.sy+6)});R.push(b);V.push({h:h,q:q,a:e?Math.max(0,1-(ahora-p.lt)/.7):1})});
    var U=pulsos.map(function(u){var age=ahora-u.t,r=u.ch?Math.min(1,age/1.4):Math.min(1,age/1.6),pp=u.ch?null:aro(u.x,u.z,.55+2.4*(1-Math.pow(1-r,3))),c=pro(u.x,u.z);if(!c)return null;
      var b={x0:c.x-26,y0:c.y-26,x1:c.x+26,y1:c.y+26};if(pp)pp.forEach(function(q){b.x0=Math.min(b.x0,q.x-3);b.x1=Math.max(b.x1,q.x+3);b.y0=Math.min(b.y0,q.y-3);b.y1=Math.max(b.y1,q.y+3)});R.push(b);return{u:u,age:age,r:r,pp:pp,c:c}}).filter(Boolean);
    return{R:R,V:V,U:U}}
  function dibujar(){var n=noche(),v=vivos(),B=todo?[{x0:0,y0:0,x1:W,y1:A}]:antes.concat(v.R);todo=false;antes=v.R;gV.setTransform(dpr,0,0,dpr,0,0);
    B.forEach(function(b){gV.clearRect(Math.floor(b.x0),Math.floor(b.y0),Math.ceil(b.x1-b.x0)+1,Math.ceil(b.y1-b.y0)+1)});
    gV.save();gV.beginPath();B.forEach(function(b){gV.rect(Math.floor(b.x0),Math.floor(b.y0),Math.ceil(b.x1-b.x0)+1,Math.ceil(b.y1-b.y0)+1)});gV.clip();gV.lineCap='butt';gV.lineJoin='round';
    // la línea pintada: brilla al pasar el pedido y queda un rastro tenue que se apaga en unos segundos (tramos de a 4 puntos que no se pisan)
    v.V.forEach(function(p){var h=p.h;for(var pasada=0;pasada<2;pasada++)for(var i=1;i<h.length;i+=4){var j=Math.min(h.length-1,i+3),age=ahora-h[i].t,br=Math.pow(Math.max(0,1-age/3.2),1.5),al;
      if(pasada===0){if(br<=0)continue;al=br*(n?.24:.18);gV.lineWidth=ancha?7:8}else{al=Math.max(br,.3*(1-age/8));gV.lineWidth=ancha?2:2.4}
      if(al<=.01)continue;gV.globalAlpha=al;gV.strokeStyle=NAR;gV.beginPath();gV.moveTo(h[i-1].sx,h[i-1].sy);for(var k=i;k<=j;k++)gV.lineTo(h[k].sx,h[k].sy);gV.stroke()}});
    // el cliente del que sale un pedido late una vez; la recepción se llena de naranja y su onda corre por el piso
    v.U.forEach(function(w){var u=w.u,c=w.c;if(u.ch){var e=1-Math.pow(1-w.r,3);gV.globalAlpha=(1-e)*.8;gV.strokeStyle=NAR;gV.lineWidth=1.5;gV.beginPath();gV.arc(c.x,c.y,4.6+11*e,0,7);gV.stroke();
        gV.globalAlpha=Math.max(0,1-w.age/2.4);gV.fillStyle=NAR;gV.beginPath();gV.arc(c.x,c.y,4.6,0,7);gV.fill();return}
      var d=aro(u.x,u.z,.55);gV.globalAlpha=Math.max(0,1-w.age/4.2)*.9;gV.fillStyle=NAR;if(d){gV.beginPath();d.forEach(function(q,i){i?gV.lineTo(q.x,q.y):gV.moveTo(q.x,q.y)});gV.closePath();gV.fill()}
      if(w.pp&&w.r<1){gV.globalAlpha=(1-w.r)*.85;gV.strokeStyle=NAR;gV.lineWidth=1.6;gV.beginPath();w.pp.forEach(function(q,i){i?gV.lineTo(q.x,q.y):gV.moveTo(q.x,q.y)});gV.closePath();gV.stroke()}});
    // el pedido: el punto del logo, con su luz
    v.V.forEach(function(p){var q=p.q;if(!q||p.a<=0)return;var r=gV.createRadialGradient(q.x,q.y,0,q.x,q.y,22);r.addColorStop(0,'rgba(255,122,26,'+(n?.45:.32)+')');r.addColorStop(1,'rgba(255,122,26,0)');
      gV.globalAlpha=p.a;gV.fillStyle=r;gV.beginPath();gV.arc(q.x,q.y,22,0,7);gV.fill();gV.fillStyle=NAR;gV.strokeStyle='#fff';gV.lineWidth=1.6;gV.beginPath();gV.arc(q.x,q.y,4.6,0,7);gV.fill();gV.stroke()});
    gV.restore();gV.globalAlpha=1;cuadros++}

  // ---- cuándo dibuja: solo con la portada a la vista y la pestaña abierta; 30 cuadros por segundo alcanzan ----
  function intro(){try{return+(window.__olumiHist.est[1])||0}catch(e){return 0}}
  function revisar(dt){var m=motor(),obj=1;
    if(m&&!usaMotor){if(quieto||alfa<.04){usaMotor=true;camKey=''}else obj=0}
    if(usaMotor)obj=lisa(1-intro()*1.25);
    alfa=quieto?1:alfa+(obj-alfa)*(1-Math.exp(-(dt||0)/.3));var a=alfa.toFixed(3);if(cvB.style.opacity!==a){cvB.style.opacity=cvV.style.opacity=a;caja.style.setProperty('--alfa',a)}
    var cam=camara();if(cam){for(var k in CH)ubicar(CH[k]);pintarBase()}return cam}
  function cuadro(t){raf=0;if(op<=.01||D.hidden)return;raf=requestAnimationFrame(cuadro);if(tAnt&&t-tUlt<31)return;tUlt=t;var dt=tAnt?Math.min(.1,(t-tAnt)/1000):0;tAnt=t;
    revisar(dt);paso(dt);dibujar()}
  function andar(){if(quieto){revisar(0);dibujar();return}if(op>.01&&!D.hidden&&!raf){tAnt=0;raf=requestAnimationFrame(cuadro)}}
  function desplazar(){var o=1-lisa(scrollY/(innerHeight*(ancha?.5:.42)));if(Math.abs(o-op)>.004||(o<=.01)!==(op<=.01)){op=o;caja.style.opacity=o<=.01?'0':o.toFixed(3);caja.style.visibility=o<=.01?'hidden':'';if(pild){pild.style.opacity=caja.style.opacity;pild.style.visibility=caja.style.visibility}}andar()}
  // con «reducir movimiento»: el mismo plano, con dos pedidos a mitad de camino, quieto
  function quieta(){if(!quieto)return;ahora=10;P.forEach(function(p,i){nuevo(p);if(!p.pts)return;var L=p.pts[p.pts.length-1][2],i1;p.s=L*[.74,.38,.16][i%3];i1=Math.floor(p.s/.35);p.hu=[];
      for(var k=Math.max(0,i1-60);k<=i1;k+=2)p.hu.push({x:p.pts[k][0],z:p.pts[k][1],t:ahora-(i1-k)*.06,k:-1});chapa(p.o,p.cli,true);p.ch=0});pulsos=[];revisar(0);todo=true;dibujar()}
  function arrancar(){P=[];for(var i=0;i<(ancha?3:2);i++)P.push({pts:null,espera:quieto?0:.4+i*3.1,hu:[]});pulsos=[];ahora=0;for(var k in CH)CH[k].classList.remove('v')}
  var rT=0,ant='';function re(){clearTimeout(rT);rT=setTimeout(function(){var c=caja.getBoundingClientRect(),k=Math.round(c.width)+'x'+Math.round(c.height/40);
    if(k!==ant){ant=k;if(sembrar()){arrancar();quieta()}}else{medir();pintarBase();if(quieto)dibujar()}desplazar()},160)}
  if('ResizeObserver' in window)new ResizeObserver(re).observe(caja);else addEventListener('resize',re);
  addEventListener('scroll',desplazar,{passive:true});D.addEventListener('visibilitychange',andar);
  new MutationObserver(function(){pintarBase();todo=true;if(quieto||!raf)dibujar()}).observe(H,{attributes:true,attributeFilter:['class']});
  new MutationObserver(function(){if(quieto&&motor()){revisar(0);todo=true;dibujar()}andar()}).observe(cine,{attributes:true,attributeFilter:['class']});
  // el título aterriza y la placa entra: cuando terminan, se vuelve a medir dónde está el texto
  setTimeout(re,1400);if(D.fonts&&D.fonts.ready)D.fonts.ready.then(re);
  re();window.__redB={get est(){return{W:W,A:A,nodos:N.length,tramos:E.length,clientes:CLI.length,pedidos:P.length,andando:P.filter(function(p){return!!p.pts}).length,llegadas:llegadas,total:cuenta.total,
    ok:N.filter(function(n){return n.ok}).length,cuadros:cuadros,motor:usaMotor,alfa:+alfa.toFixed(2),op:+op.toFixed(2),raf:!!raf,quieto:quieto,puerta:puerta(),pasillo:N.length?pasilloLibre():null}},pro:function(x,z){return pro(x,z)}};
})();
