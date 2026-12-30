import sys, os, json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base import *
from PIL import Image, ImageDraw, ImageFont
from bpy_extras.object_utils import world_to_camera_view as w2c
A=dict(a.split('=') for a in sys.argv[1:]); W=int(A.get('w',960)); H=int(A.get('h',540)); SPP=int(A.get('spp',40)); SAL=A.get('sal','ref/cable.png'); CAPA=A.get('capa','')
D=np.load('render/hilos.npz'); h=D['h']; J=D['J']; DJ=D['DJ']; PX=float(D['PX']); yf=D['yf']; R=float(D['R']); rng=np.random.default_rng(3)
s=limpiar()
# mesa: chapa pintada RAL 7035, el gris de los racks
mesa=principled('chapa','CBD0CC',.5,Specular_IOR_Level=.45); ruido(mesa,55,.10,.012,3)
malla('mesa',[(-30,-30,0),(30,-30,0),(30,30,0),(-30,30,0)],[(0,1,2,3)],None,mesa,False)
# hilos
for i in range(12):
    m=principled(f'h{i}',HILOS[i],.34,Coat_Weight=.25,Coat_Roughness=.18,Subsurface_Weight=.06,Subsurface_Scale=.05); ruido(m,30,.02,.004,2)
    tubo(f'hilo{i}',h[i],R,m,24)
# vaina
RV=.56; TV=.085; n=np.array([-DJ[1],DJ[0]]); 
t=np.linspace(0,1,90); L=8.; 
def eje(q):   # hacia atrás desde la punta, con una curva suave
    d=q*L; a=np.radians(7)-.030*d-.0035*d*d; return a
ds=L/89; pts=[np.array([*J,RV])]; 
for k in range(1,90):
    a=eje(t[k]); pts.append(pts[-1]-np.array([np.cos(a),np.sin(a),0])*ds)
