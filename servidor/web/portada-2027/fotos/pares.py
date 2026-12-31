"""Las fotos de «lo que instalamos»: misma pared (RAL 7035), misma ventana, y de cada cosa sale su hilo hacia la derecha a media altura (ahí empieza la pantalla).
Uso: python pares.py cual=camara|lector|patchera|escalera|corte|incendio|parlante w=700 h=700 spp=40 sal=x.png"""
import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base import *
from scipy.interpolate import CubicSpline
A=dict(a.split('=') for a in sys.argv[1:]); Q=A.get('cual','camara'); W=int(A.get('w',700)); H=int(A.get('h',700)); SPP=int(A.get('spp',40)); SAL=A.get('sal',f'ref/{Q}.png')
s=limpiar(); rng=np.random.default_rng(11)
# la pared es el plano XY, la cámara mira por -Z; el cuadro mide 10 x 10 con centro en (0,0)
pared=principled('pared','CBD0CC',.55,Specular_IOR_Level=.4); ruido(pared,38,.14,.012,4)
def suelo(z=0): malla('mesa',[(-40,-40,z),(40,-40,z),(40,40,z),(-40,40,z)],[(0,1,2,3)],None,pared,False)
def curva(pts,n=160,ini=None,fin=None):
    P=np.array(pts,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1)**.6)]; bc=((1,np.array(ini,float)) if ini else (2,np.zeros(3)),(1,np.array(fin,float)) if fin else (2,np.zeros(3)))
    return CubicSpline(t,P,bc_type=bc)(np.linspace(0,t[-1],n))
def plast(n,h,ru=.34): m=principled(n,h,ru,Coat_Weight=.25,Coat_Roughness=.18,Subsurface_Weight=.06,Subsurface_Scale=.05); return ruido(m,30,.02,.004,2) and m
def torno(n,perfil,mat,lados=96,ori=None,suave=True):
    """perfil: [(radio, altura)…] que gira alrededor de Z; ori: matriz 4x4 para ponerlo en su lugar"""
    P=np.array(perfil,float); a=np.linspace(0,2*np.pi,lados,endpoint=False); K=len(P)
    V=np.stack([np.outer(P[:,0],np.cos(a)),np.outer(P[:,0],np.sin(a)),np.repeat(P[:,1:2],lados,1)],2).reshape(-1,3)
    F=[(k*lados+j,k*lados+(j+1)%lados,(k+1)*lados+(j+1)%lados,(k+1)*lados+j) for k in range(K-1) for j in range(lados)]
    o=malla(n,V,F,None,mat,suave)
    if suave:
        try: bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32)); o.select_set(False)
        except Exception as e: pass
    if ori is not None: o.matrix_world=ori
    return o
def redondo(r,z0,z1,b,k=6):   # disco con canto redondeado
    t=np.linspace(0,np.pi/2,k); return [(0,z0),(r,z0)]+[(r-b+b*np.cos(q),z1-b+b*np.sin(q)) for q in t]+[(0,z1)]
def rrect(n,cx,cy,w,h,z0,z1,r,mat,b=.04,seg=4,k=10):   # rectángulo de esquinas redondas, con canto matado
    p=[]
    for (sx,sy,a0) in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for q in np.linspace(0,90,k): a=math.radians(a0+q); p.append((cx+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)))
    N=len(p); v=[(x,y,z0) for x,y in p]+[(x,y,z1) for x,y in p]; f=[tuple(range(N))[::-1],tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)]
    o=malla(n,v,f,None,mat,True); m=o.modifiers.new('b','BEVEL'); m.width=b; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(40); m.harden_normals=True; return o
