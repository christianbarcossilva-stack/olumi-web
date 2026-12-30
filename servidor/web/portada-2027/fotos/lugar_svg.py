"""lugar.json (aristas a la vista, cables y equipos, proyectados por la cámara de la foto) → trazos SVG livianos. Uso: lugar_svg.py lugar.json salida.json"""
import json,sys,math
d=json.load(open(sys.argv[1])); f=lambda v:('%.1f'%v).rstrip('0').rstrip('.').replace('-0.','-.') if abs(v)>=1 else (('%.1f'%v).replace('0.','.') if abs(v)>=.05 else '0')
def rel(P):   # polilínea en coordenadas relativas
    x,y=round(P[0][0],1),round(P[0][1],1); o=f'M{f(x)} {f(y)}'; first=True
    for q in P[1:]:
        dx,dy=round(q[0]-x,1),round(q[1]-y,1); x=round(x+dx,1); y=round(y+dy,1)
        if dx==0 and dy==0: continue
        o+=(f'h{f(dx)}' if dy==0 else f'v{f(dy)}' if dx==0 else f'l{f(dx)}'+('' if f(dy)[0]=='-' else ' ')+f(dy))
    return o
def simple(P,tol=.18):
    if len(P)<3: return P
    a,b=P[0],P[-1]; L=math.hypot(b[0]-a[0],b[1]-a[1]) or 1e-9; dm,k=0,0
    for i in range(1,len(P)-1):
        q=abs((b[0]-a[0])*(a[1]-P[i][1])-(a[0]-P[i][0])*(b[1]-a[1]))/L if L>1e-6 else math.hypot(P[i][0]-a[0],P[i][1]-a[1])
        if q>dm: dm,k=q,i
    return simple(P[:k+1],tol)[:-1]+simple(P[k:],tol) if dm>tol else [a,b]
def cadenas(S):
    key=lambda p:(round(p[0]*2.5),round(p[1]*2.5)); usados=[False]*len(S); idx={}
    for i,s in enumerate(S):
        for p in ((s[0],s[1]),(s[2],s[3])): idx.setdefault(key(p),[]).append(i)
    O=[]
    for i,s in enumerate(S):
        if usados[i]: continue
        usados[i]=True; P=[(s[0],s[1]),(s[2],s[3])]
        for punta in (1,0):
            while True:
                p=P[-1] if punta else P[0]; sig=None
                for j in idx.get(key(p),[]):
                    if not usados[j]: sig=j; break
                if sig is None: break
                usados[sig]=True; t=S[sig]; q=(t[2],t[3]) if key((t[0],t[1]))==key(p) else (t[0],t[1]); P=P+[q] if punta else [q]+P
        O.append(P)
    return O
R={'alto':d['alto']}
for k,S in d['lineas'].items():
    # los tramos repetidos (dos piezas que se tocan) van una sola vez
    U={}; 
    for s in S:
        a,b=sorted([(s[0],s[1]),(s[2],s[3])]); U[(round(a[0]),round(a[1]),round(b[0]),round(b[1]))]=(*a,*b)
    S=[s for s in U.values() if math.hypot(s[2]-s[0],s[3]-s[1])>(2.4 if k in 'fv' else 1.8)]
    if k=='f': S=[s for s in S if not(abs(s[2]-s[0])>.7 and abs(s[3]-s[1])>.7 and math.hypot(s[2]-s[0],s[3]-s[1])<9)]   # puntitas en diagonal de las piezas que asoman
    if k in 'te': S=[tuple(-500 if i in (0,2) and v<=-15 else 1500 if i in (0,2) and v>=1015 else v for i,v in enumerate(s)) for s in S]   # la tierra sigue hasta el borde de cualquier pantalla
    R[k]=''.join(rel(simple(P,.12)) for P in cadenas(S))
