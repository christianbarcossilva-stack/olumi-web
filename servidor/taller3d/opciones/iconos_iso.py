# opción C · dibujo técnico isométrico: cada ícono es una pieza hecha de caras, con una sola parte encendida
import math,json
C,S=math.cos(math.radians(30)),.5
P=lambda x,y,z=0:((x-y)*C,(x+y)*S-z)
class I:
    def __init__(s): s.o=[]; s.b=[]
    def pt(s,q): q=P(*q); s.b.append(q); return q
    def cara(s,pts,t,ln=1,w=None): s.o.append(('p',[s.pt(q) for q in pts],t,ln,w)); return s
    def lin(s,*pts,w=.8,c='l',dash=None): s.o.append(('l',[s.pt(q) for q in pts],c,dash,w)); return s
    def caja(s,x,y,z,a,b,h,on=0,ln=1):   # tapa, cara derecha (+x), cara izquierda (+y)
        X,Y,Z=x+a,y+b,z+h; k='a' if on else 'n'
        s.cara([(x,Y,z),(X,Y,z),(X,Y,Z),(x,Y,Z)],k+'2',ln); s.cara([(X,Y,z),(X,y,z),(X,y,Z),(X,Y,Z)],k+'3',ln); s.cara([(x,y,Z),(X,y,Z),(X,Y,Z),(x,Y,Z)],k+'1',ln); return s
    def eli(s,x,y,z,r,t='n1',ln=1,w=None): return s.cara([(x+r*math.cos(a),y+r*math.sin(a),z) for a in [i*math.pi/18 for i in range(36)]],t,ln,w)
    def luz(s,x,y,z,r=.5): c=s.pt((x,y,z)); s.o.append(('c',c,r)); return s
    def svg(s,lado=21.4):
        X=[q[0] for q in s.b]; Y=[q[1] for q in s.b]; w,h=max(X)-min(X),max(Y)-min(Y); k=lado/max(w,h,1e-6); cx,cy=(max(X)+min(X))/2,(max(Y)+min(Y))/2
        f=lambda q:f'{12+(q[0]-cx)*k:.2f} {12+(q[1]-cy)*k:.2f}'; O={'n1':'var(--c1)','n2':'var(--c2)','n3':'var(--c3)','a1':'var(--a1)','a2':'var(--a2)','a3':'var(--a3)','v':'none','k':'var(--ck)'}; r=''
        for q in s.o:
            if q[0]=='p': r+=f'<path d="M{"L".join(f(p) for p in q[1])}Z" fill="{O[q[2]]}"'+(f' stroke="var(--ln)" stroke-width="{round((q[4] or 1.05)*.68,2)}"' if q[3] else '')+'/>'
            elif q[0]=='l': r+=f'<path d="M{"L".join(f(p) for p in q[1])}" fill="none" stroke="var(--{"ln" if q[2]=="l" else "a1"})" stroke-width="{round(q[4]*(.72 if q[2]=="l" else .9),2)}"'+(f' stroke-dasharray="{q[3]}"' if q[3] else '')+'/>'
            else: x,y=f(q[1]).split(); r+=f'<circle cx="{x}" cy="{y}" r="{q[2]}" fill="var(--a1)"/>'
        return r
IC={}
def ic(f): i=I(); f(i); IC[f.__name__.rstrip('_')]=i.svg(); return f
@ic
def capas(i):
    for z,k in((0,'n1'),(2.4,'n1'),(4.8,'a1')): i.cara([(0,0,z),(7,0,z),(7,7,z),(0,7,z)],k)
