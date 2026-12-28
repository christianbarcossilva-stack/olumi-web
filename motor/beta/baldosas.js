// Motor común (beta) · la ciudad de base, por baldosas (28/12).
// Una ciudad entera no entra en una maqueta: son cientos de miles de edificios. Va cortada en baldosas (servidor/ciudad/armar.py) y acá se baja y se dibuja
// solo lo de alrededor de donde se está: de cerca con todo, más lejos cada manzana como un bloque, y más allá nada. Lo que queda lejos se suelta.
//   · No sabe dibujar: quien la usa (la pieza «ciudad») le pasa cómo se arma una baldosa.
//   · Nadie tiene que avisar nada: antes de cada cuadro mira dónde está la cámara. Arma una baldosa por cuadro, la más cercana primero, para no trabar.
//   · La ciudad no lleva nada de ningún cliente. El lugar del cliente es un «hueco» de la pieza: lo que cae ahí no se dibuja, porque lo dibuja la maqueta.
import * as THREE from 'three';
import { enEscena } from './escena.js?v=1';

const AQUI = new URL('ciudades/', import.meta.url).href;
const CERCA = 800, LEJOS = 3200, AFLOJA = 1.15;   // metros hasta donde va con todo · hasta donde van los bloques · cuánto más aguanta lo que ya está puesto (para que no parpadee en el borde)
const BAJAN = 4, GUARDA = 90;                     // baldosas bajando a la vez · cuántas quedan en memoria por si se vuelve
const INDICES = new Map(), DATOS = new Map();     // por ciudad · por ciudad/baldosa
const clave = (ix, iz) => String(ix + 1000).padStart(4, '0') + '-' + String(iz + 1000).padStart(4, '0');

// Solo ciudades del motor (carpeta «ciudades»), con nombre simple: de ahí no se sale.
function indice(base) { if (!/^[a-z0-9-]{1,24}$/.test(base || '')) return Promise.resolve(null);
  if (!INDICES.has(base)) INDICES.set(base, fetch(AQUI + base + '/indice.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(i => i && i.b && i.lado > 0 ? i : null).catch(() => null));
  return INDICES.get(base); }
function datos(base, c, v) { const k = base + '/' + c; let e = DATOS.get(k); if (e) { DATOS.delete(k); DATOS.set(k, e); return e; }   // la recién usada va al final: se olvidan las más viejas
  e = { d: undefined, p: null, av: false }; DATOS.set(k, e);
  e.p = fetch(AQUI + k + '.json?v=' + v).then(r => r.ok ? r.json() : null).catch(() => null).then(d => { e.d = d; e.p = null; if (!d) setTimeout(() => { if (DATOS.get(k) === e) DATOS.delete(k); }, 15000); return d; });   // si no llegó, más tarde se prueba de nuevo
  if (DATOS.size > GUARDA) for (const [q, x] of DATOS) { if (DATOS.size <= GUARDA) break; if (!x.p) DATOS.delete(q); } return e; }

// Lo que cae en un hueco no se dibuja. H: polígonos [[x, z], …] en metros de la ciudad; ox, oz: la esquina de la baldosa.
//   · un edificio, un árbol, un muro o un verde: se va si su centro cae adentro;
//   · una manzana (vereda y calle): si el hueco está entero adentro, queda con ese agujero; si el hueco le tapa el centro o más de la mitad, se va; si apenas se rozan, queda entera.
//     De lejos, el bloque de una manzana con un hueco adentro se va: ahí se ve el lugar de la maqueta.
const adentro = (x, z, P) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) d = !d; } return d; };
function sinHuecos(d, H, ox, oz) { if (!Array.isArray(H) || !H.length) return d;
  const cae = (a, i0) => { let x = 0, z = 0, n = 0; for (let i = i0; i + 1 < a.length; i += 2) { x += a[i]; z += a[i + 1]; n++; } if (!n) return false; x = ox + x / n / 10; z = oz + z / n / 10; return H.some(P => adentro(x, z, P)); };
  const poli = (a, i0) => { const P = []; for (let i = i0; i + 1 < a.length; i += 2) P.push([ox + a[i] / 10, oz + a[i + 1] / 10]); return P; };
  // 0: no se tocan o apenas se rozan · 1: el hueco está entero adentro del polígono · 2: el hueco le tapa el centro o más de la mitad de las esquinas
  const toca = (P, h) => { let cx = 0, cz = 0; for (const v of P) { cx += v[0]; cz += v[1]; } const pd = P.filter(v => adentro(v[0], v[1], h)).length; if (adentro(cx / P.length, cz / P.length, h) || pd * 2 > P.length) return 2; return !pd && h.every(v => adentro(v[0], v[1], P)) ? 1 : 0; };
  const o = { ...d }; for (const [k, i0] of [['verde', 0], ['plaza', 0], ['edif', 3], ['muros', 1], ['calles', 1], ['vias', 0], ['ejes', 0]]) if (d[k]) o[k] = d[k].filter(a => !cae(a, i0));
  for (const k of ['manz', 'camp']) if (d[k]) { o[k] = []; o[k + 'H'] = []; for (const a of d[k]) { const P = poli(a, 0), t = H.map(h => toca(P, h)); if (t.includes(2)) continue; o[k].push(a); o[k + 'H'].push(t.includes(1) ? H.filter((h, i) => t[i] === 1).map(h => h.map(v => [v[0] - ox, v[1] - oz])) : null); } }
  if (d.lej) o.lej = d.lej.filter(a => { const P = poli(a, 3); return !H.some(h => toca(P, h)); });
  if (d.arb) { o.arb = []; for (let i = 0; i + 1 < d.arb.length; i += 2) if (!H.some(P => adentro(ox + d.arb[i] / 10, oz + d.arb[i + 1] / 10, P))) o.arb.push(d.arb[i], d.arb[i + 1]); } return o; }

