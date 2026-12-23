/* Ondi · documentación de conexiones: racks, bocas, cables y fibras.
   No depende del motor 3D: recibe los datos (racks, fibras, equipos) y avisa cuando hay que guardar.
   La usan la maqueta actual y la maqueta nueva. Datos: los mismos de siempre (cabs / fibs), con campos nuevos opcionales. */
(function () {
'use strict';
// U en pantalla: 42 arriba, 01 abajo; el dato guarda la U contada desde arriba
const uAb = (c, u) => c && c.cap && !c.dim ? c.cap - u + 1 : u, uTx = (c, u, n = 1) => 'U' + (n > 1 ? uAb(c, u + n - 1) + '–' + uAb(c, u) : uAb(c, u));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const corto = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const may = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const dec = v => v == null || v === '' ? '' : String(v).replace('.', ',');

/* ---------- catálogo ---------- */
const CAT = {
  sw8: { n: 'Switch 8 puertos PoE', U: 1, rj: 8, sfp: 2, g: 'Red' },
  sw16: { n: 'Switch 16 puertos PoE', U: 1, rj: 16, sfp: 2, g: 'Red' },
  sw24: { n: 'Switch 24 puertos PoE', U: 1, rj: 24, sfp: 4, g: 'Red' },
  sw48: { n: 'Switch 48 puertos PoE', U: 1, rj: 48, sfp: 4, g: 'Red' },
  swc: { n: 'Switch de fibra 16 SFP', U: 1, rj: 0, sfp: 16, g: 'Red' },
  gw: { n: 'Router / gateway', U: 1, rj: 8, sfp: 2, g: 'Red' },
  fw: { n: 'Firewall', U: 1, rj: 8, sfp: 2, g: 'Red' },
  pc24: { n: 'Patchera de cobre 24 bocas', U: 1, rj: 24, pp: true, g: 'Patcheras' },
  pc48: { n: 'Patchera de cobre 48 bocas', U: 2, rj: 48, pp: true, g: 'Patcheras' },
  pp12: { n: 'Patchera de fibra 12 SC', U: 1, fo: 12, con: 'SC', g: 'Patcheras' },
  pp24: { n: 'Patchera de fibra 24 LC', U: 1, fo: 24, con: 'LC', g: 'Patcheras' },
  ppm1: { n: 'Patchera de fibra modular 1U', U: 1, fo: 1, mod: 1, con: 'SC o LC', g: 'Patcheras' },
  ppm2: { n: 'Patchera de fibra modular 2U', U: 2, fo: 1, mod: 1, con: 'SC o LC', g: 'Patcheras' },
  ros: { n: 'Roseta de fibra 4 SC', U: 1, fo: 4, con: 'SC', g: 'Patcheras' },
  odf: { n: 'Bandeja de empalme', U: 1, g: 'Patcheras' },
  nvr: { n: 'NVR 16 canales', U: 1, rj: 1, g: 'Equipos' },
  srv: { n: 'Servidor', U: 1, rj: 2, g: 'Equipos' },
  org: { n: 'Organizador de cables', U: 1, g: 'Orden y energía' },
  ups: { n: 'UPS', U: 2, g: 'Orden y energía' },
  pdu: { n: 'Regleta de energía', U: 1, g: 'Orden y energía', tom: 8 },
  // regleta vertical «0U»: va atrás, en el canal entre el parante y el costado; no ocupa U. Se guarda aparte, en c.pdu0 (no en c.items)
  pdu0u: { n: 'Regleta vertical 0U', U: 0, g: '_0u', tom: 24, base: 'pdu', zu: 1 },
  shelf: { n: 'Bandeja fija', U: 1, g: 'Orden y energía' },
  blank: { n: 'Tapa ciega', U: 1, g: 'Orden y energía' }
};
// switches de marca (datos de la ficha de cada fabricante): el modelo define puertos, SFP y PoE. Sumar uno es sumar un renglón.
// [id, marca, modelo, puertos de cobre, SFP, puertos PoE, presupuesto PoE en W, SFP+ (10 G)]
const MOD = [
  ['ubi-lite8p', 'Ubiquiti', 'USW-Lite-8-PoE', 8, 0, 4, 52], ['ubi-16p', 'Ubiquiti', 'USW-16-PoE', 16, 2, 8, 42], ['ubi-24', 'Ubiquiti', 'USW-24', 24, 2, 0, 0], ['ubi-24p', 'Ubiquiti', 'USW-24-PoE', 24, 2, 16, 95],
  ['ubi-pro24p', 'Ubiquiti', 'USW-Pro-24-PoE', 24, 2, 24, 400, 1], ['ubi-48', 'Ubiquiti', 'USW-48', 48, 4, 0, 0], ['ubi-48p', 'Ubiquiti', 'USW-48-PoE', 48, 4, 32, 195], ['ubi-pro48p', 'Ubiquiti', 'USW-Pro-48-PoE', 48, 4, 48, 600, 1],
  ['ubi-agg', 'Ubiquiti', 'USW-Aggregation', 0, 8, 0, 0, 1],
  ['tpl-2210mp', 'TP-Link', 'TL-SG2210MP', 8, 2, 8, 150], ['tpl-1016pe', 'TP-Link', 'TL-SG1016PE', 16, 0, 8, 110], ['tpl-1024d', 'TP-Link', 'TL-SG1024D', 24, 0, 0, 0], ['tpl-2428p', 'TP-Link', 'TL-SG2428P', 24, 4, 24, 250],
  ['tpl-3428', 'TP-Link', 'TL-SG3428', 24, 4, 0, 0], ['tpl-3428mp', 'TP-Link', 'TL-SG3428MP', 24, 4, 24, 384], ['tpl-3452', 'TP-Link', 'TL-SG3452', 48, 4, 0, 0], ['tpl-3452p', 'TP-Link', 'TL-SG3452P', 48, 4, 48, 384],
  ['tpl-3008f', 'TP-Link', 'TL-SX3008F', 0, 8, 0, 0, 1],
  ['cis-1000-8p', 'Cisco', 'Catalyst C1000-8P-2G-L', 8, 2, 8, 67], ['cis-1000-24t', 'Cisco', 'Catalyst C1000-24T-4G-L', 24, 4, 0, 0], ['cis-1000-24p', 'Cisco', 'Catalyst C1000-24P-4G-L', 24, 4, 24, 195],
  ['cis-1000-48t', 'Cisco', 'Catalyst C1000-48T-4G-L', 48, 4, 0, 0], ['cis-1000-48p', 'Cisco', 'Catalyst C1000-48P-4G-L', 48, 4, 48, 370], ['cis-350-24p', 'Cisco', 'CBS350-24P-4G', 24, 4, 24, 195],
  ['cis-350-48p', 'Cisco', 'CBS350-48P-4G', 48, 4, 48, 370], ['cis-9200-24p', 'Cisco', 'Catalyst C9200L-24P-4G', 24, 4, 24, 370], ['cis-9200-48p', 'Cisco', 'Catalyst C9200L-48P-4G', 48, 4, 48, 370],
  // Cisco Catalyst 1200 y 1300 (los que reemplazan a la línea CBS)
  ['cis-1200-8t', 'Cisco', 'Catalyst C1200-8T-E-2G', 8, 2, 0, 0], ['cis-1200-8p', 'Cisco', 'Catalyst C1200-8P-E-2G', 8, 2, 8, 67], ['cis-1200-8fp', 'Cisco', 'Catalyst C1200-8FP-2G', 8, 2, 8, 120],
  ['cis-1200-16t', 'Cisco', 'Catalyst C1200-16T-2G', 16, 2, 0, 0], ['cis-1200-16p', 'Cisco', 'Catalyst C1200-16P-2G', 16, 2, 16, 120], ['cis-1200-24t', 'Cisco', 'Catalyst C1200-24T-4G', 24, 4, 0, 0],
  ['cis-1200-24p', 'Cisco', 'Catalyst C1200-24P-4G', 24, 4, 24, 195], ['cis-1200-24fp', 'Cisco', 'Catalyst C1200-24FP-4G', 24, 4, 24, 375], ['cis-1200-48t', 'Cisco', 'Catalyst C1200-48T-4G', 48, 4, 0, 0],
  ['cis-1200-48p', 'Cisco', 'Catalyst C1200-48P-4G', 48, 4, 48, 375], ['cis-1200-24t4x', 'Cisco', 'Catalyst C1200-24T-4X', 24, 4, 0, 0, 1], ['cis-1200-24p4x', 'Cisco', 'Catalyst C1200-24P-4X', 24, 4, 24, 195, 1],
  ['cis-1200-48t4x', 'Cisco', 'Catalyst C1200-48T-4X', 48, 4, 0, 0, 1], ['cis-1200-48p4x', 'Cisco', 'Catalyst C1200-48P-4X', 48, 4, 48, 375, 1],
  ['cis-1300-8fp', 'Cisco', 'Catalyst C1300-8FP-2G', 8, 2, 8, 120], ['cis-1300-16p', 'Cisco', 'Catalyst C1300-16P-2G', 16, 2, 16, 120], ['cis-1300-24t', 'Cisco', 'Catalyst C1300-24T-4G', 24, 4, 0, 0],
  ['cis-1300-24p', 'Cisco', 'Catalyst C1300-24P-4G', 24, 4, 24, 195], ['cis-1300-24fp', 'Cisco', 'Catalyst C1300-24FP-4G', 24, 4, 24, 375], ['cis-1300-48t', 'Cisco', 'Catalyst C1300-48T-4G', 48, 4, 0, 0],
  ['cis-1300-48p', 'Cisco', 'Catalyst C1300-48P-4G', 48, 4, 48, 375], ['cis-1300-48fp', 'Cisco', 'Catalyst C1300-48FP-4G', 48, 4, 48, 740], ['cis-1300-24p4x', 'Cisco', 'Catalyst C1300-24P-4X', 24, 4, 24, 195, 1],
  ['cis-1300-24fp4x', 'Cisco', 'Catalyst C1300-24FP-4X', 24, 4, 24, 375, 1], ['cis-1300-48p4x', 'Cisco', 'Catalyst C1300-48P-4X', 48, 4, 48, 375, 1], ['cis-1300-48fp4x', 'Cisco', 'Catalyst C1300-48FP-4X', 48, 4, 48, 740, 1],
  ['cis-1300-12xs', 'Cisco', 'Catalyst C1300-12XS', 0, 12, 0, 0, 1], ['cis-1300-24xs', 'Cisco', 'Catalyst C1300-24XS', 0, 24, 0, 0, 1],
  // TP-Link Omada y Easy Smart / sin administrar (los de escritorio también van en gabinete)
  ['tpl-1008p', 'TP-Link', 'TL-SG1008P', 8, 0, 4, 64], ['tpl-108pe', 'TP-Link', 'TL-SG108PE', 8, 0, 4, 64], ['tpl-105pe', 'TP-Link', 'TL-SG105PE', 5, 0, 4, 65], ['tpl-1210mp', 'TP-Link', 'TL-SG1210MP', 8, 1, 8, 123],
  ['tpl-1218mp', 'TP-Link', 'TL-SG1218MP', 16, 2, 16, 250], ['tpl-2008p', 'TP-Link', 'Omada SG2008P', 8, 0, 4, 62], ['tpl-2210p', 'TP-Link', 'Omada SG2210P', 8, 2, 8, 61], ['tpl-2016p', 'TP-Link', 'Omada SG2016P', 16, 2, 8, 120],
  ['tpl-2218p', 'TP-Link', 'Omada SG2218P', 16, 2, 16, 150], ['tpl-2428lp', 'TP-Link', 'Omada SG2428LP', 24, 4, 16, 250], ['tpl-2452lp', 'TP-Link', 'Omada SG2452LP', 48, 4, 32, 384],
  ['tpl-3428x', 'TP-Link', 'Omada SG3428X', 24, 4, 0, 0, 1], ['tpl-3428xmp', 'TP-Link', 'Omada SG3428XMP', 24, 4, 24, 384, 1], ['tpl-3452x', 'TP-Link', 'Omada SG3452X', 48, 4, 0, 0, 1],
  ['tpl-3452xp', 'TP-Link', 'Omada SG3452XP', 48, 4, 48, 500, 1], ['tpl-3210xhp', 'TP-Link', 'Omada SG3210XHP-M2 (2,5 G)', 8, 2, 8, 240, 1], ['tpl-3016f', 'TP-Link', 'Omada SX3016F', 0, 16, 0, 0, 1],
  // Ubiquiti UniFi
  ['ubi-flexmini', 'Ubiquiti', 'USW-Flex-Mini', 5, 0, 0, 0], ['ubi-flex', 'Ubiquiti', 'USW-Flex', 5, 0, 4, 46], ['ubi-ultra', 'Ubiquiti', 'USW-Ultra', 8, 0, 7, 42], ['ubi-lite16p', 'Ubiquiti', 'USW-Lite-16-PoE', 16, 0, 8, 45],
  ['ubi-pro24', 'Ubiquiti', 'USW-Pro-24', 24, 2, 0, 0, 1], ['ubi-pro48', 'Ubiquiti', 'USW-Pro-48', 48, 4, 0, 0, 1], ['ubi-pmax16p', 'Ubiquiti', 'USW-Pro-Max-16-PoE', 16, 2, 16, 180, 1],
  ['ubi-pmax24p', 'Ubiquiti', 'USW-Pro-Max-24-PoE', 24, 2, 24, 400, 1], ['ubi-pmax48p', 'Ubiquiti', 'USW-Pro-Max-48-PoE', 48, 4, 48, 720, 1], ['ubi-ent8p', 'Ubiquiti', 'USW-Enterprise-8-PoE (2,5 G)', 8, 2, 8, 120, 1],
  ['ubi-ent24p', 'Ubiquiti', 'USW-Enterprise-24-PoE', 24, 2, 24, 400, 1], ['ubi-proagg', 'Ubiquiti', 'USW-Pro-Aggregation', 0, 32, 0, 0, 1]];
for (const [id, marca, modelo, rj, sfp, poe, w, x] of MOD) CAT['sw-' + id] = { n: marca + ' ' + modelo, U: 1, rj, sfp, g: 'Switches de marca', marca, modelo, poe, w, x: !!x };
// routers, gateways y controladoras de marca: [id, marca, modelo, puertos de cobre, SFP, U, PoE, W, SFP+, qué es]. rt: en «Cambiar de modelo» se ofrecen solo routers.
const RTM = [
  ['tpl-er605', 'TP-Link', 'Omada ER605', 5, 1, 1, 0, 0, 0, 'router VPN gigabit, hasta 4 WAN'], ['tpl-er7206', 'TP-Link', 'Omada ER7206', 5, 1, 1, 0, 0, 0, 'router VPN gigabit multi-WAN'],
  ['tpl-er707', 'TP-Link', 'Omada ER707-M2', 6, 0, 1, 0, 0, 0, 'router VPN 2,5 G multi-WAN'], ['tpl-er7406', 'TP-Link', 'Omada ER7406', 4, 2, 1, 0, 0, 0, 'router VPN gigabit, 2 SFP WAN/LAN'],
  ['tpl-er7412', 'TP-Link', 'Omada ER7412-M2', 12, 2, 1, 0, 0, 1, 'router VPN multi-gigabit'], ['tpl-er8411', 'TP-Link', 'Omada ER8411', 8, 2, 1, 0, 0, 1, 'router VPN 10 G para empresa'],
  ['tpl-er7212pc', 'TP-Link', 'Omada ER7212PC', 12, 2, 1, 8, 110, 0, 'router + controladora + switch PoE (3 en 1)'], ['tpl-oc200', 'TP-Link', 'Omada OC200', 2, 0, 1, 0, 0, 0, 'controladora Omada (hasta 100 equipos)'],
  ['tpl-oc220', 'TP-Link', 'Omada OC220', 2, 1, 1, 0, 0, 0, 'controladora Omada (hasta 100 equipos)'],
  ['ubi-udmpro', 'Ubiquiti', 'UniFi Dream Machine Pro (UDM-Pro)', 8, 2, 1, 0, 0, 1, 'gateway + controladora UniFi, disco para cámaras'], ['ubi-udmse', 'Ubiquiti', 'UniFi Dream Machine SE (UDM-SE)', 8, 2, 1, 8, 180, 1, 'gateway + controladora, 8 puertos PoE'],
  ['ubi-udmmax', 'Ubiquiti', 'UniFi Dream Machine Pro Max', 8, 2, 1, 0, 0, 1, 'gateway + controladora, dos discos'], ['ubi-ucgultra', 'Ubiquiti', 'Cloud Gateway Ultra (UCG-Ultra)', 5, 0, 1, 0, 0, 0, 'gateway de escritorio'],
  ['ubi-ucgmax', 'Ubiquiti', 'Cloud Gateway Max (UCG-Max)', 5, 0, 1, 0, 0, 0, 'gateway 2,5 G de escritorio'], ['ubi-ucgfiber', 'Ubiquiti', 'Cloud Gateway Fiber (UCG-Fiber)', 5, 2, 1, 4, 30, 1, 'gateway 10 G con SFP+'],
  ['ubi-udr7', 'Ubiquiti', 'Dream Router 7 (UDR7)', 4, 1, 1, 2, 0, 1, 'gateway con Wi-Fi 7'], ['ubi-efg', 'Ubiquiti', 'Enterprise Fortress Gateway (EFG)', 2, 6, 1, 0, 0, 1, 'gateway de empresa, 25 G'],
  ['ubi-unvr', 'Ubiquiti', 'UniFi NVR (UNVR)', 1, 1, 1, 0, 0, 1, 'grabador de cámaras UniFi Protect, 4 discos'],
  ['cis-rv160', 'Cisco', 'RV160', 5, 0, 1, 0, 0, 0, 'router VPN gigabit'], ['cis-rv260p', 'Cisco', 'RV260P', 9, 1, 1, 4, 60, 0, 'router VPN con 4 PoE'], ['cis-rv340', 'Cisco', 'RV340', 6, 0, 1, 0, 0, 0, 'router VPN dual WAN'],
  ['cis-c1111', 'Cisco', 'ISR C1111-8P', 10, 1, 1, 0, 0, 0, 'router de sucursal ISR 1100']];
for (const [id, marca, modelo, rj, sfp, U, poe, w, x, desc] of RTM) CAT['rt-' + id] = { n: marca + ' ' + modelo, U, rj, sfp, g: 'Routers de marca', marca, modelo, poe, w, x: !!x, rt: 1, base: /NVR/.test(modelo) ? 'nvr' : 'gw', desc };
// patcheras y distribuidores de fibra de marca (Furukawa): [id, marca, modelo, bocas de cobre, U, categoría, fibras, conector]
const PPM = [['fk-gl6-24', 'Furukawa', 'Patch panel GigaLan Cat.6 24 bocas', 24, 1, 'Cat 6'], ['fk-gl6-48', 'Furukawa', 'Patch panel GigaLan Cat.6 48 bocas', 48, 2, 'Cat 6'],
  ['fk-gl6a-24', 'Furukawa', 'Patch panel GigaLan Augmented Cat.6A 24 bocas', 24, 1, 'Cat 6A'], ['fk-sp6-24', 'Furukawa', 'Patch panel Sohoplus Cat.6 24 bocas', 24, 1, 'Cat 6'], ['fk-ml5-24', 'Furukawa', 'Patch panel MultiLan Cat.5e 24 bocas', 24, 1, 'Cat 5e'],
  ['fk-dio-sc12', 'Furukawa', 'DIO 1U 12 fibras SC', 0, 1, '', 12, 'SC'], ['fk-dio-lc24', 'Furukawa', 'DIO 1U 24 fibras LC', 0, 1, '', 24, 'LC']];
for (const [id, marca, modelo, rj, U, cat, fo, con] of PPM) CAT['pp-' + id] = Object.assign({ n: marca + ' ' + modelo, U, g: 'Patcheras', marca, modelo, cat }, rj ? { rj, pp: true } : { fo, con });
// accesorios de rack de VF Networking (proveedor en Uruguay): se dibujan como su tipo genérico (base)
for (const [id, n, base, g] of [['vf-pdu9', 'PDU 9 tomas schuko en línea 19"', 'pdu', 'Orden y energía'], ['vf-pdu8u', 'PDU 8 tomas universales 19"', 'pdu', 'Orden y energía'], ['vf-pdu6t', 'PDU 6 tomas schuko con llave térmica 19"', 'pdu', 'Orden y energía']])
  CAT['ac-' + id] = { n: 'VF Networking ' + n, U: 1, g, marca: 'VF Networking', modelo: n, base, tom: +(/(\d+) tomas/.exec(n) || [0, 8])[1] };
// conversores de medios TP-Link (cobre ↔ fibra). Los dúplex usan dos hilos (TX y RX); los WDM, uno solo y van de a pares (A en una punta, B en la otra)
// [id, modelo, velocidad, fibra, puertos SC, SFP, alcance, su par WDM]
const MCM = [['mc100cm', 'MC100CM', '10/100', 'multimodo', 2, 0, '2 km'], ['mc110cs', 'MC110CS', '10/100', 'monomodo', 2, 0, '20 km'], ['mc111cs', 'MC111CS', '10/100', 'monomodo WDM', 1, 0, '20 km', 'MC112CS'], ['mc112cs', 'MC112CS', '10/100', 'monomodo WDM', 1, 0, '20 km', 'MC111CS'],
  ['fc111a-20', 'TL-FC111A-20', '10/100', 'monomodo WDM', 1, 0, '20 km', 'TL-FC111B-20'], ['fc111b-20', 'TL-FC111B-20', '10/100', 'monomodo WDM', 1, 0, '20 km', 'TL-FC111A-20'], ['fc111pb-20', 'TL-FC111PB-20', '10/100 con salida PoE', 'monomodo WDM', 1, 0, '20 km', 'TL-FC111A-20'],
  ['mc200cm', 'MC200CM', 'Gigabit', 'multimodo', 2, 0, '550 m'], ['mc210cs', 'MC210CS', 'Gigabit', 'monomodo', 2, 0, '20 km'], ['mc211cs-2', 'MC211CS-2', 'Gigabit', 'monomodo WDM', 1, 0, '2 km', 'MC212CS-2'], ['mc212cs-2', 'MC212CS-2', 'Gigabit', 'monomodo WDM', 1, 0, '2 km', 'MC211CS-2'],
  ['mc211cs-20', 'MC211CS-20', 'Gigabit', 'monomodo WDM', 1, 0, '20 km', 'MC212CS-20'], ['mc212cs-20', 'MC212CS-20', 'Gigabit', 'monomodo WDM', 1, 0, '20 km', 'MC211CS-20'], ['mc220l', 'MC220L', 'Gigabit', 'SFP', 0, 1, 'según el módulo'], ['mc420l', 'MC420L', '10 G', 'SFP+', 0, 1, 'según el módulo']];
for (const [id, modelo, vel, fib, fo, sfp, al, par] of MCM) CAT['mc-' + id] = { n: 'TP-Link ' + modelo + ' conversor ' + vel, U: 1, rj: 1, fo, sfp, con: 'SC', g: 'Conversores de medios', marca: 'TP-Link', modelo, mc: true, x: fib === 'SFP+', desc: vel + ' · ' + fib + ' · ' + al + (par ? ' · va de a par con ' + par : '') };
CAT['mc-mc1400'] = { n: 'TP-Link TL-MC1400 chasis para 14 conversores', U: 2, rj: 14, fo: 14, con: 'SC', g: 'Conversores de medios', marca: 'TP-Link', modelo: 'TL-MC1400', mc: true, slots: 14, desc: '14 lugares · 2U · fuente única de 12 V' };
// racks y gabinetes más usados (para «Marca y modelo» del rack: al elegir uno se ajusta el tamaño)
// gabinetes metálicos estándar (alto × ancho en cm): adentro se trabaja por filas como un rack chico
// color de la placa de montaje: galvanizada (la de siempre), blanca, naranja o roja (como los tableros de acceso)
const PLACA = { blanca: '#ECEDEA', naranja: '#E8561E', roja: '#C9271F', gris: '#9AA0A5' };
const GABD = ['30x25', '40x30', '50x40', '60x40', '70x50', '80x60', '100x60', '100x80'], gabCap = d => Math.max(4, Math.round(((+String(d).split('x')[0] || 40) - 10) / 4.445)), dimTxt = d => String(d).replace('x', ' × ').replace(/\./g, ',') + ' cm';
// cajas estancas plásticas IP65 (alto × ancho en cm y su fondo): las de plaza en Uruguay y Argentina. Al elegir una, el gabinete pasa a plástico con ese fondo.
const CEST = [['9x9', 7.5], ['11.5x11.5', 6.5], ['15x11', 7], ['16.5x16.5', 8], ['21x16.5', 11], ['21x21', 11], ['25x20', 12], ['31x31', 13.5], ['35x25', 13], ['40x30', 17], ['50x40', 20]], CESTF = Object.fromEntries(CEST);
const esCest = c => !!(c && c.mat === 'plas' && CESTF[c.dim] != null);
// la medida escrita a mano: «45x35», «45 × 35», «11,5x11,5» → '45x35' (de 8 a 200 cm)
const dimLee = v => { const m = /^\s*(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(cm)?\s*$/i.exec(String(v || '')); if (!m) return null; const a = Math.round(+m[1].replace(',', '.') * 10) / 10, b = Math.round(+m[2].replace(',', '.') * 10) / 10; return a >= 8 && b >= 8 && a <= 200 && b <= 200 ? a + 'x' + b : null; };
const gabTxt = c => (esCest(c) ? 'Caja estanca ' : c.mat === 'plas' ? 'Gabinete plástico ' : 'Gabinete metálico ') + dimTxt(c.dim);
// lo que define un modelo del catálogo: U, ancho y profundidad (si el nombre los trae, no se pueden cambiar a mano)
const rkInfo = r => { const m = RKMN[r]; if (m) return { u: m[2], ancho: m[3], prof: m[4], alto: m[5], tipo: m[1] }; const u = /(\d+)\s*U\b/i.exec(r || ''), mm = /(\d{3,4})\s*[×x]\s*(\d{3,4})/.exec(r || ''); return { u: u ? +u[1] : 0, ancho: mm ? +mm[1] : 0, prof: mm ? +mm[2] : 0 }; };
const PUERTAS = [['vidrio', 'Cristal'], ['micro', 'Microperforada'], ['chapa', 'Chapa ciega'], ['no', 'Sin puerta']], PUN = Object.fromEntries(PUERTAS);
// puerta de adelante (pf) y de atrás (pt): la anotada, o la que dice el nombre del modelo
const puerta = (c, k) => { if (c[k]) return c[k]; const m = String(rkCat(c) || c.modelo || '').toLowerCase(); if (/hiperventilad|microperf/.test(m) && (k === 'pf' || /puertas/.test(m))) return 'micro'; if (k === 'pf' && /vidrio|cristal/.test(m)) return 'vidrio'; return ''; };
const rkCat = c => c.cat || (RACKS.includes(c.modelo) ? c.modelo : '');
// tipos de rack (planilla de Christian, 17/11): [id, nombre, U habituales, anchos exteriores (mm), profundidades (mm), lo que suma la estructura al alto (mm), para qué]
const RTIPOS = [['mural', 'Rack mural cerrado', [6, 20], [520, 550, 600], [350, 400, 450, 500, 550, 600], 105, 'Oficinas, CCTV, redes chicas. Verificar profundidad útil y carga de la pared.'],
  ['mural-ext', 'Rack mural exterior', [4, 20], [600], [400, 450, 500, 600], 130, 'Sellado para intemperie: verificar IP, ventilación, calefacción y corrosión.'],
  ['piso', 'Rack de piso para networking', [16, 47], [600, 800], [600, 800, 1000], 187, 'Switches, patcheras, fibra y distribución. 600×800 o 600×1000 es lo habitual.'],
  ['server', 'Rack de servidores', [26, 48], [600, 800], [800, 1000, 1200], 187, 'Servidores profundos, UPS y cableado. Revisar profundidad útil y flujo de aire.'],
  ['2p', 'Rack abierto de 2 postes', [8, 45], [500, 600], [], 140, 'Distribución liviana y telecom. Sin cerramiento ni seguridad física.'],
  ['4p', 'Rack abierto de 4 postes', [26, 45], [515, 600], [550, 600, 800, 950], 140, 'Equipos más pesados; profundidad de montaje ajustable.'],
  ['desk', 'Rack abierto de pared o escritorio', [4, 12], [500], [294], 60, 'Equipos livianos o instalaciones compactas.'],
  ['poste', 'Rack outdoor de poste', [12, 20], [600], [450, 500, 600], 150, 'Montaje en poste: confirmar abrazaderas, carga y protección.'],
  ['etsi', 'Rack ETSI / telecom', [21, 48], [600, 800], [600, 800, 1000, 1200], 187, 'Infraestructura telecom: confirmar estándar de montaje.']];
const RTN = Object.fromEntries(RTIPOS.map(t => [t[0], t]));
// modelos con medidas exteriores publicadas: [nombre, tipo, U, ancho, profundidad, alto exterior] (0 = no informado: se calcula o se carga a mano)
const RKM = [['VF Networking piso 42U 600×1000 puerta vidrio', 'piso', 42, 600, 1000, 0], ['VF Networking piso 32U 600×1000 puerta vidrio', 'piso', 32, 600, 1000, 0], ['VF Networking piso 27U 600×1000 puerta vidrio', 'piso', 27, 600, 1000, 0],
  ['VF Networking piso 27U 800×1000 puertas hiperventiladas', 'piso', 27, 800, 1000, 0], ['VF Networking piso 22U 600×800 puerta vidrio', 'piso', 22, 600, 800, 0], ['VF Networking piso 22U 600×600 puertas hiperventiladas', 'piso', 22, 600, 600, 0],
  ['VF Networking pared 15U puerta vidrio', 'mural', 15, 0, 0, 0], ['VF Networking pared 9U fijo 600×600 con PDU 6 tomas', 'mural', 9, 600, 600, 0], ['VF Networking exterior galvanizado 9U 600×600 IP66', 'mural-ext', 9, 600, 600, 0],
  ['VF Networking 4U fijo 12"', 'desk', 4, 0, 0, 0], ['Furukawa rack de piso 44U', 'piso', 44, 0, 0, 0], ['Gabinete metálico de pared 6U', 'mural', 6, 0, 0, 0], ['Gabinete metálico de pared 12U', 'mural', 12, 0, 0, 0],
  ...[[18, 987], [22, 1164], [27, 1387], [32, 1609], [37, 1832], [42, 2054], [47, 2276]].map(([u, a]) => ['Taiyo RK19-N-' + u + 'U 600×600', 'piso', u, 600, 600, a]),
  ...[[6, 371], [9, 503], [12, 640], [15, 770], [18, 904]].map(([u, a]) => ['PSI mural ' + u + 'U 600×600', 'mural', u, 600, 600, a]),
  ['PSI piso 27U 600×800', 'piso', 27, 600, 800, 1382], ['PSI piso 42U 600×800', 'piso', 42, 600, 800, 2055],
  ['Intellinet abierto 2 postes 26U', '2p', 26, 600, 600, 1296], ['Intellinet abierto 2 postes 42U', '2p', 42, 600, 600, 2007], ['Intellinet abierto 4 postes 26U', '4p', 26, 515, 559, 1295], ['Intellinet abierto 4 postes 45U', '4p', 45, 515, 559, 2140]];
const RKMN = Object.fromEntries(RKM.map(r => [r[0], r]));
const RACKS = RKM.map(r => r[0]);
// tipo del rack: el del modelo, o el elegido; alto exterior: el publicado o U × 44,45 mm más la estructura del tipo
const rkTipo = c => { const m = RKMN[rkCat(c)]; return m ? m[1] : c.rtipo || ''; };
const rkAlto = c => { const m = RKMN[rkCat(c)]; if (m && m[5]) return m[5]; const t = RTN[rkTipo(c)]; return c.alto || Math.round(c.cap * 44.45 + (t ? t[5] : 150)); };
// cajas de fibra para el otro extremo de una fibra (cuando no termina en un rack)
const CAJAS = ['Caja de empalme', 'Caja FTTH 16 hilos', 'Caja FTTH 4 hilos', 'Caja FTTH 2 hilos', 'Caja FTTH 1 hilo', 'Caja exterior IP65 2 hilos', 'Caja exterior IP65 4 hilos', 'Roseta óptica', 'ODF del proveedor (UTE / Antel)', 'Cámara de registro'];
const modTxt = K => K.rt ? [K.desc, modTxt(Object.assign({}, K, { rt: 0 }))].filter(Boolean).join(' · ') : K.mod ? `${K.U}U · ${K.U * 3} o ${K.U * 4} frentes: cuplas SC o LC, casetes o ciegos` : K.mc || K.apo ? K.desc : K.pp ? `${K.rj} bocas · ${K.cat}${K.U > 1 ? ' · ' + K.U + 'U' : ''}` : K.fo ? `${K.fo} fibras ${K.con}` : [K.rj ? K.rj + ' puertos' : '', K.sfp ? K.sfp + (K.x ? ' SFP+' : ' SFP') : '', K.poe ? (K.poe === K.rj ? 'todos PoE' : K.poe + ' PoE') + ' · ' + K.w + ' W' : K.rj ? 'sin PoE' : ''].filter(Boolean).join(' · ');
// buscador: «cisco 24 poe», «48», «usw pro», «simple» (sin PoE), «fibra» (solo SFP)
function modBusca(q, marca, rt) { const w = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return Object.keys(CAT).filter(k => { const K = CAT[k]; if (!K.marca || K.pp || K.fo || K.mc || K.apo || !K.rt !== !rt || (marca && K.marca !== marca)) return false; const t = (K.n + ' ' + K.rj + ' ' + (K.poe ? 'poe' : 'simple') + (K.rj ? '' : ' fibra sfp') + (K.x ? ' 10g sfp+' : '')).toLowerCase(); return w.every(x => t.includes(x)); }); }
function modPick(V, r, cur) { const rt = !!(CAT[cur] || {}).rt, L = modBusca(V.mq, V.mm, rt), cuenta = m => modBusca(V.mq, m, rt).length;
  return `<div class="red-mp2"><div class="red-mph"><input data-r="mq" type="search" placeholder="Buscar: cisco 24 poe, usw 48, tl-sg…" value="${esc(V.mq || '')}" aria-label="Buscar modelo de switch" autocomplete="off"><button class="red-b" data-r="mpx">Cancelar</button></div>
    <div class="red-chips" role="group" aria-label="Marca">${['', ...new Set(modBusca('', '', rt).map(k => CAT[k].marca))].map(m => `<button data-r="mm" data-v="${esc(m)}" class="${(V.mm || '') === m ? 'on' : ''}" aria-pressed="${(V.mm || '') === m}">${m || 'Todas'} <i>${cuenta(m)}</i></button>`).join('')}</div>
    <div class="red-mres" data-mr="${r}" data-cur="${esc(cur || '')}"${rt ? ' data-rt="1"' : ''}>${modLista(L, r, cur)}</div></div>`; }
const modLista = (L, r, cur) => L.length ? `<ul class="red-ml2">${L.map(k => `<li><button data-r="${r}" data-v="${k}" class="${k === cur ? 'on' : ''}"><span class="red-mlt"><b>${esc(CAT[k].n)}</b><small>${modTxt(CAT[k])}</small></span>${k === cur ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-label="Elegido"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button></li>`).join('')}</ul>` : '<p class="red-nada">No hay modelos con eso. Probá con menos palabras.</p>';
// miniatura del frente de cada componente (el mismo lenguaje que el dibujo grande)
function mini(k0) { const K = CAT[k0] || {}, k = K.base || k0, U = K.U || 1, W = 120, h = 16 * U, fondo = K.marca === 'Ubiquiti' ? '#D5DADE' : K.marca === 'Cisco' ? '#24364D' : (K.pp || K.fo || ['org', 'blank', 'shelf', 'odf', 'pdu'].includes(k)) ? '#1E2226' : '#30363C';
  if (K.gw) return miniGab(K, k);
  if (K.mc) return miniMC(K, W, h);
  if (K.apo) return miniApo(K, W, h);
  let g = `<rect x="1" y="1" width="${W - 2}" height="${h - 2}" rx="2" fill="${fondo}" stroke="rgba(0,0,0,.35)"/>`; const tinta = K.marca === 'Ubiquiti' ? '#5B646C' : '#C9D1D8';
  const fila = (n, y, w, col) => { const paso = Math.min(4.2, 88 / Math.max(1, n)); for (let i = 0; i < n; i++) g += `<rect x="${22 + i * paso}" y="${y}" width="${Math.max(1.6, paso - 1)}" height="${w}" rx=".4" fill="${col}"/>`; };
  if (K.rj) { const n = Math.min(K.rj, 48), a = n > 24 ? Math.ceil(n / 2) : n; fila(a, h / 2 - (n > 24 ? 5 : 2.5), 4, tinta); if (n > 24) fila(n - a, h / 2 + 1, 4, tinta); }
  if (K.sfp) for (let i = 0; i < Math.min(K.sfp, 8); i++) g += `<rect x="${W - 22 + (i % 2) * 8}" y="${h / 2 - 5 + Math.floor(i / 2) * 5.5}" width="6" height="4" rx=".5" fill="none" stroke="${tinta}" stroke-width=".8"/>`;
  if (K.mod) for (let i = 0; i < 3; i++) g += `<rect x="${22 + i * 27}" y="${h / 2 - 4}" width="24" height="8" rx="1" fill="${i === 2 ? '#2A3036' : '#2F6FD6'}"/>`;
  else if (K.fo) for (let i = 0; i < Math.min(K.fo, 24); i++) g += `<circle cx="${24 + i * (80 / Math.min(K.fo, 24))}" cy="${h / 2}" r="1.6" fill="${K.con === 'LC' ? '#35C2C1' : '#2F6FD6'}"/>`;
  if (k === 'org') for (let i = 0; i < 6; i++) g += `<path d="M${20 + i * 15} ${h / 2 - 4}v4a3 3 0 0 0 6 0v-4" fill="none" stroke="#8D979F" stroke-width="1.2"/>`;
  if (k === 'pdu') for (let i = 0; i < 8; i++) g += `<rect x="${22 + i * 11}" y="${h / 2 - 3}" width="7" height="6" rx="1.5" fill="#0d0f11" stroke="#555d64" stroke-width=".6"/>`;
  if (k === 'ups') g += `<rect x="18" y="${h / 2 - 6}" width="24" height="12" rx="1.5" fill="#0f2a1e"/><text x="30" y="${h / 2 + 2.5}" font-size="6" text-anchor="middle" fill="#3DDC84">230V</text>` + Array.from({ length: 12 }, (_, i) => `<rect x="${55 + i * 4.6}" y="${h / 2 - 9}" width="2" height="18" fill="#141719"/>`).join('');
  if (k === 'shelf') g += `<rect x="12" y="${h - 6}" width="96" height="2" fill="#6a737b"/>`;
  if (k === 'odf') g += `<rect x="16" y="${h / 2 - 3}" width="88" height="6" rx="3" fill="none" stroke="#E6BE1E" stroke-width="1"/>`;
  if (['nvr', 'srv', 'gw', 'fw'].includes(k)) g += `<circle cx="12" cy="${h / 2}" r="1.6" fill="#3DDC84"/><rect x="${W - 40}" y="${h / 2 - 4}" width="26" height="8" rx="1" fill="#15181b"/>`;
  return `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" aria-hidden="true">${g}</svg>`; }
// componentes: un solo buscador para todo (patcheras, organizadores, PDU, rosetas, switches de marca…); se arrastran al rack o se tocan
function compBusca(q, gab) { const w = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const L = Object.keys(CAT).filter(k => { const K = CAT[k]; if (K.zu) return false; const t = (K.n + ' ' + K.g + ' ' + (K.marca ? K.rj + ' ' + (K.poe ? 'poe' : 'simple') : '') + ' ' + k + (k === 'pdu' ? ' pdu zapatilla energia regleta' : '') + (k === 'ups' ? ' energia bateria' : '') + (k === 'odf' ? ' empalme fusion' : '') + (k === 'org' ? ' peine' : '') + (k === 'ros' ? ' roseta' : '') + (K.sn ? ' sonoff ewelink sensor zigbee' : '') + (K.canal ? ' cablecanal ducto canaleta' : '') + (K.elec ? ' electrica tablero din' : '')).toLowerCase(); return w.length ? w.every(x => t.includes(x)) : !K.marca; });
  return (gab ? L.filter(k => !soloRack(k)) : L).slice(0, 140); }
const compLista = (L, gab) => L.length ? `<div class="red-gal">${L.map(k => `<button draggable="true" data-r="addc" data-v="${k}" title="Arrastralo ${gab ? 'a la placa' : 'al rack'} o tocalo">${mini(k)}<b>${esc(CAT[k].n)}</b>${CAT[k].marca ? `<span>${modTxt(CAT[k])}</span>` : gab ? '' : `<span>${CAT[k].U || 1}U</span>`}</button>`).join('')}</div>` : '<p class="red-nada">No hay componentes con eso.</p>';
// ---------- galería por secciones que se pliegan (como las bibliotecas de los programas de diagramas, pero moderna) ----------
// Arriba lo más usado por esta persona; después cada sección con su cantidad. En un gabinete primero va lo de gabinete y no aparecen las secciones de rack.
const SEC_RACK = ['Red', 'Patcheras', 'Orden y energía', 'Equipos', 'Apoyados en bandeja', 'Conversores de medios', 'Switches de marca', 'Routers de marca', 'Mis modelos', 'Sonoff'];
const SEC_GAB = ['Red', 'Gabinete: control de acceso', 'Gabinete: eléctrica', 'Gabinete: canalización', 'Gabinete: fibra', 'Gabinete: alarma y sensores', 'Gabinete: clima', 'Para gabinetes', 'Conversores de medios', 'Equipos', 'Switches de marca', 'Routers de marca', 'Mis modelos', 'Sonoff', 'Patcheras'];
const SEC_N = { 'Switches de marca': 'Switches de marca', 'Routers de marca': 'Routers y gateways de marca', 'Apoyados en bandeja': 'Apoyados en bandeja', 'Conversores de medios': 'Conversores', 'Para gabinetes': 'Gabinete', 'Gabinete: eléctrica': 'Eléctrica', 'Gabinete: canalización': 'Canalización', 'Gabinete: fibra': 'Fibra', 'Gabinete: alarma y sensores': 'Alarma y sensores', 'Gabinete: clima': 'Clima' };
const lsJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') || d; } catch (e) { return d; } }, lsP = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
function usado(tp) { const u = lsJ('ondi.red.usados', {}); u[tp] = (u[tp] || 0) + 1; lsP('ondi.red.usados', u); }
function masUsados(gab) { const u = lsJ('ondi.red.usados', {}), base = gab ? ['sw8', 'g-term2', 'g-toma2', 'g-fted12', 'g-paso', 'g-canal40'] : ['pc24', 'org', 'sw24', 'shelf', 'pdu', 'ups'];
  const L = Object.keys(u).filter(k => CAT[k]).sort((a, b) => u[b] - u[a]); for (const k of base) if (CAT[k] && !L.includes(k)) L.push(k); return L.slice(0, 6); }
function galCats(V, gab) { const orden = gab ? SEC_GAB : SEC_RACK, porG = {}; for (const k of Object.keys(CAT)) { const g = CAT[k].g; (porG[g] = porG[g] || []).push(k); }
  const cats = [['_usados', 'Más usados', masUsados(gab)], ...orden.filter(g => (porG[g] || []).length).map(g => [g, SEC_N[g] || g, porG[g]])];
  let cat = V.cat || lsJ('ondi.red.cat', '_usados'); if (!cats.some(x => x[0] === cat)) cat = '_usados'; return { cats, cat, L: cats.find(x => x[0] === cat)[2] }; }
function compPick(V, c) { const gab = !!(c && c.dim), G = galCats(V, gab);
  return `<div class="red-add${V.cq ? ' busca' : ''}"><input data-r="cq" type="search" placeholder="Buscar: switch 8 poe, ups, térmica, canaleta…" value="${esc(V.cq || '')}" aria-label="Buscar qué agregar" autocomplete="off">
    <div class="red-chips" role="group" aria-label="Categoría">${G.cats.map(([id, t, L]) => `<button data-r="gcat" data-v="${esc(id)}" class="${id === G.cat ? 'on' : ''}" aria-pressed="${id === G.cat}">${esc(t)}${id === '_usados' ? '' : ` <i>${L.length}</i>`}</button>`).join('')}</div>
    <div class="red-cres">${compLista(V.cq ? compBusca(V.cq, gab) : G.L, gab)}</div><p class="red-ayuda">${gab ? 'Tocalo y queda en el primer lugar libre de la placa, o arrastralo adonde va.' : 'Tocalo y queda en la primera U libre, o arrastralo a la U donde va.'}</p></div>`; }
// poner un componente en una U (o en la más cercana libre)
function poner(H, V, tp, u0) { const c = H.cabs[V.cid], K = CAT[tp]; if (!c || !K) return false; let u = 0;
  if (c.dim) { const it = { type: tp }, h = gHueco(c, it); if (!h) { const [w, hh] = gsz(it); H.aviso(`No entra: ${K.n} mide ${w} × ${hh} cm y no hay ese lugar libre en la placa`); return false; }
    let n = 1; while (c.items.some(x => x.iid === tp + n)) n++; c.items.push(Object.assign({ iid: tp + n, type: tp, u: 1, x: h[0], y: h[1] }, K.marca ? { modelo: K.n } : {})); V.sel = null; V.mpick = false; snd('equipo'); H.aviso(K.n + ' en la placa. Arrastralo a su lugar.'); return true; }
  const prueba = x => x >= 1 && entra(c, { type: tp, lado: V.cara }, x); if (u0 && prueba(u0)) u = u0; else if (u0) { for (let d = 1; d <= c.cap && !u; d++) { if (prueba(u0 - d)) u = u0 - d; else if (prueba(u0 + d)) u = u0 + d; } } else for (let x = 1; x + K.U - 1 <= c.cap && !u; x++) if (prueba(x)) u = x;
  if (!u) { snd('no'); H.aviso('No hay lugar: quitá un equipo o usá un rack más grande'); return false; }
  let n = 1; while (c.items.some(x => x.iid === tp + n)) n++; c.items.push(Object.assign({ iid: tp + n, type: tp, u }, K.marca ? { modelo: K.n } : {}, V.cara === 't' ? { lado: 't' } : {})); c.items.sort((x, y) => x.u - y.u); V.sel = null; V.mpick = false; snd('equipo', K.U > 2 || tp === 'ups' ? 0.78 : 1); H.aviso(K.n + ' en la U' + u + '. Tocalo para ponerle nombre, modelo y serie.'); return true; }
// sonidos al editar (sonido.js común); si no está cargado, no hace nada
const snd = (n, k) => { try { if (window.UTsonido) window.UTsonido.tocar(n, k); } catch (e) {} };
// cambiar el nombre en el mismo lugar: rack (título) o equipo (en el dibujo)
function renombrar(el, v) { const { H, V } = el.__red, c = H.cabs[V.cid]; if (!c || !H.editar()) return; const esR = v === 'rack', it = esR ? null : itemDe(c, v.slice(3)); if (!esR && !it) return;
  const ref = esR ? el.querySelector('.red-tt h3 span') : el.querySelector(`[data-nm="${CSS.escape(it.iid)}"]`); if (!ref) return; const r = ref.getBoundingClientRect(), base = el.getBoundingClientRect();
  const inp = document.createElement('input'); inp.className = 'red-ren'; inp.maxLength = 50; inp.value = esR ? (c.nombre || '') : (it.name || ''); inp.placeholder = esR ? 'Nombre del rack' : nomIt({ type: it.type });
  Object.assign(inp.style, { left: (r.left - base.left - 6) + 'px', top: (r.top - base.top - 6) + 'px', width: Math.max(220, r.width + 40) + 'px' }); el.style.position = el.style.position || 'relative'; el.appendChild(inp); inp.focus(); inp.select();
  let hecho = false; const fin = ok => { if (hecho) return; hecho = true; const val = inp.value.trim(); inp.remove(); if (!ok) return; if (esR) { if (val) c.nombre = val; else delete c.nombre; } else { if (val) it.name = val; else delete it.name; } guarda(H); V._mismo = true; pintar(el, H, V); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); }); inp.addEventListener('blur', () => fin(true)); inp.addEventListener('click', e => e.stopPropagation(), true); }
// arrastrar un componente desde la lista hasta una U del dibujo
function soltar(el) { const zona = () => el.querySelector('.red-svg'), uDe = (svg, y) => { const c = el.__red.H.cabs[el.__red.V.cid], r = svg.getBoundingClientRect(), k = (30 + c.cap * 56 + 30) / r.height; return Math.max(1, Math.min(c.cap, Math.floor(((y - r.top) * k - 30) / 56) + 1)); };
  let marca = null; const limpia = () => { if (marca) marca.remove(); marca = null; };
  el.addEventListener('dragstart', e => { const b = e.target.closest && e.target.closest('[data-r="addc"]'); if (!b) return; e.dataTransfer.setData('text/x-ondi-comp', b.dataset.v); e.dataTransfer.effectAllowed = 'copy'; el.__arrComp = b.dataset.v; });
  el.addEventListener('dragover', e => { const svg = zona(); if (!el.__arrComp || !svg || !svg.contains(e.target)) { limpia(); return; } if (el.__red.H.cabs[el.__red.V.cid].dim) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; return; } e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; const c = el.__red.H.cabs[el.__red.V.cid], K = CAT[el.__arrComp], u = uDe(svg, e.clientY), ok = entra(c, { type: el.__arrComp, lado: el.__red.V.cara }, u);
    if (!marca) { marca = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); marca.setAttribute('class', 'r-dz'); marca.setAttribute('x', 46); marca.setAttribute('width', 608); marca.setAttribute('rx', 3); svg.appendChild(marca); }
    marca.setAttribute('y', 30 + (u - 1) * 56 + 1); marca.setAttribute('height', K.U * 56 - 2); marca.classList.toggle('no', !ok); });
  el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) limpia(); });
  el.addEventListener('dragend', () => { el.__arrComp = null; limpia(); });
  el.addEventListener('drop', e => { const svg = zona(), tp = el.__arrComp; limpia(); el.__arrComp = null; if (!svg || !tp || !svg.contains(e.target)) return; e.preventDefault(); const { H, V } = el.__red; if (!H.editar()) return; if (H.cabs[V.cid].dim && soloRack(tp)) { H.aviso(CAT[tp].n + ': va atornillado a un rack. En un gabinete la placa es lisa.'); return; } if (poner(H, V, tp, uDe(svg, e.clientY))) { guarda(H); V._mismo = true; pintar(el, H, V); } }); }
const COL = { azul: ['Azul', '#2F6FD6'], gris: ['Gris', '#8D979F'], blanco: ['Blanco', '#E9ECEE'], amarillo: ['Amarillo', '#E6BE1E'], verde: ['Verde', '#2E9E5B'], rojo: ['Rojo', '#D2474B'], naranja: ['Naranja', '#E07A1F'], violeta: ['Violeta', '#8E5BD0'], negro: ['Negro', '#3A4046'], aqua: ['Aguamarina', '#35C2C1'] };
// colores de los hilos de fibra, norma TIA-598
const TIA = [['azul', '#2F6FD6'], ['naranja', '#E07A1F'], ['verde', '#2E9E5B'], ['marrón', '#8A5A3C'], ['gris', '#8D979F'], ['blanco', '#EDEFF1'], ['rojo', '#D2474B'], ['negro', '#23272B'], ['amarillo', '#E6BE1E'], ['violeta', '#8E5BD0'], ['rosa', '#E58FB1'], ['aguamarina', '#35C2C1']];
const hiloCol = h => TIA[(h - 1) % 12];
// equipos que no se atornillan al rack: van apoyados en una bandeja fija (la bandeja va incluida en sus U)
// cm: ancho y alto del frente en centímetros (para el gabinete); ant: lleva antenas
Object.assign(CAT, {
  'ap-ont-antel': { n: 'Router de Antel ZTE (ONT de fibra)', U: 2, rj: 4, fo: 1, con: 'SC/APC', g: 'Apoyados en bandeja', marca: 'ZTE', modelo: 'Router de Antel (ONT)', apo: true, color: 'blanco', ant: true, cm: [25, 17],
    desc: 'No es de rack: va apoyado en una bandeja · fibra PON SC/APC (verde) · LAN 1 a 4 · teléfono · Wi-Fi · fuente externa de 12 V' },
  'ap-router': { n: 'Router o módem de escritorio', U: 2, rj: 4, g: 'Apoyados en bandeja', apo: true, color: 'blanco', ant: true, cm: [22, 15], desc: 'No es de rack: va apoyado en una bandeja · 4 puertos LAN · fuente externa' },
  'ap-sw8': { n: 'Switch de escritorio 8 puertos', U: 1, rj: 8, g: 'Apoyados en bandeja', apo: true, cm: [16, 3], desc: 'No es de rack: va apoyado en una bandeja · 8 puertos · fuente externa' },
  'ap-nvr': { n: 'NVR o DVR de escritorio', U: 2, rj: 1, g: 'Apoyados en bandeja', apo: true, cm: [26, 5], desc: 'No es de rack: va apoyado en una bandeja · 1 puerto de red · fuente externa' },
  'ap-pc': { n: 'Mini PC o equipo chico', U: 2, rj: 1, g: 'Apoyados en bandeja', apo: true, cm: [12, 4], desc: 'No es de rack: va apoyado en una bandeja · 1 puerto de red' } });
const hiloTxt = (h, F) => `hilo ${h} · ${hiloCol(h)[0]}${F && F.hilos > 12 ? ' · tubo ' + Math.ceil(h / 12) : ''}`;
const CATS = ['Cat 5e', 'Cat 6', 'Cat 6A', 'Cat 7', 'Coaxial', 'Otro'];
const POE = { af: '802.3af · 15 W', at: '802.3at · 30 W', bt60: '802.3bt · 60 W', bt90: '802.3bt · 90 W', pas: 'Pasivo 24 V' };
const VEL = ['100 M', '1 G', '2,5 G', '10 G'];
const CERT = { ok: 'Aprobado', falla: 'Falló' };
const FTIPO = { os2: ['Monomodo OS2 (9/125)', 'amarillo'], om3: ['Multimodo OM3 (50/125)', 'aqua'], om4: ['Multimodo OM4 (50/125)', 'aqua'], om2: ['Multimodo OM2 (50/125)', 'naranja'], drop: ['Drop monomodo G.657 (1 o 2 hilos)', 'negro'], adss: ['Autosoportada ADSS monomodo', 'negro'] };
const FCON = { 'lc-upc': 'LC/UPC', 'lc-apc': 'LC/APC', 'sc-upc': 'SC/UPC', 'sc-apc': 'SC/APC' };
const FTEND = ['Aéreo', 'Ducto', 'Bandeja', 'Enterrada'];
// equipo apoyado en su bandeja (router de Antel, switch de escritorio…)
// miniatura de lo que va en la placa del gabinete: la forma a escala (térmicas finitas, canal largo, prensacables redondo), en claro como en la foto
function miniGab(K, t) { const W = 120, H = 30, gw = K.gw || 10, gh = K.gh || 6, e = Math.min(110 / gw, 26 / gh), w = gw * e, h = gh * e, x = (W - w) / 2, y = (H - h) / 2;
  const fondo = t === 'fte' ? '#C9CDD1' : t === 'din' ? '#B9BEC3' : t === 'odf' ? '#2A3036' : '#E9EBEC'; let g = '';
  if (K.prensa) return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><circle cx="60" cy="15" r="11" fill="#DADDE0" stroke="#59636C" stroke-width="1.5"/><circle cx="60" cy="15" r="4.5" fill="#39424a"/></svg>`;
  g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fondo}" stroke="#8D979F" stroke-width=".8"/>`;
  if (esLlave(K)) g += llaveSVG(K, { pol: Math.round(gw / 1.8) }, x, y, w, h);
  else if (t === 'term') { const n = Math.max(1, Math.round(gw / 1.8)); for (let i = 0; i < n; i++) g += `<rect x="${x + w * (i + 0.25) / n}" y="${y + h * 0.38}" width="${w * 0.5 / n}" height="${h * 0.26}" rx="1" fill="${K.elec === 'dif' ? '#E0A21A' : K.elec === 'sobre' ? '#D5483F' : '#2F6FD6'}"/>`; }
  if (t === 'pdu') { const n = K.tom || 2; for (let i = 0; i < n; i++) g += `<circle cx="${x + w * (i + 0.5) / n}" cy="${y + h / 2}" r="${Math.min(h * 0.32, w / n * 0.32)}" fill="#F4F5F6" stroke="#59636C"/>`; }
  if (K.canal) { const v = gh > gw; for (let i = 1; i < 14; i++) g += v ? `<line x1="${x}" x2="${x + w * 0.3}" y1="${y + h * i / 14}" y2="${y + h * i / 14}" stroke="#6E777F"/>` : `<line y1="${y}" y2="${y + h * 0.3}" x1="${x + w * i / 14}" x2="${x + w * i / 14}" stroke="#6E777F"/><line y1="${y + h}" y2="${y + h * 0.7}" x1="${x + w * i / 14}" x2="${x + w * i / 14}" stroke="#6E777F"/>`; }
  if (K.elec === 'tierra') g += tierraSVG({ bus: 2 }, x, y, w, h);
  if (K.vent) g += `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${Math.min(w, h) * 0.4}" fill="#DADDE0" stroke="#59636C"/><circle cx="${x + w / 2}" cy="${y + h / 2}" r="${Math.min(w, h) * 0.1}" fill="#39424a"/>`;
  if (K.luz) g += `<rect x="${x + 2}" y="${y + h * 0.3}" width="${w - 4}" height="${h * 0.4}" rx="${h * 0.2}" fill="#FFF3C4" stroke="#E0A21A" stroke-width=".8"/>`;
  if (K.bat) g += `<rect x="${x + w * 0.12}" y="${y - 1.5}" width="${w * 0.12}" height="3" fill="#D5483F"/><rect x="${x + w * 0.76}" y="${y - 1.5}" width="${w * 0.12}" height="3" fill="#39424a"/>`;
  if (K.sens) g += `<rect x="${x + w * 0.2}" y="${y + h * 0.55}" width="${w * 0.6}" height="${Math.max(2, h * 0.2)}" rx="1" fill="${K.sens}"/>`;
  if (K.led) g += `<circle cx="${x + w - 4}" cy="${y + h - 4}" r="1.8" fill="${K.led}"/>`;
  if (t === 'odf') g += `<rect x="${x + 3}" y="${y + h / 2 - 3}" width="${w - 6}" height="6" rx="3" fill="none" stroke="#E6BE1E"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${g}</svg>`; }
function miniApo(K, W, h) { const bl = K.color === 'blanco', bw = Math.min(84, 26 + (K.rj || 0) * 7 + (K.fo || 0) * 8), bx = W - bw - 10, bh = Math.max(6, h * 0.45), by = h - 4 - bh;
  let g = `<rect x="10" y="${h - 4}" width="100" height="2" fill="#6a737b"/>`; if (K.ant) for (const ax of [bx + 3, bx + bw - 6]) g += `<rect x="${ax}" y="2" width="3" height="${by}" rx="1.2" fill="${bl ? '#E4E7E9' : '#3A4148'}" stroke="rgba(0,0,0,.3)" stroke-width=".5"/>`;
  g += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2" fill="${bl ? '#F2F3F4' : '#2A3036'}" stroke="rgba(0,0,0,.35)"/>`; for (let i = 0; i < 4; i++) g += `<circle cx="${bx + 6 + i * 4}" cy="${by + 2.6}" r=".9" fill="${i < 2 ? '#3DDC84' : '#9AA3AA'}"/>`;
  return `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" aria-hidden="true">${g}</svg>`; }
// conversor suelto sobre su bandeja, o el chasis con sus tarjetas
function miniMC(K, W, h) { let g = `<rect x="1" y="1" width="${W - 2}" height="${h - 2}" rx="2" fill="#2A3036" stroke="rgba(0,0,0,.35)"/>`;
  if (K.slots) for (let i = 0; i < K.slots; i++) { const x = 16 + i * 6.4; g += `<rect x="${x}" y="3" width="5.2" height="${h - 6}" rx=".6" fill="#C9CFD4"/><rect x="${x + 1.4}" y="6" width="2.4" height="3" fill="#2F6FD6"/><rect x="${x + 1}" y="${h - 11}" width="3.2" height="3" fill="#30363C"/>`; }
  else { g += `<rect x="10" y="${h - 4}" width="100" height="2" fill="#6a737b"/><rect x="34" y="3" width="52" height="${h - 7}" rx="1.5" fill="#D9DEE2"/>`;
    for (let i = 0; i < (K.fo || 0); i++) g += `<rect x="${38 + i * 7}" y="${h / 2 - 4}" width="5.5" height="5.5" rx=".6" fill="#2F6FD6"/>`; if (K.sfp) g += `<rect x="38" y="${h / 2 - 3.5}" width="9" height="5" rx=".6" fill="none" stroke="#30363C" stroke-width=".8"/>`;
    g += `<rect x="72" y="${h / 2 - 4}" width="8" height="6" rx=".6" fill="#30363C"/><circle cx="62" cy="${h / 2 - 1}" r="1" fill="#3DDC84"/>`; }
  return `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" aria-hidden="true">${g}</svg>`; }
const PIEL = { plata: 'Plata', grafito: 'Grafito', azul: 'Azul oscuro', negro: 'Negro' };
const EST = { ok: 'en línea', warn: 'atención', crit: 'sin señal' };

/* ---------- datos ---------- */
// frentes de las patcheras de fibra modulares (02/12): cada lugar del chasis lleva una placa de cuplas, un casete o un ciego.
// f: conectores, por: conectores por cupla (simplex 1, dúplex 2, quad 4), apc: pulido APC (cupla verde)
const MODF = { sc6: { n: 'Cuplas SC simplex (6)', con: 'SC', f: 6, por: 1 }, sc6a: { n: 'Cuplas SC/APC simplex (6, verdes)', con: 'SC', f: 6, por: 1, apc: 1 },
  sc12: { n: 'Cuplas SC dúplex (12)', con: 'SC', f: 12, por: 2 }, sc12a: { n: 'Cuplas SC/APC dúplex (12, verdes)', con: 'SC', f: 12, por: 2, apc: 1 },
  lc12: { n: 'Cuplas LC dúplex (12)', con: 'LC', f: 12, por: 2 }, lc12a: { n: 'Cuplas LC/APC dúplex (12, verdes)', con: 'LC', f: 12, por: 2, apc: 1 },
  lc24: { n: 'Cuplas LC quad (24)', con: 'LC', f: 24, por: 4 }, lc24a: { n: 'Cuplas LC/APC quad (24, verdes)', con: 'LC', f: 24, por: 4, apc: 1 },
  cas12: { n: 'Casete MPO de 12 (LC)', con: 'LC', f: 12, por: 2, cas: 'MPO' }, cas24: { n: 'Casete MPO de 24 (LC)', con: 'LC', f: 24, por: 2, cas: 'MPO' },
  case12: { n: 'Casete de empalme de 12 (LC)', con: 'LC', f: 12, por: 2, cas: 'empalme' }, ciego: { n: 'Ciego', f: 0 } };
const LETRA = 'ABCDEFGH', FPU = it => +it.fpu === 4 ? 4 : 3;
const modsDe = it => { const K = CAT[it.type] || {}, n = (K.U || 1) * FPU(it), m = (Array.isArray(it.mods) ? it.mods : []).slice(0, n).map(x => MODF[x] ? x : 'ciego'); while (m.length < n) m.push(!Array.isArray(it.mods) && !m.length ? 'sc12' : 'ciego'); return m; };
const puertos = (type, it) => { const c = CAT[type] || {}, out = [];
  if (c.mod && it) { let n = 0; modsDe(it).forEach((code, s) => { const M = MODF[code]; for (let k = 1; k <= M.f; k++) out.push({ id: 'f' + (s + 1) + '.' + k, k: 'fo', n: ++n, slot: s, ix: k, con: M.con, apc: !!M.apc }); }); return out; } for (let i = 1; i <= (c.rj || 0); i++) out.push({ id: 'p' + i, k: 'rj', n: i }); for (let i = 1; i <= (c.sfp || 0); i++) out.push({ id: 's' + i, k: 'sfp', n: i }); const nf = it && +it.fo > 0 ? +it.fo : (c.fo || 0); for (let i = 1; i <= nf; i++) out.push(it && it.con ? { id: 'f' + i, k: 'fo', n: i, con: it.con, apc: !!it.apc } : { id: 'f' + i, k: 'fo', n: i }); return out; };
const itemDe = (c, iid) => c && (c.items.find(x => x.iid === iid) || (c.pdu0 || []).find(x => x.iid === iid));
const Z0 = c => c && !c.dim && Array.isArray(c.pdu0) ? c.pdu0 : [];   // regletas verticales 0U del rack
const esPP = it => !!(it && CAT[it.type] && !CAT[it.type].mc && !CAT[it.type].apo && (CAT[it.type].pp || CAT[it.type].fo));
const esSW = it => !!(it && CAT[it.type] && (CAT[it.type].rj || CAT[it.type].sfp) && !CAT[it.type].pp && !CAT[it.type].mc && !['nvr', 'srv', 'eqx'].includes(tb(it)));
// equipos activos: los que se enchufan a una toma de la regleta
const SOLO_RACK = ['org', 'blank'], soloRack = k => SOLO_RACK.includes((CAT[k] || {}).base || k);
const ACT = it => { const t = tb(it); return !!(it && !esPP(it) && !['pdu', 'org', 'blank', 'shelf', 'odf', 'term', 'born', 'din'].includes(t)); };
const tb = it => (it && CAT[it.type] && CAT[it.type].base) || (it && it.type);
const nomIt = it => it ? (it.name || (CAT[it.type] || {}).n || it.type) : '—';
const nomP = (it, pid) => { const K = (it && CAT[it.type]) || {}; if (K.mod && /^f\d+\./.test(pid)) { const [a, b] = pid.slice(1).split('.'); return 'frente ' + (LETRA[a - 1] || a) + ' · conector ' + b; } if (K.apo) return pid[0] === 'f' ? 'fibra (PON)' : pid[0] === 's' ? 'SFP ' + pid.slice(1) : 'LAN ' + pid.slice(1); if (K.mc) { const t = pid[0] === 'p' ? 'cobre' : pid[0] === 's' ? 'SFP' : K.fo === 2 ? (pid === 'f1' ? 'fibra TX' : 'fibra RX') : 'fibra'; return K.slots ? 'lugar ' + pid.slice(1) + ' · ' + t : 'puerto ' + t; } return (pid[0] === 's' ? 'SFP ' : esPP(it) ? 'boca ' : 'puerto ') + pid.slice(1); };
const pd = (c, iid, pid, crear) => { if (crear) { const a = c.ports[iid] = c.ports[iid] || {}; return a[pid] = a[pid] || {}; } return ((c.ports[iid] || {})[pid]) || {}; };
// cobre con cobre, fibra con fibra (patchera de fibra y SFP): un patch cord de cobre no entra en un puerto de fibra
const medio = (c, iid, pid) => { const it = c.items.find(x => x.iid === iid), p = it ? puertos(it.type, it).find(x => x.id === pid) : null; return p ? (p.k === 'rj' ? 'cobre' : 'fibra') : ''; };
const noEntra = (c, a, b) => { const m1 = medio(c, a[0], a[1]), m2 = medio(c, b[0], b[1]); return m1 && m2 && m1 !== m2 ? (m1 === 'cobre' ? 'Ese puerto es de fibra: un patch cord de cobre no entra ahí' : 'Ese puerto es de cobre: va un patch cord de cobre, no uno de fibra') : ''; };
const lk = (c, iid, pid) => c.links.find(l => (l[0][0] === iid && l[0][1] === pid) || (l[1][0] === iid && l[1][1] === pid));
const otro = (l, iid, pid) => l[0][0] === iid && l[0][1] === pid ? l[1] : l[0];
// conectar o sacar un patch cord desde afuera (el inspector 3D): devuelve los enlaces nuevos del rack o un texto con por qué no se puede
function enlazar(c, a, b) { if (!c) return 'Ese rack no está en la documentación'; const hay = q => { const it = itemDe(c, q[0]); return !!it && puertos(it.type, it).some(x => x.id === q[1]); };
  if (!hay(a) || !hay(b)) return 'Esa boca no está en la documentación'; if (a[0] === b[0] && a[1] === b[1]) return 'Es la misma boca'; const no = noEntra(c, a, b); if (no) return no;
  const L = (c.links || []).filter(l => l !== lk(c, a[0], a[1]) && l !== lk(c, b[0], b[1])); L.push([[a[0], a[1]], [b[0], b[1]]]); return L; }
function desenlazar(c, iid, pid) { if (!c) return 'Ese rack no está en la documentación'; const l = lk(c, iid, pid); if (!l) return 'Esa boca no tiene cable'; return (c.links || []).filter(x => x !== l); }
const fibDe = (H, id) => H.fibs.find(f => f.id === id);
const fibCol = F => COL[(FTIPO[(F && F.tipo) || 'os2'] || FTIPO.os2)[1]][1];
const pcCol = (H, c, l) => { if (l[2] && l[2].col && COL[l[2].col]) return COL[l[2].col][1];
  for (const e of [l[0], l[1]]) { const f = pd(c, e[0], e[1]).fib; if (f) return fibCol(fibDe(H, f[0])); }
  return (l[0][1][0] === 'f' || l[1][1][0] === 'f' || (l[0][1][0] === 's' && l[1][1][0] === 's')) ? COL.amarillo[1] : COL.azul[1]; };
// equipos de campo: lo que llega por cable a una boca de patchera o a un puerto de switch (cámaras, Wi-Fi, control de acceso, teléfonos…)
// [tipo, nombre, prefijo del código, grupo]
const TCAMPO = [['cam-bullet', 'Cámara bullet', 'CAM-', 'Cámaras'], ['cam-domo', 'Cámara domo', 'CAM-', 'Cámaras'], ['cam-ptz', 'Cámara PTZ', 'CAM-', 'Cámaras'], ['cam-fish', 'Cámara 360° (ojo de pez)', 'CAM-', 'Cámaras'], ['cam-lpr', 'Cámara lectora de matrículas', 'CAM-', 'Cámaras'],
  ['ap', 'Access point de techo', 'AP-', 'Wi-Fi'], ['ap-pared', 'Access point de pared', 'AP-', 'Wi-Fi'], ['ap-ext', 'Access point exterior', 'AP-', 'Wi-Fi'],
  ['acc-ctrl', 'Controladora de puertas', 'CA-', 'Control de acceso'], ['acc-term', 'Terminal de acceso (huella, cara o tarjeta)', 'TA-', 'Control de acceso'], ['acc-reloj', 'Reloj de asistencia', 'REL-', 'Control de acceso'], ['acc-porter', 'Videoportero IP', 'POR-', 'Control de acceso'], ['acc-mol', 'Molinete o barrera', 'MOL-', 'Control de acceso'],
  ['tel', 'Teléfono IP', 'TEL-', 'Oficina'], ['pc', 'PC', 'PC-', 'Oficina'], ['imp', 'Impresora', 'IMP-', 'Oficina'], ['tv', 'TV o pantalla', 'TV-', 'Oficina'],
  ['alarma', 'Central de alarma', 'ALA-', 'Otros'], ['sensor', 'Sensor IP', 'SEN-', 'Otros'], ['parlante', 'Parlante IP', 'PAR-', 'Otros'], ['otro', 'Otro equipo', 'EQ-', 'Otros']];
const TCN = Object.fromEntries(TCAMPO.map(x => [x[0], x])), tcNom = x => (TCN[x.t] || TCN.otro)[1];
const tcOpts = cur => [...new Set(TCAMPO.map(x => x[3]))].map(g => `<optgroup label="${g}">${TCAMPO.filter(x => x[3] === g).map(x => `<option value="${x[0]}"${cur === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</optgroup>`).join('');
const campoL = H => H.campo ? H.campo() : [];
const mqDevs = H => { const ids = new Set(campoL(H).map(x => x.id)); return H.devs().filter(d => !ids.has(d.id)); };
const todosDevs = H => { const est = Object.fromEntries(H.devs().map(d => [d.id, d.estado])); return [...mqDevs(H), ...campoL(H).map(x => ({ id: x.id, nombre: x.nombre || tcNom(x), lugar: x.lugar || '', estado: est[x.id] || '', campo: x }))]; };
// todas las bocas de cobre (patcheras y switches) para conectar un equipo desde la lista
function bocasL(H) { const out = []; for (const cid of Object.keys(H.cabs).sort()) { const c = H.cabs[cid]; for (const it of c.items) { if (!esPP(it) && !esSW(it)) continue; for (const p of puertos(it.type, it)) if (p.k === 'rj') out.push({ cid, v: cid + '|' + it.iid + '|' + p.id, t: corto(nomIt(it), 26) + ' · ' + nomP(it, p.id), dev: pd(c, it.iid, p.id).dev || '' }); } } return out; }
// modelos a medida («Mis modelos»): switches, routers, NVR o equipos que no están en el catálogo; se guardan con el cliente
const MBASE = { sw: 'Switch', gw: 'Router', nvr: 'NVR o DVR', srv: 'Servidor', act: 'Otro equipo activo' };
function registrar(L) { for (const m of (L || [])) CAT['u-' + m.id] = { n: m.n || 'Equipo a medida', U: +m.U || 1, rj: +m.rj || 0, sfp: +m.sfp || 0, poe: +m.poe || 0, w: 0, g: 'Mis modelos', marca: m.marca || 'Mis modelos', modelo: m.n || '', base: m.base === 'sw' ? undefined : m.base === 'act' ? 'eqx' : m.base, mio: true }; }
const formModelo = V => { const f = V.fm || {}, fi = (k, v, x) => `<input data-r="fm" data-k="${k}" value="${esc(v)}" ${x}>`;
  return `<div class="red-nm"><div class="red-sec">Modelo a medida</div>${campo('Tipo', `<select data-r="fm" data-k="base">${Object.entries(MBASE).map(([k, t]) => opt(k, t, f.base || 'sw')).join('')}</select>`)}
  <div class="red-g2">${campo('Nombre', fi('n', f.n || '', 'maxlength="60" placeholder="Ej.: Switch Hikvision 8 PoE"'))}${campo('Marca', fi('marca', f.marca || '', 'maxlength="30" placeholder="Ej.: Hikvision"'))}
  ${campo('Puertos de cobre', fi('rj', f.rj ?? 8, 'type="number" min="0" max="96" inputmode="numeric"'))}${campo('De esos, con PoE', fi('poe', f.poe ?? 0, 'type="number" min="0" max="96" inputmode="numeric"'))}
  ${campo('Puertos de fibra (SFP)', fi('sfp', f.sfp ?? 2, 'type="number" min="0" max="48" inputmode="numeric"'))}${campo('Alto', `<select data-r="fm" data-k="U">${[1, 2, 3, 4].map(u => opt(u, u + 'U', f.U || 1)).join('')}</select>`)}</div>
  <div class="red-g"><button class="red-b pri" data-r="mcrear">Crear y poner en el rack</button><button class="red-b" data-r="nmod">Cancelar</button></div><p class="red-ayuda">Queda en «Mis modelos» para usarlo en los otros racks de este cliente.</p></div>`; };
function nuevoCampo(H, t) { const L = campoL(H), T = TCN[t] || TCN.otro, usados = new Set([...L.map(x => x.id), ...H.devs().map(d => d.id)]); let n = 1; while (usados.has(T[2] + String(n).padStart(2, '0'))) n++; const x = { id: T[2] + String(n).padStart(2, '0'), t: T[0] }; L.push(x); return x; }
// sites del cliente (Balanza, Oficinas…): el site de un rack es su «lugar»; el de un equipo, el que tiene anotado o el del rack donde está conectado.
// No hay una lista aparte: un site nuevo se crea escribiéndolo en un rack o en un equipo.
const siteRack = (H, cid) => ((H.cabs[cid] || {}).lugar) || (H.lugarDe ? H.lugarDe(cid) : '') || '';
const siteEq = (H, x) => x.site || (() => { const w = dondeCampo(H, x.id)[0]; return w ? siteRack(H, w[0]) : ''; })();
const sitesDe = H => [...new Set([...Object.keys(H.cabs).map(k => siteRack(H, k)), ...(H.sites ? H.sites() : []), ...campoL(H).map(x => x.site)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
const sitesDL = H => `<datalist id="red-sites">${sitesDe(H).map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
function dondeCampo(H, id) { const out = []; for (const cid in H.cabs) { const c = H.cabs[cid]; for (const iid in c.ports) for (const pid in c.ports[iid]) if (c.ports[iid][pid].dev === id) { const it = itemDe(c, iid); if (it) out.push([cid, it, pid]); } } return out; }
const mapaDevs = H => Object.fromEntries(todosDevs(H).map(d => [d.id, d]));
const nomDev = d => d ? (d.nombre ? d.nombre + ' (' + d.id + ')' : d.id) : '';

// el puerto de otro switch que se vio del otro lado (p.enl = [rack, equipo, puerto], lo pone «Armar los racks»). Vale mientras los dos se apunten y no haya un patch cord anotado
const enlDe = (H, cid, iid, pid) => { const e = pd(H.cabs[cid], iid, pid).enl, c = e && H.cabs[e[0]]; return c && itemDe(c, e[1]) && !lk(c, e[1], e[2]) ? [e[0], e[1], e[2]] : null; };
function enlazarVisto(H, a, b, auto) { for (const [x, y] of [[a, b], [b, a]]) { quitaEnl(H, ...x); const p = pd(H.cabs[x[0]], x[1], x[2], true); p.enl = y.slice(); if (auto) p.auto = auto; } }
function quitaEnl(H, cid, iid, pid) { const p = pd(H.cabs[cid], iid, pid), e = p.enl; if (!e) return; delete p.enl; const q = H.cabs[e[0]] && pd(H.cabs[e[0]], e[1], e[2]); if (q && q.enl && q.enl[0] === cid && q.enl[1] === iid && q.enl[2] === pid) delete q.enl; }

/* recorrido completo de una boca: sigue patch cords, cables y fibras, también de un rack a otro */
function cadena(H, cid, iid, pid) {
  const visto = new Set([cid + '|' + iid + '|' + pid]), nodo = (a, b, c) => ({ t: 'p', cid: a, iid: b, pid: c });
  const andar = porPC => { const out = []; let cur = [cid, iid, pid], via = porPC;
    for (let n = 0; n < 40; n++) { const c = H.cabs[cur[0]]; if (!c) break;
      if (via) { const l = lk(c, cur[1], cur[2]); if (!l) break; const o = otro(l, cur[1], cur[2]), k = cur[0] + '|' + o[0] + '|' + o[1]; if (visto.has(k) || !itemDe(c, o[0])) break; visto.add(k);
        out.push({ t: 'pc', l, cid: cur[0] }, nodo(cur[0], o[0], o[1])); cur = [cur[0], o[0], o[1]]; via = false; continue; }
      const p = pd(c, cur[1], cur[2]);
      if (p.fib) { const F = fibDe(H, p.fib[0]); let far = null;
        for (const c2 in H.cabs) { const cc = H.cabs[c2]; for (const i2 in cc.ports) for (const p2 in cc.ports[i2]) { const f = cc.ports[i2][p2].fib; if (f && f[0] === p.fib[0] && f[1] === p.fib[1] && !(c2 === cur[0] && i2 === cur[1] && p2 === cur[2]) && itemDe(cc, i2)) far = [c2, i2, p2]; } }
        out.push({ t: 'fo', F, id: p.fib[0], hilo: p.fib[1] });
        if (!far) { out.push({ t: 'fin', txt: F ? 'sin conectar en ' + ((F.from === cur[0] ? F.to : F.from) || 'la otra punta') : 'fibra sin dibujar' }); break; }
        const k = far.join('|'); if (visto.has(k)) break; visto.add(k); out.push(nodo(far[0], far[1], far[2])); cur = far; via = true; continue; }
      const en = !lk(c, cur[1], cur[2]) && enlDe(H, cur[0], cur[1], cur[2]); if (en) { const k = en.join('|'); if (visto.has(k)) break; visto.add(k); out.push({ t: 'en', fo: cur[2][0] === 's', p }, nodo(en[0], en[1], en[2])); cur = en; via = true; continue; }
      if (p.dev || p.txt || p.ros) out.push({ t: 'cb', p }, ...(p.ros ? [{ t: 'ros', p }] : []), ...(p.ros || p.pcm || p.pcc ? [{ t: 'pce', p }] : []), { t: 'eq', dev: p.dev || null, txt: p.txt || (p.dev ? '' : 'equipo sin anotar') });
      break; }
    return out; };
  const a = andar(true), b = andar(false); let ch = [...a.reverse(), nodo(cid, iid, pid), ...b];
  // el equipo de la punta va último; si las dos puntas son puertos, se empieza por la boca elegida
  if (ch[0].t === 'eq' || ch[0].t === 'fin' || (!b.length && a.length && ch[ch.length - 1].t === 'p')) ch = ch.reverse();
  return ch; }
function estadoP(H, devs, cid, iid, pid) { const ch = cadena(H, cid, iid, pid), eq = ch.find(x => x.t === 'eq');
  if (eq && eq.dev) { const d = devs[eq.dev]; return d ? d.estado || 'ok' : 'uso'; } return ch.length > 1 ? 'uso' : ''; }

// enlaces de un switch que terminan en otro switch (por patch cord o por fibra, en este rack o en otro)
function subidas(H, cid, iid) { const c = H.cabs[cid], it = itemDe(c, iid), out = [], mio = x => x.t === 'p' && x.cid === cid && x.iid === iid; if (!it) return out;
  for (const p of puertos(it.type, it)) { let ch = cadena(H, cid, iid, p.id); if (ch.length < 3) continue; if (!mio(ch[0])) ch = ch.slice().reverse(); const fin = ch[ch.length - 1];
    if (!mio(ch[0]) || fin.t !== 'p' || mio(fin) || !esSW(itemDe(H.cabs[fin.cid], fin.iid))) continue; out.push({ ch, fin }); }
  return out; }
// árbol de la red: desde el firewall, el router o el switch principal hacia abajo. Devuelve, para cada switch, por dónde sube
function arbol(H) { const sw = []; for (const cid in H.cabs) for (const it of H.cabs[cid].items) if (esSW(it)) sw.push([cid, it]); if (!sw.length) return {};
  const pref = t => sw.find(x => tb(x[1]) === t), raiz = pref('fw') || pref('gw') || pref('swc') || sw[0], padre = {}, cola = [raiz[0] + '|' + raiz[1].iid], visto = new Set(cola);
  while (cola.length) { const k = cola.shift(), [cid, iid] = k.split('|'); for (const s of subidas(H, cid, iid)) { const k2 = s.fin.cid + '|' + s.fin.iid; if (visto.has(k2)) { if (padre[k2] && padre[k2].de === k) padre[k2].n++; continue; }
      visto.add(k2); padre[k2] = { de: k, n: 1, ch: s.ch.slice().reverse() }; cola.push(k2); } }
  return padre; }
function alPrincipal(H, cid, iid) { const P = arbol(H), out = []; let k = cid + '|' + iid; while (P[k] && out.length < 6) { out.push(P[k]); k = P[k].de; } return out; }
// si se cae: todo lo que queda sin red cuando un switch (o el router) deja de andar. Sale de lo anotado: los switches que cuelgan de él por el árbol
// y, de cada uno, el equipo de la punta de cada boca (cámara, Wi-Fi, grabador…). Devuelve { sw, eq, cuenta, total }.
const GRUPO_EQ = [['sw', 'switch', 'switches'], ['cam', 'cámara', 'cámaras'], ['wifi', 'Wi-Fi', 'Wi-Fi'], ['acc', 'equipo de control de acceso', 'equipos de control de acceso'], ['nvr', 'grabador', 'grabadores'], ['otro', 'equipo más', 'equipos más']];
function grupoDev(d) { const t = String((d && (d.t || (d.campo && d.campo.t))) || '').toLowerCase(), id = String((d && d.id) || '');
  if (/^cam|camara/.test(t) || (!t && /^(c|cam)-?\d/i.test(id))) return 'cam'; if (/^ap|wifi/.test(t) || (!t && /^ap-?\d/i.test(id))) return 'wifi'; if (/^acc|acceso/.test(t)) return 'acc'; if (/nvr|grabador/.test(t)) return 'nvr'; return 'otro'; }
function impacto(H, cid, iid) { const P = arbol(H), hijos = {}; for (const k in P) (hijos[P[k].de] = hijos[P[k].de] || []).push(k);
  const k0 = cid + '|' + iid, sws = [], cola = [k0], visto = new Set(cola);
  while (cola.length) { const k = cola.shift(); sws.push(k); for (const h of hijos[k] || []) if (!visto.has(h)) { visto.add(h); cola.push(h); } }
  const devs = mapaDevs(H), eq = new Map();
  for (const k of sws) { const [c1, i1] = k.split('|'), it = itemDe(H.cabs[c1], i1); if (!it) continue;
    for (const Q of puertos(it.type, it)) { const ch = cadena(H, c1, i1, Q.id); if (ch.length < 2) continue; const fin = ch.find(x => x.t === 'eq');
      if (fin && (fin.dev || (fin.txt && fin.txt !== 'equipo sin anotar'))) { const id = fin.dev || fin.txt, d = devs[id] || { id }, cb = ch.find(x => x.t === 'cb'), nm = fin.dev ? d.nombre : cb && cb.p && cb.p.desc;
        if (!eq.has(id)) eq.set(id, { id, nombre: nm && nm !== id ? nm : '', g: fin.dev ? grupoDev(d) : 'otro', cid: c1, sw: nomIt(it) }); continue; }
      // un grabador o un servidor enchufado al switch (el otro switch de un enlace ya cuenta por el árbol)
      for (const x of ch) { if (x.t !== 'p' || (x.cid === c1 && x.iid === i1)) continue; const it2 = itemDe(H.cabs[x.cid], x.iid); if (!it2 || !ACT(it2) || esSW(it2)) continue; const id = x.cid + '|' + x.iid;
        if (!eq.has(id)) eq.set(id, { id: nomIt(it2), nombre: x.cid, g: tb(it2) === 'nvr' ? 'nvr' : 'otro', cid: x.cid, sw: nomIt(it) }); } } }
  const sw = sws.slice(1).map(k => { const [c1, i1] = k.split('|'); return { k, cid: c1, it: itemDe(H.cabs[c1], i1) }; }).filter(x => x.it), cuenta = { sw: sw.length };
  for (const d of eq.values()) cuenta[d.g] = (cuenta[d.g] || 0) + 1;
  return { sw, eq: [...eq.values()], cuenta, total: sw.length + eq.size }; }
const yTxt = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0] || '';
const impTxt = I => { const G = GRUPO_EQ.filter(([g]) => I.cuenta[g]); return yTxt(G.map(([g, s, p]) => G.length === 1 && g === 'otro' ? I.cuenta[g] + (I.cuenta[g] === 1 ? ' equipo' : ' equipos') : I.cuenta[g] + ' ' + (I.cuenta[g] === 1 ? s : p))); };

/* ---------- frente del rack ---------- */
const LED = { crit: '#F0464C', warn: '#F2B01E', ok: '#3DDC84', uso: '#2FAE6A', '': '#2b3035' };
const pielDe = it => it.piel && PIEL[it.piel] ? it.piel : /usw|unifi|udm|ucg|ubiquiti|u7|u6/i.test((it.modelo || '') + ' ' + (it.name || '')) ? 'plata' : /cisco|catalyst|cbs|forti/i.test((it.modelo || '') + ' ' + (it.name || '')) ? 'azul' : (esPP(it) || ['org', 'blank', 'shelf', 'odf', 'pdu'].includes(tb(it))) ? 'negro' : 'grafito';
const gP = (o, extra) => `<g data-rp="${o.id}" class="r-p${o.on ? ' on' : ''}${o.hot ? ' hot' : ''}${o.st === 'crit' ? ' crit' : ''}${o.rel ? ' r-rel' : ''}${o.sug ? ' r-sug' : ''}${extra || ''}"><title>${esc(o.tip)}</title>`;
function jack(x, y, w, up, o) { const h = 12, d = up ? `M${x} ${y + 2.4}h${(w - 5.6) / 2}v-2.4h5.6v2.4h${(w - 5.6) / 2}v${h - 2.4}h-${w}z` : `M${x} ${y}h${w}v${h - 2.4}h-${(w - 5.6) / 2}v2.4h-5.6v-2.4h-${(w - 5.6) / 2}z`;
  let s = gP(o) + `<rect x="${x - 1.5}" y="${y - 2}" width="${w + 3}" height="${h + 4}" class="r-hit"/><path d="${d}" class="r-jk"/>`;
  s += o.plug ? `<rect x="${x + 2.4}" y="${y + (up ? 3.4 : 1.4)}" width="${w - 4.8}" height="${h - 4.8}" rx="1.2" fill="${o.plug}" class="r-plug"/><rect x="${x + 4.2}" y="${y + (up ? 5 : 3)}" width="${w - 8.4}" height="1.8" rx=".6" fill="rgba(255,255,255,.55)"/>`
    : `<rect x="${x + 3}" y="${y + (up ? h - 3.6 : 2)}" width="${w - 6}" height="1.4" fill="#a98a48" opacity=".75"/>`;
  s += `<rect x="${x + .7}" y="${up ? y + h - 2.1 : y + .5}" width="2.8" height="1.6" rx=".5" fill="${LED[o.st] || LED['']}" class="r-led"/>`;
  if (o.poe != null) s += `<rect x="${x + w - 3.5}" y="${up ? y + h - 2.1 : y + .5}" width="2.8" height="1.6" rx=".5" fill="${o.poe ? '#F2B01E' : '#2b3035'}"/>`;
  return s + '</g>'; }
function sfp(x, y, o) { const w = 16, h = 10; let s = gP(o) + `<rect x="${x - 1.5}" y="${y - 3.5}" width="${w + 3}" height="${h + 5}" class="r-hit"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" class="r-sfp"/>`;
  if (o.plug) s += `<rect x="${x + 1.4}" y="${y + 1.4}" width="${w - 2.8}" height="${h - 2.8}" rx=".8" fill="#c9cfd4"/><circle cx="${x + 5.3}" cy="${y + 4.6}" r="1.7" fill="#15181b"/><circle cx="${x + 10.7}" cy="${y + 4.6}" r="1.7" fill="#15181b"/><rect x="${x + 1.4}" y="${y + h - 2.6}" width="${w - 2.8}" height="1.3" fill="${o.plug}"/>`;
  return s + `<rect x="${x + w / 2 - 1.5}" y="${y - 2.8}" width="3" height="1.5" rx=".5" fill="${LED[o.st] || LED['']}" class="r-led"/></g>`; }
function boca(cx, cy, o) { let s = gP(o, ' fo') + `<rect x="${cx - 6}" y="${cy - 7}" width="12" height="14" class="r-hit"/>`;
  s += o.plug ? `<rect x="${cx - 3.3}" y="${cy - 3.3}" width="6.6" height="6.6" rx="1.3" fill="${o.plug}" class="r-plug"/><circle cx="${cx}" cy="${cy}" r="1.1" fill="#fff" opacity=".85"/>`
    : o.usado ? `<circle cx="${cx}" cy="${cy}" r="2.7" fill="#0d0f11"/><circle cx="${cx}" cy="${cy}" r="1" fill="#e9ecee"/>` : `<circle cx="${cx}" cy="${cy}" r="2.9" fill="#dfe3e6" opacity=".8"/>`;
  if (o.hilo) { const hn = o.inf && o.inf.fib ? o.inf.fib[1] : '', cl = ['#EDEFF1', '#E6BE1E', '#35C2C1', '#E58FB1', '#E07A1F'].includes(o.hilo) ? '#15181b' : '#fff';
    s += `<rect x="${cx - 4.4}" y="${cy + 5.4}" width="8.8" height="6" rx="1.2" fill="${o.hilo}" stroke="rgba(0,0,0,.35)" stroke-width=".4"/>${hn ? `<text x="${cx}" y="${cy + 9.9}" text-anchor="middle" style="font:700 4.8px system-ui,sans-serif" fill="${cl}">${hn}</text>` : ''}`; }
  return s + '</g>'; }

const RDEFS = `<defs><linearGradient id="rg-plata" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EEF1F3"/><stop offset="1" stop-color="#CBD1D6"/></linearGradient><linearGradient id="rg-grafito" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A4148"/><stop offset="1" stop-color="#262B30"/></linearGradient><linearGradient id="rg-azul" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2C4A60"/><stop offset="1" stop-color="#1D3345"/></linearGradient><linearGradient id="rg-negro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#23272B"/><stop offset="1" stop-color="#15181B"/></linearGradient></defs>`;
// equipos que van en gabinetes metálicos (sobre la placa o en riel DIN). gw y gh: ancho y alto en cm sobre la placa
Object.assign(CAT, { 'g-fte12': { n: 'Fuente 12 V', U: 1, g: 'Para gabinetes', gw: 12, gh: 7, base: 'fte' }, 'g-fte24': { n: 'Fuente 24 V', U: 1, g: 'Para gabinetes', gw: 12, gh: 7, base: 'fte' },
  'g-toma': { n: 'Toma doble', U: 1, g: 'Para gabinetes', gw: 9, gh: 9, base: 'pdu', tom: 2 }, 'g-term': { n: 'Llave térmica', U: 1, g: 'Para gabinetes', gw: 4, gh: 9, base: 'term' },
  'g-born': { n: 'Borneras en riel DIN', U: 1, g: 'Para gabinetes', gw: 14, gh: 5, base: 'born' }, 'g-din': { n: 'Riel DIN 30 cm', U: 1, g: 'Para gabinetes', gw: 30, gh: 3.5, base: 'din' },
  'g-bdj': { n: 'Bandeja de empalme chica', U: 1, g: 'Para gabinetes', gw: 20, gh: 14, base: 'odf' } });
// eléctrica y canalización del gabinete (gabinete armado, foto del 18/11). El canal ranurado tiene largo y sentido propios (it.largo en cm, it.vert).
Object.assign(CAT, { 'g-term2': { n: 'Llave térmica bipolar', U: 1, g: 'Gabinete: eléctrica', gw: 3.6, gh: 9, base: 'term', elec: 'term' }, 'g-dif': { n: 'Disyuntor diferencial', U: 1, g: 'Gabinete: eléctrica', gw: 3.6, gh: 9, base: 'term', elec: 'dif' },
  'g-sobre': { n: 'Protector de sobretensión', U: 1, g: 'Gabinete: eléctrica', gw: 3.6, gh: 9, base: 'term', elec: 'sobre' }, 'g-toma1': { n: 'Toma schuko simple', U: 1, g: 'Gabinete: eléctrica', gw: 5.5, gh: 9, base: 'pdu', tom: 1 },
  'g-toma2': { n: 'Toma schuko doble', U: 1, g: 'Gabinete: eléctrica', gw: 11, gh: 9, base: 'pdu', tom: 2 },
  'g-tomau': { n: 'Toma universal doble (3 patas)', U: 1, g: 'Gabinete: eléctrica', gw: 11, gh: 9, base: 'pdu', tom: 2, univ: 'uu' },
  'g-cajat': { n: 'Caja de tomas (2 schuko y 2 universales)', U: 1, g: 'Gabinete: eléctrica', gw: 16, gh: 16, base: 'pdu', tom: 4, univ: 'ssuu', filas: 2 }, 'g-tierra': { n: 'Barra de tierra', U: 1, g: 'Gabinete: eléctrica', gw: 14, gh: 2.5, base: 'born', elec: 'tierra' },
  'g-canal25': { n: 'Canal ranurado 25 × 40', U: 1, g: 'Gabinete: canalización', gw: 30, gh: 2.5, base: 'din', canal: 2.5 }, 'g-canal40': { n: 'Canal ranurado 40 × 60', U: 1, g: 'Gabinete: canalización', gw: 30, gh: 4, base: 'din', canal: 4 }, 'g-canal80': { n: 'Canal ranurado 80 × 80', U: 1, g: 'Gabinete: canalización', gw: 30, gh: 8, gd: 8, base: 'din', canal: 8 },
  'g-canal60': { n: 'Canal ranurado 60 × 80', U: 1, g: 'Gabinete: canalización', gw: 30, gh: 6, base: 'din', canal: 6 }, 'g-paso': { n: 'Caja de paso', U: 1, g: 'Gabinete: canalización', gw: 12, gh: 10, base: 'din', paso: 1 },
  'g-prensa': { n: 'Prensacables (entrada)', U: 1, g: 'Gabinete: canalización', gw: 3, gh: 3, base: 'din', prensa: 1 }, 'g-reserva': { n: 'Reserva de cable (rollo)', U: 1, g: 'Gabinete: canalización', gw: 22, gh: 22, base: 'din', rollo: 1 },
  'g-fleje': { n: 'Fleje perforado de fijación', U: 1, g: 'Gabinete: canalización', gw: 20, gh: 2, base: 'din', canal: 2 }, 'g-corr': { n: 'Caño corrugado (entrada)', U: 1, g: 'Gabinete: canalización', gw: 4, gh: 4, base: 'din', prensa: 1 } });
// más eléctrica, clima, fibra, alarma y sensores (Sonoff incluido). Las medidas son aproximadas: se corrigen cuando Christian pase las reales.
// led: color del testigo que se dibuja; sn: Sonoff (se enlaza con eWeLink, ver ondi-sonoff.md). Los que no llevan base son equipos activos: se enchufan a una toma y tienen marca, serie e IP.
Object.assign(CAT, {
  'g-fted': { n: 'Fuente 24 V en riel DIN', U: 1, g: 'Gabinete: eléctrica', gw: 5.5, gh: 9, base: 'fte' }, 'g-fted12': { n: 'Fuente 12 V en riel DIN', U: 1, g: 'Gabinete: eléctrica', gw: 5.5, gh: 9, base: 'fte' },
  'g-contac': { n: 'Contactor', U: 1, g: 'Gabinete: eléctrica', gw: 4.5, gh: 9, base: 'term', elec: 'contac' }, 'g-reloj': { n: 'Reloj horario (timer)', U: 1, g: 'Gabinete: eléctrica', gw: 3.6, gh: 9, base: 'term', elec: 'reloj' },
  'g-foto': { n: 'Fotocélula', U: 1, g: 'Gabinete: eléctrica', gw: 5, gh: 5, base: 'term', elec: 'reloj' }, 'g-miniups': { n: 'Mini UPS de 12 V', U: 1, g: 'Gabinete: eléctrica', gw: 11, gh: 7, led: '#2FA36B' },
  'g-bat': { n: 'Batería 12 V 7 Ah', U: 1, g: 'Gabinete: eléctrica', gw: 15, gh: 9.5, base: 'din', bat: 1 }, 'g-poe': { n: 'Inyector PoE', U: 1, g: 'Gabinete: eléctrica', gw: 14, gh: 6, rj: 2, led: '#2FA36B' },
  'g-poe60': { n: 'Inyector PoE de alta potencia', U: 1, g: 'Gabinete: eléctrica', gw: 16, gh: 7, rj: 2, led: '#2FA36B' }, 'g-descarga': { n: 'Protector de rayos para red (RJ45)', U: 1, g: 'Gabinete: eléctrica', gw: 9, gh: 4, rj: 2 },
  'g-vent': { n: 'Ventilador con filtro', U: 1, g: 'Gabinete: clima', gw: 15, gh: 15, base: 'din', vent: 1 }, 'g-rejilla': { n: 'Rejilla de salida con filtro', U: 1, g: 'Gabinete: clima', gw: 15, gh: 15, base: 'din', vent: 2 },
  'g-termo': { n: 'Termostato', U: 1, g: 'Gabinete: clima', gw: 3.6, gh: 6.5, base: 'term', elec: 'reloj' }, 'g-calef': { n: 'Calefactor anticondensación', U: 1, g: 'Gabinete: clima', gw: 6, gh: 11, base: 'din', calef: 1 },
  'g-luz': { n: 'Luz LED de gabinete', U: 1, g: 'Gabinete: clima', gw: 30, gh: 3, base: 'din', luz: 1 },
  'g-cfo2': { n: 'Caja de fibra 2 acopladores LC dúplex', U: 1, g: 'Gabinete: fibra', gw: 12, gh: 12, base: 'odf', fo: 4 }, 'g-cfo4': { n: 'Caja de fibra 4 acopladores SC', U: 1, g: 'Gabinete: fibra', gw: 14, gh: 12, base: 'odf', fo: 4 },
  'g-cfo8': { n: 'Caja de fibra 8 acopladores', U: 1, g: 'Gabinete: fibra', gw: 20, gh: 14, base: 'odf', fo: 8 }, 'g-ont': { n: 'ONT de fibra', U: 1, g: 'Gabinete: fibra', gw: 14, gh: 10, rj: 1, fo: 1, led: '#2FA36B' },
  'g-alarma': { n: 'Central de alarma en caja', U: 1, g: 'Gabinete: alarma y sensores', gw: 28, gh: 28, rj: 1, alarma: 1 }, 'g-alarmach': { n: 'Central de alarma chica', U: 1, g: 'Gabinete: alarma y sensores', gw: 20, gh: 20, rj: 1, alarma: 1 },
  'g-comip': { n: 'Comunicador IP o 4G de alarma', U: 1, g: 'Gabinete: alarma y sensores', gw: 10, gh: 7, rj: 1, led: '#2FA36B' }, 'g-sirena': { n: 'Sirena interior', U: 1, g: 'Gabinete: alarma y sensores', gw: 12, gh: 8, base: 'din', sens: '#D5483F' },
  'g-mag': { n: 'Sensor magnético de puerta (cableado)', U: 1, g: 'Gabinete: alarma y sensores', gw: 6.5, gh: 2, base: 'din', sens: '#9AA3AB' }, 'g-tamper': { n: 'Tamper del gabinete', U: 1, g: 'Gabinete: alarma y sensores', gw: 3, gh: 2, base: 'din', sens: '#9AA3AB' },
  'g-pir': { n: 'Sensor de movimiento (cableado)', U: 1, g: 'Gabinete: alarma y sensores', gw: 6, gh: 10, base: 'din', sens: '#D5483F' }, 'g-stemp': { n: 'Sonda de temperatura', U: 1, g: 'Gabinete: alarma y sensores', gw: 4, gh: 2, base: 'din', sens: '#E0A21A' },
  'sn-zbb': { n: 'Sonoff · puente Zigbee (ZBBridge-P)', U: 1, g: 'Sonoff', gw: 6.2, gh: 6.2, sn: 1, led: '#2F6FD6' }, 'sn-ihost': { n: 'Sonoff · iHost (central local)', U: 1, g: 'Sonoff', gw: 12, gh: 12, rj: 1, sn: 1, led: '#2F6FD6' },
  'sn-nspanel': { n: 'Sonoff · NSPanel (pantalla)', U: 1, g: 'Sonoff', gw: 8.6, gh: 8.6, sn: 1, led: '#2F6FD6' },
  'sn-04': { n: 'Sonoff · sensor de puerta Zigbee (SNZB-04)', U: 1, g: 'Sonoff', gw: 4.7, gh: 2.7, sn: 1, sens: '#2F6FD6' }, 'sn-dw2': { n: 'Sonoff · sensor de puerta Wi-Fi (DW2)', U: 1, g: 'Sonoff', gw: 7, gh: 3.1, sn: 1, sens: '#2F6FD6' },
  'sn-03': { n: 'Sonoff · sensor de movimiento (SNZB-03)', U: 1, g: 'Sonoff', gw: 4, gh: 3.5, sn: 1, sens: '#D5483F' }, 'sn-06': { n: 'Sonoff · sensor de presencia (SNZB-06P)', U: 1, g: 'Sonoff', gw: 5.8, gh: 5.8, sn: 1, sens: '#D5483F' },
  'sn-02': { n: 'Sonoff · temperatura y humedad (SNZB-02)', U: 1, g: 'Sonoff', gw: 4.3, gh: 4.3, sn: 1, sens: '#E0A21A' }, 'sn-02d': { n: 'Sonoff · temperatura y humedad con pantalla (SNZB-02D)', U: 1, g: 'Sonoff', gw: 6, gh: 6.3, sn: 1, sens: '#E0A21A' },
  'sn-05': { n: 'Sonoff · sensor de agua (SNZB-05P)', U: 1, g: 'Sonoff', gw: 5, gh: 5, sn: 1, sens: '#2FA3C7' }, 'sn-01': { n: 'Sonoff · botón (SNZB-01)', U: 1, g: 'Sonoff', gw: 4.5, gh: 4.5, sn: 1, sens: '#59636C' },
  'sn-th': { n: 'Sonoff · TH con sonda (temperatura y humedad)', U: 1, g: 'Sonoff', gw: 9.8, gh: 5.4, sn: 1, led: '#2F6FD6' }, 'sn-thd': { n: 'Sonoff · TH Elite con pantalla', U: 1, g: 'Sonoff', gw: 9.8, gh: 5.4, sn: 1, led: '#2F6FD6' },
  'sn-pow': { n: 'Sonoff · POW (mide consumo)', U: 1, g: 'Sonoff', gw: 9.8, gh: 5.4, sn: 1, led: '#2F6FD6' }, 'sn-basic': { n: 'Sonoff · Basic (llave inteligente)', U: 1, g: 'Sonoff', gw: 8.8, gh: 3.9, sn: 1, led: '#2F6FD6' },
  'sn-mini': { n: 'Sonoff · Mini (llave inteligente chica)', U: 1, g: 'Sonoff', gw: 4, gh: 3.3, sn: 1, led: '#2F6FD6' }, 'sn-dual': { n: 'Sonoff · Dual R3 (dos canales)', U: 1, g: 'Sonoff', gw: 5.4, gh: 4.9, sn: 1, led: '#2F6FD6' },
  'sn-4ch': { n: 'Sonoff · 4CH Pro (cuatro canales, riel DIN)', U: 1, g: 'Sonoff', gw: 14.5, gh: 9, sn: 1, led: '#2F6FD6' }, 'sn-s26': { n: 'Sonoff · enchufe inteligente (S26)', U: 1, g: 'Sonoff', gw: 5.2, gh: 5.2, sn: 1, led: '#2F6FD6' } });
// el resto de la línea Sonoff (sonoff.tech, 12/2026). Medidas aproximadas, como las de arriba.
for (const [id, n, gw, gh, x] of [
  ['minir4', 'MINIR4 (llave chica Wi-Fi)', 4, 3.3], ['minir4m', 'MINIR4M (llave chica Matter)', 4, 3.3], ['zbminir2', 'ZBMINIR2 (llave chica Zigbee)', 4, 3.3], ['zbminil2', 'ZBMINIL2 (llave Zigbee sin neutro)', 4, 3.3],
  ['basicr4', 'BASICR4 (llave Wi-Fi)', 8.6, 3.8], ['1gsp', 'BASIC-1GSP (riel DIN, Matter, mide consumo)', 1.8, 9], ['zb1gsp', 'BASIC-ZB1GSP (riel DIN, Zigbee)', 1.8, 9],
  ['powr3', 'POWR3 (25 A, mide consumo)', 11.4, 5.2], ['powe', 'POW Elite (con pantalla, mide consumo)', 9.8, 5.4], ['powct', 'POWCT (medidor con pinza, riel DIN)', 3.6, 9],
  ['spm', 'SPM-Main (medidor apilable, riel DIN)', 3.6, 9], ['spm4', 'SPM-4Relay (4 relés con medición)', 7.2, 9], ['thr320', 'TH Elite 20 A (THR320D)', 9.8, 5.4], ['thr316', 'TH Origin 16 A (THR316)', 9.8, 5.4],
  ['ifan', 'iFan04 (ventilador de techo con luz)', 11, 5], ['nspro', 'NSPanel Pro (pantalla y central)', 8.6, 8.6], ['dongle', 'ZBDongle (antena Zigbee USB)', 6, 2.6], ['rfbr', 'RF BridgeR2 (433 MHz)', 6.2, 6.2],
  ['s60', 'enchufe S60 (mide consumo)', 5.2, 5.2], ['camslim', 'CAM Slim Gen2 (cámara Wi-Fi)', 6, 6], ['campt2', 'CAM-PT2 (cámara Wi-Fi con giro)', 8, 11],
  ['02p', 'temperatura y humedad (SNZB-02P)', 4.3, 4.3, '#E0A21A'], ['02wd', 'temperatura y humedad para exterior IP65 (SNZB-02WD)', 7, 7, '#E0A21A'], ['02ld', 'temperatura con sonda y pantalla (SNZB-02LD)', 6, 6, '#E0A21A'],
  ['03p', 'movimiento (SNZB-03P)', 4, 3.5, '#D5483F'], ['04p', 'puerta Zigbee (SNZB-04P)', 4.7, 2.7, '#2F6FD6'], ['01p', 'botón (SNZB-01P)', 4.5, 4.5, '#59636C'],
  ['ds18', 'sonda de temperatura impermeable (DS18B20, para TH)', 4, 2, '#E0A21A'], ['si70', 'sonda de temperatura y humedad (para TH)', 4, 2, '#E0A21A']])
  CAT['sn-' + id] = Object.assign({ n: 'Sonoff · ' + n, U: 1, g: 'Sonoff', gw, gh, sn: 1 }, x ? { sens: x } : { led: '#2F6FD6' });
// control de acceso en gabinete (3/12): controladoras ZKTeco (C3 Plus: 175 × 99 mm las de 1 y 2 puertas, 216 × 99 mm la de 4; inBio en su caja), relés enchufables,
// módulos de relés, fuentes de chapa y de CCTV y rosetas RJ45 de superficie, como en los tableros de acceso que se ven en Uruguay
Object.assign(CAT, {
  'g-c3100': { n: 'ZKTeco C3-100 (1 puerta)', U: 1, g: 'Gabinete: control de acceso', gw: 17.5, gh: 9.9, gd: 2.5, base: 'ctrl', marca: 'ZKTeco', modelo: 'C3-100', rj: 1, puertas: 1 },
  'g-c3200': { n: 'ZKTeco C3-200 (2 puertas)', U: 1, g: 'Gabinete: control de acceso', gw: 17.5, gh: 9.9, gd: 2.5, base: 'ctrl', marca: 'ZKTeco', modelo: 'C3-200', rj: 1, puertas: 2 },
  'g-c3400': { n: 'ZKTeco C3-400 (4 puertas)', U: 1, g: 'Gabinete: control de acceso', gw: 21.6, gh: 9.9, gd: 2.5, base: 'ctrl', marca: 'ZKTeco', modelo: 'C3-400', rj: 1, puertas: 4 },
  'g-inbio160': { n: 'ZKTeco inBio 160 (1 puerta, huella)', U: 1, g: 'Gabinete: control de acceso', gw: 22.6, gh: 10.6, gd: 4, base: 'ctrl', marca: 'ZKTeco', modelo: 'inBio 160', rj: 1, puertas: 1, caja: 1 },
  'g-inbio260': { n: 'ZKTeco inBio 260 (2 puertas, huella)', U: 1, g: 'Gabinete: control de acceso', gw: 22.6, gh: 10.6, gd: 4, base: 'ctrl', marca: 'ZKTeco', modelo: 'inBio 260', rj: 1, puertas: 2, caja: 1 },
  'g-inbio460': { n: 'ZKTeco inBio 460 (4 puertas, huella)', U: 1, g: 'Gabinete: control de acceso', gw: 22.6, gh: 10.6, gd: 4, base: 'ctrl', marca: 'ZKTeco', modelo: 'inBio 460', rj: 1, puertas: 4, caja: 1 },
  'g-rele60': { n: 'Relé enchufable 60.12 con base (Finder, Rogy, Mylsa)', U: 1, g: 'Gabinete: control de acceso', gw: 3.8, gh: 6.4, gd: 7.5, base: 'rele' },
  'g-rele55': { n: 'Relé enchufable chico 55.34 con base', U: 1, g: 'Gabinete: control de acceso', gw: 2.8, gh: 6.4, gd: 6.5, base: 'rele' },
  'g-relem4': { n: 'Módulo de 4 relés de 12 V (placa)', U: 1, g: 'Gabinete: control de acceso', gw: 7.5, gh: 5.5, gd: 2, base: 'pcb' },
  'g-relem1': { n: 'Módulo relé con temporizador y display', U: 1, g: 'Gabinete: control de acceso', gw: 6.2, gh: 4, gd: 2, base: 'pcb' },
  'g-fte360': { n: 'Fuente de chapa 12 V 30 A (S-360)', U: 1, g: 'Gabinete: control de acceso', gw: 21.5, gh: 11.5, gd: 5, base: 'fte' },
  'g-fte360b': { n: 'Fuente de chapa 24 V 15 A (S-360)', U: 1, g: 'Gabinete: control de acceso', gw: 21.5, gh: 11.5, gd: 5, base: 'fte' },
  'g-fte120': { n: 'Fuente de chapa 12 V 10 A (S-120)', U: 1, g: 'Gabinete: control de acceso', gw: 19.9, gh: 9.8, gd: 4.2, base: 'fte' },
  'g-ftec4': { n: 'Fuente para CCTV 12 V 5 A, 4 salidas (caja con llave)', U: 1, g: 'Gabinete: control de acceso', gw: 18, gh: 22, gd: 5.5, base: 'ftec' },
  'g-ftec9': { n: 'Fuente para CCTV 12 V 10 A, 9 salidas (caja con llave)', U: 1, g: 'Gabinete: control de acceso', gw: 25, gh: 30, gd: 6.5, base: 'ftec' },
  'g-roseta': { n: 'Roseta RJ45 de superficie', U: 1, g: 'Gabinete: control de acceso', gw: 6.8, gh: 4.8, gd: 2.4, base: 'roseta', rj: 1 },
  'g-roseta2': { n: 'Roseta RJ45 doble de superficie', U: 1, g: 'Gabinete: control de acceso', gw: 8.4, gh: 8.4, gd: 2.6, base: 'roseta', rj: 2 },
  'g-bornera12': { n: 'Bornera de 12 polos (tira)', U: 1, g: 'Gabinete: control de acceso', gw: 13, gh: 2.2, gd: 2, base: 'born' },
  'g-cerr12': { n: 'Fuente con respaldo para cerradura (12 V con batería)', U: 1, g: 'Gabinete: control de acceso', gw: 26, gh: 30, gd: 8, base: 'ftec' } });
// más eléctrica de tablero (riel DIN: un módulo = 1,8 cm de ancho)
Object.assign(CAT, {
  'g-guardam': { n: 'Guardamotor', U: 1, g: 'Gabinete: eléctrica', gw: 4.5, gh: 9, base: 'term', elec: 'contac' }, 'g-reterm': { n: 'Relé térmico', U: 1, g: 'Gabinete: eléctrica', gw: 4.5, gh: 7, base: 'term', elec: 'contac' },
  'g-telerr': { n: 'Telerruptor', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 9, base: 'term', elec: 'contac' }, 'g-reint': { n: 'Relé de interfaz (riel DIN)', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 9, base: 'term', elec: 'contac' },
  'g-retiem': { n: 'Relé de tiempo (temporizador)', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 9, base: 'term', elec: 'reloj' }, 'g-protv': { n: 'Protector de tensión (sube y baja)', U: 1, g: 'Gabinete: eléctrica', gw: 3.6, gh: 9, base: 'term', elec: 'reloj' },
  'g-portaf': { n: 'Seccionador portafusible', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 8.5, base: 'term', elec: 'fus' }, 'g-bornfus': { n: 'Borneras portafusible', U: 1, g: 'Gabinete: eléctrica', gw: 4, gh: 6, base: 'born' },
  'g-medid': { n: 'Medidor de energía monofásico (DIN)', U: 1, g: 'Gabinete: eléctrica', gw: 3.6, gh: 9, base: 'term', elec: 'med', led: '#E0A21A' }, 'g-medid3': { n: 'Medidor de energía trifásico (DIN)', U: 1, g: 'Gabinete: eléctrica', gw: 7.2, gh: 9, base: 'term', elec: 'med', led: '#E0A21A' },
  'g-pilv': { n: 'Piloto luminoso verde', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 4.5, base: 'term', elec: 'piloto', led: '#2FA36B' }, 'g-pilr': { n: 'Piloto luminoso rojo', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 4.5, base: 'term', elec: 'piloto', led: '#D5483F' },
  'g-pila': { n: 'Piloto luminoso ámbar', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 4.5, base: 'term', elec: 'piloto', led: '#E0A21A' }, 'g-puls': { n: 'Pulsador (riel DIN)', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 4.5, base: 'term', elec: 'puls' },
  'g-selec': { n: 'Selector de 2 o 3 posiciones', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 4.5, base: 'term', elec: 'puls' }, 'g-tomad': { n: 'Toma schuko para riel DIN', U: 1, g: 'Gabinete: eléctrica', gw: 4.5, gh: 8, base: 'pdu', tom: 1 },
  'g-repart': { n: 'Repartidor de fase y neutro', U: 1, g: 'Gabinete: eléctrica', gw: 8, gh: 5, base: 'born' }, 'g-peine': { n: 'Peine de conexión para llaves', U: 1, g: 'Gabinete: eléctrica', gw: 10, gh: 1.5, base: 'din' },
  'g-falso': { n: 'Tapa de módulo libre (riel DIN)', U: 1, g: 'Gabinete: eléctrica', gw: 1.8, gh: 4.5, base: 'din' }, 'g-trafo': { n: 'Transformador de comando 220/24 V', U: 1, g: 'Gabinete: eléctrica', gw: 6, gh: 6, base: 'fte' },
  'g-fted5': { n: 'Fuente 5 V en riel DIN', U: 1, g: 'Gabinete: eléctrica', gw: 3.6, gh: 9, base: 'fte' }, 'g-fted48': { n: 'Fuente 48 V en riel DIN (para PoE)', U: 1, g: 'Gabinete: eléctrica', gw: 7, gh: 9, base: 'fte' } });
// fondo del gabinete (cm): el anotado o el habitual para esa medida
const gFondo = c => +c.fondo > 0 ? +c.fondo : c.mat === 'plas' && CESTF[c.dim] != null ? CESTF[c.dim] : (([al]) => al <= 30 ? 15 : al <= 50 ? 20 : al <= 60 ? 22 : al <= 80 ? 25 : 30)(String(c.dim).split('x').map(Number));
const CARAS = [['placa', 'La placa de montaje'], ['izq', 'El costado izquierdo'], ['der', 'El costado derecho'], ['techo', 'El techo'], ['piso', 'El piso']], CARN = Object.fromEntries(CARAS);
const caraDe = it => CARN[it.cara] ? it.cara : 'placa';
// las medidas de cada cara en cm y, con «todo», el gabinete desplegado: costados a los lados, techo arriba y piso abajo
const gabGeo = (c, todo) => { const [al, an] = String(c.dim).split('x').map(Number), fo = gFondo(c), gap = todo ? 4 : 0, TW = an + (todo ? 2 * (fo + gap) : 0), TH = al + (todo ? 2 * (fo + gap) : 0), sc = Math.min(560 / TW, (todo ? 900 : 820) / TH), OX = (700 - TW * sc) / 2, OY = 48;
  const PX = OX + (todo ? (fo + gap) * sc : 0), PY = OY + (todo ? (fo + gap) * sc : 0), F = { placa: { x: PX, y: PY, w: an, h: al } };
  if (todo) Object.assign(F, { izq: { x: OX, y: PY, w: fo, h: al }, der: { x: PX + (an + gap) * sc, y: PY, w: fo, h: al }, techo: { x: PX, y: OY, w: an, h: fo }, piso: { x: PX, y: PY + (al + gap) * sc, w: an, h: fo } });
  const dims = { placa: [an, al], izq: [fo, al], der: [fo, al], techo: [an, fo], piso: [an, fo] };
  return { al, an, fo, sc, PX, PY, HH: OY + TH * sc + 48, F, dims, todo: !!todo }; };
// equipos de 19" que no entran de fondo en el gabinete: van en un soporte con ménsulas, «de arriba hacia abajo» (foto de Christian, 02/12)
const MENS = 2.5, mensOk = it => { const K = CAT[it.type] || {}; return !K.gw && !K.apo && !K.mc && !K.canal && (gsz0(it)[0] >= 44 || esSW(it)); };
// fondo del equipo (cm): el anotado o el habitual de ese tipo
const FONDO = { term: 7, pdu: 4.5, fte: 6, din: 1.5, born: 4, odf: 4, ros: 4 };
const mensProf = it => { const K = CAT[it.type] || {}, t = tb(it); if (+it.mp > 0) return +it.mp; if (K.gd) return K.gd;
  if (K.canal) return K.canal * 1.5; if (K.vent) return 7; if (K.bat) return 9.5; if (K.sn) return 2.5; if (K.gw) return FONDO[t] || 4;
  if (K.mc) return K.slots ? 30 : 3; if (K.apo) return K.fondo || 12; return esPP(it) ? (K.pp ? 12 : 15) : esSW(it) ? ((K.rj || 0) >= 48 ? 26 : (K.rj || 0) <= 8 && (K.sfp || 0) <= 2 ? 10 : 23) : { nvr: 30, srv: 45, ups: 25, gw: 20, fw: 25 }[t] || 20; };
// lo que sobresale de la cara donde está montado (en ménsulas: el alto del equipo más el soporte)
const sobre = it => it.mont === 'mens' && mensOk(it) ? 4.45 * ((CAT[it.type] || {}).U || 1) + 2 : mensProf(it);
const gsz = it => { if (it.mont === 'mens' && mensOk(it)) return [(+it.mw || 44) + 2 * MENS, mensProf(it)]; const z0 = gsz0(it), K = CAT[it.type] || {}, z = [+it.mw > 0 && !K.canal ? +it.mw : z0[0], +it.mh > 0 && !K.canal ? +it.mh : z0[1]]; return it.rot && !K.canal ? [z[1], z[0]] : z; };
// no entra de fondo: sobresale más que el lugar que hay hasta la puerta (o hasta la otra pared)
const hondo = (c, it) => { const g = String(c.dim).split('x').map(Number), cara = caraDe(it), lim = cara === 'placa' ? gFondo(c) - 1.5 : cara === 'izq' || cara === 'der' ? g[1] - 2 : g[0] - 2; return sobre(it) > lim ? Math.round((sobre(it) - lim) * 10) / 10 : 0; };
const gsz0 = it => { const K = CAT[it.type] || {}, t = tb(it); if (K.canal) { const l = Math.max(5, Math.min(120, +it.largo || K.gw)); return it.vert ? [K.canal, l] : [l, K.canal]; } if (K.gw) return esLlave(K) ? [POLOS(it) * 1.8, K.gh] : K.elec === 'tierra' ? [2.8 + 1.4 * BORNES(it), K.gh] : [K.gw, K.gh];
  if (K.mc) return K.slots ? [44, 9] : [10, 7]; if (K.apo) return K.cm || [20, 12]; if (t === 'pdu') return [Math.min(44, 8 + (K.tom || 8) * 3.6), 6]; if (t === 'ups') return [30, 20]; if (t === 'nvr') return [32, 6]; if (t === 'srv') return [44, 9];
  if (t === 'ros') return [14, 10]; if (t === 'odf') return [25, 18]; if (esSW(it) && (K.rj || 0) <= 8 && (K.sfp || 0) <= 2) return [21, 10]; if (esSW(it) && (K.rj || 0) <= 16) return [30, 12]; return [44, 4.4 * (K.U || 1)]; };
// ¿entra en la placa en (x, y)? Sin pisar a otro equipo (medio centímetro de aire)
// ¿entra en esa cara en (x, y)? Sin pisar a otra cosa de la misma cara (medio centímetro de aire)
function gLibre(c, it, x, y, cara) { cara = cara || caraDe(it); const [an, al] = gabGeo(c).dims[cara], [w, h] = gsz(it); if (x < 0 || y < 0 || x + w > an + 0.01 || y + h > al + 0.01) return false;
  return !c.items.some(o => o !== it && o.x != null && caraDe(o) === cara && (() => { const [w2, h2] = gsz(o); return x < o.x + w2 + 0.5 && o.x < x + w + 0.5 && y < o.y + h2 + 0.5 && o.y < y + h + 0.5; })()); }
function gHueco(c, it, cara) { cara = cara || caraDe(it); const [an, al] = gabGeo(c).dims[cara]; for (const p of [1, 0.5]) for (let y = p < 1 ? 0 : 1; y <= al; y += p) for (let x = p < 1 ? 0 : 1; x <= an; x += p) if (gLibre(c, it, x, y, cara)) return [x, y]; return null; }
// lo que el switch dice de sí mismo; si todavía no está enlazado con un equipo que lee el integrador, cómo hacerlo
function vivoEquipo(H, it, ed) { const L = H.vivo ? H.vivo(it) : null;
  if (!L) return ed && H.vivoAyuda ? `<p class="red-ayuda">${H.vivoAyuda}</p>` : '';
  if (!L.ok) return `<div class="red-sec">En vivo</div><p class="red-ayuda red-aviso">No responde por SNMP (${esc(hace(L.at))}): ${esc(L.error || '')}. Revisá que tenga SNMP prendido con la misma comunidad que cargaste en Integraciones y que acepte consultas desde la IP del integrador.</p>`;
  const S = L.sys || {}, fis = fisDe(L);
  return `<div class="red-sec">En vivo <small>· ${hace(L.at)}</small></div><dl class="red-rows">${S.nombre ? fila('Nombre en el switch', esc(S.nombre)) : ''}${S.descr ? fila('Modelo y firmware', `<span class="red-mut">${esc(corto(S.descr, 120))}</span>`) : ''}${S.arranco ? fila('Prendido', hace(S.arranco).replace('hace', 'desde hace')) : ''}
    ${fila('Puertos', fis.filter(q => q.op === 1).length + ' arriba de ' + fis.length)}${Date.now() - Date.parse(L.at) >= VIEJO ? fila('Atención', '<span class="t-crit">el integrador no reporta desde ' + hace(L.at) + '</span>') : ''}</dl>`; }
/* ---------- en vivo: lo que el integrador lee de cada switch por SNMP (cada 5 minutos) ---------- */
// H.vivo(it) → { eq, nombre, ok, error, at, sys, arp, puertos: [{ if_index, nombre, alias, fisico, adm, op, vel, in_bps, out_bps, err, poe, cambio, vecinos, macs, nmacs }] }
const VIEJO = 15 * 60e3;   // una lectura de hace más de 15 minutos ya no se muestra como «en vivo»
const vivoIt = (H, it) => { const L = H.vivo && it ? H.vivo(it) : null; return L && L.ok && Date.now() - Date.parse(L.at) < VIEJO ? L : null; };
const fisDe = L => L.puertos.filter(x => x.fisico).sort((a, b) => a.if_index - b.if_index);
// la interfaz de cada boca: la que se eligió a mano o, si no, en orden (primero los de cobre, después los SFP), como numeran casi todos los switches
function ifDe(H, c, it, pid) { const L = vivoIt(H, it); if (!L || pid[0] === 'f') return null; const p = pd(c, it.iid, pid);
  if (p.ifn) return L.puertos.find(x => x.nombre === p.ifn || String(x.if_index) === p.ifn) || null;
  const manual = new Set(Object.values(c.ports[it.iid] || {}).map(q => q.ifn).filter(Boolean)), fis = fisDe(L).filter(x => !manual.has(x.nombre)), PS = puertos(it.type, it).filter(x => x.k !== 'fo' && !pd(c, it.iid, x.id).ifn);
  const k = PS.findIndex(x => x.id === pid); return k >= 0 ? fis[k] || null : null; }
// arriba = verde; con errores = amarillo; abajo con algo documentado = rojo; abajo sin nada o apagado = gris
const stVivo = (q, doc) => q.op === 1 ? (q.err > 0 ? 'warn' : 'ok') : q.adm === 2 ? '' : doc ? 'crit' : '';
function stP(H, devs, c, cid, it, pid) { const st = estadoP(H, devs, cid, it.iid, pid), q = esSW(it) ? ifDe(H, c, it, pid) : null; return q ? { st: stVivo(q, st && st !== 'uso' ? true : docu(H, cadena(H, cid, it.iid, pid))), q } : { st, q: null }; }
const bps = b => b == null ? '—' : b >= 1e9 ? (b / 1e9).toLocaleString('es-UY', { maximumFractionDigits: 1 }) + ' Gb/s' : b >= 1e6 ? (b / 1e6).toLocaleString('es-UY', { maximumFractionDigits: 1 }) + ' Mb/s' : b >= 1e3 ? Math.round(b / 1e3) + ' kb/s' : Math.round(b) + ' b/s';
const velTxt = v => !v ? '' : v >= 1000 ? (v / 1000).toLocaleString('es-UY') + ' Gb/s' : v + ' Mb/s';
const hace = t => { const m = Math.round((Date.now() - Date.parse(t)) / 60e3); return isNaN(m) ? '' : m < 1 ? 'recién' : m < 60 ? 'hace ' + m + ' min' : m < 48 * 60 ? 'hace ' + Math.round(m / 60) + ' h' : 'hace ' + Math.round(m / 1440) + ' días'; };
const tipVivo = q => q.op === 1 ? ' · arriba ' + velTxt(q.vel) + ' · ↓ ' + bps(q.in_bps) + ' ↑ ' + bps(q.out_bps) + (q.err > 0 ? ' · ' + q.err + ' errores' : '') : q.adm === 2 ? ' · apagado en el switch' : ' · sin enlace' + (q.cambio ? ' desde ' + hace(q.cambio) : '');
const normMac = m => String(m || '').toLowerCase().replace(/[^0-9a-f]/g, '').replace(/(..)(?!$)/g, '$1:');
// equipos conocidos por MAC o IP: los de la documentación (se pueden conectar a la boca) y los demás del cliente (solo para nombrarlos)
function conocidos(H) { const M = {}, I = {};
  for (const x of campoL(H)) { const o = { id: x.id, nombre: x.nombre || tcNom(x), doc: true }; if (x.mac) M[normMac(x.mac)] = o; if (x.ip) I[x.ip.trim()] = o; }
  for (const r of (H.reales ? H.reales() : [])) { const o = { nombre: r.nombre, uid: r.uid }; if (r.mac && !M[normMac(r.mac)]) M[normMac(r.mac)] = o; if (r.ip && !I[r.ip]) I[r.ip] = o; }
  return { M, I }; }
// lo que el switch ve en una boca, en palabras: vecino por LLDP/CDP, o los equipos por su MAC
function vistos(H, L, q) { const K = conocidos(H), arp = L.arp || {}, out = [];
  for (const v of q.vecinos || []) out.push({ t: 'vec', txt: [v.nombre, v.puerto && v.puerto !== v.nombre ? v.puerto : ''].filter(Boolean).join(' · '), ip: v.ip, desc: v.desc, por: v.por.toUpperCase(), eq: (v.ip && K.I[v.ip]) || null });
  if (q.nmacs <= 4) for (const m of q.macs || []) { const ip = arp[m] || '', eq = K.M[m] || (ip && K.I[ip]) || null; out.push({ t: 'mac', mac: m, ip, eq }); }
  return out; }
// qué anotar donde la documentación todavía no dice a dónde va: en la boca del switch o, si tiene patch cord a una patchera, en esa boca de la patchera
// un equipo de la documentación con esa MAC o IP; si no, el vecino (LLDP/CDP) o la MAC tal cual
function sugerencia(H, c, cid, it, pid) { const L = vivoIt(H, it), q = L && ifDe(H, c, it, pid); if (!q || q.op !== 1) return null;
  const ch = cadena(H, cid, it.iid, pid); if (docu(H, ch)) return null;
  const ps = ch.filter(x => x.t === 'p'), yo = x => x.cid === cid && x.iid === it.iid && x.pid === pid, f = ps.length > 1 ? (yo(ps[0]) ? ps[ps.length - 1] : ps[0]) : { cid, iid: it.iid, pid }, en = [f.cid, f.iid, f.pid];
  const sp = pd(c, it.iid, pid), vlan = !sp.vlan && q.vlan ? { cid, iid: it.iid, pid, txt: q.vlan + (q.vlan_n && !/^(vlan)?\s*0*\d+$/i.test(q.vlan_n) ? ' · ' + q.vlan_n : '') } : null;
  const vs = vistos(H, L, q), doc = vs.find(v => v.eq && v.eq.doc);
  if (doc) { const w = dondeCampo(H, doc.eq.id)[0];   // si ya está anotado en otra boca, moverlo es una decisión del técnico: no entra en «Anotar todas»
    return { en, vlan, dev: doc.eq.id, txt: doc.eq.id + ' · ' + doc.eq.nombre, mov: w ? w[0] + ' · ' + nomIt(w[1]) + ' · ' + nomP(w[1], w[2]) : '' }; }
  const v = vs.find(x => x.t === 'vec'); if (v) return { en, vlan, otro: (v.eq ? v.eq.nombre : v.txt).slice(0, 80), txt: (v.eq ? v.eq.nombre : v.txt) + ' (' + v.por + ')' };
  const m = vs.filter(x => x.t === 'mac'); if (m.length === 1) { const x = m[0], n = x.eq ? x.eq.nombre : 'Equipo ' + x.mac + (x.ip ? ' · ' + x.ip : ''); return { en, vlan, otro: n.slice(0, 80), txt: n }; }
  return null; }
// la documentación dice un equipo con MAC anotada y el switch ve otra cosa
function choca(H, c, cid, it, pid) { const L = vivoIt(H, it), q = L && ifDe(H, c, it, pid); if (!q || q.op !== 1 || !q.nmacs || q.nmacs > 4) return '';
  const eq = cadena(H, cid, it.iid, pid).find(x => x.t === 'eq'), x = eq && eq.dev && campoL(H).find(z => z.id === eq.dev); if (!x || !x.mac) return '';
  return (q.macs || []).includes(normMac(x.mac)) ? '' : `La documentación dice ${x.id}${x.nombre ? ' (' + x.nombre + ')' : ''}, pero el switch no ve su MAC en este puerto.`; }
const vlanTxt = q => q.vlan + (q.vlan_n && !/^(vlan)?\s*0*\d+$/i.test(q.vlan_n) ? ' · ' + q.vlan_n : '');
// puertos con un equipo anotado y sin VLAN, cuando el switch dice cuál tienen (los enlaces entre switches no: ahí la VLAN sin etiqueta no dice nada)
function sinVlan(H, c, cid) { const out = []; for (const it of c.items) { if (!esSW(it) || !vivoIt(H, it)) continue; for (const p of puertos(it.type, it)) { if (p.k === 'fo' || pd(c, it.iid, p.id).vlan) continue; const q = ifDe(H, c, it, p.id); if (q && q.vlan && cadena(H, cid, it.iid, p.id).some(x => x.t === 'eq')) out.push([it.iid, p.id, vlanTxt(q)]); } } return out; }
function sugerencias(H, c, cid) { const out = []; for (const it of c.items) { if (!esSW(it) || !vivoIt(H, it)) continue; for (const p of puertos(it.type, it)) { const s = sugerencia(H, c, cid, it, p.id); if (s) out.push({ it, pid: p.id, s }); } } return out; }
function anotar(H, s) { if (!s || !H.cabs[s.en[0]]) return false; const p = pd(H.cabs[s.en[0]], s.en[1], s.en[2], true); if (s.vlan) pd(H.cabs[s.vlan.cid], s.vlan.iid, s.vlan.pid, true).vlan = s.vlan.txt; if (s.dev) { for (const c2 in H.cabs) for (const i2 in H.cabs[c2].ports) for (const p2 in H.cabs[c2].ports[i2]) if (H.cabs[c2].ports[i2][p2].dev === s.dev) delete H.cabs[c2].ports[i2][p2].dev; p.dev = s.dev; } else p.txt = s.otro; p.auto = new Date().toISOString().slice(0, 10); return true; }
// bloque «En vivo» del panel de una boca de switch
function vivoPuerto(H, V, c, it, pid) { const L0 = H.vivo ? H.vivo(it) : null; if (!esSW(it) || pid[0] === 'f' || !L0) return '';
  if (!L0.ok || Date.now() - Date.parse(L0.at) >= VIEJO) return `<div class="red-sec">En vivo</div><p class="red-ayuda">${L0.ok ? 'La última lectura del switch es de ' + hace(L0.at) + ': el integrador no está reportando.' : 'El switch no responde por SNMP: ' + esc(L0.error || '') + '.'}</p>`;
  const q = ifDe(H, c, it, pid), ed = H.editar(), L = L0;
  if (!q) return `<div class="red-sec">En vivo</div><p class="red-ayuda">No encontré la interfaz de esta boca en el switch${ed ? ': elegila abajo, en «Interfaz en el switch».' : '.'}</p>${ed ? ifSel(c, it, pid, L) : ''}`;
  const est = q.op === 1 ? `<span class="t-ok">Arriba${q.vel ? ' · ' + velTxt(q.vel) : ''}</span>` : q.adm === 2 ? '<span class="red-mut">Apagado en el switch</span>' : `<span class="t-crit">Sin enlace</span>`;
  const vs = vistos(H, L, q), ch = choca(H, c, V.cid, it, pid), s = ed && sugerencia(H, c, V.cid, it, pid);
  let h = `<div class="red-sec">En vivo <small>· ${hace(L.at)}</small></div><dl class="red-rows">${fila('Enlace', est + (q.cambio ? `<br><span class="red-mut">${q.op === 1 ? 'arriba' : 'así'} desde ${hace(q.cambio)}</span>` : ''))}
    ${fila('Interfaz', `<span class="red-mono">${esc(q.nombre || String(q.if_index))}</span>${q.alias ? '<br><span class="red-mut">' + esc(q.alias) + '</span>' : ''}`)}
    ${q.op === 1 ? fila('Tráfico', `↓ ${bps(q.in_bps)} · ↑ ${bps(q.out_bps)}`) : ''}${q.err > 0 ? fila('Errores', `<span class="t-warn">${q.err} en la última lectura</span>`) : ''}${q.poe != null ? fila('PoE', q.poe ? 'Entregando energía' : 'Sin consumo') : ''}${q.vlan ? fila('VLAN en el switch', esc(vlanTxt(q))) : ''}</dl>`;
  if (q.op === 1 || q.in_bps != null) h += `<div class="red-spark" data-spark="${esc(L.eq + '|' + q.if_index)}" aria-label="Tráfico de las últimas 24 horas"><span class="red-mut">Tráfico de las últimas 24 horas…</span></div>`;
  if (vs.length || q.nmacs) h += `<div class="red-sec">Lo que ve el switch</div><ul class="red-l">${vs.map(v => v.t === 'vec' ? `<li><b>${esc(v.eq ? v.eq.nombre : v.txt)}</b> <small>${v.por}</small>${v.eq ? '<br><span class="red-mut">' + esc(v.txt) + '</span>' : ''}${v.ip ? `<br><span class="red-mono red-mut">${esc(v.ip)}</span>` : ''}${v.desc ? `<br><span class="red-mut">${esc(v.desc.slice(0, 90))}</span>` : ''}</li>`
      : `<li>${v.eq ? `<b>${esc(v.eq.nombre)}</b>${v.eq.id ? ' <small>' + esc(v.eq.id) + '</small>' : ''}<br>` : ''}<span class="red-mono${v.eq ? ' red-mut' : ''}">${esc(v.mac)}</span>${v.ip ? ` <span class="red-mono red-mut">· ${esc(v.ip)}</span>` : ''}</li>`).join('')}
    ${q.nmacs > 4 ? `<li><span class="red-mut">${q.nmacs} equipos detrás de este puerto: es un enlace hacia otro switch o un AP con clientes.</span></li>` : ''}</ul>`;
  if (ch) h += `<p class="red-ayuda red-aviso">${esc(ch)}</p>`;
  if (s) h += `<div class="red-g"><button class="red-b pri" data-r="anotar">${s.mov ? 'Mover acá' : 'Anotar'}: ${esc(corto(s.txt, 40))}</button></div>${s.mov ? `<p class="red-ayuda">Hoy está anotado en ${esc(s.mov)}.</p>` : ''}`;
  return h + (ed ? ifSel(c, it, pid, L) : ''); }
const ifSel = (c, it, pid, L) => campo('Interfaz en el switch <small>(si la de arriba no es)</small>', sel('p', 'ifn', pd(c, it.iid, pid).ifn, fisDe(L).map(x => [x.nombre || String(x.if_index), (x.nombre || x.if_index) + (x.alias ? ' · ' + corto(x.alias, 24) : '') + (x.op === 1 ? ' · arriba' : '')]), 'Automática (en orden)'));
// resumen en vivo de los switches del rack, con lo que se puede anotar solo
function vivoRack(H, V, c) { const sws = c.items.filter(it => esSW(it) && H.vivo && H.vivo(it)); if (!sws.length) return '';
  let h = `<div class="red-sec">En vivo</div><ul class="red-l red-vsw">`;
  for (const it of sws) { const L = H.vivo(it), ok = vivoIt(H, it);
    if (!ok) { h += `<li><a href="#" data-r="ver" data-v="${esc(V.cid + '|' + it.iid)}">${esc(nomIt(it))}</a><br><span class="t-crit">${L.ok ? 'Sin lectura ' + hace(L.at) : 'No responde por SNMP'}</span></li>`; continue; }
    const PS = puertos(it.type, it).filter(p => p.k !== 'fo'), qs = PS.map(p => ifDe(H, c, it, p.id)).filter(Boolean), up = qs.filter(q => q.op === 1).length, err = qs.filter(q => q.err > 0).length;
    const caidos = PS.filter(p => { const q = ifDe(H, c, it, p.id); return q && q.op !== 1 && q.adm !== 2 && docu(H, cadena(H, V.cid, it.iid, p.id)); }).length;
    h += `<li><a href="#" data-r="ver" data-v="${esc(V.cid + '|' + it.iid)}">${esc(nomIt(it))}</a> <span class="red-mut">· leído ${hace(L.at)}</span><br>${up} de ${PS.length} puertos arriba${caidos ? ` · <span class="t-crit">${caidos} documentado${caidos > 1 ? 's' : ''} sin enlace</span>` : ''}${err ? ` · <span class="t-warn">${err} con errores</span>` : ''}</li>`; }
  h += '</ul>';
  const S = H.editar() ? sugerencias(H, c, V.cid) : [], nV = H.editar() ? sinVlan(H, c, V.cid).length : 0;
  if (nV) h += `<div class="red-g"><button class="red-b" data-r="vlans">Anotar la VLAN de ${nV === 1 ? '1 puerto' : nV + ' puertos'} (la que tiene el switch)</button></div>`;
  if (S.length) h += `<div class="red-sec">Para anotar <small>· lo que ve el switch en bocas vacías</small></div><ul class="red-l">${S.slice(0, 40).map(x => `<li class="red-sug"><a href="#" data-r="ver" data-v="${esc(V.cid + '|' + x.it.iid + '|' + x.pid)}">${esc(nomP(x.it, x.pid))}</a> → ${esc(x.s.txt)}${x.s.mov ? `<small class="red-mut">hoy anotado en ${esc(x.s.mov)}</small>` : ''}<button class="red-b" data-r="anotar" data-v="${esc(x.it.iid + '|' + x.pid)}">${x.s.mov ? 'Mover acá' : 'Anotar'}</button></li>`).join('')}</ul>
    ${S.filter(x => !x.s.mov).length > 1 ? `<div class="red-g"><button class="red-b pri" data-r="anotar" data-v="*">Anotar las ${S.filter(x => !x.s.mov).length}</button></div>` : ''}<p class="red-ayuda">Se anota lo que el switch ve hoy (vecino LLDP/CDP o la MAC del equipo). Revisalo y corregilo si hace falta: queda marcado como anotado por Ondi.</p>`;
  return h; }
// tráfico de 24 h: lo dibuja después de pintar, cuando llegan los datos
function chispas(el, H, V) { if (!H.trafico) return; for (const d of el.querySelectorAll('[data-spark]')) { const k = d.dataset.spark, [eq, ifx] = k.split('|'), C = V.spk || (V.spk = {});
    const dibujar = R => { if (!d.isConnected) return; if (!R || R.length < 2) { d.innerHTML = '<span class="red-mut">Todavía no hay historia de tráfico de este puerto (se junta cada 5 minutos).</span>'; return; }
      const W = 300, Hh = 56, t1 = Date.now(), t0 = t1 - 864e5, mx = Math.max(1, ...R.map(r => Math.max(r.in_bps || 0, r.out_bps || 0))), X = t => ((Date.parse(t) - t0) / 864e5) * W, Y = v => Hh - 3 - (v || 0) / mx * (Hh - 8);
      const linea = f => R.map((r, i) => (i ? 'L' : 'M') + X(r.at).toFixed(1) + ' ' + Y(r[f]).toFixed(1)).join('');
      d.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" class="red-spk" role="img" aria-label="Tráfico de las últimas 24 horas: máximo ${bps(mx)}"><path d="${linea('in_bps')} L${X(R[R.length - 1].at).toFixed(1)} ${Hh} L${X(R[0].at).toFixed(1)} ${Hh}Z" class="spk-a"/><path d="${linea('in_bps')}" class="spk-in"/><path d="${linea('out_bps')}" class="spk-out"/></svg>
        <div class="red-spkl"><span><i class="spk-in"></i>Entra</span><span><i class="spk-out"></i>Sale</span><span>Máximo ${bps(mx)} · 24 h</span></div>`; };
    if (C[k] && Date.now() - C[k].t < 5 * 60e3) { dibujar(C[k].R); continue; }
    H.trafico(eq, +ifx).then(R => { C[k] = { t: Date.now(), R }; dibujar(R); }, () => { d.innerHTML = '<span class="red-mut">No se pudo traer la historia de tráfico.</span>'; }); } }
// llaves de riel DIN y barra de tierra como son: módulos de 18 mm, cuerpo blanco, bornes con tornillo arriba y abajo, palanca con su puente y la corriente impresa
const POLOS = it => { const K = CAT[it.type] || {}; return Math.max(1, Math.min(4, Math.round(+it.pol || (K.gw || 3.6) / 1.8))); };
const esLlave = K => !!K && K.base === 'term' && (!K.elec || ['term', 'dif', 'sobre'].includes(K.elec));
const BORNES = it => Math.max(3, Math.min(24, Math.round(+it.bor || 8)));
const AMP0 = { term: 'C16', dif: '40', sobre: '' };
// w y h en pixeles del dibujo, sin girar (la llave parada); r: girada 90°
function llaveSVG(K, it, X, Y, Wd, Hd, rot) { const W = rot ? Hd : Wd, Hh = rot ? Wd : Hd, el = K.elec || 'term', p = POLOS(it), pw = W / p, f = Math.min(pw, Hh / 5), id = 'll' + Math.random().toString(36).slice(2, 7);
  let s = `<g${rot ? ` transform="translate(${X + Wd} ${Y}) rotate(90)"` : ` transform="translate(${X} ${Y})"`} class="g-llave">`;
  s += `<rect x="0" y="0" width="${W}" height="${Hh}" rx="${Math.min(3, f * 0.12)}" fill="#E4E7E9" stroke="#9AA3AB" stroke-width=".8"/>`;                // bornes
  s += `<rect x="${f * 0.08}" y="${Hh * 0.27}" width="${W - f * 0.16}" height="${Hh * 0.46}" rx="${Math.min(3, f * 0.1)}" fill="#F7F8F9" stroke="#B5BCC2" stroke-width=".6"/>`; // frente
  for (let i = 1; i < p; i++) s += `<line x1="${i * pw}" x2="${i * pw}" y1="${Hh * 0.02}" y2="${Hh * 0.98}" stroke="#B5BCC2" stroke-width=".7"/>`;
  for (let i = 0; i < p; i++) { const cx = i * pw + pw / 2, r = Math.min(pw * 0.24, Hh * 0.055);
    for (const yy of [0.11, 0.89]) s += `<rect x="${cx - pw * 0.3}" y="${Hh * (yy < 0.5 ? 0.015 : 0.955)}" width="${pw * 0.6}" height="${Hh * 0.03}" rx="1" fill="#59636C"/><circle cx="${cx}" cy="${Hh * yy}" r="${r}" fill="#CBD0D4" stroke="#6E777F" stroke-width=".7"/><path d="M${cx - r * 0.6} ${Hh * yy}h${r * 1.2}M${cx} ${Hh * yy - r * 0.6}v${r * 1.2}" stroke="#59636C" stroke-width="${Math.max(0.6, r * 0.22)}"/>`;
    if (el === 'sobre') { s += `<rect x="${cx - pw * 0.36}" y="${Hh * 0.31}" width="${pw * 0.72}" height="${Hh * 0.38}" rx="${pw * 0.06}" fill="#ECEEF0" stroke="#9AA3AB" stroke-width=".6"/><rect x="${cx - pw * 0.18}" y="${Hh * 0.4}" width="${pw * 0.36}" height="${Hh * 0.07}" rx="1" fill="#2FA36B"/>`; continue; }
    if (el === 'dif' && i > 0 && i === p - 1) continue;
    s += `<rect x="${cx - pw * 0.26}" y="${Hh * 0.4}" width="${pw * 0.52}" height="${Hh * 0.2}" rx="${pw * 0.08}" fill="#C4CACF"/><rect x="${cx - pw * 0.2}" y="${Hh * 0.405}" width="${pw * 0.4}" height="${Hh * 0.1}" rx="${pw * 0.07}" fill="url(#${id})"/>`; }
  if (el !== 'sobre') { const nb = el === 'dif' && p > 1 ? p - 1 : p; if (nb > 1) s += `<rect x="${pw * 0.3}" y="${Hh * 0.44}" width="${(nb - 1) * pw + pw * 0.4}" height="${Hh * 0.025}" rx="1" fill="#2B3035"/>`;     // puente de las palancas
    s += `<rect x="${pw / 2 - pw * 0.13}" y="${Hh * 0.635}" width="${pw * 0.26}" height="${Hh * 0.04}" rx="1" fill="#D5483F"/>`; }                                  // testigo de prendida
  if (el === 'dif') { const cx = p > 1 ? (p - 1) * pw + pw / 2 : pw / 2, cy = p > 1 ? Hh * 0.5 : Hh * 0.69, r = Math.min(pw * 0.26, Hh * 0.06);
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#E0A21A" stroke="#9B6E0C" stroke-width=".7"/>${r > 4 ? `<text x="${cx}" y="${cy + r * 0.38}" text-anchor="middle" style="font:700 ${r * 1.05}px system-ui,sans-serif" fill="#3A2A05">T</text>` : ''}`; }
  const fz = Math.min(pw * 0.36, Hh * 0.07), amp = it.amp || AMP0[el];
  if (fz >= 4.5) { const t1 = el === 'sobre' ? 'SPD' : el === 'dif' ? (amp ? amp + ' A' : '') : amp, t2 = el === 'dif' ? (it.ma || '30') + ' mA' : el === 'sobre' ? '' : '';
    if (t1) s += `<text x="${pw / 2}" y="${Hh * 0.335}" text-anchor="middle" style="font:700 ${fz}px system-ui,sans-serif" fill="#2B3035">${esc(t1)}</text>`;
    if (t2) s += `<text x="${(p > 1 ? (p - 1) * pw + pw / 2 : pw / 2)}" y="${p > 1 ? Hh * 0.335 : Hh * 0.715}" text-anchor="middle" style="font:600 ${fz * 0.86}px system-ui,sans-serif" fill="#59636C">${t2}</text>`;
    if (el !== 'sobre' && fz >= 6) s += `<text x="${pw / 2}" y="${Hh * 0.392}" text-anchor="middle" style="font:600 ${fz * 0.6}px system-ui,sans-serif" fill="#8A939B">I</text><text x="${pw / 2}" y="${Hh * 0.628}" text-anchor="middle" style="font:600 ${fz * 0.6}px system-ui,sans-serif" fill="#8A939B">O</text>`; }
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A525A"/><stop offset="1" stop-color="#1E2226"/></linearGradient></defs>` + s + '</g>'; }
// barra de tierra: planchuela de cobre sobre dos aisladores, un tornillo por borne y los cables verde y amarillo que tiene puestos
function tierraSVG(it, X, Y, Wd, Hd, rot) { const W = rot ? Hd : Wd, Hh = rot ? Wd : Hd, n = BORNES(it), ais = Math.min(W * 0.12, Hh * 1.1), bw = W - 2 * ais, paso = bw / n, usa = Math.max(0, Math.min(n, Math.round(+it.bus || 0))), id = 'ti' + Math.random().toString(36).slice(2, 7), r = Math.min(paso * 0.32, Hh * 0.22);
  let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E7A46C"/><stop offset=".5" stop-color="#C87A42"/><stop offset="1" stop-color="#9E5A2C"/></linearGradient><pattern id="${id}v" width="${Math.max(3, r * 2.2)}" height="${Math.max(3, r * 2.2)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${Math.max(3, r * 2.2)}" height="${Math.max(3, r * 2.2)}" fill="#2E9B4A"/><rect width="${Math.max(1.5, r * 1.1)}" height="${Math.max(3, r * 2.2)}" fill="#E8C51C"/></pattern></defs>`;
  s += `<g${rot ? ` transform="translate(${X + Wd} ${Y}) rotate(90)"` : ` transform="translate(${X} ${Y})"`} class="g-tierra">`;
  for (const ax of [0, W - ais]) s += `<rect x="${ax}" y="${Hh * 0.08}" width="${ais}" height="${Hh * 0.84}" rx="${Math.min(ais, Hh) * 0.18}" fill="#B23A31" stroke="#7A231D" stroke-width=".7"/><circle cx="${ax + ais / 2}" cy="${Hh / 2}" r="${Math.min(ais, Hh) * 0.16}" fill="#7A231D"/>`;
  s += `<rect x="${ais - 1}" y="${Hh * 0.2}" width="${bw + 2}" height="${Hh * 0.6}" rx="${Hh * 0.06}" fill="url(#${id})" stroke="#8A4C22" stroke-width=".6"/>`;
  for (let i = 0; i < n; i++) { const cx = ais + paso * (i + 0.5), cy = Hh / 2;
    if (i < usa) s += `<path d="M${cx} ${cy}V${Hh * 1.6}" stroke="url(#${id}v)" stroke-width="${Math.max(2.2, r * 1.5)}" stroke-linecap="round"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#D9DDE0" stroke="#6E777F" stroke-width=".6"/><path d="M${cx - r * 0.65} ${cy}h${r * 1.3}" stroke="#59636C" stroke-width="${Math.max(0.6, r * 0.25)}"/>`; }
  return s + '</g>'; }
// el gabinete para verlo en 3D (motor/gabinete.html): el dibujo desplegado de la placa y las paredes hecho imagen, con los estilos adentro,
// y dónde va cada cosa en cm (cara, x, y, ancho, alto y lo que sobresale). Cada pieza se arma como una caja con su dibujo de frente.
// un dibujo del rack o del gabinete hecho SVG suelto (con los estilos adentro), para que el motor lo use de frente de cada equipo
function plano3d(html, HH, quitar) { const box = document.createElement('div'); box.className = 'red'; box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:-20000px;top:0;width:1400px;pointer-events:none;opacity:0'; document.body.appendChild(box);
  try { box.innerHTML = html; const sv = box.querySelector('svg'); sv.querySelectorAll('title' + (quitar ? ', ' + quitar : '')).forEach(e => e.remove());
    const PR = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'stop-color', 'stop-opacity', 'font-size', 'font-family', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing', 'display', 'visibility'];
    for (const e of sv.querySelectorAll('*')) { const cs = getComputedStyle(e); let st = ''; for (const k of PR) { const v = cs.getPropertyValue(k); if (v) st += k + ':' + v + ';'; } e.setAttribute('style', st); e.removeAttribute('class'); }
    sv.removeAttribute('class'); sv.setAttribute('style', ''); sv.setAttribute('width', 700); sv.setAttribute('height', HH); sv.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); return new XMLSerializer().serializeToString(sv); }
  finally { box.remove(); } }
// el gabinete para el 3D: el dibujo desplegado (placa y paredes) y dónde va cada cosa en cm; r es el recorte de su frente en el dibujo
// lo que el 3D necesita para dibujar a mano el frente de cada equipo: familia, marca y modelo, y dónde está cada boca (u, v: 0 a 1 dentro de su frente)
const fam3d = it => { const K = CAT[it.type] || {}, t = tb(it); if (it.rot || K.apo || K.mc || K.gw) return null; if (K.fo) return 'ppf'; if (K.pp) return 'ppc'; if (esSW(it)) return 'sw';
  return { org: 'org', blank: 'tapa', ups: 'ups', pdu: 'pdu', shelf: 'band', nvr: 'nvr', srv: 'srv', odf: 'odf', fw: 'sw', gw: 'sw' }[t] || null; };
function bocas3d(H, c, it, P0, T0, r) { const K = CAT[it.type] || {}, L = [];
  for (const p of puertos(it.type, it)) { const q = P0[it.iid + ':' + p.id]; if (!q) continue; const inf = pd(c, it.iid, p.id), l = lk(c, it.iid, p.id);
    const plug = l ? pcCol(H, c, l) : (inf.dev || inf.txt) && !esPP(it) ? (COL[inf.col] || COL.azul)[1] : '';
    L.push({ pid: p.id, k: p.k, n: p.n, con: p.con || K.con || '', apc: !!p.apc, slot: p.slot, u: (q[0] - r[0]) / r[2], v: (q[1] - r[1]) / r[3], plug, hor: !!(inf.dev || inf.txt || inf.fib || (esPP(it) && l)), hilo: inf.fib ? [inf.fib[1], hiloCol(inf.fib[1])[1]] : null, poe: !!(K.poe ? p.n <= K.poe : K.rj && /PoE/i.test(K.n || '')) && p.k === 'rj' }); }
  for (const id in T0 || {}) if (id.startsWith(it.iid + ':')) { const q = T0[id], pid = id.slice(it.iid.length + 1); L.push({ pid, k: 'tom', n: +pid.slice(1), u: (q[0] - r[0]) / r[2], v: (q[1] - r[1]) / r[3], plug: (pd(c, it.iid, pid).pw ? (COL[pd(c, it.iid, pid).col] || COL.negro)[1] : '') }); }
  return L; }
// lo documentado de cada equipo para el inspector 3D del motor (lo en vivo lo arma vivoResumen)
function info3d(c, it) { const K = CAT[it.type] || {}, f = fam3d(it) || famGab(it), P = puertos(it.type, it).filter(p => p.k !== 'tom'), us = P.filter(p => { if (lk(c, it.iid, p.id)) return true; const q = pd(c, it.iid, p.id); return !!(q.dev || q.txt || q.fib); }).length;
  const poe = K.poe || (K.rj && /PoE/i.test(K.n || '') ? K.rj : 0), w = f === 'sw' ? Math.round(16 + (K.rj || 0) * 0.55 + (K.sfp || 0) * 1.2 + (poe && K.w ? K.w * 0.35 : 0)) : { srv: 220, ups: 60, nvr: 40, pdu: 0, ppc: 0, ppf: 0, org: 0, tapa: 0, band: 0, odf: 0, ctrl: 6, rele: 1, pcb: 2, fte: 25, ftedin: 8, ftec: 12, roseta: 0, born: 0, canal: 0 }[f] ?? (K.rt ? 20 : K.sn ? 2 : K.gw ? ({ poe: 5, alarma: 6 }[K.base] ?? (K.calef ? 50 : K.vent ? 12 : /calefactor/i.test(K.n) ? 50 : /ventilador/i.test(K.n) ? 12 : /PoE|ONT|switch|central|comunicador|UPS/i.test(K.n) ? 8 : 0)) : K.apo ? 15 : 10);
  return { desc: K.desc ? K.desc.charAt(0).toUpperCase() + K.desc.slice(1) + '.' : '', bocas: P.length, usadas: us, poe, poeW: K.w || 0, w, ip: it.ip || '', serie: it.serie || '' }; }
// resumen de la última lectura en vivo de un equipo (para el inspector 3D)
function vivoResumen(L) { if (!L) return null; if (!L.ok) return { ok: false, msg: 'El equipo no responde por SNMP' + (L.error ? ': ' + L.error : '') + '.' };
  if (Date.now() - Date.parse(L.at) >= VIEJO) return { ok: false, msg: 'La última lectura es de ' + hace(L.at) + ': el integrador no está reportando.' };
  const F = fisDe(L), arr = F.filter(x => x.op === 1); return { ok: true, hace: hace(L.at), arriba: arr.length, total: F.length, entra: bps(arr.reduce((t, x) => t + (+x.in_bps || 0), 0)), sale: bps(arr.reduce((t, x) => t + (+x.out_bps || 0), 0)), poeOn: F.some(x => x.poe != null) ? F.filter(x => x.poe).length : null, errores: F.reduce((t, x) => t + (+x.err > 0 ? +x.err : 0), 0) }; }
// familias de lo que va en un gabinete con frente hecho a mano en el motor (frentes.js) o con forma propia (el canal ranurado)
const famGab = it => { const K = CAT[it.type] || {}; if (!K.gw) return null; if (K.canal) return 'canal'; if (it.rot) return null; const t = K.base;
  return t === 'ctrl' ? 'ctrl' : t === 'rele' ? 'rele' : t === 'pcb' ? 'pcb' : t === 'ftec' ? 'ftec' : t === 'roseta' ? 'roseta' : t === 'fte' ? (/riel DIN/i.test(K.n) ? 'ftedin' : 'fte') : t === 'born' && K.elec !== 'tierra' && !/Repartidor/.test(K.n) ? 'born' : null; };
const eq3d = (H, c, it, P0, T0, r) => { const K = CAT[it.type] || {}, f = fam3d(it) || famGab(it); return { fam: f, marca: K.marca || '', modelo: K.modelo || '', etq: it.name || '', n: K.n || '', vert: !!it.vert, puertas: K.puertas || 0, caja: !!K.caja, sub: f === 'sw' ? [K.rj ? K.rj + (K.poe || /PoE/i.test(K.n || '') ? ' PoE' : '') : '', K.sfp ? K.sfp + (K.x ? ' SFP+' : ' SFP') : ''].filter(Boolean).join(' · ') : f === 'ppc' ? 'Cat 6 · ' + (K.rj || '') : f === 'ppf' ? (K.mod ? 'Modular' : (+it.fo > 0 ? +it.fo : K.fo || '') + ' ' + (it.con ? it.con + (it.apc ? '/APC' : '') : K.con || '')) : '', bocas: bocas3d(H, c, it, P0, T0, r) }; };
// cables del rack o gabinete: patch cords (de boca a boca), cables que salen (equipo sin patchera) y, en el gabinete, los de poder (de la toma al equipo)
function cables3d(H, c, PW) { const L = c.links.map(l => ({ a: l[0], b: l[1], col: pcCol(H, c, l), fo: [l[0], l[1]].some(e => e[1][0] === 'f' || (e[1][0] === 's' && pd(c, e[0], e[1]).fib)) }));
  for (const it of c.items) { if (esPP(it) || !CAT[it.type]) continue; for (const p of puertos(it.type, it)) { if (p.k !== 'rj' || lk(c, it.iid, p.id)) continue; const inf = pd(c, it.iid, p.id); if (inf.dev || inf.txt) L.push({ a: [it.iid, p.id], col: (COL[inf.col] || COL.azul)[1], sale: 1 }); } }
  for (const [, , eq, q, , ti, tk] of PW || []) L.push({ a: [ti.iid, 't' + (tk + 1)], b: [eq.iid, null], col: (COL[q.col] || COL.negro)[1], pw: 1 });
  return L; }
function gab3d(H, cid) { const c = H.cabs[cid]; if (!c || !c.dim) return null; const G = gabGeo(c, true), V0 = { cid, gv: 'todo', zoom: 1, sel: null, tab: 'frente' }, svg = plano3d(frenteGab(H, V0), G.HH, '.g-pnom, .g-pie, .g-regla, .g-num, .r-pc, .r-pc0, .r-sue, .r-pw');   // los cables van en 3D
  const items = c.items.filter(it => CAT[it.type] && it.x != null).map(it => { const [w, h] = gsz(it), K = CAT[it.type], mens = it.mont === 'mens' && mensOk(it), cara = caraDe(it), f = G.F[cara] || G.F.placa;
    return { iid: it.iid, nom: nomIt(it), tipo: tipoN(it), pp: esPP(it), info: info3d(c, it), cara, x: it.x, y: it.y, w, h, d: sobre(it), mens, mw: mens ? MENS : 0, ho: hondo(c, it), fuera: !!it.fuera, plano: !!(K.canal || K.prensa || t3(it)), hoja: 0, r: [f.x + it.x * G.sc, f.y + it.y * G.sc, w * G.sc, h * G.sc], eq: eq3d(H, c, it, V0._pos, V0._tom, [f.x + it.x * G.sc, f.y + it.y * G.sc, w * G.sc, h * G.sc]) }; });
  return { v: 2, tipo: 'gab', cid, nombre: c.nombre || '', an: G.an, al: G.al, fo: G.fo, mat: c.mat === 'plas' ? 'plas' : 'metal', placa: c.placa === 'perf' ? 'perf' : 'lisa', placaCol: PLACA[c.placaCol] || '', sc: G.sc, F: G.F, W: 700, HH: G.HH, svg, hojas: [{ svg, W: 700, HH: G.HH }], items, cables: cables3d(H, c, V0._pw) }; }
// el rack para el 3D: el frente y, si hace falta, la parte de atrás, con cada equipo en su U, de qué lado está y si es medio rack o completo
function rack3d(H, cid) { const c = H.cabs[cid]; if (!c || c.dim) return null; const UH = 56, top = 30, X0 = 46, X1 = 654, HH = top + c.cap * UH + 30;
  const atras = c.items.some(it => CAT[it.type] && ladoDe(it) === 't'), VF = { cid, cara: 'f', zoom: 1, sel: null, tab: 'frente', sin0: 1 }, VT = { cid, cara: 't', zoom: 1, sel: null, tab: 'frente', sin0: 1 }, hojas = [{ svg: plano3d(frente(H, VF), HH, '.r-fant, .r-pen, .r-u, .r-pc, .r-pc0, .r-sue, .r-pw'), W: 700, HH }];
  if (atras) hojas.push({ svg: plano3d(frente(H, VT), HH, '.r-fant, .r-pen, .r-u, .r-pc, .r-pc0, .r-sue, .r-pw'), W: 700, HH });
  // tomas de las regletas (donde las dibuja el frente) y los cables de poder de cada toma a su equipo
  const PWR = [], tomR = it => { if (tb(it) !== 'pdu') return null; const K = CAT[it.type] || {}, n = K.tom || 8, paso = Math.min(46, 380 / n), cy = top + (it.u - 1) * UH + ((K.U || 1) * UH - 3) / 2, T = {};
    for (let k = 0; k < n; k++) { const pid = 't' + (k + 1), q = (c.ports[it.iid] || {})[pid] || {}, eq = q.pw && itemDe(c, q.pw); T[it.iid + ':' + pid] = [70 + 190 + k * paso, cy]; if (eq) PWR.push([0, 0, eq, q, 0, it, k]); } return T; };
  const items = c.items.filter(it => CAT[it.type] && it.u).map(it => { const K = CAT[it.type], lado = ladoDe(it);
    return { iid: it.iid, nom: nomIt(it), tipo: tipoN(it), pp: esPP(it), info: info3d(c, it), u: it.u, U: K.U || 1, lado, prof: prof(it), apo: !!K.apo, hoja: lado === 't' ? 1 : 0, r: [X0, top + (it.u - 1) * UH, X1 - X0, (K.U || 1) * UH - 3], eq: eq3d(H, c, it, (lado === 't' ? VT : VF)._pos || {}, tomR(it), [X0, top + (it.u - 1) * UH, X1 - X0, (K.U || 1) * UH - 3]) }; });
  // regletas verticales 0U: el 3D las pone atrás, en el canal del costado, con sus tomas (las ocupadas con el nombre del equipo)
  const pdu0 = Z0(c).map(z => { const q = (c.ports[z.iid] || {}).ent || {}, n = +z.tom || 24, tomas = Array.from({ length: n }, (_, k) => { const e = itemDe(c, ((c.ports[z.iid] || {})['t' + (k + 1)] || {}).pw); return e ? nomIt(e) : ''; });
    return { iid: z.iid, nom: nomIt(z), lado: z.lado === 'der' ? 'der' : 'izq', tom: n, rama: q.rama || '', dudosa: !!z.dudosa, modelo: z.modelo || '', tomas }; });
  return { v: 2, tipo: 'rack', cid, nombre: c.nombre || '', cap: c.cap, entrada: c.entrada === 'piso' ? 'piso' : 'techo', hojas, items, pdu0, cables: cables3d(H, c, PWR) }; }
const t3 = it => ['din'].includes(tb(it)) && !(CAT[it.type] || {}).bat && !(CAT[it.type] || {}).vent && !(CAT[it.type] || {}).rollo && !(CAT[it.type] || {}).alarma;
// descripción de un cable: con el puntero quieto encima un momento (1,5 s) sale un cartel con qué es, de dónde a dónde va y, si es fibra, qué hilo lleva
const pcDesc = (H, c, l) => { const A = itemDe(c, l[0][0]), B = itemDe(c, l[1][0]), m = l[2] || {}, fib = [l[0], l[1]].map(e => pd(c, e[0], e[1]).fib).find(Boolean), F = fib && fibDe(H, fib[0]);
  const fo = medio(c, l[0][0], l[0][1]) === 'fibra' || medio(c, l[1][0], l[1][1]) === 'fibra', col = m.col && COL[m.col] ? COL[m.col][0].toLowerCase() : '';
  const ext = e => { const q = pd(c, e[0], e[1]); return q.cab ? ' · cable ' + q.cab : ''; };
  return `${m.sc ? 'Sin confirmar\n' : ''}${fo ? 'Patch cord de fibra' : 'Patch cord'}${col ? ' ' + col : ''}${+m.m ? ' de ' + dec(m.m) + ' m' : ''}\nDe ${A ? nomIt(A) : l[0][0]} · ${A ? nomP(A, l[0][1]) : l[0][1]}${ext(l[0])}\nA ${B ? nomIt(B) : l[1][0]} · ${B ? nomP(B, l[1][1]) : l[1][1]}${ext(l[1])}${fib ? `\nFibra ${fib[0]}${F && F.nombre ? ' (' + F.nombre + ')' : ''} · ${hiloTxt(fib[1], F)}` : ''}`; };
let CT = null;
function ctOff() { if (!CT) return; clearTimeout(CT.t); if (CT.el) CT.el.remove(); CT = null; }
// los cables no toman el puntero (así no tapan los puertos): se busca a mano cuál pasa cerca, con puntos tomados de cada trazo
const ctPts = new WeakMap(), ctHit = (svg, x, y) => { const M = svg.getScreenCTM(); if (!M) return null; const q = new DOMPoint(x, y).matrixTransform(M.inverse()), tol = 7 / (M.a || 1); let best = null, bd = tol;
  for (const p of svg.querySelectorAll('[data-ct]:not(.r-pc0)')) { let P = ctPts.get(p); if (!P) { P = []; try { const L = p.getTotalLength(), n = Math.max(2, Math.ceil(L / 4)); for (let i = 0; i <= n; i++) { const o = p.getPointAtLength(L * i / n); P.push(o.x, o.y); } } catch (e) {} ctPts.set(p, P); }
    for (let i = 0; i < P.length; i += 2) { const d = Math.hypot(P[i] - q.x, P[i + 1] - q.y); if (d < bd) { bd = d; best = p; } } } return best; };
function ctMove(e) { if (e.pointerType === 'touch' || e.buttons) { ctOff(); return; } const svg = e.target && e.target.closest ? e.target.closest('svg.red-svg, svg.red-mp') : null, t = svg && ctHit(svg, e.clientX, e.clientY); if (!t) { ctOff(); return; }
  const k = t.dataset.ct; if (CT && CT.k === k) { if (CT.el) { ctPos(CT.el, e.clientX, e.clientY); return; } if (Math.hypot(e.clientX - CT.x, e.clientY - CT.y) < 6) return; }
  ctOff(); CT = { k, x: e.clientX, y: e.clientY, el: null }; CT.t = setTimeout(() => { if (!CT || CT.k !== k) return; const d = document.createElement('div'); d.className = 'red-ct'; d.setAttribute('role', 'tooltip');
    const L = k.split('\n'); d.innerHTML = `<b>${esc(L[0])}</b>${L.slice(1).map(x => `<span>${esc(x)}</span>`).join('')}`; document.body.appendChild(d); CT.el = d; ctPos(d, CT.x, CT.y); }, 1500); }
const ctPos = (d, x, y) => { const w = d.offsetWidth, h = d.offsetHeight; d.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px'; d.style.top = (y + 18 + h > innerHeight - 8 ? Math.max(8, y - h - 12) : y + 18) + 'px'; };
addEventListener('scroll', ctOff, true); addEventListener('wheel', ctOff, { passive: true }); addEventListener('keydown', ctOff);
// cables de fibra que entran a una patchera: tramos seguidos de conectores con la misma fibra (en una modular, dentro del mismo frente)
const entradas = (H, c, it) => { const R = []; let cur = null; for (const p of puertos(it.type, it)) { if (p.k !== 'fo') continue; const f = pd(c, it.iid, p.id).fib;
    if (f && cur && cur.id === f[0] && cur.slot === p.slot) { cur.ps.push(p); cur.h0 = Math.min(cur.h0, f[1]); cur.h1 = Math.max(cur.h1, f[1]); } else { cur = f ? { id: f[0], slot: p.slot, ps: [p], h0: f[1], h1: f[1] } : null; if (cur) R.push(cur); } } return R; };
// en el dibujo del rack: una raya del color del cable debajo de los conectores donde entra, con su código y los hilos
function barras(H, c, it, pos) { let s = ''; const vistos = new Set();
  for (const e of entradas(H, c, it)) { const A = pos[it.iid + ':' + e.ps[0].id], B = pos[it.iid + ':' + e.ps[e.ps.length - 1].id]; if (!A || !B) continue;
    const F = fibDe(H, e.id), x0 = Math.min(A[0], B[0]) - 4, x1 = Math.max(A[0], B[0]) + 4, yb = A[1] + 12.5, hh = e.h0 === e.h1 ? 'hilo ' + e.h0 : 'hilos ' + e.h0 + '–' + e.h1;
    const ct = 'Cable de fibra que entra\n' + e.id + (F && F.nombre ? ' (' + F.nombre + ')' : '') + (F ? ' · ' + F.hilos + ' hilos · ' + (FTIPO[F.tipo] || FTIPO.os2)[0] : '') + '\n' + hh.replace('–', ' a ') + ', en ' + nomP(it, e.ps[0].id) + (e.ps.length > 1 ? ' a ' + nomP(it, e.ps[e.ps.length - 1].id) : '') + (F ? '\nDe ' + (F.from || '¿?') + ' a ' + (F.to || '¿?') : '');
    s += `<rect x="${x0}" y="${yb}" width="${Math.max(6, x1 - x0)}" height="3" rx="1.5" fill="${F ? fibCol(F) : '#9AA3AB'}" stroke="rgba(0,0,0,.3)" stroke-width=".5" data-ct="${esc(ct)}"/>`;
    if (!vistos.has(e.id)) s += `<text x="${x0}" y="${yb + 10}" class="r-ent-t">${esc(e.id + (F ? ' · ' + F.hilos + ' h' : '') + ' · ' + hh)}</text>`; vistos.add(e.id); } return s; }
// pone un cable en la patchera: cada hilo en un conector, en orden, desde el conector y el hilo elegidos
function entrar(H, V, c, it) { const E = V.ent || {}, PS = puertos(it.type, it).filter(p => p.k === 'fo'); if (!PS.length) return 'Esta patchera no tiene conectores (todos los frentes son ciegos)';
  let F = E.fib && E.fib !== '+' ? fibDe(H, E.fib) : null; if (!F && E.fib !== '+') return 'Elegí el cable de fibra (o «Cable nuevo…»)';
  const libre = PS.find(p => !pd(c, it.iid, p.id).fib), i0 = Math.max(0, PS.findIndex(p => p.id === (E.desde || (libre || PS[0]).id))), h0 = Math.max(1, Math.round(+E.hilo || 1)), nh = F ? F.hilos : Math.max(1, Math.min(288, +E.nh || 12));
  if (h0 > nh) return 'El cable tiene ' + nh + ' hilos: no hay hilo ' + h0;
  const cant = Math.max(1, Math.min(Math.round(+E.cant) || nh - h0 + 1, nh - h0 + 1, PS.length - i0)), T = PS.slice(i0, i0 + cant);
  const ocup = T.filter(p => pd(c, it.iid, p.id).fib); if (ocup.length) return 'Ya tiene' + (ocup.length > 1 ? 'n' : '') + ' fibra: ' + ocup.slice(0, 3).map(p => nomP(it, p.id)).join(', ') + (ocup.length > 3 ? '…' : '') + '. Elegí otro conector o sacá esa fibra antes.';
  if (F) { const usa = []; for (const o of c.items) for (const pid in c.ports[o.iid] || {}) { const f = c.ports[o.iid][pid].fib; if (f && f[0] === F.id && f[1] >= h0 && f[1] < h0 + cant) usa.push(f[1]); }
    if (usa.length) return 'En este rack ya están puestos los hilos ' + [...new Set(usa)].sort((a, b) => a - b).slice(0, 6).join(', ') + ' de ' + F.id + '.'; }
  if (!F) { F = { id: nuevoFO(H), from: V.cid, to: '', hilos: nh, tipo: 'os2', pts: [] }; H.fibs.push(F); }
  else if (!F.from) F.from = V.cid; else if (F.from !== V.cid && !F.to) F.to = V.cid;
  T.forEach((p, j) => { pd(c, it.iid, p.id, true).fib = [F.id, h0 + j]; });
  return { ok: F.id + ': ' + (cant === 1 ? 'hilo ' + h0 : 'hilos ' + h0 + ' a ' + (h0 + cant - 1)) + ' en ' + nomP(it, T[0].id) + (cant > 1 ? ' a ' + nomP(it, T[cant - 1].id) : '') }; }
// en la ficha de una patchera de fibra: los frentes (si es modular) y los cables que entran
// patchera de fibra fija: el tipo de conector y cuántos tiene se eligen en la ficha (Christian, 10/12: «cómo cambiar la patchera de LC a SC»).
// Los conectores conservan su número, así que los patch cords y las fibras quedan; si achicar deja afuera alguno en uso, avisa y no cambia.
const tipoN = it => { const K = CAT[it.type] || {}; if (!K.fo || K.mod || !(it.con || +it.fo > 0)) return K.n || ''; const n = +it.fo > 0 ? +it.fo : K.fo, cn = (it.con || K.con) + (it.apc ? '/APC' : ''); return /\d+ (SC|LC)/.test(K.n) ? K.n.replace(/\d+ (SC|LC)\S*/, n + ' ' + cn) : K.n + ' · ' + n + ' ' + cn; };
const FOPS = { SC: [4, 6, 8, 12, 16, 24], LC: [8, 12, 16, 24, 32, 48] };
function fibConectores(it, K, ed) { const con = it.con || (/LC/.test(K.con || '') ? 'LC' : 'SC'), apc = !!it.apc || /APC/.test(K.con || ''), n = +it.fo > 0 ? +it.fo : K.fo, U = K.U || 1, ops = FOPS[con].map(x => x * U).filter((x, i, a) => a.indexOf(x) === i);
  if (!ops.includes(n)) ops.push(n); ops.sort((a, b) => a - b);
  return `<div class="red-sec">Conectores</div><div class="red-g2">${campo('Tipo', ed ? sel('it', 'fcon', con + (apc ? '/APC' : '/UPC'), [['SC/UPC', 'SC/UPC (azul)'], ['SC/APC', 'SC/APC (verde)'], ['LC/UPC', 'LC/UPC (azul)'], ['LC/APC', 'LC/APC (verde)']]) : `<b class="red-fijo">${con}/${apc ? 'APC' : 'UPC'}</b>`)}${campo('Cantidad', ed ? sel('it', 'fon', String(n), ops.map(x => [String(x), x + ' conectores'])) : `<b class="red-fijo">${n}</b>`)}</div>${ed ? '<p class="red-ayuda">Los conectores mantienen su número: los patch cords y las fibras siguen en su lugar. Para casetes o frentes distintos, usá la «Patchera de fibra modular» (1U o 2U), donde cada frente se elige aparte.</p>' : ''}`; }
function fibPanel(H, V, c, it, K) { if (!K || !K.fo || K.mc || K.apo) return ''; let h = ''; const ed = H.editar(); if (!K.mod) h += fibConectores(it, K, ed);
  if (K.mod) { const M = modsDe(it), ops = Object.entries(MODF).map(([k, D]) => [k, D.n]);
    h += `<div class="red-sec">Frentes</div><div class="red-g2">${campo('Frentes por U', ed ? sel('it', 'fpu', String(FPU(it)), [['3', '3 frentes'], ['4', '4 frentes']]) : `<b class="red-fijo">${FPU(it)}</b>`)}</div><div class="red-g2">${M.map((m, k) => campo('Frente ' + LETRA[k], ed ? sel('it', 'mod:' + k, m, ops) : `<b class="red-fijo">${esc(MODF[m].n)}</b>`)).join('')}</div>${ed ? '<p class="red-ayuda">Cada frente se cambia solo. Si un cambio deja afuera conectores con fibra o patch cord, Ondi avisa y no lo hace.</p>' : ''}`; }
  const E = entradas(H, c, it), PS = puertos(it.type, it).filter(p => p.k === 'fo'), en = V.ent && V.ent.iid === it.iid ? V.ent : (V.ent = { iid: it.iid });
  h += `<div class="red-sec">Cables de fibra que entran</div>` + (E.length ? `<div class="red-ents">${E.map(e => { const F = fibDe(H, e.id); return `<div class="red-ent"><i style="background:${F ? fibCol(F) : '#9AA3AB'}"></i><span><b>${esc(e.id)}</b>${F ? ' · ' + F.hilos + ' hilos' : ''} · ${e.h0 === e.h1 ? 'hilo ' + e.h0 : 'hilos ' + e.h0 + ' a ' + e.h1}<small>${esc(nomP(it, e.ps[0].id))}${e.ps.length > 1 ? ' a ' + esc(nomP(it, e.ps[e.ps.length - 1].id)) : ''}</small></span>${ed ? `<button class="red-b" data-r="desent" data-v="${esc(e.id + '|' + e.ps[0].id + '|' + e.ps.length)}">Sacar</button>` : ''}</div>`; }).join('')}</div>` : `<p class="red-ayuda">Todavía no entra ningún cable${ed ? ': elegí el cable y desde qué conector va' : ''}.</p>`);
  if (ed && PS.length) { const libre = PS.find(p => !pd(c, it.iid, p.id).fib), F = en.fib && en.fib !== '+' ? fibDe(H, en.fib) : null;
    h += `<div class="red-g2">${campo('Cable', sel('ent', 'fib', en.fib || '', [...H.fibs.map(f => [f.id, f.id + ' · ' + f.hilos + ' hilos' + (f.nombre ? ' · ' + f.nombre : '')]), ['+', 'Cable nuevo…']], 'Elegí'))}${en.fib === '+' ? campo('Hilos del cable nuevo', sel('ent', 'nh', String(en.nh || 12), [2, 4, 6, 8, 12, 24, 36, 48, 72, 96, 144].map(n => [String(n), n + ' hilos']))) : ''}
      ${campo('Desde el conector', sel('ent', 'desde', en.desde || (libre || PS[0]).id, PS.map(p => [p.id, nomP(it, p.id) + (pd(c, it.iid, p.id).fib ? ' (ocupado)' : '')])))}${campo('Desde el hilo', inp('ent', 'hilo', en.hilo || 1, 'inputmode="numeric" maxlength="3"'))}
      ${campo('Cuántos hilos', inp('ent', 'cant', en.cant || '', 'inputmode="numeric" maxlength="3" placeholder="' + (F ? 'hasta ' + F.hilos : en.fib === '+' ? 'hasta ' + (en.nh || 12) : 'todos') + '"'))}</div><div class="red-g"><button class="red-b pri" data-r="entrar">Entrar el cable</button></div><p class="red-ayuda">Pone cada hilo en un conector, en orden. En cada conector queda el número del hilo en su color.</p>`; }
  return h; }
function frenteGab(H, V) { const c = H.cabs[V.cid], todo = V.gv === 'todo', G = gabGeo(c, todo), { al, an, fo, sc, PX, PY, HH } = G, W = 700, devs = mapaDevs(H), pos = (V._pos = {}), ch = V.sel && V.sel[1] ? cadena(H, V.cid, V.sel[0], V.sel[1]) : [];
  const hot = new Set(ch.filter(x => x.t === 'p' && x.cid === V.cid).map(x => x.iid + ':' + x.pid));
  for (const it of c.items) if (it.x == null) { const h = gHueco(c, it); if (h) { it.x = h[0]; it.y = h[1]; } else { it.x = 0; it.y = 0; it.fuera = 1; } }
  const enOtras = todo ? 0 : c.items.filter(it => caraDe(it) !== 'placa').length;
  const RC = V.rel && H.editar() ? relCur(c, V) : null;
  const P = (it, p, extra) => { const id = it.iid + ':' + p.id, inf = pd(c, it.iid, p.id), l = lk(c, it.iid, p.id), { st, q: vq } = stP(H, devs, c, V.cid, it, p.id), d = inf.dev && devs[inf.dev];
    const plug = l ? pcCol(H, c, l) : (inf.dev || inf.txt) && !esPP(it) ? (COL[inf.col] || COL.azul)[1] : '';
    let tip = nomIt(it) + ' · ' + nomP(it, p.id); if (inf.cab) tip += ' · cable ' + inf.cab; if (d) tip += ' · ' + nomDev(d); else if (inf.txt) tip += ' · ' + inf.txt; if (inf.fib) tip += ' · ' + inf.fib[0] + ' ' + hiloTxt(inf.fib[1]); if (vq) tip += tipVivo(vq);
    return Object.assign({ id, st, plug, tip, on: !!(V.sel && V.sel[0] === it.iid && V.sel[1] === p.id), hot: hot.has(id), inf, rel: !!(RC && RC.q && RC.pp.iid === it.iid && RC.q.id === p.id), sug: !!(RC && RC.sug && !RC.o && RC.sug[0] === it.iid && RC.sug[1] === p.id) }, extra); };
  const m = 2.4 * sc, bx = PX - m, by = PY - m, bw = an * sc + 2 * m, bh = al * sc + 2 * m, dw = Math.min(64, bw * 0.2);
  let s = `<svg viewBox="0 0 ${W} ${HH}" class="red-svg red-gab${ch.length > 1 ? ' sel' : ''}${H.editar() ? ' ed' : ''}" style="${V.fit ? 'height:100%;width:auto' : 'width:' + Math.round((V.zoom || 1) * 100) + '%'}" role="img" aria-label="Gabinete ${esc(V.cid)} abierto: placa de montaje de ${dec(an)} × ${dec(al)} cm, ${dec(fo)} cm de fondo${todo ? ', con las paredes desplegadas' : ''}">${RDEFS}
    <defs><pattern id="g-perf" width="${2.5 * sc}" height="${2.5 * sc}" patternUnits="userSpaceOnUse" x="${PX}" y="${PY}"><circle cx="${1.25 * sc}" cy="${1.25 * sc}" r="${Math.max(0.8, 0.32 * sc)}" class="g-ag"/></pattern></defs>
    <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${c.mat === 'plas' ? 9 : 5}" class="g-caja${c.mat === 'plas' ? ' plas' : ''}"/><rect x="${PX - m * 0.4}" y="${PY - m * 0.4}" width="${an * sc + m * 0.8}" height="${al * sc + m * 0.8}" rx="3" class="g-hueco"/>
    ${todo ? Object.entries(G.F).filter(([k]) => k !== 'placa').map(([k, f]) => `<rect x="${f.x}" y="${f.y}" width="${f.w * sc}" height="${f.h * sc}" rx="3" class="g-pared${c.mat === 'plas' ? ' plas' : ''}" data-cara="${k}"/><text x="${f.x + 6}" y="${f.y + 14}" class="g-num g-pnom" style="text-anchor:start">${{ izq: 'Costado izq.', der: 'Costado der.', techo: 'Techo', piso: 'Piso' }[k]}</text>`).join('') : `<path d="M${bx + bw} ${by} L${bx + bw + dw} ${by + 16} L${bx + bw + dw} ${by + bh - 16} L${bx + bw} ${by + bh} Z" class="g-puerta${c.mat === 'plas' ? ' plas' : ''}"/>`}${todo ? '' : `<rect x="${bx + bw + dw - 9}" y="${by + bh * 0.16}" width="5" height="12" rx="1.5" class="g-cerr"/><rect x="${bx + bw + dw - 9}" y="${by + bh * 0.84 - 12}" width="5" height="12" rx="1.5" class="g-cerr"/>
    <rect x="${bx + bw - 3}" y="${by + bh * 0.12}" width="6" height="18" rx="1.5" class="g-bisa"/><rect x="${bx + bw - 3}" y="${by + bh * 0.88 - 18}" width="6" height="18" rx="1.5" class="g-bisa"/>`}
    <rect x="${PX}" y="${PY}" width="${an * sc}" height="${al * sc}" rx="2" class="g-placa"${PLACA[c.placaCol] ? ` style="fill:${PLACA[c.placaCol]}"` : ''}/>${c.placa === 'perf' ? `<rect x="${PX + 1.5 * sc}" y="${PY + 1.5 * sc}" width="${(an - 3) * sc}" height="${(al - 3) * sc}" fill="url(#g-perf)"/>` : ''}`;
  for (const [hx, hy] of [[1.2, 1.2], [an - 1.2, 1.2], [1.2, al - 1.2], [an - 1.2, al - 1.2]]) s += `<circle cx="${PX + hx * sc}" cy="${PY + hy * sc}" r="${Math.max(2, 0.35 * sc)}" class="g-agu"/>`;
  if (!todo) { for (let k = 0; k <= an; k += 5) s += `<line x1="${PX + k * sc}" x2="${PX + k * sc}" y1="${by - 14}" y2="${by - (k % 10 ? 9 : 5)}" class="g-regla"/>${k % 10 || !k ? '' : `<text x="${PX + k * sc}" y="${by - 17}" class="g-num">${k}</text>`}`; s += `<text x="${PX}" y="${by - 17}" class="g-num" text-anchor="start">cm</text>`; }
  s += `<text x="${todo ? G.F.izq.x : bx}" y="${HH - 14}" class="g-pie">${esCest(c) ? 'Caja estanca IP65' : c.mat === 'plas' ? 'Gabinete plástico' : 'Gabinete metálico'} · placa ${c.placa === 'perf' ? 'perforada' : 'lisa'} de ${dec(an)} × ${dec(al)} cm · ${dec(fo)} cm de fondo${todo ? ' · paredes desplegadas' : enOtras ? ` · ${enOtras} ${enOtras === 1 ? 'cosa' : 'cosas'} en las paredes` : ' · puerta abierta'}</text>`;
  const tom = (V._tom = {}), cable = (V._pw = []), suelto = [];
  for (const it of c.items) { const K = CAT[it.type], f = G.F[caraDe(it)]; if (!K || !f) continue; const [w, h] = gsz(it), X = f.x + it.x * sc, Y = f.y + it.y * sc, ho = hondo(c, it), Wd = w * sc, Hd = h * sc, PS = puertos(it.type, it), sel = V.sel && V.sel[0] === it.iid && !V.sel[1], pl = pielDe(it), claro = pl === 'plata', tx = claro ? '#39424a' : '#d5dbe0', t = tb(it);
    const F2 = { ctrl: '#1b1e22', rele: '#2f62c9', pcb: '#1f5fb3', ftec: '#d8d4c4', roseta: '#f4f4f1' }, fondo = F2[t] || (K.apo && K.color === 'blanco' ? '#F2F3F4' : K.gw && !['odf'].includes(t) ? (t === 'fte' ? '#C9CDD1' : t === 'din' ? '#B9BEC3' : '#E9EBEC') : `url(#rg-${pl})`), tinta = ['ctrl', 'rele', 'pcb'].includes(t) ? '#eef1f3' : (K.gw && t !== 'odf') || (K.apo && K.color === 'blanco') ? '#39424a' : tx;
    const mens = it.mont === 'mens' && mensOk(it), mw = MENS * sc, fr = mens ? Math.min(3.2 * sc, Hd * 0.3) : 0;
    s += `<g data-it="${it.iid}" class="r-it${sel ? ' on' : ''}${it.fuera || ho ? ' g-fuera' : ''}"><title>${esc(nomIt(it))} · ${dec(w)} × ${dec(h)} cm, ${dec(sobre(it))} de fondo${mens ? ' · en ménsulas, los puertos miran para arriba' : ''}${it.fuera ? ' · no entra en la placa' : ho ? ' · no entra de fondo: sobresale ' + dec(ho) + ' cm' : ''}</title>`;
    if (mens) { for (const xm of [X, X + Wd - mw]) s += `<path d="M${xm} ${Y + Hd} V${Y - 1.2 * sc} H${xm + mw} V${Y + Hd} Z" class="g-mens"/><circle cx="${xm + mw / 2}" cy="${Y + 0.3 * sc}" r="${Math.max(1.6, 0.4 * sc)}" class="g-agu"/><circle cx="${xm + mw / 2}" cy="${Y + Hd - 1.2 * sc}" r="${Math.max(1.6, 0.4 * sc)}" class="g-agu"/>`;
      s += `<rect x="${X + mw}" y="${Y}" width="${Wd - 2 * mw}" height="${Hd}" rx="2" fill="${fondo}" class="r-cara"/><rect x="${X + mw}" y="${Y}" width="${Wd - 2 * mw}" height="${fr}" rx="2" class="g-frm"/>`;
      if (Hd > fr + 4 * sc) s += `<rect x="${X + Wd / 2 - Math.min(Wd * 0.16, 6 * sc)}" y="${Y + fr + (Hd - fr) * 0.42}" width="${Math.min(Wd * 0.32, 12 * sc)}" height="${Math.min((Hd - fr) * 0.3, 5 * sc)}" rx="1.5" class="g-etq"/>`; }
    else if (!esLlave(K) && K.elec !== 'tierra') s += `<rect x="${X}" y="${Y}" width="${Wd}" height="${Hd}" rx="3" fill="${fondo}" class="r-cara"/>`;
    const fz = Math.max(8, Math.min(11, Hd / 3.2)); if (!esLlave(K) && K.elec !== 'tierra') s += `<text x="${X + (mens ? mw + 5 : 5)}" y="${Y + fr + fz + 3}" class="g-nom" fill="${tinta}" style="font-size:${fz}px">${esc(corto(nomIt(it), Math.max(5, Math.floor((Wd - (mens ? 2 * mw : 0)) / (fz * 0.62)))))}</text>`;
    if (t === 'ctrl' && !it.rot) { for (const yy of [Y + Hd * 0.04, Y + Hd * 0.86]) s += `<rect x="${X + Wd * 0.22}" y="${yy}" width="${Wd * 0.74}" height="${Hd * 0.1}" rx="1" fill="#0b0c0e"/>`; s += `<rect x="${X + Wd * 0.03}" y="${Y + Hd * 0.3}" width="${Wd * 0.16}" height="${Hd * 0.5}" rx="1.5" fill="#0e1013"/><rect x="${X + Wd * 0.13}" y="${Y + Hd * 0.36}" width="${Wd * 0.04}" height="${Hd * 0.34}" fill="#D5483F"/>`; }
    if (t === 'rele') s += `<rect x="${X + Wd * 0.1}" y="${Y + Hd * 0.08}" width="${Wd * 0.8}" height="${Hd * 0.55}" rx="2" fill="#f3f4f2"/><rect x="${X + Wd * 0.62}" y="${Y + Hd * 0.12}" width="${Wd * 0.2}" height="${Hd * 0.12}" fill="#2f62c9"/>`;
    if (t === 'roseta') s += `<rect x="${X + Wd * 0.1}" y="${Y + Hd * 0.25}" width="${Wd * 0.62}" height="${Hd * 0.5}" rx="1.5" fill="#fff" stroke="#9aa3ab" stroke-width=".8"/><rect x="${X + Wd * 0.78}" y="${Y + Hd * 0.42}" width="${Wd * 0.12}" height="${Hd * 0.18}" fill="#2f62c9"/>`;
    if (t === 'fte') s += `<text x="${X + Wd - 5}" y="${Y + Hd - 6}" class="g-nom" fill="#39424a" text-anchor="end" style="font-size:${fz}px">${((/(\d+)\s*V\b(?!.*\d+\s*V\b)/.exec(K.n) || [0, 12])[1]) + ' V'}</text>`;
    if (esLlave(K)) s += llaveSVG(K, it, X, Y, Wd, Hd, !!it.rot) + `<rect x="${X}" y="${Y}" width="${Wd}" height="${Hd}" rx="2" fill="none" class="r-cara g-sel"/>`;
    else if (t === 'term' && ['piloto', 'puls'].includes(K.elec)) { const r = Math.min(Wd, Hd) * 0.32, cx = X + Wd / 2, cy = Y + Hd * 0.6; s += K.elec === 'piloto' ? `<circle cx="${cx}" cy="${cy}" r="${r * 1.15}" fill="#59636C"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${K.led}"/><circle cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" r="${r * 0.28}" fill="#fff" opacity=".45"/>`
      : /Selector/.test(K.n) ? `<circle cx="${cx}" cy="${cy}" r="${r * 1.1}" fill="#39424a"/><rect x="${cx - r * 0.22}" y="${cy - r}" width="${r * 0.44}" height="${r * 2}" rx="${r * 0.2}" fill="#C9CDD1" transform="rotate(35 ${cx} ${cy})"/>` : `<circle cx="${cx}" cy="${cy}" r="${r * 1.15}" fill="#59636C"/><circle cx="${cx}" cy="${cy}" r="${r * 0.9}" fill="#2FA36B"/>`; }
    else if (t === 'term' && K.elec === 'med') s += `<rect x="${X + Wd * 0.12}" y="${Y + Hd * 0.3}" width="${Wd * 0.76}" height="${Hd * 0.2}" rx="2" class="r-lcd"/><text x="${X + Wd * 0.84}" y="${Y + Hd * 0.44}" class="r-num" fill="#7fd7e6" style="text-anchor:end;font-size:${Math.max(6, Math.min(10, Hd * 0.11))}px">kWh</text>`;
    else if (t === 'term' && K.elec === 'fus') s += `<rect x="${X + Wd * 0.18}" y="${Y + Hd * 0.3}" width="${Wd * 0.64}" height="${Hd * 0.42}" rx="2" fill="#C9CDD1" stroke="#59636C"/><rect x="${X + Wd * 0.38}" y="${Y + Hd * 0.36}" width="${Wd * 0.24}" height="${Hd * 0.3}" rx="1" fill="#E0A21A"/>`;
    else if (t === 'term') s += `<rect x="${X + Wd * 0.3}" y="${Y + Hd * 0.4}" width="${Wd * 0.4}" height="${Hd * 0.25}" rx="2" fill="${K.elec === 'dif' ? '#E0A21A' : K.elec === 'sobre' ? '#D5483F' : '#2F6FD6'}"/>${K.elec === 'dif' ? `<circle cx="${X + Wd * 0.5}" cy="${Y + Hd * 0.78}" r="${Math.max(2, Wd * 0.14)}" fill="#F4F5F6" stroke="#59636C"/>` : ''}`;
    if (K.canal) { const v = !!it.vert, paso = Math.max(5, 1.1 * sc), n = Math.floor((v ? Hd : Wd) / paso); let r = ''; for (let i = 1; i < n; i++) r += v ? `M${X + 1.5} ${Y + i * paso}h${Wd * 0.28}M${X + Wd - 1.5} ${Y + i * paso}h${-Wd * 0.28}` : `M${X + i * paso} ${Y + 1.5}v${Hd * 0.28}M${X + i * paso} ${Y + Hd - 1.5}v${-Hd * 0.28}`; s += `<path d="${r}" stroke="#6E777F" stroke-width="1" fill="none"/>`; }
    if (K.elec === 'tierra') s += tierraSVG(it, X, Y, Wd, Hd, !!it.rot) + `<rect x="${X}" y="${Y}" width="${Wd}" height="${Hd}" rx="2" fill="none" class="r-cara g-sel"/>`;
    if (K.paso) s += [[0.12, 0.14], [0.88, 0.14], [0.12, 0.86], [0.88, 0.86]].map(([a, b]) => `<circle cx="${X + Wd * a}" cy="${Y + Hd * b}" r="2" fill="#59636C"/>`).join('');
    if (K.prensa) s += `<circle cx="${X + Wd / 2}" cy="${Y + Hd / 2}" r="${Math.min(Wd, Hd) * 0.38}" fill="#DADDE0" stroke="#59636C" stroke-width="1.5"/><circle cx="${X + Wd / 2}" cy="${Y + Hd / 2}" r="${Math.min(Wd, Hd) * 0.16}" fill="#39424a"/>`;
    if (K.led && K.elec !== 'piloto') s += `<circle cx="${X + Wd - Math.max(4, Wd * 0.1)}" cy="${Y + Hd - Math.max(4, Hd * 0.14)}" r="${Math.max(1.8, Math.min(Wd, Hd) * 0.05)}" fill="${K.led}"/>`;
    if (K.sens) s += `<rect x="${X + Wd * 0.2}" y="${Y + Hd * 0.62}" width="${Wd * 0.6}" height="${Math.max(2, Hd * 0.16)}" rx="${Math.max(1, Hd * 0.08)}" fill="${K.sens}" opacity=".85"/>`;
    if (K.vent) { const r = Math.min(Wd, Hd) * 0.4, cx = X + Wd / 2, cy = Y + Hd / 2; s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#DADDE0" stroke="#59636C" stroke-width="1.2"/>` + (K.vent === 1 ? [0, 60, 120].map(a => `<line x1="${cx - r * 0.8 * Math.cos(a * Math.PI / 180)}" y1="${cy - r * 0.8 * Math.sin(a * Math.PI / 180)}" x2="${cx + r * 0.8 * Math.cos(a * Math.PI / 180)}" y2="${cy + r * 0.8 * Math.sin(a * Math.PI / 180)}" stroke="#59636C" stroke-width="2"/>`).join('') + `<circle cx="${cx}" cy="${cy}" r="${r * 0.2}" fill="#39424a"/>` : Array.from({ length: 5 }, (_, i) => `<line x1="${cx - r * 0.7}" x2="${cx + r * 0.7}" y1="${cy - r * 0.6 + i * r * 0.3}" y2="${cy - r * 0.6 + i * r * 0.3}" stroke="#59636C" stroke-width="1.5"/>`).join('')); }
    if (K.bat) s += `<rect x="${X + Wd * 0.12}" y="${Y - 2}" width="${Wd * 0.12}" height="4" rx="1" fill="#D5483F"/><rect x="${X + Wd * 0.76}" y="${Y - 2}" width="${Wd * 0.12}" height="4" rx="1" fill="#39424a"/><text x="${X + Wd / 2}" y="${Y + Hd * 0.72}" class="g-nom" fill="#39424a" text-anchor="middle" style="font-size:${fz}px">12 V</text>`;
    if (K.alarma) s += `<rect x="${X + Wd * 0.08}" y="${Y + Hd * 0.2}" width="${Wd * 0.84}" height="${Hd * 0.42}" rx="2" fill="none" stroke="#9AA3AB" stroke-dasharray="3 3"/><rect x="${X + Wd * 0.14}" y="${Y + Hd * 0.68}" width="${Wd * 0.5}" height="${Hd * 0.22}" rx="2" fill="#C9CDD1" stroke="#59636C"/><text x="${X + Wd * 0.39}" y="${Y + Hd * 0.83}" class="g-nom" fill="#39424a" text-anchor="middle" style="font-size:${Math.min(fz, 9)}px">batería</text>`;
    if (K.luz) s += `<rect x="${X + 3}" y="${Y + Hd * 0.45}" width="${Wd - 6}" height="${Hd * 0.3}" rx="${Hd * 0.15}" fill="#FFF3C4" stroke="#E0A21A" stroke-width=".8"/>`;
    if (K.calef) s += Array.from({ length: 5 }, (_, i) => `<line x1="${X + Wd * (0.2 + i * 0.15)}" x2="${X + Wd * (0.2 + i * 0.15)}" y1="${Y + Hd * 0.3}" y2="${Y + Hd * 0.9}" stroke="#D5483F" stroke-width="1.6"/>`).join('');
    if (K.rollo) s += [0.42, 0.34, 0.26].map(q => `<ellipse cx="${X + Wd / 2}" cy="${Y + Hd * 0.56}" rx="${Wd * q}" ry="${Hd * q * 0.82}" fill="none" stroke="#9AA3AB" stroke-width="${Math.max(2, 0.5 * sc)}"/>`).join('');
    if (t === 'ups') s += `<rect x="${X + Wd * 0.1}" y="${Y + Hd * 0.35}" width="${Wd * 0.35}" height="${Hd * 0.3}" rx="3" class="r-lcd"/>`;
    // puertos y tomas, en filas que entran en el equipo
    const L = t === 'pdu' ? Array.from({ length: K.tom || 8 }, (_, k) => ({ id: 't' + (k + 1), k: 'tom' })) : PS, n = L.length;
    if (n) { const ax = mens ? X + mw + 3 : X + 4, ay = mens ? Y + 0.5 : Y + fz + 7, aw = mens ? Wd - 2 * mw - 6 : Wd - 8, ah = mens ? fr - 1 : Hd - fz - 10; let best = null;
      for (let r = K.filas || 1; r <= (K.filas || (mens ? 2 : 4)); r++) { const cols = Math.ceil(n / r), f = Math.min(t === 'pdu' && K.gw ? 2.4 : 1.1, aw / cols / 16, ah / r / 15); if (!best || f > best.f) best = { r, cols, f }; }
      const { cols, f } = best, cw = aw / cols;
      L.forEach((p, k) => { const cx = ax + (k % cols) * cw + cw / 2, cy = ay + Math.floor(k / cols) * 15 * f + 7 * f;
        if (p.k === 'tom') { const q = (c.ports[it.iid] || {})[p.id] || {}, eq = q.pw && itemDe(c, q.pw), on = V.sel && V.sel[0] === it.iid && V.sel[1] === p.id; tom[it.iid + ':' + p.id] = [cx, cy]; if (eq) cable.push([cx, cy, eq, q, on, it, k]);
          const u = K.univ && K.univ[k] === 'u';   // toma universal (3 patas): cuadrada con sus tres agujeros
          s += `<g data-rp="${it.iid}:${p.id}" class="r-p r-tp${on ? ' on' : ''}${eq ? ' usa' : ''}"><title>Toma ${k + 1}${u ? ' (universal)' : ''}${eq ? ' · ' + esc(nomIt(eq)) : ' · libre'}</title>${u ? `<rect x="${cx - 6.5 * f}" y="${cy - 6.5 * f}" width="${13 * f}" height="${13 * f}" rx="${2.5 * f}" class="r-toma"/><path d="M${cx - 3 * f} ${cy - 1.5 * f}v${3 * f}M${cx + 3 * f} ${cy - 1.5 * f}v${3 * f}M${cx} ${cy + 2 * f}v${2.5 * f}" stroke="#8A939B" stroke-width="${1.2 * f}" stroke-linecap="round"/>` : `<circle cx="${cx}" cy="${cy}" r="${6.5 * f}" class="r-toma"/>`}${eq ? `<circle cx="${cx}" cy="${cy}" r="${3.6 * f}" fill="#1d1f22" stroke="#E6BE1E" stroke-width="1.4"/>` : ''}</g>`; return; }
        const o = P(it, p); s += `<g transform="translate(${cx - 6.5 * f} ${cy - 6 * f}) scale(${f})">`;
        if (p.k === 'fo') { o.usado = !!o.inf.fib; o.hilo = o.inf.fib ? hiloCol(o.inf.fib[1])[1] : ''; s += `<rect x="-1" y="-1" width="15" height="14" rx="1.6" fill="#2F6FD6" class="r-ada"/>` + boca(6.5, 6, o); }
        else if (p.k === 'sfp') s += sfp(-1.5, 1, o); else s += jack(0, 0, 13, true, o);
        s += '</g>'; pos[o.id] = [cx, cy]; if (p.k === 'rj' && o.plug && !lk(c, it.iid, p.id) && !esPP(it)) suelto.push([cx, cy + 6 * f, o]); }); }
    s += '</g>'; }
  // cables sueltos con ficha RJ45 (en gabinete no hay patchera): bajan del puerto del switch hasta la prensaestopa más cercana o al borde de abajo
  if (suelto.length) { const pr = c.items.filter(x => CAT[x.type] && CAT[x.type].prensa && G.F[caraDe(x)]).map(x => { const [w, h] = gsz(x), f = G.F[caraDe(x)]; return [f.x + (x.x + w / 2) * sc, f.y + (x.y + h / 2) * sc]; }), fondo = PY + al * sc - 2;
    suelto.forEach(([x0, y0, o], i) => { const dst = pr.length ? pr.reduce((a, b) => Math.hypot(b[0] - x0, b[1] - y0) < Math.hypot(a[0] - x0, a[1] - y0) ? b : a) : [x0, fondo], x1 = dst[0] + ((i % 5) - 2) * 2.2, y1 = dst[1], my = y0 + Math.max(24, (y1 - y0) * 0.55);
      s += `<path d="M${x0} ${y0} C ${x0} ${my}, ${x1} ${my - 10}, ${x1} ${y1}" class="r-sue${o.on || o.hot ? ' on' : ''}" style="stroke:${o.plug}" data-ct="${esc('Cable directo al equipo (sin patchera)\n' + o.tip.split(' · ').join('\n'))}"></path>`; }); }
  // cables de poder: de la toma al costado del equipo
  if (V.pw !== false) for (const [x0, y0, eq, q, on, ti, tk] of cable) { const f = G.F[caraDe(eq)]; if (!f) continue; const [w, h] = gsz(eq), x1 = f.x + (eq.x + w) * sc - 4, y1 = f.y + eq.y * sc + h * sc / 2, my = Math.max(y0, y1) + 18;
    s += `<path d="M${x0} ${y0} C ${x0} ${my}, ${x1} ${my}, ${x1} ${y1}" class="r-pw${on ? ' on' : ''}" style="stroke:${(COL[q.col] || COL.negro)[1]}" data-ct="${esc('Cable de poder\nDe ' + nomIt(ti) + ' · toma ' + (tk + 1) + '\nA ' + nomIt(eq))}"/>`; }
  c.links.forEach((l, li) => { const a = pos[l[0].join(':')], b = pos[l[1].join(':')]; if (!a || !b) return; const on = hot.has(l[0].join(':')) && hot.has(l[1].join(':')), d = curva(a, b);
    const ct = esc(pcDesc(H, c, l)); s += `<path d="${d}" class="r-pc0${on ? ' on' : ''}" data-li="${li}" data-ct="${ct}"/><path d="${d}" class="r-pc${on ? ' on' : ''}${l[2] && l[2].sc ? ' sc' : ''}" data-li="${li}" data-ct="${ct}" stroke="${pcCol(H, c, l)}"/>`; });
  V._pos = pos; return s + '</svg>'; }
function frente(H, V) { if (H.cabs[V.cid] && H.cabs[V.cid].dim) return frenteGab(H, V); const c = H.cabs[V.cid], UH = 56, W = 700, top = 30, HH = top + c.cap * UH + 30, X0 = 46, X1 = 654, F0 = 70, F1 = 630;
  const devs = mapaDevs(H), pos = (V._pos = {}), ch = V.sel && V.sel[1] ? cadena(H, V.cid, V.sel[0], V.sel[1]) : [];
  const hot = new Set(ch.filter(x => x.t === 'p' && x.cid === V.cid).map(x => x.iid + ':' + x.pid));
  const cara = V.cara === 't' ? 't' : 'f', modo = it => ladoDe(it) === cara ? 'cara' : prof(it) === 'completa' ? 'dorso' : 'oculto', Z = V.sin0 ? [] : Z0(c);
  let s = `<svg viewBox="${Z.length ? -60 : 0} 0 ${W + (Z.length ? 120 : 0)} ${HH}" class="red-svg${ch.length > 1 ? ' sel' : ''}${H.editar() ? ' ed' : ''}" style="${V.fit ? 'height:100%;width:auto' : 'width:' + Math.round((V.zoom || 1) * 100) + '%'}" role="img" aria-label="${cara === 't' ? 'Parte de atrás' : 'Frente'} del rack ${esc(V.cid)}">
    ${RDEFS}
    <rect x="4" y="4" width="${W - 8}" height="${HH - 8}" rx="10" class="r-marco"/><rect x="14" y="${top - 10}" width="${W - 28}" height="${c.cap * UH + 20}" rx="3" class="r-fondo"/>
    <rect x="16" y="${top - 6}" width="28" height="${c.cap * UH + 12}" class="r-riel"/><rect x="${W - 44}" y="${top - 6}" width="28" height="${c.cap * UH + 12}" class="r-riel"/>`;
  for (let u = 1; u <= c.cap; u++) { const y = top + (u - 1) * UH; s += `<text x="25" y="${y + UH / 2 + 3}" class="r-u">${c.cap - u + 1}</text><text x="${W - 25}" y="${y + UH / 2 + 3}" class="r-u">${c.cap - u + 1}</text>`;
    for (const dy of [9, 28, 47]) s += `<rect x="35" y="${y + dy - 2.5}" width="5" height="5" class="r-ag"/><rect x="${W - 40}" y="${y + dy - 2.5}" width="5" height="5" class="r-ag"/>`; }
  // regletas verticales 0U: van atrás, entre el parante y el costado. Atrás se ven enteras con sus tomas; adelante, como un contorno.
  // «izq» y «der» son mirando el rack desde atrás (donde se trabaja con ellas): atrás la izquierda queda a la izquierda, adelante se ve del otro lado
  const zX = z => (z.lado === 'der') === (cara === 't') ? W + 14 : -50, zTom = (z, k) => { const n = +z.tom || 24, sp = (c.cap * UH - 70) / n; return [zX(z) + 18, top + 35 + (k + 0.5) * sp, Math.min(11, sp * 0.36)]; };
  for (const z of Z) { const x0 = zX(z), on = !!(V.sel && V.sel[0] === z.iid), q = (c.ports[z.iid] || {}).ent || {}, et = nomIt(z) + (q.rama ? ' · rama ' + q.rama : '') + (z.dudosa ? ' · a confirmar' : '');
    if (cara !== 't') { s += `<g data-z="${z.iid}" class="r-it r-fant${on ? ' on' : ''}"><title>${esc(et)} · está atrás</title><rect x="${x0}" y="${top - 6}" width="36" height="${c.cap * UH + 12}" rx="5" class="r-fan"/><text x="${x0 + 18}" y="${top - 12}" class="r-z0t">${esc(q.rama || '0U')}</text></g>`; continue; }
    s += `<g data-z="${z.iid}" class="r-it${on ? ' on' : ''}"><title>${esc(et)}</title><rect x="${x0}" y="${top - 6}" width="36" height="${c.cap * UH + 12}" rx="5" class="r-z0${z.dudosa ? ' duda' : ''}"/><text x="${x0 + 18}" y="${top - 12}" class="r-z0t">${esc(q.rama || '0U')}</text><rect x="${x0 + 9}" y="${top + c.cap * UH - 26}" width="18" height="16" rx="3" class="r-inlet"/></g>`;
    for (let k = 0; k < (+z.tom || 24); k++) { const pid = 't' + (k + 1), pq = (c.ports[z.iid] || {})[pid] || {}, eq = pq.pw && itemDe(c, pq.pw), [cx, cy, r] = zTom(z, k), elg = V.sel && V.sel[0] === z.iid && V.sel[1] === pid;
      s += `<g data-rp="${z.iid}:${pid}" class="r-p r-tp${elg ? ' on' : ''}${eq ? ' usa' : ''}"><title>${esc(nomIt(z))} · toma ${k + 1}${eq ? ' · ' + esc(nomIt(eq)) : ' · libre'}</title><circle cx="${cx}" cy="${cy}" r="${r}" class="r-toma"/>${eq ? `<circle cx="${cx}" cy="${cy}" r="${r * 0.6}" fill="#1d1f22" stroke="#E6BE1E" stroke-width="1.4"/>` : `<circle cx="${cx}" cy="${cy - r * 0.4}" r="1.5" fill="#0d0f11"/><circle cx="${cx}" cy="${cy + r * 0.4}" r="1.5" fill="#0d0f11"/>`}</g>`; } }
  const RC = V.rel && H.editar() ? relCur(c, V) : null;
  const P = (it, p, extra) => { const id = it.iid + ':' + p.id, inf = pd(c, it.iid, p.id), l = lk(c, it.iid, p.id), { st, q: vq } = stP(H, devs, c, V.cid, it, p.id), d = inf.dev && devs[inf.dev];
    const plug = l ? pcCol(H, c, l) : (inf.dev || inf.txt) && !esPP(it) ? (COL[inf.col] || COL.azul)[1] : '';
    let tip = nomIt(it) + ' · ' + nomP(it, p.id); if (inf.cab) tip += ' · cable ' + inf.cab; if (d) tip += ' · ' + nomDev(d); else if (inf.txt) tip += ' · ' + inf.txt; if (inf.fib) tip += ' · ' + inf.fib[0] + ' ' + hiloTxt(inf.fib[1]); if (vq) tip += tipVivo(vq);
    return Object.assign({ id, st, plug, tip, on: !!(V.sel && V.sel[0] === it.iid && V.sel[1] === p.id), hot: hot.has(id), inf, rel: !!(RC && RC.q && RC.pp.iid === it.iid && RC.q.id === p.id), sug: !!(RC && RC.sug && !RC.o && RC.sug[0] === it.iid && RC.sug[1] === p.id) }, extra); };
  // lo que está del otro lado (medio rack) se ve como un contorno; se toca igual para elegirlo
  for (const it of c.items) { const K = CAT[it.type]; if (!K || modo(it) !== 'oculto') continue; const y = top + (it.u - 1) * UH, h = K.U * UH - 3, otro = cara === 'f' ? 'Atrás' : 'Adelante';
    s += `<g data-it="${it.iid}" class="r-it r-fant${V.sel && V.sel[0] === it.iid ? ' on' : ''}"><title>${esc(nomIt(it))} · está ${otro.toLowerCase()}</title><rect x="${X0 + 4}" y="${y + 4}" width="${X1 - X0 - 8}" height="${h - 5}" rx="3" class="r-fan"/><text x="${(X0 + X1) / 2}" y="${y + Math.min(h / 2 + 5, 33)}" class="r-fant-t">${otro}: ${esc(corto(nomIt(it), 40))}</text></g>`; }
  // cables de poder: de cada toma a la fuente del equipo. Si se ve la parte de atrás del equipo, llegan a su entrada (por encima); si no, al costado y por detrás
  const yIt = it => top + (it.u - 1) * UH, hIt = it => (CAT[it.type] || { U: 1 }).U * UH - 3, entX = n => F1 - 46 - (n - 1) * 44, salX = n => F0 + 160 + (n - 1) * 30;
  let encima = ''; const cable = (d, col, on, arriba) => { const p = `<path d="${d}" class="r-pw${on ? ' on' : ''}" style="stroke:${(COL[col] || COL.negro)[1]}"/>`; if (arriba) encima += p; else s += p; };
  if (V.pw !== false) for (const it of c.items) { if (tb(it) !== 'pdu' || modo(it) !== 'cara') continue; const K = CAT[it.type] || {}, n = K.tom || 8, paso = Math.min(46, 380 / n), y0 = yIt(it) + (K.U * UH - 3) / 2 + 1;
    for (let k = 0; k < n; k++) { const pid = 't' + (k + 1), q = (c.ports[it.iid] || {})[pid] || {}, eq = q.pw && itemDe(c, q.pw); if (!eq) continue; const x0 = F0 + 190 + k * paso, on = !!(V.sel && V.sel[0] === it.iid && V.sel[1] === pid);
      if (modo(eq) === 'dorso') { const x1 = entX(q.fu === 'Fuente 2' ? 2 : 1), y1 = yIt(eq) + hIt(eq) / 2, sag = Math.max(y0, y1) + 24; cable(`M${x0} ${y0} C ${x0} ${sag}, ${x1} ${sag}, ${x1} ${y1}`, q.col, on, true); }
      else { const y1 = yIt(eq) + 18, x1 = F1 - 14 - (k % 4) * 6; cable(`M${x0} ${y0} C ${x0} ${(y0 + y1) / 2}, ${x1} ${(y0 + y1) / 2}, ${x1} ${y1}`, q.col, on, false); } } }
  // de dónde se alimenta cada regleta y cada UPS: de una salida de la UPS, o de la pared (baja por el costado con su etiqueta)
  if (V.pw !== false) for (const it of c.items) { if (!['pdu', 'ups'].includes(tb(it))) continue; const q = (c.ports[it.iid] || {}).ent, m = modo(it); if (!q || !q.de || m === 'oculto' || (tb(it) === 'ups' && m !== 'dorso')) continue;
    const y0 = yIt(it) + hIt(it) / 2, x0 = tb(it) === 'pdu' ? F0 + 162 : entX(1), on = !!(V.sel && V.sel[0] === it.iid && !V.sel[1]);
    if (q.de === 'ups') { const u = itemDe(c, q.ups); if (!u || modo(u) === 'oculto') continue; const vis = modo(u) === 'dorso', x1 = vis ? salX(+q.sal || 1) : F1 - 20, y1 = yIt(u) + hIt(u) / 2, sag = Math.max(y0, y1) + 26; cable(`M${x1} ${y1} C ${x1} ${sag}, ${x0} ${sag}, ${x0} ${y0}`, q.col, on, vis); }
    if (q.de === 'pared') { const yb = top + c.cap * UH + 12, xl = X0 + 9, et = [q.tab && 'Tablero ' + q.tab, q.lin, q.llave && 'llave ' + q.llave].filter(Boolean).join(' · ') || 'Toma de pared';
      cable(`M${x0} ${y0} C ${x0} ${y0 + 30}, ${xl} ${y0 + 10}, ${xl} ${y0 + 46} L ${xl} ${yb}`, q.col, on, false); encima += `<text x="${xl + 6}" y="${yb + 12}" class="r-pwt">${esc(corto(et, 60))}</text>`; } }
  // cables de poder de las regletas verticales (solo atrás): a la fuente si el equipo es de rack completo; si no, al costado del equipo
  if (V.pw !== false && cara === 't') for (const z of Z) for (let k = 0; k < (+z.tom || 24); k++) { const q = (c.ports[z.iid] || {})['t' + (k + 1)] || {}, eq = q.pw && itemDe(c, q.pw); if (!eq || !eq.u) continue;
    const [x0, y0] = zTom(z, k), on = !!(V.sel && V.sel[0] === z.iid && V.sel[1] === 't' + (k + 1)), izq = x0 < W / 2, vis = modo(eq) === 'dorso', x1 = vis ? entX(q.fu === 'Fuente 2' ? 2 : 1) : izq ? X0 + 10 : X1 - 10, y1 = vis ? yIt(eq) + hIt(eq) / 2 : yIt(eq) + 18, xm = (x0 + x1) / 2;
    cable(`M${x0} ${y0} C ${xm} ${y0}, ${xm} ${y1}, ${x1} ${y1}`, q.col, on, vis); }
  for (const it of c.items) { const K = CAT[it.type]; if (!K) continue; const y = top + (it.u - 1) * UH, h = K.U * UH - 3, pl = pielDe(it), claro = pl === 'plata', tx = claro ? '#39424a' : '#d5dbe0', tx2 = claro ? '#6b757d' : '#8f9aa3';
    const PS = puertos(it.type, it), sel = V.sel && V.sel[0] === it.iid && !V.sel[1];
    if (modo(it) === 'oculto') continue;
    if (modo(it) === 'dorso') { // parte de atrás de un equipo de rack completo: ventiladores y entradas de energía (las UPS, sus salidas)
      s += `<g data-it="${it.iid}" class="r-it r-dorso${sel ? ' on' : ''}"><title>${esc(nomIt(it))} · parte de atrás</title><rect x="${X0}" y="${y + 1.5}" width="${X1 - X0}" height="${h}" rx="2.5" fill="url(#rg-grafito)" class="r-cara"/>`;
      for (const ex of [X0 + 12, X1 - 12]) for (const ey of [y + 12, y + h - 9]) s += `<ellipse cx="${ex}" cy="${ey}" rx="4.4" ry="2.9" class="r-tor"/>`;
      s += `<text x="${F0 + 8}" y="${y + 21}" class="r-m" fill="#d5dbe0">${esc(corto(nomIt(it), 20))}</text><text x="${F0 + 8}" y="${y + 36}" class="r-m" fill="#8f9aa3">parte de atrás</text>`;
      if (tb(it) === 'ups') for (let k = 1; k <= 6; k++) { const x = salX(k); s += `<rect x="${x - 8}" y="${y + h / 2 - 7}" width="16" height="14" rx="2.5" class="r-inlet"/><text x="${x}" y="${y + h / 2 - 11}" class="r-num" fill="#8f9aa3">${k}</text>`; }
      else for (let k = 0; k < 3; k++) { const cx = F0 + 230 + k * 64, cy = y + h / 2, r = Math.min(20, h / 2 - 6); s += `<circle cx="${cx}" cy="${cy}" r="${r}" class="r-fanb"/><path d="M${cx - r * 0.6} ${cy}h${r * 1.2}M${cx} ${cy - r * 0.6}v${r * 1.2}" class="r-fanb"/>`; }
      const nf = tb(it) === 'ups' ? 1 : (it.fus || 1); for (let n = 1; n <= nf; n++) { const x = entX(n); s += `<rect x="${x - 10}" y="${y + h / 2 - 8}" width="20" height="16" rx="3" class="r-inlet"/><text x="${x}" y="${y + h / 2 + 20}" class="r-num" fill="#8f9aa3">${tb(it) === 'ups' ? 'entrada' : 'PSU ' + n}</text>`; }
      s += '</g>'; continue; }
    if (K.apo) s += `<g data-it="${it.iid}" class="r-it r-apo${sel ? ' on' : ''}"><rect x="${X0}" y="${y + 1.5}" width="${X1 - X0}" height="${h}" rx="2.5" class="r-cara r-apoh"/>`;
    else { s += `<g data-it="${it.iid}" class="r-it${sel ? ' on' : ''}"><rect x="${X0}" y="${y + 1.5}" width="${X1 - X0}" height="${h}" rx="2.5" fill="url(#rg-${pl})" class="r-cara"/>`;
      for (const ex of [X0 + 12, X1 - 12]) for (const ey of [y + 12, y + h - 9]) s += `<ellipse cx="${ex}" cy="${ey}" rx="4.4" ry="2.9" class="r-tor"/>`; }
    s += `<line x1="${F0}" x2="${F0}" y1="${y + 3}" y2="${y + h}" class="r-pli"/><line x1="${F1}" x2="${F1}" y1="${y + 3}" y2="${y + h}" class="r-pli"/>`;
    const nombre = (x, yy, n1) => { n1 = n1 || 16; const nm = nomIt(it); let a = nm, b = ''; if (nm.length > n1) { const i = nm.lastIndexOf(' ', n1); a = nm.slice(0, i > 4 ? i : n1); b = nm.slice(a.length).trim(); }
      return (H.editar() ? `<g class="r-pen" data-r="ren" data-v="it:${it.iid}" transform="translate(${x - 15} ${yy - 9})"><title>Cambiar el nombre</title><rect width="12" height="12" rx="2.5"/><path d="M3 9.5h1.8L9.6 4.7 7.8 2.9 3 7.7z"/></g>` : '') + `<text x="${x}" y="${yy}" class="r-n" fill="${tx}" data-nm="${it.iid}">${esc(a)}</text>` + (b ? `<text x="${x}" y="${yy + 10}" class="r-n" fill="${tx}">${esc(corto(b, n1))}</text>` : `<text x="${x}" y="${yy + 10}" class="r-m" fill="${tx2}">${esc(corto(it.modelo || (it.name ? K.n : ''), 22))}</text>`); };
    if (K.apo) { // la bandeja fija (va entre los tornillos) y el equipo apoyado arriba, con sus luces y puertos
      const ty = y + h - 5, bl = K.color === 'blanco', nP = PS.length, bw = Math.min(F1 - F0 - 160, Math.max(150, 40 + nP * 24)), bx = F1 - bw - 16, bh = Math.max(28, Math.min(h - 10, K.U > 1 ? h * 0.52 : h - 8)), by = ty - bh;
      s += `<rect x="${X0}" y="${ty}" width="${X1 - X0}" height="4" rx="1" fill="#59626A"/>`; for (const ex of [X0 + 12, X1 - 12]) s += `<ellipse cx="${ex}" cy="${ty - 3}" rx="4.4" ry="2.9" class="r-tor"/>`;
      s += `<text x="${F0 + 8}" y="${ty - 4}" class="r-m" fill="#8f9aa3">sobre bandeja</text>` + nombre(F0 + 8, y + (K.U > 1 ? 24 : 14), 18);
      if (K.ant) for (const ax of [bx + 8, bx + bw - 16]) s += `<rect x="${ax}" y="${y + 4}" width="8" height="${by - y}" rx="3" fill="${bl ? '#E4E7E9' : '#2A3036'}" stroke="rgba(0,0,0,.3)"/>`;
      s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7" fill="${bl ? '#F2F3F4' : '#2A3036'}" stroke="rgba(0,0,0,.35)"/>`;
      for (let i = 0; i < 9; i++) s += `<circle cx="${bx + 16 + i * 10}" cy="${by + 7}" r="1.5" fill="${i === 0 || i === 1 || i === 3 ? '#3DDC84' : '#9AA3AA'}"/>`;
      let x = bx + 22; const cy = by + bh / 2 + 4;
      PS.filter(p => p.k === 'fo').forEach(p => { const o = P(it, p); o.usado = !!o.inf.fib; o.hilo = o.inf.fib ? hiloCol(o.inf.fib[1])[1] : ''; s += `<rect x="${x - 8}" y="${cy - 8}" width="16" height="16" rx="1.6" fill="${/APC/.test(K.con || '') ? '#2E9E5B' : '#2F6FD6'}" class="r-ada"/>` + boca(x, cy, o); pos[o.id] = [x, cy]; x += 28; });
      PS.filter(p => p.k === 'sfp').forEach(p => { const o = P(it, p); s += sfp(x - 8, cy - 5, o); pos[o.id] = [x, cy]; x += 28; });
      PS.filter(p => p.k === 'rj').forEach(p => { const o = P(it, p); s += jack(x - 7, cy - 6, 14, true, o); pos[o.id] = [x, cy]; x += 21; }); }
    else if (K.mc) { s += nombre(F0 + 8, y + (K.U > 1 ? 24 : 22), 16);
      const fport = (p, cx, cy) => { const o = P(it, p); o.usado = !!o.inf.fib; o.hilo = o.inf.fib ? hiloCol(o.inf.fib[1])[1] : ''; s += `<rect x="${cx - 8}" y="${cy - 8}" width="16" height="16" rx="1.6" fill="#2F6FD6" class="r-ada"/>` + boca(cx, cy, o); pos[o.id] = [cx, cy]; };
      const rport = (p, x, yy, jw) => { const o = P(it, p); s += jack(x, yy, jw, true, o); pos[o.id] = [x + jw / 2, yy + 6]; };
      if (K.slots) { const cw = Math.min(30, (F1 - F0 - 170) / K.slots);
        for (let i = 0; i < K.slots; i++) { const x = F0 + 160 + i * cw, cx = x + (cw - 3) / 2, pf = PS.find(p => p.id === 'f' + (i + 1)), pr = PS.find(p => p.id === 'p' + (i + 1));
          s += `<rect x="${x}" y="${y + 6}" width="${cw - 3}" height="${h - 12}" rx="2" fill="#C9CFD4" stroke="rgba(0,0,0,.3)"/><text x="${cx}" y="${y + 15}" class="r-num" fill="#4a535b">${i + 1}</text><circle cx="${cx}" cy="${y + h / 2 + 4}" r="1.6" fill="${pd(c, it.iid, 'p' + (i + 1)).dev || lk(c, it.iid, 'p' + (i + 1)) ? '#3DDC84' : '#8D979F'}"/>`;
          if (pf) fport(pf, cx, y + 30); if (pr) rport(pr, cx - 6.5, y + h - 30, 13); } }
      else { const bx = F0 + 150, bw = 46 + (K.fo || 0) * 24 + (K.sfp ? 30 : 0) + 40, cy = y + h / 2 - 2;
        s += `<rect x="${F0 + 136}" y="${y + h - 6}" width="${F1 - F0 - 150}" height="3" rx="1" fill="#6a737b"/><rect x="${bx}" y="${y + 7}" width="${bw}" height="${h - 14}" rx="4" fill="#D9DEE2" stroke="rgba(0,0,0,.35)"/>`;
        let x = bx + 18; PS.filter(p => p.k === 'fo').forEach(p => { fport(p, x, cy); if (K.fo === 2) s += `<text x="${x}" y="${y + h - 10}" class="r-num" fill="#4a535b">${p.id === 'f1' ? 'TX' : 'RX'}</text>`; x += 24; });
        PS.filter(p => p.k === 'sfp').forEach(p => { const o = P(it, p); s += sfp(x - 8, cy - 5, o); pos[o.id] = [x, cy]; x += 30; });
        s += `<circle cx="${x}" cy="${cy - 6}" r="1.6" fill="#3DDC84"/><circle cx="${x}" cy="${cy}" r="1.6" fill="#3DDC84"/><circle cx="${x}" cy="${cy + 6}" r="1.6" fill="#E6BE1E"/>`;
        const pr = PS.find(p => p.k === 'rj'); if (pr) rport(pr, x + 12, cy - 6, 15); } }
    else if (K.pp) { // patchera de cobre: bocas numeradas y tira de etiquetas
      s += `<text x="${F0 + 6}" y="${y + 9.5}" class="r-m" fill="${tx2}">${esc(corto(nomIt(it), 40))}</text>`;
      PS.forEach((p, k) => { const row = Math.floor(k / 24), col = k % 24, x = F0 + 17 + col * 22 + Math.floor(col / 6) * 2.4, yy = y + row * UH + 19, o = P(it, p), et = o.inf.cab || (o.inf.dev ? o.inf.dev : '');
        s += `<text x="${x + 7.5}" y="${yy - 2.2}" class="r-num" fill="${tx2}">${p.n}</text>` + jack(x, yy, 15, true, o) + `<rect x="${x - 2.5}" y="${yy + 15}" width="20" height="9" rx="1" class="r-etq"/><text x="${x + 7.5}" y="${yy + 21.6}" class="r-et">${esc(corto(et, 7))}</text>`;
        pos[o.id] = [x + 7.5, yy + 6]; }); }
    else if (K.mod) { const M = modsDe(it), fpu = FPU(it), xa = F0 + 118, pw = (F1 - 8 - xa - (fpu - 1) * 5) / fpu; s += nombre(F0 + 8, y + 22, 14);
      M.forEach((code, sl) => { const D = MODF[code], x = xa + (sl % fpu) * (pw + 5), yy = y + Math.floor(sl / fpu) * UH + 5, ph = UH - 21, cas = !!D.cas;
        s += `<rect x="${x}" y="${yy}" width="${pw}" height="${ph}" rx="2" fill="${cas ? '#2A3036' : '#C9CFD4'}" stroke="rgba(0,0,0,.35)"/><text x="${x + 4}" y="${yy + 7.5}" class="r-num" style="text-anchor:start" fill="${cas ? '#C9CFD4' : '#4a535b'}">${LETRA[sl]}${cas ? ' · casete' + (D.cas === 'MPO' ? ' MPO' : ' de empalme') : ''}</text>`;
        if (!D.f) { s += `<circle cx="${x + 6}" cy="${yy + ph / 2 + 3}" r="1.8" class="r-tor"/><circle cx="${x + pw - 6}" cy="${yy + ph / 2 + 3}" r="1.8" class="r-tor"/><text x="${x + pw / 2}" y="${yy + ph / 2 + 5}" class="r-num" fill="#6e777f">ciego</text>`; return; }
        const nA = D.f / D.por, aw = Math.min(D.por * 8 + 3, (pw - 10) / nA - 1.5), gx = (pw - 8 - nA * aw) / Math.max(1, nA - 1), cw = (aw - 3) / D.por, k2 = Math.min(1, cw / 8.5), cy = yy + 17.5, PSs = PS.filter(p => p.slot === sl);
        for (let a = 0; a < nA; a++) { const ax = x + 4 + a * (aw + gx), f0 = pd(c, it.iid, PSs[a * D.por] && PSs[a * D.por].id).fib, F = f0 && fibDe(H, f0[0]);
          s += `<rect x="${ax}" y="${yy + 10}" width="${aw}" height="15" rx="1.4" fill="${D.apc ? '#2E9E5B' : F && /^om[34]/.test(F.tipo || '') ? '#35C2C1' : F && F.tipo === 'om2' ? '#C9B79A' : '#2F6FD6'}" class="r-ada"/>`;
          for (let j = 0; j < D.por; j++) { const p = PSs[a * D.por + j]; if (!p) continue; const o = P(it, p), cx = ax + 1.5 + cw * (j + 0.5); o.usado = !!o.inf.fib; o.hilo = o.inf.fib ? hiloCol(o.inf.fib[1])[1] : '';
            s += k2 < 1 ? `<g transform="translate(${cx} ${cy}) scale(${k2})">${boca(0, 0, o)}</g>` : boca(cx, cy, o); pos[o.id] = [cx, cy]; } } });
      s += barras(H, c, it, pos); }
    else if (K.fo) { const lc = (it.con || K.con) === 'LC', n = +it.fo > 0 ? +it.fo : K.fo, pares = lc ? Math.ceil(n / 2) : n, paso = Math.min(lc ? 40 : 36, (F1 - F0 - 150) / pares), xa = tb(it) === 'ros' ? F0 + 150 : F0 + 132;
      s += nombre(F0 + 8, y + 22, 18);
      for (let a = 0; a < pares; a++) { const x = xa + a * paso, ids = lc ? [PS[a * 2], PS[a * 2 + 1]] : [PS[a]], w = lc ? 27 : 17, f0 = pd(c, it.iid, ids[0].id).fib, F = f0 && fibDe(H, f0[0]), con = (F && F.con) || '';
        const cuerpo = /apc/.test(con) ? '#2E9E5B' : F && /^om[34]/.test(F.tipo || '') ? '#35C2C1' : F && F.tipo === 'om2' ? '#C9B79A' : '#2F6FD6';
        s += `<rect x="${x}" y="${y + 17}" width="${w}" height="17" rx="1.6" fill="${cuerpo}" class="r-ada"/><text x="${x + w / 2}" y="${y + 14}" class="r-num" fill="${tx2}">${lc ? (a * 2 + 1) + '·' + (a * 2 + 2) : a + 1}</text>`;
        ids.forEach((p, j) => { const o = P(it, p), cx = x + (lc ? 7.5 + j * 12 : w / 2), cy = y + 25.5; o.usado = !!o.inf.fib; o.hilo = o.inf.fib ? hiloCol(o.inf.fib[1])[1] : ''; s += boca(cx, cy, o); pos[o.id] = [cx, cy]; }); } s += barras(H, c, it, pos); }
    else if (K.rj || K.sfp) { const sw = esSW(it), rj = K.rj || 0, rows = sw && rj >= 16 ? 2 : 1, cols = rj / rows, PA = rj >= 48 ? 15.5 : 17, jw = PA - 3, x0p = sw ? F0 + (rj >= 48 ? 86 : 108) : F1 - 20 - cols * PA;
      s += nombre(F0 + 8, y + 21, rj >= 48 ? 11 : 14) + `<circle cx="${F0 + 10.5}" cy="${y + 42}" r="1.9" fill="#3DDC84"/><text x="${F0 + 15.5}" y="${y + 44}" class="r-num" style="text-anchor:start" fill="${tx2}">PWR</text>`;
      if (tb(it) === 'nvr' || tb(it) === 'srv') { for (let b = 0; b < 4; b++) s += `<rect x="${F0 + 130 + b * 84}" y="${y + 10}" width="76" height="${h - 20}" rx="2" class="r-bahia"/><circle cx="${F0 + 138 + b * 84}" cy="${y + h - 16}" r="1.4" fill="#3DDC84"/>`; }
      if (tb(it) === 'gw' || tb(it) === 'fw') s += `<rect x="${F0 + 96}" y="${y + 14}" width="44" height="24" rx="2.5" class="r-lcd"/><text x="${F0 + 118}" y="${y + 29}" class="r-num" fill="#7fd7e6">${tb(it) === 'fw' ? 'FW' : 'WAN'}</text>`;
      let xr = x0p + (tb(it) === 'gw' || tb(it) === 'fw' ? 56 : 0), xfin = xr;
      PS.filter(p => p.k === 'rj').forEach((p, k) => { const col = rows === 2 ? Math.floor(k / 2) : k, up = rows === 2 ? k % 2 === 0 : true, x = xr + col * PA + (cols >= 12 ? Math.floor(col / 6) * 7 : 0), yy = rows === 2 ? (up ? y + 12 : y + 29) : y + 21, o = P(it, p);
        if (sw) o.poe = o.inf.poe ? 1 : 0;
        s += `<text x="${x + jw / 2}" y="${up ? yy - 2.4 : yy + 18.4}" class="r-num" fill="${tx2}">${p.n}</text>` + jack(x, yy, jw, up, o); pos[o.id] = [x + jw / 2, yy + 6]; xfin = Math.max(xfin, x + jw); });
      const S = PS.filter(p => p.k === 'sfp'), sr = S.length >= 4 ? 2 : 1, xs = rj ? xfin + 14 : F0 + 122;
      S.forEach((p, k) => { const col = sr === 2 ? Math.floor(k / 2) : k, r = sr === 2 ? k % 2 : 0, x = xs + col * (S.length > 4 ? 30 : 21), yy = sr === 2 ? (r ? y + 32 : y + 14) : y + 23, o = P(it, p);
        const f = o.inf.fib || (lk(c, it.iid, p.id) ? (pd(c, otro(lk(c, it.iid, p.id), it.iid, p.id)[0], otro(lk(c, it.iid, p.id), it.iid, p.id)[1]).fib) : null); if (o.plug && f) o.plug = fibCol(fibDe(H, f[0]));
        s += sfp(x, yy, o) + (S.length > 4 ? `<text x="${x + 22}" y="${yy + 7.5}" class="r-num" fill="${tx2}">${p.n}</text>` : ''); pos[o.id] = [x + 8, yy + 5]; });
      if (S.length && S.length <= 4) s += `<text x="${xs + (sr === 2 ? S.length / 2 : S.length) * 10.5 - 2.5}" y="${y + 9.5}" class="r-num" fill="${tx2}">SFP</text>`; }
    else { s += nombre(F0 + 8, y + (K.U > 1 ? 24 : 22), 20);
      if (tb(it) === 'org') for (let k = 0; k < 6; k++) s += `<path d="M${F0 + 150 + k * 76} ${y + 12}h34a7 7 0 0 1 7 7v14a7 7 0 0 1-7 7h-34" class="r-aro"/>`;
      if (tb(it) === 'ups') s += `<rect x="${F0 + 150}" y="${y + 22}" width="92" height="${h - 44}" rx="3" class="r-lcd"/><text x="${F0 + 196}" y="${y + h / 2 + 4}" class="r-n" fill="#7fd7e6" style="text-anchor:middle">230 V · 100%</text>` + Array.from({ length: 22 }, (_, k) => `<rect x="${F0 + 270 + k * 12}" y="${y + 16}" width="5" height="${h - 32}" rx="2" class="r-rej"/>`).join('');
      if (tb(it) === 'pdu') s += `<rect x="${F0 + 152}" y="${y + h / 2 - 8}" width="20" height="16" rx="3" class="r-inlet"><title>Entrada de energía</title></rect>`;
      if (tb(it) === 'pdu') { const n = K.tom || 8, paso = Math.min(46, 380 / n); s += Array.from({ length: n }, (_, k) => { const pid = 't' + (k + 1), q = (c.ports[it.iid] || {})[pid] || {}, eq = q.pw && itemDe(c, q.pw), cx = F0 + 190 + k * paso, on = V.sel && V.sel[0] === it.iid && V.sel[1] === pid;
          return `<g data-rp="${it.iid}:${pid}" class="r-p r-tp${on ? ' on' : ''}${eq ? ' usa' : ''}"><title>Toma ${k + 1}${eq ? ' · ' + esc(nomIt(eq)) : ' · libre'}</title><circle cx="${cx}" cy="${y + h / 2 + 1}" r="12" class="r-toma"/><circle cx="${cx - 5}" cy="${y + h / 2 + 1}" r="1.8" fill="#0d0f11"/><circle cx="${cx + 5}" cy="${y + h / 2 + 1}" r="1.8" fill="#0d0f11"/>${eq ? `<circle cx="${cx}" cy="${y + h / 2 + 1}" r="7" fill="#1d1f22" stroke="#E6BE1E" stroke-width="1.6"/>` : ''}</g>`; }).join('') + `<rect x="${F0 + 128}" y="${y + 17}" width="18" height="20" rx="2" fill="#D2474B"/>`; }
      if (tb(it) === 'odf') s += `<rect x="${F0 + 150}" y="${y + 12}" width="${F1 - F0 - 170}" height="${h - 24}" rx="3" class="r-bahia"/><path d="M${F0 + 190} ${y + h / 2}c40-22 80 22 120 0s80-22 120 0 80 22 120 0" class="r-aro" style="stroke:#E6BE1E"/>`;
      if (tb(it) === 'shelf') s += `<rect x="${F0 + 150}" y="${y + h - 16}" width="${F1 - F0 - 170}" height="6" rx="2" class="r-bahia"/>`; }
    s += '</g>'; }
  c.links.forEach((l, li) => { const a = pos[l[0].join(':')], b = pos[l[1].join(':')]; if (!a || !b) return; const on = hot.has(l[0].join(':')) && hot.has(l[1].join(':')), d = curva(a, b);
    const ct = esc(pcDesc(H, c, l)); s += `<path d="${d}" class="r-pc0${on ? ' on' : ''}" data-li="${li}" data-ct="${ct}"/><path d="${d}" class="r-pc${on ? ' on' : ''}${l[2] && l[2].sc ? ' sc' : ''}" data-li="${li}" data-ct="${ct}" stroke="${pcCol(H, c, l)}"/>`; });
  V._pos = pos; return s + encima + '</svg>'; }
// la curva de un patch cord que cuelga entre dos puertos
const curva = (a, b) => { const my = Math.max(a[1], b[1]) + 15 + Math.min(40, Math.abs(a[0] - b[0]) * 0.1 + Math.abs(a[1] - b[1]) * 0.2); return `M${a[0]} ${a[1]} C ${a[0]} ${my}, ${b[0]} ${my}, ${b[0]} ${b[1]}`; };

/* ---------- panel de la derecha ---------- */
const ENCH = [['schuko', 'Schuko'], ['iram', 'IRAM (3 patas planas)'], ['c13', 'C13'], ['c14', 'C14'], ['c19', 'C19'], ['c20', 'C20'], ['c7', 'C7 (ocho)'], ['c5', 'C5 (trébol)'], ['nema', 'NEMA 5-15'], ['born', 'Bornera o directo'], ['trafo', 'Fuente externa (transformador)']], ENCHN = Object.fromEntries(ENCH);
const cableTxt = q => [q.ca || q.cb ? (ENCHN[q.ca] || '¿?') + ' → ' + (ENCHN[q.cb] || '¿?') : '', q.m ? String(q.m).replace('.', ',') + ' m' : '', q.col && COL[q.col] ? COL[q.col][0].toLowerCase() : ''].filter(Boolean).join(' · ');
const cableCampos = (o, q, a, b) => `<div class="red-sec">Cable de poder</div><div class="red-g2">${campo(a || 'Punta de la toma', sel(o, 'ca', q.ca, ENCH, 'Sin anotar'))}${campo(b || 'Punta del equipo', sel(o, 'cb', q.cb, ENCH, 'Sin anotar'))}${campo('Largo (m)', inp(o, 'm', q.m == null ? '' : String(q.m).replace('.', ','), 'inputmode="decimal" maxlength="6" placeholder="Ej.: 1,5"'))}${campo('Color', sel(o, 'col', q.col, Object.entries(COL).map(([k, v]) => [k, v[0]]), 'Negro'))}</div>`;
// de dónde se alimenta una regleta o una UPS: una salida de UPS o una toma de pared (tablero, línea, llave)
// ficha de una regleta vertical 0U (va atrás, en el canal del costado; no ocupa U)
const LADO0 = [['izq', 'Izquierda (mirando desde atrás)'], ['der', 'Derecha (mirando desde atrás)']];
function panelZ0(H, V, c, z, ed) { const n = +z.tom || 24, us = Array.from({ length: n }, (_, k) => ((c.ports[z.iid] || {})['t' + (k + 1)] || {}).pw).filter(Boolean).length;
  let h = `<div class="red-h"><small>Regleta vertical 0U en ${esc(V.cid)}</small><b>${esc(nomIt(z))}</b></div><dl class="red-rows">${fila('Lugar', 'Atrás, ' + (z.lado === 'der' ? 'a la derecha' : 'a la izquierda') + ' mirando desde atrás · no ocupa U')}${fila('Tomas', us + ' usadas de ' + n)}${z.dudosa ? fila('Estado', '<span class="t-warn">A confirmar</span>') : ''}${!ed && z.modelo ? fila('Modelo', esc(z.modelo)) : ''}${!ed && z.nota ? fila('Nota', esc(z.nota)) : ''}${!ed ? entHTML(c, z, false) : ''}</dl>`;
  if (!ed) return h + '<p class="red-ayuda">Tocá una toma para ver qué tiene enchufado. Se ve en «Atrás».</p>';
  return h + `<div class="red-sec">Datos</div><div class="red-g2">${campo('Nombre', inp('z', 'name', z.name, 'maxlength="50" placeholder="Ej.: PDU A"'))}${campo('Modelo', inp('z', 'modelo', z.modelo, 'maxlength="70" placeholder="Ej.: APC AP7941B"'))}
    ${campo('Lado', sel('z', 'lado', z.lado === 'der' ? 'der' : 'izq', LADO0))}${campo('Tomas', inp('z', 'tom', n, 'type="number" min="4" max="48" step="1" inputmode="numeric"'))}${campo('Estado', sel('z', 'dudosa', z.dudosa ? '1' : '', [['', 'Confirmada'], ['1', 'A confirmar (sin foto)']]))}${campo('Nota', inp('z', 'nota', z.nota, 'maxlength="120"'))}</div>
    ${entHTML(c, z, true)}<p class="red-ayuda">Las tomas se ven en «Atrás»: tocá una para elegir qué equipo va enchufado.</p><div class="red-g"><button class="red-b pel" data-r="z0rm">Quitar la regleta</button></div>`; }
function entHTML(c, it, ed) { const q = (c.ports[it.iid] || {}).ent || {}, ups = c.items.filter(x => tb(x) === 'ups' && x !== it), de = q.de || '';
  const txt = de === 'ups' ? (itemDe(c, q.ups) ? nomIt(itemDe(c, q.ups)) + (q.sal ? ' · salida ' + q.sal : '') : 'UPS sin elegir') : de === 'pared' ? ['Toma de pared', q.toma, q.tab && 'tablero ' + q.tab, q.lin && 'línea ' + q.lin, q.llave && 'llave ' + q.llave].filter(Boolean).join(' · ') : '';
  if (!ed) return fila('Se alimenta de', txt || q.rama ? esc([txt, q.rama && 'rama ' + q.rama].filter(Boolean).join(' · ')) + (cableTxt(q) ? '<br><span class="red-mut">' + esc(cableTxt(q)) + '</span>' : '') : '<span class="red-mut">sin anotar</span>');
  let h = `<div class="red-sec">Se alimenta de</div>${campo('Desde', sel('ent', 'de', de, [...(ups.length ? [['ups', 'Una UPS de este rack']] : []), ['pared', 'Toma de pared o tablero']], 'Sin anotar'))}${campo('Rama de energía', sel('ent', 'rama', q.rama || '', [['A', 'Rama A'], ['B', 'Rama B']], 'Sin rama'))}`;
  if (de === 'ups') h += `<div class="red-g2">${campo('UPS', sel('ent', 'ups', q.ups, ups.map(x => [x.iid, nomIt(x) + ' · ' + uTx(c, x.u, (CAT[x.type] || {}).U || 1)]), 'Elegí'))}${campo('Salida de la UPS', inp('ent', 'sal', q.sal, 'inputmode="numeric" maxlength="3" placeholder="Ej.: 3"'))}</div>`;
  if (de === 'pared') h += `<div class="red-g2">${campo('Tablero', inp('ent', 'tab', q.tab, 'maxlength="40" placeholder="Ej.: TG planta baja"'))}${campo('Línea o circuito', inp('ent', 'lin', q.lin, 'maxlength="30" placeholder="Ej.: L3 · fase R"'))}${campo('Llave', inp('ent', 'llave', q.llave, 'maxlength="30" placeholder="Ej.: térmica 2×16 A"'))}${campo('Toma', inp('ent', 'toma', q.toma, 'maxlength="30" placeholder="Ej.: T-12"'))}</div>`;
  return '<div class="red-pent">' + (de ? h + cableCampos('ent', q, 'Punta de la UPS o la pared', 'Punta de ' + (tb(it) === 'ups' ? 'la UPS' : 'la regleta')) : h) + '</div>'; }   // red-pent: lo de la energía se guarda en el equipo (no es el formulario de entrada de fibra, que también usa «ent»)
const opt = (v, t, cur) => `<option value="${esc(v)}" ${String(cur || '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`;
const campo = (t, h, cls) => `<label class="red-f ${cls || ''}"><span>${t}</span>${h}</label>`;
const inp = (o, k, v, extra) => `<input data-r="set" data-o="${o}" data-k="${k}" value="${esc(v == null ? '' : v)}" ${extra || ''}>`;
const sel = (o, k, cur, ops, vacio) => `<select data-r="set" data-o="${o}" data-k="${k}">${vacio != null ? opt('', vacio, cur) : ''}${ops.map(([v, t]) => opt(v, t, cur)).join('')}</select>`;
const fila = (k, v) => `<div class="red-row"><dt>${k}</dt><dd>${v}</dd></div>`;
const colSel = (o, cur) => sel(o, 'col', cur, Object.entries(COL).map(([k, v]) => [k, v[0]]), 'Sin anotar');

function pasos(H, V, ch) { const devs = mapaDevs(H);
  return `<ol class="red-ch">${ch.map(x => {
    if (x.t === 'p') { const c = H.cabs[x.cid], it = itemDe(c, x.iid), yo = V.sel && x.cid === V.cid && x.iid === V.sel[0] && x.pid === V.sel[1];
      return `<li class="p${yo ? ' yo' : ''}"><a href="#" data-r="ver" data-v="${esc(x.cid + '|' + x.iid + '|' + x.pid)}"><small>${esc(x.cid)}</small>${esc(nomIt(it))} · <b>${nomP(it, x.pid)}</b></a></li>`; }
    if (x.t === 'pc') { const c = H.cabs[x.cid], m = x.l[2] && x.l[2].m; return `<li class="e"><i style="background:${pcCol(H, c, x.l)}"></i>patch cord${m ? ' · ' + dec(m) + ' m' : ''}${x.l[2] && x.l[2].sc ? ' · <span class="t-warn">sin confirmar</span>' : ''}</li>`; }
    if (x.t === 'fo') { const F = x.F, m = F && H.largo ? H.largo(F) : 0, db = F && F.db && F.db[x.hilo]; return `<li class="e"><i style="background:${hiloCol(x.hilo)[1]}"></i>fibra <a href="#" data-r="ir" data-v="${esc(x.id)}">${esc(x.id)}</a> · ${hiloTxt(x.hilo, F)}${F && F.tipo ? ' · ' + esc(FTIPO[F.tipo][0].split(' (')[0].toLowerCase()) : ''}${m ? ' · ' + m + ' m' : ''}${db != null ? ' · ' + String(db).replace('.', ',') + ' dB' : ''}</li>`; }
    if (x.t === 'en') return `<li class="e"><i style="background:${x.fo ? COL.amarillo[1] : COL.azul[1]}"></i>enlace que se ve en la red${H.editar() ? '' : ', sin detallar el cable'}</li>`;
    if (x.t === 'cb') { const p = x.p; return `<li class="e"><i style="background:${(COL[p.col] || ['', 'var(--muted,#667)'])[1]}"></i>cable${p.cab ? ' <b>' + esc(p.cab) + '</b>' : ''}${p.cat ? ' · ' + esc(p.cat) : ''}${p.m ? ' · ' + esc(p.m) + ' m' : ''}${p.cert ? ` · <span class="${p.cert === 'ok' ? 't-ok' : 't-crit'}">${CERT[p.cert].toLowerCase()}</span>` : ''}</li>`; }
    if (x.t === 'ros') return `<li class="p ros"><span><small>Roseta</small><b>${esc(x.p.ros)}</b>${x.p.rosl ? ' · ' + esc(x.p.rosl) : ''}</span></li>`;
    if (x.t === 'pce') { const q = x.p; return `<li class="e"><i style="background:${(COL[q.pcc] || ['', 'var(--muted,#667)'])[1]}"></i>patch cord del equipo${q.pcm ? ' · ' + dec(q.pcm) + ' m' : ''}${q.pcc && COL[q.pcc] ? ' · ' + COL[q.pcc][0].toLowerCase() : ''}</li>`; }
    if (x.t === 'eq') { const d = x.dev && devs[x.dev]; if (d && d.campo) return `<li class="q"><a href="#" data-r="tab" data-v="equipos">${esc(nomDev(d))}</a> · ${esc(tcNom(d.campo))}${d.lugar ? ' · ' + esc(d.lugar) : ''}</li>`; return `<li class="q ${d ? d.estado || 'ok' : ''}">${x.dev ? `<a href="#" data-r="ir" data-v="${esc(x.dev)}">${esc(nomDev(d) || x.dev)}</a>${d && d.lugar ? ' · ' + esc(d.lugar) : ''}${d ? ` · <span class="t-${d.estado || 'ok'}">${EST[d.estado || 'ok']}</span>` : ''}` : esc(x.txt)}</li>`; }
    return `<li class="q off">${esc(x.txt)}</li>`; }).join('')}</ol>`; }

// ---------- armar rápido: plantillas de rack, numerar bocas en serie, conectar 1 a 1 y pegar desde Excel ----------
const PLANT = [['d24', 'Distribución 24 bocas', ['pc24', 'org', 'sw24', 'org', 'shelf', 'pdu']], ['d48', 'Distribución 48 bocas', ['pc48', 'org', 'sw48', 'org', 'pdu', 'ups']],
  ['cctv', 'Cámaras con grabador', ['pc24', 'org', 'sw24', 'nvr', 'shelf', 'pdu']], ['core', 'Rack principal', ['pp24', 'swc', 'org', 'pc24', 'org', 'sw24', 'fw', 'gw', 'pdu', 'ups']]];
const plantU = l => l.reduce((a, t) => a + (CAT[t] || { U: 1 }).U, 0);
const nuevoIid = (c, tp) => { let n = 1; while (c.items.some(o => o.iid === tp + n)) n++; return tp + n; };
const libresDe = c => { const oc = new Set(); for (const o of c.items) if (o.lado !== 't' && CAT[o.type]) for (let i = 0; i < CAT[o.type].U; i++) oc.add(o.u + i); return c.cap - oc.size; };
function ponerPlant(c, l) { const nuevos = []; let u = 1; for (const tp of l) { const it = { type: tp }; while (u <= c.cap && !entra(c, it, u)) u++; if (u > c.cap) return null; const o = Object.assign({ iid: nuevoIid(c, tp), type: tp, u }, CAT[tp].marca ? { modelo: CAT[tp].n } : {}); c.items.push(o); nuevos.push(o); u += CAT[tp].U; }
  c.items.sort((x, y) => x.u - y.u); return nuevos; }
const swCobre = o => !!(CAT[o.type] && /^sw/.test(o.type) && (CAT[o.type].rj || 0) > 0);
function numerar(c, iid, pre, desde) { const it = itemDe(c, iid); if (!it) return 0; const ps = puertos(it.type, it).filter(q => q.k === 'rj' || q.k === 'fo'), w = String(desde + ps.length - 1).length; c.ports[iid] = c.ports[iid] || {};
  ps.forEach((q, i) => { const n = String(desde + i).padStart(w, '0'); c.ports[iid][q.id] = { ...(c.ports[iid][q.id] || {}), cab: pre + n }; }); return ps.length; }
function pegar(c, iid, txt, eqs) { const it = itemDe(c, iid); if (!it) return 0; const busca = t => { const k = String(t).trim().toLowerCase(); return (eqs || []).find(d => String(d.id).toLowerCase() === k || (d.nombre && String(d.nombre).trim().toLowerCase() === k)); }; const ids = new Set(puertos(it.type, it).map(q => q.id)); let n = 0; c.ports[iid] = c.ports[iid] || {};
  for (const fila of String(txt || '').split(/\r?\n/)) { const col = fila.split(/\t|;/).map(x => x.trim()); const b = parseInt(col[0], 10); if (!(b > 0)) continue; const pid = (puertos(it.type, it)[0] || {}).k === 'fo' ? 'f' + b : 'p' + b; if (!ids.has(pid)) continue;
    const q = { ...(c.ports[iid][pid] || {}) }; if (col[1]) q.cab = col[1].slice(0, 60); if (col[2]) { const d = busca(col[2]); if (d) { q.dev = d.id; delete q.txt; } else { q.txt = col[2].slice(0, 80); delete q.dev; } } const m = parseFloat((col[3] || '').replace(',', '.')); if (m > 0) q.m = Math.round(m * 10) / 10; if (/^(pas|aprob|ok|✓)/i.test(col[4] || '')) q.cert = 'ok'; else if (/^(fail|fall|no)/i.test(col[4] || '')) q.cert = 'falla'; c.ports[iid][pid] = q; n++; }
  return n; }
function cablesGab(c) { const sws = c.items.filter(swCobre);
  return `<details class="red-mas"><summary>Cargar los cables desde Excel</summary><p class="red-ayuda">Una fila por cable: puerto del switch, etiqueta, destino (código o nombre del equipo, ej.: la cámara) y metros. Si el destino coincide con un equipo, queda enlazado.</p><div class="red-g">${campo('Switch', `<select id="red-pp">${sws.map(o => opt(o.iid, nomIt(o), '')).join('')}</select>`)}<textarea id="red-pegar" rows="5" placeholder="1&#9;C-01&#9;Cámara portón&#9;35"></textarea><button class="red-b" data-r="pegar">Cargar las filas</button></div></details>`; }
function armarRapido(c, V, H) { const lib = libresDe(c), pps = c.items.filter(esPP), so = l => l.map(o => opt(o.iid, nomIt(o) + ' · ' + uTx(c, o.u, (CAT[o.type] || {}).U || 1), '')).join('');
  let h = mapaSec(V) + relSeccion(c, !!RV(H)) + `<div class="red-sec">Armar rápido</div>`;
  h += `<p class="red-ayuda">Elegí qué tiene el rack y quedan puestos los equipos en su lugar (sin cables).</p><div class="red-plant">${PLANT.map(([k, n, l]) => { const U = plantU(l), ok = U <= lib; return `<button class="red-b" data-r="plant" data-v="${k}" ${ok ? '' : 'disabled'} title="${esc(l.map(t => CAT[t].n).join(', '))}"><b>${esc(n)}</b><small>${ok ? U + ' U · ' + l.length + ' equipos' : 'no entra: necesita ' + U + ' U'}</small></button>`; }).join('')}</div>`;
  if (pps.length) h += `<div class="red-sec">Numerar bocas en serie</div><div class="red-g2">${campo('Patchera', `<select id="red-np">${so(pps)}</select>`)}${campo('Empieza con', `<input id="red-npre" maxlength="12" placeholder="Ej.: E7-">`)}${campo('Desde el número', `<input id="red-ndes" inputmode="numeric" maxlength="4" value="1">`)}</div><div class="red-g"><button class="red-b" data-r="numerar">Numerar todas las bocas</button></div>
    <details class="red-mas"><summary>Pegar desde Excel</summary><p class="red-ayuda">Una fila por boca: número de boca, etiqueta, destino, metros y, si la tenés, la certificación (Aprobado o Falló; también PASS o FAIL del certificador). Copiá las columnas de la planilla y pegalas acá.</p><div class="red-g">${campo('Patchera', `<select id="red-pp">${so(pps)}</select>`)}<textarea id="red-pegar" rows="5" placeholder="1&#9;E7-01&#9;Cámara andén 1&#9;35"></textarea><button class="red-b" data-r="pegar">Cargar las filas</button></div></details>`;
  // (conectar todo 1 a 1 se sacó: Christian, 21/11, «que se coloquen todos los cables está mal»; las conexiones van a salir de la planilla)
  return h; }
// ---------- relevar las conexiones de un rack ya armado (Christian, 7/12: «si el mapeo de racks con todas las conexiones no se puede hacer rápido estamos en horno») ----------
// Boca por boca, de a un toque: Ondi propone el puerto siguiente del switch; si es otro, se toca en el dibujo. Pasa sola a la boca siguiente.
// No pone cables solos (Christian, 21/11): cada patch cord lo confirma quien está frente al rack.
const relPs = it => puertos(it.type, it).filter(q => q.k === 'rj' || q.k === 'fo');
const relSwPs = (it, med) => puertos(it.type, it).filter(q => med === 'fibra' ? q.k !== 'rj' : q.k === 'rj');
const relDestino = it => !esPP(it) && !!it && (esSW(it) || !!CAT[it.type] && (CAT[it.type].rj || CAT[it.type].sfp || CAT[it.type].fo));
const relAv = R => { if (!R.ord) return R.i++; const k = R.ord.indexOf(R.i); R.i = k >= 0 && k < R.ord.length - 1 ? R.ord[k + 1] : 1e9; };
function relCur(c, V) { const R = V.rel, pp = R && itemDe(c, R.pp); if (!pp) return null; const L = relPs(pp); if (R.i >= L.length) return { pp, L, fin: true };
  const q = L[R.i], l = lk(c, pp.iid, q.id), o = l ? otro(l, pp.iid, q.id) : null, med = medio(c, pp.iid, q.id); let sug = null;
  if (R.viv || R.ord) return { pp, L, q, o, sug, med };   // con la red (o probando tres) no se propone: lo dice el switch
  const sws = R.sw && itemDe(c, R.sw) ? [itemDe(c, R.sw)] : []; for (const o2 of c.items) if (relDestino(o2) && !sws.includes(o2)) sws.push(o2);
  for (const sw of sws) { const SL = relSwPs(sw, med); if (!SL.length) continue; let j = sw.iid === R.sw ? R.j : 0; while (j < SL.length && lk(c, sw.iid, SL[j].id)) j++; if (j < SL.length) { sug = [sw.iid, SL[j].id]; break; } }
  return { pp, L, q, o, sug, med }; }
// conecta la boca actual con [iid, pid], anota el destino si lo escribieron y pasa a la siguiente; devuelve un texto si no se puede
function relConectar(H, c, V, dst, dest) { const C = relCur(c, V); if (!C || C.fin) return 'Ya no quedan bocas'; const a = [C.pp.iid, C.q.id];
  const it = itemDe(c, dst[0]); if (!it) return 'Ese puerto no está'; if (esPP(it)) return 'Es una boca de patchera: tocá el puerto del switch'; const no = noEntra(c, a, dst); if (no) return no;
  V.rel.hist.push({ i: V.rel.i, links: c.links.slice(), port: JSON.stringify(pd(c, a[0], a[1])), sw: V.rel.sw, j: V.rel.j, dst: [dst[0], dst[1], JSON.stringify(pd(c, dst[0], dst[1]))] });
  const ya = lk(c, a[0], a[1]); if (ya && ya === lk(c, dst[0], dst[1])) c.links = c.links.map(l => l === ya ? confirmado(l) : l);   // es el mismo que estaba: queda con su color y su largo
  else { c.links = c.links.filter(l => l !== ya && l !== lk(c, dst[0], dst[1])); c.links.push([a, [dst[0], dst[1]]]); } relDest(H, c, a, dest); pasaEquipo(H, c, a, dst); snd('cable');
  const SL = relSwPs(it, C.med); V.rel.sw = it.iid; V.rel.j = SL.findIndex(x => x.id === dst[1]) + 1; relAv(V.rel); V.rel.n = (V.rel.n || 0) + 1; return ''; }
// un patch cord propuesto y sin confirmar lleva la fecha en l[2].sc; al confirmarlo se le saca
const confirmado = l => { if (!l[2] || !l[2].sc) return l; const { sc, ...m } = l[2]; return Object.keys(m).length ? [l[0], l[1], m] : [l[0], l[1]]; };
// lo que se había anotado en el puerto del switch (porque se lo vio en la red) pasa a la boca de la patchera, que es donde termina el cable del equipo
function pasaEquipo(H, c, a, dst) { const q = pd(c, dst[0], dst[1]), b = pd(c, a[0], a[1]); if (!(q.dev || q.txt) || b.dev || (b.txt && !q.dev)) return; const d = pd(c, a[0], a[1], true);
  if (q.dev) { d.dev = q.dev; delete d.txt; } else d.txt = q.txt; if (q.auto) d.auto = q.auto; delete q.dev; delete q.txt; delete q.auto; }
function relDest(H, c, a, dest) { dest = String(dest || '').trim(); if (!dest) return; const q = pd(c, a[0], a[1], true), k = dest.toLowerCase(), d = todosDevs(H).find(x => String(x.id).toLowerCase() === k || (x.nombre && String(x.nombre).trim().toLowerCase() === k));
  if (d) { q.dev = d.id; delete q.txt; } else { q.txt = dest.slice(0, 80); delete q.dev; } }
function relSaltar(H, c, V, sacar, dest) { const C = relCur(c, V); if (!C || C.fin) return; const a = [C.pp.iid, C.q.id];
  V.rel.hist.push({ i: V.rel.i, links: c.links.slice(), port: JSON.stringify(pd(c, a[0], a[1])), sw: V.rel.sw, j: V.rel.j });
  if (sacar) c.links = c.links.filter(l => l !== lk(c, a[0], a[1])); relDest(H, c, a, dest); relAv(V.rel); }
function relAtras(c, V) { const s = V.rel.hist.pop(); if (!s) return false; c.links = s.links; const pp = itemDe(c, V.rel.pp), q = pp && relPs(pp)[s.i];
  if (s.dst) { const [i2, p2, t2] = s.dst; const d0 = JSON.parse(t2); if (Object.keys(d0).length) (c.ports[i2] = c.ports[i2] || {})[p2] = d0; else if (c.ports[i2]) delete c.ports[i2][p2]; }
  if (q) { const p0 = JSON.parse(s.port); c.ports[pp.iid] = c.ports[pp.iid] || {}; if (Object.keys(p0).length) c.ports[pp.iid][q.id] = p0; else delete c.ports[pp.iid][q.id]; }
  V.rel.i = s.i; V.rel.sw = s.sw; V.rel.j = s.j; return true; }
function relEmpezar(c, V, iid, desde) { const pp = itemDe(c, iid); if (!pp || !esPP(pp)) return 'Elegí una patchera'; if (!c.items.some(relDestino)) return 'Primero poné el switch en el rack';
  const L = relPs(pp), i = Math.max(0, Math.min(L.length - 1, (desde || 1) - 1)); V.rel = { pp: iid, i, sw: '', j: 0, hist: [], n: 0 }; V.relE = null; V.fit = false; V.sel = null; V.linking = false; V._relVer = true; return ''; }
const RV = H => H && H.puente && window.OndiRelevo;   // «Relevar con la red» se baja con la documentación (relevo.js); en la maqueta no está
const relNom = (it, pid) => nomIt(it) + ' · ' + nomP(it, pid);
// barra fija abajo del dibujo: la boca que toca, el puerto que propone y los botones grandes (para usar parado frente al rack, con el celular)
function relBarra(H, V) { const c = H.cabs[V.cid]; if (!V.rel || !H.editar() || !c) return ''; const C = relCur(c, V); if (!C) { V.rel = null; return ''; } if ((V.rel.viv || V.rel.ord) && RV(H)) return RV(H).barra(H, V, C);
  const tot = C.L.length, hechas = C.fin ? tot : V.rel.i, pct = Math.round(hechas / tot * 100);
  if (C.fin) { const sig = c.items.filter(esPP).find(o => o.iid !== C.pp.iid && relPs(o).some(q => !lk(c, o.iid, q.id)));
    return `<div class="red-relb fin" role="region" aria-label="Relevar conexiones"><div class="red-relt"><b>${esc(nomIt(C.pp))} lista</b><small>${V.rel.n || 0} patch cords anotados en esta pasada</small></div><div class="red-relp"><i style="width:100%"></i></div>
      <div class="red-rela">${sig ? `<button class="red-b pri" data-r="relsig" data-v="${esc(sig.iid)}">Seguir con ${esc(corto(nomIt(sig), 22))}</button>` : ''}<button class="red-b" data-r="relatr"${V.rel.hist.length ? '' : ' disabled'}>Atrás</button><button class="red-b${sig ? '' : ' pri'}" data-r="relfin">Terminar</button></div></div>`; }
  const ya = C.o && itemDe(c, C.o[0]), sg = C.sug && itemDe(c, C.sug[0]), dst = pd(c, C.pp.iid, C.q.id), dtx = dst.dev || dst.txt || '';
  return `<div class="red-relb" role="region" aria-label="Relevar conexiones"><div class="red-relt"><b>${esc(may(nomP(C.pp, C.q.id)))} <span>de ${esc(corto(nomIt(C.pp), 26))}</span></b><small>${hechas} de ${tot}${ya ? ' · ahora va a ' + esc(relNom(ya, C.o[1])) : ''}</small></div><div class="red-relp"><i style="width:${pct}%"></i></div>
    <p class="red-relh">${ya ? 'Si sigue igual, dejala así. Si no, tocá en el dibujo el puerto donde está enchufada.' : 'Seguí el patch cord y tocá en el dibujo el puerto donde está enchufada.'}</p>
    <label class="red-reld"><span>Del otro lado <small>(opcional)</small></span><input id="red-rdst" list="red-rdl" maxlength="80" value="${esc(dtx)}" placeholder="Ej.: CAM-03 o Oficina 2" autocomplete="off"><datalist id="red-rdl">${todosDevs(H).slice(0, 400).map(d => `<option value="${esc(d.id)}">${esc(d.nombre || '')}</option>`).join('')}</datalist></label>
    <div class="red-rela">${ya ? `<button class="red-b pri" data-r="relok">Dejarla así</button>` : sg ? `<button class="red-b pri" data-r="relsug" title="Enter">${esc(corto(relNom(sg, C.sug[1]), 34))}</button>` : ''}
      <button class="red-b" data-r="relno" title="N">Sin patch cord</button><button class="red-b" data-r="relatr" title="Retroceso"${V.rel.hist.length ? '' : ' disabled'}>Atrás</button><button class="red-b" data-r="relfin" title="Esc">Terminar</button></div></div>`; }
// pegar las conexiones desde una planilla: boca de la patchera y puerto del switch
function relPegar(c, ppiid, swiid, txt) { const pp = itemDe(c, ppiid), sw = itemDe(c, swiid); if (!pp || !sw) return { n: 0, mal: ['Elegí la patchera y el switch'] }; const PL = relPs(pp), mal = []; let n = 0;
  for (const fila of String(txt || '').split(/\r?\n/)) { const col = fila.split(/\t|;|,/).map(x => x.trim()); if (!col[0]) continue; const b = parseInt(col[0], 10), pt = String(col[1] || ''); if (!(b > 0)) continue;
    const q = PL[b - 1]; if (!q) { mal.push('boca ' + b + ': la patchera no la tiene'); continue; } if (!pt || /^(-|—|no|libre|vac[ií]a|x)$/i.test(pt)) continue;
    const sfp = /^s(fp)?\s*\d+/i.test(pt), num = parseInt(pt.replace(/^\D+/, ''), 10), pid = (sfp ? 's' : 'p') + num, ok = puertos(sw.type, sw).some(x => x.id === pid); if (!ok) { mal.push('boca ' + b + ': el switch no tiene el ' + (sfp ? 'SFP ' : 'puerto ') + num); continue; }
    const no = noEntra(c, [pp.iid, q.id], [sw.iid, pid]); if (no) { mal.push('boca ' + b + ': ' + no.toLowerCase()); continue; }
    c.links = c.links.filter(l => l !== lk(c, pp.iid, q.id) && l !== lk(c, sw.iid, pid)); c.links.push([[pp.iid, q.id], [sw.iid, pid]]); n++; }
  return { n, mal }; }
// que se vean la boca que toca y el puerto propuesto, arriba de la barra (en el celular el que corre para abajo es el panel entero)
function relMostrar(el) { const g = el.querySelector('.r-rel, .r-releq'), fr = el.querySelector('.red-fr'), bar = el.querySelector('.red-relb'); if (!g || !fr) return; const sg = el.querySelector('.r-sug'), A = g.getBoundingClientRect(), S = sg ? sg.getBoundingClientRect() : A;
  const top = Math.min(A.top, S.top), bot = Math.max(A.bottom, S.bottom), left = Math.min(A.left, S.left), right = Math.max(A.right, S.right);
  let sv = fr; while (sv && sv !== document.body && !(sv.scrollHeight > sv.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(sv).overflowY))) sv = sv.parentElement; if (!sv || sv === document.body) sv = document.scrollingElement;
  const doc = sv === document.scrollingElement, tapa = doc && document.elementsFromPoint(innerWidth / 2, 40).map(x => x.closest('header') || x).find(x => /sticky|fixed/.test(getComputedStyle(x).position));   // la cabecera de la app queda fija arriba y tapaba la boca
  const V0 = doc ? { top: tapa ? tapa.getBoundingClientRect().bottom - 30 : 0, bottom: innerHeight } : sv.getBoundingClientRect(), vTop = Math.max(V0.top, fr.getBoundingClientRect().top) + 56, vBot = (bar ? Math.min(bar.getBoundingClientRect().top, V0.bottom) : V0.bottom) - 10;
  if (top < vTop || bot > vBot) sv.scrollTop += bot - top <= vBot - vTop ? top - vTop - Math.max(0, (vBot - vTop - (bot - top)) * 0.25) : top - vTop;
  const F = fr.getBoundingClientRect(); if (left < F.left + 10 || right > F.right - 10) fr.scrollLeft += right - left <= F.width - 20 ? left - F.left - (F.width - (right - left)) / 2 : A.left - F.left - 20; }
// ---------- relevar la energía: equipo por equipo, en qué toma de qué regleta está enchufado (mismo modo de trabajo que las conexiones) ----------
const nTom = it => tb(it) === 'pdu' ? (+it.tom || (CAT[it.type] || {}).tom || 8) : 0;
const regletas = c => [...c.items.filter(it => tb(it) === 'pdu'), ...Z0(c)];
const tomasDe = (c, eq) => { const out = []; for (const z of regletas(c)) for (let k = 1; k <= nTom(z); k++) if (pd(c, z.iid, 't' + k).pw === eq) out.push([z, 't' + k]); return out; };
function relECur(c, V) { const R = V.relE; if (!R) return null; const L = R.L.map(i => itemDe(c, i)).filter(Boolean); if (R.i >= L.length) return { L, fin: true }; const eq = L[R.i], ya = tomasDe(c, eq.iid);
  let sug = null; const Z = regletas(c), orden = R.pdu ? [itemDe(c, R.pdu), ...Z.filter(z => z.iid !== R.pdu)].filter(Boolean) : Z;
  for (const z of orden) { let k = z.iid === R.pdu ? R.j : 1; while (k <= nTom(z) && pd(c, z.iid, 't' + k).pw) k++; if (k <= nTom(z)) { sug = [z.iid, 't' + k]; break; } }
  return { L, eq, ya, sug }; }
function relEEnchufar(c, V, z, pid) { const C = relECur(c, V); if (!C || C.fin) return 'Ya no quedan equipos'; const it = itemDe(c, z); if (!it || tb(it) !== 'pdu' || pid[0] !== 't') return 'Tocá una toma de una regleta';
  V.relE.hist.push({ i: V.relE.i, ports: JSON.stringify(c.ports), pdu: V.relE.pdu, j: V.relE.j }); const q = pd(c, z, pid, true), antes = q.pw && q.pw !== C.eq.iid ? itemDe(c, q.pw) : null; q.pw = C.eq.iid; if (V.relE.dos) q.fu = tomasDe(c, C.eq.iid).length > 1 ? 'Fuente 2' : 'Fuente 1';
  V.relE.pdu = z; V.relE.j = +pid.slice(1) + 1; if (!V.relE.dos) V.relE.i++; V.relE.n = (V.relE.n || 0) + 1; return antes ? 'Ojo: en esa toma estaba ' + nomIt(antes) + '; quedó ' + nomIt(C.eq) : ''; }
function relEEmpezar(c, V) { const L = c.items.filter(ACT).sort((a, b) => a.u - b.u).map(it => it.iid); if (!regletas(c).length) return 'Primero poné una regleta (adelante o vertical atrás)'; if (!L.length) return 'No hay equipos para enchufar';
  const i = Math.max(0, L.findIndex(iid => !tomasDe(c, iid).length)); V.relE = { L, i, pdu: '', j: 1, hist: [], n: 0 }; V.rel = null; V.sel = null; V.linking = false; V.fit = false; if (Z0(c).length && !c.items.some(it => tb(it) === 'pdu')) V.cara = 't'; V._relVer = true; return ''; }
function relEBarra(H, V) { const c = H.cabs[V.cid]; if (!V.relE || !H.editar() || !c) return ''; const C = relECur(c, V); if (!C) { V.relE = null; return ''; } const tot = C.L.length, hechos = C.fin ? tot : V.relE.i;
  const bar = `<div class="red-relp"><i style="width:${Math.round(hechos / tot * 100)}%"></i></div>`;
  if (C.fin) return `<div class="red-relb fin" role="region" aria-label="Relevar la energía"><div class="red-relt"><b>Energía relevada</b><small>${V.relE.n || 0} equipos anotados en esta pasada</small></div>${bar}<div class="red-rela"><button class="red-b" data-r="releatr"${V.relE.hist.length ? '' : ' disabled'}>Atrás</button><button class="red-b pri" data-r="relefin">Terminar</button></div></div>`;
  const sg = C.sug && itemDe(c, C.sug[0]), ya = C.ya.map(([z, t]) => nomIt(z) + ' · toma ' + t.slice(1)).join(' y ');
  return `<div class="red-relb" role="region" aria-label="Relevar la energía"><div class="red-relt"><b>${esc(corto(nomIt(C.eq), 30))} <span>${uTx(c, C.eq.u, (CAT[C.eq.type] || {}).U || 1)}</span></b><small>${hechos} de ${tot}${ya ? ' · ahora en ' + esc(ya) : ''}</small></div>${bar}
    <p class="red-relh">Seguí el cable de poder y tocá la toma de la regleta donde está enchufado${Z0(c).length ? ' (las verticales se ven en «Atrás»)' : ''}. ${V.relE.dos ? ' Con dos fuentes: tocá las dos tomas y después «Listo, siguiente».' : ''}</p>
    <div class="red-rela">${ya && !(V.relE.dos && C.ya.length < 2) ? `<button class="red-b pri" data-r="releok">${V.relE.dos ? 'Listo, siguiente' : 'Dejarlo así'}</button>` : ''}${sg && !(ya && !V.relE.dos) ? `<button class="red-b${ya ? '' : ' pri'}" data-r="relesug" title="Enter">${esc(corto(nomIt(sg), 22))} · toma ${C.sug[1].slice(1)}</button>` : ''}<button class="red-b" data-r="reledos" aria-pressed="${!!V.relE.dos}">${V.relE.dos ? 'Una fuente' : 'Tiene dos fuentes'}</button>
      <button class="red-b" data-r="releno" title="N">No va a una regleta</button><button class="red-b" data-r="releatr"${V.relE.hist.length ? '' : ' disabled'}>Atrás</button><button class="red-b" data-r="relefin" title="Esc">Terminar</button></div></div>`; }
// ---------- planilla de conexiones: se baja con lo que hay, se completa en Excel y se sube (Christian, 9/12: «cómo subo una planilla y hace las conexiones») ----------
// Columnas: Patchera · Boca · Switch · Puerto · Del otro lado. Los nombres son los del rack (no importan mayúsculas ni tildes). Puerto vacío: no se toca; «—»: sin patch cord.
// Sirve también con dos columnas (boca y puerto) usando la patchera y el switch elegidos arriba. Lee .xlsx (sin librerías, como Olumi) y .csv.
const qnr = x => String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const nomPuerto = pid => /^s\d/.test(pid) ? 'SFP ' + pid.slice(1) : /^f\d/.test(pid) ? pid.slice(1) : pid.replace(/^\D+/, '');
function relPlanillaBajar(c, cid) { const L = [['Patchera', 'Boca', 'Switch', 'Puerto', 'Del otro lado']];
  for (const pp of c.items.filter(esPP)) for (const q of relPs(pp)) { const l = lk(c, pp.iid, q.id), o = l ? otro(l, pp.iid, q.id) : null, it = o && itemDe(c, o[0]), d = pd(c, pp.iid, q.id);
    L.push([nomIt(pp), q.id.replace(/^\D+/, ''), it ? nomIt(it) : '', it ? nomPuerto(o[1]) : '', d.txt || d.dev || '']); }
  csv('planilla-conexiones-' + cid + '.csv', L); }
const relColIdx = s => { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
// el libro entero: cada hoja con su nombre, sus filas en su lugar (las vacías también) y las celdas unidas [fila0, col0, fila1, col1]
async function relLibro(buf) { const u8 = new Uint8Array(buf), dv = new DataView(buf), td = new TextDecoder(); let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
  for (let i = 0; i < n; i++) { const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true); files[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { m: dv.getUint16(p + 10, true), cs: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) }; p += 46 + nl + el + cl; }
  const get = async name => { const f = files[name]; if (!f) return null; const s0 = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.slice(s0, s0 + f.cs); if (f.m === 0) return td.decode(data); return td.decode(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); };
  const xml = t => new DOMParser().parseFromString(t, 'application/xml'), ss = [], sx = await get('xl/sharedStrings.xml'); if (sx) xml(sx).querySelectorAll('si').forEach(si => ss.push([...si.querySelectorAll('t')].map(t => t.textContent).join('')));
  const ref = a => { const m = /^([A-Z]+)(\d+)$/.exec(a || ''); return m ? [+m[2] - 1, relColIdx(m[1])] : [0, 0]; };
  let orden = Object.keys(files).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/))).map(f => ({ f, n: f.match(/sheet(\d+)/)[1] }));
  try { const wb = xml(await get('xl/workbook.xml')), rl = xml(await get('xl/_rels/workbook.xml.rels')), T = {}; rl.querySelectorAll('Relationship').forEach(r => { T[r.getAttribute('Id')] = 'xl/' + r.getAttribute('Target').replace(/^\/?xl\//, ''); });
    const L = [...wb.getElementsByTagName('sheet')].map(x => ({ f: T[x.getAttribute('r:id') || x.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')], n: x.getAttribute('name') })).filter(x => x.f && files[x.f]); if (L.length) orden = L; } catch (er) {}
  const hojas = []; for (const o of orden) { const d = xml(await get(o.f)), rows = [];
    d.querySelectorAll('sheetData row').forEach(r => { const ri = +r.getAttribute('r') - 1, row = []; r.querySelectorAll('c').forEach(c => { const ci = relColIdx((c.getAttribute('r') || 'A').replace(/\d+/g, '')), t = c.getAttribute('t'), v = c.querySelector('v');
      row[ci] = t === 's' ? (ss[+(v ? v.textContent : 0)] || '') : t === 'inlineStr' ? [...c.querySelectorAll('is t')].map(x => x.textContent).join('') : (v ? v.textContent.replace(/^(-?\d+)\.0+$/, '$1') : ''); }); rows[ri >= 0 ? ri : rows.length] = Array.from(row, x => x == null ? '' : x); });
    hojas.push({ n: o.n, rows: Array.from(rows, x => x || []), m: [...d.querySelectorAll('mergeCells mergeCell')].map(x => { const [a, b] = (x.getAttribute('ref') || '').split(':'); return [...ref(a), ...ref(b || a)]; }) }); }
  if (!hojas.length) throw new Error('hoja'); return hojas; }
async function relXlsx(buf) { return (await relLibro(buf))[0].rows.filter(r => r.some(x => String(x).trim())); }
function relCsv(t) { t = t.replace(/^﻿/, ''); const f0 = t.split(/\r?\n/)[0] || '', sep = [';', ',', '\t'].map(x => [x, f0.split(x).length]).sort((a, b) => b[1] - a[1])[0][0]; const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; } else if (ch === '"') q = true; else if (ch === sep) { row.push(f); f = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += ch; }
  if (f || row.length) { row.push(f); rows.push(row); } return rows.filter(r => r.some(x => String(x).trim())); }
// aplica las filas: con 4 o más columnas cada fila dice su patchera y su switch; con 2, usa los elegidos
function relFilas(H, c, rows, ppSel, swSel) { const mal = []; let n = 0, s0 = 0; const busca = (nom, f) => { const k = qnr(nom); if (!k) return null; const L = c.items.filter(f); return L.find(o => qnr(nomIt(o)) === k) || L.find(o => qnr(nomIt(o)).startsWith(k)) || L.find(o => qnr(nomIt(o)).includes(k)) || null; };
  if (rows.length && !/\d/.test(String(rows[0][1] || ''))) rows = rows.slice(1);   // títulos
  const largo = rows.some(r => r.length >= 4 && String(r[0]).trim() && !/^\d+$/.test(String(r[0]).trim()));
  for (const r of rows) { const pp = largo ? busca(r[0], esPP) : itemDe(c, ppSel), b = parseInt(largo ? r[1] : r[0], 10), swN = largo ? r[2] : null, pt = String((largo ? r[3] : r[1]) || '').trim(), dst = largo ? r[4] : r[2];
    if (!pp) { mal.push('no encuentro la patchera «' + (largo ? r[0] : '') + '»'); continue; } if (!(b > 0)) continue; const q = relPs(pp)[b - 1]; if (!q) { mal.push(nomIt(pp) + ' boca ' + b + ': no existe'); continue; }
    if (dst != null && String(dst).trim()) relDest(H, c, [pp.iid, q.id], dst);
    if (!pt) { s0++; continue; } if (/^(-|—|no|libre|vac[ií]a|x|sin)$/i.test(pt)) { c.links = c.links.filter(l => l !== lk(c, pp.iid, q.id)); n++; continue; }
    const sw = largo ? busca(swN, relDestino) : itemDe(c, swSel); if (!sw) { mal.push(nomIt(pp) + ' boca ' + b + ': no encuentro el equipo «' + (swN || '') + '»'); continue; }
    const sfp = /^s(fp)?\s*\d+/i.test(pt), num = parseInt(pt.replace(/^\D+/, ''), 10), cand = puertos(sw.type, sw), x = cand.find(z => z.id === (sfp ? 's' : 'p') + num) || (!sfp && cand.find(z => z.id === 'f' + num));
    if (!x) { mal.push(nomIt(pp) + ' boca ' + b + ': ' + nomIt(sw) + ' no tiene el ' + (sfp ? 'SFP ' : 'puerto ') + num); continue; }
    const no = noEntra(c, [pp.iid, q.id], [sw.iid, x.id]); if (no) { mal.push(nomIt(pp) + ' boca ' + b + ': ' + no.toLowerCase()); continue; }
    c.links = c.links.filter(l => l !== lk(c, pp.iid, q.id) && l !== lk(c, sw.iid, x.id)); c.links.push([[pp.iid, q.id], [sw.iid, x.id]]); n++; }
  return { n, mal }; }
// ---------- importar el mapeo de un rack hecho en Excel o Google Sheets (10/12) ----------
// El molde que usan los técnicos: un bloque por patchera con Boca, Equipo, Conectado (puerto o «Libre»), Descripción, Confirmado y Patchcord (largo y color),
// y, si está, el frente del rack U por U («Frente - FRAME 01», «Posterior - FRAME 01»; lo de 2U con las celdas unidas). En la planilla la U 1 es la de arriba.
const mTxt = v => String(v == null ? '' : v).trim(), mVacio = s => /^[-—–_.\s]*$/.test(s) ? '' : s, MPP = /\bpa?t?ch?era\b|patch ?panel/i;
const mNomPP = s => mTxt(s).replace(/^pa?t?ch?era\b/i, 'Patchera').replace(/\s*[-–]\s*/, ' ').replace(/\s+/g, ' ') || 'Patchera';
function mCord(s) { s = mTxt(s); if (!s) return null; const m = /(\d+(?:[.,]\d+)?)\s*m\b/i.exec(s), w = qnr(s).replace(/[^a-z ]/g, ' ').split(/\s+/), col = Object.keys(COL).find(k => w.includes(k) || w.includes(qnr(COL[k][0])));
  const o = {}; if (m) o.m = +m[1].replace(',', '.'); if (col) o.col = col; return Object.keys(o).length ? o : null; }
// qué equipo es, por el nombre que le puso el técnico
function mTipo(nom) { const s = qnr(nom);
  if (MPP.test(s)) return /\bf\.? ?o\b|fibra|optica|odf/.test(s) ? 'pp24' : /\b48\b/.test(s) ? 'pc48' : 'pc24';
  if (/organizador|ordenador|pasacable|peine/.test(s)) return 'org'; if (/bandeja/.test(s)) return 'shelf'; if (/tapa|ciega|blank/.test(s)) return 'blank';
  if (/\bups\b|bateria/.test(s)) return 'ups'; if (/regleta|pdu|zapatilla|transfer|\bats\b/.test(s)) return 'pdu'; if (/firewall|forti|sophos|palo alto/.test(s)) return 'fw';
  if (/router|gateway|mikrotik|\budm\b|\bucg\b/.test(s)) return 'gw'; if (/\bnvr\b|\bdvr\b|grabador/.test(s)) return 'nvr'; if (/servidor|server|\bnas\b|storage/.test(s)) return 'srv';
  if (/\bsw\d*\b|switch|catalyst|meraki|merki|\bms\d{3}|\busw|\b9[23]00\b|\b2960|\bsg\d{3}|\bcbs/.test(s)) return /\b48\b/.test(s) ? 'sw48' : /\b24\b/.test(s) ? 'sw24' : /\b16\b/.test(s) ? 'sw16' : /\b8\b/.test(s) ? 'sw8' : 'sw48';
  return null; }
// lee una hoja: los frentes (racks) y los bloques de patcheras que trae
function mapaHoja(h) { const R = h.rows, cel = (r, c) => c < 0 ? '' : mTxt((R[r] || [])[c]), M = h.m || [], out = { n: h.n, racks: [], pps: [], dup: [] };
  const unida = (r, c) => M.find(m => r >= m[0] && r <= m[2] && c >= m[1] && c <= m[3]), num = (r, c) => /^\d{1,3}$/.test(cel(r, c));
  for (let r = 0; r < R.length; r++) for (let c = 0; c < (R[r] || []).length; c++) { const v = cel(r, c); if (!v) continue;
    const fe = /^(frente|frontal|posterior|atr[aá]s|trasera|trasero)\b\s*[-–:]?\s*(.*)$/i.exec(v);
    if (fe) { let r1 = -1, uc = -1; for (let rr = r + 1; rr < Math.min(R.length, r + 4) && uc < 0; rr++) for (const cc of [c, c + 1, c - 1]) if (num(rr, cc)) { uc = cc; r1 = rr; break; }
      if (uc < 0) continue; const L = []; let prev = null;
      for (; r1 < R.length && num(r1, uc); r1++) { const u = +cel(r1, uc), nom = cel(r1, uc + 1), mg = unida(r1, uc + 1);
        if (mg && mg[0] < r1) { if (prev) prev.U = u - prev.u + 1; continue; }
        L.alto = u; if (!mVacio(nom) || /^(libre|vac[ií][oa])$/i.test(nom)) { prev = null; continue; } prev = { u, U: 1, nom }; L.push(prev); }
      const lado = /^(posterior|atr|tras)/i.test(fe[1]) ? 'atras' : 'frente', rn = mTxt(fe[2]) || h.n; let rk = out.racks.find(x => qnr(x.n) === qnr(rn)); if (!rk) out.racks.push(rk = { n: rn, frente: [], atras: [], alto: 0 }); if (!rk[lado].length) rk[lado] = L; rk.alto = Math.max(rk.alto, L.alto || 0); continue; }
    if (/^equipo$/i.test(v) && /^(conectado|puerto|port)/i.test(cel(r, c + 1)) && c > 0) { const bc = c - 1; let nom = cel(r, bc);
      if (!MPP.test(nom)) for (let k = c - 1; k <= c + 4 && r > 0; k++) { const t = cel(r - 1, k); if (MPP.test(t)) { nom = t; break; } }
      nom = mNomPP(nom); const col = { d: c + 2 }; for (let k = c + 2; k < c + 9; k++) { const t = cel(r, k); if (/^(descrip|destino|del otro)/i.test(t)) col.d = k; else if (/^confirm/i.test(t)) col.ok = k; else if (/patch ?cord|cord[oó]n/i.test(t)) col.pc = k; }
      const B = []; for (let r1 = r + 1; r1 < R.length && num(r1, bc); r1++) B.push({ b: +cel(r1, bc), eq: mVacio(cel(r1, c)), pto: mVacio(cel(r1, c + 1)), d: mVacio(cel(r1, col.d)), ok: col.ok != null && /^(ok|si|sí|x|✓)$/i.test(cel(r1, col.ok)), pc: col.pc != null ? mCord(cel(r1, col.pc)) : null });
      if (!B.length) continue; const pts = L => L.filter(z => z.ok || z.pc).length, ya = out.pps.find(x => qnr(x.n) === qnr(nom));
      if (ya) { if (!out.dup.includes(nom)) out.dup.push(nom); if (pts(B) > pts(ya.b)) ya.b = B; continue; } out.pps.push({ n: nom, b: B }); } }
  return out; }
const mapaLeer = hojas => hojas.map(mapaHoja).filter(x => x.racks.length || x.pps.length);
// el mismo nombre con la cantidad de puertos mal escrita («…-49» por «…-48»): cambia un solo número, el del rack es una cantidad de puertos y el de la planilla no
const MPC = ['8', '16', '24', '48'];
function mCasi(a, b) { const ta = qnr(a).split(/(\d+)/), tb = qnr(b).split(/(\d+)/); if (ta.length !== tb.length) return false; let d = 0, ok = true;
  for (let i = 0; i < ta.length; i++) if (ta[i] !== tb[i]) { d++; ok = ok && i % 2 === 1 && MPC.includes(tb[i]) && !MPC.includes(ta[i]) && Math.abs(+ta[i] - +tb[i]) <= 2; } return d === 1 && ok; }
function mBusca(c, nom, f) { const k = qnr(nom); if (!k) return null; const L = c.items.filter(f); return L.find(o => qnr(nomIt(o)) === k) || null; }
// pone lo de la hoja en el rack: el frente (si hay) y los patch cords; lo que falta lo crea en la primera U libre y avisa
function mapaAplicar(H, c, X) { const r = { eq: 0, n: 0, d: 0, mal: [], nuevos: [], parecidos: [], cap: 0 };
  const alto = Math.max(0, ...X.racks.map(rk => rk.alto || 0)); if (alto > c.cap && alto <= 48 && !c.items.length && !c.modelo) { c.cap = alto; r.cap = alto; }
  const nuevo = (tp, nombre, u, extra) => { const K = CAT[tp], it = Object.assign({ type: tp }, extra || {}); if (u == null) { u = 1; while (u <= c.cap && !entra(c, it, u)) u++; } if (u > c.cap || !entra(c, it, u)) return null;
    let n = 1; while (c.items.some(x => x.iid === tp + n)) n++; const o = Object.assign({ iid: tp + n, type: tp, u }, extra || {}); if (nombre && qnr(nombre) !== qnr(K.n)) o.name = nombre; c.items.push(o); r.eq++; return o; };
  for (const rk of X.racks) for (const [lado, L] of [['frente', rk.frente], ['atras', rk.atras]]) for (const x of L) { const tp = mTipo(x.nom);
    if (!tp) { r.mal.push(`U${x.u} «${x.nom}»: no sé qué equipo es`); continue; } const gen = ['org', 'blank', 'shelf'].includes(tp);   // de estos hay varios iguales: valen por su lugar, no por su nombre
    if (!gen && c.items.some(o => qnr(nomIt(o)) === qnr(x.nom))) continue;
    const U = CAT[tp].U || 1, veces = U < x.U && ['org', 'blank'].includes(tp) ? Math.floor(x.U / U) : 1;
    if (x.u + Math.max(x.U, U) - 1 > c.cap) { r.mal.push(`«${x.nom}» va en la U${x.u} y el rack tiene ${c.cap}`); continue; }
    for (let i = 0; i < veces; i++) { const u = x.u + i * U; if (gen && c.items.some(o => o.type === tp && o.u === u)) continue; if (!nuevo(tp, x.nom, u, lado === 'atras' ? { lado: 't' } : null)) r.mal.push(`U${u} «${x.nom}»: ese lugar ya está ocupado`); } }
  const swDe = nom => { let sw = mBusca(c, nom, relDestino); if (sw) return sw; const cerca = c.items.filter(relDestino).find(o => mCasi(nom, nomIt(o)));
    if (cerca) { const t = `«${nom}» lo tomé como «${nomIt(cerca)}»`; if (!r.parecidos.includes(t)) r.parecidos.push(t); return cerca; }
    sw = nuevo(mTipo(nom) || 'sw48', nom); if (sw) r.nuevos.push(nom); else r.mal.push(`«${nom}» no entra en el rack`); return sw; };
  for (const P of X.pps) { let pp = mBusca(c, P.n, esPP);
    if (!pp) { const mx = Math.max(...P.b.map(B => B.b)); pp = nuevo(mx > 24 ? 'pc48' : mTipo(P.n) || 'pc24', P.n); if (!pp) { r.mal.push(`«${P.n}» no entra en el rack`); continue; } r.nuevos.push(P.n); }
    const PS = relPs(pp); for (const B of P.b) { const q = PS[B.b - 1]; if (!q) { r.mal.push(`${nomIt(pp)} boca ${B.b}: no existe`); continue; }
      const otraPP = B.eq && MPP.test(B.eq); if (B.d || otraPP) { relDest(H, c, [pp.iid, q.id], otraPP ? B.eq + (B.pto ? ' · ' + B.pto : '') + (B.d ? ' · ' + B.d : '') : B.d); r.d++; }
      if (!B.eq || otraPP || !B.pto || /^libre$/i.test(B.pto)) continue; const sw = swDe(B.eq); if (!sw) continue;
      const sfp = /^s(fp)?\s*\d+/i.test(B.pto), nn = parseInt(B.pto.replace(/^\D+/, ''), 10), cand = puertos(sw.type, sw), x = cand.find(z => z.id === (sfp ? 's' : 'p') + nn);
      if (!x) { r.mal.push(`${nomIt(pp)} boca ${B.b}: ${nomIt(sw)} no tiene el ${sfp ? 'SFP ' : 'puerto '}${B.pto}`); continue; }
      const ya = c.links.find(l => l === lk(c, sw.iid, x.id)); if (ya && ya !== lk(c, pp.iid, q.id)) { r.mal.push(`${nomIt(pp)} boca ${B.b}: el puerto ${nn} de ${nomIt(sw)} ya tiene cable (${nomIt(itemDe(c, otro(ya, sw.iid, x.id)[0]))})`); continue; }
      c.links = c.links.filter(l => l !== lk(c, pp.iid, q.id)); const l = [[pp.iid, q.id], [sw.iid, x.id]]; if (B.pc) l.push(B.pc); c.links.push(l); r.n++; } }
  return r; }
function mapaSec(V) { const M = V.mapa, Rr = V.mapaR;
  if (!M && Rr) { const L = [...Rr.parecidos, ...(Rr.nuevos.length ? ['Agregué en la primera U libre (no estaban en el frente): ' + Rr.nuevos.join(', ')] : []), ...Rr.mal];
    return `<div class="red-sec">Importar el mapeo de un rack</div><div class="red-mapa"><b>Cargado${Rr.cap ? ` · el rack quedó de ${Rr.cap} U` : ''}</b><ul><li>${Rr.eq} equipos puestos</li><li>${Rr.n} patch cords</li>${Rr.d ? `<li>${Rr.d} bocas con su destino</li>` : ''}</ul>${L.length ? `<p class="red-ayuda">Para revisar:</p><ul class="red-mal">${L.slice(0, 40).map(x => `<li>${esc(x)}</li>`).join('')}${L.length > 40 ? `<li>y ${L.length - 40} más</li>` : ''}</ul>` : ''}<div class="red-g"><button class="red-b" data-r="mapano">Listo</button></div></div>`; }
  if (!M) return `<div class="red-sec">Importar el mapeo de un rack</div><p class="red-ayuda">Si ya tenés el rack mapeado en Excel o Google Sheets (un bloque por patchera con Equipo, Conectado y Descripción, y el frente U por U), subilo: Ondi pone los equipos y hace los patch cords. En Google Sheets: Archivo → Descargar → Excel.</p><div class="red-g"><label class="red-b">Subir el mapeo (.xlsx)<input type="file" data-r="mapasub" accept=".xlsx,.csv,text/csv" hidden></label></div>`;
  const X = M.hojas[M.i] || M.hojas[0], eqs = X.racks.reduce((s2, rk) => s2 + rk.frente.length + rk.atras.length, 0), bocas = X.pps.reduce((s2, P) => s2 + P.b.filter(B => B.eq && B.pto && !/^libre$/i.test(B.pto)).length, 0);
  return `<div class="red-sec">Importar el mapeo de un rack</div><div class="red-mapa"><b>${esc(M.f)}</b>${M.hojas.length > 1 ? `<label class="red-c"><span>Hoja</span><select data-r="mapahoja">${M.hojas.map((h, i) => `<option value="${i}"${i === M.i ? ' selected' : ''}>${esc(h.n)}</option>`).join('')}</select></label>` : ''}
    <ul>${X.racks.map(rk => `<li>Frente de <b>${esc(rk.n)}</b>: ${rk.frente.length} equipos${rk.atras.length ? ` y ${rk.atras.length} atrás` : ''}</li>`).join('')}<li>${X.pps.length} patcheras: ${esc(X.pps.map(P => P.n).join(', '))}</li><li>${bocas} bocas con patch cord</li>${X.dup.length ? `<li>Están dos veces en la hoja (uso la que tiene más bocas confirmadas): ${esc(X.dup.join(', '))}</li>` : ''}</ul>
    <p class="red-ayuda">Lo que ya está en el rack con el mismo nombre se usa; lo que falta se agrega en la primera U libre. En la planilla la U 1 es la de arriba.</p><div class="red-g"><button class="red-b pri" data-r="mapaok">Cargar al rack</button><button class="red-b" data-r="mapano">Cancelar</button></div></div>`; }
function relSeccion(c, RVH) { const pps = c.items.filter(esPP), sws = c.items.filter(relDestino); if (!pps.length) return regletas(c).length && c.items.some(ACT) ? `<div class="red-sec">Relevar la energía</div><div class="red-g"><button class="red-b" data-r="releini">Relevar la energía (equipo por equipo)</button></div>` : '';
  const so = l => l.map(o => opt(o.iid, nomIt(o) + ' · ' + uTx(c, o.u, (CAT[o.type] || {}).U || 1), '')).join(''), libre = o => relPs(o).filter(q => !lk(c, o.iid, q.id)).length;
  const prim = pps.find(o => libre(o) && relPs(o)[0].k === 'rj') || pps.find(o => libre(o)) || pps[0];
  return `<div class="red-sec">Relevar las conexiones</div>${RVH ? '<p class="red-ayuda">Con una notebook conectada a la red va mucho más rápido: desenchufás una boca y Ondi ve qué puerto se apagó.</p><div class="red-g"><button class="red-b pri" data-r="relya">Relevar con la red</button></div>' : ''}<p class="red-ayuda">Para un rack que ya está armado: vas boca por boca y Ondi propone el puerto siguiente del switch. Si es ese, un toque; si no, tocás el puerto en el dibujo. Pasa sola a la boca que sigue.</p>
    ${sws.length ? `<div class="red-g2">${campo('Patchera', `<select id="red-rpp">${pps.map(o => opt(o.iid, nomIt(o) + ' · ' + libre(o) + ' sin patch cord', prim.iid)).join('')}</select>`)}${campo('Desde la boca', `<input id="red-rdes" inputmode="numeric" maxlength="3" value="1">`)}</div><div class="red-g"><button class="red-b${RVH ? '' : ' pri'}" data-r="relini">${RVH ? 'Empezar siguiendo el cable' : 'Empezar a relevar'}</button></div>
    <div class="red-g"><button class="red-b" data-r="relbaj">Bajar la planilla de conexiones</button><label class="red-b">Subir la planilla (.xlsx o .csv)<input type="file" data-r="relsub" accept=".xlsx,.csv,text/csv" hidden></label></div><p class="red-ayuda">La planilla trae una fila por boca de cada patchera: Patchera, Boca, Switch, Puerto y Del otro lado. Completala en Excel y subila: Ondi hace los patch cords y avisa lo que no entra.</p>
    <details class="red-mas"><summary>Pegar las conexiones desde Excel</summary><p class="red-ayuda">Una fila por boca: número de boca de la patchera y puerto del switch (para los SFP, «SFP 1»). Una fila con «—» o vacía queda sin patch cord.</p><div class="red-g2">${campo('Patchera', `<select id="red-rpp2">${so(pps)}</select>`)}${campo('Switch', `<select id="red-rsw2">${so(sws)}</select>`)}</div><div class="red-g"><textarea id="red-rpeg" rows="5" placeholder="1&#9;1&#10;2&#9;2&#10;3&#9;5"></textarea><button class="red-b" data-r="relpeg">Cargar las conexiones</button></div></details>`
    : '<p class="red-ayuda">Primero poné el switch en el rack.</p>'}${regletas(c).length && c.items.some(ACT) ? `<div class="red-g"><button class="red-b" data-r="releini">Relevar la energía (equipo por equipo)</button></div>` : ''}`; }
// «Si este equipo se cae»: cuántos y cuáles quedan sin red (de impacto), y en la demostración, el botón para simularlo en la maqueta
function siCae(H, V, it) { const I = impacto(H, V.cid, it.iid); if (!I.total) return '';
  const L = [...I.sw.map(x => ({ t: x.cid + ' · ' + nomIt(x.it), s: 'switch', v: x.k })), ...I.eq.map(d => ({ t: d.id + (d.nombre ? ' · ' + d.nombre : ''), s: (GRUPO_EQ.find(g => g[0] === d.g) || [, 'equipo'])[1] + ' · por ' + d.cid }))];
  return `<div class="red-sec">Si este equipo se cae</div><div class="red-cae"><p><b>Quedan sin red ${I.total} ${I.total === 1 ? 'equipo' : 'equipos'}:</b> ${esc(impTxt(I))}.</p>
    <p class="red-ayuda">Si ves todos esos caídos a la vez, la causa es este equipo: empezá por acá. Sale de los cables y enlaces anotados.</p>
    <details class="red-mas"><summary>Ver cuáles</summary><ul class="red-l">${L.slice(0, 60).map(x => `<li>${x.v ? `<a href="#" data-r="ver" data-v="${esc(x.v)}">${esc(x.t)}</a>` : esc(x.t)} <span class="red-mut">${esc(x.s)}</span></li>`).join('')}${L.length > 60 ? `<li class="red-mut">y ${L.length - 60} más</li>` : ''}</ul></details>
    ${H.simular ? `<div class="red-g"><button class="red-b pri" data-r="simcae">Simular la caída en la maqueta</button></div>` : ''}</div>`; }
function lado(H, V) { const c = H.cabs[V.cid], ed = H.editar(), devs = mapaDevs(H);
  if (V.sel && V.sel[1] && V.sel[1][0] === 't' && tb(itemDe(c, V.sel[0])) === 'pdu') { const [iid, pid] = V.sel, it = itemDe(c, iid), q = pd(c, iid, pid) || {}, eq = q.pw && itemDe(c, q.pw), act = c.items.filter(ACT);
    const usado = new Map(); for (const [t, x] of Object.entries(c.ports[iid] || {})) if (x.pw && t !== pid) usado.set(x.pw, (usado.get(x.pw) || 0) + 1);
    let h = `<div class="red-h"><small>${esc(nomIt(it))}</small><b>Toma ${pid.slice(1)}</b></div>`;
    if (!ed) return h + `<dl class="red-rows">${fila('Enchufado', eq ? esc(nomIt(eq)) + ' · U' + eq.u : 'libre')}${q.fu ? fila('Fuente', esc(q.fu)) : ''}${cableTxt(q) ? fila('Cable', esc(cableTxt(q))) : ''}${q.nota ? fila('Nota', esc(q.nota)) : ''}</dl>`;
    return h + `${campo('Equipo enchufado', sel('pw', 'pw', q.pw, act.map(x => [x.iid, nomIt(x) + ' · U' + x.u + (usado.get(x.iid) ? ' · ya tiene ' + usado.get(x.iid) + ' toma' + (usado.get(x.iid) > 1 ? 's' : '') : '')]), 'Libre'))}
      <div class="red-g2">${campo('Fuente del equipo', sel('pw', 'fu', q.fu, [['Fuente 1', 'Fuente 1'], ['Fuente 2', 'Fuente 2 (redundante)']], 'Única'))}${campo('Nota', inp('pw', 'nota', q.nota, 'maxlength="80"'))}</div>
      ${eq ? cableCampos('pw', q) : ''}<p class="red-ayuda">En «Atrás» el cable llega a la fuente del equipo (PSU 1 o 2) si es de rack completo; si no, baja por detrás hasta su costado. En la ficha de cada equipo se ve en qué toma está.</p>`; }
  if (V.sel && V.sel[1]) { const [iid, pid] = V.sel, it = itemDe(c, iid); if (!it) return ''; const p = pd(c, iid, pid), l = lk(c, iid, pid), ch = cadena(H, V.cid, iid, pid), fo = pid[0] === 'f';
    const cable = !fo && (esPP(it) || !l || !esPP(itemDe(c, otro(l, iid, pid)[0])));   // el cable hacia el equipo sale de esta boca
    let h = `<div class="red-h"><small>${esc(nomIt(it))}</small><b>${may(nomP(it, pid))}</b></div><div class="red-sec">Recorrido</div>${ch.length > 1 ? pasos(H, V, ch) : '<p class="red-nada">Libre: todavía no tiene nada conectado.</p>'}${vivoPuerto(H, V, c, it, pid)}`;
    const swn = ch.find(x => x.t === 'p' && esSW(itemDe(H.cabs[x.cid], x.iid))), dosSw = ch.filter(x => x.t === 'p' && esSW(itemDe(H.cabs[x.cid], x.iid))).length > 1, sube = swn && !dosSw ? alPrincipal(H, swn.cid, swn.iid) : [];
    if (sube.length) h += `<div class="red-sec">Sube al rack principal por</div>` + sube.map(s => pasos(H, V, s.ch) + (s.n > 1 ? `<p class="red-ayuda">Este switch tiene ${s.n} enlaces hacia arriba (redundancia).</p>` : '')).join('');
    if (!ed) { const d = []; if (p.desc) d.push(fila('Descripción', esc(p.desc))); if (p.vlan) d.push(fila('VLAN', esc(p.vlan))); if (p.poe) d.push(fila('PoE', POE[p.poe])); if (p.vel) d.push(fila('Velocidad', esc(p.vel))); if (p.nota) d.push(fila('Nota', esc(p.nota))); if (p.certf) d.push(fila('Medido el', esc(p.certf)));
      return h + (d.length ? `<dl class="red-rows">${d.join('')}</dl>` : ''); }
    const gab = !!c.dim, h0 = h; h = '';
    h += `<div class="red-sec">${gab ? 'Patch cord a otro puerto <small>(switch, conversor)</small>' : 'Patch cord'}</div><div class="red-g">${!l && p.enl && !V.linking ? '<p class="red-ayuda">Este enlace lo vio Ondi en la red. Si no es así, sacalo o conectá el patch cord y vale lo que anotes.</p><button class="red-b" data-r="enlx">Sacar el enlace</button>' : ''}${V.linking ? '<p class="red-ayuda on">Tocá el otro puerto en el dibujo para conectar el patch cord.</p><button class="red-b" data-r="nolink">Cancelar</button>' : `<p class="red-ayuda">También podés agarrar la punta del cable en el dibujo y soltarla en otro puerto.</p><button class="red-b" data-r="link">${l ? 'Cambiar de puerto' : 'Conectar con otro puerto'}</button>`}${l && !V.linking ? '<button class="red-b" data-r="unlink">Quitar</button>' : ''}${esPP(it) && !gab && !V.linking ? '<button class="red-b" data-r="relaqui">Relevar desde esta boca</button>' : ''}</div>`;
    if (l && l[2] && l[2].sc && !V.linking) h += `<div class="red-scf"><p>Lo propuso Ondi por el orden de las otras bocas. Todavía nadie lo comprobó.</p><button class="red-b pri" data-r="scok">Confirmarlo</button></div>`;
    if (l) h += `<div class="red-g2">${campo('Color', colSel('l', l[2] && l[2].col))}${campo('Largo (m)', inp('l', 'm', dec(l[2] && l[2].m), 'inputmode="decimal" maxlength="6" placeholder="Ej.: 0,5"'))}</div>`;
    if (fo) { const F = p.fib && fibDe(H, p.fib[0]);
      h += `<div class="red-sec">Fibra que llega a esta boca</div><div class="red-g2">${campo('Fibra', sel('fo', 'fib', p.fib && p.fib[0], H.fibs.map(f => [f.id, f.id + ' · ' + f.hilos + ' hilos' + (f.nombre ? ' · ' + f.nombre : '')]), 'Ninguna'))}
        ${p.fib ? campo('Hilo', sel('fo', 'hilo', p.fib[1], Array.from({ length: F ? F.hilos : 12 }, (_, i) => [i + 1, (i + 1) + ' · ' + hiloCol(i + 1)[0]]))) : ''}
        ${p.fib && F ? campo('Pérdida medida (dB)', inp('fo', 'db', dec(F.db && F.db[p.fib[1]]), 'inputmode="decimal" maxlength="6" placeholder="Ej.: 0,35"')) : ''}</div>`; }
    let hc = ''; { const hp = h; h = ''; if (cable) { const mq = mqDevs(H), dc = campoL(H), cq = p.dev && dc.find(x => x.id === p.dev);
      h += `<div class="red-sec">${gab && esSW(it) ? 'Cable que llega <small>(ficha RJ45 directo al puerto)</small>' : 'Cable hacia el equipo'}</div>${campo('Equipo conectado', `<select data-r="set" data-o="p" data-k="dev">${opt('', 'Ninguno', p.dev)}${(() => { const st = siteRack(H, V.cid), o = x => opt(x.id, x.id + ' · ' + (x.nombre || tcNom(x)) + (x.lugar ? ' · ' + x.lugar : ''), p.dev), mi = st ? dc.filter(x => siteEq(H, x) === st) : [], resto = dc.filter(x => !mi.includes(x));
        return (mi.length ? `<optgroup label="${esc('Del site ' + st)}">${mi.map(o).join('')}</optgroup>` : '') + (resto.length ? `<optgroup label="${st ? 'De otros sites' : 'Equipos de la documentación'}">${resto.map(x => opt(x.id, x.id + ' · ' + (x.nombre || tcNom(x)) + (siteEq(H, x) ? ' · ' + siteEq(H, x) : x.lugar ? ' · ' + x.lugar : ''), p.dev)).join('')}</optgroup>` : ''); })()}${mq.length ? `<optgroup label="De la maqueta">${mq.map(d => opt(d.id, (d.nombre ? d.nombre + ' · ' : '') + d.id + (d.lugar ? ' · ' + d.lugar : ''), p.dev)).join('')}</optgroup>` : ''}</select>`)}
      ${cq ? `<div class="red-cq"><div class="red-g2">${campo('Tipo', `<select data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="t">${tcOpts(cq.t)}</select>`)}${campo('Nombre', `<input data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="nombre" value="${esc(cq.nombre || '')}" maxlength="50" placeholder="${esc(tcNom(cq))}">`)}
        ${campo('Site', `<input data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="site" value="${esc(cq.site || '')}" maxlength="50" list="red-sites" placeholder="${esc(siteEq(H, cq) || 'Ej.: Balanza')}">` + sitesDL(H))}${campo('Lugar', `<input data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="lugar" value="${esc(cq.lugar || '')}" maxlength="60" placeholder="Ej.: Portón 3, exterior">`)}${campo('Marca', `<input data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="marca" value="${esc(cq.marca || '')}" maxlength="30" placeholder="Ej.: Hikvision">`)}${campo('Modelo', `<input data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="modelo" value="${esc(cq.modelo || '')}" maxlength="60" placeholder="Ej.: DS-2CD2043G2">`)}
        ${campo('IP', `<input data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="ip" value="${esc(cq.ip || '')}" maxlength="40" placeholder="Ej.: 10.0.20.15">`)}${campo('MAC', `<input data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="mac" value="${esc(cq.mac || '')}" maxlength="17" placeholder="aa:bb:cc:dd:ee:ff">`)}${campo('Garantía hasta', `<input type="date" data-r="set" data-o="cq" data-id="${esc(cq.id)}" data-k="gar" value="${esc(cq.gar || '')}">`)}</div></div>`
        : H.campo && !p.dev ? `<div class="red-g red-nq"><select id="red-nqt" aria-label="Tipo de equipo nuevo">${tcOpts(V.nqt || 'cam-bullet')}</select><button class="red-b pri" data-r="nq">Agregar y conectar</button></div>` : ''}
      ${campo('Otro destino <small>(si no está en la lista)</small>', inp('p', 'txt', p.txt, 'maxlength="80" placeholder="Ej.: impresora de recepción"'))}`;
      h += `
      <div class="red-g2">${campo('Etiqueta', inp('p', 'cab', p.cab, 'maxlength="30" placeholder="Ej.: C-045"'))}${campo('Metros', inp('p', 'm', p.m, 'type="number" min="0" step="1" inputmode="numeric"'))}
      ${campo('Categoría', sel('p', 'cat', p.cat, CATS.map(x => [x, x]), 'Sin anotar'))}${campo('Color', colSel('p', p.col))}
      ${campo('Certificación', sel('p', 'cert', p.cert, Object.entries(CERT), 'Sin medir'))}${campo('Fecha de la medición', inp('p', 'certf', p.certf, 'type="date"'))}</div>
      ${gab && esSW(it) && !p.ros && !p.pcm ? `<p class="red-ayuda">En el gabinete el cable de la cámara llega suelto con su ficha RJ45 y entra directo al switch: switch → cable UTP → equipo.</p>` : `<div class="red-sec">Roseta y patch cord del equipo</div><div class="red-g2">${campo('Roseta', inp('p', 'ros', p.ros, 'maxlength="20" placeholder="Ej.: R-12"'))}${campo('Dónde está', inp('p', 'rosl', p.rosl, 'maxlength="60" placeholder="Ej.: Oficina 3, escritorio 2"'))}
      ${campo('Patch cord: largo (m)', inp('p', 'pcm', dec(p.pcm), 'inputmode="decimal" maxlength="6" placeholder="Ej.: 2"'))}${campo('Patch cord: color', sel('p', 'pcc', p.pcc, Object.entries(COL).map(([k, v]) => [k, v[0]]), 'Sin anotar'))}</div>
      <p class="red-ayuda">El recorrido completo: switch → patch cord → boca de la patchera → cable UTP → roseta → patch cord → equipo. Si el equipo va directo al cable, dejá la roseta vacía.</p>`}
      ${campo('Nota', inp('p', 'nota', p.nota, 'maxlength="120"'))}`; }
      hc = h; h = hp; }
    h = gab ? h0 + hc + h : h0 + h + hc;
    if (esSW(it) && !fo) h += `<div class="red-sec">Puerto del switch</div>${campo('Descripción', inp('p', 'desc', p.desc, 'maxlength="60" placeholder="Ej.: Cámaras andén norte"'))}
      <div class="red-g2">${campo('VLAN', inp('p', 'vlan', p.vlan, 'maxlength="30" placeholder="Ej.: 20 · CCTV"'))}${pid[0] === 'p' ? campo('PoE', sel('p', 'poe', p.poe, Object.entries(POE), 'Sin PoE')) : ''}${campo('Velocidad', sel('p', 'vel', p.vel, VEL.map(x => [x, x]), 'Automática'))}</div>`;
    return h; }
  if (V.sel && Z0(c).some(z => z.iid === V.sel[0])) return panelZ0(H, V, c, itemDe(c, V.sel[0]), ed);
  if (V.sel) { const it = itemDe(c, V.sel[0]); if (!it) return ''; const K = CAT[it.type], PS = puertos(it.type, it), usados = PS.filter(p => cadena(H, V.cid, it.iid, p.id).length > 1).length, real = it.ext && H.reales ? H.reales().find(x => x.uid === it.ext) : null;
    let h = `<div class="red-h"><small>Equipo en ${esc(V.cid)}</small><b>${esc(nomIt(it))}</b></div><dl class="red-rows">${fila('Tipo', K.n)}${fila('Posición', c.dim ? (caraDe(it) !== 'placa' ? { izq: 'costado izquierdo', der: 'costado derecho', techo: 'techo', piso: 'piso' }[caraDe(it)] + ' · ' : '') + (it.x != null ? dec(it.x) + ' cm de la izquierda · ' + dec(it.y) + ' cm de arriba' : 'sin lugar en la placa') + (it.mont === 'mens' && mensOk(it) ? ' · en ménsulas' : it.rot ? ' · girado' : '') : uTx(c, it.u, K.U || 1) + ' · ' + (ladoDe(it) === 't' ? 'atrás' : 'frente') + ' · ' + (prof(it) === 'completa' ? 'rack completo' : 'medio rack'))}${PS.length ? fila('Puertos usados', usados + ' de ' + PS.length) : ''}${ACT(it) ? fila('Energía', (() => { const L = []; for (const x of c.items) if (tb(x) === 'pdu') for (const [t, q] of Object.entries(c.ports[x.iid] || {})) if (q.pw === it.iid) L.push(`<a href="#" data-r="ver" data-v="${esc(V.cid + '|' + x.iid + '|' + t)}">${q.fu ? esc(q.fu) + ': ' : ''}${esc(nomIt(x))} · toma ${t.slice(1)}</a>${cableTxt(q) ? '<br><span class="red-mut">' + esc(cableTxt(q)) + '</span>' : ''}`); if ((it.fus || 1) > 1 && L.length < 2) L.push('<span class="red-mut">falta anotar la fuente 2</span>'); return L.length ? L.join('<br>') : '<span class="red-mut">sin anotar</span>'; })()) : ''}${['pdu', 'ups'].includes(tb(it)) ? entHTML(c, it, false) : ''}
      ${real ? fila('Estado', `<span class="red-pill ${real.estado}">${EST[real.estado] || 'sin dato'}</span>`) + (real.ip ? fila('IP', esc(real.ip)) : '') + (real.version ? fila('Firmware', esc(real.version)) : '') : ''}
      ${!ed ? (it.modelo ? fila('Modelo', esc(it.modelo)) : '') + (it.serie ? fila('N.º de serie', esc(it.serie)) : '') + (it.mac ? fila('MAC', `<span class="red-mono">${esc(it.mac)}</span>`) : '') + (it.ip ? fila('IP de gestión', esc(it.ip)) : '') + (it.inst ? fila('Instalado', esc(fechaTxt(it.inst))) : '') + (it.gar ? fila('Garantía', 'hasta ' + esc(fechaTxt(it.gar)) + (garTxt(it.gar) ? ` · <span class="t-warn">${garTxt(it.gar)}</span>` : '')) : '') + (it.nota ? fila('Nota', esc(it.nota)) : '') : ''}</dl>${esSW(it) ? vivoEquipo(H, it, ed) + siCae(H, V, it) : ''}`;
    if (!ed) return h; const rs = H.reales ? H.reales() : [];
    const swM = esSW(it) && !['gw', 'fw'].includes(it.type);
    const simple = ['org', 'blank', 'shelf', 'din'].includes(tb(it)); // organizadores, tapas, bandejas y riel: sin marca, serie, MAC ni IP
    const ubi = c.dim ? (() => { const [w, h] = gsz(it); return `<div class="red-sec">Montaje</div><div class="red-g2">${campo('Va en', sel('it', 'cara', caraDe(it), CARAS))}${mensOk(it) ? campo('Cómo va', sel('it', 'mont', it.mont === 'mens' ? 'mens' : '', [['', 'Apoyado'], ['mens', 'En ménsulas']])) : !K.canal ? campo('Sentido', sel('it', 'rot', it.rot ? 'v' : 'h', [['h', 'Como viene'], ['v', 'Girado 90°']])) : ''}</div>
      <div class="red-g3">${K.canal ? '' : campo('Ancho (cm)', `<input data-r="set" data-o="it" data-k="mw" value="${dec(+it.mw || (it.mont === 'mens' && mensOk(it) ? 44 : gsz0(it)[0]))}" inputmode="decimal" maxlength="5">`) + campo(it.mont === 'mens' && mensOk(it) ? 'Alto (cm)' : 'Alto (cm)', it.mont === 'mens' && mensOk(it) ? `<b class="red-fijo">${dec(4.45 * (K.U || 1))}</b>` : `<input data-r="set" data-o="it" data-k="mh" value="${dec(+it.mh || gsz0(it)[1])}" inputmode="decimal" maxlength="5">`)}${campo('Fondo (cm)', `<input data-r="set" data-o="it" data-k="mp" value="${dec(mensProf(it))}" inputmode="decimal" maxlength="5">`)}</div>
      <p class="red-ayuda">${hondo(c, it) ? `<b class="t-crit">No entra de fondo:</b> sobresale ${dec(hondo(c, it))} cm (el gabinete tiene ${gFondo(c)} cm). ${mensOk(it) && it.mont !== 'mens' ? 'Ponelo en ménsulas, con los puertos para arriba.' : ''}` : it.mont === 'mens' && mensOk(it) ? 'Va en un soporte con ménsulas: desde la puerta se ve la tapa del equipo y los puertos miran para arriba.' : 'Las medidas reales del equipo. Si no entra de fondo, Ondi avisa.'}</p>${K.canal ? `<div class="red-sec">Canal</div><div class="red-g2">${campo('Largo (cm)', `<input data-r="set" data-o="it" data-k="largo" value="${Math.max(w, h)}" inputmode="decimal" maxlength="5">`)}${campo('Sentido', sel('it', 'vert', it.vert ? 'v' : 'h', [['h', 'Horizontal'], ['v', 'Vertical']]))}</div>` : ''}<div class="red-sec">${{ placa: 'En la placa', izq: 'En el costado izquierdo', der: 'En el costado derecho', techo: 'En el techo', piso: 'En el piso' }[caraDe(it)]}</div><div class="red-g2">${campo('Desde la izquierda (cm)', `<input data-r="set" data-o="it" data-k="gx" value="${String(it.x ?? '').replace('.', ',')}" inputmode="decimal" maxlength="5">`)}${campo('Desde arriba (cm)', `<input data-r="set" data-o="it" data-k="gy" value="${String(it.y ?? '').replace('.', ',')}" inputmode="decimal" maxlength="5">`)}</div><p class="red-ayuda">Ocupa ${dec(w)} × ${dec(h)} cm. También lo arrastrás en el dibujo${caraDe(it) !== 'placa' ? ' (en «Paredes»)' : ''}.${it.fuera ? ' <b>No entra:</b> el gabinete es más chico que el equipo.' : ''}</p>`; })() : `<div class="red-sec">Dónde está</div><div class="red-g2 red-ubi">${campo('U', `<span class="red-stp"><button class="red-b" data-r="up" title="Subir">↑</button><select data-r="set" data-o="it" data-k="u">${Array.from({ length: c.cap }, (_, i) => i + 1).filter(u => entra(c, it, u)).map(u => opt(u, uTx(c, u, K.U || 1), it.u)).join('')}</select><button class="red-b" data-r="dn" title="Bajar">↓</button></span>`)}${campo('Lado', sel('it', 'lado', ladoDe(it), [['f', 'Frente'], ['t', 'Atrás']]))}${campo('Profundidad', sel('it', 'prof', prof(it), [['media', 'Medio rack'], ['completa', 'Rack completo']]))}${ACT(it) && !['pdu', 'ups'].includes(tb(it)) ? campo('Fuentes de poder', sel('it', 'fus', String(it.fus || 1), [['1', '1'], ['2', '2 (redundantes)']])) : ''}</div><p class="red-ayuda">Rack completo ocupa la misma U adelante y atrás. Medio rack deja libre el otro lado para otro equipo.</p>`;
    void 0;
    const elecF = esLlave(K) ? `<div class="red-sec">${K.elec === 'dif' ? 'Diferencial' : K.elec === 'sobre' ? 'Protector' : 'Llave'}</div><div class="red-g2">${campo('Polos', sel('it', 'pol', String(POLOS(it)), (K.elec === 'dif' ? [2, 4] : [1, 2, 3, 4]).map(n => [String(n), n + (n === 1 ? ' (unipolar)' : n === 2 ? ' (bipolar)' : n === 3 ? ' (tripolar)' : ' (tetrapolar)')])))}${K.elec === 'sobre' ? '' : K.elec === 'dif' ? campo('Corriente', sel('it', 'amp', it.amp || '40', ['25', '40', '63'].map(a => [a, a + ' A']))) + campo('Sensibilidad', sel('it', 'ma', it.ma || '30', [['30', '30 mA'], ['300', '300 mA']])) : campo('Corriente y curva', sel('it', 'amp', it.amp || 'C16', ['B10', 'B16', 'C6', 'C10', 'C16', 'C20', 'C25', 'C32', 'C40', 'C50', 'C63', 'D16', 'D32'].map(a => [a, a + ' A'])))}</div><p class="red-ayuda">Cada polo ocupa un módulo de 18 mm en el riel.</p>`
      : K.elec === 'tierra' ? `<div class="red-sec">Barra de tierra</div><div class="red-g2">${campo('Bornes', sel('it', 'bor', String(BORNES(it)), [4, 6, 8, 10, 12, 14, 16, 20, 24].map(n => [String(n), n + ' bornes'])))}${campo('Cables puestos', sel('it', 'bus', String(Math.min(BORNES(it), +it.bus || 0)), Array.from({ length: BORNES(it) + 1 }, (_, n) => [String(n), n ? String(n) : 'Ninguno'])))}</div>` : '';
    return h + `${ubi}${elecF}${fibPanel(H, V, c, it, K)}${['pdu', 'ups'].includes(tb(it)) ? entHTML(c, it, true) : ''}${swM ? `<div class="red-sec">Modelo</div>${K.marca ? `<p class="red-mod"><b>${esc(K.n)}</b><span>${modTxt(K)}</span></p>` : '<p class="red-ayuda">Elegí la marca y el modelo: así quedan los puertos, los SFP y el PoE reales.</p>'}${V.mpick ? modPick(V, 'setm', K.marca ? it.type : '') : `<div class="red-g"><button class="red-b${K.marca ? '' : ' pri'}" data-r="mpick">${K.marca ? 'Cambiar de modelo' : 'Elegir modelo'}</button></div>`}` : ''}
      ${campo('Nombre', inp('it', 'name', it.name, 'maxlength="50" placeholder="' + esc(K.n) + '"'))}
      <div class="red-g2">${simple ? '' : campo('Marca y modelo', inp('it', 'modelo', it.modelo, 'maxlength="60" placeholder="' + (esPP(it) ? 'Ej.: Furukawa GigaLan Cat.6' : 'Ej.: USW Pro 24 PoE') + '"'))}${ACT(it) ? campo('N.º de serie', inp('it', 'serie', it.serie, 'maxlength="40"')) : ''}
      ${ACT(it) ? campo('MAC', inp('it', 'mac', it.mac, 'maxlength="17" placeholder="aa:bb:cc:dd:ee:ff"')) + campo('IP de gestión', inp('it', 'ip', it.ip, 'maxlength="40" placeholder="Ej.: 10.0.10.2"')) + campo('Instalado el', inp('it', 'inst', it.inst, 'type="date"')) + campo('Garantía hasta', inp('it', 'gar', it.gar, 'type="date"')) : ''}
      ${campo('Color del frente', sel('it', 'piel', it.piel, Object.entries(PIEL), 'Automático'))}</div>
      ${rs.length && (esSW(it) || tb(it) === 'nvr') ? campo('Equipo real', sel('it', 'ext', it.ext, rs.map(x => [x.uid, x.nombre + (x.modelo ? ' · ' + x.modelo : '')]), 'Sin enlazar')) : ''}
      ${campo('Nota', inp('it', 'nota', it.nota, 'maxlength="120"'))}<p class="red-ayuda">También podés arrastrarlo arriba o abajo en el dibujo.</p><div class="red-g"><button class="red-b pel" data-r="rm">Quitar del rack</button></div>`; }
  // nada elegido: resumen del rack
  const occ = new Set(), oc = { f: new Set(), t: new Set() }; c.items.forEach(it => { for (let k = 0; k < (CAT[it.type] || { U: 1 }).U; k++) { occ.add(it.u + k); caras(it).forEach(x => oc[x].add(it.u + k)); } });
  let rj = 0, rjU = 0, fo = 0, foU = 0; const caidos = [];
  for (const it of c.items) for (const p of puertos(it.type, it)) { const st = estadoP(H, devs, V.cid, it.iid, p.id); if (p.k === 'fo') { fo++; if (st) foU++; } else if (esSW(it)) { rj++; if (st) rjU++; }
    if (st === 'crit' && (esPP(it) ? !lk(c, it.iid, p.id) : true)) { const eq = cadena(H, V.cid, it.iid, p.id).find(x => x.t === 'eq'); if (eq && !caidos.some(z => z[2] === eq.dev) && esSW(it)) caidos.push([it, p.id, eq.dev]); } }
  const grupos = {}; for (const k in CAT) if (!CAT[k].marca) (grupos[CAT[k].g] = grupos[CAT[k].g] || []).push(k);
  const usoMax = c.items.reduce((m, it) => Math.max(m, it.u + ((CAT[it.type] || { U: 1 }).U) - 1), 0);
  const datos = ed ? `<div class="red-sec">Datos del ${c.dim ? 'gabinete' : 'rack'}</div><div class="red-g2">${campo('Nombre', inp('cab', 'nombre', c.nombre, 'maxlength="50" placeholder="Ej.: Rack principal"'))}${campo('Site', inp('cab', 'lugar', c.lugar, 'maxlength="50" list="red-sites" placeholder="Ej.: Balanza, Oficinas"') + sitesDL(H))}
      ${c.dim ? campo('Material', sel('cab', 'mat', c.mat || '', [['', 'Metálico'], ['plas', 'Plástico (poliéster)']])) + campo('Placa de montaje', sel('cab', 'placa', c.placa || '', [['', 'Lisa'], ['perf', 'Perforada']])) + campo('Color de la placa', sel('cab', 'placaCol', c.placaCol || '', [['', 'Galvanizada'], ['blanca', 'Blanca'], ['gris', 'Gris'], ['naranja', 'Naranja'], ['roja', 'Roja']])) + campo('Fondo (cm)', inp('cab', 'fondo', c.fondo || '', `inputmode="decimal" maxlength="4" placeholder="${gFondo(c)}"`)) : ''}${c.dim ? campo('Medida (alto × ancho)', `<select data-r="set" data-o="cab" data-k="dim"><optgroup label="Gabinetes">${GABD.map(d => opt(d, dimTxt(d), esCest(c) ? '' : c.dim)).join('')}</optgroup><optgroup label="Cajas estancas IP65 (plásticas)">${CEST.map(([d, f]) => opt('ce:' + d, dimTxt(d).replace(' cm', '') + ' × ' + dec(f) + ' cm', esCest(c) ? 'ce:' + c.dim : '')).join('')}</optgroup>${GABD.includes(c.dim) || esCest(c) ? '' : `<optgroup label="A medida">${opt(c.dim, dimTxt(c.dim), c.dim)}</optgroup>`}</select>`) + campo('Otra medida <small>(alto × ancho)</small>', inp('cab', 'dimx', '', 'maxlength="13" placeholder="Ej.: 45 x 35" autocomplete="off"')) : (() => { const cat = rkCat(c), fi = rkInfo(cat), cajaN = (k, v, ph, lst) => `<input data-r="set" data-o="cab" data-k="${k}" value="${esc(v == null ? '' : v)}" inputmode="numeric" maxlength="4" placeholder="${ph}"${lst ? ` list="${lst}"` : ''}>`, fijo = t => `<b class="red-fijo">${t}<small>lo define el modelo</small></b>`;
        const tp = rkTipo(c), T = RTN[tp], mods = RKM.filter(r => !tp || r[1] === tp), dl = (id, L) => `<datalist id="${id}">${L.map(v => `<option value="${v}">`).join('')}</datalist>`, us = T ? [4, 6, 8, 9, 12, 15, 16, 18, 20, 22, 24, 26, 27, 32, 36, 37, 42, 45, 47, 48].filter(u => u >= Math.max(4, T[2][0]) && u <= T[2][1]) : [4, 6, 9, 12, 15, 18, 20, 22, 24, 27, 32, 36, 42, 45, 48];
        return `</div>${cat ? campo('Tipo de rack', fijo(T ? T[1] : 'Sin tipo')) : campo('Tipo de rack', sel('cab', 'rtipo', tp, RTIPOS.map(t => [t[0], t[1]]), 'Sin elegir'))}${T ? `<p class="red-ayuda">${esc(T[6])}</p>` : ''}
          ${campo('Modelo', `<select data-r="set" data-o="cab" data-k="cat">${opt('', 'Genérico (medidas a mano)', cat)}${mods.map(r => opt(r[0], r[0], cat)).join('')}${cat && !mods.some(r => r[0] === cat) ? opt(cat, cat, cat) : ''}</select>`)}<div class="red-g2">${cat ? '' : campo('Marca y modelo <small>(opcional)</small>', inp('cab', 'modelo', c.modelo, 'maxlength="70" placeholder="Ej.: Furukawa 24U"'))}
          ${campo('Tamaño (U)', fi.u ? fijo(c.cap + 'U') : cajaN('cap', c.cap, T ? `De ${Math.max(4, T[2][0])} a ${T[2][1]}` : 'De 4 a 48', 'red-us') + dl('red-us', us.filter(u => u >= usoMax)))}
          ${campo('Ancho (mm)', fi.ancho ? fijo(c.ancho + ' mm') : cajaN('ancho', c.ancho, T ? 'Ej.: ' + T[3][0] : 'Ej.: 600', 'red-an') + dl('red-an', T ? T[3] : [520, 550, 600, 800]))}
          ${campo('Profundidad (mm)', fi.prof ? fijo(c.prof + ' mm') : cajaN('prof', c.prof, T && T[4].length ? 'Ej.: ' + T[4][T[4].length - 1] : 'Ej.: 1000', 'red-pr') + dl('red-pr', T && T[4].length ? T[4] : [450, 600, 800, 1000, 1200]))}
          ${campo('Alto exterior', fi.alto ? fijo(rkAlto(c) + ' mm') : `<b class="red-fijo">≈ ${rkAlto(c).toLocaleString('es-UY')} mm<small>${c.alto ? 'anotado' : 'calculado: ' + c.cap + ' × 44,45 + estructura'}</small></b>`)}`
          + (T && !fi.u && (c.cap < T[2][0] || c.cap > T[2][1]) ? `</div><p class="red-ayuda">Los ${T[1].toLowerCase().replace('rack ', 'racks ')} suelen ir de ${T[2][0]} a ${T[2][1]} U.</p><div class="red-g2">` : ''); })()}
      ${campo('Puerta delantera', sel('cab', 'pf', puerta(c, 'pf'), PUERTAS, 'Sin anotar'))}${campo('Puerta trasera', sel('cab', 'pt', puerta(c, 'pt'), PUERTAS, 'Sin anotar'))}${campo('Entran los cables', sel('cab', 'entrada', c.entrada || 'techo', [['techo', 'Por arriba (techo)'], ['piso', 'Por abajo (piso)']]))}${campo('Nota', inp('cab', 'nota', c.nota, 'maxlength="120"'))}</div>`
    : `<dl class="red-rows">${c.lugar ? fila('Site', esc(c.lugar)) : ''}${c.modelo ? fila('Modelo', esc(c.modelo)) : ''}${!c.dim && rkTipo(c) && RTN[rkTipo(c)] ? fila('Tipo', esc(RTN[rkTipo(c)][1])) : ''}${fila('Tamaño', c.dim ? gabTxt(c) : c.cap + 'U' + (c.ancho || c.prof ? ' · ' + (c.ancho || '¿?') + ' × ' + (c.prof || '¿?') + ' mm' : '') + ' · alto ≈ ' + rkAlto(c) + ' mm')}${puerta(c, 'pf') || puerta(c, 'pt') ? fila('Puertas', (PUN[puerta(c, 'pf')] || '¿?') + ' adelante · ' + ((PUN[puerta(c, 'pt')] || '¿?').toLowerCase()) + ' atrás') : ''}${c.nota ? fila('Nota', esc(c.nota)) : ''}</dl>`;
  return `<div class="red-h"><small>${c.dim ? 'Gabinete' : 'Rack'} ${esc(V.cid)}</small><b>${c.dim ? c.items.length + (c.items.length === 1 ? ' cosa' : ' cosas') + ' en la placa' : occ.size + ' de ' + c.cap + ' U ocupadas'}</b>${!c.dim && oc.t.size && oc.t.size !== oc.f.size ? `<small>${oc.f.size} adelante · ${oc.t.size} atrás</small>` : ''}</div>
    <dl class="red-rows">${rj ? fila('Puertos de switch', rjU + ' usados · ' + (rj - rjU) + ' libres') : ''}${fo ? fila('Bocas de fibra', foU + ' usadas · ' + (fo - foU) + ' libres') : ''}${fila('Patch cords', String(c.links.length))}</dl>${ed ? `<div class="red-sec">${c.dim ? 'Agregar a la placa' : `Agregar ${V.cara === 't' ? 'atrás' : 'adelante'} · ${c.cap - oc[V.cara === 't' ? 't' : 'f'].size} U libres`}</div>${compPick(V, c)}${H.modelosEd ? (V.nmod ? formModelo(V) : '<div class="red-g"><button class="red-b red-lnk" data-r="nmod">+ Crear un modelo a medida (switch, router, NVR…)</button></div>') : ''}` : ''}${vivoRack(H, V, c)}${datos}
    ${caidos.length ? `<div class="red-sec">Sin señal</div><ul class="red-l">${caidos.map(([it, pid, dev]) => `<li><a href="#" data-r="ver" data-v="${esc(V.cid + '|' + it.iid + '|' + pid)}"><i class="crit"></i>${esc(nomDev(devs[dev]) || dev)} · ${esc(nomIt(it))} ${nomP(it, pid)}</a></li>`).join('')}</ul>` : ''}
    ${!c.dim && (ed || Z0(c).length) ? `<div class="red-sec">Regletas verticales (0U, atrás)</div>${Z0(c).length ? `<ul class="red-l">${Z0(c).map(z => `<li><a href="#" data-r="z0ver" data-v="${esc(z.iid)}">${esc(nomIt(z))} · ${z.lado === 'der' ? 'derecha' : 'izquierda'}${((c.ports[z.iid] || {}).ent || {}).rama ? ' · rama ' + c.ports[z.iid].ent.rama : ''}${z.dudosa ? ' · a confirmar' : ''}</a></li>`).join('')}</ul>` : ''}${ed ? `<div class="red-g2"><button class="red-b" data-r="z0add" data-v="izq">Agregar a la izquierda</button><button class="red-b" data-r="z0add" data-v="der">Agregar a la derecha</button></div>` : ''}` : ''}
    ${ed && !c.dim ? armarRapido(c, V, H) : ''}${ed && c.dim && c.items.some(swCobre) ? cablesGab(c) : ''}
    <p class="red-ayuda">${ed ? 'Tocá una boca para ver todo su recorrido y documentarla. Tocá el frente de un equipo para ponerle nombre, modelo y serie.' : 'Tocá una boca para ver todo su recorrido, del switch al equipo.'}</p>`; }
// lado y profundidad: un equipo va atornillado adelante o atrás; si es de rack completo ocupa la misma U de los dos lados
const PROF0 = it => ['ups', 'srv', 'nvr'].includes(tb(it)) ? 'completa' : 'media';
const prof = it => it.prof || PROF0(it);
const ladoDe = it => it.lado === 't' ? 't' : 'f';
const caras = it => prof(it) === 'completa' ? ['f', 't'] : [ladoDe(it)];
const pisa = (a, b, u) => b !== a && b.u < u + CAT[a.type].U && u < b.u + ((CAT[b.type] || { U: 1 }).U) && caras(b).some(x => caras(a).includes(x));
function entra(c, it, u, yo) { const U = CAT[it.type].U; if (u < 1 || u + U - 1 > c.cap) return false; return !c.items.some(o => o !== yo && pisa(it, o, u)); }

/* ---------- planilla de cables y fibras ---------- */
function filas(H, cids) { const out = [], devs = mapaDevs(H);
  for (const cid of cids) { const c = H.cabs[cid]; if (!c) continue;
    for (const it of c.items) for (const P of puertos(it.type, it)) { const p = pd(c, it.iid, P.id); if (p.fib || !(p.dev || p.txt || p.cab)) continue;
      const l = lk(c, it.iid, P.id), o = l ? otro(l, it.iid, P.id) : null, oi = o && itemDe(c, o[0]), sw = esPP(it) ? (oi ? [oi, o[1]] : null) : [it, P.id], sp = sw ? pd(c, sw[0].iid, sw[1]) : {}, d = p.dev && devs[p.dev];
      out.push({ cid, v: cid + '|' + it.iid + '|' + P.id, et: p.cab || '', sw: sw ? nomIt(sw[0]) + ' · ' + nomP(sw[0], sw[1]) : '', pp: esPP(it) ? nomIt(it) + ' · ' + nomP(it, P.id) : '', cat: p.cat || '', col: p.col && COL[p.col] ? COL[p.col][0] : '', m: p.m || '',
        dst: d ? nomDev(d) + (d.lugar ? ' · ' + d.lugar : '') : p.dev || p.txt || '', est: d ? d.estado || 'ok' : '', vlan: sp.vlan || '', poe: sp.poe ? POE[sp.poe] : '', cert: p.cert ? CERT[p.cert] : '', nota: [l && l[2] && l[2].sc ? 'patch cord sin confirmar' : '', p.nota].filter(Boolean).join(' · ') }); } }
  return out; }
function hilos(H, F) { const out = Array.from({ length: F.hilos }, (_, i) => ({ h: i + 1, e: [] }));
  for (const cid in H.cabs) { const c = H.cabs[cid]; for (const iid in c.ports) for (const pid in c.ports[iid]) { const f = c.ports[iid][pid].fib, it = itemDe(c, iid); if (f && f[0] === F.id && it && out[f[1] - 1]) out[f[1] - 1].e.push({ cid, it, pid }); } }
  out.forEach(x => x.e.sort((a, b) => (a.cid === F.from ? 0 : 1) - (b.cid === F.from ? 0 : 1))); return out; }
const fibsDe = (H, V) => H.fibs.filter(F => V.todos || F.from === V.cid || F.to === V.cid || Object.values(H.cabs[V.cid].ports).some(ps => Object.values(ps).some(p => p.fib && p.fib[0] === F.id)));
function tablaCables(H, V, imp) { const R = filas(H, V.todos ? Object.keys(H.cabs) : [V.cid]);
  if (!R.length) return '<p class="red-nada">Todavía no hay cables documentados' + (V.todos ? '' : ' en este rack') + '. Tocá una boca en el frente y completá a dónde va.</p>';
  return `<div class="red-tw"><table class="red-t"><thead><tr>${V.todos ? '<th>Rack</th>' : ''}<th>Etiqueta</th><th>Switch · puerto</th><th>Patchera · boca</th><th>Categoría</th><th>Color</th><th class="n">m</th><th>Destino</th><th>Estado</th><th>VLAN</th><th>PoE</th><th>Certif.</th><th>Nota</th></tr></thead><tbody>${R.map(r => `<tr>${V.todos ? `<td>${esc(r.cid)}</td>` : ''}<td><b>${imp ? esc(r.et) : `<a href="#" data-r="ver" data-v="${esc(r.v)}">${esc(r.et || '—')}</a>`}</b></td><td>${esc(r.sw) || '<span class="t-warn">sin patch cord</span>'}</td><td>${esc(r.pp)}</td><td>${esc(r.cat)}</td><td>${esc(r.col)}</td><td class="n">${esc(r.m)}</td><td>${esc(r.dst)}</td><td>${r.est ? `<span class="t-${r.est}">${EST[r.est]}</span>` : ''}</td><td>${esc(r.vlan)}</td><td>${esc(r.poe)}</td><td>${r.cert ? `<span class="${r.cert === 'Aprobado' ? 't-ok' : 't-crit'}">${r.cert}</span>` : ''}</td><td>${esc(r.nota)}</td></tr>`).join('')}</tbody></table></div>`; }
// planilla de cada patchera (boca por boca) o de cada switch (puerto por puerto): se escribe en la misma tabla y es lo mismo que el dibujo
function planilla(H, V, modo) { const ed = H.editar(), cids = V.todos ? Object.keys(H.cabs) : [V.cid], devs = todosDevs(H), out = [];
  const box = (cid, it, pid, k, v, ph, w) => ed ? `<input data-r="set" data-o="pt" data-id="${esc(cid + '|' + it.iid + '|' + pid)}" data-k="${k}" value="${esc(v == null ? '' : String(v).replace('.', k === 'm' ? ',' : '.'))}" placeholder="${ph || ''}" maxlength="${w || 40}">` : esc(v == null ? '' : v);
  const lista = (cid, it, pid, k, v, ops, vacio) => ed ? `<select data-r="set" data-o="pt" data-id="${esc(cid + '|' + it.iid + '|' + pid)}" data-k="${k}">${opt('', vacio, v)}${ops.map(([a, b]) => opt(a, b, v)).join('')}</select>` : esc((ops.find(o => String(o[0]) === String(v)) || [, ''])[1]);
  for (const cid of cids) { const c = H.cabs[cid]; for (const it of c.items) { const K = CAT[it.type] || {}, PS = puertos(it.type, it).filter(x => x.k !== 'fo' || modo === 'pp');
      if (!PS.length || (modo === 'pp' ? !esPP(it) : !esSW(it))) continue;
      const filas = PS.map(x => { const p = pd(c, it.iid, x.id) || {}, l = lk(c, it.iid, x.id), o = l ? otro(l, it.iid, x.id) : null, oi = o ? itemDe(c, o[0]) : null, ch = cadena(H, cid, it.iid, x.id), eq = ch.find(z => z.t === 'eq');
        const va = o && oi ? `<a href="#" data-r="ver" data-v="${esc(cid + '|' + o[0] + '|' + o[1])}">${esc(nomIt(oi))} · ${nomP(oi, o[1])}</a>` : '<span class="red-mut">—</span>';
        if (modo === 'pp') return x.k === 'fo' ? `<tr><td>${nomP(it, x.id)}</td><td colspan="2">${p.fib ? esc(p.fib[0] + ' · ' + hiloTxt(p.fib[1])) : '<span class="red-mut">sin fibra</span>'}</td><td>${va}</td><td colspan="4"></td></tr>`
          : `<tr><td><a href="#" data-r="ver" data-v="${esc(cid + '|' + it.iid + '|' + x.id)}">${nomP(it, x.id)}</a></td><td>${box(cid, it, x.id, 'cab', p.cab, 'Etiqueta', 20)}</td><td>${lista(cid, it, x.id, 'dev', p.dev, devs.map(d => [d.id, (d.nombre ? d.nombre + ' · ' : '') + d.id]), 'Ninguno')}</td><td>${va}</td>
            <td>${box(cid, it, x.id, 'txt', p.txt, 'Otro destino', 60)}</td><td>${lista(cid, it, x.id, 'cat', p.cat, CATS.map(z => [z, z]), '—')}</td><td class="n">${box(cid, it, x.id, 'm', p.m, 'm', 6)}</td><td>${box(cid, it, x.id, 'nota', p.nota, '', 120)}</td></tr>`;
        return `<tr><td><a href="#" data-r="ver" data-v="${esc(cid + '|' + it.iid + '|' + x.id)}">${nomP(it, x.id)}</a></td><td>${va}</td><td>${eq ? esc(nomDev(mapaDevs(H)[eq.dev]) || eq.dev) : '<span class="red-mut">—</span>'}</td><td>${box(cid, it, x.id, 'desc', p.desc, 'Descripción', 60)}</td>
          <td>${box(cid, it, x.id, 'vlan', p.vlan, 'VLAN', 20)}</td><td>${lista(cid, it, x.id, 'poe', p.poe, Object.entries(POE), '—')}</td><td>${lista(cid, it, x.id, 'vel', p.vel, VEL.map(z => [z, z]), '—')}</td><td>${box(cid, it, x.id, 'nota', p.nota, '', 120)}</td></tr>`; }).join('');
      out.push(`<section class="red-pl"><header><b>${esc(nomIt(it))}</b><span>${V.todos ? esc(cid) + ' · ' : ''}${uTx(H.cabs[cid], it.u, K.U || 1)}${K.marca ? ' · ' + esc(modTxt(K)) : ''}</span></header><div class="red-tw"><table class="red-t red-te"><thead><tr>${modo === 'pp' ? '<th>Boca</th><th>Etiqueta</th><th>Equipo conectado</th><th>Patch cord a</th><th>Otro destino</th><th>Categoría</th><th class="n">m</th><th>Nota</th>' : '<th>Puerto</th><th>Patch cord a</th><th>Equipo al final</th><th>Descripción</th><th>VLAN</th><th>PoE</th><th>Velocidad</th><th>Nota</th>'}</tr></thead><tbody>${filas}</tbody></table></div></section>`); } }
  return out.join('') || `<p class="red-nada">${modo === 'pp' ? 'No hay patcheras' : 'No hay switches'} ${V.todos ? 'en ningún rack' : 'en este rack'}. Agregalas en el frente.</p>`; }
// poner una caja de empalme en el medio de una fibra: la fibra queda en dos tramos (hasta la caja y desde la caja) y todos los hilos pasan derecho, empalmados 1 a 1.
// Después, en la caja, se derivan los hilos que hagan falta (12, 6 o 2 para un drop) cortando su paso derecho.
const nuevoFO = H => { let n = 1; while (H.fibs.some(f => f.id === 'FO-' + String(n).padStart(2, '0'))) n++; return 'FO-' + String(n).padStart(2, '0'); };
function partir(H, F, cj) { const CJ = H.cajas(); if (!cj) { let n = 1; do cj = 'CE-' + String(n++).padStart(2, '0'); while (CJ[cj] || H.cabs[cj]); CJ[cj] = { t: 'ce', cap: [12, 24, 48, 72, 96, 144].find(x => x >= F.hilos) || 144, nombre: '', lugar: F.nombre ? 'En el recorrido de ' + F.nombre : '', fus: [] }; }
  const C = CJ[cj]; if (!C || cj === F.from || cj === F.to) return null; const id = nuevoFO(H), fin = F.to, G = { id, from: cj, to: F.to || '', hilos: F.hilos };
  for (const k of ['toTxt', 'tipo', 'con', 'tend', 'nombre']) if (F[k] != null && F[k] !== '') G[k] = F[k];
  if (F.pts && F.pts.length > 2) { const m = Math.floor(F.pts.length / 2); G.pts = F.pts.slice(m); F.pts = F.pts.slice(0, m + 1); } else G.pts = [];
  F.to = cj; delete F.toTxt;
  // lo que estaba en la otra punta (bocas de la patchera o empalmes de otra caja) pasa al tramo nuevo
  if (fin && H.cabs[fin]) { const c = H.cabs[fin]; for (const i in c.ports) for (const p in c.ports[i]) { const q = c.ports[i][p]; if (q.fib && q.fib[0] === F.id) q.fib[0] = id; } }
  if (fin && CJ[fin]) for (const x of CJ[fin].fus || []) for (const e of [x.a, x.b]) if (e[0] === F.id) e[0] = id;
  H.fibs.push(G); C.fus = C.fus || []; for (let h = 1; h <= F.hilos; h++) C.fus.push({ a: [F.id, h], b: [id, h] }); return [cj, id]; }
// sigue un hilo a través de las cajas hasta la boca donde termina
function sigue(H, fid, h, cj, n) { const CJ = H.cajas ? H.cajas() : {}, C = CJ[cj]; if (!C || (n || 0) > 8) return null;
  const x = (C.fus || []).find(f => (f.a[0] === fid && +f.a[1] === +h) || (f.b[0] === fid && +f.b[1] === +h)); if (!x) return { t: `${esc(cj)} · <span class="t-warn">sin empalmar</span>`, ok: false };
  const o = x.a[0] === fid && +x.a[1] === +h ? x.b : x.a, G = fibDe(H, o[0]); if (!G) return { t: esc(cj), ok: false };
  const fin = G.from === cj ? G.to : G.from, hs = hilos(H, G)[o[1] - 1], e = hs && hs.e.find(z => z.cid === fin), t = `${esc(cj)} → ${esc(G.id)} hilo ${o[1]}`;
  if (e) return { t: `${t} → ${esc(e.cid)} · ${esc(nomIt(e.it))} · ${nomP(e.it, e.pid)}`, ok: true };
  if (fin && CJ[fin]) { const r = sigue(H, G.id, o[1], fin, (n || 0) + 1); return r ? { t: t + ' → ' + r.t, ok: r.ok } : { t, ok: false }; }
  return { t: t + (fin ? ' → ' + esc(fin) : G.toTxt ? ' → ' + esc(G.toTxt) : ''), ok: !!fin }; }
// pestaña Equipos: todos los equipos de campo del cliente, con dónde están conectados
function tablaEquipos(H, V) { const ed = H.editar(), L = campoL(H).slice().sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true })), enMq = new Set(H.devs().map(d => d.id)), B = ed ? bocasL(H) : [], lug = '', st = siteRack(H, V.cid), fs = V.eqs == null ? st : V.eqs;
  const cel = (x, k, ph, mx, w) => ed ? `<input data-r="set" data-o="cq" data-id="${esc(x.id)}" data-k="${k}" value="${esc(x[k] || '')}" placeholder="${esc(ph)}" maxlength="${mx}"${w ? ` style="min-width:${w}px"` : ''}>` : esc(x[k] || '');
  const bocaSel = (x, cur) => { const racks = [...new Set(B.map(b => b.cid))]; return `<select data-r="set" data-o="cqb" data-id="${esc(x.id)}" data-k="boca" aria-label="Boca de ${esc(x.id)}">${opt('', 'Sin conectar', cur)}${racks.map(r => `<optgroup label="${esc(r)}">${B.filter(b => b.cid === r).map(b => opt(b.v, b.t + (b.dev && b.dev !== x.id ? ' · ocupada (' + b.dev + ')' : ''), cur)).join('')}</optgroup>`).join('')}</select>`; };
  let h = `<div class="red-eqtop">${ed ? `<div class="red-gen"><select id="red-nqt2" aria-label="Tipo de equipo">${tcOpts(V.nqt || 'cam-bullet')}</select><input id="red-nqn" type="number" min="1" max="50" value="1" aria-label="Cantidad" inputmode="numeric"><input id="red-nqm" maxlength="30" placeholder="Marca" aria-label="Marca" value="${esc(V.nqm || '')}"><input id="red-nql" maxlength="60" placeholder="Lugar (ej.: Portón 3)" aria-label="Lugar" value="${esc(V.nql != null ? V.nql : lug)}"><button class="red-b pri" data-r="nq2">Generar</button></div>` : ''}<p class="red-ayuda">Generá las cámaras, controles de acceso, relojes y demás equipos${st ? ` (quedan en el site <b>${esc(st)}</b>, el de este rack)` : ''}. En cada fila elegís la boca de la patchera (o el puerto del switch) y anotás el cable, la IP y la MAC. Después, en la maqueta, quedan en «Para ubicar» y los ponés en su lugar.</p></div>`;
  if (!L.length) return h + '<p class="red-mut">Todavía no hay equipos anotados.</p>';
  const SS = sitesDe(H), Lf = fs ? L.filter(x => siteEq(H, x) === fs) : L;
  if (SS.length) h += `<div class="red-mm red-sitef" role="group" aria-label="Site">${[['', 'Todos los sites', L.length], ...SS.map(x => [x, x, L.filter(y => siteEq(H, y) === x).length]), ...(L.some(y => !siteEq(H, y)) ? [['__sin', 'Sin site', L.filter(y => !siteEq(H, y)).length]] : [])].map(([k, t, n]) => `<button data-r="eqs" data-v="${esc(k)}" class="${fs === k ? 'on' : ''}">${esc(t)} <i>${n}</i></button>`).join('')}</div>` + (ed ? sitesDL(H) : '');
  L.length = 0; for (const x of fs === '__sin' ? campoL(H).filter(y => !siteEq(H, y)) : Lf) L.push(x); L.sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));
  if (!L.length) return h + '<p class="red-mut">No hay equipos en este site.</p>';
  return h + `<div class="red-tw"><table class="red-t red-eqt"><thead><tr><th>Código</th><th>Tipo</th><th>Nombre</th><th>Boca de patchera o switch</th><th>Etiqueta del cable</th><th>m</th><th>Roseta</th><th>Site</th><th>Lugar</th><th>Marca</th><th>Modelo</th><th>IP</th><th>MAC</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${L.map(x => { const w = dondeCampo(H, x.id), w0 = w[0], cur = w0 ? w0[0] + '|' + w0[1].iid + '|' + w0[2] : '', pp = w0 ? pd(H.cabs[w0[0]], w0[1].iid, w0[2]) : {};
    const cab = (k, ph, mx, wd) => !w0 ? '<span class="red-mut">—</span>' : ed ? `<input data-r="set" data-o="cqp" data-id="${esc(x.id)}" data-k="${k}" value="${esc(pp[k] == null ? '' : String(pp[k]).replace('.', ','))}" placeholder="${ph}" maxlength="${mx}" style="min-width:${wd}px">` : esc(pp[k] == null ? '' : String(pp[k]));
    const boca = ed ? bocaSel(x, cur) : w.length ? w.map(([cid, it, pid]) => `<a href="#" data-r="ver" data-v="${esc(cid + '|' + it.iid + '|' + pid)}">${esc(cid)} · ${esc(corto(nomIt(it), 24))} · ${nomP(it, pid)}</a>`).join('<br>') : '<span class="t-warn">sin conectar</span>';
    return `<tr><td><b>${esc(x.id)}</b>${enMq.has(x.id) ? '<br><small class="red-mut">en la maqueta</small>' : ''}</td><td>${ed ? `<select data-r="set" data-o="cq" data-id="${esc(x.id)}" data-k="t">${tcOpts(x.t)}</select>` : esc(tcNom(x))}</td><td>${cel(x, 'nombre', tcNom(x), 50, 140)}</td>
      <td class="red-eqw">${boca}${ed && w0 ? ` <a href="#" data-r="ver" data-v="${esc(cur)}" class="red-eqver">ver</a>` : ''}</td><td>${cab('cab', 'Ej.: C-045', 30, 90)}</td><td>${cab('m', 'm', 6, 56)}</td><td>${cab('ros', 'Ej.: R-12', 20, 74)}</td><td>${ed ? `<input data-r="set" data-o="cq" data-id="${esc(x.id)}" data-k="site" value="${esc(x.site || '')}" placeholder="${esc(siteEq(H, x) || 'Site')}" maxlength="50" list="red-sites" style="min-width:100px">` : esc(siteEq(H, x))}</td><td>${cel(x, 'lugar', 'Ej.: Portón 3', 60, 110)}</td><td>${cel(x, 'marca', 'Marca', 30, 100)}</td><td>${cel(x, 'modelo', 'Modelo', 60, 110)}</td><td>${cel(x, 'ip', 'IP', 40, 110)}</td><td>${cel(x, 'mac', 'MAC', 17, 130)}</td>${ed ? `<td><button class="red-b pel" data-r="cqx" data-v="${esc(x.id)}" aria-label="Borrar ${esc(x.id)}">Borrar</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>`; }
function enlacesDe(H) { const out = [], visto = new Set();
  for (const cid in H.cabs) { const c = H.cabs[cid]; for (const it of c.items) { if (!esSW(it)) continue; for (const p of puertos(it.type, it)) {
    const ch = cadena(H, cid, it.iid, p.id), ps = ch.filter(x => x.t === 'p'), sw = ps.filter(x => esSW(itemDe(H.cabs[x.cid], x.iid)));
    if (sw.length < 2) continue; const a = sw[0], b = sw[sw.length - 1], k = [a, b].map(x => x.cid + '|' + x.iid + '|' + x.pid).sort().join('~'); if (visto.has(k)) continue; visto.add(k);
    const fo = ch.filter(x => x.t === 'fo'), pc = ch.filter(x => x.t === 'pc'), m = pc.reduce((s2, x) => s2 + (+(x.l[2] && x.l[2].m) || 0), 0) + fo.reduce((s2, x) => s2 + (x.F && H.largo ? +H.largo(x.F) || 0 : 0), 0);
    out.push({ a, b, ch, medio: fo.length || ch.some(x => x.t === 'en' && x.fo) ? 'Fibra' : 'Cobre', visto: ch.some(x => x.t === 'en'), fo, m, entre: a.cid !== b.cid }); } } }
  return out.sort((x, y) => (y.entre - x.entre) || x.a.cid.localeCompare(y.a.cid, 'es', { numeric: true })); }
function tablaEnlaces(H, V, imp) { const L = enlacesDe(H).filter(e => V.todos || e.a.cid === V.cid || e.b.cid === V.cid);
  const punta = x => { const it = itemDe(H.cabs[x.cid], x.iid); return `<a href="#" data-r="ver" data-v="${esc(x.cid + '|' + x.iid + '|' + x.pid)}"><small>${esc(x.cid)}</small> ${esc(corto(nomIt(it), 28))} · <b>${nomP(it, x.pid)}</b></a>`; };
  const h = imp ? '' : '<p class="red-ayuda">Los enlaces entre switches: de un rack a otro (por fibra o cobre) y dentro del mismo rack. Salen solos de los patch cords y las fibras que ya anotaste.</p>';
  if (!L.length) return h + `<p class="red-nada">Todavía no hay enlaces entre switches${V.todos ? '' : ' en este rack'}. Se arman conectando un puerto de switch con otro, directo o por patcheras y fibra.</p>`;
  return h + `<div class="red-tw"><table class="red-t red-ent"><thead><tr><th>Desde</th><th>Hasta</th><th>Medio</th><th>Por dónde va</th><th>Largo</th></tr></thead><tbody>${L.map(e => `<tr><td>${punta(e.a)}</td><td>${punta(e.b)}</td><td>${e.medio}${e.entre ? '' : '<br><small class="red-mut">mismo rack</small>'}</td><td>${e.fo.length ? e.fo.map(x => `fibra <a href="#" data-r="ir" data-v="${esc(x.id)}">${esc(x.id)}</a> · ${hiloTxt(x.hilo, x.F)}`).join('<br>') : e.visto ? 'visto en la red' : e.ch.filter(x => x.t === 'p').length > 2 ? 'patcheras: ' + e.ch.filter(x => x.t === 'p' && !esSW(itemDe(H.cabs[x.cid], x.iid))).map(x => esc(x.cid) + ' ' + nomP(itemDe(H.cabs[x.cid], x.iid), x.pid)).join(' → ') : 'patch cord directo'}</td><td>${e.m ? dec(Math.round(e.m * 10) / 10) + ' m' : '—'}</td></tr>`).join('')}</tbody></table></div>`; }
function tablaFibras(H, V, imp) { const L = fibsDe(H, V), ed = H.editar() && !imp, racks = H.racks ? H.racks() : Object.keys(H.cabs).map(k => [k, k]);
  const nueva = ed ? `<div class="red-g red-fnew"><button class="red-b pri" data-r="nfib">Nueva fibra desde ${esc(V.cid)}</button><span class="red-ayuda">Después asignás cada hilo a una boca de la patchera tocándola en el frente.</span></div>` : '';
  const punta = (F, k, kt) => `${campo(k === 'from' ? 'Desde' : 'Hasta', `<select data-r="set" data-o="F" data-id="${esc(F.id)}" data-k="${k}">${opt('', 'Otro lugar', F[k])}${(H.puntas ? H.puntas() : racks).map(([r, t]) => opt(r, t, F[k])).join('')}</select>`)}${F[k] ? '' : campo(k === 'from' ? 'Lugar de origen' : 'Lugar de destino', `<input data-r="set" data-o="F" data-id="${esc(F.id)}" data-k="${kt}" value="${esc(F[kt] || '')}" maxlength="60" list="red-cajas" placeholder="Ej.: caja de empalme del portón">`)}`;
  const cajasL = `<datalist id="red-cajas">${CAJAS.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
  if (!L.length) return nueva + cajasL + '<p class="red-nada">Este rack no tiene fibras. Creala acá o dibujala en la maqueta, y después asigná cada hilo a una boca de la patchera.</p>';
  return nueva + cajasL + L.map(F => { const hs = hilos(H, F), m = (H.largo ? H.largo(F) : 0) || F.m || 0, usados = hs.filter(x => x.e.length).length, lado = e => e ? `${esc(e.cid)} · ${esc(nomIt(e.it))} · ${nomP(e.it, e.pid)}` : '<span class="red-mut">—</span>';
    return `<section class="red-fib"><header><b>${imp ? esc(F.id) : `<a href="#" data-r="ir" data-v="${esc(F.id)}">${esc(F.id)}</a>`}${F.nombre ? ' · ' + esc(F.nombre) : ''}</b><span>${esc(F.from || F.fromTxt || '?')} → ${esc(F.to || F.toTxt || '?')} · ${F.hilos} hilos · ${usados} en uso${m ? ' · ' + m + ' m' : ''}${F.tipo ? ' · ' + FTIPO[F.tipo][0] : ''}${F.con ? ' · ' + FCON[F.con] : ''}${F.tend ? ' · ' + esc(F.tend) : ''}</span></header>
      ${ed ? `<div class="red-g4">${punta(F, 'from', 'fromTxt')}${punta(F, 'to', 'toTxt')}${campo('Hilos', `<select data-r="set" data-o="F" data-id="${esc(F.id)}" data-k="hilos">${[1, 2, 4, 6, 8, 12, 24, 48, 72, 96, 144].map(n => opt(n, n + (n === 1 ? ' hilo' : ' hilos'), F.hilos)).join('')}</select>`)}${campo('Largo (m)', `<input data-r="set" data-o="F" data-id="${esc(F.id)}" data-k="m" value="${F.m != null ? String(F.m).replace('.', ',') : ''}" inputmode="decimal" maxlength="7" placeholder="${H.largo && H.largo(F) ? 'Medido en la maqueta: ' + H.largo(F) : 'Ej.: 180'}">`)}${campo('Nombre', `<input data-r="set" data-o="F" data-id="${esc(F.id)}" data-k="nombre" value="${esc(F.nombre || '')}" maxlength="40" placeholder="Ej.: Troncal norte">`)}${campo('Tipo', `<select data-r="set" data-o="F" data-id="${esc(F.id)}" data-k="tipo">${opt('', 'Sin anotar', F.tipo)}${Object.entries(FTIPO).map(([k, v]) => opt(k, v[0], F.tipo)).join('')}</select>`)}${campo('Conector', `<select data-r="set" data-o="F" data-id="${esc(F.id)}" data-k="con">${opt('', 'Sin anotar', F.con)}${Object.entries(FCON).map(([k, v]) => opt(k, v, F.con)).join('')}</select>`)}${campo('Tendido', `<select data-r="set" data-o="F" data-id="${esc(F.id)}" data-k="tend">${opt('', 'Sin anotar', F.tend)}${FTEND.map(x => opt(x, x, F.tend)).join('')}</select>`)}</div>` : ''}
      ${(() => { const CJ = H.cajas ? H.cajas() : null; if (!CJ) return ''; const ext = [F.from, F.to].filter(k => k && CJ[k]);
        const ab = H.caja ? ext.map(k => `<button class="red-b" data-r="caja" data-v="${esc(k)}">Abrir la caja ${esc(k)}</button>`).join('') : '';
        const mid = ed ? `${campo('Caja de empalme en el medio del recorrido', `<select data-fmid="${esc(F.id)}"><option value="">Una caja nueva</option>${Object.entries(CJ).filter(([k, x]) => x.t === 'ce' && !ext.includes(k)).map(([k, x]) => opt(k, k + (x.nombre ? ' · ' + x.nombre : ''), '')).join('')}</select>`)}<button class="red-b" data-r="fmid" data-v="${esc(F.id)}">Poner la caja</button>` : '';
        return mid || ab ? `<div class="red-g red-fmid">${mid}${ab}${mid ? '<span class="red-ayuda">La fibra queda en dos tramos y los hilos pasan derecho por la caja. Para sacar 12, 6 o 2 hilos hacia otro rack, abrí la caja y usá «Derivar».</span>' : ''}</div>` : ''; })()}
      <div class="red-tw"><table class="red-t"><thead><tr><th>Hilo</th><th>Color</th><th>En ${esc(F.from || F.fromTxt || 'una punta')}</th><th>En ${esc(F.to || F.toTxt || 'la otra punta')}</th><th class="n">dB</th><th>Estado</th></tr></thead><tbody>${hs.map(x => { const a = x.e.find(e => e.cid === F.from) || (x.e[0] && x.e[0].cid !== F.to ? x.e[0] : null), b = x.e.find(e => e !== a) || null, db = F.db && F.db[x.h];
        const va = !a && F.from ? sigue(H, F.id, x.h, F.from) : null, vb = !b && F.to ? sigue(H, F.id, x.h, F.to) : null, n = (a || (va && va.ok) ? 1 : 0) + (b || (vb && vb.ok) ? 1 : 0), algo = a || b || va || vb;
        return `<tr class="${algo ? '' : 'lib'}"><td>${x.h}</td><td><i class="red-hc" style="background:${hiloCol(x.h)[1]}"></i>${may(hiloCol(x.h)[0])}</td><td>${va ? va.t : lado(a)}</td><td>${vb ? vb.t : lado(b)}</td><td class="n">${db != null ? String(db).replace('.', ',') : ''}</td><td>${n >= 2 ? '<span class="t-ok">conectado</span>' : n ? '<span class="t-warn">una sola punta</span>' : '<span class="red-mut">libre</span>'}</td></tr>`; }).join('')}</tbody></table></div></section>`; }).join(''); }
function conexiones(H, cids, V) { const L = [['Rack', 'Etiqueta', 'Switch y puerto', 'Patchera y boca', 'Categoría', 'Color', 'Metros', 'Destino', 'Estado', 'VLAN', 'PoE', 'Certificación', 'Nota']], F2 = [['Fibra', 'Hilo', 'Color', 'Punta A', 'Punta B', 'Metros', 'Pérdida (dB)', 'Tipo', 'Conector']];
  filas(H, cids).forEach(r => L.push([r.cid, r.et, r.sw, r.pp, r.cat, r.col, r.m, r.dst, r.est ? EST[r.est] : '', r.vlan, r.poe, r.cert, r.nota]));
  fibsDe(H, V || { todos: true }).forEach(F => hilos(H, F).forEach(x => { const t = e => e ? e.cid + ' · ' + nomIt(e.it) + ' · ' + nomP(e.it, e.pid) : ''; F2.push([F.id, x.h, hiloCol(x.h)[0], t(x.e[0]), t(x.e[1]), H.largo ? H.largo(F) : '', F.db && F.db[x.h] != null ? String(F.db[x.h]).replace('.', ',') : '', F.tipo ? FTIPO[F.tipo][0] : '', F.con ? FCON[F.con] : '']); }));
  return { cab: L, fib: F2 }; }
function bajar(H, V) { const C = conexiones(H, V.todos ? Object.keys(H.cabs) : [V.cid], V), L = C.cab.concat([[]], C.fib);
  csv('conexiones-' + (V.todos ? 'todos-los-racks' : V.cid) + '.csv', L); }
// el informe para entregar: resumen, cada rack con su frente y sus cables, los enlaces entre switches y las fibras
// energía del rack para el informe: cada toma de cada regleta con su equipo (lo que se anota a mano o con «Relevar la energía»)
function tablaEnergia(H, cid) { const c = H.cabs[cid]; if (!c || c.dim) return ''; const F = [];
  for (const z of regletas(c)) { const ent = (c.ports[z.iid] || {}).ent || {}; for (let k = 1; k <= nTom(z); k++) { const q = pd(c, z.iid, 't' + k), e = q.pw && itemDe(c, q.pw); if (e) F.push([nomIt(z) + (ent.rama ? ' · rama ' + ent.rama : ''), k, nomIt(e) + (e.u ? ' · ' + uTx(c, e.u, (CAT[e.type] || {}).U || 1) : ''), q.fu || '']); } }
  if (!F.length) return ''; return `<h3>Energía</h3><div class="red-tw"><table class="red-t"><thead><tr><th>Regleta</th><th class="n">Toma</th><th>Equipo</th><th>Fuente</th></tr></thead><tbody>${F.map(r => `<tr><td>${esc(r[0])}</td><td class="n">${r[1]}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join('')}</tbody></table></div>`; }
function imprimir(H, V) { const cids = V.todos ? Object.keys(H.cabs) : [V.cid], hoy = new Date().toLocaleDateString('es-UY', { day: 'numeric', month: 'long', year: 'numeric' }), F = filas(H, cids), m = F.reduce((a, r) => a + (+r.m || 0), 0), R = revisar(H, cids), nE = enlacesDe(H).filter(e => V.todos || e.a.cid === V.cid || e.b.cid === V.cid).length, nF = fibsDe(H, V).length;
  hojaImp(`<h1>Documentación de conexiones</h1><p class="sub">${esc(H.cliente ? H.cliente() : '')} · ${hoy}</p><p class="res">${cids.length === 1 ? '1 rack' : cids.length + ' racks'} · ${F.length} cables${m ? ' · ' + Math.round(m).toLocaleString('es-UY') + ' m de cable' : ''}${nF ? ' · ' + nF + (nF === 1 ? ' fibra' : ' fibras') : ''}${nE ? ' · ' + nE + (nE === 1 ? ' enlace' : ' enlaces') + ' entre switches' : ''}${R.pct == null ? '' : ' · documentación completa al ' + R.pct + ' %'}</p>` + cids.map(cid => { const T = H.titulo(cid), v = { cid, sel: null, zoom: 1, todos: false };
    return `<section><h2>${esc(T.t)}</h2><p class="sub">${esc(T.s)}</p><div class="fr">${frente(H, v)}</div><h3>Cables</h3>${tablaCables(H, v, true)}${tablaEnergia(H, v.cid)}</section>`; }).join('') + (nE ? `<section><h2>Enlaces entre switches</h2>${tablaEnlaces(H, { cid: V.cid, todos: V.todos }, true)}</section>` : '') + `<section><h2>Fibras</h2>${tablaFibras(H, { cid: V.cid, todos: V.todos }, true)}</section>`); }
function buscar(H, V) { const q = (V.q || '').trim().toLowerCase(); if (q.length < 2) return ''; const devs = mapaDevs(H), hits = [];
  for (const cid in H.cabs) { const c = H.cabs[cid]; for (const it of c.items) for (const P of puertos(it.type, it)) { const p = pd(c, it.iid, P.id); if (!(p.dev || p.cab || p.txt || p.nota || p.desc || p.fib)) continue; const d = p.dev && devs[p.dev];
      if ([cid, nomIt(it), p.cab, p.txt, p.nota, p.desc, p.vlan, p.dev, d && d.nombre, d && d.lugar, p.fib && p.fib[0]].filter(Boolean).join(' ').toLowerCase().includes(q)) hits.push(`<li><a href="#" data-r="ver" data-v="${esc(cid + '|' + it.iid + '|' + P.id)}"><small>${esc(cid)}</small>${esc(nomIt(it))} · ${nomP(it, P.id)}${p.cab ? ' · <b>' + esc(p.cab) + '</b>' : ''}${d ? ' · ' + esc(nomDev(d)) : p.txt ? ' · ' + esc(p.txt) : ''}</a></li>`); } }
  return `<ul class="red-l pop">${hits.slice(0, 40).join('') || '<li class="red-mut">Nada con eso.</li>'}</ul>`; }

/* ---------- revisión: lo que falta o no cierra en la documentación y, si hay lectura en vivo, lo que no coincide con el switch ---------- */
const POEW = { af: 15.4, at: 30, bt60: 60, bt90: 90, pas: 24 };
const ipOk = s => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(s), macOk = s => /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(s);
const dias = f => { const t = Date.parse(f); return isNaN(t) ? null : Math.round((t - Date.now()) / 864e5); };
const fechaTxt = f => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(f || ''); return m ? `${+m[3]}/${+m[2]}/${m[1]}` : f || ''; };
const garTxt = f => { const d = dias(f); return d == null ? '' : d < 0 ? 'vencida hace ' + (-d > 60 ? Math.round(-d / 30) + ' meses' : -d + ' días') : d <= 60 ? 'vence en ' + d + ' días' : ''; };
// cada tipo de hallazgo: [gravedad, título, por qué importa]. crit = hay que arreglarlo; warn = falta o conviene mirarlo
const REV = { dupet: ['crit', 'Etiquetas repetidas en el mismo rack', 'Dos cables con la misma etiqueta: en el rack no se sabe cuál es cuál.'],
  dupip: ['crit', 'Direcciones IP repetidas', 'Dos equipos con la misma IP chocan en la red.'], dupmac: ['crit', 'MAC repetidas', 'Una MAC es de un solo equipo: una de las dos está mal copiada.'],
  falla: ['crit', 'Cables que no pasaron la certificación', 'Hay que rehacer la ficha o cambiar el cable, y volver a medir.'],
  choca: ['crit', 'No coincide con lo que ve el switch', 'El switch ve otro equipo en esa boca: la documentación quedó vieja o el cable está en otro puerto.'],
  hondo: ['crit', 'Cosas que no entran de fondo en el gabinete', 'Sobresalen más que el fondo del gabinete y la puerta no cierra: van en ménsulas o en un gabinete más hondo.'],
  poe: ['crit', 'PoE por encima de lo que da el switch', 'Lo anotado supera la potencia o los puertos PoE del switch: algún equipo se puede quedar sin energía.'],
  mal: ['crit', 'Datos mal escritos', 'Una IP o una MAC que no tiene la forma correcta.'],
  sinenl: ['warn', 'Bocas documentadas sin enlace', 'El switch no ve nada en una boca que tiene un equipo anotado: equipo apagado, cable suelto o documentación vieja.'],
  err: ['warn', 'Puertos con errores', 'Errores de transmisión en la última lectura: suele ser la ficha, el patch cord o un cable al límite.'],
  vlan: ['warn', 'VLAN distinta a la del switch', 'La VLAN anotada no es la que tiene configurada el puerto.'],
  sinconf: ['warn', 'Patch cords sin confirmar', 'Los propuso Ondi por el orden de las otras bocas. Hay que comprobarlos en el rack.'],
  sinpc: ['warn', 'Equipos sin patch cord al switch', 'La boca de la patchera tiene un equipo anotado, pero no está conectada a ningún puerto de switch.'],
  largo: ['warn', 'Cables de más de 90 m', 'El tramo fijo de cobre admite hasta 90 m (100 m con los patch cords): más largo puede fallar con PoE o a 1 Gb/s.'],
  fib1: ['warn', 'Fibras conectadas en una sola punta', 'El hilo llega a una boca de este rack y no está anotado a dónde va del otro lado.'],
  aislado: ['warn', 'Switches sin enlace hacia el principal', 'No tiene anotado por dónde sube: falta el patch cord o la fibra hacia el switch de arriba.'],
  suelto: ['warn', 'Equipos sin boca', 'Están cargados, pero no dice a qué boca de patchera o puerto de switch llegan.'],
  gar: ['warn', 'Garantías vencidas o por vencer', 'Para reclamar o presupuestar el recambio a tiempo.'],
  toma: ['warn', 'Equipos sin toma anotada', 'El rack tiene regleta y no dice en qué toma está enchufado.'],
  anotar: ['warn', 'Equipos que el switch ve y no están anotados', 'Hay bocas vacías en la documentación con un equipo conectado: se anotan con un toque en «Para anotar».'],
  fuente1: ['crit', 'Fuentes redundantes en la misma rama', 'TIA-942: un equipo con dos fuentes tiene que tomar energía de dos regletas de ramas distintas (A y B, otra UPS u otra línea). Si las dos van a la misma, un solo corte lo apaga.'],
  upscarga: ['crit', 'UPS con más carga de la que conviene', 'La carga estimada del rack pasa el 80 % de la UPS: queda sin margen para arrancar equipos y la batería dura menos.'],
  tapas: ['warn', 'U libres sin tapa ciega entre equipos', 'TIA-942: por los huecos el aire caliente de atrás vuelve al frente y calienta los equipos. Se cierran con tapas ciegas.'],
  sinorg: ['warn', 'Patcheras o switches sin organizador al lado', 'TIA-569 e ISO/IEC 14763-2: los patch cords van por un organizador horizontal pegado, sin colgar ni doblarse de más.'],
  orglleno: ['warn', 'Organizadores demasiado llenos', 'TIA-569: un organizador no debería pasar del 60 % de llenado (unos 48 patch cords por U); más lleno aprieta los cables y no deja pasar el aire.'],
  pesado: ['warn', 'UPS en la parte de arriba del rack', 'Lo pesado (UPS y baterías) va abajo: el rack queda estable y se saca sin riesgo.'],
  dupet2: ['warn', 'Etiquetas que se repiten en otro rack', 'Conviene que cada rack tenga su prefijo (por ejemplo E7-01) para que una etiqueta sea única en todo el lugar.'],
  sinet: ['falta', 'Cables sin etiqueta'], sinm: ['falta', 'Cables sin metros'], sincat: ['falta', 'Cables sin categoría'], sincert: ['falta', 'Cables sin certificar'], sindb: ['falta', 'Hilos de fibra sin pérdida medida'], eqdat: ['falta', 'Equipos sin modelo o sin número de serie'], rsite: ['falta', 'Racks sin site'] };
// una boca está documentada cuando su recorrido termina en un equipo o destino anotado, pasa por una fibra o llega al puerto de otro equipo; un patch cord a una patchera vacía todavía no dice nada
const docu = (H, ch) => ch.length > 1 && (ch.some(x => x.t === 'eq' || x.t === 'fo') || ch.filter(x => x.t === 'p' && !esPP(itemDe(H.cabs[x.cid], x.iid))).length > 1);
// normas del armado del rack (TIA-942, TIA-569, ISO/IEC 14763-2): huecos sin tapa, organizadores, fuentes redundantes y la UPS
function normas(H, c, cid, todos, add) { const UU = it => (CAT[it.type] || {}).U || 1, pre = todos ? cid + ' · ' : '', fr = c.items.filter(it => CAT[it.type] && ladoDe(it) !== 't' && it.u).sort((a, b) => a.u - b.u);
  if (fr.length) { const occ = new Set(); for (const it of fr) for (let u = it.u; u < it.u + UU(it); u++) occ.add(u); const top = fr[0].u, bot = Math.max(...fr.map(it => it.u + UU(it) - 1)), hue = [];
    for (let u = top; u <= bot; u++) if (!occ.has(u)) { let n = 0; while (u + n <= bot && !occ.has(u + n)) n++; hue.push([u, n]); u += n - 1; }
    const nh = hue.reduce((s, h) => s + h[1], 0); if (nh) add('tapas', cid, pre + hue.slice(0, 4).map(h => uTx(c, h[0], h[1])).join(', ') + (hue.length > 4 ? '…' : ''), nh); }
  const orgs = fr.filter(it => tb(it) === 'org'), pega = it => orgs.some(o => o.u <= it.u + UU(it) && o.u + UU(o) >= it.u - 0), cuantos = it => (c.links || []).filter(l => l[0][0] === it.iid || l[1][0] === it.iid).length;
  for (const it of fr) { if (!(esPP(it) || esSW(it))) continue; const n = cuantos(it); if (n >= 6 && !pega(it)) add('sinorg', cid + '|' + it.iid, pre + nomIt(it) + ': ' + n + ' patch cords'); }
  if (orgs.length) { const uso = new Map(); for (const l of c.links || []) { const a = itemDe(c, l[0][0]), b = itemDe(c, l[1][0]); if (!a || !b || !a.u || !b.u) continue; const m = (a.u + b.u) / 2, o = orgs.reduce((x, y) => Math.abs(y.u - m) < Math.abs(x.u - m) ? y : x, orgs[0]); uso.set(o, (uso.get(o) || 0) + 1); }
    for (const [o, n] of uso) { const cap = 48 * UU(o); if (n > cap) add('orglleno', cid + '|' + o.iid, `${pre}${nomIt(o)} (${uTx(c, o.u, UU(o))}): ~${n} patch cords, entran ${cap}`); } }
  const rama = p => { const e = (c.ports[p.iid] || {}).ent || {}; return e.rama ? 'r:' + e.rama : e.de === 'ups' && e.ups ? 'u:' + e.ups : e.de === 'pared' ? 'p:' + [e.tab, e.lin, e.llave].join('|') : 'x:' + p.iid; }, fuentes = new Map();
  for (const p of [...c.items.filter(x => tb(x) === 'pdu'), ...Z0(c)]) for (const t in c.ports[p.iid] || {}) { const q = c.ports[p.iid][t]; if (t !== 'ent' && q && q.pw) { if (!fuentes.has(q.pw)) fuentes.set(q.pw, []); fuentes.get(q.pw).push(p); } }
  for (const [iid, P] of fuentes) { if (P.length < 2 || new Set(P.map(rama)).size > 1) continue; const it = itemDe(c, iid); if (it) add('fuente1', cid + '|' + iid, `${pre}${nomIt(it)}: ${P.length} fuentes en ${new Set(P).size > 1 ? 'regletas de la misma rama' : nomIt(P[0])}`); }
  for (const u of c.items.filter(x => tb(x) === 'ups' && x.u)) { if (u.u + UU(u) - 1 <= c.cap / 2) add('pesado', cid + '|' + u.iid, pre + nomIt(u) + ' en la ' + uTx(c, u.u, UU(u)));
    const va = /([\d.,]+)\s*(k?)VA/i.exec([u.modelo, u.name, (CAT[u.type] || {}).n].filter(Boolean).join(' ')); if (!va) continue; const cap = parseFloat(va[1].replace(',', '.')) * (va[2] ? 1000 : 1) * 0.7, w = c.items.filter(x => x !== u).reduce((s, x) => s + (info3d(c, x).w || 0), 0);
    if (w > cap * 0.8) add('upscarga', cid + '|' + u.iid, `${pre}${nomIt(u)}: ~${Math.round(w)} W de ~${Math.round(cap)} W (${Math.round(w / cap * 100)} %)`); } }
function revisar(H, cids) { const L = [], add = (k, v, t, n) => L.push({ k, v, t, n: n || 1 }), en = new Set(cids), todos = cids.length >= Object.keys(H.cabs).length, campo = campoL(H); let tot = 0, ok = 0; const cta = (...xs) => xs.forEach(x => { tot++; if (x) ok++; });
  // en todo el cliente: etiquetas, IP y MAC repetidas, y a qué boca llega cada equipo
  const et = {}, ip = {}, mac = {}, boca = {}, ano = (m, k, x) => { if (k) (m[k] = m[k] || []).push(x); };
  for (const cid in H.cabs) { const c = H.cabs[cid]; for (const it of c.items) { const v = cid + '|' + it.iid; if (ACT(it)) { const o = { cid, v, n: cid + ' · ' + nomIt(it) }; ano(ip, (it.ip || '').trim(), o); ano(mac, normMac(it.mac), o); }
      for (const P of puertos(it.type, it)) { const p = pd(c, it.iid, P.id); if (p.dev) boca[p.dev] = { cid, v: v + '|' + P.id }; if (p.cab && !p.fib && (p.dev || p.txt)) ano(et, p.cab.trim().toLowerCase(), { cid, v: v + '|' + P.id, n: p.cab }); } } }
  for (const x of campo) { const b = boca[x.id] || { cid: '', v: 'eq' }, o = { cid: b.cid, v: b.v, n: x.id + (x.nombre ? ' · ' + x.nombre : '') }; ano(ip, (x.ip || '').trim(), o); ano(mac, normMac(x.mac), o); }
  const mio = xs => todos || xs.some(x => en.has(x.cid));
  for (const [m, k] of [[ip, 'dupip'], [mac, 'dupmac']]) for (const v in m) if (m[v].length > 1 && mio(m[v])) add(k, (m[v].find(x => en.has(x.cid)) || m[v][0]).v, v + ': ' + m[v].map(x => x.n).join(' y '));
  const otros = {}; for (const k in et) { const xs = et[k]; if (xs.length < 2 || !mio(xs)) continue; const por = {}; xs.forEach(x => (por[x.cid] = por[x.cid] || []).push(x));
    for (const cid in por) { if (!en.has(cid)) continue; if (por[cid].length > 1) add('dupet', por[cid][0].v, (todos ? cid + ' · ' : '') + por[cid][0].n + ' está ' + por[cid].length + ' veces'); for (const c2 in por) if (c2 !== cid && (!en.has(c2) || cid < c2)) (otros[cid + '~' + c2] = otros[cid + '~' + c2] || []).push(por[cid][0].n); } }
  for (const k in otros) { const [a, b] = k.split('~'), e = otros[k]; add('dupet2', 'plan:' + a, `${a}: ${e.length === 1 ? 'la etiqueta ' + e[0] + ' también está' : e.length + ' etiquetas (' + corto(e.slice(0, 3).join(', '), 30) + (e.length > 3 ? '…' : '') + ') también están'} en ${b}`, e.length); }
  const sw = []; for (const cid in H.cabs) for (const it of H.cabs[cid].items) if (esSW(it)) sw.push(cid + '|' + it.iid); const padre = sw.length > 1 ? arbol(H) : {}, raiz = sw.find(k => !padre[k] && sw.some(k2 => padre[k2] && padre[k2].de === k));
  for (const cid of cids) { const c = H.cabs[cid]; if (!c) continue; const F = { sinet: 0, sinm: 0, sincat: 0, sincert: 0, sindb: 0 }, conToma = new Set(); let nAn = 0; for (const iid in c.ports) for (const t in c.ports[iid]) if (c.ports[iid][t].pw) conToma.add(c.ports[iid][t].pw);
    const pdu = c.items.some(x => tb(x) === 'pdu') || Z0(c).length > 0; cta(siteRack(H, cid)); if (!siteRack(H, cid)) add('rsite', cid, todos ? cid : 'Ponerle el site en «Datos del rack»');
    for (const it of c.items) { const v = cid + '|' + it.iid, n = (todos ? cid + ' · ' : '') + nomIt(it), K = CAT[it.type] || {}, PS = puertos(it.type, it), vivo = esSW(it) && vivoIt(H, it);
      if (ACT(it)) { const mo = !!(it.modelo || K.marca); cta(mo, it.serie); if (!mo || !it.serie) add('eqdat', v, n + ': falta ' + [!mo && 'marca y modelo', !it.serie && 'n.º de serie'].filter(Boolean).join(' y '));
        if (it.ip && /^[\d.]+$/.test(it.ip.trim()) && !ipOk(it.ip.trim())) add('mal', v, n + ': la IP ' + it.ip + ' no existe'); if (it.mac && !macOk(it.mac.trim())) add('mal', v, n + ': la MAC ' + it.mac + ' está incompleta');
        if (garTxt(it.gar)) add('gar', v, n + ': garantía ' + garTxt(it.gar)); if (pdu && !K.apo && !['pdu', 'ups'].includes(tb(it)) && !conToma.has(it.iid)) add('toma', v, n); }
      if (esSW(it) && sw.length > 1 && raiz && cid + '|' + it.iid !== raiz && !padre[cid + '|' + it.iid]) add('aislado', v, n);
      if (c.dim && hondo(c, it)) add('hondo', v, n + ': sobresale ' + dec(hondo(c, it)) + ' cm');
      if (esSW(it) && K.marca) { const con = PS.filter(P => pd(c, it.iid, P.id).poe), w = con.reduce((s, P) => s + (POEW[pd(c, it.iid, P.id).poe] || 0), 0);
        if (con.length && !K.poe) add('poe', v, `${n}: no da PoE y tiene ${con.length} ${con.length === 1 ? 'puerto anotado' : 'puertos anotados'} con PoE`); else if (K.w && w > K.w) add('poe', v, `${n}: lo anotado pide ${Math.round(w)} W y el switch da ${K.w} W`); else if (K.poe && con.length > K.poe) add('poe', v, `${n}: ${con.length} puertos con PoE y el switch tiene ${K.poe}`); }
      for (const P of PS) { const p = pd(c, it.iid, P.id), l = lk(c, it.iid, P.id), vp = v + '|' + P.id, np = n + ' · ' + nomP(it, P.id), q = vivo && P.k !== 'fo' ? ifDe(H, c, it, P.id) : null; if (!l && !q && !(p.dev || p.txt || p.cab || p.fib)) continue;
        if (!p.fib && (p.dev || p.txt || p.cab)) { cta(p.cab, p.m, p.cat, p.cert); if (!p.cab) F.sinet++; if (!p.m) F.sinm++; if (!p.cat) F.sincat++; if (!p.cert) F.sincert++;
          if (p.cert === 'falla') add('falla', vp, (p.cab ? p.cab + ' · ' : '') + np); if (+p.m > 90 && p.cat !== 'Coaxial') add('largo', vp, (p.cab ? p.cab + ' · ' : '') + np + ': ' + p.m + ' m');
          if (esPP(it) && p.dev && !l) add('sinpc', vp, np + ' → ' + p.dev); }
        if (p.fib) { const Fb = fibDe(H, p.fib[0]); cta(Fb && Fb.db && Fb.db[p.fib[1]] != null); if (!(Fb && Fb.db && Fb.db[p.fib[1]] != null)) F.sindb++; if (cadena(H, cid, it.iid, P.id).some(x => x.t === 'fin')) add('fib1', vp, np + ' · fibra ' + p.fib[0] + ' · ' + hiloTxt(p.fib[1], Fb)); }
        if (q) { const ch = cadena(H, cid, it.iid, P.id), d = docu(H, ch), x = choca(H, c, cid, it, P.id); if (x) add('choca', vp, np + ': ' + x);
          if (d && q.op !== 1 && q.adm !== 2) add('sinenl', vp, np + (q.cambio ? ' · ' + hace(q.cambio) : '')); if (q.op === 1 && q.err > 0) add('err', vp, np + ': ' + q.err + ' errores');
          if (p.vlan && q.vlan && parseInt(p.vlan, 10) > 0 && parseInt(p.vlan, 10) !== q.vlan) add('vlan', vp, `${np}: anotada ${parseInt(p.vlan, 10)}, en el switch ${q.vlan}`); if (!d && sugerencia(H, c, cid, it, P.id)) nAn++; } } }
    { const SC = c.links.filter(l => l[2] && l[2].sc); if (SC.length) { const e = SC[0].find((q, i) => i < 2 && esPP(itemDe(c, q[0]))) || SC[0][0]; add('sinconf', cid + '|' + e[0] + '|' + e[1], (todos ? cid + ': ' : '') + SC.length + (SC.length === 1 ? ' patch cord' : ' patch cords'), SC.length); } }
    if (!c.dim) normas(H, c, cid, todos, add);
    for (const k in F) if (F[k]) add(k, (k === 'sindb' ? 'fib:' : 'plan:') + cid, todos ? cid : k === 'sindb' ? 'Completar en Fibras' : 'Completar en la planilla', F[k]); if (nAn) add('anotar', cid, todos ? cid : 'Ir a «Para anotar»', nAn);
    for (const x of campo) { if (boca[x.id]) { if (boca[x.id].cid !== cid) continue; } else if (!(todos ? cid === cids[0] : x.site && x.site === siteRack(H, cid))) continue; const n = x.id + (x.nombre ? ' · ' + x.nombre : ''), v = (boca[x.id] || {}).v || 'eq';
      cta(boca[x.id]); if (!boca[x.id]) add('suelto', 'eq', n + (x.site ? ' · ' + x.site : '')); if (garTxt(x.gar)) add('gar', v, n + ': garantía ' + garTxt(x.gar));
      if (x.ip && /^[\d.]+$/.test(x.ip.trim()) && !ipOk(x.ip.trim())) add('mal', v, n + ': la IP ' + x.ip + ' no existe'); if (x.mac && !macOk(x.mac.trim())) add('mal', v, n + ': la MAC ' + x.mac + ' está incompleta'); } }
  const cuenta = s => L.filter(x => REV[x.k][0] === s).reduce((a, x) => a + (s === 'falta' ? 1 : x.n), 0);
  return { L, pct: tot ? Math.round(ok / tot * 100) : null, crit: cuenta('crit'), warn: cuenta('warn'), falta: L.filter(x => REV[x.k][0] === 'falta').reduce((a, x) => a + x.n, 0) }; }
const revA = x => x.v === 'eq' ? 'data-r="tab" data-v="equipos"' : /^(plan|fib):/.test(x.v) ? `data-r="plan" data-v="${esc(x.v)}"` : `data-r="ver" data-v="${esc(x.v)}"`;
function tablaRevision(H, V) { const cids = V.todos ? Object.keys(H.cabs) : [V.cid], R = revisar(H, cids), G = {}; R.L.forEach(x => (G[x.k] = G[x.k] || []).push(x));
  const grupo = k => { const xs = G[k], [s, t, why] = REV[k], n = xs.reduce((a, x) => a + x.n, 0), li = x => `<li><a href="#" ${revA(x)}>${esc(x.t)}</a>${x.n > 1 ? ` <b>${x.n}</b>` : ''}</li>`;
    return `<section class="red-rg ${s}"><h4><i></i>${t}<b>${n}</b></h4>${why ? `<p>${why}</p>` : ''}<ul class="red-l">${xs.slice(0, 8).map(li).join('')}</ul>${xs.length > 8 ? `<details class="red-mas"><summary>Ver ${xs.length - 8} más</summary><ul class="red-l">${xs.slice(8).map(li).join('')}</ul></details>` : ''}</section>`; };
  const de = s => Object.keys(REV).filter(k => REV[k][0] === s && G[k]), vivo = cids.some(cid => H.cabs[cid].items.some(it => esSW(it) && vivoIt(H, it)));
  return `<div class="red-rev"><div class="red-rk"><div class="red-rp"><b>${R.pct == null ? '—' : R.pct + ' %'}</b><span>documentación completa</span><div class="red-rbar"><i style="width:${R.pct || 0}%"></i></div></div>
      <div class="red-rn crit${R.crit ? '' : ' cero'}"><b>${R.crit}</b><span>para arreglar</span></div><div class="red-rn warn${R.warn ? '' : ' cero'}"><b>${R.warn}</b><span>para revisar</span></div><div class="red-rn${R.falta ? '' : ' cero'}"><b>${R.falta}</b><span>datos que faltan</span></div></div>
    <p class="red-ayuda">${V.todos ? 'Todos los racks del cliente.' : 'Este rack.'} Ondi revisa etiquetas e IP repetidas, certificaciones, largos, PoE, fibras, garantías y enlaces${vivo ? ', y lo compara con lo que leyó el switch' : '. Con el integrador leyendo los switches, además lo compara con lo que hay conectado de verdad'}. Tocá un renglón para ir a arreglarlo.</p>
    ${R.L.length ? '' : '<p class="red-ok">Todo en orden: no encontré nada para arreglar ni datos que falten.</p>'}${de('crit').map(grupo).join('')}${de('warn').map(grupo).join('')}${de('falta').length ? `<div class="red-rf">${de('falta').map(grupo).join('')}</div>` : ''}</div>`; }

/* ---------- mapa de la red: el árbol de switches que sale de los enlaces anotados, con el estado en vivo si hay lectura ---------- */
function mapaRed(H, V) { const sw = []; for (const cid in H.cabs) for (const it of H.cabs[cid].items) if (esSW(it)) sw.push({ k: cid + '|' + it.iid, cid, it }); if (sw.length < 2) return '';
  const P = arbol(H), hijos = {}, N = Object.fromEntries(sw.map(s => [s.k, s])); for (const k in P) if (N[k] && N[P[k].de]) (hijos[P[k].de] = hijos[P[k].de] || []).push(k);
  const pref = t => sw.find(x => tb(x.it) === t), raiz = (pref('fw') || pref('gw') || pref('swc') || sw[0]).k; if (!hijos[raiz]) return '';
  const [BW, GX] = V.ang ? [122, 56] : [160, 118], BH = 46, GY = 12, pos = {}; let nf = 0, prof = 0;
  const poner = (k, d) => { if (pos[k]) return; pos[k] = [d, 0]; prof = Math.max(prof, d); const hs = (hijos[k] || []).filter(h => !pos[h]).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })); if (!hs.length) { pos[k][1] = nf++; return; } hs.forEach(h => poner(h, d + 1)); pos[k][1] = (pos[hs[0]][1] + pos[hs[hs.length - 1]][1]) / 2; };
  poner(raiz, 0); const X = d => 8 + d * (BW + GX), Y = f => 8 + f * (BH + GY), W = X(prof) + BW + 8, HH = Y(nf - 1) + BH + 8, sueltos = sw.filter(s => !pos[s.k]);
  const est = s => { const L = H.vivo ? H.vivo(s.it) : null, r = s.it.ext && H.reales ? H.reales().find(x => x.uid === s.it.ext) : null; return L ? (vivoIt(H, s.it) ? 'ok' : 'crit') : r ? r.estado || '' : ''; };
  let e = '', n = '';
  for (const k in pos) { const s = N[k], [d, f] = pos[k], x = X(d), y = Y(f), p = P[k], L = vivoIt(H, s.it), st = est(s);
    if (p && pos[p.de]) { const [pd0, pf] = pos[p.de], x1 = X(pd0) + BW, y1 = Y(pf) + BH / 2, y2 = y + BH / 2, mx = x1 + 16, fo = p.ch.some(z => z.t === 'fo' || (z.t === 'en' && z.fo)), q = L && p.ch[0] && p.ch[0].t === 'p' ? ifDe(H, H.cabs[s.cid], s.it, p.ch[0].pid) : null, caido = q && q.op !== 1;
      const A = N[p.de], paso = z => { if (z.t === 'fo') return 'fibra ' + z.id + ', ' + hiloTxt(z.hilo, z.F); if (z.t !== 'p') return ''; const cc = H.cabs[z.cid], it2 = itemDe(cc, z.iid); return it2 && !esSW(it2) ? z.cid + ' · ' + nomIt(it2) + ' ' + nomP(it2, z.pid) : ''; };
      const ct = `Enlace de ${fo ? 'fibra' : 'cobre'}${p.n > 1 ? ' ×' + p.n : ''}\nDe ${A ? nomIt(A.it) + ' (' + A.cid + ')' : ''}\nA ${nomIt(s.it)} (${s.cid})${(() => { const v = p.ch.map(paso).filter(Boolean); return v.length ? '\nPasa por: ' + v.slice(0, 6).join(' → ') + (v.length > 6 ? '…' : '') : ''; })()}${caido ? '\nSin enlace ahora' : ''}`;
      e += `<path class="mp-e ${fo ? 'fo' : 'cu'}${caido ? ' crit' : q ? ' ok' : ''}" d="M${x1} ${y1}H${mx}V${y2}H${x}" data-ct="${esc(ct)}"/><text class="mp-et" x="${x - 6}" y="${y2 > y1 ? y2 + 13 : y2 - 5}" text-anchor="end">${fo ? 'fibra' : 'cobre'}${p.n > 1 ? ' ×' + p.n : ''}${V.ang ? '' : q && !caido && (q.in_bps != null || q.out_bps != null) ? ' · ' + bps(Math.max(q.in_bps || 0, q.out_bps || 0)) : caido ? ' · sin enlace' : ''}</text>`; }
    const fis = L ? fisDe(L) : null;
    const I = impacto(H, s.cid, s.it.iid);
    n += `<g class="mp-n${s.cid === V.cid ? ' yo' : ''}" data-r="ver" data-v="${esc(k)}"><title>${esc(nomIt(s.it) + ' (' + s.cid + ')' + (I.total ? '\nSi se cae, quedan sin red ' + impTxt(I) : ''))}</title><rect x="${x}" y="${y}" width="${BW}" height="${BH}" rx="11"/><circle class="mp-d ${st}" cx="${x + 14}" cy="${y + 17}" r="4.5"/><text class="mp-t" x="${x + 26}" y="${y + 21}">${esc(corto(nomIt(s.it), V.ang ? 13 : 19))}</text><text class="mp-s" x="${x + 26}" y="${y + 37}">${esc(corto(s.cid, 14))}${fis ? ' · ' + fis.filter(z => z.op === 1).length + (V.ang ? '/' + fis.length : ' de ' + fis.length + ' arriba') : ''}</text></g>`; }
  return `<div class="red-mapa"><div class="red-tw"><svg viewBox="0 0 ${W} ${HH}" width="${W}" height="${HH}" class="red-mp" role="img" aria-label="Mapa de la red: ${Object.keys(pos).length} switches">${e}${n}</svg></div>
    <div class="red-spkl"><span><i class="mp-l cu"></i>Cobre</span><span><i class="mp-l fo"></i>Fibra</span><span><i class="mp-l crit"></i>Sin enlace</span><span>Sale de los enlaces anotados; el principal a la izquierda</span></div>
    ${sueltos.length ? `<p class="red-ayuda"><b>Sin enlace anotado hacia el principal:</b> ${sueltos.map(s => `<a href="#" data-r="ver" data-v="${esc(s.k)}">${esc(s.cid + ' · ' + corto(nomIt(s.it), 24))}</a>`).join(' · ')}</p>` : ''}</div>`; }

/* ---------- etiquetas: una por cada punta del cable (lo pide la norma TIA-606) y la lista para la rotuladora ---------- */
function etiq(H, V) { const out = [];
  for (const r of filas(H, V.todos ? Object.keys(H.cabs) : [V.cid])) if (r.et) out.push({ et: r.et, a: r.cid + (r.pp ? ' · ' + r.pp : r.sw ? ' · ' + r.sw : ''), b: r.dst });
  for (const F of fibsDe(H, V)) out.push({ et: F.id, a: F.from || F.fromTxt || '', b: F.to || F.toTxt || '', x: F.hilos + ' hilos' });
  return out; }
function hojaImp(html, cls) { const hoja = document.createElement('div'); hoja.className = 'red-hoja' + (cls ? ' ' + cls : ''); hoja.innerHTML = html;
  document.querySelectorAll('.red-hoja').forEach(x => x.remove()); document.body.appendChild(hoja); document.documentElement.classList.add('red-imp');
  const fin = () => { document.documentElement.classList.remove('red-imp'); hoja.remove(); window.removeEventListener('afterprint', fin); }; window.addEventListener('afterprint', fin); setTimeout(() => { try { window.print(); } catch (e) { fin(); } }, 60); }
function impEtiq(H, V) { const E = etiq(H, V); if (!E.length) return H.aviso('No hay cables con etiqueta' + (V.todos ? '' : ' en este rack') + '. Ponéselas en la planilla o con «Numerar bocas en serie».');
  hojaImp(`<p class="sub">${esc(H.cliente ? H.cliente() : '')} · ${V.todos ? 'todos los racks' : esc(V.cid)} · ${E.length} ${E.length === 1 ? 'cable' : 'cables y fibras'} · dos etiquetas por cada uno, una para cada punta</p><div class="etq">${E.map(e => `<div><b>${esc(e.et)}</b><span>${e.b || e.x ? '→ ' + esc(corto(e.b || e.x, 34)) : ''}</span></div><div><b>${esc(e.et)}</b><span>← ${esc(corto(e.a, 34))}</span></div>`).join('')}</div>`, 'eti'); }
function csv(nombre, L) { const q = v => { v = String(v == null ? '' : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, blob = new Blob(['﻿' + L.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); }
// el QR de cada rack o gabinete, para pegar en la puerta: abre Ondi en ese rack (pide usuario)
function impQR(H, V, todos) { if (!H.qr) return; const cids = todos ? (H.racks ? H.racks().map(r => r[0]) : Object.keys(H.cabs)) : [V.cid];
  hojaImp(`<div class="qrs">${cids.map(cid => { const T = H.titulo(cid), c = H.cabs[cid] || {}; return `<div class="qr1">${qrSvg(H.qr(cid), 132)}<div><b>${esc(cid)}</b><span>${esc([...new Set([c.nombre, siteRack(H, cid)].filter(Boolean))].join(' · ') || T.s)}</span><small>Escaneá para ver qué hay conectado.<br>Pide usuario de Ondi.</small><em>ondi</em></div></div>`; }).join('')}</div>`, 'qr'); }

/* ---------- código QR (modo byte, corrección M, versiones 1 a 10): propio, sin librerías ---------- */
// devuelve la matriz de módulos (true = oscuro) o null si el texto no entra (más de 213 bytes)
function qrMat(txt) { const B = [...new TextEncoder().encode(txt)], TOT = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346], ECB = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  let v = 0; while (v < 10 && B.length > TOT[v] - ECB[v] * NB[v] - (v < 9 ? 2 : 3)) v++; if (v > 9) return null;
  const ver = v + 1, n = 17 + 4 * ver, D = TOT[v] - ECB[v] * NB[v], ec = ECB[v], nb = NB[v], bits = [], put = (x, k) => { for (let i = k - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
  put(4, 4); put(B.length, ver < 10 ? 8 : 16); B.forEach(b => put(b, 8)); put(0, Math.min(4, D * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0)); for (let k = 0; cw.length < D; k++) cw.push(k % 2 ? 0x11 : 0xEC);
  // Reed-Solomon sobre GF(256)
  const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11D : 0); } const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
  let gen = [1]; for (let i = 0; i < ec; i++) { const g = Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const rs = d => { const r = Array(ec).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); for (let j = 0; j < ec; j++) r[j] ^= mul(gen[j + 1], f); } return r; };
  const corto = Math.floor(D / nb), nCortos = nb - D % nb, blq = []; for (let b = 0, p = 0; b < nb; b++) { const l = corto + (b < nCortos ? 0 : 1), d = cw.slice(p, p + l); p += l; blq.push([d, rs(d)]); }
  const fin = []; for (let i = 0; i <= corto; i++) for (const [d] of blq) if (i < d.length) fin.push(d[i]); for (let i = 0; i < ec; i++) for (const [, e] of blq) fin.push(e[i]);
  // módulos fijos: buscadores, sincronismo, alineación, formato y versión
  const M = Array.from({ length: n }, () => Array(n).fill(false)), F = Array.from({ length: n }, () => Array(n).fill(false)), set = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = !!d; F[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  const AL = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]][v];
  for (const ay of AL) for (const ax of AL) { if ((ax === 6 && ay === 6) || (ax === 6 && ay === n - 7) || (ax === n - 7 && ay === 6)) continue; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
  const formato = m => { let r = m; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537; const b = (m << 10 | r) ^ 0x5412, g = i => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); };
  formato(0);
  if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1F25; const b = ver << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3), d = (b >>> i) & 1; set(a, c, d); set(c, a, d); } }
  // datos en zigzag, de abajo a la derecha hacia arriba
  for (let right = n - 1, i = 0; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert;
      if (!F[y][x] && i < fin.length * 8) { M[y][x] = ((fin[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
  // máscara: la que deja menos rachas, bloques y desbalance
  const MK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const enmascarar = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MK[m](x, y) === 0) M[y][x] = !M[y][x]; };
  const pena = () => { let p = 0, osc = 0; for (let y = 0; y < n; y++) { for (let k = 0; k < 2; k++) { let run = 1; for (let x = 1; x < n; x++) { const a = k ? M[x][y] : M[y][x], b = k ? M[x - 1][y] : M[y][x - 1]; if (a === b) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (let x = 0; x < n; x++) { if (M[y][x]) osc++; if (x < n - 1 && y < n - 1 && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) p += 3; } }
    return p + Math.floor(Math.abs(osc * 20 - n * n * 10) / (n * n)) * 10; };
  let mejor = 0, min = Infinity; for (let m = 0; m < 8; m++) { enmascarar(m); formato(m); const p = pena(); if (p < min) { min = p; mejor = m; } enmascarar(m); }
  enmascarar(mejor); formato(mejor); return M; }
// dibujo vectorial: un solo trazo, con el margen blanco que pide la norma (4 módulos)
function qrSvg(txt, lado) { const M = qrMat(txt); if (!M) return ''; const n = M.length; let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (M[y][x]) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" width="${lado || 160}" height="${lado || 160}" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; }
/* ---------- pantalla ---------- */
const IC = { eti: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9z"/><circle cx="8" cy="8" r="1.4"/></svg>', qr: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v2M14 20h2M19 19h1v1"/></svg>', x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>', imp: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z"/></svg>', csv: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16"/></svg>' };
// deshacer y rehacer: cada guardado deja la foto de cómo estaba todo (racks, gabinetes y fibras del cliente); hasta 80 pasos, mientras la documentación esté abierta
const HIST = new WeakMap(), foto = H => JSON.stringify({ c: H.cabs, f: H.fibs || null });
const hist = H => { let D = HIST.get(H.cabs); if (!D) HIST.set(H.cabs, D = { base: foto(H), und: [], reh: [] }); return D; };
function guarda(H) { const D = hist(H), f = foto(H); if (f !== D.base) { D.und.push(D.base); if (D.und.length > 80) D.und.shift(); D.reh = []; D.base = f; } H.guardar(); }
function volver(el, H, V, re) { if (!H.editar()) return; const D = hist(H), A = re ? D.reh : D.und, B = re ? D.und : D.reh; if (!A.length) { H.aviso(re ? 'No hay nada para rehacer' : 'No hay nada para deshacer'); return; }
  B.push(foto(H)); const prev = A.pop(), o = JSON.parse(prev); for (const k of Object.keys(H.cabs)) delete H.cabs[k]; Object.assign(H.cabs, o.c);
  if (Array.isArray(H.fibs) && Array.isArray(o.f)) H.fibs.splice(0, H.fibs.length, ...o.f);
  D.base = prev; H.guardar(); V.sel = null; V.linking = false; V.more = false; if (!H.cabs[V.cid]) V.cid = Object.keys(H.cabs)[0]; V._mismo = true; pintar(el, H, V); H.aviso(re ? 'Listo: rehice el cambio' : 'Listo: deshice el último cambio'); }
let ACTIVO = null;
// teclas al relevar: Enter = lo que propone, N = sin patch cord, Retroceso = atrás, Esc = terminar
document.addEventListener('keydown', e => { const A = ACTIVO; if (!A || !A.V || !(A.V.rel || A.V.relE) || e.metaKey || e.ctrlKey || e.altKey || !A.el.isConnected) return; const t = e.target, enCampo = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName), mio = t && t.id === 'red-rdst';
  if (enCampo && !mio) return; const b = s => A.el.querySelector('.red-relb [data-r="' + s + '"]'), k = e.key, clic = x => { if (x && !x.disabled) { e.preventDefault(); e.stopPropagation(); x.click(); } };
  if (k === 'Enter') return clic(b('relsug') || b('relok') || b('relsig') || b('relesug') || b('releok') || b('relfin') || b('relefin') || b('rvnada') || b('rvsig') || b('rvprop') || (!b('rvsin') && b('rvfin'))); if (k === 'Escape') return clic(b('relfin') || b('relefin') || b('rvfin')); if (enCampo) return;
  if (k === 'n' || k === 'N') return clic(b('relno') || b('releno') || b('rvsin')); if (k === 'Backspace') return clic(b('relatr') || b('releatr') || b('rvatr')); }, true);
document.addEventListener('keydown', e => { if (!(e.metaKey || e.ctrlKey) || e.altKey) return; const k = e.key.toLowerCase(); if (k !== 'z' && k !== 'y') return;
  const A = ACTIVO; if (!A || !A.el.isConnected || !A.H.editar()) return; const t = e.target; if (t && (t.closest('input, textarea, select, [contenteditable="true"]'))) return; // en un campo de texto deshace lo escrito, como siempre
  e.preventDefault(); volver(A.el, A.H, A.V, k === 'y' || e.shiftKey); });
// el panel de la derecha se puede esconder para trabajar con el dibujo a todo el ancho; al tocar un equipo o una boca vuelve solo
const sinLado = V => { if (V.sinLado == null) V.sinLado = !!lsJ('ondi.red.sinlado', false); return V.sinLado && !V.sel && !V.linking && !V.ang; };
function pintar(el, H, V) { ACTIVO = { el, H, V }; hist(H); css(); if (H.modelos) registrar(H.modelos()); const c = H.cabs[V.cid]; if (!c) return; V.tab = V.tab || 'frente'; if (V.zoom == null) V.zoom = (el.clientWidth || innerWidth) < 700 ? 2 : 1; if (V.fitDe !== V.cid) { V.fitDe = V.cid; V.fit = c.cap > 12 && (el.clientWidth || innerWidth) >= 700; } el.__red = { H, V }; el.classList.add('red-on');
  if (c.dim && c.items.some(it => soloRack(it.type)) && H.editar()) { const fuera = c.items.filter(it => soloRack(it.type)); c.items = c.items.filter(it => !soloRack(it.type)); if (V.sel && fuera.some(it => it.iid === V.sel[0])) V.sel = null;
    H.aviso('Saqué ' + (fuera.length === 1 ? 'el ' + nomIt(fuera[0]).toLowerCase() + ': en un gabinete no va' : fuera.length + ' piezas de rack: en un gabinete no van') + ', la placa es lisa.'); H.guardar(); hist(H).base = foto(H); } V.ang = el.clientWidth > 0 && el.clientWidth < 720; V.est = el.clientWidth > 0 && el.clientWidth < 520;
  if (!el.__redOn) { el.__redOn = 1; el.addEventListener('pointermove', ctMove); el.addEventListener('pointerleave', ctOff); el.addEventListener('pointerdown', ctOff); for (const t of ['click', 'change', 'input', 'submit']) el.addEventListener(t, e => evento(el, e), true); soltar(el); el.addEventListener('pointerdown', e => { if (!arrastrarCable(el, e)) arrastrar(el, e); });
    if (window.ResizeObserver) new ResizeObserver(() => { const r = el.firstElementChild; if (r && r.classList.contains('red')) { r.classList.toggle('angosto', el.clientWidth > 0 && el.clientWidth < 720); r.classList.toggle('estrecho', el.clientWidth > 0 && el.clientWidth < 520); } }).observe(el); }
  const T = H.titulo(V.cid), racks = H.racks ? H.racks() : Object.keys(H.cabs).map(k => [k, k]), nC = filas(H, V.todos ? Object.keys(H.cabs) : [V.cid]).length, nF = fibsDe(H, V).length, rv = revisar(H, V.todos && V.tab === 'rev' ? Object.keys(H.cabs) : [V.cid]), sc = el.querySelector('.red-fr'), keep = sc ? [sc.scrollLeft, sc.scrollTop] : null, sl = el.querySelector('.red-lado'), keepL = sl ? sl.scrollTop : 0;
  el.innerHTML = `<div class="red${(V.rel || V.relE) && H.editar() && V.tab === 'frente' ? ' relevando' : ''}${V.fit && V.tab === 'frente' ? ' fitm' : ''}${V.ang ? ' angosto' : ''}${V.est ? ' estrecho' : ''}"><div class="red-top"><div class="red-tt">${H.antes ? H.antes(V.cid) : ''}<div class="red-eb">Documentación de conexiones</div><h3><span>${esc(c.nombre && c.nombre.trim().toLowerCase() !== String(V.cid).toLowerCase() ? V.cid + ' · ' + c.nombre : T.t)}</span>${H.editar() ? `<button class="red-pen" data-r="ren" data-v="rack" aria-label="Cambiar el nombre del rack"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg></button>` : ''}</h3>${racks.length > 1 ? `<span class="red-sw"><select data-r="rack" aria-label="Cambiar de rack">${racks.map(([k, t]) => opt(k, t, V.cid)).join('')}</select></span>` : ''}<div class="red-sub">${esc(T.s)}</div></div>
      <div class="red-tools">
        <span class="red-q"><input data-r="q" type="search" placeholder="Buscar cable, equipo o boca" value="${esc(V.q || '')}" aria-label="Buscar en todos los racks"><span class="red-res">${buscar(H, V)}</span></span>
        ${H.editar() ? (() => { const D = hist(H), mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent); return `<span class="red-hz" role="group" aria-label="Deshacer y rehacer"><button class="red-b ico" data-r="undo" title="Deshacer (${mac ? '⌘Z' : 'Ctrl+Z'})" aria-label="Deshacer"${D.und.length ? '' : ' disabled'}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span class="red-bl">Deshacer</span></button><button class="red-b ico" data-r="redo" title="Rehacer (${mac ? '⇧⌘Z' : 'Ctrl+Y'})" aria-label="Rehacer"${D.reh.length ? '' : ' disabled'}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg><span class="red-bl">Rehacer</span></button></span>`; })() : ''}${H.acciones ? H.acciones(V.cid) : ''}<span class="red-more"><button class="red-b red-opc" data-r="more" aria-label="Opciones: imprimir, planilla, etiquetas y QR" aria-haspopup="menu" aria-expanded="${!!V.more}">Opciones<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>${V.more ? `<div class="red-menu" role="menu"><button data-r="imp" role="menuitem">${IC.imp}Imprimir o guardar en PDF</button><button data-r="csv" role="menuitem">${IC.csv}Bajar la planilla (Excel)</button><button data-r="etq" role="menuitem">${IC.eti}Imprimir las etiquetas de los cables</button><button data-r="etqcsv" role="menuitem">${IC.csv}Bajar las etiquetas (para la rotuladora)</button>${H.qr ? `<button data-r="qr" role="menuitem">${IC.qr}Imprimir el QR de este rack</button>${racks.length > 1 ? `<button data-r="qr" data-v="*" role="menuitem">${IC.qr}Imprimir el QR de todos los racks</button>` : ''}` : ''}${(H.menu ? H.menu(V.cid) : []).map(([v, t]) => `<button data-r="acc" data-v="${v}" role="menuitem">${t}</button>`).join('')}</div>` : ''}</span><button class="red-x" data-r="cerrar" aria-label="Cerrar">${IC.x}</button></div></div>
    <div class="red-tabs"><button data-r="tab" data-v="frente" class="${V.tab === 'frente' ? 'on' : ''}">Frente</button><button data-r="tab" data-v="cables" class="${V.tab === 'cables' ? 'on' : ''}">Cables <i>${nC}</i></button><button data-r="tab" data-v="fibras" class="${V.tab === 'fibras' ? 'on' : ''}">Fibras <i>${nF}</i></button><button data-r="tab" data-v="enlaces" class="${V.tab === 'enlaces' ? 'on' : ''}">Enlaces <i>${enlacesDe(H).filter(e => V.todos || e.a.cid === V.cid || e.b.cid === V.cid).length}</i></button>${H.campo ? `<button data-r="tab" data-v="equipos" class="${V.tab === 'equipos' ? 'on' : ''}">Equipos <i>${campoL(H).length}</i></button>` : ''}<button data-r="tab" data-v="rev" class="${V.tab === 'rev' ? 'on' : ''}">Revisión <i class="${rv.crit ? 'crit' : rv.warn ? 'warn' : rv.falta ? '' : 'ok'}">${rv.crit + rv.warn || (rv.falta ? rv.falta : '✓')}</i></button>
      ${V.tab === 'frente' || V.tab === 'equipos' ? '' : `<button data-r="todos" class="red-chk ${V.todos ? 'on' : ''}">Todos los racks</button>`}</div>
    ${V.tab === 'frente' && V.rv && H.editar() && RV(H) ? `<div class="red-body uno rv">${RV(H).vista(H, V)}</div>` : V.tab === 'frente' ? `<div class="red-body${sinLado(V) ? ' sinlado' : ''}"><div class="red-frw"><div class="red-fr${V.fit ? ' fit' : ''}">${frente(H, V)}</div>${relBarra(H, V)}${relEBarra(H, V)}${(H.cabs[V.cid] || {}).dim ? `<div class="red-ladop" role="group" aria-label="Qué se ve del gabinete"><button data-r="gv" data-v="placa" class="${V.gv !== 'todo' ? 'on' : ''}" aria-pressed="${V.gv !== 'todo'}">Placa</button><button data-r="gv" data-v="todo" class="${V.gv === 'todo' ? 'on' : ''}" aria-pressed="${V.gv === 'todo'}">Paredes</button>${H.ver3d || H.ver3dMaq ? `<button data-r="v3d" title="Ver en 3D, en la maqueta, con la puerta abierta"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>Ver en 3D</button>` : ''}${H.editar() ? `<button data-r="iradd" class="red-iradd" title="Ir a la lista para agregar equipos">+ Agregar equipo</button>` : ''}</div>` : `<div class="red-ladop" role="group" aria-label="Qué lado del rack se ve"><button data-r="cara" data-v="f" class="${V.cara !== 't' ? 'on' : ''}" aria-pressed="${V.cara !== 't'}">Frente</button><button data-r="cara" data-v="t" class="${V.cara === 't' ? 'on' : ''}" aria-pressed="${V.cara === 't'}">Atrás</button>${H.ver3d || H.ver3dMaq ? `<button data-r="v3d" title="Ver en 3D, en la maqueta, con la puerta abierta"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>Ver en 3D</button>` : ''}${H.editar() ? `<button data-r="iradd" class="red-iradd" title="Ir a la lista para agregar equipos">+ Agregar equipo</button>` : ''}${H.editar() && !V.rel && c.items.some(esPP) && c.items.some(relDestino) ? `<button data-r="relya" class="red-relya" title="Relevar las conexiones boca por boca">Relevar</button>` : ''}</div>`}<div class="red-z" role="group" aria-label="Tamaño del dibujo"><button data-r="zoom" data-v="-0.3" aria-label="Alejar" title="Alejar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg></button><button data-r="zoom" data-v="0.3" aria-label="Acercar" title="Acercar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg></button><button data-r="fit" class="${V.fit ? 'on' : ''}" aria-pressed="${!!V.fit}" aria-label="Ver el rack entero" title="Ver el rack entero"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/></svg></button></div></div><div class="red-lado">${!V.sel && !V.ang ? `<button class="red-lx" data-r="lado" title="Esconder este panel: el dibujo queda a todo el ancho">Esconder<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>` : ''}${lado(H, V)}</div></div>` : `<div class="red-body uno"><div class="red-doc">${V.tab === 'cables' ? `<div class="red-mm red-cv">${[['todo', 'Todos los cables'], ['pp', 'Por patchera'], ['sw', 'Por switch']].map(([k, t]) => `<button data-r="cv" data-v="${k}" class="${(V.cv || 'todo') === k ? 'on' : ''}">${t}</button>`).join('')}</div>` + (V.cv === 'pp' ? planilla(H, V, 'pp') : V.cv === 'sw' ? planilla(H, V, 'sw') : tablaCables(H, V)) : V.tab === 'equipos' ? tablaEquipos(H, V) : V.tab === 'enlaces' ? mapaRed(H, V) + tablaEnlaces(H, V) : V.tab === 'rev' ? tablaRevision(H, V) : tablaFibras(H, V)}</div></div>`}</div>`;
  bloques(el, V); chispas(el, H, V);
  if (keep) { const s2 = el.querySelector('.red-fr'); if (s2) { s2.scrollLeft = keep[0]; s2.scrollTop = keep[1]; } }
  if (V.relE && V.tab === 'frente') { const C = relECur(c, V); if (C && !C.fin) { const g = el.querySelector(`[data-it="${C.eq.iid}"]`); if (g) g.classList.add('r-releq'); if (C.sug) { const t = el.querySelector(`[data-rp="${C.sug[0]}:${C.sug[1]}"]`); if (t) t.classList.add('r-sug'); } } }
  if ((V.rel || V.relE) && V._relVer) { V._relVer = false; relMostrar(el); }
  V._relFoco = false; const l2 = el.querySelector('.red-lado'); if (l2 && V._mismo) l2.scrollTop = keepL; V._mismo = false; }

const BLQK = 'ondi.red.bloques';
const blqLeer = () => { try { return JSON.parse(localStorage.getItem(BLQK) || '{}') || {}; } catch (e) { return {}; } };
const blqGuardar = o => { try { localStorage.setItem(BLQK, JSON.stringify(o)); } catch (e) {} };
const blqClave = t => t.split('·')[0].trim().toLowerCase().replace(/\s+(adelante|atrás)$/, '');
function blqResumen(b) { const out = [];
  for (const x of b.querySelectorAll('input, select')) { if (out.length >= 4) break; if (x.type === 'search' || x.type === 'hidden' || x.id === 'red-tipo') continue;
    const v = x.tagName === 'SELECT' ? (x.value ? (x.selectedOptions[0] || {}).textContent : '') : x.value; if (v && String(v).trim()) out.push(String(v).trim()); }
  return out.join(' · '); }
function bloques(el, V) { const L = el.querySelector('.red-lado'); if (!L) return; const C = V.cerr || (V.cerr = blqLeer()); let body = null;
  for (const n of [...L.children]) {
    if (n.classList.contains('red-sec')) { const t = n.textContent.trim(), k = blqClave(t), sec = document.createElement('section'); sec.className = 'red-blq';
      sec.innerHTML = `<button type="button" class="red-blqh" data-r="blq" data-v="${esc(k)}"><span class="red-blqt">${esc(t)}</span><span class="red-blqr"></span><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="red-blqc"></div>`;
      body = sec.lastChild; n.replaceWith(sec); continue; }
    if (body) body.appendChild(n); }
  for (const sec of L.querySelectorAll('.red-blq')) { const h = sec.firstChild, k = h.dataset.v, b = sec.lastChild, res = blqResumen(b);
    // los datos del rack ya cargados arrancan cerrados; lo demás abierto hasta que lo cierres
    const cerrado = k in C ? C[k] : (/^datos del/.test(k) && !!res);
    sec.classList.toggle('cerr', cerrado); h.setAttribute('aria-expanded', String(!cerrado)); b.hidden = cerrado; h.querySelector('.red-blqr').textContent = cerrado ? res : ''; } }
function evento(el, e) { const { H, V } = el.__red, t = e.target, c = H.cabs[V.cid]; if (e.type === 'click' && t.closest && t.closest('.cpk-b')) return; // el botón propio de las listas (elegir.js) se abre con su propio clic: no se le corta el paso
  e.stopPropagation(); if (!c) return;
  if (e.type === 'click' && V.more && !t.closest('.red-more')) { V.more = false; const m = el.querySelector('.red-menu'); if (m) m.remove(); }
  const R = () => pintar(el, H, V), G = () => { guarda(H); V._mismo = true; R(); };
  if (e.type === 'submit') { const f = t.closest('form[data-f]'); if (f && RV(H)) RV(H).envio(el, e, f); return; } if (e.type !== 'click' && V.rv && RV(H) && /^rv/.test(t.dataset.r || '')) return RV(H).cambio(el, e, t);
  if (e.type === 'input') { if (t.dataset.r === 'q') { V.q = t.value; const r = el.querySelector('.red-res'); if (r) r.innerHTML = buscar(H, V); }
    if (t.dataset.r === 'cq') { V.cq = t.value; const r = el.querySelector('.red-cres'), ad = el.querySelector('.red-add'); if (ad) ad.classList.toggle('busca', !!V.cq); if (r) r.innerHTML = compLista(V.cq ? compBusca(V.cq, !!c.dim) : galCats(V, !!c.dim).L, !!c.dim); return; }
    if (t.dataset.r === 'mq') { V.mq = t.value; const r = el.querySelector('.red-mres'); const rt = !!(r && r.dataset.rt); if (r) r.innerHTML = modLista(modBusca(V.mq, V.mm, rt), r.dataset.mr, r.dataset.cur); for (const c of el.querySelectorAll('.red-mp2 .red-chips button')) { const i = c.querySelector('i'); if (i) i.textContent = modBusca(V.mq, c.dataset.v, rt).length; } } return; }
  if (e.type === 'change' && t.dataset.r === 'mapasub' && t.files && t.files[0] && H.editar()) { const f = t.files[0]; t.value = '';
    (async () => { let hojas; try { hojas = /\.xlsx$/i.test(f.name) || /spreadsheetml/.test(f.type) ? await relLibro(await f.arrayBuffer()) : [{ n: f.name, rows: relCsv(await f.text()), m: [] }]; } catch (er) { H.aviso(/\.xls$/i.test(f.name) ? 'Es un Excel viejo (.xls): guardalo como .xlsx' : 'No pude leer la planilla: guardala como .xlsx'); return; }
      const L = mapaLeer(hojas); if (!L.length) { H.aviso('No encontré patcheras (columnas «Equipo» y «Conectado») ni el frente del rack en esa planilla'); return; }
      V.mapa = { f: f.name, hojas: L, i: 0 }; V.mapaR = null; R(); })(); return; }
  if (e.type === 'change' && t.dataset.r === 'mapahoja' && V.mapa) { V.mapa.i = +t.value || 0; R(); return; }
  if (e.type === 'change' && t.dataset.r === 'relsub' && t.files && t.files[0] && H.editar()) { const f = t.files[0], c = H.cabs[V.cid]; t.value = '';
    (async () => { let rows; try { rows = /\.xlsx$/i.test(f.name) || /spreadsheetml/.test(f.type) ? await relXlsx(await f.arrayBuffer()) : relCsv(await f.text()); } catch (er) { H.aviso(/\.xls$/i.test(f.name) ? 'Es un Excel viejo (.xls): guardalo como .xlsx o CSV' : 'No pude leer la planilla: guardala como .xlsx o CSV'); return; }
      const r = relFilas(H, c, rows, (el.querySelector('#red-rpp2') || {}).value, (el.querySelector('#red-rsw2') || {}).value);
      H.aviso(r.n ? r.n + ' conexiones cargadas' + (r.mal.length ? '. No pude con ' + r.mal.length + ': ' + r.mal.slice(0, 3).join('; ') : '') : r.mal.length ? r.mal.slice(0, 3).join('; ') : 'La planilla no trae puertos para conectar'); if (r.n) G(); })(); return; }
  if (e.type === 'change') { const k = t.dataset.r; if (k === 'rack') { V.cid = t.value; V.sel = null; V.linking = false; V.rel = null; V.relE = null; if (H.abrir) H.abrir(V.cid); R(); return; }
    if (k !== 'set' || !H.editar()) return; if (t.dataset.o === 'ent' && !t.closest('.red-pent')) { (V.ent = V.ent || {})[t.dataset.k] = t.value.trim(); V._mismo = true; R(); return; } aplicar(H, V, t.dataset.o, t.dataset.k, t.value.trim(), t.dataset.id); G(); return; }
  const a = t.closest('[data-r]'), p = t.closest('[data-rp]'), it = t.closest('[data-it]');
  if (a && !/^(INPUT|SELECT)$/.test(a.tagName)) { const k = a.dataset.r, v = a.dataset.v || ''; e.preventDefault();
    if (k === 'blq') { const sec = a.closest('.red-blq'), b = sec && sec.lastChild, C = V.cerr || (V.cerr = blqLeer()), ab = b.hidden; C[v] = !ab; blqGuardar(C);
      sec.classList.toggle('cerr', !ab); a.setAttribute('aria-expanded', String(ab)); b.hidden = !ab; a.querySelector('.red-blqr').textContent = ab ? '' : blqResumen(b); return; }
    if (k === 'caja' && H.caja) return H.caja(v);
    if (k === 'cerrar') return H.cerrar(); if (k === 'tab') { V.tab = v; return R(); } if (k === 'ir') return H.ir(v); if (k === 'csv') return bajar(H, V); if (k === 'imp') return imprimir(H, V); if (k === 'etq') return impEtiq(H, V); if (k === 'qr') return impQR(H, V, v === '*');
    if (k === 'etqcsv') { const E = etiq(H, V); if (!E.length) return H.aviso('No hay cables con etiqueta' + (V.todos ? '' : ' en este rack')); return csv('etiquetas-' + (V.todos ? 'todos-los-racks' : V.cid) + '.csv', [['Etiqueta', 'Punta del rack', 'Punta del equipo'], ...E.map(e => [e.et, e.a, e.b || e.x || ''])]); }
    if (k === 'plan') { const [m, cid] = v.split(':'); if (!H.cabs[cid]) return; V.cid = cid; V.sel = null; V.todos = false; V.tab = m === 'fib' ? 'fibras' : 'cables'; if (m === 'plan') V.cv = H.cabs[cid].items.some(esPP) ? 'pp' : 'sw'; if (H.abrir) H.abrir(cid); return R(); } if (k === 'todos') { V.todos = !V.todos; return R(); }
    if (k === 'more') { V.more = !V.more; V._mismo = true; return R(); }
    if (k === 'z0ver') { e.preventDefault(); V.sel = [v]; V.cara = 't'; return R(); }
    if (k === 'z0add' && H.editar()) { const cc = H.cabs[V.cid]; if (!cc || cc.dim) return; const L = cc.pdu0 = Array.isArray(cc.pdu0) ? cc.pdu0 : []; let n = 1; while (itemDe(cc, 'pdu0-' + n)) n++;
      const z = { iid: 'pdu0-' + n, type: 'pdu0u', lado: v === 'der' ? 'der' : 'izq', tom: 24, name: 'PDU ' + String.fromCharCode(64 + Math.min(26, L.length + 1)) }; L.push(z); V.sel = [z.iid]; V.cara = 't'; return G(); }
    if (k === 'z0rm' && H.editar()) { const cc = H.cabs[V.cid], iid = V.sel && V.sel[0]; if (!cc || !iid) return; if (a.dataset.ok !== '1') { a.dataset.ok = '1'; a.textContent = '¿Seguro? Tocá de nuevo'; return; }
      cc.pdu0 = Z0(cc).filter(z => z.iid !== iid); if (!cc.pdu0.length) delete cc.pdu0; delete cc.ports[iid]; V.sel = null; return G(); }
    if (k === 'undo' || k === 'redo') return volver(el, H, V, k === 'redo');
    if (k === 'entrar' || k === 'desent') { const cc = H.cabs[V.cid], it2 = itemDe(cc, V.sel && V.sel[0]); if (!it2 || !H.editar()) return;
      if (k === 'entrar') { const r = entrar(H, V, cc, it2); if (typeof r === 'string') return H.aviso(r); V.ent = { iid: it2.iid }; H.aviso(r.ok); return G(); }
      const [id, p0, n] = v.split('|'), PS = puertos(it2.type, it2).filter(p => p.k === 'fo'), i0 = PS.findIndex(p => p.id === p0); if (i0 < 0) return;
      PS.slice(i0, i0 + +n).forEach(p => { const q = pd(cc, it2.iid, p.id); if (q.fib && q.fib[0] === id) delete q.fib; }); H.aviso('Saqué ' + id + ' de esos conectores'); return G(); }
    if (k === 'v3d') { if (H.ver3dMaq && H.ver3dMaq(V.cid)) return; const d = gab3d(H, V.cid); if (!d) return H.aviso('Para verlo en 3D, ubicalo primero en la maqueta.'); if (!H.ver3d) return; return H.ver3d(d, { elegir: iid => { V.sel = [iid]; V.gv = (() => { const x = (H.cabs[V.cid].items || []).find(o => o.iid === iid); return x && caraDe(x) !== 'placa' ? 'todo' : V.gv; })(); V._mismo = true; pintar(el, H, V); } }); }
    if (k === 'cv') { V.cv = v; return R(); }
    if (k === 'mm') { V.mm = v; V._mismo = true; R(); const q = el.querySelector('[data-r="mq"]'); if (q) q.focus(); return; }
    if (k === 'nq2') { const t = (el.querySelector('#red-nqt2') || {}).value || 'otro', n = Math.max(1, Math.min(50, +((el.querySelector('#red-nqn') || {}).value) || 1)), marca = ((el.querySelector('#red-nqm') || {}).value || '').trim(), lugar = ((el.querySelector('#red-nql') || {}).value || '').trim();
      V.nqt = t; V.nqm = marca; V.nql = lugar; const hechos = [], st = siteRack(H, V.cid); for (let i = 0; i < n; i++) { const x = nuevoCampo(H, t); if (marca) x.marca = marca; if (lugar) x.lugar = lugar; if (st) x.site = st; hechos.push(x.id); }
      H.aviso(n === 1 ? `${hechos[0]} generado. Elegí su boca en la tabla.` : `Generé ${n}: ${hechos[0]} a ${hechos[n - 1]}. Elegí la boca de cada uno en la tabla.`); return G(); }
    if (k === 'nmod') { V.nmod = !V.nmod; return R(); }
    if (k === 'plant') { const P = PLANT.find(x => x[0] === v); if (!P) return; const nv = ponerPlant(c, P[2]); if (!nv) { H.aviso('No entra: libere lugar en el rack o elija otra plantilla.'); return; } H.aviso(P[1] + ' armado: ' + nv.length + ' equipos, sin cables. Los patch cords se ponen boca por boca o desde la planilla.'); return G(); }
    if (k === 'relini' && H.editar()) { const no = relEmpezar(c, V, (el.querySelector('#red-rpp') || {}).value, parseInt((el.querySelector('#red-rdes') || {}).value, 10) || 1); if (no) return H.aviso(no); V._relFoco = true; V._mismo = true; return R(); }
    if (k === 'releini' && H.editar()) { const no = relEEmpezar(c, V); if (no) return H.aviso(no); V.tab = 'frente'; V._mismo = true; return R(); }
    if (V.relE && /^rele(sug|ok|no|atr|fin|dos)$/.test(k)) { const C = relECur(c, V);
      if (k === 'relefin') { const n = V.relE.n || 0; V.relE = null; H.aviso(n ? 'Listo: ' + n + ' tomas anotadas' : 'Listo'); V._mismo = true; return R(); }
      if (k === 'reledos') { V.relE.dos = !V.relE.dos; V._mismo = true; return R(); }
      if (k === 'releatr') { const st = V.relE.hist.pop(); if (!st) return; c.ports = JSON.parse(st.ports); V.relE.i = st.i; V.relE.pdu = st.pdu; V.relE.j = st.j; V._relVer = true; return G(); }
      if (!C || C.fin) return;
      if (k === 'relesug' && C.sug) { const no = relEEnchufar(c, V, C.sug[0], C.sug[1]); if (no) H.aviso(no); }
      else if (k === 'releok' || k === 'releno') { V.relE.hist.push({ i: V.relE.i, ports: JSON.stringify(c.ports), pdu: V.relE.pdu, j: V.relE.j }); if (k === 'releno') for (const [z, t] of C.ya) delete pd(c, z.iid, t, true).pw; V.relE.i++; V.relE.dos = false; }
      else return; V._relVer = true; return G(); }
    if (k === 'simcae' && H.simular && V.sel) { H.simular(V.cid, V.sel[0]); return; }
    if (/^rv/.test(k) && RV(H)) return RV(H).evento(el, e, a);
    if (k === 'relya' && H.editar() && RV(H) && v !== 'mano') { V.rv = { m: '' }; V.tab = 'frente'; V.rel = null; return R(); }
    if (k === 'relya' && H.editar()) { const pps = c.items.filter(esPP), libre = o => relPs(o).findIndex(q => !lk(c, o.iid, q.id)), pp = pps.find(o => libre(o) >= 0 && relPs(o)[0].k === 'rj') || pps.find(o => libre(o) >= 0) || pps[0]; if (!pp) return;
      const no = relEmpezar(c, V, pp.iid, Math.max(0, libre(pp)) + 1); if (no) return H.aviso(no); V.tab = 'frente'; V._relVer = true; V._mismo = true; return R(); }
    if (k === 'relaqui' && H.editar() && V.sel) { const no = relEmpezar(c, V, V.sel[0], relPs(itemDe(c, V.sel[0]) || { type: '' }).findIndex(q => q.id === V.sel[1]) + 1); if (no) return H.aviso(no); V._relFoco = true; V._mismo = true; return R(); }
    if (V.rel && /^rel(sug|ok|no|atr|fin|sig)$/.test(k)) { const C = relCur(c, V), dest = (el.querySelector('#red-rdst') || {}).value;
      if (k === 'relfin') { const n = V.rel.n || 0; V.rel = null; H.aviso(n ? 'Listo: ' + n + ' patch cords anotados' : 'Listo'); V._mismo = true; return R(); }
      if (k === 'relatr') { if (relAtras(c, V)) { V._relVer = true; V._relFoco = true; return G(); } return; }
      if (k === 'relsig') { relEmpezar(c, V, v, 1); const pp = itemDe(c, v); if (pp) { const i = relPs(pp).findIndex(q => !lk(c, v, q.id)); V.rel.i = Math.max(0, i); } V._relFoco = true; V._mismo = true; return R(); }
      if (!C || C.fin) return;
      if (k === 'relsug' && C.sug) { const no = relConectar(H, c, V, C.sug, dest); if (no) return H.aviso(no); }
      else if (k === 'relok') { const l0 = lk(c, C.pp.iid, C.q.id); relSaltar(H, c, V, false, dest); if (l0 && l0[2] && l0[2].sc) c.links = c.links.map(l => l === l0 ? confirmado(l) : l); const o = C.o && itemDe(c, C.o[0]); if (o && !esPP(o)) { V.rel.sw = o.iid; V.rel.j = relSwPs(o, C.med).findIndex(x => x.id === C.o[1]) + 1; } }
      else if (k === 'relno') relSaltar(H, c, V, true, dest);
      else return;
      V._relVer = true; V._relFoco = true; return G(); }
    if (k === 'scok' && V.sel && H.editar()) { const l0 = lk(c, V.sel[0], V.sel[1]); c.links = c.links.map(l => l === l0 ? confirmado(l) : l); V._mismo = true; return G(); }
    if (k === 'relbaj') { relPlanillaBajar(c, V.cid); return; }
    if (k === 'mapano') { V.mapa = null; V.mapaR = null; R(); return; }
    if (k === 'mapaok' && V.mapa && H.editar()) { const X = V.mapa.hojas[V.mapa.i] || V.mapa.hojas[0], r = mapaAplicar(H, c, X); V.mapa = null; V.mapaR = r; snd(r.eq || r.n ? 'listo' : 'no');
      H.aviso([r.cap ? `El rack quedó de ${r.cap} U` : '', r.eq ? r.eq + ' equipos puestos' : '', r.n ? r.n + ' patch cords' : ''].filter(Boolean).join(', ') || 'No había nada nuevo para cargar'); G(); return; }
    if (k === 'relpeg' && H.editar()) { const r = relPegar(c, (el.querySelector('#red-rpp2') || {}).value, (el.querySelector('#red-rsw2') || {}).value, (el.querySelector('#red-rpeg') || {}).value);
      H.aviso(r.n ? r.n + ' patch cords cargados' + (r.mal.length ? '. No pude con ' + r.mal.length + ': ' + r.mal.slice(0, 3).join('; ') : '') : r.mal.length ? r.mal.slice(0, 3).join('; ') : 'No encontré filas con boca y puerto'); return r.n ? G() : undefined; }
    if (k === 'numerar') { const iid = (el.querySelector('#red-np') || {}).value, pre = ((el.querySelector('#red-npre') || {}).value || '').trim(), d = parseInt((el.querySelector('#red-ndes') || {}).value, 10) || 1, n = numerar(c, iid, pre, d); H.aviso(n ? n + ' bocas numeradas' : 'Elegí una patchera'); return n ? G() : undefined; }
    if (k === 'pegar') { const iid = (el.querySelector('#red-pp') || {}).value, n = pegar(c, iid, (el.querySelector('#red-pegar') || {}).value, campoL(H).concat(mqDevs(H))); H.aviso(n ? n + (c.dim ? ' cables cargados' : ' bocas cargadas') : 'No encontré filas con número de ' + (c.dim ? 'puerto' : 'boca')); return n ? G() : undefined; }
    if (k === 'mcrear' && H.modelos) { const f = {}; el.querySelectorAll('[data-r="fm"]').forEach(x => { f[x.dataset.k] = x.value; }); V.fm = f; const rj = Math.max(0, Math.min(96, Math.round(+f.rj || 0))), sfp = Math.max(0, Math.min(48, Math.round(+f.sfp || 0)));
      if (!rj && !sfp) return H.aviso('Poné al menos un puerto de cobre o de fibra'); const Lm = H.modelos(); let n = 1; while (Lm.some(m => m.id === 'm' + n)) n++; const base = MBASE[f.base] ? f.base : 'sw';
      const m = { id: 'm' + n, base, n: (f.n || '').trim() || MBASE[base] + ' ' + (rj ? rj + ' cobre' : '') + (rj && sfp ? ' + ' : '') + (sfp ? sfp + ' fibra' : ''), marca: (f.marca || '').trim(), rj, poe: Math.min(rj, Math.max(0, Math.round(+f.poe || 0))), sfp, U: Math.max(1, Math.min(4, +f.U || 1)) };
      Lm.push(m); registrar(Lm); V.nmod = false; V.fm = null; poner(H, V, 'u-' + m.id, 0); return G(); }
    if (k === 'nq') { const t = (el.querySelector('#red-nqt') || {}).value || 'otro'; V.nqt = t; const x = nuevoCampo(H, t), st = siteRack(H, V.cid); if (st) x.site = st;
      if (V.sel && V.sel[1]) { const [i2, p2] = V.sel, it2 = itemDe(H.cabs[V.cid], i2); pd(H.cabs[V.cid], i2, p2, true).dev = x.id; H.aviso(`${x.id} (${tcNom(x)}) conectado a ${it2 ? nomP(it2, p2) : 'la boca'}. Ponele nombre y lugar.`); } else H.aviso(`${x.id} agregado. Conectalo desde la boca de la patchera.`); return G(); }
    if (k === 'eqs') { V.eqs = v; return R(); }
    if (k === 'cqx') { if (a.dataset.ok !== '1') { a.dataset.ok = '1'; a.textContent = '¿Seguro?'; return; } const L = campoL(H), i = L.findIndex(x => x.id === v); if (i >= 0) L.splice(i, 1);
      for (const cid in H.cabs) { const c2 = H.cabs[cid]; for (const i2 in c2.ports) for (const p2 in c2.ports[i2]) if (c2.ports[i2][p2].dev === v) delete c2.ports[i2][p2].dev; } H.aviso(v + ' borrado'); return G(); }
    if (k === 'cara') { V.cara = v === 't' ? 't' : 'f'; return R(); }
    if (k === 'gv') { V.gv = v === 'todo' ? 'todo' : 'placa'; return R(); }
    if (k === 'fit') { V.fit = !V.fit; return R(); }
    if (k === 'zoom') { if (V.fit) { V.fit = false; V.zoom = 1; } V.zoom = Math.max(1, Math.min(2.5, (V.zoom || 1) + (+v))); return R(); }
    if (k === 'acc') return H.accion && H.accion(v, a, el);
    if (k === 'ren') return renombrar(el, v);
    if (k === 'ver') { const [cid, iid, pid] = v.split('|'); if (!H.cabs[cid]) return; V.cid = cid; V.sel = pid ? [iid, pid] : iid ? [iid] : null; V.tab = 'frente'; V.linking = false; V.q = ''; if (H.abrir) H.abrir(cid); return R(); }
    if (!H.editar()) return; const [iid, pid] = V.sel || [];
    if (k === 'vlans') { const L = sinVlan(H, c, V.cid); for (const [i2, p2, t2] of L) pd(c, i2, p2, true).vlan = t2; H.aviso(L.length ? 'VLAN anotada en ' + L.length + (L.length === 1 ? ' puerto' : ' puertos') : 'No hay VLAN para anotar'); return L.length ? G() : undefined; }
    if (k === 'anotar') { const uno = (i2, p2) => { const it2 = itemDe(c, i2), s2 = it2 && p2 && sugerencia(H, c, V.cid, it2, p2); return s2 ? [{ it: it2, pid: p2, s: s2 }] : []; };
      const L = v === '*' ? sugerencias(H, c, V.cid).filter(x => !x.s.mov) : v ? uno(...v.split('|')) : uno(iid, pid); let n = 0; for (const x of L) if (anotar(H, x.s)) n++;
      H.aviso(n === 1 ? 'Anotado en ' + nomP(L[0].it, L[0].pid) + ': ' + L[0].s.txt : n ? n + ' bocas anotadas con lo que ve el switch' : 'No hay nada para anotar solo: lo que queda ya está anotado en otra boca'); return n ? G() : undefined; }
    if (k === 'mpx') { V.mpick = false; V.mq = ''; V._mismo = true; return R(); }
    if (k === 'mpick') { V.mpick = true; V._mismo = true; R(); const q = el.querySelector('[data-r="mq"]'); if (q) q.focus(); return; }
    if (k === 'fmid') { const F = fibDe(H, v), se = el.querySelector(`select[data-fmid="${v}"]`); if (!F || !H.cajas) return; const r = partir(H, F, se ? se.value : ''); if (!r) { H.aviso('Esa caja ya es una punta de esta fibra'); return; }
      H.aviso(`Caja ${r[0]} en el medio de ${F.id}. El tramo que sigue es ${r[1]} y los ${F.hilos} hilos pasan derecho. Para derivar, abrí la caja.`); return G(); }
    if (k === 'nfib') { let n = 1; while (H.fibs.some(f => f.id === 'FO-' + String(n).padStart(2, '0'))) n++; const id = 'FO-' + String(n).padStart(2, '0'); H.fibs.push({ id, from: V.cid, to: '', hilos: 12, tipo: 'os2', pts: [] }); V.tab = 'fibras'; H.aviso('Fibra ' + id + ' creada: completá hasta dónde llega y asigná los hilos a las bocas.'); return G(); }
    if (k === 'setm' && iid) { const item = itemDe(c, iid), K = CAT[v]; if (!item || !K) return; const quedan = new Set(puertos(v).map(x => x.id)); let fuera = 0;
      c.links = c.links.filter(l => { const ok = !((l[0][0] === iid && !quedan.has(l[0][1])) || (l[1][0] === iid && !quedan.has(l[1][1]))); if (!ok) fuera++; return ok; });
      if (c.ports[iid]) for (const q in c.ports[iid]) if (!quedan.has(q)) delete c.ports[iid][q];
      item.type = v; item.modelo = K.n; V.mpick = false; V.mq = ''; H.aviso(fuera ? `Modelo cambiado. Se quitaron ${fuera} patch cords de puertos que este modelo no tiene.` : 'Modelo: ' + K.n); return G(); }
    if (k === 'enlx') { quitaEnl(H, V.cid, V.sel[0], V.sel[1]); return G(); }
    if (k === 'link') { V.linking = true; V._mismo = true; return R(); } if (k === 'nolink') { V.linking = false; V._mismo = true; return R(); }
    if (k === 'unlink' && pid) { c.links = c.links.filter(l => l !== lk(c, iid, pid)); snd('saca'); return G(); }
    if (k === 'addc') { if (c.dim && soloRack(v)) { H.aviso(CAT[v].n + ': va atornillado a un rack. En un gabinete la placa es lisa.'); return; } if (poner(H, V, v, 0)) { usado(v); return G(); } return; }
    if (k === 'lado') { V.sinLado = !V.sinLado; lsP('ondi.red.sinlado', V.sinLado); V._mismo = true; return R(); }
    if (k === 'gcat') { V.cat = v; lsP('ondi.red.cat', v); V._mismo = true; return R(); }
    if (k === 'iradd') { if (V.sinLado) { V.sinLado = false; lsP('ondi.red.sinlado', false); V.sel = null; V._mismo = true; R(); } const a = el.querySelector('.red-add'); if (a) { const sec = a.closest('.red-blq'); if (sec && sec.classList.contains('cerr')) { const h = sec.querySelector('.red-blqh'); if (h) h.click(); } a.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => { const i = el.querySelector('.red-add input'); if (i) i.focus({ preventScroll: true }); }, 350); } return; }
    const item = itemDe(c, iid);
    if ((k === 'up' || k === 'dn') && item) { let u = item.u + (k === 'dn' ? 1 : -1); while (u >= 1 && u <= c.cap && !entra(c, item, u)) u += k === 'dn' ? 1 : -1; if (entra(c, item, u)) { item.u = u; c.items.sort((x, y) => x.u - y.u); return G(); } return; }
    if (k === 'rm' && item) { if (a.dataset.ok !== '1') { a.dataset.ok = '1'; a.textContent = '¿Seguro? Tocá de nuevo'; return; } snd('saca'); c.items = c.items.filter(x => x.iid !== iid); delete c.ports[iid]; c.links = c.links.filter(l => l[0][0] !== iid && l[1][0] !== iid); V.sel = null; return G(); }
    return; }
  if (e.type !== 'click' || V.tab !== 'frente' || V._arr) { V._arr = false; return; }
  if (p) { const [iid, pid] = p.dataset.rp.split(':');
    if (V.relE && H.editar()) { if (pid[0] !== 't') return; const no = relEEnchufar(c, V, iid, pid); if (no && !/^Ojo/.test(no)) { H.aviso(no); return; } if (no) H.aviso(no); V._relVer = true; return G(); }
    if (V.rel && H.editar() && pid[0] !== 't') { const it2 = itemDe(c, iid); if (!it2) return; const dest = (el.querySelector('#red-rdst') || {}).value;
      if (esPP(it2)) { const i = relPs(it2).findIndex(q => q.id === pid); if (i < 0) return; V.rel.pp = iid; if (V.rel.ord) V.rel.ord.splice(Math.max(0, V.rel.ord.indexOf(V.rel.i)), 1, i); V.rel.i = i; V._relVer = true; V._mismo = true; return R(); }   // otra boca: salta a esa
      const no = relConectar(H, c, V, [iid, pid], dest); if (no) { H.aviso(no); return; } V._relVer = true; V._relFoco = true; if (V.rel.viv && RV(H)) return RV(H).aMano(H, V, [iid, pid]); return G(); }
    if (V.linking && V.sel && V.sel[1] && H.editar() && pid[0] !== 't' && V.sel[1][0] !== 't') { const s0 = V.sel; const no = noEntra(c, s0, [iid, pid]); if (no) { snd('no'); H.aviso(no); return; } V.linking = false; if (!(s0[0] === iid && s0[1] === pid)) { snd('cable'); c.links = c.links.filter(l => l !== lk(c, s0[0], s0[1]) && l !== lk(c, iid, pid)); c.links.push([[s0[0], s0[1]], [iid, pid]]); V.sel = [iid, pid]; H.aviso('Patch cord conectado'); return G(); } }
    V.sel = [iid, pid]; return R(); }
  if (it) { V.sel = [it.dataset.it]; V.linking = false; V.mpick = false; return R(); }
  { const z = t.closest('[data-z]'); if (z) { V.sel = [z.dataset.z]; V.linking = false; V.mpick = false; return R(); } }
  if ((V.sel || V.linking) && (t.closest('.red-svg') || (t.closest('.red-frw') && !t.closest('.red-z, .red-ladop')))) { V.sel = null; V.linking = false; R(); } }

function aplicar(H, V, o, k, v, id) { const c = H.cabs[V.cid], [iid, pid] = V.sel || [], num = x => x === '' ? null : +String(x).replace(',', '.');
  const pon = (obj, key, val) => { if (val === '' || val == null || (typeof val === 'number' && isNaN(val))) delete obj[key]; else obj[key] = val; };
  if (o === 'p' && pid) { if ((k === 'dev' || k === 'txt') && v) quitaEnl(H, V.cid, iid, pid); const p = pd(c, iid, pid, true);
    if (k === 'dev') { if (v) for (const c2 in H.cabs) for (const i2 in H.cabs[c2].ports) for (const p2 in H.cabs[c2].ports[i2]) if (H.cabs[c2].ports[i2][p2].dev === v) delete H.cabs[c2].ports[i2][p2].dev; pon(p, 'dev', v); }
    else pon(p, k, k === 'm' || k === 'pcm' ? num(v) : v); }
  if (o === 'l' && pid) { const l = lk(c, iid, pid); if (l) { l[2] = l[2] || {}; pon(l[2], k, k === 'm' ? num(v) : v); if (!Object.keys(l[2]).length) l.length = 2; } }
  if (o === 'fo' && pid) { const p = pd(c, iid, pid, true);
    if (k === 'fib') { if (v) p.fib = [v, (p.fib && p.fib[1]) || 1]; else delete p.fib; }
    if (k === 'hilo' && p.fib) p.fib[1] = +v;
    if (k === 'db' && p.fib) { const F = fibDe(H, p.fib[0]); if (F) { F.db = F.db || {}; pon(F.db, p.fib[1], num(v)); } } }
  if (o === 'it' && iid) { const it = itemDe(c, iid); if (!it) return;
    if (k === 'fcon' || k === 'fon') { const K = CAT[it.type] || {}; if (!K.fo || K.mod) return; const antes = { con: it.con, apc: it.apc, fo: it.fo };
      if (k === 'fcon') { const [cn, pu] = String(v).split('/'); if (!FOPS[cn]) return; it.con = cn; if (pu === 'APC') it.apc = 1; else delete it.apc; if (!(+it.fo > 0) && cn === 'LC' && K.con !== 'LC' && K.fo % 2) it.fo = K.fo + 1; }
      else { const n = parseInt(v, 10); if (!(n > 0 && n <= 96)) return; if (n === K.fo) delete it.fo; else it.fo = n; if (!it.con) it.con = /LC/.test(K.con || '') ? 'LC' : 'SC'; }
      const vivos = new Set(puertos(it.type, it).map(p => p.id)), P0 = c.ports[it.iid] || {}, perd = Object.keys(P0).filter(id => !vivos.has(id) && Object.keys(P0[id] || {}).length).concat(c.links.filter(l => l.some(e => e[0] === it.iid && !vivos.has(e[1]))).map(l => (l[0][0] === it.iid ? l[0] : l[1])[1]));
      if (perd.length) { for (const q of ['con', 'apc', 'fo']) { if (antes[q] == null) delete it[q]; else it[q] = antes[q]; } H.aviso('Así quedan afuera conectores con fibra o patch cord (' + [...new Set(perd)].slice(0, 3).map(id => nomP(it, id)).join(', ') + '). Sacalos antes.'); return; }
      for (const id of Object.keys(P0)) if (!vivos.has(id)) delete P0[id]; return; }
    if (k === 'fpu' || /^mod:\d+$/.test(k)) { if (!(CAT[it.type] || {}).mod) return; const antes = { fpu: it.fpu, mods: it.mods ? it.mods.slice() : undefined }, M = modsDe(it);
      if (k === 'fpu') { if (v === '4') it.fpu = 4; else delete it.fpu; it.mods = M; it.mods = modsDe(it); } else { M[+k.slice(4)] = MODF[v] ? v : 'ciego'; it.mods = M; }
      const vivos = new Set(puertos(it.type, it).map(p => p.id)), P0 = c.ports[it.iid] || {}, perd = Object.keys(P0).filter(id => !vivos.has(id) && Object.keys(P0[id] || {}).length).concat(c.links.filter(l => l.some(e => e[0] === it.iid && !vivos.has(e[1]))).map(l => (l[0][0] === it.iid ? l[0] : l[1])[1]));
      if (perd.length) { if (antes.fpu == null) delete it.fpu; else it.fpu = antes.fpu; if (antes.mods) it.mods = antes.mods; else delete it.mods;
        H.aviso('Así quedan afuera conectores con fibra o patch cord (' + [...new Set(perd)].slice(0, 3).map(id => nomP(it, id)).join(', ') + '). Sacalos antes.'); return; }
      for (const id of Object.keys(P0)) if (!vivos.has(id)) delete P0[id]; return; }
    if (k === 'lado' || k === 'prof') { const t = Object.assign({}, it, { [k]: v }); if (!entra(c, t, it.u, it)) { const o2 = c.items.find(o => o !== it && pisa(t, o, it.u)); H.aviso(`No entra: ${o2 ? nomIt(o2) + ' ocupa ' + (k === 'lado' ? 'ese lado' : 'el otro lado') + ' en la U' + o2.u : 'ese lugar está ocupado'}. Movelo a otra U primero.`); return; }
      if (k === 'lado') { if (v === 't') it.lado = 't'; else delete it.lado; } else { if (v === PROF0(it)) delete it.prof; else it.prof = v; } return; }
    if (k === 'fus') { if (v === '2') it.fus = 2; else delete it.fus; return; }
    if ((k === 'largo' || k === 'vert') && c.dim && (CAT[it.type] || {}).canal) { const t = Object.assign({}, it); if (k === 'largo') { const n = num(v); if (n == null || isNaN(n) || n < 5 || n > 120) { H.aviso('El largo va de 5 a 120 cm'); return; } t.largo = Math.round(n * 10) / 10; } else if (v === 'v') t.vert = 1; else delete t.vert;
      const prueba = Object.assign(Object.create(null), t); if (!gLibre({ dim: c.dim, fondo: c.fondo, items: c.items.filter(o => o !== it) }, prueba, it.x, it.y)) { H.aviso('Así no entra: se sale de la placa o pisa otra pieza. Corrélo o acortalo.'); return; } if (k === 'largo') it.largo = t.largo; else if (t.vert) it.vert = 1; else delete it.vert; return; }
    if (['mont', 'mp', 'rot', 'mw', 'mh', 'cara', 'pol', 'bor'].includes(k) && c.dim) { const Q = ['mont', 'mp', 'rot', 'mw', 'mh', 'cara', 'pol', 'bor', 'x', 'y'], antes = Object.fromEntries(Q.map(q => [q, it[q]]));
      if (k === 'mont') { if (v === 'mens') it.mont = 'mens'; else delete it.mont; } else if (k === 'rot') { if (v === 'v') it.rot = 1; else delete it.rot; } else if (k === 'cara') { if (v && v !== 'placa' && CARN[v]) it.cara = v; else delete it.cara; }
      else { const n = num(v); if (v === '') delete it[k]; else if (n == null || isNaN(n) || n < 0.5 || n > 120) { H.aviso('Las medidas van de 0,5 a 120 cm'); return; } else it[k] = Math.round(n * 10) / 10; }
      const lugar = { placa: 'la placa', izq: 'el costado izquierdo', der: 'el costado derecho', techo: 'el techo', piso: 'el piso' }[caraDe(it)];
      if (k === 'cara' || !gLibre(c, it, it.x, it.y)) { const h = gHueco(c, it); if (h) { it.x = h[0]; it.y = h[1]; if (k === 'cara') { if (caraDe(it) !== 'placa') V.gv = 'todo'; } else H.aviso('Así no entraba en el mismo lugar: lo corrí a ' + dec(h[0]) + ' cm de la izquierda y ' + dec(h[1]) + ' cm de arriba.'); }
        else { for (const q of Q) { if (antes[q] == null) delete it[q]; else it[q] = antes[q]; } H.aviso('Así no entra en ' + lugar + ': no hay lugar libre de ese tamaño.'); return; } }
      const ho = hondo(c, it); if (ho) H.aviso(nomIt(it) + ' no entra de fondo: sobresale ' + dec(ho) + ' cm.' + (mensOk(it) && it.mont !== 'mens' ? ' Probá en ménsulas.' : '')); return; }
    if ((k === 'gx' || k === 'gy') && c.dim) { const n = num(v); if (n == null || isNaN(n)) return; const x = k === 'gx' ? n : it.x, y = k === 'gy' ? n : it.y; if (!gLibre(c, it, x, y)) { H.aviso('No entra ahí: se sale de la placa o pisa otro equipo'); return; } it.x = x; it.y = y; delete it.fuera; return; }
    if (k === 'u') { if (entra(c, it, +v)) { it.u = +v; c.items.sort((x, y) => x.u - y.u); } }
    else { pon(it, k, v); if (k === 'ext' && v && H.reales) { const x = H.reales().find(r => r.uid === v); if (x) { if (!it.name) it.name = x.nombre; if (!it.mac && x.mac) it.mac = x.mac; if (!it.modelo && x.modelo) it.modelo = x.modelo; if (!it.ip && x.ip) it.ip = x.ip; } } } }
  if (o === 'cqb' && id) { for (const cid in H.cabs) { const c2 = H.cabs[cid]; for (const i2 in c2.ports) for (const p2 in c2.ports[i2]) if (c2.ports[i2][p2].dev === id) delete c2.ports[i2][p2].dev; }
    if (v) { const [cid, i2, p2] = String(v).split('|'), c2 = H.cabs[cid]; if (c2) pd(c2, i2, p2, true).dev = id; } return; }
  if (o === 'cqp' && id) { const w = dondeCampo(H, id)[0]; if (w) pon(pd(H.cabs[w[0]], w[1].iid, w[2], true), k, k === 'm' ? num(v) : v); return; }
  if (o === 'cq' && id) { const x = campoL(H).find(z => z.id === id); if (x) pon(x, k, v); return; }
  if (o === 'pw') { pon(pd(c, iid, pid, true), k, k === 'm' ? num(v) : v); return; }
  if (o === 'z' && iid) { const z = Z0(c).find(x => x.iid === iid); if (!z) return; if (k === 'tom') { const n = Math.round(num(v)); if (!(n >= 4 && n <= 48)) { H.aviso('Las tomas van de 4 a 48'); return; } for (const t in c.ports[iid] || {}) if (t[0] === 't' && +t.slice(1) > n) delete c.ports[iid][t]; z.tom = n; return; }
    if (k === 'dudosa') { if (v) z.dudosa = true; else delete z.dudosa; return; } pon(z, k, k === 'lado' ? (v === 'der' ? 'der' : 'izq') : v); return; }
  if (o === 'ent' && iid) { const q = pd(c, iid, 'ent', true); pon(q, k, k === 'm' ? num(v) : v); if (k === 'de') { if (v !== 'ups') { delete q.ups; delete q.sal; } if (v !== 'pared') ['tab', 'lin', 'llave', 'toma'].forEach(x => delete q[x]); } if (!Object.keys(q).length) delete c.ports[iid].ent; return; }
  if (o === 'cab' && k === 'dimx') { if (!String(v).trim()) return; const d = dimLee(v); if (!d) { H.aviso('Escribí alto × ancho en cm, por ejemplo 45 x 35 (de 8 a 200 cm)'); return; } k = 'dim'; v = d; }
  let ce = 0; if (o === 'cab' && k === 'dim' && /^ce:/.test(v)) { v = v.slice(3); ce = 1; }
  if (o === 'cab' && k === 'dim') { const era = esCest(c), cap = gabCap(v), uso = c.items.reduce((m, it) => Math.max(m, it.u + (CAT[it.type] || { U: 1 }).U - 1), 0); if (cap < uso) { H.aviso('No entra: hay equipos hasta la fila ' + uso + '. Elegí un gabinete más grande o mové los equipos.'); return; } c.dim = v; c.cap = cap; if (ce) { c.mat = 'plas'; c.fondo = CESTF[v]; } else if (era) { delete c.fondo; if (GABD.includes(v)) delete c.mat; } return; }
  if (o === 'cab' && k === 'fondo' && c.dim) { const n = num(v); if (v === '') { delete c.fondo; return; } if (n == null || isNaN(n) || n < 8 || n > 80) { H.aviso('El fondo va de 8 a 80 cm'); return; } c.fondo = Math.round(n); const L = c.items.filter(it => hondo(c, it)); if (L.length) H.aviso(L.length === 1 ? nomIt(L[0]) + ' no entra de fondo' : L.length + ' cosas no entran de fondo'); return; }
  if (o === 'cab' && k === 'rtipo') { if (v) c.rtipo = v; else delete c.rtipo; return; }
  if (o === 'cab' && ['cat', 'cap', 'ancho', 'prof'].includes(k)) { const uso = c.items.reduce((m, it) => Math.max(m, it.u + (CAT[it.type] || { U: 1 }).U - 1), 0), fi = rkInfo(rkCat(c));
    if (k === 'cat') { if (!v) { delete c.cat; if (RACKS.includes(c.modelo)) delete c.modelo; return; } const x = rkInfo(v); if (x.u && x.u < uso) { H.aviso(`Ese modelo es de ${x.u}U y los equipos ocupan ${uso} U desde arriba. Mové los equipos primero.`); return; }
      c.cat = v; c.modelo = v; if (x.u) c.cap = x.u; if (x.ancho) c.ancho = x.ancho; if (x.prof) c.prof = x.prof; if (x.tipo) c.rtipo = x.tipo; if (x.alto) c.alto = x.alto; return; }
    if (fi[k === 'cap' ? 'u' : k]) return; // lo define el modelo
    const n = num(v); if (k === 'cap') { if (n == null || isNaN(n)) return; const u = Math.round(n); if (u < 4 || u > 48) { H.aviso('El tamaño va de 4 a 48 U'); return; } if (u < uso) { H.aviso(`Los equipos ocupan ${uso} U desde arriba: no puede ser más chico.`); return; } c.cap = u; return; }
    if (n == null || isNaN(n)) delete c[k]; else c[k] = Math.round(n); return; }
  if (o === 'cab') { pon(c, k, k === 'cap' || k === 'prof' ? num(v) : v); const m = k === 'modelo' && /(\d+)\s*U\b/i.exec(v || ''), mm = k === 'modelo' && /(\d{3,4})\s*[×x]\s*(\d{3,4})/.exec(v || ''); if (m && +m[1] >= c.items.reduce((a, it) => Math.max(a, it.u + ((CAT[it.type] || { U: 1 }).U) - 1), 0)) c.cap = +m[1]; if (mm && !c.prof) c.prof = +mm[2]; return; }
  if (o === 'pt') { const [cid, i2, p2] = String(id).split('|'), cc = H.cabs[cid]; if (cc) pon(pd(cc, i2, p2, true), k, k === 'm' ? num(v) : v); return; }
  if (o === 'F') { const F = fibDe(H, id); if (F) { pon(F, k, k === 'hilos' || k === 'm' ? (v === '' ? '' : +String(v).replace(',', '.')) : v); if (k === 'tipo' && v === 'drop' && F.hilos > 2) F.hilos = 2; } } }

// agarrar la punta de un patch cord y soltarla en otro puerto (o tirar un cable nuevo desde un puerto libre); con mouse o con el dedo
function arrastrarCable(el, e) { const { H, V } = el.__red || {}; if (!H || !H.editar() || V.tab !== 'frente' || e.button > 0) return false; { const g0 = e.target.closest && e.target.closest('[data-rp]'); if (g0 && g0.dataset.rp.split(':')[1][0] === 't') return false; }
  const p = e.target.closest('[data-rp]'), svg = el.querySelector('.red-svg'); if (!p || !svg || !V._pos) return false;
  const c = H.cabs[V.cid], [iid, pid] = p.dataset.rp.split(':'), l = lk(c, iid, pid), li = l ? c.links.indexOf(l) : -1;
  const fijo = l ? (l[0][0] === iid && l[0][1] === pid ? l[1] : l[0]) : [iid, pid], A = V._pos[fijo.join(':')]; if (!A) return false;
  const NS = 'http://www.w3.org/2000/svg', pt = svg.createSVGPoint(), x0 = e.clientX, y0 = e.clientY, col = l ? pcCol(H, c, l) : '#0B5FFF'; let t0 = null, t1 = null, dest = null, movio = false;
  const enSvg = ev => { pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  const mv = ev => { if (!movio && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; ev.preventDefault();
    if (!movio) { movio = true; svg.classList.add('arr'); if (li >= 0) svg.querySelectorAll(`[data-li="${li}"]`).forEach(x => x.style.display = 'none');
      t0 = document.createElementNS(NS, 'path'); t0.setAttribute('class', 'r-pc0'); t1 = document.createElementNS(NS, 'path'); t1.setAttribute('class', 'r-pc r-tira'); t1.setAttribute('stroke', col); svg.append(t0, t1); }
    const fr = el.querySelector('.red-fr'); if (fr) { const r = fr.getBoundingClientRect(), m = 36; if (ev.clientX > r.right - m) fr.scrollLeft += 14; else if (ev.clientX < r.left + m) fr.scrollLeft -= 14; if (ev.clientY > r.bottom - m) fr.scrollTop += 14; else if (ev.clientY < r.top + m) fr.scrollTop -= 14; }
    const bajo = document.elementFromPoint(ev.clientX, ev.clientY), t = bajo && bajo.closest ? bajo.closest('[data-rp]') : null;
    if (dest && dest !== t) dest.classList.remove('r-dest', 'r-no'); dest = t && svg.contains(t) && t.dataset.rp !== fijo.join(':') ? t : null;
    if (dest) { const no = noEntra(c, fijo, dest.dataset.rp.split(':')); dest.classList.toggle('r-no', !!no); dest.classList.toggle('r-dest', !no); }
    const q = enSvg(ev), B = dest ? V._pos[dest.dataset.rp] : [q.x, q.y], d = curva(A, B); t0.setAttribute('d', d); t1.setAttribute('d', d); };
  const fin = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin); if (!movio) return;
    V._arr = true; setTimeout(() => { V._arr = false; }, 60);
    if (dest && dest.classList.contains('r-no')) { dest.classList.remove('r-no'); snd('no'); H.aviso(noEntra(c, fijo, dest.dataset.rp.split(':'))); }
    else if (dest) { const [i2, p2] = dest.dataset.rp.split(':'), viejo = lk(c, i2, p2); c.links = c.links.filter(x => x !== l && x !== viejo); const nuevo = [fijo.slice(), [i2, p2]]; if (l && l[2]) nuevo.push(l[2]); c.links.push(nuevo);
      V.sel = [i2, p2]; V.linking = false; guarda(H); snd('cable'); H.aviso(l ? 'Patch cord movido al puerto ' + p2.replace(/^p/, '') : 'Patch cord conectado'); }
    pintar(el, H, V); };
  addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', fin); addEventListener('pointercancel', fin); return true; }

// arrastrar un equipo arriba o abajo en el rack
function arrastrar(el, e) { const { H, V } = el.__red || {}; if (!H || !H.editar() || V.tab !== 'frente' || e.target.closest('[data-rp]')) return; const g = e.target.closest('[data-it]'), svg = el.querySelector('.red-svg'); if (!g || !svg) return;
  if (H.cabs[V.cid].dim) { const c = H.cabs[V.cid], it = itemDe(c, g.dataset.it); if (!it) return; const G = gabGeo(c, V.gv === 'todo'), r = svg.getBoundingClientRect(), k = 700 / r.width, x0 = e.clientX, y0 = e.clientY, c0 = caraDe(it), f0 = G.F[c0];
    // dónde agarró, en cm desde la esquina del equipo; y en qué cara está el puntero
    const ox = ((x0 - r.left) * k - f0.x) / G.sc - it.x, oy = ((y0 - r.top) * k - f0.y) / G.sc - it.y, enCara = (px, py) => { for (const [kk, f] of Object.entries(G.F)) if (px >= f.x - 8 && px <= f.x + f.w * G.sc + 8 && py >= f.y - 8 && py <= f.y + f.h * G.sc + 8) return kk; return null; };
    let nx = it.x, ny = it.y, nc = c0, mov = false;
    const mv = ev => { if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 4) return; const px = (ev.clientX - r.left) * k, py = (ev.clientY - r.top) * k, cc = enCara(px, py) || nc, f = G.F[cc], rd = v => Math.round(v * 2) / 2;
      const tx0 = rd((px - f.x) / G.sc - ox), ty0 = rd((py - f.y) / G.sc - oy), [tx, ty] = gLibre(c, it, tx0, ty0, cc) ? [tx0, ty0] : cc === nc && gLibre(c, it, tx0, ny, cc) ? [tx0, ny] : cc === nc && gLibre(c, it, nx, ty0, cc) ? [nx, ty0] : [nx, ny];
      if (tx !== nx || ty !== ny || (cc !== nc && gLibre(c, it, tx, ty, cc))) { nx = tx; ny = ty; if (gLibre(c, it, tx, ty, cc)) nc = cc; mov = true; const fn = G.F[nc]; g.setAttribute('transform', `translate(${fn.x + nx * G.sc - (f0.x + it.x * G.sc)} ${fn.y + ny * G.sc - (f0.y + it.y * G.sc)})`); g.classList.add('mov'); } };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (mov && (nx !== it.x || ny !== it.y || nc !== c0)) { it.x = nx; it.y = ny; if (nc === 'placa') delete it.cara; else it.cara = nc; delete it.fuera; V._arr = true; V.sel = [it.iid]; snd('equipo', 0.92); guarda(H); pintar(el, H, V); const ho = hondo(c, it); if (ho) H.aviso(nomIt(it) + ' no entra de fondo ahí: sobresale ' + dec(ho) + ' cm.'); setTimeout(() => { V._arr = false; }, 50); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); return; }
  const c = H.cabs[V.cid], it = itemDe(c, g.dataset.it); if (!it) return; const y0 = e.clientY, esc0 = (30 + c.cap * 56 + 30) / svg.getBoundingClientRect().height; let du = 0;
  const mv = ev => { const d = Math.round((ev.clientY - y0) * esc0 / 56); if (d === du) return; if (entra(c, it, it.u + d)) { du = d; g.setAttribute('transform', `translate(0 ${d * 56})`); g.classList.add('mov'); } };
  const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (du) { it.u += du; c.items.sort((x, y) => x.u - y.u); V._arr = true; V.sel = [it.iid]; snd('equipo', 0.92); guarda(H); pintar(el, H, V); setTimeout(() => { V._arr = false; }, 50); } };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); }

function css() { if (document.getElementById('red-css')) return; const s = document.createElement('style'); s.id = 'red-css'; s.textContent = `.r-pw{fill:none;stroke:#6b737b;stroke-width:3.2;stroke-linecap:round;opacity:.85;pointer-events:none}.r-sue{fill:none;stroke-width:2.6;stroke-linecap:round;opacity:.8}.r-gab.sel .r-sue:not(.on){opacity:.25}.r-sue.on{stroke-width:3.6;opacity:1}.r-tp{cursor:pointer}.r-tp.on .r-toma{stroke:#0B5FFF;stroke-width:2.5}.r-tp:hover .r-toma{stroke:#0B5FFF}
.red-gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:6px;max-height:360px;overflow:auto;padding:2px}.red-gal button{display:grid;gap:3px;justify-items:start;text-align:left;border:1px solid var(--line-strong,#c9cfd4);background:var(--glass-strong,#fff);color:inherit;border-radius:10px;padding:8px;cursor:grab;font:inherit}
.red-gal button:hover{border-color:var(--accent,#0B5FFF);box-shadow:0 6px 16px -10px var(--accent,#0B5FFF)}.red-gal button:active{cursor:grabbing}.red-gal svg{width:100%;height:auto;max-height:46px}.red-gal b{font-size:12.5px;font-weight:600;line-height:1.25}.red-gal span{font-size:11.5px;opacity:.7}
.red-top{position:relative;z-index:6}.red-more{position:relative}.red-b.ico{padding:0 8px}.red-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:20;min-width:240px;display:grid;padding:6px;border:1px solid var(--line-strong,#c9cfd4);border-radius:12px;background:var(--menu-bg,var(--glass-strong,#fff));backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);box-shadow:0 18px 40px -16px rgba(0,0,0,.45)}
.red-menu button{display:flex;gap:9px;align-items:center;border:0;background:transparent;color:inherit;text-align:left;padding:9px 10px;border-radius:8px;font:inherit;cursor:pointer}.red-menu button:hover{background:var(--accent-soft,rgba(11,95,255,.1))}.red-menu svg{width:16px;height:16px}
.red-cv{margin:0 0 12px}.red-pl{margin:0 0 18px}.red-pl header{display:flex;gap:10px;align-items:baseline;margin:0 0 6px}.red-pl header span{font-size:12.5px;opacity:.7}
.red-te input,.red-te select{width:100%;min-width:70px;padding:5px 7px;border:1px solid transparent;border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:13px}.red-te input:hover,.red-te select:hover{border-color:var(--line-strong,#c9cfd4)}.red-te input:focus,.red-te select:focus{border-color:var(--accent,#0B5FFF);background:var(--glass-strong,#fff);outline:none}
.red-te td{padding:3px 6px;vertical-align:middle}.red-te td:first-child{white-space:nowrap}.red-te td a{font-size:12.5px}.red-te input,.red-te select{border-color:transparent!important;background:transparent!important;box-shadow:none!important}.red-te input:hover,.red-te select:hover{border-color:var(--line-strong,#c9cfd4)!important}.red-te input:focus,.red-te select:focus{border-color:var(--accent,#0B5FFF)!important;background:var(--glass-strong,#fff)!important}.red-te td.n input{width:64px;min-width:0;text-align:right}
.red.fitm{height:calc(100dvh - 104px)}.red.fitm .red-body{grid-template-rows:minmax(0,1fr)}.red-fr.fit{height:100%;box-sizing:border-box;overflow:hidden;display:flex;justify-content:center}.red-fr.fit .red-svg{min-width:0;max-width:100%}
.red-fmid{display:flex!important;flex-wrap:wrap;align-items:flex-end;gap:8px;margin:4px 0 10px}.red-fmid .red-f{flex:1 1 240px;margin:0}.red-fmid .red-b{height:40px;flex:none}.red-fmid .red-ayuda{flex-basis:100%}.red-frw>.red-fr{padding-top:62px}.g-caja{fill:#D9DAD5;stroke:#A6A8A3;stroke-width:1.5}.g-hueco{fill:#B9BBB6}.g-puerta{fill:#E4E5E1;stroke:#A6A8A3;stroke-width:1.5}.g-cerr{fill:#1E2124}.g-bisa{fill:#B3B5B0}.g-placa{fill:#E8E9E6;stroke:#9EA19C;stroke-width:1}.g-ag{fill:#A9ACA7}.g-caja.plas{fill:#E3E4E5;stroke:#B6B9BC}.g-puerta.plas{fill:#ECEDEE;stroke:#B6B9BC}
.g-pared{fill:#DCDDD9;stroke:#A6A8A3;stroke-width:1}.g-pared.plas{fill:#E6E7E8;stroke:#B6B9BC}.red-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.g-mens{fill:#B8BEC4;stroke:#7E868D;stroke-width:1}.g-frm{fill:#1C2024;opacity:.55}.g-etq{fill:#F4F5F6;opacity:.9}.g-agu{fill:#9EA19C}.g-regla{stroke:#8D979F;stroke-width:1}.g-num{fill:#8D979F;font-size:10px;text-anchor:middle}.g-pie{fill:#8D979F;font-size:12px;font-weight:600}.g-nom{font-weight:600}.red-gab .r-cara{stroke:rgba(0,0,0,.28);stroke-width:1}.g-fuera .r-cara{stroke:#D2474B;stroke-width:2;stroke-dasharray:5 4}.red-gab .r-it:not(.on):not(.g-fuera) .g-sel{stroke:transparent}.red-fijo{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;min-height:40px;padding:4px 12px;border-radius:10px;background:var(--fill,rgba(127,127,127,.08));font-weight:600}.red-fijo small{display:block;font-weight:400;font-size:11.5px;color:var(--muted,#5D6973)}.red-cq{padding:10px 12px 2px;margin:-4px 0 10px;border-radius:12px;background:var(--fill,rgba(127,127,127,.08))}.red-nq select{flex:1;min-width:0}.red-eqtop{margin-bottom:10px}.red-eqtop .red-g{max-width:520px}.red-eqt input,.red-eqt select{width:100%;min-width:88px}.red-eqt .red-eqw select{min-width:230px}.red-eqver{font-size:12px;margin-left:4px}.red-gen{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}.red-gen select{flex:2 1 220px;min-width:0}.red-gen input{flex:1 1 110px;min-width:0}.red-gen input#red-nqn{flex:0 0 72px}.red-nm{padding:12px;border-radius:12px;background:var(--fill,rgba(127,127,127,.08));margin-bottom:10px}.red-eqt td:first-child{white-space:nowrap}.red-eqw{min-width:170px;font-size:13px}.red-eqt td{vertical-align:middle}.red-ubi .red-stp{display:flex!important;flex-wrap:nowrap;gap:4px;align-items:center}.red-ubi .red-stp select{flex:1;min-width:0}.red-ubi .red-stp .red-b{flex:none;padding:0 9px}
.red-ladop[hidden]{display:none!important}.red-ladop{position:absolute;left:14px;top:10px;z-index:3;display:flex;gap:2px;padding:4px;border-radius:13px;border:1px solid var(--line-strong,rgba(27,36,43,.17));background:var(--menu-bg,var(--glass-strong,#fff));box-shadow:0 6px 20px rgba(0,0,0,.18)}.red-ladop button{font:inherit;font-size:13px;font-weight:600;border:0;background:none;color:var(--muted,#5D6973);border-radius:9px;padding:6px 12px;cursor:pointer}.red-ladop button.on{background:var(--accent,#0B5FFF);color:#fff}.red-ladop button:focus-visible{outline:2px solid var(--accent,#0B5FFF);outline-offset:2px}
.r-z0t{fill:#8D979F;font:600 13px system-ui,sans-serif;text-anchor:middle}.r-z0{fill:#1E2226;stroke:#59636C;stroke-width:1.5}.r-z0.duda{stroke:#E6BE1E;stroke-dasharray:7 5}.r-it.on .r-z0{stroke:var(--accent,#0E9DB3);stroke-width:2.6}.r-fan{fill:rgba(141,151,159,.07);stroke:#8D979F;stroke-width:1.5;stroke-dasharray:6 5}.r-fant{cursor:pointer}.r-fant.on .r-fan{stroke:var(--accent,#0E9DB3);stroke-width:2.4}.r-fant-t{fill:#8D979F;font-size:13px;font-weight:600;text-anchor:middle}.r-inlet{fill:#15191c;stroke:#7d868e;stroke-width:1.4}.r-fanb{fill:none;stroke:#59626a;stroke-width:1.6}.r-pw.on{stroke-width:5;opacity:1}.r-pwt{fill:#8D979F;font-size:12px;font-weight:600}
.red-frw{position:relative;min-width:0;min-height:0;display:flex;flex-direction:column}.red-frw>.red-fr{flex:1;min-height:0}.red-z svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:block;margin:auto}.red-z button.on{background:var(--accent,#0B5FFF);color:#fff;border-color:var(--accent,#0B5FFF)}
.red-tt h3{display:flex;align-items:center;gap:6px}.red-pen{border:0;background:transparent;color:var(--muted,#5D6973);padding:4px;border-radius:6px;cursor:pointer;opacity:0;transition:opacity .15s}.red-tt:hover .red-pen,.red-pen:focus-visible{opacity:1}.red-pen:hover{color:var(--accent,#0B5FFF);background:var(--accent-soft,rgba(11,95,255,.1))}
.r-pen{opacity:0;cursor:pointer;transition:opacity .15s}.r-pen rect{fill:rgba(11,95,255,.92)}.r-pen path{fill:none;stroke:#fff;stroke-width:1.1;stroke-linejoin:round}.red-svg.ed .r-it:hover .r-pen{opacity:1}
.red-ren{position:absolute;z-index:5;padding:6px 9px;border:1.5px solid var(--accent,#0B5FFF);border-radius:8px;background:var(--glass-strong,#fff);color:var(--ink,#1B242B);font:600 15px var(--f-ui,system-ui);box-shadow:0 10px 30px -10px rgba(0,0,0,.4)}
.red-cl{list-style:none;margin:0;padding:0;display:grid;gap:4px;max-height:300px;overflow:auto}.red-cl button{display:grid;grid-template-columns:auto 1fr;gap:0 9px;width:100%;text-align:left;border:1px solid var(--line-strong,#c9cfd4);background:var(--glass-strong,#fff);color:inherit;border-radius:8px;padding:7px 10px;cursor:grab;font:inherit}
.red-cl button:hover{border-color:var(--accent,#0B5FFF)}.red-cl button:active{cursor:grabbing}.red-cl b{font-weight:600;font-size:13.5px}.red-cl span{grid-column:2;font-size:12px;opacity:.72}
.red-ci{grid-row:1/3;width:10px;height:26px;border-radius:3px;background:#5D6973;align-self:center}.red-ci.g-red{background:#0B5FFF}.red-ci.g-patcheras{background:#E6BE1E}.red-ci.g-switches{background:#0B5FFF}.red-ci.g-equipos{background:#2E9E5B}.red-ci.g-orden{background:#8D979F}
.r-dz{fill:rgba(11,95,255,.22);stroke:#0B5FFF;stroke-width:2;stroke-dasharray:6 4;pointer-events:none}.r-dz.no{fill:rgba(210,71,75,.2);stroke:#D2474B}
.red-mas{margin-top:8px}.red-mas summary{cursor:pointer;font-size:13px;color:var(--muted,#5D6973);margin-bottom:6px}
.red-svg [data-it].r-releq{filter:drop-shadow(0 0 3px #FFB000) drop-shadow(0 0 8px #FFB000)}.red-ladop .red-relya{font-weight:700;color:var(--accent,#0E9DB3)!important}.red-relb{flex:none;position:sticky;bottom:0;z-index:4;margin:0 10px 10px;padding:12px 14px;border-radius:14px;border:1px solid var(--line-strong,rgba(27,36,43,.17));background:var(--menu-bg,var(--glass-strong,#fff));box-shadow:0 10px 30px rgba(0,0,0,.22);display:grid;gap:8px}.red-relt{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 12px}.red-relt b{font-size:17px}.red-relt b span{font-weight:500;color:var(--muted,#5D6973)}.red-relt small{color:var(--muted,#5D6973);font-size:12.5px}.red-relp{height:4px;border-radius:2px;background:var(--line,rgba(27,36,43,.1));overflow:hidden}.red-relp i{display:block;height:100%;background:var(--accent,#0E9DB3);transition:width .2s}.red-relh{margin:0;font-size:13px;color:var(--muted,#5D6973)}.red-reld{display:grid;gap:3px;font-size:12.5px;color:var(--muted,#5D6973)}.red-reld input{font-size:15px;width:100%;color:var(--ink,inherit)}.red-rela{display:flex;flex-wrap:wrap;gap:6px}.red-rela .red-b{min-height:44px}.red-rela .red-b.pri{flex:1 1 220px;justify-content:center;font-size:15px}.red-relb.fin .red-relt b{color:var(--ok,#1E8E3E)}.r-pc.sc{stroke-dasharray:7 5;stroke:#F0A020!important}.red-scf{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 0 12px;padding:10px 12px;border-radius:10px;background:var(--warn-soft,rgba(240,160,32,.14))}.red-scf p{margin:0;flex:1 1 180px;font-size:13px}.red-svg [data-rp].r-rel{filter:drop-shadow(0 0 3px #FFB000) drop-shadow(0 0 7px #FFB000);animation:redRel 1.2s ease-in-out infinite}.red-svg [data-rp].r-sug{filter:drop-shadow(0 0 3px #0B5FFF) drop-shadow(0 0 2px #fff)}@keyframes redRel{50%{opacity:.5}}@media (prefers-reduced-motion:reduce){.red-svg [data-rp].r-rel{animation:none}}.red.angosto .red-relb{margin:0 0 8px}@media (max-width:860px){.red .red-relb{position:fixed;left:10px;right:10px;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:60;margin:0;max-height:62vh;overflow:auto}}.red.relevando .red-fr{padding-bottom:230px}.red.estrecho .red-relb{padding:10px 12px;gap:6px}.red.estrecho .red-relh,.red.estrecho .red-reld span{display:none}.red.estrecho .red-relt b{font-size:16px}.red.estrecho .red-rela .red-b{flex:1 1 auto;justify-content:center;padding:0 8px}.red.estrecho .red-rela .red-b.pri{flex:1 1 100%}
.red-plant{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:6px 0 10px}.red-plant .red-b{display:grid;justify-items:start;text-align:left;gap:2px;padding:10px 12px;height:auto;min-height:54px;border-radius:14px}.red-plant .red-b b{font-size:14px}.red-plant .red-b small{font-size:12px;font-weight:400;color:var(--muted,#5D6973)}.red-plant .red-b:disabled{opacity:.5;cursor:not-allowed}
#red-pegar{width:100%;box-sizing:border-box;font:13px/1.45 ui-monospace,Menlo,monospace;padding:8px 10px;border-radius:12px;border:1px solid var(--line,#ccd);background:var(--bg,#fff);color:inherit;resize:vertical}
.red-mp{display:grid;gap:8px}.red-mp input{width:100%;padding:8px 10px;border:1px solid var(--line-strong,#c9cfd4);border-radius:8px;background:var(--glass-strong,#fff);color:inherit;font:inherit}
.red-mm{display:flex;gap:6px;flex-wrap:wrap}
.red-sc{border-top:1px solid var(--line,#dde);}.red-sc:first-of-type{border-top:0}
.red-sch{display:flex;align-items:center;gap:8px;width:100%;border:0;background:none;color:inherit;font:inherit;font-weight:600;font-size:14px;padding:11px 4px;cursor:pointer;text-align:left;border-radius:10px}
.red-sch:hover{background:var(--fill,rgba(0,0,0,.04))}.red-sch span{flex:1}.red-sch small{font-weight:600;font-size:11.5px;color:var(--muted,#5D6973);background:var(--fill,rgba(0,0,0,.05));border-radius:999px;padding:2px 8px}
.red-sch svg{color:var(--muted,#5D6973);transition:transform .25s cubic-bezier(.22,1,.36,1)}.red-sch[aria-expanded="false"] svg{transform:rotate(-90deg)}
.red-sc .red-gal{max-height:none;padding:0 2px 12px;grid-template-columns:repeat(auto-fill,minmax(118px,1fr))}
.red-sc .red-gal button{border-radius:14px;border-color:var(--line,#dde);transition:border-color .2s,transform .2s cubic-bezier(.22,1,.36,1)}.red-sc .red-gal button:hover{border-color:var(--accent,#0B5FFF);transform:translateY(-1px)}.red-mm button{border:1px solid var(--line-strong,#c9cfd4);background:transparent;color:inherit;border-radius:999px;padding:4px 11px;font:500 12.5px var(--f-ui,inherit);cursor:pointer}.red-mm button.on{background:var(--accent,#0B5FFF);border-color:var(--accent,#0B5FFF);color:#fff}
.red-ml{list-style:none;margin:0;padding:0;display:grid;gap:4px;max-height:260px;overflow:auto}.red-ml button{display:grid;gap:1px;width:100%;text-align:left;border:1px solid var(--line-strong,#c9cfd4);background:var(--glass-strong,#fff);color:inherit;border-radius:8px;padding:7px 10px;cursor:pointer;font:inherit}
.red-ml button:hover,.red-ml button:focus-visible{border-color:var(--accent,#0B5FFF);outline:none}.red-ml b{font-weight:600;font-size:13.5px}.red-ml span,.red-mod span{font-size:12px;opacity:.72}.red-mod{display:grid;gap:1px;margin:0 0 6px}
.red-fnew{margin:0 0 12px;align-items:center}

.red-on{width:min(1320px,calc(100% - 20px))!important;padding:0!important;overflow:hidden}.red-on:not([hidden]){display:block!important}
.red{display:flex;flex-direction:column;max-height:calc(100dvh - 104px);color:var(--ink,#1B242B);font-family:var(--f-ui,system-ui,sans-serif);font-size:14px}
.red *{box-sizing:border-box}.red-top,.red-tabs{flex:none}
.red-top{display:flex;gap:14px;align-items:flex-start;justify-content:space-between;padding:16px 18px 10px}
.red-eb{font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--muted,#5D6973)}
.red-tt h3{margin:2px 0 1px;font-size:20px;line-height:1.2}.red-sub{color:var(--muted,#5D6973);font-size:13px}
.red-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end}.red-ct{position:fixed;z-index:10000;pointer-events:none;display:grid;gap:2px;max-width:320px;padding:9px 12px;border-radius:12px;border:1px solid var(--line-strong,rgba(27,36,43,.17));background:var(--menu-bg,var(--glass-strong,#fff));color:var(--ink,#1b242b);box-shadow:0 10px 28px rgba(0,0,0,.22);font-size:13px;line-height:1.35}.red-ct b{font-weight:700}.red-ct span{color:var(--muted,#5D6973)}.red-hz{display:inline-flex;gap:4px}.r-ent-t{font-size:7.5px;font-weight:600;fill:#8f9aa3}.red-ents{display:grid;gap:6px;margin:0 0 10px}.red-ent{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line,rgba(0,0,0,.1));border-radius:10px}.red-ent i{width:10px;height:28px;border-radius:3px;flex:none}.red-ent span{flex:1;min-width:0;font-size:13px}.red-ent small{display:block;color:var(--muted,#5D6973)}.red-hz .red-b:disabled{opacity:.4;cursor:default}.red-hz .red-b.ico{padding:0 10px}.red-opc{display:inline-flex;align-items:center;gap:6px;font-weight:600}.red.estrecho .red-bl{display:none}.red.estrecho .red-hz .red-b.ico{padding:0 8px}
.red select,.red input{font:inherit;color:inherit;background:var(--glass-strong,#fff);border:1px solid var(--line-strong,rgba(27,36,43,.17));border-radius:10px;padding:8px 10px;min-height:38px;max-width:100%}
.red select:focus-visible,.red input:focus-visible,.red button:focus-visible,.red a:focus-visible{outline:2px solid var(--accent,#0E9DB3);outline-offset:1px}
.red-q{position:relative}.red-q input{width:230px}
.red-b{display:inline-flex;align-items:center;gap:7px;font:inherit;font-weight:600;color:inherit;background:var(--glass-strong,#fff);border:1px solid var(--line-strong,rgba(27,36,43,.17));border-radius:10px;padding:8px 12px;min-height:38px;cursor:pointer}
.red-b:hover{border-color:var(--accent,#0E9DB3)}.red-b.pri{background:var(--accent,#0E9DB3);border-color:transparent;color:#fff}.red-b.pel{color:var(--crit,#D33D43)}
.red-x{display:grid;place-items:center;width:38px;height:38px;border-radius:10px;border:1px solid var(--line-strong,rgba(27,36,43,.17));background:transparent;color:inherit;cursor:pointer}
.red-tabs{display:flex;gap:4px;align-items:center;padding:0 18px;border-bottom:1px solid var(--line,rgba(27,36,43,.09))}
.red-tabs>button[data-r=tab]{font:inherit;font-weight:600;color:var(--muted,#5D6973);background:none;border:0;border-bottom:2px solid transparent;padding:10px 12px;cursor:pointer}
.red-tabs>button.on{color:var(--ink,#1B242B);border-bottom-color:var(--accent,#0E9DB3)}
.red-tabs i{font-style:normal;font-size:12px;font-weight:600;background:var(--accent-soft,rgba(14,157,179,.12));color:var(--accent-ink,#08788A);border-radius:20px;padding:1px 7px;margin-left:4px}
.red-z{position:absolute;right:14px;bottom:14px;z-index:3;display:flex;gap:2px;padding:4px;border-radius:13px;border:1px solid var(--line-strong,rgba(27,36,43,.17));background:var(--menu-bg,var(--glass-strong,#fff));box-shadow:0 6px 20px rgba(0,0,0,.18);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}.red-z button{border:0!important;background:none!important;width:34px;padding:0}.red-z button:hover{background:var(--fill,rgba(127,127,127,.14))!important}.red-z button.on{background:var(--accent,#0B5FFF)!important;color:#fff}.red-z button,.red-chk{font:inherit;font-weight:600;min-width:34px;height:32px;border-radius:9px;border:1px solid var(--line-strong,rgba(27,36,43,.17));background:var(--glass-strong,#fff);color:inherit;cursor:pointer}
.red-chk{margin-left:auto;padding:0 12px;white-space:nowrap}.red-tabs{overflow-x:auto}.red-tabs>button{white-space:nowrap}.red-chk.on{background:var(--accent,#0E9DB3);color:#fff;border-color:transparent}
.red-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(310px,.8fr)}
.red-body.uno{display:block;overflow:auto;padding:14px 18px 18px}
.red-fr{overflow:auto;padding:14px 10px 18px 18px;background:linear-gradient(180deg,rgba(0,0,0,.03),transparent 120px)}
.red-lado{overflow:auto;padding:14px 18px 20px;border-left:1px solid var(--line,rgba(27,36,43,.09))}
.red-svg{display:block;height:auto;min-width:100%;user-select:none;-webkit-user-select:none}
.r-marco{fill:#1a1d21;stroke:#0c0e10;stroke-width:1.5}.r-fondo{fill:#0b0d0f}.r-riel{fill:#2a2f35}.r-ag{fill:#07080a}
.r-u{font:600 9px var(--f-mono,ui-monospace,monospace);fill:#7c8791;text-anchor:middle}
.r-cara{stroke:rgba(0,0,0,.55);stroke-width:.8}.r-tor{fill:#0a0b0d;stroke:rgba(255,255,255,.14);stroke-width:.6}.r-pli{stroke:rgba(0,0,0,.28);stroke-width:.8}
.red-sitef{margin:10px 0 4px}.red-sitef i{font-style:normal;opacity:.65;margin-left:3px}.red-ch li.ros span small{display:block;font-size:11px;opacity:.7}.red-ent td{vertical-align:top}.r-it{cursor:pointer}.r-it.on .r-cara{stroke:#35C2E0;stroke-width:2}.r-apoh{fill:rgba(255,255,255,.001);stroke:none}.r-it:hover .r-apoh{fill:rgba(53,194,224,.06)}.r-it.mov{opacity:.75}
.r-n{font:700 8.6px var(--f-ui,system-ui,sans-serif)}.r-m{font:500 6.4px var(--f-ui,system-ui,sans-serif)}
.r-num{font:600 5.4px var(--f-mono,ui-monospace,monospace);text-anchor:middle}
.r-hit{fill:transparent}.r-jk{fill:#0b0c0e;stroke:#4b535b;stroke-width:.5}.r-sfp{fill:#0b0c0e;stroke:#8d979f;stroke-width:.7}.r-plug{stroke:rgba(0,0,0,.45);stroke-width:.4}
.r-p{cursor:pointer}.r-p:hover .r-jk,.r-p:hover .r-sfp{stroke:#fff;stroke-width:1}.r-p.hot .r-jk,.r-p.hot .r-sfp{stroke:#35C2E0;stroke-width:1.3}.r-p.on .r-jk,.r-p.on .r-sfp{stroke:#fff;stroke-width:1.8}
.r-p.fo:hover circle,.r-p.fo.hot circle,.r-p.fo.on circle{stroke:#fff;stroke-width:1.2}.r-p.fo.on .r-plug{stroke:#fff;stroke-width:1.4}
.r-p.crit .r-led{animation:red-par 1s steps(2) infinite}@keyframes red-par{50%{opacity:.2}}
.r-ada{stroke:rgba(0,0,0,.5);stroke-width:.6}.r-etq{fill:#f3f4f2;stroke:#b9bfc4;stroke-width:.4}.r-et{font:600 4.3px var(--f-mono,ui-monospace,monospace);fill:#20262b;text-anchor:middle}
.r-bahia{fill:rgba(0,0,0,.32);stroke:rgba(255,255,255,.1);stroke-width:.6}.r-lcd{fill:#06181d;stroke:#274a55;stroke-width:.7}.r-rej{fill:rgba(0,0,0,.45)}.r-toma{fill:#1d2125;stroke:#555e66;stroke-width:1}.r-aro{fill:none;stroke:#3a4148;stroke-width:3;stroke-linecap:round}
.red-svg.ed [data-rp]{cursor:grab;touch-action:none}.red-svg.arr,.red-svg.arr *{cursor:grabbing!important}.r-tira{opacity:1!important;stroke-width:3!important}.red-svg [data-rp].r-no{filter:drop-shadow(0 0 4px #E5383B) drop-shadow(0 0 2px #E5383B);cursor:not-allowed}.red-svg [data-rp].r-dest{filter:drop-shadow(0 0 4px #0B5FFF) drop-shadow(0 0 2px #fff)}.r-pc0{fill:none;stroke:rgba(0,0,0,.42);stroke-width:3.4;pointer-events:none}.r-pc{fill:none;stroke-width:2.2;stroke-linecap:round;pointer-events:none;opacity:.74}
.r-pc0.on{stroke:#fff;stroke-width:5.6}.r-pc.on{stroke-width:3.2;opacity:1}.red-svg.sel .r-pc:not(.on){opacity:.3}.red-svg.sel .r-pc0:not(.on){opacity:.25}
.red-h small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#5D6973)}.red-h b{font-size:18px}
.red-blq{border-top:1px solid var(--line,rgba(127,140,150,.28));margin-top:14px}.red-blq:first-of-type{margin-top:12px}
.red-blqh{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:12px 2px 8px;cursor:pointer;border-radius:6px}
.red-blqh:focus-visible{outline:2px solid var(--accent,#2F7BF6);outline-offset:2px}
.red-blqt{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#5D6973);font-weight:700;white-space:nowrap}
.red-blqr{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;color:var(--ink,inherit);opacity:.85;text-align:right}
.red-blqh svg{flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;opacity:.6;transition:transform .15s}
.red-blq.cerr .red-blqh svg{transform:rotate(-90deg)}.red-blqh:hover .red-blqt{color:var(--ink,inherit)}
.red-blqc{padding-bottom:6px}.red-blqc[hidden]{display:none!important}
.red-sec{margin:16px 0 8px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#5D6973);font-weight:700}
.red-cae{border:1px solid color-mix(in srgb,var(--crit,#D33D43) 28%,var(--line,#d8dee5));background:color-mix(in srgb,var(--crit,#D33D43) 6%,transparent);border-radius:12px;padding:10px 12px}.red-cae p{margin:0 0 6px}.red-cae p b{color:var(--crit,#D33D43)}.red-cae .red-ayuda{margin:0 0 6px}.red-cae .red-mas{margin:4px 0}.red-cae .red-l li{padding:2px 0}.red-cae .red-g{margin-top:8px}
.red-ch{list-style:none;margin:0;padding:0}.red-ch li{position:relative;padding:5px 0 5px 22px;line-height:1.35}
.red-ch li::before{content:"";position:absolute;left:7px;top:0;bottom:0;width:2px;background:var(--line-strong,rgba(27,36,43,.17))}.red-ch li:first-child::before{top:14px}.red-ch li:last-child::before{bottom:calc(100% - 14px)}
.red-ch li.p::after,.red-ch li.q::after{content:"";position:absolute;left:3px;top:10px;width:10px;height:10px;border-radius:3px;background:var(--glass-strong,#fff);border:2px solid var(--muted,#5D6973)}
.red-ch li.q::after{border-radius:50%;border-color:var(--ok,#1D9862);background:var(--ok,#1D9862)}.red-ch li.q.warn::after{border-color:var(--warn,#C08208);background:var(--warn,#C08208)}.red-ch li.q.crit::after{border-color:var(--crit,#D33D43);background:var(--crit,#D33D43)}.red-ch li.q.off::after{border-color:var(--muted,#5D6973);background:transparent}
.red-ch li.yo{background:var(--accent-soft,rgba(14,157,179,.12));border-radius:8px}.red-ch li.yo::after{border-color:var(--accent,#0E9DB3)}
.red-ch li.e{color:var(--muted,#5D6973);font-size:13px}.red-ch li.e i{display:inline-block;width:14px;height:5px;border-radius:3px;margin-right:7px;vertical-align:middle;border:1px solid rgba(0,0,0,.25)}
.red-ch a,.red-l a,.red-t a,.red-fib a{color:var(--accent-ink,#08788A);text-decoration:none;font-weight:600}.red-ch small,.red-l small{font:600 11px var(--f-mono,ui-monospace,monospace);color:var(--muted,#5D6973);margin-right:6px}
.red-ch li.p a{color:inherit;font-weight:500}.red-ch li.p a b{font-weight:700}
.red-f{display:block;margin:0 0 10px}.red-f>span{display:block;font-size:12.5px;color:var(--muted,#5D6973);margin-bottom:4px}.red-f small{font-size:11.5px}.red-f input,.red-f select{width:100%}
.red-g{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}.red-g select{flex:1;min-width:0}.red-g2{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}.red-g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0 10px;margin-top:10px}
.red-stp{display:flex;gap:4px}.red-stp select{flex:1;min-width:0}.red-stp .red-b{padding:8px 10px}
.red-rows{margin:10px 0}.red-row{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--line,rgba(27,36,43,.09))}.red-row dt{color:var(--muted,#5D6973)}.red-row dd{margin:0;text-align:right;font-weight:600}
.red-ayuda,.red-nada{color:var(--muted,#5D6973);font-size:13px;line-height:1.45;margin:10px 0}.red-ayuda.on{color:var(--accent-ink,#08788A);font-weight:600}
.red-l{list-style:none;margin:0;padding:0}.red-l li{padding:6px 0;border-bottom:1px solid var(--line,rgba(27,36,43,.09))}.red-l i.crit{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--crit,#D33D43);margin-right:8px}
.red-l.pop{position:absolute;right:0;top:calc(100% + 6px);z-index:5;width:min(440px,86vw);max-height:300px;overflow:auto;background:var(--glass-strong,#fff);border:1px solid var(--line-strong,rgba(27,36,43,.17));border-radius:12px;padding:4px 12px;box-shadow:var(--shadow,0 12px 32px rgba(20,32,42,.14))}
.red-pill{font-size:12px;font-weight:700;padding:2px 9px;border-radius:20px;background:var(--ok-soft,rgba(29,152,98,.12));color:var(--ok,#1D9862)}.red-pill.crit{background:var(--crit-soft,rgba(211,61,67,.12));color:var(--crit,#D33D43)}
.t-ok{color:var(--ok,#1D9862);font-weight:600}.t-warn{color:var(--warn,#C08208);font-weight:600}.t-crit{color:var(--crit,#D33D43);font-weight:600}.red-mut{color:var(--muted,#5D6973)}.red-mono{font-family:var(--f-mono,ui-monospace,monospace)}
.red-tw{overflow:auto;border:1px solid var(--line,rgba(27,36,43,.09));border-radius:12px}
.red-t{width:100%;border-collapse:collapse;font-size:13px}.red-t th{position:sticky;top:0;text-align:left;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#5D6973);background:var(--glass-strong,#fff);padding:9px 10px;white-space:nowrap}
.red-t td{padding:8px 10px;border-top:1px solid var(--line,rgba(27,36,43,.09));vertical-align:top}.red-t .n{text-align:right;font-variant-numeric:tabular-nums}.red-t tr.lib td{color:var(--muted,#5D6973)}
.red-hc{display:inline-block;width:12px;height:12px;border-radius:50%;border:1px solid rgba(0,0,0,.3);box-shadow:0 0 0 1px rgba(255,255,255,.35);margin-right:7px;vertical-align:-2px}
.red-fib{margin-bottom:22px}.red-fib header{display:flex;gap:6px 14px;flex-wrap:wrap;align-items:baseline;margin-bottom:8px}.red-fib header b{font-size:16px}.red-fib header span{color:var(--muted,#5D6973);font-size:13px}
.red-spark{margin:4px 0 12px;font-size:12.5px}.red-spk{display:block;width:100%;height:64px;border-bottom:1px solid var(--line,rgba(27,36,43,.09))}.red-spk .spk-a{fill:var(--accent,#13A9BE);opacity:.12}.red-spk .spk-in{fill:none;stroke:var(--accent,#13A9BE);stroke-width:1.6;vector-effect:non-scaling-stroke}.red-spk .spk-out{fill:none;stroke:var(--muted,#5D6973);stroke-width:1.2;stroke-dasharray:3 2;vector-effect:non-scaling-stroke}
.red-spkl{display:flex;gap:6px 14px;flex-wrap:wrap;margin-top:5px;color:var(--muted,#5D6973);font-size:12px}.red-spkl i{display:inline-block;width:12px;height:0;border-top:2px solid var(--accent,#13A9BE);vertical-align:middle;margin-right:5px}.red-spkl i.spk-out{border-top:2px dashed var(--muted,#5D6973)}.red-spkl span:last-child{margin-left:auto}
.red-rev{max-width:900px}.red-rk{display:grid;grid-template-columns:minmax(210px,1.6fr) repeat(3,1fr);gap:10px;margin:4px 0 12px}.red-rk>div{border:1px solid var(--line-strong,rgba(27,36,43,.17));border-radius:14px;padding:12px 14px;display:grid;gap:2px;align-content:start}
.red-rk b{font-size:26px;line-height:1.1;font-variant-numeric:tabular-nums}.red-rk span{font-size:12.5px;color:var(--muted,#5D6973)}.red-rbar{height:6px;border-radius:6px;background:var(--line,rgba(27,36,43,.09));margin-top:8px;overflow:hidden}.red-rbar i{display:block;height:100%;border-radius:6px;background:var(--accent,#0B5FFF)}
.red-rn.crit b{color:var(--crit,#D33D43)}.red-rn.warn b{color:var(--warn,#C08208)}.red-rk .cero b{color:var(--muted,#5D6973)}.red-ok{color:var(--ok,#1D9862);font-weight:600;margin:14px 0}
.red-rg{margin:12px 0;border:1px solid var(--line,rgba(27,36,43,.09));border-radius:14px;padding:12px 14px}.red-rg h4{margin:0;font-size:14px;display:flex;align-items:center;gap:8px}.red-rg h4 i{width:9px;height:9px;border-radius:50%;background:var(--warn,#C08208);flex:none}.red-rg.crit h4 i{background:var(--crit,#D33D43)}.red-rg.falta h4 i{background:var(--muted,#5D6973)}
.red-rg h4 b{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--muted,#5D6973)}.red-rg p{margin:4px 0 6px;font-size:13px;color:var(--muted,#5D6973);line-height:1.4}.red-rg li{display:flex;gap:10px;justify-content:space-between}.red-rg li a{min-width:0;overflow-wrap:anywhere;font-weight:500}.red-rg li b{color:var(--muted,#5D6973);font-variant-numeric:tabular-nums}.red-rg li:last-child{border-bottom:0}
.red-rf{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-top:12px}.red-rf .red-rg{margin:0}.red-tabs i.crit{background:var(--crit,#D33D43);color:#fff}.red-tabs i.warn{background:var(--warn-soft,rgba(192,130,8,.16));color:var(--warn,#C08208)}.red-tabs i.ok{background:var(--ok-soft,rgba(29,152,98,.12));color:var(--ok,#1D9862)}
@media(max-width:640px){.red-rk{grid-template-columns:repeat(3,1fr)}.red-rp{grid-column:1/-1}.red-rk b{font-size:22px}}
.red-top{align-items:center;padding:10px 16px 8px}.red.angosto .red-top{align-items:stretch}.red-tt{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap;min-width:0}.red-tt .red-eb{flex-basis:100%}.red-tt h3{margin:0;font-size:19px;min-width:0}.red-tt h3 span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.red-tt .red-sub{white-space:nowrap}
.red-sw{display:inline-flex}.red-sw select{max-width:190px;min-height:34px;border:1px solid var(--line-strong,#c9cfd4);border-radius:10px;background:var(--glass-strong,#fff);color:inherit;font:inherit;padding:4px 8px}
.red-body.sinlado{grid-template-columns:minmax(0,1fr)}.red-body.sinlado .red-lado{display:none}.red-body.sinlado .red-iradd{display:inline-flex!important;align-items:center;background:var(--accent,#0B5FFF)!important;color:#fff!important;border-color:transparent!important;font-weight:700}
.red-lado{position:relative}.red-lx{position:absolute;right:12px;top:10px;z-index:2;display:inline-flex;align-items:center;gap:2px;border:0;background:none;color:var(--muted,#5D6973);font:600 12.5px var(--f-ui,inherit);padding:4px 6px;border-radius:8px;cursor:pointer}.red-lx:hover{color:var(--accent,#0B5FFF);background:var(--accent-soft,rgba(11,95,255,.1))}
.red-add{display:grid;gap:8px}.red-add>input{width:100%;min-height:40px;padding:8px 12px;border:1px solid var(--line-strong,#c9cfd4);border-radius:12px;background:var(--glass-strong,#fff);color:inherit;font:inherit}.red-add>input:focus{outline:2px solid var(--accent,#0B5FFF);outline-offset:-1px}
.red-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px 1px 4px;margin:0 -2px;scroll-snap-type:x proximity;-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent)}.red-chips::-webkit-scrollbar{display:none}
.red-chips button{flex:none;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border:1px solid var(--line-strong,#c9cfd4);border-radius:999px;background:transparent;color:inherit;font:600 13px var(--f-ui,inherit);white-space:nowrap;cursor:pointer;scroll-snap-align:start}.red-chips button i{font-style:normal;font-weight:600;font-size:11.5px;opacity:.6}
.red-chips button:hover{border-color:var(--accent,#0B5FFF)}.red-chips button.on{background:var(--accent,#0B5FFF);border-color:var(--accent,#0B5FFF);color:#fff}.red-chips button.on i{opacity:.85}
.red-add .red-gal{grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;padding:0}.red-add .red-gal button{grid-template-rows:46px auto auto;align-content:start;min-height:108px;padding:8px 9px}.red-add .red-gal svg{max-height:40px;align-self:center}.red-add .red-ayuda{margin:0}.red-add.busca .red-chips{display:none}
.red-mapa{display:grid;gap:6px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--surface);margin:2px 0 10px}.red-mapa b{font-weight:600;overflow-wrap:anywhere}.red-mapa ul{margin:0;padding-left:18px;display:grid;gap:3px;font-size:13.5px}.red-mapa .red-mal{color:var(--muted);max-height:220px;overflow:auto}.red-mapa .red-c{display:grid;gap:4px}.red-mapa .red-c span{font-size:12.5px;color:var(--muted)}
.red-lnk{border:0!important;background:none!important;color:var(--accent,#0B5FFF)!important;padding:4px 0!important;min-height:0!important}
.red-mp2{display:grid;gap:8px;margin:2px 0 12px}.red-mph{display:flex;gap:6px}.red-mph input{flex:1;min-width:0;min-height:40px;padding:8px 12px;border:1px solid var(--line-strong,#c9cfd4);border-radius:12px;background:var(--glass-strong,#fff);color:inherit;font:inherit}.red-mph .red-b{min-height:40px;flex:none}
.red-ml2{list-style:none;margin:0;padding:0;max-height:320px;overflow:auto;border:1px solid var(--line-strong,#c9cfd4);border-radius:12px;background:var(--glass-strong,#fff)}.red-ml2 li+li{border-top:1px solid var(--line,rgba(27,36,43,.09))}
.red-ml2 button{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:7px 12px;border:0;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}.red-ml2 button:hover,.red-ml2 button:focus-visible{background:var(--accent-soft,rgba(11,95,255,.08));outline:none}.red-ml2 button.on{background:var(--accent-soft,rgba(11,95,255,.1));color:var(--accent,#0B5FFF)}
.red-mlt{flex:1;min-width:0;display:grid;gap:1px}.red-mlt b{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.red-mlt small{font-size:12.5px;color:var(--muted,#5D6973)}.red-ml2 button.on small{color:inherit;opacity:.8}.red-ml2 svg{flex:none}
.red-iradd{display:none!important}.red.angosto .red-iradd{display:inline-flex!important;align-items:center;background:var(--accent,#0B5FFF)!important;color:#fff!important;border-color:transparent!important;font-weight:700}
.red-menu{width:max-content;max-width:min(340px,calc(100vw - 24px))}.red-menu svg{flex:none}.red-mapa{margin:0 0 18px}.red-mapa .red-tw{padding:6px}.red-mp{display:block;max-width:none}.mp-n{cursor:pointer}.mp-n rect{fill:var(--glass-strong,#fff);stroke:var(--line-strong,rgba(27,36,43,.17))}.mp-n.yo rect{stroke:var(--accent,#0B5FFF);stroke-width:2}.mp-n:hover rect{stroke:var(--accent,#0B5FFF)}
.mp-t{font:600 12.5px var(--f-ui,system-ui);fill:var(--ink,currentColor)}.mp-s{font:11px var(--f-ui,system-ui);fill:var(--muted,#5D6973)}.mp-et{font:10.5px var(--f-ui,system-ui);fill:var(--muted,#5D6973)}.mp-d{fill:#9aa3ab}.mp-d.ok{fill:var(--ok,#1D9862)}.mp-d.crit{fill:var(--crit,#D33D43)}.mp-d.warn{fill:var(--warn,#C08208)}
.mp-e{fill:none;stroke-width:2;stroke:var(--accent,#0B5FFF)}.mp-e.fo{stroke:#D9A90B}.mp-e.crit{stroke:var(--crit,#D33D43);stroke-dasharray:5 4}.red-spkl i.mp-l{width:16px;border-top:2px solid var(--accent,#0B5FFF)}.red-spkl i.mp-l.fo{border-color:#D9A90B}.red-spkl i.mp-l.crit{border-top:2px dashed var(--crit,#D33D43)}
.red-aviso{color:var(--warn,#C08208);font-weight:600}.red-sug{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.red-sug small{flex-basis:100%;order:3}.red-sug .red-b{margin-left:auto;padding:4px 10px;font-size:12.5px}
.red-hoja{display:none}
@media (max-width:860px){.red{max-height:calc(100dvh - 86px)}.red-top{flex-direction:column;gap:10px;padding:12px 12px 8px}.red-tools{justify-content:flex-start;width:100%}.red-tools>select{flex:1 1 0;min-width:0}.red-q{order:3;flex:1 1 100%}.red-q input{width:100%}.red-l.pop{left:0;right:auto}.red-b span{display:none}.red-x{position:absolute;top:10px;right:10px}
  .red-tabs{padding:0 8px}.red-body{display:block;overflow:auto}.red-fr{padding:10px 8px;overflow-x:auto;overflow-y:visible}.red-lado{border-left:0;border-top:1px solid var(--line,rgba(27,36,43,.09));overflow:visible;padding:14px 12px 24px}.red-body.uno{padding:10px}.red-g4{grid-template-columns:1fr 1fr}.red-tt h3{padding-right:44px}}
.red.angosto .red-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:0 10px}.red.angosto .red-tabs::-webkit-scrollbar{display:none}.red.angosto .red-tabs>button{flex:none;white-space:nowrap;padding:9px 9px}.red.angosto .red-top{position:relative}.red.angosto .red-more{position:static}.red.angosto .red-menu{left:12px;right:auto;top:calc(100% - 4px);max-width:calc(100% - 24px)}.red.angosto .red-top{flex-direction:column;gap:10px}.red.angosto .red-tools{justify-content:flex-start;width:100%}.red.angosto .red-q{order:-1;flex:1 1 200px;min-width:0}.red.angosto .red-q input{width:100%}.red.angosto .red-body{display:block;overflow:auto}.red.angosto .red-fr{overflow-x:auto;overflow-y:visible}
.red.angosto .red-lado{border-left:0;border-top:1px solid var(--line,rgba(27,36,43,.09));overflow:visible}.red.angosto .red-rk{grid-template-columns:repeat(3,1fr)}.red.angosto .red-rp{grid-column:1/-1}
@media (prefers-reduced-motion:reduce){.r-p.crit .r-led{animation:none}}
@media print{html.red-imp,html.red-imp body{height:auto!important;overflow:visible!important;position:static!important;background:#fff!important}html.red-imp body>*:not(.red-hoja){display:none!important}
  html.red-imp .red-hoja{display:block!important;color:#111;font:12px/1.4 system-ui,sans-serif;padding:0}.red-hoja h1{font-size:20px;margin:0}.red-hoja h2{font-size:16px;margin:18px 0 2px}.red-hoja h3{font-size:13px;margin:12px 0 6px}.red-hoja .sub{color:#555;margin:2px 0 8px}
  .red-hoja section{break-inside:auto;page-break-inside:auto}.red-hoja .fr{max-width:150mm;break-inside:avoid}.red-hoja .red-svg{width:100%!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  .red-hoja .red-tw{border:0;overflow:visible}.red-hoja .red-t{font-size:10px}.red-hoja .red-t th{position:static;background:#eee;color:#222;print-color-adjust:exact;-webkit-print-color-adjust:exact}.red-hoja .red-t td,.red-hoja .red-t th{border:1px solid #bbb;padding:3px 5px}.red-hoja .red-fib header span{color:#444}.red-hoja a{color:inherit;text-decoration:none}}
@media print{.red-hoja .res{font-weight:600;margin:0 0 10px}.red-hoja .etq{display:grid;grid-template-columns:repeat(4,1fr)}.red-hoja .etq>div{border:.3mm dashed #999;padding:1.5mm 2.5mm;height:13mm;overflow:hidden;break-inside:avoid;display:grid;align-content:center;gap:.6mm}.red-hoja .etq b{font:700 11pt/1.1 system-ui,sans-serif;white-space:nowrap;overflow:hidden}.red-hoja .etq span{font-size:6.5pt;color:#333;white-space:nowrap;overflow:hidden}
  .red-hoja .qrs{display:grid;grid-template-columns:repeat(2,1fr);gap:6mm}.red-hoja .qr1{display:flex;gap:4mm;align-items:center;border:.3mm solid #999;border-radius:3mm;padding:4mm;break-inside:avoid}.red-hoja .qr1 svg{width:36mm;height:36mm;flex:none}.red-hoja .qr1 b{display:block;font:700 18pt/1.1 system-ui,sans-serif;overflow-wrap:anywhere}.red-hoja .qr1 span{display:block;font-size:10pt;margin:1mm 0 2mm}.red-hoja .qr1 small{display:block;font-size:7.5pt;color:#444;line-height:1.3}.red-hoja .qr1 em{display:block;font:700 11pt system-ui,sans-serif;font-style:normal;margin-top:2mm;letter-spacing:-.02em}}
`; document.head.appendChild(s); }

// un rack «de prueba» que en la maqueta es un gabinete: pasa a gabinete con su placa y sus equipos se acomodan en la placa (no se pierde nada)
function aGabinete(c, dim) { if (!c || c.dim) return false; c.dim = dim; c.items = c.items.filter(it => !soloRack(it.type)); const its = c.items.slice().sort((a, b) => (a.u || 0) - (b.u || 0)); for (const it of its) { delete it.x; delete it.y; } for (const it of its) { const h = gHueco(c, it); if (h) { it.x = h[0]; it.y = h[1]; } } return true; }
function conexionDe(W, nombre) { const H = { cabs: W.cabs || {} }, nm = String(nombre || '').trim().toLowerCase(); if (!nm) return null; const x = (W.campo || []).find(y => [y.id, y.nombre].some(v => v && String(v).trim().toLowerCase() === nm)); const id = x ? x.id : nombre;
  const w = dondeCampo(H, id); if (!w.length && !x) return null; return { id, campo: !!x, cid: w.length ? w[0][0] : null, iid: w.length ? w[0][1].iid : null, pid: w.length ? w[0][2] : null, txt: w.length ? w.map(([cid, it, pid]) => cid + ' · ' + corto(nomIt(it), 22) + ' · ' + nomP(it, pid)).join(' / ') : 'Sin conectar' }; }
window.OndiRed = { v: 1, impacto, impTxt, enlazar, desenlazar, CAT, GABD, CEST, gabTxt, dimLee, vivoResumen, REV, registrar, pintar, conexionDe, cadena, filas, hilos, frente, arbol, alPrincipal, aGabinete, revisar, qrSvg, gab3d, rack3d,
  // lo que usan «Toda la red» (redes.js) y «Armar los racks» (armado.js)
  lib: { esc, corto, may, CAT, ACT, tb, esPP, esSW, nomIt, uTx, itemDe, campoL, tcNom, tcOpts, TCN, siteRack, siteEq, sitesDe, sitesDL, dondeCampo, todosDevs, nomDev, otro, medio, snd, relPs, relSwPs, relCur, relAv, relDest, relConectar, relSaltar, relAtras, relEmpezar, relDestino, relNom, confirmado, pasaEquipo, mapaDevs, activo: () => ACTIVO, COL, CERT, POE, EST, hiloTxt, cadena, docu, pd, lk, puertos, nomP, noEntra, entra, nuevoIid, ifDe, vivoIt, vlanTxt, normMac, ipOk, macOk, dias, fechaTxt, hojaImp, mapaRed, enlacesDe, tablaEnlaces, tablaFibras, tablaCables, tablaEnergia, frente, filas, conexiones, revisar, qrSvg, guarda, hiloCol, enlazarVisto, quitaEnl, css } };
})();