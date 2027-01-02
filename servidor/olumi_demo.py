#!/usr/bin/env python3
"""Arma las demos de Olumi: la app de hoy de la beta con una base simulada y datos inventados.
  olumi/beta/demo-cliente.html   el portal, como lo ve un cliente
  olumi/beta/demo-relevar.html   un relevamiento con el lugar ya medido, como lo ve el dueño (?ver=a|b, ?tema=oscuro, ?abre=3d|nuevo)

Uso, desde la raíz del repositorio:  python3 servidor/olumi_demo.py      (el pase a clientes la arma solo, con servidor/olumi_pase.py)
- No se edita la demo a mano. Los datos están en servidor/olumi-demo/datos.json (escritos como si hoy fuera su campo «hoy»:
  la demo corre las fechas a la fecha del día) y la base simulada en servidor/olumi-demo/base-simulada.js.
- Abre como la ve un cliente en su portal (rol «cliente» de datos.json), con el cartel «Demo · datos inventados». No guarda nada ni
  instala el guardado sin señal. Nunca nombres reales de clientes: el guion se niega a armarla si aparece alguno.
"""
import json, pathlib, re, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent
F, D = RAIZ / 'servidor' / 'olumi-demo', RAIZ / 'olumi' / 'beta' / 'demo-cliente.html'
REALES = r'phitel|polo oeste|\bstl\b|maosol|humanova|montecon|\btcp\b|giancarlo|christian'   # clientes y gente de verdad

s = (RAIZ / 'olumi' / 'beta' / 'index.html').read_text(encoding='utf8')
datos = json.loads((F / 'datos.json').read_text(encoding='utf8'))
base = (F / 'base-simulada.js').read_text(encoding='utf8')
for nom, t in (('datos.json', json.dumps(datos, ensure_ascii=False)), ('base-simulada.js', base)):
    m = re.search(REALES, t, re.I)
    if m: sys.exit(f'{nom}: aparece un nombre real («{m.group(0)}»). La demo lleva solo datos inventados.')

def rep(a, b, ultimo=False):
    global s
    if ultimo: i = s.rfind(a); s = s[:i] + b + s[i + len(a):] if i >= 0 else sys.exit('No encontré: ' + a); return
    if s.count(a) != 1: sys.exit(f'No encontré una sola vez: {a[:70]}')
    s = s.replace(a, b)
