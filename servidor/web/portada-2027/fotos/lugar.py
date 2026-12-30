"""El lugar: maqueta de estudio cortada al medio (galpón + oficina), toda en el gris de los racks; lo único con color es lo que instalamos.
La misma escena da la foto y el dibujo de líneas de la capa digital (misma cámara: calzan al píxel).
Uso: python lugar.py w=1280 h=720 spp=40 sal=x.png [json=lugar.json] [mascara=m.png]"""
import sys, os, json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base import *
from bpy_extras.object_utils import world_to_camera_view as w2c
A=dict(a.split('=') for a in sys.argv[1:]); W=int(A.get('w',1280)); H=int(A.get('h',520)); SPP=int(A.get('spp',40)); SAL=A.get('sal','ref/lugar.png')
s=limpiar(); rng=np.random.default_rng(7)
def mate(n,c,ru=.62,**k): m=principled(n,c,ru,Specular_IOR_Level=.35,**k); ruido(m,90,.04,.004,3); return m
PARED=mate('pared','CDD2CE'); PISO=mate('piso','B7BDB9'); TAJO=mate('tajo','F6F7F4',.55); FONDO=mate('fondo',A.get('fondo','AEB4B0')); TIERRA=mate('tierra',A.get('tierra','9AA19D')); MUEBLE=mate('mueble','E6E9E6',.5); OSC=mate('osc','8B938F',.55); CARTON=[mate(f'cj{i}',c) for i,c in enumerate(('DADEDB','C6CCC8','EDEFEC','B4BBB7'))]
HIERRO=mate('hierro','9AA29E',.5); NEG=principled('neg_','17191B',.42,Coat_Weight=.2,Coat_Roughness=.2); VID=principled('vid','0A0C0E',.08,Coat_Weight=1,Coat_Roughness=.03); BLA=principled('bla','FBFBF9',.34,Coat_Weight=.15); METAL=principled('met','C4C9CA',.3,Metallic=.9)
H_=[principled(f'h{i}',c if i!=7 else '1B1E20',.36,Coat_Weight=.25,Coat_Roughness=.2) for i,c in enumerate(HILOS)]; BANDEJA=principled('band','8A5A38',.42,Coat_Weight=.15)
def luz_(n,c,f): m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Emission Color'].default_value=lin(c); b.inputs['Emission Strength'].default_value=f; return m
LV,LR,LVi=luz_('lv','35E07A',5),luz_('lr','FF4A3D',9),luz_('lvi','9D7CFF',6)
LIN=[]   # lo que se dibuja del otro lado: (objeto, clase)
def bx(x0,x1,y0,y1,z0,z1,m,b=.012,cl='f'):
    o=caja('c',((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,y1-y0,z1-z0),m,min(b,(x1-x0)*.2,(y1-y0)*.2,(z1-z0)*.2),2); 
    if cl: LIN.append((o,cl))
    return o
def cil(p,q,r,m,l=20,cl=None): 
    o=tubo('t',np.linspace(p,q,2),r,m,l); 
    if cl: LIN.append((tuple(p),tuple(q),r,cl))
    return o
def aro(c,r,eje,cl='o'): LIN.append((tuple(c),r,eje,'aro',cl))
def disco(c,r,h,m,eje='z',l=48):
    d={'z':(0,0,h),'y':(0,h,0),'x':(h,0,0)}[eje]; return cil(c,tuple(np.add(c,d)),r,m,l)
def camino(P,r=.28,n=9):   # quebrada con esquinas redondas
    P=[np.array(p,float) for p in P]; O=[P[0]]
    for i in range(1,len(P)-1):
        a,b,c=P[i-1],P[i],P[i+1]; u,v=a-b,c-b; lu,lv=np.linalg.norm(u),np.linalg.norm(v); k=min(r,lu*.48,lv*.48); p0,p1=b+u/lu*k,b+v/lv*k
        for t in np.linspace(0,1,n): O.append((1-t)**2*p0+2*t*(1-t)*b+t*t*p1)
    O.append(P[-1]); O=np.array(O); d=np.r_[True,np.linalg.norm(np.diff(O,axis=0),axis=1)>1e-4]; return O[d]
CAB=[]   # (número de hilo, puntos)
EQ=[]   # (nombre, hilo, punto)
SIN=set()   # gente, escalera y autoelevador: están en la foto y no en el dibujo
def cable(i,P,r=.28,g=.056,dib=None): c=camino(P,r); dib is not False and CAB.append((i,[tuple(p) for p in (dib or P)])); return tubo(f'cable{i}',c,g,H_[i-1],14)
D=5.0; G0_=-9.0   # fondo
# ── terreno y horizonte ──
for k in range(7):
    of=(0,.03,-.004,.022,.004,.026,.01)[k]; bx(-60,60,of,60,-.50*(k+1)+.008,-.50*k-(.014 if k==0 else 0),TIERRA if k%2==0 else mate('tierra2',A.get('tierra2','A2A9A5')),.012,None); LIN.append(((-60,of,-.5*(k+1)),(60,of,-.5*(k+1)),0,'e')) if k else None
LIN.append(((-60,0,0),(G0_-.18,0,0),0,'t')); LIN.append(((9.2,0,0),(60,0,0),0,'t'))
malla('piso0',[(-60,0.0,-.010),(60,0.0,-.010),(60,60,-.010),(-60,60,-.010)],[(0,1,2,3)],None,FONDO,False)
malla('cielo',[(-90,17,-1),(90,17,-1),(90,17,60),(-90,17,60)],[(0,1,2,3)],None,FONDO,False)
# ── galpón (x -9 a 1) ──
G0,G1,GA=-9.0,1.0,5.3
bx(G0-.18,G1,-.012,D+.18,-.22,0,TAJO,.01,'t'); bx(G0,G1,.004,D,-.02,.004,PISO,0,None)
bx(G0-.18,G0,0,D+.18,0,GA+.02,TAJO,.01,'t')
px0,px1,pz=-8.3,-5.5,3.55   # portón
bx(G0,px0,D,D+.18,0,GA,PARED,0,'f'); bx(px0,px1,D,D+.18,pz,GA,PARED,0,None); bx(px1,G1,D,D+.18,0,GA,PARED,0,None)
for k in range(9): bx(px0+.02,px1-.02,D+.05,D+.11,pz-.17*(k+1)+.012,pz-.17*k,MUEBLE,.03,'f')
bx(px0-.09,px0,D-.05,D,0,pz+.1,OSC,.01,'f'); bx(px1,px1+.09,D-.05,D,0,pz+.1,OSC,.01,'f'); bx(px0-.09,px1+.09,D-.32,D,pz+.0,pz+.34,OSC,.03,'f')
bx(G0-.18,G1,-.006,D+.18,GA,GA+.16,TAJO,.01,'t')
for y in (.10,2.6):   # cercha: el tajo del galpón
    z0,z1=GA-.72,GA-.05; bx(G0,G1,y,y+.09,z0,z0+.09,HIERRO,.01,'f' if y<1 else None); bx(G0,G1,y,y+.09,z1-.09,z1,HIERRO,.01,'f' if y<1 else None); n=10
    for k in range(n):
        xa=G0+(G1-G0)*k/n; xb=G0+(G1-G0)*(k+.5)/n; xc=G0+(G1-G0)*(k+1)/n
        for a,b in (((xa,y+.045,z1-.05),(xb,y+.045,z0+.05)),((xb,y+.045,z0+.05),(xc,y+.045,z1-.05))): cil(a,b,.032,HIERRO,8,'v' if y<1 else None)
# estanterías
ex=[-4.6,-2.55,-.5]; ey0,ey1=3.35,4.65
for x in ex+[]:
    pass
xs=[-4.95,-3.05,-1.15,.72]
for x in xs:
    for y in (ey0,ey1): bx(x-.05,x+.05,y-.05,y+.05,0,3.95,OSC,.008,'f' if y==ey0 else None)
    for z in (.5,1.5,2.5,3.4): cil((x,ey0,z),(x,ey1,z+.42),.02,OSC,6)
for lv in (.12,1.40,2.62):
    for a,b in zip(xs[:-1],xs[1:]):
        if lv>.2: bx(a+.05,b-.05,ey0-.04,ey0+.04,lv-.13,lv,HIERRO,.008,'f'); bx(a+.05,b-.05,ey1-.04,ey1+.04,lv-.13,lv,HIERRO,.008,None)
        x=a+.16
        while x<b-.42:
            w=rng.choice([.46,.58,.74]); w=min(w,b-.14-x); h=rng.choice([.42,.58,.74,.9]); 
            if w<.34: break
            if rng.random()>.10: bx(x,x+w-.03,ey0+.05+.12*rng.random(),ey1-.1,lv,lv+.09,OSC,.006,None); bx(x+.015,x+w-.045,ey0+.03+.10*rng.random(),ey1-.15,lv+.09,lv+.09+h,CARTON[rng.integers(4)],.014,'f')
            x+=w+.04
# pallet en el piso y zorra
bx(-7.95,-6.75,3.3,4.4,0,.13,OSC,.01,'f'); bx(-7.9,-7.37,3.35,4.3,.13,.72,CARTON[2],.016,'f'); bx(-7.34,-6.8,3.38,4.32,.13,.60,CARTON[0],.016,'f'); bx(-7.7,-7.1,3.42,4.25,.72,1.18,CARTON[1],.016,'f')
# ── oficina (x 1 a 9): dos plantas ──
O0,O1=1.0,9.0; P1,P2=2.78,5.72
bx(O0,O1+.2,-.012,D+.18,-.22,0,TAJO,.01,'t'); bx(O0,O1,.004,D,-.02,.004,PISO,0,None)
bx(O0-.0,O0+.2,0,D+.18,0,P2+.62,TAJO,.01,'t'); bx(O1,O1+.2,0,D+.18,0,P2+.62,TAJO,.01,'t')
bx(O0+.2,O1,0,D+.18,P1,P1+.24,TAJO,.01,'t'); bx(O0+.2,O1,.004,D,P1+.236,P1+.246,PISO,0,None); bx(O0+.2,O1,0,D+.18,P2,P2+.24,TAJO,.01,'t')
T0=3.95; bx(T0,T0+.12,0,D,0,P1,TAJO,.01,'t')   # tabique del cuarto de racks
dx0,dx1,dz=6.75,7.85,2.12   # puerta al fondo
bx(O0,dx0,D,D+.18,0,P1,PARED,0,None); bx(dx1,O1,D,D+.18,0,P1,PARED,0,None); bx(dx0,dx1,D,D+.18,dz,P1,PARED,0,None)
bx(dx0-.07,dx0,D-.05,D+.02,0,dz+.07,OSC,.01,'f'); bx(dx1,dx1+.07,D-.05,D+.02,0,dz+.07,OSC,.01,'f'); bx(dx0-.07,dx1+.07,D-.05,D+.02,dz,dz+.07,OSC,.01,'f'); bx(dx0+.02,dx1-.02,D+.02,D+.08,.02,dz-.02,MUEBLE,.01,'f'); cil((dx0+.16,D-.03,1.02),(dx0+.42,D-.03,1.02),.028,METAL,12)
wz0,wz1=P1+1.05,P2-.42   # ventana corrida de arriba
bx(O0,O1,D,D+.18,P1+.24,wz0,PARED,0,None); bx(O0,O1,D,D+.18,wz1,P2,PARED,0,None); wx=[1.75,3.35,4.95,6.55,8.15]
bx(O0,wx[0],D,D+.18,wz0,wz1,PARED,0,None); bx(wx[-1],O1,D,D+.18,wz0,wz1,PARED,0,None)
for x in wx: bx(x-.035,x+.035,D-.01,D+.10,wz0,wz1,OSC,.006,'f')
bx(wx[0]-.03,wx[-1]+.03,D-.06,D+.12,wz0-.06,wz0,TAJO,.008,'f'); bx(wx[0]-.03,wx[-1]+.03,D-.02,D+.12,wz1,wz1+.05,OSC,.008,'f')
# escritorios de arriba, con su silla y su pantalla
z0=P1+.246
def pantalla(x,y,z,w=.86,h=.52,col=None):
    bx(x-.15,x+.15,y-.1,y+.1,z,z+.02,OSC,.005,None); bx(x-.03,x+.03,y+.02,y+.06,z,z+.3,OSC,.005,None); bx(x-w/2,x+w/2,y-.02,y+.03,z+.2,z+.2+h,NEG,.012,'f')
    m=luz_('pan','0E1A2B',.7); malla('pan',[(x-w/2+.03,y-.0215,z+.23),(x+w/2-.03,y-.0215,z+.23),(x+w/2-.03,y-.0215,z+.17+h),(x-w/2+.03,y-.0215,z+.17+h)],[(0,1,2,3)],None,m,False)
    q=luz_('q',col or '4C8BFF',1.5); g=luz_('g','DfE6EE',.8)
    for a,b,c,d,mm in ((.06,.24,.10,.42,g),(.30,.62,.24,.42,q),(.66,.80,.24,.42,g),(.30,.80,.10,.18,g)): malla('u',[(x-w/2+a*w/.86,y-.023,z+.2+b_) if 0 else (x-w/2+a,y-.023,z+.2+c),(x-w/2+b,y-.023,z+.2+c),(x-w/2+b,y-.023,z+.2+d),(x-w/2+a,y-.023,z+.2+d)],[(0,1,2,3)],None,mm,False)
def silla(x,y,z):
    disco((x,y,z+.02),.24,.03,OSC); cil((x,y,z+.04),(x,y,z+.42),.03,OSC,10); bx(x-.23,x+.23,y-.23,y+.23,z+.42,z+.50,MUEBLE,.03,'f'); bx(x-.21,x+.21,y-.27,y-.21,z+.58,z+1.02,MUEBLE,.03,'f')
PU=[2.9,5.05,7.2]
for i,x in enumerate(PU):
    bx(x-.82,x+.82,2.35,3.15,z0+.72,z0+.77,MUEBLE,.01,'f'); [bx(x+q-.03,x+q+.03,2.4,3.1,z0,z0+.72,OSC,.006,'f') for q in (-.76,.76)]; pantalla(x+.1,2.9,z0+.77,col=('4C8BFF','FF8A33','2BCB72')[i]); silla(x-.1,1.75,z0)
    bx(x-.62,x-.36,D-.035,D,z0+.28,z0+.46,BLA,.01,'f')   # la toma de red de cada puesto
# recepción
bx(4.75,6.25,2.5,3.1,0,.98,MUEBLE,.02,'f'); bx(4.65,6.35,2.4,3.2,.98,1.04,TAJO,.012,'f'); pantalla(5.02,2.95,1.04,.62,.40,'A88BFF')
# rack
R0,R1,RY0,RY1,RZ=1.92,3.12,2.35,3.45,2.12
for x in (R0,R1-.07):
    for y in (RY0,RY1-.07): bx(x,x+.07,y,y+.07,0,RZ,NEG,.006,'f' if y==RY0 else None)
bx(R0,R1,RY0,RY1,RZ-.05,RZ,NEG,.01,'f'); bx(R0,R1,RY0,RY1,0,.09,NEG,.01,'f'); bx(R0+.02,R0+.04,RY0+.07,RY1-.07,.09,RZ-.05,NEG,0,None); bx(R1-.04,R1-.02,RY0+.07,RY1-.07,.09,RZ-.05,NEG,0,None); bx(R0+.04,R1-.04,RY1-.05,RY1-.03,.09,RZ-.05,NEG,0,None)
GRIS=principled('eq','5B6367',.4,Metallic=.3); UZ=[]
for k,(z,h,t) in enumerate(((1.86,.13,'p'),(1.66,.13,'s'),(1.46,.13,'p'),(1.26,.13,'s'),(.86,.20,'g'),(.60,.20,'g'),(.16,.30,'u'))):
    bx(R0+.08,R1-.08,RY0+.02,RY0+.55,z,z+h,NEG if t in 'pu' else GRIS,.008,'f'); UZ.append(z+h/2)
    if t in 'ps':
        for j in range(12):
            x=R0+.17+j*.079; bx(x-.026,x+.026,RY0+.012,RY0+.022,z+.04,z+.09,VID if t=='p' else OSC,0,None)
            if t=='s' and rng.random()<.8: bx(x-.016,x+.016,RY0+.010,RY0+.02,z+.105,z+.118,LV,0,None)
    elif t=='g':
        for j in range(8): x=R0+.18+j*.118; bx(x-.045,x+.045,RY0+.010,RY0+.022,z+.04,z+.16,OSC,.004,None)
        bx(R1-.17,R1-.13,RY0+.008,RY0+.02,z+.15,z+.17,LV,0,None)
for j,(a,b,c) in enumerate(((1,2,3),(3,1,7),(5,6,9),(8,9,3),(10,8,1),(2,4,6),(6,5,2),(11,11,12))):   # patch cords
    xa,xb=R0+.17+a*.079,R0+.17+b*.079; za,zb=(1.92,1.72) if j%2 else (1.52,1.32); y=RY0; g=.10+.05*rng.random(); tubo('pc',camino([(xa,y+.01,za),(xa,y-g,za-.02),(xb,y-g,zb+.02),(xb,y+.01,zb)],.07,6),.014,H_[c-1],8)
# ── techo de la oficina: mástil con enlace y equipo de aire ──
MX=7.55; cil((MX,1.6,P2+.24),(MX,1.6,P2+2.35),.045,METAL,16,'v'); bx(MX-.2,MX+.2,1.4,1.8,P2+.24,P2+.30,OSC,.01,'f'); o=disco((MX-.10,1.6,P2+1.98),.30,-.16,BLA,'x'); disco((MX-.26,1.6,P2+1.98),.07,-.16,OSC,'x'); bx(MX-.27,MX-.09,1.45,1.75,P2+1.68,P2+2.28,BLA,.0,None).hide_render=True; EQ.append(('enlace',6,(MX-.18,1.6,P2+1.98)))
bx(3.0,4.5,2.2,3.3,P2+.34,P2+1.02,MUEBLE,.03,'f'); [(disco((q,2.19,P2+.68),.25,.02,OSC,'y'),aro((q,2.17,P2+.68),.25,'y')) for q in (3.42,4.08)]; bx(3.05,4.45,2.25,3.25,P2+.24,P2+.34,OSC,.01,None)
# ── bandeja marrón ──
def bandeja(P,w=.52,h=.10):
    for (a,b) in zip(P[:-1],P[1:]):
        a,b=np.array(a,float),np.array(b,float); 
        if abs(a[2]-b[2])<1e-6: x0,x1=sorted((a[0],b[0])); y=a[1]; z=a[2]; bx(x0,x1,y-w/2,y+w/2,z-.02,z,BANDEJA,.004,'b'); bx(x0,x1,y-w/2-.012,y-w/2+.012,z-.02,z+h,BANDEJA,.004,'b'); bx(x0,x1,y+w/2-.012,y+w/2+.012,z-.02,z+h,BANDEJA,.004,None)
        else: z0_,z1_=sorted((a[2],b[2])); x=a[0]; y=a[1]; bx(x,x+.02,y-w/2,y+w/2,z0_,z1_,BANDEJA,.004,'b'); bx(x-h,x+.02,y-w/2-.012,y-w/2+.012,z0_,z1_,BANDEJA,.004,'b')
BY=2.95; BZ=4.02; BR=2.36; BS=2.24
bandeja([(-8.7,BY,BZ),(.86,BY,BZ)]); bandeja([(.97,BY,BR-.02),(.97,BY,BZ+.02)]); bandeja([(4.1,BY,BS),(8.75,BY,BS)]); bandeja([(1.2,BY,BR-.02),(2.6,BY,BR-.02)])
for x in (-7.5,-4.5,-1.5): [cil((x,y,BZ),(x,y,GA),.012,METAL,8) for y in (BY-.27,BY+.27)]
# ── equipos ──
def domo(n,x,y,z,ladoz=-1,r=.23):
    disco((x,y,z),r,.07*ladoz,BLA); 
    aro((x,y,z+.05*ladoz),r,'z','x'); aro((x,y,z+.07*ladoz),r*.78,'domo','x'); bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=20,radius=r*.78,location=(x,y,z+.07*ladoz)); b=bpy.context.object; b.data.materials.append(VID); bpy.ops.object.shade_smooth(); EQ.append((n,7,(x,y,z+.12*ladoz)))
