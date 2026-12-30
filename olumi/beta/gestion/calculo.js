// Olumi · Gestión: la cuenta. Sin pantalla ni base: entran los parámetros de la empresa y lo que se va a instalar; salen materiales, jornales, viaje, costo,
// precio y ganancia. Todo en pesos y sin IVA. Se prueba con servidor/pruebas/gestion/cuenta.mjs.
const n0 = v => Number(v) || 0, r2 = v => Math.round(v * 100) / 100, sube = v => Math.ceil(v - 1e-9), suma = (l, f) => l.reduce((a, x) => a + n0(f(x)), 0);

// lo que cada empresa carga una vez. En 0 lo que solo ella sabe: la cuenta avisa lo que falta, no lo inventa
export const PARAM = {
  jornalCosto: 0, jornalPrecio: 0, fijosMes: 0, jornalesMes: 0,      // lo que cuesta y lo que se cobra un jornal; gastos fijos del mes y entre cuántos jornales se reparten
  ganMat: 30, ganViaje: 10, imprev: 5, comision: 0, minimo: 20,      // %: sobre materiales, sobre el viaje, imprevistos, comisión de quien vende y ganancia mínima
  viaticoDia: 0, viaticoNoche: 0, hotel: 0, peaje: 0, elevador: 0,   // por técnico y día (vuelve a dormir / se queda), noche de hotel por persona, cada peaje, elevador por día
  naftas: 0, gasoil: 0, vehiculos: [{ id: 'v1', n: 'Camioneta', comb: 'gasoil', kml: 10, desg: 0 }], // kml: kilómetros por litro; desg: desgaste por kilómetro (cubiertas, service, lo que pierde de valor)
  kmLocal: 20, vel: 80, horas: 8, dias: 5, pagaViaje: true, reserva: 10 };

// kilómetros de ruta desde Montevideo a la capital de cada departamento (aproximados: se corrigen en cada cotización)
export const KM = { Montevideo: 0, Canelones: 46, 'San José': 93, Florida: 98, Lavalleja: 122, Maldonado: 134, Colonia: 177, Durazno: 183, Flores: 188, Rocha: 210, Soriano: 278, 'Treinta y Tres': 286, 'Río Negro': 309, Paysandú: 378, 'Cerro Largo': 387, Tacuarembó: 390, Salto: 496, Rivera: 501, Artigas: 601 };

// canalización: metros que pone un técnico en un jornal
export const CANAL = { no: ['Ya está hecha', 0], canaleta: ['Canaleta plástica', 45], pvc: ['Caño de PVC', 35], galv: ['Caño galvanizado', 18], bandeja: ['Bandeja portacables', 15] };
export const LUGAR = { normal: ['Normal', 1], uso: ['Con gente trabajando', 1.15], altura: ['En altura', 1.35] };

