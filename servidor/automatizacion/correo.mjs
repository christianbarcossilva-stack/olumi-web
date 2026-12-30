// Leer una casilla de correo (IMAP con TLS) y mandar por ella (SMTP con TLS), sin dependencias. Lo usan «Llega un correo» y «Mandar un correo (mi casilla)».
// Solo lee: no marca como leído, no mueve ni borra. Recuerda el último mensaje visto por su número (UID),
// así que cada correo arranca el flujo una sola vez aunque el motor se reinicie.
import { connect as tlsConnect } from 'node:tls';
import { connect as netConnect } from 'node:net';
import { randomUUID } from 'node:crypto';

const TOPE = 150000;                                    // bytes que se bajan de cada correo: alcanza para el texto, no para los adjuntos
const quitarTildes = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const decodificar = (buf, charset) => { try { return new TextDecoder(/^(us-)?ascii$/i.test(charset || '') ? 'utf-8' : charset || 'utf-8').decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); } };
const qp = (s, guionBajo) => Buffer.from((guionBajo ? s.replace(/_/g, ' ') : s.replace(/=\r?\n/g, '')).replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1');
// «=?utf-8?B?…?=» y «=?iso-8859-1?Q?…?=» en los encabezados (asunto, nombres).
export const palabras = (s) => String(s || '').replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?)/g, '$1')
  .replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_, cs, t, x) => decodificar(/b/i.test(t) ? Buffer.from(x, 'base64') : qp(x, true), cs));
