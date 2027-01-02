# Familia de íconos con volumen de Unity Tech (estilo macOS/iOS 26 de Apple), 20/12/2026.
# Mismo lenguaje que el radar de Ondi: base squircle (rx 230) con gradiente y luz arriba a la izquierda,
# piezas con material (metal, vidrio, plástico), brillo especular, sombras suaves y canto de vidrio fino.
# Uso: python3 iconos3d.py  → escribe todos los SVG en esta carpeta (con esquinas y a sangre para iOS).
# Solo usa degradados, feGaussianBlur y feDropShadow, con la zona del filtro fija en todo el lienzo
# (si no, el trazo grueso de los arcos queda cortado): así Safari (WebKit) lo dibuja igual que Chrome.
import math
import re
from radar3d import icono as radar

CANTO = '<rect x="5" y="5" width="1014" height="1014" rx="226" fill="none" stroke="url(#borde)" stroke-width="10"/>'
GRAFITO = ('#4E565F', '#1E2227')   # base de las herramientas de Ondi (= Ondi Scanner)
CARBON = ('#2E3036', '#121316')    # el #1E1F23 de Olumi y Kliva, con volumen

def svg(base, defs, cuerpo, luz='.35'):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>
 <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{base[0]}"/><stop offset="1" stop-color="{base[1]}"/></linearGradient>
 <radialGradient id="luz" cx=".3" cy=".12" r=".9"><stop offset="0" stop-color="#fff" stop-opacity="{luz}"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient>
 <linearGradient id="borde" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".35" stop-color="#fff" stop-opacity=".08"/><stop offset=".7" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
 <filter id="sombra" filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000" flood-opacity=".4"/></filter>
 <filter id="sombraChica" filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000" flood-opacity=".4"/></filter>
 <filter id="suave" filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><feGaussianBlur stdDeviation="4"/></filter>
{defs}
</defs>
<rect x="0" y="0" width="1024" height="1024" rx="230" fill="url(#bg)"/>
<rect x="0" y="0" width="1024" height="1024" rx="230" fill="url(#luz)"/>
{cuerpo}
<!-- canto de vidrio de la base -->
{CANTO}
</svg>'''

def a_sangre(s):  # iPhone: sin esquinas ni canto, la máscara la pone iOS
    return s.replace('rx="230"', 'rx="0"').replace(CANTO, '')

def lineal(id, paradas, x1=0, y1=0, x2=0, y2=1, esp=''):
    st = ''.join(f'<stop offset="{o}" stop-color="{c}"{"" if a == 1 else f" stop-opacity={chr(34)}{a}{chr(34)}"}/>' for o, c, a in paradas)
    return f' <linearGradient id="{id}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"{esp}>{st}</linearGradient>\n'

def esfera(id, cx, cy, r, claro, medio, oscuro):
    """Punto de la marca como bolita de plástico brillante: halo, sombra, reflejo arriba y luz de rebote abajo."""
    d = (f' <radialGradient id="{id}" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff"/><stop offset=".28" stop-color="{claro}"/>'
         f'<stop offset=".68" stop-color="{medio}"/><stop offset=".94" stop-color="{oscuro}"/><stop offset="1" stop-color="{medio}"/></radialGradient>\n'
         f' <radialGradient id="{id}H"><stop offset="0" stop-color="{claro}" stop-opacity=".55"/><stop offset="1" stop-color="{claro}" stop-opacity="0"/></radialGradient>\n')
    c = (f'<circle cx="{cx}" cy="{cy}" r="{r*2.1:.0f}" fill="url(#{id}H)"/>'
         f'<g filter="url(#sombraChica)"><circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{id})"/></g>'
         f'<ellipse cx="{cx-r*.3:.0f}" cy="{cy-r*.42:.0f}" rx="{r*.36:.0f}" ry="{r*.22:.0f}" fill="#fff" opacity=".85"/>')
    return d, c

def arco(cx, cy, r, a0, a1):
    p = lambda a: (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))
    (x0, y0), (x1, y1) = p(a0), p(a1)
    return f'M{x0:.1f} {y0:.1f}A{r} {r} 0 0 1 {x1:.1f} {y1:.1f}'

# ---------- Ondi Wifi: los dos arcos como piezas de plástico con espesor y el punto amarillo ----------
def wifi():
    cx, cy, w = 512, 712, 92
    defs, cuerpo = '', ''
    for n, r, (claro, medio, lado) in (('az', 380, ('#7DB0FF', '#0B5FFF', '#0637A0')), ('ve', 224, ('#6FE6A3', '#18A957', '#0A6633'))):
        d = arco(cx, cy, r, 225, 315)
        defs += lineal(n, ((0, claro, 1), (.55, medio, 1), (1, medio, 1)), 0, cy - r - w / 2, 0, cy - r * .707 + w / 2, ' gradientUnits="userSpaceOnUse"')
        cuerpo += (f'<g filter="url(#sombra)" fill="none" stroke-linecap="round" stroke-width="{w}">'
                   f'<path d="{d}" stroke="{lado}" transform="translate(6 22)"/><path d="{d}" stroke="url(#{n})"/></g>'
                   f'<path d="{arco(cx, cy, r + 26, 242, 298)}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="14" stroke-linecap="round" filter="url(#suave)"/>'
                   f'<path d="{arco(cx, cy, r - 40, 232, 308)}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="8" stroke-linecap="round"/>')
    d, c = esfera('pto', cx, 676, 74, '#FFE680', '#F7C600', '#B88A00')
    return svg(GRAFITO, defs + d, cuerpo + c)

# ---------- Ondi Cámaras: cámara bala de aluminio con lente de vidrio y el cono de cobertura (verde, amarillo, naranja) ----------
def camaras():
    ax, cy = 518, 507                           # punta del cono (lente) y eje
    tramos = [(648, 104), (764, 192), (868, 272)]  # (x, media altura) de cada corte del cono
    colores = [('#7BE7A6', '#18A957', '#0B6B36'), ('#FFE680', '#F7C600', '#B88E00'), ('#FFB37A', '#FF7A1A', '#B84A00')]
    defs, cono = '', ''
    for i, ((x, h), (claro, medio, oscuro)) in enumerate(zip(tramos, colores)):
        defs += lineal(f'c{i}', ((0, claro, 1), (.5, medio, 1), (1, oscuro, 1)), 0, cy - 272, 0, cy + 272, ' gradientUnits="userSpaceOnUse"')
        e = h * .07                             # el corte se ve como elipse: da la sensación de cono
        if i == 0: ini = f'M{ax} {cy}'
        else:
            px, ph = tramos[i - 1]; pe = ph * .07
            ini = f'M{px} {cy + ph}A{pe:.0f} {ph} 0 0 0 {px} {cy - ph}'
        cono += f'<path d="{ini}L{x} {cy - h}A{e:.0f} {h} 0 0 1 {x} {cy + h}Z" fill="url(#c{i})" fill-opacity=".94"/>'
    x, h = tramos[-1]
    defs += lineal('brilloCono', ((0, '#fff', .45), (.42, '#fff', 0)), 0, cy - h, 0, cy + h, ' gradientUnits="userSpaceOnUse"')
    cono += (f'<path d="M{ax} {cy}L{x} {cy - h}A{h*.07:.0f} {h} 0 0 1 {x} {cy + h}Z" fill="url(#brilloCono)"/>'  # brillo de vidrio arriba
             f'<path d="M{ax} {cy}L{x} {cy - h}" stroke="#fff" stroke-opacity=".7" stroke-width="6" stroke-linecap="round"/>')
    defs += (lineal('cuerpo', ((0, '#FFFFFF', 1), (.42, '#E8ECF0', 1), (.82, '#A9B2BC', 1), (1, '#CDD3DA', 1)))
             + lineal('visera', ((0, '#FFFFFF', 1), (1, '#C9D0D7', 1)))
             + lineal('aro', ((0, '#5E6670', 1), (.5, '#20252B', 1), (1, '#4A525B', 1)))
             + lineal('metal', ((0, '#F4F6F8', 1), (1, '#9AA3AD', 1)), 0, 0, 1, 1)
             + ' <radialGradient id="lente" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#7FB2FF"/><stop offset=".3" stop-color="#0B5FFF"/><stop offset=".75" stop-color="#061C55"/><stop offset="1" stop-color="#03060C"/></radialGradient>\n')
    camara = ('<g filter="url(#sombra)">'
              # soporte de pared: brazo en L y placa
              '<path d="M275 589L250 726H160" fill="none" stroke="#6B747E" stroke-width="46" stroke-linecap="round" stroke-linejoin="round" transform="translate(4 10)"/>'
              '<path d="M275 589L250 726H160" fill="none" stroke="url(#metal)" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>'
              '<rect x="118" y="652" width="50" height="148" rx="20" fill="url(#metal)"/>'
              '<g transform="rotate(14 336 467)">'
              '<rect x="150" y="380" width="330" height="190" rx="78" fill="url(#cuerpo)"/>'            # cuerpo (cilindro)
              '<rect x="466" y="388" width="44" height="174" rx="16" fill="url(#aro)"/>'               # aro del frente
              '<ellipse cx="508" cy="475" rx="30" ry="80" fill="url(#lente)" stroke="#0E1318" stroke-width="8"/>'  # lente de vidrio
              '<ellipse cx="500" cy="440" rx="8" ry="20" fill="#fff" opacity=".85"/>'
              '<path d="M140 392Q140 350 190 350H520Q556 350 556 380V396H140Z" fill="url(#visera)"/>'  # visera
              '<path d="M190 360H516" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".9"/>'
              '<rect x="176" y="404" width="270" height="22" rx="11" fill="#fff" opacity=".55" filter="url(#suave)"/>'
              '</g></g>')
    return svg(GRAFITO, defs, f'<g transform="translate(51 51) scale(.9)"><g filter="url(#sombra)">{cono}</g>{camara}</g>')

# ---------- Olumi: el aro amarillo como anillo macizo (toro) y el punto naranja ----------
def olumi():
    cx, cy, r, w = 481, 541, 199, 101
    ext = r + w / 2; f = lambda v: f'{(v) / ext:.3f}'
    defs = (f' <radialGradient id="toro" cx="{cx}" cy="{cy}" r="{ext}" gradientUnits="userSpaceOnUse">'
            f'<stop offset="{f(r - w/2)}" stop-color="#B57A06"/><stop offset="{f(r - w*.28)}" stop-color="#FFC93C"/><stop offset="{f(r + w*.05)}" stop-color="#FFE39A"/>'
            f'<stop offset="{f(r + w*.32)}" stop-color="#FFC93C"/><stop offset="1" stop-color="#A86F00"/></radialGradient>\n'
            + lineal('toroLuz', ((0, '#fff', .45), (.45, '#fff', 0), (.6, '#000', 0), (1, '#000', .3)), 0, 0, 1, 1))
    cuerpo = (f'<g filter="url(#sombra)"><circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="url(#toro)" stroke-width="{w}"/></g>'
              f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="url(#toroLuz)" stroke-width="{w}"/>'
              f'<path d="{arco(cx, cy, r + 8, 196, 262)}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="20" stroke-linecap="round" filter="url(#suave)"/>'
              f'<path d="{arco(cx, cy, r - 6, 20, 70)}" fill="none" stroke="#FFE7A6" stroke-opacity=".35" stroke-width="12" stroke-linecap="round" filter="url(#suave)"/>')
    d, c = esfera('pto', 723, 298, 70, '#FFC08A', '#FF7A1A', '#B94A00')
    return svg(CARBON, defs + d, cuerpo + c, '.22')

# ---------- Kliva: la K de aluminio, el paso punteado (la persona que entra) y el punto violeta ----------
def kliva():
    def barra(x, y, largo, ancho, ang, relleno):  # cápsula rotada desde (x, y)
        return f'<rect x="{-ancho/2}" y="{-ancho/2}" width="{largo + ancho:.0f}" height="{ancho}" rx="{ancho/2}" fill="{relleno}" transform="translate({x} {y}) rotate({ang:.2f})"/>'
    defs = (lineal('palo', ((0, '#FFFFFF', 1), (.5, '#E6E8EE', 1), (.85, '#AEB4BE', 1), (1, '#D2D6DD', 1)), 0, 0, 1, 0)
            + lineal('brazo', ((0, '#FFFFFF', 1), (.55, '#E3E6EC', 1), (1, '#A6ADB8', 1)))
            + lineal('paso', ((0, '#F3F4F6', .75), (1, '#9AA0AA', .55))))
    ang = math.degrees(math.atan2(302 - 525, 633 - 391)); lb = math.hypot(633 - 391, 302 - 525)
    ap = math.degrees(math.atan2(781 - 579, 674 - 445)); ux, uy = math.cos(math.radians(ap)), math.sin(math.radians(ap))
    pasos = ''.join(barra(445 + ux * s, 579 + uy * s, 43, 38, ap, 'url(#paso)') for s in (0, 108, 216))
    cuerpo = (f'<g filter="url(#sombraChica)">{pasos}</g>'
              f'<g filter="url(#sombra)"><rect x="280" y="200" width="86" height="625" rx="43" fill="url(#palo)"/>{barra(391, 525, lb, 65, ang, "url(#brazo)")}</g>'
              '<rect x="294" y="236" width="16" height="520" rx="8" fill="#fff" opacity=".9" filter="url(#suave)"/>'
              f'<path d="M420 486L604 317" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".8" filter="url(#suave)"/>')
    d, c = esfera('pto', 714, 256, 75, '#C7B4FF', '#9D7CFF', '#5B3BC9')
    return svg(CARBON, defs + d, cuerpo + c, '.22')

ONDI = ('#1A9CC4', '#065C7C', '#0A6F90', '#7FD3EC', '#48C6EE', '#DDF4FB', '#E8F8FD', '#FFFFFF', ('#0B6A8A', '#074E67', '#043447'))
ONDI_NOCHE = ('#1D232A', '#0A0C0F', '#123542', '#4FB9DA', '#3FC3EE', '#7FDDF7', '#2FB8E6', '#BFF0FF', ('#0C2531', '#081822', '#040C12'))
SCANNER = ('#4E565F', '#1E2227', '#2C3137', '#9AA4AE', '#6FB6FF', '#E6EBF0', '#3FA2FF', '#BFE3FF', ('#2A3036', '#1A1E22', '#0E1114'))
SCANNER_NOCHE = ('#22262B', '#0B0D0F', '#1C2024', '#7C8791', '#4E93DD', '#CFD6DD', '#3FA2FF', '#BFE3FF', ('#1A1E22', '#101316', '#07080A'))

# para verse de 18 a 48 px (logo adentro de la app, pestaña, widget): el mismo radar más grande, sin la grilla, con la aguja y el punto más gruesos
def chico(s):
    s, n = re.subn(r'\n <g fill="none" stroke="[^"]*" stroke-opacity="\.28".*?</g>', '', s, flags=re.S)
    s = s.replace('stroke-width="54"', 'stroke-width="66"').replace('r="58" fill="url(#punto)"', 'r="74" fill="url(#punto)"').replace('<!-- el disco del radar', '<g transform="translate(512 512) scale(1.2) translate(-512 -512)"><!-- el disco del radar').replace('<!-- canto de vidrio', '</g><!-- canto de vidrio')
    assert n == 1 and s.count('scale(1.2)') == 1 and '</g><!-- canto' in s
    return s

FAMILIA = {  # nombre → SVG con esquinas (Mac, web, Windows); cada uno sale también «-ios» a sangre
    'ondi-3d': radar('ondi', *ONDI), 'ondi-3d-noche': radar('ondi', *ONDI_NOCHE, luz='.10'),
    'scanner-3d': radar('b', *SCANNER), 'scanner-3d-noche': radar('b', *SCANNER_NOCHE, luz='.10'), 'camaras-3d': camaras(), 'wifi-3d': wifi(),
    'olumi-3d': olumi(), 'kliva-3d': kliva(),
}
if __name__ == '__main__':
    for n in ('ondi-3d', 'scanner-3d'): open(n + '-chico.svg', 'w').write(chico(FAMILIA[n]))
    for n, s in FAMILIA.items():
        open(n + '.svg', 'w').write(s)
        open(n.replace('-3d', '-3d-ios') + '.svg', 'w').write(a_sangre(s))