def grampa(x,y,R,ang=0,z=0):   # grampa blanca con su clavo
    m=GR; a=np.linspace(0,np.pi,14); r=R*1.12; g=.07
    v=[];f=[]
    for w in (-.11,.11):
        for q in a: v+=[(w,(r)*np.cos(q),r*np.sin(q)+0),(w,(r+g)*np.cos(q),(r+g)*np.sin(q)+0)]
    n=len(a)*2
    for k in range(len(a)-1):
        i=2*k; f+=[(i,i+2,i+3,i+1),(n+i,n+i+1,n+i+3,n+i+2),(i+1,i+3,n+i+3,n+i+1),(i,n+i,n+i+2,i+2)]
    o=malla('gr',v,f,None,m); o.rotation_euler=(0,0,math.radians(ang)); o.location=(x,y,z+R*.35)
    b=caja('grb',(0,r+g+.07,.10),(.22,.18,.2),m,.03); b.rotation_euler=(0,0,math.radians(ang)); b.location=(x,y,z)
    c=torno('clavo',redondo(.075,.19,.235,.02),METAL,20); c.rotation_euler=(0,0,math.radians(ang)); d=Vector((0,r+g+.075,0)); d.rotate(c.rotation_euler); c.location=(x+d.x,y+d.y,z)
GR=principled('grampa','EEF0EE',.4,Subsurface_Weight=.1,Subsurface_Scale=.04); METAL=principled('metal','C9CCCD',.24,Metallic=1); ACERO=principled('acero','B9BDBF',.32,Metallic=1)
NEGRO=principled('negro','141618',.42,Coat_Weight=.15,Coat_Roughness=.2); GOMA=principled('goma','0D0E0F',.7); VIDRIO=principled('vneg','050607',.06,Coat_Weight=1,Coat_Roughness=.02,Specular_IOR_Level=.6)
BLANCO=principled('blanco','F1F2EF',.36,Coat_Weight=.12,Coat_Roughness=.2,Subsurface_Weight=.05,Subsurface_Scale=.05); ruido(BLANCO,160,.05,.003,2)
R=.115
def hilo(col,pts,ini=None,fin=(1,0,0),r=R): return tubo('h',curva(pts,220,ini,fin),r,plast('h'+col,col),28)
G=dict(sol=2.7,cielo=.95,rot=(52,0,52),vw=4.6,vh=6.2,vx=1.2,vy=-1.0,mm=70,z=26,exp=0,dof=None)
def camara_():
    suelo(); e=Vector((-.35,-.55,1)).normalized(); rot=Vector((0,0,1)).rotation_difference(e).to_matrix().to_4x4(); c=Vector((.55,.15,0)); from mathutils import Matrix as M
    torno('base',redondo(1.95,0,.42,.14,10),BLANCO,128,M.Translation(c)); torno('aro',[(1.62,.40),(1.62,.62),(1.56,.68),(1.40,.70),(1.34,.62),(1.34,.40)],BLANCO,128,M.Translation(c))
    Rb=1.42; ce=c+Vector((0,0,.72)); o=M.Translation(ce)@rot; al=np.linspace(-1.2,1.02,40); pf=[(Rb*math.cos(q),Rb*math.sin(q)) for q in al]; zc=pf[-1][1]; rc=pf[-1][0]
    pf+=[(rc-.03,zc+.012),(rc-.06,zc-.0),(rc-.06,zc-.05)]; torno('bola',pf,BLANCO,128,o)
    # la cara: vidrio negro, lente y luces infrarrojas
    # la bola se corta más abajo: cara grande
    torno('cara',[(0,zc-.03),(rc-.06,zc-.03)],VIDRIO,96,o)