// campo: [clave, nombre, valor de arranque, unidad, paso]. mat(p): [clave del material, cantidad]. jor(p): [tarea, jornales de una persona]
const punto = (...k) => p => suma(k, x => p[x]);
export const SIS = {
  incendio: { n: 'Alarma de incendio', ic: 'humo', txt: p => [[p.det, 'detector', 'detectores'], [p.pul, 'pulsador', 'pulsadores'], [p.sir, 'sirena', 'sirenas']], campos: [['det', 'Detectores', 12, '', 1], ['pul', 'Pulsadores', 2, '', 1], ['sir', 'Sirenas', 2, '', 1], ['m', 'Cable por punto', 12, 'm', 1]], puntos: punto('det', 'pul', 'sir'), canal: 5,
    mat: (p, n) => [['central-inc', sube((p.det + p.pul) / 80)], ['det-humo', p.det], ['pulsador', p.pul], ['sirena-inc', p.sir], ['cable-inc', n * p.m], ['bat-12', 2 * sube((p.det + p.pul) / 80)]], jor: (p, n) => [['Puntos y cableado', n / 6], ['Central, prueba y puesta en marcha', 1.5]] },
  intruso: { n: 'Alarma de intrusos', ic: 'escudo', txt: p => [[p.mov, 'sensor de movimiento', 'sensores de movimiento'], [p.mag, 'sensor de abertura', 'sensores de abertura'], [p.tec, 'teclado', 'teclados'], [p.sir, 'sirena', 'sirenas']], campos: [['mov', 'Sensores de movimiento', 6, '', 1], ['mag', 'Sensores de abertura', 4, '', 1], ['tec', 'Teclados', 1, '', 1], ['sir', 'Sirenas', 1, '', 1], ['m', 'Cable por punto', 15, 'm', 1]], puntos: punto('mov', 'mag', 'tec', 'sir'), canal: 4,
    mat: (p, n) => [['central-int', 1], ['sensor-mov', p.mov], ['sensor-mag', p.mag], ['teclado', p.tec], ['sirena-int', p.sir], ['cable-al', n * p.m], ['bat-12', 1]], jor: (p, n) => [['Sensores y cableado', n / 8], ['Central y programación', 0.75]] },
  acceso: { n: 'Control de acceso', ic: 'llave', txt: p => [[p.pue, 'puerta', 'puertas'], [p.pue * p.lec, 'lector', 'lectores']], campos: [['pue', 'Puertas', 2, '', 1], ['lec', 'Lectores por puerta', 1, '', 1], ['m', 'Cable por puerta', 30, 'm', 5]], puntos: p => p.pue, canal: 12,
    mat: p => [['controladora', sube(p.pue / 2)], ['lector', p.pue * p.lec], ['electroiman', p.pue], ['boton', p.pue * Math.max(0, 2 - p.lec)], ['fuente-12', sube(p.pue / 2)], ['bat-12', sube(p.pue / 2)], ['utp', p.pue * p.m]], jor: p => [['Puertas y lectores', p.pue * 1.25], ['Programación y prueba', 0.5 + p.pue * 0.1]] },
  cctv: { n: 'Cámaras', ic: 'camara', txt: p => [[p.cam, 'cámara', 'cámaras'], [p.dias, 'día de grabación', 'días de grabación']], campos: [['cam', 'Cámaras', 8, '', 1], ['dias', 'Días de grabación', 15, 'días', 5], ['m', 'Cable por cámara', 35, 'm', 5]], puntos: p => p.cam, canal: 8,
    mat: p => [['camara', p.cam], ['caja-cam', p.cam], ['nvr', sube(p.cam / 16)], ['disco-4', sube(p.cam * p.dias * 40 / 3700)], ['switch-poe', sube(p.cam / 16)], ['utp', p.cam * p.m], ['rj45', p.cam * 2]], jor: p => [['Cámaras y cableado', p.cam / 3], ['Grabador y puesta en marcha', 0.5]] },
  red: { n: 'Cableado de red', ic: 'red', txt: p => [[p.pue, 'puesto', 'puestos'], [p.pue * p.boc, 'boca', 'bocas']], campos: [['pue', 'Puestos', 12, '', 1], ['boc', 'Bocas por puesto', 2, '', 1], ['m', 'Cable por boca', 35, 'm', 5]], puntos: p => p.pue, canal: 6,
    mat: p => { const b = p.pue * p.boc; return [['utp', b * p.m], ['jack', b], ['plaqueta', p.pue], ['patch', b * 2], ['patchera', sube(b / 24)], ['ord-1u', sube(b / 24)]]; }, jor: p => [['Tendido y armado de bocas', p.pue * p.boc / 8], ['Medición y etiquetas', p.pue * p.boc / 60]] },
  fibra: { n: 'Fibra óptica', ic: 'fibra', txt: p => [[p.m, 'metro', 'metros'], [p.hil, 'hilo', 'hilos'], [p.pun, 'punta armada', 'puntas armadas']], campos: [['m', 'Metros de tendido', 200, 'm', 50], ['hil', 'Hilos', 12, '', 6], ['pun', 'Puntas a armar', 2, '', 1]], puntos: () => 0, canal: 0,
    mat: p => [['fibra-' + (p.hil <= 6 ? 6 : p.hil <= 12 ? 12 : 24), p.m * 1.05], ['odf', p.pun], ['pigtail', p.hil * p.pun], ['fusion', p.hil * p.pun], ['patch-fo', p.pun * 2]], jor: p => [['Tendido', p.m / 250], ['Fusiones', p.hil * p.pun / 24], ['Medición y certificado', 0.5]] },
  rack: { n: 'Racks: orden y documentación', ic: 'rack', txt: p => [[p.rac, 'rack', 'racks'], [p.rac * p.pto, 'puerto', 'puertos']], campos: [['rac', 'Racks', 1, '', 1], ['pto', 'Puertos por rack', 48, '', 12]], puntos: () => 0, canal: 0,
    mat: p => [['patch', p.rac * p.pto], ['ord-1u', p.rac * sube(p.pto / 24)], ['etiqueta', p.rac * p.pto * 2], ['velcro', p.rac * 2]], jor: p => [['Ordenar y etiquetar', p.rac * p.pto / 32], ['Documentar', p.rac * 0.5]] },
  dc: { n: 'Sala de servidores', ic: 'servidor', txt: p => [[p.rac, 'rack de 42U', 'racks de 42U'], [p.ups, 'UPS', 'UPS'], [p.rac * p.pdu, 'regleta', 'regletas']], campos: [['rac', 'Racks de 42U', 2, '', 1], ['ups', 'UPS', 1, '', 1], ['pdu', 'Regletas por rack', 2, '', 1]], puntos: () => 0, canal: 0,
    mat: p => [['rack-42', p.rac], ['pdu', p.rac * p.pdu], ['ups', p.ups], ['ord-1u', p.rac * 4], ['tierra', p.rac]], jor: p => [['Armado de racks y energía', p.rac * 1.5 + p.ups * 0.5], ['Puesta en marcha', 1]] },
  piso: { n: 'Piso técnico', ic: 'piso', txt: p => [[p.m2, 'm²', 'm²'], [p.ram, 'rampa', 'rampas']], campos: [['m2', 'Superficie', 20, 'm²', 5], ['alt', 'Altura', 30, 'cm', 5], ['ram', 'Rampas', 1, '', 1]], puntos: () => 0, canal: 0,
    mat: p => { const pl = sube(p.m2 / 0.36 * 1.05); return [['placa-piso', pl], ['pedestal', sube(pl * 1.2)], ['travesano', pl * 2], ['rampa', p.ram]]; }, jor: p => [['Nivelar y colocar', p.m2 / 10 * (p.alt > 40 ? 1.2 : 1)], ['Cortes y terminación', 0.5 + p.ram * 0.5]] },
  canal: { n: 'Solo canalización', ic: 'canal', txt: p => [], campos: [['m', 'Metros', 60, 'm', 10]], puntos: () => 0, canal: 0, solo: true, mat: () => [], jor: () => [] } };

