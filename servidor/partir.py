"""Parte una página grande en una chica más sus archivos con nombre propio, para que abra más rápido (lo usa olumi_pase.py).

La página lleva una llave de seguridad nueva en cada pedido, así que el navegador la baja entera cada vez. Afuera de la página, el código y
los estilos se bajan una sola vez por versión, y el navegador guarda además el código ya preparado para correr. La fuente sigue siendo un
solo archivo (la beta): esto se hace al armar la app.
- Mismo orden y mismo lugar que en la página: nada cambia de prioridad (cada grupo de <style> seguidos es un archivo).
- Se sacan comentarios y espacios, no los nombres: los avisos de error siguen diciendo qué función falló.
- El nombre sale del contenido (app-1a2b3c4d.js): una página nunca puede quedar con el código de otra versión.
Necesita esbuild: «npm i -g esbuild», o ESBUILD=/ruta/al/esbuild.
"""
import hashlib, os, re, shutil, subprocess, sys

GRANDE = 50_000   # un <script> más chico que esto queda en la página
NUESTRO = re.compile(r'(?:app|estilo)\d?-[0-9a-f]{8}\.(?:js|css)')

def achicar(texto, tipo):
    eb = os.environ.get('ESBUILD') or shutil.which('esbuild')
    if not eb: sys.exit('partir.py: falta esbuild (npm i -g esbuild, o ESBUILD=/ruta).')
    r = subprocess.run([eb, f'--loader={tipo}', '--minify-whitespace', '--minify-syntax', '--legal-comments=none', '--charset=utf8', '--log-level=warning',
                        '--target=' + ('es2020' if tipo == 'js' else 'safari15')], input=texto.encode(), capture_output=True)
    if r.returncode or r.stderr: sys.exit(f'partir.py: el {tipo} tiene una falla:\n' + r.stderr.decode()[:2000])
    return r.stdout.decode()

def partir(html):
    """Devuelve (página chica, {nombre: contenido})."""
    ar = {}
    def guardar(nombre, texto, tipo):
        t = achicar(texto, tipo); n = f'{nombre}-{hashlib.sha256(t.encode()).hexdigest()[:8]}.{tipo}'; ar[n] = t; return n
    # primero se apartan los <script> (adentro hay textos con <style>, que no son de la página)
    guiones = []
    def aparta(m): guiones.append(m.group(0)); return f'\0{len(guiones) - 1}\0'
    h = re.sub(r'<script\b[^>]*>.*?</script>', aparta, html, flags=re.S)
    k = 0
    def estilos(m):
        nonlocal k; k += 1
        return f'<link rel="stylesheet" href="{guardar(f"estilo{k}", chr(10).join(re.findall(r"<style[^>]*>(.*?)</style>", m.group(0), re.S)), "css")}?v=1">'
    h = re.sub(r'<style\b[^>]*>.*?</style>(?:\s*<style\b[^>]*>.*?</style>)*', estilos, h, flags=re.S)
    def vuelve(m):
        g = guiones[int(m.group(1))]; a, c = re.fullmatch(r'<script\b([^>]*)>(.*?)</script>', g, re.S).groups()
        return f'<script src="{guardar("app", c, "js")}?v=1"></script>' if len(c) > GRANDE and not a.strip() else g
    h = re.sub('\0(\\d+)\0', vuelve, h)
    return h, ar

# python3 servidor/partir.py   arma olumi/beta/rapida.html: la beta de hoy, partida, para probar cómo abre (unitytech.uy/olumi/beta/rapida.html)
if __name__ == '__main__':
    import pathlib
    B = pathlib.Path(__file__).resolve().parent.parent / 'olumi' / 'beta'
    for f in B.iterdir():
        if NUESTRO.fullmatch(f.name): f.unlink()
    h, ar = partir((B / 'index.html').read_text(encoding='utf8'))
    for n, t in ar.items(): (B / n).write_text(t, encoding='utf8')
    (B / 'rapida.html').write_text(h, encoding='utf8'); print('rapida.html', len(h) // 1024, 'KB ·', ', '.join(ar))