V=np.array(pts[::-1])
HT=int(8192/L*2*np.pi*RV); imt=Image.new('L',(8192,HT),0); g=ImageDraw.Draw(imt); f=ImageFont.truetype('render/rec-mono.ttf',205); E=8192/L
txt=''; y=512-256   # arriba del tubo: v=.25 → en la imagen (v hacia arriba) 1-.25
fin=8192
for k,(x,m) in enumerate(((8192-7.2*E,'12 FO  G.652.D  2027   0011 m   UNITY TECH  12 FO'),)): g.text((x,HT*.25-118),txt+m,font=f,fill=235)
imt=imt.transpose(Image.FLIP_TOP_BOTTOM) if 0 else imt
os.makedirs('render/tmp',exist_ok=True); imt.save('render/tmp/leyenda.png')
mv=principled('vaina','101113',.42,Specular_IOR_Level=.5,Coat_Weight=.1,Coat_Roughness=.3); nt=mv.node_tree; ruido(mv,26,.05,.01,3,(.36,.52))
uv=nt.nodes.new('ShaderNodeUVMap'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/L,-1,1); mp.inputs['Location'].default_value=(0,1,0)
im=nt.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(os.path.abspath('render/tmp/leyenda.png')); im.image.colorspace_settings.name='Non-Color'; nt.links.new(uv.outputs[0],mp.inputs[0]); nt.links.new(mp.outputs[0],im.inputs[0])
ds2=nt.nodes.new('ShaderNodeTexNoise'); ds2.inputs['Scale'].default_value=60; co=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'],ds2.inputs['Vector'])
gs=nt.nodes.new('ShaderNodeMapRange'); gs.inputs['From Min'].default_value=.36; gs.inputs['From Max'].default_value=.46; nt.links.new(ds2.outputs[0],gs.inputs['Value'])
mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; nt.links.new(im.outputs[0],mu.inputs[0]); nt.links.new(gs.outputs[0],mu.inputs[1])
mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; b=nt.nodes['Principled BSDF']; nt.links.new(mu.outputs[0],mx.inputs[0]); mx.inputs[6].default_value=lin('101113'); mx.inputs[7].default_value=lin('E9ECEA'); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
tubo('vaina',V,RV,mv,72,False,True)
_,T,S,U=marcos(V); e=V[-1]; ts,ss,us=T[-1],S[-1],U[-1]; a=np.linspace(0,2*np.pi,96,endpoint=False); cr=np.c_[np.cos(a),np.sin(a)]
on=(rng.random(96)-.5)*.018; on=(on+np.roll(on,1)+np.roll(on,-1))/3
an=lambda r,d:(e+r*(cr[:,:1]*ss+cr[:,1:]*us)+d[:,None]*ts)
ve=np.r_[an(RV,on),an(RV-TV*.5,on+.012),an(RV-TV,on),an(RV-TV,on-1.2)]; F=[(k*96+j,k*96+(j+1)%96,(k+1)*96+(j+1)%96,(k+1)*96+j) for k in range(3) for j in range(96)]
corte=principled('corte','1B1C1E',.62); malla('corte',ve,[q[::-1] for q in F],None,corte)
vi=np.r_[an(RV,on),an(RV,on*0-.02)]; malla('labio',vi,[(j,(j+1)%96,96+(j+1)%96,96+j) for j in range(96)],None,corte)
fo=an(RV-TV,on*0-.55); malla('fondo',fo,[tuple(range(96))],None,principled('f','050505',.9))
# aramida: el hilado amarillo que protege los hilos
VV=[];FF=[];k0=0
for q in range(1900):
    an0=rng.random()*2*np.pi; r0=(RV-TV)*(.72+.26*rng.random()); p=e+r0*(np.cos(an0)*ss+np.sin(an0)*us)-ts*.4; L1=.16+.30*rng.random()+(.55*rng.random()**3); K=20
    out=np.cos(an0)*ss+np.sin(an0)*us; v=ts*1.0+out*(.10+.55*rng.random()**2); v=v+rng.normal(0,.09,3); cu=rng.normal(0,1.5,3); P=[p]; 
    for k in range(K-1):
        st=(.4+L1)/(K-1); d=v/np.linalg.norm(v); P.append(P[-1]+d*st); v=d+cu*st*(k/K)*1.3+np.array([0,0,-.9])*st*(k/K); 
        if P[-1][2]<.012: P[-1][2]=.012; v[2]=max(v[2],0)
    _,_,S1,U1=marcos(P); P=np.array(P); rr=.0036
    for k in range(K):
        for j in range(3): w=2*np.pi*j/3; VV.append(P[k]+rr*(np.cos(w)*S1[k]+np.sin(w)*U1[k]))
    for k in range(K-1):
        for j in range(3): FF.append((k0+k*3+j,k0+(k+1)*3+j,k0+(k+1)*3+(j+1)%3,k0+k*3+(j+1)%3))
    k0+=K*3
malla('aramida',VV,FF,None,principled('aramida','F2CF6B',.5,Sheen_Weight=.4,Subsurface_Weight=.2,Subsurface_Scale=.02))
# peine naranja: ordena los hilos del 1 al 12
mp_=principled('peine','F07A22',.38,Coat_Weight=.15,Coat_Roughness=.25,Subsurface_Weight=.05,Subsurface_Scale=.05); ruido(mp_,120,.05,.004,2)
an_=.34; alto=.36; ys=[yf[0]+.155]+[(yf[i]+yf[i+1])/2 for i in range(11)]+[yf[11]-.155]; dw=.31-2*R*1.05
for k,y in enumerate(ys):
    ex=.30 if k in (0,12) else 0; c=y+(ex/2 if k==0 else -ex/2 if k==12 else 0); caja(f'd{k}',(PX,c,alto/2),(an_,dw+ex,alto),mp_,.026,4)
caja('base',(PX,(ys[0]+ys[-1])/2,.0),(an_+.0,ys[0]-ys[-1]+.6,.03),mp_,.006,2)
ft=bpy.data.fonts.load(os.path.abspath('render/rec-mono.ttf')); mt=principled('num','F6F4EE',.5)
for t_,y in (('1',ys[0]+.165),('12',ys[-1]-.165)):
    c=bpy.data.curves.new('n','FONT'); c.body=t_; c.font=ft; c.size=.2; c.align_x='CENTER'; c.align_y='CENTER'; c.extrude=.002; o=bpy.data.objects.new('n',c); o.location=(PX,y,alto+.001); s.collection.objects.link(o); c.materials.append(mt)
