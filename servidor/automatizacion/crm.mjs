// Girvo · el agente que califica prospectos y deja el CRM de Olumi al día (como el «ahora» del video del agente: lee la charla,
// califica la oportunidad, anota el próximo paso; nadie lo carga a mano).
// Dos herramientas de los agentes:
//   · oportunidad_ver: la oportunidad abierta de quien escribe (por su teléfono), con lo ya calificado y el próximo paso. Solo lee.
//   · oportunidad_calificar: completa las 4 preguntas del termómetro de Olumi (¿tiene plata?, ¿decide él?, ¿para cuándo?, ¿sabe lo que
//     necesita?) y anota el próximo paso para el vendedor. Escribe en Olumi (es un efecto: en prueba no escribe, dice qué habría hecho).
// Lo hacen dos funciones de la base (propuestas/calificar-1512.sql, SIN APLICAR): ahí viven las reglas (lo que contestó una persona no se
// pisa, no se suma un paso si una persona ya programó algo, todo queda en la bitácora). Mientras no estén, la herramienta avisa y no rompe.
// Nunca le escribe al cliente: la respuesta del agente calificador es siempre «(no contestar)».

const corto = (t, n = 90) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
export const PREGUNTAS = {
  pres: { t: 'Plata', v: { si: 'sí', ver: 'lo está viendo', no: 'no' } },
  decide: { t: 'Decide', v: { si: 'sí', no: 'otra persona' } },
  cuando: { t: 'Para cuándo', v: { ya: 'este mes', pronto: 'en 1 a 3 meses', sin: 'sin apuro' } },
  nec: { t: 'Necesidad', v: { si: 'la tiene clara', mas: 'más o menos', no: 'todavía no' } },
};
const TIPOS = ['llamada', 'visita', 'reunion', 'mensaje', 'tarea'];
const telDe = (c) => String(c.contacto || '').replace(/\D/g, '');

// Fecha y hora de Uruguay para el próximo paso: «en N días a las HH:MM» → 'AAAA-MM-DDTHH:MM' (como las actividades de Olumi).
// El fin de semana pasa al lunes, salvo que el cliente haya pedido ese día (dias = 0, hoy).
export function fechaPaso(ahora, dias = 1, hora = '09:00') {
  const n = Math.max(0, Math.min(30, Math.round(Number(dias)) || 0)), hh = /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(hora || '')) ? String(hora).padStart(5, '0') : '09:00';
  const dia = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' });
  let t = Date.parse(dia(ahora) + 'T12:00:00Z') + n * 864e5;
  if (n > 0) while ([0, 6].includes(new Date(t).getUTCDay())) t += 864e5;
  return dia(t) + 'T' + hh;
}
const cuando = (f) => { const d = new Date(f.slice(0, 10) + 'T12:00:00Z'); return `${d.toLocaleDateString('es-UY', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' })} ${f.slice(11, 16)}`; };
const calTexto = (cal) => Object.entries(PREGUNTAS).filter(([k]) => cal[k]).map(([k, p]) => `${p.t.toLowerCase()}: ${p.v[cal[k]]}`).join(' · ');
// Si la función todavía no está en la base, PostgREST contesta 404 «Could not find the function».
const sinFuncion = (e) => /404|PGRST202|could not find the function/i.test(String(e?.message || e));
const AVISO_SIN_FUNCION = 'Olumi todavía no tiene la función para calificar (propuesta calificar-1512.sql sin aplicar). No contestes nada al cliente por esto.';

