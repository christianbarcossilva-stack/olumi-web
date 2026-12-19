/* Ondi Wifi · las paredes del plano, solas. En un plano de arquitectura los muros son trazos oscuros y gruesos,
   horizontales o verticales: se buscan esos trazos en la imagen, se pasan a paredes por su línea del medio, se unen en
   las esquinas y se agrupan por espesor, así el material se elige una vez por grupo (no pared por pared). Los huecos de
   puerta (de 0,7 a 1,3 m entre dos tramos de la misma pared) se proponen como puertas.
   Corre en esta compu, sin internet y en menos de un segundo. No ve paredes en diagonal ni curvas: esas se dibujan.
   Lo usan la página y las pruebas (con una imagen de mentira: { ancho, alto, datos RGBA }). */
(function (raiz) {
'use strict';
const OW = raiz.OW = raiz.OW || {};
const LADO = 2000; // la imagen se mira con hasta 2000 px de lado: alcanza para muros de 10 cm en un piso de 100 m

// umbral de «oscuro» (Otsu sobre la luminancia, entre 60 y 170: los planos son casi todo blanco)
function umbral(lum) {
  const h = new Float64Array(256); for (let i = 0; i < lum.length; i++) h[lum[i]]++;
  let tot = lum.length, sum = 0; for (let i = 0; i < 256; i++) sum += i * h[i];
  let sB = 0, wB = 0, mejor = 0, t = 128; for (let i = 0; i < 256; i++) { wB += h[i]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += i * h[i];
    const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > mejor) { mejor = v; t = i; } }
  return Math.max(60, Math.min(170, t));
}
// cerrar huecos chicos (rayado de los muros, letras pegadas): dilatar y erosionar con radio r
function cerrar(m, w, h, r) {
  const pasar = (src, dil) => { const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = dil ? 0 : 1; for (let k = -r; k <= r; k++) { const xx = x + k; const p = xx < 0 || xx >= w ? (dil ? 0 : 1) : src[y * w + xx]; if (dil ? p : !p) { v = dil ? 1 : 0; break; } } a[y * w + x] = v; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = dil ? 0 : 1; for (let k = -r; k <= r; k++) { const yy = y + k; const p = yy < 0 || yy >= h ? (dil ? 0 : 1) : a[yy * w + x]; if (dil ? p : !p) { v = dil ? 1 : 0; break; } } b[y * w + x] = v; }
    return b; };
  return pasar(pasar(m, true), false);
}
// los trazos largos en una dirección: corridas de oscuro de al menos «lmin» px, juntadas fila tras fila en bandas
function bandas(m, w, h, horiz, lmin, tol) {
  const N = horiz ? h : w, L = horiz ? w : h, at = horiz ? (f, i) => m[f * w + i] : (f, i) => m[i * w + f];
  let activas = []; const hechas = [];
  for (let f = 0; f < N; f++) {
    const corr = []; let i = 0; while (i < L) { if (!at(f, i)) { i++; continue; } const i0 = i; while (i < L && at(f, i)) i++; if (i - i0 >= lmin) corr.push([i0, i - 1]); }
    const nuevas = [];
    for (const [a, b] of corr) {
      let mejor = null; for (const B of activas) { if (B.usada) continue; const ov = Math.min(b, B.b) - Math.max(a, B.a); if (ov >= .6 * Math.min(b - a, B.b - B.a) && Math.abs(a - B.a) <= tol && Math.abs(b - B.b) <= tol) { mejor = B; break; } }
      if (mejor) { mejor.usada = true; mejor.f1 = f; mejor.as.push(a); mejor.bs.push(b); mejor.a = a; mejor.b = b; nuevas.push(mejor); }
      else nuevas.push({ f0: f, f1: f, a, b, as: [a], bs: [b], usada: true });
    }
    for (const B of activas) if (!B.usada) hechas.push(B);
    activas = nuevas; for (const B of activas) B.usada = false;
  }
  hechas.push(...activas);
  const med = v => { const o = v.slice().sort((x, y) => x - y); return o[o.length >> 1]; };
  return hechas.map(B => ({ c: (B.f0 + B.f1 + 1) / 2, esp: B.f1 - B.f0 + 1, a: med(B.as), b: med(B.bs) + 1, horiz }));
}

/* img: { ancho, alto, datos (RGBA) } · escala: metros por pixel de esa imagen.
   Devuelve { paredes: [{ a, b, esp }] (metros), puertas: [{ a, b }], grupos: [{ esp, ids, m }] } */
