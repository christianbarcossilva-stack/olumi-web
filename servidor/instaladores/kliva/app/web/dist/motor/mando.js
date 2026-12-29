// Motor común · mover la vista de arriba con teclas y con botones: girar, inclinar, acercar, llevarla y ver todo (23/12, pedido de Christian).
// Hacen lo mismo y cada botón lleva su tecla a la vista. Arranca y frena suave: un toque corto es un paso, apretado sigue y con Shift va más rápido.
//   Q E o ← →: girar · ↑ ↓: inclinar · + −: acercar y alejar · U: ver todo · W A S D: llevar la vista · , . (sin editar): un cuarto de vuelta en dos toques
// A pie, las teclas son del que camina (recorrer.js). Ondi arma sus botones con BOTONES y los mueve con aprieta y suelta.
const EJE = { gizq: ['yaw', -1], gder: ['yaw', 1], arriba: ['pitch', 1], bajo: ['pitch', -1], cerca: ['zoom', -1], lejos: ['zoom', 1], adelante: ['ad', 1], atras: ['ad', -1], izq: ['la', -1], der: ['la', 1] };
const VEL = { yaw: 1.5, pitch: 0.95, zoom: 1.5, ad: 0.85, la: 0.85 }, PASO = 0.17;   // por segundo (ad y la: en distancias a la que se mira), y lo que dura el paso de un toque, contado en cuadros: aunque la compu se trabe un momento, el toque se hace
const TECLA = { q: 'gizq', e: 'gder', arrowleft: 'gizq', arrowright: 'gder', arrowup: 'arriba', arrowdown: 'bajo', '+': 'cerca', '=': 'cerca', '-': 'lejos', _: 'lejos', w: 'adelante', s: 'atras', a: 'izq', d: 'der' };
// qué hace, ícono, nombre, tecla y el gesto que hace lo mismo
export const BOTONES = [['gizq', 'gizq', 'Girar a la izquierda', 'Q', 'dos dedos de costado en el trackpad, o clic derecho y arrastrar'], ['gder', 'gder', 'Girar a la derecha', 'E', 'dos dedos de costado en el trackpad, o clic derecho y arrastrar'],
  ['arriba', 'desde', 'Mirar más desde arriba', '↑', 'Shift y dos dedos'], ['bajo', 'alras', 'Mirar más de frente', '↓', 'Shift y dos dedos'], ['lejos', 'menos', 'Alejar', '−', 'dos dedos hacia abajo, o juntar los dedos'], ['cerca', 'mas', 'Acercar', '+', 'dos dedos hacia arriba, o separar los dedos'], ['todo', 'vista', 'Ver todo', 'U', '']];

export function mando(motor) {
  const { C } = motor, P = new Map(), V = { yaw: 0, pitch: 0, zoom: 0, ad: 0, la: 0 }; let vivo = false, rapido = false;
  const aprieta = (k, letra) => { if (!EJE[k] || motor.caminando) return; motor.corta(); P.set(k, { va: true, queda: PASO, letra }); vivo = true; };
  const suelta = k => { const o = P.get(k); if (o) o.va = false; };
  motor.cada.push(dt => { if (!vivo) return false; if (motor.caminando) { P.clear(); for (const e in V) V[e] = 0; vivo = false; return false; }
    const q = { yaw: 0, pitch: 0, zoom: 0, ad: 0, la: 0 }; for (const [k, o] of P) if (!o.va && o.queda <= 0) P.delete(k); else { o.queda -= dt; q[EJE[k][0]] += EJE[k][1]; }
    let va = P.size > 0; for (const e in V) { const w = q[e] * VEL[e] * (rapido ? 2.2 : 1); V[e] += (w - V[e]) * (1 - Math.exp(-dt * (w ? 15 : 18))); if (!w && Math.abs(V[e]) < 0.02) V[e] = 0; if (V[e]) va = true; } if (!va) return vivo = false;
    C.yaw += V.yaw * dt; C.pitch = Math.min(C.pmax, Math.max(C.pmin, C.pitch + V.pitch * dt)); if (V.zoom) motor.zoomHacia(Math.exp(V.zoom * dt)); const s = Math.sin(C.yaw), c = Math.cos(C.yaw), m = C.d * dt; C.tx += (c * V.la - s * V.ad) * m; C.tz -= (s * V.la + c * V.ad) * m; return true; });
  // ocupada(k): esa tecla ahora es de otra cosa (+ y − cambian la altura del cable que se dibuja). La pone maqueta.js
  const M = motor.mando = { aprieta, suelta, ocupada: () => false, todo: () => motor.vista() }, deEscribir = t => /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k === 'shift') { rapido = true; return; } if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || motor.caminando || deEscribir(e.target) || M.ocupada(k)) return;
    if (k === ',' || k === '.') { if (!motor.editando && !e.repeat) motor.ir({ yaw: C.yaw + (k === ',' ? -1 : 1) * Math.PI / 4 }, 0.4); return; } const q = TECLA[motor.canon(k)]; if (!q) return; if (k.startsWith('arrow')) e.preventDefault(); if (!e.repeat) aprieta(q, true); });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k === 'shift') rapido = false; const q = TECLA[motor.canon(k)]; if (q) suelta(q); }); addEventListener('blur', () => { rapido = false; for (const [k, o] of P) if (o.letra) P.delete(k); });   // solo las letras: al tocar un botón de la app, el foco sale de acá justo cuando el botón se aprieta
  // los botones de una caja: cada uno con data-mv
  M.botones = caja => { const de = e => { const b = e.target.closest('[data-mv]'); return b && b.dataset.mv; }; let k = ''; const fin = () => { if (k) suelta(k); k = ''; };
    caja.addEventListener('pointerdown', e => { k = !e.button && de(e) || ''; if (k) { aprieta(k); e.preventDefault(); } }); for (const t of ['pointerup', 'pointercancel', 'blur']) caja.ownerDocument.defaultView.addEventListener(t, fin);
    caja.addEventListener('click', e => { const q = de(e); if (q === 'todo') M.todo(); else if (q && !e.detail) { aprieta(q); suelta(q); } }); };   // sin detail: Enter o Espacio sobre el botón
  return M; }
