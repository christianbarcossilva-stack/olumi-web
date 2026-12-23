/* Ondi Cámaras · la cámara vista de costado: la altura, para dónde mira, qué abarca la imagen de arriba a abajo, la zona ciega
   al pie y hasta dónde llega cada nivel DORI a la altura de lo que se mira, con una persona de referencia. A escala (los metros
   de alto y de largo miden lo mismo), para que la inclinación se vea como es. Se arrastra: la cámara sube o baja, y en el resto
   del dibujo, la cámara apunta a donde está el puntero. Lo usan el panel (SVG) y el informe (lo mismo, pasado a imagen). */
import { DORI, RAD } from './optica.js?v=6';

const n1 = (v, d = 1) => Number(v).toLocaleString('es-UY', { maximumFractionDigits: d });
// ángulo hacia abajo con que la cámara ve una cara a d metros (más de 30°, las caras se ven desde arriba: cuesta identificar)
export const anguloCara = (alto, h, d) => Math.atan2(Math.max(0, alto - h), Math.max(0.05, d)) / RAD;

/* c: la cámara · L: su lente · R: optica.resumen(L, c, h, luz) · h: altura de lo que se mira · op: { ancho, alto, oscuro, noche }
   → { svg, escala: { k (px por metro), x0, y0 } } */
