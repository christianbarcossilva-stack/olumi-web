// Frentes de los equipos hechos a mano (como el rack de la web de Ondi): chapa pintada o cepillada, orejas con sus tornillos, bocas RJ45 con los
// contactos dorados, jaulas SFP, cuplas SC y LC con el hilo en su color, tomas, pantallas, rejillas y luces. Cada frente sale en tres lienzos:
// color (map), relieve (bumpMap: los huecos de las bocas son hondos) y luz (emissiveMap: las luces de los puertos conectados).
// eq = { fam, marca, modelo, etq, sub, bocas: [{ pid, k, n, con, apc, slot, u, v, plug, hilo, poe }] } · w, h en mm del frente.
// Las bocas van donde las puso la documentación (u, v de 0 a 1), así el cable 3D entra justo en su boca.
const PX = 2.6, LETRA = '"Arial Narrow","Roboto Condensed",Arial,sans-serif';
const azar = s => { let v = (s * 9301 + 49297) % 2147483647 || 7; return () => (v = (v * 16807) % 2147483647) / 2147483647; };
const hashS = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 9973 + 1; };

// un lienzo para dibujar una vez y subirlo a la placa: con willReadFrequently lo dibuja el procesador, que para algo chico tarda menos que pedirle uno a la placa
export const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
function lienzos(w, h) { const mk = () => { const [c, x] = lienzo(Math.max(4, Math.round(w * PX)), Math.max(4, Math.round(h * PX))); x.scale(PX, PX); return [c, x]; };
  const [c, x] = mk(), [cb, b] = mk(), [cl, l] = mk(); b.fillStyle = '#808080'; b.fillRect(0, 0, w, h); l.fillStyle = '#000'; l.fillRect(0, 0, w, h); return { c, x, cb, b, cl, l }; }
// el grano de una chapa pintada: una baldosa que se hace una sola vez y se corre en cada frente. k: puntos del lienzo por unidad de dibujo
let GRANO = null; export function grano(x, w, h, k, corre) { if (!GRANO) { const N = 256, [c, g] = lienzo(N, N), R = azar(7); GRANO = c; for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + R() * 0.05})`; g.fillRect(R() * N, R() * N, 1.3, 1.3); } }
  const p = x.createPattern(GRANO, 'repeat'); p.setTransform(new DOMMatrix([1 / k, 0, 0, 1 / k, corre % 97, corre % 61])); x.fillStyle = p; x.fillRect(0, 0, w, h); }
function chapa(x, w, h, base, cepillado, semilla) { const R = azar(semilla); x.fillStyle = base; x.fillRect(0, 0, w, h);
  if (cepillado) for (let i = 0; i < h * 3; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.02 + R() * 0.045})`; x.fillRect(0, i / 3, w, 0.25 + R() * 0.4); }
  else grano(x, w, h, PX, semilla);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(0.14, 'rgba(255,255,255,0)'); g.addColorStop(0.86, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
const claroDe = hex => { const n = parseInt(String(hex).slice(1), 16); return ((n >> 16 & 255) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) > 150; };
function texto(x, t, px, py, tam, col, peso = 600, al = 'left', max) { x.font = `${peso} ${tam}px ${LETRA}`; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'middle'; if (max) x.fillText(t, px, py, max); else x.fillText(t, px, py); }
const hueco = (L, x0, y0, w, h, prof = 0) => { L.b.fillStyle = `rgb(${prof},${prof},${prof})`; L.b.fillRect(x0, y0, w, h); };
// orejas de 19" con sus dos tornillos de jaula
function orejas(L, w, h, claro) { const { x, b } = L; for (const ox of [0, w - 16]) { x.fillStyle = claro ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.04)'; x.fillRect(ox, 0, 16, h); x.fillStyle = claro ? 'rgba(0,0,0,.2)' : 'rgba(0,0,0,.55)'; x.fillRect(ox + (ox ? 0 : 15.4), 0, 0.6, h);
    for (const oy of h > 60 ? [7, h - 7] : [h / 2]) { x.fillStyle = '#8f969c'; x.beginPath(); x.arc(ox + 8, oy, 3.1, 0, 7); x.fill(); x.fillStyle = '#5f666c'; x.fillRect(ox + 6.2, oy - 0.45, 3.6, 0.9); x.fillRect(ox + 7.55, oy - 1.8, 0.9, 3.6);
      b.fillStyle = '#c0c0c0'; b.beginPath(); b.arc(ox + 8, oy, 3.1, 0, 7); b.fill(); } } }
// boca RJ45 de frente: marco, hueco, traba y los contactos dorados
function rj45(L, cx, cy, s, abajo, claro) { const { x } = L, w = 11.8 * s, h = 10.2 * s; x.fillStyle = claro ? '#9aa1a7' : '#2a2e33'; x.fillRect(cx - w / 2 - 0.9 * s, cy - h / 2 - 0.9 * s, w + 1.8 * s, h + 1.8 * s);
  x.fillStyle = '#050607'; x.fillRect(cx - w / 2, cy - h / 2, w, h); x.fillRect(cx - 3 * s, abajo ? cy + h / 2 : cy - h / 2 - 1.6 * s, 6 * s, 1.6 * s); hueco(L, cx - w / 2, cy - h / 2, w, h, 10); hueco(L, cx - 3 * s, abajo ? cy + h / 2 : cy - h / 2 - 1.6 * s, 6 * s, 1.6 * s, 10);
  x.fillStyle = '#c29b4c'; for (let i = 0; i < 8; i++) x.fillRect(cx - 4.2 * s + i * 1.2 * s, abajo ? cy - h / 2 + 1 * s : cy + h / 2 - 2.2 * s, 0.5 * s, 1.2 * s);
  const g = x.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - w / 2, cy - h / 2, w, h); }
function sfp(L, cx, cy, s, claro) { const { x } = L, w = 14 * s, h = 12 * s; x.fillStyle = claro ? '#8f969c' : '#5a6167'; x.fillRect(cx - w / 2 - s, cy - h / 2 - s, w + 2 * s, h + 2 * s); x.fillStyle = '#060708'; x.fillRect(cx - w / 2, cy - h / 2, w, h);
  x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(cx - w / 2 + s, cy - h / 2 + s, w - 2 * s, 0.6 * s); hueco(L, cx - w / 2, cy - h / 2, w, h, 6); }
