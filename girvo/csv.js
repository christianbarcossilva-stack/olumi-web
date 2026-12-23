// Planillas CSV, para el motor (servidor/automatizacion/armar.mjs) y para la página (Datos → Traer una planilla).
// Entiende comillas y separador coma, punto y coma o tabulación ──
export function leerCSV(txt, max = 5000) {
  const s = String(txt ?? '').replace(/^\uFEFF/, ''), cab = s.slice(0, s.search(/\r?\n|$/)), sep = [';', '\t', ','].sort((a, b) => cab.split(b).length - cab.split(a).length)[0], F = []; let c = '', fila = [], q = false;
  for (let i = 0; i < s.length && F.length <= max; i++) {
    const x = s[i];
    if (q) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"' && !c) q = true;
    else if (x === sep) { fila.push(c.trim()); c = ''; }
    else if (x === '\n') { fila.push(c.replace(/\r$/, '').trim()); F.push(fila); fila = []; c = ''; }
    else c += x;
  }
  if (c || fila.length) { fila.push(c.trim()); F.push(fila); }
  const [tit = [], ...L] = F, nombres = tit.map((t, i) => t || 'columna_' + (i + 1));
  return L.filter((f) => f.some(Boolean)).slice(0, max).map((f) => Object.fromEntries(nombres.map((n, i) => [n, f[i] ?? ''])));
}
// Al bajar: un texto que empieza como una fórmula se guarda como texto, para que Excel no lo ejecute.
export function armarCSV(columnas, filas) {
  const c = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?[\d.,]+$/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '\uFEFF' + [columnas, ...filas.map((f) => columnas.map((k) => f[k]))].map((f) => f.map(c).join(';')).join('\r\n') + '\r\n';
}
