// Motor común (beta) · los suelos de afuera (22/12): pasto, monte, tierra, ripio, tosca, hormigón y asfalto, y cómo se encuentran entre sí.
// De lejos, un tono parejo con apenas variación (un campo visto desde un avión no tiene manchas); de cerca, las briznas, los granos y las juntas.
// Todo sale del lugar en el mundo, no de la malla: dos pastos uno al lado del otro no tienen costura. Un solo dibujo de ruido, leído a varias escalas
// que no coinciden, evita la repetición y cuesta poco. El borde de un predio lleva una franja de tierra y pasto ralo: apoya, no está recortado.
import * as THREE from 'three';
import { cesped } from './vegetacion.js?v=d6d79ba2';
import { ruido } from './ruido.js?v=d6d79ba2';


// a: color, b: color de la otra parte, m: cuánto pesan [nube grande, manchas, grano, piedritas], junta: losas [metros, metros], r: aspereza, hierba: briznas de cerca, uso: manchas y rodadas
const S = {
  pasto: { a: '#5a7040', b: '#6c7b49', m: [0.04, 0.05, 0.1, 0], r: 0.96, hierba: 1 }, pasto2: { a: '#556d41', b: '#657848', m: [0.04, 0.05, 0.1, 0], r: 0.96, hierba: 1 }, monte: { a: '#59623d', b: '#756c48', m: [0.08, 0.1, 0.14, 0.05], r: 0.98, hierba: 0.7 },
  tierra: { a: '#a99d88', b: '#968b77', m: [0.05, 0.07, 0.07, 0.14], r: 0.97 }, ripio: { a: '#a19c92', b: '#8f897e', m: [0.04, 0.06, 0.1, 0.3], r: 0.97 }, tosca: { a: '#b2a892', b: '#a29884', m: [0.05, 0.06, 0.06, 0.16], r: 0.97 },
  hormigon: { a: '#b1b0aa', b: '#a3a29b', m: [0.035, 0.05, 0.035, 0.02], junta: [5, 5], r: 0.9, uso: 0.5 }, calzada: { a: '#adaca6', b: '#9d9c96', m: [0.04, 0.05, 0.035, 0.02], junta: [4.5, 4.5], r: 0.9, uso: 1 }, asfalto: { a: '#5e6062', b: '#696a6b', m: [0.04, 0.06, 0.05, 0.16], r: 0.94, uso: 0.6 }
};
export const haySuelo = k => !!S[k];
// color medio de un suelo (para el rebote de la luz de adentro)
export const mediaSuelo = k => { const q = S[k] || S.tierra, c = new THREE.Color(q.a).lerp(new THREE.Color(q.b), 0.35); return [c.r, c.g, c.b]; };
const tono = c => new THREE.Color(c);
const FS = `#include <common>
varying vec2 vSuW; uniform sampler2D tSuR; uniform vec3 uSuA; uniform vec3 uSuB; uniform vec4 uSuM; uniform vec4 uSuJ;`;
const MAPA = `#include <map_fragment>
{ vec2 p = vSuW; mat2 g1 = mat2( 0.8, -0.6, 0.6, 0.8 ), g2 = mat2( 0.28, 0.96, -0.96, 0.28 ); vec4 n0 = texture2D( tSuR, p / 233.0 ), n1 = texture2D( tSuR, g1 * p / 71.0 ), n2 = texture2D( tSuR, g2 * p / 17.3 ), n3 = texture2D( tSuR, g1 * p / 3.7 );
  // cada escala se apaga cuando entran muchas repeticiones en la pantalla: de muy lejos queda el tono parejo y no un mosaico
  float fp = max( length( dFdx( p ) ), length( dFdy( p ) ) ); n2 = mix( n2, vec4( 0.5 ), smoothstep( 0.07, 0.26, fp ) ); n1 = mix( n1, vec4( 0.5 ), smoothstep( 0.3, 1.1, fp ) ); n0 = mix( n0, vec4( 0.5 ), smoothstep( 1.2, 4.0, fp ) );
  float gr = n0.b * 0.6 + n1.b * 0.4, me = n1.g * 0.4 + n2.g * 0.6, k = smoothstep( 0.3, 0.75, gr * 0.55 + n2.b * 0.45 );
  vec3 c = mix( uSuA, uSuB, k * 0.7 ); float l = 1.0 + ( gr - 0.5 ) * 2.0 * uSuM.x + ( me - 0.5 ) * 2.0 * uSuM.y + ( n3.r - 0.5 ) * 2.0 * uSuM.z; vec4 n4 = texture2D( tSuR, p / 0.83 ); l += ( n4.a - 0.5 ) * 2.0 * uSuM.w + ( n4.r - 0.5 ) * uSuM.z;
#ifdef SUELO_HIERBA
  vec3 ce = mix( texture2D( tSuC, p / 2.5 ).rgb, texture2D( tSuC, g1 * p / 3.4 ).rgb, smoothstep( 0.4, 0.6, n2.g ) ); float lc = dot( ce, vec3( 0.33, 0.5, 0.17 ) ) / uSuK; float ne = 1.0 - smoothstep( 0.012, 0.05, length( fwidth( p ) ) ); l *= mix( 1.0, clamp( lc, 0.45, 1.7 ), ne * uSuJ.w ); c = mix( c, c * mix( vec3( 1.06, 1.0, 0.8 ), vec3( 0.92, 1.04, 0.95 ), n3.g ), 0.5 );
#endif
#ifdef SUELO_JUNTA
  { vec2 q = p / uSuJ.xy, f = abs( fract( q + 0.5 ) - 0.5 ) * uSuJ.xy, an = max( fwidth( p ), vec2( 0.004 ) ), j = ( 1.0 - smoothstep( vec2( 0.0 ), an, f - 0.004 ) ) * min( vec2( 1.0 ), 0.008 / an ); vec2 i = floor( q ); float t = fract( sin( dot( i, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); l *= 1.0 + ( t - 0.5 ) * 0.05; l *= 1.0 - 0.45 * max( j.x, j.y ) - 0.07 * ( 1.0 - smoothstep( 0.0, 0.35, min( f.x, f.y ) ) ) * n2.g; }   // cada paño con su gris y la junta apenas sucia
#endif
  // el uso: manchas de aceite y agua, y rodadas largas y suaves
  if ( uSuJ.z > 0.0 ) { float ma = smoothstep( 0.62, 0.9, n2.b * 0.5 + n1.b * 0.5 ), ro = smoothstep( 0.6, 0.8, texture2D( tSuR, vec2( p.x / 190.0, p.y / 6.5 ) + n0.b * 0.12 ).g ); l *= 1.0 - uSuJ.z * ( ma * 0.13 + ro * 0.05 ); }
  diffuseColor.rgb = c * l;
#ifdef SUELO_HIERBA
  if ( uLuz.f1.w > 0.5 ) diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, 0.42 );   // de noche casi no se ven los colores: al lado de un farol o de una ventana el verde quedaba flúo
#endif
  }`;
