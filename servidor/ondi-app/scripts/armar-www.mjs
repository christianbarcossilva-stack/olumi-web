#!/usr/bin/env node
// Arma la carpeta www de la app de iPhone y Android: Ondi viaja ADENTRO de la app (anda sin red y la demostración no depende del servidor).
// Se corre desde el repositorio (lo hace GitHub Actions al armar ondi-app.zip):  node servidor/ondi-app/scripts/armar-www.mjs [carpeta-www]
// Copia la app oficial (ondi/app) con todo lo que pide del resto del sitio, con las mismas rutas que en unitytech.uy, así no se cambia nada de la app.
// La base de datos sigue siendo https://unitytech.uy/base (la app del iPhone tiene permiso de origen: capacitor://localhost).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const WWW = resolve(process.argv[2] || join(RAIZ, 'servidor/ondi-app/www'));
const R = p => join(RAIZ, p);
// lo que pide la app oficial (sale de recorrerla entera: demostración, maqueta, documentación, herramientas). Carpetas enteras para no perder nada que se pida tarde.
const LLEVAR = [
  'ondi/app', 'ondi/herr', 'ondi/escenas', 'ondi/archivo/maqueta.html', 'ondi/beta/red.js', 'ondi/beta/muebles.json',   // el archivo viejo de maquetas lee red.js y muebles.json de la beta, igual que en la web
  'motor', 'olumi/beta/lib', 'olumi/beta/3d', 'olumi/beta/vendor/pdfjs', 'olumi/app/config.js', 'olumi/app/vendor/supabase.js',
  'tema.js', 'sonido.js', 'idiomas.js', 'asistente.js', 'seguridad.js', 'i18n'];
const NO = /(^|\/)(LEEME\.(md|txt)|README\.md|\.DS_Store|sw\.js|manifest\.webmanifest)$|^motor\/beta\/(?!iconos\.js$)/;   // de motor/beta solo los íconos comunes

rmSync(WWW, { recursive: true, force: true }); mkdirSync(WWW, { recursive: true });
const copiar = (de, a = de) => { if (!existsSync(R(de))) throw new Error('Falta ' + de + ' en el repositorio');
  cpSync(R(de), join(WWW, a), { recursive: true, filter: f => !NO.test(f.slice(RAIZ.length + 1).replace(/\\/g, '/')) }); };