def camara2():
    from mathutils import Matrix as M
    suelo(); e=Vector((-.42,-.50,1)).normalized(); rot=Vector((0,0,1)).rotation_difference(e).to_matrix().to_4x4(); c=Vector((.35,.0,0))
    torno('base',redondo(2.05,0,.46,.16,12),BLANCO,160,M.Translation(c)); torno('junta',[(1.72,.44),(1.72,.50),(1.60,.52),(1.5,.40)],GOMA,128,M.Translation(c))
    Rb=1.62; ce=c+Vector((0,0,.62)); o=M.Translation(ce)@rot; cut=.52; al=np.linspace(-.9,cut,50); pf=[(Rb*math.cos(q),Rb*math.sin(q)) for q in al]; rc,zc=pf[-1]; k=np.linspace(0,np.pi/2,8)[1:]
    pf+=[(rc-.10*math.sin(q)*1.0,zc+.05*(1-math.cos(q))*1.0+.03*math.sin(q)) for q in k]; rr,zz=pf[-1]; pf+=[(rr-.02,zz-.10)]; torno('bola',pf,BLANCO,160,o)
    torno('cara',[(.52,zz-.05),(rr-.02,zz-.05)],VIDRIO,128,o); torno('cara2',[(.52,zz-.05),(.52,zz-.5)],GOMA,96,o)
    # lente
    for r0,r1,z0,z1 in ((.52,.47,-.05,-.02),(.47,.40,-.02,-.10),(.40,.36,-.10,-.10),(.36,.30,-.16,-.22),(.30,.0,-.30,-.42)): torno('l',[(r0,zz+z0),(r1,zz+z1)],NEGRO,96,o)
    vi=bpy.data.materials.new('lente'); vi.use_nodes=True; b=vi.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=lin('120A2A'); b.inputs['Roughness'].default_value=.02; b.inputs['Coat Weight'].default_value=1; b.inputs['Coat Roughness'].default_value=.01; b.inputs['Coat Tint'].default_value=lin('B9A2FF'); b.inputs['Specular IOR Level'].default_value=1
    t=np.linspace(0,1,16); torno('cristal',[(.385*math.sin(q*1.15)/math.sin(1.15),zz-.16+.15*math.cos(q*1.35)) for q in t],vi,96,o)
    led=principled('ir','2A0E12',.15,Coat_Weight=1); aro=principled('aro','2A2D30',.3,Metallic=.6)
    for q in range(6):
        a=math.radians(30+60*q); p=M.Translation((.93*math.cos(a),.93*math.sin(a),zz-.052)); torno('ir',[(.105*math.sin(u*1.57),.05*math.cos(u*1.57)) for u in t],led,32,o@p); torno('iro',[(.105,0),(.13,.012),(.145,0)],aro,32,o@p)
    lz=bpy.data.materials.new('luz'); lz.use_nodes=True; b=lz.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin('FF3B2F'); b.inputs['Emission Strength'].default_value=9; torno('estado',[(0,.012),(.035,.0)],lz,24,o@M.Translation((0,-.70,zz-.05)))
    # prensacable y el hilo rojo, con su rulo de goteo y sus grampas
    pc=principled('prensa','2B2E31',.45); a=math.radians(-38); d=Vector((math.cos(a),math.sin(a),0)); q=c+d*2.02; o2=M.Translation(q+Vector((0,0,.22)))@Vector((0,0,1)).rotation_difference(d).to_matrix().to_4x4(); torno('pr',[(0,-.1),(.21,-.1),(.21,.10),(.18,.13),(.18,.26),(.155,.30),(.12,.30)],pc,6*8,o2)
    p0=q+d*.2; hilo('E5383B',[(p0.x,p0.y,.22),(p0.x+.42,p0.y-.52,.16),(3.05,-1.95,R),(3.62,-1.05,R),(4.35,-.10,R),(5.0,0,R),(6.4,0,R)],(d.x*1.5,d.y*1.5,-.05))
    grampa(3.42,-1.36,R,62-90+90); grampa(4.62,-.03,R,8)
