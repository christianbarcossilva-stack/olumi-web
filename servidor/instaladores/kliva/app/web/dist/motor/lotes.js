// Motor común (beta) · lotes (23/12/2026): lo quieto de la maqueta se dibuja junto.
// Un parque tiene miles de partes (cada puerta, cada marco, cada poste). Pedírselas a la placa una por una es lo que trababa la pantalla: el navegador tardaba
// más en pedir que la placa en dibujar. Acá lo que no se mueve se junta en pocas mallas grandes.
//   · Las piezas siguen siendo las de siempre: se tocan, se chocan, se editan y se esconden igual. Solo cambia quién las dibuja: pasan a la capa 1 (la cámara no
//     la mira; los rayos, sí) y en su lugar se ve el lote.
//   · Nadie tiene que avisar nada. Antes de cada cuadro se mira si algo cambió: lo escondido se apaga adentro del lote; lo que se movió o cambió de material sale,
//     se dibuja solo y vuelve a entrar cuando se queda quieto. Lo que sale seguido queda afuera. Cada pieza se mira por afuera en todos los cuadros y por adentro
//     cada VUELTA cuadros, salvo que alguien haya tocado algo (motor.tocaron) o que sus partes se estén moviendo.
//   · Al dibujar, la librería recorre solo lo que se dibuja por su cuenta (K.dibuja), no las miles de partes que ya están en un lote.
//   · Un rayo (el puntero, el que camina) mira primero la esfera de cada pieza: si no la cruza, no recorre sus partes.
//   · Lo liso (color, aspereza y metal, sin imágenes) va todo junto aunque sean cien materiales: cada vértice lleva lo suyo.
//   · Lo que se repite con la misma forma (contenedores, postes) se junta como copias de una sola.
//   · Una malla con varios materiales (un equipo de rack: el frente dibujado y cinco caras lisas) va por caras: cada una con las que son como ella.
//   · Cámaras y antenas cambian de tamaño con la distancia (vision.js): la placa lo hace sola, sin rehacer nada.
import * as THREE from 'three';
import { REAL, LEJOS, CAMBIAN } from './campo.js?v=3';

const CAPA = 1;                        // la capa de lo que dibuja un lote. Una cámara propia (un retrato de una pieza sola) la prende: cam.layers.enable(1)
const QUIETO = 500, SALIDAS = 4, VUELTA = 8;   // ms sin cambios para entrar · veces que puede salir antes de quedar afuera · cada cuántos cuadros se mira una pieza por adentro
const PAGINA = 24000, GRANDE = 20000;  // vértices por malla · una parte con más que esto ya es eficiente sola
const COPIAS = 400, SUELTAS = 3000;    // copias por malla · hasta cuántos vértices conviene abrir las copias de algo liso y sumarlas a lo liso

// cualquier rayo toca también lo que dibuja un lote
for (const k of ['intersectObject', 'intersectObjects']) { const f = THREE.Raycaster.prototype[k]; THREE.Raycaster.prototype[k] = function (...a) { this.layers.enable(CAPA); return f.apply(this, a); }; }
// un rayo sin cámara (el que acerca la vista a quien camina, el que mira si un nombre quedó tapado) no mira los halos de las luces: three corta con un error y, de noche y al lado de una columna, la imagen quedaba congelada
{ const f = THREE.Sprite.prototype.raycast; THREE.Sprite.prototype.raycast = function (r, L) { if (r.camera) f.call(this, r, L); }; }

const NADA = THREE.Object3D.prototype.onBeforeRender, COMUN = THREE.Material.prototype.onBeforeCompile, mover = THREE.Object3D.prototype.updateMatrixWorld;
const IMAGENES = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'lightMap', 'alphaMap', 'emissiveMap', 'displacementMap', 'envMap'];
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), N3 = new THREE.Matrix3(), VB = new THREE.Vector3(), CO = new THREE.Color(), ESF = new THREE.Sphere(), BX = new THREE.Box3();

