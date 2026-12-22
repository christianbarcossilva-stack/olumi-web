// Piezas que usan los bloques y los agentes: IA (con respaldo y tope de gasto), charla con herramientas, audio a texto, WhatsApp (Evolution) y Olumi.
// Las claves salen de la empresa dueña del flujo (ctx.clave), nunca del código.
// Dónde están Olumi y WhatsApp: se cambian con variables del servidor (la base propia y Evolution del servidor nuevo).
const OLUMI = process.env.OLUMI_ENTRADA_URL || 'https://unitytech.uy/base/functions/v1/entrada';
const EVOLUTION = process.env.EVOLUTION_URL || 'http://evolution:8080';
const PRECIO = { entrada: 0.3, salida: 2.5 };   // US$ por millón de tokens, redondeado para arriba a propósito
const IA = {
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', modelo: 'gemini-3.8-flash' },
  groq: { url: 'https://api.groq.com/openai/v1/chat/completions', modelo: 'openai/gpt-oss-120b', extra: { reasoning_effort: 'medium' } },
};
// Proveedores para los agentes (charla con herramientas). El modelo se elige como «proveedor:modelo», p. ej. «claude:claude-sonnet-5-5».
const PROV = {
  claude: { url: 'https://api.anthropic.com/v1/messages', clave: 'anthropic', anthropic: true },
  gemini: { url: IA.gemini.url, clave: 'gemini' },
  groq: { url: IA.groq.url, clave: 'groq', extra: IA.groq.extra },
};
const idSeguro = (s, i) => String(s || 'l' + i).replace(/[^\w-]/g, '_').slice(0, 60);
const leerArgs = (a) => { if (a && typeof a === 'object') return a; try { return JSON.parse(a || '{}') || {}; } catch { return {}; } };
// La charla se guarda en un formato propio (usuario, agente con llamadas, resultado de herramienta) y se traduce al de cada proveedor.
const aOpenAI = (L) => L.map((m, i) => m.rol === 'usuario' ? { role: 'user', content: m.texto }
  : m.rol === 'agente' ? { role: 'assistant', content: m.texto || null, ...(m.llamadas?.length ? { tool_calls: m.llamadas.map((l, j) => ({ id: idSeguro(l.id, j), type: 'function', function: { name: l.nombre, arguments: JSON.stringify(l.args || {}) } })) } : {}) }
  : { role: 'tool', tool_call_id: idSeguro(m.id, i), content: JSON.stringify(m.resultado ?? null) });
function aAnthropic(L) {
  const out = [];
  L.forEach((m, i) => {
    const rol = m.rol === 'agente' ? 'assistant' : 'user';
    const b = m.rol === 'usuario' ? [{ type: 'text', text: m.texto || '…' }]
      : m.rol === 'agente' ? [...(m.texto ? [{ type: 'text', text: m.texto }] : []), ...(m.llamadas || []).map((l, j) => ({ type: 'tool_use', id: idSeguro(l.id, j), name: l.nombre, input: l.args || {} }))]
      : [{ type: 'tool_result', tool_use_id: idSeguro(m.id, i), content: JSON.stringify(m.resultado ?? null) }];
    const u = out.at(-1);
    if (u?.role === rol) u.content.push(...b); else out.push({ role: rol, content: b });
  });
  if (out[0]?.role === 'assistant') out.unshift({ role: 'user', content: [{ type: 'text', text: '(charla anterior)' }] });
  return out;
}

import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { clienteMCP } from './mcp.mjs';
// Pedidos web hechos desde un flujo o un módulo: nunca a direcciones internas (el servidor, la red de Docker, la nube).
export const interna = (ip) => /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip.replace(/^::ffff:/i, '')) || /^(::1?$|f[cd]|fe80)/i.test(ip);
export const resolverDNS = async (h) => (await lookup(h, { all: true })).map((x) => x.address);

