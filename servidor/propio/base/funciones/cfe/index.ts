// Olumi · factura electrónica (CFE) con Fixed: ambiente de prueba, probar claves, emitir, consultar, imprimir y nota de crédito.
// Reglas de Fixed: https://developers.fixed.uy/openapi.json · Prueba: node servidor/pruebas/cfe/cfe.mjs
// Las claves de Fixed de cada empresa están en cfe_config (solo el servidor las lee).
// Configuración de la función: "Verify JWT" apagado (la sesión se revisa acá adentro).
import { createClient } from 'npm:@supabase/supabase-js@2';

// Claves del proyecto: sirve tanto con las claves nuevas (sb_publishable / sb_secret) como con las viejas
const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const ANON_KEY = pickKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const SERVICE_KEY = pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');

const BASE = {
  testing: 'https://southamerica-east1-fixedtesting-10ce2.cloudfunctions.net/apiFixed',
  produccion: 'https://southamerica-east1-fixedproduccion-fiv2q.cloudfunctions.net/apiFixed',
};
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const n0 = (x) => Number(x) || 0;
const rd = (x, d) => { const n = n0(x), k = 10 ** d; return Math.sign(n) * Math.round(Math.abs(n) * k * (1 + Number.EPSILON)) / k; };
const r2 = (x) => rd(x, 2);
const s = (x, max = 150) => String(x ?? '').trim().slice(0, max);
// El día de Uruguay: el servidor anda en hora universal y de noche ya está en mañana
const hoy = () => new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
const ddmmyyyy = (iso) => { const [y, m, d] = String(iso || '').slice(0, 10).split('-'); return y && m && d ? `${d}/${m}/${y}` : hoy(); };

const digitos = (x) => String(x || '').replace(/\D/g, '');

function clienteFixed(c) {
  if (!c) return null;
  const doc = digitos(c.rut), mail = s(c.email, 150);
  if (!doc && !mail) return null; // sin datos: e-Ticket a consumidor final
  return {
    tipoDocumento: doc.length === 12 ? 2 : 3,
    documento: doc,
    razonSocial: s(c.nombre), nombreComercial: s(c.nombre),
    domicilio: s(c.direccion, 150), localidad: s(c.localidad || c.departamento || 'Montevideo', 60), departamento: s(c.departamento || 'Montevideo', 60),
    domicilioEntrega: s(c.direccion, 150), mailEnvioFactura: mail, telefono: s(c.telefono, 40), observaciones: '',
  };
}

function ventaFixed(f, c, cfg) {
  const desc = n0(f.descuento) / 100, todas = (f.lineas || []).filter((l) => s(l.desc) && rd(l.cant, 3));
  // Fixed no acepta un renglón en cero: lo que va sin cargo se nombra en las observaciones
  const sinCargo = todas.filter((l) => !r2(l.precio)).map((l) => s(l.desc, 120));
  const lineas = todas.filter((l) => r2(l.precio)).map((l) => {
    const cantidad = rd(l.cant, 3), precioUnitario = r2(l.precio);
    return {
      cantidad, descripcion: s(l.desc, 80), descripcionLarga: s(l.desc, 500),
      rubro: s(cfg.rubro || 'Servicios técnicos', 60), tasaIva: f.iva ? 'Basic' : 'Exe',
      descuentoMonto: r2(cantidad * precioUnitario * desc), precioUnitario,
    };
  });
  // El IVA va renglón por renglón, como lo calcula Fixed: sobre el total daría centésimos de diferencia y lo rechaza (E15)
  const total = r2(lineas.reduce((a, l) => { const importe = r2(l.cantidad * l.precioUnitario - l.descuentoMonto); return a + (f.iva ? r2(importe * 1.22) : importe); }, 0));
  const credito = f.vence && f.fecha && f.vence > f.fecha;
  return {
    cliente: clienteFixed(c), fecha: ddmmyyyy(f.fecha), moneda: f.moneda === 'USD' ? 'USD' : 'UYU', montoBruto: 0,
    lineasVenta: lineas, observaciones: s([s(f.notas, 1000), sinCargo.length ? 'Sin cargo: ' + sinCargo.join('; ') : ''].filter(Boolean).join('\n'), 2000), totalAPagar: total, redondear: false,
    formaDePago: credito ? 'credito' : 'contado', ordenCompra: s(f.numero, 50), ...(cfg.local ? { local: cfg.local } : {}),
  };
}