mock = '<script>window.__MOCK=' + json.dumps(datos, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n' + base + '</script>'
rep('<script src="vendor/supabase.js"></script>', mock)
rep('<title>Olumi</title>', '<meta name="robots" content="noindex"><title>Demo portal · Olumi</title>')
rep("navigator.serviceWorker.register('sw.js')", 'navigator.serviceWorker.getRegistration()')   # la demo no instala el guardado sin señal
rep('</body>', '<div id="demoCli" role="note" style="position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9999;'
    'background:#111;color:#fff;font:600 13px/1.3 system-ui,-apple-system,sans-serif;padding:9px 14px;border-radius:99px;box-shadow:0 6px 24px rgba(0,0,0,.25);'
    'white-space:nowrap;pointer-events:none">Demo · así lo ve un cliente · datos inventados</div>\n</body>', ultimo=True)
D.write_text(s, encoding='utf8')
print('Demo armada:', D.relative_to(RAIZ), f'({len(s) // 1024} KB)')

# ---------- los relevamientos con el lugar: una página chica que al abrirse lee la beta de hoy y le cambia la base por la simulada ----------
lugar, C = json.loads((F / 'lugar.json').read_text(encoding='utf8')), 'Clínica Prado'
doc = lambda col, id, **d: {'col': col, 'id': id, 'data': d}
prod = [('Cámara domo 4 MP', 4200, 'unidad'), ('Cámara exterior bullet 4 MP', 4900, 'unidad'), ('Access point de techo', 6800, 'unidad'), ('Cable UTP cat6 (bobina 305 m)', 9900, 'bobina'), ('Ficha RJ45', 25, 'unidad'),
        ('Jack cat6', 190, 'unidad'), ('Patch cord 1 m', 160, 'unidad'), ('Patchera 24 puertos', 2900, 'unidad'), ('Plaqueta para 2 jacks', 95, 'unidad'), ('Rack de piso 24U', 14500, 'unidad'), ('Mano de obra (jornal)', 6500, 'jornal'), ('Grabador de 16 canales con disco', 18900, 'unidad'), ('UPS 1500 VA', 11200, 'unidad'), ('Switch PoE de 48 puertos', 32500, 'unidad'),
        ('Central de alarma de 8 zonas', 7400, 'unidad'), ('Sensor de movimiento', 890, 'unidad'), ('Base para cámara', 420, 'unidad'), ('Caja estanca', 310, 'unidad'), ('Caja exterior para toma', 140, 'unidad'), ('Canaleta 20 × 12', 75, 'metro'),
        ('Cerradura electroimán', 3600, 'unidad'), ('Botón de salida', 480, 'unidad'), ('Fuente 12 V', 950, 'unidad'), ('Batería 12 V 7 Ah', 1250, 'unidad'), ('Regleta con 8 tomas', 1900, 'unidad'), ('Ordenador de cables 1U', 650, 'unidad')]
rel = {'hoy': datos['hoy'], 'admin': False, 'docs': [doc('config', 'empresa', nombre='Instalaciones Demo', setupDone=True, rubros=['cctv', 'cableado', 'accesos']),
       doc('clientes', 'c1', nombre=C, direccion='Bulevar Artigas 1100', departamento='Montevideo', telefono='094 555 666'), doc('clientes', 'c2', nombre='Depósito Cerro', direccion='Camino Cibils 5000', departamento='Montevideo', telefono='091 777 888'),
       *[doc('productos', f'p{i}', nombre=n, precio=p, unidad=u, moneda='UYU') for i, (n, p, u) in enumerate(prod)],
       doc('relevamientos', 'nuevo', titulo='Obra nueva, sin medir', clienteId='c2', servicio='CCTV', fecha=datos['hoy'], estado='relevando', direccion='Camino Cibils 5000', creado=1795953600000, fotos=[], items=[]),
       doc('relevamientos', 'clinica', titulo='Demo, datos inventados', clienteId='c1', servicio='CCTV', fecha=datos['hoy'], estado='relevando', direccion='Bulevar Artigas 1100', creado=1795957200000, fotos=[], items=[], lugar=lugar)]}
m = re.search(REALES, json.dumps(rel, ensure_ascii=False), re.I)
if m: sys.exit(f'demo-relevar: aparece un nombre real («{m.group(0)}»).')
# lo que se toca en la demo no se mezcla con la Olumi de verdad que haya en ese navegador: la memoria es propia y se va al cerrar
# (cada pestaña con la suya: dos demos abiertas a la vez se trababan esperando la misma base; las de ayer se borran solas)
AISLA = """(()=>{const M=new Map(),S={getItem:k=>M.has(k=String(k))?M.get(k):null,setItem(k,v){M.set(String(k),String(v))},removeItem(k){M.delete(String(k))},clear(){M.clear()},key:i=>[...M.keys()][i]??null,get length(){return M.size}};
for(const n of ['localStorage','sessionStorage'])Object.defineProperty(window,n,{value:S,configurable:true});const I=window.indexedDB,K='demo.'+Date.now().toString(36)+'.'+Math.random().toString(36).slice(2,7)+'.';if(I)Object.defineProperty(window,'indexedDB',{configurable:true,value:{open:(n,v)=>I.open(K+n,v),deleteDatabase:n=>I.deleteDatabase(K+n),cmp:(a,b)=>I.cmp(a,b)}});
try{I.databases().then(L=>L.forEach(d=>{const p=d.name.split('.');if(p[0]==='demo'&&parseInt(p[1],36)<Date.now()-864e5)I.deleteDatabase(d.name)})).catch(()=>{})}catch(e){}const q=new URLSearchParams(location.search),v=q.get('ver'),t=q.get('tema');S.setItem('olumi.onb','1');if(v==='a'||v==='b')S.setItem('olumi.relV',v);if(t)S.setItem('crm.theme',t==='oscuro'?'dark':'light')})()"""
ENTRA = """window.__demo={listo:()=>mode==='live'&&liveCol('relevamientos').loaded,abre(id){PRYTAB='relevamientos';RELV='todos';go('proyectos');return rvAbrir(id)}};boot();"""
ABRE = """(()=>{const q=new URLSearchParams(location.search).get('abre'),i=setInterval(async()=>{if(!window.__demo||!__demo.listo())return;clearInterval(i);await __demo.abre(q==='nuevo'?'nuevo':'clinica');if(q==='3d')__rv.haz('3d')},120)})()"""
ALTA = """(async()=>{const N=document.currentScript.nonce||'',S='<scr'+'ipt',X='</scr'+'ipt>',G=S+(N?' nonce="'+N+'"':'')+'>',T=i=>document.getElementById(i).textContent;let h='';try{const r=await fetch('index.html',{cache:'no-cache'});if(r.ok)h=await r.text()}catch(e){}
const firma=n=>{h=h.split(S).map((p,i)=>i?n+p.replace(/^ nonce="[^"]*"/,''):p).join(S)},una=(a,b)=>{const p=h.split(a);if(p.length!==2)throw 0;h=p.join(b)};firma('');try{una(S+' src="vendor/supabase.js">'+X,G+T('base')+X);una("navigator.serviceWorker.register('sw.js')",'navigator.serviceWorker.getRegistration()');una('\\nboot();\\n})();','\\n'+T('entra')+'\\n})();');una('<title>Olumi</title>','<meta name="robots" content="noindex"><title>Demo relevamientos · Olumi</title>')}
catch(e){document.getElementById('va').textContent=h?'La demo quedó vieja: hay que volver a armarla.':'No hay conexión. Probá de nuevo.';return}
h=h.replace('<head>',()=>'<head>'+G+T('aisla')+X);const f=h.lastIndexOf('</body>');h=h.slice(0,f)+G+T('abre')+X+h.slice(f);if(N)firma(' nonce="'+N+'"');document.open();document.write(h);document.close()})()"""   # firma: el servidor pone una clave (nonce) distinta en los scripts de cada página; la de la beta se saca y se pone la de esta, si no el navegador no los corre
txt = lambda i, t: f'<script type="text/plain" id="{i}">' + t.replace('</script', '<\\/script') + '</script>\n'
for a in ('<script src="vendor/supabase.js"></script>', "navigator.serviceWorker.register('sw.js')", '\nboot();\n})();', '<title>Olumi</title>'):
    if (RAIZ / 'olumi' / 'beta' / 'index.html').read_text(encoding='utf8').count(a) != 1: sys.exit(f'demo-relevar: no encontré una sola vez: {a[:60]!r}')
def chica(archivo, titulo, datos, entra, abre):
    m = re.search(REALES + '|balanir', json.dumps(datos, ensure_ascii=False), re.I)
    if m: sys.exit(f'{archivo}: aparece un nombre real («{m.group(0)}»).')
    R = D.with_name(archivo)
    R.write_text('<!doctype html>\n<!-- La arma servidor/olumi_demo.py: no se edita a mano. Lee la beta de hoy al abrirse; datos inventados, no guarda nada -->\n<html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + titulo + ' · Olumi</title><style>:root{color-scheme:light dark}body{margin:0;min-height:100dvh;display:grid;place-items:center;font:600 15px/1.4 system-ui,sans-serif}</style></head><body><p id="va">Abriendo la demo…</p>\n'
        + txt('aisla', AISLA) + txt('base', 'window.__MOCK=' + json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + ';\n' + base) + txt('entra', entra) + txt('abre', abre) + '<script>' + ALTA.replace('Demo relevamientos', titulo) + '</script></body></html>\n', encoding='utf8')
    print('Demo armada:', R.relative_to(RAIZ), f'({R.stat().st_size // 1024} KB)')
chica('demo-relevar.html', 'Demo relevamientos', rel, ENTRA, ABRE)

# ---------- Gestión: cotizar, ganancia real, socios (?ver=cot|mes|gan|equ|emp|ven|mer|soc|par|via|txt|prov|reg|acc|pro, ?tema=oscuro) ----------
sys.path.insert(0, str(F)); import gestion
AVISO = """document.body.insertAdjacentHTML('beforeend','<div role="note" style="position:fixed;right:14px;top:calc(10px + env(safe-area-inset-top));z-index:9999;background:#111;color:#fff;font:600 12px/1.3 system-ui,sans-serif;padding:7px 12px;border-radius:99px;pointer-events:none;opacity:.9">Demo: datos inventados, no guarda</div>');"""
chica('demo-gestion.html', 'Demo Gestión', gestion.armar(datos['hoy']), """window.__demo={listo:()=>mode==='live'&&liveCol('presupuestos').loaded,abre(q){const v=q.get('ver'),f=()=>go(q.get('como')==='tecnico'?'reglas':v==='pro'?'prospectos':gsGes()&&v!=='cot'?'gestion':'cotizador');if(v==='pro')f();else if(v&&v!=='cot')gsMod('gestion').then(M=>{M.estado.tab=v==='min'?'mes':v;f()});else f()}};
/* ?como=vendedor o ?como=tecnico: se entra con ese rol y, como hace el servidor, sin los datos que ese rol no puede leer */
(async()=>{const c=new URLSearchParams(location.search).get('como'),M=window.__MOCK;
{const dia=t=>new Date(t).toLocaleDateString('en-CA'),X=M.docs.filter(x=>x.col==='prospectos').flatMap(x=>x.data.contactos||[]),K=[...new Set(X.map(x=>dia(x.t)))].sort().reverse(),H=[];for(let t=new Date().setHours(12,0,0,0);H.length<K.length;t-=864e5)if(new Date(t).getDay()%6||!H.length)H.push(dia(t));const corre=t=>{const i=K.indexOf(dia(t));return t+Date.parse(H[i]+'T12:00')-Date.parse(K[i]+'T12:00')};for(const x of X)x.t=corre(x.t);const c=M.docs.find(x=>x.col==='config'&&x.id==='prospectos');if(c)c.data.girvo=Date.now()}if(c){const C=await import(new URL('gestion/calculo.js?v=14',location.href).href),G=M.gestion,g=(k,i)=>(G.find(x=>x.col===k&&(!i||x.id===i))||{}).data,P=g('param','empresa'),pv=g('provcat','demo'),m=M.members,yo=m[0].user_id,otro=m.find(x=>x.role===(c==='tecnico'?'tecnico':'ventas')),su=otro.user_id,cambia=x=>JSON.parse(JSON.stringify(x).split(su).join(yo));
const costo=k=>{const x=pv.prods.find(y=>y.k===k);return x&&{c:x.costo*40,calle:(x.pvp||0)*40,cod:x.cod,stock:x.stock,prov:pv.n}};M.members=[{...otro,user_id:yo},...m.filter(x=>x!==otro).map((x,i)=>i?x:{...x,user_id:su})];M.docs=cambia(M.docs);M.gestion=[...(c==='tecnico'?[]:[{col:'venta',id:'empresa',data:C.tarifa(C.enPesos(P,(v,m)=>m==='USD'?v*40:v),costo)},{col:'venta',id:'p-demo',data:C.catalogo(pv,P)},...cambia(G.filter(x=>x.col==='cotiz'&&x.data.vendedor===su))]),...G.filter(x=>x.col==='reglas'&&['todos',otro.role].includes(x.id))]}boot()})();""",
      """(()=>{const q=new URLSearchParams(location.search),i=setInterval(()=>{if(!window.__demo||!__demo.listo())return;clearInterval(i);__demo.abre(q)},120)})()""")