// nombre, unidad y en cuánto se compra (el cable va por bobina entera). El costo no está acá: sale del proveedor o lo carga la empresa
export const MAT = { 'central-inc': ['Central de incendio'], 'det-humo': ['Detector de humo con base'], pulsador: ['Pulsador de incendio'], 'sirena-inc': ['Sirena con luz'], 'cable-inc': ['Cable de incendio 2 × 1,5', 'm', 100], 'bat-12': ['Batería 12 V 7 Ah'],
  'central-int': ['Central de alarma'], 'sensor-mov': ['Sensor de movimiento'], 'sensor-mag': ['Sensor de abertura'], teclado: ['Teclado de alarma'], 'sirena-int': ['Sirena exterior'], 'cable-al': ['Cable de alarma 4 hilos', 'm', 100],
  controladora: ['Controladora de 2 puertas'], lector: ['Lector de tarjeta'], electroiman: ['Electroimán 280 kg'], boton: ['Botón de salida'], 'fuente-12': ['Fuente 12 V con cargador'], camara: ['Cámara IP 4 MP'], 'caja-cam': ['Base para cámara'], nvr: ['Grabador de 16 canales'], 'disco-4': ['Disco de 4 TB'], 'switch-poe': ['Switch PoE de 16 puertos'],
  utp: ['Cable UTP cat6', 'm', 305], rj45: ['Ficha RJ45'], jack: ['Jack cat6'], plaqueta: ['Plaqueta para 2 jacks'], patch: ['Patch cord cat6'], patchera: ['Patchera de 24'], 'ord-1u': ['Ordenador de cables 1U'],
  'fibra-6': ['Fibra monomodo 6 hilos', 'm'], 'fibra-12': ['Fibra monomodo 12 hilos', 'm'], 'fibra-24': ['Fibra monomodo 24 hilos', 'm'], odf: ['Bandeja de fibra (ODF)'], pigtail: ['Pigtail'], fusion: ['Protector de fusión'], 'patch-fo': ['Patch cord de fibra'], etiqueta: ['Etiqueta de cable'], velcro: ['Rollo de velcro'],
  'rack-42': ['Rack de piso 42U'], pdu: ['Regleta para rack'], ups: ['UPS online 3 kVA'], tierra: ['Kit de puesta a tierra'], 'placa-piso': ['Placa de piso técnico 60 × 60'], pedestal: ['Pedestal regulable'], travesano: ['Travesaño'], rampa: ['Rampa de acceso'],
  'c-canaleta': ['Canaleta plástica con accesorios', 'm'], 'c-pvc': ['Caño de PVC con accesorios', 'm'], 'c-galv': ['Caño galvanizado con accesorios', 'm'], 'c-bandeja': ['Bandeja portacables con soportes', 'm'] };

