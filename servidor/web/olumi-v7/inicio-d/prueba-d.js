// prueba del inicio D: abre la portada, espera la maqueta (o la foto), congela el ciclo en distintos momentos (__hd.ver) y saca capturas; revisa que nada se pise,
// que no haya scroll al costado, texto cortado, errores ni saltos (CLS).
// uso: OUT=/tmp/d W=1440 H=900 [FUNNEL=1 (toca «Funnel Display»)] [MOVIL=1] [TEMA=dia|noche] [REDUCE=1] [SIN3D=1] [TOQUE=1 (teléfono: toca «Ver en 3D»)] [LOC=en-US] [MOM=2,6,9.5,13,17] [BAJA=1 (baja a la historia)] [NOM=…] node prueba-d.js
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const srv=require('../prueba/srv.js');
const RAIZ=path.resolve(__dirname,'../../../..'),PAG=process.env.PAG||'/nuevo/olumi-d/',OUT=process.env.OUT||'/tmp/inicio-d',W=+(process.env.W||1440),HH=+(process.env.H||900),MOV=!!process.env.MOVIL,PORT=+(process.env.PUERTO||8796);
fs.mkdirSync(OUT,{recursive:true});const nom=process.env.NOM||`${W}x${HH}${process.env.TEMA?'-'+process.env.TEMA:''}${process.env.REDUCE?'-quieto':''}${process.env.SIN3D?'-sin3d':''}${process.env.LOC?'-'+process.env.LOC:''}`;
(async()=>{const s=await srv([RAIZ],PORT);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});
 const c=await b.newContext({viewport:{width:W,height:HH},deviceScaleFactor:1,isMobile:MOV,hasTouch:MOV,colorScheme:'dark',locale:process.env.LOC||'es-UY',reducedMotion:process.env.REDUCE?'reduce':'no-preference'});
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,300)));p.on('console',m=>{if(m.type()==='error'&&!/fonts\.g|net::ERR/.test(m.text()))errs.push('C:'+m.text().slice(0,200))});
 await p.route('**/fonts.g*/**',r=>r.abort());if(process.env.SIN3D)await p.route('**/motor/**',r=>r.abort());
 if(process.env.TEMA)await p.addInitScript(t=>{try{localStorage.setItem('olumi.web.tema',t)}catch(_){}},process.env.TEMA);
 await p.addInitScript(()=>{window.__cls=0;window.__clsL=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput){window.__cls+=e.value;window.__clsL.push([Math.round(e.startTime),+e.value.toFixed(4),(e.sources||[]).map(s=>s.node&&(s.node.className||s.node.nodeName)).join('|').slice(0,120)])}}).observe({type:'layout-shift',buffered:true})}catch(_){}});
 const t0=Date.now();await p.goto(`http://localhost:${PORT}${PAG}`,{waitUntil:'load'});const carga=Date.now()-t0;
 const fcp=await p.evaluate(()=>{const e=performance.getEntriesByName('first-contentful-paint')[0];return e?Math.round(e.startTime):null});
 if(MOV&&process.env.TOQUE){await p.waitForTimeout(1500);await p.tap('#cine .ver3d').catch(()=>{})}
 if(!process.env.SIN3D&&(!MOV||W>860||process.env.TOQUE)){await p.waitForFunction(()=>document.getElementById('cine').classList.contains('ready'),null,{timeout:150000}).catch(()=>console.log('(sin maqueta)'));
   for(let i=0;i<240;i++){await p.waitForTimeout(300);const q=await p.evaluate(()=>{try{return __olumiHist.anda||document.getElementById('ofi').contentWindow.__maqueta.motor.dirty}catch(e){return false}});if(!q)break}}
 await p.waitForTimeout(+(process.env.ESPERA||4500));
 const revisar=()=>p.evaluate(()=>{const D=document,R=[],add=(n,r)=>{if(r&&r.width>1&&r.height>1)R.push([n,r])},rect=e=>e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect();
   const rg=D.createRange();rg.selectNodeContents(D.querySelector('.hc-l'));add('lumi',rg.getBoundingClientRect());add('o',rect(D.querySelector('.hc-o')));
   D.querySelectorAll('.hc h1 .ln').forEach((e,i)=>{const r=D.createRange();r.selectNodeContents(e);add('h1-'+i,r.getBoundingClientRect())});
   [['kick','.hc .kick'],['lede','.hc .lede'],['cta','.hc .cta'],['pila','#pila'],['hora','.hc-reloj'],['vprev','p.vprev'],['baja','.ch.hero .baja'],['barra','#top .wrap'],['placaM','.pila-m'],['ver3d','#cine .ver3d']].forEach(([n,q])=>{const e=D.querySelector(q);if(e&&+getComputedStyle(e).opacity>0)add(n,rect(e))});
   const pis=[];for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i][1],b=R[j][1],w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>1&&h>1&&!(R[i][0]==='o'&&R[j][0]==='lumi'))pis.push(R[i][0]+'×'+R[j][0]+' '+Math.round(w)+'x'+Math.round(h))}
   const fuera=R.filter(([n,r])=>r.left<-1||r.right>innerWidth+1).map(([n,r])=>n+' '+Math.round(r.left)+'..'+Math.round(r.right));
   const cortado=[...D.querySelectorAll('.pila .pa-tx b,.pila .pa-tx small,.pila-m .pa-tx b,.pila-m .pa-tx small,.hc-reloj,.hd-wa,.pa-cab')].filter(e=>getComputedStyle(e).display!=='none'&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.slice(0,30));
   return{pisan:pis,fuera,cortado,sw:D.documentElement.scrollWidth-innerWidth,cls:+window.__cls.toFixed(4),clsL:window.__clsL.slice(0,6),est:window.__hd&&__hd.est,R:R.map(([n,r])=>n+':'+Math.round(r.left)+','+Math.round(r.top)+'-'+Math.round(r.right)+','+Math.round(r.bottom)).join(' ')}});
 if(process.env.FUNNEL){await p.evaluate(()=>document.querySelector('.hc-letra button[data-l=funnel]').click());await p.waitForFunction(()=>document.fonts.check('700 100px "Funnel Display"'),null,{timeout:30000}).catch(()=>console.log('(no llegó Funnel)'));await p.waitForTimeout(1500);await p.evaluate(()=>__hd.medir())}
 const mom=(process.env.MOM||'').split(',').filter(Boolean).map(Number);
 if(mom.length){for(const m of mom){const e=await p.evaluate(s=>__hd.ver(s),m);await p.waitForTimeout(900);await p.screenshot({path:`${OUT}/${nom}-s${m}.png`,timeout:180000});const e2=await p.evaluate(()=>__hd.est);console.log(nom,'s'+m,JSON.stringify(e),e2.fase!==e.fase||e2.etapa!==e.etapa?'· ojo, después de la captura: '+JSON.stringify(e2):'')}await p.evaluate(()=>__hd.seguir())}
 else{const veces=+(process.env.VECES||2),cada=+(process.env.CADA||3000);for(let i=0;i<veces;i++){await p.screenshot({path:`${OUT}/${nom}-${i}.png`,timeout:180000});console.log(nom,i,JSON.stringify(await p.evaluate(()=>window.__hd&&__hd.est)));if(i<veces-1)await p.waitForTimeout(cada)}}
 if(process.env.BAJA){await p.evaluate(()=>scrollTo({top:innerHeight*1.6,behavior:'instant'}));await p.waitForTimeout(5000);await p.screenshot({path:`${OUT}/${nom}-baja.png`,timeout:180000});console.log('baja',await p.evaluate(()=>document.getElementById('hdRed').style.opacity))}
 const r=await revisar();console.log(nom,'carga',carga,'ms · FCP',fcp,'ms ·',JSON.stringify(r),'· errores',JSON.stringify(errs));await b.close();s.close()})();
