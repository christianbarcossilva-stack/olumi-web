// Asistente de la familia Unity Tech (Ondi, Olumi, Kliva) · 15/12/2026
// Una burbuja abajo a la derecha que abre un panel al costado sin sacarte de la pantalla (la idea del panel de Hostinger).
// Componente cerrado: todo vive en un Shadow DOM propio; la app solo le pasa funciones y colores (variables CSS --ut-as-*).
// Todavía SIN inteligencia artificial: busca en la app, explica la pantalla en la que estás y te lleva a lo que pedís.
// Para conectarlo a Girvo (u otro cerebro) más adelante: asistente.conectar(async ({ texto, pantalla, historial }) => ({ texto, acciones }))
//
// Uso:
//   import { crearAsistente } from '/asistente.js';
//   const A = crearAsistente({
//     app: 'Ondi',
//     pantalla: () => ({ titulo, texto, pasos: ['…'], acciones: [{ t, s, ir }] }),   // qué hay en la pantalla actual
//     buscar: q => [{ t, s, grupo, ir }],                                               // busca en los datos de la app (puede ser async)
//     destinos: () => [{ t, s, claves: ['…'], ir }],                                    // a dónde puede llevarte
//     comandos: () => [{ t, claves: ['modo noche'], hacer }],                           // cosas que hace con una frase
//     sugerencias: () => ['¿Qué es esta pantalla?', …],
//     textoHola: '¡Hola! …', textoNada: q => `No encontré «${q}»…`,   // opcionales (16/12, Kliva): el saludo y el «no encontré» de cada app
//   });
//   A.abrir(); A.cerrar(); A.preguntar('llevame a integraciones'); A.mostrar(false); A.destruir();
//
// Colores y forma (se heredan de la página): --ut-as-acento, --ut-as-sobre-acento, --ut-as-fondo, --ut-as-tinta, --ut-as-suave,
// --ut-as-linea, --ut-as-hundido, --ut-as-r (esquina de botones), --ut-as-r2 (esquina del panel), --ut-as-r-burbuja,
// --ut-as-letra, --ut-as-titulo, --ut-as-abajo (distancia de la burbuja al borde de abajo), --ut-as-arriba (tope del panel).
import { IC } from './motor/beta/iconos.js?v=2';

const svg = (k, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ''}</svg>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const normal = v => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
// cuánto se parece un texto a lo pedido: 0 nada; más alto, mejor (todas las palabras tienen que estar)
export const parecido = (pedido, ...textos) => { const ws = normal(pedido).split(' ').filter(w => w.length > 1 || /\d/.test(w)); if (!ws.length) return 0; const t = normal(textos.flat().join(' '));
  let p = 0; for (const w of ws) { if (!t.includes(w)) return 0; p += (' ' + t).includes(' ' + w) ? 2 : 1; } return p + (normal(textos[0]).startsWith(ws[0]) ? 2 : 0) + (normal(textos[0]) === ws.join(' ') ? 4 : 0); };

const EXPLICAR = /\b(que es (esto|esta|aca|aqui)|que (hay|hago|puedo hacer|veo)( aca| aqui| en esta)?|explica(me|lo)?|donde estoy|esta pantalla|para que sirve|como (se )?usa|como funciona|ayuda|no entiendo)\b/;
const LLEVAR = /^(llevame|lleva me|llevar|ir|anda|vamos|abri|abrir|abrime|mostrame|mostrar|ver|quiero ver|pasame|entrar|entra|busca|buscar|buscame)( a| al| a la| a las| a los| el| la| los| las| en)? (.+)$/;
const SALUDO = /^(hola|buenas|buen dia|buenas tardes|buenas noches|hey|que tal)\b/;
const GRACIAS = /^(gracias|genial|perfecto|listo|dale|ok|joya|barbaro)\b/;

