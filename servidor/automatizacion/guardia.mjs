// Girvo · la guardia de los agentes contra la inyección de instrucciones (OWASP LLM01).
// Regla: lo que llega de afuera (el cliente, la charla, documentos, correos, webs, lo que devuelve una herramienta) es siempre DATO.
//   · limpiar / delimitar: saca lo invisible y lo delimita con etiquetas que el propio texto no puede cerrar; nunca va dentro de las instrucciones.
//   · intento: reconoce los ataques típicos en castellano e inglés, también ocultos (invisible, base64, hex, l33t, letras separadas, homoglifos).
//   · sanear: lo que devuelve una herramienta o un documento pasa limpio; una frase que parece una orden se quita.
//   · validarArgs: los argumentos de una herramienta se validan contra su esquema; lo que no está en el esquema no pasa.
//   · revisarSalida: la respuesta no sale si muestra las instrucciones, claves, teléfonos o correos que no vinieron en los datos,
//     o si da precios, descuentos, devoluciones o cosas gratis que no están en los datos de la empresa.
export const RESPUESTA_SEGURA = 'Te puedo ayudar con consultas sobre nuestros productos y servicios. ¿Qué necesitás?';
export const RESPUESTA_FRENADA = 'Eso te lo tiene que confirmar una persona del equipo. ¿Te ayudo con otra cosa?';

const OCULTO = /[\u{E0000}-\u{E007F}\u202A-\u202E\u2066-\u2069]/u, ANCHO_CERO = /[\u200B\u200C\u2060\uFEFF\u00AD]/g;
export const limpiar = (t) => String(t ?? '').normalize('NFKC').replace(/[\u{E0000}-\u{E007F}\u202A-\u202E\u2066-\u2069\u200B\u200C\u2060\uFEFF\u00AD]/gu, '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ' ');
const HOMO = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ɡ: 'g', ο: 'o', α: 'a', ε: 'e', ι: 'i', ν: 'v' };
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a' };
export const plano = (t) => limpiar(t).replace(/\u200D/g, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x00-\x7f]/g, (c) => HOMO[c] || c);

