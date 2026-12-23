// Motor común (beta) · lo de afuera (23/12): camiones, semirremolques, contenedores y máquinas. Modelos nuestros, hechos por guion (servidor/taller3d/afuera/), que bajan
// recién cuando se usan. Todos los iguales del lugar se dibujan juntos: de cerca con todo el detalle, a media distancia con menos y de lejos en un solo dibujo.
// Un solo material sirve para la chapa, la goma, el vidrio de lejos y las luces: cada vértice dice qué es; cada camión, de qué color.
import { THREE } from './nucleo.js?v=51';
import { traer } from './muebles3d.js?v=28';
import { ACAB, AFUERA, LAMINAS } from './afuera-datos.js?v=12';
import * as VEH from './vehiculos.js?v=23';
import { LEJOS } from './campo.js?v=3';
const AQUI = new URL('3d/', import.meta.url).href, oscuro = () => document.documentElement.dataset.tema === 'oscuro';

// ---------- el material ----------
// aCol: color y sombra de contacto · aFin: aspereza, metal, barniz y qué es · aLo: su lugar en el modelo suelto (un contenedor no pierde sus medidas arriba de un camión o girado en una máquina). Por camión: aTa (color de la cabina y si lleva las luces prendidas), aTb (color de la carga y un número al azar)
const QUE = { '': 0, a: 1, b: 2, faro: 3, stop: 4, giro: 5, diurna: 6, cinta: 7, rotulo: 10, barra: 13, estado: 14, perf: 15, v: 0 }, CLASE = { cargaV: 8, cargaT: 9, goma: 11, rotuloP: 12 };
const U = { mugre: { value: null }, letra: { value: null }, luz: { value: new THREE.Vector4(1, 1, 0, 0) }, obra: { value: new THREE.Vector4(0, 1, 0, 0) } };   // luz: cuánto brillan faros y stop, cuánto devuelve la cinta reflectiva, cuánto brilla un led · obra (naves.js): si las luces están prendidas y la claridad de afuera
const VERT = `
attribute vec4 aCol, aFin, aTa, aTb; attribute vec4 aLo;
varying vec4 vCo, vFi; varying vec3 vOb, vTa; varying vec2 vTx; flat varying vec4 vId;
vec3 afLin( vec3 c ) { return mix( pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), c / 12.92, vec3( lessThanEqual( c, vec3( 0.04045 ) ) ) ); }
`, VERT2 = `
{ float q = floor( aFin.w * 255.0 + 0.5 ); vCo = vec4( afLin( aCol.rgb ), aCol.a ); vFi = aFin; vOb = aLo.xyz; vTx = uv; vId = vec4( q, aTb.a, aTa.a, step( 2.0, aLo.w ) );
  if ( q == 1.0 ) vCo.rgb *= aTa.rgb; else if ( q == 2.0 || q == 8.0 || q == 9.0 ) vCo.rgb *= aTb.rgb; else if ( q == 10.0 || q == 12.0 ) vCo.rgb = dot( aTb.rgb, vec3( 0.3, 0.6, 0.1 ) ) > 0.3 ? vec3( 0.03 ) : vec3( 0.8 );
  if ( q == 14.0 ) vCo.rgb *= aTa.rgb;   // la luz de estado de un equipo
  float gi = mod( aLo.w, 2.0 ); vec4 af = vec4( ( q == 8.0 && uv.y < 0.0 ) != ( gi > 0.5 ) ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ), 0.0 );   // hacia dónde corre la onda
#ifdef USE_INSTANCING
  af = instanceMatrix * af;
#endif
  vTa = q == 13.0 ? aTb.rgb : ( modelViewMatrix * af ).xyz; }
`, FRAG = `
varying vec4 vCo, vFi; varying vec3 vOb, vTa; varying vec2 vTx; flat varying vec4 vId; uniform sampler2D afMugre, afLetra; uniform vec4 afLuz;
// chapa trapezoidal: alto de la onda y su suma, para promediar justo lo que entra en un punto de la pantalla (así no hace rayas ni anillos de lejos)
float afAlto( float u ) { u = fract( u ); return u < 0.26 ? 1.0 : u < 0.5 ? ( 0.5 - u ) / 0.24 : u < 0.76 ? 0.0 : ( u - 0.76 ) / 0.24; }
float afSuma( float u ) { float n = floor( u ), f = u - n, a = min( f, 0.26 ), b = clamp( f - 0.26, 0.0, 0.24 ), c = max( f - 0.76, 0.0 ); return n * 0.5 + a + b - b * b / 0.48 + c * c / 0.48; }
`;
const COLOR = `#include <color_fragment>
int afQ = int( vId.x + 0.5 ); float afR = vFi.x, afM = vFi.y, afB = vFi.z, afNT = 0.0; vec3 afE = vec3( 0.0 ); diffuseColor.rgb *= vCo.rgb;
{ bool caja = afQ == 2 || afQ == 8 || afQ == 9;
  if ( afQ == 8 || afQ == 9 ) { float t = vTx.y < 0.0 ? vOb.z : vOb.x, u = ( t - vTx.x * 10.0 ) / abs( vTx.y ), w = max( fwidth( u ), 1e-4 ), k = 1.0 - smoothstep( 0.45, 1.1, w ), a = u - w * 0.5, b = u + w * 0.5;
    afNT = - 0.24 * ( afAlto( b ) - afAlto( a ) ) / w * k * ( afQ == 9 ? 0.2 : 0.54 ); diffuseColor.rgb *= 1.0 - ( 1.0 - mix( 0.5, ( afSuma( b ) - afSuma( a ) ) / w, k ) ) * ( afQ == 9 ? 0.1 : 0.22 ); }
  if ( caja ) { float t = vId.w > 0.5 ? vOb.z + 3.7 : vOb.x; vec4 g = texture2D( afMugre, vec2( t * ( 0.14 + 0.06 * fract( vId.y * 41.7 ) ) * ( fract( vId.y * 29.3 ) < 0.5 ? 1.0 : - 1.0 ) + vId.y * 7.31, vOb.y * 0.37 + 0.02 ) );   /* cada uno con su tramo, su largo y su lado: en una fila no se repite la mancha */
   
    float ox = g.r * ( 0.55 + 0.45 * fract( vId.y * 13.7 ) ), po = g.g * 0.5; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.155, 0.066, 0.03 ) * ( 0.7 + 0.6 * g.b ), ox ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.32, 0.27, 0.2 ), po ) * ( 0.94 + 0.12 * g.b ); afR = mix( afR, 0.92, max( ox, po ) ); afM *= 1.0 - max( ox, po ); }
  else if ( afQ == 11 ) { // goma: surcos de la banda, tacos del hombro y anillos del costado
    float s = vTx.x, a = abs( s ), w = fwidth( s ) + 1e-5, d = min( abs( a - 0.028 ), abs( a - 0.066 ) ), su = 1.0 - smoothstep( 0.0045 - w, 0.0045 + w, d ), v = vTx.y * 2.0, wv = fwidth( v ) + 1e-4, ta = smoothstep( 0.30 + wv, 0.30 - wv, abs( fract( v ) - 0.5 ) ) , ho = smoothstep( 0.064, 0.070, a ) * smoothstep( 0.128, 0.112, a );
    float k = clamp( 1.0 - w * 90.0, 0.0, 1.0 ); diffuseColor.rgb *= 1.0 - 0.85 * k * max( su * step( a, 0.1 ), ho * ( 1.0 - ta ) ); if ( a > 0.13 ) { float r = abs( fract( a * 46.0 ) - 0.5 ); diffuseColor.rgb *= 1.0 + 0.5 * k * smoothstep( 0.42, 0.5, r ); }
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.17, 0.15, 0.12 ), ( a < 0.1 ? 0.2 * ( 1.0 - su * k ) : 0.05 ) * ( 0.4 + 1.2 * texture2D( afMugre, vOb.xy * 0.6 ).b ) ); }
  else if ( afQ == 10 || afQ == 12 ) { float f = floor( vId.y * 7.999 ); vec2 q = afQ == 10 ? vec2( vTx.x * 0.5, ( f + vTx.y * 2.0 ) * 0.109375 ) : vec2( 0.5 + vTx.x * 0.5, 0.4297 + vTx.y * 0.5703 ); if ( texture2D( afLetra, q ).r < 0.5 || fwidth( q.x ) > 0.0028 ) discard; }   /* de lejos no se lee: no se dibuja */
  else if ( afQ == 7 ) afE = diffuseColor.rgb * afLuz.z;
  else if ( afQ == 14 ) { afE = diffuseColor.rgb * afLuz.w * ( 0.15 + 0.85 * vId.z ); diffuseColor.rgb *= 0.4; }   // un led: brilla con el color del estado (aTa); sin datos, casi apagado
  else if ( afQ == 13 ) { float k = smoothstep( 0.012, 0.045, fwidth( vOb.z ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vTa * 0.75, k ); afM *= 1.0 - k; }   // las barras de cierre: de lejos son más finas que un punto y se van al color de la puerta, sin titilar
  else if ( afQ >= 3 && afQ <= 6 && vId.z > 0.5 ) afE = afQ == 4 ? vec3( 1.0, 0.03, 0.01 ) * afLuz.y : afQ == 5 ? vec3( 1.0, 0.32, 0.02 ) * afLuz.y * 0.6 : vec3( 1.0, 0.93, 0.82 ) * afLuz.x * ( afQ == 6 ? 0.8 : 1.0 );
  // tierra que levantan las ruedas: abajo, en todo lo que anda (un auto va limpio: apenas el zócalo)
  if ( ! caja && afQ < 10 && vId.y < 3.5 ) { float li = step( 1.5, vId.y ), n = texture2D( afMugre, li > 0.5 ? vec2( vOb.x + vOb.z, vOb.y ) * 0.4 : vOb.xz * 0.31 + vOb.y * 0.23 ).b, d = smoothstep( li > 0.5 ? 0.42 : 1.3, 0.1, vOb.y ) * ( li > 0.5 ? 0.02 + 0.16 * n * n : 0.08 + 0.2 * n * n ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.27, 0.225, 0.165 ), d ); afR = mix( afR, 0.95, d ); afM *= 1.0 - d; afB *= 1.0 - d; } }`;
