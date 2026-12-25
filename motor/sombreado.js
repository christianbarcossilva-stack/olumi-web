// Motor común (beta) · cómo recibe la luz cada material (22/12). Se engancha en los trozos de shader de three.js, así vale para todos los materiales sin tocarlos.
// Adentro de un ambiente, la luz pareja y el reflejo del cielo se cambian por lo que calculó luz.js con rayos: las sondas (la luz que hay en el aire, con
// su dirección), los mapas del piso, el cielorraso y las paredes, y el reflejo del propio lugar. Afuera queda todo como estaba.
// LUZ es uno solo y lo comparten todos los materiales: three copia los valores de cada material, pero un objeto común lo pasa tal cual.
import * as THREE from 'three';
import { CAMBIAN } from './campo.js?v=3';

const punto = (T, d, ...m) => { const t = new T(d, ...m); t.format = THREE.RGBAFormat; t.type = THREE.FloatType; t.needsUpdate = true; return t; };
const cubo0 = () => { const c = document.createElement('canvas'); c.width = c.height = 1; const t = new THREE.CubeTexture([c, c, c, c, c, c]); t.needsUpdate = true; return t; };
// sh: sondas (3 bloques por ambiente) · tabla: los datos de cada página, ambiente y pared · mapa: de qué ambiente es cada cuadro del piso · sup: los mapas de superficies
// m: esquina del mapa (x, z), cuadros por metro · g: hacia dónde va derecho el mapa (coseno y seno: el de las paredes) · k: cuadros a lo ancho y a lo alto, ambiente donde está la cámara, cuánto pesa el reflejo del lugar
// c0, c1: caja del ambiente de la cámara (en sus ejes); en w, lo más que puede reflejar de día una ventana y cuánto brillan las lámparas · c2: desde dónde se sacó el reflejo, y el último nivel del cubo
// s: x = cuánto se ve lo de afuera cuando la cámara está adentro (la cámara abre para el ambiente; por la ventana queda claro, no quemado) · y, z, w = el tinte de lo de adentro visto desde afuera (de noche, más claro y cálido: la oficina prendida contra la calle oscura)
// pl: con la obra cortada (vistas.js), el plano del corte: lo que quedó del lado que se saca está al aire libre
// fa: de noche, afuera, lo que alumbran los faroles, los portones y las ventanas prendidas (arriba cuánto, abajo desde dónde) · f0, f1: su esquina, cuadros por metro, tamaño y pisos
export const LUZ = { sh: punto(THREE.Data3DTexture, new Float32Array(4), 1, 1, 1), tabla: punto(THREE.DataTexture, new Float32Array(4), 1, 1), mapa: punto(THREE.DataTexture, new Float32Array(4), 1, 1), sup: punto(THREE.DataTexture, new Float32Array(4), 1, 1), cubo: cubo0(), fa: punto(THREE.Data3DTexture, new Float32Array(4), 1, 1, 1),
  m: new THREE.Vector4(0, 0, 1, 0), g: new THREE.Vector2(1, 0), k: new THREE.Vector4(0, 0, 0, 0), c0: new THREE.Vector4(), c1: new THREE.Vector4(), c2: new THREE.Vector4(), f0: new THREE.Vector4(0, 0, 1, 0), f1: new THREE.Vector4(1, 1, 0, 0), s: new THREE.Vector4(1, 1, 1, 1), pl: new THREE.Vector4(0, 0, 0, 1) };
for (const n of ['standard', 'physical', 'lambert', 'phong', 'toon']) THREE.ShaderLib[n].uniforms.uLuz = { value: LUZ };
const C = THREE.ShaderChunk;
export const PAG = 64;   // cuadros de cada página del mapa