export function perfil(c, L, R, h, op = {}) {
  const W = op.ancho || 320, Hpx = op.alto || 150, mx = 38, top = 14, bot = 22, H = c.alto, rI = R.dori[0].r, rR = R.dori[1].r, rO = R.dori[2].r;
  const lejos = isFinite(R.lejos) ? R.lejos : Infinity, span0 = Math.max(5, Math.min(16, Math.max(rI * 1.8, (R.ciego || 0) * 2.6, 6)));
  const k = Math.min((W - mx - 12) / span0, (Hpx - top - bot) / Math.max(2.2, H + 0.3)), span = (W - mx - 12) / k;
  const X = m => mx + m * k, Y = m => Hpx - bot - m * k, col = op.oscuro ? { ink: '#EEF1F3', ink2: '#9AA4AC', line: 'rgba(255,255,255,.16)', fondo: '#0D1013', acento: '#3B7BFF' } : { ink: '#0E1114', ink2: '#5B646B', line: 'rgba(14,17,20,.16)', fondo: '#F4F5F2', acento: '#0B5FFF' };
  const t = (c.incl || 0) * RAD, vh = L.vfov / 2 * RAD, rayo = a => { // de la cámara hacia abajo con ángulo a (rad): punto donde toca el piso o el borde
    const dx = Math.cos(a), dy = -Math.sin(a); let s = Infinity; if (dy < -1e-6) s = H / -dy; s = Math.min(s, (span + 1) / Math.max(1e-6, dx)); if (dy > 1e-6) s = Math.min(s, (H + 6) / dy); return [dx * s, H + dy * s]; };
  const a1 = rayo(t - vh), a2 = rayo(t + vh), cen = rayo(t);
  const p = [], rid = 'ry' + String(c.id || 'c').replace(/\W/g, '') + (op.oscuro ? 'o' : 'c');
  p.push(`<rect x="0" y="0" width="${W}" height="${Hpx}" rx="6" fill="${col.fondo}"/>`);
  // piso y regla de metros
  p.push(`<path d="M${mx - 18} ${Y(0)}H${W - 4}" stroke="${col.ink2}" stroke-width="1.2"/>`);
  for (let m = 0, paso = span > 16 ? 5 : span > 8 ? 2 : 1; m <= span; m += paso) p.push(`<path d="M${X(m)} ${Y(0)}v4" stroke="${col.ink2}" stroke-width="1"/><text x="${X(m)}" y="${Y(0) + 15}" font-size="9" text-anchor="middle" fill="${col.ink2}">${m} m</text>`);
  // lo que abarca la imagen
  p.push(`<path d="M${X(0)} ${Y(H)}L${X(a1[0])} ${Y(a1[1])}L${X(a2[0])} ${Y(a2[1])}Z" fill="${col.acento}" fill-opacity=".10" stroke="${col.acento}" stroke-opacity=".55" stroke-width="1"/>`);
  p.push(`<path d="M${X(0)} ${Y(H)}L${X(cen[0])} ${Y(cen[1])}" stroke="${col.acento}" stroke-width="1" stroke-dasharray="4 3"/>`);
  // a la altura de lo que se mira: zona ciega y niveles DORI dentro de la imagen
  const ini = R.ciego || 0, fin = Math.min(lejos, span);
  p.push(`<path d="M${X(0)} ${Y(h)}H${X(span)}" stroke="${col.ink2}" stroke-width=".8" stroke-dasharray="2 3"/>`);
  if (ini > 0.05) p.push(`<rect x="${X(0)}" y="${Y(h) - 3}" width="${Math.max(1, X(Math.min(ini, span)) - X(0))}" height="6" fill="url(#${rid})"/>`);
  let ant = ini; for (const [i, r] of [[0, rI], [1, rR], [2, rO], [3, R.dori[3].r]]) { const a = Math.max(ant, ini), b = Math.min(r, fin); if (b > a) p.push(`<rect x="${X(a)}" y="${Y(h) - 3}" width="${X(b) - X(a)}" height="6" fill="${DORI[i].c}"/>`); ant = Math.max(ant, r); }
  // persona de referencia (1,75 m) en el medio de lo que identifica, o donde mira el centro
  const dp = Math.max(0.6, Math.min(span - 0.6, rI > ini + 0.3 ? (ini + Math.min(rI, fin)) / 2 : isFinite(R.mira) ? Math.min(R.mira, span - 0.6) : span / 2)), pk = 1.75 * k;
  p.push(`<g opacity=".72" fill="${col.ink}"><circle cx="${X(dp)}" cy="${Y(0) - pk + pk * 0.075}" r="${pk * 0.075}"/><path d="M${X(dp) - pk * 0.1} ${Y(0) - pk * 0.82}h${pk * 0.2}l${pk * 0.03} ${pk * 0.4}h-${pk * 0.05}l-${pk * 0.01} ${pk * 0.42}h-${pk * 0.06}l-${pk * 0.015} -${pk * 0.36}l-${pk * 0.015} ${pk * 0.36}h-${pk * 0.06}l-${pk * 0.01} -${pk * 0.42}h-${pk * 0.05}z"/></g>`);
  // poste y cámara
  p.push(`<path d="M${X(0)} ${Y(0)}V${Y(H)}" stroke="${col.ink2}" stroke-width="2"/>`);
  p.push(`<g data-perfil-cam="1" style="cursor:ns-resize" transform="translate(${X(0)} ${Y(H)}) rotate(${c.incl || 0})"><rect x="-4" y="-5" width="17" height="10" rx="2.5" fill="${c.color || col.acento}" stroke="#fff" stroke-width="1.4"/><circle r="9" fill="transparent"/></g>`);
  p.push(`<text x="${X(0) - 6}" y="${Y(H) + 3}" font-size="10" font-weight="600" text-anchor="end" fill="${col.ink}">${n1(H, 2)} m</text>`);
  p.push(`<text x="${W - 6}" y="${top}" font-size="10" text-anchor="end" fill="${col.ink2}">${n1(c.incl || 0, 1)}° hacia abajo · ${n1(L.vfov, 0)}° de alto</text>`);
  const defs = `<defs><pattern id="${rid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="${col.fondo}"/><path d="M0 0v5" stroke="${col.ink2}" stroke-width="1.6"/></pattern></defs>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hpx}" width="${W}" height="${Hpx}" font-family="Barlow, system-ui, sans-serif" data-perfil="1" data-k="${k}" data-x0="${X(0)}" data-y0="${Y(0)}" role="img" aria-label="La cámara vista de costado">${defs}${p.join('')}</svg>`;
  return { svg, escala: { k, x0: X(0), y0: Y(0) } };
}
