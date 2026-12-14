// Ondi · prueba del módulo común de informes en PDF (ondi/herr/comun/informe.js), sin navegador.
//   node servidor/pruebas/herr/camaras/informe.mjs [carpeta]
// Arma un informe con portada, tabla larga (que pasa de hoja y repite el encabezado), fotos JPEG, avisos, datos y tildes,
// y lo revisa con lo que haya en la compu: qpdf --check (estructura), pdftotext (que el texto se lea con tildes, eñes y «»,
// el pie «Hecho con Ondi · unitytech.uy» y «Página n de N») y pdftoppm (que se dibuje). Si no están, se saltean y lo dice.
// Sale con 1 si algo falla.
import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..'), CAPS = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'ondi-camaras-capturas')); fs.mkdirSync(CAPS, { recursive: true });
let fallas = 0; const ok = (c, m) => { console.log((c ? '  bien  ' : '  FALLA ') + m); if (!c) fallas++; };
const hay = cmd => { try { execFileSync('sh', ['-c', `command -v ${cmd}`]); return true; } catch (e) { return false; } };
await import(path.join(RAIZ, 'ondi/herr/comun/informe.js'));
const I = globalThis.OndiInforme; ok(!!(I && I.crear), 'el módulo deja window.OndiInforme (sirve como script común y como import)');

// un JPEG chico armado a mano (1 × 1 gris) para no depender de nada: baseline, una componente
const JPEG = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64'));
const jpg = (() => { const f = path.join(CAPS, 'informe-prueba.jpg'); try { execFileSync('python3', ['-I', '-c', `from PIL import Image, ImageDraw\nim = Image.new('RGB', (640, 360), (30, 90, 200)); d = ImageDraw.Draw(im); d.ellipse([200, 80, 440, 300], fill=(240, 200, 40)); im.save('${f}', quality=85)`]); return new Uint8Array(fs.readFileSync(f)); } catch (e) { return JPEG; } })();

console.log('\n1) Medidas de la letra y renglones');
ok(Math.abs(I.medir('Hola', 10) - (722 + 556 + 222 + 556) / 100) < 1e-9, `«Hola» en Helvetica 10 mide ${I.medir('Hola', 10).toFixed(2)} pt (métricas de Adobe)`);
ok(I.codigos('ñá€“”«»–—…×°·').join(',') === '241,225,128,147,148,171,187,150,151,133,215,176,183', 'tildes, eñe, euro, comillas, rayas, puntos suspensivos, ×, ° y · en WinAnsi');
ok(I.codigos('→ ≈ −').map(c => String.fromCharCode(c)).join('') === '-> ~ -', 'lo que la letra no tiene se cambia por lo más parecido (→ ≈ −)');
const rs = I.renglones('una frase bastante larga para partir en renglones de cien puntos', 10, 100); ok(rs.length > 2 && rs.every(r => I.medir(r, 10) <= 100), `parte en ${rs.length} renglones que entran en 100 pt`);

console.log('\n2) Un informe completo');
const inf = I.crear({ titulo: 'Depósito «Norte»', marca: 'Ondi Cámaras', autor: 'Ana Pérez' });
inf.portada({ logo: { jpeg: jpg }, herramienta: 'Ondi Cámaras', titulo: 'Depósito Norte: diseño de CCTV', subtitulo: 'Ocho cámaras, cobertura DORI y grabación',
  datos: [['Cliente', 'Logística del Sur'], ['Fecha', '13 de diciembre de 2026'], ['Hecho por', 'Ana Pérez']], imagen: { jpeg: jpg } });
