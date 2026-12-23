// graba la película de la historia (olumi/img/viaje/): el recorrido de la cámara, cuadro por cuadro, con la maqueta en vivo de la misma página. La ven las compus con Windows
// (y toda la que no sea Mac): ahí la maqueta en vivo congela la placa. Si cambian la escena, las tomas, las horas o el motor de la web, se vuelve a grabar y se sube VPEL en v7.js.
// uso: node pelicula.js CARPETA [hora …]   (deja los cuadros crudos; se puede cortar y seguir) y después: python3 pelicula.py CARPETA   (los mezcla, los achica y los deja en su lugar)
const {chromium}=require('playwright');const srv=require('./srv.js');const fs=require('fs'),path=require('path');
const RAIZ=path.resolve(__dirname,'../../../..'),CRU=process.argv[2]||'/tmp/viaje',PPT=20;fs.mkdirSync(CRU,{recursive:true});
(async()=>{const s=await srv([RAIZ],0),b=await chromium.launch({args:['--use-gl=angle','--use-angle='+(process.env.ANGLE||'swiftshader'),'--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const c=await b.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1,colorScheme:'dark'}),p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message.slice(0,200)));
 await p.route(/^https?:\/\/(?!localhost|127)/,r=>r.abort());await p.addInitScript(()=>{try{localStorage.setItem('olumi.web.tema','noche')}catch(_){}});
 await p.goto('http://localhost:'+s.address().port+'/olumi/?3d=1',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.getElementById('cine').classList.contains('ready'),null,{timeout:240000});await p.waitForTimeout(15000);
 // cada hora de una sola vez (al cambiarla el motor recalcula la luz de los ambientes, y eso es lo lento); la mezcla de una hora con otra la hace pelicula.py
 const H=await p.evaluate(()=>__olumiHist.horas()),N=H.length,V=new Map();const va=(h,t,q)=>{if(!V.has(h))V.set(h,new Map());V.get(h).set(t+'-'+q,[t,q])};
 for(let t=0;t<N-1;t++)for(let q=0;q<=PPT;q++)for(const d of t?[0]:[0,1]){const a=H[t][d],b=H[t+1][0];if(a===b||q<PPT)va(a,t,q);if(a!==b&&q)va(b,t,q)}
 fs.writeFileSync(path.join(CRU,'horas.json'),JSON.stringify({H,PPT}));const quiero=process.argv.slice(3);
 for(const [h,L] of V){if(quiero.length&&!quiero.includes(h))continue;let g=0;
  for(const [nom,[t,q]] of L){const f=path.join(CRU,h+'_'+nom+'.webp');if(fs.existsSync(f))continue;await p.evaluate(([s,h])=>__olumiHist.pose(s,h),[t+.2+.6*q/PPT,h]);
   let n=0,i=0;const lim=g?900:4000;for(;i<lim&&n<3;i++){await p.waitForTimeout(150);n=await p.evaluate(()=>{const m=document.getElementById('ofi').contentWindow.__maqueta.motor;return m.dirty||(m.luz&&m.luz.listo<1)})?0:n+1}
   const u=await p.evaluate(()=>{const m=document.getElementById('ofi').contentWindow.__maqueta.motor;if(m.post)m.post.dibujar(m.scene,m.cam);else m.renderer.render(m.scene,m.cam);return m.canvas.toDataURL('image/webp',.96)});
   const B=Buffer.from(u.split(',')[1],'base64');fs.writeFileSync(f,B);g++;console.log(h,nom,Math.round(B.length/1024)+' KB',(i*.15).toFixed(0)+' s'+(n<3?' SIN TERMINAR':''))}}
 await b.close();s.close()})();