// ---------- los materiales ----------
// lo que de un material puede cambiar sin avisar (un color de estado, una luz que se prende): si cambia, lo que lo usa sale del lote
const foto = m => [m.color ? m.color.r : 0, m.color ? m.color.g : 0, m.color ? m.color.b : 0, m.roughness, m.metalness, m.emissive ? m.emissive.r : 0, m.emissive ? m.emissive.g : 0, m.emissive ? m.emissive.b : 0, m.emissiveIntensity, m.opacity, m.transparent, m.visible, m.side, m.map, m.version];
const cambio = (m, f) => { const c = m.color, e = m.emissive; return (c && (c.r !== f[0] || c.g !== f[1] || c.b !== f[2])) || m.roughness !== f[3] || m.metalness !== f[4] || (e && (e.r !== f[5] || e.g !== f[6] || e.b !== f[7])) || m.emissiveIntensity !== f[8] || m.opacity !== f[9] || m.transparent !== f[10] || m.visible !== f[11] || m.side !== f[12] || m.map !== f[13] || m.version !== f[14]; };
const corrido = m => m.polygonOffset ? m.polygonOffsetFactor + '/' + m.polygonOffsetUnits : '';
// de qué lote es un material: 'liso' (se junta con todo lo liso), una clave (se junta con los que son iguales) o '' (no entra)
function clase(m) {
  if (m.userData.solo || !m.visible || m.isShaderMaterial || m.clippingPlanes || m.alphaHash || m.wireframe || m.stencilWrite || !m.colorWrite) return '';
  const propio = m.onBeforeCompile !== COMUN; if (m.transparent && (m.depthWrite || !(m.isMeshBasicMaterial || m.userData.junta))) return (propio && !m.userData.refleja) || !m.isMeshStandardMaterial || m.map || m.alphaMap || (m.side === THREE.DoubleSide && !m.forceSinglePass) ? '' : 'vidrio ' + m.uuid;   // una mancha del piso o un resplandor se juntan con cualquiera; los vidrios se ordenan por distancia: juntos, solo los de una misma pieza (y no el de dos caras, que la librería dibuja en dos pasadas y cambia en cada una)
  if (m.userData.lisoV) return 'liso';
  if (m.type === 'MeshStandardMaterial' && !propio && !m.transparent && m.opacity === 1 && !m.alphaTest && !m.vertexColors && !m.flatShading && m.depthWrite && m.depthTest && m.fog && m.toneMapped && m.envMapIntensity === 1 && m.side !== THREE.BackSide && !(m.emissiveIntensity && (m.emissive.r || m.emissive.g || m.emissive.b)) && !IMAGENES.some(k => m[k])) return 'liso';
  if (propio) return m.transparent && !m.userData.junta ? '' : 'propio ' + m.uuid;
  return [m.type, m.color && m.color.getHexString(), m.roughness, m.metalness, m.emissive && m.emissive.getHexString(), m.emissiveIntensity, m.opacity, m.transparent, m.blending, m.side, m.alphaTest, m.depthWrite, m.depthTest, m.vertexColors, m.flatShading, m.toneMapped, m.forceSinglePass, m.fog, m.envMapIntensity, m.normalScale && m.normalScale.x, m.bumpScale, corrido(m), ...IMAGENES.map(k => m[k] ? m[k].uuid : '')].join('|'); }

// una copia propia: si a una pieza le cambian su material, el lote no se entera
function copiaDe(m) { if (m.onBeforeCompile !== COMUN || (m.transparent && m.isMeshStandardMaterial)) return m; const u = m.userData; m.userData = {}; try { return m.clone(); } finally { m.userData = u; } }

