# Música y sonidos del video de Olumi: todo sintetizado acá (sin muestras de nadie).
# Electrónica con pulso a 120 BPM (1 compás = 2 s = 60 cuadros): bombo, sub bajo, hi-hat, arpegio y colchón; firma sonora de Olumi
# (el punto naranja cae, rebota y suenan cinco notas, una por letra) y un golpe final («sting») con el logo.
# Encima, los sonidos de la interfaz en el cuadro exacto de cada acción (cuadros/<escena>.json), más bajos que la música.
# Uso: python3 sonido.py h|v salida.wav   (lee plan-h.json o plan-v.json)
import json, os, sys, wave
import numpy as np
from scipy import signal

SR, FPS, BPM = 48000, 30, 120
BEAT = 60 / BPM; BAR = 4 * BEAT; S16 = BEAT / 4
AQUI = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(20261215)

def tt(d): return np.arange(int(SR * d)) / SR
def dec(d, tau, atk=0.002): t = tt(d); return np.minimum(1, t / atk) * np.exp(-t / tau)
def seno(f, d, ph=0.0): return np.sin(2 * np.pi * f * tt(d) + ph)
def barrido(f0, f1, d, curva='exp'):
    t = tt(d); u = t / max(d, 1e-6); f = f0 * (f1 / f0) ** u if curva == 'exp' else f0 + (f1 - f0) * u
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def ruido(d): return rng.standard_normal(int(SR * d))
def filtro(x, tipo, f, orden=2): return signal.sosfilt(signal.butter(orden, f, btype=tipo, fs=SR, output='sos'), x)
def hann(n): return np.hanning(max(2, n))
def nota(m): return 440.0 * 2 ** ((m - 69) / 12)   # número MIDI → Hz
def poner(dst, src, t, amp=1.0, pan=0.0):
    i = int(round(t * SR))
    if i < 0: src = src[-i:]; i = 0
    n = min(len(src), dst.shape[0] - i)
    if n <= 0: return
    src = src[:n].copy(); k = min(n, 240); src[-k:] *= np.linspace(1, 0, k)
    a = (1 + pan) / 2 * np.pi / 2; dst[i:i + n, 0] += src * amp * np.cos(a) * 1.41; dst[i:i + n, 1] += src * amp * np.sin(a) * 1.41
def suma(d, *partes):
    o = np.zeros(int(SR * d))
    for x, t in partes:
        i = int(t * SR); n = min(len(x), len(o) - i)
        if n > 0: o[i:i + n] += x[:n]
    return o

# ---------------- instrumentos ----------------
def bombo():
    d = .42; t = tt(d); f = 46 + 92 * np.exp(-t / .045); cuerpo = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .2)
    clic = filtro(ruido(.01), 'high', 2500) * dec(.01, .0015, .0003)
    return np.tanh(1.6 * (cuerpo + suma(d, (.35 * clic, 0))))
def palmas():
    d = .32; o = np.zeros(int(SR * d))
    for k, ti in enumerate((0, .011, .023)): o += suma(d, (filtro(ruido(.3), 'band', [900, 3200]) * dec(.3, .012 if k < 2 else .09, .0005), ti))
    return o * .7 + .15 * seno(190, d) * dec(d, .03)
def charles(abierto=False):
    d = .3 if abierto else .06; x = filtro(ruido(d), 'high', 7200) * dec(d, .11 if abierto else .018, .0005)
    return x * (.55 if abierto else .6)
def sub(f, d):
    t = tt(d); x = np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t)
    return np.tanh(1.3 * x) * np.minimum(1, t / .005) * np.minimum(1, np.maximum(0, (d - t) / .03))
def sierra(f, d, voces=1, des=0.0, armon=14):  # sierra con pocos armónicos (no dobla)
    t = tt(d); o = np.zeros_like(t)
    for v in range(voces):
        fv = f * 2 ** (((v - (voces - 1) / 2) * des) / 1200); ph = rng.uniform(0, 6.28)
        for k in range(1, armon + 1):
            if fv * k > 9000: break
            o += np.sin(2 * np.pi * fv * k * t + ph * k) / k
    return o / max(1, voces)
