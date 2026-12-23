// La web, la base (PostgREST en 3999), el ingreso y WhatsApp de mentira, todo en el puerto 8000.
import { createServer, request } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
import { jwt } from './jwt.mjs';
const R=new URL('../../../', import.meta.url).pathname;
const U={'christian@unity.uy':'c0','laura@demo.uy':'a1','teo@demo.uy':'a2','marta@demo.uy':'a5','codigo@demo.uy':'a4','bruno@sur.uy':'b1'}, uid=x=>'00000000-0000-0000-0000-0000000000'+x;
const ses=(e,aal='aal1')=>{const u={id:uid(U[e]),email:e,aud:'authenticated',role:'authenticated',factors:e==='codigo@demo.uy'?[{id:'f1',factor_type:'totp',status:'verified'}]:[]};return{access_token:jwt({sub:u.id,role:'authenticated',email:e,aal}),refresh_token:'r-'+e,expires_in:3600,expires_at:4102444800,token_type:'bearer',user:u}};
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'};
export const evo=[]; const pasa=(req,res,port,path,body)=>{const {['transfer-encoding']:_t,'keep-alive':_k,expect:_e,...hh}=req.headers;const p=request({host:'127.0.0.1',agent:false,port,path,method:req.method,headers:{...hh,host:'127.0.0.1',connection:'close','content-length':body.length}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});p.on('error',(e)=>{console.log('PROXY',path,e.message);res.statusCode=502;res.end()});p.end(body)};
createServer(async(req,res)=>{const P=[];for await(const c of req)P.push(c);const body=Buffer.concat(P),u=new URL(req.url,'http://x'),p=u.pathname,j=(o,s=200)=>{res.writeHead(s,{'content-type':'application/json'});res.end(JSON.stringify(o))};
 if(p==='/evo'){return j(evo)} if(p.startsWith('/message/')||p.startsWith('/instance/')||p.startsWith('/chat/')){evo.push([p,body.toString()]);return j(p.startsWith('/instance')?[{name:'ventas',connectionStatus:'open',ownerJid:'59899000111@s.whatsapp.net'},{name:'christian',connectionStatus:'open',ownerJid:'5981@s'}]:{ok:true})}
 if(p.startsWith('/h/')||p==='/salud')return pasa(req,res,5700,req.url,body);
 const r=p.match(/^(?:\/base)?\/rest\/v1(\/.*)/);if(r)return pasa(req,res,3999,r[1]+u.search,body);
 if(p.startsWith('/base/auth/v1/')){const q=p.slice(14);const J=body.length?JSON.parse(body):{};if(q==='token'){if(J.refresh_token)return j(ses(J.refresh_token.slice(2)));return U[J.email]&&J.password==='demo1234'?j(ses(J.email)):j({error:'invalid_grant',error_description:'x'},400)}
  const c=JSON.parse(Buffer.from((req.headers.authorization||'').split('.')[1]||'e30','base64url'));if(q==='user')return j(ses(c.email).user);if(q.endsWith('/challenge'))return j({id:'ch',type:'totp',expires_at:4102444800});if(q.endsWith('/verify'))return J.code==='123456'?j(ses(c.email,'aal2')):j({code:'mfa_verification_failed',message:'x'},422);return j({})}
 if(p==='/girvo/config.js'){res.writeHead(200,{'content-type':T['.js']});return res.end("window.OLUMI_CONFIG=Object.assign({},window.OLUMI_CONFIG,{supabaseUrl:'https://unitytech.uy/base',supabaseAnonKey:'"+jwt({role:'anon'})+"'})")}
 const f=join(R,p.endsWith('/')?p+'index.html':p);if(!existsSync(f)){res.statusCode=404;return res.end()}res.writeHead(200,{'content-type':T[extname(f)]||'application/octet-stream'});res.end(readFileSync(f));
}).listen(8000,()=>console.log('SERVICE='+jwt({role:'service_role'})));
