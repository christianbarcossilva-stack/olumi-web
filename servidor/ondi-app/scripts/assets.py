#!/usr/bin/env python3
"""Íconos de la app, pantalla de arranque y dibujos del widget, desde el radar con volumen (servidor/iconos).
Ya están armados en nativo/; esto es para rehacerlos si cambia el logo. Necesita rsvg-convert y Pillow.
Uso, desde la raíz del repositorio:  python3 servidor/ondi-app/scripts/assets.py"""
import json, pathlib, re, subprocess
from PIL import Image
R = pathlib.Path(__file__).resolve().parents[3]
N = R / 'servidor/ondi-app/nativo'
I = R / 'servidor/iconos'; ico = lambda n: (I / n).read_text()          # la familia con volumen (servidor/iconos/iconos3d.py)

def svg(cuerpo, vb=32): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vb} {vb}">{cuerpo}</svg>'
def png(s, dest, px, fondo=None):
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['rsvg-convert', '-w', str(px), '-h', str(px), '-o', str(dest)] + (['-b', fondo] if fondo else []), input=s.encode(), check=True)
def pdf(s, dest, pt=24):
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['rsvg-convert', '-f', 'pdf', '-w', str(pt), '-h', str(pt), '-o', str(dest)], input=s.encode(), check=True)
def contents(dest, d): dest.parent.mkdir(parents=True, exist_ok=True); dest.write_text(json.dumps(d, indent=2) + '\n')
INFO = {'author': 'xcode', 'version': 1}

# ícono de la app: el cuadrado entero (iOS redondea las esquinas), sin transparencia; y su versión de noche (iOS 18)
ai = N / 'App/Assets/AppIcon.appiconset'
png(ico('ondi-3d-ios.svg'), ai / 'icono-1024.png', 1024); png(ico('ondi-3d-ios-noche.svg'), ai / 'icono-1024-noche.png', 1024)
for f in ai.glob('*.png'): Image.open(f).convert('RGB').save(f)  # sin canal alfa: Apple rechaza íconos con transparencia
contents(ai / 'Contents.json', {'images': [
    {'filename': 'icono-1024.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'},
    {'appearances': [{'appearance': 'luminosity', 'value': 'dark'}], 'filename': 'icono-1024-noche.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}], 'info': INFO})

# pantalla de arranque: el ícono al medio, sobre el blanco de etiqueta (día) o el grafito del rack (noche)
sp = N / 'App/Assets/Splash.imageset'
ic = ico('ondi-3d.svg')
for nombre, fondo in (('splash-dia.png', '#F4F5F2'), ('splash-noche.png', '#14171A')):
    png(ic, sp / 'tmp.png', 360); base = Image.new('RGB', (2732, 2732), fondo); i = Image.open(sp / 'tmp.png').convert('RGBA')
    base.paste(i, ((2732 - 360) // 2, (2732 - 360) // 2), i); base.save(sp / nombre)
(sp / 'tmp.png').unlink()
contents(sp / 'Contents.json', {'images': [
    {'filename': 'splash-dia.png', 'idiom': 'universal', 'scale': s} for s in ('1x', '2x', '3x')] + [
    {'appearances': [{'appearance': 'luminosity', 'value': 'dark'}], 'filename': 'splash-noche.png', 'idiom': 'universal', 'scale': s} for s in ('1x', '2x', '3x')], 'info': INFO})

# widget: el logo a color y los íconos propios (grilla de 24, trazo 1,8) como PDF de plantilla, los mismos de motor/beta/iconos.js
W = N / 'OndiWidget/Assets.xcassets'
contents(W / 'Contents.json', {'info': INFO})
ic_js = (R / 'motor/beta/iconos.js').read_text()
def icono(k): return re.search(k + r": '([^']*)'", ic_js).group(1)
trazo = lambda c: svg(f'<g fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{c}</g>', 24)
for nombre, cuerpo, plantilla in (('ic-campana', trazo(icono('campana')), True), ('ic-cctv', trazo(icono('cctv')), True), ('ic-radar', trazo(icono('radar')), True)):
    pdf(cuerpo, W / f'{nombre}.imageset/{nombre}.pdf')
    contents(W / f'{nombre}.imageset/Contents.json', {'images': [{'filename': f'{nombre}.pdf', 'idiom': 'universal'}], 'info': INFO,
             'properties': {'preserves-vector-representation': True, **({'template-rendering-intent': 'template'} if plantilla else {})}})
lg = W / 'logo-ondi.imageset'          # el logo va en PNG (con sombras no sirve como PDF), en su versión chica
for x in (1, 2, 3): png(ico('ondi-3d-chico.svg'), lg / f'logo-ondi@{x}x.png', 32 * x)
contents(lg / 'Contents.json', {'images': [{'filename': f'logo-ondi@{x}x.png', 'idiom': 'universal', 'scale': f'{x}x'} for x in (1, 2, 3)], 'info': INFO})
def color(nombre, dia, noche=None):
    c = lambda h: {'color-space': 'srgb', 'components': {'red': f'0x{h[0:2]}', 'green': f'0x{h[2:4]}', 'blue': f'0x{h[4:6]}', 'alpha': '1.000'}}
    imgs = [{'idiom': 'universal', 'color': c(dia)}] + ([{'idiom': 'universal', 'appearances': [{'appearance': 'luminosity', 'value': 'dark'}], 'color': c(noche)}] if noche else [])
    contents(W / f'{nombre}.colorset/Contents.json', {'colors': imgs, 'info': INFO})
color('AccentColor', '0B5FFF', '8DB2FF'); color('WidgetBackground', 'F4F5F2', '14171A')
print('Listo:', ', '.join(sorted(p.name for p in list(N.glob('App/Assets/*')) + list(W.glob('*')) if p.is_dir())))
