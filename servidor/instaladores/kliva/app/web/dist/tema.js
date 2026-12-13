/* Interruptor de día y noche · pieza común de las apps de Unity Tech (11/12/2026).
   Pedido de Christian (10/12): el «Switch Button Animation» de la imagen — riel oscuro, perilla cuadrada de esquinas muy redondeadas,
   luna pixelada con estrellitas, sombra profunda y un brillo del color de la app en el borde de abajo — «para mejorar en todas las apps».
   Sin dependencias. Se carga una vez: <script src="…/tema.js?v=1"></script> (antes del programa de la app). Pone sus estilos solo.

   Tres formas de usarlo:
   1) Dentro de un botón que la app ya tiene con role="switch" (fila «Modo noche» del menú):
        `<button role="switch" aria-checked="true" …>…${utTema.riel({ chico: true })}</button>`
      Da un <ut-riel> que sigue solo al aria-checked del botón que lo contiene: la app cambia aria-checked, como ya hacía.
      El dibujo va en shadow DOM: los estilos de la app (svg, span, botones del menú) no lo deforman. Para esconderlo: `… ut-riel{display:none}`.
   2) Botón suelto, con su propio role="switch":  utTema.boton({ oscuro, chico, etiqueta: 'Modo noche', attrs: 'data-tema' })
   3) Opción «Automático» al lado (donde la app la tiene): utTema.auto({ activo, attrs: 'data-act="theme:auto"' })
      Es un botón con aria-pressed. La app decide qué significa automático (Olumi: claro de 7 a 19 h).
   Y para una app sin nada armado (Girvo): <ut-tema clave="girvo.tema" auto chico></ut-tema>
      se maneja solo: guarda 'dark' / 'light' / '' (automático = sigue a la computadora) en esa clave, pone data-theme en <html>
      (otro atributo con atributo="data-mode") y avisa con el evento «ut-tema» ({ detail: { modo, oscuro } }).
   Apagado = claro: perilla a la izquierda con el sol. Prendido = noche: perilla a la derecha con la luna pixelada y sus estrellas.
   Color del brillo: --ut-tema-brillo; si no está, el --accent de la app; si no, violeta azulado. */
