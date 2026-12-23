// Motor común · muebles realistas (beta, 22/12/2026). Biblioteca propia: cada mueble se modela por guion en Blender (servidor/taller3d/muebles/), con
// medidas de verdad, y baja recién cuando se usa (un archivo chico por mueble en 3d/, con tres detalles: de cerca, a media distancia y de lejos).
// Cada mueble está partido en zonas con nombre (tapa, pata, tela…) y cada zona lleva un acabado: así se cambia el color o el material de una parte sola.
import { THREE } from './nucleo.js?v=60349feb';
import { DATOS } from './muebles-datos.js?v=60349feb';
const AQUI = new URL('3d/', import.meta.url).href;

// ---------- acabados ----------
// La clase dice cómo es el material (dibujo, aspereza, metal) y el acabado le pone el color. `m`: metros que cubre la textura.
const CLASES = {
  laminado: { rug: 0.5, uso: 1 }, roble: { map: 'roble', m: [1.2, 0.6], rug: 0.56, bump: 0.6 }, nogal: { map: 'nogal', m: [1.2, 0.6], rug: 0.5, bump: 0.6 },
  tela: { map: 'tela', nor: 'tela-n', m: [0.048, 0.048], rug: 0.96, rel: 0.9 }, malla: { map: 'malla', m: [0.02, 0.024], rug: 0.6, cala: 1 }, cuero: { nor: 'cuero-n', m: [0.08, 0.08], rug: 0.44, rel: 0.55 }, alfombra: { map: 'alfombra', nor: 'alfombra-n', m: [0.3, 0.3], rug: 1, rel: 1 },
  pintura: { rug: 0.46, uso: 1 }, aluminio: { rug: 0.36, metal: 1, uso: 1 }, cromo: { rug: 0.09, metal: 1 }, acero: { rug: 0.3, metal: 1, cep: 1 }, plastico: { rug: 0.42, uso: 1 }, goma: { rug: 0.86 },
  piedra: { map: 'piedra', m: [0.6, 0.6], rug: 0.2 }, loza: { rug: 0.08 }, vidrio: { rug: 0.03, vid: 0.14 }, esmerilado: { rug: 0.5, vid: 0.62 }, espejo: { rug: 0.02, metal: 1 }, papel: { rug: 0.9 }, tierra: { rug: 1 }, luz: { rug: 0.6, luz: 1 }, pantallaLuz: { map: 'tela', nor: 'tela-n', m: [0.048, 0.048], rug: 1, rel: 0.6, tenue: 1 }, pantalla: { rug: 0.16, pant: 1 }, estampa: { map: 'estampas', m: [1, 1], rug: 0.6, fiel: 1 }, visor: { rug: 0.2, visor: 1 }, libro: { map: 'lomos', m: [1, 1], rug: 0.62, fiel: 1 }, cuadro: { rug: 0.75, obra: 1 }, hoja: { map: 'hojas', m: [1, 1], rug: 0.52, fiel: 1, dos: 1 } };