def pulso(f, d):  # el arpegio: un «pluck» brillante que se cierra rápido
    t = tt(d); x = sierra(f, d, 2, 9, 12) * .6 + .4 * np.sin(2 * np.pi * f * t)
    env = np.minimum(1, t / .003) * np.exp(-t / .16)
    sos = signal.butter(2, min(9000, 1200 + 5200 * 1), 'low', fs=SR, output='sos')
    return signal.sosfilt(sos, x) * env
def colchon(notas, d, atk=.6, rel=.8, brillo=2200):
    t = tt(d); o = np.zeros_like(t)
    for m in notas: o += sierra(nota(m), d, 4, 14, 10)
    o = filtro(o / len(notas), 'low', brillo); env = np.minimum(1, t / atk) * np.minimum(1, np.maximum(0, (d - t) / rel))
    return o * env * env
def campana(f, d=1.6, tau=.5):
    o = np.zeros(int(SR * d))
    for m, a, k in ((1, 1, 1), (2.0, .34, .55), (3.01, .12, .32), (4.2, .05, .2)):
        for c in (-3, 3): o += a * .5 * seno(f * m * 2 ** (c / 1200), d) * dec(d, tau * k, .003)
    return o
def soplo(d, sube=True, amp=1.0, lo=(300, 900), hi=(1500, 5000)):
    x = ruido(d); a = filtro(x, 'band', list(lo)); b = filtro(x, 'band', list(hi)); u = np.linspace(0, 1, len(x)); u = u if sube else 1 - u
    return amp * ((1 - u) * a + u * b * .8) * hann(len(x))
def subida(d):  # el «riser» antes de un golpe
    x = ruido(d); u = np.linspace(0, 1, len(x)); o = np.zeros_like(x); n = 24
    for i in range(n):  # un pasabanda que sube de a tramos
        a, b = i * len(x) // n, (i + 1) * len(x) // n; f = 400 * (12000 / 400) ** (i / n)
        o[a:b] = filtro(x, 'band', [f * .7, min(20000, f * 1.4)])[a:b]
    return o * u ** 2.2 + .25 * barrido(200, 1600, d) * u ** 3
def golpe():  # impacto grave al entrar el ritmo
    return suma(1.2, (.9 * barrido(90, 32, 1.2) * dec(1.2, .35, .004), 0), (.25 * filtro(ruido(.8), 'low', 900) * dec(.8, .12, .002), 0))