// en qué ambiente cae un punto: lo usan todos los materiales y la cuadrícula de editar (maqueta.js)
export const DONDE = `
struct LuzAdentro { sampler3D sh; sampler2D tabla; sampler2D mapa; sampler2D sup; samplerCube cubo; sampler3D fa; vec4 m; vec2 g; vec4 k; vec4 c0; vec4 c1; vec4 c2; vec4 f0; vec4 f1; vec4 s; vec4 pl; };
uniform LuzAdentro uLuz;
vec4 luCuadro( ivec2 i, float y ) { ivec2 g = i / ${PAG}; vec4 P = texelFetch( uLuz.mapa, g, 0 );
  for ( int j = 0; j < 4; j ++ ) { float q = P[ j ]; if ( q < 0.5 ) break; vec4 h = texelFetch( uLuz.tabla, ivec2( 0, int( q ) ), 0 ); if ( y > h.x && y < h.y ) { vec4 z = texelFetch( uLuz.mapa, ivec2( h.zw ) + i - g * ${PAG}, 0 ); if ( z.x > 0.5 ) return z; } }
  return vec4( 0.0 ); }
// de qué ambiente es un punto (y qué paredes tiene cerca): fila de la tabla, o 0 si está afuera
vec4 luDonde( vec3 p, vec3 n ) { vec2 o = p.xz + n.xz * 0.06, c = ( vec2( dot( o, uLuz.g ), o.y * uLuz.g.x - o.x * uLuz.g.y ) - uLuz.m.xy ) * uLuz.m.z; if ( dot( uLuz.pl.xyz, p ) + uLuz.pl.w < 0.0 || c.x < 0.0 || c.y < 0.0 || c.x >= uLuz.k.x || c.y >= uLuz.k.y ) return vec4( 0.0 );
  float y = p.y + n.y * 0.05; vec4 z = luCuadro( ivec2( c ), y );
  // en el piso, el borde entre dos ambientes que separa una pared en diagonal: manda lo que más pesa alrededor, y no se le ven los cuadros
  if ( n.y > 0.9 && ( z.y > 0.5 || z.x < 0.5 && texelFetch( uLuz.mapa, ivec2( c ) / ${PAG}, 0 ).x > 0.5 ) ) { vec2 e = c - 0.5, f = fract( e ); ivec2 i = ivec2( e ); vec4 A = luCuadro( i, y ), B = luCuadro( i + ivec2( 1, 0 ), y ), D = luCuadro( i + ivec2( 0, 1 ), y ), E = luCuadro( i + 1, y );
    vec4 q = vec4( A.x, B.x, D.x, E.x ), w = vec4( ( 1.0 - f.x ) * ( 1.0 - f.y ), f.x * ( 1.0 - f.y ), ( 1.0 - f.x ) * f.y, f.x * f.y ); float m = dot( w, vec4( equal( q, vec4( z.x ) ) ) ); vec4 t = z;
    for ( int j = 0; j < 4; j ++ ) if ( q[ j ] != z.x ) { float k = dot( w, vec4( equal( q, vec4( q[ j ] ) ) ) ); if ( k > m ) { m = k; t = j == 0 ? A : j == 1 ? B : j == 2 ? D : E; } } z = t; }
  return z.x > 0.5 && n.y > 0.5 && p.y > texelFetch( uLuz.tabla, ivec2( 5, int( z.x ) ), 0 ).w - 0.02 ? vec4( 0.0 ) : z; }   // el canto de arriba de una pared es de afuera
`;
// lo dibujado que no es luz (lo que cubre una cámara, una guía, una línea) va con sus colores: con la cámara adentro, que abre más, tampoco se quema. Lo que lleva imagen (pantallas) queda como está
for (const n of ['basic', 'dashed']) { const S = THREE.ShaderLib[n]; S.uniforms.uLuz = { value: LUZ }; if (!S.fragmentShader.includes('#include <opaque_fragment>')) console.warn('[motor] la librería cambió: revisar los colores planos'); S.fragmentShader = S.fragmentShader.replace('void main() {', DONDE + 'void main() {').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifndef USE_MAP\ngl_FragColor.rgb *= uLuz.s.x;\n#endif'); }
C.lights_pars_begin += DONDE + `
vec3 luA, luX, luY, luZ;   // la luz en un punto del aire: pareja y hacia cada lado
vec3 luFuera = vec3( 1.0 );   // lo de afuera visto desde adentro, y al revés
float luCont = 1.0;   // cuánto se nota la sombra de contacto: menos donde el mapa de la superficie ya la trae
void luLeer( int f, vec3 p, vec3 n ) { vec4 a = texelFetch( uLuz.tabla, ivec2( 0, f ), 0 ), b = texelFetch( uLuz.tabla, ivec2( 1, f ), 0 ), c = texelFetch( uLuz.tabla, ivec2( 2, f ), 0 ), d = texelFetch( uLuz.tabla, ivec2( 3, f ), 0 );
  vec3 q = p + n * d.w, g = clamp( vec3( q.x * a.x + q.z * a.y - a.z, q.z * a.x - q.x * a.y - a.w, q.y - b.w ) * b.xyz, vec3( 0.0 ), c.xyz - 1.0 ) + 0.5 + d.xyz, t = 1.0 / vec3( textureSize( uLuz.sh, 0 ) ); g *= t; float s = c.z * t.z;
  vec4 A = textureLod( uLuz.sh, g, 0.0 ), B = textureLod( uLuz.sh, g + vec3( 0.0, 0.0, s ), 0.0 ), D = textureLod( uLuz.sh, g + vec3( 0.0, 0.0, 2.0 * s ), 0.0 ); luA = A.rgb; luX = vec3( A.a, B.rg ); luY = vec3( B.ba, D.r ); luZ = D.gba; }
// cuánta luz recibe una cara que mira hacia n (con la corrección de «ZH3», Roughton y otros 2024: más contraste donde la luz viene de un lado)
vec3 luRecibe( vec3 n ) { const vec3 L = vec3( 0.2126, 0.7152, 0.0722 ); vec3 e = luA + luX * n.x + luY * n.y + luZ * n.z, j = vec3( dot( luX, L ), dot( luY, L ), dot( luZ, L ) ); float m = length( j );
  if ( m > 1e-5 ) { j /= m; vec3 r = min( abs( luX * j.x + luY * j.y + luZ * j.z ) / max( luA, vec3( 1e-5 ) ) * 0.866025, vec3( 1.73205 ) ); float f = dot( j, n ); e += 0.279509 * luA * ( 0.08 * r + 0.6 * r * r ) * ( 3.0 * f * f - 1.0 ); }
  return max( e, vec3( 0.0 ) ); }
// el mapa de la superficie que toca un punto: piso, cielorraso o una de las paredes que tiene cerca (a = 0 si no es ninguna)
vec4 luMapa( vec4 w, vec3 p, vec3 n ) { int f = int( w.x ); vec2 q, r, o; float u;
  if ( abs( n.y ) > 0.9 ) { vec4 a = texelFetch( uLuz.tabla, ivec2( 0, f ), 0 ), e = texelFetch( uLuz.tabla, ivec2( n.y > 0.0 ? 4 : 5, f ), 0 ), g = texelFetch( uLuz.tabla, ivec2( 6, f ), 0 ); if ( e.z <= 0.0 || abs( p.y - e.w ) > ( n.y > 0.0 ? 0.03 : 0.045 ) ) return vec4( 0.0 );
    q = ( vec2( p.x * a.x + p.z * a.y, p.z * a.x - p.x * a.y ) - g.zw ) * e.z; r = g.xy; o = e.xy; }
  else { bool hay = false; for ( int i = 1; i < 4; i ++ ) { int s = int( w[ i ] ); if ( s < 1 ) break; vec4 b = texelFetch( uLuz.tabla, ivec2( 1, s ), 0 ); if ( dot( n.xz, b.xy ) < 0.97 ) continue; vec4 a = texelFetch( uLuz.tabla, ivec2( 0, s ), 0 ); vec2 d = p.xz - a.xy; if ( abs( dot( d, b.xy ) ) > 0.045 ) continue; float l = dot( d, a.zw ); vec4 e = texelFetch( uLuz.tabla, ivec2( 2, s ), 0 ); if ( l < - 0.12 || l > e.w + 0.12 || p.y < b.z - 0.1 || p.y > b.w + 0.1 ) continue; q = vec2( l, p.y - b.z ) * e.z; r = texelFetch( uLuz.tabla, ivec2( 3, s ), 0 ).xy; o = e.xy; hay = true; break; }
    if ( ! hay ) return vec4( 0.0 ); }
  // el mapa tiene un punto cada diez o doce centímetros: leído con una curva suave (B-spline cúbica, en cuatro lecturas) no se le ve la cuadrícula en el borde de una sombra o de la luz de un panel
  { vec2 p = q - 0.5, f = fract( p ), i = p - f, f2 = f * f, f3 = f2 * f, w0 = ( 1.0 - 3.0 * f + 3.0 * f2 - f3 ) / 6.0, w1 = ( 3.0 * f3 - 6.0 * f2 + 4.0 ) / 6.0, g = w0 + w1, a = i - 0.5 + w1 / g, b = i + 1.5 + f3 / 6.0 / ( 1.0 - g ), z = 1.0 / vec2( textureSize( uLuz.sup, 0 ) ); a = ( clamp( a, vec2( 0.5 ), r - 0.5 ) + o ) * z; b = ( clamp( b, vec2( 0.5 ), r - 0.5 ) + o ) * z;
  return mix( mix( textureLod( uLuz.sup, b, 0.0 ), textureLod( uLuz.sup, vec2( a.x, b.y ), 0.0 ), g.x ), mix( textureLod( uLuz.sup, vec2( b.x, a.y ), 0.0 ), textureLod( uLuz.sup, a, 0.0 ), g.x ), g.y ); } }
// lo que refleja una superficie adentro: el cubo del ambiente de la cámara, corregido para que cada cosa quede en su lugar; en los otros, la luz del aire
vec3 luRefleja( int f, vec3 p, vec3 r, float ru, float tope ) { vec3 s = max( luA * 0.3183 + ( luX * r.x + luY * r.y + luZ * r.z ) * 0.4775, luA * 0.04 );
  if ( uLuz.k.w > 0.0 && f == int( uLuz.k.z ) ) { vec4 a = texelFetch( uLuz.tabla, ivec2( 0, f ), 0 ); vec3 P = vec3( p.x * a.x + p.z * a.y, p.y, p.z * a.x - p.x * a.y ), R = vec3( r.x * a.x + r.z * a.y, r.y, r.z * a.x - r.x * a.y ); R += vec3( equal( R, vec3( 0.0 ) ) ) * 1e-5;
    vec3 t = max( ( uLuz.c0.xyz - P ) / R, ( uLuz.c1.xyz - P ) / R ); float d = min( min( t.x, t.y ), t.z ); vec3 q = P + R * max( d, 0.0 ) - uLuz.c2.xyz; q = vec3( q.x * a.x - q.z * a.y, q.y, q.x * a.y + q.z * a.x );
    float k = 1.0 - ru; vec3 c;
#if ! defined( OPAQUE ) && defined( STANDARD )
    // en un vidrio limpio una lámpara se refleja nítida, sin la aureola que le deja el cubo desenfocado: se recorta donde brilla más de un tercio de lo suyo (c1.w), y lo demás queda bajo.
    // tope: de día, en una ventana, lo de afuera es mucho más fuerte y el reflejo de adentro no pasa del tono de una pared: la lámpara no se ve
    if ( ru < 0.16 ) { float l = uLuz.c1.w; c = min( textureLod( uLuz.cubo, q, 0.0 ).rgb, vec3( tope > 0.0 ? tope : l > 0.0 ? l * ( uLuz.c0.w > 0.0 ? 0.1 : 0.04 ) : 1e3 ) ); if ( l > 0.0 && tope <= 0.0 ) { vec3 b = textureLod( uLuz.cubo, q, 0.5 ).rgb; float m = max( b.r, max( b.g, b.b ) ) / l; c = mix( c, b / max( m, 1e-3 ), smoothstep( 0.2, 0.45, m ) ); } } else
#endif
    c = textureLod( uLuz.cubo, q, uLuz.c2.w * ( 1.0 - k * k ) ).rgb;
    s = mix( s, c, uLuz.k.w ); }
  return s; }
// los faroles: la luz que llega a un punto de afuera (la cantidad y de dónde viene en promedio están en una grilla: cuesta lo mismo uno que cien)
vec3 luFarol( vec3 p, vec3 n ) { vec3 g = vec3( ( p.xz - uLuz.f0.xy ) * uLuz.f0.z, 0.5 + sqrt( clamp( p.y * uLuz.f0.w, 0.0, 1.0 ) ) * ( uLuz.f1.z - 1.0 ) ), t = 1.0 / vec3( uLuz.f1.xy, uLuz.f1.z * 2.0 ); if ( any( lessThan( g.xy, vec2( 0.5 ) ) ) || any( greaterThan( g.xy, uLuz.f1.xy - 0.5 ) ) ) return vec3( 0.0 );
  vec3 a = textureLod( uLuz.fa, g * t, 0.0 ).rgb, d = textureLod( uLuz.fa, ( g + vec3( 0.0, 0.0, uLuz.f1.z ) ) * t, 0.0 ).xyz; return a * ( max( dot( n, d ), 0.0 ) + ( 1.0 - length( d ) ) * 0.05 ); }
`;
C.lights_fragment_maps += `
#if defined( RE_IndirectDiffuse )
{ float luQ = 0.0; vec3 luP = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz, luG = normalize( ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).xyz ), luN = normalize( ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz ); vec4 luW = luDonde( luP, luG );
#if ! defined( OPAQUE ) && defined( STANDARD ) && ! defined( USE_MAP )
  if ( luW.x < 0.5 && material.roughness < 0.16 ) luW = luDonde( luP + luG * 0.16, luG );   // el vidrio de una ventana va en el medio de la pared: refleja el ambiente de su lado
#endif
  luFuera = vec3( uLuz.s.x );
  if ( luW.x > 0.5 ) { vec4 luT = texelFetch( uLuz.tabla, ivec2( 7, int( luW.x ) ), 0 );   // x: cuánto toma el tinte de noche · y: cuánto se tapa la luna (con las luces prendidas no se nota) · z: cuánto se levanta su luz (con la obra cortada) · w: cuánto se levanta el cielorraso
    luFuera = mix( vec3( 1.0 ), uLuz.s.yzw, luT.x ); reflectedLight.directDiffuse *= 1.0 - luT.y; reflectedLight.directSpecular *= 1.0 - luT.y; int luF = int( luW.x ); luLeer( luF, luP, luG ); luQ = texelFetch( uLuz.tabla, ivec2( 2, luF ), 0 ).w; vec3 luE = luRecibe( luN ); vec4 luM = luMapa( luW, luP, luG );
    if ( luM.a > 0.0 ) luE = mix( luE, luM.rgb * clamp( luE / max( luRecibe( luG ), vec3( 1e-4 ) ), vec3( 0.4 ), vec3( 1.8 ) ), luM.a ), luCont = 1.0 - ( luG.y > 0.9 ? 0.15 : 0.5 ) * luM.a * luQ;   // en el piso queda casi entera: es lo que apoya cada pata
    if ( luG.y < - 0.9 ) { const vec3 L = vec3( 0.2126, 0.7152, 0.0722 ); luE = mix( luA * dot( luE, L ) / max( dot( luA, L ), 1e-5 ), luE, 0.5 ) * luT.w; }   // el cielorraso recibe solo rebote: se levanta para que un techo blanco se vea blanco, y se tiñe a medias con el piso y a medias con la luz del ambiente, como las paredes
    irradiance = mix( irradiance, luE * luT.z, luQ );
#if defined( RE_IndirectSpecular )
    vec3 luR = normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, pow4( material.roughness ) ) ); float luTo = 0.0;
#if ! defined( OPAQUE ) && defined( STANDARD ) && ! defined( USE_MAP )
    if ( uLuz.c0.w > 0.0 && material.roughness < 0.16 && luDonde( luP - luG * 0.3, luG ).x < 0.5 ) luTo = uLuz.c0.w;   // de día, en una ventana, lo de afuera es mucho más fuerte que cualquier lámpara
#endif
    radiance = mix( radiance, luRefleja( luF, luP, normalize( ( vec4( luR, 0.0 ) * viewMatrix ).xyz ), material.roughness, luTo ) * luT.z, luQ );
#endif
  }
  if ( uLuz.f1.w > 0.5 && luQ < 0.99 ) irradiance += luFarol( luP, luN ) * ( 1.0 - luQ ); }
#endif
`;

// ---------- el sol: cuatro cajas de sombra, una adentro de la otra ----------
// La más chica rodea lo que se mira, con puntos de pocos milímetros; cada una de afuera cubre más y es más gruesa. Cada punto usa la más chica que lo
// contiene y en el borde se funde con la siguiente. (three trae dos, repartidas por profundidad: sirven para caminar, no para mirar de arriba.)
// Rehacer una sombra es dibujar todo de nuevo: solo se hace si cambió algo, de a una caja por cuadro y las de lejos menos seguido (elige, revisa). Con la vista bien de lejos,
// recién cuando un camión que anda a 6 m por segundo recorre una casilla: antes no se nota.
// Lo que está andando (un camión, gente que camina, una puerta que se abre) no hace rehacer lo demás: la sombra de lo quieto queda guardada en una copia aparte
// (fija) y encima se dibuja, cada vez, solo lo que anda. Cuando se queda quieto pasa a la guardada.
// Cada cosa hace sombra con sus dos caras: así no se cuela una línea de sol al pie de las paredes. El corrimiento va por la cara (cuanto más de costado le da
// el sol, más) y casi nada en profundidad, que es lo que despega la sombra de lo que la hace.
const V3 = () => new THREE.Vector3(), AX = V3(), AY = V3(), CE = V3(), SF = new THREE.Sphere(), CAJAS = [1, 2.7, 7.5, 24], ESPERA = [0, 80, 240, 600], ESPERA_CEL = [50, 200, 500, 1200], TURNO = [0, 1, 0, 2, 0, 1, 0, 3];
// Lo que no llega a un punto no se dibuja: de lejos, un parque tiene miles de cosas más chicas que eso (los equipos adentro de un rack, una manija, una ceja) y cada una era un
// pedido a la placa. PUNTO: el ojo y cuántos puntos de la pantalla mide un metro visto a un metro (lo pone nucleo.js mientras dibuja la escena; en cero no se mira). En una caja de sombra, lo que vale es el tamaño de su casilla (paso)
export const PUNTO = { ojo: V3(), k: 0, orto: false };
{ const F = THREE.Frustum.prototype, entra = F.intersectsObject; F.intersectsObject = function (o) { if (o._soloSombra) return false; if (o._entero) return true; if (!entra.call(this, o)) return false; if (!PUNTO.k) return true; SF.copy(o.boundingSphere || o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    return SF.radius * PUNTO.k > (PUNTO.orto ? 0.5 : 0.5 * SF.center.distanceTo(PUNTO.ojo)); }; }
Object.defineProperty(THREE.Material.prototype, 'shadowSide', { get() { return this._caraSombra ?? THREE.DoubleSide; }, set(v) { this._caraSombra = v; }, configurable: true });
// cámaras y antenas cambian de tamaño con la distancia (CAMBIAN, campo.js): su sombra es un punto y no vale rehacer las demás por ellas
// la librería le pasa a la sombra la textura de cada material aunque no recorte nada: era un programa más por cada combinación, y leer una textura al divino botón. El pelo y la ropa calada de la gente hacen sombra llena
THREE.Object3D.prototype.onBeforeShadow = function (r, o, c, s, g, m) { if (o.isSkinnedMesh) m.alphaTest = 0; if (!m.alphaTest) m.map = m.alphaMap = null; };
// lo que en una caja no llega a media casilla de la sombra no se manda. que: 0 = todo, 1 = lo quieto, 2 = lo que anda
function haceSombra(o) { if (this.que) { const a = (o.userData.sombra || o)._anda === true; if (a !== (this.que === 2)) return false; } if (o._entero) return true; if (o.isSkinnedMesh) { SF.center.setFromMatrixPosition(o.matrixWorld); SF.radius = 2; return this.intersectsSphere(SF); } let s = o.boundingSphere; if (s === undefined) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); s = g.boundingSphere; } else if (s === null) { o.computeBoundingSphere(); s = o.boundingSphere; } SF.copy(s).applyMatrix4(o.matrixWorld); return SF.radius > this.paso * 0.5 && this.intersectsSphere(SF); }
// la pose de una persona cuenta como otra recién cuando algún hueso se corrió más de tres centímetros: respirar no rehace la sombra, caminar o mover un brazo sí. Se mira una vez por esqueleto
function poseDe(sk, g) { if (sk._sg === g) return sk._ver; sk._sg = g; const B = sk.bones, L = sk._ref || (sk._ver = 0, sk._ref = new Float32Array(B.length * 3).fill(1e9)); let c = false; for (let i = 0; i < B.length && !c; i++) { const e = B[i].matrixWorld.elements; c = Math.abs(e[12] - L[i * 3]) > 0.03 || Math.abs(e[13] - L[i * 3 + 1]) > 0.03 || Math.abs(e[14] - L[i * 3 + 2]) > 0.03; }
  if (c) { for (let i = 0; i < B.length; i++) { const e = B[i].matrixWorld.elements; L[i * 3] = e[12]; L[i * 3 + 1] = e[13]; L[i * 3 + 2] = e[14]; } sk._ver++; } return sk._ver; }
