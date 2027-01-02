#!/usr/bin/env python3
"""Ícono de Ondi Scanner para iPhone: el radar con volumen de la familia (servidor/iconos/iconos3d.py), en grafito. De día, de noche, tintado (iOS 18) y el logo chico del widget.
Necesita rsvg-convert y Pillow. Uso, desde la raíz: python3 ondi/scanner/armar/icono-iphone.py"""
import json, pathlib, subprocess
from PIL import Image
R = pathlib.Path(__file__).resolve().parents[3]
P = R / 'ondi/scanner/iphone/Ondi Scanner'
ai = P / 'App/Assets.xcassets/AppIcon.appiconset'
I = R / 'servidor/iconos'
def png(nombre, dest, lado=1024, alfa=False):
    subprocess.run(['rsvg-convert', '-w', str(lado), '-h', str(lado), '-o', str(dest), str(I / nombre)], check=True)
    if not alfa: Image.open(dest).convert('RGB').save(dest)          # sin canal alfa: Apple rechaza íconos con transparencia
png('scanner-3d-ios.svg', ai / 'icono-1024.png'); png('scanner-3d-ios-noche.svg', ai / 'icono-1024-noche.png')
# tintado: en grises; iOS le pone el color que eligió cada uno
Image.open(ai / 'icono-1024-noche.png').convert('L').convert('RGB').save(ai / 'icono-1024-tinte.png')
# el logo del widget: la versión chica, sin la grilla
lg = P / 'OndiScannerWidget/Assets.xcassets/logo-scanner.imageset'; lg.mkdir(parents=True, exist_ok=True)
for x in (1, 2, 3): png('scanner-3d-chico.svg', lg / f'logo-scanner@{x}x.png', 32 * x, True)
(lg / 'logo-scanner.pdf').unlink(missing_ok=True)
(lg / 'Contents.json').write_text(json.dumps({'images': [{'filename': f'logo-scanner@{x}x.png', 'idiom': 'universal', 'scale': f'{x}x'} for x in (1, 2, 3)], 'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')
(ai / 'Contents.json').write_text(json.dumps({'images': [
    {'filename': 'icono-1024.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'},
    {'appearances': [{'appearance': 'luminosity', 'value': 'dark'}], 'filename': 'icono-1024-noche.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'},
    {'appearances': [{'appearance': 'luminosity', 'value': 'tinted'}], 'filename': 'icono-1024-tinte.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}],
    'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')
print('listo')
