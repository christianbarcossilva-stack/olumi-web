// Motor común · vegetación (22 y 23/12, Christian: «mejorar todo tema árboles, pasto, movimiento, palmeras»). Todo se genera por código, sin archivos de afuera.
// Los dibujos de hojas, agujas y cortezas están en hojas.js y la forma de cada especie en arboles.js. Acá está cómo reciben la luz y el viento, y la
// arboleda: el conjunto de todos los árboles de la maqueta, que se dibuja junto y con más o menos detalle según lo lejos que esté cada uno.
// El viento es uno solo: lo calcula la placa de video, mueve más la punta que la base y recorre el lugar como una ola, así dos árboles vecinos no se mueven iguales.
import { THREE } from './nucleo.js?v=38';
import { pintar } from './hojas.js?v=1';
import { formaDe, ESPECIE } from './arboles.js?v=1';

const CEL = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches, TAU = Math.PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z), ARRIBA = V3(0, 1, 0);
export const viento = { uT: { value: 0 }, uV: { value: 1 }, uSol: { value: 1 }, hay: false };   // uSol: cuánto sol hay para que pase a través de las hojas
const azar = s => () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xffffff) / 0xffffff; };

const TEX = {}, verde = (h, s, l) => `hsl(${h}, ${s}%, ${l}%)`;   // con comas: es la única forma que three.js entiende

// ---------- materiales, con el viento adentro ----------
const VS_DEC = 'uniform float uT, uV; attribute vec3 aV;\n', VS_MUEVE = `#include <begin_vertex>
#ifdef USE_INSTANCING
{ vec3 pI = instanceMatrix[3].xyz; float o = uT * 0.9 - pI.x * 0.075 - pI.z * 0.05, raf = 0.62 + 0.38 * sin(uT * 0.23 - pI.x * 0.012);
  float s = (sin(o) + 0.45 * sin(o * 2.17 + 1.3)) * raf * uV * aV.x; transformed.x += s; transformed.z += s * 0.55; transformed.y -= abs(s) * 0.12;
  transformed += vec3(sin(uT * 3.1 + aV.y), cos(uT * 2.6 + aV.y * 1.7), sin(uT * 2.9 + aV.y * 2.3)) * aV.z * raf * uV; }
#endif`;
// de lejos una hebra mide menos que un punto de la pantalla y chispea: se achica hasta desaparecer y queda el césped dibujado en el piso
const VS_LEJOS = `#include <begin_vertex>
#ifdef USE_INSTANCING
transformed *= 1.0 - smoothstep( 20.0, 38.0, distance( cameraPosition, ( modelMatrix * vec4( instanceMatrix[3].xyz, 1.0 ) ).xyz ) );
#endif`;
const conViento = sh => { sh.uniforms.uT = viento.uT; sh.uniforms.uV = viento.uV; sh.vertexShader = VS_DEC + sh.vertexShader.replace('#include <begin_vertex>', VS_MUEVE); };
const MATS = {};
// las hebras: la luz sigue la forma del suelo y no la de cada una, y a contraluz dejan pasar un poco de sol
function matPasto() { if (MATS.pasto) return MATS.pasto; const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.55 });
  m.onBeforeCompile = sh => { conViento(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', VS_LEJOS); sh.uniforms.uSol = viento.uSol; sh.fragmentShader = 'uniform float uSol;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif ( uLuz.f1.w > 0.5 ) diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, 0.42 );')   // de noche, apagado como el del piso (suelos.js)
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal ); nonPerturbedNormal = normal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( 0.07, 0.08, 0.03 ) * uSol;'); };
  m.customProgramCacheKey = () => 'pasto1'; return MATS.pasto = m; }

