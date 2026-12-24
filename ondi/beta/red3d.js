// Ondi beta · la red viva de la maqueta (22/12/2026). Queda pegada a cada equipo al girar y acercar, y los galpones la tapan de verdad: lo que queda detrás o adentro se ve
// apenas, a rayitas, como en un plano. No toca las piezas ni se guarda.
// En la compu se pinta ENCIMA de la imagen ya terminada por el motor, leyendo su profundidad: los colores son los de la marca, de día y de noche; con la vista quieta el motor
// afina la maqueta como una foto mientras la luz sigue corriendo, y cada paso de la luz no vuelve a dibujar el lugar (se guarda la imagen y se pone abajo). En el celular, que no
// tiene esa última pasada, va adentro de la escena, con los mismos colores.
//   hilos    cable o fibra de cada equipo a su rack y del rack al principal; en orden, la luz corre del principal hacia los equipos; sin red, el hilo se apaga
//   puntos   una luz por equipo y una boca (con sus dos luces) por rack. En orden son chicos: el color aparece cuando hay algo que mirar
//   zonas    el edificio que quedó sin red (ámbar), el alcance del Wi-Fi y hacia dónde mira cada cámara
// El lugar se ve siempre entero, con su luz: lo caído se distingue por su color y su latido, sin tapar la maqueta.
// Recorriendo a pie se ve lo que se vería estando ahí: los hilos, sin lo que tapan las paredes, y ningún punto (R.pie).
// Estados: 0 en orden · 1 atención o sin red por otra causa · 2 caído (la causa) · 3 sin dato · 4 elegido
const COMUN = `uniform vec2 res; uniform float t, noche, esc, dpr;
  const vec3 AZUL = vec3(.0033, .1144, 1.), VERDE = vec3(.013, .62, .16), AMBAR = vec3(1., .5, 0.), ROJO = vec3(1., .035, .05), GRIS = vec3(.2, .23, .26);`;
const TAPA = `
#ifdef ENCIMA
  uniform highp sampler2D tProf; uniform vec4 prof;   // prof: qué parte de la textura se usó (xy) y cómo pasar de profundidad a metros (zw)
  float oc(){ float d = texture2D(tProf, gl_FragCoord.xy / res * prof.xy).x, w = 1. / gl_FragCoord.w; return d > .9999999 ? 0. : step(prof.w / (d * 2. - 1. + prof.z) + .25 + w * .004, w); }
#else
  uniform float oculto; float oc(){ return oculto; }
#endif
`;
const FIN = `
    #include <colorspace_fragment>`;   // sin la curva de color del motor: el azul es el azul de Ondi
const HILO_VS = COMUN + `attribute vec3 a, b; attribute vec4 q; attribute float e; uniform float cerca, ppm; varying float vD, vE, vF, vT, vA, vG; varying vec2 vW;   // vW: de qué lado del hilo (x) por la profundidad (y). Así el ancho queda parejo aunque una punta esté pegada a la cámara y la otra a cien metros
  void main(){ vE = e; vW = vec2(0., 1.); vF = q.z; vT = q.w; vD = 0.; gl_Position = vec4(2., 2., 2., 1.); if (e < -.5) return;
    vec4 A = modelViewMatrix * vec4(a, 1.), B = modelViewMatrix * vec4(b, 1.); float n = -cerca, da = q.x, db = q.y; if (A.z > n && B.z > n) return;
    if (A.z > n) { float k = (n - B.z) / (A.z - B.z); A = mix(B, A, k); da = mix(db, da, k); } else if (B.z > n) { float k = (n - A.z) / (B.z - A.z); B = mix(A, B, k); db = mix(da, db, k); }
    vec4 pa = projectionMatrix * A, pb = projectionMatrix * B; vec2 sa = pa.xy / pa.w * res * .5, sb = pb.xy / pb.w * res * .5, d = sb - sa; float L = length(d); d = L > .001 ? d / L : vec2(1., 0.);
    float g = (q.w > .5 ? clamp(ppm * .22, 2.5, 7.) : clamp(ppm * .07, 1.35, 3.5)) + (e > 3.5 ? 1.2 : 0.) + 1.; vA = g; vG = 0.;
    vG = noche * (e > .5 && e < 1.5 ? 0. : 5. + g);   // de noche, cada hilo alumbra un poco alrededor
    g = (g + vG) * dpr;
    bool ini = position.x < .5; vec4 p = ini ? pa : pb; vec2 o = vec2(-d.y, d.x) * position.y * g * .5 + d * (ini ? -1. : 1.) * g * .3; p.xy += o / res * 2. * p.w; gl_Position = p; vW = vec2(position.y, 1.) * p.w; vD = ini ? da : db; }`;
