// Motor común (beta) · cómo recibe la luz cada material (22/12). Se engancha en los trozos de shader de three.js, así vale para todos los materiales sin tocarlos.
// Adentro de un ambiente, la luz pareja y el reflejo del cielo se cambian por lo que calculó luz.js con rayos: las sondas (la luz que hay en el aire, con
// su dirección), los mapas del piso, el cielorraso y las paredes, y el reflejo del propio lugar. Afuera queda todo como estaba.
// LUZ es uno solo y lo comparten todos los materiales: three copia los valores de cada material, pero un objeto común lo pasa tal cual.
import * as THREE from 'three';

const punto = (T, d, ...m) => { const t = new T(d, ...m); t.format = THREE.RGBAFormat; t.type = THREE.FloatType; t.needsUpdate = true; return t; };
const cubo0 = () => { const c = document.createElement('canvas'); c.width = c.height = 1; const t = new THREE.CubeTexture([c, c, c, c, c, c]); t.needsUpdate = true; return t; };
// sh: sondas (3 bloques por ambiente) · tabla: los datos de cada página, ambiente y pared · mapa: de qué ambiente es cada cuadro del piso · sup: los mapas de superficies
// m: esquina del mapa (x, z), cuadros por metro · k: cuadros a lo ancho y a lo alto, ambiente donde está la cámara, cuánto pesa el reflejo del lugar
// c0, c1: caja del ambiente de la cámara (en sus ejes) · c2: desde dónde se sacó el reflejo, y el último nivel del cubo
export const LUZ = { sh: punto(THREE.Data3DTexture, new Float32Array(4), 1, 1, 1), tabla: punto(THREE.DataTexture, new Float32Array(4), 1, 1), mapa: punto(THREE.DataTexture, new Float32Array(4), 1, 1), sup: punto(THREE.DataTexture, new Float32Array(4), 1, 1), cubo: cubo0(),
  m: new THREE.Vector4(0, 0, 1, 0), k: new THREE.Vector4(0, 0, 0, 0), c0: new THREE.Vector4(), c1: new THREE.Vector4(), c2: new THREE.Vector4() };
for (const n of ['standard', 'physical', 'lambert', 'phong', 'toon']) THREE.ShaderLib[n].uniforms.uLuz = { value: LUZ };
const C = THREE.ShaderChunk;
export const PAG = 64;   // cuadros de cada página del mapa