// ---------- láminas: las pinta un Worker (hojas-obrero.js) y, si no se puede, se pintan acá ----------
const LAM = new Map(), LLEGAN = new Set(), ESC = CEL ? 0.5 : 1; let OBR = null;
function aTextura(M, srgb) { const t = new THREE.DataTexture(M[0].data, M[0].width, M[0].height); t.mipmaps = M; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
function lista(k, L) { if (LAM.get(k)?.color) return; LAM.set(k, { color: aTextura(L.color, true), relieve: aTextura(L.relieve, false), zonas: L.zonas }); for (const f of LLEGAN) f(); }
// ya: hace falta en este momento (la foto del inventario); si no, se pide y devuelve null hasta que llegue
export function laminaDe(k, ya) { const L = LAM.get(k); if (L && L.color) return L; if (ya) { lista(k, pintar(k, ESC)); return LAM.get(k); } if (L) return null; LAM.set(k, {}); const aca = () => { for (const [q, v] of LAM) if (!v.color) setTimeout(() => lista(q, pintar(q, ESC)), 0); };
  if (!OBR) try { if (typeof OffscreenCanvas === 'undefined') throw 0; OBR = new Worker(new URL('./hojas-obrero.js?v=1', import.meta.url), { type: 'module' }); OBR.onmessage = ({ data: d }) => { d.L ? lista(d.k, d.L) : setTimeout(() => lista(d.k, pintar(d.k, ESC)), 0); }; OBR.onerror = e => { e.preventDefault(); OBR = { postMessage: aca }; aca(); }; } catch (e) { OBR = { postMessage: aca }; }
  OBR.postMessage({ k, E: ESC }); return null; }

// ---------- árboles: un solo material por especie, con la corteza y las hojas en la misma lámina (hojas.js) ----------
// Las hojas reciben la luz con la forma de la copa y, encima, con la de cada hoja (el relieve); lo de adentro de la copa recibe menos cielo; y a contraluz
// el sol pasa a través, más amarillo. El tronco va en la misma malla y se distingue por el signo de aV.w.
const uNit = { value: -0.6 };   // qué tan finito se lee el dibujo: con la vista quieta se juntan muchos cuadros y aguanta el máximo detalle; en movimiento, un poco menos para que no chispee
const VS_ARBOL = 'uniform float uT, uV; attribute vec4 aV; varying float vAf;\n', VS_ARBOL_MUEVE = `#include <begin_vertex>
vAf = aV.w;
#ifdef USE_INSTANCING
{ vec3 pI = instanceMatrix[3].xyz; float o = uT * 0.9 - pI.x * 0.075 - pI.z * 0.05, raf = 0.62 + 0.38 * sin(uT * 0.23 - pI.x * 0.012), fa = aV.y * 6.2832;
  float s = (sin(o) + 0.45 * sin(o * 2.17 + 1.3)) * raf * uV * aV.x * 0.64; vec3 w = vec3(s, - abs(s) * 0.12, s * 0.55) + vec3(sin(uT * 3.1 + fa), cos(uT * 2.6 + fa * 1.7), sin(uT * 2.9 + fa * 2.3)) * aV.z * 0.16 * raf * uV;
  transformed += w * mat3(instanceMatrix) / max(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), 1e-4); }   // el viento sopla para el mismo lado en todos, aunque cada árbol esté girado distinto
#endif`, FS_MAPA = `#ifdef USE_MAP
diffuseColor *= texture2D( map, vMapUv, uNit );
#endif
bool deTronco = vAf < 0.0; if ( deTronco ) diffuseColor.a = 1.0;`;
const mueveArbol = sh => { sh.uniforms.uT = viento.uT; sh.uniforms.uV = viento.uV; sh.vertexShader = VS_ARBOL + sh.vertexShader.replace('#include <begin_vertex>', VS_ARBOL_MUEVE); };
const CLARO = { pino: [1.42, 1.42, 1.3], cipres: [1.36, 1.4, 1.25], olivo: [1.16, 1.2, 1.08], euca: [1.28, 1.34, 1.18] };   // cuánto se aclara cada lámina bajo el sol del motor
function matArbol(k, ya) { const id = 'arbol:' + k; if (MATS[id]) return MATS[id]; const L = laminaDe(k, ya); if (!L) return null; const m = new THREE.MeshStandardMaterial({ map: L.color, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.72, metalness: 0, envMapIntensity: 0.7 }); m.name = id; m.color.setRGB(...(CLARO[k] || [1.3, 1.3, 1.25]));
  m.onBeforeCompile = sh => { mueveArbol(sh); sh.uniforms.tRel = { value: L.relieve }; sh.uniforms.uNit = uNit; sh.fragmentShader = 'varying float vAf; uniform float uNit; uniform sampler2D tRel; float pasaSol = 0.0; vec3 versor( vec3 v ) { return v / max( length( v ), 1e-6 ); }\n' + sh.fragmentShader.replace('#include <map_fragment>', FS_MAPA)
    .replace('#include <color_fragment>', '#include <color_fragment>\nif ( uLuz.f1.w > 0.5 ) diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, 0.5 );')   // de noche, casi sin color, como el pasto
    .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ vec3 rl = texture2D( tRel, vMapUv, uNit ).xyz, p1 = dFdx( - vViewPosition ), p2 = dFdy( - vViewPosition ), b = versor( vNormal ), g = versor( cross( p1, p2 ) ); vec2 rx = rl.xy * 2.0 - 1.0, u1 = dFdx( vMapUv ), u2 = dFdy( vMapUv ); float rz = sqrt( max( 0.0, 1.0 - dot( rx, rx ) ) ), sg = u1.x * u2.y < u2.x * u1.y ? - 1.0 : 1.0;
  vec3 tx = versor( ( p1 * u2.y - p2 * u1.y ) * sg ), ty = versor( ( p2 * u1.x - p1 * u2.x ) * sg ); if ( deTronco ) normal = versor( tx * rx.x + ty * rx.y + b * ( rz + 0.05 ) ); else { normal = versor( b + ( tx * rx.x + ty * rx.y + g * rz ) * 0.5 ); pasaSol = rl.z; } nonPerturbedNormal = b; }`)
    .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void RE_Direct_Hoja( const in IncidentLight luz, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cc, const in PhysicalMaterial material, inout ReflectedLight r ) { if ( pasaSol <= 0.0 ) { RE_Direct_Physical( luz, p, n, v, cc, material, r ); return; }
  float nl = dot( n, luz.direction ), d = saturate( nl * 0.76 + 0.24 ), c = saturate( dot( - luz.direction, v ) ), t = pasaSol * saturate( 0.4 - nl * 0.6 ) * ( 0.62 + 1.1 * c * c * c * c );
  r.directDiffuse += luz.color * RECIPROCAL_PI * material.diffuseContribution * ( d + t * vec3( 1.25, 1.15, 0.45 ) ); r.directSpecular += luz.color * saturate( nl ) * 0.7 * BRDF_GGX( luz.direction, v, n, material ); }
#undef RE_Direct
#define RE_Direct RE_Direct_Hoja`)
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float ad = mix( 0.42, 1.0, abs( vAf ) ); reflectedLight.indirectDiffuse *= ad; reflectedLight.indirectSpecular *= ad; }'); };
  m.customProgramCacheKey = () => 'arbol1'; const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: L.color, alphaTest: 0.5, side: THREE.DoubleSide }); d.onBeforeCompile = sh => { mueveArbol(sh); sh.fragmentShader = 'varying float vAf;\n' + sh.fragmentShader.replace('#include <map_fragment>', FS_MAPA.replace(', uNit', '')); }; d.customProgramCacheKey = () => 'arbols1'; m.userData.sombra = d; m.userData.zonas = L.zonas; return MATS[id] = m; }