for (const p of LLEVAR) copiar(p);
copiar('motor/beta/iconos.js');   // los íconos comunes (trazo 1,8) que piden hilo.js y el asistente
// la demostración del parque busca escenas/sim-parque.json al lado de la app: en la web oficial todavía falta (el pase no la copiaba hasta el 16/12)
if (!existsSync(R('ondi/app/escenas'))) copiar('ondi/beta/escenas', 'ondi/app/escenas');
// arreglos de la beta que la oficial recibe con el próximo «pasalo» y el iPhone ya necesita:
// 16/12, celular: la barra de arriba quedaba 30 px corrida sobre las pestañas (sin el cartel de prueba) y debajo de la isla; las pestañas no entraban a lo ancho
const ARREGLOS = [['@media (max-width:860px){.mtop{margin:10px 12px 0;border-radius:20px;top:40px;border:0}',
  '@media (max-width:860px){.mtop{margin:calc(10px + env(safe-area-inset-top)) 12px 0;border-radius:20px;top:calc(10px + env(safe-area-inset-top));border:0}:where(.beta + div) .mtop{margin-top:10px;top:calc(max(5px,env(safe-area-inset-top)) + 33px)}body::before{content:"";position:fixed;left:0;right:0;top:0;height:env(safe-area-inset-top);background:var(--bg);z-index:19;pointer-events:none}.mnav,.eqtabs{flex-wrap:wrap;overflow-x:visible}'],
  // 17/12, app de iPhone: los correos (confirmar cuenta, nueva contraseña) y los códigos para clientes no pueden llevar a capacitor://localhost,
  // y «Continuar con Google» no anda adentro de la app (Google no deja entrar desde un WebView): se esconde solo ahí
  ["const HERE = location.origin + location.pathname;",
   "const HERE = location.origin + location.pathname;\n// en la app de iPhone (Capacitor) la dirección es capacitor://localhost: los enlaces que salen del teléfono (correos, códigos para clientes) van a la web\nconst NATIVO = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()), WEB = NATIVO ? 'https://unitytech.uy/ondi/app/' : HERE;"],
  ["emailRedirectTo: HERE + (CODE ? '?codigo=' + encodeURIComponent(CODE) : '')",
   "emailRedirectTo: NATIVO ? 'https://unitytech.uy/ondi/confirmado/' : HERE + (CODE ? '?codigo=' + encodeURIComponent(CODE) : '')"],
  ["resetPasswordForEmail(v('a_email'), { redirectTo: HERE })",
   "resetPasswordForEmail(v('a_email'), { redirectTo: WEB })"],
  ["const link = S.code ? HERE + '?codigo='",
   "const link = S.code ? WEB + '?codigo='"],
  ["const link = HERE + '?codigo='",
   "const link = WEB + '?codigo='"],
  ["const gBtn = () => GOOGLE ?",
   "const gBtn = () => GOOGLE && !NATIVO ?"],
  // 17/12, iPhone: la tarjeta de entrar quedaba cortada debajo de la hora y la isla (centrada y más alta que la pantalla); en la compu queda igual
  [".auth{min-height:calc(100% - 30px);display:grid;place-items:center;padding:28px 16px}",
   ".auth{min-height:calc(100% - 30px);display:grid;place-items:safe center;padding:max(28px,calc(env(safe-area-inset-top) + 16px)) 16px max(28px,calc(env(safe-area-inset-bottom) + 16px))}"],
  // 17/12, iPhone: las ventanas (informe del mes, avisos) quedaban con el título debajo de la hora; en la compu quedan igual
  [".modal{position:fixed;inset:0;background:rgba(10,14,18,.55);display:grid;place-items:center;z-index:70;padding:16px}",
   ".modal{position:fixed;inset:0;background:rgba(10,14,18,.55);display:grid;place-items:center;z-index:70;padding:max(16px,calc(env(safe-area-inset-top) + 8px)) max(16px,env(safe-area-inset-right)) max(16px,calc(env(safe-area-inset-bottom) + 8px)) max(16px,env(safe-area-inset-left))}"],
  [".modal > div{width:min(560px,100%);max-height:calc(100vh - 32px);",
   ".modal > div{width:min(560px,100%);max-height:calc(100vh - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom));"]];
{ const f = join(WWW, 'ondi/app/index.html'); let a = readFileSync(f, 'utf8');
  for (const [v, n] of ARREGLOS) { if (a.includes(n)) continue; if (!a.includes(v)) throw new Error('No pude aplicar un arreglo de la beta a la copia del iPhone: ' + v.slice(0, 70)); a = a.replace(v, n); }
  // horas siempre en 24 h (la beta ya lo tiene, 7a6c55a): es-UY en Safari/Chrome da «10:52 p. m.» si no se pide hourCycle
  a = a.replace(/(toLocale(?:Time)?String\([^,()]+, \{)([^{}]*\bhour\b[^{}]*)\}/g, (m, i, o) => /hourCycle/.test(o) ? m : `${i} ${o.replace(/,\s*hour12:\s*false/, '').trim()}, hourCycle: 'h23' }`);
  writeFileSync(f, a); }
// el puente con el widget (nativo.js, solo corre adentro de la app): siempre el de la beta, que es el que acompaña a esta versión del lado nativo
// (imprimir, widget, enlaces ondi://). Si la oficial todavía no lo pide, se suma la etiqueta.
const APP = join(WWW, 'ondi/app/index.html'); let h = readFileSync(APP, 'utf8');
copiar('ondi/beta/nativo.js', 'ondi/app/nativo.js');
if (!/src="nativo\.js/.test(h)) { h = h.replace('</body>', '<script src="nativo.js?v=2"></script>\n</body>'); writeFileSync(APP, h); }
// Capacitor contesta con www/index.html toda dirección sin extensión (una carpeta, como ../../motor/?app=ondi). Este index la manda a su index.html;
// lo que no viaja en la app (por ejemplo la página de descarga de Ondi Scanner) se abre en unitytech.uy, en Safari.
const CARPETAS = [...new Set(LLEVAR.filter(p => statSync(R(p)).isDirectory()).map(p => '/' + p + '/'))];
writeFileSync(join(WWW, 'index.html'), `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Ondi</title>
<style>html{background:#F4F5F2}@media(prefers-color-scheme:dark){html{background:#14171A}}</style>
<script>(function(){var p=location.pathname,q=location.search+location.hash,A=${JSON.stringify(CARPETAS)};
if(p==='/'||p==='/index.html')return location.replace('/ondi/app/index.html'+q);
var d=p.replace(/\\/?$/,'/');for(var i=0;i<A.length;i++)if(d.indexOf(A[i])===0)return location.replace(d+'index.html'+q);
location.replace('https://unitytech.uy'+d+q);})();</script></html>
`);
// cuenta lo que quedó
let n = 0, b = 0; const contar = d => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) contar(p); else { n++; b += statSync(p).size; } } }; contar(WWW);
console.log(`www armada en ${WWW}: ${n} archivos, ${(b / 1048576).toFixed(1)} MB · Ondi oficial del ${JSON.parse(readFileSync(R('ondi/app/version.json'), 'utf8')).fecha}`);