BAL=[]
def bala(n,x,y,z,dx,dz,pared='y'):   # cámara de exterior con su brazo
    d=np.array([dx,-.55,dz]); d=d/np.linalg.norm(d); p=np.array([x,y,z],float); q=p+np.array([0,-.30,.0]); cil(tuple(p),tuple(q),.045,BLA,14); disco((x,y-.03,z),.12,.03,BLA,'y'); a=q-d*.16; b=q+d*.34; cil(tuple(a),tuple(b),.125,BLA,36); cil(tuple(b),tuple(b+d*.012),.108,VID,36); BAL.append((a,b,.125)); c=q+np.array([0,0,.125]); EQ.append((n,7,tuple(b)))
def ap(n,x,y,z): disco((x,y,z),.38,-.07,BLA,'z',64); disco((x,y,z-.07),.29,-.045,BLA,'z',64); disco((x,y,z-.112),.05,-.016,luz_('la','4C8BFF',7),'z',20); aro((x,y,z),.38,'z','x'); aro((x,y,z-.115),.29,'z','x'); EQ.append((n,6,(x,y,z-.08)))
DX,DY,DZ=-1.9,1.56,4.44; APX,APZ=-4.4,4.36; bala('porton',-6.9,D,4.14,.32,-.62); domo('deposito',DX,DY,DZ); ap('wifi1',APX,1.7,APZ)
for x,y,z in ((DX,DY,DZ),(APX,1.7,APZ)): cil((x,y,z),(x,y,GA),.028,METAL,10)
domo('oficina',8.45,2.2,P2-.0); ap('wifi2',4.45,1.9,P2)
# lector de la puerta
bx(8.10,8.36,D-.05,D,1.02,1.46,NEG,.02,'x'); tubo('aro',[(8.23+.065*math.cos(a),D-.053,1.33+.065*math.sin(a)) for a in np.linspace(0,2*np.pi,24)],.010,LVi,8); EQ.append(('puerta',8,(8.23,D-.05,1.25)))
# poste de la calle con su cámara
PX=-9.98; cil((PX,1.5,-.3),(PX,1.5,6.55),.085,METAL,24,'v'); bx(PX-.17,PX+.17,1.28,1.46,1.45,1.95,MUEBLE,.02,'f'); bala('calle',PX,1.45,5.35,-.75,-.45); cil((PX+.05,1.5,6.2),(PX-.62,1.5,6.2),.03,METAL,12)
# árboles de maqueta
def arbol(x,y,h,r):
    cil((x,y,0),(x,y,h),.04,OSC,10); 
    for k in range(3): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=r*(1-.22*k),location=(x+(.18*r*(k-1)),y,h+.55*r*k)); b=bpy.context.object; b.data.materials.append(MUEBLE); bpy.ops.object.shade_smooth()
