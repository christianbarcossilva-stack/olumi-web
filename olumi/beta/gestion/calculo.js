// Olumi · Gestión: la cuenta. Sin pantalla ni base: entran los parámetros de la empresa y lo que se va a instalar; salen materiales, jornales, viaje, costo,
// precio y ganancia. Todo en pesos y sin IVA. Se prueba con servidor/pruebas/gestion/cuenta.mjs.
const n0 = v => Number(v) || 0, r2 = v => Math.round(v * 100) / 100, sube = v => Math.ceil(v - 1e-9), suma = (l, f) => l.reduce((a, x) => a + n0(f(x)), 0);

// lo que cada empresa carga una vez. En 0 lo que solo ella sabe: la cuenta avisa lo que falta, no lo inventa
export const PARAM = {
  jornalCosto: 0, jornalPrecio: 0, jMon: 'UYU', fijosMes: 0, jornalesMes: 0,      // lo que cuesta y lo que se cobra un jornal; gastos fijos del mes y entre cuántos jornales se reparten
  ganMat: 25, matMin: 15, matMax: 30, empresa: 20, ganViaje: 10, imprev: 5, comision: 0, minimo: 20,      // %: sobre materiales, sobre el viaje, imprevistos, comisión de quien vende y ganancia mínima
  viaticoDia: 0, viaticoNoche: 0, hotel: 0, peaje: 0, elevador: 0,   // por técnico y día (vuelve a dormir / se queda), noche de hotel por persona, cada peaje, elevador por día
  naftas: 0, gasoil: 0, vehiculos: [{ id: 'v1', n: 'Camioneta', comb: 'gasoil', kml: 10, desg: 0 }], // kml: kilómetros por litro; desg: desgaste por kilómetro (cubiertas, service, lo que pierde de valor)
  kmLocal: 20, vel: 80, horas: 8, dias: 5, pagaViaje: true, reserva: 10,
  com: {}, comIni: 50, meta: 5, manUrg: 20, aviso: '',                                       // % del vendedor en cada sistema (lo que no está usa «comision»); cuánto abajo del más caro se quiere estar; novedad para los vendedores
  adelanto: 50, validez: 30, reglas: `Los trabajos que no están detallados en este presupuesto se cotizan aparte.
No incluye obra civil, albañilería ni pintura, salvo que esté detallado.
No nos hacemos responsables de fallas de la red eléctrica, de internet o de equipos que ya estaban en el lugar.
No nos hacemos responsables de daños por golpes, humedad, descargas eléctricas o trabajos de terceros después de la entrega.
El cliente avisa antes de empezar por dónde pasan caños y cables que no están a la vista.`,
  // lo que se le paga a un ayudante por día (0: se usa el costo a mano) y lo que se suma: aportes que se le descuentan y los de la empresa; aguinaldo, licencia y salario vacacional; seguro de accidentes
  pago: 0, pagoEn: 'mano', apPer: 19.6, apPat: 12.625, cargas: 25, bse: 0, socTrab: 0, diasMes: 21,
  // recargos por hora: al cliente (tarde, noche, sábado o domingo) y al técnico (hora extra y descanso trabajado 100 %, nocturnidad 20 %, los mínimos de ley)
  reTarde: 100, reNoche: 50, reFinde: 100, pgExtra: 100, pgNoche: 20, pgFinde: 100, esp: [{ id: 'dc', n: 'Data center', re: 50 }, { id: 'planta', n: 'Planta industrial', re: 25 }],
  // tercerizado: se cobra por técnico y por día, con herramientas y vehículo; los materiales los pone la otra empresa. insumos: precintos, cinta y tornillos que se gastan por jornal
  terPrecio: 120, terMon: 'USD', insumos: 0, bps: 0, dgi: 0, sueldoSocio: 0, nSocios: 2, cada: 6, reglasTer: `Ponemos los técnicos, las herramientas de mano, la ropa de seguridad y un vehículo para llevar los materiales.
La otra empresa entrega los equipos, cables, caños, racks y accesorios en el lugar antes de empezar.
De lo nuestro ponemos hasta 2 bolsas de precintos y la tornillería común por trabajo. Lo que pase de ahí, y el velcro para los racks, lo entrega la otra empresa.
Los días que no se puede trabajar por falta de materiales, permisos o acceso se cobran como medio jornal.
No incluye elevador, andamios, obra civil, tablero eléctrico, configuración ni garantía de los equipos.
Cada día se firma un parte con lo hecho. Los trabajos de más se aprueban por escrito antes de hacerlos.` };
/* lo que sale todos los meses aunque no haya trabajo: gastos fijos, BPS y DGI, y el sueldo de los socios */
export const costoDia = P => { P = { ...PARAM, ...P }; const nom = n0(P.pago) / (P.pagoEn === 'mano' ? 1 - n0(P.apPer) / 100 : 1), per = nom * n0(P.apPer) / 100, pat = nom * n0(P.apPat) / 100, car = nom * n0(P.cargas) / 100, bse = nom * n0(P.bse) / 100; return { nom, mano: nom - per, per, pat, bps: per + pat, car, bse, total: nom + pat + car + bse }; };
// los parámetros como los usa la cuenta: el jornal en pesos y lo que cuesta un ayudante ya sumado
export const enPesos = (p, conv) => ({ ...p, jornalPrecio: n0(conv(n0(p.jornalPrecio), p.jMon || 'UYU')), jornalCosto: n0(p.pago) ? costoDia(p).total : p.jornalCosto });
// horario: [cómo se lee, horas]. pg: cuántos jornales comunes cuesta una jornada así; re: cuántos se cobran
export const HOR = { dia: ['9 a 18', 8], tarde: ['19 a 00', 5], noche: ['22 a 6', 8] };
export const turno = (c, P) => { const k = HOR[c.hor] ? c.hor : 'dia', h = HOR[k][1] / 8, e = (P.esp || []).find(x => x.id === c.esp), f = c.finde ? 1 : 0; return { k, hs: HOR[k][1], pg: h * (1 + (f ? n0(P.pgFinde) : k === 'tarde' ? n0(P.pgExtra) : 0) / 100 + (k === 'noche' ? n0(P.pgNoche) : 0) / 100), re: h * (1 + (k === 'tarde' ? n0(P.reTarde) : k === 'noche' ? n0(P.reNoche) : 0) / 100 + (f ? n0(P.reFinde) : 0) / 100 + n0(e && e.re) / 100), esp: e }; };
export const horario = (c, P) => { const t = turno(c, P); return `De ${HOR[t.k][0]}, ${c.finde ? 'sábado, domingo o feriado' : 'de lunes a viernes'}`; };
export const fijos = P => ['fijosMes', 'bps', 'dgi'].reduce((a, k) => a + n0(P[k]), n0(P.sueldoSocio) * n0(P.nSocios));

