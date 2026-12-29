// Motor común (beta) · el Worker que hace la grilla de los faroles (faroles.js), así de noche abrir un lugar no espera por eso. Lo maneja luz.js.
import { grilla } from './faroles.js?v=66269b30';
self.onmessage = ({ data }) => { const g = grilla(data); self.postMessage(g, [g.d.buffer]); };
