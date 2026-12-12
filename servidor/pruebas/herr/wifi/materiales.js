// De dónde salen los valores de pared «P.2040» de Ondi Wifi (ondi/herr/wifi/datos.js):
// materiales de la Tabla 3 de ITU-R P.2040-2 (η' = a·f^b, σ = c·f^d, η'' = 17,98·σ/f), capas atravesadas de frente
// (matriz de transferencia) y promedio en potencia sobre cada banda y sobre ±20 % de espesor (una pared real no tiene
// el espesor justo, y así no queda atada a una resonancia puntual).
// Uso: node servidor/pruebas/herr/wifi/materiales.js   (imprime la tabla; calculos.js la usa para revisar el catálogo)
const TABLA3 = { hormigon: [5.24, 0, 0.0462, 0.7822], ladrillo: [3.91, 0, 0.0238, 0.16], yeso: [2.73, 0, 0.0085, 0.9395], madera: [1.99, 0, 0.0047, 1.0718], vidrio: [6.31, 0, 0.0036, 1.3394], aire: [1, 0, 0, 0] };
const C = (re, im) => ({ re, im }), sum = (a, b) => C(a.re + b.re, a.im + b.im), mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const div = (a, b) => { const d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
const raiz = a => { const r = Math.hypot(a.re, a.im), t = Math.atan2(a.im, a.re) / 2, s = Math.sqrt(r); return C(s * Math.cos(t), s * Math.sin(t)); };
const cosC = z => C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im)), senC = z => C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
const indice = (m, f) => { const [a, b, c, d] = TABLA3[m], er = a * Math.pow(f, b), sg = c * Math.pow(f, d); return raiz(C(er, -17.98 * sg / f)); };
// fracción de potencia que atraviesa las capas [[material, espesor en m]] a f GHz, de frente
function transmision(capas, f) {
  const k0 = 2 * Math.PI * f / 0.299792458; let A = [[C(1, 0), C(0, 0)], [C(0, 0), C(1, 0)]];
  for (const [m, d] of capas) { const n = indice(m, f), dl = mul(C(k0 * d, 0), n), c = cosC(dl), s = senC(dl), L = [[c, div(mul(C(0, 1), s), n)], [mul(mul(C(0, 1), n), s), c]];
    A = [[sum(mul(A[0][0], L[0][0]), mul(A[0][1], L[1][0])), sum(mul(A[0][0], L[0][1]), mul(A[0][1], L[1][1]))], [sum(mul(A[1][0], L[0][0]), mul(A[1][1], L[1][0])), sum(mul(A[1][0], L[0][1]), mul(A[1][1], L[1][1]))]]; }
  const den = sum(sum(A[0][0], A[0][1]), sum(A[1][0], A[1][1])); const t = div(C(2, 0), den); return t.re * t.re + t.im * t.im;
}
const BANDAS = [[2.400, 2.4835], [5.150, 5.850], [5.925, 7.125]];
function perdida(capas, [lo, hi]) { let s = 0, n = 0;
  for (let k = -4; k <= 4; k++) { const e = 1 + k * .05, cc = capas.map(([m, d]) => [m, d * e]); for (let i = 0; i <= 20; i++) { s += transmision(cc, lo + (hi - lo) * i / 20); n++; } }
  return -10 * Math.log10(s / n); }
// las capas de cada material del catálogo que sale de esta cuenta
const CAPAS = {
  durlock: [['yeso', .0125], ['aire', .07], ['yeso', .0125]],
  durlock2: [['yeso', .0125], ['yeso', .0125], ['aire', .07], ['yeso', .0125], ['yeso', .0125]],
  vidrio: [['vidrio', .006]],
  dvh: [['vidrio', .004], ['aire', .012], ['vidrio', .004]],
  ladrillo: [['hormigon', .015], ['ladrillo', .12], ['hormigon', .015]],
  ladrillo2: [['hormigon', .015], ['ladrillo', .25], ['hormigon', .015]],
  bloque: [['hormigon', .03], ['aire', .09], ['hormigon', .03]],
  hormigon: [['hormigon', .15]],
  armado: [['hormigon', .20]]
};
const calcular = k => BANDAS.map(b => perdida(CAPAS[k], b));
function revisar(MAT) {
  const malos = [];
  for (const [k, m] of Object.entries(MAT)) { if (m.f !== 'p2040') continue; if (!CAPAS[k]) { malos.push(k + ': sin capas'); continue; }
    const c = calcular(k); c.forEach((v, i) => { if (Math.abs(v - m.a[i]) > .6) malos.push(`${k} ${['2,4', '5', '6'][i]} GHz: catálogo ${m.a[i]}, cuenta ${v.toFixed(1)}`); }); }
  return malos;
}
module.exports = { calcular, revisar, transmision, CAPAS };
if (require.main === module) for (const k of Object.keys(CAPAS)) console.log(k.padEnd(10), calcular(k).map(v => v.toFixed(1).padStart(6)).join(''));