OW.paredesDeImagen = function (img, escala, opc = {}) {
  const w = img.ancho, h = img.alto, d = img.datos, lum = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { const a = d[4 * i + 3] / 255; lum[i] = Math.round(255 - a * (255 - (.299 * d[4 * i] + .587 * d[4 * i + 1] + .114 * d[4 * i + 2]))); }
  const T = opc.umbral || umbral(lum); let m = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) m[i] = lum[i] < T ? 1 : 0;
  m = cerrar(m, w, h, 1);
  const px = v => v / escala, eMin = Math.max(2, px(.05)), eMax = px(.65), lmin = Math.max(10, px(.45)), tol = Math.max(3, px(.12));
  const crudos = bandas(m, w, h, true, lmin, tol).concat(bandas(m, w, h, false, lmin, tol)).filter(s => s.esp >= eMin && s.esp <= eMax && s.b - s.a >= lmin && s.b - s.a >= 2.2 * s.esp);
  // cada trazo: línea del medio; un muro horizontal toca a uno vertical en su borde: se lleva la punta hasta el medio del otro
  const S = crudos.map(s => ({ h: s.horiz, c: s.c, a: s.a, b: s.b, esp: s.esp }));
  const H = S.filter(s => s.h), V = S.filter(s => !s.h);
  const unir = (s, otros) => { for (const k of ['a', 'b']) { let mejor = null, md = Infinity;
      for (const o of otros) { const dentro = s.c >= o.a - tol && s.c <= o.b + tol, dd = Math.abs(o.c - s[k]); if (dentro && dd <= o.esp / 2 + s.esp / 2 + tol && dd < md) { md = dd; mejor = o; } }
      if (mejor) s[k] = mejor.c; } };
  H.forEach(s => unir(s, V)); V.forEach(s => unir(s, H));
  // tramos de la misma pared cortados por un hueco chico (rayado) se juntan; huecos de puerta se anotan
  const puertas = [], juntar = L => { L.sort((p, q) => p.a - q.a); const out = [];
    for (const s of L) { const o = out.find(q => Math.abs(q.c - s.c) <= Math.max(2, Math.min(q.esp, s.esp) / 2) && s.a <= q.b + px(1.35) && s.a >= q.a);
      if (!o) { out.push(Object.assign({}, s)); continue; }
      const hueco = s.a - o.b;
      if (hueco <= px(.3)) { o.b = Math.max(o.b, s.b); o.esp = Math.max(o.esp, s.esp); }
      else { if (hueco >= px(.68)) puertas.push({ h: s.h, c: (o.c + s.c) / 2, a: o.b, b: s.a }); out.push(Object.assign({}, s)); } }
    return out; };
  const todos = juntar(H).concat(juntar(V));
  // a metros (la imagen puede ser una copia achicada: escala ya viene en metros por pixel de esta imagen)
  const P = (s, u) => s.h ? [u * escala, s.c * escala] : [s.c * escala, u * escala];
  const paredes = todos.map(s => ({ a: P(s, s.a), b: P(s, s.b), esp: s.esp * escala })).filter(p => Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) >= .45);
  // grupos por espesor: se separan donde el espesor salta más de un 35 %
  const ord = paredes.map((p, i) => [p.esp, i]).sort((x, y) => x[0] - y[0]), grupos = [];
  for (const [e, i] of ord) { const g = grupos[grupos.length - 1]; if (g && e <= g.min * 1.35 + .015) { g.ids.push(i); g.suma += e; } else grupos.push({ min: e, suma: e, ids: [i] }); }
  // más de 4 grupos confunde: los más chicos se suman al vecino
  while (grupos.length > 4) { let k = 0; for (let i = 1; i < grupos.length; i++) if (grupos[i].ids.length < grupos[k].ids.length) k = i; const j = k === 0 ? 1 : k === grupos.length - 1 ? k - 1 : grupos[k - 1].ids.length < grupos[k + 1].ids.length ? k - 1 : k + 1;
    grupos[j].ids.push(...grupos[k].ids); grupos[j].suma += grupos[k].suma; grupos[j].min = Math.min(grupos[j].min, grupos[k].min); grupos.splice(k, 1); }
  const G = grupos.map(g => { const esp = g.suma / g.ids.length; return { esp, ids: g.ids, m: esp >= .24 ? 'ladrillo2' : esp >= .13 ? 'ladrillo' : 'durlock' }; });
  return { paredes, puertas: puertas.map(q => ({ a: P(q, q.a), b: P(q, q.b) })), grupos: G, umbral: T };
};

// la imagen del plano de un piso, achicada si hace falta, lista para buscar paredes (en la página)
OW.detectarParedes = function (im, plano) {
  const k = Math.min(1, LADO / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height)), w = Math.max(1, Math.round((im.naturalWidth || im.width) * k)), h = Math.max(1, Math.round((im.naturalHeight || im.height) * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
  const datos = g.getImageData(0, 0, w, h).data;
  return OW.paredesDeImagen({ ancho: w, alto: h, datos }, plano.escala * (plano.w / w));
};
if (typeof module !== 'undefined' && module.exports) module.exports = OW;
})(typeof self !== 'undefined' ? self : this);
