# Junta los íconos con volumen (los PNG de iconos3d.py) en las dos láminas de motor/beta/iconos/ y anota el lugar de cada uno en motor/beta/iconos.js.
# Uso: python3 iconos_lamina.py <carpeta de los PNG>      volumen.webp: 64 px por ícono (barra y botones) · volumen-g.webp: 128 px (tarjetas y pantallas de 3x)
#      python3 iconos_lamina.py <carpeta de los PNG> --equipos [carpeta para los sueltos]      equipos.webp: los de instalador (domo, sirena, tablero…), 128 px; y uno por uno, de 192 px
import hashlib, re, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter
EQ = '--equipos' in sys.argv; A = [a for a in sys.argv[1:] if a != '--equipos']; D = Path(A[0]); M = Path(__file__).resolve().parents[2] / 'motor/beta'; COL = 8 if EQ else 12
N = [n for n in re.findall(r'^@equipo\ndef ([a-z]+)' if EQ else r'^@icono\ndef ([a-z]+)', (Path(__file__).parent / 'iconos3d.py').read_text(), re.M) if (D / f'{n}.png').exists()]

def pieza(n, t, sombra, filo):   # el dibujo con su sombra abajo, que se apaga antes del borde; se achica con el alfa ya multiplicado (si no, el borde sale sucio)
    a = Image.open(D / f'{n}.png').convert('RGBA'); w = a.width; s = Image.open(D / f'{n}.sombra.png').convert('RGBA').resize((w, w), Image.LANCZOS).getchannel('A')
    v = Image.new('L', (w, w), 0); ImageDraw.Draw(v).ellipse((w * .05, w * .12, w * .95, w * .96), fill=255); v = v.filter(ImageFilter.GaussianBlur(w * .06)); base = Image.new('RGBA', (w, w), (22, 28, 38, 0)); base.putalpha(ImageChops.multiply(s, v).point(lambda k: int(k * sombra)))
    c = Image.alpha_composite(base, a).convert('RGBa').resize((t - 2, t - 2), Image.LANCZOS).convert('RGBA'); r, g, b, al = c.split(); q = Image.merge('RGB', (r, g, b)).filter(ImageFilter.UnsharpMask(.7, filo, 1)); q.putalpha(al); o = Image.new('RGBA', (t, t)); o.paste(q, (1, 1)); return o

(M / 'iconos').mkdir(exist_ok=True)
for nombre, t, sombra, filo, cal in ((('equipos', 128, .42, 35, 76),) if EQ else (('volumen', 64, .3, 70, 80), ('volumen-g', 128, .42, 35, 66))):
    im = Image.new('RGBA', (COL * t, -(-len(N) // COL) * t))
    for i, n in enumerate(N): im.paste(pieza(n, t, sombra, filo), (i % COL * t, i // COL * t))
    f = M / 'iconos' / f'{nombre}.webp'; im.save(f, quality=cal, alpha_quality=84, method=6); print(f.name, im.size, f.stat().st_size // 1024, 'KB')
j = M / 'iconos.js'; s = j.read_text(); hoja = lambda t: re.sub(r'(iconos/(volumen-g|volumen|equipos)\.webp)\?v=\w+', lambda m: f"{m[1]}?v={hashlib.sha1((M / m[1]).read_bytes()).hexdigest()[:6]}" if (M / m[1]).exists() else m[0], t); s = hoja(s); e = M / 'editor.css'; e.write_text(hoja(e.read_text()));   # el número de cada lámina sale de su contenido
c = 'EQU' if EQ else 'VOL'; s = re.sub(rf"const {c} = '[^']*'", f"const {c} = '{' '.join(N)}'", s, count=1); j.write_text(s); print(len(N), 'íconos')
if EQ and len(A) > 1:   # sueltos, para documentos (PDF) y para quien no usa la lámina
    (S := Path(A[1])).mkdir(parents=True, exist_ok=True)
    for n in N: pieza(n, 192, .42, 25).save(S / f'{n}.webp', quality=86, alpha_quality=84, method=6)
    print(sum(f.stat().st_size for f in S.glob('*.webp')) // 1024, 'KB en', S)