def lector():
    suelo(); hoja=principled('hoja','B4BBB8',.45); ruido(hoja,60,.08,.01,3)
    # puerta: hoja, marco y manija de acero
    caja('hoja',(-6.35,0,.16),(8.62,24,.32),hoja,.03); caja('marco',(-1.62,0,.26),(.62,24,.52),principled('marco','A3AAA7',.42),.04); caja('burlete',(-1.985,0,.16),(.07,24,.30),principled('burl','8A918E',.7),.02)
    from mathutils import Matrix as M
    p=Vector((-3.35,-.55,.32)); torno('roseta',redondo(.62,0,.13,.05),ACERO,96,M.Translation(p)); torno('cuello',[(.2,.1),(.2,.75)],ACERO,64,M.Translation(p)); 
    tubo('manija',curva([(p.x,p.y,1.02),(p.x-.4,p.y,1.10),(p.x-1.3,p.y,1.12),(p.x-2.35,p.y,1.10)],60),.2,ACERO,40); torno('cu2',[(0,.86),(.2,.86)],ACERO,64,M.Translation(p))
    torno('bocallave',redondo(.42,0,.10,.04),ACERO,96,M.Translation(Vector((-3.35,-2.35,.32)))); torno('cil',redondo(.2,.08,.17,.03),METAL,64,M.Translation(Vector((-3.35,-2.35,.32)))); caja('ranura',(-3.35,-2.35,.49),(.05,.2,.02),GOMA,.005)
    # lector
    cx,cy=1.35,.85; rrect('cuerpo',cx,cy,1.95,3.5,0,.42,.34,NEGRO,.09,6); rrect('vidrio',cx,cy,1.77,3.32,.38,.445,.27,VIDRIO,.02,3)
    lz=bpy.data.materials.new('luz'); lz.use_nodes=True; b=lz.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin('9D7CFF'); b.inputs['Emission Strength'].default_value=5.5
    tubo('arco',[(cx+.50*math.cos(a),cy+.62+.50*math.sin(a),.447) for a in np.linspace(math.radians(-245),math.radians(65),90)],.022,lz,10)
    gr=principled('grafico','DfE3E1',.5)
    for k,r in enumerate((.12,.24,.36)): tubo('onda',[(cx-.10+r*math.cos(a),cy-.72+r*math.sin(a),.4465) for a in np.linspace(math.radians(-42),math.radians(42),24)],.013,gr,8)
    rrect('tarjeta',cx-.26,cy-.72,.22,.34,.44,.447,.04,gr,.002,1)
    hilo('1E2124',[(cx+.55,cy-1.72,.2),(cx+.62,cy-2.35,.16),(2.55,-1.75,R),(3.15,-.75,R),(3.85,-.08,R),(4.7,0,R),(6.4,0,R)],(.05,-1.4,-.05))
    grampa(2.86,-1.28,R,62); grampa(4.45,-.02,R,2)
