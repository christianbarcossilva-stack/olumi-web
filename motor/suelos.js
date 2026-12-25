// Motor común (beta) · los suelos de afuera (22 y 23/12): pasto, monte, tierra, ripio, tosca, hormigón, asfalto y vereda, y cómo se encuentran entre sí.
// De lejos, un tono parejo con apenas variación (un campo visto desde un avión no tiene manchas); de cerca, las briznas, las piedras, las juntas y las grietas.
// Todo sale del lugar en el mundo, no de la malla: dos pastos uno al lado del otro no tienen costura y nada se repite como un mosaico. Lo que cuenta el uso
// también: las huellas siguen curvas largas (las de nivel de una suma de ondas), cada losa y cada parche tienen su propio azar, y las manchas salen del ruido.
// En la calle y en la vereda el dibujo sigue el camino: la malla trae aVia (metros desde el medio, metros a lo largo, medio ancho y si ahí hay orilla).
import * as THREE from 'three';
import { texturaPiso, CAMPO } from './vegetacion.js?v=44';
import { PASTO_GLSL, NUBE } from './cesped.js?v=3';
import { pisoReal } from './reflejo.js?v=1';
import { ruido } from './ruido.js?v=1';

// a: color, b: color de la otra parte, m: cuánto pesan [nube grande, manchas, grano, piedritas], junta: losas [metros, metros], r: aspereza, hierba: briznas de cerca,
// uso: manchas y rodadas · t: de qué clase es (0 suelto, 1 losa, 2 asfalto, 3 baldosa) · piedra: relieve y contraste de las piedras de cerca
const S = {
  pasto: { a: '#5a7040', b: '#6c7b49', m: [0.04, 0.05, 0.1, 0], r: 0.96, hierba: 1 }, pasto2: { a: '#556d41', b: '#657848', m: [0.04, 0.05, 0.1, 0], r: 0.96, hierba: 1 }, monte: { a: '#59623d', b: '#756c48', m: [0.08, 0.1, 0.14, 0.05], r: 0.98, hierba: 0.7 },
  campo: { a: '#5a7040', b: '#6c7b49', m: [0.04, 0.05, 0.1, 0], r: 0.96, hierba: 1, campo: 1 },   // el pasto de fondo de toda la maqueta: igual, pero lejos de lo construido se parte en chacras
  tierra: { a: '#a59a87', b: '#8d826e', m: [0.05, 0.08, 0.06, 0.1], r: 0.97, t: 0, uso: 1, piedra: 0.5 }, ripio: { a: '#a19c92', b: '#8a8479', m: [0.04, 0.06, 0.07, 0.16], r: 0.96, t: 0, uso: 0.8, piedra: 1 }, tosca: { a: '#b1a895', b: '#9c9381', m: [0.05, 0.07, 0.05, 0.12], r: 0.97, t: 0, uso: 1, piedra: 0.7 },
  cultivo: { a: '#7e715b', b: '#6b614e', va: '#5b7239', vb: '#768146', m: [0.05, 0.06, 0.05, 0.06], r: 0.97, t: 0, uso: 0, piedra: 0.25 },   // tierra arada; va y vb: el verde de las plantas
  hormigon: { a: '#b1b0aa', b: '#a3a29b', m: [0.035, 0.05, 0.03, 0.015], junta: [5, 5], r: 0.88, uso: 0.7, t: 1, piedra: 0.16 }, calzada: { a: '#adaca6', b: '#9d9c96', m: [0.04, 0.05, 0.03, 0.015], junta: [4.5, 4.5], r: 0.88, uso: 1, t: 1, piedra: 0.16 },
  llaneado: { a: '#a3a5a3', b: '#8f9290', m: [0.05, 0.09, 0.02, 0.008], junta: [6, 6], r: 0.36, uso: 0.35, t: 1, piedra: 0.03, brilla: 1 },   // el de adentro de un depósito: llaneado a máquina, cerrado y con brillo de cera
  asfalto: { a: '#5e6062', b: '#696a6b', m: [0.04, 0.06, 0.04, 0.1], r: 0.93, uso: 0.8, t: 2, piedra: 0.42 }, vereda: { a: '#bdbbb4', b: '#aeaca5', m: [0.03, 0.05, 0.03, 0.015], junta: [0.4, 0.4], r: 0.9, uso: 0.35, t: 3, piedra: 0.12 },
  // la vereda con otras piezas (24/12): losetas grandes y lisas, de cerámica o piedra, y cemento alisado con sus cortes
  losetas: { a: '#c9c1b2', b: '#bbb2a1', m: [0.03, 0.05, 0.035, 0.01], junta: [0.6, 0.6], r: 0.6, uso: 0.3, t: 3, piedra: 0.05 }, cemento: { a: '#b4b2ab', b: '#a5a39b', m: [0.05, 0.08, 0.05, 0.015], junta: [1.5, 1.5], r: 0.88, uso: 0.6, t: 3, piedra: 0.16 }
};
// color medio de un suelo (para el rebote de la luz de adentro)
export const mediaSuelo = k => { const q = S[k] || S.tierra, c = new THREE.Color(q.a).lerp(new THREE.Color(q.b), 0.35); if (q.va) c.lerp(new THREE.Color(q.va), 0.6); return [c.r, c.g, c.b]; };
const tono = c => new THREE.Color(c);
// un color suelto (de una maqueta vieja o elegido a mano) va sobre el suelo que más se le parece, teñido, con sus briznas o sus piedras: liso se veía como una cartulina
const PARECE = new Map();
export function parecido(k) { if (!/^#/.test(k || '')) return k; let v = PARECE.get(k); if (!v) { const c = tono(k).getHSL({}, THREE.SRGBColorSpace); PARECE.set(k, v = c.s < 0.07 ? (c.l < 0.46 ? 'asfalto' : 'hormigon') : c.h > 0.16 && c.h < 0.48 ? (c.l < 0.3 ? 'monte' : 'pasto') : 'tierra'); } return v; }
export const tinteDe = k => { const q = parecido(k); return S[q].hierba ? '#' + tono(k).lerp(tono(S[q].a), 0.55).getHexString() : k; };   // un verde se arrima al del campo, así parece otro potrero y no una alfombra

// ---------- el dibujo, punto por punto ----------
// el pasto del piso: el tono del lugar y, de cerca, las briznas. La misma cuenta para el suelo y para la franja del borde: si no, se ve dónde empieza una y termina el otro.
// br, me: el dibujo de las briznas y su promedio · n2, n3: paGrano y el ruido a 3,7 metros · w: cuánto pesan el grano, las semillas y las briznas
const CESPED = PASTO_GLSL + `
vec3 paPiso( sampler2D ru, sampler2D br, float me, vec2 p, vec3 a, vec3 b, float fp, vec4 n2, vec4 n3, vec3 w ) { float cerca = 1.0 - smoothstep( 0.008, 0.05, fp ); vec4 n4 = texture2D( ru, p / 0.83 );
  vec3 c = paTono( ru, p, a, b, fp, n2 ), h = mix( texture2D( br, p / 1.5 ).rgb, texture2D( br, mat2( 0.8, -0.6, 0.6, 0.8 ) * p / 2.1 ).rgb, smoothstep( 0.4, 0.6, n2.g ) );
  float l = 1.0 + ( n3.r - 0.5 ) * w.x * cerca + ( n4.a - 0.5 ) * 2.0 * w.y + ( n4.r - 0.5 ) * w.x; l *= mix( 1.0, clamp( dot( h, vec3( 0.33, 0.5, 0.17 ) ) / me, 0.6, 1.4 ), ( 1.0 - smoothstep( 0.02, 0.09, fp ) ) * w.z * 0.8 );
  return max( l, 0.12 ) * mix( c, c * mix( vec3( 1.06, 1.0, 0.8 ), vec3( 0.92, 1.04, 0.95 ), n3.g ), 0.35 * cerca ); }
vec3 paNoche( vec3 c, float noche ) { return mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, noche > 0.5 ? 0.42 : 1.0 ); }   // de noche casi no se ven los colores: al lado de un farol o de una ventana el verde quedaba flúo
`;
const FS = `#include <common>
varying vec2 vSuW; uniform sampler2D tSuR; uniform sampler2D tSuD; uniform vec3 uSuA; uniform vec3 uSuB; uniform vec4 uSuM; uniform vec4 uSuJ; uniform float uSuP; vec2 suN = vec2( 0.0 ); float suR = 0.0;
#ifdef SUELO_VIA
varying vec4 vSuV;
#endif
#ifdef SUELO_FLOJO
varying vec2 vSur; uniform vec3 uVeA; uniform vec3 uVeB; uniform float uSurco;
#endif
${CESPED}uniform float uNu;
float suH( vec2 i ) { return fract( sin( dot( i, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float suK( vec2 i ) { vec3 p = fract( i.xyx * 0.1031 ); p += dot( p, p.yzx + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }   // otro azar, sin seno (D. Hoskins): da lo mismo en todas las placas
// a cuántos metros está el camino más cercano: x = metros (con signo), y = cuál es. Los caminos van todos más o menos para el mismo lado, ondulando, cada sp metros
vec2 suCamino( vec2 p, vec2 d, float sp ) { vec2 t = vec2( - d.y, d.x ); float x = dot( p, d ), y = dot( p, t ), a = 0.021 * x + 1.3, b = 0.047 * x + 0.013 * y + 4.1; float v = y + 13.0 * sin( a ) + 4.6 * sin( b ) , gx = 13.0 * 0.021 * cos( a ) + 4.6 * 0.047 * cos( b ), gy = 1.0 + 4.6 * 0.013 * cos( b ); v /= sp; return vec2( ( fract( v ) - 0.5 ) * sp / length( vec2( gx, gy ) ), floor( v ) ); }
// dos ruedas (medio ancho de trocha y de rueda): 1 donde pisan
float suRuedas( float d, float t, float w ) { return 1.0 - smoothstep( w * 0.55, w, abs( abs( d ) - t ) ); }`;
const MAPA = `#include <map_fragment>
{ vec2 p = vSuW; mat2 g1 = mat2( 0.8, -0.6, 0.6, 0.8 ), g2 = mat2( 0.28, 0.96, -0.96, 0.28 ); vec4 n0 = texture2D( tSuR, p / 233.0 ), n1 = texture2D( tSuR, g1 * p / 71.0 ), n2 = texture2D( tSuR, g2 * p / 17.3 ), n3 = texture2D( tSuR, g1 * p / 3.7 );
  // cada escala se apaga cuando entran muchas repeticiones en la pantalla: de muy lejos queda el tono parejo y no un mosaico
  vec2 dpx = dFdx( p ), dpy = dFdy( p ); float fp = max( length( dpx ), length( dpy ) ), cerca = 1.0 - smoothstep( 0.008, 0.05, fp ), medio = 1.0 - smoothstep( 0.1, 0.5, fp ); n2 = mix( n2, vec4( 0.5 ), smoothstep( 0.07, 0.26, fp ) ); n1 = mix( n1, vec4( 0.5 ), smoothstep( 0.3, 1.1, fp ) ); n0 = mix( n0, vec4( 0.5 ), smoothstep( 1.2, 4.0, fp ) );
  float gr = n0.b * 0.6 + n1.b * 0.4, me = n1.g * 0.4 + n2.g * 0.6, k = smoothstep( 0.3, 0.75, gr * 0.55 + n2.b * 0.45 );
#ifdef SUELO_HIERBA
  vec3 c = paPiso( tSuR, tSuC, uSuK, p, uSuA, uSuB, fp, n2, n3, vec3( uSuM.zw, uSuJ.w ) ); float l = 1.0, pisa = 0.0;
#ifdef SUELO_CAMPO
  float fu = smoothstep( uCa.z, uCa.z + 170.0, length( p - uCa.xy ) ) * uCa.w; if ( fu > 0.0 ) { vec2 q = mat2( 0.978, 0.208, -0.208, 0.978 ) * p; float fi = floor( q.y / 170.0 ), an = 210.0 + 100.0 * suH( vec2( fi, 9.0 ) ); q.x += 260.0 * suH( vec2( fi, 3.0 ) ); vec2 i = vec2( floor( q.x / an ), fi ), f = vec2( fract( q.x / an ) * an, fract( q.y / 170.0 ) * 170.0 ); float t = suH( i ), u = suH( i + 31.0 ), bo = min( min( f.x, an - f.x ), min( f.y, 170.0 - f.y ) );
    vec3 cc = t < 0.42 ? vec3( 1.0 ) : t < 0.64 ? vec3( 1.14, 1.06, 0.95 ) : t < 0.8 ? vec3( 0.86, 0.94, 0.84 ) : t < 0.92 ? vec3( 1.36, 1.19, 1.0 ) : vec3( 1.3, 1.02, 0.95 ); cc *= ( 0.95 + 0.1 * u ) * ( 1.0 - 0.13 * ( 1.0 - smoothstep( 0.8, 2.6 + fp * 0.7, bo ) ) ); if ( t > 0.64 ) cc *= 1.0 + 0.06 * sin( ( u < 0.5 ? q.x : q.y ) * 1.9 ) * ( 1.0 - smoothstep( 0.25, 0.9, fp ) ); c *= mix( vec3( 1.0 ), cc, fu * 0.85 ); }   // potreros, rastrojos y alguna tierra arada, con su alambrado
#endif
#else
  vec3 c = mix( uSuA, uSuB, k * 0.7 ); float l = 1.0 + ( gr - 0.5 ) * 2.0 * uSuM.x + ( me - 0.5 ) * 2.0 * uSuM.y + ( n3.r - 0.5 ) * 2.0 * uSuM.z, pisa = 0.0;
  // piedras: dos tamaños del mismo dibujo, girados, así no se ve la repetición
  vec4 q1 = texture2D( tSuD, p / SU_ESC ), q2 = texture2D( tSuD, g2 * p / ( SU_ESC * 2.3 ) ); float pi = mix( q1.b, q2.b, 0.4 ) - 0.5;
  // el uso: por dónde pasan las ruedas (dos familias de caminos que se cruzan) y dónde quedó mojado o engrasado
  float mo = smoothstep( 0.57, 0.72, n1.g * 0.45 + n2.b * 0.35 + n3.g * 0.2 );
#if SUELO_T == 0
  { vec2 h = suCamino( p, vec2( 0.94, 0.342 ), 15.0 ), j = suCamino( p, vec2( -0.42, 0.9075 ), 21.0 ); float ga = smoothstep( 0.22, 0.6, n1.r * 0.45 + n2.g * 0.55 ), w = 0.3 + 0.16 * n3.g, u = step( 0.3, suH( h.yy + 0.5 ) ), v = step( 0.45, suH( j.yy + 7.5 ) ), dh = h.x + ( n3.b - 0.5 ) * 0.3, dj = j.x + ( n3.b - 0.5 ) * 0.3; pisa = max( suRuedas( dh, 0.95, w ) * u, suRuedas( dj, 0.95, w ) * v * 0.85 ) * ga * uSuJ.z;
    float an = max( ( 1.0 - smoothstep( 0.9, 2.6, abs( dh ) ) ) * u, ( 1.0 - smoothstep( 0.9, 2.6, abs( dj ) ) ) * v ) * ( 0.4 + 0.6 * ga ) * uSuJ.z, bo = ( 1.0 - smoothstep( 0.02, 0.16, abs( abs( abs( dh ) - 0.95 ) - w - 0.05 ) ) ) * u * ga; l *= 1.0 + an * 0.105 - pisa * 0.2 * mix( 0.85, 1.0, medio ) + bo * 0.07 * cerca * uSuJ.z; pisa = max( pisa, an * 0.55 ); }   // el camino apisonado, más claro, y adentro la huella hundida con el borde levantado
  float su = smoothstep( 0.4, 0.62, n3.g * 0.45 + n2.r * 0.3 + n2.b * 0.25 ) * ( 1.0 - pisa * 0.85 ), um = mix( 0.84, 0.36, uSuP ) - 0.16 * su, s1 = smoothstep( um, um + 0.07, q1.b ), s2 = smoothstep( um + 0.05, um + 0.12, q2.b );   // lo apisonado queda liso; en lo suelto asoman piedritas, más donde el suelo es de piedra
  l *= 1.0 - mo * 0.12; suR = - mo * 0.2 - pisa * 0.06; float fi = texture2D( tSuR, p / 0.41 ).r + texture2D( tSuR, g1 * p / 0.97 ).a - 1.0; l += fi * 0.16 * cerca + ( ( q1.b - 0.62 ) * s1 * 0.75 + ( q2.b - 0.6 ) * s2 * 0.55 ) * medio * ( 0.6 + 0.5 * uSuP ); c = mix( c, c * mix( vec3( 1.06, 1.0, 0.9 ), vec3( 0.95, 1.0, 1.06 ), fract( q1.b * 9.0 ) ), s1 * medio * 0.8 );
  suN = ( ( q1.xy - 0.5 ) * 1.7 * s1 + ( q2.xy - 0.5 ) * g2 * 1.2 * s2 ) * ( 0.55 + 0.6 * uSuP ) * cerca;
  if ( uSurco > 0.0 ) {   // cultivo: hileras con su entresurco, manchones donde vino mejor o peor, las dos huellas del tractor cada tantas pasadas y el borde pelado y desparejo
    vec2 di = vec2( cos( vSur.x ), sin( vSur.x ) ), co = vec2( - di.y, di.x ); float bo = vSur.y, x = dot( p, co ), h = ( x + ( n2.g - 0.5 ) * 0.34 + ( n1.r - 0.5 ) * 1.1 ) / uSurco, ni = 1.0 - smoothstep( 0.14, 0.46, fp / uSurco ), en = abs( fract( h ) - 0.5 ) * 2.0;
    float vi = smoothstep( 0.3, 0.62, n1.g * 0.45 + n2.b * 0.4 + n0.r * 0.15 ), pl = mix( 0.6, 1.0 - smoothstep( 0.42, 0.8, en + ( n3.g - 0.5 ) * 0.7 + ( q1.b - 0.5 ) * 0.7 * cerca ), ni ), ru = suRuedas( ( fract( x / 26.0 + 0.31 ) - 0.5 ) * 26.0, 0.95, 0.26 + fp * 0.5 ) * ( 1.0 - smoothstep( 0.3, 1.5, fp ) );
    pl *= mix( 0.62, 1.0, vi ) * ( 1.0 - ru * 0.9 ) * smoothstep( 0.5, 1.7, bo + ( n3.g - 0.5 ) * 1.8 + ( n2.g - 0.5 ) * 1.3 ) * ( 1.0 - 0.45 * ( 1.0 - smoothstep( 0.2, 0.9 + fp, abs( bo - 12.0 ) ) ) );   // a doce metros del borde, donde la cabecera se junta con lo de adentro
    vec3 ve = mix( uVeA, uVeB, clamp( ( 1.0 - vi ) * 0.75 + ( n2.r - 0.5 ) * 0.7, 0.0, 1.0 ) ) * ( 1.0 + ( n3.r - 0.5 ) * 0.5 * cerca + ( q1.b - 0.5 ) * 0.6 * cerca );
    // mirada de costado, una planta tapa el entresurco: a ras del piso el cultivo se ve entero verde, con las hileras apenas marcadas por la sombra
    float ra = 1.0 - smoothstep( 0.08, 0.62, abs( dot( normalize( vViewPosition ), ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ), hay = smoothstep( 0.6, 2.4, bo + ( n3.g - 0.5 ) * 1.8 ) * ( 1.0 - ru * 0.9 );
    ve *= 1.0 - 0.3 * ra * ni * ( 1.0 - pl ); c = mix( c * ( 1.0 - 0.22 * ni ), ve, mix( pl, max( pl, hay * ( 0.82 + 0.18 * vi ) ), ra ) ); if ( uLuz.f1.w > 0.5 ) c = mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 0.42 ); suN += co * sin( h * 6.2832 ) * 0.1 * ni * cerca; }   // de noche, apagado como el pasto
#endif
#if SUELO_T == 1
#ifdef SUELO_VIA
  vec2 pj = vSuV.xy + vec2( vSuV.z, 0.0 ), tj = vec2( 2.0 * vSuV.z / max( 1.0, floor( 2.0 * vSuV.z / uSuJ.x + 0.5 ) ), uSuJ.y );   // en una calle de hormigón, las juntas la siguen
#else
  vec2 pj = p, tj = uSuJ.xy;
#endif
  { vec2 q = pj / tj, f = abs( fract( q + 0.5 ) - 0.5 ) * tj, an = max( fwidth( pj ), vec2( 0.004 ) ), j = ( 1.0 - smoothstep( vec2( 0.0 ), an, f - 0.005 - 0.006 * n3.g ) ) * min( vec2( 1.0 ), 0.012 / an ), i = floor( q ); float t = suH( i ), u = suH( i + 17.0 ), jm = min( f.x, f.y ); float le = mix( 0.5, 1.0, medio ); l *= 1.0 + ( t - 0.5 ) * 0.14 * le; c *= mix( vec3( 1.0 ), mix( vec3( 1.02, 1.0, 0.972 ), vec3( 0.983, 1.0, 1.022 ), u ), le );
    l *= 1.0 - 0.5 * max( j.x, j.y ) - ( 1.0 - smoothstep( 0.0, 0.3 + 0.3 * n2.g, jm ) ) * ( 0.05 + 0.1 * n2.b );   // cada paño con su gris; la mugre se junta en la junta
    // una losa de cada seis tiene una grieta fina (3 a 6 mm) que cruza de junta a junta, sin ramas; la mitad de esas, además, la esquina partida. A veinticinco metros ya no se ven
    { float g0 = suK( i + 41.0 ), ga = suK( i + 143.0 ), gb = suK( i + 247.0 ), gs = suK( i + 351.0 ), ap = 0.0016 + 0.0016 * suK( i + 453.0 ); vec2 lo = ( q - i ) * tj, c1 = g0 < 0.5 ? lo : lo.yx, T1 = g0 < 0.5 ? tj : tj.yx, es = T1 * vec2( 0.16 + 0.12 * gb, 0.14 + 0.1 * ga ), c2 = vec2( ga < 0.5 ? c1.x : T1.x - c1.x, gb < 0.5 ? c1.y : T1.y - c1.y );
      float x = c1.x + t * 40.0, on = 0.07 * sin( x * 1.9 ) + 0.035 * sin( x * 5.3 + 1.7 ) + 0.013 * sin( x * 16.7 + 0.6 ) + ( q1.r - 0.5 ) * 0.016, d = abs( c1.y - T1.y * mix( 0.32 + 0.36 * ga, 0.32 + 0.36 * gb, c1.x / T1.x ) - on ); if ( gs < 0.085 ) d = min( d, abs( ( c2.x / es.x + c2.y / es.y - 1.0 ) / length( 1.0 / es ) + on * 0.15 ) );
      float pd = max( fwidth( d ), 1e-4 ); l *= 1.0 - 0.62 * step( gs, 0.17 ) * ( 1.0 - smoothstep( 0.0, max( ap, pd ), d ) ) * min( 1.0, ap * 2.6 / pd ) * ( 1.0 - smoothstep( 13.0, 25.0, length( vViewPosition ) ) ); }
    if ( t > 0.95 ) { l *= 1.0 + 0.05 * le; c = mix( c, vec3( dot( c, vec3( 0.333 ) ) ), 0.5 ); }   // y alguna cambiada, más nueva
    // parado encima se ve el grano: la arena, algún poro, las pasadas del peine (cada paño para su lado) y las lechadas más claras
    vec2 pp = suK( i + 77.0 ) < 0.5 ? p : p.yx; float ce2 = 1.0 - smoothstep( 0.003, 0.016, fp ), pe = texture2D( tSuR, vec2( pp.x / 0.7, pp.y / 21.0 ) ).r - 0.5, ar = texture2D( tSuR, g1 * p / 0.33 ).r + texture2D( tSuR, g2 * p / 0.19 ).a - 1.0, le2 = texture2D( tSuR, g2 * p / 5.9 ).g * 0.6 + texture2D( tSuR, p / 1.9 ).b * 0.4 - 0.5;
    l += pe * 0.1 * cerca + ar * 0.17 * ce2 + le2 * 0.2 * medio; l *= 1.0 - 0.4 * smoothstep( 0.2, 0.06, texture2D( tSuR, p / 0.27 ).g ) * ce2; suR += pe * 0.08 * cerca - le2 * 0.16; suN += vec2( pe, 0.0 ) * 0.1 * cerca; }
#endif
#if SUELO_T == 2
#ifdef SUELO_VIA
  vec2 pb = vSuV.yx + n3.gb * 0.12, ce = vec2( 13.0, max( vSuV.z, 1.5 ) );   // el bacheo de una calle va derecho y adentro de una mano (al sesgo se veía como una flecha oscura desde arriba)
#else
  vec2 pb = p + n3.gb * 0.12, ce = vec2( 13.0, 7.0 );
#endif
  { vec2 i = floor( pb / ce ), f = ( pb / ce - i - 0.5 ) * ce; float t = suH( i + 3.0 ); if ( t < 0.055 ) { vec2 m = ce * vec2( 0.12 + 0.34 * suH( i + 5.0 ), 0.1 + 0.3 * suH( i + 9.0 ) ), d = m - abs( f ); float e = min( d.x, d.y ), en = smoothstep( -0.02, 0.05, e ); l *= mix( 1.0, 0.8, en ) * ( 1.0 - 0.3 * ( 1.0 - smoothstep( 0.0, 0.09, abs( e ) ) ) * medio ); suR -= 0.05 * en; }   // parches, con el sellado en el borde
    float gi = texture2D( tSuD, g1 * p / 10.5 ).a * smoothstep( 0.6, 0.72, n1.g * 0.65 + n2.g * 0.35 ); l *= 1.0 - 0.24 * smoothstep( 0.15, 0.6, gi ) * medio; suR -= 0.12 * smoothstep( 0.3, 0.7, gi ) * medio; }   // grietas selladas con brea
  { vec4 a0 = texture2D( tSuD, g1 * p / 0.74 ), a1 = texture2D( tSuD, g2 * p / 0.41 ); float ce2 = 1.0 - smoothstep( 0.003, 0.02, fp ), s1 = smoothstep( 0.58, 0.76, a0.b ), s2 = smoothstep( 0.6, 0.78, a1.b ), le2 = texture2D( tSuR, g1 * p / 5.3 ).g * 0.6 + texture2D( tSuR, g2 * p / 1.7 ).b * 0.4 - 0.5, t = fract( a0.b * 7.0 + a1.r * 3.0 );
    l += le2 * 0.22 * medio + ( ( s1 * ( 0.4 + 0.6 * t ) - 0.2 ) * 0.26 + ( s2 - 0.2 ) * 0.2 ) * cerca - 0.08 * ( 1.0 - s1 ) * ( 1.0 - s2 ) * ce2; c = mix( c, c * mix( vec3( 1.12, 1.02, 0.9 ), vec3( 0.92, 1.0, 1.1 ), t ), s1 * cerca * 0.7 ); suR -= s1 * 0.05; }   // la piedra del asfalto asoma gastada, más clara que la brea, y no toda del mismo color
#endif
#if SUELO_T == 3
  { vec2 v = vSuV.xy, q = v / uSuJ.xy, i = floor( q ), f = ( q - i ) * uSuJ.xy, b = min( f, uSuJ.xy - f ), an = max( fwidth( v ), vec2( 0.003 ) ); float t = suH( i ), u = suH( i + 23.0 ), jm = min( b.x, b.y ), j = ( 1.0 - smoothstep( 0.0, max( an.x, an.y ), jm - ( uSuJ.x > 0.45 ? 0.0018 : 0.004 ) ) ) * min( 1.0, 0.008 / max( an.x, an.y ) );
    vec2 s = abs( fract( f / uSuJ.xy * 4.0 ) - 0.5 ); float su = ( 1.0 - smoothstep( 0.0, 0.1, 0.5 - max( s.x, s.y ) ) ) * step( 0.03, jm ) * cerca * step( uSuJ.x, 0.45 ); l *= ( 1.0 + ( t - 0.5 ) * 0.13 ) * ( 1.0 - 0.13 * su ) * ( 1.0 - j * ( 0.38 + 0.2 * n3.g ) ) * ( 1.0 - ( 1.0 - smoothstep( 0.0, 0.05, jm ) ) * 0.12 * n2.b ); c *= mix( vec3( 1.018, 1.0, 0.97 ), vec3( 0.985, 1.0, 1.015 ), u );   // baldosa de dieciséis panes
    if ( uSuJ.x > 0.45 ) { vec2 o = v + 7.3 * vec2( t, u ); vec4 a = textureGrad( tSuR, o / 0.9, dFdx( v ) / 0.9, dFdy( v ) / 0.9 ), e = textureGrad( tSuR, o.yx / 0.31, dFdx( v ).yx / 0.31, dFdy( v ).yx / 0.31 ); l *= 1.0 + ( ( a.g - 0.5 ) * 0.16 + ( e.r - 0.5 ) * 0.1 ) * medio; c *= mix( vec3( 1.03, 1.0, 0.95 ), vec3( 0.97, 1.0, 1.04 ), a.b ); suR += ( a.r - 0.5 ) * 0.16 - 0.04 * t + 0.3 * j; }   // cada loseta es otro pedazo de la misma piedra
    if ( u < 0.035 ) l *= 1.0 - 0.5 * smoothstep( 0.35, 0.7, textureGrad( tSuD, v / 1.7 + t, dFdx( v ) / 1.7, dFdy( v ) / 1.7 ).a ) * medio; if ( u > 0.965 ) l *= 0.86; }
#endif
#if SUELO_T > 0
  l += pi * uSuP * medio * 0.8; suN = ( ( q1.xy - 0.5 ) * 1.2 + ( q2.xy - 0.5 ) * g2 * 0.5 ) * uSuP * cerca;
#ifdef SUELO_VIA
  { float h = vSuV.z, x = vSuV.x, y = vSuV.y, ca = h > 2.9 ? abs( abs( x ) - h * 0.5 ) : abs( x ), bo = h - abs( x );   // la calle: rueda gastada en cada mano, goteo al medio, borde comido y grieta a lo largo del medio
#if SUELO_T == 2
    float ru = suRuedas( ca + ( n2.g - 0.5 ) * 0.3, 0.88, 0.42 ); l *= 1.0 + 0.055 * ru * ( 0.6 + 0.8 * n2.b ) - 0.075 * ( 1.0 - smoothstep( 0.1, 0.5, ca + ( n3.g - 0.5 ) * 0.3 ) ) * ( 0.5 + n2.g ); suR -= 0.05 * ru;
    float z = floor( y / 11.0 ), tr = abs( y - ( z + 0.2 + 0.6 * suH( vec2( z, h ) ) ) * 11.0 + ( textureGrad( tSuR, vec2( x / 9.0, z * 0.37 ), vec2( dFdx( x ) / 9.0, 0.0 ), vec2( dFdy( x ) / 9.0, 0.0 ) ).g - 0.5 ) * 1.6 ); l *= 1.0 - 0.24 * ( 1.0 - smoothstep( 0.012, 0.035 + fp, tr ) ) * step( 0.68, suH( vec2( z, h + 3.0 ) ) ) * medio;
    l *= 1.0 - 0.2 * ( 1.0 - smoothstep( 0.008, 0.028 + fp, abs( x + ( n3.g - 0.5 ) * 0.09 ) ) ) * medio; float ga = smoothstep( 0.62, 0.1, bo + ( n3.g - 0.5 ) * 0.7 + ( n2.b - 0.5 ) * 0.4 ) * vSuV.w; c = mix( c, vec3( 0.32, 0.29, 0.23 ), ga * 0.55 ); l += ga * pi * 0.4;
#endif
  }
#else
#if SUELO_T < 3
  { vec2 h = suCamino( p, vec2( 0.985, 0.174 ), 12.0 ), j = suCamino( p, vec2( -0.26, 0.966 ), 17.0 ); float ga = smoothstep( 0.35, 0.7, n1.r * 0.45 + n2.g * 0.55 ) * uSuJ.z, r = max( suRuedas( h.x, 0.92, 0.26 ) * step( 0.45, suH( h.yy + 0.5 ) ), suRuedas( j.x, 0.92, 0.24 ) * step( 0.62, suH( j.yy + 3.5 ) ) ); l *= 1.0 - r * ga * ( SUELO_T == 1 ? 0.2 : 0.13 ) * mix( 0.6, 1.0, medio );   // goma en el piso
#if SUELO_T == 1
    float vh = step( 0.45, suH( h.yy + 0.5 ) ), vj = step( 0.62, suH( j.yy + 3.5 ) ), me2 = max( ( 1.0 - smoothstep( 0.05, 0.6, abs( h.x ) + ( n3.g - 0.5 ) * 0.5 ) ) * vh, ( 1.0 - smoothstep( 0.05, 0.55, abs( j.x ) + ( n3.g - 0.5 ) * 0.5 ) ) * vj ), cer = max( ( 1.0 - smoothstep( 1.4, 4.2, abs( h.x ) ) ) * vh, ( 1.0 - smoothstep( 1.4, 4.2, abs( j.x ) ) ) * vj ) * uSuJ.z; l *= 1.0 - me2 * uSuJ.z * ( 0.06 + 0.16 * n2.g ) - cer * ( 0.02 + 0.07 * n2.b );   // lo que gotea entre las ruedas y el piso opaco de donde se pasa siempre
    vec2 ce = floor( p / 4.7 ), f = fract( p / 4.7 ) - 0.32 - 0.36 * vec2( suH( ce + 61.0 ), suH( ce + 67.0 ) ); float ma = suH( ce + 71.0 ), ra = 0.05 + 0.12 * suH( ce + 73.0 ), dm = length( f * vec2( 1.0, 0.75 + 0.7 * ma ) ) + ( n3.g - 0.5 ) * 0.1 + ( n3.b - 0.5 ) * 0.05, op = ma < 0.12 + 0.5 * cer ? 1.0 - smoothstep( ra * 0.15, ra, dm ) : 0.0; l *= 1.0 - 0.24 * op; suR -= 0.12 * op;   // manchones de aceite viejo, de borde blando, donde más se pasa
#endif
  }
#endif
#endif
  // goteo de aceite: una mancha chica en algunas celdas, y lo mojado grande y apenas
  { vec2 ce = floor( p / 3.4 ), f = fract( p / 3.4 ), o = 0.3 + 0.4 * vec2( suH( ce + 1.0 ), suH( ce + 2.0 ) ); float t = suH( ce ), r = 0.035 + 0.11 * suH( ce + 4.0 ), d = length( ( f - o ) * vec2( 1.0, 1.0 + 0.6 * t ) ) + ( n3.g - 0.5 ) * 0.09, m = t < 0.2 * uSuJ.z ? 1.0 - smoothstep( r * 0.45, r, d ) : 0.0; l *= ( 1.0 - 0.27 * m * mix( 0.4, 1.0, medio ) ) * ( 1.0 - mo * 0.1 * uSuJ.z ); suR -= m * 0.28 + mo * 0.12; }
#endif
#endif
  diffuseColor.rgb = c * max( l, 0.12 ) * paNube( tSuR, p, uNu );
#ifdef SUELO_HIERBA
  diffuseColor.rgb = paNoche( diffuseColor.rgb, uLuz.f1.w );
#endif
  }`;
const MT = new Map();
export function suelo3d(k, o = {}, escala = 1) { const q = S[k]; if (!q) return null; const { via, tinte, ...oo } = o, key = k + JSON.stringify(o) + escala; let m = MT.get(key); if (m) return m; const hierba = !!q.hierba, ce = hierba ? texturaPiso('cesped') : null, t = q.t ?? -1, u = { tSuR: { value: ruido() }, uNu: NUBE, uSuA: { value: tono(q.a) }, uSuB: { value: tono(q.b) }, uSuM: { value: new THREE.Vector4(...q.m) }, uSuP: { value: q.piedra || 0 }, uSuJ: { value: new THREE.Vector4((q.junta || [1])[0] * escala, (q.junta || [1, 1])[1] * escala, q.uso || 0, q.hierba || 0) }, ...(hierba ? { tSuC: { value: ce.t }, uSuK: ce.media, uCa: CAMPO } : { tSuD: { value: texturaPiso('piso').t }, ...(t ? {} : { uVeA: { value: tono(q.va || q.a) }, uVeB: { value: tono(q.vb || q.b) }, uSurco: { value: q.va ? 0.75 : 0 } }) }) }, V = !!via || t === 3;
  if (tinte) { const c = tono(tinte), d = tono(q.a), a = [c.r / d.r, c.g / d.g, c.b / d.b]; for (const v of [u.uSuA.value, u.uSuB.value]) v.setRGB(v.r * a[0], v.g * a[1], v.b * a[2]); }
  m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: q.r, metalness: 0, ...oo }); m.roughness = q.r; m.defines = { ...m.defines, ...(hierba ? { SUELO_HIERBA: 1, ...(q.campo ? { SUELO_CAMPO: 1 } : {}) } : { SUELO_T: t, ...(t ? {} : { SUELO_FLOJO: 1 }), SU_ESC: t === 2 ? '1.15' : t === 0 ? '1.45' : '1.9' }), ...(V ? { SUELO_VIA: 1 } : {}) };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSuW;\n#ifdef SUELO_VIA\nattribute vec4 aVia; varying vec4 vSuV;\n#endif\n#ifdef SUELO_FLOJO\nvarying vec2 vSur;\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\nvSuW = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;\n#ifdef SUELO_VIA\nvSuV = aVia;\n#endif\n#ifdef SUELO_FLOJO\nvSur = uv;\n#endif'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FS + (hierba ? ' uniform sampler2D tSuC; uniform float uSuK; uniform vec4 uCa;' : '')).replace('#include <map_fragment>', MAPA)
    .replace('#include <lights_fragment_end>', hierba ? '#include <lights_fragment_end>\nluCont *= mix( 0.3, 1.0, smoothstep( 14.0, 34.0, length( vViewPosition ) ) );' : '#include <lights_fragment_end>').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + suR, 0.16, 1.0 );').replace('#include <normal_fragment_maps>', hierba ? '#include <normal_fragment_maps>' : '#include <normal_fragment_maps>\nnormal = normalize( normal + ( viewMatrix * vec4( suN.x, 0.0, suN.y, 0.0 ) ).xyz );'); };
  m.customProgramCacheKey = () => 'suelo14' + (hierba ? q.campo ? 'c' : 'h' : t) + (V ? 'v' : ''); m.name = 'suelo:' + k; m.userData.suelo3d = k; m.userData.alb = mediaSuelo(k); if (q.brilla) pisoReal(m); MT.set(key, m); return m; }