const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.bur{position:fixed;right:max(18px,env(safe-area-inset-right));bottom:calc(var(--ut-as-abajo,20px) + env(safe-area-inset-bottom));z-index:2147483000;width:52px;height:52px;display:grid;place-items:center;border:0;cursor:pointer;
  border-radius:var(--ut-as-r-burbuja,50%);background:var(--ut-as-acento,#0B5FFF);color:var(--ut-as-sobre-acento,#fff);box-shadow:0 10px 28px -8px color-mix(in srgb,var(--ut-as-acento,#0B5FFF) 70%,transparent),0 2px 6px rgba(0,0,0,.18);
  transition:transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s;font:600 13px/1 var(--ut-as-letra,system-ui,sans-serif)}
.bur:hover{transform:translateY(-2px)}.bur:active{transform:scale(.95)}
.bur:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid var(--ut-as-acento,#0B5FFF);outline-offset:2px}
.bur[aria-expanded="true"]{opacity:0;pointer-events:none;transform:scale(.8)}
.bur .tip{position:absolute;right:calc(100% + 10px);top:50%;transform:translateY(-50%);white-space:nowrap;padding:7px 10px;border-radius:var(--ut-as-r,4px);background:var(--ut-as-tinta,#0E1114);color:var(--ut-as-fondo,#fff);font:500 13px/1 var(--ut-as-letra,system-ui,sans-serif);opacity:0;pointer-events:none;transition:opacity .15s}
.bur:hover .tip,.bur:focus-visible .tip{opacity:1}
.pan{position:fixed;z-index:2147483001;right:12px;top:var(--ut-as-arriba,12px);bottom:12px;width:min(392px,calc(100vw - 24px));display:flex;flex-direction:column;
  background:var(--ut-as-fondo,#fff);color:var(--ut-as-tinta,#0E1114);border:1px solid var(--ut-as-linea,rgba(20,23,26,.12));border-radius:var(--ut-as-r2,8px);
  box-shadow:0 24px 70px -20px rgba(0,0,0,.45),0 2px 8px rgba(0,0,0,.08);font:400 14.5px/1.45 var(--ut-as-letra,system-ui,sans-serif);
  transform:translateX(calc(100% + 24px));visibility:hidden;transition:transform .32s cubic-bezier(.22,1,.36,1),visibility 0s .32s}
.pan.ab{transform:none;visibility:visible;transition:transform .32s cubic-bezier(.22,1,.36,1)}
@media (prefers-reduced-motion:reduce){.pan,.pan.ab,.bur{transition:none}}
@media (max-width:640px){.pan{inset:0;width:auto;border-radius:0;border:0}}
.cab{display:flex;align-items:center;gap:10px;padding:14px 14px 12px 16px;border-bottom:1px solid var(--ut-as-linea,rgba(20,23,26,.12))}
.cab .ic{flex:none;width:34px;height:34px;display:grid;place-items:center;border-radius:var(--ut-as-r,4px);background:color-mix(in srgb,var(--ut-as-acento,#0B5FFF) 14%,transparent);color:var(--ut-as-acento,#0B5FFF)}
.cab div{flex:1;min-width:0}.cab b{display:block;font:700 18px/1.1 var(--ut-as-titulo,var(--ut-as-letra,system-ui,sans-serif));letter-spacing:.005em}
.cab small{display:block;color:var(--ut-as-suave,#5A646C);font-size:12.5px;margin-top:2px}
.x{flex:none;width:36px;height:36px;display:grid;place-items:center;border:0;background:none;color:var(--ut-as-suave,#5A646C);border-radius:var(--ut-as-r,4px);cursor:pointer}
.x:hover{background:var(--ut-as-hundido,rgba(20,23,26,.06));color:var(--ut-as-tinta,#0E1114)}
.con{flex:1;overflow:auto;overscroll-behavior:contain;padding:16px;display:flex;flex-direction:column;gap:14px}
.m{max-width:100%;display:grid;gap:8px}
.m p{margin:0}.m ol{margin:0;padding-left:20px;display:grid;gap:4px}.m small{color:var(--ut-as-suave,#5A646C)}
.m.yo{align-self:flex-end;max-width:86%;padding:9px 12px;border-radius:var(--ut-as-r,4px);background:color-mix(in srgb,var(--ut-as-acento,#0B5FFF) 12%,transparent);color:var(--ut-as-tinta,#0E1114)}
.m.el .tt{font:700 15.5px/1.2 var(--ut-as-titulo,var(--ut-as-letra,system-ui,sans-serif))}
.acc{display:grid;gap:0;border:1px solid var(--ut-as-linea,rgba(20,23,26,.12));border-radius:var(--ut-as-r2,8px);overflow:hidden}
.acc button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;border:0;border-top:1px solid var(--ut-as-linea,rgba(20,23,26,.12));background:none;color:var(--ut-as-tinta,#0E1114);font:inherit;cursor:pointer;min-height:44px}
.acc button:first-child{border-top:0}.acc button:hover{background:var(--ut-as-hundido,rgba(20,23,26,.05))}
.acc span{flex:1;min-width:0;display:grid}.acc b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.acc small{color:var(--ut-as-suave,#5A646C);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.acc svg{flex:none;color:var(--ut-as-acento,#0B5FFF)}
.gr{font:600 11.5px/1 var(--ut-as-letra,system-ui,sans-serif);color:var(--ut-as-suave,#5A646C);margin:4px 0 -4px}
.sug{display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 10px}
.sug button{border:1px solid var(--ut-as-linea,rgba(20,23,26,.14));background:none;color:var(--ut-as-tinta,#0E1114);border-radius:var(--ut-as-r,4px);padding:7px 10px;font:500 13px/1.1 var(--ut-as-letra,system-ui,sans-serif);cursor:pointer}
.sug button:hover{border-color:var(--ut-as-acento,#0B5FFF);color:var(--ut-as-acento,#0B5FFF)}
form{display:flex;gap:8px;padding:12px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--ut-as-linea,rgba(20,23,26,.12))}
input{flex:1;min-width:0;height:44px;padding:0 12px;border:1px solid var(--ut-as-linea,rgba(20,23,26,.16));border-radius:var(--ut-as-r,4px);background:var(--ut-as-hundido,rgba(20,23,26,.04));color:var(--ut-as-tinta,#0E1114);font:inherit;font-size:15px}
input:focus{outline:none;border-color:var(--ut-as-acento,#0B5FFF)}
.env{flex:none;width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:var(--ut-as-r,4px);background:var(--ut-as-acento,#0B5FFF);color:var(--ut-as-sobre-acento,#fff);cursor:pointer}
.env:disabled{opacity:.45;cursor:default}
.pie{padding:0 16px 10px;color:var(--ut-as-suave,#5A646C);font-size:11.5px}
.pen{display:inline-flex;gap:4px}.pen i{width:6px;height:6px;border-radius:50%;background:var(--ut-as-suave,#5A646C);animation:pen 1s infinite alternate}.pen i:nth-child(2){animation-delay:.2s}.pen i:nth-child(3){animation-delay:.4s}
@keyframes pen{from{opacity:.25}to{opacity:1}}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
`;

export function crearAsistente(op = {}) {
  const app = op.app || 'la app', host = document.createElement('div'); host.setAttribute('data-ut-asistente', '');
  const R = host.attachShadow({ mode: 'closed' }); let conector = op.conector || null, abierto = false, historial = [], visible = op.visible !== false;
  R.innerHTML = `<style>${CSS}</style>
    <button class="bur" type="button" aria-expanded="false" aria-controls="pan" aria-label="Abrir el asistente de ${esc(app)}">${svg('chispa', 24)}<span class="tip" aria-hidden="true">Asistente</span></button>
    <section class="pan" id="pan" role="dialog" aria-modal="false" aria-labelledby="tit">
      <header class="cab"><span class="ic">${svg('chispa', 20)}</span><div><b id="tit">Asistente de ${esc(app)}</b><small>${esc(op.subtitulo || 'Te ayudo a encontrar cosas y a entender cada pantalla')}</small></div><button class="x" type="button" data-x aria-label="Cerrar el asistente">${svg('cerrar', 20)}</button></header>
      <div class="con" aria-live="polite"></div>
      <div class="sug"></div>
      <div class="pie">${esc(op.pie || 'Busca en tus datos y te lleva. Todavía no usa inteligencia artificial.')}</div>
      <form><label class="sr" for="q">Escribí qué necesitás</label><input id="q" autocomplete="off" enterkeyhint="send" placeholder="${esc(op.placeholder || 'Escribí un cliente, una pantalla o una pregunta')}"><button class="env" type="submit" aria-label="Mandar" disabled>${svg('enviar', 20)}</button></form>
    </section>`;
  const $ = s => R.querySelector(s), bur = $('.bur'), pan = $('.pan'), con = $('.con'), inp = $('input'), env = $('.env');
  const llamar = (f, ...a) => { try { return typeof f === 'function' ? f(...a) : f; } catch (e) { console.warn('[asistente]', e); return null; } };
  let acciones = [];   // las acciones que se ven en el panel (se llaman por número)
  const fila = a => { const i = acciones.push(a) - 1; return `<button type="button" data-a="${i}"><span><b>${esc(a.t)}</b>${a.s ? `<small>${esc(a.s)}</small>` : ''}</span>${svg('derecha', 18)}</button>`; };
  const lista = (L, gr) => { if (!L || !L.length) return ''; const G = new Map(); for (const a of L) { const g = gr ? a.grupo || '' : ''; if (!G.has(g)) G.set(g, []); G.get(g).push(a); }
    return [...G.entries()].map(([g, l]) => `${g ? `<div class="gr">${esc(g)}</div>` : ''}<div class="acc">${l.map(fila).join('')}</div>`).join(''); };
  const decir = (html, quien = 'el') => { const d = document.createElement('div'); d.className = 'm ' + quien; d.innerHTML = html; con.appendChild(d); con.scrollTop = con.scrollHeight; return d; };
  const sugerir = () => { const S = llamar(op.sugerencias) || ['¿Qué es esta pantalla?']; $('.sug').innerHTML = S.slice(0, 4).map(t => `<button type="button" data-s="${esc(t)}">${esc(t)}</button>`).join(''); };
  const explicar = () => { const p = llamar(op.pantalla) || {}; const pasos = (p.pasos || []).filter(Boolean);
    decir(`<p class="tt">${esc(p.titulo || 'Esta pantalla')}</p>${p.texto ? `<p>${esc(p.texto)}</p>` : ''}${pasos.length ? `<ol>${pasos.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${lista(p.acciones)}`); };
  const destinos = q => (llamar(op.destinos) || []).map(d => ({ ...d, p: parecido(q, d.t, d.claves || [], d.s || '') })).filter(d => d.p).sort((a, b) => b.p - a.p);
  const buscar = async q => { let r = await llamar(op.buscar, q); return Array.isArray(r) ? r : []; };
  async function responder(texto) {
    const n = normal(texto); if (!n) return;
    decir(esc(texto), 'yo'); historial.push({ de: 'persona', texto });
    if (SALUDO.test(n) && n.split(' ').length <= 3) { decir(`<p>${esc(op.textoHola || '¡Hola! Decime un cliente, un rack o una pantalla y te llevo. También te explico la pantalla en la que estás.')}</p>`); return; }
    if (GRACIAS.test(n) && n.split(' ').length <= 3) { decir('<p>De nada. Acá estoy si necesitás algo más.</p>'); return; }
    if (EXPLICAR.test(n)) { explicar(); return; }
    for (const c of llamar(op.comandos) || []) if ((c.claves || []).some(k => n.includes(normal(k)))) { const r = llamar(c.hacer); decir(`<p>${esc(typeof r === 'string' ? r : 'Listo: ' + c.t.toLowerCase() + '.')}</p>`); return; }
    const m = LLEVAR.exec(n), q = (m ? m[3] : n).replace(/^((el|la|los|las|lo|al|a|un|una|mi|mis) )+(?=\S)/, '') || n;   // «llevame a los equipos» → «equipos» (16/12)
    const D = destinos(q), B = await buscar(q);
    const todos = [...D.map(d => ({ ...d, grupo: 'Pantallas' })), ...B];
    if (m && todos.length && (todos.length === 1 || (D[0] && D[0].p >= 6 && (!D[1] || D[0].p > D[1].p)))) { const a = todos[0]; decir(`<p>Listo, te llevo a <b>${esc(a.t)}</b>.</p>`); llamar(a.ir); if (matchMedia('(max-width:640px)').matches) setTimeout(() => cerrarP(), 700); return; }   // en el celular el panel tapa todo: se cierra para ver a dónde fue
    if (todos.length) { decir(`<p>${m ? 'Encontré varias. ¿A cuál vamos?' : `Esto es lo que encontré con «${esc(q)}»:`}</p>${lista(todos.slice(0, 8), true)}`); return; }
    if (conector) { const p = decir('<span class="pen" aria-label="Pensando"><i></i><i></i><i></i></span>');
      try { const r = await conector({ texto, pantalla: llamar(op.pantalla), historial: historial.slice(-12) }); p.remove(); decir(`<p>${esc((r && r.texto) || '')}</p>${lista(r && r.acciones)}`); historial.push({ de: 'asistente', texto: (r && r.texto) || '' }); }
      catch (e) { p.remove(); decir('<p>No me pude conectar. Probá de nuevo en un rato.</p>'); console.warn('[asistente] conector', e); } return; }
    decir(`<p>${op.textoNada ? esc(typeof op.textoNada === 'function' ? op.textoNada(q) : op.textoNada) : `No encontré nada con «${esc(q)}». Probá con el nombre de un cliente, de un rack o de una pantalla (por ejemplo «integraciones»), o preguntame «¿qué es esta pantalla?».`}</p>`);
  }
  R.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return;
    if (t === bur) return abrirP(); if (t.hasAttribute('data-x')) return cerrarP(true);
    if (t.dataset.a != null) { const a = acciones[+t.dataset.a]; if (a) { llamar(a.ir); if (matchMedia('(max-width:640px)').matches) cerrarP(); } return; }
    if (t.dataset.s != null) responder(t.dataset.s); });
  R.addEventListener('submit', e => { e.preventDefault(); const v = inp.value; inp.value = ''; env.disabled = true; responder(v); });
  inp.addEventListener('input', () => { env.disabled = !inp.value.trim(); });
  R.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); cerrarP(true); } });
  let saludado = false;
  function abrirP() { if (abierto) return; abierto = true; pan.classList.add('ab'); bur.setAttribute('aria-expanded', 'true'); sugerir();
    if (!saludado) { saludado = true; decir(`<p>${esc(op.saludo || '¿En qué te ayudo? Puedo buscar en tus datos, explicarte esta pantalla o llevarte a otra.')}</p>`); }
    setTimeout(() => { if (!matchMedia('(hover: none)').matches) inp.focus(); }, 60); llamar(op.alAbrir); }
  function cerrarP(foco) { if (!abierto) return; abierto = false; pan.classList.remove('ab'); bur.setAttribute('aria-expanded', 'false'); if (foco) bur.focus(); llamar(op.alCerrar); }
  const mostrar = v => { visible = !!v; host.style.display = visible ? '' : 'none'; if (!visible) cerrarP(); };
  (op.donde || document.body).appendChild(host); mostrar(visible);
  return {
    abrir: abrirP, cerrar: () => cerrarP(), alternar: () => (abierto ? cerrarP() : abrirP()), get abierto() { return abierto; },
    preguntar: t => { abrirP(); return responder(t); }, explicar: () => { abrirP(); explicar(); },
    conectar: fn => { conector = typeof fn === 'function' ? fn : null; }, mostrar, destruir: () => host.remove(), elemento: host,
  };
}
if (typeof window !== 'undefined') window.UTasistente = { crear: crearAsistente, normal, parecido };