const MT = new Map();
export function suelo3d(k, o = {}, escala = 1) { const q = S[k]; if (!q) return null; const key = k + JSON.stringify(o) + escala; let m = MT.get(key); if (m) return m; const hierba = !!q.hierba, ce = hierba ? cesped() : null, u = { tSuR: { value: ruido() }, uSuA: { value: tono(q.a) }, uSuB: { value: tono(q.b) }, uSuM: { value: new THREE.Vector4(...q.m) }, uSuJ: { value: new THREE.Vector4((q.junta || [1])[0] * escala, (q.junta || [1, 1])[1] * escala, q.uso || 0, q.hierba || 0) }, ...(hierba ? { tSuC: { value: ce }, uSuK: { value: 0.16 } } : {}) };
  m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: q.r, metalness: 0, ...o }); m.roughness = q.r; m.defines = { ...m.defines, ...(hierba ? { SUELO_HIERBA: 1 } : {}), ...(q.junta ? { SUELO_JUNTA: 1 } : {}) };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSuW;').replace('#include <project_vertex>', '#include <project_vertex>\nvSuW = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FS + (hierba ? ' uniform sampler2D tSuC; uniform float uSuK;' : '')).replace('#include <map_fragment>', MAPA); };
  m.customProgramCacheKey = () => 'suelo3' + (hierba ? 'h' : '') + (q.junta ? 'j' : ''); m.name = 'suelo:' + k; m.userData.suelo3d = k; m.userData.alb = mediaSuelo(k); if (hierba) promedio(ce, u.uSuK); MT.set(key, m); return m; }