# ---------------- la canción ----------------
# acordes (MIDI): La m · Fa · Do · Sol, uno por compás
ACORDES = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]
BAJOS = [33, 29, 36, 31]
def cancion(n_compases, energia, golpes=(), subidas=(), corte=None):
    """energia: lista por compás (0 nada, 1 colchón, 2 +arpegio y charles, 3 +bombo y bajo, 4 +palmas y charles abierto).
    corte: compás donde se corta el ritmo (desde ahí solo el colchón y la firma)."""
    dur = n_compases * BAR + 4; mus = np.zeros((int(SR * dur), 2)); bat = np.zeros_like(mus); bajo = np.zeros_like(mus)
    K = bombo(); P = palmas(); CH = charles(); CHA = charles(True)
    lado = 1
    for b in range(n_compases):
        e = energia[b] if b < len(energia) else 0; t0 = b * BAR; ac = ACORDES[b % 4]
        if e >= 1: poner(mus, colchon([m + 12 for m in ac] + [ac[0] + 24], BAR + .9, .5 if e < 3 else .25, .9, 1800 if e < 3 else 2600), t0, .22 if e < 3 else .2, 0)
        if e >= 2:   # arpegio en semicorcheas: notas del acorde en dos octavas
            pat = [0, 1, 2, 3, 2, 1, 0, 2, 1, 2, 3, 4, 3, 2, 1, 2]; notas = [ac[0] + 12, ac[1] + 12, ac[2] + 12, ac[0] + 24, ac[1] + 24]
            for i in range(16):
                if e == 2 and i % 2: continue
                v = .55 if i % 4 == 0 else .38; poner(mus, pulso(nota(notas[pat[i]]), .3), t0 + i * S16, v * .36, .35 * lado); lado = -lado
            for i in range(8): poner(bat, CH, t0 + i * BEAT / 2 + BEAT / 4, .16 if e < 4 else .2, .25)
        if e >= 3:
            for i in range(4): poner(bat, K, t0 + i * BEAT, .7)
            r = BAJOS[b % 4]
            for i in range(8):   # bajo en las corcheas de contratiempo y la «y» del 4
                if i % 2 == 1: poner(bajo, sub(nota(r), BEAT / 2 - .02), t0 + i * BEAT / 2, .3)
            if b % 2 == 1: poner(bajo, sub(nota(r + 12), BEAT / 4), t0 + 3.75 * BEAT, .32)
        if e >= 4:
            for i in (1, 3): poner(bat, P, t0 + i * BEAT, .42, .05)
            for i in range(4): poner(bat, CHA, t0 + i * BEAT + BEAT / 2, .14, -.2)
    # «sidechain»: el colchón y el bajo bajan con cada bombo
    t = np.arange(mus.shape[0]) / SR; fase = (t % BEAT) / BEAT; bomba = 1 - .55 * np.exp(-fase / .16)
    hay = np.array([energia[min(len(energia) - 1, int(x / BAR))] >= 3 if int(x / BAR) < n_compases else False for x in t[::480]])
    hay = np.repeat(hay, 480)[:len(t)]; g = np.where(hay, bomba, 1.0)[:, None]
    mus *= g; bajo *= np.where(hay, 1 - .75 * np.exp(-fase / .12), 1.0)[:, None]
    for b in subidas: poner(mus, subida(BAR), (b - 1) * BAR, .2)
    for b in golpes: poner(bajo, golpe(), b * BAR, .55); poner(mus, soplo(1.4, False, .25), b * BAR, 1)
    if corte is not None:   # desde el corte solo queda lo que se apaga
        i = int(corte * BAR * SR); k = int(.08 * SR)
        for x in (bat, bajo): x[i:i + k] *= np.linspace(1, 0, k)[:, None]; x[i + k:] = 0
        mus[i + k:] *= 0; mus[i:i + k] *= np.linspace(1, 0, k)[:, None]
    return mus + bat + bajo

# ---------------- la firma de Olumi ----------------
LETRAS = [76, 79, 81, 84, 88]   # o · l · u · m · i (Mi, Sol, La, Do, Mi: la pentatónica que sube)
def firma(seco, tono, t0, cierre=False):
    caida = .55
    poner(seco, .5 * barrido(2600, 700, caida) * np.linspace(.2, 1, int(SR * caida)) * dec(caida, 2), t0, .06, .1)      # el punto que cae
    poner(seco, soplo(caida + .1, False, .35, (500, 1500), (2000, 6000)), t0, .5)
    golpe0 = suma(.45, (.8 * barrido(110, 45, .45) * dec(.45, .11, .002), 0), (.4 * filtro(ruido(.05), 'low', 1800) * dec(.05, .01, .0005), 0))
    poner(seco, golpe0, t0 + caida, .75)                                                                        # golpe al apoyar
    poner(tono, campana(nota(76), 1.6, .45), t0 + caida, .26)
    for k, (dt, a) in enumerate(((.32, .12), (.52, .05))): poner(tono, .6 * seno(nota(88), .12) * dec(.12, .03), t0 + caida + dt, a)   # dos rebotes chiquitos
    for i, m in enumerate(LETRAS): poner(tono, campana(nota(m), 2.4, .7), t0 + caida + .35 + i * .07, .16, (-.4, -.2, 0, .2, .4)[i])  # una nota por letra
    poner(tono, colchon([64, 69, 72, 76], 4.2 if not cierre else 6, .5, 1.8, 2400), t0 + caida, .2)
    poner(seco, soplo(1.2, True, .12, (400, 1000), (2500, 7000)), t0 + caida + .1, .6)