inf.seccion('Cobertura', { texto: 'Á é í ó ú ü ñ ¿? ¡! 12 × 3 m · 45° — «comillas» “otras” … 2,5 m²' });
inf.tabla({ columnas: ['Modelo', 'Cant.', 'W'], filas: Array.from({ length: 70 }, (_, i) => [{ texto: 'Cámara de prueba ' + (i + 1), color: '#0F9D58' }, String(i + 1), '6,5']), anchos: [3, 1, 1], alinear: ['izq', 'der', 'der'], total: ['Total', '70', '455'] });
inf.imagenes([{ src: { jpeg: jpg }, pie: 'De día' }, { src: { jpeg: jpg }, pie: 'De noche' }], { columnas: 2 });
inf.aviso('Esto es estimado: confirmalo con la hoja de datos.'); inf.datos([['Altura', '3,2 m'], ['Rumbo', '90°'], ['Inclinación', '22°']]);
const b1 = inf.bytes(), b2 = inf.bytes(); ok(b1.length === b2.length && b1.length > 2000, `PDF de ${(b1.length / 1024).toFixed(1)} KB, igual si se pide dos veces`);
const txt = Buffer.from(b1).toString('latin1'); ok(txt.startsWith('%PDF-1.4') && /%%EOF\n$/.test(txt), 'empieza con %PDF-1.4 y termina con %%EOF');
const pags = (txt.match(/\/Type \/Page\b/g) || []).length; ok(pags >= 3, `${pags} hojas (la tabla de 70 filas pasa de hoja)`);
const f = path.join(CAPS, 'informe-modulo.pdf'); fs.writeFileSync(f, b1);
// el xref apunta a cada objeto
{ const sx = +/startxref\n(\d+)/.exec(txt)[1], xr = txt.slice(sx).split('\n'), n = +xr[1].split(' ')[1]; let bien = 0; for (let i = 1; i < n; i++) { const o = +xr[2 + i].slice(0, 10); if (txt.slice(o, o + 12).startsWith(i + ' 0 obj')) bien++; } ok(bien === n - 1, `la tabla xref apunta bien a los ${n - 1} objetos`); }

console.log('\n3) Sin hojas en blanco ni subtítulos solos al pie');
{ const pags = b => (Buffer.from(b).toString('latin1').match(/\/Type \/Page\b/g) || []).length;
  const a = I.crear({ titulo: 'x' }); a.portada({ titulo: 'Portada' }); a.seccion('Primera', { nueva: true }); a.texto('hola');
  ok(pags(a.bytes()) === 2, `portada() y después seccion({ nueva: true }): ${pags(a.bytes())} hojas (la sección usa la hoja vacía)`);
  const c = I.crear({ titulo: 'x' }); c.seccion('Una'); c.salto(); c.salto(); c.seccion('Otra', { nueva: true }); c.texto('hola');
  ok(pags(c.bytes()) === 2, `dos saltos seguidos y una sección nueva no dejan hojas en blanco (${pags(c.bytes())} hojas)`);
  const d = I.crear({ titulo: 'x' }); d.seccion('Relleno'); while (d.y < 842 - 54 - 90) d.texto('renglón de relleno');
  const h0 = d.pagina; d.subtitulo('Al pie'); d.tabla({ columnas: ['A', 'B'], filas: [['1', '2']] });
  ok(d.pagina === h0 + 1, `un subtítulo a 90 pt del pie pasa a la hoja siguiente con su tabla (hoja ${d.pagina})`); }

console.log('\n4) Con las herramientas de la compu');
if (hay('qpdf')) { let s = ''; try { s = execFileSync('qpdf', ['--check', f]).toString(); } catch (e) { s = String(e.stdout || e); } ok(/No syntax or stream encoding errors/.test(s), 'qpdf --check: sin errores'); } else console.log('        (sin qpdf)');
if (hay('pdftotext')) { const t = execFileSync('pdftotext', ['-layout', f, '-']).toString();
  ok(/Á é í ó ú ü ñ ¿\? ¡! 12 × 3 m · 45° — «comillas» “otras” … 2,5 m ?2/.test(t), 'el texto se lee tal cual, con tildes, eñe y comillas (el ² va como un 2 chico y subido)');
  ok(t.includes('Hecho con Ondi · unitytech.uy') && new RegExp(`Página ${pags} de ${pags}`).test(t), `pie «Hecho con Ondi · unitytech.uy» y «Página ${pags} de ${pags}»`);
  ok((t.match(/Modelo\s+Cant\.\s+W/g) || []).length >= 2, 'la tabla repite el encabezado en la hoja siguiente'); } else console.log('        (sin pdftotext)');
if (hay('pdftoppm')) { execFileSync('pdftoppm', ['-r', '50', '-png', f, path.join(CAPS, 'informe-modulo')]); ok(fs.existsSync(path.join(CAPS, 'informe-modulo-1.png')), 'pdftoppm lo dibuja (informe-modulo-1.png …)'); } else console.log('        (sin pdftoppm)');

console.log(fallas ? `\n${fallas} cosas fallaron.\n` : '\nTodo bien.\n'); process.exit(fallas ? 1 : 0);