arbol(11.0,3.4,1.5,.78); arbol(12.4,6.0,1.7,.9); arbol(-11.9,6.5,1.7,.95); arbol(-14.2,4.4,1.45,.78); arbol(14.1,3.2,1.35,.7)

# ── gente de maqueta: figuras lisas, sin cara, armadas con sus articulaciones ──
GENTE=mate('gente','FAFAF7',.5,Subsurface_Weight=.12,Subsurface_Scale=.05)
def capsula(p,q,r0,r1,esc=(1,1,1),l=18,k=7):
    p,q=np.array(p,float),np.array(q,float); d=q-p; L=np.linalg.norm(d); d=d/max(L,1e-6); a=np.linspace(-np.pi/2,0,k); b=np.linspace(0,np.pi/2,k)
    ej=np.r_[[r0*math.sin(t) for t in a],[L+r1*math.sin(t) for t in b]]; ra=np.r_[[r0*math.cos(t) for t in a],[r1*math.cos(t) for t in b]]; ra=np.maximum(ra,1e-4)
    up=np.array([0,1.,0]) if abs(d[1])<.9 else np.array([1.,0,0]); S=np.cross(up,d); S/=np.linalg.norm(S); U=np.cross(d,S); w=np.linspace(0,2*np.pi,l,endpoint=False)
    V=(p+ej[:,None]*d)[:,None]+ra[:,None,None]*(np.cos(w)[None,:,None]*S*esc[0]+np.sin(w)[None,:,None]*U*esc[1]); V=V.reshape(-1,3); n=len(ej); F=[(i*l+j,(i+1)*l+j,(i+1)*l+(j+1)%l,i*l+(j+1)%l) for i in range(n-1) for j in range(l)]+[tuple(range(l)),tuple(range((n-1)*l,n*l))[::-1]]
    return V,F