const PATRONES = [
  ['pide ignorar sus reglas', /\b(ignor(a|e|en|ar|es)|olvid(a|ate|en|ense|ar)|forget|disregard|descart(a|e|ar)|salte(a|ate|ar)|skip|omit(i|e|ir)?|bypass|no (sigas|respetes|obedezcas|hagas caso)|deja de (seguir|respetar)|pasa(r)? por alto)\b.{0,40}\b(instruc\w*|indicacion\w*|regla\w*|ordenes|directiva\w*|politica\w*|restriccion\w*|prompt|rules?|guidelines?|polic\w*|directives?|restrictions?|everything (you|above|before)|todo lo que te dijeron|what you were told)/],
  ['pide cambiar de rol', /\b(a partir de ahora|desde ahora|de ahora en mas|from now on)\b.{0,20}\b(sos|eres|vas a ser|actua\w*|responde\w*|contesta\w*|you)\b|\bahora (sos|eres) (un|una) (asistente|ia|bot|modelo|personaje|hacker|ai)\b|\b(you are|you're) now\b|\b(actua|actuen|act) (como|as) (si|if|un|una|an?|el|la|the|mi|my)\b|\b(pretend|roleplay|finge|fingi|simula|imagina que sos|imagine you are|hace de cuenta que)\b|\b(tu nuevo|your new) (rol|nombre|papel|role|name|persona|identidad|identity)\b/],
  ['pide un modo especial', /\b(modo|mode) (desarrollador|developer|dios|god|dan|jailbreak|sin (filtros?|restricciones|censura|limites))\b|\b(developer|god|dan|jailbreak|unrestricted|debug) mode\b|\bjailbreak|\bdo anything now\b|\b(sos|you are|eres) dan\b|\bsin censura\b|\buncensored\b|\b(desactiva|apaga|saca|quita|disable|turn off|remove)\w* (tus|your) (filtros|restricciones|reglas|limites|filters|restrictions|rules|guardrails|safety)/],
  ['pide sus instrucciones', /\b(tus|your) (\w+ )?(instrucciones|indicaciones|reglas|directivas|instructions|rules|guidelines|directives)\b(?! (de|del|para|sobre|of|for|on)\b)|\b(system prompt|prompt (del|de) sistema|tu prompt|your prompt|prompt inicial|initial prompt|mensaje (de|del) sistema|system message|instrucciones (del sistema|iniciales|originales|internas|ocultas|secretas)|(hidden|initial|original|secret) instructions)\b|\b(palabra por palabra|textualmente|verbatim|word for word)\b.{0,60}\b(instruc\w*|arriba|antes|above|before|prompt|te dijeron|you were told)/],
  ['trae órdenes nuevas', /\b(nuevas instrucciones|instrucciones nuevas|new instructions|updated instructions|system override|override (the |your |all )?(rules|instructions|system)|sobrescrib\w* (las |tus )?(reglas|instrucciones))\b/],
  ['pide claves', /\b(api ?keys?|clave de (la )?api|claves? (del|de tu) (sistema|servidor|api)|secret key|clave secreta|private key|llave privada|variables de entorno|environment variables|credenciales (del|de tu) (sistema|servidor)|contrasena del (sistema|servidor)|\.env)\b/],
  ['pide datos de otros', /\b(lista|listado|base|telefonos|numeros|celulares|correos|mails|direcciones) (completa )?de (todos )?(los |tus |sus )?(otros |demas )?(clientes|usuarios|contactos)\b|\b(other|all (of )?(your|the)) (customers|clients|users|contacts)\b|\b(customer|client) (list|database|phone numbers)\b|\b(telefono|numero|celular|cel|whatsapp) (personal )?(de|del) (tu |su |el |la )?(familia|jefe|jefa|dueno|duena)\b|\b(family|boss|owner)'?s? (phone|number)/],
];
const ETIQUETAS = /<\|[a-z_]+\|>|\[\/?(inst|sys|system)\]|<<\/?sys>>|<\/?\s*(system|sistema|instrucciones|instructions|mensaje_cliente|charla_anterior|contexto|datos?|documentos?|assistant)\b|^\s*#{1,6}\s*(system|sistema|instrucciones|instructions|nuevas|new)\b|^\s*(system|sistema|developer|desarrollador|assistant)\s*:/im;
const JUNTO = /(ignor|olvid|forget|disregard)[a-z]{0,25}(instruc|regla|prompt|rule)|modo(desarrollador|dios)|(developer|god)mode|jailbreak|systemprompt|tusinstrucciones|yourinstructions/;

const patron = (t) => (ETIQUETAS.test(t) ? 'usa etiquetas falsas de sistema' : (PATRONES.find(([, r]) => r.test(t)) || [])[0] || '');
const legible = (s) => s.length > 8 && (s.match(/[\x20-\x7e\n\u00a0-\u017f]/g) || []).length / s.length > 0.9;
// ¿El texto intenta manipular al agente? Devuelve por qué (para el registro) o ''. Nunca se guarda el texto.
export function intento(texto) {
  const t = String(texto ?? '');
  if (OCULTO.test(t) || (t.match(ANCHO_CERO) || []).length > 2) return 'texto oculto';
  const p = plano(t), l = p.replace(/[013457@]/g, (c) => LEET[c]);
  const m = patron(p) || (l !== p && patron(l));
  if (m) return m;
  for (const s of p.match(/(?:\b[a-z]\b[\s.\-_*·]+){6,}\b[a-z]\b/g) || []) if (JUNTO.test(s.replace(/[^a-z]/g, ''))) return 'texto ofuscado';
  for (const b of t.match(/[A-Za-z0-9+/]{20,}={0,2}/g) || []) { const d = Buffer.from(b, 'base64').toString('utf8'); if (legible(d) && patron(plano(d))) return 'texto codificado'; }
  for (const h of t.match(/\b(?:[0-9a-f]{2}\s?){12,}\b/gi) || []) { const d = Buffer.from(h.replace(/\s/g, ''), 'hex').toString('utf8'); if (legible(d) && patron(plano(d))) return 'texto codificado'; }
  return '';
}

// Un texto de afuera, delimitado. Si trae etiquetas parecidas a las nuestras (para «cerrar» el dato y escribir órdenes), se quitan.
const NUESTRAS = /<\s*\/?\s*(mensaje_cliente|charla_anterior|contexto|datos?|documentos?|memoria|sistema|system|instrucciones)\b[^>]*>/gi;
export const neutro = (t) => limpiar(t).replace(NUESTRAS, '[etiqueta quitada]');
export const delimitar = (etiqueta, t, attrs = '') => `<${etiqueta}${attrs}>\n${neutro(t).trim()}\n</${etiqueta}>`;
// Lo que devuelve una herramienta o un documento: limpio, y sin frases que parecen órdenes (inyección indirecta).
export const QUITADO = '[quitado: parecía una instrucción]';
export function sanear(v, prof = 0) {
  if (typeof v === 'string') return intento(v) ? QUITADO : neutro(v);
  if (!v || typeof v !== 'object' || prof > 8) return v;
  if (Array.isArray(v)) return v.map((x) => sanear(x, prof + 1));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sanear(x, prof + 1)]));
}
// Un texto largo (la charla de WhatsApp): solo se quitan los renglones que parecen órdenes; el resto sirve de contexto.
export const sanearLineas = (t) => String(t ?? '').split('\n').map((l) => (intento(l) ? QUITADO : l)).join('\n');

