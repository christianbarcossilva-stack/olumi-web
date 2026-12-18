// prueba del inicio B: abre la portada, espera la maqueta (o la foto) y saca capturas del inicio a lo largo de unos segundos.
// uso: OUT=/tmp/b W=1440 H=900 [MOVIL=1] [TEMA=dia|noche] [REDUCE=1] [SIN3D=1] [TOQUE=1 (teléfono: toca «Ver en 3D»)] [VECES=3] [CADA=2500] node prueba-b.js
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const srv=require('../prueba/srv.js');
const RAIZ=path.resolve(__dirname,'../../../..'),PAG=process.env.PAG||'/nuevo/olumi-b/',OUT=process.env.OUT||'/tmp/inicio-b',W=+(process.env.W||1440),HH=+(process.env.H||900),MOV=!!process.env.MOVIL,PORT=+(process.env.PUERTO||8794);
fs.mkdirSync(OUT,{recursive:true});const nom=process.env.NOM||`${W}x${HH}${process.env.TEMA?'-'+process.env.TEMA:''}${process.env.REDUCE?'-quieto':''}${process.env.SIN3D?'-sin3d':''}`;
(async()=>{const s=await srv([...(process.env.SITIO?[process.env.SITIO]:[]),RAIZ],PORT);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});
 const c=await b.newContext({viewport:{width:W,height:HH},deviceScaleFactor:1,isMobile:MOV,hasTouch:MOV,colorScheme:'dark',locale:'es-UY',reducedMotion:process.env.REDUCE?'reduce':'no-preference'});
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,300)));p.on('console',m=>{if(m.type()==='error'&&!/fonts\.g|net::ERR/.test(m.text()))errs.push('C:'+m.text().slice(0,200))});
 await p.route('**/fonts.g*/**',r=>r.abort());if(process.env.SIN3D)await p.route('**/motor/**',r=>r.abort());
 if(process.env.TEMA)await p.addInitScript(t=>{try{localStorage.setItem('olumi.web.tema',t)}catch(_){}},process.env.TEMA);
 await p.addInitScript(()=>{window.__cls=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch(_){}});
 const t0=Date.now();await p.goto(`http://localhost:${PORT}${PAG}`,{waitUntil:'load'});const carga=Date.now()-t0;
 const fcp=await p.evaluate(()=>{const e=performance.getEntriesByName('first-contentful-paint')[0];return e?Math.round(e.startTime):null});
 if(process.env.CARGA){await p.waitForTimeout(1500);await p.screenshot({path:`${OUT}/${nom}-a.png`,timeout:120000})}
 if(MOV&&process.env.TOQUE){await p.tap('#cine .ver3d').catch(()=>{})}
 if(!process.env.SIN3D&&(!MOV||process.env.TOQUE)){await p.waitForFunction(()=>document.getElementById('cine').classList.contains('ready'),null,{timeout:150000}).catch(()=>console.log('(sin maqueta)'));
   for(let i=0;i<240;i++){await p.waitForTimeout(300);const q=await p.evaluate(()=>{try{return __olumiHist.anda||document.getElementById('ofi').contentWindow.__maqueta.motor.dirty}catch(e){return false}});if(!q)break}}
 const veces=+(process.env.VECES||3),cada=+(process.env.CADA||2600);
 for(let i=0;i<veces;i++){await p.waitForTimeout(cada);await p.screenshot({path:`${OUT}/${nom}-${i}.png`,timeout:180000})}
 const e=await p.evaluate(()=>({red:window.__redB&&__redB.est,sw:document.documentElement.scrollWidth-innerWidth,cls:+window.__cls.toFixed(4),tk:document.getElementById('tk3').classList.contains('v')}));
 if(process.env.BAJA){await p.evaluate(()=>scrollTo({top:innerHeight*.6,behavior:'instant'}));await p.waitForTimeout(2500);await p.screenshot({path:`${OUT}/${nom}-baja.png`,timeout:180000});console.log('baja',JSON.stringify(await p.evaluate(()=>__redB.est)))}
 console.log(nom,'carga',carga,'ms · FCP',fcp,'ms ·',JSON.stringify(e),'· errores',JSON.stringify(errs));await b.close();s.close()})();