C.lights_pars_begin += `
struct LuzAdentro { sampler3D sh; sampler2D tabla; sampler2D mapa; sampler2D sup; samplerCube cubo; vec4 m; vec4 k; vec4 c0; vec4 c1; vec4 c2; };
uniform LuzAdentro uLuz;
vec3 luA, luX, luY, luZ;   // la luz en un punto del aire: pareja y hacia cada lado
// de qué ambiente es un punto (y qué paredes tiene cerca): fila de la tabla, o 0 si está afuera
vec4 luDonde( vec3 p, vec3 n ) { vec2 c = ( p.xz + n.xz * 0.06 - uLuz.m.xy ) * uLuz.m.z; if ( c.x < 0.0 || c.y < 0.0 || c.x >= uLuz.k.x || c.y >= uLuz.k.y ) return vec4( 0.0 );
  ivec2 i = ivec2( c ), g = i / ${PAG}; vec4 P = texelFetch( uLuz.mapa, g, 0 ); float y = p.y + n.y * 0.05;
  for ( int j = 0; j < 4; j ++ ) { float q = P[ j ]; if ( q < 0.5 ) break; vec4 h = texelFetch( uLuz.tabla, ivec2( 0, int( q ) ), 0 ); if ( y > h.x && y < h.y ) { vec4 z = texelFetch( uLuz.mapa, ivec2( h.zw ) + i - g * ${PAG}, 0 ); if ( z.x > 0.5 ) return z; } }
  return vec4( 0.0 ); }
void luLeer( int f, vec3 p, vec3 n ) { vec4 a = texelFetch( uLuz.tabla, ivec2( 0, f ), 0 ), b = texelFetch( uLuz.tabla, ivec2( 1, f ), 0 ), c = texelFetch( uLuz.tabla, ivec2( 2, f ), 0 ), d = texelFetch( uLuz.tabla, ivec2( 3, f ), 0 );
  vec3 q = p + n * d.w, g = clamp( vec3( q.x * a.x + q.z * a.y - a.z, q.z * a.x - q.x * a.y - a.w, q.y - b.w ) * b.xyz, vec3( 0.0 ), c.xyz - 1.0 ) + 0.5 + d.xyz, t = 1.0 / vec3( textureSize( uLuz.sh, 0 ) ); g *= t; float s = c.z * t.z;
  vec4 A = textureLod( uLuz.sh, g, 0.0 ), B = textureLod( uLuz.sh, g + vec3( 0.0, 0.0, s ), 0.0 ), D = textureLod( uLuz.sh, g + vec3( 0.0, 0.0, 2.0 * s ), 0.0 ); luA = A.rgb; luX = vec3( A.a, B.rg ); luY = vec3( B.ba, D.r ); luZ = D.gba; }
// cuánta luz recibe una cara que mira hacia n (con la corrección de «ZH3», Roughton y otros 2024: más contraste donde la luz viene de un lado)
vec3 luRecibe( vec3 n ) { const vec3 L = vec3( 0.2126, 0.7152, 0.0722 ); vec3 e = luA + luX * n.x + luY * n.y + luZ * n.z, j = vec3( dot( luX, L ), dot( luY, L ), dot( luZ, L ) ); float m = length( j );
  if ( m > 1e-5 ) { j /= m; vec3 r = min( abs( luX * j.x + luY * j.y + luZ * j.z ) / max( luA, vec3( 1e-5 ) ) * 0.866025, vec3( 1.73205 ) ); float f = dot( j, n ); e += 0.279509 * luA * ( 0.08 * r + 0.6 * r * r ) * ( 3.0 * f * f - 1.0 ); }
  return max( e, vec3( 0.0 ) ); }
// el mapa de la superficie que toca un punto: piso, cielorraso o una de las paredes que tiene cerca (a = 0 si no es ninguna)
vec4 luMapa( vec4 w, vec3 p, vec3 n ) { int f = int( w.x ); vec2 q, r, o; float u;
  if ( abs( n.y ) > 0.9 ) { vec4 a = texelFetch( uLuz.tabla, ivec2( 0, f ), 0 ), e = texelFetch( uLuz.tabla, ivec2( n.y > 0.0 ? 4 : 5, f ), 0 ), g = texelFetch( uLuz.tabla, ivec2( 6, f ), 0 ); if ( e.z <= 0.0 || abs( p.y - e.w ) > 0.045 ) return vec4( 0.0 );
    q = ( vec2( p.x * a.x + p.z * a.y, p.z * a.x - p.x * a.y ) - g.zw ) * e.z; r = g.xy; o = e.xy; }
  else { bool hay = false; for ( int i = 1; i < 4; i ++ ) { int s = int( w[ i ] ); if ( s < 1 ) break; vec4 b = texelFetch( uLuz.tabla, ivec2( 1, s ), 0 ); if ( dot( n.xz, b.xy ) < 0.97 ) continue; vec4 a = texelFetch( uLuz.tabla, ivec2( 0, s ), 0 ); vec2 d = p.xz - a.xy; if ( abs( dot( d, b.xy ) ) > 0.045 ) continue; float l = dot( d, a.zw ); vec4 e = texelFetch( uLuz.tabla, ivec2( 2, s ), 0 ); if ( l < - 0.12 || l > e.w + 0.12 || p.y < b.z - 0.1 || p.y > b.w + 0.1 ) continue; q = vec2( l, p.y - b.z ) * e.z; r = texelFetch( uLuz.tabla, ivec2( 3, s ), 0 ).xy; o = e.xy; hay = true; break; }
    if ( ! hay ) return vec4( 0.0 ); }
  return textureLod( uLuz.sup, ( clamp( q, vec2( 0.5 ), r - 0.5 ) + o ) / vec2( textureSize( uLuz.sup, 0 ) ), 0.0 ); }
// lo que refleja una superficie adentro: el cubo del ambiente de la cámara, corregido para que cada cosa quede en su lugar; en los otros, la luz del aire
vec3 luRefleja( int f, vec3 p, vec3 r, float ru ) { vec3 s = max( luA * 0.3183 + ( luX * r.x + luY * r.y + luZ * r.z ) * 0.4775, luA * 0.04 );
  if ( uLuz.k.w > 0.0 && f == int( uLuz.k.z ) ) { vec4 a = texelFetch( uLuz.tabla, ivec2( 0, f ), 0 ); vec3 P = vec3( p.x * a.x + p.z * a.y, p.y, p.z * a.x - p.x * a.y ), R = vec3( r.x * a.x + r.z * a.y, r.y, r.z * a.x - r.x * a.y ); R += vec3( equal( R, vec3( 0.0 ) ) ) * 1e-5;
    vec3 t = max( ( uLuz.c0.xyz - P ) / R, ( uLuz.c1.xyz - P ) / R ); float d = min( min( t.x, t.y ), t.z ); vec3 q = P + R * max( d, 0.0 ) - uLuz.c2.xyz; q = vec3( q.x * a.x - q.z * a.y, q.y, q.x * a.y + q.z * a.x );
    float k = 1.0 - ru; s = mix( s, textureLod( uLuz.cubo, q, uLuz.c2.w * ( 1.0 - k * k ) ).rgb, uLuz.k.w ); }
  return s; }
`;
C.lights_fragment_maps += `
#if defined( RE_IndirectDiffuse )
{ vec3 luP = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz, luG = normalize( ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).xyz ), luN = normalize( ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz ); vec4 luW = luDonde( luP, luG );
  if ( luW.x > 0.5 ) { int luF = int( luW.x ); luLeer( luF, luP, luG ); float luQ = texelFetch( uLuz.tabla, ivec2( 2, luF ), 0 ).w; vec3 luE = luRecibe( luN ); vec4 luM = luMapa( luW, luP, luG );
    if ( luM.a > 0.0 ) luE = mix( luE, luM.rgb * clamp( luE / max( luRecibe( luG ), vec3( 1e-4 ) ), vec3( 0.4 ), vec3( 1.8 ) ), luM.a );
    irradiance = mix( irradiance, luE, luQ );
#if defined( RE_IndirectSpecular )
    vec3 luR = normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, pow4( material.roughness ) ) ); radiance = mix( radiance, luRefleja( luF, luP, normalize( ( vec4( luR, 0.0 ) * viewMatrix ).xyz ), material.roughness ), luQ );
#endif
  } }
#endif
`;

