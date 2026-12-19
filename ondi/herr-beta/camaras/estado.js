/* Ondi Cámaras · el proyecto: qué se guarda, deshacer y rehacer, la lista de proyectos (en el navegador) y el archivo .ondicam.
   Todo en metros. El plano: x hacia la derecha, y hacia abajo; rumbo en grados desde +x hacia +y (sentido de las agujas). */
import { CATALOGO, GENERICA, modelo, PROPIOS, sumarPropio } from './catalogo.js?v=6';
import { lente, datosLente, datosGenerica, RAD, pose, pixel } from './optica.js?v=6';
import { bordes, tapado } from './cobertura.js?v=6';
import { grabacionVacia } from './grabacion.js?v=6';

export const nid = p => p + Math.random().toString(36).slice(2, 9);
export const COLORES = ['#0B5FFF', '#FF7A1A', '#18A957', '#7A4FE0', '#E5383B', '#19C6C1', '#F58FB6', '#8A5A3C', '#F7C600', '#3B4148'];
export const TIPOS_OBST = { estanteria: { n: 'Estantería', w: 2.7, l: 1.1, alto: 4.5 }, contenedor: { n: 'Contenedor', w: 6.06, l: 2.44, alto: 2.59 }, caja: { n: 'Pallets o cajas', w: 1.2, l: 1.0, alto: 1.5 },
  columna: { n: 'Columna', w: 0.4, l: 0.4, alto: 6 }, mueble: { n: 'Mueble o mostrador', w: 1.8, l: 0.6, alto: 1.1 }, otro: { n: 'Otro', w: 2, l: 2, alto: 2 },
  techo: { n: 'Techo', w: 12, l: 10, alto: 6, nota: 'No tapa la vista (está arriba): da la sombra y la luz de adentro en la vista 3D.' } };
export const PERSONAS = [{ id: 'of-h7', n: 'Hombre · remera', archivo: 'of-h7.glb', alto: 1.83 }, { id: 'of-m5', n: 'Mujer · ropa de calle', archivo: 'of-m5.glb', alto: 1.66 }, { id: 'tec-h', n: 'Técnico · mameluco', archivo: 'tec-h.glb', alto: 1.73 }];
export const VEHICULOS = [{ id: 'eq7', n: 'Auto (SUV mediana)', archivo: 'eq7.glb', largo: 4.66, ancho: 1.91 }, { id: 'suv', n: 'Camioneta', archivo: 'suv.glb', largo: 4.65, ancho: 1.98 }];
export const PISOS = { hormigon: 'Hormigón', asfalto: 'Asfalto', pasto: 'Pasto', ceramica: 'Cerámica' };

// patente uruguaya del Mercosur inventada: tres letras y cuatro números
export function patente() { const L = 'ABCDEFGHJKLMNPRSTUVWXYZ', r = n => Math.floor(Math.random() * n);
  return 'S' + L[r(L.length)] + L[r(L.length)] + ' ' + String(1000 + r(9000)); }

