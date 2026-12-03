// Lo que hace cada bloque de Girvo. Lo que se ve de cada uno (título, ayuda, campos) está en admin/automatizacion/catalogo.json,
// que lee también la página. Un bloque recibe los datos del flujo (d) y sus ajustes (aj) y devuelve
// { salida: 'sigue' | 'si' | 'no' | 'fin', esperar: segundos, resumen: 'lo que hizo, en palabras' }.
// Los bloques de tipo «cuando» tienen disparo(cuerpo, aj, ahora): arman los datos iniciales o devuelven null.

export const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const dato = (d, ruta) => String(ruta || '').split('.').reduce((o, k) => (o == null || !Object.hasOwn(Object(o), k) ? undefined : o[k]), d);
// {{a.b}} toma un dato de pasos anteriores; {{a.b|json}} lo escribe como JSON. Solo se leen datos: nunca se ejecuta nada.
export const plantilla = (s, d) => String(s ?? '').replace(/\{\{\s*([\w.]+)\s*(\|json)?\s*\}\}/g, (_, r, j) => {
  const v = dato(d, r);
  return j ? JSON.stringify(v ?? null) : v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
});

const textoDe = (m = {}) => m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.documentMessage?.caption || '';
const tsDe = (r) => { const t = Number(r.messageTimestamp?.low ?? r.messageTimestamp ?? 0); return t > 1e12 ? t : t * 1000; };
const hora = (t) => new Date(t).toLocaleString('es-UY', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Montevideo' });
const CARRILES = ['soporte', 'comercial', 'administrativo', 'coordinar', 'personal', 'spam'];
const TIPO = { soporte: 'falla', comercial: 'presupuesto', administrativo: 'consulta', coordinar: 'trabajo', personal: 'consulta' };
const PARAR = /(no (me )?(escriban|manden|mandes|escribas|contesten) mas|dejen de (escribir|mandar)|no quiero (mas )?mensajes|stop|basta)/;
const corto = (t, n = 90) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

export const BLOQUES = {
  'whatsapp.entra': {
    // Aviso de Evolution → mensaje de una persona, o nada (grupos, estados y lo que manda el propio número no se toman).
    disparo(b, aj, ahora) {
      const ev = String(b.event || '').toLowerCase().replace('_', '.');
      if (!ev.includes('messages.upsert')) return null;
      const x = b.data || {}, key = x.key || {}, jid = String(key.remoteJid || '');
      if (!/@s\.whatsapp\.net$/.test(jid) || key.fromMe) return null;
      const m = x.message || {}, texto = textoDe(m).trim(), audio = m.audioMessage ? (m.base64 || x.base64 || '') : '';
      const foto = !!m.imageMessage, doc = !!m.documentMessage;
      if (!texto && !audio && !foto && !doc) return null;
      return { instancia: aj.instancia || 'tickets', jid, de: jid.replace(/@.*/, ''), nombre: String(x.pushName || '').trim(),
        texto: texto || (foto ? '📷 (mandó una foto)' : doc ? '📎 (mandó un archivo)' : ''), audio, mime: m.audioMessage?.mimetype || 'audio/ogg',
        msgId: key.id || '', llego: ahora, esAudio: false };
    },
    resumen: (d) => `Llegó ${d.audio ? 'un audio' : d.texto.startsWith('📷') ? 'una foto' : d.texto.startsWith('📎') ? 'un archivo' : 'un mensaje'}`,
  },

  // Aviso de una app (Olumi, Ondi, Kliva u otra) a la dirección del flujo: lo que manda queda en {{aviso}}.
  'disparo.aviso': {
    disparo(b, aj, ahora) {
      if (!b || typeof b !== 'object' || Array.isArray(b) || JSON.stringify(b).length > 50000) return null;
      return { aviso: b, recibido: ahora, texto: String(b.texto ?? b.mensaje ?? b.text ?? '').slice(0, 4000), de: String(b.de ?? b.telefono ?? b.email ?? '').replace(/^\+/, '').slice(0, 80), nombre: String(b.nombre ?? '').slice(0, 120) };
    },
    resumen: (d) => (d.texto ? `Llegó un aviso: «${corto(d.texto, 60)}»` : 'Llegó un aviso'),
  },
  // A una hora: lo dispara el reloj del motor (motor.reloj), no un webhook.
  'disparo.hora': { disparo: () => null, hora: true },

  'contactos.filtrar': {
    async correr(ctx, d, aj) {
      if ((aj.bloqueados || {})[d.de] || (await ctx.leer('bloq:' + d.de))) {
        for (const k of Object.keys(d)) delete d[k];          // de un contacto bloqueado no se guarda nada
        return { salida: 'fin', resumen: 'Contacto bloqueado: no se atiende', privado: true };
      }
      return { resumen: 'Pasa: no está bloqueado' };
    },
  },

  'audio.texto': {
    async correr(ctx, d, aj) {
      if (!d.audio) { delete d.audio; return { resumen: 'No era un audio' }; }
      const t = await ctx.p.transcribir(d.audio, d.mime, aj.idioma || 'es');
      delete d.audio; d.esAudio = true; d.texto = t || '(audio que no se pudo leer)';
      return { resumen: t ? `Audio pasado a texto: «${corto(t, 70)}»` : 'No se pudo leer el audio' };
    },
  },

  'esperar': {
    async correr(ctx, d, aj) {
      const t = norm(d.texto), urg = (aj.palabras || []).some((p) => p && t.includes(norm(p)));
      const min = Number(urg ? aj.urgente_minutos ?? 1 : aj.minutos ?? 4);
      d.urgente = urg;
      return { esperar: min * 60, resumen: `Espera ${min} min${urg ? ' (suena urgente)' : ''}` };
    },
  },

  'whatsapp.charla': {
    async correr(ctx, d, aj) {
      let L = [];
      if (!ctx.prueba) {
        const r = await ctx.p.wa.charla(d.instancia, d.jid);
        const recs = [r?.messages?.records, r?.records, r?.messages, Array.isArray(r) ? r : null].find(Array.isArray) || [], vistos = new Set();
        L = recs.filter((x) => x?.key && !vistos.has(x.key.id) && vistos.add(x.key.id)).sort((x, y) => tsDe(x) - tsDe(y))
          .map((x) => ({ id: x.key.id, ts: tsDe(x), quien: x.key.fromMe ? 'Nosotros' : 'Cliente', texto: String(textoDe(x.message) || (x.message?.audioMessage ? '🎤 audio' : '') || (x.message?.imageMessage ? '📷 foto' : '')).slice(0, 600) }))
          .filter((l) => l.texto);
      }
      const yo = L.find((l) => l.id === d.msgId);
      if (yo && d.esAudio) yo.texto = d.texto;
      if (!L.length) L = [{ id: d.msgId, ts: d.llego, quien: 'Cliente', texto: d.texto }];
      const ref = yo ? yo.ts : d.llego - 60000;
      if (L.some((l) => l.quien === 'Cliente' && l.ts > ref + 500 && l.id !== d.msgId)) return { salida: 'fin', resumen: 'Siguió escribiendo: lo toma su último mensaje' };
      let k = L.length - 1; while (k >= 0 && L[k].quien === 'Cliente') k--;
      d.nuevos = L.slice(k + 1).map((l) => l.texto).join('\n') || d.texto;
      d.charla = L.slice(-(aj.mensajes || 40)).map((l) => `[${hora(l.ts)}] ${l.quien}: ${l.texto}`).join('\n');
      if (PARAR.test(norm(d.nuevos))) { d.parar = true; await ctx.guardar('parar:' + d.de, ctx.ahora()); }
      return { resumen: `Leyó ${L.length} mensaje${L.length === 1 ? '' : 's'}${d.parar ? '; pidió que no le escriban' : ''}` };
    },
  },

  'olumi.consultar': {
    async correr(ctx, d) {
      const c = (await ctx.p.olumi({ modo: 'contexto', de: '+' + d.de, nombre: d.nombre, conClientes: true })) || {};
      d.olumi = { quienEs: c.quienEs || {}, clientes: c.clientesNombres || [],
        resumen: { cliente: c.cliente || null, soporte: c.soporte || null, ticketsAbiertos: c.ticketsAbiertos || [], historial: (c.historial || []).slice(-8) } };
      const q = d.olumi.quienEs;
      return { resumen: q.nombre || q.cliente ? `Es ${[q.nombre, q.cliente].filter(Boolean).join(', de ')}` : 'Olumi no lo conoce' };
    },
  },

  'ia.pensar': {
    async correr(ctx, d, aj) {
      const j = await ctx.p.ia({ sistema: plantilla(aj.instrucciones, d), usuario: plantilla(aj.mensaje, d) });
      d[aj.guardar_en || 'ia'] = j || {};
      if (!j) return { resumen: 'Sin IA (tope del mes o servicio caído): sigue con lo básico' };
      return { resumen: Object.entries(j).filter(([, v]) => typeof v === 'string' && v).slice(0, 3).map(([k, v]) => `${k}: ${corto(v, 40)}`).join(' · ') || 'Contestó' };
    },
  },

  // ── Bloques para armar a mano, sin IA ──
  'datos.editar': {
    async correr(ctx, d, aj) {
      const L = Object.entries(aj.valores || {}).filter(([k]) => /^[a-zA-Z_]\w{0,40}$/.test(k) && !['__proto__', 'constructor', 'prototype'].includes(k));
      for (const [k, v] of L) d[k] = plantilla(v, d);
      return { resumen: L.length ? L.slice(0, 3).map(([k]) => `${k} = «${corto(d[k], 30)}»`).join(' · ') : 'No había nada para poner' };
    },
  },
  'web.pedido': {
    async correr(ctx, d, aj) {
      const cab = Object.fromEntries(Object.entries(aj.cabeceras || {}).filter(([k]) => k).map(([k, v]) => [k, plantilla(v, d)]));
      if (aj.conexion) cab.authorization = 'Bearer ' + ctx.clave(aj.conexion);
      const url = plantilla(aj.url, d), r = await ctx.p.web({ metodo: aj.metodo || 'GET', url, cabeceras: cab, cuerpo: aj.cuerpo ? plantilla(aj.cuerpo, d) : undefined });
      d[aj.guardar_en || 'web'] = r.datos;
      return { resumen: `${aj.metodo || 'GET'} ${new URL(url).host} → ${r._sombra ? 'en prueba no se manda' : r.estado}` };
    },
  },
  'whatsapp.enviar': {
    async correr(ctx, d, aj) {
      const numero = plantilla(aj.numero, d).replace(/\D/g, ''), texto = plantilla(aj.texto, d).trim().slice(0, 4000);
      if (numero.length < 8 || !texto) return { salida: 'fin', resumen: 'Falta el número o el texto' };
      if (aj.aprobar && !ctx.sombra && !ctx.aprobado) return { espera: { resumen: `Mandarle un WhatsApp a +${numero}`, detalle: { a: numero, texto } } };
      await ctx.p.wa.enviar(aj.instancia || d.instancia, numero, texto);
      return { resumen: `${ctx.sombra ? 'Habría mandado' : 'Mandó'} a +${numero}: «${corto(texto, 60)}»` };
    },
  },
  'olumi.crear': {
    async correr(ctx, d, aj) {
      const de = plantilla(aj.contacto, d).replace(/[^\d@.a-z_-]/gi, ''), empresa = plantilla(aj.empresa, d).trim(), tipo = aj.tipo || 'soporte', urg = !!aj.urgente;
      const r = (await ctx.p.olumi({ modo: 'registrar', registrar: true, autor: 'cliente', de: /^\d+$/.test(de) ? '+' + de : de, nombre: plantilla(aj.nombre, d), empresa,
        texto: plantilla(aj.texto, d), titulo: corto(plantilla(aj.titulo, d), 60), resumen: corto(plantilla(aj.resumen, d), 400), intencion: tipo, tema: tipo, carril: tipo, tipoEntrada: TIPO[tipo],
        tipo: urg ? 'emergencia' : 'consulta', urgente: urg, urgencia: urg ? 'alta' : 'media', destino: empresa ? 'ticket' : 'bandeja', canal: d.jid ? 'whatsapp' : 'otro', origen: aj.origen || 'Girvo' })) || {};
      d.pedido = { nuevo: !!r.nuevo, ticket: r.ticket || '', respuesta: r.respuesta || '' };
      if (!r.ok) return { salida: 'fin', resumen: 'Olumi no lo anotó' };
      return { resumen: `${empresa ? 'Ticket' : 'Bandeja'} ${r.ticket || ''} (${r.nuevo ? 'nuevo' : 'sumado al abierto'})` };
    },
  },

  // Un agente piensa con sus instrucciones, su memoria y sus herramientas. Si algo necesita aprobación, el flujo espera el OK.
  'ia.agente': {
    async correr(ctx, d, aj) {
      const entrada = { mensaje: plantilla(aj.mensaje, d), contexto: plantilla(aj.contexto, d), contacto: plantilla(aj.contacto, d), nombre: plantilla(aj.nombre, d), canal: d.jid ? 'whatsapp' : 'otro' };
      const r = await ctx.correrAgente(aj.agente, entrada, d.__agente);
      if (r.espera) { d.__agente = r.espera.estado; return { espera: { resumen: r.espera.resumen, detalle: r.espera.detalle } }; }
      delete d.__agente;
      d[aj.guardar_en || 'agente'] = { respuesta: r.respuesta, pasado: !!r.pasado, pedido: r.pedido || null };
      return { resumen: r.resumen, usadas: r.usadas };
    },
  },

  'si': {
    async correr(ctx, d, aj) {
      const v = dato(d, aj.campo), s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v), w = String(aj.valor ?? '');
      const ok = { es: s === w, no_es: s !== w, contiene: norm(s).includes(norm(w)), vacio: !s, no_vacio: !!s, verdadero: v === true || s === 'true' }[aj.condicion || 'es'];
      return { salida: ok ? 'si' : 'no', resumen: `${aj.campo || 'dato'} = «${corto(s, 30)}» → ${ok ? 'Sí' : 'No'}` };
    },
  },

  'olumi.pedido': {
    async correr(ctx, d, aj) {
      const j = d.ia || {}, o = d.olumi || {}, lista = o.clientes || [];
      const carril = CARRILES.includes(j.carril) ? j.carril : 'soporte';
      const urg = ['alta', 'media', 'baja'].includes(j.urgencia) ? j.urgencia : d.urgente ? 'alta' : 'media';
      const cliente = o.quienEs?.cliente || (lista.includes(j.cliente) ? j.cliente : '');   // solo un nombre que exista tal cual
      const aTicket = !!cliente && (carril === 'soporte' || carril === 'coordinar');
      if (j.pidioQueNoEscriba) { d.parar = true; await ctx.guardar('parar:' + d.de, ctx.ahora()); }
      const r = (await ctx.p.olumi({ modo: 'registrar', registrar: true, autor: 'cliente', de: '+' + d.de, nombre: j.nombre || o.quienEs?.nombre || d.nombre,
        empresa: cliente || j.empresa || '', rol: j.rol || '', direccion: j.direccion || '', datos: j.datos && typeof j.datos === 'object' ? j.datos : {},
        texto: (d.esAudio ? '🎤 ' : '') + (d.nuevos || d.texto), resumen: j.resumen || '', titulo: j.titulo || '', intencion: carril, tema: carril,
        tipoEntrada: TIPO[carril], tipo: urg === 'alta' ? 'emergencia' : 'consulta', destino: aTicket ? 'ticket' : 'bandeja', urgente: urg === 'alta',
        canal: 'whatsapp', origen: aj.origen || 'WhatsApp de soporte', carril, urgencia: urg, msgId: d.msgId, esAudio: !!d.esAudio })) || {};
      d.cliente = cliente;
      d.falta = cliente ? String(j.falta || '').slice(0, 120) : 'de qué empresa me escribís';
      d.pedido = { nuevo: !!r.nuevo, ticket: r.ticket || '', respuesta: r.respuesta || '' };
      if (!r.ok || r.repetido) return { salida: 'fin', resumen: r.repetido ? 'Ese mensaje ya estaba anotado' : 'Olumi no lo anotó' };
      return { resumen: `${aTicket ? 'Ticket' : 'Bandeja'} ${r.ticket || ''} (${r.nuevo ? 'nuevo' : 'sumado al abierto'})${urg === 'alta' ? ' · urgente' : ''}` };
    },
  },

  'whatsapp.frenos': {
    async correr(ctx, d, aj) {
      if (aj.respetar_parar !== false && (d.parar || (await ctx.leer('parar:' + d.de)))) return { salida: 'no', resumen: 'Pidió que no le escriban' };
      const ult = (await ctx.leer('ult:' + d.de)) || 0, h = Number(aj.horas ?? 2);
      if (!d.pedido?.nuevo && ctx.ahora() - ult < h * 3600e3) return { salida: 'no', resumen: `Ya se le avisó hace menos de ${h} h` };
      return { salida: 'si', resumen: 'Se le puede contestar' };
    },
  },

  'whatsapp.responder': {
    async correr(ctx, d, aj) {
      const p = d.pedido || {}, crudo = plantilla(aj.texto ?? '{{ia.respuesta}}', d).trim().slice(0, 400);
      const ia = crudo.replace(/\{pedido\}/g, p.ticket || '').trim();
      const robot = /a la brevedad|estimad|su solicitud|hemos recibido|gracias por (comunicarte|escribir|contactarte)|marca (1|uno)|asistente virtual/.test(norm(ia));
      const malo = !ia || robot || (ia.match(/\?/g) || []).length > 1 || ia.length > 320 || /^\s*([-•*]|\d+[).])\s/m.test(ia)
        || (/\{pedido\}/.test(crudo) && !p.ticket) || (p.ticket && p.nuevo && !ia.includes(p.ticket));
      let texto = malo ? plantilla(aj.respaldo ?? '{{pedido.respuesta}}', d).trim() : ia;
      if (aj.preguntar_empresa !== false && !malo && p.nuevo && !d.cliente && !/empresa/.test(norm(ia))) texto += /\?/.test(ia) ? '' : ' ¿De qué empresa me escribís?';
      if (aj.preguntar_falta !== false && malo && p.nuevo && d.falta) texto += '\n¿Me pasás ' + d.falta.replace(/^(el|la|los|las)\s+/i, (x) => x.toLowerCase()).replace(/[?.]+$/, '') + '?';
      if (!texto) return { salida: 'fin', resumen: 'No había nada para mandar' };
      if (aj.aprobar && !ctx.sombra && !ctx.aprobado) return { espera: { resumen: `Mandarle un WhatsApp a ${d.nombre ? d.nombre + ' (+' + d.de + ')' : '+' + d.de}`, detalle: { a: d.de, texto } } };
      await ctx.guardar('ult:' + d.de, ctx.ahora());
      await ctx.p.wa.enviar(aj.instancia || d.instancia, d.de, texto);
      return { resumen: `${ctx.sombra ? 'Habría contestado' : 'Contestó'}: «${corto(texto, 80)}»${malo ? ' (texto de respaldo)' : ''}` };
    },
  },
};