// Lo que Fixed rechazaría, dicho antes y en palabras simples
function falta(venta, c) {
  if (!venta.lineasVenta.length) return 'La factura no tiene ningún renglón con descripción, cantidad y precio.';
  if (venta.lineasVenta.some((l) => l.cantidad < 0 || l.precioUnitario < 0)) return 'Hay un renglón en negativo. Para rebajar, usá el descuento de la factura.';
  const doc = digitos(c && c.rut);
  if (doc && ![7, 8, 12].includes(doc.length)) return `El documento del cliente (${s(c.rut, 30)}) no es un RUT de 12 números ni una cédula. Corregilo en la ficha del cliente.`;
  return '';
}

const AYUDA = {
  E04: 'La empresa no tiene firma electrónica vigente en Fixed. Se renueva desde Fixed.',
  E05: 'Se terminaron o vencieron los números autorizados por DGI (CAE) para este tipo de factura. Pedilos desde Fixed.',
  E15: 'El total no coincide con el que calcula Fixed. Revisá descuentos y cantidades.',
  E17: 'El total a devolver no coincide con la factura original.',
  E19: 'Por el monto, la factura tiene que llevar documento, dirección, localidad y departamento del cliente. Completá su ficha.',
  E22: 'Fixed todavía está emitiendo esta factura. Esperá un minuto y probá de nuevo.',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL');
  const userDb = createClient(url, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
  const { data: { user } } = await userDb.auth.getUser();
  if (!user) return json({ error: 'Iniciá sesión de nuevo.' }, 401);
  const db = createClient(url, SERVICE_KEY);

  const { org, accion, factura, datos } = await req.json().catch(() => ({}));
  const { data: m } = await db.from('members').select('role').eq('org_id', org).eq('user_id', user.id).maybeSingle();
  if (!m || !['owner', 'admin', 'administracion'].includes(m.role)) return json({ error: 'Solo el dueño, un administrador o Administración puede emitir facturas electrónicas.' }, 403);
  const { data: ok } = await db.rpc('org_has', { o: org, f: 'cfe' });
  if (!ok) return json({ error: 'La factura electrónica no está incluida en el plan de la empresa.' }, 403);
  const { data: cfg } = await db.from('cfe_config').select('*').eq('org_id', org).maybeSingle();

  // Empresa de prueba de Fixed: no pide plan ni clave y no manda nada a DGI. Las claves pasan de Fixed a la base sin que nadie las vea
  if (accion === 'crear_prueba') {
    if (!['owner', 'admin'].includes(m.role)) return json({ error: 'Solo el dueño o un administrador puede cambiar esto.' }, 403);
    if (cfg && cfg.api_key) return json({ error: 'Ya hay claves de Fixed guardadas. Para no pisarlas, no se creó nada.' });
    const b = { nombreEmpresa: s(datos && datos.empresa, 80), nombre: s(datos && datos.nombre, 80), mail: s(user.email), telefono: s(datos && datos.telefono, 40) };
    if (Object.values(b).some((x) => !x)) return json({ error: 'Completá empresa, nombre y teléfono.' });
    let d = {};
    try { const r = await fetch(BASE.testing + '/crearEmpresaPrueba', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); d = await r.json().catch(() => ({})); if (!r.ok && !d.codigoError) d.codigoError = String(r.status); } catch (_) { return json({ error: 'No se pudo conectar con Fixed. Probá de nuevo en un momento.' }); }
    if (d.codigoError || !d.apiKey || !d.apiSecret) return json({ error: d.codigoError === 'C05' ? 'Fixed llegó al límite de empresas de prueba por hora. Probá más tarde.' : `Fixed: ${s(d.descripcion) || 'no creó la empresa de prueba'}${d.codigoError ? ` (${s(d.codigoError, 8)})` : ''}` });
    const { error } = await userDb.rpc('cfe_set', { o: org, prov: 'fixed', amb: 'testing', k: d.apiKey, s: d.apiSecret, loc: '', rub: (cfg && cfg.rubro) || 'Servicios técnicos' });
    return error ? json({ error: 'Fixed creó la empresa de prueba, pero no se pudieron guardar las claves. Probá de nuevo.' }) : json({ ok: true, ambiente: 'testing', empresa: s(d.nombreEmpresa), rut: s(d.rut, 20) });
  }
  if (!cfg || cfg.proveedor !== 'fixed' || !cfg.api_key || !cfg.api_secret) return json({ error: 'Falta configurar Fixed en Catálogo y ajustes → Facturación electrónica.' }, 400);

  const base = BASE[cfg.ambiente] || BASE.testing;
  const fixed = async (path, body) => {
    try {
      const r = await fetch(base + path, { method: 'POST', headers: { 'x-api-key': cfg.api_key, 'x-api-secret': cfg.api_secret, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) return { error: 'Fixed no aceptó las claves. Revisalas en Facturación electrónica.' };
      if (!r.ok || (d.codigoError && d.codigoError !== '0')) return { error: `${AYUDA[d.codigoError] || 'Fixed: ' + (s(d.descripcion, 300) || 'error ' + r.status)}${d.codigoError ? ' (' + s(d.codigoError, 8) + ')' : ''}`, codigo: s(d.codigoError, 8) };
      return { data: d };
    } catch (_) { return { error: 'No se pudo conectar con Fixed. Probá de nuevo en un momento.' }; }
  };

  if (accion === 'probar') {
    const r = await fixed('/validarCredenciales', {});
    if (r.error) return json({ error: r.error });
    // Además de las claves, los números autorizados por DGI: sin eso la primera factura falla
    const k = await fixed('/consultaCAE', { soloDisponibles: true }), hay = k.error ? null : (k.data.caes || []).filter((x) => n0(x.numerosDisponibles) > 0).map((x) => n0(x.tcfe));
    return json({ ok: true, ambiente: cfg.ambiente, empresa: s(r.data.nombreEmpresa), rut: s(r.data.rut, 20), faltan: hay ? [[111, 'e-Factura'], [101, 'e-Ticket'], [112, 'nota de crédito de e-Factura'], [102, 'nota de crédito de e-Ticket']].filter(([t]) => !hay.includes(t)).map((x) => x[1]) : null });
  }

  const fid = String(factura || '');
  const { data: row } = await db.from('docs').select('data').match({ org_id: org, col: 'facturas', id: fid }).maybeSingle();
  if (!row) return json({ error: 'No encontré la factura. Guardala y probá de nuevo.' }, 404);
  let f = row.data;
  const guardar = async (cambios) => {
    f = { ...f, ...cambios, actualizado: Date.now() };
    await db.from('docs').update({ data: f, updated_at: new Date().toISOString() }).match({ org_id: org, col: 'facturas', id: fid });
  };
  const urls = (d) => ({ urlA4: d.urlA4 || '', urlTicket: d.urlTicket || '', urlVerificar: d.urlVerificarCFE || '' });

  if (accion === 'emitir') {
    // Una emitida en prueba se puede emitir de verdad al pasar a producción, con clave nueva
    const dePrueba = cfg.ambiente === 'produccion' && f.cfeData && f.cfeData.ambiente === 'testing';
    if (f.cfeData && f.cfeData.idCFE && !dePrueba) return json({ error: 'Esta factura ya tiene CFE: ' + (f.cfeData.comprobante || '') });
    if (f.anulada) return json({ error: 'La factura está anulada.' });
    const { data: cr } = await db.from('docs').select('data').match({ org_id: org, col: 'clientes', id: String(f.clienteId || '') }).maybeSingle();
    const venta = ventaFixed(f, cr && cr.data, cfg), mal = falta(venta, cr && cr.data);
    if (mal) return json({ error: mal });
    // La clave de idempotencia se guarda antes de llamar: si se corta, el reintento no duplica el CFE
    const key = !dePrueba && f.cfeKey || crypto.randomUUID();
    if (key !== f.cfeKey) await guardar({ cfeKey: key, ...(dePrueba ? { cfeData: null, cfeNC: null, cfeNCKey: '' } : {}) });
    const r = await fixed('/ventaCrear', { ...venta, idempotencyKey: key });
    if (r.error) {
      // Con la misma clave Fixed repite el mismo rechazo aunque ya esté corregido: si seguro no se emitió, la próxima vez sale una nueva
      if (/^[AEV]/.test(r.codigo || '') && r.codigo !== 'E22' || /^X0[12]$/.test(r.codigo || '')) await guardar({ cfeKey: '' });
      else if (/^X/.test(r.codigo || '')) return json({ error: r.error + ' · Antes de volver a emitirla, fijate en Fixed → Ventas / Facturas si salió.' });
      return json({ error: r.error });
    }
    const d = r.data;
    // El número va a los papeles del cliente solo si es de verdad
    await guardar({ ...(cfg.ambiente === 'produccion' ? { cfe: d.comprobante || `${d.serie || ''} ${d.numero || ''}`.trim() } : {}), cfeData: { idCFE: d.idCFE, tipoCFE: d.tipoCFE, serie: d.serie, numero: d.numero, comprobante: d.comprobante, total: venta.totalAPagar, ...urls(d), estadoDGI: 'sinrespuesta', ambiente: cfg.ambiente, at: Date.now(), by: user.id } });
    return json({ ok: true, factura: f });
  }
  if (!f.cfeData || !f.cfeData.idCFE) return json({ error: 'Esta factura todavía no tiene CFE.' });
  if (f.cfeData.ambiente !== cfg.ambiente) return json({ error: f.cfeData.ambiente === 'testing' ? 'Esta factura se emitió en prueba. Emitila de nuevo para que valga ante DGI.' : 'Esta factura es real y Fixed está puesto en prueba. Pasalo a Producción para seguir.' });

  if (accion === 'consultar') {
    const r = await fixed('/ventaConsulta', { idCFE: f.cfeData.idCFE });
    if (r.error) return json({ error: r.error });
    await guardar({ cfeData: { ...f.cfeData, estadoDGI: s(r.data.estadoDGI, 20).toLowerCase() || f.cfeData.estadoDGI, motivoRechazoDGI: r.data.motivoRechazoDGI || '' } });
    return json({ ok: true, factura: f });
  }
  if (accion === 'imprimir') {
    const r = await fixed('/imprimirCFE', { idCFE: f.cfeData.idCFE });
    if (r.error) return json({ error: r.error });
    await guardar({ cfeData: { ...f.cfeData, ...urls(r.data) } });
    return json({ ok: true, factura: f });
  }
  if (accion === 'devolver') {
    if (f.cfeNC && f.cfeNC.idCFE) return json({ error: 'Ya tiene nota de crédito.' });
    const key = f.cfeNCKey || crypto.randomUUID();
    if (!f.cfeNCKey) await guardar({ cfeNCKey: key });
    const r = await fixed('/ventaDevolucionTotalCrear', { idCFE: f.cfeData.idCFE, fecha: hoy(), cotizacion: 1, ordenCompra: '', local: cfg.local || '', adenda: '', totalADevolver: f.cfeData.total ?? ventaFixed(f, null, cfg).totalAPagar, idempotencyKey: key });
    if (r.error) { if (/^[AEV]/.test(r.codigo || '') && r.codigo !== 'E22') await guardar({ cfeNCKey: '' }); return json({ error: r.error }); }
    const d = r.data;
    await guardar({ anulada: cfg.ambiente === 'produccion' || !!f.anulada, cfeNC: { idCFE: d.idCFE, tipoCFE: d.tipoCFE, serie: d.serie, numero: d.numero, comprobante: d.comprobante, ...urls(d), at: Date.now(), by: user.id } });
    return json({ ok: true, factura: f });
  }
  return json({ error: 'Acción desconocida.' }, 400);
});
