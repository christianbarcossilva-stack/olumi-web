// Los bloques para armar flujos propios sin escribir código: formulario web, listas, fechas, tablas de la empresa y correo por casilla propia.
// Lo que se ve de cada uno está en girvo/catalogo-nuevo.json.
import { createHash } from 'node:crypto';
export { leerCSV } from '../../girvo/csv.js';                                      // la misma lectura que usa la página

const falla = (m) => Object.assign(new Error(m), { sinReintento: true });
const dos = (n) => String(n).padStart(2, '0'), UY = -3 * 36e5;                        // Uruguay no cambia la hora desde 2015: siempre UTC−3

// ── Fechas ──
// «2026-12-24 15:30», «24/12/2026 15:30» o una fecha con zona («…Z») → milisegundos. Sin zona, es hora de Uruguay.
export function leerFecha(t, que = 'la fecha') {
  const s = String(t ?? '').trim(), mal = () => falla(`${que}: «${s.slice(0, 30)}» no es una fecha (va como 24/12/2026 15:30)`);
  if (/^\d{12,14}$/.test(s)) return Number(s);
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})$/.test(s)) { const n = Date.parse(s); if (Number.isNaN(n)) throw mal(); return n; }
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(s), y, mo, d, h, mi;
  if (m) [, y, mo, d, h = 0, mi = 0] = m; else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2}))?/.exec(s))) [, d, mo, y, h = 0, mi = 0] = m; else throw mal();
  const n = Date.UTC(+y, +mo - 1, +d, +h, +mi), f = new Date(n);
  if (f.getUTCMonth() !== +mo - 1 || f.getUTCDate() !== +d || +h > 23 || +mi > 59) throw mal();   // 31/02 no existe
  return n - UY;
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
export function verFecha(ms) {
  const f = new Date(ms + UY), y = f.getUTCFullYear(), mo = f.getUTCMonth(), d = f.getUTCDate(), hora = `${dos(f.getUTCHours())}:${dos(f.getUTCMinutes())}`, corta = `${dos(d)}/${dos(mo + 1)}/${y}`;
  return { corta, completa: `${corta} ${hora}`, larga: `${DIAS[f.getUTCDay()]} ${d} de ${MESES[mo]}`, orden: `${y}-${dos(mo + 1)}-${dos(d)}`, hora, dia: DIAS[f.getUTCDay()], habil: f.getUTCDay() > 0 && f.getUTCDay() < 6, ms };
}
export function sumarFecha(ms, n, unidad) {
  const f = new Date(ms + UY);
  if (unidad === 'meses') { const d = f.getUTCDate(); f.setUTCDate(1); f.setUTCMonth(f.getUTCMonth() + n); f.setUTCDate(Math.min(d, new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate())); return f.getTime() - UY; }   // 31/1 + 1 mes = 28/2
  if (unidad === 'habiles') { for (let q = Math.min(Math.abs(n), 3000); q > 0;) { f.setUTCDate(f.getUTCDate() + Math.sign(n)); if (f.getUTCDay() % 6) q--; } return f.getTime() - UY; }
  return ms + n * ({ minutos: 6e4, horas: 36e5, dias: 864e5, semanas: 6048e5 }[unidad] || 864e5);
}

// ── El formulario: una página pública del flujo, sin programar nada. Todo lo que se muestra va escapado y lo que llega se revisa acá ──
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TRAMPA = 'sitio_web_2';                                                        // campo que una persona no ve: si viene lleno, es un robot
export const claveCampo = (l) => String(l || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/^(\d)/, '_$1') || 'campo';
export const camposDe = (aj) => { const vistos = new Set(); return (Array.isArray(aj.campos) ? aj.campos : []).filter((c) => String(c?.l || '').trim()).slice(0, 30).map((c) => { let k = claveCampo(c.l); while (vistos.has(k) || k === 'prototype' || k === 'constructor') k += '_'; vistos.add(k);
  return { k, l: String(c.l).trim().slice(0, 120), t: ['texto', 'largo', 'correo', 'telefono', 'numero', 'fecha', 'opciones', 'si_no'].includes(c.t) ? c.t : 'texto', falta: !!c.falta, o: String(c.o || '').split(',').map((x) => x.trim().slice(0, 100)).filter(Boolean).slice(0, 50) }; }); };
