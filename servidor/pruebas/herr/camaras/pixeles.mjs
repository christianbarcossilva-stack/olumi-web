// Ondi Cámaras · ¿la vista 3D tiene los píxeles que dicen las cuentas?   node servidor/pruebas/herr/camaras/pixeles.mjs [carpeta]
// Pone un auto oscuro de frente a una cámara, a 6, 12 y 24 m, saca la foto con la vista 3D (la misma de la herramienta) y
// mide en la imagen cuántos píxeles de ancho ocupa la parte blanca de la patente (38,6 cm de los 40 cm, sin el borde).
// Las cuentas dicen: píxeles = 0,386 m × densidad en ese punto (px/m). Tolerancia: 3 % + 1 píxel (borde, ruido y desenfoque).
// También prueba una lente gran angular con la patente en el borde de la imagen, donde la lente deforma.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os';
const HERR = process.env.HERR || 'herr';   // HERR=herr-beta prueba la versión en prueba
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..'), CAPS = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'ondi-camaras-capturas')); fs.mkdirSync(CAPS, { recursive: true });
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(RAIZ, f); if (!p.startsWith(RAIZ) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ locale: 'es-UY', viewport: { width: 1280, height: 800 } })).newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/ondi/${HERR}/camaras/`); await p.waitForFunction(() => window.__camaras && window.__camaras.P);
let fallas = 0;
const casos = [['hik-2043g2-i', 4, 6, 0], ['hik-2043g2-i', 4, 12, 0], ['hik-2043g2-i', 4, 24, 0], ['dahua-hfw2441s-s', 2.8, 8, 0], ['dahua-hfw2441s-s', 2.8, 8, 38]];
console.log('\nAncho de la parte blanca de la patente en la imagen (píxeles del sensor): medido / cuenta\n');
for (const [modelo, f, d, lado] of casos) {
  const r = await p.evaluate(async ([modelo, f, d, lado]) => {
    const C = window.__camaras, E = C.E, mod = await C.vista.cargar(), P = E.proyectoVacio('Prueba de píxeles', 60, 30);
    const cam = Object.assign(E.camaraNueva(P, 2, 15), { alto: 0.62, rumbo: lado, incl: 0, modelo, f }); P.camaras.push(cam);
    const a = lado * Math.PI / 180, x = 2 + d * Math.cos(a), y = 15 + d * Math.sin(a);   // el auto, mirando de frente a la cámara
    const v = { id: 'v1', nombre: 'Prueba', x: x + 2.33 * Math.cos(a), y: y + 2.33 * Math.sin(a), rumbo: lado + 180, modelo: 'eq7', patente: 'SAB 1234', color: '#1d1f22' }; P.vehiculos.push(v);
    const camGiro = Object.assign({}, cam, { rumbo: lado ? 0 : 0 });   // la cámara mira a +x: con «lado» el auto queda al costado de la imagen
    const Ln = E.lenteDe(camGiro), datos = E.datosCam(camGiro), res = await mod.foto({ P, cam: camGiro, L: Ln, datos, ancho: 640, noche: false, objetivo: 'v1', cuerpo: false, osd: false });
    const z = res.zoom; if (!z) return { error: res.info && res.info.motivo };
    const g = z.getContext('2d'), w = z.width, h = z.height, px = g.getImageData(0, 0, w, h).data, lum = i => 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]; let mejor = 0;
    // umbral a mitad de camino entre el fondo oscuro y lo blanco de la patente (el borde de la imagen queda más oscuro por la lente)
    const L = []; for (let i = 0; i < px.length; i += 4) L.push(lum(i)); L.sort((a, b) => a - b); const umbral = (L[Math.floor(L.length * 0.05)] + L[Math.floor(L.length * 0.99)]) / 2;
    for (let yy = Math.floor(h * 0.25); yy < Math.ceil(h * 0.75); yy++) { let ini = -1, fin = -1; for (let xx = 0; xx < w; xx++) { if (lum((yy * w + xx) * 4) > umbral) { if (ini < 0) ini = xx; fin = xx; } } if (ini >= 0) mejor = Math.max(mejor, fin - ini + 1); }
    const k = w / res.recuadro.w;   // por si el recorte se achicó
    const url = z.toDataURL('image/png');
    return { medido: mejor / k, ppm: res.info.ppm, nivel: res.info.nivel, dist: res.info.dist, recorte: [res.recuadro.w, res.recuadro.h], url, fc: Ln.fc, k: Ln.k };
  }, [modelo, f, d, lado]);
  if (r.error) { console.log(`  FALLA ${modelo} ${f} mm a ${d} m: ${r.error}`); fallas++; continue; }
  const cuenta = 0.386 * r.ppm, ok = Math.abs(r.medido - cuenta) <= cuenta * 0.03 + 1;
  console.log(`  ${ok ? 'bien ' : 'FALLA'} ${modelo} ${f} mm, auto a ${d} m${lado ? `, ${lado}° al costado (borde de la imagen)` : ''}: ${r.medido.toFixed(1)} px / ${cuenta.toFixed(1)} px (${r.ppm.toFixed(0)} px/m)`);
  if (!ok) fallas++;
  fs.writeFileSync(path.join(CAPS, `patente-${modelo}-${d}m${lado ? '-borde' : ''}.png`), Buffer.from(r.url.split(',')[1], 'base64'));
}
await b.close(); srv.close(); console.log(fallas ? `\n${fallas} no dan.\n` : '\nTodo da: la imagen tiene los píxeles de las cuentas.\n'); process.exit(fallas ? 1 : 0);
