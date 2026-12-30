"""Piezas comunes para las fotos: tubos, materiales, luz y salida. Todo se arma por código; nada de modelos ajenos."""
import bpy, numpy as np, math, os
from mathutils import Vector
HILOS=['0B5FFF','FF7A1A','18A957','7A4A2C','8D979F','F4F5F2','E5383B','17191B','F7C600','7A4FE0','F58FB6','19C6C1']
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple((v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in c)+(1,)
def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.world=bpy.data.worlds.new('w'); return s
def malla(n,v,f,uv=None,mat=None,suave=True):
    m=bpy.data.meshes.new(n); m.from_pydata([tuple(p) for p in v],[],[tuple(q) for q in f]); 
    if uv is not None:
        l=m.uv_layers.new(name='UV'); l.data.foreach_set('uv',np.asarray(uv,'f').ravel())
    if suave: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    m.update(); o=bpy.data.objects.new(n,m); bpy.context.scene.collection.objects.link(o)
    if mat: m.materials.append(mat)
    return o
def marcos(P):
    P=np.asarray(P,float); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]
    up=np.array([0,0,1.]); S=np.cross(up,T); n=np.linalg.norm(S,axis=1); 
    S=np.where(n[:,None]>1e-3,S/np.maximum(n,1e-6)[:,None],np.array([0,1.,0])); U=np.cross(T,S); return P,T,S,U
def tubo(n,P,r,mat,lados=20,tapa=True,uv=False):
    P,T,S,U=marcos(P); K=len(P); r=np.broadcast_to(r,(K,)); a=np.linspace(0,2*np.pi,lados,endpoint=False)
    V=(P[:,None]+r[:,None,None]*(np.cos(a)[None,:,None]*S[:,None]+np.sin(a)[None,:,None]*U[:,None])).reshape(-1,3); F=[]; Uv=[]
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    for k in range(K-1):
        for j in range(lados):
            j2=(j+1)%lados; F.append((k*lados+j,(k+1)*lados+j,(k+1)*lados+j2,k*lados+j2))
            if uv: 
                v0,v1=j/lados,(j+1)/lados; Uv+=[(s[k],v0),(s[k+1],v0),(s[k+1],v1),(s[k],v1)]
    if tapa and not uv: F+=[tuple(range(lados)),tuple(range((K-1)*lados,K*lados))[::-1]]
    return malla(n,V,F,Uv if uv else None,mat)
def caja(n,c,t,mat,b=.01,seg=3):
    x,y,z=c; a,d,h=[q/2 for q in t]; v=[(x+i*a,y+j*d,z+k*h) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    o=malla(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],None,mat,True)
    if b: m=o.modifiers.new('b','BEVEL'); m.width=b; m.segments=seg; m.limit_method='ANGLE'; m.harden_normals=True
    return o
def principled(n,col,ru=.4,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value=lin(col) if isinstance(col,str) else col; b.inputs['Roughness'].default_value=ru
    for q,v in k.items(): b.inputs[q.replace('_',' ')].default_value=v
    return m
def ruido(m,escala=40,fuerza=.05,dist=.01,detalle=4,rug=None,coord='Object'):
    t=m.node_tree; b=t.nodes['Principled BSDF']; c=t.nodes.new('ShaderNodeTexCoord'); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=escala; n.inputs['Detail'].default_value=detalle
    t.links.new(c.outputs[coord],n.inputs['Vector']); u=t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=fuerza; u.inputs['Distance'].default_value=dist
    t.links.new(n.outputs['Fac' if 'Fac' in n.outputs else 0],u.inputs['Height']); t.links.new(u.outputs[0],b.inputs['Normal'])
    if rug:
        r=t.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value,r.inputs['To Max'].default_value=rug; t.links.new(n.outputs[0],r.inputs['Value']); t.links.new(r.outputs[0],b.inputs['Roughness'])
    return n
def sol(rot,fuerza=3,ang=1.2,col=(1,.965,.91)):
    l=bpy.data.lights.new('sol','SUN'); l.energy=fuerza; l.angle=math.radians(ang); l.color=col; o=bpy.data.objects.new('sol',l); o.rotation_euler=[math.radians(a) for a in rot]; bpy.context.scene.collection.objects.link(o); return o
def area(p,mira,t,w,col=(1,1,1),t2=None):
    l=bpy.data.lights.new('a','AREA'); l.energy=w; l.size=t; l.color=col
    if t2: l.shape='RECTANGLE'; l.size_y=t2
    o=bpy.data.objects.new('a',l); o.location=p; o.rotation_euler=(Vector(mira)-Vector(p)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
def cielo(col,f):
    w=bpy.context.scene.world; w.use_nodes=True; b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=f
def camara(p,mira,mm,sensor=36,up='Y'):
    c=bpy.data.cameras.new('c'); c.lens=mm; c.sensor_width=sensor; c.clip_end=500; o=bpy.data.objects.new('c',c); o.location=p; o.rotation_euler=(Vector(mira)-Vector(p)).to_track_quat('-Z',up).to_euler(); s=bpy.context.scene; s.collection.objects.link(o); s.camera=o; return o
def sacar(sal,w,h,spp=64,alfa=False,vista='Khronos PBR Neutral',exp=0,denoise=True,um=.02,reb=8):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=um; c.use_denoising=denoise
    if denoise: c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.max_bounces=reb; c.diffuse_bounces=4; c.glossy_bounces=4; c.transmission_bounces=8; c.caustics_reflective=False; c.caustics_refractive=False
    s.render.film_transparent=alfa; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    try: s.view_settings.view_transform=vista
    except Exception as e: print('vista',e)
    s.view_settings.exposure=exp; i=s.render.image_settings; i.file_format='PNG'; i.color_mode='RGBA' if alfa else 'RGB'; i.color_depth='16'; s.render.filepath=os.path.abspath(sal); s.render.threads_mode='AUTO'
    import time; t=time.time(); bpy.ops.render.render(write_still=True); print('foto',sal,round(time.time()-t),'s')
