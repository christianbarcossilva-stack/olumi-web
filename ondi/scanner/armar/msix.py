#!/usr/bin/env python3
"""Arma el paquete MSIX de Ondi Scanner para subir a la Microsoft Store, desde cualquier compu (sin el SDK de Windows).

El paquete va SIN FIRMA: la Store lo firma con su certificado al publicarlo. Para instalarlo a mano en una compu
hay que firmarlo antes (no es para eso).

Uso:
  python3 armar/msix.py OndiScanner.exe carpeta-de-iconos salida.msix \
      --nombre "UnityTech.OndiScanner" --editor "CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX" \
      --editor-nombre "Unity Tech" --version 1.1.0

--nombre, --editor y --editor-nombre salen de Partner Center (Identidad del producto), después de reservar el nombre.
No son secretos. Con los valores de ejemplo el paquete se arma igual, pero la Store lo rechaza al subirlo.

Formato (OPC/ZIP): los archivos van sin comprimir y en este orden: el programa, los íconos, AppxManifest.xml,
AppxBlockMap.xml y [Content_Types].xml. El mapa de bloques lleva el SHA-256 de cada bloque de 64 KB de cada archivo.
"""
import argparse, base64, hashlib, os, struct, sys, zipfile
from xml.sax.saxutils import escape

BLOQUE = 64 * 1024

MANIFIESTO = """<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:desktop2="http://schemas.microsoft.com/appx/manifest/desktop/windows10/2"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap desktop2 rescap">
  <Identity Name="{nombre}" Publisher="{editor}" Version="{version}" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>Ondi Scanner</DisplayName>
    <PublisherDisplayName>{editor_nombre}</PublisherDisplayName>
    <Logo>Assets\\StoreLogo.png</Logo>
    <Description>Escáner de red gratis de Ondi: todos los equipos de la red en segundos.</Description>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Resources>
    <Resource Language="es" />
    <Resource Language="en-us" />
  </Resources>
  <Applications>
    <Application Id="OndiScanner" Executable="OndiScanner.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="Ondi Scanner" Description="Escáner de red gratis de Ondi" BackgroundColor="transparent"
        Square150x150Logo="Assets\\Square150x150Logo.png" Square44x44Logo="Assets\\Square44x44Logo.png">
        <uap:DefaultTile Wide310x150Logo="Assets\\Wide310x150Logo.png" ShortName="Ondi Scanner" />
      </uap:VisualElements>
      <Extensions>
        <!-- «Usar desde el celular»: deja entrar al puerto 47801 en redes privadas sin el cartel del firewall -->
        <desktop2:Extension Category="windows.firewallRules">
          <desktop2:FirewallRules Executable="OndiScanner.exe">
            <desktop2:Rule Direction="in" IPProtocol="TCP" LocalPortMin="47801" LocalPortMax="47801" Profile="domainAndPrivate" />
          </desktop2:FirewallRules>
        </desktop2:Extension>
      </Extensions>
    </Application>
  </Applications>
  <Capabilities>
    <Capability Name="internetClient" />
    <Capability Name="privateNetworkClientServer" />
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
"""

TIPOS = """<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="exe" ContentType="application/x-msdownload" /><Default Extension="png" ContentType="image/png" /><Override PartName="/AppxManifest.xml" ContentType="application/vnd.ms-appx.manifest+xml" /><Override PartName="/AppxBlockMap.xml" ContentType="application/vnd.ms-appx.blockmap+xml" /></Types>"""

ICONOS = ["Square44x44Logo.png", "Square150x150Logo.png", "Wide310x150Logo.png", "StoreLogo.png"]


def version4(v):
    p = [int(x) for x in v.split(".")]
    p = (p + [0, 0, 0, 0])[:4]
    p[3] = 0  # la Store pide que el cuarto número sea 0
    return ".".join(str(x) for x in p)


def armar(exe, iconos, salida, nombre, editor, editor_nombre, version):
    partes = [("OndiScanner.exe", open(exe, "rb").read())]
    for n in ICONOS:
        f = os.path.join(iconos, n)
        if not os.path.exists(f):
            sys.exit("Falta el ícono " + f)
        partes.append(("Assets/" + n, open(f, "rb").read()))
    man = MANIFIESTO.format(nombre=escape(nombre), editor=escape(editor, {'"': "&quot;"}), editor_nombre=escape(editor_nombre), version=version4(version))
    partes.append(("AppxManifest.xml", man.encode("utf-8")))

    tmp = salida + ".tmp"
    if os.path.exists(tmp):
        os.remove(tmp)
    lfh = {}
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_STORED) as z:
        for n, datos in partes:
            zi = zipfile.ZipInfo(n, date_time=(2026, 1, 1, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_STORED
            zi.create_system = 0
            z.writestr(zi, datos)
        # el mapa de bloques: el tamaño de cada encabezado local se lee del zip ya escrito (más abajo)
    with zipfile.ZipFile(tmp) as z:
        raw = open(tmp, "rb").read()
        for zi in z.infolist():
            o = zi.header_offset
            assert raw[o:o + 4] == b"PK\x03\x04"
            ln, le = struct.unpack("<HH", raw[o + 26:o + 30])
            lfh[zi.filename] = 30 + ln + le
    bm = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
          '<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">']
    for n, datos in partes:
        bm.append('<File Name="%s" Size="%d" LfhSize="%d">' % (escape(n.replace("/", "\\")), len(datos), lfh[n]))
        for i in range(0, max(len(datos), 1), BLOQUE):
            bm.append('<Block Hash="%s" />' % base64.b64encode(hashlib.sha256(datos[i:i + BLOQUE]).digest()).decode())
        bm.append("</File>")
    bm.append("</BlockMap>")
    with zipfile.ZipFile(tmp, "a", zipfile.ZIP_STORED) as z:
        for n, datos in [("AppxBlockMap.xml", "".join(bm).encode("utf-8")), ("[Content_Types].xml", TIPOS.encode("utf-8"))]:
            zi = zipfile.ZipInfo(n, date_time=(2026, 1, 1, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_STORED
            z.writestr(zi, datos)
    os.replace(tmp, salida)
    return man


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("exe"); a.add_argument("iconos"); a.add_argument("salida")
    a.add_argument("--nombre", default="UnityTech.OndiScanner")
    a.add_argument("--editor", default="CN=00000000-0000-0000-0000-000000000000")
    a.add_argument("--editor-nombre", default="Unity Tech")
    a.add_argument("--version", default="1.1.0")
    o = a.parse_args()
    armar(o.exe, o.iconos, o.salida, o.nombre, o.editor, o.editor_nombre, o.version)
    print("listo:", o.salida, os.path.getsize(o.salida), "bytes")