const L = (clase, grupo, t) => t.map(([id, n, color]) => ({ id, n, grupo, clase, color }));
export const ACABADOS = [
  ...L('laminado', 'Laminados', [['mel-blanca', 'Blanco', '#eceae5'], ['mel-perla', 'Gris perla', '#c9cac8'], ['mel-gris', 'Gris', '#8b8d8e'], ['mel-grafito', 'Grafito', '#3f4245'], ['mel-negra', 'Negro', '#232427'], ['mel-arena', 'Arena', '#cfc4b2'], ['mel-salvia', 'Verde salvia', '#8f9c8a'], ['mel-noche', 'Azul noche', '#2b3a4d']]),
  ...L('roble', 'Laminados', [['mel-roble', 'Roble claro', '#cab292'], ['roble', 'Roble', '#a9825a'], ['haya', 'Haya', '#d0a27a']]), ...L('nogal', 'Laminados', [['nogal', 'Nogal', '#744f37'], ['wengue', 'Wengué', '#43332a']]),
  ...L('tela', 'Telas', [['tela-gris', 'Gris', '#8d9093'], ['tela-perla', 'Gris claro', '#c0c0bd'], ['tela-grafito', 'Grafito', '#43474c'], ['tela-negra', 'Negro', '#292b2f'], ['tela-lino', 'Lino', '#c9bda6'], ['tela-petroleo', 'Azul petróleo', '#2d5762'], ['tela-azul', 'Azul', '#33507a'], ['tela-verde', 'Verde bosque', '#46604b'], ['tela-salvia', 'Verde salvia', '#8b9a86'], ['tela-mostaza', 'Mostaza', '#b98a2e'], ['tela-teja', 'Teja', '#a4553a'], ['tela-bordo', 'Bordó', '#6d2b35']]),
  ...L('malla', 'Mallas', [['malla-negra', 'Negra', '#2f3235'], ['malla-gris', 'Gris', '#84888c'], ['malla-blanca', 'Blanca', '#d3d5d4'], ['malla-azul', 'Azul', '#2f4c74'], ['malla-verde', 'Verde', '#4d6b55'], ['malla-roja', 'Roja', '#8e2f2c']]),
  ...L('cuero', 'Cueros', [['cuero-negro', 'Negro', '#292a2d'], ['cuero-marron', 'Marrón', '#6d4129'], ['cuero-suela', 'Suela', '#a3683d'], ['cuero-hueso', 'Hueso', '#d8d0c1'], ['cuero-gris', 'Gris', '#6b6d70'], ['cuero-verde', 'Verde inglés', '#2c3f35']]),
  ...L('pintura', 'Metales', [['metal-negro', 'Negro', '#2a2c2f'], ['metal-blanco', 'Blanco', '#e8e8e5'], ['metal-gris', 'Gris', '#7f8488'], ['metal-grafito', 'Grafito', '#43474b']]), ...L('aluminio', 'Metales', [['aluminio', 'Aluminio', '#c3c6c9'], ['laton', 'Latón', '#c39a55']]), ...L('cromo', 'Metales', [['cromo', 'Cromado', '#dfe2e5']]), ...L('acero', 'Metales', [['inox', 'Acero inoxidable', '#b6b9bb']]),
  ...L('plastico', 'Plásticos', [['plastico-negro', 'Negro', '#2c2e32'], ['plastico-gris', 'Gris', '#63676b'], ['plastico-grafito', 'Grafito', '#43474b'], ['plastico-blanco', 'Blanco', '#e9e9e6'], ['plastico-azul', 'Azul', '#2f5d9e'], ['plastico-verde', 'Verde', '#4f8a5b'], ['plastico-amarillo', 'Amarillo', '#d8a92b'], ['plastico-rojo', 'Rojo', '#b8322a']]), ...L('goma', 'Plásticos', [['goma', 'Goma negra', '#202124']]),
  ...L('piedra', 'Piedras', [['cuarzo', 'Cuarzo blanco', '#e9e7e2'], ['granito', 'Granito gris', '#6b6e71'], ['granito-negro', 'Granito negro', '#26282b']]), ...L('loza', 'Piedras', [['loza', 'Loza blanca', '#f1f1ee']]),
  ...L('vidrio', 'Vidrios', [['vidrio', 'Transparente', '#dfeae8'], ['vidrio-gris', 'Gris', '#4a5054'], ['vidrio-azul', 'Azul', '#7fb2dc']]), ...L('esmerilado', 'Vidrios', [['vidrio-esmerilado', 'Esmerilado', '#dde6e5']]), ...L('espejo', 'Vidrios', [['espejo', 'Espejo', '#e3e8ea']]),
  ...L('alfombra', 'Alfombras', [['alfombra-gris', 'Gris', '#85898c'], ['alfombra-grafito', 'Grafito', '#46494d'], ['alfombra-beige', 'Beige', '#b9ab95'], ['alfombra-azul', 'Azul', '#3e5566'], ['alfombra-terracota', 'Terracota', '#96573f']]),
  ...L('papel', '', [['papel', 'Papel', '#f0efea']]), ...L('tierra', '', [['tierra', 'Tierra', '#33291f']]), ...L('luz', '', [['luz', 'Luz cálida', '#fff1dc'], ['luz-led', 'Led verde', '#7dffb0']]), ...L('estampa', '', [['estampa', 'Impreso', '#ffffff']]), ...L('visor', '', [['visor', 'Visor', '#050607']]), ...L('libro', '', [['libro', 'Libros', '#ffffff']]), ...L('hoja', '', [['hoja', 'Hojas', '#ffffff']]), ...L('cuadro', 'Obras', [['obra-formas', 'Formas', 0], ['obra-sierras', 'Sierras', 1], ['obra-hojas', 'Hojas', 2], ['obra-color', 'Campos de color', 3]]),
  // pantallas: el color es el lugar en la lámina (dos columnas, cuatro filas); -1, apagada
  ...L('pantallaLuz', '', [['pantalla-lampara', 'Pantalla de tela', '#efe4cf']]), ...L('pantalla', 'Pantallas', [['pantalla-planilla', 'Planilla', 0], ['pantalla-correo', 'Correo', 1], ['pantalla-tablero', 'Tablero', 2], ['pantalla-plano', 'Plano', 3], ['pantalla-camaras', 'Cámaras', 4], ['pantalla-video', 'Videollamada', 5], ['pantalla-presentacion', 'Presentación', 6], ['pantalla-escritorio', 'Escritorio', 7], ['pantalla-apagada', 'Apagada', -1]])];
const ACAB = new Map(ACABADOS.map(a => [a.id, a]));

