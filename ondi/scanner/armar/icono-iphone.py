#!/usr/bin/env python3
"""Ícono de Ondi Scanner para iPhone: el mismo radar de Ondi, sobre grafito (para que en el App Store no quede igual al de Ondi, que es aguamarina).
Hace la versión de día, la de noche y la tintada (iOS 18), y el logo chico del widget. Necesita rsvg-convert y Pillow.
Uso, desde la raíz: python3 ondi/scanner/armar/icono-iphone.py"""
import json, pathlib, re, subprocess
from PIL import Image
R = pathlib.Path(__file__).resolve().parents[3]
P = R / 'ondi/scanner/iphone/Ondi Scanner'
ai = P / 'App/Assets.xcassets/AppIcon.appiconset'
radar = re.search(r'<g .*</g>', (R / 'ondi/icono.svg').read_text()).group(0)   # el radar blanco del logo de Ondi, sin el fondo
fondo = ('<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a525c"/><stop offset="1" stop-color="#262b31"/></linearGradient></defs>'
         '<rect width="32" height="32" fill="url(#g)"/>')
def png(cuerpo, dest):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">{cuerpo}</svg>'
    subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', '-o', str(dest)], input=s.encode(), check=True)
    Image.open(dest).convert('RGB').save(dest)          # sin canal alfa: Apple rechaza íconos con transparencia
# el punto encontrado va en el aguamarina claro de Ondi: une las dos apps sin que los íconos sean iguales
punto = lambda r, c: r.replace('<circle cx="21.6" cy="21" r="2.3" fill="#fff"/>', f'<circle cx="21.6" cy="21" r="2.3" fill="{c}"/>')
png(fondo + punto(radar, '#3fc6ea'), ai / 'icono-1024.png')
png('<rect width="32" height="32" fill="#14171b"/>' + punto(radar, '#3fc6ea').replace('#fff', '#d5dbe2'), ai / 'icono-1024-noche.png')
# tintado: en grises sobre negro; iOS le pone el color que eligió cada uno
png('<rect width="32" height="32" fill="#000"/>' + punto(radar, '#fff').replace('#fff', '#ececec'), ai / 'icono-1024-tinte.png')
Image.open(ai / 'icono-1024-tinte.png').convert('L').convert('RGB').save(ai / 'icono-1024-tinte.png')   # en grises, sin alfa
# el logo del widget: el mismo ícono, vectorial, con las esquinas que le da el widget
lg = P / 'OndiScannerWidget/Assets.xcassets/logo-scanner.imageset'; lg.mkdir(parents=True, exist_ok=True)
subprocess.run(['rsvg-convert', '-f', 'pdf', '-w', '32', '-h', '32', '-o', str(lg / 'logo-scanner.pdf')],
               input=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">{fondo + punto(radar, "#3fc6ea")}</svg>'.encode(), check=True)
(lg / 'Contents.json').write_text(json.dumps({'images': [{'filename': 'logo-scanner.pdf', 'idiom': 'universal'}], 'info': {'author': 'xcode', 'version': 1},
    'properties': {'preserves-vector-representation': True}}, indent=2) + '\n')
(ai / 'Contents.json').write_text(json.dumps({'images': [
    {'filename': 'icono-1024.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'},
    {'appearances': [{'appearance': 'luminosity', 'value': 'dark'}], 'filename': 'icono-1024-noche.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'},
    {'appearances': [{'appearance': 'luminosity', 'value': 'tinted'}], 'filename': 'icono-1024-tinte.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}],
    'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')
print('listo')
