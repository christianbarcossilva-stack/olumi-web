// el primer pantallazo de la web de Olumi en todas las plataformas, de día y de noche, en los seis idiomas y con «reducir movimiento», con la CSP del sitio
// (la de servidor/propio/sitio.inc, con su nonce en cada <script> como hace el servidor). Revisa errores, violaciones de la CSP, atributos on…=, scroll al costado,
// textos que se pisan o se cortan en el inicio y lo que quedó en castellano. Francés, chino e hindi son borrador (la página ofrece es, en y pt): se prueban igual.
// uso: OUT=/carpeta [ANCHOS=1920,1440,1024,820,390] [IDIOMAS=es,en,pt,fr,zh,hi] [TEMAS=noche,dia] [TRES=es (con maqueta)] [PAG=/olumi/] node plataformas.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const RAIZ=path.resolve(__dirname,'../../../..'),OUT=process.env.OUT||'/tmp/olumi-plat',PAG=process.env.PAG||'/olumi/',PORT=8823,N='pruebanonce';fs.mkdirSync(OUT,{recursive:true});
const lista=(k,d)=>(process.env[k]||d).split(',').filter(Boolean),ANCHOS=lista('ANCHOS','1920,1440,1024,820,390').map(Number),IDI=lista('IDIOMAS','es,en,pt,fr,zh,hi'),TEMAS=lista('TEMAS','noche,dia'),TRES=lista('TRES','es');
const ALTO={1920:1080,1440:900,1024:768,820:1180,390:844};
const CSP=fs.readFileSync(path.join(RAIZ,'servidor/propio/sitio.inc'),'utf8').split('\n').filter(l=>/^set \$ut_csp /.test(l)).map(l=>l.match(/"(.*)"/)[1].replace('$ut_csp; ','').replace('$ut_csp','')).join('; ').replace(/\$request_id/g,N).replace(/\$host/g,'localhost:'+PORT);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.bin':'application/octet-stream','.wasm':'application/wasm','.woff2':'font/woff2','.ktx2':'image/ktx2','.hdr':'application/octet-stream'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';const f=path.join(RAIZ,u);let st;try{st=fs.statSync(f)}catch(e){}
  if(!st||!f.startsWith(RAIZ)){r.writeHead(404);return r.end()}if(st.isDirectory()){r.writeHead(302,{Location:u+'/'});return r.end()}
  const h={'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store','Content-Security-Policy':CSP};
  if(f.endsWith('.html')){let t=fs.readFileSync(f,'utf8').replace(/<script/g,`<script nonce="${N}"`);if(/[?&]borrador=1/.test(q.url)||/borrador/.test(q.headers.referer||''))t=t.replace('data-langs="es,en,pt"','data-langs="es,en,pt,fr,zh,hi"');r.writeHead(200,h);return r.end(t)}
  r.writeHead(200,h);fs.createReadStream(f).pipe(r)});
