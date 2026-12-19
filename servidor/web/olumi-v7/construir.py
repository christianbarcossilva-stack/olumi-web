#!/usr/bin/env python3
"""Arma la web de Olumi v7 (el camino del pedido y las animaciones nuevas) a partir de la página pública de hoy (olumi/index.html, v6) y de las piezas de esta carpeta.
Christian 26/11 00:19: «hay que mejorar la web, que el camino sea mejor y nuevas animaciones para que impacte más».
uso: construir.py SALIDA [previa]   · con «previa» sale sin indexar y con la chapita «Vista previa» (para /nuevo/olumi/)
Piezas: historia.html (la historia con la maqueta; su portada es el inicio D), cierre.html (el cierre), v7.css, v7.js, y el estilo y el guion del inicio (inicio-d/inicio.css e inicio.js). Todo lo demás sale de la v6 tal cual (textos, planes, preguntas)."""
import os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); rd = lambda n: open(os.path.join(AQUI, n), encoding='utf-8').read()
WEB = os.environ.get('WEB', os.path.abspath(os.path.join(AQUI, '..', '..', '..'))); BASE = os.environ.get('BASE', os.path.join(WEB, 'olumi', 'index.html'))   # la web es este mismo repositorio
s = open(BASE, encoding='utf-8').read(); previa = len(sys.argv) > 2 and sys.argv[2] == 'previa'
if 'Olumi web v7' in s and 'BASE' not in os.environ: s = rd('base-v6.html')   # la pública ya es la v7: se parte de la copia de la v6 que quedó guardada acá
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100]); s = s.replace(a, b)
assert 'Olumi web v7' not in s, 'la base ya es la v7: usar BASE=<copia de la v6>'
# cabeza: la página sabe que hay guion (lo que aterriza arranca escondido solo si el guion corre; si a los 5 s no corrió, se muestra todo)
rep("<meta name=\"viewport\"", "<script>document.documentElement.classList.add('js');setTimeout(function(){if(!window.__olumiOk)document.documentElement.classList.remove('js')},5000)</script>\n<meta name=\"viewport\"")
if previa: rep('<link rel="canonical" href="https://unitytech.uy/olumi/">', '<meta name="robots" content="noindex">\n<link rel="canonical" href="https://unitytech.uy/olumi/">')
rep("/* Olumi web v6 (pública desde el 23/11; vista previa del 22/11)", "/* Olumi web v7 (26/11): el camino del pedido en la maqueta, la cámara con pausas, las horas que funden y lo demás que aterriza (ver el bloque v7 al final).\n   Olumi web v6 (pública desde el 23/11; vista previa del 22/11)")
rep('.vprev{position:fixed;', rd('v7.css').strip() + '\n.vprev{position:fixed;')
if previa: rep('\n</style>', '\np.vprev.gl{left:24px;transform:none}@media (max-width:860px){p.vprev.gl{position:absolute;top:calc(84px + env(safe-area-inset-top,0px));bottom:auto;left:16px;font-size:11.5px;padding:6px 11px}}\n</style>')   # la chapita de vista previa, a la izquierda: abajo a la derecha va el riel del día (el estilo grande: desde el 16/12 hay otro <style> arriba, el de las letras)
# la historia
a = s.index('<section class="cine" id="cine"'); b = s.index('<section id="crm" class="crm">'); s = s[:a] + rd('historia.html').strip() + '\n\n' + s[b:]
# 17/12 · las descargas con placas de vidrio y, de fondo, el recorrido del pedido (descargas.html, descargas.css, recorrido.js). Públicas desde el 17/12 (el «sí» de Christian, 18:40).
a = s.index('<section id="descargas"'); b = s.index('</section>', a) + 10; s = s[:a] + rd('descargas.html').strip() + s[b:]
rep('.vprev{position:fixed;', rd('descargas.css').strip() + '\n.vprev{position:fixed;')
rep('<script src="/descargas.js?v=6" defer></script>', '<script>\n' + rd('recorrido.js').strip() + '\n</script>\n<script src="/descargas.js?v=9" defer></script>')
# 17/12 noche · tu descarga es un pedido (pedido.js, pedido.css): el punto del logo sale, baja por el plano y llega a la placa. Pública desde el 17/12 20:19 (el «sí» de Christian).
if True:
    rep('.vprev{position:fixed;', rd('pedido.css').strip() + '\n.vprev{position:fixed;')
    rep(".utdl-pasos summary,.utdl-link", ".utdl-pasos summary,.utdl-pasos li,.utdl-link")   # el pedido abre «Cómo se abre la primera vez»: los del fondo esquivan también los pasos (al pasar a público, va en recorrido.js)
    rep('<script src="/descargas.js?v=9" defer></script>', '<script>\n' + rd('pedido.js').strip() + '\n</script>\n<script src="/descargas.js?v=9" defer></script>')
