// Motor común (beta) · el Worker que piensa los muebles de todos los ambientes de un plano, para no trabar la pantalla (planoapiezas.js, vestir).
import { amueblarTodo } from './planoapiezas.js?v=dadd0ea4';
import { amueblarRecinto } from './ambientes.js?v=dadd0ea4';
self.onmessage = async ({ data: { recintos, piezas } }) => { try { self.postMessage({ R: await amueblarTodo(recintos, piezas, amueblarRecinto, (k, n) => self.postMessage({ k, n })) }); } catch (e) { self.postMessage({ error: String((e && e.message) || e) }); } };