export function camaraNueva(P, x, y, base) {
  const n = P.sig.cam++, c = Object.assign({ id: nid('c'), nombre: 'CAM ' + n, x, y, alto: 3, rumbo: 0, incl: 22, modelo: 'dahua-hfw2441s-s', f: 2.8, gen: null, color: COLORES[(n - 1) % COLORES.length] },
    base ? { alto: base.alto, incl: base.incl, modelo: base.modelo, f: base.f, gen: base.gen ? { ...base.gen } : null } : {});
  return c;
}
export function proyectoVacio(nombre = 'Proyecto sin nombre', ancho = 40, alto = 25) {
  const t = Date.now();
  return { formato: 'ondicam', v: 1, id: nid('p'), nombre, creado: t, actualizado: t,
    plano: { ancho, alto, fondo: null, lugar: 'exterior', piso: 'hormigon', grilla: true },
    analisis: 1.6, momento: 'dia', camaras: [], paredes: [], obstaculos: [], personas: [], vehiculos: [], zonas: [], rack: null, grab: grabacionVacia(), bom: { extra: [], ocultos: [] },
    cliente: '', autor: '', sig: { cam: 1, per: 1, veh: 1, zona: 1 } };
}
// lo que se sumó después (zonas, rack, grabación, cliente) a un proyecto viejo, sin tocar lo que ya tenía
export function normalizar(P) {
  if (Array.isArray(P.mios)) for (const M of P.mios) sumarPropio(M, false);   // los modelos propios que trae el proyecto (de otra compu)
  const V = proyectoVacio(); for (const k of ['camaras', 'paredes', 'obstaculos', 'personas', 'vehiculos', 'zonas']) if (!Array.isArray(P[k])) P[k] = [];
  P.plano = Object.assign(V.plano, P.plano || {}); P.sig = Object.assign(V.sig, P.sig || {}); if (typeof P.analisis !== 'number') P.analisis = 1.6;
  P.grab = Object.assign(grabacionVacia(), P.grab || {}); P.grab.consumos = Object.assign({}, P.grab.consumos); P.grab.bitrates = Object.assign({}, P.grab.bitrates);
  if (P.rack && !(isFinite(P.rack.x) && isFinite(P.rack.y))) P.rack = null; if (P.rack) P.rack.id = 'rack'; if (P.rack === undefined) P.rack = null;
  if (typeof P.cliente !== 'string') P.cliente = ''; if (typeof P.autor !== 'string') P.autor = '';
  if (!P.bom || typeof P.bom !== 'object') P.bom = {}; if (!Array.isArray(P.bom.extra)) P.bom.extra = []; if (!Array.isArray(P.bom.ocultos)) P.bom.ocultos = [];
  for (const z of P.zonas) { if (!(z.nivel >= 0 && z.nivel <= 3)) z.nivel = 0; if (!(z.alto >= 0)) z.alto = P.analisis; if (!z.rot) z.rot = 0; }
  for (const c of P.camaras) { if (!c.gen && !modelo(c.modelo)) { c.modelo = CATALOGO[0].id; c.f = CATALOGO[0].lentes[0].f; } }
  return P;
}
export const NIVELES_ZONA = ['Identificar', 'Reconocer', 'Observar', 'Detectar'];