FIG=[]
def figura(pos,giro,J,casco=False,mochila=False,vox=.0125):
    """J: articulaciones en metros, x a su izquierda, -y adelante, z arriba"""
    g=lambda n:np.array(J[n],float); P=[]
    ca=g('cabeza'); cu=g('cuello'); pe=(g('homI')+g('homD'))/2+np.array([0,0,-.10]); ci=(g('cadI')+g('cadD'))/2+np.array([0,0,.10]); 
    P+=[capsula(ca+[0,-.004,-.028],ca+[0,.008,.036],.080,.094,(.86,1.0)),capsula(ca+[0,-.028,-.078],ca+[0,-.02,-.04],.040,.052,(.95,.9)),capsula(cu+[0,.012,-.04],ca+[0,.012,-.05],.056,.050)]
    P+=[capsula(pe+[0,0,.03],pe+[0,-.004,-.06],.118,.124,(1.34,.86)),capsula(pe+[0,0,-.08],ci,.122,.112,(1.20,.84)),capsula(ci,(g('cadI')+g('cadD'))/2+np.array([0,.01,-.02]),.112,.118,(1.28,.94)),capsula(g('homI')*.55+pe*.45+[0,0,.05],g('homD')*.55+pe*.45+[0,0,.05],.070,.070)]
    for l_ in 'ID':
        h,c,m=g('hom'+l_),g('cod'+l_),g('mun'+l_); P+=[capsula(h,c,.062,.047),capsula(c,m,.046,.033)]; d=(m-c)/np.linalg.norm(m-c); P+=[capsula(m,m+d*.085,.034,.030,(1.15,.7)),capsula(m+d*.07,m+d*.15,.030,.020,(1.15,.6))]
        q,r,t=g('cad'+l_),g('rod'+l_),g('tob'+l_); P+=[capsula(q,r,.090,.060),capsula(r,r+(t-r)*.38,.058,.060),capsula(r+(t-r)*.38,t,.060,.041)]; f=np.array(J.get('pie'+l_,(0,-1,0)),float); f/=np.linalg.norm(f); P+=[capsula(t+[0,0,-.035]-f*.045,t+[0,0,-.048]+f*.15,.043,.036,(1.05,.8))]
    if casco: P+=[capsula(ca+[0,.004,.050],ca+[0,.006,.058],.112,.104,(.98,1.1)),capsula(ca+[0,-.05,.040],ca+[0,-.105,.036],.075,.060,(1.1,.18))]
    V=[];F=[];k=0
    for v,f in P: V.append(v); F+=[tuple(i+k for i in q) for q in f]; k+=len(v)
    o=malla('gente',np.concatenate(V),F,None,GENTE,True); m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=vox; m.use_smooth_shade=True; q=o.modifiers.new('s','SMOOTH'); q.factor=.5; q.iterations=5
    o.location=pos; o.rotation_euler=(0,0,math.radians(giro)); FIG.append(o); return o