export function piezas(ctx, red = fetch, resolver = resolverDNS) {
  const http = async (url, { metodo = 'POST', json, form, headers = {}, tiempo = 60 } = {}) => {
    const r = await red(url, { method: metodo, headers: json ? { 'content-type': 'application/json', ...headers } : headers, body: json ? JSON.stringify(json) : form, signal: AbortSignal.timeout(tiempo * 1000) });
    const txt = await r.text();
    if (!r.ok) throw new Error(`${new URL(url).host} respondió ${r.status}: ${txt.slice(0, 200)}`);
    try { return JSON.parse(txt); } catch { return txt; }
  };
  const tiene = (n) => { try { return !!ctx.clave(n); } catch { return false; } };
  const prohibido = (m) => Object.assign(new Error(m), { sinReintento: true });
  // Pedido web genérico: GET siempre se hace (solo lee); lo demás es un efecto (en prueba se anota y no se manda).
  async function publica(url) {
    let u; try { u = new URL(url); } catch { throw prohibido('la dirección no es válida: ' + String(url).slice(0, 80)); }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || (!u.hostname.includes('.') && !isIP(u.hostname))) throw prohibido('dirección no permitida: ' + u.host);
    const ips = isIP(u.hostname) ? [u.hostname] : await resolver(u.hostname);
    if (!ips.length || ips.some(interna)) throw prohibido('no se permiten pedidos a direcciones internas: ' + u.host);
    return u;
  }
  async function web({ metodo = 'GET', url, cabeceras = {}, cuerpo }) {
    const u = await publica(url);
    const hacer = async () => {
      const r = await red(u.href, { method: metodo, headers: cuerpo && !Object.keys(cabeceras).some((k) => k.toLowerCase() === 'content-type') ? { 'content-type': 'application/json', ...cabeceras } : cabeceras,
        body: metodo === 'GET' ? undefined : cuerpo, redirect: 'manual', signal: AbortSignal.timeout(30000) });
      const txt = (await r.text()).slice(0, 200000);
      if (r.status >= 400) throw new Error(`${u.host} respondió ${r.status}: ${txt.slice(0, 200)}`);
      let datos; try { datos = JSON.parse(txt); } catch { datos = txt; }
      return { estado: r.status, datos };
    };
    return metodo === 'GET' ? hacer() : ctx.efecto('web', hacer, { estado: 200, datos: null }, { a: u.host, texto: `${metodo} ${u.pathname}${cuerpo ? '\n' + String(cuerpo).slice(0, 300) : ''}` });
  }
  const evo = (ruta, json) => http((ctx.ajustes.evolution || EVOLUTION) + ruta, { json, headers: { apikey: ctx.clave('evolution') } });

  return {
    http, web,
    // Un servidor MCP de afuera, con los mismos frenos que un pedido web (nunca una dirección interna).
    mcp: (url, clave, version) => clienteMCP({ url, clave, version, pedir: async (dir, { headers, body }) => {
      const u = await publica(dir), r = await red(u.href, { method: 'POST', headers, body, redirect: 'manual', signal: AbortSignal.timeout(60000) });
      return { status: r.status, headers: r.headers, texto: (await r.text()).slice(0, 2e6) };
    } }),
    // Pide JSON a la IA: primero Gemini, si falla Groq. Si la empresa pasó su tope del mes, devuelve null (la receta sigue sin IA).
    async ia({ sistema, usuario, temperatura = 0.2 }) {
      if (!(await ctx.sumarGasto(0))) return null;
      for (const nombre of ['gemini', 'groq'].filter(tiene)) {
        const p = IA[nombre];
        try {
          const r = await http(p.url, { headers: { authorization: 'Bearer ' + ctx.clave(nombre) }, json: { model: p.modelo, temperature: temperatura, ...p.extra, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }] } });
          const txt = r?.choices?.[0]?.message?.content;
          if (!txt) continue;
          const u = r.usage || {};
          await ctx.sumarGasto(((u.prompt_tokens || 0) * PRECIO.entrada + (u.completion_tokens || 0) * PRECIO.salida) / 1e6);
          try { return JSON.parse(String(txt).replace(/^```(json)?|```$/g, '').trim()); } catch { return {}; }
        } catch { /* probar con la siguiente */ }
      }
      return null;
    },
    // Una vuelta de charla con un modelo: devuelve el texto y las herramientas que quiere usar, con los tokens para el gasto.
    async chat({ modelo, sistema, mensajes, herramientas = [], temperatura = 0.3, maximo = 1500, tiempo = 60 }) {
      const k = modelo.indexOf(':'), p = PROV[modelo.slice(0, k)], nombre = modelo.slice(k + 1);
      if (!p) throw new Error('modelo desconocido: ' + modelo);
      const clave = ctx.clave(p.clave);
      if (p.anthropic) {
        const r = await http(p.url, { headers: { 'x-api-key': clave, 'anthropic-version': '2023-06-01' }, tiempo, json: { model: nombre, max_tokens: maximo, temperature: temperatura, system: sistema, messages: aAnthropic(mensajes),
          ...(herramientas.length ? { tools: herramientas.map((h) => ({ name: h.nombre, description: h.descripcion, input_schema: h.parametros })) } : {}) } });
        const c = r?.content || [];
        return { texto: c.filter((b) => b.type === 'text').map((b) => b.text).join('').trim(), llamadas: c.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, nombre: b.name, args: leerArgs(b.input) })),
          entra: r?.usage?.input_tokens || 0, sale: r?.usage?.output_tokens || 0 };
      }
      const r = await http(p.url, { headers: { authorization: 'Bearer ' + clave }, tiempo, json: { model: nombre, temperature: temperatura, ...p.extra, ...(maximo > 1500 ? { max_completion_tokens: maximo } : {}), messages: [{ role: 'system', content: sistema }, ...aOpenAI(mensajes)],
        ...(herramientas.length ? { tools: herramientas.map((h) => ({ type: 'function', function: { name: h.nombre, description: h.descripcion, parameters: h.parametros } })), tool_choice: 'auto' } : {}) } });
      const m = r?.choices?.[0]?.message;
      if (!m) throw new Error(`${modelo} no devolvió respuesta`);
      return { texto: String(m.content || '').trim(), llamadas: (m.tool_calls || []).map((t, i) => ({ id: idSeguro(t.id, i), nombre: t.function?.name, args: leerArgs(t.function?.arguments) })),
        entra: r.usage?.prompt_tokens || 0, sale: r.usage?.completion_tokens || 0 };
    },
    async transcribir(b64, mime = 'audio/ogg', idioma = 'es') {
      const f = new FormData();
      f.append('file', new Blob([Buffer.from(b64, 'base64')], { type: mime }), 'audio.ogg');
      f.append('model', 'whisper-large-v3-turbo'); f.append('language', idioma); f.append('response_format', 'json');
      const r = await http('https://api.groq.com/openai/v1/audio/transcriptions', { form: f, headers: { authorization: 'Bearer ' + ctx.clave('groq') } });
      return String(r?.text || '').trim();
    },
    wa: {
      charla: (inst, jid) => evo(`/chat/findMessages/${inst}`, { where: { key: { remoteJid: jid } }, page: 1, offset: 60, limit: 60 }),
      enviar: (inst, number, text) => ctx.efecto('whatsapp', () => evo(`/message/sendText/${inst}`, { number, text }), {}, { a: number, texto: text.slice(0, 400) }),
      // Los números cargados en Evolution y si están conectados (sirve para probar la conexión y avisar cuando uno se cae).
      async instancias(nombre) {
        const r = await http((ctx.ajustes.evolution || EVOLUTION) + '/instance/fetchInstances' + (nombre ? `?instanceName=${encodeURIComponent(nombre)}` : ''), { metodo: 'GET', headers: { apikey: ctx.clave('evolution') }, tiempo: 15 });
        return (Array.isArray(r) ? r : r ? [r] : []).map((x) => { const i = x.instance || x; return { nombre: i.name || i.instanceName || '', conectada: (i.connectionStatus || i.status || i.state) === 'open', dueno: String(i.ownerJid || i.owner || '').replace(/@.*/, '') }; });
      },
      // Aviso al chat propio de esa instancia (el número le escribe a sí mismo). Lo usa el motor cuando un flujo falla seguido.
      async avisarDueno(inst, text) {
        const dueno = (await this.instancias(inst))[0]?.dueno;
        if (!dueno) throw new Error(`la instancia «${inst}» no tiene número conectado`);
        return evo(`/message/sendText/${inst}`, { number: dueno, text });
      },
    },
    // Función "entrada" de Olumi: "contexto" solo lee; "registrar" crea o suma al pedido (es un efecto).
    olumi: (cuerpo) => {
      const hacer = () => http(ctx.ajustes.entrada || OLUMI, { json: { org: ctx.org, ...cuerpo }, headers: { 'x-entrada-key': ctx.clave('entrada') } });
      return cuerpo.modo === 'contexto' ? hacer() : ctx.efecto('olumi:' + cuerpo.modo, hacer, { ok: true, nuevo: true, ticket: 'T-SOMBRA', respuesta: '' });
    },
  };
}