export const nuevo = () => ({ titulo: '', clienteId: '', sis: {}, dep: 'Montevideo', km: null, lugar: 'normal', elev: 0, gente: 2, dormir: 'auto', vehId: '', peajes: null, margen: null, detalle: 'sistema', moneda: 'UYU' });
export const sisNuevo = k => ({ ...Object.fromEntries(SIS[k].campos.map(c => [c[0], c[2]])), canal: SIS[k].solo ? 'canaleta' : SIS[k].canal ? 'pvc' : 'no' });

// el viaje de una forma: volver todos los días o quedarse
function viaje(P, c, dias, km, queda) {
  const v = (P.vehiculos || []).find(x => x.id === c.vehId) || (P.vehiculos || [])[0] || {}, sem = sube(dias / P.dias), autos = sube(c.gente / 5), noches = queda ? Math.max(0, dias - sem) : 0;
  const idas = (queda ? sem : dias) * autos, kms = idas * 2 * km + (queda ? (dias - sem) * P.kmLocal * autos : 0), litros = v.kml ? kms / v.kml : 0, pj = c.peajes == null ? (km > 50 ? sube(km / 130) * 2 : 0) : c.peajes;
  const horas = P.pagaViaje && km > 30 ? idas / autos * 2 * km / P.vel * c.gente : 0;
  const o = { queda, noches, idas, kms, litros, pj, horas, comb: litros * n0(v.comb === 'nafta' ? P.naftas : P.gasoil), desg: kms * n0(v.desg), peaje: idas * pj * n0(P.peaje), hotel: noches * c.gente * n0(P.hotel), viat: km > 30 ? dias * c.gente * n0(queda ? P.viaticoNoche : P.viaticoDia) : 0, hsRuta: horas * n0(P.jornalCosto) / P.horas };
  o.total = o.comb + o.desg + o.peaje + o.hotel + o.viat + o.hsRuta; return o;
}

