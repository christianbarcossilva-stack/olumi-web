// Frentes de los equipos hechos a mano (como el rack de la web de Ondi): chapa pintada o cepillada, orejas con sus tornillos, bocas RJ45 con los
// contactos dorados, jaulas SFP, cuplas SC y LC con el hilo en su color, tomas, pantallas, rejillas y luces. Cada frente sale en tres lienzos:
// color (map), relieve (bumpMap: los huecos de las bocas son hondos) y luz (emissiveMap: las luces de los puertos conectados).
// eq = { fam, marca, modelo, etq, sub, bocas: [{ pid, k, n, con, apc, slot, u, v, plug, hilo, poe }] } · w, h en mm del frente.
// Las bocas van donde las puso la documentación (u, v de 0 a 1), así el cable 3D entra justo en su boca.
const PX = 2.6, LETRA = '"Arial Narrow","Roboto Condensed",Arial,sans-serif';
const azar = s => { let v = (s * 9301 + 49297) % 2147483647 || 7; return () => (v = (v * 16807) % 2147483647) / 2147483647; };
const hashS = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 9973 + 1; };

function lienzos(w, h) { const mk = () => { const c = document.createElement('canvas'); c.width = Math.max(4, Math.round(w * PX)); c.height = Math.max(4, Math.round(h * PX)); const x = c.getContext('2d'); x.scale(PX, PX); return [c, x]; };
  const [c, x] = mk(), [cb, b] = mk(), [cl, l] = mk(); b.fillStyle = '#808080'; b.fillRect(0, 0, w, h); l.fillStyle = '#000'; l.fillRect(0, 0, w, h); return { c, x, cb, b, cl, l }; }
function chapa(x, w, h, base, cepillado, semilla) { const R = azar(semilla); x.fillStyle = base; x.fillRect(0, 0, w, h);
  if (cepillado) for (let i = 0; i < h * 3; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.02 + R() * 0.045})`; x.fillRect(0, i / 3, w, 0.25 + R() * 0.4); }
  else for (let i = 0, n = Math.min(9000, w * h * 0.05); i < n; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + R() * 0.05})`; x.fillRect(R() * w, R() * h, 0.5, 0.5); }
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
export const cuerpoDe = eq => !eq ? '#2a2e33' : eq.fam === 'sw' ? (MARCA[eq.marca] || ['#c9cdd0'])[0] : eq.fam === 'srv' ? '#2a2e33' : '#1e2226';
// la tapa del equipo (lo que se ve desde la puerta cuando cuelga en ménsulas): chapa, rejilla y la etiqueta con la marca y el modelo
export function tapa(eq, w, h) { const L = lienzos(w, h), base = cuerpoDe(eq), claro = claroDe(base); chapa(L.x, w, h, base, eq.fam === 'sw' && claro, hashS((eq.modelo || '') + 't'));
  rejilla(L, w * 0.08, h * 0.08, w * 0.84, h * 0.16, 7, h * 0.1, claro ? 'rgba(0,0,0,.35)' : '#07080a'); const ew = Math.min(90, w * 0.4), eh = Math.min(34, h * 0.28), ex = w * 0.55, ey = h * 0.55;
  L.x.fillStyle = '#eef0ee'; L.x.fillRect(ex, ey, ew, eh); texto(L.x, eq.marca || eq.etq || '', ex + 4, ey + eh * 0.3, Math.min(7, eh * 0.26), '#20252a', 800, 'left', ew - 8); texto(L.x, eq.modelo || eq.sub || '', ex + 4, ey + eh * 0.68, Math.min(5.4, eh * 0.2), '#4a535b', 600, 'left', ew - 8); return L; }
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
    texto(L.x, eq.etq || 'Servidor', w * 0.72, h / 2, Math.min(6.4, h * 0.16), '#d9dde0', 700, 'left', w * 0.2); }
};