// ---------- el sol: cuatro cajas de sombra, una adentro de la otra ----------
// La más chica rodea lo que se mira, con puntos de pocos milímetros; cada una de afuera cubre más y es más gruesa. Cada punto usa la más chica que lo
// contiene y en el borde se funde con la siguiente. (three trae dos, repartidas por profundidad: sirven para caminar, no para mirar de arriba.)
const V3 = () => new THREE.Vector3(), AX = V3(), AY = V3(), CE = V3();
class Cascadas extends THREE.LightShadow { constructor(t) { super(new THREE.OrthographicCamera(-5, 5, 5, -5, 0.5, 500)); this.isSunLightShadow = true; this.mapSize.set(t, t); this._viewportCount = 4; this._frameExtents.set(2, 2);
    this._viewports = [0, 1, 2, 3].map(i => new THREE.Vector4(i % 2, i >> 1, 1, 1)); this.K = [0, 1, 2, 3].map(() => ({ c: new THREE.OrthographicCamera(), m: new THREE.Matrix4(), f: new THREE.Frustum() })); this._cascadeData = [0, 1, 2, 3].map(() => new THREE.Vector4()); this.foco = V3(); this.va = V3(); this.d = 10; this.r0 = 7; }
  getCamera(i = 0) { return this.K[i].c; } getMatrix(i = 0) { return this.K[i].m; } getFrustum(i = 0) { return this.K[i].f; }
  // foco: lo que se mira; va: hacia dónde mira la cámara (en el piso); d: a qué distancia está
  mira(x, y, z, vx, vz, d, r0) { this.foco.set(x, y, z); this.va.set(vx, 0, vz); this.d = d; this.r0 = r0; }
  updateMatrices(luz) { const dir = luz.position, t = this.mapSize.x; for (let i = 0; i < 4; i++) { const { c, m, f } = this.K[i], R = Math.min(1100, this.r0 * [1, 2.7, 7.5, 24][i]); CE.copy(this.foco).addScaledVector(this.va, Math.max(0, R * 0.75 - this.d));
      const alto = 30 + Math.min(60, R), far = 2 * R + alto + 4, tx = 2 * R / t; c.up.set(0, 1, 0); if (dir.y > 0.99 * dir.length()) c.up.set(0, 0, 1); c.position.copy(dir).normalize().multiplyScalar(R + alto).add(CE); c.lookAt(CE); c.updateMatrixWorld();
      // se mueve de a puntos enteros, así la sombra no tiembla al avanzar
      AX.setFromMatrixColumn(c.matrixWorld, 0); AY.setFromMatrixColumn(c.matrixWorld, 1); const u = CE.dot(AX), v = CE.dot(AY); c.position.addScaledVector(AX, Math.round(u / tx) * tx - u).addScaledVector(AY, Math.round(v / tx) * tx - v); c.left = c.bottom = -R; c.right = c.top = R; c.near = 0.1; c.far = far; c.updateProjectionMatrix(); c.updateMatrixWorld();
      this._updateMatrix(c, m, f, this._viewports[i]); this._cascadeData[i].set(i % 2, i >> 1, tx * 1.5 + 0.004, (tx * 0.8 + 0.004) / far); } } }