/* El ejemplo con el que abre la primera vez: un depósito con su playa de estacionamiento (datos inventados). */
export function proyectoEjemplo() {
  const P = proyectoVacio('Depósito de ejemplo', 48, 32); P.plano.piso = 'asfalto';
  const W = (a, b, alto = 6, grosor = 0.25) => P.paredes.push({ id: nid('w'), a, b, alto, grosor });
  // galpón de 30 × 18 m con un portón de 5 m y una puerta de oficina
  W([4, 3], [34, 3]); W([34, 3], [34, 21]); W([34, 21], [22, 21]); W([17, 21], [4, 21]); W([4, 21], [4, 3]);
  W([4, 15], [9, 15], 3, 0.15); W([11, 15], [12, 15], 3, 0.15); W([12, 15], [12, 21], 3, 0.15);   // oficina con su puerta
  // muro perimetral bajo (1,2 m) a la calle
  W([1, 30.5], [30, 30.5], 1.2, 0.2); W([36, 30.5], [47, 30.5], 1.2, 0.2);
  const O = (tipo, x, y, w, l, alto, rot = 0) => P.obstaculos.push({ id: nid('o'), tipo, x, y, w, l, alto, rot, nombre: TIPOS_OBST[tipo].n });
  for (let i = 0; i < 4; i++) O('estanteria', 22, 6.2 + i * 3.4, 16, 1.1, 5);
  O('caja', 30, 16, 2.4, 2, 1.6); O('contenedor', 42, 9, 6.06, 2.44, 2.59, 90);
  O('columna', 34, 26, 0.4, 0.4, 7); O('techo', 19, 12, 30.3, 18.3, 6);
  const C = (o) => { const c = camaraNueva(P, o.x, o.y); Object.assign(c, o); P.camaras.push(c); return c; };
  C({ nombre: 'CAM 1 · Portón', x: 18.5, y: 21.3, alto: 3.2, rumbo: 90, incl: 24, modelo: 'hik-2043g2-i', f: 4 });
  C({ nombre: 'CAM 2 · Estacionamiento', x: 35.5, y: 21.6, alto: 4.5, rumbo: 160, incl: 17, modelo: 'dahua-hfw2441s-s', f: 2.8 });
  C({ nombre: 'CAM 3 · Pasillo', x: 4.4, y: 3.4, alto: 4.2, rumbo: 45, incl: 15, modelo: 'hik-2386g2-iu', f: 4 });   // en la esquina, a lo largo de la diagonal: las paredes de al lado quedan afuera
  C({ nombre: 'CAM 4 · Entrada de vehículos', x: 46.5, y: 22, alto: 3.5, rumbo: 146, incl: 22, modelo: 'hik-2643g2-izs', f: 6 });   // la patente de la camioneta, bien adentro de la imagen
  C({ nombre: 'CAM 5 · Oficina', x: 4.5, y: 20.6, alto: 2.7, rumbo: -38, incl: 25, modelo: 'unv-3614sb-adf-km-i0', f: 2.8 });
  P.sig.cam = 6;
  const Pe = (x, y, rumbo, modelo, pose) => P.personas.push({ id: nid('h'), nombre: 'Persona ' + P.sig.per++, x, y, rumbo, modelo, pose });
  Pe(19.2, 26.5, -88, 'of-m5', 'camina'); Pe(12.5, 11.3, 200, 'tec-h', 'parado'); Pe(31.5, 25.5, -44, 'of-h7', 'parado');
  const V = (x, y, rumbo, modelo, color) => P.vehiculos.push({ id: nid('v'), nombre: 'Vehículo ' + P.sig.veh++, x, y, rumbo, modelo, patente: patente(), color });
  V(26, 26.3, -90, 'eq7', '#c8ccd2'); V(40.5, 27.2, -64, 'suv', '#2b3440');
  P.vehiculos[0].patente = 'SBT 4827'; P.vehiculos[1].patente = 'SCA 3051';
  // lo que pide el cliente (inventado): ver las caras en el portón, leer las patentes de la entrada y reconocer quién entra a la oficina
  const Z = (nombre, x, y, w, l, nivel, alto, rot = 0) => P.zonas.push({ id: nid('z'), nombre, x, y, w, l, rot, nivel, alto });
  Z('Portón', 19.5, 23.2, 5, 2.2, 0, 1.6); Z('Entrada de vehículos', 40.5, 27.5, 4, 3, 0, 0.5); Z('Puerta de la oficina', 10, 16.2, 2, 1.6, 1, 1.6);
  P.sig.zona = 4; P.rack = { id: 'rack', x: 5, y: 16 };
  return P;
}

/* ---------- la lente de una cámara (con memoria: armarla cuesta) ---------- */
const MEMO = new Map();
export function datosCam(c) {
  if (c.gen) { const g = Object.assign({}, GENERICA, c.gen), D = datosGenerica(g); return { M: Object.assign({ marca: 'gen', modelo: 'Genérica', nombre: 'Cámara genérica', forma: 'bala', lentes: [{ f: g.f }] }, g), D, ir: g.ir, luz: g.luz }; }
  const M = modelo(c.modelo) || CATALOGO[0], D = datosLente(M, c.f);
  return { M, D, ir: M.ir, luz: M.luz };
}
export function lenteDe(c) {
  const { M, D } = datosCam(c), k = JSON.stringify([c.modelo, c.f, c.gen]);
  let L = MEMO.get(k); if (!L) { L = lente({ W: M.W, H: M.H, fc: D.fc, h: D.h, v: D.v, d: D.d, rect: D.rect }); MEMO.set(k, L); if (MEMO.size > 300) MEMO.delete(MEMO.keys().next().value); }
  return L;
}