// kilómetros de ruta desde Montevideo a la capital de cada departamento (aproximados: se corrigen en cada cotización)
export const KM = { Montevideo: 0, Canelones: 46, 'San José': 93, Florida: 98, Lavalleja: 122, Maldonado: 134, Colonia: 177, Durazno: 183, Flores: 188, Rocha: 210, Soriano: 278, 'Treinta y Tres': 286, 'Río Negro': 309, Paysandú: 378, 'Cerro Largo': 387, Tacuarembó: 390, Salto: 496, Rivera: 501, Artigas: 601 };

// canalización: metros que pone un técnico en un jornal
export const CANAL = { no: ['Ya está hecha', 0], canaleta: ['Canaleta plástica', 45], pvc: ['Caño de PVC', 35], galv: ['Caño galvanizado', 18], bandeja: ['Bandeja portacables', 15] };
export const LUGAR = { normal: ['Normal', 1], uso: ['Con gente trabajando', 1.15], altura: ['En altura', 1.35] };

// campo: [clave, nombre, valor de arranque, unidad, paso]. mat(p): [clave del material, cantidad]. jor(p): [tarea, jornales de una persona]
const punto = (...k) => p => suma(k, x => p[x]);
export const SIS = {
  incendio: { n: 'Alarma de incendio', ic: 'humo', cab: p => ['cable-inc', p.m], txt: p => [[p.det, 'detector', 'detectores'], [p.pul, 'pulsador', 'pulsadores'], [p.sir, 'sirena', 'sirenas']], campos: [['det', 'Detectores', 12, '', 1], ['pul', 'Pulsadores', 2, '', 1], ['sir', 'Sirenas', 2, '', 1], ['m', 'Cable por punto', 12, 'm', 1]], puntos: punto('det', 'pul', 'sir'), canal: 5,
    mat: (p, n) => [['central-inc', sube((p.det + p.pul) / 80)], ['det-humo', p.det], ['pulsador', p.pul], ['sirena-inc', p.sir], ['cable-inc', n * p.m], ['bat-12', 2 * sube((p.det + p.pul) / 80)]], jor: (p, n) => [['Puntos y cableado', n / 6], ['Central, prueba y puesta en marcha', 1.5]] },
  intruso: { n: 'Alarma de intrusos', ic: 'escudo', cab: p => ['cable-al', p.m], txt: p => [[p.mov, 'sensor de movimiento', 'sensores de movimiento'], [p.mag, 'sensor de abertura', 'sensores de abertura'], [p.tec, 'teclado', 'teclados'], [p.sir, 'sirena', 'sirenas']], campos: [['mov', 'Sensores de movimiento', 6, '', 1], ['mag', 'Sensores de abertura', 4, '', 1], ['tec', 'Teclados', 1, '', 1], ['sir', 'Sirenas', 1, '', 1], ['m', 'Cable por punto', 15, 'm', 1]], puntos: punto('mov', 'mag', 'tec', 'sir'), canal: 4,
    mat: (p, n) => [['central-int', 1], ['sensor-mov', p.mov], ['sensor-mag', p.mag], ['teclado', p.tec], ['sirena-int', p.sir], ['cable-al', n * p.m], ['bat-12', 1]], jor: (p, n) => [['Sensores y cableado', n / 8], ['Central y programación', 0.75]] },
  acceso: { n: 'Control de acceso', ic: 'llave', cab: p => ['utp', p.m], txt: p => [[p.pue, 'puerta', 'puertas'], [p.pue * p.lec, 'lector', 'lectores']], campos: [['pue', 'Puertas', 2, '', 1], ['lec', 'Lectores por puerta', 1, '', 1], ['m', 'Cable por puerta', 30, 'm', 5]], puntos: p => p.pue, canal: 12,
    mat: p => [['controladora', sube(p.pue / 2)], ['lector', p.pue * p.lec], ['electroiman', p.pue], ['boton', p.pue * Math.max(0, 2 - p.lec)], ['fuente-12', sube(p.pue / 2)], ['bat-12', sube(p.pue / 2)], ['utp', p.pue * p.m]], jor: p => [['Puertas y lectores', p.pue * 1.25], ['Programación y prueba', 0.5 + p.pue * 0.1]] },
  cctv: { n: 'Cámaras', ic: 'camara', cab: p => ['utp', p.m], txt: p => [[p.cam, 'cámara', 'cámaras'], [p.dias, 'día de grabación', 'días de grabación']], campos: [['cam', 'Cámaras', 8, '', 1], ['dias', 'Días de grabación', 15, 'días', 5], ['m', 'Cable por cámara', 35, 'm', 5]], puntos: p => p.cam, canal: 8,
    mat: p => [['camara', p.cam], ['caja-cam', p.cam], ['nvr', sube(p.cam / 16)], ['disco-4', sube(p.cam * p.dias * 40 / 3700)], ['switch-poe', sube(p.cam / 16)], ['utp', p.cam * p.m], ['rj45', p.cam * 2]], jor: p => [['Cámaras y cableado', p.cam / 3], ['Grabador y puesta en marcha', 0.5]] },
  red: { n: 'Cableado de red', ic: 'red', cab: p => ['utp', p.m * p.boc], txt: p => [[p.pue, 'puesto', 'puestos'], [p.pue * p.boc, 'boca', 'bocas']], campos: [['pue', 'Puestos', 12, '', 1], ['boc', 'Bocas por puesto', 2, '', 1], ['m', 'Cable por boca', 35, 'm', 5]], puntos: p => p.pue, canal: 6,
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

export const nuevo = () => ({ titulo: '', clienteId: '', sis: {}, dep: 'Montevideo', km: null, lugar: 'normal', elev: 0, gente: 2, dormir: 'auto', vehId: '', peajes: null, margen: null, detalle: 'sistema', moneda: 'USD', para: 'fin', hor: 'dia', finde: 0, esp: '', soc: null, gm: null, terP: null, dj: null, vendedor: '', jornales: null, jCosto: null, jPrecio: null, items: [], cants: {}, otro: {}, comPct: null, rebaja: 0, f: null, man: null });
export const sisNuevo = k => ({ ...Object.fromEntries(SIS[k].campos.map(c => [c[0], c[2]])), canal: SIS[k].solo ? 'canaleta' : SIS[k].canal ? 'pvc' : 'no' });

// el viaje de una forma: volver todos los días o quedarse
function viaje(P, c, dias, km, queda) {
  const v = (P.vehiculos || []).find(x => x.id === c.vehId) || (P.vehiculos || [])[0] || {}, sem = sube(dias / P.dias), autos = sube(c.gente / 5), noches = queda ? Math.max(0, dias - sem) : 0;
  const idas = (queda ? sem : dias) * autos, kms = idas * 2 * km + (queda ? (dias - sem) * P.kmLocal * autos : 0), litros = v.kml ? kms / v.kml : 0, pj = c.peajes == null ? (km > 50 ? sube(km / 130) * 2 : 0) : c.peajes;
  const horas = P.pagaViaje && km > 30 ? idas / autos * 2 * km / P.vel * c.gente : 0;
  const o = { queda, noches, idas, kms, litros, pj, horas, comb: litros * n0(v.comb === 'nafta' ? P.naftas : P.gasoil), desg: kms * n0(v.desg), peaje: idas * pj * n0(P.peaje), hotel: noches * c.gente * n0(P.hotel), viat: km > 30 ? dias * c.gente * n0(queda ? P.viaticoNoche : P.viaticoDia) : 0, hsRuta: horas * n0(P.jornalCosto) / P.horas };
  o.total = o.comb + o.desg + o.peaje + o.hotel + o.viat + o.hsRuta; return o;
}

/* c = la cotización · P = parámetros · costo(clave) → { c: costo en pesos, cod, stock, prov } o null · conv(monto, moneda) → pesos
   Lo que se corrige a mano manda: jornales de un sistema (sis.x.jor) o de todo (c.jornales), cantidades (c.cants), ítems propios (c.items) y precio del jornal.
   Comisión y rebaja: el vendedor puede bajar el precio hasta donde le da su comisión; lo que le queda a la empresa no cambia. */
export function calcular(c, P, costo, conv = v => v) {
  P = { ...PARAM, ...P }; const ter = c.para === 'ter'; if (c.jCosto) P.jornalCosto = c.jCosto; if (ter) P.jornalPrecio = n0(conv(n0(c.terP ?? P.terPrecio), P.terMon)); else if (c.jPrecio) P.jornalPrecio = n0(conv(c.jPrecio, c.jpMon)); const gm0 = 1 + n0(P.ganMat) / 100; if (c.gm != null && !P.deVenta) P.ganMat = Math.min(n0(P.matMax) || 1e3, Math.max(n0(P.matMin), n0(c.gm))); const TU = turno(c, P), emp = ter ? 1 : 1 + n0(P.empresa) / 100;
  const falta = new Set(), mats = {}, filas = [], K = (LUGAR[c.lugar] || LUGAR.normal)[1], gm = 1 + n0(P.ganMat) / 100, gi = 1 + n0(P.ganItem ?? P.ganMat) / 100, lleno = v => v != null && v !== '';
  const items = (c.items || []).map(x => { const q = n0(x.cant), hay = lleno(x.costo) || lleno(x.precio), ct = n0(conv(n0(x.costo), x.mon)) * q; return { ...x, hay, costoT: ct, ventaT: lleno(x.precio) ? n0(conv(n0(x.precio), x.mon)) * q : ct * gi }; });
  for (const [k, p] of Object.entries(c.sis)) {
    const S = SIS[k]; if (!S) continue; const n = S.puntos(p), pre = S.cab ? n0(p.pre) : 0, F = { k, n: S.n, mat: 0, jor: 0, pre, tareas: [], mats: [] }, L = S.mat(p, n).filter(x => x[1] > 0), T = S.jor(p, n).filter(x => x[1] > 0 && (n > 0 || !S.cab));
    if (pre) { if (p.preC) { const [q, x] = S.cab(p), y = L.find(l => l[0] === q); if (y) y[1] += pre * x; else L.push([q, pre * x]); } T.push([`${pre} ${pre === 1 ? 'punto pronto' : 'puntos prontos'}, sin equipo`, pre / (p.preC ? 12 : 20)]); }
    const m = S.solo ? p.m : p.canal !== 'no' ? (p.cm ?? (n + pre) * S.canal) : 0; if (m > 0 && CANAL[p.canal] && p.canal !== 'no') { L.push(['c-' + p.canal, m]); T.push(['Canalización, ' + Math.round(m) + ' m', m / CANAL[p.canal][1]]); F.canal = m; }
    F.cuenta = suma(T, x => x[1]) * K; F.jor = lleno(p.jor) ? (P.deVenta ? Math.max(n0(p.jor), F.cuenta) : n0(p.jor)) : F.cuenta; const e = F.cuenta ? F.jor / F.cuenta : 0; F.tareas = T.map(([t, j]) => [t, j * K * e]);
    F.usa = L; for (const [q, x] of L) { const t = mats[q] = mats[q] || { k: q, n: MAT[q][0], u: MAT[q][1] || 'unidad', usa: 0 }; t.usa += x; } filas.push(F);
  }
  for (const t of Object.values(mats)) { const b = MAT[t.k][2], q = costo(t.k); t.auto = b ? sube(t.usa / b) * b : sube(t.usa); t.cant = lleno((c.cants || {})[t.k]) ? n0(c.cants[t.k]) : t.auto; if (ter) t.costo = 0; else if (q && n0(q.c) > 0) Object.assign(t, { cu: q.c, cod: q.cod, stock: q.stock, prov: q.prov, mano: q.mano, costo: t.cant * q.c }); else { t.costo = 0; t.falta = t.cant > 0; } }
  for (const F of filas) { F.mats = F.usa.map(([q, x]) => { const t = mats[q], v = t.costo * x / t.usa; F.mat += v; return { k: q, n: t.n, u: t.u, cant: x, costo: v }; }); delete F.usa; F.items = items.filter(x => x.s === F.k); }
  const jornales = suma(filas, f => f.jor), gente = Math.max(1, n0(c.gente) || 1), jt = jornales * 8 / TU.hs, cuenta = jornales ? Math.max(1, sube(r2(jt / gente))) * gente : 0, pagos = lleno(c.jornales) ? (P.deVenta ? Math.max(n0(c.jornales), cuenta) : n0(c.jornales)) : cuenta, dias = sube(r2(pagos / gente)), km = c.km == null ? (KM[c.dep] || P.kmLocal / 2) : n0(c.km);
  const cc = { ...c, gente }, ida = viaje(P, cc, dias, km, false), queda = km > 30 && dias > 1 ? viaje(P, cc, dias, km, true) : null, V = queda && (c.dormir === 'queda' || (c.dormir !== 'vuelve' && (queda.total < ida.total || km / P.vel > 2))) ? queda : ida;
  if (pagos || !items.length) for (const [k, t] of [['jornalCosto', 'cuánto te cuesta un jornal'], ['jornalPrecio', 'a cuánto lo cobrás']]) if (!n0(P[k])) falta.add(t); if (km > 30 && !n0(V.queda ? P.viaticoNoche : P.viaticoDia)) falta.add('el viático'); if (V.noches && !n0(P.hotel)) falta.add('el hotel');
  const veh = (P.vehiculos || []).find(x => x.id === c.vehId) || (P.vehiculos || [])[0]; if (V.kms && veh && !n0(veh.comb === 'nafta' ? P.naftas : P.gasoil)) falta.add('el precio del combustible'); if (V.kms && veh && !n0(veh.desg)) falta.add('el desgaste por kilómetro');
  const sinPrecio = Object.values(mats).filter(t => t.falta), sinItem = items.filter(x => !x.hay), mat = suma(Object.values(mats), t => t.costo), itC = suma(items, x => x.costoT), soc = Math.min(gente, Math.max(0, n0(c.soc ?? P.socTrab))), mo = pagos * (gente - soc) / gente * n0(P.jornalCosto) * TU.pg, elev = n0(c.elev) * n0(P.elevador), fijoJ = n0(P.jornalesMes) ? n0(P.fijosMes) / P.jornalesMes : 0;
  const ins = pagos * n0(P.insumos), costos = { mat, items: itC, mo, viaje: V.total, elev, ins, imprev: (mat + itC + mo + V.total + elev + ins) * n0(P.imprev) / 100, fijos: pagos * fijoJ }, base = suma(Object.values(costos), x => x), moL = pagos * n0(P.jornalPrecio) * TU.re;
  // precio de lista y comisión de cada sistema; la proporción no cambia si después se mueve la ganancia
  const pct = k => !c.vendedor ? 0 : n0(c.comPct ?? (P.com || {})[k] ?? P.comision) / 100; for (const F of filas) { F.lista = F.mat * gm + (jornales ? moL * F.jor / jornales : 0) + suma(F.items, x => x.ventaT); F.pct = pct(F.k); }
  const sueltos = items.filter(x => !filas.some(F => F.k === x.s)), otrosL = suma(sueltos, x => x.ventaT) + (jornales ? 0 : moL), viajeL = (ter && km <= 30 ? elev : V.total + elev) * (1 + n0(P.ganViaje) / 100), sub0 = suma(filas, F => F.lista) + otrosL + viajeL, tasa = sub0 ? (suma(filas, F => F.lista * F.pct) + otrosL * pct('')) / sub0 : 0;
  const m = c.margen == null ? null : Math.min(80, Math.max(0, n0(c.margen))) / 100, std = sub0 + mat * (gm0 - gm), lleno0 = m == null ? n0(c.f) ? std * c.f : sub0 * emp : base / Math.max(0.05, 1 - tasa - m), reb = Math.min(tasa, Math.max(0, n0(c.rebaja) / 100)), precio = lleno0 * (1 - reb), f = sub0 ? precio / sub0 : 1, comLlena = lleno0 * tasa; costos.comision = Math.max(0, lleno0 * (tasa - reb));
  for (const F of filas) { F.venta = F.lista * f; F.com = comLlena ? F.lista * F.pct * (lleno0 / sub0) * costos.comision / comLlena : 0; } for (const x of items) x.venta = x.ventaT * f;
  const costoT = base + costos.comision, gan = precio - costoT, tec = V.viat && dias ? V.viat / gente : 0;
  return { filas, items, sueltos, mats: Object.values(mats), jornales, cuenta, dias, gente, pagos, km, ida, queda, viaje: V, costos, costo: costoT, precio, lleno: lleno0, f, f0: sub0 ? lleno0 / sub0 : 1, fv: std ? lleno0 / std : 1, ganancia: gan, pct: precio ? gan / precio * 100 : 0, comision: costos.comision, comLlena, tasa: tasa * 100, rebaja: reb * 100, jVenta: n0(P.jornalPrecio) * TU.re * f, jLista: n0(P.jornalPrecio), jCosto: n0(P.jornalCosto), turno: TU, soc, emp, gm: n0(P.ganMat),
    venta: { mat: mat * gm * f, mo: moL * f, viaje: viajeL * f, otros: otrosL * f }, minimo: base / Math.max(0.05, 1 - tasa - n0(P.minimo) / 100), ter, terMin: pagos ? Math.max(0, base / Math.max(0.05, 1 - tasa - n0(P.minimo) / 100) - viajeL - suma(items, x => x.ventaT)) / pagos / TU.re : 0, terCero: pagos ? Math.max(0, base / Math.max(0.05, 1 - tasa) - viajeL - suma(items, x => x.ventaT)) / pagos / TU.re : 0, jornalNeto: pagos ? gan / pagos : 0, falta: [...falta], sinPrecio, sinItem,
    entrega: { tecnico: tec, encargado: tec + V.comb + V.peaje + V.hotel, viatico: tec, comb: V.comb, peaje: V.peaje, hotel: V.hotel, total: tec * gente + V.comb + V.peaje + V.hotel } };
}

// lo que ve el cliente: renglones con precio de venta, nunca costos. La suma da el precio justo (la diferencia de redondeo va al último)
const uni = x => (n0(x.cant) === 1 ? '' : n0(x.cant).toLocaleString('es-UY') + ' ') + (x.n || 'Ítem');
export function renglones(c, R, conv = x => x) {
  const L = [], kM = R.costos.mat ? R.venta.mat / R.costos.mat : 0, t = x => r2(conv(x)), g = x => conv(x) >= 500 ? Math.round(conv(x)) : t(x), suelto = x => { if (n0(x.cant)) L.push({ desc: x.n || 'Ítem', cant: n0(x.cant), unidad: x.u || 'unidad', precio: g(x.venta / n0(x.cant)) }); }, mano = () => { if (R.pagos && R.venta.mo) L.push({ desc: 'Mano de obra', cant: R.pagos, unidad: 'jornal', precio: g(R.venta.mo / R.pagos) }); };
  if (c.para === 'ter') { const q = R.filas.map(F => (F.k === 'canal' ? 'canalización' : F.n.toLowerCase()) + ': ' + alcance(F.k, c.sis[F.k], F) + prontos(c.sis[F.k], F)).filter(Boolean); if (R.pagos) L.push({ desc: `Jornal de técnico con herramientas y vehículo. ${R.gente} ${R.gente === 1 ? 'técnico' : 'técnicos'} durante ${R.dias} ${R.dias === 1 ? 'día' : 'días'}${c.hor && c.hor !== 'dia' || c.finde ? `, ${horario(c, {}).toLowerCase()}` : ''}${q.length ? '. Tareas: ' + q.join('; ') : ''}`, cant: R.pagos, unidad: 'jornal', precio: t(R.venta.mo / R.pagos) }); R.items.forEach(suelto); }
  else if (c.detalle === 'material') { for (const m of R.mats) if (m.cant) L.push({ desc: m.n, cant: m.cant, unidad: m.u === 'm' ? 'metro' : 'unidad', precio: r2(conv(m.costo * kM / m.cant)) }); R.items.forEach(suelto); mano(); }
  else { for (const F of R.filas) L.push({ desc: (F.k === 'canal' ? 'Canalización' : F.n) + ': ' + [alcance(F.k, c.sis[F.k], F), ...F.items.filter(x => n0(x.cant)).map(uni)].filter(Boolean).join(', ') + prontos(c.sis[F.k], F), cant: 1, unidad: 'global', precio: g(F.venta) }); R.sueltos.forEach(suelto); if (!R.jornales) mano(); }
  if (R.venta.viaje > 0.5) L.push({ desc: R.km > 30 ? 'Traslado y estadía' : 'Traslado', cant: 1, unidad: 'global', precio: g(R.venta.viaje) });
  const dif = r2(g(R.precio) - suma(L, l => r2(l.cant * l.precio))), u = [...L].reverse().find(l => l.cant === 1); if (u && Math.abs(dif) < Math.max(50, R.precio * .002)) u.precio = r2(u.precio + dif); return L;
}
export const alcance = (k, p, F = {}) => [...SIS[k].txt(p).filter(x => x[0] > 0).map(([n, u, v]) => `${n.toLocaleString('es-UY')} ${n === 1 ? u : v}`), F.canal ? `${Math.round(F.canal)} m de ${CANAL[p.canal][0][0].toLowerCase() + CANAL[p.canal][0].slice(1)}` : ''].filter(Boolean).join(', ');
const prontos = (p, F) => F.pre ? `. Además ${F.pre === 1 ? 'queda 1 punto pronto' : `quedan ${F.pre} puntos prontos`} con ${p.canal === 'no' ? 'el cable pasado' : 'la canalización' + (p.preC ? ' y el cable' : '')}, sin equipo` : '';

// mantenimiento por mes: horas reservadas al precio del jornal; si hay que ir en pocas horas, un recargo por tener a alguien disponible. Las horas que no se usan no se acumulan
export function manten(m, P) { P = { ...PARAM, ...P }; const h = n0(m.horas), r = n0(m.resp), hora = n0(P.jornalPrecio) * (1 + n0(P.empresa) / 100) / (n0(P.horas) || 8), auto = Math.round(h * hora * (r && r <= 4 ? 1 + n0(P.manUrg) / 100 : 1)), precio = n0(m.precio) || auto, costo = h * (n0(P.jornalCosto) + (n0(P.jornalesMes) ? n0(P.fijosMes) / P.jornalesMes : 0)) / (n0(P.horas) || 8); return { horas: h, resp: r, hora, auto, precio, costo, gana: precio - costo }; }

// lo que lee un vendedor: precios de venta ya hechos. Sin costo del jornal, gastos fijos ni ganancia; por eso va en un documento aparte
export function tarifa(P, costo) { P = { ...PARAM, ...P }; const v = 1 + n0(P.ganViaje) / 100, m = 1 + n0(P.ganMat) / 100, x = k => r2(n0(P[k]) * v), mats = {}; for (const k in MAT) { const q = costo(k); if (q && n0(q.c)) mats[k] = { c: r2(q.c * m), stock: q.stock ?? null, prov: q.prov || '', cod: q.cod || '' }; }
  return { deVenta: true, mats, pago: 0, socTrab: 0, pgExtra: 0, pgNoche: 0, pgFinde: 0, matMin: 0, insumos: 0, bps: 0, dgi: 0, sueldoSocio: 0, jMon: 'UYU', jornalPrecio: P.jornalPrecio, jornalCosto: x('jornalCosto'), ganMat: 0, ganItem: P.ganMat, ganViaje: 0, imprev: 0, fijosMes: 0, jornalesMes: 0, minimo: 0, ...Object.fromEntries(['viaticoDia', 'viaticoNoche', 'hotel', 'peaje', 'elevador', 'naftas', 'gasoil'].map(k => [k, x(k)])), vehiculos: (P.vehiculos || []).map(q => ({ ...q, desg: r2(n0(q.desg) * v) })), ...Object.fromEntries(['kmLocal', 'vel', 'horas', 'dias', 'pagaViaje', 'comision', 'com', 'comIni', 'manUrg', 'aviso', 'adelanto', 'validez', 'reglas', 'reglasTer', 'terPrecio', 'terMon', 'empresa', 'reTarde', 'reNoche', 'reFinde', 'esp'].map(k => [k, P[k]])) }; }
export const catalogo = (p, ganMat) => ({ n: p.n, act: p.act, prods: (p.prods || []).map(x => ({ cod: x.cod, n: x.n, stock: x.stock ?? null, mon: x.mon || 'USD', precio: r2(n0(x.costo) * (1 + n0(ganMat) / 100)) })) });

// ---------- mercado: lo que se publica en Uruguay (con fecha y fuente) y lo que cargue la empresa. «no»: se muestra, pero no se compara porque no es lo mismo
export const REF = [
  { k: 'jornal', q: 'Electricista, 8 horas', lo: 4000, hi: 9600, f: 'todoresuelto.com/uy', d: '2026-12' }, { k: 'jornal', q: 'Electricista, 8 horas', lo: 4000, hi: 9600, f: 'ellaburante.com/uy', d: '2026-02' },
  { k: 'jornal', q: 'Electricista, 8 horas', lo: 4800, hi: 9600, f: 'electricistasuy.com', d: '2025-06' }, { k: 'jornal', q: 'Electricista, 8 horas', lo: 4000, hi: 7200, f: 'genzclima.com', d: '2025-04' },
  { k: 'jornal', q: 'Sueldo de laudo del medio oficial, sin aportes', lo: 2176.19, hi: 2176.19, f: 'Grupo 9.01, desde el 1/4/2026', d: '2026-04', no: 1 },
  { k: 'cctv', q: 'Venta e instalación de una cámara en una casa, sin grabador', lo: 6930, hi: 7500, f: 'portoservicios.com.uy', d: '2026-12', no: 1 }, { k: 'cctv', q: 'Solo mano de obra, por cámara', lo: 1500, hi: 3000, f: 'ellaburante.com/uy', d: '2026-02', no: 1 } ];
export const POR = { jornal: 'por jornal', incendio: 'por punto', intruso: 'por punto', acceso: 'por puerta', cctv: 'por cámara', red: 'por puesto', fibra: 'por metro', rack: 'por rack', dc: 'por rack', piso: 'por m²', canal: 'por metro' };
export const cuantos = (k, p) => ({ fibra: p.m, rack: p.rac, dc: p.rac, piso: p.m2, canal: p.m })[k] ?? SIS[k].puntos(p);
export function mercado(k, nuestro, propios, meta) { const L = [...REF.filter(x => x.k === k), ...propios.filter(x => x.k === k).map(x => ({ ...x, lo: n0(x.precio), hi: n0(x.precio), mio: 1 }))], C = L.filter(x => !x.no && x.hi > 0); if (!C.length) return { L };
  const lo = Math.min(...C.map(x => x.lo)), hi = Math.max(...C.map(x => x.hi)), obj = hi * (1 - n0(meta) / 100); return { L, lo, hi, obj, dif: nuestro ? (nuestro - hi) / hi * 100 : 0, caro: nuestro > hi, barato: nuestro > 0 && nuestro < lo, lugar: hi > lo ? Math.max(0, Math.min(1, (nuestro - lo) / (hi - lo))) : 1 }; }

// lo cotizado contra lo que pasó, y lo de los socios
export function comparar(plan, real) { const F = [['mat', 'Materiales e ítems'], ['mo', 'Jornales'], ['viaje', 'Viaje y viáticos'], ['otros', 'Imprevistos y otros']].map(([k, n]) => ({ k, n, plan: n0(plan[k]), real: n0(real[k]) })), cp = suma(F, x => x.plan) + n0(plan.fijos), cr = suma(F, x => x.real) + n0(real.fijos);
  return { filas: F, planCosto: cp, realCosto: cr, planGan: plan.precio - cp, gan: plan.precio - cr, pct: plan.precio ? (plan.precio - cr) / plan.precio * 100 : 0, dif: cp - cr }; }
export function reparto(socios, movs, resultado, reserva) { const guarda = Math.max(0, resultado) * n0(reserva) / 100, reparte = Math.max(0, resultado) - guarda;
  return { guarda, reparte, pct: suma(socios, s => s.pct), socios: socios.map(s => { const m = movs.filter(x => x.socioId === s.id), ret = suma(m.filter(x => x.tipo === 'retiro'), x => x.monto), apo = suma(m.filter(x => x.tipo === 'aporte'), x => x.monto), toca = reparte * n0(s.pct) / 100; return { ...s, toca, retiros: ret, aportes: apo, reinv: suma(m.filter(x => x.tipo === 'reinvierte'), x => x.monto), saldo: toca - ret - suma(m.filter(x => x.tipo === 'reinvierte'), x => x.monto) }; }) }; }
// herramientas y vehículos que puso cada socio: el valor baja parejo hasta el 10 % al terminar su vida útil
export const valorHoy = (b, hoy) => { const a = Math.max(0, (Date.parse(hoy) - Date.parse(b.fecha)) / 31557600000), v = n0(b.vida) || 5; return n0(b.monto) * Math.max(.1, 1 - .9 * a / v); };
