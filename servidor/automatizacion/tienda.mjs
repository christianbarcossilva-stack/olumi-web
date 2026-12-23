// Girvo · el sistema de gestión de la empresa (ERP, tienda en línea, planilla con API): catálogo con precios y stock, estado de un pedido
// y pedidos que cambiaron de estado. Lo usan tres bloques («Buscar en el catálogo», «Estado de un pedido», «Pedidos que cambiaron») y
// dos herramientas de los agentes («catalogo_buscar», «pedido_estado»).
//
// De dónde lee (ajuste «fuente»):
//   · «ejemplo»: una tienda inventada que vive acá adentro. Sirve para probar el agente y los avisos sin conectar nada.
//   · «api»: el sistema de la empresa por internet (solo lee, siempre GET). Lo que espera:
//       GET <url>/productos?buscar=<texto>&limite=<n>      → lista de productos
//       GET <url>/pedidos/<numero>                          → un pedido
//       GET <url>/pedidos?cambiados_desde=<fecha ISO>       → lista de pedidos
//     Entiende los nombres de campo más comunes (SAP, Odoo, WooCommerce, Mercado Libre, Tango): sku / default_code / ItemCode,
//     precio / price / list_price, stock / qty_available / stock_quantity / available_quantity, estado / status / state…
//     La clave (si hace falta) va en Conexiones con el nombre que diga el ajuste «conexion» y viaja como «Authorization: Bearer».
// Nunca escribe en el sistema de la empresa: crear o cambiar pedidos sigue siendo de una persona (o de un módulo propio con aprobación).
// (Los tres ayudantes de abajo son copia de los de bloques.mjs: bloques.mjs importa este archivo y así no se arma un círculo.)
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const dato = (d, ruta) => String(ruta || '').split('.').reduce((o, k) => (o == null || !Object.hasOwn(Object(o), k) ? undefined : o[k]), d);
const plantilla = (s, d) => String(s ?? '').replace(/\{\{\s*([\w.]+)\s*(\|json)?\s*\}\}/g, (_, r, j) => {
  const v = dato(d, r);
  return j ? JSON.stringify(v ?? null) : v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
});

