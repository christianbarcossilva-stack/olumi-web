# Red falsa para probar Ondi Scanner 1.6 sin switches de verdad (datos inventados).
# Tres agentes SNMP escritos aparte del programa (así se comprueba contra otra implementación, no contra sí mismo):
#   127.0.0.2  SW-CORE   switch de 24 bocas + 4 SFP, VLAN 10/20/30, PoE, tabla de MAC por VLAN, LLDP hacia el router y SW-PISO2
#   127.0.0.3  RT-BORDE  router con una subred por VLAN y su tabla ARP (IP-MIB)
#   127.0.0.4  SW-PISO2  switch de 8 bocas + 2 SFP
# SNMP v1/v2c (comunidad «ondi-prueba») y v3 (USM): «tecnico» SHA/AES, «lector» MD5 sin cifrar, «viejo» SHA/DES.
# Solo contesta GET, GETNEXT y GETBULK; un SET no se contesta (Ondi Scanner nunca lo manda: la prueba lo revisa).
# Uso: python3 switch-falso.py [segundos] [--escaneo archivo.json] [--puerto N] [--lldp placa]
#   --escaneo  escribe un «último escaneo» con los equipos de esta red (para la pantalla)
#   --catalyst suma 127.0.0.5 SW-CATALYST, que contesta como un Cisco IOS (ver «catalyst» más abajo)
#   --lldp     además manda por la placa (lo, por ejemplo) un aviso LLDP como el de SW-CORE cada 2 s (necesita root)
import socket, struct, sys, time, json, hashlib, hmac, os, threading
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
try:
    from cryptography.hazmat.decrepit.ciphers.algorithms import TripleDES
    from cryptography.hazmat.decrepit.ciphers.modes import CFB
except ImportError:
    TripleDES, CFB = algorithms.TripleDES, modes.CFB

# ---------- BER ----------
def tlv(t, v):
    n = len(v)
    if n < 0x80: return bytes([t, n]) + v
    if n < 0x100: return bytes([t, 0x81, n]) + v
    return bytes([t, 0x82, n >> 8, n & 255]) + v