const VP = new THREE.Vector4();
class Cascadas extends THREE.LightShadow { constructor(t) { super(new THREE.OrthographicCamera(-5, 5, 5, -5, 0.5, 500)); this.isSunLightShadow = true; this.mapSize.set(t, t); this.espera = t < 2048 ? ESPERA_CEL : ESPERA; /* en el celular, menos seguido */ this._viewportCount = 4; this._frameExtents.set(2, 2); this.autoUpdate = false; this.pasos = []; this.gen = 0; this.suma = 0; this.nAnda = 0; this.pendiente = this.todas = false; /* todas: la próxima vez, las cuatro cajas de nuevo */ this.fija = null; this.R = null;   // R: el que dibuja (nucleo.js)
    this._viewports = [0, 1, 2, 3].map(i => new THREE.Vector4(i % 2, i >> 1, 1, 1)); this.K = [0, 1, 2, 3].map(() => ({ c: new THREE.OrthographicCamera(), m: new THREE.Matrix4(), f: Object.assign(new THREE.Frustum(), { paso: 0, que: 0, intersectsObject: haceSombra }), p: V3(), R: 0, s: V3(), sucio: true, urge: false, suelta: false, vale: false, t: -1e9, ta: -1e9 })); this._cascadeData = [0, 1, 2, 3].map(() => new THREE.Vector4()); this.foco = V3(); this.va = V3(); this.sol = V3(); this.d = 10; this.r0 = 7; }
  // la librería recorre los pasos de este cuadro mientras dibuja la sombra (needsUpdate) y las cuatro cajas cuando arma las luces. Un paso: [caja, qué se dibuja, de dónde se copia antes]
  getViewportCount() { return this.needsUpdate ? this.pasos.length : 4; } getMatrix(i = 0) { return this.K[i].m; } getCamera(j = 0) { return this.K[this.pasos[j][0]].c; } getViewport(j = 0) { return this._viewports[this.pasos[j][0]]; }
  getFrustum(j = 0) { const [i, que, guarda] = this.pasos[j], f = this.K[i].f; f.que = que; if (que === 2) this.copia(i, guarda); if (j || que === 2) { const S = this.R.state, t = this.mapSize.x, v = this._viewports[i]; VP.set(v.x * t, v.y * t, t, t); S.viewport(VP); S.scissor(VP); S.setScissorTest(true); } return f; }
  // guarda: la caja recién dibujada (solo lo quieto) va a la copia; si no, vuelve de la copia para dibujarle encima lo que anda
  copia(i, guarda) { const R = this.R, gl = R.getContext(), S = R.state, P = R.properties, t = this.mapSize.x, v = this._viewports[i], x = v.x * t, y = v.y * t, a = P.get(this.map).__webglFramebuffer, b = P.get(this.fija).__webglFramebuffer; S.setScissorTest(false); S.bindFramebuffer(gl.READ_FRAMEBUFFER, guarda ? a : b); S.bindFramebuffer(gl.DRAW_FRAMEBUFFER, guarda ? b : a); gl.blitFramebuffer(x, y, x + t, y + t, x, y, x + t, y + t, gl.DEPTH_BUFFER_BIT, gl.NEAREST); S.bindFramebuffer(gl.READ_FRAMEBUFFER, null); S.bindFramebuffer(gl.FRAMEBUFFER, a); }
  asegura() { const t = this.mapSize.x * 2; if (this.fija && this.fija.width === t) return; if (this.fija) this.tira(); const q = this.fija = new THREE.WebGLRenderTarget(t, t, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); q.depthTexture = new THREE.DepthTexture(t, t, THREE.UnsignedIntType); this.R.initRenderTarget(q); for (const k of this.K) k.vale = false; }
  tira() { if (this.fija) { this.fija.depthTexture.dispose(); this.fija.dispose(); this.fija = null; } if (this.map) { this.map.dispose(); this.map = null; } }
  // foco: lo que se mira; va: hacia dónde mira la cámara (en el piso); d: a qué distancia está
  mira(x, y, z, vx, vz, d, r0) { this.foco.set(x, y, z); this.va.set(vx, 0, vz); this.d = d; this.r0 = r0; }
  quiere(i) { const R = Math.min(1100, this.r0 * CAJAS[i]); CE.copy(this.foco); if (i < 2) CE.addScaledVector(this.va, Math.max(0, R * 0.75 - this.d)); return R; }   // las dos de afuera ya cubren todo: quedan centradas y girar la vista no las rehace
  // qué se rehace en este cuadro. n: cuadro de la foto (las cajas se van turnando, cada vez con el sol en otro punto de su disco)
  elige(sol, t, n) { const K = this.K, P = this.pasos = []; this.sol.copy(sol).normalize(); this.pendiente = false;
    const espera = i => Math.max(this.espera[i], 320 * K[i].R / this.mapSize.x), entera = i => { const k = K[i]; k.t = k.ta = t; k.sucio = k.urge = k.suelta = false; if (this.nAnda) { this.asegura(); P.push([i, 1], [i, 2, true]); k.vale = true; } else { P.push([i, 0]); k.vale = false; } };
    if (this.todas || !this.map || this.map.width !== 2 * this.mapSize.x) { this.todas = false; for (let i = 0; i < 4; i++) entera(i); } else if (n > 1) { const i = TURNO[n % 8], k = K[i]; P.push([i, 0]); k.t = t; k.sucio = k.vale = false; }
    else { let q = -1, u = 0, faltan = 0; for (let i = 0; i < 4; i++) { const k = K[i], R = this.quiere(i), e = t - k.t, es = espera(i), fuera = k.s.distanceToSquared(this.sol) > 1e-9 || CE.distanceTo(k.p) > 0.2 * k.R || R > 1.28 * k.R || R < 0.62 * k.R, sucio = k.sucio || (k.suelta && !k.vale); if (fuera || sucio) faltan++; const v = fuera ? 1e6 - i * 1e3 + e : k.urge ? 5e5 - i * 1e3 + e : sucio && e >= es ? 1 + e / (es + 30) : 0; if (v > u) { u = v; q = i; } }
      if (q >= 0) entera(q); let m = 0; for (let i = 0; i < 4; i++) { const k = K[i]; if (i === q || !k.suelta || !k.vale) continue; if (m < 2 && t - k.ta >= espera(i)) { k.ta = t; k.suelta = false; P.push([i, 2, false]); m++; } else faltan++; } this.pendiente = faltan > (q < 0 ? 0 : 1); }
    this.needsUpdate = P.length > 0; }
  // antes de limpiar: se limpia solo la caja que se dibuja entera (las cuatro la primera vez; ninguna si solo va lo que anda)
  updateMatrices() { const t = this.mapSize.x, q = this.map, L = this.pasos.filter(p => p[1] < 2).map(p => p[0]); q.scissorTest = L.length < 4; if (!L.length) q.scissor.set(0, 0, 0, 0); else if (L.length < 4) { const v = this._viewports[L[0]]; q.scissor.set(v.x * t, v.y * t, t, t); } else q.scissor.set(0, 0, 2 * t, 2 * t); for (const i of L) this.arma(i); }
  arma(i) { const k = this.K[i], { c, m, f } = k, R = this.quiere(i), dir = this.sol, t = this.mapSize.x, y = Math.max(0.12, dir.y), L = R * Math.max(1, Math.sqrt(1 - y * y) / y) + 6, alto = 30 + Math.min(60, R), far = 2 * L + alto, tx = 2 * R / t; k.R = R; k.p.copy(CE); k.s.copy(dir); c.up.set(0, 1, 0); if (dir.y > 0.99) c.up.set(0, 0, 1); c.position.copy(CE).addScaledVector(dir, L + alto); c.lookAt(CE); c.updateMatrixWorld();
    // se mueve de a puntos enteros, así la sombra no tiembla al avanzar
    AX.setFromMatrixColumn(c.matrixWorld, 0); AY.setFromMatrixColumn(c.matrixWorld, 1); const u = CE.dot(AX), v = CE.dot(AY); c.position.addScaledVector(AX, Math.round(u / tx) * tx - u).addScaledVector(AY, Math.round(v / tx) * tx - v); f.paso = tx; c.left = c.bottom = -R; c.right = c.top = R; c.near = 0.1; c.far = far; c.updateProjectionMatrix(); c.updateMatrixWorld();
    this._updateMatrix(c, m, f, this._viewports[i]); this._cascadeData[i].set(i % 2, i >> 1, tx, 0.0015 / far); }
  // ¿cambió algo de lo que hace sombra? Cada cosa se compara con cómo estaba en el cuadro anterior y se marca solo la caja donde cae (con su sombra de antes y la de ahora).
  // Lo que cambia dos veces seguidas pasa a «anda»: sale de la sombra guardada (urge, para que no quede doble) y se dibuja aparte hasta que lleva un segundo y medio quieto
  revisa(scene, t) { const g = ++this.gen, cu = scene.userData.cuadro || 0, pose = poseDe, c = LUZ.pl, pl = c.x * 3.1 + c.y * 5.3 + c.z * 7.7 + c.w; if (pl !== this._pl) { this._pl = pl; for (const k of this.K) k.sucio = k.urge = true; } /* se corrió el corte */ let suma = 0, nuevo = 0, na = 0; this.tandas = false; const anda = o => { if (!o.visible || o.userData.equipo || (o.userData.pieza && CAMBIAN.test(o.userData.pieza.t))) return; if (o.castShadow && o.isMesh && o.layers.mask & 1) { /* lo que dibuja un lote lo cuida el lote */ if (!o.frustumCulled) o.frustumCulled = o._entero = true; /* la librería dibuja sin preguntar lo que no se recorta: así pregunta, y lo quieto no entra en la pasada de lo que se mueve */ const e = o.matrixWorld.elements, ins = o.isInstancedMesh, q = o.userData.sombra || o;   // q: su ficha (la de los muebles iguales es una sola, muebles3d.js)
        const igual = q === o && o._G && o._G.mw < cu && !ins && !o.isSkinnedMesh && q._sg === g - 1 && q._ge === o.geometry.id; q._ge = o.geometry.id;   // lo de una pieza que no se movió (lotes.js) está como estaba
        let h = igual ? q._sh : q !== o ? q.huella || 0 : e[12] * 1.13 + e[13] * 3.37 + e[14] * 7.71 + e[0] * 13.3 + e[2] * 17.9 + e[5] * 19.1 + e[8] * 23.7 + e[10] * 29.3 + o.geometry.id * 0.37 + (ins ? o.count * 0.71 + o.instanceMatrix.version * 0.53 : 0); if (o.isSkinnedMesh) h = pose(o.skeleton, g) + o.geometry.id * 0.37;
        const ya = q._sg >= g - 1; if (q === o) { suma += o.id; if (!ya) nuevo += o.id; }
        if (o.isSkinnedMesh) { q._anda = true; if (!ya || q._sh !== h) { this.marca(o, q, false, true); q._sh = h; } }   // la gente nunca va en la sombra guardada: con un brazo que se mueve se rehacía todo lo quieto de alrededor
        else if (!ya) { q._anda = false; this.marca(o, q, false, false); q._sh = h; } else if (q._sh !== h) { const sigue = q._anda || t - q._tc < 700; if (sigue && !q._anda) { q._anda = true; this.marca(o, q, ins, false, true); } this.marca(o, q, ins, sigue); q._sh = h; q._tc = t; }   // un cambio suelto (llegó un modelo) no es andar: se rehace la caja y listo
        else if (q._anda && t - q._tc > 1500) { q._anda = false; this.marca(o, q, false, false, true); }
        if (q._anda) { na++; if (q !== o) this.tandas = true; } q._sg = g; } const l = o.children; for (let i = 0; i < l.length; i++) anda(l[i]); }; anda(scene); if (Math.abs(suma - nuevo - this.suma) > 0.5) for (const k of this.K) k.sucio = true; this.suma = suma; this.nAnda = na; }
  marca(o, q, rehace, suelta, urge) { if (o.isSkinnedMesh) { SF.center.setFromMatrixPosition(o.matrixWorld); SF.radius = 1.8; } else { if (q.bulto) SF.copy(q.bulto); else if (o.isInstancedMesh) { if (!o.boundingSphere || rehace) o.computeBoundingSphere(); SF.copy(o.boundingSphere); } else { const G = o.geometry; if (!G.boundingSphere) G.computeBoundingSphere(); SF.copy(G.boundingSphere); } SF.applyMatrix4(o.matrixWorld); }
    const { x, y, z } = SF.center, r = SF.radius, a = q._ss, gente = suelta && o.isSkinnedMesh, L = gente && (q._lug || (q._lug = new Float32Array(8).fill(1e9))); for (let j = 0; j < 4; j++) { const k = this.K[j]; if (!k.R || (suelta ? k.suelta : k.sucio && (k.urge || !urge))) continue; if (gente && k.f.paso > 0.11) { if (Math.hypot(x - L[j * 2], z - L[j * 2 + 1]) < k.f.paso) continue; L[j * 2] = x; L[j * 2 + 1] = z; } /* lejos, un brazo que se mueve mide menos que un punto de la sombra */ const e = k.c.matrixWorld.elements, cae = (x, y, z, r) => { x -= k.p.x; y -= k.p.y; z -= k.p.z; return Math.abs(x * e[0] + y * e[1] + z * e[2]) < k.R + r && Math.abs(x * e[4] + y * e[5] + z * e[6]) < k.R + r; }; if (cae(x, y, z, r) || (a && cae(a[0], a[1], a[2], a[3]))) { if (suelta) k.suelta = true; else { k.sucio = true; if (urge) k.urge = true; } } } q._ss = [x, y, z, r]; } }