def sting(seco, tono, t):  # el golpe final con el logo: acorde grande, campana y un grave que se va
    ac = [45, 57, 64, 69, 72, 76, 81]
    poner(tono, colchon(ac, 5.5, .01, 4.5, 3800), t, .55)
    for m in (69, 76, 81, 88): poner(tono, campana(nota(m), 4.5, 1.4), t, .12)
    poner(seco, golpe() * 1.2, t, .9); poner(seco, filtro(ruido(2.5), 'high', 4000) * dec(2.5, .6, .002), t, .05)
    poner(seco, bombo(), t, .9)

# ---------------- sonidos de la interfaz ----------------
def s_clic(f=2000.0):
    return filtro(.5 * seno(f, .06) * dec(.06, .005) + .25 * seno(f / 2, .06) * dec(.06, .009) + .3 * filtro(ruido(.06), 'high', 4000) * dec(.06, .0018, .0004), 'low', 8000)
def s_tecla():
    f = rng.uniform(1500, 2400); return .45 * seno(f, .04) * dec(.04, .004) + .55 * filtro(ruido(.04), 'band', [2200, 6000]) * dec(.04, .003, .0004)
def s_tono(f, d=.14, tau=.05): return (seno(f, d) + .18 * seno(2 * f, d)) * dec(d, tau, .004)
def s_tarjeta():  # una tarjeta que aterriza: golpe blando y dos notas que suben
    g = suma(.18, (.7 * barrido(180, 90, .18) * dec(.18, .04, .002), 0), (.3 * filtro(ruido(.06), 'low', 2500) * dec(.06, .012, .001), 0))
    return suma(.6, (g, 0), (.4 * s_tono(nota(81), .2, .06), .03), (.4 * s_tono(nota(88), .35, .1), .1))
def s_aviso():  # el aviso que llega: dos notas redondas
    return suma(1.4, (campana(nota(88), 1.0, .28), 0), (campana(nota(95), 1.3, .36), .13))
def s_listo():  # terminó bien: tres notas que suben
    return suma(1.8, (.5 * campana(nota(76), 1.2, .3), 0), (.5 * campana(nota(81), 1.2, .3), .08), (.55 * campana(nota(88), 1.5, .45), .16))
def s_foto():  # obturador: dos chasquidos y un aire corto
    a = filtro(ruido(.03), 'band', [1500, 7000]) * dec(.03, .004, .0003); b = filtro(ruido(.05), 'band', [800, 5000]) * dec(.05, .008, .0003)
    return suma(.25, (a, 0), (.8 * b, .07), (.15 * filtro(ruido(.12), 'high', 3000) * hann(int(SR * .12)), .02))
def s_firma(d):  # birome sobre el vidrio: ruido que sigue el trazo
    x = filtro(ruido(d), 'band', [1800, 6500]); t = tt(d)
    env = (.55 + .45 * np.abs(np.sin(2 * np.pi * 3.3 * t))) * np.minimum(1, t / .05) * np.minimum(1, (d - t) / .1)
    return x * env * .5
def s_cobro():  # «ka-ching» propio: chasquido metálico y un acorde brillante que titila
    ka = .6 * filtro(ruido(.05), 'band', [2500, 9000]) * dec(.05, .006, .0003) + .3 * seno(3800, .05) * dec(.05, .01)
    ching = np.zeros(int(SR * 2.4))
    for m, a in ((88, 1), (92, .7), (95, .6), (100, .35)):
        f = nota(m); t = tt(2.4)
        for p, ap, tau in ((1, 1, .9), (2.76, .3, .35), (5.4, .12, .2)): ching += a * ap * np.sin(2 * np.pi * f * p * t) * dec(2.4, tau, .002) * (1 + .25 * np.sin(2 * np.pi * 7 * t))
    brillo = filtro(ruido(.9), 'high', 8000) * dec(.9, .25, .01) * .25
    return suma(2.6, (ka, 0), (ka * .6, .045), (ching * .22, .06), (brillo, .06), (.35 * barrido(160, 70, .3) * dec(.3, .08), .05))
