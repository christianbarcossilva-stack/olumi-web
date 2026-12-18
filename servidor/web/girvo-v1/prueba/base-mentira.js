// Base de mentira para probar la página de Girvo sin servidor (segunda vuelta 16/12: vigía, agente calificador, «Juntar»). Todo inventado.
// localStorage 'mock.vigia' = 'caido' | 'bien' | 'callado' → existe auto_vigia_ver (vigia-1612.sql) con eso; si no, la función no existe.
// localStorage 'mock.def' = 'tienda' → el editor abre la plantilla «Atención con catálogo» (la de la historia de la web).
// localStorage 'mock.def' = 'juntar' → el flujo que se abre en el editor tiene «Para cada uno» + «Juntar».
// localStorage 'mock.tablero' = '1' → existe auto_tablero (como si se hubiera instalado tablero-1512.sql); si no, la función no existe.
// localStorage 'mock.vacio' = '1' → sin actividad ni pendientes.
(() => {
  const H = 3600e3, ahora = Date.now(), iso = t => new Date(t).toISOString();
  const E1 = '11111111-1111-4111-8111-111111111111', E2 = '22222222-2222-4222-8222-222222222222';
  const F = ['a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000004'];
  const A = ['b1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000003'];
  const vacio = localStorage.getItem('mock.vacio') === '1';
  let r = 7; const azar = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const ej = [];
  let id = 1;
  const PREG = [['¿Tienen generador de 2200?', 'Sí, el de 2200 W sale $ 18.990 y hay 6.', [['catalogo_buscar', 'Buscó «generador 2200» en el catálogo: 2 productos']]],
    ['¿Cómo va mi pedido 10422?', 'Ya salió con Envíos Rápidos, te pasé el seguimiento.', [['pedido_estado', 'Miró el pedido 10422: enviado']]],
    ['Quiero la carpa de techo para 4, ¿me la reservan?', 'Te paso con alguien del equipo para reservarla.', [['catalogo_buscar', 'Buscó «carpa de techo 4» en el catálogo: 2 productos'], ['persona_pasar', 'Se lo pasó al equipo: quiere reservar la carpa de techo para 4']]],
    ['¿Precio del compresor de 50 litros?', 'El de 50 L sale $ 9.890 y hay stock.', [['catalogo_buscar', 'Buscó «compresor 50» en el catálogo: 1 producto']]],
    ['Hola, ¿a qué hora abren el sábado?', 'Los sábados de 9 a 13.', [['conocimiento_buscar', 'Buscó «horario sábado» en los documentos: 1 resultado']]]];
  if (!vacio) for (let i = 0; i < 70; i++) {
    const t = ahora - azar() * 7 * 24 * H, c = 'c' + i, [q, resp, us] = PREG[i % PREG.length], prueba = i % 9 === 0;
    ej.push({ id: id++, flujo_id: F[0], flujo: 'Atención por WhatsApp', empresa: 'Casa Ejemplo', corrida: c, nodo: 'entra', paso: 'whatsapp.entra', estado: 'ok', ms: 12, gasto_usd: 0, detalle: { resumen: 'Escribió +598 99 000 ' + (100 + i) + ': «' + q + '»', sombra: prueba }, creado: iso(t), trabajo: null, reintentable: false });
    ej.push({ id: id++, flujo_id: F[0], flujo: 'Atención por WhatsApp', empresa: 'Casa Ejemplo', corrida: c, nodo: 'agente', paso: 'ia.agente', estado: 'ok', ms: 2100, gasto_usd: 0.0021, detalle: { resumen: 'Contestó: «' + resp + '» · ' + us.length + ' herramienta' + (us.length > 1 ? 's' : ''), usadas: us.map(([h, s]) => ({ herramienta: h, resumen: s, ok: true })), sombra: prueba }, creado: iso(t + 2000), trabajo: null, reintentable: false });
  }
  if (!vacio) for (let i = 0; i < 14; i++) {
    const t = ahora - azar() * 6 * 24 * H, c = 'av' + i;
    ej.push({ id: id++, flujo_id: F[1], flujo: 'Avisar cuando sale el pedido', empresa: 'Casa Ejemplo', corrida: c, nodo: 'salio', paso: 'whatsapp.enviar', estado: 'fin', ms: 300, gasto_usd: 0, detalle: { resumen: 'Habría mandado a +5989900010' + (i % 5) + ': «Hola, tu pedido 1042' + (i % 5) + ' ya salió…»', sombra: true }, creado: iso(t), trabajo: null, reintentable: false });
  }
  if (!vacio) for (let i = 0; i < 3; i++) ej.push({ id: id++, flujo_id: F[3], flujo: 'Correo a la bandeja', empresa: 'Unity Tech', corrida: 'er' + i, nodo: 'correo', paso: 'correo.entra', estado: 'error', ms: 900, gasto_usd: 0, detalle: { error: 'la casilla no aceptó la contraseña', pista: 'Revisá la clave «correo» en Conexiones.', final: true }, creado: iso(ahora - (i + 1) * 3 * H), trabajo: 90 + i, reintentable: true });
  ej.sort((a, b) => Date.parse(b.creado) - Date.parse(a.creado));
  const semana = k => Array.from({ length: 7 }, (_, i) => ej.filter(e => e.flujo_id === k && Math.floor((ahora - Date.parse(e.creado)) / 864e5) === 6 - i).length);
  const serie = Array.from({ length: 7 }, (_, i) => { const d = new Date(ahora - (6 - i) * 864e5); return { dia: d.toISOString().slice(0, 10), corridas: new Set(ej.filter(e => new Date(e.creado).toDateString() === d.toDateString()).map(e => e.corrida)).size, errores: ej.filter(e => e.estado === 'error' && new Date(e.creado).toDateString() === d.toDateString()).length }; });
  const hoy = k => new Set(ej.filter(e => e.flujo_id === k && ahora - Date.parse(e.creado) < 24 * H).map(e => e.corrida)).size;
  const flujos = [
    { id: F[0], org: E1, empresa: 'Casa Ejemplo', receta: 'atencion-tienda', nombre: 'Atención por WhatsApp', descripcion: 'Contesta consultas de productos con precio y stock.', prendido: true, modo: 'real', actualizado: iso(ahora - 30 * H), version: 4, pasos: 8, archivado: false, borrador: false, bloques: ['whatsapp.entra', 'contactos.filtrar', 'ia.agente', 'whatsapp.responder'], fallas: 0, hoy: hoy(F[0]), errores: 0, semana: semana(F[0]), ultima: ej.find(e => e.flujo_id === F[0])?.creado },
    { id: F[1], org: E1, empresa: 'Casa Ejemplo', receta: 'avisos-envio', nombre: 'Avisar cuando sale el pedido', descripcion: '', prendido: true, modo: 'sombra', actualizado: iso(ahora - 50 * H), version: 2, pasos: 6, archivado: false, borrador: true, bloques: ['disparo.cada', 'tienda.cambios', 'para.cada', 'elegir', 'whatsapp.enviar'], fallas: 0, hoy: vacio ? 0 : 4, errores: 0, semana: semana(F[1]), ultima: ej.find(e => e.flujo_id === F[1])?.creado },
    { id: F[2], org: E2, empresa: 'Unity Tech', receta: 'novedades', nombre: 'Llamados y novedades', descripcion: 'Licitaciones nuevas cada dos horas.', prendido: true, modo: 'real', actualizado: iso(ahora - 90 * H), version: 3, pasos: 5, archivado: false, borrador: false, bloques: ['disparo.cada', 'texto.leer', 'solo.nuevos', 'ia.escribir', 'whatsapp.avisarme'], fallas: 0, hoy: 0, errores: 0, semana: [0, 0, 0, 0, 0, 0, 0], ultima: null },
    { id: F[3], org: E2, empresa: 'Unity Tech', receta: 'correo', nombre: 'Correo a la bandeja', descripcion: '', prendido: true, modo: 'real', actualizado: iso(ahora - 200 * H), version: 1, pasos: 4, archivado: false, borrador: false, bloques: ['correo.entra', 'ia.pensar', 'olumi.crear'], fallas: vacio ? 0 : 3, hoy: vacio ? 0 : 3, errores: vacio ? 0 : 3, semana: semana(F[3]), ultima: ej.find(e => e.flujo_id === F[3])?.creado }];
  const agentes = [
    { id: A[0], org: E1, empresa: 'Casa Ejemplo', nombre: 'Atención de Casa Ejemplo', descripcion: 'Productos, precios, stock y pedidos.', prendido: true, version: 3, modelo: 'claude:claude-haiku-5-5', tope: 10, herramientas: 5, personas: 23, documentos: 1, gasto: 0.84 },
    { id: A[1], org: E2, empresa: 'Unity Tech', nombre: 'Vendedor de Unity Tech', descripcion: 'Atiende consultas de Kliva, Olumi y Ondi.', prendido: true, version: 1, modelo: 'claude:claude-sonnet-5-5', tope: 20, herramientas: 3, personas: 2, documentos: 3, gasto: 0.12 },
    { id: A[2], org: E2, empresa: 'Unity Tech', nombre: 'Califica prospectos', descripcion: 'Lee la charla, califica la oportunidad en Olumi y anota el próximo paso.', prendido: true, version: 1, modelo: 'claude:claude-haiku-5-5', tope: 5, herramientas: 2, personas: 0, documentos: 0, gasto: 0.03 }];
  const panel = () => ({ ahora: iso(Date.now()), motor: { id: 1, version: '0.4.0', visto: iso(Date.now() - 20e3), publica: 'x' },
    empresas: [{ id: E1, nombre: 'Casa Ejemplo' }, { id: E2, nombre: 'Unity Tech' }], modulos: [], serie, conexiones_rotas: vacio ? 0 : 1, flujos, agentes,
    aprobaciones: vacio ? [] : [{ id: 7, flujo_id: F[0], flujo: 'Atención por WhatsApp', empresa: 'Casa Ejemplo', nodo: 'agente', resumen: 'Atención de Casa Ejemplo quiere pasarle la charla al equipo · quiere reservar la carpa de techo para 4', detalle: { mensaje: 'Quiero la carpa de techo para 4, ¿me la reservan?' }, creado: iso(ahora - 40 * 60e3) }],
    cola: { esperando: 0, corriendo: 0, trabados: vacio ? 0 : 3 }, gasto: [{ org: E1, empresa: 'Casa Ejemplo', usd: 7.9, tope: 10 }, { org: E2, empresa: 'Unity Tech', usd: 1.2, tope: 20 }], ejecuciones: ej.slice(0, 200) });
  // Lo que devolvería auto_tablero(dias) de tablero-1512.sql, armado con los mismos datos.
  function tablero({ dias = 30 }) {
    const desde = ahora - dias * 864e5, dia = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' }), por = {}, dd = {};
    const ag = { id: A[0], nombre: agentes[0].nombre, empresa: 'Casa Ejemplo', conversaciones: 0, acciones: {}, en_prueba: {}, gasto: 0, ultimas: [] }, der = [];
    const s = (o, k) => (o[k] = (o[k] || 0) + 1);
    for (const e of ej.filter(e => Date.parse(e.creado) >= desde)) {
      const real = !e.detalle.sombra && !e.detalle.prueba, o = real ? ag.acciones : ag.en_prueba;
      if (e.paso === 'ia.agente') { ag.conversaciones++; s(o, 'respuesta'); ag.gasto += e.gasto_usd; if (real) s(dd[dia(e.creado)] ||= {}, 'respuesta');
        for (const u of e.detalle.usadas) { s(o, u.herramienta); if (real) s(dd[dia(e.creado)] ||= {}, u.herramienta); if (u.herramienta === 'persona_pasar') der.push({ creado: e.creado, agente: ag.nombre, flujo_id: F[0], flujo: e.flujo, corrida: e.corrida, motivo: u.resumen.replace(/^Se lo pasó al equipo:\s*/, ''), prueba: !real }); }
        if (ag.ultimas.length < 3) ag.ultimas.push({ creado: e.creado, resumen: e.detalle.resumen, flujo: e.flujo, prueba: !real }); }
    }
    return { ahora: iso(ahora), dias, serie: Array.from({ length: dias }, (_, i) => { const x = dia(ahora - (dias - 1 - i) * 864e5); return { dia: x, acciones: dd[x] || {} }; }),
      agentes: [ag, { id: A[1], nombre: agentes[1].nombre, empresa: 'Unity Tech', conversaciones: 0, acciones: {}, en_prueba: {}, gasto: 0, ultimas: [] }],
      flujos: [{ id: F[1], nombre: 'Avisar cuando sale el pedido', empresa: 'Casa Ejemplo', avisos: 0, habria: ej.filter(e => e.flujo_id === F[1] && Date.parse(e.creado) >= desde).length }], derivaciones: der };
  }
  const agente = ({ agente: idA }) => { const a = agentes.find(x => x.id === idA); if (a && idA === A[2]) { const c = leerJ('/girvo/catalogo-nuevo.json').agentes.plantillas.find(p => p.id === 'califica').config;
      return { ...a, config: structuredClone(c), versiones: [{ numero: 1, nota: 'Creado desde «Califica prospectos y actualiza el CRM»', autor: 'admin@ejemplo.uy', creado: iso(ahora - 3 * H) }], memoria: [], documentos: [], flujos: [] }; }
    return a && { ...a, config: { instrucciones: 'Sos quien atiende los mensajes de la tienda.', modelos: ['claude:claude-haiku-5-5'], temperatura: 0.3, pasos: 5, tope_usd: 10, memoria: { charla: 12, persona: true, conocimiento: true },
      herramientas: { catalogo_buscar: { on: true, fuente: localStorage.getItem('mock.fuente') || 'ejemplo', url: '' }, pedido_estado: { on: true, fuente: 'ejemplo' }, persona_pasar: { on: true }, memoria_anotar: { on: true } }, pruebas: [] },
    versiones: [{ numero: 3, nota: 'Creado desde «Atención y ventas de una tienda»', autor: 'admin@ejemplo.uy', creado: iso(ahora - 30 * H) }], memoria: [], documentos: [{ id: 1, titulo: 'Horarios y envíos', origen: '', partes: 1, letras: 820, creado: iso(ahora - 40 * H) }], flujos: [{ id: F[0], nombre: 'Atención por WhatsApp' }] }; };
  const RPC = {
    is_platform_admin: () => true, auto_panel: panel, auto_conexiones: () => ({ publica: 'x', claves: [{ org: E1, nombre: 'evolution', ok: true }, { org: E2, nombre: 'correo', ok: false, detalle: 'la casilla no aceptó la contraseña' }, { org: E1, nombre: 'anthropic', ok: true }] }),
    auto_corridas: () => [], auto_corrida: ({ corrida }) => ej.filter(e => e.corrida === corrida), auto_agente: agente, auto_cambiar: () => true,
    auto_flujo: ({ flujo }) => { const f = flujos.find(x => x.id === flujo); return f && { ...f, org: f.org, token: 'x'.repeat(32), definicion: window.__def || { nodos: [], enlaces: [] }, borrador: null, versiones: [], pasos: [], si_falla_flujo: null, fallas: 0 }; },
    auto_borrador: () => true,
    auto_tablero: a => (localStorage.getItem('mock.tablero') === '1' ? tablero(a) : undefined),
    auto_vigia_ver: () => { const m = localStorage.getItem('mock.vigia'), s = Math.floor(Date.now() / 1000); if (!m) return undefined;
      const hist = ['15/12 21:40 cayó: El disco: se está llenando (más del 88 %)', '15/12 22:05 volvió: El disco', '15/12 22:10 correo mandado a la casilla de avisos: [Unity Tech] Ya volvió a andar'];
      if (m === 'caido') return { visto: iso(Date.now() - 2 * 60e3), fallando: [{ que: 'Las fotos y archivos', falla: 'no responden', desde: s - 25 * 60 }, { que: 'El respaldo de la base', falla: 'no salió en las últimas 30 horas', desde: s - 5 * 3600 }], historia: [...hist, '16/12 09:35 cayó: Las fotos y archivos: no responden'] };
      return { visto: iso(Date.now() - (m === 'callado' ? 45 : 3) * 60e3), fallando: [], historia: hist }; },
  };
  window.__rpcs = [];
  function leerJ(u) { try { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return JSON.parse(x.responseText); } catch { return null; } }
  try { const x = new XMLHttpRequest(); x.open('GET', '/girvo/plantillas/avisos-envio.json', false); x.send(); window.__def = JSON.parse(x.responseText); } catch { /* sin plantilla */ }
  if (localStorage.getItem('mock.def') === 'tienda') { window.__def = leerJ('/girvo/plantillas/atencion-tienda.json'); window.__def.notas = []; window.__def.nodos.forEach(n => { if (n.bloque === 'ia.agente') n.ajustes = { ...n.ajustes, agente: A[0] }; }); }   // la web pública de Girvo (fotos.mjs)
  if (localStorage.getItem('mock.def') === 'instagram') window.__def = leerJ('/girvo/plantillas/atencion-instagram.json');
  if (localStorage.getItem('mock.def') === 'juntar') window.__def = { v: 1, nodos: [
    { id: 'cada', bloque: 'disparo.cada', nombre: 'Cada 2 horas', x: 0, y: 0, ajustes: { cada: 2, unidad: 'horas' } },
    { id: 'leer', bloque: 'web.pedido', nombre: 'Traer los llamados', x: 280, y: 0, ajustes: { metodo: 'GET', url: 'https://llamados.ejemplo.uy/lista.json', guardar_en: 'llamados' } },
    { id: 'uno', bloque: 'para.cada', nombre: 'Para cada llamado', x: 560, y: 0, ajustes: { lista: 'llamados', como: 'llamado' } },
    { id: 'resumir', bloque: 'ia.escribir', nombre: 'Resumirlo', x: 0, y: 200, ajustes: { instrucciones: 'Resumí el llamado en una línea', mensaje: '{{llamado}}', guardar_en: 'resumen', modelos: ['groq:openai/gpt-oss-120b'] } },
    { id: 'juntar', bloque: 'juntar', nombre: 'Juntar', x: 280, y: 200, ajustes: { tomar: 'resumen', guardar_en: 'juntos', esperar_max: 15 } },
    { id: 'avisar', bloque: 'whatsapp.avisarme', nombre: 'Mandarme todo junto', x: 560, y: 200, ajustes: { texto: 'Llamados nuevos ({{juntos_cuantos}}):\n{{juntos}}' } }],
    enlaces: [{ de: 'cada', a: 'leer' }, { de: 'leer', a: 'uno' }, { de: 'uno', a: 'resumir' }, { de: 'resumir', a: 'juntar' }, { de: 'juntar', a: 'avisar' }], notas: [] };
  window.supabase = { createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { email: 'admin@ejemplo.uy' } } } }), signInWithPassword: async () => ({ error: null }), signOut: async () => ({}) },
    rpc: async (n, a = {}) => { window.__rpcs.push([n, a]); const f = RPC[n]; const data = f ? f(a) : undefined;
      return data === undefined ? { data: null, error: { message: 'Could not find the function public.' + n, code: 'PGRST202' } } : { data, error: null }; },
  }) };
})();