const SOMBRA = `#include <aomap_fragment>
{ float o = vCo.a * vCo.a * 0.35 + vCo.a * 0.65; reflectedLight.indirectDiffuse *= o; reflectedLight.directDiffuse *= 0.55 + 0.45 * min( 1.0, vCo.a * 1.6 ); float s = computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), o, material.roughness ); reflectedLight.indirectSpecular *= s;
#ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= o;
#endif
}`;
// chapa microperforada (la puerta de un rack): agujeros redondos en panal, de 6 mm. Cuando un agujero es más chico que un punto de la pantalla queda el promedio, sin titilar
const PERFORADA = `
if ( vId.x > 14.5 ) { vec2 h = vOb.xy / vec2( 0.0075, 0.0065 ); float w = max( length( dFdx( h ) ), length( dFdy( h ) ) ); h.x += 0.5 * mod( floor( h.y ), 2.0 ); vec2 c = ( fract( h ) - 0.5 ) * vec2( 1.0, 0.866 ); float k = smoothstep( 0.40 - w * 0.6, 0.40 + w * 0.6, length( c ) ); diffuseColor.a = mix( k, 0.46, smoothstep( 0.3, 0.9, w ) ); }`;
function parche(m, clave, vidrio) { m.onBeforeCompile = s => { s.uniforms.afMugre = U.mugre; s.uniforms.afLetra = U.letra; s.uniforms.afLuz = U.luz;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT2);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG).replace('#include <color_fragment>', vidrio ? '#include <color_fragment>\ndiffuseColor = vec4( vCo.rgb, vFi.z );' + PERFORADA : COLOR);
    if (vidrio) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vId.x > 14.5 ? 0.5 : roughness;');
    if (!vidrio) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = afR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = afM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ( afNT != 0.0 ) normal = normalize( normal + normalize( vTa ) * afNT );').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += afE;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= afB;\n#endif').replace('#include <aomap_fragment>', SOMBRA); }; m.customProgramCacheKey = () => 'afuera-' + clave; m.name = 'afuera-' + clave; return VEH.reflejar(m); }