// ---------- armado de geometrías ----------
function malla() { const P = [], N = [], U = [], C = [], A = [], I = []; const v = (p, n, u, w, c, a) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(u, w); C.push(c[0], c[1], c[2]); A.push(a[0], a[1], a[2]); return P.length / 3 - 1; };
  return { v, I, fin() { const g = new THREE.BufferGeometry(); for (const [k, L, t] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3], ['aV', A, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(L, t)); g.setIndex(I); g.computeBoundingSphere(); g.dispose = () => {}; /* compartida: la usan muchas piezas */ return g; } }; }
const TONO = { fronda: ['#ffffff', '#e9f2d2', '#dfe8c8', '#fff6d8', '#d3e2c4'], alamo: ['#ffffff', '#f4f6d0', '#e2ecc6'], eucalipto: ['#ffffff', '#e6efe6', '#dbe6d4'], olivo: ['#ffffff', '#eef0e2'], arbusto: ['#ffffff', '#e4efcb', '#d2e3bd', '#f6f3cf'], pino: ['#ffffff', '#eef2e2', '#f6f3dc'], cipres: ['#ffffff', '#eef2e4', '#e6eee6'], palmera: ['#ffffff', '#eef3d4'], strelitzia: ['#ffffff', '#e8f2d8'] };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _c = new THREE.Color(), _v = V3(0, 0, 0), _s = V3(0, 0, 0);
// lista: { x, y, z, t: especie, k: tamaño, ky: alto (si no, igual) }. junto: los dibuja la arboleda de toda la maqueta; si no (la foto del inventario, medir), quedan sueltos en el grupo
export function plantar(g, lista, { R, fino, junto, nivel }) { const N = lista.map(p => { const t = ESPECIE[p.t] ? p.t : 'fronda', v = p.v ?? (R() * 3 | 0), c = _c.set(TONO[t][(R() * TONO[t].length) | 0]).multiplyScalar(0.94 + R() * 0.1); return { x: p.x, y: p.y, z: p.z, t, v, k: p.k, ky: p.ky || p.k * (0.92 + R() * 0.16), r: p.r ?? R() * TAU, in: (R() - 0.5) * 0.06, ia: R() * TAU, an: 1 + (R() - 0.5) * 0.12, c: [c.r, c.g, c.b] }; });
  if (N.length && junto) lote(g, N); else if (N.length) { const q = nivel ?? (N.length < 30 && fino ? 0 : N.length < 300 ? 1 : 2), G = new Map(); for (const a of N) (G.get(a.t + a.v) || G.set(a.t + a.v, []).get(a.t + a.v)).push(a);
    for (const l of G.values()) { const m = matArbol(ESPECIE[l[0].t].lam, true), im = new THREE.InstancedMesh(formaDe(l[0].t, l[0].v, q, m.userData.zonas), m, l.length); l.forEach((a, i) => { im.setMatrixAt(i, lugar(a, _m)); im.setColorAt(i, _c.setRGB(...a.c)); }); im.castShadow = im.receiveShadow = true; im.customDepthMaterial = m.userData.sombra; im.computeBoundingSphere(); im.computeBoundingBox(); im.userData.follaje = true; g.add(im); } if (N.length) viento.hay = true; } }

