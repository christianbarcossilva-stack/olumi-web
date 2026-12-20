# Un iPhone falso para Ondi Scanner 1.7.2 (datos inventados): no contesta el ping ni los puertos (eso lo hace el iptables
# de su espacio de red, ver celulares.js) pero sí ARP y Bonjour, como un iPhone con la pantalla bloqueada:
#   - la pregunta por multicast a 224.0.0.251:5353 (QM: contesta por multicast; desde otro puerto, «legacy unicast»:
#     contesta directo a ese puerto, con la misma ID y las preguntas, TTL 10);
#   - la pregunta directa a su IP:5353, con el PTR inverso «x.x.x.x.in-addr.arpa» → «iPhone-de-Ana.local».
# Anuncia _companion-link, _rdlink y _apple-mobdev2 y, como adicionales, SRV, TXT, el _device-info (model=iPhone18,2) y su
# registro A, con compresión de nombres y el bit de cache-flush como iOS. Uso: python3 iphone-falso.py IP [segundos]
#   python3 iphone-falso.py --hex IP   escribe en hexadecimal la respuesta a una pregunta directa (para las pruebas de Go)
import socket, struct, sys, time

NOMBRE, HOST, MODELO = 'iPhone de Ana', 'iPhone-de-Ana', 'iPhone18,2'
SERV = ['_companion-link._tcp', '_rdlink._tcp', '_apple-mobdev2._tcp']

class Msg:
    def __init__(s, id_, flags): s.b = bytearray(struct.pack('>6H', id_, flags, 0, 0, 0, 0)); s.comp = {}; s.cuenta = [0, 0, 0, 0]
    def nombre(s, n):
        ls = n.rstrip('.').split('.') if isinstance(n, str) else n
        for i in range(len(ls)):
            k = '.'.join(ls[i:]).lower()
            if k in s.comp: s.b += struct.pack('>H', 0xC000 | s.comp[k]); return
            if len(s.b) < 0x3FFF: s.comp[k] = len(s.b)
            e = ls[i].encode(); s.b += bytes([len(e)]) + e
        s.b += b'\0'
    def preg(s, n, t, c=1): s.nombre(n); s.b += struct.pack('>HH', t, c); s.cuenta[0] += 1
    def rr(s, sec, n, t, datos, ttl, flush):
        s.nombre(n); s.b += struct.pack('>HHI', t, 0x8001 if flush else 1, ttl); i = len(s.b); s.b += b'\0\0'; datos(s); struct.pack_into('>H', s.b, i, len(s.b) - i - 2); s.cuenta[sec] += 1
    def fin(s): struct.pack_into('>4H', s.b, 4, *s.cuenta); return bytes(s.b)

def leer_nombre(m, o):
    ls, fin, saltos = [], None, 0
    while True:
        l = m[o]
        if l == 0: return ls, (fin if fin is not None else o + 1)
        if l & 0xC0 == 0xC0:
            if fin is None: fin = o + 2
            o = ((l & 0x3F) << 8) | m[o + 1]; saltos += 1
            if saltos > 20: raise ValueError
            continue
        ls.append(m[o + 1:o + 1 + l].decode('utf-8', 'replace')); o += 1 + l

def preguntas(m):
    id_, fl, qd = struct.unpack('>HHH', m[:6]); o, qs = 12, []
    for _ in range(qd):
        n, o = leer_nombre(m, o); t, c = struct.unpack('>HH', m[o:o + 4]); o += 4; qs.append(('.'.join(n), t, c))
    return id_, fl, qs

