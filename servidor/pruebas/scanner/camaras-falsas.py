# cámaras falsas: anuncian por multicast como contestan SADP y Dahua (datos inventados)
import socket, struct, time, json, sys
sadp = '''<?xml version="1.0" encoding="UTF-8" ?><ProbeMatch><Uuid>4D5E6F70-1111-2222-3333-444455556666</Uuid><Types>inquiry</Types><DeviceType>139913</DeviceType><DeviceDescription>DS-2CD2143G2-I</DeviceDescription><DeviceSN>DS-2CD2143G2-I20230101AAWRL12345678</DeviceSN><CommandPort>8000</CommandPort><HttpPort>80</HttpPort><MAC>44-19-b6-0c-55-31</MAC><IPv4Address>192.168.1.64</IPv4Address><IPv4SubnetMask>255.255.255.0</IPv4SubnetMask><IPv4Gateway>192.168.1.1</IPv4Gateway><DHCP>false</DHCP><SoftwareVersion>V5.7.3build 220112</SoftwareVersion><Activated>false</Activated></ProbeMatch>'''
otra = sadp.replace('44-19-b6-0c-55-31', '44-19-b6-0c-55-99').replace('DS-2CD2143G2-I20230101AAWRL12345678', 'DS-2CD2143G2-I20230101AAWRL87654321')
j = json.dumps({"mac":"3c:ef:8c:4a:12:09","method":"client.notifyDevInfo","params":{"deviceInfo":{"DeviceType":"IPC-HFW2431S-S-S2","SerialNo":"7A0123PAZ00001","Vendor":"General","Mac":"3c:ef:8c:4a:12:09","HttpPort":80,"IPv4Address":{"IPAddress":"192.168.1.108","SubnetMask":"255.255.255.0"}}}}).encode()
dh = bytes([0x20,0,0,0]) + b'DHIP' + b'\0'*8 + struct.pack('<I', len(j)) + b'\0'*4 + struct.pack('<I', len(j)) + b'\0'*4 + j
def dahua(d):
    j = json.dumps({"mac": d["Mac"], "method": "client.notifyDevInfo", "params": {"deviceInfo": d}}).encode()
    return bytes([0x20,0,0,0]) + b'DHIP' + b'\0'*8 + struct.pack('<I', len(j)) + b'\0'*4 + struct.pack('<I', len(j)) + b'\0'*4 + j
anuncios = [(sadp.encode(), ('239.255.255.250', 37020)), (otra.encode(), ('239.255.255.250', 37020)), (dh, ('239.255.255.251', 37810))]
# --obra (1.7, la revisión): una Hikvision activada con firmware de 2019 (CVE-2021-36260) y una Dahua de la serie 3 con
# firmware de marzo de 2020 (CVE-2021-33044 y 33045). Datos inventados.
if '--obra' in sys.argv:
    vieja = sadp.replace('44-19-b6-0c-55-31', '44-19-b6-0c-55-65').replace('192.168.1.64', '192.168.1.65').replace('AAWRL12345678', 'AAWRL00000065').replace('V5.7.3build 220112', 'V5.5.800build 190710').replace('<Activated>false', '<Activated>true')
    anuncios += [(vieja.encode(), ('239.255.255.250', 37020)), (dahua({"DeviceType": "IPC-HDW3441T-ZS", "SerialNo": "7A0123PAZ00109", "Vendor": "General", "Version": "2.800.0000000.8.R, Build Date: 2020-03-10", "Mac": "3c:ef:8c:4a:12:10", "HttpPort": 80, "IPv4Address": {"IPAddress": "192.168.1.109", "SubnetMask": "255.255.255.0"}}), ('239.255.255.251', 37810))]
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_LOOP, 1)
fin = time.time() + float(next((a for a in sys.argv[1:] if a[0].isdigit()), 600))
while time.time() < fin:
    for b, d in anuncios: s.sendto(b, d)
    time.sleep(0.2)