// ---------- la arboleda: todos los árboles de la maqueta en pocos dibujos ----------
// Cada pieza guarda sus árboles en dos mallas que no se dibujan: el tronco (para no atravesarlo) y la copa (para tocarla, medirla y elegirla). Lo que se ve
// se dibuja acá, junto: una tanda por especie, forma y detalle para todo el lugar, sin importar de qué pieza es cada árbol. Según cuánto ocupa en la
// pantalla, cada árbol va con todo el detalle, con las ramas enteras o con lo mínimo; lo que queda fuera de la vista no se manda, pero sigue dando sombra.
const LOTES = new Set(), NADA = new THREE.MeshBasicMaterial({ visible: false }), BULTO = {}, _e = new THREE.Euler();
const lugar = (a, m) => m.compose(_v.set(a.x, a.y, a.z), _q.setFromEuler(_e.set(Math.cos(a.ia) * a.in, a.r, Math.sin(a.ia) * a.in)), _s.set(a.k * a.an, a.ky, a.k * (2 - a.an)));
function bulto(t) { if (BULTO[t]) return BULTO[t]; const E = ESPECIE[t], h = E.alto - E.base, copa = new THREE.CylinderGeometry(E.radio * (E.punta ?? 0.75), E.radio, h, 8).translate(0, E.base + h / 2, 0), palo = new THREE.CylinderGeometry(E.tronco, E.tronco, E.base + 0.6, 6).translate(0, E.base / 2 + 0.3, 0); copa.dispose = palo.dispose = () => {}; return BULTO[t] = [copa, palo]; }
function lote(g, L) { for (const t of new Set(L.map(a => a.t))) { const l = L.filter(a => a.t === t); bulto(t).forEach((geo, j) => { const im = new THREE.InstancedMesh(geo, NADA, l.length); l.forEach((a, i) => im.setMatrixAt(i, lugar(a, _m))); im.computeBoundingSphere(); im.computeBoundingBox(); if (!j) { im.userData.follaje = true; im.userData.arboles = l; LOTES.add(im); } g.add(im); }); } viento.hay = true; }
export function arboleda(motor) { const raiz = new THREE.Group(), T = new Map(), SO = new Map(), F = new THREE.Frustum(), P = new THREE.Matrix4(), ojo = V3(0, 0, 0), va = V3(0, 0, 0), antesO = V3(0, 0, 0), antesV = V3(0, 0, 0), SF = new THREE.Sphere(), hoy = { ojo: V3(1e9, 0, 0), va: V3(0, 0, 0), f: 0, K: 0 }; let serie = 0, todo = false; raiz.name = 'arboleda'; raiz.matrixAutoUpdate = false; motor.scene.add(raiz);
  function tanda(t, v, q, n) { const id = t + v + q, A = T.get(id); if (A && A.cap >= n) return A; const m = matArbol(ESPECIE[t].lam); if (!m) return null; const cap = Math.max(8, Math.ceil(n * 1.5)), im = new THREE.InstancedMesh(formaDe(t, v, q, m.userData.zonas), m, cap), B = { im, cap, q, ve: 0, tot: 0, L: [] }, f = SO.get(t + v) || SO.set(t + v, { huella: 0, bulto: new THREE.Sphere(V3(0, 0, 0), 0), lleva: null }).get(t + v); if (A) { raiz.remove(A.im); A.im.dispose(); }
    im.setColorAt(0, _c.set('#ffffff')); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.customDepthMaterial = m.userData.sombra; im.raycast = () => {}; im.matrixAutoUpdate = false; im.userData = { noChoca: true, noPica: true, tanda: true, nivel: q, sombra: f }; if (!f.lleva || f.lleva === id) f.lleva = id;
    im.onBeforeRender = () => { im.count = B.ve; }; im.onAfterRender = () => { im.count = B.tot; };   // a la vista, los que se ven; en la sombra, todos los que caen en esa caja
    im.onBeforeShadow = (r, o, c, s) => { const e = s.matrixWorldInverse.elements, R = s.right; im.count = B.L.some(a => Math.abs(e[0] * a.X + e[4] * a.Y + e[8] * a.Z + e[12]) < R + a.R && Math.abs(e[1] * a.X + e[5] * a.Y + e[9] * a.Z + e[13]) < R + a.R) ? B.tot : 0; }; im.onAfterShadow = () => { im.count = B.tot; };
    raiz.add(im); T.set(id, B); return B; }
  const seVe = o => { for (; o; o = o.parent) { if (!o.visible || o.userData.escondida) return false; if (o === motor.scene) return true; } return false; };
  function acomodar(cam) { let cambio = todo ? new Set(Object.keys(ESPECIE)) : null; todo = false; for (const co of LOTES) { const u = co.userData; let r = co; while (r.parent) r = r.parent; if (r !== motor.scene) { if (u.puesto) { LOTES.delete(co); if (u.ve) (cambio ||= new Set()).add(u.arboles[0].t); } continue; } u.puesto = true; const ve = seVe(co); if (ve !== !!u.ve) { u.ve = ve; (cambio ||= new Set()).add(u.arboles[0].t); } if (!ve) continue;
      const e = co.matrixWorld.elements, h = e[12] * 1.13 + e[13] * 3.37 + e[14] * 7.71 + e[0] * 13.3 + e[2] * 17.9 + e[5] * 19.1; if (h === u.h) continue; u.h = h; (cambio ||= new Set()).add(u.arboles[0].t); const E = ESPECIE[u.arboles[0].t]; for (const a of u.arboles) { a.m = (a.m || new THREE.Matrix4()).multiplyMatrices(co.matrixWorld, lugar(a, _m)); a.H = E.alto * a.ky * 1.1; a.R = Math.hypot(a.H / 2, E.radio * a.k * 1.3); _v.set(0, E.alto * 0.52, 0).applyMatrix4(a.m); a.X = _v.x; a.Y = _v.y; a.Z = _v.z; } }
    if (!LOTES.size && !cambio) return; ojo.setFromMatrixPosition(cam.matrixWorld); va.setFromMatrixColumn(cam.matrixWorld, 2); const f = cam.projectionMatrix.elements[5], K = (motor.tactil ? 2 : 1) * (motor.calidad() === 'liviana' ? 1.8 : 1);
    const quieta = motor.post && ojo.distanceToSquared(antesO) < 1e-8 && va.distanceToSquared(antesV) < 1e-9; uNit.value = quieta ? -1.4 : -0.6; antesO.copy(ojo); antesV.copy(va);
    if (!cambio && f === hoy.f && K === hoy.K && ojo.distanceToSquared(hoy.ojo) < 0.12 && va.dot(hoy.va) > 0.9992) return; hoy.ojo.copy(ojo); hoy.va.copy(va); hoy.f = f; hoy.K = K;
    P.copy(cam.projectionMatrix); P.elements[0] *= 0.86; P.elements[5] *= 0.86; F.setFromProjectionMatrix(P.multiply(cam.matrixWorldInverse)); const G = new Map(), cerca = [], alto = cam.isPerspectiveCamera ? f * 0.5 : 0;
    for (const co of LOTES) { if (!co.userData.ve) continue; for (const a of co.userData.arboles) { a.d = Math.hypot(a.X - ojo.x, a.Y - ojo.y, a.Z - ojo.z); const p = alto ? a.H * alto / Math.max(1, a.d) : a.H * f * 0.5; a.q = p > 0.4 * K * (a.q === 0 ? 0.9 : 1.1) ? 0 : p > 0.1 * K * (a.q === 2 ? 1.1 : 0.9) ? 1 : 2; if (!a.q) cerca.push(a); SF.center.set(a.X, a.Y, a.Z); SF.radius = a.R; a.ve = F.intersectsSphere(SF); } }
    const tope = motor.tactil ? 5 : 36; if (cerca.length > tope) cerca.sort((a, b) => a.d - b.d).slice(tope).forEach(a => { a.q = 1; });
    for (const co of LOTES) if (co.userData.ve) for (const a of co.userData.arboles) { const id = a.t + a.v + a.q; let l = G.get(id); if (!l) G.set(id, l = [a.t, a.v, a.q, [], []]); l[a.ve ? 3 : 4].push(a); }
    for (const [t, v, q, ve, no] of G.values()) { const n = ve.length + no.length, B = tanda(t, v, q, n); if (!B) continue; const M = B.im.instanceMatrix, C = B.im.instanceColor; B.L = ve.concat(no); B.L.forEach((a, i) => { M.array.set(a.m.elements, i * 16); C.array.set(a.c, i * 3); }); B.ve = ve.length; B.tot = B.im.count = n; M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); C.clearUpdateRanges(); C.addUpdateRange(0, n * 3); M.needsUpdate = C.needsUpdate = true; B.im.visible = true; }
    for (const [id, B] of T) if (!G.has(id)) { B.ve = B.tot = B.im.count = 0; B.L = []; B.im.visible = B.im.userData.sombra.lleva === id; }
    if (cambio) for (const [k, f] of SO) if (cambio.has(k.slice(0, -1))) { f.huella = ++serie; const b = new THREE.Box3(); for (const B of T.values()) if (B.im.userData.sombra === f) for (const a of B.L) b.expandByPoint(_v.set(a.X, a.Y, a.Z)).expandByPoint(_v.set(a.X, 0, a.Z)); if (b.isEmpty()) f.bulto.radius = 0; else { b.getBoundingSphere(f.bulto); f.bulto.radius += 9; } } }
  LLEGAN.add(() => { hoy.f = 0; todo = true; motor.dirty = true; }); motor.previas.push(acomodar);   // antes de mirar qué sombras cambiaron
  const antes = motor.scene.onBeforeRender; motor.scene.onBeforeRender = (r, s, c, rt) => { antes.call(motor.scene, r, s, c, rt); if (c.isPerspectiveCamera || c.isOrthographicCamera) acomodar(c); };   // otras cámaras (el reflejo de un ambiente, lo que ve una cámara)
  return motor.arboleda = { acomodar, raiz, cuenta: () => { const o = { arboles: 0, dibujos: 0, tri: 0, niveles: [0, 0, 0], esperan: 0 }; for (const co of LOTES) if (co.userData.ve) for (const a of co.userData.arboles) if (!LAM.get(ESPECIE[a.t].lam)?.color) o.esperan++;   // esperan: los que todavía no tienen su lámina
     for (const B of T.values()) { if (!B.tot) continue; o.arboles += B.tot; if (B.ve) o.dibujos++; o.niveles[B.q] += B.tot; o.tri += B.ve * B.im.geometry.index.count / 3; } return o; } }; }