# 18/12 noche · el inicio D (la mezcla de A, B y C: la marca con el punto que recorre el plano y la pila de placas del pedido). Su portada, la capa y el plano ya están en historia.html.
# Público desde el 18/12 (Christian 21:08 «pasa todo a unitytech.uy», 21:12 «te dejo que elijas vos»): sin la chapita de la letra, con la letra de hoy.
rep('.vprev{position:fixed;', rd('inicio-d/inicio.css').strip() + '\n.vprev{position:fixed;')
# lo que aterriza: cabezas de sección, grillas, capturas
s, n = re.subn(r'<div class="head">', '<div class="head" data-a>', s); assert n == 7, n   # 7 desde el 16/12 (lo nuevo)
rep('<div class="grid">\n    <article class="big gl">', '<div class="grid" data-a>\n    <article class="big gl">')
rep('<img src="/olumi/img/escritorio-crm.webp" data-claro="/olumi/img/escritorio-crm-claro.webp" width="1280" height="800" loading="lazy" alt="El CRM en tablero: oportunidades con número, servicio, prioridad, cliente, obra, monto y próxima actividad, en columnas por etapa">',
    '<span class="shot"><img src="/olumi/img/escritorio-crm.webp" data-claro="/olumi/img/escritorio-crm-claro.webp" width="1280" height="800" loading="lazy" alt="El CRM en tablero: oportunidades con número, servicio, prioridad, cliente, obra, monto y próxima actividad, en columnas por etapa"></span>')
rep('<figure class="desk">', '<figure class="desk" data-a="solo">')
rep('<div class="phones">', '<div class="phones" data-a>')
rep('<div class="grid3">', '<div class="grid3" data-a>', 1)   # las descargas ya traen su grilla
rep('<ul class="feat">', '<ul class="feat" data-a>')
rep('<div class="plans">', '<div class="plans" data-a>')
# los precios cuentan al aparecer: cada número de plan pago lleva su data-cuenta (el que sea: los precios cambian en base-v6.html)
s, n = re.subn(r'<div class="num">([1-9]\d*)<small>US\$', r'<div class="num" data-cuenta="\1">\1<small>US$', s); assert n == 2, n
# el cierre, antes del pie
rep('</main>', rd('cierre.html').strip() + '\n</main>')
if previa: rep('<footer>', '<p class="vprev gl" aria-hidden="true">Vista previa · todavía no es la página pública</p>\n<footer>')
# el guion
a = s.index('<script>\n(function(){'); b = s.index('</script>', a) + 9
js = rd('v7.js').strip(); assert js.endswith('})();')
# el guion se revisa antes de armar (un «//» en el medio de un renglón ya se comió el resto una vez: no se arma una página rota)
import shutil, subprocess, tempfile
if shutil.which('node'):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as t: t.write(js)
    r = subprocess.run(['node', '--check', t.name], capture_output=True, text=True); os.unlink(t.name)
    assert r.returncode == 0, 'v7.js no pasa la revisión:\n' + r.stderr[:600]
    r = subprocess.run(['node', '--check', os.path.join(AQUI, 'recorrido.js')], capture_output=True, text=True); assert r.returncode == 0, 'recorrido.js no pasa la revisión:\n' + r.stderr[:600]
    r = subprocess.run(['node', '--check', os.path.join(AQUI, 'pedido.js')], capture_output=True, text=True); assert r.returncode == 0, 'pedido.js no pasa la revisión:\n' + r.stderr[:600]
    r = subprocess.run(['node', '--check', os.path.join(AQUI, 'inicio-d', 'inicio.js')], capture_output=True, text=True); assert r.returncode == 0, 'inicio-d/inicio.js no pasa la revisión:\n' + r.stderr[:600]
else: print('aviso: no hay node, el guion sale sin revisar')
s = s[:a] + '<script>\n' + js[:-5] + '  window.__olumiOk=1;\n})();\n</script>\n<script>\n' + rd('inicio-d/inicio.js').strip() + '\n</script>' + s[b:]   # el guion del inicio, después del de la página
AVISO = '<!-- Esta página se arma con servidor/web/olumi-v7/construir.py: no se edita a mano (lo de abajo de la historia sale de base-v6.html; la historia, el cierre, el estilo y el guion, de historia.html, cierre.html, v7.css y v7.js). -->'
assert s.lstrip().lower().startswith('<!doctype html>') and AVISO not in s; i = s.lower().index('<!doctype html>') + len('<!doctype html>'); s = s[:i] + '\n' + AVISO + s[i:]
# el pie: el símbolo de Unity Tech (el icosaedro) con «UNITY TECH» en vez de la U vieja, y la frase de la portada (servidor/web/marca/pie.py)
sys.path.insert(0, os.path.join(AQUI, '..', 'marca')); import pie
s = pie.poner(s, '<a class="logo" href="/"><svg viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" rx="30" fill="#1E1F23"/><path d="M38 40v26a22 22 0 0 0 44 0V40" stroke="#f3f0eb" stroke-width="12" fill="none" stroke-linecap="round"/></svg>Unity Tech</a><p>Software hecho en Montevideo por gente que instala fibra, cámaras y redes todos los días.</p>', 'html.n', 'var(--ink)')
s = s.replace(pie.BLOQUE, pie.BLOQUE + '<p>' + pie.FRASE + '</p>', 1)
sys.path.insert(0, os.path.join(AQUI, '..')); import idiomas_web; s = idiomas_web.inyectar(s, '--idm-acento:#D95F00;--idm-acento-n:#FF8A3D')   # los idiomas de las webs (28/11); el naranja de Olumi
tmp = sys.argv[1] + '.tmp'; open(tmp, 'w', encoding='utf-8').write(s); os.replace(tmp, sys.argv[1])   # de una: nadie lee la página a medio escribir
print('v7 armada en', sys.argv[1], len(s), 'bytes', '(vista previa)' if previa else '')
