// Olumi · factura electrónica (CFE) con Fixed: probar claves, emitir, consultar, imprimir y nota de crédito.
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
const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
const n0 = (x) => Number(x) || 0;
const s = (x, max = 150) => String(x ?? '').trim().slice(0, max);
const ddmmyyyy = (iso) => { const [y, m, d] = String(iso || '').slice(0, 10).split('-'); return y && m && d ? `${d}/${m}/${y}` : new Date().toLocaleDateString('es-UY'); };

function clienteFixed(c) {
  if (!c) return null;
  const doc = String(c.rut || '').replace(/\D/g, '');
  const mail = s(c.email, 150);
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
  const desc = n0(f.descuento) / 100;
  const lineas = (f.lineas || []).filter((l) => s(l.desc) && n0(l.cant)).map((l) => {
    const bruto = r2(n0(l.cant) * n0(l.precio));
    return {
      cantidad: n0(l.cant), descripcion: s(l.desc, 80), descripcionLarga: s(l.desc, 500),
      rubro: s(cfg.rubro || 'Servicios técnicos', 60), tasaIva: f.iva ? 'Basic' : 'Exe',
      descuentoMonto: r2(bruto * desc), precioUnitario: n0(l.precio),
    };
  });
  const neto = r2(lineas.reduce((a, l) => a + r2(l.cantidad * l.precioUnitario) - l.descuentoMonto, 0));
  const total = r2(neto + (f.iva ? r2(neto * 0.22) : 0));
  const credito = f.vence && f.fecha && f.vence > f.fecha;
  return {
    cliente: clienteFixed(c), fecha: ddmmyyyy(f.fecha), moneda: f.moneda === 'USD' ? 'USD' : 'UYU', montoBruto: 0,
    lineasVenta: lineas, observaciones: s(f.notas, 300), totalAPagar: total, redondear: false,
    formaDePago: credito ? 'credito' : 'contado', ordenCompra: s(f.numero, 50), ...(cfg.local ? { local: cfg.local } : {}),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL');
  const userDb = createClient(url, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
  const { data: { user } } = await userDb.auth.getUser();
  if (!user) return json({ error: 'Iniciá sesión de nuevo.' }, 401);
  const db = createClient(url, SERVICE_KEY);

  const { org, accion, factura } = await req.json().catch(() => ({}));
  const { data: m } = await db.from('members').select('role').eq('org_id', org).eq('user_id', user.id).maybeSingle();
  if (!m || !['owner', 'admin', 'administracion'].includes(m.role)) return json({ error: 'Solo el dueño, un administrador o Administración puede emitir facturas electrónicas.' }, 403);
  const { data: ok } = await db.rpc('org_has', { o: org, f: 'cfe' });
  if (!ok) return json({ error: 'La factura electrónica no está incluida en el plan de la empresa.' }, 403);
  const { data: cfg } = await db.from('cfe_config').select('*').eq('org_id', org).maybeSingle();
  if (!cfg || cfg.proveedor !== 'fixed' || !cfg.api_key || !cfg.api_secret) return json({ error: 'Falta configurar Fixed en Catálogo y ajustes → Facturación electrónica.' }, 400);

  const base = BASE[cfg.ambiente] || BASE.testing;
  const fixed = async (path, body) => {
    try {
      const r = await fetch(base + path, { method: 'POST', headers: { 'x-api-key': cfg.api_key, 'x-api-secret': cfg.api_secret, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) return { error: 'Fixed no aceptó las claves. Revisalas en Facturación electrónica.' };
      if (!r.ok || (d.codigoError && d.codigoError !== '0')) return { error: `Fixed: ${d.descripcion || 'error ' + r.status}${d.codigoError ? ' (' + d.codigoError + ')' : ''}`, codigo: d.codigoError };
      return { data: d };
    } catch (_) { return { error: 'No se pudo conectar con Fixed. Probá de nuevo en un momento.' }; }
  };

  if (accion === 'probar') {
    const r = await fixed('/validarCredenciales', {});
    return r.error ? json({ error: r.error }) : json({ ok: true, ambiente: cfg.ambiente });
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
    if (f.cfeData && f.cfeData.idCFE) return json({ error: 'Esta factura ya tiene CFE: ' + (f.cfeData.comprobante || '') });
    if (f.anulada) return json({ error: 'La factura está anulada.' });
    const { data: cr } = await db.from('docs').select('data').match({ org_id: org, col: 'clientes', id: String(f.clienteId || '') }).maybeSingle();
    const venta = ventaFixed(f, cr && cr.data, cfg);
    if (!venta.lineasVenta.length) return json({ error: 'La factura no tiene líneas con descripción y cantidad.' });
    // La clave de idempotencia se guarda antes de llamar: si se corta, el reintento no duplica el CFE
    const key = f.cfeKey || crypto.randomUUID();
    if (!f.cfeKey) await guardar({ cfeKey: key });
    const r = await fixed('/ventaCrear', { ...venta, idempotencyKey: key });
    if (r.error) {
      if (r.codigo === 'E23') await guardar({ cfeKey: '' }); // los datos cambiaron: la próxima vez sale una clave nueva
      return json({ error: r.error + (r.codigo === 'E15' ? ' · El total no coincide con el que calcula Fixed: revisá descuentos y redondeos.' : '') });
    }
    const d = r.data;
    await guardar({ cfe: d.comprobante || `${d.serie || ''} ${d.numero || ''}`.trim(), cfeData: { idCFE: d.idCFE, tipoCFE: d.tipoCFE, serie: d.serie, numero: d.numero, comprobante: d.comprobante, ...urls(d), estadoDGI: 'sinrespuesta', ambiente: cfg.ambiente, at: Date.now(), by: user.id } });
    return json({ ok: true, factura: f });
  }
  if (!f.cfeData || !f.cfeData.idCFE) return json({ error: 'Esta factura todavía no tiene CFE.' });

  if (accion === 'consultar') {
    const r = await fixed('/ventaConsulta', { idCFE: f.cfeData.idCFE });
    if (r.error) return json({ error: r.error });
    await guardar({ cfeData: { ...f.cfeData, estadoDGI: r.data.estadoDGI || f.cfeData.estadoDGI, motivoRechazoDGI: r.data.motivoRechazoDGI || '' } });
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
    const venta = ventaFixed(f, null, cfg);
    const key = f.cfeNCKey || crypto.randomUUID();
    if (!f.cfeNCKey) await guardar({ cfeNCKey: key });
    const r = await fixed('/ventaDevolucionTotalCrear', { idCFE: f.cfeData.idCFE, fecha: ddmmyyyy(new Date().toISOString()), cotizacion: 1, ordenCompra: '', local: cfg.local || '', adenda: '', totalADevolver: venta.totalAPagar, idempotencyKey: key });
    if (r.error) return json({ error: r.error + (r.codigo === 'E17' ? ' · El total a devolver no coincide con la factura original.' : '') });
    const d = r.data;
    await guardar({ anulada: true, cfeNC: { idCFE: d.idCFE, tipoCFE: d.tipoCFE, serie: d.serie, numero: d.numero, comprobante: d.comprobante, ...urls(d), at: Date.now(), by: user.id } });
    return json({ ok: true, factura: f });
  }
  return json({ error: 'Acción desconocida.' }, 400);
});
