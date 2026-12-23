#!/usr/bin/env node
// Prueba /errores.js en Ondi beta con cuentas simuladas: hace fallar la app y la maqueta a propósito y mira qué se avisa.   node servidor/pruebas/errores/errores.js
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), SEG = path.join(RAIZ, 'servidor/pruebas/seguridad'), FAKE = ['ondi-base.js', 'cuentas-falsas.js'].map(f => fs.readFileSync(path.join(SEG, f), 'utf8')).join('\n');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let f = path.join(RAIZ, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
let mal = 0; const ok = (c, t, x) => { if (!c) mal++; console.log((c ? '✓ ' : '✗ ') + t + (c ? '' : '  → ' + JSON.stringify(x))); };
srv.listen(0, '127.0.0.1', async () => { const U = `http://127.0.0.1:${srv.address().port}`, b = await pw.chromium.launch(), p = await b.newPage({ serviceWorkers: 'block' });
  await p.route('**/*', r => { const u = r.request().url(); if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'text/javascript' });
    if (/\/ondi\/beta\/$/.test(u)) return r.fulfill({ body: fs.readFileSync(path.join(RAIZ, 'ondi/beta/index.html'), 'utf8').replace(/\nboot\(\)\.catch\(bootCae\);/, '\nwindow.__T=s=>eval(s);boot().catch(bootCae);'), contentType: T['.html'] });
    return u.startsWith(U) || /^(data|blob):/.test(u) ? r.continue() : r.abort(); });
  await p.goto(U + '/ondi/beta/'); await p.waitForFunction(() => window.__T, null, { timeout: 20000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__av = []; __T("SB.rpc0=SB.rpc.bind(SB);SB.rpc=(n,a)=>{if(n==='reportar_error'){__av.push(a);return Promise.resolve({})}return SB.rpc0(n,a)}"); __T("S.demo=false;S.ctx=S.ctx||{};S.ctx.org=S.ctx.org||'org-x'"); });
  const av = () => p.evaluate(() => window.__av), tira = s => p.evaluate(s => { setTimeout(() => { throw new Error(s); }, 0); }, s);
  await tira('Se rompió con ana@ejemplo.uy, 099 123 456 en https://unitytech.uy/ondi/?codigo=SECRETO'); await p.waitForTimeout(200); let a = await av();
  ok(a.length === 1 && a[0].o && a[0].ap === 'ondi-beta' && /^motor \d+$/.test(a[0].ver) && /Chrome/.test(a[0].nav), 'avisa con empresa, app, versión y equipo', a);
  ok(a[0] && !/ana@|099|SECRETO/.test(JSON.stringify(a[0])) && /\[correo\]/.test(a[0].m) && /\[número\]/.test(a[0].m), 'sin correo, teléfono ni códigos', a[0]);
  await tira('Se rompió con ana@ejemplo.uy, 099 123 456 en https://unitytech.uy/ondi/?codigo=SECRETO'); await tira('Failed to fetch'); await p.waitForTimeout(200); ok((await av()).length === 1, 'lo repetido y la falta de señal no se avisan', await av());
  await p.evaluate(() => { Promise.reject(new Error('promesa caída')); }); await p.waitForTimeout(200); ok((await av()).some(x => x.m === 'promesa caída'), 'también lo que falla esperando una respuesta');
  await p.evaluate(U => { const f = document.createElement('iframe'); f.id = 'mq'; f.src = U + '/motor/beta/?app=ondi'; document.body.append(f); }, U); await p.waitForTimeout(6000);
  await p.evaluate(() => { document.querySelector('#mq').contentWindow.eval("setTimeout(()=>{throw new Error('falla en la maqueta')},0)"); }); await p.waitForTimeout(400); a = (await av()).find(x => /falla en la maqueta/.test(x.m)); ok(a && /· motor$/.test(a.v), 'la maqueta también avisa, y dice que fue ella', a);
  await p.evaluate(() => __T('S.demo=true')); await tira('en la demo'); await p.waitForTimeout(200); ok(!(await av()).some(x => x.m === 'en la demo'), 'la demostración no avisa');
  await b.close(); srv.close(); console.log(mal ? `HAY ${mal} FALLAS` : 'TODO BIEN'); process.exit(mal ? 1 : 0); });
