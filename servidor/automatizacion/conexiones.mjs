import { probarInstagram } from './instagram.mjs';
import { quienEs } from './cuentas.mjs';
// Probar una conexión (una clave de una empresa) y decir en palabras qué hacer cuando algo falla.
// Lo que más se queja la gente de las otras plataformas: claves que vencen sin avisar y errores que no explican nada.

// Cada conexión conocida se prueba con un pedido que solo lee. Las demás (las de módulos propios) solo se abren: sirve para saber
// que la llave del motor las puede leer (por ejemplo, después de mudar el servidor).
const PRUEBAS = {
  groq: (p, k) => p.http('https://api.groq.com/openai/v1/models', { metodo: 'GET', headers: { authorization: 'Bearer ' + k }, tiempo: 15 }).then((r) => `Responde · ${r?.data?.length ?? '?'} modelos`),
  gemini: (p, k) => p.http('https://generativelanguage.googleapis.com/v1beta/openai/models', { metodo: 'GET', headers: { authorization: 'Bearer ' + k }, tiempo: 15 }).then(() => 'Responde'),
  anthropic: (p, k) => p.http('https://api.anthropic.com/v1/models?limit=1', { metodo: 'GET', headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01' }, tiempo: 15 }).then(() => 'Responde'),
  evolution: async (p) => { const L = await p.wa.instancias(); return L.length ? L.map((i) => `${i.nombre}: ${i.conectada ? 'conectado' : 'DESCONECTADO'}`).join(' · ') : 'Responde, sin números cargados'; },
  entrada: (p) => p.olumi({ modo: 'contexto', de: '+59800000000', nombre: 'Prueba de conexión' }).then(() => 'Olumi responde'),
  instagram: probarInstagram,
};

export async function probarConexion(ctx, nombre) {
  let clave; try { clave = ctx.clave(nombre); } catch (e) { if (/volver a entrar|aplicación/.test(e.message)) return { ok: false, detalle: pista(e.message) || e.message }; return { ok: false, detalle: 'No se puede abrir: fue cargada con otra llave del motor. Cargala de nuevo.' }; }
  const prov = ctx.cuenta?.(nombre), prueba = prov ? () => quienEs(ctx.red, prov, clave) : PRUEBAS[nombre];
  if (!prueba) return { ok: true, detalle: 'Guardada y legible por el motor' };
  try {
    const detalle = String(await prueba(ctx.p, clave)).slice(0, 300);
    return { ok: !/DESCONECTADO/.test(detalle), detalle };
  } catch (e) { const m = String(e?.message || e).slice(0, 200); return { ok: false, detalle: pista(m) || m }; }
}

// De un mensaje de error técnico a «qué hacer», en palabras. Sin IA: es una tabla, así que es instantáneo y siempre dice lo mismo.
const PISTAS = [
  [/falta la clave «([^»]+)»/, (m) => `Falta cargar la clave «${m[1]}» de esta empresa: entrá a Conexiones y cargala.`],
  [/no aceptó el usuario o la clave/, () => 'La casilla de correo no aceptó el usuario o la clave: revisá el usuario del paso y cargá de nuevo la clave en Conexiones.'],
  [/respondió 40[13]|invalid.{0,12}(api.?key|token)|unauthorized|authentication/i, () => 'El otro servicio rechazó la clave: venció o está mal. Cargala de nuevo en Conexiones y tocá «Probar».'],
  [/hay que volver a entrar|vencido: volvé a entrar/, () => 'El permiso de esa cuenta venció: en Conexiones tocá «Volver a entrar».'],
  [/falta cargar la aplicación|no reconoce la aplicación/, () => 'En Conexiones, arriba, revisá la aplicación de Google o Microsoft (identificador y secreto).'],
  [/no es una cuenta de Google o Microsoft|necesita una cuenta de/, () => 'Ese paso usa una cuenta: en Conexiones tocá «Entrar con Google» o «Entrar con Microsoft» y elegila en el paso.'],
  [/^MCP:.*(no contestó como|respondió 40[45])/, () => 'Esa dirección no es la de un servidor MCP: copiala de nuevo de la página del servicio (suele terminar en /mcp).'],
  [/respondió 404/, () => 'La dirección a la que se llamó no existe: revisá la dirección del paso (o el nombre del número de WhatsApp).'],
  [/respondió 429|rate.?limit|quota|insufficient/i, () => 'El otro servicio dice que son demasiados pedidos o que se acabó el cupo. Girvo reintenta solo; si se repite, revisá el plan de ese servicio.'],
  [/respondió 5\d\d/, () => 'El otro servicio está con problemas. Girvo reintenta solo; acá no hay nada que cambiar.'],
  [/timeout|timed out|aborted|tardó demasiado/i, () => 'El otro servicio tardó demasiado en contestar. Girvo reintenta solo.'],
  [/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|fetch failed|cortó la conexión/i, () => 'No se pudo llegar al servicio: la dirección está mal escrita o el servicio está apagado.'],
  [/direcciones internas|dirección no permitida|la dirección no es válida/, () => 'Esa dirección no se puede usar: tiene que ser una dirección pública que empiece con https://.'],
  [/no tiene número conectado|DESCONECTADO/, () => 'Ese WhatsApp está desconectado: hay que volver a escanear el código QR.'],
  [/el agente elegido no existe/, () => 'El paso «Agente» no tiene un agente elegido (o se borró): abrí el paso y elegí uno.'],
  [/el flujo elegido no existe|no empieza con «Cuando lo llama otro flujo»/, () => 'Revisá el paso «Correr otro flujo»: el flujo elegido tiene que ser de la misma empresa y empezar con «Cuando lo llama otro flujo».'],
  [/no es de esta empresa/, () => 'Ese número de WhatsApp no está entre los de la empresa: elegí uno de los suyos o pedile a Unity Tech que lo sume.'],
  [/solo la usan los pasos de|solo se puede usar con/, () => 'Esa conexión es para otra cosa y no se manda a cualquier dirección: cargá una clave propia de ese servicio en Conexiones.'],
  [/no hay una tabla «|no tiene una columna «|es una columna de «/, () => 'Revisá el nombre de la tabla y de las columnas: tienen que estar igual que en la sección «Datos».'],
  [/no es una fecha/, () => 'Ese dato no llegó como una fecha. Va como 24/12/2026 o 24/12/2026 15:30: mirá en «Datos» del paso anterior qué llegó.'],
  [/no cifra la conexión|para mandar correo es 465/, () => 'Probá con el puerto 465 (o 587) y el servidor de salida que te dio quien te da el correo.'],
  [/la caja donde corre el código/, () => 'El lugar donde corre el paso «Código» está apagado en el servidor: avisale a Unity Tech.'],
  [/código:/, () => 'El paso «Código» falló por lo que está escrito adentro: el mensaje dice qué fue. Abrilo, corregilo y probalo de nuevo con «Probar».'],
  [/fórmula:/, () => 'La fórmula del paso «Calcular» tiene algo mal escrito: revisala (se pueden usar + - * / y los nombres de los datos).'],
  [/no es un JSON válido/, () => 'Lo que llegó no tenía el formato esperado. Mirá «Datos» del paso anterior para ver qué llegó de verdad.'],
  [/bloque desconocido|ya no está en el dibujo/, () => 'El dibujo cambió mientras este mensaje estaba en camino. Probá de nuevo con el dibujo actual.'],
  [/ningún modelo respondió/, () => 'Ninguna IA contestó: revisá en Conexiones que las claves de IA estén en verde.'],
  [/acá no se puede esperar una aprobación/, () => 'Este flujo contesta en el momento, así que no puede esperar una aprobación: sacale «Esperar mi aprobación» a ese paso.'],
];
export const pista = (mensaje) => { for (const [re, f] of PISTAS) { const m = String(mensaje || '').match(re); if (m) return f(m); } return ''; };