def limpio(P,esp=24):   # sin las vueltas que da el cable hacia el fondo: de frente se leen como puntas de flecha
    P=[tuple(p) for p in P]; k=1
    j=next((j for j in range(len(P)-1) if math.hypot(P[j+1][0]-P[j][0],P[j+1][1]-P[j][1])>40),0)   # el arranque de cada equipo: derecho hasta su recorrido
    if j>1 and all(math.hypot(q[0]-P[0][0],q[1]-P[0][1])<26 for q in P[:j+1]): P=[P[0],(P[0][0],P[j][1])]+P[j+1:]
    while k<len(P)-1:
        a,b,c=P[k-1],P[k],P[k+1]; u=(b[0]-a[0],b[1]-a[1]); v=(c[0]-b[0],c[1]-b[1]); lu,lv=math.hypot(*u),math.hypot(*v)
        if lu<.6 or lv<.6: P.pop(k); k=max(1,k-1); continue
        co=(u[0]*v[0]+u[1]*v[1])/lu/lv
        if co>.9995: P.pop(k); k=max(1,k-1); continue
        if co<-.8 and min(lu,lv)<esp:   # va y vuelve: queda lo que sobra
            P.pop(k); k=max(1,k-1); continue
        k+=1
    # tramos cortos en diagonal entre dos rectos: quedan en ángulo recto
    k=1
    while k<len(P)-2:
        (x0,y0),(x1,y1),(x2,y2),(x3,y3)=P[k-1],P[k],P[k+1],P[k+2]; L=math.hypot(x2-x1,y2-y1)
        if L<34 and abs(x2-x1)>.8 and abs(y2-y1)>.8:
            if abs(x1-x0)<.8 and abs(y3-y2)<.8: P[k:k+2]=[(x1,y2)]; continue      # baja y sigue de costado
            if abs(y1-y0)<.8 and abs(x3-x2)<.8: P[k:k+2]=[(x2,y1)]; continue      # viene de costado y baja
            if abs(x1-x0)<.8 and abs(x3-x2)<.8: m=(y1+y2)/2; P[k:k+2]=[(x1,m),(x2,m)]; k+=2; continue
        k+=1
    for k in range(len(P)-1,0,-1):   # casi derecho es derecho
        (x0,y0),(x1,y1)=P[k-1],P[k]
        if abs(y1-y0)<5 and abs(x1-x0)>18: P[k-1]=(x0,y1)
        elif abs(x1-x0)<2.5 and abs(y1-y0)>6: P[k-1]=(x1,y0)
    return P
def curvo(P,r=5):   # todas las esquinas con el mismo radio
    o=f'M{f(P[0][0])} {f(P[0][1])}'
    for i in range(1,len(P)-1):
        a,b,c=P[i-1],P[i],P[i+1]; la,lc=math.hypot(a[0]-b[0],a[1]-b[1]),math.hypot(c[0]-b[0],c[1]-b[1]); q=min(r,la*.48,lc*.48); p0=(b[0]+(a[0]-b[0])/la*q,b[1]+(a[1]-b[1])/la*q); p1=(b[0]+(c[0]-b[0])/lc*q,b[1]+(c[1]-b[1])/lc*q)
        o+=f'L{f(p0[0])} {f(p0[1])}Q{f(b[0])} {f(b[1])} {f(p1[0])} {f(p1[1])}'
    return o+f'L{f(P[-1][0])} {f(P[-1][1])}'
C={}
for i,P in d['cables']: P=[(min(1500,max(-500,x)),y) for x,y in P]; C.setdefault(i,[]).append(curvo(limpio(P)))
R['sil']=''.join('M'+'L'.join(f'{f(x)} {f(y)}' for x,y in P)+'Z' for P in d['sil']); R['k']={n:'M'+'L'.join(f'{f(x)} {f(y)}' for x,y in P)+'Z' for n,P in d['conos'].items()}
R['c']=[[i,''.join(v)] for i,v in sorted(C.items())]; R['q']={n:[i,x,y] for n,i,x,y in d['equipos']}
json.dump(R,open(sys.argv[2],'w'),separators=(',',':')); import os,gzip; b=open(sys.argv[2],'rb').read(); print(len(b)//1024,'KB',len(gzip.compress(b))//1024,'KB comprimido',{k:len(v) for k,v in R.items() if isinstance(v,str)})