/* c = la cotización · P = parámetros · costo(clave) → { c: costo en pesos, cod, stock, prov } o null */
export function calcular(c, P, costo) {
  P = { ...PARAM, ...P }; const falta = new Set(), mats = {}, filas = [], K = (LUGAR[c.lugar] || LUGAR.normal)[1];
  for (const [k, p] of Object.entries(c.sis)) {
    const S = SIS[k]; if (!S) continue; const n = S.puntos(p), F = { k, n: S.n, mat: 0, jor: 0, tareas: [], mats: [] }, L = S.mat(p, n).filter(x => x[1] > 0), T = S.jor(p, n).filter(x => x[1] > 0);
    const m = S.solo ? p.m : p.canal !== 'no' ? (p.cm ?? n * S.canal) : 0; if (m > 0 && CANAL[p.canal] && p.canal !== 'no') { L.push(['c-' + p.canal, m]); T.push(['Canalización, ' + Math.round(m) + ' m', m / CANAL[p.canal][1]]); F.canal = m; }
    F.tareas = T.map(([t, j]) => [t, j * K]); F.jor = suma(F.tareas, x => x[1]); F.usa = L; for (const [q, x] of L) { const t = mats[q] = mats[q] || { k: q, n: MAT[q][0], u: MAT[q][1] || 'unidad', usa: 0 }; t.usa += x; } filas.push(F);
  }
  for (const t of Object.values(mats)) { const b = MAT[t.k][2], q = costo(t.k); t.cant = b ? sube(t.usa / b) * b : t.u === 'm' ? sube(t.usa) : sube(t.usa); if (q && n0(q.c) > 0) Object.assign(t, { cu: q.c, cod: q.cod, stock: q.stock, prov: q.prov, costo: t.cant * q.c }); else { t.costo = 0; t.falta = true; } }
  for (const F of filas) { F.mats = F.usa.map(([q, x]) => { const t = mats[q], v = t.costo * x / t.usa; F.mat += v; return { k: q, n: t.n, u: t.u, cant: x, costo: v }; }); delete F.usa; }
  const jornales = suma(filas, f => f.jor), gente = Math.max(1, n0(c.gente) || 1), dias = jornales ? Math.max(1, sube(r2(jornales / gente))) : 0, pagos = dias * gente, km = c.km == null ? (KM[c.dep] || P.kmLocal / 2) : n0(c.km);
  const cc = { ...c, gente }, ida = viaje(P, cc, dias, km, false), queda = km > 30 && dias > 1 ? viaje(P, cc, dias, km, true) : null, V = queda && (c.dormir === 'queda' || (c.dormir !== 'vuelve' && (queda.total < ida.total || km / P.vel > 2))) ? queda : ida;
  for (const [k, t] of [['jornalCosto', 'cuánto te cuesta un jornal'], ['jornalPrecio', 'a cuánto lo cobrás']]) if (!n0(P[k])) falta.add(t); if (km > 30 && !n0(V.queda ? P.viaticoNoche : P.viaticoDia)) falta.add('el viático'); if (V.noches && !n0(P.hotel)) falta.add('el hotel');
  const veh = (P.vehiculos || []).find(x => x.id === c.vehId) || (P.vehiculos || [])[0]; if (V.kms && veh && !n0(veh.comb === 'nafta' ? P.naftas : P.gasoil)) falta.add('el precio del combustible'); if (V.kms && veh && !n0(veh.desg)) falta.add('el desgaste por kilómetro');
  const sinPrecio = Object.values(mats).filter(t => t.falta), mat = suma(Object.values(mats), t => t.costo), mo = pagos * n0(P.jornalCosto), elev = n0(c.elev) * n0(P.elevador), fijoJ = n0(P.jornalesMes) ? n0(P.fijosMes) / P.jornalesMes : 0;
  const costos = { mat, mo, viaje: V.total, elev, imprev: (mat + mo + V.total + elev) * n0(P.imprev) / 100, fijos: pagos * fijoJ }, base = suma(Object.values(costos), x => x), com = n0(P.comision) / 100;
  const lista = { mat: mat * (1 + n0(P.ganMat) / 100), mo: pagos * n0(P.jornalPrecio), viaje: (V.total + elev) * (1 + n0(P.ganViaje) / 100) }, sub0 = lista.mat + lista.mo + lista.viaje;
  const m = c.margen == null ? null : Math.min(80, Math.max(0, n0(c.margen))) / 100, precio = m == null ? sub0 : base / Math.max(0.05, 1 - com - m), f = sub0 ? precio / sub0 : 1; costos.comision = precio * com;
  const costoT = base + costos.comision, gan = precio - costoT, tec = V.viat && dias ? V.viat / gente : 0;
  return { filas, mats: Object.values(mats), jornales, dias, gente, pagos, km, ida, queda, viaje: V, costos, costo: costoT, precio, ganancia: gan, pct: precio ? gan / precio * 100 : 0, venta: { mat: lista.mat * f, mo: lista.mo * f, viaje: lista.viaje * f }, minimo: base / Math.max(0.05, 1 - com - n0(P.minimo) / 100),
    jornalNeto: pagos ? gan / pagos : 0, falta: [...falta], sinPrecio, entrega: { tecnico: tec, encargado: tec + V.comb + V.peaje + V.hotel, viatico: tec, comb: V.comb, peaje: V.peaje, hotel: V.hotel, total: tec * gente + V.comb + V.peaje + V.hotel } };
}