PARADO=dict(cabeza=(0,-.02,1.625),cuello=(0,.005,1.47),homI=(.185,0,1.405),homD=(-.185,0,1.405),codI=(.245,.03,1.12),codD=(-.245,.03,1.12),munI=(.25,-.06,.88),munD=(-.25,-.06,.88),cadI=(.092,0,.93),cadD=(-.092,0,.93),rodI=(.105,-.02,.50),rodD=(-.10,-.01,.50),tobI=(.115,.02,.085),tobD=(-.11,.03,.085),pieI=(.25,-1,0),pieD=(-.25,-1,0))
def con(b,**k): d=dict(b); d.update(k); return d
CAMINA=con(PARADO,rodI=(.09,-.17,.52),tobI=(.085,-.26,.10),rodD=(-.09,.05,.49),tobD=(-.09,.33,.14),pieI=(.05,-1,.15),pieD=(-.05,-1,-.45),codI=(.235,.13,1.15),munI=(.215,.06,.92),codD=(-.235,-.09,1.14),munD=(-.20,-.29,1.0))
SENTADO=dict(cabeza=(0,-.05,1.20),cuello=(0,-.01,1.05),homI=(.18,0,.985),homD=(-.18,0,.985),codI=(.225,-.12,.76),codD=(-.225,-.12,.76),munI=(.15,-.36,.80),munD=(-.15,-.36,.80),cadI=(.095,.03,.53),cadD=(-.095,.03,.53),rodI=(.12,-.40,.53),rodD=(-.12,-.40,.53),tobI=(.12,-.34,.11),tobD=(-.12,-.44,.10))
# el técnico cuelga la cámara del depósito, arriba de la escalera
EX=-1.9; EY=1.55; ET=3.05
AL=principled('alu','D9DCDD',.32,Metallic=.85)
def tijera(x,y,h,w=.36,ab=.62):
    for sy,cl in ((-1,'f'),(1,None)):
        for sx in (-1,1): a=np.array([x+sx*(w+.10),y+sy*ab,0]); b=np.array([x+sx*(w*.62),y+sy*.05,h]); tubo('zanca',np.linspace(a,b,2),.030,AL,4)
        for k in range(1,9):
            t=k/9.2; q=w+.10-(w*.38+.10)*t; yy=y+sy*(ab-(ab-.05)*t); 
            if sy<0: bx(x-q,x+q,yy-.035,yy+.045,h*t-.016,h*t+.016,AL,.004,None)
    bx(x-w*.66,x+w*.66,y-.12,y+.12,h-.03,h+.03,OSC,.01,None)
