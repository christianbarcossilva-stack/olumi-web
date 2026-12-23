// Lector de planos · el Worker: recibe los bytes de un archivo, avisa cómo va y devuelve el plano leído.
import { leerDatos, decir } from './abrir.js?v=9993f32b';
self.onmessage = async ({ data: { id, nombre, buf, foto, op } }) => { let ult = 0; const avance = (a, texto) => { const t = performance.now(); if (t - ult > 60 || a >= 1) { ult = t; self.postMessage({ id, avance: a, texto }); } };
  try { const R = await leerDatos(foto ? { foto: { w: foto.w, h: foto.h, d: new Uint8ClampedArray(buf) } } : new Uint8Array(buf), nombre, { ...op, avance }); const F = R.fondo; delete R.aca; self.postMessage({ id, R }, [...(F ? [F.L.buffer, F.Lc.buffer, F.A.buffer, F.Ac.buffer] : []), ...(R.lamina ? [R.lamina.d.buffer] : [])]); } catch (e) { self.postMessage({ id, error: decir(e), clase: e && e.message, pila: e && e.stack }); } };
self.postMessage({ hola: 1 });