export const HERRAMIENTAS_CRM = {
  oportunidad_ver: {
    parametros: { type: 'object', properties: {} },
    regla: '- Antes de calificar, mirá con oportunidad_ver qué hay cargado: no repitas lo que ya está ni pises lo que puso una persona.',
    async hacer(c) {
      const tel = telDe(c);
      if (tel.length < 8) return { nada: 'No hay un teléfono para buscar (es una prueba o no vino el número).' };
      try {
        const r = await c.almacen.oportunidad(c.ctx.org, tel);
        if (!r?.oportunidad) return { nada: 'No tiene una oportunidad abierta.' + (r?.cliente ? ` Es de ${r.cliente}.` : '') };
        const o = r.oportunidad;
        return { titulo: o.titulo, etapa: o.etapa, servicio: o.servicio || '', calificado: calTexto(o.calif || {}) || 'nada', califico: o.calif?.por === 'agente' ? 'un agente' : o.calif?.por ? 'una persona del equipo' : 'nadie',
          proximo_paso: o.proximo ? `${o.proximo.titulo} (${cuando(o.proximo.fecha || '')})${o.proximo.del_agente ? ', lo anotó un agente' : ', lo programó una persona'}` : 'nada programado', cliente: r.cliente || '' };
      } catch (e) { if (sinFuncion(e)) return { error: AVISO_SIN_FUNCION }; throw e; }
    },
    resumen: (a, r) => (r?.titulo ? `Miró la oportunidad «${corto(r.titulo, 40)}»` : 'Miró en Olumi: sin oportunidad abierta'),
  },
  oportunidad_calificar: {
    efecto: true,
    parametros: { type: 'object', properties: {
      pres: { type: 'string', enum: ['si', 'ver', 'no'], description: '¿Tiene plata para hacerlo? si = lo tiene aprobado o dijo que lo paga; ver = está comparando o pidiendo precios; no = dijo que no le da. Vacío si no lo dijo.' },
      decide: { type: 'string', enum: ['si', 'no'], description: '¿Habla quien decide? si = decide él; no = tiene que consultarlo con alguien. Vacío si no lo dijo.' },
      cuando: { type: 'string', enum: ['ya', 'pronto', 'sin'], description: '¿Para cuándo lo necesita? ya = este mes; pronto = en 1 a 3 meses; sin = sin apuro. Vacío si no lo dijo.' },
      nec: { type: 'string', enum: ['si', 'mas', 'no'], description: '¿Sabe lo que necesita? si = lo tiene claro (qué, cuánto, dónde); mas = más o menos; no = todavía no. Vacío si no se sabe.' },
      porque: { type: 'string', description: 'Lo que dijo el cliente que lo muestra, en pocas palabras (ej. «lo necesita antes del 20, ya tiene el presupuesto aprobado»)' },
      paso: { type: 'string', description: 'El próximo paso concreto para el vendedor (ej. «Mandarle el presupuesto de 4 cámaras», «Llamarlo para coordinar la visita»). Vacío si ya hay uno que sirve.' },
      paso_tipo: { type: 'string', enum: TIPOS, description: 'Qué tipo de actividad es el próximo paso' },
      paso_en_dias: { type: 'integer', description: 'En cuántos días: 0 = hoy (si pidió algo para hoy), 1 = mañana. Si cae sábado o domingo pasa al lunes.' },
      paso_hora: { type: 'string', description: 'A qué hora, HH:MM (si el cliente dijo una; si no, 09:00)' },
      titulo: { type: 'string', description: 'Si no tiene oportunidad abierta: qué quiere, en pocas palabras (ej. «Kit de cámaras para un local»)' } } },
    regla: '- Calificá con oportunidad_calificar solo con lo que el cliente dijo de verdad: si no lo dijo, dejá esa pregunta vacía. Nunca adivines.',
    async hacer(c, a, h = {}) {
      const tel = telDe(c), calif = Object.fromEntries(Object.keys(PREGUNTAS).filter((k) => PREGUNTAS[k].v[a[k]]).map((k) => [k, a[k]]));
      const paso = corto(a.paso, 120) ? { titulo: corto(a.paso, 120), tipo: TIPOS.includes(a.paso_tipo) ? a.paso_tipo : 'llamada', fecha: fechaPaso(c.ctx.ahora(), a.paso_en_dias ?? 1, a.paso_hora) } : null;
      const crear = h.crear === false ? null : { titulo: corto(a.titulo, 90), nombre: corto(c.nombre, 120), responsable: corto(h.responsable, 120), notas: corto(c.mensaje, 1500) };
      if (!Object.keys(calif).length && !paso) return { nada: 'No había nada para anotar.' };
      const pedido = { org: c.ctx.org, tel, agente: c.agente.nombre, calif, paso, nota: corto(a.porque, 300), crear };
      if (tel.length < 8 && !c.ctx.sombra) return { error: 'No hay un teléfono para saber de quién es la oportunidad.' };
      try {
        const r = await c.ctx.efecto('olumi:calificar', () => c.almacen.calificar(pedido), { ok: true, simulado: true, puestos: Object.keys(calif), paso: paso && { estado: 'nuevo', ...paso } },
          { a: 'Olumi · oportunidad', texto: corto([calTexto(calif), paso && 'próximo paso: ' + paso.titulo].filter(Boolean).join(' · '), 300) });
        // «avisar»: recién se supo que lo necesita este mes (para que el flujo avise una sola vez, no en cada mensaje).
        c.salida.calificado = { calif, paso, ...r, avisar: (r?.puestos || []).includes('cuando') && calif.cuando === 'ya' };
        if (r?.ok === false) return { nada: r.motivo === 'sin_oportunidad' ? 'No tiene una oportunidad abierta y esta herramienta no crea nuevas. Dejalo así.' : 'No se pudo: falta el teléfono.' };
        return { ok: true, ...(r.simulado ? { prueba: 'En prueba no se escribe en Olumi.' } : {}), calificado: calTexto(Object.fromEntries((r.puestos || []).map((k) => [k, calif[k]]))) || 'nada nuevo',
          ...(r.respetados?.length ? { no_cambiado: 'Lo que contestó una persona del equipo quedó como estaba: ' + r.respetados.map((k) => PREGUNTAS[k].t.toLowerCase()).join(', ') } : {}),
          ...(r.paso ? { proximo_paso: r.paso.estado === 'ya_habia' ? `Ya había uno programado por una persona: ${r.paso.titulo}` : `${r.paso.titulo} (${cuando(r.paso.fecha)})` } : {}), ...(r.creada ? { oportunidad: 'nueva' } : {}) };
      } catch (e) { if (sinFuncion(e)) return { error: AVISO_SIN_FUNCION }; throw e; }
    },
    resumen: (a, r) => {
      if (r?.nada) return 'Calificar: no había nada para anotar';
      const p = [r?.calificado && r.calificado !== 'nada nuevo' ? r.calificado : '', r?.proximo_paso ? 'próximo paso: ' + r.proximo_paso : ''].filter(Boolean).join(' · ');
      return `${r?.prueba ? 'Habría calificado' : r?.oportunidad === 'nueva' ? 'Creó y calificó la oportunidad' : 'Calificó la oportunidad'}${p ? ': ' + corto(p, 140) : ''}`;
    },
  },
};
