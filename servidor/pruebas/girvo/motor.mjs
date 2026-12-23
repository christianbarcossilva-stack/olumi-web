// El motor de verdad contra una base de verdad: del formulario al WhatsApp, una ráfaga, lo que no entra y la prueba que no manda.
import assert from 'node:assert/strict'; import { jwt } from './jwt.mjs';
const uid=x=>'00000000-0000-0000-0000-0000000000'+x, A='00000000-0000-0000-0000-00000000000a', B='http://127.0.0.1:8000';
const como=(u)=>async(f,p={})=>{const r=await fetch(B+'/rest/v1/rpc/'+f,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+jwt({sub:uid(u),role:'authenticated',email:u,aal:'aal1'})},body:JSON.stringify(p)});const t=await r.text();if(!r.ok)throw new Error(f+' '+r.status+' '+t);return t?JSON.parse(t):null};
const U=como('c0'), L=como('a1'), T=como('a2'), dorm=ms=>new Promise(r=>setTimeout(r,ms));
const N=(id,bloque,ajustes={},x=0)=>({id,bloque,nombre:id,x,y:0,ajustes}), C=(de,a,salida)=>({de,a,...(salida?{salida}:{})});
await U('auto_empresa_poner',{org:A,datos:{activa:true,numeros:['ventas']}});
await U('auto_clave_poner',{org:A,nombre:'groq',cifrada:'v2:'+'A'.repeat(60)});
const pub=(await L('auto_conexiones')).publica; assert.ok(pub);
// Laura arma: formulario → tabla → código → fecha → lista → WhatsApp por su número
const tabla=await L('auto_tabla_guardar',{tabla:null,org:A,nombre:'Pedidos',columnas:['Nombre','Teléfono','Zona','Precio']}); await L('auto_tabla_sumar',{tabla,filas:[{Nombre:'Vieja',Teléfono:'59899111222',Zona:'Sur',Precio:'1.250,50'}]}); await L('auto_variables',{org:A,nuevas:{horario:'9 a 18'}});
const def={v:1,nodos:[N('f','disparo.formulario',{titulo:'Pedí tu visita',campos:[{l:'Nombre',t:'texto',falta:true},{l:'Teléfono',t:'telefono',falta:true},{l:'Zona',t:'opciones',o:'Norte, Sur'}]}),N('g','tabla.guardar',{tabla:'Pedidos',datos:{Nombre:'{{form.nombre}}','Teléfono':'{{de}}',Zona:'{{form.zona}}',Precio:'300'},columna:'Teléfono',valor:'{{de}}'},300),N('l','tabla.leer',{tabla:'Pedidos',guardar_en:'filas'},600),N('s','lista.trabajar',{lista:'filas',hacer:'sumar',campo:'Precio',guardar_en:'total'},900),N('c','codigo',{codigo:'return datos.total * 2',guardar_en:'doble'},1200),N('w','whatsapp.enviar',{instancia:'ventas',numero:'{{de}}',texto:'Hola {{form.nombre}}, atendemos de {{var.horario}}. {{doble}}'},1500)],enlaces:[C('f','g'),C('g','l'),C('l','s','si'),C('s','c'),C('c','w')]};
const id=await L('auto_flujo_crear',{org:A,nombre:'Visitas',dibujo:def}); await L('auto_cambiar',{flujo:id,prender:true}); await L('auto_cambiar',{flujo:id,nuevo_modo:'real'});
const tok=(await L('auto_flujo',{flujo:id})).token, H=B+'/h/'+tok;
let r=await fetch(H); assert.equal(r.status,200); const h=await r.text(); assert.match(h,/Pedí tu visita/); console.log('CSP',r.headers.get('content-security-policy').slice(0,60));
const form=o=>fetch(H,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(o)});
assert.equal((await form({nombre:'x'})).status,422);
let t0=Date.now(); r=await form({nombre:'Ana',telefono:'099 123 456',zona:'Norte'}); assert.equal(r.status,200); assert.match(await r.text(),/Ya lo recibimos/);
let P; for(let i=0;i<60;i++){await dorm(100);P=(await L('auto_flujo',{flujo:id})).pasos;if(P.some(p=>p.nodo==='w'))break} console.log('seis pasos en',Date.now()-t0,'ms');
for(const p of P)console.log(' ',p.nodo,p.estado,p.detalle.resumen||p.detalle.error);
const evo=await(await fetch(B+'/evo')).json(); assert.equal(evo.length,1); assert.match(evo[0][0],/sendText\/ventas/); assert.match(evo[0][1],/Hola Ana, atendemos de 9 a 18\. 3101/); 
assert.equal((await L('auto_tabla_filas',{tabla})).total,2); await form({nombre:'Ana B',telefono:'099 123 456',zona:'Sur'}); await dorm(1500); assert.equal((await L('auto_tabla_filas',{tabla})).total,2,'cambió la misma fila');
assert.equal((await L('auto_equipo',{org:A})).corridas,2);
// direcciones que no existen y cuerpos grandes
assert.equal((await fetch(B+'/h/'+'0'.repeat(32),{method:'POST',body:'{}'})).status,404); assert.equal((await fetch(H,{method:'POST',headers:{'content-type':'application/json'},body:'{mal'})).status,400); assert.equal((await fetch(H,{method:'POST',body:'x'.repeat(3e6)}).catch(()=>({status:413}))).status,413); assert.equal((await fetch(H,{method:'PUT'})).status,405);
await assert.rejects(T('auto_flujo',{flujo:id}),/sin_permiso/); 
// ráfaga: 60 avisos a la vez, ninguno se pierde ni se repite
const av=await L('auto_flujo_crear',{org:A,nombre:'Ráfaga',dibujo:{v:1,nodos:[N('a','disparo.aviso'),N('b','datos.editar',{valores:{x:'1'}},300),N('c','memoria.guardar',{clave:'n',modo:'poner',valor:'{{texto}}'},600)],enlaces:[C('a','b'),C('b','c')]}}); await L('auto_cambiar',{flujo:av,prender:true}); const t2=(await L('auto_flujo',{flujo:av})).token;
t0=Date.now(); const q=await Promise.all(Array.from({length:60},(_,i)=>fetch(B+'/h/'+t2,{method:'POST',body:JSON.stringify({texto:'m'+i})}).then(x=>x.status))); assert.ok(q.every(x=>x===200)); let c; for(let i=0;i<100;i++){await dorm(150);c=(await L('auto_corridas',{flujo:av,limite:200}));if(c.length===60&&c.every(x=>x.estado==='listo'))break} console.log('ráfaga: 60 mensajes, 120 pasos en',Date.now()-t0,'ms'); assert.equal(c.length,60); assert.ok(c.every(x=>x.pasos===3&&x.estado==='listo'));
// probar, probar el borrador y charlar con errores en palabras
const pr=await L('auto_probar',{flujo:id,texto:'Hola',borrador:false}); await dorm(2500); const pp=await L('auto_corrida',{corrida:pr}); assert.ok(pp.length>=5,'la prueba corre: '+pp.length); assert.ok(pp.every(x=>x.estado!=='error'),JSON.stringify(pp.filter(x=>x.estado==='error').map(x=>x.detalle))); assert.equal((await(await fetch(B+'/evo')).json()).length,2,'la prueba no manda');
console.log('TODO BIEN');