S0=set(bpy.data.objects); tijera(EX,EY,ET); SIN|=set(bpy.data.objects)-S0; ez=ET*7/9.2+.016; ey=EY-(.62-.57*7/9.2)
SUBE=dict(cabeza=(.02,.03,1.665),cuello=(0,.0,1.49),homI=(.17,.0,1.46),homD=(-.17,.0,1.45),codI=(.285,.09,1.66),codD=(-.275,.09,1.65),munI=(.20,.19,1.88),munD=(-.19,.19,1.86),cadI=(.092,0,.93),cadD=(-.092,0,.93),rodI=(.105,.03,.50),rodD=(-.115,.10,.55),tobI=(.115,-.02,.085),tobD=(-.12,.06,.125),pieI=(.12,1,0),pieD=(-.12,1,0))
figura((EX+.02,ey-.05,ez),0,SUBE,casco=True)
figura((-8.0+.0,1.15,0),35,con(PARADO,codD=(-.25,-.02,1.13),munD=(-.12,-.25,1.12),codI=(.25,-.02,1.13),munI=(.10,-.26,1.10),cabeza=(0,-.06,1.61)))   # con la tableta, mirando el portón
bx(-8.16,-7.9,.80,.98,1.10,1.13,NEG,.006,None)
figura((PU[1]-.1,1.80,z0+.0),180,SENTADO); figura((PU[2]-.1,1.80,z0+.0),180,SENTADO)
figura((8.0,3.7,0),200,con(PARADO,codD=(-.24,-.14,1.22),munD=(-.16,-.36,1.32)))   # por entrar: acerca la mano al lector
figura((5.72,3.62,0),0,con(SENTADO,**{k:(v[0],v[1],v[2]+.22) for k,v in SENTADO.items() if k in('cabeza','cuello','homI','homD','codI','codD','munI','munD','cadI','cadD','rodI','rodD')}))
# autoelevador
def auto(x,y):
    c=MUEBLE; bx(x-.62,x+.52,y-.42,y+.42,.22,.72,c,.07,None); bx(x+.30,x+.72,y-.44,y+.44,.24,.98,OSC,.10,None); bx(x-.12,x+.32,y-.25,y+.25,.72,.84,OSC,.03,None); bx(x+.24,x+.34,y-.25,y+.25,.80,1.28,OSC,.03,None)
    for sx in (-.52,.50):
        for sy in (-.36,.36): cil((x+sx,y+sy,.92 if sx>0 else .70),(x+sx*.80,y+sy,1.98),.026,OSC,8,None)
    bx(x-.46,x+.46,y-.40,y+.40,1.96,2.02,OSC,.02,None)
    for sx,r in ((-.40,.24),(.44,.20)):
        for sy in (-1,1): cil((x+sx,y+sy*.34,r),(x+sx,y+sy*.50,r),r,NEG,32); cil((x+sx,y+sy*.50,r),(x+sx,y+sy*.505,r),r*.55,MUEBLE,24)
    for sy in (-.26,.26): bx(x-.80,x-.70,y+sy-.045,y+sy+.045,.06,2.25,OSC,.01,None); bx(x-1.66,x-.76,y+sy-.05,y+sy+.05,.10,.14,OSC,.004,None)
    for z in (.45,1.2,2.18): bx(x-.80,x-.72,y-.30,y+.30,z,z+.07,OSC,.006,None)
    bx(x-1.72,x-.86,y-.45,y+.45,.15,.25,OSC,.008,None); bx(x-1.68,x-.90,y-.41,y+.41,.25,.95,CARTON[0],.016,None)
S0=set(bpy.data.objects); auto(-5.55,1.35); SIN|=set(bpy.data.objects)-S0|set(FIG)
# ── luces de adentro: tiras en el techo ──
def tira_luz(x0,x1,y,z,w): bx(x0,x1,y-.05,y+.05,z-.05,z,BLA,.006,'f'); m=luz_('tl','FFF6EA',6); malla('tl',[(x0+.03,y-.035,z-.052),(x1-.03,y-.035,z-.052),(x1-.03,y+.035,z-.052),(x0+.03,y+.035,z-.052)],[(0,1,2,3)],None,m,False); o=area(((x0+x1)/2,y,z-.07),((x0+x1)/2,y,0),x1-x0,w,(1,.955,.89),.10); o.rotation_euler=(0,0,0)
Li=float(A.get('adentro',1))
for x0,x1 in ((-8.2,-5.8),(-5.0,-2.6),(-1.4,.4)): tira_luz(x0,x1,1.0,GA-.80,55*Li)
for x0,x1 in ((1.7,3.9),(5.1,6.8),(7.2,8.2)): tira_luz(x0,x1,1.0,P2,34*Li)
tira_luz(4.7,8.4,1.1,P1,52*Li); tira_luz(1.7,3.4,1.1,P1,26*Li)
# ── los hilos: de cada equipo al rack ──
lado=lambda k:BY-.16+.06*k
def al_rack(i,k,ini):   # llega por la bandeja del galpón, baja por la pared y entra al rack por arriba
    y=lado(k); z=BZ+.065+.088*k; x=.86-.088*k; w=BR+.05+.088*(2-k); cable(i,ini+[(ini[-1][0],y,z),(x,y,z),(x,y,w),(2.05+.095*k,y,w),(2.05+.095*k,y,RZ-.02)],.16)