export class Sol extends THREE.Light { constructor(t) { super(0xffffff, 1); this.isSunLight = true; this.type = 'SunLight'; this.position.set(0, 1, 0); this.castShadow = true; this.shadow = new Cascadas(t); } dispose() { this.shadow.dispose(); } }
{ const a = C.shadowmap_pars_fragment, i = a.indexOf('float getSunShadow('), j = a.indexOf('\n\t\t}\n', i); if (i < 0 || j < 0) console.warn('[motor] la librería cambió: revisar las sombras del sol'); else C.shadowmap_pars_fragment = (a.slice(0, i) + `// g: cuánto cambia la profundidad del plano que recibe la sombra de una casilla a la otra. Cada lectura compara con la altura de ese plano en su lugar y no con la del punto: así no se raya a sí mismo y la sombra no se corre
    float luPCF( sampler2DShadow m, vec2 q, float z, vec2 n, vec2 g ) { vec2 u = q * n, b = floor( u + 0.5 ), s = u + 0.5 - b, a = 4.0 - 3.0 * s, d = 1.0 + 3.0 * s, x = ( 3.0 - 2.0 * s ) / a - 2.0, y = ( 3.0 + s ) / 7.0, w = s / d + 2.0; b -= 0.5; vec2 k = 1.0 / n, X = x * g, Y = y * g, W = w * g; z -= dot( s, g );   // 25 puntos en 9 lecturas (I. Castaño): borde parejo, sin grano
      return ( a.x * a.y * texture( m, vec3( ( b + x ) * k, z + X.x + X.y ) ) + 7.0 * a.y * texture( m, vec3( ( b + vec2( y.x, x.y ) ) * k, z + Y.x + X.y ) ) + d.x * a.y * texture( m, vec3( ( b + vec2( w.x, x.y ) ) * k, z + W.x + X.y ) ) + a.x * 7.0 * texture( m, vec3( ( b + vec2( x.x, y.y ) ) * k, z + X.x + Y.y ) ) + 49.0 * texture( m, vec3( ( b + y ) * k, z + Y.x + Y.y ) ) + d.x * 7.0 * texture( m, vec3( ( b + vec2( w.x, y.y ) ) * k, z + W.x + Y.y ) ) + a.x * d.y * texture( m, vec3( ( b + vec2( x.x, w.y ) ) * k, z + X.x + W.y ) ) + 7.0 * d.y * texture( m, vec3( ( b + vec2( y.x, w.y ) ) * k, z + Y.x + W.y ) ) + d.x * d.y * texture( m, vec3( ( b + w ) * k, z + W.x + W.y ) ) ) / 144.0; }
    float luPCF4( sampler2DShadow m, vec2 q, float z, vec2 n, vec2 g ) { vec2 u = q * n, b = floor( u + 0.5 ), s = u + 0.5 - b, a = 3.0 - 2.0 * s, d = 1.0 + 2.0 * s, x = ( 2.0 - s ) / a - 1.0, y = s / d + 1.0; b -= 0.5; vec2 k = 1.0 / n, X = x * g, Y = y * g; z -= dot( s, g );   // lo mismo con 4 lecturas: mientras la vista se mueve
      return ( a.x * a.y * texture( m, vec3( ( b + x ) * k, z + X.x + X.y ) ) + d.x * a.y * texture( m, vec3( ( b + vec2( y.x, x.y ) ) * k, z + Y.x + X.y ) ) + a.x * d.y * texture( m, vec3( ( b + vec2( x.x, y.y ) ) * k, z + X.x + Y.y ) ) + d.x * d.y * texture( m, vec3( ( b + y ) * k, z + Y.x + Y.y ) ) ) / 16.0; }
    float getSunShadow( sampler2DShadow m, SunLightShadow l, int k ) { mat3 mS = transpose( mat3( sunShadowMatrix[ 0 ] ) ); vec3 n = normalize( vSunShadowWorldNormal ), sd = - normalize( mS[ 2 ] ); float s = 1.0, w = 1.0, co = dot( n, sd ); if ( co < 0.0 ) { n = - n; co = - co; } vec2 la = vec2( dot( n, normalize( mS[ 0 ] ) ), dot( n, normalize( mS[ 1 ] ) ) ); float co2 = 0.8 * ( abs( la.x ) + abs( la.y ) ) + 0.2; la /= max( co, 0.15 );
      for ( int i = 0; i < SUN_LIGHT_CASCADES; i ++ ) { vec4 c = sunShadowCascade[ i ], q = sunShadowMatrix[ i ] * vec4( vSunShadowWorldPosition.xyz + n * ( c.z * co2 + 0.002 ), 1.0 ); vec2 e = abs( q.xy * 2.0 - c.xy - 0.5 ) * 2.0; float b = max( e.x, e.y ); if ( b > 0.985 || q.z > 1.0 ) continue; vec2 g = la * c.z * length( vec3( sunShadowMatrix[ i ][ 0 ].z, sunShadowMatrix[ i ][ 1 ].z, sunShadowMatrix[ i ][ 2 ].z ) ); float o = l.shadowRadius > 1.5 ? luPCF( m, q.xy, q.z - c.w, l.shadowMapSize, g ) : luPCF4( m, q.xy, q.z - c.w, l.shadowMapSize, g ), t = i < SUN_LIGHT_CASCADES - 1 ? smoothstep( 0.985, 0.88, b ) : 1.0; if ( w > 0.999 ) s = 0.0; s += o * w * t; w *= 1.0 - t; if ( w < 0.01 ) break; }
      return w < 0.01 ? s / ( 1.0 - w ) : s + ( w < 0.999 ? w : 0.0 );   // lo que falta para llegar a uno no es sol: ese uno por ciento dibujaba una raya clara en las paredes de adentro
    }
` + a.slice(j + 5)).replace('#define SUN_LIGHT_CASCADES 2', '#define SUN_LIGHT_CASCADES 4'); }