// cupla de fibra: SC (cuadrada, azul o verde APC) o LC (chica); el hilo con su número en su color debajo
function cupla(L, cx, cy, s, o) { const { x } = L, sc = o.con !== 'LC', w = (sc ? 9.2 : 6.2) * s, h = (sc ? 9.6 : 7.2) * s, col = o.apc ? '#2E9E5B' : '#2F6FD6';
  x.fillStyle = col; x.fillRect(cx - w / 2, cy - h / 2, w, h); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(cx - w / 2, cy - h / 2, w, 0.8 * s);
  x.fillStyle = '#0a0c0e'; x.fillRect(cx - w * 0.3, cy - h * 0.32, w * 0.6, h * 0.64); hueco(L, cx - w * 0.3, cy - h * 0.32, w * 0.6, h * 0.64, 8);
  if (o.hilo) { const tw = 7.6 * s, th = 4.6 * s, ty = cy + h / 2 + 1 * s; x.fillStyle = o.hilo[1]; x.fillRect(cx - tw / 2, ty, tw, th); texto(x, String(o.hilo[0]), cx, ty + th / 2 + 0.2, 3.6 * s, claroDe(o.hilo[1]) ? '#15181b' : '#fff', 700, 'center'); } }
function toma(L, cx, cy, s) { const { x } = L, r = 12 * s; x.fillStyle = '#0c0d0f'; x.beginPath(); x.arc(cx, cy, r + 2 * s, 0, 7); x.fill(); x.fillStyle = '#25292d'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  x.fillStyle = '#050607'; for (const dx of [-4.6, 4.6]) { x.beginPath(); x.arc(cx + dx * s, cy, 2.1 * s, 0, 7); x.fill(); } hueco(L, cx - r, cy - r, 2 * r, 2 * r, 60); x.fillStyle = '#9aa1a6'; x.fillRect(cx - 0.9 * s, cy - r, 1.8 * s, 2.6 * s); x.fillRect(cx - 0.9 * s, cy + r - 2.6 * s, 1.8 * s, 2.6 * s); }
function rejilla(L, x0, y0, w, h, paso, alto, col) { const { x } = L; x.fillStyle = col; for (let px = x0; px < x0 + w - paso * 0.4; px += paso) { x.beginPath(); x.roundRect ? x.roundRect(px, y0 + (h - alto) / 2, paso * 0.55, alto, 1.2) : x.rect(px, y0 + (h - alto) / 2, paso * 0.55, alto); x.fill(); hueco(L, px, y0 + (h - alto) / 2, paso * 0.55, alto, 30); } }
function luz(L, cx, cy, w, h, col) { L.x.fillStyle = col; L.x.fillRect(cx - w / 2, cy - h / 2, w, h); L.l.fillStyle = col; L.l.fillRect(cx - w / 2 - 0.3, cy - h / 2 - 0.3, w + 0.6, h + 0.6); }

// colores de cada marca (frente de switch)
const MARCA = { 'TP-Link': ['#2c3035', true, '#e6e9ec', '#8f989f'], Ubiquiti: ['#e3e6e8', true, '#2a2f34', '#7f878e'], Cisco: ['#cfd5da', true, '#1f4f7a', '#5c6670'], MikroTik: ['#2a2d31', false, '#e6e9ec', '#8f989f'], Hikvision: ['#2b2f33', false, '#e6e9ec', '#8f989f'] };

// color del cuerpo (tapa y costados) que va con el frente
const CUERPO = { ctrl: '#111316', rele: '#244fa3', pcb: '#1c55a8', fte: '#b9bfc4', ftedin: '#d3d7da', ftec: '#cfccbc', roseta: '#eeeeea', born: '#9aa1a7', canal: '#8f969c' };
export const cuerpoDe = eq => !eq ? '#2a2e33' : eq.fam === 'sw' ? (MARCA[eq.marca] || ['#c9cdd0'])[0] : eq.fam === 'srv' ? '#2a2e33' : CUERPO[eq.fam] || '#1e2226';
// la tapa del equipo (lo que se ve desde la puerta cuando cuelga en ménsulas): chapa, rejilla y la etiqueta con la marca y el modelo
export function tapa(eq, w, h) { const L = lienzos(w, h), base = cuerpoDe(eq), claro = claroDe(base); chapa(L.x, w, h, base, eq.fam === 'sw' && claro, hashS((eq.modelo || '') + 't'));
  rejilla(L, w * 0.08, h * 0.08, w * 0.84, h * 0.16, 7, h * 0.1, claro ? 'rgba(0,0,0,.35)' : '#07080a'); const ew = Math.min(90, w * 0.4), eh = Math.min(34, h * 0.28), ex = w * 0.55, ey = h * 0.55;
  L.x.fillStyle = '#eef0ee'; L.x.fillRect(ex, ey, ew, eh); texto(L.x, eq.marca || eq.etq || '', ex + 4, ey + eh * 0.3, Math.min(7, eh * 0.26), '#20252a', 800, 'left', ew - 8); texto(L.x, eq.modelo || eq.sub || '', ex + 4, ey + eh * 0.68, Math.min(5.4, eh * 0.2), '#4a535b', 600, 'left', ew - 8); return L; }
// la parte de atrás del equipo (lo que se ve con la tapa trasera sacada): entrada de 220, ventilador, tornillo de tierra, fuentes, módulos de keystone
function c14(L, cx, cy, s) { const { x } = L; x.fillStyle = '#0d0e10'; x.fillRect(cx - 14 * s, cy - 10 * s, 28 * s, 20 * s); x.fillStyle = '#1d2024'; x.beginPath(); x.moveTo(cx - 10 * s, cy - 7 * s); x.lineTo(cx + 10 * s, cy - 7 * s); x.lineTo(cx + 10 * s, cy + 3 * s); x.lineTo(cx + 6 * s, cy + 7 * s); x.lineTo(cx - 6 * s, cy + 7 * s); x.lineTo(cx - 10 * s, cy + 3 * s); x.fill(); hueco(L, cx - 10 * s, cy - 7 * s, 20 * s, 14 * s, 40);
  x.fillStyle = '#b9a35a'; for (const [dx, dy] of [[-4.5, -1.5], [4.5, -1.5], [0, 3]]) x.fillRect(cx + dx * s - 0.8 * s, cy + dy * s - 1.6 * s, 1.6 * s, 3.2 * s); }
function ventilador(L, cx, cy, r, claro) { const { x } = L; x.fillStyle = '#08090a'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); hueco(L, cx - r, cy - r, 2 * r, 2 * r, 35); x.strokeStyle = claro ? '#7d858b' : '#3a3f45'; x.lineWidth = Math.max(0.5, r * 0.06);
  for (let k = 1; k <= 3; k++) { x.beginPath(); x.arc(cx, cy, r * k / 3.2, 0, 7); x.stroke(); } for (let a = 0; a < 4; a++) { x.beginPath(); x.moveTo(cx - Math.cos(a * 0.785) * r, cy - Math.sin(a * 0.785) * r); x.lineTo(cx + Math.cos(a * 0.785) * r, cy + Math.sin(a * 0.785) * r); x.stroke(); } x.fillStyle = '#1f2327'; x.beginPath(); x.arc(cx, cy, r * 0.28, 0, 7); x.fill(); }