// ---------- pasto por hebras ----------
let HEBRAS = null; const PASTOS = new Set(), LEJOS = 40;
function hebras() { if (HEBRAS) return HEBRAS; const M = malla(), R = azar(71); for (let i = 0; i < 30; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.44, h = (0.09 + R() * 0.15) * (1 - d * 0.6), w = 0.008 + R() * 0.007, cae = 0.03 + R() * 0.11, b = R() * TAU, u = V3(Math.cos(b), 0, Math.sin(b)), t = V3(-u.z, 0, u.x), o = V3(Math.cos(a) * d, 0, Math.sin(a) * d), n = V3(u.x * 0.25, 1, u.z * 0.25).normalize(), fa = R() * TAU, tono = 0.8 + R() * 0.4, f = [];
    for (const [r, k] of [[0, 1], [0.55, 0.8], [1, 0]]) { const c = o.clone().addScaledVector(u, cae * r * r).setY(h * r), s = tono * (0.5 + 0.5 * r), av = [0.014 * r * r, fa, 0.005 * r], col = [s, s, s * 0.9]; f.push(k ? [M.v(c.clone().addScaledVector(t, -w * k), n, 0, r, col, av), M.v(c.clone().addScaledVector(t, w * k), n, 1, r, col, av)] : [M.v(c, n, 0.5, 1, col, av)]); }
    M.I.push(f[0][0], f[0][1], f[1][1], f[0][0], f[1][1], f[1][0], f[1][0], f[1][1], f[2][0]); } return HEBRAS = M.fin(); }
