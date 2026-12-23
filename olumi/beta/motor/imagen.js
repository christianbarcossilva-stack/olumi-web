// Motor común (beta) · la imagen final (22/12): lo que pasa entre dibujar la escena y mostrarla.
//   1. la escena se dibuja aparte, con su profundidad (y, en la transparencia, cuánto de cada punto es luz indirecta: sombreado.js);
//   2. sombra de contacto (GTAO): oscurece rincones, pies de muebles y encuentros, solo sobre la luz indirecta. Va a media resolución y con pocas muestras;
//   3. con la cámara quieta se juntan muchos cuadros corridos menos de un punto, con el sol moviéndose adentro de su disco y el ruido cambiando:
//      los bordes quedan perfectos y las sombras, blandas de verdad. Después no se dibuja más;
//   4. resplandor apenas en lo muy brillante, balance de color, curva de cámara de fotos y un grano invisible que evita las bandas en paredes lisas.
// En pantallas de muchos puntos lo caro son las pasadas a tamaño completo (22/12, medido en una Mac): hay dos, la escena y la última. Lo demás va chico:
// la oclusión a la mitad de ancho y de alto, y el resplandor desde un cuarto. Si el equipo no llega, la escena se dibuja con menos puntos (P.escala) y la
// última pasada la estira: nada se vuelve a pedir a la placa, así que el cambio no se siente.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// e: qué parte de la textura está usada (ancho, alto) y hasta dónde se puede leer sin agarrar lo de al lado
const LEE = 'uniform vec4 e; vec2 en(vec2 u){ return min(u * e.xy, e.zw); }\n';
// lo que se junta va comprimido arriba de 1: así un borde contra una luz fuerte también queda suave
const CUR = 'float mx(vec3 c){ return max(c.r, max(c.g, c.b)); }\nvec3 cierra(vec3 c, float ex){ float m = mx(c) * ex; return m > 1.0 ? c * (1.0 + log(m)) / m : c; }\nvec3 abre(vec3 c, float ex){ float m = mx(c) * ex; return m > 1.0 ? c * exp(m - 1.0) / m : c; }\n';
const PROF = 'uniform highp sampler2D tD; uniform vec2 zz; void main(){ float d = texelFetch(tD, ivec2(gl_FragCoord.xy) * 2, 0).x; gl_FragColor = vec4(d >= 0.9999999 ? 60000.0 : zz.y / (d * 2.0 - 1.0 + zz.x), 0.0, 0.0, 1.0); }';
// sombra de contacto con horizontes (Jimenez y otros 2016): en cada punto mira hasta dónde tapan las cosas de alrededor, en una dirección (dos con la vista quieta) que cambia de un punto al otro, y suma el
// cielo que queda a la vista. El tamaño es en metros (casi uno adentro) y crece a lo lejos, para que también se note en una playa entera.
const AO = `uniform highp sampler2D tP; uniform vec4 pc; uniform vec2 foc; uniform vec4 k; uniform ivec2 T; uniform int nd;   // pc: puntos y centro · k: metros, corrimiento del giro, corrimiento del paso, pasos · nd: direcciones
  vec3 pos(ivec2 i){ float z = texelFetch(tP, i, 0).x; return vec3((vec2(i) * pc.xy - 1.0 + pc.zw) * z / foc, -z); }
  void main(){ ivec2 i0 = ivec2(gl_FragCoord.xy); vec3 P = pos(i0); float z = -P.z; if (z > 50000.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
    vec3 a = P - pos(max(i0 - ivec2(1, 0), ivec2(0))), b = pos(min(i0 + ivec2(1, 0), T - 1)) - P, c = P - pos(max(i0 - ivec2(0, 1), ivec2(0))), d = pos(min(i0 + ivec2(0, 1), T - 1)) - P, N = normalize(cross(i0.x > 0 && (abs(a.z) < abs(b.z) || i0.x >= T.x - 1) ? a : b, i0.y > 0 && (abs(c.z) < abs(d.z) || i0.y >= T.y - 1) ? c : d)), V = normalize(-P);
    float R = clamp(z * 0.04, k.x, 7.0), rp = min(R * foc.y / z * 0.5 * float(T.y), float(T.y) * 0.3), vis = 0.0; if (rp < 1.5) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
    ivec2 g = i0 & 3; float r1 = fract((float(((g.x + g.y) & 3) << 2) + float(g.x)) / 16.0 + k.y), r2 = fract(0.25 * float((g.y - g.x) & 3) + 0.125 + k.z); P += N * z * 0.0006;
    for (int s = 0; s < nd; s ++) { float f = 3.14159265 * (float(s) + r1) / float(nd); vec2 w = vec2(cos(f), sin(f)); vec3 D = vec3(w, 0.0), O = D - dot(D, V) * V, X = normalize(cross(O, V)), Q = N - X * dot(N, X); float l = length(Q), cn = clamp(dot(Q, V) / max(l, 1e-5), -1.0, 1.0), n = sign(dot(O, Q)) * acos(cn), l0 = cos(n + 1.5707963), l1 = cos(n - 1.5707963), h0 = l0, h1 = l1;
      for (float j = 0.0; j < k.w; j ++) { float t = (j + r2) / k.w; ivec2 o = ivec2(round(w * (t * t * rp + 1.3))); vec3 A = pos(clamp(i0 + o, ivec2(0), T - 1)) - P, B = pos(clamp(i0 - o, ivec2(0), T - 1)) - P; float la = length(A), lb = length(B); h0 = max(h0, mix(l0, dot(A, V) / la, clamp(2.0 - 2.0 * la / R, 0.0, 1.0))); h1 = max(h1, mix(l1, dot(B, V) / lb, clamp(2.0 - 2.0 * lb / R, 0.0, 1.0))); }
      float A0 = n + max(-acos(h1) - n, -1.5707963), A1 = n + min(acos(h0) - n, 1.5707963); vis += l * (cn + 2.0 * A0 * sin(n) - cos(2.0 * A0 - n) + cn + 2.0 * A1 * sin(n) - cos(2.0 * A1 - n)) * 0.25; }
    gl_FragColor = vec4(clamp(vis / float(nd), 0.0, 1.0), z, 0.0, 1.0); }`;