@ic
def techo(i): i.caja(0,0,0,8,6,3.2); i.caja(-.6,-.6,5.6,9.2,7.2,.9,1); [i.lin((x,y,3.4),(x,y,5.4),w=.7,dash='1 1') for x,y in((8,6),(0,6),(8,0))]
@ic
def plano(i): i.cara([(0,0,0),(9,0,0),(9,8,0),(0,8,0)],'n1'); i.cara([(1.3,1.3,0),(5,1.3,0),(5,4.4,0),(1.3,4.4,0)],'a1',1,.9); i.lin((5,4.4),(5,6.7),(1.3,6.7),(1.3,4.4),w=.9); i.lin((5,1.3),(7.7,1.3),(7.7,6.7),(6.4,6.7),w=.9)
@ic
def vista(i): i.cara([(0,0,0),(10,0,0),(10,10,0),(0,10,0)],'n1'); i.caja(1,1,0,3.4,7.6,2.6); i.caja(5.8,1,0,3.2,3.4,4.6,1); i.caja(5.8,6,0,3.2,2.6,1.6)
@ic
def caminar(i):
    i.cara([(0,0,0),(8,0,0),(8,8,0),(0,8,0)],'n1'); i.lin((1.4,6.6),(4,4),(6.6,1.4),w=1,c='a',dash='1.2 1.1'); i.eli(4,4,0,1.5,'k',0)
    x,y=4,4; i.cara([(x+1.25,y-1.25,1.2),(x+1.25,y-1.25,5),(x+.7,y-.7,5.9),(x-.7,y+.7,5.9),(x-1.25,y+1.25,5),(x-1.25,y+1.25,1.2),(x,y,.5)],'a2'); q=i.pt((x,y,7.7)); i.o.append(('p',[(q[0]+1.35*math.cos(a*math.pi/12),q[1]+1.35*math.sin(a*math.pi/12)) for a in range(24)],'a1',1,None))
@ic
def full(i): i.caja(0,0,0,10,.9,6.6); i.cara([(.8,.9,.8),(9.2,.9,.8),(9.2,.9,5.8),(.8,.9,5.8)],'a2',0); i.lin((2,.9,2.8),(2,.9,1.7),(3.4,.9,1.7),w=1.1); i.lin((8,.9,3.8),(8,.9,4.9),(6.6,.9,4.9),w=1.1)
@ic
def pared(i): i.caja(0,0,0,9,2,6); i.cara([(0,2,0),(4.5,2,0),(4.5,2,6),(0,2,6)],'a2'); i.lin((4.5,2,3),(9,2,3)); i.lin((4.5,0,6),(4.5,2,6))
@ic
def recinto(i):
    i.cara([(0,0,0),(8,0,0),(8,7,0),(0,7,0)],'a1'); h=4.6
    i.cara([(0,0,0),(8,0,0),(8,0,h),(0,0,h)],'n2'); i.cara([(0,0,0),(0,7,0),(0,7,h),(0,0,h)],'n3'); i.cara([(0,0,h),(8,0,h),(8,-.7,h),(-.7,-.7,h),(-.7,7,h),(0,7,h)],'n1'); i.cara([(0,7,0),(0,7,h),(-.7,7,h),(-.7,7,0)],'n2'); i.cara([(8,0,0),(8,0,h),(8,-.7,h),(8,-.7,0)],'n3')
@ic
def puerta(i): i.caja(0,0,0,6.4,1.2,9); i.cara([(1.1,1.2,0),(5.3,1.2,0),(5.3,1.2,7.8),(1.1,1.2,7.8)],'k'); i.cara([(1.1,1.2,0),(1.1,1.2,7.8),(2.6,4.6,7.8),(2.6,4.6,0)],'a3'); i.luz(2.35,4.05,3.7,.42)
@ic
def ventana(i): i.caja(0,0,0,8,1.2,7.4); i.cara([(1,1.2,1),(7,1.2,1),(7,1.2,6.4),(1,1.2,6.4)],'a2'); i.lin((4,1.2,1),(4,1.2,6.4),w=1); i.lin((1,1.2,3.7),(7,1.2,3.7),w=1)
@ic
def arbol(i):
    i.cara([(0,0,0),(6,0,0),(6,6,0),(0,6,0)],'n1'); i.caja(2.6,2.6,0,.8,.8,2); c=(3,3)
    for a,b,k in(((6,6),(0,6),'a2'),((6,6),(6,0),'a3')): i.cara([(*a,4.6),(*b,4.6),(*c,9.6)],k); i.cara([(*a,4.6),(*b,4.6),(*c,1.9)],k[0]+str(5-int(k[1])))
