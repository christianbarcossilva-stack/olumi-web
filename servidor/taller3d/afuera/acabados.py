# Taller de afuera · los acabados de cada zona y la lista de modelos.
# acabado: color, aspereza, metal, barniz y qué es: '' fijo · a, b: toma el color de la pieza (a: cabina o chapa; b: carga), y el color de acá solo lo aclara u oscurece
# estado: un led con el color que le toca a cada copia · faro, stop, giro, diurna: se prenden · cinta: devuelve la luz de noche · v: va con los vidrios (el quinto número es cuánto tapa) · barra: de lejos se va al color de la carga
ACAB = dict(
    auto=('#ffffff', .36, .22, 1, 'a'), pintura=('#ffffff', .34, .05, 1, 'a'), pinturaO=('#8d8d8d', .4, .05, 1, 'a'), carga=('#ffffff', .55, .12, 0, 'b'), carga1=('#ffffff', .55, .12, 0, 'b'), carga2=('#ffffff', .55, .12, 0, 'b'), carga3=('#ffffff', .55, .12, 0, 'b'), cargaO=('#c2c2c2', .55, .12, 0, 'b'),
    cargaV=('#ffffff', .55, .12, 0, 'b'), cargaT=('#ffffff', .6, .12, 0, 'b'), rotulo=('#ffffff', .5, 0, 0, 'rotulo'), rotuloP=('#ffffff', .5, 0, 0, 'rotulo'), equipo=('#d3d8da', .42, .1, 0, ''), frio=('#565b5f', .5, .1, 0, ''),
    maq=('#ffffff', .42, .05, .35, 'a'), maqO=('#a8a8a8', .5, .05, .2, 'a'), baliza=('#f08a12', .2, 0, .8, 'giro'), chapaR=('#8f969b', .5, .8, 0, ''),
    fondo=('#6b5a45', .85, 0, 0, ''), fondoT=('#8a8d90', .6, .3, 0, ''),
    negro=('#1b1d20', .55, 0, 0, ''), brillo=('#08090b', .06, 0, 0, ''), junta=('#0d0e10', .75, 0, 0, ''), hueco=('#060708', .95, 0, 0, ''), goma=('#17181a', .88, 0, 0, ''), malla=('#101214', .5, .3, 0, ''),
    chasis=('#2a2e33', .5, .25, 0, ''), pataA=('#2a2e33', .5, .25, 0, ''), pataB=('#2a2e33', .5, .25, 0, ''), alu=('#c3c8cc', .34, 1, 0, ''), cromo=('#e6eaed', .08, 1, 0, ''), llanta=('#c9cdd0', .36, .35, 0, ''), aro=('#b4b9be', .26, .82, 0, ''), lente=('#2a3138', .05, 0, 1, 'faro'), acero=('#73787d', .45, .85, 0, ''), galva=('#a4abb0', .5, .7, 0, ''), fierro=('#4b423c', .85, .3, 0, ''), barra=('#a4abb0', .5, .7, 0, 'barra'),
    interior=('#5d6167', .95, 0, 0, ''), tapiz=('#222427', .85, 0, 0, ''), tablero=('#26282b', .7, 0, 0, ''), cortina=('#8a8478', .95, 0, 0, ''), rojo=('#b3231c', .5, 0, 0, ''), azul=('#1f57a8', .5, 0, 0, ''), amarillo=('#e0a81c', .5, 0, 0, ''), blanco=('#eceeef', .5, 0, 0, ''),
    faro=('#f4f7fb', .15, .2, 0, 'faro'), diurna=('#f7faff', .2, 0, 0, 'diurna'), stop=('#b5140c', .18, 0, 1, 'stop'), giro=('#e07a10', .18, 0, 1, 'giro'), cintaR=('#c3201a', .35, 0, 0, 'cinta'), cintaB=('#e9ecee', .35, 0, 0, 'cinta'), patente=('#dfe1e2', .45, 0, 0, ''),
    # equipos: plástico y metal pintado, frente de vidrio negro, lente, leds infrarrojos y la luz de estado (toma el color de cada copia)
    plast=('#e8ebec', .42, 0, .3, ''), plastG=('#8b9299', .5, .2, 0, ''), plastN=('#1d2023', .4, 0, .4, ''), cristal=('#07090b', .05, 0, 1, ''), lenteC=('#121a30', .03, .2, 1, ''), aroL=('#2c2f33', .3, .6, 0, ''), ir=('#3c1013', .22, 0, .7, ''), cable=('#1c1e20', .7, 0, 0, ''), germanio=('#4a423c', .1, .9, 0, ''), lenteP=('#e4e6e4', .28, 0, .5, ''), aroP=('#b9bebf', .5, 0, 0, ''), lcdT=('#93a28e', .3, 0, .4, ''), estrobo=('#d2452f', .1, 0, 1, ''), estado=('#ffffff', .35, 0, 0, 'estado'), humo=('#0a0d0f', .03, 0, 0, 'v', .7),
    stopF=('#3c0504', .4, .1, 0, ''), stopM=('#6e0c08', .1, 0, 1, 'stop'), opticaR=('#5a0605', .03, 0, 0, 'v', .42), vidrioO=('#0c1114', .03, 0, 0, 'v', .66), vidrio=('#10181c', .03, 0, 0, 'v', .4), optica=('#dfe8ee', .03, 0, 0, 'v', .1))
AO_FIJO = dict(cargaV=1, cargaT=1, carga1=1, carga2=.92, carga3=.82, fondo=.55, fondoT=.6, barra=.9)   # paños grandes: la sombra de contacto medida en sus cuatro esquinas (pegadas al larguero) oscurecería todo; cresta, flanco y valle llevan la suya. Las barras de cierre nacen y mueren adentro de sus guías: medidas ahí, saldrían negras
MODELOS = {}
def modelo(id, **o):
    def d(f): MODELOS[id] = dict(id=id, f=f, **o); return f
    return d
