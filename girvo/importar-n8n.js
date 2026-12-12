// Girvo · importar un flujo de n8n: dice nodo por nodo con qué bloque de Girvo se hace (o qué falta)
// y arma un borrador del dibujo para abrir en el editor. Nunca copia claves: las credenciales de n8n quedan afuera.
// Lo usan la página (Cargar → archivo de n8n) y la consola (servidor/automatizacion/importar-n8n.mjs).
const url = (n) => String(n.parameters?.url || '');
const cuerpo = (n) => String(n.parameters?.jsonBody || n.parameters?.body || '');

// Estado de cada equivalencia: «hay» (Girvo tiene el bloque), «falta» (no existe todavía),
// «sobra» (en Girvo no hace falta: lo hace el motor solo) y «revisar» (código de n8n: se pasa a bloques a mano).
const estadoDe = (bloque) => (bloque ? 'hay' : 'falta');

// cron de n8n («40 7-19/2 * * 1-5») → días y horas de «A una hora». Solo lo simple; lo demás queda para revisar.
export function cronAHora(expr) {
  const [mi, ho, dm, me, ds] = String(expr || '').trim().split(/\s+/);
  if (!/^\d+$/.test(mi) || dm !== '*' || me !== '*') return null;
  const rango = (s, max) => { const out = new Set(); for (const p of String(s).split(',')) { const m = p.match(/^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/); if (!m) return null; const a = m[1] === '*' ? 0 : +m[1], b = m[2] ? +m[2] : m[1] === '*' || m[3] ? max : a; for (let i = a; i <= b; i += +(m[3] || 1)) out.add(i); } return [...out]; };
  const hs = rango(ho, 23), dias = ds === '*' || ds === undefined ? [1, 2, 3, 4, 5, 6, 0] : rango(ds, 6);
  if (!hs || !dias) return null;
  const N = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  return { dias: dias.map((x) => N[x % 7]), horas: hs.map((h) => `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`) };
}