def entero(n, t=2):
    if t == 2: return tlv(t, n.to_bytes(max(1, (n.bit_length() + 8) // 8), 'big', signed=True))
    b = n.to_bytes(max(1, (n.bit_length() + 7) // 8), 'big')
    return tlv(t, (b'\0' + b) if b[0] & 0x80 else b)
def oid_bytes(o):
    out = bytes([o[0] * 40 + o[1]])
    for x in o[2:]:
        t = [x & 0x7f]; x >>= 7
        while x: t.insert(0, (x & 0x7f) | 0x80); x >>= 7
        out += bytes(t)
    return out
def leer(b):
    t, n, i = b[0], b[1], 2
    if n & 0x80:
        k = n & 0x7f; n = int.from_bytes(b[2:2 + k], 'big'); i += k
    return t, b[i:i + n], b[i + n:]
def num(v): return int.from_bytes(v, 'big', signed=True) if v else 0
def oid_de(v):
    o = [v[0] // 40, v[0] % 40]; x = 0
    for c in v[1:]:
        x = (x << 7) | (c & 0x7f)
        if not c & 0x80: o.append(x); x = 0
    return tuple(o)
P = lambda s: tuple(int(x) for x in s.split('.'))

# ---------- valores ----------
S = lambda s: (4, s.encode() if isinstance(s, str) else s)
I = lambda n: (2, n)
G = lambda n: (0x42, n)
T = lambda n: (0x43, n)
O = lambda s: (6, oid_bytes(P(s)))
IPV = lambda s: (0x40, socket.inet_aton(s))
def valor(v):
    t, x = v
    if t in (2, 0x41, 0x42, 0x43, 0x46): return entero(x, t)
    return tlv(t, x)
mac = lambda s: bytes(int(x, 16) for x in s.split(':'))
def portlist(ports, n=4):
    b = bytearray(n)
    for p in ports: b[(p - 1) // 8] |= 0x80 >> ((p - 1) % 8)
    return bytes(b)

# ---------- la red ----------
VLANS = {10: ('Oficinas', '192.168.10'), 20: ('Camaras', '192.168.20'), 30: ('Invitados', '192.168.30')}
# (switch, boca, vlan, mac, ip, datos del escaneo)
EQUIPOS = [
    ('core', 1, 10, '24:A4:3C:10:00:01', '192.168.10.2', dict(nombre='ap-recepcion', web='UniFi', tipo='ap')),
    ('core', 2, 10, '3C:52:82:10:00:02', '192.168.10.20', dict(nombre='PC-ADMIN', tipo='pc', puertos=[139, 445, 3389])),
    ('core', 3, 10, '00:80:77:10:00:03', '192.168.10.30', dict(web='Brother HL-L5100DN series', tipo='impresora', puertos=[80, 443, 631, 9100], icono=True)),
    ('core', 4, 10, '00:11:32:10:00:04', '192.168.10.40', dict(nombre='nas-oficina', web='DS220+ - Synology DiskStation', tipo='nas', puertos=[22, 5000, 5001], icono=True)),
    ('core', 9, 20, '44:19:B6:20:00:09', '192.168.20.11', dict(modelo='DS-2CD2143G2-I', tipo='camara', puertos=[80, 554, 8000], serie='DS-2CD2143G2-I20240101AAWRL00000011')),
    ('core', 10, 20, '44:19:B6:20:00:0A', '192.168.20.12', dict(modelo='DS-2CD2043G2-I', tipo='camara', puertos=[80, 554, 8000])),
    ('core', 11, 20, '3C:EF:8C:20:00:0B', '192.168.20.13', dict(modelo='IPC-HFW2431S-S-S2', tipo='camara', puertos=[80, 554, 37777])),
    ('core', 12, 20, '3C:EF:8C:20:00:0C', '192.168.20.14', dict(modelo='IPC-HDBW2431E-S', tipo='camara', puertos=[80, 554, 37777])),
    ('core', 13, 20, '44:19:B6:20:00:0D', '192.168.20.15', dict(modelo='DS-2DE4425IW-DE', tipo='camara', puertos=[80, 554, 8000])),
    ('core', 15, 20, '44:19:B6:20:00:0F', '192.168.20.50', dict(modelo='DS-7616NI-K2', tipo='grabador', web='Hikvision NVR', puertos=[80, 554, 8000])),
    ('core', 17, 30, 'B6:1A:22:30:00:01', '192.168.30.21', dict(tipo='movil')),
    ('core', 17, 30, 'DA:0F:41:30:00:02', '192.168.30.22', dict(tipo='movil')),
    ('piso2', 3, 10, '3C:52:82:10:01:03', '192.168.10.21', dict(nombre='PC-VENTAS', tipo='pc', puertos=[139, 445, 3389])),
    ('piso2', 4, 10, 'A4:CF:12:10:01:04', '192.168.10.60', dict(nombre='sensor-deposito', tipo='iot', puertos=[80, 1883])),
]
# 1.7: problemas de enlace para la revisión: el AP de recepción a 100 Mb/s en medio dúplex (un par cortado y una punta
# forzada) y el NAS con errores de CRC
ENLACES = {('core', 1): dict(vel=100, half=True), ('core', 4): dict(crc=1520)}
RT_MAC, CORE_MAC, PISO2_MAC = '4C:5E:0C:00:00:01', '50:C7:BF:00:00:02', '50:C7:BF:00:00:04'
SYS = '1.3.6.1.2.1.1.'

def switch(nombre, descr, empresa, modelo, serie, n_rj, n_sfp, vlan_de, alias, poe, vecinos, propio, ip):
    t = {P(SYS + '1.0'): S(descr), P(SYS + '2.0'): O('1.3.6.1.4.1.%d.1.5' % empresa), P(SYS + '3.0'): T(123456789), P(SYS + '5.0'): S(nombre), P(SYS + '6.0'): S('Rack principal'),
         P('1.3.6.1.2.1.17.1.2.0'): I(n_rj + n_sfp), P('1.3.6.1.2.1.4.1.0'): I(2)}
    n = n_rj + n_sfp
    ocupadas = {b for (sw, b, *_ ) in EQUIPOS if sw == nombre_corto(nombre)} | set(vecinos)
    for i in range(1, n + 1):
        sfp = i > n_rj
        t[P('1.3.6.1.2.1.2.2.1.2.%d' % i)] = S('gigabitEthernet 1/0/%d : %s' % (i, 'fiber' if sfp else 'copper'))
        t[P('1.3.6.1.2.1.2.2.1.3.%d' % i)] = I(6)
        t[P('1.3.6.1.2.1.2.2.1.5.%d' % i)] = G(1000000000)
        t[P('1.3.6.1.2.1.2.2.1.6.%d' % i)] = S(mac(propio[:-2] + '%02X' % i))
        t[P('1.3.6.1.2.1.2.2.1.7.%d' % i)] = I(2 if i == n_rj else 1)
        t[P('1.3.6.1.2.1.2.2.1.8.%d' % i)] = I(1 if i in ocupadas else 2)
        t[P('1.3.6.1.2.1.2.2.1.9.%d' % i)] = T(5000)   # ifLastChange
        t[P('1.3.6.1.2.1.31.1.1.1.1.%d' % i)] = S('1/0/%d' % i)
        mal = ENLACES.get((nombre_corto(nombre), i), {})   # 1.7: bocas con problemas de enlace (velocidad, dúplex, CRC)
        t[P('1.3.6.1.2.1.31.1.1.1.15.%d' % i)] = G(mal.get('vel', 100 if vlan_de(i) == 20 else 1000))
        t[P('1.3.6.1.2.1.10.7.2.1.19.%d' % i)] = I(2 if mal.get('half') else 3)   # EtherLike-MIB: dot3StatsDuplexStatus
        t[P('1.3.6.1.2.1.10.7.2.1.3.%d' % i)] = (0x41, mal.get('crc', 0))           # dot3StatsFCSErrors (Counter32)
        t[P('1.3.6.1.2.1.31.1.1.1.18.%d' % i)] = S(alias.get(i, ''))
        t[P('1.3.6.1.2.1.17.1.4.1.2.%d' % i)] = I(i)
        t[P('1.3.6.1.2.1.17.7.1.4.5.1.1.%d' % i)] = G(vlan_de(i) or 1)
        t[P('1.0.8802.1.1.2.1.3.7.1.3.%d' % i)] = S('1/0/%d' % i)
        if not sfp and i <= 16:
            t[P('1.3.6.1.2.1.105.1.1.1.6.1.%d' % i)] = I(3 if i in poe else 2)
    # la interfaz de administración (VLAN 1), que no es una boca
    t[P('1.3.6.1.2.1.2.2.1.2.100')] = S('VLAN-interface1'); t[P('1.3.6.1.2.1.2.2.1.3.100')] = I(136); t[P('1.3.6.1.2.1.31.1.1.1.1.100')] = S('Vlan1')
    t[P('1.3.6.1.2.1.4.20.1.1.' + ip)] = IPV(ip); t[P('1.3.6.1.2.1.4.20.1.2.' + ip)] = I(100); t[P('1.3.6.1.2.1.4.20.1.3.' + ip)] = IPV('255.0.0.0')
    tr = [b for b in vecinos]   # las troncales llevan las tres VLAN etiquetadas
    t[P('1.3.6.1.2.1.17.7.1.4.3.1.1.1')] = S('default'); t[P('1.3.6.1.2.1.17.7.1.4.3.1.2.1')] = S(portlist([i for i in range(1, n + 1) if not vlan_de(i)])); t[P('1.3.6.1.2.1.17.7.1.4.3.1.4.1')] = S(portlist([i for i in range(1, n + 1) if not vlan_de(i)]))  # la VLAN 1 sin etiqueta, también en las troncales
    for v, (nv, _) in VLANS.items():
        miembros = [i for i in range(1, n + 1) if vlan_de(i) == v]
        t[P('1.3.6.1.2.1.17.7.1.4.3.1.1.%d' % v)] = S(nv)
        t[P('1.3.6.1.2.1.17.7.1.4.3.1.2.%d' % v)] = S(portlist(miembros + tr))
        t[P('1.3.6.1.2.1.17.7.1.4.3.1.4.%d' % v)] = S(portlist(miembros))
    def fdb(v, m, b):
        ix = '%d.%s' % (v, '.'.join(str(x) for x in mac(m)))
        t[P('1.3.6.1.2.1.17.7.1.2.2.1.2.' + ix)] = I(b); t[P('1.3.6.1.2.1.17.7.1.2.2.1.3.' + ix)] = I(3)
    for (sw, b, v, m, *_ ) in EQUIPOS:
        if sw == nombre_corto(nombre): fdb(v, m, b)
        elif nombre_corto(nombre) == 'core' and sw == 'piso2': fdb(v, m, 26)          # lo de SW-PISO2 se ve por la troncal
        elif nombre_corto(nombre) == 'piso2' and sw == 'core': fdb(v, m, 9)
    for v in VLANS: fdb(v, RT_MAC, 25 if nombre_corto(nombre) == 'core' else 9)
    fdb(1, propio, 0)  # la propia, marcada «self»
    t[P('1.3.6.1.2.1.17.7.1.2.2.1.3.1.' + '.'.join(str(x) for x in mac(propio)))] = I(4)
    for b, (vn, vp, ip_, cap, desc) in vecinos.items():
        k = '0.%d.1' % b
        t[P('1.0.8802.1.1.2.1.4.1.1.5.' + k)] = S(mac(CORE_MAC if vn == 'SW-CORE' else RT_MAC if vn == 'RT-BORDE' else PISO2_MAC)); t[P('1.0.8802.1.1.2.1.4.1.1.7.' + k)] = S(vp)
        t[P('1.0.8802.1.1.2.1.4.1.1.8.' + k)] = S(vp); t[P('1.0.8802.1.1.2.1.4.1.1.9.' + k)] = S(vn); t[P('1.0.8802.1.1.2.1.4.1.1.10.' + k)] = S(desc); t[P('1.0.8802.1.1.2.1.4.1.1.12.' + k)] = S(bytes([cap, 0]))
        if ip_: t[P('1.0.8802.1.1.2.1.4.2.1.3.%s.1.4.%s' % (k, ip_))] = I(2)
    t[P('1.3.6.1.2.1.105.1.3.1.1.2.1')] = G(370); t[P('1.3.6.1.2.1.105.1.3.1.1.4.1')] = G(58)
    t[P('1.3.6.1.2.1.47.1.1.1.1.5.1')] = I(3); t[P('1.3.6.1.2.1.47.1.1.1.1.11.1')] = S(serie); t[P('1.3.6.1.2.1.47.1.1.1.1.13.1')] = S(modelo)
    return t
nombre_corto = lambda n: {'SW-CORE': 'core', 'SW-PISO2': 'piso2'}[n]

def core():
    vd = lambda i: 10 if i <= 8 else 20 if i <= 16 else 30 if i <= 20 else 0
    alias = {1: 'AP Recepcion', 2: 'Administracion', 3: 'Impresora', 9: 'Cam Porton', 10: 'Cam Deposito', 11: 'Cam Andenes', 12: 'Cam Oficina', 13: 'PTZ Patio', 15: 'NVR', 17: 'Switch invitados', 25: 'Uplink RT-BORDE', 26: 'Troncal SW-PISO2'}
    vec = {25: ('RT-BORDE', 'sfp-sfpplus1', '127.0.0.3', 0x08, 'RouterOS CCR2004-1G-12S+2XS'), 26: ('SW-PISO2', '1/0/9', '127.0.0.4', 0x20, 'JetStream 8-Port Gigabit L2 Managed Switch'),
           1: ('ap-recepcion', 'eth0', '192.168.10.2', 0x10, 'UniFi U6-Lite')}
    return switch('SW-CORE', 'JetStream 24-Port Gigabit L2+ Managed Switch with 4 SFP Slots', 11863, 'T2600G-28MPS', '2235012000123', 24, 4, vd, alias, {1, 9, 10, 11, 12, 13, 14}, vec, CORE_MAC, '127.0.0.2')
def piso2():
    vd = lambda i: 10 if i <= 6 else 0
    vec = {9: ('SW-CORE', '1/0/26', '127.0.0.2', 0x20, 'JetStream 24-Port Gigabit L2+ Managed Switch')}
    return switch('SW-PISO2', 'JetStream 8-Port Gigabit L2 Managed Switch with 2 SFP Slots', 11863, 'TL-SG3210', '2235012000456', 8, 2, vd, {3: 'Ventas'}, {4}, vec, PISO2_MAC, '127.0.0.4')
def router():
    t = {P(SYS + '1.0'): S('RouterOS CCR2004-1G-12S+2XS'), P(SYS + '2.0'): O('1.3.6.1.4.1.14988.1'), P(SYS + '3.0'): T(98765432), P(SYS + '5.0'): S('RT-BORDE'), P(SYS + '6.0'): S('Rack principal'), P('1.3.6.1.2.1.4.1.0'): I(1)}
    ifs = {1: ('ether1', None), 2: ('sfp-sfpplus1', None), 10: ('vlan10', 10), 20: ('vlan20', 20), 30: ('vlan30', 30)}
    for i, (n, _) in ifs.items():
        t[P('1.3.6.1.2.1.2.2.1.2.%d' % i)] = S(n); t[P('1.3.6.1.2.1.31.1.1.1.1.%d' % i)] = S(n); t[P('1.3.6.1.2.1.2.2.1.3.%d' % i)] = I(6 if i < 10 else 135)
    for ip, ifi, mask in [('192.168.10.1', 10, '255.255.255.0'), ('192.168.20.1', 20, '255.255.255.0'), ('192.168.30.1', 30, '255.255.255.0'), ('200.40.10.2', 1, '255.255.255.252'), ('127.0.0.3', 2, '255.0.0.0')]:
        t[P('1.3.6.1.2.1.4.20.1.1.' + ip)] = IPV(ip); t[P('1.3.6.1.2.1.4.20.1.2.' + ip)] = I(ifi); t[P('1.3.6.1.2.1.4.20.1.3.' + ip)] = IPV(mask)
    for (_, _, v, m, ip, _) in EQUIPOS:
        t[P('1.3.6.1.2.1.4.35.1.4.%d.1.4.%s' % (v, ip))] = S(mac(m))
    return t

# Un Cisco Catalyst con IOS (1.9.1), como contestan los de verdad:
#   - sin Q-BRIDGE: las VLAN están en CISCO-VTP-MIB y la de cada boca en CISCO-VLAN-MEMBERSHIP-MIB;
#   - el BRIDGE-MIB es uno por VLAN: con la clave sola se ve la VLAN 1 y con «clave@20», la 20 (en v3, el contexto «vlan-20»);
#   - en esa tabla solo están las bocas con enlace: una boca sin cable no figura en ninguna VLAN;
#   - ifIndex 10101 en adelante, y además interfaces que no son bocas (Fa0 de administración, Vlan, Null0, StackPort).
CAT_MAC = '00:1B:54:00:00:05'
CAT_VLAN = {1: 'default', 10: 'Oficinas', 20: 'Camaras', 30: 'Invitados', 1002: 'fddi-default', 1005: 'trnet-default'}
# boca: (vlan de acceso, mac, alias); la 25 es troncal hacia SW-CORE
CAT_BOCAS = {1: (10, '3C:52:82:55:00:01', 'Contaduria'), 2: (10, '3C:52:82:55:00:02', ''), 5: (20, '44:19:B6:55:00:05', 'Cam Garita'), 6: (20, '44:19:B6:55:00:06', ''), 12: (30, 'B6:1A:22:55:00:0C', '')}
cat_vlan = lambda i: 10 if i <= 4 else 20 if i <= 10 else 30
def catalyst():
    t = {P(SYS + '1.0'): S('Cisco IOS Software, C1000 Software (C1000-UNIVERSALK9-M), Version 15.2(7)E8, RELEASE SOFTWARE (fc3)'), P(SYS + '2.0'): O('1.3.6.1.4.1.9.1.2896'), P(SYS + '3.0'): T(55555), P(SYS + '5.0'): S('SW-CATALYST'), P(SYS + '6.0'): S('Rack 2'), P('1.3.6.1.2.1.4.1.0'): I(1)}
    def inter(i, n, d, tipo, arriba, vel=1000, m=None, alias=''):
        t[P('1.3.6.1.2.1.2.2.1.2.%d' % i)] = S(d); t[P('1.3.6.1.2.1.2.2.1.3.%d' % i)] = I(tipo); t[P('1.3.6.1.2.1.2.2.1.5.%d' % i)] = G(vel * 1000000); t[P('1.3.6.1.2.1.2.2.1.6.%d' % i)] = S(mac(m) if m else b'')
        t[P('1.3.6.1.2.1.2.2.1.7.%d' % i)] = I(1); t[P('1.3.6.1.2.1.2.2.1.8.%d' % i)] = I(1 if arriba else 2); t[P('1.3.6.1.2.1.2.2.1.9.%d' % i)] = T(5000); t[P('1.3.6.1.2.1.31.1.1.1.1.%d' % i)] = S(n); t[P('1.3.6.1.2.1.31.1.1.1.15.%d' % i)] = G(vel); t[P('1.3.6.1.2.1.31.1.1.1.18.%d' % i)] = S(alias)
    inter(1, 'Vl1', 'Vlan1', 53, True, m=CAT_MAC); inter(10, 'Vl10', 'Vlan10', 53, True, m=CAT_MAC); inter(5180, 'StackPort1', 'StackPort1', 53, True); inter(10501, 'Nu0', 'Null0', 1, True); inter(14001, 'Fa0', 'FastEthernet0', 6, False, 100, CAT_MAC)
    for i in range(1, 29):
        inter(10100 + i, 'Gi1/0/%d' % i, 'GigabitEthernet1/0/%d' % i, 6, i in CAT_BOCAS or i == 25, m=CAT_MAC[:-2] + '%02X' % (i + 16), alias=CAT_BOCAS[i][2] if i in CAT_BOCAS else 'Troncal' if i == 25 else '')
        if i != 25: t[P('1.3.6.1.4.1.9.9.68.1.2.2.1.2.%d' % (10100 + i))] = I(cat_vlan(i))   # vmVlan
        t[P('1.3.6.1.4.1.9.9.46.1.6.1.1.14.%d' % (10100 + i))] = I(1 if i == 25 else 2)      # vlanTrunkPortDynamicStatus
        if i <= 24: t[P('1.3.6.1.2.1.105.1.1.1.6.1.%d' % i)] = I(3 if i in (5, 6) else 2)
    for v, n in CAT_VLAN.items(): t[P('1.3.6.1.4.1.9.9.46.1.3.1.1.4.1.%d' % v)] = S(n); t[P('1.3.6.1.4.1.9.9.46.1.3.1.1.2.1.%d' % v)] = I(1)
    t[P('1.3.6.1.2.1.4.20.1.1.127.0.0.5')] = IPV('127.0.0.5'); t[P('1.3.6.1.2.1.4.20.1.2.127.0.0.5')] = I(1); t[P('1.3.6.1.2.1.4.20.1.3.127.0.0.5')] = IPV('255.0.0.0')
    C = '1.3.6.1.4.1.9.9.23.1.2.1.1.'   # CDP: del otro lado de la 25
    for n, v in (('4', S(socket.inet_aton('127.0.0.2'))), ('6', S('SW-CORE')), ('7', S('1/0/28')), ('8', S('T2600G-28MPS')), ('9', S(b'\0\0\0\x08'))): t[P(C + n + '.10125.1')] = v
    return t

# ---------- el agente ----------
USUARIOS = {b'tecnico': ('sha1', 12, 'AES', 'clave-auth-1', 'clave-priv-1'), b'lector': ('md5', 12, None, 'clave-lector', None), b'viejo': ('sha1', 12, 'DES', 'clave-viejo-1', 'clave-viejo-2')}
def localizar(h, clave, motor):
    c = clave.encode(); buf = (c * (1048576 // len(c) + 1))[:1048576]
    ku = hashlib.new(h, buf).digest()
    return hashlib.new(h, ku + motor + ku).digest()
SET_VISTOS = []

class Agente:
    def __init__(self, ip, puerto, tabla, motor):
        self.tabla = dict(tabla); self.orden = sorted(self.tabla); self.motor = motor; self.boots = 7; self.t0 = time.time() - 1000
        self.claves = {u: (localizar(h, a, motor), localizar(h, p, motor) if p else None) for u, (h, _, _, a, p) in USUARIOS.items()}
        self.s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); self.s.bind((ip, puerto)); self.sal = 0; self.mudo = False
    def contexto(self, vlan): return True   # los demás tienen una sola tabla
    def tiempo(self): return int(time.time() - self.t0)
    def siguiente(self, o):
        import bisect
        i = bisect.bisect_right(self.orden, o)
        return self.orden[i] if i < len(self.orden) else None
    def pdu(self, cuerpo, v1=False):
        tipo, x, _ = leer(cuerpo); _, rid, x = leer(x); _, a, x = leer(x); _, b, x = leer(x); _, lista, _ = leer(x)
        oids = []
        while lista:
            _, par, lista = leer(lista); _, o, _ = leer(par); oids.append(oid_de(o))
        if tipo == 0xa3: SET_VISTOS.append(oids); return None   # SET: no se contesta nunca
        out, err, eidx = [], 0, 0
        if tipo == 0xa0:
            for k, o in enumerate(oids):
                if o in self.tabla: out.append((o, valor(self.tabla[o])))
                elif v1: err, eidx = 2, k + 1; out.append((o, b'\x05\x00'))
                else: out.append((o, b'\x80\x00'))
        elif tipo == 0xa1:
            for k, o in enumerate(oids):
                n = self.siguiente(o)
                if n: out.append((n, valor(self.tabla[n])))
                elif v1: err, eidx = 2, k + 1; out.append((o, b'\x05\x00'))
                else: out.append((o, b'\x82\x00'))
        elif tipo == 0xa5:
            nr, mr = num(a), num(b); cur = list(oids)
            for o in cur[:nr]:
                n = self.siguiente(o); out.append((n, valor(self.tabla[n])) if n else (o, b'\x82\x00'))
            cur = cur[nr:]
            for _ in range(mr):
                fin = True
                for k, o in enumerate(cur):
                    n = self.siguiente(o)
                    if n: out.append((n, valor(self.tabla[n]))); cur[k] = n; fin = False
                    else: out.append((o, b'\x82\x00'))
                if fin or len(out) > 60: break
        else: return None
        vbs = b''.join(tlv(0x30, tlv(6, oid_bytes(o)) + v) for o, v in out)
        return tlv(0xa2, entero(num(rid)) + entero(err) + entero(eidx) + tlv(0x30, vbs))
    def v3(self, msg):
        _, x, _ = leer(msg); _, _, x = leer(x); _, glob, x = leer(x); _, sp, datos = leer(x)
        _, mid, g = leer(glob); _, _, g = leer(g); _, fl, _ = leer(g); flags = fl[0]
        _, spi, _ = leer(sp); campos = []
        for _ in range(6):
            _, c, spi = leer(spi); campos.append(c)
        motor, boots, tiem, user, firma, privp = campos[0], num(campos[1]), num(campos[2]), campos[3], campos[4], campos[5]
        def reporte(oid, n, auth=False, kp=None):
            vb = tlv(0x30, tlv(6, oid_bytes(P(oid))) + entero(n, 0x41))
            pdu = tlv(0xa8, entero(0) + entero(0) + entero(0) + tlv(0x30, vb))
            return self.armar(num(mid), user if auth else b'', pdu, auth=auth)
        if not motor or not user:
            return reporte('1.3.6.1.6.3.15.1.1.4.0', 1)
        if user not in USUARIOS: return reporte('1.3.6.1.6.3.15.1.1.3.0', 1)
        h, largo, priv, _, _ = USUARIOS[user]; ka, kp = self.claves[user]
        if not flags & 1 or (priv and not flags & 2): return reporte('1.3.6.1.6.3.15.1.1.1.0', 1)
        c = bytearray(msg); i = msg.index(firma); c[i:i + largo] = b'\0' * largo
        if not hmac.compare_digest(hmac.new(ka, bytes(c), h).digest()[:largo], firma): return reporte('1.3.6.1.6.3.15.1.1.5.0', 1)
        if boots != self.boots or abs(tiem - self.tiempo()) > 150: return reporte('1.3.6.1.6.3.15.1.1.2.0', 1, auth=True)
        t, d, _ = leer(datos)
        if flags & 2:
            if priv == 'AES':
                iv = struct.pack('>II', boots, tiem) + privp
                d = Cipher(algorithms.AES(kp[:16]), CFB(iv)).decryptor().update(d)
            else:
                iv = bytes(a ^ b for a, b in zip(kp[8:16], privp))
                d = Cipher(TripleDES(kp[:8] * 3), modes.CBC(iv)).decryptor().update(d)
            try:
                assert d[0] == 0x30; _, d, _ = leer(d); _, _, x = leer(d); leer(x)
            except Exception: return reporte('1.3.6.1.6.3.15.1.1.6.0', 1, auth=True)   # usmStatsDecryptionErrors
        _, _, d = leer(d); _, ctx, d = leer(d)
        if not self.contexto(ctx.decode()[5:]): return None
        r = self.pdu(d)
        return r and self.armar(num(mid), user, r, auth=True, priv=priv if flags & 2 else None)
    def armar(self, mid, user, pdu, auth=False, priv=None):
        boots, tiem = self.boots, self.tiempo()
        scoped = tlv(0x30, tlv(4, self.motor) + tlv(4, b'') + pdu); privp = b''
        if priv:
            h, largo, _, _, _ = USUARIOS[user]; ka, kp = self.claves[user]; self.sal += 1
            if priv == 'AES':
                privp = struct.pack('>Q', 0x5a5a000000000000 + self.sal); iv = struct.pack('>II', boots, tiem) + privp
                scoped = tlv(4, Cipher(algorithms.AES(kp[:16]), CFB(iv)).encryptor().update(scoped))
            else:
                privp = struct.pack('>II', boots, self.sal); iv = bytes(a ^ b for a, b in zip(kp[8:16], privp))
                scoped = scoped + b'\0' * (-len(scoped) % 8)
                scoped = tlv(4, Cipher(TripleDES(kp[:8] * 3), modes.CBC(iv)).encryptor().update(scoped))
        largo = USUARIOS[user][1] if auth else 0
        firma = os.urandom(largo) if auth else b''
        sp = tlv(0x30, tlv(4, self.motor) + entero(boots) + entero(tiem) + tlv(4, user) + tlv(4, firma) + tlv(4, privp))
        flags = (1 if auth else 0) | (2 if priv else 0)
        msg = bytearray(tlv(0x30, entero(3) + tlv(0x30, entero(mid) + entero(65507) + tlv(4, bytes([flags])) + entero(3)) + tlv(4, sp) + scoped))
        if auth:
            h = USUARIOS[user][0]; ka = self.claves[user][0]; i = bytes(msg).index(firma); msg[i:i + largo] = b'\0' * largo
            msg[i:i + largo] = hmac.new(ka, bytes(msg), h).digest()[:largo]
        return bytes(msg)
    def correr(self):
        while True:
            try: b, de = self.s.recvfrom(65535)
            except OSError: return
            if self.mudo: continue
            try:
                _, x, _ = leer(b); _, ver, x = leer(x); ver = num(ver)
                if ver == 3: r = self.v3(b)
                else:
                    _, com, x = leer(x)
                    com0, _, vl = com.partition(b'@')
                    if com0 != b'ondi-prueba' or vl and type(self) is Agente or not self.contexto(vl.decode()): continue   # comunidad equivocada: un switch de verdad no contesta
                    p = self.pdu(x, v1=ver == 0)
                    r = p and tlv(0x30, entero(ver) + tlv(4, com) + p)
                if r: self.s.sendto(r, de)
            except Exception as e:
                print('error', e, file=sys.stderr)

class Catalyst(Agente):   # la tabla del bridge cambia según la VLAN que se pide
    def __init__(self, *a): super().__init__(*a); self.fija = dict(self.tabla); self.extra = {}
    def contexto(self, vlan):
        v = int(vlan or 1)
        if v not in CAT_VLAN or v > 1000: return False   # una VLAN que no existe: IOS no contesta
        t = self.fija; up = lambda i: t[P('1.3.6.1.2.1.2.2.1.8.%d' % (10100 + i))][1] == 1; B = '1.3.6.1.2.1.17.'
        bocas = [i for i in range(1, 29) if up(i) and (i == 25 or cat_vlan(i) == v)]; x = {P(B + '1.2.0'): I(len(bocas))}
        for i in bocas: x[P(B + '1.4.1.2.%d' % i)] = I(10100 + i)
        for i, m in [(i, q[1]) for i, q in CAT_BOCAS.items()] + list(self.extra.items()):
            if i in bocas and i != 25: x[P(B + '4.3.1.2.' + '.'.join(str(z) for z in mac(m)))] = I(i)
        if v == 20: x[P(B + '4.3.1.2.' + '.'.join(str(z) for z in mac('44:19:B6:20:00:09')))] = I(25)   # una cámara de SW-CORE, por la troncal
        self.tabla = {**t, **x}; self.orden = sorted(self.tabla); return True

def escaneo(archivo):
    png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAARklEQVR4nGNgGDSAO/7/f3QMA9jk8BqACxBlACGA1wBctmGTw2sANj+jy2MYgM92bK6gvgEUe4EqgUhxNFIlIZGdlAcMAACp5L+QTLOmEAAAAABJRU5ErkJggg=='
    eqs = []
    for (sw, b, v, m, ip, d) in EQUIPOS:
        e = dict(ip=ip, mac=m if v == 10 else '', fab='', puertos=d.get('puertos', [80]), que=[], tipo=d['tipo'], nombre=d.get('nombre', ''), web=d.get('web', ''), modelo=d.get('modelo', ''), serie=d.get('serie', ''), ms=1.2 + b / 10, t='equipo', k=ip + '|')
        if d.get('icono'): e['icono'] = png
        eqs.append(e)
    eqs.append(dict(ip='127.0.0.2', mac='', tipo='switch', puertos=[22, 80], que=[], web='T2600G-28MPS', ms=0.3, t='equipo', k='127.0.0.2|'))
    eqs.append(dict(ip='127.0.0.3', mac='', tipo='router', puertos=[22, 80, 8291], que=[], web='RouterOS router configuration page', ms=0.3, t='equipo', k='127.0.0.3|'))
    json.dump(dict(red='192.168.10.0/24, 192.168.20.0/24, 192.168.30.0/24, 127.0.0.1-4', fecha=time.strftime('%Y-%m-%dT%H:%M:%S-03:00'), equipos=eqs, cambios=dict(nuevos=0, cambioIP=0, faltan=0, repetidas=[], otra=0, sinActivar=0), seg=8.4), open(archivo, 'w'))

def lldp(placa):  # lo que manda SW-CORE por la boca 12 (VLAN 20): sale por la placa cada 2 s
    def t(tipo, v): return struct.pack('>H', tipo << 9 | len(v)) + v
    cuerpo = (t(1, b'\x04' + mac(CORE_MAC)) + t(2, b'\x05' + b'1/0/12') + t(3, b'\x00\x78') + t(4, b'Cam Oficina') + t(5, b'SW-CORE') + t(6, b'JetStream 24-Port Gigabit L2+ Managed Switch')
              + t(7, b'\x00\x14\x00\x04') + t(8, b'\x05\x01' + socket.inet_aton('127.0.0.2') + b'\x02\x00\x00\x00\x64\x00') + t(127, b'\x00\x80\xc2\x01\x00\x14') + t(127, b'\x00\x80\xc2\x03\x00\x14\x07Camaras') + t(0, b''))
    trama = b'\x01\x80\xc2\x00\x00\x0e' + mac(CORE_MAC) + b'\x88\xcc' + cuerpo
    s = socket.socket(socket.AF_PACKET, socket.SOCK_RAW); s.bind((placa, 0))
    while True: s.send(trama); time.sleep(2)

if __name__ == '__main__':
    # --control PUERTO: por UDP se le cambia una boca en marcha, para probar «desenchufar y enchufar» y «desde la pared» (1.9):
    #   «core 7 0» la apaga · «core 7 1» la prende · «core 7 mac AA:BB:CC:DD:EE:FF» aprende esa MAC ahí · «core mudo 1» deja de contestar
    #   «cat 5 0», «cat 5 mac …»: lo mismo en el Catalyst, por número de boca
    a = sys.argv[1:]; seg = float(a[0]) if a and a[0][0].isdigit() else 600
    if '--escaneo' in a: escaneo(a[a.index('--escaneo') + 1])
    puerto = int(a[a.index('--puerto') + 1]) if '--puerto' in a else 161
    if '--lldp' in a: threading.Thread(target=lldp, args=(a[a.index('--lldp') + 1],), daemon=True).start()
    AG = {}
    for corto, ip, tabla, motor in [('core', '127.0.0.2', core(), b'\x80\x00\x2e\x57\x03' + mac(CORE_MAC)), ('router', '127.0.0.3', router(), b'\x80\x00\x3a\x8c\x03' + mac(RT_MAC)), ('piso2', '127.0.0.4', piso2(), b'\x80\x00\x2e\x57\x03' + mac(PISO2_MAC))]:
        AG[corto] = Agente(ip, puerto, tabla, motor); threading.Thread(target=AG[corto].correr, daemon=True).start()
    if '--catalyst' in a: AG['cat'] = Catalyst('127.0.0.5', puerto, catalyst(), b'\x80\x00\x00\x09\x03' + mac(CAT_MAC)); threading.Thread(target=AG['cat'].correr, daemon=True).start()
    def control(p):
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.bind(('127.0.0.1', p)); t0 = time.time()
        while True:
            b, de = s.recvfrom(200); x = b.decode().split(); g = AG[x[0]]
            if x[1] == 'mudo': g.mudo = x[2] == '1'
            elif x[0] == 'cat' and x[2] == 'mac': g.extra[int(x[1])] = x[3]
            elif x[0] == 'cat': g.fija[P('1.3.6.1.2.1.2.2.1.8.%d' % (10100 + int(x[1])))] = I(1 if x[2] == '1' else 2); g.fija[P('1.3.6.1.2.1.2.2.1.9.%d' % (10100 + int(x[1])))] = T(200000 + int((time.time() - t0) * 100))
            elif x[2] == 'mac':
                n = tuple(P('1.3.6.1.2.1.17.7.1.2.2.1.2.10.' + '.'.join(str(z) for z in mac(x[3]))))
                g.tabla[n] = I(int(x[1])); g.tabla[P('1.3.6.1.2.1.17.7.1.2.2.1.3.10.' + '.'.join(str(z) for z in mac(x[3])))] = I(3); g.orden = sorted(g.tabla)
            else:
                g.tabla[P('1.3.6.1.2.1.2.2.1.8.' + x[1])] = I(1 if x[2] == '1' else 2); g.tabla[P('1.3.6.1.2.1.2.2.1.9.' + x[1])] = T(200000 + int((time.time() - t0) * 100))
            s.sendto(b'ok', de)
    if '--control' in a: threading.Thread(target=control, args=(int(a[a.index('--control') + 1]),), daemon=True).start()
    import signal
    def salir(*_):
        if SET_VISTOS: print('SE RECIBIÓ UN SET:', SET_VISTOS, flush=True); os._exit(3)
        os._exit(0)
    signal.signal(signal.SIGINT, salir); signal.signal(signal.SIGTERM, salir)
    print('switch falso listo', flush=True)
    time.sleep(seg); salir()