function tierra(L, cx, cy, s) { const { x } = L; x.fillStyle = '#c9a54a'; x.beginPath(); x.arc(cx, cy, 3.2 * s, 0, 7); x.fill(); x.fillStyle = '#6d5a26'; x.fillRect(cx - 2.2 * s, cy - 0.35 * s, 4.4 * s, 0.7 * s);
  x.strokeStyle = '#2e9e5b'; x.lineWidth = 0.6 * s; x.beginPath(); x.moveTo(cx - 3 * s, cy + 6.5 * s); x.lineTo(cx + 3 * s, cy + 6.5 * s); x.moveTo(cx - 2 * s, cy + 8 * s); x.lineTo(cx + 2 * s, cy + 8 * s); x.moveTo(cx - 1 * s, cy + 9.5 * s); x.lineTo(cx + 1 * s, cy + 9.5 * s); x.moveTo(cx, cy + 4.5 * s); x.lineTo(cx, cy + 6.5 * s); x.stroke(); }
function etiquetaSerie(L, x0, y0, w, h, eq) { const { x } = L; x.fillStyle = '#e9ebe8'; x.fillRect(x0, y0, w, h); x.fillStyle = '#20252a'; for (let i = 0; i < w * 0.7; i += 1.3) if ((i * 7 | 0) % 3) x.fillRect(x0 + 2 + i, y0 + h * 0.55, 0.7, h * 0.35);
  texto(x, (eq.marca || '') + ' ' + (eq.modelo || ''), x0 + 2, y0 + h * 0.27, Math.min(4.2, h * 0.3), '#20252a', 700, 'left', w - 4); }
export function trasera(eq, w, h) { if (!eq || !eq.fam || ['org', 'tapa', 'band', 'canal', 'roseta', 'born'].includes(eq.fam)) return null;
  const L = lienzos(w, h), base = cuerpoDe(eq), claro = claroDe(base), f = eq.fam, s = Math.min(1, h / 40), { x } = L; chapa(x, w, h, f === 'ppc' || f === 'ppf' ? '#1b1e22' : base, false, hashS((eq.modelo || '') + 'tr'));
  try {
    if (f === 'ppc') { const n = Math.max(12, (eq.bocas || []).filter(b => b.k !== 'tom').length || 24), filas = n > 24 && h > 60 ? 2 : 1, porF = Math.ceil(n / filas), paso = (w - 40) / porF;   // la cola de cada keystone con el código de colores T568B
      for (let fi = 0; fi < filas; fi++) { const cy = filas === 1 ? h * 0.42 : h * (0.27 + fi * 0.4); for (let i = 0; i < porF; i++) { const cx = 20 + paso * (i + 0.5), kw = paso * 0.78, kh = Math.min(16, h * 0.34);
        x.fillStyle = '#eef0ec'; x.fillRect(cx - kw / 2, cy - kh / 2, kw, kh); x.fillStyle = '#0c0d0f'; x.fillRect(cx - kw / 2, cy - kh / 2, kw, kh * 0.22);
        ['#2f6fd6', '#e8892f', '#2e9e5b', '#8a5a2b'].forEach((c, j) => { x.fillStyle = c; x.fillRect(cx - kw / 2 + kw * (0.1 + j * 0.21), cy + kh * 0.05, kw * 0.14, kh * 0.32); }); hueco(L, cx - kw / 2, cy - kh / 2, kw, kh, 170); }
        x.fillStyle = '#5b6168'; x.fillRect(14, cy + Math.min(16, h * 0.34) / 2 + 3 * s, w - 28, 2.4 * s); hueco(L, 14, cy + Math.min(16, h * 0.34) / 2 + 3 * s, w - 28, 2.4 * s, 190); }   // barra de amarre
      tierra(L, 9, h * 0.5, s); return L; }
    if (f === 'ppf') { for (const cx of [26, w - 26]) { x.fillStyle = '#0a0b0c'; x.beginPath(); x.arc(cx, h * 0.5, 7 * s, 0, 7); x.fill(); x.fillStyle = '#2a2e33'; x.beginPath(); x.arc(cx, h * 0.5, 4.2 * s, 0, 7); x.fill(); } rejilla(L, w * 0.25, h * 0.2, w * 0.5, h * 0.6, 7, h * 0.4, '#07080a'); tierra(L, 12, h * 0.5, s); return L; }
    if (f === 'srv') { for (let k = 0; k < 2; k++) { const px = w - 70 - k * 62, ph = h * 0.82; x.fillStyle = '#15171a'; x.fillRect(px, h * 0.09, 56, ph); ventilador(L, px + 14, h * 0.5, Math.min(10, ph * 0.38), false); c14(L, px + 40, h * 0.5, Math.min(0.9, s)); x.fillStyle = '#d24a3a'; x.fillRect(px + 52, h * 0.15, 2.2, ph * 0.25); }
      for (let i = 0; i < 4; i++) { x.fillStyle = '#0d0f11'; x.fillRect(18 + i * 22, h * 0.1, 16, h * 0.8); x.fillStyle = '#3a3f45'; for (let r = 0; r < h * 0.75; r += 3) x.fillRect(20 + i * 22, h * 0.12 + r, 12, 1.2); }
      const io = 120; x.fillStyle = '#2b4fa8'; x.fillRect(io, h * 0.3, 20, 10 * s); x.fillStyle = '#16181b'; x.fillRect(io + 26, h * 0.3, 12, 7 * s); x.fillRect(io + 26, h * 0.3 + 9 * s, 12, 7 * s); for (let k = 0; k < 4; k++) rj45(L, io + 52 + k * 15, h * 0.42, Math.min(1, s), false, false); return L; }
    if (f === 'ups') { ventilador(L, 30, h * 0.5, Math.min(22, h * 0.36), claro); const n = h > 70 ? 8 : 6; for (let i = 0; i < n; i++) { const cx = 80 + i * 30; x.fillStyle = '#0c0d0f'; x.fillRect(cx - 11, h * 0.5 - 8 * s, 22, 16 * s); x.fillStyle = '#25292d'; x.fillRect(cx - 8, h * 0.5 - 5.5 * s, 16, 11 * s); hueco(L, cx - 8, h * 0.5 - 5.5 * s, 16, 11 * s, 50); }
      c14(L, w - 60, h * 0.5, s * 1.1); x.fillStyle = '#c33a32'; x.fillRect(w - 110, h * 0.35, 24, h * 0.3); texto(x, 'BATT', w - 98, h * 0.5, 4.4 * s, '#fff', 800, 'center'); etiquetaSerie(L, 80 + n * 30, h * 0.15, 60, Math.min(22, h * 0.3), eq); tierra(L, w - 22, h * 0.5, s); return L; }
    if (f === 'pdu') { c14(L, w - 26, h * 0.5, s * 0.9); etiquetaSerie(L, 30, h * 0.2, 70, h * 0.6, eq); return L; }
    // switch, router, nvr, odf, controladora, fuente y el resto: rejilla de ventilación, uno o dos ventiladores, entrada de 220, tierra y la etiqueta
    const ancho = w > 200; rejilla(L, 14, h * 0.18, ancho ? w * 0.28 : w * 0.3, h * 0.64, 6, h * 0.5, claro ? 'rgba(0,0,0,.4)' : '#07080a');
    if (ancho && (f === 'sw' || f === 'nvr')) for (let k = 0; k < (eq.poe || /poe/i.test(eq.modelo || '') ? 2 : 1); k++) ventilador(L, w * 0.42 + k * Math.min(40, h * 0.8), h * 0.5, Math.min(17, h * 0.38), claro);
    if (f === 'nvr') { for (let k = 0; k < 2; k++) rj45(L, w * 0.56 + k * 15, h * 0.5, Math.min(1, s), false, claro); x.fillStyle = '#2b4fa8'; x.fillRect(w * 0.64, h * 0.38, 18, 9 * s); x.fillStyle = '#121416'; x.fillRect(w * 0.69, h * 0.38, 16, 8 * s); }
    if (ancho) etiquetaSerie(L, w * 0.6 + (f === 'nvr' ? 40 : 0), h * 0.2, Math.min(70, w * 0.16), h * 0.55, eq);
    c14(L, w - (ancho ? 34 : 20), h * 0.5, Math.min(1, s)); tierra(L, w - (ancho ? 62 : 38), h * 0.5, Math.min(1, s)); return L;
  } catch (e) { console.warn('trasera', f, e); return null; } }
