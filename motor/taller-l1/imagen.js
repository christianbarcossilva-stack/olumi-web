// Motor común (beta) · la imagen final (22/12): lo que pasa entre dibujar la escena y mostrarla.
//   1. la escena se dibuja aparte, con su profundidad (y, en la transparencia, cuánto de cada punto es luz indirecta: sombreado.js);
//   2. sombra de contacto (GTAO): oscurece rincones, pies de muebles y encuentros, solo sobre la luz indirecta;
//   3. con la cámara quieta se juntan muchos cuadros corridos menos de un punto, con el sol moviéndose adentro de su disco y el ruido cambiando:
//      los bordes quedan perfectos y las sombras, blandas de verdad. Después no se dibuja más;
//   4. resplandor apenas en lo muy brillante, balance de color, curva de cámara de fotos y un grano invisible que evita las bandas en paredes lisas.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BRILLO = 'uniform sampler2D t; uniform float umbral, ex; varying vec2 vUv; void main(){ vec3 c = min(texture2D(t, vUv).rgb * ex, vec3(8.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(umbral, umbral + 0.8, l), 1.0); }';
const BLUR = 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227027; c += (texture2D(t, vUv + d * 1.3846).rgb + texture2D(t, vUv - d * 1.3846).rgb) * 0.316216; c += (texture2D(t, vUv + d * 3.2308).rgb + texture2D(t, vUv - d * 3.2308).rgb) * 0.07027; gl_FragColor = vec4(c, 1.0); }';
// sombra de contacto con horizontes (Jimenez y otros 2016): en cada punto mira hasta dónde tapan las cosas de alrededor, en dos o tres direcciones, y
// suma el cielo que queda a la vista. El tamaño es en metros (medio metro adentro) y crece a lo lejos, para que también se note en una playa entera.
const AO = `uniform sampler2D tD; uniform mat4 pInv; uniform vec2 px, foc; uniform vec4 k; varying vec2 vUv;   // k: metros, giro del ruido, direcciones, pasos
  vec3 pos(ivec2 i){ vec2 u = (vec2(i) + 0.5) * px; vec4 v = pInv * vec4(u * 2.0 - 1.0, texelFetch(tD, i, 0).x * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
  void main(){ ivec2 T = textureSize(tD, 0), i0 = ivec2(vUv * vec2(T)); float d0 = texelFetch(tD, i0, 0).x; if (d0 >= 0.999999) { gl_FragColor = vec4(1.0, 9000.0, 0.0, 1.0); return; }
    vec3 P = pos(i0), a = pos(i0 - ivec2(1, 0)), b = pos(i0 + ivec2(1, 0)), c = pos(i0 - ivec2(0, 1)), d = pos(i0 + ivec2(0, 1)), dx = abs(a.z - P.z) < abs(b.z - P.z) ? P - a : b - P, dy = abs(c.z - P.z) < abs(d.z - P.z) ? P - c : d - P, N = normalize(cross(dx, dy)), V = normalize(-P);
    float z = -P.z, R = clamp(z * 0.03, k.x, 7.0), rp = R * foc.y / z * 0.5 * float(T.y), vis = 0.0; vec2 g = floor(gl_FragCoord.xy); float r1 = fract(52.9829189 * fract(dot(g + k.y * 5.588238, vec2(0.06711056, 0.00583715)))), r2 = fract(r1 * 7.31 + k.y * 0.618034 + mod(g.x + 2.0 * g.y, 4.0) * 0.25);
    rp = min(rp, float(T.y) * 0.35); if (rp < 1.5) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; } P += N * z * 0.0004;
    for (float s = 0.0; s < k.z; s++) { float f = 3.14159265 * (s + r1) / k.z; vec2 w = vec2(cos(f), sin(f)); vec3 D = vec3(w, 0.0), O = D - dot(D, V) * V, X = normalize(cross(O, V)), Q = N - X * dot(N, X); float l = length(Q), cn = clamp(dot(Q, V) / max(l, 1e-5), -1.0, 1.0), n = sign(dot(O, Q)) * acos(cn), l0 = cos(n + 1.5707963), l1 = cos(n - 1.5707963), h0 = l0, h1 = l1;
      for (float j = 0.0; j < k.w; j++) { float t = (j + r2) / k.w; t = t * t + 1.3 / rp; vec2 o = w * t * rp; vec3 A = pos(clamp(ivec2(vec2(i0) + 0.5 + o), ivec2(0), T - 1)) - P, B = pos(clamp(ivec2(vec2(i0) + 0.5 - o), ivec2(0), T - 1)) - P; float la = length(A), lb = length(B); h0 = max(h0, mix(l0, dot(A, V) / la, clamp(2.0 - 2.0 * la / R, 0.0, 1.0))); h1 = max(h1, mix(l1, dot(B, V) / lb, clamp(2.0 - 2.0 * lb / R, 0.0, 1.0))); }
      float A0 = n + max(-acos(h1) - n, -1.5707963), A1 = n + min(acos(h0) - n, 1.5707963); vis += l * (cn + 2.0 * A0 * sin(n) - cos(2.0 * A0 - n) + cn + 2.0 * A1 * sin(n) - cos(2.0 * A1 - n)) * 0.25; }
    gl_FragColor = vec4(clamp(vis / k.z, 0.0, 1.0), z, 0.0, 1.0); }`;
