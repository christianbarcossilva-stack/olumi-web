# Sonido del video de presentación de Ondi: todo sintetizado acá (sin muestras de nadie), puesto en el cuadro exacto de cada acción.
# Lee eventos-<escena>.json (los deja cada guion, también en seco: SECO=1 DSF=1 node dosd.js excel) y escribe sonido.wav.
# Uso: python3 sonido.py [salida.wav]
import json, os, sys, wave
import numpy as np
from scipy import signal

SR, FPS = 48000, 30
AQUI = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(11)

def tt(d): return np.arange(int(SR * d)) / SR
def dec(d, tau, atk=0.002):  # golpe: sube en `atk` y se apaga con `tau`
    t = tt(d); return np.minimum(1, t / atk) * np.exp(-t / tau)
def seno(f, d): return np.sin(2 * np.pi * f * tt(d))
def barrido(f0, f1, d):
    t = tt(d); f = f0 * (f1 / f0) ** (t / max(d, 1e-6)); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def ruido(d): return rng.standard_normal(int(SR * d))
def filtro(x, tipo, f, orden=2): return signal.sosfilt(signal.butter(orden, f, btype=tipo, fs=SR, output='sos'), x)
def hann(n): return np.hanning(max(2, n))
def poner(dst, src, t, amp=1.0, pan=0.0):  # suma `src` (mono) en `dst` (estéreo) en el segundo t
    i = int(round(t * SR))
    if i < 0: src = src[-i:]; i = 0
    n = min(len(src), dst.shape[0] - i)
    if n <= 0: return
    k = min(n, 240); src = src[:n].copy(); src[-k:] *= np.linspace(1, 0, k)   # 5 ms de salida: ningún sonido corta en seco
    a = (1 + pan) / 2 * np.pi / 2; dst[i:i + n, 0] += src[:n] * amp * np.cos(a) * 1.41; dst[i:i + n, 1] += src[:n] * amp * np.sin(a) * 1.41
def suma(d, *partes):  # varias capas, cada una (señal, segundo en que entra)
    o = np.zeros(int(SR * d))
    for x, t in partes:
        i = int(t * SR); n = min(len(x), len(o) - i)
        if n > 0: o[i:i + n] += x[:n]
    return o

# ---------- los sonidos ----------
def s_clic(f=1900.0, amp=1.0):  # el clic de la interfaz: corto y blando
    return amp * filtro(0.5 * seno(f, .06) * dec(.06, .006) + 0.25 * seno(f / 2, .06) * dec(.06, .010) + 0.3 * filtro(ruido(.06), 'high', 4000) * dec(.06, .002, .0005), 'low', 7000)
def s_tecla():
    f = rng.uniform(1500, 2300); return 0.5 * seno(f, .04) * dec(.04, .004) + 0.5 * filtro(ruido(.04), 'band', [2000, 5500]) * dec(.04, .003, .0005)
def s_tono(f, d=.12, tau=.05):  # una nota corta y redonda
    return (seno(f, d) + 0.18 * seno(2 * f, d)) * dec(d, tau, .004)
def s_boca():  # elegir una boca
    return suma(.16, (0.5 * s_tono(1320, .14, .035), 0), (0.35 * filtro(ruido(.03), 'band', [3000, 8000]) * dec(.03, .002, .0005), 0))
def traba(amp=1.0):  # la traba del RJ45: dos golpecitos secos y un fondo sordo
    a = 0.5 * filtro(ruido(.05), 'band', [1500, 6000]) * dec(.05, .004, .0005)
    b = 0.6 * filtro(ruido(.05), 'band', [2500, 8000]) * dec(.05, .003, .0005) + 0.2 * seno(2600, .05) * dec(.05, .008)
    g = 0.35 * barrido(220, 140, .12) * dec(.12, .03)
    return amp * suma(.2, (a, 0), (g, 0), (b, .028))
def s_cable():  # enchufar: la traba y dos notas que suben
    return suma(.42, (traba(), 0), (0.42 * s_tono(880, .08, .03), .06), (0.42 * s_tono(1318.5, .3, .09), .115))