def patchera():
    from mathutils import Matrix as M
    G.update(vw=6.0,vh=6.6,vx=1.0,vy=.4,z=30,anc=13.8,dx=.5); suelo(); Z=.42
    pn=principled('panel','191B1E',.48,Specular_IOR_Level=.5); ruido(pn,70,.10,.01,3); py=1.15; alto=2.75; paso=.94; n=12; x0=-paso*(n-1)/2; bw,bh=.60,.54; yb=py-.12; X=7.2
    def tira(x0_,x1,y0,y1): caja('p',((x0_+x1)/2,(y0+y1)/2,Z-.10),(x1-x0_,y1-y0,.20),pn,.012,2)
    xs=[x0+i*paso for i in range(n)]
    caja('lomo',(0,py,Z*.5-.10),(2*X,alto,Z-.2),pn,.0); tira(-X,X,yb+bh/2,py+alto/2); tira(-X,X,py-alto/2,yb-bh/2); prev=-X
    for x in xs+[None]: tira(prev,(x-bw/2) if x is not None else X,yb-bh/2,yb+bh/2); prev=x+bw/2 if x is not None else 0
    for sx in (-1,1):   # tornillos con su arandela
        for yy in (py+.85,py-.85): torno('ar',redondo(.21,Z,Z+.04,.015),METAL,40,M.Translation((sx*6.45,yy,0))); torno('to',redondo(.15,Z+.03,Z+.13,.05),ACERO,40,M.Translation((sx*6.45,yy,0))); caja('cr',(sx*6.45,yy,Z+.13),(.17,.035,.02),GOMA,.004); caja('cr',(sx*6.45,yy,Z+.13),(.035,.17,.02),GOMA,.004)
    ft=bpy.data.fonts.load(os.path.abspath('render/rec-mono.ttf')); tin=principled('tinta','17191B',.6); et=principled('etiq','F1F3F0',.6); hu=principled('hueco','060708',.9)
    trans=principled('ficha','DDE6EA',.12,Transmission_Weight=.7,IOR=1.5); r=.135
    for i,x in enumerate(xs):
        caja('et',(x,yb+.73,Z+.012),(.70,.30,.02),et,.008); c=bpy.data.curves.new('n','FONT'); c.body=f'{i+1:02d}'; c.font=ft; c.size=.26; c.align_x='CENTER'; c.align_y='CENTER'; o=bpy.data.objects.new('n',c); o.location=(x,yb+.725,Z+.024); s.collection.objects.link(o); c.materials.append(tin)
        malla('hueco',[(x-bw/2,yb-bh/2,Z-.19),(x+bw/2,yb-bh/2,Z-.19),(x+bw/2,yb+bh/2,Z-.19),(x-bw/2,yb+bh/2,Z-.19)],[(0,1,2,3)],None,hu,False)
        lz=bpy.data.materials.new('l'); lz.use_nodes=True; b=lz.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin('35E07A' if i!=8 else 'FFB020'); b.inputs['Emission Strength'].default_value=7; rrect('led',x,yb-.52,.15,.06,Z,Z+.012,.02,lz,.004,1)
        col=HILOS[i] if i!=7 else '1E2124'; m=plast(f'c{i}',col,.4)
        caja('rj',(x,yb,Z+.05),(.50,.42,.60),trans,.03,3); caja('traba',(x,yb+.235,Z+.16),(.17,.05,.46),trans,.015,2)
        torno('cap',[(0,.26),(.235,.26),(.255,.31),(.235,.60),(.185,.92),(.145,1.02),(0,1.02)],m,40,M.Translation((x,yb,Z)))
        dz=Z+1.62+.09*math.sin(i*1.9); cae=(x*.90)+.03*math.sin(i*2.3)
        if i==2: tubo(f'h{i}',curva([(x,yb,Z+.9),(x+.03,yb-.20,Z+1.5),(x+.30,yb-.98,Z+1.75),(x+1.25,yb-1.12,Z+1.95),(1.0,-.03,Z+2.0),(3.0,0,Z+1.95),(7.6,0,Z+1.8)],240,(0,0,1.6),(1,0,0)),r,m,30)
        else: tubo(f'h{i}',curva([(x,yb,Z+.9),(x,yb-.26,dz-.22),(x+(cae-x)*.35,yb-1.0,dz-.1),(cae,-2.6,.62),(cae*.985,-4.2,.40),(cae*.985,-8.5,.40)],220,(0,0,1.7),(0,-1,0)),r,m,30)
    caja('peine',(-.0,-3.35,.13),(xs[-1]*2*.90+.9,.30,.26),NEGRO,.05,4)   # peine: ordena la caída
    for i,x in enumerate(xs):
        cae=x*.985*.90; 
        if i!=2: tubo('puente',[(cae+.20*math.cos(q),-3.35,.40+.20*math.sin(q)) for q in np.linspace(0,np.pi,16)],.045,NEGRO,10)
