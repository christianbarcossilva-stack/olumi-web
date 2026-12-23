// Salir a internet desde un flujo, un módulo, un agente o un servidor MCP: la dirección la escribe quien arma el flujo, así que se
// trata como desconfiable. Nunca llega a lo de adentro (el servidor, la red de Docker, la nube) y nunca llena la memoria.
//   · El nombre se resuelve UNA vez, se revisa, y la conexión va a esa misma dirección: un DNS que cambia la respuesta entre la
//     revisión y el pedido no puede desviarlo hacia adentro.
//   · La respuesta se corta en el tope de bytes en vez de bajarla entera. No sigue redirecciones (el destino no estaría revisado).
import { request as http } from 'node:http';
import { request as https } from 'node:https';
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { unzipSync, brotliDecompressSync } from 'node:zlib';

const ADENTRO = new BlockList();
for (const [ip, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) ADENTRO.addSubnet(ip, n, 'ipv4');
const IPV6_PUBLICA = new BlockList(); IPV6_PUBLICA.addSubnet('2000::', 3, 'ipv6');                              // lo público de IPv6 es solo este bloque…
const IPV6_DISFRAZ = new BlockList(); for (const [ip, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]]) IPV6_DISFRAZ.addSubnet(ip, n, 'ipv6');   // …menos los túneles, que esconden una IPv4
export function interna(ip) {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1] || ip;
  if (isIP(v4) === 4) return ADENTRO.check(v4, 'ipv4');
  return isIP(ip) !== 6 || !IPV6_PUBLICA.check(ip, 'ipv6') || IPV6_DISFRAZ.check(ip, 'ipv6');
}
export const resolverDNS = async (h) => (await lookup(h, { all: true })).map((x) => x.address);
const prohibido = (m) => Object.assign(new Error(m), { sinReintento: true });

// Revisa la dirección y devuelve { u, ips }: a dónde conectarse de verdad.
export async function publica(url, resolver = resolverDNS) {
  let u; try { u = new URL(url); } catch { throw prohibido('la dirección no es válida: ' + String(url).slice(0, 80)); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || (!u.hostname.includes('.') && !isIP(u.hostname))) throw prohibido('dirección no permitida: ' + u.host);
  const ips = isIP(u.hostname) ? [u.hostname] : await resolver(u.hostname);
  if (!ips.length || ips.some(interna)) throw prohibido('no se permiten pedidos a direcciones internas: ' + u.host);
  return { u, ips };
}

// Lo mismo que fetch para lo que usa el motor ({ ok, status, headers, text }), conectado a una dirección ya revisada.
export function pedirA(ips, { maximo = 2e6 } = {}) {
  const fija = (h, o, listo) => (o.all ? listo(null, ips.map((address) => ({ address, family: isIP(address) }))) : listo(null, ips[0], isIP(ips[0])));
  return (url, { method = 'GET', headers = {}, body, signal } = {}) => new Promise((bien, mal) => {
    const cuerpo = body == null ? null : Buffer.from(String(body));
    const r = (url.startsWith('https:') ? https : http)(url, { method, lookup: fija, signal, agent: false, headers: { 'user-agent': 'Girvo', accept: '*/*', ...headers, ...(cuerpo ? { 'content-length': cuerpo.length } : {}) } }, (res) => {
      const partes = []; let n = 0;
      const fin = () => { const h = new Headers(); for (const [k, v] of Object.entries(res.headers)) try { h.set(k, Array.isArray(v) ? v.join(', ') : v); } catch { /* cabecera rara */ }
        let b = Buffer.concat(partes); const enc = res.headers['content-encoding'];                              // no se pide comprimido, pero alguno lo manda igual
        if (/gzip|deflate|br/.test(enc || '')) try { b = (/br/.test(enc) ? brotliDecompressSync : unzipSync)(b, { maxOutputLength: maximo }); } catch { return mal(new Error('la respuesta comprimida es demasiado grande o está rota')); }
        const t = b.subarray(0, maximo).toString('utf8'); bien({ ok: res.statusCode < 400, status: res.statusCode, headers: h, text: async () => t }); };
      res.on('data', (c) => { partes.push(c); if ((n += c.length) >= maximo) { fin(); res.destroy(); } });
      res.on('end', fin); res.on('error', mal);
    });
    r.on('error', mal); r.end(cuerpo ?? undefined);
  });
}

// Un servidor de correo que escribió quien arma el flujo: tiene que ser público, y la conexión va a la misma dirección que se revisó.
export async function servidorPublico(nombre, resolver = resolverDNS) {
  const host = String(nombre || '').trim().toLowerCase(), ips = /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ? await resolver(host) : [];
  if (!ips.length || ips.some(interna)) throw prohibido('el servidor de correo no es una dirección pública válida');
  return { host, ip: ips[0] };
}
