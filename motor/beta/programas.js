// Motor común (beta) · los programas de la placa (23/12). Cada clase de material necesita uno y compilarlo tarda: medio segundo en una Mac nueva. La librería los pide de a uno, en el
// momento de usarlos, y espera con la página trabada: abrir un parque eran más de diez segundos sin que respondiera un botón. Acá no se espera nunca:
//   · se piden todos juntos y la placa los compila aparte; mientras falte alguno queda en pantalla la última imagen entera. Vale para la escena, sus sombras y las pasadas de la imagen final;
//   · lo que hay que preguntarle a la placa de cada uno se pregunta antes de dibujar con él. Una pregunta espera a que termine todo lo que ya se le pidió: hecha en el medio, frena;
//   · algo nuevo que aparece después (una capa, un equipo) no detiene lo demás: se ve en cuanto está.
import * as THREE from 'three';

export function programas(renderer, scene) { const dibuja = renderer.renderBufferDirect, P = { espera: [], fondo: [], total: 0, desde: 0, falto: false, sombra: false, activo: false }; let VI = new WeakMap(), abierta = false, papel = null, luces = null, cam = null, gasto = 0, vez = 0, faltaron = 0;
  const prueba = q => new RegExp(`[?&]${q}=1`).test(location.search); renderer.debug.checkShaderErrors = prueba('errores');   // mirar si cada programa salió bien también es preguntar: eso, en las pruebas
  // ?frio=1, para las pruebas: hace de cuenta que es la primera visita (la placa guarda lo compilado y desde la segunda no se nota)
  if (prueba('frio')) { const gl = renderer.getContext(), s = gl.shaderSource, sal = (1 + Math.random()).toFixed(7) + 'e-9'; gl.shaderSource = (x, t) => { const i = t.lastIndexOf('}'); s.call(gl, x, t.slice(0, i) + (/gl_Position/.test(t) ? ` gl_Position.x += ${sal};\n` : /pc_fragColor/.test(t) ? ` pc_fragColor.rgb += vec3( ${sal} );\n` : '') + t.slice(i)); }; }
  // la misma pintura pide otro programa según la malla (repetida, con color por copia, con huesos, con tangentes), los cortes que la atraviesan y adónde va (a la pantalla lleva la curva de color; a una sombra, solo la profundidad)
  const propios = (m, s) => renderer.localClippingEnabled && m.clippingPlanes && (s !== null || m.clipShadows) ? m.clippingPlanes : null, planos = (m, s) => [...(s === null ? [] : renderer.clippingPlanes), ...(propios(m, s) || [])];
  const sello = (m, s) => { const p = propios(m, s), n = p === null ? 0 : p.length; return s === scene ? n + renderer.clippingPlanes.length | (scene.fog ? 32 : 0) | (scene.environment ? 64 : 0) | (renderer.getRenderTarget() === null ? 256 : 0) : s === null ? n | 128 : n + renderer.clippingPlanes.length | (renderer.getRenderTarget() === null ? 256 : 0); };
  const clase = (o, g, m, k) => (o.isInstancedMesh ? 1 : 0) | (o.instanceColor ? 2 : 0) | (o.isSkinnedMesh ? 4 : 0) | (g.attributes.tangent ? 8 : 0) | (g.attributes.color ? g.attributes.color.itemSize === 4 ? 32 : 16 : 0) | (g.attributes.uv1 ? 64 : 0) | (g.morphAttributes.position ? 128 : 0) | m.side << 8 | k << 10;
  const ficha = m => { const v = m.transparent ? 0 : m.version; let e = VI.get(m); if (!e || e.v !== v) VI.set(m, e = { v, k: new Map(), n: (e ? e.n : 0) + 1 }); return e; };   // las transparentes de dos caras cambian de versión en cada cuadro; a una que cambia a cada rato (e.n) no se la espera, así nunca queda la imagen retenida

  // para pedir un programa la librería mira las luces de la escena: se buscan una vez por cuadro. La sombra se dibuja sin niebla
  function manda(q) { const t = performance.now(), antes = renderer.getRenderTarget(), pl = renderer.clippingPlanes, niebla = scene.fog, o = Object.create(q.o, { material: { value: q.m } }); if (!luces) { luces = []; scene.traverseVisible(l => { if (l.isLight) luces.push(l); }); }
    if (!P.activo) renderer.setRenderTarget(q.k & 256 ? null : papel ||= new THREE.WebGLRenderTarget(1, 1)); renderer.clippingPlanes = planos(q.m, q.s); scene.traverseVisible = f => luces.forEach(f); if (q.s === null) scene.fog = null; const so = luces.filter(l => l.shadow && l.shadow.needsUpdate); for (const l of so) l.shadow.needsUpdate = false;   // en medio de una sombra, la luz cuenta los pasos que le faltan y no sus cajas
    try { renderer.compile({ traverse: f => f(o), traverseVisible() {} }, cam, q.s || scene); } finally { for (const l of so) l.shadow.needsUpdate = true; delete scene.traverseVisible; scene.fog = niebla; renderer.clippingPlanes = pl; if (!P.activo) renderer.setRenderTarget(antes); }
    q.e.v = q.m.transparent ? 0 : q.m.version; q.ps = [...(renderer.properties.get(q.m).programs || new Map()).values()]; q.t = performance.now(); gasto += q.t - t; }
  const pide = (o, g, m, s, k, esp) => { const e = ficha(m), c = clase(o, g, m, k); let q = e.k.get(c); if (!q) { e.k.set(c, q = { o, m, e, s, k, esp: false, ps: null, t: 0, ok: false }); if (!esp) P.fondo.push(q); } else if (q.ok || q.esp || !esp) return q; else P.fondo.splice(P.fondo.indexOf(q), 1); if (esp) { q.esp = true; if (!P.espera.length) { P.total = 0; P.desde = performance.now(); } P.espera.push(q); P.total++; } return q; };
  // ¿falta el programa? Si otro material ya usa uno igual, alcanza con pedirlo: se tiene en el momento
  const falta = (o, g, m, s, k) => { if (ficha(m).n > 6) return false; const q = pide(o, g, m, s, k & 511, true); if (q.ok) return false; if (!q.ps && !(k & 31) && gasto < (abierta ? 6 : 24)) { manda(q); if (q.ps.every(p => p._ya)) { q.ok = true; P.espera.splice(P.espera.indexOf(q), 1); P.total--; return false; } } faltaron++; return true; };
  renderer.renderBufferDirect = (c, s, g, m, o, gr) => { if (P.activo) { const k = sello(m, s) | vez << 9;
      if (s === null) { if (o._sm !== m || o._sv !== m.version || o._sk !== k) { if (falta(o, g, m, s, k)) { P.falto = P.sombra = true; return; } o._sm = m; o._sv = m.version; o._sk = k; } }
      else if (o._pm !== m || o._pv !== m.version || o._pk !== k) { if (falta(o, g, m, s, k)) { if (!abierta || o._pm || s !== scene) P.falto = true; return; } o._pm = m; o._pv = m.version; o._pk = k; } }
    dibuja.call(renderer, c, s, g, m, o, gr); };

  // cada cuadro arranca de cero
  P.empieza = c => { cam = c; luces = null; gasto = 0; P.falto = false; P.activo = true; };
  P.termina = () => { P.activo = false; if (!P.falto) abierta = true; };
  // un paso por cuadro: se mandan a compilar los que quedaron y, a los que terminaron, se les pregunta lo suyo. Trabaja un rato corto y sigue en el cuadro que viene. Devuelve si están todos los que se esperan
  P.paso = c => { const t0 = performance.now(), tope = abierta ? 5 : 24, L = P.espera.length ? P.espera : P.fondo, va = x => performance.now() - t0 < tope * x; cam = c; luces = null; for (const q of L) if (!q.ps) { manda(q); if (!va(1)) break; }
    const queda = L.filter(q => { if (!q.ps || !va(1.5)) return true; const V = q.ps.filter(p => p.program); if (q.t + 20000 > t0 && !V.every(p => p.isReady())) return true; for (const p of V) { p.getUniforms(); p._ya = true; } q.ok = true; return false; }); if (L === P.espera) P.espera = queda; else P.fondo = queda; return !P.espera.length; };
  // con la vista quieta: lo que todavía no entró en cámara se va compilando de fondo, así al girar ya está. pan: la escena va derecho a la pantalla
  P.barre = pan => scene.traverse(o => { const g = o.geometry; if (!g || !o.material || !g.attributes || !(o.layers.mask & 1)) return;   /* lo que dibuja un lote no se dibuja solo */ for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.visible !== false) pide(o, g, m, scene, sello(m, scene) & 255 | (pan ? 256 : 0), false); });
  // se perdió la placa y volvió: todo de nuevo
  P.olvida = () => { vez++; VI = new WeakMap(); P.espera = []; P.fondo = []; abierta = false; };
  // una pasada que se sabe de antemano (las de la imagen final)
  P.antes = (o, m, s, pan) => pide(o, o.geometry, m, s, pan ? 256 : 0, true);
  // algo que se dibuja aparte y una sola vez (el reflejo de un ambiente). Devuelve si salió entero; si no, lo que faltó queda pedido y hay que probar de nuevo
  P.completo = (c, f) => { const a = P.falto, n = faltaron; P.empieza(c); try { f(); } finally { P.activo = false; P.falto = a; } return faltaron === n; };
  return P; }
