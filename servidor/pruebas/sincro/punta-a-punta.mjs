// Girvo de verdad (servidor/automatizacion/sincro.mjs) contra el Postgres de prueba que arma probar-sql.sh: el cartero llama a las funciones
// de la base con los mismos nombres y argumentos que manda por la base propia (POST /rest/v1/rpc/<función> con un JSON), acá con psql.
// Lo corre probar-sql.sh al final (PGHOST y PGPORT apuntan a la base de prueba). No usa red.
import { execFileSync } from 'node:child_process';
import { crearCartero } from '../../automatizacion/sincro.mjs';

const A = '11111111-1111-4111-8111-111111111111';
const psql = (sql) => execFileSync('psql', ['-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt', '-c', sql], { encoding: 'utf8' }).trim();
const lit = (v) => (v == null ? 'null' : `'${String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/'/g, "''")}'`);
// como la base propia: rpc/<fn> con un JSON de argumentos con nombre, con la clave de servicio
const rpc = (fn, cuerpo) => { const args = Object.entries(cuerpo).map(([k, v]) => `${k} => ${lit(v)}`).join(', ');
  const out = psql(`set role service_role; select coalesce(json_agg(x), '[]')::text from (select * from ${fn}(${args})) x;`);
  const j = JSON.parse(out); return j.length === 1 && Object.keys(j[0]).length === 1 && fn !== 'ut_eventos_tomar' ? Object.values(j[0])[0] : j; };
const almacen = {
  eventosTomar: async (n) => rpc('ut_eventos_tomar', { n }),
  receta: async (fn, evento) => rpc(fn, { evento }),
  eventoFin: async (evento, est, res, hasta) => rpc('ut_evento_fin', { evento, est, res: res ?? null, hasta: hasta ?? null }),
};
let mal = 0; const ok = (c, t) => { console.log((c ? '   bien · ' : '   MAL · ') + t); if (!c) mal++; };
const cartero = crearCartero({ almacen, log: () => {} });

psql(`insert into ondi_alertas (org_id, site_id, uid, equipo, ip, desde) values ('${A}', 's1', 'unifi:pp01', 'Cámara entrada', '10.0.7.1', now() - interval '80 minutes'), ('${A}', 's1', 'unifi:pp02', 'Cámara salida', '10.0.7.2', now() - interval '20 minutes');`);
psql(`set role service_role; select ut_evento('${A}', 'kliva', 'kliva.puerta.forzada', 'kliva:prueba:1', 's1', '{"puerta": "Portón"}');`);
const n = await cartero.vuelta();
ok(n === 3, `Girvo tomó las 3 notas que tocaban (${n})`);
const t = psql(`select data->>'numero' || ' · ' || (data->>'titulo') from docs where col = 'tickets' and data#>>'{ondi,equipos,0,uid}' = 'unifi:pp01';`);
ok(/^T-\d{4} · Equipo caído: Cámara entrada · Parque Norte$/.test(t), `la de 80 min abrió el ticket: ${t}`);
ok(psql(`select estado from ut_eventos where datos->>'uid' = 'unifi:pp02';`) === 'pendiente', 'la de 20 min espera');
ok(psql(`select estado || ' · ' || (resultado->>'motivo') from ut_eventos where tipo = 'kliva.puerta.forzada';`) === 'ignorado · no hay receta para «kliva.puerta.forzada»', 'lo que todavía no tiene receta queda «ignorado» (con ut_evento_fin)');
psql(`update ondi_alertas set volvio = now() where uid = 'unifi:pp01';`);
await cartero.vuelta();
ok(/volvió [0-2]\d:[0-5]\d, estuvo caído 80 min/.test(psql(`select data->>'descripcion' from docs where col = 'tickets' and data#>>'{ondi,equipos,0,uid}' = 'unifi:pp01';`)), 'cuando vuelve, Girvo lleva la nota y queda anotado en el ticket');
// la base no contesta: reintenta más tarde (la nota no se pierde)
psql(`insert into ondi_alertas (org_id, site_id, uid, equipo, desde) values ('${A}', 's3', 'unifi:pp03', 'Router', now() - interval '70 minutes');`);
const roto = crearCartero({ almacen: { ...almacen, receta: async () => { throw new Error('la base respondió 503'); } }, log: () => {} });
await roto.vuelta();
ok(psql(`select estado || ' ' || (proximo > now() + interval '20 seconds') || ' ' || (resultado->>'error') from ut_eventos where datos->>'uid' = 'unifi:pp03';`) === 'pendiente true la base respondió 503', 'si la base no contesta, la nota queda para dentro de 30 s');
process.exit(mal ? 1 : 0);