def s_saca():  # desenchufar: la traba al revés y dos notas que bajan
    return suma(.42, (traba(.7), 0), (0.3 * barrido(300, 180, .1) * dec(.1, .02), .02), (0.34 * s_tono(1318.5, .08, .03), .05), (0.34 * s_tono(880, .28, .08), .105))
def s_punta():  # levantar la punta de un cable
    return suma(.3, (traba(.6), 0), (0.25 * s_tono(988, .2, .05), .04))
def s_equipo(grave=1.0, amp=1.0):  # un equipo que entra al rack: se desliza, apoya y hace «tic» contra el parante
    n = int(SR * .15); roce = 0.2 * filtro(ruido(.15), 'band', [500, 3200]) * (np.linspace(0, 1, n) ** 2.2)
    golpe = suma(.32, (0.5 * barrido(112 * grave, 58 * grave, .32) * dec(.32, .075 / grave ** .5, .003), 0), (0.38 * barrido(340 * grave, 190 * grave, .14) * dec(.14, .03, .002), 0), (0.4 * filtro(ruido(.12), 'low', 1100) * dec(.12, .025, .001), 0))
    tic = 0.13 * seno(3100, .08) * dec(.08, .012) + 0.07 * seno(4700, .08) * dec(.08, .008)
    tic2 = 0.06 * seno(3600, .05) * dec(.05, .008)
    return amp * suma(.6, (roce, 0), (golpe, .14), (tic, .142), (tic2, .2))
def s_aparece():  # algo que aparece en pantalla
    return 0.5 * barrido(480, 920, .16) * dec(.16, .045, .004)
def s_ajuste():  # un ajuste que queda puesto
    return suma(.3, (0.4 * s_tono(1046.5, .06, .025), 0), (0.4 * s_tono(1568, .22, .06), .045))
def s_modo():  # se prende el modo de cablear
    return suma(.5, (0.3 * barrido(320, 960, .2) * hann(int(SR * .2)), 0), (0.35 * s_tono(1568, .28, .08), .17))
def soplo(d, sube=True, amp=1.0, lo=(300, 900), hi=(1200, 3400)):  # aire que pasa: para acercar, alejar y girar
    x = ruido(d); a = filtro(x, 'band', list(lo)); b = filtro(x, 'band', list(hi)); u = np.linspace(0, 1, len(x)); u = u if sube else 1 - u
    return amp * ((1 - u) * a + u * b * 0.8) * hann(len(x))
def campana(f, d=1.6, tau=.5):  # la nota de la marca: redonda, con brillo arriba
    o = np.zeros(int(SR * d))
    for m, a, k in ((1, 1, 1), (2.0, .34, .55), (3.01, .12, .32), (4.2, .05, .2)):
        for c in (-3, 3): o += a * .5 * seno(f * m * 2 ** (c / 1200), d) * dec(d, tau * k, .003)
    return o
def colchon(notas, d, atk=.5, rel=1.4):  # el acorde largo de fondo
    n = int(SR * d); t = np.arange(n) / SR; o = np.zeros(n)
    for f in notas:
        for c in (-5, 4): o += (np.sin(2 * np.pi * f * 2 ** (c / 1200) * t + rng.uniform(0, 6.28)) + 0.12 * np.sin(2 * np.pi * 2 * f * t)) * .5
    e = np.minimum(1, t / atk) * np.minimum(1, np.maximum(0, (d - t) / rel)); e = e * e * (3 - 2 * e)
    return filtro(o / len(notas), 'low', 2400) * e * (1 + 0.08 * np.sin(2 * np.pi * .31 * t))
def sonar(f=1568.0):  # el «ping» del radar del logo, con dos ecos
    return suma(2.4, (campana(f, 1.4, .42), 0), (0.36 * campana(f, 1.2, .36), .34), (0.15 * campana(f, 1.0, .3), .68))