def respuesta(ip, id_, qs, legacy):
    ttl = 10 if legacy else 4500; m = Msg(id_ if legacy else 0, 0x8400)
    if legacy:
        for n, t, c in qs: m.preg(n, t, c)
    inv = '.'.join(reversed(ip.split('.'))) + '.in-addr.arpa'
    inst = lambda s: [NOMBRE] + s.split('.') + ['local'] if s != '_apple-mobdev2._tcp' else ['6a:1f:02:00:00:20@fe80::681f:2ff:fe00:20'] + s.split('.') + ['local']
    pedidos = []
    for n, t, c in qs:
        n = n.lower()
        if n == inv and t in (12, 255): m.rr(1, inv, 12, lambda x: x.nombre(HOST + '.local'), ttl, True)
        elif n == '_services._dns-sd._udp.local' and t in (12, 255):
            for s in SERV: m.rr(1, n, 12, lambda x, s=s: x.nombre(s + '.local'), ttl, False)
        elif n.endswith('._device-info._tcp.local') and t in (16, 255): pedidos.append('device-info')
        else:
            for s in SERV:
                if n == s + '.local' and t in (12, 255): m.rr(1, n, 12, lambda x, s=s: x.nombre(inst(s)), ttl, False); pedidos.append(s)
    if not m.cuenta[1] and not pedidos: return None
    txt = lambda *kv: (lambda x: [x.b.extend(bytes([len(e)]) + e) for e in (k.encode() for k in kv)])
    if 'device-info' in pedidos: m.rr(1, [NOMBRE, '_device-info', '_tcp', 'local'], 16, txt('model=' + MODELO, 'osxvers=25'), ttl, True)
    for s in pedidos:
        if s == 'device-info': continue
        m.rr(3, inst(s), 33, lambda x: (x.b.extend(struct.pack('>HHH', 0, 0, 49152)), x.nombre(HOST + '.local')), ttl, True)
        m.rr(3, inst(s), 16, txt('rpBA=00:00:00:00:00:01', 'rpFl=0x20000', 'rpVr=640.30') if s == '_companion-link._tcp' else txt(''), ttl, True)
    if any(s != 'device-info' for s in pedidos) and 'device-info' not in pedidos: m.rr(3, [NOMBRE, '_device-info', '_tcp', 'local'], 16, txt('model=' + MODELO, 'osxvers=25'), ttl, True)
    m.rr(3, HOST + '.local', 1, lambda x: x.b.extend(socket.inet_aton(ip)), ttl, True)
    m.rr(3, HOST + '.local', 28, lambda x: x.b.extend(bytes.fromhex('fe80000000000000681f02fffe000020')), ttl, True)   # AAAA (se ignora)
    m.rr(3, HOST + '.local', 47, lambda x: (x.nombre(HOST + '.local'), x.b.extend(b'\x00\x04@\x00\x00\x08')), ttl, True)   # NSEC (se ignora)
    return m.fin()

def pregunta_directa(ip):
    m = Msg(0x1234, 0); m.preg('.'.join(reversed(ip.split('.'))) + '.in-addr.arpa', 12); m.preg('_services._dns-sd._udp.local', 12)
    for s in ['_companion-link._tcp', '_apple-mobdev2._tcp', '_rdlink._tcp', '_airplay._tcp']: m.preg(s + '.local', 12)
    return m.fin()

if __name__ == '__main__':
    if sys.argv[1] == '--hex':
        ip = sys.argv[2]; i, f, q = preguntas(pregunta_directa(ip)); print(respuesta(ip, i, q, True).hex())
        print(respuesta(ip, 0x4321, [(NOMBRE.lower() + '._device-info._tcp.local', 16, 1)], True).hex()); sys.exit()
    ip = sys.argv[1]; fin = time.time() + float(sys.argv[2] if len(sys.argv) > 2 else 600)
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(('', 5353))
    s.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, socket.inet_aton('224.0.0.251') + socket.inet_aton(ip))
    s.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_IF, socket.inet_aton(ip)); s.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 255)
    s.settimeout(1)
    while time.time() < fin:
        try: b, de = s.recvfrom(9000)
        except socket.timeout: continue
        if de[0] == ip or len(b) < 12 or b[2] & 0x80: continue
        try: id_, fl, qs = preguntas(b)
        except Exception: continue
        legacy = de[1] != 5353; qu = any(c & 0x8000 for _, _, c in qs)
        r = respuesta(ip, id_, qs, legacy)
        if not r: continue
        s.sendto(r, de if legacy or qu else ('224.0.0.251', 5353))
        print(f'iphone-falso: contestó a {de[0]}:{de[1]} ({"directo" if legacy or qu else "multicast"}, {len(qs)} preguntas)', file=sys.stderr, flush=True)