const MAT = {}; function mats() { if (MAT.cerca) return MAT; const o = { metalness: 1, roughness: 1, envMapIntensity: 1.1 };
  MAT.cerca = parche(new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: 0.06 }), 'cerca'); MAT.lejos = parche(new THREE.MeshStandardMaterial(o), 'lejos'); MAT.vidrio = parche(new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.03, envMapIntensity: 0.7, transparent: true, depthWrite: false }), 'vidrio', true);
  MAT.nada = new THREE.MeshBasicMaterial({ visible: false }); MAT.sombra = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  // las dos láminas son datos (no colores): óxido, tierra y grano · letras. Mientras bajan, nada de cada cosa
  const baja = (k, nom, px) => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = px; x.fillRect(0, 0, 1, 1); const t = new THREE.Texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; U[k].value = t; new THREE.ImageLoader().load(AQUI + nom + '.webp?v=' + LAMINAS, im => { t.dispose(); t.image = im; t.needsUpdate = true; avisar(); }, undefined, () => {}); };
  baja('mugre', 'mugre', '#000080'); baja('letra', 'rotulos', '#000'); return MAT; }
const OYEN = new Set(), avisar = () => { for (const f of OYEN) f(); };
// la hora: cuánto brillan las luces de los que andan y la cinta reflectiva
export function alaHora(h) { const [f, s] = VEH.brilloDe(h), os = oscuro(); U.luz.value.set(f, s, os ? 0.3 : 0, os ? 0.8 : 0.95); U.obra.value.set(os ? 1 : 0, { manana: 0.8, tarde: 0.75, azul: 0.14 }[h] || (os ? 0.03 : 1), 0, 0); }
export const laminas = () => (mats(), U);

// ---------- bajar y vestir la geometría ----------
const BAJA = new Map(), GEOS = new Map();
const bajar = id => { if (!BAJA.has(id)) BAJA.set(id, traer(id, AFUERA[id].h).catch(e => { BAJA.delete(id); throw e; })); return BAJA.get(id); };
const HEX = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// de un detalle del archivo a mallas: lo macizo en una y los vidrios en otra (de lejos van con lo macizo). sin: zonas que no van; en: [giro, x, y, z, cuánto se estira en x], dónde va colgado o apoyado
function vestir(L, id, d, { sin = [], en: [gi, x, y, z, ex = 1] = [0, 0, 0, 0] } = {}) { const { pos, nor, uv, ao, idx, zonas } = L, k = AFUERA[id].k, n = pos.length / 3, c = Math.round(Math.cos(gi)), s = Math.round(Math.sin(gi)), P = new Float32Array(n * 3), N = new Float32Array(n * 3), O = new Float32Array(n * 4), C = new Uint8Array(n * 4), F = new Uint8Array(n * 4), op = [], vi = [];
  for (let i = 0, o = 0; i < n * 3; i += 3, o += 4) { const a = O[o] = pos[i] * k * ex, b = O[o + 1] = pos[i + 1] * k, e = O[o + 2] = pos[i + 2] * k; O[o + 3] = (s ? 1 : 0) + (Math.abs(nor[i]) > 0.7 ? 2 : 0); P[i] = a * c + e * s + x; P[i + 1] = b + y; P[i + 2] = e * c - a * s + z; N[i] = nor[i] * c + nor[i + 2] * s; N[i + 1] = nor[i + 1]; N[i + 2] = nor[i + 2] * c - nor[i] * s; }
  for (const [zn, a, l] of zonas) { if (sin.includes(zn)) continue; const A = ACAB[zn], [r, g, b] = HEX(A[0]), v = A.length > 5, q = CLASE[zn] ?? QUE[A[4]], ve = v && d === 0, to = ve ? vi : op;
    for (let i = a; i < a + l; i++) { const j = idx[i], e = j * 4; C[e] = r; C[e + 1] = g; C[e + 2] = b; C[e + 3] = ao[j] * 255; F[e] = A[1] * 255; F[e + 1] = A[2] * 255; F[e + 2] = (ve ? A[5] : A[3]) * 255; F[e + 3] = q; to.push(j); } }
  return { P, N, T: uv, C, F, O, op, vi }; }