def s_listo():  # terminó bien: tres notas que suben
    return suma(1.8, (0.5 * campana(783.99, 1.2, .3), 0), (0.5 * campana(1046.5, 1.2, .3), .09), (0.55 * campana(1318.5, 1.5, .4), .18))

DO, LA, FA, SOL = [130.81, 196.0, 329.63, 392.0, 587.33], [110.0, 164.81, 261.63, 392.0, 493.88], [87.31, 174.61, 261.63, 329.63, 392.0], [98.0, 196.0, 293.66, 392.0, 440.0]
NOTAS = [523.25, 659.26, 783.99, 1046.5]  # o · n · d · i

def marca(seco, tono, t0, fin=False):  # la firma de Ondi: aire, golpe del logo, cuatro notas (una por letra), el ping del radar y el acorde
    poner(seco, soplo(.8, True, .16), t0 + .15)
    poner(seco, 0.5 * barrido(74, 44, .5) * dec(.5, .13, .004) + 0.28 * barrido(190, 96, .5) * dec(.5, .06, .003), t0 + .58)
    for i, f in enumerate(NOTAS): poner(tono, campana(f, 2.2, .62), t0 + .85 + i * .11, .2, (-.3, -.1, .1, .3)[i])
    poner(tono, sonar(), t0 + 1.85, .15, .25)
    poner(tono, colchon(DO, 5.9 if fin else 4.9, .9, 2.2 if fin else 1.5), t0 + .55, .27)
    if fin: poner(seco, s_aparece(), t0 + 2.5, .3); poner(tono, suma(2, (campana(1318.5, 1.6, .5), 0), (campana(1568, 1.8, .6), .07)), t0 + 2.52, .16)

def escena(seco, tono, nombre, t0, acorde):
    J = json.load(open(os.path.join(AQUI, 'eventos-' + nombre + '.json'))); k = 0
    for e in J['ev']:
        t, q = t0 + e['f'] / FPS, e['tipo']; d = e.get('dur', 0) / FPS
        if q == 'cartel': poner(tono, colchon(acorde, 3.9, .35, 1.5), t, .2); poner(tono, campana(acorde[3] * 2, 1.8, .5), t + .12, .13); poner(seco, soplo(.5, True, .09), t)
        elif q == 'cartel-fin': poner(seco, soplo(.75, False, .1), t)
        elif q == 'rotulo': poner(seco, 0.5 * barrido(360, 540, .12) * dec(.12, .03, .004), t, .2)   # el rótulo que entra: un «pop» bajito
        elif q == 'clic': poner(seco, s_clic(), t, .5)
        elif q == 'tecla': poner(seco, s_tecla(), t, .22)
        elif q == 'boca': poner(tono, s_boca(), t, .5)
        elif q == 'cable': poner(tono, s_cable(), t, .62)
        elif q == 'saca': poner(seco, s_clic(), t, .4); poner(tono, s_saca(), t + .05, .58)
        elif q == 'saca-punta': poner(tono, s_punta(), t, .5)
        elif q == 'agarra': poner(seco, s_clic(1500), t, .3)
        elif q == 'suelta': poner(seco, s_clic(1700), t, .3)
        elif q in ('equipo', 'equipo-pesado'): poner(seco, s_clic(), t, .4); poner(seco, s_equipo(.72 if q == 'equipo-pesado' else rng.uniform(.94, 1.08)), t + .03, .9 if q == 'equipo-pesado' else .75, (-.12, .12)[k % 2]); k += 1
        elif q == 'aparece' or q == 'hoja': poner(seco, s_aparece(), t, .34)
        elif q == 'hoja-fin': poner(seco, 0.5 * barrido(900, 480, .14) * dec(.14, .04, .004), t, .26)
        elif q == 'ajuste': poner(tono, s_ajuste(), t, .42)
        elif q == 'modo': poner(seco, s_clic(), t, .5); poner(tono, s_modo(), t + .04, .42)
        elif q == 'acerca' or q == 'aleja': poner(seco, soplo(d + .35, q == 'acerca', .1), t - .05)
        elif q == 'giro': poner(seco, s_clic(1500), t, .25); poner(seco, soplo(d + .2, True, .06, (250, 700), (700, 1700)), t)
        elif q == 'cargar':  # «Cargar al rack»: el rack se arma de golpe y cierra con las tres notas
            poner(seco, s_clic(), t, .5)
            for i in range(11): poner(seco, s_equipo(rng.uniform(.9, 1.25), .8), t + .1 + .62 * (i / 10) ** 1.25, .5, rng.uniform(-.3, .3))
            for i in range(14): poner(seco, traba(), t + .55 + .55 * i / 13, .2, rng.uniform(-.4, .4))
            poner(tono, s_listo(), t + 1.05, .3)
        elif q == 'armar':  # «Ver el armado»: un golpe por equipo en el momento en que calza, y una traba por cable
            N, nC, D = e['N'], e['nC'], e['seg']; a0 = t - e['hace']; w = max(.06, .68 / N * 2.2)
            for i in range(N): poner(seco, s_equipo(rng.uniform(.92, 1.1) * (1.12 - .2 * i / N)), a0 + (i / N * .68 + w * .62) * D - .14, .62, (-.15, .15)[i % 2])
            if e.get('cap', True):
                for i in range(nC): poner(seco, traba(), a0 + (.7 + .3 * i / max(1, nC)) * D, .36, rng.uniform(-.3, .3)); poner(tono, 0.4 * s_tono(NOTAS[i % 4] * 2, .12, .04), a0 + (.7 + .3 * i / max(1, nC)) * D + .03, .16)
        elif q == 'armado-fin': poner(tono, s_listo(), t - .35, .3)
    return J['n'] / FPS