export class Sol extends THREE.Light { constructor(t) { super(0xffffff, 1); this.isSunLight = true; this.type = 'SunLight'; this.position.set(0, 1, 0); this.castShadow = true; this.shadow = new Cascadas(t); } dispose() { this.shadow.dispose(); } }
{ const a = C.shadowmap_pars_fragment, i = a.indexOf('float getSunShadow('), j = a.indexOf('\n\t\t}\n', i); if (i < 0 || j < 0) console.warn('[motor] la librería cambió: revisar las sombras del sol'); else C.shadowmap_pars_fragment = (a.slice(0, i) + `float luPCF( sampler2DShadow m, vec2 q, float z, vec2 n ) { vec2 u = q * n, b = floor( u + 0.5 ), s = u + 0.5 - b, a = 4.0 - 3.0 * s, d = 1.0 + 3.0 * s, x = ( 3.0 - 2.0 * s ) / a - 2.0, y = ( 3.0 + s ) / 7.0, w = s / d + 2.0; b -= 0.5; vec2 k = 1.0 / n;   // 25 puntos en 9 lecturas (I. Castaño): borde parejo, sin grano
      return ( a.x * a.y * texture( m, vec3( ( b + x ) * k, z ) ) + 7.0 * a.y * texture( m, vec3( ( b + vec2( y.x, x.y ) ) * k, z ) ) + d.x * a.y * texture( m, vec3( ( b + vec2( w.x, x.y ) ) * k, z ) ) + a.x * 7.0 * texture( m, vec3( ( b + vec2( x.x, y.y ) ) * k, z ) ) + 49.0 * texture( m, vec3( ( b + y ) * k, z ) ) + d.x * 7.0 * texture( m, vec3( ( b + vec2( w.x, y.y ) ) * k, z ) ) + a.x * d.y * texture( m, vec3( ( b + vec2( x.x, w.y ) ) * k, z ) ) + 7.0 * d.y * texture( m, vec3( ( b + vec2( y.x, w.y ) ) * k, z ) ) + d.x * d.y * texture( m, vec3( ( b + w ) * k, z ) ) ) / 144.0; }
    float getSunShadow( sampler2DShadow m, SunLightShadow l, int k ) { vec3 n = normalize( vSunShadowWorldNormal ); float s = 1.0, w = 1.0;
      for ( int i = 0; i < SUN_LIGHT_CASCADES; i ++ ) { vec4 c = sunShadowCascade[ i ], q = sunShadowMatrix[ i ] * vec4( vSunShadowWorldPosition.xyz + n * c.z, 1.0 ); vec2 e = abs( q.xy * 2.0 - c.xy - 0.5 ) * 2.0; float b = max( e.x, e.y ); if ( b > 0.985 || q.z > 1.0 ) continue; float o = luPCF( m, q.xy, q.z - c.w, l.shadowMapSize ), t = i < SUN_LIGHT_CASCADES - 1 ? smoothstep( 0.985, 0.88, b ) : 1.0; if ( w > 0.999 ) s = 0.0; s += o * w * t; w *= 1.0 - t; if ( w < 0.01 ) break; }
      return s + ( w < 0.999 ? w : 0.0 );
    }
` + a.slice(j + 5)).replace('#define SUN_LIGHT_CASCADES 2', '#define SUN_LIGHT_CASCADES 4'); }

