// Girvo BETA · bloques nuevos para llegar al nivel de n8n con los flujos que usamos hoy.
// NO está en producción: el motor publicado (../motor.mjs) no importa esta carpeta. Lo usa el motor beta (./motor.mjs) y sus pruebas.
// Son los mismos bloques de ../bloques.mjs más los que faltaban para pasar los flujos de servidor/n8n/:
//   elegir (varios caminos), para cada uno (listas), solo lo nuevo (no repetir), memoria (leer y guardar),
//   avisarme por WhatsApp (chat propio), comandos del chat propio, leer RSS o JSON, escribir con IA (Claude, Gemini o Groq),
//   responder al pedido (webhook que espera respuesta), cuando un flujo falla y detener con error.
// Además «Llega un WhatsApp» puede tomar lo que escribe el propio número (como hace el flujo personal de n8n)
// y «Filtrar contactos» protege también por nombre: la familia nunca se anota ni se contesta.
import { BLOQUES, norm, dato, plantilla } from '../bloques.mjs';

export { norm, dato, plantilla };
const corto = (t, n = 90) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const nombreSeguro = (k, def) => (/^[a-zA-Z_]\w{0,40}$/.test(String(k || '')) && !['__proto__', 'constructor', 'prototype'].includes(k) ? k : def);
const claveSegura = (k) => String(k ?? '').trim().replace(/[^\w.:@-]/g, '_').slice(0, 80);
const comoJSON = (s) => { const t = String(s ?? '').trim(); if (!/^[[{"]|^-?\d|^(true|false|null)$/.test(t)) return s; try { return JSON.parse(t); } catch { return s; } };
const comoTexto = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
// Fecha de Uruguay para claves como «gasto:{{mes}}».
const fechas = (ms) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return { hoy: `${p.year}-${p.month}-${p.day}`, mes: `${p.year}-${p.month}` }; };

// ── Números y nombres protegidos ──
// Un número de Uruguay se escribe de muchas formas (099 123 456, +598 99 123 456): siempre se compara como 598…
export const numeroUY = (n) => { let s = String(n ?? '').replace(/\D/g, ''); if (/^09\d{7}$/.test(s)) s = '598' + s.slice(1); return s; };
// Palabras con las que se agenda a la familia. Son genéricas a propósito: los nombres reales se cargan en el flujo, nunca en el código.
export const FAMILIA = ['mama', 'mami', 'mamita', 'papa', 'papi', 'amor', 'mi amor', 'bebe', 'hermano', 'hermana', 'abuelo', 'abuela', 'tio', 'tia', 'primo', 'prima', 'cunado', 'cunada', 'suegro', 'suegra', 'hijo', 'hija'];
const empiezaCon = (nombre, w) => { const n = norm(nombre).trim(), p = norm(w).trim(); return !!p && n.startsWith(p) && !/[a-z0-9ñ]/.test(n.charAt(p.length)); };
// ¿Este mensaje es de alguien protegido? Lo usan el bloque y el motor (antes de anotar nada de la corrida).
export async function protegido(d, aj = {}, leer = async () => null) {
  if (d.tipo === 'propio') return '';                                   // el chat propio no se filtra: es el dueño
  const num = numeroUY(d.de), lista = Object.fromEntries(Object.entries(aj.bloqueados || {}).map(([k, v]) => [numeroUY(k), v]));
  if (num && (lista[num] || (await leer('bloq:' + num)))) return 'número protegido';
  if (d.tipo === 'mio') return '';                                      // en lo que escribe el dueño, el nombre es el suyo
  const nombres = [...(aj.nombres || []), ...(aj.familia === false ? [] : FAMILIA)];
  if (d.nombre && nombres.some((w) => empiezaCon(d.nombre, w))) return 'nombre protegido';
  return '';
}

// Lo que escribe el propio asistente en el chat propio empieza con una de estas marcas: así no se contesta a sí mismo.
export const MARCAS = ['🤖', '🧠', '🚨', '📥', '✅', '⚠️'];
const textoDe = (m = {}) => m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.documentMessage?.caption || '';

// ── RSS / Atom sin dependencias: solo lee etiquetas, nunca ejecuta nada ──
const entidades = (s) => String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n) < 0x110000 ? Number(n) : 63)).replace(/&amp;/g, '&').trim();
const etiqueta = (s, t) => { const m = s.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i')); return m ? entidades(m[1]) : ''; };
export function leerRSS(xml, max = 200) {
  const s = String(xml || ''), out = [];
  for (const it of (s.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || []).slice(0, max)) {
    const href = (it.match(/<link[^>]*href="([^"]+)"/i) || [])[1];
    out.push({ titulo: etiqueta(it, 'title'), enlace: etiqueta(it, 'link') || entidades(href || ''), descripcion: etiqueta(it, 'description') || etiqueta(it, 'summary'),
      fecha: etiqueta(it, 'pubDate') || etiqueta(it, 'updated') || etiqueta(it, 'published'), id: etiqueta(it, 'guid') || etiqueta(it, 'id') || etiqueta(it, 'link') || href || '', categoria: etiqueta(it, 'category') });
  }
  return out;
}

// ── Cuentas sin código: una fórmula chica (números, textos, datos, + - * / %, comparaciones, y/o, min, max, redondear) ──
// Se interpreta acá mismo, paso a paso: nunca se ejecuta como JavaScript, así que no puede tocar nada del servidor.
export function calcular(formula, d) {
  const s = String(formula ?? ''), T = [];
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = s.slice(i).match(/^\d+(\.\d+)?/), pal = s.slice(i).match(/^[a-zA-Z_áéíóúñÁÉÍÓÚÑ][\wáéíóúñÁÉÍÓÚÑ.]*/), op = s.slice(i).match(/^(<=|>=|==|!=|&&|\|\||[-+*/%()<>!,])/);
    if (num) { T.push({ n: Number(num[0]) }); i += num[0].length; }
    else if (c === '"' || c === "'") { const f = s.indexOf(c, i + 1); if (f < 0) throw new Error('falta cerrar un texto'); T.push({ s: s.slice(i + 1, f) }); i = f + 1; }
    else if (pal) { T.push({ id: pal[0] }); i += pal[0].length; }
    else if (op) { T.push({ op: op[0] }); i += op[0].length; }
    else throw new Error(`no entiendo «${c}» en la fórmula`);
    if (T.length > 300) throw new Error('la fórmula es demasiado larga');
  }
  let k = 0;
  const ver = (o) => T[k]?.op === o, tomar = (o) => { if (!ver(o)) throw new Error(`falta «${o}» en la fórmula`); k++; };
  const FN = { min: Math.min, max: Math.max, redondear: (x, n = 0) => Math.round(x * 10 ** n) / 10 ** n, abs: Math.abs, largo: (x) => (x == null ? 0 : Array.isArray(x) ? x.length : String(x).length), numero: (x) => Number(x) || 0, texto: (x) => comoTexto(x) };
  const val = { si: true, verdadero: true, no: false, falso: false, nada: null };
  const prim = () => {
    const t = T[k++];
    if (!t) throw new Error('la fórmula termina antes de tiempo');
    if ('n' in t) return t.n; if ('s' in t) return t.s;
    if (t.op === '(') { const v = o(); tomar(')'); return v; }
    if (t.op === '-') return -prim(); if (t.op === '!') return !prim();
    if (t.id) {
      if (ver('(')) { const f = Object.hasOwn(FN, norm(t.id)) && FN[norm(t.id)]; if (!f) throw new Error(`no existe la función «${t.id}»`); k++; const a = []; if (!ver(')')) { a.push(o()); while (ver(',')) { k++; a.push(o()); } } tomar(')'); return f(...a); }
      return Object.hasOwn(val, norm(t.id)) ? val[norm(t.id)] : dato(d, t.id) ?? null;
    }
    throw new Error(`no esperaba «${t.op}»`);
  };
  const num = (x) => (typeof x === 'number' ? x : Number(x) || 0);
  const mul = () => { let v = prim(); while (ver('*') || ver('/') || ver('%')) { const op = T[k++].op, b = prim(); v = op === '*' ? num(v) * num(b) : op === '/' ? (num(b) === 0 ? 0 : num(v) / num(b)) : num(v) % num(b); } return v; };
  const sum = () => { let v = mul(); while (ver('+') || ver('-')) { const op = T[k++].op, b = mul(); v = op === '-' ? num(v) - num(b) : typeof v === 'string' || typeof b === 'string' ? comoTexto(v) + comoTexto(b) : num(v) + num(b); } return v; };
  const cmp = () => { let v = sum(); while (['<', '>', '<=', '>=', '==', '!='].some(ver)) { const op = T[k++].op, b = sum(), [x, y] = typeof v === 'number' || typeof b === 'number' ? [num(v), num(b)] : [norm(comoTexto(v)), norm(comoTexto(b))]; v = { '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y, '==': x === y, '!=': x !== y }[op]; } return v; };
  const y = () => { let v = cmp(); while (ver('&&') || T[k]?.id === 'y') { k++; const b = cmp(); v = !!v && !!b; } return v; };
  const o = () => { let v = y(); while (ver('||') || T[k]?.id === 'o') { k++; const b = y(); v = !!v || !!b; } return v; };
  const r = o();
  if (k < T.length) throw new Error('sobra algo al final de la fórmula');
  return r;
}

// Precio por millón de tokens [entrada, salida] para anotar el gasto; redondeado para arriba a propósito.
const PRECIO = { claude: [3, 15], gemini: [0.3, 2.5], groq: [0.3, 2.5] };

export const BLOQUES_BETA = {
  ...BLOQUES,

  // «Llega un WhatsApp» con una opción más: tomar también lo que escribe el propio número.
  // tipo: «cliente» (te escriben), «mio» (vos le escribís a alguien) o «propio» (tu chat con vos mismo: comandos y pruebas).
  'whatsapp.entra': {
    disparo(b, aj, ahora) {
      const ev = String(b?.event || '').toLowerCase().replace('_', '.');
      if (!ev.includes('messages.upsert')) return null;
      const x = b.data || {}, key = x.key || {}, jid = String(key.remoteJid || '');
      if (!/@s\.whatsapp\.net$/.test(jid)) return null;                 // grupos, estados y canales: no
      const dueno = String(b.sender || '').replace(/:\d+@/, '@'), propio = !!key.fromMe && !!dueno && jid === dueno;
      const tipo = !key.fromMe ? 'cliente' : propio ? 'propio' : 'mio';
      if (tipo !== 'cliente' && !aj.mios) return null;
      const m = x.message || {}, texto = textoDe(m).trim(), audio = m.audioMessage ? (m.base64 || x.base64 || '') : '';
      const foto = !!m.imageMessage, doc = !!m.documentMessage;
      if (!texto && !audio && !foto && !doc) return null;
      if (tipo === 'propio' && (aj.marcas || MARCAS).some((p) => p && texto.startsWith(p))) return null;   // lo escribió el asistente
      return { instancia: aj.instancia || 'tickets', jid, de: jid.replace(/@.*/, ''), dueno: dueno.replace(/@.*/, ''), tipo, nombre: tipo === 'cliente' ? String(x.pushName || '').trim() : '',
        texto: texto || (foto ? '📷 (mandó una foto)' : doc ? '📎 (mandó un archivo)' : ''), audio, mime: m.audioMessage?.mimetype || 'audio/ogg', msgId: key.id || '', llego: ahora, esAudio: false };
    },
    resumen: (d) => `${d.tipo === 'mio' ? 'Escribiste' : d.tipo === 'propio' ? 'Escribiste en tu chat' : 'Llegó'} ${d.audio ? 'un audio' : d.texto.startsWith('📷') ? 'una foto' : d.texto.startsWith('📎') ? 'un archivo' : 'un mensaje'}`,
  },

  // «Filtrar contactos» con nombres además de números. La familia (palabras de FAMILIA y los nombres que cargues) nunca pasa.
  'contactos.filtrar': {
    async correr(ctx, d, aj) {
      const por = await protegido(d, aj, ctx.leer);
      if (por) { for (const k of Object.keys(d)) delete d[k]; return { salida: 'fin', resumen: 'Contacto protegido: no se atiende', privado: true }; }
      return { resumen: 'Pasa: no está protegido' };
    },
  },

  // Varios caminos según un dato (el «Switch» de n8n): hasta cuatro valores y «otro».
  'elegir': {
    async correr(ctx, d, aj) {
      const s = comoTexto(dato(d, aj.campo)), modo = aj.condicion || 'es';
      for (const k of ['a', 'b', 'c', 'd']) {
        const w = String(aj[k] ?? '').trim();
        if (w && (modo === 'contiene' ? norm(s).includes(norm(w)) : modo === 'empieza' ? norm(s).startsWith(norm(w)) : norm(s) === norm(w))) return { salida: k, resumen: `${aj.campo} = «${corto(s, 30)}» → «${w}»` };
      }
      return { salida: 'otro', resumen: `${aj.campo || 'dato'} = «${corto(s, 30)}» → otro` };
    },
  },

  // Para cada elemento de una lista sigue una corrida aparte (n8n lo hace con «items»). Con tope, para no inundar la cola.
  'para.cada': {
    async correr(ctx, d, aj) {
      let L = dato(d, aj.lista);
      if (typeof L === 'string') { const j = comoJSON(L); L = Array.isArray(j) ? j : L.split('\n').map((x) => x.trim()).filter(Boolean); }
      if (!Array.isArray(L)) L = L == null ? [] : [L];
      const max = Math.max(1, Math.min(Number(aj.maximo) || 50, 200)), como = nombreSeguro(aj.como, 'item'), tomados = L.slice(0, max);
      if (!tomados.length) return { salida: 'vacio', resumen: 'La lista estaba vacía' };
      return { varios: tomados.map((x, i) => ({ [como]: x, indice: i + 1, total: tomados.length })),
        resumen: `${tomados.length} elemento${tomados.length === 1 ? '' : 's'}${L.length > max ? ` (de ${L.length}; tope ${max})` : ''}: sigue uno por uno` };
    },
  },

  // Deja solo lo que no se vio antes (llamados, mails, filas): recuerda los id por N días.
  'solo.nuevos': {
    async correr(ctx, d, aj) {
      const L = Array.isArray(dato(d, aj.lista)) ? dato(d, aj.lista) : [], campo = aj.campo || 'id', k = 'vistos:' + claveSegura(aj.recordar_como || aj.lista);
      const vistos = { ...((await ctx.leer(k, {})) || {}) }, t = ctx.ahora(), dias = Math.max(1, Number(aj.dias) || 60), nuevos = [];
      for (const [x, ts] of Object.entries(vistos)) if (t - ts > dias * 864e5) delete vistos[x];
      for (const it of L) {
        const id = comoTexto(it && typeof it === 'object' ? dato(it, campo) ?? it : it).slice(0, 300);
        if (!id || vistos[id]) continue;
        vistos[id] = t; nuevos.push(it);
      }
      const ids = Object.keys(vistos); if (ids.length > 3000) for (const x of ids.sort((a, b) => vistos[a] - vistos[b]).slice(0, ids.length - 3000)) delete vistos[x];
      await ctx.guardar(k, vistos);
      d[nombreSeguro(aj.guardar_en, 'nuevos')] = nuevos;
      return { salida: nuevos.length ? 'si' : 'no', resumen: nuevos.length ? `${nuevos.length} nuevo${nuevos.length === 1 ? '' : 's'} de ${L.length}` : `Nada nuevo (${L.length} ya vistos)` };
    },
  },

  // Cuentas y condiciones sin escribir código (lo que en n8n se hace con un nodo «Code»): «gasto + costo», «gasto >= tope y encendido».
  'calcular': {
    async correr(ctx, d, aj) {
      let v; try { v = calcular(aj.formula, { ...d, ...fechas(ctx.ahora()) }); } catch (e) { throw Object.assign(new Error('fórmula: ' + e.message), { sinReintento: true }); }
      d[nombreSeguro(aj.guardar_en, 'resultado')] = v;
      return { resumen: `${corto(aj.formula, 40)} = ${corto(comoTexto(v), 30)}` };
    },
  },

  // Memoria del flujo (lo que en n8n es una «Data table» o los datos estáticos): un valor por clave.
  'memoria.leer': {
    async correr(ctx, d, aj) {
      const k = claveSegura(plantilla(aj.clave, { ...d, ...fechas(ctx.ahora()) }));
      if (!k) return { salida: 'fin', resumen: 'Falta la clave' };
      const v = await ctx.leer('m:' + k, null), g = nombreSeguro(aj.guardar_en, 'memoria');
      d[g] = v ?? (aj.si_no_hay === '' || aj.si_no_hay == null ? null : comoJSON(plantilla(aj.si_no_hay, d)));
      return { resumen: v == null ? `«${k}» está vacío` : `«${k}» = «${corto(comoTexto(v), 40)}»` };
    },
  },
  'memoria.guardar': {
    async correr(ctx, d, aj) {
      const k = claveSegura(plantilla(aj.clave, { ...d, ...fechas(ctx.ahora()) }));
      if (!k) return { salida: 'fin', resumen: 'Falta la clave' };
      const modo = aj.modo || 'poner', antes = await ctx.leer('m:' + k, null), v = comoJSON(plantilla(aj.valor, d));
      const nuevo = modo === 'borrar' ? null : modo === 'sumar' ? Math.round(((Number(antes) || 0) + (Number(v) || 0)) * 1e6) / 1e6
        : modo === 'agregar' ? [...(Array.isArray(antes) ? antes : []), v].slice(-Math.max(1, Math.min(Number(aj.maximo) || 100, 1000))) : v;
      if (JSON.stringify(nuevo ?? null).length > 100000) throw Object.assign(new Error('el valor es demasiado grande para la memoria (más de 100 KB)'), { sinReintento: true });
      await ctx.guardar('m:' + k, nuevo);
      return { resumen: modo === 'borrar' ? `Borró «${k}»` : `«${k}» ${modo === 'sumar' ? 'suma' : modo === 'agregar' ? 'tiene ' + nuevo.length + ' elementos; el último' : '='} «${corto(comoTexto(modo === 'agregar' ? v : nuevo), 40)}»` };
    },
  },

  // Aviso al dueño del número (su chat consigo mismo). Siempre lleva una marca, para que el flujo no se conteste a sí mismo.
  'whatsapp.avisarme': {
    async correr(ctx, d, aj) {
      let texto = plantilla(aj.texto, d).trim().slice(0, 4000);
      if (!texto) return { salida: 'fin', resumen: 'No había nada para avisar' };
      if (!MARCAS.some((p) => texto.startsWith(p))) texto = '🤖 ' + texto;
      const inst = aj.instancia || d.instancia || 'christian';
      await ctx.efecto('whatsapp', () => ctx.p.wa.avisarDueno(inst, texto), {}, { a: 'chat propio · ' + inst, texto: texto.slice(0, 400) });
      return { resumen: `${ctx.sombra ? 'Te habría avisado' : 'Te avisó'}: «${corto(texto, 70)}»` };
    },
  },

  // Comandos en el chat propio: ayuda, bloquear o desbloquear un número, pausar y seguir. Lo demás sigue de largo.
  'whatsapp.comandos': {
    async correr(ctx, d) {
      if (d.tipo !== 'propio') return { resumen: 'No es tu chat: no hay comandos' };
      const t = norm(d.texto).trim(), resp = (x) => { d.respuesta = '🤖 ' + x; return { salida: 'comando', resumen: 'Comando: ' + corto(x, 70) }; };
      if (/^(ayuda|comandos)$/.test(t)) return resp('Comandos: «bloquear 099123456» (ese número nunca se anota ni se contesta), «desbloquear 099123456», «pausar» (no contesto a nadie) y «seguir».');
      const b = t.match(/^(des)?bloquear\s+\+?(\d[\d ]{6,})$/);
      if (b) { const n = numeroUY(b[2]); await ctx.guardar('bloq:' + n, b[1] ? null : ctx.ahora()); return resp(b[1] ? `Desbloqueado +${n}.` : `Bloqueado +${n}: nunca se anota ni se contesta.`); }
      if (/^(pausar|pausa)$/.test(t)) { await ctx.guardar('m:pausa', true); return resp('En pausa: no le contesto a nadie hasta que escribas «seguir».'); }
      if (/^(seguir|reanudar)$/.test(t)) { await ctx.guardar('m:pausa', null); return resp('Listo, sigo contestando.'); }
      return { resumen: 'No es un comando' };
    },
  },

  // Convierte texto en datos: RSS o Atom (lista de entradas), JSON o líneas.
  'texto.leer': {
    async correr(ctx, d, aj) {
      const v = dato(d, aj.campo), s = typeof v === 'string' ? v : comoTexto(v), f = aj.formato || 'rss', g = nombreSeguro(aj.guardar_en, 'lista');
      let out;
      if (f === 'rss') out = leerRSS(s, Math.min(Number(aj.maximo) || 200, 500));
      else if (f === 'json') { try { out = typeof v === 'object' && v ? v : JSON.parse(s); } catch { throw Object.assign(new Error('no es un JSON válido'), { sinReintento: true }); } }
      else out = s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      d[g] = out;
      return { resumen: Array.isArray(out) ? `Leyó ${out.length} elemento${out.length === 1 ? '' : 's'}` : 'Leyó los datos' };
    },
  },

  // Escribir con IA: texto libre (no JSON), con modelos en orden de respaldo. Respeta el tope de gasto de la empresa.
  'ia.escribir': {
    async correr(ctx, d, aj) {
      const g = nombreSeguro(aj.guardar_en, 'texto');
      if (!(await ctx.sumarGasto(0))) { d[g] = ''; return { resumen: 'Sin IA: la empresa llegó a su tope del mes' }; }
      const modelos = (Array.isArray(aj.modelos) ? aj.modelos : [aj.modelos]).map((m) => String(m || '').trim()).filter((m) => m.includes(':')), fallas = [];
      for (const modelo of modelos) {
        try {
          const r = await ctx.p.chat({ modelo, sistema: plantilla(aj.instrucciones, d), mensajes: [{ rol: 'usuario', texto: plantilla(aj.mensaje, d).slice(0, 60000) || '…' }] });
          const [pe, ps] = PRECIO[modelo.split(':')[0]] || PRECIO.claude;
          await ctx.sumarGasto(((r.entra || 0) * pe + (r.sale || 0) * ps) / 1e6);
          d[g] = r.texto;
          return { resumen: `${modelo.split(':')[0]} escribió: «${corto(r.texto, 60)}»` };
        } catch (e) { fallas.push(`${modelo}: ${String(e.message).slice(0, 80)}`); }
      }
      throw new Error('ningún modelo respondió · ' + (fallas.join(' · ') || 'no hay modelos elegidos'));
    },
  },

  // Webhook que espera respuesta (el «Respond to Webhook» de n8n). Lo usan las apps que preguntan y esperan (agentes de Olumi).
  'disparo.pedido': {
    responde: true,
    disparo(b, aj, ahora, cab = {}) {
      if (!b || typeof b !== 'object' || Array.isArray(b) || JSON.stringify(b).length > 50000) return null;
      return { pedido: b, recibido: ahora, autorizacion: String(cab.authorization || '').slice(0, 4000), texto: String(b.mensaje ?? b.texto ?? '').slice(0, 4000) };
    },
    resumen: (d) => (d.texto ? `Llegó un pedido: «${corto(d.texto, 60)}»` : 'Llegó un pedido'),
  },
  'webhook.responder': {
    async correr(ctx, d, aj) {
      const estado = Math.min(599, Math.max(200, Math.round(Number(plantilla(aj.estado, d)) || 200))), cuerpo = comoJSON(plantilla(aj.cuerpo ?? '', d));
      if (!ctx.responder) return { resumen: `No había nadie esperando respuesta (habría respondido ${estado})` };
      ctx.responder({ estado, cuerpo });
      return { resumen: `Respondió ${estado}` };
    },
  },

  // Arranca cuando otro flujo de la misma empresa termina en error (el «Error Trigger» de n8n). Lo dispara el motor.
  'disparo.falla': { disparo: () => null, falla: true },

  // Corta la corrida con un error a propósito (el «Stop and Error» de n8n): cuenta como falla y dispara el flujo de errores.
  'detener': {
    async correr(ctx, d, aj) { throw Object.assign(new Error(plantilla(aj.motivo, d).trim().slice(0, 300) || 'se detuvo a propósito'), { sinReintento: true }); },
  },
};
