// MCP: el enchufe común entre las IA y los programas. Girvo lo usa en los dos sentidos:
//   · clienteMCP: un flujo o un agente usa las herramientas de un servidor MCP de afuera.
//   · atenderMCP: un flujo que empieza con «Lo llama una IA» se ofrece como herramienta a Claude, ChatGPT u otra IA (dirección /h/<token>).
// Habla la norma 2026-07-28 (cada pedido va suelto) y también las de 2025, que arrancan con «initialize» y pueden llevar sesión.
export const NUEVA = '2026-07-28';
const VIEJAS = ['2025-11-25', '2025-06-18', '2025-03-26'], K = 'io.modelcontextprotocol/';
const corto = (t, n) => { t = String(t ?? ''); return t.length > n ? t.slice(0, n) + '…' : t; };
const no = (m) => Object.assign(new Error('MCP: ' + m), { sinReintento: true });
// Un valor que viaja en una cabecera: lo que no es texto simple va en base64, como pide la norma.
const cabecera = (v) => (/^[\x21-\x7e]([\x20-\x7e]*[\x21-\x7e])?$/.test(v) && !/^=\?base64\?.*\?=$/.test(v) ? v : `=?base64?${Buffer.from(v, 'utf8').toString('base64')}?=`);
const deCabecera = (v) => { const m = /^=\?base64\?(.*)\?=$/.exec(v || ''); return m ? Buffer.from(m[1], 'base64').toString('utf8') : v; };