export function frente(eq, w, h) { if (!eq || !eq.fam || !FAM[eq.fam]) return null; const L = lienzos(w, h); try { FAM[eq.fam](L, eq, w, h); } catch (e) { console.warn('frente', eq.fam, e); return null; } return L; }
const pB = (b, w, h) => [b.u * w, b.v * h];
const rack = w => w > 470;   // de 19": lleva orejas

const FAM = {
  sw(L, eq, w, h) { const [base, cep, tinta, tenue] = MARCA[eq.marca] || ['#d7dadc', true, '#2f353a', '#6a7177'], claro = claroDe(base), sem = hashS(eq.marca + eq.modelo); chapa(L.x, w, h, base, cep, sem); if (rack(w)) orejas(L, w, h, claro);
    const x0 = rack(w) ? 22 : 6; texto(L.x, eq.marca || 'Switch', x0, h * 0.28, Math.min(8.5, h * 0.2), tinta, 800); texto(L.x, eq.modelo || eq.etq || '', x0, h * 0.5, Math.min(5.6, h * 0.14), tenue, 600, 'left', 70);
    if (eq.sub) texto(L.x, eq.sub, x0, h * 0.68, Math.min(4.6, h * 0.11), tenue, 500, 'left', 70); luz(L, x0 + 1.5, h * 0.85, 2.2, 1.4, '#3ddc84'); texto(L.x, 'PWR', x0 + 4.5, h * 0.85, 3.4, tenue, 600);
    const B = eq.bocas.filter(b => b.k === 'rj' || b.k === 'sfp'), dx = Math.min(...B.filter(b => b.k === 'rj').map((b, i, a) => i ? Math.abs(b.u - a[i - 1].u) * w : 99).filter(v => v > 1), 16.4), s = Math.min(1, Math.max(0.55, dx / 15.5));
    for (const b of B) { const [cx, cy] = pB(b, w, h); if (b.k === 'sfp') { sfp(L, cx, cy, s, claro); if (b.plug) luz(L, cx, cy - 8.4 * s, 2 * s, 1.2 * s, '#3ddc84'); continue; }
      const abajo = b.v > 0.55; rj45(L, cx, cy, s, abajo, claro); texto(L.x, String(b.n), cx, abajo ? cy + 8.4 * s : cy - 8.4 * s, 3.3 * s, tenue, 600, 'center');
      if (b.plug) { luz(L, cx - 4.2 * s, abajo ? cy + 6.2 * s : cy - 6.2 * s, 2 * s, 1.1 * s, '#3ddc84'); if (b.poe) luz(L, cx + 4.2 * s, abajo ? cy + 6.2 * s : cy - 6.2 * s, 2 * s, 1.1 * s, '#f5a623'); } } },
  ppc(L, eq, w, h) { chapa(L.x, w, h, '#1b1e21', false, 11); if (rack(w)) orejas(L, w, h, false); const x0 = rack(w) ? 21 : 4; texto(L.x, eq.etq || 'Patchera', x0, h * 0.3, Math.min(6.4, h * 0.15), '#c6ccd1', 700, 'left', 48); texto(L.x, eq.sub, x0, h * 0.55, 4.4, '#8a939b', 500, 'left', 48);
    for (const b of eq.bocas.filter(b => b.k === 'rj')) { const [cx, cy] = pB(b, w, h); rj45(L, cx, cy, 0.95, false, false); L.x.fillStyle = '#eceeeb'; L.x.fillRect(cx - 6.6, cy + 6.2, 13.2, 5.4); texto(L.x, String(b.n), cx, cy + 9, 3.6, '#2a3035', 700, 'center'); } },
  ppf(L, eq, w, h) { chapa(L.x, w, h, '#1d2023', false, 3); if (rack(w)) orejas(L, w, h, false); const x0 = rack(w) ? 21 : 4; texto(L.x, eq.etq || 'Patchera de fibra', x0, Math.min(h * 0.3, 12), Math.min(6.2, h * 0.15), '#c6ccd1', 700, 'left', 70); texto(L.x, eq.sub, x0, Math.min(h * 0.55, 22), 4.4, '#8a939b', 500, 'left', 70);
    const B = eq.bocas.filter(b => b.k === 'fo'), slots = new Map(); for (const b of B) if (b.slot != null) { const [cx, cy] = pB(b, w, h), q = slots.get(b.slot) || [1e9, 1e9, -1e9, -1e9]; slots.set(b.slot, [Math.min(q[0], cx), Math.min(q[1], cy), Math.max(q[2], cx), Math.max(q[3], cy)]); }
    for (const [, q] of slots) { L.x.fillStyle = '#c9cfd4'; L.x.fillRect(q[0] - 7, q[1] - 9, q[2] - q[0] + 14, q[3] - q[1] + 22); hueco(L, q[0] - 7, q[1] - 9, q[2] - q[0] + 14, q[3] - q[1] + 22, 110); }
    const dx = Math.min(...B.map((b, i, a) => i ? Math.abs(b.u - a[i - 1].u) * w : 99).filter(v => v > 0.5), 14), s = Math.min(1, Math.max(0.45, dx / 11));
    for (const b of B) { const [cx, cy] = pB(b, w, h); cupla(L, cx, cy, s, b); } },
  org(L, eq, w, h) { chapa(L.x, w, h, '#16191c', false, 13); if (rack(w)) orejas(L, w, h, false); const n = 5, x0 = rack(w) ? 40 : 12, paso = (w - 2 * x0) / (n - 1);
    for (let i = 0; i < n; i++) { const cx = x0 + i * paso; L.x.fillStyle = '#0b0c0e'; L.x.fillRect(cx - 9, h * 0.18, 18, h * 0.64); L.x.fillStyle = '#23272b'; L.x.fillRect(cx - 7, h * 0.24, 14, h * 0.52); hueco(L, cx - 7, h * 0.24, 14, h * 0.52, 20); } },
  tapa(L, eq, w, h) { chapa(L.x, w, h, '#191c1f', false, 19); if (rack(w)) orejas(L, w, h, false); },
  band(L, eq, w, h) { chapa(L.x, w, h, '#1a1d20', false, 21); if (rack(w)) orejas(L, w, h, false); rejilla(L, rack(w) ? 60 : 10, 0, w - (rack(w) ? 120 : 20), h, 9, h * 0.35, '#07080a'); },
  odf(L, eq, w, h) { chapa(L.x, w, h, '#1d2023', false, 3); if (rack(w)) orejas(L, w, h, false); texto(L.x, eq.etq || 'Bandeja de empalme', rack(w) ? 26 : 6, h / 2, Math.min(6.2, h * 0.16), '#9aa3ab', 600);
    L.x.fillStyle = '#9aa1a7'; L.x.fillRect(w / 2 - 30, h * 0.62, 60, 3.2); L.b.fillStyle = '#e0e0e0'; L.b.fillRect(w / 2 - 30, h * 0.62, 60, 3.2); },
  ups(L, eq, w, h) { chapa(L.x, w, h, '#22262a', false, 23); if (rack(w)) orejas(L, w, h, false); const x0 = rack(w) ? 40 : 8; L.x.fillStyle = '#121518'; L.x.fillRect(x0, h * 0.12, 150, h * 0.76);
    L.x.fillStyle = '#0e3a44'; L.x.fillRect(x0 + 12, h * 0.22, 74, h * 0.38); L.l.fillStyle = '#4fb4c4'; L.l.fillRect(x0 + 12, h * 0.22, 74, h * 0.38); texto(L.x, '230 V · BAT 100 %', x0 + 15, h * 0.33, 6, '#9ff0ff', 700); texto(L.x, eq.etq || 'UPS', x0 + 12, h * 0.75, 6.2, '#c6ccd1', 700, 'left', 80);
    for (let k = 0; k < 3; k++) { L.x.fillStyle = '#3a4046'; L.x.beginPath(); L.x.arc(x0 + 110 + k * 14, h * 0.42, 4.2, 0, 7); L.x.fill(); } luz(L, x0 + 110, h * 0.62, 2.4, 1.6, '#3ddc84');
    rejilla(L, x0 + 176, h * 0.12, w - x0 * 2 - 176, h * 0.76, 7.4, h * 0.66, '#07080a'); },
  pdu(L, eq, w, h) { chapa(L.x, w, h, '#1a1d20', false, 29); if (rack(w)) orejas(L, w, h, false); const T = eq.bocas.filter(b => b.k === 'tom'), s = Math.min(1, h / 32);
    for (const b of T) { const [cx, cy] = pB(b, w, h); toma(L, cx, cy, s); } L.x.fillStyle = '#b5262b'; L.x.fillRect(w - (rack(w) ? 44 : 14), h / 2 - 5, 10, 10); luz(L, w - (rack(w) ? 39 : 9), h / 2, 6, 6, '#ff4a3d'); },
  nvr(L, eq, w, h) { chapa(L.x, w, h, '#202428', false, 41); if (rack(w)) orejas(L, w, h, false); const x0 = rack(w) ? 26 : 6; texto(L.x, eq.etq || 'NVR', x0, h * 0.4, Math.min(7.2, h * 0.18), '#d9dde0', 700, 'left', 90); texto(L.x, eq.modelo || 'Grabador', x0, h * 0.66, 4.6, '#8a939b', 500, 'left', 90);
    for (let k = 0; k < 4; k++) luz(L, x0 + 100 + k * 9, h / 2, 2.4, 1.4, k === 3 ? '#f5a623' : '#3ddc84'); rejilla(L, w * 0.5, h * 0.18, w * 0.42 - (rack(w) ? 20 : 4), h * 0.64, 6.4, h * 0.5, '#07080a');
    for (const b of eq.bocas.filter(b => b.k === 'rj')) { const [cx, cy] = pB(b, w, h); rj45(L, cx, cy, 0.9, false, false); } },
  srv(L, eq, w, h) { chapa(L.x, w, h, '#2a2e33', true, 43); if (rack(w)) orejas(L, w, h, false); const x0 = rack(w) ? 30 : 6, n = 4, bw = Math.min(70, (w * 0.6) / n);
    for (let i = 0; i < n; i++) { L.x.fillStyle = '#16191c'; L.x.fillRect(x0 + i * (bw + 4), h * 0.18, bw, h * 0.64); L.x.fillStyle = '#5a6167'; L.x.fillRect(x0 + i * (bw + 4) + bw - 10, h * 0.3, 6, h * 0.4); luz(L, x0 + i * (bw + 4) + 6, h / 2, 2, 1.2, '#3ddc84'); }
    texto(L.x, eq.etq || 'Servidor', w * 0.72, h / 2, Math.min(6.4, h * 0.16), '#d9dde0', 700, 'left', w * 0.2); },
  // ---------- lo de los gabinetes (3/12): controladoras, relés, fuentes, rosetas y borneras, vistos de frente (w, h en mm) ----------
  ctrl(L, eq, w, h) { const { x, b } = L, R = azar(hashS(eq.modelo + eq.etq));
    if (eq.caja) { chapa(x, w, h, '#17191c', false, 5); x.fillStyle = '#0d0e10'; x.fillRect(0, 0, w, h * 0.12); x.fillRect(0, h * 0.88, w, h * 0.12); bornesFila(L, w * 0.02, 0, w * 0.96, h * 0.12, Math.round(w / 7.6), '#1f2226');
      bornesFila(L, w * 0.02, h * 0.88, w * 0.96, h * 0.12, Math.round(w / 7.6), '#1f2226'); texto(x, 'inBio', w * 0.08, h * 0.45, Math.min(18, h * 0.2), '#f2f4f5', 800); texto(x, eq.modelo.replace('inBio', 'inBio').toUpperCase(), w * 0.08, h * 0.62, 5, '#8a939b', 600);
      for (const [k, c] of [['POWER', '#ff4a3d'], ['LINK', '#3ddc84'], ['RUN', '#3ddc84']].entries ? [['POWER', '#ff4a3d'], ['LINK', '#3ddc84'], ['RUN', '#3ddc84']].entries() : []) { luz(L, w * 0.62 + k * 18, h * 0.4, 3, 2, c[1]); texto(x, c[0], w * 0.62 + k * 18, h * 0.5, 3.4, '#8a939b', 600, 'center'); }
      rj45(L, w * 0.06, h * 0.78, 0.9, false, false); return; }
    // placa negra con borneras arriba y abajo, el módulo de la izquierda con la etiqueta roja, pila, chips, relés y luces
    x.fillStyle = '#111316'; x.fillRect(0, 0, w, h); for (let i = 0; i < w * h * 0.04; i++) { x.fillStyle = `rgba(255,255,255,${0.02 + R() * 0.03})`; x.fillRect(R() * w, R() * h, 0.6, 0.6); }
    x.strokeStyle = 'rgba(160,170,180,.12)'; x.lineWidth = 0.35; for (let i = 0; i < 40; i++) { x.beginPath(); const y0 = h * (0.2 + R() * 0.6), x0 = w * (0.25 + R() * 0.7); x.moveTo(x0, y0); x.lineTo(x0 + (R() - 0.5) * 30, y0); x.lineTo(x0 + (R() - 0.5) * 30, y0 + (R() - 0.5) * 20); x.stroke(); }
    const nb = Math.round(w * 0.72 / 7.6); bornesFila(L, w * 0.24, 0, w * 0.74, h * 0.13, nb, '#1c1f23'); bornesFila(L, w * 0.24, h * 0.87, w * 0.74, h * 0.13, nb, '#1c1f23');
    x.fillStyle = '#0a0b0d'; x.fillRect(w * 0.02, h * 0.22, w * 0.18, h * 0.62); b.fillStyle = '#c8c8c8'; b.fillRect(w * 0.02, h * 0.22, w * 0.18, h * 0.62);
    texto(x, 'Access Control Panel', w * 0.04, h * 0.3, 3.2, '#c9cfd4', 600); x.fillStyle = '#d0262c'; x.fillRect(w * 0.13, h * 0.36, w * 0.05, h * 0.42); x.fillStyle = '#fff'; for (let i = 0; i < 12; i++) x.fillRect(w * 0.137 + (i % 2) * 1.2, h * 0.39 + i * 2.6, w * 0.03 * (0.4 + R() * 0.6), 1);
    x.fillStyle = '#f2f3f1'; x.fillRect(w * 0.045, h * 0.4, w * 0.07, h * 0.3); for (let i = 0; i < 16; i++) { x.fillStyle = '#111'; x.fillRect(w * 0.05 + i * (w * 0.06 / 16), h * 0.42, 0.5 + R() * 0.6, h * 0.2); }
    x.fillStyle = '#b9c0c6'; x.beginPath(); x.arc(w * 0.33, h * 0.36, Math.min(w, h) * 0.07, 0, 7); x.fill(); b.fillStyle = '#d8d8d8'; b.beginPath(); b.arc(w * 0.33, h * 0.36, Math.min(w, h) * 0.07, 0, 7); b.fill(); x.fillStyle = '#8d959c'; x.beginPath(); x.arc(w * 0.33, h * 0.36, Math.min(w, h) * 0.055, 0, 7); x.fill();
    x.fillStyle = '#2c5fa6'; x.beginPath(); x.arc(w * 0.27, h * 0.62, Math.min(w, h) * 0.045, 0, 7); x.fill();
    for (const [cx, cy, s2] of [[0.48, 0.38, 0.09], [0.62, 0.36, 0.07], [0.76, 0.4, 0.06], [0.9, 0.62, 0.05]]) { x.fillStyle = '#1d2024'; x.fillRect(w * cx - h * s2, h * cy - h * s2, h * s2 * 2, h * s2 * 2); b.fillStyle = '#a8a8a8'; b.fillRect(w * cx - h * s2, h * cy - h * s2, h * s2 * 2, h * s2 * 2); x.fillStyle = '#3a3f45'; for (let k = -3; k <= 3; k++) x.fillRect(w * cx - h * s2 - 1.2, h * cy + k * h * s2 / 3.6, 1.2, 0.5); }
    const nr = Math.max(4, (eq.puertas || 4) * 2), rw = w * 0.46 / nr; for (let i = 0; i < nr; i++) { const rx = w * 0.4 + i * rw; x.fillStyle = i % 2 ? '#1e2b45' : '#2b3e66'; x.fillRect(rx + 0.6, h * 0.55, rw - 1.2, h * 0.22); b.fillStyle = '#b5b5b5'; b.fillRect(rx + 0.6, h * 0.55, rw - 1.2, h * 0.22); }
    for (let i = 0; i < 4; i++) luz(L, w * 0.92, h * (0.2 + i * 0.08), 1.6, 1.2, i === 0 ? '#ff4a3d' : '#3ddc84'); texto(x, 'ZKTeco', w * 0.985, h * 0.62, 4.6, '#d8dde1', 800, 'right'); texto(x, eq.modelo || '', w * 0.985, h * 0.7, 3.4, '#8a939b', 600, 'right');
    if (eq.etq) { x.fillStyle = '#f4f4f0'; x.fillRect(w * 0.84, h * 0.74, w * 0.12, h * 0.1); texto(x, eq.etq, w * 0.9, h * 0.79, 3.6, '#20252a', 800, 'center', w * 0.11); }
    rj45(L, w * 0.11, h * 0.9, 0.85, true, true); },
  rele(L, eq, w, h) { const { x, b } = L; chapa(x, w, h, '#2b5fc4', false, 31); x.fillStyle = '#244fa3'; x.beginPath(); x.arc(w / 2, h * 0.62, w * 0.46, 0, 7); x.fill();
    for (const [px, py] of [[0.15, 0.9], [0.85, 0.9], [0.15, 0.35], [0.85, 0.35]]) { x.fillStyle = '#c7ccd1'; x.beginPath(); x.arc(w * px, h * py, Math.min(w, h) * 0.07, 0, 7); x.fill(); x.fillStyle = '#6c737a'; x.fillRect(w * px - 1.6, h * py - 0.3, 3.2, 0.6); }
    x.fillStyle = '#f4f5f3'; x.fillRect(w * 0.12, h * 0.06, w * 0.76, h * 0.56); b.fillStyle = '#f0f0f0'; b.fillRect(w * 0.12, h * 0.06, w * 0.76, h * 0.56); x.fillStyle = '#2b5fc4'; x.fillRect(w * 0.64, h * 0.09, w * 0.18, w * 0.16);
    texto(x, /55/.test(eq.n) ? 'RELÉ 55.34' : 'mylsa', w * 0.18, h * 0.2, Math.min(5.6, w * 0.15), '#1d3f8a', 800); texto(x, '60.12 · 24V DC', w * 0.18, h * 0.3, Math.min(3, w * 0.08), '#59636c', 600, 'left', w * 0.66); texto(x, '10A 250V~', w * 0.18, h * 0.38, Math.min(3, w * 0.08), '#59636c', 600);
    x.fillStyle = '#d8dbde'; x.fillRect(w * 0.2, h * 0.45, w * 0.6, h * 0.1); },
  pcb(L, eq, w, h) { const { x, b } = L, tim = /temporizador/i.test(eq.n); x.fillStyle = '#1c55a8'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 0.3; for (let i = 0; i < 18; i++) { x.beginPath(); x.moveTo(w * Math.random(), h * Math.random()); x.lineTo(w * Math.random(), h * Math.random()); x.stroke(); }
    const verde = (x0, y0, ww, hh, n) => { x.fillStyle = '#2f9e5c'; x.fillRect(x0, y0, ww, hh); b.fillStyle = '#c8c8c8'; b.fillRect(x0, y0, ww, hh); for (let i = 0; i < n; i++) { x.fillStyle = '#c9cfd4'; x.beginPath(); x.arc(x0 + (i + 0.5) * ww / n, y0 + hh / 2, Math.min(ww / n, hh) * 0.3, 0, 7); x.fill(); } };
    if (tim) { x.fillStyle = '#0c0d0f'; x.fillRect(w * 0.3, h * 0.12, w * 0.4, h * 0.36); for (let k = 0; k < 3; k++) { texto(x, '0', w * (0.37 + k * 0.12), h * 0.31, h * 0.28, '#ff3b30', 800, 'center'); L.l.fillStyle = '#ff3b30'; L.l.fillRect(w * (0.34 + k * 0.12), h * 0.17, w * 0.06, h * 0.26); }
      verde(w * 0.04, h * 0.2, w * 0.16, h * 0.3, 2); verde(w * 0.8, h * 0.2, w * 0.16, h * 0.3, 3); x.fillStyle = '#16449a'; x.fillRect(w * 0.6, h * 0.58, w * 0.3, h * 0.32); texto(x, 'SRD-12VDC', w * 0.75, h * 0.74, 2.6, '#cfe0ff', 700, 'center');
      for (let k = 0; k < 3; k++) { x.fillStyle = '#e8e8e8'; x.fillRect(w * (0.12 + k * 0.12), h * 0.66, w * 0.08, h * 0.16); } return; }
    const n = 4; for (let i = 0; i < n; i++) { const rx = w * (0.06 + i * 0.235); x.fillStyle = '#1446a6'; x.fillRect(rx, h * 0.12, w * 0.2, h * 0.5); b.fillStyle = '#d0d0d0'; b.fillRect(rx, h * 0.12, w * 0.2, h * 0.5); texto(x, 'SRD', rx + w * 0.1, h * 0.3, 2.6, '#cfe0ff', 700, 'center'); texto(x, '12VDC', rx + w * 0.1, h * 0.42, 2.2, '#cfe0ff', 600, 'center');
      verde(rx, h * 0.68, w * 0.2, h * 0.2, 3); luz(L, rx + w * 0.17, h * 0.07, 1.4, 1.2, '#ff4a3d'); } },
  fte(L, eq, w, h) { const { x } = L; chapa(x, w, h, '#c3c8cc', true, hashS(eq.n || 'f')); const fan = w > 180 && /30 A|S-360/.test(eq.n || ''), vw = fan ? w * 0.62 : w * 0.86;
    for (let r = 0; r < 2; r++) for (let i = 0; i < Math.floor(vw / 9); i++) { const px = w * 0.07 + i * 9, py = h * (0.2 + r * 0.3); x.fillStyle = '#2a2e32'; x.fillRect(px, py, 5, h * 0.2); hueco(L, px, py, 5, h * 0.2, 30); }
    if (fan) { const cx = w * 0.84, cy = h * 0.42, r0 = Math.min(h * 0.32, w * 0.13); x.fillStyle = '#1a1d20'; x.beginPath(); x.arc(cx, cy, r0, 0, 7); x.fill(); hueco(L, cx - r0, cy - r0, r0 * 2, r0 * 2, 40); x.strokeStyle = '#b8bec4'; x.lineWidth = 1.4; for (let k = 1; k <= 3; k++) { x.beginPath(); x.arc(cx, cy, r0 * k / 3.4, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(cx - r0, cy); x.lineTo(cx + r0, cy); x.moveTo(cx, cy - r0); x.lineTo(cx, cy + r0); x.stroke(); }
    // bornera de salida abajo y el cartel
    x.fillStyle = '#121416'; x.fillRect(w * 0.06, h * 0.84, w * 0.6, h * 0.13); for (let i = 0; i < 9; i++) { x.fillStyle = '#9aa1a7'; x.beginPath(); x.arc(w * (0.09 + i * 0.066), h * 0.905, h * 0.035, 0, 7); x.fill(); }
    x.fillStyle = '#f4f5f2'; x.fillRect(w * 0.06, h * 0.05, w * 0.3, h * 0.1); texto(x, eq.etq || 'FUENTE', w * 0.08, h * 0.1, h * 0.06, '#2a3035', 800, 'left', w * 0.26); luz(L, w * 0.7, h * 0.9, 2.2, 1.6, '#3ddc84');
    texto(x, (/(\d+)\s*V\b/.exec(eq.n || '') || [0, '12'])[1] + ' V DC', w * 0.75, h * 0.9, h * 0.06, '#3a4046', 700); },
  ftedin(L, eq, w, h) { const { x } = L; chapa(x, w, h, '#dde0e2', false, 47); for (const y0 of [0, h * 0.86]) { x.fillStyle = '#c4c8cb'; x.fillRect(0, y0, w, h * 0.14); for (let i = 0; i < 3; i++) { x.fillStyle = '#8f969c'; x.beginPath(); x.arc(w * (0.2 + i * 0.3), y0 + h * 0.07, Math.min(w * 0.08, h * 0.04), 0, 7); x.fill(); } }
    for (let i = 0; i < 6; i++) { x.fillStyle = '#a9afb4'; x.fillRect(w * 0.15, h * (0.2 + i * 0.035), w * 0.7, 1); } texto(x, (/(\d+)\s*V\b/.exec(eq.n || '') || [0, '24'])[1] + ' V', w / 2, h * 0.55, Math.min(w * 0.22, 9), '#2f353a', 800, 'center'); luz(L, w * 0.5, h * 0.7, 2, 1.6, '#3ddc84'); },
  ftec(L, eq, w, h) { const { x, b } = L; chapa(x, w, h, /respaldo/.test(eq.n || '') ? '#e3e1d8' : '#d6d3c3', false, 53); x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1; x.strokeRect(1.5, 1.5, w - 3, h - 3);
    x.fillStyle = '#fbfbf8'; x.fillRect(w * 0.08, h * 0.07, w * 0.34, h * 0.14); texto(x, 'AC-DC  SMPS', w * 0.1, h * 0.1, Math.min(4.2, w * 0.03), '#101214', 800); texto(x, 'OUTPUT DC12V', w * 0.1, h * 0.15, Math.min(3, w * 0.022), '#3a4046', 600); texto(x, 'INPUT 100-240VAC', w * 0.1, h * 0.185, Math.min(3, w * 0.022), '#3a4046', 600);
    x.strokeStyle = '#1d2024'; x.lineWidth = 1.2; const tx0 = w * 0.62, ty0 = h * 0.08; x.beginPath(); x.moveTo(tx0, ty0 + 9); x.lineTo(tx0 + 5, ty0); x.lineTo(tx0 + 10, ty0 + 9); x.closePath(); x.stroke(); texto(x, 'CAUTION', tx0 + 13, ty0 + 5, 4.4, '#1d2024', 800);
    x.fillStyle = '#7b2a22'; x.beginPath(); x.arc(w * 0.12, h * 0.88, Math.min(w, h) * 0.035, 0, 7); x.fill(); L.l.fillStyle = '#ff4a3d'; L.l.beginPath(); L.l.arc(w * 0.12, h * 0.88, Math.min(w, h) * 0.022, 0, 7); L.l.fill(); texto(x, 'DC 12V', w * 0.17, h * 0.885, Math.min(5.6, w * 0.04), '#1d2024', 800);
    const kx = w * 0.84, ky = h * 0.55, kr = Math.min(w, h) * 0.045; x.fillStyle = '#c8cdd2'; x.beginPath(); x.arc(kx, ky, kr, 0, 7); x.fill(); b.fillStyle = '#dadada'; b.beginPath(); b.arc(kx, ky, kr, 0, 7); b.fill(); x.fillStyle = '#5a6168'; x.fillRect(kx - kr * 0.15, ky - kr * 0.6, kr * 0.3, kr * 1.2); },
  roseta(L, eq, w, h) { const { x } = L; chapa(x, w, h, '#f3f3f0', false, 59); x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 0.8; x.strokeRect(1, 1, w - 2, h - 2);
    x.fillStyle = '#ffffff'; x.fillRect(w * 0.1, h * 0.2, w * 0.6, h * 0.55); x.strokeStyle = '#9aa3ab'; x.lineWidth = 0.7; x.strokeRect(w * 0.1, h * 0.2, w * 0.6, h * 0.55); hueco(L, w * 0.1, h * 0.2, w * 0.6, h * 0.55, 110);
    texto(x, eq.etq || '', w * 0.4, h * 0.48, Math.min(h * 0.2, w * 0.1), '#14181c', 800, 'center', w * 0.56); x.fillStyle = '#2f62c9'; x.fillRect(w * 0.76, h * 0.38, w * 0.12, h * 0.22); },
  born(L, eq, w, h) { const { x } = L; const n = Math.max(2, Math.round(Math.max(w, h) / 6.2)), vert = h > w, col = /portafusible/i.test(eq.n || '') ? '#3a3f45' : '#8f969c'; x.fillStyle = '#b9bec3'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const k = i / n, cc = i % 6 === 5 ? '#2f62c9' : i % 6 === 4 ? '#e2c23a' : col; if (vert) { x.fillStyle = cc; x.fillRect(w * 0.08, k * h + 0.4, w * 0.84, h / n - 0.8); for (const px of [0.25, 0.75]) { x.fillStyle = '#d6dadd'; x.beginPath(); x.arc(w * px, (k + 0.5 / n) * h, Math.min(w * 0.12, h / n * 0.32), 0, 7); x.fill(); } }
      else { x.fillStyle = cc; x.fillRect(k * w + 0.4, h * 0.08, w / n - 0.8, h * 0.84); for (const py of [0.25, 0.75]) { x.fillStyle = '#d6dadd'; x.beginPath(); x.arc((k + 0.5 / n) * w, h * py, Math.min(h * 0.12, w / n * 0.32), 0, 7); x.fill(); } x.fillStyle = '#fff'; x.fillRect((k + 0.15 / n) * w, h * 0.44, w / n * 0.7, h * 0.12); texto(x, String(i + 1), (k + 0.5 / n) * w, h * 0.5, Math.min(3, w / n * 0.5), '#111', 700, 'center'); } } },
  canal(L, eq, w, h) { const { x } = L; chapa(x, w, h, '#9ea4a9', false, 61); x.fillStyle = 'rgba(255,255,255,.22)'; if (eq.vert || h > w) { x.fillRect(w * 0.12, 0, 1.2, h); x.fillRect(w * 0.86, 0, 1.2, h); } else { x.fillRect(0, h * 0.12, w, 1.2); x.fillRect(0, h * 0.86, w, 1.2); } }
};
// fila de borneras enchufables (las de las controladoras): cuerpo, tornillo y la ranura del cable
function bornesFila(L, x0, y0, ww, hh, n, col) { const { x, b } = L, p = ww / n; for (let i = 0; i < n; i++) { const px = x0 + i * p; x.fillStyle = col; x.fillRect(px + 0.3, y0, p - 0.6, hh); b.fillStyle = '#c4c4c4'; b.fillRect(px + 0.3, y0, p - 0.6, hh);
  x.fillStyle = '#8f969c'; x.beginPath(); x.arc(px + p / 2, y0 + hh * 0.38, Math.min(p, hh) * 0.26, 0, 7); x.fill(); x.fillStyle = '#4a5056'; x.fillRect(px + p / 2 - Math.min(p, hh) * 0.2, y0 + hh * 0.38 - 0.3, Math.min(p, hh) * 0.4, 0.6); x.fillStyle = '#050607'; x.fillRect(px + p * 0.25, y0 + hh * 0.72, p * 0.5, hh * 0.18); } }