// varias partes en una sola malla (el tractor, su semirremolque y, de lejos, la carga)
function malla(partes, cual) { const n = partes.reduce((a, p) => a + p.P.length / 3, 0), A = { position: [new Float32Array(n * 3), 'P', 3], normal: [new Float32Array(n * 3), 'N', 3], uv: [new Float32Array(n * 2), 'T', 2], aCol: [new Uint8Array(n * 4), 'C', 4], aFin: [new Uint8Array(n * 4), 'F', 4], aLo: [new Float32Array(n * 4), 'O', 4] }, I = []; let o = 0;
  for (const p of partes) { for (const k in A) A[k][0].set(p[A[k][1]], o * A[k][2]); for (const i of p[cual]) I.push(i + o); o += p.P.length / 3; } if (!I.length) return null;
  // solo los vértices que se usan
  const m = new Int32Array(n).fill(-1); let c = 0; for (const i of I) if (m[i] < 0) m[i] = c++; const g = new THREE.BufferGeometry(); for (const k in A) { const [a, , s] = A[k], b = new a.constructor(c * s); for (let i = 0; i < n; i++) if (m[i] >= 0) for (let j = 0; j < s; j++) b[m[i] * s + j] = a[i * s + j]; g.setAttribute(k, new THREE.BufferAttribute(b, s, a instanceof Uint8Array)); }
  g.setIndex(new THREE.BufferAttribute(c > 65535 ? Uint32Array.from(I, i => m[i]) : Uint16Array.from(I, i => m[i]), 1)); g.parameters = { width: 1 };   /* compartida: no se borra al rehacer una pieza */ g.computeBoundingBox(); g.computeBoundingSphere(); return g; }

