# Dos servidores DHCP falsos en la misma red (el clásico router de más con el DHCP prendido), para probar la revisión de
# Ondi Scanner 1.7. Contestan DHCPDISCOVER con OFFER y DHCPINFORM con ACK, por broadcast al 68. No dan ninguna IP de verdad.
# Necesita root (el puerto 67) y Linux. Datos inventados (192.0.2.x es una red de documentación).
# Uso: python3 dhcp-falso.py [segundos]
import socket, struct, sys, threading, time
def servidor(ident, router, dns):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    for o in (socket.SO_REUSEADDR, socket.SO_REUSEPORT, socket.SO_BROADCAST): s.setsockopt(socket.SOL_SOCKET, o, 1)
    s.bind(('0.0.0.0', 67))
    while True:
        q, _ = s.recvfrom(1500)
        if len(q) < 243 or q[0] != 1 or q[236:240] != b'\x63\x82\x53\x63': continue
        tipo = {1: 2, 8: 5}.get(q[242])   # DISCOVER → OFFER, INFORM → ACK
        if not tipo: continue
        r = bytearray(240); r[0], r[1], r[2] = 2, 1, 6; r[4:8] = q[4:8]; r[10] = 0x80; r[28:34] = q[28:34]; r[236:240] = q[236:240]
        if tipo == 2: r[16:20] = socket.inet_aton('192.0.2.77')
        r += bytes([53, 1, tipo, 54, 4]) + socket.inet_aton(ident) + bytes([1, 4]) + socket.inet_aton('255.255.255.0') + bytes([3, 4]) + socket.inet_aton(router) + bytes([6, 4]) + socket.inet_aton(dns) + bytes([255])
        s.sendto(bytes(r), ('255.255.255.255', 68))
for x in [('192.0.2.1', '192.0.2.1', '192.0.2.1'), ('192.0.2.250', '192.0.2.250', '8.8.8.8')]:
    threading.Thread(target=servidor, args=x, daemon=True).start()
print('dhcp falso listo', flush=True)
time.sleep(float(sys.argv[1]) if len(sys.argv) > 1 else 300)