# luz: sol de mañana por una ventana y cielo suave
sol((52,0,-128+180+float(A.get('giro',0))),float(A.get('sol',2.7)),1.5)
cielo((.89,.94,1.0),float(A.get('cielo',.95)))
CAMZ=60; ANCHO=float(A.get('ancho',17.2)); camara((float(A.get('cx',0)),float(A.get('cy',.42)),CAMZ),(float(A.get('cx',0)),float(A.get('cy',.42)),0),36*CAMZ/ANCHO)
if A.get('ventana','1')=='1':   # el marco de la ventana, fuera de cuadro, recorta el sol
    d=Vector((0,0,1)); d.rotate(bpy.data.objects['sol'].rotation_euler); neg=principled('neg','000000',1)
    b1=Vector((0,1,0)).cross(d).normalized(); b2=d.cross(b1).normalized(); ce=Vector((float(A.get('vx',-1.5)),float(A.get('vy',.8)),0))+d*30
    def pl(u0,u1,v0,v1): malla('v',[ce+b1*u+b2*v for u,v in ((u0,v0),(u1,v0),(u1,v1),(u0,v1))],[(0,1,2,3)],None,neg,False).visible_camera=False
    G=40; w_,h_=float(A.get('vw',5.4)),float(A.get('vh',4.4)); mu_=.32
    pl(-G,-w_,-G,G); pl(w_,G,-G,G); pl(-w_,w_,h_,G); pl(-w_,w_,-G,-h_); pl(-mu_,mu_,-h_,h_)
s.render.resolution_x=W; s.render.resolution_y=H; bpy.context.view_layer.update()
if 'json' in A:   # los mismos hilos, en coordenadas de la foto (0 a 1000 de ancho): la capa digital calza al píxel
    ca=s.camera; O=[]; asp=H/W
    for i in range(12):
        q=[w2c(s,ca,Vector(p)) for p in h[i]]; O.append([[round(a.x*1000,1),round((1-a.y)*1000*asp,1)] for a in q])
    va=[[ [round(q.x*1000,1),round((1-q.y)*1000*asp,1)] for q in (w2c(s,ca,Vector((*(np.array(V[k][:2])+sg*RV*np.array([-T[k][1],T[k][0]])),RV))) for k in range(0,90,8)) ] + [[round(z_.x*1000,1),round((1-z_.y)*1000*asp,1)] for z_ in [w2c(s,ca,Vector((*(np.array(V[-1][:2])+sg*RV*np.array([-T[-1][1],T[-1][0]])),RV)))]] for sg in (1,-1)]
    json.dump({'vaina':va,'ancho':1000,'alto':round(1000*asp,1),'hilos':O,'peine':round(w2c(s,ca,Vector((PX,0,0))).x*1000,1),'grosor':round((w2c(s,ca,Vector((R*2,0,0))).x-w2c(s,ca,Vector((0,0,0))).x)*1000,2)},open(A['json'],'w'),separators=(',',':')); print('json')
if 'mascara' in A:
    def emi(n,v):
        m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e_=t.nodes.new('ShaderNodeEmission'); e_.inputs[0].default_value=(v,v,v,1); o_=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e_.outputs[0],o_.inputs[0]); return m
    b_,n_=emi('b',1),emi('n',0)
    for o in list(bpy.data.objects):
        if o.type in('MESH','FONT'):
            if o.name.startswith('v') and o.name!='vaina': bpy.data.objects.remove(o); continue
            o.data.materials.clear(); o.data.materials.append(n_ if o.name=='mesa' else b_)
        elif o.type=='LIGHT': o.hide_render=True
    cielo((0,0,0),0); sacar(A['mascara'],W,H,24,vista='Raw',denoise=False)
elif A.get('foto','1')=='1': sacar(SAL,W,H,SPP,exp=float(A.get('exp',0)))