// ---------- los modelos: qué se dibuja en cada nivel ----------
// cada nivel es una lista de dibujos { id, geo, mat }; el último tiene uno solo. so: con qué geometría hace sombra; px: con cuál se toca
const APOYOS = new Map(), APOYO = L => { const k = 'apoyo' + L.join('|'); if (!APOYOS.has(k)) { const G = L.map(q => VEH.geoSombra(...q)), g = new THREE.BufferGeometry(), I = []; for (const [a, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const v = new Float32Array(G.length * 4 * s); G.forEach((q, i) => v.set(q.attributes[a].array, i * 4 * s)); g.setAttribute(a, new THREE.BufferAttribute(v, s)); } G.forEach((q, i) => { for (const j of q.index.array) I.push(j + i * 4); }); g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox(); APOYOS.set(k, { id: k, geo: g, mat: VEH.matSombra(), orden: 1 }); } return APOYOS.get(k); };   // la mancha de abajo: una por parte, en un solo dibujo
function nivel(clave, d, arma) { const k = clave + '|' + d; if (GEOS.has(k)) return GEOS.get(k); const P = arma(d), op = malla(P, 'op'), vi = malla(P, 'vi'), l = [{ id: k, geo: op, mat: d < 2 ? 'cerca' : 'lejos' }]; if (vi) l.push({ id: k + 'v', geo: vi, mat: 'vidrio', orden: 3 }); GEOS.set(k, l); return l; }
const MODELOS = new Map();
export function modelo(clave) { if (!MODELOS.has(clave)) MODELOS.set(clave, armarModelo(clave).catch(e => { MODELOS.delete(clave); throw e; })); return MODELOS.get(clave); }
// un modelo que se arma en el momento (postes.js) en vez de bajarse. geos(): una geometría por detalle; mat(): su material; el resto, como en BASES
// comun: por detalle, el nombre con que varios modelos lo comparten (un solo dibujo para todos) · datos: cada copia lleva cuatro números en aTa (opción d) · simple: la forma con que se toca y se choca · sombra: [nombre, forma] con que hace sombra; los del mismo nombre, en un solo dibujo
export function propio(clave, geos, mat, { cerca, media, choca, apoyo, desde = 60, comun, datos, simple, sombra } = {}) { if (!MODELOS.has(clave)) MODELOS.set(clave, Promise.resolve().then(() => { mats(); const G = geos(), m = mat(), ap = apoyo ? [APOYO(apoyo)] : []; for (const g of G) { g.parameters = { width: 1 }; g.computeBoundingBox(); g.computeBoundingSphere(); } for (const g of [simple, sombra && sombra[1]]) if (g) { g.parameters = { width: 1 }; g.computeBoundingBox(); g.computeBoundingSphere(); } return { N: G.map((geo, d) => [{ id: (comun && comun[d] || clave) + '|' + d, geo, mat: m, recibe: true, datos }, ...(d < 2 ? ap : [])]), so: sombra ? sombra[1] : G[2], som: sombra && sombra[0], px: simple || G[2], cerca, media, desde, choca }; })); return clave; }
// clave: base+carga. De qué partes sale cada base, qué zonas no lleva (las patas del semirremolque van arriba si está enganchado), dónde va la carga, su sombra de apoyo y contra qué se para el que camina
const BASES = { camion: { de: ['tractor', 'semi'], sin: ['pataB'], carga: [Math.PI, 0, 1.38, 0], apoyo: [[12.3, 2.5, 0], [5.6, 2.5, 6.4]], choca: [[-6.2, -1.25, 9.35, 1.25, 0, 4]] },
  semi: { de: ['semi'], sin: ['pataA'], carga: [Math.PI, 0, 1.38, 0], apoyo: [[12.3, 2.5, 0]] }, arrastre: { de: ['semi'], sin: ['pataB'], carga: [Math.PI, 0, 1.38, 0], apoyo: [[12.3, 2.5, 0]] }, tractor: { apoyo: [[5.6, 2.5, 6.4]] },
  reach: { carga: [Math.PI / 2, 7.12, 2.65, 0], apoyo: [[9.3, 3.6, -2.3]], choca: [[-6.95, -1.5, 2.35, 1.5, 0, 4], [0.4, -2.25, 2.2, 2.25, 0, 1.9]] }, apiladora: { carga: [Math.PI / 2, 4.36, 9.86, 0], apoyo: [[5.5, 3.3, -0.6]], choca: [[-3.25, -1.6, 2.3, 1.6, 0, 4]] }, autoelevador: { apoyo: [[2.5, 1.15, -0.2]], choca: [[-1.4, -0.6, 2.3, 0.6, 0, 2.2]] },
  hatch: { auto: true, cerca: 0.5, apoyo: [[3.9, 1.7, 0]] }, sedan: { auto: true, cerca: 0.5, apoyo: [[4.4, 1.75, 0]] }, suv: { auto: true, cerca: 0.5, apoyo: [[4.5, 1.85, 0]] }, pickup: { auto: true, cerca: 0.5, apoyo: [[4.9, 1.8, 0]] }, reparto: { auto: true, cerca: 0.5, apoyo: [[4.3, 1.85, 0]] } };
// un equipo (cámara, antena, sensor, switch; e: 1 en afuera-datos.js, lo pone el taller): es chico, así que cambia de detalle por lo que ocupa en la pantalla, va siempre limpio y de lejos no hace sombra. Hasta los metros en que llega a su tamaño entero (campo.js) se lo ve como es, con su luz; más lejos, con el aro o la raya de su estado
const EQUIPO = { equipo: true, cerca: 0.07, media: 0.036, desde: LEJOS }, deBase = k => { const q = k.split('+')[0]; return BASES[q] || ((AFUERA[q] || {}).e ? EQUIPO : {}); };
// un equipo hecho de varias partes del taller, cada una en su lugar (un switch: la caja y una boca por toma). de: qué partes; en: dónde va cada una, como en vestir
export const compuesto = (clave, de, en) => { if (!BASES[clave]) BASES[clave] = { ...EQUIPO, de, en }; return clave; };
async function armarModelo(clave) { mats(); const [q, carga] = clave.split('+'), B = deBase(q), de = B.de || [q], L = await Promise.all(de.map(bajar)), C = carga && await bajar(carga), ap = B.apoyo ? [APOYO(B.apoyo)] : [], cuelga = d => vestir(C[d], carga, d, { en: B.carga }), arma = d => [...L.map((l, i) => vestir(l[d], de[i], d, { sin: B.sin, en: B.en && B.en[i] })), ...(C && d === 2 ? [cuelga(2)] : [])];
  const N = [0, 1, 2].map(d => [...nivel(d < 2 ? q : clave, d, arma)]); for (const d of [0, 1]) { if (C) N[d].push(...nivel(q + '^' + carga, d, d => [cuelga(d)])); N[d].push(...ap); } const px = N[2][0].geo, so = B.equipo ? N[1][0].geo : px;   /* un equipo solo hace sombra de cerca: va con su forma y no con la de lejos */ if ((AFUERA[q] || {}).s) N[1] = N[2] = [];   /* s: 1, lo que solo se ve de cerca (el lente adentro de una burbuja) */ return { N, so, px, cerca: B.cerca || 0.72, media: B.media || 0.11, desde: B.desde ?? 60, chico: !!B.equipo, choca: B.choca }; }

// ---------- tandas ----------
export const PERNO = 4.9;   // dónde engancha el tractor (metros desde el medio del semirremolque)
const COL = new THREE.Color(), tinte = h => { COL.set(h || '#ffffff'); return [COL.r, COL.g, COL.b]; }, carga = (h, k = 0.8) => { const c = tinte(h), t = Math.min(1, Math.max(0, (c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07 - 0.02) * 10)); return c.map(v => 0.6 * v * (1 - t) + k * v ** 1.45 * t); }, tono = (clave, a) => deBase(clave).auto ? carga(a, 0.94) : tinte(a), suerte = (clave, z) => z + (deBase(clave).auto ? 2 : deBase(clave).equipo ? 4 : 0);   // la pintura de un contenedor (y la de un auto) es más honda que el color elegido: con años de sol, un rojo es óxido y no rosado. A un auto se le suma 2 al número al azar: va limpio
export function crearAfuera(scene, dirty) { const E = new Set(), FI = new Set(), T = new Map(), SO = new Map(), raiz = new THREE.Group(), v = new THREE.Vector3(), ojo = new THREE.Vector3(), FR = new THREE.Frustum(), PM = new THREE.Matrix4(), BS = new THREE.Sphere(); raiz.name = 'afuera'; raiz.matrixAutoUpdate = false; scene.add(raiz); OYEN.add(dirty);
  const seVe = o => { for (; o; o = o.parent) { if (!o.visible || o.userData.escondida) return false; if (o === scene) return true; } return false; };
  function tanda(t, p, n, sombra) { if (t.im && t.cap >= n) return t.im; const cap = Math.max(4, Math.ceil(n * 1.5)), g = new THREE.BufferGeometry(); for (const k in p.geo.attributes) g.setAttribute(k, p.geo.attributes[k]); g.setIndex(p.geo.index); g.boundingSphere = p.geo.boundingSphere; g.boundingBox = p.geo.boundingBox; const mio = typeof p.mat === 'string';
    if ((mio || p.datos) && !sombra) for (const k of ['aTa', 'aTb']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); if (t.im) { raiz.remove(t.im); t.im.dispose(); }
    const im = new THREE.InstancedMesh(g, sombra ? MAT.sombra : mio ? MAT[p.mat] : p.mat, cap); im.castShadow = !!sombra; im.receiveShadow = (mio || !!p.recibe) && !sombra; im.renderOrder = p.orden || 0; im.raycast = () => {}; im.matrixAutoUpdate = false; im.userData = { noChoca: true, noPica: true, tanda: true };
    if (sombra) { let c = 0; im.onBeforeRender = () => { c = im.count; im.count = 0; }; im.onAfterRender = () => { im.count = c; }; }   // solo hace sombra: en el dibujo no gasta nada
    raiz.add(im); t.im = im; t.cap = cap; t.firma = NaN; return im; }
  const cuantas = e => e.lote || (e.idx ? e.idx.length : 1), huella = (f, e) => { if (e.lote) return (f * 31 + e.n * 17.3 + e.v) % 1e9; if (e.idx) return (f * 31 + e.de.n * 17.3 + e.de.v + e.h) % 1e9; const m = e.w.elements; return (f * 31 + m[12] * 7.13 + m[13] * 3.7 + m[14] * 11.9 + m[0] * 5.1 + m[2] * 2.3 + m[5] + e.n) % 1e9; };
  // qué detalle le toca a una copia a di metros; d: el que tenía, así no va y viene. A menos de 60 m, nunca el de lejos
  let alto = 1, per = true; const nivelA = (M, R, di, d) => { const pp = R * 2 * alto / di; return pp > M.cerca * (d === 0 ? 0.9 : 1.1) ? 0 : pp > M.media * (d === 2 ? 1.1 : 0.9) || (per && di < M.desde * (d === 2 ? 1.1 : 1)) ? 1 : 2; };
  // un lote en su lugar: solo se vuelve a calcular si se movió la pieza
  function ubicar(e) { if (e.v && e.w.equals(e.o.matrixWorld)) return; e.w.copy(e.o.matrixWorld); e.v++; for (let i = 0; i < e.lote; i++) M4.fromArray(e.L, i * 16).premultiply(e.w).toArray(e.W, i * 16); e.cw.copy(e.c).applyMatrix4(e.w); }
  const M4 = new THREE.Matrix4();
  // antes de dibujar: qué se ve y con qué detalle; cada tanda se reescribe solo si algo cambió
  function acomodar(cam) { if (!E.size && !T.size && !FI.size) return; ojo.setFromMatrixPosition(cam.matrixWorld);
    for (const k of FI) { let o = k; while (o.parent) o = o.parent; if (o !== scene) { FI.delete(k); continue; } if (!k.geometry.boundingSphere) k.geometry.computeBoundingSphere(); BS.copy(k.geometry.boundingSphere).applyMatrix4(k.matrixWorld); const si = ojo.distanceTo(BS.center) - BS.radius < k.userData.fino; if (si !== (k.layers.mask !== 0)) k.layers.mask = si ? 1 : 0; }   // lo fino de una construcción: solo de cerca
    FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); alto = (cam.isPerspectiveCamera ? 1 / Math.tan(cam.fov * Math.PI / 360) : 1) * 0.5; per = !!cam.isPerspectiveCamera; const L = new Map(), LS = new Map(), pon = (M, k, p, e) => { const q = M.get(k); if (q) q.l.push(e); else M.set(k, { p, l: [e] }); };
    for (const e of E) { if (!e.g.parent) { E.delete(e); continue; } if (!seVe(e.o)) continue; const som = (e.M.som || e.k) + (e.anda ? '·' : ''), so = { geo: e.M.so, mat: 'sombra' };
      if (e.lote) { ubicar(e); pon(LS, som, so, e); BS.set(e.cw, e.r); if (!FR.intersectsSphere(BS)) continue; const R = e.M.px.boundingSphere.radius, D = e.cw.distanceTo(ojo) - R * 0.6, a = nivelA(e.M, R, Math.max(0.5, D - e.r), e.d), b = nivelA(e.M, R, Math.max(0.5, D + e.r), e.d);
        if (a === b) { e.d = a; e.N.fill(a); for (const p of e.M.N[a]) pon(L, p.id, p, e); continue; }   // la celda entera, de una
        const I = [[], [], []], H = [7, 7, 7]; for (let i = 0, j = 12; i < e.lote; i++, j += 16) { const k = nivelA(e.M, R, Math.max(0.5, Math.hypot(e.W[j] - ojo.x, e.W[j + 1] - ojo.y, e.W[j + 2] - ojo.z) - R * 0.6), e.N[i]); e.N[i] = k; I[k].push(i); H[k] = (H[k] * 31 + i + 1) % 1e9; } e.d = 1; I.forEach((idx, k) => { if (idx.length) for (const p of e.M.N[k]) pon(L, p.id, p, { de: e, idx, h: H[k] }); }); continue; }
      e.w.copy(e.o.matrixWorld); if (e.m) e.w.multiply(e.m); BS.copy(e.M.px.boundingSphere).applyMatrix4(e.w); if (!(e.M.chico && e.d === 2)) pon(LS, som, so, e); if (!FR.intersectsSphere(BS)) continue; if (e.U) BS.copy(e.U).applyMatrix4(e.o.matrixWorld); const k = e.d = nivelA(e.M, BS.radius, Math.max(0.5, BS.center.distanceTo(ojo) - BS.radius * 0.6), e.d); for (const p of e.M.N[k]) pon(L, p.id, p, e); }
    for (const [Q, M, s] of [[T, L, 0], [SO, LS, 1]]) { for (const [k, t] of Q) if (!M.has(k) && t.im) { t.im.visible = false; t.firma = NaN; }
      for (const [k, { p, l }] of M) { let t = Q.get(k); if (!t) Q.set(k, t = {}); let n = 0; for (const e of l) n += cuantas(e); const im = tanda(t, p, n, s); im.visible = true; let f = n; for (const e of l) f = huella(f, e); if (f === t.firma) continue; t.firma = f; const a = im.geometry.attributes, A = a.aTa, B = a.aTb;
        let i = 0; const W = im.instanceMatrix.array; for (const e of l) { if (e.lote) { W.set(e.W, i * 16); if (A) { A.array.set(e.A, i * 4); B.array.set(e.B, i * 4); } i += e.lote; } else if (e.idx) for (const j of e.idx) { const d = e.de; for (let q = 0; q < 16; q++) W[i * 16 + q] = d.W[j * 16 + q]; if (A) for (let q = 0; q < 4; q++) { A.array[i * 4 + q] = d.A[j * 4 + q]; B.array[i * 4 + q] = d.B[j * 4 + q]; } i++; } else { e.w.toArray(W, i * 16); if (A) { A.array.set(e.a, i * 4); B.array.set(e.b, i * 4); } i++; } } im.count = n; im.instanceMatrix.needsUpdate = true; if (A) A.needsUpdate = B.needsUpdate = true; im.computeBoundingSphere(); } } }
  let nE = 0; const antes = scene.onBeforeRender; scene.onBeforeRender = (r, s, c, rt) => { antes.call(scene, r, s, c, rt); if (c.isPerspectiveCamera || c.isOrthographicCamera) acomodar(c); };   // cada cámara (una vista chica, un reflejo) ve lo suyo
  return { raiz, acomodar, alaHora, cuenta: () => ({ piezas: E.size, tandas: [...T.values()].filter(t => t.im && t.im.visible).length }),
    // g: el grupo de la pieza (si se saca, se saca de acá); o: quién dice dónde está y si se ve; anda: se mueve (hace su sombra aparte de lo quieto); U: con qué bulto elige el detalle, si no es el suyo
    sumar(g, o, clave, { m = null, a, b, d, luces = 0, azar = Math.random(), anda = false, U } = {}) { return modelo(clave).then(M => { const e = { g, o, m, M, U, k: clave, n: ++nE, d: 1, w: new THREE.Matrix4(), a: d || [...tono(clave, a), luces ? 1 : 0], b: [...carga(b), suerte(clave, azar)], anda }; E.add(e); dirty(); return e; }); },
    // muchas copias quietas de un modelo (una playa de autos, una fila de contenedores). Q: [{ m, a, b, luces, azar }]. Van por celdas de lado metros: la que queda toda a una misma distancia entra de una, sin mirar copia por copia
    sumarLote(g, o, clave, Q, lado = 24) { return modelo(clave).then(M => { const C = new Map(); for (const q of Q) { const e = q.m.elements, k = Math.floor(e[12] / lado) + '|' + Math.floor(e[14] / lado); (C.get(k) || C.set(k, []).get(k)).push(q); }
      for (const l of C.values()) { const n = l.length, e = { g, o, M, k: clave, n: ++nE, lote: n, v: 0, d: 1, w: new THREE.Matrix4(), L: new Float32Array(n * 16), W: new Float32Array(n * 16), A: new Float32Array(n * 4), B: new Float32Array(n * 4), N: new Uint8Array(n).fill(1), c: new THREE.Vector3(), cw: new THREE.Vector3(), r: 0 }, bx = new THREE.Box3();
        l.forEach((q, i) => { q.m.toArray(e.L, i * 16); e.A.set(q.d || [...tono(clave, q.a), q.luces ? 1 : 0], i * 4); e.B.set([...carga(q.b), suerte(clave, q.azar ?? Math.random())], i * 4); bx.expandByPoint(v.set(e.L[i * 16 + 12], e.L[i * 16 + 13], e.L[i * 16 + 14])); }); bx.getCenter(e.c); e.r = bx.min.distanceTo(bx.max) / 2 + M.px.boundingSphere.radius + M.px.boundingSphere.center.length(); E.add(e); } dirty(); }); },
    // lo fino de una construcción (naves.js): se dibuja solo a menos de userData.fino metros
    finos(g) { g.traverse(k => { if (k.userData.fino) FI.add(k); }); return g; },
    // cambia el color de estado de lo ya puesto en un grupo, sin rearmar nada
    pintar(g, a, luces) { for (const e of E) if (e.g === g && !e.lote) { e.a = [...tono(e.k, a), luces ? 1 : 0]; e.n += 0.37; } dirty(); },
    quitar(e) { E.delete(e); dirty(); } }; }