// ---------- cuánto de lo que se ve es luz indirecta: va en la transparencia (que en lo macizo no se usa) y la sombra de contacto oscurece solo eso ----------
// uLuz.m.w = 1 mientras se dibuja a la imagen intermedia; si va derecho a la pantalla queda opaco como siempre
C.opaque_fragment += `
#if defined( RE_IndirectDiffuse )
gl_FragColor.rgb *= luFuera;
#endif
#if defined( OPAQUE ) && defined( RE_IndirectDiffuse )
{ vec3 iI = reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular * 0.6; const vec3 L = vec3( 0.2126, 0.7152, 0.0722 ); gl_FragColor.a = mix( 1.0, clamp( dot( iI, L ) / max( dot( outgoingLight, L ), 1e-4 ), 0.0, 1.0 ) * luCont, uLuz.m.w ); }
#endif
// un vidrio deja ver lo de atrás pero su reflejo no se lava con la transparencia, y de costado refleja mucho más que de frente. De color propio, apenas: iluminado de adentro quedaba lechoso
#if ! defined( OPAQUE ) && defined( STANDARD ) && ! defined( USE_MAP )
if ( material.roughness < 0.16 ) { float cv = 1.0 - clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0.0, 1.0 ), a2 = clamp( diffuseColor.a + ( 1.0 - diffuseColor.a ) * ( 0.04 + 0.96 * pow5( cv ) ), 0.02, 1.0 ); gl_FragColor = vec4( ( ( outgoingLight - totalSpecular ) * diffuseColor.a * 0.25 + totalSpecular ) / a2 * luFuera, a2 ); }
#endif
`;

