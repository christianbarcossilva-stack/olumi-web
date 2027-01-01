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
  'tema.js', 'sonido.js', 'idiomas.js', 'asistente.js', 'seguridad.js', 'apps.js', 'errores.js', 'viejos.js', 'i18n', 'letras'];
const NO = /(^|\/)(LEEME\.(md|txt)|README\.md|\.DS_Store|sw\.js|manifest\.webmanifest)$|^motor\/beta\/(?!iconos\.js$)/;   // de motor/beta solo los íconos comunes

rmSync(WWW, { recursive: true, force: true }); mkdirSync(WWW, { recursive: true });
const copiar = (de, a = de) => { if (!existsSync(R(de))) throw new Error('Falta ' + de + ' en el repositorio');
  cpSync(R(de), join(WWW, a), { recursive: true, filter: f => !NO.test(f.slice(RAIZ.length + 1).replace(/\\/g, '/')) }); };
for (const p of LLEVAR) copiar(p);
copiar('motor/beta/iconos.js');   // los íconos comunes (trazo 1,8) que piden hilo.js y el asistente
// la demostración del parque busca escenas/sim-parque.json al lado de la app: en la web oficial todavía falta (el pase no la copiaba hasta el 16/12)
if (!existsSync(R('ondi/app/escenas'))) copiar('ondi/beta/escenas', 'ondi/app/escenas');
// el puente con el widget (nativo.js, solo corre adentro de la app): siempre el de la beta, que es el que acompaña a esta versión del lado nativo
// (imprimir, widget, enlaces ondi://). Si la oficial todavía no lo pide, se suma la etiqueta.
const APP = join(WWW, 'ondi/app/index.html'); let h = readFileSync(APP, 'utf8');
copiar('ondi/beta/nativo.js', 'ondi/app/nativo.js');
if (!/src="nativo\.js/.test(h)) { h = h.replace('</body>', '<script src="nativo.js?v=2"></script>\n</body>'); writeFileSync(APP, h); }
// Lo del teléfono. La página no se agranda sola al tocar un campo (con letra de menos de 16 el iPhone la dejaba más ancha que la pantalla) y, adentro de un
// lugar, la barra de arriba y el menú arrancan debajo de la hora y la isla: la web no lo necesita, porque el navegador ya deja ese lugar.
{ const TEL = `<style id="telefono">#root>.app{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}.lg-escenario{padding:max(12px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left))!important}.lg-tablero{padding-top:max(10px,env(safe-area-inset-top))!important;padding-left:max(10px,env(safe-area-inset-left))!important;padding-right:max(10px,env(safe-area-inset-right))!important}html:is(.lg-on,.lg-sa) :is(.side,.hl-nav){padding-top:calc(18px + env(safe-area-inset-top))!important;padding-left:calc(12px + env(safe-area-inset-left))!important}</style>\n</head>`;
  const antes = readFileSync(APP, 'utf8'), va = antes.replace('initial-scale=1,viewport-fit=cover', 'initial-scale=1,maximum-scale=1,viewport-fit=cover').replace('</head>', () => TEL);
  if (!va.includes('maximum-scale=1') || !va.includes('id="telefono"')) throw new Error('No pude poner lo del teléfono en la app de Ondi'); writeFileSync(APP, va); }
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
