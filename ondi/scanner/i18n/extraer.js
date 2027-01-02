// Junta todos los textos en español de Ondi Scanner que se traducen (la pantalla, red.js, traducir.js, visual.js, el informe
// y lo que manda el programa) y escribe es.txt: una línea «id|texto» por clave. El id es corto y sale del texto, así que no
// cambia si se reordena nada. Uso: node ondi/scanner/i18n/extraer.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SC = path.join(__dirname, '..'), UI = path.join(SC, 'src/ui'), VIS = path.join(SC, '../herr-beta/escaneo/visual.js');
const claves = new Map(), norm = s => s.replace(/\s+/g, ' ').trim();
// no se traducen: las siglas (IP, MAC, SHA-256…) y los nombres de las cosas del código que aparecen en las llamadas
const SIGLA = /^[A-Z0-9][A-Z0-9 .\-·/+()]*$/, NO = new Set(['texto en español', 'camara', 'grabador', 'texto', 'Ondi', 'Scanner', 'Ondi Scanner', 'Ondi web', '· Unity Tech', 'NetBIOS', 'SDK Hikvision', 'SDK Dahua', 'Winbox', 'Telnet']);
const sumar = (s, de) => { s = norm(s); if (s && /[A-Za-zÁÉÍÓÚáéíóúñ¿¡]{2}/.test(s) && !SIGLA.test(s) && !NO.has(s) && !claves.has(s)) claves.set(s, de); };
// los argumentos de t(…) y tr(…): todas las cadenas '…' o "…" del primer argumento (también las de un ternario o un objeto)
function llamadas(txt, nombres, de) {
  const re = new RegExp('(?<![\\w.$])(?:' + nombres.join('|') + ')\\(', 'g'); let m;
  while ((m = re.exec(txt))) { let i = m.index + m[0].length, prof = 0, lits = [];
    for (; i < txt.length; i++) { const c = txt[i];
      if (c === "'" || c === '"') { let j = i + 1, s = ''; while (txt[j] !== c) { if (txt[j] === '\\') { s += txt[j + 1]; j += 2; } else s += txt[j++]; } lits.push(s); i = j; continue; }
      if (c === '`') { let j = i + 1; while (txt[j] !== '`') j += txt[j] === '\\' ? 2 : 1; i = j; continue; }
      if ('([{'.includes(c)) prof++; else if (')]}'.includes(c)) { if (!prof) break; prof--; } else if (c === ',' && !prof) break; }
    lits.forEach(s => sumar(s, de)); } }
for (const f of ['app.js', 'red.js', 'diag.js', 'traducir.js']) llamadas(fs.readFileSync(path.join(UI, f), 'utf8'), ['t', 'tS'], f);
llamadas(fs.readFileSync(VIS, 'utf8'), ['tr'], 'visual.js');
// los mapas que se traducen al usarlos (t(TIPN[x]), tr(nombreForma[k])…): sus valores
const valores = (txt, nombre, de) => { const m = new RegExp('const ' + nombre + ' = ([\\[{][\\s\\S]*?[\\]}]);\\n').exec(txt); if (!m) throw new Error('no está ' + nombre); for (const x of m[1].matchAll(/(?:\w+: |\['\w+', )'([^']+)'/g)) sumar(x[1], de); };
const app = fs.readFileSync(path.join(UI, 'app.js'), 'utf8'), vis = fs.readFileSync(VIS, 'utf8');
['TIPN', 'TIPP', 'EST', 'SEMN'].forEach(n => valores(app, n, 'app.js ' + n)); ['nombreForma'].forEach(n => valores(vis, n, 'visual.js ' + n)); sumar('Impresión', 'visual.js SERV'); sumar('Esta compu', 'visual.js DISP'); sumar('Sin revisar', 'app.js NE');
// el HTML: los textos, los placeholder/title/aria-label y los párrafos enteros (data-th)
const html = fs.readFileSync(path.join(UI, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
const tok = html.match(/<[^>]+>|[^<]+/g); let saltar = 0;
for (let i = 0; i < tok.length; i++) { const x = tok[i];
  if (x[0] === '<') { for (const a of x.matchAll(/\b(?:placeholder|title|aria-label)="([^"]*)"/g)) sumar(a[1], 'index.html');
    if (/\sdata-th[\s>]/.test(x)) { const tag = /^<(\w+)/.exec(x)[1]; let prof = 1, j = i + 1, dentro = '';
      for (; j < tok.length; j++) { if (new RegExp('^<' + tag + '[\\s>]').test(tok[j])) prof++; else if (tok[j] === '</' + tag + '>' && !--prof) break; dentro += tok[j]; }
      sumar(dentro, 'index.html data-th'); i = j; continue; }
    if (/\sdata-noi18n/.test(x)) saltar = 1; continue; }
  if (!x.includes('{{')) sumar(x, 'index.html'); }
// el programa (Go): T("…") y T(`…`), y los mapas que se traducen con T(…)
for (const f of fs.readdirSync(path.join(SC, 'src')).filter(f => f.endsWith('.go') && !f.endsWith('_test.go'))) { const g = fs.readFileSync(path.join(SC, 'src', f), 'utf8');
  for (const m of g.matchAll(/\bT\((?:"((?:[^"\\]|\\.)*)"|`([^`]*)`)/g)) sumar(m[1] != null ? JSON.parse('"' + m[1] + '"') : m[2], f);
  for (const n of ['tipoNom', 'tipoPlural', 'servicioCorto']) { const m = new RegExp('var ' + n + ' = map\\[\\w+\\]string\\{([\\s\\S]*?)\\}\\n').exec(g); if (m) for (const x of m[1].matchAll(/: "([^"]+)"/g)) sumar(x[1], f + ' ' + n); } }
['Sí', 'Falla', 'Telnet abierto', 'FTP abierto', 'prueba'].forEach(s => sumar(s, 'informe.go'));
// 1.7: la revisión de la obra: los textos de cada aviso (avisoTxt en revision.go) y el resumen de cada falla conocida
{ const g = fs.readFileSync(path.join(SC, 'src/revision.go'), 'utf8'), m = /var avisoTxt = map\[string\]\[3\]string\{([\s\S]*?)\n\}\n/.exec(g); if (!m) throw new Error('no está avisoTxt');
  for (const x of m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)) if (!/^[a-z_0-9]+$/.test(x[1])) sumar(JSON.parse('"' + x[1] + '"'), 'revision.go avisoTxt');
  for (const f of JSON.parse(fs.readFileSync(path.join(SC, 'src/datos/seguridad.json'), 'utf8')).fallas) sumar(f.resumen, 'datos/seguridad.json'); }
// lo que manda el programa a la pantalla (errores y avisos): servidor.txt, a mano; con {x} donde va algo variable
fs.readFileSync(path.join(__dirname, 'servidor.txt'), 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#')).forEach(l => sumar(l, 'servidor.txt'));
const id = s => parseInt(crypto.createHash('sha1').update(s).digest('hex').slice(0, 10), 16).toString(36).slice(0, 6);
const ids = new Map(); for (const k of claves.keys()) { const i = id(k); if (ids.has(i)) throw new Error('dos claves con el mismo id: ' + k); ids.set(i, k); }
fs.writeFileSync(path.join(__dirname, 'es.txt'), [...claves.keys()].map(k => id(k) + '|' + k).join('\n') + '\n');
console.log(claves.size + ' textos en es.txt');
if (require.main === module && process.argv.includes('--de')) for (const [k, d] of claves) console.log(d.padEnd(22), k);
