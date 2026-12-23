// Motor común (beta) · el Worker que pinta los materiales de obra (obra-dibujo.js) mientras la maqueta ya se puede mover. Lo maneja obra.js.
import { LISTA, dibujar } from './obra-dibujo.js?v=4486656a';
self.onmessage = ({ data: { id, N } }) => { const { col, dat } = dibujar(LISTA.find(D => D.id === id), N); self.postMessage({ id, col, dat }, [col.buffer, dat.buffer]); };