// ---------- el encuentro de dos suelos ----------
// Una franja sobre el borde. Contra lo verde, los dos se meten uno en el otro: manchones de tierra hacia el pasto y pasto hacia la tierra, con el mismo dibujo
// de cada suelo (no se nota dónde empieza la franja) y matas de verdad encima. Contra otro piso duro, apenas una línea de suciedad.
const DURO = new Set(['hormigon', 'calzada', 'asfalto', 'adoquin', 'calle', 'vereda']), MB = new Map();
function matBorde(k0) { if (MB.has(k0)) return MB.get(k0); const k = parecido(k0), q = { ...(S[DURO.has(k) ? 'tierra' : k] || S.tierra), ...(k !== k0 && !DURO.has(k) ? { a: tinteDe(k0), b: tinteDe(k0) } : {}) }, g = S.pasto, ce = texturaPiso('cesped'), u = { tSuR: { value: ruido() }, uNu: NUBE, tSuD: { value: texturaPiso('piso').t }, tSuC: { value: ce.t }, uSuK: ce.media, uSuA: { value: tono(q.a) }, uSuB: { value: tono(q.b) }, uGA: { value: tono(g.a) }, uGB: { value: tono(g.b) } };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.97, transparent: true, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });   // la transparencia de la imagen es de la sombra de contacto (sombreado.js): si la franja la pisa, el escalón entre los dos suelos sale como una raya oscura
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; varying vec3 vB; varying vec2 vSuW;').replace('#include <project_vertex>', '#include <project_vertex>\nvB = aB; vSuW = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying vec2 vSuW; uniform sampler2D tSuR, tSuD, tSuC; uniform float uSuK, uNu; uniform vec3 uSuA, uSuB, uGA, uGB;' + CESPED).replace('#include <map_fragment>', `{ vec2 p = vSuW; mat2 g1 = mat2( 0.8, -0.6, 0.6, 0.8 ); float fp = max( length( dFdx( p ) ), length( dFdy( p ) ) ); vec4 n0 = texture2D( tSuR, p / 233.0 ), n1 = texture2D( tSuR, g1 * p / 71.0 ), n2 = paGrano( tSuR, p, fp ), n3 = texture2D( tSuR, g1 * p / 3.7 );
      // los dos suelos, enteros y antes de cualquier condicional: adentro, en el límite, la placa lee un nivel cualquiera y quedaban puntos negros
      float gr = n0.b * 0.6 + n1.b * 0.4; vec3 pasto = paNoche( paPiso( tSuR, tSuC, uSuK, p, uGA, uGB, fp, n2, n3, vec3( 0.1, 0.0, 1.0 ) ), uLuz.f1.w ), piso = mix( uSuA, uSuB, smoothstep( 0.3, 0.75, gr * 0.55 + n2.b * 0.45 ) * 0.7 ) * ( 1.0 + ( gr - 0.5 ) * 0.1 + ( n1.g * 0.4 + n2.g * 0.6 - 0.5 ) * 0.14 + ( texture2D( tSuD, p / 1.45 ).b - 0.5 ) * 0.5 * ( 1.0 - smoothstep( 0.05, 0.3, fp ) ) );
      // un solo límite, ondulado y desflecado: de un lado pasto, del otro el piso. De lejos ya no se ven las matas que lo tapan y los dos se funden de a poco
      float adentro = step( vB.x, 0.0 ), am = vB.z > 3.5 ? 0.1 : 1.0, le = am * smoothstep( 8.0, 45.0, length( vViewPosition ) ), e = paBorde( tSuR, p, vB.x, am ) + am * 0.7 * ( texture2D( tSuR, p / 0.83 ).r - 0.5 ), an = 0.03 + 0.05 * am + fp + 0.6 * le, pa = smoothstep( - an, an, e ), fin = 1.0 - smoothstep( 0.82, 1.0, vB.y );
      if ( vB.z < 2.0 ) { diffuseColor = vec4( piso * 0.82, vB.z * smoothstep( 0.0, 0.42, 1.16 - vB.y - n3.g * 0.75 ) ); }   // contra otro piso duro, suciedad
      else if ( abs( vB.x ) < 0.025 + fp ) diffuseColor = vec4( mix( piso, pasto, pa ), 1.0 );   // justo en el canto, los dos
      else diffuseColor = vec4( mix( piso, pasto, adentro ), fin * mix( 1.0 - pa, pa, adentro ) );
      diffuseColor.rgb *= ( 1.0 - 0.24 * ( 1.0 - le ) * ( 1.0 - smoothstep( 0.0, 0.3, abs( e ) ) ) * step( 2.0, vB.z ) ) * paNube( tSuR, p, uNu ); }`); }; m.customProgramCacheKey = () => 'borde9'; m.userData.junta = true; MB.set(k0, m); return m; }
// pts: el contorno (o una línea abierta con lado = hacia dónde queda «afuera», 1 o -1). afuera(x, z) dice qué hay del otro lado. k: qué suelo es este
export function ribete(g, pts, y, afuera, k, lado = 0) { const n = pts.length, abierta = !!lado; if (n < (abierta ? 2 : 3)) return null; let s = lado; if (!abierta) { let A = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } s = A > 0 ? 1 : -1; } const P = [], B = [], I = [], dk = DURO.has(parecido(k));
  for (let i = 0; i < (abierta ? n - 1 : n); i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = s * dz, nz = -s * dx, m = Math.max(1, Math.ceil(l / 4));   // nx, nz: hacia afuera
    let ant = -1; for (let j = 0; j <= m; j++) { const t = l * j / m, x = a[0] + dx * t, z = a[1] + dz * t, q = afuera ? afuera(x + nx * 0.8 + dx * (j ? -0.05 : 0.05), z + nz * 0.8 + dz * (j ? -0.05 : 0.05)) : 'pasto', du = DURO.has(q), ig = q === k || q === null, ve = !du && !ig && q !== 'tierra', w = ig ? 0 : du ? 0.16 : dk ? 0.3 : 1.35, wa = ig ? 0 : du ? 0.12 : ve ? dk ? 0.3 : 1.15 : 0.6, op = ig ? 0 : du ? 0.45 : 1, h = P.length / 3; P.push(x + nx * w, y, z + nz * w, x, y, z, x - nx * wa, y, z - nz * wa); const co = ve ? dk ? 4 : 3 : op; B.push(w, 1, co, 0, 0, co, -wa, 1, co); if (ant >= 0) for (const [p, r] of [[0, 1], [1, 2]]) I.push(ant + p, ant + r, h + p, ant + r, h + r, h + p); ant = h; } }
  if (!I.length) return null; if (s < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); q.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3)); q.setIndex(I);
  const o = new THREE.Mesh(q, matBorde(k)); o.receiveShadow = true; o.renderOrder = 1; o.userData.noChoca = o.userData.noPica = true; o.raycast = () => {}; g.add(o); return o; }

// ---------- la chacra ----------
// La malla de un cultivo. Adentro, las hileras siguen el lado más largo; alrededor va la cabecera, doce metros con las hileras a lo largo de cada borde, como queda donde
// el tractor da la vuelta. Cada punto lleva el rumbo de su hilera y a cuántos metros está el borde. Acostada (x, -z), como las demás superficies antes de apoyarlas
export function chacra(pts, huecos) { const n = pts.length, W = 12, L = pts.map((a, i) => { const b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { l, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }), ru = L.reduce((m, q) => q.l > m.l ? q : m).a, area2 = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), A = area2(pts), s = A > 0 ? 1 : -1;
  // el contorno de adentro: cada lado se corre W metros. Si el terreno es angosto o muy quebrado no entra y queda sin cabecera
  const D = pts.map((p, i) => { const e = L[(i + n - 1) % n], f = L[i], k = 1 + e.dx * f.dx + e.dz * f.dz; return k < 0.35 ? null : [p[0] - s * (e.dz + f.dz) / k * W, p[1] + s * (e.dx + f.dx) / k * W]; }), va = !(huecos && huecos.length) && D.every(Boolean) && area2(D) * s > Math.abs(A) * 0.2 && D.every((d, i) => { const e = D[(i + 1) % n]; return (e[0] - d[0]) * L[i].dx + (e[1] - d[1]) * L[i].dz > 1; });
  const V = p => new THREE.Vector2(p[0], -p[1]); if (!va) { const f = new THREE.Shape(pts.map(V)); for (const h of huecos || []) if (h.length > 2) f.holes.push(new THREE.Path(h.map(V))); const g = new THREE.ShapeGeometry(f), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, ru, 99); return g; }
  const P = [], U = [], I = [], pon = (p, a, d) => { P.push(p[0], -p[1], 0); U.push(a, d); return P.length / 3 - 1; }, tri = (a, b, c) => { const o = (P[b * 3] - P[a * 3]) * (P[c * 3 + 1] - P[a * 3 + 1]) - (P[c * 3] - P[a * 3]) * (P[b * 3 + 1] - P[a * 3 + 1]); o > 0 ? I.push(a, b, c) : I.push(a, c, b); };
  pts.forEach((p, i) => { const j = (i + 1) % n, a = pon(p, L[i].a, 0), b = pon(pts[j], L[i].a, 0), c = pon(D[j], L[i].a, W), d = pon(D[i], L[i].a, W); tri(a, b, c); tri(a, c, d); }); const B = D.map(p => pon(p, ru, 99)); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(D.map(V), [])) tri(B[a], B[b], B[c]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
