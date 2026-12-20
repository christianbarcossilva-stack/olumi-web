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
   - 1.8: los dibujos con volumen (luz, materiales, sombra, lucecitas del color de la revisión: figura(e, tipo, sem)), las
     formas notebook, Mac y televisor o Chromecast (formaV(e)), y la ficha chica con relieve.
   - servicio(p): el nombre corto del servicio de un puerto (HTTP, RTSP, SDK Dahua…).
   Los textos salen en el idioma elegido si la página tiene OndiIdioma (traducir.js del programa). Sin dependencias; anda sin internet. */
(function (raiz) {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tr = (s, v) => raiz.OndiIdioma ? raiz.OndiIdioma.t(s, v) : v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m) : s;

/* ---------- estilos de los dibujos (una vez por página) ----------
   1.8: los equipos con volumen, con el mismo tratamiento que el ícono de Ondi Scanner (el radar grafito): luz de arriba a la
   izquierda, cantos con brillo, sombra de apoyo, materiales (plástico, metal, vidrio de lente y de pantalla) y lucecitas de
   estado con su halo, del color de la revisión. Todo con degradados (sin filtros), así 1000 dibujos no pesan. Los colores de
   los materiales son variables de CSS: de día plástico blanco y aluminio; de noche grafito, como el ícono. */
const CSS = `.ov-fig,.ov-sw{stroke:none;fill:none}.ov-fig{display:block;width:100%;height:100%;overflow:visible}
:root{--ovc1:#fff;--ovc2:#EEF0F2;--ovc3:#CDD3D8;--ovt1:#fff;--ovt2:#F2F4F5;--ovs1:#DCE1E5;--ovs2:#B6BEC5;--ovm1:#F4F6F7;--ovm2:#CBD1D6;--ovm3:#E5E8EB;--ovm4:#A9B1B8;--ovo1:#454C54;--ovo2:#23282D;--ovo3:#121518;--ovsom:#14171A;--ovsoma:.30;--ovb:rgba(20,23,26,.2);--ovk:rgba(255,255,255,.95)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--ovc1:#5E6770;--ovc2:#3D444B;--ovc3:#262B30;--ovt1:#7D868F;--ovt2:#555D65;--ovs1:#30363C;--ovs2:#1B1F23;--ovm1:#A7B0B8;--ovm2:#6C757D;--ovm3:#8B949C;--ovm4:#4A525A;--ovo1:#3A4148;--ovo2:#1A1E22;--ovo3:#0A0C0E;--ovsom:#000;--ovsoma:.6;--ovb:rgba(0,0,0,.55);--ovk:rgba(255,255,255,.26)}}
:root[data-theme=dark]{--ovc1:#5E6770;--ovc2:#3D444B;--ovc3:#262B30;--ovt1:#7D868F;--ovt2:#555D65;--ovs1:#30363C;--ovs2:#1B1F23;--ovm1:#A7B0B8;--ovm2:#6C757D;--ovm3:#8B949C;--ovm4:#4A525A;--ovo1:#3A4148;--ovo2:#1A1E22;--ovo3:#0A0C0E;--ovsom:#000;--ovsoma:.6;--ovb:rgba(0,0,0,.55);--ovk:rgba(255,255,255,.26)}
.ovg1{stop-color:var(--ovc1)}.ovg2{stop-color:var(--ovc2)}.ovg3{stop-color:var(--ovc3)}.ovgt1{stop-color:var(--ovt1)}.ovgt2{stop-color:var(--ovt2)}.ovgs1{stop-color:var(--ovs1)}.ovgs2{stop-color:var(--ovs2)}
.ovgm1{stop-color:var(--ovm1)}.ovgm2{stop-color:var(--ovm2)}.ovgm3{stop-color:var(--ovm3)}.ovgm4{stop-color:var(--ovm4)}.ovgo1{stop-color:var(--ovo1)}.ovgo2{stop-color:var(--ovo2)}.ovgo3{stop-color:var(--ovo3)}
.ovgsom{stop-color:var(--ovsom);stop-opacity:var(--ovsoma)}.ovgsom0{stop-color:var(--ovsom);stop-opacity:0}
.ov-fig .ob{stroke:var(--ovb);stroke-width:.8;stroke-linejoin:round}.ov-fig .ok{stroke:var(--ovk);stroke-width:1;stroke-linecap:round;fill:none}
.ov-fig .lv{fill:#2BD47A}.ov-fig .la{fill:#FFB020}.ov-fig .lr{fill:#FF4D4F}.ov-fig .lb{fill:#4C9BFF}
.ov-sw{display:block;width:100%;height:auto;overflow:visible}.ov-sw text{stroke:none}.ov-sw .boca{cursor:pointer}.ov-sw .boca:hover .hueco,.ov-sw .boca.sel .hueco{stroke:#8DB2FF;stroke-width:2}
.ov-sw .boca:focus{outline:none}.ov-sw .boca:focus-visible .hueco{stroke:#8DB2FF;stroke-width:2.4}.ov-sw .apag{opacity:.42}.ov-sw text{font:600 8px ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace;fill:#97A1A9}
.ov-sw .tit{font:700 10px -apple-system,"Segoe UI",system-ui,sans-serif;fill:#EEF1F3;letter-spacing:.02em}.ov-sw .sub{font:500 8px -apple-system,"Segoe UI",system-ui,sans-serif;fill:#97A1A9}
.ov-sw .cable{transition:opacity .2s}.ov-sw.filtro .boca:not(.en) .cable,.ov-sw.filtro .boca:not(.en) .vl{opacity:.18}
@media (prefers-reduced-motion:no-preference){.ov-sw .led.on{animation:ov-led 2.6s steps(1) infinite}.ov-sw .boca:nth-child(3n) .led.on{animation-delay:-.7s}.ov-sw .boca:nth-child(4n) .led.on{animation-delay:-1.6s}}
@keyframes ov-led{0%,92%{opacity:1}94%{opacity:.35}96%{opacity:1}98%{opacity:.5}}
.ov-t{--th:color-mix(in srgb,var(--tc) 66%,#000);--tsh:rgba(0,0,0,.32);position:relative;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:5px;flex:none;vertical-align:middle;color:var(--tg,#fff);
  background:radial-gradient(120% 90% at 28% 8%,rgba(255,255,255,.42),rgba(255,255,255,0) 58%),linear-gradient(180deg,color-mix(in srgb,var(--tc) 80%,#fff),var(--tc) 55%,color-mix(in srgb,var(--tc) 80%,#000));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.55),inset 0 -1px 0 rgba(0,0,0,.2),0 1px 2px rgba(20,23,26,.3),0 0 0 .5px rgba(20,23,26,.22)}
.ov-t svg{display:block;width:18px;height:18px;stroke:none;fill:none;overflow:visible}.ov-t .ovm-s{color:var(--tsh);transform:translateY(.9px)}
.ov-t.osc{--tsh:rgba(255,255,255,.45)}.ov-t.yo{box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 0 0 2px var(--ov-acento,#0B5FFF)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .ov-t{box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -1px 0 rgba(0,0,0,.35),0 1px 2px rgba(0,0,0,.6),0 0 0 .5px rgba(255,255,255,.1)}:root:not([data-theme=light]) .ov-t.pc{--tc:#55606A}}
:root[data-theme=dark] .ov-t{box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -1px 0 rgba(0,0,0,.35),0 1px 2px rgba(0,0,0,.6),0 0 0 .5px rgba(255,255,255,.1)}:root[data-theme=dark] .ov-t.pc{--tc:#55606A}`;
// los degradados: lineales de arriba abajo salvo que digan otra cosa; los «ovgX» toman el color del tema
const st = (o, c) => `<stop offset="${o}" class="${c}"/>`, sc = (o, c, a) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`;
const lin = (id, s, x2 = 0, y2 = 1) => `<linearGradient id="ovg-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${s}</linearGradient>`;
const rad = (id, s, cx = .5, cy = .5, r = .5) => `<radialGradient id="ovg-${id}" cx="${cx}" cy="${cy}" r="${r}">${s}</radialGradient>`;
const DEFS = lin('cas', st(0, 'ovg1') + st(.55, 'ovg2') + st(1, 'ovg3')) + lin('top', st(0, 'ovgt2') + st(1, 'ovgt1')) + lin('lado', st(0, 'ovgs1') + st(1, 'ovgs2'))
  + lin('tubo', st(0, 'ovg3') + st(.22, 'ovg1') + st(.5, 'ovg2') + st(1, 'ovg3')) + lin('tuboh', st(0, 'ovg3') + st(.3, 'ovg1') + st(.6, 'ovg2') + st(1, 'ovg3'), 1, 0)
  + lin('met', st(0, 'ovgm1') + st(.45, 'ovgm2') + st(.7, 'ovgm3') + st(1, 'ovgm4')) + lin('meth', st(0, 'ovgm4') + st(.25, 'ovgm1') + st(.55, 'ovgm3') + st(1, 'ovgm2'), 1, 0)
  + lin('osc', st(0, 'ovgo1') + st(.5, 'ovgo2') + st(1, 'ovgo3')) + lin('cil', sc(0, '#0E1114') + sc(.35, '#5A636C') + sc(.6, '#2A3036') + sc(1, '#0B0D10'), 1, 0)
  + rad('esf', st(0, 'ovg1') + st(.6, 'ovg2') + st(1, 'ovg3'), .36, .3, .75) + rad('plato', st(0, 'ovgt1') + st(.7, 'ovg2') + st(1, 'ovg3'), .4, .3, .8)
  + rad('lente', sc(0, '#8FB4D8') + sc(.28, '#2C4560') + sc(.7, '#0A1118') + sc(1, '#000'), .38, .32, .7) + rad('burbuja', sc(0, '#3A4654', .9) + sc(.6, '#151B22', .94) + sc(1, '#06080A', .97), .45, .25, .85)
  + lin('pan', sc(0, '#1F3147') + sc(1, '#070B10'), 1, 1) + lin('fondo', sc(0, '#2F7BFF') + sc(.55, '#0B5FFF', .85) + sc(1, '#19C6C1', .7), 1, 1) + lin('fondo2', sc(0, '#7A4FE0') + sc(.5, '#0B5FFF', .9) + sc(1, '#19C6C1', .75), .6, 1)
  + lin('brillo', sc(0, '#fff', .38) + sc(.5, '#fff', .08) + sc(.51, '#fff', 0), 1, 1) + lin('papel', sc(0, '#fff') + sc(1, '#E4E8EC')) + lin('ondas', sc(0, '#19C6C1') + sc(1, '#0B5FFF'), 1, 0)
  + rad('som', st(0, 'ovgsom') + st(1, 'ovgsom0')) + [['v', '#2BD47A'], ['a', '#FFB020'], ['r', '#FF4D4F'], ['b', '#4C9BFF']].map(([k, c]) => rad('l' + k, sc(0, c, .75) + sc(1, c, 0))).join('');
// los estilos y los degradados, una sola vez por página (un svg escondido con los <defs> que usan todos los dibujos)
function estilos() {
  if (typeof document === 'undefined' || document.getElementById('ov-estilos')) return;
  const s = document.createElement('style'); s.id = 'ov-estilos'; s.textContent = CSS; document.head.appendChild(s);
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); d.setAttribute('aria-hidden', 'true'); d.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  d.innerHTML = '<defs>' + DEFS + Object.keys(MINI).map(k => `<symbol id="ovm-${k}" viewBox="0 0 24 24" overflow="visible">${MINI[k]}</symbol>`).join('') + '</defs>';
  (document.body || document.documentElement).appendChild(d);
  // al cambiar de tema, los navegadores no siempre repintan los degradados (sus colores vienen de variables): se rearman
  const rearmar = () => { d.innerHTML = d.innerHTML; };
  if (window.MutationObserver) new MutationObserver(rearmar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', rearmar);
}

/* ---------- la forma de una cámara por su modelo ----------
   Hikvision DS-2CD2xyz: x 0/2/6 bullet, 1/5/7 domo, 3 torreta; DS-2DE/2DF PTZ. Dahua IPC-HFW bullet, HDW torreta,
   HDBW domo, SD PTZ. Si no se sabe: domo (lo más común en interiores). */
function forma(e) {
  const t = [e.modelo, e.nombre, e.web].filter(Boolean).join(' ');
  if (/\bDS-2D[EF]|\bSD\d|\bPTZ\b|speed ?dome|\bP\d{3}\b/i.test(t)) return 'ptz';
  if (/DS-2CD\d?T\d/i.test(t)) return 'bullet';   // 1.8: «T» en Hikvision es bullet (DS-2CD2T47G2)
  let m = /DS-2CD2(\d)/i.exec(t); if (m) return { 0: 'bullet', 2: 'bullet', 6: 'bullet', 3: 'torreta', 1: 'domo', 5: 'domo', 7: 'domo' }[m[1]] || 'domo';
  if (/HFW|bullet|\bB\d{2}\b|IPC2\d/i.test(t)) return 'bullet';
  if (/HDW|turret|eyeball|torreta/i.test(t)) return 'torreta';
  return 'domo';
}

/* ---------- las ilustraciones (96 × 72), con volumen ----------
   Piezas: som (sombra de apoyo), caja (frente + tapa en perspectiva, vista un poco de arriba), luz (lucecita con halo),
   boca (RJ45), vidrio (lente con su reflejo), pantalla (vidrio con fondo y reflejo). s = color de la luz de estado. */
const som = (cx, cy, rx, ry = 4) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#ovg-som)"/>`;
const caja = (x, y, w, h, p, d, r = 2, f = 'cas', t = 'top') => `<path class="ob" d="M${x + .5} ${y}L${x + d} ${y - p}H${x + w - d}L${x + w - .5} ${y}Z" fill="url(#ovg-${t})"/>`
  + `<rect class="ob" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#ovg-${f})"/><path class="ok" d="M${x + d + 1} ${y - p + .6}H${x + w - d - 1}"/><path class="ok" d="M${x + r} ${y + .7}H${x + w - r}" opacity=".7"/>`;
const luz = (x, y, s, r = 1.3) => `<circle cx="${x}" cy="${y}" r="${(r * 3.2).toFixed(1)}" fill="url(#ovg-l${s})"/><circle class="l${s}" cx="${x}" cy="${y}" r="${r}"/><circle cx="${(x - r * .35).toFixed(2)}" cy="${(y - r * .35).toFixed(2)}" r="${(r * .38).toFixed(2)}" fill="#fff" opacity=".85"/>`;
const boca = (x, y, w = 6.4, h = 5.2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".8" fill="#07090B"/><rect x="${x + .9}" y="${y + h - 1.6}" width="${w - 1.8}" height="1" fill="#2E353C"/><path d="M${x + 1.2} ${y + 1}H${x + w - 1.2}" stroke="#C9A54A" stroke-width=".7" opacity=".7"/>`;
const vidrio = (cx, cy, r, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry || r}" fill="url(#ovg-lente)"/><ellipse cx="${cx - r * .32}" cy="${cy - (ry || r) * .36}" rx="${r * .3}" ry="${(ry || r) * .2}" fill="#fff" opacity=".75"/><circle cx="${cx + r * .3}" cy="${cy + (ry || r) * .3}" r="${r * .12}" fill="#9CC8FF" opacity=".6"/>`;
const pantalla = (x, y, w, h, r = 1, f = 'fondo') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#ovg-pan)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#ovg-${f})" opacity=".8"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#ovg-brillo)"/>`;
const FIG = {
  router: s => `${som(48, 62, 38)}${[[22, -14], [48, 0], [74, 14]].map(([x, a]) => `<g transform="translate(${x} 31) rotate(${a})"><rect x="-2.5" y="-25" width="5" height="26" rx="2.5" fill="url(#ovg-cil)"/><path d="M-.8 -23v20" stroke="#fff" stroke-opacity=".22" stroke-width=".8" stroke-linecap="round"/></g><ellipse cx="${x}" cy="31" rx="4" ry="2" fill="url(#ovg-osc)"/>`).join('')}
    ${caja(10, 38, 76, 16, 9, 7, 3)}<path d="M30 32.5h36M28 35h40" stroke="var(--ovb)" stroke-width="1.1" stroke-dasharray="2.2 1.6" opacity=".8"/>${luz(19, 46, s)}${luz(26, 46, 'b')}${luz(33, 46, 'v')}${luz(40, 46, 'v', 1.1)}${boca(56, 43.5)}${boca(64, 43.5)}${boca(72, 43.5)}`,
  switch: s => `${som(48, 61, 44, 3.6)}<rect class="ob" x="2.5" y="32.5" width="5" height="19" rx="1.2" fill="url(#ovg-met)"/><rect class="ob" x="88.5" y="32.5" width="5" height="19" rx="1.2" fill="url(#ovg-met)"/><circle cx="5" cy="36" r=".9" fill="#14171A"/><circle cx="5" cy="48" r=".9" fill="#14171A"/><circle cx="91" cy="36" r=".9" fill="#14171A"/><circle cx="91" cy="48" r=".9" fill="#14171A"/>
    ${caja(6, 32, 84, 20, 7, 5, 2, 'osc', 'met')}${luz(12, 38, s, 1.1)}${luz(12, 45, 'v', 1)}${[0, 1, 2, 3, 4, 5, 6, 7].map(i => boca(18 + i * 7.3, 36.5, 6, 4.8) + boca(18 + i * 7.3, 43.2, 6, 4.8)).join('')}${[0, 1, 3, 4, 6].map(i => `<rect x="${19 + i * 7.3}" y="34.3" width="1.6" height="1" rx=".4" class="${i === 4 ? 'la' : 'lv'}"/>`).join('')}
    <rect x="78" y="36.5" width="8.5" height="5" rx=".8" fill="url(#ovg-met)"/><rect x="79.2" y="38" width="6.1" height="2" fill="#07090B"/><rect x="78" y="43.2" width="8.5" height="5" rx=".8" fill="url(#ovg-met)"/><rect x="79.2" y="44.7" width="6.1" height="2" fill="#07090B"/>`,
  bullet: s => `${som(52, 62, 34)}<rect class="ob" x="8" y="17" width="11" height="32" rx="3" fill="url(#ovg-cas)"/><path class="ok" d="M10.5 18H16.5"/><circle cx="13.5" cy="21.5" r="1" fill="var(--ovb)"/><circle cx="13.5" cy="44.5" r="1" fill="var(--ovb)"/>
    <path class="ob" d="M19 30h7l6 6-4 4-9-4z" fill="url(#ovg-lado)"/><circle class="ob" cx="30" cy="39" r="4.2" fill="url(#ovg-esf)"/>
    <rect class="ob" x="27" y="24" width="50" height="20" rx="10" fill="url(#ovg-tubo)"/><path class="ok" d="M35 26.3H70" opacity=".8"/>
    <path class="ob" d="M25 23.5C40 17 62 15.5 84 17.5l.3 4.2C62 20 41 21.5 27.5 27z" fill="url(#ovg-top)"/>
    <ellipse cx="77" cy="34" rx="5" ry="10" fill="url(#ovg-osc)"/>${vidrio(78, 34, 3.2, 6.6)}${luz(68, 41, s, .9)}`,
  domo: s => `${som(48, 64, 30, 3.5)}<path class="ob" d="M15 18.5a33 6.5 0 0 1 66 0v6a33 7.5 0 0 1-66 0z" fill="url(#ovg-tubo)"/><path class="ok" d="M18 20.2a30 5 0 0 0 60 0" opacity=".6"/>
    <path d="M23 26h50a25 25 0 0 1-50 0z" fill="url(#ovg-burbuja)"/><circle cx="48" cy="36" r="9.5" fill="url(#ovg-osc)"/>${vidrio(48, 37, 4.8)}
    <path d="M28.5 31c1.5 8 6.5 14.5 14 17.5" stroke="#fff" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M64 30.5c.6 3 0 6-1.4 8.6" stroke="#fff" stroke-opacity=".25" stroke-width="1.4" stroke-linecap="round" fill="none"/>
    <path d="M23 26h50" stroke="var(--ovb)" stroke-width="1"/>${luz(72, 24, s, .9)}`,
  torreta: s => `${som(48, 64, 26, 3.5)}<path class="ob" d="M19 15a29 5.5 0 0 1 58 0v6a29 6.5 0 0 1-58 0z" fill="url(#ovg-tubo)"/><path class="ok" d="M22 16.5a26 4.4 0 0 0 52 0" opacity=".6"/>
    <path class="ob" d="M40 24h16v6H40z" fill="url(#ovg-lado)"/><circle class="ob" cx="48" cy="42" r="18" fill="url(#ovg-esf)"/><path class="ok" d="M36 31a16 16 0 0 1 14-6" opacity=".8"/>
    <circle cx="48" cy="45" r="11" fill="url(#ovg-osc)"/>${vidrio(48, 45, 5.4)}<circle cx="40.3" cy="45" r="1.2" fill="#5A1B1F"/><circle cx="55.7" cy="45" r="1.2" fill="#5A1B1F"/>${luz(70, 20, s, .9)}`,
  ptz: s => `${som(48, 66, 26, 3)}<rect class="ob" x="43" y="1" width="10" height="11" rx="1.5" fill="url(#ovg-tuboh)"/><path class="ob" d="M27 11h42a5 5 0 0 1 5 5v11H22V16a5 5 0 0 1 5-5z" fill="url(#ovg-tubo)"/><path class="ok" d="M28 12.6h40"/>
    <rect class="ob" x="21" y="27" width="54" height="5" rx="1.5" fill="url(#ovg-lado)"/><path d="M24 32h48a24 24 0 0 1-48 0z" fill="url(#ovg-burbuja)"/><rect x="38" y="35" width="20" height="16" rx="5" fill="url(#ovg-osc)"/>${vidrio(48, 43, 5)}
    <path d="M29 37c1.4 7 5.6 12.6 11.6 15.6" stroke="#fff" stroke-opacity=".42" stroke-width="2.2" stroke-linecap="round" fill="none"/>${luz(66, 20, s, 1)}`,
  grabador: s => `${som(48, 61, 42)}${caja(8, 34, 80, 18, 10, 6, 2.5)}<path d="M26 27.5h44M24 30.5h48" stroke="var(--ovb)" stroke-width="1.1" stroke-dasharray="1.6 1.4" opacity=".8"/>
    <rect x="13" y="37.5" width="46" height="10.5" rx="1.6" fill="url(#ovg-osc)"/><rect x="13" y="37.5" width="46" height="10.5" rx="1.6" fill="url(#ovg-brillo)" opacity=".6"/>${[0, 1, 2, 3].map(i => `<rect x="${17 + i * 9}" y="44.3" width="6" height="1.3" rx=".6" class="${i < 3 ? 'lv' : 'lb'}" opacity="${i < 3 ? .95 : .7}"/>`).join('')}
    <circle cx="20" cy="40.7" r="1.1" class="lr"/><path d="M23 40.7h10" stroke="#5E6A75" stroke-width="1" stroke-linecap="round"/>${luz(66, 43, s)}${luz(73, 43, 'v')}${luz(80, 43, 'b')}`,
  ap: s => `${som(48, 60, 30, 3.5)}<path d="M33 15a21 21 0 0 1 30 0M38.5 21a12.5 12.5 0 0 1 19 0" stroke="url(#ovg-ondas)" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    <ellipse class="ob" cx="48" cy="41" rx="35" ry="12" fill="url(#ovg-lado)"/><ellipse class="ob" cx="48" cy="37.5" rx="35" ry="11.5" fill="url(#ovg-plato)"/><path class="ok" d="M22 31.5a34 10 0 0 1 52 0" opacity=".9"/>
    <ellipse cx="48" cy="37.5" rx="13" ry="4.6" fill="url(#ovg-l${s})"/><ellipse cx="48" cy="37.5" rx="9.5" ry="3.3" fill="none" stroke="${LC[s]}" stroke-width="1.6"/>`,
  movil: () => `${som(50, 66, 20, 2.6)}<rect x="34.5" y="5.5" width="30" height="58" rx="6.5" fill="url(#ovg-lado)"/><rect class="ob" x="32" y="4" width="30" height="58" rx="6.5" fill="url(#ovg-meth)"/>
    ${pantalla(33.8, 5.8, 26.4, 54.4, 5, 'fondo2')}<rect x="42.5" y="8.4" width="9" height="2.8" rx="1.4" fill="#05070A"/><path d="M36 9.5a4 4 0 0 1 3-2.4" stroke="#fff" stroke-opacity=".5" stroke-width=".8" fill="none"/>`,
  tablet: () => `${som(48, 66, 30, 2.8)}<rect x="22.5" y="6.5" width="54" height="56" rx="6" fill="url(#ovg-lado)"/><rect class="ob" x="20" y="5" width="54" height="56" rx="6" fill="url(#ovg-meth)"/>
    ${pantalla(23, 8, 48, 50, 3.4, 'fondo2')}<circle cx="47" cy="6.5" r=".8" fill="#05070A"/>`,
  pc: s => `${som(44, 63, 40, 3.6)}<path class="ob" d="M34 45h12l2 12H32z" fill="url(#ovg-meth)"/><rect class="ob" x="26" y="56" width="28" height="4.5" rx="2" fill="url(#ovg-met)"/><path class="ok" d="M28 56.6h24"/>
    <rect x="7.5" y="5.5" width="62" height="42" rx="3" fill="url(#ovg-lado)"/><rect class="ob" x="6" y="4" width="62" height="42" rx="3" fill="url(#ovg-osc)"/>${pantalla(8.5, 6.5, 57, 33.5)}${luz(37, 43, s, .8)}
    ${caja(72, 20, 19, 42, 5, 2, 2)}<rect x="75" y="24" width="13" height="2" rx="1" fill="var(--ovb)"/>${[0, 1, 2, 3, 4].map(i => `<path d="M76 ${42 + i * 3}h11" stroke="var(--ovb)" stroke-width="1" stroke-linecap="round"/>`).join('')}<circle cx="81.5" cy="32" r="2.4" fill="url(#ovg-met)" class="ob"/>${luz(81.5, 32, 'b', .8)}`,
  notebook: s => `${som(48, 63, 42, 3.6)}<path class="ob" d="M19 48 23 5h50l4 43z" fill="url(#ovg-met)"/><path d="M22 45.5 25.4 8h45.2l3.4 37.5z" fill="#06080A"/>
    <path d="M23.4 44.2 26.6 9.3h42.8l3.2 34.9z" fill="url(#ovg-pan)"/><path d="M23.4 44.2 26.6 9.3h42.8l3.2 34.9z" fill="url(#ovg-fondo)" opacity=".8"/><path d="M23.4 44.2 26.6 9.3h42.8l3.2 34.9z" fill="url(#ovg-brillo)"/>
    <path class="ob" d="M19 48h58l11 12H8z" fill="url(#ovg-top)"/><path d="M23.5 50h49l3.5 5H20z" fill="var(--ovb)" opacity=".75"/>${[0, 1, 2].map(i => `<path d="M${23 - i * 1.2} ${51.4 + i * 1.3}h${50 + i * 2.4}" stroke="var(--ovk)" stroke-width=".5" stroke-dasharray="2.6 .9" opacity=".7"/>`).join('')}
    <path d="M40 56.5h16l.8 2.8H39.2z" fill="var(--ovb)" opacity=".45"/><rect class="ob" x="8" y="60" width="80" height="2.6" rx="1.3" fill="url(#ovg-lado)"/>${luz(83, 58.2, s, .7)}`,
  mac: s => `${som(48, 64, 26, 3.2)}<path class="ob" d="M38 46h20l3 15H35z" fill="url(#ovg-meth)"/><rect class="ob" x="31" y="60" width="34" height="3" rx="1.5" fill="url(#ovg-met)"/>
    <rect class="ob" x="7" y="3" width="82" height="50" rx="3.5" fill="url(#ovg-met)"/><path class="ok" d="M10 3.7h76"/><rect x="9" y="5" width="78" height="38" rx="2" fill="#06080A"/>${pantalla(11, 7, 74, 34, 1, 'fondo2')}<circle cx="48" cy="6" r=".6" fill="#2A3036"/>${luz(84, 48.5, s, .7)}`,
  impresora: s => `${som(48, 62, 40)}<path class="ob" d="M31 4h34l3 22H28z" fill="url(#ovg-papel)"/>${[0, 1, 2, 3].map(i => `<path d="M${35 - i * .3} ${9 + i * 3.6}h${i === 3 ? 14 : 26}" stroke="#AEB6BD" stroke-width="1.1" stroke-linecap="round"/>`).join('')}
    ${caja(12, 30, 72, 24, 8, 5, 3)}<rect x="22" y="35.5" width="44" height="3" rx="1.5" fill="url(#ovg-osc)"/><path class="ob" d="M25 37.5h38l2.5 20h-43z" fill="url(#ovg-papel)"/><path d="M25 37.5h38l.4 3H24.6z" fill="#000" opacity=".12"/>
    ${[0, 1, 2].map(i => `<path d="M${29 - i * .4} ${44 + i * 3.6}h${i === 2 ? 16 : 30}" stroke="#AEB6BD" stroke-width="1.1" stroke-linecap="round"/>`).join('')}${pantalla(69, 34, 11, 6, 1)}${luz(74.5, 46, s)}`,
  nas: s => `${som(48, 65, 26, 3.4)}${caja(26, 12, 44, 51, 6, 3, 3, 'osc', 'met')}${[16, 35].map(y => `<rect x="30" y="${y}" width="36" height="16" rx="1.6" fill="url(#ovg-lado)" opacity=".5"/><rect x="30" y="${y}" width="36" height="16" rx="1.6" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".8"/>
    ${[0, 1, 2, 3].map(i => `<path d="M33 ${y + 4 + i * 2.6}h20" stroke="#000" stroke-opacity=".45" stroke-width="1"/>`).join('')}${luz(61.5, y + 4.5, 'v', .9)}`).join('')}${luz(34, 57, s)}<circle class="ob" cx="61" cy="57" r="2.8" fill="url(#ovg-met)"/><circle cx="61" cy="57" r="1.6" fill="none" stroke="#4C9BFF" stroke-width=".9"/>`,
  iot: s => `${som(48, 61, 26, 3.4)}<path d="M62 14a11 11 0 0 1 7.5 7.5M64.5 7.5a18 18 0 0 1 12 12" stroke="#F7C600" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    <path class="ob" d="M24 36v13a24 8 0 0 0 48 0V36z" fill="url(#ovg-tubo)"/><ellipse class="ob" cx="48" cy="36" rx="24" ry="8" fill="url(#ovg-plato)"/><path class="ok" d="M28 33a22 6 0 0 1 40 0" opacity=".9"/>
    <ellipse cx="48" cy="35.5" rx="10.5" ry="3.8" fill="url(#ovg-l${s})"/><ellipse cx="48" cy="35" rx="7.5" ry="2.8" fill="url(#ovg-esf)" stroke="var(--ovb)" stroke-width=".6"/><ellipse cx="46" cy="34" rx="2.4" ry=".9" fill="#fff" opacity=".8"/>`,
  tv: s => `${som(46, 63, 40, 3.2)}<path class="ob" d="M20 54l-3 7h7l2-7zM72 54l3 7h-7l-2-7z" fill="url(#ovg-met)"/><rect x="5.5" y="7.5" width="81" height="48" rx="2" fill="url(#ovg-lado)"/>
    <rect class="ob" x="4" y="6" width="81" height="48" rx="2" fill="url(#ovg-osc)"/>${pantalla(5.4, 7.4, 78.2, 45.2, 1)}${luz(44.5, 53.2, s, .55)}
    <path d="M78 54c2 3 5 4 8 4" stroke="#2A3036" stroke-width="1.2" fill="none"/><path class="ob" d="M80 58.5v2a7 2.4 0 0 0 14 0v-2z" fill="url(#ovg-lado)"/><ellipse class="ob" cx="87" cy="58.5" rx="7" ry="2.4" fill="url(#ovg-plato)"/>`,
  otro: s => `${som(48, 61, 34)}<path d="M41 15a10 10 0 0 1 14 0M44.5 19.5a5 5 0 0 1 7 0" stroke="var(--ovm4)" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    ${caja(18, 32, 60, 22, 8, 5, 3)}${luz(26, 43, s)}${luz(33, 43, 'v', 1.1)}<path d="M38 43h8" stroke="var(--ovb)" stroke-width="1.4" stroke-linecap="round"/>${boca(55, 40)}${boca(63, 40)}`
};
const LC = { v: '#2BD47A', a: '#FFB020', r: '#FF4D4F', b: '#4C9BFF' };
/* ---------- los mismos dibujos en chico (24 × 24, para 20–24 px): silueta en currentColor, los huecos en --th (el color del
   tipo, más oscuro: se ven hundidos); la ficha tiene relieve y la silueta su sombrita (dos <use>, sin filtros) ---------- */
const W = 'fill="currentColor"', H = 'style="fill:var(--th)"', S = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"';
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
  pc: `<rect x="1.5" y="4.5" width="14.5" height="10.5" rx="1.2" ${W}/><rect x="3" y="6" width="11.5" height="7.2" rx=".3" ${H}/><path d="M7 15h3.5l.7 3H6.3z" ${W}/><rect x="5" y="18" width="7.5" height="1.6" rx=".8" ${W}/><rect x="17.5" y="5.5" width="5" height="14" rx="1" ${W}/><circle cx="20" cy="9" r=".9" ${H}/><rect x="18.6" y="13" width="2.8" height=".9" ${H}/>`,
  notebook: `<path d="M5 4.5h14l.6 10.5H4.4z" ${W}/><path d="M6.4 6h11.2l.4 7.6H6z" ${H}/><path d="M2 16h20l-1.6 3H3.6z" ${W}/>`,
  mac: `<rect x="2.5" y="3" width="19" height="13.5" rx="1.4" ${W}/><rect x="3.9" y="4.4" width="16.2" height="8.6" rx=".3" ${H}/><path d="M9.8 16.5h4.4l.9 3.6H8.9z" ${W}/><rect x="7.6" y="19.8" width="8.8" height="1.4" rx=".7" ${W}/>`,
  movil: `<rect x="7" y="2" width="10" height="20" rx="2.2" ${W}/><rect x="8.5" y="4.6" width="7" height="13.6" rx=".6" ${H}/><rect x="10.6" y="2.9" width="2.8" height=".9" rx=".45" ${H}/>`,
  tablet: `<rect x="4.5" y="2.5" width="15" height="19" rx="2" ${W}/><rect x="6" y="4.6" width="12" height="14.8" rx=".5" ${H}/><circle cx="12" cy="3.55" r=".55" ${H}/>`,
  iot: `<rect x="5" y="7.5" width="14" height="12" rx="3.6" ${W}/><circle cx="12" cy="13.5" r="3" ${H}/><circle cx="12" cy="13.5" r="1.2" ${W}/><path d="M16.4 3.6a5 5 0 0 1 3.2 3.2" ${S}/>`,
  tv: `<rect x="2" y="4" width="20" height="13" rx="1.2" ${W}/><rect x="3.4" y="5.4" width="17.2" height="10.2" rx=".3" ${H}/><path d="M6.5 17.2 5.6 20M17.5 17.2l.9 2.8" ${S}/>`,
  otro: `<rect x="3.5" y="7" width="17" height="10" rx="2" ${W}/><circle cx="7.4" cy="12" r="1.3" ${H}/><path d="M10.6 12h6.6" stroke-width="1.7" stroke-linecap="round" style="stroke:var(--th)"/>`
};
// el color de cada tipo: los hilos de la fibra (TIA-598); sobre amarillo y rosa la silueta va oscura
const TIPOC = { camara: '#0B5FFF', grabador: '#7A4FE0', ap: '#19C6C1', switch: '#18A957', router: '#FF7A1A', impresora: '#8A5A3C', nas: '#8D979F', pc: '#2B3036', movil: '#F58FB6', iot: '#F7C600', otro: '#8D979F' };
// 1.7.2: el celular o la tablet (por el modelo o el nombre: iPad, Galaxy Tab…)
const tablet = e => /ipad|tablet|\btab\b|galaxy ?tab|lenovo ?tab|mediapad|matepad/i.test([e.modelo, e.modeloId, e.nombre].join(' '));
// 1.8: la compu que es notebook o una Mac, y el IoT que es un televisor o un Chromecast (por el modelo, el nombre y Bonjour)
const notebook = e => /macbook|laptop|notebook|portátil|thinkpad|ideapad|latitude|inspiron|vostro|xps|elitebook|probook|zbook|pavilion|vivobook|zenbook|aspire|swift|chromebook|surface ?(laptop|book|pro)|\bnb-/i.test([e.modelo, e.modeloId, e.nombre].join(' '));
const mac = e => /^(i?mac|macmini|macpro|mac\d)/i.test(e.modeloId || e.modelo || '') || /\bimac\b|mac ?mini|mac ?studio|mac ?pro\b/i.test([e.modelo, e.nombre].join(' '));
const tv = e => (e.bonjour || []).some(b => /_googlecast|_androidtvremote|_airplay|_amzn-wplay/.test(b)) || /chromecast|apple ?tv|appletv|\btv\b|televisor|bravia|roku|fire ?tv|google ?tv|smart ?tv/i.test([e.modelo, e.modeloId, e.nombre].join(' '));
const forma2 = (e, ti) => ti === 'camara' ? forma(e) : ti === 'movil' ? (tablet(e) ? 'tablet' : 'movil') : ti === 'pc' ? (notebook(e) ? 'notebook' : mac(e) ? 'mac' : 'pc') : ti === 'iot' && tv(e) ? 'tv' : ti;
const tipoV = e => e.tipoV || (e.tipo === 'camara' && /grabador|recorder|\b[NDX]VR|HCVR|\bDS-[79]\d{3}/i.test([e.modelo, e.nombre, e.web].join(' ')) ? 'grabador' : e.tipo) || 'otro';
// la forma que se dibuja (domo, bullet, notebook, tv…)
const formaV = (e, tipo) => { const ti = tipo || tipoV(e); return TIPOC[ti] ? forma2(e, ti) : 'otro'; };
function mini(e) {
  estilos(); const ti = TIPOC[tipoV(e)] ? tipoV(e) : 'otro', k = forma2(e, ti), osc = ti === 'iot' || ti === 'movil';
  return `<span class="ov-t ${ti}${osc ? ' osc' : ''}${e.yo ? ' yo' : ''}" style="--tc:${TIPOC[ti]}${osc ? ';--tg:#14171A' : ''}" role="img" aria-label="${esc(tr(nombreForma[k] || 'Equipo'))}"><svg viewBox="0 0 24 24"><use class="ovm-s" href="#ovm-${k}"/><use href="#ovm-${k}"/></svg></span>`;
}
// s: la luz de estado con el color de la revisión (v bien, a para revisar, r crítico); sin s, verde
function figura(e, tipo, s) {
  estilos(); const k = formaV(e, tipo); s = { v: 'v', a: 'a', r: 'r' }[s] || 'v';
  return `<svg class="ov-fig" viewBox="0 0 96 72" role="img" aria-label="${esc(tr(nombreForma[k]))}">${FIG[k](s)}</svg>`;
}
const nombreForma = { domo: 'Cámara domo', torreta: 'Cámara torreta', bullet: 'Cámara bullet', ptz: 'Cámara PTZ', grabador: 'Grabador', ap: 'Access point de techo', switch: 'Switch', router: 'Router', impresora: 'Impresora', nas: 'Almacenamiento', pc: 'Computadora', notebook: 'Notebook', mac: 'Mac', movil: 'Celular', tablet: 'Tablet', iot: 'Equipo IoT', tv: 'Televisor o Chromecast', otro: 'Equipo' };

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

const API = { figura, forma, formaV, tablet, marca, htmlMarca, chips, htmlChips, colorVLAN, frente, estilos, nombreForma, mini, tipoV, TIPOC, servicio, inseguroP };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else raiz.OndiVisual = API;
})(typeof self !== 'undefined' ? self : this);
