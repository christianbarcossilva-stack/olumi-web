// Motor común (beta) · materiales de obra (22/12, Christian: «llegar al realismo de las obras… construcción fácil tipo Sims»).
// Ladrillo, bloque, revoque, hormigón, pisos, chapas, tejas y vidrios, dibujados en el momento: ni fotos ni archivos de terceros.
// Cada uno trae color, relieve y brillo propios, con sus medidas reales (en metros).
//
// Cómo se usan: materialDe('ladrillo', '#a8553a', opciones) o MATERIALES.find(…).material(color). El dibujo NO usa las UV de la malla: sale en la
// placa de video de la posición en el mundo y de hacia dónde mira la cara. Por eso el mismo material sirve en una pared, un piso o un faldón, siempre a escala.
// Para que no se note la repetición, cada pieza (ladrillo, placa, tabla) elige al azar una de las dibujadas y un tono apenas distinto; lo que no tiene
// piezas (revoque, asfalto) mezcla dos lugares de su dibujo, con manchas grandes del mundo encima.
// Los id quedan guardados en las maquetas: no se cambian.
import * as THREE from 'three';
import { vidrioReal, pisoReal } from './reflejo.js?v=1';
import { LISTA, dibujando, dibujar, lim } from './obra-dibujo.js?v=2';

// vidrios: no llevan dibujo, solo su transparencia y su reflejo
const VIDRIOS = [
  { id: 'vidrio', nombre: 'Vidrio transparente', color: '#a9c0c8', op: 0.26, rug: 0.04, metal: 0.35 }, { id: 'vidrioHumo', nombre: 'Vidrio gris (humo)', color: '#39434a', op: 0.62, rug: 0.06, metal: 0.25, refl: 0.18 },
  { id: 'vidrioEspejado', nombre: 'Vidrio espejado', color: '#7f9fb0', op: 0.9, rug: 0.06, metal: 0.85, refl: 0.6 }, { id: 'vidrioEsmerilado', nombre: 'Vidrio esmerilado', color: '#eef5f6', op: 0.78, rug: 0.75, metal: 0 }];

