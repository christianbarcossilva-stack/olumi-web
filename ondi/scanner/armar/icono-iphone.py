#!/usr/bin/env python3
"""Ícono de Ondi Scanner para iPhone: el mismo radar de Ondi, sobre grafito (para que en el App Store no quede igual al de Ondi, que es aguamarina).
Hace la versión de día y la de noche (iOS 18). Necesita rsvg-convert y Pillow. Uso, desde la raíz: python3 ondi/scanner/armar/icono-iphone.py"""
import json, pathlib, re, subprocess
from PIL import Image
R = pathlib.Path(__file__).resolve().parents[3]
ai = R / 'ondi/scanner/iphone/Ondi Scanner.swiftpm/Resources/Assets.xcassets/AppIcon.appiconset'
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
(ai / 'Contents.json').write_text(json.dumps({'images': [
    {'filename': 'icono-1024.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'},
    {'appearances': [{'appearance': 'luminosity', 'value': 'dark'}], 'filename': 'icono-1024-noche.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}],
    'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')
print('listo')
