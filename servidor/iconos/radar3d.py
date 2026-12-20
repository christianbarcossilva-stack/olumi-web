# Ícono estilo Apple (macOS 26): base con volumen, radar de vidrio en relieve, aguja metálica y punto que brilla
def estela(c):
    import math
    out=[]
    n=30
    for i in range(n):
        a1=math.radians(-45-i*3); a0=math.radians(-45-(i+1)*3)
        x1,y1=512+330*math.cos(a1),512+330*math.sin(a1); x0,y0=512+330*math.cos(a0),512+330*math.sin(a0)
        op=0.62*(1-i/n)**1.6
        out.append(f'<path d="M512 512L{x1:.1f} {y1:.1f}A330 330 0 0 0 {x0:.1f} {y0:.1f}Z" fill="{c}" fill-opacity="{op:.3f}"/>')
    return ''.join(out)
def icono(nombre, bg1, bg2, aro, aroLuz, cuna, aguja, punto, puntoBrillo, fondoRadar, luz='.35'):
    estela_=estela(cuna)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>
 <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient>
 <radialGradient id="luz" cx=".3" cy=".12" r=".9"><stop offset="0" stop-color="#fff" stop-opacity="{luz}"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient>
 <linearGradient id="borde" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".35" stop-color="#fff" stop-opacity=".08"/><stop offset=".7" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
 <radialGradient id="pozo" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="{fondoRadar[0]}"/><stop offset=".8" stop-color="{fondoRadar[1]}"/><stop offset="1" stop-color="{fondoRadar[2]}"/></radialGradient>
 <linearGradient id="aro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{aroLuz}"/><stop offset=".5" stop-color="{aro}"/><stop offset="1" stop-color="{aroLuz}" stop-opacity=".7"/></linearGradient>
 <radialGradient id="cuna" cx="0" cy="1" r="1.15" fx="0" fy="1"><stop offset="0" stop-color="{cuna}" stop-opacity=".95"/><stop offset="1" stop-color="{cuna}" stop-opacity=".05"/></radialGradient>
 <linearGradient id="aguja" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="{aguja}"/><stop offset="1" stop-color="#fff" stop-opacity=".85"/></linearGradient>
 <radialGradient id="punto" cx=".38" cy=".32" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="{puntoBrillo}"/><stop offset="1" stop-color="{punto}"/></radialGradient>
 <radialGradient id="halo"><stop offset="0" stop-color="{puntoBrillo}" stop-opacity=".7"/><stop offset="1" stop-color="{puntoBrillo}" stop-opacity="0"/></radialGradient>
 <filter id="sombra" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000" flood-opacity=".35"/></filter>
 <filter id="sombraChica" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000" flood-opacity=".4"/></filter>
 <filter id="hundido"><feGaussianBlur stdDeviation="10"/></filter>
 <clipPath id="disco"><circle cx="512" cy="512" r="318"/></clipPath>
</defs>
<rect x="0" y="0" width="1024" height="1024" rx="230" fill="url(#bg)"/>
<rect x="0" y="0" width="1024" height="1024" rx="230" fill="url(#luz)"/>
<!-- el disco del radar, hundido en la base -->
<g filter="url(#sombra)"><circle cx="512" cy="512" r="338" fill="url(#aro)"/></g>
<circle cx="512" cy="512" r="318" fill="url(#pozo)"/>
<g clip-path="url(#disco)">
 <circle cx="512" cy="470" r="330" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="60" filter="url(#hundido)"/>
 {estela_}
 <g fill="none" stroke="{aroLuz}" stroke-opacity=".28" stroke-width="6"><circle cx="512" cy="512" r="236"/><circle cx="512" cy="512" r="150"/><circle cx="512" cy="512" r="64"/><path d="M512 194V830M194 512H830"/></g>
</g>
<circle cx="512" cy="512" r="318" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="4"/>
<!-- aguja y punto -->
<g filter="url(#sombraChica)">
 <path d="M512 512 L735 289" stroke="url(#aguja)" stroke-width="54" stroke-linecap="round"/>
 <circle cx="512" cy="512" r="46" fill="url(#aguja)"/>
</g>
<circle cx="690" cy="676" r="120" fill="url(#halo)"/>
<g filter="url(#sombraChica)"><circle cx="690" cy="676" r="58" fill="url(#punto)"/></g>
<ellipse cx="672" cy="652" rx="22" ry="14" fill="#fff" opacity=".85"/>
<!-- canto de vidrio de la base -->
<rect x="5" y="5" width="1014" height="1014" rx="226" fill="none" stroke="url(#borde)" stroke-width="10"/>
</svg>'''
# Las tres pruebas del 20/12 (Christian eligió la B para el Scanner). La familia completa la arma iconos3d.py
if __name__=='__main__':
 V={
  'ondi':     icono('ondi','#1A9CC4','#065C7C','#0A6F90','#7FD3EC','#48C6EE','#DDF4FB','#E8F8FD','#FFFFFF',('#0B6A8A','#074E67','#043447')),
  'b-grafito':icono('b','#4E565F','#1E2227','#2C3137','#9AA4AE','#6FB6FF','#E6EBF0','#3FA2FF','#BFE3FF',('#2A3036','#1A1E22','#0E1114')),
  'c-plata':  icono('c','#F2F4F6','#B9C0C7','#C9CFD5','#FFFFFF','#5B6670','#2B3036','#2B3036','#8B96A1',('#DDE2E6','#C4CAD0','#A9B0B7')),
 }
 for k,s in V.items(): open(k+'.svg','w').write(s)
 names={'ondi':'Ondi (app) · azul','b-grafito':'B · Grafito','c-plata':'C · Plata'}
 cells=''.join(f"<div class=c><img src='{k}.svg' width=230><div class=r><img src='{k}.svg' width=96><img src='{k}.svg' width=48><img src='{k}.svg' width=24></div><b>{names[k]}</b></div>" for k in V)
 for fondo,arch in (('linear-gradient(#d5d9de,#eef0f2)','claro'),('linear-gradient(#202328,#121417)','oscuro')):
     col='#222' if arch=='claro' else '#ddd'
     open(f'ver-{arch}.html','w').write(f"<style>body{{margin:0;display:flex;gap:60px;padding:40px 50px;background:{fondo};font:600 17px -apple-system,sans-serif;color:{col}}}.c{{text-align:center}}.r{{display:flex;gap:18px;align-items:center;justify-content:center;margin:16px 0 10px}}img{{filter:drop-shadow(0 6px 10px rgba(0,0,0,.28))}}</style>"+cells)