// Qué bloque de Girvo hace lo de este nodo de n8n.
export function equivalente(n, flujo) {
  const tipo = String(n.type || '').replace(/^n8n-nodes-base\.|^@n8n\/n8n-nodes-langchain\./, ''), u = url(n), c = cuerpo(n);
  const r = (bloque, nota = '', ajustes) => ({ bloque, nota, ajustes, estado: bloque === null ? (nota.startsWith('no hace falta') ? 'sobra' : 'falta') : bloque === 'revisar' ? 'revisar' : estadoDe(bloque) });
  switch (tipo) {
    case 'webhook': {
      if (/^wa-/.test(n.parameters?.path || '') || flujo.nodes.some((x) => /findMessages|sendText/.test(url(x)) && /evolution/.test(url(x)))) return r('whatsapp.entra', 'webhook de Evolution');
      if (flujo.nodes.some((x) => /respondToWebhook/.test(x.type))) return r('disparo.pedido', 'la app espera la respuesta');
      return r('disparo.aviso');
    }
    case 'scheduleTrigger': {
      const iv = n.parameters?.rule?.interval?.[0] || {};
      if (iv.field === 'minutes' || iv.field === 'hours') return r('disparo.cada', '', { cada: Number(iv.minutesInterval || iv.hoursInterval) || (iv.field === 'hours' ? 1 : 15), unidad: iv.field === 'hours' ? 'horas' : 'minutos' }); const ex = n.parameters?.rule?.interval?.[0]?.expression, h = cronAHora(ex); return h ? r('disparo.hora', `cron «${ex}»`, h) : r('disparo.hora', 'revisar el horario: ' + JSON.stringify(n.parameters?.rule || {}).slice(0, 80)); }
    case 'manualTrigger': return r(null, 'no hace falta: en Girvo está «Probar con un mensaje» y el instalador conecta el webhook');
    case 'emailReadImap': return r('correo.entra', 'cargar el usuario en el paso y la clave de la casilla en Conexiones', { carpeta: n.parameters?.mailbox || 'INBOX' });
    case 'executeWorkflow': return r('flujo.llamar', 'elegir el flujo a correr');
    case 'executeWorkflowTrigger': return r('disparo.flujo');
    case 'errorTrigger': return r('disparo.falla');
    case 'stopAndError': return r('detener', '', { motivo: String(n.parameters?.errorMessage || '').slice(0, 300) });
    case 'set': case 'editFields': return r('datos.editar', 'revisar los datos: las expresiones de n8n pasan a {{dato}}');
    case 'splitInBatches': case 'splitOut': return r('para.cada', 'elegir la lista a recorrer');
    case 'rssFeedRead': return r('texto.leer', 'antes va un «Pedido web» a la dirección del RSS', { formato: 'rss' });
    case 'agent': return r('ia.agente', 'crear el agente en «Agentes» (instrucciones, modelo y herramientas) y elegirlo acá');
    case 'noOp': return r(null, 'no hace falta: un paso que no hace nada');
    case 'if': return r('si');
    case 'switch': return r('elegir');
    case 'wait': return r('esperar');
    case 'convertToFile': return r(null, 'no hace falta: «Audio a texto» recibe el audio tal cual');
    case 'respondToWebhook': return r('webhook.responder');
    case 'dataTable': return r(/get|getAll/.test(n.parameters?.operation || '') ? 'memoria.leer' : 'memoria.guardar', 'la tabla de estado pasa a la memoria del flujo');
    case 'code': {
      const js = String(n.parameters?.jsCode || '');
      if (js.length < 80 && /choices|content|JSON\.parse|return \$input/.test(js)) return r(null, 'no hace falta: «Pensar con IA» ya junta la respuesta');
      if (/remoteJid|messages\.upsert/.test(js)) return r('contactos.filtrar', 'leer el mensaje de Evolution: lo hace «Llega un WhatsApp»; los contactos protegidos, «Filtrar contactos»');
      if (js.length < 400 && /esAudio/.test(js)) return r(null, 'no hace falta: «Audio a texto» deja el texto en {{texto}}');
      if (js.length < 120 && /espera/.test(js)) return r(null, 'no hace falta: «Esperar» ya elige 1 o 4 minutos según lo urgente');
      if (/<item|rss|xml/i.test(js)) return r('texto.leer', 'leer el RSS + «Solo lo nuevo» para no repetir');
      if (/sd\.auto\[/.test(js)) return r(null, 'no hace falta: «Llega un WhatsApp» reconoce lo que escribe el asistente por su marca (🤖, 🚨…)');
      if (/\$getWorkflowStaticData/.test(js) && /(ayuda|comandos|bloquear)/.test(js)) return r('whatsapp.comandos');
      if (/a la brevedad|estimad|frase de robot|robot/.test(js)) return r('whatsapp.responder', 'el control antes de mandar (sin frases de robot, una pregunta, corto) ya está en «Responder por WhatsApp»');
      if (/carril/.test(js) && /(destino|bandeja|ticket)/.test(js)) return r('olumi.pedido', 'arma y crea el pedido con lo que entendió la IA');
      if (/\.records|records\b/.test(js) && /fromMe/.test(js)) return r('whatsapp.charla');
      if (/status\s*:/.test(js) && /body/.test(js)) return r('datos.editar', 'arma la respuesta para «Responder al pedido»');
      if (/\$getWorkflowStaticData/.test(js)) return r('memoria.guardar', 'lo que recordaba con datos estáticos va a la memoria del flujo');
      if (/gasto|tope_usd|encendido/.test(js)) return r('calcular', 'estado y tope del mes: «Leer de la memoria» + «Calcular» + «Si»');
      return r('revisar', 'código de n8n: pasarlo a bloques (Poner datos, Calcular, Si, Elegir) o a un bloque propio');
    }
    case 'httpRequest': {
      if (/generativelanguage|api\.groq\.com\/openai\/v1\/chat/.test(u)) return r('ia.pensar', 'Gemini con Groq de respaldo');
      if (/audio\/transcriptions/.test(u)) return r('audio.texto');
      if (/api\.anthropic\.com/.test(u)) return r('ia.escribir', 'Claude');
      if (/\/message\/sendText\//.test(u)) return /ownerNum|fetchInstances|Mi número/.test(c + JSON.stringify(flujo.connections)) && /(Avisarme|Mandarme|Contestarme|Mostrarme|avisarme|mandarme)/.test(n.name) ? r('whatsapp.avisarme') : r('whatsapp.enviar');
      if (/\/chat\/findMessages\//.test(u)) return r('whatsapp.charla');
      if (/\/instance\/fetchInstances/.test(u)) return r(null, 'no hace falta: «Avisarme por WhatsApp» busca tu número solo');
      if (/\/webhook\/(set|find)\//.test(u)) return r(null, 'no hace falta: el webhook de Evolution lo conecta el instalador');
      if (/functions\/v1\/entrada/.test(u)) return /'contexto'|"contexto"/.test(c) ? r('olumi.consultar') : /soloGuardar:\s*true/.test(c) ? r('olumi.crear', 'solo guarda el mensaje en la charla', { solo_guardar: true, autor: /christian/.test(c) ? 'christian' : 'cliente' }) : r('olumi.crear');
      if (/auth\/v1\/user|rest\/v1\/members/.test(u)) return r('web.pedido', 'ver la sesión y el rol: con «Si falla» → responder 401/403');
      return r('web.pedido', u.startsWith('=') ? 'la dirección usa una expresión de n8n: revisarla' : '', u.startsWith('=') ? { metodo: n.parameters?.method || 'GET' } : { metodo: n.parameters?.method || 'GET', url: u });
    }
    default: return r(null, `nodo «${tipo}» sin equivalente todavía`);
  }
}

// Une los cuartetos «X (Gemini)» → «X · ¿respondió Gemini?» → «X (Groq)» → «X» en un solo paso «Pensar con IA».
const baseIA = (nombre) => { const m = String(nombre).match(/^(.*?)(?: \((?:Gemini|Groq)\)| · ¿respondió Gemini\?| · pasar a Groq)$/); return m ? m[1] : null; };

export function importar(flujo) {
  const nodos = flujo.nodes || [], nombres = new Set(nodos.map((n) => n.name));
  const grupo = (n) => { const b = baseIA(n.name); return b && (nombres.has(b + ' (Gemini)') || nombres.has(b + ' (Groq)')) ? b : null; };
  const filas = [], ids = new Map(), dibujo = { v: 1, nombre: flujo.name || 'Importado de n8n', nodos: [], enlaces: [], notas: [] };
  let k = 0;
  for (const n of nodos) {
    // las notas adhesivas de n8n pasan como notas del dibujo
    if (/stickyNote$/.test(n.type)) { dibujo.notas.push({ id: 'nota' + dibujo.notas.length, x: Math.round((n.position?.[0] || 0) * 1.1), y: Math.round((n.position?.[1] || 0) * 1.1), w: Math.min(520, Math.max(160, Math.round(n.parameters?.width || 240))), h: Math.min(400, Math.max(80, Math.round(n.parameters?.height || 160))), texto: String(n.parameters?.content || '').slice(0, 2000) }); continue; }
    const g = grupo(n) ?? (nombres.has(n.name + ' (Gemini)') ? n.name : null);
    if (g && ids.has(g)) { ids.set(n.name, ids.get(g)); continue; }
    const eq = g ? { bloque: 'ia.pensar', nota: 'Gemini con Groq de respaldo (cuatro nodos de n8n en un paso)', estado: estadoDe('ia.pensar') } : equivalente(n, flujo);
    const politica = n.onError === 'continueErrorOutput' ? 'error' : n.onError === 'continueRegularOutput' || n.continueOnFail ? 'seguir' : null;
    filas.push({ nodo: g || n.name, tipo: g ? 'IA con respaldo' : String(n.type).replace(/^n8n-nodes-base\./, ''), ...eq, ...(politica ? { si_falla: politica } : {}) });
    if (eq.bloque === null || eq.bloque === 'revisar') { ids.set(n.name, null); continue; }
    const id = 'n' + ++k;
    ids.set(n.name, id); if (g) ids.set(g, id);
    dibujo.nodos.push({ id, bloque: eq.bloque, nombre: (g || n.name).slice(0, 60), x: Math.round((n.position?.[0] || 0) * 1.1), y: Math.round((n.position?.[1] || 0) * 1.1),
      ajustes: { ...(eq.ajustes || {}), ...(politica ? { si_falla: politica } : {}) } });
  }
  // Las flechas: las de nodos que no pasan (código, «no hace falta») se saltean hasta el siguiente que sí.
  const sal = (n, i) => (/\.if$/.test(n?.type) ? ['si', 'no'][i] : /\.switch$/.test(n?.type) ? ['a', 'b', 'c', 'd'][i] || 'otro' : n?.onError === 'continueErrorOutput' && i > 0 ? 'error' : 'sigue');
  const porNombre = new Map(nodos.map((n) => [n.name, n]));
  const destinos = (nombre, vistos = new Set()) => {
    if (vistos.has(nombre)) return []; vistos.add(nombre);
    if (ids.get(nombre)) return [ids.get(nombre)];
    return (flujo.connections?.[nombre]?.main || []).flat().filter(Boolean).flatMap((c) => destinos(c.node, vistos));
  };
  const ya = new Set();
  for (const [de, c] of Object.entries(flujo.connections || {})) {
    const a0 = ids.get(de); if (!a0) continue;
    (c.main || []).forEach((lista, i) => (lista || []).forEach((x) => {
      for (const a of destinos(x.node)) {
        const s = sal(porNombre.get(de), i), clave = `${a0}|${a}|${s}`;
        if (a === a0 || ya.has(clave)) continue; ya.add(clave);
        dibujo.enlaces.push({ de: a0, a, ...(s !== 'sigue' ? { salida: s } : {}) });
      }
    }));
  }
  // el dibujo arranca en la esquina: n8n guarda posiciones con cualquier origen
  const todo = [...dibujo.nodos, ...dibujo.notas];
  const bx = Math.min(...todo.map((n) => n.x)), by = Math.min(...todo.map((n) => n.y));
  for (const n of todo) { n.x = Math.round((n.x - bx) / 20) * 20; n.y = Math.round((n.y - by) / 20) * 20; }
  if (!dibujo.notas.length) delete dibujo.notas;
  const cuenta = filas.reduce((o, f) => ((o[f.estado] = (o[f.estado] || 0) + 1), o), {});
  return { nombre: flujo.name || '(sin nombre)', filas, cuenta, dibujo };
}

