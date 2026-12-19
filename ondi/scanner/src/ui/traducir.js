/* Ondi Scanner · idiomas (1.6.1). La pantalla está escrita en español; el programa mete en la página el idioma elegido en
   esta compu y su diccionario (window.__ondi = { idioma, sistema, elegir, dic }), así no hay que esperar nada.
   - t('texto', { n: 3 }): la traducción (la clave es el texto en español; {n}, {ip}… se reemplazan).
   - tS(texto): lo que manda el programa (errores, avisos): también reconoce las claves con {…} como patrones.
   - traducirDOM(nodo): los textos fijos del HTML y sus placeholder, title y aria-label.
   - bienvenida(): la primera vez, elegir el idioma (con el del sistema marcado). selector(): el panel del globo.
   - num(x), fecha(d): números y fechas en el formato del idioma, la hora siempre en 24 h. */
(function (raiz) {
'use strict';
const O = raiz.__ondi || {}, L = O.idioma || 'es', DIC = O.dic || {};
const LISTA = [['es', 'Español'], ['en', 'English'], ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['ru', 'Русский'], ['zh-CN', '简体中文'], ['ja', '日本語'], ['ko', '한국어'], ['ar', 'العربية'], ['hi', 'हिन्दी'], ['tr', 'Türkçe'], ['pl', 'Polski'], ['id', 'Bahasa Indonesia'], ['vi', 'Tiếng Việt']];
const LOC = { es: 'es-UY', en: 'en-GB', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', ru: 'ru-RU', 'zh-CN': 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', ar: 'ar-u-nu-latn', hi: 'hi-IN-u-nu-latn', tr: 'tr-TR', pl: 'pl-PL', id: 'id-ID', vi: 'vi-VN' };
const FALTAN = new Set();
const pon = (x, v) => v ? x.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m) : x;
// no se traducen: las siglas (IP, MAC, SHA-256…), las marcas y los nombres de protocolos
const SIGLA = /^[A-Z0-9][A-Z0-9 .\-·/+()]*$/, MARCA = /^(Ondi( Scanner| web)?|SDK Hikvision|SDK Dahua|Winbox|Telnet|NetBIOS)$/;
function t(s, v) { let x = DIC[s]; if (x == null) { if (L !== 'es' && !SIGLA.test(s) && !MARCA.test(s)) FALTAN.add(s); x = s; } return pon(x, v); }
let PAT = null;
function tS(s) {
  s = String(s == null ? '' : s); if (L === 'es' || !s) return s; if (DIC[s] != null) return DIC[s];
  if (!PAT) PAT = Object.keys(DIC).filter(k => /\{\w+\}/.test(k)).map(k => { const n = []; const re = new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\w+)\\?\}/g, (m, x) => { n.push(x); return '(.+?)'; }) + '$'); return [re, n, DIC[k]]; });
  for (const [re, n, tr] of PAT) { const m = re.exec(s); if (m) { const v = {}; n.forEach((k, i) => { v[k] = m[i + 1]; }); return pon(tr, v); } }
  FALTAN.add(s); return s;
}
const ATR = ['placeholder', 'title', 'aria-label'], NO = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']), norm = s => s.replace(/\s+/g, ' ').trim();
function traducirDOM(r) {
  if (L === 'es' || !r) return;
  r.querySelectorAll('[data-th]').forEach(x => { x.innerHTML = t(norm(x.innerHTML)); x.setAttribute('data-noi18n', ''); });   // párrafos con negritas: se traducen enteros
  const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n = r;
  do {
    if (n.nodeType === 1) { if (n.closest('[data-noi18n]')) continue; for (const a of ATR) { const v = n.getAttribute(a); if (v && /[a-záéíóúñ]/i.test(v)) n.setAttribute(a, t(norm(v))); } }
    else if (n.nodeType === 3 && n.parentElement && !NO.has(n.parentElement.tagName) && !n.parentElement.closest('[data-noi18n]') && /[A-Za-zÁÉÍÓÚáéíóúñ¿¡]{2}/.test(n.nodeValue)) {
      const v = n.nodeValue, k = norm(v); if (DIC[k] == null && /^(· )?(Ondi|Unity Tech|Ondi web|Ondi Scanner)$/.test(k)) continue; n.nodeValue = v.match(/^\s*/)[0] + t(k) + v.match(/\s*$/)[0]; }
  } while ((n = w.nextNode()));
  if (document.title) document.title = t(document.title);
}
const num = (x, d = 0) => Number(x).toLocaleString(LOC[L] || 'es-UY', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const fecha = (d, corta) => { d = d instanceof Date ? d : new Date(d); if (isNaN(d)) return ''; return d.toLocaleString(LOC[L] || 'es-UY', corta ? { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { hourCycle: 'h23' }); };

// ----- elegir el idioma: la bienvenida y el panel del globo -----
// lo poco que dice la bienvenida, en cada idioma (cambia al tocar otro, antes de entrar)
const BIENV = {
  es: ['Elegí el idioma', 'Entrar', 'Lo podés cambiar cuando quieras con el globo de arriba.', 'El de esta compu'],
  en: ['Choose your language', 'Continue', 'You can change it anytime with the globe at the top.', 'This computer’s'],
  pt: ['Escolha o idioma', 'Entrar', 'Você pode mudar quando quiser no globo lá em cima.', 'O deste computador'],
  fr: ['Choisissez la langue', 'Continuer', 'Vous pouvez la changer à tout moment avec le globe en haut.', 'Celle de cet ordinateur'],
  de: ['Sprache wählen', 'Weiter', 'Sie können sie jederzeit über den Globus oben ändern.', 'Die dieses Computers'],
  it: ['Scegli la lingua', 'Continua', 'Puoi cambiarla quando vuoi dal globo in alto.', 'Quella di questo computer'],
  ru: ['Выберите язык', 'Продолжить', 'Его можно сменить в любой момент — значок глобуса вверху.', 'Язык этого компьютера'],
  'zh-CN': ['选择语言', '继续', '随时可以通过顶部的地球图标更改。', '本机语言'],
  ja: ['言語を選択', '続ける', '上の地球アイコンからいつでも変更できます。', 'このコンピューターの言語'],
  ko: ['언어 선택', '계속', '위쪽의 지구본 아이콘에서 언제든지 바꿀 수 있습니다.', '이 컴퓨터의 언어'],
  ar: ['اختر اللغة', 'متابعة', 'يمكنك تغييرها في أي وقت من رمز الكرة الأرضية في الأعلى.', 'لغة هذا الحاسوب'],
  hi: ['भाषा चुनें', 'आगे बढ़ें', 'आप ऊपर दिए ग्लोब से इसे कभी भी बदल सकते हैं।', 'इस कंप्यूटर की भाषा'],
  tr: ['Dili seçin', 'Devam', 'İstediğiniz zaman üstteki küre simgesinden değiştirebilirsiniz.', 'Bu bilgisayarın dili'],
  pl: ['Wybierz język', 'Dalej', 'Możesz go zmienić w każdej chwili, klikając globus u góry.', 'Język tego komputera'],
  id: ['Pilih bahasa', 'Lanjut', 'Anda bisa menggantinya kapan saja lewat ikon globe di atas.', 'Bahasa komputer ini'],
  vi: ['Chọn ngôn ngữ', 'Tiếp tục', 'Bạn có thể đổi bất cứ lúc nào bằng biểu tượng quả địa cầu ở trên.', 'Ngôn ngữ của máy này']
};
const GLOBO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';
const lista = (marcado, sistema) => LISTA.map(([k, n]) => `<button type="button" role="radio" class="id-op" data-idioma="${k}" lang="${k}" dir="${k === 'ar' ? 'rtl' : 'ltr'}" aria-checked="${k === marcado}" tabindex="${k === marcado ? 0 : -1}"><b>${n}</b>${k === sistema ? `<small data-sis>${BIENV[k][3]}</small>` : ''}<i class="id-cod" aria-hidden="true">${k.toUpperCase()}</i></button>`).join('');
async function guardar(k, api) { const r = await api('/api/idioma', { idioma: k }); if (!r.ok) throw new Error('idioma'); location.reload(); }
// flechas en el grupo de idiomas (como un grupo de radios de verdad)
function flechas(g, alElegir) { g.addEventListener('keydown', e => { const b = [...g.querySelectorAll('[data-idioma]')], i = b.indexOf(document.activeElement); if (i < 0) return;
  const cols = Math.max(1, Math.round(g.clientWidth / (b[0].offsetWidth || 1))), rtl = document.documentElement.dir === 'rtl';
  const d = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (!d) return; e.preventDefault();
  const j = Math.min(b.length - 1, Math.max(0, i + d)); b[j].focus(); alElegir(b[j].dataset.idioma); }); }
function bienvenida(api) {
  if (!O.elegir) return false;
  let sel = L; const d = document.createElement('div'); d.className = 'bienv'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'bienv-t'); d.dataset.noi18n = '';
  d.innerHTML = `<div class="bienv-c"><div class="bienv-marca"><img src="icono.svg" alt="" width="56" height="56"><b>Ondi <span>Scanner</span></b></div>
    <h1 id="bienv-t"></h1><div class="id-grilla" role="radiogroup" aria-labelledby="bienv-t">${lista(sel, O.sistema)}</div>
    <div class="bienv-pie"><p class="muted" id="bienv-p"></p><button class="btn pri grande" id="bienv-ir"></button></div></div>`;
  document.body.appendChild(d); document.documentElement.classList.add('con-bienv');
  const pintar = () => { const x = BIENV[sel] || BIENV.en, rtl = sel === 'ar'; d.dir = rtl ? 'rtl' : 'ltr'; d.lang = sel; d.querySelector('#bienv-t').textContent = x[0]; d.querySelector('#bienv-ir').textContent = x[1]; d.querySelector('#bienv-p').textContent = x[2];
    d.querySelectorAll('[data-idioma]').forEach(b => { const on = b.dataset.idioma === sel; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); };
  const elegir = k => { sel = k; pintar(); };
  d.querySelector('.id-grilla').addEventListener('click', e => { const b = e.target.closest('[data-idioma]'); if (b) { elegir(b.dataset.idioma); b.focus(); } });
  d.querySelector('.id-grilla').addEventListener('dblclick', e => { if (e.target.closest('[data-idioma]')) d.querySelector('#bienv-ir').click(); });
  flechas(d.querySelector('.id-grilla'), elegir);
  d.querySelector('#bienv-ir').addEventListener('click', async e => { e.target.disabled = true; try { await guardar(sel, api); } catch (_) { e.target.disabled = false; } });
  pintar(); setTimeout(() => { const b = d.querySelector('[aria-checked="true"]'); if (b) b.focus(); }, 30);
  return true;
}
// el panel del globo (arriba): los mismos idiomas, cada uno escrito en su idioma
function selector(api) {
  const p = document.createElement('div'); p.className = 'pop pop-idioma'; p.id = 'idpop'; p.hidden = true; p.dataset.noi18n = '';
  p.innerHTML = `<b>${t('Idioma')}</b><div class="id-grilla chica" role="radiogroup" aria-label="${t('Idioma')}">${lista(L, O.sistema)}</div>`;
  const g = p.querySelector('.id-grilla'), ir = k => { if (k !== L) guardar(k, api).catch(() => {}); };
  g.addEventListener('click', e => { const b = e.target.closest('[data-idioma]'); if (b) ir(b.dataset.idioma); });
  flechas(g, () => {}); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const b = e.target.closest('[data-idioma]'); if (b) { e.preventDefault(); ir(b.dataset.idioma); } } });
  return p;
}
const nombre = k => (LISTA.find(x => x[0] === k) || [k, k])[1];
raiz.OndiIdioma = { idioma: L, rtl: L === 'ar', t, tS, traducirDOM, num, fecha, bienvenida, selector, nombre, lista: LISTA, globo: GLOBO, faltan: () => [...FALTAN] };
})(typeof self !== 'undefined' ? self : this);
