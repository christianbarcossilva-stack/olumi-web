// Girvo · Instagram (mensajes directos de la cuenta del negocio), listo para conectar: falta la cuenta de Meta, no hay ninguna clave cargada.
// Usa la «API de Instagram con inicio de sesión de Instagram» (Meta):
//   · Entra: Meta manda cada mensaje a https://unitytech.uy/h/<token del flujo> (POST, firmado con X-Hub-Signature-256 = HMAC del secreto de la
//     app). Antes de mandar nada, Meta verifica la dirección con un GET (hub.mode=subscribe, hub.verify_token, hub.challenge): la palabra
//     de verificación es el mismo token del flujo.
//   · Sale: POST https://graph.instagram.com/<versión>/me/messages { recipient: { id }, message: { text } } con «Authorization: Bearer <token>».
//     Meta solo deja contestar dentro de las 24 h desde el último mensaje de la persona.
// En Conexiones: «instagram» (el token de la cuenta) e «instagram_secreto» (el secreto de la app, para comprobar la firma).
// Sin el secreto cargado no se acepta nada: un mensaje sin firma válida no arranca el flujo.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const IG_VERSION = 'v26.0';
const corto = (t, n = 90) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const plantilla = (s, d) => String(s ?? '').replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, r) => { const v = String(r).split('.').reduce((o, k) => (o == null || !Object.hasOwn(Object(o), k) ? undefined : o[k]), d); return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); });

// ¿La firma de Meta es la del secreto de la app? (comparación en tiempo constante)
export function firmaValida(crudo, firma, secreto) {
  if (!secreto || !crudo || !/^sha256=[a-f0-9]{64}$/i.test(String(firma || ''))) return false;
  const a = Buffer.from(createHmac('sha256', secreto).update(crudo, 'utf8').digest('hex')), b = Buffer.from(String(firma).slice(7).toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

// Lo mismo que controla «Responder por WhatsApp» antes de mandar: sin frases de robot, sin listas, una pregunta como mucho, corto.
export const textoMalo = (t) => !t || /a la brevedad|estimad|su solicitud|hemos recibido|gracias por (comunicarte|escribir|contactarte)|marca (1|uno)|asistente virtual/.test(norm(t))
  || (t.match(/\?/g) || []).length > 1 || t.length > 320 || /^\s*([-•*]|\d+[).])\s/m.test(t);

export const BLOQUES_INSTAGRAM = {
  // Llega un mensaje directo. Toma el primer mensaje con texto del aviso (Meta puede juntar varios); no toma lo que manda la propia cuenta.
  'instagram.entra': {
    meta: true,
    disparo(b, aj, ahora) {
      if (!b || b.object !== 'instagram' || !Array.isArray(b.entry)) return null;
      for (const e of b.entry) for (const m of Array.isArray(e?.messaging) ? e.messaging : []) {
        const msg = m?.message, de = String(m?.sender?.id || '');
        if (!msg || msg.is_echo || msg.is_deleted || !/^\d{5,30}$/.test(de) || de === String(e.id || '')) continue;
        const texto = String(msg.text || '').trim().slice(0, 4000), adj = Array.isArray(msg.attachments) && msg.attachments.length;
        if (!texto && !adj) continue;
        return { canal: 'instagram', cuenta: String(e.id || ''), de, nombre: '', tipo: 'cliente', texto: texto || '📷 (mandó una foto o un archivo)', msgId: String(msg.mid || '').slice(0, 200), llego: ahora, esAudio: false };
      }
      return null;
    },
    resumen: (d) => `Llegó un mensaje de Instagram: «${corto(d.texto, 60)}»`,
  },
  // Contesta por Instagram a quien escribió. Con «Esperar mi aprobación» (prendido de fábrica) espera el OK de una persona.
  'instagram.responder': {
    async correr(ctx, d, aj) {
      const texto = plantilla(aj.texto ?? '{{agente.respuesta}}', d).trim(), a = String(d.de || '').replace(/\D/g, '');
      if (!texto) return { salida: 'fin', resumen: 'No había nada para mandar' };
      if (!a) return { salida: 'fin', resumen: 'No se sabe a quién contestar (falta el id de Instagram)' };
      if (textoMalo(texto)) return { salida: 'fin', resumen: `No se mandó: el texto no pasa el control (frases de robot, listas, más de una pregunta o muy largo): «${corto(texto, 60)}»` };
      if (Buffer.byteLength(texto) > 1000) return { salida: 'fin', resumen: 'No se mandó: Instagram acepta hasta 1000 letras' };
      if (aj.aprobar !== false && !ctx.sombra && !ctx.aprobado) return { espera: { resumen: `Contestarle por Instagram a ${a}`, detalle: { a, texto, canal: 'instagram' } } };
      const r = await ctx.p.web({ metodo: 'POST', url: `https://graph.instagram.com/${/^v\d+\.\d+$/.test(aj.version || '') ? aj.version : IG_VERSION}/me/messages`,
        cabeceras: { authorization: 'Bearer ' + ctx.clave(aj.conexion || 'instagram') }, cuerpo: JSON.stringify({ recipient: { id: a }, message: { text: texto } }) });
      return { resumen: `${r._sombra ? 'Habría contestado' : 'Contestó'} por Instagram: «${corto(texto, 70)}»` };
    },
  },
};

// Prueba de la conexión «instagram»: pregunta quién es la cuenta (solo lee).
export const probarInstagram = (p, k) => p.http(`https://graph.instagram.com/${IG_VERSION}/me?fields=user_id,username`, { metodo: 'GET', headers: { authorization: 'Bearer ' + k }, tiempo: 15 })
  .then((r) => (r?.username ? `Cuenta @${r.username}` : 'Responde'));