// ---------- texturas y materiales (cada uno se arma una sola vez) ----------
const TEX = new Map(), MATS = new Map(), OYEN = new Set(); let faltan = 0;
const avisar = () => { for (const f of [...OYEN]) f(); };
function tex(nom, m, srgb) { if (TEX.has(nom)) return TEX.get(nom); faltan++; const t = new THREE.TextureLoader().load(AQUI + nom.split('#')[0] + '.webp?v=' + (DATOS._tex || 1), () => { faltan--; avisar(); }, undefined, () => { faltan--; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / m[0], 1 / m[1]); TEX.set(nom, t); return t; }
// sombra de contacto horneada en cada vértice: tapa la luz pareja (y su reflejo) en rincones, abajo de las tapas y contra el piso; del sol, apenas
const SOMBRA_V = ['#include <common>', '#include <common>\nattribute float ao; varying float vAo;', '#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao;'];
const SOMBRA_F = `#include <aomap_fragment>
{ float o = vAo * vAo * 0.35 + vAo * 0.65; reflectedLight.indirectDiffuse *= o; reflectedLight.directDiffuse *= 0.55 + 0.45 * min(1.0, vAo * 1.6);
  float nv = saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectSpecular *= computeSpecularOcclusion(nv, o, material.roughness); }`;
// el vidrio deja ver a través pero su reflejo no se apaga con la transparencia
const VIDRIO_F = `{ vec3 re = reflectedLight.directSpecular + reflectedLight.indirectSpecular; float a0 = diffuseColor.a, a1 = clamp(a0 + max(re.r, max(re.g, re.b)), 0.02, 1.0); outgoingLight = ((outgoingLight - re) * a0 + re) / a1; diffuseColor.a = a1; }
#include <opaque_fragment>`;
// la malla calada, mirada de costado, se cierra: los hilos se tapan unos a otros
const CALA_F = `diffuseColor.a = 1.0 - pow(1.0 - min(diffuseColor.a, 0.995), 1.0 / max(abs(dot(normal, normalize(vViewPosition))), 0.2));
#include <opaque_fragment>`;
// las pantallas: de día no encandilan; de noche se notan más
const BRILLO = [0.58, 0.8], LUZ = [0.25, 1.1], PANT = [], TENUE = []; let noche = 0;
export const ponerNoche = n => { n = n ? 1 : 0; if (n === noche) return; noche = n; for (const m of PANT) if (m.emissiveMap) m.emissiveIntensity = BRILLO[n]; for (const m of TENUE) m.emissiveIntensity = LUZ[n]; };
export function acabado(v) { if (ACAB.has(v)) return ACAB.get(v); const [clase, color] = String(v).split(':'); return CLASES[clase] && color ? { id: v, n: 'Color propio', clase, color } : ACAB.get('mel-blanca'); }   // «tela:#aa3322»: un color propio sobre una clase
export function material(v) { if (MATS.has(v)) return MATS.get(v); const a = acabado(v), C = CLASES[a.clase], o = { color: new THREE.Color(C.pant ? '#050607' : C.obra ? '#ffffff' : a.color), roughness: C.rug, metalness: C.metal || 0 };
  if (C.map) { o.map = tex(C.map, C.m, true); if (!C.fiel) o.color.multiplyScalar(C.cala ? 1.25 : 1.52); }   // las texturas tienen promedio parejo (0,82): se compensa para que el color sea el elegido
  if (C.bump) { o.bumpMap = o.map; o.bumpScale = C.bump; } if (C.nor) { o.normalMap = tex(C.nor, C.m); o.normalScale = new THREE.Vector2(C.rel, C.rel); }
  if (C.uso) { o.roughnessMap = tex('uso', [1.2, 1.2]); o.roughness = C.rug * 2; } if (C.cep) { o.roughnessMap = tex('cepillado', [0.3, 0.3]); o.roughness = C.rug * 2; }
  if (C.cala) Object.assign(o, { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); if (C.vid) Object.assign(o, { transparent: true, opacity: C.vid, depthWrite: false });
  if (C.luz) Object.assign(o, { emissive: new THREE.Color(a.color), emissiveIntensity: 1.6 });
  if (C.tenue) Object.assign(o, { emissive: new THREE.Color('#ffdcae'), emissiveMap: o.map, emissiveIntensity: LUZ[noche] });
  if (C.visor) Object.assign(o, { emissive: new THREE.Color('#fff'), emissiveIntensity: 0.75, emissiveMap: tex('estampas', [1, 1], true) });
  if (C.dos) o.side = THREE.DoubleSide; if (C.obra) { const t = o.map = tex('cuadros#' + a.color, [2, 2], true); t.offset.set(a.color % 2 / 2, 0.5 - (a.color >> 1) / 2); }
  if (C.pant && a.color >= 0) { const t = tex('pantallas#' + a.color, [2, 4], true); t.repeat.set(0.5, 0.25); t.offset.set(a.color % 2 / 2, 0.75 - (a.color >> 1) / 4); Object.assign(o, { emissive: new THREE.Color('#fff'), emissiveIntensity: BRILLO[noche], emissiveMap: t }); }
  const mt = new THREE.MeshStandardMaterial(o); mt.name = v;
  mt.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace(SOMBRA_V[0], SOMBRA_V[1]).replace(SOMBRA_V[2], SOMBRA_V[3]); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;').replace('#include <aomap_fragment>', SOMBRA_F); if (C.vid || C.cala) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', C.vid ? VIDRIO_F : CALA_F); };
  if (C.pant) PANT.push(mt); if (C.tenue) TENUE.push(mt);
  mt.customProgramCacheKey = () => 'mueble3d' + (C.vid ? 'v' : C.cala ? 'c' : ''); MATS.set(v, mt); return mt; }

// ---------- bajar y armar la geometría ----------
const BAJA = new Map(), GEOS = new Map();
function bajar(id) { if (!BAJA.has(id)) BAJA.set(id, fetch(AQUI + id + '.bin?v=' + DATOS[id].h).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()).then(leer).catch(e => { BAJA.delete(id); throw e; })); return BAJA.get(id); }
function leer(buf) { const b = new Uint8Array(buf), n0 = new DataView(buf).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n0))); let o = 4 + n0;
  const p16 = n => { const a = new Int32Array(n); let v = 0; for (let i = 0; i < n; i++) { const d = b[o + i] | b[o + n + i] << 8; a[i] = v = (v + ((d >>> 1) ^ -(d & 1))) << 16 >> 16; } o += 2 * n; return a; }, p8 = n => { const a = new Uint8Array(n); let v = 0; for (let i = 0; i < n; i++) a[i] = v = (v + b[o + i]) & 255; o += n; return a; };
  return cab.l.map(({ v: n, z }) => { const X = [p16(n), p16(n), p16(n)], O = [p8(n), p8(n)], U = [p16(n), p16(n)], S = p8(n), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ao = new Float32Array(n);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = X[k][i] / 1e4; uv[i * 2] = U[0][i] / 1e4; uv[i * 2 + 1] = U[1][i] / 1e4; ao[i] = S[i] / 255;
      let a = (O[0][i] << 24 >> 24) / 127, c = (O[1][i] << 24 >> 24) / 127, d = 1 - Math.abs(a) - Math.abs(c); const t = Math.max(-d, 0); a -= a >= 0 ? t : -t; c -= c >= 0 ? t : -t; const h = Math.hypot(a, c, d); nor[i * 3] = a / h; nor[i * 3 + 1] = c / h; nor[i * 3 + 2] = d / h; }
    let tot = 0; for (const q of z) tot += q[1] * 3; const idx = n > 65535 ? new Uint32Array(tot) : new Uint16Array(tot), zonas = []; let k = 0; for (const [zn, t] of z) { idx.set(p16(t * 3), k); zonas.push([zn, k, t * 3]); k += t * 3; }
    return { pos, nor, uv, ao, idx, zonas }; }); }