// ---------- cuánto de lo que se ve es luz indirecta: va en la transparencia (que en lo macizo no se usa) y la sombra de contacto oscurece solo eso ----------
// uLuz.m.w = 1 mientras se dibuja a la imagen intermedia; si va derecho a la pantalla queda opaco como siempre
C.opaque_fragment += `
#if defined( OPAQUE ) && defined( RE_IndirectDiffuse )
{ vec3 iI = reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular * 0.6; const vec3 L = vec3( 0.2126, 0.7152, 0.0722 ); gl_FragColor.a = mix( 1.0, clamp( dot( iI, L ) / max( dot( outgoingLight, L ), 1e-4 ), 0.0, 1.0 ) * luCont, uLuz.m.w ); }
#endif
`;
C.lights_pars_begin += 'float luCont = 1.0;   // cuánto se nota la sombra de contacto: menos donde el mapa de la superficie ya la trae\n';
C.lights_fragment_maps = C.lights_fragment_maps.replace("luM.a ); }\n", "luM.a ); }\n").replace("vec3( 0.4 ), vec3( 1.8 ) ), luM.a );", "vec3( 0.4 ), vec3( 1.8 ) ), luM.a ), luCont = 1.0 - 0.45 * luM.a * luQ;");

// ---------- la curva de color: como una cámara de fotos ----------
// T. Lottes: el brillo se comprime parejo y conserva el tono; solo lo muy brillante se va al blanco. Blancos blancos, madera madera.
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, `vec3 CustomToneMapping( vec3 color ) { color = max( color * toneMappingExposure, vec3( 1e-6 ) );
  const float a = 1.22, d = 0.98, hdr = 12.0, mi = 0.18, mo = 0.20; float hd = pow( hdr, a * d ), ma = pow( mi, a ), md = pow( mi, a * d ), b = ( - ma + pow( hdr, a ) * mo ) / ( ( hd - md ) * mo ), c = ( hd * ma - pow( hdr, a ) * md * mo ) / ( ( hd - md ) * mo );
  float p = max( color.r, max( color.g, color.b ) ); vec3 r = color / p; float z = pow( p, a ); p = min( 1.0, z / ( pow( z, d ) * b + c ) );
  r = pow( r, vec3( 1.02 ) ); r = mix( r, vec3( 1.0 ), pow( p, 7.0 ) ); return clamp( r * p, 0.0, 1.0 ); }`);