def eco(x, rt=1.5, seed=5):  # una sala: ruido que se apaga, distinto en cada oído
    r = np.random.default_rng(seed); n = int(SR * rt * 1.2); t = np.arange(n) / SR; o = np.zeros_like(x)
    for c in (0, 1):
        ir = filtro(r.standard_normal(n) * np.exp(-6.9 * t / rt), 'low', 5200); ir[:int(.012 * SR)] = 0; ir /= np.sqrt(np.sum(ir ** 2))
        o[:, c] = signal.fftconvolve(x[:, c], ir)[:x.shape[0]]
    return o

def main(salida):
    dur = {'intro': 150 / FPS, 'cierre': 195 / FPS}; orden = ['intro', 'excel', 'cero', 'armado', 'cables', 'fibra', 'cierre']
    for e in orden[1:-1]: dur[e] = json.load(open(os.path.join(AQUI, 'eventos-' + e + '.json')))['n'] / FPS
    total = sum(dur[e] for e in orden); seco = np.zeros((int(SR * total) + 1, 2)); tono = np.zeros_like(seco); t0 = 0; acordes = {'excel': DO, 'cero': LA, 'armado': FA, 'cables': SOL, 'fibra': LA}
    for e in orden:
        if e == 'intro': marca(seco, tono, t0)
        elif e == 'cierre': marca(seco, tono, t0, True)
        else: escena(seco, tono, e, t0, acordes[e])
        print('%-7s empieza en %7.3f s y dura %6.3f s' % (e, t0, dur[e])); t0 += dur[e]
    m = seco + 0.07 * eco(seco, .7, 3) + tono + 0.3 * eco(tono, 1.7, 5)
    n = int(SR * .6); m[-n:] *= np.linspace(1, 0, n)[:, None] ** 2   # se apaga con el fundido del final
    m /= np.max(np.abs(m)); m = np.tanh(1.5 * m) / np.tanh(1.5)        # aprieta un poco los picos: lo suave se oye más
    m *= 0.7                                                           # pico en −3 dB
    with wave.open(salida, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(m, -1, 1) * 32767).astype('<i2').tobytes())
    print('escrito', salida, '%.3f s' % (m.shape[0] / SR)); return m

if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, 'sonido.wav'))
