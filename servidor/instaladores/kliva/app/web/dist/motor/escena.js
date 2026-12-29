// Motor común (beta) · lo que cualquiera le pregunta a la escena (23/12).
// Dónde está algo: 0, ya no está (se lo sacó, o a la pieza que lo lleva) · 1, está pero escondido · 2, a la vista. Quien lleva una lista de cosas suyas olvida en el momento lo que da 0. Mirar si tiene
// padre no alcanza: lo de adentro de una pieza que se sacó lo sigue teniendo, y con eso cada maqueta que se rearmaba dejaba la anterior entera en la memoria.
export function enEscena(o, scene) { let ve = true; for (; o; o = o.parent) { if (o === scene) return ve && o.visible ? 2 : 1; if (!o.visible || o.userData.escondida) ve = false; } return 0; }

// El día y la noche. Un color no cambia: de eso se ocupa la luz. Lo que sí cambia va por uno de estos dos caminos:
//   · un material que comparten muchas piezas se anota con alHora(f): f(deNoche) corre en el momento y cada vez que cambia. No se rearma nada;
//   · una pieza que se dibuja distinta (el farol que suma su haz) pregunta oscuro() al armarse, y solo si le hace falta. TEMA.usa se acuerda de que preguntó: al cambiar se rehacen nada más que ésas (maqueta.js).
const deNoche = () => document.documentElement.dataset.tema === 'oscuro', OYEN = [];
export const TEMA = { usa: false }, oscuro = () => { TEMA.usa = true; return deNoche(); };
export const alHora = f => { OYEN.push(f); f(deNoche()); }, avisaHora = () => { const n = deNoche(); for (const f of OYEN) f(n); };   // avisa el motor (nucleo.js, ponerTema)
