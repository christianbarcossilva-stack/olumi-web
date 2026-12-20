/* Ondi Escaneo · lo visual de cada equipo, común a Ondi Scanner (el programa) y a Ondi Escaneo (la web y la app de Ondi):
   - figura(e): una ilustración propia por tipo y forma (domo, torreta, bullet, PTZ, grabador, AP de techo, switch, router,
     impresora, NAS, compu, celular, tablet, IoT). Dibujos de Ondi: no hay logos ni fotos de terceros.
   - marca(e): la marca escrita con su color (texto en nuestra letra, no su logo).
   - chips(e): los servicios que tiene (HTTP, RTSP, ONVIF, SSH, RDP…), con los inseguros marcados.
   - frente(dev, op): el frente de un switch con sus bocas RJ45 y SFP numeradas, las luces de enlace y PoE, la VLAN de cada
     boca y un cable del color de la VLAN donde hay un equipo enchufado.
   - colorVLAN(id, lista): el color de cada VLAN, en el orden de los hilos de la fibra (TIA-598).
   - mini(e) (1.6.1): el mismo dibujo en chico (22 px) para la lista densa: una ficha del color del tipo (los hilos de la
     fibra: cámara azul, grabador violeta, access point aqua, switch verde, router naranja…) con su silueta en blanco.
   - servicio(p): el nombre corto del servicio de un puerto (HTTP, RTSP, SDK Dahua…).
   Los textos salen en el idioma elegido si la página tiene OndiIdioma (traducir.js del programa). Sin dependencias; anda sin internet. */
(function (raiz) {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tr = (s, v) => raiz.OndiIdioma ? raiz.OndiIdioma.t(s, v) : v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m) : s;

/* ---------- estilos de los dibujos (una vez por página) ---------- */
const CSS = `.ov-fig,.ov-sw{stroke:none;fill:none}.ov-fig{display:block;width:100%;height:100%}
.ov-fig .c{fill:var(--ov-casco,#F3F4F5);stroke:var(--ov-trazo,#9AA3AA);stroke-width:1.2}.ov-fig .c2{fill:var(--ov-casco2,#E1E5E8);stroke:var(--ov-trazo,#9AA3AA);stroke-width:1.2}
.ov-fig .o{fill:var(--ov-oscuro,#2B3036)}.ov-fig .v{fill:url(#ov-vidrio)}.ov-fig .b{fill:#fff;opacity:.85}.ov-fig .l{stroke:var(--ov-trazo,#9AA3AA);stroke-width:1.2;fill:none;stroke-linecap:round}
.ov-fig .a{fill:var(--ov-acento,#0B5FFF)}.ov-fig .ok{fill:#18A957}.ov-fig .am{fill:#F7C600}.ov-fig .s{fill:rgba(20,23,26,.10)}.ov-fig .p{fill:#fff;stroke:var(--ov-trazo,#9AA3AA);stroke-width:1}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .ov-fig{--ov-casco:#3A4148;--ov-casco2:#2E343A;--ov-trazo:#6E7880;--ov-oscuro:#0E1114}:root:not([data-theme=light]) .ov-fig .s{fill:rgba(0,0,0,.35)}:root:not([data-theme=light]) .ov-fig .p{fill:#C9D0D5}}
:root[data-theme=dark] .ov-fig{--ov-casco:#3A4148;--ov-casco2:#2E343A;--ov-trazo:#6E7880;--ov-oscuro:#0E1114}:root[data-theme=dark] .ov-fig .s{fill:rgba(0,0,0,.35)}:root[data-theme=dark] .ov-fig .p{fill:#C9D0D5}
.ov-sw{display:block;width:100%;height:auto;overflow:visible}.ov-sw text{stroke:none}.ov-sw .boca{cursor:pointer}.ov-sw .boca:hover .hueco,.ov-sw .boca.sel .hueco{stroke:#8DB2FF;stroke-width:2}
.ov-sw .boca:focus{outline:none}.ov-sw .boca:focus-visible .hueco{stroke:#8DB2FF;stroke-width:2.4}.ov-sw .apag{opacity:.42}.ov-sw text{font:600 8px ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace;fill:#97A1A9}
.ov-sw .tit{font:700 10px -apple-system,"Segoe UI",system-ui,sans-serif;fill:#EEF1F3;letter-spacing:.02em}.ov-sw .sub{font:500 8px -apple-system,"Segoe UI",system-ui,sans-serif;fill:#97A1A9}
.ov-sw .cable{transition:opacity .2s}.ov-sw.filtro .boca:not(.en) .cable,.ov-sw.filtro .boca:not(.en) .vl{opacity:.18}
@media (prefers-reduced-motion:no-preference){.ov-sw .led.on{animation:ov-led 2.6s steps(1) infinite}.ov-sw .boca:nth-child(3n) .led.on{animation-delay:-.7s}.ov-sw .boca:nth-child(4n) .led.on{animation-delay:-1.6s}}
@keyframes ov-led{0%,92%{opacity:1}94%{opacity:.35}96%{opacity:1}98%{opacity:.5}}
.ov-t{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:5px;background:var(--tc);color:var(--tg,#fff);flex:none;vertical-align:middle;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.ov-t svg{display:block;width:18px;height:18px;stroke:none;fill:none}.ov-t.otro{background:transparent;box-shadow:inset 0 0 0 1.4px var(--tc);color:var(--tc)}
.ov-t.yo{box-shadow:0 0 0 2px var(--ov-acento,#0B5FFF)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .ov-t{box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}:root:not([data-theme=light]) .ov-t.pc{--tc:#4A535C}}`;
// los estilos y los degradados, una sola vez por página (un svg escondido con los <defs> que usan todos los dibujos)
function estilos() {
  if (typeof document === 'undefined' || document.getElementById('ov-estilos')) return;
  const s = document.createElement('style'); s.id = 'ov-estilos'; s.textContent = CSS; document.head.appendChild(s);
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); d.setAttribute('aria-hidden', 'true'); d.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  d.innerHTML = '<defs><radialGradient id="ov-vidrio" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#5A6A7A"/><stop offset=".55" stop-color="#1B2229"/><stop offset="1" stop-color="#0B0E11"/></radialGradient>'
    + '<linearGradient id="ov-pc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B5FFF"/><stop offset="1" stop-color="#19C6C1"/></linearGradient><linearGradient id="ov-cel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7A4FE0"/><stop offset="1" stop-color="#0B5FFF"/></linearGradient>'
    + Object.keys(MINI).map(k => `<symbol id="ovm-${k}" viewBox="0 0 24 24">${MINI[k]}</symbol>`).join('') + '</defs>';
  (document.body || document.documentElement).appendChild(d);
}