const LISOS = new Map();
function liso(m) {
  const k = m.side + ' ' + corrido(m); if (LISOS.has(k)) return LISOS.get(k);
  const q = new THREE.MeshStandardMaterial({ side: m.side, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits }); q.name = 'lote liso';
  q.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCo; varying vec3 vCo; varying vec2 vRm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCo = aCo.rgb; { float q = floor( aCo.a * 65535.0 + 0.5 ); vRm = vec2( floor( q / 256.0 ), mod( q, 256.0 ) ) / 255.0; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCo; varying vec2 vRm;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vCo;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vRm.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vRm.y;'); };
  q.customProgramCacheKey = () => 'lote'; LISOS.set(k, q); return q; }

// los equipos: la malla guarda su medida real y la placa los agranda cuando están lejos, desde su centro (aPi), con la misma cuenta que vision.js
const LEJANOS = new Map();
function conDistancia(m) {
  if (LEJANOS.has(m)) return LEJANOS.get(m); const q = m.clone(), antes = m.onBeforeCompile, clave = m.customProgramCacheKey(); q.name = m.name + ' (equipos)'; q.defines = { ...m.defines };
  q.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPi;').replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed = aPi + ( transformed - aPi ) * clamp( distance( cameraPosition, aPi ) / ${LEJOS.toFixed(1)}, ${REAL.toFixed(3)}, 1.0 ) / ${REAL.toFixed(3)};`); };
  q.customProgramCacheKey = () => clave + ' equipos'; LEJANOS.set(m, q); return q; }

// de una malla con varios materiales, qué vértices usa cada cara
const CARAS = new WeakMap();
function caras(g) { let C = CARAS.get(g); if (!C) CARAS.set(g, C = g.groups.map(({ start, count, materialIndex }) => { const ix = g.index, fin = Math.min(start + count, ix ? ix.count : g.attributes.position.count), V = [], I = [], W = new Map(); for (let j = start; j < fin; j++) { const v = ix ? ix.getX(j) : j; let k = W.get(v); if (k === undefined) { W.set(v, k = V.length); V.push(v); } I.push(k); } return { V, I, m: materialIndex || 0 }; })); return C; }

// ---------- una malla de muchos ----------
// de dónde se lee un atributo: su tira, cada cuánto (p), desde dónde (d) y por cuánto (los guardados en enteros)
const tira = at => { const a = at.isInterleavedBufferAttribute ? at.data.array : at.array; return { a, p: at.isInterleavedBufferAttribute ? at.data.stride : at.itemSize, d: at.offset || 0, k: at.normalized ? 1 / ({ Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535, Int32Array: 2147483647, Uint32Array: 4294967295 }[a.constructor.name] || 1) : 1 }; };
const u16 = v => Math.max(0, Math.min(65535, Math.round(v * 65535))), junta = (r, m) => (Math.round(Math.max(0, Math.min(1, r)) * 255) * 256 + Math.round(Math.max(0, Math.min(1, m)) * 255));
class Malla {
  constructor(L, capV, capI) { this.L = L; this.capV = capV; this.capI = capI; this.nV = this.nI = this.muertos = 0; this.partes = new Set(); this.toca = null;
    const g = this.geo = new THREE.BufferGeometry(), pon = (n, a, w, norm) => { const at = new THREE.BufferAttribute(a, w, norm); g.setAttribute(n, at); return at; };
    this.P = pon('position', new Float32Array(capV * 3), 3).array; this.N = L.conN ? pon('normal', new Int16Array(capV * 4), 4, true).array : null; this.C = L.liso ? pon('aCo', new Uint16Array(capV * 4), 4, true).array : null; this.D = L.eq ? pon('aPi', new Float32Array(capV * 3), 3).array : null;
    this.X = L.otros.map(([n, w]) => [n, w, pon(n, new Float32Array(capV * w), w).array]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(capI), 1)); this.I = g.index.array; this.I0 = new Uint32Array(capI); g.boundingSphere = new THREE.Sphere(); g.boundingSphere.makeEmpty();
    this.o = new THREE.Mesh(g, L.m); }
  get usado() { return this.nV; }
  entra(s) { return this.nV + s.nv <= this.capV && this.nI + s.ni <= this.capI; }
  // copia una parte, ya puesta en su lugar del mundo. Va derecho de la tira de números de la pieza a la del lote: son millones de puntos al abrir
  suma(s) { const { o, geo: g, mat: m } = s, A = g.attributes, ix = g.index, ca = s.cara, V = ca && ca.V, n = ca ? V.length : A.position.count, IX = ca ? ca.I : ix ? ix.array : null, ni = ca ? ca.I.length : ix ? ix.count : n, veces = o.isInstancedMesh ? o.count : 1, v0 = this.nV, i0 = this.nI, { P, N, C, D, I0 } = this; s.malla = this; s.v0 = v0; s.i0 = i0;
    const base = lugar(s.n, M1), pv = s.eq ? VB.set(s.eq.o.position.x, s.eq.o.position.y, s.eq.o.position.z).applyMatrix4(lugar(s.eq.pa, M3)) : null, lv = m.userData.lisoV, po = tira(A.position), no = N && tira(A.normal), co = C && lv && tira(A.color), ra = C && lv && tira(A.aRm), X = this.X.map(([nom, w, a]) => [tira(A[nom]), w, a]); let v = v0, i = i0;
    for (let c = 0; c < veces; c++) { let M = base; if (o.isInstancedMesh) { o.getMatrixAt(c, M2); M = M2.premultiply(base); } N3.getNormalMatrix(M); const e = M.elements, k = N3.elements, vuelta = M.determinant() < 0, v1 = v; if (C) { CO.copy(m.color); if (o.instanceColor) { CO.r *= o.instanceColor.getX(c); CO.g *= o.instanceColor.getY(c); CO.b *= o.instanceColor.getZ(c); } } const r = C && !lv ? u16(CO.r) : 0, gr = C && !lv ? u16(CO.g) : 0, b = C && !lv ? u16(CO.b) : 0, rm = C && !lv ? junta(m.roughness, m.metalness) : 0;
      { const { a, p: s, d, k: f } = po, [e0, e1, e2, , e4, e5, e6, , e8, e9, e10, , e12, e13, e14] = e; for (let i = 0, p = v * 3; i < n; i++, p += 3) { const j = d + (V ? V[i] : i) * s, x = a[j] * f, y = a[j + 1] * f, z = a[j + 2] * f; P[p] = e0 * x + e4 * y + e8 * z + e12; P[p + 1] = e1 * x + e5 * y + e9 * z + e13; P[p + 2] = e2 * x + e6 * y + e10 * z + e14; } }
      if (N) { const { a, p: s, d } = no, [k0, k1, k2, k3, k4, k5, k6, k7, k8] = k; for (let i = 0, q = v * 4; i < n; i++, q += 4) { const j = d + (V ? V[i] : i) * s, x = a[j], y = a[j + 1], z = a[j + 2], nx = k0 * x + k3 * y + k6 * z, ny = k1 * x + k4 * y + k7 * z, nz = k2 * x + k5 * y + k8 * z, l = 32767 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); N[q] = nx * l; N[q + 1] = ny * l; N[q + 2] = nz * l; } }
      if (C) { if (lv) { const { a, p: s, d, k: f } = co, { a: a2, p: s2, d: d2, k: f2 } = ra; for (let i = 0, q = v * 4; i < n; i++, q += 4) { const w = V ? V[i] : i, j = d + w * s, h = d2 + w * s2; C[q] = u16(a[j] * f * CO.r); C[q + 1] = u16(a[j + 1] * f * CO.g); C[q + 2] = u16(a[j + 2] * f * CO.b); C[q + 3] = junta(a2[h] * f2, a2[h + 1] * f2); } }
        else for (let i = 0, q = v * 4; i < n; i++, q += 4) { C[q] = r; C[q + 1] = gr; C[q + 2] = b; C[q + 3] = rm; } }
      if (D) for (let i = 0, p = v * 3; i < n; i++, p += 3) { D[p] = pv.x; D[p + 1] = pv.y; D[p + 2] = pv.z; }
      for (const [{ a, p: s, d, k: f }, w, z] of X) for (let i = 0, q = v * w; i < n; i++) { const j = d + (V ? V[i] : i) * s; for (let c = 0; c < w; c++) z[q++] = a[j + c] * f; }
      v += n; const x = vuelta ? 2 : 1, y = vuelta ? 1 : 2; for (let j = 0; j < ni; j += 3, i += 3) { I0[i] = v1 + (IX ? IX[j] : j); I0[i + 1] = v1 + (IX ? IX[j + x] : j + x); I0[i + 2] = v1 + (IX ? IX[j + y] : j + y); } }
    this.nV = v; this.nI = i; this.partes.add(s); if (!g.boundingSphere) g.computeBoundingSphere();
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); ESF.copy(o.boundingSphere); } else ESF.copy(g.boundingSphere); ESF.applyMatrix4(base); if (s.eq) ESF.radius /= REAL; const S = this.geo.boundingSphere; S.isEmpty() ? S.copy(ESF) : S.union(ESF);
    for (const at of Object.values(this.geo.attributes)) { at.addUpdateRange(v0 * at.itemSize, (v - v0) * at.itemSize); at.needsUpdate = true; } this.ver(s, s.ver); this.geo.setDrawRange(0, this.nI); }
  // apagar es dejar sus triángulos en un punto: no se rehace nada
  ver(s, si) { const a = s.i0, b = a + s.ni; if (si) this.I.set(this.I0.subarray(a, b), a); else this.I.fill(0, a, b); const T = this.toca || (this.toca = [a, b]); T[0] = Math.min(T[0], a); T[1] = Math.max(T[1], b); }
  saca(s) { this.ver(s, false); this.partes.delete(s); this.muertos += s.nv; s.malla = null; }
  sube() { if (!this.toca) return; const [a, b] = this.toca, at = this.geo.index; at.addUpdateRange(a, b - a); at.needsUpdate = true; this.toca = null; }
  get vacia() { for (const s of this.partes) if (s.ver) return false; return true; } }