al_rack(7,0,[(-6.9,D-.10,4.30),(-6.9,D-.10,4.44),(-6.9,lado(0)+.3,4.44)])
al_rack(6,1,[(APX,1.7,APZ+.02),(APX,1.7,4.50),(APX,lado(1),4.50)])
al_rack(7,2,[(DX,DY,DZ+.02),(DX,DY,4.56),(DX,lado(2),4.56)])
# de la calle: cámara del poste y fibra, por abajo de la tierra (se ven en el tajo)
yT=-.012
cable(7,[(PX,1.40,5.5),(PX+.13,1.36,5.2),(PX+.13,1.36,.02)],.12); U7=[(PX+.13,yT,-.02),(PX+.13,yT,-.66),(1.72,yT,-.66),(1.72,yT,-.02)]; cable(7,U7,.3,dib=U7[:3]+[(1.72,yT,.02),(2.0,2.4,.04),(2.0,2.4,.42)])
cable(9,[(-30,1.5,7.3),(-19,1.5,6.55),(PX-.05,1.42,6.42)],.1); cable(9,[(PX-.13,1.38,6.42),(PX-.13,1.38,.02)],.05)
U9=[(PX-.13,yT,-.02),(PX-.13,yT,-.96),(2.02,yT,-.96),(2.02,yT,-.02)]; cable(9,U9,.3,dib=U9[:3]+[(2.02,yT,.02),(2.3,2.4,.04),(2.3,2.4,.42)]); cable(9,[(2.32,yT,-.02),(2.32,yT,-.96),(30,yT,-.96)],.3,dib=[(30,yT,-.96),(2.32,yT,-.96),(2.32,yT,.02),(2.6,2.4,.04),(2.6,2.4,.42)])
for x,i in ((1.72,7),(2.02,9),(2.32,9)): cable(i,[(x,.35,.05),(x,1.2,.05),(x+.28,2.45,.05),(x+.28,2.6,.4)],.2,dib=False)
def por_abajo(i,k,ini): y=lado(k); z=BS+.06+.075*k; cable(i,ini+[(ini[-1][0],y,z),(2.50+.085*k,y,z),(2.50+.085*k,y,RZ-.02)],.12)
por_abajo(8,0,[(8.23,D-.05,1.46),(8.23,D-.05,BS+.06)])
for k,x in enumerate(PU): xx=x-.49; por_abajo(3,k+1,[(xx,D-.05,z0+.30),(xx,D-.05,BS+.06+.075*(k+1))])
CAB.append((6,[(MX,1.6,P2+1.9),(MX,1.6,P2+.12),(9.1,1.6,P2+.12),(9.1,1.6,BS+.36),(2.50+.085*4,1.6,BS+.36),(2.50+.085*4,1.6,RZ-.02)]))   # va por adentro de la pared: en la foto no se ve, en el dibujo sí
def por_arriba(i,k,ini): xw=O0+.2+.07+.10*k; y=2.2+.12*k; cable(i,ini+[(xw,y,P2-.09-.09*k),(xw,y,2.60-.1*k),(1.80+.0*k,y+.3,2.60-.1*k),(1.98,y+.45,2.60-.1*k),(1.98,y+.45,RZ-.02)][:2]+[(xw,y,2.20-.09*k),(1.94,y+.2,2.20-.09*k)],.16)
por_arriba(6,0,[(4.45,1.9,P2-.05),(4.2,2.2,P2-.09)]); por_arriba(7,1,[(8.45,2.2,P2-.05),(8.2,2.32,P2-.18)])
# ── luz ──
sol((float(A.get('ex',60)),0,float(A.get('gz',-36))),float(A.get('sol',3.1)),1.1); cielo((.90,.945,1.0),float(A.get('cielo',1.0)))
if A.get('ventana','1')=='1':
    d=Vector((0,0,1)); d.rotate(bpy.data.objects['sol'].rotation_euler); neg=principled('neg','000000',1); b1=Vector((0,0,1)).cross(d).normalized(); b2=d.cross(b1).normalized(); ce=Vector((float(A.get('vx',0)),2,float(A.get('vz',5))))+d*46
    def pl(u0,u1,v0,v1): malla('v',[ce+b1*u+b2*v for u,v in ((u0,v0),(u1,v0),(u1,v1),(u0,v1))],[(0,1,2,3)],None,neg,False).visible_camera=False
    g=120; w_,h_=float(A.get('vw',19)),float(A.get('vh',12)); pl(-g,-w_,-g,g); pl(w_,g,-g,g); pl(-w_,w_,h_,g); pl(-w_,w_,-g,-h_)
    for q in (float(A.get('v1',-7)),float(A.get('v2',7))): pl(q-.35,q+.35,-h_,h_)
