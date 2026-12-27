// Al día (26/12): nadie se queda con una versión vieja abierta, ni del programa ni de la maqueta. Se mira al volver a la pestaña y cada minuto. Si la persona no está haciendo nada, se pone al día sola;
// si está en algo, sale un aviso con un botón y decide ella. Y al guardar, lo que cambió otro mientras tanto se junta con lo propio en vez de pisarse (juntar)
const $ = q => document.querySelector(q), A = () => window.__ondiApp, ESTA = ($('meta[name="ondi-version"]') || {}).content || '', oidas = new WeakSet(), avisos = {};
let toque = performance.now(), fue = 0, volvio = false, mirando = false;
const oir = w => { if (!w || oidas.has(w)) return; oidas.add(w); for (const e of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) w.addEventListener(e, () => { toque = performance.now(); volvio = false; }, { capture: true, passive: true }); };
const motor = () => { try { const w = window.ondiLugar && ondiLugar.V.w || ($('#maqframe') || {}).contentWindow; return w && w.__maqueta ? w : null; } catch (e) { return null; } };
// quieta: no se está editando, caminando, escribiendo ni guardando, y hace rato que no se toca nada (o recién se vuelve de otra pestaña)
function quieta(ms) { const a = A(), w = motor(), M = w && w.__maqueta, f = document.activeElement; if (w) oir(w);
  return !(a.guardando() || a.S.modal || a.S.simC || document.fullscreenElement || (M && ((M.ED && M.ED.on) || (M.PASEO && M.PASEO.on))) || (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.value)) && (volvio || performance.now() - toque > ms); }
function pinta() { const k = ['programa', 'maqueta'].find(q => avisos[q]); let b = $('#aldia'); if (!k) { if (b) b.remove(); return; } if (!b) { b = document.createElement('div'); b.id = 'aldia'; b.setAttribute('role', 'status'); document.body.append(b); }
  if (b.dataset.k !== k) { b.dataset.k = k; b.innerHTML = '<span></span><button type="button" class="btn sm pri"></button>'; } const [t, q, h] = avisos[k]; b.firstChild.textContent = t; b.lastChild.textContent = q; b.lastChild.onclick = () => { delete avisos[k]; pinta(); h(); }; }
const avisa = (k, v) => { if (v) avisos[k] = v; else delete avisos[k]; pinta(); };
async function programa() { if (!ESTA) return; const r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) return; const hay = (await r.json()).cache; if (!hay || hay === ESTA) return avisa('programa');
  let ya = ''; try { ya = sessionStorage.getItem('ondi.aldia'); } catch (e) { ya = hay; } const va = () => { try { sessionStorage.setItem('ondi.aldia', hay); } catch (e) {} location.reload(); };   // sola, una vez por versión: si algo en el medio sigue dando la vieja, no queda recargando
  if (ya !== hay && quieta(45000)) va(); else avisa('programa', ['Hay una versión nueva de Ondi.', 'Actualizar', va]); }
async function maqueta() { const a = A(); if (!await a.maqCambio()) return avisa('maqueta'); if (quieta(8000)) { avisa('maqueta'); a.maqTraer(); } else avisa('maqueta', ['Otra persona cambió esta maqueta.', 'Ver lo último', a.maqTraer]); }
async function mirar() { if (mirando || document.hidden || !navigator.onLine || !A()) return; mirando = true; for (const f of [programa, maqueta]) try { await f(); } catch (e) {} mirando = false; }
oir(window); document.addEventListener('visibilitychange', () => { if (document.hidden) fue = performance.now(); else { volvio = performance.now() - fue > 20000; mirar(); } });
addEventListener('online', mirar); addEventListener('pageshow', e => { if (e.persisted) { volvio = true; mirar(); } }); setInterval(mirar, 60000);
// lo que yo cambié (de base a mia) puesto arriba de lo que hay guardado (suya), pieza por pieza. Lo que anota el motor mientras trabaja (_algo) no cuenta
const orden = (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([q]) => q[0] !== '_').sort(([a], [b]) => a < b ? -1 : 1)) : x, igual = (a, b) => JSON.stringify(a ?? null, orden) === JSON.stringify(b ?? null, orden);
function juntar(base, mia, suya) { const E = { ...suya }, por = e => new Map(((e && e.piezas) || []).map(p => [p.id, p])), B = por(base), M = por(mia), H = por(suya); base = base || {};
  for (const k of new Set([...Object.keys(base), ...Object.keys(mia)])) if (k !== 'piezas' && !igual(base[k], mia[k])) { if (mia[k] === undefined) delete E[k]; else E[k] = mia[k]; }
  const toque = p => !B.has(p.id) || !igual(B.get(p.id), p); E.piezas = [...H.values()].filter(p => M.has(p.id) || !B.has(p.id)).map(p => { const m = M.get(p.id); return m && toque(m) ? m : p; }).concat([...M.values()].filter(p => !H.has(p.id) && toque(p))); return E; }
window.ondiAlDia = { mirar, juntar, igual, quieta };