const HILO_FS = COMUN + TAPA + `uniform float pie; varying float vD, vE, vF, vT, vA, vG; varying vec2 vW;
  void main(){ float vS = vW.x / vW.y, px = abs(vS) * (vA + vG), borde = 1. - smoothstep(.5, 1., px / vA), fib = step(.5, vT), oculto = oc(), paso = mix(26., 44., fib) * esc, k = fract((vD - t * mix(20., 34., fib) * esc) / paso + vF);
    if (oculto > .5 && (vE > 4.5 || pie > .5)) discard;   // del borde de la zona, y de todo si se recorre a pie, solo lo que se ve
    float luz = smoothstep(mix(.62, .5, fib), .97, k) * (1. - smoothstep(.975, 1., k)) * (step(vE, .5) + step(3.5, vE)); vec3 h = AZUL, c; float al;
    if (vE > .5 && vE < 1.5) { c = mix(vec3(.3, .33, .36), vec3(.16, .18, .2), noche); al = .62 * step(fract(vD / (7. * esc)), .55); }
    else if (vE > 1.5 && vE < 2.5) { c = h = ROJO; al = .9; }
    else if (vE > 4.5) { c = h = AMBAR; al = .95; }
    else { c = mix(AZUL, mix(vec3(.02, .2, 1.), vec3(.36, .64, 1.), noche), luz); al = mix(mix(.3, .42, fib) + .04 * noche + step(3.5, vE) * .35, 1., luz * mix(.85, .92, noche)); }
    if (oculto > .5) { al *= vE > 3.5 ? .55 : .34; if (vE < .5) al *= .45 + .55 * step(fract(vD / (3.2 * esc)), .6); }
    float ha = vG > 0. ? exp(-max(0., px - vA * .5) / (vG * .28)) * (.16 + .34 * luz) * (1. - oculto * .7) * (1. - smoothstep(.7, 1., abs(vS))) : 0., a = al * borde; gl_FragColor = vec4(mix(h, c, a / max(a + ha * (1. - a), 1e-4)), a + ha * (1. - a));` + FIN + '}';
const PUNTO_VS = COMUN + `attribute vec3 p; attribute vec4 m; uniform float lejos; varying vec2 vU; varying float vE, vC, vF, vR, vL;
  void main(){ vE = m.x; vC = m.y; vF = m.z; gl_Position = vec4(2., 2., 2., 1.); if (m.x < -.5) return; vec4 c = projectionMatrix * modelViewMatrix * vec4(p, 1.); if (c.w <= 0.) return;
    float r = vC > .5 ? mix(12.5, 9., lejos) : mix(6., 4.2, lejos); if (vE > .5 && vE < 1.5) r *= 1.3; if (vE > 3.5) r *= 1.55; if (vE > 1.5 && vE < 2.5) r = vC > .5 ? 30. : 26.; vR = r + 4.; vL = vR + noche * 5. * step(vC, .5); float ch = vC > .5 && (vE < 1.5 || vE > 2.5) ? mix(1., 1.35, lejos) : 1.;   // de lejos, la boca del rack más chica
    vU = position.xy * vL * ch; c.xy += position.xy * vL * dpr / res * 2. * c.w; c.z = 0.; gl_Position = c; }`;
