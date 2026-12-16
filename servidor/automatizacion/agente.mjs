// Agentes de Girvo. Un agente es: instrucciones + modelos (con respaldo) + herramientas + memoria + conocimiento de su empresa.
//   · Memoria de la charla: los últimos mensajes con cada persona (se usa cuando el flujo no le pasa la charla real).
//   · Memoria de la persona: datos que el agente anota con «memoria_anotar»; se ven, se corrigen y se borran desde la página.
//   · Conocimiento: documentos de la empresa; los más parecidos al mensaje entran solos y además los puede buscar.
//   · Lo que actúa afuera (crear un pedido, avisar al equipo) puede pedir aprobación: el agente se pausa y sigue con el OK.
//   · Los módulos propios de la empresa (integraciones armadas sin código) también pueden ser herramientas del agente.
// Qué ve la página de cada modelo y herramienta: girvo/catalogo.json → «agentes».
import { moduloImpl } from './bloques.mjs';
import { HERRAMIENTAS_TIENDA } from './tienda.mjs';
import { HERRAMIENTAS_CRM } from './crm.mjs';

const NO_CONTESTAR = /^\(?\s*no contestar\s*\)?\.?$/i;
const corto = (t, n = 60) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// Lo que hace cada herramienta. c = { ctx, almacen, agente, contacto, nombre, mensaje, mem, salida, aviso }.
export const HERRAMIENTAS = {
  olumi_consultar: {
    parametros: { type: 'object', properties: {} },
    async hacer(c) {
      const r = (await c.ctx.p.olumi({ modo: 'contexto', de: '+' + c.contacto, nombre: c.nombre, conClientes: true })) || {};
      return { quienEs: r.quienEs || {}, cliente: r.cliente || null, soporte: r.soporte || null, ticketsAbiertos: r.ticketsAbiertos || [], historial: (r.historial || []).slice(-6) };
    },
    resumen: (a, r) => (r?.quienEs?.nombre ? `Buscó en Olumi: ${r.quienEs.nombre}${r.quienEs.cliente ? ', de ' + r.quienEs.cliente : ''}` : 'Buscó en Olumi: no lo conoce'),
  },
  olumi_pedido: {
    efecto: true,
    parametros: { type: 'object', required: ['titulo', 'resumen', 'tipo'], properties: {
      titulo: { type: 'string', description: 'Máximo 60 letras' },
      resumen: { type: 'string', description: '1 o 2 frases: lugar, equipo, desde cuándo, lo acordado' },
      tipo: { type: 'string', enum: ['soporte', 'comercial', 'administrativo', 'coordinar'] },
      urgente: { type: 'boolean', description: 'Algo dejó de funcionar y frena la operación' },
      empresa: { type: 'string', description: 'La empresa del cliente, si la sabés' } } },
    async hacer(c, a) {
      const tipo = ['soporte', 'comercial', 'administrativo', 'coordinar'].includes(a.tipo) ? a.tipo : 'soporte', empresa = corto(a.empresa, 120);
      const r = (await c.ctx.p.olumi({ modo: 'registrar', registrar: true, autor: 'cliente', de: '+' + c.contacto, nombre: c.nombre, empresa, texto: c.mensaje,
        titulo: corto(a.titulo, 60), resumen: corto(a.resumen, 400), intencion: tipo, tema: tipo, carril: tipo, tipo: a.urgente ? 'emergencia' : 'consulta', urgente: !!a.urgente,
        urgencia: a.urgente ? 'alta' : 'media', destino: empresa ? 'ticket' : 'bandeja', canal: c.canal || 'whatsapp', origen: c.origen || c.agente.nombre })) || {};
      c.salida.pedido = { ticket: r.ticket || '', nuevo: !!r.nuevo };
      return { ok: !!r.ok, ticket: r.ticket || '', nuevo: !!r.nuevo };
    },
    resumen: (a, r) => `${r?.nuevo === false ? 'Sumó al pedido' : 'Creó el pedido'} ${r?.ticket || ''}`.trim(),
  },
  conocimiento_buscar: {
    parametros: { type: 'object', required: ['consulta'], properties: { consulta: { type: 'string', description: 'Qué buscar, en pocas palabras' } } },
    async hacer(c, a) {
      const r = await c.almacen.buscar(c.agente.id, corto(a.consulta, 300), 4);
      return r.length ? r.map((x) => ({ documento: x.titulo, texto: x.texto })) : { nada: 'No hay nada sobre eso en los documentos.' };
    },
    resumen: (a, r) => `Buscó «${corto(a.consulta, 40)}» en los documentos: ${Array.isArray(r) ? r.length + ' resultado' + (r.length > 1 ? 's' : '') : 'nada'}`,
  },
  memoria_anotar: {
    parametros: { type: 'object', required: ['dato'], properties: { dato: { type: 'string', description: 'Un dato corto que sirve para la próxima vez' } } },
    async hacer(c, a) {
      const t = corto(a.dato, 200);
      if (!t) return { ok: false };
      if (!c.mem.hechos.some((h) => h.t.toLowerCase() === t.toLowerCase())) c.mem.hechos = [...c.mem.hechos, { t, c: new Date(c.ctx.ahora()).toISOString() }].slice(-40);
      return { ok: true };
    },
    resumen: (a) => `Anotó: «${corto(a.dato, 70)}»`,
  },
  persona_pasar: {
    efecto: true,
    parametros: { type: 'object', required: ['motivo'], properties: { motivo: { type: 'string', description: 'Por qué conviene que lo vea una persona, en una frase' } } },
    async hacer(c, a) {
      await c.ctx.efecto('whatsapp:aviso', () => c.ctx.p.wa.avisarDueno(c.aviso, `🙋 ${c.agente.nombre} te pasa a ${c.nombre || 'alguien'} (+${c.contacto}): ${corto(a.motivo, 200)}`),
        {}, { a: 'equipo', texto: corto(a.motivo, 200) });
      c.mem.pasado = new Date(c.ctx.ahora()).toISOString(); c.salida.pasado = true;
      return { ok: true };
    },
    resumen: (a) => `Se lo pasó al equipo: ${corto(a.motivo, 70)}`,
  },
  // Catálogo, precios, stock y estado de pedidos del sistema de gestión de la empresa (tienda.mjs). Solo leen.
  ...HERRAMIENTAS_TIENDA,
  // La oportunidad de Olumi de quien escribe: verla y calificarla con el próximo paso (crm.mjs).
  ...HERRAMIENTAS_CRM,
};