// el brillo medio del dibujo de briznas (para que de cerca no aclare ni oscurezca)
function promedio(t, u) { const im = t.image; try { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let s = 0; for (let i = 0; i < 256; i += 4) s += Math.pow(d[i] / 255, 2.2) * 0.33 + Math.pow(d[i + 1] / 255, 2.2) * 0.5 + Math.pow(d[i + 2] / 255, 2.2) * 0.17; if (s > 0) u.value = s / 64; } catch (e) {} }

// ---------- el encuentro de dos suelos ----------
// Una franja sobre el borde: tierra suelta y pasto ralo contra lo verde; contra otro piso duro, apenas una línea de suciedad. afuera(x, z) dice qué hay del otro lado.
const DURO = new Set(['hormigon', 'calzada', 'asfalto', 'adoquin', 'calle']); let MB = null;
function matBorde() { if (MB) return MB; const u = { tSuR: { value: ruido() }, uT: { value: tono('#8f8368') }, uP: { value: tono('#77794b') } }; MB = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  MB.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; varying vec3 vB; varying vec2 vSuW;').replace('#include <project_vertex>', '#include <project_vertex>\nvB = aB; vSuW = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying vec2 vSuW; uniform sampler2D tSuR; uniform vec3 uT; uniform vec3 uP;').replace('#include <map_fragment>', `{ vec4 a = texture2D( tSuR, vSuW / 9.7 ), b = texture2D( tSuR, mat2( 0.8, -0.6, 0.6, 0.8 ) * vSuW / 1.9 ), c = texture2D( tSuR, vSuW / 0.6 ); float n = a.g * 0.45 + b.g * 0.35 + b.r * 0.2, d = 1.0 - abs( vB.x ); float al = smoothstep( 0.0, 0.42, d - n * 0.75 + 0.16 );   // borde irregular
      float ve = smoothstep( 0.35, 0.75, vB.x * 0.6 + a.b + ( b.g - 0.5 ) * 0.9 ); diffuseColor.rgb = mix( uT, uP, ve ) * ( 0.86 + 0.2 * b.r + 0.16 * c.a ); diffuseColor.a = al * vB.y * ( 0.75 + 0.25 * c.r ); }`); }; MB.customProgramCacheKey = () => 'borde1'; return MB; }
export function ribete(g, pts, y, afuera, k) { const n = pts.length; if (n < 3) return null; let A = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const s = A > 0 ? 1 : -1, P = [], B = [], I = [];
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = s * dz, nz = -s * dx, m = Math.max(1, Math.ceil(l / 4));   // nx, nz: hacia afuera
    let ant = -1; for (let j = 0; j <= m; j++) { const t = l * j / m, x = a[0] + dx * t, z = a[1] + dz * t, q = afuera ? afuera(x + nx * 0.8 + dx * (j ? -0.05 : 0.05), z + nz * 0.8 + dz * (j ? -0.05 : 0.05)) : 'pasto', du = DURO.has(q), ig = q === k, w = ig ? 0 : du ? 0.16 : 0.85, wa = ig ? 0 : du ? 0.12 : 0.6, op = ig ? 0 : du ? 0.45 : 1, h = P.length / 3; P.push(x + nx * w, y, z + nz * w, x, y, z, x - nx * wa, y, z - nz * wa); B.push(1, op, 0, 0, op, 0, -1, op, 0); if (ant >= 0) for (const [p, r] of [[0, 1], [1, 2]]) I.push(ant + p, ant + r, h + p, ant + r, h + r, h + p); ant = h; } }
  if (!I.length) return null; if (s > 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); q.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3)); q.setIndex(I);
  const o = new THREE.Mesh(q, matBorde()); o.receiveShadow = true; o.renderOrder = 1; o.userData.noChoca = o.userData.noPica = true; o.raycast = () => {}; g.add(o); return o; }
