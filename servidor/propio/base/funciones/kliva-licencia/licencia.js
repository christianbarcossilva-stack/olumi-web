// Firma de licencias de Kliva en línea. Mismo formato que scripts/license.js: base64url(JSON) + "." + firma Ed25519.
// Solo usa WebCrypto, así corre igual en la función de Supabase (Deno) y en las pruebas (Node).
const enc = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const b64u = bytes => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const raw = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

/** Par de claves nuevo: { pkcs8, spki } en base64. La privada no sale nunca del servidor. */
export async function nuevaClave() {
  const k = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
  return { pkcs8: b64(await crypto.subtle.exportKey('pkcs8', k.privateKey)), spki: b64(await crypto.subtle.exportKey('spki', k.publicKey)) };
}
export const pem = spki => `-----BEGIN PUBLIC KEY-----\n${spki}\n-----END PUBLIC KEY-----\n`;

export async function firmar(clave, { customer, plan, maxDevices, expires }) {
  const key = await crypto.subtle.importKey('pkcs8', raw(clave.pkcs8), 'Ed25519', false, ['sign']);
  const id = [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('');
  const payload = b64u(enc.encode(JSON.stringify({ id, customer, plan, maxDevices, issued: Date.now(), expires })));
  return { id, token: `${payload}.${b64u(await crypto.subtle.sign('Ed25519', key, enc.encode(payload)))}` };
}

/** Suma meses de calendario (el 31 de enero más un mes es el último día de febrero). */
export function masMeses(desde, meses) {
  const d = new Date(desde), dia = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + meses);
  d.setUTCDate(Math.min(dia, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}