// las matas van por manzanas de 30 m: de lejos no se dibujan (ahí alcanza el césped del piso)
export function pasto(g, L) { const m = matPasto(), Z = new Map(); for (const p of L) { const k = Math.floor(p.x / 30) + ',' + Math.floor(p.z / 30); if (!Z.has(k)) Z.set(k, []); Z.get(k).push(p); }
  return [...Z.values()].map(l => { const im = new THREE.InstancedMesh(hebras(), m, l.length); l.forEach((t, i) => { im.setMatrixAt(i, _m.compose(_v.set(t.x, t.y, t.z), _q.setFromAxisAngle(ARRIBA, t.r), _s.set(t.k, t.ky, t.k))); im.setColorAt(i, _c.set(t.c)); }); im.receiveShadow = true; im.computeBoundingSphere(); im.computeBoundingBox(); g.add(im); viento.hay = true; PASTOS.add(im); return im; }); }
const _p = V3(0, 0, 0); let ultima = '';
function verPasto(cam) { const k = PASTOS.size + '|' + cam.position.toArray().map(v => v.toFixed(1)).join(); if (k === ultima) return; ultima = k; for (const im of PASTOS) { let r = im; while (r.parent) r = r.parent; if (!r.isScene) { if (im.userData.puesto) PASTOS.delete(im); continue; } im.userData.puesto = true; im.visible = im.localToWorld(_p.copy(im.boundingSphere.center)).distanceTo(cam.position) < LEJOS + im.boundingSphere.radius; } }