const PUNTO_FS = COMUN + `varying vec2 vU; varying float vE, vC, vF, vR;
  float caja(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main(){ float r = length(vU), aa = 1.1 / dpr; vec3 col = vE < .5 ? VERDE : vE < 1.5 ? AMBAR : vE < 2.5 ? ROJO : vE < 3.5 ? GRIS : AZUL, aro = mix(vec3(1.), vec3(.006, .008, .01), noche); vec4 o = noche > .5 && vC < .5 && vE < 1.5 ? vec4(col, .3 * exp(-max(0., r - vR + 4.) / 2.6)) : vec4(0.);
    if (vE > 1.5 && vE < 2.5) { float w = fract(t * .55 + vF), R = mix(9., 28., w); o = vec4(ROJO, (1. - smoothstep(.8, 2.4, abs(r - R))) * (1. - w) * .9 + .16 * (1. - smoothstep(6., 26., r))); }
    if (vC > .5) { float d = caja(vU, vec2(9., 6.6), 1.6); if (d < 1.6) { o = mix(o, vec4(aro, 1.), 1. - smoothstep(1.6 - aa, 1.6, d)); o = mix(o, vec4(vec3(.022, .028, .034), 1.), 1. - smoothstep(-aa, 0., d));
        float s = min(caja(vU + vec2(0., .4), vec2(5.6, 2.3), .3), caja(vU + vec2(0., 3.1), vec2(2.8, 1.4), .3)); o.rgb = mix(o.rgb, vec3(.001), 1. - smoothstep(-aa, 0., s)); o.rgb = mix(o.rgb, vec3(.35, .24, .06), (1. - smoothstep(0., .5, abs(vU.y - 1.1))) * step(abs(vU.x), 4.6) * step(.45, fract(vU.x * .62)));
        float l1 = caja(vU - vec2(-5.4, 4.5), vec2(2.1, .9), .2), l2 = caja(vU - vec2(5.4, 4.5), vec2(2.1, .9), .2), act = vE < .5 ? step(.35, fract(t * 1.7 + vF * 7.)) : 1.; vec3 der = vE > .5 && vE < 2.5 ? col : vE > 2.5 && vE < 3.5 ? GRIS : AMBAR * mix(.25, 1., act);
        o.rgb = mix(o.rgb, col, 1. - smoothstep(-aa, aa, l1)); o.rgb = mix(o.rgb, der, 1. - smoothstep(-aa, aa, l2)); } }
    else { float R = vE > 1.5 && vE < 2.5 ? 7. : vR - 4.; if (r < R + .6) { o = mix(o, vec4(aro, .96), 1. - smoothstep(R - aa, R, r)); o = mix(o, vec4(col, 1.), 1. - smoothstep(R * .66 - aa, R * .66, r)); } }
    if (o.a < .01) discard; gl_FragColor = o;` + FIN + '}';
const ZONA_VS = COMUN + 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const ZONA_FS = COMUN + TAPA + 'uniform float alto, op; varying float vY; void main(){ if (oc() > .5) discard; float k = clamp(vY / alto, 0., 1.); gl_FragColor = vec4(AMBAR * mix(1., .62, noche), op * mix(1., 1.2, noche) * (.55 + .45 * k) * (.86 + .14 * sin(t * 2.2)));' + FIN + '}';