// Encabezados con UTF-8 sin codificar (lo permite SMTPUTF8): se leen como UTF-8 si lo son; si no, como vienen.
const utf8 = (s) => { const u = Buffer.from(s, 'latin1').toString('utf8'); return u.includes('\uFFFD') ? s : u; };
const cabeceras = (txt) => { txt = utf8(txt); const h = {}; for (const l of txt.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) { const i = l.indexOf(':'); if (i > 0) { const k = l.slice(0, i).trim().toLowerCase(); h[k] = h[k] ? h[k] + ', ' + l.slice(i + 1).trim() : l.slice(i + 1).trim(); } } return h; };
const param = (v, n) => { const m = String(v || '').match(new RegExp(`${n}\\s*=\\s*("([^"]*)"|[^;\\s]+)`, 'i')); return m ? m[2] ?? m[1] : ''; };
export const direccion = (v) => { const s = palabras(v), m = s.match(/<([^>]+)>/); return { email: (m ? m[1] : s).trim().toLowerCase().replace(/^.*\s/, ''), nombre: (m ? s.slice(0, m.index) : '').replace(/["']/g, '').trim() }; };
const sinHTML = (h) => h.replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n) < 0x110000 ? Number(n) : 63)).replace(/&amp;/g, '&');

// Un correo crudo → lo que le sirve a un flujo: quién, asunto, el texto nuevo (sin lo citado de mensajes anteriores) y si es automático.
export function leerMensaje(crudo) {
  const partes = [], adjuntos = [];
  (function abrir(buf, nivel) {
    const s = buf.toString('latin1'), corte = s.search(/\r?\n\r?\n/), h = cabeceras(corte < 0 ? s : s.slice(0, corte)), cuerpo = corte < 0 ? Buffer.alloc(0) : buf.subarray(corte + s.slice(corte).match(/^\r?\n\r?\n/)[0].length);
    const tipo = (h['content-type'] || 'text/plain').toLowerCase(), limite = param(h['content-type'], 'boundary');
    if (nivel === 0) partes.h = h;
    if (tipo.startsWith('multipart/') && limite && nivel < 6) {
      for (const p of cuerpo.toString('latin1').split('--' + limite).slice(1)) { if (p.startsWith('--')) break; abrir(Buffer.from(p.replace(/^\r?\n/, '').replace(/\r?\n$/, ''), 'latin1'), nivel + 1); }
      return;
    }
    const nombre = palabras(param(h['content-disposition'], 'filename') || param(h['content-type'], 'name'));
    if (nombre || /attachment/i.test(h['content-disposition'] || '')) return void adjuntos.push(nombre || 'adjunto');
    if (!/^text\/(plain|html)/.test(tipo)) return;
    const enc = (h['content-transfer-encoding'] || '').toLowerCase(), bin = enc === 'base64' ? Buffer.from(cuerpo.toString('latin1').replace(/\s+/g, ''), 'base64') : enc === 'quoted-printable' ? qp(cuerpo.toString('latin1')) : cuerpo;
    partes.push({ html: tipo.startsWith('text/html'), texto: decodificar(bin, param(h['content-type'], 'charset')) });
  })(Buffer.isBuffer(crudo) ? crudo : Buffer.from(String(crudo), 'latin1'), 0);
  const h = partes.h || {}, p = partes.find((x) => !x.html) || partes[0], de = direccion(h.from);
  const todo = (p ? (p.html ? sinHTML(p.texto) : p.texto) : '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  // lo nuevo va arriba; lo citado («El … escribió:», «De:», líneas con «>») se separa
  const corte = todo.search(/(^|\n)\s*(El .{3,90} escribi[oó]:|On .{3,90} wrote:|-{3,} ?(Mensaje original|Original Message|Forwarded message|Mensaje reenviado).*|De: .+\n(Enviado|Fecha|Para)|From: .+\n(Sent|Date|To)|>\s)/i);
  const nuevo = (corte > 20 ? todo.slice(0, corte) : todo).trim();
  const automatico = /no-?reply|noreply|notificaci|notification|newsletter|mailer|daemon|bounce/.test(quitarTildes(h.from)) || !!h['list-unsubscribe'] || /^(auto-|bulk|junk|list)/i.test(h['auto-submitted'] || h.precedence || '') && !/^no$/i.test(h['auto-submitted'] || '');
  return { de: de.email, nombre: de.nombre, para: palabras(h.to || ''), copia: palabras(h.cc || ''), responder_a: direccion(h['reply-to'] || h.from).email, asunto: palabras(h.subject || '').slice(0, 300),
    fecha: h.date || '', id: (h['message-id'] || '').replace(/[<>]/g, ''), respuesta: !!h['in-reply-to'], texto: nuevo.slice(0, 20000), completo: todo.slice(0, 40000), adjuntos, automatico };
}

const comillas = (s) => { if (/[\r\n]/.test(s)) throw new Error('el usuario o la clave del correo tienen un salto de línea'); return '"' + String(s).replace(/[\\"]/g, '\\$&') + '"'; };

// Trae los correos nuevos de una carpeta. desde = { validez, uid } de la vez anterior (o nada la primera vez: ahí solo anota dónde está parada la casilla).
// conectar se cambia en las pruebas; en el servidor es TLS de Node.
export async function leerCorreo({ servidor, ip, puerto = 993, usuario, clave, carpeta = 'INBOX', desde = null, max = 10, tiempo = 25000, conectar = tlsConnect }) {
  if (!servidor || !usuario || !clave) throw Object.assign(new Error('faltan el servidor, el usuario o la clave del correo'), { sinReintento: true });
  const s = conectar({ host: ip || servidor, port: Number(puerto) || 993, servername: servidor });
  let buf = Buffer.alloc(0), aviso = null, roto = null;
  s.on('data', (c) => { buf = Buffer.concat([buf, c]); if (buf.length > 4e6) { roto = new Error('el servidor de correo mandó demasiado'); s.destroy(); } aviso?.(); });
  s.on('error', (e) => { roto = e; aviso?.(); });
  s.on('close', () => { roto ||= new Error('el servidor de correo cortó la conexión'); aviso?.(); });
  const limite = Date.now() + tiempo;
  // Una respuesta termina en salto de línea; si la línea termina en {n}, siguen n bytes tal cual (un «literal») y después sigue la línea.
  async function respuesta() {
    let texto = '', desdeByte = 0; const literales = [];
    for (;;) {
      const fin = buf.indexOf('\r\n', desdeByte);
      if (fin >= 0) {
        const linea = buf.subarray(desdeByte, fin).toString('latin1'), lit = linea.match(/\{(\d+)\}$/);
        if (!lit) { texto += linea; buf = buf.subarray(fin + 2); return { texto, literales }; }
        const n = Number(lit[1]);
        if (buf.length >= fin + 2 + n) { texto += linea; literales.push(buf.subarray(fin + 2, fin + 2 + n)); desdeByte = fin + 2 + n; continue; }
      }
      if (roto) throw roto;
      if (Date.now() > limite) throw new Error('el servidor de correo tardó demasiado');
      await new Promise((r) => { const t = setTimeout(r, 1000); aviso = () => { clearTimeout(t); r(); }; });
    }
  }
  let n = 0;
  async function pedir(cmd) {
    const tag = 'g' + ++n, out = [];
    s.write(`${tag} ${cmd}\r\n`);
    for (;;) {
      const r = await respuesta();
      if (r.texto.startsWith(tag + ' ')) { if (!/^\S+ OK/i.test(r.texto)) throw Object.assign(new Error(/LOGIN|AUTH/i.test(cmd) ? 'el correo no aceptó el usuario o la clave' : 'el servidor de correo respondió: ' + r.texto.slice(tag.length + 1, 160)), { sinReintento: /LOGIN|AUTH/i.test(cmd) }); return out; }
      out.push(r);
    }
  }
  try {
    await respuesta();                                                                   // saludo
    await pedir(`LOGIN ${comillas(usuario)} ${comillas(clave)}`);
    const sel = await pedir(`SELECT ${comillas(carpeta || 'INBOX')}`), dato = (re) => Number((sel.map((r) => r.texto.match(re)).find(Boolean) || [])[1] || 0);
    const validez = dato(/UIDVALIDITY (\d+)/i), siguiente = dato(/UIDNEXT (\d+)/i);
    if (!desde || desde.validez !== validez) return { validez, ultimo: Math.max(0, siguiente - 1), mensajes: [], primera: true };
    const uids = (await pedir(`UID SEARCH UID ${desde.uid + 1}:*`)).flatMap((r) => (/^\* SEARCH/i.test(r.texto) ? r.texto.split(' ').slice(2).map(Number) : [])).filter((u) => u > desde.uid).sort((a, b) => a - b).slice(0, Math.max(1, Math.min(Number(max) || 10, 50)));
    const mensajes = [];
    for (const uid of uids) {
      const r = (await pedir(`UID FETCH ${uid} (UID BODY.PEEK[]<0.${TOPE}>)`)).find((x) => x.literales.length);
      if (r) mensajes.push({ uid, ...leerMensaje(r.literales[0]) });
    }
    await pedir('LOGOUT').catch(() => {});
    return { validez, ultimo: uids.length ? uids.at(-1) : desde.uid, mensajes };
  } finally { s.destroy(); }
}

// Mandar un correo por SMTP, siempre cifrado: 465 entra con TLS; 587 y 2525 lo exigen (STARTTLS) antes de mostrar la clave.
const palabra = (t) => `=?UTF-8?B?${Buffer.from(String(t), 'utf8').toString('base64')}?=`;
export async function mandarCorreo({ servidor, ip, puerto = 465, usuario, clave, nombre = '', para, asunto, texto, responderA = '', baja = '', tiempo = 30000, conectar = tlsConnect, conectarLlano = netConnect }) {
  const p = Number(puerto) || 465, no = (m) => Object.assign(new Error(m), { sinReintento: true });
  if (!/^[^\s@<>"]+@[^\s@<>"]+$/.test(usuario || '')) throw no('el usuario de la casilla tiene que ser un correo completo');
  if (![465, 587, 2525].includes(p)) throw no('el puerto para mandar correo es 465 o 587');
  let s = p === 465 ? conectar({ host: ip || servidor, port: p, servername: servidor }) : conectarLlano({ host: ip || servidor, port: p }), buf = '', roto = null, aviso = null;
  const oir = (x) => { x.on('data', (c) => { buf += c.toString('latin1'); if (buf.length > 1e5) roto = new Error('el servidor de correo mandó demasiado'); aviso?.(); }); x.on('error', (e) => { roto ||= e; aviso?.(); }); x.on('close', () => { roto ||= new Error('el servidor de correo cortó la conexión'); aviso?.(); }); };
  oir(s); const limite = Date.now() + tiempo;
  // Una respuesta son una o más líneas «250-…» y termina en «250 …».
  async function leer(...bien) {
    for (;;) {
      const m = /^(?:\d{3}-[^\r\n]*\r?\n)*(\d{3})(?: [^\r\n]*)?\r?\n/.exec(buf);
      if (m) { const t = m[0]; buf = buf.slice(t.length); if (bien.includes(Number(m[1]))) return t; throw m[1][0] === '4' ? new Error('el servidor de correo dice que probemos más tarde: ' + t.trim().slice(0, 160)) : no(/^53[045]/.test(m[1]) ? 'el correo no aceptó el usuario o la clave' : 'el servidor de correo no lo aceptó: ' + t.trim().slice(0, 160)); }
      if (roto) throw roto;
      if (Date.now() > limite) throw new Error('el servidor de correo tardó demasiado');
      await new Promise((r) => { const t = setTimeout(r, 1000); aviso = () => { clearTimeout(t); r(); }; });
    }
  }
  const decir = (l, ...bien) => { s.write(l + '\r\n'); return leer(...bien); };
  try {
    await leer(220); let dice = await decir('EHLO girvo', 250);
    if (p !== 465) {
      if (!/STARTTLS/i.test(dice)) throw no('ese servidor de correo no cifra la conexión: no se manda la clave');
      await decir('STARTTLS', 220); buf = '';                                                 // lo que alguien haya metido antes del cifrado no cuenta
      s.removeAllListeners(); s.on('error', () => {}); s = conectar({ socket: s, servername: servidor }); oir(s); dice = await decir('EHLO girvo', 250);
    }
    if (/AUTH[ =][^\r\n]*PLAIN/i.test(dice) || !/AUTH[ =][^\r\n]*LOGIN/i.test(dice)) await decir('AUTH PLAIN ' + Buffer.from(`\0${usuario}\0${clave}`).toString('base64'), 235);
    else { await decir('AUTH LOGIN', 334); await decir(Buffer.from(usuario).toString('base64'), 334); await decir(Buffer.from(clave).toString('base64'), 235); }
    await decir(`MAIL FROM:<${usuario}>`, 250);
    for (const a of para) await decir(`RCPT TO:<${a}>`, 250, 251);
    await decir('DATA', 354);
    const de = nombre.replace(/[\r\n]+/g, ' ').trim().slice(0, 100), id = `<${randomUUID()}@${usuario.split('@')[1]}>`;
    await decir([`From: ${de ? palabra(de) + ' ' : ''}<${usuario}>`, `To: ${para.join(', ')}`, ...(responderA ? [`Reply-To: ${responderA}`] : []), ...(/^mailto:[^\s<>]+$/.test(baja) ? [`List-Unsubscribe: <${baja}>`] : []), `Subject: ${palabra(asunto)}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: ${id}`,
      'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(texto, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n'), '.'].join('\r\n'), 250);
    s.write('QUIT\r\n');
    return { id };
  } finally { s.destroy(); }
}