export function crearBaldosas(motor) {
  const P = new Set(), _v = new THREE.Vector3(); let hechas = 0, tarda = 0;
  const soltar = o => { o.removeFromParent(); o.traverse(k => { if (k.isInstancedMesh) k.dispose(); else if (k.geometry) k.geometry.dispose(); }); };
  // de dónde salen los datos de la ciudad, chiquito y abajo a la izquierda mientras se la ve (lo pide la licencia de OpenStreetMap)
  let cr = null; const credito = () => { let t = ''; for (const e of P) if (e.i && e.i.credito && e.B.size) { t = String(e.i.credito).slice(0, 90); break; } if (!cr) { if (!t) return; cr = document.createElement('div'); cr.id = 'mcredito'; document.body.appendChild(cr); } if (cr.textContent !== t) cr.textContent = t; cr.hidden = !t; };
  const olvidar = e => { for (const b of e.B.values()) soltar(b.o); e.B.clear(); P.delete(e); };
  function acomodar(cam) { let cambio = false, arme = false;
    for (const e of P) { const ve = enEscena(e.g, motor.scene); if (ve) e.vista = true; else { if (e.vista || performance.now() - e.t0 > 5000) { olvidar(e); cambio = true; } continue; }   // se sacó la pieza (o se rearmó la maqueta): se va todo lo suyo
      if (ve < 2 || !e.i) continue; const L = e.i.lado; _v.setFromMatrixPosition(cam.matrixWorld); e.g.worldToLocal(_v); const x = _v.x, y = Math.abs(_v.y), z = _v.z;
      // lo que se mira (el punto alrededor del que gira la vista) también va con todo, mientras no se lo mire de muy lejos: cuanto más lejos, menos alrededor
      const C = motor.C, mira = cam === motor.cam && C && isFinite(C.tx + C.tz + C.d); let tx = x, tz = z, td = 0; if (mira) { _v.set(C.tx, C.ty || 0, C.tz); e.g.worldToLocal(_v); tx = _v.x; tz = _v.z; td = C.d * 0.5; }
      if (!e.falta && Math.abs(x - e.x) + Math.abs(y - e.y) + Math.abs(z - e.z) + Math.abs(tx - e.tx) + Math.abs(tz - e.tz) < 6) continue;   // quieta y sin nada pendiente: no hay nada que mirar
      e.x = x; e.y = y; e.z = z; e.tx = tx; e.tz = tz; e.falta = 0; const quiere = new Set(), F = [];
      for (let ix = Math.floor((x - LEJOS * AFLOJA) / L); ix <= Math.floor((x + LEJOS * AFLOJA) / L); ix++) for (let iz = Math.floor((z - LEJOS * AFLOJA) / L); iz <= Math.floor((z + LEJOS * AFLOJA) / L); iz++) {
        const c = clave(ix, iz); if (!e.i.b[c] || e.no.has(c)) continue; const d = Math.hypot((ix + 0.5) * L - x, y, (iz + 0.5) * L - z), b = e.B.get(c), dc = mira ? Math.min(d, Math.hypot((ix + 0.5) * L - tx, (iz + 0.5) * L - tz) + td) : d;
        const n = dc < CERCA * (b && b.n === 0 ? AFLOJA : 1) ? 0 : d < LEJOS * (b ? AFLOJA : 1) ? 1 : -1; if (n < 0) continue; quiere.add(c); if (!b || b.n !== n) F.push([d, c, n, ix, iz]); }
      for (const [c, b] of e.B) if (!quiere.has(c)) { soltar(b.o); e.B.delete(c); cambio = true; }
      e.falta = F.length; if (!F.length) continue; F.sort((a, b) => a[0] - b[0]); let bajando = 0; for (const x of DATOS.values()) if (x.p) bajando++;
      for (const [, c, n, ix, iz] of F) { const D = datos(e.q.base, c, e.i.v);
        if (D.d === undefined) { if (!D.av) { D.av = true; D.p.then(() => { motor.dirty = true; }); } if (++bajando >= BAJAN) break; continue; }   // cuando llega, se sigue
        if (D.d === null) { e.no.add(c); continue; } if (arme) { motor.dirty = true; break; }   // una por cuadro; el cuadro que viene, la siguiente
        const t0 = performance.now(), ox = ix * L, oz = iz * L, o = e.armar(sinHuecos(D.d, e.q.hueco, ox, oz), n === 1, e.i.pal); o.position.set(ox, 0, oz); const b = e.B.get(c); if (b) soltar(b.o); tarda = Math.max(tarda, performance.now() - t0);
        e.g.add(o); e.B.set(c, { n, o }); arme = cambio = true; hechas++; } }
    if (cambio) { motor.dirty = true; motor.tocaron = true; credito(); } }
  motor.previas.push(acomodar);
  return {
    // g: el grupo de la pieza · q: la pieza (base: qué ciudad; hueco: dónde no dibujar) · armar(datos, deLejos, paleta): devuelve lo dibujado de una baldosa, con las medidas desde su esquina
    poner(g, q, armar) { const e = { g, q, armar, i: null, B: new Map(), no: new Set(), x: 1e9, y: 0, z: 0, tx: 0, tz: 0, falta: 1, t0: performance.now(), vista: false }; P.add(e);
      indice(q.base).then(i => { e.i = i; e.falta = 1; motor.dirty = true; }); return e; },
    fuente: () => { for (const e of P) if (e.i && e.i.fuente && e.B.size) return e.i.fuente; return ''; },
    cuenta: () => { const o = { puestas: P.size, cerca: 0, lejos: 0, falta: 0, bajando: 0, hechas, tarda: Math.round(tarda) /* lo más que llevó armar una baldosa, en ms */ }; for (const e of P) { o.falta += e.falta; for (const b of e.B.values()) o[b.n ? 'lejos' : 'cerca']++; } for (const x of DATOS.values()) if (x.p) o.bajando++; return o; } }; }