def escalera():
    from mathutils import Matrix as M
    G.update(rot=(50,0,58),vw=5.4,vh=7.4,vx=.4,vy=0,sol=2.9); suelo()
    al=principled('aluminio','D6D9DA',.30,Metallic=1); ruido(al,22,.05,.01,3,(.24,.42)); tapa=principled('tapa','E07A2C',.5)
    # apoyada en la pared: arriba toca, abajo se separa
    y0,y1=-9,3.7; f=lambda y: .25+(y1-y)*.17; xl,xr=.55,3.10
    for sx,x in ((1,xl),(-1,xr)):
        for d,w,gz in ((0,.12,.56),):   # perfil en C
            v=[];F=[]
            sec=[(-.09,-.30),(.09,-.30),(.09,-.22),(-.02,-.22),(-.02,.22),(.09,.22),(.09,.30),(-.09,.30)]
            for y in (y0,y1): v+=[(x+sx*a,y,f(y)+b_) for a,b_ in sec]
            n=len(sec); F=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))]; o=malla('riel',v,F,None,al,True); m=o.modifiers.new('b','BEVEL'); m.width=.012; m.segments=2; m.harden_normals=True
        rrect('tp',x,y1+.02,.30,.20,f(y1)-.36,f(y1)+.36,.05,tapa,.03,3)
    k=0; y=y1-.95
    while y>y0:
        z=f(y); tubo('esc',[(xl,y,z),(xr,y,z)],.135,al,28); 
        for x in (xl+.03,xr-.03): tubo('ext',[(x-.02,y,z),(x+.02,y,z)],.185,al,28)
        y-=1.28; k+=1
    # el rollo naranja colgado de un escalón
    yc=y1-.95; zc=f(yc)+.42; m=plast('rollo',HILOS[1],.36); r=.098
    P=[]; vueltas=9; cx=1.82
    for q in np.linspace(0,vueltas*2*np.pi,vueltas*64):
        v=q/(2*np.pi); ra=1.02+.085*math.sin(v*2.1+.4)+.05*math.sin(v*5.3); ce=yc+.13-ra*1.12; P.append((cx+ra*math.sin(q)*(.93+.03*math.sin(v*3.)),ce+ra*1.12*math.cos(q),zc+.20*math.sin(v*1.7)+.05*math.cos(v*4.1)+.10))
    P=np.array(P); fin=curva([P[-1],P[-1]+np.array([.9,.02,-.1]),(3.55,.42,.40),(4.15,.04,R),(4.8,0,R),(6.4,0,R)],160,(1,0,0),(1,0,0)); tubo('rollo',np.r_[P[:-1],fin],r,m,24)
    for a in (2.2,): 
        ce=P[len(P)//2]; ve=principled('precinto','1A1C1E',.5)
    grampa(4.62,.0,R,2)
def corte():
    from mathutils import Matrix as M
    G.update(vw=6.0,vh=6.0,vx=.6,vy=-.4,mm=80,z=30,sol=2.6); r_=4.02
    ch=pared
    # chapa con pasacable de goma y la punta del cable hacia nosotros
    a=np.linspace(0,2*np.pi,160,endpoint=False); V=[(r_*1.10*math.cos(q),r_*1.10*math.sin(q),0) for q in a]+[(40*math.cos(q)*1.5,40*math.sin(q)*1.5,0) for q in a]; malla('mesa',V,[(i,160+i,160+(i+1)%160,(i+1)%160) for i in range(160)],None,ch,False)
    t=np.linspace(-np.pi/2,np.pi,16); torno('goma',[(r_*1.05+.17*math.cos(q),.10+.20*math.sin(q)) for q in t]+[(r_*.98,-.6)],GOMA,160)
    RV=3.72; TV=.50; zt=.95; k=np.linspace(0,np.pi/2,8); ne=principled('vaina','121416',.42,Coat_Weight=.1,Coat_Roughness=.3); ruido(ne,8,.05,.01,3)
    torno('vaina',[(RV,-3),(RV,zt-.06)]+[(RV-.06+.06*math.cos(q),zt-.06+.06*math.sin(q)) for q in k]+[(RV-.075,zt)],ne,200)
    co=principled('cortev','1E2022',.68); ruido(co,30,.25,.01,4); torno('cara',[(RV-.075,zt),(RV-TV+.03,zt),(RV-TV,zt-.03),(RV-TV,-3)],co,200,None,False)
    torno('fondo',[(0,-.55),(RV-TV,-.55)],GOMA,64)
    Rh=.70; pos=[(2.42*math.cos(math.radians(90-40*i)),2.42*math.sin(math.radians(90-40*i))) for i in range(9)]+[(.86*math.cos(math.radians(90-120*i)),.86*math.sin(math.radians(90-120*i))) for i in range(3)]
    import json; G.update(dx=0,dy=-1.15,anc=12.8); json.dump({'an':12.8,'dx':0,'dy':-1.15,'r':RV,'hilos':[[round(x,3),round(y,3)] for x,y in pos],'rh':Rh},open('render/corte.json','w'))
    vid=principled('nucleo','E9F2F6',.08,Coat_Weight=1); 
    for i,(x,y) in enumerate(pos):
        m=plast(f's{i}',HILOS[i] if i!=7 else '24272A',.42); z=zt+.05+.10*rng.random(); torno('hilo',[(Rh,-3),(Rh,z-.05)]+[(Rh-.05+.05*math.cos(q),z-.05+.05*math.sin(q)) for q in k]+[(.17,z),(.17,z-.05)],m,96,M.Translation((x,y,0)))
        gris=principled('rev','C9D3D8',.18,Transmission_Weight=.3); torno('rev',[(.17,z-.012),(.055,z-.012)],gris,64,M.Translation((x,y,0))); torno('nuc',[(.055,z-.010),(0,z-.010)],vid,48,M.Translation((x,y,0)))
    # aramida alrededor, vista de punta
    VV=[];FF=[];k0=0; ar=principled('aramida','F0C95E',.5,Sheen_Weight=.4)
    for q in range(5200):
        for _ in range(20):
            rr=(RV-TV-.06)*math.sqrt(rng.random()); a_=rng.random()*2*np.pi; x,y=rr*math.cos(a_),rr*math.sin(a_)
            if all((x-px)**2+(y-py)**2>(Rh+.03)**2 for px,py in pos): break
        else: continue
        z=zt-.28+.34*rng.random(); dx,dy=rng.normal(0,.10,2); r=.016+.008*rng.random()
        for j in range(4):
            w=j*np.pi/2; VV+=[(x-dx+r*math.cos(w),y-dy+r*math.sin(w),-.5),(x+r*math.cos(w),y+r*math.sin(w),z)]
        for j in range(4): j2=(j+1)%4; FF.append((k0+2*j,k0+2*j2,k0+2*j2+1,k0+2*j+1))
        FF.append((k0+1,k0+3,k0+5,k0+7)); k0+=8
    malla('aramida',VV,FF,None,ar)
def incendio():
    """detector de humo puntual y pulsador manual: formas genéricas, sin copiar ninguna marca"""
    from mathutils import Matrix as M
    suelo(); c=Vector((.1,.35,0)); hu=principled('hueco','0B0C0D',.9)
    torno('base',redondo(2.25,0,.36,.12,10),BLANCO,160,M.Translation(c)); torno('junta',[(1.98,.34),(1.98,.44),(1.80,.44)],hu,128,M.Translation(c))
    k=np.linspace(0,np.pi/2,10); torno('falda',[(1.86,.42)]+[(1.86-.16+.16*math.cos(q),.70+.16*math.sin(q)) for q in k]+[(1.34,.90),(1.34,.80)],BLANCO,160,M.Translation(c))
    torno('camara',[(1.30,.60),(1.30,1.72)],hu,128,M.Translation(c)); n=30
    for i in range(n):   # las aletas por donde entra el humo
        a=2*np.pi*i/n; o=caja('al',(0,0,0),(.12,.075,.94),BLANCO,.02,2); o.matrix_world=M.Translation(c+Vector((1.34*math.cos(a),1.34*math.sin(a),1.29)))@M.Rotation(a,4,'Z')
    torno('tapa',[(1.0,1.70),(1.44,1.72)]+[(1.44-.13+.13*math.cos(q),1.76+.13*math.sin(q)) for q in k]+[(.9,1.97),(.4,2.02),(0,2.03)],BLANCO,160,M.Translation(c))
    torno('sensor',[(0,2.02),(.16,2.02),(.15,2.10),(.09,2.16),(0,2.17)],VIDRIO,48,M.Translation(c))
    lz=bpy.data.materials.new('luz'); lz.use_nodes=True; b=lz.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin('FF3B2F'); b.inputs['Emission Strength'].default_value=9
    torno('led',[(0,.075),(.05,.055),(.075,0)],lz,32,M.Translation(c+Vector((1.58*math.cos(-1.05),1.58*math.sin(-1.05),.885))))
    e=Vector((-.40,-.46,1)).normalized(); rot=Vector((0,0,1)).rotation_difference(e).to_matrix().to_4x4()
    for o in list(bpy.data.objects):
        if o.name.split('.')[0] in ('falda','camara','al','tapa','sensor','led'): o.matrix_world=M.Translation(c+Vector((0,0,.45)))@rot@M.Translation(-c-Vector((0,0,.45)))@o.matrix_world
    torno('cuello',[(1.80,.1),(1.80,.75)],hu,96,M.Translation(c))
    d=Vector((math.cos(-.72),math.sin(-.72),0)); q=c+d*2.2; hilo('E5383B',[(q.x,q.y,.18),(q.x+.45,q.y-.42,R),(3.05,-1.5,R),(3.65,-.75,R),(4.4,-.06,R),(5.0,0,R),(6.4,0,R)],(d.x*1.5,d.y*1.5,-.05)); grampa(3.40,-1.10,R,48); grampa(4.72,-.02,R,4)
def parlante():
    """parlante de techo o pared, de rejilla redonda"""
    from mathutils import Matrix as M
    suelo(); c=Vector((.0,.25,0)); hu=principled('hueco','101214',.85); k=np.linspace(0,np.pi/2,12)
    torno('aro',[(2.55,0)]+[(2.55-.20+.20*math.cos(q),.12+.20*math.sin(q)) for q in k]+[(2.22,.32),(2.16,.26),(2.16,.05)],BLANCO,200,M.Translation(c))
    torno('fondo',[(0,.03),(2.2,.03)],hu,96,M.Translation(c))
    # rejilla: chapa calada, hecha con aritos entre agujeros
    import bmesh
    bm=bmesh.new(); p=.176; ra=.057; L=8
    for i in range(-14,15):
        for j in range(-16,17):
            x=p*(i+.5*(j%2)); y=p*.866*j
            if x*x+y*y>2.12**2: continue
            h=[bm.verts.new((x+p/math.sqrt(3)*math.cos(math.radians(30+60*q)),y+p/math.sqrt(3)*math.sin(math.radians(30+60*q)),.24-.022*(x*x+y*y)/4.5)) for q in range(6)]
            r=[bm.verts.new((x+ra*math.cos(math.radians(30+60*q)),y+ra*math.sin(math.radians(30+60*q)),.24-.022*(x*x+y*y)/4.5)) for q in range(6)]
            for q in range(6): bm.faces.new((h[q],h[(q+1)%6],r[(q+1)%6],r[q]))
    m=bpy.data.meshes.new('rej'); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.002); bm.to_mesh(m); o=bpy.data.objects.new('rej',m); o.location=c; bpy.context.scene.collection.objects.link(o); m.materials.append(BLANCO)
    mo=o.modifiers.new('g','SOLIDIFY'); mo.thickness=.035
    d=Vector((math.cos(-.62),math.sin(-.62),0)); q=c+d*2.5; hilo('19C6C1',[(q.x,q.y,.12),(q.x+.42,q.y-.36,R),(3.1,-1.5,R),(3.68,-.78,R),(4.4,-.06,R),(5.0,0,R),(6.4,0,R)],(d.x*1.5,d.y*1.5,0)); grampa(3.43,-1.12,R,48); grampa(4.72,-.02,R,4)
{'camara':camara2,'incendio':incendio,'parlante':parlante,'lector':lector,'patchera':patchera,'escalera':escalera,'corte':corte}[Q]()
for k in G:
    if k in A: G[k]=float(A[k])
sol(G['rot'],G['sol'],1.5); cielo((.89,.94,1.0),G['cielo'])
z=G['z']; anc=float(A.get('ancho',G.get('anc',10))); dx_,dy_=G.get('dx',0),G.get('dy',0); mm=36*z/anc if W>=H else 36*z/anc*H/W; camara((-dx_,-dy_,z),(-dx_,-dy_,0),mm)
d=Vector((0,0,1)); d.rotate(bpy.data.objects['sol'].rotation_euler); neg=principled('neg','000000',1); b1=Vector((0,1,0)).cross(d).normalized(); b2=d.cross(b1).normalized(); ce=Vector((G['vx'],G['vy'],0))+d*32
def pl(u0,u1,v0,v1): malla('v',[ce+b1*u+b2*v for u,v in ((u0,v0),(u1,v0),(u1,v1),(u0,v1))],[(0,1,2,3)],None,neg,False).visible_camera=False
g=40; w_,h_=G['vw'],G['vh']; pl(-g,-w_,-g,g); pl(w_,g,-g,g); pl(-w_,w_,h_,g); pl(-w_,w_,-g,-h_)
if A.get('barra','1')=='1': pl(-.22,.22,-h_,h_)
sacar(SAL,W,H,SPP,exp=G['exp'])