const HOJA_VS = COMUN + 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', HOJA_FS = COMUN + TAPA + `uniform sampler2D map; varying vec2 vUv;
  float curva(float s, float v, float w){ return 1. - smoothstep(.5, 1.5, abs(s - v) / w); }
  // s: de 1 (al lado de un punto) a 0 (donde se termina su alcance). Turquesa donde llega bien, ámbar donde llega justo, con una línea en cada escalón; donde no llega queda el techo a la vista
  void main(){ vec4 c = texture2D(map, vUv); float s = c.r, w = max(fwidth(s), 1e-4), k = smoothstep(.1, .36, s), l = max(curva(s, .3, w), curva(s, .62, w) * .4), b = curva(s, .02, w * 1.4), a = smoothstep(.005, .035, s) * mix(.3, .5, smoothstep(.05, .85, s));
    vec3 h = mix(vec3(.88, .43, .06), vec3(.01, .56, .53), k); gl_FragColor = vec4(mix(h, vec3(1.), l * .55), max(max(a, l * .62), b * .4) * c.a * mix(.9, .82, noche) * (1. - oc())); if (gl_FragColor.a < .004) discard;` + FIN + '}';
const CAMPO_VS = COMUN + 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', CAMPO_FS = COMUN + TAPA + 'uniform vec3 cen; varying vec2 vP; void main(){ gl_FragColor = vec4(vec3(.478, .31, .878), mix(.62, .1, clamp(distance(vP, cen.xy) / cen.z, 0., 1.)) * mix(1., .3, oc()));' + FIN + '}';
const COPIA_FS = 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.); }';

export function redViva(M) {
  const { motor } = M, T = motor.THREE, G = new T.Group(), ENC = !!motor.post, ESC = ENC ? new T.Scene() : motor.scene; G.name = 'ondi-red'; ESC.add(G); let sucio = true; const tocar = () => { if (ENC) sucio = true; else motor.dirty = true; };
  const U = { res: { value: new T.Vector2(1, 1) }, t: { value: 0 }, noche: { value: 0 }, esc: { value: 1 }, dpr: { value: 1 }, cerca: { value: 0.5 }, ppm: { value: 1 }, lejos: { value: 1 }, pie: { value: 0 }, tProf: { value: null }, prof: { value: new T.Vector4(1, 1, -1, -1) } };
  const mat = (vs, fs, u, o) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...u }, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide, ...o, ...(ENC ? { defines: { ENCIMA: 1 }, depthTest: false, polygonOffset: false } : {}) });
  const inst = (attrs, n) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    for (const [k, d, w] of attrs) g.setAttribute(k, new T.InstancedBufferAttribute(new T.Float32BufferAttribute(d, w).array, w)); return g; };
  const malla = (g, m, orden) => { const k = new T.Mesh(g, m); k.frustumCulled = false; k.renderOrder = orden; k.raycast = () => {}; return k; };
  const mV = mat(HILO_VS, HILO_FS, { oculto: { value: 0 } }, { depthFunc: T.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -14 }), mO = mat(HILO_VS, HILO_FS, { oculto: { value: 1 } }, { depthFunc: T.GreaterDepth }), mP = mat(PUNTO_VS, PUNTO_FS, {}, { depthTest: false });
  const R = { grupo: G, capas: { estado: true, cables: true, wifi: false, camaras: false, racks: true }, H: null, P: null, quieto: matchMedia('(prefers-reduced-motion: reduce)').matches, ver: true, pie: false, elegida: '' };
  const zonas = new T.Group(), wifi = new T.Group(), campos = new T.Group(); G.add(zonas, wifi, campos);
  const vacia = g => { for (const o of [...g.children]) { g.remove(o); o.geometry.dispose(); const m = o.material.uniforms && o.material.uniforms.map; if (m) m.value.dispose(); o.material.dispose(); } };
  const saca = k => { for (const o of k ? [].concat(k) : []) { G.remove(o); o.geometry.dispose(); } };

  // hilos: [{ id, pts: [[x, y, z]…], fibra, fase }]
  R.hilos = L => { saca(R.H && R.H.m); const a = [], b = [], q = [], de = []; L.forEach((h, i) => { let d = 0; for (let k = 1; k < h.pts.length; k++) { const p = h.pts[k - 1], r = h.pts[k], s = Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]); if (s < 0.01) continue; a.push(...p); b.push(...r); q.push(d, d + s, h.fase ?? (i * 0.137) % 1, h.fibra ? 1 : 0); de.push(i); d += s; } h.largo = d; });
    const g = inst([['a', a, 3], ['b', b, 3], ['q', q, 4], ['e', de.map(() => 0), 1]], de.length), m = ENC ? [malla(g, mV, 65)] : [malla(g, mO, 64), malla(g, mV, 65)]; R.H = { L, de, g, m }; if (de.length) G.add(...m); tocar(); };
  // puntos: [{ id, p: [x, y, z], rack }]
  R.puntos = L => { saca(R.P && R.P.m); const p = [], m = []; L.forEach((x, i) => { p.push(...x.p); m.push(0, x.rack ? 1 : 0, (i * 0.377) % 1, 0); });
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = L.length; g.setAttribute('p', new T.InstancedBufferAttribute(new T.Float32BufferAttribute(p, 3).array, 3)); g.setAttribute('m', new T.InstancedBufferAttribute(new T.Float32BufferAttribute(m, 4).array, 4));
    const k = malla(g, mP, 70); k.visible = !R.pie; R.P = { L, g, m: k }; if (L.length) G.add(k); tocar(); };
  // el estado de cada cosa: estH(id) y estP(id) devuelven el número de arriba, o -1 para no dibujarla. Es barato: se llama al mover la línea de tiempo
  R.estados = (estH, estP) => { if (R.H) { const A = R.H.g.getAttribute('e'); R.H.de.forEach((i, k) => { A.array[k] = estH(R.H.L[i]); }); A.needsUpdate = true; } if (R.P) { const A = R.P.g.getAttribute('m'); R.P.L.forEach((x, k) => { A.array[k * 4] = estP(x); }); A.needsUpdate = true; } tocar(); };
  // un prisma sobre el contorno (esquinas en metros), del piso al techo
  const prisma = (C, y0, y1, m, orden) => { const v = [], n = C.length, sh = C.map(c => new T.Vector2(c[0], c[1])), tri = T.ShapeUtils.triangulateShape(sh, []); for (const f of tri) for (const i of f) v.push(C[i][0], y1, C[i][1]); for (let i = 0; i < n; i++) { const c = C[i], d = C[(i + 1) % n]; v.push(c[0], y0, c[1], d[0], y0, d[1], d[0], y1, d[1], c[0], y0, c[1], d[0], y1, d[1], c[0], y1, c[1]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); return malla(g, m, orden); };
  // edificios sin red: [{ C, y0, y1 }]
  R.zonas = L => { vacia(zonas); const a = [], b = [], q = []; for (const z of L) { zonas.add(prisma(z.C, z.y0, z.y1, mat(ZONA_VS, ZONA_FS, { alto: { value: Math.max(1, z.y1) }, op: { value: 0.13 } }), 62)); z.C.forEach((c, i) => { const d = z.C[(i + 1) % z.C.length]; for (const [m, n] of [[[c[0], z.y1, c[1]], [d[0], z.y1, d[1]]], [[c[0], z.y0, c[1]], [c[0], z.y1, c[1]]], [[c[0], z.y0, c[1]], [d[0], z.y0, d[1]]]]) { a.push(...m); b.push(...n); q.push(0, 1, 0, 0); } }); }
    if (a.length) zonas.add(malla(inst([['a', a, 3], ['b', b, 3], ['q', q, 4], ['e', Array(a.length / 3).fill(5), 1]], a.length / 3), mat(HILO_VS, HILO_FS, { oculto: { value: 0 } }), 63)); tocar(); };
  // alcance del Wi-Fi: una hoja por edificio, apoyada en su techo (o en el piso si está a la vista por dentro), con la mancha de todos sus puntos junta. [{ C, y, aps: [[x, z, r]] }]
  R.wifi = L => { vacia(wifi); for (const z of L) { const xs = z.C.map(c => c[0]), zs = z.C.map(c => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min(6, 1400 / Math.max(x1 - x0, z1 - z0, 1)), c = document.createElement('canvas'), W = c.width = Math.max(4, Math.round((x1 - x0) * k)), H = c.height = Math.max(4, Math.round((z1 - z0) * k)), g = c.getContext('2d');
      g.beginPath(); z.C.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - x0) * k, (q[1] - z0) * k)); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-atop'; const nivel = document.createElement('canvas'); nivel.width = W; nivel.height = H; const n = nivel.getContext('2d'); n.fillRect(0, 0, W, H); n.globalCompositeOperation = 'lighten';   // en cada lugar vale el punto que mejor le llega, no la suma
      for (const [x, y, r] of z.aps) { const X = (x - x0) * k, Y = (y - z0) * k, gr = n.createRadialGradient(X, Y, 0, X, Y, r * k); gr.addColorStop(0, '#f00'); gr.addColorStop(1, '#000'); n.fillStyle = gr; n.beginPath(); n.arc(X, Y, r * k, 0, 7); n.fill(); } g.drawImage(nivel, 0, 0);
      const tx = new T.CanvasTexture(c); tx.anisotropy = 4; const h = malla(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), mat(HOJA_VS, HOJA_FS, { map: { value: tx }, oculto: { value: 0 } }, { polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), 61); h.position.set((x0 + x1) / 2, z.y, (z0 + z1) / 2); wifi.add(h); } tocar(); };
  // lo que ve cada cámara: [{ id, x, z, al, v }]. v son los triángulos que da el motor, ya cortados en las paredes (ninguno si no ve nada); con un motor que no los da, un abanico entero
  const abanico = c => { const v = [], n = c.ap >= 6.28 ? 48 : Math.max(8, Math.round(c.ap * 14)), pt = i => { const a = c.r - c.ap / 2 + c.ap * i / n; return [c.x + Math.sin(a) * c.al, c.y, c.z + Math.cos(a) * c.al]; }; for (let i = 0; i < n; i++) v.push(c.x, c.y, c.z, ...pt(i), ...pt(i + 1)); return v; };
  R.campos = L => { vacia(campos); for (const c of L) { const v = c.v === undefined ? abanico(c) : c.v; if (!v || !v.length) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      for (const oc of ENC ? [0] : [0, 1]) { const k = malla(oc ? g.clone() : g, mat(CAMPO_VS, CAMPO_FS, { cen: { value: new T.Vector3(c.x, c.z, c.al) }, oculto: { value: oc } }, { depthFunc: oc ? T.GreaterDepth : T.LessEqualDepth, polygonOffset: !oc, polygonOffsetFactor: -20, polygonOffsetUnits: -20 }), 61); k.userData.id = c.id; campos.add(k); } } R.pintarCapas(); };
  R.pintarCapas = () => { const c = R.capas; if (R.H) for (const m of R.H.m) m.visible = !!(c.cables || c.camino); wifi.visible = !!c.wifi; campos.visible = !!c.camaras; for (const k of campos.children) k.visible = k.userData.id !== R.elegida; tocar(); };
  R.quitar = () => { ESC.remove(G); R.muerta = true; };

  // en cada cuadro: el reloj de la luz (a 24 por segundo, para no gastar) y las medidas de pantalla. Sin nada que se mueva, no se redibuja
  // Cuando va adentro de la escena, si en 45 s nadie toca nada y está todo en orden, o si el equipo es lento, la luz se frena de a poco y la placa descansa.
  let acum = 0, anda = 1; const tam = new T.Vector2(); R.ult = performance.now(); R.toca = () => { R.ult = performance.now(); };
  function reloj(dt) { if (R.muerta) return false; const el = M.sel && M.sel.t === 'camara' ? M.sel.id : ''; if (el !== R.elegida) { R.elegida = el; R.pintarCapas(); }   // la cámara elegida muestra el campo del motor, con sus distancias: el violeta de esa no va
    if (G.visible !== R.ver) { G.visible = R.ver; tocar(); } if (U.pie.value !== +R.pie) { U.pie.value = +R.pie; if (R.P) R.P.m.visible = !R.pie; tocar(); } if (!R.ver || R.quieto) return false;
    const lento = motor.lentitud && motor.lentitud() > (ENC ? 160 : 70); acum += dt; if (acum < (lento ? 0.4 : 1 / 24)) return false; const q = R.sigue || ENC && !lento || !lento && performance.now() - R.ult < 45000 ? 1 : 0; anda += Math.max(-acum / 2, Math.min(acum * 2, q - anda)); U.t.value += acum * anda; acum = 0; return anda > 0.01 && !document.hidden && !!(R.capas.cables || R.hayAlgo); }
  motor.cada.push(dt => { const m = reloj(dt); if (!ENC) return m; if (m) sucio = true; return false; });
  function medidas(r, cam) { r.getDrawingBufferSize(tam); U.res.value.copy(tam); U.dpr.value = r.getPixelRatio(); U.noche.value = motor.tema === 'oscuro' ? 1 : 0; U.cerca.value = cam.near * 1.02; const d = motor.C.d; U.ppm.value = motor.canvas.clientHeight / (2 * d * Math.tan((motor.fovVista ? motor.fovVista() : cam.fov) * Math.PI / 360)); U.esc.value = Math.pow(2, Math.round(Math.log2(Math.max(0.06, Math.min(2, d / 380))))); U.lejos.value = Math.min(1, Math.max(0, (d - 90) / 160)); }
  let dest = null, busca = false; const antes = motor.scene.onBeforeRender; motor.scene.onBeforeRender = function (r, s, cam, rt) { if (antes) antes.apply(this, arguments); medidas(r, cam); if (busca && rt && rt.depthTexture) { dest = rt; busca = false; } };
  if (!ENC) return R;

  // ---------- encima de la imagen terminada ----------
  // el motor termina un cuadro → se guarda (si la vista está quieta) y se pinta la red. Entre cuadro y cuadro del motor, cuando la luz avanza, se pone la imagen guardada y la red de nuevo
  const r = motor.renderer, dibujar = motor.post.dibujar; let base = null, lista = false, pose = '', puso = 0; const fondo = malla(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: COPIA_FS, uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false }), 0); ESC.add(fondo);
  // sus programas se piden de entrada, sin esperar a la placa: hasta que están se ve el lugar sin la red. Y si al último cuadro del motor le faltó algo, en la pantalla sigue el anterior: la red arriba de nada se veía sobre negro
  const PRUEBA = new T.PlaneGeometry(1, 1), uno = () => ({ value: 1 }), PIDE = motor.placa ? [mV, mP, fondo.material, mat(ZONA_VS, ZONA_FS, { alto: uno(), op: uno() }), mat(HOJA_VS, HOJA_FS, { map: { value: null }, oculto: uno() }), mat(CAMPO_VS, CAMPO_FS, { cen: { value: new T.Vector3() }, oculto: uno() })].map(m => motor.placa.antes(malla(PRUEBA, m, 0), m, ESC, true)) : [];
  const incompleto = () => !!motor.placa && motor.placa.falto || !PIDE.every(q => q.ok);
  function pinta(conFondo) { if (!dest) return; medidas(r, motor.cam); const e = motor.cam.projectionMatrix.elements, ac = r.autoClear; U.tProf.value = dest.depthTexture; U.prof.value.set((dest.uw || dest.width) / dest.width, (dest.uh || dest.height) / dest.height, e[10], e[14]); fondo.visible = conFondo; r.autoClear = false; r.setRenderTarget(null); try { r.render(ESC, motor.cam); } finally { r.autoClear = ac; } sucio = false; puso = performance.now(); }
  function guarda() { const C = motor.C, q = [C.tx, C.tz, C.ty || 0, C.yaw, C.pitch, C.d, tam.x, tam.y].map(v => v.toFixed(3)).join(); if (q !== pose) { pose = q; lista = false; return; }
    if (!base || base.image.width !== tam.x || base.image.height !== tam.y) { if (base) base.dispose(); base = new T.FramebufferTexture(tam.x, tam.y); fondo.material.uniforms.t.value = base; } r.copyFramebufferToTexture(base); lista = true; }
  motor.post.dibujar = function (escena, cam, ...z) { busca = escena === motor.scene; dibujar.call(this, escena, cam, ...z); if (R.muerta || escena !== motor.scene || r.getRenderTarget() || incompleto()) return; if (motor.sacando || !R.ver) { lista = false; return; } guarda(); pinta(false); };
  motor.canvas.addEventListener('webglcontextrestored', () => { base = null; lista = false; motor.dirty = true; });
  // el reloj es el de la ventana de la maqueta, no el de la app: cuando se la suelta, se para solo. Con el de la app seguía andando para siempre y dejaba en la memoria cada maqueta que se había abierto
  const w = motor.canvas.ownerDocument.defaultView; (function paso() { if (R.muerta) return; w.requestAnimationFrame(paso); if (!sucio || !R.ver || motor.nodibujar || motor.sacando || motor.duerme || document.hidden || incompleto() || performance.now() - puso < 8) return; if (lista) pinta(true); else if (performance.now() - puso > 60) motor.dirty = true; })();
  return R;
}