(() => {
  if (window.utTema) return;
  // ── dibujos en pixeles: se arman una vez con una grilla, así se ven nítidos en cualquier pantalla ──
  const celdas = (n, lleno) => { let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (lleno(x + .5, y + .5)) d += `M${x} ${y}h1v1h-1z`; return d; };
  const LUNA = celdas(12, (x, y) => Math.hypot(x - 6, y - 6.2) < 5 && Math.hypot(x - 8.6, y - 4.2) > 4.1);   // media luna mirando a la izquierda
  const SOL = celdas(13, (x, y) => { const dx = x - 6.5, dy = y - 6.5, r = Math.hypot(dx, dy), ray = Math.abs(dx) < .6 || Math.abs(dy) < .6 || Math.abs(Math.abs(dx) - Math.abs(dy)) < .6; return r < 3.3 || (ray && r > 4.4 && r < 6.4); });   // sol con 8 rayos
  const est = (x, y) => `M${x} ${y - 1}h1v3h-1zM${x - 1} ${y}h3v1h-3z`;                       // estrellita en cruz de 3 pixeles
  const SVG = (vb, cls, d) => `<svg class="${cls}" viewBox="0 0 ${vb} ${vb}" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
  const PERILLA = `<span class="perilla">${SVG(13, 'sol', SOL)}${SVG(12, 'luna', LUNA)}`
    + `<svg class="est" viewBox="0 0 24 24" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path class="e1" d="${est(17, 5)}"/><path class="e2" d="${est(20, 11)}"/><path class="e3" d="M15 18h1v1h-1z"/></svg></span>`;
  const CIELO = `<span class="noche"></span><svg class="cielo" viewBox="0 0 40 20" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path class="e1" d="${est(7, 6)}"/><path class="e2" d="M15 13h1v1h-1zM3 14h1v1h-1z"/><path class="e3" d="M20 4h1v1h-1z"/></svg>`;

  // Estilos del dibujo: viven adentro de <ut-riel> (shadow DOM), así los estilos de cada app (svg, span, botones del menú) no lo tocan.
  const RIEL_CSS = `
:host{--b:var(--ut-tema-brillo,var(--accent,#7c8cff));--w:64px;--h:34px;--p:4px;--k:calc(var(--h) - var(--p)*2);--mv:cubic-bezier(.7,-.02,.2,1.18);
  position:relative;display:inline-block;flex:none;width:var(--w);height:var(--h);min-width:var(--w);border-radius:calc(var(--h)*.34);box-sizing:border-box;vertical-align:middle;isolation:isolate;
  background:linear-gradient(180deg,#cfd6e1,#e8ecf2 70%);
  box-shadow:inset 0 2px 5px rgb(40 52 76/.28),inset 0 -1px 0 rgb(255 255 255/.8),0 1px 0 rgb(255 255 255/.6),0 8px 18px -10px rgb(30 40 60/.45);
  transition:box-shadow .5s}
:host([chico]){--w:46px;--h:26px;--p:3px}
.noche{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,#07080c,#11141b);opacity:0;transition:opacity .5s}
.cielo{position:absolute;left:9%;top:18%;width:46%;height:64%;fill:#d6deff;opacity:0;transition:opacity .4s}
.perilla{position:absolute;left:var(--p);top:var(--p);width:var(--k);height:var(--k);border-radius:32%;box-sizing:border-box;
  background:linear-gradient(160deg,#ffffff,#eef1f6 60%,#dde3ec);
  box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 color-mix(in srgb,#ffb21e 70%,transparent),0 4px 9px -2px rgb(30 40 60/.38),0 1px 2px rgb(30 40 60/.3),0 6px 14px -6px color-mix(in srgb,#ffb21e 60%,transparent);
  translate:0 0;transition:translate .55s var(--mv),background .5s,box-shadow .5s,scale .2s}
svg{display:block}
.perilla svg{position:absolute;inset:0;margin:auto;transition:opacity .35s,rotate .55s var(--mv),scale .55s var(--mv)}
.sol{width:72%;height:72%;fill:#f59e0b;filter:drop-shadow(0 0 2px rgb(255 190 40/.55))}
.luna{width:66%;height:66%;fill:#e6ebff;opacity:0;rotate:-80deg;scale:.4;filter:drop-shadow(0 0 2px color-mix(in srgb,var(--b) 70%,transparent))}
.est{width:100%;height:100%;fill:#fff;opacity:0}
path{transform-box:fill-box;transform-origin:center}
:host([on]){box-shadow:inset 0 2px 6px rgb(0 0 0/.9),inset 0 -1px 0 rgb(255 255 255/.05),0 1px 0 rgb(255 255 255/.06),0 12px 26px -10px rgb(0 0 0/.85),0 0 0 1px rgb(0 0 0/.5)}
:host([on]) .noche{opacity:1}
:host([on]) .cielo{opacity:.8}
:host([on]) .perilla{translate:calc(var(--w) - var(--h)) 0;background:linear-gradient(160deg,#3b4254,#262b38 55%,#1b1f29);
  box-shadow:inset 0 1px 0 rgb(255 255 255/.16),inset 0 -2px 0 color-mix(in srgb,var(--b) 90%,#fff 10%),0 7px 14px -4px color-mix(in srgb,var(--b) 62%,transparent),0 3px 6px rgb(0 0 0/.7),0 10px 18px -6px rgb(0 0 0/.8)}
:host([on]) .sol{opacity:0;rotate:90deg;scale:.4}
:host([on]) .luna{opacity:1;rotate:0deg;scale:1;transition-delay:.08s}
:host([on]) .est{opacity:1;transition:opacity .3s .3s}
:host([on]) :is(.est,.cielo) path{animation:titila 2.6s ease-in-out infinite}
.e2{animation-delay:-.9s!important}.e3{animation-delay:-1.7s!important}
@keyframes titila{0%,100%{opacity:1;scale:1}45%{opacity:.25;scale:.6}}
:host(:hover) .perilla,:host([vivo]) .perilla{scale:1.05}
:host(:active) .perilla{scale:1.12 .92}
@media (prefers-reduced-motion:reduce){:host,.noche,.perilla,.perilla svg,.cielo,.est{transition:none!important}path{animation:none!important}}
@media (forced-colors:active){:host{border:1px solid CanvasText}.perilla{border:1px solid CanvasText}}
`;
  const CSS = `
.ut-tema-btn{display:inline-flex;align-items:center;gap:10px;padding:4px;margin:0;border:0;border-radius:14px;background:none;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ut-tema-btn:focus{outline:none}
.ut-tema-btn:focus-visible>ut-riel{outline:2px solid var(--ut-tema-brillo,var(--accent,#7c8cff));outline-offset:3px}
.ut-tema-btn .ut-et{font-weight:500;white-space:nowrap}
.ut-tema-auto{display:inline-flex;align-items:center;gap:5px;flex:none;height:26px;padding:0 10px;margin:0;border:0;border-radius:999px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:600;line-height:1;letter-spacing:.01em;
  color:inherit;opacity:.72;background:rgb(127 127 127/.14);box-shadow:inset 0 0 0 1px rgb(127 127 127/.22);transition:background .25s,color .25s,opacity .25s,box-shadow .25s}
.ut-tema-auto:hover{opacity:1}
.ut-tema-auto svg{width:13px;height:13px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.ut-tema-auto[aria-pressed="true"]{opacity:1;color:var(--ut-tema-auto-tinta,var(--accent-fg,#fff));background:var(--ut-tema-brillo,var(--accent,#7c8cff));box-shadow:0 4px 12px -4px color-mix(in srgb,var(--ut-tema-brillo,var(--accent,#7c8cff)) 70%,transparent)}
.ut-tema-auto:focus-visible{outline:2px solid var(--ut-tema-brillo,var(--accent,#7c8cff));outline-offset:2px}
.ut-tema-par,ut-tema{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap}
ut-riel{display:inline-block;flex:none}
@media (prefers-reduced-motion:reduce){.ut-tema-auto{transition:none}}
`;
  const ponerCss = () => { if (document.getElementById('ut-tema-css')) return; const s = document.createElement('style'); s.id = 'ut-tema-css'; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); };
  ponerCss();

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const RELOJ = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
  /** El dibujo solo (riel + perilla). Va adentro de un elemento con role="switch": sigue a su aria-checked. */
  const riel = (o = {}) => `<ut-riel${o.chico ? ' chico' : ''}${o.on ? ' on fijo' : ''} aria-hidden="true"></ut-riel>`;
  /** Botón suelto con role="switch". attrs: atributos extra para el manejo de clics de la app (texto HTML ya armado). */
  const boton = (o = {}) => { const et = o.etiqueta == null ? 'Modo noche' : o.etiqueta;
    return `<button type="button" class="ut-tema-btn${o.clase ? ' ' + o.clase : ''}" role="switch" aria-checked="${!!o.oscuro}"${o.etiqueta === '' || o.sinTexto ? ` aria-label="${esc(et || 'Modo noche')}" title="${esc(et || 'Modo noche')}"` : ''} ${o.attrs || ''}>${riel(o)}${et && !o.sinTexto ? `<span class="ut-et">${esc(et)}</span>` : ''}</button>`; };
  /** Opción «Automático»: botón con aria-pressed. */
  const auto = (o = {}) => `<button type="button" class="ut-tema-auto${o.clase ? ' ' + o.clase : ''}" aria-pressed="${!!o.activo}" title="${esc(o.title || 'Automático')}" ${o.attrs || ''}>${RELOJ}<span>${esc(o.texto || 'Auto')}</span></button>`;
  /** Pone aria-checked en los interruptores que coinciden con el selector (o el elemento). */
  const marcar = (sel, oscuro) => (typeof sel === 'string' ? document.querySelectorAll(sel) : [sel]).forEach(b => b && b.setAttribute('aria-checked', String(!!oscuro)));

  window.utTema = { riel, boton, auto, marcar, css: ponerCss, version: 1 };
  if (!window.customElements) return;

  // ── <ut-riel>: el dibujo. Mira el aria-checked del interruptor que lo contiene (o lleva «on fijo» si va suelto). ──
  class UtRiel extends HTMLElement {
    connectedCallback() {
      if (!this.shadowRoot) { const r = this.attachShadow({ mode: 'open' }); r.innerHTML = `<style>${RIEL_CSS}</style>${CIELO}${PERILLA}`; }
      if (this.hasAttribute('fijo')) return;
      const pa = this.parentElement, sw = pa && (pa.closest('[role="switch"]') || pa.closest('[aria-checked]')); if (!sw) return;   // el botón puede recibir aria-checked después
      const ver = () => this.toggleAttribute('on', sw.getAttribute('aria-checked') === 'true');
      ver(); this.obs = new MutationObserver(ver); this.obs.observe(sw, { attributes: true, attributeFilter: ['aria-checked'] });
    }
    disconnectedCallback() { if (this.obs) this.obs.disconnect(); this.obs = null; }
  }
  if (!customElements.get('ut-riel')) customElements.define('ut-riel', UtRiel);

  // ── <ut-tema>: para una página sin manejo propio ──
  if (customElements.get('ut-tema')) return;
  const sistemaOscuro = () => matchMedia('(prefers-color-scheme: dark)').matches;
  class UtTema extends HTMLElement {
    connectedCallback() {
      this.clave = this.getAttribute('clave') || 'tema'; this.attr = this.getAttribute('atributo') || 'data-theme';
      this.innerHTML = boton({ chico: this.hasAttribute('chico'), etiqueta: this.getAttribute('etiqueta') ?? '', sinTexto: !this.getAttribute('etiqueta') })
        + (this.hasAttribute('auto') ? auto({ title: 'Automático: como la computadora o el teléfono' }) : '');
      this.addEventListener('click', this.clic = e => { const b = e.target.closest('button'); if (!b) return;
        if (b.classList.contains('ut-tema-auto')) this.poner(''); else this.poner(this.oscuro() ? 'light' : 'dark'); });
      this.mm = matchMedia('(prefers-color-scheme: dark)'); this.mm.addEventListener('change', this.cambio = () => this.pintar());
      this.pintar(true);
    }
    disconnectedCallback() { if (this.mm) this.mm.removeEventListener('change', this.cambio); }
    pref() { try { const v = localStorage.getItem(this.clave); return v === 'dark' || v === 'light' ? v : ''; } catch (_) { return ''; } }
    oscuro() { const p = this.pref(); return p ? p === 'dark' : sistemaOscuro(); }
    poner(v) { try { localStorage.setItem(this.clave, v); } catch (_) {} this.pintar(); }
    pintar(primera) { const p = this.pref(), R = document.documentElement, o = this.oscuro();
      if (p) R.setAttribute(this.attr, p); else if (this.attr === 'data-theme') R.removeAttribute(this.attr); else R.setAttribute(this.attr, o ? 'dark' : 'light');
      marcar(this.querySelector('[role="switch"]'), o); const a = this.querySelector('.ut-tema-auto'); if (a) a.setAttribute('aria-pressed', String(!p));
      if (!primera) this.dispatchEvent(new CustomEvent('ut-tema', { bubbles: true, detail: { modo: p || 'auto', oscuro: o } })); }
  }
  customElements.define('ut-tema', UtTema);
})();
