// Motor común (beta) · materiales con textura en metros (los suelos de afuera están en suelos.js; los de los muebles, en muebles3d.js).
// Copia de motor/texturas.js para la beta (permiso de Christian del 16/12, solo la beta): el motor oficial sigue usando motor/texturas.js.
import { THREE } from './nucleo.js?v=4486656a';

// materiales con textura repetida en metros (cada combinación una sola vez)
const MATS = new Map();
export function matTex(t, color, rep = [1, 1], o = {}) { const k = t.uuid + color + rep.join(',') + JSON.stringify(o, (n, v) => v && v.isTexture ? v.uuid : v); let m = MATS.get(k); if (m) return m;
  const r = t.clone(); r.needsUpdate = true; r.repeat.set(rep[0], rep[1]); if (o.bumpMap === t) o = { ...o, bumpMap: r };
  m = new THREE.MeshStandardMaterial(Object.assign({ map: r, color, roughness: 0.92, metalness: 0 }, o)); MATS.set(k, m); return m; }
