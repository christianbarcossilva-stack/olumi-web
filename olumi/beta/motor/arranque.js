// Motor común (beta) · por dónde empezar (23/12): con la maqueta vacía, los caminos a la vista en vez de un campo solo. Se va apenas hay algo puesto o se edita.
import { svg } from './iconos.js?v=9993f32b';
export const vacia = E => E.piezas.every(p => p.t === 'terreno' && !p.nombre);
export function arranque(M, { motor, usar }) { const c = document.createElement('section'), L = [['plano', 'traerplano', 'Traer un plano', 'PDF, DXF o una foto. Se arma la oficina entera'], ['ambiente', 'recinto', 'Dibujar un ambiente', 'Marcás dos esquinas y sale con paredes y piso'], ['muestra', 'edificio', 'Ver una oficina hecha', 'Para recorrerla y probar lo que quieras']].filter(q => usar[q[0]]);
  c.id = 'marranque'; c.className = 'vidrio'; c.setAttribute('aria-label', 'Por dónde empezar');
  c.innerHTML = `<h2>¿Por dónde empezamos?</h2><div>${L.map(([k, ic, t, d]) => `<button data-k="${k}">${svg(ic, 60)}<span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div><p>${usar.ejemplo ? '<button class="mnada" data-k="ejemplo">Probar con un plano de ejemplo</button>' : ''}<button class="mnada" data-k="">Empezar en blanco</button></p>`;
  const cierra = () => { c.remove(); const i = motor.cada.indexOf(mira); if (i >= 0) motor.cada.splice(i, 1); }, mira = () => { if (motor.editando || !vacia(M.E)) setTimeout(cierra); return false; };
  c.onclick = e => { const b = e.target.closest('button'); if (!b) return; cierra(); if (usar[b.dataset.k]) usar[b.dataset.k](); };
  document.body.append(c); motor.cada.push(mira); return { cierra }; }
