// cobro-avisos y ventas-enviar: sin la llave de tareas no hacen ni cuentan nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

for (const f of ['cobro-avisos', 'ventas-enviar']) test(f + ' · solo entra el reloj de la base, con su llave', async () => {
  const LLAVE = 'a'.repeat(64); let guardada = LLAVE, tocadas = [], correos = 0, atender;
  const db = { auth: { getUser: async () => ({ data: { user: null } }) }, from: (t) => { tocadas.push(t); const q = new Proxy({}, { get: (_, k) => k === 'then' ? (ok) => Promise.resolve({ data: [], count: 0 }).then(ok)
    : k === 'maybeSingle' ? async () => ({ data: t === 'ondi_config' && guardada ? { v: guardada } : null }) : () => q }); return q; } };
  globalThis.__t = { createClient: () => db, nodemailer: { createTransport: () => ({ sendMail: async () => { correos++; return {}; } }) } };
  globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: 'http://base', SMTP_PASS: 'x' }[k]) }, serve: (g) => { atender = g; } };
  globalThis.fetch = async () => ({ ok: false });
  const src = readFileSync(new URL(`../../propio/base/funciones/${f}/index.ts`, import.meta.url), 'utf8')
    .replace(/import \{ createClient \}.*\n/, 'const { createClient } = globalThis.__t;\n').replace(/import nodemailer.*\n/, 'const nodemailer = globalThis.__t.nodemailer;\n');
  await import('data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(src) + '\n//' + f).toString('base64'));
  const pedir = (h = {}, b = {}) => atender(new Request('http://x', { method: 'POST', headers: h, body: JSON.stringify(b) }));
  for (const h of [{}, { 'x-ut-tarea': 'b'.repeat(64) }, { 'x-ut-tarea': '' }]) { tocadas = []; const r = await pedir(h); assert.equal(r.status, 401); assert.deepEqual(tocadas, ['ondi_config'], 'no miró nada más'); assert.deepEqual(await r.json(), { error: 'No autorizado.' }); }
  guardada = ''; assert.equal((await pedir({ 'x-ut-tarea': '' })).status, 401, 'sin llave cargada no entra nadie');
  guardada = LLAVE; assert.equal((await pedir({ 'x-ut-tarea': LLAVE })).status, 200, 'el reloj sí');
  if (f === 'ventas-enviar') assert.equal((await pedir({}, { prueba: 'a@b.uy' })).status, 403, 'la prueba sigue pidiendo administrador');
  assert.equal(correos, 0);
});