const AOB = `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
  void main(){ vec2 c = texture2D(t, vUv).rg; float s = c.r, w = 1.0; for (int i = -2; i <= 2; i++) { if (i == 0) continue; vec2 q = texture2D(t, vUv + d * float(i)).rg; float k = step(abs(q.g - c.g), 0.03 * c.g + 0.03) * (1.0 - abs(float(i)) * 0.22); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`;
// junta la escena con su sombra de contacto (de media resolución: se toma de los vecinos que están a la misma distancia, así no se corre en los bordes)
const JUNTA = `uniform sampler2D t, ao, tD; uniform mat4 pInv; uniform float aoF; varying vec2 vUv;
  float contacto(){ float d = texture2D(tD, vUv).x; if (d >= 0.999999) return 1.0; vec4 v = pInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); float z = -v.z / v.w; vec2 T = vec2(textureSize(ao, 0)), q = vUv * T - 0.5, f = fract(q); ivec2 i = ivec2(floor(q)); float s = 0.0, w = 0.0;
    for (int j = 0; j < 4; j++) { ivec2 o = ivec2(j & 1, j >> 1); vec2 a = texelFetch(ao, clamp(i + o, ivec2(0), ivec2(T) - 1), 0).rg; float k = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.02; k *= 1.0 / (0.02 + abs(a.g - z) / z * 12.0); s += a.r * k; w += k; } return s / w; }
  vec3 escena(){ vec4 c = texture2D(t, vUv); if (aoF > 0.0) { float o = pow(contacto(), 1.35); vec3 h = clamp(c.rgb / max(max(c.r, max(c.g, c.b)), 1e-4), 0.0, 1.0); c.rgb *= mix(vec3(1.0), mix(vec3(o), mix(vec3(o), vec3(1.0), h * 0.28), 1.0 - o), clamp(c.a, 0.0, 1.0) * aoF); } return c.rgb; }`;
const SUMA = JUNTA + 'uniform sampler2D ant; uniform float n; void main(){ vec3 c = min(escena(), vec3(60.0)); gl_FragColor = vec4(n < 1.5 ? c : mix(texture2D(ant, vUv).rgb, c, 1.0 / n), 1.0); }';
const FINAL = pre => (pre ? 'uniform sampler2D t; varying vec2 vUv; vec3 escena(){ return texture2D(t, vUv).rgb; }' : JUNTA) + `uniform sampler2D b1, b2, b3; uniform float fuerza, borde, sat, pastel, ex, hz; uniform vec3 bal, papel;
  void main(){ vec3 c = escena(); c += (texture2D(b1, vUv).rgb * 0.5 + texture2D(b2, vUv).rgb * 0.75 + texture2D(b3, vUv).rgb) * fuerza / ex;
    c *= bal; c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, sat), 0.0); vec2 q = vUv - 0.5; c *= 1.0 - borde * dot(q, q);
    c = mix(c, c * 0.86 + papel * 0.1, pastel);   // maqueta limpia: un velo del color del papel, como pintura mate
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  }`;
// sucesión pareja para correr la imagen y el sol
const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };

