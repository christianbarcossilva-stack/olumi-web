// Motor común · piezas. Cada cosa de la maqueta es una pieza en datos: { id, t: tipo, x, z, r (giro), pts (líneas y áreas), ...opciones }.
// Cada tipo dice cómo se llama, en qué grupo del catálogo va, qué se puede editar (campos) y cómo se dibuja (armar).
// Sumar un tipo nuevo = sumar una entrada a TIPOS. Nada de la escena queda fijo en el código.
import { THREE } from './nucleo.js?v=60349feb';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { chapa as chapaReal, METROS_CHAPA as MCH, sombraDeApoyo } from './materiales.js?v=60349feb';
import { suelo as texSuelo, METROS, chapa, frente, matTex, macroDe, pintarMueble, matMueble, cablesDe, PALETAS_NOM, MADERAS, TAPIZADOS, ESTRUCTURAS, tieneParte } from './texturas.js?v=60349feb';
import { matsCuerpo, marco as marcoCont, tanque as tanqueGeo, navieraDe, navieraAlAzar, H_CONT } from './contenedor.js?v=60349feb';
import { gabineteDoc, rackDoc } from './interior.js?v=60349feb';
import { ABERTURAS_OBRA, dibujarAbertura } from './aberturas.js?v=60349feb';
import { tiposDetalle } from './detalles.js?v=60349feb';
import * as VEH from './vehiculos.js?v=60349feb';
import { plantar, pasto, cesped } from './vegetacion.js?v=60349feb';
import * as TE from './techos.js?v=60349feb';
import { MATERIALES, muestra as muestraObra } from './obra.js?v=60349feb';
import * as M3 from './muebles3d.js?v=60349feb';

// ---------- muebles: Furniture Kit de Kenney (CC0) en muebles.json, el mismo de la oficina de Olumi ----------
// { v, pal: [[r,g,b]…], m: { clave: { n, b: [ancho, alto, fondo], p: Int16 mm base64, q: Int8 normales base64, k: Uint8 índice de color base64 } } }
const MUEB = { data: null, prom: null, geo: new Map(), mat: null };
// de noche los muebles van un poco más oscuros: son casi blancos y con la luz de la sala encendida quedaban quemados y con resplandor
// (con los materiales de verdad del 16/12 ya no son casi blancos: de noche bajan menos)
const JUGUETE = /[?&]muebles=juguete\b/.test(location.search);   // ?muebles=juguete: los colores de antes (para comparar). Las webs también usan los nuevos (Christian, 16/12 14:19)
const NOCHE_MUEBLE = JUGUETE ? 0.72 : 0.86, LUZ_PISO = 1.95, tonoMueble = () => { const m = JUGUETE ? MUEB.mat : MUEB.real; if (m) { m.color.setScalar(oscuro() ? NOCHE_MUEBLE : 1); if (m.userData.noche) m.userData.noche.value = oscuro() ? 1 : 0; } };
const MUEB_URL = new URL('../3d/muebles.json', import.meta.url).href;
export // cada mueble con su sección del catálogo (Oficina, Cocina, Baño, Living y descanso)
const MUEBLES = [['desk', 'Escritorio', 'Oficina'], ['deskCorner', 'Escritorio en L', 'Oficina'], ['chairDesk', 'Silla de escritorio', 'Oficina'], ['computerScreen', 'Monitor', 'Oficina'], ['laptop', 'Notebook', 'Oficina'], ['table', 'Mesa', 'Cocina'], ['tableCross', 'Mesa de reunión', 'Oficina'], ['tableRound', 'Mesa redonda', 'Cocina'], ['chair', 'Silla', 'Cocina'], ['chairModernCushion', 'Silla moderna', 'Living y descanso'], ['loungeSofa', 'Sofá', 'Living y descanso'], ['loungeChair', 'Sillón', 'Living y descanso'], ['tableCoffee', 'Mesa ratona', 'Living y descanso'], ['bookcaseOpen', 'Estantería', 'Oficina'], ['bookcaseClosedWide', 'Archivo ancho', 'Oficina'], ['sideTableDrawers', 'Cajonera', 'Oficina'], ['pottedPlant', 'Planta grande', 'Living y descanso'], ['televisionModern', 'Televisor', 'Living y descanso'], ['kitchenCabinet', 'Bajo mesada', 'Cocina'], ['kitchenSink', 'Pileta de cocina', 'Cocina'], ['kitchenFridge', 'Heladera', 'Cocina'], ['kitchenCoffeeMachine', 'Cafetera', 'Cocina'], ['kitchenBar', 'Barra', 'Cocina'], ['stoolBar', 'Banqueta alta', 'Cocina'], ['toiletSquare', 'Inodoro', 'Baño'], ['bathroomSinkSquare', 'Lavatorio', 'Baño'], ['trashcan', 'Papelera', 'Oficina'], ['cardboardBoxClosed', 'Caja de cartón', 'Living y descanso'], ['rugRectangle', 'Alfombra', 'Living y descanso'], ['lampSquareFloor', 'Lámpara de pie', 'Living y descanso']];
const viejo = p => JUGUETE || !M3.nuevoDe(p.modelo), MUEBLES_TODOS = [...M3.MODELOS.map(q => [q.id, q.n]), ...MUEBLES];   // ¿se dibuja con el kit viejo?
function mueblesCargar() { if (!MUEB.prom) MUEB.prom = fetch(MUEB_URL).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => { MUEB.data = j.m;
    const pal = j.pal.map(c => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace)); MUEB.pal = pal; MUEB.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, envMapIntensity: 0.5 }); MUEB.real = matMueble(); return j; });
  return MUEB.prom; }
const b64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
// cada mueble con su paleta (oficina, casa o depósito) y lo que se eligió en su ficha: madera, tapizado y estructura (16/12)
const SECCION = new Map(MUEBLES.map(q => [q[0], q[2]]));
export const paletaDe = p => p.paleta || (SECCION.get(p.modelo) && SECCION.get(p.modelo) !== 'Oficina' ? 'casa' : 'oficina');
const terminacion = p => ({ paleta: paletaDe(p), madera: p.madera || '', tapizado: p.tapizado || '', estructura: p.estructura || '' });
function muebleGeo(k, o) { if (JUGUETE || !o) return muebleGeo0(k); const key = k + '|' + o.paleta + '|' + o.madera + '|' + o.tapizado + '|' + o.estructura; if (MUEB.geo.has(key)) return MUEB.geo.get(key);
  const pr = muebleGeo0(k).then(g0 => { if (!g0) return null; const m = MUEB.data[k], K = b64(m.k, Uint8Array), { col, ac, uv } = pintarMueble(k, g0.attributes.position.array, K, m.b, o), g = new THREE.BufferGeometry();
    const cab = cablesDe(k, m.b), junta = (a, b, n) => { if (!cab) return a; const r = new Float32Array(a.length + b); r.set(a); return r; };   // (16/12) cables: se suman al final, negros y mates
    const pos = junta(g0.attributes.position.array, cab ? cab[0].length : 0), nor = junta(g0.attributes.normal.array, cab ? cab[1].length : 0), C2 = junta(col, cab ? cab[0].length : 0), A2 = junta(ac, cab ? cab[0].length / 3 * 4 : 0), U2 = junta(uv, cab ? cab[0].length / 3 * 2 : 0);
    if (cab) { const n0 = g0.attributes.position.count, nc = cab[0].length / 3; pos.set(cab[0], n0 * 3); nor.set(cab[1], n0 * 3); for (let i = n0; i < n0 + nc; i++) { C2[i * 3] = C2[i * 3 + 1] = C2[i * 3 + 2] = 0.012; A2[i * 4 + 1] = 0.7; } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(C2, 3)); g.setAttribute('acab', new THREE.BufferAttribute(A2, 4)); g.setAttribute('uvp', new THREE.BufferAttribute(U2, 2)); g.computeBoundingSphere(); g.userData.real = true; return g; });
  MUEB.geo.set(key, pr); return pr; }
function muebleGeo0(k) { if (MUEB.geo.has(k)) return MUEB.geo.get(k);
  const pr = mueblesCargar().then(() => { const m = MUEB.data[k]; if (!m) return null; const P = b64(m.p, Int16Array), Q = b64(m.q, Int8Array), K = b64(m.k, Uint8Array), n = K.length;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = P[i * 3] / 1000; pos[i * 3 + 1] = P[i * 3 + 1] / 1000; pos[i * 3 + 2] = P[i * 3 + 2] / 1000; nor[i * 3] = Q[i * 3] / 127; nor[i * 3 + 1] = Q[i * 3 + 1] / 127; nor[i * 3 + 2] = Q[i * 3 + 2] / 127; const c = MUEB.pal[K[i]] || MUEB.pal[0]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeBoundingSphere(); return g; });
  MUEB.geo.set(k, pr); return pr; }
// ---------- materiales y formas compartidas ----------
const MATS = new Map();
export function mat(c, o = {}) { const k = c + JSON.stringify(o); let m = MATS.get(k); if (!m) { m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o)); MATS.set(k, m); } return m; }
const VERDES = ['#5f8f4e', '#6f9a5c', '#7aa363', '#587f48', '#86a96a', '#4f7a43'], BOLA2 = new THREE.IcosahedronGeometry(0.5, 1);
const CAJA = new THREE.BoxGeometry(1, 1, 1), CIL = new THREE.CylinderGeometry(0.5, 0.5, 1, 10), BOLA = new THREE.IcosahedronGeometry(0.5, 1), CONO = new THREE.ConeGeometry(0.5, 1, 9), CILX = new THREE.CylinderGeometry(0.5, 0.5, 1, 14).rotateX(Math.PI / 2);
// contenedor: caja con chapa acanalada a los costados, puertas en los frentes y techo; el color lo pone cada uno (instancia)
const CONT = new THREE.BoxGeometry(1, 1, 1);
const MCONT = new Map();
function matsCont(costillas, reefer) { const k = costillas + '|' + reefer + '|' + oscuro(); if (MCONT.has(k)) return MCONT.get(k); const os = oscuro() ? '#a6b1bd' : '#ffffff';
  const lado = chapa(costillas), fr = frente(reefer), techo = chapa(Math.round(costillas / 2), 'techo');
  const M = (t, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ map: t, bumpMap: t, bumpScale: 2.2, color: os, roughness: 0.52, metalness: 0.32 }, o));
  const ms = [M(fr), M(fr), M(techo, { roughness: 0.75 }), new THREE.MeshStandardMaterial({ color: '#2a2c2e', roughness: 1 }), M(lado), M(lado)]; MCONT.set(k, ms); return ms; }
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
function caja(g, x0, y0, z0, x1, y1, z1, m, s = true) { const k = new THREE.Mesh(CAJA, m); k.scale.set(Math.max(0.01, x1 - x0), Math.max(0.01, y1 - y0), Math.max(0.01, z1 - z0)); k.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(sombra(k, s)); return k; }
function cil(g, x, y0, z, r, h, m, geo = CIL) { const k = new THREE.Mesh(geo, m); k.scale.set(r * 2, h, r * 2); k.position.set(x, y0 + h / 2, z); g.add(sombra(k)); return k; }
// muchas piezas iguales en un solo dibujo: items = [x, y, z, giro, sx, sy, sz, color]
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function lote(g, geo, m, items, s = true) { if (!items.length) return null; const im = new THREE.InstancedMesh(geo, m, items.length);
  items.forEach((t, i) => { _e.set(0, t[3] || 0, 0); _q.setFromEuler(_e); _m.compose(_v.set(t[0], t[1], t[2]), _q, _s.set(t[4] ?? 1, t[5] ?? 1, t[6] ?? 1)); im.setMatrixAt(i, _m); if (t[7] != null) im.setColorAt(i, _c.set(t[7])); });
  im.castShadow = s; im.receiveShadow = true; im.computeBoundingSphere(); im.computeBoundingBox && im.computeBoundingBox(); g.add(im); return im; }
// caja con la textura repetida en metros (paso = metros por cuadro), para chapa de galpones
function cajaT(g, x0, y0, z0, x1, y1, z1, m, paso = 1, s = true) { const sx = Math.max(0.01, x1 - x0), sy = Math.max(0.01, y1 - y0), sz = Math.max(0.01, z1 - z0), geo = new THREE.BoxGeometry(sx, sy, sz), uv = geo.attributes.uv;
  // caras en orden: +x, -x, +y, -y, +z, -z (4 vértices cada una): u y v a lo ancho y alto de cada cara
  const dim = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]]; for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const j = f * 4 + i; uv.setXY(j, uv.getX(j) * dim[f][0] / paso, uv.getY(j) * dim[f][1] / paso); }
  const k = new THREE.Mesh(geo, m); k.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(sombra(k, s)); return k; }
// sombra de contacto: una mancha oscura y suave debajo de cada pila, más marcada donde se juntan (la luz no entra entre contenedores)
let TEX_PIE = null;
function sombraPie(pos, sx, sz) { if (!TEX_PIE) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.shadowColor = '#000'; x.shadowBlur = 14; x.shadowOffsetX = 400; x.fillStyle = '#000'; x.fillRect(24 - 400, 24, 80, 80); TEX_PIE = new THREE.CanvasTexture(c); }
  const m = new THREE.MeshBasicMaterial({ color: 0x000000, map: TEX_PIE, transparent: true, opacity: oscuro() ? 0.3 : 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -8, fog: true });
  const k = new THREE.InstancedMesh(PIE_GEO, m, pos.length), M4 = new THREE.Matrix4(); pos.forEach(([x, z], i) => k.setMatrixAt(i, M4.makeScale(sx, 1, sz).setPosition(x, 0.07, z))); k.renderOrder = 1; k.userData.noPick = true; k.raycast = () => {}; return k; }
const PIE_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
// material de suelo con textura (pedregullo, tierra, hormigón, asfalto, pasto, monte); uv en metros
const TINTE = { pasto2: '#d3dccb', calzada: '#fff3e2', tosca: '#f2eadc' }, SUELO_TEX = { tierra: 'tierra', ripio: 'pedregullo', tosca: 'pedregullo', hormigon: 'hormigon', calzada: 'hormigon', asfalto: 'asfalto', pasto: 'pasto', pasto2: 'pasto', monte: 'monte' };
// asfalto y hormigón parejos: la textura trae manchas que, repetidas en una playa o una ruta larga, se ven como lunares. Se mezcla con su
// color promedio (el nivel más chico de la textura) y queda el grano fino sin el dibujo que se repite.
const CALMOS = new Map();
function calmo(base, k = 0.4) { const key = base.uuid + '|' + k; let m = CALMOS.get(key); if (m) return m; m = base.clone();
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n{ vec4 fino = texture2D( map, vMapUv ); vec4 prom = texture2D( map, vMapUv, 12.0 ); fino.rgb = mix( prom.rgb, fino.rgb, ' + k.toFixed(2) + ' ); diffuseColor *= fino; }\n#endif'); };
  m.customProgramCacheKey = () => 'calmo' + k; CALMOS.set(key, m); return m; }
// adoquines intertrabados grises (playa de andenes, patios): filas corridas media pieza, juntas oscuras y piezas de tono apenas distinto
let TEX_ADOQ = null; const ADOQ_M = 2.4;
function texAdoquin() { if (TEX_ADOQ) return TEX_ADOQ; const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), px = N / ADOQ_M, L = 0.225 * px, A = 0.1125 * px, R = azar(77);
  x.fillStyle = '#4d5052'; x.fillRect(0, 0, N, N); const filas = Math.round(N / A), cols = Math.round(N / L);
  for (let j = 0; j < filas; j++) for (let i = -1; i <= cols; i++) { const x0 = i * L + (j % 2) * L / 2, y0 = j * A, v = 118 + (R() * 26 | 0), w = L - 2.2, h = A - 2.2, o = w * 0.18;
    x.fillStyle = `rgb(${v},${v + 2},${v + 3})`; x.beginPath(); x.moveTo(x0 + 1, y0 + 1); x.lineTo(x0 + 1 + o, y0 + 1); x.quadraticCurveTo(x0 + 1 + w / 4, y0 + 1 + h * 0.22, x0 + 1 + w / 2, y0 + 1); x.quadraticCurveTo(x0 + 1 + w * 0.75, y0 + 1 - h * 0.0, x0 + 1 + w - o, y0 + 1);
    x.lineTo(x0 + 1 + w, y0 + 1); x.lineTo(x0 + 1 + w, y0 + 1 + h); x.lineTo(x0 + 1 + w - o, y0 + 1 + h); x.quadraticCurveTo(x0 + 1 + w / 4 * 3, y0 + 1 + h * 0.78, x0 + 1 + w / 2, y0 + 1 + h); x.lineTo(x0 + 1, y0 + 1 + h); x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return TEX_ADOQ = t; }
// hormigón de calzada y de playas: losas de 5 × 5 m con su junta aserrada, cada losa con un gris apenas distinto, grano fino,
// manchas de agua y huellas de neumáticos suaves. Gris frío como el de las fotos (no beige).
let TEX_HORM = null; const HORM_M = 10;
function texHormigon() { if (TEX_HORM) return TEX_HORM; const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), R = azar(913), px = N / HORM_M, n = HORM_M / 5;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 186 + (R() * 14 | 0); x.fillStyle = `rgb(${v},${v},${v - 3})`; x.fillRect(i * 5 * px, j * 5 * px, 5 * px, 5 * px); }
  const im = x.getImageData(0, 0, N, N), d = im.data; for (let i = 0; i < d.length; i += 4) { const r = (R() - 0.5) * 16; d[i] += r; d[i + 1] += r; d[i + 2] += r; } x.putImageData(im, 0, 0);
  for (let i = 0; i < 26; i++) { const cx = R() * N, cy = R() * N, rr = 30 + R() * 160, g = x.createRadialGradient(cx, cy, 0, cx, cy, rr), o = R() < 0.5; g.addColorStop(0, o ? 'rgba(90,90,86,.10)' : 'rgba(255,255,250,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
  x.strokeStyle = 'rgba(60,60,58,.07)'; for (let i = 0; i < 14; i++) { x.lineWidth = 6 + R() * 10; x.beginPath(); const y0 = R() * N; x.moveTo(-20, y0); x.bezierCurveTo(N * 0.3, y0 + (R() - 0.5) * 200, N * 0.7, y0 + (R() - 0.5) * 200, N + 20, y0 + (R() - 0.5) * 120); x.stroke(); }
  x.strokeStyle = 'rgba(70,70,68,.55)'; x.lineWidth = 2; for (let i = 0; i <= n; i++) { const p = i * 5 * px; x.beginPath(); x.moveTo(p, 0); x.lineTo(p, N); x.moveTo(0, p); x.lineTo(N, p); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return TEX_HORM = t; }
export function matSuelo(k, o = {}, escala = 1) { if (/^ob:/.test(k || '')) return acabado(k.slice(3), '', { piso: true }); if (k === 'calzada' || k === 'hormigon') return piso(matTex(texHormigon(), oscuro() ? '#56606b' : '#d4d6d8', [1 / (HORM_M * escala), 1 / (HORM_M * escala)], Object.assign({ roughness: 0.93 }, o))); if (k === 'adoquin') return piso(matTex(texAdoquin(), oscuro() ? '#5a6470' : '#ffffff', [1 / (ADOQ_M * escala), 1 / (ADOQ_M * escala)], Object.assign({ roughness: 0.95 }, o))); const t = SUELO_TEX[k]; if (!t) return null; const m = METROS[t] * escala, parejo = t === 'hormigon' || t === 'asfalto' || k === 'tosca';   // la tosca es pareja: sin manchones
  const b = matTex(texSuelo(t), oscuro() ? '#4b5866' : (TINTE[k] || '#ffffff'), [1 / m, 1 / m], Object.assign({ roughness: 0.97, macro: parejo ? 0 : macroDe(t) }, o)); return piso(parejo ? calmo(b, 0.3) : /pasto|monte/.test(t) ? sinRepetir(b) : b); }
// pasto y monte sin dibujo repetido (28/11): la textura se lee dos veces, a escala y giro distintos, y un ruido grande del mundo elige cuál se ve.
// De lejos ya no aparece la grilla de manchas cada 40 m. Vale también para el piso de fondo de la escena.
const SIN_REP = new Map();
function sinRepetir(base) { let m = SIN_REP.get(base.uuid); if (m) return m; m = base.clone(); const antes = base.onBeforeCompile, clave = base.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { if (antes) antes.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSrW;').replace('#include <project_vertex>', '#include <project_vertex>\nvSrW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSrW; uniform sampler2D tCes;\nfloat srH(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }\nfloat srN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(srH(i), srH(i + vec2(1.0, 0.0)), f.x), mix(srH(i + vec2(0.0, 1.0)), srH(i + vec2(1.0, 1.0)), f.x), f.y); }')
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n{ vec4 sA = texture2D( map, vMapUv, 3.0 ); vec4 sB = texture2D( map, mat2( 0.83, -0.56, 0.56, 0.83 ) * vMapUv * 1.37 + vec2( 0.37, 0.11 ), 3.0 ); float sk = smoothstep( 0.32, 0.68, srN( vSrW / 53.0 ) * 0.7 + srN( vSrW / 19.0 ) * 0.3 ); diffuseColor *= mix( sA, sB, sk );\n vec3 ce = mix( texture2D( tCes, vSrW / 2.5 ).rgb, texture2D( tCes, mat2( 0.6, 0.8, -0.8, 0.6 ) * vSrW / 3.4 ).rgb, smoothstep( 0.35, 0.65, srN( vSrW / 5.0 ) ) ); diffuseColor.rgb *= mix( vec3( 1.0 ), ce / max( vec3( 0.01 ), texture2D( tCes, vSrW / 2.5, 14.0 ).rgb ), 0.85 ); }\n#endif'); sh.uniforms.tCes = { value: cesped() }; };
  m.customProgramCacheKey = () => clave + '|sinrep2'; SIN_REP.set(base.uuid, m); return m; }
// agua de fondo (el río o el mar alrededor de un puerto): marrón del Río de la Plata o azul, con ondas chicas en relieve que se repiten cada 18 m
const MAGUA = new Map();
export function matAgua(k = 'rio') { const os = oscuro(), key = k + os; if (MAGUA.has(key)) return MAGUA.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = azar(77); x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) { const px = R() * 256, py = R() * 256, w = 8 + R() * 26, cl = R() < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)', lw = 1 + R() * 1.6, h = 2 + R() * 2;
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { x.strokeStyle = cl; x.lineWidth = lw; x.beginPath(); x.moveTo(px + dx, py + dy); x.quadraticCurveTo(px + dx + w / 2, py + dy - h, px + dx + w, py + dy); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 18, 1 / 18); t.anisotropy = 4;
  const col = k === 'mar' ? (os ? '#14262f' : '#4f7f93') : (os ? '#221d17' : '#8a7860');
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.08, bumpMap: t, bumpScale: 0.35 }); MAGUA.set(key, m); return m; }
// con lluvia los pisos brillan: cada material de piso recuerda su aspereza de seco
export const AMB = { mojado: false };
function piso(m) { if (m.userData.r0 == null) m.userData.r0 = m.roughness; m.userData.suelo = true; m.roughness = AMB.mojado ? Math.min(m.userData.r0, 0.4) : m.userData.r0; return m; }
// un piso grande no puede ser dos triángulos de un kilómetro: de lejos la placa calcula mal su profundidad y se mezcla con el piso de al lado
// (el pasto del predio con la losa de los andenes). Toda arista más larga que L se corta al medio; como se decide por arista, los dos
// triángulos que la comparten la cortan en el mismo punto y no quedan rendijas.
function partir(geo, L) { const U = geo.attributes.uv; if (!geo.index || !U) return geo; geo.computeBoundingBox(); const bb = geo.boundingBox; if (bb.max.x - bb.min.x <= L && bb.max.y - bb.min.y <= L) return geo;
  const pos = Array.from(geo.attributes.position.array), uv = Array.from(U.array), L2 = L * L; let ix = Array.from(geo.index.array);
  for (let vuelta = 0; vuelta < 8; vuelta++) { const medio = new Map(), sal = []; let hubo = false;
    const mid = (a, b) => { const dx = pos[a * 3] - pos[b * 3], dy = pos[a * 3 + 1] - pos[b * 3 + 1]; if (dx * dx + dy * dy <= L2) return -1; const k = a < b ? a * 1e7 + b : b * 1e7 + a; let i = medio.get(k);
      if (i === undefined) { i = pos.length / 3; pos.push((pos[a * 3] + pos[b * 3]) / 2, (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2, 0); uv.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2); medio.set(k, i); } return i; };
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a), n = (ab >= 0) + (bc >= 0) + (ca >= 0); if (!n) { sal.push(a, b, c); continue; } hubo = true;
      if (n === 3) sal.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else if (n === 1) { if (ab >= 0) sal.push(a, ab, c, ab, b, c); else if (bc >= 0) sal.push(a, b, bc, a, bc, c); else sal.push(a, b, ca, ca, b, c); }
      else if (ab < 0) sal.push(a, b, bc, a, bc, ca, ca, bc, c); else if (bc < 0) sal.push(a, ab, ca, ab, b, c, ab, c, ca); else sal.push(a, ab, c, ab, bc, c, ab, b, bc); }
    ix = sal; if (!hubo) break; }
  const n = pos.length / 3, nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 2] = 1;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(ix); geo.clearGroups(); geo.addGroup(0, ix.length, 0); geo.boundingBox = null; geo.boundingSphere = null; return geo; }
// superficie plana con la forma de un polígono (x, z)
function area(g, pts, y, m, huecos) { if (pts.length < 3) return null; const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))); if (huecos) for (const h of huecos) if (h.length > 2) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], -p[1])))); const geo = partir(new THREE.ShapeGeometry(sh), 96).rotateX(-Math.PI / 2); geo.translate(0, y, 0);
  const k = new THREE.Mesh(geo, m); k.receiveShadow = true; g.add(k); return k; }
// cinta a lo largo de una línea (calles, canteros, guardarraíl visto de arriba)
function cinta(pts, ancho, y, cerrada) { const P = cerrada ? [...pts, pts[0]] : pts, v = [], ix = [], uv = []; let L = 0;
  for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], c = P[i]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let k = 1; if (i > 0 && i < P.length - 1) { const d1 = [c[0] - a[0], c[1] - a[1]], l1 = Math.hypot(...d1) || 1, d2 = [b[0] - c[0], b[1] - c[1]], l2 = Math.hypot(...d2) || 1; k = 1 / Math.max(0.35, Math.cos(Math.acos(Math.max(-1, Math.min(1, (d1[0] * d2[0] + d1[1] * d2[1]) / l1 / l2))) / 2)); }
    if (i) L += Math.hypot(c[0] - P[i - 1][0], c[1] - P[i - 1][1]); const h = ancho / 2 * k; v.push(c[0] - dz * h, y, c[1] + dx * h, c[0] + dz * h, y, c[1] - dx * h); uv.push(0, L, 1, L);
    if (i) { const j = i * 2; ix.push(j - 2, j, j - 1, j - 1, j, j + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
  const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return geo; }
// puntos cada `paso` metros sobre una línea
export function aLoLargo(pts, paso, cerrada) { const P = cerrada ? [...pts, pts[0]] : pts, out = []; let resto = 0;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = Math.atan2(b[0] - a[0], b[1] - a[1]); let s = resto;
    for (; s <= L; s += paso) out.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L, dir]); resto = s - L; }
  return out; }
const largoDe = pts => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
// azar repetible por pieza (la escena se ve igual cada vez que se abre)
export const azar = s => { let x = (Math.abs(s | 0) % 2147483646) + 1; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
const semilla = p => { let h = 2166136261; for (const ch of String(p.id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) + (p.semilla | 0) * 7919; };
const oscuro = () => document.documentElement.dataset.tema === 'oscuro';
// noche con aire de tecnología: el color de cada app en neón, luces que brillan y charcos de luz en el piso
const acento = () => ({ olumi: '#ffd23f', kliva: '#9d7cff' })[document.documentElement.dataset.app] || '#3fc6ea';
let _halo = null; const halo = () => { if (_halo) return _halo; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  _halo = new THREE.CanvasTexture(c); _halo.colorSpace = THREE.SRGBColorSpace; return _halo; };
const MHALO = new Map(); const matHalo = (c, op) => { const k = c + op; if (!MHALO.has(k)) MHALO.set(k, new THREE.SpriteMaterial({ map: halo(), color: c, opacity: op, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); return MHALO.get(k); };
function brillo(g, x, y, z, tam, c, op = 0.9) { const s = new THREE.Sprite(matHalo(c, op)); s.position.set(x, y, z); s.scale.set(tam, tam, 1); s.renderOrder = 3; g.add(s); return s; }
let _luzPiso = null; const luzPiso = () => { if (_luzPiso) return _luzPiso; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 10; i++) { const t = i / 10; gr.addColorStop(t, `rgba(255,255,255,${(Math.exp(-t * t * 3.2) * (1 - t)).toFixed(3)})`); } x.fillStyle = gr; x.fillRect(0, 0, 128, 128); _luzPiso = new THREE.CanvasTexture(c); _luzPiso.colorSpace = THREE.SRGBColorSpace; return _luzPiso; };
const MPOZO = new Map(); function pozo(g, x, z, r, c, op = 0.32) { const k = c + op; if (!MPOZO.has(k)) MPOZO.set(k, new THREE.MeshBasicMaterial({ map: luzPiso(), color: c, opacity: op * 0.55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -8 }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), MPOZO.get(k)); m.position.set(x, 0.12, z); m.renderOrder = 2; g.add(m); return m; }
const neon = (c, op = 1) => { const k = 'neon' + c + op; return MHALO.get(k) || MHALO.set(k, new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, toneMapped: false, blending: op < 1 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: op >= 1, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -10 })).get(k); };
const tex = new Map();
function rayas(c1, c2, n = 8) { const k = c1 + c2 + n; if (tex.has(k)) return tex.get(k); const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = c1; x.fillRect(0, 0, 64, 64); x.fillStyle = c2; for (let i = 0; i < n; i++) x.fillRect(0, i * 64 / n, 64, 64 / n * 0.45);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; tex.set(k, t); return t; }
// cara de una señal de tránsito (círculo con aro rojo y número, octógono de PARE, triángulo de ceda)
function senalTex(tipo, valor) { const k = 'senal' + tipo + valor; if (tex.has(k)) return tex.get(k); const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), c = 128;
  const txt = (t, fs, col) => { x.fillStyle = col; x.font = `800 ${fs}px "Instrument Sans", system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, c, c + fs * 0.04); };
  if (tipo === 'pare') { x.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; x.lineTo(c + Math.cos(a) * 124, c + Math.sin(a) * 124); } x.closePath(); x.fillStyle = '#C8102E'; x.fill(); x.lineWidth = 8; x.strokeStyle = '#fff'; x.stroke(); txt('PARE', 70, '#fff'); }
  else if (tipo === 'ceda') { x.beginPath(); x.moveTo(c, 240); x.lineTo(14, 30); x.lineTo(242, 30); x.closePath(); x.fillStyle = '#C8102E'; x.fill(); x.beginPath(); x.moveTo(c, 196); x.lineTo(56, 56); x.lineTo(200, 56); x.closePath(); x.fillStyle = '#fff'; x.fill(); }
  else { x.beginPath(); x.arc(c, c, 124, 0, 7); x.fillStyle = '#C8102E'; x.fill(); x.beginPath(); x.arc(c, c, 96, 0, 7); x.fillStyle = '#fff'; x.fill();
    if (tipo === 'prohibido') { x.fillStyle = '#C8102E'; x.fillRect(40, 112, 176, 32); } else if (tipo === 'noestacionar') { txt('E', 120, '#1d1f22'); x.strokeStyle = '#C8102E'; x.lineWidth = 18; x.beginPath(); x.moveTo(62, 62); x.lineTo(194, 194); x.moveTo(194, 62); x.lineTo(62, 194); x.stroke(); } else if (tipo === 'peaton') { x.fillStyle = '#1d1f22'; x.beginPath(); x.arc(c, 74, 16, 0, 7); x.fill(); x.fillRect(116, 92, 24, 66); x.fillRect(104, 152, 14, 46); x.fillRect(138, 152, 14, 46); }
    else txt(String(valor || 15), String(valor || 15).length > 2 ? 92 : 112, '#1d1f22'); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; tex.set(k, t); return t; }
function textoTex(txt, fondo, tinta, w = 512, h = 160) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.fillStyle = fondo; x.fillRect(0, 0, w, h);
  x.fillStyle = tinta; let fs = h * 0.5; x.font = `700 ${fs}px "Instrument Sans", system-ui, sans-serif`; while (x.measureText(txt).width > w * 0.9 && fs > 10) { fs -= 2; x.font = `700 ${fs}px "Instrument Sans", system-ui, sans-serif`; }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + fs * 0.04); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// ---------- colores ----------
export const COL = {
  suelo: { pasto: '#9db78a', pasto2: '#7f9c6d', monte: '#6d8a5e', tierra: '#d9cfbb', ripio: '#c3bcb0', hormigon: '#cfd3d6', asfalto: '#8c9298', agua: '#7fa7bb', cultivo: '#a9bf8e' },
  sueloN: { pasto: '#2c3a2a', pasto2: '#243122', monte: '#1d281c', tierra: '#3a352d', ripio: '#36332e', hormigon: '#3a3e42', asfalto: '#2a2f34', agua: '#1d3340', cultivo: '#2a3524' },
  estado: { ok: '#21c16b', warn: '#f5a524', crit: '#ff3b30', off: '#8e99a3' }
};
// contenedores mezclados en una fila: otras navieras y los grises y beige de las empresas que alquilan contenedores
const suelo = k => (oscuro() ? COL.sueloN : COL.suelo)[k] || k;
export const NAVIERAS = [['#2f6fd6', 'Azul'], ['#c2415b', 'Rojo'], ['#1e9e5a', 'Verde'], ['#e2b53a', 'Amarillo'], ['#d9692c', 'Naranja'], ['#5b4fb3', 'Violeta'], ['#7b8189', 'Gris'], ['#2b9bb3', 'Turquesa'], ['#8a5a3c', 'Marrón'], ['#e8ecef', 'Blanco (reefer)']];

// ---------- campos comunes ----------
const CAMPOS_TECHO = [{ k: 'pend', n: 'Pendiente del techo (°)', t: 'num', min: 3, max: 60, paso: 1, si: p => TE.INCLINADO.has(p.techo), ph: p => TE.pendDe(p) }, { k: 'alero', n: 'Alero (m)', t: 'num', min: 0, max: 5, paso: 0.05, si: p => !!p.techo, ph: p => TE.INCLINADO.has(p.techo) ? 0.3 : 0 }, { k: 'giroT', n: 'Hacia dónde cae', t: 'sel', ops: [['', 'Como viene'], [1, 'Girado un cuarto'], [2, 'Al revés'], [3, 'Tres cuartos']], si: p => /^(una|dos)/.test(p.techo) },
  { k: 'techoC', n: 'Color del techo', t: 'color', si: p => !!p.techo }];
const F = {
  nombre: { k: 'nombre', n: 'Nombre', t: 'txt' },
  x: { k: 'x', n: 'Posición X (m)', t: 'num', paso: 0.5 }, z: { k: 'z', n: 'Posición Z (m)', t: 'num', paso: 0.5 }, r: { k: 'r', n: 'Giro (°)', t: 'ang' },
  ancho: (n = 'Ancho (m)', min = 0.5, max = 400) => ({ k: 'ancho', n, t: 'num', min, max, paso: 0.5 }),
  fondo: (n = 'Fondo (m)', min = 0.5, max = 400) => ({ k: 'fondo', n, t: 'num', min, max, paso: 0.5 }),
  alto: (n = 'Alto (m)', min = 0.2, max = 60, paso = 0.1) => ({ k: 'alto', n, t: 'num', min, max, paso }),
  color: (n = 'Color') => ({ k: 'color', n, t: 'color' })
};
export const MARCAS = [['hikvision', 'Hikvision'], ['dahua', 'Dahua'], ['unifi', 'Ubiquiti UniFi'], ['meraki', 'Cisco Meraki'], ['tplink', 'TP-Link'], ['mikrotik', 'MikroTik'], ['cisco', 'Cisco'], ['intelbras', 'Intelbras'], ['honeywell', 'Honeywell'], ['sonoff', 'Sonoff'], ['otra', 'Otra']];
// montaje: en columna (con poste desde el piso), en pared o en el techo (sin poste). piso = altura del piso donde está (planta alta de un edificio)
const MONT = { k: 'montaje', n: 'Montaje', t: 'sel', ops: [['poste', 'En columna o poste'], ['pared', 'En pared'], ['techo', 'En el techo']] }, BASE = { k: 'piso', n: 'Altura del piso (m)', t: 'num', min: 0, max: 40, paso: 0.1 };
// un rack o un gabinete es un NODO de la red: tiene nombre, marca y modelo, pero no IP ni MAC (esas son de los equipos de adentro)
const NODO_CAMPOS = () => [{ k: 'nombre', n: 'Nombre del nodo', t: 'txt' }, EQ_CAMPOS[1], EQ_CAMPOS[2]];
const EQ_CAMPOS = [F.nombre, { k: 'marca', n: 'Marca', t: 'sel', ops: MARCAS }, { k: 'modelo', n: 'Modelo', t: 'txt' }, { k: 'ip', n: 'IP', t: 'txt' }, { k: 'mac', n: 'MAC', t: 'txt' }, { k: 'y', n: 'Altura (m)', t: 'num', min: 0, max: 40, paso: 0.1 }, F.r, { k: 'notas', n: 'Notas', t: 'area' }, MONT, BASE];

// alto de un rack: sale de su tamaño en U (lo de la documentación manda: ctx.capRack), con zócalo y techo; sin U, el alto anotado
export const U_RACK = 0.04445;
export function uRack(p, ctx) { const d = ctx && ctx.capRack ? +ctx.capRack(p.id) : 0; return d > 0 ? d : +p.u > 0 ? +p.u : 0; }
function altoRack(p, ctx) { const u = uRack(p, ctx); return u ? u * U_RACK + (p.clase === 'pared' ? 0.08 : 0.17) : (p.alto || (p.clase === 'pared' ? 0.5 : 2)); }
// ---------- equipos de red y seguridad (Ondi) ----------
// Van un poco más grandes que en la realidad para que se vean en un predio, con su soporte según el montaje (columna o poste, pared, techo)
// y una luz del color de su estado. En el piso, un aro chico marca dónde están (más grande si van en columna).
function equipo(dibujo) { return (p, ctx) => { const g = new THREE.Group(), y = p.y ?? 3, est = (ctx.estado && ctx.estado(p)) || 'off', ec = COL.estado[est], mont = p.montaje || 'poste';
  const cuerpo = new THREE.Group(); cuerpo.position.y = y; g.add(cuerpo); dibujo(cuerpo, p, ec, mont, ctx);
  const b0 = +p.piso || 0; if (y - b0 > 0.6 && mont === 'poste') { const palo = cil(g, 0, b0, 0, 0.045, y - b0 - 0.05, mat('#9aa3ab', { metalness: 0.4, roughness: 0.5 })); palo.castShadow = false; cil(g, 0, b0, 0, 0.11, 0.05, mat('#7d868e', { metalness: 0.4, roughness: 0.6 })); }
  const r = mont === 'poste' ? 0.62 : 0.34, aro = new THREE.Mesh(new THREE.RingGeometry(r * 0.72, r, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ec, transparent: true, opacity: mont === 'poste' ? 0.85 : 0.6, depthWrite: false })); aro.position.y = b0 + 0.09; aro.renderOrder = 2; g.add(aro);
  g.userData.estado = est; g.userData.aro = aro; return g; }; }
const blanco = () => mat('#f2f4f5', { roughness: 0.45 }), negro = () => mat('#1d2125', { roughness: 0.4, metalness: 0.3 }), led = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4 });
const burbuja = () => mat('#12161a', { roughness: 0.06, metalness: 0.65 }), gris = () => mat('#c3c8cc', { roughness: 0.5, metalness: 0.25 });
const ESF = new THREE.SphereGeometry(0.5, 22, 14), MEDIA = new THREE.SphereGeometry(0.5, 22, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), CIL24 = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
function malla(g, geo, m, x, y, z, sx, sy, sz, s = true) { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.scale.set(sx, sy ?? sx, sz ?? sx); g.add(s ? sombra(k) : k); return k; }
const alFrente = k => { k.rotation.x = Math.PI / 2; return k; };   // un cilindro parado pasa a apuntar hacia adelante (+Z)
// soporte de un equipo: en pared, placa y brazo hacia adelante; en el techo, caño que baja de una roseta; en columna, brazo corto
function soporte(g, mont, largo, y = 0) { const b = blanco();
  if (mont === 'pared') { caja(g, -0.11, y - 0.13, -0.03, 0.11, y + 0.13, 0, b); if (largo > 0.04) alFrente(malla(g, CIL, b, 0, y, largo / 2, 0.06, largo, 0.06)); }
  else if (mont === 'techo') { malla(g, CIL24, b, 0, y + 0.3, 0, 0.2, 0.025, 0.2); malla(g, CIL, b, 0, y + 0.15, 0, 0.05, 0.3, 0.05); }
  else if (largo > 0.04) alFrente(malla(g, CIL, b, 0, y, largo / 2, 0.055, largo, 0.055)); }
// cámaras: bullet (cuerpo con visera, apunta), domo (burbuja oscura), PTZ (domo grande que gira) y ojo de pez (disco chato de techo)
export const CAMARAS = [['bullet', 'Bullet'], ['domo', 'Domo'], ['torreta', 'Torreta (ojo de bola)'], ['ptz', 'PTZ (gira y acerca)'], ['ojo', 'Ojo de pez (360°)'], ['multisensor', 'Panorámica multisensor (180°)'], ['lpr', 'Lectura de matrículas (LPR)'], ['termica', 'Térmica'], ['cubo', 'Cubo de interior']];
const APERTURA = { bullet: 80, domo: 110, torreta: 100, ptz: 360, ojo: 360, multisensor: 180, lpr: 30, termica: 50, cubo: 110 };
// bullet: también la de matrículas (más larga, con panel de luz infrarroja) y la térmica (frente oscuro y cuerpo gris)
function camBullet(g, p, ec, mont, c = 'bullet') { const b = c === 'termica' ? mat(oscuro() ? '#3a4046' : '#8e969d', { roughness: 0.5, metalness: 0.3 }) : blanco(), k = new THREE.Group(), z0 = mont === 'techo' ? 0 : 0.26, L = c === 'lpr' ? 1.45 : 1; soporte(g, mont, z0); g.add(k);
  k.position.set(0, mont === 'techo' ? -0.02 : 0, z0); k.rotation.x = (p.inclina ?? (c === 'lpr' ? 8 : 14)) * Math.PI / 180;
  malla(k, ESF, b, 0, 0, 0, 0.11);                                                     // rótula
  alFrente(malla(k, CIL24, b, 0, 0, 0.3 * L, 0.24, 0.56 * L, 0.24));                   // cuerpo
  caja(k, -0.14, 0.1, 0, 0.14, 0.135, 0.68 * L, b);                                    // visera
  alFrente(malla(k, CIL24, negro(), 0, 0, 0.59 * L, 0.225, 0.03, 0.225));              // frente oscuro
  malla(k, ESF, c === 'termica' ? negro() : burbuja(), 0, 0, 0.6 * L, c === 'termica' ? 0.16 : 0.13, c === 'termica' ? 0.16 : 0.13, 0.05);   // lente (la térmica, grande y oscuro)
  if (c === 'lpr') caja(k, -0.1, -0.185, 0.18, 0.1, -0.12, 0.62, mat('#3b1414', { roughness: 0.4, emissive: '#4a0d0d', emissiveIntensity: 0.4 }), false);   // panel de luz infrarroja
  malla(k, BOLA, led(ec), 0.07, -0.065, 0.61 * L, 0.034, 0.034, 0.034, false); }      // luz de estado
// torreta (ojo de bola): base redonda y la bola con el lente, sin burbuja
function camTorreta(g, p, ec, mont) { const b = blanco(); let cz = 0, cy = 0; if (mont === 'pared') { cz = 0.36; cy = 0.18; caja(g, -0.12, -0.04, -0.03, 0.12, 0.3, 0, b); alFrente(malla(g, CIL, b, 0, cy, cz / 2, 0.06, cz, 0.06)); } else if (mont !== 'techo') { cz = 0.4; cy = 0.18; alFrente(malla(g, CIL, b, 0, cy, cz / 2, 0.055, cz, 0.055)); }
  const y0 = mont === 'techo' ? 0 : cy - 0.06; malla(g, CIL24, b, 0, y0 - 0.03, cz, 0.42, 0.06, 0.42); const k = new THREE.Group(); k.position.set(0, y0 - 0.14, cz); k.rotation.x = (p.inclina ?? 30) * Math.PI / 180; g.add(k);
  malla(k, ESF, b, 0, 0, 0, 0.15); alFrente(malla(k, CIL24, negro(), 0, 0, 0.13, 0.13, 0.04, 0.13)); malla(k, ESF, burbuja(), 0, 0, 0.15, 0.07, 0.07, 0.03); malla(g, CIL24, led(ec), 0, y0 - 0.062, cz, 0.43, 0.012, 0.43, false); }
// panorámica multisensor: cuerpo ancho y curvo con cuatro lentes en abanico
function camMulti(g, p, ec, mont) { const b = blanco(), z0 = mont === 'techo' ? 0 : 0.3; soporte(g, mont, z0); const k = new THREE.Group(); k.position.set(0, mont === 'techo' ? -0.12 : -0.05, z0); k.rotation.x = (p.inclina ?? 18) * Math.PI / 180; g.add(k);
  malla(k, CIL24, b, 0, 0, 0.12, 0.62, 0.2, 0.36); for (let i = 0; i < 4; i++) { const a = (-0.66 + i * 0.44), x = Math.sin(a) * 0.28, z = 0.12 + Math.cos(a) * 0.17; const l = malla(k, CIL24, negro(), x, -0.01, z, 0.1, 0.04, 0.1); l.rotation.set(Math.PI / 2, 0, -a); malla(k, ESF, burbuja(), x * 1.06, -0.01, z + 0.02, 0.045, 0.045, 0.03); }
  malla(k, BOLA, led(ec), 0, 0.08, 0.3, 0.03, 0.03, 0.03, false); }
// cubo de interior: chiquito, para un escritorio o un estante
function camCubo(g, p, ec, mont) { const b = blanco(); if (mont === 'pared') caja(g, -0.06, -0.06, -0.02, 0.06, 0.06, 0, b); const y = mont === 'techo' ? -0.2 : 0; caja(g, -0.09, y - 0.09, 0.02, 0.09, y + 0.09, 0.2, b); alFrente(malla(g, CIL24, negro(), 0, y + 0.01, 0.2, 0.1, 0.012, 0.1)); malla(g, ESF, burbuja(), 0, y + 0.01, 0.205, 0.04, 0.04, 0.02); malla(g, BOLA, led(ec), 0.05, y - 0.05, 0.205, 0.02, 0.02, 0.02, false); }
function camDomo(g, p, ec, mont, ptz) { const b = blanco(), R = ptz ? 0.25 : 0.19; let cz = 0, cy = 0;
  if (mont === 'pared') { cz = R + 0.14; cy = 0.2; caja(g, -0.12, -0.04, -0.03, 0.12, 0.3, 0, b); alFrente(malla(g, CIL, b, 0, cy, cz / 2, 0.06, cz, 0.06)); }
  else if (mont === 'techo') { if (ptz) { cy = -0.16; malla(g, CIL, b, 0, -0.08, 0, 0.06, 0.2, 0.06); } malla(g, CIL24, b, 0, 0.012, 0, R * 2.2, 0.025, R * 2.2); }
  else { cz = R + 0.2; cy = 0.2; alFrente(malla(g, CIL, b, 0, cy, cz / 2, 0.055, cz, 0.055)); malla(g, CIL, b, 0, cy - 0.04, cz, 0.06, 0.1, 0.06); }
  const tapa = ptz ? 0.1 : 0.07, cuerpo = ptz ? 0.24 : 0; malla(g, CIL24, b, 0, cy - tapa / 2 - (mont === 'techo' ? 0 : 0.08), cz, R * 2.12, tapa, R * 2.12);
  const y1 = cy - tapa - (mont === 'techo' ? 0 : 0.08); if (ptz) malla(g, CIL24, b, 0, y1 - cuerpo / 2, cz, R * 2, cuerpo, R * 2);
  const yb = y1 - cuerpo; malla(g, CIL24, led(ec), 0, yb - 0.008, cz, R * 2.02, 0.016, R * 2.02, false);  // aro de luz de estado
  malla(g, MEDIA, burbuja(), 0, yb - 0.012, cz, R * 1.84);                               // burbuja
  malla(g, ESF, negro(), 0, yb - R * 0.5, cz + R * 0.3, R * 0.5, R * 0.5, R * 0.5, false); }  // el lente que se adivina adentro
function camOjo(g, p, ec, mont) { const b = blanco(), k = new THREE.Group(); g.add(k); if (mont !== 'techo') { k.rotation.x = -Math.PI / 2; k.position.z = mont === 'pared' ? 0.03 : 0.09; }
  malla(k, CIL24, b, 0, -0.03, 0, 0.42, 0.06, 0.42); malla(k, MEDIA, burbuja(), 0, -0.058, 0, 0.2, 0.09, 0.2); malla(k, CIL24, led(ec), 0, -0.062, 0, 0.26, 0.006, 0.26, false); }
const SWITCHES = [['escritorio', 'De escritorio'], ['rack', 'De rack (1U)'], ['din', 'Industrial (riel DIN)'], ['exterior', 'En caja de exterior']];
// Wi-Fi de exterior (cuerpo con dos antenas) y enlace punto a punto (plato que apunta hacia adelante)
function apExterior(g, p, ec, mont) { const b = blanco(), z0 = mont === 'techo' ? 0 : 0.22; soporte(g, mont, z0);
  if (p.clase === 'enlace') { const k = new THREE.Group(); k.position.set(0, 0, z0 + 0.05); g.add(k); const plato = malla(k, MEDIA, b, 0, 0, 0.12, 0.42, 0.14, 0.42); plato.rotation.x = -Math.PI / 2; alFrente(malla(k, CIL24, b, 0, 0, 0.13, 0.84, 0.02, 0.84)); alFrente(malla(k, CIL, negro(), 0, 0, 0.3, 0.05, 0.3, 0.05));   /* el plato mira hacia adelante, con el alimentador al centro */ malla(k, BOLA, led(ec), 0, -0.3, 0.02, 0.03, 0.03, 0.03, false); return; }
  caja(g, -0.1, -0.18, z0 - 0.03, 0.1, 0.18, z0 + 0.07, b); for (const x of [-0.07, 0.07]) malla(g, CIL, b, x, 0.36, z0 + 0.02, 0.025, 0.36, 0.025); malla(g, BOLA, led(ec), 0, -0.1, z0 + 0.075, 0.03, 0.03, 0.03, false); }
// campo de visión en el piso: abanico (o disco, si ve todo alrededor) que se apaga hacia lo lejos, con el borde marcado
function campoVision(g, p, ec) { const al = p.alcance ?? 25, ap = Math.min(360, p.apertura || APERTURA[p.clase] || 90) * Math.PI / 180; if (!al) return;
  const y = (+p.piso || 0) + 0.07 - (g.position.y || 0), capa = (r, op) => { const geo = ap >= 6.28 ? new THREE.CircleGeometry(r, 48) : new THREE.CircleGeometry(r, 32, Math.PI / 2 - ap / 2, ap); geo.rotateX(-Math.PI / 2);
    const k = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: ec, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide })); k.position.y = y; k.rotation.y = Math.PI; k.renderOrder = 1; k.userData.campo = true; g.add(k); };
  capa(al, ap >= 6.28 ? 0.035 : 0.05); capa(al * 0.55, ap >= 6.28 ? 0.035 : 0.05);
  const v = []; if (ap < 6.28) v.push(0, 0, 0); for (let i = 0; i <= 32; i++) { const a = -ap / 2 + ap * i / 32; v.push(Math.sin(a) * al, 0, Math.cos(a) * al); } if (ap < 6.28) v.push(0, 0, 0);
  const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), new THREE.LineBasicMaterial({ color: ec, transparent: true, opacity: 0.4, depthWrite: false })); l.position.y = y + 0.01; l.renderOrder = 1; l.userData.campo = true; g.add(l); }
// sensores y control de acceso
export const SENSORES = [['mov', 'Movimiento'], ['humo', 'Humo'], ['temp', 'Temperatura y humedad'], ['puerta', 'Apertura de puerta'], ['sirena', 'Sirena'], ['acceso', 'Control de acceso (lector)']];
function sensorDib(g, p, ec, mont) { const b = blanco(), c = p.clase || 'mov';
  if (c === 'humo') { malla(g, CIL24, b, 0, -0.03, 0, 0.3, 0.06, 0.3); malla(g, CIL24, gris(), 0, -0.07, 0, 0.16, 0.03, 0.16); malla(g, BOLA, led(ec), 0.1, -0.065, 0, 0.03, 0.03, 0.03, false); }
  else if (c === 'sirena') { caja(g, -0.13, -0.11, 0, 0.13, 0.11, 0.07, mat('#c5362c', { roughness: 0.5 })); malla(g, ESF, led(ec), 0, 0.02, 0.08, 0.12, 0.12, 0.07, false); }
  else if (c === 'acceso') { caja(g, -0.06, -0.1, 0, 0.06, 0.1, 0.035, negro()); caja(g, -0.035, -0.06, 0.035, 0.035, 0.02, 0.038, gris(), false); caja(g, -0.03, 0.055, 0.035, 0.03, 0.07, 0.039, led(ec), false); }
  else if (c === 'temp') { caja(g, -0.06, -0.06, 0, 0.06, 0.06, 0.03, b); caja(g, -0.035, -0.01, 0.03, 0.035, 0.035, 0.033, negro(), false); malla(g, BOLA, led(ec), 0, -0.035, 0.032, 0.024, 0.024, 0.024, false); }
  else if (c === 'puerta') { caja(g, -0.02, -0.05, 0, 0.02, 0.05, 0.02, b); caja(g, 0.03, -0.04, 0, 0.05, 0.04, 0.018, b); malla(g, BOLA, led(ec), 0, 0.03, 0.022, 0.02, 0.02, 0.02, false); }
  else { caja(g, -0.06, -0.08, 0, 0.06, 0.08, 0.05, b); malla(g, ESF, mat('#e9ecef', { roughness: 0.2 }), 0, -0.02, 0.05, 0.1, 0.1, 0.05); malla(g, BOLA, led(ec), 0, 0.05, 0.052, 0.024, 0.024, 0.024, false); } }

// ---------- paredes, aberturas y pisos (modo construcción) ----------
// Aberturas de una pared: { s: lado (0 = primer tramo), a: desde dónde (m, a lo largo), w: ancho, k: tipo }. Medidas de fábrica acá abajo.
export const ABERTURAS = { puerta: { n: 'Puerta', w: 0.9, h: 2.05 }, doble: { n: 'Puerta doble', w: 1.6, h: 2.05 }, vidrio: { n: 'Puerta de vidrio', w: 0.9, h: 2.05 }, ventana: { n: 'Ventana', w: 1.2, h: 1.15, y: 0.95 }, paso: { n: 'Paso sin puerta', w: 1, h: 2.05 }, porton: { n: 'Portón abierto', w: 3.5, h: 3.2 }, ...ABERTURAS_OBRA };   // las de obra (corrediza, seccional, vidriera…) están en aberturas.js
export const PAREDES = [['maciza', 'Maciza (revocada y pintada)'], ['bloque', 'Bloque de hormigón'], ['bloquePintado', 'Bloque pintado (toma el color de la pared)'], ['ladrillo', 'Ladrillo visto'], ['hormigon', 'Hormigón visto'], ['panel', 'Panel sándwich'], ['chapa', 'Chapa trapezoidal'], ['vidrio', 'Vidriada'], ['cortina', 'Muro cortina (fachada de vidrio)'], ['media', 'Media altura'], ['reja', 'Reja o malla'], ['sin', 'Sin pared (abierto)']];
// textura de cada material de pared: lo que mide el dibujo en metros (ancho, alto) para repetirlo a escala
const MUROS = { bloque: { m: [2.4, 1.2], f: '#a7a9a6', j: '#7f817e', p: [0.4, 0.2], t: 1 }, bloquePintado: { m: [2.4, 1.2], f: '#f4f4f2', j: '#c9cac7', p: [0.4, 0.2], t: 1, pinta: 1 }, ladrillo: { m: [1.2, 0.6], f: '#a8553a', j: '#d9cdbd', p: [0.24, 0.075], t: 1 }, hormigon: { m: [2.4, 1.2], f: '#b8b8b2', j: '#9c9c96', p: [1.2, 0.6], t: 0 },
  panel: { m: [2, 2], f: '#eef0f0', j: '#c9cccd', p: [1, 99], t: 0 }, chapa: { m: [1, 1], f: '#d8dcdf', j: '#aeb3b7', p: [0.2, 99], t: 0 } };
const TEX_MURO = {}, MAT_MURETE = new Map();
function texMuro(k) { if (TEX_MURO[k]) return TEX_MURO[k]; const D = MUROS[k], N = 512, c = document.createElement('canvas'); c.width = N; c.height = Math.round(N * D.m[1] / D.m[0]); const x = c.getContext('2d'), sx = N / D.m[0], R = azar(k.length * 31);
  x.fillStyle = D.j; x.fillRect(0, 0, c.width, c.height); const pw = D.p[0] * sx, ph = Math.min(D.p[1], D.m[1]) * sx, jn = k === 'ladrillo' ? 2 : 1.5;
  for (let j = 0; j * ph < c.height; j++) for (let i = -1; i * pw < N + pw; i++) { const x0 = i * pw + (D.t && j % 2 ? pw / 2 : 0), v = (R() - 0.5) * (k === 'ladrillo' ? 30 : D.pinta ? 4 : 12), b = new THREE.Color(D.f).offsetHSL(0, 0, v / 255); x.fillStyle = '#' + b.getHexString(); x.fillRect(x0 + jn / 2, j * ph + jn / 2, pw - jn, ph - jn); }
  if (k === 'hormigon') { x.fillStyle = 'rgba(80,80,76,.5)'; for (const [a, bb] of [[0.3, 0.3], [0.9, 0.3], [0.3, 0.9], [0.9, 0.9]]) for (const ox of [0, 1.2]) { x.beginPath(); x.arc((a + ox) * sx * 0.5 + 0.15 * sx, bb * sx * 0.5, 3, 0, 7); x.fill(); } }
  if (k === 'chapa') { const g = x.createLinearGradient(0, 0, pw, 0); g.addColorStop(0, 'rgba(0,0,0,.18)'); g.addColorStop(0.35, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.05)'); for (let i = 0; i * pw < N; i++) { x.save(); x.translate(i * pw, 0); x.fillStyle = g; x.fillRect(0, 0, pw, c.height); x.restore(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return TEX_MURO[k] = t; }
// plantas de un edificio armado a mano (como en Los Sims): cada pieza guarda su planta en «nivel» (0 = planta baja) y sube ALTO_PLANTA por planta.
// 2,8 m = paredes de 2,6 m más la losa de 0,2 m: así la pared de abajo llega justo a la losa de arriba. Los planos que guardaban la altura en «y» (3, 6, 9 m) se leen igual.
export let ALTO_PLANTA = 2.8;   // de piso a piso; cada maqueta puede tener la suya (escena.altoPlanta)
export function altoPlanta(h) { ALTO_PLANTA = +h >= 2.2 && +h <= 8 ? +h : 2.8; return ALTO_PLANTA; }
// el dibujo de una escalera de interior: tramos (a lo largo de x o z, con su sentido) y descansos, centrado en el punto de la pieza
export function escaleraPlan(p) { const w = +p.ancho || 1.0, H = +p.alto || ALTO_PLANTA, hue = +p.huella || 0.27, n = Math.max(3, Math.round(H / 0.175)), s = H / n, tr = [], ds = [], forma = p.forma || 'u3';
  const tramo = (ax, d, a0, c0, c1, k, y0) => { tr.push({ ax, d, a0, c0, c1, k, y0, s, hue }); return a0 + d * k * hue; };
  if (forma === 'u3') { const c = Math.max(0.2, +p.centro || 1.7), nB = n >= 12 ? 4 : 2, nA = Math.floor((n - nB) / 2), nC = n - nA - nB, W = 2 * w + c, D = w + Math.max(nA, nC) * hue, xb = nB * hue / 2;
    tramo('z', -1, D / 2, W / 2 - w, W / 2, nA, 0); ds.push({ x0: xb, x1: W / 2, z0: -D / 2, z1: -D / 2 + w, y: nA * s });
    tramo('x', -1, xb, -D / 2, -D / 2 + w, nB, nA * s); ds.push({ x0: -W / 2, x1: -xb, z0: -D / 2, z1: -D / 2 + w, y: (nA + nB) * s });
    tramo('z', 1, -D / 2 + w, -W / 2, -W / 2 + w, nC, (nA + nB) * s); return { tramos: tr, descansos: ds, caja: [-W / 2, -D / 2, W / 2, D / 2] }; }
  if (forma === 'u') { const nA = Math.floor(n / 2), W = 2 * w + 0.1, D = w + nA * hue; tramo('z', -1, D / 2, W / 2 - w, W / 2, nA, 0); ds.push({ x0: -W / 2, x1: W / 2, z0: -D / 2, z1: -D / 2 + w, y: nA * s });
    tramo('z', 1, -D / 2 + w, -W / 2, -W / 2 + w, n - nA, nA * s); return { tramos: tr, descansos: ds, caja: [-W / 2, -D / 2, W / 2, D / 2] }; }
  if (forma === 'l') { const nA = Math.floor(n / 2), nB = n - nA, D = nA * hue + w, W = w + nB * hue; tramo('z', -1, D / 2, -W / 2, -W / 2 + w, nA, 0); ds.push({ x0: -W / 2, x1: -W / 2 + w, z0: -D / 2, z1: -D / 2 + w, y: nA * s });
    tramo('x', 1, -W / 2 + w, -D / 2, -D / 2 + w, nB, nA * s); return { tramos: tr, descansos: ds, caja: [-W / 2, -D / 2, W / 2, D / 2] }; }
  const D = n * hue; tramo('z', -1, D / 2, -w / 2, w / 2, n, 0); return { tramos: tr, descansos: ds, caja: [-w / 2, -D / 2, w / 2, D / 2] }; }
export const nivelDe = q => q.nivel != null ? +q.nivel || 0 : q.t === 'plano' ? Math.round((+q.y || 0) / 3) : 0;
export const NOM_PLANTA = n => n === 0 ? 'Planta baja' : ['', 'Primer piso', 'Segundo piso', 'Tercer piso', 'Cuarto piso', 'Quinto piso'][n] || n + '.º piso';
export const PLANTAS = [0, 1, 2, 3, 4, 5].map(n => [n, NOM_PLANTA(n)]);
// tono de la luz de cada recinto (16/12): lo elige la ficha («Tono de la luz») o sale del nombre y del piso
export const TONOS_LUZ = { calida: '#ffd3a3', neutra: '#ffdcb2', fria: '#f2f1ee' };   // neutra: casi la de antes (#ffd9a8), para que las maquetas de las webs no cambien de noche
export const TONOS_NOM = [['', 'Según el lugar'], ['calida', 'Cálida (casa, 2700 K)'], ['neutra', 'Neutra (oficina, 3200 K)'], ['fria', 'Blanca (sala técnica o depósito, 5000 K)']];
export const tonoDe = p => p.tono || (/servidor|data ?center|\brack/i.test(p.nombre || '') || ['tecnico', 'epoxi'].includes(p.piso) ? 'fria'
  : /cocina|living|estar|comedor|dormitorio|cuarto|ba[nñ]o|casa|quincho|hall/i.test(p.nombre || '') ? 'calida' : 'neutra');
export const PISOS = [['ceramica', 'Cerámica'], ['porcelanato', 'Porcelanato gris'], ['madera', 'Madera'], ['alfombra', 'Alfombra'], ['hormigon', 'Hormigón alisado'], ['goma', 'Goma técnica'], ['vinilico', 'Vinílico moteado (laboratorio, hospital)'], ['sin', 'Sin piso']];
export const areaSig = P => { let a = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
// vistas de pared, como en Los Sims: altas, cortadas (para ver adentro) o al ras
// corte: cada pieza puede decir cómo se corta en la vista «cortada»: 'no' (queda entera, por ejemplo un vidrio que no tapa) o la altura en metros (1,1 si no dice)
const altoVista = (alto, ctx, p) => { const v = ctx && ctx.paredes; if (v === 'baja') return 0.12; if (v !== 'corte') return alto; const c = p && p.corte; return c === 'no' ? alto : typeof c === 'number' ? Math.min(c, alto) : Math.min(1.1, alto); };
const MPISO = new Map();
const TENIDOS = new Map();
function tenido(m, c) { const k = m.uuid + c; let t = TENIDOS.get(k); if (!t) { t = m.clone(); t.color = new THREE.Color(c); if (m.userData) t.userData = { ...m.userData }; TENIDOS.set(k, t); } return t; }
function matPiso(k) { const os = oscuro(), key = k + os; if (MPISO.has(key)) return MPISO.get(key); const N = FINO ? 1024 : 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, cC = mk(), cB = mk(), cR = mk(), x = cC.getContext('2d'), xb = cB.getContext('2d'), xr = cR.getContext('2d'), R = azar(k.length * 97 + 5), u = N / 1024;
  const base = ({ ceramica: os ? '#8d9296' : '#e3e1dc', porcelanato: os ? '#5d6368' : '#b3b3b0', madera: os ? '#6e5338' : '#b5895c', alfombra: os ? '#3f4852' : '#6f7d8a', hormigon: os ? '#6c7073' : '#bdbdb8', goma: os ? '#23272b' : '#3d434a', vinilico: os ? '#6a6b6d' : '#c2bdb7' })[k] || '#cfd2d3', rug = ({ ceramica: 0.4, porcelanato: 0.34, madera: 0.56, alfombra: 1, hormigon: 0.66, goma: 0.82, vinilico: 0.46 })[k] ?? 0.9, gr = v => { const q = Math.max(0, Math.min(255, Math.round(v * 255))); return `rgb(${q},${q},${q})`; };
  x.fillStyle = base; x.fillRect(0, 0, N, N); xb.fillStyle = gr(0.5); xb.fillRect(0, 0, N, N); xr.fillStyle = gr(rug); xr.fillRect(0, 0, N, N);
  // manchas suaves que se repiten sin costura (se dibujan también corridas una textura para cada lado)
  const nube = (c, n, r0, r1, a, cols) => { for (let i = 0; i < n; i++) { const px = R() * N, py = R() * N, r = (r0 + R() * (r1 - r0)) * u, col = cols[(R() * cols.length) | 0], al = a * (0.4 + R() * 0.6); for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { if (px + ox + r < 0 || px + ox - r > N || py + oy + r < 0 || py + oy - r > N) continue; const g = c.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } } };
  const grano = (c, n, a) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * a})`; c.fillRect(R() * N, R() * N, 2 * u, 2 * u); } };
  const junta = (x0, y0, w, h, col, hondo) => { x.fillStyle = col; x.fillRect(x0, y0, w, h); xb.fillStyle = gr(hondo); xb.fillRect(x0, y0, w, h); xr.fillStyle = gr(0.95); xr.fillRect(x0, y0, w, h); };
  if (k === 'madera') { const filas = 16, hf = N / filas; // tablas de 15 cm por 1,2 m más o menos, corridas al tresbolillo
    for (let f = 0; f < filas; f++) { let x0 = -R() * N * 0.5; while (x0 < N) { const w = N * (0.38 + R() * 0.24), t = R(), tono = t < 0.5 ? `rgba(60,34,12,${0.05 + R() * 0.2})` : `rgba(255,226,180,${0.04 + R() * 0.16})`; x.fillStyle = tono; x.fillRect(x0, f * hf, w, hf); xr.fillStyle = gr(rug + (R() - 0.5) * 0.16); xr.fillRect(x0, f * hf, w, hf);
        for (let v = 0; v < 9; v++) { const yy = f * hf + 3 * u + R() * (hf - 6 * u), fase = R() * 6, amp = (0.6 + R() * 1.6) * u; x.strokeStyle = `rgba(70,40,16,${0.05 + R() * 0.13})`; x.lineWidth = (0.6 + R() * 1.2) * u; x.beginPath(); for (let q = 0; q <= 12; q++) { const xx = x0 + w * q / 12, y2 = yy + Math.sin(fase + q * 0.9) * amp; q ? x.lineTo(xx, y2) : x.moveTo(xx, y2); } x.stroke(); }
        if (R() < 0.18) { const kx = x0 + w * (0.2 + R() * 0.6), ky = f * hf + hf * (0.3 + R() * 0.4), g = x.createRadialGradient(kx, ky, 0, kx, ky, 9 * u); g.addColorStop(0, 'rgba(50,28,10,.55)'); g.addColorStop(1, 'rgba(50,28,10,0)'); x.fillStyle = g; x.fillRect(kx - 9 * u, ky - 9 * u, 18 * u, 18 * u); }
        junta(x0 + w - u, f * hf, 2 * u, hf, 'rgba(40,24,10,.5)', 0.3); x0 += w; } junta(0, f * hf - u, N, 2 * u, 'rgba(40,24,10,.5)', 0.28); } nube(xr, 30, 60, 200, 0.2, ['0,0,0', '255,255,255']); }
  else if (k === 'ceramica' || k === 'porcelanato') { const n = k === 'ceramica' ? 8 : 4, t = N / n, por = k === 'porcelanato'; nube(x, por ? 46 : 26, 60, por ? 260 : 160, por ? 0.1 : 0.06, ['255,255,255', '70,72,76', '120,112,100']); grano(x, 5000, 0.05);
    if (por) for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(255,255,255,${0.04 + R() * 0.07})`; x.lineWidth = (0.7 + R() * 1.5) * u; x.beginPath(); let px = R() * N, py = R() * N; x.moveTo(px, py); for (let q = 0; q < 6; q++) { px += (R() - 0.3) * 120 * u; py += (R() - 0.5) * 90 * u; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const d = (R() - 0.5) * 0.06; x.fillStyle = d > 0 ? `rgba(255,255,255,${d})` : `rgba(0,0,0,${-d})`; x.fillRect(i * t, j * t, t, t); xr.fillStyle = gr(rug + (R() - 0.5) * 0.1); xr.fillRect(i * t, j * t, t, t); }
    nube(xr, 40, 50, 220, 0.22, ['0,0,0', '255,255,255']); const cj = por ? 'rgba(74,76,78,.9)' : 'rgba(150,146,138,.9)'; for (let i = 0; i < n; i++) { junta(i * t - 1.5 * u, 0, 3 * u, N, cj, 0.25); junta(0, i * t - 1.5 * u, N, 3 * u, cj, 0.25); } }
  else if (k === 'alfombra') { nube(x, 30, 80, 260, 0.08, ['0,0,0', '255,255,255']); for (let i = 0; i < 26000; i++) { const px = R() * N, py = R() * N, c2 = R() < 0.5 ? '0,0,0' : '255,255,255', al = R() * 0.13; x.fillStyle = `rgba(${c2},${al})`; x.fillRect(px, py, 2 * u, 3 * u); xb.fillStyle = `rgba(${c2},${al * 2.4})`; xb.fillRect(px, py, 2 * u, 3 * u); } }
  else if (k === 'vinilico') { const T = ['88,88,92', '120,118,118', '232,231,229', '208,206,203', '150,146,143']; for (let i = 0; i < 42000; i++) { x.fillStyle = `rgba(${T[(R() * 5) | 0]},${0.25 + R() * 0.5})`; const t = (1.2 + R() * 2.2) * u; x.fillRect(R() * N, R() * N, t, t); } nube(xr, 30, 80, 260, 0.12, ['0,0,0', '255,255,255']); }   // moteado parejo, sin juntas
  else if (k === 'goma') { grano(x, 6000, 0.05); const t = N / 24; for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) { const cx = (i + 0.5) * t, cy = (j + 0.5) * t, g = xb.createRadialGradient(cx, cy, 0, cx, cy, t * 0.34); g.addColorStop(0, gr(0.95)); g.addColorStop(0.8, gr(0.9)); g.addColorStop(1, gr(0.5)); xb.fillStyle = g; xb.beginPath(); xb.arc(cx, cy, t * 0.34, 0, 7); xb.fill(); x.fillStyle = 'rgba(255,255,255,.05)'; x.beginPath(); x.arc(cx - t * 0.06, cy - t * 0.06, t * 0.26, 0, 7); x.fill(); } }
  else { nube(x, 60, 70, 300, 0.045, ['255,255,255', '60,60,58', '120,116,106']); grano(x, 9000, 0.06); nube(xr, 50, 60, 260, 0.22, ['0,0,0', '255,255,255']); for (let i = 0; i < 3; i++) { x.strokeStyle = 'rgba(40,40,40,.14)'; x.lineWidth = u; x.beginPath(); let px = R() * N, py = R() * N; x.moveTo(px, py); for (let q = 0; q < 9; q++) { px += (R() - 0.5) * 90 * u; py += (R() - 0.2) * 70 * u; x.lineTo(px, py); } x.stroke(); } }
  const m = { ceramica: 2.4, porcelanato: 2.4, madera: 2.4, alfombra: 2, goma: 2.4, vinilico: 1.6 }[k] || 3, tx = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / m, 1 / m); return t; };
  const M = new THREE.MeshStandardMaterial({ map: tx(cC, true), bumpMap: tx(cB), bumpScale: k === 'alfombra' ? 1.2 : k === 'goma' ? 2 : 1.5, roughnessMap: tx(cR), roughness: 1, envMapIntensity: 0.55, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -2 }); MPISO.set(key, M); return M; }
// ---------- acabados: lo que se pinta con la herramienta «Pintar» (22/12) ----------
// En la pieza queda { m: qué material, c: color o vacío }. Los de obra vienen de obra.js; acá están los que el motor ya tenía.
const ACAB = new Map(), LISA = c => mat(oscuro() ? mix(c || '#eceeef', '#000', 0.38) : c || '#eceeef', { roughness: 0.92 });
for (const a of [{ id: 'lisa', nombre: 'Pintura lisa', grupo: 'Revoque y pintura', usos: ['pared', 'techo'], color: '#eceeef', metros: [1, 1], material: LISA }, ...MATERIALES.map(a => ({ ...a, muestra: (c, px) => muestraObra(a.id, c, px) })),
  // los que el motor ya tenía: se usan para copiar lo que hay, pero no se ofrecen los que están repetidos en la lista de obra
  ...Object.keys(MUROS).map(k => ({ id: 'muro-' + k, nombre: PAREDES.find(q => q[0] === k)[1], grupo: 'Paredes', usos: ['pared'], color: '', metros: MUROS[k].m, oculto: true, material: c => matTex(texMuro(k), MUROS[k].pinta || c ? (oscuro() ? mix(c || '#eceeef', '#000', 0.38) : c || '#eceeef') : oscuro() ? '#6f7478' : '#ffffff', [1 / MUROS[k].m[0], 1 / MUROS[k].m[1]], { roughness: k === 'chapa' || k === 'panel' ? 0.6 : 0.93 }) })),
  ...PISOS.filter(q => q[0] !== 'sin').map(([k, nombre]) => ({ id: 'piso-' + k, nombre, grupo: 'Pisos', usos: ['piso'], color: '', metros: [2.4, 2.4], oculto: !['madera', 'alfombra', 'goma'].includes(k), material: c => c ? tenido(matPiso(k), c) : matPiso(k) })),
  ...[['pasto', 'Pasto'], ['tierra', 'Tierra o balasto'], ['ripio', 'Ripio'], ['tosca', 'Tosca']].map(([k, nombre]) => ({ id: 'suelo-' + k, nombre, grupo: 'Terreno', usos: ['piso'], color: '', metros: [6, 6], material: () => matSuelo(k, { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -2 }) }))]) ACAB.set(a.id, a);
export const acabados = () => [...ACAB.values()];
export const acabado = (m, c, o) => { const A = ACAB.get(m); return A ? A.material(c, o) : null; };
// piso de un recinto: uno de los de siempre o, con «ob:», uno de la lista de obra
const pisoDe = p => (/^ob:/.test(p.piso) && acabado(p.piso.slice(3), p.colorPiso, { piso: true })) || (p.colorPiso ? tenido(matPiso(p.piso), p.colorPiso) : matPiso(p.piso));
// los tramos pintados de una cara, de s0 a s1: [desde, hasta, pintura o null]. L: [{ m, c, d, h }] (sin d ni h, toda la cara)
export function tramosCara(L, s0, s1) { if (!L || !L.length) return [[s0, s1, null]]; const K = [s0, s1]; for (const q of L) for (const v of [q.d, q.h]) if (v != null && v > s0 + 0.01 && v < s1 - 0.01) K.push(v); K.sort((a, b) => a - b); const out = [];
  for (let i = 0; i < K.length - 1; i++) { if (K[i + 1] - K[i] < 1e-4) continue; const m = (K[i] + K[i + 1]) / 2, q = L.find(q => m >= (q.d ?? -1e9) && m <= (q.h ?? 1e9)) || null; const u = out[out.length - 1]; if (u && u[2] === q) u[1] = K[i + 1]; else out.push([K[i], K[i + 1], q]); } return out; }
// pared curva: la flecha f es cuánto se aparta del medio de la recta a-b (hacia su izquierda, + ; hacia su derecha, −). Devuelve el largo y el punto a s metros
export function arcoDe(a, b, f) { const dx0 = b[0] - a[0], dz0 = b[1] - a[1], c = Math.hypot(dx0, dz0) || 1e-6, dx = dx0 / c, dz = dz0 / c, h = Math.min(c / 2, Math.abs(f)), sg = Math.sign(f) || 1, R = (c * c / 4 + h * h) / (2 * h), th = 2 * Math.asin(Math.min(1, c / 2 / R)), len = R * th;
  return { len, en(s) { const q = s / R - th / 2, al = c / 2 + R * Math.sin(q), pe = sg * (R * Math.cos(q) - (R - h)), tx = Math.cos(q), tn = -sg * Math.sin(q), nx = sg * Math.sin(q), nn = Math.cos(q); return { x: a[0] + dx * al - dz * pe, z: a[1] + dz * al + dx * pe, t: [dx * tx - dz * tn, dz * tx + dx * tn], n: [dx * nx - dz * nn, dz * nx + dx * nn] }; } }; }
export const curvaDe = (p, i) => +(((p.lados || {})[i] || {}).curva) || 0;
// el contorno de un recinto con sus lados curvos ya redondeados
export function contorno(p) { const P = p.pts; if (!p.lados || !Object.values(p.lados).some(l => l && +l.curva)) return P; const out = []; P.forEach((a, i) => { out.push(a); const f = curvaDe(p, i); if (!f) return; const A = arcoDe(a, P[(i + 1) % P.length], f), n = Math.max(6, Math.ceil(A.len / 0.2)); for (let k = 1; k < n; k++) { const q = A.en(A.len * k / n); out.push([q.x, q.z]); } }); return out; }
// recintos con plataforma: lo que está adentro se apoya arriba de ella
let PLAT = { L: null, n: -1, F: [] }; const platRev = () => { PLAT.n = -1; };
function platEn(x, z, nv, ctx, menos) { const L = ctx && ctx.piezas ? ctx.piezas() : null; if (!L) return 0; if (PLAT.L !== L || PLAT.n !== L.length) PLAT = { L, n: L.length, F: L.filter(q => q.t === 'recinto' && +q.plat > 0) }; let y = 0; for (const q of PLAT.F) if (q !== menos && nivelDe(q) === nv && enPoli(x, z, q.pts)) y += +q.plat + (+q.y || 0); return y; }
// losa flotante sobre una pared (el borde del techo que asoma, como en los edificios de oficinas) con una tira de LED abajo que de noche se enciende
function losaPared(g, P, y, ancho) { const os = oscuro(), m = mat(os ? '#3a3e43' : '#f4f4f2', { roughness: 0.7 }), led = os ? neon('#ffe0b0') : mat('#ffffff', { roughness: 0.3 });
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue; const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
    const k = new THREE.Mesh(CAJA, m); k.scale.set(L + ancho, 0.28, ancho); k.position.set(cx, y + 0.14, cz); k.rotation.y = ang; g.add(sombra(k));
    const l = new THREE.Mesh(CAJA, led); l.scale.set(L, 0.04, 0.05); l.position.set(cx, y - 0.03, cz); l.rotation.y = ang; g.add(l); } }
// silla de oficina: base de cinco rayos con rueditas, pistón, asiento y respaldo tapizados y apoyabrazos. Se arma una vez y se clona.
let SILLA0 = null; function sillaOficina() { if (!SILLA0 || SILLA0.userData.os !== oscuro()) { const h = new THREE.Group(), os = oscuro(), tap = mat(os ? '#1d2023' : '#2b2f33', { roughness: 0.85 }), pl = mat('#16181a', { roughness: 0.45, metalness: 0.2 }), cr = mat('#9aa0a6', { roughness: 0.3, metalness: 0.85 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, b = new THREE.Group(); b.rotation.y = a; caja(b, 0.03, 0.06, -0.02, 0.29, 0.088, 0.02, pl); caja(b, 0.272, 0.045, -0.013, 0.302, 0.088, 0.013, pl); const r = new THREE.Mesh(CIL, pl); r.scale.set(0.07, 0.045, 0.07); r.rotation.x = Math.PI / 2; r.position.set(0.287, 0.035, 0); r.castShadow = true; b.add(r); h.add(b); }   // rayos, horquilla y rueditas
    cil(h, 0, 0.08, 0, 0.045, 0.05, pl); cil(h, 0, 0.1, 0, 0.022, 0.32, cr);   // pistón
    caja(h, -0.12, 0.41, -0.12, 0.12, 0.44, 0.12, pl); caja(h, -0.245, 0.44, -0.23, 0.245, 0.52, 0.23, tap);   // asiento
    caja(h, -0.04, 0.44, 0.2, 0.04, 0.62, 0.25, pl); const re = caja(h, -0.23, 0.6, 0.22, 0.23, 1.06, 0.28, tap); re.rotation.x = -0.12;   // respaldo inclinado
    for (const sx of [-1, 1]) { caja(h, sx * 0.25 - 0.015, 0.47, -0.02, sx * 0.25 + 0.015, 0.66, 0.02, pl); caja(h, sx * 0.25 - 0.03, 0.66, -0.16, sx * 0.25 + 0.03, 0.69, 0.08, pl); }   // apoyabrazos
    h.traverse(m => { m.userData.noChoca = true; }); h.userData.os = os; SILLA0 = h; }
  const c = SILLA0.clone(); c.userData = { silla: true }; return c; }
// visor de una puerta: paño angosto a la altura de los ojos, con su marco oscuro, de los dos lados de la hoja
const CON_HOJA = new Set(['puerta', 'doble']);
function visor(pz, w, H, x = 0, y0 = -H / 2, hoja) { const cl = hoja && new THREE.Color(hoja).getHSL({}).l > 0.6, v = Math.min(0.42, w * 0.5), a = cl ? 0.42 : 0.7, y = y0 + (cl ? 1.52 : 1.4); pz(v + 0.07, a + 0.07, 0.048, x, y, mat(cl ? '#9aa39d' : '#23262a', { roughness: 0.5 })); pz(v, a, 0.054, x, y, mat(oscuro() ? '#5d7480' : '#b3c3c2', { roughness: 0.08, metalness: 0.2 })); }
// lo que lleva encima una puerta de laboratorio o de oficina: el cartel con su nombre (de los dos lados) y el cierrapuertas arriba. G: la hoja; x, y0: su medio y su borde de abajo
function herraje(G, d, w, H, x = 0, y0 = -H / 2) { if (d.rotulo) { const t = textoTex(d.rotulo, '#f4f4f1', '#26292d', 384, 112), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), an = Math.min(0.34, w * 0.42); for (const s of [1, -1]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(an, an * 112 / 384), m); k.position.set(x, y0 + 1.84, s * 0.029); if (s < 0) k.rotation.y = Math.PI; G.add(k); } }
  if (d.cierra) { const m = mat(oscuro() ? '#767b81' : '#aeb3b8', { roughness: 0.4, metalness: 0.5 }); for (const [ax, ay, sx, sy] of [[-w * 0.22, 0, 0.24, 0.055], [w * 0.02, 0.036, w * 0.6, 0.016]]) { const k = new THREE.Mesh(CAJA, m); k.scale.set(sx, sy, 0.05); k.position.set(x + ax, y0 + H - 0.042 + ay, 0.045); G.add(k); } } }
// manija de palanca con su roseta y la cerradura abajo, de los dos lados de la hoja, del lado que no tiene bisagras (x = +w/2 en el marco de la hoja)
let MANIJA = null; function manija(G, w, y, e) { const m = MANIJA || (MANIJA = mat('#c3c7cb', { roughness: 0.28, metalness: 0.85 })), x = w / 2 - 0.075;
  for (const s of [-1, 1]) { const add = (sx, sy, sz, px, py, pz) => { const k = new THREE.Mesh(CAJA, m); k.scale.set(sx, sy, sz); k.position.set(px, py, pz); k.userData.noChoca = true; G.add(k); };
    add(0.05, 0.05, 0.012, x, y, s * (e / 2 + 0.006)); add(0.022, 0.022, 0.05, x, y, s * (e / 2 + 0.03)); add(0.13, 0.02, 0.022, x - 0.055, y, s * (e / 2 + 0.055));   // roseta, cuello y palanca hacia la bisagra
    add(0.034, 0.034, 0.008, x, y - 0.13, s * (e / 2 + 0.004)); add(0.008, 0.018, 0.004, x, y - 0.13, s * (e / 2 + 0.009)); } }   // bocallave de la cerradura
const grosorDe = (t, g) => t === 'vidrio' ? 0.07 : t === 'cortina' ? 0.1 : t === 'reja' ? 0.05 : g || 0.15;
// dónde termina cada punta de una pared que se junta con otra: en una T llega a la cara de la otra (no se mete adentro); en una esquina entre dos piezas,
// la más gruesa (o la primera) se estira y cubre la esquina y la otra llega a su cara. Así no quedan caras encimadas que titilan ni huecos en el encuentro.
function puntasPared(p, ctx) { const out = [0, 0]; if (!ctx || !ctx.piezas || !p.pts || p.pts.length < 2) return out; const yo = grosorDe(p.tipo, p.grosor), nv = p.nivel || 0, P = p.pts;
  [[P[0], P[1], 0], [P[P.length - 1], P[P.length - 2], 1]].forEach(([e, f, k]) => { const ux = e[0] - f[0], uz = e[1] - f[1], ul = Math.hypot(ux, uz) || 1;
    for (const q of ctx.piezas()) { if (q === p || (q.t !== 'pared' && q.t !== 'recinto') || (q.nivel || 0) !== nv || q.tipo === 'sin' || !q.pts || q.pts.length < 2) continue; const Q = q.pts, n = q.t === 'recinto' ? Q.length : Q.length - 1;
      for (let i = 0; i < n; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], L = (q.lados || {})[i] || {}, tq = L.tipo || q.tipo; if (tq === 'sin') continue; const gq = grosorDe(tq, q.grosor), vx = b[0] - a[0], vz = b[1] - a[1], l = Math.hypot(vx, vz); if (l < 0.05) continue;
        const t = ((e[0] - a[0]) * vx + (e[1] - a[1]) * vz) / l, d = Math.abs((e[0] - a[0]) * vz - (e[1] - a[1]) * vx) / l; if (d > gq / 2 + 0.03 || t < -gq / 2 - 0.03 || t > l + gq / 2 + 0.03) continue;
        const sn = Math.max(0.3, Math.abs((ux * vz - uz * vx) / (ul * l))); if (sn < 0.31 && d < 0.02 && (t < 0.05 || t > l - 0.05)) continue;   // sigue derecho, en la misma línea: no hay encuentro
        const esquina = t < 0.05 || t > l - 0.05, manda = !esquina || gq > yo + 0.001 || (Math.abs(gq - yo) < 0.001 && String(q.id) < String(p.id));
        const r = manda ? (gq / 2) / sn : -yo / 2; if (Math.abs(r) > Math.abs(out[k]) || (r > 0 && out[k] < 0)) out[k] = r; } } });
  return out; }
// un tramo de pared de a hasta b (metros del mundo) con sus aberturas; lo macizo se anota en segs: [x0, z0, x1, z1, medio grosor, y de abajo, y de arriba]
// una pared curva se arma derecha, con las mallas partidas a lo largo, y después se dobla
function tramoCurvo(g, a, b, o, hs, segs) { const A = arcoDe(a, b, o.curva), G = new THREE.Group(), S = []; tramoPared(G, [0, 0], [A.len, 0], { ...o, curva: 0, fino: true, t0: 0, t1: 0, e0: true, e1: true }, hs, S); G.updateMatrixWorld(true);
  G.traverse(k => { if (!k.isMesh) return; let q = k.geometry; if (q.type === 'BoxGeometry') { const n = Math.max(1, Math.ceil(k.scale.x / 0.3)); q = new THREE.BoxGeometry(1, 1, 1, n, 1, 1); } else q = q.clone(); q.applyMatrix4(k.matrixWorld); const P = q.attributes.position, N = q.attributes.normal; for (let i = 0; i < P.count; i++) { const w = A.en(P.getX(i)), z = P.getZ(i), nx = N.getX(i), nz = N.getZ(i); P.setX(i, w.x + w.n[0] * z); P.setZ(i, w.z + w.n[1] * z); N.setX(i, w.t[0] * nx + w.n[0] * nz); N.setZ(i, w.t[1] * nx + w.n[1] * nz); }
    q.type = 'BufferGeometry'; delete q.parameters; const m = new THREE.Mesh(q, k.material); m.castShadow = k.castShadow; m.receiveShadow = k.receiveShadow; Object.assign(m.userData, k.userData); g.add(m); });
  for (const s of S) { const L = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.max(1, Math.ceil(L / 0.6)); for (let i = 0; i < n; i++) { const e = t => { const w = A.en(s[0] + (s[2] - s[0]) * t), z = s[1] + (s[3] - s[1]) * t; return [w.x + w.n[0] * z, w.z + w.n[1] * z]; }; segs.push([...e(i / n), ...e((i + 1) / n), ...s.slice(4)]); } } }
function tramoPared(g, a, b, o, hs, segs) { if (o.curva && Math.abs(o.curva) > 0.02) return tramoCurvo(g, a, b, o, hs, segs); const len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = o.tipo || 'maciza'; if (len < 0.05 || t === 'sin') return;
  const os = oscuro(), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, ang = Math.atan2(-dz, dx), y = o.y || 0, gr = t === 'vidrio' ? 0.07 : t === 'cortina' ? 0.1 : t === 'reja' ? 0.05 : o.grosor || 0.15, alto = t === 'media' ? Math.min(1.1, o.alto) : o.alto, real = t === 'media' ? Math.min(1.1, o.real || o.alto) : o.real || o.alto;
  const mP = MUROS[t] ? matTex(texMuro(t), MUROS[t].pinta ? (os ? mix(o.color || '#eceeef', '#000', 0.38) : (o.color || '#eceeef')) : (os ? '#6f7478' : '#ffffff'), [len / MUROS[t].m[0], (o.alto || 2.6) / MUROS[t].m[1]], { roughness: t === 'chapa' || t === 'panel' ? 0.6 : 0.93 }) : mat(os ? mix(o.color, '#000', 0.38) : o.color, { roughness: 0.92 }), mM = mat(o.aluminio || '#2a2e33', { roughness: 0.42, metalness: 0.45 }), mV = mat(os ? '#a9c7d6' : '#d6e8f1', { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.24, depthWrite: false });
  const mE = mat(os ? '#b9c4cc' : '#ffffff', { roughness: 0.6, transparent: true, opacity: os ? 0.35 : 0.55, depthWrite: false }), mH = mat(os ? '#6b4e36' : '#9a7250', { roughness: 0.6 }), mR = mat('#5b656d', { roughness: 0.6, metalness: 0.5, transparent: true, opacity: 0.4, depthWrite: false });
  // con alguna cara pintada, la pared se arma cara por cara: cada tramo con su material y las puntas con el de la pared de al lado (así la esquina queda entera)
  const cA = o.caras, pinta = q => (q && acabado(q.m, q.c)) || mP0(), todaL = L => (L && L.length === 1 && L[0].d == null && L[0].h == null ? L[0] : null), punta = c => { const A = todaL(cA && cA.a), B = todaL(cA && cA.b); return c || (o.dentro > 0 ? B || A : A || B); };
  const pintada = (s0, s1, y0, y1) => { const G = new Map(), h = gr / 2, pt = (s, yy, n) => [a[0] + dx * s - dz * n, y + yy, a[1] + dz * s + dx * n], cua = (m, P, uv, n) => { const T = G.get(m) || G.set(m, { v: [], u: [], n: [] }).get(m); for (const i of [0, 1, 2, 0, 2, 3]) { T.v.push(...P[i]); T.u.push(...uv[i]); T.n.push(...n); } };
    for (const [L, k] of [[cA && cA.a, 1], [cA && cA.b, -1]]) for (const [q0, q1, q] of tramosCara(L, s0, s1)) { const m = !q && o.revoque && k === o.dentro ? mRe : pinta(q), n = o.fino ? Math.max(1, Math.ceil((q1 - q0) / 0.3)) : 1; for (let i = 0; i < n; i++) { let u0 = q0 + (q1 - q0) * i / n, u1 = q0 + (q1 - q0) * (i + 1) / n; if (k < 0) [u0, u1] = [u1, u0]; cua(m, [pt(u0, y0, k * h), pt(u1, y0, k * h), pt(u1, y1, k * h), pt(u0, y1, k * h)], [[k * u0, y0], [k * u1, y0], [k * u1, y1], [k * u0, y1]], [-dz * k, 0, dx * k]); } }
    const ini = pinta(punta(s0 < 0.1 ? o.capa0 : null)), fin = pinta(punta(s1 > len - 0.1 ? o.capa1 : null));
    cua(ini, [pt(s0, y0, -h), pt(s0, y0, h), pt(s0, y1, h), pt(s0, y1, -h)], [[0, y0], [gr, y0], [gr, y1], [0, y1]], [-dx, 0, -dz]); cua(fin, [pt(s1, y0, h), pt(s1, y0, -h), pt(s1, y1, -h), pt(s1, y1, h)], [[0, y0], [gr, y0], [gr, y1], [0, y1]], [dx, 0, dz]);
    const nn = o.fino ? Math.max(1, Math.ceil((s1 - s0) / 0.3)) : 1; for (let i = 0; i < nn; i++) { const u0 = s0 + (s1 - s0) * i / nn, u1 = s0 + (s1 - s0) * (i + 1) / nn; cua(mP0(), [pt(u0, y1, h), pt(u1, y1, h), pt(u1, y1, -h), pt(u0, y1, -h)], [[u0, 0], [u1, 0], [u1, gr], [u0, gr]], [0, 1, 0]); if (y0 > 0.01) cua(mP0(), [pt(u0, y0, -h), pt(u1, y0, -h), pt(u1, y0, h), pt(u0, y0, h)], [[u0, 0], [u1, 0], [u1, gr], [u0, gr]], [0, -1, 0]); }
    for (const [m, T] of G) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(T.v, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(T.u, 2)); const k = new THREE.Mesh(q, m); k.castShadow = k.receiveShadow = true; g.add(k); } };
  const mP0 = () => MUROS[t] ? acabado('muro-' + t, MUROS[t].pinta ? o.color : '') : mP;
  const seg = (s0, s1, y0, y1, m, gro = gr) => { if (s1 - s0 < 0.005 || y1 - y0 < 0.005) return; const macizo = m === mP; if (macizo && (cA || o.capa0)) { pintada(s0, s1, y0, y1); return; } if (macizo && MUROS[t]) m = matTex(texMuro(t), MUROS[t].pinta ? (os ? mix(o.color || '#eceeef', '#000', 0.38) : (o.color || '#eceeef')) : (os ? '#6f7478' : '#ffffff'), [(s1 - s0) / MUROS[t].m[0], (y1 - y0) / MUROS[t].m[1]], { roughness: t === 'chapa' || t === 'panel' ? 0.6 : 0.93 }); const k = new THREE.Mesh(CAJA, m); k.scale.set(s1 - s0, y1 - y0, gro); k.position.set(a[0] + dx * (s0 + s1) / 2, y + (y0 + y1) / 2, a[1] + dz * (s0 + s1) / 2); k.rotation.y = ang; k.castShadow = !m.transparent; k.receiveShadow = true; g.add(k);
    if (o.revoque && macizo) { const q = new THREE.Mesh(CAJA, mRe), off = (gro / 2 + 0.006) * o.dentro; q.scale.set(s1 - s0, y1 - y0, 0.012); q.position.copy(k.position); q.position.x -= dz * off; q.position.z += dx * off; q.rotation.y = ang; q.receiveShadow = true; g.add(q); } };   // la cara de adentro, pintada de otro color (ladrillo a la vista afuera, revoque adentro)
  const mRe = o.revoque ? mat(os ? mix(o.revoque, '#000', 0.38) : o.revoque, { roughness: 0.92 }) : null;
  const duro = (s0, s1, y0, y1) => { s0 = Math.max(0, s0); s1 = Math.min(len, s1); if (s1 - s0 > 0.02 && y1 - y0 > 0.3) segs.push([a[0] + dx * s0, a[1] + dz * s0, a[0] + dx * s1, a[1] + dz * s1, gr / 2, y + y0, y + y1]); };
  // (16/12) zócalo: una tabla de 7 cm al pie de la pared, del lado de adentro del recinto (solo en paredes de mampostería o yeso, y no con las paredes al ras)
  const zocalo = (s0, s1) => { if (!o.dentro || alto < 0.5 || t === 'media' || t === 'chapa' || t === 'panel' || s1 - s0 < 0.08) return; s0 = Math.max(0.02, s0); s1 = Math.min(len - 0.02, s1); if (s1 - s0 < 0.08) return;
    const off = gr / 2 + (o.revoque ? 0.018 : 0.006), nx = -dz * o.dentro, nz = dx * o.dentro, k = new THREE.Mesh(CAJA, mat(os ? '#8a8d90' : '#f5f5f2', { roughness: 0.45 })); k.scale.set(s1 - s0, 0.075, 0.012);
    k.position.set(a[0] + dx * (s0 + s1) / 2 + nx * off, y + 0.045 + 0.0375, a[1] + dz * (s0 + s1) / 2 + nz * off); k.rotation.y = ang; k.receiveShadow = true; k.userData.noChoca = true; g.add(k); };
  const lleno = (s0, s1) => { if (s1 - s0 < 0.01) return; duro(s0, s1, 0, real);
    if (t === 'vidrio') { seg(s0, s1, 0, 0.1, mM); seg(s0, s1, 0.1, alto - 0.06, mV, 0.03); seg(s0, s1, alto - 0.06, alto, mM); for (let q = Math.max(0, s0) + 1.2; q < s1 - 0.3; q += 1.2) seg(q - 0.02, q + 0.02, 0.1, alto - 0.06, mM);
      if (alto > 1.5) seg(s0, s1, 1.05, 1.3, mE, 0.034); }   // banda esmerilada a la altura de los ojos, como las divisiones de oficina de verdad
    else if (t === 'cortina') { const n = Math.max(1, Math.round((s1 - s0) / 2.2)), st = (s1 - s0) / n; seg(s0, s1, 0, 0.12, mM, 0.1); seg(s0, s1, 0.12, Math.max(0.13, alto - 0.06), mV, 0.03); seg(s0, s1, Math.max(0.12, alto - 0.06), alto, mM, 0.1);   // muro cortina: paños de 2,2 m entre parantes
      for (let i = 0; i <= n; i++) { const q = s0 + i * st; seg(q - 0.04, q + 0.04, 0.12, alto - 0.06, mM, 0.09); } }
    else if (t === 'reja') { seg(s0, s1, 0.05, alto - 0.05, mR, 0.02); seg(s0, s1, alto - 0.05, alto, mM); const n = Math.max(1, Math.round((s1 - s0) / 2.5)); for (let i = 0; i <= n; i++) { const q = s0 + (s1 - s0) * i / n; seg(q - 0.03, q + 0.03, 0, alto, mM, 0.06); } }
    else { seg(s0, s1, 0, alto, mP); zocalo(s0, s1); } };
  const A = (hs || []).map(h => ({ ...(ABERTURAS[h.k] || ABERTURAS.puerta), ...h, _o: h })).map(h => { const w = Math.min(h.w, len - 0.2), a0 = Math.min(Math.max(0.1, h.a), len - 0.1 - w); return { ...h, w, a0, a1: a0 + w }; }).filter(h => h.w > 0.3).sort((m, n) => m.a0 - n.a0);
  let s = o.e0 ? -gr / 2 : o.t0 || 0; for (const h of A) { if (h.a0 < s) continue; lleno(s, h.a0); s = h.a1; const y0 = Math.min(h.y || 0, alto), top = Math.min((h.y || 0) + h.h, alto);
    if (y0 > 0) seg(h.a0, h.a1, 0, y0, mP); if (h.y) duro(h.a0, h.a1, 0, h.y); if (top < alto) seg(h.a0, h.a1, top, alto, t === 'vidrio' ? mV : mP, t === 'vidrio' ? 0.03 : gr);
    if (top - y0 < (h.h < 0.6 ? 0.2 : 0.4) || h.acc) continue;   // la puerta con control de acceso trae su marco y su hoja; con las paredes al ras o cortadas por debajo no hay marco ni hoja
    if (dibujarAbertura(g, h, { x: a[0] + dx * h.a0, z: a[1] + dz * h.a0, dx, dz, ang, y: y + y0, H: top - y0, corte: (h.y || 0) + h.h > alto + 0.01 && alto < real - 0.01, gr, dentro: o.dentro, aluminio: o.aluminio, abierta: o.abierta ? o.abierta(h._o) : false, segs })) continue;
    const tinte = h.hc && (CON_HOJA.has(h.k) || h.k === 'paso') ? mat(os ? mix(h.hc, '#000000', 0.4) : h.hc, { roughness: 0.42, metalness: 0.1 }) : null, mF = tinte || mM;   // puerta pintada: la hoja y el marco del mismo color
    for (const q of [h.a0, h.a1]) seg(q - 0.035, q + 0.035, y0, top, mF, gr + 0.03); seg(h.a0, h.a1, top - 0.05, top, mF, gr + 0.03);
    if (h.k === 'ventana') { seg(h.a0, h.a1, y0, y0 + 0.05, mM, gr + 0.07); seg(h.a0 + 0.035, h.a1 - 0.035, y0 + 0.05, top - 0.05, mV, 0.025); seg((h.a0 + h.a1) / 2 - 0.02, (h.a0 + h.a1) / 2 + 0.02, y0 + 0.05, top - 0.05, mM, 0.04); }
    else if (h.k === 'porton') seg(h.a0, h.a1, top - 0.4, top - 0.05, mat('#b9bec3', { metalness: 0.6, roughness: 0.4 }), gr + 0.14);   // cortina enrollada arriba: portón abierto
    else if (h.k !== 'paso') { const ab = o.abierta ? o.abierta(h._o) : false, an = ab ? Math.PI / 2 : 0, lado = typeof ab === 'number' ? ab : o.dentro || 1, nx = -dz * lado, nz = dx * lado, c = Math.cos(an), sn = Math.sin(an);   // hojas cerradas; abiertas (con E, recorriendo) giran hacia el lado contrario de quien la abre
      if (!ab && segs) segs.push([a[0] + dx * h.a0, a[1] + dz * h.a0, a[0] + dx * h.a1, a[1] + dz * h.a1, gr / 2 + 0.03, y + y0, y + top, undefined, undefined, 'puerta']);   // la puerta cerrada no se atraviesa (el camino del clic sí la cuenta como paso: la abre al llegar)
      // la hoja: de madera, de aluminio y vidrio (marco, zócalo y paño) o de aluminio ciega, según la puerta o lo que diga la pared («hojas»)
      const hoja = (s0, w, sent) => { const ux = dx * sent * c + nx * sn, uz = dz * sent * c + nz * sn, H = top - y0 - 0.07, G = new THREE.Group(), th = h.k === 'vidrio' ? 'vidrio' : tinte ? 'pintada' : h.hoja || o.hojas || '';
        G.position.set(a[0] + dx * s0 + ux * w / 2, y + (y0 + top - 0.07) / 2 + 0.01, a[1] + dz * s0 + uz * w / 2); G.rotation.y = Math.atan2(-uz, ux); g.add(G);
        if (ab && segs) segs.push([a[0] + dx * s0, a[1] + dz * s0, a[0] + dx * s0 + ux * w, a[1] + dz * s0 + uz * w, 0.03, y + y0, y + top, undefined, undefined, 'hoja']);   // la hoja abierta también se choca: no se atraviesa
        const pz = (sx, sy, sz, px, py, m) => { const k = new THREE.Mesh(CAJA, m); k.scale.set(sx, sy, sz); k.position.set(px, py, 0); k.castShadow = !m.transparent; k.receiveShadow = true; G.add(k); };
        if (th === 'aluminio') { const b = 0.055; pz(w - 2 * b, H - 2 * b, 0.012, 0, 0, mV); for (const q of [-1, 1]) { pz(b, H, 0.045, q * (w - b) / 2, 0, mM); pz(w - 2 * b, b, 0.045, 0, q * (H - b) / 2, mM); } pz(w - 2 * b, 0.16, 0.045, 0, -H / 2 + b + 0.08, mM); }
        else pz(w, H, 0.04, 0, 0, tinte || (th === 'vidrio' ? mV : th === 'ciega' ? mat(mix(o.aluminio || '#2a2e33', '#ffffff', 0.14), { roughness: 0.4, metalness: 0.45 }) : mH)); if (h.visor && th !== 'vidrio' && th !== 'aluminio' && H > 1.6) visor(pz, w, H, 0, -H / 2, h.hc); if (H > 1.8 && (h.rotulo || h.cierra)) herraje(G, h, w, H);
        manija(G, w, (y0 + 1.0) - (y0 + top - 0.07) / 2 - 0.01, th === 'aluminio' || th === 'vidrio' ? 0.035 : 0.025); };
      if (h.k === 'doble') { hoja(h.a0 + 0.04, h.w / 2 - 0.05, 1); hoja(h.a1 - 0.04, h.w / 2 - 0.05, -1); } else if (h.sent) hoja(h.a1 - 0.04, h.w - 0.08, -1); else hoja(h.a0 + 0.04, h.w - 0.08, 1); } }
  lleno(s, len + (o.e1 ? gr / 2 : 0) - (o.t1 || 0)); }

// la punta de una pared que dobla queda en el mismo plano que una cara de la anterior: lleva la pintura de esa cara
function capaDe(p, i) { const P = p.pts, n = P.length, j = p.t === 'recinto' ? (i - 1 + n) % n : i - 1; if (j < 0) return null; const c = ((p.lados || {})[j] || {}).caras; if (!c) return null; const a = P[j], b = P[(j + 1) % n], d = P[(i + 1) % n], dx = d[0] - b[0], dz = d[1] - b[1], nx = -(b[1] - a[1]), nz = b[0] - a[0], L = nx * dx + nz * dz < 0 ? c.a : c.b;
  return L && L.length ? L[L.length - 1].h == null || L.length === 1 ? L[L.length - 1] : null : null; }
// ---------- zona: un velo tenue del color de la app que se puede tocar ----------
let MZONA = null, MZONA_K = ''; function matZona() { const k = acento() + oscuro(); if (MZONA && MZONA_K === k) return MZONA; MZONA_K = k;
  return MZONA = new THREE.MeshBasicMaterial({ color: acento(), transparent: true, opacity: oscuro() ? 0.08 : 0.1, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); }

// ---------- plano del lugar: la imagen del plano (captura, foto o exportación del CAD) acostada en el piso, a escala ----------
// De noche se invierte el claro y el oscuro sin perder el color de lo marcado: líneas claras sobre fondo oscuro. Cada imagen se prepara una vez por tema.
const TEXP = new Map();
function texPlano(src, os, listo) { let e = TEXP.get(src); if (!e) TEXP.set(src, e = {}); if (e[os]) return e[os];
  const t = e[os] = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const im = new Image(); im.onload = () => { let f = im;
    if (os) { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      for (let i = 0; i < a.length; i += 4) { const L = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2], k = 255 - 2 * L, cl = v => Math.max(0, Math.min(255, v + k)) * 0.72;
        a[i] = 19 + cl(a[i]); a[i + 1] = 21 + cl(a[i + 1]); a[i + 2] = 27 + cl(a[i + 2]); }
      x.putImageData(d, 0, 0); f = c; }
    t.image = f; t.needsUpdate = true; if (listo) listo(); };
  im.src = src; return t; }
// sin imagen todavía (la foto del catálogo): una hoja con grilla
const HOJA = {}; function hojaVacia(os) { if (HOJA[os]) return HOJA[os]; const c = document.createElement('canvas'); c.width = 512; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = os ? '#15171c' : '#f6f7f9'; x.fillRect(0, 0, 512, 320); x.strokeStyle = os ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.07)'; x.lineWidth = 2; for (let i = 32; i < 512; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 320); x.stroke(); } for (let i = 32; i < 320; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
  x.strokeStyle = os ? '#c9cdd6' : '#2b2e35'; x.lineWidth = 10; x.strokeRect(70, 60, 372, 200); x.lineWidth = 6; x.beginPath(); x.moveTo(250, 60); x.lineTo(250, 260); x.moveTo(250, 160); x.lineTo(442, 160); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return HOJA[os] = t; }

// ---------- puertas con control de acceso (Kliva) ----------
// La puerta dibujada como en un plano, pero en 3D: la hoja gira, el portón corre, el molinete gira y la barrera sube con el estado real de la puerta.
// En el piso, el giro punteado del color del estado, como en un plano de arquitectura. El lector tiene una luz: el color de la app en reposo,
// verde cuando alguien pasa, rojo si rechaza, ámbar si la puerta quedó abierta o la forzaron, gris si el equipo no responde.
// Lo que se mueve queda en g.userData.anima ({ o, eje, cerrado, abierto }) y lo que cambia de color en g.userData.luces: el motor lo anima sin rearmar.
export const ACCESOS = [['puerta', 'Puerta con lector'], ['doble', 'Puerta doble con lector'], ['vidrio', 'Puerta de vidrio con lector'], ['porton', 'Portón corredizo'], ['molinete', 'Molinete'], ['barrera', 'Barrera vehicular'], ['lector', 'Lector en la pared (la puerta ya está)']];
export const CERRADURAS = [['iman', 'Electroimán'], ['electrica', 'Cerradura eléctrica'], ['pestillo', 'Pestillo eléctrico (en el marco)'], ['ninguna', 'Sin cerradura']];
export const ACC = { puerta: { w: 0.9, h: 2.1 }, doble: { w: 1.6, h: 2.1 }, vidrio: { w: 0.9, h: 2.1 }, porton: { w: 6, h: 2.2 }, molinete: { w: 0.62, h: 1 }, barrera: { w: 4.5, h: 1.05 }, lector: { w: 0.12, h: 1.4 } };
export const LECTORES = [['tarjeta', 'Tarjeta (con teclado)'], ['facial', 'Facial (pantalla)'], ['placa', 'Placa: lector, botón de salida y llave de luz']];
export const claseAcceso = n => /molinete|torniquete/i.test(n) ? 'molinete' : /barrera/i.test(n) ? 'barrera' : /port[oó]n/i.test(n) ? 'porton' : /doble/i.test(n) ? 'doble' : 'puerta';
// color de cada estado: luz del lector y marcas del piso (de día un poco más oscuro, para leerse sobre un plano blanco)
export function colorAcceso(est) { const os = oscuro(); return { cerrada: acento(), abierta: os ? '#3ee08f' : '#0f9d58', pasa: os ? '#3ee08f' : '#0f9d58', rechazo: os ? '#ff6b61' : '#d93025', bloq: os ? '#ff6b61' : '#d93025', alerta: os ? '#ffbe3d' : '#c77700', caida: os ? '#7d8592' : '#8a919c', sin: os ? '#59606b' : '#a3a9b2' }[est] || acento(); }
// trazos punteados acostados en el piso a lo largo de una línea (el giro de la hoja, el recorrido del portón)
function punteado(pts, ancho, y, paso = 0.16, lleno = 0.09) { const v = [], ix = []; let resto = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * ancho / 2, nz = ux * ancho / 2;
    for (let s = resto; s < L; s += paso) { const e = Math.min(L, s + lleno), x0 = a[0] + ux * s, z0 = a[1] + uz * s, x1 = a[0] + ux * e, z1 = a[1] + uz * e, n = v.length / 3;
      v.push(x0 + nx, y, z0 + nz, x0 - nx, y, z0 - nz, x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz); ix.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
    resto = (paso - ((L - resto) % paso)) % paso; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix); return geo; }
const arco = (cx, cz, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cz - Math.sin(a) * r]; });
// el kit de una puerta con control: cerradura (electroimán arriba con su contraplaca en la hoja, cerradura en la hoja o pestillo en el marco),
// sensor magnético arriba, botón de salida y pulsador de emergencia del lado de adentro, cablecanal hasta el techo y, en una esclusa, la luz arriba del marco
// que se pone roja mientras la otra puerta está abierta. Adentro es z < 0 (el lector va afuera, en z > 0). Las medidas son las de los equipos de catálogo.
function kitPuerta(g, p, w, H, gr, giro, luces, luz, marco, techo) { const os = oscuro(), acero = mat('#b9bec4', { roughness: 0.3, metalness: 0.8 }), blanco = mat(os ? '#c9ccd0' : '#f3f4f2', { roughness: 0.5 }), zi = -gr / 2, cer = p.cerradura || 'iman', hoja = giro[giro.length - 1];
  if (cer === 'iman') { caja(g, w / 2 - 0.3, H - 0.085, zi - 0.045, w / 2 - 0.04, H - 0.03, zi - 0.005, acero); caja(g, w / 2 - 0.31, H - 0.03, zi - 0.05, w / 2 - 0.03, H - 0.022, zi, mat('#8a9097', { metalness: 0.7, roughness: 0.4 }));   // electroimán de 280 kg (250 × 48 × 26 mm) con su escuadra
    if (hoja) { const { o, s, lw } = hoja, x1 = s > 0 ? lw - 0.03 : -lw + 0.03; caja(o, Math.min(x1, x1 - s * 0.19), H - 0.14, -0.034, Math.max(x1, x1 - s * 0.19), H - 0.09, -0.022, acero); } }   // contraplaca atornillada a la hoja
  else if (cer === 'electrica' && hoja) { const { o, s, lw } = hoja, x = s > 0 ? lw - 0.05 : -lw + 0.05; caja(o, x - 0.018, 0.92, -0.04, x + 0.018, 1.14, 0.04, mat('#2a2d31', { roughness: 0.5, metalness: 0.4 })); caja(g, w / 2 - 0.012, 0.95, -0.03, w / 2 + 0.03, 1.12, 0.03, acero); }
  else if (cer === 'pestillo') caja(g, w / 2 + 0.005, 0.93, -0.025, w / 2 + 0.03, 1.15, 0.025, mat('#c8a24a', { metalness: 0.75, roughness: 0.35 }));   // pestillo eléctrico embutido en la jamba
  if (p.sensor !== false) { caja(g, w / 2 - 0.16, H - 0.02, zi - 0.03, w / 2 - 0.09, H - 0.004, zi - 0.012, blanco); if (hoja) { const { o, s, lw } = hoja, x = s > 0 ? lw - 0.125 : -lw + 0.125; caja(o, x - 0.03, H - 0.07, -0.032, x + 0.03, H - 0.056, -0.022, blanco); } }   // contacto magnético: la parte fija en el marco y el imán en la hoja
  const bx = w / 2 + 0.2, zb = zi - 0.012; if (p.boton !== false) { caja(g, bx - 0.043, 1.07, zb - 0.01, bx + 0.043, 1.156, zb + 0.004, acero); malla(g, CIL24, mat('#1f9d55', { roughness: 0.4 }), bx, 1.113, zb - 0.016, 0.026, 0.012, 0.026, false).rotation.x = Math.PI / 2; }   // botón de salida de acero inoxidable (86 × 86 mm)
  if (p.emergencia) { caja(g, bx - 0.045, 1.36, zb - 0.045, bx + 0.045, 1.45, zb, mat('#1f9d55', { roughness: 0.45 })); caja(g, bx - 0.03, 1.375, zb - 0.047, bx + 0.03, 1.435, zb - 0.044, mat('#e9f5ee', { roughness: 0.1, transparent: true, opacity: 0.8 })); }   // pulsador de emergencia verde con su vidrio
  if (techo) { const yb = p.emergencia ? 1.455 : 1.16; caja(g, bx - 0.011, yb, zb - 0.012, bx + 0.011, techo, zb + 0.004, blanco); caja(g, bx - 0.011, techo - 0.03, zb - 0.012, w / 2 - 0.05, techo - 0.008, zb + 0.004, blanco); }   // cablecanal blanco de 20 × 10 hasta arriba
  if (p.esclusa) for (const z of [gr / 2 + 0.025, zi - 0.025]) { caja(g, -0.07, H + 0.03, z - 0.012, 0.07, H + 0.1, z + 0.012, mat('#202327', { roughness: 0.5 })); const m = luz(); luces.push(m); caja(g, -0.055, H + 0.045, z - 0.016, 0.055, H + 0.085, z + 0.016, m); } }   // luz de paso de la esclusa, de los dos lados
function armarAcceso(p, ctx) { const g = new THREE.Group(), os = oscuro(), c = ACC[p.clase] ? p.clase : 'puerta', A = ACC[c], w = Math.max(0.4, p.ancho || A.w), H = A.h, v = (ctx.vivo && ctx.vivo(p)) || { estado: 'cerrada' };
  const col = colorAcceso(v.estado), luz = () => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6, roughness: 0.3 });
  const piso = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 });
  const velo = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: os ? 0.16 : 0.12, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 });
  const marco = mat(os ? '#17191d' : '#2b2e35', { roughness: 0.4, metalness: 0.45 }), claro = mat(os ? '#5b606b' : '#e4e6ea', { roughness: 0.55 }), vidrio = mat(os ? '#a9c7d6' : '#d6e8f1', { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false });
  const luces = [], gr = 0.15, alto = altoVista(c === 'porton' ? 2.5 : 2.6, ctx), muro = p.muro !== false && !p.enMuro && c !== 'barrera', pon = (geo, m) => { const k = new THREE.Mesh(geo, m); k.renderOrder = 2; g.add(k); return k; };
  // un lector: caja negra con su luz; de noche, con un halo chico
  const lector = (x, y, z, cara = 1) => { caja(g, x - 0.045, y - 0.07, z - 0.016, x + 0.045, y + 0.07, z + 0.016, negro()); const m = luz(); luces.push(m); malla(g, BOLA, m, x, y + 0.035, z + cara * 0.02, 0.026, 0.026, 0.026, false); if (os) luces.push(brillo(g, x, y + 0.035, z + cara * 0.06, 0.5, col, 0.55).material); };
  const pared = (x0, x1, m = mat(os ? '#5a5f68' : '#eceeef', { roughness: 0.92 }), a = alto) => { if (x1 - x0 > 0.02) caja(g, x0, 0, -gr / 2, x1, a, gr / 2, m); };
  const reja = mat('#5b656d', { roughness: 0.6, metalness: 0.5, transparent: true, opacity: 0.45, depthWrite: false });
  if (c === 'puerta' || c === 'doble' || c === 'vidrio') { const tinte = p.hc && c !== 'vidrio' ? mat(os ? mix(p.hc, '#000000', 0.4) : p.hc, { roughness: 0.42, metalness: 0.1 }) : null;
    if (muro) { pared(-w / 2 - 1.2, -w / 2 - 0.03); pared(w / 2 + 0.03, w / 2 + 1.2); if (alto > H + 0.05) caja(g, -w / 2, H, -gr / 2, w / 2, alto, gr / 2, mat(os ? '#5a5f68' : '#eceeef', { roughness: 0.92 })); }
    if (alto > 0.6) { for (const x of [-w / 2, w / 2]) caja(g, x - 0.035, 0, -gr / 2 - 0.015, x + 0.035, H, gr / 2 + 0.015, marco); caja(g, -w / 2 - 0.035, H - 0.05, -gr / 2 - 0.015, w / 2 + 0.035, H + 0.02, gr / 2 + 0.015, marco); }
    const hojas = c === 'doble' ? [[-w / 2 + 0.035, 1, w / 2 - 0.05], [w / 2 - 0.035, -1, w / 2 - 0.05]] : [[-w / 2 + 0.035, 1, w - 0.07]], giro = [];
    for (const [hx, s, lw] of hojas) { const o = new THREE.Group(); o.position.set(hx, 0, 0); g.add(o); const hh = Math.min(H - 0.04, Math.max(0.12, alto - 0.02));
      if (c === 'vidrio') { caja(o, s > 0 ? 0 : -lw, 0.02, -0.02, s > 0 ? lw : 0, hh, 0.02, vidrio, false); caja(o, s > 0 ? 0 : -lw, 0.02, -0.025, s > 0 ? lw : 0, 0.12, 0.025, marco); caja(o, s > 0 ? 0 : -lw, hh - 0.06, -0.025, s > 0 ? lw : 0, hh, 0.025, marco); }
      else caja(o, s > 0 ? 0 : -lw, 0.02, -0.022, s > 0 ? lw : 0, hh, 0.022, tinte || claro);
      if (p.visor && c !== 'vidrio' && hh > 1.6) visor((sx, sy, sz, px, py, m) => caja(o, px - sx / 2, py - sy / 2, -sz / 2, px + sx / 2, py + sy / 2, sz / 2, m, false), lw, hh, s * lw / 2, 0, p.hc); if (hh > 1.8 && c !== 'vidrio' && (p.rotulo || p.cierra)) herraje(o, p, lw, hh, s * lw / 2, 0);
      if (hh > 1.1) caja(o, s * (lw - 0.1) - 0.015, 0.98, -0.07, s * (lw - 0.1) + 0.015, 1.12, 0.07, marco);   // manija
      giro.push({ o, s, lw }); }
    // en el piso: el giro punteado de cada hoja y la zona de paso, como en el plano
    for (const { o, s, lw } of giro) { pon(punteado(arco(o.position.x, 0, lw, s > 0 ? 0 : Math.PI, s > 0 ? -1.4 : Math.PI + 1.4), 0.045, 0.05), piso);
      pon(new THREE.CircleGeometry(lw, 24, s > 0 ? 0 : Math.PI - 1.4, 1.4).rotateX(-Math.PI / 2).translate(o.position.x, 0.048, 0).scale(1, 1, -1), velo); }
    g.userData.anima = giro.map(({ o, s }) => ({ o, eje: 'ry', cerrado: 0, abierto: s * 1.35 }));
    const lx = w / 2 + 0.2; lector(lx, 1.15, gr / 2 + 0.02); if (p.lector === 'ambos') lector(lx, 1.15, -gr / 2 - 0.02, -1);
    if (alto > 1.6) kitPuerta(g, p, w, H, gr, giro, luces, luz, marco, (p.enMuro || muro) && alto > H + 0.2 ? alto : 0); }
  else if (c === 'lector') {
    // solo el lector, pegado a la pared (la puerta es del edificio o de la pared): el frente mira hacia z+
    const tl = p.tipoLector || 'tarjeta', acero = mat('#b9bec4', { roughness: 0.3, metalness: 0.8 }), m = luz(); luces.push(m);
    if (tl === 'facial') { caja(g, -0.055, 1.3, 0, 0.055, 1.56, 0.03, negro()); caja(g, -0.045, 1.36, 0.03, 0.045, 1.5, 0.033, mat('#16324a', { roughness: 0.15, metalness: 0.3, emissive: '#1d4f7a', emissiveIntensity: os ? 0.8 : 0.25 }), false); malla(g, BOLA, m, 0, 1.53, 0.032, 0.012, 0.012, 0.012, false); caja(g, -0.03, 1.31, 0.03, 0.03, 1.33, 0.034, m, false); }   // terminal facial (110 × 260 mm)
    else if (tl === 'placa') { caja(g, -0.16, 1.06, 0, 0.16, 1.2, 0.012, acero); caja(g, -0.145, 1.08, 0.012, -0.065, 1.18, 0.03, negro()); malla(g, BOLA, m, -0.105, 1.16, 0.031, 0.008, 0.008, 0.008, false);   // placa de acero: lector,
      const bt = new THREE.Mesh(CIL24, mat('#2f6fd6', { emissive: '#2f6fd6', emissiveIntensity: os ? 1.2 : 0.5, roughness: 0.3 })); bt.scale.set(0.034, 0.01, 0.034); bt.rotation.x = Math.PI / 2; bt.position.set(-0.005, 1.13, 0.016); g.add(bt);   // botón de salida sin contacto (luz azul)
      caja(g, 0.06, 1.075, 0.012, 0.15, 1.185, 0.022, mat(os ? '#c9ccd0' : '#f6f6f4', { roughness: 0.5 })); }   // y la llave de luz
    else { caja(g, -0.04, 1.28, 0, 0.04, 1.47, 0.03, negro()); caja(g, -0.03, 1.3, 0.03, 0.03, 1.37, 0.032, mat('#2a2e33', { roughness: 0.3 }), false); malla(g, BOLA, m, 0, 1.43, 0.032, 0.011, 0.011, 0.011, false); }   // lector de tarjeta con teclado
    if (os) luces.push(brillo(g, 0, 1.3, 0.08, 0.35, col, 0.45).material); g.userData.anima = []; }
  else if (c === 'porton') {
    // portón corredizo de reja: corre sobre su riel hacia la izquierda, por detrás del tramo de cerco
    if (muro) { const m = reja; caja(g, -w * 1.5 - 0.5, 0, -0.03, -w / 2 - 0.12, Math.min(alto, 2.3), 0.03, m); caja(g, w / 2 + 0.12, 0, -0.03, w / 2 + 1.4, Math.min(alto, 2.3), 0.03, m); for (const x of [-w * 1.5 - 0.5, -w / 2 - 0.12, w / 2 + 0.12, w / 2 + 1.4]) caja(g, x - 0.05, 0, -0.05, x + 0.05, Math.min(alto, 2.4), 0.05, marco); }
    const o = new THREE.Group(); g.add(o); const hp = Math.min(H, Math.max(0.2, alto - 0.05)), mm = mat(os ? '#3c414a' : '#4d545d', { roughness: 0.45, metalness: 0.6 });
    caja(o, -w / 2, 0.06, 0.07, w / 2, 0.14, 0.13, mm); caja(o, -w / 2, hp - 0.08, 0.07, w / 2, hp, 0.13, mm); for (let x = -w / 2; x <= w / 2 + 1e-3; x += 0.14) caja(o, x - 0.018, 0.06, 0.082, x + 0.018, hp, 0.118, mm, false);
    caja(g, w / 2 + 0.02, 0, 0.0, w / 2 + 0.16, Math.min(alto, 2.4), 0.2, marco);   // poste de llegada
    pon(punteado([[-w * 1.5, 0.1], [w / 2, 0.1]], 0.05, 0.05), piso); pon(new THREE.PlaneGeometry(w, 1.2).rotateX(-Math.PI / 2).translate(0, 0.048, 0.75), velo);
    g.userData.anima = [{ o, eje: 'x', cerrado: 0, abierto: -w * 0.97 }]; lector(w / 2 + 0.75, 1.15, 0.9); caja(g, w / 2 + 0.7, 0, 0.86, w / 2 + 0.8, 1.05, 0.94, marco); }
  else if (c === 'molinete') {
    // molinete de trípode: el gabinete a un lado, el rotor inclinado y tres brazos; cada pasada gira un tercio de vuelta
    const mm = mat(os ? '#8a919c' : '#c9ced4', { roughness: 0.3, metalness: 0.7 }), x0 = -w / 2;
    caja(g, x0 - 0.3, 0, -0.42, x0, 0.92, 0.42, mm); caja(g, x0 - 0.31, 0.92, -0.43, x0 + 0.01, 0.98, 0.43, marco);
    if (muro) { caja(g, w / 2, 0, -0.4, w / 2 + 0.05, 1.0, 0.4, vidrio, false); caja(g, w / 2, 0.98, -0.42, w / 2 + 0.06, 1.02, 0.42, marco); }
    const piv = new THREE.Group(), eje = new THREE.Vector3(1, -1, 0).normalize(); piv.position.set(x0 + 0.02, 0.86, 0); piv.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), eje); g.add(piv);
    const rot = new THREE.Group(); piv.add(rot); malla(rot, CIL24, mm, 0, 0.02, 0, 0.14, 0.08, 0.14);
    const d0 = new THREE.Vector3(1, 0, 0).applyQuaternion(piv.quaternion.clone().invert()), t0 = Math.atan2(d0.z, d0.x), L = w - 0.04;
    for (let k = 0; k < 3; k++) { const t = t0 + k * 2 * Math.PI / 3, d = new THREE.Vector3(Math.cos(t) * Math.SQRT1_2, Math.SQRT1_2, Math.sin(t) * Math.SQRT1_2), b = new THREE.Mesh(CIL, mm);
      b.scale.set(0.035, L, 0.035); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); b.position.copy(d).multiplyScalar(L / 2); b.castShadow = true; rot.add(b); }
    for (const z of [-0.45, 0.45]) pon(punteado([[x0, z], [w / 2, z]], 0.045, 0.05), piso); pon(new THREE.PlaneGeometry(w, 0.9).rotateX(-Math.PI / 2).translate(0, 0.048, 0), velo);
    g.userData.anima = [{ o: rot, eje: 'ry', cerrado: 0, vuelta: 2 * Math.PI / 3 }]; const m = luz(); luces.push(m); caja(g, x0 - 0.26, 0.985, 0.12, x0 - 0.04, 0.995, 0.34, m); if (os) luces.push(brillo(g, x0 - 0.15, 1.05, 0.23, 0.6, col, 0.5).material); }
  else {
    // barrera vehicular: columna, brazo a rayas que sube y la línea de frenado punteada en el piso
    const amarillo = mat('#e6b422', { roughness: 0.5 }), rojo = mat('#d0342c', { roughness: 0.5 }), blanco2 = mat('#f4f5f7', { roughness: 0.5 });
    caja(g, -w / 2 - 0.42, 0, -0.18, -w / 2 - 0.06, 1.05, 0.18, amarillo); caja(g, -w / 2 - 0.44, 1.05, -0.2, -w / 2 - 0.04, 1.1, 0.2, marco);
    const o = new THREE.Group(); o.position.set(-w / 2 - 0.12, 0.95, 0); g.add(o); for (let x = 0, i = 0; x < w + 0.1; x += 0.5, i++) caja(o, x, -0.04, -0.035, Math.min(w + 0.1, x + 0.5), 0.04, 0.035, i % 2 ? blanco2 : rojo);
    caja(g, w / 2 + 0.15, 0, -0.04, w / 2 + 0.23, 0.82, 0.04, marco); caja(g, w / 2 + 0.08, 0.82, -0.06, w / 2 + 0.3, 0.86, 0.06, marco);   // horquilla de apoyo
    pon(punteado([[-w / 2, 0.7], [w / 2, 0.7]], 0.08, 0.05, 0.4, 0.22), piso); pon(new THREE.PlaneGeometry(w, 2.8).rotateX(-Math.PI / 2).translate(0, 0.048, 1.4), velo);
    g.userData.anima = [{ o, eje: 'rz', cerrado: 0, abierto: 1.42 }]; caja(g, -w / 2 - 0.75, 0, 1.9, -w / 2 - 0.6, 1.0, 2.05, marco); lector(-w / 2 - 0.675, 1.1, 2.07); }
  g.userData.luces = luces; g.userData.pisos = [piso, velo]; g.userData.sinAplanar = true; return g; }

// ---------- tipos ----------
// ---------- entorno: qué hay en el piso de toda la escena (calles, playones, construcciones). Lo usan los cordones, las veredas, las esquinas y el pasto ----------
const FINO = !matchMedia('(pointer:coarse)').matches;
// talud de una playa en altura: de la cresta (altura F) baja hasta el pie a F·tal metros, apenas panzón arriba y tendido abajo. Lo usan el dibujo y la altura para caminar.
const PERFIL_TAL = [[0, 1, 0.8], [0.3, 0.74, 0.6], [0.62, 0.36, 0.34], [0.86, 0.1, 0.12], [1, 0, 0]];   // [avance hacia afuera, altura, tierra a la vista]
function talud(F, d, tal, k = 1) { if (!(F > 0) || !(tal > 0)) return 0; const a = d / (F * tal); if (a >= 1) return 0; for (let i = 1; i < PERFIL_TAL.length; i++) { const A = PERFIL_TAL[i - 1], B = PERFIL_TAL[i]; if (a <= B[0]) { const t = (a - A[0]) / (B[0] - A[0]); return k === 1 ? F * (A[1] + (B[1] - A[1]) * t) : A[2] + (B[2] - A[2]) * t; } } return 0; }
const dPL = (x, z, P) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const ax = P[i - 1][0], az = P[i - 1][1], bx = P[i][0] - ax, bz = P[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))), d = Math.hypot(x - ax - bx * t, z - az - bz * t); if (d < m) m = d; } return m; };
const enPoli = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const cajaDe = P => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [x0, z0, x1, z1]; };
// rango de una calle para ver cuál queda arriba donde se pisan: ruta > asfalto > hormigón > tierra; entre iguales, la más ancha (y, si empatan, una fija por su id)
function rangoCalle(p) { let h = 0; for (const ch of String(p.id || '')) h = (h * 31 + ch.charCodeAt(0)) % 97; return ({ ruta: 3, asfalto: 2, hormigon: 1, tierra: 0 }[p.tipo || 'asfalto'] ?? 2) * 3 + Math.min(2, (+p.ancho || 8) / 12) + h / 1000; }
// esquinas redondeadas donde una calle llega a otra o la cruza: un abanico de asfalto entre los dos bordes, con su arco
function esquinas(calles) { const out = [];
  const cerca = (pt, P) => { let m = null; for (let i = 1; i < P.length; i++) { const ax = P[i - 1][0], az = P[i - 1][1], bx = P[i][0] - ax, bz = P[i][1] - az, l = Math.hypot(bx, bz) || 1, t = Math.max(0, Math.min(1, ((pt[0] - ax) * bx + (pt[1] - az) * bz) / (l * l))), x = ax + bx * t, z = az + bz * t, d = Math.hypot(pt[0] - x, pt[1] - z);
      if (!m || d < m.d) m = { d, x, z, bx: bx / l, bz: bz / l, punta: (i === 1 && t * l < 1) || (i === P.length - 1 && (1 - t) * l < 1) }; } return m; };
  const una = (A, B, jx, jz, ax, az, bx, bz) => { for (const s of [1, -1]) { const nax = -az * s, naz = ax * s; let nbx = -bz, nbz = bx; if (nbx * ax + nbz * az < 0) { nbx = -nbx; nbz = -nbz; }
      const cr = ax * bz - az * bx; if (Math.abs(cr) < 0.64) return; const pax = jx + nax * A.h, paz = jz + naz * A.h, pbx = jx + nbx * B.h, pbz = jz + nbz * B.h;
      // jx,jz está sobre el eje de B: el borde de B del lado de A y el borde de A de cada costado se cortan en C
      const t = ((pbx - pax) * bz - (pbz - paz) * bx) / cr, cx = pax + ax * t, cz = paz + az * t, sg = Math.sign(bx * nax + bz * naz) || 1, ex = bx * sg, ez = bz * sg;
      const co = Math.max(-0.95, Math.min(0.95, ax * ex + az * ez)), th = Math.acos(co), r = Math.min(A.tipo === 'hormigon' || A.h >= 5 ? 9 : 4.5, A.h * 1.3, B.h * 1.6), d = r / Math.tan(th / 2), ll = Math.hypot(ax + ex, az + ez) || 1, ox = cx + (ax + ex) / ll * r / Math.sin(th / 2), oz = cz + (az + ez) / ll * r / Math.sin(th / 2);
      const p1 = [cx + ax * d, cz + az * d], p2 = [cx + ex * d, cz + ez * d]; let a1 = Math.atan2(p1[1] - oz, p1[0] - ox), a2 = Math.atan2(p2[1] - oz, p2[0] - ox); while (a2 - a1 > Math.PI) a2 -= Math.PI * 2; while (a2 - a1 < -Math.PI) a2 += Math.PI * 2;
      const arco = []; for (let i = 0; i <= 7; i++) { const a = a1 + (a2 - a1) * i / 7; arco.push([ox + Math.cos(a) * r, oz + Math.sin(a) * r]); }
      out.push({ de: A.id, c: [cx, cz], o: [ox, oz], arco, tri: [[cx, cz], p1, p2] }); } };
  for (const A of calles) for (const B of calles) { if (A === B || A.tipo === 'tierra' || B.tipo === 'tierra' || A.bb[0] > B.bb[2] || A.bb[2] < B.bb[0] || A.bb[1] > B.bb[3] || A.bb[3] < B.bb[1]) continue; const n = A.pts.length;
    for (const fin of [0, 1]) { const T0 = fin ? A.pts[n - 1] : A.pts[0], T1 = fin ? A.pts[n - 2] : A.pts[1], q = cerca(T0, B.pts); if (!q || q.punta || q.d > B.h + 0.8) continue; const l = Math.hypot(T1[0] - T0[0], T1[1] - T0[1]) || 1; una(A, B, q.x, q.z, (T1[0] - T0[0]) / l, (T1[1] - T0[1]) / l, q.bx, q.bz); }
    if (A.id < B.id) for (let i = 1; i < n; i++) for (let j = 1; j < B.pts.length; j++) { const p = A.pts[i - 1], p2 = A.pts[i], q = B.pts[j - 1], q2 = B.pts[j], rx = p2[0] - p[0], rz = p2[1] - p[1], sx = q2[0] - q[0], sz = q2[1] - q[1], den = rx * sz - rz * sx; if (Math.abs(den) < 1e-6) continue;
        const t = ((q[0] - p[0]) * sz - (q[1] - p[1]) * sx) / den, u = ((q[0] - p[0]) * rz - (q[1] - p[1]) * rx) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const lr = Math.hypot(rx, rz), ls = Math.hypot(sx, sz), jx = p[0] + rx * t, jz = p[1] + rz * t;
        // solo cruces de verdad: lejos de las puntas de las dos calles
        if (Math.hypot(jx - A.pts[0][0], jz - A.pts[0][1]) < B.h + 2 || Math.hypot(jx - A.pts[n - 1][0], jz - A.pts[n - 1][1]) < B.h + 2 || Math.hypot(jx - B.pts[0][0], jz - B.pts[0][1]) < A.h + 2 || Math.hypot(jx - B.pts[B.pts.length - 1][0], jz - B.pts[B.pts.length - 1][1]) < A.h + 2) continue;
        una(A, B, jx, jz, rx / lr, rz / lr, sx / ls, sz / ls); una(A, B, jx, jz, -rx / lr, -rz / lr, sx / ls, sz / ls); } }
  return out; }
let ENT = null;
// playa en pendiente: sube en línea recta hasta «subeAlto» metros en el lado elegido (0 en el lado opuesto)
const RUMBO = { oeste: [-1, 0], este: [1, 0], norte: [0, -1], sur: [0, 1] };
export function cotaDe(p) { const r = RUMBO[p.sube], A = +p.subeAlto; if (!r || !(A > 0) || !p.pts || p.pts.length < 3) return null; let a = 1e9, b = -1e9; for (const [x, z] of p.pts) { const v = x * r[0] + z * r[1]; if (v < a) a = v; if (v > b) b = v; }
  const L = Math.max(1, b - a); return (x, z) => Math.max(0, Math.min(A, A * ((x * r[0] + z * r[1]) - a) / L)); }
// relieve pintado con el pincel de terreno (como en Los Sims): alturas en las esquinas de una grilla de 2 m, guardadas solo donde no son cero.
// La grilla arranca en x, z de la pieza; entre esquinas la altura se interpola. Se pisa, se camina y las cosas se apoyan encima, como en la loma.
export function relieveDe(p) { const A = p.alt; if (!A) return null; const c = p.celda || 2, ox = p.x || 0, oz = p.z || 0; let i0 = 1e9, j0 = 1e9, i1 = -1e9, j1 = -1e9, n = 0;
  for (const k in A) { if (!(A[k] > 0)) continue; const s = k.indexOf(','), i = +k.slice(0, s), j = +k.slice(s + 1); n++; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
  if (!n) return null; const h = (i, j) => A[i + ',' + j] || 0;
  const f = (x, z) => { const u = (x - ox) / c, v = (z - oz) / c, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  return { f, h, c, ox, oz, i0, j0, i1, j1, bb: [ox + (i0 - 1) * c, oz + (j0 - 1) * c, ox + (i1 + 1) * c, oz + (j1 + 1) * c] }; }
// franja a lo largo de una línea con varias columnas a lo ancho: cols(i) da [[desplazamiento, tierra], …] (la tierra es cuánto barro se ve en ese borde)
function franja(P, cols, y) { const v = [], uv = [], t = [], ix = []; let nC = 0;
  for (let i = 0; i < P.length; i++) { const A = P[Math.max(0, i - 1)], B = P[Math.min(P.length - 1, i + 1)]; let dx = B[0] - A[0], dz = B[1] - A[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const C = cols(i); nC = C.length;
    for (const [d, k] of C) { const x = P[i][0] - dz * d, z = P[i][1] + dx * d; v.push(x, y, z); uv.push(x, -z); t.push(k); } }
  for (let i = 1; i < P.length; i++) for (let c = 0; c < nC - 1; c++) { const a = (i - 1) * nC + c, b = i * nC + c; ix.push(a, a + 1, b, a + 1, b + 1, b); }   // de frente hacia arriba (el agua se ve de un solo lado)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('tierra', new THREE.Float32BufferAttribute(t, 1)); geo.setIndex(ix);
  const nr = new Float32Array(v.length); for (let i = 1; i < nr.length; i += 3) nr[i] = 1; geo.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); geo.computeBoundingSphere(); return geo; }
let JUNCO = null, PIEDRA = null, TEX_HUELLA = null;
// los jacks de una toma o un puesto: «A01 A02», «A01, A02» o «A01-A04» (rango)
export function jacksDe(p) { const out = []; for (const t of String(p.jacks || '').split(/[\s,;]+/)) { if (!t) continue; const m = t.match(/^([A-Za-z]*)(\d+)-([A-Za-z]*)(\d+)$/); if (m && m[1] === (m[3] || m[1]) && +m[4] >= +m[2] && +m[4] - +m[2] < 48) { for (let i = +m[2]; i <= +m[4]; i++) out.push(m[1] + String(i).padStart(m[2].length, '0')); } else out.push(t); } return out; }
// la plaqueta: blanca, con un jack oscuro por boca y los códigos impresos arriba (de frente hacia +z)
function placa(J, n) { const g = new THREE.Group(), cols = n <= 2 ? n : n <= 4 ? 2 : 3, filas = Math.ceil(n / cols), w = 0.04 + cols * 0.03, h = 0.07 + filas * 0.03;
  caja(g, -w / 2, -h / 2, -0.006, w / 2, h / 2, 0.006, mat('#f6f6f3', { roughness: 0.4 }), false);
  for (let i = 0; i < n; i++) { const c = i % cols, f = Math.floor(i / cols), x = -w / 2 + 0.02 + 0.03 * c + 0.015, y = h / 2 - 0.05 - f * 0.03; caja(g, x - 0.008, y - 0.007, 0.004, x + 0.008, y + 0.007, 0.008, mat('#1f2326', { roughness: 0.5 }), false); }
  if (J.length) { const t = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.008, 0.022), new THREE.MeshBasicMaterial({ map: textoTex(J.join(' '), '#ffffff', '#1d3f8f', 512, 96), transparent: false })); t.position.set(0, h / 2 - 0.018, 0.0065); g.add(t); }
  return g; }
// loma o terraplén de pasto o tierra: sube desde el borde con la ladera pedida. «loma» es redondeada y algo despareja; «meseta» queda plana arriba
export function lomaDe(p) { const A = +p.alto, P = p.pts; if (!(A > 0) || !P || P.length < 3) return null; const C = [...P, P[0]], bb = cajaDe(P), nat = p.forma !== 'meseta'; let w = Math.max(0.5, A * (+p.talud || 2));
  if (nat) { let dm = 0; for (let i = 1; i < 18; i++) for (let j = 1; j < 18; j++) { const x = bb[0] + (bb[2] - bb[0]) * i / 18, z = bb[1] + (bb[3] - bb[1]) * j / 18; if (enPoli(x, z, P)) dm = Math.max(dm, dPL(x, z, C)); } w = Math.max(w, dm * 0.9); }
  const s0 = (semilla(p) % 628) / 100;
  return (x, z) => { if (x < bb[0] || x > bb[2] || z < bb[1] || z > bb[3] || !enPoli(x, z, P)) return 0; const t = Math.min(1, dPL(x, z, C) / w), s = t * t * (3 - 2 * t);
    return A * s * (nat ? 1 + 0.06 * Math.sin(x * 0.13 + s0) * Math.cos(z * 0.11 - s0) + 0.03 * Math.sin((x - z) * 0.37 + s0) : 1); }; }
// cajones de un piso de estacionamiento: filas dobles de 5 m de fondo, cajones de 2,5 m y un pasillo de 6 m entre filas (franjas de 16 m, fijas en el mundo).
// Cuenta solo los cajones que entran enteros en lo pintado, así el número es lo que de verdad entra.
export function cajones(p) { const c = p.celda || 5, ox = p.x || 0, oz = p.z || 0, S = new Set((p.celdas || []).map(q => q[0] + ',' + q[1])), rayas = []; let n = 0;
  const pintado = (x, z) => S.has(Math.floor((x - ox) / c) + ',' + Math.floor((z - oz) / c)), lleno = (x0, z0, x1, z1) => pintado(x0 + 0.05, z0 + 0.05) && pintado(x1 - 0.05, z0 + 0.05) && pintado(x0 + 0.05, z1 - 0.05) && pintado(x1 - 0.05, z1 - 0.05);
  if (!S.size) return { n, rayas }; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const q of p.celdas) { x0 = Math.min(x0, q[0]); z0 = Math.min(z0, q[1]); x1 = Math.max(x1, q[0]); z1 = Math.max(z1, q[1]); }
  x0 = x0 * c + ox; z0 = z0 * c + oz; x1 = (x1 + 1) * c + ox; z1 = (z1 + 1) * c + oz; if ((x1 - x0) * (z1 - z0) > 4e6) return { n: Math.floor((p.celdas.length * c * c) / 25), rayas };
  for (let zb = Math.floor(z0 / 16) * 16; zb < z1; zb += 16) for (const [za, zz] of [[zb, zb + 5], [zb + 11, zb + 16]]) for (let x = Math.floor(x0 / 2.5) * 2.5; x < x1; x += 2.5) {
    if (!lleno(x, za, x + 2.5, zz)) continue; n++; rayas.push([x, za, x, zz], [x + 2.5, za, x + 2.5, zz]); rayas.push(za === zb ? [x, zz, x + 2.5, zz] : [x, za, x + 2.5, za]); }
  return { n, rayas }; }
// altura del terreno en un punto (playas en pendiente con su talud, y lomas): para apoyar piezas y para caminar
export const cotaEn = (x, z) => ENT ? ENT.cota(x, z) : 0;
function entorno(ctx) { const L = ctx && ctx.piezas ? ctx.piezas() : null; if (!L) return null; let f = '' + L.length;
  for (const p of L) f += p.t === 'relieve' ? '|r' + p.id + (p.v | 0) + ',' + Math.round(p.x || 0) + ',' + Math.round(p.z || 0) : p.pts && p.pts.length ? '|' + p.id + p.pts.length + Math.round(p.pts[0][0]) + Math.round(p.pts[p.pts.length - 1][1]) + (p.ancho || '') + (p.mat || '') + (p.tipo || '') + (p.t === 'playa' ? '' + (p.sube || '') + (p.subeAlto || '') + (p.talud || '') : p.t === 'loma' ? '' + (p.alto || '') + (p.talud || '') + (p.forma || '') + (p.semilla || '') : '') : p.x != null ? '|' + Math.round(p.x) + ',' + Math.round(p.z) + (p.ancho || '') + (p.r ? Math.round(p.r * 10) : '') : '';
  if (ENT && ENT.f === f) return ENT; const calles = [], rot = [], duros = [], otros = [], cajas = [], playas = [];
  for (const p of L) { const T = TIPOS[p.t]; if (!T) continue; const d = { ...T.def, ...p };
    if (p.t === 'playa' && p.pts && p.pts.length > 2) { playas.push({ id: p.id, pts: p.pts, bb: cajaDe(p.pts), f: cotaDe(d), tal: +d.talud || 0, m: (+d.talud || 0) * (+d.subeAlto || 0) }); continue; }
    if (p.t === 'loma' && p.pts && p.pts.length > 2) { playas.push({ id: p.id, pts: p.pts, bb: cajaDe(p.pts), f: lomaDe(d), loma: true }); continue; }
    if (p.t === 'relieve') { const R = relieveDe(d); if (R) { const b = R.bb; playas.push({ id: p.id, pts: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], bb: b, f: R.f, loma: true }); } continue; }
    if (p.t === 'calle' && p.guia) continue; if (p.t === 'calle' && p.pts && p.pts.length > 1) { const b = cajaDe(p.pts), h = d.ancho / 2; calles.push({ id: p.id, pts: p.pts, h, tipo: d.tipo, rk: rangoCalle(d), bb: [b[0] - h - 9, b[1] - h - 9, b[2] + h + 9, b[3] + h + 9] }); }
    else if (p.t === 'rotonda' && !p.guia) rot.push([p.x, p.z, d.radio + 0.4]);
    else if ((p.t === 'terreno' || p.t === 'recinto') && p.pts && p.pts.length > 2) { const o = { id: p.id, pts: p.pts, bb: cajaDe(p.pts), huecos: p.huecos }; if (p.t === 'recinto' || !/pasto|monte|cultivo/.test(d.mat)) (/hormigon|asfalto/.test(d.mat) ? duros : otros).push(o); }
    else if (p.x != null && (p.t === 'estacionamiento' || (d.ancho && d.fondo))) { const hw = p.t === 'estacionamiento' ? (d.columnas * 2.6 + 1) / 2 : d.ancho / 2, hd = p.t === 'estacionamiento' ? (d.filas * 5.2 + 1) / 2 : d.fondo / 2; cajas.push({ x: p.x, z: p.z, c: Math.cos(p.r || 0), s: Math.sin(p.r || 0), hw, hd, R: Math.hypot(hw, hd) }); } }
  const esq = esquinas(calles), enPolis = (x, z, l, salvo) => { for (const o of l) if (o.id !== salvo && x >= o.bb[0] && x <= o.bb[2] && z >= o.bb[1] && z <= o.bb[3] && enPoli(x, z, o.pts) && !(o.huecos && o.huecos.some(h => enPoli(x, z, h)))) return true; return false; };
  ENT = { f, calles, rot, duros, otros, cajas, esq, enPolis, playas,
    playa(x, z, m = 0) { for (const o of playas) if (!o.loma && x >= o.bb[0] - m && x <= o.bb[2] + m && z >= o.bb[1] - m && z <= o.bb[3] + m && (enPoli(x, z, o.pts) || (m && dPL(x, z, [...o.pts, o.pts[0]]) < m))) return o; return null; },
    cota(x, z) { let y = 0; for (const o of playas) { if (!o.f) continue; const m = o.m || 0; if (x < o.bb[0] - m || x > o.bb[2] + m || z < o.bb[1] - m || z > o.bb[3] + m) continue;
        if (enPoli(x, z, o.pts)) y = Math.max(y, o.f(x, z)); else if (o.tal) y = Math.max(y, talud(o.f(x, z), dPL(x, z, o.ring || (o.ring = [...o.pts, o.pts[0]])), o.tal)); } return y; },
    enCalle(x, z, salvo, m = 0) { for (const c of calles) { if (c.id === salvo || x < c.bb[0] || x > c.bb[2] || z < c.bb[1] || z > c.bb[3]) continue; if (dPL(x, z, c.pts) < c.h + m) return true; } for (const r of rot) if (Math.hypot(x - r[0], z - r[1]) < r[2] + m) return true; return false; },
    enCaja(x, z, m = 0) { for (const k of cajas) { const dx = x - k.x, dz = z - k.z; if (Math.abs(dx) > k.R + m || Math.abs(dz) > k.R + m) continue; if (Math.abs(k.c * dx - k.s * dz) < k.hw + m && Math.abs(k.s * dx + k.c * dz) < k.hd + m) return true; } return false; },
    enEsq(x, z) { for (const e of esq) if (Math.abs(x - e.c[0]) < 12 && Math.abs(z - e.c[1]) < 12 && (enPoli(x, z, e.tri) || dPL(x, z, [e.tri[1], e.tri[0], e.tri[2]]) < 0.4)) return true; return false; },
    duro(x, z, salvo) { return this.enCalle(x, z, salvo, 0.05) || this.enEsq(x, z) || enPolis(x, z, duros) || this.enCaja(x, z, 0.15); } };
  return ENT; }
// tramos de una línea (muestreada cada `paso`) que quedan libres según `ok`
function tramosLibres(pts, paso, ok) { const out = []; let run = []; for (const q of aLoLargo(pts, paso)) { if (ok(q[0], q[1])) run.push([q[0], q[1]]); else { if (run.length > 1) out.push(run); run = []; } } if (run.length > 1) out.push(run); return out; }
const conUV = (geo, inv) => { const n = geo.attributes.position.count; if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); else if (inv) { const u = geo.attributes.uv; for (let i = 0; i < n; i++) u.setX(i, 1 - u.getX(i)); } return geo; };
// textura de baldosas de vereda y degradé de la mugre que se junta contra el cordón
let TEX_VER = null, TEX_ORI = null; const MAT_ORI = {};
function texVereda() { if (TEX_VER) return TEX_VER; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = azar(77); x.fillStyle = '#c8c6c0'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 196 + Math.floor(R() * 22); x.fillStyle = `rgb(${v},${v - 2},${v - 7})`; x.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); }
  for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.06})`; x.fillRect(R() * 256, R() * 256, 2, 2); } x.strokeStyle = 'rgba(60,58,54,.55)'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); }
  TEX_VER = new THREE.CanvasTexture(c); TEX_VER.wrapS = TEX_VER.wrapT = THREE.RepeatWrapping; TEX_VER.colorSpace = THREE.SRGBColorSpace; TEX_VER.anisotropy = 8; return TEX_VER; }
function matOrilla() { if (!TEX_ORI) { const c = document.createElement('canvas'); c.width = 64; c.height = 4; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#737373'); g.addColorStop(1, '#000000'); x.fillStyle = g; x.fillRect(0, 0, 64, 4); TEX_ORI = new THREE.CanvasTexture(c); }
  const os = oscuro(); if (!MAT_ORI[os]) MAT_ORI[os] = new THREE.MeshStandardMaterial({ color: '#1c1a17', alphaMap: TEX_ORI, transparent: true, opacity: os ? 0.3 : 0.26, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -7 }); return MAT_ORI[os]; }
// cordón, vereda, mugre de la orilla y esquinas de una calle. borde: 'auto' (cordón solo donde la calle da al pasto o a la tierra), 'vereda' (cordón y vereda), 'no'
function bordesDeCalle(g, p, ctx, y, mc) { const E = entorno(ctx); if (!E || p.tipo === 'tierra') return; const sinCordon = p.borde === 'no' || p.tipo === 'ruta'; const h = p.ancho / 2, os = oscuro(), cord = [], ver = [], ori = [], fan = [];
  const fijo = p.borde && p.borde !== 'auto', ok = fijo ? (x, z) => !(E.enCalle(x, z, p.id, 0.05) || E.enEsq(x, z) || E.enCaja(x, z, 0.15)) : (x, z) => !E.duro(x, z, p.id), okV = (x, z) => ok(x, z) && !E.enPolis(x, z, E.otros);
  const tiraCordon = (run, s) => { cord.push(conUV(cinta(run, 0.16, 0.15)), conUV(cintaVertical(offset(run, -s * 0.08), 0.15, 0.075))); ori.push(conUV(cinta(offset(run, -s * 0.55), 0.95, y + 0.004), s < 0)); };
  if (!sinCordon) for (const s of [1, -1]) { const linea = offset(p.pts, s * (h + 0.08));
    for (const run of tramosLibres(linea, 1.5, ok)) { tiraCordon(run, s);
      if (p.borde === 'vereda' || p.borde === (s > 0 ? 'vereda-izq' : 'vereda-der')) for (const rv of tramosLibres(offset(run, s * 1.92), 1.5, okV)) { ver.push(conUV(cinta(offset(rv, -s * 0.92), 1.84, 0.15))); cord.push(conUV(cintaVertical(rv, 0.15, 0.075))); } } }
  // esquinas de esta calle con las que cruza
  for (const e of E.esq) { if (e.de !== p.id || E.enCaja(e.o[0], e.o[1], 0.3) || E.enCalle(e.o[0], e.o[1], null, -0.3)) continue; const conCordon = !sinCordon && (fijo || !E.enPolis(e.o[0], e.o[1], E.duros)); const v = [e.c[0], y + 0.002, e.c[1]], uv = [e.c[0] / p.ancho, e.c[1]], ix = []; const a1 = e.arco[0], a2 = e.arco[1], arriba = (a1[1] - e.c[1]) * (a2[0] - e.c[0]) - (a1[0] - e.c[0]) * (a2[1] - e.c[1]) > 0; e.arco.forEach((q, i) => { v.push(q[0], y + 0.002, q[1]); uv.push(q[0] / p.ancho, q[1]); if (i) arriba ? ix.push(0, i, i + 1) : ix.push(0, i + 1, i); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); geo.setIndex(ix); fan.push(geo);
    const afuera = e.arco.map(q => { const dx = q[0] - e.o[0], dz = q[1] - e.o[1], l = Math.hypot(dx, dz) || 1; return [q[0] - dx / l * 0.08, q[1] - dz / l * 0.08]; }); if (conCordon) cord.push(conUV(cinta(afuera, 0.16, 0.15)), conUV(cintaVertical(e.arco, 0.15, 0.075))); }
  const pon = (lista, m, cast) => { if (!lista.length) return; const k = new THREE.Mesh(mergeGeometries(lista), m); k.castShadow = !!cast; k.receiveShadow = true; k.userData.noChoca = true; k.userData.noPica = true; g.add(k); lista.forEach(q => q.dispose()); };
  pon(fan, mc);
  pon(cord, mat(os ? '#5b6066' : '#cfccc4', { roughness: 0.9, side: THREE.DoubleSide }), true); pon(ori, matOrilla());
  if (ver.length) { const t = texVereda().clone(); t.needsUpdate = true; t.repeat.set(1.84 / 1.6, 1 / 1.6); pon(ver, new THREE.MeshStandardMaterial({ map: t, color: os ? '#6a7078' : '#ffffff', roughness: 0.93 }), false); } }

// ---------- vegetación ----------
// perfil New Jersey (ancho 1, alto 1, largo 1 en z): base ancha, quiebre a un tercio y lomo angosto
const JERSEY = (() => { const V = (a, b) => new THREE.Vector2(a, b), g = new THREE.ExtrudeGeometry(new THREE.Shape([V(-0.5, 0), V(0.5, 0), V(0.5, 0.1), V(0.22, 0.32), V(0.14, 1), V(-0.14, 1), V(-0.22, 0.32), V(-0.5, 0.1)]), { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; })();
const V_PASTO = ['#86a565', '#7b9b5c', '#93b072', '#6f9153', '#a3b97c'];
// pasto con vida: matas y algún arbusto donde el terreno es pasto y no hay calle, playón ni construcción encima
function matas(g, p, ctx) { const E = entorno(ctx), bb = cajaDe(p.pts), A = Math.abs(areaSig(p.pts)); if (A < 40) return; const R = azar(semilla(p)), monte = p.mat === 'monte', nM = Math.min(FINO ? 9000 : 700, Math.round(A / (monte ? 5 : 1.6))), nB = Math.min(FINO ? 60 : 16, Math.round(A / (monte ? 150 : 520)));
  const libre = (x, z, m) => enPoli(x, z, p.pts) && !(E && (E.enCalle(x, z, null, m) || E.enPolis(x, z, E.duros) || E.enPolis(x, z, E.otros) || E.enCaja(x, z, m)));
  // en un campo grande las matas sueltas se pierden: tres de cada cuatro van cerca de las calles, que es donde se mira
  const punto = () => { if (A > 40000 && E && E.calles.length && R() < 0.75) { const c = E.calles[(R() * E.calles.length) | 0], i = 1 + ((R() * (c.pts.length - 1)) | 0), a = c.pts[i - 1], b = c.pts[i], t = R(), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, o = (c.h + 2.6 + R() * R() * 26) * (R() < 0.5 ? 1 : -1); return [a[0] + dx * t - dz / l * o, a[1] + dz * t + dx / l * o]; } return [bb[0] + R() * (bb[2] - bb[0]), bb[1] + R() * (bb[3] - bb[1])]; };
  const ma = [], ar = [], os = oscuro(); for (let i = 0, k = 0; i < nM * 3 && k < nM; i++) { const [x, z] = punto(); if (!libre(x, z, 2.4)) continue; k++; const s = 0.7 + R() * 0.8; ma.push({ x, y: 0.02, z, r: R() * 6.3, k: s * 1.25, ky: s * (monte ? 0.7 + R() * 0.7 : 0.38 + R() * 0.3), c: V_PASTO[(R() * V_PASTO.length) | 0] }); }
  for (const lm of pasto(g, ma, os)) { lm.userData.noChoca = lm.userData.noPica = true; lm.raycast = () => {}; }
  for (let i = 0, k = 0; i < nB * 4 && k < nB; i++) { const [x, z] = punto(); if (!libre(x, z, 4)) continue; k++; ar.push([x, z, 'arbusto', 0.7 + R() * 0.9]); }
  if (ar.length) { const n0 = g.children.length; arbolado(g, ar); for (let i = n0; i < g.children.length; i++) { g.children[i].userData.noChoca = g.children[i].userData.noPica = true; g.children[i].raycast = () => {}; } } }
// autos de verdad en los estacionamientos: los modelos del catálogo (los mismos de la pieza «Vehículo»), todos los de un modelo en un solo dibujo
const MAT_AUTO = {}, AUTOS = new Map(), MOD_AUTO = ['suv', 'toro', 'fiorino', 'bipper', 'suv', 'eq7'];
function autoGeo(ctx, id) { if (!AUTOS.has(id)) AUTOS.set(id, ctx.modelo('vehiculos', id).then(r => { if (!r) return null; const G = { pintura: [], vidrio: [], brillo: [], resto: [] }; r.escena.updateMatrixWorld(true);
    r.escena.traverse(k => { if (!k.isMesh || !k.geometry.attributes.position) return; const m = [].concat(k.material)[0], g2 = k.geometry.clone().applyMatrix4(k.matrixWorld); for (const a of Object.keys(g2.attributes)) if (a !== 'position' && a !== 'normal') g2.deleteAttribute(a); if (!g2.attributes.normal) g2.computeVertexNormals();
      // brillo: llantas, cromados, faros y stop (metal pulido con su color); resto: gomas, plásticos y patente (mate)
      const d = m.name === 'pintura' ? 'pintura' : m.name === 'vidrio' ? 'vidrio' : /^(llanta|cromo|faro|stop)$/.test(m.name) ? 'brillo' : 'resto'; if (d === 'resto' || d === 'brillo') { const n = g2.attributes.position.count, col = new Float32Array(n * 3), c = m.color || new THREE.Color('#888'); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g2.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
      G[d].push(g2); });
    const une = l => { if (!l.length) return null; const todos = l.every(q => q.index); return mergeGeometries(todos ? l : l.map(q => q.index ? q.toNonIndexed() : q)); };
    return { pintura: une(G.pintura), vidrio: une(G.vidrio), brillo: une(G.brillo), resto: une(G.resto), it: r.it }; }).catch(() => null)); return AUTOS.get(id); }

// cordón alrededor de un terreno (canteros e islas) y de sus huecos
// contorno cerrado corrido hacia adentro (la franja de hormigón de un cantero o de la isla de una rotonda)
function adentro(pts, d) { const n = pts.length; let A = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const s = A > 0 ? 1 : -1;
  return pts.map((c, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [c[0] - (b[1] - a[1]) / l * d * s, c[1] + (b[0] - a[0]) / l * d * s]; }); }
// hormigón de calzada: el mismo hormigón, más claro y con manchas suaves y grandes de uso (sin dibujo que se repita ni cuadriculado:
// la única grilla del piso es la del editor). Va en el propio material, sin capas encima.
const CALZ = new Map();
function calzadaReal(base) { let m = CALZ.get(base.uuid); if (m) return m; m = base.clone();
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n{ vec4 fino = texture2D( map, vMapUv ); vec4 prom = texture2D( map, vMapUv, 12.0 ); fino.rgb = mix( prom.rgb, fino.rgb, 0.34 );\n float ma = texture2D( map, vMapUv * 0.047 + vec2( 0.31, 0.17 ), 1.0 ).g - prom.g; float mb = texture2D( map, vMapUv.yx * 0.013 + vec2( 0.11, 0.63 ) ).r - prom.r;\n fino.rgb *= clamp( 1.0 + 0.28 * ma + 0.38 * mb, 0.93, 1.05 ); diffuseColor *= fino; }\n#endif'); };
  m.customProgramCacheKey = () => 'calzada3'; CALZ.set(base.uuid, m); return m; }
// borde de una isla: cordón ancho de hormigón con caída (bajo del lado de la calle, alto del lado del pasto) y, si se pide, flechas blancas
// con el sentido de giro, como en una rotonda. afuera y adentro son el mismo contorno, punto a punto.
function bordeIsla(g, afuera, adentro, y0, y1, flechas, po) { const n = afuera.length, v = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const a = afuera[i % n], b = adentro[i % n]; v.push(a[0], y0, a[1], b[0], y1, b[1]); uv.push(a[0], -a[1], b[0], -b[1]); if (i) { const j = i * 2; ix.push(j - 2, j, j - 1, j - 1, j, j + 1); } }
  let A = 0; for (let i = 0; i < n; i++) { const a = afuera[i], b = afuera[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } if (A < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
  const k = new THREE.Mesh(geo, matSuelo('hormigon', { side: THREE.DoubleSide, ...po }) || mat(suelo('hormigon'), { roughness: 0.95, side: THREE.DoubleSide, ...po })); k.receiveShadow = true; k.userData.noPica = true; g.add(k);
  // frente del cordón del lado de la calle
  const fr = new THREE.Mesh(cintaVertical([...afuera, afuera[0]], y0, y0 / 2), k.material); fr.userData.noPica = true; g.add(fr);
  if (flechas === 'anti' || flechas === 'hor') { const dir = (flechas === 'anti' ? 1 : -1) * (A < 0 ? 1 : -1), fv = [], forma = [[-0.42, 0.42], [0.08, 0.42], [0.08, 0.58], [-0.42, 0.58], [0.08, 0.27], [0.44, 0.5], [0.08, 0.73]]; let falta = 1.2;
    for (let i = 0; i < n; i++) { const a = afuera[i], b = afuera[(i + 1) % n], qa = adentro[i], qb = adentro[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue; let s = falta; for (; s < L; s += 3.3) { const t = s / L, ox = a[0] + (b[0] - a[0]) * t, oz = a[1] + (b[1] - a[1]) * t, ix2 = qa[0] + (qb[0] - qa[0]) * t - ox, iz2 = qa[1] + (qb[1] - qa[1]) * t - oz, tx = (b[0] - a[0]) / L * dir, tz = (b[1] - a[1]) / L * dir;
        const P3 = forma.map(([al, c]) => [ox + tx * al + ix2 * c, y0 + (y1 - y0) * c + 0.012, oz + tz * al + iz2 * c]); for (const [p, q, r] of [[0, 1, 2], [0, 2, 3], [4, 5, 6]]) fv.push(...P3[p], ...P3[q], ...P3[r]); } falta = s - L; }
    if (fv.length) { const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fv, 3)); fg.computeVertexNormals(); const fm = new THREE.Mesh(fg, oscuro() ? new THREE.MeshBasicMaterial({ color: '#8fa3b3', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -30, polygonOffsetUnits: -20 }) : mat('#f6f7f8', { roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -30, polygonOffsetUnits: -20 })); fm.userData.noPica = true; fm.userData.noChoca = true; g.add(fm); } }
  return k; }
// placa de hormigón premoldeado: 2 m de largo por 50 cm de alto, con su junta abajo y las marcas del molde
// alrededor de una playa: muro de placas de hormigón con sus postes (sigue la pendiente) y, si se pide, el talud de pasto que baja hasta el suelo
function muroPlaya(g, p, Y, os) { const P = p.pts, n = P.length, tal = +p.talud || 0, hay = P.some(([x, z]) => Y(x, z) > 0.05), mh = +p.muro > 0 ? +p.muro : hay && !(tal > 0) ? 0.25 : 0;   // en pendiente y sin muro ni talud: un murete la cierra hasta el suelo
  let A = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const sg = A > 0 ? -1 : 1; // normal hacia afuera de cada lado
  const nor = i => { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [sg * (b[1] - a[1]) / L, -sg * (b[0] - a[0]) / L]; };
  const anillo = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / 2)), na = nor((i + n - 1) % n), nb = nor(i);
    let mx = na[0] + nb[0], mz = na[1] + nb[1]; const ml = Math.hypot(mx, mz) || 1, c = Math.max(0.35, (mx * nb[0] + mz * nb[1]) / ml); mx /= ml * c; mz /= ml * c;
    for (let j = 0; j < k; j++) { const t = j / k; anillo.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, n: j ? nb : [mx, mz], d: L * t }); } }
  anillo.push({ ...anillo[0] }); let acc = 0; for (let i = 1; i < anillo.length; i++) { acc += Math.hypot(anillo[i].x - anillo[i - 1].x, anillo[i].z - anillo[i - 1].z); anillo[i].acc = acc; } anillo[0].acc = 0;
  if (mh > 0) { const pl = new THREE.MeshStandardMaterial({ map: placas(), color: os ? '#6f7478' : '#ffffff', roughness: 0.95, side: THREE.DoubleSide }), ph = mat(os ? '#676c70' : '#c3c4bf', { roughness: 0.92 }), v = [], uv = [], ix = [], po = [];
    anillo.forEach((q, i) => { const y = Y(q.x, q.z), y0 = tal > 0 ? y - 0.3 : -0.05, y1 = y + mh; v.push(q.x, y0, q.z, q.x, y1, q.z); uv.push(q.acc / 2, (y0 - y) / 0.5, q.acc / 2, mh / 0.5); if (i) { const j = i * 2; ix.push(j - 2, j - 1, j, j - 1, j + 1, j); }
      if (i < anillo.length - 1) po.push([q.x, (y0 + y1 + 0.12) / 2, q.z, 0, 0.22, y1 + 0.12 - y0, 0.22]); if (i) { const a = anillo[i - 1]; (g.userData.segs = g.userData.segs || []).push([a.x, a.z, q.x, q.z, 0.12, Math.min(y0, Y(a.x, a.z) - 0.3), Math.max(y1, Y(a.x, a.z) + mh)]); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals(); g.add(sombra(new THREE.Mesh(geo, pl))); lote(g, CAJA, ph, po); }
  // el talud: el terreno alrededor se arma como una grilla de alturas con el mismo perfil que se usa para caminar (talud()): en las esquinas hacia adentro
  // las dos laderas se juntan en una hondonada pareja, sin caras cruzadas. Tierra a la vista cerca de la cresta, pasto abajo.
  if (tal > 0 && hay) { const C = [...P, P[0]], bb = cajaDe(P), Fm = Math.max(...P.map(([x, z]) => Y(x, z)), +p.subeAlto || 0), M = Fm * tal + 1, x0 = bb[0] - M, z0 = bb[1] - M, X1 = bb[2] + M, Z1 = bb[3] + M;
    const s = Math.max(0.8, Math.min(3, Math.sqrt((X1 - x0) * (Z1 - z0) / 60000))), NX = Math.ceil((X1 - x0) / s) + 1, NZ = Math.ceil((Z1 - z0) / s) + 1, H = new Float32Array(NX * NZ), D = new Uint8Array(NX * NZ), idx = new Int32Array(NX * NZ).fill(-1);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = x0 + i * s, z = z0 + j * s, k = j * NX + i, F = Y(x, z); if (enPoli(x, z, P)) { D[k] = 1; H[k] = F - 0.3; } else H[k] = talud(F, dPL(x, z, C), tal); }
    const v = [], uv = [], ti = [], ix = [], vert = k => { if (idx[k] >= 0) return idx[k]; const i = k % NX, j = (k - i) / NX, x = x0 + i * s, z = z0 + j * s, h = H[k], F = Y(x, z), on = 0.6 + 0.4 * Math.sin(x * 0.21) * Math.sin(z * 0.057 + 1.3);
      v.push(x, h > 0.01 || D[k] ? h + 0.03 : -0.04, z); uv.push(x, -z); ti.push(D[k] ? 0.8 * on : F > 0.4 ? talud(F, dPL(x, z, C), tal, 2) * on : 0); return (idx[k] = v.length / 3 - 1); };
    for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; if (D[a] && D[b] && D[c] && D[d]) continue; if (Math.max(D[a] ? 0 : H[a], D[b] ? 0 : H[b], D[c] ? 0 : H[c], D[d] ? 0 : H[d]) < 0.02) continue;
      const A = vert(a), B = vert(b), Cc = vert(c), Dd = vert(d); ix.push(A, Cc, B, B, Cc, Dd); }
    if (ix.length) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('tierra', new THREE.Float32BufferAttribute(ti, 1)); geo.setIndex(ix); geo.computeVertexNormals();
    const k = new THREE.Mesh(geo, matLoma('pasto')); k.receiveShadow = true; g.add(k); } } }
// casilla de control de un ingreso: pared gris, losa blanca que sobresale, ventanas con reja en los cuatro lados, vereda alta con baranda amarilla y, si se pide, semáforo
// ---------- lo que abre el cerco: portones, pilares, casetas y puertas con control de acceso ----------
// Cada una le saca al cerco el rectángulo que ocupa en el piso (centro, giro, medio largo y medio fondo): el cerco se corta solo ahí.
const PILAR = { hormigon: { lado: 0.4, c: '#bfc2c4', cl: '#6e7377', n: 'Hormigón' }, ladrillo: { lado: 0.45, c: '#a45a3c', cl: '#5e3526', n: 'Ladrillo' }, revocado: { lado: 0.5, c: '#ecebe7', cl: '#6b6d70', n: 'Revocado blanco' }, metal: { lado: 0.16, c: '#3b4045', cl: '#2a2d31', n: 'Caño metálico' } };
const ladoPilar = q => q.pilares ? (PILAR[q.pilares] || PILAR.hormigon).lado : 0.08;
const CORTA = { porton: q => [q.ancho / 2 + ladoPilar(q), 0.7], pilar: q => [(q.lado || 0.4) / 2 + 0.03, (q.lado || 0.4) / 2 + 0.03], caseta: q => [q.ancho / 2 + 0.05, q.fondo / 2 + 0.05],
  acceso: q => [(q.ancho || (ACC[q.clase] || ACC.puerta).w) / 2 + 0.1, 0.5] };
function cortesCerco(ctx) { const L = ctx && ctx.piezas ? ctx.piezas() : [], out = [];
  for (const q0 of L) { const f = CORTA[q0.t]; if (!f || nivelDe(q0)) continue; const q = { ...TIPOS[q0.t].def, ...q0 }, [hx, hz] = f(q), r = q.r || 0; out.push({ x: q.x || 0, z: q.z || 0, c: Math.cos(r), s: Math.sin(r), hx, hz }); }
  return out; }
// la línea P sin lo que cae adentro de los rectángulos R (recorte de cada tramo contra cada rectángulo, en su propio marco)
export function cortarLinea(P, R) { if (!R.length || !P || P.length < 2) return [P]; const out = []; let cur = [];
  const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], iv = [];
    for (const r of R) { const loc = p => { const dx = p[0] - r.x, dz = p[1] - r.z; return [dx * r.c - dz * r.s, dx * r.s + dz * r.c]; };
      const A = loc(a), B = loc(b), du = B[0] - A[0], dv = B[1] - A[1]; let t0 = 0, t1 = 1, ok = true;
      for (const [pp, qq] of [[-du, A[0] + r.hx], [du, r.hx - A[0]], [-dv, A[1] + r.hz], [dv, r.hz - A[1]]]) {
        if (Math.abs(pp) < 1e-12) { if (qq < 0) { ok = false; break; } continue; }
        const t = qq / pp; if (pp < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; } }
      if (ok && t1 - t0 > 1e-6) iv.push([t0, t1]); }
    if (!iv.length) { if (!cur.length) cur.push(a); cur.push(b); continue; }
    iv.sort((x, y) => x[0] - y[0]); const m = [iv[0].slice()]; for (const v of iv.slice(1)) { const l = m[m.length - 1]; if (v[0] <= l[1]) l[1] = Math.max(l[1], v[1]); else m.push(v.slice()); }
    let t = 0; for (const [u0, u1] of m) { if (u0 > t + 1e-6) { if (!cur.length) cur.push(lp(a, b, t)); cur.push(lp(a, b, u0)); } if (cur.length > 1) out.push(cur); cur = []; t = u1; }
    if (t < 1 - 1e-6) cur = [lp(a, b, t), b]; }
  if (cur.length > 1) out.push(cur); return out; }
// un pilar con su tapa (y farol, si va): de hormigón, de ladrillo con sus juntas, revocado o un caño
function pilarEn(g, x, z, k, alto, farol, lado) { const P = PILAR[k] || PILAR.hormigon, os = oscuro(), l = (lado || P.lado) / 2, me = k === 'metal', m = mat(os ? P.cl : P.c, { roughness: me ? 0.45 : 0.9, metalness: me ? 0.5 : 0 });
  let top = alto;
  if (me) { const c = new THREE.Mesh(CIL, m); c.scale.set(l * 2, alto, l * 2); c.position.set(x, alto / 2, z); g.add(sombra(c)); caja(g, x - l - 0.015, alto, z - l - 0.015, x + l + 0.015, alto + 0.025, z + l + 0.015, m); top += 0.025; }
  else { caja(g, x - l, 0, z - l, x + l, alto, z + l, m); caja(g, x - l - 0.05, alto, z - l - 0.05, x + l + 0.05, alto + 0.08, z + l + 0.05, mat(os ? '#5a5f63' : '#d9dadb', { roughness: 0.8 })); top += 0.08;
    if (k === 'ladrillo') { const ju = mat(os ? '#3f4245' : '#d8cfc4'); for (let y = 0.075; y < alto - 0.05; y += 0.075) caja(g, x - l - 0.004, y - 0.005, z - l - 0.004, x + l + 0.004, y + 0.005, z + l + 0.004, ju, false); } }
  if (farol) { caja(g, x - 0.015, top, z - 0.015, x + 0.015, top + 0.1, z + 0.015, negro()); const v = mat('#fff2d6', { emissive: '#ffd79a', emissiveIntensity: os ? 1.4 : 0.12, roughness: 0.3 });
    caja(g, x - 0.1, top + 0.1, z - 0.1, x + 0.1, top + 0.38, z + 0.1, v); caja(g, x - 0.13, top + 0.38, z - 0.13, x + 0.13, top + 0.43, z + 0.13, negro()); if (os) brillo(g, x, top + 0.24, z, 1.6, '#ffd79a', 0.85); } }
// una hoja de portón entre x0 y x1, en su propio grupo (para correrla o girarla): marco y, adentro, barrotes, chapa o malla
function hojaPorton(x0, x1, alto, rel, m, os) { const g = new THREE.Group(), y0 = 0.06, t = 0.05, W = x1 - x0;
  caja(g, x0, y0, -t / 2, x1, y0 + 0.07, t / 2, m); caja(g, x0, alto - 0.07, -t / 2, x1, alto, t / 2, m); caja(g, x0, y0, -t / 2, x0 + 0.06, alto, t / 2, m); caja(g, x1 - 0.06, y0, -t / 2, x1, alto, t / 2, m);
  if (rel === 'chapa') { caja(g, x0 + 0.06, y0 + 0.07, -0.012, x1 - 0.06, alto - 0.07, 0.012, m); for (let y = y0 + 0.32; y < alto - 0.2; y += 0.32) caja(g, x0 + 0.06, y - 0.015, -0.02, x1 - 0.06, y + 0.015, 0.02, m, false); }
  else if (rel === 'malla') { caja(g, x0, alto / 2 - 0.03, -t / 2, x1, alto / 2 + 0.03, t / 2, m);
    const k = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.05, W - 0.12), alto - 0.2), new THREE.MeshStandardMaterial({ color: os ? '#8b939a' : '#4f575e', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
    k.position.set((x0 + x1) / 2, (alto + y0) / 2 + 0.02, 0); g.add(k); }
  else { const n = Math.max(1, Math.round((W - 0.12) / 0.11)), it = []; for (let i = 1; i < n; i++) it.push([x0 + 0.06 + (W - 0.12) * i / n, (alto + y0) / 2, 0, 0, 0.022, alto - y0 - 0.1, 0.022]);
    lote(g, CAJA, m, it); caja(g, x0, alto - 0.36, -t / 2, x1, alto - 0.31, t / 2, m, false); }
  return g; }
function portonArmar(p) { const g = new THREE.Group(), os = oscuro(), w = p.ancho / 2, H = p.alto, est = p.estilo || 'reja', rel = p.relleno || 'barrotes';
  const m = mat(os ? mix(p.color, '#000', 0.35) : p.color, { metalness: 0.45, roughness: 0.5 }), a = Math.max(0, Math.min(100, +p.abierto || 0)) / 100, poste = mat(os ? '#2a2d31' : '#3b4045', { metalness: 0.5, roughness: 0.45 });
  if (p.pilares) { const l = (PILAR[p.pilares] || PILAR.hormigon).lado; for (const s of [-1, 1]) pilarEn(g, s * (w + l / 2), 0, p.pilares, H + 0.25, !!p.farol); }
  else for (const s of [-1, 1]) caja(g, s * (w + 0.04) - 0.04, 0, -0.04, s * (w + 0.04) + 0.04, H + 0.1, 0.04, poste);
  if (est === 'corredizo') {   // corre por detrás de la línea, sobre su riel, hacia la derecha; motor y guía al final del paso
    const z = -0.14, L = p.ancho, hj = hojaPorton(-w, w, H, rel, m, os);
    for (const u of [-w + 0.4, w - 0.4]) { const r = new THREE.Mesh(CILX, negro()); r.scale.set(0.13, 0.13, 0.05); r.position.set(u, 0.065, 0); hj.add(r); }
    hj.position.set(a * L, 0, z); g.add(hj);
    caja(g, -w, 0, z - 0.025, w + L + 0.3, 0.03, z + 0.025, mat(os ? '#5c6166' : '#9aa0a5', { metalness: 0.6, roughness: 0.4 }));
    const xg = w + (p.pilares ? (PILAR[p.pilares] || PILAR.hormigon).lado : 0.08) + 0.12; for (const s of [-1, 1]) caja(g, xg - 0.03, 0, z + s * 0.07 - 0.03, xg + 0.03, H + 0.12, z + s * 0.07 + 0.03, poste);
    caja(g, xg + 0.15, 0, z - 0.45, xg + 0.47, 0.42, z - 0.2, mat(os ? '#4b5055' : '#c6cacd', { roughness: 0.6 })); }
  else if (est === 'batiente' || est === 'peatonal') {   // giran hacia adentro (lado de atrás de la línea)
    const ang = a * Math.PI / 2 * 0.95;
    if (est === 'batiente') { const L = hojaPorton(0, w - 0.01, H, rel, m, os); L.position.x = -w; L.rotation.y = ang; g.add(L); const R = hojaPorton(-(w - 0.01), 0, H, rel, m, os); R.position.x = w; R.rotation.y = -ang; g.add(R); }
    else { const L = hojaPorton(0, 2 * w - 0.01, H, rel, m, os); L.position.x = -w; L.rotation.y = ang; g.add(L); } }
  else g.add(hojaPorton(-w, w, H, rel, m, os));
  return g; }
// caseta de guardia: vereda, paredes con sus huecos (puerta y ventanas), losa con alero, mostrador con monitor y silla adentro, aire y luz
function caseta(p) { const g = new THREE.Group(), os = oscuro(), w = p.ancho / 2, d = p.fondo / 2, H = p.alto, est = p.estilo || 'vidriada', y0 = 0.12, e = 0.09;
  const pa = mat(os ? mix(p.color, '#000', 0.4) : p.color, { roughness: 0.8 }), osc = mat(os ? '#2f3338' : '#3a4046', { roughness: 0.5, metalness: 0.4 });
  const vid = mat(os ? '#ffd9a3' : '#a9c3d2', { transparent: true, opacity: os ? 0.55 : 0.3, roughness: 0.08, metalness: 0.2, emissive: os ? '#ffcf8a' : '#000000', emissiveIntensity: os ? 0.35 : 0, depthWrite: false });
  caja(g, -w - 0.4, 0, -d - 0.4, w + 0.4, y0, d + 0.4, mat(os ? '#5c6166' : '#c9cccf', { roughness: 0.95 }));
  const LADOS = { frente: [w, d, 1, 'x'], atras: [w, d, -1, 'x'], der: [d, w, 1, 'z'], izq: [d, w, -1, 'z'] }, dw = 0.85, pv = est === 'vidriada';
  for (const [k, [hu, hn, s, ax]] of Object.entries(LADOS)) {
    const pon = (u0, u1, ya, yb, m, ee = e, off = 0) => { if (u1 - u0 < 0.01 || yb - ya < 0.01) return; const c = s * (hn + off); if (ax === 'x') caja(g, u0, ya, c - ee / 2, u1, yb, c + ee / 2, m, m !== vid); else caja(g, c - ee / 2, ya, u0, c + ee / 2, yb, u1, m, m !== vid); };
    const H2 = [], pu = p.puerta === k, d1 = hu - 0.3, d0 = d1 - dw;
    if (pu) H2.push([d0, d1, y0, 2.05, 'p']);
    const vz = pv ? [[-hu + 0.08, pu ? d0 - 0.08 : hu - 0.08], ...(pu && d1 + 0.08 < hu - 0.2 ? [[d1 + 0.08, hu - 0.08]] : [])] : (() => { const wl = Math.min(1.3, 2 * hu - 0.9); if (wl < 0.5) return []; const c0 = pu ? Math.min(-hu + 0.35 + wl / 2, d0 - 0.25 - wl / 2) : 0; return c0 - wl / 2 > -hu + 0.2 ? [[c0 - wl / 2, c0 + wl / 2]] : []; })();
    for (const [u0, u1] of vz) if (u1 - u0 > 0.3) H2.push([u0, u1, pv ? 0.95 : 1.05, pv ? 2.1 : 1.95, 'v']);
    // la pared alrededor de los huecos
    const cortes = [...new Set([-hu, hu, ...H2.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b);
    for (let i = 1; i < cortes.length; i++) { const u0 = cortes[i - 1], u1 = cortes[i], mid = (u0 + u1) / 2; let ya = y0;
      for (const h of H2.filter(h => h[0] < mid && mid < h[1]).sort((a, b) => a[2] - b[2])) { pon(u0, u1, ya, h[2], pa); ya = Math.max(ya, h[3]); } pon(u0, u1, ya, H, pa); }
    for (const [u0, u1, ya, yb, t] of H2) {
      if (t === 'v') { pon(u0, u1, ya, yb, vid, 0.03); pon(u0 - 0.03, u1 + 0.03, ya - 0.04, ya, osc, e + 0.04);   // vidrio y alféizar
        if (est === 'mamposteria') { const n = Math.max(2, Math.round((u1 - u0) / 0.12)); for (let j = 1; j < n; j++) { const u = u0 + (u1 - u0) * j / n; pon(u - 0.012, u + 0.012, ya, yb, osc, 0.024, e / 2 + 0.04); } } }
      else { pon(u0, u1, ya, yb, osc, 0.05); pon(u0, u1, 1.15, 1.9, vid, 0.06); const hx = s * (hn + 0.05), hu2 = u0 + 0.12; if (ax === 'x') caja(g, hu2 - 0.06, 1.0, hx - 0.02, hu2 + 0.06, 1.03, hx + 0.02, negro(), false); else caja(g, hx - 0.02, 1.0, hu2 - 0.06, hx + 0.02, 1.03, hu2 + 0.06, negro(), false);
        if (p.luz) { const c = (u0 + u1) / 2, z = s * (hn + 0.1), lm = mat('#fff2d6', { emissive: '#ffd79a', emissiveIntensity: os ? 1.6 : 0.15 }); if (ax === 'x') caja(g, c - 0.09, 2.25, z - 0.05, c + 0.09, 2.37, z + 0.05, lm, false); else caja(g, z - 0.05, 2.25, c - 0.09, z + 0.05, 2.37, c + 0.09, lm, false);
          if (os) { if (ax === 'x') { brillo(g, c, 2.3, z + s * 0.1, 1.4, '#ffd79a', 0.85); pozo(g, c, z + s * 1.1, 2.4, '#ffcf8a', 0.3); } else { brillo(g, z + s * 0.1, 2.3, c, 1.4, '#ffd79a', 0.85); pozo(g, z + s * 1.1, c, 2.4, '#ffcf8a', 0.3); } } } } }
    if (pv) for (const u of [-hu, hu]) pon(u - 0.045, u + 0.045, y0, H, osc, e + 0.02); }
  caja(g, -w - 0.3, H, -d - 0.3, w + 0.3, H + 0.16, d + 0.3, mat(os ? '#6f7478' : '#f1f2f3', { roughness: 0.7 }));
  // adentro: mostrador contra el frente, monitor y silla
  const cx1 = p.puerta === 'frente' ? w - 0.3 - dw - 0.1 : w - 0.12, cx0 = -w + 0.12;
  if (cx1 - cx0 > 0.6) { const zc = d - e / 2; caja(g, cx0, y0, zc - 0.5, cx1, 0.78, zc - 0.02, mat(os ? '#4a4f55' : '#c9ccd0', { roughness: 0.6 })); caja(g, cx0, 0.78, zc - 0.55, cx1, 0.82, zc - 0.02, mat(os ? '#3a3027' : '#8a6a4c', { roughness: 0.5 }));
    const mx = (cx0 + cx1) / 2; caja(g, mx - 0.26, 0.86, zc - 0.36, mx + 0.26, 1.18, zc - 0.33, mat('#15181b', { emissive: '#4d8dff', emissiveIntensity: os ? 0.9 : 0.25, roughness: 0.3 })); caja(g, mx - 0.03, 0.82, zc - 0.36, mx + 0.03, 0.88, zc - 0.31, negro());
    caja(g, mx - 0.23, 0.44, zc - 1.05, mx + 0.23, 0.5, zc - 0.62, osc); caja(g, mx - 0.23, 0.5, zc - 1.08, mx + 0.23, 0.98, zc - 1.03, osc); caja(g, mx - 0.03, y0, zc - 0.87, mx + 0.03, 0.44, zc - 0.81, negro()); }
  if (p.aire) { const lado = p.puerta === 'der' ? -1 : 1, x = lado * (w + e / 2); caja(g, lado > 0 ? x : x - 0.26, 1.85, -0.42, lado > 0 ? x + 0.26 : x, 2.18, 0.42, mat(os ? '#9aa0a5' : '#f3f4f5', { roughness: 0.5 }));
    for (let zz = -0.36; zz <= 0.37; zz += 0.06) caja(g, lado > 0 ? x + 0.26 : x - 0.265, 1.9, zz - 0.008, lado > 0 ? x + 0.265 : x - 0.26, 2.12, zz + 0.008, mat('#9aa1a7'), false); }
  return g; }
// dónde quedan los postes de un cerco, tal como se arma (con sus cortes): el editor pone una manija en cada uno
export function postesDe(p, ctx) { const q = { ...TIPOS.cerco.def, ...p }; if (!q.pts || q.pts.length < 2) return []; const paso = { premoldeado: 2, baranda: 2.4, guardarrail: 4, vidrio: 1.5, reja: 2.5 }[q.tipo] || 3, P0 = q.cerrado ? [...q.pts, q.pts[0]] : q.pts;
  return cortarLinea(P0, cortesCerco(ctx)).flatMap(P => P.length > 1 ? aLoLargo(P, paso).map(([x, z]) => [x, z]) : []); }
// un tramo de cerco (entre dos cortes)
function cercoTramo(g, p, P, h, gr) {
      // paneles de vidrio entre parantes de metal cada 1,5 m, con pasamanos arriba
      if (p.tipo === 'vidrio') { const os = oscuro(), me = mat(p.color ? (os ? mix(p.color, '#000', 0.4) : p.color) : (os ? '#5d646b' : '#8f979d'), { roughness: 0.4, metalness: 0.55 });
        lote(g, CAJA, me, aLoLargo(P, 1.5).map(([x, z, d]) => [x, h / 2, z, d, 0.06, h, 0.06]));
        const v = [], ix = []; for (let i = 0; i < P.length; i++) { v.push(P[i][0], 0.08, P[i][1], P[i][0], h - 0.06, P[i][1]); if (i) { const j = i * 2; ix.push(j - 2, j - 1, j, j - 1, j + 1, j); } }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix); geo.computeVertexNormals();
        g.add(new THREE.Mesh(geo, mat(os ? '#7f9aa8' : '#bcd3df', { transparent: true, opacity: os ? 0.35 : 0.28, roughness: 0.05, metalness: 0.15, side: THREE.DoubleSide, depthWrite: false })));
        g.add(sombra(new THREE.Mesh(cintaVertical(P, 0.05, h), mat(os ? '#5d646b' : '#8f979d', { roughness: 0.4, metalness: 0.55, side: THREE.DoubleSide })))); return; }
      // reja: murete bajo de hormigón o bloque y barrotes de hierro hasta arriba, con parantes cada 2,5 m y dos planchuelas (el cerco de frente de una planta sobre la vereda)
      // murete de hormigón, bloque, ladrillo visto o revocado (muroMat) y barrotes finos o forjados gruesos con planchuela y punta de lanza (barrote). Pedido del 27/11 para el muro del puerto
      if (p.tipo === 'reja') { const os = oscuro(), hm = Math.min(h - 0.3, Math.max(0, p.murete ?? 0.5)), me = mat(p.color ? (os ? mix(p.color, '#000', 0.4) : p.color) : (os ? '#6a7076' : '#b9bec2'), { roughness: 0.45, metalness: 0.55 }), gru = p.barrote === 'grueso', mm = p.muroMat || 'hormigon';
        const mu = (L) => { if (mm === 'revocado') return mat(os ? '#6b6e70' : '#ecebe6', { roughness: 0.95 }); if (mm !== 'ladrillo' && mm !== 'bloque') return mat(os ? '#55595d' : '#c9c8c2', { roughness: 0.95 });
          const D = MUROS[mm], ru = Math.max(0.25, Math.round(L / D.m[0] * 4) / 4), rv = Math.max(0.25, Math.round(hm / D.m[1] * 4) / 4), k = 'murete|' + mm + '|' + ru + '|' + rv + '|' + os; let m = MAT_MURETE.get(k);
          if (!m) { const t = texMuro(mm).clone(); t.needsUpdate = true; t.repeat.set(ru, rv); m = new THREE.MeshStandardMaterial({ map: t, color: os ? '#5c5f62' : '#ffffff', roughness: 0.93 }); MAT_MURETE.set(k, m); } return m; };
        const cor = mat(os ? '#5a5f63' : '#d9dadb', { roughness: 0.85 });
        for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue; const d = Math.atan2(b[0] - a[0], b[1] - a[1]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
          if (hm > 0.02) { const k = new THREE.Mesh(CAJA, mu(L)); k.scale.set(gru ? 0.3 : 0.2, hm, L); k.position.set(cx, hm / 2, cz); k.rotation.y = d; g.add(sombra(k));
            if (mm !== 'hormigon') { const c = new THREE.Mesh(CAJA, cor); c.scale.set(gru ? 0.36 : 0.26, 0.05, L + 0.02); c.position.set(cx, hm + 0.025, cz); c.rotation.y = d; g.add(sombra(c)); } }
          for (const yy of gru ? [hm + 0.16, h - 0.24] : [hm + 0.12, h - 0.1]) { const k = new THREE.Mesh(CAJA, me); k.scale.set(gru ? 0.06 : 0.04, gru ? 0.07 : 0.05, L); k.position.set(cx, yy, cz); k.rotation.y = d; g.add(k); } }
        const y0 = hm + (mm !== 'hormigon' && hm > 0.02 ? 0.05 : 0), paso = gru ? 0.13 : 0.14, gb = gru ? 0.034 : 0.022;
        lote(g, CAJA, me, aLoLargo(P, paso).map(([x, z, d]) => [x, y0 + (h - y0) / 2, z, d, gb, h - y0, gb]), false);
        if (gru) lote(g, CONO, me, aLoLargo(P, paso).map(([x, z, d]) => [x, h + 0.07, z, d + Math.PI / 4, 0.07, 0.14, 0.07]), false);   // punta de lanza
        lote(g, CAJA, me, aLoLargo(P, 2.5).map(([x, z, d]) => [x, h / 2 + 0.03, z, d, gru ? 0.1 : 0.07, h + 0.06, gru ? 0.1 : 0.07])); return; }
      if (p.tipo === 'muro') { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = new THREE.Mesh(CAJA, mat(oscuro() ? '#5b6166' : '#d6d8da')); k.scale.set(0.2, h, L); k.position.set((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2); k.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); g.add(sombra(k)); } return; }
      // placas premoldeadas: postes de hormigón cada 2 m y placas de 50 cm encastradas entre ellos, con la junta de cada placa
      if (p.tipo === 'premoldeado') { const os = oscuro(), ph = mat(os ? '#676c70' : '#c3c4bf', { roughness: 0.92 }), pl = new THREE.MeshStandardMaterial({ map: placas(), color: os ? '#6f7478' : '#ffffff', roughness: 0.95, side: THREE.DoubleSide }), v = [], uv = [], ix = [];
        let acc = 0; for (let i = 0; i < P.length; i++) { if (i) acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); v.push(P[i][0], 0, P[i][1], P[i][0], h, P[i][1]); uv.push(acc / 2, 0, acc / 2, h / 0.5); if (i) { const j = i * 2; ix.push(j - 2, j - 1, j, j - 1, j + 1, j); } }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals(); g.add(sombra(new THREE.Mesh(geo, pl)));
        lote(g, CAJA, ph, aLoLargo(P, 2).map(([x, z, d]) => [x, (h + 0.12) / 2, z, d, 0.2, h + 0.12, 0.2])); return; }
      // bloques New Jersey sueltos, de 2 m, uno detrás del otro con una junta (los amarillos que cortan un carril)
      if (p.tipo === 'jersey') { const hb = Math.min(1.1, p.alto || 0.8), c = p.color || '#E9C23A', it = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2)), l = L / n;
          for (let j = 0; j < n; j++) { const f = (j + 0.5) / n; it.push([a[0] + (b[0] - a[0]) * f, 0, a[1] + (b[1] - a[1]) * f, d, 0.6, hb, l - 0.18]); } }
        lote(g, JERSEY, mat(oscuro() ? mix(c, '#000', 0.45) : c, { roughness: 0.85 }), it); return; }
      if (p.tipo === 'baranda') { const ca = p.color ? mat(oscuro() ? mix(p.color, '#000', 0.4) : p.color, { roughness: 0.5, metalness: 0.3 }) : mat(oscuro() ? '#6c747b' : '#8f979d', { roughness: 0.5, metalness: 0.4 }), it = aLoLargo(P, 2.4).map(([x, z, d]) => [x, h / 2, z, d, 0.06, h, 0.06]); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(b[0] - a[0], b[1] - a[1]); for (const y of [h - 0.03, h * 0.5]) it.push([(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, r, 0.05, 0.05, L]); } lote(g, CAJA, ca, it); return; }
      const postes = aLoLargo(P, gr ? 4 : 3), col = gr ? '#9aa3ab' : p.tipo === 'hormigon' ? (oscuro() ? '#6e7377' : '#b8bcbf') : '#8c949b', w = p.tipo === 'hormigon' ? 0.13 : 0.07;
      lote(g, CAJA, mat(col, { roughness: 0.7, metalness: gr ? 0.5 : 0.1 }), postes.map(([x, z, d]) => [x, h / 2, z, d, w, h, w]));
      // malla vista como una superficie apenas visible (de lejos se lee la línea del cerco sin tapar lo de atrás)
      if (!gr) { const v = [], ix = []; for (let i = 0; i < P.length; i++) { v.push(P[i][0], 0.05, P[i][1], P[i][0], h, P[i][1]); if (i) { const j = i * 2; ix.push(j - 2, j - 1, j, j - 1, j + 1, j); } }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: oscuro() ? '#7d858c' : '#5f676e', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); g.add(m); }
      const riel = new THREE.Mesh(cintaVertical(P, gr ? 0.32 : 0.06, gr ? 0.55 : h - 0.03), mat(gr ? '#c2c8cd' : col, { metalness: gr ? 0.6 : 0.1, roughness: 0.4, side: THREE.DoubleSide })); g.add(sombra(riel)); return;
}
function garita(p) { const g = new THREE.Group(), os = oscuro(), w = p.ancho / 2, d = p.fondo / 2, H = 2.75, V = 1.3, base = p.color && p.color !== '#f5f6f7' ? p.color : '#8d949a';
  const pa = mat(os ? mix(base, '#000', 0.4) : base, { roughness: 0.85 }), losa = mat(os ? '#7d8287' : '#eef0f1', { roughness: 0.6 }), vid = mat(os ? '#3a3f45' : '#28333d', { roughness: 0.2, metalness: 0.3, emissive: os ? '#ffdcaa' : '#000000', emissiveIntensity: os ? 0.5 : 0 }), rej = mat(os ? '#6b7075' : '#b7bcc0', { metalness: 0.5, roughness: 0.5 }), am = mat(os ? '#8a6f1a' : '#f2c230', { roughness: 0.55 }), ver = mat(os ? '#5d6267' : '#c9c8c1', { roughness: 0.95 });
  caja(g, -w - V, 0, -d - V, w + V, 0.18, d + V, ver); caja(g, -w, 0.18, -d, w, H, d, pa); caja(g, -w - 0.9, H, -d - 0.9, w + 0.9, H + 0.22, d + 0.9, losa);
  const ven = (u0, u1, lado, largo) => { if (u1 - u0 < 0.6) return; const z = lado * (largo ? d : w), y0 = 1.05, y1 = 2.2; if (largo) caja(g, u0, y0, z - 0.02 * lado - (lado < 0 ? 0.03 : 0), u1, y1, z + 0.03 * lado + (lado > 0 ? 0 : 0.03), vid, false); else caja(g, z - (lado < 0 ? 0.03 : 0), y0, u0, z + (lado > 0 ? 0.03 : 0), y1, u1, vid, false);
    const n = Math.max(2, Math.round((u1 - u0) / 0.13)); for (let i = 1; i < n; i++) { const u = u0 + (u1 - u0) * i / n; if (largo) caja(g, u - 0.012, y0, z + 0.03 * lado - 0.012, u + 0.012, y1, z + 0.03 * lado + 0.012, rej, false); else caja(g, z + 0.03 * lado - 0.012, y0, u - 0.012, z + 0.03 * lado + 0.012, y1, u + 0.012, rej, false); }
    if (largo) caja(g, u0 - 0.05, y0 - 0.06, Math.min(z, z + 0.25 * lado), u1 + 0.05, y0, Math.max(z, z + 0.25 * lado), mat(os ? '#5a3f2a' : '#8a5a3a', { roughness: 0.6 }), false); };
  if (p.ventanas !== false) for (const s of [-1, 1]) { ven(-w + 0.5, -0.4, s, true); ven(0.4, w - 0.5, s, true); ven(-d + 0.5, d - 0.5, s, false); }
  const po = []; for (const s of [-1, 1]) { const z = s * (d + V - 0.08), n = Math.max(2, Math.round((2 * w + 2 * V) / 1.6)); for (let i = 0; i <= n; i++) po.push([-w - V + 0.08 + (2 * w + 2 * V - 0.16) * i / n, 0.18 + 0.5, z, 0, 0.06, 1, 0.06]);
    caja(g, -w - V + 0.05, 1.12, z - 0.035, w + V - 0.05, 1.19, z + 0.035, am); caja(g, -w - V + 0.05, 0.66, z - 0.025, w + V - 0.05, 0.71, z + 0.025, am); }
  lote(g, CAJA, am, po);
  if (p.semaforo) { caja(g, w - 0.02, 1.9, d - 0.3, w + 0.3, 2.62, d - 0.02, negro()); const on = os ? neon('#3ddc84') : mat('#3ddc84', { emissive: '#3ddc84', emissiveIntensity: 0.8 }); caja(g, w + 0.3, 2.0, d - 0.25, w + 0.32, 2.2, d - 0.07, on, false); caja(g, w + 0.3, 2.32, d - 0.25, w + 0.32, 2.52, d - 0.07, mat('#4a1512', { roughness: 0.5 }), false); }
  return g; }
let _placas = null; function placas() { if (_placas) return _placas; const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'), R = azar(4411);
  x.fillStyle = '#c9cac6'; x.fillRect(0, 0, 256, 64); for (let i = 0; i < 2400; i++) { const v = 190 + ((R() - 0.5) * 34) | 0; x.fillStyle = `rgb(${v},${v},${v - 4})`; x.fillRect(R() * 256, R() * 64, 1.5, 1.5); }
  const gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(0,0,0,.10)'); gr.addColorStop(0.12, 'rgba(0,0,0,0)'); gr.addColorStop(0.85, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.08)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 64);
  x.fillStyle = 'rgba(60,60,58,.55)'; x.fillRect(0, 61, 256, 3); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, 0, 256, 1.5);
  _placas = new THREE.CanvasTexture(c); _placas.wrapS = _placas.wrapT = THREE.RepeatWrapping; _placas.colorSpace = THREE.SRGBColorSpace; _placas.anisotropy = 8; return _placas; }
function cordonDe(g, p) { const os = oscuro(), l = []; for (const c of [p.pts, ...(p.huecos || [])]) { if (c.length < 3) continue; const cer = [...c, c[0], c[1]]; l.push(conUV(cinta(cer, 0.16, 0.15)), conUV(cintaVertical(offset(cer, 0.08), 0.15, 0.075)), conUV(cintaVertical(offset(cer, -0.08), 0.15, 0.075))); }
  if (!l.length) return; const k = new THREE.Mesh(mergeGeometries(l), mat(os ? '#5b6066' : '#cfccc4', { roughness: 0.9, side: THREE.DoubleSide })); k.castShadow = k.receiveShadow = true; k.userData.noChoca = k.userData.noPica = true; g.add(k); }
// manchas del pasto: zonas más secas, más oscuras y más tiernas, grandes y suaves: dos capas a escalas que no se acompasan (173 m y 61 m girada),
// así de lejos no se ve el dibujo repetido (28/11: «hay que pulir»). Van adentro del material del pasto
// (como las manchas de uso del hormigón de calzada) y no en una capa transparente encima: esa capa, a 3 mm del pasto, de lejos se metía sobre
// el hormigón y la tierra de al lado, no recibía sombra y se perdía en los canteros.
let TEX_MAN = null; const CON_MAN = new Map();
function texManchas() { if (TEX_MAN) return TEX_MAN; const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), R = azar(4711), cols = ['52,84,30', '70,104,44', '176,168,92', '150,176,84', '96,124,50', '196,184,120'];
  for (let i = 0; i < 90; i++) { const px = R() * N, py = R() * N, r = 18 + R() * 70, col = cols[(R() * cols.length) | 0], al = 0.1 + R() * 0.2; for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { const gr = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); gr.addColorStop(0, `rgba(${col},${al})`); gr.addColorStop(1, `rgba(${col},0)`); x.fillStyle = gr; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } }
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '40,66,24' : '170,190,110'},${R() * 0.16})`; x.fillRect(R() * N, R() * N, 1 + R() * 2, 1 + R() * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return TEX_MAN = t; }
function conManchas(base) { let m = CON_MAN.get(base.uuid); if (m) return piso(m); m = base.clone(); const antes = base.onBeforeCompile, clave = base.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { antes.call(m, sh, r); sh.uniforms.tManchas = { value: texManchas() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vManW;').replace('#include <project_vertex>', '#include <project_vertex>\nvManW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tManchas;\nvarying vec2 vManW;').replace('#include <map_fragment>', '#include <map_fragment>\n{ vec4 man = texture2D( tManchas, vManW / 173.0 ), man2 = texture2D( tManchas, mat2( 0.8, -0.6, 0.6, 0.8 ) * vManW / 61.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, man.rgb, man.a * 0.7 ); diffuseColor.rgb = mix( diffuseColor.rgb, man2.rgb, man2.a * 0.4 ); }'); };
  m.customProgramCacheKey = () => clave + '|manchas'; CON_MAN.set(base.uuid, m); return piso(m); }
// pasto con tierra a la vista: cada vértice dice cuánta tierra se ve (laderas empinadas, la cresta de un talud)
const CON_TIE = new Map(), MAT_LOMA = new Map(), SOLO_SOMBRA = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
function conTierra(base, barro) { const ck = base.uuid + (barro ? '|b' : ''); let m = CON_TIE.get(ck); if (m) return piso(m); m = base.clone(); const antes = base.onBeforeCompile, clave = base.customProgramCacheKey(), col = barro ? (oscuro() ? '0.04, 0.035, 0.03' : '0.27, 0.21, 0.14') : oscuro() ? '0.05, 0.04, 0.03' : '0.50, 0.36, 0.21';
  m.onBeforeCompile = (sh, r) => { antes.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tierra;\nvarying float vTierra;').replace('#include <project_vertex>', '#include <project_vertex>\nvTierra = tierra;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTierra;').replace('#include <color_fragment>', '{ float lt = dot( diffuseColor.rgb, vec3( 0.4, 0.5, 0.1 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( ' + col + ' ) * ( 0.8 + 0.9 * lt ), clamp( vTierra, 0.0, 1.0 ) ); }\n#include <color_fragment>')
      // luz de terreno: la ladera toma parte de la luz como si mirara al cielo; así se ve su forma sin que el lado de sombra quede negro
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( mix( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), 0.6 ) );'); };
  m.customProgramCacheKey = () => clave + '|tierra' + (barro ? '|barro' : ''); CON_TIE.set(ck, m); return piso(m); }
function matBarro() { const c = 'barro|' + (oscuro() ? 'n' : 'd'); let m = MAT_LOMA.get(c); if (!m) { const po = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -2, side: THREE.DoubleSide }; m = matSuelo('pasto', po) || mat(suelo('pasto'), { roughness: 0.97, ...po }); if (m.map && !oscuro()) m = conManchas(m); m = conTierra(m, true); m.userData.r0 = m.roughness = 0.7; MAT_LOMA.set(c, m); } return piso(m); }
function matLoma(k) { const c = k + (oscuro() ? '|n' : '|d'); let m = MAT_LOMA.get(c); if (!m) { const po = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -2, side: THREE.DoubleSide };
    m = matSuelo(k, po) || mat(suelo(k), { roughness: 0.97, ...po }); if (/^pasto/.test(k) && m.map && !oscuro()) m = conManchas(m); m = conTierra(m); MAT_LOMA.set(c, m); } return piso(m); }
// fibras: las que comparten un tramo van una al lado de la otra (cada una en su carril) y cada una con su color (el código de colores de las fibras)
const COL_FIBRA = ['#2f6fed', '#ff8a00', '#2fb457', '#a0673a', '#8b97a3', '#e9edf0', '#e5484d', '#f5d90a', '#8e4ec6', '#e93d82', '#12a594', '#59636e'];
let FIB = null;
function carrilesFibra(ctx) { const L = ctx && ctx.piezas ? ctx.piezas().filter(q => q.t === 'fibra' && q.pts && q.pts.length > 1 && !(q.y > 0)) : [], f = L.map(q => q.id + q.pts.length + q.pts[0] + q.pts[q.pts.length - 1]).join('|'); if (FIB && FIB.f === f) return FIB;
  const junto = (a, b, c, d) => { const ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz); if (l < 0.5) return false; const nx = -uz / l, nz = ux / l; if (Math.abs((c[0] - a[0]) * nx + (c[1] - a[1]) * nz) > 0.45 || Math.abs((d[0] - a[0]) * nx + (d[1] - a[1]) * nz) > 0.45) return false; const tc = ((c[0] - a[0]) * ux + (c[1] - a[1]) * uz) / l, td = ((d[0] - a[0]) * ux + (d[1] - a[1]) * uz) / l; return Math.min(Math.max(tc, td), l) - Math.max(Math.min(tc, td), 0) > 1; };
  const comparte = (p, q) => { for (let i = 1; i < p.pts.length; i++) for (let j = 1; j < q.pts.length; j++) if (junto(p.pts[i - 1], p.pts[i], q.pts[j - 1], q.pts[j])) return true; return false; }, car = new Map();
  L.forEach((p, i) => { const us = new Set(); for (let j = 0; j < i; j++) if (comparte(p, L[j])) us.add(car.get(L[j].id)); let k = 0; while (us.has(k)) k++; car.set(p.id, k); });
  FIB = { f, car, idx: new Map(L.map((q, i) => [q.id, i])) }; return FIB; }
// el pulso de luz que corre por las fibras (la textura se va corriendo cuadro a cuadro desde la maqueta)
function texFlujo() { if (AMB.flujo) return AMB.flujo; const c = document.createElement('canvas'); c.width = 8; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(0.82, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 8, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1 / 6); AMB.flujo = t; return t; }
// autos livianos (pocas caras) para las playas con cientos de autos: cuatro carrocerías genéricas, sin marca
const AUTITOS = {};
function autito(t) { if (AUTITOS[t]) return AUTITOS[t]; const D = { hatch: [4.0, 1.72, [[-2, .3], [2, .3], [2, .78], [1.8, .98], [.9, 1.02], [.35, 1.48], [-1.5, 1.48], [-2, 1.02]], [-1.35, .5, 1.08, 1.4], 1], sedan: [4.5, 1.76, [[-2.25, .3], [2.25, .3], [2.25, .76], [2.05, .94], [1.05, .98], [.45, 1.44], [-.95, 1.44], [-1.5, 1], [-2.25, .96]], [-.85, .6, 1.04, 1.36], 1], suv: [4.5, 1.84, [[-2.25, .36], [2.25, .36], [2.25, .9], [2, 1.12], [1.1, 1.16], [.6, 1.7], [-1.85, 1.7], [-2.25, 1.2]], [-1.7, .75, 1.22, 1.6], 1], furgon: [4.7, 1.9, [[-2.35, .38], [2.35, .38], [2.35, .95], [2.1, 1.22], [1.5, 1.27], [1.1, 1.98], [-2.35, 1.98]], [.3, 1.05, 1.32, 1.84], 0], pickup: [5.2, 1.84, [[-2.6, .38], [2.6, .38], [2.6, .92], [2.35, 1.14], [1.5, 1.18], [1, 1.74], [-.35, 1.74], [-.45, 1.12], [-2.6, 1.12]], [-.3, 1.12, 1.22, 1.64], 0] }[t] || null; if (!D) return autito('hatch');
  const [L, W, P, V, luneta] = D, cu = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(q => new THREE.Vector2(q[0], q[1]))), { depth: W - 0.14, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1, curveSegments: 1 }); cu.translate(0, 0, -(W - 0.14) / 2); cu.deleteAttribute('uv');
  const det = [], pon = (geo, hex) => { const g2 = geo.index ? geo.toNonIndexed() : geo; g2.deleteAttribute('uv'); const n = g2.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(hex); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g2.setAttribute('color', new THREE.BufferAttribute(col, 3)); det.push(g2); }, bx = (x0, x1, y0, y1, z0, z1, hex) => pon(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), hex);
  bx(V[0], V[1], V[2], V[3], -W / 2 - 0.012, W / 2 + 0.012, '#11161b'); bx(V[1] - 0.05, V[1] + 0.34, V[2] + 0.05, V[3] - 0.03, -W / 2 + 0.2, W / 2 - 0.2, '#11161b'); if (luneta) bx(V[0] - 0.3, V[0] + 0.05, V[2] + 0.07, V[3] - 0.03, -W / 2 + 0.22, W / 2 - 0.22, '#11161b');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pon(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10).rotateX(Math.PI / 2).translate(sx * (L / 2 - 0.78), 0.34, sz * (W / 2 - 0.1)), '#17191c');
  for (const sz of [-1, 1]) { bx(L / 2 - 0.03, L / 2 + 0.075, 0.66, 0.8, sz * (W / 2 - 0.5) - 0.2, sz * (W / 2 - 0.5) + 0.2, '#f6f2e4'); bx(-L / 2 - 0.075, -L / 2 + 0.03, 0.78, 0.92, sz * (W / 2 - 0.45) - 0.18, sz * (W / 2 - 0.45) + 0.18, '#b3261e'); }
  return (AUTITOS[t] = { cuerpo: cu, det: mergeGeometries(det) }); }

// ---------- camión con semirremolque: una sola forma para los que andan, los que esperan en un andén y los estacionados ----------
// Metros, largo sobre x (la cabina mira a +x), el centro en el medio del semirremolque. El tractor gira sobre el perno (x = PERNO).
// Cada parte viene en dos mallas: la que toma el color de la pieza (chapa, con lo oscuro pintado encima) y los detalles con su color propio.
export const PERNO = 4.9;
let CAMION = null;
export function camionGeo() { if (CAMION) return CAMION; const seg = FINO ? 18 : 10;
  const junta = () => { const L = [], pon = (geo, hex, k = 1) => { const g2 = geo.index ? geo.toNonIndexed() : geo; g2.deleteAttribute('uv'); const n = g2.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(hex); for (let i = 0; i < n; i++) { col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; } g2.setAttribute('color', new THREE.BufferAttribute(col, 3)); L.push(g2); };
    const bx = (x0, x1, y0, y1, z0, z1, hex, k) => pon(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), hex, k);
    const cil = (x, y, z, r, l, eje, hex, k, sg = seg) => { const g = new THREE.CylinderGeometry(r, r, l, sg); if (eje === 'z') g.rotateX(Math.PI / 2); else if (eje === 'x') g.rotateZ(Math.PI / 2); pon(g.translate(x, y, z), hex, k); };
    const perfil = (pts, ancho, bisel) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1]))), { depth: ancho - bisel * 2, bevelEnabled: true, bevelSize: bisel, bevelThickness: bisel, bevelSegments: FINO ? 2 : 1, curveSegments: 1 }); g.translate(0, 0, -(ancho - bisel * 2) / 2); return g; };
    // rueda: cubierta, llanta clara hacia afuera y maza
    const rueda = (x, z, an) => { const s = Math.sign(z); cil(x, 0.52, z, 0.52, an, 'z', '#15171a'); cil(x, 0.52, z + s * (an / 2 - 0.02), 0.31, 0.06, 'z', '#c3c8cd'); cil(x, 0.52, z + s * (an / 2 + 0.01), 0.11, 0.07, 'z', '#5d646b', 1, 8); };
    return { pon, bx, cil, perfil, rueda, fin: () => mergeGeometries(L) }; };
  const B = '#ffffff', OSC = '#101316', AL = '#aab1b8';
  // ---- semirremolque: chasis, ejes, patas, paragolpes, luces ----
  const R = junta(), LR = junta(); R.bx(-6.05, 3.6, 0.98, 1.3, -0.56, -0.4, '#24282c'); R.bx(-6.05, 3.6, 0.98, 1.3, 0.4, 0.56, '#24282c'); R.bx(3.6, 6.1, 1.18, 1.3, -0.56, 0.56, '#24282c'); R.bx(-6.15, 6.15, 1.3, 1.38, -1.25, 1.25, '#2d3237');
  for (const x of [-5.1, -3.8, -2.5]) { R.rueda(x, 0.98, 0.62); R.rueda(x, -0.98, 0.62); R.cil(x, 0.52, 0, 0.09, 1.6, 'z', '#3a4047', 1, 6); R.bx(x - 0.66, x + 0.66, 1.1, 1.15, 0.64, 1.3, '#1b1e22'); R.bx(x - 0.66, x + 0.66, 1.1, 1.15, -1.3, -0.64, '#1b1e22'); }
  for (const z of [-1, 1]) { R.bx(-5.9, -5.86, 0.3, 1.0, z * 0.68, z * 1.28, '#16181b'); R.bx(-1.5, 3.1, 0.52, 0.6, z * 1.2 - 0.02, z * 1.2 + 0.02, AL); R.bx(-1.5, 3.1, 0.84, 0.92, z * 1.2 - 0.02, z * 1.2 + 0.02, AL); for (const x of [-1.45, 0.8, 3.05]) R.bx(x - 0.04, x + 0.04, 0.52, 1.3, z * 1.2 - 0.02, z * 1.2 + 0.02, AL);
    R.bx(3.42, 3.56, 0.14, 1.0, z * 0.84, z * 0.98, AL); R.bx(3.32, 3.66, 0.08, 0.14, z * 0.76, z * 1.06, '#7e868d'); LR.bx(-6.21, -6.15, 0.86, 1.02, z * 0.72, z * 1.16, '#ff2a1c'); LR.bx(-6.21, -6.15, 0.86, 1.02, z * 0.56, z * 0.7, '#ffa41c'); for (const x of [-4.4, -0.6, 2.2, 5.2]) LR.bx(x - 0.07, x + 0.07, 1.31, 1.37, z * 1.25, z * 1.275, '#ffa41c'); }
  R.bx(-6.2, -6.1, 0.52, 0.68, -1.2, 1.2, '#c9ced2'); for (const z of [-0.85, -0.25, 0.35, 0.95]) R.bx(-6.21, -6.2, 0.53, 0.67, z - 0.14, z + 0.14, '#d7261e'); R.bx(-6.215, -6.2, 0.74, 0.86, -0.26, 0.26, '#f4f5f6'); R.bx(3.49, 3.5, 0.5, 0.56, -0.9, 0.9, AL); R.cil(PERNO, 1.14, 0, 0.42, 0.08, 'y', '#1b1e22'); R.bx(0.3, 1.9, 0.56, 1.0, -1.18, -0.5, '#3a4047');
  // ---- caja lisa (furgón o frigorífico) y contenedor: toman el color de la pieza ----
  const F = junta(); F.bx(-6.15, 6.15, 1.38, 4.13, -1.27, 1.27, B); for (const z of [-1, 1]) { F.bx(-6.17, 6.17, 1.36, 1.5, z * 1.27, z * 1.29, B, 0.55); F.bx(-6.17, 6.17, 4.02, 4.15, z * 1.27, z * 1.29, B, 0.7); for (let x = -4.92; x < 6; x += 1.23) F.bx(x - 0.012, x + 0.012, 1.5, 4.02, z * 1.27, z * 1.277, B, 0.78); }
  F.bx(-6.19, -6.15, 1.38, 4.13, -1.27, 1.27, B, 0.8); F.bx(-6.2, -6.19, 1.5, 4.02, -0.012, 0.012, B, 0.4); for (const z of [-0.95, -0.35, 0.35, 0.95]) { F.cil(-6.22, 2.76, z, 0.028, 2.5, 'y', B, 0.45, 6); F.bx(-6.26, -6.19, 2.2, 2.26, z - 0.02, z + 0.14, B, 0.45); }
  F.bx(6.15, 6.4, 2.45, 4.02, -0.85, 0.85, B, 0.92); F.bx(6.4, 6.42, 2.7, 3.7, -0.66, 0.66, OSC, 0.6); F.bx(6.4, 6.415, 2.5, 2.64, -0.3, 0.3, B, 0.6);
  const C = junta(), paso = FINO ? 0.56 : 1.12; C.bx(-6.03, 6.03, 1.44, 3.93, -1.17, 1.17, B, 0.9); for (const z of [-1, 1]) { for (let x = -5.88; x < 5.9; x += paso) C.bx(x, x + paso * 0.5, 1.56, 3.83, z * 1.17, z * 1.192, B, 0.94); C.bx(-6.1, 6.1, 1.38, 1.56, z * 1.14, z * 1.22, B, 0.72); C.bx(-6.1, 6.1, 3.83, 3.97, z * 1.14, z * 1.22, B, 0.72);
    for (const x of [-6.1, 5.94]) { C.bx(x, x + 0.16, 1.38, 3.97, z * 1.06, z * 1.22, B, 0.72); for (const y of [1.38, 3.8]) C.bx(x - 0.01, x + 0.17, y, y + 0.17, z * 1.05, z * 1.23, B, 0.45); } }
  C.bx(-6.07, -6.03, 1.5, 3.9, -1.08, 1.08, B, 0.85); C.bx(-6.08, -6.07, 1.5, 3.9, -0.012, 0.012, B, 0.35); for (const z of [-0.8, -0.3, 0.3, 0.8]) { C.cil(-6.1, 2.7, z, 0.026, 2.36, 'y', B, 0.5, 6); C.bx(-6.14, -6.07, 2.3, 2.36, z - 0.02, z + 0.13, B, 0.5); } for (let y = 1.7; y < 3.8; y += 0.42) C.bx(6.03, 6.06, y, y + 0.21, -1.06, 1.06, B);
  // ---- tractor (17/12, más real, con el criterio de la vista nueva de Tesla): cabina de frente chato con los cantos redondeados, parabrisas inclinado y vidrios de verdad
  // (espejan), visera con luces de gálibo, parrilla con barras, faros y giros que se prenden, faldón bajo la puerta, escalones, espejos grandes y guardabarros con babero.
  // K = chapa (toma el color de la cabina), D = detalles con su color, V = vidrios, LT = luces.
  const K = junta(), D = junta(), V = junta(), LT = junta(), bis = FINO ? 3 : 1, cab = (pts, an, b) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1]))), { depth: an - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: bis, curveSegments: 1 }); g.translate(0, 0, -(an - b * 2) / 2); return g; };
  K.pon(cab([[6.62, 1.16], [9.02, 1.16], [9.1, 1.4], [9.13, 2.2], [9.06, 2.42], [8.84, 3.46], [8.68, 3.62], [8.36, 3.68], [6.72, 3.7], [6.62, 3.6]], 2.44, 0.1), B);
  K.pon(cab([[6.68, 3.74], [8.42, 3.74], [8.16, 3.95], [7.7, 4.16], [6.68, 4.24]], 2.3, 0.07), B, 0.97);   // deflector del techo
  for (const z of [-1, 1]) { K.bx(6.62, 7.24, 0.6, 1.16, z * 1.17, z * 1.23, B, 0.93); K.bx(7.76, 9.0, 1.12, 1.2, z * 1.0, z * 1.24, B, 0.86);   // faldón y guardabarros delantero
    K.bx(7.7, 7.715, 1.3, 3.42, z * 1.222, z * 1.226, B, 0.45); K.bx(8.97, 8.985, 1.3, 2.3, z * 1.222, z * 1.226, B, 0.5); K.bx(7.7, 8.98, 1.3, 1.315, z * 1.222, z * 1.226, B, 0.5); }   // juntas de la puerta
  // vidrios: parabrisas (siguiendo la inclinación del frente) y ventanillas de la puerta con el borde de adelante inclinado
  V.pon(new THREE.BoxGeometry(0.03, 1.0, 2.2).rotateZ(0.207).translate(9.082, 2.98, 0), '#ffffff');
  for (const z of [-1, 1]) { const g = new THREE.ExtrudeGeometry(new THREE.Shape([[7.82, 2.48], [8.95, 2.48], [8.76, 3.38], [7.82, 3.4]].map(q => new THREE.Vector2(q[0], q[1]))), { depth: 0.012, bevelEnabled: false }); V.pon(g.translate(0, 0, z > 0 ? 1.222 : -1.234), '#ffffff');
    V.bx(7.22, 7.6, 2.62, 3.32, z * 1.222, z * 1.232, '#ffffff'); }   // ventanilla de la litera
  // visera, parrilla, paragolpes y escalones
  D.bx(8.82, 9.14, 3.5, 3.6, -1.16, 1.16, '#15171a'); D.bx(9.23, 9.27, 1.5, 2.28, -0.86, 0.86, '#181b1e'); for (const y of [1.66, 1.86, 2.06]) D.bx(9.27, 9.29, y, y + 0.06, -0.82, 0.82, '#c9ced2'); D.bx(9.27, 9.29, 2.14, 2.24, -0.16, 0.16, '#d6dadd');
  D.bx(8.98, 9.32, 0.5, 1.14, -1.24, 1.24, '#2a2f34'); D.bx(9.0, 9.34, 0.42, 0.52, -1.1, 1.1, '#15171a'); D.bx(9.32, 9.335, 0.56, 0.7, -0.26, 0.26, '#f4f5f6');
  D.bx(3.85, 9.0, 0.78, 1.05, -0.5, -0.38, '#22262a'); D.bx(3.85, 9.0, 0.78, 1.05, 0.38, 0.5, '#22262a'); D.bx(3.85, 3.95, 0.78, 1.05, -0.5, 0.5, '#22262a');
  for (const z of [-1, 1]) { D.rueda(8.35, z * 1.05, 0.36); D.rueda(PERNO, z * 0.98, 0.62); D.bx(4.2, 5.6, 1.08, 1.13, z * 0.64, z * 1.3, '#1b1e22'); D.bx(4.2, 4.25, 0.36, 1.08, z * 0.66, z * 1.28, '#16181b');
    D.cil(5.95, 0.84, z * 0.96, 0.33, 1.0, 'x', '#b4bbc1'); D.bx(5.6, 5.66, 0.5, 1.18, z * 0.62, z * 1.3, '#2b3035'); D.bx(6.24, 6.3, 0.5, 1.18, z * 0.62, z * 1.3, '#2b3035');   // tanque de gasoil con sus flejes
    D.bx(7.3, 7.72, 0.56, 0.62, z * 1.0, z * 1.25, AL); D.bx(7.3, 7.72, 0.86, 0.92, z * 1.0, z * 1.25, AL); D.bx(7.28, 7.3, 0.5, 1.12, z * 1.0, z * 1.25, '#2b3035');   // escalones
    D.bx(8.92, 9.0, 2.46, 3.22, z * 1.42, z * 1.56, '#17191c'); D.bx(8.93, 8.94, 2.5, 3.18, z * 1.43, z * 1.55, '#8f979e'); D.cil(8.9, 3.18, z * 1.34, 0.025, 0.3, 'z', '#17191c', 1, 6); D.cil(8.9, 2.52, z * 1.34, 0.025, 0.3, 'z', '#17191c', 1, 6);   // espejos
    // luces: faro y giro en el paragolpes, giro al costado, gálibos en la visera y el stop del tractor
    LT.bx(9.32, 9.345, 0.8, 0.99, z * 0.7, z * 1.08, '#fff6e6'); LT.bx(9.32, 9.345, 0.8, 0.99, z * 1.09, z * 1.2, '#ffa41c'); LT.bx(8.7, 8.84, 1.2, 1.26, z * 1.245, z * 1.255, '#ffa41c'); LT.bx(3.86, 3.9, 0.82, 0.98, z * 0.58, z * 0.9, '#ff2a1c'); }
  for (const z of [-0.8, -0.4, 0, 0.4, 0.8]) LT.bx(9.1, 9.15, 3.6, 3.64, z - 0.06, z + 0.06, '#ffb02a');
  D.cil(6.5, 2.4, 1.08, 0.07, 3.2, 'y', '#aeb5bb', 1, 8); D.cil(PERNO, 1.09, 0, 0.5, 0.08, 'y', '#15171a');   // escape y quinta rueda
  CAMION = { remolque: R.fin(), lisa: F.fin(), contenedor: C.fin(), cabina: K.fin(), tractor: D.fin(), vidrio: V.fin(), luces: LT.fin(), lucesR: LR.fin() }; return CAMION; }
// materiales compartidos: el que toma el color de cada pieza y el de los detalles
const MAT_CAM = {};
// reach stacker (tipo Kalmar DRF), armado de cerca: chasis, capot y contrapeso con cantos redondeados, guardabarros curvos sobre las ruedas dobles,
// cubiertas con dibujo y llanta con maza, cabina vidriada con parantes, techo, faros, espejos y baliza, escape, barandas y escalones;
// pluma de sección ochavada que nace atrás entre dos chapas con su perno, tramo telescópico, bandeja de mangueras que bajan al rotador;
// dos cilindros de levante (camisa y vástago cromado, con sus ojos); en la punta el rotador y el spreader atravesado con vigas,
// cabezales y twistlocks. Pintura con polvo y desgaste dibujados acá (no salen de ningún archivo). Adelante (+x) va el spreader.
let RSG = null; const RSM = new Map();
function rsTex(clave, dibujar, w = 256, h = 256) { let t = RSM.get('t' + clave); if (t) return t; const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
  t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; RSM.set('t' + clave, t); return t; }
function rsMat(c, o = {}) { const os = oscuro(), k = c + os + JSON.stringify(o); let m = RSM.get(k); if (m) return m;
  const R = azar(7), sucio = rsTex('pint', (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 150 + R() * 90 | 0; x.fillStyle = `rgba(${v},${v - 10},${v - 24},${0.3 + R() * 0.4})`; x.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 2); }
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(120,100,80,${0.05 + R() * 0.08})`; x.fillRect(R() * w, R() * h * 0.4 + h * 0.6, 4 + R() * 30, 1 + R() * 4); } });
  const { sinPolvo, ...oo } = o, gastado = sinPolvo ? c : mix(c, '#8f8478', 0.16); m = new THREE.MeshStandardMaterial(Object.assign({ color: os && !o.emissive ? mix(gastado, '#000', 0.35) : gastado, roughness: 0.6, metalness: 0.2 }, sinPolvo ? {} : { map: sucio, roughnessMap: sucio }, oo)); RSM.set(k, m); return m; }
function rsGeo() { if (RSG) return RSG;
  const V = (x, y) => new THREE.Vector2(x, y), ext = (pts, w, bev = 0.05) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => V(x, y))), { depth: Math.max(0.01, w - 2 * bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2 }); g.translate(0, 0, -(w - 2 * bev) / 2); return g; };
  const arco = (R, r, w, a0 = 0.15) => { const s = new THREE.Shape(); s.absarc(0, 0, R, a0, Math.PI - a0, false); s.absarc(0, 0, r, Math.PI - a0, a0, true); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 18 }); g.translate(0, 0, -w / 2); return g; };
  const ocha = (W, H, c) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape([[-W / 2 + c, -H / 2], [W / 2 - c, -H / 2], [W / 2, -H / 2 + c], [W / 2, H / 2 - c], [W / 2 - c, H / 2], [-W / 2 + c, H / 2], [-W / 2, H / 2 - c], [-W / 2, -H / 2 + c]].map(([x, y]) => V(x, y))), { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateY(Math.PI / 2); return g; };
  const cub = [[0.6, -0.5], [0.86, -0.5], [0.95, -0.44], [1, -0.24], [1, 0.24], [0.95, 0.44], [0.86, 0.5], [0.6, 0.5]].map(([r, y]) => V(r, y)), llanta = [[0, -0.42], [0.5, -0.42], [0.6, -0.46], [0.62, -0.44], [0.62, 0.44], [0.6, 0.46], [0.5, 0.46], [0.22, 0.5], [0.12, 0.62], [0, 0.62]].map(([r, y]) => V(r, y));
  RSG = { chasis: ext([[2.35, 0.6], [2.35, 1.25], [1.9, 1.7], [-5.3, 1.7], [-5.3, 0.6]], 2.1, 0.04), capot: ext([[-2.35, 1.7], [-2.35, 2.45], [-2.62, 2.8], [-5.1, 2.8], [-5.38, 2.5], [-5.38, 1.7]], 1.95, 0.06),
    contra: ext([[-5.3, 0.5], [-5.3, 2.72], [-5.52, 2.98], [-6.4, 2.98], [-6.82, 2.58], [-6.95, 1.2], [-6.72, 0.5]], 2.95, 0.08), placa: ext([[-4.95, 1.7], [-3.6, 1.7], [-3.8, 3.35], [-4.55, 3.5], [-4.95, 3.1]], 0.12, 0.02),
    gAd: arco(1.0, 0.92, 1.32), gAt: arco(0.86, 0.79, 0.62, 0.35), botalon: ocha(0.86, 1.05, 0.15), tramo: ocha(0.66, 0.8, 0.11), viga: ocha(0.36, 0.5, 0.06),
    cub: new THREE.LatheGeometry(cub, 30).rotateX(Math.PI / 2), llanta: new THREE.LatheGeometry(llanta, 20).rotateX(Math.PI / 2), tubo: new THREE.CylinderGeometry(0.5, 0.5, 1, 14), perno: new THREE.CylinderGeometry(0.5, 0.5, 1, 14).rotateX(Math.PI / 2) };
  // polvo de abajo hacia arriba: más oscuro y terroso cerca del piso, como se ensucia una máquina que anda en tosca
  for (const [k, y0, y1] of [['chasis', 0.5, 1.9], ['capot', 1.6, 2.9], ['contra', 0.4, 2.9], ['placa', 1.6, 3.4]]) { const P = RSG[k].attributes.position, col = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const t = Math.min(1, Math.max(0, (P.getY(i) - y0) / (y1 - y0))), v = 0.34 + 0.66 * t * t * (3 - 2 * t); col[i * 3] = v; col[i * 3 + 1] = v * (0.9 + 0.1 * t); col[i * 3 + 2] = v * (0.78 + 0.22 * t); }
    RSG[k].setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  return RSG; }
function reachStacker(g, p) {
  const G = rsGeo(), os = oscuro(), rojo = p.color || '#c23b2a', C = rsMat(rojo, { roughness: 0.5, metalness: 0.25 }), GR = rsMat('#5a6065', { roughness: 0.55, metalness: 0.45 }), N = rsMat('#24272b', { roughness: 0.75, metalness: 0.3 }),
    NE = rsMat('#141618', { roughness: 0.9, sinPolvo: true }), GO = rsMat('#17191b', { roughness: 0.96, sinPolvo: true, bumpMap: rsTex('surco', (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'; for (let i = 0; i < 26; i++) { const u = i * w / 26; x.beginPath(); x.moveTo(u, 0); x.lineTo(u + 14, h / 2); x.lineTo(u, h); x.lineTo(u + 10, h); x.lineTo(u + 24, h / 2); x.lineTo(u + 10, 0); x.fill(); } }, 1024, 64), bumpScale: 2.5 }), CR = rsMat('#e2e6e9', { roughness: 0.12, metalness: 0.95, sinPolvo: true }), LL = rsMat('#7d8388', { roughness: 0.45, metalness: 0.6 }),
    VI = rsMat('#6f8a99', { roughness: 0.04, metalness: 0.55, transparent: true, opacity: 0.38, sinPolvo: true }), OX = rsMat('#7c4a33', { roughness: 0.85, metalness: 0.35 }),
    AM = rsMat('#ffb020', { emissive: '#ff8a00', emissiveIntensity: os ? 1.4 : 0.5, sinPolvo: true }), FA = rsMat('#f5f3ea', { emissive: '#fff6d8', emissiveIntensity: os ? 1.6 : 0.15, sinPolvo: true }), RO = rsMat('#a5121b', { emissive: '#ff1a1a', emissiveIntensity: os ? 1 : 0.2, sinPolvo: true });
  const pon = (geo, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); g.add(sombra(k)); return k; };
  const _u = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
  const barra = (a, b, r, m) => { _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _d.length(), k = pon(G.tubo, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); k.scale.set(r * 2, L, r * 2); k.quaternion.setFromUnitVectors(_u, _d.normalize()); return k; };
  const largo = (geo, a, b, z, m) => { const k = pon(geo, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); k.scale.x = Math.hypot(b[0] - a[0], b[1] - a[1]); k.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); return k; };
  const perno = (x, y, z, r, w, m = CR) => { const k = pon(G.perno, m, x, y, z); k.scale.set(r * 2, r * 2, w); return k; };
  // ruedas: adelante dobles (motrices), atrás simples (las que doblan)
  const rueda = (x, z, r, w, afuera) => { const c = pon(G.cub, GO, x, r, z); c.scale.set(r, r, w); const l = pon(G.llanta, LL, x, r, z); l.scale.set(r, r, w * 0.55 * afuera); return c; };
  for (const s of [-1, 1]) { rueda(1.3, s * 1.34, 0.84, 0.6, s); rueda(1.3, s * 1.97, 0.84, 0.6, s); rueda(-4.55, s * 1.3, 0.72, 0.58, s); }
  perno(1.3, 0.84, 0, 0.16, 3.2, N); perno(-4.55, 0.72, 0, 0.13, 2.3, N);   // ejes
  const CV = rsMat(rojo, { roughness: 0.5, metalness: 0.25, vertexColors: true }); pon(G.chasis, CV); pon(G.capot, CV); pon(G.contra, CV); caja(g, -5.35, 0.52, -1.1, 2.4, 0.98, 1.1, N);
  for (const s of [-1, 1]) { pon(G.gAd, C, 1.3, 0.84, s * 1.66); pon(G.gAt, C, -4.55, 0.72, s * 1.3).scale.z = s; caja(g, 0.5, 1.62, s > 0 ? 1.05 : -1.12, 2.1, 1.7, s > 0 ? 1.12 : -1.05, N); }
  // capot: rejillas a los costados, barandas arriba, escape; contrapeso: paragolpes, luces de atrás y el número
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) caja(g, -4.95, 1.98 + i * 0.09, s * 1.035 - 0.012, -3.25, 2.02 + i * 0.09, s * 1.035 + 0.012, N, false);
    barra([-5.1, 2.82, s * 0.85], [-5.1, 3.25, s * 0.85], 0.025, rsMat('#e8c23a', { sinPolvo: true })); barra([-2.7, 2.82, s * 0.85], [-2.7, 3.25, s * 0.85], 0.025, rsMat('#e8c23a', { sinPolvo: true })); barra([-5.1, 3.25, s * 0.85], [-2.7, 3.25, s * 0.85], 0.025, rsMat('#e8c23a', { sinPolvo: true }));
    caja(g, -6.99, 2.2, s * 1.2 - 0.14, -6.9, 2.4, s * 1.2 + 0.14, RO, false); caja(g, -6.99, 2.0, s * 1.2 - 0.08, -6.9, 2.15, s * 1.2 + 0.08, FA, false); }
  caja(g, -7.05, 0.42, -1.55, -6.82, 0.92, 1.55, N);
  for (const s of [-1, 1]) { for (const x of [-5.45, -3.6]) caja(g, x - 0.012, 1.75, s * 1.035 - 0.012, x + 0.012, 2.78, s * 1.035 + 0.012, N, false); caja(g, -6.7, 1.6, s * 1.565 - 0.01, -5.4, 1.625, s * 1.565 + 0.01, N, false);
    for (let i = 0; i < 4; i++) for (const y of [0.75, 2.75]) cil(g, -6.6 + i * 0.36, y, s * 1.52, 0.035, 0.07, N).rotation.x = Math.PI / 2; }   // juntas de chapa y bulones del contrapeso barra([-2.75, 2.8, -0.72], [-2.75, 4.0, -0.72], 0.075, NE); barra([-2.75, 4.0, -0.72], [-2.95, 4.15, -0.72], 0.075, NE);
  if (p.nombre && p.nombre.length <= 8) { const t = rsTex('n' + p.nombre, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#f4f4f0'; x.font = 'bold 92px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.nombre, w / 2, h / 2 + 4); }, 512, 128);
    for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: os ? '#9a9a96' : '#ffffff' })); k.position.set(-6.0, 2.35, s * 1.565); k.rotation.y = s > 0 ? 0 : Math.PI; g.add(k); } }
  // cabina: base, vidrios grandes, parantes, puerta con manija, techo con visera, faros de trabajo, baliza, espejos, escalones
  caja(g, -2.32, 1.7, -1.0, -0.3, 2.25, 1.0, N); caja(g, -2.22, 2.25, -0.92, -0.4, 3.95, 0.92, VI);
  caja(g, -2.0, 2.25, -0.35, -1.5, 2.7, 0.35, NE); caja(g, -2.1, 2.7, -0.35, -1.95, 3.35, 0.35, NE); caja(g, -1.1, 2.25, -0.5, -0.5, 2.85, 0.5, N); barra([-0.95, 2.85, 0], [-1.25, 3.05, 0], 0.025, NE); cil(g, -1.28, 3.02, 0, 0.17, 0.04, NE);   // asiento, consola y volante
  for (const [x, z] of [[-2.27, -0.97], [-2.27, 0.97], [-0.35, -0.97], [-0.35, 0.97], [-1.3, -0.97], [-1.3, 0.97]]) caja(g, x - 0.05, 2.25, z - 0.04, x + 0.05, 3.97, z + 0.04, N);
  for (const y of [2.25, 3.95]) for (const s of [-1, 1]) caja(g, -2.3, y - 0.04, s * 0.97 - 0.04, -0.32, y + 0.04, s * 0.97 + 0.04, N);
  caja(g, -2.42, 3.95, -1.06, -0.2, 4.12, 1.06, N); caja(g, -2.3, 4.12, -0.94, -0.36, 4.2, 0.94, rsMat('#2e3236')); caja(g, -0.2, 3.98, -1.0, 0.02, 4.06, 1.0, N);
  for (const s of [-1, 1]) { caja(g, -0.18, 4.12, s * 0.62 - 0.12, -0.05, 4.3, s * 0.62 + 0.12, FA); caja(g, -0.5, 4.12, s * 0.62 - 0.14, -0.18, 4.32, s * 0.62 + 0.14, N);
    barra([-0.35, 3.6, s * 0.97], [-0.05, 3.7, s * 1.35], 0.025, N); caja(g, -0.1, 3.35, s * 1.35 - 0.04, 0.0, 3.8, s * 1.35 + 0.04, N); }
  cil(g, -1.6, 4.2, 0.55, 0.11, 0.18, AM); caja(g, -1.25, 3.0, -1.0, -1.1, 3.05, -0.97, CR);
  for (let i = 0; i < 4; i++) caja(g, -1.85, 0.45 + i * 0.36, -1.42, -1.15, 0.5 + i * 0.36, -1.08, N); barra([-1.95, 0.6, -1.42], [-1.95, 2.3, -1.42], 0.022, rsMat('#e8c23a', { sinPolvo: true }));
  // pluma: chapas de la torre con el perno, tramo de afuera, tramo telescópico, bandeja con mangueras
  const P = [-4.3, 3.1], A = 0.4, ca = Math.cos(A), sa = Math.sin(A), en = (d, n = 0) => [P[0] + ca * d - sa * n, P[1] + sa * d + ca * n], T = en(12.4);
  for (const s of [-1, 1]) pon(G.placa, CV, 0, 0, s * 0.58); perno(P[0], P[1], 0, 0.2, 1.45);
  largo(G.botalon, en(-0.6), en(8.7), 0, GR); largo(G.tramo, en(8.4), T, 0, GR);
  for (const s of [-1, 1]) largo(G.tramo, en(0.4, 0.2), en(8.4, 0.2), s * 0.44, N).scale.set(1, 0.06, 0.04);   // cordón de soldadura
  largo(G.tramo, en(0.9, 0.58), en(8.2, 0.58), 0, N).scale.set(1, 0.08, 0.75);
  for (const z of [-0.18, -0.06, 0.06, 0.18]) largo(G.perno, en(0.9, 0.65), en(8.2, 0.65), z, NE).scale.set(1, 0.07, 0.07);
  for (const s of [-1, 1]) { const q = en(10.5, 0.45), h = new THREE.CatmullRomCurve3([new THREE.Vector3(...en(8.2, 0.65), s * 0.12), new THREE.Vector3(q[0], q[1] + 0.35, s * 0.25), new THREE.Vector3(T[0] - 0.1, T[1] - 0.2, s * 0.42), new THREE.Vector3(T[0] + 0.05, T[1] - 1.3, s * 0.3)]);
    g.add(sombra(new THREE.Mesh(new THREE.TubeGeometry(h, 24, 0.035, 6), NE))); }
  for (const d of [3.0, 6.0]) for (const s of [-1, 1]) caja(g, ...en(d, 0.53), s * 0.2 - 0.07, ...en(d + 0.15, 0.62), s * 0.2 + 0.07, FA).rotation.z = A;
  // cilindros de levante: camisa abajo, vástago cromado arriba, ojos con perno
  const B = en(5.0, -0.5); for (const s of [-1, 1]) { const z = s * 0.58, a = [1.6, 1.85, z], m = [1.6 + (B[0] - 1.6) * 0.56, 1.85 + (B[1] - 1.85) * 0.56, z]; caja(g, 1.25, 1.6, z - 0.2, 1.95, 2.05, z + 0.2, C);
    barra(a, m, 0.2, N); barra([m[0] - 0.06, m[1] - 0.25, z], [m[0] + 0.04, m[1] + 0.1, z], 0.23, N); barra(m, [B[0], B[1], z], 0.11, CR); perno(1.6, 1.85, z, 0.13, 0.5); perno(B[0], B[1], z, 0.13, 0.5); }
  // rotador y spreader atravesado: vigas telescópicas, marco del medio, cabezales en las puntas y twistlocks
  caja(g, T[0] - 0.5, T[1] - 0.55, -0.45, T[0] + 0.5, T[1] + 0.42, 0.45, GR); perno(T[0], T[1] - 0.1, 0, 0.18, 1.1);
  caja(g, T[0] - 0.32, T[1] - 1.5, -0.32, T[0] + 0.32, T[1] - 0.55, 0.32, OX); const Y = T[1] - 2.35;
  cil(g, T[0], Y + 0.5, 0, 0.6, 0.32, N); caja(g, T[0] - 0.62, Y, -1.15, T[0] + 0.62, Y + 0.52, 1.15, OX);
  for (const s of [-1, 1]) { const v = pon(G.viga, OX, T[0] + s * 0.32, Y + 0.25, 0); v.scale.x = 6.2; v.rotation.y = Math.PI / 2;
    const cz = s * 3.05; caja(g, T[0] - 1.25, Y - 0.05, cz - 0.17, T[0] + 1.25, Y + 0.45, cz + 0.17, OX);
    for (const u of [-1, 1]) { caja(g, T[0] + u * 1.13 - 0.16, Y - 0.22, cz - 0.16, T[0] + u * 1.13 + 0.16, Y - 0.05, cz + 0.16, N); cil(g, T[0] + u * 1.13, Y - 0.34, cz, 0.06, 0.12, CR); } }
  for (const s of [-1, 1]) barra([T[0] + 0.62, Y + 0.3, s * 0.4], [T[0] + 0.62, Y + 0.3, s * 2.9], 0.03, NE);
  return g; }

export function matCamion() { if (!MAT_CAM.t) { MAT_CAM.t = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.5, metalness: 0.22 }); MAT_CAM.d = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.62, metalness: 0.3 });
  // la cabina, pintada con barniz como un auto (vehiculos.js); vidrios y luces, los de los autos. Las luces de un camión quieto van apagadas.
  MAT_CAM.c = VEH.reflejar(new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.35, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 })); MAT_CAM.v = VEH.vidrio(); MAT_CAM.l = VEH.luces(); MAT_CAM.la = VEH.lucesApagadas(); } return MAT_CAM; }
// un camión o un semirremolque quieto, armado como pieza (color de carga vacío = chasis solo)
function camionQuieto(g, carga, cabina) { const G = camionGeo(), M = matCamion(), pinta = hex => { const m = M.t.clone(); m.color.set(oscuro() ? mix(hex, '#000', 0.4) : hex); return m; }, pon = (geo, m, s = true) => { const k = new THREE.Mesh(geo, m); k.castShadow = s; k.receiveShadow = true; g.add(k); return k; };
  // quieto, con todo lo que comparte material en una sola malla (luces del tractor y del remolque, sombra de los dos): un camión entero son 8 dibujos
  if (!G.quieto) { const so = VEH.geoSombra(12.3, 2.5).clone(), so2 = VEH.geoSombra(4.4, 2.5, 7.4).clone(); G.quieto = { luces: mergeGeometries([G.luces, G.lucesR]), sombra: mergeGeometries([so, so2]), sombraR: VEH.geoSombra(12.3, 2.5) }; }
  pon(G.remolque, M.d); pon(cabina ? G.quieto.luces : G.lucesR, M.la, false); { const k = new THREE.Mesh(cabina ? G.quieto.sombra : G.quieto.sombraR, VEH.matSombra()); k.renderOrder = 1; k.raycast = () => {}; k.userData.noChoca = k.userData.noPica = true; g.add(k); }
  if (carga) pon(/^#(f|e|d)/i.test(carga) ? G.lisa : G.contenedor, pinta(carga)); if (cabina) { lote(g, G.cabina, M.c, [[0, 0, 0, 0, 1, 1, 1, oscuro() ? mix(cabina, '#000', 0.4) : cabina]]);   /* la cabina con el material compartido (su reflejo sigue a la hora) y el color de la pieza en la instancia */ pon(G.tractor, M.d); pon(G.vidrio, M.v, false); } g.userData.sinAplanar = true; return g; }

// estacionamiento de camiones: lugares largos (derechos o en ángulo) con sus líneas pintadas y semirremolques esperando. El fondo de cada lugar mira a +z.
function estCamiones(p, g, os, C, R, po) { const LU = +p.lugar > 3.2 ? +p.lugar : 4, DP = 16.5, a = Math.max(-60, Math.min(60, +p.angulo || 0)) * Math.PI / 180, w = C * LU / 2, d = R * DP / 2, lg = DP / Math.cos(a), co = Math.abs(Math.tan(a)) * DP / 2, sn = Math.sin(a), cs = Math.cos(a);
  if (!p.sinPiso) { const ps = new THREE.Mesh(new THREE.PlaneGeometry(C * LU + co * 2 + 1, R * DP + 1).rotateX(-Math.PI / 2), calmo(matTex(texSuelo('asfalto'), os ? '#55595c' : '#ffffff', [(C * LU + co * 2 + 1) / METROS.asfalto, (R * DP + 1) / METROS.asfalto], { roughness: 0.94, ...po }), 0.38)); ps.position.y = 0.045; ps.receiveShadow = true; ps.userData.noChoca = true; g.add(ps); }
  const lin = [], lisos = [], conts = [], R0 = azar(semilla(p)), COL = os ? ['#9aa1a8', '#8b949c', '#a3a9ae', '#59463a', '#4e3b30', '#27405f', '#7a3230'] : ['#eceff1', '#f4f5f6', '#dfe3e6', '#f4f5f6', '#8a5a3c', '#7b4a32', '#2f5f9e', '#a8322b', '#3d6b4f'];
  for (let r = 0; r < R; r++) { const zc = -d + r * DP + DP / 2; for (let c = 0; c <= C; c++) lin.push([-w + c * LU, 0.054, zc, a, 0.14, 0.012, lg]);
    for (let c = 0; c < C; c++) { if (R0() * 100 >= p.ocupacion) continue; const col = COL[(R0() * COL.length) | 0], k = (R0() - 0.5) * 0.9, it = [-w + (c + 0.5) * LU + sn * k, 0, zc + cs * k, a + Math.PI / 2, 1, 1, 1, col]; (/^#(f|e|d|9|a)/i.test(col) ? lisos : conts).push(it); } }
  const ll = lote(g, CAJA, mat(os ? '#9fb2c2' : '#f2f4f5', { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -8 }), lin, false); if (ll) ll.userData.noChoca = true;
  // semirremolques esperando (sin tractor): los claros son furgones y los de color, contenedores
  const G = camionGeo(), M = matCamion(), todos = [...lisos, ...conts].map(q => q.slice(0, 7)); lote(g, G.remolque, M.d, todos); lote(g, G.lucesR, M.la, todos, false); lote(g, G.lisa, M.t, lisos); lote(g, G.contenedor, M.t, conts); return g; }

// ---------- ciudad de contexto y edificios por contorno ----------
// Ciudades que vienen de un archivo del motor (carpeta «ciudades»): solo ese lugar y solo .json; se bajan una vez por sesión.
const CIUDADES = new Map();
function ciudadDatos(src) { if (!/^ciudades\/[a-z0-9-]+\.json$/.test(src)) return Promise.resolve(null);
  if (!CIUDADES.has(src)) CIUDADES.set(src, fetch(new URL(src, import.meta.url).href + '?v=89').then(r => r.ok ? r.json() : null).catch(() => null)); return CIUDADES.get(src); }
// Un barrio entero (manzanas, edificios, verde, vías, muros, líneas de carril y árboles) en pocas mallas, para dar contexto sin pesar.
// Todo va en decímetros enteros: manz (manzanas) y verde son listas de polígonos [x0, z0, x1, z1, …]; edif: edificios [alto, color, techo, x0, z0, …] (color y techo son índices de pal);
// vias y ejes (de calle) son líneas; muros: muros y cercos [alto, x0, z0, …]; arb: árboles [x, z, x, z, …].
const TEX_VENT = {};
// torre de iluminación de patio: mástil cónico de chapa, corona redonda con los reflectores mirando hacia afuera y abajo, escalerita y pararrayos
function torreLuz(p) { const g = new THREE.Group(), os = oscuro(), H = Math.max(8, +p.alto || 32), n = Math.max(4, Math.min(24, p.focos | 0 || 12)), gris = mat(os ? '#7b838a' : '#b3bac0', { metalness: 0.55, roughness: 0.4 });
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.75, H, 12), gris); k.position.y = H / 2; g.add(sombra(k)); caja(g, -1.0, 0, -1.0, 1.0, 0.5, 1.0, mat(os ? '#5a6066' : '#b9bbb6', { roughness: 0.95 }));
  const r = 1.7, an = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 6, 24), gris); an.rotation.x = Math.PI / 2; an.position.y = H - 0.6; g.add(an); const an2 = an.clone(); an2.position.y = H + 0.4; g.add(an2);
  const lm = new THREE.MeshStandardMaterial({ color: '#f4f5f6', emissive: '#fff1cc', emissiveIntensity: os ? 1.6 : 0.2, roughness: 0.4 }), cajas = [];
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; cajas.push([Math.cos(a) * (r + 0.2), H - 0.1 + (i % 2) * 0.55, Math.sin(a) * (r + 0.2), -a, 0.5, 0.42, 0.62]); }
  lote(g, CAJA, lm, cajas, false); caja(g, -0.06, H, -0.06, 0.06, H + 3.2, 0.06, gris);
  if (os) { brillo(g, 0, H, 0, 3.2, '#ffe2b0', 0.7); pozo(g, 0, 0, H * 1.6, '#ffcf8a', 0.32); } return g; }
// detalle de piso de patio (se pone encima del hormigón, transparente): losas de 6 m con sus juntas, manchas de aceite, huellas de cubiertas, parches y bocas de desagüe.
// Un dibujo cubre 24 m; otro, de manchas grandes y suaves, cubre 160 m para que no se note la repetición.
const TEX_PATIO = {};
function texPatio(k) { if (TEX_PATIO[k]) return TEX_PATIO[k]; const N = k === 'macro' ? 512 : 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), R = azar(k === 'juntas' ? 7 : k === 'macro' ? 11 : 3);
  if (k === 'macro') { for (let i = 0; i < 70; i++) { const px = R() * N, py = R() * N, r = 20 + R() * 90, cl = R() < 0.55, gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, cl ? 'rgba(255,255,255,0.10)' : 'rgba(40,36,30,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(px - r, py - r, 2 * r, 2 * r); } }
  else { const m = N / 24;   // píxeles por metro
    if (k !== 'juntas') { for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(30,30,28,${0.04 + R() * 0.05})`; const w = (2 + R() * 4) * m, h = (2 + R() * 5) * m; x.fillRect(R() * N, R() * N, w, h); }   // parches de reparación
      for (let i = 0; i < 26; i++) { const px = R() * N, py = R() * N, r = (0.3 + R() * 1.4) * m, gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, `rgba(20,18,16,${0.18 + R() * 0.22})`); gr.addColorStop(1, 'rgba(20,18,16,0)'); x.fillStyle = gr; x.beginPath(); x.ellipse(px, py, r, r * (0.5 + R() * 0.6), R() * 3, 0, 7); x.fill(); }   // aceite
      x.lineCap = 'round'; for (let i = 0; i < 9; i++) { const y0 = R() * N, a = (R() - 0.5) * 0.5; x.strokeStyle = `rgba(25,25,25,${0.05 + R() * 0.05})`; x.lineWidth = (0.25 + R() * 0.15) * m; for (const o of [0, 1.9 * m]) { x.beginPath(); x.moveTo(-20, y0 + o); x.bezierCurveTo(N * 0.3, y0 + o + a * N * 0.3, N * 0.6, y0 + o - a * N * 0.2, N + 20, y0 + o + a * N * 0.1); x.stroke(); } }   // huellas
      for (let i = 0; i < 2; i++) { const px = (3 + Math.floor(R() * 4) * 6) * m, py = (3 + Math.floor(R() * 4) * 6) * m; x.fillStyle = 'rgba(40,42,44,0.55)'; x.fillRect(px - 0.3 * m, py - 0.3 * m, 0.6 * m, 0.6 * m); x.fillStyle = 'rgba(200,200,195,0.25)'; for (let j = 0; j < 4; j++) x.fillRect(px - 0.25 * m, py - 0.22 * m + j * 0.14 * m, 0.5 * m, 0.04 * m); } }   // desagües
    for (let i = 0; i <= 4; i++) { const p = Math.round(i * 6 * m); for (const [w, a] of [[3, 0.32], [1, 0.12]]) { x.fillStyle = `rgba(35,33,30,${a})`; x.fillRect(p - w / 2 + (w === 1 ? 2 : 0), 0, w, N); x.fillRect(0, p - w / 2 + (w === 1 ? 2 : 0), N, w); } }   // juntas de losa
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `rgba(${R() < 0.5 ? '255,255,250' : '30,28,25'},${R() * 0.05})`; x.fillRect(i * 6 * m + 2, j * 6 * m + 2, 6 * m - 4, 6 * m - 4); } }   // cada losa un poco distinta
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const e = k === 'macro' ? 160 : 24; t.repeat.set(1 / e, 1 / e); return (TEX_PATIO[k] = t); }
// vidrio de una torre: paños claros, una franja más oscura por piso y un parante cada tanto; el color lo pone el material
let TEX_VIDRIO = null;
function texVidrio() { if (TEX_VIDRIO) return TEX_VIDRIO; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(18,32,46,0.36)'; x.fillRect(0, 50, 64, 14); x.fillStyle = 'rgba(18,32,46,0.55)'; x.fillRect(0, 48, 64, 2); x.fillRect(0, 0, 2, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (TEX_VIDRIO = t); }
function texVentanas(k) { if (TEX_VENT[k]) return TEX_VENT[k]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
  if (k === 'v') { x.fillStyle = '#8b96a0'; x.fillRect(15, 14, 34, 32); x.fillStyle = '#aab4bd'; x.fillRect(15, 14, 34, 5); x.fillStyle = '#eceae4'; x.fillRect(0, 59, 64, 5); }
  else { x.fillStyle = '#dfe0de'; for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 2, 64); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (TEX_VENT[k] = t); }
const lineaDm = (a, i0 = 0) => { const P = []; for (let i = i0; i + 1 < a.length; i += 2) P.push([a[i] / 10, a[i + 1] / 10]); return P; };
const anilloDm = (a, i0 = 0) => { const P = lineaDm(a, i0), n = P.length; if (n > 2 && P[0][0] === P[n - 1][0] && P[0][1] === P[n - 1][1]) P.pop(); return P; };
const geoDe = (D, conUv) => { if (!D.ix.length) return null; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(D.pos, 3)); if (D.col) G.setAttribute('color', new THREE.Float32BufferAttribute(D.col, 3)); if (conUv) G.setAttribute('uv', new THREE.Float32BufferAttribute(D.uv, 2)); G.setIndex(D.ix); G.computeVertexNormals(); G.computeBoundingSphere(); return G; };
// prismas: de cada polígono { P, y0, y1, color, techo } salen la tapa de arriba y sus paredes (con el dibujo de la fachada repetido cada 3,2 m y un piso cada 3,1 m)
function prismas(L) { const T = { pos: [], col: [], ix: [] }, W = { pos: [], col: [], uv: [], ix: [] }, c = new THREE.Color();
  for (const q of L) { const P = q.P, n = P.length; if (n < 3) continue; c.set(q.techo || q.color); const b = T.pos.length / 3; for (const [x, z] of P) { T.pos.push(x, q.y1, z); T.col.push(c.r, c.g, c.b); }
    let tri = []; try { tri = THREE.ShapeUtils.triangulateShape(P.map(v => new THREE.Vector2(v[0], v[1])), []); } catch (e) {} for (const t of tri) T.ix.push(b + t[0], b + t[1], b + t[2]);
    c.set(q.color); const h = q.y1 - q.y0, v1 = Math.max(1, Math.round(h / 3.1)); let u = 0;
    for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], l = Math.hypot(B[0] - A[0], B[1] - A[1]), k = W.pos.length / 3, u0 = u / 3.2, u1 = Math.max(1, Math.round(l / 3.2)) + u0;
      W.pos.push(A[0], q.y0, A[1], B[0], q.y0, B[1], B[0], q.y1, B[1], A[0], q.y1, A[1]); for (let j = 0; j < 4; j++) W.col.push(c.r, c.g, c.b); W.uv.push(u0, 0, u1, 0, u1, v1, u0, v1); W.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); u = Math.round(u1) * 3.2; } }
  return { tapas: geoDe(T), paredes: geoDe(W, true) }; }
// franjas planas a lo largo de unas líneas (rieles, ejes de calle): ancho w, altura y, corridas d hacia un costado; gui = [lleno, vacío] las hace discontinuas
function franjas(Ls, w, y, d = 0, gui) { const D = { pos: [], ix: [] }; const quad = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az); if (l < 0.01) return; const nx = -(bz - az) / l, nz = (bx - ax) / l, k = D.pos.length / 3, ox = nx * d, oz = nz * d, hx = nx * w / 2, hz = nz * w / 2;
    D.pos.push(ax + ox - hx, y, az + oz - hz, bx + ox - hx, y, bz + oz - hz, bx + ox + hx, y, bz + oz + hz, ax + ox + hx, y, az + oz + hz); D.ix.push(k, k + 2, k + 1, k, k + 3, k + 2); };
  for (const P of Ls) { let acc = 0; for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1]; if (!gui) { quad(ax, az, bx, bz); continue; } const l = Math.hypot(bx - ax, bz - az), per = gui[0] + gui[1]; if (l < 0.01) continue;
      for (let s = -acc; s < l; s += per) { const s0 = Math.max(0, s), s1 = Math.min(l, s + gui[0]); if (s1 - s0 > 0.2) quad(ax + (bx - ax) * s0 / l, az + (bz - az) * s0 / l, ax + (bx - ax) * s1 / l, az + (bz - az) * s1 / l); } acc = (acc + l) % per; } }
  return geoDe(D); }
function murosDm(L, color) { const D = { pos: [], col: [], ix: [] }, c = new THREE.Color(color); for (const a of L) { const h = a[0] / 10, P = lineaDm(a, 1); for (let i = 0; i + 1 < P.length; i++) { const k = D.pos.length / 3; D.pos.push(P[i][0], 0, P[i][1], P[i + 1][0], 0, P[i + 1][1], P[i + 1][0], h, P[i + 1][1], P[i][0], h, P[i][1]); for (let j = 0; j < 4; j++) D.col.push(c.r, c.g, c.b); D.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } } return geoDe(D); }
// carro pórtico (straddle carrier): pasa por encima de una hilera de contenedores y los lleva colgando. Va a lo largo de X.
function straddle(p) { const g = new THREE.Group(), os = oscuro(), c = mat(os ? mix(p.color || '#c23b2a', '#000', 0.35) : (p.color || '#c23b2a'), { roughness: 0.5, metalness: 0.3 }), n = mat('#24282c', { roughness: 0.8 }), gr = mat('#5a6065', { roughness: 0.55, metalness: 0.45 }), v = mat('#2f4656', { roughness: 0.1, metalness: 0.6 }), am = mat('#e2b12a', { roughness: 0.5, metalness: 0.3 }), H = 13.2;
  for (const z of [-2.15, 2.15]) { caja(g, -4.6, 0.7, z - 0.35, 4.6, 1.5, z + 0.35, c); for (const x of [-3.9, -1.3, 1.3, 3.9]) malla(g, CILX, n, x, 0.6, z, 1.2, 1.2, 0.5); for (const x of [-3.6, 3.6]) caja(g, x - 0.3, 1.5, z - 0.3, x + 0.3, H, z + 0.3, c); caja(g, -3.9, H - 0.8, z - 0.35, 3.9, H, z + 0.35, c); }
  for (const x of [-3.6, 3.6]) caja(g, x - 0.35, H - 0.8, -2.5, x + 0.35, H, 2.5, c); caja(g, -2.6, H, -1.6, 1.2, H + 1.5, 1.6, gr);
  caja(g, 3.9, H - 2.6, -2.45, 5.5, H - 0.4, -0.6, c); caja(g, 5.45, H - 2.3, -2.3, 5.52, H - 0.9, -0.75, v, false);
  const ys = 9.5; caja(g, -6.05, ys, -1.2, 6.05, ys + 0.45, 1.2, am); for (const x of [-2.4, 2.4]) for (const z of [-0.9, 0.9]) caja(g, x - 0.05, ys + 0.45, z - 0.05, x + 0.05, H - 0.8, z + 0.05, gr, false);
  return g; }
// equipamiento de patio: [clave, nombre, opciones]
const URBANO = [['banco', 'Banco de plaza (madera y hierro)'], ['bancoH', 'Banco de hormigón'], ['bancoS', 'Banco sin respaldo'], ['picnic', 'Mesa de picnic'], ['mesaS', 'Mesa con sombrilla'], ['papelera', 'Papelera'], ['contenedor', 'Contenedor de basura'], ['bici', 'Bicicletero'], ['macC', 'Maceta cuadrada', { planta: 'arbusto' }], ['macL', 'Macetero largo', { planta: 'arbusto' }], ['macR', 'Maceta redonda', { planta: 'olivo' }], ['bolardo', 'Bolardo'], ['cono', 'Cono de seguridad'], ['tope', 'Tope de estacionamiento'], ['aire', 'Aire acondicionado (unidad exterior)'], ['chiller', 'Equipo de aire de techo'], ['tapa', 'Cámara de inspección (tapa)'], ['roca', 'Roca de jardín']];
function armarUrbano(p) { const g = new THREE.Group(), os = oscuro(), C = c => os ? mix(c, '#000', 0.4) : c, mad = mat(C(p.color || '#8a5a36'), { roughness: 0.7 }), hie = mat(C('#26292c'), { roughness: 0.45, metalness: 0.5 }), hor = mat(C(p.color || '#b9bab6'), { roughness: 0.95 }), met = mat(C(p.color || '#e4e6e4'), { roughness: 0.45, metalness: 0.2 }), bl = mat(C('#f3f4f2'), { roughness: 0.6 }), B = (x0, y0, z0, x1, y1, z1, m) => caja(g, x0, y0, z0, x1, y1, z1, m);
  const planta = (L, y) => { if (!p.planta) return; const k = { arbusto: 0.75, strelitzia: 0.6, olivo: 0.5, pino: 0.14, palmera: 0.22 }[p.planta] || 0.5; plantar(g, L.map(([x, z]) => ({ x, y, z, t: p.planta, k })), { R: azar(semilla(p)), noche: os, fino: FINO }); }, tierra = mat(C('#4a3a2b'), { roughness: 1 });
  const pie = x => { B(x - 0.03, 0, -0.24, x + 0.03, 0.04, 0.24, hie); B(x - 0.025, 0, -0.2, x + 0.025, 0.42, -0.15, hie); B(x - 0.025, 0, 0.15, x + 0.025, 0.42, 0.2, hie); B(x - 0.025, 0.38, -0.2, x + 0.025, 0.42, 0.2, hie); };
  switch (p.tipo) {
    case 'banco': for (const x of [-0.68, 0.68]) { pie(x); const r = B(x - 0.025, 0.42, -0.02, x + 0.025, 0.86, 0.03, hie); r.position.z = -0.24; r.rotation.x = -0.2; B(x - 0.03, 0.6, -0.2, x + 0.03, 0.64, 0.2, hie); } for (let i = 0; i < 5; i++) B(-0.8, 0.42, -0.2 + i * 0.086, 0.8, 0.45, -0.135 + i * 0.086, mad); for (let i = 0; i < 4; i++) { const t = B(-0.8, 0, -0.015, 0.8, 0.075, 0.015, mad); t.position.set(0, 0.52 + i * 0.1, -0.2 - i * 0.02); t.rotation.x = -0.2; } break;
    case 'bancoS': for (const x of [-0.65, 0.65]) pie(x); for (let i = 0; i < 5; i++) B(-0.8, 0.42, -0.21 + i * 0.086, 0.8, 0.45, -0.145 + i * 0.086, mad); break;
    case 'bancoH': B(-0.95, 0.36, -0.24, 0.95, 0.46, 0.24, hor); for (const x of [-0.7, 0.7]) B(x - 0.09, 0, -0.18, x + 0.09, 0.36, 0.18, hor); break;
    case 'picnic': for (let i = 0; i < 5; i++) B(-0.9, 0.72, -0.37 + i * 0.15, 0.9, 0.76, -0.235 + i * 0.15, mad); for (const s of [-1, 1]) { for (const u of [0, 1]) B(-0.9, 0.42, s * 0.72 - 0.14 + u * 0.145, 0.9, 0.46, s * 0.72 - 0.005 + u * 0.145, mad); B(s * 0.65 - 0.04, 0.36, -0.85, s * 0.65 + 0.04, 0.42, 0.85, mad); for (const q of [-1, 1]) { const l = B(s * 0.65 - 0.04, 0, -0.045, s * 0.65 + 0.04, 0.8, 0.045, mad); l.position.z = q * 0.42; l.rotation.x = -q * 0.45; } } break;
    case 'mesaS': cil(g, 0, 0.7, 0, 0.45, 0.03, met, CIL24); cil(g, 0, 0, 0, 0.025, 2.4, hie); cil(g, 0, 0, 0, 0.26, 0.05, hor, CIL24); { const s = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.42, 8, 1, true), mat(C(p.color || '#e9e2d0'), { roughness: 0.9, side: THREE.DoubleSide })); s.position.y = 2.35; g.add(sombra(s)); } for (const [x, z] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) { cil(g, x, 0.42, z, 0.19, 0.04, mad, CIL24); cil(g, x, 0, z, 0.03, 0.42, hie); } break;
    case 'papelera': cil(g, 0, 0.12, 0, 0.21, 0.6, mat(C(p.color || '#3f6b4a'), { roughness: 0.5, metalness: 0.2 }), CIL24); cil(g, 0, 0.72, 0, 0.23, 0.05, hie, CIL24); cil(g, 0, 0, 0, 0.05, 0.14, hie); break;
    case 'contenedor': B(-0.62, 0.16, -0.5, 0.62, 1.1, 0.5, mat(C(p.color || '#2f6b46'), { roughness: 0.6 })); B(-0.66, 1.1, -0.54, 0.66, 1.2, 0.54, mat(C(p.color || '#2a5e3e'), { roughness: 0.6 })); for (const x of [-0.5, 0.5]) for (const z of [-0.38, 0.38]) { const r = cil(g, x, 0, z, 0.09, 0.05, hie); r.rotation.z = Math.PI / 2; r.position.y = 0.09; } break;
    case 'bici': for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 8, 20, Math.PI), met); t.position.set(-1.2 + i * 0.6, 0.4, 0); t.rotation.y = Math.PI / 2; g.add(sombra(t)); for (const z of [-0.36, 0.36]) cil(g, -1.2 + i * 0.6, 0, z, 0.025, 0.4, met); } for (const z of [-0.36, 0.36]) B(-1.35, 0, z - 0.03, 1.35, 0.04, z + 0.03, met); break;
    case 'macC': B(-0.3, 0, -0.3, 0.3, 0.55, 0.3, hor); B(-0.26, 0.55, -0.26, 0.26, 0.56, 0.26, tierra); planta([[0, 0]], 0.54); break;
    case 'macL': B(-0.9, 0, -0.24, 0.9, 0.5, 0.24, hor); B(-0.86, 0.5, -0.2, 0.86, 0.51, 0.2, tierra); planta([[-0.58, 0], [0, 0], [0.58, 0]], 0.49); break;
    case 'macR': cil(g, 0, 0, 0, 0.36, 0.6, hor, CIL24); cil(g, 0, 0.6, 0, 0.32, 0.01, tierra, CIL24); planta([[0, 0]], 0.59); break;
    case 'bolardo': cil(g, 0, 0, 0, 0.075, 0.85, mat(C(p.color || '#e0b021'), { roughness: 0.5 }), CIL24); for (const y of [0.55, 0.7]) cil(g, 0, y, 0, 0.078, 0.06, hie, CIL24); break;
    case 'cono': { B(-0.18, 0, -0.18, 0.18, 0.03, 0.18, hie); const n = mat(C(p.color || '#f0622a'), { roughness: 0.6 }), c = (y0, y1, m, e = 0) => { const r = y => 0.14 - y * 0.165 + e, k = new THREE.Mesh(new THREE.CylinderGeometry(r(y1), r(y0), y1 - y0, 20), m); k.position.y = (y0 + y1) / 2; g.add(sombra(k)); }; c(0.03, 0.72, n); c(0.3, 0.42, bl, 0.004); c(0.52, 0.6, bl, 0.004); } break;
    case 'tope': B(-0.85, 0, -0.08, 0.85, 0.11, 0.08, hor); for (const x of [-0.55, 0, 0.55]) B(x - 0.12, 0.02, -0.083, x + 0.12, 0.115, 0.083, mat(C('#e6c229'), { roughness: 0.7 })); break;
    case 'aire': case 'chiller': { const w = p.tipo === 'aire' ? 0.42 : 1.1, h = p.tipo === 'aire' ? 0.6 : 1.3, d = p.tipo === 'aire' ? 0.16 : 0.75; B(-w, 0.08, -d, w, 0.08 + h, d, met); for (const x of [-w + 0.1, w - 0.1]) B(x - 0.04, 0, -d - 0.02, x + 0.04, 0.08, d + 0.02, hie); const n = p.tipo === 'aire' ? 1 : 2; for (let i = 0; i < n; i++) { const r = p.tipo === 'aire' ? 0.24 : 0.42, x = n > 1 ? (i ? 0.52 : -0.52) : -0.1, k = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 28), hie); if (n > 1) k.position.set(x, 0.09 + h, 0); else { k.rotation.x = Math.PI / 2; k.position.set(x, 0.08 + h / 2, d); } g.add(k); for (const e of [0.35, 0.68, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(r * e, 0.006, 6, 28), met); a.position.copy(k.position); if (n > 1) { a.rotation.x = Math.PI / 2; a.position.y += 0.015; } else a.position.z += 0.015; g.add(a); } } } break;
    case 'tapa': B(-0.4, 0, -0.4, 0.4, 0.05, 0.4, hor); B(-0.32, 0.05, -0.32, 0.32, 0.06, 0.32, mat(C('#6f7376'), { roughness: 0.6, metalness: 0.5 })); break;
    default: { const G = new THREE.IcosahedronGeometry(0.5, 2), a = G.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = 1 + 0.16 * Math.sin(v.x * 7 + v.z * 5) * Math.cos(v.y * 6 + v.x * 3) + 0.07 * Math.sin(v.z * 17 + v.y * 13); a.setXYZ(i, v.x * k * 1.5, v.y * k * 0.85, v.z * k); } G.computeVertexNormals(); const k = new THREE.Mesh(G, hor); k.position.y = 0.2; g.add(sombra(k)); } }
  return g; }
// equipos de una planta (22/12, edificio de producción): el «módulo» con `maq` se dibuja como la máquina que es. El dato sigue siendo un módulo común.
const MAQUINAS = [['', 'Ninguno (es una construcción)'], ['equipo', 'Máquina de acero inoxidable'], ['mesa', 'Mesa de trabajo de acero'], ['mesada', 'Mesada con pileta'], ['uta', 'Unidad de tratamiento de aire'], ['pass', 'Pasamateriales (dos puertas de vidrio)'], ['estante', 'Estantería con cajas'], ['estanteP', 'Estantería de ángulo ranurado con cajas plásticas'], ['armario', 'Armario de dos puertas'], ['bidon', 'Tanque chico'], ['reactor', 'Reactor de acero con agitador'], ['consola', 'Consola de mando con pantalla'], ['carro', 'Carro de acero con equipo'], ['mueblada', 'Mesada con pileta y puertas'], ['camaraFria', 'Cámara fría de paneles'], ['inspeccion', 'Mesa de revisado con lámpara'], ['liofilizador', 'Liofilizador empotrado'], ['llenadora', 'Línea de llenado con mesa giratoria'], ['flujo', 'Módulo de flujo laminar'], ['lockers', 'Lockers'], ['zapatera', 'Casillero abierto (calzado)'], ['banco', 'Banco de acero'], ['paso', 'Banco de paso a sector limpio'], ['agua', 'Dispensador de agua']];
function maquina(p) { const g = new THREE.Group(), os = oscuro(), C = c => os ? mix(c, '#000', 0.4) : c, w = p.ancho / 2, d = p.fondo / 2, h = +p.altoM || 1.8, ino = mat(C(p.color || '#c5cbcf'), { roughness: 0.32, metalness: 0.7 }), osc = mat(C('#3a4046'), { roughness: 0.5, metalness: 0.4 }), bl = mat(C('#eef1f2'), { roughness: 0.5, metalness: 0.1 }), vid = mat(os ? '#5d7480' : '#a9c6d2', { roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.45 }), az = mat('#1c6fb8', { emissive: '#1c6fb8', emissiveIntensity: 0.5, roughness: 0.4 });
  const B = (x0, y0, z0, x1, y1, z1, m, s) => caja(g, x0, y0, z0, x1, y1, z1, m, s), patas = (y, e = 0.05) => { for (const x of [-w + e, w - e]) for (const z of [-d + e, d - e]) B(x - 0.022, 0, z - 0.022, x + 0.022, y, z + 0.022, ino); }, lx = w >= d;   // lx: el lado largo va por x
  const cara = (s, u0, u1, y0, y1, e, m) => lx ? B(u0, y0, s > 0 ? d : -d - e, u1, y1, s > 0 ? d + e : -d, m, false) : B(s > 0 ? w : -w - e, y0, u0, s > 0 ? w + e : -w, y1, u1, m, false), L = lx ? w : d;
  if (p.maq === 'mesa' || p.maq === 'mesada') { patas(h - 0.04); B(-w, h - 0.04, -d, w, h, d, ino); B(-w + 0.04, 0.2, -d + 0.04, w - 0.04, 0.22, d - 0.04, ino); if (p.maq === 'mesada') { const q = Math.min(w, d) * 0.55; B(-q, h - 0.02, -q, q, h + 0.004, q, osc, false); B(-w, h, lx ? -d : -d, lx ? w : -w + 0.02, h + 0.12, lx ? -d + 0.02 : d, ino); cil(g, lx ? 0 : -w + 0.07, h, lx ? -d + 0.07 : 0, 0.014, 0.28, ino); } }
  else if (p.maq === 'estante') { patas(h, 0.02); for (let i = 0; i < 4; i++) { const y = 0.12 + i * (h - 0.2) / 3; B(-w, y, -d, w, y + 0.025, d, ino); if (i < 3) { const R = azar(semilla(p) + i * 17), n = Math.max(1, Math.round(L / 0.2)); for (let k = 0; k < n; k++) if (R() < 0.8) { const a = -L + 0.05 + k * (2 * L - 0.1) / n, b = a + (2 * L - 0.1) / n - 0.03, t = y + 0.025 + 0.2 + R() * 0.22, m = mat(C(['#b98d5c', '#c9a274', '#e6e8e6', '#a97c4d'][(R() * 4) | 0]), { roughness: 0.9 }), q = 0.8; lx ? B(a, y + 0.025, -d * q, b, t, d * q, m) : B(-w * q, y + 0.025, a, w * q, t, b, m); } } } }
  else if (p.maq === 'estanteP') { const an = mat(C('#7c868c'), { roughness: 0.6, metalness: 0.15 }), es = mat(C('#9aa6aa'), { roughness: 0.6, metalness: 0.1 }), pl = mat(C('#cfd3d0'), { roughness: 0.35 }), ta = mat(C('#e3e6e3'), { roughness: 0.4 }), pa = mat(C('#f7f7f4'), { roughness: 0.8 }), R = azar(semilla(p)), D = lx ? d : w, y0 = 0.1, N = 5, pa_ = (h - 0.34 - y0) / (N - 1), n = Math.max(1, Math.round(2 * L / 0.42)), b = (2 * L - 0.08) / n;
    const U = (u0, y, v0, u1, y1, v1, m, q) => lx ? B(u0, y, v0, u1, y1, v1, m, q) : B(v0, y, u0, v1, y1, u1, m, q);   // u: a lo largo · v: a lo hondo
    for (const u of [-1, 1]) for (const v of [-1, 1]) { U(u > 0 ? L - 0.04 : -L, 0, v > 0 ? D - 0.004 : -D, u > 0 ? L : -L + 0.04, h, v > 0 ? D : -D + 0.004, an); U(u > 0 ? L - 0.004 : -L, 0, v > 0 ? D - 0.04 : -D, u > 0 ? L : -L + 0.004, h, v > 0 ? D : -D + 0.04, an); }
    for (const u of [-L, L]) for (const v of [-1, 1]) { const a = pa_ * 2, k = U(u - 0.002, 0, -0.0125, u + 0.002, Math.hypot(a, 2 * D), 0.0125, an, false); k.position.y = y0 + pa_ + 0.03; k.rotation[lx ? 'x' : 'z'] = v * Math.atan2(2 * D, a); }   // cruces de los costados
    for (let i = 0; i < N; i++) { const y = y0 + i * pa_, t = Math.min(0.29, pa_ - 0.07); U(-L, y, -D, L, y + 0.035, D, es); const co = C(['#ded9cc', '#ded9cc', '#a7766f', '#6b3a3f', '#5a3438'][i]);
      for (let k = 0; k < n; k++) { if (R() < 0.08) continue; const u = -L + 0.04 + k * b + 0.015, u1 = u + b - 0.03, Y = y + 0.035, ll = t * (0.5 + R() * 0.25), v = D - 0.05; U(u + 0.012, Y, -v, u1 - 0.012, Y + ll, v, mat(mix(co, C('#cfd3d0'), 0.35), { roughness: 0.4 })); U(u + 0.006, Y + ll, -v - 0.004, u1 - 0.006, Y + t, v + 0.004, pl); U(u, Y + t, -v - 0.012, u1, Y + t + 0.025, v + 0.012, ta);
        for (const q of [-1, 1]) U(u + b * 0.28, Y + t * 0.3, q > 0 ? v + 0.004 : -v - 0.007, u1 - b * 0.18, Y + t * 0.78, q > 0 ? v + 0.007 : -v - 0.004, pa, false); } } }   // contenido, caja, tapa y etiqueta
  else if (p.maq === 'armario') { const cu = mat(C(p.color || '#a5a7b0'), { roughness: 0.6 }), pu = mat(C(mix(p.color || '#a5a7b0', '#ffffff', 0.08)), { roughness: 0.55 }); B(-w, 0, -d, w, h, d - 0.02, cu); for (const s of [-1, 1]) { B(s > 0 ? 0.003 : -w + 0.004, 0.05, d - 0.02, s > 0 ? w - 0.004 : -0.003, h - 0.025, d, pu); B(s * 0.05 - 0.008, h * 0.46, d, s * 0.05 + 0.008, h * 0.53, d + 0.03, osc, false); } B(-w, h - 0.02, -d, w, h, d + 0.006, cu); }   // el frente mira hacia z+
  else if (p.maq === 'bidon') { cil(g, 0, 0.12, 0, Math.min(w, d), h - 0.12, ino, CIL24); cil(g, 0, h, 0, Math.min(w, d) * 0.6, 0.05, osc, CIL24); for (const a of [0, 2.1, 4.2]) cil(g, Math.cos(a) * w * 0.75, 0, Math.sin(a) * d * 0.75, 0.02, 0.13, ino); }
  else if (p.maq === 'reactor') { const R = Math.min(w, d), gi = mat(C('#2b3034'), { roughness: 0.45, metalness: 0.3 }), br = mat(C('#e3e7e9'), { roughness: 0.24, metalness: 0.5 }), y0 = h * 0.2, y1 = h * 0.62, T = (r, y, e, m) => cil(g, 0, y, 0, r, e, m, CIL24), D = (y, k) => { const q = new THREE.Mesh(new THREE.SphereGeometry(R * 0.86, 24, 10, 0, 6.2832, 0, Math.PI / 2), br); q.scale.y = k; q.position.y = y; g.add(sombra(q)); };
    for (const a of [0.8, 2.4, 3.9, 5.5]) { const x = Math.cos(a) * R * 0.78, z = Math.sin(a) * R * 0.78; cil(g, x, 0.03, z, 0.022, y0, ino); cil(g, x, 0, z, 0.045, 0.03, osc); }
    T(R * 0.94, y0, y1 - y0, br); for (const y of [y0, y1 - 0.02]) T(R * 0.97, y, 0.02, ino); D(y0 + 0.01, -0.3); T(R * 0.86, y1, 0.07, br); T(R * 0.96, y1 + 0.06, 0.035, ino); D(y1 + 0.095, 0.34); const y2 = y1 + 0.095;   // camisa, brida y tapa abovedada
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; cil(g, Math.cos(a) * R * 0.95, y1 + 0.03, Math.sin(a) * R * 0.95, 0.014, 0.1, osc); }
    for (const [a, l] of [[0.5, 0.16], [2.2, 0.22], [4, 0.13]]) { const x = Math.cos(a) * R * 0.52, z = Math.sin(a) * R * 0.52; cil(g, x, y2 + R * 0.18, z, 0.02, l, br); cil(g, x, y2 + R * 0.18 + l, z, 0.034, 0.014, ino); }
    const m0 = y2 + R * 0.27, mm = Math.max(0.12, h - m0 - 0.12); cil(g, 0, m0, 0, 0.05, 0.12, br); cil(g, 0, m0 + 0.12, 0, Math.min(0.1, R * 0.32), mm, gi, CIL24); B(0.03, m0 + 0.14, -0.05, Math.min(0.17, R * 0.6), m0 + 0.14 + mm * 0.6, 0.05, gi); cil(g, 0, 0.12, 0, 0.022, y0 - 0.16, br); B(-0.02, 0.14, -0.02, 0.1, 0.17, 0.02, osc); B(R * 0.55, y1 - 0.24, R * 0.72, R * 0.72, y1 - 0.12, R * 0.78, bl); }   // motor del agitador, descarga de fondo y etiqueta
  else if (p.maq === 'consola') { const ga = mat(C('#aeb6bb'), { roughness: 0.4, metalness: 0.45 }), ne = mat('#1d2125', { roughness: 0.5 }), y = h * 0.52, lz = mat('#8fd0f0', { emissive: '#6fc3ee', emissiveIntensity: 0.7 }); B(-w, 0, -d, w, 0.05, d, osc); B(-0.06, 0.05, -0.05, 0.06, y, 0.05, ino); B(-w, y, -d * 0.8, w, h - 0.14, d * 0.7, ga); B(-w * 0.94, h - 0.14, -d * 0.8, w, h, d * 0.86, ne); const f = d * 0.7;
    B(0, y + (h - y) * 0.3, f, w * 0.8, h - 0.2, f + 0.012, ne, false); B(w * 0.08, y + (h - y) * 0.36, f + 0.012, w * 0.72, h - 0.23, f + 0.016, lz, false); B(-w * 0.8, h - 0.11, d * 0.86, -w * 0.1, h - 0.03, d * 0.86 + 0.006, lz, false); for (let i = 0; i < 6; i++) B(-w * 0.85 + (i % 2) * w * 0.35, y + 0.05 + (i >> 1) * 0.075, f, -w * 0.65 + (i % 2) * w * 0.35, y + 0.085 + (i >> 1) * 0.075, f + 0.014, mat(['#2f9a55', '#c23b30', '#e8e8e4', '#e0a81f', '#2b3034', '#2b3034'][i]), false); }   // el frente mira hacia z+
  else if (p.maq === 'carro') { const y = h - 0.2; for (const x of [-w + 0.03, w - 0.03]) for (const z of [-d + 0.03, d - 0.03]) { cil(g, x, 0.09, z, 0.014, y - 0.09, ino); cil(g, x, 0, z, 0.035, 0.08, osc); } for (const q of [0.28, y - 0.02]) B(-w, q, -d, w, q + 0.02, d, ino); const pl = mat(C('#e9e7de'), { roughness: 0.5 }), a = w * 0.78, b = d * 0.7; B(-a, y, -b, a, y + 0.13, b, pl); B(-a * 0.9, y + 0.13, -b * 0.9, a * 0.9, y + 0.19, b * 0.1, pl); B(-a * 0.5, y + 0.19, -b * 0.8, a * 0.5, y + 0.195, -b * 0.05, mat('#2b3a44', { roughness: 0.2 }), false); }
  else if (p.maq === 'mueblada') { const n = Math.max(1, Math.round(2 * w / 0.5)), a = 2 * w / n, q = Math.min(0.32, w * 0.4), z1 = d - 0.03, u = w * 0.25; B(-w + 0.01, 0.1, -d, w - 0.01, h - 0.22, z1 - 0.02, ino); B(-w + 0.03, 0, -d + 0.02, w - 0.03, 0.1, z1 - 0.06, osc); for (let i = 0; i < n; i++) { const x = -w + i * a; B(x + 0.006, 0.11, z1 - 0.02, x + a - 0.006, h - 0.05, z1, ino); B(x + (i % 2 ? 0.05 : a - 0.065), h * 0.55, z1, x + (i % 2 ? 0.065 : a - 0.05), h * 0.72, z1 + 0.025, osc, false); }
    const y = h - 0.035, zp = [-d * 0.55, d * 0.55]; for (const x of [-w + 0.01, w - 0.025]) B(x, h - 0.22, -d, x + 0.015, y, z1 - 0.02, ino); B(-w + 0.01, h - 0.22, z1 - 0.03, w - 0.01, y, z1 - 0.02, ino, false); for (const [x0, x1, z0, z2] of [[-w, u - q, -d, d], [u + q, w, -d, d], [u - q, u + q, -d, zp[0]], [u - q, u + q, zp[1], d]]) B(x0, y, z0, x1, h, z2, ino); B(u - q, h - 0.22, zp[0], u + q, h - 0.2, zp[1], osc, false); B(-w, h, -d, w, h + 0.1, -d + 0.015, ino); cil(g, u, h, -d * 0.75, 0.013, 0.26, ino); B(u - 0.012, h + 0.24, -d * 0.75, u + 0.012, h + 0.262, -d * 0.1, ino); }   // la pileta queda hundida; el frente mira hacia z+
  else if (p.maq === 'camaraFria') { const pa = mat(C('#e6e9df'), { roughness: 0.55 }), gr = mat(C('#8b9498'), { roughness: 0.5, metalness: 0.2 }), bc = mat(C('#eeefea'), { roughness: 0.45 }), ne = mat('#23272b', { roughness: 0.5 }), n = Math.max(2, Math.round(2 * w / 0.6)), pw = Math.min(0.95, w * 0.8), x0 = -w * 0.42, x1 = x0 + pw, ph = Math.min(2, h - 0.2);
    B(-w, 0, -d, w, h, d, pa); for (const x of [-w, w - 0.06]) for (const z of [-d, d - 0.06]) B(x - 0.006, 0, z - 0.006, x + 0.066, h + 0.005, z + 0.066, gr); B(-w - 0.008, 0, -d - 0.008, w + 0.008, 0.09, d + 0.008, gr); B(-w - 0.006, h - 0.03, -d - 0.006, w + 0.006, h + 0.006, d + 0.006, gr); for (let i = 1; i < n; i++) B(-w + 2 * w * i / n - 0.002, 0.1, d, -w + 2 * w * i / n + 0.002, h - 0.04, d + 0.003, gr, false);
    B(x0 - 0.03, 0.06, d, x1 + 0.03, ph + 0.03, d + 0.02, gr); B(x0, 0.08, d + 0.02, x1, ph, d + 0.09, pa); for (const y of [0.35, ph - 0.3]) B(x1 - 0.02, y, d + 0.09, x1 + 0.05, y + 0.14, d + 0.115, gr); B(x0 + 0.02, 1.02, d + 0.09, x0 + 0.14, 1.12, d + 0.14, ne);   // puerta con burlete, bisagras y cierre
    const t = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.8, 0.13), new THREE.MeshStandardMaterial({ map: textoTex(p.rotulo || 'CÁMARA FRÍA (2 °C - 8 °C)', '#e8cf1c', '#20242a', 768, 128), roughness: 0.6 })); t.position.set((x0 + x1) / 2, ph - 0.12, d + 0.0915); g.add(t);
    for (const [a, b, e] of [[x1 + 0.1, w - 0.1, 0.42], [-w + 0.04, x0 - 0.08, 0.3]]) if (b - a > 0.2) { B(a, 1.3, d, b, 2.08, d + e, bc); B(a, 1.3, d + e, b, 1.47, d + e + 0.004, gr); B(a + (b - a) * 0.35, 1.36, d + e + 0.004, a + (b - a) * 0.7, 1.42, d + e + 0.01, ne, false); B(a + (b - a) * 0.42, 1.375, d + e + 0.01, a + (b - a) * 0.6, 1.405, d + e + 0.013, mat('#ff5040', { emissive: '#ff3a2a', emissiveIntensity: 0.9 }), false); for (const y of [1.52, 1.98]) B(b - 0.045, y, d + e, b - 0.02, y + 0.06, d + e + 0.012, ne, false); } }   // equipos de frío con su termostato; el frente mira hacia z+
  else if (p.maq === 'inspeccion') { patas(h - 0.04); B(-w, h - 0.04, -d, w, h, d, ino); B(-w + 0.04, 0.2, -d + 0.04, w - 0.04, 0.22, d - 0.04, ino); const a = Math.min(0.34, w * 0.5), ne = mat('#22262a', { roughness: 0.6 }); B(-a, h, -0.12, -a + 0.012, h + 0.44, 0.14, ino); B(a - 0.012, h, -0.12, a, h + 0.44, 0.14, ino); B(-a, h, -0.12, 0, h + 0.44, -0.108, bl); B(0, h, -0.12, a, h + 0.44, -0.108, ne); B(-a - 0.01, h + 0.44, -0.14, a + 0.01, h + 0.5, 0.2, ne); B(-a + 0.03, h + 0.43, -0.02, a - 0.03, h + 0.44, 0.17, mat('#ffffff', { emissive: '#fff6e0', emissiveIntensity: 1.1 }), false); }   // fondo mitad blanco y mitad negro, con la luz arriba
  else if (p.maq === 'liofilizador') { const ac = mat(C('#d3d8db'), { roughness: 0.34, metalness: 0.5 }), ne = mat('#1b1f23', { roughness: 0.35, metalness: 0.2 }), k = w * 0.62, a = -w + 0.08, b = a + k * 0.82, c = b + 0.1, e = w - 0.08; B(-w, 0, -d, w, h, d - 0.05, ac); B(-w, 0.62, d - 0.05, w, h, d - 0.02, ac); B(-w + 0.01, 0.06, d - 0.05, w - 0.01, 0.6, d, ac); B(-w, 0, d - 0.05, w, 0.06, d - 0.02, osc);
    B(a, 0.85, d - 0.02, b, h - 0.2, d, osc); B(a + 0.03, 0.88, d, b - 0.03, h - 0.23, d + 0.008, ac, false); B(a + 0.12, h - 0.62, d + 0.008, b - 0.12, h - 0.36, d + 0.014, mat('#4aa3c4', { emissive: '#2f86a8', emissiveIntensity: 0.7 }), false); for (let i = 0; i < 6; i++) B(a + 0.1 + i * (b - a - 0.24) / 5, h - 0.78, d + 0.008, a + 0.14 + i * (b - a - 0.24) / 5, h - 0.74, d + 0.02, mat(['#c23b30', '#e8e8e4', '#e8e8e4', '#2f9a55', '#e8e8e4', '#e0a81f'][i]), false); for (const u of [0.38, 0.62]) B(a + (b - a) * u - 0.03, 1.1, d + 0.008, a + (b - a) * u + 0.03, 1.16, d + 0.04, ne, false);
    B(c, 0.68, d - 0.02, e, h - 0.08, d + 0.07, ac); const x0 = c + 0.16, x1 = e - 0.16, y0 = 1, y1 = h - 0.3; B(x0 - 0.05, y0 - 0.05, d + 0.07, x1 + 0.05, y1 + 0.05, d + 0.085, ne); for (let i = 0; i < 7; i++) { const y = y0 + 0.05 + i * (y1 - y0 - 0.1) / 6; B(x0, y, d + 0.085, x1, y + 0.02, d + 0.09, ino, false); } B(x0, y0, d + 0.09, x1, y1, d + 0.1, vid, false).renderOrder = 2; for (const y of [0.85, h - 0.3]) B(e - 0.02, y, d, e + 0.05, y + 0.16, d + 0.09, osc); B(c + 0.03, 1.35, d + 0.07, c + 0.07, 1.65, d + 0.13, osc); }   // tablero, puerta con vidrio y bandejas; el cuerpo queda del otro lado de la pared
  else if (p.maq === 'llenadora') { const D = Math.min(d, 0.55), R = Math.min(d, w * 0.36), xt = -w + R, a = xt + R * 0.86, y = 0.92, bn = mat(C('#edeff0'), { roughness: 0.4 }), al = mat(C('#c4cacd'), { roughness: 0.4, metalness: 0.4 }), ne = mat('#24282c', { roughness: 0.5, metalness: 0.2 }), pie = (x, z) => { cil(g, x, 0, z, 0.055, 0.02, osc); cil(g, x, 0.02, z, 0.013, 0.13, ino); };
    for (const x of [a + 0.08, w - 0.08]) for (const z of [-D + 0.08, D - 0.08]) pie(x, z); B(a, 0.14, -D, w, y, D, ino); B(a - 0.01, y, -D - 0.01, w + 0.01, y + 0.03, D + 0.01, al);   // base y mesada
    for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) pie(xt + x * R / 0.5, z * R / 0.5); B(xt - R * 0.68, 0.14, -R * 0.68, xt + R * 0.68, y - 0.14, R * 0.68, ino); cil(g, xt, y - 0.14, 0, R * 0.94, 0.12, ino, CIL24); cil(g, xt, y - 0.02, 0, R, 0.05, bn, CIL24); cil(g, xt, y + 0.03, 0, R * 0.56, 0.012, ino, CIL24); cil(g, xt, y + 0.04, 0, R * 0.3, 0.07, bn, CIL24);
    const G = new THREE.InstancedMesh(CIL, mat(C('#4a3a30'), { roughness: 0.3 }), 66), M = new THREE.Matrix4(); for (let i = 0; i < 66; i++) { const f = i % 2, q = i / 66 * 5.6 + 0.5, u = R * (f ? 0.86 : 0.74); M.makeScale(0.034, 0.075, 0.034).setPosition(xt + Math.cos(q) * u, y + 0.068, Math.sin(q) * u); G.setMatrixAt(i, M); } g.add(sombra(G));   // frascos sobre el plato
    B(xt + R * 0.5, y + 0.05, D * 0.35, w - 0.15, y + 0.075, D * 0.35 + 0.09, ino); const L0 = a + 0.1, L1 = w - 0.1, l = L1 - L0; for (const [u, q] of [[0.3, 0.17], [0.68, 0.22]]) { cil(g, L0 + l * u, y + 0.03, 0.02, 0.07, 0.12, ino, CIL24); cil(g, L0 + l * u, y + 0.15, 0.02, q, 0.02, bn, CIL24); }
    for (const [u, t] of [[0.12, 0.75], [0.48, 0.9], [0.88, 0.6]]) { const x = L0 + l * u; B(x - 0.1, y + 0.03, -D * 0.75, x + 0.1, y + t, -D * 0.35, ne); B(x - 0.13, y + t * 0.7, -D * 0.4, x + 0.13, y + t * 0.7 + 0.1, D * 0.2, ino); for (const e of [-0.08, 0, 0.08]) cil(g, x + e, y + t * 0.35, D * 0.12, 0.009, t * 0.35, ino); }
    for (const x of [a + 0.02, w - 0.02]) for (const z of [-D + 0.02, D - 0.02]) B(x - 0.02, y + 0.03, z - 0.02, x + 0.02, h, z + 0.02, al); for (const z of [-D + 0.02, D - 0.02]) { B(a, h - 0.04, z - 0.02, w, h, z + 0.02, al); B(a + 0.04, y + 0.25, z - 0.004, w - 0.04, h - 0.04, z + 0.004, vid, false).renderOrder = 2; } B(w - 0.024, y + 0.03, -D + 0.04, w - 0.016, h - 0.04, D - 0.04, vid, false).renderOrder = 2; for (const x of [a + 0.02, w - 0.02]) B(x - 0.02, h - 0.04, -D, x + 0.02, h, D, al); }
  else if (p.maq === 'flujo') { const al = mat(C('#cfd4d6'), { roughness: 0.4, metalness: 0.4 }), cu = mat(os ? '#7e8c92' : '#e4eff2', { roughness: 0.15, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }), lz = mat('#ffffff', { emissive: '#f3f8ff', emissiveIntensity: 0.9 }); for (const x of [-w, w - 0.08]) for (const z of [-d, d - 0.08]) B(x, 0, z, x + 0.08, h, z + 0.08, al); for (const z of [-d, d - 0.08]) B(-w, h - 0.12, z, w, h, z + 0.08, al); for (const x of [-w, w - 0.08]) B(x, h - 0.12, -d, x + 0.08, h, d, al);
    const n = Math.max(1, Math.round(2 * w / 1.2)), m = Math.max(1, Math.round(2 * d / 1.2)), ax = (2 * w - 0.16) / n, az_ = (2 * d - 0.16) / m, te = o => { o.userData.techo = true; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) te(B(-w + 0.1 + i * ax, h - 0.08, -d + 0.1 + j * az_, -w + 0.06 + (i + 1) * ax, h - 0.02, -d + 0.06 + (j + 1) * az_, bl, false)); for (const z of [-d * 0.5, d * 0.5]) te(B(-w + 0.3, h - 0.12, z - 0.04, w - 0.3, h - 0.08, z + 0.04, lz, false));
    for (const x of [-w + 0.04, w - 0.04]) B(x - 0.005, 0.12, -d + 0.08, x + 0.005, h - 0.12, d - 0.08, cu, false).renderOrder = 3; }   // filtros y luces arriba, cortinas a los costados
  else if (p.maq === 'lockers') { const cu = mat(C('#a3a2a6'), { roughness: 0.55, metalness: 0.1 }), pu = mat(C('#b3b1b3'), { roughness: 0.5, metalness: 0.1 }), ne = mat('#3a3c40', { roughness: 0.7 }), cr = mat(C('#dedbd0'), { roughness: 0.5 }), n = Math.max(1, Math.round(2 * w / 0.31)), m = Math.max(1, Math.round(+p.filas || 4)), y0 = 0.14, a = 2 * w / n, b = (h - y0 - 0.03) / m; for (const x of [-w + 0.03, w - 0.07]) for (const z of [-d + 0.03, d - 0.07]) B(x, 0, z, x + 0.04, y0, z + 0.04, cu); B(-w, y0, -d, w, h, d - 0.014, cu);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = -w + i * a + 0.016, y = y0 + j * b + 0.016, q = a - 0.03, t = b - 0.026; B(x, y, d - 0.014, x + q, y + t, d, pu); for (const u of [0.12, 0.34]) for (let k = 0; k < 3; k++) B(x + q * u, y + t - 0.07 - k * 0.022, d, x + q * (u + 0.16), y + t - 0.062 - k * 0.022, d + 0.002, ne, false); B(x + q * 0.62, y + t - 0.085, d, x + q * 0.9, y + t - 0.05, d + 0.003, cr, false); B(x + q * 0.12, y + t * 0.4, d, x + q * 0.26, y + t * 0.68, d + 0.004, cr, false); B(x + q * 0.155, y + t * 0.43, d + 0.004, x + q * 0.225, y + t * 0.65, d + 0.006, ne, false); B(x + q * 0.16, y + t * 0.27, d, x + q * 0.22, y + t * 0.33, d + 0.018, ino, false); } }   // el frente mira hacia z+
  else if (p.maq === 'zapatera') { const bc = mat(C('#f4f3ef'), { roughness: 0.6 }), n = Math.max(1, Math.round(2 * w / 0.3)), m = Math.max(2, Math.round(h / 0.27)), R = azar(semilla(p)), e = 0.018; B(-w, 0, -d, w, h, -d + 0.01, bc); for (let i = 0; i <= n; i++) { const x = -w + i * (2 * w - e) / n; B(x, 0, -d, x + e, h, d, bc); } for (let j = 0; j <= m; j++) { const y = 0.05 + j * (h - 0.05 - e) / m; B(-w, y, -d, w, y + e, d, bc); if (j < m) for (let i = 0; i < n; i++) if (R() < 0.35) { const x = -w + (i + 0.5) * 2 * w / n, c = mat(C(['#23262b', '#e9e8e3', '#2c3c57'][(R() * 3) | 0]), { roughness: 0.8 }); for (const q of [-0.055, 0.055]) { B(x + q - 0.042, y + e, -d + 0.06, x + q + 0.042, y + e + 0.045, d - 0.03, c); B(x + q - 0.038, y + e + 0.045, -d + 0.06, x + q + 0.038, y + e + 0.09, -d + 0.17, c); } } } }
  else if (p.maq === 'banco') { B(-w, h - 0.035, -d, w, h, d, ino); for (const x of [-w + 0.15, w - 0.15]) { B(x - 0.02, 0, -0.02, x + 0.02, h - 0.035, 0.02, ino); B(x - 0.06, 0, -d + 0.04, x + 0.06, 0.012, d - 0.04, ino); } }
  else if (p.maq === 'paso') { const pi = matPiso('vinilico'); B(-w, 0, -d, w, h, d, tenido(pi, '#cdc6c0')).userData.noChoca = true; }
  else if (p.maq === 'agua') { const ga = mat(C('#8f949a'), { roughness: 0.5 }), az2 = mat(os ? '#3f6f8a' : '#8fc3dd', { roughness: 0.1, transparent: true, opacity: 0.6 }), y = h * 0.7; B(-w, 0, -d, w, y, d, ga); B(-w * 0.75, y * 0.62, d - 0.004, w * 0.75, y * 0.86, d + 0.002, osc, false); for (const [x, c] of [[-0.05, '#2f6fd6'], [0.05, '#c8302a']]) B(x - 0.014, y * 0.8, d, x + 0.014, y * 0.84, d + 0.045, mat(c), false); cil(g, 0, y, 0, 0.05, 0.05, az2, CIL24); cil(g, 0, y + 0.05, 0, Math.min(w, d) * 0.85, h - y - 0.05, az2, CIL24); }
  else if (p.maq === 'pass') { const y = 0.85; B(-w, 0, -d, w, y, d, bl); B(-w, y + 0.75, -d, w, h, d, bl); for (const s of [-1, 1]) { if (lx) B(s > 0 ? w - 0.05 : -w, y, -d, s > 0 ? w : -w + 0.05, y + 0.75, d, bl); else B(-w, y, s > 0 ? d - 0.05 : -d, w, y + 0.75, s > 0 ? d : -d + 0.05, bl); const v = lx ? B(-w + 0.05, y, s * d - 0.01, w - 0.05, y + 0.75, s * d + 0.01, vid, false) : B(s * w - 0.01, y, -d + 0.05, s * w + 0.01, y + 0.75, d - 0.05, vid, false); v.renderOrder = 2; } }
  else if (p.maq === 'uta') { B(-w, 0, -d, w, 0.1, d, osc); B(-w, 0.1, -d, w, h, d, mat(C('#d5dadd'), { roughness: 0.55, metalness: 0.3 })); const n = Math.max(2, Math.round(2 * L / 1.1)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = -L + i * 2 * L / n; if (i) cara(s, a - 0.012, a + 0.012, 0.1, h, 0.012, osc); cara(s, a + 2 * L / n - 0.16, a + 2 * L / n - 0.12, h * 0.42, h * 0.6, 0.04, osc); if (i % 2) cara(s, a + 0.2, a + 0.45, h * 0.62, h * 0.8, 0.012, vid); }
    const q = Math.min(w, d) * 0.5; for (const s of [-0.6, 0.6]) lx ? B(s * w - q, h, -q, s * w + q, h + 0.4, q, ino) : B(-q, h, s * d - q, q, h + 0.4, s * d + q, ino); }
  else { patas(0.12); B(-w, 0.1, -d, w, h, d, ino); B(-w + 0.03, h, -d + 0.03, w - 0.03, h + 0.04, d - 0.03, osc); for (const s of [-1, 1]) { cara(s, -L * 0.8, L * 0.25, h * 0.5, h * 0.85, 0.012, vid); cara(s, -L * 0.8, L * 0.25, h * 0.44, h * 0.46, 0.02, osc); cara(s, L * 0.45, L * 0.8, h * 0.55, h * 0.85, 0.03, osc); cara(s, L * 0.5, L * 0.75, h * 0.68, h * 0.82, 0.036, az); }
    const x = lx ? w * 0.85 : 0, z = lx ? 0 : d * 0.85; for (const [i, c] of ['#c23b30', '#e0a81f', '#2f9a55'].entries()) cil(g, x, h + 0.2 - i * 0.07 + 0.04, z, 0.025, 0.065, mat(c, { emissive: c, emissiveIntensity: i === 2 ? 0.9 : 0.15 })); cil(g, x, h + 0.04, z, 0.01, 0.08, osc); }
  return g; }
export const TIPOS = {
  // terreno y caminos
  terreno: { n: 'Terreno', g: 'Terreno', forma: 'area', capa: 'base', def: { mat: 'tierra' },
    campos: [F.nombre, { k: 'mat', n: 'Superficie', t: 'sel', ops: [['tierra', 'Tierra o balasto'], ['ripio', 'Ripio'], ['tosca', 'Tosca (patio de contenedores)'], ['hormigon', 'Hormigón'], ['calzada', 'Hormigón de calzada'], ['asfalto', 'Asfalto'], ['adoquin', 'Adoquines'], ['pasto', 'Pasto'], ['pasto2', 'Pasto oscuro'], ['monte', 'Monte'], ['cultivo', 'Cultivo en hileras'], ['agua', 'Agua']] }, { k: 'detalle', n: 'Detalle del piso', t: 'sel', ops: [['', 'Sin detalle'], ['patio', 'Patio: juntas de losa, manchas de aceite, huellas y parches'], ['juntas', 'Solo juntas de losa']] }, { k: 'cordon', n: 'Con cordón alrededor (cantero o isla)', t: 'bool' }, { k: 'orden', n: 'Va encima de otros terrenos (0 a 5)', t: 'num', min: 0, max: 5, paso: 1 }, { k: 'borde', n: 'Cordón ancho de hormigón hacia adentro (m)', t: 'num', min: 0, max: 12, paso: 0.1 }, { k: 'flechas', n: 'Flechas de sentido en el cordón', t: 'sel', ops: [['', 'Sin flechas'], ['anti', 'Giro antihorario'], ['hor', 'Giro horario']] }],
    armar(p, ctx) { const g = new THREE.Group(), ord = Math.max(0, +p.orden || 0), y = ({ agua: 0.012, pasto: 0.016, pasto2: 0.018, monte: 0.018, cultivo: 0.02, tierra: 0.026, ripio: 0.03, tosca: 0.03, hormigon: 0.034, asfalto: 0.038, calzada: 0.038 }[p.mat] ?? 0.026) + (p.sobre ? 0.03 : 0) + ord * 0.002, bo = +p.borde > 0 && p.pts.length > 2 ? adentro(p.pts, +p.borde) : null;
      let m; if (p.mat === 'cultivo') { const t = rayas(suelo('cultivo'), oscuro() ? '#1d2818' : '#8eaa72', 10).clone(); t.needsUpdate = true; t.repeat.set(1 / 20, 1 / 20); m = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); }
      else { const po = { polygonOffset: true, polygonOffsetFactor: -Math.round(y * 100) - (bo ? 2 : 0) - ord, polygonOffsetUnits: -2 - ord * 4 }; m = matSuelo(p.textura || p.mat, po) || mat(suelo(p.mat), { roughness: p.mat === 'agua' ? 0.15 : 0.97, metalness: p.mat === 'agua' ? 0.1 : 0, ...po }); if (p.mat === 'calzada' && m.map) m = calzadaReal(m); else if (/^(pasto|pasto2)$/.test(p.mat) && m.map && !oscuro()) m = conManchas(m); }
      // con borde: cordón ancho de hormigón con caída alrededor y la superficie adentro, un escalón más arriba (la isla de una rotonda)
      const ALTO_B = 0.15; if (bo) try { bordeIsla(g, p.pts, bo, y + 0.004, y + ALTO_B, p.flechas, { polygonOffset: true, polygonOffsetFactor: -Math.round(y * 100) - 1, polygonOffsetUnits: -2 }); } catch (e) { console.warn('borde', e); }
      const k = area(g, bo || p.pts, y + (bo ? ALTO_B : 0), m, bo ? null : p.huecos);
      if (p.detalle && !bo) for (const [cual, dy, f] of [['macro', 0.002, -3], [p.detalle, 0.004, -5]]) { const d = area(g, p.pts, y + dy, new THREE.MeshStandardMaterial({ map: texPatio(cual), transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -Math.round(y * 100) - ord + f, polygonOffsetUnits: -6 - ord * 4 + f }), p.huecos); if (d) { d.userData.noChoca = true; d.castShadow = false; } } if (p.cordon && !bo) try { cordonDe(g, p); } catch (e) {} if (ctx && ctx.piezas && /^(pasto|pasto2|monte)$/.test(p.mat) && p.matas !== false) try { matas(g, bo ? { ...p, pts: bo, huecos: null } : p, ctx); } catch (e) { console.warn('matas', e); } if (k && p.mat === 'cultivo') { const uv = k.geometry.attributes.uv, pos = k.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i)); } return g; } },
  bosque: { n: 'Monte o arboleda', g: 'Vegetación', forma: 'area', capa: 'vegetacion', def: { densidad: 40, tipo: 'fronda' },
    campos: [F.nombre, { k: 'tipo', n: 'Árboles', t: 'sel', ops: [['fronda', 'Fronda'], ['pino', 'Pino'], ['mixto', 'Mixto']] }, { k: 'densidad', n: 'Árboles por hectárea', t: 'num', min: 5, max: 200, paso: 5 }],
    armar(p) { const g = new THREE.Group(); area(g, p.pts, 0.014, matSuelo('monte', { roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })); const xs = p.pts.map(q => q[0]), zs = p.pts.map(q => q[1]), R = azar(semilla(p)), dentro = (x, z) => { let c = false; for (let i = 0, j = p.pts.length - 1; i < p.pts.length; j = i++) { const a = p.pts[i], b = p.pts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), n = Math.min(4000, Math.round((x1 - x0) * (z1 - z0) / 10000 * p.densidad)), pts = [];
      for (let i = 0; i < n * 1.6 && pts.length < n; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (dentro(x, z)) pts.push([x, z, R()]); }
      arbolado(g, pts.map(([x, z, k]) => [x, z, p.tipo === 'mixto' ? (k < 0.3 ? 'pino' : 'fronda') : p.tipo, 0.75 + k * 0.6])); return g; } },
  loma: { n: 'Loma o terraplén (pasto o tierra)', g: 'Terreno', forma: 'area', capa: 'base', etiqueta: p => p.nombre, def: { mat: 'pasto', alto: 3, talud: 2, forma: 'loma' },
    campos: [F.nombre, { k: 'mat', n: 'De qué es', t: 'sel', ops: [['pasto', 'Pasto, con tierra a la vista en la ladera'], ['pasto2', 'Pasto parejo'], ['tierra', 'Tierra'], ['ripio', 'Ripio o balasto']] }, F.alto('Altura (m)', 0.3, 40, 0.1),
      { k: 'talud', n: 'Ladera: metros de ancho por cada metro de altura', t: 'num', min: 0.5, max: 12, paso: 0.25 }, { k: 'forma', n: 'Forma', t: 'sel', ops: [['loma', 'Loma natural, redondeada'], ['meseta', 'Terraplén, plano arriba']] }],
    armar(p) { const g = new THREE.Group(), f = lomaDe(p); g.userData.sinAplanar = true; if (!f) return g; const bb = cajaDe(p.pts), L = Math.max(1.2, Math.min(7, Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) / 70));
      const geo = partir(new THREE.ShapeGeometry(new THREE.Shape(p.pts.map(q => new THREE.Vector2(q[0], -q[1])))), L).rotateX(-Math.PI / 2), a = geo.attributes.position, t = new Float32Array(a.count);
      for (let i = 0; i < a.count; i++) a.setY(i, 0.03 + f(a.getX(i), a.getZ(i))); a.needsUpdate = true; geo.computeVertexNormals(); const N = geo.attributes.normal;
      // donde la ladera es empinada el pasto no agarra del todo y se ve la tierra, en manchones
      if (p.mat === 'pasto') for (let i = 0; i < a.count; i++) { const ny = Math.max(0.2, N.getY(i)), pend = Math.sqrt(Math.max(0, 1 - ny * ny)) / ny, x = a.getX(i), z = a.getZ(i); t[i] = Math.max(0, Math.min(0.9, (pend - 0.14) * 3 * (0.6 + 0.4 * Math.sin(x * 0.23 + z * 0.17) * Math.sin(z * 0.29 - x * 0.11)))); }
      geo.setAttribute('tierra', new THREE.BufferAttribute(t, 1)); geo.computeBoundingSphere(); g.add(sombra(new THREE.Mesh(geo, matLoma(p.mat)))); return g; } },
  // relieve: no se ubica como una pieza, se pinta con el pincel (subir, bajar, nivelar, alisar). Hay uno por maqueta y crece donde se pinta.
  relieve: { n: 'Relieve (subir y bajar el terreno con el pincel)', g: 'Terreno', forma: 'punto', capa: 'base', herramienta: 'relieve', etiqueta: p => p.nombre, def: { mat: 'pasto', celda: 2, alt: {} },
    variantes: [{ n: 'Pincel de terreno: subir', o: { modo: 'subir' } }, { n: 'Pincel de terreno: bajar', o: { modo: 'bajar' } }, { n: 'Pincel de terreno: nivelar', o: { modo: 'nivelar' } }, { n: 'Pincel de terreno: alisar', o: { modo: 'alisar' } }],
    campos: [F.nombre, { k: 'mat', n: 'De qué es', t: 'sel', ops: [['pasto', 'Pasto, con tierra a la vista en lo empinado'], ['pasto2', 'Pasto parejo'], ['tierra', 'Tierra'], ['ripio', 'Ripio o balasto']] }],
    armar(p) { const g = new THREE.Group(); g.userData.sinAplanar = true; const R = relieveDe(p); if (!R) return g; const { c, h } = R, I0 = R.i0 - 1, J0 = R.j0 - 1, nI = R.i1 - R.i0 + 3, nJ = R.j1 - R.j0 + 3;
      const pos = new Float32Array(nI * nJ * 3), uv = new Float32Array(nI * nJ * 2), idx = [];
      for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) { const k = j * nI + i, x = (I0 + i) * c, z = (J0 + j) * c; pos[k * 3] = x; pos[k * 3 + 1] = 0.03 + h(I0 + i, J0 + j); pos[k * 3 + 2] = z; uv[k * 2] = x + R.ox; uv[k * 2 + 1] = -(z + R.oz); }
      for (let j = 0; j < nJ - 1; j++) for (let i = 0; i < nI - 1; i++) { const a = j * nI + i, b = a + nI, e = a + 1, d = b + 1; if (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[e * 3 + 1] + pos[d * 3 + 1] < 0.13) continue; idx.push(a, b, e, e, b, d); }
      if (!idx.length) return g; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const N = geo.attributes.normal, t = new Float32Array(nI * nJ);
      if (p.mat === 'pasto') for (let k = 0; k < t.length; k++) { const ny = Math.max(0.2, N.getY(k)), pend = Math.sqrt(Math.max(0, 1 - ny * ny)) / ny, x = pos[k * 3], z = pos[k * 3 + 2]; t[k] = Math.max(0, Math.min(0.9, (pend - 0.14) * 3 * (0.6 + 0.4 * Math.sin(x * 0.23 + z * 0.17) * Math.sin(z * 0.29 - x * 0.11)))); }
      geo.setAttribute('tierra', new THREE.BufferAttribute(t, 1)); geo.computeBoundingSphere(); g.add(sombra(new THREE.Mesh(geo, matLoma(p.mat)))); return g; } },
  // arroyo, cañada o zanja: se dibuja como una calle. Agua al medio, orilla de barro que se pierde en el pasto, juncos en el arroyo y piedras en la cañada.
  // Va sobre terreno plano (no se hunde en el piso ni sigue una loma).
  arroyo: { n: 'Arroyo o cañada', g: 'Terreno', forma: 'linea', capa: 'base', etiqueta: p => p.nombre, def: { ancho: 3, tipo: 'arroyo', orilla: 2 },
    variantes: [{ n: 'Arroyo (con agua y juncos)', o: { tipo: 'arroyo', ancho: 3, orilla: 2 } }, { n: 'Cañada (casi seca, con piedras)', o: { tipo: 'canada', ancho: 2.5, orilla: 1.5 } }, { n: 'Zanja o cuneta con agua', o: { tipo: 'zanja', ancho: 1.2, orilla: 0.6 } }],
    campos: [F.nombre, F.ancho('Ancho del cauce (m)', 0.5, 40), { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['arroyo', 'Arroyo, con agua y juncos'], ['canada', 'Cañada, casi seca, con piedras'], ['zanja', 'Zanja o cuneta con agua']] }, { k: 'orilla', n: 'Orilla de barro a cada lado (m)', t: 'num', min: 0, max: 15, paso: 0.25 }],
    armar(p) { const g = new THREE.Group(); if (!p.pts || p.pts.length < 2) return g; const a = Math.max(0.3, +p.ancho || 3), o = Math.max(0, +p.orilla || 0), R = azar(semilla(p)), largo = largoDe(p.pts), tipo = p.tipo || 'arroyo';
      const cur = new THREE.CatmullRomCurve3(p.pts.map(q => new THREE.Vector3(q[0], 0, q[1])), false, 'centripetal'), P = cur.getSpacedPoints(Math.max(6, Math.ceil(largo / 0.8))).map(v => [v.x, v.z]);
      // el cauce cambia un poco de ancho, como uno de verdad (en la zanja no: es hecha a mano)
      const s0 = (semilla(p) % 628) / 100, mitad = P.map((q, i) => a / 2 * (tipo === 'zanja' ? 1 : 1 + 0.16 * Math.sin(i * 0.19 + s0) + 0.07 * Math.sin(i * 0.61 - s0)));
      const lecho = i => { const m = mitad[i]; return o > 0 ? [[-m - o, 0], [-m - o * 0.5, 0.35], [-m, 0.8], [m, 0.8], [m + o * 0.5, 0.35], [m + o, 0]] : [[-m, 0.8], [m, 0.8]]; };
      const orilla = new THREE.Mesh(franja(P, lecho, 0.045), matBarro()); orilla.receiveShadow = true; orilla.userData.noChoca = true; g.add(orilla);
      const ag = tipo === 'canada' ? 0.16 : 0.9, agua = new THREE.Mesh(franja(P, i => { const c = tipo === 'canada' ? mitad[i] * 0.5 * Math.sin(i * 0.13 + s0 * 2) : 0; return [[c - mitad[i] * ag, 0], [c + mitad[i] * ag, 0]]; }, 0.06), mat(oscuro() ? '#1c3946' : '#4d7c90', { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -3 }));
      agua.receiveShadow = true; agua.userData.noChoca = true; g.add(agua);
      if (tipo === 'canada') { const it = []; PIEDRA = PIEDRA || new THREE.DodecahedronGeometry(1, 0);
        P.forEach((q, i) => { const n = 1 + Math.floor(R() * 3); for (let k = 0; k < n; k++) { const d = (R() * 2 - 1) * mitad[i] * 0.95, A = P[Math.max(0, i - 1)], B = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, s = 0.06 + R() * R() * 0.3;
          it.push([q[0] - (B[1] - A[1]) / l * d, 0.04 + s * 0.3, q[1] + (B[0] - A[0]) / l * d, R() * 6, s * (1 + R() * 0.5), s * 0.55, s, ['#9b958b', '#8a857d', '#b0aa9f', '#7f7a72'][Math.floor(R() * 4)]]); } });
        lote(g, PIEDRA, mat('#ffffff', { roughness: 0.95 }), it); }
      if (tipo === 'arroyo' && o > 0) { const it = []; JUNCO = JUNCO || new THREE.ConeGeometry(0.045, 1, 4).translate(0, 0.5, 0);
        P.forEach((q, i) => { if (R() < 0.35) return; const A = P[Math.max(0, i - 1)], B = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, lado = R() < 0.5 ? -1 : 1, d = lado * (mitad[i] * 0.85 + R() * o * 0.5), n = 3 + Math.floor(R() * 5);
          for (let k = 0; k < n; k++) { const x = q[0] - (B[1] - A[1]) / l * d + (R() - 0.5) * 0.4, z = q[1] + (B[0] - A[0]) / l * d + (R() - 0.5) * 0.4, h = 0.5 + R() * 0.8; it.push([x, 0.04, z, R() * 6, 1, h, 1, ['#5b7442', '#6d8048', '#4b6338', '#7a8a4c'][Math.floor(R() * 4)]]); } });
        lote(g, JUNCO, mat('#ffffff', { roughness: 0.8 }), it, false); }
      return g; } },
  // huellas de las máquinas y los camiones en un patio de tosca o tierra: dos bandas oscuras y gastadas, se dibujan como una calle
  huellas: { n: 'Huellas de máquinas', g: 'Terreno', forma: 'linea', capa: 'base', etiqueta: () => '', def: { trocha: 2.6, ancho: 0.8, marca: 45 },
    campos: [F.nombre, { k: 'trocha', n: 'Distancia entre ruedas (m)', t: 'num', min: 1, max: 4, paso: 0.1 }, { k: 'ancho', n: 'Ancho de cada huella (m)', t: 'num', min: 0.3, max: 2, paso: 0.1 }, { k: 'marca', n: 'Qué tan marcadas (%)', t: 'num', min: 10, max: 90, paso: 5 }],
    armar(p) { const g = new THREE.Group(); if (!p.pts || p.pts.length < 2) return g; const cur = new THREE.CatmullRomCurve3(p.pts.map(q => new THREE.Vector3(q[0], 0, q[1])), false, 'centripetal'), P = cur.getSpacedPoints(Math.max(4, Math.ceil(largoDe(p.pts) / 1.5))).map(v => [v.x, v.z]);
      if (!TEX_HUELLA) { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const k = c.getContext('2d'), gr = k.createLinearGradient(0, 0, 64, 0); k.fillStyle = '#000'; k.fillRect(0, 0, 64, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.3, 'rgba(255,255,255,.8)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = gr; k.fillRect(0, 0, 64, 256);   // la transparencia sale del canal verde: blanco = se ve
        for (let i = 0; i < 60; i++) { k.fillStyle = `rgba(0,0,0,${0.2 + Math.random() * 0.4})`; k.fillRect(8 + Math.random() * 48, Math.random() * 256, 2 + Math.random() * 10, 1 + Math.random() * 6); } TEX_HUELLA = new THREE.CanvasTexture(c); TEX_HUELLA.wrapT = THREE.RepeatWrapping; }
      const m = new THREE.MeshBasicMaterial({ color: oscuro() ? 0x000000 : 0x4a3a28, alphaMap: TEX_HUELLA, transparent: true, opacity: Math.min(0.9, (+p.marca || 45) / 100), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -4, fog: true, side: THREE.DoubleSide });
      for (const lado of [-1, 1]) { const d = lado * (+p.trocha || 2.6) / 2, w = (+p.ancho || 0.8) / 2, v = [], uv = [], ix = []; let acum = 0;
        P.forEach((q, i) => { const A = P[Math.max(0, i - 1)], B = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l; if (i) acum += Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]);
          for (const k of [-1, 1]) { v.push(q[0] + nx * (d + k * w), 0.045, q[1] + nz * (d + k * w)); uv.push(k < 0 ? 0 : 1, acum / 6); } if (i) { const a = (i - 1) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); const k = new THREE.Mesh(geo, m); k.renderOrder = 1; k.userData.noChoca = true; g.add(k); }
      return g; } },
  // ---------- cableado estructurado: tomas (plaquetas) y puestos de trabajo con sus jacks numerados como en el plano ----------
  // «jacks»: los códigos del plano separados por espacio o coma (A01 A02). «rack»: a qué rack va el cable. Lo lee la documentación.
  toma: { n: 'Toma de red (plaqueta)', g: 'Equipos', forma: 'punto', capa: 'equipos', etiqueta: p => jacksDe(p).join(' ') || p.nombre, def: { montaje: 'pared', y: 0.35 },
    campos: [F.nombre, { k: 'jacks', n: 'Jacks (como en el plano: A01 A02)', t: 'txt' }, { k: 'montaje', n: 'Dónde va', t: 'sel', ops: [['pared', 'En la pared'], ['piso', 'Caja de piso'], ['techo', 'En el techo (para un AP o una cámara)']] }, { k: 'y', n: 'Altura (m)', t: 'num', min: 0, max: 6, paso: 0.05 }, { k: 'rack', n: 'Va al rack', t: 'txt' }, { k: 'notas', n: 'Notas', t: 'area' }, F.r],
    armar(p) { const g = new THREE.Group(), J = jacksDe(p), n = Math.max(1, J.length), mont = p.montaje || 'pared', pl = placa(J, n);
      if (mont === 'piso') { caja(g, -0.09, 0, -0.09, 0.09, 0.05, 0.09, mat('#8d9398', { roughness: 0.5, metalness: 0.6 })); pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.052, 0); g.add(pl); }
      else if (mont === 'techo') { const y = p.y ?? 2.55; pl.rotation.x = Math.PI / 2; pl.position.set(0, y, 0); g.add(pl); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 20), mat('#f3f4f2', { roughness: 0.5 })); k.position.y = y - 0.03; g.add(sombra(k)); }
      else { pl.position.set(0, p.y ?? 0.35, 0.007); g.add(pl); }
      g.userData.sinAplanar = true; return g; } },
  puesto: { n: 'Puesto de trabajo (mesa con jacks)', g: 'Equipos', forma: 'punto', capa: 'equipos', etiqueta: p => jacksDe(p).join(' ') || p.nombre, def: { ancho: 1.4, fondo: 0.7, tipo: 'puesto', color: '#e8e2d6' },
    variantes: [{ n: 'Puesto de trabajo', o: { tipo: 'puesto', ancho: 1.4, fondo: 0.7 } }, { n: 'Mesa de reunión', o: { tipo: 'mesa', ancho: 2.4, fondo: 1.1 } }],
    campos: [F.nombre, { k: 'jacks', n: 'Jacks (como en el plano: B01 B02)', t: 'txt' }, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['puesto', 'Puesto (una silla)'], ['mesa', 'Mesa de reunión (sillas a los dos lados)']] }, F.ancho('Largo (m)', 0.6, 6), F.fondo('Fondo (m)', 0.4, 2), F.color('Color de la tapa'), { k: 'rack', n: 'Va al rack', t: 'txt' },
      { k: 'bandeja', n: 'Bandeja para cables debajo de la tapa', t: 'bool' }, { k: 'columna', n: 'Columna por donde suben los cables del piso', t: 'sel', ops: [['', 'Ninguna'], ['centro', 'Al medio, atrás (en la mesa de reunión, al centro)'], ['izq', 'En la esquina de atrás, a la izquierda'], ['der', 'En la esquina de atrás, a la derecha']] }, F.r],
    armar(p) { const g = new THREE.Group(), w = +p.ancho || 1.4, d = +p.fondo || 0.7, top = 0.74, mt = mat(p.color || '#e8e2d6', { roughness: 0.6 }), mf = mat('#3a3f44', { roughness: 0.45, metalness: 0.6 }), J = jacksDe(p);
      caja(g, -w / 2, top - 0.025, -d / 2, w / 2, top, d / 2, mt);
      for (const sx of [-1, 1]) { const x = sx * (w / 2 - 0.05); caja(g, x - 0.025, 0, -d / 2 + 0.05, x + 0.025, top - 0.025, -d / 2 + 0.1, mf); caja(g, x - 0.025, 0, d / 2 - 0.1, x + 0.025, top - 0.025, d / 2 - 0.05, mf); caja(g, x - 0.025, 0, -d / 2 + 0.05, x + 0.025, 0.04, d / 2 - 0.05, mf); }
      if (p.tipo !== 'mesa') caja(g, -w / 2 + 0.02, top, -d / 2, w / 2 - 0.02, top + 0.32, -d / 2 + 0.025, mat('#7d8a8f', { roughness: 0.9 }));   // panel de atrás
      // caja de mesa con los jacks (atrás al medio; en la mesa de reunión, al centro)
      const cz = p.tipo === 'mesa' ? 0 : -d / 2 + 0.09; caja(g, -0.1, top, cz - 0.04, 0.1, top + 0.03, cz + 0.04, mat('#2f3337', { roughness: 0.4, metalness: 0.5 }));
      if (J.length) { const pl = placa(J, J.length); pl.rotation.x = -Math.PI / 2; pl.position.set(0, top + 0.032, cz); pl.scale.setScalar(0.9); g.add(pl); }
      const mb = mat('#4a5056', { roughness: 0.5, metalness: 0.7 });
      if (p.bandeja) { const bz = p.tipo === 'mesa' ? 0 : -d / 2 + 0.09; caja(g, -w / 2 + 0.06, top - 0.16, bz - 0.06, w / 2 - 0.06, top - 0.15, bz + 0.06, mb, false); for (const s of [-1, 1]) caja(g, -w / 2 + 0.06, top - 0.16, bz + s * 0.06 - 0.003, w / 2 - 0.06, top - 0.11, bz + s * 0.06 + 0.003, mb, false); }   // bandeja de alambre colgada debajo de la tapa
      if (p.columna) { const cx = p.columna === 'izq' ? -w / 2 : p.columna === 'der' ? w / 2 : 0, cz2 = p.columna === 'centro' ? cz : -d / 2; caja(g, cx - 0.045, 0, cz2 - 0.045, cx + 0.045, top - 0.025, cz2 + 0.045, mat('#30353a', { roughness: 0.5, metalness: 0.5 })); }   // columna pasacables: por acá suben los cables que vienen picados por el piso
      const silla = (x, z, giro) => { const h = sillaOficina(); h.position.set(x, 0, z); h.rotation.y = giro; g.add(h); };   // se empuja al caminar contra ella (recorrer.js)
      if (p.tipo === 'mesa') { const ns = Math.max(1, Math.floor(w / 0.75)); for (let i = 0; i < ns; i++) { const x = -w / 2 + (i + 0.5) * w / ns; silla(x, d / 2 + 0.35, 0); silla(x, -d / 2 - 0.35, Math.PI); } }
      else silla(0, d / 2 + 0.4, 0);
      g.userData.sinAplanar = true; return g; } },
  // bandeja portacables aérea: se dibuja como una línea, a la altura que se elija, colgada del techo con varillas
  bandeja: { n: 'Bandeja portacables (aérea)', g: 'Equipos', forma: 'linea', capa: 'equipos', etiqueta: () => '', def: { ancho: 0.3, y: 2.4, tipo: 'rejilla', techo: 2.6 },
    campos: [F.nombre, { k: 'ancho', n: 'Ancho (m)', t: 'num', min: 0.05, max: 0.9, paso: 0.05 }, { k: 'y', n: 'Altura (m)', t: 'num', min: 0, max: 12, paso: 0.05 }, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['rejilla', 'De rejilla (alambre)'], ['chapa', 'De chapa perforada'], ['ducto', 'Ducto cerrado']] }, { k: 'techo', n: 'Altura del techo, para las varillas (m)', t: 'num', min: 0, max: 15, paso: 0.05 }, { k: 'notas', n: 'Notas', t: 'area' }],
    armar(p) { const g = new THREE.Group(); if (!p.pts || p.pts.length < 2) return g; const w = Math.max(0.05, +p.ancho || 0.3), y = +p.y || 2.4, hb = p.tipo === 'ducto' ? 0.08 : 0.06, L = [], V = [], th = +p.techo || 0;
      const m = mat(p.tipo === 'chapa' ? '#b8bec4' : p.tipo === 'ducto' ? '#e9ebec' : '#9aa2a9', { roughness: 0.45, metalness: p.tipo === 'ducto' ? 0 : 0.7, side: THREE.DoubleSide });
      for (let i = 1; i < p.pts.length; i++) { const a = p.pts[i - 1], b = p.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.01) continue; const ang = Math.atan2(-dz, dx), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
        const pon = (gx, gy, gz, ox, oy, oz) => { const k = new THREE.BoxGeometry(gx, gy, gz); k.translate(ox, oy, oz); k.rotateY(ang); k.translate(cx, 0, cz); L.push(k); };
        pon(l + 0.02, 0.006, w, 0, y, 0); for (const sz of [-1, 1]) pon(l + 0.02, hb, 0.006, 0, y + hb / 2, sz * w / 2);   // fondo y los dos costados
        if (p.tipo === 'ducto') pon(l + 0.02, 0.006, w, 0, y + hb, 0);   // tapa
        if (th > y + 0.05) for (let s2 = 0.3; s2 < l; s2 += 1.5) for (const sz of [-1, 1]) { const k = new THREE.CylinderGeometry(0.004, 0.004, th - y, 5); k.translate(-l / 2 + s2, y + (th - y) / 2, sz * (w / 2 + 0.01)); k.rotateY(ang); k.translate(cx, 0, cz); V.push(k); } }   // varillas al techo cada 1,5 m
      if (L.length) { const k = new THREE.Mesh(mergeGeometries(L), m); k.castShadow = true; g.add(k); }
      if (V.length) { const k = new THREE.Mesh(mergeGeometries(V), mat('#6d747a', { roughness: 0.5, metalness: 0.6 })); k.userData.noChoca = true; g.add(k); }
      g.userData.sinAplanar = true; return g; } },
  // escalera de interior entre plantas. «En U alrededor del ascensor» = tres tramos (sube, cruza y baja del otro lado) como la del plano de oficinas;
  // de hierro (zancas, peldaños de chapa y baranda de caño) o de hormigón. Sube la altura de una planta y se camina: cada tramo es una rampa y cada descanso un piso.
  // La losa de la planta de arriba se abre sola donde llega la escalera.
  escaleraInt: { n: 'Escalera de interior (entre plantas)', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { ancho: 1.0, forma: 'u3', centro: 1.7, huella: 0.27, material: 'hierro', baranda: true, color: '#2f3438' },
    variantes: [{ n: 'Escalera en U alrededor del ascensor (tres tramos)', o: { forma: 'u3' } }, { n: 'Escalera recta', o: { forma: 'recta' } }, { n: 'Escalera en U (dos tramos y descanso)', o: { forma: 'u' } }, { n: 'Escalera en L', o: { forma: 'l' } }],
    campos: [F.nombre, { k: 'forma', n: 'Forma', t: 'sel', ops: [['u3', 'En U alrededor del ascensor (tres tramos)'], ['recta', 'Recta'], ['u', 'En U, dos tramos con descanso'], ['l', 'En L, con descanso']] },
      { k: 'material', n: 'Estructura', t: 'sel', ops: [['hierro', 'Hierro (zancas, peldaños de chapa)'], ['hormigon', 'Hormigón (maciza)']] },
      { k: 'ancho', n: 'Ancho de cada tramo (m)', t: 'num', min: 0.6, max: 3, paso: 0.05 }, { k: 'centro', n: 'Hueco del medio, para el ascensor (m)', t: 'num', min: 0.2, max: 4, paso: 0.05 },
      { k: 'huella', n: 'Fondo de cada escalón (m)', t: 'num', min: 0.2, max: 0.4, paso: 0.01 }, { k: 'alto', n: 'Sube (m; vacío = la altura de la planta)', t: 'num', min: 0.5, max: 8, paso: 0.05 },
      F.color('Color del hierro'), { k: 'baranda', n: 'Con baranda', t: 'bool' }, F.r],
    armar(p) { const g = new THREE.Group(), E = escaleraPlan(p), hierro = p.material !== 'hormigon', mh = mat(oscuro() ? mix(p.color || '#2f3438', '#000', 0.2) : (p.color || '#2f3438'), { roughness: 0.45, metalness: 0.65 }),
        mp = hierro ? mat(oscuro() ? '#4b5258' : '#7b838a', { roughness: 0.55, metalness: 0.6 }) : mat(oscuro() ? '#7a7f84' : '#d8d6d1', { roughness: 0.75 }), L = [], H = [], up = new THREE.Vector3(0, 1, 0);
      const caja2 = (lst, x0, y0, z0, x1, y1, z1) => { const b = new THREE.BoxGeometry(Math.max(0.005, x1 - x0), Math.max(0.005, y1 - y0), Math.max(0.005, z1 - z0)); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); lst.push(b); };
      const barra = (lst, a, b, r) => { const d = b.clone().sub(a), c = new THREE.CylinderGeometry(r, r, d.length(), 8); c.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(1, 1, 1))); lst.push(c); };
      const V = (x, y, z) => new THREE.Vector3(x, y, z);
      for (const T of E.tramos) { const { ax, d, a0, c0, c1, k, y0, s, hue } = T, P = (u, y, c) => ax === 'z' ? V(c, y, u) : V(u, y, c);   // u = a lo largo del tramo, c = a lo ancho
        for (let i = 0; i < k; i++) { const u0 = a0 + d * i * hue, u1 = a0 + d * (i + 1) * hue, yt = y0 + (i + 1) * s, lo = Math.min(u0, u1), hi = Math.max(u0, u1);
          if (hierro) { if (ax === 'z') caja2(L, c0 + 0.02, yt - 0.04, lo, c1 - 0.02, yt, hi); else caja2(L, lo, yt - 0.04, c0 + 0.02, hi, yt, c1 - 0.02); }
          else if (ax === 'z') caja2(L, c0, 0, lo, c1, yt, hi); else caja2(L, lo, 0, c0, hi, yt, c1); }
        const uf = a0 + d * k * hue, yf = y0 + k * s;
        if (hierro) for (const c of [c0 + 0.01, c1 - 0.01]) { const a = P(a0, y0 - 0.12, c), b = P(uf, yf - 0.12, c), dd = b.clone().sub(a), z = new THREE.BoxGeometry(0.012, 0.24, dd.length()), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dd.clone().normalize());
          z.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))); H.push(z); }   // las dos zancas
        if (p.baranda !== false) for (const c of [c0 + 0.03, c1 - 0.03]) { barra(H, P(a0, y0 + 0.9, c), P(uf, yf + 0.9, c), 0.022); for (const [u, y] of [[a0, y0], [uf, yf]]) barra(H, P(u, y, c), P(u, y + 0.92, c), 0.018); } }
      for (const D of E.descansos) { if (hierro) { caja2(L, D.x0, D.y - 0.05, D.z0, D.x1, D.y, D.z1); for (const [x, z] of [[D.x0 + 0.04, D.z0 + 0.04], [D.x1 - 0.04, D.z0 + 0.04], [D.x0 + 0.04, D.z1 - 0.04], [D.x1 - 0.04, D.z1 - 0.04]]) caja2(H, x - 0.03, 0, z - 0.03, x + 0.03, D.y - 0.05, z + 0.03); }
        else caja2(L, D.x0, 0, D.z0, D.x1, D.y, D.z1); }
      const pon = (l, m) => { if (!l.length) return; const k = new THREE.Mesh(mergeGeometries(l.map(q => q.index ? q.toNonIndexed() : q)), m); k.castShadow = k.receiveShadow = true; k.userData.noChoca = true; g.add(k); l.forEach(q => q.dispose()); };
      pon(L, mp); pon(H, mh);
      // se camina: cada tramo es una rampa (por debajo se pasa donde da la altura) y cada descanso, un piso
      g.userData.pisables = [...E.tramos.map(T => { const lo = Math.min(T.a0, T.a0 + T.d * T.k * T.hue), hi = Math.max(T.a0, T.a0 + T.d * T.k * T.hue), uf = T.a0 + T.d * T.k * T.hue;
          return T.ax === 'z' ? { rampa: 'z', x0: T.c0, x1: T.c1, z0: lo, z1: hi, za: T.a0, zb: uf, y0: T.y0, y1: T.y0 + T.k * T.s, abierta: 0.35 } : { rampa: true, x0: lo, x1: hi, z0: T.c0, z1: T.c1, xa: T.a0, xb: uf, y0: T.y0, y1: T.y0 + T.k * T.s, abierta: 0.35 }; }),
        ...E.descansos.map(D => ({ x0: D.x0, x1: D.x1, z0: D.z0, z1: D.z1, y: D.y, base: D.y - 0.06 }))];
      g.userData.sinAplanar = true; if (+p.y && g.userData.suelos) for (const S of g.userData.suelos) for (const c of ['y', 'y0', 'y1', 'base']) if (S[c] != null) S[c] += +p.y; return subir(g, p); } },
  calle: { n: 'Calle o ruta', g: 'Terreno', forma: 'linea', capa: 'base', def: { ancho: 8, tipo: 'asfalto', linea: 'discontinua', borde: 'auto', mano: 'doble' },
    campos: [F.nombre, F.ancho('Ancho (m)', 2, 60), { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['asfalto', 'Asfalto'], ['ruta', 'Ruta (con banquinas)'], ['hormigon', 'Hormigón'], ['tierra', 'Tierra o balasto']] }, { k: 'linea', n: 'Línea del medio', t: 'sel', ops: [['discontinua', 'Discontinua'], ['corta', 'Discontinua corta (calle de barrio)'], ['continua', 'Continua'], ['no', 'Sin línea']] }, { k: 'borde', n: 'Borde', t: 'sel', ops: [['auto', 'Cordón donde da al pasto'], ['cordon', 'Cordón en todo el largo'], ['vereda', 'Cordón y vereda a los dos lados'], ['vereda-izq', 'Vereda de un lado'], ['vereda-der', 'Vereda del otro lado'], ['no', 'Sin cordón']] }, { k: 'mano', n: 'Mano (para los camiones)', t: 'sel', ops: [['doble', 'Doble mano'], ['unica', 'Mano única, en el sentido en que se dibujó']] }, { k: 'entrada', n: 'Por acá entran y salen los camiones (punta suelta)', t: 'bool' }],
    // donde dos calles se pisan (un acceso que sale de una ruta, un cruce), manda la de más rango: ruta, asfalto, hormigón, tierra y, entre iguales, la más ancha.
    // Va apenas más arriba y con más corrimiento de profundidad, así no titilan; la de abajo no pinta su línea encima de la otra.
    armar(p, ctx) { if (p.guia) return new THREE.Group(); const rk = rangoCalle(p), g = new THREE.Group(), y = 0.05 + rk * 0.0012;
      const of = -6 - rk * 0.35, tq = { asfalto: 'asfalto', ruta: 'asfalto', hormigon: 'hormigon', tierra: 'pedregullo' }[p.tipo] || 'asfalto', mt = METROS[tq], po = { roughness: 0.92, polygonOffset: true, polygonOffsetFactor: of, polygonOffsetUnits: of + 2 };
      const E0 = entorno(ctx), arriba = E0 ? E0.calles.filter(o => o.id !== p.id && o.rk > rk) : [], tapada = (x, z) => arriba.some(o => x >= o.bb[0] && x <= o.bb[2] && z >= o.bb[1] && z <= o.bb[3] && dPL(x, z, o.pts) < o.h + 0.2);
      const mc0 = matTex(texSuelo(tq), oscuro() ? '#55595c' : (p.tipo === 'ruta' ? '#e4e6e8' : '#ffffff'), [p.ancho / mt, 1 / mt], po), mc = piso(tq === 'pedregullo' ? mc0 : calmo(mc0, 0.38));
      g.add(sombra(new THREE.Mesh(cinta(p.pts, p.ancho, y), mc), false, true)); try { bordesDeCalle(g, p, ctx, y, mc); } catch (e) { console.warn('bordes de calle', e); }
      const lo = { polygonOffset: true, polygonOffsetFactor: of - 2.5, polygonOffsetUnits: of }, blanca = oscuro() ? new THREE.MeshBasicMaterial({ color: '#6d7a85', toneMapped: false, ...lo }) : mat('#f4f6f7', { roughness: 0.6, ...lo });
      const libres = P => arriba.length ? tramosLibres(P, 0.5, (x, z) => !tapada(x, z)) : [P];
      if (p.linea !== 'no' && p.tipo !== 'tierra') { if (p.linea === 'continua') { for (const r of libres(p.pts)) g.add(new THREE.Mesh(cinta(r, 0.15, y + 0.005), blanca)); } else if (p.linea === 'corta') { const mc = oscuro() ? mat('#8d969d', { roughness: 0.6, ...lo }) : blanca; for (const [x, z, d] of aLoLargo(p.pts, 3)) { if (tapada(x, z)) continue; const k = new THREE.Mesh(CAJA, mc); k.scale.set(0.1, 0.01, 1.5); k.position.set(x, y + 0.005, z); k.rotation.y = d; g.add(k); } } else for (const [x, z, d] of aLoLargo(p.pts, 9)) { if (tapada(x, z)) continue; const k = new THREE.Mesh(CAJA, blanca); k.scale.set(0.15, 0.01, 4.2); k.position.set(x, y + 0.005, z); k.rotation.y = d; g.add(k); } }
      if (p.tipo === 'ruta') for (const s of [-1, 1]) for (const r of libres(offset(p.pts, s * (p.ancho / 2 - 0.6)))) g.add(new THREE.Mesh(cinta(r, 0.18, y + 0.005), blanca)); return g; } },
  vereda: { n: 'Vereda', g: 'Terreno', forma: 'linea', capa: 'base', def: { ancho: 1.8 },
    campos: [F.nombre, F.ancho('Ancho (m)', 0.6, 12), F.color('Color de la baldosa (vacío = hormigón)')],
    armar(p) { const g = new THREE.Group(), os = oscuro(), w = p.ancho, t = texVereda().clone(); t.needsUpdate = true; t.repeat.set(w / 1.6, 1 / 1.6);
      const l = [conUV(cinta(p.pts, w, 0.15)), conUV(cintaVertical(offset(p.pts, w / 2), 0.15, 0.075)), conUV(cintaVertical(offset(p.pts, -w / 2), 0.15, 0.075))], k = new THREE.Mesh(l[0], new THREE.MeshStandardMaterial({ map: t, color: p.color ? (os ? mix(p.color, '#000', 0.5) : p.color) : (os ? '#6a7078' : '#ffffff'), roughness: 0.93 })); k.receiveShadow = true; k.userData.noChoca = true; g.add(k);
      const b = new THREE.Mesh(mergeGeometries([l[1], l[2]]), mat(os ? '#5b6066' : '#cfccc4', { roughness: 0.9, side: THREE.DoubleSide })); b.receiveShadow = true; b.userData.noChoca = true; g.add(b); return g; } },
  balanza: { n: 'Balanza de camiones', g: 'Logística', forma: 'punto', capa: 'logistica', etiqueta: p => p.nombre, def: { largo: 22, ancho: 3.4, guias: 'baranda', piso: 'acero' },
    campos: [F.nombre, { k: 'largo', n: 'Largo (m)', t: 'num', min: 6, max: 40, paso: 0.5 }, F.ancho('Ancho (m)', 2.5, 6), { k: 'piso', n: 'Plataforma', t: 'sel', ops: [['acero', 'Chapa de acero'], ['hormigon', 'Hormigón']] }, { k: 'guias', n: 'Guías a los costados', t: 'sel', ops: [['baranda', 'Baranda amarilla'], ['cordon', 'Cordones de hormigón (alto del lado de la calle)']] }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), L = p.largo / 2, W = p.ancho / 2, ac = p.piso === 'hormigon' ? mat(os ? '#5d6267' : '#c4c3bc', { roughness: 0.92 }) : mat(os ? '#3b4148' : '#5d666e', { metalness: 0.55, roughness: 0.5 }), hor = mat(os ? '#5a6066' : '#b9bbb6', { roughness: 0.95 }), am = mat(os ? '#8a6f1a' : '#f0b429', { roughness: 0.6 });
      caja(g, -L, 0, -W, L, 0.28, W, ac); for (let i = -3; i <= 3; i++) caja(g, i * L / 3.5 - 0.03, 0.28, -W + 0.1, i * L / 3.5 + 0.03, 0.287, W - 0.1, mat(os ? '#2c3136' : '#474e55', { roughness: 0.6 }), false);
      for (const s of [-1, 1]) { const r = new THREE.Mesh(CAJA, hor); r.scale.set(3.1, 0.06, p.ancho); r.position.set(s * (L + 1.5), 0.125, 0); r.rotation.z = -s * 0.092; g.add(sombra(r, false, true));
        if (p.guias === 'cordon') { const h = s > 0 ? 0.62 : 0.24, a = s > 0 ? 0.34 : 0.22, z0 = s * W, z1 = s * (W + a); caja(g, -L - 2.6, 0, Math.min(z0, z1), L + 2.6, h, Math.max(z0, z1), hor); caja(g, -L - 2.62, 0, Math.min(z0, z1) - 0.01, -L - 1.4, h + 0.01, Math.max(z0, z1) + 0.01, am, false); caja(g, L + 1.4, 0, Math.min(z0, z1) - 0.01, L + 2.62, h + 0.01, Math.max(z0, z1) + 0.01, am, false); continue; }
        caja(g, -L, 0.28, s * W - 0.06, L, 0.5, s * W + 0.06, am); for (const e of [-1, 1]) { const b = new THREE.Mesh(CIL, am); b.scale.set(0.22, 1, 0.22); b.position.set(e * (L + 0.5), 0.5, s * (W + 0.5)); g.add(sombra(b)); } }
      caja(g, L + 1.3, 0, W + 0.9, L + 1.42, 2.2, W + 1.02, mat('#2a2c31', { metalness: 0.5, roughness: 0.5 })); caja(g, L + 1.12, 2.2, W + 0.84, L + 1.6, 2.95, W + 1.08, negro()); caja(g, L + 1.2, 2.6, W + 0.82, L + 1.52, 2.86, W + 0.845, os ? neon('#3ddc84') : mat('#3ddc84', { emissive: '#3ddc84', emissiveIntensity: 0.7 }), false); caja(g, L + 1.2, 2.28, W + 0.82, L + 1.52, 2.54, W + 0.845, mat('#4a1512', { roughness: 0.5 }), false); return g; } },
  pallets: { n: 'Zona de pallets', g: 'Logística', forma: 'punto', capa: 'logistica', def: { columnas: 4, filas: 3, dx: 1.5, dz: 1.4, alto: 1.5 },
    campos: [F.nombre, { k: 'columnas', n: 'Columnas', t: 'num', min: 1, max: 80, paso: 1 }, { k: 'filas', n: 'Filas', t: 'num', min: 1, max: 80, paso: 1 }, { k: 'dx', n: 'Separación entre columnas (m)', t: 'num', min: 1.2, max: 8, paso: 0.1 }, { k: 'dz', n: 'Separación entre filas (m)', t: 'num', min: 1.1, max: 8, paso: 0.1 }, F.r],
    armar(p) { const g = new THREE.Group(), R = azar(semilla(p)), os = oscuro(), base = [], carga = [], C = os ? ['#6b6f73', '#7a6a55', '#5d6a75'] : ['#d9d3c4', '#c9b28a', '#e7e9ea', '#b8c4cc', '#d8c7a6'];
      for (let i = 0; i < p.columnas; i++) for (let j = 0; j < p.filas; j++) { const x = (i - (p.columnas - 1) / 2) * p.dx, z = (j - (p.filas - 1) / 2) * p.dz; base.push([x, 0.07, z, 0, 1.2, 0.14, 1]); if (R() < 0.88) { const h = (0.6 + R() * 0.9) * (p.alto / 1.5); carga.push([x, 0.14 + h / 2, z, 0, 1.12, h, 0.94, C[(R() * C.length) | 0]]); } }
      lote(g, CAJA, mat(os ? '#5a4632' : '#b08a58', { roughness: 0.95 }), base); lote(g, CAJA, mat('#ffffff', { roughness: 0.8 }), carga); return g; } },
  escultura: { n: 'Escultura', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { alto: 3.2, color: '#c8352e', estilo: 'vertice' },
    campos: [F.nombre, { k: 'estilo', n: 'Forma', t: 'sel', ops: [['vertice', 'Cubo parado en un vértice, con base'], ['inclinada', 'Bloque inclinado de acero, sin base'], ['cubo', 'Cubo de acero apoyado en una arista, con cara de vidrio']] }, F.alto('Tamaño (m)', 1, 12, 0.1), F.color('Color'), F.r],
    armar(p) { const g = new THREE.Group(), a = p.alto;
      // bloque inclinado: un cubo de acero oxidado apoyado en una arista, con losas escalonadas arriba, una ventana y la cara de abajo de piedra
      if (p.estilo === 'cubo') { // marco de acero oxidado, una cara de bloques de vidrio en grilla, apoyado en una arista
        const k = new THREE.Group(), os = oscuro(), A = a / 2, t = a * 0.07, ac = mat(os ? mix(p.color, '#000', 0.45) : p.color, { roughness: 0.85, metalness: 0.15 }), vi = mat(os ? '#2c3a44' : '#5f7482', { roughness: 0.12, metalness: 0.6 }), mc = mat(os ? '#6d7276' : '#c9ccce', { roughness: 0.5, metalness: 0.4 }), th = 0.72;
        for (const u of [-1, 1]) for (const v of [-1, 1]) { caja(k, -A, u * A - (u > 0 ? t : 0), v * A - (v > 0 ? t : 0), A, u * A + (u < 0 ? t : 0), v * A + (v < 0 ? t : 0), ac); caja(k, u * A - (u > 0 ? t : 0), -A, v * A - (v > 0 ? t : 0), u * A + (u < 0 ? t : 0), A, v * A + (v < 0 ? t : 0), ac); caja(k, u * A - (u > 0 ? t : 0), v * A - (v > 0 ? t : 0), -A, u * A + (u < 0 ? t : 0), v * A + (v < 0 ? t : 0), A, ac); }
        caja(k, -A, -A, -A, A, -A + t * 0.5, A, ac); caja(k, -A, -A, -A, -A + t * 0.4, A * 0.15, A, ac); caja(k, -A, -A, A - t * 0.4, A * 0.2, A, A, ac); caja(k, -A * 0.5, -A, -A * 0.4, A * 0.3, A * 0.1, -A * 0.1, ac);
        const n = 4, m = 3, cw = (2 * A - 2 * t) / n, cd = (2 * A - 2 * t) / m; caja(k, -A + t, A - t * 1.1, -A + t, A - t, A - t * 0.9, A - t, mc, false);
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x0 = -A + t + i * cw + cw * 0.07, z0 = -A + t + j * cd + cd * 0.07; caja(k, x0, A - t * 0.9, z0, x0 + cw * 0.86, A - t * 0.9 + a * 0.05, z0 + cd * 0.86, vi, false); }
        k.rotation.z = th; k.position.y = A * (Math.sin(th) + Math.cos(th)) - a * 0.02; g.add(k); return g; }
      if (p.estilo === 'inclinada') { const k = new THREE.Group(), w = a * 0.74, h = a * 0.74, d = a * 0.7, ac = mat(oscuro() ? mix(p.color, '#000', 0.45) : p.color, { roughness: 0.88, metalness: 0.12 }), ne = mat('#1b1512', { roughness: 0.5, metalness: 0.3 }), pi = mat(oscuro() ? '#3d4043' : '#6f716e', { roughness: 1 }), th = 0.5;
        caja(k, -w / 2, -h / 2, -d / 2, w / 2, h / 2, d / 2, ac); caja(k, -w * 0.56, h * 0.5, -d * 0.5, w * 0.2, h * 0.58, d * 0.5, ac); caja(k, -w * 0.5, h * 0.58, -d * 0.44, -w * 0.02, h * 0.68, d * 0.3, ac); caja(k, -w * 0.3, h * 0.68, -d * 0.2, -w * 0.08, h * 0.78, d * 0.12, ac); caja(k, w * 0.5, -h * 0.5, -d * 0.5, w * 0.58, -h * 0.2, d * 0.5, ac);
        caja(k, -w * 0.38, h * 0.12, d / 2, -w * 0.12, h * 0.3, d / 2 + 0.03, ne, false); caja(k, -w * 0.46, -h / 2 - 0.02, -d * 0.46, w * 0.46, -h / 2, d * 0.46, pi, false); caja(k, w * 0.1, -h * 0.44, d / 2, w * 0.44, -h * 0.2, d / 2 + 0.025, pi, false);
        k.rotation.z = -th; k.position.y = w / 2 * Math.sin(th) + h / 2 * Math.cos(th) - a * 0.03; g.add(k); return g; }
      const k = new THREE.Mesh(CAJA, mat(p.color, { roughness: 0.45, metalness: 0.2 })); k.scale.setScalar(a); k.rotation.set(Math.atan(Math.SQRT1_2), 0, Math.PI / 4); k.position.y = a * 0.87 + 0.3; g.add(sombra(k)); caja(g, -a * 0.5, 0, -a * 0.5, a * 0.5, 0.3, a * 0.5, mat(oscuro() ? '#5a6066' : '#c4c5c0', { roughness: 0.95 })); return g; } },
  playa: { n: 'Playa de autos', g: 'Personas y vehículos', forma: 'area', capa: 'logistica', etiqueta: p => p.nombre, def: { ocupacion: 85, giro: 0, piso: 'asfalto', sube: 'no', subeAlto: 0, muro: 0, talud: 0 },
    campos: [F.nombre, { k: 'ocupacion', n: 'Ocupación (%)', t: 'num', min: 0, max: 100, paso: 5 }, { k: 'giro', n: 'Giro de las filas (grados)', t: 'num', min: -90, max: 90, paso: 5 }, { k: 'piso', n: 'Piso', t: 'sel', ops: [['asfalto', 'Asfalto'], ['hormigon', 'Hormigón'], ['ripio', 'Ripio'], ['no', 'Sin piso']] },
      { k: 'sube', n: 'Terreno en pendiente', t: 'sel', ops: [['no', 'Plano'], ['oeste', 'Sube hacia la izquierda (oeste)'], ['este', 'Sube hacia la derecha (este)'], ['norte', 'Sube hacia el norte'], ['sur', 'Sube hacia el sur']] }, { k: 'subeAlto', n: 'Altura en la punta más alta (m)', t: 'num', min: 0, max: 60, paso: 0.5 },
      { k: 'muro', n: 'Muro de hormigón alrededor (m de alto, 0 = sin muro)', t: 'num', min: 0, max: 6, paso: 0.1 }, { k: 'talud', n: 'Talud de pasto afuera (m de ancho por cada m de altura)', t: 'num', min: 0, max: 6, paso: 0.25 }],
    armar(p) { const g = new THREE.Group(), os = oscuro(), F = cotaDe(p), Y = F || (() => 0); if (p.piso !== 'no') { const k = area(g, p.pts, 0.04, matSuelo(p.piso, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -2 }) || mat(suelo(p.piso), { roughness: 0.97 }));
        if (k && F) { const a = k.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, 0.04 + F(a.getX(i), a.getZ(i))); a.needsUpdate = true; k.geometry.computeVertexNormals(); k.geometry.computeBoundingSphere(); const so = new THREE.Mesh(k.geometry, SOLO_SOMBRA); so.castShadow = true; so.renderOrder = 1; g.add(so); } }   // la losa en altura da sombra (con una malla invisible: un plano de una cara no la da), así los autos no se «dibujan» en el suelo de abajo
      if (F || +p.muro > 0) muroPlaya(g, p, Y, os);
      const bb = cajaDe(p.pts), cx = (bb[0] + bb[2]) / 2, cz = (bb[1] + bb[3]) / 2, a = (p.giro || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), R = azar(semilla(p)), rad = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) / 2 + 3, MAX = FINO ? 6500 : 1200, T = ['hatch', 'suv', 'sedan', 'pickup', 'hatch', 'suv', 'furgon'], por = {}, COL = os ? ['#7d858c', '#8b949c', '#6a727a', '#3b4249', '#22262a', '#5a2f2c', '#27405f'] : ['#f2f3f4', '#f2f3f4', '#f2f3f4', '#d5d9dd', '#b9bec4', '#8e969d', '#2b2f33', '#a8322b', '#2f5f9e'];
      // filas de a dos (cola con cola) y un pasillo; cada tramo de fila es de un mismo modelo, como llegan los autos nuevos
      const L = []; for (let v = -rad, f = 0; v < rad; v += f % 2 ? 6.8 : 4.9, f++) { let tipo = T[(R() * T.length) | 0], tramo = 0; const giro = Math.atan2(-c, s) + (f % 2 ? Math.PI : 0);
        for (let u = -rad; u < rad; u += 2.55) { const x = cx + u * c + v * s, z = cz - u * s + v * c; if (--tramo < 0) { tipo = T[(R() * T.length) | 0]; tramo = 6 + ((R() * 14) | 0); } if (!enPoli(x, z, p.pts) || !enPoli(x + 2.5 * s, z + 2.5 * c, p.pts) || !enPoli(x - 2.5 * s, z - 2.5 * c, p.pts) || R() * 100 > p.ocupacion) continue; L.push([tipo, [x, Y(x, z), z, giro, 1, 1, 1, COL[(R() * COL.length) | 0]]]); } }
      const paso = Math.max(1, L.length / MAX); for (let i = 0; i < L.length; i += paso) { const [tipo, q] = L[i | 0]; (por[tipo] = por[tipo] || []).push(q); }
      g.userData.mallas = true; g.userData.segs = g.userData.segs || [];   // para caminar: los autos (cajas) y el muro (tramos)
      for (const t of Object.keys(por)) { const A = autito(t), k = lote(g, A.cuerpo, mat('#ffffff', { roughness: 0.38, metalness: 0.4 }), por[t], FINO); if (k) k.userData.choca = true; lote(g, A.det, mat('#ffffff', { roughness: 0.5, metalness: 0.2, vertexColors: true }), por[t].map(q => q.slice(0, 7)), false); } return g; } },
  panelacc: { n: 'Panel de control de acceso', g: 'Control de acceso', forma: 'punto', capa: 'acceso', etiqueta: p => p.nombre, def: { y: 1.5, puertas: 4 },
    campos: [F.nombre, { k: 'puertas', n: 'Puertas que maneja', t: 'num', min: 1, max: 64, paso: 1 }, { k: 'y', n: 'Altura (m)', t: 'num', min: 0.3, max: 4, paso: 0.05 }, F.r, { k: 'notas', n: 'Notas', t: 'area' }],
    armar(p) { const g = new THREE.Group(), y = p.y, os = oscuro(); caja(g, -0.2, y - 0.25, 0, 0.2, y + 0.25, 0.11, mat(os ? '#7d868e' : '#dfe3e6', { metalness: 0.5, roughness: 0.45 })); caja(g, -0.17, y - 0.22, 0.11, 0.17, y + 0.22, 0.116, mat(os ? '#6c757d' : '#cdd3d7', { metalness: 0.5, roughness: 0.5 }), false);
      caja(g, 0.09, y + 0.14, 0.116, 0.13, y + 0.18, 0.122, os ? neon('#3ddc84') : mat('#3ddc84', { emissive: '#3ddc84', emissiveIntensity: 0.8 }), false); caja(g, -0.02, Math.max(0, y - 1.1), 0.02, 0.02, y - 0.25, 0.06, mat('#8b9197', { roughness: 0.6 }), false); return g; } },
  aplique: { n: 'Aplique de pared (luz de afuera)', g: 'Construcción', forma: 'punto', capa: 'base', def: { y: 3.2 },
    campos: [F.nombre, { k: 'y', n: 'Altura (m)', t: 'num', min: 1.5, max: 14, paso: 0.1 }, F.r],
    armar(p) { const g = new THREE.Group(), y = p.y, os = oscuro(); caja(g, -0.16, y - 0.05, 0, 0.16, y + 0.05, 0.24, mat('#2a2c31', { metalness: 0.6, roughness: 0.4 })); caja(g, -0.13, y - 0.062, 0.03, 0.13, y - 0.05, 0.22, os ? neon('#ffe2b0') : mat('#f4f1e6', { roughness: 0.3 }), false); if (os) pozo(g, 0, 1.6, Math.min(5, y * 1.3), '#ffd9a0', 0.34); return g; } },
  plafon: { n: 'Panel de techo (luz, difusor o aire)', g: 'Luces', forma: 'punto', capa: 'base', def: { y: 2.6, lado: 0.6 },
    campos: [F.nombre, { k: 'tipo', n: 'Qué es', t: 'sel', ops: [['', 'Luz LED'], ['difusor', 'Difusor de aire'], ['filtro', 'Filtro o rejilla lisa'], ['campana', 'Campana transparente colgante'], ['cassette', 'Aire acondicionado cassette']] }, { k: 'lado', n: 'Lado (m)', t: 'num', min: 0.3, max: 1.5, paso: 0.05 }, { k: 'largo', n: 'Largo, si no es cuadrado (m)', t: 'num', min: 0.3, max: 2.4, paso: 0.05, ph: p => p.lado || 0.6 }, { k: 'y', n: 'Altura (m)', t: 'num', min: 1.8, max: 12, paso: 0.05 }, F.r],
    variantes: [{ n: 'Panel LED de 60 × 60' }, { n: 'Panel LED de 60 × 120', o: { largo: 1.2 } }, { n: 'Difusor de aire de techo', o: { tipo: 'difusor', lado: 0.5 } }, { n: 'Aire acondicionado cassette', o: { tipo: 'cassette', lado: 0.85 } }],
    armar(p) { const g = new THREE.Group(), y = p.y - 0.05, l = p.lado / 2, a = (+p.largo || p.lado) / 2, os = oscuro(), me = mat(os ? '#7d8287' : '#d7dade', { metalness: 0.4, roughness: 0.4 }); /* (16/12) cuelga debajo de su altura: a 2,6 m, debajo de una losa, quedaba metido adentro de la losa */
      if (p.tipo === 'filtro') { const gf = mat(os ? '#595e61' : '#a7aaa8', { roughness: 0.75 }); caja(g, -a, y, -l, a, y + 0.05, l, me, false); for (const s of [-1, 1]) caja(g, s > 0 ? 0.006 : -a + 0.025, y - 0.004, -l + 0.025, s > 0 ? a - 0.025 : -0.006, y, l - 0.025, gf, false); }
      else if (p.tipo === 'campana') { const c = new THREE.Mesh(new THREE.SphereGeometry(l, 28, 10, 0, 6.2832, 0, 1.45), mat(os ? '#8fa0a6' : '#dfe9ea', { roughness: 0.08, transparent: true, opacity: 0.38, side: THREE.DoubleSide })); c.scale.y = 0.62; c.position.y = y - 0.34 - l * 0.62; g.add(c); const aro = new THREE.Mesh(new THREE.TorusGeometry(l * 0.993, 0.008, 6, 32), me); aro.rotation.x = Math.PI / 2; aro.position.y = c.position.y + l * 0.62 * Math.cos(1.45); g.add(aro); cil(g, 0, y - 0.36, 0, 0.05, 0.12, me, CIL24); cil(g, 0, y - 0.24, 0, 0.012, 0.29, me); }
      else if (p.tipo) { const cs = p.tipo === 'cassette', bl = cs ? mat(os ? '#8e9296' : '#eceae4', { roughness: 0.55 }) : mat(os ? '#6f757b' : '#aab0b6', { roughness: 0.5, metalness: 0.3 }), ne = mat(cs ? '#3a3f45' : '#5d6368', { roughness: 0.8 }); caja(g, -a, y, -l, a, y + 0.05, l, bl, false);
        if (cs) { caja(g, -a * 0.55, y - 0.004, -l * 0.55, a * 0.55, y, l * 0.55, ne, false); for (let i = -4; i <= 4; i++) caja(g, -a * 0.55, y - 0.008, i * l * 0.12 - 0.008, a * 0.55, y - 0.003, i * l * 0.12 + 0.008, bl, false); for (const s of [-1, 1]) { caja(g, s * a * 0.8 - 0.03, y - 0.004, -l * 0.6, s * a * 0.8 + 0.03, y, l * 0.6, ne, false); caja(g, -a * 0.6, y - 0.004, s * l * 0.8 - 0.03, a * 0.6, y, s * l * 0.8 + 0.03, ne, false); } }
        else for (let i = 0; i < 14; i++) { const q = 0.9 - i * 0.064; caja(g, -a * q, y - 0.003 - i * 0.002, -l * q, a * q, y - i * 0.002, l * q, i % 2 ? bl : ne, false); } }
      else { caja(g, -a, y, -l, a, y + 0.04, l, me, false); caja(g, -a + 0.03, y - 0.008, -l + 0.03, a - 0.03, y, l - 0.03, os ? neon('#ffe6bd') : mat('#fffdf5', { roughness: 0.3, emissive: '#ffe9c4', emissiveIntensity: 0.55 }), false); if (os) pozo(g, 0, 0, Math.min(4, y * 1.1), '#ffd9a0', 0.22); }
      if (p.conTecho) g.traverse(m => { m.userData.techo = true; }); return g; } },
  // piso por losas, como los pisos de Los Sims: se pinta de a cuadros (5 m por defecto) arrastrando; cada cuadro se saca solo con la maza
  // piso por sector: se pinta con rectángulos sobre una cuadrícula de 5 m. Queda arriba del terreno del plano (pintar reemplaza lo que había)
  // y dos pisos pintados nunca se enciman: lo que se pinta se le saca al que estaba ahí. El estacionamiento lleva cajones pintados y dice cuántos autos entran.
  losas: { n: 'Piso por sector (se pinta con rectángulos)', g: 'Terreno', forma: 'punto', capa: 'base', herramienta: 'piso', etiqueta: p => p.nombre, def: { mat: 'hormigon', celda: 5, celdas: [] },
    variantes: [{ n: 'Piso: hormigón', o: { mat: 'hormigon' } }, { n: 'Piso: hormigón de calzada', o: { mat: 'calzada' } }, { n: 'Piso: asfalto', o: { mat: 'asfalto' } }, { n: 'Piso: estacionamiento', o: { mat: 'estacionamiento' } },
      { n: 'Piso: pasto', o: { mat: 'pasto' } }, { n: 'Piso: tierra o balasto', o: { mat: 'tierra' } }, { n: 'Piso: ripio', o: { mat: 'ripio' } }, { n: 'Piso: adoquines', o: { mat: 'adoquin' } }],
    campos: [F.nombre, { k: 'mat', n: 'Material', t: 'sel', ops: [['hormigon', 'Hormigón (losas con junta)'], ['calzada', 'Hormigón de calzada'], ['asfalto', 'Asfalto'], ['estacionamiento', 'Estacionamiento (cajones pintados)'], ['adoquin', 'Adoquines'], ['ripio', 'Ripio'], ['tierra', 'Tierra o balasto'], ['pasto', 'Pasto'], ['pasto2', 'Pasto oscuro']] }],
    armar(p) { const g = new THREE.Group(), c = p.celda || 5, C = p.celdas || []; if (!C.length) return g; const pos = [], uv = [], idx = [];
      C.forEach(([i, j], n) => { const x0 = i * c, z0 = j * c, x1 = x0 + c, z1 = z0 + c, k = n * 4, ox = p.x || 0, oz = p.z || 0; pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1); uv.push(x0 + ox, -(z0 + oz), x1 + ox, -(z0 + oz), x1 + ox, -(z1 + oz), x0 + ox, -(z1 + oz)); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const k = p.mat === 'estacionamiento' ? 'asfalto' : p.mat || 'hormigon', po = { polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -4 };
      let ms = matSuelo(k, po) || mat(suelo(k), { roughness: 0.95, ...po }); if (/^(pasto|pasto2)$/.test(k) && ms.map && !oscuro()) ms = conManchas(ms); else if (k === 'calzada' && ms.map) ms = calzadaReal(ms);
      const m = new THREE.Mesh(geo, ms); m.position.y = 0.05; m.receiveShadow = true; m.userData.noChoca = true; g.add(m);   // arriba del terreno del plano (0,012 a 0,04): pintar un sector lo reemplaza
      // cajones: franjas pintadas de 12 cm (una línea de un píxel se perdía), arriba del asfalto
      if (p.mat === 'estacionamiento') { const L = cajones(p), ox = p.x || 0, oz = p.z || 0, pos = [], ix = [], w = 0.06;
        for (const [x0, z0, x1, z1] of L.rayas) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w, k = pos.length / 3;
          pos.push(x0 - ox + nx, 0, z0 - oz + nz, x1 - ox + nx, 0, z1 - oz + nz, x1 - ox - nx, 0, z1 - oz - nz, x0 - ox - nx, 0, z0 - oz - nz); ix.push(k, k + 2, k + 1, k, k + 3, k + 2); }
        if (pos.length) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(ix); lg.computeVertexNormals();
          const ln = new THREE.Mesh(lg, mat(oscuro() ? '#6b7178' : '#f1f1ec', { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -6, side: THREE.DoubleSide })); ln.position.y = 0.055; ln.receiveShadow = true; ln.userData.noChoca = true; g.add(ln); }
        g.userData.cuenta = L.n; }
      return g; } },
  estanteria: { n: 'Estantería (rack de pallets)', g: 'Logística', forma: 'linea', capa: 'logistica', etiqueta: p => p.nombre, def: { modulo: 2, prof: 1.1, alto: 6, niveles: 4, doble: false, ocupacion: 70, color: '#2F6FD6' },
    campos: [F.nombre, { k: 'modulo', n: 'Largo de cada módulo (m)', t: 'num', min: 1, max: 4, paso: 0.1 }, { k: 'prof', n: 'Fondo (m)', t: 'num', min: 0.4, max: 1.6, paso: 0.05 }, F.alto('Alto (m)', 1.5, 14), { k: 'niveles', n: 'Niveles', t: 'num', min: 1, max: 10, paso: 1 }, { k: 'doble', n: 'Doble (espalda con espalda)', t: 'bool' }, { k: 'ocupacion', n: 'Con pallets (%)', t: 'num', min: 0, max: 100, paso: 5 }, { k: 'color', n: 'Color de los parantes', t: 'color' }],
    armar(p) { const g = new THREE.Group(), os = oscuro(), P = p.pts || [], md = +p.modulo || 2, pr = +p.prof || 1.1, H = +p.alto || 6, nl = Math.max(1, +p.niveles || 4), R = azar(P.length * 97 + (p.id || '').length), filas = p.doble ? [-(pr / 2 + 0.1), pr / 2 + 0.1] : [0];
      const pa = mat(os ? mix(p.color || '#2F6FD6', '#000', 0.45) : p.color || '#2F6FD6', { roughness: 0.5, metalness: 0.3 }), vi = mat(os ? '#7a4a12' : '#F08A24', { roughness: 0.5, metalness: 0.3 }), pal = mat(os ? '#5b4a36' : '#b48a5a', { roughness: 0.9 }), car = mat(os ? '#6f7880' : '#d9d6cc', { roughness: 0.8 });
      const ip = [], iv = [], ipl = [], ic = []; let n = 0;
      for (let i = 1; i < P.length; i++) { const [x0, z0] = P[i - 1], [x1, z1] = P[i], dx = x1 - x0, dz = z1 - z0, Lg = Math.hypot(dx, dz); if (Lg < 0.5) continue; const k = Math.max(1, Math.round(Lg / md)), ux = dx / Lg, uz = dz / Lg, nx = -uz, nz = ux, d = Math.atan2(dx, dz), m = md;
        for (const off of filas) { for (let j = 0; j <= k; j++) for (const s of [-pr / 2, pr / 2]) ip.push([x0 + ux * j * m + nx * (off + s), H / 2, z0 + uz * j * m + nz * (off + s), d, 0.09, H, 0.09]);
          for (let j = 0; j < k; j++) { const cx = x0 + ux * (j + 0.5) * m + nx * off, cz = z0 + uz * (j + 0.5) * m + nz * off; n++;
            for (let l = 0; l < nl; l++) { const y = 0.15 + l * (H - 0.4) / nl; for (const s of [-pr / 2, pr / 2]) iv.push([cx + nx * s, y + 0.08, cz + nz * s, d, 0.06, 0.12, m - 0.1]);
              if (R() * 100 < (p.ocupacion ?? 70)) for (const q of [-0.25, 0.25]) { const qx = cx + ux * q * m, qz = cz + uz * q * m; ipl.push([qx, y + 0.21, qz, d, pr * 0.95, 0.14, m * 0.42]); ic.push([qx, y + 0.28 + 0.45, qz, d, pr * 0.9, 0.9 + R() * 0.25, m * 0.4]); } } } } }
      lote(g, CAJA, pa, ip); lote(g, CAJA, vi, iv); lote(g, CAJA, pal, ipl); lote(g, CAJA, car, ic); g.userData.modulos = n; return g; } },
  pintura: { n: 'Línea pintada en el piso', g: 'Terreno', forma: 'linea', capa: 'base', def: { tipo: 'continua', color: '#E5C35A', ancho: 0.15 },
    campos: [F.nombre, { k: 'tipo', n: 'Línea', t: 'sel', ops: [['continua', 'Continua'], ['doble', 'Doble continua'], ['discontinua', 'Discontinua'], ['flecha', 'Continua con flecha al final']] }, { k: 'color', n: 'Color', t: 'sel', ops: [['#E5C35A', 'Amarilla'], ['#F2F2EE', 'Blanca'], ['#D5483F', 'Roja'], ['#2F6FD6', 'Azul']] }, { k: 'ancho', n: 'Ancho de la línea (m)', t: 'num', min: 0.05, max: 1, paso: 0.05 }, { k: 'cerrado', n: 'Cerrada (vuelve al primer punto)', t: 'bool' }],
    armar(p) { const g = new THREE.Group(), os = oscuro(), c = p.color || '#E5C35A', m = mat(os ? mix(c, '#000', 0.45) : c, { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -8 }), a = p.ancho || 0.15, it = [], P = (p.pts || []).slice(); if (p.cerrado && P.length > 2) P.push(P[0]);
      const tramo = (x0, z0, x1, z1, off) => { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 0.05) return; const d = Math.atan2(dx, dz), nx = dz / L, nz = -dx / L;
        const pon = (s0, s1) => { const f = (s0 + s1) / 2 / L; it.push([x0 + dx * f + nx * off, 0.045, z0 + dz * f + nz * off, d, a, 0.012, s1 - s0]); };
        if (p.tipo === 'discontinua') for (let s = 0; s < L; s += 6) pon(s, Math.min(L, s + 3)); else pon(0, L); };
      for (let i = 1; i < P.length; i++) { const [x0, z0] = P[i - 1], [x1, z1] = P[i]; if (p.tipo === 'doble') { tramo(x0, z0, x1, z1, -a * 1.3); tramo(x0, z0, x1, z1, a * 1.3); } else tramo(x0, z0, x1, z1, 0); }
      const k = lote(g, CAJA, m, it, false); if (k) k.userData.noChoca = true;
      if (p.tipo === 'flecha' && P.length > 1) { const [x0, z0] = P[P.length - 2], [x1, z1] = P[P.length - 1], d = Math.atan2(x1 - x0, z1 - z0), s0 = new THREE.Shape([new THREE.Vector2(-0.7, 0), new THREE.Vector2(0.7, 0), new THREE.Vector2(0, 1.4)]), fm = new THREE.Mesh(new THREE.ShapeGeometry(s0).rotateX(-Math.PI / 2).rotateY(Math.PI), m);
        fm.rotation.y = d + Math.PI; fm.position.set(x1, 0.047, z1); fm.userData.noChoca = true; g.add(fm); }
      return g; } },
  rayado: { n: 'Zona rayada (pintura de piso)', g: 'Terreno', forma: 'area', capa: 'base', def: { paso: 1.6, giro: 45 },
    campos: [F.nombre, { k: 'paso', n: 'Separación de las rayas (m)', t: 'num', min: 0.6, max: 6, paso: 0.1 }, { k: 'giro', n: 'Giro de las rayas (grados)', t: 'num', min: -90, max: 90, paso: 5 }],
    armar(p) { const g = new THREE.Group(), P = p.pts || [], n = P.length; if (n < 3) return g; const a = (p.giro || 0) * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a), nx = -uz, nz = ux, it = [], po = { polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -8 }, paso = Math.max(0.6, +p.paso || 1.6);
      let lo = 1e9, hi = -1e9; for (const q of P) { const t = q[0] * nx + q[1] * nz; lo = Math.min(lo, t); hi = Math.max(hi, t); }
      // cada raya se corta contra el contorno: queda solo lo que cae adentro
      for (let t = lo + paso / 2; t < hi && it.length < 600; t += paso) { const cs = []; for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], ta = A[0] * nx + A[1] * nz - t, tb = B[0] * nx + B[1] * nz - t; if ((ta > 0) !== (tb > 0)) { const f = ta / (ta - tb); cs.push((A[0] + (B[0] - A[0]) * f) * ux + (A[1] + (B[1] - A[1]) * f) * uz); } } cs.sort((x, y) => x - y);
        for (let i = 0; i + 1 < cs.length; i += 2) { const L = cs[i + 1] - cs[i], sm = (cs[i] + cs[i + 1]) / 2; if (L > 0.4) it.push([nx * t + ux * sm, 0.058, nz * t + uz * sm, Math.atan2(ux, uz), 0.24, 0.012, L]); } }
      const bl = oscuro() ? new THREE.MeshBasicMaterial({ color: '#7f93a3', toneMapped: false, ...po }) : mat('#f4f6f7', { roughness: 0.6, ...po }), ll = lote(g, CAJA, bl, it, false); if (ll) ll.userData.noChoca = true;
      const co = new THREE.Mesh(cinta([...P, P[0]], 0.16, 0.058), bl); co.userData.noChoca = true; g.add(co); return g; } },
  senda: { n: 'Senda peatonal', g: 'Terreno', forma: 'punto', capa: 'base', def: { ancho: 8, largo: 3 },
    campos: [F.ancho('Ancho de la calle (m)', 2, 40), { k: 'largo', n: 'Ancho de la senda (m)', t: 'num', min: 1.5, max: 8, paso: 0.5 }, F.r],
    armar(p) { const g = new THREE.Group(), it = [], n = Math.max(2, Math.round(p.ancho / 1.0)), po = { polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -8 }; for (let i = 0; i < n; i++) it.push([-p.ancho / 2 + (i + 0.5) * (p.ancho / n), 0.058, 0, 0, 0.5, 0.012, p.largo]);
      const ll = lote(g, CAJA, oscuro() ? new THREE.MeshBasicMaterial({ color: '#7f93a3', toneMapped: false, ...po }) : mat('#f4f6f7', { roughness: 0.6, ...po }), it, false); if (ll) ll.userData.noChoca = true; return g; } },
  rotonda: { n: 'Rotonda', g: 'Terreno', forma: 'punto', capa: 'base', def: { radio: 14, isla: 7, flechas: 'anti' },
    campos: [F.nombre, { k: 'radio', n: 'Radio (m)', t: 'num', min: 4, max: 60, paso: 0.5 }, { k: 'isla', n: 'Isla verde (m)', t: 'num', min: 0, max: 50, paso: 0.5 }, { k: 'flechas', n: 'Flechas de sentido en el cordón', t: 'sel', ops: [['anti', 'Giro antihorario'], ['hor', 'Giro horario'], ['no', 'Sin flechas']] }],
    armar(p) { if (p.guia) return new THREE.Group(); const g = new THREE.Group(); const k = new THREE.Mesh(new THREE.CircleGeometry(p.radio, 48).rotateX(-Math.PI / 2), calmo(matTex(texSuelo('asfalto'), oscuro() ? '#55595c' : '#ffffff', [p.radio * 2 / METROS.asfalto, p.radio * 2 / METROS.asfalto], { roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -5 }), 0.38)); k.position.y = 0.052; k.receiveShadow = true; g.add(k);
      // la isla va por encima de las calles que cruzan por el centro (más alta y dibujada adelante)
      if (p.isla > 0) { const ad = { polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -12 }, i = new THREE.Mesh(new THREE.CylinderGeometry(p.isla, p.isla + 0.2, 0.35, 48), matSuelo('pasto', ad, 0.5)); i.position.y = 0.175; g.add(sombra(i)); const cir = r => { const l = []; for (let k = 0; k < 48; k++) l.push([r * Math.cos(k / 48 * 6.2832), -r * Math.sin(k / 48 * 6.2832)]); return l; }; try { bordeIsla(g, cir(p.isla + 0.62), cir(p.isla + 0.02), 0.058, 0.33, p.flechas === 'no' ? '' : (p.flechas || 'anti'), ad); } catch (e) { console.warn('borde', e); } g.userData.segs = []; } return g; } },
  cerco: { n: 'Cerco', g: 'Construcción', forma: 'linea', capa: 'base', def: { tipo: 'hormigon', alto: 2.4, cerrado: false },
    campos: [F.nombre, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['hormigon', 'Postes de hormigón y malla'], ['malla', 'Malla metálica'], ['muro', 'Muro'], ['premoldeado', 'Placas de hormigón premoldeado'], ['guardarrail', 'Guardarraíl'], ['baranda', 'Baranda de caño'], ['jersey', 'Bloques de hormigón (New Jersey)'], ['vidrio', 'Paneles de vidrio'], ['reja', 'Reja de barrotes sobre murete']] }, F.alto('Alto (m)', 0.5, 6), { k: 'murete', n: 'Murete de abajo (m, reja)', t: 'num', min: 0, max: 3, paso: 0.1 }, { k: 'muroMat', n: 'Murete de (reja)', t: 'sel', ops: [['hormigon', 'Hormigón'], ['bloque', 'Bloque de hormigón'], ['ladrillo', 'Ladrillo visto'], ['revocado', 'Revocado blanco']] }, { k: 'barrote', n: 'Barrotes (reja)', t: 'sel', ops: [['fino', 'Finos'], ['grueso', 'Forjados gruesos, con punta de lanza']] }, { k: 'color', n: 'Color (baranda o bloques)', t: 'color' }, { k: 'cerrado', n: 'Cerrado (vuelve al inicio)', t: 'bool' }, { k: 'y', n: 'Altura sobre el piso (m)', t: 'num', min: 0, max: 40, paso: 0.05 }],
    // lo que se pone sobre la línea del cerco (portón, pilar, caseta, puerta con control) le abre el paso: el cerco se corta ahí solo
    armar(p, ctx) { const g = new THREE.Group(), gr = p.tipo === 'guardarrail', h = gr ? 0.8 : p.alto, P0 = p.cerrado ? [...p.pts, p.pts[0]] : p.pts;
      for (const P of cortarLinea(P0, cortesCerco(ctx))) if (P.length > 1) cercoTramo(g, p, P, h, gr); return subir(g, p); } },
  cantero: { n: 'Cantero o seto', g: 'Vegetación', forma: 'linea', capa: 'vegetacion', def: { ancho: 1.6, alto: 0.9 },
    campos: [F.nombre, F.ancho('Ancho (m)', 0.3, 20), F.alto('Alto del seto (m)', 0, 4)],
    armar(p) { const g = new THREE.Group(); g.add(sombra(new THREE.Mesh(cinta(p.pts, p.ancho, 0.06), mat(suelo('pasto'), { polygonOffset: true, polygonOffsetFactor: -8 })), false, true));
      if (p.alto > 0) { const R = azar(semilla(p)), w = Math.max(0.5, p.ancho * 0.95), L = aLoLargo(p.pts, w * 0.5).map(([x, z]) => ({ x: x + (R() - 0.5) * 0.15, y: 0, z: z + (R() - 0.5) * 0.15, t: 'arbusto', k: w * (0.62 + R() * 0.12), ky: p.alto * (0.88 + R() * 0.16) })); if (L.length) plantar(g, L, { R, noche: oscuro(), fino: FINO }); } return g; } },
  arboles: { n: 'Hilera de árboles', g: 'Vegetación', forma: 'linea', capa: 'vegetacion', def: { tipo: 'pino', paso: 7, alto: 1 },
    campos: [F.nombre, { k: 'tipo', n: 'Árbol', t: 'sel', ops: [['pino', 'Pino'], ['fronda', 'Fronda'], ['alamo', 'Álamo'], ['eucalipto', 'Eucalipto'], ['palmera', 'Palmera'], ['strelitzia', 'Hojas grandes (strelitzia)'], ['arbusto', 'Arbusto'], ['olivo', 'Olivo (chico)']] }, { k: 'paso', n: 'Cada (m)', t: 'num', min: 2, max: 40, paso: 0.5 }, { k: 'alto', n: 'Tamaño', t: 'num', min: 0.4, max: 2.5, paso: 0.1 }, { k: 'maceta', n: 'Maceta', t: 'sel', ops: [['', 'Sin maceta (en la tierra)'], ['corten', 'Redonda de acero corten'], ['hormigon', 'Redonda de hormigón']] }],
    armar(p, ctx) { const g = new THREE.Group(); arbolado(g, puntosArboles(p, ctx)); return g; } },
  arbol: { n: 'Árbol', g: 'Vegetación', forma: 'punto', capa: 'vegetacion', def: { tipo: 'fronda', alto: 1 },
    campos: [F.nombre, { k: 'tipo', n: 'Árbol', t: 'sel', ops: [['fronda', 'Fronda'], ['pino', 'Pino'], ['alamo', 'Álamo'], ['eucalipto', 'Eucalipto'], ['palmera', 'Palmera'], ['strelitzia', 'Hojas grandes (strelitzia)'], ['arbusto', 'Arbusto'], ['olivo', 'Olivo (chico)']] }, { k: 'alto', n: 'Tamaño', t: 'num', min: 0.4, max: 3, paso: 0.1 }, { k: 'maceta', n: 'Maceta', t: 'sel', ops: [['', 'Sin maceta (en la tierra)'], ['corten', 'Redonda de acero corten'], ['hormigon', 'Redonda de hormigón']] }],
    armar(p, ctx) { const g = new THREE.Group(), E = entorno(ctx); if (E && E.playa(p.x || 0, p.z || 0, 3)) return g; arbolado(g, [[0, 0, p.tipo, p.alto, p.maceta]]); return g; } },

  // construcciones
  galpon: { n: 'Galpón', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, siempre: true, def: { ancho: 40, fondo: 25, alto: 9, color: '#e4e8eb', techo: '#c9ced2', abierto: false, portones: 2, estilo: 'chapa', perfil: 'trapezoidal', terminacion: 'prepintada', andenes: 6, anexo: '', cubierta: 'claraboyas', desde: 1, placa: '#1F4D3A', alero: 0, losa: 22 },
    campos: [F.nombre, F.ancho('Largo (m)', 3, 600), F.fondo('Fondo (m)', 3, 300), F.alto('Alto (m)', 2.5, 30, 0.5), F.color('Color de paredes'), { k: 'techo', n: 'Color del techo', t: 'color' }, { k: 'estilo', n: 'Tipo', t: 'sel', ops: [['chapa', 'Galpón de chapa'], ['logistico', 'Nave con andenes']] }, { k: 'perfil', n: 'Chapa', t: 'sel', ops: [['trapezoidal', 'Trapezoidal'], ['acanalada', 'Acanalada (onda)']] }, { k: 'terminacion', n: 'Terminación', t: 'sel', ops: [['prepintada', 'Prepintada'], ['galvanizada', 'Galvanizada (cinc)'], ['vieja', 'Vieja, sin brillo']] }, { k: 'portones', n: 'Portones al frente (chapa)', t: 'num', min: 0, max: 60, paso: 1 }, { k: 'abierto', n: 'Frente abierto (tinglado)', t: 'bool' },
      { k: 'andenes', n: 'Andenes (nave)', t: 'num', min: 0, max: 80, paso: 1 }, { k: 'desde', n: 'Primer número de andén', t: 'num', min: 0, max: 999, paso: 1 }, { k: 'alero', n: 'Alero sobre los andenes (m, 0 = sin alero)', t: 'num', min: 0, max: 30, paso: 0.5 }, { k: 'losa', n: 'Piso frente a los andenes (m, 0 = sin piso)', t: 'num', min: 0, max: 60, paso: 1 }, { k: 'losaMat', n: 'Piso de la playa de andenes', t: 'sel', ops: [['hormigon', 'Hormigón'], ['adoquin', 'Adoquines']] }, { k: 'abrigo', n: 'Abrigos de goma en los portones', t: 'bool' }, { k: 'rampa', n: 'Rampa al patio (al lado del último andén)', t: 'sel', ops: [['', 'Sin rampa'], ['der', 'En la punta derecha'], ['izq', 'En la punta izquierda'], ['ambas', 'En las dos puntas']] }, { k: 'rampaLargo', n: 'Largo de la rampa (m)', t: 'num', min: 4, max: 30, paso: 0.5 }, { k: 'nivel', n: 'Portón a nivel del piso (sin andén, para autoelevador o auto)', t: 'sel', ops: [['', 'Sin portón a nivel'], ['der', 'En la punta derecha'], ['izq', 'En la punta izquierda'], ['ambas', 'En las dos puntas']] }, { k: 'colInt', n: 'Columnas adentro: cada cuántos metros (0 = sin columnas)', t: 'num', min: 0, max: 40, paso: 1 }, { k: 'puerta', n: 'Puerta de personal en el frente', t: 'sel', ops: [['', 'En la punta (contraria a la oficina)'], ['otra', 'En la otra punta'], ['no', 'Sin puerta de personal']] }, { k: 'placa', n: 'Color de las chapas de número', t: 'color' },
      { k: 'libre', n: 'Sin inquilino (no recibe camiones)', t: 'bool' }, { k: 'anexo', n: 'Oficina al frente (nave)', t: 'sel', ops: [['', 'Sin oficina'], ['izq', 'A la izquierda'], ['der', 'A la derecha']] }, { k: 'cubierta', n: 'Techo (nave)', t: 'sel', ops: [['lisa', 'Liso'], ['claraboyas', 'Con claraboyas'], ['solar', 'Con paneles solares']] }, F.r],
    armar(p) { if (p.estilo === 'logistico') return naveLog(p); const g = new THREE.Group(), w = p.ancho / 2, d = p.fondo / 2, h = p.alto, CH = { perfil: p.perfil || 'trapezoidal', terminacion: p.terminacion || 'prepintada' }, pa = chapaReal(oscuro() ? mix(p.color, '#000', 0.5) : p.color, CH), zo = mat(oscuro() ? '#4c5257' : '#aeb3b8'), e = 0.25;
      cajaT(g, -w, 0, -d, w, h, -d + e, pa, MCH); cajaT(g, -w, 0, -d, -w + e, h, d, pa, MCH); cajaT(g, w - e, 0, -d, w, h, d, pa, MCH);
      if (p.abierto) { const n = Math.max(2, Math.round(p.ancho / 8)); for (let i = 0; i <= n; i++) caja(g, -w + i * (p.ancho - 0.4) / n, 0, d - 0.4, -w + i * (p.ancho - 0.4) / n + 0.4, h, d, pa); }
      else { cajaT(g, -w, 0, d - e, w, h, d, pa, MCH); const n = p.portones | 0; for (let i = 0; i < n; i++) { const x = -w + (i + 0.5) * p.ancho / n, pw = Math.min(4.2, p.ancho / n * 0.7); caja(g, x - pw / 2, 0, d, x + pw / 2, Math.min(h - 1, 4.8), d + 0.06, mat(oscuro() ? '#5f666c' : '#d7dbde', { roughness: 0.5 })); } }
      for (const [x0, z0, x1, z1] of [[-w, -d, w, -d + e], [-w, d - e, w, d], [-w, -d, -w + e, d], [w - e, -d, w, d]]) caja(g, x0 - 0.02, 0, z0 - 0.02, x1 + 0.02, 1.1, z1 + 0.02, zo);
      const t = cajaT(g, -w - 0.3, h, -d - 0.3, w + 0.3, h + 0.35, d + 0.3, chapaReal(oscuro() ? mix(p.techo, '#000', 0.55) : p.techo, { perfil: CH.perfil, terminacion: 'galvanizada' }), MCH); t.userData.techo = true; sombraDeApoyo(g, w, d, { fuerza: oscuro() ? 0.22 : 0.4 });
      caja(g, -w - 0.32, h + 0.35, -d - 0.32, w + 0.32, h + 0.6, -d + 0.1, mat(oscuro() ? '#2a3036' : '#59616a')); caja(g, -w - 0.32, h + 0.35, d - 0.1, w + 0.32, h + 0.6, d + 0.32, mat(oscuro() ? '#2a3036' : '#59616a'));
      // de noche: tira de luz en el color de la app bajo el alero y luz sobre los portones
      if (oscuro()) { const nm = neon(acento()); for (const [x0, z0, x1, z1] of [[-w, -d - 0.05, w, -d], [-w, d, w, d + 0.05], [-w - 0.05, -d, -w, d], [w, -d, w + 0.05, d]]) caja(g, x0, h - 0.5, z0, x1, h - 0.38, z1, nm, false);
        if (!p.abierto) { const n = p.portones | 0; for (let i = 0; i < n; i++) { const x = -w + (i + 0.5) * p.ancho / n; brillo(g, x, Math.min(h - 0.6, 5.4), d + 0.5, 4, '#ffe2b0', 0.8); pozo(g, x, d + 5, 6, '#ffcf8a', 0.28); } } }
      return g; } },
  // galpón de techo curvo: varias bóvedas de chapa una al lado de la otra, sobre paredes bajas, con sus tímpanos en las puntas y canaletas entre bóvedas
  bovedas: { n: 'Galpón de techo curvo (bóvedas)', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { ancho: 25, fondo: 30, alto: 3.5, naves: 6, flecha: 2, color: '#e9ebec', techo: '#d9dcdc' },
    campos: [F.nombre, F.ancho('Largo (m)', 3, 200), F.fondo('Fondo (m)', 3, 200), F.alto('Alto de las paredes (m)', 2, 15, 0.5), { k: 'naves', n: 'Cantidad de bóvedas', t: 'num', min: 1, max: 30, paso: 1 }, { k: 'flecha', n: 'Alto de cada bóveda (m)', t: 'num', min: 0.5, max: 10, paso: 0.5 }, F.color('Color de las paredes'), { k: 'techo', n: 'Color del techo', t: 'color' }, { k: 'abierto', n: 'Techado abierto (columnas, sin paredes)', t: 'bool' }, { k: 'traslucido', n: 'Techo translúcido', t: 'bool' }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), w = p.ancho / 2, d = p.fondo / 2, H = p.alto, n = Math.max(1, p.naves | 0), b = p.fondo / n, f = Math.max(0.3, Math.min(+p.flecha || b / 2, 10));
      const mp = mat(os ? mix(p.color, '#000', 0.4) : p.color, { roughness: 0.85, side: THREE.DoubleSide }), mt = mat(os ? mix(p.techo, '#000', 0.45) : p.techo, { roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
      const mtr = p.traslucido ? mat(os ? '#5d6468' : '#f4f6f4', { roughness: 0.35, transparent: true, opacity: os ? 0.55 : 0.82, side: THREE.DoubleSide }) : null, col = mat(os ? mix(p.color, '#000', 0.4) : p.color, { roughness: 0.55, metalness: 0.4 });
      if (p.sinCol) {} else if (p.abierto) { for (let i = 0; i <= n; i++) for (const s of [-1, 1]) caja(g, s * (w - 0.15) - 0.12, 0, -d + b * i - 0.12, s * (w - 0.15) + 0.12, H, -d + b * i + 0.12, col); for (const s of [-1, 1]) caja(g, s * (w - 0.15) - 0.1, H - 0.3, -d, s * (w - 0.15) + 0.1, H, d, col); }
      else caja(g, -w, 0, -d, w, H, d, mp);
      const media = new THREE.CylinderGeometry(1, 1, p.ancho, 28, 1, true, 0, Math.PI); media.rotateZ(Math.PI / 2);
      const fr = new THREE.Shape(); for (let i = 0; i <= 24; i++) { const t = Math.PI * i / 24, u = Math.cos(t) * b / 2, v = Math.sin(t) * f; if (i) fr.lineTo(u, v); else fr.moveTo(u, v); }
      const tim = new THREE.ShapeGeometry(fr);
      for (let i = 0; i < n; i++) { const zc = -d + b * (i + 0.5), m = new THREE.Mesh(media, mtr || mt); m.scale.set(1, f, b / 2 - 0.04); m.position.set(0, H, zc); m.userData.techo = true; g.add(sombra(m));
        if (!p.abierto || p.tapas) for (const s of [-1, 1]) { const t = new THREE.Mesh(tim, mp); t.rotation.y = Math.PI / 2; t.position.set(s * w, H, zc); t.userData.techo = true; g.add(t); }
        if (i) caja(g, -w - 0.1, H - 0.05, zc - b / 2 - 0.12, w + 0.1, H + 0.12, zc - b / 2 + 0.12, mat(os ? '#5b6066' : '#9aa1a7', { metalness: 0.5, roughness: 0.4 }), false).userData.techo = true;
        for (let x = -w + 2.5; x < w - 1; x += 2.5) { const r = new THREE.Mesh(media, mat(os ? '#4c5157' : '#c2c7ca', { roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide })); r.scale.set(0.06 / p.ancho, f + 0.02, b / 2 - 0.02); r.position.set(x, H, zc); r.userData.techo = true; g.add(r); } }
      return g; } },
  modulo: { n: 'Oficina o módulo', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { ancho: 12, fondo: 6, pisos: 1, color: '#f5f6f7', ventanas: true, estilo: 'liso', semaforo: false },
    campos: [F.nombre, { k: 'maq', n: 'Equipo', t: 'sel', ops: MAQUINAS }, { k: 'filas', n: 'Puertas a lo alto', t: 'num', min: 1, max: 6, paso: 1, ph: () => 4, si: p => p.maq === 'lockers' }, { k: 'altoM', n: 'Alto del equipo (m)', t: 'num', min: 0.3, max: 6, paso: 0.05, si: p => !!p.maq }, { k: 'estilo', n: 'Estilo', t: 'sel', ops: [['liso', 'Módulo liso'], ['garita', 'Casilla de control (alero, rejas y vereda con baranda)']] }, F.ancho('Largo (m)', 1, 120), F.fondo('Fondo (m)', 1, 60), { k: 'pisos', n: 'Pisos', t: 'num', min: 1, max: 12, paso: 1 }, F.color('Color'), { k: 'ventanas', n: 'Ventanas', t: 'bool' }, { k: 'semaforo', n: 'Semáforo en la esquina', t: 'bool' }, F.r],
    variantes: [{ n: 'Oficina o módulo', o: {} }, ...MAQUINAS.slice(1).map(([maq, n]) => ({ n, o: { maq, ventanas: false, ancho: { uta: 3, pass: 0.6, llenadora: 3.3, flujo: 4, liofilizador: 2.2, camaraFria: 2.5, mueblada: 2, inspeccion: 1.6, reactor: 0.9, consola: 0.42, carro: 0.72, lockers: 0.93, zapatera: 0.6, banco: 1.8, paso: 1, agua: 0.32 }[maq] || 1.4, fondo: { uta: 1.8, flujo: 2.6, liofilizador: 3, camaraFria: 1.9, llenadora: 1.1, reactor: 0.9, consola: 0.42, carro: 0.5, lockers: 0.45, zapatera: 0.33, banco: 0.35, paso: 0.3, agua: 0.34 }[maq] || 0.7, altoM: { mesa: 0.9, mesada: 0.9, mueblada: 0.9, camaraFria: 2.3, inspeccion: 0.9, liofilizador: 2.35, llenadora: 2.1, flujo: 2.5, lockers: 1.85, zapatera: 1.9, banco: 0.45, paso: 0.45, agua: 1.35, carro: 1.05, consola: 1.6, uta: 2.2, pass: 1.75, estante: 2.1, estanteP: 2.2, bidon: 1.2 }[maq] || 1.8, color: '#c5cbcf' } }))],
    armar(p) { if (p.maq) return maquina(p); if (p.estilo === 'garita') return garita(p); const g = new THREE.Group(), w = p.ancho / 2, d = p.fondo / 2, H = 3.1 * p.pisos; caja(g, -w, 0, -d, w, H, d, mat(oscuro() ? mix(p.color, '#000', 0.35) : p.color, { roughness: 0.6 }));
      if (p.ventanas) { const vm = mat(oscuro() ? '#3a3f45' : '#2c3e4f', { roughness: 0.25, metalness: 0.35, emissive: oscuro() ? '#ffdcaa' : '#000000', emissiveIntensity: oscuro() ? 0.55 : 0 });   // de noche, luz cálida de adentro (antes encandilaba)
        for (let f = 0; f < p.pisos; f++) { const y = f * 3.1 + 1.0; caja(g, -w + 0.6, y, d, w - 0.6, y + 1.3, d + 0.04, vm, false); caja(g, -w + 0.6, y, -d - 0.04, w - 0.6, y + 1.3, -d, vm, false); } }
      caja(g, -w - 0.15, H, -d - 0.15, w + 0.15, H + 0.3, d + 0.15, mat(oscuro() ? '#555b61' : '#c9ced2')); return g; } },
  // edificio de oficinas que se camina por dentro: planta baja y altas, escalera, puerta, ventanales y franjas.
  // Cada nivel va aparte (userData.nivel) para esconder lo de arriba cuando uno camina adentro; las paredes chocan una por una;
  // los pisos y la escalera se pisan (userData.suelos, en metros del edificio). Por dentro queda vacío: las habitaciones se arman después.
  edificio: { n: 'Edificio de oficinas (por dentro)', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { ancho: 36, fondo: 30, pisos: 2, altoPiso: 3.6, color: '#2D3033', franjas: '#F2F3F4', ventanas: true, corte: false },
    campos: [F.nombre, F.ancho('Largo (m)', 6, 200), F.fondo('Fondo (m)', 6, 120), { k: 'pisos', n: 'Pisos', t: 'num', min: 1, max: 6, paso: 1 }, { k: 'altoPiso', n: 'Alto de cada piso (m)', t: 'num', min: 2.6, max: 6, paso: 0.1 }, F.color('Color de la fachada'), { k: 'franjas', n: 'Color de las franjas', t: 'color' }, { k: 'ventanas', n: 'Ventanales', t: 'bool' }, { k: 'corte', n: 'Ver por dentro (sin techo ni pisos de arriba)', t: 'bool' }, F.r],
    armar(p, ctx) { const g = new THREE.Group(); g.userData.sinAplanar = true; const w = p.ancho / 2, d = p.fondo / 2, hp = p.altoPiso, N = Math.max(1, Math.round(p.pisos)), t = 0.25, os = oscuro();
      const mFach = mat(os ? mix(p.color, '#000', 0.2) : p.color, { roughness: 0.7 }), mFr = mat(os ? mix(p.franjas, '#000', 0.35) : p.franjas, { roughness: 0.6 }), mIn = mat(os ? '#8d939a' : '#eceeef', { roughness: 0.9 });
      const mVid = mat(os ? '#9fd3f0' : '#3b5566', { roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.55, emissive: os ? '#bfe6ff' : '#000000', emissiveIntensity: os ? 0.5 : 0 });
      const mPiso = mat(os ? '#9aa0a6' : '#d9dcde', { roughness: 0.55 }), mLosa = mat(os ? '#6b7177' : '#bfc4c8', { roughness: 0.8 }), mEsc = mat(os ? '#7d848a' : '#c6cacd', { roughness: 0.7 }), mBar = mat('#454b51', { roughness: 0.4, metalness: 0.5 });
      const nv = (k, m) => { m.userData.nivel = k; return m; }, sc = m => { m.userData.noChoca = true; return m; };
      if (p.plano && p.plano.muros) return armarPlano(g, p, { mFach, mFr, mIn, mVid, mPiso, mLosa, mEsc, mBar }, nv, sc, ctx);
      // escalera: va contra la pared de atrás; las de pisos pares suben hacia la izquierda y las impares hacia la derecha (en zigzag), con descanso de 1,5 m
      const nEsc = Math.ceil(hp / 0.18), hue = 0.28, run = nEsc * hue, an = 1.3, xs1 = w - t - 1.5, xs0 = xs1 - run, suelos = [];
      const lane = k => { const z0 = -d + t + (k % 2) * (an + 0.1); return [z0, z0 + an]; };
      suelos.push({ x0: -w + t, z0: -d + t, x1: w - t, z1: d - t, y: 0 });
      nv(0, caja(g, -w + t, 0, -d + t, w - t, 0.07, d - t, mat('#' + mPiso.color.getHexString(), { roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
      for (let k = 0; k < N; k++) { const yb = k * hp, ar = k > 0;
        // losa del piso k (con el hueco de la escalera que llega desde abajo) y su borde visto desde afuera
        if (ar) { const [hz0, hz1] = lane(k - 1), Lm = mLosa; nv(k, caja(g, -w + t, yb - 0.3, -d + t, xs0, yb + 0.03, d - t, Lm)); nv(k, caja(g, xs1, yb - 0.3, -d + t, w - t, yb + 0.03, d - t, Lm));
          nv(k, caja(g, xs0, yb - 0.3, hz1, xs1, yb + 0.03, d - t, Lm)); if (hz0 > -d + t + 0.01) nv(k, caja(g, xs0, yb - 0.3, -d + t, xs1, yb + 0.03, hz0, Lm));
          suelos.push({ x0: -w + t, z0: -d + t, x1: w - t, z1: d - t, y: yb, hueco: [xs0, hz0, xs1, hz1] });
          // baranda alrededor del hueco (del lado de la sala y en la punta de abajo de la escalera)
          nv(k, caja(g, xs0, yb, hz1, xs1, yb + 1.0, hz1 + 0.05, mBar, false)); const xe = (k - 1) % 2 ? xs0 - 0.05 : xs1; nv(k, caja(g, xe, yb, hz0, xe + 0.05, yb + 1.0, hz1, mBar, false)); }
        // paredes: zócalo de fachada, ventanal y franja clara a la altura de la losa. Al frente de la planta baja va la puerta (2 m)
        const pared = (x0, z0, x1, z1, eje, conPuerta) => { const tramos = conPuerta ? [[eje === 'x' ? x0 : z0, -1], [1, eje === 'x' ? x1 : z1]] : [[eje === 'x' ? x0 : z0, eje === 'x' ? x1 : z1]];
          const box = (a, b, y0, y1, m, s2 = true) => nv(k, eje === 'x' ? caja(g, a, y0, z0, b, y1, z1, m, s2) : caja(g, x0, y0, a, x1, y1, b, m, s2));
          for (const [a, b] of tramos) { if (b - a < 0.05) continue; if (p.ventanas) { box(a, b, yb, yb + 0.9, mFach); box(a, b, yb + 0.9, yb + hp - 0.55, mVid, false); for (let q = a + 1.5; q < b - 0.2; q += 1.5) sc(box(q - 0.05, q + 0.05, yb + 0.9, yb + hp - 0.55, mFach)); } else box(a, b, yb, yb + hp - 0.55, mFach);
            box(a, b, yb + hp - 0.55, yb + hp, mFr); }
          if (conPuerta) { box(-1, 1, yb + 2.3, yb + hp - 0.55, mFach); sc(box(-1.08, -1, yb, yb + 2.3, mBar)); sc(box(1, 1.08, yb, yb + 2.3, mBar)); } };
        pared(-w, d - t, w, d, 'x', k === 0); pared(-w, -d, w, -d + t, 'x', false); pared(-w, -d + t, -w + t, d - t, 'z', false); pared(w - t, -d + t, w, d - t, 'z', false);
        // cara de adentro de las paredes (clara) para que las salas no queden oscuras
        sc(nv(k, caja(g, -w + t, yb + 0.03, -d + t, -w + t + 0.02, yb + 0.9, d - t, mIn, false))); sc(nv(k, caja(g, w - t - 0.02, yb + 0.03, -d + t, w - t, yb + 0.9, d - t, mIn, false)));
        // escalera al piso de arriba (escalones macizos: se pisan, no chocan)
        if (k < N - 1) { const [z0, z1] = lane(k), sube = k % 2 ? 1 : -1, xa = sube < 0 ? xs1 : xs0, it = [];
          for (let i = 0; i < nEsc; i++) { const xc = xa + sube * (i + 0.5) * hue, ytop = (i + 1) * hp / nEsc; it.push([xc, yb + ytop / 2, (z0 + z1) / 2, 0, hue, ytop, an]); }
          const L = lote(g, CAJA, mEsc, it); if (L) { L.userData.noChoca = true; L.userData.nivel = k; }
          suelos.push({ rampa: true, x0: xs0, x1: xs1, z0, z1, xa, xb: xa + sube * run, y0: yb, y1: yb + hp });
          // costado de la escalera del lado de la sala (deja entrar por abajo) y tope en la punta alta, a nivel del piso
          const pie = 1.0; nv(k, sube < 0 ? caja(g, xs0, yb, z1, xs1 - pie, yb + 1.0, z1 + 0.05, mBar, false) : caja(g, xs0 + pie, yb, z1, xs1, yb + 1.0, z1 + 0.05, mBar, false));
          const xt = sube < 0 ? xs0 - 0.05 : xs1; nv(k, caja(g, xt, yb, z0, xt + 0.05, yb + 2.0, z1, mEsc, false)); } }
      // techo con pretil y equipos de aire
      const H = N * hp; nv(N, caja(g, -w, H - 0.3, -d, w, H + 0.05, d, mLosa)); for (const [a, b, c, e] of [[-w, -d, w, -d + 0.2], [-w, d - 0.2, w, d], [-w, -d, -w + 0.2, d], [w - 0.2, -d, w, d]]) nv(N, caja(g, a, H, b, c, H + 0.8, e, mFr));
      nv(N, caja(g, -w * 0.4, H, -d * 0.3, -w * 0.4 + 3, H + 1.4, -d * 0.3 + 2, mat('#c9ced2', { roughness: 0.5 }))); nv(N, caja(g, w * 0.3, H, -d * 0.2, w * 0.3 + 3, H + 1.4, -d * 0.2 + 2, mat('#c9ced2', { roughness: 0.5 })));
      if (p.corte) g.traverse(m => { if (m.isMesh && m.userData.nivel > 0) m.visible = false; });
      g.userData.suelos = suelos; g.userData.altoPiso = hp; g.userData.pisos = N; return g; } },
  // pared suelta (uno o más tramos seguidos) y recinto (habitación: piso con sus paredes alrededor). Cada pared se edita por separado:
  // tipo, color y aberturas (puertas, ventanas, pasos, portones). Lo que no se atraviesa va en userData.segs (tramos macizos), no en cajas.
  pared: { n: 'Pared', g: 'Construcción', forma: 'linea', capa: 'base', herramienta: 'pared', def: { alto: 2.6, grosor: 0.15, tipo: 'maciza', color: '#eceeef' },
    campos: [F.nombre, F.alto('Alto (m)', 0.3, 12), { k: 'grosor', n: 'Grosor (m)', t: 'num', min: 0.05, max: 0.6, paso: 0.05 }, { k: 'tipo', n: 'Tipo de pared', t: 'sel', ops: PAREDES.filter(q => q[0] !== 'sin') }, F.color('Color'), { k: 'revoque', n: 'Color de la cara de adentro (vacío: igual)', t: 'color' }, { k: 'interior', n: 'Cuál es la cara de adentro', t: 'sel', ops: [['', 'Un lado'], ['-1', 'El otro lado']] }, { k: 'aluminio', n: 'Color del aluminio (marcos, puertas y ventanas)', t: 'sel', ops: [['', 'Negro'], ['#c9ccce', 'Natural (anodizado)'], ['#f2f3f2', 'Blanco'], ['#6f5a45', 'Bronce'], ['#7d8186', 'Gris'], ['#a8794e', 'Símil madera']] }, { k: 'hojas', n: 'Hojas de las puertas', t: 'sel', ops: [['', 'Madera'], ['aluminio', 'Aluminio y vidrio'], ['ciega', 'Aluminio ciega']] }, { k: 'y', n: 'Altura sobre el piso (m)', t: 'num', min: 0, max: 40, paso: 0.05 }, { k: 'losa', n: 'Losa arriba con luz (fachada)', t: 'bool' }],
    armar(p, ctx) { const g = new THREE.Group(), segs = [], P = p.pts, alto = altoVista(p.alto, ctx, p);
      const pu = puntasPared(p, ctx), sig = i => grosorDe(((p.lados || {})[i] || {}).tipo || p.tipo, p.grosor) / 2;
      for (let i = 0; i < P.length - 1; i++) { const L = (p.lados || {})[i] || {}; tramoPared(g, P[i], P[i + 1], { curva: L.curva, caras: L.caras, capa0: capaDe(p, i), y: p.y || 0, alto, real: p.alto, grosor: p.grosor, tipo: L.tipo || p.tipo, color: L.color || p.color, aluminio: p.aluminio, hojas: p.hojas, dentro: p.interior === '-1' ? -1 : 1, revoque: p.revoque, e0: i > 0 || pu[0] < 0, t0: i === 0 && pu[0] > 0 ? pu[0] : 0, e1: i === P.length - 2 && pu[1] < 0, t1: i < P.length - 2 ? sig(i + 1) : pu[1] > 0 ? pu[1] : 0, abierta: ctx && ctx.abierta ? h => ctx.abierta(p, h) : null }, (p.huecos || []).filter(h => h.s === i), segs); }
      if (p.losa && alto >= p.alto - 0.01) losaPared(g, P, (p.y || 0) + p.alto, p.losa === true ? 0.7 : +p.losa);
      g.userData.segs = segs; return g; } },
  recinto: { n: 'Recinto (habitación)', g: 'Construcción', forma: 'area', capa: 'base', herramienta: 'recinto', etiqueta: p => p.nombre, def: { alto: 2.6, grosor: 0.15, tipo: 'maciza', color: '#eceeef', piso: 'ceramica' },
    campos: [F.nombre, F.alto('Alto de las paredes (m)', 0.3, 12), { k: 'grosor', n: 'Grosor (m)', t: 'num', min: 0.05, max: 0.6, paso: 0.05 }, { k: 'tipo', n: 'Paredes', t: 'sel', ops: PAREDES }, F.color('Color de las paredes'), { k: 'aluminio', n: 'Color del aluminio (marcos, puertas y ventanas)', t: 'sel', ops: [['', 'Negro'], ['#c9ccce', 'Natural (anodizado)'], ['#f2f3f2', 'Blanco'], ['#6f5a45', 'Bronce'], ['#7d8186', 'Gris'], ['#a8794e', 'Símil madera']] }, { k: 'hojas', n: 'Hojas de las puertas', t: 'sel', ops: [['', 'Madera'], ['aluminio', 'Aluminio y vidrio'], ['ciega', 'Aluminio ciega']] }, { k: 'piso', n: 'Piso', t: 'sel', get ops() { return [...PISOS, ...MATERIALES.filter(a => a.usos.includes('piso')).map(a => ['ob:' + a.id, a.nombre])]; } }, { k: 'colorPiso', n: 'Color del piso', t: 'color' }, { k: 'plat', n: 'Plataforma o cimiento (m)', t: 'num', min: 0, max: 6, paso: 0.05 }, { k: 'techo', n: 'Techo', t: 'sel', ops: [['', 'Sin techo (abierto arriba)'], ['yeso', 'Cielorraso de yeso'], ...TE.FORMAS_TECHO] }, ...CAMPOS_TECHO, { k: 'claraboyas', n: 'Claraboyas repartidas', t: 'num', min: 0, max: 24, paso: 1, si: p => ['losa', 'chapa'].includes(p.techo) && !TE.esNuevo(p) }, { k: 'luz', n: 'Luz encendida de noche', t: 'bool' }, { k: 'tono', n: 'Tono de la luz', t: 'sel', ops: TONOS_NOM, si: p => !!p.luz }],
    armar(p, ctx) { const g = new THREE.Group(), segs = [], P = p.pts, n = P.length; if (n < 3) return g; if (+p.plat > 0) p = { ...p, y: (+p.y || 0) + +p.plat }; const y = p.y || 0, alto = altoVista(p.alto, ctx, p), dentro = areaSig(P) > 0 ? 1 : -1, PC = contorno(p);
      if (+p.plat > 0) plataforma(g, p, PC, y);
      if (p.piso !== 'sin') area(g, +p.plat > 0 && p.tipo !== 'sin' && !Object.values(p.lados || {}).some(l => l.tipo === 'sin') ? TE.agranda(PC, 0.02 - (+p.grosor || 0.15) / 2) : p.tipo === 'sin' && p.techo ? inflar(PC, (+p.grosor || 0.15) / 2) : PC, y + 0.045, pisoDe(p), nivelDe(p) > 0 ? huecosEscalera(p, ctx) : null);
      if (nivelDe(p) > 0 && p.piso !== 'sin') { const sh = new THREE.Shape(inflar(PC, (+p.grosor || 0.15) / 2).map(q => new THREE.Vector2(q[0], -q[1]))), hs = huecosEscalera(p, ctx), dep = Math.max(0.25, ALTO_PLANTA - 2.55);
        for (const h of hs) sh.holes.push(new THREE.Path(h.map(q => new THREE.Vector2(q[0], -q[1]))));
        let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (const [x, z] of P) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
        const hz = hs.length ? hs[0].reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9]) : null;
        g.userData.pisables = [{ x0: bx0, x1: bx1, z0: bz0, z1: bz1, y: y + 0.045, base: y + 0.04 - dep, ...(hz ? { hueco: hz } : {}) }];   // el piso de esta planta se camina (menos el hueco de la escalera)
        for (const h of hs) segs.push(...barandaHueco(g, h, y + 0.045));   // y la baranda del hueco no se atraviesa
        const lo = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false }).rotateX(-Math.PI / 2), mat(oscuro() ? mix(p.color || '#eceeef', '#000', 0.45) : (p.color || '#eceeef'), { roughness: 0.92 }));   /* del color de las paredes: de afuera el canto de la losa sigue la fachada */
        lo.position.y = y + 0.04 - dep; lo.castShadow = lo.receiveShadow = true; lo.userData.losa = true; g.add(lo); }   // la losa: piso de esta planta y techo de la de abajo
      if (p.luz && oscuro()) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }   // de noche, la luz del ambiente encendida (cálida, como la de las luminarias)
        // Un foco que apunta al piso, alto (5,2 m) y con el cono justo para la sala. Alto, para que alumbre parejo: más bajo, lo que está más cerca
        // (la tapa de un escritorio) recibía mucha más luz que el piso y quedaba quemado. Con cono, para que no se sume la luz de las salas vecinas
        // (las luces no hacen sombra: una lámpara sin cono atravesaba las paredes y en el medio de la oficina se juntaban cuatro o cinco).
        // En una sala alargada van dos o tres focos a lo largo. LUZ_H ** 1.6 pasa de «cuánta luz llega al piso» a la fuerza del foco.
        // Con techo (el propio, o la losa de la planta de arriba) el foco va justo debajo del cielorraso: si no, quedaba a 5,2 m, arriba del techo de 2,6 m,
        // y de noche alumbraba el techo desde afuera y no el ambiente. Bajo, cae más rápido con la distancia (lo cercano se quema): por eso ahí la luz se
        // apaga más despacio (como la de un plafón que rebota en el cielorraso) y abre más el cono.
        const cielo = cielorraso(p, ctx), bajo = cielo != null && cielo - 0.12 < 5.2, LUZ_H = bajo ? Math.max(1.6, cielo - 0.12) : 5.2, dec = bajo ? 1 : 1.6;
        const w = x1 - x0, d = z1 - z0, lg = Math.max(w, d), ch = Math.max(0.5, Math.min(w, d)), n = Math.max(1, Math.min(3, Math.round(lg / ch / 1.6))), radio = 0.5 * Math.max(ch, lg / n) * 1.45, f = +p.luz > 0 && p.luz !== true ? +p.luz : 1;
        // (16/12) los focos van donde están las luminarias del recinto (paneles de techo y colgantes), del tono del lugar (cálido en una casa, neutro en una
        // oficina, blanco en una sala técnica); con «Calidad alta» los más cercanos a la vista hacen sombra suave (maqueta.js, sombrasInteriores)
        const lum = lumsDe(p, ctx, P), col = TONOS_LUZ[tonoDe(p)], grupos = Array.from({ length: n }, () => []); for (const q of lum) { const u = w >= d ? (q.x - x0) / Math.max(0.01, w) : (q.z - z0) / Math.max(0.01, d); grupos[Math.min(n - 1, Math.max(0, Math.floor(u * n)))].push(q); }
        for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, G = grupos[i], cx = G.length ? G.reduce((a, q) => a + q.x, 0) / G.length : w >= d ? x0 + w * u : (x0 + x1) / 2, cz = G.length ? G.reduce((a, q) => a + q.z, 0) / G.length : w >= d ? (z0 + z1) / 2 : z0 + d * u, l = new THREE.SpotLight(col, LUZ_PISO * LUZ_H ** dec * f * (bajo ? 1.15 : 1), bajo ? Math.max(LUZ_H * 4, radio * 2.2) : LUZ_H * 2.4, bajo ? 1.45 : Math.min(1.2, Math.atan(radio / LUZ_H)), bajo ? 0.5 : 0.45, dec);
          l.position.set(cx, y + LUZ_H, cz); l.target.position.set(cx, y, cz); l.userData.luzAmbiente = true; (g.userData.luces = g.userData.luces || []).push(l); l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.03; l.shadow.radius = 5; l.shadow.camera.near = 0.2; g.add(l, l.target); }
        // a dos aguas o a una agua el foco queda a la altura de las paredes y el triángulo de arriba quedaba negro: una luz tenue en el medio del triángulo
        // lo alumbra (cae hasta el borde de la sala y no pasa de ahí; el techo de afuera no se ilumina porque mira para el otro lado)
        if (TE.INCLINADO.has(p.techo) && bajo) { const tg = Math.tan(TE.pendDe(p) * Math.PI / 180), sube = 0.5 * ch * tg * (p.techo === 'una' ? 1 : 0.5), q = new THREE.PointLight(col, 1.3 * f * (1 + sube), Math.max(2.5, 0.62 * Math.hypot(w, d)), 1.2);
          q.position.set((x0 + x1) / 2, y + LUZ_H + 0.12 + sube, (z0 + z1) / 2); q.userData.luzAmbiente = 'triangulo'; g.add(q); } }
      else if (p.tipo === 'sin' && !p.techo && !(+p.plat > 0)) area(g, P, y + 0.05, matZona());   // zona: sin paredes ni piso, nombra un sector (por ejemplo, sobre el plano del lugar)
      if (!oscuro() && (!ctx || !ctx.liviana || !ctx.liviana())) luzDeDia(g, p, ctx, P, y);   // (16/12) de día, adentro de una sala con techo entra la luz de las ventanas y las claraboyas
      for (let i = 0; i < n; i++) { const L = (p.lados || {})[i] || {}; tramoPared(g, P[i], P[(i + 1) % n], { curva: L.curva, caras: L.caras, capa0: capaDe(p, i), y, alto, real: p.alto, grosor: p.grosor, tipo: L.tipo || p.tipo, color: L.color || p.color, aluminio: p.aluminio, hojas: p.hojas, dentro, e0: true, t1: curvaDe(p, i) || curvaDe(p, (i + 1) % n) ? 0 : grosorDe(((p.lados || {})[(i + 1) % n] || {}).tipo || p.tipo, p.grosor) / 2, abierta: ctx && ctx.abierta ? h => ctx.abierta(p, h) : null }, (p.huecos || []).filter(h => h.s === i), segs); }
      // contenedor oficina: techo de chapa, esquineros y bastidor de abajo; el techo se saca cuando las paredes se ven cortadas o con la capa de techos apagada
      if (p.estilo === 'contenedor') { const H = y + (+p.alto || 2.59), oc = oscuro(), fr = mat(oc ? '#30363c' : mix(p.color || '#e6eaed', '#000', 0.3), { roughness: 0.5, metalness: 0.45 });
        for (const [x, z] of P) caja(g, x - 0.09, y, z - 0.09, x + 0.09, H + 0.07, z + 0.09, fr);
        if (alto >= p.alto - 0.01) { const t = area(g, P, H + 0.06, mat(oc ? mix(p.color || '#e6eaed', '#000', 0.6) : mix(p.color || '#e6eaed', '#000', 0.08), { roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide })); if (t) t.userData.techo = true; }
        area(g, P, y + 0.012, mat(oc ? '#1b1f23' : '#5b6167', { roughness: 0.9 })); }
      if (TE.esNuevo(p)) { if (alto >= p.alto - 0.01) techar(g, p, PC, (p.y || 0) + (+p.alto || 2.6), ctx); }
      else if (['dos', 'dosch', 'una'].includes(p.techo) && alto >= p.alto - 0.01) techoAguas(g, p, P);
      else if (p.techo && alto >= p.alto - 0.01) { const H = (p.y || 0) + (+p.alto || 2.6), sh = new THREE.Shape(inflar(P, (+p.grosor || 0.15) / 2 + (p.techo === 'chapa' ? 0.15 : 0)).map(q => new THREE.Vector2(q[0], -q[1]))), ch = p.techo === 'chapa', ye = p.techo === 'yeso', e = ye ? 0.04 : ch ? 0.06 : 0.2;
        const cl = claraboyas(P, +p.claraboyas || 0); for (const c of cl) sh.holes.push(new THREE.Path(c.pts.map(q => new THREE.Vector2(q[0], -q[1]))));   // el techo queda abierto donde va cada claraboya
        const t = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: e, bevelEnabled: false }).rotateX(-Math.PI / 2), mat(ye ? (oscuro() ? '#8d8f90' : '#f6f4ef') : ch ? (oscuro() ? '#5b636b' : '#b9c0c6') : '#c3c5c7', { roughness: ch ? 0.45 : 0.92, metalness: ch ? 0.5 : 0 }));
        t.position.y = H - 0.01; t.castShadow = t.receiveShadow = true; t.userData.techo = true; g.add(t); if (cl.length) ponerClaraboyas(g, cl, H - 0.01 + e, !!p.luz); }   // techo del recinto: se saca con la capa «Techos» o al pelar la maqueta
      g.userData.segs = segs; return g; } },
  // techo suelto: el de las paredes cerradas que no son un recinto (o cualquier contorno). Mismos datos y mismo dibujo que el de un recinto
  techo: { n: 'Techo', g: 'Construcción', forma: 'area', capa: 'base', sinOferta: true, etiqueta: () => '', def: { techo: 'dosch', alto: 2.6, grosor: 0.15, color: '#eceeef', alero: 0.3 },
    campos: [F.nombre, { k: 'techo', n: 'Forma', t: 'sel', ops: TE.FORMAS_TECHO }, F.alto('Altura de las paredes (m)', 0.5, 30, 0.05), ...CAMPOS_TECHO, F.color('Color de los triángulos de pared')],
    armar(p, ctx) { const g = new THREE.Group(); techar(g, p, p.pts, (+p.y || 0) + +p.alto, ctx); return g; } },
  // claraboya: se apoya en el techo que tiene debajo (toma su altura y su pendiente) y le abre el hueco
  claraboya: { n: 'Claraboya (se apoya en un techo)', g: 'Puertas y ventanas', forma: 'punto', capa: 'base', etiqueta: () => '', def: { ancho: 1.2, fondo: 1.2, marco: '#c9ccce', tipo: 'plana' },
    campos: [F.ancho('Ancho (m)', 0.4, 12), F.fondo('Largo (m)', 0.4, 30), { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['plana', 'De vidrio'], ['domo', 'Domo de acrílico'], ['chapa', 'Chapa translúcida']] }, { k: 'marco', n: 'Color del marco', t: 'color' }, F.r],
    armar(p, ctx) { const g = new THREE.Group(), T = techoEn(p, ctx), e = T ? T.e : 0.02, k = new THREE.Group(), w = p.ancho / 2, d = p.fondo / 2, os = oscuro(), luz = os && T && T.p.luz; g.add(k);
      if (T) { k.position.y = T.y + e; const n = new THREE.Vector3(-T.pl[0], 1, -T.pl[1]).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -(p.r || 0)); k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); } else { k.position.y = +p.y || 0; if (p.inc) k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(p.inc[0], 1, p.inc[1]).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -(p.r || 0))); }
      const m = mat(os ? mix(p.marco, '#000', 0.4) : p.marco, { roughness: 0.4, metalness: 0.5 }), v = mat(os ? (luz ? '#ffd9a0' : '#3a5563') : p.tipo === 'plana' ? '#cfe3ec' : '#eef3f4', { roughness: p.tipo === 'plana' ? 0.08 : 0.35, metalness: 0.1, transparent: true, opacity: p.tipo === 'plana' ? 0.5 : 0.72, side: THREE.DoubleSide, ...(luz ? { emissive: '#ffc27a', emissiveIntensity: 0.8 } : {}) });
      if (p.tipo === 'chapa') { const q = new THREE.BufferGeometry(), V = [], n = Math.max(4, Math.round(p.ancho / 0.1)); for (let i = 0; i < n; i++) { const x0 = -w + p.ancho * i / n, x1 = -w + p.ancho * (i + 1) / n, y0 = i % 2 ? 0.05 : 0.015, y1 = i % 2 ? 0.015 : 0.05; V.push(x0, y0, -d, x0, y0, d, x1, y1, d, x0, y0, -d, x1, y1, d, x1, y1, -d); } q.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); q.computeVertexNormals(); k.add(new THREE.Mesh(q, v)); }
      else { const a = 0.05, h = 0.14; caja(k, -w - a, -0.02, -d - a, w + a, h, -d, m); caja(k, -w - a, -0.02, d, w + a, h, d + a, m); caja(k, -w - a, -0.02, -d, -w, h, d, m); caja(k, w, -0.02, -d, w + a, h, d, m); const nv = Math.round(p.fondo / 1.3); for (let i = 1; i < nv; i++) caja(k, -w, h - 0.05, -d + p.fondo * i / nv - 0.02, w, h, -d + p.fondo * i / nv + 0.02, m);
        if (p.tipo === 'domo') { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), v); s.scale.set(w, Math.min(0.45, Math.min(w, d) * 0.4), d); s.position.y = h - 0.01; k.add(s); } else caja(k, -w, h - 0.035, -d, w, h - 0.015, d, v, false); }
      k.traverse(o => { o.userData.techo = true; o.userData.noChoca = true; }); return g; } },
  tanque: { n: 'Tanque o silo', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { radio: 6, alto: 10, color: '#d9dde0' },
    campos: [F.nombre, { k: 'radio', n: 'Radio (m)', t: 'num', min: 0.5, max: 60, paso: 0.5 }, F.alto('Alto (m)', 1, 60, 0.5), F.color('Color'), F.r],
    armar(p) { const g = new THREE.Group(), m = mat(oscuro() ? mix(p.color, '#000', 0.4) : p.color, { roughness: 0.5, metalness: 0.35 }), cono = Math.max(0.4, p.radio * 0.22); malla(g, CIL24, m, 0, p.alto / 2, 0, p.radio * 2, p.alto, p.radio * 2);
      const t = new THREE.Mesh(new THREE.ConeGeometry(p.radio * 1.02, cono, 24), m); t.position.y = p.alto + cono / 2; g.add(sombra(t)); for (const y of [p.alto * 0.33, p.alto * 0.66]) malla(g, CIL24, mat('#9aa3ab', { roughness: 0.5, metalness: 0.5 }), 0, y, 0, p.radio * 2.03, 0.12, p.radio * 2.03, false); return g; } },
  // estacionamiento con autos: playa de asfalto con los lugares pintados y autos estacionados (todos en un solo dibujo). Cada lugar mide 2,6 × 5,2 m.
  estacionamiento: { n: 'Estacionamiento con autos', g: 'Personas y vehículos', forma: 'punto', capa: 'logistica', etiqueta: p => p.nombre, def: { columnas: 8, filas: 1, ocupacion: 70, lugar: 2.6, cargadores: false, para: 'autos', angulo: 0, sinPiso: false },
    campos: [F.nombre, { k: 'columnas', n: 'Lugares por fila', t: 'num', min: 1, max: 80, paso: 1 }, { k: 'filas', n: 'Filas', t: 'num', min: 1, max: 12, paso: 1 }, { k: 'ocupacion', n: 'Ocupación (%)', t: 'num', min: 0, max: 100, paso: 5 }, { k: 'lugar', n: 'Ancho de cada lugar (m)', t: 'num', min: 2.2, max: 6, paso: 0.1 }, { k: 'cargadores', n: 'Cargadores para eléctricos', t: 'bool' }, { k: 'para', n: 'Para', t: 'sel', ops: [['autos', 'Autos'], ['camiones', 'Camiones y remolques']] }, { k: 'angulo', n: 'Ángulo de los lugares (grados, camiones)', t: 'num', min: -60, max: 60, paso: 5 }, { k: 'sinPiso', n: 'Sin piso propio (solo las líneas)', t: 'bool' }, F.r],
    armar(p, ctx) { const g = new THREE.Group(), os = oscuro(), C = Math.max(1, p.columnas | 0), R = Math.max(1, p.filas | 0), LU = +p.lugar || 2.6, w = C * LU / 2, d = R * 5.2 / 2, po = { polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -6 }; if (p.para === 'camiones') return estCamiones(p, g, os, C, R, po);
      const piso = new THREE.Mesh(new THREE.PlaneGeometry(C * LU + 1, R * 5.2 + 1).rotateX(-Math.PI / 2), calmo(matTex(texSuelo('asfalto'), os ? '#55595c' : '#ffffff', [(C * LU + 1) / METROS.asfalto, (R * 5.2 + 1) / METROS.asfalto], { roughness: 0.94, ...po }), 0.38)); piso.position.y = 0.045; piso.receiveShadow = true; piso.userData.noChoca = true; if (!p.sinPiso) g.add(piso);
      const lin = []; for (let r = 0; r < R; r++) for (let c = 0; c <= C; c++) lin.push([-w + c * LU, 0.052, -d + r * 5.2 + 2.6, 0, 0.1, 0.012, 4.9]); const ll = lote(g, CAJA, mat(os ? '#9fb2c2' : '#f2f4f5', { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -8 }), lin, false); if (ll) ll.userData.noChoca = true;
      if (p.cargadores) { const ev = [], ln = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const x = -w + c * LU + LU / 2, z0 = -d + r * 5.2; ev.push([x + LU / 2 - 0.45, 0.55, z0 + 0.25, 0, 0.22, 1.1, 0.18, '#f4f4f2']); ln.push([x, 0.053, z0 + 5.05, 0, LU * 0.8, 0.012, 0.1]); }   // cargador al fondo de cada lugar y la línea verde al frente
        lote(g, CAJA, mat('#ffffff', { roughness: 0.4 }), ev); const lv = lote(g, CAJA, os ? neon('#2fbf5b') : mat('#2fbf5b', { roughness: 0.5, emissive: '#2fbf5b', emissiveIntensity: 0.15 }), ln, false); if (lv) lv.userData.noChoca = true; }
      // autos: carrocería, cabina vidriada y ruedas; el color y cuáles lugares están ocupados salen del nombre de la pieza (siempre igual)
      let sm = 7; for (const ch of String(p.id || 'e')) sm = (sm * 31 + ch.charCodeAt(0)) % 2147483647; const az = () => { sm = (sm * 16807 + 11) % 2147483647; return (sm & 0xffff) / 0xffff; };
      const COL = os ? ['#6f7a84', '#8b949c', '#3b4249', '#22262a', '#5a2f2c', '#27405f', '#77808a'] : ['#f1f3f4', '#c9ced3', '#8e969d', '#2b2f33', '#a8322b', '#2f5f9e', '#e9e4d6', '#5c6670', '#f1f3f4', '#b9bec4'], it = [], autos = [], vd = os ? '#1b2a36' : '#2b3a47', ru = '#17191c';
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { if (az() * 100 >= p.ocupacion) continue; const x = -w + c * LU + LU / 2 + (az() - 0.5) * 0.25, z = -d + r * 5.2 + 2.6 + (az() - 0.5) * 0.5, col = COL[Math.floor(az() * COL.length)], f = az() < 0.5 ? 1 : -1, alto = az() < 0.3; autos.push({ x, z, f, col, mod: MOD_AUTO[Math.floor(az() * MOD_AUTO.length)] });
        it.push([x, alto ? 0.66 : 0.58, z, 0, 1.78, alto ? 0.78 : 0.6, alto ? 4.5 : 4.25, col], [x, alto ? 1.32 : 1.1, z - f * 0.3, 0, 1.52, alto ? 0.56 : 0.46, alto ? 2.6 : 1.95, vd], [x, alto ? 1.62 : 1.345, z - f * 0.3, 0, 1.4, 0.05, alto ? 2.3 : 1.6, col]);
        for (const sx of [-0.82, 0.82]) for (const sz of [-1.35, 1.35]) it.push([x + sx, 0.32, z + sz, 0, 0.24, 0.64, 0.64, ru]); }
      const lc = lote(g, CAJA, mat('#ffffff', { roughness: 0.45, metalness: 0.35 }), it);
      // los autos de caja son el relleno mientras llegan los modelos del catálogo; si hay catálogo, se cambian por autos de verdad
      if (ctx && ctx.modelo && autos.length) Promise.all([...new Set(autos.map(a => a.mod))].map(id => autoGeo(ctx, id).then(G => [id, G]))).then(L => { if (L.some(q => !q[1] || !q[1].pintura)) return; if (lc) { g.remove(lc); lc.dispose(); }
        // los mismos materiales de los vehículos sueltos (vehiculos.js): pintura con barniz, vidrio que espeja; estacionados, con las luces apagadas
        if (!MAT_AUTO.r) { MAT_AUTO.r = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }); MAT_AUTO.b = VEH.reflejar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.85, envMapIntensity: 1.3 })); }
        for (const [id, G] of L) { const its = autos.filter(a => a.mod === id).map(a => [a.x, 0, a.z, a.f > 0 ? Math.PI / 2 : -Math.PI / 2, 1, 1, 1, a.col]), sin = its.map(q => q.slice(0, 7)); lote(g, G.pintura, VEH.pintura('#ffffff'), its, FINO); if (G.vidrio) lote(g, G.vidrio, VEH.vidrio(), sin, false); if (G.brillo) lote(g, G.brillo, MAT_AUTO.b, sin, false); if (G.resto) lote(g, G.resto, MAT_AUTO.r, sin, FINO); }
        { const so = lote(g, VEH.geoSombra(4.6, 1.85), VEH.matSombra(), autos.map(a => [a.x, 0.012, a.z, a.f > 0 ? Math.PI / 2 : -Math.PI / 2]), false); if (so) { so.renderOrder = 1; so.raycast = () => {}; so.userData.noChoca = so.userData.noPica = true; } }   // la sombra de apoyo de todos, en un dibujo
        ctx.dirty && ctx.dirty(); }).catch(() => {});
      return g; } },

  // cinta transportadora, rampa y escalera de exterior (las tres suben hacia +x)
  cinta: { n: 'Cinta transportadora', g: 'Logística', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { largo: 40, alto: 8, ancho: 1.4 },
    campos: [F.nombre, { k: 'largo', n: 'Largo (m)', t: 'num', min: 4, max: 400, paso: 1 }, F.alto('Altura de la punta (m)', 1, 40, 0.5), F.ancho('Ancho (m)', 0.6, 4), F.r],
    armar(p) { const g = new THREE.Group(), L = p.largo, h = Math.max(1, p.alto), a = Math.atan2(h - 1, L), os = oscuro(), k = new THREE.Mesh(CAJA, mat(os ? '#3a444d' : '#59636C', { roughness: 0.6, metalness: 0.3 })); k.scale.set(Math.hypot(L, h - 1), 0.5, p.ancho); k.position.set(0, (1 + h) / 2, 0); k.rotation.z = a; g.add(sombra(k));
      const go = new THREE.Mesh(CAJA, mat('#1e2226', { roughness: 0.9 })); go.scale.set(Math.hypot(L, h - 1) - 0.4, 0.08, p.ancho - 0.3); go.position.set(0, (1 + h) / 2 + 0.27, 0); go.rotation.z = a; g.add(sombra(go, false));
      const po = mat(os ? '#83909A' : '#B6BFC7', { metalness: 0.4, roughness: 0.5 }); for (let x = -L / 2 + 2; x < L / 2; x += 10) { const yy = 1 + (h - 1) * (x + L / 2) / L - 0.25; for (const z of [-p.ancho / 2 + 0.2, p.ancho / 2 - 0.2]) caja(g, x - 0.14, 0, z - 0.12, x + 0.14, yy, z + 0.12, po); } return g; } },
  rampa: { n: 'Rampa', g: 'Construcción', forma: 'punto', capa: 'base', def: { ancho: 4.2, largo: 10, alto: 1.2 },
    campos: [F.nombre, F.ancho('Ancho (m)', 1, 30), { k: 'largo', n: 'Largo (m)', t: 'num', min: 1, max: 80, paso: 0.5 }, F.alto('Altura (m)', 0.2, 8, 0.1), F.r],
    armar(p) { const g = new THREE.Group(), L = p.largo / 2, sh = new THREE.Shape(); sh.moveTo(-L, 0); sh.lineTo(L, 0); sh.lineTo(L, p.alto); sh.closePath(); const geo = new THREE.ExtrudeGeometry(sh, { depth: p.ancho, bevelEnabled: false }); geo.translate(0, 0, -p.ancho / 2);
      const k = new THREE.Mesh(geo, mat(oscuro() ? '#4a5258' : '#c2c8cd', { roughness: 0.95 })); k.userData.noChoca = true; g.add(sombra(k)); const am = mat('#F2C230'); for (const z of [-p.ancho / 2, p.ancho / 2 - 0.12]) { const b = new THREE.Mesh(CAJA, am); b.scale.set(Math.hypot(p.largo, p.alto), 0.1, 0.12); b.position.set(0, p.alto / 2 + 0.06, z + 0.06); b.rotation.z = Math.atan2(p.alto, p.largo); b.userData.noChoca = true; g.add(sombra(b, false)); } g.userData.segs = [];
      g.userData.pisables = [{ rampa: true, x0: -L, x1: L, z0: -p.ancho / 2, z1: p.ancho / 2, xa: -L, xb: L, y0: 0, y1: p.alto }]; return g; } },
  escalera: { n: 'Escalera de exterior', g: 'Construcción', forma: 'punto', capa: 'base', def: { alto: 3.6, ancho: 1.1 },
    campos: [F.nombre, F.alto('Altura (m)', 0.5, 20, 0.1), F.ancho('Ancho (m)', 0.7, 4), F.r],
    armar(p) { const g = new THREE.Group(), h = p.alto, w = p.ancho / 2, run = h * 1.55, n = Math.max(2, Math.round(h / 0.18)), rs = h / n, tr = run / n, ac = mat(oscuro() ? '#7c868e' : '#A9B3BA', { metalness: 0.5, roughness: 0.5 }), na = mat('#E8641E', { roughness: 0.6 }), ang = Math.atan2(h, run), lar = Math.hypot(h, run);
      for (let i = 0; i < n; i++) { const x = -run / 2 + i * tr; caja(g, x, (i + 1) * rs - 0.04, -w + 0.04, x + tr + 0.02, (i + 1) * rs, w - 0.04, ac, false); }
      for (const z of [-w, w]) { const v = new THREE.Mesh(CAJA, ac); v.scale.set(lar, 0.22, 0.06); v.position.set(0, h / 2 - 0.05, z); v.rotation.z = ang; g.add(sombra(v)); const b = new THREE.Mesh(CAJA, na); b.scale.set(lar, 0.05, 0.05); b.position.set(0, h / 2 + 0.95, z); b.rotation.z = ang; g.add(sombra(b, false));
        for (let i = 0; i <= n; i += Math.max(1, Math.round(n / 5))) { const x = -run / 2 + i * tr, y = i * rs; caja(g, x - 0.025, y, z - 0.025, x + 0.025, y + 1.0, z + 0.025, na, false); } }
      caja(g, run / 2, h - 0.06, -w, run / 2 + 1.2, h, w, ac, false); caja(g, run / 2 + 0.9, 0, -w, run / 2 + 1.0, h - 0.06, -w + 0.1, ac); caja(g, run / 2 + 0.9, 0, w - 0.1, run / 2 + 1.0, h - 0.06, w, ac); g.traverse(m => { m.userData.noChoca = true; });
      // se sube por los escalones (como una rampa) hasta el descanso; por abajo se pasa donde da la altura (es de acero, abierta); las patas no se atraviesan
      g.userData.pisables = [{ rampa: true, x0: -run / 2, x1: run / 2, z0: -w - 0.04, z1: w + 0.04, xa: -run / 2, xb: run / 2, y0: 0, y1: h, abierta: 0.35 }, { x0: run / 2, x1: run / 2 + 1.2, z0: -w, z1: w, y: h, base: h - 0.06 }];
      g.userData.segs = [[run / 2 + 0.95, -w + 0.05, run / 2 + 0.95, -w + 0.05, 0.06, 0, h], [run / 2 + 0.95, w - 0.05, run / 2 + 0.95, w - 0.05, 0.06, 0, h]]; return g; } },

  alero: { n: 'Losa, alero o techado', g: 'Construcción', forma: 'punto', capa: 'base', def: { ancho: 12, fondo: 14, alto: 4.6, color: '#e9ecee', columnas: true },
    campos: [F.nombre, F.ancho('Ancho (m)', 2, 120), F.fondo('Largo (m)', 2, 120), F.alto('Alto libre (m)', 0, 40), { k: 'grosor', n: 'Grosor (m)', t: 'num', min: 0.05, max: 1.5, paso: 0.01, ph: () => 0.28 }, F.color('Color'), { k: 'columnas', n: 'Con columnas (sin columnas es una losa que apoya en las paredes)', t: 'bool' }, F.r],
    armar(p) { const g = new THREE.Group(), w = p.ancho / 2, d = p.fondo / 2; caja(g, -w, p.alto, -d, w, p.alto + (+p.grosor || 0.28), d, mat(p.color, { roughness: 0.5, metalness: 0.2 })); const c = mat('#8c949b', { metalness: 0.5, roughness: 0.4 });
      // columnas en el borde, cada 8 m como mucho (un alero largo no queda volando); se cuentan y se ven en la ficha
      if (p.columnas !== false) { const nx = Math.max(1, Math.ceil((2 * w - 0.6) / 8)), nz = Math.max(1, Math.ceil((2 * d - 0.6) / 8)), ya = new Set(), col = (x, z) => { const k = x.toFixed(1) + ',' + z.toFixed(1); if (ya.has(k)) return; ya.add(k); caja(g, x - 0.18, 0, z - 0.18, x + 0.18, p.alto, z + 0.18, c); };
        for (let i = 0; i <= nx; i++) { const x = -(w - 0.3) + (2 * w - 0.6) * i / nx; col(x, -(d - 0.3)); col(x, d - 0.3); } for (let j = 0; j <= nz; j++) { const z = -(d - 0.3) + (2 * d - 0.6) * j / nz; col(-(w - 0.3), z); col(w - 0.3, z); } g.userData.cuenta = ya.size; } return g; },
    variantes: [{ n: 'Techado con columnas', o: {} }, { n: 'Losa suelta (piso o techo)', o: { columnas: false, ancho: 6, fondo: 6, alto: 2.8 } }] },
  senal: { n: 'Señal de tránsito', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: () => '', def: { tipo: 'velocidad', valor: 15, alto: 2.2 },
    campos: [{ k: 'tipo', n: 'Señal', t: 'sel', ops: [['velocidad', 'Velocidad máxima'], ['pare', 'PARE'], ['ceda', 'Ceda el paso'], ['prohibido', 'Prohibido pasar'], ['noestacionar', 'Prohibido estacionar'], ['peaton', 'Peatones']] }, { k: 'valor', n: 'Velocidad (km/h)', t: 'num', min: 5, max: 120, paso: 5 }, F.alto('Alto del poste (m)', 1, 4), F.r],
    armar(p) { const g = new THREE.Group(), h = p.alto || 2.2, gris = mat(oscuro() ? '#5d646a' : '#9aa1a7', { metalness: 0.5, roughness: 0.45 }); lote(g, CIL, gris, [[0, h / 2, 0, 0, 0.07, h, 0.07]]);
      const m = new THREE.MeshStandardMaterial({ map: senalTex(p.tipo, p.valor), roughness: 0.5, transparent: true, alphaTest: 0.5 }), pl = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), m); pl.position.set(0, h + 0.3, 0.05); g.add(pl);
      const dorso = new THREE.Mesh(new THREE.CircleGeometry(0.37, 24), gris); dorso.position.set(0, h + 0.3, 0.035); dorso.rotation.y = Math.PI; g.add(dorso); return g; } },
  incendio: { n: 'Seguridad e instalaciones (pared)', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: () => '', def: { tipo: 'extintor' },
    campos: [F.nombre, { k: 'tipo', n: 'Qué es', t: 'sel', ops: [['extintor', 'Extintor con cartel'], ['extintorPie', 'Extintor en pie, con cartel arriba'], ['manguera', 'Gabinete de incendio (manguera)'], ['central', 'Central de alarma de incendio'], ['tablero', 'Armario de tableros eléctricos'], ['felpudo', 'Felpudo de entrada'], ['split', 'Aire acondicionado split (unidad de pared)'], ['manometro', 'Manómetro de presión (sala limpia)'], ['sirena', 'Sirena de incendio con cartel'], ['salida', 'Cartel de salida'], ['caneria', 'Cañerías de acero con válvula'], ['tableroCh', 'Tablero eléctrico chico'], ['tomas', 'Tomas industriales'], ['espejo', 'Espejo de baño'], ['secamanos', 'Secamanos'], ['toallero', 'Dispensador de toallas']] }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), rojo = mat(os ? '#7a1f1c' : '#C8302A', { roughness: 0.45 }), bl = mat(os ? '#8a9096' : '#f2f3f1', { roughness: 0.7 }), ne = mat('#24272b', { roughness: 0.5 }), t = p.tipo || 'extintor';
      if (t === 'extintorPie') { const b = new THREE.Mesh(CIL, rojo); b.scale.set(0.5, 0.02, 0.5); b.position.set(0, 0.01, 0); g.add(b); caja(g, -0.015, 0, -0.015, 0.015, 1.75, 0.015, rojo);   // base, caño
        const c = new THREE.Mesh(CIL, rojo); c.scale.set(0.17, 0.55, 0.17); c.position.set(0, 0.33, 0.1); g.add(c); caja(g, -0.04, 0.6, 0.06, 0.04, 0.7, 0.14, ne); caja(g, -0.16, 1.48, -0.01, 0.16, 1.76, 0.01, rojo); for (const z of [0.011, -0.014]) caja(g, -0.12, 1.52, z, 0.12, 1.72, z + 0.003, bl, false); }
      if (t === 'extintor') { const c = new THREE.Mesh(CIL, rojo); c.scale.set(0.17, 0.55, 0.17); c.position.set(0, 0.62, 0.12); g.add(c); caja(g, -0.04, 0.9, 0.08, 0.04, 1.0, 0.16, ne); caja(g, -0.18, 1.45, 0, 0.18, 1.75, 0.02, rojo); caja(g, -0.13, 1.5, 0.021, 0.13, 1.7, 0.024, bl, false); }
      if (t === 'manguera') { caja(g, -0.4, 0.7, 0, 0.4, 1.6, 0.22, rojo); caja(g, -0.33, 0.78, 0.221, 0.33, 1.52, 0.226, mat('#cfe3ea', { roughness: 0.1, transparent: true, opacity: 0.45 }), false); const r = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20), rojo); r.position.set(0, 1.15, 0.12); g.add(r); const ca = new THREE.Mesh(CIL, rojo); ca.scale.set(0.06, 2.6, 0.06); ca.position.set(0.5, 1.3, 0.06); g.add(ca); }
      if (t === 'manometro') { caja(g, -0.1, 1.42, 0, 0.1, 1.57, 0.045, bl); caja(g, -0.085, 1.435, 0.045, 0.085, 1.555, 0.049, mat(os ? '#6d7378' : '#9ba2a8', { roughness: 0.35 }), false); caja(g, -0.05, 1.47, 0.049, 0.07, 1.476, 0.052, mat('#c8302a'), false); caja(g, -0.045, 1.05, 0, 0.045, 1.14, 0.012, mat(os ? '#767b81' : '#b4b9be', { roughness: 0.4, metalness: 0.4 })); }   // y la toma de aire debajo
      if (t === 'sirena') { caja(g, -0.07, 2.46, 0, 0.07, 2.6, 0.07, rojo); caja(g, -0.11, 2.2, 0, 0.11, 2.42, 0.01, rojo); caja(g, -0.075, 2.25, 0.011, 0.075, 2.37, 0.013, bl, false); }
      if (t === 'central') { caja(g, -0.28, 1.3, 0, 0.28, 1.75, 0.1, ne); caja(g, -0.2, 1.6, 0.101, 0.2, 1.68, 0.104, mat('#9fd0a8', os ? { emissive: '#3cff7a', emissiveIntensity: 0.6 } : {}), false); for (let i = 0; i < 3; i++) caja(g, -0.2, 1.36 + i * 0.07, 0.101, 0.2, 1.4 + i * 0.07, 0.103, mat('#3a3f45'), false); }
      if (t === 'tablero') { caja(g, -0.7, 0, 0, 0.7, 2.6, 0.6, bl); caja(g, -0.005, 0.05, 0.6, 0.005, 1.95, 0.605, mat('#c9cccf'), false); caja(g, -0.7, 1.97, 0.6, 0.7, 1.99, 0.605, mat('#c9cccf'), false); for (const x of [-0.08, 0.05]) caja(g, x, 0.9, 0.6, x + 0.03, 1.15, 0.63, mat('#8d9399', { metalness: 0.6 }), false); }
      if (t === 'felpudo') caja(g, -0.75, 0, -0.45, 0.75, 0.02, 0.45, ne);
      if (t === 'split') { caja(g, -0.42, 2.12, 0, 0.42, 2.42, 0.2, bl); caja(g, -0.38, 2.14, 0.17, 0.38, 2.17, 0.205, mat(os ? '#3a3f45' : '#8d9399', { roughness: 0.5 }), false); caja(g, 0.2, 2.33, 0.2, 0.3, 2.37, 0.203, mat('#1f2327', { emissive: '#3cff7a', emissiveIntensity: os ? 0.6 : 0.15 }), false); }   // unidad interior de pared (840 × 290 × 200 mm)
      if (t === 'caneria') { const ac = mat(os ? '#7c8286' : '#ccd2d5', { roughness: 0.22, metalness: 0.8 }); for (const x of [-0.13, 0.13]) { cil(g, x, 1.5, 0.09, 0.038, 1.16, ac, CIL24); for (const y of [1.62, 2.4]) caja(g, x - 0.05, y, 0, x + 0.05, y + 0.025, 0.09, ac, false); caja(g, x - 0.05, 2.12, 0.128, x + 0.05, 2.3, 0.134, mat('#1d8a4c', { roughness: 0.6 }), false); caja(g, x - 0.012, 2.16, 0.134, x + 0.012, 2.26, 0.145, bl, false); }
        caja(g, -0.13, 1.47, 0.065, 0.13, 1.515, 0.115, ac); cil(g, 0, 1.28, 0.09, 0.018, 0.2, ac); caja(g, -0.03, 1.33, 0.06, 0.03, 1.39, 0.12, ne, false); caja(g, -0.09, 1.355, 0.12, 0.09, 1.37, 0.135, rojo, false); }
      if (t === 'tableroCh') { const ga = mat(os ? '#6f757a' : '#b9c0c4', { roughness: 0.4, metalness: 0.4 }); caja(g, -0.2, 1.3, 0, 0.2, 1.9, 0.2, ga); caja(g, -0.185, 1.315, 0.2, 0.185, 1.885, 0.206, ga, false); for (const [x, c] of [[-0.1, '#2f9a55'], [0, '#e0a81f'], [0.1, '#c8302a']]) caja(g, x - 0.015, 1.76, 0.206, x + 0.015, 1.79, 0.222, mat(c), false); caja(g, -0.05, 1.5, 0.206, 0.05, 1.6, 0.21, mat('#e6c229'), false); caja(g, -0.022, 1.527, 0.21, 0.022, 1.573, 0.24, rojo, false); }
      if (t === 'tomas') for (const [x, c] of [[-0.12, '#4a5156'], [0.08, '#e6e6e0']]) { const m = mat(c, { roughness: 0.6 }); caja(g, x - 0.075, 1.25, 0, x + 0.075, 1.45, 0.09, m); const k = new THREE.Mesh(CIL, m); k.scale.set(0.075, 0.1, 0.075); k.rotation.x = 1; k.position.set(x, 1.27, 0.11); g.add(k); }
      if (t === 'espejo') { caja(g, -0.24, 1.2, 0, 0.24, 1.8, 0.008, mat(os ? '#7a858b' : '#c9d3d6', { roughness: 0.04, metalness: 0.85 })); }
      if (t === 'secamanos') { const ac = mat(os ? '#7c8286' : '#b9bfc3', { roughness: 0.3, metalness: 0.5 }); caja(g, -0.15, 1.12, 0, 0.15, 1.42, 0.16, ac); caja(g, -0.13, 1.42, 0, 0.13, 1.45, 0.13, ac); caja(g, -0.06, 1.1, 0.06, 0.06, 1.12, 0.14, ne, false); }
      if (t === 'toallero') { caja(g, -0.13, 1.15, 0, 0.13, 1.5, 0.12, bl); caja(g, -0.1, 1.13, 0.03, 0.1, 1.15, 0.1, ne, false); }
      if (t === 'salida') { const m = new THREE.MeshStandardMaterial({ map: textoTex('SALIDA', os ? '#0c5a34' : '#0f7a45', '#ffffff', 384, 176), roughness: 0.5, ...(os ? { emissive: '#0f7a45', emissiveIntensity: 0.35 } : {}) }), k = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.165), m); caja(g, -0.19, 2.2, 0, 0.19, 2.385, 0.006, bl, false); k.position.set(0, 2.2925, 0.014); g.add(k); }
      return g; } },
  semaforo: { n: 'Semáforo', g: 'Construcción', forma: 'punto', capa: 'base', def: { alto: 2.6, poste: false, luz: 'verde' },
    campos: [F.nombre, { k: 'luz', n: 'Luz prendida', t: 'sel', ops: [['verde', 'Verde'], ['roja', 'Roja']] }, F.alto('Altura (m)', 1.5, 6, 0.05), { k: 'poste', n: 'Con poste propio', t: 'bool' }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), h = p.alto, on = c => os ? neon(c) : mat(c, { emissive: c, emissiveIntensity: 0.85 }), off = c => mat(c, { roughness: 0.5 });
      if (p.poste) caja(g, -0.05, 0, -0.05, 0.05, h - 0.4, 0.05, mat('#3a3f44', { metalness: 0.5, roughness: 0.5 })); caja(g, -0.16, h - 0.4, -0.12, 0.16, h + 0.36, 0.12, negro());
      caja(g, -0.1, h - 0.3, 0.12, 0.1, h - 0.06, 0.135, p.luz === 'verde' ? on('#3ddc84') : off('#123d24'), false); caja(g, -0.1, h + 0.02, 0.12, 0.1, h + 0.26, 0.135, p.luz === 'roja' ? on('#ff3b30') : off('#4a1512'), false); return g; } },
  columna: { n: 'Columna de luz', g: 'Construcción', forma: 'punto', capa: 'base', def: { alto: 25, focos: 3 },
    variantes: [{ n: 'Columna de luz', o: { tipo: 'columna', alto: 25, focos: 3 } }, { n: 'Torre de iluminación (corona de reflectores)', o: { tipo: 'torre', alto: 32, focos: 12 } }],
    campos: [F.nombre, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['columna', 'Columna con brazo'], ['torre', 'Torre alta con corona de reflectores']] }, F.alto('Alto (m)', 4, 45, 0.5), { k: 'focos', n: 'Focos', t: 'num', min: 1, max: 24, paso: 1 }, F.r],
    armar(p) { if (p.tipo === 'torre') return torreLuz(p); const g = new THREE.Group(), H = p.alto, gris = mat(oscuro() ? '#7b838a' : '#a4acb3', { metalness: 0.5, roughness: 0.45 }); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, H, 10), gris); k.position.y = H / 2; g.add(sombra(k));
      const n = p.focos | 0, w = Math.max(1.2, n * 0.75); caja(g, -w / 2, H, -0.12, w / 2, H + 0.25, 0.12, gris); const lm = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff1cc', emissiveIntensity: oscuro() ? 1.6 : 0.25 });
      for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; caja(g, x - 0.28, H - 0.3, 0.05, x + 0.28, H, 0.6, lm, false); if (oscuro()) brillo(g, x, H - 0.4, 0.4, 4.5, '#ffe2b0', 0.55); }
      if (oscuro()) pozo(g, 0, 6, H * 1.05, '#ffcf8a', 0.3); return g; } },
  // farol de calle o de estacionamiento: poste fino con el cabezal largo; de noche, luz cálida en el piso hacia donde mira (−z)
  farol: { n: 'Farol', g: 'Construcción', forma: 'punto', capa: 'base', def: { alto: 3.6 },
    campos: [F.nombre, F.alto('Alto (m)', 2, 12, 0.1), F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), H = p.alto, ac = mat('#2a2c31', { metalness: 0.6, roughness: 0.4 }); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, H, 10), ac); k.position.y = H / 2; g.add(sombra(k));
      caja(g, -0.45, H - 0.05, -0.08, 0.45, H + 0.03, 0.08, ac); caja(g, -0.42, H - 0.07, -0.06, 0.42, H - 0.05, 0.06, os ? neon('#ffe2b0') : mat('#f1f2f3', { roughness: 0.3 }), false);
      if (os) { brillo(g, 0, H - 0.15, 0, 1.6, '#ffe2b0', 0.8); pozo(g, 0, -1.6, 3.4, '#ffcf8a', 0.42); } return g; } },
  // luminaria colgante lineal (oficinas): cuelga de dos tensores; de noche, la tira de LED se enciende
  luminaria: { n: 'Luminaria colgante', g: 'Luces', forma: 'punto', capa: 'base', def: { largo: 1.6, y: 2.42 },
    campos: [F.nombre, { k: 'largo', n: 'Largo (m)', t: 'num', min: 0.4, max: 6, paso: 0.1 }, { k: 'y', n: 'Altura (m)', t: 'num', min: 1.8, max: 6, paso: 0.05 }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), L = p.largo, y = p.y; caja(g, -L / 2, y, -0.04, L / 2, y + 0.05, 0.04, mat('#c9ccd2', { metalness: 0.6, roughness: 0.35 }), false);
      caja(g, -L / 2 + 0.02, y - 0.006, -0.02, L / 2 - 0.02, y, 0.02, os ? neon('#ffd59a') : mat('#ffffff', { roughness: 0.3, emissive: '#ffd59a', emissiveIntensity: 0.15 }), false);
      for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) caja(g, x - 0.004, y + 0.05, -0.004, x + 0.004, y + 0.6, 0.004, mat('#2a2c31'), false);
      if (os) pozo(g, 0, 0, Math.max(1.6, L * 1.1), '#ffd9a8', 0.16); return g; } },
  postes: { n: 'Línea de postes (UTE)', g: 'Construcción', forma: 'linea', capa: 'base', def: { paso: 38, alto: 10 },
    campos: [F.nombre, { k: 'paso', n: 'Cada (m)', t: 'num', min: 10, max: 120, paso: 1 }, F.alto('Alto (m)', 5, 20, 0.5)],
    armar(p) { const g = new THREE.Group(), m = mat(oscuro() ? '#4a3c2e' : '#8a7258'), P = aLoLargo(p.pts, p.paso); lote(g, CIL, m, P.map(([x, z]) => [x, p.alto / 2, z, 0, 0.3, p.alto, 0.3])); lote(g, CAJA, m, P.map(([x, z, d]) => [x, p.alto - 0.6, z, d + Math.PI / 2, 2, 0.14, 0.14]));
      const cable = new THREE.Mesh(cintaVertical(p.pts, 0.03, p.alto - 0.55), mat('#22262a')); g.add(cable); return g; } },
  cartel: { n: 'Cartel', g: 'Construcción', forma: 'punto', capa: 'base', def: { ancho: 4.8, alto: 2, texto: 'Bienvenidos', fondo: '#ffffff', tinta: '#0F7A55', altura: 2.2 },
    campos: [{ k: 'texto', n: 'Texto', t: 'txt' }, F.ancho('Ancho (m)', 0.5, 30), F.alto('Alto (m)', 0.3, 12), { k: 'altura', n: 'Altura del piso (m)', t: 'num', min: 0, max: 20, paso: 0.1 }, { k: 'fondo', n: 'Fondo', t: 'color' }, { k: 'tinta', n: 'Letra', t: 'color' }, F.r],
    armar(p) { const g = new THREE.Group(), w = p.ancho / 2, gris = mat('#8c949b', { metalness: 0.5 }); for (const x of [-w * 0.7, w * 0.7]) caja(g, x - 0.08, 0, -0.08, x + 0.08, p.altura, 0.08, gris);
      const t = textoTex(p.texto || '', p.fondo, p.tinta, 512, Math.round(512 * p.alto / p.ancho)), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); caja(g, -w, p.altura, -0.1, w, p.altura + p.alto, 0.1, [gris, gris, gris, gris, m, m]); return g; } },
  porton: { n: 'Portón', g: 'Construcción', forma: 'punto', capa: 'base', def: { ancho: 7, alto: 2.1, color: '#E6C229', estilo: 'reja', relleno: 'barrotes', abierto: 0, pilares: '', farol: false },
    campos: [F.nombre, { k: 'estilo', n: 'Tipo', t: 'sel', ops: [['reja', 'Fijo (no abre)'], ['corredizo', 'Corredizo con motor'], ['batiente', 'Batiente de dos hojas'], ['peatonal', 'Puerta peatonal']] },
      { k: 'relleno', n: 'Hoja', t: 'sel', ops: [['barrotes', 'Barrotes'], ['chapa', 'Chapa ciega'], ['malla', 'Malla']] }, { k: 'abierto', n: 'Abierto (%)', t: 'num', min: 0, max: 100, paso: 10 },
      F.ancho('Ancho del paso (m)', 0.6, 30), F.alto('Alto (m)', 0.8, 6), { k: 'pilares', n: 'Pilares a los costados', t: 'sel', ops: [['', 'Sin pilares'], ...Object.entries(PILAR).map(([k, v]) => [k, v.n])] },
      { k: 'farol', n: 'Farol arriba de los pilares', t: 'bool' }, F.color('Color'), F.r],
    variantes: [{ n: 'Portón corredizo', o: { estilo: 'corredizo', ancho: 6, alto: 2.2, color: '#2f3438', pilares: 'hormigon' } },
      { n: 'Portón batiente de dos hojas', o: { estilo: 'batiente', ancho: 4, alto: 2, color: '#2f3438', pilares: 'revocado', farol: true } },
      { n: 'Portón corredizo de chapa', o: { estilo: 'corredizo', relleno: 'chapa', ancho: 6, alto: 2.4, color: '#d9dcdf', pilares: 'hormigon' } },
      { n: 'Portón de malla', o: { estilo: 'batiente', relleno: 'malla', ancho: 4, alto: 2, color: '#5b636a' } },
      { n: 'Puerta peatonal', o: { estilo: 'peatonal', ancho: 1, alto: 2.1, color: '#2f3438', pilares: 'hormigon' } }],
    armar(p, ctx) { const ab = p.estilo && p.estilo !== 'reja' && ctx && ctx.abiertaPorton ? ctx.abiertaPorton(p) : null; return portonArmar(ab == null ? p : { ...p, abierto: ab ? 100 : 0 }); } },
  pilar: { n: 'Pilar', g: 'Construcción', forma: 'punto', capa: 'base', def: { material: 'hormigon', lado: 0.4, alto: 2.4, farol: false },
    campos: [F.nombre, { k: 'material', n: 'Material', t: 'sel', ops: Object.entries(PILAR).map(([k, v]) => [k, v.n]) }, { k: 'lado', n: 'Lado (m)', t: 'num', min: 0.1, max: 1.5, paso: 0.05 }, F.alto('Alto (m)', 0.3, 12), { k: 'redondo', n: 'Redondo', t: 'bool' }, F.color('Color'), { k: 'y', n: 'Altura sobre el piso (m)', t: 'num', min: 0, max: 40, paso: 0.05 }, { k: 'farol', n: 'Farol arriba', t: 'bool' }, F.r],
    variantes: [{ n: 'Columna redonda', o: { material: 'hormigon', redondo: true, lado: 0.35, alto: 3, color: '#d8cdb4' } }, { n: 'Columna metálica', o: { material: 'metal', cuadrado: true, lado: 0.2, alto: 3, color: '#5b6268' } }, { n: 'Pilar de hormigón', o: { material: 'hormigon', lado: 0.4 } }, { n: 'Pilar de ladrillo', o: { material: 'ladrillo', lado: 0.45 } }, { n: 'Pilar con farol', o: { material: 'revocado', lado: 0.5, farol: true } }],
    armar(p) { const g = new THREE.Group(); if (p.redondo || p.cuadrado || p.color) { const l = p.lado / 2, m = mat(oscuro() ? mix(p.color || '#bfc2c4', '#000', 0.4) : p.color || '#bfc2c4', { roughness: p.material === 'metal' ? 0.45 : 0.9, metalness: p.material === 'metal' ? 0.4 : 0 }); if (p.redondo) cil(g, 0, 0, 0, l, p.alto, m, CIL24); else caja(g, -l, 0, -l, l, p.alto, l, m); } else pilarEn(g, 0, 0, p.material, p.alto, p.farol, p.lado); return subir(g, p); } },
  caseta: { n: 'Caseta de guardia', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { estilo: 'vidriada', ancho: 2.4, fondo: 2.4, alto: 2.6, color: '#eceef0', puerta: 'der', aire: true, luz: true },
    campos: [F.nombre, { k: 'estilo', n: 'Tipo', t: 'sel', ops: [['vidriada', 'Vidriada (vidrio en los cuatro lados)'], ['prefabricada', 'Prefabricada de paneles'], ['mamposteria', 'De mampostería con rejas']] },
      F.ancho('Frente (m)', 1.2, 8), F.fondo('Fondo (m)', 1.2, 8), F.alto('Alto (m)', 2.3, 4), F.color('Color'), { k: 'puerta', n: 'Puerta', t: 'sel', ops: [['frente', 'Al frente'], ['der', 'A la derecha'], ['izq', 'A la izquierda'], ['atras', 'Atrás']] },
      { k: 'aire', n: 'Aire acondicionado', t: 'bool' }, { k: 'luz', n: 'Luz sobre la puerta', t: 'bool' }, F.r],
    variantes: [{ n: 'Caseta de guardia vidriada', o: { estilo: 'vidriada', nombre: 'Guardia' } }, { n: 'Caseta de guardia prefabricada', o: { estilo: 'prefabricada', nombre: 'Guardia', color: '#e9ecee' } },
      { n: 'Caseta de guardia de mampostería', o: { estilo: 'mamposteria', nombre: 'Guardia', color: '#d8d4cc', ancho: 3, fondo: 2.6 } }],
    armar(p) { return caseta(p); } },
  barrera: { n: 'Barrera', g: 'Construcción', forma: 'punto', capa: 'base', def: { ancho: 4.5, color: '#E5484D' },
    campos: [F.nombre, { k: 'estilo', n: 'Tipo', t: 'sel', ops: [['brazo', 'Barrera automática (brazo rayado)'], ['cano', 'Tranquera de caño (a mano, con rueda)']] }, F.ancho('Largo del brazo (m)', 1, 10), F.color('Color'), F.r],
    armar(p) { const g = new THREE.Group(), col = p.color || '#E5484D';
      if (p.estilo === 'cano') { // tranquera de caño: poste con bisagra, caño arriba y otro en diagonal, pata con rueda a la mitad
        const L = p.ancho || 6, am = mat(oscuro() ? mix(col, '#000', 0.4) : col, { roughness: 0.45, metalness: 0.3 }), ne = mat('#2a2c31', { roughness: 0.6 });
        lote(g, CIL, am, [[0, 0.65, 0, 0, 0.12, 1.3, 0.12], [L / 2 + 0.2, 0.55, 0, 0, 0.06, 0.9, 0.06]]); const c = new THREE.Mesh(CIL, am); c.scale.set(0.08, L, 0.08); c.rotation.z = Math.PI / 2; c.position.set(L / 2 + 0.1, 1.05, 0); g.add(c);
        const dg = new THREE.Mesh(CIL, am), dl = Math.hypot(L * 0.45, 0.7); dg.scale.set(0.05, dl, 0.05); dg.rotation.z = Math.atan2(L * 0.45, 0.7); dg.position.set(0.1 + L * 0.225, 0.68, 0); g.add(dg);
        const ru = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), ne); ru.rotation.x = Math.PI / 2; ru.position.set(L / 2 + 0.2, 0.1, 0); g.add(ru); return g; } caja(g, -0.5, 0, -0.5, 0.5, 0.12, 0.5, mat(oscuro() ? '#5a6066' : '#b9bbb6', { roughness: 0.95 })); caja(g, -0.3, 0.12, -0.3, 0.3, 1.15, 0.3, mat(col, { roughness: 0.5 })); caja(g, -0.75, 0.9, -0.09, -0.3, 1.12, 0.09, mat('#2a2c31', { metalness: 0.5, roughness: 0.5 })); caja(g, -0.2, 1.15, -0.2, 0.2, 1.22, 0.2, mat('#2a2c31', { roughness: 0.6 }), false); const b = rayas('#ffffff', col, 6).clone(); b.needsUpdate = true; b.rotation = Math.PI / 2; b.repeat.set(1, p.ancho / 1.2);
      caja(g, 0.3, 0.95, -0.06, 0.3 + p.ancho, 1.07, 0.06, new THREE.MeshStandardMaterial({ map: b, roughness: 0.5 })); return g; } },
  monticulo: { n: 'Montículo de tierra', g: 'Construcción', forma: 'punto', capa: 'base', def: { ancho: 9, fondo: 60, alto: 2.4 },
    campos: [F.nombre, F.ancho('Ancho (m)', 1, 80), F.fondo('Largo (m)', 1, 300), F.alto('Alto (m)', 0.3, 15), F.r],
    armar(p) { const g = new THREE.Group(), s = new THREE.Shape([new THREE.Vector2(-p.ancho / 2, 0), new THREE.Vector2(-p.ancho * 0.18, p.alto), new THREE.Vector2(p.ancho * 0.18, p.alto), new THREE.Vector2(p.ancho / 2, 0)]);
      const geo = new THREE.ExtrudeGeometry(s, { depth: p.fondo, bevelEnabled: false }); geo.translate(0, 0, -p.fondo / 2); g.add(sombra(new THREE.Mesh(geo, mat(oscuro() ? '#3a3226' : '#c8b48f', { roughness: 1 })))); return g; } },
  cancha: { n: 'Cancha de fútbol', g: 'Terreno', forma: 'punto', capa: 'base', def: { ancho: 105, fondo: 68 },
    campos: [F.nombre, F.ancho('Largo (m)', 20, 130), F.fondo('Ancho (m)', 10, 90), F.r],
    armar(p) { const g = new THREE.Group(), w = p.ancho / 2, d = p.fondo / 2; caja(g, -w - 2, 0, -d - 2, w + 2, 0.03, d + 2, mat(oscuro() ? '#1c2b21' : '#a7cc96', { roughness: 1 }), false); const b = mat('#f4f6f2');
      for (const [x0, z0, x1, z1] of [[-w, -d, w, -d + 0.15], [-w, d - 0.15, w, d], [-w, -d, -w + 0.15, d], [w - 0.15, -d, w, d], [-0.08, -d, 0.08, d]]) caja(g, x0, 0.03, z0, x1, 0.045, z1, b, false);
      for (const s of [-1, 1]) { caja(g, s * w - 0.06, 0, -3.66, s * w + 0.06, 2.44, -3.54, b); caja(g, s * w - 0.06, 0, 3.54, s * w + 0.06, 2.44, 3.66, b); caja(g, s * w - 0.06, 2.34, -3.66, s * w + 0.06, 2.46, 3.66, b); } return g; } },
  parada: { n: 'Parada de ómnibus', g: 'Construcción', forma: 'punto', capa: 'base', def: {}, campos: [F.nombre, F.r],
    armar(p) { const g = new THREE.Group(); caja(g, -2, 0, -0.6, 2, 0.1, 0.9, mat('#bfc4c8')); caja(g, -1.9, 2.5, -0.7, 1.9, 2.7, 0.9, mat('#B23A3A')); for (const x of [-1.8, 1.8]) caja(g, x - 0.06, 0, 0.7, x + 0.06, 2.5, 0.82, mat('#2F5DA8'));
      caja(g, -1.9, 0, 0.78, 1.9, 2.5, 0.84, new THREE.MeshStandardMaterial({ color: '#dde3ea', transparent: true, opacity: 0.45 })); caja(g, -1.4, 0.45, 0, 1.4, 0.55, 0.5, mat('#2F5DA8')); return g; } },

  // logística
  fila: { n: 'Fila de contenedores', g: 'Logística', forma: 'punto', capa: 'logistica', siempre: true, etiqueta: p => [p.nombre, p.naviera].filter(Boolean).join(' · '), def: { largo: 100, ancho: 5, alto: 6, pies: 40, carga: 'seco', color: '#2f6fd6', ocupacion: 75, mezcla: 12 },
    campos: [F.nombre, { k: 'naviera', n: 'Naviera', t: 'txt' }, { k: 'largo', n: 'Largo (m)', t: 'num', min: 6, max: 600, paso: 0.5 }, { k: 'ancho', n: 'Ancho (contenedores)', t: 'num', min: 1, max: 20, paso: 1 }, { k: 'sep', n: 'Calle entre hileras (m)', t: 'num', min: 0, max: 12, paso: 0.1 }, { k: 'orient', n: 'Contenedores', t: 'sel', ops: [['largo', 'A lo largo de la fila'], ['trans', 'Atravesados (uno al lado del otro)']] }, { k: 'bloque', n: 'Bloques de (0 = seguido)', t: 'num', min: 0, max: 30, paso: 1 }, { k: 'alto', n: 'Alto máximo (contenedores)', t: 'num', min: 1, max: 9, paso: 1 },
      { k: 'pies', n: 'Contenedores de', t: 'sel', ops: [[40, '40 pies'], [20, '20 pies']] }, { k: 'carga', n: 'Tipo', t: 'sel', ops: [['seco', 'Secos'], ['reefer', 'Refrigerados (reefer)'], ['tanque', 'Tanques (cisterna de 20 pies)']] }, { k: 'color', n: 'Color de la naviera', t: 'color' },
      { k: 'colores', n: 'Colores', t: 'sel', ops: [['', 'El color que elegí'], ['navieras', 'El de la naviera real más parecida']] },
      { k: 'marcas', n: 'Celdas pintadas en el piso', t: 'bool' }, { k: 'ocupacion', n: 'Ocupación (%)', t: 'num', min: 0, max: 100, paso: 5 }, { k: 'mezcla', n: 'Otras navieras mezcladas (%)', t: 'num', min: 0, max: 100, paso: 5 }, { k: 'semilla', n: 'Variante', t: 'num', min: 0, max: 999, paso: 1 }, F.r],
    // cada contenedor: el cuerpo (chapa con relieve, puertas, óxido) y su esqueleto (esquineros, encastres, largueros, barras) en un tono más oscuro.
    // Tanques: cilindro en marco abierto, siempre de 20 pies. Colores «navieras»: el color medido pasa al de la naviera real más parecida.
    armar(p) { const tq = p.carga === 'tanque', pies = tq ? 20 : +p.pies === 20 ? 20 : 40, g = new THREE.Group(), L = pies === 20 ? 6.06 : 12.19, tr = p.orient === 'trans', pitch = tr ? 2.74 : L + 0.34, paso = (tr ? L + 0.34 : 2.74) + Math.max(0, +p.sep || 0), ns = Math.max(1, Math.floor(p.largo / pitch)), nr = p.ancho | 0, R = azar(semilla(p)), rf = p.carga === 'reefer', its = [], esq = [], celdas = [], som = [];
      const x0 = -ns * pitch / 2, z0 = -(nr - 1) * paso / 2, H = H_CONT, occ = (p.ocupacion ?? 75) / 100, propio = p.colores === 'navieras' ? navieraDe(p.color || '#2f6fd6')[1] : p.color;
      const blq = p.bloque | 0; for (let s = 0; s < ns; s++) for (let r = 0; r < nr; r++) { if (blq && s % (blq + 1) === blq) continue; const borde = tr && nr <= 2 ? R() < 0.25 : r === 0 || r === nr - 1, lleno = R() < Math.min(1, occ * (borde ? 0.9 : 1.15)); if (!lleno) continue;
        const h = Math.max(1, Math.min(p.alto, Math.round((borde ? 0.45 : 0.62) * p.alto + (R() - 0.35) * p.alto * 0.7 * occ + occ * 1.2))); som.push([x0 + (s + 0.5) * pitch, z0 + r * paso]);
        for (let t = 0; t < h; t++) { let c = rf ? (R() < 0.5 ? '#e9edf0' : '#dfe4e8') : R() * 100 < (p.mezcla ?? 12) ? navieraAlAzar(R) : propio; _c.set(c).offsetHSL(0, rf ? 0 : -R() * 0.06, (R() - 0.5) * 0.07);
          const x = x0 + (s + 0.5) * pitch, y = t * H + H / 2, z = z0 + r * paso, gi = tr ? Math.PI / 2 : 0, cuerpo = '#' + _c.getHexString();
          if (tq) { its.push([x, t * H, z, gi, 1, 1, 1, R() < 0.7 ? '#a9b0b5' : '#8d959b']); esq.push([x, t * H, z, gi, 1, 1, 1, cuerpo]); }
          else { its.push([x, y, z, gi, L - 0.05, H - 0.03, 2.44 - 0.05, cuerpo]); _c.multiplyScalar(rf ? 0.92 : 0.74); esq.push([x, t * H, z, gi, 1, 1, 1, '#' + _c.getHexString()]); }
          celdas.push([s, r, t]); } }
      if (p.marcas !== false) { const os = oscuro(), hw = (tr ? L : 2.44) / 2 + 0.08, lx = ns * pitch, mk = [];
        for (let r = 0; r < nr; r++) for (const sg of [-1, 1]) mk.push([x0 + lx / 2, 0.047, z0 + r * paso + sg * hw, 0, lx, 0.01, 0.12]);
        for (let s = 0; s <= ns; s++) mk.push([x0 + s * pitch, 0.047, z0 + (nr - 1) * paso / 2, 0, 0.12, 0.01, (nr - 1) * paso + 2 * hw]);
        const lm = lote(g, CAJA, mat(os ? '#77735f' : '#e9e3c4', { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -8 }), mk, false); if (lm) lm.userData.noChoca = true; }
      const im = tq ? lote(g, tanqueGeo().cuerpo, mat('#ffffff', { roughness: 0.38, metalness: 0.45 }), its) : lote(g, CONT, FINO ? matsCuerpo(pies, rf, oscuro()) : matsCont(pies === 20 ? 22 : 44, rf), its);
      if (im) im.userData.celdas = celdas;
      if (esq.length && (FINO || tq)) { const m = lote(g, tq ? tanqueGeo().marco : marcoCont(pies), mat('#ffffff', { roughness: 0.62, metalness: 0.3 }), esq, !!tq); if (m) m.userData.noPick = !tq; }
      if (som.length) g.add(sombraPie(som, tr ? 3.3 : L + 1.3, tr ? L + 1.3 : 3.3));
      if (oscuro()) { const a = acento(), X = -x0 + 0.6, Z = -z0 + (tr ? L / 2 + 0.6 : 2); for (const [u0, v0, u1, v1] of [[-X, -Z, X, -Z], [-X, Z, X, Z], [-X, -Z, -X, Z], [X, -Z, X, Z]]) { const k = new THREE.Mesh(CAJA, neon(a)); k.position.set((u0 + u1) / 2, 0.16, (v0 + v1) / 2); k.scale.set(Math.abs(u1 - u0) + 0.3, 0.08, Math.abs(v1 - v0) + 0.22); g.add(k);
          const b = new THREE.Mesh(CAJA, neon(a, 0.16)); b.position.copy(k.position); b.scale.set(Math.abs(u1 - u0) + 1.6, 0.04, Math.abs(v1 - v0) + 1.6); b.renderOrder = 2; g.add(b); } }
      g.userData.cuenta = its.length; return g; } },
  chasis: { n: 'Semirremolque', g: 'Logística', forma: 'punto', capa: 'logistica', def: { carga: '' }, campos: [F.nombre, { k: 'carga', n: 'Contenedor arriba (color)', t: 'color' }, F.r],
    armar(p) { return camionQuieto(new THREE.Group(), p.carga, ''); } },
  camion: { n: 'Camión con contenedor', g: 'Logística', forma: 'punto', capa: 'logistica', def: { carga: '#c2415b', cabina: '#f2f4f5' },
    campos: [F.nombre, { k: 'carga', n: 'Contenedor (color, vacío = sin carga)', t: 'color' }, { k: 'cabina', n: 'Cabina', t: 'color' }, F.r],
    armar(p) { return camionQuieto(new THREE.Group(), p.carga, p.cabina || '#f2f4f5'); } },
  maquina: { n: 'Máquina de patio', g: 'Logística', forma: 'punto', capa: 'logistica', etiqueta: p => p.nombre, def: { tipo: 'apiladora', color: '#d8a31a' },
    campos: [F.nombre, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['apiladora', 'Apiladora de vacíos'], ['reach', 'Reach stacker'], ['straddle', 'Carro pórtico (straddle carrier)'], ['autoelevador', 'Autoelevador']] }, F.color('Color'), F.r],
    armar(p) { if (p.tipo === 'straddle') return straddle(p); const g = new THREE.Group(), c = mat(p.color, { roughness: 0.5, metalness: 0.3 }), n = mat('#24282c', { metalness: 0.4 }), big = p.tipo !== 'autoelevador';
      caja(g, -3.2 * (big ? 1 : 0.5), 0.6, -1.4 * (big ? 1 : 0.6), 2.2 * (big ? 1 : 0.5), 2.2 * (big ? 1 : 0.7), 1.4 * (big ? 1 : 0.6), c); caja(g, -1.6, 2.2, -0.9, 0, 4.4, 0.9, mat('#2c3e4f', { roughness: 0.15, metalness: 0.5 }));
      if (p.tipo === 'reach') return reachStacker(g, p);
      else { for (const z of [-0.9, 0.9]) caja(g, 2.3, 0.4, z - 0.15, 2.6, big ? 16 : 4.5, z + 0.15, n); caja(g, 2.6, big ? 12 : 1.2, -1.3, 3.1, big ? 12.5 : 1.4, 1.3, n); }
      for (const [x, z] of [[-2.4, -1.3], [-2.4, 1.3], [1.5, -1.3], [1.5, 1.3]]) { const w = cil(g, x * (big ? 1 : 0.5), 0, z * (big ? 1 : 0.6), big ? 0.75 : 0.35, 0.6, n); w.rotation.x = Math.PI / 2; w.position.y = big ? 0.75 : 0.35; } return g; } },
  // ---------- puerto ----------
  // grúa de muelle. Pórtico (STS): los rieles van a lo largo de X y la pluma sale sobre el agua hacia -Z; el punto (x, z) es el centro del pórtico.
  // Móvil: grúa sobre neumáticos con torre, pluma inclinada hacia -Z y patas estabilizadoras.
  grua: { n: 'Grúa de puerto', g: 'Puerto', forma: 'punto', capa: 'logistica', etiqueta: p => p.nombre, def: { tipo: 'sts', estructura: '#e9ecee', color: '#c8402e', alto: 40, trocha: 30.5, alcance: 52, pluma: 'baja', carro: 0.35 },
    variantes: [{ n: 'Grúa pórtico de muelle (STS)', o: { tipo: 'sts', alto: 40, alcance: 52 } }, { n: 'Grúa móvil de puerto', o: { tipo: 'movil', alto: 30, alcance: 48, color: '#e0a21b' } }, { n: 'Grúa pórtico de patio (RTG)', o: { tipo: 'rtg', alto: 18, trocha: 23.5, color: '#e0b020', estructura: '#f2f2ee' } }],
    campos: [F.nombre, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['sts', 'Pórtico de muelle (STS)'], ['movil', 'Móvil sobre neumáticos'], ['rtg', 'Pórtico de patio sobre neumáticos (RTG)']] }, { k: 'estructura', n: 'Color de la estructura', t: 'color' }, F.color('Color de máquinas y cabina'),
      F.alto('Alto de la pluma (m)', 12, 60, 0.5), { k: 'trocha', n: 'Trocha entre rieles (m, pórtico)', t: 'num', min: 10, max: 40, paso: 0.5 }, { k: 'alcance', n: 'Alcance sobre el agua (m)', t: 'num', min: 15, max: 80, paso: 1 },
      { k: 'pluma', n: 'Pluma', t: 'sel', ops: [['baja', 'Baja (trabajando)'], ['alta', 'Levantada (parada)']] }, { k: 'carro', n: 'Carro (0 = punta, 1 = muelle)', t: 'num', min: 0, max: 1, paso: 0.05 }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), E = mat(os ? mix(p.estructura, '#000', 0.45) : p.estructura, { roughness: 0.55, metalness: 0.35 }), C = mat(os ? mix(p.color, '#000', 0.3) : p.color, { roughness: 0.5, metalness: 0.3 }),
        N = mat('#2a2e33', { roughness: 0.7, metalness: 0.4 }), V = mat(os ? '#e2bc6e' : '#2f4656', { roughness: 0.08, metalness: 0.6, emissive: os ? '#e2a64e' : '#000000', emissiveIntensity: os ? 0.6 : 0 }), CAB = mat('#8d959c', { roughness: 0.5, metalness: 0.6 }),
        LUZ = mat('#ff2a1a', { emissive: '#ff2a1a', emissiveIntensity: os ? 2 : 0.5 }), AM = mat('#e2b12a', { roughness: 0.5, metalness: 0.3 }), _a = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0);
      const palo = (G, a, b, r, m, redondo) => { _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _a.length(); if (L < 0.01) return; const k = new THREE.Mesh(redondo ? CIL : CAJA, m); k.scale.set(r * 2, L, r * 2); k.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); k.quaternion.setFromUnitVectors(_u, _a.normalize()); G.add(sombra(k)); return k; };
      const alta = p.pluma === 'alta';
      if (p.tipo === 'rtg') { const T = Math.max(8, +p.trocha || 23.5), H = Math.max(8, Math.min(30, +p.alto || 18)), hz = T / 2;
        for (const z of [-hz, hz]) { caja(g, -5.2, 0.9, z - 0.45, 5.2, 1.7, z + 0.45, C); for (const x of [-4.2, -2.8, 2.8, 4.2]) malla(g, CILX, N, x, 0.6, z, 1.2, 1.2, 0.8); for (const x of [-4.4, 4.4]) caja(g, x - 0.35, 1.7, z - 0.35, x + 0.35, H, z + 0.35, C); caja(g, -4.75, H * 0.55, z - 0.2, 4.75, H * 0.55 + 0.4, z + 0.2, C); }
        for (const x of [-4.4, 4.4]) caja(g, x - 0.5, H, -hz - 1.2, x + 0.5, H + 1.3, hz + 1.2, C);
        const zt = (+(p.carro ?? 0.4) - 0.5) * (T - 6); caja(g, -3.4, H + 1.3, zt - 2.2, 3.4, H + 2.3, zt + 2.2, E); caja(g, 3.4, H - 2.4, zt - 1.1, 5.6, H, zt + 1.1, E); caja(g, 5.55, H - 2.1, zt - 1, 5.62, H - 0.6, zt + 1, V, false);
        const ys = H * 0.6; caja(g, -6.1, ys, zt - 1.25, 6.1, ys + 0.5, zt + 1.25, AM); for (const sx of [-1, 1]) for (const sz of [-1, 1]) palo(g, [sx * 2.2, H + 1.3, zt + sz * 0.9], [sx * 2.2, ys + 0.5, zt + sz * 0.9], 0.05, CAB, true);
        caja(g, -5.3, 1.7, hz + 0.45, -3.6, 4.2, hz + 2.3, mat(os ? '#4b5157' : '#d9dcdf', { roughness: 0.6 })); return g; }
      if (p.tipo !== 'movil') {
        const T = Math.max(10, +p.trocha || 30.5), H = Math.max(20, +p.alto || 40), A = Math.max(15, +p.alcance || 52), R = Math.max(10, T * 0.55), B = 8.5, zw = -T / 2, zl = T / 2, yb = H;
        // carros con ruedas al pie de cada pata, patas, vigas del pórtico y riostras
        for (const x of [-B, B]) for (const z of [zw, zl]) { caja(g, x - 4.2, 0.55, z - 0.75, x + 4.2, 1.7, z + 0.75, C); for (let i = -3; i <= 3; i += 2) malla(g, CILX, N, x + i * 1.15, 0.45, z, 0.9, 0.9, 1.3);
          caja(g, x - 0.85, 1.7, z - 0.85, x + 0.85, yb, z + 0.85, E); }
        for (const z of [zw, zl]) { caja(g, -B - 0.85, 13, z - 0.75, B + 0.85, 14.8, z + 0.75, E); caja(g, -B - 0.85, yb - 2.4, z - 0.95, B + 0.85, yb, z + 0.95, E); }
        for (const x of [-B, B]) { caja(g, x - 0.75, yb - 2, zw - 0.8, x + 0.75, yb - 0.3, zl + 0.8, E); palo(g, [x, 14.8, zl], [x, yb - 2, 0], 0.35, E); palo(g, [x, 14.8, zw], [x, yb - 2, 0], 0.35, E); }
        palo(g, [-B, 14.8, zl], [B, yb - 2.4, zl], 0.3, E); palo(g, [B, 14.8, zl], [-B, yb - 2.4, zl], 0.3, E);
        // ascensor de servicio en una pata del muelle
        caja(g, B + 0.85, 1.7, zl - 1.1, B + 2.7, yb, zl + 1.1, mat(os ? '#3d4247' : '#c9cdd1', { roughness: 0.6, metalness: 0.3 }));
        // vigas de la pluma: la parte fija va del muelle al pórtico; la pluma (con bisagra) sale sobre el agua
        for (const s of [-1, 1]) caja(g, s * 2.7 - 0.7, yb, zw - 2, s * 2.7 + 0.7, yb + 3, zl + R, E);
        for (let z = zw; z <= zl + R - 1; z += 6) caja(g, -2.7, yb + 2.5, z - 0.3, 2.7, yb + 3, z + 0.3, E);
        const bo = new THREE.Group(); bo.position.set(0, yb, zw - 2); bo.rotation.x = alta ? 1.33 : 0; g.add(bo);
        for (const s of [-1, 1]) { caja(bo, s * 2.7 - 0.65, 0.2, -A, s * 2.7 + 0.65, 2.8, 0, E); }
        for (let z = -6; z > -A + 1; z -= 6) caja(bo, -2.7, 2.3, z - 0.25, 2.7, 2.8, z + 0.25, E);
        caja(bo, -3.4, 0, -A - 0.8, 3.4, 3, -A, C); caja(bo, -0.3, 3, -A - 0.5, 0.3, 3.4, -A - 0.1, LUZ, false);
        // pórtico en A arriba del lado del agua, con tensores hacia la pluma y hacia atrás
        const Y = yb + 3 + H * 0.42, Z = zw + 3, ap = (s) => [s * 1.3, Y, Z];
        for (const s of [-1, 1]) { palo(g, [s * B, yb + 2.4, zw], ap(s), 0.55, E); palo(g, [s * B, yb + 2.4, zl - 2], ap(s), 0.5, E); }
        caja(g, -2, Y - 0.6, Z - 0.6, 2, Y + 0.6, Z + 0.6, E); caja(g, -0.3, Y + 0.6, Z - 0.3, 0.3, Y + 1, Z + 0.3, LUZ, false);
        const rot = (y, z) => { const a = bo.rotation.x, c = Math.cos(a), s = Math.sin(a); return [yb + y * c - z * s, zw - 2 + y * s + z * c]; };
        for (const s of [-1, 1]) { for (const f of [0.45, 0.85]) { const [py, pz] = rot(2.8, -A * f); palo(g, ap(s), [s * 2.7, py, pz], 0.16, CAB, true); } palo(g, ap(s), [s * 2.7, yb + 3, zl + R], 0.2, CAB, true); }
        // sala de máquinas atrás, con una franja del color
        const casa = mat(os ? '#4b5157' : mix(p.estructura, '#ffffff', 0.35), { roughness: 0.6, metalness: 0.2 });
        caja(g, -4.8, yb + 3, zl - 1, 4.8, yb + 8.6, zl + R, casa); caja(g, -4.85, yb + 6.6, zl - 1.05, 4.85, yb + 7.5, zl + R + 0.05, C);
        // carro con la cabina del operador colgando y el spreader amarillo con sus cables
        const zt = alta ? zl - 3 : zw - 2 - A * Math.min(1, Math.max(0, 1 - (+p.carro || 0))) * 0.92 - 2;
        caja(g, -3.4, yb - 0.9, zt - 3, 3.4, yb + 0.2, zt + 3, C); caja(g, -1.5, yb - 4.4, zt - 1.7, 1.5, yb - 0.9, zt + 1.7, C); caja(g, -1.35, yb - 4, zt - 1.78, 1.35, yb - 1.5, zt - 1.7, V, false);
        const ys = alta ? yb - 8 : Math.max(6, H * 0.42); caja(g, -6.1, ys, zt - 1.25, 6.1, ys + 0.9, zt + 1.25, AM);
        for (const s of [-1, 1]) for (const t of [-1, 1]) palo(g, [s * 2.2, yb - 0.9, zt + t * 0.9], [s * 2.2, ys + 0.9, zt + t * 0.9], 0.05, CAB, true);
      } else {
        const H = Math.max(15, +p.alto || 30), A = Math.max(15, +p.alcance || 48);
        // chasis con ruedas y cuatro patas estabilizadoras apoyadas en zapatas
        caja(g, -9, 1, -2.3, 9, 3.2, 2.3, E); for (let i = -7.5; i <= 7.6; i += 2.5) for (const z of [-1.9, 1.9]) malla(g, CILX, N, i, 0.6, z, 1.15, 1.15, 0.7);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { caja(g, sx * 5.5 - 0.6, 1.5, Math.min(sz * 2.3, sz * 8.5), sx * 5.5 + 0.6, 2.4, Math.max(sz * 2.3, sz * 8.5), E); caja(g, sx * 5.5 - 0.35, 0.4, sz * 8.5 - 0.35, sx * 5.5 + 0.35, 1.6, sz * 8.5 + 0.35, E); cil(g, sx * 5.5, 0, sz * 8.5, 1.1, 0.4, N); }
        cil(g, 0, 3.2, 0, 1.7, H - 3.2, E, CIL24);
        // arriba de la torre: casa de máquinas que gira, contrapeso y la cabina al costado
        caja(g, -3, H, -2.5, 3, H + 4, 9, mat(os ? '#4b5157' : mix(p.estructura, '#ffffff', 0.3), { roughness: 0.6, metalness: 0.2 })); caja(g, -3.1, H + 2.6, -2.55, 3.1, H + 3.2, 9.05, C); caja(g, -3, H + 0.2, 9, 3, H + 3.4, 11, N);
        caja(g, 1.7, H - 4, -1.3, 4.3, H - 1, 1.5, C); caja(g, 1.8, H - 3.7, -1.38, 4.2, H - 1.6, -1.3, V, false);
        const el = alta ? 1.2 : 0.72, bo = new THREE.Group(); bo.position.set(0, H + 1.5, -2); bo.rotation.x = el; g.add(bo);
        for (const s of [-1, 1]) caja(bo, s * 1.2 - 0.3, -0.9, -A, s * 1.2 + 0.3, 0.9, 0, E);
        for (let z = -3; z > -A; z -= 3) palo(bo, [-1.2, -0.8, z], [1.2, 0.8, z - 3], 0.12, E);
        caja(bo, -1.6, -1.1, -A - 1.5, 1.6, 1.1, -A, C);
        const c = Math.cos(el), s = Math.sin(el), ty = H + 1.5 + A * s, tz = -2 - A * c; palo(g, [0, H - 2, -1.5], [0, H + 1.5 + A * 0.35 * s - 0.9 * c, -2 - A * 0.35 * c - 0.9 * s], 0.45, CAB, true);
        const hy = Math.max(8, ty - 22); palo(g, [0, ty - 1, tz], [0, hy + 1, tz], 0.06, CAB, true); caja(g, -0.7, hy, tz - 0.7, 0.7, hy + 1.2, tz + 0.7, AM);
      }
      return g; } },
  // buque amarrado: la proa hacia +X. El casco queda con la línea de flotación en el nivel del agua (que en un puerto está «nivel» metros debajo del muelle)
  buque: { n: 'Buque', g: 'Puerto', forma: 'punto', capa: 'logistica', etiqueta: p => p.nombre, def: { tipo: 'portacontenedores', eslora: 200, manga: 32, casco: '#24405e', obra: '#f1f2ef', carga: 60, nivel: 1.5 },
    variantes: [{ n: 'Portacontenedores', o: { tipo: 'portacontenedores', eslora: 200, manga: 32, casco: '#24405e' } }, { n: 'Granelero', o: { tipo: 'granelero', eslora: 180, manga: 30, casco: '#7a2a24' } }, { n: 'Carguero con grúas', o: { tipo: 'carguero', eslora: 130, manga: 21, casco: '#2f5d3a' } },
      { n: 'Ferry de pasajeros', o: { tipo: 'ferry', eslora: 115, manga: 22, casco: '#f4f5f3' } }, { n: 'Remolcador', o: { tipo: 'remolcador', eslora: 30, manga: 11, casco: '#b3261e' } }, { n: 'Pesquero', o: { tipo: 'pesquero', eslora: 55, manga: 11, casco: '#3c4650' } }, { n: 'Buque de la Armada', o: { tipo: 'naval', eslora: 70, manga: 10, casco: '#7d8790', obra: '#8d959c' } }],
    campos: [F.nombre, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['portacontenedores', 'Portacontenedores'], ['granelero', 'Granelero'], ['carguero', 'Carguero con grúas'], ['ferry', 'Ferry de pasajeros'], ['remolcador', 'Remolcador'], ['pesquero', 'Pesquero'], ['naval', 'Buque de la Armada (patrullero o fragata)']] },
      { k: 'eslora', n: 'Eslora (largo, m)', t: 'num', min: 12, max: 400, paso: 1 }, { k: 'manga', n: 'Manga (ancho, m)', t: 'num', min: 4, max: 60, paso: 0.5 }, { k: 'casco', n: 'Color del casco', t: 'color' }, { k: 'obra', n: 'Color de la superestructura', t: 'color' },
      { k: 'carga', n: 'Carga en cubierta (%)', t: 'num', min: 0, max: 100, paso: 5 }, { k: 'nivel', n: 'Agua por debajo del muelle (m)', t: 'num', min: 0, max: 6, paso: 0.1 }, { k: 'semilla', n: 'Variante', t: 'num', min: 0, max: 999, paso: 1 }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), t = p.tipo || 'portacontenedores', L = Math.max(12, +p.eslora || 200), M = Math.max(4, +p.manga || 32), yw = -(+p.nivel || 0), R = azar(semilla(p));
      const _a = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0), vara = (a, b, r, m) => { _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const k = new THREE.Mesh(CAJA, m), l = _a.length(); k.scale.set(r * 2, l, r * 2); k.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); k.quaternion.setFromUnitVectors(_u, _a.normalize()); g.add(sombra(k)); return k; };
      const cl = (v, a, b) => Math.min(b, Math.max(a, v)), pun = { portacontenedores: cl(L * 0.05, 6, 14), granelero: cl(L * 0.04, 5, 10), carguero: cl(L * 0.045, 4, 9), ferry: cl(L * 0.06, 4, 8), remolcador: 2.6, pesquero: 3.2, naval: cl(L * 0.045, 2.8, 5.5) }[t] || 6, yd = yw + pun;
      const Lb = t === 'naval' ? L * 0.34 : ['remolcador', 'pesquero'].includes(t) ? L * 0.4 : Math.min(L * 0.2, M * 2.2), r0 = ['remolcador', 'pesquero'].includes(t) ? M * 0.35 : M * 0.15;
      const forma = (k = 1) => { const m = M / 2 * k, l = L / 2 * k, s = new THREE.Shape(); s.moveTo(-l, 0); s.lineTo(-l, -m + r0); s.quadraticCurveTo(-l, -m, -l + r0, -m); s.lineTo(l - Lb, -m); s.bezierCurveTo(l - Lb * 0.35, -m, l, -m * 0.24, l, 0);
        s.bezierCurveTo(l, m * 0.24, l - Lb * 0.35, m, l - Lb, m); s.lineTo(-l + r0, m); s.quadraticCurveTo(-l, m, -l, m - r0); s.closePath(); return s; };
      const prisma = (k, y0, y1, m) => { const geo = new THREE.ExtrudeGeometry(forma(k), { depth: y1 - y0, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2); geo.translate(0, y0, 0); const me = new THREE.Mesh(geo, m); g.add(sombra(me)); return me; };
      const cas = os ? mix(p.casco, '#000', 0.4) : p.casco, ob = os ? mix(p.obra, '#000', 0.45) : p.obra, MO = mat(ob, { roughness: 0.6 }), MV = mat(os ? '#f0c574' : '#3b4954', { roughness: 0.1, metalness: 0.5, emissive: os ? '#e0a650' : '#000000', emissiveIntensity: os ? 0.7 : 0 });
      prisma(1, yw - 3, yd, mat(cas, { roughness: 0.55, metalness: 0.15 })); prisma(1.004, yw - 3, yw + 0.7, mat(os ? '#3a1714' : '#8f2a23', { roughness: 0.7 }));
      if (t === 'remolcador') prisma(1.06, yw + 0.3, yw + 1.3, mat('#1b1d1f', { roughness: 0.9 }));
      { const geo = new THREE.ShapeGeometry(forma(0.985), 12).rotateX(-Math.PI / 2); geo.translate(0, yd + 0.02, 0); const d = new THREE.Mesh(geo, mat(os ? '#2b2e2c' : t === 'ferry' ? '#d9dcdc' : '#6b6e66', { roughness: 0.85 })); d.receiveShadow = true; g.add(d); }
      // buque de la Armada: gris, superestructura en bloque con el puente, mástil con radar, chimenea, cañón a proa y, en los grandes, cubierta de vuelo a popa
      if (t === 'naval') { const gk = mat(os ? '#2e3236' : '#5d656c', { roughness: 0.6, metalness: 0.3 }), xb0 = -L * 0.16, xb1 = L * 0.12, wb = M * 0.78, hb = Math.min(4.2, 1.6 + L * 0.03);
        caja(g, xb0, yd, -wb / 2, xb1, yd + hb, wb / 2, MO); caja(g, xb0 + L * 0.04, yd + hb, -wb * 0.42, xb1 - 0.4, yd + hb + 2.6, wb * 0.42, MO); caja(g, xb1 - 2.6, yd + hb + 1.2, -wb * 0.43, xb1 - 0.35, yd + hb + 2.0, wb * 0.43, MV, false);
        const xm = xb0 + L * 0.12, ym = yd + hb + 2.6; vara([xm, ym, 0], [xm, ym + Math.min(12, 3 + L * 0.1), 0], 0.22, gk); caja(g, xm - 1.4, ym + Math.min(9, 2 + L * 0.075), -0.2, xm + 1.4, ym + Math.min(9.4, 2.4 + L * 0.075), 0.2, gk);
        caja(g, xb0 - Math.max(2, L * 0.05), yd, -wb * 0.3, xb0, yd + hb + 1.2, wb * 0.3, MO); caja(g, xb0 + 0.6, yd + hb + 2.6, -wb * 0.15, xb0 + 3.4, yd + hb + 4.2, wb * 0.15, gk);
        const xc = L * 0.27; malla(g, CIL, MO, xc, yd + 0.6, 0, Math.min(3.2, M * 0.3), 1.2, Math.min(3.2, M * 0.3)); vara([xc, yd + 0.9, 0], [xc + Math.min(6, L * 0.06), yd + 1.3, 0], 0.12, gk);
        if (L > 80) caja(g, -L * 0.47, yd + 0.02, -M * 0.36, xb0 - Math.max(2, L * 0.05) - 1, yd + 0.05, M * 0.36, mat(os ? '#33373a' : '#4c5257', { roughness: 0.9 }), false);
        return g; }
      // superestructura con una franja de ventanas por cubierta, puente con alerones y chimenea
      const casilla = (x0, x1, w, n, hp = 2.8) => { let y = yd; for (let i = 0; i < n; i++) { const ww = i === n - 1 ? w + (t === 'ferry' ? 0 : M * 0.08) : w; caja(g, x0, y, -ww / 2, x1, y + hp, ww / 2, MO); caja(g, x0 - 0.04, y + hp * 0.5, -ww / 2 - 0.04, x1 + 0.04, y + hp * 0.7, ww / 2 + 0.04, MV, false); y += hp; } return y; };
      const chimenea = (x, y, h, w) => { caja(g, x - 2.2, y, -w / 2, x + 2.2, y + h, w / 2, mat(os ? '#3a3a3a' : mix(p.casco, '#ffffff', 0.15), { roughness: 0.6 })); caja(g, x - 2.25, y + h - 0.9, -w / 2 - 0.05, x + 2.25, y + h, w / 2 + 0.05, mat('#1b1d1f')); };
      if (['portacontenedores', 'granelero', 'carguero'].includes(t)) {
        const lc = Math.max(8, L * 0.075), x0 = -L / 2 + L * 0.035, n = Math.round(cl(L / 32, 3, 7)), top = casilla(x0, x0 + lc, M * 0.8, n); chimenea(x0 + lc * 0.25, top, 5, 3.4);
        caja(g, x0 + lc - 0.5, top, -0.25, x0 + lc, top + 4, 0.25, MO); const xa = x0 + lc + 3, xb = L / 2 - Lb * 0.55;
        if (t === 'portacontenedores') { const its = [], nb = Math.floor((xb - xa) / 13), nr = Math.floor(M * 0.9 / 2.5), tmax = Math.max(0, Math.round(1 + (+(p.carga ?? 60)) / 100 * 6)), occ = (+(p.carga ?? 60)) / 100;
          for (let b = 0; b < nb; b++) { const x = xa + b * 13 + 6.5; caja(g, x - 6.3, yd, -M * 0.45, x + 6.3, yd + 1.2, M * 0.45, mat(os ? '#2f3336' : '#7b8286', { roughness: 0.7 })); if (!tmax) continue;
            const hb = Math.round(tmax * (0.55 + R() * 0.45)); for (let r = 0; r < nr; r++) { if (R() > Math.min(1, occ * 1.25)) continue; const z = -(nr - 1) * 1.25 + r * 2.5, h = Math.max(1, Math.min(tmax, hb - (R() < 0.3 ? 1 : 0)));
              for (let k = 0; k < h; k++) { _c.set(navieraAlAzar(R)).offsetHSL(0, -R() * 0.05, (R() - 0.5) * 0.07); its.push([x, yd + 1.2 + k * 2.59 + 1.295, z, 0, 12.1, 2.56, 2.38, '#' + _c.getHexString()]); } } }
          lote(g, CONT, matsCont(44, false), its); }
        else { const nh = Math.max(3, Math.round((xb - xa) / (t === 'granelero' ? 24 : 20))), st = (xb - xa) / nh, tapa = mat(os ? '#3b3330' : t === 'granelero' ? '#a3472f' : '#5a6b5e', { roughness: 0.6, metalness: 0.2 }), CR = mat(os ? '#5a4d22' : '#d9b41f', { roughness: 0.5, metalness: 0.3 });
          for (let i = 0; i < nh; i++) { const x = xa + (i + 0.5) * st; caja(g, x - st * 0.32, yd, -M * 0.3, x + st * 0.32, yd + 1.6, M * 0.3, tapa);
            if (i < nh - 1 && (t === 'carguero' || i % 2 === 0)) { const xc = xa + (i + 1) * st; cil(g, xc, yd, 0, 0.9, 10, CR); caja(g, xc - 1.3, yd + 10, -1.3, xc + 1.3, yd + 12, 1.3, CR);
              vara([xc, yd + 11, 0], [xc + st * 0.5, yd + 17, (i % 2 ? 1 : -1) * 2], 0.35, CR); } } } }
      else if (t === 'ferry') { const x0 = -L / 2 + L * 0.06, x1 = L / 2 - Lb * 0.9; let y = yd; for (let i = 0; i < 3; i++) { const a = x0 + i * L * 0.04, b = x1 - i * L * 0.05, w = M * (0.96 - i * 0.1); caja(g, a, y, -w / 2, b, y + 3, w / 2, MO); caja(g, a - 0.04, y + 1.1, -w / 2 - 0.04, b + 0.04, y + 2.4, w / 2 + 0.04, MV, false); y += 3; }
        chimenea(x0 + L * 0.12, y, 4.5, 3); chimenea(x0 + L * 0.12, y, 4.5, -3); }
      else { const x0 = t === 'remolcador' ? -L * 0.05 : L * 0.05, lc = L * (t === 'remolcador' ? 0.3 : 0.22), top = casilla(x0, x0 + lc, M * 0.6, 2, 2.5); caja(g, x0 + lc * 0.4, top, -0.15, x0 + lc * 0.5, top + 5, 0.15, mat('#d8d8d4'));
        if (t === 'pesquero') { const ga = mat(os ? '#4a2a22' : '#c0392b', { roughness: 0.6, metalness: 0.3 }); for (const s of [-1, 1]) caja(g, -L / 2 + 2, yd, s * M * 0.38 - 0.2, -L / 2 + 2.4, yd + 7, s * M * 0.38 + 0.2, ga); caja(g, -L / 2 + 1.9, yd + 6.6, -M * 0.4, -L / 2 + 2.5, yd + 7.2, M * 0.4, ga); }
        else chimenea(x0 - 2.5, yd, 4.5, 2.2); }
      return g; } },
  // borde de un muelle o de la costa, trazado por la orilla. El agua queda del lado elegido. Muelle: pared vertical de hormigón con viga de coronamiento,
  // defensas negras y bitas (y rieles de grúa si se pone la trocha). Escollera: piedras en talud hacia el agua. Espigón: escollera suelta con agua de los dos lados.
  muelle: { n: 'Borde de muelle o costa', g: 'Puerto', forma: 'linea', capa: 'base', etiqueta: p => p.nombre, def: { tipo: 'muelle', agua: 'izq', nivel: 1.5, bitas: 24, defensas: 14, rieles: 0, ancho: 8 },
    variantes: [{ n: 'Muelle (pared con defensas y bitas)', o: { tipo: 'muelle' } }, { n: 'Costa de piedras (escollera)', o: { tipo: 'escollera' } }, { n: 'Pared de costa', o: { tipo: 'pared' } }, { n: 'Espigón (agua a los dos lados)', o: { tipo: 'espigon', ancho: 8 } }],
    campos: [F.nombre, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['muelle', 'Muelle con defensas y bitas'], ['escollera', 'Costa de piedras'], ['pared', 'Pared de costa'], ['espigon', 'Espigón suelto']] }, { k: 'agua', n: 'El agua queda', t: 'sel', ops: [['izq', 'A la izquierda del trazo'], ['der', 'A la derecha del trazo']] },
      { k: 'nivel', n: 'Agua por debajo del muelle (m)', t: 'num', min: 0.3, max: 6, paso: 0.1 }, { k: 'bitas', n: 'Bitas cada (m, 0 = sin)', t: 'num', min: 0, max: 60, paso: 1 }, { k: 'defensas', n: 'Defensas cada (m, 0 = sin)', t: 'num', min: 0, max: 40, paso: 1 },
      { k: 'rieles', n: 'Rieles de grúa: trocha (m, 0 = sin)', t: 'num', min: 0, max: 40, paso: 0.5 }, F.ancho('Ancho del espigón (m)', 2, 60)],
    armar(p) { const g = new THREE.Group(); if (!p.pts || p.pts.length < 2) return g; const os = oscuro(), t = p.tipo || 'muelle', n0 = Math.max(0.3, +p.nivel || 1.5), s = p.agua === 'der' ? 1 : -1, R = azar(semilla(p));
      const HO = mat(os ? '#4a4f53' : '#b9bcb6', { roughness: 0.9 }), CO = mat(os ? '#5a5f63' : '#d6d7d1', { roughness: 0.85 }), NE = mat('#1b1d1f', { roughness: 0.9 }), BI = mat(os ? '#4a4030' : '#2b2f33', { roughness: 0.5, metalness: 0.5 }), RI = mat('#6d7277', { roughness: 0.35, metalness: 0.7 }), AMA = mat(os ? '#6b5a20' : '#e2b72c', { roughness: 0.7 });
      // todo va en pocos dibujos (uno por material), aunque la orilla tenga cientos de tramos
      const B = { ho: [], co: [], am: [], ne: [], ri: [], bi: [], ro: [] }, piedras = ['#8e8c86', '#7b7974', '#9e9b94', '#6f6d68', '#a6a39b'], w = Math.max(2, +p.ancho || 8), an = Math.max(3, n0 * 2.2), fd = +p.defensas || 0, bt = +p.bitas || 0, tr = +p.rieles || 0; let ad = fd / 2, ab = bt / 2;
      for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], b = p.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.05) continue; const ux = dx / len, uz = dz / len, nx = -uz, nz = ux, gi = Math.atan2(-dz, dx);
        // una caja en el marco del tramo: u a lo largo, v de costado (el agua queda hacia s·v) y la altura
        const caja2 = (L, u0, u1, y0, y1, v0, v1) => { const um = (u0 + u1) / 2, vm = (v0 + v1) / 2; L.push([a[0] + ux * um + nx * vm, (y0 + y1) / 2, a[1] + uz * um + nz * vm, gi, Math.max(0.01, u1 - u0), Math.max(0.01, y1 - y0), Math.max(0.01, Math.abs(v1 - v0))]); };
        const talud = (lado, y0, ancho, v00) => { for (let u = 0.6; u < len; u += 1.4) for (let k = 0; k * 1.4 < ancho; k++) { const v = v00 + lado * (k * 1.4 + 0.5 + R() * 0.4), uu = u + R() * 0.6 - 0.3, sc = 1.3 + R() * 1.1, c = piedras[(R() * piedras.length) | 0]; B.ro.push([a[0] + ux * uu + nx * v, y0 - (k * 1.4) * (n0 + 0.6) / ancho, a[1] + uz * uu + nz * v, R() * 6, sc, sc * (0.6 + R() * 0.3), sc * (0.8 + R() * 0.4), os ? mix(c, '#000', 0.5) : c]); } };
        if (t === 'espigon') { caja2(B.co, -w * 0.25, len + w * 0.25, -n0 - 0.5, 0.6, -w / 2, w / 2); talud(1, 0.3, an, w / 2); talud(-1, 0.3, an, -w / 2); continue; }
        if (t === 'escollera') { talud(s, 0, an, 0); continue; }
        caja2(B.ho, -0.3, len + 0.3, -n0 - 0.8, 0.03, -s * 1.2, 0); if (t === 'pared') continue;
        caja2(B.co, -0.3, len + 0.3, 0.02, 0.2, -s * 1.5, 0); caja2(B.am, 0, len, 0.2, 0.215, -s * 1.8, -s * 1.65);
        if (fd > 0) { for (; ad < len; ad += fd) caja2(B.ne, ad - 0.9, ad + 0.9, -n0 - 0.2, -0.05, 0, s * 0.85); ad -= len; }
        if (bt > 0) { for (; ab < len; ab += bt) { const x = a[0] + ux * ab - nx * s * 0.85, z = a[1] + uz * ab - nz * s * 0.85; B.bi.push([x, 0.475, z, 0, 0.6, 0.55, 0.6], [x, 0.78, z, 0, 0.84, 0.12, 0.84]); } ab -= len; }
        if (tr > 0) for (const v of [-s * 2.5, -s * (2.5 + tr)]) caja2(B.ri, 0, len, 0.02, 0.1, v - 0.09, v + 0.09); }
      lote(g, CAJA, HO, B.ho); lote(g, CAJA, CO, B.co); lote(g, CAJA, AMA, B.am, false); lote(g, CAJA, NE, B.ne); lote(g, CAJA, RI, B.ri, false); lote(g, CIL, BI, B.bi); if (B.ro.length) lote(g, BOLA2, mat('#ffffff', { roughness: 0.95 }), B.ro);
      return g; } },
  ciudad: { n: 'Ciudad de contexto', g: 'Terreno', forma: 'punto', capa: 'base', fondo: true, sinOferta: true, def: {}, campos: [F.nombre],
    // Los datos (manzanas, edificios, vías…) pueden venir en la pieza o en un archivo del motor («src»): una ciudad pesa cientos de KB y no cambia,
    // así que no viaja con cada guardado de la maqueta. Se baja una vez y se dibuja cuando llega.
    armar(q, ctx) { const g = new THREE.Group(); if (q.src) { ciudadDatos(q.src).then(d => { if (!d) return; llenar({ ...d, ...q }); if (ctx && ctx.dirty) ctx.dirty(); }); return g; } llenar(q); return g;
     function llenar(p) { const os = oscuro(), pal = p.pal || ['#d9d4c8'], tinte = os ? '#59606a' : '#ffffff', DS = THREE.DoubleSide;
      const pon = (geo, m, da) => { if (!geo) return null; const k = new THREE.Mesh(geo, m); k.castShadow = !!da; k.receiveShadow = true; k.userData.noChoca = true; g.add(k); return k; };
      const liso = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, color: tinte, roughness: 0.92, side: DS, ...o });
      if (p.manz && p.manz.length) { const G = prismas(p.manz.map(a => ({ P: anilloDm(a), y0: 0, y1: 0.15, color: '#b3b1aa', techo: '#c9c7c0' }))); pon(G.tapas, liso({ polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -8 })); pon(G.paredes, liso()); }
      if (p.verde && p.verde.length) { const G = prismas(p.verde.map(a => ({ P: anilloDm(a), y0: 0.15, y1: 0.2, color: '#86a672', techo: '#86a672' }))); pon(G.tapas, liso({ polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -14 })); }
      if (p.edif && p.edif.length) { const G = prismas(p.edif.map(a => ({ P: anilloDm(a, 3), y0: 0.1, y1: a[0] / 10, color: pal[a[1]] || pal[0], techo: pal[a[2]] || pal[0] }))); pon(G.tapas, liso(), true); pon(G.paredes, liso({ map: texVentanas('v'), roughness: 0.86 }), true); }
      if (p.vias && p.vias.length) for (const d of [-0.7175, 0.7175]) pon(franjas(p.vias.map(a => lineaDm(a)), 0.08, 0.09, d), mat(os ? '#5b6166' : '#62676c', { roughness: 0.4, metalness: 0.7, side: DS, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30 }));
      if (p.ejes && p.ejes.length) pon(franjas(p.ejes.map(a => lineaDm(a)), 0.16, 0.07, 0, [3, 6]), mat(os ? '#8d949b' : '#f1f1ee', { roughness: 0.8, side: DS, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -26 }));
      if (p.muros && p.muros.length) pon(murosDm(p.muros, '#b4b7b2'), liso(), true);
      if (p.arb && p.arb.length) { const R = azar(7), co = [], tr = []; for (let i = 0; i + 1 < p.arb.length; i += 2) { const x = p.arb[i] / 10, z = p.arb[i + 1] / 10, s = 3.6 + R() * 2.4; co.push([x, 2.2 + s * 0.45, z, R() * 6, s, s * 0.85, s, VERDES[(R() * VERDES.length) | 0]]); tr.push([x, 1.2, z, 0, 0.32, 2.4, 0.32]); }
        const a = lote(g, BOLA2, mat('#ffffff', { roughness: 0.9 }), co), b = lote(g, CIL, mat('#6b5a48', { roughness: 0.9 }), tr, false); if (a) a.userData.noChoca = true; if (b) b.userData.noChoca = true; }
     } } },
  // ---------- puente o viaducto: una calle en altura, con rampa en las puntas, pilas y, si hace falta, un tramo en arco ----------
  // pasarela entre edificios, techada (22/12): piso en alto, baranda de caño, columnas redondas y losa plana arriba; en las puntas, una puerta de vidrio si hace falta
  // equipamiento de patio, plaza y vereda (22/12: «tenemos que tener un abanico grande de elementos: bancos, plantas»)
  urbano: { n: 'Equipamiento de patio y plaza', g: 'Patio y plaza', forma: 'punto', capa: 'base', etiqueta: () => '', def: { tipo: 'banco', color: '' },
    campos: [{ k: 'tipo', n: 'Qué es', t: 'sel', ops: URBANO.map(q => [q[0], q[1]]) }, F.color('Color'), { k: 'planta', n: 'Planta', t: 'sel', ops: [['', 'Sin planta'], ['arbusto', 'Arbusto'], ['strelitzia', 'Hojas grandes'], ['olivo', 'Olivo'], ['pino', 'Pino chico'], ['palmera', 'Palmera chica']], si: p => /^mac/.test(p.tipo) }, F.r],
    variantes: URBANO.map(([tipo, n, o]) => ({ n, o: { tipo, ...(o || {}) } })), armar: p => armarUrbano(p) },
  pasarela: { n: 'Pasarela techada (puente entre edificios)', g: 'Construcción', forma: 'linea', capa: 'base', etiqueta: p => p.nombre, def: { ancho: 3, alto: 1.9, techo: 2.8, piso: '#c4892b', color: '#d8cdb4', cada: 5.5, baranda: true, puerta: '' },
    campos: [F.nombre, F.ancho('Ancho (m)', 1, 12), { k: 'alto', n: 'Alto del piso (m, 0 = al ras)', t: 'num', min: 0, max: 20, paso: 0.1 }, { k: 'techo', n: 'Del piso al techo (m, 0 = sin techo)', t: 'num', min: 0, max: 8, paso: 0.1 }, { k: 'cada', n: 'Una columna cada (m)', t: 'num', min: 2, max: 20, paso: 0.5 }, { k: 'piso', n: 'Color del piso', t: 'color' }, F.color('Color de losa y columnas'), { k: 'baranda', n: 'Con baranda', t: 'bool' }, { k: 'puerta', n: 'Puerta de vidrio', t: 'sel', ops: [['', 'Sin puerta'], ['a', 'En la punta donde se empezó'], ['b', 'En la otra punta'], ['ab', 'En las dos puntas']] }],
    armar(p) { const g = new THREE.Group(), P = p.pts || []; if (P.length < 2) return g; const os = oscuro(), osc = c => os ? mix(c, '#000', 0.4) : c, H = Math.max(0, +p.alto || 0), T = +p.techo > 0 ? H + +p.techo : 0, w = p.ancho / 2, DS = { side: THREE.DoubleSide };
      const mP = mat(osc(p.piso), { roughness: 0.55, ...DS }), mL = mat(osc(p.color), { roughness: 0.9, ...DS }), mB = mat(osc('#dfe1dc'), { roughness: 0.4, metalness: 0.25 }), mN = mat('#17191b', { roughness: 0.4, metalness: 0.4 }), mV = mat(os ? '#ffe2b0' : '#3b4a52', { roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.55, emissive: os ? '#ffcf8a' : '#000000', emissiveIntensity: os ? 0.5 : 0 });
      const losa = (y0, y1, an, m, md = m) => { g.add(sombra(new THREE.Mesh(cinta(P, an, y1), m))); g.add(sombra(new THREE.Mesh(cinta(P, an, y0), md))); for (const s of [-1, 1]) g.add(sombra(new THREE.Mesh(cintaVertical(offset(P, s * an / 2), y1 - y0, (y0 + y1) / 2), mL))); };
      losa(Math.max(0.02, H - 0.24), H + 0.03, p.ancho, mP, mL); if (T) losa(T, T + 0.24, p.ancho + 0.7, mL);
      const col = [], pos = [], cano = []; for (const s of [-1, 1]) { const L = offset(P, s * (w - 0.12)); if (T || H > 0.6) for (const [x, z] of aLoLargo(L, +p.cada || 5.5)) col.push([x, (T || H) / 2, z, 0, 0.34, T || H, 0.34]);
        if (p.baranda) { for (const [x, z] of aLoLargo(L, 1.6)) pos.push([x, H + 0.48, z, 0, 0.045, 0.96, 0.045]); for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(b[0] - a[0], b[1] - a[1]); for (const [y, q] of [[0.96, 0.065], [0.64, 0.04], [0.32, 0.04]]) cano.push([(a[0] + b[0]) / 2, H + y, (a[1] + b[1]) / 2, r, q, q, d]); } } }
      if (col.length) lote(g, CIL24, mL, col); if (pos.length) lote(g, CIL, mB, pos); if (cano.length) lote(g, CILX, mB, cano);
      const puerta = (a, b) => { const k = new THREE.Group(), h = Math.min(2.5, T ? +p.techo : 2.5); for (const [x0, x1, y0, y1] of [[-w, w, h - 0.12, h], [-w, w, 0, 0.12], [-w, -w + 0.1, 0, h], [w - 0.1, w, 0, h], [-0.06, 0.06, 0, h], [0, w, 1, 1.12]]) caja(k, x0, y0, 0, x1, y1, 0.1, mN); caja(k, -w, 0.1, 0.04, w, h - 0.1, 0.06, mV, false); k.position.set(a[0], H + 0.03, a[1]); k.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); g.add(k); };
      if (/a/.test(p.puerta || '')) puerta(P[0], P[1]); if (/b/.test(p.puerta || '')) puerta(P[P.length - 1], P[P.length - 2]); return g; } },
  puente: { n: 'Puente o viaducto', g: 'Terreno', forma: 'linea', capa: 'base', etiqueta: p => p.nombre,
    def: { ancho: 12, alto: 8, rampaA: 60, rampaB: 60, pilas: 30, carriles: 2, cantero: true, arco: 0, arcoEn: 50, arcoAlto: 40, color: '#c4c8cb', acero: '#f1f3f4' },
    campos: [F.nombre, F.ancho('Ancho (m)', 3, 60), F.alto('Alto de la calzada (m)', 2, 40, 0.5),
      { k: 'rampaA', n: 'Rampa en la punta donde se empezó a dibujar (m, 0 = sin rampa)', t: 'num', min: 0, max: 600, paso: 5 }, { k: 'rampaB', n: 'Rampa en la otra punta (m, 0 = sin rampa)', t: 'num', min: 0, max: 600, paso: 5 },
      { k: 'pilas', n: 'Una pila cada (m)', t: 'num', min: 10, max: 80, paso: 1 }, { k: 'carriles', n: 'Carriles por mano', t: 'num', min: 1, max: 4, paso: 1 }, { k: 'cantero', n: 'Con separador en el medio', t: 'bool' },
      { k: 'arco', n: 'Tramo en arco: largo entre apoyos (m, 0 = sin arco)', t: 'num', min: 0, max: 300, paso: 5 }, { k: 'arcoEn', n: 'Dónde va el arco (% del recorrido)', t: 'num', min: 5, max: 95, paso: 0.5 }, { k: 'arcoAlto', n: 'Alto del arco sobre la calzada (m)', t: 'num', min: 5, max: 90, paso: 1 },
      F.color('Color del hormigón'), { k: 'acero', n: 'Color del arco', t: 'color' }],
    armar(p) { const g = new THREE.Group(), P = (p.pts || []).map(q => [q[0], q[1]]); if (P.length < 2) return g;
      const os = oscuro(), W = Math.max(1.5, p.ancho / 2), H = Math.max(1, +p.alto || 8), DS = THREE.DoubleSide, sua = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
      // el recorrido, con un punto cada 5 m como mucho; en cada punto, hacia dónde va y a qué altura está la calzada
      const S = []; let L = 0;
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 0.01) continue; const n = Math.max(1, Math.ceil(d / 5));
        for (let k = S.length ? 1 : 0; k <= n; k++) S.push({ x: a[0] + (b[0] - a[0]) * k / n, z: a[1] + (b[1] - a[1]) * k / n, s: L + d * k / n }); L += d; }
      if (S.length < 2) return g;
      S.forEach((q, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l;
        q.h = H * Math.min(p.rampaA > 0 ? sua(q.s / p.rampaA) : 1, p.rampaB > 0 ? sua((L - q.s) / p.rampaB) : 1); });
      const en = s => { let i = 0; while (i < S.length - 2 && S[i + 1].s < s) i++; const a = S[i], b = S[i + 1], t = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1))); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: a.h + (b.h - a.h) * t, tx: a.tx, tz: a.tz }; };
      // una viga que sigue el recorrido: entre dos corrimientos al costado y entre dos alturas. Con eso se arma todo lo que es largo
      const B = {}, CARAS = [3, 2, 6, 3, 6, 7, 0, 4, 5, 0, 5, 1, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2, 0, 1, 2, 0, 2, 3, 4, 7, 6, 4, 6, 5];
      const tira = (k, o0, o1, y0, y1, cada) => { const b = B[k] || (B[k] = { v: [], ix: [] });
        for (let i = 0; i < S.length - 1; i++) { if (cada && !cada(i)) continue; const q = S[i], r = S[i + 1], n = b.v.length / 3;
          for (const [e, o, y] of [[q, o0, y0(q)], [q, o1, y0(q)], [q, o1, y1(q)], [q, o0, y1(q)], [r, o0, y0(r)], [r, o1, y0(r)], [r, o1, y1(r)], [r, o0, y1(r)]]) b.v.push(e.x - e.tz * o, y, e.z + e.tx * o);
          for (const c of CARAS) b.ix.push(n + c); } };
      const top = q => q.h, abajo = q => q.h < 4.5 ? 0 : q.h - 1.5;   // la rampa va entre muros hasta los 4,5 m; de ahí en más, el tablero sobre pilas
      tira('h', -W, W, abajo, top); tira('a', -W + 0.45, W - 0.45, top, q => q.h + 0.05);
      tira('h', -W, -W + 0.45, top, q => q.h + 0.95); tira('h', W - 0.45, W, top, q => q.h + 0.95);
      const med = p.cantero && W > 5, nc = Math.max(1, p.carriles | 0), c0 = med ? 0.75 : 0, wc = (W - 0.9 - c0) / nc, y5 = q => q.h + 0.05, y7 = q => q.h + 0.075;
      if (med) tira('h', -0.3, 0.3, top, q => q.h + 0.85); else tira('l', -0.07, 0.07, y5, y7);
      for (const sg of [-1, 1]) { tira('l', sg * (W - 0.9) - 0.07, sg * (W - 0.9) + 0.07, y5, y7); if (med) tira('l', sg * c0 - 0.07, sg * c0 + 0.07, y5, y7);
        for (let k = 1; k < nc; k++) tira('l', sg * (c0 + wc * k) - 0.07, sg * (c0 + wc * k) + 0.07, y5, y7, i => i % 3 === 0); }
      // pilas: dos columnas y un dintel (una sola columna si es angosto); debajo del arco no hay
      const A0 = p.arco > 0 ? L * (p.arcoEn ?? 50) / 100 - p.arco / 2 : -1, A1 = p.arco > 0 ? A0 + p.arco : -1, hayArco = p.arco > 0 && A0 > 1 && A1 < L - 1, cajas = [];
      const pila = (s, gr) => { const q = en(s); if (q.h < 4.5) return; const ry = Math.atan2(-q.tz, q.tx);
        for (const o of W > 6.5 ? [-W * 0.52, W * 0.52] : [0]) cajas.push([q.x - q.tz * o, (q.h - 2.6) / 2, q.z + q.tx * o, ry, 1.5 * gr, q.h - 2.6, 1.8 * gr]);
        cajas.push([q.x, q.h - 2.05, q.z, ry, 2.0 * gr, 1.1, W * 1.7]); };
      const np = Math.max(1, Math.round(L / Math.max(10, +p.pilas || 30)));
      for (let k = 0; k <= np; k++) { const s = L * k / np; if (hayArco && s > A0 - 6 && s < A1 + 6) continue; pila(s, 1); }
      if (hayArco) { pila(A0, 1.6); pila(A1, 1.6);
        // el arco: una viga cajón que sigue una parábola, derecha de apoyo a apoyo, con las péndolas que cuelgan la calzada
        const a = en(A0), b = en(A1), fl = Math.max(5, +p.arcoAlto || 40), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, n = 32, ar = B.ar = { v: [], ix: [] }, pe = [];
        const pt = t => [a.x + dx * t, a.h + (b.h - a.h) * t + 0.4 + fl * 4 * t * (1 - t), a.z + dz * t];
        for (let i = 0; i < n; i++) { const k = ar.v.length / 3; for (const c of [pt(i / n), pt((i + 1) / n)]) for (const [o, y] of [[-1.1, -1.2], [1.1, -1.2], [1.1, 1.2], [-1.1, 1.2]]) ar.v.push(c[0] - uz * o, c[1] + y, c[2] + ux * o); for (const c of CARAS) ar.ix.push(k + c); }
        for (let i = 2; i < n - 1; i++) { const c = pt(i / n), y0 = a.h + (b.h - a.h) * i / n + 0.8; if (c[1] - 1.2 - y0 > 1.5) pe.push([c[0], (c[1] - 1.2 + y0) / 2, c[2], 0, 0.24, c[1] - 1.2 - y0, 0.24]); }
        lote(g, CAJA, mat(os ? '#8b9096' : (p.acero || '#f1f3f4'), { roughness: 0.4, metalness: 0.35 }), pe); }
      const M = { h: mat(os ? '#6c7176' : (p.color || '#c4c8cb'), { roughness: 0.9, side: DS }), a: mat(os ? '#2b3036' : '#62686e', { roughness: 0.95, side: DS }), l: mat(os ? '#b8bcc0' : '#f4f5f3', { roughness: 0.7, side: DS }), ar: mat(os ? '#8b9096' : (p.acero || '#f1f3f4'), { roughness: 0.4, metalness: 0.35, side: DS }) };
      for (const k in B) { if (!B[k].v.length) continue; let geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(B[k].v, 3)); geo.setIndex(B[k].ix); geo = geo.toNonIndexed(); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, M[k]); m.userData.noChoca = true; g.add(sombra(m, k === 'h' || k === 'ar')); }
      const lp = lote(g, CAJA, mat(os ? '#6c7176' : (p.color || '#c4c8cb'), { roughness: 0.9 }), cajas); if (lp) lp.userData.noChoca = true;
      return g; } },
  // ---------- torre vidriada: el edificio alto que se reconoce de lejos. En «vela», la espalda es recta, el frente es curvo y el remate sube de una punta a la otra ----------
  torre: { n: 'Torre vidriada', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre,
    def: { ancho: 40, fondo: 30, alto: 120, forma: 'vela', vidrio: '#86a9bd', estructura: '#e7eaec', antena: 0 },
    campos: [F.nombre, F.ancho('Frente (m)', 8, 120), F.fondo('Fondo (m)', 8, 120), F.alto('Alto (m)', 20, 400, 1), { k: 'forma', n: 'Forma', t: 'sel', ops: [['vela', 'Vela (frente curvo y remate inclinado)'], ['prisma', 'Prisma recto']] },
      { k: 'vidrio', n: 'Color del vidrio', t: 'color' }, { k: 'estructura', n: 'Color de la estructura', t: 'color' }, { k: 'antena', n: 'Mástil arriba (m, 0 = sin mástil)', t: 'num', min: 0, max: 80, paso: 1 }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), a = Math.max(3, p.ancho / 2), f = Math.max(3, +p.fondo || 30), H = Math.max(6, +p.alto || 120), vela = p.forma !== 'prisma', C = [];
      if (vela) for (let i = 0; i <= 36; i++) { const t = Math.PI * i / 36; C.push([a * Math.cos(t), -f / 2 + f * Math.sin(t)]); } else C.push([a, -f / 2], [a, f / 2], [-a, f / 2], [-a, -f / 2]);
      const tope = x => vela ? H * (0.68 + 0.32 * Math.pow((x + a) / (2 * a), 1.7)) : H, v = [], uv = [], ix = [], n = C.length; let per = 0;
      for (let i = 0; i < n; i++) { const c = C[i], d = C[(i + 1) % n], l = Math.hypot(d[0] - c[0], d[1] - c[1]), k = v.length / 3, h0 = tope(c[0]), h1 = tope(d[0]);
        v.push(c[0], 0, c[1], d[0], 0, d[1], d[0], h1, d[1], c[0], h0, c[1]); uv.push(per / 3.2, 0, (per + l) / 3.2, 0, (per + l) / 3.2, h1 / 3.9, per / 3.2, h0 / 3.9); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); per += l; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
      g.add(sombra(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: os ? mix(p.vidrio, '#000', 0.45) : p.vidrio, map: texVidrio(), roughness: 0.3, metalness: 0.25, side: THREE.DoubleSide }))));
      // el remate: una tapa que sigue la pendiente
      const tv = [0, tope(0), vela ? -f * 0.12 : 0], ti = []; for (const c of C) tv.push(c[0], tope(c[0]), c[1]); for (let i = 0; i < n; i++) ti.push(0, 1 + i, 1 + (i + 1) % n);
      const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3)); tg.setIndex(ti); tg.computeVertexNormals(); const me = mat(os ? mix(p.estructura, '#000', 0.45) : p.estructura, { roughness: 0.7, side: THREE.DoubleSide }); g.add(sombra(new THREE.Mesh(tg, me)));
      // la espalda: el núcleo de hormigón, que asoma arriba, y el mástil
      if (vela) caja(g, a * 0.12, 0, -f / 2 - 2.4, a * 0.78, H + 4, -f / 2 + 0.8, me); caja(g, -a - 1.5, 0, -f / 2 - 1.5, a + 1.5, 0.6, f / 2 + 1.5, me);
      if (p.antena > 0) caja(g, (vela ? a * 0.45 : 0) - 0.35, vela ? H + 4 : H, (vela ? -f / 2 - 0.8 : 0) - 0.35, (vela ? a * 0.45 : 0) + 0.35, (vela ? H + 4 : H) + p.antena, (vela ? -f / 2 - 0.8 : 0) + 0.35, mat(os ? '#9aa0a6' : '#f3f4f5', { metalness: 0.4, roughness: 0.4 }));
      return g; } },
  // ---------- control de camiones: los carriles de una entrada, cada uno con su isleta, su caseta, su barrera y, si lleva, su balanza, bajo un techo ----------
  control: { n: 'Control de camiones (carriles con caseta, barrera y balanza)', g: 'Logística', forma: 'punto', capa: 'logistica', etiqueta: p => p.nombre,
    def: { carriles: 4, paso: 6.6, largo: 42, alto: 6.4, techo: true, casetas: true, barreras: true, balanzas: true, color: '#e9ecee', cartel: '' },
    campos: [F.nombre, { k: 'carriles', n: 'Carriles', t: 'num', min: 1, max: 16, paso: 1 }, { k: 'paso', n: 'Ancho de cada carril con su isleta (m)', t: 'num', min: 4.5, max: 12, paso: 0.1 }, { k: 'largo', n: 'Largo (m)', t: 'num', min: 8, max: 120, paso: 1 }, F.alto('Alto libre del techo (m)', 4, 12, 0.1),
      { k: 'techo', n: 'Con techo', t: 'bool' }, { k: 'casetas', n: 'Con casetas', t: 'bool' }, { k: 'barreras', n: 'Con barreras', t: 'bool' }, { k: 'balanzas', n: 'Con balanza en cada carril', t: 'bool' }, { k: 'cartel', n: 'Texto del cartel (vacío = sin cartel)', t: 'txt' }, F.color('Color del techo'), F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), n = Math.max(1, p.carriles | 0), ps = Math.max(4.5, +p.paso || 6.6), L = Math.max(8, +p.largo || 42) / 2, Hh = Math.max(4, +p.alto || 6.4), z0 = -n * ps / 2, I = Math.min(L * 0.72, L - 2);
      const hor = mat(os ? '#5a6066' : '#b9bbb6', { roughness: 0.95 }), am = mat(os ? '#8a6f1a' : '#f0b429', { roughness: 0.6 }), ac = mat(os ? '#6d737a' : '#9aa1a8', { metalness: 0.4, roughness: 0.5 }), te = mat(os ? mix(p.color, '#000', 0.45) : p.color, { roughness: 0.6, metalness: 0.2 });
      for (let i = 0; i <= n; i++) { const z = z0 + i * ps;   // una isleta a cada lado de cada carril
        caja(g, -I, 0, z - 0.8, I, 0.22, z + 0.8, hor); caja(g, -I - 0.6, 0, z - 0.8, -I, 0.95, z + 0.8, am); caja(g, I, 0, z - 0.8, I + 0.6, 0.95, z + 0.8, am);
        if (p.techo) for (const x of [-I * 0.75, I * 0.75]) caja(g, x - 0.2, 0.22, z - 0.2, x + 0.2, Hh, z + 0.2, ac);
        if (i === n) break;
        if (p.casetas) { const c = caseta({ ...TIPOS.caseta.def, ancho: 2.6, fondo: 1.4, alto: 2.5 }); c.position.set(-I * 0.1, 0.22, z); g.add(c); }
        if (p.barreras) { const b = TIPOS.barrera.armar({ ...TIPOS.barrera.def, estilo: 'brazo', ancho: ps - 2.2 }); b.position.set(I * 0.45, 0.22, z + 0.55); b.rotation.y = -Math.PI / 2; g.add(b); }
        if (p.balanzas) { const b = TIPOS.balanza.armar({ ...TIPOS.balanza.def, largo: Math.min(22, I * 1.7), ancho: Math.min(3.4, ps - 2.6), guias: 'no' }); b.position.set(-I * 0.05, 0, z + ps / 2); g.add(b); } }
      if (p.techo) { caja(g, -I * 0.92, Hh, z0 - 1.6, I * 0.92, Hh + 0.55, -z0 + 1.6, te); caja(g, -I * 0.92 - 0.15, Hh - 0.35, z0 - 1.6, -I * 0.92, Hh + 0.9, -z0 + 1.6, te); caja(g, I * 0.92, Hh - 0.35, z0 - 1.6, I * 0.92 + 0.15, Hh + 0.9, -z0 + 1.6, te); }
      if (p.cartel) { const an = Math.min(n * ps * 0.8, Math.max(8, String(p.cartel).length * 1.1)), m = new THREE.MeshStandardMaterial({ map: textoTex(p.cartel, '#0f4c81', '#ffffff', 1024, Math.round(1024 * 1.8 / an)), roughness: 0.6 }), y = p.techo ? Hh + 0.9 : 5.2;
        if (!p.techo) for (const z of [-an / 2 + 0.3, an / 2 - 0.3]) caja(g, -I - 1.2, 0, z - 0.12, -I - 0.96, y, z + 0.12, ac);
        const k = new THREE.Mesh(CAJA, m); k.scale.set(0.16, 1.8, an); k.position.set(p.techo ? -I * 0.92 - 0.24 : -I - 1.08, y + 0.9, 0); g.add(sombra(k)); }
      return g; } },
  // ---------- andén de reefers: las pasarelas de acero con las tomas de corriente, una por cada contenedor de alto, y la escalera en una punta ----------
  anden: { n: 'Andén de reefers (pasarelas con tomas)', g: 'Puerto', forma: 'punto', capa: 'logistica', etiqueta: p => p.nombre,
    def: { largo: 30, niveles: 4, ancho: 1.5, color: '#d6dadd' },
    campos: [F.nombre, { k: 'largo', n: 'Largo (m)', t: 'num', min: 4, max: 300, paso: 0.5 }, { k: 'niveles', n: 'Niveles (contenedores de alto)', t: 'num', min: 1, max: 7, paso: 1 }, F.ancho('Ancho de la pasarela (m)', 1, 4), F.color('Color'), F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), L = Math.max(4, +p.largo || 30) / 2, w = Math.max(1, +p.ancho || 1.5) / 2, nv = Math.max(1, p.niveles | 0), HC = 2.9, np = Math.max(1, Math.round(2 * L / 6)), dx = 2 * L / np;
      const ac = mat(os ? mix(p.color, '#000', 0.45) : p.color, { metalness: 0.45, roughness: 0.5 }), pi = mat(os ? '#3a4046' : '#8f979e', { metalness: 0.5, roughness: 0.6 }), am = mat(os ? '#8a6f1a' : '#f0b429', { roughness: 0.6 }), az = mat(os ? '#24405c' : '#2d6da3', { roughness: 0.5 });
      const postes = [], pisos = [], bar = [], tomas = [], top = (nv - 1) * HC + 1.1;
      for (let i = 0; i <= np; i++) for (const z of [-w, w]) postes.push([-L + i * dx, top / 2, z, 0, 0.14, top, 0.14]);
      for (let k = 1; k < nv; k++) { pisos.push([-1.95, k * HC, 0, 0, 2 * L - 3.9, 0.08, 2 * w]); for (const z of [-w, w]) { bar.push([0, k * HC + 1.05, z, 0, 2 * L, 0.06, 0.06]); bar.push([0, k * HC + 0.55, z, 0, 2 * L, 0.04, 0.04]); } }
      for (let k = 0; k < nv; k++) for (let x = -L + 1.4; x < L - 4.2; x += 2.8) for (const z of [-w - 0.12, w + 0.12]) tomas.push([x, k * HC + 1.25, z, 0, 0.5, 0.42, 0.2]);
      lote(g, CAJA, pi, postes); lote(g, CAJA, ac, pisos); lote(g, CAJA, am, bar); lote(g, CAJA, az, tomas);
      // la escalera va por dentro, en la punta +x: un tramo por nivel, en zigzag dentro de la estructura, con descanso en cada piso
      if (nv > 1) { const e0 = L - 3.9, e1 = L - 0.2, run = e1 - e0 - 0.7, ang = Math.atan2(HC, run);
        for (let k = 0; k < nv - 1; k++) { const sube = k % 2 ? -1 : 1, xa = sube > 0 ? e0 + 0.35 : e1 - 0.35, xb = xa + sube * run, e = new THREE.Mesh(CAJA, ac);
          e.scale.set(Math.hypot(run, HC), 0.1, 2 * w - 0.3); e.position.set((xa + xb) / 2, k * HC + HC / 2, 0); e.rotation.z = sube * ang; g.add(sombra(e));
          for (let q = 1; q < 8; q++) { const t = q / 8; caja(g, xa + (xb - xa) * t - 0.12, k * HC + HC * t - 0.02, -w + 0.2, xa + (xb - xa) * t + 0.12, k * HC + HC * t + 0.03, w - 0.2, pi); }
          const xd = sube > 0 ? e1 - 0.35 : e0 + 0.35; caja(g, xd - 0.35, (k + 1) * HC - 0.04, -w, xd + 0.35, (k + 1) * HC + 0.04, w, ac); }
        caja(g, e0 - 0.05, 0, -w, e0 + 0.05, top, w, pi); }
      return g; } },
  // ---------- vía de tren: balasto, durmientes y los dos rieles, una o varias vías paralelas ----------
  via: { n: 'Vía de tren', g: 'Terreno', forma: 'linea', capa: 'base', etiqueta: p => p.nombre, def: { vias: 1, sep: 4.5, balasto: true },
    campos: [F.nombre, { k: 'vias', n: 'Cantidad de vías', t: 'num', min: 1, max: 6, paso: 1 }, { k: 'sep', n: 'Distancia entre vías (m)', t: 'num', min: 3.5, max: 8, paso: 0.1 }, { k: 'balasto', n: 'Con balasto (piedra); sin balasto es vía embutida en el piso', t: 'bool' }],
    armar(p) { const g = new THREE.Group(), P = (p.pts || []).map(q => [q[0], q[1]]); if (P.length < 2) return g; const os = oscuro(), nv = Math.max(1, p.vias | 0), sep = Math.max(3.5, +p.sep || 4.5), DS = THREE.DoubleSide, bal = p.balasto !== false;
      const S = []; let L = 0;
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 0.01) continue; const n = Math.max(1, Math.ceil(d / 4));
        for (let k = S.length ? 1 : 0; k <= n; k++) S.push({ x: a[0] + (b[0] - a[0]) * k / n, z: a[1] + (b[1] - a[1]) * k / n, s: L + d * k / n }); L += d; }
      if (S.length < 2) return g;
      S.forEach((q, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; });
      const B = { b: { v: [], ix: [] }, r: { v: [], ix: [] } }, CARAS = [3, 2, 6, 3, 6, 7, 0, 4, 5, 0, 5, 1, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2];
      const tira = (k, o0, o1, y0, y1, a0, a1) => { const b = B[k]; for (let i = 0; i < S.length - 1; i++) { const q = S[i], r = S[i + 1], n = b.v.length / 3;
          for (const [e, o, y] of [[q, o0 - a0, y0], [q, o1 + a0, y0], [q, o1, y1], [q, o0, y1], [r, o0 - a0, y0], [r, o1 + a0, y0], [r, o1, y1], [r, o0, y1]]) b.v.push(e.x - e.tz * o, y, e.z + e.tx * o);
          for (const c of CARAS) b.ix.push(n + c); } };
      const ys = bal ? 0.42 : 0.04, dur = [];
      for (let t = 0; t < nv; t++) { const o = (t - (nv - 1) / 2) * sep;
        if (bal) tira('b', o - 1.55, o + 1.55, 0.02, ys - 0.12, 0.9);
        for (const sg of [-1, 1]) tira('r', o + sg * 0.717 - 0.04, o + sg * 0.717 + 0.04, ys, ys + 0.17, 0);
        for (let s = 0.3; s < L; s += 0.65) { let i = 0; while (i < S.length - 2 && S[i + 1].s < s) i++; const a = S[i], b = S[i + 1], f = (s - a.s) / ((b.s - a.s) || 1), x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
          dur.push([x - a.tz * o, ys - 0.05, z + a.tx * o, Math.atan2(-a.tz, a.tx) + Math.PI / 2, 2.6, 0.16, 0.26]); } }
      const M = { b: mat(os ? '#4a4c4e' : '#8d8a84', { roughness: 1, side: DS }), r: mat(os ? '#8e959b' : '#b8bec4', { metalness: 0.7, roughness: 0.35, side: DS }) };
      for (const k in B) { if (!B[k].v.length) continue; let geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(B[k].v, 3)); geo.setIndex(B[k].ix); geo = geo.toNonIndexed(); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, M[k]); m.userData.noChoca = true; g.add(sombra(m, false)); }
      const ld = lote(g, CAJA, mat(os ? '#3e3a36' : (bal ? '#6f6a63' : '#7b7772'), { roughness: 0.95 }), dur, false); if (ld) ld.userData.noChoca = true;
      return g; } },
  // ---------- puesto de carga: el lugar donde un camión se para a cargar o descargar (bajo una grúa, al lado de una pila, en un depósito). Los camiones del tránsito vienen, esperan y siguen de largo ----------
  carga: { n: 'Puesto de carga de camión', g: 'Logística', forma: 'punto', capa: 'logistica', etiqueta: p => p.nombre, def: { largo: 20, ancho: 3.6, pintado: true },
    campos: [F.nombre, { k: 'largo', n: 'Largo (m)', t: 'num', min: 8, max: 40, paso: 0.5 }, F.ancho('Ancho (m)', 2.5, 6), { k: 'pintado', n: 'Marcado en el piso', t: 'bool' }, F.r],
    armar(p) { const g = new THREE.Group(); if (!p.pintado) return g; const os = oscuro(), m = mat(os ? '#8a7a40' : '#F2D46B', { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -8 }), L = p.largo / 2, W = p.ancho / 2, y = 0.045;
      lote(g, CAJA, m, [[0, y, -W, 0, 2 * L, 0.012, 0.15], [0, y, W, 0, 2 * L, 0.012, 0.15], [-L, y, 0, 0, 0.15, 0.012, 2 * W], [L, y, 0, 0, 0.15, 0.012, 2 * W], [L - 2.2, y, -0.55, -0.6, 1.6, 0.012, 0.15], [L - 2.2, y, 0.55, 0.6, 1.6, 0.012, 0.15]], false); return g; } },
  // ---------- camino peatonal pintado: franja verde con bordes amarillos; si se prende «operarios», caminan por acá ----------
  peatonal: { n: 'Camino peatonal pintado', g: 'Terreno', forma: 'linea', capa: 'base', etiqueta: p => p.nombre, def: { ancho: 1.6, operarios: true },
    campos: [F.nombre, F.ancho('Ancho (m)', 0.8, 4), { k: 'operarios', n: 'Operarios caminando (se ven con el tránsito prendido)', t: 'bool' }],
    armar(p) { const g = new THREE.Group(), P = (p.pts || []).map(q => [q[0], q[1]]); if (P.length < 2) return g; const os = oscuro(), w = Math.max(0.8, +p.ancho || 1.6), po = f => ({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f + 1 });
      const a = new THREE.Mesh(cinta(P, w + 0.3, 0.05), mat(os ? '#8a7a40' : '#E5C35A', po(-9))), b = new THREE.Mesh(cinta(P, w, 0.055), mat(os ? '#27463a' : '#4f8f6b', po(-11)));
      a.receiveShadow = b.receiveShadow = true; a.userData.noChoca = b.userData.noChoca = true; g.add(a, b); return g; } },
  // ---------- antena: torre reticulada triangular (de piso o sobre un techo) con antenas de panel, platos de enlace y baliza ----------
  antena: { n: 'Antena (torre reticulada)', g: 'Construcción', forma: 'punto', capa: 'base', etiqueta: p => p.nombre, def: { alto: 24, base: 0, lado: 1.6, paneles: 6, platos: 2, color: '#d9dcdf', franjas: false },
    campos: [F.nombre, F.alto('Alto de la torre (m)', 4, 120, 0.5), { k: 'base', n: 'Altura donde apoya (m; 0 = en el piso, sobre un techo = alto del techo)', t: 'num', min: 0, max: 80, paso: 0.1 }, { k: 'lado', n: 'Ancho de la base (m)', t: 'num', min: 0.4, max: 8, paso: 0.1 },
      { k: 'paneles', n: 'Antenas de panel', t: 'num', min: 0, max: 12, paso: 1 }, { k: 'platos', n: 'Antenas plato (enlaces)', t: 'num', min: 0, max: 6, paso: 1 }, F.color('Color'), { k: 'franjas', n: 'Franjas rojas y blancas (balizamiento)', t: 'bool' }, F.r],
    armar(p) { const g = new THREE.Group(), os = oscuro(), H = Math.max(4, +p.alto || 24), y0 = Math.max(0, +p.base || 0), r0 = Math.max(0.25, (+p.lado || 1.6) * 0.58), r1 = Math.max(0.2, r0 * 0.45), _a = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0);
      const M1 = mat(os ? '#7b838a' : (p.color || '#d9dcdf'), { metalness: 0.55, roughness: 0.4 }), M2 = mat(os ? '#7a2b25' : '#c8402e', { metalness: 0.4, roughness: 0.5 });
      const vara = (a, b, r, m) => { _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _a.length(); if (L < 0.01) return; const k = new THREE.Mesh(CAJA, m); k.scale.set(r * 2, L, r * 2); k.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); k.quaternion.setFromUnitVectors(_u, _a.normalize()); g.add(sombra(k)); };
      const pt = (i, y) => { const t = (y - y0) / H, r = r0 + (r1 - r0) * t, a = Math.PI / 2 + i * 2 * Math.PI / 3; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, paso = Math.max(1.5, Math.min(3, H / 10));
      for (let y = y0; y < y0 + H - 0.01; y += paso) { const yb = Math.min(y0 + H, y + paso), m = p.franjas && Math.floor((y - y0) / (H / 7)) % 2 === 0 ? M2 : M1;
        for (let i = 0; i < 3; i++) { vara(pt(i, y), pt(i, yb), 0.06, m); vara(pt(i, y), pt((i + 1) % 3, yb), 0.025, m); vara(pt(i, yb), pt((i + 1) % 3, yb), 0.025, m); } }
      const yt = y0 + H, mp = mat(os ? '#9aa0a6' : '#eef0f1', { roughness: 0.5 }), n = Math.max(0, p.paneles | 0);
      for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, k = new THREE.Mesh(CAJA, mp); k.scale.set(0.12, 1.6, 0.32); k.position.set(Math.cos(a) * (r1 + 0.35), yt - 1.3, Math.sin(a) * (r1 + 0.35)); k.rotation.y = -a; g.add(sombra(k)); }
      for (let i = 0; i < (p.platos | 0); i++) { const a = 0.7 + i * 2.1, k = new THREE.Mesh(CIL, mp); k.scale.set(1.1, 0.35, 1.1); k.rotation.z = Math.PI / 2; k.rotation.y = -a; k.position.set(Math.cos(a) * (r0 * 0.75 + 0.4), y0 + H * (0.55 + 0.12 * i), Math.sin(a) * (r0 * 0.75 + 0.4)); g.add(sombra(k)); }
      vara([0, yt, 0], [0, yt + 2.5, 0], 0.05, M1); const lb = new THREE.Mesh(BOLA, mat('#ff3b2f', { emissive: '#ff2a1a', emissiveIntensity: os ? 2 : 0.6 })); lb.scale.setScalar(0.3); lb.position.y = yt + 2.6; g.add(lb);
      if (os) brillo(g, 0, yt + 2.6, 0, 1.5, '#ff4a3a', 0.8); return g; } },
  volumen: { n: 'Edificio por contorno', g: 'Construcción', forma: 'area', capa: 'base', etiqueta: p => p.nombre, def: { alto: 9, color: '#e4e8eb', techo: '#c9ced2', fachada: 'lisa' },
    campos: [F.nombre, F.alto('Alto (m)', 2, 150, 0.5), F.color('Color de las paredes'), { k: 'techo', n: 'Color del techo', t: 'color' }, { k: 'fachada', n: 'Fachada', t: 'sel', ops: [['lisa', 'Lisa'], ['ventanas', 'Con ventanas'], ['chapa', 'De chapa']] }],
    armar(p) { const g = new THREE.Group(), os = oscuro(), P = (p.pts || []).map(q => [q[0], q[1]]); if (P.length < 3) return g; const h = Math.max(1, +p.alto || 9), DS = THREE.DoubleSide, tinte = os ? '#59606a' : '#ffffff', ch = p.fachada === 'chapa';
      const G = prismas([{ P, y0: 0, y1: h, color: p.color || '#e4e8eb', techo: p.techo || p.color || '#c9ced2' }]);
      const a = new THREE.Mesh(G.tapas, new THREE.MeshStandardMaterial({ vertexColors: true, color: tinte, roughness: 0.82, side: DS })), b = new THREE.Mesh(G.paredes, new THREE.MeshStandardMaterial({ vertexColors: true, color: tinte, roughness: ch ? 0.6 : 0.88, metalness: ch ? 0.25 : 0, side: DS, map: p.fachada === 'ventanas' ? texVentanas('v') : ch ? texVentanas('c') : null }));
      g.add(sombra(a), sombra(b)); a.userData.noChoca = b.userData.noChoca = true;
      g.userData.segs = P.map((q, i) => { const r = P[(i + 1) % P.length]; return [q[0], q[1], r[0], r[1], 0.15, 0, h]; }); return g; } },
  vehiculo: { n: 'Vehículo', g: 'Personas y vehículos', forma: 'punto', capa: 'logistica', def: { modelo: 'suv', color: '' },
    campos: [F.nombre, { k: 'modelo', n: 'Modelo', t: 'sel', ops: [['suv', 'SUV'], ['eq7', 'Chery eQ7'], ['toro', 'Pickup (Fiat Toro)'], ['fiorino', 'Furgón chico (Fiorino)'], ['bipper', 'Utilitario (Bipper)']] }, { k: 'color', n: 'Color', t: 'color' }, { k: 'luces', n: 'Luces prendidas (está andando)', t: 'bool' }, F.r],
    armar(p, ctx) { const g = new THREE.Group(), c = mat(p.color || '#c9ced2', { roughness: 0.35, metalness: 0.4 }); caja(g, -2.2, 0.35, -0.9, 2.2, 1.1, 0.9, c); caja(g, -1.2, 1.1, -0.82, 1.0, 1.6, 0.82, mat('#2c3e4f', { roughness: 0.1, metalness: 0.6 }));
      ctx && ctx.glb && ctx.glb('vehiculos', p.modelo, g, p.color); return g; } },
  persona: { n: 'Persona', g: 'Personas y vehículos', forma: 'punto', capa: 'logistica', etiqueta: p => p.cartel ? p.nombre : '', def: { modelo: 'tec-h-epp' },
    campos: [F.nombre, { k: 'modelo', n: 'Cómo es', t: 'sel', ops: [['tec-h-epp', 'Técnico con casco y chaleco'], ['tec-h', 'Técnico con mameluco'], ['of-h', 'Oficina (hombre)'], ['of-h2', 'Oficina (hombre con suéter)'], ['of-m', 'Oficina (mujer)'], ['of-m2', 'Oficina (mujer con suéter)'], ['of-h5', 'Oficina (hombre, chomba y cargo)'], ['of-h6', 'Oficina (hombre, camisa a rayas)'], ['of-h7', 'Oficina (hombre, remera y pantalón de vestir)'], ['of-m5', 'Oficina (mujer, remera y jean)'], ['of-m6', 'Oficina (mujer, remera y botas)'], ['of-m7', 'Oficina (mujer, blusa y pollera)']] }, { k: 'pose', n: 'Postura', t: 'sel', ops: [['', 'Parada'], ['sentado', 'Sentada (en su puesto)']] }, F.r],
    armar(p, ctx) { const g = new THREE.Group(); g.userData.pose = p.pose || ''; cil(g, 0, 0, 0, 0.22, 1.45, mat('#3b5b7a')); const k = new THREE.Mesh(BOLA, mat('#e0b493')); k.scale.setScalar(0.26); k.position.y = 1.62; g.add(sombra(k)); ctx && ctx.glb && ctx.glb('avatares', p.modelo, g, null, p.id); return g; } },

  // equipos (Ondi). y = altura de montaje; uid = vínculo con el equipo real de la app (UniFi, Meraki o cargado a mano)
  camara: { n: 'Cámara', g: 'Equipos', forma: 'punto', capa: 'equipos', equipo: 'cam', ondi: 'camara', etiqueta: p => p.nombre, def: { y: 6, alcance: 25, clase: 'bullet' },
    campos: [...EQ_CAMPOS.slice(0, 1), { k: 'clase', n: 'Modelo de cámara', t: 'sel', ops: CAMARAS }, ...EQ_CAMPOS.slice(1, 7), MONT, BASE, { k: 'inclina', n: 'Inclinación (°)', t: 'num', min: 0, max: 80, paso: 1 }, { k: 'alcance', n: 'Alcance (m)', t: 'num', min: 0, max: 200, paso: 1 }, { k: 'apertura', n: 'Apertura (°)', t: 'num', min: 10, max: 360, paso: 5 }, EQ_CAMPOS[7]],
    variantes: CAMARAS.map(([clase, n]) => ({ n: 'Cámara ' + n.replace(/ \(.*/, '').toLowerCase().replace('ptz', 'PTZ'), o: { clase } })),
    armar: equipo((g, p, ec, mont) => { const c = p.clase || 'bullet'; if (c === 'domo' || c === 'ptz') camDomo(g, p, ec, mont, c === 'ptz'); else if (c === 'ojo') camOjo(g, p, ec, mont); else if (c === 'torreta') camTorreta(g, p, ec, mont); else if (c === 'multisensor') camMulti(g, p, ec, mont); else if (c === 'cubo') camCubo(g, p, ec, mont); else camBullet(g, p, ec, mont, c); campoVision(g, p, ec); }) },
  ap: { n: 'Wi-Fi (punto de acceso)', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'ap', equipo: 'ap', etiqueta: p => p.nombre, def: { y: 8, clase: 'techo' },
    campos: [...EQ_CAMPOS.slice(0, 1), { k: 'clase', n: 'Tipo', t: 'sel', ops: [['techo', 'De techo o pared (disco)'], ['exterior', 'De exterior (antenas)'], ['enlace', 'Enlace punto a punto (antena plato)']] }, ...EQ_CAMPOS.slice(1)],
    variantes: [{ n: 'Wi-Fi de techo', o: { clase: 'techo' } }, { n: 'Wi-Fi de exterior', o: { clase: 'exterior', y: 6 } }, { n: 'Enlace punto a punto', o: { clase: 'enlace', y: 10 } }],
    armar: equipo((g, p, ec, mont) => { if (p.clase === 'exterior' || p.clase === 'enlace') { apExterior(g, p, ec, mont); return; } const k = new THREE.Group(); g.add(k); if (mont !== 'techo') { k.rotation.x = Math.PI / 2; k.position.z = mont === 'pared' ? 0.045 : 0.1; caja(g, -0.1, -0.1, mont === 'pared' ? -0.03 : 0.02, 0.1, 0.1, mont === 'pared' ? 0.01 : 0.07, blanco()); }
      malla(k, CIL24, blanco(), 0, 0, 0, 0.58, 0.07, 0.58); const r = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 6, 28).rotateX(Math.PI / 2), led(ec)); r.position.y = mont !== 'techo' ? 0.04 : -0.04; k.add(r); }) },
  // switch: de escritorio, de rack (24 o 48 bocas, 1U), industrial de riel DIN o en caja de exterior; la cantidad de bocas se ve en el frente
  switch: { n: 'Switch', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'switch', equipo: 'sw', etiqueta: p => p.nombre, def: { y: 1.5, clase: 'escritorio', bocas: 8 },
    campos: [...EQ_CAMPOS.slice(0, 1), { k: 'clase', n: 'Tipo de switch', t: 'sel', ops: SWITCHES }, { k: 'bocas', n: 'Bocas', t: 'num', min: 4, max: 52, paso: 1 }, ...EQ_CAMPOS.slice(1)],
    variantes: [{ n: 'Switch de escritorio (8 bocas)', o: { clase: 'escritorio', bocas: 8 } }, { n: 'Switch de rack 24 bocas', o: { clase: 'rack', bocas: 24, y: 1.2 } }, { n: 'Switch de rack 48 bocas', o: { clase: 'rack', bocas: 48, y: 1.2 } }, { n: 'Switch industrial (riel DIN)', o: { clase: 'din', bocas: 8, montaje: 'pared', y: 1.6 } }, { n: 'Switch PoE de exterior (caja)', o: { clase: 'exterior', bocas: 8, y: 3 } }],
    armar: equipo((g, p, ec, mont) => { const c = p.clase || 'escritorio', n = Math.max(4, Math.min(52, +p.bocas || 8)), gris = mat(oscuro() ? '#2f353b' : '#9aa3ab', { roughness: 0.45, metalness: 0.4 });
      if (c === 'din') { caja(g, -0.06, -0.12, -0.01, 0.06, 0.12, 0.13, gris); for (let i = 0; i < Math.min(n, 10); i++) caja(g, -0.045, -0.1 + i * 0.022, 0.13, -0.02, -0.088 + i * 0.022, 0.135, led(ec), false); return; }
      if (c === 'exterior') { caja(g, -0.2, -0.24, -0.02, 0.2, 0.24, 0.16, mat(oscuro() ? '#3a4046' : '#d9dde0', { roughness: 0.6 })); caja(g, -0.16, -0.2, 0.16, 0.16, 0.2, 0.17, gris); for (let i = 0; i < 4; i++) malla(g, CIL, negro(), -0.12 + i * 0.08, -0.27, 0.07, 0.03, 0.06, 0.03); malla(g, BOLA, led(ec), 0.13, 0.17, 0.175, 0.025, 0.025, 0.025, false); return; }
      const W = c === 'rack' ? 0.48 : 0.44, D = c === 'rack' ? 0.32 : 0.44, H = c === 'rack' ? 0.05 : 0.06; caja(g, -W / 2, -H / 2, -D / 2, W / 2, H / 2, D / 2, c === 'rack' ? gris : negro());
      const fil = n > 24 ? 2 : 1, col = Math.ceil(n / fil), paso = (W - 0.08) / col; for (let f = 0; f < fil; f++) for (let i = 0; i < col; i++) caja(g, -W / 2 + 0.04 + i * paso, -H / 2 + 0.008 + f * H * 0.45, D / 2, -W / 2 + 0.04 + i * paso + paso * 0.7, -H / 2 + 0.008 + f * H * 0.45 + H * 0.35, D / 2 + 0.005, led(ec), false); }) },
  // rack: de piso con puerta de vidrio, de pared (más chico, colgado) o abierto (dos parantes). Lo de adentro se documenta aparte (bocas, patch cords, fibras).
  rack: { n: 'Rack', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'otro', equipo: 'sw', protegido: true, etiqueta: p => p.nombre, def: { y: 0, alto: 2, clase: 'piso' },
    campos: [...NODO_CAMPOS(), { k: 'clase', n: 'Tipo de rack', t: 'sel', ops: [['piso', 'De piso'], ['pared', 'De pared'], ['abierto', 'Abierto (parantes)']] }, { k: 'u', n: 'Tamaño (U)', t: 'num', min: 4, max: 48, paso: 1 }, { k: 'ancho', n: 'Ancho (m)', t: 'num', min: 0.4, max: 1, paso: 0.05 }, { k: 'fondo', n: 'Fondo (m)', t: 'num', min: 0.3, max: 1.2, paso: 0.05 }, { k: 'base', n: 'Altura del borde de abajo (m)', t: 'num', min: 0, max: 3, paso: 0.05 }, F.r, EQ_CAMPOS[7]],
    variantes: [{ n: 'Rack de piso', o: { clase: 'piso', alto: 2 } }, { n: 'Rack de pared', o: { clase: 'pared', alto: 0.5 } }, { n: 'Rack abierto', o: { clase: 'abierto', alto: 2 } }],
    armar: equipo((g, p, ec, mont, ctx) => { const D = ctx.doc ? ctx.doc(p) : null, c = p.clase || 'piso', h = altoRack(p, ctx), a = p.ancho || 0.6, f = p.fondo || (c === 'pared' ? 0.45 : c === 'abierto' ? 0.5 : 0.8), b = c === 'pared' ? (p.base ?? 1.5) : 0, ch = negro(), acero = mat('#2b3035', { roughness: 0.45, metalness: 0.5 });
      const frentes = z => { for (let yy = b + h - 0.16, i = 0; yy > b + 0.14 && i < 14; yy -= 0.135, i++) caja(g, -a / 2 + 0.07, yy, z, a / 2 - 0.07, yy + (i % 4 === 2 ? 0.085 : 0.04), z + 0.012, i % 3 === 1 ? gris() : mat('#3b4148', { roughness: 0.5, metalness: 0.3 }), false); };
      if (c === 'abierto') { caja(g, -a / 2, 0, -f / 2, a / 2, 0.04, f / 2, acero); caja(g, -a / 2, h - 0.04, -0.04, a / 2, h, 0.04, acero); for (const s of [-1, 1]) caja(g, s * (a / 2 - 0.025) - 0.025, 0, -0.04, s * (a / 2 - 0.025) + 0.025, h, 0.04, acero); if (D) rackDoc(g, p, D, ctx, { a, f, b: 0, h, clase: c, yTop: h - 0.07 }); else frentes(0.04); }
      else if (D) { // hueco por dentro: costados, techo, piso y fondo de chapa; adelante el marco y la puerta de vidrio con bisagras a la izquierda
        const t = 0.012, tag = (m, k) => { m.userData.cerr = k; return m; }; tag(caja(g, -a / 2, b, -f / 2, -a / 2 + t, b + h, f / 2, ch), 'lado'); tag(caja(g, a / 2 - t, b, -f / 2, a / 2, b + h, f / 2, ch), 'lado'); tag(caja(g, -a / 2 + t, b + h - t, -f / 2, a / 2 - t, b + h, f / 2, ch), 'techo');
        tag(caja(g, -a / 2 + t, b, -f / 2, a / 2 - t, b + (c === 'pared' ? t : 0.06), f / 2, ch), 'piso'); tag(caja(g, -a / 2 + t, b, -f / 2, a / 2 - t, b + h, -f / 2 + t, ch), 'fondo');
        for (const s of [-1, 1]) tag(caja(g, s * (a / 2 - t) - (s > 0 ? 0.03 : 0), b, f / 2 - 0.025, s * (a / 2 - t) + (s > 0 ? 0 : 0.03), b + h, f / 2, acero), 'marco');
        // techo con las rejillas de los ventiladores y la entrada de cables con cepillo
        { const neg = mat('#121417', { roughness: 0.8 }), rej = mat('#22262b', { roughness: 0.5, metalness: 0.5 }); for (const x of [-a * 0.18, a * 0.18]) tag(caja(g, x - 0.065, b + h, -0.065, x + 0.065, b + h + 0.004, 0.065, rej, false), 'techo'); tag(caja(g, -a / 2 + 0.06, b + h, -f / 2 + 0.05, a / 2 - 0.06, b + h + 0.003, -f / 2 + 0.11, neg, false), 'techo'); }
        const piv = new THREE.Group(); piv.position.set(-a / 2, b + h / 2, f / 2 + 0.003); g.add(piv); const vid = mat('#10151a', { roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.3 }); vid.depthWrite = false;
        piv.userData.cerr = 'puerta'; const marco = new THREE.Group(); piv.add(marco); caja(marco, 0, -h / 2, 0, a, h / 2, 0.006, vid, false); for (const [x0, x1, y0, y1] of [[0, 0.03, -h / 2, h / 2], [a - 0.03, a, -h / 2, h / 2], [0, a, h / 2 - 0.03, h / 2], [0, a, -h / 2, -h / 2 + 0.03]]) caja(marco, x0, y0, -0.002, x1, y1, 0.012, acero);
        caja(marco, a - 0.05, -0.05, 0.012, a - 0.035, 0.05, 0.028, gris(), false); piv.rotation.y = ctx.abiertaCab && ctx.abiertaCab(p) ? -1.75 : 0; (g.parent || g).userData.hoja = { piv, ang: -1.75, eje: 'y', alto: h, ancho: a, lado: 1 };
        rackDoc(g, p, D, ctx, { a, f, b, h, clase: c, yTop: b + h - (c === 'pared' ? 0.04 : 0.07) }); }
      else { caja(g, -a / 2, b, -f / 2, a / 2, b + h, f / 2 - 0.025, ch); caja(g, -a / 2, b, f / 2 - 0.025, a / 2, b + h, f / 2, acero);
        frentes(f / 2 - 0.02); caja(g, -a / 2 + 0.035, b + 0.04, f / 2 + 0.001, a / 2 - 0.035, b + h - 0.04, f / 2 + 0.006, mat('#10151a', { roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.38 }), false);
        caja(g, a / 2 - 0.03, b + h * 0.45, f / 2 + 0.004, a / 2 - 0.015, b + h * 0.55, f / 2 + 0.02, gris(), false); }
      caja(g, -a / 2 + 0.06, b + h - 0.07, (c === 'abierto' ? 0.04 : f / 2) + 0.008, -a / 2 + 0.2, b + h - 0.05, (c === 'abierto' ? 0.04 : f / 2) + 0.014, led(ec), false).userData.cerr = 'led'; }) },
  // gabinete exterior de chapa (tipo IP66, gris claro) sobre dos perfiles galvanizados ranurados que bajan al piso, como el de E1 (foto del 16/11)
  gabinete: { n: 'Gabinete exterior', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'otro', equipo: 'sw', protegido: true, etiqueta: p => p.nombre, def: { y: 0, ancho: 0.6, alto: 0.8, fondo: 0.3, base: 1.0, rieles: true, color: '#D2D3CE' },
    campos: [...NODO_CAMPOS(), { k: 'ancho', n: 'Ancho (m)', t: 'num', min: 0.3, max: 1.2, paso: 0.05 }, F.alto('Alto (m)', 0.3, 1.6, 0.05), { k: 'fondo', n: 'Fondo (m)', t: 'num', min: 0.15, max: 0.6, paso: 0.05 },
      { k: 'base', n: 'Altura del borde de abajo (m)', t: 'num', min: 0, max: 2.5, paso: 0.05 }, { k: 'rieles', n: 'Perfiles hasta el piso', t: 'bool' }, F.color('Color'), F.r, EQ_CAMPOS[7]],
    armar: equipo((g, p, ec, mont, ctx) => { const D = ctx.doc ? ctx.doc(p) : null, a = D ? D.an / 100 + 0.01 : p.ancho || 0.6, h = D ? D.al / 100 + 0.01 : p.alto || 0.8, f = D ? D.fo / 100 + 0.04 : p.fondo || 0.3, b = p.base ?? 1, z0 = p.rieles === false ? 0.01 : 0.045, chapa = mat(D && D.mat === 'plas' ? '#E3E4E5' : p.color || '#D2D3CE', { roughness: 0.55, metalness: 0.15 });
      const galv = mat('#A7ACAE', { roughness: 0.4, metalness: 0.75 }), pieza = mat('#C9CBC6', { roughness: 0.5, metalness: 0.15 }), traba = mat('#202326', { roughness: 0.5 });
      if (D) { gabineteDoc(g, p, D, ctx, { b, z0, chapaM: chapa, pieza, traba }); if (p.rieles !== false) for (const s of [-1, 1]) { const x = s * a * 0.26; caja(g, x - 0.02, 0, 0, x + 0.02, b + h + 0.06, 0.04, galv); for (let yy = 0.06; yy < b - 0.02; yy += 0.06) caja(g, x - 0.006, yy, 0.04, x + 0.006, yy + 0.03, 0.041, traba, false); } return; }
      caja(g, -a / 2, b, z0, a / 2, b + h, z0 + f - 0.025, chapa);                                   // cuerpo
      caja(g, -a / 2 + 0.006, b + 0.006, z0 + f - 0.025, a / 2 - 0.006, b + h - 0.012, z0 + f, chapa); // puerta, con la luz de arriba
      caja(g, -a / 2 - 0.008, b + h - 0.004, z0 - 0.004, a / 2 + 0.008, b + h + 0.012, z0 + f + 0.012, pieza); // techito que corta el agua
      caja(g, -a / 2, b - 0.012, z0, a / 2, b, z0 + f, pieza);                                       // pie con los pasacables
      for (const yy of [b + 0.13, b + h - 0.15]) { caja(g, -a / 2 + 0.03, yy - 0.03, z0 + f, -a / 2 + 0.065, yy + 0.03, z0 + f + 0.012, traba); caja(g, a / 2 - 0.012, yy - 0.04, z0 + f - 0.03, a / 2 + 0.006, yy + 0.04, z0 + f + 0.004, pieza); } // trabas negras y bisagras
      if (p.rieles !== false) for (const s of [-1, 1]) { const x = s * a * 0.26; caja(g, x - 0.02, 0, 0, x + 0.02, b + h + 0.06, 0.04, galv);
        for (let yy = 0.06; yy < b - 0.02; yy += 0.06) caja(g, x - 0.006, yy, 0.04, x + 0.006, yy + 0.03, 0.041, traba, false); } }) },
  nvr: { n: 'Grabador (NVR)', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'nvr', equipo: 'cam', etiqueta: p => p.nombre, def: { y: 1 }, campos: EQ_CAMPOS,
    armar: equipo((g, p, ec) => { caja(g, -0.22, -0.05, -0.18, 0.22, 0.05, 0.18, negro()); caja(g, 0.12, -0.02, 0.18, 0.18, 0.02, 0.185, led(ec), false); }) },
  router: { n: 'Router o firewall', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'router', equipo: 'gw', etiqueta: p => p.nombre, def: { y: 1.2 }, campos: EQ_CAMPOS,
    armar: equipo((g, p, ec) => { caja(g, -0.2, -0.04, -0.14, 0.2, 0.04, 0.14, blanco()); caja(g, -0.16, 0.04, 0.12, 0.16, 0.05, 0.14, led(ec), false); }) },
  // la entrada de internet del cliente: el equipo que pone el proveedor (Antel, Tigo, Claro, Dedicado…). Es lo primero que se mira cuando «no hay internet»
  proveedor: { n: 'Equipo del proveedor de internet', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'router', equipo: 'gw', etiqueta: p => p.nombre, def: { y: 1.2, proveedor: 'antel', tipo: 'ont', montaje: 'pared' },
    variantes: [{ n: 'Router de fibra de Antel (ZTE F6600 / F680)', o: { proveedor: 'antel', tipo: 'ont', modelo: 'ZTE F6600' } }, { n: 'Wi-Fi Max de Antel (repetidor)', o: { proveedor: 'antel', tipo: 'mesh', modelo: 'Wi-Fi Max ZTE', y: 1.6 } },
      { n: 'Router 4G/5G (Tigo, Claro, Antel)', o: { proveedor: 'tigo', tipo: 'lte' } }, { n: 'Antena de radio (Dedicado)', o: { proveedor: 'dedicado', tipo: 'radio', montaje: 'poste', y: 6 } }],
    campos: [F.nombre, { k: 'proveedor', n: 'Proveedor', t: 'sel', ops: [['antel', 'Antel'], ['tigo', 'Tigo (antes Movistar)'], ['claro', 'Claro'], ['dedicado', 'Dedicado'], ['starlink', 'Starlink'], ['otro', 'Otro']] },
      { k: 'tipo', n: 'Equipo', t: 'sel', ops: [['ont', 'Router de fibra (ONT)'], ['mesh', 'Repetidor Wi-Fi del proveedor'], ['lte', 'Router 4G / 5G'], ['radio', 'Antena de radio'], ['sat', 'Antena satelital']] },
      { k: 'modelo', n: 'Modelo', t: 'txt' }, { k: 'servicio', n: 'Número de servicio o de cliente', t: 'txt' }, { k: 'ippub', n: 'IP pública (si tiene fija)', t: 'txt' }, ...EQ_CAMPOS.slice(3)],
    armar: equipo((g, p, ec) => { const b = blanco(), os = oscuro(), ng = mat(os ? '#2a2f34' : '#3b4248', { roughness: 0.6 });
      if (p.tipo === 'radio') { caja(g, -0.16, -0.2, -0.05, 0.16, 0.2, 0.05, b); caja(g, -0.05, -0.05, -0.12, 0.05, 0.05, -0.05, ng); caja(g, -0.1, 0.12, 0.05, 0.1, 0.13, 0.055, led(ec), false); return; }   // panel direccional en el poste
      if (p.tipo === 'sat') { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.04, 28), b); d.rotation.x = -0.9; g.add(sombra(d)); caja(g, -0.03, -0.25, -0.03, 0.03, 0, 0.03, ng); return; }
      if (p.tipo === 'mesh' || p.tipo === 'lte') { caja(g, -0.06, -0.11, -0.06, 0.06, 0.11, 0.06, b); caja(g, -0.035, 0.07, 0.06, 0.035, 0.08, 0.065, led(ec), false); return; }   // torre chica parada
      caja(g, -0.13, -0.11, -0.04, 0.13, 0.11, 0.04, b); caja(g, -0.1, 0.06, 0.04, 0.1, 0.065, 0.045, led(ec), false); for (const x of [-0.09, 0.09]) caja(g, x - 0.012, 0.11, -0.012, x + 0.012, 0.27, 0.012, ng); }) },   // ONT de fibra con sus dos antenas
  sensor: { n: 'Sensor', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'sensor_mov', equipo: 'sen', etiqueta: p => p.nombre, def: { y: 2.2, clase: 'mov', montaje: 'pared' },
    campos: [...EQ_CAMPOS.slice(0, 1), { k: 'clase', n: 'Tipo', t: 'sel', ops: SENSORES }, ...EQ_CAMPOS.slice(1)],
    variantes: [{ n: 'Sensor de movimiento', o: { clase: 'mov' } }, { n: 'Sensor de humo', o: { clase: 'humo', montaje: 'techo', y: 3 } }, { n: 'Temperatura y humedad', o: { clase: 'temp', y: 1.6 } }, { n: 'Control de acceso', o: { clase: 'acceso', y: 1.2 } }, { n: 'Sirena', o: { clase: 'sirena', y: 2.6 } }],
    armar: equipo(sensorDib) },
  ups: { n: 'UPS', g: 'Equipos', forma: 'punto', capa: 'equipos', ondi: 'ups', equipo: 'otro', etiqueta: p => p.nombre, def: { y: 0 }, campos: EQ_CAMPOS,
    armar: equipo((g, p, ec) => { caja(g, -0.12, 0, -0.22, 0.12, 0.42, 0.22, negro()); caja(g, -0.04, 0.32, 0.22, 0.04, 0.36, 0.225, led(ec), false); }) },
  fibra: { n: 'Tendido de fibra o cable', g: 'Equipos', forma: 'linea', capa: 'equipos', def: { y: 0, color: '#ff8a00', hilos: 12 },
    campos: [F.nombre, { k: 'tipo', n: 'Tipo', t: 'sel', ops: [['', 'Fibra óptica'], ['utp', 'Cable UTP (cobre)']] }, { k: 'hilos', n: 'Hilos o cables', t: 'num', min: 1, max: 288, paso: 1 }, { k: 'y', n: 'Altura (0 = subterráneo)', t: 'num', min: 0, max: 30, paso: 0.5 }, F.color('Color'), { k: 'notas', n: 'Notas', t: 'area' }],
    armar(p, ctx) { if (p.pts && p.pts.some(q => q.length > 2)) return tendido3d(p);   /* con altura en cada punto: baja por la pared, corre por el piso, sube por la mesa */
      const g = new THREE.Group(), y = p.y || 0, F = carrilesFibra(ctx), k = F.car.get(p.id) || 0, off = k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.62 : 0, color = (!p.color || p.color === '#ff8a00') && F.idx.size > 1 ? COL_FIBRA[(F.idx.get(p.id) || 0) % COL_FIBRA.length] : p.color, pts = off && !y ? offset(p.pts, off) : p.pts, m = new THREE.MeshBasicMaterial({ color });
      if (y) { const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(q[0], y, q[1])), false, 'catmullrom', 0); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(8, pts.length * 8), p.tipo === 'utp' ? 0.008 + 0.004 * Math.sqrt(p.hilos || 1) : 0.06, 6), m)); }   // UTP: el mazo de cables, del grueso que da la cantidad
      else { const po = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -8 }, c = new THREE.Mesh(cinta(pts, 0.46, 0.085), new THREE.MeshBasicMaterial({ color, opacity: 0.92, ...po })); c.renderOrder = 2; g.add(c);
        // el pulso de luz que corre por la fibra: se ve que está viva y hacia dónde va
        const fl = new THREE.Mesh(cinta(pts, 0.3, 0.09), new THREE.MeshBasicMaterial({ color: mix(color, '#ffffff', 0.7), map: texFlujo(), toneMapped: false, ...po, polygonOffsetFactor: -12, polygonOffsetUnits: -10 })); fl.renderOrder = 3; fl.raycast = () => {}; g.add(fl); } return g; } },


  // ---------- plano del lugar y control de acceso ----------
  plano: { n: 'Plano del lugar (imagen)', g: 'Terreno', forma: 'punto', capa: 'plano', fondo: true, archivo: 'image/*', def: { ancho: 60, aspecto: 0.62, opacidad: 1, fijo: false },
    campos: [F.nombre, F.ancho('Ancho real (m)', 2, 3000), { k: 'nivel', n: 'Planta de este plano', t: 'sel', ops: PLANTAS }, { k: 'opacidad', n: 'Opacidad', t: 'num', min: 0.2, max: 1, paso: 0.05 }, { k: 'fijo', n: 'Fijo: no se mueve al arrastrar', t: 'bool' }, F.r],
    armar(p, ctx) { const g = new THREE.Group(), w = p.ancho, d = p.ancho * (p.aspecto || 0.62), os = oscuro(), op = Math.min(1, Math.max(0.2, p.opacidad ?? 1));
      const m = new THREE.MeshBasicMaterial({ map: p.img ? texPlano(p.img, os, ctx && ctx.dirty) : hojaVacia(os), transparent: op < 1, opacity: op, depthWrite: op >= 1, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -6 });
      const k = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); k.position.y = 0.075; g.add(k);   // por encima del piso de los recintos (que lo tapaba) y debajo de las paredes; el de un piso alto sube con su planta
      caja(g, -w / 2 - 0.12, 0, -d / 2 - 0.12, w / 2 + 0.12, 0.034, d / 2 + 0.12, mat(os ? '#0b0c0f' : '#c3c8cf', { roughness: 0.9 }), false);   // el canto: se lee como una hoja apoyada
      g.userData.sinAplanar = true; return g; } },
  acceso: { n: 'Puerta con control de acceso', g: 'Control de acceso', forma: 'punto', capa: 'acceso', vivo: true, siempre: true, etiqueta: p => p.nombre, def: { clase: 'puerta', muro: true, lector: 'afuera', cerradura: 'iman', sensor: true, boton: true, emergencia: false },
    campos: [F.nombre, { k: 'clase', n: 'Tipo', t: 'sel', ops: ACCESOS }, { k: 'ancho', n: 'Ancho del paso (m)', t: 'num', min: 0.4, max: 20, paso: 0.1, ph: q => (ACC[q.clase] || ACC.puerta).w }, { k: 'muro', n: 'Con un tramo de pared o cerco a cada lado', t: 'bool' },
      { k: 'lector', n: 'Lector', t: 'sel', ops: [['afuera', 'De un lado'], ['ambos', 'De los dos lados']] }, { k: 'tipoLector', n: 'Tipo de lector (solo lector en la pared)', t: 'sel', ops: LECTORES }, { k: 'cerradura', n: 'Cerradura', t: 'sel', ops: CERRADURAS }, { k: 'sensor', n: 'Sensor de puerta', t: 'bool' }, { k: 'boton', n: 'Botón de salida', t: 'bool' }, { k: 'emergencia', n: 'Pulsador de emergencia', t: 'bool' }, { k: 'hc', n: 'Color de la hoja', t: 'color', si: q => CON_HOJA.has(q.clase || 'puerta') }, { k: 'visor', n: 'Con visor de vidrio', t: 'bool', si: q => CON_HOJA.has(q.clase || 'puerta') }, { k: 'rotulo', n: 'Cartel de la puerta', t: 'txt', si: q => CON_HOJA.has(q.clase || 'puerta') }, { k: 'cierra', n: 'Con cierrapuertas', t: 'bool', si: q => CON_HOJA.has(q.clase || 'puerta') }, F.r, { k: 'notas', n: 'Notas', t: 'area' }],
    variantes: ACCESOS.map(([clase, n]) => ({ n, o: { clase } })),
    armar: armarAcceso },

  // muebles: la biblioteca propia (muebles3d.js, 22/12). Los nombres del kit viejo (Kenney, CC0) se dibujan con su equivalente nuevo y no se ofrecen más; el que no tiene equivalente queda como estaba
  mueble: { n: 'Mueble', g: 'Muebles', forma: 'punto', capa: 'base', etiqueta: () => '', def: { modelo: 'desk' },
    campos: [{ k: 'modelo', n: 'Qué es', t: 'sel', ops: MUEBLES_TODOS }, { k: 'mat', n: 'Colores y materiales', t: 'acabado', si: p => !viejo(p) }, { k: 'esp', n: 'Dado vuelta (el ala del otro lado)', t: 'bool', si: p => /-l$/.test(M3.nuevoDe(p.modelo) || '') }, { k: 'paleta', n: 'Estilo', t: 'sel', ops: PALETAS_NOM, si: viejo },
      { k: 'madera', n: 'Madera o melamina', t: 'sel', ops: MADERAS, si: p => viejo(p) && tieneParte(p.modelo, ['tapa', 'cuerpo', 'madera', 'frente']) }, { k: 'tapizado', n: 'Tapizado', t: 'sel', ops: TAPIZADOS, si: p => viejo(p) && tieneParte(p.modelo, ['tela', 'asiento']) },
      { k: 'estructura', n: 'Patas o estructura', t: 'sel', ops: ESTRUCTURAS, si: p => viejo(p) && tieneParte(p.modelo, ['estructura', 'patas']) }, ...[['ancho', 'Ancho (m)', 0], ['alto', 'Alto (m)', 1], ['fondo', 'Fondo (m)', 2]].map(([k, n, i]) => ({ k, n, t: 'num', min: 0.05, max: 8, paso: 0.05, ph: p => { const b = muebleCaja(p.modelo); return b ? Math.round(b[i] * 100) / 100 : ''; }, si: p => !M3.partesDe(p) })), { k: 'y', n: 'Altura sobre el piso (m)', t: 'num', min: 0, max: 3, paso: 0.05 }, F.r],
    variantes: [...MUEBLES.map(([modelo, n, g]) => ({ n, g, o: { modelo }, oculto: !!M3.nuevoDe(modelo) && !JUGUETE })), ...M3.MODELOS.map(q => ({ n: q.n, g: q.g, p: q.p, b: q.b, o: { modelo: q.id } }))],
    armar(p, ctx) { if (!viejo(p)) { M3.ponerNoche(oscuro()); return M3.armar(p, ctx); } const g = new THREE.Group(); g.userData.sinAplanar = true; tonoMueble(); const b = (MUEB.data && MUEB.data[p.modelo] && MUEB.data[p.modelo].b) || [0.8, 0.8, 0.6];
      const caja0 = new THREE.Mesh(CAJA, mat('#c9ced2', { transparent: true, opacity: 0.35 })); caja0.scale.set(+p.ancho || b[0], +p.alto || b[1], +p.fondo || b[2]); caja0.position.y = (+p.alto || b[1]) / 2 + (p.y || 0); g.add(caja0);
      muebleGeo(p.modelo, terminacion(p)).then(geo => { if (!geo) return; g.remove(caja0); tonoMueble(); const m = new THREE.Mesh(geo, geo.userData.real ? MUEB.real : MUEB.mat); m.position.y = p.y || 0; { const q = muebleCaja(p.modelo); if (q) m.scale.set((+p.ancho || q[0]) / q[0], (+p.alto || q[1]) / q[1], (+p.fondo || q[2]) / q[2]); } m.castShadow = m.receiveShadow = true; m.userData.dueño = caja0.userData.dueño; /* el modelo llega después: hereda de quién es, para que se pueda tocar y elegir */ g.add(m); ctx && ctx.dirty && ctx.dirty(); }).catch(() => {});
      return g; } },
};
Object.assign(TIPOS, tiposDetalle({ brillo, pozo }, F));   // detalles de obra y estacionamiento (detalles.js)
export const GRUPOS = ['Terreno', 'Construcción', 'Detalles de obra', 'Estacionamiento', 'Patio y plaza', 'Escritorios', 'Sillas y sofás', 'Reunión y recepción', 'Guardado', 'Tecnología', 'Cocina y comedor', 'Baño', 'Casa', 'Comercio y atención', 'Plantas y decoración', 'Luces', 'Control de acceso', 'Logística', 'Puerto', 'Vegetación', 'Equipos', 'Personas y vehículos'];

export function puntosArboles(p, ctx) { const R = azar(semilla(p)), E = entorno(ctx); return aLoLargo(p.pts, p.paso).filter(([x, z]) => !(E && (E.enCalle(x, z, null, 2.5) || E.enCaja(x, z, 2.5) || E.enPolis(x, z, E.duros) || E.playa(x, z, 3)))).map(([x, z]) => p.maceta ? [x, z, p.tipo, p.alto * (0.9 + R() * 0.2), p.maceta] : [x + (R() - 0.5) * 1.2, z + (R() - 0.5) * 1.2, p.tipo, p.alto * (0.8 + R() * 0.4)]); }
// árboles: las formas y el viento están en vegetacion.js
function arbolado(g, lista) { const ma = { corten: [], hormigon: [] }, R = azar(lista.length * 31 + 7 + Math.abs(Math.round((lista[0] || [0])[0] * 13))), T = oscuro(), L = [];
  // maceta redonda: el árbol queda plantado arriba de la tierra de la maceta (y los que no son olivo, más chicos)
  for (let [x, z, t, k = 1, mc] of lista) { let y = 0; if (mc && ma[mc]) { y = 0.56; ma[mc].push([x, 0.28, z, 0, 1.4, 0.56, 1.4]); if (t !== 'olivo') k *= 0.6; } L.push({ x, y, z, t, k }); }
  if (ma.corten.length) lote(g, CIL24, mat(T ? '#4a3326' : '#7b4a2f', { roughness: 0.9, metalness: 0.15 }), ma.corten);
  if (ma.hormigon.length) lote(g, CIL24, mat(T ? '#64686b' : '#b9bbb6', { roughness: 0.95 }), ma.hormigon);
  plantar(g, L, { R, noche: T, fino: FINO }); }
// línea corrida hacia un costado (bordes de ruta)
// tendido con altura en cada punto [x, z, y]: el mazo es un tubo recto por tramo (las esquinas en ángulo, como se tiende de verdad).
// y = 0: va picado en el piso, se marca la canaleta tapada con mortero y el mazo apenas asomando para que se lea el recorrido.
// Los tramos verticales van por adentro de la pared de yeso o suben por la columna de la mesa.
function tendido3d(p) { const g = new THREE.Group(), utp = p.tipo === 'utp', r = utp ? 0.008 + 0.004 * Math.sqrt(p.hilos || 1) : 0.03, PISO = 0.075,
    enPiso = q => !(q.length > 2 && q[2] > 0), P = p.pts.map(q => new THREE.Vector3(q[0], enPiso(q) ? PISO + r : q[2], q[1])), L = [[], [], []], up = new THREE.Vector3(0, 1, 0);
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = b.clone().sub(a), l = d.length(), k2 = enPiso(p.pts[i - 1]) && enPiso(p.pts[i]) ? 1 : a.y > 2.3 && b.y > 2.3 ? 2 : 0;   /* 1: por el piso; 2: por arriba del cielorraso */ if (l < 0.002) continue;
    const c = new THREE.CylinderGeometry(r, r, l, 7, 1, true); c.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(1, 1, 1))); L[k2].push(c);
    if (i < P.length - 1) { const k = new THREE.SphereGeometry(r, 7, 5); k.translate(b.x, b.y, b.z); L[k2].push(k); } }
  /* lo que va por el piso se dibuja por encima de la canaleta y del plano; lo que va por adentro de la pared, sin empujar, para que la pared lo tape */
  L.forEach((l, k2) => { if (!l.length) return; const k = new THREE.Mesh(mergeGeometries(l.map(q => q.index ? q.toNonIndexed() : q)), mat(p.color || '#1f6fd6', { roughness: 0.55, ...(k2 === 1 ? { polygonOffset: true, polygonOffsetFactor: -15, polygonOffsetUnits: -10 } : {}) })); k.userData.noChoca = true; if (k2) k.userData.cableOculto = k2 === 1 ? 'piso' : 'techo'; g.add(k); l.forEach(q => q.dispose()); });
  // las canaletas del piso: los tramos seguidos que van por el piso
  const tramos = []; let t = []; p.pts.forEach(q => { if (!(q.length > 2 && q[2] > 0)) t.push([q[0], q[1]]); else { if (t.length > 1) tramos.push(t); t = []; } }); if (t.length > 1) tramos.push(t);
  const mc = new THREE.MeshBasicMaterial({ color: oscuro() ? '#3b3f44' : '#a9a69d', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -13, polygonOffsetUnits: -8 });
  for (const q of tramos) { const k = new THREE.Mesh(cinta(q, Math.max(0.05, r * 4), PISO + 0.004), mc); k.renderOrder = 2; k.raycast = () => {}; k.userData.cableOculto = 'piso'; g.add(k); }
  g.userData.sinAplanar = true; return g; }
// el contorno agrandado d metros para afuera (esquinas en inglete): para que una losa o un techo tapen el grosor de las paredes
function inflar(P, d) { const n = P.length, of = k => P.map((c, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], l1 = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, l2 = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1;
    const n1 = [-(c[1] - a[1]) / l1, (c[0] - a[0]) / l1], n2 = [-(b[1] - c[1]) / l2, (b[0] - c[0]) / l2], m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(m[0], m[1]) || 1, cs = Math.max(0.35, (m[0] * n1[0] + m[1] * n1[1]) / ml);
    return [c[0] + k * d * m[0] / ml / cs, c[1] + k * d * m[1] / ml / cs]; });
  const A = of(1), B = of(-1); return Math.abs(areaSig(A)) > Math.abs(areaSig(B)) ? A : B; }
// las escaleras de interior que llegan a la planta de este recinto: el hueco que dejan en su losa (contorno en el mundo)
function huecosEscalera(p, ctx) { const L = ctx && ctx.piezas ? ctx.piezas().filter(q => q.t === 'escaleraInt' && nivelDe(q) === nivelDe(p) - 1) : [], out = [];
  for (const q of L) { const [x0, z0, x1, z1] = escaleraPlan(q).caja, r = q.r || 0, c = Math.cos(r), sn = Math.sin(r);
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [q.x + x * c + z * sn, q.z - x * sn + z * c]);
    if (pts.some(([x, z]) => { let d = false; const P = p.pts; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; } return d; })) { pts.esc = q; out.push(pts); } }
  return out; }
// baranda alrededor del hueco de la escalera en la planta de arriba, salvo el lado por donde se llega (el final del último tramo)
function barandaHueco(g, h, y) { const q = h.esc, E = escaleraPlan(q), [x0, z0, x1, z1] = E.caja, T = E.tramos[E.tramos.length - 1], uf = T.a0 + T.d * T.k * T.hue, r = q.r || 0, c = Math.cos(r), sn = Math.sin(r);
  const W = (x, z) => [q.x + x * c + z * sn, q.z - x * sn + z * c], L = [], up = new THREE.Vector3(0, 1, 0), m = mat('#30363b', { roughness: 0.42, metalness: 0.55 });
  const lados = [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]], tramos = [];
  for (const [a, b] of lados) { const enEje = T.ax === 'z' ? Math.abs(a[1] - uf) < 0.01 && Math.abs(b[1] - uf) < 0.01 : Math.abs(a[0] - uf) < 0.01 && Math.abs(b[0] - uf) < 0.01;
    if (!enEje) { tramos.push([a, b]); continue; } const k = T.ax === 'z' ? 0 : 1, lo = Math.min(T.c0, T.c1), hi = Math.max(T.c0, T.c1), A = Math.min(a[k], b[k]), B = Math.max(a[k], b[k]), pt = v => k === 0 ? [v, a[1]] : [a[0], v];
    if (lo - A > 0.05) tramos.push([pt(A), pt(lo)]); if (B - hi > 0.05) tramos.push([pt(hi), pt(B)]); }
  const barra = (P0, P1, rr) => { const d = P1.clone().sub(P0), cy = new THREE.CylinderGeometry(rr, rr, d.length(), 8); cy.applyMatrix4(new THREE.Matrix4().compose(P0.clone().add(P1).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(1, 1, 1))); L.push(cy); };
  for (const [a, b] of tramos) { const [ax, az] = W(...a), [bx, bz] = W(...b), n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.2));
    barra(new THREE.Vector3(ax, y + 0.95, az), new THREE.Vector3(bx, y + 0.95, bz), 0.022); barra(new THREE.Vector3(ax, y + 0.5, az), new THREE.Vector3(bx, y + 0.5, bz), 0.012);
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; barra(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 0.97, z), 0.018); } }
  if (L.length) { const k = new THREE.Mesh(mergeGeometries(L.map(q2 => q2.toNonIndexed())), m); k.castShadow = true; g.add(k); L.forEach(q2 => q2.dispose()); }
  return tramos.map(([a, b]) => { const [ax, az] = W(...a), [bx, bz] = W(...b); return [ax, az, bx, bz, 0.04, y, y + 1.0]; }); }
export function offset(pts, d) { return pts.map((c, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [c[0] - (b[1] - a[1]) / l * d, c[1] + (b[0] - a[0]) / l * d]; }); }
// cinta parada a una altura (riel, cable)
function cintaVertical(pts, alto, y) { const v = [], ix = []; for (let i = 0; i < pts.length; i++) { v.push(pts[i][0], y - alto / 2, pts[i][1], pts[i][0], y + alto / 2, pts[i][1]); if (i) { const j = i * 2; ix.push(j - 2, j - 1, j, j - 1, j + 1, j); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix); geo.computeVertexNormals(); return geo; }
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

// ---------- edificio armado desde un plano: paredes de cada piso con puertas y ventanas, escalera en U, losas con su hueco ----------
// p.plano = { muros: [[piso, tipo ('e' fachada, 'c' cortina, 'i' interior, 'g' vidriado, 'gb' vidrio con perfil blanco, 'm' móvil), u0, v0, u1, v1, [[desde, hasta, 'p'|'v'|'pc'|'pv'|'pv1'|'pa'|'pcd'|'pcd-'], ...]]], esc: { v0, meseta, llegada, uA: [a, b], uB: [a, b], mat: 'hierro' (opcional; si no, de hormigón) } }
// u = a lo ancho del plano (0 a fondo), v = a lo largo (0 a ancho), en metros desde la esquina de arriba a la izquierda del plano.
// Tipos: e fachada (zócalo oscuro, franja clara en la losa, ventanas sueltas), c cortina de vidrio, i tabique, g tabique vidriado, m tabique móvil.
// Huecos: tramo a lo largo de la pared (en u si es horizontal en el plano, en v si es vertical; en una diagonal, de 0 a 1): p puerta, v ventana, pc puerta cerrada,
// pv puerta de entrada de vidrio de dos hojas con marco oscuro (la principal).
// puertas del plano que tienen hoja: cerradas no se atraviesan (como las de las paredes sueltas) y E las abre recorriendo
const PUERTA_PL = { pc: 1, pv: 1, pv1: 1, pa: 1, pcd: 1, 'pcd-': 1 };
function armarPlano(g, p, M, nv, sc, ctx) { const PTAS = []; const L = p.ancho, W = p.fondo, hp = p.altoPiso, N = Math.max(1, Math.round(p.pisos)), P = p.plano, os = oscuro(), suelos = [], duros = [];
  const X = v => v - L / 2, Z = u => u - W / 2, mPta = mat(os ? '#6b4e36' : '#8a6448', { roughness: 0.6 }), mMov = mat(os ? '#9aa1a8' : '#dfe2e4', { roughness: 0.8 });
  const mVidI = mat(os ? '#a9c7d6' : '#d6e8f1', { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false }), mMarco = mat('#2a2e33', { roughness: 0.5, metalness: 0.3 }), mFachI = mat(os ? '#7f868c' : '#e7e9ea', { roughness: 0.9 }), mBl = mat(os ? '#c3c7cb' : '#f4f5f3', { roughness: 0.35, metalness: 0.25 }), mAcero = mat('#b9bec4', { roughness: 0.3, metalness: 0.8 });
  // el piso de planta baja queda arriba del terreno (hormigón y asfalto van a 3 o 4 cm): si no, adentro se ve el terreno de afuera
  const mPB = mat('#' + M.mPiso.color.getHexString(), { roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  nv(0, caja(g, -L / 2, 0, -W / 2, L / 2, 0.07, W / 2, mPB)); suelos.push({ x0: -L / 2, z0: -W / 2, x1: L / 2, z1: W / 2, y: 0.07 });
  const E = P.esc, hue = E ? [X(E.v0), Z(Math.min(E.uA[0], E.uB[0])), X(E.llegada[0]), Z(Math.max(E.uA[1], E.uB[1]))] : null;
  // losas de los pisos de arriba (con el hueco de la escalera) y franja clara del canto
  for (let k = 1; k <= N; k++) { const yb = k * hp, top = k === N, H = !top && hue ? hue : null, rects = H ? [[-L / 2, -W / 2, H[0], W / 2], [H[2], -W / 2, L / 2, W / 2], [H[0], -W / 2, H[2], H[1]], [H[0], H[3], H[2], W / 2]] : [[-L / 2, -W / 2, L / 2, W / 2]];
    const sal = v => Math.abs(Math.abs(v) - L / 2) < 0.001 || Math.abs(Math.abs(v) - W / 2) < 0.001 ? v + Math.sign(v) * 0.04 : v; // los bordes de afuera sobresalen 4 cm: la franja de la losa no queda en el mismo plano que la pared
    for (const [a, b, c, d] of rects) if (c - a > 0.01 && d - b > 0.01) nv(k, caja(g, sal(a), yb - 0.3, sal(b), sal(c), yb + (top ? 0.05 : 0.03), sal(d), M.mLosa));
    if (!top) suelos.push({ x0: -L / 2, z0: -W / 2, x1: L / 2, z1: W / 2, y: yb, hueco: H }); }
  // paredes
  for (const [wi, [k, t, u0, v0, u1, v1, hs]] of P.muros.entries()) { if (k >= N) continue; const yb = k * hp, x0 = X(v0), z0 = Z(u0), x1 = X(v1), z1 = Z(u1), len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.05) continue;
    const ext = t === 'e' || t === 'c', gro = ext ? 0.25 : t === 'm' || t === 'gb' ? 0.06 : 0.12, alto = hp - (ext ? 0 : 0.3), dx = (x1 - x0) / len, dz = (z1 - z0) / len, ang = Math.atan2(-dz, dx);
    const diag = Math.abs(u1 - u0) > 0.05 && Math.abs(v1 - v0) > 0.05, a0 = diag ? 0 : Math.abs(u1 - u0) > 0.05 ? Math.min(u0, u1) : Math.min(v0, v1), escH = diag ? len : 1, inv = !diag && (Math.abs(u1 - u0) > 0.05 ? u1 < u0 : v1 < v0);
    const H = (hs || []).map(([a, b, q], hi) => { let s0 = (a - a0) * escH, s1 = (b - a0) * escH; if (inv) [s0, s1] = [len - s1, len - s0]; return [Math.max(0, s0), Math.min(len, s1), q, hi]; }).sort((m, n) => m[0] - n[0]);
    // un tramo de pared de s0 a s1 (metros a lo largo), de y0 a y1
    // la pared de fachada va en dos capas: el color de afuera por fuera y revoque claro por dentro (si no, adentro las paredes se ven oscuras).
    // mas = cuánto más gruesa que la pared va la parte (marcos y parantes): así no quedan en el mismo plano que la pared y no titilan.
    const nx = -dz, nz = dx, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, afuera = Math.hypot(mx + nx * 0.3, mz + nz * 0.3) >= Math.hypot(mx - nx * 0.3, mz - nz * 0.3) ? 1 : -1;
    const parte = (s0, s1, y0, y1, m, gr, corr) => { const k2 = new THREE.Mesh(CAJA, m); k2.scale.set(s1 - s0, y1 - y0, gr); k2.position.set(x0 + dx * (s0 + s1) / 2 + nx * corr, yb + (y0 + y1) / 2, z0 + dz * (s0 + s1) / 2 + nz * corr); k2.rotation.y = ang; k2.castShadow = k2.receiveShadow = true; nv(k, k2); k2.userData.noChoca = true; g.add(k2); return k2; };
    const seg = (s0, s1, y0, y1, m, choca = true, mas = 0) => { if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return; let k2;
      if (t === 'e' && !mas && (m === M.mFach || m === M.mFr)) { k2 = parte(s0, s1, y0, y1, m, 0.15, afuera * 0.05); parte(s0, s1, y0, y1, mFachI, 0.1, -afuera * 0.075); } else k2 = parte(s0, s1, y0, y1, m, gro + mas, 0);
      if (choca && y1 - y0 > 0.3) duros.push([x0 + dx * s0, z0 + dz * s0, x0 + dx * s1, z0 + dz * s1, gro / 2, yb + y0, yb + y1, k]); return k2; };
    const lleno = (s0, s1) => { // pared sin huecos en ese tramo, según el tipo
      if (t === 'c') { seg(s0, s1, 0, 0.12, mMarco); seg(s0, s1, 0.12, alto - 0.5, M.mVid); seg(s0, s1, alto - 0.5, alto, M.mFr); for (let q = s0 + 1.2; q < s1 - 0.1; q += 1.2) seg(q - 0.03, q + 0.03, 0.12, alto - 0.5, mMarco, false, 0.03); }
      else if (t === 'e') { seg(s0, s1, 0, alto - 0.55, M.mFach); seg(s0, s1, alto - 0.55, alto, M.mFr); }
      else if (t === 'g') { seg(s0, s1, 0, 0.9, mFachI); seg(s0, s1, 0.9, alto, mVidI); for (let q = s0 + 1.2; q < s1 - 0.1; q += 1.2) seg(q - 0.025, q + 0.025, 0.9, alto, mMarco, false, 0.03); }
      else if (t === 'gb') { seg(s0, s1, 0, 0.08, mBl); seg(s0, s1, 0.08, alto - 0.06, mVidI); seg(s0, s1, alto - 0.06, alto, mBl, false, 0.01); for (const q of [s0 + 0.025, s1 - 0.025]) seg(q - 0.025, q + 0.025, 0, alto, mBl, false, 0.02); for (let q = s0 + 1.2; q < s1 - 0.3; q += 1.2) seg(q - 0.025, q + 0.025, 0.08, alto, mBl, false, 0.02); }   // tabique de vidrio de piso a techo con perfil blanco
      else seg(s0, s1, 0, alto, t === 'm' ? mMov : mFachI); };
    let s = 0; for (const [h0, h1, q, hi] of H) { lleno(s, h0); s = Math.max(s, h1);
      if (q === 'v') { const vb = t === 'e' ? 0.9 : 0.12; seg(h0, h1, 0, vb, t === 'e' ? M.mFach : mMarco); seg(h0, h1, vb, alto - (t === 'e' ? 0.55 : 0.5), M.mVid); seg(h0, h1, alto - (t === 'e' ? 0.55 : 0.5), alto, t === 'e' || t === 'c' ? M.mFr : mFachI);
        seg(h0 - 0.05, h0 + 0.05, vb, alto - 0.55, mMarco, false, 0.03); seg(h1 - 0.05, h1 + 0.05, vb, alto - 0.55, mMarco, false, 0.03); seg((h0 + h1) / 2 - 0.03, (h0 + h1) / 2 + 0.03, vb, alto - 0.55, mMarco, false, 0.03); }
      else { const dintel = Math.min(2.2, alto - 0.3); seg(h0, h1, dintel, ext ? alto - 0.55 : alto, ext ? (t === 'c' ? M.mFr : M.mFach) : t === 'g' || t === 'gb' ? mVidI : mFachI); if (ext) seg(h0, h1, alto - 0.55, alto, M.mFr); // el dintel llega hasta la franja de arriba, sin pisarse con ella
        if (q !== 'pcd' && q !== 'pcd-') { const mp = q === 'pa' ? mBl : mMarco; seg(h0 - 0.04, h0 + 0.04, 0, dintel, mp, false, 0.03); seg(h1 - 0.04, h1 + 0.04, 0, dintel, mp, false, 0.03); }
        // la hoja: de l0 a l1 (en pv1 con paño fijo, solo la parte que abre), con la bisagra en «bis»; ab = para qué lado está abierta (sin abrir: undefined)
        const DK = p.id + '#m' + wi + '-' + hi, esP = !!PUERTA_PL[q], ab = esP && ctx && ctx.abiertaK ? ctx.abiertaK(DK) : undefined; let l0 = h0, l1 = h1, bis = h0;
        if (q === 'pv1') { const sola = h1 - h0 < 1.25, hw = sola ? h1 - h0 : Math.min(0.9, (h1 - h0) * 0.48); if (!sola) { if (inv) l0 = h1 - hw; else l1 = h0 + hw; } bis = inv ? h1 : h0; }
        if (q === 'pa') bis = inv ? h1 : h0;
        if (esP) { PTAS.push({ k: DK, x: x0 + dx * (l0 + l1) / 2, y: yb, z: z0 + dz * (l0 + l1) / 2, nx, nz });
          if (ab == null) duros.push([x0 + dx * l0, z0 + dz * l0, x0 + dx * l1, z0 + dz * l1, gro / 2 + 0.03, yb, yb + dintel, k, undefined, 'puerta']);   // cerrada: no se atraviesa (el camino al hacer clic sí pasa y la abre)
          if (q === 'pv1' && (l0 > h0 + 0.01 || l1 < h1 - 0.01)) { const [f0, f1] = l0 > h0 + 0.01 ? [h0, l0] : [l1, h1]; duros.push([x0 + dx * f0, z0 + dz * f0, x0 + dx * f1, z0 + dz * f1, gro / 2 + 0.03, yb, yb + dintel, k]); } }   // el paño fijo nunca se atraviesa
        if (q === 'pc' && ab == null) seg(h0 + 0.04, h1 - 0.04, 0, dintel, mPta, false);
        if (esP && ab != null && q !== 'pcd' && q !== 'pcd-') { // abierta: la hoja girada 90° desde la bisagra, hacia el lado contrario de quien la abrió
          const wl = l1 - l0, sg = ab > 0 ? 1 : -1, tow = bis === l0 ? 1 : -1, hx = x0 + dx * (bis + tow * 0.04), hz = z0 + dz * (bis + tow * 0.04), ga = gro / 2 + 0.02;
          const bA = (t0, t1, y0, y1, m, th) => { const k2 = new THREE.Mesh(CAJA, m); k2.scale.set(t1 - t0, y1 - y0, th); const tm = ga + (t0 + t1) / 2; k2.position.set(hx + nx * sg * tm, yb + (y0 + y1) / 2, hz + nz * sg * tm); k2.rotation.y = ang + Math.PI / 2; k2.castShadow = true; nv(k, k2); k2.userData.noChoca = true; g.add(k2); };
          if (q === 'pc') bA(0, wl, 0.01, dintel - 0.01, mPta, 0.045);
          else { const mf = q === 'pa' ? mBl : mat(os ? '#2b2420' : '#3b2f28', { roughness: 0.45, metalness: 0.35 }); bA(0.03, wl - 0.03, 0.07, dintel - 0.07, q === 'pa' ? mVidI : M.mVid, 0.02); bA(0, 0.06, 0, dintel, mf, 0.05); bA(wl - 0.06, wl, 0, dintel, mf, 0.05); bA(0, wl, 0, 0.08, mf, 0.05); bA(0, wl, dintel - 0.08, dintel, mf, 0.05); bA(wl - 0.16, wl - 0.13, 0.95, 1.15, mf, 0.14); }
          duros.push([hx + nx * sg * ga, hz + nz * sg * ga, hx + nx * sg * (ga + wl), hz + nz * sg * (ga + wl), 0.04, yb, yb + dintel, k, undefined, 'hoja']); }
        if (q === 'pv1' && ab != null) { const br = mat(os ? '#2b2420' : '#3b2f28', { roughness: 0.45, metalness: 0.35 }); if (l0 > h0 + 0.01 || l1 < h1 - 0.01) { const [f0, f1] = l0 > h0 + 0.01 ? [h0, l0] : [l1, h1]; seg(f0 + 0.02, f1 - 0.02, 0.02, dintel - 0.03, M.mVid, false, 0.02); seg(f0, f1, 0, 0.07, br, false, 0.06); seg(f0, f1, dintel - 0.08, dintel, br, false, 0.06); seg(l0 > h0 + 0.01 ? l0 - 0.035 : l1 - 0.035, l0 > h0 + 0.01 ? l0 + 0.035 : l1 + 0.035, 0, dintel, br, false, 0.06); }
          seg(h0, h0 + 0.07, 0, dintel, br, false, 0.06); seg(h1 - 0.07, h1, 0, dintel, br, false, 0.06); }
        if (q === 'pa' && ab != null) seg(h0, h1, dintel - 0.07, dintel + 0.02, mBl, false, 0.04);
        if (q === 'pv' && ab == null) { const br = mat(os ? '#2b2420' : '#3b2f28', { roughness: 0.45, metalness: 0.35 }), m = (h0 + h1) / 2; seg(h0 + 0.02, h1 - 0.02, 0.02, dintel - 0.03, M.mVid, false, 0.02);
          for (const [a, b] of [[h0, h0 + 0.09], [m - 0.05, m + 0.05], [h1 - 0.09, h1]]) seg(a, b, 0, dintel, br, false, 0.06); seg(h0, h1, dintel - 0.09, dintel, br, false, 0.06); seg(h0, h1, 0, 0.06, br, false, 0.06);
          for (const c of [m - 0.16, m + 0.12]) seg(c, c + 0.04, 0.95, 1.25, br, false, 0.1); }
        // pv1: puerta de vidrio de una hoja y paño fijo, perfil bronce. La hoja va del lado del primer número del hueco (en el plano)
        if (q === 'pv1' && ab == null) { const br = mat(os ? '#2b2420' : '#3b2f28', { roughness: 0.45, metalness: 0.35 }), sola = h1 - h0 < 1.25, hw = sola ? h1 - h0 : Math.min(0.9, (h1 - h0) * 0.48), cx = sola ? (inv ? h0 : h1) : inv ? h1 - hw : h0 + hw; seg(h0 + 0.02, h1 - 0.02, 0.02, dintel - 0.03, M.mVid, false, 0.02);
          for (const [a, b] of [[h0, h0 + 0.07], [h1 - 0.07, h1]].concat(sola ? [] : [[cx - 0.035, cx + 0.035]])) seg(a, b, 0, dintel, br, false, 0.06); seg(h0, h1, dintel - 0.08, dintel, br, false, 0.06); seg(h0, h1, 0, 0.07, br, false, 0.06);
          const hx = sola ? (inv ? h0 + 0.07 : h1 - 0.1) : inv ? cx + 0.07 : cx - 0.1; seg(hx, hx + 0.03, 0.96, 1.16, br, false, 0.12); seg(inv ? hx : hx - 0.1, inv ? hx + 0.13 : hx + 0.03, 1.04, 1.07, br, false, 0.16); }   // manija de palanca y cilindro
        // pa: puerta de aluminio blanco con vidrio, cierrapuertas arriba y electroimán del lado de la manija (va en el tabique de vidrio)
        if (q === 'pa' && ab == null) { seg(h0 + 0.02, h1 - 0.02, 0.1, dintel - 0.06, mVidI, false, 0.01); for (const [a, b] of [[h0, h0 + 0.07], [h1 - 0.07, h1]]) seg(a, b, 0, dintel, mBl, false, 0.04); seg(h0, h1, 0, 0.1, mBl, false, 0.03); seg(h0, h1, dintel - 0.07, dintel + 0.02, mBl, false, 0.04);
          const lado = inv ? -1 : 1, hb = inv ? h0 + 0.12 : h1 - 0.12; seg(hb - 0.015, hb + 0.015, 0.98, 1.12, mBl, false, 0.14); seg(Math.min(h0 + 0.08, h1 - 0.4), Math.min(h0 + 0.4, h1 - 0.1), dintel - 0.14, dintel - 0.06, mBl, false, 0.2);   // manija y cierrapuertas
          seg(lado > 0 ? h1 - 0.34 : h0 + 0.06, lado > 0 ? h1 - 0.06 : h0 + 0.34, dintel - 0.11, dintel - 0.05, mAcero, false, 0.13); }   // electroimán
        // pcd / pcd-: puerta corrediza de granero, hoja blanca colgada de un riel de aluminio sobre la pared (del lado de la normal o del otro), corre hacia el principio del hueco
        if (q === 'pcd' || q === 'pcd-') { const sd = q === 'pcd' ? 1 : -1, w = h1 - h0, mH = mat(os ? '#c9ccd0' : '#f7f7f5', { roughness: 0.55 }), co = ab != null ? -w + 0.08 : 0;   // abierta: la hoja corrida sobre la pared
          parte(h0 - 0.04 + co, h1 + 0.04 + co, 0.02, dintel + 0.02, mH, 0.035, sd * (gro / 2 + 0.03)); parte(h0 - w - 0.12, h1 + 0.1, dintel + 0.05, dintel + 0.1, mAcero, 0.03, sd * (gro / 2 + 0.02)); parte(h1 - 0.14 + co, h1 - 0.1 + co, 0.92, 1.18, mAcero, 0.012, sd * (gro / 2 + 0.05)); } } }
    lleno(s, len); }
  // escalera en U: primer tramo por el carril A desde la llegada hasta la meseta, meseta a media altura, segundo tramo por el carril B hasta el piso de arriba
  if (E) for (let k = 0; k < N - 1; k++) { const yb = k * hp, ym = yb + hp / 2, xm0 = X(E.meseta[0]), xm1 = X(E.meseta[1]), xl = X(E.llegada[0]), [a0, a1] = E.uA.map(Z), [b0, b1] = E.uB.map(Z), run = xl - xm1, n = Math.max(6, Math.round(hp / 2 / 0.17)), tr = run / n;
    // cada tramo es una losa con escalones (abajo queda hueco, como una escalera de hormigón), no un bloque macizo hasta el piso
    const it = [], losa = hp / 2 / n + 0.16; for (let i = 0; i < n; i++) { const yt = (i + 1) * hp / 2 / n, ha = Math.min(yt, losa), hb = Math.min(yt + hp / 2, losa); it.push([xl - (i + 0.5) * tr, yb + yt - ha / 2, (a0 + a1) / 2, 0, tr, ha, a1 - a0]); it.push([xm1 + (i + 0.5) * tr, ym + yt - hb / 2, (b0 + b1) / 2, 0, tr, hb, b1 - b0]); }
    // escalera de hierro (E.mat = 'hierro'): peldaños de chapa sin contrahuella, dos zancas por tramo, descanso de chapa y baranda de vidrio con pasamanos negro del lado de adentro
    const hie = E.mat === 'hierro'; if (hie) { it.length = 0; const mVg = mVidI.clone(); mVg.side = THREE.DoubleSide; const mH = mat(oscuro() ? '#4a5056' : '#2f3438', { roughness: 0.55, metalness: 0.45 }), up = new THREE.Vector3(0, 1, 0), pz = (m) => { m.userData.noChoca = true; m.userData.nivel = k; g.add(m); return m; };
      for (let i = 0; i < n; i++) { const yt = (i + 1) * hp / 2 / n; it.push([xl - (i + 0.5) * tr, yb + yt - 0.02, (a0 + a1) / 2, 0, tr * 1.02, 0.035, a1 - a0 - 0.03]); it.push([xm1 + (i + 0.5) * tr, ym + yt - 0.02, (b0 + b1) / 2, 0, tr * 1.02, 0.035, b1 - b0 - 0.03]); }
      const inA = a0 < b0 ? a1 : a0, inB = a0 < b0 ? b0 : b1, sA = a0 < b0 ? -1 : 1;   // borde de adentro de cada carril y hacia dónde queda el hueco
      for (const [c0, c1, x0, y0, x1, y1, zin, sg] of [[a0, a1, xl, yb, xm1, ym, inA, -sA], [b0, b1, xm1, ym, xl, yb + hp, inB, sA]]) { const L = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
        for (const z of [c0 + 0.008, c1 - 0.008]) { const m = pz(new THREE.Mesh(new THREE.BoxGeometry(L, 0.24, 0.012), mH)); m.position.set((x0 + x1) / 2, (y0 + y1) / 2 - 0.06, z); m.rotation.z = ang; m.castShadow = true; }
        const zg = zin - sg * 0.02, P = [[x0, y0 + 0.05], [x1, y1 + 0.05], [x1, y1 + 0.9], [x0, y0 + 0.9]], gv = new THREE.BufferGeometry(); gv.setAttribute('position', new THREE.Float32BufferAttribute([...P[0], zg, ...P[1], zg, ...P[2], zg, ...P[0], zg, ...P[2], zg, ...P[3], zg].map(Number), 3)); gv.computeVertexNormals(); pz(new THREE.Mesh(gv, mVg));
        const d = new THREE.Vector3(x1 - x0, y1 - y0, 0), pm = pz(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, d.length(), 8), mH)); pm.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.92, zg); pm.quaternion.setFromUnitVectors(up, d.normalize()); } }
    // pasamanos del lado de adentro de cada tramo (el hueco entre los dos carriles queda abierto, sin pared)
    if (!hie && Math.abs((a0 < b0 ? b0 - a1 : a0 - b1)) > 0.08) { const up = new THREE.Vector3(0, 1, 0), mP = M.mBar, za = a0 < b0 ? a1 - 0.04 : a0 + 0.04, zb = a0 < b0 ? b0 + 0.04 : b1 - 0.04;
      const caño = (P0, P1, r) => { const d = P1.clone().sub(P0), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mP); m.position.copy(P0).add(P1).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.userData.noChoca = true; m.userData.nivel = k; g.add(m); };
      for (const [z, x0, y0, x1, y1] of [[za, xl, yb, xm1, ym], [zb, xm1, ym, xl, yb + hp]]) { const V = (x, y) => new THREE.Vector3(x, y, z); caño(V(x0, y0 + 0.9), V(x1, y1 + 0.9), 0.022);
        for (let t = 0; t <= 1.001; t += 1 / Math.max(1, Math.round(Math.abs(x1 - x0) / 1.1))) { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; caño(V(x, y), V(x, y + 0.92), 0.016); } } }
    const mE = hie ? mat(oscuro() ? '#4a5056' : '#2f3438', { roughness: 0.55, metalness: 0.45 }) : M.mEsc, Lt = lote(g, CAJA, mE, it); if (Lt) { Lt.userData.noChoca = true; Lt.userData.nivel = k; }
    sc(nv(k, caja(g, xm0, ym - (hie ? 0.06 : 0.2), Math.min(a0, b0), xm1, ym, Math.max(a1, b1), mE)));
    suelos.push({ rampa: true, x0: xm1, x1: xl, z0: a0, z1: a1, xa: xl, xb: xm1, y0: yb, y1: ym }, { x0: xm0, x1: xm1, z0: Math.min(a0, b0), z1: Math.max(a1, b1), y: ym }, { rampa: true, x0: xm1, x1: xl, z0: b0, z1: b1, xa: xm1, xb: xl, y0: ym, y1: yb + hp });
    // baranda del piso de arriba alrededor del hueco: del lado del pasillo, sobre el carril A en la llegada, y entre carriles
    // (el carril A puede quedar de cualquiera de los dos lados: el pasillo está del lado de afuera de A y el hueco entre carriles, del lado de adentro)
    const ya = yb + hp, aMenor = a0 < b0, uP = aMenor ? a0 : a1, g0 = aMenor ? a1 : b1, g1 = aMenor ? b0 : a0; nv(k + 1, caja(g, xm0, ya, aMenor ? uP - 0.06 : uP, xl, ya + 1.0, aMenor ? uP : uP + 0.06, M.mBar, false)); nv(k + 1, caja(g, xl - 0.05, ya, a0, xl, ya + 1.0, a1, M.mBar, false));
    { const gm = (g0 + g1) / 2; nv(k + 1, caja(g, xm1, ya, gm - 0.025, xl, ya + 1.0, gm + 0.025, M.mBar, false)); } }   // entre carriles: baranda fina arriba; abajo el hueco queda abierto (sin muro)
  // techo: pretil oscuro y turbina de ventilación
  const Ht = N * hp; for (const [a, b, c, d] of [[-L / 2, -W / 2, L / 2, -W / 2 + 0.2], [-L / 2, W / 2 - 0.2, L / 2, W / 2], [-L / 2, -W / 2, -L / 2 + 0.2, W / 2], [L / 2 - 0.2, -W / 2, L / 2, W / 2]]) { nv(N, caja(g, a, Ht - 0.6, b, c, Ht + 0.05, d, M.mFr)); nv(N, caja(g, a, Ht + 0.05, b, c, Ht + 0.9, d, M.mFach)); }
  nv(N, cil(g, L / 2 - 2, Ht, -W / 2 + 1.5, 0.08, 0.7, mat('#9aa0a6', { metalness: 0.6, roughness: 0.4 }))); nv(N, cil(g, L / 2 - 2, Ht + 0.7, -W / 2 + 1.5, 0.28, 0.4, mat('#b9bec3', { metalness: 0.7, roughness: 0.35 }), BOLA));
  if (p.corte) g.traverse(m => { if (m.isMesh && m.userData.nivel > 0) m.visible = false; });
  // lo que no se atraviesa, en metros del edificio (sirve aunque el edificio esté girado): las paredes ya se anotaron una por una; el resto (losas, barandas, pretil) sale de su caja
  g.updateMatrixWorld(true); g.traverse(m => { if (!m.isMesh || m.isInstancedMesh || m.userData.noChoca) return; const b = new THREE.Box3().setFromObject(m); if (b.isEmpty() || b.max.y < 0.35) return; m.userData.noChoca = true;
    const ex = b.max.x - b.min.x, ez = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; const nv2 = m.userData.nivel || 0; duros.push(ex >= ez ? [b.min.x + ez / 2, cz, b.max.x - ez / 2, cz, ez / 2, b.min.y, b.max.y, nv2] : [cx, b.min.z + ex / 2, cx, b.max.z - ex / 2, ex / 2, b.min.y, b.max.y, nv2]); });
  // luz: paneles en el cielorraso de cada piso (de noche encendidos, con su mancha de luz en el piso) y apliques afuera, sobre las dos fachadas largas
  try { for (let k = 0; k < N; k++) { const it = [], yy = k * hp + hp - 0.26; for (let x = -L / 2 + 1.5; x < L / 2 - 0.9; x += 3) for (let z = -W / 2 + 1.4; z < W / 2 - 0.9; z += 2.6) it.push([x, yy, z, 0, 1.2, 0.03, 0.3]);
      const lp = lote(g, CAJA, os ? neon('#ffe6bd') : mat('#fffdf5', { roughness: 0.3, emissive: '#ffe9c4', emissiveIntensity: 0.55 }), it, false); if (lp) sc(nv(k, lp)); if (os) for (const q of it) { const pz = pozo(g, q[0], q[2], 2.4, '#ffd9a0', 0.15); pz.position.y = k * hp + 0.1; sc(nv(k, pz)); } }
    const nA = Math.max(1, Math.round((L - 3) / 6)); for (const zz of [-W / 2 - 0.13, W / 2 + 0.13]) for (let i = 0; i <= nA; i++) { const x = -L / 2 + 1.5 + i * (L - 3) / nA, ya = Math.min(hp - 0.45, 3.1); caja(g, x - 0.16, ya, zz - 0.11, x + 0.16, ya + 0.09, zz + 0.11, mat('#2a2c31', { metalness: 0.6, roughness: 0.4 }), false); caja(g, x - 0.13, ya - 0.012, zz - 0.09, x + 0.13, ya, zz + 0.09, os ? neon('#ffe2b0') : mat('#f4f1e6', { roughness: 0.3 }), false); if (os) sc(pozo(g, x, zz + Math.sign(zz) * 1.3, 3.8, '#ffd9a0', 0.3)); } } catch (e) { console.warn('luz del edificio', e); }
  g.userData.segs = duros; g.userData.suelos = suelos; g.userData.altoPiso = hp; g.userData.pisos = N; g.userData.puertasPl = PTAS; return g; }

// ---------- nave logística: el galpón de un parque, con el frente hacia +z. Andenes numerados (portón, marco, visera y defensas), portones a nivel,
// oficina de dos plantas en una punta, pretil, banda oscura arriba y techo liso, con claraboyas o con paneles. Las medidas son las de la maqueta de Ondi.
// p.andenesEn = [[metros desde la punta izquierda, número]] fija cada andén; si no viene, se reparten p.andenes a lo largo. p.nivelEn = portones a nivel.
// p.cajas = [[u0, u1, v0, v1, y0, y1, color]] agrega volúmenes propios del lugar (un alero, un anexo) en metros del frente: u a lo largo, v hacia afuera.
const NAVE = { claro: { zocalo: '#D2D9DF', pretil: '#DAE1E6', banda: '#2B333B', porton: '#AAB5BF', liston: '#96A1AB', marco: '#59636C', goma: '#2E343A', vidrio: '#B4CEDC', clara: '#D3E6EE', panel: '#3D5466', aire: '#C6CED5' },
  oscuro: { zocalo: '#45515C', pretil: '#64717D', banda: '#20282F', porton: '#76838E', liston: '#67737D', marco: '#2E3841', goma: '#1c2125', vidrio: '#E2BC6E', clara: '#4A7486', panel: '#2A4459', aire: '#6A7682' } };
const SIETE = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgecd', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' };
export function andenesDe(p) { const L = p.ancho; if (Array.isArray(p.andenesEn)) return p.andenesEn.filter(q => q[0] > 2 && q[0] < L - 2); const n = Math.max(0, p.andenes | 0); if (!n) return [];
  const a = p.anexo === 'izq' ? 15 : 3, b = L - (p.anexo === 'der' ? 15 : 3), paso = Math.min(6.5, (b - a) / n), ini = (a + b) / 2 - paso * (n - 1) / 2, d0 = p.desde ?? 1; if (paso < 4) return andenesDe({ ...p, andenes: Math.floor((b - a) / 4) });
  return Array.from({ length: n }, (_, i) => [ini + i * paso, d0 + i]); }
function naveLog(p) { const PIS = [], SG = [], HUE = [], g = new THREE.Group(), os = oscuro(), K = os ? NAVE.oscuro : NAVE.claro, L = p.ancho, w = L / 2, d = p.fondo / 2, h = p.alto, e = 0.25, CH = { perfil: p.perfil || 'trapezoidal', terminacion: p.terminacion || 'prepintada' };
  const pa = chapaReal(os ? mix(p.color, '#000', 0.5) : p.color, CH), liso = mat(os ? mix(p.color, '#000', 0.5) : p.color, { roughness: 0.7 }), M = (k, o) => mat(K[k], o);
  const fr = (u0, u1, v0, v1, y0, y1, m, s = true) => caja(g, -w + u0, y0, d + v0, -w + u1, y1, d + v1, m, s);
  cajaT(g, -w, 0, -d, w, h, -d + e, pa, MCH); cajaT(g, -w, 0, -d, -w + e, h, d, pa, MCH); cajaT(g, w - e, 0, -d, w, h, d, pa, MCH); cajaT(g, -w, 0, d - e, w, h, d, pa, MCH);
  for (const [x0, z0, x1, z1] of [[-w, -d, w, -d + e], [-w, d - e, w, d], [-w, -d, -w + e, d], [w - e, -d, w, d]]) caja(g, x0 - 0.08, 0, z0 - 0.08, x1 + 0.08, 1.2, z1 + 0.08, M('zocalo'));
  const t = cajaT(g, -w + e, h - 0.15, -d + e, w - e, h, d - e, chapaReal(os ? mix(p.techo, '#000', 0.55) : p.techo, { perfil: CH.perfil, terminacion: 'galvanizada' }), MCH); t.userData.techo = true; sombraDeApoyo(g, w, d, { fuerza: os ? 0.22 : 0.4 });
  for (const [x0, z0, x1, z1] of [[-w - 0.05, -d - 0.05, w + 0.05, -d + 0.45], [-w - 0.05, d - 0.45, w + 0.05, d + 0.05], [-w - 0.05, -d + 0.45, -w + 0.45, d - 0.45], [w - 0.45, -d + 0.45, w + 0.05, d - 0.45]]) caja(g, x0, h, z0, x1, h + 0.8, z1, M('pretil'));
  const ax = p.anexo === 'izq' ? [-0.2, 12] : p.anexo === 'der' ? [L - 12, L + 0.2] : null; if (p.banda !== false && h > 7) fr(p.anexo === 'izq' ? 12 : 0, p.anexo === 'der' ? L - 12 : L, 0, 0.12, h - 2.4, h - 0.6, M('banda'), false);
  // techo: claraboyas a lo largo del lado mayor, o paneles solares; y los equipos de aire
  const arriba = [], cub = p.cubierta || 'lisa';
  if (cub === 'claraboyas') { if (L >= p.fondo) for (let z = -d + 6; z < d - 4; z += 9) arriba.push([0, h + 0.14, z + 0.6, 0, L - 10, 0.26, 1.2, K.clara]); else for (let x = -w + 6; x < w - 4; x += 9) arriba.push([x + 0.6, h + 0.14, 0, 0, 1.2, 0.26, p.fondo - 10, K.clara]); }
  if (cub === 'solar') { const S = p.solarEn || [3, L - 3, 3, p.fondo - 3]; for (let x = S[0]; x < S[1] - 7; x += 7.4) for (let z = S[2]; z < S[3] - 5; z += 5.4) arriba.push([-w + x + 3.5, h + 0.5, -d + z + 2.5, 0, 7, 0.3, 5, K.panel]); }
  for (let i = 0, na = p.aires ?? (L > 30 ? 4 : 0); i < na; i++) arriba.push([-w + L * (0.2 + i * 0.2), h + 0.85, 0, 0, 3.4, 1.5, 2.8, K.aire]);
  const lt = lote(g, CAJA, mat('#ffffff', { roughness: 0.5, metalness: 0.2 }), arriba); if (lt) lt.userData.techo = true;
  // oficina al frente: dos plantas con ventanas corridas
  if (ax) { const ha = Math.min(8.6, h - 0.4), [u0, u1] = ax; fr(u0, u1, -9, 2.6, 0, ha, liso); fr(u0 - 0.1, u1 + 0.1, -9.1, 2.7, ha, ha + 0.5, M('pretil'));
    const vi = mat(K.vidrio, os ? { emissive: K.vidrio, emissiveIntensity: 0.55, roughness: 0.3 } : { roughness: 0.12, metalness: 0.5 }); for (const y of [1.4, 5]) { if (y + 2.4 > ha - 0.2) break; fr(u0 + 0.6, u1 - 0.6, 2.6, 2.64, y, y + 2.4, vi, false); const xl = p.anexo === 'izq' ? u0 - 0.04 : u1; fr(xl, xl + 0.04, -8.4, 2.0, y, y + 2.4, vi, false); } }
  // andenes: marco, portón con listones, visera, defensas de goma y la chapa con el número
  const placa = mat(p.placa || '#1F4D3A', { roughness: 0.6 }), bl = mat('#ffffff', os ? { emissive: '#ffffff', emissiveIntensity: 0.35 } : {}), am = mat('#F2C230'), ace = mat(os ? '#4a525a' : '#8a9299', { metalness: 0.65, roughness: 0.42 });
  const num = (n, uc, y0 = 5.95) => { const txt = String(n), W = 0.22, H = 0.36, T = 0.05, yb = y0 + 0.07; fr(uc - 0.24 - txt.length * 0.17, uc + 0.24 + txt.length * 0.17, 0.32, 0.37, y0, y0 + 0.5, placa, false);
    [...txt].forEach((c, i) => { const x = uc + (i - (txt.length - 1) / 2) * 0.34, q = (a, b, y, yy) => fr(x + a, x + b, 0.37, 0.385, yb + y, yb + yy, bl, false);
      for (const k of SIETE[c] || '') { if (k === 'a') q(-W / 2, W / 2, H - T, H); if (k === 'd') q(-W / 2, W / 2, 0, T); if (k === 'g') q(-W / 2, W / 2, H / 2 - T / 2, H / 2 + T / 2); if (k === 'b') q(W / 2 - T, W / 2, H / 2, H); if (k === 'c') q(W / 2 - T, W / 2, 0, H / 2); if (k === 'f') q(-W / 2, -W / 2 + T, H / 2, H); if (k === 'e') q(-W / 2, -W / 2 + T, 0, H / 2); } }); };
  const AN = andenesDe(p); g.userData.andenes = AN.filter(q => q[2] !== 'simple').map(([u, n]) => ({ x: -w + u, z: d, n }));
  for (const [u, n, k] of AN) { if (k === 'simple') { fr(u - 1.75, u + 1.75, 0, 0.3, 1.0, 4.85, M('marco')); fr(u - 1.5, u + 1.5, 0, 0.34, 1.2, 4.6, M('porton'), false); for (let y = 1.75; y < 4.5; y += 0.7) fr(u - 1.5, u + 1.5, 0, 0.36, y, y + 0.05, M('liston'), false); if (n != null && n !== '' && h > 6.8) num(n, u); continue; }
    fr(u - 1.9, u + 1.9, 0, 0.32, 0.9, 5.2, M('marco')); fr(u - 1.6, u + 1.6, 0, 0.4, 1.2, 4.9, M('porton'), false); for (let y = 1.7; y < 4.8; y += 0.7) fr(u - 1.6, u + 1.6, 0, 0.43, y, y + 0.06, M('liston'), false);
    fr(u - 1.05, u + 1.05, 0.4, 0.62, 1.1, 1.2, ace); fr(u - 1, u + 1, 0.62, 0.67, 0.8, 1.2, ace); fr(u - 1, u + 1, 0.67, 0.68, 1.08, 1.18, am, false); fr(u - 1, u + 1, 0.67, 0.68, 0.84, 0.9, am, false);
    fr(u - 0.35, u + 0.35, 0.43, 0.45, 2.55, 2.85, mat(os ? '#ffdcaa' : '#2c3640', { roughness: 0.2, metalness: 0.3 }), false); // mirilla
    if (p.abrigo) { const go = mat(os ? '#141618' : '#24272a', { roughness: 0.9 }); fr(u - 2.15, u + 2.15, 0.32, 0.95, 4.75, 5.9, go); fr(u - 2.15, u - 1.62, 0.32, 0.9, 1.15, 4.75, go); fr(u + 1.62, u + 2.15, 0.32, 0.9, 1.15, 4.75, go); }
    SG.push([-w + u - 1.5, d + 0.35, -w + u + 1.5, d + 0.35, 0.36, 0.8, 1.5]); if (p.abrigo) SG.push([-w + u - 1.85, d + 0.63, -w + u + 1.85, d + 0.63, 0.32, 1.15, 5.9]);
    if (h > 6.2 && !p.abrigo) fr(u - 2.1, u + 2.1, 0, 1.6, 5.4, 5.7, M('pretil')); fr(u - 1.5, u - 1.1, 0, 0.6, 0.9, 1.5, M('goma'), false); fr(u + 1.1, u + 1.5, 0, 0.6, 0.9, 1.5, M('goma'), false); if (n != null && n !== '' && h > 6.8) num(n, u); }
  // losa de hormigón frente a los andenes: donde paran y maniobran los camiones nunca hay pasto
  if (AN.length && +p.losa > 0) { const us = AN.map(q => q[0]), a = Math.max(0, Math.min(...us) - 4.5), b = Math.min(L, Math.max(...us) + 4.5), P = +p.losa;
    const k = area(g, [[-w + a, d + 0.02], [-w + b, d + 0.02], [-w + b, d + P], [-w + a, d + P]], 0.035, matSuelo(p.losaMat === 'adoquin' ? 'adoquin' : 'hormigon', { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -2 }) || mat(suelo('hormigon'), { roughness: 0.95 })); if (k) k.userData.noChoca = true; }
  // pintura del piso: una calle por andén (líneas amarillas de 16 m) y la franja rayada al pie de los portones
  if (AN.length) { const pin = mat(os ? '#b89a3a' : '#E5C35A', { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -8 }), us = AN.map(q => q[0]), it = [];
    us.forEach((u, i) => { it.push([-w + u - 2.5, 0.05, d + 8.2, 0, 0.16, 0.012, 15.6]); if (i === us.length - 1 || us[i + 1] - u > 6.5) it.push([-w + u + 2.5, 0.05, d + 8.2, 0, 0.16, 0.012, 15.6]); it.push([-w + u, 0.05, d + 0.9, 0, 3.4, 0.012, 0.16]); });
    const lp = lote(g, CAJA, pin, it, false); if (lp) lp.userData.noChoca = true; }
  // alero sobre los andenes (p.alero = metros desde la pared hasta la línea de columnas): chapa con caída hacia afuera, columnas entre andenes y viga. Los camiones quedan abajo.
  if (+p.alero > 0 && AN.length) { const A = +p.alero, us = AN.map(q => q[0]); let u0 = Math.max(p.anexo === 'izq' ? 12.6 : 0.3, Math.min(...us) - 4.2), u1 = Math.min(p.anexo === 'der' ? L - 12.6 : L - 0.3, Math.max(...us) + 4.2), prof = A + 1.9, yc = Math.min(h - 1.6, 6.05), cae = Math.min(0.9, prof * 0.06), alt = v => yc + cae / 2 - cae * v / prof;
    const RA = rampasDe(p, AN, L); for (const [ru, rl, rs] of RA) { if (rs > 0) u1 = Math.min(L - 0.3, Math.max(u1, ru + 2.2 + rl)); else u0 = Math.max(0.3, Math.min(u0, ru - 2.2 - rl)); }
    const tc = cajaT(g, -w + u0, yc - 0.07, d + 0.1, -w + u1, yc + 0.07, d + prof, chapaReal(os ? mix(p.techo, '#000', 0.55) : p.techo, { perfil: CH.perfil, terminacion: 'galvanizada' }), MCH); tc.rotation.x = Math.atan2(cae, prof); tc.userData.techo = true;
    const ac = mat(os ? '#4a545d' : '#8d979f', { metalness: 0.5, roughness: 0.5 }), cols = [u0 + 0.35]; for (let i = 0; i < us.length - 1; i++) { const m = (us[i] + us[i + 1]) / 2; if (m - cols[cols.length - 1] >= 8.5 && u1 - 0.35 - m >= 5) cols.push(m); } cols.push(u1 - 0.35);
    const hc = alt(A) - 0.09; for (const u of cols) { SG.push([-w + u, d + A, -w + u, d + A, 0.57, 0, hc]); fr(u - 0.17, u + 0.17, A - 0.17, A + 0.17, 0, hc - 0.34, ac); fr(u - 0.4, u + 0.4, A - 0.4, A + 0.4, 0, 0.5, am); fr(u - 0.09, u + 0.09, 0.2, A, alt(A / 2) - 0.36, alt(A / 2) - 0.12, ac, false).rotation.x = Math.atan2(cae, prof); }
    fr(u0, u1, A - 0.13, A + 0.13, hc - 0.34, hc, ac); fr(u0, u1, prof - 0.08, prof, alt(prof) - 0.2, alt(prof) + 0.12, M('pretil'), false);
    if (os) fr(u0 + 0.5, u1 - 0.5, A - 0.05, A + 0.05, hc - 0.4, hc - 0.34, neon('#ffe2b0'), false); }
  for (const [u, largo = 12, sen = 1] of rampasDe(p, AN, L)) { const hp = 1.2, an = 3.6, hor = mat(os ? '#4c5157' : '#c9cbc7', { roughness: 0.92, side: THREE.DoubleSide }), b0 = u + sen * 2.2, b1 = b0 + sen * largo;
    const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(largo, 0), new THREE.Vector2(0, hp)]), rg = new THREE.ExtrudeGeometry(sh, { depth: an, bevelEnabled: false }), rm = new THREE.Mesh(rg, hor);
    rm.scale.x = sen; rm.position.set(-w + b0, 0, d + 0.02); rm.castShadow = rm.receiveShadow = true; g.add(rm); fr(u - 2.2, u + 2.2, 0, an, 0, hp, hor); // descanso frente al portón
    fr(u - 1.8, u + 1.8, 0, 0.32, hp, hp + 3.8, M('marco')); fr(u - 1.6, u + 1.6, 0.32, 0.36, hp, hp + 3.6, mat('#16191C'), false);
    const ba = [], n = Math.max(2, Math.round(largo / 1.5)); for (let i = 0; i <= n; i++) { const t = i / n, uu = b0 + (b1 - b0) * t, y = hp * (1 - t); ba.push([-w + uu, y + 0.5, d + an - 0.08, 0, 0.05, 1, 0.05]); }
    lote(g, CIL, am, ba); const pa = new THREE.Mesh(CIL, am), dl = Math.hypot(largo, hp); pa.scale.set(0.05, dl, 0.05); pa.rotation.z = sen * Math.atan2(largo, hp); pa.position.set(-w + (b0 + b1) / 2, hp / 2 + 1, d + an - 0.08); g.add(pa);
    PIS.push({ x0: -w + u - 2.2, x1: -w + u + 2.2, z0: d, z1: d + an, y: hp }, { rampa: true, x0: -w + Math.min(b0, b1), x1: -w + Math.max(b0, b1), z0: d, z1: d + an, xa: -w + b0, xb: -w + b1, y0: hp, y1: 0 }); SG.push([-w + b0, d + an - 0.08, -w + b1, d + an - 0.08, 0.05, 0, hp + 1.5]); }
  for (const q of p.puertasEn || []) { const u = Array.isArray(q) ? q[0] : q, y0 = AN.length && !(Array.isArray(q) && q[1] === 'piso') ? 1.2 : 0; if (!y0) HUE.push([u - 0.62, u + 0.62]); fr(u - 0.62, u + 0.62, 0, 0.3, y0, y0 + 2.25, M('marco')); fr(u - 0.5, u + 0.5, 0.3, 0.34, y0, y0 + 2.12, M('porton'), false); fr(u + 0.3, u + 0.4, 0.33, 0.37, y0 + 1, y0 + 1.12, M('goma'), false);
    if (y0) { const ac = mat(os ? '#5b6168' : '#8d9399', { roughness: 0.5, metalness: 0.5 }); fr(u - 0.75, u + 0.75, 0, 1.1, y0 - 0.06, y0, ac); for (let i = 0; i < 4; i++) fr(u - 0.55, u + 0.55, 1.1 + i * 0.28, 1.38 + i * 0.28, y0 - 0.3 * (i + 1) - 0.04, y0 - 0.3 * (i + 1), ac);
      PIS.push({ x0: -w + u - 0.75, x1: -w + u + 0.75, z0: d, z1: d + 1.1, y: y0 }, { rampa: 'z', x0: -w + u - 0.55, x1: -w + u + 0.55, z0: d + 1.1, z1: d + 2.22, za: d + 1.1, zb: d + 2.22, y0, y1: 0 });
      for (const sx of [-0.62, 0.62]) { fr(u + sx - 0.025, u + sx + 0.025, 1.05, 1.1, y0, y0 + 1.0, am); fr(u + sx - 0.025, u + sx + 0.025, 2.2, 2.25, 0, 1.0, am); } } }
  for (const [u, n] of nivelesDe(p, AN, L)) { HUE.push([u - 2.05, u + 2.05]); fr(u - 2.3, u + 2.3, 0, 0.3, 0, 4.9, M('marco')); fr(u - 2.05, u + 2.05, 0.3, 0.34, 0, 4.65, mat('#16191C'), false); if (n != null) num(n, u); for (const s of [-1, 1]) fr(u + s * 2.75 - 0.16, u + s * 2.75 + 0.16, 0.5, 0.82, 0, 1.15, am); }
  for (const c of p.cajas || []) { if (c[7] != null) num(c[7], (c[0] + c[1]) / 2, c[4]); else fr(c[0], c[1], c[2], c[3], c[4], c[5], mat(os && c[6] && /^#[EF]/i.test(c[6]) ? mix(c[6], '#000', 0.5) : c[6] || p.color, { roughness: 0.7 })); }
  if (os) { const nm = neon(acento()); for (const [x0, z0, x1, z1] of [[-w, -d - 0.05, w, -d], [-w - 0.05, -d, -w, d], [w, -d, w + 0.05, d]]) caja(g, x0, h - 0.5, z0, x1, h - 0.38, z1, nm, false); AN.forEach(([u]) => { brillo(g, -w + u, 6.4, d + 0.6, 3.2, '#ffe2b0', 0.7); pozo(g, -w + u, d + 6.5, 8, '#ffcf8a', 0.24); }); // cada andén con su luz y su charco de luz en el piso
    if (ax) pozo(g, -w + (ax[0] + ax[1]) / 2, d + 6, 9, '#ffe9c4', 0.2); }
  if (+p.colInt > 0) { const sp = Math.max(6, +p.colInt), it = [], nu = Math.max(1, Math.round(L / sp)), nv = Math.max(1, Math.round(p.fondo / sp)), cm = mat(os ? '#4c5560' : '#c9ced3', { roughness: 0.6, metalness: 0.2 });
    for (let i = 1; i < nu; i++) for (let j = 1; j < nv; j++) { it.push([-w + i * L / nu, (h - 0.6) / 2, -d + j * p.fondo / nv, 0, 0.45, h - 0.6, 0.45]); SG.push([-w + i * L / nu, -d + j * p.fondo / nv, -w + i * L / nu, -d + j * p.fondo / nv, 0.5, 0, h]); }
    lote(g, CAJA, cm, it); const pie = mat(os ? '#7a6a22' : '#F2C230', { roughness: 0.6 }); lote(g, CAJA, pie, it.map(q => [q[0], 0.5, q[2], 0, 0.7, 1, 0.7]), false); }
  // lo que no se atraviesa a pie: las cuatro paredes, la oficina y los volúmenes propios
  // puerta de personal en el frente, en la punta contraria a la oficina: por ahí se entra a pie
  const pu = p.puerta !== 'no', uP = (p.anexo === 'izq') !== (p.puerta === 'otra') ? L - 2.2 : 2.2; if (pu) { fr(uP - 0.62, uP + 0.62, 0, 0.3, 0, 2.25, M('marco')); fr(uP - 0.5, uP + 0.5, 0.3, 0.33, 0.05, 2.15, mat(os ? '#8fa0ad' : '#dfe4e8', { roughness: 0.5 }), false); fr(uP + 0.32, uP + 0.4, 0.33, 0.37, 1.0, 1.12, M('goma'), false); }
  // el frente es macizo salvo por donde se entra a pie: la puerta de personal, las puertas a nivel del piso y los portones a nivel (abiertos)
  if (pu) HUE.push([uP - 0.62, uP + 0.62]); HUE.sort((a, b) => a[0] - b[0]); const ep = e / 2 + 0.08, ef = ep + 0.15, zf = d - e / 2 + 0.15, sg = [[-w, -d + e / 2, w, -d + e / 2, ep, 0, h], [-w + e / 2, -d, -w + e / 2, d, ep, 0, h], [w - e / 2, -d, w - e / 2, d, ep, 0, h]];   // el frente, más grueso hacia afuera: marcos y portones sobresalen 30 cm
  { let a = 0; for (const [h0, h1] of HUE) { if (h0 - ef > a) sg.push([-w + a, zf, -w + h0 - ef, zf, ef, 0, h]); a = Math.max(a, h1 + ef); } if (a < L) sg.push([-w + a, zf, w, zf, ef, 0, h]); }
  g.userData.pasos = HUE.map(([h0, h1]) => [-w + h0, d - 0.5, -w + h1, d + 0.6]);   // por acá se pasa aunque se vea la puerta (para la revisión de físicas)
  // por dentro: piso, estanterías con mercadería y luces colgantes. Se ve apagando «Techos» en Capas (en el celular no se arma, para no pesar)
  if (p.interior !== false && L > 24 && p.fondo > 26 && !matchMedia('(pointer:coarse)').matches) { let sm = 11; for (const c of String(p.id || 'n')) sm = (sm * 31 + c.charCodeAt(0)) % 2147483647; const az = () => { sm = (sm * 16807 + 11) % 2147483647; return (sm & 0xffff) / 0xffff; };
    const gr = L * p.fondo > 30000, paso = gr ? 8.4 : 5.8, bahia = gr ? 3.6 : 2.7, niv = Math.max(2, Math.min(5, Math.floor((h - 2.4) / 1.9))), hR = niv * 1.9 + 0.3, z0 = -d + 2.4, z1 = d - 15, it = [], CAR = os ? ['#6b5433', '#7a6a4c', '#4d3d26', '#77736a', '#3f5565', '#5e645c'] : ['#b98a4e', '#c9a46a', '#8a6a3c', '#d8d2c4', '#6f8fa8', '#a8b0a4'], azul = os ? '#274a6e' : '#2f5f9e', nar = os ? '#8a4a1c' : '#e07b2a';
    for (let x = -w + 4; x < w - 4; x += paso) { for (let z = z0; z < z1 - bahia; z += bahia) { it.push([x - 1.15, hR / 2, z, 0, 0.1, hR, 0.1, azul], [x + 1.15, hR / 2, z, 0, 0.1, hR, 0.1, azul]);
        for (let n = 0; n < niv; n++) { const y = n * 1.9; if (n) it.push([x, y + 0.02, z + bahia / 2, 0, 2.4, 0.1, bahia, nar]); if (az() < 0.8) { const hc = 0.8 + az() * 0.85; it.push([x, y + 0.12 + hc / 2, z + bahia / 2, 0, 2.1, hc, bahia - 0.35, CAR[Math.floor(az() * CAR.length)]]); } } }
      sg.push([x, z0, x, z1, 1.25, 0, hR, 0, 'int']); }
    const li = lote(g, CAJA, mat('#ffffff', { roughness: 0.8 }), it, false); if (li) { li.userData.interior = true; li.visible = false; g.userData.interiorMalla = li; }
    const ps = caja(g, -w + e, 0, -d + e, w - e, 0.07, d - e, mat(os ? '#5b646c' : '#c9cdd0', { roughness: 0.32, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), false); ps.userData.interior = true; ps.visible = false;
    const lz = []; for (let x = -w + 6; x < w - 5; x += 12) for (let z = -d + 6; z < d - 5; z += 12) lz.push([x, h - 0.9, z, 0, 1.4, 0.12, 0.5]); const ll = lote(g, CAJA, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff1cc', emissiveIntensity: os ? 2.6 : 0.5 }), lz, false); if (ll) { ll.userData.interior = true; ll.visible = false; } }
  // extractores en el techo
  { const ex = []; for (let x = -w + 9; x < w - 8; x += 16) ex.push([x, h + 0.42, d * 0.35, 0, 0.9, 0.7, 0.9], [x + 8, h + 0.42, -d * 0.35, 0, 0.9, 0.7, 0.9]); const le = lote(g, CIL, mat(os ? '#6a7682' : '#b9c0c6', { metalness: 0.6, roughness: 0.4 }), ex); if (le) le.userData.techo = true; }
  const CJ = []; if (ax) CJ.push([-w + ax[0], d - 9, -w + ax[1], d + 2.6, 0, 8.6]);   // la oficina, maciza (cajas en metros de la pieza: x0, z0, x1, z1, y0, y1)
  for (const c of p.cajas || []) if (c[7] == null && c[4] < 1.6 && c[5] > 0.5) CJ.push([-w + Math.min(c[0], c[1]), d + Math.min(c[2], c[3]), -w + Math.max(c[0], c[1]), d + Math.max(c[2], c[3]), c[4], c[5]]);
  g.userData.segs = sg.concat(SG); g.userData.pisables = PIS; g.userData.cajasL = CJ; return g; }

// ---------- juntar en un solo dibujo las partes de una pieza que comparten material (menos llamadas a la placa de video) ----------
const _inv = new THREE.Matrix4(), _mm = new THREE.Matrix4();
function aplanar(g) { g.updateMatrixWorld(true); _inv.copy(g.matrixWorld).invert(); const grupos = new Map();
  g.traverse(k => { if (!k.isMesh || k.isInstancedMesh || k.isSkinnedMesh || Array.isArray(k.material) || k.renderOrder || k.userData.techo || k.userData.campo) return;
    const sig = k.material.uuid + '|' + Object.keys(k.geometry.attributes).sort().join(',') + '|' + k.castShadow + k.receiveShadow; (grupos.get(sig) || grupos.set(sig, []).get(sig)).push(k); });
  for (const lista of grupos.values()) { if (lista.length < 2) continue; const geos = lista.map(k => { const q = k.geometry.index ? k.geometry.toNonIndexed() : k.geometry.clone(); q.applyMatrix4(_mm.multiplyMatrices(_inv, k.matrixWorld)); return q; });
    const geo = mergeGeometries(geos); geos.forEach(q => q.dispose()); if (!geo) continue; const m = new THREE.Mesh(geo, lista[0].material); m.castShadow = lista[0].castShadow; m.receiveShadow = lista[0].receiveShadow;
    // las partes que se juntan siguen siendo cosas sueltas para caminar (si no, la caja de la malla junta cubre todo lo de en medio)
    m.userData.partes = lista.filter(k => !k.userData.noChoca).map(k => { if (!k.geometry.boundingBox) k.geometry.computeBoundingBox(); return { bb: k.geometry.boundingBox.clone(), mm: new THREE.Matrix4().multiplyMatrices(_inv, k.matrixWorld), tipo: k.geometry.type }; });
    if (!m.userData.partes.length) m.userData.noChoca = true; if (lista.every(k => k.userData.interior)) m.userData.interior = true;
    for (const k of lista) k.parent.remove(k); g.add(m); } }

// ---------- armar una pieza completa en su lugar ----------
// ¿la pieza se apoya en el piso de un edificio de oficinas? Solo lo que va de pie en el suelo (rack de piso o abierto, muebles) y adentro de la planta de un edificio
const PISO_EDI = 0.07;
function sobrePiso(q, ctx) { if (!((q.t === 'rack' && (q.clase || 'piso') !== 'pared') || q.t === 'mueble') || (+q.y || 0) > 0.02 || !ctx.piezas) return false; const L = ctx.piezas(); if (!L) return false;
  for (const e of L) { if (e.t !== 'edificio' || e.x == null) continue; const d = { ...TIPOS.edificio.def, ...e }, dx = (q.x || 0) - e.x, dz = (q.z || 0) - e.z, c = Math.cos(e.r || 0), s = Math.sin(e.r || 0);
    if (Math.abs(c * dx - s * dz) < d.ancho / 2 - 0.1 && Math.abs(s * dx + c * dz) < d.fondo / 2 - 0.1) return true; } return false; }
// los muebles se apoyan en el piso terminado del recinto donde están (4,5 cm sobre el cero de la planta; antes las patas y las ruedas quedaban enterradas) y lo que va arriba de ellos sube igual
const PISO_REC = 0.045; let CON_PISO = { L: null, n: -1, F: [] };
export function alturaPiso(q, ctx) { const L = ctx && ctx.piezas ? ctx.piezas() : null; if (!L || q.x == null) return 0; if (CON_PISO.L !== L || CON_PISO.n !== L.length) CON_PISO = { L, n: L.length, F: L.filter(p => p.t === 'recinto' && p.pts) }; const nv = nivelDe(q); for (const p of CON_PISO.F) if (p.piso !== 'sin' && nivelDe(p) === nv && enPoli(q.x, q.z || 0, p.pts)) return PISO_REC;
  return !nv && (q.t !== 'mueble' || (+q.y || 0) <= 0.02 ? sobrePiso(q, ctx) : sobrePiso({ ...q, y: 0 }, ctx)) ? PISO_EDI : 0; }
// una pieza de obra apoyada más arriba (la baranda de una pasarela, un pilar del primer piso): sube lo de adentro
function subir(g, p) { if (+p.y) for (const k of g.children) k.position.y += +p.y; return g; }
export function armarPieza(p, ctx = {}) { const T = TIPOS[p.t]; if (!T) return null; const q = { ...T.def, ...p, ...p._pinta };
  const g = T.armar(q, ctx) || new THREE.Group(); if (!g.userData.sinAplanar) aplanar(g); if (T.forma === 'punto') { const E = q.t !== 'playa' && q.t !== 'relieve' && entorno(ctx); g.position.set(q.x || 0, E && E.playas.length ? E.cota(q.x || 0, q.z || 0) : 0, q.z || 0); g.rotation.y = q.t === 'relieve' ? 0 : q.r || 0; if (q.t === 'relieve') entorno(ctx); } else if (q.t === 'loma' || q.t === 'playa') entorno(ctx);   // el terreno que sube también se pisa, aunque no haya otra pieza que lo calcule
  const nv = nivelDe(q); if (nv) g.position.y += nv * ALTO_PLANTA;   // los equipos guardan su altura desde el piso de su planta
  if (q.t === 'mueble') { const y = alturaPiso(q, ctx); g.userData.piso = y; g.position.y += y; } else if (!nv && T.forma === 'punto' && sobrePiso(q, ctx)) g.position.y += PISO_EDI;   // un rack de piso o un mueble adentro de un edificio se apoya en su piso (0,07 m), no en el terreno
  if (q.t === 'recinto') platRev(); if (T.g !== 'Terreno' && q.t !== 'claraboya' && q.t !== 'techo') { const c = q.pts ? centro(q) : [q.x || 0, q.z || 0], y = q.t === 'acceso' ? Math.max(...[[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].map(k => platEn(c[0] + k[0], c[1] + k[1], nv, ctx))) : platEn(c[0], c[1], nv, ctx, p); if (y) { g.position.y += y; g.userData.platY = y; } }
  g.userData.pieza = p; g.userData.tipo = T; g.userData.y0 = g.position.y; g.traverse(o => { o.userData.dueño = g; }); return g; }
// centro de una pieza (para etiquetas, enfocar y calcular el "lugar")
export function centro(p) { if (p.pts && p.pts.length) { if (TIPOS[p.t] && TIPOS[p.t].forma === 'area') { const n = p.pts.length; return [p.pts.reduce((a, q) => a + q[0], 0) / n, p.pts.reduce((a, q) => a + q[1], 0) / n]; } const m = p.pts[Math.floor(p.pts.length / 2)]; return [m[0], m[1]]; } return [p.x || 0, p.z || 0]; }
// rampas de un galpón con andenes: [u del portón, largo, sentido]. El campo «rampa» la pone pegada al último (o primer) andén y que no se pase de la pared
// portones a nivel del piso (sin andén): los puestos a mano en nivelEn y el del campo «nivel», pasando el último (o antes del primer) andén y su rampa
export function nivelesDe(p, AN, L) { const R = (p.nivelEn || []).slice(); if (p.nivel && AN.length) { const us = AN.map(q => q[0]), ra = rampasDe(p, AN, L);
    const lejos = sg => ra.filter(r => r[2] === sg).reduce((m, r) => Math.max(m, 2.2 + r[1] + 1.5), 0);
    if (p.nivel === 'der' || p.nivel === 'ambas') { const u = Math.min(L - 3, Math.max(...us) + 5.5 + lejos(1)); R.push([u, null]); }
    if (p.nivel === 'izq' || p.nivel === 'ambas') { const u = Math.max(3, Math.min(...us) - 5.5 - lejos(-1)); R.push([u, null]); } }
  return R; }
export function rampasDe(p, AN, L) { const R = (p.rampaEn || []).slice(); if (p.rampa && AN.length) { const us = AN.map(q => q[0]), lg = +p.rampaLargo || 10;
    if (p.rampa === 'der' || p.rampa === 'ambas') { const u = Math.max(...us) + 5; R.push([u, Math.max(3, Math.min(lg, L - u - 2.4)), 1]); }
    if (p.rampa === 'izq' || p.rampa === 'ambas') { const u = Math.min(...us) - 5; R.push([u, Math.max(3, Math.min(lg, u - 2.4)), -1]); } }
  return R; }
export function altoDe(p) { const q = { ...(TIPOS[p.t] || {}).def, ...p }; return { galpon: q.alto, bovedas: q.alto + (q.flecha || 2), modulo: (q.pisos || 1) * 3.1, edificio: (q.pisos || 1) * (q.altoPiso || 3.6) + 0.8, columna: q.alto, fila: (q.alto || 1) * 2.59, alero: q.alto, maquina: 6, tanque: q.alto, cartel: (q.altura || 0) + (q.alto || 0), recinto: 0.2, pared: q.alto - 1.4, rack: (q.clase === 'pared' ? (q.base ?? 1.5) : 0) + (+q.u > 0 ? q.u * U_RACK + 0.17 : (q.alto || 2)), gabinete: (q.base ?? 1) + (q.alto || 0.8), plano: 0.1, acceso: (ACC[q.clase] || ACC.puerta).h + 0.5, porton: q.alto + 0.3, pilar: q.alto + 0.1, caseta: q.alto + 0.2, grua: (q.alto || 40) + (q.tipo === 'movil' ? 12 : q.tipo === 'rtg' ? 3 : 20), volumen: q.alto, buque: 12, muelle: 0.8 }[p.t] ?? (q.y != null ? q.y + 0.4 : 2); }
// alto del cielorraso de un recinto, medido desde su piso: su techo propio (plano o inclinado: los aleros arrancan arriba de las paredes) o, si no tiene,
// la losa de un recinto de la planta de arriba que le cae encima. Sin nada arriba, null (abierto al cielo).
// ---------- luz de adentro (16/12) ----------
// paneles de techo y luminarias colgantes que están adentro del recinto (en su planta)
const lumsDe = (p, ctx, P) => (ctx && ctx.piezas ? ctx.piezas() : []).filter(q => (q.t === 'plafon' || q.t === 'luminaria') && nivelDe(q) === nivelDe(p) && q.x != null && enPoli(q.x, q.z, P));
// de día, una sala con techo solo recibía la luz del cielo (gris parejo). Entra la de las ventanas, puertas de vidrio y claraboyas: un foco tenue, de luz de día,
// desde el cielorraso hacia el piso, más fuerte cuanto más vidrio tiene la sala (sin sombra). Sin techo no hace falta: el sol entra solo.
function luzDeDia(g, p, ctx, P, y) { const cielo = cielorraso(p, ctx); if (cielo == null || p.tipo === 'sin') return; let vid = 0;
  for (const h of p.huecos || []) { const A = ABERTURAS[h.k] || ABERTURAS.puerta; if (h.k === 'ventana' || h.k === 'vidrio' || h.k === 'porton' || A.vid) vid += (h.w || A.w) * (h.h || A.h); }
  const n = P.length; for (let i = 0; i < n; i++) { const t = ((p.lados || {})[i] || {}).tipo || p.tipo; if (t === 'vidrio' || t === 'cortina') vid += Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]) * (+p.alto || 2.6) * 0.8; }
  vid += (+p.claraboyas || 0) * 1.44 * 2.5; if (ctx && ctx.piezas) for (const q of ctx.piezas()) if (q.t === 'claraboya' && nivelDe(q) === nivelDe(p) && enPoli(q.x || 0, q.z || 0, P)) vid += (+q.ancho || 1.2) * (+q.fondo || 1.2) * 2.5; const A = Math.abs(areaSig(P)); if (!vid || A < 1) return;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const H = Math.max(1.6, cielo - 0.12), f = Math.min(1, Math.max(0.25, vid / A * 4)), R = 0.5 * Math.hypot(x1 - x0, z1 - z0), l = new THREE.SpotLight('#f3f6ff', 0.9 * LUZ_PISO * H * f, Math.max(H * 4, R * 2.4), 1.45, 0.75, 1);
  l.position.set((x0 + x1) / 2, y + H, (z0 + z1) / 2); l.target.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); l.userData.luzAmbiente = 'dia'; g.add(l, l.target); }
function cielorraso(p, ctx) { if (p.techo || p.estilo === 'contenedor') return +p.alto || 2.6; const n = nivelDe(p), L = ctx && ctx.piezas ? ctx.piezas() : [], P = p.pts || [];
  if (!P.length) return null; const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length;
  for (const q of L) if (q !== p && q.t === 'recinto' && q.piso !== 'sin' && q.pts && q.pts.length > 2 && nivelDe(q) === n + 1 && (enPoli(cx, cz, q.pts) || P.some(v => enPoli(v[0], v[1], q.pts))))
    return ALTO_PLANTA + (+q.y || 0) - (p.y || 0) + 0.04 - Math.max(0.25, ALTO_PLANTA - 2.55);
  return null; }
// claraboyas en el techo plano de un recinto (la prueba de la hora, punto 2): n claraboyas de 1,2 × 1,2 m repartidas en filas a lo largo del lado
// más largo, a 1 m o más de las paredes; las que caerían afuera (recintos en L) no se ponen. Devuelve el contorno de cada una (para abrir el techo) y su centro.
function claraboyas(P, n) { n = Math.max(0, Math.min(24, Math.round(n || 0))); if (!n || !P || P.length < 3) return [];
  let la = null; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!la || l > la.l) la = { a, b, l }; }
  const ux = (la.b[0] - la.a[0]) / la.l, uz = (la.b[1] - la.a[1]) / la.l, vx = -uz, vz = ux; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const q of P) { const pu = q[0] * ux + q[1] * uz, pv = q[0] * vx + q[1] * vz; u0 = Math.min(u0, pu); u1 = Math.max(u1, pu); v0 = Math.min(v0, pv); v1 = Math.max(v1, pv); }
  const L = u1 - u0 - 2, W = v1 - v0 - 2; if (L < 1.2 || W < 1.2) return [];
  const dentro = (x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  let fil = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * W / L)))); const col = Math.ceil(n / fil); fil = Math.ceil(n / col); const out = [], s = 0.6;
  for (let f = 0; f < fil && out.length < n; f++) for (let c = 0; c < col && out.length < n; c++) { const cu = u0 + 1 + L * (c + 0.5) / col, cv = v0 + 1 + W * (f + 0.5) / fil, x = cu * ux + cv * vx, z = cu * uz + cv * vz;
    const pts = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([a, b]) => [x + a * ux + b * vx, z + a * uz + b * vz]); if (!pts.every(q => dentro(q[0], q[1])) || !dentro(x, z)) continue;
    out.push({ x, z, ang: Math.atan2(-uz, ux), pts: areaSig(pts) > 0 ? pts : pts.reverse() }); }
  return out; }
// cada claraboya: un marco de aluminio que sobresale del techo y un vidrio translúcido; de noche, con la luz del ambiente prendida, brilla desde adentro
function ponerClaraboyas(g, L, y, luz) { const os = oscuro(), marco = mat(os ? '#5e666e' : '#c9ccce', { roughness: 0.4, metalness: 0.6 }), vid = new THREE.MeshStandardMaterial({ color: os ? '#3a5563' : '#cfe3ec', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, ...(os && luz ? { emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0.9 } : {}) });
  for (const c of L) { const k = new THREE.Group(); k.position.set(c.x, y, c.z); k.rotation.y = c.ang; k.userData.techo = true;
    for (const [px, pz, sx, sz] of [[0, -0.63, 1.32, 0.06], [0, 0.63, 1.32, 0.06], [-0.63, 0, 0.06, 1.2], [0.63, 0, 0.06, 1.2]]) { const m = new THREE.Mesh(CAJA, marco); m.scale.set(sx, 0.2, sz); m.position.set(px, 0.1, pz); m.castShadow = true; m.userData.techo = true; k.add(m); }
    const v = new THREE.Mesh(CAJA, vid); v.scale.set(1.22, 0.03, 1.22); v.position.y = 0.17; v.userData.techo = true; k.add(v); g.add(k); } }
// el techo que tiene debajo una claraboya: su altura, su pendiente y la pieza
export function techoEn(q, ctx) { const L = ctx && ctx.piezas ? ctx.piezas() : null; if (!L) return null; let m = null; for (const p of L) { if (p.t !== 'recinto' && p.t !== 'techo') continue; const d = { ...TIPOS[p.t].def, ...p }; if (!d.techo || !d.pts || d.pts.length < 3 || nivelDe(p) !== nivelDe(q)) continue; const sub = platEn(...centro(d), nivelDe(p), ctx, p), H = sub + (+d.y || 0) + (+d.plat || 0) + (+d.alto || 2.6), h = TE.alturaEn(TE.cuerpos(TE.esNuevo(d) ? d : { ...d, alero: d.techo === 'losa' ? 0 : d.techo === 'chapa' ? 0.15 : 0.3 }, contorno(d), H), q.x || 0, q.z || 0); if (h && (!m || h.y > m.y)) m = { ...h, p: d, id: p.id, e: TE.grosorTecho(d) }; } return m; }
function techar(g, p, P, H, ctx) { const L = ctx && ctx.piezas ? ctx.piezas().filter(q => q.t === 'claraboya' && nivelDe(q) === nivelDe(p) && enPoli(q.x || 0, q.z || 0, TE.agranda(P, 1))) : [], os = oscuro(), teja = p.techo === 'dos' || p.techo === 'cuatro', plano = p.techo === 'losa' || p.techo === 'yeso', D = p.techoM || (teja ? 'teja' : p.techo === 'yeso' ? 'cielorraso' : plano ? 'hormigonAlisado' : 'chapaT'), ds = THREE.DoubleSide;
  const arriba = acabado(D, p.techoC || '') || mat(p.techoC || (teja ? (os ? '#6e3523' : '#b0553a') : plano ? (os ? '#6f7274' : '#c3c5c7') : os ? '#5b636b' : '#b9c0c6'), { roughness: teja ? 0.85 : plano ? 0.92 : 0.45, metalness: teja || plano ? 0 : 0.5 }), de = i => ((p.lados || {})[i] || {}), cara = (i, fuera) => { const c = de(i).caras, L = c && (areaSig(P) > 0) === fuera ? c.b : c && c.a; return L && L.find(q => q.h == null || L.length === 1); };
  TE.dibujar(g, p, P, H, { arriba, abajo: mat(teja ? (os ? '#6a4c33' : '#c09468') : plano ? (os ? '#6f7478' : '#eceeef') : os ? '#7b8187' : '#dfe3e5', { roughness: 0.75 }), canto: mat(p.techoC && !teja ? (os ? mix(p.techoC, '#000', 0.4) : p.techoC) : teja ? (os ? '#6e3523' : '#a84f36') : plano ? (os ? '#6f7274' : '#c3c5c7') : os ? '#5b636b' : '#b9c0c6', { roughness: 0.7, side: ds }), sin: i => p.t === 'recinto' && P === p.pts && (de(i).tipo || p.tipo) === 'sin',
    muro: (i, fuera) => { const c = P === p.pts || !p.lados ? cara(i, fuera) : null, t = de(i).tipo || p.tipo; return (c && acabado(c.m, c.c)) || (MUROS[t] && acabado('muro-' + t, MUROS[t].pinta ? p.color : '')) || mat(os ? mix(de(i).color || p.color || '#eceeef', '#000', 0.38) : de(i).color || p.color || '#eceeef', { roughness: 0.92 }); } }, L.map(TE.huecoClaraboya)); }
// plataforma o cimiento de un recinto: un macizo desde el piso de su planta, con canto, hasta el piso del recinto
function plataforma(g, p, P, y) { const sh = new THREE.Shape(TE.agranda(P, (+p.grosor || 0.15) / 2).map(q => new THREE.Vector2(q[0], -q[1]))), h = +p.plat, m = acabado(p.platM || 'hormigonVisto', p.platC || '') || mat(oscuro() ? '#5a5f63' : p.platC || '#b7b9b8', { roughness: 0.92 });
  const k = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), m); k.position.y = y - h; k.castShadow = k.receiveShadow = true; k.userData.plat = true; k.userData.noChoca = true; g.add(k);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } if (nivelDe(p) === 0) (g.userData.pisables = g.userData.pisables || []).push({ x0, x1, z0, z1, y: y + 0.045, base: y - h, plat: 1 }); }
// techo a dos aguas o a una agua sobre un recinto (Los Sims, pedido del 21/11 y del 28/11): la cumbrera va a lo largo del lado más largo,
// con alero de 30 cm y los hastiales (los triángulos de pared de las puntas) del color de las paredes. En recintos que no son rectángulos cubre su rectángulo.
function techoAguas(g, p, P) { if (!P || P.length < 3) return; let la = null; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!la || l > la.l) la = { a, b, l }; }
  const ux = (la.b[0] - la.a[0]) / la.l, uz = (la.b[1] - la.a[1]) / la.l, vx = -uz, vz = ux; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const q of P) { const pu = q[0] * ux + q[1] * uz, pv = q[0] * vx + q[1] * vz; u0 = Math.min(u0, pu); u1 = Math.max(u1, pu); v0 = Math.min(v0, pv); v1 = Math.max(v1, pv); }
  const gr = (+p.grosor || 0.15) / 2, L = u1 - u0 + 2 * gr, W = v1 - v0 + 2 * gr, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, o = 0.3, una = p.techo === 'una', tg = Math.tan(((+p.pend || (una ? 10 : 25)) * Math.PI) / 180), H = (p.y || 0) + (+p.alto || 2.6), e = 0.07;
  const os = oscuro(), tej = p.techo === 'dos', mt = mat(tej ? (os ? '#6e3523' : '#b0553a') : (os ? '#5b636b' : '#b9c0c6'), { roughness: tej ? 0.85 : 0.45, metalness: tej ? 0 : 0.5, side: THREE.DoubleSide }), mp = mat(os ? mix(p.color || '#eceeef', '#000', 0.4) : (p.color || '#eceeef'), { roughness: 0.85, side: THREE.DoubleSide });
  const R = new THREE.Group(); R.position.set(cu * ux + cv * vx, 0, cu * uz + cv * vz); R.rotation.y = Math.atan2(-uz, ux); R.userData.techo = true;   // ejes del techo: x a lo largo de la cumbrera, z a lo ancho
  // (16/12) por dentro el faldón lleva machimbre de madera (antes, desde adentro se veían las tejas rojas o la chapa): una tabla fina debajo de cada faldón
  const mMa = mat(os ? '#6a4c33' : '#c09468', { roughness: 0.75 });
  const faldon = (z0, z1, y0, y1) => { const dz = z1 - z0, dy = y1 - y0, sl = Math.hypot(dz, dy), m = new THREE.Mesh(CAJA, mt); m.scale.set(L + 2 * o, e, sl); m.position.set(0, (y0 + y1) / 2 + e / 2, (z0 + z1) / 2); m.rotation.x = -Math.atan2(dy, dz); m.castShadow = m.receiveShadow = true; m.userData.techo = true; R.add(m);
    const ma = new THREE.Mesh(CAJA, mMa), sg = Math.cos(m.rotation.x) < 0 ? -1 : 1, nx = sg * Math.sin(m.rotation.x), ny = sg * Math.cos(m.rotation.x);   /* el otro faldón va dado vuelta: «abajo» es siempre hacia el piso */ ma.scale.set(L + 2 * o - 0.02, 0.012, sl - 0.02); ma.rotation.x = m.rotation.x; ma.position.set(0, m.position.y - ny * (e / 2 + 0.007), m.position.z - nx * (e / 2 + 0.007)); ma.receiveShadow = true; ma.userData.techo = true; R.add(ma); };
  const hastial = pts => { const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), geo = new THREE.ShapeGeometry(sh); for (const x of [-L / 2 + gr, L / 2 - gr]) { const m = new THREE.Mesh(geo, mp); m.rotation.y = -Math.PI / 2; m.position.x = x; m.castShadow = true; m.userData.techo = true; R.add(m); } };
  if (una) { const z0 = -W / 2 - o, z1 = W / 2 + o, alto = (W + 2 * o) * tg; faldon(z0, z1, H - o * tg, H - o * tg + alto); hastial([[-W / 2, H], [W / 2, H], [W / 2, H + W * tg]]);
    const sube = new THREE.Mesh(CAJA, mp); sube.scale.set(L, W * tg, 2 * gr); sube.position.set(0, H + W * tg / 2, W / 2 - gr); sube.castShadow = true; sube.userData.techo = true; R.add(sube); }   // la pared del lado alto sube hasta el techo
  else { const top = H + (W / 2) * tg, ye = H - o * tg; faldon(-W / 2 - o, 0, ye, top); faldon(W / 2 + o, 0, ye, top); hastial([[-W / 2, H], [W / 2, H], [0, top]]);
    const cu2 = new THREE.Mesh(CAJA, mt); cu2.scale.set(L + 2 * o, 0.06, 0.14); cu2.position.set(0, top + e, 0); cu2.userData.techo = true; R.add(cu2); }   // cumbrera
  g.add(R); }
export { largoDe };
// medida de un mueble [ancho, alto, fondo] en m (el frente mira a +z), si ya llegaron los modelos; y si va contra la pared
export const mueblesListos = () => mueblesCargar().catch(() => null);
export const muebleCaja = k => (!JUGUETE && M3.cajaDe(k)) || (MUEB.data && MUEB.data[k] && MUEB.data[k].b) || null;
const PARED_VIEJOS = new Set(['desk', 'deskCorner', 'loungeSofa', 'bookcaseOpen', 'bookcaseClosedWide', 'sideTableDrawers', 'televisionModern', 'kitchenCabinet', 'kitchenSink', 'kitchenFridge', 'kitchenBar', 'toiletSquare', 'bathroomSinkSquare']);
export const MUEBLE_PARED = { has: k => PARED_VIEJOS.has(k) || M3.contraPared(k) };