// ---------- muchas copias de una misma forma ----------
class Copias {
  constructor(L, cap) { this.L = L; this.cap = cap; this.n = this.muertos = 0; this.partes = new Set(); this.toca = false; const o = this.o = new THREE.InstancedMesh(L.geo, L.m, cap); o.count = 0; if (L.color) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); o.boundingSphere = new THREE.Sphere(); o.boundingSphere.makeEmpty(); this.M0 = new Float32Array(cap * 16); }
  get usado() { return this.n; }
  entra(s) { return this.n + s.veces <= this.cap; }
  suma(s) { const { o } = s, base = lugar(s.n, M1), q = this.o; s.malla = this; s.v0 = this.n; for (let c = 0; c < s.veces; c++) { if (o.isInstancedMesh) { o.getMatrixAt(c, M2); M2.premultiply(base); } else M2.copy(base); M2.toArray(this.M0, (s.v0 + c) * 16); if (q.instanceColor) { if (o.instanceColor) q.instanceColor.setXYZ(s.v0 + c, o.instanceColor.getX(c), o.instanceColor.getY(c), o.instanceColor.getZ(c)); else q.instanceColor.setXYZ(s.v0 + c, 1, 1, 1); q.instanceColor.needsUpdate = true; } }
    this.n += s.veces; q.count = this.n; this.partes.add(s); if (!s.geo.boundingSphere) s.geo.computeBoundingSphere(); for (let c = 0; c < s.veces; c++) { ESF.copy(s.geo.boundingSphere).applyMatrix4(M2.fromArray(this.M0, (s.v0 + c) * 16)); q.boundingSphere.isEmpty() ? q.boundingSphere.copy(ESF) : q.boundingSphere.union(ESF); } this.ver(s, s.ver); }
  ver(s, si) { const A = this.o.instanceMatrix.array, a = s.v0 * 16, b = a + s.veces * 16; if (si) A.set(this.M0.subarray(a, b), a); else A.fill(0, a, b); this.toca = true; }
  saca(s) { this.ver(s, false); this.partes.delete(s); this.muertos += s.veces; s.malla = null; }
  sube() { if (this.toca) { this.o.instanceMatrix.needsUpdate = true; this.toca = false; } }
  get vacia() { for (const s of this.partes) if (s.ver) return false; return true; } }