/* ---------- lo que mira una cámara ---------- */
// el punto que mira la vista 3D, [x, y, altura]: la cara (o el medio del cuerpo) de una persona; de un vehículo, la patente
// que da a la cámara (la de adelante o la de atrás, en los paragolpes) o el medio del vehículo. frente: false si ninguna patente la mira
export function puntoObjetivo(P, id, cam, cuerpo) {
  const h = P.personas.find(o => o.id === id);
  if (h) { const alto = (PERSONAS.find(q => q.id === h.modelo) || PERSONAS[0]).alto; return { p: [h.x, h.y, cuerpo ? alto / 2 : alto - 0.08], frente: true }; }
  const v = P.vehiculos.find(o => o.id === id); if (!v) return null;
  if (cuerpo) return { p: [v.x, v.y, 0.85], frente: true };
  const M = VEHICULOS.find(q => q.id === v.modelo) || VEHICULOS[0], a = (v.rumbo || 0) * RAD, ux = Math.cos(a), uy = Math.sin(a); let mejor = null;
  for (const s of [1, -1]) { const q = [v.x + s * ux * M.largo / 2, v.y + s * uy * M.largo / 2, 0.5], d = [cam.x - q[0], cam.y - q[1], cam.alto - q[2]], n = Math.hypot(d[0], d[1], d[2]) || 1;
    if ((d[0] * s * ux + d[1] * s * uy) / n > 0.08 && (!mejor || n < mejor.n)) mejor = { p: q, n }; }
  return mejor ? { p: mejor.p, frente: true } : { p: [v.x + ux * M.largo / 2, v.y + uy * M.largo / 2, 0.5], frente: false };
}
// ¿se ve desde la cámara? entra en su imagen, no lo tapa una pared ni un obstáculo y, si es una patente, la mira de frente
export function seVe(P, cam, id, cuerpo, B = bordes(P.paredes, P.obstaculos)) {
  const t = puntoObjetivo(P, id, cam, cuerpo); if (!t || !t.frente) return false;
  return !!pixel(lenteDe(cam), pose(cam), [t.p[0], t.p[2], t.p[1]]) && !tapado(B, [cam.x, cam.y, cam.alto], t.p);
}

// lo que conviene mirar desde una cámara (para el informe): lo más cercano que se ve; si nada se ve, lo más cercano
export function mejorObjetivo(P, cam, B = bordes(P.paredes, P.obstaculos)) {
  const d = o => Math.hypot(o.x - cam.x, o.y - cam.y), L = [...P.personas, ...P.vehiculos].map(o => ({ id: o.id, d: d(o), ve: seVe(P, cam, o.id, false, B) }));
  L.sort((a, b) => (b.ve - a.ve) || (a.d - b.d)); return L.length ? L[0].id : null;
}

/* ---------- deshacer y rehacer ---------- */
export function historial(obtener, poner) {
  const pila = [], adelante = []; let abierto = null;
  return {
    // antes de cambiar algo: se guarda cómo estaba. Varios cambios seguidos (un arrastre) son uno solo.
    marcar() { if (abierto != null) return; pila.push(JSON.stringify(obtener())); if (pila.length > 150) pila.shift(); adelante.length = 0; },
    abrir() { if (abierto == null) { abierto = JSON.stringify(obtener()); } },
    cerrar() { if (abierto == null) return; const ahora = JSON.stringify(obtener()); if (ahora !== abierto) { pila.push(abierto); if (pila.length > 150) pila.shift(); adelante.length = 0; } abierto = null; },
    deshacer() { if (!pila.length) return false; adelante.push(JSON.stringify(obtener())); poner(JSON.parse(pila.pop())); return true; },
    rehacer() { if (!adelante.length) return false; pila.push(JSON.stringify(obtener())); poner(JSON.parse(adelante.pop())); return true; },
    limpiar() { pila.length = 0; adelante.length = 0; abierto = null; },
    get puedeDeshacer() { return pila.length > 0; }, get puedeRehacer() { return adelante.length > 0; }
  };
}