// ── Cliente ──
// pedir(url, { headers, body }) → { status, headers, texto }: lo da piezas.mjs, que ya frena las direcciones internas.
export function clienteMCP({ url, clave, pedir, version = '0' }) {
  let id = 0, sesion = null, norma = NUEVA;
  const info = { name: 'Girvo', version };
  async function mandar(metodo, params = {}, extra = {}) {
    const nueva = norma === NUEVA, aviso = metodo.startsWith('notifications/'), n = aviso ? undefined : ++id;
    const p = nueva ? { ...params, _meta: { [K + 'protocolVersion']: NUEVA, [K + 'clientInfo']: info, [K + 'clientCapabilities']: {} } } : params;
    const r = await pedir(url, { body: JSON.stringify({ jsonrpc: '2.0', ...(aviso ? {} : { id: n }), method: metodo, params: p }), headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream',
      ...(clave ? { authorization: 'Bearer ' + clave } : {}), ...(metodo === 'initialize' ? {} : { 'mcp-protocol-version': norma }), ...(sesion ? { 'mcp-session-id': sesion } : {}),
      ...(nueva ? { 'mcp-method': metodo, ...(params.name ? { 'mcp-name': cabecera(params.name) } : {}), ...extra } : {}) } });
    if (aviso) return null;
    return { ...r, json: respuesta(r.texto, n) };
  }
  async function llamar(metodo, params, extra) {
    let r = await mandar(metodo, params, extra);
    // Un servidor de 2025 no entiende el pedido suelto: se saluda con «initialize» y se repite. Un error de la norma nueva no es motivo para eso.
    if (norma === NUEVA && !r.json?.result && ![-32020, -32021, -32602, -32603].includes(r.json?.error?.code) && ![401, 403, 429].includes(r.status) && r.status < 500) {
      norma = VIEJAS[0];
      const s = await mandar('initialize', { protocolVersion: norma, capabilities: {}, clientInfo: info });
      if (s.json?.result) {
        sesion = s.headers?.get?.('mcp-session-id') || null; norma = VIEJAS.includes(s.json.result.protocolVersion) ? s.json.result.protocolVersion : norma;
        await mandar('notifications/initialized');
        r = await mandar(metodo, params);
      } else r = s;
    }
    if (r.status >= 400 && !r.json?.error) throw Object.assign(new Error(`MCP: ${new URL(url).host} respondió ${r.status}`), r.status < 500 && r.status !== 429 ? { sinReintento: true } : {});
    if (r.json?.error) throw no(corto(r.json.error.message || 'el servidor devolvió un error', 300));
    if (!r.json?.result) throw no('esa dirección no contestó como un servidor MCP');
    return r.json.result;
  }
  return {
    async herramientas() {
      const L = []; let cursor;
      for (let i = 0; i < 5; i++) { const r = await llamar('tools/list', cursor ? { cursor } : {}); L.push(...(r.tools || [])); cursor = r.nextCursor; if (!cursor) break; }
      return L.filter((h) => typeof h?.name === 'string' && h.name.length <= 128).slice(0, 100).map((h) => ({ nombre: h.name, titulo: corto(h.title || h.annotations?.title || h.name, 80), descripcion: corto(h.description, 1000), esquema: h.inputSchema && typeof h.inputSchema === 'object' ? h.inputSchema : { type: 'object', properties: {} } }));
    },
    async usar(nombre, args = {}, esquema) {
      const r = await llamar('tools/call', { name: nombre, arguments: args }, deParametros(esquema, args));
      if (r.resultType === 'input_required') throw no(`«${nombre}» pide datos en el momento y un flujo no puede contestarle`);
      const texto = (r.content || []).map((c) => (c.type === 'text' ? c.text : c.type === 'resource' ? c.resource?.text || '' : `(${c.type})`)).join('\n').trim();
      if (r.isError) throw no(corto(texto || `«${nombre}» falló`, 300));
      if (r.structuredContent !== undefined) return r.structuredContent;
      try { return JSON.parse(texto); } catch { return corto(texto, 100000); }
    },
  };
}
// La respuesta viene como JSON o como un chorro de eventos: en los dos casos interesa la que lleva nuestro número.
function respuesta(texto, id) {
  const t = String(texto || '').trim(); if (!t) return null;
  const mirar = (s) => { try { const j = JSON.parse(s); return Array.isArray(j) ? j.find((x) => x?.id === id) : j; } catch { return null; } };
  if (t[0] === '{' || t[0] === '[') return mirar(t);
  for (const ev of t.split(/\r?\n\r?\n/)) { const j = mirar(ev.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n')); if (j && (j.result || j.error) && (j.id === id || j.id == null)) return j; }
  return null;
}
// Parámetros que el servidor pide repetidos en una cabecera (x-mcp-header).
function deParametros(esquema, args, out = {}) {
  for (const [k, s] of Object.entries(esquema?.properties || {})) {
    const v = args?.[k], h = s?.['x-mcp-header'];
    if (h && /^[\w!#$%&'*+.^`|~-]+$/.test(h) && ['string', 'number', 'boolean'].includes(typeof v)) out['mcp-param-' + h.toLowerCase()] = cabecera(String(v));
    else if (s?.properties && v && typeof v === 'object') deParametros(s, v, out);
  }
  return out;
}

// ── Servidor ──
// def = { nombre, titulo, descripcion, parametros: { nombre: qué es } }; correr(args) → { texto, error }.
export const nombreHerramienta = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'flujo';
export async function atenderMCP(m, cab, def, correr, version) {
  const error = (status, code, message, data) => ({ status, cuerpo: { jsonrpc: '2.0', id: m?.id ?? null, error: { code, message, ...(data ? { data } : {}) } } });
  if (!m || typeof m !== 'object' || Array.isArray(m) || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return error(400, -32600, 'Pedido inválido');
  if (m.id === undefined || m.id === null) return { status: 202 };                       // un aviso: se acepta y no se contesta
  const p = m.params && typeof m.params === 'object' ? m.params : {}, pide = p._meta?.[K + 'protocolVersion'] || cab['mcp-protocol-version'], nueva = !!pide && !VIEJAS.includes(pide), yo = { name: 'Girvo', version };
  if (nueva) {
    if (pide !== NUEVA) return error(400, -32022, 'Versión de MCP desconocida', { supported: [NUEVA, ...VIEJAS], requested: pide });
    const mal = cab['mcp-protocol-version'] !== p._meta?.[K + 'protocolVersion'] ? 'MCP-Protocol-Version' : cab['mcp-method'] !== m.method ? 'Mcp-Method' : m.method === 'tools/call' && deCabecera(cab['mcp-name']) !== p.name ? 'Mcp-Name' : '';
    if (mal) return error(400, -32020, `Header mismatch: ${mal}`);
  }
  const bien = (r, cache) => ({ status: 200, cuerpo: { jsonrpc: '2.0', id: m.id, result: nueva ? { resultType: 'complete', ...r, ...(cache ? { ttlMs: 60000, cacheScope: 'private' } : {}), _meta: { [K + 'serverInfo']: yo } } : r } });
  const nombre = nombreHerramienta(def.nombre), props = Object.fromEntries(Object.entries(def.parametros || {}).filter(([k]) => /^[a-zA-Z_]\w{0,40}$/.test(k)).map(([k, v]) => [k, { type: 'string', description: corto(v, 300) }]));
  switch (m.method) {
    case 'initialize': return bien({ protocolVersion: VIEJAS.includes(p.protocolVersion) ? p.protocolVersion : VIEJAS[0], capabilities: { tools: {} }, serverInfo: yo });
    case 'server/discover': return bien({ supportedVersions: [NUEVA, ...VIEJAS], capabilities: { tools: {} } }, true);
    case 'ping': return nueva ? error(404, -32601, 'Method not found') : bien({});
    case 'tools/list': return bien({ tools: [{ name: nombre, title: corto(def.titulo, 80), description: corto(def.descripcion || def.titulo, 1000), inputSchema: { type: 'object', properties: props, additionalProperties: false } }] }, true);
    case 'tools/call': {
      if (p.name !== nombre) return error(200, -32602, `La herramienta «${corto(p.name, 60)}» no existe`);
      const a = p.arguments && typeof p.arguments === 'object' && !Array.isArray(p.arguments) ? p.arguments : {};
      const args = Object.fromEntries(Object.keys(props).filter((k) => a[k] != null).map((k) => [k, corto(typeof a[k] === 'string' ? a[k] : JSON.stringify(a[k]), 20000)]));
      const r = await correr(args);
      return bien({ content: [{ type: 'text', text: corto(r.texto, 100000) }], ...(r.error ? { isError: true } : {}) });
    }
    default: return error(nueva ? 404 : 200, -32601, 'Method not found');
  }
}
