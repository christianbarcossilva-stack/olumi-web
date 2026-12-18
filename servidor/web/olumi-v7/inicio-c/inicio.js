/* Inicio versión C (18/12, vista previa) · «la marca que se mueve».
   El punto naranja de la «o» es el pedido: se despega, dibuja su recorrido por el inicio (líneas rectas con las esquinas redondeadas, por donde no hay texto,
   con la estela que se apaga, como en las descargas), entra a la oficina 3D por la puerta y la oficina se enciende sala por sala; la línea de estado
   cuenta por dónde va (T‑0152: Ticket nuevo → Lo toma Diego → Diego en camino → Firmado, los mismos pasos y horas de la historia) y después vuelve a la «o».
   Cada tanto, tranquilo. Dibuja solo mientras pasa algo (30 cuadros por segundo), con el inicio a la vista y la pestaña abierta; con «reducir movimiento», quieto.
   La maqueta no se toca: se lee dónde cae cada punto con su aPantalla (después de cada dibujo del motor); sin maqueta, de la foto (FOTO, medida con prueba-c.js). */
(function(){
  var D=document,H=D.documentElement,cine=D.getElementById('cine'),hero=cine&&cine.querySelector('.ch.hc'),capa=D.getElementById('hcCapa');if(!hero||!capa)return;
  var cv=capa.querySelector('canvas'),g=cv.getContext('2d'),marca=hero.querySelector('.hc-marca'),pto=marca.querySelector('.pto'),est=D.getElementById('hcEst'),estT=est.querySelector('span'),reloj=D.getElementById('hcHora'),f=D.getElementById('ofi'),bg=cine.querySelector('.bg');
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,NAR='#FF7A1A',noche=function(){return H.classList.contains('n')},ancha=function(){return innerWidth>860};
  // ---- la hora de Montevideo, como el reloj de Ondi ----
  var fmt=null;try{fmt=new Intl.DateTimeFormat('es-UY',reduce?{timeZone:'America/Montevideo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}:{timeZone:'America/Montevideo',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})}catch(e){}
  function hora(){if(!fmt)return;var t=fmt.format(new Date());if(reloj.textContent!==t)reloj.textContent=t}
  hora();setInterval(function(){if(!D.hidden&&vis)hora()},1000);
  // ---- la oficina en metros de la maqueta (escena olumi-web-v7): las salas en el orden en que se encienden desde la recepción, el borde del edificio
  //      (arriba de la fachada, empezando por la puerta), la recepción, dónde va la línea de estado y el centro del brillo.
  //      El pedido llega a la esquina del edificio que le queda más cerca, lo bordea por la fachada hasta la puerta y entra a la recepción ----
  var SAL=[[0,10,6,18,0],[6,10,11.5,18,.2],[0,8.5,26,10,.3],[11.5,10,18,18,.42],[0,0,9,8.5,.5],[18,10,26,18,.62],[9,0,13.5,8.5,.7],[13.5,0,19.5,8.5,.84],[19.5,0,26,8.5,.98]];
  var PER=[[3.5,18],[0,18],[0,0],[26,0],[26,18],[3.5,18]],REC=[3.4,1,13.2],W3=[],iS,iP,iA,iN,iC;
  iS=0;SAL.forEach(function(s){W3.push([s[0],.06,s[1]],[s[2],.06,s[1]],[s[2],.06,s[3]],[s[0],.06,s[3]])});
  iP=W3.length;PER.forEach(function(p){W3.push([p[0],3,p[1]])});iA=W3.length;W3.push(REC);
  iN=W3.length;W3.push([3.4,3.1,12.6]);iC=W3.length;W3.push([13,1.5,9]);
  // sin maqueta, de la foto de la portada (oficina-{noche,dia}{,-m}.webp): dónde cae cada punto, en fracción del lienzo de la foto (sale de prueba-c.js)
  var FOTO={d:{w:1440,h:900,p:[0.5329,0.4011,0.6108,0.4225,0.5939,0.5611,0.5108,0.5365,0.6108,0.4225,0.6837,0.4426,0.6719,0.5841,0.5939,0.5611,0.5367,0.3776,0.8829,0.4717,0.8834,0.4976,0.5329,0.4011,0.6837,0.4426,0.7719,0.4669,0.7663,0.612,0.6719,0.5841,0.5568,0.2548,0.6656,0.2824,0.6528,0.4092,0.5367,0.3776,0.7719,0.4669,0.8834,0.4976,0.8859,0.6474,0.7663,0.612,0.6656,0.2824,0.7213,0.2965,0.7123,0.4254,0.6528,0.4092,0.7213,0.2965,0.7969,0.3157,0.7932,0.4473,0.7123,0.4254,0.7969,0.3157,0.8806,0.337,0.8829,0.4717,0.7932,0.4473,0.5613,0.5127,0.5112,0.4981,0.5587,0.2125,0.8938,0.2955,0.9016,0.6113,0.5613,0.5127,0.5703,0.4535,0.5736,0.4145,0.7087,0.4124]},m:{w:390,h:371,p:[0.2032,0.4971,0.3455,0.525,0.2842,0.709,0.1302,0.6759,0.3455,0.525,0.4795,0.5513,0.4294,0.7402,0.2842,0.709,0.2156,0.4667,0.8525,0.5896,0.8497,0.6239,0.2032,0.4971,0.4795,0.5513,0.6423,0.5832,0.6064,0.7783,0.4294,0.7402,0.2793,0.3106,0.4756,0.3453,0.4275,0.5076,0.2156,0.4667,0.6423,0.5832,0.8497,0.6239,0.8326,0.8269,0.6064,0.7783,0.4756,0.3453,0.5765,0.3631,0.5368,0.5287,0.4275,0.5076,0.5765,0.3631,0.7141,0.3874,0.6861,0.5575,0.5368,0.5287,0.7141,0.3874,0.8672,0.4145,0.8525,0.5896,0.6861,0.5575,0.2057,0.6537,0.1122,0.6339,0.2704,0.2611,0.8829,0.3666,0.85,0.7898,0.2057,0.6537,0.2546,0.568,0.2516,0.5221,0.5224,0.5152]}};
  var M=null,V=null,PX=[],pxOk=0,fuente='';   // PX: cada punto, en píxeles desde la esquina de la ventana de la maqueta (.bg)
  function deMotor(){var r=f.getBoundingClientRect(),b=bg.getBoundingClientRect(),i,s;for(i=0;i<W3.length;i++){V.set(W3[i][0],W3[i][1],W3[i][2]);s=M.aPantalla(V);PX[i]=[r.left-b.left+s.x,r.top-b.top+s.y]}pxOk=1;fuente='3d'}
  function deFoto(){var F=FOTO&&FOTO[ancha()?'d':'m'];if(!F){pxOk=0;return}var bw=bg.offsetWidth,bh=ancha()?bg.offsetHeight:f.offsetHeight,s=Math.max(bw/F.w,bh/F.h),x0=(bw-F.w*s)/2,y0=(bh-F.h*s)/2,i;
    for(i=0;i<W3.length;i++)PX[i]=[x0+F.p[2*i]*F.w*s,y0+F.p[2*i+1]*F.h*s];pxOk=1;fuente='foto'}
  function hay3d(){return !!M&&cine.classList.contains('ready')}
  function proyectar(){try{if(hay3d())deMotor();else if(cine.classList.contains('sin3d'))deFoto();else pxOk=0}catch(e){pxOk=0}}
  // la maqueta: se espera a que v7.js la tenga lista; desde ahí, cada vez que el motor dibuja se vuelve a leer dónde cae la oficina (solo si hace falta)
  var tk=setInterval(function(){var mq=null;try{mq=f.contentWindow.__maqueta}catch(e){}if(mq&&mq.motor&&mq.motor.THREE){clearInterval(tk);M=mq.motor;V=new M.THREE.Vector3();
    try{M.despues.push(function(){if(fase||est.classList.contains('v'))try{if(cine.classList.contains('ready'))deMotor()}catch(e){}})}catch(e){}}},400);
  // ---- el camino: una grilla sobre el inicio donde el texto, los botones, la placa y la barra son paredes; Dijkstra con costo por vuelta (pocas vueltas) ----
  var W=0,A=0,dpr=1,G=12;
  function tam(){var r=cv.getBoundingClientRect();W=r.width;A=r.height;dpr=Math.min(2,devicePixelRatio||1);var w=Math.round(W*dpr),h=Math.round(A*dpr);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}}
  function paredes(){var c=cv.getBoundingClientRect(),o=[],add=function(r,p){if(r.width>1&&r.height>1&&r.bottom>c.top&&r.top<c.bottom)o.push([r.left-c.left-p,r.top-c.top-p,r.right-c.left+p,r.bottom-c.top+p])};
    [].forEach.call(hero.querySelectorAll('.hc-l,.kick,h1 .ln,.lede'),function(e){var rg=D.createRange();rg.selectNodeContents(e);[].forEach.call(rg.getClientRects(),function(r){add(r,16)})});   // renglón por renglón (la caja de un título es todo el ancho)
    [].forEach.call(hero.querySelectorAll('.hc-o,.cta .btn,.hc-placa,.baja'),function(e){add(e.getBoundingClientRect(),16)});
    [].forEach.call(D.querySelectorAll('#top .wrap,.hc-reloj,p.vprev,.ver3d'),function(e){add(e.getBoundingClientRect(),14)});
    o.push([-99,-99,W+99,8],[-99,A-10,W+99,A+99],[-99,-99,8,A+99],[W-8,-99,W+99,A+99]);return o}
  function rutear(S,T,ob){var ox=S[0]%G,oy=S[1]%G,cw=Math.ceil((W-ox)/G)+1,ch=Math.ceil((A-oy)/G)+1,n=cw*ch,bl=new Uint8Array(n),i,j;
    ob.forEach(function(b){var i0=Math.max(0,Math.ceil((b[0]-ox)/G)),i1=Math.min(cw-1,Math.floor((b[2]-ox)/G)),j0=Math.max(0,Math.ceil((b[1]-oy)/G)),j1=Math.min(ch-1,Math.floor((b[3]-oy)/G));for(j=j0;j<=j1;j++)for(i=i0;i<=i1;i++)bl[j*cw+i]=1});
    var cel=function(p){return Math.max(0,Math.min(ch-1,Math.round((p[1]-oy)/G)))*cw+Math.max(0,Math.min(cw-1,Math.round((p[0]-ox)/G)))},s=cel(S),t=cel(T);bl[s]=0;bl[t]=0;
    var DX=[1,0,-1,0],DY=[0,1,0,-1],cost=new Float32Array(n*4).fill(1e9),pr=new Int32Array(n*4).fill(-1),hp=[],hc=[];
    function sube(k,c){var q=hp.length;hp.push(k);hc.push(c);while(q){var p=(q-1)>>1;if(hc[p]<=hc[q])break;var a=hp[p];hp[p]=hp[q];hp[q]=a;a=hc[p];hc[p]=hc[q];hc[q]=a;q=p}}
    function saca(){var k=hp[0],l=hp.pop(),lc=hc.pop();if(hp.length){hp[0]=l;hc[0]=lc;var q=0;for(;;){var a=2*q+1,b=a+1,m=q;if(a<hp.length&&hc[a]<hc[m])m=a;if(b<hp.length&&hc[b]<hc[m])m=b;if(m===q)break;var x=hp[m];hp[m]=hp[q];hp[q]=x;x=hc[m];hc[m]=hc[q];hc[q]=x;q=m}}return k}
    cost[s*4+3]=0;sube(s*4+3,0);var fin=-1;
    while(hp.length){var c0=hc[0],k=saca();if(c0>cost[k])continue;var u=k>>2,d=k&3;if(u===t){fin=k;break}var ux=u%cw,uy=(u-ux)/cw;
      for(var e=0;e<4;e++){if(e===((d+2)&3))continue;var vx=ux+DX[e],vy=uy+DY[e];if(vx<0||vy<0||vx>=cw||vy>=ch)continue;var v=vy*cw+vx;if(bl[v])continue;var nc=c0+1+(e!==d?14:0),kk=v*4+e;if(nc<cost[kk]){cost[kk]=nc;pr[kk]=k;sube(kk,nc)}}}
    if(fin<0)return null;var L=[];for(k=fin;k>=0;k=pr[k])L.push(k);L.reverse();
    var P=[S.slice()];for(i=1;i<L.length-1;i++)if((L[i]&3)!==(L[i+1]&3)){var c=L[i]>>2;P.push([ox+(c%cw)*G,oy+Math.floor(c/cw)*G])}P.push(T.slice());
    // la última esquina se alinea con la llegada (la grilla no pasa justo por ahí)
    if(P.length>2){var q=P[P.length-2],r=P[P.length-3];if(Math.abs(q[0]-r[0])<.5){q[1]=T[1]}else{q[0]=T[0]}}else if(P.length===2&&Math.abs(P[0][0]-T[0])>.5&&Math.abs(P[0][1]-T[1])>.5)P.splice(1,0,[P[0][0],T[1]]);
    return P}
  // puntos cada 3 px, con las esquinas redondeadas (como la línea de la maqueta y la de las descargas)
  function trazo(Q,rad){var o=[],cur=Q[0],k;var linea=function(p,q){var n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/3));for(var i=0;i<n;i++)o.push([p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n])};
    for(k=1;k<Q.length-1;k++){var p=Q[k-1],q=Q[k],s=Q[k+1],l1=Math.hypot(q[0]-p[0],q[1]-p[1]),l2=Math.hypot(s[0]-q[0],s[1]-q[1]);if(l1<.5||l2<.5)continue;var rr=Math.min(rad,l1/2,l2/2),
      a=[q[0]-(q[0]-p[0])/l1*rr,q[1]-(q[1]-p[1])/l1*rr],b=[q[0]+(s[0]-q[0])/l2*rr,q[1]+(s[1]-q[1])/l2*rr],n=Math.max(2,Math.round(rr*1.57/3));linea(cur,a);
      for(var i=0;i<n;i++){var t=i/n,w=1-t;o.push([w*w*a[0]+2*w*t*q[0]+t*t*b[0],w*w*a[1]+2*w*t*q[1]+t*t*b[1]])}cur=b}
    linea(cur,Q[Q.length-1]);o.push(Q[Q.length-1].slice());var L=0;o[0][2]=0;for(k=1;k<o.length;k++){L+=Math.hypot(o[k][0]-o[k-1][0],o[k][1]-o[k-1][1]);o[k][2]=L}return o}
  // ---- el ciclo ----
  var EST=[['Ticket nuevo · 7:42',0],['Lo toma Diego · 7:43',0],['Diego en camino · salió 9:58',0],['Firmado · 10:42',1]];
  var motivo='',congelado=0,fase=0,t0=0,ahora=0,R=null,Ls=0,tpA=null,tpB=null,dyn=[],tdA=[],tdB=[],T0=null,ta=0,tb=0,DUR=3,DUR2=2,r0=10,estA=-1,vis=true,raf=0,tUlt=0,tAnt=0,prox=0,entro=0,listo3d=0;
  function off(){var b=bg.getBoundingClientRect(),c=cv.getBoundingClientRect();return[b.left-c.left,b.top-c.top]}
  function pW(i,o){return[PX[i][0]+o[0],PX[i][1]+o[1]]}
  function centroPto(){var r=pto.getBoundingClientRect(),c=cv.getBoundingClientRect();return[r.left+r.width/2-c.left,r.top+r.height/2-c.top,r.width/2]}
  function empezar(){tam();proyectar();if(!pxOk)return false;var o=off(),p=centroPto(),ob=paredes(),top=Infinity,T=null,k,best=1e9;
    for(k=0;k<4;k++){var q=pW(BORDE[k][0],o),d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<best&&q[0]>4&&q[1]>4&&q[0]<W-4&&q[1]<A-4){best=d;T=q;ent=BORDE[k].slice(1)}}if(!T)return false;
    var rg=D.createRange();rg.selectNodeContents(hero.querySelector('.hc-l'));top=Math.min(hero.querySelector('.hc-o').getBoundingClientRect().top,rg.getBoundingClientRect().top)-cv.getBoundingClientRect().top;
    var S=[p[0],Math.min(p[1]-p[2]-10,top-24)],Q=rutear(S,T,ob);if(!Q)return false;Q.unshift([p[0],p[1]]);
    R=trazo(Q,26);Ls=R[R.length-1][2];tpA=new Float32Array(R.length).fill(-1);tpB=new Float32Array(R.length).fill(-1);tdA=[];tdB=[];T0=T;r0=Math.max(4,p[2]);
    DUR=Math.max(2.4,Math.min(4,(Ls+120)/430));DUR2=Math.max(1.7,Math.min(2.7,(Ls+120)/700));
    fase=1;sAnt=0;t0=ahora;ta=t0+.55+DUR;tb=ta+9.4;estA=-1;marca.classList.remove('llega');void marca.offsetWidth;marca.classList.add('sale');andar();return true}
  function abortar(m){motivo=m||'';fase=0;marca.classList.remove('sale','vuela');est.classList.remove('v');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);R=null;prox=Math.max(prox,ahora+3)}
  // el tramo sobre la maqueta, según dónde cae ahora: de la esquina por la fachada hasta la puerta (por el lado más corto) y adentro, a la recepción.
  // Índices de W3: la esquina de la puerta (0,18), la del fondo (0,0), la otra del fondo (26,0), la otra del frente (26,18)
  var BORDE=[[iP+1,iP],[iP+2,iP+1,iP],[iP+3,iP+4,iP],[iP+4,iP]],ent=null;
  function adentro(o){var Q=[T0];ent.forEach(function(i){Q.push(pW(i,o))});Q.push(pW(iA,o));return trazo(Q,9)}
  function ease(u){u=Math.max(0,Math.min(1,u));return u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2}
  function enLinea(s){var L=R;if(s>Ls&&dyn.length){L=dyn;s-=Ls}var a=0,b=L.length-1;if(s<=0)return L[0];if(s>=L[b][2])return L[b];while(b-a>1){var m=(a+b)>>1;if(L[m][2]<=s)a=m;else b=m}var t=(s-L[a][2])/Math.max(1e-6,L[b][2]-L[a][2]);return[L[a][0]+(L[b][0]-L[a][0])*t,L[a][1]+(L[b][1]-L[a][1])*t]}
  function marcar(tp,td,s0,s1){var lo=Math.min(s0,s1),hi=Math.max(s0,s1),i;for(i=0;i<R.length;i++)if(tp[i]<0&&R[i][2]>=lo&&R[i][2]<=hi)tp[i]=ahora;for(i=0;i<dyn.length;i++){var q=dyn[i][2]+Ls;if(!(td[i]>=0)&&q>=lo&&q<=hi)td[i]=ahora}}
  var sAnt=0;
  function paso(){var t=ahora-t0,o=off();dyn=adentro(o);var Ld=dyn.length?dyn[dyn.length-1][2]:0,L=Ls+Ld,head=null,rad=5,glow=1;
    if(ahora<t0+.55){head=null}   // late en la «o»
    else if(ahora<ta){if(!marca.classList.contains('vuela')){marca.classList.add('vuela');marca.classList.remove('sale')}var u=(ahora-t0-.55)/DUR,s=ease(u)*L;marcar(tpA,tdA,sAnt,s);sAnt=s;head=enLinea(s);rad=r0*.9+(5-r0*.9)*Math.min(1,u*5)}
    else if(ahora<tb){head=pW(iA,o);rad=5+.8*Math.sin((ahora-ta)*3.1);if(sAnt<L){marcar(tpA,tdA,sAnt,L);sAnt=L}}
    else if(ahora<tb+DUR2){var u2=(ahora-tb)/DUR2,s2=(1-ease(u2))*L;marcar(tpB,tdB,s2,sAnt);sAnt=s2;head=enLinea(s2);rad=5+(Math.max(5,r0*.55)-5)*Math.max(0,(u2-.8)/.2);glow=1-Math.max(0,(u2-.85)/.15)}
    else if(fase===1){fase=2;marca.classList.remove('vuela');void marca.offsetWidth;marca.classList.add('llega');prox=ahora+(reduce?1e9:11)}
    // la línea de estado
    var e=ahora<ta?-1:ahora<ta+2.3?0:ahora<ta+4.6?1:ahora<ta+6.9?2:ahora<tb+.4?3:-1;
    if(e!==estA){var antes=estA;estA=e;if(e<0)est.classList.remove('v');else{if(antes<0){estT.textContent=EST[e][0];est.classList.toggle('ok',!!EST[e][1]);est.classList.add('v')}else{estT.classList.add('cambia');setTimeout(function(){estT.textContent=EST[estA<0?3:estA][0];est.classList.toggle('ok',!!EST[estA<0?3:estA][1]);estT.classList.remove('cambia')},220)}}}
    if(est.classList.contains('v'))ponEst(o);
    dibujar(o,head,rad,glow);
    // terminó: la estela ya se apagó
    if(fase===2&&ahora>tb+DUR2+5.5){fase=0;R=null;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);return false}return true}
  function ponEst(o){var p=pW(iN,o),w=est.offsetWidth,h=est.offsetHeight,x=Math.max(12,Math.min(W-12-w,p[0]-w/2)),y=p[1]-h-24,aba=y<(ancha()?96:124);if(aba)y=p[1]+24;
    est.classList.toggle('aba',aba);est.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';est.style.setProperty('--lx',(p[0]-x).toFixed(1)+'px')}
  // la oficina encendida: un brillo de vidrio sobre la maqueta, las salas que se prenden desde la recepción y el borde del edificio que se dibuja
  function luz(t){var a=Math.min(1,Math.max(0,(t-ta)/.5)),b=1-Math.min(1,Math.max(0,(t-(tb-.6))/1.4));return a*b}
  function dibujar(o,head,rad,glow){var n=noche(),i,j,k;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,A);
    var Lz=luz(ahora);if(Lz>0){g.save();if(!ancha()){g.beginPath();g.rect(0,0,W,o[1]+f.offsetHeight-innerHeight*.04);g.clip()}   /* en el teléfono y la tablet de pie, la luz no pasa de la ventana de la maqueta */
      var c=pW(iC,o),c1=pW(iP+2,o),c2=pW(iP+4,o),rr=Math.hypot(c2[0]-c1[0],c2[1]-c1[1])*.62;
      g.globalCompositeOperation=n?'lighter':'source-over';var gr=g.createRadialGradient(c[0],c[1],0,c[0],c[1],rr);gr.addColorStop(0,'rgba(255,140,60,'+((n?.16:.1)*Lz).toFixed(3)+')');gr.addColorStop(1,'rgba(255,140,60,0)');g.fillStyle=gr;g.beginPath();g.arc(c[0],c[1],rr,0,7);g.fill();
      for(k=0;k<SAL.length;k++){var u=Math.min(1,Math.max(0,(ahora-ta-SAL[k][4])/.55))*Lz;if(u<=0)continue;u=u*u*(3-2*u);g.beginPath();for(j=0;j<4;j++){var q=pW(iS+k*4+j,o);if(j)g.lineTo(q[0],q[1]);else g.moveTo(q[0],q[1])}g.closePath();
        g.fillStyle=n?'rgba(255,160,80,'+(.12*u).toFixed(3)+')':'rgba(255,122,26,'+(.1*u).toFixed(3)+')';g.fill();g.lineWidth=1;g.strokeStyle=n?'rgba(255,215,180,'+(.36*u).toFixed(3)+')':'rgba(255,122,26,'+(.5*u).toFixed(3)+')';g.stroke()}
      g.globalCompositeOperation='source-over';
      // el borde, de la puerta para los dos lados
      var pr=ease((ahora-ta-.1)/1.8);if(pr>0){var P=[];for(i=0;i<PER.length;i++)P.push(pW(iP+i,o));var tot=0,Ls2=[0];for(i=1;i<P.length;i++){tot+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);Ls2.push(tot)}
        var tramo=function(d0,d1){g.beginPath();var pri=1;for(var m=1;m<P.length;m++){var A0=Ls2[m-1],A1=Ls2[m];if(A1<d0||A0>d1)continue;var s0=Math.max(d0,A0),s1=Math.min(d1,A1),f0=(s0-A0)/Math.max(1e-6,A1-A0),f1=(s1-A0)/Math.max(1e-6,A1-A0),x0=P[m-1][0]+(P[m][0]-P[m-1][0])*f0,y0=P[m-1][1]+(P[m][1]-P[m-1][1])*f0;
          if(pri){g.moveTo(x0,y0);pri=0}g.lineTo(P[m-1][0]+(P[m][0]-P[m-1][0])*f1,P[m-1][1]+(P[m][1]-P[m-1][1])*f1)}};
        var h=pr*tot/2;g.lineCap='round';g.lineJoin='round';
        for(var pas=0;pas<2;pas++){g.lineWidth=pas?2:8;g.strokeStyle=pas?'rgba(255,122,26,'+(.95*Lz).toFixed(3)+')':'rgba(255,122,26,'+((n?.22:.14)*Lz).toFixed(3)+')';tramo(0,h);g.stroke();tramo(tot-h,tot);g.stroke()}}g.restore()}
    // la línea pintada: brilla al pasar el pedido y se apaga sola; la vuelta, más tenue
    g.lineCap='butt';g.lineJoin='round';
    var pinta=function(pts,tp,base,k0){for(var pas=0;pas<2;pas++)for(var i=1;i<pts.length;i+=5){var t1=tp[i];if(!(t1>=0))continue;var age=ahora-t1,br=Math.pow(Math.max(0,1-age/3.2),1.5),al;
        if(pas===0){if(br<=0)continue;al=br*(n?.24:.17);g.lineWidth=7}else{al=Math.max(br,.3*(1-age/5.5));g.lineWidth=2}al*=k0;if(al<=.01)continue;
        var j2=Math.min(pts.length-1,i+4);g.globalAlpha=al;g.strokeStyle=NAR;g.beginPath();g.moveTo(pts[i-1][0],pts[i-1][1]);for(var m=i;m<=j2;m++)if(tp[m]>=0||m===i)g.lineTo(pts[m][0],pts[m][1]);g.stroke()}};
    if(R){pinta(R,tpA,0,1);pinta(dyn,tdA,0,1);pinta(R,tpB,0,.5);pinta(dyn,tdB,0,.5)}
    g.globalAlpha=1;
    // la llegada: una onda en la recepción
    var ua=(ahora-ta)/1.3;if(ua>0&&ua<1){var pa=pW(iA,o),e2=1-Math.pow(1-ua,3);g.globalAlpha=(1-e2)*.8;g.strokeStyle=NAR;g.lineWidth=1.6;g.beginPath();g.arc(pa[0],pa[1],5+30*e2,0,7);g.stroke();g.globalAlpha=1}
    // el pedido: el punto del logo, con su luz
    if(head){var rg=Math.max(22,rad*2.2),gr2=g.createRadialGradient(head[0],head[1],0,head[0],head[1],rg);gr2.addColorStop(0,'rgba(255,122,26,'+((n?.45:.32)*glow).toFixed(3)+')');gr2.addColorStop(1,'rgba(255,122,26,0)');
      g.fillStyle=gr2;g.beginPath();g.arc(head[0],head[1],rg,0,7);g.fill();g.fillStyle=NAR;g.beginPath();g.arc(head[0],head[1],rad,0,7);g.fill();
      var bo=Math.max(0,Math.min(1,(r0-rad)/(r0-5||1)));if(bo>0){g.globalAlpha=bo;g.strokeStyle='#fff';g.lineWidth=1.6;g.stroke();g.globalAlpha=1}}}
  // 30 cuadros por segundo alcanzan; nada si no se ve
  function puede(){return vis&&!D.hidden&&!cine.classList.contains('bajo')&&scrollY<innerHeight*.25}
  function cuadro(t){raf=0;if(congelado)return;if(!puede()){if(fase)abortar('no se ve');return}raf=requestAnimationFrame(cuadro);if(tUlt&&t-tUlt<31)return;tUlt=t;ahora=t/1000;if(fase&&!paso()){cancelAnimationFrame(raf);raf=0}}
  function andar(){if(!raf&&puede()){tUlt=0;raf=requestAnimationFrame(cuadro)}}
  // cuándo arranca: con la maqueta lista (y su vuelo de entrada terminado) o, si no llega, sobre la foto. Si la maqueta entra en el medio, se empieza de nuevo
  function vigia(){if(congelado)return;ahora=performance.now()/1000;var r=cine.classList.contains('ready');if(r&&!listo3d){listo3d=1;if(fase&&fuente!=='3d')abortar('llegó la maqueta');prox=Math.max(prox,ahora+3.4)}
    if(cine.classList.contains('arma')&&!r&&fase)abortar('se abre la maqueta');
    if(reduce){if(!est.classList.contains('v')){proyectar();if(pxOk){estT.textContent=EST[3][0];est.classList.add('ok','v');tam()}}if(est.classList.contains('v')){proyectar();if(pxOk)ponEst(off())}return}
    if(fase||!puede()||ahora<prox||!entro)return;var hist=window.__olumiHist;if(hist&&hist.anda)return;
    if(!r&&ancha()&&ahora-entro<9)return;   // en la compu la maqueta llega sola: se la espera un rato
    if(!empezar())prox=ahora+2}
  setInterval(vigia,400);
  function alEntrar(){if(entro)return;entro=performance.now()/1000+2.4;prox=entro}
  if(cine.classList.contains('entra'))alEntrar();else new MutationObserver(function(m,ob){if(cine.classList.contains('entra')){alEntrar();ob.disconnect()}}).observe(cine,{attributes:true,attributeFilter:['class']});
  if('IntersectionObserver' in window)new IntersectionObserver(function(e){vis=e[0].isIntersecting;if(vis)hora();andar()}).observe(capa);
  D.addEventListener('visibilitychange',function(){if(D.hidden&&fase)abortar('pestaña oculta')});
  addEventListener('resize',function(){if(fase)abortar('cambió el tamaño');tam()});
  // ---- la placa: se inclina con el puntero y brilla donde está (como las placas de las descargas; solo con mouse y sin «reducir movimiento») ----
  var pl=hero.querySelector('.hc-placa');
  if(pl&&matchMedia('(pointer:fine)').matches&&!reduce){pl.addEventListener('pointermove',function(e){var r=pl.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;pl.classList.add('mueve');
      pl.style.setProperty('--ry',((x-.5)*14).toFixed(2)+'deg');pl.style.setProperty('--rx',((.5-y)*12).toFixed(2)+'deg');pl.style.setProperty('--mx',(x*100).toFixed(1)+'%');pl.style.setProperty('--my',(y*100).toFixed(1)+'%')});
    pl.addEventListener('pointerleave',function(){pl.classList.remove('mueve');pl.style.setProperty('--rx','0deg');pl.style.setProperty('--ry','0deg');pl.style.setProperty('--my','0%')})}
  // ---- la letra de la marca, para comparar (solo en la vista previa: la chapita trae los dos botones) ----
  var LET=[].slice.call(D.querySelectorAll('.hc-letra button'));
  function letra(l){if(l)H.setAttribute('data-marca',l);else H.removeAttribute('data-marca');LET.forEach(function(b){b.setAttribute('aria-pressed',String((b.dataset.l||'')===(l||'')))});try{localStorage.setItem('olumi.web.letraC',l||'')}catch(e){}if(fase)abortar('cambió la letra')}
  if(LET.length){var l0='';try{l0=localStorage.getItem('olumi.web.letraC')||''}catch(e){}letra(/^(funnel)?$/.test(l0)?l0:'');LET.forEach(function(b){b.addEventListener('click',function(){letra(b.dataset.l||'')})})}
  window.__hc={get est(){return{fase:fase,fuente:fuente,px:pxOk,estado:estA,texto:estT.textContent,vis:vis,raf:!!raf,ruta:R?R.length:0,largo:Math.round(Ls),prox:+(prox-ahora).toFixed(1),visible:est.classList.contains('v'),motivo:motivo}},
    ver:function(seg){congelado=0;if(fase)abortar('prueba');ahora=performance.now()/1000;if(!empezar())return false;congelado=1;cancelAnimationFrame(raf);raf=0;var tf=t0+seg;for(var t=t0;t<=tf;t+=1/30){ahora=t;if(fase&&!paso())break}return __hc.est},seguir:function(){congelado=0;andar()},
    ya:function(){prox=0;entro=entro||1;vigia()},medir:function(){var r=f.getBoundingClientRect(),i,s,o=[];for(i=0;i<W3.length;i++){V.set(W3[i][0],W3[i][1],W3[i][2]);s=M.aPantalla(V);o.push(+(s.x/r.width).toFixed(4),+(s.y/r.height).toFixed(4))}return{w:f.offsetWidth,h:f.offsetHeight,p:o}}};
})();