if (!C.fog_fragment.includes('fogColor, fogFactor')) console.warn('[motor] la librería cambió: revisar la bruma');
C.fog_fragment = '#if defined( RE_IndirectDiffuse )\n#define LU_BRUMA fogColor * luFuera\n#else\n#define LU_BRUMA fogColor\n#endif\n' + C.fog_fragment.replace('fogColor, fogFactor', 'LU_BRUMA, fogFactor');

// ---------- la curva de color: como una cámara de fotos ----------
// T. Lottes: el brillo se comprime parejo y conserva el tono; solo lo muy brillante se va al blanco. Blancos blancos, madera madera.
C.common += '\nfloat pow5( float x ) { float y = x * x; return y * y * x; }\n';
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, `vec3 CustomToneMapping( vec3 color ) { color = max( color * toneMappingExposure, vec3( 1e-6 ) );
  const float a = 1.5, d = 0.97, hdr = 5.0, mi = 0.18, mo = 0.19; float hd = pow( hdr, a * d ), ma = pow( mi, a ), md = pow( mi, a * d ), b = ( - ma + pow( hdr, a ) * mo ) / ( ( hd - md ) * mo ), c = ( hd * ma - pow( hdr, a ) * md * mo ) / ( ( hd - md ) * mo );
  float p = max( color.r, max( color.g, color.b ) ); vec3 r = color / p; float z = pow( p, a ); p = min( 1.0, z / ( pow( z, d ) * b + c ) );
  r = pow( r, vec3( 1.02 ) ); r = mix( r, vec3( 1.0 ), pow( p, 7.0 ) ); return clamp( r * p, 0.0, 1.0 ); }`);