// el ruido se repite cada 4 × 4 puntos: promediando justo ese cuadro (sin cruzar bordes) desaparece
const LISO = `uniform highp sampler2D t; uniform ivec2 T; void main(){ ivec2 i = ivec2(gl_FragCoord.xy); float z = texelFetch(t, i, 0).g, s = 0.0, w = 0.0, g = abs(texelFetch(t, min(i + ivec2(1, 0), T - 1), 0).g - z), h = abs(texelFetch(t, min(i + ivec2(0, 1), T - 1), 0).g - z), u = 1.0 / (0.03 * z + 0.02 + 2.0 * min(g + h, 0.1 * z));
    for (int y = -2; y < 2; y ++) for (int x = -2; x < 2; x ++) { vec2 q = texelFetch(t, clamp(i + ivec2(x, y), ivec2(0), T - 1), 0).rg; float k = max(0.0, 1.0 - abs(q.g - z) * u); s += q.r * k; w += k; } gl_FragColor = vec4(w > 0.0 ? s / w : 1.0, z, 0.0, 1.0); }`;
// junta la escena con su sombra de contacto (de media resolución: se toma de los vecinos que están a la misma distancia, así no se corre en los bordes)
const JUNTA = CUR + LEE + `uniform sampler2D t; uniform highp sampler2D ao, tD; uniform ivec2 T; uniform vec2 zz, wh; uniform float aoF; varying vec2 vUv;
  float contacto(){ vec2 p = vUv * wh - 0.5; float d = texelFetch(tD, ivec2(p + 0.5), 0).x; if (d >= 0.9999999) return 1.0; float z = zz.y / (d * 2.0 - 1.0 + zz.x), s = 0.0, w = 0.0; vec2 q = max(p * 0.5, vec2(0.0)), f = fract(q); ivec2 i = ivec2(q);
    for (int j = 0; j < 4; j ++) { ivec2 o = ivec2(j & 1, j >> 1); vec2 a = texelFetch(ao, min(i + o, T - 1), 0).rg; float k = ((o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.02) / (0.02 + abs(a.g - z) / z * 12.0); s += a.r * k; w += k; } return s / w; }
  vec3 escena(){ vec4 c = texture2D(t, en(vUv)); if (aoF > 0.0) { float o = contacto(); o *= mix(1.0, sqrt(o), 0.7); vec3 h = clamp(c.rgb / max(mx(c.rgb), 1e-4), 0.0, 1.0); c.rgb *= mix(vec3(1.0), mix(vec3(o), mix(vec3(o), vec3(1.0), h * 0.28), 1.0 - o), clamp(c.a, 0.0, 1.0) * aoF); } return c.rgb; }\n`;