// cambiar la medida sin deformar: cada mueble dice qué franja se estira (e: { x: [a, b]… }); las patas, los cantos y los marcos solo se corren
const estira = (v, e, d, vert) => { const s0 = vert ? 0 : -d / 2, s1 = vert ? d : d / 2; return v <= e[0] ? v + s0 : v >= e[1] ? v + s1 : e[0] + s0 + (v - e[0]) / (e[1] - e[0]) * (e[1] - e[0] + s1 - s0); };
function geoDe(id, lod, M, k, esp) { const key = id + '|' + k + '|' + M.join() + (esp ? '|e' : ''); if (GEOS.has(key)) return GEOS.get(key); const D = DATOS[id], g = new THREE.BufferGeometry(), n = lod.pos.length / 3; let { pos, nor, idx } = lod;
  if (M.some((v, i) => Math.abs(v - D.b[i]) > 5e-4)) { pos = pos.slice(); for (let ax = 0; ax < 3; ax++) { const d = M[ax] - D.b[ax]; if (Math.abs(d) < 5e-4) continue; const e = D.e && D.e['xyz'[ax]], sirve = e && e[1] - e[0] + d > 0.02, f = M[ax] / D.b[ax]; for (let i = ax; i < n * 3; i += 3) pos[i] = sirve ? estira(pos[i], e, d, ax === 1) : pos[i] * f; } }
  if (esp) { pos = pos.slice(); nor = nor.slice(); idx = idx.slice(); for (let i = 0; i < n * 3; i += 3) { pos[i] = -pos[i]; nor[i] = -nor[i]; } for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } }   // dado vuelta: el ala del otro lado
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(lod.uv, 2)); g.setAttribute('ao', new THREE.BufferAttribute(lod.ao, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  lod.zonas.forEach(([, a, c], i) => g.addGroup(a, c, i)); g.userData.zonas = lod.zonas.map(q => q[0]); g.parameters = { width: 1 };   // compartida: maqueta.js no la borra al rehacer una pieza
  g.computeBoundingBox(); g.computeBoundingSphere(); GEOS.set(key, g); return g; }

// qué acabado lleva cada zona: lo elegido en la ficha, o el de fábrica del mueble («=tapa» copia a otra zona). Las pantallas sin elegir muestran algo distinto cada una
const OBRAS = ['obra-formas', 'obra-sierras', 'obra-hojas', 'obra-color'], VARIAS = ['pantalla-planilla', 'pantalla-correo', 'pantalla-tablero', 'pantalla-plano', 'pantalla-escritorio'], suma = s => { let h = 7; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export function acabadoDe(p, zona) { const D = DATOS[p.modelo], v = (p.mat && p.mat[zona]) || D.z[zona] || 'plastico-negro'; return v[0] === '=' ? acabadoDe(p, v.slice(1)) : v === 'pantalla' ? VARIAS[suma(p.id || p.modelo) % VARIAS.length] : v === 'cuadro' ? OBRAS[suma(p.id || p.modelo) % OBRAS.length] : v; }
// ---------- juegos: varias cosas que se ponen, se mueven y se copian como una sola (vienen en los datos: `partes`, [modelo, x, y, z, giro, acabados]) ----------
export const partesDe = p => { const D = DATOS[p.modelo]; return D && D.partes ? D.partes.map(([modelo, x, y, z, r = 0, mat], i) => ({ modelo, x, y, z, r, id: (p.id || '') + i, mat: { ...mat, ...p.mat } })) : null; };

// ---------- los nombres de antes ----------
// Las maquetas guardadas traen los muebles del kit viejo (desk, chairDesk…). Cada nombre se dibuja con su equivalente, en el mismo lugar, giro y apoyo:
// [modelo, medida que ocupa (la de antes; null deja la del nuevo), acabados, dado vuelta, fondo de antes: el nuevo es menos profundo y se corre para seguir pegado a la pared]
const VIEJOS = { desk: ['escritorio', [1.469, 0.769, 0.785]], deskCorner: ['escritorio-l', [1.949, 0.769, 1.949], null, 1], chairDesk: ['silla-operativa', null], computerScreen: ['monitor-27', [0.74, 0.58, null]], computerKeyboard: ['teclado', null], computerMouse: ['mouse', null], laptop: ['notebook', null],
  table: ['mesa-comedor', [1.683, 0.653, 0.895]], tableGlass: ['mesa-comedor', [1.683, 0.653, 0.895]], tableCross: ['mesa-reunion', [1.704, 0.695, 0.895], { tapa: 'mel-roble' }], tableRound: ['mesa-redonda', [1.386, 0.733, 1.6], { tapa: 'mel-roble', pata: 'metal-negro' }], tableCoffee: ['mesa-ratona', [1.322, 0.46, 0.8]], tableCoffeeGlass: ['mesa-ratona', [1.322, 0.46, 0.8]],
  chair: ['silla-comedor', [null, null, 0.45]], chairCushion: ['silla-comedor', [null, null, 0.45]], chairModernCushion: ['silla-fija', [0.45, null, 0.45]], chairRounded: ['silla-apilable', [0.45, null, 0.45]], stoolBar: ['banqueta', null], bench: ['banco', [0.8, null, 0.4]], benchCushion: ['banco', [0.8, null, 0.4]],
  loungeSofa: ['sofa-3', [1.96, null, 0.82]], loungeSofaLong: ['sofa-l', [1.96, null, 1.64]], loungeSofaCorner: ['sofa-l', [1.96, null, 1.96]], loungeChair: ['sofa-1', [0.98, null, 0.82]], loungeDesignChair: ['sofa-2', [1.459, null, 0.82]], loungeDesignSofa: ['sofa-3', [2.24, null, 0.82]], loungeSofaOttoman: ['banco', [0.88, null, 0.9]],
  bookcaseOpen: ['estanteria', [0.8, null, 0.5]], bookcaseOpenLow: ['estanteria-baja', [0.8, 0.8, 0.46]], bookcaseClosedWide: ['biblioteca', [1.6, 1.58, 0.5]], bookcaseClosedDoors: ['armario-alto', [0.8, 1.7, 0.5]], bookcaseClosed: ['armario-alto', [0.8, 1.7, 0.5]], sideTableDrawers: ['credenza', [1.069, 0.769, 0.445]], coatRackStanding: ['perchero', null], cardboardBoxClosed: ['caja-carton', [0.425, 0.4, 0.425]], cabinetTelevision: ['mueble-tv', [1.6, 0.62, 0.5]],
  kitchenCabinet: ['bajo-mesada', [0.86, 0.9, 0.9]], kitchenCabinetDrawer: ['bajo-cajones', [0.86, 0.9, 0.9]], kitchenSink: ['bajo-pileta', [0.86, 0.9, 0.9]], kitchenStoveElectric: ['cocina', [0.86, 0.9, 0.9]], kitchenCabinetUpper: ['alacena', [0.86, 0.78, 0.44]], kitchenCabinetUpperDouble: ['alacena', [0.86, 0.78, 0.44]], kitchenFridge: ['heladera', [0.86, 1.84, 0.584]], kitchenFridgeLarge: ['heladera', [1.04, 1.84, 0.811]], kitchenMicrowave: ['microondas', null], kitchenCoffeeMachine: ['cafetera', null], kitchenBar: ['barra-modulo', [0.86, 0.84, 0.42]], washer: ['lavarropas', [0.73, 0.94, 0.73]],
  trashcan: ['papelera-pedal', [0.415, 0.856, 0.468]], televisionModern: ['tv-apoyo', [1.37, 0.91, 0.257]], speaker: ['parlante-torre', [0.29, 1.27, 0.3]], books: ['libros', [0.3, 0.13, 0.19]], cardboardBoxOpen: ['caja-abierta', [0.72, 0.42, 0.45]], rugRectangle: ['alfombra', [3.14, null, 1.84]], rugRound: ['alfombra-redonda', [1.84, null, 1.84]], rugDoormat: ['felpudo', [0.859, null, 0.474]],
  lampSquareFloor: ['lampara-columna', [0.26, 1.72, 0.26]], lampSquareTable: ['lampara-mesa', [0.25, 0.48, 0.25]], lampSquareCeiling: ['lampara-colgante', [0.28, 0.46, 0.28]], ceilingFan: ['ventilador-techo', [1.05, 0.267, 1.05]], lampWall: ['aplique-pared', [0.13, 0.186, 0.1], null, 0, 0.301], hoodModern: ['campana', [0.86, 0.799, 0.57]], toaster: ['tostadora', null], kitchenBlender: ['licuadora', null],
  toiletSquare: ['inodoro', null, null, 0, 0.774], bathroomSinkSquare: ['lavamanos', [0.86, null, null], null, 0, 0.6], bathroomMirror: ['espejo-bano', [0.6, 0.869, null], null, 0, 0.289], bathroomCabinet: ['espejo-bano', [0.46, 0.78, null], null, 0, 0.26], shower: ['ducha', [1.124, null, 1.164]],
  pottedPlant: ['planta-dracena', null], plantSmall1: ['suculenta', [0.17, 0.135, 0.17]], plantSmall2: ['planta-potus', null], plantSmall3: ['suculenta', [0.17, 0.135, 0.17], { maceta: 'loza:#b9674a' }] };
const FAM = { madera: ['tapa', 'cuerpo', 'frente', 'estante', 'madera'], tapizado: ['tela', 'cuero', 'panel'], estructura: ['pata', 'metal', 'base'] };   // lo que se elegía antes en la ficha, a las zonas de ahora
const DE_ANTES = { casa: { tapa: 'roble', cuerpo: 'roble', madera: 'roble' }, deposito: { tapa: 'mel-gris', cuerpo: 'mel-gris', frente: 'mel-gris', pata: 'metal-gris' } };
// la pieza tal como hay que dibujarla, o null si su modelo no está en la biblioteca nueva
export function resolver(p) { if (DATOS[p.modelo]) return p; const V = VIEJOS[p.modelo]; if (!V || !DATOS[V[0]]) return null; const [modelo, b, mat, esp, atras] = V, D = DATOS[modelo], m = { ...mat, ...DE_ANTES[p.paleta] }; for (const k in FAM) if (p[k]) for (const z of FAM[k]) m[z] = p[k];
  return { ...p, modelo, mat: { ...m, ...p.mat }, ancho: +p.ancho || (b && b[0]) || D.b[0], alto: +p.alto || (b && b[1] && b[1] + (D.u && D.u.tapa ? D.b[1] - D.u.tapa : 0)) || D.b[1], fondo: +p.fondo || (b && b[2]) || D.b[2], ...(esp && { esp: !p.esp }), ...(atras && !p.fondo && { dz: ((b && b[2]) || D.b[2]) / 2 - atras / 2 }) }; }
export const medidaDe = p => { const b = DATOS[p.modelo].b; return [+p.ancho || b[0], +p.alto || b[1], +p.fondo || b[2]]; };
export const cajaDe = k => { const q = resolver({ modelo: k }); if (!q) return null; const M = medidaDe(q); return q.dz ? [M[0], M[1], M[2] - 2 * q.dz] : M; };   // medida de fábrica por nombre, viejo o nuevo
// para que la gente se siente y teclee: dónde está cada asiento, el respaldo, la tapa… en el marco de la pieza y ya con su medida
export function usoDe(p) { const q = resolver(p), D = q && DATOS[q.modelo], u = D && D.u; if (!u) return null; const M = medidaDe(q), f = M.map((v, i) => v / D.b[i]), pt = a => [a[0] * f[0] * (q.esp ? -1 : 1), a[1] * f[1], a[2] * f[2] + (q.dz || 0), ...(a.length > 3 ? [q.esp ? -a[3] : a[3]] : [])], o = {};
  for (const k in u) o[k] = k === 'asientos' ? u[k].map(pt) : Array.isArray(u[k]) ? pt(u[k]) : u[k] * (k === 'respaldo' ? f[2] : f[1]); return o; }

// ---------- dibujar ----------
const materiales = (q, zonas) => zonas.map(z => material(acabadoDe(q, z)));
const texturasListas = () => faltan ? new Promise(r => { const f = () => { if (!faltan) { OYEN.delete(f); r(); } }; OYEN.add(f); setTimeout(() => { OYEN.delete(f); r(); }, 9000); }) : Promise.resolve();
// suelto: una malla con sus zonas (la foto del inventario, el visor, la foto realista)
export async function dibujar(p, k = 0) { const q = resolver(p), J = partesDe(q); if (J) { const g = new THREE.Group(); for (const [i, m] of (await Promise.all(J.map(j => dibujar(j, k)))).entries()) { m.position.set(J[i].x, J[i].y, J[i].z); m.rotation.y = J[i].r; g.add(m); } return g; } const L = await bajar(q.modelo), g = geoDe(q.modelo, L[k], medidaDe(q), k, q.esp), m = new THREE.Mesh(g, materiales(q, g.userData.zonas)); m.castShadow = m.receiveShadow = true; await texturasListas(); return m; }
const NADA = new THREE.MeshBasicMaterial({ visible: false }), CAJA = new THREE.BoxGeometry(1, 1, 1), BRUMA = new THREE.MeshBasicMaterial({ color: '#c9ced2', transparent: true, opacity: 0.3, depthWrite: false });
// la pieza en la maqueta: adentro del grupo va una malla que no se dibuja (sirve para tocarla, medirla y chocar) y lo que se ve lo dibuja la tanda de todos los iguales
export function armar(p, ctx) { const q = resolver(p), g = new THREE.Group(), M = medidaDe(q), y = +p.y || 0, cj = new THREE.Mesh(CAJA, BRUMA); g.userData.sinAplanar = true; cj.scale.set(...M); cj.position.set(0, M[1] / 2 + y, q.dz || 0); g.add(cj); const u = usoDe(q); if (u) g.userData.uso = u;
  const pon = m => { g.remove(cj); m.position.set(0, y, q.dz || 0); m.userData.dueño = cj.userData.dueño; m.traverse(k => { k.userData.dueño = cj.userData.dueño; }); g.add(m); ctx && ctx.dirty && ctx.dirty(); };
  if (!(ctx && ctx.tandas)) { dibujar(q).then(pon).catch(() => {}); return g; }
  const J = partesDe(q), una = async (q, M) => { const L = await bajar(q.modelo), px = new THREE.Mesh(geoDe(q.modelo, L[1], M, 1, q.esp), NADA); px.userData.mueble = 1; return { g, px, q, L, M, clave: q.modelo + '|' + M.join() + '|' + (q.esp ? 1 : 0) + '|' + L[0].zonas.map(z => acabadoDe(q, z[0])).join() }; };
  if (J) Promise.all(J.map(j => una(j, DATOS[j.modelo].b))).then(E => { const j = new THREE.Group(); E.forEach((e, i) => { e.px.position.set(J[i].x, J[i].y, J[i].z); e.px.rotation.y = J[i].r; e.px.userData.dueño = cj.userData.dueño; j.add(e.px); }); pon(j); E.forEach(ctx.tandas.sumar); }).catch(() => {});
  else una(q, M).then(e => { pon(e.px); ctx.tandas.sumar(e); }).catch(() => {}); return g; }

// ---------- tandas: todos los iguales en un solo dibujo, con más o menos detalle según lo que ocupan en la pantalla ----------
export function crearTandas(scene, dirty) { const E = new Set(), T = new Map(), raiz = new THREE.Group(), v = new THREE.Vector3(), ojo = new THREE.Vector3(); raiz.name = 'muebles'; raiz.matrixAutoUpdate = false; scene.add(raiz); OYEN.add(dirty);
  function tanda(k, e, d) { let t = T.get(k); if (t && t.im && t.cap >= t.n) return t; const cap = Math.max(4, Math.ceil(t.n * 1.5)), g = geoDe(e.q.modelo, e.L[d], e.M, d, e.q.esp), im = new THREE.InstancedMesh(g, materiales(e.q, g.userData.zonas), cap); if (t.im) { raiz.remove(t.im); t.im.dispose(); }
    im.castShadow = im.receiveShadow = true; im.raycast = () => {}; im.matrixAutoUpdate = false; im.userData = { noChoca: true, noPica: true, tanda: true }; raiz.add(im); t.im = im; t.cap = cap; return t; }
  const seVe = o => { for (; o; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; } return false; };
  // antes de dibujar: qué se ve, con qué detalle, y solo si algo cambió se reescriben los lugares de esa tanda
  function acomodar(cam) { if (!E.size && !T.size) return; ojo.setFromMatrixPosition(cam.matrixWorld); const alto = (cam.isPerspectiveCamera ? 1 / Math.tan(cam.fov * Math.PI / 360) : 1) * 0.5, listas = new Map();
    for (const e of E) { if (!e.g.parent) { E.delete(e); continue; } if (!seVe(e.g)) continue; const b = e.px.geometry.boundingSphere, d = Math.max(0.05, v.copy(b.center).applyMatrix4(e.px.matrixWorld).distanceTo(ojo) - b.radius), pp = b.radius * 2 * alto / d;   // qué parte del alto de la pantalla ocupa
      const k = pp > 0.2 * (e.d === 0 ? 0.88 : 1.12) ? 0 : pp > 0.045 * (e.d === 2 ? 1.12 : 0.88) ? 1 : 2; e.d = k; const c = e.clave + '|' + k; (listas.get(c) || listas.set(c, []).get(c)).push(e); }
    for (const [c, t] of T) if (!listas.has(c) && t.im) { t.im.visible = false; t.firma = ''; }
    for (const [c, l] of listas) { let t = T.get(c); if (!t) T.set(c, t = { im: null, n: 0, cap: 0, firma: '' }); t.n = l.length; let f = l.length; for (const e of l) { const m = e.px.matrixWorld.elements; f = (f * 31 + m[12] * 7.13 + m[13] * 3.7 + m[14] * 11.9 + m[0] * 5.1 + m[2] * 2.3 + e.g.id) % 1e9; }
      tanda(c, l[0], +c.slice(-1)); t.im.visible = true; if (f === t.firma) continue; t.firma = f; l.forEach((e, i) => t.im.setMatrixAt(i, e.px.matrixWorld)); t.im.count = l.length; t.im.instanceMatrix.needsUpdate = true; t.im.computeBoundingSphere(); } }
  const antes = scene.onBeforeRender; scene.onBeforeRender = (r, s, c, rt) => { antes.call(scene, r, s, c, rt); if (c.isPerspectiveCamera || c.isOrthographicCamera) acomodar(c); };
  return { sumar(e) { E.add(e); dirty(); }, raiz, acomodar, cuenta: () => ({ piezas: E.size, tandas: [...T.values()].filter(t => t.im && t.im.visible).length }) }; }

// ---------- para la ficha y el inventario ----------
const ZN = { tapa: 'Tapa', canto: 'Canto', estante: 'Estante', cuerpo: 'Cuerpo', frente: 'Frentes', madera: 'Madera', pata: 'Patas', base: 'Base', metal: 'Metal', marco: 'Marco', manija: 'Manijas', tela: 'Tapizado', tela2: 'Almohadones', cuero: 'Tapizado', malla: 'Malla', panel: 'Panel', apoya: 'Apoyabrazos', plastico: 'Plástico', zocalo: 'Zócalo', mesada: 'Mesada', maceta: 'Maceta', alfombra: 'Alfombra', loza: 'Loza', vidrio: 'Vidrio', pantalla: 'Lo que muestra', cuadro: 'Obra', electro: 'Terminación' };
const GRUPOS = { tela: ['Telas', 'Cueros'], tela2: ['Telas', 'Cueros'], cuero: ['Cueros', 'Telas'], panel: ['Telas', 'Laminados'], malla: ['Mallas'], mesada: ['Piedras', 'Laminados', 'Metales'], alfombra: ['Alfombras'], loza: ['Piedras', 'Metales'], vidrio: ['Vidrios'], pantalla: ['Pantallas'], cuadro: ['Obras'], pata: ['Metales', 'Laminados'], base: ['Metales', 'Plásticos'], metal: ['Metales', 'Plásticos'], manija: ['Metales'], marco: ['Plásticos', 'Metales'], apoya: ['Plásticos', 'Cueros'], plastico: ['Plásticos', 'Metales'], zocalo: ['Metales', 'Laminados'], maceta: ['Plásticos', 'Laminados', 'Metales', 'Piedras'], electro: ['Metales', 'Plásticos'] };
export const zonasDe = modelo => { const q = resolver({ modelo }); return q ? Object.keys(DATOS[q.modelo].z).filter(k => ZN[k] && (DATOS[q.modelo].zi || []).indexOf(k) < 0).map(k => ({ k, n: ZN[k], grupos: GRUPOS[k] || ['Laminados', 'Metales', 'Plásticos'] })) : []; };
export const acabadoActual = (p, zona) => { const q = resolver(p); return q ? acabadoDe(q, zona) : ''; };
export const MODELOS = Object.keys(DATOS).filter(k => k[0] !== '_').map(k => ({ id: k, n: DATOS[k].n, g: DATOS[k].g, p: DATOS[k].p || '', b: DATOS[k].b }));
export const nuevoDe = k => { const q = resolver({ modelo: k }); return q && q.modelo; };
export const listo = () => faltan === 0;
// reglas para ubicar: qué va arriba de una mesa, qué entra abajo, qué es una mesa y qué va contra la pared (los nombres viejos, por su equivalente)
const regla = (k, r) => { const q = resolver({ modelo: k }); return !!q && !!DATOS[q.modelo][r]; };
export const sobreMesa = k => { const q = resolver({ modelo: k }); return !!q && DATOS[q.modelo].ap === 'mesa'; }, bajoMesa = k => regla(k, 'bajo'), esMesa = k => regla(k, 'mesa'), contraPared = k => regla(k, 'contra');
