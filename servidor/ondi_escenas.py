#!/usr/bin/env python3
"""Documenta los tres clientes inventados de la demostración de Ondi: racks con sus equipos, qué va en cada boca y las fibras hilo por hilo.

Lee las maquetas de ondi/escenas/sim-*.json (las de siempre) y deja en ondi/beta/escenas/ la copia que usa la beta, con «cabs» y «fibs» armados a partir de dónde
está cada equipo: cada galpón tiene su rack y su switch; lo que está afuera va al rack principal. Todo inventado. Uso, desde la raíz:  python3 servidor/ondi_escenas.py
"""
import json, math, re
from pathlib import Path
R = Path(__file__).resolve().parents[1]; VISTA = {'parque': (0.62, 0.66), 'frigorifico': (0.66, 0.64), 'barraca': (0.7, 0.62)}
sw = lambda n: 'sw8' if n <= 7 else 'sw16' if n <= 15 else 'sw24'; NOM = {'sw8': '8', 'sw16': '16', 'sw24': '24'}
for esc, (yaw, pitch) in VISTA.items():
    g = json.loads((R / f'ondi/escenas/sim-{esc}.json').read_text()); E = g['escena']['piezas']; racks = [p for p in E if p['t'] == 'rack']; pral = next(p for p in racks if p['id'] == 'RK-01'); otros = [p for p in racks if p is not pral]
    lugar = lambda p: re.split(r' · ', p.get('notas') or '')[0]; edif = {re.sub(r'^N\d+ · ', '', p['nombre']): p['nombre'] for p in E if p['t'] == 'galpon'}
    for p in E:
        if p['t'] == 'ap': p['modelo'] = 'Wi-Fi 6 de techo, dos bandas'
    por = {r['id']: [] for r in racks}
    for p in E:
        if p['t'] not in ('ap', 'camara'): continue
        r = next((q for q in otros if lugar(q) == lugar(p)), None) or pral; por[r['id']].append(p)
    n = 0
    def ficha(tipo, k, extra=None):
        global n
        n += 1; return {'ip': f'10.20.0.{10 + n}', 'mac': '02:0d:1a:%02x:%02x:%02x' % (n * 7 % 256, n * 31 % 256, n * 53 % 256), 'serie': f'OD{24 + n % 2}{1000 + n * 137 % 9000}', 'inst': f'2025-{1 + n * 5 % 12:02d}-{1 + n * 7 % 27:02d}', 'gar': f'{2027 + n % 3}-{1 + n * 5 % 12:02d}-{1 + n * 7 % 27:02d}', **(extra or {})}
    boca = lambda p, r: {'dev': p['id'], 'desc': p.get('notas', '').split(' · ')[-1].capitalize(), 'poe': 'si', 'm': int(12 + abs(p['x'] - r['x']) + abs(p['z'] - r['z']))}
    cabs, fibs, links, pp = {}, [], [], {}
    for i, r in enumerate(otros, 1):
        L = por[r['id']]; t = sw(len(L)); f = f'FO-{i:02d}'; fibs.append({'id': f, 'nombre': f, 'from': 'RK-01', 'to': r['id'], 'hilos': 12, 'tipo': 'os2'})
        cabs[r['id']] = {'cap': 9, 'nombre': r['nombre'], 'lugar': next((v for k, v in edif.items() if lugar(r).startswith(k)), lugar(r)), 'items': [{'iid': 'ros1', 'type': 'ros', 'u': 1}, {'iid': 'sw1', 'type': t, 'u': 2, 'name': 'SW-' + r['id'][3:], 'modelo': f'Switch {NOM[t]} PoE administrable', **ficha(t, r)}, {'iid': 'org1', 'type': 'org', 'u': 3}, {'iid': 'pdu1', 'type': 'pdu', 'u': 5}],
            'links': [[['ros1', 'f1'], ['sw1', 's1']]], 'ports': {'ros1': {'f1': {'txt': f, 'desc': 'Viene del rack principal', 'fib': [f, 1]}}, 'sw1': {f'p{j}': boca(p, r) for j, p in enumerate(L, 1)}}}
        links.append([['pp1', f'f{i}'], ['swc1', f's{i}']]); pp[f'f{i}'] = {'txt': f, 'desc': 'Va a ' + r['id'], 'fib': [f, 1]}
    L = por['RK-01']; t = sw(len(L) + 1); np = {'sw8': 8, 'sw16': 16, 'sw24': 24}[t]
    cabs['RK-01'] = {'cap': 14, 'nombre': 'Rack principal', 'lugar': lugar(pral), 'items': [{'iid': 'pp1', 'type': 'pp12', 'u': 1}, {'iid': 'org1', 'type': 'org', 'u': 2}, {'iid': 'swc1', 'type': 'swc', 'u': 3, 'name': 'SW-FIBRA', 'modelo': 'Switch de fibra 16 SFP', **ficha('swc', pral)}, {'iid': 'gw1', 'type': 'gw', 'u': 4, 'name': 'ROUTER', 'modelo': 'Router de dos salidas a internet', **ficha('gw', pral)}, {'iid': 'org2', 'type': 'org', 'u': 5}, {'iid': 'sw1', 'type': t, 'u': 6, 'name': 'SW-PRINCIPAL', 'modelo': f'Switch {NOM[t]} PoE administrable', **ficha(t, pral)}, {'iid': 'nvr1', 'type': 'nvr', 'u': 8, 'name': 'GRABADOR', 'modelo': 'Grabador de 32 canales', **ficha('nvr', pral)}, {'iid': 'pdu1', 'type': 'pdu', 'u': 10}, {'iid': 'ups1', 'type': 'ups', 'u': 12, 'name': 'UPS'}],
        'links': links + [[['gw1', 's1'], ['swc1', 's16']], [['sw1', 's1'], ['swc1', 's15']], [['nvr1', 'p1'], ['sw1', f'p{np}']]], 'ports': {'pp1': pp, 'sw1': {f'p{j}': boca(p, pral) for j, p in enumerate(L, 1)}}}
    g['cabs'] = {k: cabs[k] for k in sorted(cabs)}; g['fibs'] = fibs; g['escena']['inicio'] = {**(g['escena'].get('inicio') or {}), 'yaw': yaw, 'pitch': pitch}
    (R / f'ondi/beta/escenas/sim-{esc}.json').write_text(json.dumps(g, ensure_ascii=False, separators=(',', ':')) + '\n'); print(esc, {k: len(v) for k, v in por.items()})