/* ---------- la forma de una cámara por su modelo ----------
   Hikvision DS-2CD2xyz: x 0/2/6 bullet, 1/5/7 domo, 3 torreta; DS-2DE/2DF PTZ. Dahua IPC-HFW bullet, HDW torreta,
   HDBW domo, SD PTZ. Si no se sabe: domo (lo más común en interiores). */
function forma(e) {
  const t = [e.modelo, e.nombre, e.web].filter(Boolean).join(' ');
  if (/\bDS-2D[EF]|\bSD\d|\bPTZ\b|speed ?dome|\bP\d{3}\b/i.test(t)) return 'ptz';
  let m = /DS-2CD2(\d)/i.exec(t); if (m) return { 0: 'bullet', 2: 'bullet', 6: 'bullet', 3: 'torreta', 1: 'domo', 5: 'domo', 7: 'domo' }[m[1]] || 'domo';
  if (/HFW|bullet|\bB\d{2}\b|IPC2\d/i.test(t)) return 'bullet';
  if (/HDW|turret|eyeball|torreta/i.test(t)) return 'torreta';
  return 'domo';
}

/* ---------- las ilustraciones (96 × 72) ---------- */
const sombra = '<ellipse class="s" cx="48" cy="66" rx="30" ry="3.5"/>';
const FIG = {
  domo: () => `${sombra}<path class="c2" d="M20 30h56v6H20z"/><path class="c" d="M22 36h52a26 26 0 0 1-52 0z"/><path class="v" d="M34 37h28a14 14 0 0 1-28 0z"/><circle class="o" cx="48" cy="42" r="6"/><circle class="b" cx="46" cy="40" r="1.6"/><path class="l" d="M27 41c2 8 8 13 14 15"/>`,
  torreta: () => `${sombra}<path class="c2" d="M22 26h52v7H22z"/><path class="c" d="M24 33h48v4a24 24 0 0 1-48 0z"/><circle class="c" cx="48" cy="44" r="15"/><path class="o" d="M36 42h24a12 12 0 0 1-24 0z"/><circle class="v" cx="48" cy="45" r="7"/><circle class="b" cx="46" cy="43" r="1.6"/><circle class="o" cx="38" cy="46" r="1.2"/><circle class="o" cx="58" cy="46" r="1.2"/>`,
  bullet: () => `${sombra}<path class="c2" d="M10 18h8v30h-8z"/><path class="l" d="M18 33h10"/><path class="c" d="M26 26l46-6v26l-46 2a5 5 0 0 1-4-5V31a5 5 0 0 1 4-5z"/><path class="c2" d="M24 23l52-7v6l-52 6z"/><path class="o" d="M72 22h8a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2h-8z"/><circle class="v" cx="77" cy="33" r="6"/><circle class="b" cx="75.4" cy="31.4" r="1.4"/>`,
  ptz: () => `${sombra}<path class="c2" d="M44 4h8v10h-8z"/><path class="c" d="M28 14h40v10a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6z"/><path class="c2" d="M26 30h44v5H26z"/><path class="v" d="M28 35h40a20 20 0 0 1-40 0z"/><circle class="o" cx="48" cy="43" r="6.5"/><circle class="b" cx="46" cy="41" r="1.6"/><circle class="am" cx="62" cy="20" r="1.3"/>`,
  grabador: () => `${sombra}<path class="c" d="M8 24h80v30a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z"/><path class="c2" d="M8 24h80v8H8z"/><path class="o" d="M14 38h30v12H14z"/><path class="l" d="M18 42h22M18 46h22"/><circle class="ok" cx="56" cy="44" r="1.8"/><circle class="ok" cx="62" cy="44" r="1.8"/><circle class="am" cx="68" cy="44" r="1.8"/><circle class="a" cx="80" cy="44" r="3"/>`,
  ap: () => `<ellipse class="s" cx="48" cy="60" rx="30" ry="4"/><ellipse class="c2" cx="48" cy="40" rx="34" ry="13"/><ellipse class="c" cx="48" cy="37" rx="34" ry="13"/><ellipse fill="none" stroke="var(--ov-acento,#0B5FFF)" stroke-width="2" cx="48" cy="37" rx="9" ry="3.4"/><path class="l" d="M36 16a17 17 0 0 1 24 0M40.5 21a10 10 0 0 1 15 0"/>`,
  switch: () => `${sombra}<path class="c" d="M6 26h84v24a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z"/><path class="c2" d="M6 26h84v5H6z"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path class="o" d="M${16 + i * 8} 36h6v5h-6zM${16 + i * 8} 43h6v5h-6z"/>`).join('')}<circle class="ok" cx="${16 + 2 * 8 + 3}" cy="34" r="1"/><circle class="ok" cx="${16 + 5 * 8 + 3}" cy="34" r="1"/><path class="c2" d="M82 36h4v12h-4z"/>`,
  router: () => `${sombra}<path class="l" d="M26 30L20 6M70 30l6-24M48 30V8"/><circle class="c2" cx="20" cy="6" r="2"/><circle class="c2" cx="76" cy="6" r="2"/><circle class="c2" cx="48" cy="8" r="2"/><path class="c" d="M10 30h76v20a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z"/><circle class="ok" cx="22" cy="42" r="1.8"/><circle class="ok" cx="30" cy="42" r="1.8"/><circle class="am" cx="38" cy="42" r="1.8"/><path class="o" d="M54 39h6v6h-6zM62 39h6v6h-6zM70 39h6v6h-6z"/>`,
  impresora: () => `${sombra}<path class="p" d="M28 6h40v22H28z"/><path class="l" d="M34 13h28M34 18h20"/><path class="c" d="M12 24h72v26a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3z"/><path class="c2" d="M22 42h52v12H22z"/><path class="p" d="M28 48h40v14H28z"/><circle class="ok" cx="74" cy="31" r="1.8"/><path class="o" d="M18 30h14v6H18z"/>`,
  nas: () => `${sombra}<path class="c" d="M26 6h44v56a3 3 0 0 1-3 3H29a3 3 0 0 1-3-3z"/><path class="c2" d="M31 12h34v18H31zM31 34h34v18H31z"/><path class="l" d="M36 18h18M36 40h18"/><circle class="ok" cx="60" cy="24" r="1.6"/><circle class="ok" cx="60" cy="46" r="1.6"/><circle class="a" cx="48" cy="58" r="2.4"/>`,
  pc: () => `${sombra}<path class="c" d="M10 6h76v46H10z"/><path class="o" d="M15 11h66v36H15z"/><path fill="url(#ov-pc)" d="M15 11h66v36H15z" opacity=".55"/><path class="c2" d="M40 52h16l3 10H37z"/><path class="c" d="M30 62h36v3H30z"/>`,
  movil: () => `${sombra}<path class="c" d="M34 4h28a4 4 0 0 1 4 4v52a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z"/><path class="o" d="M33 9h30v48H33z"/><path fill="url(#ov-cel)" d="M33 9h30v48H33z" opacity=".5"/><path class="c2" d="M43 6h10v1.5H43z"/>`,
  tablet: () => `${sombra}<path class="c" d="M25 5h46a5 5 0 0 1 5 5v48a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5V10a5 5 0 0 1 5-5z"/><path class="o" d="M24.5 9.5h47v49h-47z"/><path fill="url(#ov-cel)" d="M24.5 9.5h47v49h-47z" opacity=".5"/><circle class="c2" cx="48" cy="7.3" r="1.1"/>`,
  iot: () => `${sombra}<rect class="c" x="22" y="20" width="52" height="36" rx="10"/><circle class="c2" cx="48" cy="38" r="11"/><circle class="a" cx="48" cy="38" r="3.5"/><path class="l" d="M60 14a10 10 0 0 1 6 6M62 9a16 16 0 0 1 9 9"/>`,
  otro: () => `${sombra}<rect class="c" x="18" y="22" width="60" height="32" rx="5"/><path class="c2" d="M18 46h60v8H18z"/><circle class="ok" cx="28" cy="34" r="2"/><path class="l" d="M38 34h30"/><path class="l" d="M42 14a9 9 0 0 1 12 0M45 18a4 4 0 0 1 6 0"/>`
};
/* ---------- los mismos dibujos en chico (24 × 24, para 20–24 px): silueta en currentColor, los huecos en --tc ---------- */
const W = 'fill="currentColor"', H = 'fill="var(--tc)"', S = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"';
const MINI = {
  domo: `<rect x="4" y="7" width="16" height="3" rx="1" ${W}/><path d="M5.5 11h13a6.5 6.5 0 0 1-13 0z" ${W}/><circle cx="12" cy="13.4" r="2.6" ${H}/>`,
  torreta: `<rect x="5" y="5" width="14" height="3" rx="1" ${W}/><circle cx="12" cy="14" r="6" ${W}/><circle cx="12" cy="14.4" r="2.6" ${H}/>`,
  bullet: `<rect x="2.5" y="6" width="3" height="11" rx="1" ${W}/><path d="M5.5 11.5h2" ${S}/><path d="M7.5 9.2 19 7.4v8.4l-11.5.9a1.6 1.6 0 0 1-1.5-1.6v-4.3a1.6 1.6 0 0 1 1.5-1.6z" ${W}/><rect x="19" y="8.4" width="2.6" height="6.4" rx="1" ${W}/><circle cx="16.6" cy="11.6" r="1.7" ${H}/>`,
  ptz: `<rect x="10.5" y="2" width="3" height="3.5" ${W}/><rect x="6" y="5.5" width="12" height="4.5" rx="1.5" ${W}/><path d="M6 11.2h12a6 6 0 0 1-12 0z" ${W}/><circle cx="12" cy="13.6" r="2.4" ${H}/>`,
  grabador: `<rect x="2.5" y="7.5" width="19" height="9" rx="1.6" ${W}/><rect x="4.6" y="11" width="7" height="2.6" rx=".6" ${H}/><circle cx="14.4" cy="12.3" r="1" ${H}/><circle cx="17" cy="12.3" r="1" ${H}/><circle cx="19.4" cy="12.3" r=".9" ${H}/>`,
  ap: `<ellipse cx="12" cy="16" rx="9" ry="3.6" ${W}/><ellipse cx="12" cy="15.6" rx="2.6" ry="1" ${H}/><path d="M7.6 9.2a6.4 6.4 0 0 1 8.8 0M9.9 11.6a3 3 0 0 1 4.2 0" ${S}/>`,
  switch: `<rect x="2" y="7.5" width="20" height="9" rx="1.6" ${W}/><rect x="4.2" y="10.4" width="2.8" height="3.2" rx=".5" ${H}/><rect x="8.2" y="10.4" width="2.8" height="3.2" rx=".5" ${H}/><rect x="12.2" y="10.4" width="2.8" height="3.2" rx=".5" ${H}/><rect x="16.2" y="10.4" width="2.8" height="3.2" rx=".5" ${H}/>`,
  router: `<path d="M7 13 5.4 4.6M17 13l1.6-8.4" ${S}/><rect x="2.5" y="12.5" width="19" height="7" rx="1.8" ${W}/><circle cx="6.5" cy="16" r="1.1" ${H}/><circle cx="9.8" cy="16" r="1.1" ${H}/><rect x="13.4" y="14.9" width="2.4" height="2.2" ${H}/><rect x="16.8" y="14.9" width="2.4" height="2.2" ${H}/>`,
  impresora: `<rect x="7" y="3" width="10" height="5" ${W}/><rect x="3" y="8.6" width="18" height="8.4" rx="1.6" ${W}/><rect x="6.5" y="13.6" width="11" height="2" ${H}/><rect x="7.5" y="15.4" width="9" height="5.6" ${W}/><circle cx="18" cy="11" r=".9" ${H}/>`,
  nas: `<rect x="6" y="2.5" width="12" height="19" rx="1.6" ${W}/><rect x="8.2" y="5" width="7.6" height="5" rx=".6" ${H}/><rect x="8.2" y="11.4" width="7.6" height="5" rx=".6" ${H}/><circle cx="12" cy="19" r=".9" ${H}/>`,
  pc: `<rect x="2.5" y="4" width="19" height="12.5" rx="1.4" ${W}/><rect x="4.4" y="5.9" width="15.2" height="8.7" rx=".4" ${H}/><path d="M9.6 16.5h4.8l.8 3.2H8.8z" ${W}/><rect x="7.4" y="19.4" width="9.2" height="1.6" rx=".8" ${W}/>`,
  movil: `<rect x="7" y="2" width="10" height="20" rx="2.2" ${W}/><rect x="8.5" y="4.6" width="7" height="13.6" rx=".6" ${H}/><rect x="10.6" y="2.9" width="2.8" height=".9" rx=".45" ${H}/>`,
  tablet: `<rect x="4.5" y="2.5" width="15" height="19" rx="2" ${W}/><rect x="6" y="4.6" width="12" height="14.8" rx=".5" ${H}/><circle cx="12" cy="3.55" r=".55" ${H}/>`,
  iot: `<rect x="5" y="7.5" width="14" height="12" rx="3.6" ${W}/><circle cx="12" cy="13.5" r="3" ${H}/><circle cx="12" cy="13.5" r="1.2" ${W}/><path d="M16.4 3.6a5 5 0 0 1 3.2 3.2" ${S}/>`,
  otro: `<rect x="3.5" y="7" width="17" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="7.4" cy="12" r="1.3" fill="currentColor"/><path d="M10.6 12h6.6" ${S}/>`
};
// el color de cada tipo: los hilos de la fibra (TIA-598); sobre amarillo y rosa la silueta va oscura
const TIPOC = { camara: '#0B5FFF', grabador: '#7A4FE0', ap: '#19C6C1', switch: '#18A957', router: '#FF7A1A', impresora: '#8A5A3C', nas: '#8D979F', pc: '#2B3036', movil: '#F58FB6', iot: '#F7C600', otro: '#8D979F' };
// 1.7.2: el celular o la tablet (por el modelo o el nombre: iPad, Galaxy Tab…)
const tablet = e => /ipad|tablet|\btab\b|galaxy ?tab|lenovo ?tab|mediapad|matepad/i.test([e.modelo, e.modeloId, e.nombre].join(' '));
const forma2 = (e, ti) => ti === 'camara' ? forma(e) : ti === 'movil' && tablet(e) ? 'tablet' : ti;
const tipoV = e => e.tipoV || (e.tipo === 'camara' && /grabador|recorder|\b[NDX]VR|HCVR|\bDS-[79]\d{3}/i.test([e.modelo, e.nombre, e.web].join(' ')) ? 'grabador' : e.tipo) || 'otro';
function mini(e) {
  estilos(); const ti = TIPOC[tipoV(e)] ? tipoV(e) : 'otro', k = forma2(e, ti), osc = ti === 'iot' || ti === 'movil';
  return `<span class="ov-t ${ti}${e.yo ? ' yo' : ''}" style="--tc:${TIPOC[ti]}${osc ? ';--tg:#14171A' : ''}" role="img" aria-label="${esc(tr(nombreForma[k] || 'Equipo'))}"><svg viewBox="0 0 24 24"><use href="#ovm-${k}"/></svg></span>`;
}
function figura(e, tipo) {
  estilos(); tipo = tipo || tipoV(e);
  let k = tipo === 'camara' || tipo === 'movil' ? forma2(e, tipo) : tipo === 'grabador' || tipo === 'nas' || tipo === 'ap' || tipo === 'switch' || tipo === 'router' || tipo === 'impresora' || tipo === 'pc' || tipo === 'iot' ? tipo : 'otro';
  return `<svg class="ov-fig" viewBox="0 0 96 72" role="img" aria-label="${esc(tr(nombreForma[k]))}">${FIG[k]()}</svg>`;
}
const nombreForma = { domo: 'Cámara domo', torreta: 'Cámara torreta', bullet: 'Cámara bullet', ptz: 'Cámara PTZ', grabador: 'Grabador', ap: 'Access point de techo', switch: 'Switch', router: 'Router', impresora: 'Impresora', nas: 'Almacenamiento', pc: 'Computadora', movil: 'Celular', tablet: 'Tablet', iot: 'Equipo IoT', otro: 'Equipo' };

/* ---------- la marca escrita con su color: [claro, oscuro] (texto, no su logo) ---------- */
const MARCAS = { hikvision: ['#C8102E', '#FF5A6A'], dahua: ['#D7191C', '#FF6B6B'], ubiquiti: ['#0059D6', '#5C9DFF'], mikrotik: ['#2E3A43', '#A9B7C2'], 'tp-link': ['#127E8A', '#4ACBD6'], cisco: ['#0485B8', '#36B9EC'],
  routerboard: ['#2E3A43', '#A9B7C2'], hp: ['#0073A8', '#33B5E5'], hewlett: ['#0073A8', '#33B5E5'], hpe: ['#01A982', '#2AD2A7'], aruba: ['#E07000', '#FF9A33'], epson: ['#0033A0', '#7896FF'], brother: ['#0D2D8C', '#8EA2EF'], canon: ['#C00000', '#FF6666'], kyocera: ['#B0001E', '#FF5C6E'], ricoh: ['#C4122F', '#FF6378'],
  synology: ['#3D3D3D', '#C7C7C7'], qnap: ['#1B5FAA', '#6FA5E8'], intelbras: ['#00873A', '#3ACB72'], axis: ['#9A7400', '#FFCC33'], uniview: ['#0057B8', '#5D9BEA'], ezviz: ['#D94F00', '#FF8A3D'], imou: ['#D04A02', '#FF8A3D'],
  huawei: ['#C7000B', '#FF5A63'], zte: ['#0070C0', '#4DA6FF'], apple: ['#55555A', '#B8B8BE'], samsung: ['#1428A0', '#7C8CFF'], 'raspberry pi': ['#B5124A', '#F2587E'], espressif: ['#C4211B', '#FF6C63'], dell: ['#006BA8', '#3DB0F0'],
  lenovo: ['#C8102E', '#FF5A6A'], fortinet: ['#D21F26', '#FF6268'], netgear: ['#5F2A7A', '#C08BE0'], 'd-link': ['#007A99', '#33C2E6'], zyxel: ['#0061A8', '#4DA3F0'], grandstream: ['#C21D23', '#FF6268'], yealink: ['#0086C3', '#3FC0F5'],
  zkteco: ['#00843D', '#3ACB72'], sonoff: ['#0070C0', '#4DA6FF'], 'esta compu': ['#0B5FFF', '#8DB2FF'] };
function marca(e) {
  const f = (e.fabV && e.fabV.t) || e.fab || '', n = f.replace(/\s*\(.*\)$/, '').replace(/,? (inc|ltd|co|corp|corporation|technologies|technology|digital|electronics)\.?\b.*$/i, '').trim();
  if (!n || /privada/i.test(n)) return null;
  const k = Object.keys(MARCAS).find(m => new RegExp('(^|[^a-z])' + m + '($|[^a-z])', 'i').test(n));
  return { t: k ? DISP[k] || k.replace(/(^|\s)\w/g, c => c.toUpperCase()) : n.split(/\s+/).slice(0, 2).join(' '), c: k ? MARCAS[k] : null };
}
const DISP = { 'tp-link': 'TP-Link', hpe: 'HPE', hp: 'HP', hewlett: 'HP', zte: 'ZTE', 'd-link': 'D-Link', qnap: 'QNAP', ezviz: 'EZVIZ', zkteco: 'ZKTeco', mikrotik: 'MikroTik', routerboard: 'MikroTik', 'esta compu': 'Esta compu', 'raspberry pi': 'Raspberry Pi' };
const htmlMarca = e => { const m = marca(e); return m ? `<span class="ov-marca" style="${m.c ? `--mc:${m.c[0]};--mcd:${m.c[1]}` : ''}">${esc(m.t === 'Esta compu' ? tr(m.t) : m.t)}</span>` : ''; };

/* ---------- los servicios, como fichas ---------- */
const SERV = [[[80, 8080, 9000, 5000], 'HTTP'], [[443, 8443, 5001], 'HTTPS'], [[554], 'RTSP'], [[22], 'SSH'], [[3389], 'RDP'], [[445, 139], 'SMB'], [[8000], 'SDK Hikvision'], [[37777], 'SDK Dahua'], [[8291], 'Winbox'],
  [[9100, 631], 'Impresión'], [[1883], 'MQTT'], [[23], 'Telnet', 1], [[21], 'FTP', 1], [[5900], 'VNC', 1], [[7547], 'TR-069', 1]];
function chips(e) {
  const P = e.puertos || [], out = [];
  for (const [ps, t, ojo] of SERV) if (ps.some(p => P.includes(p))) out.push({ t: tr(t), ojo: !!ojo });
  if ((e.fuentes || []).includes('onvif')) out.splice(Math.min(out.length, 3), 0, { t: 'ONVIF' });
  if (e.snmp) out.push({ t: 'SNMP' });
  return out;
}
// el nombre corto del servicio de un puerto (para la ficha: «RTSP 554»)
const servicio = p => { for (const [ps, t] of SERV) if (ps.includes(p)) return p === 631 ? 'IPP' : p === 139 ? 'NetBIOS' : tr(t); return ''; };
const inseguroP = p => SERV.some(([ps, , ojo]) => ojo && ps.includes(p));
const htmlChips = (e, max = 6) => { const c = chips(e); return c.slice(0, max).map(x => `<span class="ov-chip${x.ojo ? ' ojo' : ''}">${esc(x.t)}</span>`).join('') + (c.length > max ? `<span class="ov-chip mas">+${c.length - max}</span>` : ''); };

/* ---------- colores de las VLAN: los hilos de la fibra (TIA-598), sin el blanco ni el negro ---------- */
const HILOS = ['#0B5FFF', '#FF7A1A', '#18A957', '#8A5A3C', '#E5383B', '#F7C600', '#7A4FE0', '#F58FB6', '#19C6C1', '#8D979F'];
function colorVLAN(id, lista) { if (!id) return '#59626A'; if (id === 1) return '#8D979F'; const l = (lista || []).map(v => v.id || v).filter(x => x !== 1).sort((a, b) => a - b); const i = l.indexOf(id); return HILOS[(i < 0 ? id : i) % (HILOS.length - 1)]; }

/* ---------- el frente del switch ----------
   op: { vlans, equipos: Map MAC → equipo del escaneo, sel: n de la boca elegida, filtro: id de VLAN } */
function frente(d, op = {}) {
  estilos();
  const bocas = (d.puertos || []).filter(p => !p.lag), cobre = bocas.filter(p => !p.fibra), fibra = bocas.filter(p => p.fibra);
  const W = 26, H = 20, GX = 4, GB = 12, X0 = 96, Y1 = 34, Y2 = Y1 + H + 22, filas = cobre.length > 12 ? 2 : 1;
  const cols = Math.ceil(cobre.length / filas);
  const xCobre = c => X0 + c * (W + GX) + Math.floor(c / 6) * GB, anchoCobre = cols ? xCobre(cols - 1) + W - X0 : 0;
  const SW = 30, SH = 14, colsF = Math.ceil(fibra.length / (fibra.length > 2 ? 2 : 1)), XF = X0 + anchoCobre + (fibra.length ? 22 : 0);
  const ancho = XF + (fibra.length ? colsF * (SW + 6) : 0) + 22, alto = filas === 2 ? Y2 + H + 38 : Y1 + H + 16;
  const vl = op.vlans || d.vlans || [], col = id => colorVLAN(id, vl), sel = op.sel, filtro = op.filtro;
  const led = (x, y, c, on, t) => `<rect class="led${on ? ' on' : ''}" x="${x}" y="${y}" width="5" height="2.6" rx="1" fill="${on ? c : '#3A4148'}"><title>${esc(t)}</title></rect>`;
  const unaBoca = (p, x, y, abajo, sfp) => {
    const w = sfp ? SW : W, h = sfp ? SH : H, arr = p.estado === 'arriba', eqs = (Object.keys(p.macs || {})).map(m => op.equipos && op.equipos.get(m)).filter(Boolean);
    const en = !filtro || p.pvid === filtro || (p.tag || []).includes(filtro), tit = [tr('Boca {n}', { n: p.n }) + ' · ' + p.nombre, p.alias, arr ? tr('Conectada a {v}', { v: p.vel >= 1000 ? p.vel / 1000 + ' Gb/s' : p.vel + ' Mb/s' }) : p.estado === 'apagado' ? tr('Apagada por el administrador') : tr('Sin cable o sin equipo'), p.pvid ? 'VLAN ' + p.pvid : '', (p.tag || []).length ? tr('Etiquetadas: {l}', { l: p.tag.join(', ') }) : '', p.poe === 'da' ? tr('Dando PoE') : '', p.vecino ? `${p.vecino.por}: ${p.vecino.nombre}` : '', eqs.length ? eqs.map(e => e.nombre || e.modelo || e.ip).join(', ') : ''].filter(Boolean).join('\n');
    let g = `<g class="boca${p.estado === 'apagado' ? ' apag' : ''}${sel === p.n ? ' sel' : ''}${en ? ' en' : ''}" data-n="${p.n}" tabindex="0" role="button" aria-label="${esc(tit.replace(/\n/g, '. '))}"><title>${esc(tit)}</title>`;
    // el cable: del color de la VLAN, sale para arriba (fila de arriba) o para abajo
    if (arr && (eqs.length || p.vecino || Object.keys(p.macs || {}).length)) {
      const cc = (p.tag || []).length ? '#C9D0D5' : col(p.pvid), cx = x + w / 2, y0 = abajo ? y + h : y, y1 = abajo ? y0 + 16 : y0 - 16;
      g += `<g class="cable"><path d="M${cx} ${y0}V${y1}" stroke="${cc}" stroke-width="${sfp ? 3 : 5}" stroke-linecap="round"/><rect x="${cx - (sfp ? 4 : 6)}" y="${abajo ? y0 - 1 : y0 - 6}" width="${sfp ? 8 : 12}" height="7" rx="2" fill="${cc}" stroke="rgba(0,0,0,.35)" stroke-width=".6"/></g>`;
    }
    if (sfp) g += `<rect class="hueco" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="#0B0E11" stroke="#59626A" stroke-width="1"/><rect x="${x + 3}" y="${y + 4}" width="${w - 6}" height="${h - 8}" rx="1" fill="#22282E"/>`;
    else g += `<rect class="hueco" x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#0B0E11" stroke="#59626A" stroke-width="1"/><rect x="${x + w / 2 - 4}" y="${abajo ? y : y + h - 4}" width="8" height="4" fill="#1E2328"/><rect x="${x + 5}" y="${abajo ? y + h - 6 : y + 3}" width="${w - 10}" height="2" fill="#B08D3A" opacity=".55"/>`;
    const ly = abajo ? y + h + 1.6 : y - 4.4;
    g += led(x + 1, ly, arr && p.vel < 1000 ? '#F7A600' : '#3ADB86', arr, arr ? tr('Enlace') : tr('Sin enlace'));
    if (!sfp) g += led(x + w - 6, ly, p.poe === 'falla' ? '#FF6467' : '#F7C600', p.poe === 'da' || p.poe === 'falla', p.poe === 'da' ? 'PoE' : p.poe === 'falla' ? tr('Falla de PoE') : tr('Sin PoE'));
    // la VLAN: una raya del color; las troncales, rayada con las que pasan
    const vy = abajo ? y - 5.5 : y + h + 2.5, tags = (p.tag || []);
    g += tags.length ? `<g class="vl">${[p.pvid, ...tags].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 6).map((v, i, a) => `<rect x="${x + i * w / a.length}" y="${vy}" width="${w / a.length}" height="3" fill="${col(v)}"/>`).join('')}</g>` : p.pvid ? `<rect class="vl" x="${x}" y="${vy}" width="${w}" height="3" rx="1" fill="${col(p.pvid)}"/>` : '';
    g += `<text x="${x + w / 2}" y="${abajo ? y + h + 30 : y - 20}" text-anchor="middle">${p.n}</text>`;
    return g + '</g>';
  };
  let s = `<svg class="ov-sw${filtro ? ' filtro' : ''}" viewBox="0 0 ${ancho} ${alto}" role="group" aria-label="${esc(tr('Frente de {x}', { x: d.nombre || d.ip }))}">`;
  s += `<rect x="0" y="8" width="8" height="${alto - 16}" rx="2" fill="#2B3036"/><rect x="${ancho - 8}" y="8" width="8" height="${alto - 16}" rx="2" fill="#2B3036"/><circle cx="4" cy="16" r="1.8" fill="#14171A"/><circle cx="${ancho - 4}" cy="16" r="1.8" fill="#14171A"/><circle cx="4" cy="${alto - 16}" r="1.8" fill="#14171A"/><circle cx="${ancho - 4}" cy="${alto - 16}" r="1.8" fill="#14171A"/>`;
  s += `<rect x="8" y="2" width="${ancho - 16}" height="${alto - 4}" rx="3" fill="#1E2328" stroke="#2E343A"/><rect x="8" y="2" width="${ancho - 16}" height="3" rx="1.5" fill="#2E343A"/>`;
  s += `<text class="tit" x="18" y="${alto / 2 - 4}">${esc((d.nombre || d.ip).slice(0, 12))}</text><text class="sub" x="18" y="${alto / 2 + 8}">${esc((d.modelo || d.marca || '').slice(0, 14))}</text><circle cx="22" cy="${alto / 2 + 20}" r="2.2" fill="#3ADB86"/><text class="sub" x="28" y="${alto / 2 + 23}">${esc(d.ip)}</text>`;
  cobre.forEach((p, i) => { const c = filas === 2 ? Math.floor(i / 2) : i, f = filas === 2 ? i % 2 : 0; s += unaBoca(p, xCobre(c), f ? Y2 : Y1, f === 1, false); });
  fibra.forEach((p, i) => { const dos = fibra.length > 2, c = dos ? Math.floor(i / 2) : i, f = dos ? i % 2 : 0; s += unaBoca(p, XF + c * (SW + 6), (f ? Y2 : Y1) + 3, f === 1, true); });
  return s + '</svg>';
}

const API = { figura, forma, tablet, marca, htmlMarca, chips, htmlChips, colorVLAN, frente, estilos, nombreForma, mini, tipoV, TIPOC, servicio, inseguroP };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else raiz.OndiVisual = API;
})(typeof self !== 'undefined' ? self : this);