// ---------- el dibujo en la placa ----------
const TX = new Map(), MT = new Map(), HEX = /^#[0-9a-f]{6}$/i;
// Las texturas nacen lisas (un punto, del color del material). Las pintan dos Worker (obra-obrero.js) y, si no se puede, se pintan acá de a 10 ms por cuadro; al terminar avisan con el evento «obra» para volver a dibujar.
const FINO = !matchMedia('(pointer:coarse)').matches, COLA = [], OB = []; let andando = false;
function llega(T, N, { col, dat }) { [[T[0], col], [T[1], dat]].forEach(([t, data]) => { t.dispose(); t.image = { data, width: N, height: N }; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }); window.dispatchEvent(new Event('obra')); }
function aca() { const t0 = performance.now(); while (COLA.length && performance.now() - t0 < 10) { const J = COLA[0], r = (J.g ||= dibujando(J.D, J.N)).next(); if (!r.done) continue; COLA.shift(); llega(J.T, J.N, r.value); } if (COLA.length) setTimeout(aca, 8); else andando = false; }
function reparte() { if (!OB.length) for (let i = 0; i < 2; i++) { const o = { J: null, w: null }; OB.push(o); try { const w = o.w = new Worker(new URL('./obra-obrero.js?v=2', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { const J = o.J; o.J = null; llega(J.T, J.N, data); reparte(); }; w.onerror = e => { e.preventDefault(); o.w = null; if (o.J) COLA.unshift(o.J); o.J = null; reparte(); }; } catch (e) { o.w = null; } }
  for (const o of OB) if (o.w && !o.J && COLA.length) { const J = o.J = COLA.shift(); o.w.postMessage({ id: J.D.id, N: J.N }); } if (COLA.length && !OB.some(o => o.w) && !andando) { andando = true; setTimeout(aca, 0); } }
function texturas(D) { let T = TX.get(D.id); if (T) return T; const N = FINO ? 1024 : 512, mk = (a, srgb) => { const t = new THREE.DataTexture(new Uint8Array(a), 1, 1, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.anisotropy = FINO ? 8 : 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  T = [mk([184, 184, 184, 255], true), mk([128, 128, (D.rug ?? 0.9) * 255, 255], false)]; TX.set(D.id, T); COLA.push({ D, T, N }); reparte(); return T; }
// uObO: cuánto se corrió la pieza que se está llevando (mientras se arrastra, el dibujo va con ella; al soltarla vuelve a calzar con lo de al lado)
const VS_CAB = '#include <common>\nvarying vec3 vObP; varying vec3 vObN; varying vec2 vObE; uniform vec3 uObO;', QUIETO = { value: new THREE.Vector3() };
const VS_POS = `#include <project_vertex>
{ vec4 ob = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
ob = instanceMatrix * ob;
#endif
vObP = ( modelMatrix * ob ).xyz - uObO; vObN = ( vec4( transformedNormal, 0.0 ) * viewMatrix ).xyz; vec2 ej = modelMatrix[0].xz; vObE = dot( ej, ej ) > 1e-6 ? normalize( ej ) : vec2( 1.0, 0.0 ); }`;
const FS_CAB = `#include <common>
varying vec3 vObP; varying vec3 vObN; varying vec2 vObE; uniform sampler2D tObC; uniform sampler2D tObD; uniform vec3 uObC; uniform vec3 uObJ; uniform vec3 uObT; uniform vec4 uObM; uniform vec4 uObV; uniform vec3 uObG; uniform vec4 uObF;
vec4 obD; vec3 obT; vec3 obB;
float obh( vec2 p ){ vec3 k = fract( vec3( p.xyx ) * 0.1031 ); k += dot( k, k.yzx + 33.33 ); return fract( ( k.x + k.y ) * k.z ); }
float obn( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( obh( i ), obh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( obh( i + vec2( 0.0, 1.0 ) ), obh( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }`;
// uObM: metros del dibujo y piezas que trae · uObV: trabado, variación por pieza, manchas grandes, salpicado al pie · uObG: giro y juntas cada tantos metros
const FS_COL = `#include <map_fragment>
{ vec3 N = normalize( vObN );
  if ( abs( N.y ) > 0.996 ) { obT = vec3( vObE.x, 0.0, vObE.y ); obB = vec3( -vObE.y, 0.0, vObE.x ); } else { obT = normalize( vec3( N.z, 0.0, -N.x ) ); obB = cross( N, obT ); }
  bool llano = abs( N.y ) > 0.7; vec3 t0 = obT; obT = t0 * uObG.x + obB * uObG.y; obB = obB * uObG.x - t0 * uObG.y;
  vec2 q = vec2( dot( vObP, obT ), dot( vObP, obB ) ), dx = dFdx( q ) / uObM.xy, dy = dFdy( q ) / uObM.xy; vec4 c; float vr = 0.0, v2 = 0.0;
#ifdef OBRA_PASO
  { float e = 1.0 + 8.0 * smoothstep( 0.13, 0.4, fwidth( q.x ) / OBRA_PASO ); dx *= e; dy *= e; }   // de lejos entran varias ondas de la chapa en un punto de la pantalla: se lee ya promediado, así no vibra
#endif
#ifdef OBRA_PIEZAS
  vec2 pz = uObM.xy / uObM.zw; float fi = floor( q.y / pz.y ); q.x += pz.x * ( uObV.x < 0.0 ? obh( vec2( fi, 7.0 ) ) : uObV.x * mod( fi, uObV.x > 0.3 && uObV.x < 0.4 ? 3.0 : 2.0 ) );
  vec2 ce = floor( q / pz ), f = q / pz - ce, st = ( floor( vec2( obh( ce + 3.1 ), obh( ce + 17.7 ) ) * uObM.zw * 0.999 ) + f ) / uObM.zw;
  c = textureGrad( tObC, st, dx, dy ); obD = textureGrad( tObD, st, dx, dy ); vr = obh( ce + 41.0 ) * 2.0 - 1.0; v2 = obh( ce + 71.0 );
#else
  vec2 st = q / uObM.xy, s2 = st + vec2( 0.37, 0.61 ); float k = smoothstep( 0.38, 0.62, obn( q / uObM.xy * 1.7 + 5.0 ) );
  c = mix( textureGrad( tObC, st, dx, dy ), textureGrad( tObC, s2, dx, dy ), k ); obD = mix( textureGrad( tObD, st, dx, dy ), textureGrad( tObD, s2, dx, dy ), k );
#endif
  vec3 pieza = uObC * mix( vec3( 1.0 ), uObT, v2 * v2 * 0.9 ) * ( 1.0 + vr * uObV.y ), col = c.rgb * 2.02 * mix( uObJ, pieza, obD.a );
  float mg = obn( q / 7.3 ) * 0.5 + obn( q / 2.1 + 9.0 ) * 0.3 + obn( q / 0.7 + 4.0 ) * 0.2; col *= 1.0 + ( mg - 0.5 ) * 2.0 * uObV.z;
  if ( ! llano && uObV.w > 0.0 ) col *= 1.0 - uObV.w * ( 1.0 - smoothstep( 0.0, 0.32 + 0.3 * mg, vObP.y ) );
  if ( uObG.z > 0.0 ) { vec2 g = abs( fract( q / uObG.z + 0.5 ) - 0.5 ) * uObG.z, an = max( fwidth( q ), vec2( 0.0025 ) ), l = ( 1.0 - smoothstep( vec2( 0.0 ), an, g - 0.0025 ) ) * min( vec2( 1.0 ), 0.006 / an ); col *= 1.0 - 0.6 * max( l.x, l.y ); }
  if ( uObF.z > 0.0 ) { vec2 w = q * uObF.xy; float l = 1.0 - smoothstep( 0.25, 0.9, fwidth( w.y ) ), b = obn( w ) * 0.6 + obn( w * vec2( 2.3, 2.1 ) + 31.0 ) * 0.4 - 0.5; col *= 1.0 + b * uObF.z * l; obD.b *= 1.0 + b * uObF.w * l; }   // fibra: metros a lo largo y a lo ancho, color y brillo
  diffuseColor.rgb = col; }`;
const FS_NOR = `#include <normal_fragment_maps>
{ vec3 nO = obD.xyz * 2.0 - 1.0; float z = sqrt( max( 0.05, 1.0 - dot( nO.xy, nO.xy ) ) ); vec3 tv = ( viewMatrix * vec4( obT, 0.0 ) ).xyz, bv = ( viewMatrix * vec4( obB, 0.0 ) ).xyz; normal = normalize( normal * z + tv * nO.x + bv * nO.y ); }`;
function materialObra(D, color, o) { const c = HEX.test(color || '') ? color : D.color, cj = HEX.test(o.junta || '') ? o.junta : D.juntaC || c, gi = ((+o.giro || 0) % 360) * Math.PI / 180, k = [D.id, c, cj, gi.toFixed(4), !!o.piso, !!o.doble].join('|'); if (!o.lleva && MT.has(k)) return MT.get(k);
  const [tc, td] = texturas(D), P = D.piezas || [1, 1], u = { uObO: o.lleva || QUIETO, tObC: { value: tc }, tObD: { value: td }, uObC: { value: new THREE.Color(c) }, uObJ: { value: new THREE.Color(cj) }, uObT: { value: new THREE.Vector3(...(D.tono2 || [1, 1, 1])) }, uObM: { value: new THREE.Vector4(D.metros[0], D.metros[1], P[0], P[1]) }, uObV: { value: new THREE.Vector4(D.trabado || 0, D.vario || 0, D.macro ?? 0.05, D.pie || 0) }, uObG: { value: new THREE.Vector3(Math.cos(gi), Math.sin(gi), D.corte || 0) }, uObF: { value: new THREE.Vector4(...(D.fibra || [0, 0, 0, 0])) } };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: D.metal || 0, envMapIntensity: D.metal ? 0.9 : 0.6, side: o.doble ? THREE.DoubleSide : THREE.FrontSide, ...(o.piso ? { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -2 } : {}) }); m.name = 'obra:' + D.id; m.userData.obra = D.id; m.userData.alb = new THREE.Color(c).multiplyScalar(0.95).toArray();   // alb: el color medio, para el rebote de la luz
  if (D.piezas) m.defines = { ...m.defines, OBRA_PIEZAS: 1 }; if (D.paso) m.defines = { ...m.defines, OBRA_PASO: D.paso };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', VS_CAB).replace('#include <project_vertex>', VS_POS);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FS_CAB).replace('#include <map_fragment>', FS_COL).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor * obD.b, 0.04, 1.0 );').replace('#include <normal_fragment_maps>', FS_NOR); };
  m.customProgramCacheKey = () => 'obra2'; if (o.piso && D.rug < 0.56 && !D.metal) pisoReal(m); m.userData.lleva = v => materialObra(D, color, { ...o, lleva: v }); if (!o.lleva) MT.set(k, m); return m; }   // lleva(v): el mismo material con su propio desfase, para lo que se está arrastrando
function materialVidrio(D, color, o) { const c = HEX.test(color || '') ? color : D.color, k = [D.id, c, !!o.doble].join('|'); if (MT.has(k)) return MT.get(k);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: D.rug, metalness: D.metal, transparent: true, opacity: D.op, depthWrite: D.op > 0.85, side: o.doble ? THREE.DoubleSide : THREE.FrontSide }); m.envMapIntensity = 1.5; if (D.rug < 0.1) vidrioReal(m, D.refl || 0.12, D.refl > 0.4 ? '0.84, 0.92, 0.95' : undefined);
  m.name = 'obra:' + D.id; m.userData.obra = D.id; MT.set(k, m); return m; }

