# Taller de muebles · la lista. Cada modelo es una función que recibe el banco (m) y arma la geometría; acá se anota con su ficha.
MUEBLES = {}
DE_SIEMPRE = dict(goma='goma', cromo='cromo', plastico='plastico-negro', luz='luz', led='luz-led', vidrio='vidrio', papel='papel', tierra='tierra', pantalla='pantalla', espejo='espejo', loza='loza', inox='inox', estampa='estampa', visor='visor', libro='libro', cuadro='cuadro', cinta='plastico:#c9ab7c', costado='metal-gris', jabon='plastico-blanco', hoja='hoja', corteza='hoja')   # zonas que llevan siempre lo mismo
# pedazos de la lámina de estampas (x, y, ancho, alto en puntos, desde arriba a la izquierda; ver estampas/estampas.html) y su lugar en la textura
ESTAMPA = dict(teclado=(0, 0, 1024, 310), tecladoNb=(0, 316, 620, 204), telefono=(628, 316, 196, 106), impresora=(830, 316, 190, 130), microondas=(628, 428, 92, 92), cafetera=(726, 428, 98, 92), termostato=(830, 452, 90, 68), extintor=(926, 452, 94, 68),
    informe=(0, 526, 150, 212), presupuesto=(154, 526, 150, 212), grafico=(308, 526, 150, 212), plano=(462, 526, 150, 212), agenda=(616, 526, 150, 212), cuaderno=(770, 526, 150, 212), nota1=(926, 526, 94, 66), nota2=(926, 596, 94, 66), nota3=(926, 666, 94, 66), almanaque=(0, 744, 212, 160), reloj=(218, 744, 200, 200), carpeta=(424, 744, 120, 120),
    papel=(550, 744, 118, 58), plastico=(674, 744, 118, 58), resto=(798, 744, 118, 58), rotulo=(550, 808, 366, 56), heladera=(424, 870, 596, 74), cantos=(4, 954, 1016, 66))
def est(k, m=1): x, y, w, h = ESTAMPA[k]; return ((x + m) / 1024, 1 - (y + h - m) / 1024, (x + w - m) / 1024, 1 - (y + m) / 1024)
def mueble(id, n, g, z, p='', e=None, apoyo='piso', **mas):
    """n: nombre · g: categoría · z: zonas con su acabado de fábrica ('=otra' copia) · p: palabras para buscarlo
    e: franja que se estira por eje del motor (x ancho, y alto, z fondo): lo de afuera no se deforma · apoyo: piso, pared, techo o nada"""
    def d(f): assert id not in MUEBLES, id; MUEBLES[id] = dict(id=id, n=n, g=g, z=z, p=p, e=e, apoyo=apoyo, f=f, **mas); return f
    return d
# juegos: varias cosas que se ponen, se mueven y se copian como una sola: [modelo, x, y, z, giro, acabados], en los ejes del motor (el frente mira a +z)
JUEGOS = {
    'equipo-1': ['Equipo: monitor, teclado y teléfono', [['monitor-27', 0, 0, -.13, .02], ['teclado', -.03, 0, .21], ['mouse', .27, 0, .21, -.06], ['telefono-ip', -.49, 0, -.02, .32], ['papeles', .47, 0, .06, -.1], ['taza', .42, 0, -.2, 2.3]]],
    'equipo-2': ['Equipo: dos monitores', [['monitor-doble', 0, 0, -.18], ['teclado', -.02, 0, .21], ['mouse', .28, 0, .21, -.05], ['cuaderno', -.42, 0, .18, .05], ['lapicero', .52, 0, -.1], ['taza', -.5, 0, -.08, .7, {'loza': 'loza'}]]],
    'equipo-3': ['Equipo: notebook y monitor', [['monitor-brazo', .14, 0, -.12, -.05], ['notebook', -.38, 0, .06, .38], ['teclado', .12, 0, .21], ['mouse', .42, 0, .21, -.08], ['taza', .52, 0, -.1, 1.1, {'loza': 'loza:#b9674a'}]]],
    'equipo-4': ['Equipo: notebook y agenda', [['notebook', 0, 0, .06], ['mouse', .27, 0, .14, -.1], ['cuaderno', -.36, 0, .12, .12], ['taza', .4, 0, -.1, 2.6, {'loza': 'loza:#5d7a5f'}], ['papeles', -.42, 0, -.17, .35]]],
    'equipo-5': ['Equipo: monitor y auricular', [['monitor-24', 0, 0, -.12], ['teclado', -.03, 0, .19], ['mouse', .25, 0, .19, -.06], ['auricular', -.40, 0, .06, .5], ['taza', .40, 0, -.08, 1.9, {'loza': 'loza:#3f5870'}]]],
    'equipo-6': ['Equipo: notebook', [['notebook', -.04, 0, .06, .06], ['mouse', .24, 0, .12, -.1], ['taza', .36, 0, -.05, 2.2, {'loza': 'loza'}]]]}
