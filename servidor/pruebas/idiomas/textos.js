#!/usr/bin/env node
// Olumi beta · textos de la app que todavía no tienen traducción (lee el código, no abre la app).
// Saca de olumi/beta/index.html los textos que se ven (texto entre etiquetas, title, placeholder, aria-label, avisos) y dice cuáles
// no encuentra en cada diccionario olumi/beta/i18n/<idioma>.json, con las mismas reglas que la app: texto exacto, números como {n},
// partes separadas por « · » y patrones. Un texto armado con variables (`Hay ${n} controles…`) se prueba con lo que puede valer
// cada variable (los textos que tiene adentro, un número, una hora, un nombre): si alguna combinación se traduce entera, está bien.
// Uso (desde la raíz del repo):
//   node servidor/pruebas/idiomas/textos.js                     → cuántos faltan por idioma (toda la app)
//   node servidor/pruebas/idiomas/textos.js --desde 43685e3     → solo lo que cambió desde ese commit (lo nuevo)
//   node servidor/pruebas/idiomas/textos.js --desde 43685e3 --idioma pt --lista   → la lista de un idioma (línea y texto)
//   node servidor/pruebas/idiomas/textos.js --json faltan.json  → todo a un archivo
// En la lista, «~» marca un texto con variables ({…} es el lugar de la variable). Las líneas de los PDF se marcan «pdf»:
// los PDF se arman aparte, sin pasar por la pantalla, y hoy salen en castellano (no los traduce el diccionario).
// Usa el paquete «typescript» solo para leer el JavaScript (lo busca también en la carpeta global de npm).
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
let ts; try { ts = require('typescript'); } catch (e) { ts = require(path.join(cp.execSync('npm root -g').toString().trim(), 'typescript')); }
const RAIZ = path.resolve(__dirname, '../../..'), HTML = path.join(RAIZ, 'olumi/beta/index.html'), DIR = path.join(RAIZ, 'olumi/beta/i18n');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? (process.argv[i + 1] || true) : null; };
const DESDE = arg('--desde'), SOLO = arg('--idioma'), LISTA = process.argv.includes('--lista'), JSONOUT = arg('--json');
const src = fs.readFileSync(HTML, 'utf8');
const lineaDe = (() => { const ini = [0]; for (let i = 0; i < src.length; i++) if (src[i] === '\n') ini.push(i + 1); return o => { let a = 0, b = ini.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (ini[m] <= o) a = m; else b = m - 1; } return a + 1; }; })();
let cambiadas = null;
if (DESDE) { cambiadas = new Set(); for (const l of cp.execSync(`git -C "${RAIZ}" diff -U0 ${DESDE} -- olumi/beta/index.html`, { maxBuffer: 1 << 28 }).toString().split('\n')) { const m = l.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/); if (m) for (let i = 0, c = m[2] == null ? 1 : +m[2]; i < c; i++) cambiadas.add(+m[1] + i); } }
const tocada = (a, b) => { if (!cambiadas) return true; for (let l = lineaDe(a), z = lineaDe(b); l <= z; l++) if (cambiadas.has(l)) return true; return false; };
// los PDF se dibujan aparte (no pasan por la pantalla): sus textos se marcan, no se cuentan
const PDFF = /^(pdf[A-Z]\w*|infH2|infTiles|infCrono|infCabeza|infPie|infInterno|infBarra|infEstrellas|infLineasFirma|infFotosPdf|infFirma|ckPdf|fxGrilla|pdfServicio|pdfObra|pdfReclamo|infMensaje|ckInforme|infArmar)$/;
// ---------- reglas de la app ----------
const HAY = /[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡]/, ES = /[áéíóúñÁÉÍÓÚÑ¿¡]|\b(el|la|los|las|de|del|que|con|para|por|un|una|sin|no|se|en|y|o|al|lo|su|sus|más|hay|es|está)\b/i;
const norm = s => s.replace(/\s+/g, ' ').trim();
const ent = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'");
function ruido(t) {                       // código, clases, selectores, direcciones: no son textos que se ven
  if (!t || t.length < 2 || !HAY.test(t)) return true;
  if (/^[\w$.#:%-]+$/.test(t) && !/^[A-ZÁÉÍÓÚ]/.test(t) && !ES.test(t)) return true;
  if (/^[A-Z_]{5,}$/.test(t) || /^[a-z-]+:|[{};]\s*$|^\.[\w-]|=>|\(\)|^#[\da-f]{3,8}$|^\d+(px|%|em|rem)|^\w+=/i.test(t)) return true;
  if (/^(https?:|mailto:|data:|blob:|image\/|application\/|\(prefers|\[|#\w)|\[data-|^[a-z]{2}-[A-Z]{2}$|^M[\d.{]|\[\w+=|\.(csv|pdf|png|jpe?g|json|html?)$|^T\d|^(var|url|translate\w*|cubic-bezier|rgba?)\(|^[\w-]+="|\s[\w-]+="/.test(t)) return true;
  const w = t.split(' '); return w.every(x => /^[a-z][\w-]*$/.test(x)) && w.some(x => /[-_]/.test(x)) && !ES.test(t);
}
const ATR = /\b(?:title|placeholder|aria-label)=(["'])([^"']*?)\1/g;
function textos(s) {                      // los textos de un pedazo de HTML, como los ve la app (cada nodo de texto y cada atributo)
  const o = []; for (const m of s.matchAll(ATR)) o.push(norm(ent(m[2])));
  for (const p of s.replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, '\u0002').split('\u0002')) o.push(norm(ent(p)));
  return o.filter(t => !ruido(t));
}
function cargar(l) { const j = JSON.parse(fs.readFileSync(path.join(DIR, l + '.json'), 'utf8')); return { t: j.t || j, p: (j.p || []).map(([a, b]) => [new RegExp(a), b]) }; }
function traduce(D, s) { const k = norm(s); if (D.t[k] != null) return true;
  if (/\d/.test(k) && D.t[k.replace(/\d+(?:[.,]\d+)*/g, '{n}')] != null) return true;
  if (k.includes(' · ') && k.split(' · ').some(p => traduce(D, p))) return k.split(' · ').every(p => traduce(D, p) || RELLENO.has(p) || !/[A-Za-zÁÉÍÓÚáéíóúñ]/.test(p));
  return D.p.some(([re]) => re.test(k)); }
// ---------- sacar textos del código ----------
const X = '\u0001', RELLENO = new Set(['7', '12:30', 'Fibra Sur SRL', 'hace 3 h']), GEN = ['', '7', '12:30', 'Fibra Sur SRL', 'hace 3 h'];
const sueltos = new Map(), armados = [];  // textos fijos · textos con variables
const enPdf = n => { for (let p = n.parent; p; p = p.parent) { if (ts.isCallExpression(p)) { const c = p.expression, nm = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : ''; if (PDFF.test(nm)) return true; }
  if ((ts.isFunctionDeclaration(p) || ts.isVariableDeclaration(p)) && p.name && PDFF.test(p.name.text || '')) return true; } return false; };
const CODIGO = /^(querySelector(All)?|closest|matches|getElementById|setAttribute|getAttribute|removeAttribute|hasAttribute|getItem|setItem|removeItem|addEventListener|removeEventListener|localeCompare|split|join|replace|includes|startsWith|endsWith|indexOf|test|toggle|add|remove|contains|error|warn|log|info|createElement|from|eq|select|rpc|channel|on|fetch|import|toLocaleString|toLocaleDateString|toLocaleTimeString|DateTimeFormat|NumberFormat|liveCol|arr|put|patch|remove|lsGet|lsSet|ic|icoDe|go|openSheet|kvGet|kvSet|savePdf|saveFile|pdfOrHtml|Date|parse)$/;
const enCodigo = n => { const p = n.parent; if (!p) return false;
  if (ts.isCallExpression(p) && p.arguments.includes(n)) { const c = p.expression, nm = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : ''; return CODIGO.test(nm); }
  // ['no','No'], ['sin','Sin señal', …]: el primero es una clave; ['obl','foto','dato'].forEach: claves
  if (ts.isArrayLiteralExpression(p)) { const e = p.elements, str = x => ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x);
    if (e[0] === n && e.length > 1 && /^[a-z_][\w-]*$/.test(n.text) && str(e[1]) && /^[A-ZÁÉÍÓÚ¿¡+]/.test(e[1].text)) return true;
    if (e.length > 2 && e.every(x => str(x) && /^[a-z_][\w-]*$/.test(x.text))) return true; }
  return ts.isPropertyAssignment(p) && p.name === n || ts.isElementAccessExpression(p) || ts.isImportDeclaration(p) || ts.isCaseClause(p) || (ts.isBinaryExpression(p) && /^(===|!==|==|!=|in)$/.test(p.operatorToken.getText())); };
const plano = n => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map(s => X + s.literal.text).join('') : null;
function candidatos(e) {                  // lo que puede valer una variable: los textos que tiene adentro (si es un ?: o un ||) y unos genéricos
  const l = new Set(GEN); const v = x => { if (ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) l.add(x.text); else if (ts.isTemplateExpression(x)) l.add(plano(x).split(X).join('7'));
    else if (ts.isConditionalExpression(x)) { v(x.whenTrue); v(x.whenFalse); } else if (ts.isBinaryExpression(x) && /^(\|\||\?\?|\+)$/.test(x.operatorToken.getText())) { v(x.left); v(x.right); } else if (ts.isParenthesizedExpression(x)) v(x.expression); };
  v(e); return [...l].slice(0, 9);
}
function guion(code, base) {
  const sf = ts.createSourceFile('x.js', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const visit = (n, dentro) => {
    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && !dentro && !enCodigo(n)) {
      if (tocada(base + n.getStart(), base + n.end)) for (const t of textos(n.text)) if (!sueltos.has(t)) sueltos.set(t, { linea: lineaDe(base + n.getStart()), pdf: enPdf(n) });
    } else if (ts.isTemplateExpression(n) && !dentro) {
      if (tocada(base + n.getStart(), base + n.end)) armados.push({ tpl: plano(n), cand: n.templateSpans.map(s => candidatos(s.expression)), linea: lineaDe(base + n.getStart()), pdf: enPdf(n) });
    }
    // lo que va adentro de una variable de un texto armado se prueba junto con ese texto, no suelto (salvo HTML entero o un texto de un ?: anidado en otro armado)
    const hijoDentro = x => dentro || (ts.isTemplateSpan(n) && x === n.expression && !ts.isCallExpression(x) && !ts.isArrowFunction(x));
    ts.forEachChild(n, x => visit(x, hijoDentro(x) && !(ts.isCallExpression(x) || ts.isArrowFunction(x))));
  };
  visit(sf, false);
}
const reScript = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/g; let m;
while ((m = reScript.exec(src))) if (!/\bsrc=/.test(m[1] || '')) guion(m[2], m.index + m[0].indexOf('>') + 1);
{ const body = src.indexOf('<body>'); let s = src.slice(body).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, x => x.replace(/[^\n]/g, ' '));
  const ls = s.split('\n'); let o = body; for (const l of ls) { if (!cambiadas || cambiadas.has(lineaDe(o))) for (const t of textos(l)) if (!sueltos.has(t)) sueltos.set(t, { linea: lineaDe(o), pdf: false }); o += l.length + 1; } }
// ---------- comparar ----------
const idiomas = fs.readdirSync(DIR).filter(f => /^[a-z]{2}\.json$/.test(f)).map(f => f.slice(0, 2)).filter(l => !SOLO || l === SOLO);
const D = Object.fromEntries(idiomas.map(l => [l, cargar(l)]));
const filas = [];
for (const [t, o] of sueltos) { const faltan = idiomas.filter(l => !traduce(D[l], t)); if (faltan.length) filas.push({ texto: t, linea: o.linea, pdf: o.pdf, variable: false, faltan }); }
for (const a of armados) {
  if (!textos(a.tpl.split(X).join(' ')).length || !textos(a.tpl.split(X).join('7')).length) continue;   // solo variables, o un id, una clase o un archivo armados
  // combinaciones de valores (hasta 400); alcanza con que una se traduzca entera
  const combos = GEN.map(g => a.tpl.split(X).join(g)); const idx = a.cand.map(() => 0);   // primero, todas con el mismo valor
  for (let k = 0; k < 400; k++) { combos.push(a.tpl.split(X).map((p, i) => i ? a.cand[i - 1][idx[i - 1]] + p : p).join(''));
    let i = 0; while (i < idx.length && ++idx[i] >= a.cand[i].length) idx[i++] = 0; if (i === idx.length) break; }
  const faltan = [], resto = {};
  for (const l of idiomas) {
    let mejor = null, alguno = false; for (const c of combos) { const tx = textos(c); if (!tx.length) continue; alguno = true; const f = tx.filter(t => !RELLENO.has(t) && !traduce(D[l], t)); if (!f.length) { mejor = null; break; } if (!mejor || f.length < mejor.length) mejor = f; }
    if (mejor) { faltan.push(l); resto[l] = mejor; }
  }
  if (faltan.length) filas.push({ texto: textos(a.tpl.split(X).join('{…}')).join(' ┆ ') || a.tpl.split(X).join('{…}'), linea: a.linea, pdf: a.pdf, variable: true, faltan, ejemplo: resto[faltan[0]] });
}
filas.sort((a, b) => a.linea - b.linea);
// lo mismo dicho dos veces (textos iguales en líneas distintas) se cuenta una vez
const vistos = new Set(), unicas = filas.filter(f => !vistos.has(f.texto) && vistos.add(f.texto));
if (JSONOUT && JSONOUT !== true) fs.writeFileSync(JSONOUT, JSON.stringify(unicas, null, 1));
const pant = unicas.filter(f => !f.pdf);
console.log(`Textos que se ven${DESDE ? ' (en lo cambiado desde ' + DESDE + ')' : ''}: ${sueltos.size} fijos y ${armados.length} armados con variables. Sin traducir, por idioma (pantalla · y aparte, solo en PDF):`);
for (const l of idiomas) console.log(`  ${l}: ${pant.filter(f => f.faltan.includes(l)).length} · pdf ${unicas.filter(f => f.pdf && f.faltan.includes(l)).length}`);
if (LISTA) for (const f of unicas) if (!SOLO || f.faltan.includes(SOLO)) console.log(`${String(f.linea).padStart(6)} ${f.pdf ? 'pdf' : '   '} ${f.variable ? '~' : ' '} ${f.texto.slice(0, 220)}${SOLO ? '' : '   [' + f.faltan.join(',') + ']'}${f.variable && f.ejemplo ? '\n              falta: ' + f.ejemplo.join(' ┆ ').slice(0, 200) : ''}`);