export function crearImagen(renderer, LUZ) { let ok = false; try { ok = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'); } catch (e) {} if (!ok) return null;
  const esc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), v2 = () => new THREE.Vector2(), U = (...n) => Object.fromEntries(n.map(k => [k, { value: null }])); quad.frustumCulled = false; esc.add(quad);
  const M = (fs, u, tono) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: !!tono });
  const junta = { t: { value: null }, ao: { value: null }, tD: { value: null }, pInv: { value: new THREE.Matrix4() }, aoF: { value: 0 } }, fin = { ...U('b1', 'b2', 'b3'), fuerza: { value: 0 }, borde: { value: 0 }, sat: { value: 1 }, pastel: { value: 0 }, ex: { value: 1 }, hz: { value: 0 }, bal: { value: new THREE.Vector3(1, 1, 1) }, papel: { value: new THREE.Color() } };
  const mBr = M(BRILLO, { t: { value: null }, umbral: { value: 1 }, ex: { value: 1 } }), mBl = M(BLUR, { t: { value: null }, d: { value: v2() } }), mAO = M(AO, { tD: { value: null }, pInv: junta.pInv, px: { value: v2() }, foc: { value: v2() }, k: { value: new THREE.Vector4(0.5, 0, 2, 4) } }), mAB = M(AOB, { t: { value: null }, d: { value: v2() } }), mSu = M(SUMA, { ...junta, ant: { value: null }, n: { value: 1 } }), mF = M(FINAL(false), { ...junta, ...fin }, true), mP = M(FINAL(true), { t: { value: null }, ...fin }, true);
  const tam = v2(), jit = new THREE.Matrix4(); let W = 0, H = 0, rE = null, niv = [], aoA = null, aoB = null, suma = null, muestras = 4;
  const rt = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o)), pasa = (m, dst) => { quad.material = m; renderer.setRenderTarget(dst); renderer.render(esc, cam); };
  function medidas() { renderer.getDrawingBufferSize(tam); if (tam.x === W && tam.y === H && rE && rE.samples === muestras) return; W = tam.x; H = tam.y; for (const r of [rE, aoA, aoB, ...niv.flat(), ...(suma || [])]) if (r) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); } suma = null; rE = rt(W, H, { depthBuffer: true, samples: muestras, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); const w2 = Math.ceil(W / 2), h2 = Math.ceil(H / 2); aoA = rt(w2, h2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); aoB = rt(w2, h2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); niv = [4, 8, 16].map(k => [rt(W / k | 0, H / k | 0), rt(W / k | 0, H / k | 0)]); }
  function brillo(src) { mBr.uniforms.umbral.value = P.umbral; mBr.uniforms.ex.value = renderer.toneMappingExposure; niv.forEach(([a, b], i) => { if (!i) { mBr.uniforms.t.value = src; pasa(mBr, a); } else { mBl.uniforms.t.value = src; mBl.uniforms.d.value.set(0, 0); pasa(mBl, a); }
      for (let v = 0; v < 2; v++) { mBl.uniforms.t.value = a.texture; mBl.uniforms.d.value.set(1 / a.width, 0); pasa(mBl, b); mBl.uniforms.t.value = b.texture; mBl.uniforms.d.value.set(0, 1 / a.height); pasa(mBl, a); } src = a.texture; });
    fin.b1.value = niv[0][0].texture; fin.b2.value = niv[1][0].texture; fin.b3.value = niv[2][0].texture; fin.fuerza.value = P.fuerza; fin.ex.value = renderer.toneMappingExposure; }
  // n: 0 = un cuadro común; 1, 2, 3… = el cuadro número n de los que se juntan con la cámara quieta
  const P = { umbral: 1, fuerza: 0.5, borde: 0.5, ao: 0.85, sat: 1.06, bal: [1, 1, 1], pastel: 0, papel: 0xffffff, radio: 0.5, tope: 48, set muestras(v) { muestras = v; }, get muestras() { return muestras; },
    dibujar(scene, camara, n = 0, liviana = false) { medidas(); const conAO = !liviana && P.ao > 0.01; const antes = renderer.getRenderTarget(), pm = camara.projectionMatrix; let dx = 0, dy = 0; LUZ.m.w = 1;
      if (n > 1) { dx = (halton(n, 2) - 0.5) * 2 / W; dy = (halton(n, 3) - 0.5) * 2 / H; jit.copy(pm); pm.elements[8] += dx; pm.elements[9] += dy; camara.projectionMatrixInverse.copy(pm).invert(); }
      renderer.setRenderTarget(rE); renderer.render(scene, camara); LUZ.m.w = 0; junta.t.value = rE.texture; junta.tD.value = rE.depthTexture; junta.pInv.value.copy(camara.projectionMatrixInverse); junta.aoF.value = conAO ? P.ao : 0;
      if (conAO) { const u = mAO.uniforms; u.tD.value = rE.depthTexture; u.px.value.set(1 / W, 1 / H); u.foc.value.set(pm.elements[0], pm.elements[5]); u.k.value.set(P.radio, n, n ? 2 : 3, n ? 4 : 5); pasa(mAO, aoA); if (n < 3) { mAB.uniforms.t.value = aoA.texture; mAB.uniforms.d.value.set(1 / aoA.width, 0); pasa(mAB, aoB); mAB.uniforms.t.value = aoB.texture; mAB.uniforms.d.value.set(0, 1 / aoA.height); pasa(mAB, aoA); } junta.ao.value = aoA.texture; }
      fin.sat.value = P.sat; fin.borde.value = P.borde; fin.pastel.value = P.pastel; fin.papel.value.set(P.papel); fin.bal.value.set(...P.bal);
      if (n) { if (!suma) suma = [0, 1].map(() => rt(W, H, { type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); mSu.uniforms.ant.value = suma[1].texture; mSu.uniforms.n.value = n; pasa(mSu, suma[0]); suma.reverse(); brillo(rE.texture); mP.uniforms.t.value = suma[1].texture; pasa(mP, antes); }
      else { if (liviana) fin.fuerza.value = 0; else brillo(rE.texture); pasa(mF, antes); }
      if (n > 1) { pm.copy(jit); camara.projectionMatrixInverse.copy(pm).invert(); } },
    get tam() { return [W, H]; } };
  return P; }