def s_rotulo(): return suma(.2, (.35 * barrido(420, 640, .14) * dec(.14, .035, .004), 0), (.05 * filtro(ruido(.2), 'band', [2000, 6000]) * hann(int(SR * .2)), 0))
def s_sale(d=4.5):  # la camioneta que arranca y se va: un zumbido grave que sube y se aleja
    t = tt(d); f = 55 + 25 * (t / d); x = np.sin(2 * np.pi * np.cumsum(f) / SR) + .4 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(1, t / .8) * np.minimum(1, (d - t) / 1.6)
    return filtro(x, 'low', 400) * env * .5 + soplo(d, True, .25, (150, 500), (500, 1500))
def s_estrellas():  # cinco destellos rápidos que suben, uno por estrella
    return suma(1.6, *[(campana(nota(m), .9, .18) * .5, i * .05) for i, m in enumerate((84, 88, 91, 96, 100))])
def s_vuela(): return suma(1.0, (soplo(.6, True, .5, (600, 1600), (2500, 7000)), 0), (.5 * s_tono(nota(93), .2, .06), .55))

# cuánto sube cada sonido de la interfaz sobre su nivel de base: los toques cortos se pierden bajo el ritmo si no
GANANCIA = {'clic': 3.4, 'tecla': 3.0, 'listo': 3.0, 'tarjeta': 3.2, 'foto': 3.0, 'cobro': 3.6, 'rotulo': 2.4, 'paso': 2.0, 'aviso': 1.15, 'vuela': 1.6, 'vuelve': 1.4, 'estrella': 1.8, 'firma': 1.6}
def escena(seco, tono, nombre, t0):
    J = json.load(open(os.path.join(AQUI, 'cuadros', nombre + '.json')))
    for e in J['ev']:
        t, q = t0 + e['f'] / FPS, e['tipo']; d = e.get('dur', 0) / FPS
        g = GANANCIA.get(q, 1.0)
        def poner(dst, src, t, amp=1.0, pan=0.0, _p=globals()['poner'], _g=g): _p(dst, src, t, amp * _g, pan)
        if q == 'marca': firma(seco, tono, t + .3 * 0)
        elif q == 'cierre': firma(seco, tono, t, True)
        elif q == 'sting': sting(seco, tono, t)
        elif q == 'rotulo': poner(seco, s_rotulo(), t, .22)
        elif q == 'clic': poner(seco, s_clic(), t, .45)
        elif q == 'tecla': poner(seco, s_tecla(), t, .2)
        elif q == 'tarjeta': poner(seco, s_clic(), t, .4); poner(tono, s_tarjeta(), t + .12, .45)
        elif q == 'aviso': poner(tono, s_aviso(), t, .32)
        elif q == 'listo': poner(seco, s_clic(), t, .4); poner(tono, s_listo(), t + .15, .3)
        elif q == 'foto': poner(seco, s_clic(), t, .3); poner(seco, s_foto(), t + .35, .6)
        elif q == 'firma': poner(seco, s_firma(d + .1), t, .5)
        elif q == 'cobro': poner(seco, s_clic(), t, .4); poner(tono, s_cobro(), t + .12, .55)
        elif q == 'sale': pass   # Martín sale caminando: sin sonido propio (su camioneta no llega a irse en la toma)
        elif q == 'vuela': poner(seco, s_vuela(), t, .4)
        elif q == 'vuelve': poner(seco, s_sale(5.0)[::-1].copy(), t, .45)
        elif q == 'estrella': poner(seco, s_clic(), t, .4); poner(tono, s_estrellas(), t + .05, .4)
        elif q == 'paso': poner(seco, soplo(.5, True, .25), t, .4)
    return J['n']