const corto = (t, n = 90) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const num = (v) => { const n = Number(String(v ?? '').replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const primero = (o, ...ks) => { for (const k of ks) { const v = dato(o, k); if (v !== undefined && v !== null && v !== '') return v; } return undefined; };
export const plata = (n, moneda = 'UYU') => (n == null ? 'sin precio' : (moneda === 'USD' ? 'US$ ' : '$ ') + Number(n).toLocaleString('es-UY', { maximumFractionDigits: 2 }));

// ── La tienda de ejemplo (todo inventado) ──
export const EJEMPLO = {
  nombre: 'Casa Ejemplo',
  productos: [
    { sku: 'GE-2200', nombre: 'Generador naftero 2200 W', categoria: 'generadores energía', precio: 18990, stock: 6 },
    { sku: 'GE-5500', nombre: 'Generador 5500 W con arranque eléctrico', categoria: 'generadores energía', precio: 42500, stock: 2 },
    { sku: 'CO-50', nombre: 'Compresor de aire 50 L 2 HP', categoria: 'compresores herramientas', precio: 9890, stock: 11 },
    { sku: 'HI-1800', nombre: 'Hidrolavadora 1800 W', categoria: 'limpieza herramientas', precio: 7490, stock: 0, llega: 'el lunes 22' },
    { sku: 'CT-2', nombre: 'Carpa de techo para 2 personas', categoria: 'camping carpas auto', precio: 54900, stock: 1 },
    { sku: 'CT-4', nombre: 'Carpa de techo para 4 personas', categoria: 'camping carpas auto', precio: 69900, stock: 0, llega: 'en enero' },
    { sku: 'BO-1', nombre: 'Bomba de agua periférica 1 HP', categoria: 'bombas agua', precio: 4290, stock: 15 },
    { sku: 'KC-4', nombre: 'Kit de 4 cámaras con grabador', categoria: 'cámaras seguridad cctv', precio: 12990, stock: 4 },
    { sku: 'MS-45', nombre: 'Motosierra 45 cc', categoria: 'jardín herramientas', precio: 8990, stock: 7 },
    { sku: 'ES-5', nombre: 'Escalera telescópica 5 m', categoria: 'escaleras', precio: 6490, stock: 3 },
    { sku: 'IN-3K', nombre: 'Inversor solar 3 kW', categoria: 'solar energía', precio: 31900, stock: 2 },
    { sku: 'PA-10', nombre: 'Panel solar 450 W', categoria: 'solar energía', precio: 7900, stock: 24 },
  ],
  // Los pedidos de ejemplo van cambiando de estado solos, cada dos horas, para que «Pedidos que cambiaron» tenga algo que avisar.
  pedidos: [
    { numero: '10421', cliente: 'Laura Méndez', telefono: '59899000101', items: 'Generador naftero 2200 W' },
    { numero: '10422', cliente: 'Martín Suárez', telefono: '59899000102', items: 'Carpa de techo para 2 personas' },
    { numero: '10423', cliente: 'Valeria Pintos', telefono: '59899000103', items: '2 paneles solares 450 W' },
    { numero: '10424', cliente: 'Diego Ferreira', telefono: '59899000104', items: 'Compresor de aire 50 L 2 HP' },
    { numero: '10425', cliente: 'Carolina Ríos', telefono: '59899000105', items: 'Kit de 4 cámaras con grabador' },
  ],
  estados: ['recibido', 'preparando', 'enviado', 'entregado'],
};
const CICLO = 2 * 3600e3;
function pedidoEjemplo(p, i, ahora) {
  const vuelta = Math.floor(ahora / CICLO) + i, estado = EJEMPLO.estados[vuelta % EJEMPLO.estados.length];
  const retira = i === 3;   // uno retira en el local
  const e = retira && estado === 'enviado' ? 'listo para retirar' : estado;
  return { numero: p.numero, estado: e, cliente: p.cliente, nombre: p.cliente.split(' ')[0], telefono: p.telefono, items: p.items,
    actualizado: new Date(Math.floor(ahora / CICLO) * CICLO).toISOString(),
    ...(e === 'enviado' ? { transportista: 'Envíos Rápidos', seguimiento: 'ER' + p.numero + '7', link: 'https://envios.ejemplo.uy/seguimiento/ER' + p.numero + '7' } : {}),
    ...(e === 'listo para retirar' ? { retiro: 'Local de ejemplo, Av. Siempre Viva 1234, de 9 a 18' } : {}) };
}

// ── Lo que devuelve cualquier sistema, llevado a una sola forma ──
export function producto(x, moneda = 'UYU') {
  const stock = num(primero(x, 'stock', 'existencia', 'qty_available', 'stock_quantity', 'available_quantity', 'OnHand', 'QuantityOnStock', 'cantidad'));
  const precio = num(primero(x, 'precio', 'price', 'list_price', 'regular_price', 'Price', 'precio_venta', 'importe'));
  const mon = String(primero(x, 'moneda', 'currency', 'currency_id', 'Currency') || moneda).toUpperCase().replace(/^U\$S|^US\$|^DOLARES?$/, 'USD').replace(/^\$U?$|^PESOS?$/, 'UYU');
  return { sku: corto(primero(x, 'sku', 'codigo', 'default_code', 'ItemCode', 'id', 'code') ?? '', 40), nombre: corto(primero(x, 'nombre', 'name', 'title', 'ItemName', 'descripcion', 'description') ?? 'Sin nombre', 120),
    precio, moneda: mon === 'USD' ? 'USD' : 'UYU', stock, hay: stock == null ? null : stock > 0, ...(x.llega ? { llega: corto(x.llega, 40) } : {}) };
}
export function pedido(x) {
  const tel = String(primero(x, 'telefono', 'phone', 'cliente.telefono', 'customer.phone', 'billing.phone', 'partner_phone') ?? '').replace(/\D/g, '');
  const cliente = corto(primero(x, 'cliente.nombre', 'cliente', 'customer.name', 'partner_name', 'CardName', 'billing.first_name') ?? '', 80);
  return { numero: corto(primero(x, 'numero', 'number', 'id', 'DocNum', 'name') ?? '', 30), estado: corto(norm(primero(x, 'estado', 'status', 'state', 'DocumentStatus') ?? 'sin estado'), 40),
    cliente: typeof cliente === 'string' ? cliente : '', nombre: corto(String(primero(x, 'nombre') ?? cliente).split(' ')[0], 40), telefono: tel,
    items: corto(primero(x, 'items', 'detalle', 'line_items') ?? '', 200), actualizado: primero(x, 'actualizado', 'updated_at', 'write_date', 'date_modified', 'UpdateDate') ?? null,
    transportista: corto(primero(x, 'transportista', 'carrier', 'shipping.carrier') ?? '', 60), seguimiento: corto(primero(x, 'seguimiento', 'tracking', 'tracking_number', 'shipping.tracking') ?? '', 60),
    link: corto(primero(x, 'link', 'tracking_url', 'shipping.url') ?? '', 300), retiro: corto(primero(x, 'retiro', 'pickup') ?? '', 120) };
}
const lista = (r, ...ks) => (Array.isArray(r) ? r : ks.map((k) => r?.[k]).find(Array.isArray) || []);

// ── Las tres consultas, con la fuente que diga el ajuste ──
export function tienda(ctx, aj = {}) {
  const fuente = aj.fuente === 'api' ? 'api' : 'ejemplo', moneda = aj.moneda || 'UYU';
  async function pedir(ruta) {
    const base = String(aj.url || '').trim().replace(/\/+$/, '');
    if (!/^https:\/\//.test(base)) throw new Error('falta la dirección del sistema de gestión (tiene que empezar con https://)');
    const cab = { accept: 'application/json' };
    if (aj.conexion) cab.authorization = 'Bearer ' + ctx.claveElegida(aj.conexion, base);
    const r = await ctx.p.web({ metodo: 'GET', url: base + ruta, cabeceras: cab });
    if (r.estado >= 400) throw new Error(`el sistema de gestión contestó ${r.estado}`);
    return r.datos;
  }
  return {
    fuente,
    async buscar(texto, n = 5) {
      const max = Math.max(1, Math.min(Number(n) || 5, 20));
      if (fuente === 'api') return lista(await pedir(`/productos?buscar=${encodeURIComponent(corto(texto, 120))}&limite=${max}`), 'productos', 'items', 'data', 'results', 'value').slice(0, max).map((x) => producto(x, moneda));
      const pal = norm(texto).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2 && !['que', 'tenes', 'tienen', 'hay', 'precio', 'cuanto', 'sale', 'para', 'con', 'una', 'uno', 'los', 'las', 'del', 'stock'].includes(w));
      const puntos = (p) => { const h = norm(`${p.sku} ${p.nombre} ${p.categoria}`); return pal.reduce((a, w) => a + (h.includes(w) ? 2 : h.includes(w.replace(/e?s$/, '')) ? 1 : 0), 0); };
      return EJEMPLO.productos.map((p) => [p, puntos(p)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, max).map(([p]) => producto(p));
    },
    async pedido(numero) {
      const n = String(numero ?? '').replace(/[^\w-]/g, '').slice(0, 30);
      if (!n) return null;
      if (fuente === 'api') { const r = await pedir(`/pedidos/${encodeURIComponent(n)}`); return r && typeof r === 'object' && !Array.isArray(r) ? pedido(r) : null; }
      const i = EJEMPLO.pedidos.findIndex((p) => p.numero === n);
      return i < 0 ? null : pedidoEjemplo(EJEMPLO.pedidos[i], i, ctx.ahora());
    },
    async pedidos(desde) {
      if (fuente === 'api') return lista(await pedir(`/pedidos?cambiados_desde=${encodeURIComponent(desde || '')}`), 'pedidos', 'orders', 'items', 'data', 'value').slice(0, 500).map(pedido);
      return EJEMPLO.pedidos.map((p, i) => pedidoEjemplo(p, i, ctx.ahora()));
    },
  };
}

// ── Bloques ──
const lineaProducto = (p) => `${p.nombre}${p.sku ? ` (${p.sku})` : ''}: ${plata(p.precio, p.moneda)} · ${p.hay === false ? 'sin stock' + (p.llega ? ', llega ' + p.llega : '') : p.stock == null ? 'stock sin dato' : p.stock + ' en stock'}`;
export const BLOQUES_TIENDA = {
  'tienda.buscar': {
    async correr(ctx, d, aj) {
      const L = await tienda(ctx, aj).buscar(plantilla(aj.buscar, d), aj.maximo);
      d[aj.guardar_en || 'catalogo'] = L;
      d[(aj.guardar_en || 'catalogo') + '_texto'] = L.map(lineaProducto).join('\n');
      return { salida: L.length ? 'si' : 'no', resumen: L.length ? `${L.length} producto${L.length > 1 ? 's' : ''}: ${corto(L.map((p) => p.nombre).join(', '), 80)}` : 'No encontró nada en el catálogo' };
    },
  },
  'tienda.pedido': {
    async correr(ctx, d, aj) {
      const p = await tienda(ctx, aj).pedido(plantilla(aj.numero, d));
      d[aj.guardar_en || 'pedido'] = p;
      return { salida: p ? 'si' : 'no', resumen: p ? `Pedido ${p.numero}: ${p.estado}` : 'No encontró ese pedido' };
    },
  },
  // Compara el estado de cada pedido con el de la vuelta anterior. La primera vez solo anota (no avisa de golpe a todos los clientes).
  'tienda.cambios': {
    async correr(ctx, d, aj) {
      const t = tienda(ctx, aj), antes = (await ctx.leer('tienda:estados', null)), desde = (await ctx.leer('tienda:desde', null));
      const L = await t.pedidos(desde), ahora = {}, cambios = [];
      const vigilar = String(aj.estados ?? '').split(',').map((s) => norm(s).trim()).filter(Boolean);
      for (const p of L) {
        if (!p.numero) continue;
        ahora[p.numero] = p.estado;
        if (antes && antes[p.numero] !== p.estado && (!vigilar.length || vigilar.includes(p.estado))) cambios.push({ ...p, antes: antes[p.numero] || 'nuevo' });
      }
      const guardado = { ...(antes || {}), ...ahora }, ks = Object.keys(guardado);
      if (ks.length > 3000) for (const k of ks.slice(0, ks.length - 3000)) delete guardado[k];
      await ctx.guardar('tienda:estados', guardado); await ctx.guardar('tienda:desde', new Date(ctx.ahora() - 3600e3).toISOString());
      d[aj.guardar_en || 'cambios'] = cambios;
      if (!antes) return { salida: 'no', resumen: `Primera vuelta: anotó ${L.length} pedido${L.length === 1 ? '' : 's'}; avisa desde la próxima` };
      return { salida: cambios.length ? 'si' : 'no', resumen: cambios.length ? corto(cambios.map((c) => `${c.numero}: ${c.antes} → ${c.estado}`).join(' · '), 120) : `Sin cambios (${L.length} pedidos)` };
    },
  },
};

// ── Herramientas de los agentes (solo leen). Su fuente sale de cómo se prendió la herramienta en el agente ──
export const HERRAMIENTAS_TIENDA = {
  catalogo_buscar: {
    parametros: { type: 'object', required: ['buscar'], properties: { buscar: { type: 'string', description: 'Qué producto busca la persona, en pocas palabras (ej. «generador 2200», «carpa de techo»)' } } },
    async hacer(c, a, h = {}) {
      const L = await tienda(c.ctx, h).buscar(a.buscar, 5);
      return L.length ? L.map((p) => ({ ...p, texto: lineaProducto(p) })) : { nada: 'No hay nada parecido en el catálogo. No inventes: ofrecé averiguarlo o pasáselo al equipo.' };
    },
    resumen: (a, r) => `Buscó «${corto(a.buscar, 40)}» en el catálogo: ${Array.isArray(r) ? r.length + ' producto' + (r.length > 1 ? 's' : '') : 'nada'}`,
  },
  pedido_estado: {
    parametros: { type: 'object', required: ['numero'], properties: { numero: { type: 'string', description: 'El número de pedido que dio la persona' } } },
    async hacer(c, a, h = {}) {
      const p = await tienda(c.ctx, h).pedido(a.numero);
      if (!p) return { nada: 'No hay un pedido con ese número. Pedile que lo revise o pasáselo al equipo.' };
      const tel = String(c.contacto || '').replace(/\D/g, '');
      // Solo el dueño del pedido ve los detalles: si escribe otro número, alcanza con el estado.
      return p.telefono && tel && !tel.endsWith(p.telefono.slice(-8)) ? { numero: p.numero, estado: p.estado, nota: 'El pedido no es de este número: no des datos del cliente ni del envío.' } : p;
    },
    resumen: (a, r) => (r?.estado ? `Miró el pedido ${r.numero}: ${r.estado}` : `Buscó el pedido ${corto(a.numero, 20)}: no está`),
  },
};