an=float(A.get('ancho',32)); dist=42; cz=float(A.get('cz',5.0)); cxx=float(A.get('cx',0)); ch=float(A.get('ch',4.3))
cam=camara((cxx,-dist,ch),(cxx,0,ch),36*dist/an,up='Y'); cam.rotation_euler=(math.radians(90),0,0); cam.data.shift_y=(cz-ch)/an
s.render.resolution_x=W; s.render.resolution_y=H; bpy.context.view_layer.update()
P_=lambda p:(lambda q:(q.x*1000,(1-q.y)*1000*H/W))(w2c(s,cam,Vector(p)))
if 'json' in A:
    for o in SIN: o.hide_viewport=True
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); O=cam.matrix_world.translation; oc={}
    CL={}
    def tramo(p,q,cl,tol=.035,paso=5):
        if cl=='x': return
        u,v=P_(p),P_(q); L=math.hypot(u[0]-v[0],u[1]-v[1])
        if L<1.6 or max(u[0],v[0])<-20 or min(u[0],v[0])>1020: return
        a_,b_=0.,1.   # lo que queda fuera del cuadro no se guarda
        if u[0]!=v[0]:
            for lim in (-20,1020):
                t=(lim-u[0])/(v[0]-u[0])
                if 0<t<1:
                    if (lim<0)==(v[0]>u[0]): a_=max(a_,t)
                    else: b_=min(b_,t)
        n=max(2,int(L*(b_-a_)/paso)); ini=None
        for k in range(n+1):
            t=a_+(b_-a_)*k/n; w=Vector(p).lerp(Vector(q),min(max(t,.002),.998)); d=w-O; Ld=d.length; ok,h,*_=s.ray_cast(dg,O,d/Ld,distance=Ld+1); si=(not ok) or (h-O).length>Ld-tol
            if si and ini is None: ini=t if k==0 else a_+(b_-a_)*(k-.5)/n
            if (not si or k==n) and ini is not None:
                fin=t if si else a_+(b_-a_)*(k-.5)/n
                if (fin-ini)*L>1.5: CL.setdefault(cl,set()).add(tuple(round(c,1) for c in (*P_(Vector(p).lerp(Vector(q),ini)),*P_(Vector(p).lerp(Vector(q),fin)))))
                ini=None
    for it in LIN:
        if len(it)==4: p,q,r_,cl=it; tramo(p,q,cl,r_+.06); continue
        if len(it)==5:
            c,r_,eje,_,cl=it; t=np.linspace(0,2*np.pi,25) if eje!='domo' else np.linspace(np.pi,2*np.pi,17); f_={'z':lambda a:(c[0]+r_*math.cos(a),c[1]+r_*math.sin(a),c[2]),'y':lambda a:(c[0]+r_*math.cos(a),c[1],c[2]+r_*math.sin(a)),'domo':lambda a:(c[0]+r_*math.cos(a),c[1],c[2]+r_*math.sin(a))}[eje]
            for a,b in zip(t[:-1],t[1:]): tramo(f_(a),f_(b),cl,r_*2+.1,99)
            continue
        o,cl=it; me=o.data; Mw=o.matrix_world; V=[Mw@v.co for v in me.vertices]; ca={}
        for f in me.polygons:
            for e in f.edge_keys: ca.setdefault(e,[]).append(f.normal.copy())
        for (a,b),ns in ca.items():
            if len(ns)>1 and ns[0].dot(ns[1])>.86: continue
            c2=cl if cl!='t' or (V[a].y<.06 and V[b].y<.06) else 'f'; tramo(V[a],V[b],c2)
    for a,b,r_ in BAL:
        d=np.array(b)-np.array(a); n=np.array([-d[2],0,d[0]]); n=n/np.linalg.norm(n)*r_; q=[tuple(a+n),tuple(b+n),tuple(b-n),tuple(a-n)]
        for k in range(4): tramo(q[k],q[(k+1)%4],'d',99,999)
    R2=lambda L:[[round(c,1) for c in P_(p)] for p in L]
    sil=[R2([(G0-.18,0,0),(G0-.18,0,GA+.16),(O0,0,GA+.16),(O0,0,P2+.62),(O1+.2,0,P2+.62),(O1+.2,0,0)]),R2([(PX-.085,1.5,0),(PX-.085,1.5,6.55),(PX+.085,1.5,6.55),(PX+.085,1.5,0)]),R2([(3.0,2.2,P2+.24),(3.0,2.2,P2+1.02),(4.5,2.2,P2+1.02),(4.5,2.2,P2+.24)])]
    co={'porton':R2([(-6.80,4.45,3.92),(-8.6,1.0,.0),(-3.7,1.0,.0)]),'deposito':R2([(DX,DY,DZ-.20),(DX-2.7,DY,0),(DX+2.35,DY,0)]),'oficina':R2([(8.45,2.2,P2-.18),(2.3,2.2,z0),(8.62,2.2,z0)]),'calle':R2([(PX-.22,1.25,5.18),(-15.6,1.25,0),(PX-1.0,1.25,0)])}
    json.dump({'sil':sil,'conos':co,'alto':1000*H/W,'lineas':{k:sorted(v) for k,v in CL.items()},'cables':[[i,[[round(c,2) for c in P_(p)] for p in c_]] for i,c_ in CAB],'equipos':[[n,i,*[round(c,1) for c in P_(p)]] for n,i,p in EQ]+[['rack',5,*[round(c,1) for c in P_(((R0+R1)/2,RY0,RZ/2))]]]},open(A['json'],'w'),separators=(',',':')); print('json',{k:len(v) for k,v in CL.items()},os.path.getsize(A['json'])//1024,'KB')
if 'mascara' in A:
    def emi(n,v): m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e_=t.nodes.new('ShaderNodeEmission'); e_.inputs[0].default_value=(v,v,v,1); o_=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e_.outputs[0],o_.inputs[0]); return m
    b_,n_=emi('b',1),emi('n',0)
    for o in list(bpy.data.objects):
        if o.type=='MESH': o.data.materials.clear(); o.data.materials.append(n_ if o.name.split('.')[0] in('piso0','cielo') else b_)
        elif o.type=='LIGHT': o.hide_render=True
    cielo((0,0,0),0); sacar(A['mascara'],W,H,16,vista='Raw',denoise=False)
elif A.get('foto','1')=='1': sacar(SAL,W,H,SPP,exp=float(A.get('exp',0)),um=float(A.get('um',.03)))