// césped en el piso: dos metros y medio de pasto cortado visto de arriba, que se repite y se funde solo al alejarse. Abajo lo oscuro entre las matas, arriba hojitas finas para todos lados
export const cesped = () => TEX.cesped || (TEX.cesped = (() => { const N = CEL ? 512 : 1024, e = N / 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), R = azar(19), n = CEL ? 9000 : 21000; x.fillStyle = verde(84, 27, 20); x.fillRect(0, 0, N, N); x.lineCap = 'round';
  for (let i = 0; i < n; i++) { const f = i / n, a = R() * N, b = R() * N, l = (9 + R() * 17) * (1.1 - f * 0.3) * e, g = R() * TAU, seca = R() < 0.05, dx = Math.cos(g) * l, dy = Math.sin(g) * l, k = (R() - 0.5) * 0.5, m = 30 * e; x.strokeStyle = seca ? verde(50, 26, 34 + R() * 12) : verde(80 + R() * 18, 27 + R() * 11, 19 + f * 12 + R() * 7); x.lineWidth = (0.9 + R() * 1.1) * e;
    for (const ox of a < m ? [0, N] : a > N - m ? [0, -N] : [0]) for (const oy of b < m ? [0, N] : b > N - m ? [0, -N] : [0]) { x.beginPath(); x.moveTo(a + ox, b + oy); x.quadraticCurveTo(a + ox + dx * 0.5 - dy * k, b + oy + dy * 0.5 + dx * k, a + ox + dx, b + oy + dy); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })());

// el viento mueve la escena de a 24 cuadros por segundo y solo si alguien la está mirando: en reposo, un minuto después para (cuida la batería).
// Con la vista quieta un rato, se calma: así la imagen termina de juntarse como una foto. En el celular se mueve al caminar o al girar; con «reducir movimiento» o la calidad liviana, quieto.
export function soplar(motor) { arboleda(motor); let acu = 0, ult = performance.now(); const toca = () => { ult = performance.now(); }; for (const e of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(e, toca, { passive: true }); const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  motor.cada.push(dt => { verPasto(motor.cam); viento.uSol.value = motor.tema === 'oscuro' ? 0.05 : 1; if (!viento.hay || quieto.matches || motor.calidad() === 'liviana') return false; const calma = motor.enFoto(performance.now(), 5000), f = viento.uV.value; if (calma && f <= 0) return false; viento.uV.value = calma ? Math.max(0, f - dt * 0.5) : Math.min(1, f + dt * 0.7); viento.uT.value += dt; if (motor.tactil && !motor.caminando) return false; if (document.hidden || performance.now() - ult > 60000 || motor.stats.ms > 22) return false; acu += dt; if (acu < 1 / 24) return false; acu = 0; return true; }); }