// lo que ve el cliente: renglones con precio de venta, nunca costos. La suma da el precio justo (la diferencia de redondeo va al último)
export function renglones(c, R, conv = x => x) {
  const L = [], kM = R.costos.mat ? R.venta.mat / R.costos.mat : 0, jT = R.jornales || 1, t = x => r2(conv(x)), g = x => conv(x) >= 500 ? Math.round(conv(x)) : t(x);
  if (c.detalle === 'material') { for (const m of R.mats) if (m.cant) L.push({ desc: m.n, cant: m.cant, unidad: m.u === 'm' ? 'metro' : 'unidad', precio: r2(conv(m.costo * kM / m.cant)) }); if (R.pagos) L.push({ desc: 'Mano de obra', cant: R.pagos, unidad: 'jornal', precio: t(R.venta.mo / R.pagos) }); }
  else for (const F of R.filas) L.push({ desc: (F.k === 'canal' ? 'Canalización' : F.n) + ': ' + alcance(F.k, c.sis[F.k], F), cant: 1, unidad: 'global', precio: g(F.mat * kM + R.venta.mo * F.jor / jT) });
  if (R.venta.viaje > 0.5) L.push({ desc: R.km > 30 ? 'Traslado y estadía' : 'Traslado', cant: 1, unidad: 'global', precio: g(R.venta.viaje) });
  const dif = r2(g(R.precio) - suma(L, l => r2(l.cant * l.precio))), u = [...L].reverse().find(l => l.cant === 1); if (u && Math.abs(dif) < 50) u.precio = r2(u.precio + dif); return L;
}
export const alcance = (k, p, F = {}) => [...SIS[k].txt(p).filter(x => x[0] > 0).map(([n, u, v]) => `${n.toLocaleString('es-UY')} ${n === 1 ? u : v}`), F.canal ? `${Math.round(F.canal)} m de ${CANAL[p.canal][0].toLowerCase()}` : ''].filter(Boolean).join(', ');

// lo cotizado contra lo que pasó, y lo de los socios
export function comparar(plan, real) { const F = [['mat', 'Materiales'], ['mo', 'Jornales'], ['viaje', 'Viaje y viáticos'], ['otros', 'Imprevistos y otros']].map(([k, n]) => ({ k, n, plan: n0(plan[k]), real: n0(real[k]) })), cp = suma(F, x => x.plan) + n0(plan.fijos), cr = suma(F, x => x.real) + n0(real.fijos);
  return { filas: F, planCosto: cp, realCosto: cr, planGan: plan.precio - cp, gan: plan.precio - cr, pct: plan.precio ? (plan.precio - cr) / plan.precio * 100 : 0, dif: cp - cr }; }
export function reparto(socios, movs, resultado, reserva) { const guarda = Math.max(0, resultado) * n0(reserva) / 100, reparte = Math.max(0, resultado) - guarda;
  return { guarda, reparte, pct: suma(socios, s => s.pct), socios: socios.map(s => { const m = movs.filter(x => x.socioId === s.id), ret = suma(m.filter(x => x.tipo === 'retiro'), x => x.monto), apo = suma(m.filter(x => x.tipo === 'aporte'), x => x.monto), toca = reparte * n0(s.pct) / 100; return { ...s, toca, retiros: ret, aportes: apo, saldo: toca - ret }; }) }; }
