// El informe de un mes cerrado: las cuentas y el correo. La MISMA cuenta para la pantalla, la vista previa y lo que sale solo el día 1:
// este archivo está dos veces, igual letra por letra (ondi/beta/informe.js y servidor/propio/base/funciones/ondi-informe/informe.js); la prueba servidor/pruebas/ondi-energia lo controla.
const DIA = 864e5, UY = 3 * 36e5;   // hora de Uruguay, sin cambio de horario
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0'), uy = t => new Date(+t - UY);
// «2026-12» → de la primera hora del mes a la primera del siguiente. Sin mes: el último que terminó
export const mesAnterior = (ahora = Date.now()) => { const d = uy(ahora), a = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)); return a.getUTCFullYear() + '-' + p2(a.getUTCMonth() + 1); };
export const limites = mes => { const [y, m] = mes.split('-').map(Number); return [Date.UTC(y, m - 1, 1) + UY, Date.UTC(y, m, 1) + UY]; };
export const nombreMes = mes => { const [y, m] = mes.split('-').map(Number); return MESES[m - 1] + ' de ' + y; };
export const fecha = t => { const d = uy(t); return `${d.getUTCDate()}/${d.getUTCMonth() + 1} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
export const dura = m => m == null ? '—' : m < 60 ? Math.max(1, Math.round(m)) + ' min' : m < 1440 ? Math.floor(m / 60) + ' h ' + Math.floor(m % 60) + ' min' : Math.floor(m / 1440) + ' d ' + Math.floor(m % 1440 / 60) + ' h';
export const pct = p => p == null ? '—' : (p >= 99.995 ? '100' : p.toFixed(2).replace('.', ',')) + ' %';

// alertas: las caídas de equipos (sin incendio ni energía) · equipos: cuántos se miran · cortes: [{ desde, hasta }] o null si no hay UPS
export function cuenta({ alertas, equipos, cortes, mes, ahora = Date.now() }) {
  const [ini, tope] = limites(mes), fin = Math.min(tope, ahora), dias = (fin - ini) / DIA, abre = x => x.estado === 'nueva' || x.estado === 'notificada';
  const C = (alertas || []).filter(x => x.tipo !== 'incendio' && x.tipo !== 'energia').map(x => { const sigue = !x.volvio && abre(x), b = Math.min(fin, +new Date(x.volvio || (sigue ? fin : x.cerrada || x.desde))), a = Math.max(ini, +new Date(x.desde)); return { x, a, b, m: Math.max(0, (b - a) / 6e4), abierta: sigue }; }).filter(o => o.m > 0).sort((p, q) => p.a - q.a);
  const nEq = equipos || new Set(C.map(o => o.x.uid || o.x.equipo)).size, mins = C.reduce((t, o) => t + o.m, 0), disp = nEq && dias > 0 ? Math.max(0, 100 - mins / (nEq * dias * 1440) * 100) : null;
  // lo que se cae junto (menos de 3 minutos entre uno y otro) es una sola interrupción
  const I = []; for (const o of C) { const u = I[I.length - 1]; if (u && o.a - u.ult < 18e4) { u.n++; u.ult = o.a; u.b = Math.max(u.b, o.b); u.sigue = u.sigue || o.abierta; } else I.push({ x: o.x, a: o.a, b: o.b, n: 1, ult: o.a, sigue: o.abierta }); }
  const E = {}; for (const o of C) { const k = o.x.uid || o.x.equipo, e = E[k] = E[k] || { x: o.x, n: 0, m: 0 }; e.n++; e.m += o.m; }
  // dos UPS del mismo lugar ven el mismo corte: se cuenta una vez
  const L = []; for (const c of (cortes || []).map(c => [Math.max(ini, +new Date(c.desde)), Math.min(fin, +new Date(c.hasta || fin))]).filter(c => c[1] > c[0]).sort((p, q) => p[0] - q[0])) { const u = L[L.length - 1]; if (u && c[0] <= u[1] + 12e4) u[1] = Math.max(u[1], c[1]); else L.push(c); }
  const vol = I.filter(e => !e.sigue); return { mes, ini, fin, dias, C, I, nEq, estimado: !equipos, disp, mttr: vol.length ? vol.reduce((t, e) => t + e.b - e.a, 0) / vol.length / 6e4 : null, top: Object.values(E).sort((p, q) => q.m - p.m).slice(0, 5),
    luz: cortes ? { n: L.length, m: L.reduce((t, c) => t + c[1] - c[0], 0) / 6e4, L } : null }; }

const veces = (n, u, v) => n + ' ' + (n === 1 ? u : v), que = e => e.x.equipo + (e.n > 1 ? ` y ${e.n - 1} más` : '');
export const fraseLuz = l => !l ? '' : l.n ? `Se cortó la luz ${veces(l.n, 'vez', 'veces')}: ${dura(l.m)} en total.` : 'No se registraron cortes de luz.';
// lo que se manda: asunto, texto (WhatsApp y correo simple) y el correo con formato
export function correo(R, { cliente, empresa }) { const M = nombreMes(R.mes), n = R.I.length, larga = R.I.slice().sort((p, q) => q.b - q.a - p.b + p.a)[0];
  const red = R.disp == null ? 'Todavía no hay equipos para medir.' : `La red estuvo en línea el ${pct(R.disp)} del tiempo${R.estimado ? ', calculado sobre los equipos que tuvieron caídas' : `, sumando ${veces(R.nEq, 'equipo', 'equipos')}`}. ${n ? `Hubo ${veces(n, 'interrupción', 'interrupciones')}${n > 1 ? `; la más larga duró ${dura((larga.b - larga.a) / 6e4)}` : ` de ${dura((larga.b - larga.a) / 6e4)}`}.` : 'No hubo ninguna interrupción.'}`;
  const asunto = `${cliente}: cómo anduvo la red en ${M}`, pie = `Lo manda ${empresa} con lo que Ondi leyó de cada equipo.`, td = 'padding:9px 0;border-bottom:1px solid #e3e6e9;vertical-align:top;';
  const filas = R.I.slice().reverse().slice(0, 12).map(e => `<tr><td width="1%" style="${td}white-space:nowrap;padding-right:14px;color:#5b6670">${fecha(e.a)}</td><td style="${td}"><b>${esc(que(e))}</b></td><td style="${td}text-align:right;white-space:nowrap;padding-left:14px">${e.sigue ? 'sigue' : dura((e.b - e.a) / 6e4)}</td></tr>`).join('');
  const kpi = (v, t) => `<td style="padding:14px 10px 14px 0;vertical-align:top"><div style="font-size:24px;font-weight:700;line-height:1.1">${v}</div><div style="font-size:13px;color:#5b6670;margin-top:3px">${t}</div></td>`;
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(asunto)}</title></head><body style="margin:0;background:#f1f3f4;color:#15191d;font:16px/1.5 Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:20px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border-top:4px solid #0B5FFF"><tr><td style="padding:26px 24px 24px">
<p style="margin:0;font-size:14px;color:#5b6670">${esc(empresa)}</p><h1 style="margin:4px 0 2px;font-size:25px;line-height:1.2">${esc(cliente)}</h1><p style="margin:0 0 16px;color:#5b6670">Cómo anduvo la red en ${M}</p>
<p style="margin:0 0 6px">${esc(red)}</p>${R.luz ? `<p style="margin:0 0 6px">${fraseLuz(R.luz)}</p>` : ''}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:8px;border-top:1px solid #e3e6e9;border-bottom:1px solid #e3e6e9"><tr>${kpi(pct(R.disp), 'en línea')}${kpi(n, n === 1 ? 'interrupción' : 'interrupciones')}${kpi(dura(R.mttr), 'en volver, de promedio')}${R.luz ? kpi(R.luz.n, R.luz.n === 1 ? 'corte de luz' : 'cortes de luz') : ''}</tr></table>
${filas ? `<h2 style="margin:22px 0 4px;font-size:17px">Cada interrupción</h2><table width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;border-collapse:collapse">${filas}</table>${n > 12 ? `<p style="margin:8px 0 0;font-size:13px;color:#5b6670">Y ${n - 12} más.</p>` : ''}` : ''}
<p style="margin:22px 0 0;font-size:13px;color:#5b6670">${esc(pie)}</p></td></tr></table></td></tr></table></body></html>`;
  return { asunto, html, texto: [`${cliente} · ${M}`, red, fraseLuz(R.luz), pie].filter(Boolean).join('\n') }; }
