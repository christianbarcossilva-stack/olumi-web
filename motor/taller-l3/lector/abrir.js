// Lector de planos · la entrada: los bytes de un archivo y su nombre → el plano leído. Corre en el Worker (obrero.js), en node o en la página si no hay Worker.
import { leerDXF } from './dxf.js?v=1';
import { interpretar, resultado } from './leer.js?v=1';
const DICE = { DWG: 'Ese archivo es DWG. En AutoCAD: Guardar como → DXF (o Exportar → PDF) y subí ese', VACIO: 'Ese DXF está vacío o cortado: volvé a exportarlo', CLAVE: 'Ese PDF tiene contraseña: sacásela y volvé a subirlo', PDF: 'No pude leer ese PDF: probá exportarlo de nuevo, o subí el plano como DXF o como imagen' };
export const decir = e => DICE[e && e.message] || (e && e.message) || 'No pude leer ese archivo';

export async function leerDatos(u8, nombre, op = {}) { const av = op.avance || (() => {}), ext = (/\.(\w+)$/.exec(nombre || '') || [])[1] || '', cab = new TextDecoder('latin1').decode(u8.subarray(0, 1100)); let O, otra, hojas = null;
  if (/^AC10\d\d/.test(cab) || /dwg/i.test(ext)) throw new Error('DWG');
  if (cab.includes('%PDF-')) { av(0.05, 'Abriendo el PDF'); const { abrirPDF, leerHoja } = await import('./hojapdf.js?v=1'), doc = await abrirPDF(u8, op.base); hojas = Array.from({ length: doc.numPages }, (_, i) => ({ titulo: doc.numPages > 1 ? 'Hoja ' + (i + 1) : '' })); av(0.12, 'Leyendo las líneas'); otra = () => leerHoja(doc, (op.hoja || 0) + 1); }
  else { av(0.1, 'Leyendo las líneas'); otra = async () => leerDXF(u8); }
  O = await otra(); let R = interpretar(O, { avance: av, mpu: op.mpu, sin: op.sin }); if (R.escala.corrige) { const n = R.escala.areas; O = await otra(); R = interpretar(O, { avance: av, mpu: R.escala.corrige, sin: op.sin }); R.escala.de = 'areas'; R.escala.areas = n; }
  const S = resultado(R); S.archivo = S.nombre = nombre; S.hojas = hojas || [{ titulo: '' }]; S.hoja = op.hoja || 0; const [k, ox, oy] = S.de, yi = O.tipo === 'dxf' ? -1 : 1, H = O.alto; S.aca = (X, Y) => { const y = O.tipo === 'dxf' ? -Y : Y; return [(X - ox) * k, (y - oy) * k]; }; if (O.tipo === 'pdf') { const V = O.V; S.aca = (X, Y) => [(V[0] * X + V[2] * Y + V[4] - ox) * k, (V[1] * X + V[3] * Y + V[5] - oy) * k]; } av(1, ''); if (op.crudo) S.crudo = R; return S; }
