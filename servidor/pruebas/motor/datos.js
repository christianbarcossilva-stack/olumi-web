// Datos INVENTADOS para la prueba fija del motor y de Ondi (nada de clientes reales: el repositorio es público).
// Un parque de prueba con un edificio de dos plantas: hall, tabique de vidrio con puerta, escalera de hierro abierta,
// sala técnica con puerta corrediza y un rack de 42 U adentro. Lo carga host.html; correr.js lo usa en todas las pruebas.
(function () {
  const CAT = (window.OndiRed && OndiRed.CAT) || {};
  // el rack se apila de arriba hacia abajo con el tamaño real de cada equipo del catálogo (u = 1 es la de arriba en el dato)
  const lista = [['ff', 'pp24', 'Bandeja de fibra', 1], ['o1', 'org', '', 0], ['pa', 'pc24', 'Patchera A', 0], ['pb', 'pc24', 'Patchera B', 0], ['o2', 'org', '', 0],
    ['s1', 'sw-tpl-3428mp', 'SW-ACCESO-1', 0], ['s2', 'sw-ubi-24p', 'SW-ACCESO-2', 0], ['o3', 'org', '', 0], ['core', 'swc', 'SW-CORE', 0], ['tc', 'blank', '', 0],
    ['pc', 'pc24', 'Patchera C', 0], ['o4', 'org', '', 0], ['pd', 'pc24', 'Patchera D', 0], ['o5', 'org', '', 0], ['s3', 'sw-tpl-3428mp', 'SW-ACCESO-3', 0], ['s4', 'sw-ubi-24p', 'SW-ACCESO-4', 0], ['o6', 'org', '', 0],
    ['pe', 'pc24', 'Patchera E', 0], ['tc2', 'blank', '', 0], ['bd', 'shelf', 'Bandeja fija', 1], ['nv', 'nvr', 'NVR de prueba', 1], ['pdu', 'pdu', '', 1], ['ups', 'ups', 'UPS de prueba', 1]];
  let u = 1; const items = [];
  for (const [iid, type, name, salto] of lista) { if (!CAT[type]) continue; u += salto; items.push(Object.assign({ iid, type, u }, name ? { name } : {})); u += CAT[type].U || 1; }
  const links = [[['ff', 'f1'], ['core', 's1']], [['ff', 'f3'], ['core', 's2']], [['pa', 'p1'], ['s1', 'p1']], [['pa', 'p2'], ['s1', 'p2']], [['pb', 'p1'], ['s2', 'p1']]];
  // energía: el SW-CORE tiene dos fuentes y las dos van a la misma regleta (la revisión lo tiene que marcar)
  const ports = { pdu: { t1: { pw: 'core' }, t2: { pw: 'core' }, t3: { pw: 's1' } } };
  // dos regletas verticales 0U atrás (rama A a la izquierda, a confirmar; rama B a la derecha)
  const pdu0 = [{ iid: 'pdu0-1', type: 'pdu0u', lado: 'izq', tom: 24, name: 'PDU A', dudosa: true }, { iid: 'pdu0-2', type: 'pdu0u', lado: 'der', tom: 24, name: 'PDU B' }];
  Object.assign(ports, { 'pdu0-1': { t1: { pw: 's2' }, ent: { de: 'pared', rama: 'A' } }, 'pdu0-2': { t2: { pw: 'nv' }, ent: { de: 'pared', rama: 'B' } } });
  const W = { fibs: [], campo: [], cabs: { 'RK-01': { cap: 42, nombre: 'Rack de prueba', lugar: 'Sala técnica', items, links, ports, pdu0 } } };
  const H = { cabs: W.cabs, fibs: W.fibs, editar: () => /ed/.test(location.hash), aviso: m => { window.__aviso = m; }, cliente: () => 'Parque de prueba', devs: () => [], reales: () => [],
    guardar: () => { window.__guardado = (window.__guardado || 0) + 1; }, ir: () => {}, cerrar: () => {}, largo: F => F.largo || 0, lugarDe: () => '', sites: () => [],
    titulo: cid => ({ t: 'Rack ' + cid, s: W.cabs[cid].cap + 'U' }), racks: () => Object.keys(W.cabs).map(k => [k, k]), campo: () => W.campo, modelos: () => [], vivo: () => null, vivoAyuda: '', trafico: async () => [] };
  // edificio por plano (mismo formato que el de las oficinas reales): fondo 8 m (u), ancho 20 m (v); el centro del edificio va en (0, 0) y girado -π,
  // así un punto del plano (u, v) queda en el mundo en x = -(v - 10), z = -(u - 4)
  const muros = [
    [0, 'e', 0, 0.12, 8, 0.12, []],
    [0, 'e', 0.13, 0, 0.13, 10, [[2, 2.6, 'v'], [6, 6.6, 'v']]],
    [0, 'c', 0.13, 10, 0.13, 14.5, [[12, 13, 'pv1']]],
    [0, 'e', 0.13, 14.5, 0.13, 20, []],
    [0, 'e', 7.87, 0, 7.87, 20, [[15, 17, 'pv1']]],
    [0, 'e', 0, 19.88, 8, 19.88, []],
    [0, 'i', 0.2, 10, 2.9, 10, []],
    [0, 'gb', 2.9, 10, 2.9, 14.5, [[13.4, 14.3, 'pa']]],
    [0, 'i', 0.2, 14.5, 2.9, 14.5, [[1.6, 2.4, 'pcd']]],
    [0, 'i', 2.9, 14.5, 2.9, 17, []],
    [0, 'i', 0.2, 17, 7.8, 17, [[4, 5.4, 'pcd']]]];
  const P = (u, v) => [-(v - 10), -(u - 4)];
  const [rx, rz] = P(0.6, 16.4), [mx, mz] = P(2.4, 16.2);
  const ESC = { v: 1, nombre: 'Parque de prueba', piezas: [
    { id: 'ter', t: 'terreno', mat: 'hormigon', pts: [[-16, -10], [16, -10], [16, 10], [-16, 10]] },
    { id: 'EDI', t: 'edificio', x: 0, z: 0, r: -Math.PI, ancho: 20, fondo: 8, pisos: 2, altoPiso: 3.3, nombre: 'Oficinas de prueba',
      plano: { esc: { v0: 10.2, meseta: [10.2, 11.2], llegada: [13.2, 14.5], uA: [0.3, 1.3], uB: [1.6, 2.6], mat: 'hierro' }, muros } },
    { id: 'RK-01', t: 'rack', x: rx, z: rz, r: Math.PI, u: 42, clase: 'piso', nombre: 'RK-01' },
    { id: 'mesa', t: 'mueble', x: mx, z: mz, r: 0, modelo: 'desk' }] };
  // lugares que usan las pruebas (en el mundo)
  const LUG = { puertaSala: P(2.0, 14.5), adentroSala: P(1.5, 15.6), hall: P(5, 13) };
  window.__W = W; window.__H = H; window.__ESC = ESC; window.__LUG = LUG;
})();
