// Motor común (beta) · el Worker que pinta las láminas de follaje (hojas.js) mientras la maqueta ya se puede mover. Lo maneja vegetacion.js.
import { pintar } from './hojas.js?v=4486656a';
self.onmessage = ({ data: { k, E } }) => { try { const L = pintar(k, E); self.postMessage({ k, L }, [...L.color, ...L.relieve].map(q => q.data.buffer)); } catch (e) { self.postMessage({ k, error: String((e && e.message) || e) }); } };