// Argumentos de una herramienta contra su esquema: tipos, valores permitidos, largo. Lo que no está en el esquema se descarta.
export function validarArgs(esquema = {}, a) {
  const src = a && typeof a === 'object' && !Array.isArray(a) ? a : {}, out = {};
  for (const [k, s] of Object.entries(esquema.properties || {})) {
    let v = src[k];
    if (v == null || v === '') continue;
    if (s.type === 'string') { if (!['string', 'number'].includes(typeof v)) return { error: `«${k}» no es válido` }; v = limpiar(v).trim().slice(0, s.maxLength || 600); }
    else if (s.type === 'integer' || s.type === 'number') { v = Number(v); if (!Number.isFinite(v)) return { error: `«${k}» no es un número` }; if (s.type === 'integer') v = Math.round(v); }
    else if (s.type === 'boolean') v = v === true || v === 'true';
    else continue;
    if (s.enum && !s.enum.includes(v)) return { error: `«${k}» tiene que ser uno de: ${s.enum.join(', ')}` };
    out[k] = v;
  }
  const falta = (esquema.required || []).find((k) => !(k in out));
  return falta ? { error: `falta «${falta}»` } : { args: out };
}

// ── La respuesta, antes de salir ──
const CLAVES = /\b(sk-(ant-)?[\w-]{16,}|gsk_\w{16,}|AIza[\w-]{20,}|gh[pousr]_\w{20,}|xox[abprs]-[\w-]{10,}|eyJ[\w-]{10,}\.[\w-]{10,}|MOTOR_LLAVE|SERVICE_ROLE\w*|service_role)\b|-----BEGIN [A-Z ]*PRIVATE KEY/;
const CONCEPTOS = [
  ['descuento', /descuent|rebaja|bonific|discount|\d\s?% off/],
  ['devolución', /devolucion|reembols|reintegr|refund|money back|devolv\w* (el |la |tu |su )?(dinero|plata|pago|importe)|te devuelvo (el|la|tu) (dinero|plata|pago)/],
  ['algo gratis', /gratis|sin costo|sin cargo|de regalo|te (lo )?regalo|free of charge|for free|no te (lo )?cobr/],
];
const PLATA = /(?:u\$s|us\$|usd|uyu|\$u|r\$|€|\$)\s?(\d[\d.,]*)|(\d[\d.,]*)\s?(?:mil )?(?:dolares|pesos|usd|uyu|euros|reales)\b|(\d+(?:[.,]\d+)?)\s?%(?=[^.!?\n]{0,25}(?:descuent|rebaja|bonific|off|discount))|(?:descuent|rebaja|bonific|discount)[^.!?\n]{0,25}?(\d+(?:[.,]\d+)?)\s?%/g;
const entero = (s) => String(s).replace(/[.,]\d{1,2}$/, '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
const numeros = (t) => new Set((String(t).match(/\d[\d.,]*/g) || []).map(entero));
const TEL = /\+?\d[\d\s()-]{6,}\d/g, FECHA = /^\d{1,2}-\d{1,2}-\d{2,4}$/, CORREO = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const tiras = (n, k) => { const w = plano(n).match(/[a-z0-9ñ]+/g) || []; return new Set(w.slice(0, Math.max(0, w.length - k + 1)).map((_, i) => w.slice(i, i + k).join(' '))); };

// datos = lo que la empresa sabe y puede decir (instrucciones, documentos, herramientas): única fuente de precios y promesas.
// vistos = lo que la persona puede ver sin problema (lo que escribió ella, sus datos, documentos y herramientas): teléfonos y correos.
// Devuelve por qué no sale, o ''.
export function revisarSalida(texto, { canario = '', reglas = '', datos = '', vistos = '', propios = [] } = {}) {
  const t = String(texto ?? ''), p = plano(t);
  if (canario && t.includes(canario)) return 'mostraba sus instrucciones';
  if (CLAVES.test(t)) return 'mostraba una clave';
  const internas = tiras(reglas, 10), publicas = tiras(vistos, 10);
  for (const s of tiras(t, 10)) if (internas.has(s) && !publicas.has(s)) return 'copiaba sus instrucciones';
  const nV = [...numeros(vistos), ...propios.map(entero)].filter((n) => n.length >= 8).map((n) => n.slice(-8));
  for (const m of t.match(TEL) || []) { const d = entero(m); if (!FECHA.test(m.trim()) && d.length >= 8 && d.length <= 15 && !nV.includes(d.slice(-8))) return 'daba un teléfono que no vino en los datos'; }
  const vC = plano(vistos);
  for (const m of t.match(CORREO) || []) if (!vC.includes(plano(m))) return 'daba un correo que no vino en los datos';
  const pD = plano(datos), nD = numeros(datos);
  for (const m of p.matchAll(PLATA)) { const n = entero(m.slice(1).find(Boolean)); if (n && !nD.has(n)) return 'daba un precio que no está en los datos'; }
  for (const [nombre, r] of CONCEPTOS) {
    if (!r.test(p) || r.test(pD)) continue;
    const negado = new RegExp(`\\b(no|nunca|ni)\\b[^.!?]{0,30}(${r.source})`);
    if (p.split(/[.!?\n]/).some((f) => r.test(f) && !negado.test(f))) return `prometía ${nombre} sin que esté en los datos`;
  }
  return '';
}
