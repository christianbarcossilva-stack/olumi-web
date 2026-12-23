// Un lugar inventado para probar los relevamientos: una clínica chica con pasillo al medio, 9 ambientes y los equipos puestos como en una obra.
import { vacio, crear, acomodar, lugares, ambEn } from '../../../olumi/beta/relevar/lugar.js';
let n = 0; const uid = () => 'e' + (++n), A = (id, nombre, x, z, u, v, huecos, o) => ({ id, nombre, pts: [[x, z], [u, z], [u, v], [x, v]], huecos: huecos.map(([s, a, k, w]) => ({ s, a, k, ...(w ? { w } : {}) })), ...o });
export function clinica() { n = 0; const L = vacio(); L.de = 'medido';
  L.amb = [A('rec', 'Recepción', 0, 5.4, 7.5, 10.55, [[0, 4.2, 'paso', 2.4], [2, 3, 'doble', 1.6], [3, 1.7, 'ventana', 1.8]]), A('pas', 'Pasillo', 0, 3.75, 18.6, 5.4, [[3, .4, 'ventana', .8]]),
    A('co1', 'Consultorio 1', 0, 0, 3.75, 3.75, [[2, .35, 'puerta'], [0, 1.1, 'ventana', 1.5]]), A('co2', 'Consultorio 2', 3.75, 0, 7.5, 3.75, [[2, .35, 'puerta'], [0, 1.1, 'ventana', 1.5]]), A('co3', 'Consultorio 3', 7.5, 0, 11.25, 3.75, [[2, .35, 'puerta'], [0, 1.1, 'ventana', 1.5]]),
    A('tec', 'Sala técnica', 11.25, 0, 13.5, 3.75, [[2, .3, 'puerta']]), A('ban', 'Baño', 13.5, 0, 15.45, 3.75, [[2, .3, 'puerta', .8], [0, .6, 'ventana', .7]]), A('coc', 'Cocina', 15.45, 0, 18.6, 3.75, [[2, .4, 'puerta'], [0, .9, 'ventana', 1.4]]),
    A('adm', 'Administración', 7.5, 5.4, 13.5, 10.55, [[0, .5, 'puerta'], [2, 1, 'ventana', 1.6], [2, 3.4, 'ventana', 1.6]]), A('dep', 'Depósito', 13.5, 5.4, 18.6, 10.55, [[0, .5, 'puerta'], [1, 1.8, 'ventana', 1.4]])];
  const am = id => L.amb.find(a => a.id === id), pon = (k, x, z, o) => { const e = { ...crear(L, k, acomodar(L, k, x, z), uid()), ...o }; L.eq.push(e); return e; }, va = (k, id, i = 0, o) => { const e = { ...crear(L, k, lugares(L, k, am(id))[i], uid()), ...o }; L.eq.push(e); return e; };
  pon('rack', 12.4, .5); pon('nvr', 12.4, .6); pon('ups', 12.9, .5);
  va('domo', 'rec', 0); va('domo', 'rec', 2); pon('domo', 18.4, 4.6); pon('domo', .2, 4.6); va('domo', 'dep', 0); pon('bullet', 5.6, 10.9); pon('bullet', 18.9, 9);
  pon('ap', 4.6, 4.55); va('ap', 'adm'); pon('ap', 14.4, 4.55);
  for (const id of ['co1', 'co2', 'co3']) va('puesto', id, 0); va('puesto', 'adm', 0); va('puesto', 'adm', 1); va('puesto', 'adm', 2); pon('puesto', 2.2, 5.6); pon('puesto1', 14.2, 10.3);
  va('puertac', 'tec'); va('humo', 'dep', 0, { est: 'esta' }); va('pir', 'dep', 1); pon('central', 11.5, 2);
  return L; }