/* ---------- proyectos guardados en el navegador (IndexedDB) ---------- */
const DB = 'ondi-camaras', ST = 'proyectos';
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((ok, no) => { let r; try { r = indexedDB.open(DB, 1); } catch (e) { no(e); return; }
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains(ST)) d.createObjectStore(ST, { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  dbp.catch(() => { dbp = null; });
  return dbp;
}
const tx = async (modo, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(ST, modo), s = t.objectStore(ST); let res; Promise.resolve(f(s)).then(v => { res = v; }); t.oncomplete = () => ok(res); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); };
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export const guardar = (P, imagen, mini) => tx('readwrite', s => req(s.put({ id: P.id, nombre: P.nombre, actualizado: P.actualizado, datos: P, imagen: imagen || null, mini: mini || null })));
export const leer = id => tx('readonly', s => req(s.get(id)));
export const borrar = id => tx('readwrite', s => req(s.delete(id)));
export const lista = () => tx('readonly', s => req(s.getAll())).then(a => a.map(x => ({ id: x.id, nombre: x.nombre, actualizado: x.actualizado, mini: x.mini, cams: (x.datos.camaras || []).length })).sort((a, b) => b.actualizado - a.actualizado));

// los modelos propios que usa el proyecto viajan con él (así se abre igual en otra compu o en Ondi)
export function conModelos(P) { const usados = new Set(P.camaras.filter(c => !c.gen).map(c => c.modelo)); P.mios = PROPIOS.filter(M => usados.has(M.id)).map(M => ({ ...M })); if (!P.mios.length) delete P.mios; return P; }

/* ---------- el mosaico (la pantalla del grabador): cuántas columnas y todas las fotos en una imagen ---------- */
export const columnasMosaico = n => n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : 5;
// el mosaico en una sola imagen, como la pantalla de un grabador (fondo negro, separaciones finas)
export function imagenMosaico(fotos, ancho = 1920) {
  const L = fotos.filter(Boolean), col = columnasMosaico(L.length), w = Math.floor((ancho - (col + 1) * 4) / col), h = Math.round(w * 9 / 16), fil = Math.ceil(L.length / col);
  const cv = document.createElement('canvas'); cv.width = ancho; cv.height = fil * h + (fil + 1) * 4; const g = cv.getContext('2d'); g.fillStyle = '#050607'; g.fillRect(0, 0, cv.width, cv.height);
  L.forEach((r, i) => { const x = 4 + (i % col) * (w + 4), y = 4 + Math.floor(i / col) * (h + 4), s = Math.min(w / r.imagen.width, h / r.imagen.height), iw = r.imagen.width * s, ih = r.imagen.height * s; g.drawImage(r.imagen, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); });
  return cv;
}


/* ---------- el archivo .ondicam (JSON) ---------- */
export function exportar(P, imagen) { conModelos(P); return JSON.stringify({ formato: 'ondicam', v: 1, programa: 'Ondi Cámaras', exportado: new Date().toISOString(), proyecto: P, imagen: imagen || null }); }
export function importar(texto) {
  let o; try { o = typeof texto === 'string' ? JSON.parse(texto) : JSON.parse(JSON.stringify(texto)); } catch (e) { throw new Error('El archivo no es un proyecto de Ondi Cámaras (no se pudo leer).'); }
  const P = o && (o.proyecto || o);
  if (!P || P.formato !== 'ondicam' || !P.plano || !Array.isArray(P.camaras)) throw new Error('El archivo no es un proyecto de Ondi Cámaras.');
  if ((P.v || 1) > 1) throw new Error('El proyecto es de una versión más nueva de Ondi Cámaras: actualizá la herramienta.');
  normalizar(P); delete P.ondi;
  return { P, imagen: o.imagen || null };
}

export const nombreArchivo = s => (String(s || 'proyecto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'proyecto');
export const grados = a => ((a % 360) + 540) % 360 - 180;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export { RAD };