// Módulos propios: integraciones que se arman desde la página (como los nodos de n8n), sin escribir código.
// Un módulo es un pedido web con campos: los campos se completan en cada paso y entran en la dirección, las cabeceras y el cuerpo con {{campo}}.
export function moduloImpl(m) {
  return {
    async correr(ctx, d, aj) {
      const v = Object.fromEntries(Object.entries(aj).map(([k, x]) => [k, typeof x === 'string' ? plantilla(x, d) : x])), base = { ...d, ...v }, p = m.pedido || {};
      const cab = Object.fromEntries(Object.entries(p.cabeceras || {}).filter(([k]) => k).map(([k, x]) => [k, plantilla(x, base)]));
      if (m.conexion) cab[p.auth_cabecera || 'authorization'] = (p.auth_prefijo ?? 'Bearer ') + ctx.clave(m.conexion);
      const r = await ctx.p.web({ metodo: p.metodo || 'POST', url: plantilla(p.url, base), cabeceras: cab, cuerpo: p.cuerpo ? plantilla(p.cuerpo, base) : undefined });
      d[m.guardar_en || m.slug] = r.datos;
      return { resumen: `${m.titulo}: ${r._sombra ? 'en prueba no se manda' : 'respondió ' + r.estado}` };
    },
  };
}