const DIC=Object.fromEntries(['en','pt','fr','zh','hi'].map(l=>[l,JSON.parse(fs.readFileSync(path.join(RAIZ,'i18n/web',l+'.json'),'utf8')).t]));   // lo que en ese idioma se escribe igual (fr «WhatsApp de Barraca Norte») no cuenta
const ES=['Tu empresa,','virtual y viva.','Del WhatsApp del cliente al informe firmado.','Probar 30 días gratis','Pedir una demo','Visitas cerradas hoy','Un día en tu empresa','Bajar: un día en tu empresa','WhatsApp de Barraca Norte','Lo toma Diego','En camino','Firmado','Retira los materiales del depósito','Informe en PDF enviado','La cámara del portón no da imagen','Llega a las 10:30'];
(async()=>{await new Promise(ok=>srv.listen(PORT,ok));const b=await chromium.launch({args:['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});let mal=0;const res=[];
 const casos=[];for(const L of IDI)for(const w of ANCHOS)for(const t of TEMAS)casos.push({L,w,t});casos.push({L:'es',w:1440,t:'noche',q:1},{L:'es',w:390,t:'noche',q:1},{L:'es',w:820,t:'dia',q:1});
 for(const k of casos){const mov=k.w<=860,tres=TRES.includes(k.L)&&!mov,nom=`${k.L}-${k.w}-${k.t}${k.q?'-quieto':''}`;
  const c=await b.newContext({viewport:{width:k.w,height:ALTO[k.w]||900},deviceScaleFactor:1,isMobile:mov,hasTouch:mov,colorScheme:'dark',locale:'es-UY',reducedMotion:k.q?'reduce':'no-preference'});
  const p=await c.newPage(),err=[],csp=[];p.on('pageerror',e=>err.push(e.message.slice(0,200)));p.on('console',m=>{const x=m.text();if(/^CSPV/.test(x))csp.push(x);else if(m.type()==='error'&&!/ERR_|Failed to load resource/.test(x))err.push(x.slice(0,200))});
  await p.addInitScript(t=>{try{localStorage.setItem('olumi.web.tema',t)}catch(_){}document.addEventListener('securitypolicyviolation',e=>console.error('CSPV '+e.effectiveDirective+' '+(e.blockedURI||'-')+' '+(e.sample||'')));
    window.__cls=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch(_){}},k.t);
  await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());if(!tres)await p.route('**/motor/**',r=>r.abort());
  await p.goto(`http://localhost:${PORT}${PAG}?idioma=${k.L}${['fr','zh','hi'].includes(k.L)?'&borrador=1':''}`,{waitUntil:'load'});
  if(tres){await p.waitForFunction(()=>document.getElementById('cine').classList.contains('ready'),null,{timeout:150000}).catch(()=>err.push('(la maqueta no llegó)'));
    for(let i=0;i<120;i++){await p.waitForTimeout(300);if(!(await p.evaluate(()=>{try{return __olumiHist.anda||document.getElementById('ofi').contentWindow.__maqueta.motor.dirty}catch(e){return false}})))break}}
  await p.waitForTimeout(tres?3500:5000);
  const r=await p.evaluate(ES=>{const D=document,R=[],add=(n,r)=>{if(r&&r.width>1&&r.height>1)R.push([n,r])},vis=e=>e&&getComputedStyle(e).display!=='none'&&+getComputedStyle(e).opacity>0;
    const rg=D.createRange();rg.selectNodeContents(D.querySelector('.hc-l'));{const q=rg.getBoundingClientRect();add('lumi',new DOMRect(q.left,q.top+q.height*.19,q.width,q.height*.61))}   // la tinta de «lumi», no su renglón (como cajas() en inicio.js)
    D.querySelectorAll('.hc h1 .ln').forEach((e,i)=>{const r=D.createRange();r.selectNodeContents(e);add('h1-'+i,r.getBoundingClientRect())});
    [['lede','.hc .lede'],['cta','.hc .cta'],['pila','#pila'],['hora','.hc-reloj'],['baja','.ch.hero .baja'],['barra','#top .wrap'],['placaM','.pila-m'],['ver3d','#cine .ver3d']].forEach(([n,q])=>{const e=D.querySelector(q);if(vis(e))add(n,e.getBoundingClientRect())});
    const pis=[];for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i][1],b=R[j][1],w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
      if(w>2&&h>2&&!/^h1-0×h1-1$/.test(R[i][0]+'×'+R[j][0]))pis.push(R[i][0]+'×'+R[j][0]+' '+Math.round(w)+'x'+Math.round(h))}
    const fuera=R.filter(([n,r])=>r.left<-1||r.right>innerWidth+1).map(([n])=>n),bajo=R.filter(([n,r])=>!['baja','placaM','ver3d'].includes(n)&&r.bottom>innerHeight+1).map(([n])=>n);
    const cort=[...D.querySelectorAll('.hc h1 .ln,.hc .lede,.hc .btn,.pila .pa-tx b,.pila .pa-tx small,.pila-m .pa-tx b,.hc-reloj,.pa-cab,.pa-cuenta small,.baja span')].filter(e=>vis(e)&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.trim().slice(0,30));
    const on=[...D.querySelectorAll('*')].filter(e=>[...e.attributes].some(a=>/^on/i.test(a.name))).map(e=>e.tagName);
    const tx=[...D.querySelectorAll('.hc h1 .ln,.hc .lede,.hc .btn,.pila .pa-tx b,.pila .pa-tx small,.pa-cuenta small,.baja span,.pila-m .pa-tx b,.pila-m .pa-tx small')].map(e=>e.textContent.trim()).concat([D.querySelector('.ch.hero .baja').getAttribute('aria-label')]);
    return{pisan:pis,fuera,bajo,cort,on,es:tx.filter(t=>ES.includes(t)),lang:D.documentElement.lang,sw:D.documentElement.scrollWidth-innerWidth,cls:+window.__cls.toFixed(3),hd:window.__hd&&__hd.est.fuente,h1:D.querySelector('.hc h1').textContent}},ES);
  await p.screenshot({path:`${OUT}/${nom}.png`,timeout:180000});
  r.es=k.L==='es'?[]:r.es.filter(t=>DIC[k.L][t]!==t);const noEs=r.es.length,malo=r.pisan.length||r.fuera.length||r.bajo.length||r.cort.length||r.on.length||noEs||r.sw>0||err.length||csp.length||r.lang!==k.L||r.cls>.1;if(malo)mal++;
  res.push(`${malo?'✗':'✓'} ${nom}${tres?' (3D)':''} · «${r.h1}» · CLS ${r.cls}`+(malo?' · '+JSON.stringify({pisan:r.pisan,fuera:r.fuera,bajo:r.bajo,cort:r.cort,on:r.on,es:r.es,lang:r.lang,sw:r.sw,err,csp}):''));console.log(res[res.length-1]);await c.close()}
 await b.close();srv.close();console.log(mal?`plataformas: ${mal} de ${res.length} MAL`:`plataformas: ${res.length} de ${res.length}, todo bien`);process.exit(mal?1:0)})();
