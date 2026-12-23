// Motor común (beta) · texturas y materiales dibujados en el momento (sin archivos ni fotos de terceros; los suelos de afuera están en suelos.js):
// chapa acanalada, puertas de contenedor y materiales con textura en metros. Los de los muebles están en muebles3d.js.
// Copia de motor/texturas.js para la beta (permiso de Christian del 16/12, solo la beta): el motor oficial sigue usando motor/texturas.js.
import { THREE } from './nucleo.js?v=d1201eb9';

const CACHE = new Map();
const lienzo = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
// azar repetible: la misma textura cada vez que se abre
function rnd(s) { let x = s * 9301 + 49297; return () => (x = (x * 16807) % 2147483647) / 2147483647; }

// chapa acanalada (contenedores y galpones): gris claro para multiplicar por el color; sirve también de relieve
export function chapa(costillas = 44, tipo = 'cont') { const key = 'chapa:' + costillas + tipo; if (CACHE.has(key)) return CACHE.get(key); const W = 1024, H = 256, [cv, x] = lienzo(W, H), R = rnd(costillas * 7);
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, W, H); const p = W / costillas;
  for (let i = 0; i < costillas; i++) { const g = x.createLinearGradient(i * p, 0, (i + 1) * p, 0); g.addColorStop(0, '#cfcfcf'); g.addColorStop(0.18, '#f2f2f2'); g.addColorStop(0.5, '#e0e0e0'); g.addColorStop(0.72, '#b4b4b4'); g.addColorStop(1, '#cfcfcf'); x.fillStyle = g; x.fillRect(i * p, 0, p, H); }
  if (tipo === 'cont') { x.fillStyle = 'rgba(40,40,40,.55)'; x.fillRect(0, 0, W, 9); x.fillRect(0, H - 11, W, 11); x.fillRect(0, 0, 10, H); x.fillRect(W - 10, 0, 10, H);
    // óxido y suciedad: chorreaduras desde arriba y polvo abajo
    for (let i = 0; i < 26; i++) { const sx = R() * W, l = 20 + R() * 120; const g = x.createLinearGradient(0, 9, 0, 9 + l); g.addColorStop(0, `rgba(110,62,30,${0.18 + R() * 0.2})`); g.addColorStop(1, 'rgba(110,62,30,0)'); x.fillStyle = g; x.fillRect(sx, 9, 2 + R() * 5, l); }
    const g = x.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, 'rgba(90,80,65,0)'); g.addColorStop(1, 'rgba(90,80,65,.35)'); x.fillStyle = g; x.fillRect(0, H * 0.7, W, H * 0.3); }
  const t = tex(cv); CACHE.set(key, t); return t; }

// frente de un contenedor: dos puertas con sus cuatro barras de cierre; reefer: el equipo de frío con su rejilla
export function frente(reefer) { const key = 'frente:' + !!reefer; if (CACHE.has(key)) return CACHE.get(key); const W = 256, H = 256, [cv, x] = lienzo(W, H);
  x.fillStyle = '#d4d4d4'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(40,40,40,.6)'; x.fillRect(0, 0, W, 12); x.fillRect(0, H - 14, W, 14); x.fillRect(0, 0, 12, H); x.fillRect(W - 12, 0, 12, H);
  if (reefer) { x.fillStyle = '#9a9ea2'; x.fillRect(22, 22, W - 44, H - 48); x.fillStyle = '#2e3236'; for (let i = 0; i < 14; i++) x.fillRect(40, 40 + i * 11, W - 120, 5); x.fillStyle = '#5b6066'; x.beginPath(); x.arc(W - 52, 70, 22, 0, 7); x.fill(); x.fillStyle = '#e9ecee'; x.fillRect(W - 76, 120, 48, 70); }
  else { for (let i = 0; i < 2; i++) { const x0 = 14 + i * (W - 28) / 2; for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#c4c4c4' : '#e6e6e6'; x.fillRect(x0, 14 + k * (H - 28) / 8, (W - 28) / 2, (H - 28) / 8); } }
    x.fillStyle = 'rgba(30,30,30,.7)'; x.fillRect(W / 2 - 1.5, 12, 3, H - 26); x.fillStyle = '#5c5f62'; for (const bx of [44, 92, 164, 212]) x.fillRect(bx, 14, 5, H - 28); for (const bx of [44, 92, 164, 212]) { x.fillRect(bx - 6, H / 2 - 4, 16, 9); } }
  const t = tex(cv); CACHE.set(key, t); return t; }

// materiales con textura repetida en metros (cada combinación una sola vez)
const MATS = new Map();
export function matTex(t, color, rep = [1, 1], o = {}) { const k = t.uuid + color + rep.join(',') + JSON.stringify(o, (n, v) => v && v.isTexture ? v.uuid : v); let m = MATS.get(k); if (m) return m;
  const r = t.clone(); r.needsUpdate = true; r.repeat.set(rep[0], rep[1]); if (o.bumpMap === t) o = { ...o, bumpMap: r };
  m = new THREE.MeshStandardMaterial(Object.assign({ map: r, color, roughness: 0.92, metalness: 0 }, o)); MATS.set(k, m); return m; }