def eco(x, rt=1.5, seed=5):
    r = np.random.default_rng(seed); n = int(SR * rt * 1.2); t = np.arange(n) / SR; o = np.zeros_like(x)
    for c in (0, 1):
        ir = filtro(r.standard_normal(n) * np.exp(-6.9 * t / rt), 'low', 6000); ir[:int(.015 * SR)] = 0; ir /= np.sqrt(np.sum(ir ** 2))
        o[:, c] = signal.fftconvolve(x[:, c], ir)[:x.shape[0]]
    return o
def retardo(x, dt, fb=.35, n=4):  # eco rítmico (para el arpegio y los avisos)
    o = x.copy(); k = int(dt * SR)
    for i in range(1, n + 1):
        y = np.zeros_like(x); y[k * i:] = x[:-k * i] * fb ** i
        if i % 2: y = y[:, ::-1]
        o += y
    return o

def limitar(x, techo=10 ** (-2.0 / 20)):  # limitador con anticipación, mirando el pico entre muestras (×4)
    up = signal.resample_poly(x, 4, 1, axis=0); pk = np.max(np.abs(up), axis=1).reshape(-1, 4).max(axis=1)[:x.shape[0]]
    if len(pk) < x.shape[0]: pk = np.pad(pk, (0, x.shape[0] - len(pk)))
    g = np.minimum(1, techo / np.maximum(pk, 1e-9)); la = int(.003 * SR)
    g = -signal.minimum_filter1d(-g, 1) if False else g
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(g, 2 * la + 1)                      # anticipa el pico
    a = np.exp(-1 / (.06 * SR)); out = np.empty_like(g); v = 1.0
    for i in range(len(g)):                                 # suelta despacio
        v = g[i] if g[i] < v else a * v + (1 - a) * g[i]; out[i] = v
    return x * out[:, None]

def main(cual, salida):
    plan = json.load(open(os.path.join(AQUI, 'plan-' + cual + '.json')))
    n_comp = plan['compases']; total = n_comp * BAR
    mus = cancion(n_comp, plan['energia'], plan.get('golpes', []), plan.get('subidas', []), plan.get('corte'))
    seco = np.zeros_like(mus); tono = np.zeros_like(mus); t0 = 0.0
    for e in plan['escenas']:
        n = escena(seco, tono, e['nombre'], t0)
        print('%-16s compás %4.1f  %7.3f s  (%d cuadros)' % (e['nombre'], t0 / BAR, t0, n)); t0 += n / FPS
    if 'sting' in plan: sting(seco, tono, plan['sting'] * BAR)
    mus = mus + .18 * eco(mus, 1.2, 3)
    ui = seco + .06 * eco(seco, .6, 4) + tono + .25 * eco(tono, 1.6, 6) + .12 * retardo(tono, 3 * S16, .3, 3)
    m = mus * plan.get('musica', 1.0) + ui * plan.get('interfaz', 1.0)
    m = m[:int(total * SR)]
    n = int(SR * .5); m[-n:] *= np.linspace(1, 0, n)[:, None] ** 2
    m = m / np.max(np.abs(m)) * .5
    with wave.open(salida, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(m, -1, 1) * 32767).astype('<i2').tobytes())
    print('escrito', salida, '%.3f s' % (m.shape[0] / SR))

def ajustar(entrada, salida, gan_db):  # sube a −14 LUFS (la ganancia la calcula armar.sh con ffmpeg) y limita el pico real a −1 dB
    with wave.open(entrada) as w: x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64).reshape(-1, 2) / 32767
    x = limitar(x * 10 ** (gan_db / 20))
    with wave.open(salida, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())

if __name__ == '__main__':
    if sys.argv[1] == 'ajustar': ajustar(sys.argv[2], sys.argv[3], float(sys.argv[4]))
    else: main(sys.argv[1], sys.argv[2])