const SUMA = JUNTA + 'uniform sampler2D ant; uniform float n, ex; void main(){ vec3 c = cierra(min(escena(), vec3(200.0)), ex); gl_FragColor = vec4(n < 1.5 ? c : mix(texture2D(ant, vUv).rgb, c, 1.0 / n), 1.0); }';
// resplandor: se achica a un cuarto quedándose solo con lo que pasa del umbral, sigue achicando y después vuelve a crecer sumando cada tamaño
const BRILLO = CUR + LEE + `uniform sampler2D t; uniform vec2 px; uniform float umbral, ex, junto; varying vec2 vUv; void main(){ vec3 s = vec3(0.0); float w = 0.0; for (int i = 0; i < 4; i ++) { vec3 c = texture2D(t, en(vUv + px * vec2(float(i & 1) * 2.0 - 1.0, float(i >> 1) * 2.0 - 1.0))).rgb; if (junto > 0.5) c = abre(c, ex); c = min(c * ex, vec3(24.0)); float l = mx(c), k = 1.0 / (1.0 + l); s += c * smoothstep(umbral, umbral + 1.2, l) * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }`;
const BAJA = LEE + 'uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c = texture2D(t, en(vUv)).rgb * 4.0; c += texture2D(t, en(vUv + px)).rgb + texture2D(t, en(vUv - px)).rgb + texture2D(t, en(vUv + vec2(px.x, -px.y))).rgb + texture2D(t, en(vUv + vec2(-px.x, px.y))).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }';
const SUBE = LEE + 'uniform sampler2D t, otro; uniform vec4 e2; uniform vec2 px; uniform float peso; varying vec2 vUv; vec3 l(float x, float y){ return texture2D(t, en(vUv + px * vec2(x, y))).rgb; } void main(){ vec3 c = l(-2.0, 0.0) + l(2.0, 0.0) + l(0.0, -2.0) + l(0.0, 2.0) + (l(-1.0, 1.0) + l(1.0, 1.0) + l(-1.0, -1.0) + l(1.0, -1.0)) * 2.0; gl_FragColor = vec4(c / 12.0 * peso + texture2D(otro, min(vUv * e2.xy, e2.zw)).rgb, 1.0); }';
const FINAL = pre => (pre ? CUR + 'uniform sampler2D t; uniform float ex; varying vec2 vUv; vec3 escena(){ return abre(texture2D(t, vUv).rgb, ex); }\n' : JUNTA + 'uniform float ex;\n') + `uniform sampler2D b1; uniform vec4 eb; uniform float fuerza, borde, sat, pastel; uniform vec3 bal, papel;
  void main(){ vec3 c = escena(); if (fuerza > 0.0) c += texture2D(b1, min(vUv * eb.xy, eb.zw)).rgb * fuerza / ex;
    c *= bal; c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, sat), 0.0); vec2 q = vUv - 0.5; c *= 1.0 - borde * dot(q, q);
    c = mix(c, c * 0.86 + papel * 0.1, pastel);   // maqueta limpia: un velo del color del papel, como pintura mate
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  }`;
// sucesión pareja para correr la imagen, el sol y el ruido
export const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };

export function crearImagen(renderer, LUZ) { let ok = false, fl = false; try { fl = renderer.extensions.has('EXT_color_buffer_float'); ok = fl || renderer.extensions.has('EXT_color_buffer_half_float'); } catch (e) {} if (!ok) return null;
  const esc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), v2 = () => new THREE.Vector2(), v4 = () => new THREE.Vector4(1, 1, 1, 1), V = v => ({ value: v }); quad.frustumCulled = false; esc.add(quad);
  const M = (fs, u, tono) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: !!tono });
  const zz = V(v2()), T = V(v2()), ex = V(1), junta = { t: V(null), ao: V(null), tD: V(null), e: V(v4()), zz, wh: V(v2()), T, aoF: V(0) }, fin = { b1: V(null), eb: V(v4()), fuerza: V(0), borde: V(0), sat: V(1), pastel: V(0), ex, bal: V(new THREE.Vector3(1, 1, 1)), papel: V(new THREE.Color()) };
  const mPr = M(PROF, { tD: V(null), zz }), mAO = M(AO, { tP: V(null), pc: V(v4()), foc: V(v2()), k: V(v4()), T, nd: V(1) }), mLi = M(LISO, { t: V(null), T }), mBr = M(BRILLO, { t: V(null), e: V(v4()), px: V(v2()), umbral: V(1), ex, junto: V(0) }), mBa = M(BAJA, { t: V(null), e: V(v4()), px: V(v2()) }), mSb = M(SUBE, { t: V(null), otro: V(null), e: V(v4()), e2: V(v4()), px: V(v2()), peso: V(1) }), mSu = M(SUMA, { ...junta, ant: V(null), n: V(1), ex }), mF = M(FINAL(false), { ...junta, ...fin }, true), mP = M(FINAL(true), { t: V(null), ...fin }, true);
  const tam = v2(), jit = new THREE.Matrix4(); let W = 0, H = 0, w = 0, h = 0, mu = 0, rE = null, prof = null, aoA = null, aoB = null, ba = [], su = [], suma = null;
  const rt = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(2, Math.ceil(a)), Math.max(2, Math.ceil(b)), Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o)), pasa = (m, dst) => { quad.material = m; renderer.setRenderTarget(dst); renderer.render(esc, cam); };
  const usa = (r, a, b) => { r.viewport.set(0, 0, a, b); r.scissor.set(0, 0, a, b); r.scissorTest = a < r.width || b < r.height; r.uw = a; r.uh = b; }, parte = (u, r) => u.value.set(r.uw / r.width, r.uh / r.height, (r.uw - 0.5) / r.width, (r.uh - 0.5) / r.height);
  function medidas(s) { renderer.getDrawingBufferSize(tam); if (tam.x !== W || tam.y !== H || mu !== P.muestras) { W = tam.x; H = tam.y; mu = P.muestras; for (const r of [rE, prof, aoA, aoB, ...ba, ...su, ...(suma || [])]) if (r) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); } suma = null;
      const cerca = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, liv = fl ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : {};
      rE = rt(W, H, { depthBuffer: true, samples: mu, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); prof = rt(W / 2, H / 2, { ...cerca, format: THREE.RedFormat, type: fl ? THREE.FloatType : THREE.HalfFloatType }); aoA = rt(W / 2, H / 2, { ...cerca, format: THREE.RGFormat }); aoB = rt(W / 2, H / 2, { ...cerca, format: THREE.RGFormat }); ba = [4, 8, 16, 32].map(k => rt(W / k, H / k, liv)); su = [4, 8, 16].map(k => rt(W / k, H / k, liv)); w = 0; }
    const a = Math.max(2, Math.round(W * s)), b = Math.max(2, Math.round(H * s)); if (a === w && b === h) return; w = a; h = b; usa(rE, w, h); for (const r of [prof, aoA, aoB]) usa(r, Math.ceil(w / 2), Math.ceil(h / 2)); [...ba, ...su].forEach((r, i) => { const k = [4, 8, 16, 32, 4, 8, 16][i]; usa(r, Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k))); }); T.value.set(prof.uw, prof.uh); junta.wh.value.set(w, h); parte(junta.e, rE); }
  function brillo(src, junto) { const u = mBr.uniforms; u.t.value = src.texture; parte(u.e, src); u.px.value.set(1 / src.uw, 1 / src.uh); u.umbral.value = P.umbral; u.junto.value = junto ? 1 : 0; pasa(mBr, ba[0]);
    for (let i = 1; i < 4; i++) { const q = mBa.uniforms, r = ba[i - 1]; q.t.value = r.texture; parte(q.e, r); q.px.value.set(1 / r.uw, 1 / r.uh); pasa(mBa, ba[i]); }
    let r = ba[3]; for (let i = 2; i >= 0; i--) { const q = mSb.uniforms; q.t.value = r.texture; parte(q.e, r); q.px.value.set(0.5 / r.uw, 0.5 / r.uh); q.otro.value = ba[i].texture; parte(q.e2, ba[i]); q.peso.value = 1.15; pasa(mSb, su[i]); r = su[i]; }
    fin.b1.value = su[0].texture; parte(fin.eb, su[0]); fin.fuerza.value = P.fuerza * 0.25; }
  // n: 0 = un cuadro común; 1, 2, 3… = el cuadro número n de los que se juntan con la cámara quieta. liviana: sin contacto ni resplandor
  const P = { umbral: 1, fuerza: 0.5, borde: 0.5, ao: 0.85, sat: 1.06, bal: [1, 1, 1], pastel: 0, papel: 0xffffff, radio: 0.95, tope: 48, muestras: 4, escala: 1,
    dibujar(scene, camara, n = 0, liviana = false) { medidas(n ? 1 : P.escala); const conAO = !liviana && !(P.pobre && !n) && P.ao > 0.01 && camara.isPerspectiveCamera, antes = renderer.getRenderTarget(), pm = camara.projectionMatrix, el = pm.elements, auto = scene.matrixWorldAutoUpdate; LUZ.m.w = 1; ex.value = renderer.toneMappingExposure;
      if (n > 1) { jit.copy(pm); el[8] += (halton(n, 2) - 0.5) * 2 / w; el[9] += (halton(n, 3) - 0.5) * 2 / h; camara.projectionMatrixInverse.copy(pm).invert(); }
      renderer.setRenderTarget(rE); const a = rE.width, b = rE.height; rE.width = w; rE.height = h; scene.matrixWorldAutoUpdate = false; try { renderer.render(scene, camara); } finally { rE.width = a; rE.height = b; scene.matrixWorldAutoUpdate = auto; LUZ.m.w = 0; }   // con menos puntos solo se resuelve la parte usada
      junta.t.value = rE.texture; junta.tD.value = rE.depthTexture; zz.value.set(el[10], el[14]); junta.aoF.value = conAO ? P.ao : 0;
      if (conAO) { mPr.uniforms.tD.value = rE.depthTexture; pasa(mPr, prof); const u = mAO.uniforms; u.tP.value = prof.texture; u.pc.value.set(4 / w, 4 / h, el[8] + 1 / w, el[9] + 1 / h); u.foc.value.set(el[0], el[5]); u.k.value.set(P.radio, n ? halton(n, 5) : 0, n ? halton(n, 7) : 0, n ? 4 : 3); u.nd.value = n ? 2 : 1; pasa(mAO, aoA); if (n < 3) { mLi.uniforms.t.value = aoA.texture; pasa(mLi, aoB); } junta.ao.value = (n < 3 ? aoB : aoA).texture; }
      fin.sat.value = P.sat; fin.borde.value = P.borde; fin.pastel.value = P.pastel; fin.papel.value.set(P.papel); fin.bal.value.set(...P.bal); fin.fuerza.value = 0; const conB = !liviana && P.fuerza > 0.001;
      if (n) { if (!suma) suma = [0, 1].map(() => { const r = rt(W, H, { type: fl ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); usa(r, W, H); return r; }); mSu.uniforms.ant.value = suma[1].texture; mSu.uniforms.n.value = n; pasa(mSu, suma[0]); suma.reverse(); if (conB) brillo(suma[1], true); mP.uniforms.t.value = suma[1].texture; pasa(mP, antes); }
      else { if (conB) brillo(rE, false); pasa(mF, antes); }
      if (n > 1) { pm.copy(jit); camara.projectionMatrixInverse.copy(pm).invert(); } },
    get tam() { return [W, H, w, h]; } };
  return P; }