// ---------- resplandores ----------
// el brillo de cada foco es una mancha que mira siempre a la cámara: todos los de un color van en un solo dibujo
class Halos {
  constructor(L, cap) { this.L = L; this.cap = cap; this.n = this.muertos = 0; this.partes = new Set(); this.toca = false; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aCe', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(); g.boundingSphere.makeEmpty(); this.geo = g; this.M0 = new Float32Array(cap * 4); this.o = new THREE.Mesh(g, L.m); }
  get usado() { return this.n; }
  entra() { return this.n < this.cap; }
  suma(s) { const e = lugar(s.n, M1).elements; s.malla = this; s.v0 = this.n++; ESF.center.set(e[12], e[13], e[14]); ESF.radius = Math.hypot(e[0], e[1], e[2]); this.M0.set([e[12], e[13], e[14], ESF.radius], s.v0 * 4); this.geo.instanceCount = this.n; this.partes.add(s); const S = this.geo.boundingSphere; S.isEmpty() ? S.copy(ESF) : S.union(ESF); this.ver(s, s.ver); }
  ver(s, si) { const a = s.v0 * 4; this.geo.attributes.aCe.array[a + 3] = si ? this.M0[a + 3] : 0; if (si) this.geo.attributes.aCe.array.set(this.M0.subarray(a, a + 3), a); this.toca = true; }
  saca(s) { this.ver(s, false); this.partes.delete(s); this.muertos++; s.malla = null; }
  sube() { if (this.toca) { this.geo.attributes.aCe.needsUpdate = true; this.toca = false; } }
  get vacia() { for (const s of this.partes) if (s.ver) return false; return true; } }
const RESPLANDOR = new Map();
function resplandor(m) {
  const k = [m.map.uuid, m.color.getHexString(), m.opacity].join(); if (RESPLANDOR.has(k)) return RESPLANDOR.get(k);
  const q = new THREE.ShaderMaterial({ uniforms: { map: { value: m.map }, c: { value: m.color.clone() }, op: { value: m.opacity }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, transparent: true, depthWrite: false, toneMapped: false, fog: true, blending: m.blending,
    vertexShader: 'attribute vec4 aCe; varying vec2 vU;\n#include <fog_pars_vertex>\nvoid main() { vU = uv; vec4 mvPosition = viewMatrix * vec4( aCe.xyz, 1.0 ); mvPosition.xy += position.xy * aCe.w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'uniform sampler2D map; uniform vec3 c; uniform float op; varying vec2 vU;\n#include <common>\n#include <fog_pars_fragment>\nvoid main() { vec4 t = texture2D( map, vU ); gl_FragColor = vec4( t.rgb * c, t.a * op );\n#include <colorspace_fragment>\n#include <fog_fragment>\n}' }); RESPLANDOR.set(k, q); return q; }

// dónde está una parte: sale de los lugares de cada grupo, sin esperar a que la escena se ponga al día. Un equipo se guarda en su medida real
const ESC = new THREE.Vector3(), PASO = new THREE.Matrix4();
function lugar(n, M) { M.identity(); for (let k = n; k; k = k.pa) { const o = k.o; if (k.fija) M.premultiply(o.matrix); else M.premultiply(PASO.compose(o.position, o.quaternion, k.eq === k ? ESC.setScalar(REAL) : o.scale)); } return M; }   // fija: trae su propia matriz (partes de un modelo)
// lo que está cerca queda en la misma malla: se ordena por una curva que recorre el plano sin saltos (Morton)
const abre = v => { v &= 0xffff; v = (v | v << 8) & 0x00ff00ff; v = (v | v << 4) & 0x0f0f0f0f; v = (v | v << 2) & 0x33333333; return (v | v << 1) & 0x55555555; }, orden = n => { lugar(n, M3); const e = M3.elements; return (abre((e[12] + 32768 * 0.5) / 0.5 & 0xffff) | abre((e[14] + 32768 * 0.5) / 0.5 & 0xffff) << 1) >>> 0; };

export function crearLotes(motor, mundo) {
  const raiz = new THREE.Group(), GR = new Map(), LO = new Map(), MA = new Map(), SALE = new WeakMap(), K = {}; raiz.name = 'lotes'; motor.scene.add(raiz); let pausa = false, hijos = -1, ultimo = null, turno = 0, ahora = 0, sueltas = null; const TOCA = new Set();   // TOCA: las mallas que cambiaron en este cuadro
  const sombras = () => { for (const k of motor.sol.shadow.K) k.sucio = true; motor.dirty = true; };

  // ---------- anotar una pieza ----------
  const claseDe = m => { const f = MA.get(m); return f ? f.k : clase(m); }, usa = m => { let f = MA.get(m); if (!f) MA.set(m, f = { k: clase(m), foto: foto(m), n: 0 }); f.n++; };
  // en qué lote iría una parte (o una de sus caras), o null si no conviene
  function destino(o, eq, cara, G) {
    if (o.isSprite) { const m = o.material; return !eq && m.map && m.visible && m.transparent && !m.depthWrite && m.depthTest && !m.rotation && m.sizeAttenuation && m.blending === THREE.AdditiveBlending ? { k: `halos ${m.map.uuid} ${m.color.getHexString()} ${m.opacity} ${o.renderOrder}`, halos: true, veces: 1, nv: 0, ni: 0 } : null; }
    const g = o.geometry, pos = g && g.attributes.position, ms = cara ? [o.material[cara.m]] : [].concat(o.material), m = ms[0], copias = o.isInstancedMesh, veces = copias ? o.count : 1;
    if (!pos || !m || !veces || veces >= COPIAS || o.isSkinnedMesh || o.morphTargetInfluences || o.userData.solo || o.onBeforeRender !== NADA || o.customDepthMaterial || g.isInstancedBufferGeometry || g.drawRange.start || g.drawRange.count !== Infinity) return null;
    const F = ms.map(claseDe); if (!F.every(Boolean)) return null;
    const es = ms.length === 1 && F[0] === 'liso', de = F.some(f => /^vidrio/.test(f)) ? ' de ' + G.g.id : '', nv = (cara ? cara.V.length : pos.count) * veces, ni = (cara ? cara.I.length : g.index ? g.index.count : pos.count) * veces, como = `${+o.castShadow}${+o.receiveShadow} ${o.renderOrder}`;
    if (copias && !(es && nv <= SUELTAS)) return eq ? null : { k: `copias ${g.uuid} ${ms.map((q, i) => F[i] === 'liso' ? [q.color.getHexString(), q.roughness, q.metalness, q.side, corrido(q)].join() : F[i]).join(' & ')} ${+!!o.instanceColor} ${como}${de}`, copias, veces, nv, ni };
    if (ms.length > 1 || nv > GRANDE || (es && !g.attributes.normal)) return null;
    const otros = es ? [] : Object.keys(g.attributes).filter(k => k !== 'position' && k !== 'normal').sort().map(k => [k, g.attributes[k].itemSize]);
    return { k: `${es ? `liso ${m.side} ${corrido(m)}` : `${F[0]} ${otros.join()} ${+!!g.attributes.normal}`} ${como}${eq ? ' equipo' : ''}${de}`, liso: es, otros, conN: !!g.attributes.normal, veces, nv, ni }; }
  // una malla de varios materiales entra entera o no entra: sus caras van enganchadas (cab: la primera; sigue: la que viene)
  function parte(n, G) { const o = n.o, C = !o.isInstancedMesh && Array.isArray(o.material) ? caras(o.geometry) : [null], D = C.map(c => destino(o, n.eq, c, G)); if (!D.length || !D.every(Boolean)) return; let u = null; D.forEach((d, i) => { const s = una(n, G, d, C[i]); s.cab = n.s || (n.s = s); if (u) u.sigue = s; u = s; }); }
  function una(n, G, d, cara) {
    const o = n.o, mat = cara ? o.material[cara.m] : o.material, { k, veces, nv, ni, ...que } = d; let L = LO.get(k);
    if (!L) { const m = mat, q = d.halos ? resplandor(m) : d.liso ? liso(m) : Array.isArray(m) ? m.map(copiaDe) : copiaDe(m); LO.set(k, L = { k, ...que, eq: !!n.eq, color: !!o.instanceColor, geo: o.geometry, m: n.eq ? conDistancia(q) : q, cast: o.castShadow, rec: o.receiveShadow, ro: o.renderOrder, n: 0, mallas: [] }); }
    const s = { o, n, G, L, cara, cab: null, sigue: null, eq: n.eq, geo: o.geometry, mat, de: o.material, veces, nv, ni, iv: o.isInstancedMesh ? o.instanceMatrix.version : 0, ic: o.instanceColor ? o.instanceColor.version : 0, malla: null, ver: true, tapa: o.layers.mask === 0, t: ahora, fuera: (SALE.get(o) || 0) >= SALIDAS };
    L.n++; G.S.push(s); for (const m of [].concat(mat)) usa(m); return s; }
  const conviene = s => { for (; s; s = s.sigue) if (s.L.n > 1) return true; return false; }, otroMaterial = s => { if (s.o.material !== s.de) return true; for (; s; s = s.sigue) if (s.cara && s.de[s.cara.m] !== s.mat) return true; return false; };
  const mismoLugar = n => { const p = n.o.position, q = n.o.quaternion; return p.x === n.px && p.y === n.py && p.z === n.pz && q.x === n.qx && q.y === n.qy && q.z === n.qz && q.w === n.qw; }, mismaMedida = n => { const e = n.o.scale; return e.x === n.ex && e.y === n.ey && e.z === n.ez; };
  const copiaLugar = n => { const p = n.o.position, q = n.o.quaternion, e = n.o.scale; n.px = p.x; n.py = p.y; n.pz = p.z; n.qx = q.x; n.qy = q.y; n.qz = q.z; n.qw = q.w; n.ex = e.x; n.ey = e.y; n.ez = e.z; };
  const esfera = g => { const S = new THREE.Sphere(); BX.setFromObject(g); if (BX.isEmpty()) S.radius = Infinity; else { BX.getBoundingSphere(S); S.radius += 1.2; } return S; };
  function anotar(g) {
    const G = { g, N: [], S: [], D: null, esf: null, crece: false, alDia: false, vivo: -1e9, mw: 0, hijos: g.children.length }, cu = CAMBIAN.test((g.userData.pieza || {}).t) && g.userData.cuerpo;
    const ve = (o, pa) => { const n = { o, pa, eq: pa && pa.eq, s: null, vis: true, mov: false, fija: !o.matrixAutoUpdate, px: 0, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, qw: 1, ex: 1, ey: 1, ez: 1 }; copiaLugar(n); if (o === cu) n.eq = n; G.N.push(n); if (o.isMesh || o.isSprite) parte(n, G); for (const k of o.children) ve(k, n); };
    ve(g, null); GR.set(g, G); sueltas = null; if (g.raycast === THREE.Object3D.prototype.raycast && !cu) g.raycast = rc => pausa || motor.tocaron || rc.ray.intersectsSphere(G.esf || (G.esf = esfera(g)));   // un metro de más: una línea se toca aunque el rayo pase al lado
    g.updateMatrixWorld = function (forzar) { if (!forzar && G.alDia && mismoLugar(G.N[0]) && mismaMedida(G.N[0])) return; mover.call(this, forzar); G.alDia = true; G.mw = (motor.scene.userData.cuadro || 0) + 1; };   // una pieza quieta no se recorre. mw: hasta qué cuadro vale mirar qué cambió (sombreado.js)
    return G; }
  function olvidar(G) { for (const s of G.S) { afuera(s); s.L.n--; for (const m of [].concat(s.mat)) { const f = MA.get(m); if (f && !--f.n) MA.delete(m); } } delete G.g.updateMatrixWorld; delete G.g.raycast; GR.delete(G.g); hijos = -1; sueltas = null; }   // si sigue en la maqueta, se vuelve a anotar en el cuadro que viene

  // ---------- entrar y salir ----------
  function malla(L, s) { for (const m of L.mallas) if (m.entra(s)) return m; const m = L.halos ? new Halos(L, L.cap || 32) : L.copias ? new Copias(L, Math.max(L.cap || 32, s.veces)) : new Malla(L, Math.max(L.capV || 4000, s.nv), Math.max(L.capI || 8000, s.ni)), o = m.o; o.castShadow = L.cast; o.receiveShadow = L.rec; o.renderOrder = L.ro; o.matrixAutoUpdate = false; o.raycast = () => {}; Object.assign(o.userData, { lote: true, noChoca: true, noPica: true, sinReflejo: !!L.halos }); L.mallas.push(m); raiz.add(o); return m; }
  function adentro(s) { s.G.alDia = false; s.G.D = sueltas = null; const m = malla(s.L, s); m.suma(s); TOCA.add(m); s.o.layers.mask = s.cab.tapa ? 0 : 1 << CAPA; if (!s.n.fija) { s.o.updateMatrix(); s.o.matrixAutoUpdate = false; } }
  function afuera(s) { if (!s.malla) return; const m = s.malla; s.G.alDia = false; s.G.D = sueltas = null; m.saca(s); TOCA.add(m); s.o.layers.mask = s.cab.tapa ? 0 : 1; if (!s.n.fija) s.o.matrixAutoUpdate = true; s.t = ahora; if (s.L.cast) sombras(); if (!m.partes.size) { raiz.remove(m.o); m.L.copias ? m.o.dispose() : m.geo.dispose(); m.L.mallas.splice(m.L.mallas.indexOf(m), 1); } }
  const pide = (s, E) => { for (; s; s = s.sigue) { s.ver = true; E.push(s); } };
  // se juntan todos los que esperan, ordenados para que cada malla sea de una zona. Uno solo de su clase no gana nada: se dibuja como siempre.
  // Si mientras esperaba a la pieza le cambió algo (terminó de bajar su modelo), esa anotación ya no vale: la nueva entra cuando le toca. Si entrara igual, quedaría dibujada para siempre, aunque la pieza se saque
  function* entra(E) { const por = new Map(); for (const s of E) (por.get(s.L) || por.set(s.L, []).get(s.L)).push(s); let cast = false;
    for (const [L, S] of por) { cast = cast || L.cast; if (S.length > 1) { for (const s of S) s.or = orden(s.n); S.sort((a, b) => a.or - b.or); } let i = 0; while (i < S.length) { let v = 0, x = 0, c = 0, j = i; while (j < S.length && (j === i || (L.copias || L.halos ? c + S[j].veces <= COPIAS : v + S[j].nv <= PAGINA))) { v += S[j].nv; x += S[j].ni; c += S[j].veces; j++; } L.capV = Math.ceil(v * 1.05); L.capI = Math.ceil(x * 1.05); L.cap = c; for (; i < j; i++) if (GR.get(S[i].G.g) === S[i].G) adentro(S[i]); yield; } L.capV = L.capI = L.cap = 0; }
    if (por.size) { if (cast) sombras(); motor.dirty = true; } }
  const entrar = E => { for (const _ of entra(E)); }, listos = () => { const E = []; for (const G of GR.values()) for (const { s, vis } of G.N) if (s && !s.malla && !s.fuera && vis && !s.tapa && conviene(s)) pide(s, E); return E; };

  // ---------- antes de cada cuadro ----------
  // por afuera: se corrió, se escondió o le cambiaron lo que tiene adentro
  const distinta = G => { const n = G.N[0]; return n.o.visible !== n.vis || G.g.children.length !== G.hijos || !mismoLugar(n) || !mismaMedida(n); };
  // lo que una pieza dibuja por su cuenta. Cada cosa va sola, sin el grupo que la contiene (salvo que el grupo tenga su orden de dibujo)
  function solas(G) { if (G.D) return G.D; const D = G.D = [], nada = m => m && m.visible === false, eq = CAMBIAN.test((G.g.userData.pieza || {}).t), cu = eq && G.g.userData.cuerpo, ve = (o, crece) => { if ((o.isGroup && o.renderOrder) || ((o.isMesh || o.isLine || o.isPoints || o.isSprite || o.isLight) && o.layers.mask !== 1 << CAPA && !nada(o.material))) { o.userData.equipo = eq; o._G = G; if (crece) G.crece = true; return D.push(o); } if (o.visible || o === G.g) for (const h of o.children) ve(h, crece || o === cu); }; G.crece = false; ve(G.g, false); return D; }
  function mirar(G, E) {
    let otra = G.g.children.length !== G.hijos;
    if (!otra) for (const n of G.N) { const o = n.o, pa = n.pa, s = n.s; if (pa !== null && o.parent !== pa.o) { otra = true; break; }
      const a = !mismoLugar(n), b = !mismaMedida(n), c = a || (b && n.eq !== n);   // el tamaño de un equipo lo pone la placa
      if (a || b) { copiaLugar(n); G.alDia = false; G.esf = null; if (pa !== null && (c || (solas(G), G.crece))) G.vivo = ahora; }
      n.mov = c || (pa !== null && pa.mov); const vis = o.visible && (pa === null || pa.vis); if (vis !== n.vis) { n.vis = vis; G.D = sueltas = null; } if (s === null) continue;
      if (o.geometry !== s.geo || otroMaterial(s) || o.castShadow !== s.L.cast || o.receiveShadow !== s.L.rec || o.renderOrder !== s.L.ro || (o.isInstancedMesh && (o.count !== s.veces || o.instanceMatrix.version !== s.iv || (o.instanceColor ? o.instanceColor.version : 0) !== s.ic))) { SALE.set(o, (SALE.get(o) || 0) + 1); otra = true; continue; }
      const capa = o.layers.mask;
      if (s.malla === null) { s.tapa = capa === 0; if (n.mov) s.t = ahora; else if (!s.fuera && n.vis && !s.tapa && ahora - s.t > QUIETO && conviene(s)) pide(s, E); continue; }
      if (n.mov) { const v = (SALE.get(o) || 0) + 1; SALE.set(o, v); s.fuera = v >= SALIDAS; for (let q = s; q; q = q.sigue) afuera(q); continue; }
      if (capa === 0) s.tapa = true; else if (capa === 1) { o.layers.mask = 1 << CAPA; s.tapa = false; G.D = sueltas = null; }
      const ver = n.vis && !s.tapa; if (ver !== s.ver) { for (let q = s; q; q = q.sigue) { q.ver = ver; q.malla.ver(q, ver); TOCA.add(q.malla); } if (s.L.cast) sombras(); } }
    if (otra) olvidar(G); }
  function materiales() { let L = null; for (const [m, f] of MA) if (cambio(m, f.foto)) (L = L || []).push(m); if (L) for (const G of [...GR.values()]) if (G.S.some(s => [].concat(s.mat).some(m => L.includes(m)))) olvidar(G); }
  // K.no = true: todo se dibuja por separado (para comparar en las pruebas). t: hora del cuadro. ya: juntar todo ahora mismo (al abrir), sin esperar a que se quede quieto
  K.mirar = (t, ya) => {
    ahora = t; const corte = !!motor.planoCorte || !!K.no; if (corte !== pausa) { pausa = corte; for (const G of GR.values()) { G.esf = null; if (corte) for (const s of G.S) afuera(s); } }   // con la obra cortada, cada pieza se corta por su lado
    if (pausa) return; const H = mundo.children, E = [], todo = ya || motor.tocaron; motor.tocaron = false; turno++; if (todo || turno % VUELTA === 0) materiales(); if (H.length !== hijos || H[H.length - 1] !== ultimo) { hijos = H.length; ultimo = H[hijos - 1]; for (const g of H) if (!GR.has(g)) anotar(g); }
    let i = turno; for (const [g, G] of GR) if (g.parent !== mundo) olvidar(G); else if (todo || i++ % VUELTA === 0 || ahora - G.vivo < 1000 || distinta(G)) mirar(G, E);
    // lo que llega más tarde adentro de un grupo (un modelo que terminó de bajar) y las esferas para los rayos: unos pocos por cuadro
    for (let i = 0; i < 8 && H.length; i++) { const G = GR.get(H[(turno * 8 + i) % H.length]); if (!G) continue; let c = 0; G.g.traverse(() => c++); if (c !== G.N.length) olvidar(G); else if (!G.esf && ahora - G.vivo > 1000) G.esf = esfera(G.g); }
    entrar(ya ? listos() : E);
    for (const m of TOCA) { if (!m.partes.size) continue; if (m.muertos > m.usado * 0.5) { const S = [...m.partes]; for (const s of S) afuera(s); entrar(S); } } for (const m of TOCA) if (m.partes.size) { m.sube(); m.o.visible = !m.vacia; } if (TOCA.size) { TOCA.clear(); for (const L of LO.values()) if (!L.n) LO.delete(L.k); } };
  // f dibuja la escena: mientras tanto, de la maqueta se ven solo las cosas sueltas (lo demás son los lotes)
  K.dibuja = f => { if (pausa || hijos < 0) return f(); const H = mundo.children; if (!sueltas) { sueltas = []; for (const g of H) { const G = GR.get(g); if (!G) sueltas.push(g); else if (g.visible) for (const o of solas(G)) sueltas.push(o); } } mundo.children = sueltas; try { return f(); } finally { mundo.children = H; } };
  // al abrir: anotar y juntar todo de a ratos (maqueta.js). Al terminar, K.ya
  K.junta = function* () { if (motor.planoCorte || K.no) return; ahora = performance.now(); for (const g of mundo.children) if (!GR.has(g)) { anotar(g).esf = esfera(g); yield; } yield* entra(listos()); };
  // una pieza cambió de capa algo suyo (gente.js, las lámparas que se esconden con el techo): se vuelve a mirar qué dibuja por su cuenta, en el cuadro que sigue y no cuando le toque el turno
  K.cambio = g => { const G = GR.get(g); if (G) { G.D = sueltas = null; G.vivo = ahora; } };
  K.ya = () => K.mirar(performance.now(), true);
  K.info = () => { let partes = 0, juntas = 0, mallas = 0; for (const G of GR.values()) for (const s of G.S) { partes++; if (s.malla) juntas++; } for (const L of LO.values()) mallas += L.mallas.length; return { partes, juntas, mallas, lotes: LO.size }; };
  return K; }