// ---------- lo que usan los demás ----------
export const MATERIALES = [...LISTA.map(D => ({ id: D.id, nombre: D.nombre, grupo: D.grupo, usos: D.usos, metros: D.metros, color: D.color, material: (color, o = {}) => materialObra(D, color, o) })),
  ...VIDRIOS.map(D => ({ id: D.id, nombre: D.nombre, grupo: 'Vidrio', usos: ['pared', 'techo'], metros: [1, 1], color: D.color, material: (color, o = {}) => materialVidrio(D, color, o) }))];
const POR_ID = new Map(MATERIALES.map(m => [m.id, m]));
export const materialDe = (id, color, o) => { const m = POR_ID.get(id); return m ? m.material(color, o) : null; };
// muestra(id, color, px): el cuadradito para la lista, como dataURL (con su relieve iluminado de costado)
const MUE = new Map();
export function muestra(id, color, px = 96) { const M = POR_ID.get(id); if (!M) return ''; const c = HEX.test(color || '') ? color : M.color, k = id + c + px; if (MUE.has(k)) return MUE.get(k);
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const x = cv.getContext('2d'), D = LISTA.find(d => d.id === id), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  if (!D) { const g = x.createLinearGradient(0, 0, px, px), [r, a, b] = rgb(c), v = VIDRIOS.find(q => q.id === id); g.addColorStop(0, c); g.addColorStop(0.45, '#fff'); g.addColorStop(0.55, c); g.addColorStop(1, `rgb(${r * 0.75 | 0},${a * 0.75 | 0},${b * 0.75 | 0})`); x.fillStyle = '#8a979f'; x.fillRect(0, 0, px, px); x.globalAlpha = Math.max(0.55, v.op); x.fillStyle = g; x.fillRect(0, 0, px, px); }
  else { const T = MUE.get('#' + id) || dibujar(D, 256); MUE.set('#' + id, T); const im = x.createImageData(px, px), P = D.piezas || [1, 1], pw = D.metros[0] / P[0], ph = D.metros[1] / P[1], ver = Math.min(1.3, Math.max(0.55, Math.max(pw, ph) * 2.1)), C = rgb(c), J = rgb(D.juntaC || c), h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < px; i++) for (let j = 0; j < px; j++) { let X = j / px * ver, Y = (px - i) / px * ver; const fi = Math.floor(Y / ph), tr = D.trabado || 0; X += pw * (tr < 0 ? h(fi, 7) : tr * (fi % 2)); const ce = Math.floor(X / pw), u = D.piezas ? (Math.floor(h(ce, fi) * P[0]) + X / pw - ce) / P[0] : X / D.metros[0], v = D.piezas ? (Math.floor(h(fi, ce + 9) * P[1]) + Y / ph - fi) / P[1] : Y / D.metros[1], q = ((Math.floor(v * 256) & 255) * 256 + (Math.floor(u * 256) & 255)) * 4;
      const luz = lim(0.93 - (T.dat[q] / 127 - 1) * 0.5 + (T.dat[q + 1] / 127 - 1) * 0.5, 0.35, 1.5) * (1 + (D.piezas ? (h(ce + 41, fi) * 2 - 1) * (D.vario || 0) : 0)), m = T.dat[q + 3] / 255, t2 = D.tono2, s2 = t2 ? h(ce + 71, fi) ** 2 * 0.9 : 0, w = (i * px + j) * 4;
      for (let z = 0; z < 3; z++) im.data[w + z] = T.col[q + z] / 186 * luz * (C[z] * m * (1 + (t2 ? (t2[z] - 1) * s2 : 0)) + J[z] * (1 - m)); im.data[w + 3] = 255; }
    x.putImageData(im, 0, 0); }
  const u = cv.toDataURL('image/webp', 0.86); MUE.set(k, u); return u; }