// Un módulo propio como herramienta: la IA completa sus campos. Si el módulo cambia algo afuera (no es un GET) cuenta como efecto:
// en prueba no se manda y puede pedir aprobación.
const deModulo = (m, aprobar) => ({
  titulo: m.titulo, descripcion: `${m.titulo}. ${m.ayuda || ''}`.trim().slice(0, 600), aprobar, efecto: (m.pedido?.metodo || 'POST') !== 'GET',
  parametros: { type: 'object', properties: Object.fromEntries((m.campos || []).map((f) => [f.k, { type: 'string', description: String(f.l || f.k).slice(0, 200) }])) },
  async hacer(c, a) {
    const d = {}, aj = { ...Object.fromEntries((m.campos || []).map((f) => [f.k, f.d ?? ''])), ...Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])) };
    await moduloImpl(m).correr(c.ctx, d, aj);
    const r = d[m.guardar_en || m.slug], s = typeof r === 'string' ? r : JSON.stringify(r ?? null);
    return s.length > 6000 ? { recortado: s.slice(0, 6000) } : r ?? { ok: true };
  },
  resumen: () => `Usó «${m.titulo}»`,
});

// Corre el agente con un mensaje. estado = lo que quedó de una pausa por aprobación (si viene con ctx.aprobado, se aprobó).
export async function correrAgente({ ctx, almacen, catalogo, agente, entrada, estado, aviso = 'christian' }) {
  const cfg = agente.config || {}, cat = catalogo.agentes, contactoReal = String(entrada.contacto || 'anonimo').replace(/^\+/, '').slice(0, 60);
  const contacto = ctx.prueba && !contactoReal.startsWith('prueba') ? 'prueba:' + contactoReal : contactoReal;   // la memoria de las pruebas va aparte
  const mem = { hechos: [], charla: [], nombre: '', pasado: null, ...((await almacen.memoria(agente.id, contacto)) || {}) };
  const c = { ctx, almacen, agente, contacto: contactoReal, nombre: entrada.nombre || mem.nombre, mensaje: String(entrada.mensaje || ''), mem, salida: {}, aviso, canal: entrada.canal, origen: entrada.origen };
  // Las herramientas prendidas: las de Girvo y los módulos propios («mod_<slug>»).
  const H = {};
  for (const [n, h] of Object.entries(cfg.herramientas || {})) {
    if (!h?.on) continue;
    if (HERRAMIENTAS[n] && cat.herramientas[n]) H[n] = { ...HERRAMIENTAS[n], titulo: cat.herramientas[n].titulo, descripcion: cat.herramientas[n].descripcion, aprobar: !!h.aprobar, ajustes: h };
    else if (n.startsWith('mod_')) { const m = await almacen.modulo(n.slice(4)); if (m) H[n] = deModulo(m, !!h.aprobar); }
  }
  const activas = Object.keys(H), herramientas = activas.map((n) => ({ nombre: n, descripcion: H[n].descripcion, parametros: H[n].parametros }));
  const modelos = (cfg.modelos || []).filter((m) => cat.modelos[m]);
  if (!modelos.length) modelos.push(Object.keys(cat.modelos)[0]);
  const tope = Number(cfg.tope_usd ?? 10), max = Math.min(Math.max(Number(cfg.pasos) || 5, 1), 10);
  let { T, pasos = 0, usadas = [] } = estado || {}, gasto = 0, modeloUsado = '';

  if (!(await almacen.gastoAgente(agente.id, 0, tope)) || !(await ctx.sumarGasto(0)))
    return { respuesta: '', usadas, sinIA: true, resumen: 'Llegó a su tope de gasto del mes: no contestó' };

  // Lo que sabe antes de pensar: la persona, los documentos que más se parecen al mensaje y las reglas de trabajo.
  const docs = cfg.memoria?.conocimiento === false ? [] : await almacen.buscar(agente.id, c.mensaje, 3).catch(() => []);
  const sistema = [
    cfg.instrucciones || 'Sos un asistente amable y concreto.',
    cfg.memoria?.persona !== false && mem.hechos.length && `## Lo que sabés de esta persona\n${mem.hechos.map((h) => '- ' + h.t).join('\n')}`,
    docs.length && `## Documentos de la empresa que pueden servir\n${docs.map((d) => `### ${d.titulo}\n${d.texto}`).join('\n\n')}`,
    '## Cómo trabajás',
    `- Ahora: ${new Date(ctx.ahora()).toLocaleString('es-UY', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Montevideo' })} (hora de Uruguay).`,
    `- Te escribe: ${c.nombre || 'alguien'} (${contactoReal}).`,
    mem.pasado && `- Ya le pasaste esta charla al equipo (${mem.pasado.slice(0, 10)}).`,
    activas.includes('memoria_anotar') && '- Si la persona te da un dato que sirve para la próxima vez (nombre, empresa, dirección, equipos, cómo prefiere que le hablen), anotalo con memoria_anotar. Nunca anotes datos de salud, documentos, tarjetas ni contraseñas.',
    activas.includes('conocimiento_buscar') && '- Si te preguntan algo que puede estar en los documentos de la empresa, buscalo con conocimiento_buscar antes de contestar. Si no está, no lo inventes.',
    activas.includes('persona_pasar') && '- Si no podés resolverlo, es urgente o pide hablar con una persona, usá persona_pasar.',
    activas.includes('catalogo_buscar') && '- Antes de dar un precio o decir si hay stock, buscalo con catalogo_buscar y usá exactamente lo que devuelve. Nunca inventes precios, stock ni plazos de entrega.',
    activas.includes('pedido_estado') && '- Si preguntan por un pedido, pedí el número si no lo dio y miralo con pedido_estado. Si el pedido no es de quien escribe, decí solo el estado.',
    ...activas.map((n) => H[n].regla),                                 // reglas que trae cada herramienta (las del CRM)
    '- Tu respuesta final es el texto exacto que le llega a la persona. Si no conviene contestar, respondé solo: (no contestar)',
  ].filter(Boolean).join('\n\n');

  if (!T) {
    const previa = !entrada.contexto && cfg.memoria?.charla !== 0 ? mem.charla.slice(-(Number(cfg.memoria?.charla) || 12)).map((m) => ({ rol: m.r === 'a' ? 'agente' : 'usuario', texto: m.t })) : [];
    T = [...previa, { rol: 'usuario', texto: (entrada.contexto ? entrada.contexto.trim() + '\n\nLO NUEVO:\n' : '') + c.mensaje }];
  }

  async function pensar(conHerramientas = true) {
    let error;
    for (const m of modelos) {
      try {
        const r = await ctx.p.chat({ modelo: m, sistema, mensajes: T, herramientas: conHerramientas ? herramientas : [], temperatura: Number(cfg.temperatura ?? 0.3) });
        const [pe, ps] = cat.modelos[m].precio, usd = (r.entra * pe + r.sale * ps) / 1e6;
        gasto += usd; modeloUsado = m;
        await almacen.gastoAgente(agente.id, usd, tope); await ctx.sumarGasto(usd);
        return r;
      } catch (e) { error = e; }
    }
    throw new Error('Ningún modelo respondió: ' + (error?.message || 'sin modelos'));
  }

  // Usa las herramientas que pidió. Si una actúa afuera y pide aprobación (y no es una prueba), se pausa acá.
  async function usar(llamadas, aprobada) {
    for (let i = 0; i < llamadas.length; i++) {
      const l = llamadas[i], h = H[l.nombre], ok = !!h;
      if (ok && h.efecto && h.aprobar && !ctx.sombra && aprobada !== l.id) {
        const titulo = h.titulo;
        return { resumen: `${agente.nombre} quiere ${titulo[0].toLowerCase() + titulo.slice(1)}${l.args?.titulo || l.args?.motivo ? ' · ' + corto(l.args.titulo || l.args.motivo, 80) : ''}`,
          detalle: { bloque: 'ia.agente', herramienta: l.nombre, titulo, args: l.args, contacto: contactoReal, mensaje: corto(c.mensaje, 300) },
          estado: { T, pasos, usadas, pendientes: llamadas.slice(i), aprobar: l.id } };
      }
      let res;
      try { res = ok ? await h.hacer(c, l.args || {}, h.ajustes) : { error: 'Esa herramienta no está disponible.' }; } catch (e) { res = { error: corto(e.message, 200) }; }
      if (ok) usadas.push({ herramienta: l.nombre, resumen: res?.error ? `${h.titulo}: falló` : h.resumen(l.args || {}, res), ok: !res?.error });
      T.push({ rol: 'herramienta', id: l.id, nombre: l.nombre, resultado: res });
    }
    return null;
  }

  let respuesta = null;
  if (estado?.pendientes) { const p = await usar(estado.pendientes, ctx.aprobado ? estado.aprobar : null); if (p) return { espera: p }; }
  while (pasos < max) {
    pasos++;
    const r = await pensar();
    T.push({ rol: 'agente', texto: r.texto, llamadas: r.llamadas });
    if (!r.llamadas.length) { respuesta = r.texto; break; }
    const p = await usar(r.llamadas);
    if (p) return { espera: p };
  }
  if (respuesta === null) { const r = await pensar(false); respuesta = r.texto; }   // se le terminaron los pasos: que conteste con lo que tiene
  respuesta = NO_CONTESTAR.test(respuesta.trim()) ? '' : respuesta.trim();

  const ahora = new Date(ctx.ahora()).toISOString();
  mem.charla = [...mem.charla, { r: 'u', t: corto(c.mensaje, 1500), c: ahora }, ...(respuesta ? [{ r: 'a', t: corto(respuesta, 1500), c: ahora }] : [])].slice(-40);
  if (entrada.nombre) mem.nombre = corto(entrada.nombre, 120);
  await almacen.guardarMemoria(agente.id, contacto, mem);

  return { respuesta, usadas, pasado: !!c.salida.pasado, pedido: c.salida.pedido || null, calificado: c.salida.calificado || null, modelo: modeloUsado, gasto, pasos,
    resumen: (respuesta ? `Contestó: «${corto(respuesta, 70)}»` : 'Decidió no contestar') + (usadas.length ? ` · ${usadas.length} herramienta${usadas.length > 1 ? 's' : ''}` : '') };
}