// Lo que mandaron → { form, errores, trampa }.
export function leerFormulario(b, aj) {
  const form = {}, errores = {};
  for (const c of camposDe(aj)) {
    const v = String(b?.[c.k] ?? '').trim().slice(0, c.t === 'largo' ? 5000 : 500);
    if (c.t === 'si_no') { form[c.k] = /^(1|on|si|sí|true)$/i.test(v); if (c.falta && !form[c.k]) errores[c.k] = 'Hay que marcarlo'; continue; }
    if (!v) { if (c.falta) errores[c.k] = 'Falta completar'; form[c.k] = ''; continue; }
    if (c.t === 'correo' && !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(v)) errores[c.k] = 'Revisá el correo';
    if (c.t === 'telefono' && v.replace(/\D/g, '').length < 7) errores[c.k] = 'Revisá el teléfono';
    if (c.t === 'numero' && !Number.isFinite(Number(v.replace(',', '.')))) errores[c.k] = 'Tiene que ser un número';
    if (c.t === 'fecha' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errores[c.k] = 'Revisá la fecha';
    if (c.t === 'opciones' && !c.o.includes(v)) errores[c.k] = 'Elegí una de la lista';
    form[c.k] = c.t === 'numero' ? Number(v.replace(',', '.')) : v;
  }
  return { form, errores, trampa: !!b?.[TRAMPA] };
}
const ESTILO = `:root{color-scheme:light dark;--f:#f5f6f8;--c:#fff;--t:#14161b;--m:#5d6470;--b:#d5d9e0;--a:#0a8f7a;--e:#c62f3b}@media(prefers-color-scheme:dark){:root{--f:#0b0c0f;--c:#16181d;--t:#f1f3f6;--m:#a2a9b5;--b:#343944;--a:#1fd1b2;--e:#ff7a85}}*{box-sizing:border-box}body{margin:0;background:var(--f);color:var(--t);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px 16px;min-height:100vh;display:grid;place-items:start center}main{width:100%;max-width:520px;background:var(--c);border-radius:20px;padding:28px 24px}h1{font-size:1.5rem;line-height:1.2;margin:0;text-wrap:balance}p{margin:8px 0 0;color:var(--m);white-space:pre-line}form{display:grid;gap:18px;margin-top:22px}label{display:grid;gap:6px;font-weight:600}label.si{grid-template-columns:auto 1fr;align-items:center;gap:10px;font-weight:500}input,select,textarea{font:inherit;color:inherit;background:var(--f);border:1px solid var(--b);border-radius:12px;padding:11px 13px;width:100%;min-height:46px}label.si input{width:22px;min-height:22px;height:22px;accent-color:var(--a)}textarea{min-height:110px;resize:vertical}:focus-visible{outline:2px solid var(--a);outline-offset:2px}small{color:var(--e);font-weight:500}button{font:inherit;font-weight:650;border:0;border-radius:12px;padding:13px;min-height:48px;background:var(--a);color:var(--c);cursor:pointer}.x{position:absolute;left:-9999px}`;
export const cabecerasPagina = { 'content-security-policy': `default-src 'none'; style-src 'sha256-${createHash('sha256').update(ESTILO).digest('base64')}'; form-action 'self'; base-uri 'none'`, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
const hoja = (titulo, cuerpo) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(titulo)}</title><style>${ESTILO}</style></head><body><main>${cuerpo}</main></body></html>`;
export function paginaFormulario(aj, nombre, { valores = {}, errores = {} } = {}) {
  const T = { correo: 'type="email" autocomplete="email"', telefono: 'type="tel" autocomplete="tel"', numero: 'inputmode="decimal"', fecha: 'type="date"', texto: '' };
  const campo = (c) => { const v = valores[c.k] ?? '', com = `name="${c.k}"${c.falta ? ' required' : ''}${errores[c.k] ? ` aria-invalid="true" aria-describedby="e-${c.k}"` : ''}`, e = errores[c.k] ? `<small id="e-${c.k}">${h(errores[c.k])}</small>` : '';
    if (c.t === 'si_no') return `<label class="si"><input type="checkbox" value="1" ${com}${v ? ' checked' : ''}><span>${h(c.l)}${e && ' ' + e}</span></label>`;
    return `<label>${h(c.l)}${c.t === 'largo' ? `<textarea ${com} maxlength="5000">${h(v)}</textarea>` : c.t === 'opciones' ? `<select ${com}><option value="">Elegí…</option>${c.o.map((o) => `<option${o === v ? ' selected' : ''}>${h(o)}</option>`).join('')}</select>` : `<input ${T[c.t]} ${com} maxlength="500" value="${h(v)}">`}${e}</label>`; };
  const titulo = String(aj.titulo || nombre || 'Formulario').slice(0, 120);
  return hoja(titulo, `<h1>${h(titulo)}</h1>${aj.texto ? `<p>${h(String(aj.texto).slice(0, 2000))}</p>` : ''}<form method="post">${camposDe(aj).map(campo).join('')}<label class="x" aria-hidden="true">No completar<input name="${TRAMPA}" tabindex="-1" autocomplete="off"></label><button>${h(String(aj.boton || 'Enviar').slice(0, 40))}</button></form>`);
}
export const paginaGracias = (aj, nombre) => hoja(aj.titulo || nombre || 'Listo', `<h1>${h(String(aj.gracias || '¡Listo! Ya lo recibimos.').slice(0, 1000))}</h1>`);

// ── Los bloques ──
export function bloquesDeArmar({ dato, plantilla, comoTexto, comoJSON, nombreSeguro, norm, corto }) {
  const num = (x) => { const n = typeof x === 'number' ? x : Number(String(x ?? '').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };   // «1.250,50» → 1250.5
  const redondo = (n) => Math.round(n * 1e6) / 1e6, compara = (a, b) => { const x = comoTexto(a), y = comoTexto(b); return x !== '' && y !== '' && !Number.isNaN(Number(x)) && !Number.isNaN(Number(y)) ? Number(x) - Number(y) : x.localeCompare(y, 'es', { numeric: true, sensitivity: 'base' }); };
  const cumple = (v, c, w) => { const s = comoTexto(v); return { es: norm(s) === norm(w), no_es: norm(s) !== norm(w), contiene: norm(s).includes(norm(w)), mayor: num(v) > num(w), menor: num(v) < num(w), vacio: !s, no_vacio: !!s }[c || 'es']; };
  const usarTabla = async (ctx, hacer, aj, d, p) => {
    const tabla = plantilla(aj.tabla, d).trim(); if (!tabla) throw falla('falta elegir la tabla');
    try { return [await ctx.tablas(hacer, tabla, p), tabla]; } catch (e) { const m = /(no hay una tabla «.*?»|la tabla «.*?» [^"]*|ninguno de los datos es una columna de «.*?»|para borrar hay que decir[^"]*)/.exec(e.message); throw m ? falla(m[1]) : e; }
  };
  const lista = (d, ruta) => { let L = dato(d, ruta); if (typeof L === 'string') L = comoJSON(L); if (L == null || L === '') return []; if (!Array.isArray(L)) throw falla(`«${corto(ruta, 40)}» no es una lista`); return L; };
  return {
    'disparo.formulario': {
      formulario: true,
      disparo(b, aj, ahora) {
        const C = camposDe(aj), { form } = leerFormulario(b, aj), de = (t) => String(form[C.find((c) => c.t === t)?.k] ?? '');
        return { form, texto: C.map((c) => `${c.l}: ${form[c.k] === true ? 'sí' : form[c.k] === false ? 'no' : form[c.k]}`).join('\n'), de: (de('telefono').replace(/\D/g, '').replace(/^0(9\d{7})$/, '598$1')) || de('correo'), nombre: String(form[C.find((c) => /nombre/i.test(c.l))?.k] ?? ''), recibido: ahora };
      },
      resumen: (d) => `Completaron el formulario: «${corto(Object.values(d.form).filter((v) => typeof v !== 'boolean' && v !== '').join(' · '), 70)}»`,
    },

    // Trabajar con una lista sin recorrerla de a uno (lo que en n8n son Filter, Sort, Limit, Remove Duplicates, Summarize y Aggregate).
    'lista.trabajar': { async correr(ctx, d, aj) {
      const L = lista(d, aj.lista), g = nombreSeguro(aj.guardar_en, 'lista'), c = String(aj.campo || '').trim(), de = (x) => (c ? dato(x, c) : x), q = aj.hacer || 'filtrar', w = plantilla(aj.valor, d);
      const n = Math.max(1, Math.round(Number(aj.cantidad) || 10)); let r;
      if (q === 'filtrar') r = L.filter((x) => cumple(de(x), aj.condicion, w));
      else if (q === 'ordenar') r = [...L].sort((a, b) => compara(de(a), de(b)) * (aj.orden === 'desc' ? -1 : 1));
      else if (q === 'primeros') r = L.slice(0, n);
      else if (q === 'ultimos') r = L.slice(-n);
      else if (q === 'unicos') { const v = new Set(); r = L.filter((x) => { const k = norm(comoTexto(de(x))); return !v.has(k) && v.add(k); }); }
      else if (q === 'contar') r = L.length;
      else if (q === 'sumar') r = redondo(L.reduce((a, x) => a + num(de(x)), 0));
      else if (q === 'promedio') r = L.length ? redondo(L.reduce((a, x) => a + num(de(x)), 0) / L.length) : 0;
      else if (q === 'texto') r = L.map((x) => (aj.formato ? plantilla(aj.formato, { ...d, item: x, var: d.var }) : comoTexto(de(x)))).filter(Boolean).join('\n');
      else if (q === 'agrupar') { if (!c) throw falla('para agrupar hay que decir por qué dato'); const m = new Map(), s = String(aj.sumar || '').trim(); for (const x of L) { const k = comoTexto(de(x)), e = m.get(norm(k)) || { [c.split('.').at(-1)]: k, cuantos: 0, ...(s ? { total: 0 } : {}) }; e.cuantos++; if (s) e.total = redondo(e.total + num(dato(x, s))); m.set(norm(k), e); } r = [...m.values()]; }
      else throw falla('no se sabe qué hacer con la lista');
      d[g] = r;
      return { resumen: Array.isArray(r) ? `${L.length} → ${r.length} elemento${r.length === 1 ? '' : 's'}` : `${{ contar: 'Hay', sumar: 'Suman', promedio: 'Promedio:', texto: 'Texto:' }[q]} ${corto(comoTexto(r), 60)}` };
    } },

    'fecha': { async correr(ctx, d, aj) {
      const g = nombreSeguro(aj.guardar_en, 'fecha'), t = plantilla(aj.fecha, d).trim(); let ms = t ? leerFecha(t) : ctx.ahora();
      if (aj.hacer === 'diferencia') {
        const b = plantilla(aj.hasta, d).trim(), dif = (b ? leerFecha(b, 'hasta') : ctx.ahora()) - ms, abs = Math.abs(dif);
        d[g] = { dias: Math.trunc(dif / 864e5), horas: Math.trunc(dif / 36e5), minutos: Math.trunc(dif / 6e4), paso: dif < 0, texto: abs < 36e5 ? `${Math.round(abs / 6e4)} min` : abs < 1728e5 ? `${Math.round(abs / 36e5)} h` : `${Math.round(abs / 864e5)} días` };
        return { resumen: `Hay ${d[g].texto} de diferencia` };
      }
      if (aj.hacer === 'sumar') ms = sumarFecha(ms, Math.round(num(plantilla(aj.cantidad, d))), aj.unidad || 'dias');
      d[g] = verFecha(ms);
      return { resumen: `${d[g].larga}, ${d[g].hora}` };
    } },

    'tabla.leer': { async correr(ctx, d, aj) {
      const g = nombreSeguro(aj.guardar_en, 'filas'), [r, t] = await usarTabla(ctx, 'leer', aj, d, { columna: plantilla(aj.columna, d).trim(), valor: plantilla(aj.valor, d), maximo: Math.max(1, Math.min(Number(aj.maximo) || 100, 1000)) });
      d[g] = r.filas; d[g + '_cuantas'] = r.cuantas;
      return { salida: r.cuantas ? 'si' : 'no', resumen: `«${corto(t, 30)}»: ${r.cuantas} fila${r.cuantas === 1 ? '' : 's'}` };
    } },
    'tabla.guardar': { async correr(ctx, d, aj) {
      const datos = Object.fromEntries(Object.entries(aj.datos || {}).filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), plantilla(v, d)])), columna = plantilla(aj.columna, d).trim();
      if (!Object.keys(datos).length) return { salida: 'fin', resumen: 'Faltan los datos' };
      const t = plantilla(aj.tabla, d).trim(); let r = {};
      await ctx.efecto('tabla', async () => { [r] = await usarTabla(ctx, 'guardar', aj, d, { datos, columna, valor: plantilla(aj.valor, d) }); }, {}, { a: t, texto: corto(Object.entries(datos).map(([k, v]) => `${k}: ${v}`).join(' · '), 300) });
      return { resumen: ctx.sombra ? `Habría guardado en «${corto(t, 30)}»` : r.cambiadas ? `Cambió ${r.cambiadas} fila${r.cambiadas === 1 ? '' : 's'} de «${corto(t, 30)}»` : `Sumó una fila a «${corto(t, 30)}»` };
    } },
    'tabla.borrar': { async correr(ctx, d, aj) {
      const columna = plantilla(aj.columna, d).trim(), valor = plantilla(aj.valor, d); if (!columna || !valor.trim()) throw falla('para borrar hay que decir de qué filas');
      let n = 0; await ctx.efecto('tabla', async () => { n = (await usarTabla(ctx, 'borrar', aj, d, { columna, valor }))[0].borradas; }, {}, { a: plantilla(aj.tabla, d), texto: `Borrar donde ${columna} = ${corto(valor, 60)}` });
      return { resumen: ctx.sombra ? `Habría borrado donde ${columna} = «${corto(valor, 30)}»` : `Borró ${n} fila${n === 1 ? '' : 's'}` };
    } },

    // Correo por la casilla de siempre (SMTP), sin entrar con Google ni Microsoft.
    'correo.casilla': { async correr(ctx, d, aj) {
      const para = plantilla(aj.para, d).split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean), asunto = plantilla(aj.asunto, d).replace(/[\r\n]+/g, ' ').trim().slice(0, 250), texto = plantilla(aj.texto, d).trim().slice(0, 50000), resp = plantilla(aj.responder_a, d).trim();
      if (!para.length || !texto) return { salida: 'fin', resumen: 'Falta a quién o el texto' };
      if (para.length > 20 || [...para, ...(resp ? [resp] : [])].some((x) => !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(x))) throw falla(`«${corto(para.join(', '), 60)}» no es una lista de correos válida (hasta 20)`);
      if (aj.aprobar && !ctx.sombra && !ctx.aprobado) return { espera: { resumen: `Mandarle un correo a ${corto(para.join(', '), 80)}`, detalle: { a: para.join(', '), texto: `${asunto}\n\n${texto}`.slice(0, 3000) } } };
      await ctx.efecto('correo', () => ctx.p.correo({ servidor: aj.servidor, puerto: aj.puerto, usuario: String(aj.usuario || '').trim(), clave: ctx.claveElegida(aj.conexion || 'correo'), nombre: plantilla(aj.nombre, d), para, asunto, texto, responderA: resp }), {}, { a: para.join(', '), texto: corto(`${asunto} · ${texto}`, 400) });
      return { resumen: `${ctx.sombra ? 'Habría mandado' : 'Mandó'} un correo a ${corto(para.join(', '), 60)}: «${corto(asunto, 50)}»` };
    } },
  };
}