@ic
def lampara(i): i.cara([(1.2,1.2,6),(6.8,1.2,6),(8,0,0),(8,8,0),(0,8,0),(1.2,6.8,6)],'a4' if 0 else 'k',0); i.cara([(0,0,0),(8,0,0),(8,8,0),(0,8,0)],'a1',0); i.lin((8,0,0),(8,8,0),(0,8,0),w=.8,dash='1.1 1.1'); i.caja(1,1,6.2,6,6,1)
@ic
def camara(i):
    i.caja(0,.4,0,.7,3.4,3.4); i.caja(.7,1.5,1.2,2.4,1.1,1.1); i.caja(2.2,.6,2.3,8,3,3); i.caja(1.8,.3,5.3,9.2,3.6,.45); i.cara([(10.2,1,2.7),(10.2,3.2,2.7),(10.2,3.2,4.9),(10.2,1,4.9)],'k',1,.8)
    i.cara([(10.2,2.1+.72*math.cos(a*math.pi/10),3.8+.72*math.sin(a*math.pi/10)) for a in range(20)],'a1',0)
@ic
def wifi(i):
    i.eli(0,0,0,4.6,'n2'); i.eli(0,0,.9,4.6,'n1'); i.eli(0,0,.9,1.5,'a1')
    for r in(2.6,4.6,6.6): i.o.append(('l',[(r*math.cos(a),-3.4-r*.72*math.sin(a)+.6) for a in [math.radians(28+8*k) for k in range(14)]],'a',None,1.35)); i.b+=[(r*.88,-3.4-r*.72+.6),(-r*.88,-3)]
@ic
def rack(i):
    i.caja(0,0,0,5.6,5,10.4)
    for k in range(4): z=8-k*2.3; i.cara([(.7,5,z),(4.9,5,z),(4.9,5,z+1.4),(.7,5,z+1.4)],'a2' if k==1 else 'k',1,.75); i.luz(4.1,5,z+.7,.34)
@ic
def switch(i):
    i.caja(0,0,0,10,4.6,2.4)
    for k in range(5): i.cara([(1+k*1.5,4.6,.7),(2+k*1.5,4.6,.7),(2+k*1.5,4.6,1.7),(1+k*1.5,4.6,1.7)],'a2' if k<3 else 'k',1,.6)
    i.luz(9.1,4.6,1.2,.45)
@ic
def acceso(i): i.caja(0,0,0,5,1.4,8.4); c=2.5; [i.cara([(c+r*math.cos(a*math.pi/14),1.4,5.2+r*math.sin(a*math.pi/14)) for a in range(28)],k,1,.9) for r,k in((1.6,'a2'),(.7,'n2'))]; i.lin((1.4,1.4,2.2),(3.6,1.4,2.2),w=.9); i.caja(4.2,3.4,0,3.4,.4,2.2,1)
@ic
def contenedor(i): i.caja(0,0,0,4.4,10,4.6,1); [i.lin((4.4,1.4+k*1.45,.5),(4.4,1.4+k*1.45,4.1),w=.8) for k in range(6)]; i.lin((2.2,10,.3),(2.2,10,4.3))
@ic
def pintar(i):
    i.caja(0,0,0,9.4,.8,8); i.cara([(.9,.8,1),(5.6,.8,1),(5.6,.8,7.1),(.9,.8,7.1)],'a2',0); i.caja(4.4,1.4,5.4,4,1.2,1.2); i.lin((8.4,2,6),(9.3,2,6),(9.3,2,3.7),(6.4,2,3.1),(6.4,2,2.3),w=1.3); i.caja(6.05,1.65,-.4,.7,.7,2.7,1)
@ic
def borrar(i): i.cara([(.7,5.3,0),(5.3,5.3,0),(6,6,6),(0,6,6)],'n2'); i.cara([(5.3,5.3,0),(5.3,.7,0),(6,0,6),(6,6,6)],'n3'); [i.lin((1.9+k*1.1,5.45,1.2),(1.75+k*1.25,5.85,5)) for k in range(3)]; i.caja(-.4,-.4,6,6.8,6.8,.9,1); i.caja(2,2,6.9,2,2,.7)
json.dump(IC,open('iso.json','w')); print(len(IC))