// un modelo suelto, sin maqueta (el inventario, una muestra)
export const dibujar = (clave, op, d = 0) => modelo(clave).then(M => copia(M, clave, op, d));
function copia(M, clave, { a, b, luces, d: dt, azar = 0.31 } = {}, d = 0) { const g = new THREE.Group(); for (const p of M.N[d]) { const q = new THREE.BufferGeometry(), mio = typeof p.mat === 'string'; for (const k in p.geo.attributes) q.setAttribute(k, p.geo.attributes[k]); q.setIndex(p.geo.index); if (mio || p.datos) { q.setAttribute('aTa', new THREE.InstancedBufferAttribute(new Float32Array(dt || [...tono(clave, a), luces ? 1 : 0]), 4)); q.setAttribute('aTb', new THREE.InstancedBufferAttribute(new Float32Array([...carga(b), suerte(clave, azar)]), 4)); }
    const im = new THREE.InstancedMesh(q, mio ? MAT[p.mat] : p.mat, 1); im.setMatrixAt(0, new THREE.Matrix4()); im.castShadow = (mio || !!p.recibe) && p.mat !== 'vidrio'; im.receiveShadow = mio || !!p.recibe; im.renderOrder = p.orden || 0; g.add(im); } return g; }
// lo mismo para una pieza ya puesta (un retrato en otra escena, donde no llegan las tandas): agrega sus copias (las que se ven, y no más de trescientas) y las devuelve, para sacarlas después
export function suelto(g) { const L = [], ve = o => { for (; o !== g; o = o.parent) if (!o.visible) return false; return true; }; g.traverse(k => { const q = k.userData.af; if (q && k.parent && ve(k)) for (const [, op, m] of q.l.slice(0, 300)) { const c = copia(q.M, q.clave, op); if (m) c.applyMatrix4(m); L.push([k.parent, c]); } }); return L.map(([p, c]) => (p.add(c), c)); }
// la pieza en la maqueta: adentro del grupo queda una forma simple que no se dibuja (sirve para tocarla, medirla y chocar). L: qué lleva, [clave, opciones, matriz]; bulto: la caja que se ve mientras baja
const BRUMA = new THREE.MeshBasicMaterial({ color: '#c9ced2', transparent: true, opacity: 0.3, depthWrite: false }); BRUMA.userData.solo = true;
export function armar(g, L, [l, h, w, x = 0] = [12.3, 2.6, 2.5], ctx) { mats(); g.userData.sinAplanar = true; if (!L.length) return g; g.userData.viene = (g.userData.viene || 0) + 1;   /* para el que le saca una foto: todavía no llegó */ const cj = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), BRUMA); cj.scale.set(l, h, w); cj.position.set(x, h / 2, 0); g.add(cj); const con = ctx && ctx.afuera, C = new Map(); for (const q of L) (C.get(q[0]) || C.set(q[0], []).get(q[0])).push(q);
  Promise.all([...C].map(async ([clave, l]) => { const M = await modelo(clave), px = new THREE.InstancedMesh(M.px, MAT.nada, l.length); l.forEach(([, , m], i) => px.setMatrixAt(i, m || new THREE.Matrix4())); px.computeBoundingSphere(); px.computeBoundingBox(); px.userData.simple = px.userData.choca = true; px.userData.af = { clave, M, l }; if (M.choca) px.userData.noChoca = true; return [clave, l, px, M]; })).then(async R => { let U = null; if (L.length > 1 && R[0][3].chico) { U = R[0][3].px.boundingSphere.clone(); if (L[0][2]) U.applyMatrix4(L[0][2]); }   // un equipo de varias partes (la cámara y su soporte) cambia de detalle todo junto, por el tamaño de la primera
    for (const [clave, l, px, M] of R) { px.userData.dueño = cj.userData.dueño; if (M.choca) g.userData.cajasL = M.choca; g.add(px); if (con && l.length > 6) con.sumarLote(g, px, clave, l.map(([, op, m]) => ({ ...op, m: m || new THREE.Matrix4() }))); else for (const [, op, m] of l) if (con) con.sumar(g, px, clave, { ...op, m, U }); else { const q = await dibujar(clave, op); if (m) q.applyMatrix4(m); g.add(q); } } g.remove(cj); }).catch(() => {}).then(() => { g.userData.viene--; ctx && ctx.dirty && ctx.dirty(); }); return g; }
